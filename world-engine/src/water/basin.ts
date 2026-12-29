import { clamp } from '../core/util.ts';
import { sampleGrid, type HeightGrid } from '../land/HeightProbe.ts';
import { NO_WATER, type Terrain } from '../land/Terrain.ts';
import type { Heights } from './Bed.ts';
import type { River } from './flow.ts';

/** A piece of land that holds water, as the water needs to know it. */
export interface Basin {
  /** where it lies: x0, z0, width and depth (m) */
  rect: [number, number, number, number];
  /** its heights, on a grid whose points lie on its edges */
  ground: Heights;
  /** the level its water stands at (most of it, where there are several) */
  level: number;
  /** where it stands at more than one: the level over every point of that grid (NO_WATER where there is none) */
  levels: Float32Array | null;
  /** how the water runs over every point (x and z in m/s), where it stands at many levels */
  flow: Float32Array | null;
  /** the course of a river that crosses water standing at one level */
  river: River | null;
}

/** the water of a land (null: it holds none) */
export function landBasin(t: Terrain): Basin | null {
  if (!t.hasWater || (!t.levels && t.minHeight() >= t.waterLevel!)) return null;
  return { rect: [-t.width / 2, -t.depth / 2, t.width, t.depth], ground: { data: t.heights, nx: t.nx, nz: t.nz }, level: t.waterLevel ?? 0, levels: t.levels, flow: t.flow, river: t.river };
}

/** the water of a habitat that is one model, from the heights of the model and those of the water in it */
export function modelBasin(ground: HeightGrid, water: HeightGrid): Basin | null {
  // (what sticks out a little over the edge of the water does not make it any wider)
  const r = water.width > ground.width * 0.9 && water.depth > ground.depth * 0.9 ? water : ground, cell = 0.12;
  const nx = clamp(Math.round(r.width / cell) + 1, 3, 400), nz = clamp(Math.round(r.depth / cell) + 1, 3, 400), n = nx * nz;
  const data = new Float32Array(n), levels = new Float32Array(n).fill(NO_WATER), count = new Map<number, number>(), ex = (1.5 * r.width) / r.res, ez = (1.5 * r.depth) / r.res;
  let dry = 1e4;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = clamp(r.minX + (i / (nx - 1)) * r.width, r.minX + ex, r.minX + r.width - ex), z = clamp(r.minZ + (j / (nz - 1)) * r.depth, r.minZ + ez, r.minZ + r.depth - ez);
    const g = data[k] = sampleGrid(ground, x, z) ?? -3, w = sampleGrid(water, x, z);
    if (w !== null && w > g) { levels[k] = w; const q = Math.round(w * 20); count.set(q, (count.get(q) ?? 0) + 1); } else dry = Math.min(dry, g);
  }
  if (!count.size) return null;
  const most = [...count].sort((a, b) => b[1] - a[1])[0], level = most[0] / 20;
  // one sheet of water, unless some of it stands higher or there is dry ground below it
  const one = most[1] > n * 0.02 && [...count].every(([q, c]) => Math.abs(q - most[0]) < 2 || c < n * 0.002) && dry > level - 0.05;
  return { rect: [r.minX, r.minZ, r.width, r.depth], ground: { data, nx, nz }, level, levels: one ? null : levels, flow: null, river: null };
}
