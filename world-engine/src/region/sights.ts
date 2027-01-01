import { clamp, rng } from '../core/math.ts';
import { boxOf } from '../assets/sizes.ts';
import { Parts, type Grid } from './grid.ts';
import type { Waters } from './drainage.ts';
import type { Place, Sight } from './places.ts';
import { FREE, pickOne, type Settled } from './settle.ts';
import type { RegionItem, RegionPlan } from './types.ts';
import type { Survey } from './zones.ts';

/**
 * Gives the parts of a land where nobody lives something to come upon: an old tree, a standing stone, a well, a bench
 * with a view. It goes where there is least to see, and each thing stands where one would look for it. What is found here
 * keeps its ground free of plants (`people.sights`).
 */
export function laySights(plan: RegionPlan, place: Place, g: Grid, h: Float32Array, waters: Waters, s: Survey, people: Settled) {
  const R = rng(plan.seed * 83 + 11), S = Math.min(plan.width, plan.depth), parts = new Parts(plan), { deep } = waters, ways = people.roads.flatMap((r) => r.path.map(([x, z]) => [x, z, r.width / 2] as const));
  // (what people put up is only there where there are people)
  const list = place.sights.filter(([id]) => (plan.people > 0 || !/^(thing|human|furniture|weather)\//.test(id)));
  for (const i of people.items) parts.add(i.x, i.z, i.role === 'yard' ? 0.3 : 1);
  const at = (f: ArrayLike<number>, x: number, z: number) => s.g.at(f, x, z), level = (x: number, z: number, r: number) => { let v = 0; for (let a = 0; a < 8; a++) v += g.at(h, clamp(x + Math.cos(a * 0.785) * r, -plan.width / 2, plan.width / 2), clamp(z + Math.sin(a * 0.785) * r, -plan.depth / 2, plan.depth / 2)); return v / 8; };
  /** how well a point suits a kind of sight (below 0: not at all), and which way the thing looks there */
  const suits = ([id, where]: Sight, x: number, z: number): { v: number; turn: number } | null => {
    const k = g.near(x, z), box = boxOf(id) ?? [-1, 0, -1, 1, 1, 1], r = Math.hypot(box[3] - box[0], box[5] - box[2]) / 2, turn = R() * Math.PI * 2;
    if (!g.inside(x, z, 4 + r)) return null;
    if (where === 'sea') return s.sea[s.g.near(x, z)] < -22 && deep[k] > 1.6 && !people.items.some((i) => Math.hypot(i.x - x, i.z - z) < 20 + r) ? { v: R(), turn } : null;
    const slope = g.slope(h, x, z, Math.max(1, r * 0.7));
    if (use(x, z, r) || deep[k] > -0.25 || slope > 0.55) return null;
    let near = 99, to: readonly [number, number, number] = [0, 0, 0];
    for (const w of ways) { const d = Math.hypot(w[0] - x, w[1] - z) - w[2]; if (d < near) { near = d; to = w; } }
    const shore = at(s.sea, x, z), fresh = waters.toFresh[k], wood = at(s.wood, x, z), rise = g.at(h, x, z) - level(x, z, 16), high = at(s.alt, x, z);
    if (where === 'way') return near < 1 + r * 0.6 || near > 5 + r ? null : { v: 1 - slope * 2 + high * 0.6 + rise * 0.1, turn: Math.atan2(to[0] - x, to[1] - z) };
    if (near < 3 + r) return null;
    if (where === 'height') return high < 0.3 || rise < 0.3 ? null : { v: 0.6 + Math.min(rise, 4) * 0.25 + high * 0.5 - slope, turn };
    if (where === 'wood') return wood < 0.55 ? null : { v: 0.7 + wood * 0.3 - slope - near * 0.002, turn };
    if (where === 'open') return wood > 0.45 ? null : { v: 1 - wood - slope * 1.6 - near * 0.002, turn };
    if (where === 'shore') return shore < 1.2 || shore > 9 ? null : { v: 1 - Math.abs(shore - 4) * 0.1 - slope, turn };
    return fresh < 1.5 || fresh > 9 ? null : { v: 1 - Math.abs(fresh - 4) * 0.1 - slope, turn };
  };
  /** whether anybody uses the ground there, or something stands on it */
  const use = (x: number, z: number, r: number) => { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (people.use[g.near(x + a, z + b)] !== FREE) return true; return people.items.some((i) => i.role !== 'bridge' && Math.hypot(i.x - x, i.z - z) < 3 + r) || people.plots.some((p) => Math.hypot(p.x - x, p.z - z) < p.w + p.d + 3 + r) || people.sites.some((p) => Math.hypot(p.x - x, p.z - z) < Math.hypot(p.w, p.d) + 4 + r); };
  const want = Math.round(5 * (S / 256) ** 1.75), order = [...parts.count.keys()].map((q) => ({ q, v: Math.min(1, parts.count[q]) + R() * 0.4 })).sort((a, b) => a.v - b.v), times = new Map<string, number>();
  let n = 0;
  for (const { q } of order) {
    if (n >= want || !list.length) break;
    let best: { sight: Sight; x: number; z: number; turn: number; v: number } | null = null;
    for (let t = 0; t < 90; t++) {
      const [x, z] = parts.point(q, R), sight = pickOne(list, R, (o) => 1 / (1 + 2 * (times.get(o[0] + o[2]) ?? 0))), fit = suits(sight, x, z);
      // (what there is one of already gives way to what there is none of yet)
      if (fit && (!best || fit.v - (times.get(sight[0] + sight[2]) ?? 0) * 0.5 > best.v)) best = { sight, x, z, turn: fit.turn, v: fit.v - (times.get(sight[0] + sight[2]) ?? 0) * 0.5 };
    }
    if (!best) continue;
    const { sight: [asset, where, name, scale, own], x, z, turn } = best, params = asset.startsWith('rock/') && place.stone ? { ...place.stone, ...own } : own, box = boxOf(asset) ?? [-1, 0, -1, 1, 1, 1], r = (Math.max(box[3] - box[0], box[5] - box[2]) / 2) * (scale ?? 1), k = g.near(x, z);
    const item: RegionItem = { asset, x, z, rotY: turn, role: 'find', ...(name ? { name } : {}), ...(scale ? { scale } : {}), ...(params ? { params } : {}), ...(where === 'sea' ? { y: h[k] + deep[k] } : {}) };
    people.items.push(item);
    people.sights.push({ x, z, r: asset.startsWith('tree/') ? Math.min(r, 2.4) : r });
    times.set(asset + name, (times.get(asset + name) ?? 0) + 1);
    parts.add(x, z, 1);
    n++;
  }
}
