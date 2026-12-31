import * as THREE from 'three';
import { crossing } from '../assets/footprint.ts';
import { boxOf } from '../assets/sizes.ts';
import type { AssetDef, Category } from '../assets/types.ts';
import { liftOf, wantsLevel } from './placed.ts';

/** Something that stands in a world and that others can be put on or hung on: a piece of the library, or (without a `def`) something the app made itself. */
export interface Holder {
  readonly id: string;
  readonly def: AssetDef | null;
  /** where it stands, turned and sized */
  readonly root: THREE.Object3D;
  /** what is drawn of it */
  readonly body: THREE.Object3D;
  /** its height and half its reach in the world (m) */
  readonly height: number;
  readonly radius: number;
  /** the names of its parts that move on hinges */
  readonly joints?: readonly string[];
  /** its size in its own frame ([x0, y0, z0, x1, y1, z1]) where that is not the library's: it has other settings; of what is not a piece of the library, its box in the world */
  readonly box?: readonly number[];
}

/** where something goes: a point of the ground, or of another thing that carries it; `rotY` turns its back to a wall; `firm`: that point and no other, however it was taken hold of */
export interface Spot<H extends Holder = Holder> { point: THREE.Vector3; on?: H; rotY?: number; firm?: boolean }

/** how something stands at a spot: where its origin is, and its height above the ground when it stands on that */
export interface Pose<H extends Holder = Holder> { x: number; y: number; z: number; lift: number; on?: H; rotY?: number }

export interface PlacesHost<H extends Holder> {
  /** everything that stands in the world and shows */
  holders(): readonly H[];
  /** what stands or hangs on one of them */
  ridersOf(h: H): readonly H[];
  groundAt(x: number, z: number): number;
  /** the point of the ground that a ray meets */
  groundUnder(ray: THREE.Raycaster): THREE.Vector3 | null;
  /** the land of the world, where it has one: a place that is looked for is to suit what goes there */
  land?(): Land | null;
}
/** a land: how far it goes, where its water stands, and its trees, each with how far it is in the way */
export interface Land {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  waterAt(x: number, z: number): number | null;
  trees: readonly { x: number; z: number; foot: number }[];
}

/** animals sit anywhere on plants and rocks; people's things carry them, and carry furniture, where they are level */
const ROUGH: readonly Category[] = ['plants', 'land', 'fungi'], LEVEL: readonly Category[] = ['human', 'vehicles', 'furniture'];
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), matrix = new THREE.Matrix4();
const kindOf = (h: Holder): Category => h.def?.category ?? 'human';
/** people's things that are set out on floors, decks and flat roofs as they are on the ground: benches, lamps, crates, parts of a building */
const setOut = (def: AssetDef) => def.category === 'human' && !def.rests && !def.water && def.spans === undefined && !wantsLevel(def);
/** where something stood when what stands on it was last taken along: its place, its turn and its size */
export interface Stood { p: THREE.Vector3; yaw: number; s: number }
/** takes a thing along that stands or hangs on another, which stood at `was` and stands at `now` */
export function takeAlong(rider: THREE.Object3D, { p, yaw, s }: Stood, now: THREE.Object3D) {
  const q = rider.position, turn = now.rotation.y - yaw, k = now.scale.x / s, cos = Math.cos(turn), sin = Math.sin(turn), x = (q.x - p.x) * k, z = (q.z - p.z) * k;
  q.set(now.position.x + x * cos + z * sin, now.position.y + (q.y - p.y) * k, now.position.z - x * sin + z * cos);
  rider.rotation.y += turn;
}
/** which way something faces: the turn about the vertical, however its angles are written */
const yawOf = ({ quaternion: { x, y, z, w } }: THREE.Object3D) => Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));

/** the way a surface faces where a ray hit it, on the side the ray came from */
function facing(h: THREE.Intersection, along: THREE.Vector3): THREE.Vector3 {
  const n = (h.face?.normal ?? UP).clone(), many = h.object as THREE.InstancedMesh;
  if (many.isInstancedMesh && h.instanceId !== undefined) { many.getMatrixAt(h.instanceId, matrix); n.transformDirection(matrix); }
  n.transformDirection(h.object.matrixWorld);
  return n.dot(along) > 0 ? n.negate() : n;
}

