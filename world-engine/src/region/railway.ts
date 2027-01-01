import { clamp } from '../core/math.ts';
import { Grid, Heap, blur } from './grid.ts';
import { curveThrough, even, far } from './shape.ts';

/** what a railway keeps to: the radius of its bends, how deep it is cut into the land, the longest bridge and its longest part */
const BEND = 52, DEEP = 8.5, LONG = 200, PART = 44;
/** half the straight and level stretch at its station, and how far from the border that has to be */
const PLATFORM = 13, AWAY = 46;
/** half the width of the bed it lies on */
export const BED = 2.5;

/** the land a railway is laid on: coarsely (`c`: its heights, its waters, what is taken, which of it nobody can build on) and as it is */
export interface RailGround {
  c: Grid; ch: Float32Array; cw: Uint8Array; taken: Uint8Array; barred: (k: number) => boolean;
  g: Grid; h: Float32Array; deep: Float32Array;
  /** the village, and how wide it is */
  heart: [number, number]; green: number;
  /** metres it may climb in one */
  climb: number;
  /** what it goes round: x, z, metres */
  shun: [number, number, number][];
  /** whether a station has room beside it: at a point, the way the line goes there, how high it lies */
  seats: (x: number, z: number, turn: number, y: number) => boolean;
  /** where somebody drew it */
  drawn?: [number, number][];
}
/** a straight piece of a bridge (one that bends is made of several), from one point of the path to another: how far below it the ground or the bed of the water lies */
export interface RailSpan { a: number; b: number; drop: number }
export interface RailLine { /** x, z and height of its bed, a metre apart */ path: [number, number, number][]; spans: RailSpan[]; /** the point where trains stop (-1: nowhere) */ stop: number }

/**
 * Finds the way of a railway from one border of the land to another, past its village: with bends a train can take and
 * hardly a climb, cut into the slopes and banked up over the hollows as far as people do that. Null where there is none.
 */
