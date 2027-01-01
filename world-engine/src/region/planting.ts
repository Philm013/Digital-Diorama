import { Noise2D, clamp, rng, smoothstep } from '../core/math.ts';
import { boxOf } from '../assets/sizes.ts';
import type { Grid } from './grid.ts';
import { packPlants, type Plant } from './plants.ts';
import type { Waters } from './drainage.ts';
import { rockOf, type Place, type Stand } from './places.ts';
import { FIELD, FREE, RAIL, ROAD, UNDER, YARD, type Settled } from './settle.ts';
import type { Survey } from './zones.ts';
import type { PlantsDoc, RegionPlan } from './types.ts';

/** plants that take up room in the canopy keep apart from each other; everything below them does the same among its own */
const canopy = (asset: string, tall: number) => asset.startsWith('tree/') && tall > 3.2;

/** how the trees of a wood grow: their limbs start low and bend down, so that the crown is a dome */
const GROWN: Record<string, Record<string, unknown>> = {
  'tree/oak': { crownSpread: 0.75, branchDroop: 1, treeHeight: 10, canopyWidth: 7.5 },
  'tree/maple': { crownSpread: 0.75, branchDroop: 1, treeHeight: 10, canopyWidth: 7 },
  'tree/broadleaf': { crownSpread: 0.75, branchDroop: 1, treeHeight: 9.5, canopyWidth: 7 },
};
/** the main trees of a wood come in two shapes */
const SHAPES = [5, 11];

interface Bed { stand: Stand; /** how suitable a point is, 0..1 */ at: (x: number, z: number) => number; /** it grows on the sea floor */ sea?: boolean }

