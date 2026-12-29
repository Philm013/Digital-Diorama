import { Noise2D, clamp, lerp, rng, smoothstep } from '../core/math.ts';
import { AROUND, Grid, blur, distances, refine, runoff } from './grid.ts';
import type { Landform, LineMark, RegionPlan } from './types.ts';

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
  island: { rounds: 26, gather: 550, steep: 0.62, creep: 0.08 },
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

interface Layout { M: Float32Array; course: [number, number][] | null; drawn: [number, number][][]; sea: Float32Array | null }

/** the broad form: a height in metres for every vertex, the main river's way, and how far from the shore each point lies */
function lay(plan: RegionPlan, g: Grid): Layout {
  const { width: W, depth: D, height: H, land } = plan, S = Math.min(W, D), N = new Noise2D(plan.seed * 7 + 1), R = rng(plan.seed * 31 + 5);
  const side = R() < 0.5 ? -1 : 1, M = new Float32Array(g.n), drawn = plan.marks.filter((m): m is LineMark => m.kind === 'river').map((m) => curveThrough(m.path));
  let course: [number, number][] | null = null, sea: Float32Array | null = null;
  const crosses = plan.river > 0 && land !== 'island' && land !== 'coast';
  if (drawn.length) course = drawn[0];
  else if (crosses) {
    // from the high ground at the back to the front, in one long S through the middle of the scene
    const x0 = side * W * (land === 'mountains' ? 0.02 + R() * 0.12 : 0.1 + R() * 0.2), x1 = -side * W * (0.04 + R() * 0.24), z0 = land === 'mountains' ? -D * 0.2 : -D / 2, bend = W * (0.05 + R() * 0.08);
    const pts: [number, number][] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5, ends = Math.sin(t * Math.PI);
      pts.push([lerp(x0, x1, t) + side * bend * Math.sin(t * Math.PI * 2) + ends * W * 0.05 * N.noise(t * 3.1, 7.7), lerp(z0, D / 2, t)]);
    }
    course = curveThrough(pts);
  }
  const away = course ? awayFrom(g, course) : null;
  // the sea: everything beyond a shore that wanders in and out in bays
  if (land === 'coast' || land === 'island') {
    const wet = new Uint8Array(g.n), at = D * (0.12 + 0.05 * R()), ox = side * W * 0.04, oz = -D * 0.03;
    for (let k = 0; k < g.n; k++) {
      const x = g.x(k), z = g.z(k);
      if (land === 'coast') wet[k] = z > at + D * 0.15 * N.fbm(x / (S * 0.42), 3.3, 2) + D * 0.022 * N.fbm(x / (S * 0.13), z / (S * 0.16), 2) + side * x * 0.12 ? 1 : 0;
      else {
        const a = Math.atan2(z - oz, x - ox), d = Math.hypot((x - ox) / (W * 0.41), (z - oz) / (D * 0.39));
        const rim = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z)) / S;
        wet[k] = d + 1.2 * smoothstep(0.13, 0.04, rim) > 1 + 0.42 * N.fbm(Math.cos(a) * 1.3 + 4, Math.sin(a) * 1.3, 2) + 0.09 * N.fbm(x / (S * 0.13), z / (S * 0.13), 2) ? 1 : 0;
      }
    }
    const inland = distances((k) => wet[k] === 1, g.nx, g.nz), out = distances((k) => wet[k] === 0, g.nx, g.nz);
    sea = new Float32Array(g.n);
    for (let k = 0; k < g.n; k++) sea[k] = (wet[k] ? 0.5 - out[k] : inland[k] - 0.5) * g.cell;
    // (a shore drawn on a grid has steps: even them out)
    sea = blur(sea, g.nx, g.nz, 2, 3);
  }
  const peaks: [number, number, number, number][] = [];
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
      case 'island': m = sea![k] > 0 ? Math.pow(clamp(sea![k] / (S * 0.3), 0, 1), 1.15) * (0.7 + 0.45 * roll) : 0; break;
      case 'dunes': case 'wetland': break;
    }
    M[k] = m * H;
  }
  for (const m of plan.marks) if (m.kind === 'mountain' || m.kind === 'hill' || m.kind === 'hollow') {
    const tall = m.h ?? (m.kind === 'mountain' ? Math.max(H * 0.8, m.r * 0.7) : m.kind === 'hill' ? m.r * 0.3 : -m.r * 0.18);
    g.each(m.x, m.z, m.r * 1.1, (k, d, x, z) => { const q = d + m.r * 0.12 * N.noise(x / (m.r * 0.5), z / (m.r * 0.5)); M[k] = Math.max(0, M[k] + tall * (m.kind === 'mountain' ? Math.pow(Math.max(0, 1 - q / m.r), 1.15) : swell(q, m.r))); });
  }
  return { M, course, drawn, sea };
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