/** the room something of a size takes round its middle when a place is found for it (m); the crowns of trees may meet */
function reachOf(def: AssetDef, b?: readonly number[]): number {
  if (!b) return 0.4;
  const w = b[3] - b[0], d = b[5] - b[2], most = Math.max(w, d);
  return def.category === 'plants' ? most * 0.36 : Math.hypot(w, d) * 0.4 + Math.min(1, most * 0.15);
}
/** points spread evenly over a circle of radius 1 */
const SPREAD = Array.from({ length: 24 }, (_, i) => [Math.sqrt((i + 0.5) / 24) * Math.cos(i * 2.4), Math.sqrt((i + 0.5) / 24) * Math.sin(i * 2.4)]);
/**
 * How well a place on a land suits something that takes this much room: null where it cannot be, which is in the water or,
 * for what lives there, out of it; else how far one would go for a better place (m): nowhere from open, fairly level ground,
 * or from water that is deep enough. Under a building the ground is levelled and trees make room, so it minds both less.
 * A bridge would go some way to lead over water.
 */
function suits(def: AssetDef, size: readonly number[] | undefined, x: number, z: number, reach: number, groundAt: (x: number, z: number) => number, { bounds: b, waterAt, trees }: Land): number | null {
  const wet = def.loco === 'swim' || !!def.water, across = def.spans !== undefined, builds = wantsLevel(def), water = waterAt(x, z), ground = groundAt(x, z);
  const over = Math.max(b.minX - x, x - b.maxX, b.minZ - z, z - b.maxZ);
  if (over > 0 || (!across && (water !== null) !== wet)) return null;
  let far = Math.max(0, over + reach + 0.5) * 4, low = ground, high = ground;
  for (const [i, j] of SPREAD) {
    const u = x + i * reach, v = z + j * reach, h = groundAt(u, v);
    low = Math.min(low, h); high = Math.max(high, h);
    if (!across && (waterAt(u, v) !== null) !== wet) far += 5;
  }
  if (wet) {
    const need = 0.2 + (!size ? 0 : def.water === 'surface' ? -size[1] : size[4] * 1.2);
    far += Math.max(0, need - (water! - ground)) * 12;
  } else if (!across) far += Math.max(0, high - low - 0.3 - reach * 0.5) * (builds ? 2 : 6);
  else { const way = size && (def.shore || water !== null) ? crossing(def, size, x, z, { groundAt, waterAt }) : null; far += way ? Math.min(12, way.bad * 2) : 12; }
  for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < reach + t.foot) far += builds ? 1.5 : 8;
  return far;
}

/**
 * Where things go when they are put down: small ones on top of tables, rocks and roofs, pictures and windows against
 * walls, lamps under ceilings, the rest on the ground.
 */
export class Places<H extends Holder> {
  private ray = new THREE.Raycaster();
  private host: PlacesHost<H>;

  constructor(host: PlacesHost<H>) { this.host = host; }

  private rides(b: H, a: H): boolean { return this.host.ridersOf(a).some((r) => r === b || this.rides(b, r)); }
  private things(of: readonly Category[], self?: H) {
    const list = this.host.holders().filter((o) => o !== self && (!o.def || of.includes(o.def.category)) && !(self && this.rides(o, self)));
    return { list, roots: list.map((o) => this.body(o)) };
  }
  /** what is drawn of a thing, where that stands at this moment */
  private body(o: H) { o.root.updateMatrixWorld(); return o.body; }
  private hits(from: THREE.Vector3, along: THREE.Vector3, far: number, roots: THREE.Object3D[]) {
    this.ray.set(from, along);
    this.ray.far = far;
    return this.ray.intersectObjects(roots, true);
  }
  /** the first of `list` that an object belongs to */
  private owner(object: THREE.Object3D, list: readonly H[]): H | undefined {
    const by = new Map(list.map((o) => [o.body, o]));
    for (let j: THREE.Object3D | null = object; j; j = j.parent) { const o = by.get(j); if (o) return o; }
    return undefined;
  }

