import { clamp, rng } from '../core/math.ts';
import { boxOf } from '../assets/sizes.ts';
import { GROUND_INDEX } from '../land/groundTypes.ts';
import type { Built } from './places.ts';
import { FIELD, FREE, PIT, ROAD, pickOne, type Plot } from './settle.ts';
import type { Ground } from './siting.ts';
import type { SiteArea } from './types.ts';

/** how boats lie when they are out on the water */
const OUT: Record<string, Record<string, unknown>[]> = {
  'vehicle/sailboat': [{ stance: 'Sailing, wind from the right' }, { stance: 'Sailing, wind from the left', paint: '#8d2f2a' }, { stance: 'Sailing, wind from the right', paint: '#22384d', cloth: '#e9d8b8' }],
  'vehicle/motor-yacht': [{ stance: 'At anchor' }], 'vehicle/trawler': [{ stance: 'Under way' }],
};
/** small enough to lean against a house or to lie on the grass beside it */
const LIGHT = /bicycle|bike|scooter|motorcycle|cruiser|quad|snowmobile/;

/** cars with a roof and doors, in which nobody has to be seen when they drive */
export const CLOSED = /\/(sedan|pulse|linea|strada|suv|crossover|kestrel-ev|trail-4x4|bastion-110|pickup|farm-pickup|delivery-van|camper-van|conversion-van)$/;
/** what cars are painted, about as often as one meets them */
const PAINTS: [string, number][] = [['#e9e9e4', 5], ['#b4b8ba', 3], ['#6d7276', 3], ['#23262a', 3], ['#24405f', 2.4], ['#8f2f2b', 1.6], ['#3c5a49', 1], ['#c9b48e', 0.8], ['#c2632f', 0.5]];
/** a car of a country with its own settings, or else in a colour of its own */
export const painted = ([asset, , params]: Built, R: () => number): Record<string, unknown> | undefined => params ?? (CLOSED.test(asset) ? { paint: pickOne(PAINTS, R)[0] } : undefined);

