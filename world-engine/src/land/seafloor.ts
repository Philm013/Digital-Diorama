import { Noise2D, clamp, dome, lerp, smax, smin, smoothstep } from '../core/math.ts';
import { GROUND_INDEX as G } from './groundTypes.ts';
import type { AreaKindDef, GroundCtx, GroundStyle, StampCtx, StampDef } from './landforms.ts';

/**
 * The land under the sea, shaped and painted with the same tools as the land above it: whole sea floors to start from
 * (`seaBed`), rules that choose their ground, landforms to stamp and areas to grow. A sea floor's heights run up from
 * 0 at its sandy bottom; the water stands as many metres above that as the sea is deep.
 */

/* ============================== scattered things ============================== */
const hash = (i: number, j: number, k: number) => {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
/** things that lie one to a cell of a grid: calls back with each one near a point: how far off it is, which way, and three random numbers of its own */
function around(x: number, z: number, cell: number, seed: number, each: (d: number, a: number, b: number, c: number, turn: number) => void) {
  const ci = Math.floor(x / cell), cj = Math.floor(z / cell);
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
    const dx = x - (i + 0.14 + 0.72 * hash(i, j, seed + 3)) * cell, dz = z - (j + 0.14 + 0.72 * hash(i, j, seed + 4)) * cell;
    each(Math.hypot(dx, dz), hash(i, j, seed), hash(i, j, seed + 1), hash(i, j, seed + 2), Math.atan2(dz, dx));
  }
}
/** rounded boulders, at most one to a cell: how high they stand over the ground here (m) */
export function boulders(x: number, z: number, cell: number, seed: number, share = 0.72) {
  let h = 0;
  around(x, z, cell, seed, (d, a, b, c, turn) => {
    const r = cell * (0.2 + 0.32 * b * b) * (1 + 0.14 * Math.sin(turn * 2 + c * 9) + 0.07 * Math.sin(turn * 3 + b * 7)), q = d / r;
    if (a < share && q < 1) h = Math.max(h, r * (0.5 + 0.45 * c) * Math.pow(1 - q * q, 0.44));
  });
  return h;
}
/** steep-sided knolls of old coral, some of them two or three grown together: their height here, as a share of the tallest */
function knolls(x: number, z: number, cell: number, seed: number, share: number, N: Noise2D) {
  let h = 0;
  const wob = 0.13 * N.noise(x * 0.75, z * 0.75) + 0.09 * N.noise(x * 1.9, z * 1.9);
  around(x, z, cell, seed, (d, a, b, c) => {
    if (a > share) return;
    const r = cell * (0.17 + 0.2 * b), q = d / r + wob;
    if (q < 1.1) h = Math.max(h, (0.3 + 0.7 * b) * (0.75 + 0.25 * c) * (1 - smoothstep(0.55, 1.05, q)));
  });
  return h;
}
/** hollows worn into rock (tide pools, `ragged` 1) or blown in sand (0): 0 outside … 1 in the middle */
function hollows(x: number, z: number, cell: number, seed: number, share: number, N: Noise2D, ragged = 1) {
  let h = 0;
  const wob = 0.2 * N.noise((x * 1.7) / cell + 5, (z * 1.7) / cell) + 0.12 * ragged * N.noise(x * 1.5, z * 1.5);
  around(x, z, cell, seed, (d, a, b) => {
    const q = d / (cell * (0.24 + 0.24 * b)) + wob;
    if (a < share && q < 1) h = Math.max(h, 1 - q * q * q);
  });
  return h;
}
/** the lumpy surface of rock that corals built (m, about −0.4 … 0.6) */
const coralRock = (N: Noise2D, x: number, z: number) => 0.62 * (N.ridged(x * 0.31 + 7, z * 0.31, 3) - 0.42) + 0.16 * N.fbm(x * 1.05, z * 1.05, 2);
/** steps with soft treads: ledges of layered rock */
const ledges = (h: number, step: number, sharp = 0.7) => { const s = h / step, i = Math.floor(s); return (i + smoothstep(sharp, 1, s - i)) * step; };

/* ============================== whole sea floors ============================== */
export type SeaBed = 'reef' | 'lagoon' | 'kelp' | 'shore' | 'dropoff' | 'vents' | 'sand';
/** what a sea floor is made for: how deep the sea is, the size of its box against one of 40 × 28 m, and how rugged it is */
export interface SeaPlan { bed: SeaBed; level: number; sx: number; sz: number; seed: number; relief: number }
export interface Spot {
  h: number;
  /** 0 sand and mud … 1 rock and reef */
  hard: number;
  /** the ground it has there whatever its style (a path) */
  on?: number;
  /** the height of the water there, where the land holds it at several (null: none) */
  level?: number | null;
  /** how far it is from the water's edge (m), where the land knows */
  shore?: number;
}
type Shape = (x: number, z: number, px: number, pz: number, N: Noise2D, p: SeaPlan) => Spot;

/**
 * Each of them goes on for ever: the box shows the best of it, and more of the same lies beyond. `px` and `pz` place the
 * large features (the box always runs from −20 to 20 and −14 to 14, front at +14); `x` and `z`, in metres, the small ones.
 */
