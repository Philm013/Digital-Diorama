import { clamp, lerp, smoothstep } from '../core/math.ts';
import { applyPaint } from './terrainGen.ts';
import type { Terrain } from './Terrain.ts';

/**
 * Something that stands on the ground: its middle, and how much room it takes (m). `y`: the height its foot is at, when it
 * stays there whatever the ground does. Those with the same number `one` stand on one level, as the two ends of a bridge
 * do; `over`: what leads from one of them to the other, over water or lower ground (assets/footprint.ts, `endsOf`).
 */
export interface Standing { x: number; z: number; r: number; y?: number; one?: number; over?: boolean }

/** how far over the water the ground under things lies at least, and how deep down the legs of a bridge reach (m) */
const DRY = 0.25, LEGS = 2.2;
/** the ground that a thing touches: its middle, half way out and just past its rim */
const UNDER: [number, number][] = [[0, 0], ...[0.55, 1].flatMap((k) => Array.from({ length: 8 }, (_, i): [number, number] => [k * Math.cos((i * Math.PI) / 4), k * Math.sin((i * Math.PI) / 4)]))];

/** the ground under a thing, were it `ax`, `az` further on: how high it lies on the whole and how uneven it is, how much of it is wet, and how high it has to be to stay dry */
function under(t: Terrain, { x, z, r }: Standing, ax = 0, az = 0) {
  let sum = 0, lo = Infinity, hi = -Infinity, wet = 0, dry = -Infinity;
  for (const [u, v] of UNDER) {
    const px = x + ax + u * (r + 0.4), pz = z + az + v * (r + 0.4), h = t.heightAt(px, pz), wl = t.levelAt(px, pz);
    sum += h; lo = Math.min(lo, h); hi = Math.max(hi, h);
    if (wl !== null && h < wl + DRY) { wet++; dry = Math.max(dry, wl + DRY); }
  }
  return { mean: sum / UNDER.length, lo, hi, wet: wet / UNDER.length, dry };
}

/**
 * Where on a land things fit best that are to stand round its middle: on dry ground (on the bed of the sea anywhere), as
 * level as there is (those with a height of their own on ground that lies as they do), a bridge over water, and not far
 * off. The point of the land that should lie in the middle of its box, or null when the right one lies there already.
 */
export function spotFor(t: Terrain, around: Standing[], sea = false): [number, number] | null {
  if (!around.length) return null;
  if (around.length > 40) around = [...around].sort((a, b) => b.r - a.r).slice(0, 40);
  const cost = (ax: number, az: number) => {
    let wet = 0, rough = 0, lo = Infinity, hi = -Infinity, spans = 0, dry = 0;
    const ends = new Map<number, number>();
    for (const s of around) {
      const u = under(t, s, ax, az);
      if (s.over) { spans++; dry += 1 - u.wet; continue; }
      wet += u.wet; rough += u.hi - u.lo;
      if (s.one !== undefined) { rough += Math.abs(u.mean - (ends.get(s.one) ?? u.mean)); ends.set(s.one, u.mean); }
      if (s.y !== undefined) { lo = Math.min(lo, u.lo - s.y); hi = Math.max(hi, u.hi - s.y); }
    }
    return (!sea && wet ? 5 + (6 * wet) / around.length : 0) + Math.max(rough / around.length, hi - lo) + (spans ? (2 * dry) / spans : 0) + 0.04 * Math.hypot(ax, az);
  };
  const here = cost(0, 0), step = Math.max(0.5, Math.min(t.width, t.depth) / 28);
  if (here < 0.7) return null;
  let best: [number, number] | null = null, least = here - 0.4;
  for (let az = -t.depth * 0.32; az <= t.depth * 0.32; az += step) for (let ax = -t.width * 0.32; ax <= t.width * 0.32; ax += step) {
    const c = cost(ax, az);
    if (c < least) { least = c; best = [ax, az]; }
  }
  return best;
}

/**
 * Lays a land under things: levelled where each of them stands, with soft edges and clear of the water, and lifted or
 * sunk as a whole so that those with a height of their own stand on it at that height; the ground of what is close to
 * one of those is level with it. Where none has a height, the land's middle comes to lie at 0, unless that is under water.
 */