/** What people leave standing about, a car beside the house and a boat on the water; and what the land has for those who look: minerals where the rock is bare, shells on the beach. */
export function layBelongings(q: Ground, sites: SiteArea[]) {
  const { plan, place, g, h, waters, use, floor, items, plots, roads, heart } = q, { deep } = waters, R = rng(plan.seed * 71 + 5), S = Math.min(plan.width, plan.depth), put: Plot[] = [], track = (GROUND_INDEX[place.road] ?? GROUND_INDEX.track) + 1;
  const own = (x: number, z: number, turn: number, u: number, v: number): [number, number] => [x + u * Math.cos(turn) + v * Math.sin(turn), z - u * Math.sin(turn) + v * Math.cos(turn)];
  /** whether something stands well there: on dry, even ground that nobody uses, clear of walls and of everything else */
  const room = (p: Plot, even: number): number | null => {
    let low = Infinity, high = -Infinity, s = 0;
    for (const a of [-1, 0, 1]) for (const b of [-1, -0.5, 0, 0.5, 1]) {
      const [x, z] = own(p.x, p.z, p.turn, a * p.w, b * p.d), k = g.near(x, z), y = h[k];
      if (!g.inside(x, z, 3) || deep[k] > -0.25 || use[k] === ROAD || use[k] === FIELD || use[k] === PIT || plots.some((o) => q.toPlot(o, x, z) < 0.05)) return null;
      low = Math.min(low, y); high = Math.max(high, y); s += y / 15;
    }
    if (high - low > even || put.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(o.w, o.d) * 0.75 + Math.hypot(p.w, p.d) * 0.75)) return null;
    return items.some((i) => i.role === 'yard' && q.toPlot(p, i.x, i.z) < 0.5) ? null : s;
  };
  const park = (b: Built, x: number, z: number, turn: number, name?: string): boolean => {
    const box = boxOf(b[0]);
    if (!box) return false;
    const p: Plot = { x, z, w: (box[3] - box[0]) / 2, d: (box[5] - box[2]) / 2, turn, y: 0, role: 'vehicle' }, light = LIGHT.test(b[0]), y = room(p, light ? 0.5 : 1.1);
    if (y === null) return false;
    p.y = y; put.push(p);
    if (!light) { const pad = { ...p, w: p.w + 0.25, d: p.d + 0.3 }; q.level(pad, y, true, 1.6); g.each(x, z, Math.hypot(pad.w, pad.d), (k, _d, vx, vz) => { if (q.toPlot(pad, vx, vz) <= 0 && use[k] !== ROAD) floor[k] = track; }); }
    const params = painted(b, R);
    items.push({ asset: b[0], x, z, y, rotY: turn, role: 'vehicle', ...(params ? { params } : {}), ...(name ? { name } : {}) });
    return true;
  };
  const drivable = (x: number, z: number, r: number) => roads.some((w) => w.kind !== 'path' && w.path.some((p) => Math.hypot(p[0] - x, p[1] - z) < r));

  // ---- beside the houses, and before the places people visit
  for (const i of items.slice()) {
    const home = i.role === 'home', calls = i.role === 'landmark' && Math.hypot(i.x - heart[0], i.z - heart[1]) < 90;
    if (!place.cars.length || !(home || calls) || R() > (home ? place.parked : 0.4)) continue;
    const b = boxOf(i.asset) ?? [-4, 0, -4, 4, 4, 4], car = pickOne(place.cars, R), box = boxOf(car[0]);
    if (!box) continue;
    const w = (box[3] - box[0]) / 2, d = (box[5] - box[2]) / 2, light = LIGHT.test(car[0]), door = own(i.x, i.z, i.rotY, (b[0] + b[3]) / 2, b[5] + 2);
    if (!light && !drivable(...door, 13)) continue;
    const back = R() < 0.5 ? Math.PI : 0, side = R() < 0.5 ? 1 : -1;
    // at the side of the house with its nose (or its tail) to the street; along the front where the houses stand close
    const beside = (s: number): [number, number, number] => [s > 0 ? b[3] + w + 0.9 : b[0] - w - 0.9, b[5] - d - 0.3, back];
    const spots: [number, number, number][] = light ? [[side > 0 ? b[3] - d - 0.2 : b[0] + d + 0.2, b[5] + w + 0.35, Math.PI / 2], beside(side), beside(-side)] : [beside(side), beside(-side), [(b[0] + b[3]) / 2 + side * 0.6, b[5] + w + 0.9, Math.PI / 2]];
    for (const [u, v, t] of spots) if (park(car, ...own(i.x, i.z, i.rotY, u, v), i.rotY + t)) break;
  }

  // ---- on the water: on the sea off the settlement, on the larger lakes, and along a great river
  const wide = (x: number, z: number, r: number) => { for (let a = 0; a < 12; a++) { const px = x + Math.cos(a / 1.91) * r, pz = z + Math.sin(a / 1.91) * r; if (!g.inside(px, pz, 2) || deep[g.near(px, pz)] < 0.9) return false; } return true; };
  const afloat = (b: Built, x: number, z: number, turn: number) => { const k = g.near(x, z), as = OUT[b[0]]; items.push({ asset: b[0], x, z, y: h[k] + deep[k], rotY: turn, role: 'vehicle', ...(as || b[2] ? { params: { ...(as ? as[Math.floor(R() * as.length)] : {}), ...b[2] } } : {}) }); put.push({ x, z, w: 4, d: 6, turn, y: 0, role: 'vehicle' }); };
  const many = Math.round([0, 1, 2, 3, 4][clamp(Math.round(plan.people), 0, 4)] * clamp(S / 256, 0.6, 1.8));
  if (place.boats.length && many) {
    let out = 0;
    for (let t = 0; t < 500 && out < many; t++) {
      const x = (R() * 2 - 1) * (plan.width / 2 - 12), z = (R() * 2 - 1) * (plan.depth / 2 - 12), k = g.near(x, z), b = pickOne(place.boats, R), box = boxOf(b[0]), long = box ? box[5] - box[2] : 4;
      if (deep[k] < 1.5 || !wide(x, z, 6 + long * 1.1) || Math.hypot(x - heart[0], z - heart[1]) > S * 0.55 || put.some((p) => Math.hypot(p.x - x, p.z - z) < 24) || sites.some((s) => q.toPlot(s, x, z) < 26)) continue;
      afloat(b, x, z, R() * Math.PI * 2); out++;
    }
    const river = waters.rivers.find((r) => !r.dry && r.path.some((p) => p[2] > 4.2));
    for (let t = 0; river && t < 60 && out < many; t++) {
      const i = 4 + Math.floor(R() * Math.max(1, river.path.length - 8)), [x, z, half] = river.path[i], a = river.path[i - 3], e = river.path[i + 3], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, side = R() < 0.5 ? 1 : -1, b = pickOne(place.boats, R), box = boxOf(b[0]), w = box ? (box[3] - box[0]) / 2 : 1;
      const px = x - ((e[1] - a[1]) / l) * side * (half - w - 1.4), pz = z + ((e[0] - a[0]) / l) * side * (half - w - 1.4), k = g.near(px, pz);
      if (half < 4.2 || !g.inside(px, pz, 8) || deep[k] < 0.5 || roads.some((r) => r.bridges.some((q2) => Math.hypot(q2.x - px, q2.z - pz) < 14)) || put.some((p) => Math.hypot(p.x - px, p.z - pz) < 22) || plots.some((p) => q.toPlot(p, px, pz) < 2)) continue;
      afloat(b, px, pz, Math.atan2(e[0] - a[0], e[1] - a[1])); out++;
    }
  }

  // ---- things to find: near a way, so that a walker comes upon them
  const ways = roads.flatMap((r) => r.path), found: [number, number][] = [], list = place.finds.slice(), want = Math.round(S > 256 ? 6 * (S / 256) ** 1.5 : 3 + S / 90);
  for (let n = 0; n < want && ways.length; n++) {
    if (!list.length) { if (S <= 256) break; list.push(...place.finds); }
    const id = list.splice(Math.floor(R() * list.length), 1)[0], shell = id.startsWith('find/');
    let best = -Infinity, at: [number, number] | null = null;
    for (let t = 0; t < 260; t++) {
      const p = ways[Math.floor(R() * ways.length)], a = R() * 7, r = 3 + R() * (shell ? 40 : 22), x = p[0] + Math.cos(a) * r, z = p[1] + Math.sin(a) * r, k = g.near(x, z);
      if (!g.inside(x, z, 5) || use[k] !== FREE || deep[k] > -0.12 || found.some((f) => Math.hypot(f[0] - x, f[1] - z) < Math.min(S * 0.09, 30)) || plots.some((o) => o.role !== 'work' && q.toPlot(o, x, z) < 2)) continue;
      const slope = g.slope(h, x, z, 1.2), sea = waters.toSea ? waters.toSea[k] : 1e5, fresh = waters.toFresh[k];
      if (slope > 0.75 || (shell && sea > 12)) continue;
      const v = shell ? -Math.abs(sea - 4) * 0.2 - slope : slope * 1.4 + (fresh < 5 ? 0.5 : 0) + (sites.some((s) => s.id === 'quarry' && q.toPlot(s, x, z) < 18) ? 0.7 : 0) - r * 0.02 + R() * 0.3;
      if (v > best) { best = v; at = [x, z]; }
    }
    if (!at) continue;
    found.push(at);
    const b = boxOf(id), size = b ? Math.max(b[3] - b[0], b[4], b[5] - b[2]) : 0.3;
    items.push({ asset: id, x: at[0], z: at[1], rotY: R() * Math.PI * 2, role: 'find', scale: Math.round(clamp((shell ? 0.34 : 0.62) / size, 1, 4) * 100) / 100 });
  }
}