/** the land of a plan, on a grid: `coarse` cells across for the slow work of water, `fine` for the land that is drawn */
export function shapeLand(plan: RegionPlan, fine: Grid, coarse: number, say?: (share: number) => void): Shape {
  const g = Grid.over(fine.width, fine.depth, coarse), { land } = plan, { M, course, drawn, sea } = lay(plan, g);
  let h: Float32Array, area = new Float32Array(g.n);
  if (land === 'dunes' || land === 'wetland') {
    h = land === 'dunes' ? dunes(plan, g) : marsh(plan, g, course);
    for (let k = 0; k < g.n; k++) h[k] += M[k];
  } else {
    ({ h, area } = weather(plan, g, { M, course, drawn, sea }, say));
    if (course && !sea && land !== 'canyon') floor(plan, g, h, course);
  }
  if (sea) shoreline(plan, g, h, sea);
  for (const m of plan.marks) if (m.kind === 'plateau') {
    const lvl = m.h ?? g.at(h, m.x, m.z);
    g.each(m.x, m.z, m.r * 1.35, (k, d) => { h[k] = lerp(h[k], lvl, smoothstep(m.r * 1.35, m.r * 0.8, d)); });
  }
  return { h: roughen(plan, g, h, fine), course, sea: !!sea, gathers: (x, z) => area[g.near(x, z)] };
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
function weather(plan: RegionPlan, g: Grid, { M, course, drawn, sea }: Layout, say?: (share: number) => void) {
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
  const end = course && !sea ? course[course.length - 1] : null, springs: [number, number][] = [], out = new Uint8Array(g.n);
  if (course && plan.river > 0) springs.push([g.near(...course[0]), plan.width * plan.depth * SPRINGS[plan.river]]);
  if (sea) for (let k = 0; k < g.n; k++) out[k] = sea[k] <= 0 ? 1 : 0;
  if (end) out[g.near(...end)] = 1;
  if (!end && !sea) {
    // nothing crosses it: water leaves by the lowest places along the edge
    const rim: number[] = [], taken: number[] = [];
    for (let k = 0; k < g.n; k++) { const i = k % nx, j = (k / nx) | 0; if (i === 0 || j === nz - 1 || i === nx - 1) rim.push(k); }
    rim.sort((a, b) => M[a] - M[b]);
    for (const k of rim) if (taken.length < 3 && taken.every((o) => Math.hypot(g.x(o) - g.x(k), g.z(o) - g.z(k)) > S * 0.4)) { taken.push(k); out[k] = 1; }
  }
  // the main river (or one drawn on the map) has long had its valley: everything else grows around it
  const along = course && !sea ? awayFrom(g, course) : null, others = drawn.length ? awayFrom(g, drawn.flat()) : null, tilt = end ? awayFrom(g, [end, end]) : null;
  const h = new Float32Array(g.n), start = land === 'canyon' ? 1 : 0.45, rough = land === 'canyon' ? 0.012 : 0.04;
  for (let k = 0; k < g.n; k++) {
    h[k] = out[k] ? 0 : M[k] * start + rough * H * (1 + N.fbm(g.x(k) / (S * 0.06), g.z(k) / (S * 0.06), 3)) + (tilt ? tilt[k] * 0.006 : 0);
    for (const a of [along, others]) if (a && !out[k]) h[k] *= lerp(0.1, 1, smoothstep(0, S * (land === 'canyon' ? 0.03 : 0.1), a[k]));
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
    const flow = runoff(g, h, (k) => out[k] === 1, { springs, luck, apart });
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

/** where land meets sea: beaches that shelve gently, cliffs on the headlands, and a bed that falls away outside them */
function shoreline(plan: RegionPlan, g: Grid, h: Float32Array, sea: Float32Array) {
  const N = new Noise2D(plan.seed * 5 + 12), S = Math.min(plan.width, plan.depth), wide = clamp(S * 0.05, 8, 18);
  for (let k = 0; k < g.n; k++) {
    const x = g.x(k), z = g.z(k), d = sea[k];
    // headlands of hard rock keep their cliffs; between them the sea has laid down sand
    const cliff = smoothstep(0.05, 0.4, N.fbm(x / (S * 0.26) + 5, z / (S * 0.26), 2) + (plan.rugged - 0.5) * 1.1);
    if (d <= 0) h[k] = -Math.min(9, 0.25 + Math.pow(-d, 0.85) * lerp(0.12, 0.42, cliff)) - 0.35 * cliff * (1 - smoothstep(0, 6, -d));
    else {
      const beach = 0.08 + d * 0.07 + 0.9 * smoothstep(wide * 0.7, wide * 1.4, d), rock = Math.max(h[k], 1.2) * smoothstep(0, 3.2, d);
      h[k] = lerp(Math.min(beach + Math.max(0, h[k]) * smoothstep(wide * 0.9, wide * 3, d), Math.max(beach, h[k])), rock, cliff);
    }
  }
}

/** the coarse land on the fine grid, with the small unevenness that rain, roots and rock give it */
function roughen(plan: RegionPlan, g: Grid, h: Float32Array, fine: Grid) {
  const out = refine(g, h, fine), N = new Noise2D(plan.seed * 17 + 9), soft = blur(h, g.nx, g.nz, 2, 2), { rugged, land } = plan;
  for (let k = 0; k < fine.n; k++) {
    const x = fine.x(k), z = fine.z(k), slope = g.slope(soft, x, z, g.cell * 1.5), rock = smoothstep(0.42, 1.05, slope) * (0.4 + rugged);
    let d = 0;
    if (land === 'dunes') d = 0.02 * N.noise(x / 3, z / 3);
    else if (land !== 'wetland') d = 0.05 * N.fbm(x / 8, z / 8, 3) + 0.2 * smoothstep(0.04, 0.3, slope) * N.fbm(x / 15 + 40, z / 15, 3);
    if (rock > 0.01) { const wx = x + 2.5 * N.noise(x / 7, z / 7 + 5), wz = z + 2.5 * N.noise(x / 7 + 5, z / 7); d += rock * (0.75 * (N.ridged(wx / 8.5, wz / 8.5, 4) - 0.6) + 0.12 * N.noise(x / 1.9, z / 1.9)); }
    // under the sea and along its edge the bed is smooth
    out[k] += d * (out[k] > 0.6 ? 1 : 0.25);
  }
  return out;
}