export function planRailway(q: RailGround): RailLine | null {
  const { c, cw, taken, heart, green, climb } = q, W = c.width / 2, D = c.depth / 2;
  if (q.drawn && q.drawn.length > 1) return trace(q, curveThrough(q.drawn, 4), heart);
  // ---- what it costs to build a metre of it anywhere, and how the land lies where its roughness is evened out
  const rh = blur(q.ch, c.nx, c.nz, Math.max(1, Math.round(7 / c.cell)), 2), wet = blur(Float32Array.from(cw, (v) => (v === 2 ? 1 : 0)), c.nx, c.nz, Math.max(1, Math.round(8 / c.cell)), 2), own = new Float32Array(c.n);
  for (let k = 0; k < c.n; k++) {
    const x = c.x(k), z = c.z(k), d = Math.hypot(x - heart[0], z - heart[1]);
    own[k] = 1 + 9 * Math.max(0, c.slope(rh, x, z, c.cell * 2) - 0.07) + (d < green * 0.85 ? 10 * (1 - d / (green * 0.85)) + 2 : 0) + (cw[k] === 2 ? 6 + 16 * wet[k] ** 2 : 0) + (taken[k] ? 60 : 0) + (q.barred(k) ? 90 : 0);
    for (const [sx, sz, r] of q.shun) if (Math.hypot(x - sx, z - sz) < r) own[k] += 30;
  }

  // ---- the ways in from each border, in steps of about 8 m that go on or turn a little: each state is a point, the way it
  // goes there, and how many steps it still goes straight on before it may turn again (so that its bends are wide)
  const r = Grid.over(c.width, c.depth, Math.round(Math.max(c.width, c.depth) / 8)), at = (f: ArrayLike<number>, x: number, z: number) => f[c.near(x, z)];
  const reach = (a: number, b: number, d: number) => { const ax = r.x(a), az = r.z(a), bx = r.x(b), bz = r.z(b), mx = (ax + bx) / 2, mz = (az + bz) / 2, grade = Math.abs(c.at(rh, bx, bz) - c.at(rh, ax, az)) / d; return d * ((at(own, ax, az) + 2 * at(own, mx, mz) + at(own, bx, bz)) / 4 + (grade / (climb * 1.2)) ** 2); };
  const seek = (side: number) => {
    const cost = new Float32Array(r.n * 48).fill(Infinity), back = new Int32Array(r.n * 48).fill(-1), heap = new Heap(r.n * 48), into = [0, 8, 4, 12][side];
    for (let k = 0; k < r.n; k++) {
      const i = k % r.nx, j = (k / r.nx) | 0, x = r.x(k), z = r.z(k);
      if ((side === 0 ? i : side === 1 ? r.nx - 1 - i : side === 2 ? j : r.nz - 1 - j) || Math.min(side < 2 ? j : i, side < 2 ? r.nz - 1 - j : r.nx - 1 - i) < 3) continue;
      if (at(own, x, z) > 6 || at(wet, x, z) > 0.05) continue;
      const s = k * 48 + into * 3;
      cost[s] = 0; heap.push(0, s);
    }
    while (heap.size) {
      const v = heap.top, s = heap.pop(), k = (s / 48) | 0, dir = ((s % 48) / 3) | 0, on = s % 3, i = k % r.nx, j = (k / r.nx) | 0;
      if (v > cost[s] + 1e-3) continue;
      for (const t of on ? [0] : [0, 1, -1]) {
        const way = (dir + t + 16) % 16, [a, b, l, more] = WAYS[way], x = i + a, z = j + b;
        if (x < 0 || z < 0 || x >= r.nx || z >= r.nz) continue;
        const m = z * r.nx + x, to = m * 48 + way * 3 + (t ? more : Math.max(0, on - 1)), u = Math.fround(v + reach(k, m, l * r.cell) + (t ? 9 : 0));
        if (u < cost[to]) { cost[to] = u; back[to] = s; heap.push(u, to); }
      }
    }
    return { cost, back };
  };
  const sides = [0, 1, 2, 3].map(seek), trail = (back: Int32Array, from: number) => { const line: [number, number][] = []; for (let s = from; s >= 0; s = back[s]) line.push([r.x((s / 48) | 0), r.z((s / 48) | 0)]); return line; };

  // ---- two of them meet where its station could be: at the edge of the village, on even and dry ground, both coming in straight
  const tries: { v: number; line: [number, number][]; at: [number, number] }[] = [];
  for (const [a, b, more] of [[0, 1, 0], [2, 3, 20], [0, 2, 70], [0, 3, 70], [1, 2, 70], [1, 3, 70]] as const) {
    const A = sides[a], B = sides[b], took: [number, number][] = [];
    for (let t = 0; t < 3; t++) {
      let best = 1e8, from = -1, to = -1;
      for (let k = 0; k < r.n; k++) {
        const x = r.x(k), z = r.z(k), d = Math.hypot(x - heart[0], z - heart[1]);
        if (d < green * 0.7 + 10 || d > green * 1.5 + 30 || Math.abs(x) > W - AWAY || Math.abs(z) > D - AWAY || at(cw, x, z) || at(taken, x, z) || took.some((p) => Math.hypot(p[0] - x, p[1] - z) < 34)) continue;
        const spot = more + 260 * Math.max(0, c.slope(rh, x, z, 9) - 0.05) + 130 * at(wet, x, z) + 0.8 * Math.max(0, d - green * 0.9 - 14);
        for (let way = 0; way < 16; way++) { const p = k * 48 + way * 3, e = k * 48 + ((way + 8) % 16) * 3, v = A.cost[p] + B.cost[e] + spot; if (v < best) { best = v; from = p; to = e; } }
      }
      if (from < 0) break;
      took.push([r.x((from / 48) | 0), r.z((from / 48) | 0)]);
      tries.push({ v: best, line: [...trail(A.back, from).reverse(), ...trail(B.back, to).slice(1)], at: took[t] });
    }
  }
  tries.sort((a, b) => a.v - b.v);
  let best: RailLine | null = null, least = Infinity;
  for (const { v, line, at } of tries.slice(0, 8)) {
    const way = trace(q, line, at);
    if (!way) continue;
    // (one that only cuts a corner and does not stop is none)
    if (way.stop < 0 && way.path.length < Math.min(c.width, c.depth) * 0.8) continue;
    const toll = v * 0.25 + way.toil + (way.stop < 0 ? 400 : 0);
    if (toll < least) { least = toll; best = way; }
  }
  return best;
}
/** the sixteen ways to go from one point of a grid to another, each one next to those it turns into: across, down, how far that is, and how many steps it then goes straight on */
const WAYS = ([[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [-1, 2], [-1, 1], [-2, 1], [-1, 0], [-2, -1], [-1, -1], [-1, -2], [0, -1], [1, -2], [1, -1], [2, -1]] as const).map(([a, b]) => [a, b, Math.hypot(a, b), a && b ? (Math.abs(a) === Math.abs(b) ? 1 : 0) : 2] as const);

/** Lays a line along a rough one: even bends, a straight and level stretch where its trains stop, heights, bridges; and what it takes to build. Null where that is too much. */
function trace(q: RailGround, raw: [number, number][], at: [number, number]): RailLine & { toil: number } | null {
  const { g, h, deep } = q, W = g.width / 2, D = g.depth / 2;
  if (raw.length < 3) return null;
  // (it leaves the land straight across the border, so that it seems to go on)
  const out = (p: [number, number]): [number, number] => { const dx = W - Math.abs(p[0]), dz = D - Math.abs(p[1]); return dx < dz ? [Math.sign(p[0]), 0] : [0, Math.sign(p[1])]; };
  const beyond = (p: [number, number]) => { const [x, z] = out(p), on: [number, number] = x ? [x * W, p[1]] : [p[0], z * D]; return Array.from({ length: 6 }, (_, i): [number, number] => [on[0] + x * i * 5, on[1] + z * i * 5]); };
  const first = raw[0], last = raw[raw.length - 1], reaches = [first, last].map((p) => Math.min(W - Math.abs(p[0]), D - Math.abs(p[1])) < 9);
  let line = even([...(reaches[0] ? beyond(first).reverse() : []), ...raw.slice(reaches[0] ? 1 : 0, reaches[1] ? -1 : undefined), ...(reaches[1] ? beyond(last) : [])], 4);
  const ease = (times: number, held?: (i: number) => boolean) => { for (let t = 0; t < times; t++) line = line.map((p, i): [number, number] => (i === 0 || i === line.length - 1 || held?.(i) ? p : [(line[i - 1][0] + 2 * p[0] + line[i + 1][0]) / 4, (line[i - 1][1] + 2 * p[1] + line[i + 1][1]) / 4])); };
  const tight = () => { let least = Infinity; for (let i = 3; i < line.length - 3; i++) { const a = line[i - 3], b = line[i], e = line[i + 3], turn = Math.abs(bend(a, b, e)); if (turn > 1e-4) least = Math.min(least, (far(a, b) + far(b, e)) / 2 / turn); } return least; };
  ease(14);
  for (let t = 0; t < 8 && tight() < BEND * 1.2; t++) { ease(14); line = even(line, 4); }
  if (tight() < BEND * 0.86) return null;

  // ---- where trains stop: on dry and even ground by the village, as near as can be to where it was meant
  const easy = line, half = Math.ceil(PLATFORM / 4) + 1, spots = easy.map((p, i) => {
    if (W - Math.abs(p[0]) < AWAY - 8 || D - Math.abs(p[1]) < AWAY - 8 || far(p, q.heart) > q.green * 1.6 + 40) return { i, v: Infinity };
    let low = Infinity, high = -Infinity, wet = 0;
    for (let j = i - half; j <= i + half; j++) { const e = easy[j]; if (!e) return { i, v: Infinity }; const k = g.near(...e); low = Math.min(low, h[k]); high = Math.max(high, h[k]); if (deep[k] > -0.03) wet++; }
    return { i, v: far(p, at) + 9 * (high - low) + 60 * wet };
  }).filter((o) => o.v < 170).sort((a, b) => a.v - b.v), stops: number[] = [];
  for (const o of spots) if (stops.length < 9 && stops.every((s) => Math.abs(s - o.i) > 2)) stops.push(o.i);
  for (const s of [...stops, -1]) {
    line = easy.slice();
    if (s >= 0) {
      // the platform is straight, which the bends on either side make room for
      const middle = line[s], a = line[Math.max(0, s - 3)], b = line[Math.min(line.length - 1, s + 3)], l = far(a, b) || 1, u: [number, number] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], m = half - 1;
      for (let i = -m; i <= m; i++) line[s + i] = [middle[0] + u[0] * 4 * i, middle[1] + u[1] * 4 * i];
      for (let t = 0; t < 6 && (t === 0 || tight() < BEND); t++) ease(24, (i) => Math.abs(i - s) <= m);
      if (tight() < BEND * 0.86) continue;
    }
    const way = bed(q, line, s >= 0 ? line[s] : null);
    if (way && (s < 0 || q.seats(way.path[way.stop][0], way.path[way.stop][1], headingAt(way.path, way.stop), way.path[way.stop][2]))) return way;
  }
  return null;
}

