import { Gradient2D, clamp, lerp, smax, smoothstep } from '../core/math.ts';
import { GROUND_INDEX as G } from './groundTypes.ts';
import type { GroundCtx, GroundStyle } from './landforms.ts';
import { boulders, tideRock, type SeaPlan, type Spot } from './seafloor.ts';

/*
 * Lands made by water: a stream that comes over a cliff and runs down a valley in steps, a river with rapids, a lake
 * among mountains, a mangrove estuary, a cenote, a surf beach and a reef with an island. Each is the landscape of one of
 * the scenes of the water worlds and is laid out in metres of its own (u, v); a box shows a window on it, drawn smaller
 * where the box is small. With seed 90210 the hills, bars and islands are those of the scenes. All of them go on beyond
 * their box.
 */
export type WaterLand = 'stream' | 'rapids' | 'lake' | 'mangrove' | 'cenote' | 'surf' | 'cay';

/** the land at a point of its own (u, v), in its own metres, and how it is laid into a box: the scale, the place at the box's middle, its water's level */
interface Layout { k: number; u: number; v: number; zero: number; /** seen from the other side */ turned?: boolean; at(u: number, v: number, x: number, z: number): Spot }
type Lay = (N: Gradient2D, width: number, depth: number, p: Omit<SeaPlan, 'bed'>) => Layout;

const { exp, abs, hypot, min, max, sin, cos, floor, PI } = Math;
/** a hollow `d` deep and about `wide` across, round `at` */
const bowl = (q: number, at: number, wide: number, d: number) => d * exp(-(((q - at) / wide) ** 2));
/** the bed and the banks of running water, `t` half widths from its middle and `off` metres from its bank: above its surface (m) */
const channel = (t: number, off: number, depth: number, bank: number, lean: number) => -depth * (1 - smoothstep(0.4, 1.08, t)) + smoothstep(0.86, 1.55, t) * bank + max(0, off) * lean;

