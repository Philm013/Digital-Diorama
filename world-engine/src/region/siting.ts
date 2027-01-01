import { Noise2D, clamp, lerp, smoothstep } from '../core/math.ts';
import { boxOf } from '../assets/sizes.ts';
import { GROUND_INDEX } from '../land/groundTypes.ts';
import { DRY, type Waters } from './drainage.ts';
import type { Grid } from './grid.ts';
import type { Place } from './places.ts';
import { FREE, PIT, YARD, type Plot } from './settle.ts';
import type { AreaMark, PlaceMark, RegionItem, RegionPlan, Road, WayKind, SiteArea } from './types.ts';
import { possible, worksById, type Works } from './works.ts';

/** the land as it is so far, and what the people who settle it (settle.ts) have to work it with */
export interface Ground {
  plan: RegionPlan;
  place: Place;
  g: Grid;
  h: Float32Array;
  waters: Waters;
  /** what people have made of each vertex, and the ground they have laid there (its index + 1) */
  use: Uint8Array;
  floor: Uint8Array;
  heart: [number, number];
  /** how far the village reaches from there (m) */
  green: number;
  roads: Road[];
  plots: Plot[];
  items: RegionItem[];
  R: () => number;
  /** the height of the land evened out over a few metres, and as a share of the whole */
  land: (x: number, z: number) => number;
  alt: (x: number, z: number) => number;
  toPlot: (p: { x: number; z: number; w: number; d: number; turn: number }, x: number, z: number) => number;
  plotOf: (asset: string, x: number, z: number, turn: number, role: RegionItem['role'], grow?: number) => Plot;
  free: (p: Plot, m: number) => boolean;
  /** how much harder than a walk over level ground a way from the settlement to there is (1: no harder) */
  hard: (x: number, z: number, kind: WayKind) => number;
  /** whether such a way can get up (or down) to that height there without being too steep anywhere */
  within: (x: number, z: number, y: number, kind: WayKind) => boolean;
  /** levels the ground under a plot and slopes it back to the land around it */
  level: (p: Plot, y: number, mark?: boolean, reach?: number) => void;
  /** what becomes of a piece of ground that is to lie `y` high: beside water its bank is left standing */
  banked: (k: number, y: number) => number;
  /** takes the ground of a plot, which has been shaped as far as `reach` metres round it: nothing else is built there */
  claim: (p: Plot, reach: number) => void;
}

/** where a place of work could go: its middle, the way it faces, the height of its yard, the level of the water before it, and how well it suits */
interface Spot { x: number; z: number; turn: number; y: number; level: number; score: number }

/** the height of a place's own ground above its yard: terraces with steep faces between them */
export function terrace(w: Works, u: number, v: number): number {
  let y = 0;
  for (const [x0, z0, x1, z1, up] of w.steps ?? []) {
    // (a terrace that reaches the edge of the yard goes on beyond it)
    const q = Math.min(x0 <= -w.w ? 99 : u - x0, x1 >= w.w ? 99 : x1 - u, z0 <= -w.d ? 99 : v - z0, z1 >= w.d ? 99 : z1 - v);
    y += up * smoothstep(-1.2, 1.2, q);
  }
  return y;
}
/** the rock faces of a quarry: seven metres up, a ledge, seven metres up … */
const BENCH = 7, LEDGE = 6.5;
const benches = (q: number) => { const n = Math.floor(q / LEDGE); return n * BENCH + BENCH * smoothstep(0.1, 2, q - n * LEDGE); };
/** how far round a yard the land is shaped (m) */
const shaped = (w: Works) => (w.on === 'hillside' ? 42 : 24);
/** how high the land may stand so far outside the edge of a yard (`v`: how far to the front of it): in steps where rock is cut, sloped elsewhere */
const cutBack = (w: Works, v: number, out: number) => (w.on === 'hillside' && v < w.d * 0.7 ? benches(out) : 0.15 + 0.5 * out);

/** where the way to a place of work ends, in its own frame: just outside its gate */
const gateOf = (w: Works): [number, number] => { const [u, v] = w.gate ?? [0, w.basin ? -w.d : w.d]; return Math.abs(v) >= w.d ? [u, v + Math.sign(v) * 1.6] : [u + Math.sign(u) * 1.6, v]; };

