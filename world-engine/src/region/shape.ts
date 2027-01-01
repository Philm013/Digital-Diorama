import { Noise2D, clamp, lerp, rng, smoothstep } from '../core/math.ts';
import { AROUND, Grid, blur, distances, refine, runoff } from './grid.ts';
import type { AreaMark, Landform, LineMark, RegionPlan } from './types.ts';

/**
 * The land of a region. Its broad form (where the valley runs, where the mountains stand, where the sea begins) is laid
 * out first; then rain works on it. Rivers cut down in proportion to the water they carry while the land rises (the
 * stream-power law, solved outlet upward after Braun & Willett), slopes that grow too steep slide, and gentle ones creep.
 * What is left has what real land has: valleys that branch like trees, each one falling all the way to its outlet.
 */
export interface Shape {
  h: Float32Array;
  /** the way the region's main river takes, from where it comes in */
  course: [number, number][] | null;
  /** the ways of other rivers that were drawn on the map */
  others: [number, number][][];
  /** where rivers come in (or spring up), and the ground each of them has drained by then (m²) */
  springs: [x: number, z: number, area: number][];
  /** the sea is at height 0 (else there is none) */
  sea: boolean;
  /** the ground that drains through a point (m²) while the land took shape: where its rivers run */
  gathers: (x: number, z: number) => number;
}

/** how rain and slopes work on each form of land */
interface Work {
  /** rounds of rising and wearing down */
  rounds: number;
  /** the ground (m²) that gathers enough rain to cut a valley, in a region 256 m across: the smaller, the more valleys */
  gather: number;
  /** the slope of a hillside between its valleys */
  steep: number;
  /** how much hilltops are rounded each round */
  creep: number;
}
const WORK: Record<Exclude<Landform, 'dunes' | 'wetland'>, Work> = {
  valley: { rounds: 26, gather: 700, steep: 0.46, creep: 0.14 },
  hills: { rounds: 24, gather: 1000, steep: 0.28, creep: 0.22 },
  mountains: { rounds: 30, gather: 420, steep: 0.9, creep: 0.04 },
  plains: { rounds: 18, gather: 2600, steep: 0.1, creep: 0.3 },
  canyon: { rounds: 16, gather: 1500, steep: 0.6, creep: 0.05 },
  coast: { rounds: 22, gather: 800, steep: 0.42, creep: 0.14 },
  island: { rounds: 26, gather: 550, steep: 0.46, creep: 0.13 },
};

/** what a river of each size brings in from beyond the region, in regions' worth of ground */
export const SPRINGS = [0, 0.35, 5, 22];

/** a line through some points, along smooth curves, with a point about every `step` metres */
export function curveThrough(pts: [number, number][], step = 4): [number, number][] {
  if (pts.length < 2) return pts.slice();
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let s = 0; s < n; s++) {
      const t = s / n, f = (q: 0 | 1) => b[q] + 0.5 * t * (c[q] - a[q] + t * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + t * (3 * (b[q] - c[q]) + d[q] - a[q])));
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** the same line with its points `gap` metres apart */
export function even(line: [number, number][], gap: number): [number, number][] {
  const fine = curveThrough(line, gap / 4), out: [number, number][] = [fine[0]];
  let left = gap;
  for (let i = 1; i < fine.length; i++) {
    let a = fine[i - 1], d = far(a, fine[i]);
    while (d >= left) { const t = left / d, p: [number, number] = [lerp(a[0], fine[i][0], t), lerp(a[1], fine[i][1], t)]; out.push(p); a = p; d -= left; left = gap; }
    left -= d;
  }
  const end = fine[fine.length - 1];
  if (far(out[out.length - 1], end) > gap * 0.4) out.push(end); else out[out.length - 1] = end;
  return out;
}

/** the same line, its points a metre apart, without a bend tighter than `least` metres: each is eased until it is as wide as that. Its ends stay. */
export function rounded(line: [number, number][], least: number): [number, number][] {
  for (let t = 0, tight = true; t < 400 && tight; t++) {
    // (eased points draw together, which slows the easing)
    if (t % 25 === 0) line = even(line, 1);
    const was = line;
    tight = false;
    line = was.map((p, i) => {
      if (i < 3 || i > was.length - 4) return p;
      const a = was[i - 3], b = was[i + 3], turn = Math.atan2(b[0] - p[0], b[1] - p[1]) - Math.atan2(p[0] - a[0], p[1] - a[1]);
      if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * least < (far(a, p) + far(p, b)) / 2) return p;
      tight = true;
      return [(was[i - 1][0] + p[0] + was[i + 1][0]) / 3, (was[i - 1][1] + p[1] + was[i + 1][1]) / 3];
    });
  }
  return even(line, 1);
}

/** marks every vertex along a line */
export function trace(g: Grid, path: ArrayLike<number>[], fn: (k: number) => void) {
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = [path[i - 1][0], path[i - 1][1]], [bx, bz] = [path[i][0], path[i][1]], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (g.cell * 0.5)));
    for (let s = 0; s <= n; s++) { const x = lerp(ax, bx, s / n), z = lerp(az, bz, s / n); if (g.inside(x, z)) fn(g.near(x, z)); }
  }
}

/** metres from each vertex to a line */
export function awayFrom(g: Grid, path: ArrayLike<number>[]) {
  const on = new Uint8Array(g.n);
  trace(g, path, (k) => { on[k] = 1; });
  const d = distances((k) => on[k] === 1, g.nx, g.nz);
  for (let k = 0; k < d.length; k++) d[k] *= g.cell;
  return d;
}