const BEDS: Record<SeaBed, Shape> = {
  // a fringing reef seen from the open sea: sand with coral knolls in front, spurs of coral with sandy grooves between
  // them climbing to a crest just under the waves, and a shallow lagoon behind it
  reef: (x, z, px, pz, N, p) => {
    const out = pz + 2.7 * N.fbm(x * 0.05 + 4, 1.7, 2) + 1.7 * Math.sin(px * 0.17 + 0.9), sand = 0.2 * N.fbm(x * 0.09, z * 0.09, 2) + 0.05 * N.noise(x * 0.4, z * 0.4) - 0.022 * clamp(out - 8, 0, 60);
    const rise = smoothstep(6.8, -4.6, out), crest = p.level - 1.3;
    const g = 0.5 + 0.5 * Math.cos((x * 0.94 + 1.7 * N.noise(x * 0.09, z * 0.08 + 3)) * (Math.PI / 3.3)), groove = smoothstep(0.46, 0.12, g) * smoothstep(-5.2, -1.2, out);
    const lagoon = smoothstep(-7.6, -10.8, out), top = lerp(crest * Math.pow(rise, 0.82) * (1 - 0.8 * groove), p.level - 2.9, lagoon);
    const body = clamp((top - sand) * 2.2 - 0.25, 0, 1) * (1 - lagoon) * (1 - 0.6 * groove);
    // knolls stand on the sand in front and in the lagoon
    const open = Math.max(smoothstep(5.6, 8.2, out), lagoon), k = open > 0 ? knolls(x, z, 7.4, p.seed * 7 + 1, 0.62, N) * open : 0, tall = lagoon > 0.5 ? 1.7 : 3.1;
    const floor = smax(sand, top, 0.25), hard = Math.max(body, smoothstep(0.03, 0.14, k));
    return { h: Math.min(floor + k * tall * (0.86 + 0.14 * p.relief) + hard * coralRock(N, x, z) * p.relief * (k > 0.05 ? 0.8 : 1), p.level - 0.5), hard };
  },
  // a wide, calm lagoon: sand and seagrass, hollows the waves have blown in it, and a few heads of coral
  lagoon: (x, z, _px, pz, N, p) => {
    const bar = 1.6 * smoothstep(-7, -13.5, pz + 2 * N.noise(x * 0.06, 9)), blown = hollows(x, z, 8.5, p.seed * 5 + 2, 0.5, N, 0), k = knolls(x, z, 11, p.seed * 7 + 3, 0.6, N) * (1 - blown);
    const hard = smoothstep(0.03, 0.14, k);
    return { h: 0.42 * N.fbm(x * 0.07, z * 0.07, 2) + bar - 0.42 * smoothstep(0, 0.55, blown) + (k * 2.1 + hard * 0.7 * coralRock(N, x, z)) * p.relief, hard };
  },
  // a rocky reef in cool water: ledges climbing toward the shore, boulders, and a channel of sand winding through
  kelp: (x, z, px, pz, N, p) => {
    const inland = smoothstep(11, -13, pz + 2.4 * N.fbm(x * 0.05, 5.5, 2)), rough = N.ridged(x * 0.075 + 2, z * 0.075, 4);
    const way = Math.abs(pz - 5.4 - 2.8 * Math.sin(px * 0.15 + 0.6) - 1.4 * N.noise(x * 0.12, 3)), channel = smoothstep(3.1, 1.5, way), gully = smoothstep(1.5, 0.5, Math.abs(px + 6.5 - 1.8 * Math.sin(pz * 0.32))) * smoothstep(5, 2, pz);
    const rock = lerp(ledges(4.9 * inland + 2.7 * (rough - 0.3) * p.relief + 0.8, 1.05), 4.9 * inland + 2.7 * (rough - 0.3) * p.relief + 0.8, 0.35), soft = Math.max(channel, 0.85 * gully * (1 - 0.4 * inland));
    const hard = 1 - smoothstep(0.35, 0.75, soft), stones = boulders(x, z, 3.7, p.seed * 11 + 1, 0.6) * (0.35 + 0.65 * hard) + 0.5 * boulders(x + 40, z, 1.7, p.seed * 11 + 9, 0.55) * hard;
    const h = lerp(rock, 0.12 * N.fbm(x * 0.1, z * 0.1, 2) + 2.2 * inland * inland, soft) + hard * (0.22 * N.fbm(x * 0.5, z * 0.5, 3)) + stones * p.relief;
    return { h: Math.min(h, p.level - 0.8), hard: Math.max(hard, smoothstep(0.12, 0.3, stones)) };
  },
  // a coast that runs from the front left to the back right: a sandy beach, a shelf of rock with tide pools, and a headland
  // with stacks off it; the sea lies in front of it
  shore: (x, z, px, pz, N, p) => {
    const along = (px + 8) * 0.62 - (pz - 14) * 0.79, wob = 1.5 * N.fbm(along * 0.16 + 2, 0.5, 2) + 0.7 * N.noise(x * 0.3, z * 0.3);
    const s = -(px + 8) * 0.79 - (pz - 14) * 0.62 + wob, wl = p.level;
    const beach = smoothstep(14, 9, along + 1.6 * N.noise(x * 0.15, z * 0.15)), head = smoothstep(23.5, 27, along + 1.4 * N.noise(x * 0.2 + 9, z * 0.2)), shelf = (1 - beach) * (1 - head);
    const inland = 1.75 + 0.45 * N.fbm(x * 0.08, z * 0.08, 3), rock = 0.18 * (N.ridged(x * 0.5, z * 0.5, 3) - 0.4);
    // the beach climbs slowly to a low dune; the shelf lies just above the water, a shingle bank behind it; the headland stands in cliffs
    const hb = s < 0 ? -0.2 * Math.pow(-s, 0.92) : lerp(0.085 * s, inland + 0.55 * dome(Math.abs(s - 15) / 5), smoothstep(8, 14, s));
    const pool = hollows(x, z, 3.5, p.seed * 5 + 1, 0.82, N) * smoothstep(0.6, 1.8, s) * smoothstep(9.2, 7.6, s);
    const hs = s < 0 ? 0.3 - 0.42 * Math.pow(-s, 0.95) + 1.3 * rock : lerp(0.3 + 0.035 * s + rock - 0.72 * smoothstep(0, 0.6, pool), inland, smoothstep(8.6, 11.5, s));
    const hh = s < 0 ? 0.25 - 0.85 * Math.pow(-s, 0.8) + 2 * rock : lerp(0.3, 4.7 + 0.9 * N.fbm(x * 0.1, z * 0.1, 3), smoothstep(0.1, 2.3, s + 0.6 * N.ridged(x * 0.35, z * 0.35, 2))) + rock;
    const under = smoothstep(0.4, -1.2, s), stones = boulders(x, z, 2.6, p.seed * 11 + 1, 0.62) * (1 - 0.85 * beach) * under * smoothstep(-13, -8, s) + 0.55 * boulders(x, z + 30, 1.5, p.seed * 11 + 5, 0.4) * shelf * smoothstep(5, 7.5, s) * smoothstep(10, 8, s);
    let h = Math.max(hb * beach + (hs * shelf + hh * head), -4.4 + 0.25 * N.fbm(x * 0.1, z * 0.1, 2)) + stones, stack = 0;
    for (const [ax, az, r, tall] of [[16.4, -6.2, 1.9, 7.2], [13.6, -1.6, 1.15, 4.6], [18.8, 0.6, 1, 4]]) {
      const q = Math.hypot(px - ax, pz - az) / r + 0.14 * N.noise(x * 0.8, z * 0.8);
      if (q < 1.25) stack = Math.max(stack, (1 - smoothstep(0.6, 1.22, q)) * tall * (0.9 + 0.2 * N.noise(x * 0.9, z * 0.9)));
    }
    h = Math.max(h, h + stack);
    return { h: h + wl, hard: clamp(Math.max(1 - beach, stack) * (1 - smoothstep(8.8, 10.4, s) * (1 - head)), 0, 1) * (s < -8 && stones < 0.1 && stack < 0.2 ? smoothstep(-13, -8, s) : 1) };
  },
  // the edge of the reef: a shallow shelf of coral that ends in a wall, and the deep blue in front of it
  dropoff: (x, z, px, pz, N, p) => {
    const bend = pz + 1.5 * Math.sin(px * 0.21 + 2), edge = bend + 2.2 * N.fbm(x * 0.07, 2.2 + z * 0.02, 3) - 1.4 * (N.ridged(x * 0.16, 4 + z * 0.05, 2) - 0.4), top = p.level - 3, foot = p.level - 14.5;
    const fall = smoothstep(-3.6, 1.4, edge), step = 0.5 * Math.sin(edge * 2.1 + 2 * N.noise(x * 0.2, z * 0.2)) * fall * (1 - fall) * 4;
    const sand = smoothstep(-8, -10.5, edge + 1.6 * N.noise(x * 0.16, z * 0.16)), k = sand > 0 ? knolls(x, z, 6.5, p.seed * 7 + 5, 0.6, N) * sand : 0;
    const wall = lerp(top + 0.9 * dome(Math.abs(edge + 3.8) / 3.4), foot, Math.pow(fall, 0.8)) + step - 0.13 * clamp(bend + 1.6 * N.noise(x * 0.06, z * 0.06) - 1.4, 0, 14), hard = Math.max((1 - sand) * (1 - smoothstep(3, 6, edge)), smoothstep(0.03, 0.14, k));
    return { h: wall - 0.9 * sand + k * 1.8 + (hard * coralRock(N, x, z) + (1 - hard) * 0.14 * N.fbm(x * 0.12, z * 0.12, 2)) * p.relief, hard };
  },
  // new sea floor where the plates part: pillows of lava, a crack along the ridge, and mounds of ore round the hot springs
  vents: (x, z, px, pz, N, p) => {
    const crack = Math.abs(pz + 1.5 - 2.6 * Math.sin(px * 0.13 + 1) - 1.2 * N.noise(x * 0.14, 6)), rift = smoothstep(2.1, 0.5, crack), pillows = boulders(x, z, 1.9, p.seed * 11 + 3, 0.95) * 0.8 + boulders(x + 9, z + 4, 1.1, p.seed * 11 + 7, 0.9) * 0.6;
    let mound = 0;
    around(x, z, 9.5, p.seed * 3 + 2, (d, a, b) => { if (a < 0.75) mound = Math.max(mound, (0.55 + 0.45 * b) * Math.pow(dome(d / (2.4 + 1.9 * b)), 0.75)); });
    const ooze = smoothstep(0.1, 0.5, N.fbm(x * 0.09 + 3, z * 0.09, 2) + 0.25 * smoothstep(4, 9, crack)) * (1 - mound) * (1 - rift);
    return { h: 1.2 * smoothstep(9, 2, crack) - 1.7 * rift + 2.4 * mound * p.relief + 0.5 * N.fbm(x * 0.1, z * 0.1, 3) + pillows * (1 - 0.92 * ooze) * (1 - 0.6 * rift) + 0.2 * mound * N.ridged(x * 0.6, z * 0.6, 3), hard: 1 - 0.95 * ooze };
  },
  // nothing but sand, ready for whatever is to be built on it
  sand: (x, z, _px, _pz, N, p) => ({ h: (0.32 * N.fbm(x * 0.06, z * 0.06, 2) + 0.06 * N.noise(x * 0.3, z * 0.3)) * p.relief, hard: 0 }),
};