  /**
   * Where something would go that is let go where a ray through the screen points, or null when there is no place for it
   * there. `self` is the thing itself when it stands in the world already; what comes `fresh` from the library lands on
   * plants and rocks whatever it is.
   */
  at(def: AssetDef, ray: THREE.Raycaster, self?: H, fresh = false): Spot<H> | null {
    const at = this.host.groundUnder(ray), ground = at && (fresh ? this.onGround(def, at.x, at.z) : { point: at }), own = def.category === 'furniture', out = setOut(def), animal = def.category === 'animals';
    const on: readonly Category[] = own ? ['land', ...LEVEL] : animal ? (def.loco === 'swim' || def.water ? ROUGH : [...ROUGH, ...LEVEL]) : [...(fresh ? ROUGH : []), ...(out ? (['human'] as const) : [])], { list, roots } = this.things(on, self);
    if (!list.length) return ground;
    const along = ray.ray.direction, most = at ? at.distanceTo(ray.ray.origin) : Infinity;
    // the first thing in the way decides, except where one looks through it or it is of no use
    for (const h of ray.intersectObjects(roots, true)) {
      if (h.distance > most) break;
      const o = this.owner(h.object, list), n = facing(h, along), p = h.point;
      if (!o || (Math.abs(n.y) < 0.5 && ((h.object as THREE.Mesh).material as THREE.Material).transparent)) continue;
      // (`post`: upright, but too narrow for a wall)
      const rough = ROUGH.includes(kindOf(o)), wall = rough ? null : this.wallAt(p, n, o, def, self), post = !wall && Math.abs(n.y) < 0.35;
      if (def.rests === 'wall') {
        if (rough || (o.def && o.height <= 1) || post) continue;
        return wall ?? (n.y > 0.9 ? { point: p, on: o } : null);
      }
      if (def.rests === 'ceiling') {
        if (rough || o.height <= 0.05) continue;
        return n.y < -0.6 ? { point: p, on: o } : this.ceilingOver(p.addScaledVector(n, 0.2)) ?? (n.y > 0.9 ? { point: p.setY(p.y - 0.2 + (def.lift ?? 2) + (boxOf(def.id)?.[4] ?? 0) * (self?.root.scale.x ?? 1)), on: o } : null);
      }
      if ((own || (out && !rough)) && !def.rests && o.def) {
        // (it stands on floors, decks and flat roofs, but not on furniture nor on a rail)
        if (o.def.category !== 'human' || o.radius < 1.5 || post || (n.y > 0.9 && !def.id.startsWith('part/') && !this.broad(p, o))) continue;
        return wall ? this.footOf(wall, o, def, self) : n.y > 0.9 ? { point: p, on: o } : null;
      }
      if ((rough && !own) || (n.y > 0.5 && !wall)) return { point: p, on: o };
      // the side of something low: up onto it, near the edge; the side of a building: the foot of its wall
      const top = this.topOver(p, n, o);
      return top ? { point: top, on: o } : this.footOf(wall ?? { point: p, rotY: Math.atan2(n.x, n.z) }, o, def, self);
    }
    return def.rests === 'ceiling' && ground ? this.ceilingOver(ground.point) ?? ground : ground;
  }
  /**
   * The place on a wall for something, if the surface at a point belongs to one that is wide enough for it and not to a
   * post or a roof. It is felt out left, right, above and below, because a wall of logs or rubble faces every way at a
   * single point; what hangs there touches the outermost of it. `still`: not on a door, which would swing away.
   */
  private wallAt(p: THREE.Vector3, n: THREE.Vector3, o: H, def: AssetDef, self?: H, still = false): Spot<H> | null {
    const flat = Math.hypot(n.x, n.z), b = boxOf(def.id), root = [this.body(o)];
    if (flat < 0.3) return null;
    const out = new THREE.Vector3(n.x / flat, 0, n.z / flat), side = new THREE.Vector3(out.z, 0, -out.x), back = out.clone().negate(), w = 0.4 * (b ? (b[3] - b[0]) * (self?.root.scale.x ?? 1) : 0.5);
    const feel = (x: number, y: number) => {
      const h = this.hits(p.clone().addScaledVector(out, 0.4).addScaledVector(side, x).setY(p.y + y), back, 0.55, root)[0];
      if (still) for (let j: THREE.Object3D | null = h?.object ?? null; j && j !== o.root; j = j.parent) if (o.joints?.includes(j.name)) return 9;
      return h?.distance ?? 9;
    };
    const l = feel(-w, 0), r = feel(w, 0), all = [l, r, 0.4];
    if (Math.abs(l - 0.4) > 0.15 || Math.abs(r - 0.4) > 0.15) return null;
    for (const y of [-0.21, 0.21, -0.14, 0.14, -0.07, 0.07]) { const d = feel(0, y); if (Math.abs(d - 0.4) > 0.15) return null; all.push(d); }
    // (the stone or the log at that point may lean a little to one side: it faces square to the line from its left to its right)
    return { point: p.clone().addScaledVector(out, 0.4 - Math.min(...all)), on: o, rotY: Math.atan2(out.x, out.z) + (w > 0.1 && Math.abs(l + r - 0.8) < 0.03 ? Math.atan2(r - l, 2 * w) : 0) };
  }
  /** whether what a point is on top of goes on round it, on most sides */
  private broad(p: THREE.Vector3, o: H): boolean {
    const root = [this.body(o)];
    return [0, 1, 2, 3, 4, 5].filter((i) => this.hits(new THREE.Vector3(p.x + 0.18 * Math.cos((i * Math.PI) / 3), p.y + 0.15, p.z + 0.18 * Math.sin((i * Math.PI) / 3)), DOWN, 0.3, root).length).length > 3;
  }
  /** the ceiling over a point */
  private ceilingOver(p: THREE.Vector3): Spot<H> | null {
    const { list, roots } = this.things(['human']), h = this.hits(p, UP, 7, roots).find((t) => facing(t, UP).y < -0.6);
    return h ? { point: h.point, on: this.owner(h.object, list) } : null;
  }
  /** the nearest top above a point on the side of a thing that has air over it, unless that is out of reach */
  private topOver(p: THREE.Vector3, n: THREE.Vector3, o: H): THREE.Vector3 | undefined {
    const root = [this.body(o)], from = new THREE.Vector3(p.x - n.x * 0.05, p.y + 1.25, p.z - n.z * 0.05), back = n.clone().negate();
    return this.hits(from, DOWN, 1.25, root).reverse().find((h) => facing(h, DOWN).y > 0.5 && !this.hits(new THREE.Vector3(p.x + n.x * 0.5, h.point.y + 0.1, p.z + n.z * 0.5), back, 0.55, root).length)?.point;
  }
  /** the floor or the ground at the foot of a wall, as far from it as the thing itself needs */
  private footOf({ point: p, rotY: away = 0 }: Spot<H>, o: H, def: AssetDef, self?: H): Spot<H> {
    const b = boxOf(def.id) ?? [0, 0, 0, 0, 0, 0], turn = self ? away - yawOf(self.root) : 0, s = Math.sin(turn), c = Math.cos(turn);
    const far = 0.05 - (Math.min(s * b[0], s * b[3]) + Math.min(c * b[2], c * b[5])) * (self?.root.scale.x ?? 1), q = new THREE.Vector3(p.x + Math.sin(away) * far, p.y, p.z + Math.cos(away) * far);
    const g = this.host.groundAt(q.x, q.z), f = this.floorUnder(q, o);
    return { point: q.setY(f), on: f > g + 0.02 ? o : undefined, rotY: self ? undefined : away, firm: true };
  }
  /** the height of the floor under a point: of the building it is in, or of the ground */
  private floorUnder(p: THREE.Vector3, o: H): number {
    const g = this.host.groundAt(p.x, p.z), h = this.hits(p, DOWN, 6, [this.body(o)]).find((t) => facing(t, DOWN).y > 0.9);
    return Math.max(g, h?.point.y ?? g);
  }