/** keeps every slope below what its ground can hold: `climb` metres of height to a metre of run (or steps, for layered rock) */
function settle(g: Grid, h: Float32Array, reach: (h: number, k: number) => number, height: (r: number, k: number) => number, sweeps = 2) {
  const { nx, nz, cell } = g, r = new Float32Array(g.n);
  for (let k = 0; k < g.n; k++) r[k] = reach(h[k], k);
  const NEAR: [number, number, number][] = [[-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2], [-2, -1, Math.sqrt(5)], [2, -1, Math.sqrt(5)], [-1, -2, Math.sqrt(5)], [1, -2, Math.sqrt(5)]];
  for (let s = 0; s < sweeps; s++) for (const way of [1, -1]) {
    for (let q = 0; q < g.n; q++) {
      const k = way > 0 ? q : g.n - 1 - q, i = k % nx, j = (k / nx) | 0;
      let v = r[k];
      for (const [di, dj, d] of NEAR) {
        const a = i + di * way, b = j + dj * way;
        if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        const w = r[b * nx + a] + d * cell;
        if (w < v) v = w;
      }
      r[k] = v;
    }
  }
  for (let k = 0; k < g.n; k++) h[k] = Math.min(h[k], height(r[k], k));
}

/** a rounded rise: 1 in the middle, 0 at the rim */
const swell = (d: number, r: number) => { const t = clamp(1 - (d / r) * (d / r), 0, 1); return t * t; };

interface Layout extends Pick<Shape, 'course' | 'others' | 'springs'> {
  /** how fast the ground rises */
  M: Float32Array;
  /** metres to the sea, in it below 0 */
  sea: Float32Array | null;
  /** how far the shore is of hard rock, which stands in cliffs, 0..1 */
  cliff: Float32Array | null;
  /** islets off the shore: where, how wide, and a number of its own for each */
  stacks: [x: number, z: number, r: number, v: number][];
}

/** metres from a point to the line between two others */
function offLine([x, z]: [number, number], [ax, az]: [number, number], [bx, bz]: [number, number]) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
/** the ground that is kept free for somebody to build on */
export const freeGround = ({ marks }: Pick<RegionPlan, 'marks'>) => marks.filter((m): m is AreaMark => m.kind === 'plot');
/** leads a stream round the ground that is kept free, `off` metres clear of its corners: on the side where it runs already, unless the map ends there */
export function skirt(way: [number, number][], plots: AreaMark[], off: number, { width, depth }: Pick<RegionPlan, 'width' | 'depth'>): [number, number][] {
  for (const p of plots) {
    const R = p.r * 1.15 + off, long = R * 1.9, far = way.map(([x, z]) => Math.hypot(x - p.x, z - p.z)), near = far.reduce((b, d, i) => (d < far[b] ? i : b), 0);
    if (!way.length || far[near] >= R) continue;
    let a = near, b = near;
    while (a > 0 && far[a] < long) a--;
    while (b < way.length - 1 && far[b] < long) b++;
    const l = Math.hypot(way[b][0] - way[a][0], way[b][1] - way[a][1]) || 1, dx = (way[b][0] - way[a][0]) / l, dz = (way[b][1] - way[a][1]) / l, across = (x: number, z: number) => (z - p.z) * dx - (x - p.x) * dz;
    const fits = (s: number) => Math.abs(p.x - dz * R * s) < width / 2 && Math.abs(p.z + dx * R * s) < depth / 2;
    let side = across(...way[near]) < 0 ? -1 : 1;
    if (!fits(side) && fits(-side)) side = -side;
    way = way.map(([x, z], i): [number, number] => {
      const t = (x - p.x) * dx + (z - p.z) * dz, u = t / long;
      if (i < a || i > b || Math.abs(u) >= 1) return [x, z];
      const s = across(x, z) * side, more = Math.max(0, R * (1 - u * u) ** 2 - s) * side;
      return [x - dz * more, z + dx * more];
    });
  }
  return way;
}

/**
 * All of a river of which a part was drawn on the map. A stroke may begin and end anywhere; a river comes from somewhere and
 * goes somewhere. So its lower end is led on, the way it was heading, to the sea, to the `main` river or to the edge of the
 * map, and its upper end to the edge as well, unless it is small enough to be a stream that springs up where it was begun.
 */
function wholeRiver(path: [number, number][], plan: RegionPlan, g: Grid, N: Noise2D, sea: Float32Array | null, main: [number, number][] | null, spring: boolean) {
  const { width: W, depth: D } = plan, S = Math.min(W, D), line = curveThrough(path), inland = (p: [number, number]) => (sea ? sea[g.near(...p)] : 1);
  // (by the sea it runs towards it, whichever way it was drawn)
  if (inland(line[0]) < inland(line[line.length - 1])) line.reverse();
  const rim: [number, number][] = [], shore: [number, number][] = [];
  for (let q = 0; q < 50; q++) { const u = (q + 0.5) / 50 - 0.5; rim.push([u * W, -D / 2], [u * W, D / 2], [-W / 2, u * D], [W / 2, u * D]); }
  if (sea) for (let k = 0; k < g.n; k++) if (sea[k] <= 0 && sea[k] > -1.5 * g.cell) shore.push([g.x(k), g.z(k)]);
  const atRim = ([x, z]: [number, number]) => Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z)) < S * 0.012;
  /** goes on from the end of `way` to the best of some goals: near, straight ahead, and on the right side of the land */
  const goOn = (way: [number, number][], goals: [number, number][], up: boolean) => {
    const n = way.length, end = way[n - 1], from = way[Math.max(0, n - 6)], l = Math.hypot(end[0] - from[0], end[1] - from[1]) || 1, dx = (end[0] - from[0]) / l, dz = (end[1] - from[1]) / l, drawn = way.filter((_, i) => i < n - 8 && i % 3 === 0);
    let goal: [number, number] | null = null, least = Infinity;
    for (const p of goals) {
      const d = Math.hypot(p[0] - end[0], p[1] - end[1]), turn = 1 - ((p[0] - end[0]) * dx + (p[1] - end[1]) * dz) / Math.max(0.1, d), v = (d + S * 0.04) * (1 + 0.8 * turn) * (1.25 + (up ? 0.5 : -0.5) * (p[1] / D));
      // (it does not turn back over itself)
      if (v < least && drawn.every((q) => offLine(q, end, p) > S * 0.045)) { least = v; goal = p; }
    }
    if (!goal) return;
    const d = Math.hypot(goal[0] - end[0], goal[1] - end[1]), steps = Math.ceil(d / 4), bx = end[0] + dx * d * 0.45, bz = end[1] + dz * d * 0.45, nx = -(goal[1] - end[1]) / d, nz = (goal[0] - end[0]) / d;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, off = d * 0.09 * Math.sin(t * Math.PI) * N.noise(end[0] * 0.05 + t * 2.6, end[1] * 0.05);
      way.push([(1 - t) * (1 - t) * end[0] + 2 * t * (1 - t) * bx + t * t * goal[0] + nx * off, (1 - t) * (1 - t) * end[1] + 2 * t * (1 - t) * bz + t * t * goal[1] + nz * off]);
    }
  };
  if (sea ? inland(line[line.length - 1]) > 0 : !atRim(line[line.length - 1])) goOn(line, [...(sea ? shore : rim), ...(main ?? [])], false);
  line.reverse();
  if (!atRim(line[line.length - 1]) && !(spring && Math.min(W / 2 - Math.abs(line[line.length - 1][0]), D / 2 - Math.abs(line[line.length - 1][1])) > S * 0.06)) goOn(line, rim.filter((p) => inland(p) > 0), true);
  return line.reverse();
}

