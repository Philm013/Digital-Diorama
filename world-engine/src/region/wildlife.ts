import { clamp, rng } from '../core/math.ts';
import { CATALOG } from '../assets/catalog.ts';
import { feedsOn, roleOf } from '../assets/foodweb.ts';
import { boxOf } from '../assets/sizes.ts';
import type { AssetDef } from '../assets/types.ts';
import { Parts, type Grid } from './grid.ts';
import type { Waters } from './drainage.ts';
import type { Beast, Haunt, Place } from './places.ts';
import { FIELD, FREE, PIT, RAIL, ROAD, YARD, pickOne, type Plot, type Settled } from './settle.ts';
import type { Survey } from './zones.ts';
import type { RegionItem, RegionPlan } from './types.ts';

const byId = new Map(CATALOG.map((d) => [d.id, d]));
/** metres from a point to the edge of a plot (0 inside it) */
const edgeOf = (p: Pick<Plot, 'x' | 'z' | 'w' | 'd' | 'turn'>, x: number, z: number) => { const c = Math.cos(p.turn), s = Math.sin(p.turn), a = x - p.x, b = z - p.z; return Math.hypot(Math.max(0, Math.abs(a * c - b * s) - p.w), Math.max(0, Math.abs(a * s + b * c) - p.d)); };
/** 0 lives on plants … 3 the top of the web */
export const levelOf = (d: AssetDef) => ({ producer: -1, abiotic: -1, decomposer: 0, primary: 0, secondary: 1, tertiary: 2 })[roleOf(d)];

/**
 * Chooses who lives in a region and finds each of them a home. Numbers follow the pyramid that real food webs make: many
 * plant eaters, fewer hunters, one or two at the top; and nobody is let in whose food is not there.
 */