/** a sea floor as a function of position: its height, and how rocky it is */
export function seaBed(plan: SeaPlan) {
  const N = new Noise2D(plan.seed * 17 + 5), shape = BEDS[plan.bed];
  return (x: number, z: number): Spot => shape(x, z, x / plan.sx, z / plan.sz, N, plan);
}

/* ============================== ground ============================== */
/** rock that corals and coralline algae cover: pink where the surf breaks and on walls, living reef elsewhere */
const reefTop = (c: GroundCtx) => (c.slope > 1.7 ? G.coralline : c.over > -1.1 + 0.4 * c.n2 ? (c.n1 > -0.1 ? G.coralline : G.algae) : c.n1 > 0.62 ? G.algae : G.reef);
/** land that rises out of a warm sea: a beach, with grass on it higher up */
const cay = (c: GroundCtx) => (c.slope > 0.9 ? G.rock : c.over > 1.1 + 0.4 * c.n2 ? (c.n1 > 0.1 ? G.jungle : G.grass) : c.n2 > 0.65 && c.over < 0.5 ? G.shells : G.sand);
/** rock between the tides, from the top down: bare, mussels, weed */
export const tideRock = (c: GroundCtx) => (c.over > 0.55 + 0.2 * c.n2 ? G.rock : c.over > 0.16 + 0.12 * c.n1 ? (c.n2 > 0.25 ? G.mussels : G.rock) : c.over > -0.3 ? (c.n2 > 0.1 ? G.mussels : G.algae) : c.n1 > 0.25 ? G.coralline : G.kelpbed);

