import { Noise2D, clamp, lerp, smoothstep } from '../core/math.ts';
import { GROUND_INDEX } from '../land/groundTypes.ts';
import { Grid, blur, distances } from './grid.ts';
import type { Waters } from './drainage.ts';
import type { Band, Community, Place } from './places.ts';
import type { AreaMark, RegionPlan } from './types.ts';

/** what the ground is like all over a region, on a coarser grid than its land */
export interface Survey {
  g: Grid;
  /** 0 the lowest land … 1 the highest */
  alt: Float32Array;
  /** 0 dry … 1 waterlogged (over 1: under water) */
  wet: Float32Array;
  steep: Float32Array;
  /** metres to the sea; in it, and so below 0, metres to the shore */
  sea: Float32Array;
  /** 0 open … 1 deep in the woods */
  wood: Float32Array;
  /** −1 in the shade … 1 facing the sun */
  sun: Float32Array;
  /** the community that grows at each vertex (its place in `list`; 255 under fresh water) */
  zone: Uint8Array;
  list: Community[];
}

const fits = (v: number, b?: Band) => (!b ? 1 : v < b[0] || v > b[3] ? 0 : v < b[1] ? (v - b[0]) / (b[1] - b[0]) : v > b[2] ? (b[3] - v) / (b[3] - b[2]) : 1);

/** the lowest height within `r` cells of each vertex (two passes along the axes) */
function lowest(h: Float32Array, nx: number, nz: number, r: number) {
  const a = new Float32Array(h.length), b = new Float32Array(h.length);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let m = Infinity; for (let q = Math.max(0, i - r); q <= Math.min(nx - 1, i + r); q++) m = Math.min(m, h[j * nx + q]); a[j * nx + i] = m; }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let m = Infinity; for (let q = Math.max(0, j - r); q <= Math.min(nz - 1, j + r); q++) m = Math.min(m, a[q * nx + i]); b[j * nx + i] = m; }
  return b;
}