/** Puts every plant where its kind would grow: trees first, then what lives beneath and between them. */
export function plantLand(plan: RegionPlan, place: Place, g: Grid, h: Float32Array, waters: Waters, s: Survey, people: Settled, most = 14000): PlantsDoc {
  const R = rng(plan.seed * 53 + 7), N = new Noise2D(plan.seed * 59 + 3), kinds: PlantsDoc['kinds'] = [], names = new Map<string, number>(), plants: Plant[] = [], W = plan.width, D = plan.depth, { deep } = waters, { use } = people;
  const kindOf = (asset: string, params?: Record<string, unknown>) => {
    const key = asset + (params ? JSON.stringify(params) : '');
    let k = names.get(key);
    if (k === undefined) { k = kinds.length; names.set(key, k); kinds.push(params ? { asset, params } : { asset }); }
    return k;
  };
  /** which community a point belongs to, with a ragged edge */
  const zoneAt = (x: number, z: number) => s.zone[s.g.near(clamp(x + 2.4 * N.noise(x / 7, z / 7), -W / 2, W / 2), clamp(z + 2.4 * N.noise(x / 7, z / 7 + 40), -D / 2, D / 2))];
  const size = (asset: string) => { const b = boxOf(asset); return b ? { wide: Math.max(b[3] - b[0], b[5] - b[2]), tall: b[4] } : { wide: 1, tall: 1 }; };
  const beds: Bed[] = [], dial = { wood: 0.35 + 1.1 * plan.woods, flower: plan.flowers * 1.7, rock: plan.rocks * 1.8 };
  const share = (asset: string) => (canopy(asset, size(asset).tall) ? dial.wood * 1.7 : asset.startsWith('rock/') ? dial.rock : /daisies|poppies|lupines|foxglove|coneflower|milkweed|goldenrod|bluebells|dandelions|clover|edelweiss|saxifrage|sunflower|lavender|heliconia|hydrangea/.test(asset) ? dial.flower : 1);
  const asHere = (stand: Stand) => rockOf(place, stand);
  s.list.forEach((c, i) => { for (const stand of c.plants.map(asHere)) beds.push({ stand: [stand[0], stand[1] * share(stand[0]), stand[2]], sea: !!c.deep, at: c.deep ? (x, z) => (deep[g.near(x, z)] > 0.35 && zoneAt(x, z) === i ? 1 : 0) : (x, z) => (zoneAt(x, z) === i ? 1 : 0) }); });
  for (const stand of place.rocks.map(asHere)) beds.push({ stand: [stand[0], stand[1] * dial.rock, stand[2]], at: (x, z) => { const v = s.g.at(s.steep, x, z); return 0.1 + 0.9 * smoothstep(0.18, 0.7, v) * smoothstep(1.5, 0.9, v); } });
  const fresh = (x: number, z: number) => waters.toFresh[g.near(x, z)];
  for (const stand of place.shore) beds.push({ stand, at: (x, z) => { const d = deep[g.near(x, z)], f = fresh(x, z); return stand[0] === 'plant/reeds' || stand[0] === 'plant/papyrus' ? (f < 2.2 && d < 0.35 ? (N.fbm(x / 12, z / 12, 2) > -0.1 ? 1 : 0) : 0) : d < -0.25 && f < 7 ? smoothstep(7, 2, f) : 0; } });
  // still water only: a river would carry them off
  const still = (x: number, z: number) => waters.lakes.some((l) => Math.hypot(x - l.x, z - l.z) < l.r * 1.7) || plan.land === 'wetland';
  for (const stand of place.afloat) beds.push({ stand, at: (x, z) => { const d = deep[g.near(x, z)]; return d > 0.2 && d < (stand[0].startsWith('tree/') ? 0.9 : 1.5) && still(x, z) ? 1 : 0; } });

  const order = beds.map((b) => ({ b, ...size(b.stand[0]), up: canopy(b.stand[0], size(b.stand[0]).tall) })).filter((o) => o.b.stand[1] > 0.001).sort((a, b) => Number(b.up) - Number(a.up) || b.wide - a.wide);
  const area = (W * D) / 100, cells = 5, near = new Map<number, Plant[]>(), cellOf = (x: number, z: number) => Math.floor((x + W / 2) / cells) * 4096 + Math.floor((z + D / 2) / cells);
  const crowded = (x: number, z: number, r: number, up: boolean) => {
    const n = Math.ceil(r / cells);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const p of near.get(cellOf(x + a * cells, z + b * cells)) ?? []) { const o = room.get(p)!; if (o.up !== up) continue; const m = (r + o.r) / 2; if ((p.x - x) ** 2 + (p.z - z) ** 2 < m * m) return true; }
    return false;
  };
  const room = new Map<Plant, { r: number; up: boolean }>();
  const put = (p: Plant, r: number, up: boolean) => { plants.push(p); room.set(p, { r, up }); const c = cellOf(p.x, p.z); if (near.has(c)) near.get(c)!.push(p); else near.set(c, [p]); };
  // more than can be drawn: the trees make the country, so what grows under them gives way first
  const wanted = (up: boolean) => order.reduce((a, o) => { if (o.up !== up) return a; let v = 0; for (let q = 0; q < 160; q++) v += o.b.at((((q * 0.7548) % 1) - 0.5) * W, (((q * 0.5698) % 1) - 0.5) * D); return a + (v / 160) * o.b.stand[1] * area; }, 0);
  const tall = wanted(true), thinTall = Math.min(1, (most * 0.7) / Math.max(1, tall)), thinLow = Math.min(1, (most * 0.92 - tall * thinTall) / Math.max(1, wanted(false)));
  order.forEach(({ b, wide, tall, up }, q) => {
    const [asset, n, how = {}] = b.stand, [least, large] = how.s ?? (up ? [0.8, 1.15] : [0.85, 1.2]), clump = how.clump ?? 0, grownAs = { ...GROWN[asset], ...how.params }, shapes = up && n > 0.3 && !how.params?.seed ? SHAPES.map((seed) => kindOf(asset, { ...grownAs, seed })) : [kindOf(asset, Object.keys(grownAs).length ? grownAs : undefined)], tries = Math.round(area * n * (up ? thinTall : thinLow) * (1 + clump * 1.6)), off = q * 9.7;
    if (shapes[shapes.length - 1] > 250) return;
    for (let t = 0; t < tries; t++) {
      const x = (R() - 0.5) * (W - 1.5), z = (R() - 0.5) * (D - 1.5), k = g.near(x, z), fit = b.at(x, z);
      if (R() > fit || use[k] !== FREE) continue;
      // groups: a kind keeps to its own patches, and stands thicker in their middle
      if (clump > 0) { const c = 0.5 + 0.5 * N.fbm(x / (4 + wide * 2.4) + off, z / (4 + wide * 2.4) - off, 2); if (R() > smoothstep(0.42 * clump, 0.42 * clump + 0.35, c) / (1 - 0.35 * clump)) continue; }
      const grown = least + (large - least) * Math.pow(R(), up ? 0.7 : 1), cap = b.sea ? (deep[k] * 0.86) / Math.max(0.1, tall) : Infinity, size = Math.min(cap, grown * (up ? 0.9 + 0.2 * R() : 1)), slope = g.slope(h, x, z, 1);
      // (what grows under water stays there)
      if (cap < least * 0.5) continue;
      if (up && slope > 0.95 + 0.25 * R()) continue;
      if (!up && !asset.startsWith('rock/') && slope > 1.15) continue;
      const r = how.r ?? (up ? wide * size * 0.52 : Math.max(0.35, wide * size * 0.5));
      // room to stand: off the roads and clear of the walls
      if (up && (nearUse(x, z, 1 + wide * size * 0.2, ROAD) || nearUse(x, z, 1.2 + wide * size * 0.5, RAIL) || nearUse(x, z, 0.5 + wide * size * 0.4, UNDER) || nearUse(x, z, 1.4 + wide * size * 0.32, YARD) || nearUse(x, z, 1.2, FIELD))) continue;
      if (!up && wide * size > 1.2 && (nearUse(x, z, wide * size * 0.45, ROAD) || nearUse(x, z, wide * size * 0.5, RAIL) || nearUse(x, z, wide * size * 0.5, UNDER) || nearUse(x, z, wide * size * 0.45, YARD))) continue;
      if (up && deep[k] > -0.3 && !b.stand[0].match(/mangrove|cypress/)) continue;
      if (crowded(x, z, r, up) || people.sights.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + (up ? wide * size * 0.45 : wide * size * 0.3))) continue;
      put({ x, z, kind: shapes[Math.floor(R() * shapes.length)], turn: R() * Math.PI * 2, size, tone: clamp(0.5 + 0.3 * N.noise(x / 13, z / 13) + (R() - 0.5) * 0.35, 0, 1) }, r, up);
    }
  });

  // fields: rows, orchards and stooks, laid out square
  people.fields.forEach((f, i) => {
    const co = Math.cos(f.turn), si = Math.sin(f.turn);
    for (const [asset, n, how = {}] of f.kind.plants ?? []) {
      const { wide } = size(asset), box = boxOf(asset) ?? [-1, 0, -1, 1, 1, 1], [least, large] = how.s ?? [1, 1], rows = f.kind.id === 'orchard' || f.kind.id === 'rows', kind = kindOf(asset, how.params);
      const dx = rows ? (asset.startsWith('thing/') ? (box[3] - box[0]) * 1.02 : Math.max(2.6, wide * large * 0.95)) : 0, dz = rows ? (asset.startsWith('thing/') ? (box[5] - box[2]) * 1.06 : dx) : 0;
      const add = (u: number, v: number, turn: number) => {
        const x = f.x + u * co + v * si, z = f.z - u * si + v * co;
        if (!g.inside(x, z, 1)) return;
        for (const [a, b] of rows ? [[0, 0], [dx * 0.42, 0], [-dx * 0.42, 0], [0, dz * 0.42], [0, -dz * 0.42]] : [[0, 0]]) { const px = x + a * co + b * si, pz = z - a * si + b * co; if (!g.inside(px, pz) || people.field[g.near(px, pz)] !== i + 1) return; }
        put({ x, z, kind, turn, size: least + (large - least) * R(), tone: 0.35 + 0.4 * R() }, wide * 0.3, false);
      };
      if (rows) { const nx = Math.floor((f.w * 2) / dx), nz = Math.floor((f.d * 2) / dz); for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) add((a - (nx - 1) / 2) * dx, (b - (nz - 1) / 2) * dz, asset.startsWith('thing/') ? f.turn : R() * 6.28); }
      else for (let q = 0; q < (f.w * f.d * 4 * n) / 100; q++) add((R() * 2 - 1) * (f.w - 1), (R() * 2 - 1) * (f.d - 1), asset.startsWith('thing/') ? f.turn + Math.PI / 2 : R() * 6.28);
    }
  });
  if (place.bounds.style === 'hedge') {
    // hedges are planted: hawthorn, close enough to grow together, and higher where nobody trims them
    const thorn = kindOf('tree/shrub'), { tall } = size('tree/shrub');
    for (const f of people.fences) {
      const co = Math.cos(f.turn), si = Math.sin(f.turn), n = Math.max(1, Math.round(f.length / 0.7));
      for (let q = 0; q < n; q++) {
        const u = ((q + 0.5) / n - 0.5) * f.length + (R() - 0.5) * 0.25, v = (R() - 0.5) * 0.35, x = f.x + u * co + v * si, z = f.z - u * si + v * co;
        plants.push({ x, z, kind: thorn, turn: R() * Math.PI * 2, size: ((1.45 + 0.35 * N.noise(x / 17, z / 17)) / tall) * (0.88 + 0.24 * R()), tone: clamp(0.5 + 0.35 * N.noise(x / 9, z / 9), 0, 1) });
      }
    }
  } else if (people.fences.length) {
    const kind = kindOf('part/wall-boundary', { ...place.bounds, width: 5, seed: 2 });
    for (const f of people.fences) plants.push({ x: f.x, z: f.z, kind, turn: f.turn, size: clamp(f.length / 5, 0.7, 1.25), tone: 0.5 });
  }
  return packPlants(kinds, plants, W, D);

  function nearUse(x: number, z: number, r: number, what: number) {
    for (let q = 0; q < 8; q++) { const a = (q / 8) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (g.inside(px, pz) && use[g.near(px, pz)] === what) return true; }
    return use[g.near(x, z)] === what;
  }
}