export const SEA_STYLES: GroundStyle[] = [
  { id: 'reef', name: 'Coral reef', emoji: '🪸', sea: true, pick: (c) => {
    if (c.over > 0.1) return cay(c);
    if (c.hard > 0.5) return reefTop(c);
    if (c.hard > 0.16 + 0.1 * c.n2) return G.rubble;
    return c.n1 > 0.42 && c.over > -9 ? G.seagrass : c.n2 > 0.72 ? G.shells : G.seabed;
  } },
  { id: 'lagoon', name: 'Seagrass lagoon', emoji: '🌱', sea: true, pick: (c) => {
    if (c.over > 0.1) return cay(c);
    if (c.hard > 0.5) return reefTop(c);
    if (c.hard > 0.18) return G.rubble;
    return c.slope > 0.32 || c.n1 < -0.34 + 0.12 * c.n2 ? G.seabed : c.n1 < -0.24 ? G.algae : G.seagrass;
  } },
  { id: 'kelp', name: 'Kelp reef', emoji: '🌿', sea: true, pick: (c) => {
    if (c.over > 0.5) return c.slope > 0.8 ? G.cliff : c.n1 > 0.2 ? G.heath : G.grass;
    if (c.over > -0.3) return tideRock(c);
    if (c.hard > 0.5) return c.slope > 1.35 || c.n1 > 0.42 ? G.coralline : c.n1 < -0.34 ? G.algae : G.kelpbed;
    return c.hard > 0.2 ? (c.n2 > 0 ? G.gravel : G.rubble) : c.n2 > 0.5 ? G.shells : G.seabed;
  } },
  { id: 'rockyshore', name: 'Rocky shore', emoji: '🦀', sea: true, pick: (c) => {
    if (c.over > 1.2 + 0.35 * c.n2) return c.slope > 1.15 ? G.cliff : c.slope > 0.7 ? G.rock : c.n1 > 0.24 ? G.heath : c.n1 > -0.1 ? G.meadow : G.grass;
    if (c.hard > 0.5) return c.slope > 1.5 && c.over > 0.4 ? G.cliff : tideRock(c);
    if (c.over > 0.7 + 0.2 * c.n2) return c.n2 > 0.1 ? G.dry : c.n1 > 0 ? G.shingle : G.sand;
    if (c.over < -0.6) return c.hard > 0.2 ? G.shingle : c.n1 > 0.5 ? G.seagrass : G.seabed;
    return c.hard > 0.2 || c.n2 > 0.62 ? G.shingle : c.n1 > 0.5 && c.n2 > 0.2 ? G.shells : G.sand;
  } },
  { id: 'headland', name: 'Sea cliffs', emoji: '🌬️', sea: true, pick: (c) => {
    if (c.over < -0.7) return c.hard > 0.5 ? tideRock(c) : c.hard > 0.15 ? G.shingle : c.n1 > 0.5 ? G.seagrass : G.seabed;
    if (c.slope > 0.85 || (c.hard > 0.5 && c.over < 1.5)) return c.over < 1.5 ? tideRock(c) : c.slope > 1.2 ? G.cliff : G.rock;
    if (c.over < 1.25 + 0.25 * c.n2) return c.hard > 0.15 || c.n2 > 0.62 ? G.shingle : c.n1 > 0.5 && c.n2 > 0.2 ? G.shells : G.sand;
    return c.n1 + 0.3 * c.n2 > 0.26 ? G.heath : c.n1 + 0.3 * c.n2 < -0.3 ? G.meadow : G.grass;
  } },
  { id: 'deepsea', name: 'Deep sea', emoji: '🌑', sea: true, pick: (c) => (c.over > 0.3 ? (c.slope > 0.9 ? G.cliff : G.ash) : c.hard > 0.45 ? G.vent : c.hard > 0.2 && c.n2 > 0 ? G.gravel : G.ooze) },
  { id: 'seafloor', name: 'Sandy sea floor', emoji: '🐚', sea: true, pick: (c) => {
    if (c.over > 0.1) return cay(c);
    if (c.hard > 0.55) return c.slope > 1.2 ? G.coralline : G.algae;
    return c.hard > 0.25 ? G.rubble : c.n2 > 0.66 ? G.shells : c.n1 > 0.62 ? G.seagrass : G.seabed;
  } },
];
/** the sea floor that suits a diorama's biome */
export const SEA_STYLE_OF: Record<string, string> = { reef: 'reef', kelp: 'kelp', shore: 'rockyshore', headland: 'headland', deep: 'deepsea' };

/* ============================== landforms ============================== */
/** the tops of reefs and banks stay a little under the waves, where there is water over them */
const drowned = (c: StampCtx, h: number, least = 0.45) => (c.wl > c.base + 0.5 ? smin(h, c.wl - least, 0.3) : h);
const rock = (c: StampCtx) => coralRock(c.N, c.x, c.z);
const wide = (c: StampCtx, a: number, b: number, wob: number) => 1 - smoothstep(a, b, c.r + wob * c.n + 0.4 * wob * c.N.noise(c.x * 1.3, c.z * 1.3));