/** Reads the land the way a plant would: how high, how wet, how steep, how sunny; then finds what grows where. */
export function surveyLand(plan: RegionPlan, place: Place, fine: Grid, h: Float32Array, waters: Waters, low: number, high: number): Survey {
  const g = Grid.over(plan.width, plan.depth, Math.min(320, Math.round((fine.nx - 1) / 2) * (plan.width >= plan.depth ? 1 : plan.depth / plan.width))), { n, nx, nz, cell } = g, S = Math.min(plan.width, plan.depth);
  const N = new Noise2D(plan.seed * 29 + 1), land = new Float32Array(n), alt = new Float32Array(n), wet = new Float32Array(n), steep = new Float32Array(n), sea = new Float32Array(n), wood = new Float32Array(n), sun = new Float32Array(n), zone = new Uint8Array(n), salt = new Uint8Array(n);
  for (let k = 0; k < n; k++) land[k] = fine.at(h, g.x(k), g.z(k));
  const wide = blur(land, nx, nz, Math.max(1, Math.round(9 / cell)), 2), floor = lowest(land, nx, nz, Math.max(1, Math.round(12 / cell))), even = blur(land, nx, nz, 1, 2);
  // woods in patches, as large as woods are; the share of the land they take is the plan's
  const patch = new Float32Array(n), r = clamp(S * 0.22, 40, 105);
  for (let k = 0; k < n; k++) {
    const x = g.x(k), z = g.z(k), wx = x + 11 * N.fbm(x / 26 + 3, z / 26, 2), wz = z + 11 * N.fbm(x / 26, z / 26 + 3, 2);
    // (farmers clear the flat ground first: woods are left on the slopes and the heights)
    patch[k] = N.fbm(wx / r, wz / r, 2) + 0.12 * N.fbm(x / 13 + 7, z / 13, 2) + (plan.farming > 0 ? 0.9 * plan.farming * (clamp((land[k] - low) / Math.max(0.5, high - low), 0, 1) - 0.35) : 0);
  }
  const sorted = patch.filter((_, k) => waters.deep[fine.near(g.x(k), g.z(k))] < 0.05).sort(), cut = plan.woods <= 0.01 || !sorted.length ? Infinity : plan.woods >= 0.99 ? -Infinity : sorted[Math.floor((1 - plan.woods) * (sorted.length - 1))];
  const marks = plan.marks.filter((m): m is AreaMark => m.kind === 'wood' || m.kind === 'clearing');
  for (let k = 0; k < n; k++) {
    const x = g.x(k), z = g.z(k), i = k % nx, j = (k / nx) | 0, f = fine.near(x, z);
    alt[k] = clamp((land[k] - low) / Math.max(0.5, high - low), 0, 1);
    steep[k] = g.slope(even, x, z, cell);
    const rise = land[k] - floor[k], dip = clamp((wide[k] - land[k]) / 1.6, -1, 1);
    wet[k] = waters.deep[f] > 0.05 ? 1.2 : clamp(Math.exp(-waters.toFresh[f] / 15) * Math.exp(-rise / 2.4) * 1.05 + 0.2 * dip + 0.12 * place.rain - 0.25 * steep[k] + 0.06 * N.fbm(x / 22, z / 22, 2), 0, 1);
    sea[k] = waters.toSea ? waters.toSea[f] : 1e5;
    salt[k] = sea[k] === 0 && waters.deep[f] > 0.25 ? 1 : 0;
    const e = even[j * nx + Math.min(nx - 1, i + 1)] - even[j * nx + Math.max(0, i - 1)], s = even[Math.min(nz - 1, j + 1) * nx + i] - even[Math.max(0, j - 1) * nx + i];
    // the sun stands to the front and left of the scene
    sun[k] = clamp((-s * 0.8 + e * 0.6) / (2 * cell) / 0.5, -1, 1);
    let w = cut === Infinity ? 0 : cut === -Infinity ? 1 : smoothstep(-0.09, 0.09, patch[k] - cut);
    for (const m of marks) { const d = Math.hypot(x - m.x, z - m.z) / m.r + 0.18 * N.noise(x / 11, z / 11); if (d < 1.25) w = lerp(m.kind === 'wood' ? 1 : 0, w, smoothstep(0.85, 1.25, d)); }
    // (the salt wind keeps the heights over the sea bare; trees find shelter in the valleys)
    if (place.windy) w *= Math.max(smoothstep(0.3, 0.55, wet[k]), smoothstep(0.45, 1.1, sea[k] / place.windy + 0.25 * N.fbm(x / 21, z / 21, 2)));
    wood[k] = w;
  }
  // the sea has communities of its own, by its depth and the way to the shore
  const wetOnes = salt.some((v) => v === 1) && place.seas ? place.seas : [], list = [...place.communities, ...wetOnes], off = list.map((_, q) => q * 17.3 + 2.1);
  if (wetOnes.length) { const out = distances((k) => !salt[k], nx, nz); for (let k = 0; k < n; k++) if (salt[k]) sea[k] = -out[k] * cell; }
  const choose = (k: number, from: number, to: number, deep: number) => {
    const x = g.x(k), z = g.z(k);
    let best = -1, at = 0;
    for (let q = from; q < to; q++) {
      const c = list[q], v = (c.w ?? 1) * (0.05 + fits(alt[k], c.alt)) * (0.05 + fits(wet[k], c.wet)) * (0.05 + fits(steep[k], c.steep)) * (0.02 + fits(sea[k], c.sea)) * (0.05 + fits(wood[k], c.wood)) * (0.05 + fits(sun[k], c.sun)) * (0.05 + fits(deep, c.deep)) * (1 + 0.2 * N.fbm(x / 34 + off[q], z / 34 - off[q], 2));
      if (v > best) { best = v; at = q; }
    }
    return at;
  };
  const shore = place.communities.length, floorOf = new Uint8Array(n).fill(255);
  for (let k = 0; k < n; k++) {
    const deep = waters.deep[fine.near(g.x(k), g.z(k))];
    if (salt[k] && wetOnes.length) floorOf[k] = choose(k, shore, list.length, deep);
    zone[k] = wet[k] > 1 && deep > 0.4 ? 255 : choose(k, 0, shore, 0);
  }
  for (const layer of wetOnes.length ? [zone, floorOf] : [zone]) { for (let t = 0; t < 2; t++) tidy(layer, nx, nz); absorb(layer, nx, 90 / (cell * cell)); }
  for (let k = 0; k < n; k++) if (floorOf[k] !== 255) zone[k] = floorOf[k];
  return { g, alt, wet, steep, sea, wood, sun, zone, list };
}

/** gives each vertex the community that most of its neighbours have, so that none is a speck in another */
function tidy(zone: Uint8Array, nx: number, nz: number) {
  const was = zone.slice(), votes = new Uint8Array(256);
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i;
    if (was[k] === 255) continue;
    let best = was[k], most = 0;
    votes.fill(0, 0, 32);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const v = was[k + b * nx + a]; if (v === 255) continue; votes[v]++; if (votes[v] > most || (votes[v] === most && v === was[k])) { most = votes[v]; best = v; } }
    zone[k] = best;
  }
}

/** gives patches of fewer than `least` vertices to the community around them */
function absorb(zone: Uint8Array, nx: number, least: number) {
  const seen = new Uint8Array(zone.length);
  for (let s = 0; s < zone.length; s++) {
    if (seen[s] || zone[s] === 255) continue;
    const list = [s], own = zone[s], round = new Map<number, number>();
    seen[s] = 1;
    for (let q = 0; q < list.length; q++) {
      const k = list[q], x = k % nx;
      for (const m of [x > 0 ? k - 1 : -1, x < nx - 1 ? k + 1 : -1, k - nx, k + nx]) {
        if (m < 0 || m >= zone.length || zone[m] === 255) continue;
        if (zone[m] !== own) round.set(zone[m], (round.get(zone[m]) ?? 0) + 1); else if (!seen[m]) { seen[m] = 1; list.push(m); }
      }
    }
    if (list.length >= least || !round.size) continue;
    const to = [...round].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    for (const k of list) zone[k] = to;
  }
}