const LANDS: Record<WaterLand, Lay> = {
  /*
   * A mountain stream. It crosses a high terrace, falls over the end of it into a pool, and runs to +u down a valley in
   * pools and steps: it drops 1.6 m in a hundred, and more at every step. The bank toward the viewer is broad and low.
   */
  stream: (N, width, _depth, p) => {
    const mid = (u: number) => 3.2 * sin(u * 0.085 + 0.6) + 1.4 * sin(u * 0.21), half = (u: number) => 3.5 + 1.1 * N.noise(u * 0.11, 3.7) + 2.4 * exp(-(((u + 24) / 4.5) ** 2));
    const STEPS = [[-10, 0.45], [8.2, 0.55], [21.6, 0.35]], LIP = -29.1, EDGE = -29.4, LEDGE = mid(-28);
    const level = (u: number) => {
      let l = 1.7 - 0.016 * u;
      for (const [s, d] of STEPS) l -= d * smoothstep(s - 0.6, s + 0.6, u);
      const far = (u - 35.4) / 14;
      return far > 0 ? l - 0.45 * (floor(far) + smoothstep(0, 1.2 / 14, far % 1)) : l;
    };
    /** the valley goes down evenly, whatever the steps of its stream */
    const fall = (u: number) => STEPS.reduce((l, [s, d]) => l - d * smoothstep(s - 8, s + 8, u), 1.7 - 0.016 * u) - max(0, u - 35.4) * (0.45 / 14);
    const FALL = level(-24), k = clamp(width / 60, 0.6, 1), u0 = min(0, LIP + (width / 2 - clamp(0.6 + width * 0.1, 3, 5)) / k);
    return {
      k, u: u0, v: 0, zero: level(u0),
      at: (u, v, x, z) => {
        const w = half(u), side = v - mid(u), r = abs(side), t = r / w, lv = level(u);
        // the valley
        const deep = 0.3 + bowl(u, -24.5, 3.6, 1.35) + bowl(u, -7.2, 2.2, 0.75) + bowl(u, 11.2, 2.4, 0.8) + bowl(u, 24.4, 2, 0.5) + 0.16 * N.noise(u * 0.42, v * 0.42);
        let h = lerp(lv, fall(u), smoothstep(0.8, 5, r - w)) + channel(t, r - w, deep, 0.55, 0.14), hard = 0, on: number | undefined;
        h += (min(max(0, r - w - (side > 0 ? 13 : 4)) * 0.42, 11) * (0.7 + 0.55 * N.fbm(u * 0.045, v * 0.045, 3)) + N.fbm(u * 0.16, v * 0.16, 3) * 0.9 * smoothstep(1.05, 2.2, t)) * p.relief + N.fbm(u * 0.45, v * 0.45, 2) * 0.15;
        let water: number | null = r < w + 3 ? lv : null, beside = r, shore = r - w;
        // the terrace: its edge is worn back at the fall
        const off = abs(v - LEDGE), notch = exp(-((off / 1.9) ** 2)), wall = u - 2.4 * smoothstep(2, 9, off) + (1 - notch) * (1.3 * N.noise(v * 0.16, 4.2) + 0.5 * N.noise(v * 0.5, 8.1)), cliff = smoothstep(-27.1, EDGE, wall);
        if (cliff > 0) {
          const up = max(0, EDGE - u), course = LEDGE + 1.5 * sin(up * 0.18) * smoothstep(0, 8, up), d = abs(v - course), broad = lerp(1.3, 2.2, smoothstep(0, 8, up)), s = d / broad;
          const top = FALL + 5.32 + 0.03 * max(0, LIP - u), thin = lerp(0.2, 0.42, smoothstep(0, 3, up)) + 0.06 * N.noise(u * 0.5, v * 0.5);
          const land = top + channel(s, 0, thin, 0, 0) + smoothstep(0.86, 1.9, s) * (0.75 + 1.1 * N.fbm(u * 0.21, v * 0.21, 4) * p.relief) + 3.2 * (1 - exp(-max(0, d - broad) / 14)) * p.relief;
          h = lerp(h, max(h, land), cliff);
          hard = smoothstep(0.02, 0.2, cliff) * smoothstep(1, 0.93, cliff);
          beside = lerp(r, d, cliff); shore = lerp(shore, d - broad, cliff);
          water = cliff < 0.3 ? water : d < broad + 1.5 && top - h < thin + 0.25 ? top : null;
        }
        // stones that have come off the cliff, and lie along the banks
        const lie = max(smoothstep(-19, -25, u) * smoothstep(5.6, 2.6, r) * 0.9, 0.55 * smoothstep(0.75, 1.1, t) * smoothstep(2.4, 1.5, t)) * smoothstep(0.35, 0.1, cliff);
        const stone = lie > 0.02 ? boulders(x, z, 2.1, p.seed + 11, 0.5 * lie) / k : 0;
        hard = max(hard, smoothstep(0.08, 0.25, stone));
        for (const [s] of STEPS) if (abs(u - s - 0.1) < 0.9 && t < 1.3) on = G.scree;
        // the mountains the valley lies between
        h += stone + smoothstep(45, 190, hypot(u, v)) * N.ridged(u * 0.0065 + 3, v * 0.0065, 5) * 95 * smoothstep(8, 90, beside) * p.relief;
        return { h, hard, on, level: water, shore };
      },
    };
  },
  /*
   * A river in a wide valley, about 12 m across: long quiet pools, and between them rapids where it breaks over bars of
   * boulders; a bluff on its far bank. The same reach repeats up and down the valley every 62 m.
   */
  rapids: (N, width, depth, p) => {
    const mid = (u: number) => 5.5 * sin(u * 0.055 + 0.3) + 11 * smoothstep(-30, -55, u) - 11 * smoothstep(30, 55, u), half = (u: number) => 6.2 + 1.8 * N.noise(u * 0.07, 9.1) + 1.4 * exp(-(((u - 3) / 8) ** 2));
    const RAPIDS = [[-16, -6, 0.62], [15, 26, 0.72]], REACH = 62, reach = (u: number) => floor(u / REACH + 0.5);
    const level = (u: number) => { const n = reach(u); return RAPIDS.reduce((l, [a, b, d]) => l - d * smoothstep(a, b, u - n * REACH), 2.4 - 0.006 * u - 1.34 * n); };
    const k = clamp(width / 72, 0.5, 1);
    return {
      k, u: 0, v: -0.13 * min(depth / k, 50), zero: level(2),
      at: (u, v) => {
        const q = u - reach(u) * REACH, w = half(u), side = v - mid(u), r = abs(side), t = r / w, lv = level(u);
        const rapid = RAPIDS.reduce((m, [a, b]) => max(m, smoothstep(a - 3, a + 1, q) * smoothstep(b + 3, b - 1, q)), 0);
        const deep = 0.9 + bowl(q, 3, 7, 0.85) + bowl(abs(q), 31, 6.5, 0.62) - rapid * 0.4 + 0.22 * N.noise(u * 0.22, v * 0.22);
        let h = lv + channel(t, r - w, deep, 0.6, 0.09);
        h += (side > 0 ? min(max(0, r - w - 13) * 0.3, 15) : min(max(0, r - w - 5) * 0.46, 15)) * (0.75 + 0.5 * N.fbm(u * 0.04, v * 0.04, 3)) * p.relief;
        const bluff = side < 0 ? smoothstep(-4, 6, q) * smoothstep(31, 22, q) * smoothstep(1.08, 1.4, t) : 0;
        h += bluff * (3.4 + N.ridged(u * 0.13, v * 0.13, 4) * 3) + N.fbm(u * 0.36, v * 0.36, 2) * 0.13 + N.fbm(u * 0.13, v * 0.13, 3) * 0.8 * smoothstep(1.15, 2.2, t) * p.relief;
        h += smoothstep(65, 210, hypot(u, v)) * N.ridged(u * 0.006, v * 0.006 + 4, 5) * 75 * smoothstep(12, 100, r) * p.relief;
        return { h, hard: smoothstep(0.05, 0.4, bluff) * smoothstep(1, 0.75, bluff), on: rapid > 0.4 && t < 1.15 && N.noise(u * 0.7, v * 0.7) > -0.15 ? G.scree : undefined, level: r < w + 3 ? lv : null, shore: r - w };
      },
    };
  },
  /*
   * A lake 116 m across among high mountains. The box lies over its shore: forest behind, and the lake deepening toward
   * the viewer, so that the cut side shows how deep it is.
   */
  lake: (N, width, depth, p) => {
    const rim = (a: number) => 58 + 17 * N.noise(cos(a) * 1.4 + 5, sin(a) * 1.4 + 2) + 7 * N.noise(cos(a) * 3.7, sin(a) * 3.7), near = rim(PI / 2) + 3 * N.fbm(0, rim(PI / 2) * 0.06, 3), k = clamp(width / 80, 0.5, 1);
    return {
      k, u: 0, v: near - (0.18 * depth) / k, zero: 0, turned: true,
      at: (u, v, x, z) => {
        const s = hypot(u, v) - rim(Math.atan2(v, u)) - 3 * N.fbm(u * 0.06, v * 0.06, 3);
        let h = s < 0 ? -0.05 - min(-s * 0.11, 2.2) - smoothstep(-14, -42, s) * 9 + N.fbm(u * 0.12, v * 0.12, 4) * 0.5 * smoothstep(0, -5, s)
          : -0.05 + s * 0.1 + (smoothstep(5, 50, s) * 5 + N.fbm(u * 0.035, v * 0.035, 4) * 3.5 * smoothstep(2, 25, s) + smoothstep(30, 250, s) * N.ridged(u * 0.0042 + 1.3, v * 0.0042 + 2.1, 6) * 185 * (0.6 + 0.4 * N.noise(u * 0.003, v * 0.003))) * p.relief;
        h += N.fbm(u * 0.4, v * 0.4, 2) * 0.06;
        const stone = abs(s) < 6 ? (boulders(x, z, 2.3, p.seed + 5, 0.3 * smoothstep(6, 1.5, abs(s))) / k) * 0.85 : 0;
        return { h: h + stone, hard: smoothstep(0.08, 0.25, stone), shore: s };
      },
    };
  },
  /* An estuary in the tropics at high tide: a winding creek, a side arm, and low islands of mud between them that mangroves stand on. */
  mangrove: (N, width, _depth, p) => ({
    k: clamp(width / 60, 0.6, 1), u: 0, v: 0, zero: 0,
    at: (u, v) => {
      // (the more relief, the more of it is land)
      const creek = 5.5 * sin(u * 0.072) + 2.4 * sin(u * 0.19 + 1), island = smoothstep(-0.14, 0.24, N.noise(u * 0.058 + 1.3, v * 0.058 + 4.2) + 0.42 * N.noise(u * 0.15, v * 0.15) + 0.3 * (p.relief - 1));
      const m = island * smoothstep(2.8, 6, abs(v - creek)) * smoothstep(1.8, 4.5, abs(u - 4 * sin(v * 0.11) - 13));
      return { h: -1.45 + N.fbm(u * 0.09, v * 0.09, 3) * 0.5 + m * 1.75 + N.fbm(u * 0.4, v * 0.4, 2) * 0.09 * m, hard: 0 };
    },
  }),
  /*
   * A cenote: a sinkhole in limestone, open to the sky, with clear, deep water between steep walls and jungle all round. The front
   * of the box cuts through the pool. On one side the wall has fallen in, and its rubble makes a way down.
   */
  cenote: (N, width, depth, p) => {
    const WALL = [[8.6, -8], [9.6, -5], [10.5, -2.6], [10.9, -0.9], [11.7, 0.1], [12.2, 1.5], [12.6, 3.3], [13, 5.1], [13.6, 6.7], [14.8, 7.5], [18, 7.9]], RIM = 7.9, k = clamp(width / 54, 0.5, 0.9), middle = min(0.72 * 11 * k, depth / 2);
    const wall = (r: number) => { let i = 1; while (i < WALL.length - 1 && r > WALL[i][0]) i++; const [a, b] = WALL[i - 1], [c, d] = WALL[i]; return lerp(b, d, clamp((r - a) / (c - a), 0, 1)); };
    return {
      k, u: 0.05 * (width / k), v: -(depth / 2 - middle) / k, zero: 0,
      at: (u, v, x, z) => {
        const a = Math.atan2(v, u), r = hypot(u, v), out = r / (1 + 0.08 * N.noise(cos(a) * 1.7 + 3, sin(a) * 1.7) + 0.035 * N.noise(cos(a) * 6 + 1, sin(a) * 6 + 7)), fell = smoothstep(0.8, 0.35, abs(a + 0.42 + 0.12 * N.noise(r * 0.2, 5)));
        const bottom = -12.4 + min(1, (r * r) / 120) * 6 + N.fbm(u * 0.25, v * 0.25, 3) * 1.1, jungle = RIM + N.fbm(u * 0.05, v * 0.05, 3) * 1.6 * p.relief;
        // the wall stands in beds of rock, each a little further back than the one under it
        let steep = out < 8.6 ? bottom : max(bottom, wall(out));
        if (steep > -4 && out < 15) { const bed = steep / 1.15; steep = lerp(steep, (floor(bed) + smoothstep(0.45, 1, bed - floor(bed))) * 1.15, 0.55 * smoothstep(15, 13.5, out)); }
        steep = lerp(steep, jungle, smoothstep(14, 18, out));
        const slide = min(jungle, max(bottom, (r < 7 ? (r - 7) * 1.6 - 5.2 : lerp(-5.2, RIM, min((r - 7) / 18, 1.05))) + 0.5 * N.fbm(u * 0.4, v * 0.4, 3))), rubble = fell * smoothstep(6, 9, r) * smoothstep(26, 21, r);
        const stone = (boulders(x, z, 2.4, p.seed + 3, 0.7 * rubble + 0.3 * smoothstep(9.5, 6, r)) + 0.5 * boulders(x + 31, z, 1.4, p.seed + 8, 0.5 * rubble)) / k;
        const face = smoothstep(8.8, 9.8, out) * smoothstep(15, 13.8, out);
        return { h: lerp(steep, slide, fell) + stone, hard: max(face * (1 - fell), smoothstep(0.08, 0.25, stone)), on: rubble > 0.5 && stone < 0.08 && N.noise(u * 0.6, v * 0.6) > 0.05 ? G.scree : undefined };
      },
    };
  },
  /*
   * A beach that the ocean's swell runs up. The sea lies at −u: waves break on a bar, reform in the trough behind it and
   * run up the sand; a channel through the bar lets the water out again. Dunes behind, a headland of rock at the back.
   */
  surf: (N, width, depth, p) => {
    const k = clamp(width / 72, 0.5, 1);
    return {
      k, u: -4, v: 14.7 - depth / 2 / k, zero: 0,
      at: (u, v) => {
        let h = u < 12 ? -3.2 + (u + 46) * (3.2 / 58) : u < 34 ? (u - 12) * 0.085 : 1.87 + 1.6 * (1 - exp(-(u - 34) / 19));
        if (u < -46) h = max(-3.2 + (u + 46) * 0.12, -11);
        h += 0.95 * exp(-(((u + 14) / 4.2) ** 2)) * (0.82 + 0.4 * N.noise(v * 0.07, 2.3)) * (1 - 0.75 * exp(-(((v - 13) / 4.5) ** 2)));
        h += 0.11 * sin(v * 0.42 + N.noise(v * 0.1, 0.5) * 2) * exp(-(((u - 11.5) / 3.5) ** 2));
        h += (smoothstep(20, 33, u) * (1.5 + N.fbm(u * 0.09, v * 0.09, 3) * 1.8) + smoothstep(55, 140, u) * (3 + N.ridged(u * 0.014, v * 0.014, 4) * 18)) * p.relief;
        const head = smoothstep(-27, -41, v + 4.5 * N.noise(u * 0.1, 6.3) + 1.5 * N.noise(u * 0.31, 2.8)) * smoothstep(-26, -4, u);
        h += head * (3 + N.ridged(u * 0.08, v * 0.08, 4) * 5.5) + N.fbm(u * 0.6, v * 0.6, 2) * 0.035;
        return { h, hard: smoothstep(0.12, 0.3, head), on: abs(u - 15 - 1.4 * N.noise(v * 0.12, 3)) < 1.1 && head < 0.1 && N.noise(u * 0.9, v * 0.9) > -0.2 ? G.shingle : undefined };
      },
    };
  },
  /*
   * A reef and its island, from the beach at −u over a sandy lagoon and heads of coral just under the waves to the edge
   * where the floor falls away into the deep.
   */
  cay: (N, width, _depth, p) => {
    const reef = (u: number, v: number, edge: number) => smoothstep(-0.04, 0.34, N.noise(u * 0.065 + 3.1, v * 0.065 + 1.7) + 0.4 * N.noise(u * 0.16 + 9, v * 0.16)) * smoothstep(18, 8, edge) * smoothstep(-24, -10, edge);
    const k = clamp(width / 80, 0.5, 1), deepest = (-11.5 - p.level) / k;
    return {
      k, u: -14, v: 0, zero: 0,
      at: (u, v) => {
        const edge = u + 3 * N.noise(v * 0.06, 8.2) + 1.3 * N.noise(v * 0.19, 2.2), m = reef(u, v, edge), bend = u + 3 * N.noise(v * 0.05, 3) + 0.004 * v * v;
        let h = -6 + N.fbm(u * 0.07, v * 0.07, 3) * 0.8 + m * (1.5 + 2.7 * N.ridged(u * 0.11 + 5, v * 0.11, 4)) * (0.6 + 0.4 * p.relief) - smoothstep(12, 30, edge) * 19;
        h += smoothstep(-14, -37, bend) * 5.1 + smoothstep(-38, -64, bend) * 4.4;
        return { h: smax(min(h, bend < -29 ? 4 + N.fbm(u * 0.05, v * 0.05, 3) * 2 : -0.9), deepest, 2), hard: max(smoothstep(0.25, 0.6, m), smoothstep(13, 17, edge)) };
      },
    };
  },
};