export const SEA_STAMPS: StampDef[] = [
  {
    id: 'bommie', name: 'Bommie', emoji: '🪸', hint: 'A steep head of old coral, standing on its own', radius: 2.4, height: 2.8, maxHeight: 14, fills: 0.4, sea: true,
    shape: (c) => drowned(c, smax(c.h0, c.base + c.H * wide(c, 0.56, 0.94, 0.14) * (0.86 + 0.3 * c.ridge * dome(c.r)) + 0.7 * rock(c) * wide(c, 0.7, 0.95, 0.1), 0.15)),
    ground: (c) => (c.rel > 0.14 || c.slope > 0.8 ? reefTop(c) : c.r < 1 ? G.rubble : null),
  },
  {
    id: 'patchreef', name: 'Patch reef', emoji: '🐠', hint: 'A low, wide reef with sandy holes in it', radius: 4.2, height: 1.6, maxHeight: 9, fills: 0.24, sea: true,
    shape: (c) => {
      const holes = smoothstep(-0.12, -0.42, c.N.fbm(c.x * 0.42 + 5, c.z * 0.42, 2)), m = wide(c, 0.66, 0.92, 0.22) * (1 - 0.9 * holes);
      return drowned(c, smax(c.h0, c.base + (c.H * (0.62 + 0.5 * c.ridge) + rock(c)) * m, 0.12));
    },
    ground: (c) => (c.rel > 0.2 ? reefTop(c) : c.r < 0.95 ? (c.n2 > -0.1 ? G.rubble : G.seabed) : null),
  },
  {
    id: 'spurs', name: 'Spurs & grooves', emoji: '🎹', hint: 'Fingers of reef with sandy channels between — drag to point them out to sea', radius: 6, height: 3, maxHeight: 12, fills: 0.6, aspect: 1.3, sea: true,
    shape: (c) => {
      const g = 0.5 + 0.5 * Math.cos((c.v * 2.4 + 0.22 * c.N.noise(c.x * 0.16, c.z * 0.16)) * Math.PI), sides = smoothstep(1, 0.86, Math.abs(c.v)), climb = smoothstep(0.98, -0.62, c.u) * smoothstep(-1, -0.72, c.u);
      const spur = lerp(smoothstep(0.24, 0.62, g), 1, smoothstep(-0.3, -0.62, c.u));
      return drowned(c, smax(c.h0, c.base + (c.H * Math.pow(climb, 0.8) + 0.8 * rock(c) * climb) * spur * sides, 0.15), 0.6);
    },
    ground: (c) => (c.rel > 0.12 ? reefTop(c) : c.r < 0.95 ? (c.n2 > 0.35 ? G.rubble : G.seabed) : null),
  },
  {
    id: 'reefwall', name: 'Drop-off', emoji: '🌌', hint: 'The sea floor falls away in a wall — drag to turn it', radius: 6, height: 6, maxHeight: 16, aspect: 1.7, digs: true, sea: true,
    shape: (c) => {
      const v = c.v + 0.16 * c.n + 0.1 * (c.ridge - 0.5), ends = 1 - smoothstep(0.7, 1, Math.abs(c.u)), rim = 0.12 * c.H * dome(Math.abs(v + 0.16) / 0.3);
      return c.h0 + (rim - c.H * smoothstep(-0.06, 0.2, v) * (1 - smoothstep(0.72, 1, c.v)) + 0.6 * rock(c) * dome(Math.abs(v) / 0.4)) * ends;
    },
    ground: (c) => (c.slope > 1.2 ? G.coralline : c.slope > 0.45 || (c.v < 0.05 && c.v > -0.4) ? reefTop(c) : c.rel < -0.5 ? (c.n1 > 0 ? G.ooze : G.seabed) : null),
  },
  {
    id: 'atoll', name: 'Atoll', emoji: '⭕', hint: 'A ring of reef round a lagoon, with islets on it', radius: 8, height: 5, maxHeight: 16, fills: 1, reach: 1.12, sea: true,
    shape: (c) => {
      const wet = c.wl > c.base + 0.5, top = wet ? Math.min(c.base + c.H, c.wl - 0.5) : c.base + c.H, turn = Math.atan2(c.v, c.u), pass = smoothstep(0.34, 0.14, Math.abs(turn - 0.9 + 0.2 * c.n));
      const ring = Math.exp(-Math.pow((c.r - 0.74 + 0.05 * c.n) / 0.115, 2)), inside = smoothstep(0.76, 0.62, c.r), out = Math.pow(smoothstep(1.12, 0.78, c.r), 0.8);
      const h = lerp(lerp(c.base, top, Math.max(out * 0.82, ring)), lerp(c.base, top, 0.52) + 0.1 * c.n, inside * (1 - ring)) - pass * ring * (top - c.base) * 0.42;
      // the wind side piles up sand and broken coral into islets
      const islet = wet && c.base + c.H > c.wl - 1.2 ? smoothstep(0.12, 0.5, c.N.fbm(Math.cos(turn) * 1.7 + 3, Math.sin(turn) * 1.7 + 8, 2) + 0.18) * dome(Math.abs(c.r - 0.72) / 0.17) * (1 - pass) : 0;
      return Math.max(c.h0, h + rock(c) * ring * (1 - islet)) + islet * (c.wl + 1.1 - top);
    },
    ground: (c) => (c.over > 0.08 ? cay(c) : c.r < 0.6 ? (c.n1 > 0.05 ? G.seagrass : G.seabed) : c.rel > 0.16 ? (c.r < 0.66 ? G.rubble : reefTop(c)) : null),
  },
  {
    id: 'sandbank', name: 'Sandbank', emoji: '🏖️', hint: 'A long bank of sand the currents have piled up', radius: 3.2, height: 0.9, maxHeight: 6, aspect: 2.4, sea: true,
    shape: (c) => {
      const lee = c.v < 0.12 ? smoothstep(-1, 0.12, c.v + 0.1 * c.n) : 1 - smoothstep(0.12, 0.62, c.v + 0.1 * c.n);
      return c.h0 + c.H * lee * Math.max(0, 1 - Math.pow(Math.abs(c.u), 2.4)) * (0.94 + 0.06 * Math.sin((c.v * 9 + c.n * 2) * Math.PI));
    },
    ground: (c) => (c.rel > 0.04 ? (c.over > 0.05 ? G.sand : G.seabed) : null),
  },
  {
    id: 'sandchannel', name: 'Sand channel', emoji: '〽️', hint: 'A winding channel with a floor of sand', radius: 2.6, height: 1.4, maxHeight: 8, aspect: 3.4, digs: true, sea: true,
    shape: (c) => {
      const v = Math.abs(c.v + 0.34 * Math.sin(c.u * 4.4) + 0.12 * c.n);
      return c.h0 - c.H * (1 - smoothstep(0.24, 0.6, v)) * (1 - smoothstep(0.78, 1, Math.abs(c.u)));
    },
    ground: (c) => (c.rel < -0.3 ? (c.n2 > 0.6 ? G.shells : G.seabed) : c.rel < -0.05 ? (c.slope > 0.9 ? G.coralline : G.rubble) : null),
  },
  {
    id: 'bluehole', name: 'Blue hole', emoji: '🔵', hint: 'A deep, round shaft in the reef', radius: 4, height: 7, maxHeight: 18, digs: true, sea: true,
    shape: (c) => c.h0 + c.H * 0.07 * dome(Math.abs(c.r - 0.7) / 0.24) * (0.8 + 0.4 * c.ridge) + 0.5 * rock(c) * dome(Math.abs(c.r - 0.68) / 0.26) - c.H * (1 - smoothstep(0.4, 0.62, c.r + 0.07 * c.n)) * (0.94 + 0.06 * c.ridge),
    ground: (c) => (c.slope > 1.1 ? G.coralline : c.r < 0.5 ? (c.n1 > 0 ? G.ooze : G.seabed) : c.r < 0.92 ? reefTop(c) : null),
  },
  {
    id: 'boulderreef', name: 'Boulder reef', emoji: '🪨', hint: 'Boulders for kelp to hold on to', radius: 4.5, height: 1.4, maxHeight: 6, sea: true,
    shape: (c) => {
      const k = Math.max(0.35, c.H / 1.4), m = wide(c, 0.72, 0.96, 0.14);
      return smax(c.h0, c.base + (0.4 * c.H * m + k * (boulders(c.x / k, c.z / k, 3.1, 31, 0.8) + 0.55 * boulders(c.x / k + 20, c.z / k, 1.6, 47, 0.7))) * m, 0.08);
    },
    ground: (c) => (c.r > 0.97 ? null : c.over > -0.3 ? tideRock(c) : c.slope > 1.25 || c.n1 > 0.42 ? G.coralline : c.slope > 0.3 || c.rel > 0.3 ? (c.n1 < -0.35 ? G.algae : G.kelpbed) : c.n2 > 0.2 ? G.shells : G.rubble),
  },
  {
    id: 'pinnacles', name: 'Pinnacles', emoji: '🗼', hint: 'A group of tall, narrow towers of rock', radius: 5, height: 6, maxHeight: 16, fills: 0.75, sea: true,
    shape: (c) => {
      let p = 0;
      const cell = Math.max(2, (c.r > 0 ? Math.hypot(c.x - c.cx, c.z - c.cz) / c.r : 5) * 0.5);
      around(c.x - c.cx, c.z - c.cz, cell, 11, (d, a, b, k) => { if (a < 0.8) p = Math.max(p, (0.42 + 0.58 * b) * (1 - smoothstep(0.24, 0.92, d / (cell * (0.24 + 0.17 * k)) + 0.12 * c.n))); });
      const m = wide(c, 0.72, 0.95, 0.08);
      return drowned(c, smax(c.h0, c.base + (c.H * p * (0.85 + 0.3 * c.ridge) + 0.18 * c.H * m * 0.4 + 0.5 * rock(c)) * m, 0.15), 0.8);
    },
    ground: (c) => (c.slope > 1.4 ? G.coralline : c.rel > 0.15 ? reefTop(c) : c.r < 0.9 ? G.rubble : null),
  },
  {
    id: 'seamount', name: 'Seamount', emoji: '🗻', hint: 'A drowned volcano with a flat top', radius: 7, height: 6, maxHeight: 18, fills: 0.75, sea: true,
    shape: (c) => {
      const p = Math.min(0.94, Math.pow(Math.max(0, 1 - c.r), 1.15) * (0.92 + 0.36 * c.ridge) * 1.32);
      return drowned(c, smax(c.h0, c.base + c.H * p + 0.5 * rock(c) * smoothstep(0, 0.4, p), 0.3), 0.9);
    },
    ground: (c) => (c.rel > 0.78 && c.slope < 0.9 ? reefTop(c) : c.slope > 1.1 ? G.coralline : c.rel > 0.3 ? (c.n1 > 0.15 ? G.coralline : G.vent) : c.rel > 0.06 ? (c.n2 > 0 ? G.vent : G.gravel) : null),
  },
  {
    id: 'trench', name: 'Trench', emoji: '🕳️', hint: 'A deep, narrow valley in the sea floor — drag to point it', radius: 4, height: 7, maxHeight: 18, aspect: 3.2, digs: true, sea: true,
    shape: (c) => {
      const v = Math.abs(c.v + 0.16 * Math.sin(c.u * 3.1) + 0.1 * c.n);
      return c.h0 - c.H * Math.pow(Math.max(0, 1 - v / 0.86), 1.25) * (1 - smoothstep(0.72, 1, Math.abs(c.u))) * (0.92 + 0.16 * c.ridge);
    },
    ground: (c) => (c.rel < -0.78 ? G.ooze : c.slope > 1.2 ? (c.n1 > 0.1 ? G.vent : G.cliff) : c.rel < -0.12 ? (c.n2 > 0.1 ? G.vent : G.gravel) : null),
  },
  {
    id: 'ventfield', name: 'Vent field', emoji: '🌋', hint: 'Lava, and mounds of ore where hot water rises — put a black smoker on one', radius: 5, height: 1.8, maxHeight: 6, sea: true,
    shape: (c) => {
      const m = wide(c, 0.7, 0.96, 0.16), k = Math.max(0.5, c.H / 1.8), crack = smoothstep(0.16, 0.03, Math.abs(c.v + 0.3 * c.N.noise(c.u * 1.4, c.cx) + 0.06 * c.n));
      let mound = 0;
      around(c.x - c.cx, c.z - c.cz, 4.4 * k, 23, (d, a, b) => { if (a < 0.7) mound = Math.max(mound, (0.6 + 0.4 * b) * Math.pow(dome(d / ((1.3 + 0.9 * b) * k)), 0.7)); });
      return smax(c.h0, c.base + m * (0.2 * c.H + c.H * mound + 0.35 * k * boulders(c.x, c.z, 1.6, 9, 0.95) - 0.6 * c.H * crack * (1 - mound)), 0.08);
    },
    ground: (c) => (c.r < 0.92 ? (c.rel < 0.1 && c.n1 > 0.2 ? G.ooze : G.vent) : null),
  },
  {
    id: 'tidepools', name: 'Tide pools', emoji: '🦀', hint: 'A shelf of rock at the level of the sea, with pools in it', radius: 5, height: 0.6, maxHeight: 2, water: true, sea: true,
    shape: (c) => {
      const m = wide(c, 0.72, 0.98, 0.12), pool = hollows(c.x, c.z, 3.2, 17, 0.85, c.N) * smoothstep(0.86, 0.7, c.r);
      return lerp(c.h0, c.wl + 0.1 + 0.32 * c.H * (0.6 + c.ridge) - (0.42 + 0.7 * c.H) * smoothstep(0, 0.6, pool), m);
    },
    ground: (c) => (c.r < 0.95 ? (c.slope > 1.5 && c.over > 0.3 ? G.cliff : tideRock(c)) : null),
  },
];

