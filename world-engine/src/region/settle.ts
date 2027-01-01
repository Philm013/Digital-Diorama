import { Noise2D, clamp, lerp, rng, smoothstep } from '../core/math.ts';
import { boxOf } from '../assets/sizes.ts';
import type { WayDoc } from '../core/types.ts';
import { RAIL_TOP, laneOf } from '../motion/traffic.ts';
import { Grid, Heap, blur } from './grid.ts';
import { DRY, type Waters } from './drainage.ts';
import { curveThrough, freeGround, rounded } from './shape.ts';
import type { Built, Outpost, Place } from './places.ts';
import { CLOSED, layBelongings, painted } from './belongings.ts';
import { layWorks, type Ground } from './siting.ts';
import { BED, headingAt, planRailway, type RailLine } from './railway.ts';
import type { AreaMark, LineMark, PlaceMark, RegionItem, RegionPlan, Road, SiteArea, WayKind } from './types.ts';

/** what people have made of a vertex (PIT: rock they have cut, a bank of stones they have tipped; RAIL: the bed of a railway; UNDER: in the shade of a bridge) */
export const FREE = 0, ROAD = 1, YARD = 2, FIELD = 3, PIT = 4, RAIL = 5, UNDER = 6;

/** the ground a building stands on: its middle, half its width and depth, the way it faces, its height */
export interface Plot { x: number; z: number; w: number; d: number; turn: number; y: number; /** `free`: kept for what somebody wants to build there; `rail`: the railway runs there */ role: RegionItem['role'] | 'free' | 'rail' }
/** a field: its middle, half its sides, its turn, what grows in it */
export interface Field { x: number; z: number; w: number; d: number; turn: number; kind: Place['fields'][number]; y: number }
/** a stretch of fence, wall or hedge */
export interface Fence { x: number; z: number; turn: number; length: number }

export interface Settled {
  items: RegionItem[];
  roads: Road[];
  /** the railway and the road that its trains and cars go along */
  ways: WayDoc[];
  plots: Plot[];
  fields: Field[];
  fences: Fence[];
  /** FREE, ROAD, YARD, FIELD, PIT, RAIL or UNDER for each vertex, which field (from 1), and a ground laid there by hand (its index + 1) */
  use: Uint8Array;
  field: Uint8Array;
  floor: Uint8Array;
  /** the places of work, the ones that found no room, and the woods some of them stand in */
  sites: SiteArea[];
  missing: string[];
  woods: AreaMark[];
  /** what marks the wild stretches, and how much ground round it is kept free of plants (sights.ts) */
  sights: { x: number; z: number; r: number }[];
  /** the middle of the settlement */
  heart: [number, number] | null;
}

const WIDTH: Record<WayKind, number> = { road: 5.2, lane: 3.2, path: 1.6 }, STEEPEST: Record<WayKind, number> = { road: 0.13, lane: 0.19, path: 0.42 }, TIGHTEST: Record<WayKind, number> = { road: 9, lane: 6, path: 1.5 };
/** how long and how hard a way may be that leads to a lone building; and the buildings that stand with their feet in the water */
const WORTH = 900, WADES = /mill|quay|boat|hide|stilt|dock/;
/** lone buildings of which a country has many */
const COMMON = /bird-hide|boathouse|sheepfold|log-cabin|camp$|picnic|mountain-hut|wind-pump|treehouse|beach-huts|fishing-pier|pavilion|shrine|stupa|hillside/;
/** how many homes and public buildings a settlement of each size has */
const SIZE = [{ homes: 0, heart: 0, farms: 0, posts: 0 }, { homes: 0, heart: 0, farms: 1, posts: 2 }, { homes: 5, heart: 2, farms: 1, posts: 3 }, { homes: 11, heart: 4, farms: 1, posts: 4 }, { homes: 22, heart: 7, farms: 2, posts: 5 }];
/** the settlement a plan asks for: on a small land, a smaller one */
export function settlement(plan: RegionPlan) {
  const s = SIZE[clamp(Math.round(plan.people), 0, 4)], k = clamp(Math.min(plan.width, plan.depth) / 224, 0.5, 1);
  return { ...s, homes: Math.round(s.homes * k), heart: Math.ceil(s.heart * k) };
}
/** the way from one coarse vertex to the next: the eight neighbours, and the knight's moves between them */
const STEPS: [number, number, number][] = [];
for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if ((a || b) && (Math.max(Math.abs(a), Math.abs(b)) === 1 || Math.abs(a) + Math.abs(b) === 3)) STEPS.push([a, b, Math.hypot(a, b)]);

/** how long a way is, up to one of its points */
const lengthTo = (path: readonly (readonly [number, number, ...unknown[]])[], i: number) => { let s = 0; for (let k = 1; k <= i; k++) s += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]); return s; };

/** how much higher than its banks the way over a bridge is, `v` metres from its middle (as bridge-span.mjs builds it) */
const risesBy = (p: Record<string, unknown>, v: number) => { const l = (p.length as number) / 2, r = (p.rise as number | undefined) ?? 0.9; return p.type === 'arches' || p.type === 'timber' ? r * (0.5 + 0.5 * Math.cos((Math.PI * v) / l)) : p.type === 'moon' ? r * Math.max(0, 1 - (v / l) ** 2) : 0; };

/** picks from a list by share (the second thing in each entry, unless `share` says otherwise) */
export function pickOne<T>(list: T[], R: () => number, share: (t: T) => number = (t) => (t as unknown as number[])[1]): T {
  let v = R() * list.reduce((a, t) => a + share(t), 0);
  for (const t of list) { v -= share(t); if (v <= 0) return t; }
  return list[list.length - 1];
}