export function populateRegion(plan: RegionPlan, place: Place, g: Grid, h: Float32Array, waters: Waters, s: Survey, people: Settled): RegionItem[] {
  const R = rng(plan.seed * 61 + 17), S = Math.min(plan.width, plan.depth), out: RegionItem[] = [], { deep } = waters, { use } = people;
  // (a larger land carries more of them, if not as many more as it is larger: they are what costs most to draw)
  const room = Math.round(clamp((14 + 34 * plan.wildlife) * (S / 256) ** (S > 256 ? 1.25 : 0.5), 0, 110) * (plan.wildlife > 0.01 ? 1 : 0));
  const taken: { x: number; z: number; r: number }[] = [];
  const at = (k: number) => [s.g.x(k), s.g.z(k)] as [number, number];
  // every vertex of the survey, by what an animal would call it
  const haunts = new Map<Haunt, number[]>(), add = (w: Haunt, k: number) => { if (haunts.has(w)) haunts.get(w)!.push(k); else haunts.set(w, [k]); };
  for (let k = 0; k < s.g.n; k++) {
    const [x, z] = at(k), f = g.near(x, z), d = deep[f], fresh = waters.toFresh[f], sea = waters.toSea ? waters.toSea[f] : 1e5;
    if (!g.inside(x, z, 5)) continue;
    if (d > 0.05) {
      if (sea === 0) { if (d > 1.2) { add('sea', k); if (s.zone[k] !== 255 && s.list[s.zone[k]].deep && s.list[s.zone[k]].plants.length) add('reef', k); } }
      else { if (d > 0.35) add('water', k); if (d > 0.9) add('deep', k); }
      continue;
    }
    if (use[f] === ROAD || use[f] === RAIL) continue;
    if (use[f] === FIELD) { add('farm', k); continue; }
    if (use[f] === YARD || use[f] === PIT || people.sites.some((p) => edgeOf(p, x, z) < 8)) continue;
    const near = people.plots.some((p) => p.role !== 'work' && Math.hypot(p.x - x, p.z - z) < p.w + p.d + 5);
    if (near) { add('home', k); if (people.fields.length) add('farm', k); continue; }
    if (s.steep[k] > 0.85) { if (s.steep[k] < 1.2) add('rock', k); continue; }
    if (sea < 14 && s.alt[k] < 0.25) add('beach', k);
    else if (fresh < 7) add('bank', k);
    if (s.wood[k] > 0.6) { add('wood', k); add('tree', k); add('log', k); } else if (s.steep[k] < 0.5) { add('open', k); if (s.steep[k] < 0.3) add('flower', k); }
    if (s.alt[k] > 0.55) add('high', k);
    if (s.steep[k] > 0.35 || s.alt[k] > 0.7) add('rock', k);
    if (sea < 26 && s.alt[k] > 0.2) add('beach', k);
  }
  add('sky', s.g.near(0, 0));
  const other: Partial<Record<Haunt, Haunt[]>> = { bank: ['open'], tree: ['open', 'home'], log: ['wood', 'open'], high: ['rock', 'open'], rock: ['high', 'open'], flower: ['open'], farm: ['open'], wood: ['open'], home: ['open'], beach: ['bank'] };
  const land = (w: Haunt) => haunts.get(w) ?? [];

  // the species: the commonest first, with luck; then the food each one needs is checked
  const pool = place.wildlife.filter(([id, , , w]) => byId.has(id) && (w === 'water' || w === 'deep' || w === 'sea' || w === 'reef' || w === 'beach' ? land(w).length > 12 : true)), chosen: Beast[] = [], many = Math.min(pool.length, Math.round((5 + 13 * plan.wildlife) * Math.max(1, Math.sqrt(S / 256))));
  const rest = pool.slice();
  while (chosen.length < many && rest.length) { const b = pickOne(rest, R); rest.splice(rest.indexOf(b), 1); chosen.push(b); }
  const plants = new Set([...s.list.flatMap((c) => c.plants.map((p) => p[0])), ...place.shore.map((p) => p[0]), ...place.afloat.map((p) => p[0])]), grown = [...plants].map((id) => byId.get(id)).filter((d): d is AssetDef => !!d && !!d.living), stock = place.stock.map((q) => byId.get(q[0])!).filter(Boolean);
  const fed = (d: AssetDef, list: Beast[], tame = people.fields.length ? stock : []) => { const eaters = list.map((b) => byId.get(b[0])!); return [...grown, ...eaters, ...tame].some((o) => o !== d && feedsOn(d, o)) || (d.info.eats ?? []).some((f) => ['plankton', 'algae', 'detritus', 'carrion', 'worm', 'insect', 'micro', 'grass', 'seeds', 'leaves', 'nectar', 'fruit', 'aquatic-plants', 'bark', 'fungi', 'lichen'].includes(f)); };
  for (let t = 0; t < 3; t++) for (let i = chosen.length - 1; i >= 0; i--) {
    const d = byId.get(chosen[i][0])!;
    if (fed(d, chosen)) continue;
    const prey = rest.find((b) => feedsOn(d, byId.get(b[0])!));
    if (prey) { rest.splice(rest.indexOf(prey), 1); chosen.push(prey); } else chosen.splice(i, 1);
  }

  // how many of each: herds as large as the country carries, hunters few
  const group = (b: Beast) => { const d = byId.get(b[0])!, lv = levelOf(d); return { b, d, lv, n: b[2][0] + Math.floor(R() * (b[2][1] - b[2][0] + 1)) }; }, groups = chosen.map(group);
  const count = (f: (q: typeof groups[number]) => boolean) => groups.filter(f).reduce((a, q) => a + q.n, 0), all = () => count(() => true), drop = (q: typeof groups[number]) => { if (q.n > q.b[2][0]) q.n--; else groups.splice(groups.indexOf(q), 1); };
  // plant eaters are the most by far: herds grow, and more of their kind come in, before anyone else has to go
  for (let t = 0; t < 60 && count((q) => q.lv === 0) < all() * 0.5; t++) {
    const herd = groups.filter((q) => q.lv === 0 && q.n < Math.round(q.b[2][1] * 1.4)).sort((a, b) => a.n / a.b[2][1] - b.n / b.b[2][1])[0], more = rest.find((b) => levelOf(byId.get(b[0])!) === 0);
    if (herd && (t % 4 || !more)) herd.n++;
    else if (more) { rest.splice(rest.indexOf(more), 1); groups.push(group(more)); }
    else { const many = groups.filter((q) => q.lv === 1 && q.n > 1).sort((a, b) => b.n - a.n)[0]; if (!many) break; many.n--; }
  }
  // (on a large land the same kinds live in more than one place)
  if (S > 300) for (let t = 0; t < 60 && all() < room * 0.94; t++) {
    const b = pickOne(chosen, R), lv = levelOf(byId.get(b[0])!);
    if (b[3] !== 'sky' && groups.filter((q) => q.b === b).length < 1 + Math.round(S / 256) && (lv < 1 || count((q) => q.lv === lv) < all() * (lv > 1 ? 0.1 : 0.36))) groups.push(group(b));
  }
  for (let t = 0; t < 60 && count((q) => q.lv >= 2) > Math.max(2, all() * 0.16); t++) drop(groups.filter((q) => q.lv >= 2).sort((a, b) => b.n - a.n)[0]);
  for (let t = 0; t < 80 && all() > room; t++) drop(groups.filter((q) => q.n > q.b[2][0]).sort((a, b) => b.n / (b.lv ? 1 : 2) - a.n / (a.lv ? 1 : 2))[0] ?? groups.reduce((m, q) => (q.b[1] < m.b[1] ? q : m)));
  // (whoever lost its last prey on the way goes with it)
  for (let t = 0; t < 3; t++) for (let i = groups.length - 1; i >= 0; i--) if (!fed(groups[i].d, groups.map((q) => q.b))) groups.splice(i, 1);

  /** half of how long it is */
  const reach = (id: string) => { const b = boxOf(id); return b ? Math.max(b[3] - b[0], b[5] - b[2]) / 2 : 0.5; };
  const place1 = (id: string, x: number, z: number, more: Partial<RegionItem> = {}) => {
    taken.push({ x, z, r: reach(id) });
    out.push({ asset: id, x, z, rotY: R() * Math.PI * 2, role: 'animal', ...more });
  };
  const free = (x: number, z: number, r: number) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r + 0.3) && people.plots.every((p) => (p.role === 'work' ? edgeOf(p, x, z) > r + 1 : Math.hypot(p.x - x, p.z - z) > Math.hypot(p.w, p.d) + r));
  /** whether it would stand on a road or a railway, or so close that what goes along them brushes past it */
  const byWay = (x: number, z: number, r: number) => { let near = false; g.each(x, z, 0.5 + r * 0.7, (k) => { if (use[k] === ROAD || use[k] === RAIL) near = true; }); return near; };
  const heart = people.heart ?? [0, 0];
  // every part of the land gets something to come upon
  const parts = new Parts(plan);
  for (const i of people.items) parts.add(i.x, i.z, i.role === 'yard' ? 0.3 : 1);
  for (const { b, d, n } of groups.sort((a, c) => (boxOf(c.d.id)?.[4] ?? 0) - (boxOf(a.d.id)?.[4] ?? 0))) {
    const [id, , , where, how = {}] = b, more: Partial<RegionItem> = { ...(how.name ? { name: how.name } : {}), ...(how.params ? { params: how.params } : {}), ...(how.scale ? { scale: how.scale } : {}) }, r = reach(id);
    let list = land(where);
    for (const o of other[where] ?? []) if (list.length < 8) list = land(o);
    if (!list.length) continue;
    if (where === 'sky') { for (let q = 0; q < n; q++) { const a = R() * 7, m = S * (0.1 + 0.16 * R()), x = Math.cos(a) * m, z = Math.sin(a) * m; place1(id, x, z, { ...more, lift: 14 + R() * 10 }); } continue; }
    // wild animals keep their distance from people, and hunters from the herds; the scene's middle is where they are seen
    let best: number | null = null, score = -Infinity;
    for (let q = 0; q < 26; q++) {
      const k = list[Math.floor(R() * list.length)], [x, z] = at(k), far = Math.hypot(x - heart[0], z - heart[1]), shy = where === 'home' || where === 'farm' || !people.plots.length ? 0 : Math.min(1, far / 45);
      const crowd = taken.reduce((a, t) => a + (Math.hypot(t.x - x, t.z - z) < 22 ? 1 : 0), 0), v = shy - Math.hypot(x / plan.width, z / plan.depth) * 0.6 - crowd * 0.12 + R() * 0.4 + (parts.empty(x, z) ? 1.1 : 0);
      if (v > score) { score = v; best = k; }
    }
    if (best === null) continue;
    parts.add(...at(best), n);
    const [cx, cz] = at(best), spread = 1.6 + r * 2.1, turn = R() * Math.PI * 2;
    for (let q = 0; q < n; q++) for (let t = 0; t < 24; t++) {
      const a = R() * 7, m = q === 0 && t === 0 ? 0 : spread * Math.sqrt(n) * Math.sqrt(R()) * (1 + t * 0.06), x = cx + Math.cos(a) * m, z = cz + Math.sin(a) * m;
      if (!g.inside(x, z, 2 + r) || !free(x, z, r * 0.8)) continue;
      const k = g.near(x, z), wet = deep[k], salt = where === 'sea' || where === 'reef', swims = where === 'water' || where === 'deep' || salt;
      if (swims ? wet < 0.3 + (salt ? 0.7 : 0) : wet > -0.1 || g.slope(h, x, z, 1) > (where === 'rock' || where === 'high' ? 0.95 : 0.6) || (use[k] !== FREE && where !== 'farm') || byWay(x, z, r)) continue;
      // a herd grazes its own way, more or less together; swimmers and birds in trees keep to their height
      place1(q && how.kin ? how.kin[(q - 1) % how.kin.length] : id, x, z, { ...more, rotY: turn + (R() - 0.5) * 1.8, ...(where === 'tree' && d.loco === 'fly' ? { lift: 3.4 + R() * 3 } : {}), ...(d.loco === 'fly' && where === 'flower' ? { lift: 0.6 + R() * 0.8 } : {}) });
      break;
    }
  }
  // farm animals in their pastures and yards
  const pens = people.fields.filter((f) => f.kind.id === 'pasture' || f.kind.id === 'hay'), keep = Math.min(pens.length || (people.plots.length ? 1 : 0), 1 + Math.round(plan.farming * 3));
  for (let q = 0; q < keep && place.stock.length; q++) {
    const [id, , herd, name] = pickOne(place.stock, R), pen = pens[q], n = herd[0] + Math.floor(R() * (herd[1] - herd[0] + 1)), farm = people.plots.find((p) => p.role === 'farm') ?? people.plots[0], small = (boxOf(id)?.[4] ?? 1) < 0.9 || !pen, [x0, z0, w, d] = small && farm ? [farm.x, farm.z, farm.w + 5, farm.d + 5] : pen ? [pen.x, pen.z, pen.w - 2, pen.d - 2] : [0, 0, 1, 1], t = small && farm ? farm.turn : pen?.turn ?? 0, co = Math.cos(t), si = Math.sin(t);
    for (let i = 0; i < n; i++) for (let tr = 0; tr < 20; tr++) {
      const u = (R() * 2 - 1) * w, v = (R() * 2 - 1) * d, x = x0 + u * co + v * si, z = z0 - u * si + v * co, k = g.near(x, z);
      if (!g.inside(x, z, 2) || deep[k] > -0.1 || byWay(x, z, reach(id)) || !taken.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.9)) continue;
      if (small ? people.plots.some((p) => Math.abs((x - p.x) * Math.cos(p.turn) - (z - p.z) * Math.sin(p.turn)) < p.w && Math.abs((x - p.x) * Math.sin(p.turn) + (z - p.z) * Math.cos(p.turn)) < p.d) : use[k] !== FIELD) continue;
      place1(id, x, z, name ? { name } : {});
      break;
    }
  }
  // whoever finds no food among those that did find a place goes as well
  for (let t = 0; t < 3; t++) {
    const here = new Set(out.map((i) => i.asset)), left = place.wildlife.filter((b) => here.has(b[0])), tame = stock.filter((d) => here.has(d.id));
    for (const b of left) if (!fed(byId.get(b[0])!, left, tame)) { for (let i = out.length - 1; i >= 0; i--) if (out[i].asset === b[0] || b[4]?.kin?.includes(out[i].asset)) out.splice(i, 1); here.delete(b[0]); }
  }
  return out;
}