/** Finds the ground each place of work needs (the largest first), shapes it and sets everything up; `gates` are where a way should lead. */
export function layWorks(q: Ground, roadside: boolean): { sites: SiteArea[]; missing: string[]; woods: AreaMark[]; gates: [x: number, z: number, kind: WayKind][] } {
  const { plan, place, g, h, waters, use, floor, heart, R } = q, { deep } = waters, S = Math.min(plan.width, plan.depth), N = new Noise2D(plan.seed * 67 + 9);
  const sites: SiteArea[] = [], missing: string[] = [], woods: AreaMark[] = [], gates: [number, number, WayKind][] = [];
  const marks = plan.marks.filter((m): m is PlaceMark => m.kind === 'site'), wanted: { w: Works; at?: PlaceMark }[] = [];
  for (const m of marks) { const w = worksById(m.asset ?? ''); if (w) wanted.push({ w, at: m }); }
  for (const id of plan.works ?? []) { const w = worksById(id); if (w && !marks.some((m) => m.asset === id)) wanted.push({ w }); }
  wanted.sort((a, b) => Number(!!b.at) - Number(!!a.at) || b.w.w * b.w.d - a.w.w * a.w.d);
  for (const { w, at } of wanted) {
    if ((w.on === 'roadside') !== roadside) continue;
    const spot = at || possible(w, plan) ? find(w, at) : null;
    if (spot) raise(w, spot); else missing.push(w.id);
  }
  return { sites, missing, woods, gates };

  function around(x: number, z: number, r: number): [number, number, number] | null {
    // the way to open water: the sum of all directions in which there is some
    let sx = 0, sz = 0, n = 0;
    for (let a = 0; a < 24; a++) { const t = (a / 24) * Math.PI * 2, dx = Math.cos(t), dz = Math.sin(t); for (const s of [r, r * 1.8]) { const px = x + dx * s, pz = z + dz * s; if (g.inside(px, pz, 2) && deep[g.near(px, pz)] > 0.1) { sx += dx; sz += dz; n++; } } }
    const l = Math.hypot(sx, sz);
    return n > 3 && l > 1.5 ? [sx / l, sz / l, n / 48] : null;
  }

  /** whether the water there is a lake's or the sea's, not that of a river or a brook */
  function still(k: number): boolean {
    if (waters.toSea?.[k] === 0) return true;
    const x = g.x(k), z = g.z(k), top = h[k] + deep[k];
    return waters.lakes.some((l) => Math.abs(top - l.level) < 0.05 && Math.hypot(l.x - x, l.z - z) < l.r * 1.8);
  }

  /** the ground under a place of work, looked over: null when it cannot be there */
  function trial(w: Works, x: number, z: number, turn: number, by: number): Spot | null {
    const co = Math.cos(turn), si = Math.sin(turn), at = (u: number, v: number): [number, number] => [x + u * co + v * si, z - u * si + v * co];
    const pad: Plot = { x, z, w: w.w, d: w.d, turn, y: 0, role: 'work' };
    for (const [u, v] of [[-w.w, -w.d], [w.w, -w.d], [w.w, w.d], [-w.w, w.d]]) if (!g.inside(...at(u, v), 5)) return null;
    if (!q.free(pad, 7) || q.roads.some((r) => r.path.some(([px, pz]) => Math.abs(px - x) + Math.abs(pz - z) < 1.5 * (w.w + w.d) && q.toPlot(pad, px, pz) < (w.on === 'roadside' ? 1 : 5)))) return null;
    const far = Math.hypot(x - heart[0], z - heart[1]), need = Math.min(w.from, S * 0.36), hx = heart[0] - x, hz = heart[1] - z;
    // (the village has to have room to stand: how near to its middle the edge of the yard comes)
    const near = Math.hypot(Math.max(0, Math.abs(hx * co - hz * si) - w.w), Math.max(0, Math.abs(hx * si + hz * co) - w.d));
    if (near < Math.min(q.green, w.from * 0.5) * 0.4) return null;
    const lonely = -Math.max(0, need - far) * 0.06 - Math.max(0, far - need - 50) * 0.008 - Math.max(0, Math.min(q.green * 1.6, w.from * 0.5) - near) * 0.25;
    if (w.basin) return ashore(w, x, z, turn, by, lonely);
    const land: number[] = [], where: [number, number][] = [];
    // (a yard may reach out into the shallows of a lake or the sea: up to a fifth of it is laid on fill)
    let filled = 0, sea = -Infinity;
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      const u = (a / 4) * (w.w + 1), v = (b / 4) * (w.d + 1), [px, pz] = at(u, v), k = g.near(px, pz);
      if (use[k] !== FREE) return null;
      if (deep[k] > -0.3) { if (!w.floor || w.on === 'hillside' || deep[k] > 1.6 || !still(k) || ++filled > 16) return null; sea = Math.max(sea, h[k] + deep[k]); }
      land.push(q.land(px, pz)); where.push([u, v]);
    }
    const mean = (list: number[]) => list.reduce((s, v) => s + v, 0) / Math.max(1, list.length);
    if (w.on === 'hillside') {
      // the hill must stand behind it; where it is low, the yard is dug a few metres into the ground
      const front = mean(land.filter((_, i) => where[i][1] > -w.d * 0.3)), behind: number[] = [];
      for (let a = -3; a <= 3; a++) { const p = at((a / 3) * w.w * 0.8, -w.d - 12); if (!g.inside(...p, 1) || deep[g.near(...p)] > -0.1) return null; behind.push(q.land(...p)); }
      const rise = mean(behind) - front, dig = clamp(10 - rise, 0, 5), y = front - dig;
      if (rise + dig < 7 || deep.length === 0) return null;
      let cost = 0;
      where.forEach(([u, v], i) => { const e = land[i] - y - terrace(w, u, v); cost += e < 0 ? -e * 1.5 : Math.max(0, e - (v < 0 ? 16 : 5)) * 0.8; });
      return { x, z, turn, y, level: -Infinity, score: lonely + Math.min(rise, 20) * 0.16 - cost / land.length - Math.max(0, rise - 26) * 0.2 - q.alt(x, z) * 0.8 };
    }
    const y = Math.max(mean(land), sea + 1.4), off = land.map((v) => Math.abs(v - y)), worst = Math.max(...off), alt = q.alt(x, z);
    const own = w.floor === undefined, flat = -mean(off) * (own ? 0.5 : 1.5) - Math.max(0, worst - 1.5) * (own ? 0.15 : 0.5);
    if (worst > (own ? 20 : w.on === 'wood' ? 9.5 : 7)) return null;
    let score = lonely + flat - filled * 0.1;
    if (w.on === 'height') score += alt * 7 - (alt < 0.35 ? 6 : 0) - lonely * 0.5;
    else if (w.on === 'headland') { const off = waters.toSea ? waters.toSea[g.near(x, z)] : 1e5; if (waters.toSea && off > w.d + 46) return null; score += waters.toSea ? -Math.abs(off - w.d - 12) * 0.04 + alt * 1.5 : alt * 3; }
    else if (w.on === 'wood') score += N.fbm(x / 50, z / 50, 2) * 0.6 - alt * 0.5;
    else score += -alt * 1.2;
    return { x, z, turn, y, level: -Infinity, score };
  }

  /** the same at the water's edge: how straight the shore is there, how open the water before it, how much earth has to be moved */
  function ashore(w: Works, x: number, z: number, turn: number, by: number, lonely: number): Spot | null {
    const co = Math.cos(turn), si = Math.sin(turn), at = (u: number, v: number): [number, number] => [x + u * co + v * si, z - u * si + v * co], edge = w.d + 1.4, { deep: most, out } = w.basin!, y = by + w.quay!;
    let uneven = 0, earth = 0, wet = 0, depth = 0, n = 0;
    for (let a = -4; a <= 4; a++) {
      const u = (a / 4) * w.w;
      let s = -w.d - 4;
      while (s < edge + 26) { const p = at(u, s), q2 = at(u, s + 4); if (g.inside(...p, 1) && deep[g.near(...p)] > 0 && g.inside(...q2, 1) && deep[g.near(...q2)] > 0) break; s += 1.5; }
      uneven += Math.min(30, Math.abs(s - edge));
      for (const b of [-1, -0.4, 0.2]) { const p = at(u, b * w.d), k = g.near(...p); if (use[k] !== FREE) return null; earth += deep[k] > 0 ? 1.2 + deep[k] : Math.abs(h[k] - y); n++; }
      for (const v of [0.3, 0.6, 1]) { const p = at(u, edge + v * out); if (!g.inside(...p, 2)) return null; const d = deep[g.near(...p)]; if (d > 0.1) { wet++; depth += Math.min(d, most); } }
    }
    if (wet < 27 * 0.8 || uneven / 9 > 13) return null;
    return { x, z, turn, y, level: by, score: lonely - uneven / 9 * 0.28 - earth / n * 0.5 + (wet / 27) * 4 + depth / 27 * 0.3 };
  }

  function find(w: Works, mark?: PlaceMark): Spot | null {
    let best: Spot | null = null, spare: Spot | null = null;
    const own = !w.floor && !w.basin, feet = own ? w.things.filter((t) => boxOf(t[0])).map(([a, u, v, turn = 0]) => q.plotOf(a, u, v, (turn * Math.PI) / 180, 'work', 0.4)) : [];
    /**
     * The water that runs through it (or, where the land keeps its ground, through what stands there), looked at closely, for a
     * brook is narrow: how high above its yard it flows at most (below it: less than 0); nothing if there is none. Water above
     * its banks, which would be cut into the bed of it, counts as too high for any yard.
     */
    const brook = (s: Spot): number | null => {
      const co = Math.cos(s.turn), si = Math.sin(s.turn), above = (u: number, v: number) => { const k = g.near(s.x + u * co + v * si, s.z - u * si + v * co); return deep[k] > -0.02 && (!w.basin || Math.abs(h[k] + deep[k] - s.level) > 0.1) ? h[k] + deep[k] - s.y : -Infinity; };
      let most = -Infinity;
      if (own) for (const p of feet) { const r = Math.hypot(p.w, p.d); for (let u = -r; u <= r; u += 0.9) for (let v = -r; v <= r; v += 0.9) if (q.toPlot(p, p.x + u, p.z + v) < 0.6) most = Math.max(most, above(p.x + u, p.z + v)); }
      else {
        for (let u = -w.w - 1; u <= w.w + 1; u += 1.1) for (let v = -w.d - 1; v <= w.d - (w.basin ? 1 : -1); v += 1.1) most = Math.max(most, above(u, v));
        const far = shaped(w);
        for (let u = -w.w - far; u <= w.w + far; u += 1.5) for (let v = -w.d - far; v <= w.d + (w.basin ? 0 : far); v += 1.5) { const out = Math.hypot(Math.max(0, Math.abs(u) - w.w), Math.max(0, Math.abs(v) - w.d)); if (out > 1 && above(u, v) > cutBack(w, v, out)) return Infinity; }
      }
      return most > -Infinity ? most : null;
    };
    const gate = gateOf(w), W = plan.width / 2, D = plan.depth / 2;
    const consider = (s: Spot | null) => {
      if (!s || (best && s.score <= best.score)) return;
      // a cart has to get there
      const co = Math.cos(s.turn), si = Math.sin(s.turn), gx = s.x + gate[0] * co + gate[1] * si, gz = s.z - gate[0] * si + gate[1] * co;
      s.score -= clamp(q.hard(gx, gz, w.way) - 1.6, 0, 8) * 0.7;
      if (best && s.score <= best.score) return;
      const water = brook(s);
      if (water === null && q.within(gx, gz, s.y, w.way)) best = s; else if ((water === null || (w.floor && water < 0.9)) && (!spare || s.score > spare.score)) spare = { ...s, y: s.y + Math.max(0, (water ?? -1) + 0.15) };
    };
    /** near the spot someone chose on the map, or anywhere */
    const point = (t: number): [number, number] => { if (!mark) return [(R() * 2 - 1) * (W - Math.min(w.w, w.d)), (R() * 2 - 1) * (D - Math.min(w.w, w.d))]; const a = R() * 7, r = Math.sqrt(R()) * Math.min(S * 0.2, 4 + t * 0.12); return [mark.x + Math.cos(a) * r, mark.z + Math.sin(a) * r]; };
    if (w.basin) {
      const edges: number[] = [], step = Math.max(1, Math.round(1.5 / g.cell)), big = waters.lakes.filter((l) => l.r > w.w * 0.62), all = plan.land === 'wetland', stream = w.basin.out < 10 ? waters.rivers.flatMap((r) => (r.dry ? [] : r.path.filter((p) => p[2] > 4.4))) : [];
      const shore = (sea: boolean) => { for (let j = 0; j < g.nz; j += step) for (let i = 0; i < g.nx; i += step) { const k = j * g.nx + i; if (deep[k] > 0 || deep[k] < -4) continue; const x = g.x(k), z = g.z(k); if (sea ? waters.toSea && waters.toSea[k] > 0 && waters.toSea[k] < 2.2 : waters.toFresh[k] > 0 && waters.toFresh[k] < 2.2 && (all || big.some((l) => Math.hypot(l.x - x, l.z - z) < l.r * 2.3) || stream.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + 4))) edges.push(k); } };
      // (a marina looks for a lake first, and lies on the coast where none has room for it)
      for (const sea of w.on === 'lake' ? [false, true] : [true]) {
        if (best ?? spare) break;
        edges.length = 0;
        shore(sea);
        if (mark) { edges.sort((a, b) => Math.hypot(g.x(a) - mark.x, g.z(a) - mark.z) - Math.hypot(g.x(b) - mark.x, g.z(b) - mark.z)); edges.length = Math.min(edges.length, 400); }
        for (let t = 0; t < 700 && edges.length; t++) {
          const k = edges[Math.floor(R() * edges.length)], x = g.x(k), z = g.z(k), to = around(x, z, 12);
          if (!to) continue;
          const wet = g.near(x + to[0] * 9, z + to[1] * 9), level = deep[wet] > 0 ? h[wet] + deep[wet] : 0, turn = Math.atan2(to[0], to[1]) + (R() - 0.5) * 0.5, back = w.d + 1.4 + (R() - 0.5) * 8;
          consider(trial(w, x - Math.sin(turn) * back, z - Math.cos(turn) * back, turn, level));
        }
      }
      return best ?? spare;
    }
    const main = q.roads[0], roadside = w.on === 'roadside' && main && !mark;
    /** a yard at the main road, at the i-th point of it (or so many metres farther back) */
    const beside = (i: number, side: number, back = 0) => {
      const [px, pz] = main.path[i], a = main.path[Math.max(0, i - 5)], b = main.path[Math.min(main.path.length - 1, i + 5)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * side, nz = ((b[0] - a[0]) / l) * side, away = main.width / 2 + 3 + w.d + back;
      consider(trial(w, px + nx * away, pz + nz * away, Math.atan2(-nx, -nz), 0));
    };
    /** one that looks down the slope; on the flat, towards the nearest way */
    const facing = (x: number, z: number, off: number) => {
      const e = 16, gx = q.land(x + e, z) - q.land(x - e, z), gz = q.land(x, z + e) - q.land(x, z - e);
      let turn = Math.atan2(-gx, -gz);
      if (Math.hypot(gx, gz) <= 1.6 && w.on !== 'hillside') { let d = Infinity, to: [number, number] = heart; for (const r of q.roads) for (let i = 0; i < r.path.length; i += 6) { const m = Math.hypot(r.path[i][0] - x, r.path[i][1] - z); if (m < d) { d = m; to = [r.path[i][0], r.path[i][1]]; } } turn = Math.atan2(to[0] - x, to[1] - z); }
      consider(trial(w, x, z, turn + off, 0));
    };
    for (let t = 0; t < 620; t++) {
      const [x, z] = point(t);
      if (roadside) beside(6 + Math.floor(R() * Math.max(1, main.path.length - 12)), R() < 0.5 ? 1 : -1); else facing(x, z, (R() - 0.5) * 0.5);
    }
    // (where chance finds no room, the land is gone over step by step)
    if (!best && !spare && !mark) {
      const m = Math.min(w.w, w.d) + 5;
      // (a road with a river on one side and a railway on the other has room for a yard only some way off, at the end of a lane)
      if (roadside) for (let back = 0; back < 120 && !best && !spare; back += 15) for (let i = 6; i < main.path.length - 6; i += 2) { beside(i, 1, back); beside(i, -1, back); }
      else for (let z = m - D; z <= D - m; z += 6) for (let x = m - W; x <= W - m; x += 6) for (const off of [0, 0.4, -0.4]) facing(x, z, off);
    }
    // (where brooks are everywhere, one of them runs under the yard, which lies higher for it; where all is steep, so is the way there)
    return best ?? spare;
  }

  /** shapes the ground of a place of work, and sets up all that stands there */
  function raise(w: Works, { x, z, turn, y, level }: Spot) {
    const co = Math.cos(turn), si = Math.sin(turn), at = (u: number, v: number): [number, number] => [x + u * co + v * si, z - u * si + v * co], cliff = w.on === 'hillside', G = GROUND_INDEX, pad: Plot = { x, z, w: w.w, d: w.d, turn, y, role: 'work' };
    // (a brook that ran there goes under the yard; its level is known on its banks as well)
    const pipe = (k: number) => { if (deep[k] > -0.02 ? !w.basin || Math.abs(h[k] + deep[k] - level) > 0.1 : waters.levels && waters.levels[k] > DRY / 2 && (!w.basin || Math.abs(waters.levels[k] - level) > 0.1)) { deep[k] = -50; if (waters.levels) waters.levels[k] = DRY; } };
    const heapAt = (u: number, v: number) => { let up = 0, of = 0; for (const [hx, hz, r, kind] of w.heaps ?? []) { const d = Math.hypot(u - hx, v - hz) + 0.5 * N.noise(u / 2.3, v / 2.3), top = 0.66 * r; if (d > r) continue; const t = Math.min(0.66 * (r - d), top - 0.5 + 0.5 * Math.cos(Math.min(1, d / 2.4) * Math.PI * 0.5)); if (t > up) { up = t; of = (G[kind] ?? G.gravel) + 1; } } return [up, of]; };
    if (w.floor) {
      const main = (G[place.turf && (w.floor === 'grass' || w.floor === 'meadow') ? place.turf : w.floor] ?? G.gravel) + 1, rock = (G[place.rock] ?? G.rock) + 1, loose = G.rubble + 1, reach = shaped(w), bank = 4;
      g.each(x, z, Math.hypot(w.w, w.d) + Math.max(reach, w.basin ? w.basin.out + 12 : 0), (k, _d, vx, vz) => {
        const dx = vx - x, dz = vz - z, u = dx * co - dz * si, v = dx * si + dz * co, out = Math.hypot(Math.max(0, Math.abs(u) - w.w), Math.max(0, Math.abs(v) - w.d));
        if (w.basin && v > w.d - bank) {
          // the bank before the water, and deep water where the boats lie
          const side = Math.max(0, Math.abs(u) - w.w), far = Math.max(side, v - w.d - w.basin.out, 0);
          if (far > 12) return;
          const bed = lerp(y, level - w.basin.deep, smoothstep(w.d - bank, w.d + 7, v) ** 0.8), was = h[k];
          pipe(k);
          if (v < w.d + 3) { if (side < 0.5) h[k] = bed; else h[k] = Math.max(was, bed - 0.55 * side); }
          else h[k] = Math.min(was, lerp(bed, was, smoothstep(0, 12, far)));
          deep[k] = level - h[k];
          if (waters.levels && deep[k] > -0.4) waters.levels[k] = level;
          if (v < w.d + 9 && side < 3) { floor[k] = loose; use[k] = PIT; }
          return;
        }
        if (out === 0) {
          const [up, of] = heapAt(u, v);
          pipe(k);
          h[k] = y + terrace(w, u, v) + up; use[k] = YARD; floor[k] = of || main;
          if (!of) for (const [x0, z0, x1, z1, kind] of w.floors ?? []) if (u >= x0 && u <= x1 && v >= z0 && v <= z1) floor[k] = (G[kind] ?? G.gravel) + 1;
          if (w.basin) { deep[k] = level - h[k]; } else if (w.steps) { const e = 1.1; if (Math.abs(terrace(w, u + e, v) - terrace(w, u - e, v)) + Math.abs(terrace(w, u, v + e) - terrace(w, u, v - e)) > 1.6) floor[k] = rock; }
          return;
        }
        if (out > reach || use[k] !== FREE) return;
        if (deep[k] > -0.02 && !w.basin && still(k)) {
          // what is laid on fill ends in a bank of stones, down to the bed
          const foot = y - 0.1 - 0.56 * out;
          if (foot > h[k]) { deep[k] += h[k] - foot; h[k] = foot; floor[k] = loose; }
          return;
        }
        if (deep[k] > -0.02 && (!w.basin || Math.abs(h[k] + deep[k] - level) > 0.1)) return;
        // beyond its edge the land comes back: cut in steps where there is rock, sloped where there is soil
        const t = Math.max(0, out + (cliff ? 2.6 : 0.8) * N.fbm(vx / 9, vz / 9, 2) * smoothstep(0, 3, out)), own = y + terrace(w, clamp(u, -w.w, w.w), clamp(v, -w.d, w.d)), face = cliff && v < w.d * 0.7, top = own + cutBack(w, v, t), foot = own - 0.1 - 0.56 * t, was = h[k];
        h[k] = w.basin ? clamp(was, foot, top) : q.banked(k, clamp(was, foot, top));
        if (w.basin) { deep[k] = level - h[k]; if (h[k] > was + 0.3 && deep[k] > -1) { floor[k] = loose; use[k] = PIT; } return; }
        if (face && was - h[k] > 0.4) { use[k] = PIT; floor[k] = (t % LEDGE) < 2.6 ? rock : loose; }
      });
      q.claim(pad, reach);
    } else {
      // by the water without a yard of its own, low ground behind the shore is filled up
      if (w.basin) g.each(x, z, Math.hypot(w.w, w.d) + 6, (k, _d, vx, vz) => {
        const dx = vx - x, dz = vz - z, out = Math.hypot(Math.max(0, Math.abs(dx * co - dz * si) - w.w), Math.max(0, Math.abs(dx * si + dz * co + 0.5) - w.d + 0.5));
        if (out > 5 || h[k] >= y || use[k] !== FREE) return;
        h[k] = lerp(h[k], y, smoothstep(5, 0, out)); deep[k] = level - h[k];
      });
      q.plots.push(pad);
    }
    const site: SiteArea = { id: w.id, x, z, w: w.w, d: w.d, turn };
    sites.push(site);
    for (const [asset, u, v, deg = 0, params, more = {}] of w.things) {
      const [px, pz] = at(u, v), t = turn + (deg * Math.PI) / 180, kind = asset.split('/')[0], role = more.role ?? (kind === 'vehicle' || kind === 'human' ? 'vehicle' : kind === 'thing' ? 'yard' : 'work');
      let stands = more.floats ? level : y + terrace(w, u, v);
      // (a boat has water under its keel)
      if (more.floats && kind !== 'thing') { const p = q.plotOf(asset, px, pz, t, role, 0.5); g.each(px, pz, Math.hypot(p.w, p.d) + 4, (k, _d, vx, vz) => { const e = Math.max(0, q.toPlot(p, vx, vz)); if (e < 4 && use[k] !== YARD && level - h[k] < 1 && level - h[k] > -0.4) { h[k] = Math.min(h[k], lerp(level - 1, h[k], smoothstep(0, 4, e))); deep[k] = level - h[k]; if (waters.levels) waters.levels[k] = level; } }); }
      if (!w.floor && !more.floats) {
        const p = q.plotOf(asset, px, pz, t, role, 0.4), box = boxOf(asset);
        stands = w.basin ? Math.max(y, q.land(px, pz)) : q.land(px, pz);
        if (!g.inside(px, pz, 3)) continue;
        if (!box || Math.max(p.w, p.d) > 0.9) { q.level(p, stands, true, 2.6); if (kind === 'vehicle' || asset === 'thing/campfire') g.each(p.x, p.z, Math.hypot(p.w, p.d), (k, _d, vx, vz) => { if (q.toPlot(p, vx, vz) <= 0 && use[k] === YARD) floor[k] = (G[place.road] ?? G.track) + 1; }); }
      }
      q.items.push({ asset, x: px, z: pz, y: stands + (more.lift ?? 0), rotY: t, role, ...(params ? { params } : {}), ...(more.name ? { name: more.name } : {}), ...(more.scale ? { scale: more.scale } : {}) });
    }
    gates.push([...at(...gateOf(w)), w.way]);
    if (w.on === 'wood') woods.push({ kind: 'wood', x, z, r: Math.max(w.w, w.d) * 1.45 });
  }
}