  /** a point of the ground as the place for something new: what leads over water is turned across it. `b`: its box, seen from that point */
  onGround(def: AssetDef, x: number, z: number, b = boxOf(def.id)): Spot<H> {
    const { host } = this, land = host.land?.(), way = def.spans !== undefined && b && land && crossing(def, b, x, z, { groundAt: (u, v) => host.groundAt(u, v), waterAt: (u, v) => land.waterAt(u, v) });
    return { point: new THREE.Vector3(x, host.groundAt(x, z), z), rotY: way ? way.yaw : undefined };
  }
  /** where something new goes that is added near a point, if that is not the ground: on `chosen` (what somebody has selected, or what that stands on) where there is room, or on the nearest wall */
  near(def: AssetDef, p: THREE.Vector3, chosen?: H | null): Spot<H> | null {
    return def.rests === 'top' && chosen && (!chosen.def || chosen.def.category === 'furniture' || (chosen.def.category === 'human' && chosen.height < 1.4)) ? this.roomOn(chosen, def) : def.rests === 'wall' ? this.wallNear(def, p) : null;
  }
  /** the ground a thing takes up, in its own frame and at its own size; of what is not of the library, as it stands in the world */
  private extentOf(o: H): { b: readonly number[]; k: number; yaw: number; at: THREE.Vector3 } | null {
    const b = o.box ?? (o.def ? boxOf(o.def.id) : undefined);
    if (o.def) return b ? { b, k: o.root.scale.x, yaw: yawOf(o.root), at: o.root.position } : null;
    if (b) return { b, k: 1, yaw: 0, at: new THREE.Vector3() };
    const w = new THREE.Box3().setFromObject(this.body(o));
    return w.isEmpty() ? null : { b: [...w.min.toArray(), ...w.max.toArray()], k: 1, yaw: 0, at: new THREE.Vector3() };
  }
  /** whether nothing stands within a distance of a point of the ground (a rug is not in the way, nor what is far overhead) */
  free(x: number, z: number, r: number): boolean { return this.clearOf(this.extents(), x, z, r); }
  private extents() { return this.host.holders().flatMap((o) => this.extentOf(o) ?? []); }
  private clearOf(taken: ReturnType<Places<H>['extents']>, x: number, z: number, r: number): boolean {
    const ground = this.host.groundAt(x, z);
    return taken.every(({ b, k, yaw, at }) => {
      if ((b[4] - b[1]) * k < 0.06 || at.y + b[1] * k > ground + 2) return true;
      const dx = x - at.x, dz = z - at.z, c = Math.cos(yaw), s = Math.sin(yaw), lx = dx * c - dz * s, lz = dx * s + dz * c;
      return Math.hypot(Math.max(b[0] * k - lx, 0, lx - b[3] * k), Math.max(b[2] * k - lz, 0, lz - b[5] * k)) > r;
    });
  }
  /**
   * The ground nearest to a point where something new goes: free of other things, and as good for it as the land has any.
   * `size`: its box, where that is not the library's; `turn`: which way from the point it is looked for first; `wish`: how
   * much further one would go rather than have it at a place (m).
   */
  freeNear(def: AssetDef, at: { x: number; z: number }, { size = boxOf(def.id), turn = 0, wish }: { size?: readonly number[]; turn?: number; wish?: (x: number, z: number) => number } = {}): THREE.Vector3 | null {
    const { host } = this, land = host.land?.(), taken = this.extents(), reach = reachOf(def, size), step = Math.max(0.1, reach * 0.5), groundAt = (x: number, z: number) => host.groundAt(x, z);
    let best: THREE.Vector3 | null = null, least = Infinity;
    // (rings round the point, further apart the further away they are)
    for (let ring = 0; ring < 100; ring++) {
      const r = ring * step * (1 + ring / 40), many = Math.max(1, Math.ceil(ring * 6.3));
      if (r >= least) break;
      for (let i = 0; i < many; i++) {
        const a = turn + ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI * 2) / many, x = at.x + Math.cos(a) * r, z = at.z - Math.sin(a) * r;
        if (!this.clearOf(taken, x, z, reach)) continue;
        const bad = land ? suits(def, size, x, z, reach, groundAt, land) : 0;
        if (bad === null || r + bad >= least) continue;
        const far = r + bad + (wish?.(x, z) ?? 0);
        if (far < least) { least = far; best = new THREE.Vector3(x, groundAt(x, z), z); }
      }
    }
    return best;
  }
  /** a free place on top of a table, a shelf or a bed, or on the `floor` of a building clear of its walls, as near its middle as can be */
  private roomOn(o: H, def: AssetDef, floor?: (x: number, z: number) => THREE.Intersection | undefined): Spot<H> | null {
    const e = this.extentOf(o), of = boxOf(def.id);
    if (!e || !of) return null;
    const { b, k, yaw, at } = e, need = (Math.max(of[3] - of[0], of[5] - of[2]) / 2) * 0.9, from = new THREE.Vector3();
    for (let i = 0; i < 60; i++) {
      const r = Math.sqrt(i / 60), t = i * 2.4;
      from.set(((b[0] + b[3]) / 2 + (r * Math.cos(t) * (b[3] - b[0])) / 2.2) * k, b[4] * k + 0.3, ((b[2] + b[5]) / 2 + (r * Math.sin(t) * (b[5] - b[2])) / 2.2) * k).applyAxisAngle(UP, yaw).add(at);
      const h = floor ? floor(from.x, from.z) : this.hits(from, DOWN, 1.3, [this.body(o)])[0];
      if (!h || facing(h, DOWN).y < 0.9) continue;
      if (floor && [0, 1, 2, 3, 4, 5, 6, 7].some((i) => this.hits(h.point.clone().setY(h.point.y + 0.4), new THREE.Vector3(Math.sin((i * Math.PI) / 4), 0, Math.cos((i * Math.PI) / 4)), need + 0.1, [this.body(o)]).length)) continue;
      if (this.host.ridersOf(o).every((a) => Math.hypot(a.root.position.x - from.x, a.root.position.z - from.z) > a.radius + need || Math.abs(a.root.position.y - h.point.y) > 0.4)) return { point: h.point, on: o };
    }
    return null;
  }
  /**
   * Where something goes that is to be on one certain thing: on its top (furniture in a building on the floor), on its
   * wall or under its ceiling, or null when there is no place for it there. `at` is the point, seen from above; for what
   * hangs on a wall, one in front of that wall. Without it there is room to be found. `tall`: the height it takes up.
   */
  on(def: AssetDef, o: H, at?: { x: number; z: number }, tall = 0): Spot<H> | null {
    const e = this.extentOf(o);
    if (!e) return null;
    const { b, k, yaw, at: { x, y, z } } = e, root = [this.body(o)], out = (u: number, v: number) => new THREE.Vector3(u, 0, v).applyAxisAngle(UP, yaw), mid = out(((b[0] + b[3]) / 2) * k, ((b[2] + b[5]) / 2) * k).add({ x, y: 0, z }), p = at ? new THREE.Vector3(at.x, 0, at.z) : mid;
    if (def.rests === 'wall') {
      // (seen from inside a building, or from either side of a wall that stands by itself)
      const w = ((b[3] - b[0]) / 2) * k + 0.6, d = ((b[5] - b[2]) / 2) * k + 0.6;
      for (const from of at ? [p] : [mid, ...[out(0, d), out(0, -d), out(w, 0), out(-w, 0)].map((v) => v.add(mid))]) { const spot = this.wallNear(def, from, o); if (spot) return spot; }
      return null;
    }
    const top = y + b[4] * k + 0.3, foot = y + Math.min(0, b[1] * k) - 0.3, ground = this.host.groundAt(p.x, p.z);
    if (def.rests === 'ceiling') {
      const h = this.hits(p.setY(this.floorUnder(p.setY(ground + 1), o) + 0.5), UP, 9, root).find((t) => facing(t, UP).y < -0.6);
      return h ? { point: h.point, on: o } : null;
    }
    const levels = (u: number, v: number) => this.hits(new THREE.Vector3(u, top, v), DOWN, top - foot, root).filter((h) => facing(h, DOWN).y > (def.category === 'furniture' ? 0.9 : 0.5) && h.point.y > this.host.groundAt(u, v) - 0.05);
    // furniture stands on the lowest floor of a building that has the height for it (a mug on top of a wardrobe)
    const inside = def.category === 'furniture' && o.height > 1.7 && (!def.rests || o.def?.category === 'human');
    const floor = (u: number, v: number) => levels(u, v).reverse().find((h) => !this.hits(h.point.clone().setY(h.point.y + 0.05), UP, Math.max(0.3, tall), root).length);
    const free = at ? null : this.roomOn(o, def, inside ? floor : undefined);
    if (free) return free;
    const h = (inside && floor(p.x, p.z)) || levels(p.x, p.z)[0];
    return h ? { point: h.point, on: o } : null;
  }
  /** a free place on the nearest wall (`only`: of one thing), at the height that such a thing usually hangs at */
  private wallNear(def: AssetDef, near: THREE.Vector3, only?: H): Spot<H> | null {
    const b = boxOf(def.id), { roots, list } = only ? { list: [only], roots: [this.body(only)] } : this.things(LEVEL);
    if (!b) return null;
    const tall = only ? roots : roots.filter((_, i) => list[i].height > 1.7), mid = (b[1] + b[4]) / 2, wide = b[3] - b[0], from = near.clone(), dir = new THREE.Vector3();
    from.y = this.host.groundAt(near.x, near.z) + (def.lift ?? 1) + mid;
    let best: Spot<H> | null = null, far = 14;
    for (let i = 0; i < 24; i++) {
      dir.set(Math.sin((i * Math.PI) / 12), 0, Math.cos((i * Math.PI) / 12));
      const h = this.hits(from, dir, far, tall)[0], o = h && this.owner(h.object, list), spot = o && this.wallAt(h.point, facing(h, dir), o, def, undefined, true);
      if (spot) { best = spot; far = h.distance; }
    }
    const o = best?.on;
    if (!best || !o) return null;
    const { point, rotY = 0 } = best, n = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    // along the wall, to one side and the other, until nothing hangs there yet
    for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
      const p = point.clone().addScaledVector(new THREE.Vector3(n.z, 0, -n.x), k * (wide / 2 + 0.2));
      p.y = this.floorUnder(p.clone().addScaledVector(n, 0.2), o) + (def.lift ?? 1) + mid;
      const spot = this.wallAt(p, n, o, def, undefined, true);
      if (spot && this.host.ridersOf(o).every((a) => { const w = a.def && boxOf(a.def.id); return !w || a.def!.rests !== 'wall' || Math.hypot(a.root.position.x - p.x, a.root.position.z - p.z) > (wide + (w[3] - w[0]) * a.root.scale.x) / 2; })) return spot;
    }
    return best;
  }
  /** beside something that stands or hangs on `on`: the place for its copy, if there is one */
  beside(a: H, on: H | null | undefined): Spot<H> | null {
    const b = a.def && (a.box ?? boxOf(a.def.id)), yaw = yawOf(a.root), k = a.root.scale.x;
    if (!on || !b) return null;
    const wall = a.def!.rests === 'wall', out = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), side = new THREE.Vector3(out.z, 0, -out.x), mid = a.root.position.clone();
    if (wall) mid.y += ((b[1] + b[4]) / 2) * k;
    for (const s of [1, -1]) {
      const p = mid.clone().addScaledVector(side, s * (b[3] - b[0] + 0.08) * k);
      const h = wall ? this.hits(p.clone().addScaledVector(out, 0.4), out.clone().negate(), 0.8, [this.body(on)])[0] : this.hits(p.clone().setY(p.y + 0.3), DOWN, 0.5, [this.body(on)])[0];
      if (h && (wall || facing(h, DOWN).y > 0.5)) return { point: h.point, on, rotY: wall ? yaw : undefined };
    }
    return null;
  }

  /** how something of a kind, drawn at size `k`, stands at a spot */
  pose(def: AssetDef, { point, on, rotY }: Spot<H>, k = 1): Pose<H> {
    // (a window whose curtain reaches below its sill stands on the hem of it)
    const b = boxOf(def.id) ?? [0, 0, 0, 0, 0, 0], q = point.clone(), stand = def.category === 'furniture' ? Math.max(0, -0.03 - b[1] * k) : 0;
    if (!on) {
      const lift = def.category !== 'furniture' ? liftOf(def) : def.rests === 'ceiling' ? def.lift ?? 2 : stand;
      return { x: q.x, y: this.host.groundAt(q.x, q.z) + lift, z: q.z, lift, rotY };
    }
    if (def.rests === 'wall' && rotY !== undefined) {
      // its back touches the wall; what is made for an opening goes into it as far as its panes. A door stands on the floor
      const n = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
      q.y = def.lift ? q.y - ((b[1] + b[4]) / 2) * k : this.floorUnder(q.clone().addScaledVector(n, 0.2), on);
      q.addScaledVector(n, -Math.min(0, b[2] + 0.06) * k);
    } else if (def.rests === 'ceiling') q.y -= b[4] * k;
    else q.y += stand;
    return { x: q.x, y: q.y, z: q.z, lift: 0, on, rotY };
  }
}