/* ============================== areas ============================== */
export type SeaKind = 'reef' | 'atoll' | 'kelpreef' | 'seagrass' | 'sandflats' | 'dropoff' | 'seamounts' | 'trenches' | 'vents' | 'tidepools';
export const SEA_AREAS: AreaKindDef[] = [
  { id: 'reef', name: 'Coral reef', emoji: '🪸', hint: 'Heads and platforms of coral with sand between them', style: 'reef', sea: true, relief: (s, deep) => clamp(s * 0.16, 1.2, Math.max(1.5, deep * 0.6)) },
  { id: 'atoll', name: 'Atoll', emoji: '⭕', hint: 'A ring of reef round a lagoon', style: 'reef', sea: true, relief: (_s, deep) => clamp(deep, 2, 14) },
  { id: 'kelpreef', name: 'Kelp reef', emoji: '🌿', hint: 'Ledges and boulders that kelp grows on', style: 'kelp', sea: true, relief: (s) => clamp(s * 0.1, 0.9, 3.5) },
  { id: 'seagrass', name: 'Seagrass', emoji: '🌱', hint: 'A meadow of seagrass with sandy hollows', style: 'lagoon', sea: true, relief: () => 0.45 },
  { id: 'sandflats', name: 'Sand flats', emoji: '🐚', hint: 'Banks and ripples of open sand', style: 'seafloor', sea: true, relief: () => 0.9 },
  { id: 'dropoff', name: 'Drop-off', emoji: '🌌', hint: 'The reef ends in a wall, toward the nearest edge', style: 'reef', sea: true, relief: (s) => clamp(s * 0.45, 4, 13) },
  { id: 'seamounts', name: 'Seamounts', emoji: '🗻', hint: 'Drowned volcanoes', style: 'deepsea', keep: true, sea: true, relief: (s, deep) => clamp(s * 0.4, 2, Math.max(3, deep * 0.8)) },
  { id: 'trenches', name: 'Trench', emoji: '🕳️', hint: 'A deep valley winding along the area', style: 'deepsea', keep: true, sea: true, relief: (s) => clamp(s * 0.35, 2.5, 11) },
  { id: 'vents', name: 'Vent field', emoji: '🌋', hint: 'Lava, cracks and mounds round hot springs', style: 'deepsea', sea: true, relief: (s) => clamp(s * 0.1, 1.2, 3) },
  { id: 'tidepools', name: 'Rocky shore', emoji: '🦀', hint: 'A shelf of rock with tide pools, at the level of the sea', style: 'rockyshore', water: true, sea: true, relief: () => 0.6 },
];