/** Gives a line its height and its bridges: as near to the land as its climb lets it be, over the waters, level where trains stop and on bridges. Nothing if it would have to cut too deep. */
function bed({ g, h, deep, climb }: RailGround, raw: [number, number][], halt: [number, number] | null): RailLine & { toil: number } | null {
  // (what lies beyond the border is not laid: it is cut off right there)
  const all = even(raw, 1), W = g.width / 2, D = g.depth / 2, inside = (p: [number, number]) => Math.abs(p[0]) <= W && Math.abs(p[1]) <= D, from = all.findIndex(inside), to = all.length - 1 - all.slice().reverse().findIndex(inside), line = all.slice(from, to + 1);
  const rim = (p: [number, number], o?: [number, number]): [number, number][] => { if (!o) return [p]; const t = Math.min((W - Math.abs(p[0])) / Math.max(1e-9, Math.abs(o[0]) - Math.abs(p[0])), (D - Math.abs(p[1])) / Math.max(1e-9, Math.abs(o[1]) - Math.abs(p[1])), 1), e: [number, number] = [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t]; return t < 0.35 ? [e] : [e, p]; };
  if (from < 0 || line.length < 60) return null;
  line.splice(0, 1, ...rim(line[0], all[from - 1]));
  line.splice(-1, 1, ...rim(line[line.length - 1], all[to + 1]).reverse());
  const n = line.length;
  let stop = -1;
  if (halt) { let v = Infinity; line.forEach((p, i) => { const d = far(p, halt); if (d < v) { v = d; stop = i; } }); }
  // the level of the water under it, under the edges of its bed, and close by (where a cutting would fill with it)
  const at = (i: number, w: number) => { const t = headingAt(line, i, 2), k = g.near(line[i][0] + Math.cos(t) * w, line[i][1] - Math.sin(t) * w); return deep[k] > -0.03 ? h[k] + deep[k] : -Infinity; };
  const land = line.map(([x, z]) => g.at(h, x, z)), water = land.map((_, i) => at(i, 0)), edge = water.map((_, i) => Math.max(at(i, -1.7), at(i, 1.7))), close = edge.map((v, i) => Math.max(v, at(i, -3.5), at(i, 3.5), at(i, -5.5), at(i, 5.5)));
  const least = water.map((v, i) => Math.max(v + 1.5, close[i] + 0.6)), want = land.map((v, i) => Math.max(v, water[i] + 1.75, close[i] + 0.9));
  if (water.slice(0, 5).concat(water.slice(-5)).some((v) => v > -1e9)) return null;
  const climbs = (flat: [number, number][]) => line.map((p, i) => (i && !flat.some(([a, b]) => i > a && i <= b) ? far(p, line[i - 1]) * climb : 0));
  const heights = (flat: [number, number][]) => {
    const step = climbs(flat), bound = (f: number[], under: boolean) => { const o = f.slice(), pick = under ? Math.min : Math.max, sign = under ? 1 : -1; for (let i = 1; i < n; i++) o[i] = pick(o[i], o[i - 1] + sign * step[i]); for (let i = n - 2; i >= 0; i--) o[i] = pick(o[i], o[i + 1] + sign * step[i + 1]); return o; };
    const between = (f: number[]) => { const under = bound(f, true), over = bound(f, false); return under.map((v, i) => (v + over[i]) / 2); };
    let y = between(want);
    const sum = [0];
    for (let t = 0; t < 2; t++) { for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + y[i]; y = y.map((_, i) => { const r = Math.min(9, i, n - 1 - i); return (sum[i + r + 1] - sum[i - r]) / (2 * r + 1); }); }
    const above = bound(least, false);
    return between(y).map((v, i) => Math.max(v, above[i]));
  };

  // ---- bridges over its waters, and where a bank would be high (a bridge is level, which changes what it takes to reach it)
  const level: [number, number][] = stop >= 0 ? [[stop - PLATFORM, stop + PLATFORM]] : [];
  let y = heights(level), over: [number, number][] = [];
  const high = (i: number) => y[i] - land[i], crossed = (i: number) => water[i] > -1e9 || high(i) > 3.3;
  for (let t = 0; t < 4; t++) {
    const now: [number, number][] = over.slice();
    for (let i = 0; i < n; i++) {
      if (!crossed(i)) continue;
      let a = i, b = i;
      const goes = (j: number) => j >= 0 && j < n && (water[j] > -1e9 || edge[j] > -1e9 || high(j) > 1.5);
      while (goes(a - 1)) a--;
      while (goes(b + 1)) b++;
      do { a = Math.max(0, a - 1); b = Math.min(n - 1, b + 1); } while (b - a < 7);
      // (it may lead over the border, as if it went on)
      if (a < 6) a = 0;
      if (b > n - 7) b = n - 1;
      now.push([a, b]);
      i = b;
    }
    now.sort((a, b) => a[0] - b[0]);
    const joined: [number, number][] = [];
    for (const [a, b] of now) { const last = joined[joined.length - 1]; if (last && a - last[1] < 9) last[1] = Math.max(last[1], b); else joined.push([a, b]); }
    const same = JSON.stringify(joined) === JSON.stringify(over);
    over = joined;
    if (same) break;
    y = heights([...level, ...over]);
  }
  const spans: RailSpan[] = [];
  for (const [a, b] of over) {
    if (b - a > LONG || (stop >= 0 && a < stop + PLATFORM + 2 && b > stop - PLATFORM - 2)) return null;
    // as many straight pieces as it takes to keep the track near their middle
    const aside = (i: number, j: number) => { const [ax, az] = line[i], [bx, bz] = line[j], l = far(line[i], line[j]) || 1; let d = 0; for (let k = i + 1; k < j; k++) d = Math.max(d, Math.abs((line[k][0] - ax) * (bz - az) - (line[k][1] - az) * (bx - ax)) / l); return d; };
    let m = Math.ceil((b - a) / PART);
    const joint = (i: number) => Math.round(a + ((b - a) * i) / m);
    while ((b - a) / (m + 1) > 7 && Array.from({ length: m }, (_, i) => aside(joint(i), joint(i + 1))).some((d) => d > 0.4)) m++;
    for (let i = 0; i < m; i++) { let drop = 0; for (let k = joint(i); k <= joint(i + 1); k++) drop = Math.max(drop, high(k)); spans.push({ a: joint(i), b: joint(i + 1), drop: clamp(drop + 0.5, 0.8, 11.5) }); }
  }
  let toil = 0;
  // (a wide bend is worth some digging)
  for (let i = 12; i < n - 12; i += 4) toil += 2.2 * Math.max(0, (Math.abs(bend(line[i - 12], line[i], line[i + 12])) / 12) * 90 - 1);
  for (let i = 0; i < n; i++) {
    if (spans.some((v) => i >= v.a && i <= v.b)) { toil += 2; continue; }
    const gap = Math.abs(high(i));
    if (gap > DEEP || water[i] > -1e9) return null;
    toil += gap * gap * 0.35;
  }
  return { path: line.map(([x, z], i) => [x, z, y[i]]), spans, stop, toil };
}

/** which way a line goes at one of its points */
export function headingAt(path: readonly (readonly [number, number, ...unknown[]])[], i: number, over = 4) { const a = path[Math.max(0, i - over)], b = path[Math.min(path.length - 1, i + over)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); }
/** how far a line turns at a point (radians, to the left is positive) */
function bend(a: [number, number], b: [number, number], e: [number, number]) { const u = Math.atan2(b[0] - a[0], b[1] - a[1]), v = Math.atan2(e[0] - b[0], e[1] - b[1]); return Math.atan2(Math.sin(v - u), Math.cos(v - u)); }