/** the broad form: a height in metres for every vertex, the main river's way, and how far from the shore each point lies */
function lay(plan: RegionPlan, g: Grid): Layout {
  const { width: W, depth: D, height: H, land } = plan, S = Math.min(W, D), N = new Noise2D(plan.seed * 7 + 1), R = rng(plan.seed * 31 + 5);
  const side = R() < 0.5 ? -1 : 1, M = new Float32Array(g.n), drawn = plan.marks.filter((m): m is LineMark => m.kind === 'river').map((m) => m.path), kept = freeGround(plan);
  let course: [number, number][] | null = null, sea: Float32Array | null = null, cliff: Float32Array | null = null;
  const stacks: Layout['stacks'] = [];
  // (its way is laid out even where it is not wanted, so that the mountains stay where they are when it goes)
  if (land !== 'island' && land !== 'coast') {
    // from the high ground at the back to the front, in one long S through the middle of the scene (a mountain brook springs up
    // in the land; what is larger comes from beyond it, down the valley between two massifs)
    const x0 = side * W * (land === 'mountains' ? 0.02 + R() * 0.12 : 0.1 + R() * 0.2), x1 = -side * W * (0.04 + R() * 0.24), z0 = land === 'mountains' && plan.river < 2 ? -D * 0.2 : -D / 2, bend = W * (0.05 + R() * 0.08);
    const pts: [number, number][] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5, ends = Math.sin(t * Math.PI);
      pts.push([lerp(x0, x1, t) + side * bend * Math.sin(t * Math.PI * 2) + ends * W * 0.05 * N.noise(t * 3.1, 7.7), lerp(z0, D / 2, t)]);
    }
    if (plan.river > 0) course = curveThrough(pts);
  }
  // the sea: everything beyond a shore that wanders in and out in bays
  if (land === 'coast' || land === 'island') {
    const wet = new Uint8Array(g.n), at = D * (0.12 + 0.05 * R()), ox = side * W * 0.03, oz = -D * 0.02;
    // an island is longer than it is wide, and lies at any angle; the sea has eaten bays into it and left headlands between them
    const turn = R() * Math.PI, long = Math.sqrt(1.1 + 0.5 * R()), co = Math.cos(turn), si = Math.sin(turn), first = R() * Math.PI * 2;
    const bays = [0, 1, 2].map((q) => ({ a: first + q * (1.7 + 0.8 * R()), w: 0.2 + 0.2 * R(), deep: [0.42, 0.3, 0.2][q] * (0.7 + 0.5 * R()) }));
    for (let k = 0; k < g.n; k++) {
      const x = g.x(k), z = g.z(k);
      if (land === 'coast') { wet[k] = z > at + D * 0.15 * N.fbm(x / (S * 0.42), 3.3, 2) + D * 0.022 * N.fbm(x / (S * 0.13), z / (S * 0.16), 2) + side * x * 0.12 ? 1 : 0; continue; }
      const nx = (x - ox) / (W / 2), nz = (z - oz) / (D / 2), u = (nx * co + nz * si) / (0.68 * long), v = (nz * co - nx * si) / ((0.68 / long)), a = Math.atan2(v, u), rim = Math.hypot(x / (W / 2), z / (D / 2));
      let reach = 1 + 0.34 * N.fbm(Math.cos(a) * 1.2 + 4, Math.sin(a) * 1.2, 2) + 0.2 * N.fbm(x / (S * 0.16), z / (S * 0.16), 3);
      for (const b of bays) { const o = Math.abs(((a - b.a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI) / b.w; reach -= b.deep * Math.exp(-o * o); }
      wet[k] = Math.hypot(u, v) + 1.5 * smoothstep(0.76, 1, rim) > reach ? 1 : 0;
    }
    // a few islets off the shore, where the sea has room for them
    const off = distances((k) => wet[k] === 0, g.nx, g.nz);
    for (let q = 0, n = 0; q < 60 && n < 3; q++) {
      const x = (R() - 0.5) * W * 0.92, z = (R() - 0.5) * D * 0.92, r = S * (0.02 + 0.022 * R()), d = off[g.near(x, z)] * g.cell;
      if (d < r + S * 0.035 || d > S * 0.17 || (land === 'island' && Math.hypot(x / (W / 2), z / (D / 2)) > 0.94)) continue;
      n++;
      stacks.push([x, z, r * 1.5, R()]);
      g.each(x, z, r * 1.5, (k, e, vx, vz) => { if (e < r * (1 + 0.5 * N.fbm(vx / (r * 1.2), vz / (r * 1.2), 2))) { wet[k] = 0; off[k] = 0; } });
    }
    for (const p of kept) g.each(p.x, p.z, p.r * 1.3 + S * 0.05, (k, d, x, z) => { if (d < p.r * 1.3 + S * 0.02 * (1 + N.noise(x / 14, z / 14))) wet[k] = 0; });
    const inland = distances((k) => wet[k] === 1, g.nx, g.nz), out = distances((k) => wet[k] === 0, g.nx, g.nz);
    sea = new Float32Array(g.n);
    for (let k = 0; k < g.n; k++) sea[k] = (wet[k] ? 0.5 - out[k] : inland[k] - 0.5) * g.cell;
    // (a shore drawn on a grid has steps: even them out)
    sea = blur(sea, g.nx, g.nz, 2, 3);
    // hard rock stands out to sea in headlands; in the bays between them the shore is soft and low
    const line = blur(sea, g.nx, g.nz, Math.round((S * 0.1) / g.cell), 2);
    cliff = new Float32Array(g.n);
    for (let k = 0; k < g.n; k++) cliff[k] = smoothstep(0.02, 0.38, 0.8 * N.fbm(g.x(k) / (S * 0.38) + 5, g.z(k) / (S * 0.38), 2) + 0.45 * clamp((sea[k] - line[k]) / (S * 0.035), -1, 1) + (plan.rugged - 0.42) * 1.5) * (1 - smoothstep(S * 0.16, S * 0.36, sea[k]));
  }
  const others: [number, number][][] = [];
  drawn.forEach((path, i) => { const way = wholeRiver(path, plan, g, N, sea, i ? course : null, i > 0 || plan.river < 2); if (i) others.push(way); else course = way; });
  // (the rivers go round the ground that is kept free; a canyon needs more room than a river in the open)
  if (kept.length) { const off = land === 'canyon' ? S * 0.13 : 4 + 3 * plan.river * Math.sqrt(S / 256); if (course) course = skirt(course, kept, off, plan); others.forEach((way, i) => { others[i] = skirt(way, kept, off, plan); }); }
  const away = course && !sea ? awayFrom(g, course) : null, all = plan.width * plan.depth;
  const springs = [...(course && plan.river > 0 ? [course] : []), ...others].map((way, i): [number, number, number] => [...way[0], all * (i ? Math.max(0.3, SPRINGS[plan.river] * 0.25) : SPRINGS[plan.river])]);
  const peaks: [number, number, number, number][] = [];
  // (the heart of an island: a peak, and a lower shoulder on its other side)
  if (land === 'island') { const a = R() * Math.PI * 2, c = Math.cos(a) * 0.1, s = Math.sin(a) * 0.1; peaks.push([W * c, D * s, 1, S * 0.44], [-W * c * 1.7, -D * s * 1.7, 0.55, S * 0.34]); }
  if (land === 'mountains') {
    peaks.push([-side * W * (0.14 + R() * 0.1), -D * (0.24 + R() * 0.1), 1, S * 0.62]);
    for (const [px, pz, ph] of [[side * 0.3, -0.36, 0.82], [-side * 0.44, -0.02, 0.62], [side * 0.47, -0.06, 0.7], [-side * 0.46, 0.34, 0.34]] as const) peaks.push([W * (px + (R() - 0.5) * 0.08), D * (pz + (R() - 0.5) * 0.08), ph * (0.85 + R() * 0.3), S * (0.36 + R() * 0.16)]);
  }
  for (let k = 0; k < g.n; k++) {
    const x = g.x(k), z = g.z(k), back = clamp(0.5 - z / D, 0, 1);
    const wx = x + S * 0.07 * N.fbm(x / (S * 0.3) + 9, z / (S * 0.3), 2), wz = z + S * 0.07 * N.fbm(x / (S * 0.3), z / (S * 0.3) + 9, 2);
    const roll = 0.5 + 0.5 * N.fbm(wx / (S * 0.44), wz / (S * 0.44), 3), d = away ? away[k] : S * 0.3;
    let m = 0;
    switch (land) {
      case 'valley': m = smoothstep(S * 0.05, S * 0.44, d + S * 0.06 * N.noise(wx / (S * 0.2), wz / (S * 0.2))) * (0.5 + 0.55 * roll) * (0.62 + 0.38 * back) + 0.12 * back; break;
      case 'hills': m = (0.12 + 0.88 * roll * roll * 1.35) * lerp(0.3, 1, smoothstep(0, S * 0.24, d)) * (0.72 + 0.28 * back); break;
      case 'mountains': {
        for (const [px, pz, ph, pr] of peaks) { const q = Math.max(0, 1 - Math.hypot(wx - px, wz - pz) / pr); m = Math.max(m, ph * Math.pow(q, 1.25)) + 0.12 * Math.min(m, ph * q); }
        m = m * (0.8 + 0.34 * roll) + 0.05 * roll;
        break;
      }
      case 'plains': m = (0.25 + 0.75 * roll) * lerp(0.35, 1, smoothstep(0, S * 0.2, d)); break;
      case 'canyon': m = 0.8 + 0.2 * roll + 0.06 * back; break;
      case 'coast': m = sea![k] > 0 ? (0.16 + 0.84 * smoothstep(0, S * 0.55, sea![k])) * (0.55 + 0.6 * roll) : 0; break;
      case 'island':
        for (const [px, pz, ph, pr] of peaks) m = Math.max(m, ph * Math.pow(Math.max(0, 1 - Math.hypot(wx - px, wz - pz) / pr), 1.1));
        m = sea![k] > 0 ? smoothstep(0, S * 0.2, sea![k]) * (0.14 + m) * (0.72 + 0.5 * roll) : 0;
        break;
      case 'dunes': case 'wetland': break;
    }
    M[k] = m * H;
  }
  for (const m of plan.marks) if (m.kind === 'mountain' || m.kind === 'hill' || m.kind === 'hollow') {
    const tall = m.h ?? (m.kind === 'mountain' ? Math.max(H * 0.8, m.r * 0.7) : m.kind === 'hill' ? m.r * 0.3 : -m.r * 0.18);
    g.each(m.x, m.z, m.r * 1.1, (k, d, x, z) => { const q = d + m.r * 0.12 * N.noise(x / (m.r * 0.5), z / (m.r * 0.5)); M[k] = Math.max(0, M[k] + tall * (m.kind === 'mountain' ? Math.pow(Math.max(0, 1 - q / m.r), 1.15) : swell(q, m.r))); });
  }
  // (the land is gentle all round the ground that is kept free, so that what is built there stands neither on a ledge nor in a pit)
  for (const p of kept) {
    const out = p.r * 2.4 + S * 0.05, there: number[] = [];
    g.each(p.x, p.z, out, (k) => { if (!sea || sea[k] > 0) there.push(M[k]); });
    const flat = there.sort((a, b) => a - b)[Math.floor(there.length * 0.3)] ?? 0;
    g.each(p.x, p.z, out, (k, d) => { M[k] = lerp(M[k], flat, smoothstep(out, p.r * 1.1, d)); });
  }
  return { M, course, others, springs, sea, cliff, stacks };
}

/** dunes: crests across the wind with long windward backs and short steep lee sides, higher here and lower there */
function dunes(plan: RegionPlan, g: Grid) {
  const N = new Noise2D(plan.seed * 11 + 3), { height: H } = plan, S = Math.min(plan.width, plan.depth), h = new Float32Array(g.n), len = clamp(H * 7.5, 30, S * 0.42), a = 0.5 + 0.5 * N.noise(1.7, 2.9), c = Math.cos(a), s = Math.sin(a);
  for (let k = 0; k < g.n; k++) {
    const x = g.x(k), z = g.z(k), u = x * c + z * s, v = -x * s + z * c;
    // one family of crests: they bend, run into each other and die out, and lie lower where sand is short
    const one = (L: number, bend: number, seed: number) => {
      const q = u / L + bend * N.fbm(v / (L * 2.1) + seed, u / (L * 5), 2) + 0.16 * N.noise(v / (L * 0.8) + seed, u / (L * 2)), t = q - Math.floor(q), lee = 0.74;
      const back = t < lee ? t / lee : (1 - t) / (1 - lee), sand = smoothstep(-0.75, 0.5, N.noise(v / (L * 1.6) + Math.floor(q) * 5.3 + seed, Math.floor(q) * 3.1));
      return (t < lee ? back * back * (3 - 2 * back) : Math.pow(back, 1.05)) * (0.25 + 0.75 * sand);
    };
    const field = smoothstep(-0.6, 0.15, N.fbm(x / (S * 0.55) + 21, z / (S * 0.55), 2) + 0.2);
    h[k] = (one(len, 0.95, 3.1) * 0.84 + one(len * 0.36, 0.8, 11.7) * 0.15) * H * field + 0.04 * H * (1 + N.fbm(x / 60, z / 60, 2));
  }
  return h;
}

/** a river's trough through land that rain has not shaped: the lowest ground there is, falling evenly from one end to the other */
function trough(g: Grid, h: Float32Array, way: [number, number][], wide: number) {
  const near = new Float32Array(g.n).fill(Infinity), at = new Float32Array(g.n), low = h.reduce((a, b) => Math.min(a, b), Infinity);
  way.forEach(([x, z], i) => g.each(x, z, wide, (k, d) => { if (d < near[k]) { near[k] = d; at[k] = low - 0.3 - i * 0.02; } }));
  for (let k = 0; k < g.n; k++) if (near[k] < wide) h[k] = lerp(Math.min(h[k], at[k] + near[k] * 0.03), h[k], smoothstep(wide * 0.3, wide, near[k]));
}

/** a marsh: low banks and pools, long and short, with hardly a metre between them */
function marsh(plan: RegionPlan, g: Grid, course: [number, number][] | null) {
  const N = new Noise2D(plan.seed * 23 + 7), S = Math.min(plan.width, plan.depth), h = new Float32Array(g.n), away = course ? awayFrom(g, course) : null;
  for (let k = 0; k < g.n; k++) {
    const x = g.x(k), z = g.z(k), wx = x + 14 * N.fbm(x / 60, z / 60, 2), wz = z + 14 * N.fbm(x / 60 + 7, z / 60, 2);
    const pools = N.fbm(wx / (S * 0.17), wz / (S * 0.17), 3), creeks = 1 - Math.abs(N.noise(wx / (S * 0.24) + 13, wz / (S * 0.24)));
    h[k] = plan.height * (0.5 + 0.42 * pools - 0.5 * smoothstep(0.86, 1, creeks) + 0.22 * N.fbm(x / (S * 0.6), z / (S * 0.6), 2) + (away ? 0.12 * smoothstep(S * 0.05, S * 0.4, away[k]) : 0));
  }
  return h;
}

/** the land of a plan, on a grid: `coarse` cells across for the slow work of water, `fine` for the land that is drawn; `reef`: its sea is warm enough for corals */
export function shapeLand(plan: RegionPlan, fine: Grid, coarse: number, reef: boolean, say?: (share: number) => void): Shape {
  // (the rock of coral islands is soft: it makes low cliffs)
  const g = Grid.over(fine.width, fine.depth, coarse), { land } = plan, bold = reef ? 0.35 : 1, { M, course, others, springs, sea, cliff, stacks } = lay(plan, g);
  let h: Float32Array, area = new Float32Array(g.n);
  if (land === 'dunes' || land === 'wetland') {
    h = land === 'dunes' ? dunes(plan, g) : marsh(plan, g, course);
    for (let k = 0; k < g.n; k++) h[k] += M[k];
    if (land === 'dunes') for (const way of course ? [course, ...others] : others) trough(g, h, way, Math.min(plan.width, plan.depth) * 0.1);
  } else {
    ({ h, area } = weather(plan, g, { M, course, others, springs, sea }, say));
    if (course && !sea && land !== 'canyon') floor(plan, g, h, course);
  }
  const coast = sea && cliff ? { sea, hard: shoreline(plan, g, h, { sea, cliff, stacks, area, bold, reef }) } : null;
  for (const m of plan.marks) if (m.kind === 'plateau') {
    const lvl = m.h ?? g.at(h, m.x, m.z);
    g.each(m.x, m.z, m.r * 1.35, (k, d) => { h[k] = lerp(h[k], lvl, smoothstep(m.r * 1.35, m.r * 0.8, d)); });
  }
  // (a plot to build on lies a little above the land round it, so that water keeps off it)
  for (const m of freeGround(plan)) {
    let sum = 0, n = 0;
    g.each(m.x, m.z, m.r, (k) => { sum += h[k]; n++; });
    const lvl = Math.max(n ? sum / n : g.at(h, m.x, m.z), sea ? 1.2 : -Infinity) + 0.8, out = m.r * 1.4 + 6;
    g.each(m.x, m.z, out, (k, d) => { h[k] = lerp(h[k], lvl, smoothstep(out, m.r, d)); });
  }
  return { h: roughen(plan, g, h, fine, coast), course, others, springs, sea: !!sea, gathers: (x, z) => area[g.near(x, z)] };
}

/** the flat floor of a valley: what a glacier scoured out, or its river laid down, on both sides of the main stream */
function floor(plan: RegionPlan, g: Grid, h: Float32Array, course: [number, number][]) {
  const S = Math.min(plan.width, plan.depth), N = new Noise2D(plan.seed * 47 + 2), wide = S * { mountains: 0.11, valley: 0.09, hills: 0.05, plains: 0.04, canyon: 0, coast: 0, island: 0, dunes: 0, wetland: 0 }[plan.land], near = new Float32Array(g.n).fill(Infinity), at = new Int32Array(g.n), run: number[] = [];
  let y = Infinity;
  for (const [x, z] of course) { y = Math.min(y, g.at(h, x, z)); run.push(y); }
  // (a stream that falls fast has cut a ravine, not a floor)
  const flat = run.map((_, i) => { const a = Math.max(0, i - 3), b = Math.min(run.length - 1, i + 3); return smoothstep(0.16, 0.05, (run[a] - run[b]) / Math.max(1, Math.hypot(course[a][0] - course[b][0], course[a][1] - course[b][1]))) * smoothstep(0, run.length * 0.14, i); });
  course.forEach(([x, z], i) => g.each(x, z, wide * 1.9, (k, d) => { if (d < near[k]) { near[k] = d; at[k] = i; } }));
  const less = new Float32Array(g.n);
  for (let k = 0; k < g.n; k++) {
    if (near[k] === Infinity) continue;
    const d = near[k] * (1 + 0.35 * N.fbm(g.x(k) / (S * 0.12), g.z(k) / (S * 0.12), 2));
    less[k] = Math.max(0, h[k] - run[at[k]] - 0.25 - d * 0.035) * smoothstep(wide * 1.7, wide * 0.7, d) * flat[at[k]];
  }
  // (the points of the course lie metres apart: what they take away is spread out, so that they leave no steps)
  const off = blur(less, g.nx, g.nz, 3, 2);
  for (let k = 0; k < g.n; k++) h[k] -= off[k];
}

/** lets rain, rivers and gravity work on a broad form until its valleys are cut */
function weather(plan: RegionPlan, g: Grid, { M, course, others, springs, sea }: Omit<Layout, 'cliff' | 'stacks'>, say?: (share: number) => void) {
  const land = plan.land as keyof typeof WORK, { height: H, rugged } = plan, S = Math.min(plan.width, plan.depth), N = new Noise2D(plan.seed * 5 + 11), { nx, nz } = g;
  const work = WORK[land], { rounds } = work, top = M.reduce((a, b) => Math.max(a, b), 1e-3), gather = work.gather * (S / 256) * (1.35 - 0.7 * rugged), steep = work.steep * (0.55 + 0.9 * rugged), luck = rng(plan.seed * 3 + 2);
  // water runs between points that stand unevenly, a little off the corners of the grid: on an even grid valleys and
  // ridges would line up with it
  const px = new Float32Array(g.n), pz = new Float32Array(g.n), apart = new Float32Array(g.n * 8);
  for (let k = 0; k < g.n; k++) { px[k] = (luck() - 0.5) * 0.84; pz[k] = (luck() - 0.5) * 0.84; }
  for (let k = 0; k < g.n; k++) for (let q = 0; q < 8; q++) {
    const i = (k % nx) + AROUND[q][0], j = ((k / nx) | 0) + AROUND[q][1], m = j * nx + i;
    apart[k * 8 + q] = i < 0 || j < 0 || i >= nx || j >= nz ? 1 : Math.max(0.35, Math.hypot(AROUND[q][0] + px[m] - px[k], AROUND[q][1] + pz[m] - pz[k]));
  }
  // the river comes in at one end of its course and leaves at the other; everything else drains into it (or into the sea)
  const end = course && !sea ? course[course.length - 1] : null, sources = springs.map(([x, z, a]): [number, number] => [g.near(x, z), a]), out = new Uint8Array(g.n);
  if (!sea) for (const way of others) { const [x, z] = way[way.length - 1]; if (!g.inside(x, z, S * 0.012)) out[g.near(x, z)] = 1; }
  if (sea) for (let k = 0; k < g.n; k++) out[k] = sea[k] <= 0 ? 1 : 0;
  if (end) out[g.near(...end)] = 1;
  if (!end && !sea) {
    // nothing crosses it: water leaves by the lowest places along the edge
    const rim: number[] = [], taken: number[] = [];
    for (let k = 0; k < g.n; k++) { const i = k % nx, j = (k / nx) | 0; if (i === 0 || j === nz - 1 || i === nx - 1) rim.push(k); }
    rim.sort((a, b) => M[a] - M[b]);
    for (const k of rim) if (taken.length < 3 && taken.every((o) => Math.hypot(g.x(o) - g.x(k), g.z(o) - g.z(k)) > S * 0.4)) { taken.push(k); out[k] = 1; }
  }
  // the main river (and every one drawn on the map) has long had its valley: everything else grows around it
  const beds = [...(course ? [course] : []), ...others].map((way) => awayFrom(g, way)), tilt = end ? awayFrom(g, [end, end]) : null;
  const h = new Float32Array(g.n), start = land === 'canyon' ? 1 : 0.45, rough = land === 'canyon' ? 0.012 : 0.04;
  for (let k = 0; k < g.n; k++) {
    h[k] = out[k] ? 0 : M[k] * start + rough * H * (1 + N.fbm(g.x(k) / (S * 0.06), g.z(k) / (S * 0.06), 3)) + (tilt ? tilt[k] * 0.006 : 0);
    for (const a of beds) if (!out[k]) h[k] *= lerp(0.1, 1, smoothstep(0, S * (land === 'canyon' ? 0.03 : 0.1), a[k]));
  }
  // hard and soft layers of a canyon's rock: hard ones stand as cliffs, soft ones slope
  const band = Math.max(H / 5, 1), hard = (z: number) => (((z / band) % 1) + 1) % 1 > 0.42 ? 7 : 0.62, most = top * 1.3, reachOf = new Float32Array(513);
  for (let q = 1; q <= 512; q++) reachOf[q] = reachOf[q - 1] + most / 512 / hard(((q - 0.5) / 512) * most);
  const reach = (z: number) => { const t = clamp(z / most, 0, 1) * 512, q = Math.min(511, Math.floor(t)); return lerp(reachOf[q], reachOf[q + 1], t - q); };
  const heightOf = (r: number) => { let a = 0, b = 512; while (b - a > 1) { const m = (a + b) >> 1; if (reachOf[m] <= r) a = m; else b = m; } return ((a + clamp((r - reachOf[a]) / Math.max(1e-6, reachOf[b] - reachOf[a]), 0, 1)) / 512) * most; };
  // rock is not the same everywhere: some hillsides hold steeper than others
  const firm = new Float32Array(g.n), wear = new Float32Array(g.n);
  for (let k = 0; k < g.n; k++) { const v = N.fbm(g.x(k) / (S * 0.16) + 31, g.z(k) / (S * 0.16), 3); firm[k] = steep * (1.3 + 0.6 * v); wear[k] = 1 - 0.45 * v; }
  const cut = (top * 1.25) / rounds / (steep * g.cell);
  let area = new Float32Array(g.n);
  for (let r = 0; r < rounds; r++) {
    const flow = runoff(g, h, (k) => out[k] === 1, { springs: sources, luck, apart });
    area = flow.area as Float32Array<ArrayBuffer>;
    for (const k of flow.order) {
      const to = flow.to[k];
      if (to < 0) continue;
      if (land !== 'canyon') h[k] += (M[k] * 1.25) / rounds;
      const many = area[k] / gather, run = Math.hypot((to % nx) - (k % nx) + px[to] - px[k], ((to / nx) | 0) - ((k / nx) | 0) + pz[to] - pz[k]);
      const f = land === 'canyon' ? 0.55 * Math.pow(many, many < 1 ? 1.6 : 0.6) : (cut * wear[k] * Math.pow(Math.max(1, many), 0.55)) / Math.max(0.35, run);
      if (h[k] > h[to]) h[k] = (h[k] + f * h[to]) / (1 + f);
      // a hollow under standing water fills with what the streams bring
      else h[k] = lerp(h[k], flow.filled[k], 0.5);
    }
    const c = work.creep * (1.25 - rugged), was = h.slice();
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (!out[k]) h[k] += c * ((was[k - 1] + was[k + 1] + was[k - nx] + was[k + nx]) / 4 - was[k]); }
    if (land === 'canyon') settle(g, h, reach, heightOf);
    else if (r % 4 === 3 || r === rounds - 1) settle(g, h, (z, k) => z / firm[k], (x, k) => x * firm[k]);
    say?.((r + 1) / rounds);
  }
  // back to the corners of the grid: each takes the heights of the points that stand around it
  const even = new Float32Array(g.n);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let s = 0, w = 0;
    for (let b = Math.max(0, j - 1); b <= Math.min(nz - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(nx - 1, i + 1); a++) { const m = b * nx + a, dx = a + px[m] - i, dz = b + pz[m] - j, q = Math.exp(-(dx * dx + dz * dz) * 1.7); s += h[m] * q; w += q; }
    even[j * nx + i] = s / w;
  }
  let low = Infinity, high = -Infinity;
  for (let k = 0; k < g.n; k++) if (!sea || sea[k] > 0) { low = Math.min(low, even[k]); high = Math.max(high, even[k]); }
  if (sea) low = 0;
  // (wear takes more off some land than off other land: stretch it back to the height that was asked for)
  const grow = clamp((top * (land === 'mountains' ? 1 : 0.92)) / Math.max(0.5, high - low), 0.5, 2.4);
  for (let k = 0; k < g.n; k++) even[k] = (even[k] - low) * grow;
  return { h: even, area };
}