/** what an area's shape is made from: its height and ruggedness, the ground round it, the sea's level, how deep the area reaches in from its outline, and, 0 landward … 1 seaward, where a point lies in it */
export interface SeaArea { H: number; rough: number; base: number; wl: number; reach: number; wet: boolean; seed: number; N: Noise2D; seaward: (x: number, z: number) => number }
/** the height of an area's sea floor at a point `inside` metres from its outline, and how rocky it is; null: the area is built of stamps */
export function seaArea(kind: SeaKind, a: SeaArea): ((x: number, z: number, inside: number) => Spot) | null {
  const { N, H, base, wl, seed } = a, k = 0.5 + a.rough, top = a.wet ? Math.min(base + H, wl - 0.5) : base + H, breaks = a.wet && base + H > wl - 1.2, under = (h: number, least = 0.45) => (a.wet ? smin(h, wl - least, 0.3) : h);
  switch (kind) {
    case 'reef': return (x, z, inside) => {
      // reef where the noise is high, more of it the more rugged the area; coral heads on the sand between
      const n = N.fbm(x * 0.075 + 3, z * 0.075, 3) + 0.34 * N.noise(x * 0.2 + 9, z * 0.2) + 0.3 * (a.rough - 0.4), body = smoothstep(-0.04, 0.2, n) * smoothstep(0, 1.6, inside);
      const kn = knolls(x, z, 5.4, seed + 1, 0.45 + 0.3 * a.rough, N) * (1 - body) * smoothstep(0.3, 2, inside), hard = Math.max(body, smoothstep(0.03, 0.14, kn));
      return { h: under(base + 0.14 * N.fbm(x * 0.1, z * 0.1, 2) + H * (body * (0.5 + 0.55 * N.ridged(x * 0.1 + 1, z * 0.1, 3)) + 0.75 * kn) + hard * coralRock(N, x, z) * k), hard };
    };
    case 'atoll': return (x, z, inside) => {
      const q = inside / a.reach + 0.07 * N.fbm(x * 0.12, z * 0.12, 2), ring = Math.exp(-Math.pow((q - 0.27) / 0.12, 2)), basin = smoothstep(0.32, 0.5, q);
      const h = lerp(lerp(base, top, Math.max(ring, 0.8 * smoothstep(0, 0.27, q) * (1 - basin))), lerp(base, top, 0.5) + 0.2 * N.fbm(x * 0.12, z * 0.12, 2), basin * (1 - ring)), kn = knolls(x, z, 6.5, seed + 1, 0.4, N) * basin;
      const islet = breaks ? smoothstep(0.16, 0.5, N.fbm(x * 0.09 + 4, z * 0.09, 2) + 0.12) * ring * ring : 0, hard = Math.max(ring * (1 - islet) + 0.7 * (1 - basin) * smoothstep(0.05, 0.2, q), smoothstep(0.03, 0.14, kn));
      return { h: h + kn * H * 0.4 + hard * coralRock(N, x, z) * k * (1 - islet) + islet * Math.max(0, wl + 0.8 - h), hard: Math.min(1, hard * (1 - islet)) };
    };
    case 'kelpreef': return (x, z, inside) => {
      const m = smoothstep(0, 1.8, inside), r = N.ridged(x * 0.09 + 2, z * 0.09, 4), stones = (boulders(x, z, 3.4, seed + 1, 0.7) + 0.5 * boulders(x + 40, z, 1.7, seed + 9, 0.6)) * (0.6 + 0.6 * a.rough), gap = smoothstep(0.1, -0.2, N.fbm(x * 0.09 + 7, z * 0.09, 2) + 0.42 * a.rough - 0.05);
      const hard = 1 - gap;
      return { h: under(base + m * (hard * (lerp(ledges(H * r, Math.max(0.5, H * 0.3)), H * r, 0.35) + 0.2 * N.fbm(x * 0.5, z * 0.5, 2)) + stones * (0.3 + 0.7 * hard)), 0.7), hard: Math.max(hard, smoothstep(0.12, 0.3, stones)) * m };
    };
    case 'seagrass': return (x, z) => {
      const blown = hollows(x, z, 7, seed + 2, 0.35 + 0.4 * a.rough, N, 0);
      return { h: under(base + H * (0.55 * N.fbm(x * 0.08, z * 0.08, 2) - 0.9 * smoothstep(0, 0.55, blown)) + 0.1), hard: 0 };
    };
    case 'sandflats': return (x, z) => {
      const bank = Math.pow(0.5 + 0.5 * Math.sin(x * 0.74 + 3.4 * N.fbm(x * 0.05, z * 0.05, 2) + z * 0.24 + seed), 1.7);
      return { h: under(base + H * (0.9 * bank * (0.6 + 0.4 * N.noise(x * 0.08, z * 0.08)) - 0.25) + 0.05 * k * N.fbm(x * 0.5, z * 0.5, 2)), hard: 0 };
    };
    case 'dropoff': return (x, z) => {
      const s = (a.seaward(x, z) - 0.46) * a.reach * 2 + (0.6 + a.rough) * (1.7 * N.fbm(x * 0.09, z * 0.09, 3) - 0.9 * (N.ridged(x * 0.17, z * 0.17, 2) - 0.4)), run = Math.max(2, H * 0.42), fall = smoothstep(-0.3 * run, 0.7 * run, s);
      const hard = smoothstep(-6 - run, -3 - run, s + 1.5 * N.noise(x * 0.16, z * 0.16)) * (1 - smoothstep(run * 1.2, run * 2, s));
      return { h: under(base + 0.1 * H * dome(Math.abs(s + 0.4 * run) / run) - H * 0.94 * Math.pow(fall, 0.85) - 0.06 * H * smoothstep(run, run * 5, s) + hard * coralRock(N, x, z) * k), hard };
    };
    case 'tidepools': return (x, z, inside) => {
      const m = smoothstep(0, 2, inside), pool = hollows(x, z, 3.4, seed + 1, 0.8, N) * smoothstep(1.2, 2.4, inside), r = N.ridged(x * 0.45, z * 0.45, 3);
      return { h: wl + 0.08 + H * (0.25 + 0.5 * r * k + 0.35 * N.fbm(x * 0.12, z * 0.12, 2)) - (0.42 + 0.6 * H) * smoothstep(0, 0.6, pool), hard: m };
    };
    default: return null;
  }
}