/** Lays out roads, a settlement, farms with their fields, and the buildings that stand alone; and shapes the ground for them. */
export function settleLand(plan: RegionPlan, place: Place, g: Grid, h: Float32Array, waters: Waters, /** where its village is not to stand */ avoid: [number, number][] = []): Settled {
  const R = rng(plan.seed * 41 + 13), N = new Noise2D(plan.seed * 43 + 1), S = Math.min(plan.width, plan.depth), W = plan.width / 2, D = plan.depth / 2, { deep } = waters;
  const out: Settled = { items: [], roads: [], ways: [], plots: [], fields: [], fences: [], use: new Uint8Array(g.n), field: new Uint8Array(g.n), floor: new Uint8Array(g.n), sites: [], missing: [], woods: [], sights: [], heart: null }, { use } = out;
  const marked = plan.marks.filter((m): m is PlaceMark => m.kind === 'village' || m.kind === 'farm' || m.kind === 'landmark' || m.kind === 'site'), drawn = plan.marks.filter((m): m is LineMark => m.kind === 'road'), drawnRail = plan.marks.find((m): m is LineMark => m.kind === 'rail');
  const kept = freeGround(plan), nobody = plan.people < 1 && !marked.length && !drawn.length && !drawnRail && !plan.works?.length;
  if (nobody && !kept.length) return out;

  // ---- the lie of the land, on a grid as coarse as a road is wide
  const c = Grid.over(plan.width, plan.depth, clamp(Math.round(S / 2.2), 96, 190)), ch = new Float32Array(c.n), cw = new Uint8Array(c.n), cs = new Float32Array(c.n), taken = new Uint8Array(c.n);
  let soft = h;
  const look = () => {
    soft = blur(h, g.nx, g.nz, Math.max(1, Math.round(1.6 / g.cell)), 2);
    for (let k = 0; k < c.n; k++) ch[k] = g.at(soft, c.x(k), c.z(k));
    for (let k = 0; k < c.n; k++) cs[k] = c.slope(ch, c.x(k), c.z(k), c.cell);
  };
  look();
  for (let k = 0; k < c.n; k++) {
    const x = c.x(k), z = c.z(k), e = c.cell * 0.36;
    for (const [a, b] of [[0, 0], [e, e], [-e, e], [e, -e], [-e, -e]]) { const v = deep[g.near(x + a, z + b)]; if (v > 0.02) cw[k] = 2; else if (v > -0.45 && !cw[k]) cw[k] = 1; }
  }
  const around = (f: Float32Array, m: number) => blur(f, c.nx, c.nz, Math.max(1, Math.round(m / c.cell)), 2), wetness = Float32Array.from(cw, (v) => (v === 2 ? 1 : 0));
  let low = Infinity, high = -Infinity;
  for (const v of ch) { low = Math.min(low, v); high = Math.max(high, v); }
  const altOf = (x: number, z: number) => (g.at(h, x, z) - Math.max(low, waters.toSea ? 0 : -99)) / Math.max(1, high - Math.max(low, waters.toSea ? 0 : -99));
  const wetAt = (x: number, z: number) => deep[g.near(x, z)];
  /** what becomes of a piece of ground that is to lie `y` high: beside water its bank is left standing */
  const banked = (k: number, y: number) => { const level = waters.levels ? waters.levels[k] : waters.level ?? DRY; return level > DRY / 2 ? Math.max(y, Math.min(h[k], level + 0.14)) : y; };
  const network: number[] = [];
  // islets: no road leads over the sea, so they are left to the birds
  const islet = new Uint8Array(c.n), salt = new Uint8Array(c.n);
  if (waters.toSea) {
    const part = new Int32Array(c.n).fill(-1), sizes: number[] = [];
    for (let k = 0; k < c.n; k++) salt[k] = waters.toSea[g.near(c.x(k), c.z(k))] === 0 ? 1 : 0;
    for (let s = 0; s < c.n; s++) {
      if (part[s] >= 0 || salt[s]) continue;
      const list = [s], id = sizes.length;
      part[s] = id;
      for (let q = 0; q < list.length; q++) { const k = list[q], i = k % c.nx; for (const m of [i > 0 ? k - 1 : -1, i < c.nx - 1 ? k + 1 : -1, k - c.nx, k + c.nx]) if (m >= 0 && m < c.n && part[m] < 0 && !salt[m]) { part[m] = id; list.push(m); } }
      sizes.push(list.length);
    }
    const main = sizes.indexOf(Math.max(...sizes));
    for (let k = 0; k < c.n; k++) if (part[k] >= 0 && part[k] !== main) { islet[k] = 1; taken[k] = FIELD; }
  }

  // ---- ways
  const winding = Float32Array.from({ length: c.n }, (_, k) => 0.3 * N.noise((k % c.nx) * 0.21, ((k / c.nx) | 0) * 0.21));
  /** where a way that was tried turned out too steep: what it costs, a metre, to go there again */
  const shun = new Float32Array(c.n);
  let steep: [x: number, z: number, by: number] | null = null;
  /** the railway: how far each vertex is from its middle, and which point of it is the nearest; and where ways cross it (a point of it, how wide) */
  let rail = null as (RailLine & { d: Float32Array; at: Int32Array }) | null;
  const crossings: { i: number; wide: number; kind: WayKind }[] = [];
  /** the ground under its bridges, where no way goes through */
  const beneath = new Uint8Array(c.n);
  /** the cheapest ways over the land from some places to everywhere else (or only as far as one point) */
  const flood = (from: number[], kind: WayKind, goal = -1) => {
    const cost = new Float32Array(c.n).fill(Infinity), back = new Int32Array(c.n).fill(-1), heap = new Heap(c.n), top = STEEPEST[kind], ease = top * 0.5, over = kind === 'path' ? 5 : 7;
    for (const k of from) { cost[k] = 0; heap.push(0, k); }
    while (heap.size) {
      const at = heap.top, k = heap.pop();
      if (k === goal) break;
      if (at > cost[k] + 1e-3) continue;
      const i = k % c.nx, j = (k / c.nx) | 0;
      for (const [a, b, l] of STEPS) {
        const x = i + a, z = j + b;
        if (x < 0 || z < 0 || x >= c.nx || z >= c.nz) continue;
        const m = z * c.nx + x;
        if (beneath[m]) continue;
        const len = l * c.cell, wet = cw[k] === 2 || cw[m] === 2, grade = wet ? 0 : Math.abs(ch[m] - ch[k]) / len, rim = x < 3 || z < 3 || x > c.nx - 4 || z > c.nz - 4;
        let v = len * (1 + (grade / ease) ** 2 * 0.7 + (grade > top ? 14 * (grade / top - 1) + 4 : 0) + (cs[m] > 0.3 ? 5 * (cs[m] - 0.3) : 0) + (wet ? (salt[m] ? over * 4 : over) : cw[m] === 1 ? 1.1 : 0) + (rim ? 2 : 0) + winding[m] + shun[m]);
        if (cw[m] === 2 && cw[k] !== 2) v += 12;
        if (taken[m] === ROAD && taken[k] === ROAD) v *= 0.25; else if (taken[m] === RAIL) v += taken[k] === RAIL ? len * 14 : 16; else if (taken[m] >= YARD) v += len * 40;
        v = Math.max(len * 0.1, v);
        // (rounded as it is stored: a sum a hair below its own rounded value would come back for ever)
        const sum = Math.fround(cost[k] + v);
        if (sum < cost[m]) { cost[m] = sum; back[m] = k; heap.push(sum, m); }
      }
    }
    return { cost, back };
  };
  const trail = (back: Int32Array, from: number) => { const line: number[] = [from]; let k = from; while (back[k] >= 0) { k = back[k]; line.push(k); } return line; };

  /**
   * Makes a way along a line: bridges its waters, evens out its climb, and cuts or banks up the ground under it. One that
   * would climb more than `limit` somewhere is not made (`steep` is where); one that is only `tried` changes nothing.
   */
  const lay = (kind: WayKind, raw: [number, number][], joins: { start?: number; end?: number } = {}, limit = Infinity, tried = false): Road | null => {
    let line = raw;
    for (let t = 0; t < (kind === 'path' ? 4 : 7); t++) line = line.map((p, i): [number, number] => (i === 0 || i === line.length - 1 ? p : [(line[i - 1][0] + 2 * p[0] + line[i + 1][0]) / 4, (line[i - 1][1] + 2 * p[1] + line[i + 1][1]) / 4]));
    line = rounded(line, TIGHTEST[kind]);
    const w = WIDTH[kind], half = w / 2, spans: [number, number][] = [];
    if (line.length < 4) return null;
    for (let i = 0; i < line.length; i++) {
      if (wetAt(...line[i]) <= -0.03) continue;
      let j = i;
      while (j + 1 < line.length && wetAt(...line[j + 1]) > -0.03) j++;
      const a = Math.max(0, i - 2), b = Math.min(line.length - 1, j + 2), last = spans[spans.length - 1];
      if (last && a - last[1] < 7) last[1] = b; else spans.push([a, b]);
      i = j + 1;
    }
    // the water under each bridge: its level, and its bed (measured along the way itself, which is where the water was met)
    const under = spans.map(([a, b]) => { let level = -Infinity, bed = Infinity; for (let i = a; i <= b; i++) { const k = g.near(...line[i]); if (deep[k] > -0.03) { level = Math.max(level, h[k] + deep[k]); bed = Math.min(bed, h[k]); } } return { level, bed }; });
    // in a gorge a way does not climb down to the water: it crosses higher up, where the banks come nearer to its own height
    const ground = line.map(([x, z]) => g.at(h, x, z)), decks = under.map(({ level }) => level + (kind === 'path' ? 0.75 : 1.25)), raised = new Uint8Array(spans.length), ends = line.length - 1;
    const climb = (i: number, by: 1 | -1, from: number) => { let run = 0, most = 0; for (let j = i + by; j >= 0 && j <= ends && run < 60; j += by) { run += Math.hypot(line[j][0] - line[j - by][0], line[j][1] - line[j - by][1]); if (run > 14 || j === 0 || j === ends) most = Math.max(most, Math.abs(((j ? j === ends ? joins.end : undefined : joins.start) ?? ground[j]) - from) / run); } return most; };
    spans.forEach(([a, b], q) => {
      const { bed } = under[q], first = decks[q], was = Math.max(climb(a, -1, first), climb(b, 1, first)), from = q ? spans[q - 1][1] + 6 : 4, to = q + 1 < spans.length ? spans[q + 1][0] - 6 : line.length - 5;
      if (was < STEEPEST[kind] || !Number.isFinite(first)) return;
      let best = was - 0.03, at: [number, number, number] | null = null;
      for (let deck = first + 1; deck < bed + 8.4; deck += 0.7) {
        let i = a, j = b;
        while (i > from && ground[i] < deck - 0.3) i--;
        while (j < to && ground[j] < deck - 0.3) j++;
        if (ground[i] < deck - 0.6 || ground[j] < deck - 0.6 || Math.hypot(line[j][0] - line[i][0], line[j][1] - line[i][1]) > 46) break;
        const v = Math.max(climb(i, -1, deck), climb(j, 1, deck)) + (deck - first) * 0.002;
        if (v < best) { best = v; at = [i, j, deck]; }
      }
      if (at) { spans[q] = [at[0], at[1]]; decks[q] = at[2]; raised[q] = 1; }
    });
    // a bridge is straight from bank to bank
    for (const [a, b] of spans) for (let i = a + 1; i < b; i++) { const t = (i - a) / (b - a); line[i] = [lerp(line[a][0], line[b][0], t), lerp(line[a][1], line[b][1], t)]; }
    const y = line.map(([x, z]) => g.at(h, x, z)), fixed = new Uint8Array(line.length), road: Road = { kind, path: [], width: w, bridges: [] }, n = line.length, decking: RegionItem[] = [];
    for (const [q, [a, b]] of spans.entries()) {
      const [ax, az] = line[a], [bx, bz] = line[b], span = Math.hypot(bx - ax, bz - az), { level, bed } = under[q];
      const deck = raised[q] ? decks[q] : Math.max(decks[q], Math.min(level + 3.2, Math.max(y[a], y[b])));
      for (let i = a; i <= b; i++) { y[i] = deck; fixed[i] = 1; }
      if (a === 0 || b === n - 1) continue;
      const how = kind === 'path' ? place.bridge.path : place.bridge.road, type = how.type as string;
      // (a chain of stones or a moon bridge is for a narrow stream; anything wider needs a deck)
      const plain = (type === 'stones' && span > 9) || (type === 'moon' && span > 13) || (type === 'logs' && span > 11);
      road.bridges.push({ x: (ax + bx) / 2, z: (az + bz) / 2, y: deck, turn: Math.atan2(bx - ax, bz - az), span, drop: clamp(deck - bed + 0.4, 0.6, 9) });
      decking.push({ asset: 'part/bridge-span', name: 'Bridge', role: 'bridge', x: (ax + bx) / 2, z: (az + bz) / 2, y: deck, rotY: Math.atan2(bx - ax, bz - az), params: { ...how, ...(plain ? { type: 'timber' } : {}), length: Math.round(clamp(span + 1, 3, 60) * 10) / 10, width: w + (kind === 'path' ? 0.2 : 0.8), drop: Math.round(clamp(deck - bed + 0.4, 0.6, 9) * 10) / 10, seed: tried ? 1 : 1 + Math.floor(R() * 40) } });
    }
    // where it crosses the railway it is as high as the rails are
    if (rail) line.forEach(([x, z], i) => { const k = g.near(x, z); if (rail!.d[k] < 2.7 && !fixed[i]) { y[i] = rail!.path[rail!.at[k]][2] + 0.33; fixed[i] = 1; } });
    if (joins.start !== undefined) { y[0] = joins.start; fixed[0] = 1; }
    if (joins.end !== undefined) { y[n - 1] = joins.end; fixed[n - 1] = 1; }
    // (the most it may climb from one point to the next: they stand closer together in a bend)
    const most = line.map((p, i) => STEEPEST[kind] * 1.15 * (i ? Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 1));
    // where two heights that are given ask for more, the whole stretch between them climbs alike
    for (let a = 0, b = 1; b < n; b++) {
      if (!fixed[b] && b < n - 1) continue;
      let run = 0;
      for (let i = a + 1; i <= b; i++) run += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      const need = (Math.abs(y[b] - y[a]) / Math.max(0.5, run)) * 1.04;
      if (fixed[a] && fixed[b] && need > STEEPEST[kind] * 1.15) for (let i = a + 1; i <= b; i++) most[i] = need * Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      a = b;
    }
    for (let t = 0; t < 60; t++) {
      for (let i = 1; i < n - 1; i++) if (!fixed[i]) y[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
      if (t % 6 === 5) { for (let i = 1; i < n; i++) if (!fixed[i]) y[i] = clamp(y[i], y[i - 1] - most[i], y[i - 1] + most[i]); for (let i = n - 2; i >= 0; i--) if (!fixed[i]) y[i] = clamp(y[i], y[i + 1] - most[i + 1], y[i + 1] + most[i + 1]); }
    }
    if (limit < Infinity) {
      // (ten metres at a time, measured along the way)
      const s = [0];
      for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
      let most = limit;
      steep = null;
      for (let i = 0, j = 0; j < n; j++) { while (s[j] - s[i + 1] >= 10) i++; if (s[j] - s[i] < Math.min(8, s[n - 1] * 0.9)) continue; const v = Math.abs(y[j] - y[i]) / (s[j] - s[i]); if (v > most) { most = v; steep = [...line[(i + j) >> 1], v]; } }
      if (steep) return null;
    }
    if (tried) return road;
    decking.forEach(bridge);
    if (rail) for (let i = 1, from = -1; i < n - 1; i++) {
      const k = g.near(...line[i]), on = rail.d[k] < 1.7;
      if (on) taken[c.near(...line[i])] = ROAD;
      if (on && from < 0) from = i;
      if (from < 0 || (on && i < n - 2)) continue;
      const mid = (from + i) >> 1, q = rail.at[g.near(...line[mid])], [ax, az] = line[Math.max(0, mid - 2)], [bx, bz] = line[Math.min(n - 1, mid + 2)], p = rail.path[Math.max(0, q - 2)], e = rail.path[Math.min(rail.path.length - 1, q + 2)];
      const turn = Math.atan2(bx - ax, bz - az) - Math.atan2(e[0] - p[0], e[1] - p[1]), sin = Math.max(0.3, Math.abs(Math.sin(turn)));
      crossings.push({ i: q, wide: clamp((w + 0.9 + 3 * Math.abs(Math.cos(turn))) / sin, w + 0.9, 14), kind });
      from = -1;
    }
    const spanned = new Uint8Array(n);
    for (const [a, b] of spans) for (let i = a + 1; i < b; i++) spanned[i] = 1;
    const near = new Map<number, [number, number]>();
    line.forEach(([x, z], i) => { if (!spanned[i]) g.each(x, z, half + 7, (k, d) => { const was = near.get(k); if (!was || d < was[0]) near.set(k, [d, i]); }); });
    for (const [k, [d, i]] of near) {
      if (deep[k] > -0.02 || (use[k] === YARD) || (use[k] === ROAD && d > half * 0.7) || (use[k] === RAIL && (rail!.d[k] < 1.95 || d > half))) continue;
      const q = d - half, gap = Math.abs(h[k] - y[i]), verge = clamp(gap * (kind === 'path' ? 1 : 1.7), 0.7, 6.5);
      if (q < 0) { h[k] = banked(k, lerp(h[k], y[i] - 0.05, kind === 'path' ? 0.85 : 1)); use[k] = ROAD; }
      else if (q < verge) h[k] = banked(k, lerp(h[k], y[i], smoothstep(verge, 0, q)));
    }
    line.forEach(([x, z], i) => { road.path.push([x, z, y[i]]); const k = c.near(x, z); if (!taken[k]) { taken[k] = ROAD; network.push(k); } });
    out.roads.push(road);
    return road;
  };
  const heightOfWay = (k: number) => { const x = c.x(k), z = c.z(k); let best = Infinity, y = g.at(h, x, z); for (const r of out.roads) for (const p of r.path) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < best) { best = d; y = p[2]; } } return best < 4 ? y : g.at(h, x, z); };
  /**
   * Joins a place to the nearest way there is, without a climb too steep for it: where the first line is too steep, others
   * that go round that spot. Where none will do, by the least steep of them if it `must` have one. If it is only `tried`,
   * nothing is made.
   */
  const connect = (x: number, z: number, kind: WayKind, worth: number, must = true, tried = false): Road | null => {
    if (!network.length) return null;
    const k = c.near(x, z), shunned: number[] = [];
    let way: Road | null = null, least: { pts: [number, number][]; end: number; by: number } | null = null;
    for (let t = 0; t < (tried ? 4 : 9) && !way; t++) {
      const { cost, back } = flood(network, kind, k);
      if (!(cost[k] < worth)) break;
      const line = trail(back, k);
      if (line.length < 3) break;
      const pts = line.map((q): [number, number] => [c.x(q), c.z(q)]), to = heightOfWay(line[line.length - 1]);
      pts[0] = [x, z];
      way = lay(kind, pts, { start: g.at(h, x, z), end: to }, STEEPEST[kind] * 1.45, tried);
      if (way || !steep) break;
      if (!least || steep[2] < least.by) least = { pts, end: to, by: steep[2] };
      c.each(steep[0], steep[1], t < 4 ? 9 : 15, (m) => { shun[m] += 12; shunned.push(m); });
    }
    for (const m of shunned) shun[m] = 0;
    return way ?? (must && least ? lay(kind, least.pts, { start: g.at(h, x, z), end: least.end }) : null);
  };

  // ---- building plots
  const corners = (p: Plot, m = 0): [number, number][] => { const co = Math.cos(p.turn), si = Math.sin(p.turn); return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => { const u = a * (p.w + m), v = b * (p.d + m); return [p.x + u * co + v * si, p.z - u * si + v * co]; }); };
  /** metres from a point to a plot's edge (negative inside it) */
  const toPlot = (p: { x: number; z: number; w: number; d: number; turn: number }, x: number, z: number) => { const co = Math.cos(p.turn), si = Math.sin(p.turn), u = Math.abs((x - p.x) * co - (z - p.z) * si) - p.w, v = Math.abs((x - p.x) * si + (z - p.z) * co) - p.d; return Math.max(u, v) > 0 ? Math.hypot(Math.max(0, u), Math.max(0, v)) : Math.max(u, v); };
  const clash = (a: Plot, b: Plot, m: number) => {
    const A = corners(a, m), B = corners(b);
    for (const p of [a, b]) for (const t of [p.turn, p.turn + Math.PI / 2]) { const x = Math.cos(t), z = -Math.sin(t), pa = A.map((q) => q[0] * x + q[1] * z), pb = B.map((q) => q[0] * x + q[1] * z); if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false; }
    return true;
  };
  /** the plot a building needs when its origin stands at a point, turned */
  const plotOf = (asset: string, x: number, z: number, turn: number, role: RegionItem['role'], grow = 0.3): Plot => {
    const b = boxOf(asset) ?? [-4, 0, -4, 4, 4, 4], co = Math.cos(turn), si = Math.sin(turn), u = (b[0] + b[3]) / 2, v = (b[2] + b[5]) / 2;
    return { x: x + u * co + v * si, z: z - u * si + v * co, w: (b[3] - b[0]) / 2 + grow, d: (b[5] - b[2]) / 2 + grow, turn, y: 0, role };
  };
  /** whether there is water under a plot or within `m` of it: looked at closely, for a brook is narrow */
  const soaked = (p: Plot, m: number, over = 0) => {
    const co = Math.cos(p.turn), si = Math.sin(p.turn);
    for (let u = -p.w - m; u <= p.w + m; u += 0.9) for (let v = -p.d - m; v <= p.d + m; v += 0.9) { const x = p.x + u * co + v * si, z = p.z - u * si + v * co; if (g.inside(x, z) && wetAt(x, z) > over) return true; }
    return false;
  };
  /** the ground under a plot: its mean height and how uneven it is, or null when it cannot be built on */
  const footing = (p: Plot, dry = 0.35): { y: number; rough: number } | null => {
    let s = 0, n = 0, least = Infinity, most = -Infinity;
    const co = Math.cos(p.turn), si = Math.sin(p.turn);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const u = (a / 2) * p.w, v = (b / 2) * p.d, x = p.x + u * co + v * si, z = p.z - u * si + v * co;
      if (!g.inside(x, z, 3) || wetAt(x, z) > -dry || use[g.near(x, z)] === ROAD) return null;
      const y = g.at(h, x, z);
      s += y; n++; least = Math.min(least, y); most = Math.max(most, y);
    }
    return dry >= 0 && soaked(p, 2) ? null : { y: s / n, rough: most - least };
  };
  const free = (p: Plot, m: number) => out.plots.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > o.w + o.d + p.w + p.d + m || !clash(p, o, m));
  /** levels the ground under a plot and slopes it back to the land around it: the deeper the cut, the wider its banks */
  const level = (p: { x: number; z: number; w: number; d: number; turn: number }, y: number, mark = true, least = 4.2) => {
    const reach = Math.max(least, 1.3 * Math.max(...corners(p as Plot).map(([x, z]) => Math.abs(g.at(h, x, z) - y))));
    g.each(p.x, p.z, Math.hypot(p.w, p.d) + reach + 1, (k, _d, x, z) => {
      if (deep[k] > -0.02) return;
      const q = toPlot(p, x, z);
      if (q <= 0) { if (use[k] !== ROAD) { h[k] = banked(k, y); if (mark) use[k] = YARD; } }
      else if (q < reach && use[k] === FREE) h[k] = banked(k, lerp(h[k], y, smoothstep(reach, 0, q)));
    });
    if (mark) for (const [x, z] of [[p.x, p.z], ...corners(p as Plot)]) if (g.inside(x, z)) taken[c.near(x, z)] = Math.max(taken[c.near(x, z)], YARD);
    if (mark) c.each(p.x, p.z, Math.hypot(p.w, p.d), (k, _d, x, z) => { if (toPlot(p, x, z) < 0 && taken[k] !== ROAD) taken[k] = YARD; });
  };
  const build = (b: Built | [string, number, Record<string, unknown>?], x: number, z: number, turn: number, role: RegionItem['role'], p: Plot, y: number): RegionItem => {
    p.y = y;
    level(p, y);
    out.plots.push(p);
    const item: RegionItem = { asset: b[0], x, z, y, rotY: turn, role, ...(b[2] ? { params: b[2] } : {}) };
    out.items.push(item);
    return item;
  };
  /** tries to stand a building beside a way, facing it */
  const beside = (road: Road, at: number, side: 1 | -1, b: Built, role: RegionItem['role'], verge: number): Plot | null => {
    const n = road.path.length, i = clamp(Math.round(at), 1, n - 2), [x, z, y] = road.path[i], a = road.path[Math.max(0, i - 3)], q = road.path[Math.min(n - 1, i + 3)], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1;
    const nx = (-(q[1] - a[1]) / l) * side, nz = ((q[0] - a[0]) / l) * side, box = boxOf(b[0]) ?? [-4, 0, -4, 4, 4, 4], turn = Math.atan2(-nx, -nz), away = road.width / 2 + verge + box[5];
    // (its middle, not its origin, stands opposite the point on the way)
    const mid = (box[0] + box[3]) / 2, ox = x + nx * away - mid * Math.cos(turn), oz = z + nz * away + mid * Math.sin(turn), p = plotOf(b[0], ox, oz, turn, role);
    if (!free(p, 1.6)) return null;
    const f = footing(p);
    if (!f || f.rough > 1.4 + 0.16 * Math.min(p.w, p.d) * 2) return null;
    const yy = clamp(f.y, y - 1.1, y + 1.5);
    build(b, ox, oz, turn, role, p, yy);
    return p;
  };

  /** a building where a lane ends, looking down it (the lane starts at that end) */
  const atEnd = (road: Road, b: Built): boolean => {
    const [x, z, y] = road.path[0], [px, pz] = road.path[Math.min(road.path.length - 1, 5)], turn = Math.atan2(px - x, pz - z), box = boxOf(b[0]) ?? [-4, 0, -4, 4, 4, 4], away = box[5] + 1.6, m = (box[0] + box[3]) / 2;
    const ox = x - Math.sin(turn) * away - m * Math.cos(turn), oz = z - Math.cos(turn) * away + m * Math.sin(turn), p = plotOf(b[0], ox, oz, turn, 'home'), f = footing(p);
    if (!f || f.rough > 3 || !free(p, 1.6)) return false;
    build(b, ox, oz, turn, 'home', p, clamp(f.y, y - 0.8, y + 0.9));
    return true;
  };
  /** remembers how things stand; calling what it gives back undoes everything done since */
  const keepsake = () => {
    const was = { h: h.slice(), use: use.slice(), taken: taken.slice(), ways: network.length, roads: out.roads.length, items: out.items.length, plots: out.plots.length, over: crossings.length };
    return () => { h.set(was.h); use.set(was.use); taken.set(was.taken); network.length = was.ways; out.roads.length = was.roads; out.items.length = was.items; out.plots.length = was.plots; crossings.length = was.over; };
  };

  /** levels the ground that is kept free for somebody to build on (`r` round its middle), well above any water beside it */
  const keep = (claim?: (p: Plot, reach: number) => void) => {
    for (const { x, z, r } of kept) {
      const p: Plot = { x, z, w: r * 0.8, d: r * 0.8, turn: 0, y: 0, role: 'free' };
      let sum = 0, n = 0, wet = -Infinity;
      g.each(x, z, r * 1.3, (k, d) => { if (deep[k] > 0.02) wet = Math.max(wet, h[k] + deep[k]); else if (d < r) { sum += h[k]; n++; } });
      p.y = Math.max(n ? sum / n : g.at(h, x, z), wet + 0.6);
      level(p, p.y);
      if (claim) claim(p, 8); else out.plots.push(p);
    }
  };

  // ---- the settlement
  if (nobody) { keep(); return out; }
  const village = marked.find((m) => m.kind === 'village'), size = settlement(plan), town = plan.people > 1 ? size : village ? settlement({ ...plan, people: 2 }) : null, green = town ? Math.min(24 + 2 * (town.homes + town.heart), S * 0.22) : 0;
  const slope14 = new Float32Array(c.n), water14 = around(wetness, 12), high30 = new Float32Array(c.n);
  /** how a village as wide as `r` would sit there: how much of it is water, and the gentle plane (its height, and how it falls) that takes the least digging */
  const seat = (x: number, z: number, r: number) => {
    const at: [number, number, number][] = [];
    let wet = 0, mean = 0, a = 0, b = 0, sq = 0, raise = 0, earth = 0;
    for (let q = 0; q < 33; q++) {
      const ring = Math.ceil(q / 8), o = (r * ring) / 4, t = q * 0.7854 + ring * 0.3, u = Math.cos(t) * o, v = Math.sin(t) * o;
      if (!c.inside(x + u, z + v)) { wet++; continue; }
      const k = g.near(x + u, z + v), y = deep[k] > 0 ? h[k] + deep[k] : ch[c.near(x + u, z + v)];
      if (deep[k] > 0) wet++;
      at.push([u, v, y]);
      mean += y; a += y * u; b += y * v; sq += u * u;
    }
    mean /= Math.max(1, at.length); a /= Math.max(1, sq); b /= Math.max(1, sq);
    const gentle = Math.min(1, 0.07 / Math.max(1e-6, Math.hypot(a, b)));
    a *= gentle; b *= gentle;
    for (const [u, v, y] of at) { const k = g.near(x + u, z + v), off = y - mean - a * u - b * v; earth += Math.abs(off) / at.length; if (deep[k] > 0) raise = Math.max(raise, off + 0.9); }
    return { wet: wet / 33, earth: earth + raise * 0.5, y: mean + raise, a, b };
  };
  const good = (x: number, z: number, wide: number) => {
    const k = c.near(x, z), fresh = waters.toFresh[g.near(x, z)], sea = waters.toSea ? waters.toSea[g.near(x, z)] : 1e5, near = Math.min(fresh, place.outposts.some((o) => o[1] === 'shore') ? sea : 1e5);
    if (cw[k] === 2 || islet[k] || wetAt(x, z) > -0.7 || avoid.some((p) => Math.hypot(p[0] - x, p[1] - z) < green * 1.1) || kept.some((p) => Math.hypot(p.x - x, p.z - z) < p.r * 1.15 + Math.max(10, wide * 0.7))) return -Infinity;
    const s = wide ? seat(x, z, wide) : null;
    return (s ? -s.wet * 9 - s.earth * 0.6 : -slope14[k] * 7 - water14[k] * 5) - altOf(x, z) * 1.6 + smoothstep(12, 26, near) * smoothstep(110, 50, near) * 0.9 - (Math.hypot(x / W, (z - D * 0.08) / D) ** 2) * 1.1 + 0.2 * N.noise(x / 40, z / 40);
  };
  const search = (score: (x: number, z: number) => number, margin: number, tries = 700): [number, number] | null => {
    let best = -Infinity, at: [number, number] | null = null;
    for (let q = 0; q < tries; q++) { const x = (R() * 2 - 1) * (W - margin), z = (R() * 2 - 1) * (D - margin), v = score(x, z); if (v > best) { best = v; at = [x, z]; } }
    return best > -50 ? at : null;
  };
  let heart: [number, number] | null = village ? [village.x, village.z] : null;
  if (!heart && drawn.length) { const p = drawn[0].path, m = curveThrough(p, 6); heart = m.reduce((b, q) => (good(q[0], q[1], green) > good(b[0], b[1], green) ? q : b), m[Math.floor(m.length / 2)]); }
  slope14.set(around(cs, 12));
  heart ??= search((x, z) => good(x, z, green), S * 0.17);
  if (!heart) { keep(); return out; }
  out.heart = heart;
  // a village stands on gentle ground: where the land has none to offer, on a terrace between the slope above and the one below
  if (town) {
    const [hx, hz] = heart, { y, a, b } = seat(hx, hz, green), shore = g.cell * 4 + 1;
    g.each(hx, hz, green * 2, (k, d, x, z) => {
      const t = smoothstep(green * 1.6, green * 0.85, d * (1 + 0.24 * N.fbm(x / 30, z / 30, 2))) * smoothstep(shore, shore + 8, waters.toFresh[k]) * (waters.toSea ? smoothstep(shore + 1, shore + 14, waters.toSea[k]) : 1);
      if (t <= 0) return;
      const flat = y + a * (x - hx) + b * (z - hz);
      h[k] = lerp(h[k], flat + Math.tanh(h[k] - flat), t);
    });
    look();
    slope14.set(around(cs, 12));
  }
  // (the land's height evened out over 30 m tells a rise from a hollow)
  high30.set(around(ch, 30));

  // ---- places of work and of leisure: they need the ground they need, so they choose first, and the roads go round them
  /** lays out the places of work at the roadside, or all the others: the ways that should lead to them */
  const fares = new Map<WayKind, ReturnType<typeof flood>>(), fare = (kind: WayKind) => { let f = fares.get(kind); if (!f) fares.set(kind, (f = flood([c.near(...heart!)], kind))); return f; };
  const ground: Ground = {
    plan, place, g, h, waters, use, floor: out.floor, heart, green: green || plan.people * 16, roads: out.roads, plots: out.plots, items: out.items, R, toPlot, plotOf, free, level, banked, land: (x, z) => c.at(ch, x, z), alt: altOf,
    hard: (x, z, kind) => fare(kind).cost[c.near(x, z)] / Math.max(40, Math.hypot(x - heart![0], z - heart![1])),
    within: (x, z, y, kind) => { const line = trail(fare(kind).back, c.near(x, z)); return line.length < 4 || !!lay(kind, line.map((k): [number, number] => [c.x(k), c.z(k)]), { start: y }, STEEPEST[kind] * 1.45, true); },
    claim: (p, reach) => {
      fares.clear();
      out.plots.push(p);
      c.each(p.x, p.z, Math.hypot(p.w, p.d), (k, _d, x, z) => { if (toPlot(p, x, z) < 1) taken[k] = YARD; });
      // the coarse land learns what has been dug and banked up, so that ways go round the new slopes
      c.each(p.x, p.z, Math.hypot(p.w, p.d) + reach, (k, _d, x, z) => { ch[k] = g.at(h, x, z); if (wetAt(x, z) > 0.02) cw[k] = 2; else if (cw[k] === 2) cw[k] = 1; });
      c.each(p.x, p.z, Math.hypot(p.w, p.d) + reach, (k, _d, x, z) => { cs[k] = c.slope(ch, x, z, c.cell); });
    },
  };
  const works = (roadside: boolean): [number, number, WayKind][] => {
    if (!plan.works?.length && !marked.some((m) => m.kind === 'site')) return [];
    const { sites, missing, woods, gates } = layWorks(ground, roadside);
    out.sites.push(...sites); out.missing.push(...missing); out.woods.push(...woods);
    return gates;
  };
  keep(ground.claim);
  const halt = plan.rail || drawnRail ? layRailway() : null, gates = works(false);
  if (halt) gates.push(halt);
  const near = kept.length ? flood([c.near(...heart)], 'lane').cost : null;
  for (const { x, z, r } of kept) {
    // (the way to a plot comes to the side that is easiest to reach from the village)
    const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, b]): [number, number, number] => { const o = r * 0.8 + 3.4, px = x + a * o, pz = z + b * o; return [px, pz, g.inside(px, pz, 4) && wetAt(px, pz) < -0.3 ? near![c.near(px, pz)] : Infinity]; });
    const [px, pz] = sides.reduce((a, b) => (b[2] < a[2] ? b : a));
    gates.push([px, pz, 'lane']);
  }

  // the way in, and (for anything larger than a farm) the way out on another side
  if (drawn.length) for (const m of drawn) lay('road', curveThrough(m.path, 4));
  else {
    const kind: WayKind = plan.people > 1 || village ? 'road' : 'lane', { cost, back } = flood([c.near(...heart)], kind), rim: { k: number; a: number; v: number }[] = [];
    for (let k = 0; k < c.n; k++) { const i = k % c.nx, j = (k / c.nx) | 0; if ((i === 0 || j === 0 || i === c.nx - 1 || j === c.nz - 1) && cw[k] === 0 && cost[k] < 1e6) rim.push({ k, a: Math.atan2(c.z(k) - heart[1], c.x(k) - heart[0]), v: cost[k] + (j === c.nz - 1 ? -10 : 0) }); }
    rim.sort((a, b) => a.v - b.v);
    const one = rim[0], two = one && kind === 'road' ? rim.slice(1).map((r) => { const d = Math.abs(((r.a - one.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); return { r, v: r.v + (d < 1.7 ? 400 * (1.7 - d) : 0) }; }).sort((a, b) => a.v - b.v)[0]?.r : null;
    if (!one) {
      // an island: its road runs from the settlement along the easy ground to the far side
      let far = -1, most = 0;
      for (let k = 0; k < c.n; k++) if (cw[k] === 0 && cs[k] < 0.18 && cost[k] < S * 1.1 && cost[k] - altOf(c.x(k), c.z(k)) * 60 > most) { most = cost[k] - altOf(c.x(k), c.z(k)) * 60; far = k; }
      if (far >= 0) lay(kind, trail(back, far).reverse().map((k): [number, number] => [c.x(k), c.z(k)]));
    } else {
      const pts = trail(back, one.k).map((k): [number, number] => [c.x(k), c.z(k)]);
      if (two) pts.push(...trail(back, two.k).reverse().slice(1).map((k): [number, number] => [c.x(k), c.z(k)]));
      lay(kind, pts);
    }
  }
  if (!out.roads.length) return out;
  for (const [x, z, kind] of gates) connect(x, z, kind, 2600);

  const nearestOn = (r: Road, x: number, z: number) => { let b = 0, d = Infinity; r.path.forEach((p, i) => { const q = Math.hypot(p[0] - x, p[1] - z); if (q < d) { d = q; b = i; } }); return b; };
  const main = out.roads[0], mid = nearestOn(main, ...heart);
  const line = (road: Road, from: number, list: [Built, RegionItem['role']][], reach: number) => {
    // four fronts: along both sides of the way, both ways from the middle; each spot goes to the first in the list that fits there
    const front = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0]].map(([dir, side, s]) => ({ dir, side: side as 1 | -1, s }));
    let turn = Math.floor(R() * 4), idle = 0;
    while (list.length && idle < 60) {
      const f = front[turn++ % 4], tried = new Set<string>();
      if (f.s > reach) { idle++; continue; }
      const took = list.findIndex(([b, role]) => {
        if (tried.has(b[0])) return false;
        tried.add(b[0]);
        const box = boxOf(b[0]) ?? [-4, 0, -4, 4, 4, 4], w = box[3] - box[0], at = from + f.dir * (f.s + w / 2 + 0.8);
        if (at < 6 || at > road.path.length - 6 || !beside(road, at, f.side, b, role, role === 'landmark' ? 2.4 : 1.6 + R() * 2.2)) return false;
        f.s += w + 1.8 + R() * (plan.people > 3 ? 2 : 5);
        return true;
      });
      if (took >= 0) { list.splice(took, 1); idle = 0; } else { f.s += 3; idle += 0.4; }
    }
  };
  if (town) {
    const want = town, homes: Built[] = Array.from({ length: want.homes }, () => pickOne(place.homes, R)), public_ = place.heart.filter((b) => R() < b[1] + (b === place.heart[0] ? 1 : 0)).slice(0, want.heart);
    // the church and the inn at the middle, houses from there outward on both sides
    const queue: [Built, RegionItem['role']][] = [];
    while (public_.length || homes.length) { if (public_.length) queue.push([public_.shift()!, 'landmark']); if (homes.length) queue.push([homes.shift()!, 'home']); if (homes.length && queue.length > 3) queue.push([homes.shift()!, 'home']); }
    const reach = 24 + want.homes * 5, church = queue[0];
    // (a church that finds no room in the middle of the street stands a little way off it)
    if (church[1] === 'landmark') { const first = [queue.shift()!]; line(main, mid, first, reach * 0.4); if (first.length) single([church[0][0], 'village', 1, church[0][2]]); }
    line(main, mid, queue, reach * 0.62);
    // (on rough ground the village stretches further along its road)
    for (const far of [1.25, 2]) if (queue.length) line(main, mid, queue, reach * far);
    // more houses than the street has room for stand along side lanes
    for (let t = 0; t < 3 && queue.length; t++) {
      const [hx, hz] = heart, ends = search((x, z) => { const d = Math.hypot(x - hx, z - hz), k = c.near(x, z); return d < 34 || d > 78 || cw[k] === 2 ? -Infinity : -slope14[k] * 8 - water14[k] * 6 - (taken[k] ? 9 : 0) - Math.abs(d - 56) * 0.02 + Math.min(...main.path.map((p) => Math.hypot(p[0] - x, p[1] - z))) * 0.05 + R() * 0.4; }, 14, 260);
      if (!ends) break;
      // (a lane that no house finds room on is not built after all)
      const before = keepsake(), many = queue.length, lane = connect(...ends, 'lane', 420);
      if (!lane) continue;
      const home = queue.findIndex((q) => q[1] === 'home');
      if (home >= 0 && atEnd(lane, queue[home][0])) queue.splice(home, 1);
      line(lane, Math.floor(lane.path.length * 0.45), queue, 60);
      if (queue.length === many) before();
    }
    // the street itself
    const verge = main.width / 2 + 0.7;
    let since = 0, at = 1 as 1 | -1;
    for (let i = Math.max(4, mid - Math.round(reach * 0.55)); i < Math.min(main.path.length - 4, mid + Math.round(reach * 0.55)); i++) {
      if (since++ < 9 + R() * 5) continue;
      since = 0; at = -at as 1 | -1;
      const [x, z, y] = main.path[i], a = main.path[i - 2], b = main.path[i + 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * at, nz = ((b[0] - a[0]) / l) * at, px = x + nx * verge, pz = z + nz * verge, thing = pickOne(place.street, R), box = boxOf(thing[0]) ?? [-0.5, 0, -0.5, 0.5, 1, 0.5], big = Math.max(0, box[5] - 0.6);
      const qx = px + nx * big, qz = pz + nz * big;
      if (wetAt(qx, qz) > -0.3 || out.plots.some((p) => toPlot(p, qx, qz) < 0.3 + big) || Math.abs(g.at(h, qx, qz) - y) > 0.5) continue;
      out.items.push({ asset: thing[0], x: qx, z: qz, rotY: Math.atan2(-nx, -nz), role: 'yard', ...(thing[2] ? { params: thing[2] } : {}) });
    }
  }

  // what stands at the roadside comes once there is a road
  for (const [x, z, kind] of works(true)) connect(x, z, kind, 2600);

  // ---- on a large land people live in more than one place: hamlets, a few houses along a lane of their own
  const hubs: [number, number][] = [heart], hamlets = plan.people > 1 ? Math.round((S / 256 - 1) * (plan.people - 1)) : 0;
  for (let q = 0; q < hamlets; q++) {
    const at = search((x, z) => (hubs.some((p) => Math.hypot(p[0] - x, p[1] - z) < 125) || out.plots.some((p) => toPlot(p, x, z) < 40) ? -Infinity : good(x, z, 30) + R() * 0.2), 30);
    if (!at) break;
    const before = keepsake(), lane = connect(...at, 'lane', 2600), common = pickOne(place.heart, R), homes: [Built, RegionItem['role']][] = Array.from({ length: 3 + Math.round(R() * 1.6) + (plan.people > 3 ? 2 : 0) }, () => [pickOne(place.homes, R), 'home']), many = homes.length;
    if (!lane) continue;
    if (atEnd(lane, homes[0][0])) homes.shift();
    if (!out.items.some((i) => i.asset === common[0])) homes.splice(1, 0, [common, 'landmark']);
    line(lane, 12, homes, 64);
    // (a lane on which only one house found room is not built after all)
    if (homes.length > many - 2) before(); else hubs.push(at);
  }

  // ---- farms, their yards and fields
  const farms: { x: number; z: number; turn: number }[] = [], farmMarks = marked.filter((m) => m.kind === 'farm'), many = Math.max(farmMarks.length, plan.farming > 0.02 || plan.people === 1 ? Math.round(size.farms * clamp(Math.floor(S / 160), 1, 3)) : 0);
  for (let q = 0; q < many; q++) {
    const fixed = farmMarks[q], alone = !out.plots.length;
    const spot: [number, number] | null = fixed ? [fixed.x, fixed.z] : alone && plan.people === 1 ? heart : search((x, z) => {
      const k = c.near(x, z), d = Math.min(...out.plots.map((p) => toPlot(p, x, z)), 999), e = Math.min(...farms.map((f) => Math.hypot(f.x - x, f.z - z)), 999);
      return cw[k] === 2 || wetAt(x, z) > -0.8 || d < 24 || e < 70 ? -Infinity : -slope14[k] * 9 - water14[k] * 5 - Math.abs(d - 46) * 0.018 - altOf(x, z) * 0.8 + R() * 0.3;
    }, S * 0.13);
    if (!spot) continue;
    const [x, z] = spot, r = 9.5, y = g.at(soft, x, z);
    level({ x, z, w: r, d: r, turn: 0 }, y, false, 6);
    const lane = connect(x, z, 'lane', 900), from = lane ? lane.path[Math.min(lane.path.length - 1, 12)] : [x, z + 10, 0], turn = Math.atan2(from[0] - x, from[1] - z);
    farms.push({ x, z, turn });
    // round a yard, the house looking down the lane and the barns to its sides
    const list = [place.farm[0], ...place.farm.slice(1).filter((b) => R() < b[1] + 0.25)].slice(0, plan.people === 1 ? 5 : 4), ring = [Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI * 0.74, -Math.PI * 0.74];
    list.forEach((b, i) => {
      const box = boxOf(b[0]) ?? [-4, 0, -4, 4, 4, 4];
      for (const [off, more] of [[0, 0], [0.2, 2], [-0.2, 2], [0.35, 5], [-0.35, 5], [0, 7]]) {
        const a = turn + ring[i] + off, dx = Math.sin(a), dz = Math.cos(a), t = Math.atan2(-dx, -dz), m = (box[0] + box[3]) / 2, away = r - 1.5 + more + box[5], ox = x + dx * away - m * Math.cos(t), oz = z + dz * away + m * Math.sin(t), p = plotOf(b[0], ox, oz, t, i ? 'farm' : 'home'), f = footing(p);
        if (!f || f.rough > 3.4 || !free(p, 1.4)) continue;
        build(b, ox, oz, t, i ? 'farm' : 'home', p, clamp(f.y, y - 0.7, y + 0.9));
        break;
      }
    });
    for (let t = 0; t < 4; t++) {
      const thing = pickOne(place.farmyard, R), a = turn + (t - 1.5) * 1.3 + 0.5, px = x + Math.sin(a) * (r - 3), pz = z + Math.cos(a) * (r - 3);
      if (out.plots.every((p) => toPlot(p, px, pz) > 1.7) && use[g.near(px, pz)] !== ROAD) out.items.push({ asset: thing[0], x: px, z: pz, rotY: a + Math.PI, role: 'yard', ...(thing[2] ? { params: thing[2] } : {}) });
    }
  }
  if (plan.farming > 0.02 && place.fields.length) layFields();

  // ---- buildings that stand by themselves
  const posts: Outpost[] = [], known = place.outposts.filter((o) => o[2] > 1), pool = place.outposts.filter((o) => !known.includes(o));
  for (const m of marked) if (m.kind === 'landmark') single([m.asset ?? place.heart[0][0], 'open', 1], [m.x, m.z]);
  const room = Math.round(size.posts * (S > 256 ? (S / 256) ** 1.25 : clamp(Math.sqrt(S / 256), 0.7, 1)));
  // what a country is known by is there if it can be: it chooses first
  for (const o of known) if (room && !posts.some((p) => p[2] === o[2]) && single(o)) posts.push(o);
  // (of what is small and common a large land may have two)
  for (let round = 0; round < (S > 300 ? 2 : 1); round++) {
    if (round) pool.push(...posts.filter((o) => COMMON.test(o[0])));
    while (posts.length < room && pool.length) { const p = pickOne(pool, R, (o) => o[2]); pool.splice(pool.indexOf(p), 1); if (single(p)) posts.push(p); }
  }
  // where hardly anyone lives, homes stand alone: most of them by the water, which gives them drink, fish and a way to get about
  if (plan.people === 1 && !village) for (let q = Math.round(2.4 * (S / 256) ** 1.25); q > 0; q--) {
    const [asset, , params] = pickOne(place.homes, R), spots: Outpost[1][] = WADES.test(asset) ? ['river', 'marsh', 'lake'] : ['lake', 'stream', 'open'];
    for (const spot of spots.splice(Math.floor(R() * 3)).concat(spots)) if (single([asset, spot, 1, params], undefined, 'home')) break;
  }

  // boats wait at a jetty where there is water to row on
  const berth = waters.lakes.filter((l) => l.r > 9).sort((a, b) => b.area - a.area)[0];
  if (berth && plan.people > 0 && plan.land !== 'wetland') jetty(berth.x, berth.z, berth.r);

  if (rail) layTrack(rail);
  layBelongings(ground, out.sites);
  if (rail) { out.ways.push({ kind: 'rail', path: rail.path, width: BED * 2, ...(rail.stop < 0 ? { passes: true } : {}) }); out.roads.push({ kind: 'rail', path: rail.path, width: BED * 2, bridges: [] }); }

  // cut and banked ground settles: beside ways and yards nothing stands steeper than earth will lie
  const loose: number[] = [], seen = new Uint8Array(g.n);
  for (let k = 0; k < g.n; k++) if (use[k] === ROAD || use[k] === YARD || use[k] === RAIL) g.each(g.x(k), g.z(k), 1.5 * g.cell, (m) => { if (use[m] === FREE && !seen[m]) { seen[m] = 1; loose.push(m); } });
  for (let from = 0, ring = 1; ring < Math.ceil(7 / g.cell); ring++) { const to = loose.length; for (let i = from; i < to; i++) { const k = loose[i]; for (const m of [k - 1, k + 1, k - g.nx, k + g.nx]) if (m >= 0 && m < g.n && !seen[m] && use[m] === FREE && deep[m] < -0.05) { seen[m] = 1; loose.push(m); } } from = to; }
  const lies = 0.5 * g.cell;
  for (let t = 0; t < 30; t++) for (const k of loose) {
    const x = k % g.nx;
    if (x < 1 || x > g.nx - 2 || k < g.nx || k >= g.n - g.nx || deep[k] > -0.05) continue;
    const l = h[k - 1], r = h[k + 1], u = h[k - g.nx], d = h[k + g.nx], least = Math.min(l, r, u, d), most = Math.max(l, r, u, d);
    if (h[k] - least > lies || most - h[k] > lies) h[k] = banked(k, lerp(h[k], (l + r + u + d) / 4, 0.6));
  }

  // ---- who drives through on the road that crosses the land: along the ground as it lies now, over bridges and rails, each on
  // its own side and well apart from the others
  const rim = ([x, z]: number[]) => Math.min(plan.width / 2 - Math.abs(x), plan.depth / 2 - Math.abs(z)) < 3, through = out.roads.find((r) => r.kind === 'road' && rim(r.path[0]) && rim(r.path[r.path.length - 1]));
  if (through && plan.people >= 1 && through.path.length > 40) {
    const decks = out.items.filter((i) => i.asset === 'part/bridge-span' && i.name === 'Bridge'), path = through.path.map(([x, z, y]): WayDoc['path'][number] => {
      for (const b of decks) { const dx = x - b.x, dz = z - b.z, u = dx * Math.cos(b.rotY) - dz * Math.sin(b.rotY), v = dx * Math.sin(b.rotY) + dz * Math.cos(b.rotY); if (Math.abs(u) < 2 && Math.abs(v) < (b.params!.length as number) / 2) return [x, z, y + risesBy(b.params!, v)]; }
      return rail && rail.d[g.near(x, z)] < 2.4 ? [x, z, y] : [x, z];
    }), L = lengthTo(path, path.length - 1), left = !!place.left;
    out.ways.push({ kind: 'road', path, width: through.width, ...(left ? { left } : {}) });
    const cars = [...place.cars.filter((b) => CLOSED.test(b[0])), ...(place.through ?? [])], many = cars.length ? clamp(Math.round(L / [300, 300, 190, 115, 85][clamp(Math.round(plan.people), 0, 4)]), 1, 7) : 0;
    // (not right at the border, nor close to a crossing)
    const spots = path.map((_, i) => i).filter((i) => i > 12 && i < path.length - 13 && !(rail && rail.d[g.near(path[i][0], path[i][1])] < 13));
    let back = R() < 0.5;
    for (let q = 0; q < many && spots.length > many * 12; q++, back = !back) {
      const car = pickOne(cars, R), box = boxOf(car[0]), params = painted(car, R), i = spots[Math.floor(((q + 0.25 + 0.5 * R()) / many) * spots.length)];
      const [x, z, y = g.at(h, x, z)] = path[i], t = headingAt(path, i, 2) + (back ? Math.PI : 0), aside = (left ? 1 : -1) * laneOf(through.width, box ? (box[3] - box[0]) / 2 : 1.1);
      out.items.push({ asset: car[0], ...(car[0] === 'vehicle/city-bus' ? { name: 'Bus' } : {}), role: 'vehicle', x: x + Math.cos(t) * aside, z: z - Math.sin(t) * aside, y, rotY: t, ...(params ? { params } : {}), ambient: true });
    }
  }
  return out;

  /** the bed of a railway, its bridges and its station: where the way to that begins */
  function layRailway(): [number, number, WayKind] | null {
    /** the ground of a station on one side of the track, if there is room: its platform lies along it */
    const beside = (x: number, z: number, t: number, y: number, s: number): Plot | null => {
      const ex = Math.cos(t) * s, ez = -Math.sin(t) * s, p: Plot = { x: x + ex * 7.15, z: z + ez * 7.15, w: 10.6, d: 5.7, turn: Math.atan2(-ex, -ez), y, role: 'landmark' }, f = footing(p);
      return !f || f.rough > 5 || Math.abs(f.y - y) > 3.5 || out.plots.some((o) => o.role !== 'rail' && clash(p, o, 2)) ? null : p;
    };
    const line = planRailway({ c, ch, cw, taken, seats: (x, z, t, y) => !!(beside(x, z, t, y, 1) ?? beside(x, z, t, y, -1)), barred: (k) => salt[k] === 1 || islet[k] === 1, g, h, deep, heart: heart!, green: green || 30, climb: place.rail?.climb ?? 0.025, shun: marked.filter((m) => m.kind !== 'village').map((m) => [m.x, m.z, m.kind === 'site' ? 44 : 28]), drawn: drawnRail?.path });
    if (!line) return null;
    const { path, spans, stop } = line, n = path.length, d = new Float32Array(g.n).fill(99), at = new Int32Array(g.n), bridged = new Uint8Array(n);
    for (const v of spans) bridged.fill(1, v.a, v.b + 1);
    for (const v of spans) { if (v.a && !spans.some((o) => o.b === v.a)) bridged[v.a] = 0; if (v.b < n - 1 && !spans.some((o) => o.a === v.b)) bridged[v.b] = 0; }
    path.forEach(([x, z], i) => g.each(x, z, 13.5, (k, q) => { if (q < d[k]) { d[k] = q; at[k] = i; } }));
    for (let k = 0; k < g.n; k++) {
      if (d[k] > 13.4 || use[k] !== FREE) continue;
      // (a bridge only keeps the land from rising through it; an embankment stands in the shallows at the edge of a lake)
      const over = bridged[at[k]], wet = deep[k] > -0.02, was = h[k], y = path[at[k]][2] - (over ? 0.35 : 0.06), q = d[k] - BED, bank = wet ? 1.8 : clamp(Math.abs(was - y) * 1.7, 0.8, 10.8);
      if (q >= bank || (over && (wet || was < y))) continue;
      const v = lerp(was, y, smoothstep(bank, 0, q));
      h[k] = wet ? Math.max(was, v) : banked(k, v);
      if (deep[k] > -49) deep[k] += was - h[k];
      if (q < 0 && !over) use[k] = RAIL;
    }
    path.forEach(([x, z, y], i) => {
      if (i % 9 === 4) out.plots.push({ x, z, w: 4.2, d: 5.4, turn: headingAt(path, i), y, role: 'rail' });
      c.each(x, z, 3.2, (k) => { if (bridged[i]) { taken[k] = YARD; beneath[k] = 1; } else if (!taken[k]) taken[k] = RAIL; });
      c.each(x, z, 14, (k, _d, cx, cz) => { ch[k] = g.at(h, cx, cz); });
    });
    for (let k = 0; k < c.n; k++) cs[k] = c.slope(ch, c.x(k), c.z(k), c.cell);
    for (const { a, b, drop } of spans) {
      // (its ends rest on the banks; at the border it is cut off with the land)
      const [ax, az, ay] = path[a], [bx, bz, by] = path[b], turn = Math.atan2(bx - ax, bz - az), road = place.bridge.road, stone = road.type === 'arches', on = a ? 0.3 : 0, off = b < n - 1 ? 0.3 : 0, more = (off - on) / 2;
      bridge({ asset: 'part/bridge-span', name: 'Railway bridge', role: 'bridge', x: (ax + bx) / 2 + Math.sin(turn) * more, z: (az + bz) / 2 + Math.cos(turn) * more, y: (ay + by) / 2, rotY: turn, params: { ...(stone ? { ...road, rise: 0 } : { type: 'girder' }), length: Math.round((Math.hypot(bx - ax, bz - az) + on + off) * 10) / 10, width: 4.6, drop: Math.round(drop * 10) / 10, seed: 1 + (a % 40) } });
    }
    rail = { ...line, d, at };
    if (stop < 0) return null;
    // its station, on the side of the village if there is room, with the platform along the track
    const [x, z, y] = path[stop], t = headingAt(path, stop), side = Math.cos(t) * (heart![0] - x) - Math.sin(t) * (heart![1] - z) > 0 ? 1 : -1, p = beside(x, z, t, y, side) ?? beside(x, z, t, y, -side);
    if (!p) { rail.stop = -1; return null; }
    const ex = -Math.sin(p.turn), ez = -Math.cos(p.turn);
    level(p, y); out.plots.push(p);
    out.items.push({ asset: 'building/railway-station', role: 'landmark', x: x + ex * 8.55, z: z + ez * 8.55, y, rotY: p.turn, params: { track: false } });
    return [x + ex * 15.6, z + ez * 15.6, 'lane'];
  }

  /** the track on its bed, in pieces as long as it bends evenly, with boards where ways cross it; the box its signaller sits in; and the train at the platform */
  function layTrack({ path, spans, stop }: RailLine) {
    const n = path.length, way = (i: number) => headingAt(path, i, 2), round = (v: number, k: number) => Math.round(v * k) / k, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    // (ways that cross close together share their boards)
    const over: { a: number; b: number; kind: WayKind }[] = [];
    for (const { i, wide, kind } of crossings.slice().sort((a, b) => a.i - b.i)) { const a = i - wide / 2, b = i + wide / 2, last = over[over.length - 1]; if (last && a - last.b < 1.5) { last.b = Math.max(last.b, b); if (kind === 'road') last.kind = kind; } else over.push({ a, b, kind }); }
    const cuts = [0, ...spans.flatMap((v) => [v.a, v.b]), n - 1];
    for (let q = 0; q + 1 < cuts.length; q++) {
      const deck = q % 2 === 1, end = cuts[q + 1];
      for (let a = cuts[q]; a < end;) {
        let b = end - a < 34 ? (end - a < 25 ? end : a + Math.round((end - a) / 2)) : a + 24;
        const hit = over.find((o) => o.a - 1.2 < b && o.b + 1.2 > b);
        if (hit && b < end) b = Math.ceil(hit.b + 1.3) >= end - 3 ? end : Math.ceil(hit.b + 1.3);
        const [ax, az, ay] = path[a], [bx, bz, by] = path[b], turn = Math.atan2(bx - ax, bz - az), on = over.find((o) => o.a > a && o.b < b), chord = Math.hypot(bx - ax, bz - az);
        out.items.push({ asset: 'thing/rails', name: 'Railway track', role: 'track', x: (ax + bx) / 2, z: (az + bz) / 2, y: (ay + by) / 2, rotY: turn, params: {
          length: round(chord, 100), from: round((wrap(way(a) - turn) * 180) / Math.PI, 10), to: round((wrap(way(b) - turn) * 180) / Math.PI, 10), climb: round(by - ay, 100), ...(deck ? { bed: false } : {}),
          ...(on ? { crossing: round(on.b - on.a, 10), crossAt: round((((on.a + on.b) / 2 - a) / (b - a) - 0.5) * chord, 10) } : {}),
        } });
        a = b;
      }
    }
    // beside the crossing of the widest road
    const chief = over.filter((o) => o.kind === 'road')[0] ?? over[0];
    if (chief) for (const [i, s] of [[chief.b + 8, 1], [chief.a - 8, 1], [chief.b + 8, -1], [chief.a - 8, -1]]) {
      const k = Math.round(i);
      if (k < 12 || k > n - 12 || (stop >= 0 && Math.abs(k - stop) < 20)) continue;
      const [x, z, y] = path[k], t = way(k), ex = Math.cos(t) * s, ez = -Math.sin(t) * s, turn = Math.atan2(-ex, -ez), p: Plot = { x: x + ex * 6.4, z: z + ez * 6.4, w: 4.6, d: 3.6, turn, y, role: 'work' }, f = footing(p);
      if (!f || f.rough > 2.6 || Math.abs(f.y - y) > 2 || out.plots.some((o) => o.role !== 'rail' && clash(p, o, 1))) continue;
      level(p, y - 0.06); out.plots.push(p);
      out.items.push({ asset: 'building/signal-box', role: 'work', x: x + ex * 6.4, z: z + ez * 6.4, y: y - 0.06, rotY: turn, params: { track: false } });
      break;
    }
    // two cars back to back, so that it can go either way: at the platform, or else on even track somewhere near the middle
    const even = (i: number) => !spans.some((v) => i > v.a - 23 && i < v.b + 23) && !over.some((o) => i > o.a - 23 && i < o.b + 23) && Math.abs(wrap(way(i + 18) - way(i - 18))) < 0.3;
    const rests = stop >= 0 ? stop : Array.from({ length: Math.max(0, n - 60) }, (_, i) => i + 30).filter(even).sort((a, b) => Math.abs(a - n / 2) - Math.abs(b - n / 2))[0];
    if (rests === undefined || !place.rail) return;
    const [asset, , params] = place.rail.train, box = boxOf(asset) ?? [-1.6, 0, -9.8, 1.6, 4.6, 9.8], s = lengthTo(path, rests);
    for (const back of [false, true]) {
      const at = s + (back ? 1 : -1) * (box[2] - 0.08);
      let i = 1, run = lengthTo(path, 0);
      while (i < n - 1) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); if (run + l >= at) break; run += l; i++; }
      const p = path[i - 1], q = path[i], t = clamp((at - run) / Math.max(1e-6, Math.hypot(q[0] - p[0], q[1] - p[1])), 0, 1);
      out.items.push({ asset, role: 'vehicle', x: lerp(p[0], q[0], t), z: lerp(p[1], q[1], t), y: lerp(p[2], q[2], t) + RAIL_TOP, rotY: way(i) + (back ? Math.PI : 0), ...(params ? { params } : {}), ambient: true });
    }
  }

  /** puts up a bridge; nothing grows in its shade, or stands there */
  function bridge(b: RegionItem) {
    const w = (b.params!.width as number) / 2, d = (b.params!.length as number) / 2;
    out.items.push(b);
    g.each(b.x, b.z, Math.hypot(w, d) + 1, (k, _d, x, z) => { if (use[k] === FREE && toPlot({ x: b.x, z: b.z, w, d, turn: b.rotY }, x, z) < 0.3) use[k] = UNDER; });
  }

  /** a jetty from a lake's shore, with a boat beside it */
  function jetty(lx: number, lz: number, r: number) {
    let best: [number, number, number, number] | null = null, d = Infinity;
    for (let q = 0; q < 24; q++) {
      const a = (q / 24) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      for (let s = r * 0.4; s < r * 2.2; s += 0.6) {
        const x = lx + dx * s, z = lz + dz * s;
        if (!g.inside(x, z, 4)) break;
        // (and nothing crosses the water there)
        if (wetAt(x, z) < -0.05) { const way = heart ? Math.hypot(x - heart[0], z - heart[1]) : 0; if (way < d && wetAt(x - dx * 6, z - dz * 6) > 0.35 && [-2, 0, 2, 4, 6, 8, 10, 12].every((e) => [-2.6, 0, 2.6].every((w) => { const k = g.near(x - dx * e - dz * w, z - dz * e + dx * w); return use[k] === FREE || use[k] === FIELD; }))) { d = way; best = [x, z, dx, dz]; } break; }
      }
    }
    if (!best) return;
    const [x, z, dx, dz] = best, lvl = h[g.near(x - dx * 3, z - dz * 3)] + wetAt(x - dx * 3, z - dz * 3), turn = Math.atan2(dx, dz);
    out.items.push({ asset: 'thing/jetty', role: 'work', x: x - dx * 6, z: z - dz * 6, y: lvl + 0.45, rotY: turn });
    out.items.push({ asset: 'thing/dinghy', role: 'work', x: x - dx * 8 + dz * 2.3, z: z - dz * 8 - dx * 2.3, y: lvl - 0.14, rotY: turn + 0.1 });
    connect(x + dx * 1.5, z + dz * 1.5, 'path', 260);
  }

  /** finds the spot a lone building needs, builds it there and leads a way to it */
  function single(o: Outpost, at?: [number, number], role: RegionItem['role'] = 'landmark'): boolean {
    const [asset, spot, , params] = o, box = boxOf(asset) ?? [-4, 0, -4, 4, 4, 4], r = Math.hypot(box[3] - box[0], box[5] - box[2]) / 2, id = asset.split('/')[1], floats = id === 'houseboat', deck = id === 'pier' || id === 'fishing-pier';
    const fresh = (x: number, z: number) => waters.toFresh[g.near(x, z)], sea = (x: number, z: number) => (waters.toSea ? waters.toSea[g.near(x, z)] : 1e5);
    /** the way to the nearest water, felt out all round a point */
    const toWater = (x: number, z: number, far: number): [number, number, number] | null => {
      for (let s = 2; s <= far; s += 1.5) { let sx = 0, sz = 0, n = 0; for (let q = 0; q < 20; q++) { const a = (q / 20) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); if (g.inside(x + dx * s, z + dz * s) && wetAt(x + dx * s, z + dz * s) > 0.1) { sx += dx; sz += dz; n++; } } const l = Math.hypot(sx, sz); if (n && l > 0.2) return [sx / l, sz / l, s]; }
      return null;
    };
    const clear = (x: number, z: number, m: number) => out.plots.every((p) => toPlot(p, x, z) > r + m), dist = (x: number, z: number) => (heart ? Math.hypot(x - heart[0], z - heart[1]) : 0);
    const spots: { v: number; x: number; z: number; face: [number, number] | null }[] = at ? [{ v: 0, x: at[0], z: at[1], face: null }] : [];
    if (!at && (spot === 'stream' || spot === 'river' || spot === 'lake' || spot === 'shore' || spot === 'marsh')) {
      const want = spot === 'shore' ? waters.toSea : waters.toFresh;
      if (!want || ((spot === 'stream' || spot === 'river') && !waters.rivers.length) || (spot === 'lake' && !waters.lakes.length)) return false;
      // how far back from the water its middle stands
      const back = deck ? 1.5 : floats ? -3.2 : id === 'watermill' ? 6.2 : id === 'boathouse' ? 8.6 : id === 'quay' ? 6.6 : id === 'bird-hide' ? 3.4 : spot === 'river' ? r + 5 : spot === 'shore' ? box[5] + 5 : id === 'stilt-house' ? box[5] - 0.5 : box[5] + 3;
      for (let q = 0; q < 900; q++) {
        let x = (R() * 2 - 1) * (W - r - 5), z = (R() * 2 - 1) * (D - r - 5);
        if (spot === 'lake') { const l = waters.lakes[Math.floor(R() * waters.lakes.length)], a = R() * 7, s = l.r * (0.8 + R()); x = l.x + Math.cos(a) * s; z = l.z + Math.sin(a) * s; }
        else if (spot === 'river' || spot === 'stream') { const v = waters.rivers[spot === 'stream' ? Math.floor(R() * waters.rivers.length) : 0]; if (v.dry) continue; const p = v.path[Math.floor(R() * v.path.length)], a = R() * 7, s = p[2] + back; x = p[0] + Math.cos(a) * s; z = p[1] + Math.sin(a) * s; }
        if (!g.inside(x, z, r + 4)) continue;
        const d = want[g.near(x, z)];
        if (floats ? wetAt(x, z) < 0.6 : Math.abs(d - Math.max(0, back)) > 1.6 || wetAt(x, z) > -0.15) continue;
        if (!clear(x, z, 6) || islet[c.near(x, z)]) continue;
        const w = floats ? [0, 1, 0] as [number, number, number] : toWater(x, z, back + 14);
        if (!w) continue;
        const k = c.near(x, z), reach = deck ? -box[2] : 0, open = deck ? (wetAt(x + w[0] * reach * 0.5, z + w[1] * reach * 0.5) > 0.3 && wetAt(x + w[0] * reach, z + w[1] * reach) > 0.3 ? 0 : 60) : 0;
        if (deck && !g.inside(x + w[0] * (reach + 4), z + w[1] * (reach + 4))) continue;
        // (there is land behind it for the way that leads there)
        if (!floats && !deck && [2, 8].some((m) => { const b = m - box[2]; return !g.inside(x - w[0] * b, z - w[1] * b, 2) || wetAt(x - w[0] * b, z - w[1] * b) > -0.1; })) continue;
        // (one that does not stand in the water by nature keeps out of it)
        if (!deck && !floats && !WADES.test(id) && soaked(plotOf(asset, x, z, Math.atan2(w[0], w[1]), 'landmark'), 0.5, -0.1)) continue;
        const v = -slope14[k] * 6 - open - Math.abs(dist(x, z) - 60) * 0.008 + R() * 0.5 - (taken[k] ? 8 : 0);
        if (v > -20) spots.push({ v, x, z, face: [w[0], w[1]] });
      }
    } else if (!at) {
      const reached = network.length ? flood(network, 'path').cost : null;
      for (let q = 0; q < 420; q++) {
        const x = (R() * 2 - 1) * (W - r - 6), z = (R() * 2 - 1) * (D - r - 6), k = c.near(x, z), a = altOf(x, z), s = slope14[k], top = ch[k] - c.at(high30, x, z);
        if (cw[k] === 2 || wetAt(x, z) > -0.8 || !clear(x, z, 12) || taken[k] >= YARD || (reached && reached[k] > WORTH)) continue;
        const flat = -Math.max(0, s - 0.1) * 7, far = dist(x, z);
        let v = flat * 1.4 - Math.abs(far - S * 0.28) * 0.012 - Math.abs(fresh(x, z) - 40) * 0.004;
        if (spot === 'summit') v = a < 0.5 ? -Infinity : flat * 0.6 + a * 2 + clamp(top, -2, 6) * 0.35;
        else if (spot === 'height') v = a < 0.25 ? -Infinity : flat + clamp(top, -2, 3) * 0.4 - Math.abs(a - 0.55) - Math.abs(far - S * 0.32) * 0.006;
        else if (spot === 'headland') { const e = Math.min(sea(x, z), plan.land === 'canyon' ? 30 : 1e4); v = e > 40 || a < 0.05 ? -Infinity : flat + clamp(top, -2, 4) * 0.3 + oceanRound(x, z) * 2.4 - Math.abs(e - 16) * 0.03; }
        else if (spot === 'snow') v = a < (place.snow ?? 2) + 0.1 ? -Infinity : flat * 1.4 - Math.abs(far - S * 0.28) * 0.012 - a;
        else if (spot === 'wood') v = flat - Math.abs(far - S * 0.3) * 0.01 + N.fbm(x / 50, z / 50, 2);
        else if (spot === 'village') v = far > 90 ? -Infinity : flat - Math.abs(far - 38) * 0.03 + clamp(top, -2, 3) * 0.2;
        if (v > -50) spots.push({ v, x, z, face: null });
      }
    }
    const own = params ? { params } : {}, askew = (R() - 0.5) * 0.3, dry = (face: unknown) => (face ? -9 : 0.3);
    // front to the water, except the piers (which lead out from it) and the mill (its wheel is on its right side); the others face the village
    const turned = (x: number, z: number, face: [number, number] | null) => {
      if (face) return deck ? Math.atan2(-face[0], -face[1]) : id === 'watermill' ? Math.atan2(-face[1], face[0]) : Math.atan2(face[0], face[1]);
      const e = spot === 'headland' && id !== 'light-station' ? toWater(x, z, 50) : null, to = e ? [x + e[0], z + e[1]] : heart ?? [x, z + 1];
      return Math.atan2(to[0] - x, to[1] - z) + askew;
    };
    spots.sort((a, b) => b.v - a.v);
    const kind: WayKind = spot === 'summit' || spot === 'wood' || spot === 'marsh' || spot === 'height' || spot === 'snow' ? 'path' : 'lane';
    /** where the way to it ends: at its door, or behind it where its front is to the water */
    const gate = (x: number, z: number, face: [number, number] | null, turn: number): [number, number] => { const s = face ? box[2] - 2 : box[5] + 2.2; return [x + Math.sin(turn) * s, z + Math.cos(turn) * s]; };
    // of the best spots it has room on, the one where all of it finds the evenest footing, and to which one can walk
    let judged: { v: number; s: (typeof spots)[0] }[] = [];
    for (const s of spots) {
      if (floats || deck) { judged = [{ v: 0, s }]; break; }
      const p = plotOf(asset, s.x, s.z, turned(s.x, s.z, s.face), role);
      if (!free(p, 2)) continue;
      const f = footing(p, dry(s.face));
      if (!f || (!at && f.rough > (spot === 'summit' || spot === 'height' ? Math.min(15, 5 + r * 0.8) : Math.min(9, 2.4 + r * 0.42)))) continue;
      judged.push({ v: s.v - f.rough * 0.12, s });
      if (judged.length === 30) break;
    }
    judged.sort((a, b) => b.v - a.v);
    const chosen = (at || floats || deck || !network.length ? judged[0] : judged.slice(0, 8).find(({ s }) => connect(...gate(s.x, s.z, s.face, turned(s.x, s.z, s.face)), 'path', WORTH * 1.25, false, true)))?.s;
    if (!chosen) return false;
    const { x, z, face } = chosen, turn = turned(x, z, face);
    if (floats) { const w = waters.rivers[0], p = w?.path.reduce((b, q) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? q : b), w.path[0]); out.items.push({ asset, x, z, y: h[g.near(x, z)] + wetAt(x, z), rotY: p ? Math.atan2(p[0] - x, p[1] - z) + Math.PI / 2 : 0, role, ...own }); return true; }
    if (deck) { out.items.push({ asset, x, z, y: g.at(h, x, z), rotY: turn, role, ...own }); out.plots.push({ ...plotOf(asset, x, z, turn, role), y: g.at(h, x, z) }); connect(x - face![0] * 5, z - face![1] * 5, 'path', 500); return true; }
    const p = plotOf(asset, x, z, turn, role);
    // beside water, a building stands at the height of its bank
    const lvl = face ? shoreLevel(x, z, face) : -Infinity, y = face && lvl > -900 ? clamp(g.at(h, x, z), lvl + 0.35, lvl + (id === 'quay' ? 1.25 : id === 'watermill' ? 0.9 : 1.6)) : footing(p, dry(face))!.y;
    if (id === 'quay') quay(x, z, turn, lvl);
    build([asset, 1, params], x, z, turn, role, p, y);
    const to = gate(x, z, face, turn);
    // (where no cart can go, people walk)
    if (!connect(...to, kind, WORTH * 1.25, kind === 'path') && kind !== 'path') connect(...to, 'path', WORTH * 1.25);
    return true;
  }
  function shoreLevel(x: number, z: number, f: [number, number]) { for (let s = 0; s < 30; s += 1) { const k = g.near(x + f[0] * s, z + f[1] * s); if (deep[k] > 0.05) return h[k] + deep[k]; } return DRY; }
  /** a quay has deep water right against its wall */
  function quay(x: number, z: number, turn: number, lvl: number) {
    const co = Math.cos(turn), si = Math.sin(turn);
    g.each(x, z, 22, (k, _d, vx, vz) => {
      const u = (vx - x) * co - (vz - z) * si, v = (vx - x) * si + (vz - z) * co;
      if (Math.abs(u) > 9.4 || v < 5.9 || v > 17) return;
      const t = smoothstep(17, 9, v) * smoothstep(9.4, 7.4, Math.abs(u));
      h[k] = Math.min(h[k], lerp(h[k], lvl - 1.7, t));
      if (h[k] < lvl) { deep[k] = lvl - h[k]; if (waters.levels) waters.levels[k] = lvl; }
    });
  }
  /** how much of the horizon round a point is sea */
  function oceanRound(x: number, z: number) { let n = 0; for (let q = 0; q < 16; q++) { const a = (q / 16) * Math.PI * 2; if (waters.toSea && waters.toSea[g.near(x + Math.cos(a) * 34, z + Math.sin(a) * 34)] === 0) n++; } return n / 16; }

  /** lays fields round the farms, along the ways, until enough of the good ground is farmed */
  function layFields() {
    const goal = plan.farming * plan.width * plan.depth * 0.24, seats = farms.length ? farms : [{ x: heart![0], z: heart![1], turn: 0 }];
    let done = 0, last = '';
    const plots: { x: number; z: number; w: number; d: number; turn: number; far: number }[] = [];
    for (const f of seats) {
      // rows follow the lie of the land: across the slope, or along the lane on the flat
      const gx = c.at(ch, f.x + 16, f.z) - c.at(ch, f.x - 16, f.z), gz = c.at(ch, f.x, f.z + 16) - c.at(ch, f.x, f.z - 16), turn = Math.hypot(gx, gz) > 1.2 ? Math.atan2(gx, gz) : f.turn, co = Math.cos(turn), si = Math.sin(turn);
      let v = -5.5 * 28;
      for (let j = 0; j < 11; j++) {
        const d = 11 + R() * 5;
        let u = -4.5 * 36 + R() * 14;
        for (let i = 0; i < 9; i++) { const w = 14 + R() * 8, cu = u + w, cv = v + d; plots.push({ x: f.x + cu * co + cv * si, z: f.z - cu * si + cv * co, w: w - 0.7, d: d - 0.7, turn, far: Math.hypot(cu, cv) }); u += w * 2; }
        v += d * 2;
      }
    }
    plots.sort((a, b) => a.far - b.far);
    for (const p of plots) {
      if (done >= goal || out.fields.length > 250) break;
      let ok = 0, n = 0, s = 0, least = Infinity, most = -Infinity;
      const co = Math.cos(p.turn), si = Math.sin(p.turn);
      for (let a = -4; a <= 4; a++) for (let b = -3; b <= 3; b++) {
        const u = (a / 4) * p.w, v = (b / 3) * p.d, x = p.x + u * co + v * si, z = p.z - u * si + v * co;
        n++;
        if (!g.inside(x, z, 2)) continue;
        const k = g.near(x, z), y = h[k];
        if (use[k] !== FREE || deep[k] > -0.4 || c.slope(ch, x, z, 5) > 0.28) continue;
        ok++; s += y; least = Math.min(least, y); most = Math.max(most, y);
      }
      // (nobody ploughs between the tents of a camp site)
      if (ok < n * 0.8 || out.sites.some((q) => clash({ ...p, y: 0, role: 'farm' }, { ...q, y: 0, role: 'work' }, 2))) continue;
      const list = place.fields.filter((f) => f.id !== last), kind = pickOne(list.length ? list : place.fields, R, (f) => f.share), y = s / ok, id = out.fields.length + 1, wet = kind.id === 'paddy' && (waters.levels !== null) && most - least < 2.6;
      last = kind.id;
      out.fields.push({ ...p, kind, y });
      const keep = { ...p, w: p.w + 0.4, d: p.d + 0.4 }, own = new Map<number, number>();
      g.each(p.x, p.z, Math.hypot(p.w, p.d) + 1, (k, _d, x, z) => { const q = toPlot(keep, x, z); if (q <= 0 && use[k] === FREE && deep[k] <= -0.3) own.set(k, q); });
      // (the bund follows a brook or a road that takes a corner off it)
      if (wet) for (const [k, q] of own) g.each(g.x(k), g.z(k), 1.5, (m, far) => { if (!own.has(m)) own.set(k, Math.max(own.get(k)!, q, -far)); });
      for (const [k, q] of own) {
        use[k] = FIELD; out.field[k] = id;
        // a paddy lies level behind its bund and holds a hand of water; other fields are only smoother than the wild
        if (wet) { const t = smoothstep(-0.7, -1.5, q); h[k] = lerp(y + 0.2, y - 0.13, t); if (t > 0.2) { waters.levels![k] = y; deep[k] = y - h[k]; } else if (q < -0.2) waters.levels![k] = Math.max(waters.levels![k], y); }
        else h[k] = banked(k, lerp(h[k], c.at(ch, g.x(k), g.z(k)), 0.7));
      }
      done += 4 * p.w * p.d * (ok / n);
      if (kind.id === 'paddy') continue;
      // its fence: the sides it does not share with one already fenced, with a gate towards the farm
      const sides: [number, number, number, number][] = [[0, 1, p.w, 0], [0, -1, p.w, Math.PI], [1, 0, p.d, Math.PI / 2], [-1, 0, p.d, -Math.PI / 2]];
      let gate = 0, near = Infinity;
      sides.forEach(([a, b], i) => { const x = p.x + a * p.w * co + b * p.d * si, z = p.z - a * p.w * si + b * p.d * co, d = Math.min(...seats.map((f) => Math.hypot(f.x - x, f.z - z))); if (d < near) { near = d; gate = i; } });
      sides.forEach(([a, b, half, t], i) => {
        const pieces = Math.max(1, Math.round((half * 2) / 5)), len = (half * 2) / pieces;
        for (let q = 0; q < pieces; q++) {
          if (i === gate && q === pieces >> 1) continue;
          const o = -half + (q + 0.5) * len, u = a ? a * (p.w + 0.2) : o, v = b ? b * (p.d + 0.2) : o, turn = p.turn + t, ex = Math.cos(turn), ez = -Math.sin(turn);
          let x = p.x + u * co + v * si, z = p.z - u * si + v * co, long = len;
          if (!g.inside(x, z, 1.5) || deep[g.near(x, z)] > -0.25 || c.slope(ch, x, z, 3) > 0.34) continue;
          // (it ends where a way or a track begins: a wall is built in whole pieces, a hedge is grown as long as it fits)
          let from = 0, to = 0, run = 0;
          const steps = Math.round(len / 0.5), free = (i: number) => { const s = ((i + 0.5) / steps - 0.5) * len; for (const w of [0, -1, 1]) { const px = x + ex * s - ez * w, pz = z + ez * s + ex * w; if (g.inside(px, pz)) { const k = use[g.near(px, pz)]; if (k !== FREE && k !== FIELD) return false; } } return true; };
          for (let i = 0; i <= steps; i++) { if (i < steps && free(i)) { if (++run > to - from) { from = i + 1 - run; to = i + 1; } } else run = 0; }
          if (to - from < steps) { long = ((to - from) / steps) * len; if (long < (place.bounds.style === 'hedge' ? 1 : 3.4)) continue; const s = ((from + to) / steps / 2 - 0.5) * len; x += ex * s; z += ez * s; }
          if (out.fences.some((f) => Math.hypot(f.x - x, f.z - z) < 2.6 && Math.abs(Math.sin(f.turn - turn)) < 0.4)) continue;
          out.fences.push({ x, z, turn, length: long });
        }
      });
    }
  }
}