/**
 * Where land meets sea: beaches that shelve gently in the bays, cliffs on the headlands, and a bed that falls away outside
 * them. A headland is a table of hard rock: the land behind runs out level on to it, and the sea has cut its edge off. Where
 * a river comes out, its valley keeps the shore low. Round a warm sea's shore lies a lagoon, then a reef that comes up to
 * just under the waves and has gaps here and there. Gives back where the shore is of hard rock, 0..1: the faces of its
 * cliffs are cut on the finer grid (see `roughen`).
 */
function shoreline(plan: RegionPlan, g: Grid, h: Float32Array, { sea, cliff, stacks, area, bold, reef }: { sea: Float32Array; cliff: Float32Array; stacks: Layout['stacks']; area: Float32Array; bold: number; reef: boolean }): Float32Array {
  const N = new Noise2D(plan.seed * 5 + 12), S = Math.min(plan.width, plan.depth), wide = clamp(S * 0.05, 8, 18), all = plan.width * plan.depth, high = clamp(plan.height * 0.48, 0, 24) * bold;
  let hard = cliff.slice();
  for (let k = 0; k < g.n; k++) if (sea[k] > 0 && sea[k] < S * 0.3 && area[k] > all * 0.1) g.each(g.x(k), g.z(k), 26, (m, d) => { hard[m] = Math.min(hard[m], cliff[m] * (1 - smoothstep(26, 9, d) * smoothstep(0.1, 0.25, area[k] / all))); });
  hard = blur(hard, g.nx, g.nz, Math.max(1, Math.round(5 / g.cell)), 2);
  for (let k = 0; k < g.n; k++) {
    const x = g.x(k), z = g.z(k), d = sea[k], f = hard[k];
    if (d <= 0) {
      const q = -d;
      if (reef) {
        const out = S * 0.1 * (1 + 0.55 * N.fbm(x / (S * 0.2) + 17, z / (S * 0.2), 2)), gap = smoothstep(0.16, 0.34, N.noise(x / (S * 0.13) + 29, z / (S * 0.13))), crest = Math.exp(-(((q - out) / 6.5) ** 2)) * (1 - gap);
        const bed = 0.25 + Math.min(1.7, q * lerp(0.085, 0.22, f)) + 0.45 * N.fbm(x / 17, z / 17, 2) * smoothstep(3, 14, q) + Math.max(0, q - out) * 0.3;
        h[k] = -Math.min(9.5, lerp(Math.max(0.2, bed), 0.85 + 0.5 * N.noise(x / 9, z / 9), crest));
      } else {
        // (out at sea the bed is much the same everywhere)
        const c = lerp(f, 0.5, smoothstep(10, 70, q));
        h[k] = -lerp(0.25 + 0.14 * Math.pow(q, 0.85), 0.25 + 8.8 * (1 - Math.exp(-q / 16)), c) - 0.35 * f * (1 - smoothstep(0, 6, q)) - 0.5 * smoothstep(6, 30, q) * N.fbm(x / 30, z / 30, 2);
      }
    } else {
      const beach = 0.08 + d * 0.07 + 0.9 * smoothstep(wide * 0.7, wide * 1.4, d), low = Math.min(beach + Math.max(0, h[k]) * smoothstep(wide * 0.9, wide * 3, d), Math.max(beach, h[k]));
      const table = high * f * (1 + 0.16 * N.fbm(x / 34, z / 34, 2)) + d * 0.03, k2 = 3 * f, rock = (Math.max(low, h[k]) + table + Math.sqrt((Math.max(low, h[k]) - table) ** 2 + k2 * k2)) / 2;
      h[k] = lerp(low, rock, smoothstep(0, 0.3, f));
    }
  }
  // off the headlands the sea has left stacks standing
  for (const [sx, sz, r, v] of stacks) {
    const top = plan.height * (0.2 + 0.3 * v) * smoothstep(0.35, 0.8, g.at(cliff, sx, sz)) * bold;
    if (top > 1.5) g.each(sx, sz, r, (k, _d, x, z) => { hard[k] = 1; if (sea[k] > 0) h[k] = Math.max(h[k], top + 0.8 * N.noise(x / 7, z / 7)); });
  }
  return hard;
}