export function seat(t: Terrain, around: Standing[], sea = false) {
  const { heights: H, nx } = t, grounds = around.map((s) => under(t, s)), fixed = around.flatMap((s, i) => (s.y === undefined ? [] : [{ y: s.y, ...grounds[i] }]));
  let by = 0;
  if (fixed.length) {
    by = fixed.reduce((sum, f) => sum + f.mean - f.y, 0) / fixed.length;
    if (!sea) for (const f of fixed) by = Math.max(by, f.dry - f.y);
  }
  /** the height of the ground under what stands on one level: as it lies there on the whole, out of the water */
  const levelOf = (parts: number[]) => {
    const own = Math.max(parts.reduce((sum, n) => sum + grounds[n].mean, 0) / parts.length, ...(sea ? [] : parts.map((n) => grounds[n].dry)));
    let gap = Infinity, beside = own;
    for (const n of parts) for (const s of around) {
      const d = s.y === undefined ? Infinity : Math.hypot(s.x - around[n].x, s.z - around[n].z) - s.r - around[n].r;
      if (d < gap) { gap = d; beside = s.y! + by; }
    }
    return lerp(own, beside, smoothstep(4, 0.5, gap));
  };
  const levels = around.map(({ y, one, over }, n) => {
    if (y !== undefined) return y + by;
    const level = levelOf(one === undefined ? [n] : around.flatMap((s, k) => (s.one === one && !s.over ? [k] : []))), g = grounds[n];
    if (!over) return level;
    // (a stream under a bridge keeps its bed, and so does a hollow that its legs reach the bottom of)
    return g.wet || (g.hi < level && g.lo > level - LEGS) ? null : clamp(g.mean, level - LEGS, level - 0.2);
  });
  // (what has a height of its own has the last word)
  for (const own of [false, true]) {
    const most = new Float32Array(H.length), sum = new Float32Array(H.length), level = new Float32Array(H.length);
    around.forEach(({ x, z, r, y }, n) => {
      const g = grounds[n], to = levels[n];
      if ((y !== undefined) !== own || to === null) return;
      const soft = 1.2 + 0.6 * Math.min(r, 8) + 0.8 * Math.min(Math.max(g.hi - to, to - g.lo), 6), out = r + soft, c = t.rectFor(x - out, z - out, x + out, z + out);
      for (let j = c.j0; j <= c.j1; j++) for (let i = c.i0; i <= c.i1; i++) {
        const q = j * nx + i, k = smoothstep(soft, 0.3, Math.hypot(t.xOf(i) - x, t.zOf(j) - z) - r), w = k ** 4;
        most[q] = Math.max(most[q], k); sum[q] += w; level[q] += w * to;
      }
    });
    for (let q = 0; q < H.length; q++) if (sum[q] > 0) H[q] = lerp(H[q], level[q] / sum[q], most[q]);
  }
  if (around.length) applyPaint(t, t.gen?.recipe.paint ?? 'meadow', t.seed);
  if (!fixed.length) { const wl = t.levelAt(0, 0), mid = t.heightAt(0, 0); by = !sea && wl !== null && mid < wl ? 0 : mid; }
  if (by) {
    for (let q = 0; q < H.length; q++) H[q] -= by;
    if (t.waterLevel === null) t.stood -= by; else t.setWaterLevel(t.waterLevel - by, false);
    if (t.gen) t.gen = { ...t.gen, lift: (t.gen.lift ?? 0) - by };
  }
  t.paintChanged();
}

/** a box that has room for things round its middle, and some land beyond them: the size asked for, or larger */
export function roomFor(around: Standing[], size: { width: number; depth: number }, most: { width: number; depth: number }) {
  const wide = (axis: 'x' | 'z') => around.reduce((w, s) => Math.max(w, 2 * (Math.abs(s[axis]) + s.r * 1.15)), 0);
  return { width: clamp(Math.ceil(wide('x') / 2 + 3) * 2, size.width, most.width), depth: clamp(Math.ceil(wide('z') / 2 + 3) * 2, size.depth, most.depth) };
}