/** one of these lands as a function of position in its box */
export function waterLand(id: WaterLand, p: Omit<SeaPlan, 'bed'>) {
  const width = 40 * p.sx, depth = 28 * p.sz, { k, u, v, zero, turned, at } = LANDS[id](new Gradient2D(p.seed), width, depth, p), way = (turned ? -1 : 1) / k, up = (h: number) => (h - zero) * k + p.level;
  return (x: number, z: number): Spot => {
    const s = at(u + x * way, v + z * way, x, z);
    return { h: up(s.h), hard: s.hard, on: s.on, level: s.level == null ? s.level : up(s.level), shore: s.shore === undefined ? undefined : s.shore * k };
  };
}
export const isWaterLand = (id?: string): id is WaterLand => !!id && id in LANDS;

/* ============================== ground ============================== */
const crag = (c: GroundCtx, at: number) => (c.slope > at * 1.65 ? G.cliff : G.rock);
/** a grain of chance at every point (−0.5…0.5): what water lays down thins out over metres, it has no edge */
const strewn = (c: GroundCtx) => { const s = Math.sin(c.x * 127.1 + c.z * 311.7) * 43758.5453; return s - Math.floor(s) - 0.5; };
/** the slopes of a mountain valley, from its banks up to the snow */
const slopes = (c: GroundCtx) => (c.above > 30 + 6 * c.n2 && c.slope < 1.3 ? G.snow : c.slope > 0.8 || c.hard > 0.5 ? crag(c, 0.8) : c.above > 6 + 2 * c.n2 ? (c.n1 > 0 ? G.moss : G.scree) : c.n1 > 0.16 ? G.forest : c.n1 > -0.14 ? G.grass : G.meadow);
export const WATER_STYLES: GroundStyle[] = [
  // gravel on the bed and along the banks, with sand where the water is quiet
  { id: 'valley', name: 'River valley', emoji: '🏞️', pick: (c) => {
    if (c.slope > 0.8 || c.hard > 0.5) return slopes(c);
    if (c.wet < 0.03) { const s = strewn(c); return c.over + 0.7 * s < -0.6 && c.n1 + s > 0.42 ? G.sand : c.n2 + 0.7 * s > 0.35 ? G.shingle : G.gravel; }
    return c.over < 0.3 + 0.22 * c.n2 ? (c.n2 > 0.4 ? G.shingle : c.n1 < -0.35 ? G.soil : G.gravel) : slopes(c);
  } },
  // a rim of stones round the water, gravel in the shallows and silt further down
  { id: 'lakeside', name: 'Lake shore', emoji: '🏔️', pick: (c) => {
    if (c.hard > 0.5 || (c.slope > 0.8 && c.over > -0.3)) return slopes(c);
    if (c.wet < 0.03) { const s = strewn(c); return c.over + 1.6 * s < -2.2 + 0.5 * c.n2 ? G.mud : c.over > -0.8 && c.n1 + s > 0.5 ? G.sand : c.n2 + 0.7 * s > 0.1 ? G.shingle : G.gravel; }
    return c.over < 0.12 + 0.14 * c.n2 ? (c.n1 < -0.2 ? G.soil : c.n2 > 0 ? G.shingle : G.gravel) : slopes(c);
  } },
  { id: 'mangrove', name: 'Mangrove mud', emoji: '🦀', pick: (c) => {
    if (c.over < 0.06 + 0.08 * c.n2) return c.over < -0.55 && c.n1 + 0.8 * strewn(c) > 0.4 ? G.sand : G.mud;
    return c.n1 > 0.1 ? G.marsh : c.over > 0.4 || c.n1 > -0.25 ? G.jungle : G.forest;
  } },
  { id: 'cenote', name: 'Limestone & jungle', emoji: '🕳️', pick: (c) => {
    if (c.over < -0.1) return c.hard > 0.5 || c.slope > 0.9 ? G.rock : c.n2 + 0.8 * strewn(c) > 0.3 ? G.gravel : G.sand;
    if (c.slope > 0.85 || c.hard > 0.5) return c.over < 1.4 + c.n2 && c.n1 > -0.2 ? G.moss : crag(c, 1.6);
    return c.n1 > -0.1 ? G.jungle : G.forest;
  } },
  // sand from the bar up to the dunes, which hold dry grass
  { id: 'surf', name: 'Surf beach', emoji: '🏄', pick: (c) => {
    if (c.hard > 0.5 || c.slope > 0.95) return c.over < 1 ? tideRock(c) : crag(c, 0.7);
    if (c.over < -0.45) return c.n2 > 0.7 ? G.shells : G.seabed;
    if (c.over < 0.6 + 0.2 * c.n2) return c.over < 0.15 && c.n2 > 0.72 ? G.shells : G.sand;
    return c.n1 > 0.28 ? G.grass : c.n1 > -0.22 ? G.dry : G.sand;
  } },
];