/**
 * The coarse land on the fine grid, with the small unevenness that rain, roots and rock give it. Cliffs get their faces
 * here, which joints in the rock cut into buttresses and clefts.
 */
function roughen(plan: RegionPlan, g: Grid, h: Float32Array, fine: Grid, coast: { sea: Float32Array; hard: Float32Array } | null) {
  const out = refine(g, h, fine), N = new Noise2D(plan.seed * 17 + 9), soft = blur(h, g.nx, g.nz, 2, 2), { rugged, land } = plan, face = coast ? new Uint8Array(fine.n) : null;
  for (let k = 0; k < fine.n; k++) {
    const x = fine.x(k), z = fine.z(k), slope = g.slope(soft, x, z, g.cell * 1.5), rock = smoothstep(0.42, 1.05, slope) * (0.4 + rugged);
    let d = 0;
    if (land === 'dunes') d = 0.02 * N.noise(x / 3, z / 3);
    else if (land !== 'wetland') d = 0.05 * N.fbm(x / 8, z / 8, 3) + 0.2 * smoothstep(0.04, 0.3, slope) * N.fbm(x / 15 + 40, z / 15, 3);
    if (rock > 0.01) { const wx = x + 2.5 * N.noise(x / 7, z / 7 + 5), wz = z + 2.5 * N.noise(x / 7 + 5, z / 7); d += rock * (0.75 * (N.ridged(wx / 8.5, wz / 8.5, 4) - 0.6) + 0.12 * N.noise(x / 1.9, z / 1.9)); }
    // under the sea and along its edge the bed is smooth
    out[k] += d * (out[k] > 0.6 ? 1 : 0.25);
    const off = coast ? g.at(coast.sea, x, z) : 99;
    if (!coast || off < -2 || off > 7) continue;
    const hard = smoothstep(0.05, 0.3, g.at(coast.hard, x, z));
    if (hard < 0.02) continue;
    // (how high it is a little way in)
    const e = g.cell * 2, sx = g.at(coast.sea, x + e, z) - g.at(coast.sea, x - e, z), sz = g.at(coast.sea, x, z + e) - g.at(coast.sea, x, z - e), l = Math.hypot(sx, sz) || 1, back = Math.max(0, 5 - off), top = Math.max(0.4, g.at(h, x + (sx / l) * back, z + (sz / l) * back));
    const q = off + Math.min(1, top / 5) * (2.1 * N.fbm(x / 7.5, z / 7.5, 2) + 1.1 * (N.ridged(x / 6.5 + 3, z / 6.5, 2) - 0.55)) - 0.3, t = clamp(q / (0.8 + 0.15 * top), 0, 1);
    face![k] = 1;
    if (q <= 0) { if (off > 0) out[k] = lerp(out[k], 0.12 + 0.14 * off, hard); continue; }
    out[k] = lerp(out[k], t < 1 ? Math.max(0.2, top * t * (1 + 0.22 * (1 - t) * N.noise(x / 9 + 50, z / 9))) : lerp(top + d, out[k], smoothstep(4, 7, off)), hard);
  }
  // no needles: no point of a face stands far over all but one of those round it, or far under them
  if (face) for (let t = 0; t < 3; t++) for (let k = fine.nx; k < fine.n - fine.nx; k++) {
    if (!face[k]) continue;
    const near = [out[k - 1], out[k + 1], out[k - fine.nx], out[k + fine.nx]].sort((a, b) => a - b);
    out[k] = clamp(out[k], near[1] - 0.5, near[2] + 0.5);
  }
  // no needles: no point of a face stands far over all but one of those round it, or far under them
  if (face) for (let t = 0; t < 3; t++) for (let k = fine.nx; k < fine.n - fine.nx; k++) {
    if (!face[k]) continue;
    const near = [out[k - 1], out[k + 1], out[k - fine.nx], out[k + fine.nx]].sort((a, b) => a - b);
    out[k] = clamp(out[k], near[1] - 0.5, near[2] + 0.5);
  }
  return out;
}
