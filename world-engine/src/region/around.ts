import { clamp } from '../core/math.ts';
import { b64ToBytes, bytesToB64, packLevels, unpackLevels, type TerrainDoc, type WayDoc } from '../core/types.ts';
import type { Standing } from '../land/seat.ts';
import { openLand } from './map.ts';
import type { AreaMark, Region, RegionPlan } from './types.ts';

const NONE = -1000;

/**
 * The plan with a building plot under what an app's scene holds already: level, dry ground round all of it, which rivers,
 * roads and houses keep off, and which a lane leads to. Things that lie further apart than a third of the land's width
 * stand on it as it comes.
 */
export function planAround(plan: RegionPlan, around: Standing[]): RegionPlan {
  if (!around.length) return plan;
  const side = (at: (s: Standing) => number): [number, number] => [Math.min(...around.map((s) => at(s) - s.r)), Math.max(...around.map((s) => at(s) + s.r))], [x0, x1] = side((s) => s.x), [z0, z1] = side((s) => s.z);
  // (the level square of a plot is 1.6 times its radius wide)
  const r = clamp(Math.max(x1 - x0, z1 - z0) / 1.6 + 2, 8, Math.min(plan.width, plan.depth) * 0.22);
  const plot: AreaMark = { kind: 'plot', x: clamp((x0 + x1) / 2, r - plan.width / 2, plan.width / 2 - r), z: clamp((z0 + z1) / 2, r - plan.depth / 2, plan.depth / 2 - r), r };
  return { ...plan, marks: [...plan.marks, plot] };
}

/** The region lifted or sunk as a whole, its waters too, so that what keeps its own height (`Standing.y`) stands on the ground. */
export function regionUnder(region: Region, around: Standing[]): Region {
  const fixed = around.filter((s) => s.y !== undefined);
  if (!fixed.length) return region;
  const { g, h } = openLand(region.terrain), by = Math.round((fixed.reduce((sum, s) => sum + s.y! - g.at(h, s.x, s.z), 0) / fixed.length) * 100) / 100;
  if (!by) return region;
  return {
    ...region, terrain: lifted(region.terrain, by),
    items: region.items.map((i) => (i.y === undefined ? i : { ...i, y: i.y + by })),
    ways: region.ways.map((w) => ({ ...w, path: w.path.map(([x, z, y]): WayDoc['path'][number] => (y === undefined ? [x, z] : [x, z, y + by])) })),
    roads: region.roads.map((r) => ({ ...r, path: r.path.map(([x, z, y]): [number, number, number] => [x, z, y + by]), bridges: r.bridges.map((b) => ({ ...b, y: b.y + by })) })),
  };
}

function lifted(t: TerrainDoc, by: number): TerrainDoc {
  const q = new Int16Array(b64ToBytes(t.heights).buffer), cm = Math.round(by * 100), levels = t.levels ? unpackLevels(t.levels, t.nx * t.nz, NONE) : null;
  for (let k = 0; k < q.length; k++) q[k] = clamp(q[k] + cm, -32760, 32760);
  if (levels) for (let k = 0; k < levels.length; k++) if (levels[k] > NONE) levels[k] += by;
  return { ...t, heights: bytesToB64(new Uint8Array(q.buffer)), waterLevel: t.waterLevel === null ? null : t.waterLevel + by, ...(levels ? { levels: packLevels(levels, NONE) } : {}) };
}