/** which kind of ground lies at every vertex of the land */
export function paintLand(plan: RegionPlan, place: Place, g: Grid, h: Float32Array, waters: Waters, s: Survey): Uint8Array {
  const N = new Noise2D(plan.seed * 37 + 5), paint = new Uint8Array(g.n), G = GROUND_INDEX, { cell } = g, W = g.width / 2, D = g.depth / 2;
  const mixes = s.list.map((c) => { const all = c.ground.reduce((a, [, n]) => a + n, 0); let at = 0; return c.ground.map(([id, n]): [number, number] => { at += n / all; return [G[id] ?? 0, at]; }); });
  const rock = G[place.rock] ?? G.rock, scree = G[place.scree] ?? G.scree, bank = G[place.bank] ?? G.mud, bed = G[place.bed] ?? G.gravel, beach = G[place.beach ?? 'sand'];
  const canyon = plan.land === 'canyon', hard = place.rock === 'soil' || place.rock === 'mud';
  /** the kind of ground a community has at a point: each in patches as large as its share */
  const pick = (zone: number, x: number, z: number, a: number) => { const mix = mixes[zone], u = clamp(0.5 + 0.56 * N.fbm(x / 15 + zone * 13, z / 15, 2) + 0.3 * a, 0, 0.9999); for (const [id, to] of mix) if (u < to) return id; return mix[mix.length - 1][0]; };
  for (let k = 0; k < g.n; k++) {
    const x = g.x(k), z = g.z(k), deep = waters.deep[k], a = N.noise(x / 2.6, z / 2.6), b = N.fbm(x / 11 + 3, z / 11, 3);
    const step = g.slope(h, x, z, Math.max(cell, 0.9)), sea = waters.toSea ? waters.toSea[k] : 1e5;
    if (deep > 0.02) {
      // beds: what the current leaves behind, finer where the water is still
      const salt = waters.toSea && waters.toSea[k] < cell * 0.7, lives = salt && deep > 0.3 ? s.zone[s.g.near(clamp(x + 1.6 * b + 0.8 * a, -W, W), clamp(z + 1.6 * N.fbm(x / 11, z / 11 + 9, 3) - 0.8 * a, -D, D))] : 255;
      if (lives !== 255 && s.list[lives].deep && step < 0.9) { paint[k] = pick(lives, x, z, a); continue; }
      paint[k] = salt ? (step > 0.5 ? rock : deep < 3 + a ? beach : G.sand) : deep > 1.6 + 0.4 * a ? (bed === G.sand ? G.sand : G.mud) : a > 0.32 ? bank : bed;
      continue;
    }
    // a warped look at the community map: edges between two kinds of vegetation are never straight
    const wx = clamp(x + 3.2 * b + 1.2 * a, -W, W), wz = clamp(z + 3.2 * N.fbm(x / 11, z / 11 + 9, 3) - 1.2 * a, -D, D), at = s.g.near(wx, wz), zone = s.zone[at] === 255 ? s.zone[s.g.near(x, z)] : s.zone[at];
    let p = G.grass;
    if (zone !== 255 && !s.list[zone].deep) p = pick(zone, x, z, a);
    // the water's edge
    const near = waters.toFresh[k];
    if (sea < 26 && deep > -1.5 - 0.5 * b && step < 0.34 && beach !== undefined) p = beach;
    else if (near < 0.75 + 1.1 * a + (step < 0.12 ? 0.4 : 0) && deep > -1) p = bank;
    // rock where it is too steep for soil, loose stones at its foot
    const cliff = step + 0.16 * a + 0.1 * b;
    if (canyon && cliff > 0.62) p = a > 0.34 ? G.redsand : rock;
    else if (cliff > (hard ? 1.15 : 0.86)) p = rock === G.cliff && a > 0.18 ? G.rock : rock;
    else if (cliff > (hard ? 0.9 : 0.68)) p = a > 0.12 ? (rock === G.cliff ? G.rock : rock) : scree;
    // snow lies on the high ground, longest in the shade, and slides off the cliffs
    if (place.snow !== undefined) {
      const up = s.g.at(s.alt, x, z) + 0.05 * b + 0.02 * a - 0.05 * s.g.at(s.sun, x, z);
      if (up > place.snow && cliff < 1.02) p = G.snow; else if (up > place.snow - 0.05 && cliff < 0.7 && a > 0.1) p = G.snow;
    }
    paint[k] = p;
  }
  return paint;
}
