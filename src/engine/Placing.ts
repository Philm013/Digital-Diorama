import * as THREE from 'three';
import { boxOf } from 'world-engine/assets/sizes';
import type { AssetDef, Category } from 'world-engine/assets/types';
import { liftOf } from 'world-engine/world/placed';
import type { Actor } from './Actor';
import type { Engine } from './Engine';
import type { ActorDoc } from './types';

/** where something goes: a point of the ground, or of another object that takes it along from then on; `rotY` turns its back to a wall; `firm`: that point and no other, however it was taken hold of */
export interface Spot { point: THREE.Vector3; on?: Actor; rotY?: number; firm?: boolean }

/** animals sit anywhere on plants and rocks; people's things carry them, and carry furniture, where they are level */
const ROUGH: readonly Category[] = ['plants', 'land', 'fungi'], LEVEL: readonly Category[] = ['human', 'vehicles', 'furniture'];
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), matrix = new THREE.Matrix4();

/** the way a surface faces where a ray hit it, on the side the ray came from */
function facing(h: THREE.Intersection, along: THREE.Vector3): THREE.Vector3 {
  const n = (h.face?.normal ?? UP).clone(), many = h.object as THREE.InstancedMesh;
  if (many.isInstancedMesh && h.instanceId !== undefined) { many.getMatrixAt(h.instanceId, matrix); n.transformDirection(matrix); }
  n.transformDirection(h.object.matrixWorld);
  return n.dot(along) > 0 ? n.negate() : n;
}

/**
 * Where things go when they are put down: small ones on top of tables, rocks and roofs, pictures and windows against
 * walls, the rest on the ground. What stands or hangs on a thing goes along when that is moved, turned or driven away.
 */
export class Placing {
  private ray = new THREE.Raycaster();
  private known: Map<string, Actor[]> | null = null;

  constructor(private e: Engine) { e.on((ev) => { if (ev.type === 'actors') this.known = null; }); }

  /* ---------- what stands on what ---------- */
  /** the objects that carry others, by their ids, with what they carry */
  private get loads() {
    if (!this.known) {
      this.known = new Map();
      for (const b of this.e.actorList) if (b.doc.on && b.doc.grounded === false) { const l = this.known.get(b.doc.on); if (l) l.push(b); else this.known.set(b.doc.on, [b]); }
    }
    return this.known;
  }
  /** what stands or hangs on an object */
  ridersOf(a: Actor): readonly Actor[] { return this.loads.get(a.id) ?? []; }
  private rides(b: Actor, a: Actor): boolean { return this.ridersOf(a).some((r) => r === b || this.rides(b, r)); }

  /** takes along what stands on an object that has moved since the last time (what goes its own way stays behind) */
  carry(a: Actor) {
    const { p, yaw, s } = a.stood, r = a.root, turn = r.rotation.y - yaw, k = r.scale.x / s;
    if (!turn && k === 1 && p.equals(r.position)) return;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    for (const b of this.ridersOf(a)) {
      if (b.scripted || b.ambient !== 'idle') continue;
      const q = b.root.position, x = (q.x - p.x) * k, z = (q.z - p.z) * k;
      q.set(r.position.x + x * cos + z * sin, r.position.y + (q.y - p.y) * k, r.position.z - x * sin + z * cos);
      b.root.rotation.y += turn;
      this.carry(b);
    }
    a.stand();
  }
  /** once a frame */
  update() { for (const id of this.loads.keys()) { const a = this.e.getActor(id); if (a) this.carry(a); } }

  /** lets go of what an object stands on: it drops to the ground */
  drop(a: Actor) { this.put(a, { point: a.root.position.clone() }); }

  /* ---------- finding a place ---------- */
  private things(of: readonly Category[], self?: Actor) {
    const list = this.e.actorList.filter((o) => o !== self && o.model && o.root.visible && of.includes(o.def.category) && !(self && this.rides(o, self)));
    return { list, roots: list.map((o) => this.body(o)) };
  }
  /** the model of an object, where that stands at this moment */
  private body(o: Actor) { o.root.updateMatrixWorld(); return o.model!.object; }
  private hits(from: THREE.Vector3, along: THREE.Vector3, far: number, roots: THREE.Object3D[]) {
    this.ray.set(from, along);
    this.ray.far = far;
    return this.ray.intersectObjects(roots, true);
  }

  /**
   * Where something would go that is let go at a point of the screen, or null when there is no place for it there. What
   * comes `fresh` from the library lands on plants and rocks whatever it is.
   */
  at(def: AssetDef, x: number, y: number, self?: Actor, fresh = false): Spot | null {
    const { e } = this, ground = e.pickGround(x, y), own = def.category === 'furniture', animal = def.category === 'animals';
    const on = own ? (['land', ...LEVEL] as const) : animal ? (def.loco === 'swim' || def.water ? ROUGH : [...ROUGH, ...LEVEL]) : fresh ? ROUGH : [];
    if (!on.length) return ground;
    const caster = e.rayAt(x, y), along = caster.ray.direction, most = ground ? ground.point.distanceTo(caster.ray.origin) : Infinity;
    // the first thing in the way decides, except where one looks through it or it is of no use
    for (const h of caster.intersectObjects(this.things(on, self).roots, true)) {
      if (h.distance > most) break;
      const o = e.getActor(h.object.userData.actorId as string), n = facing(h, along), p = h.point;
      if (!o || (Math.abs(n.y) < 0.5 && ((h.object as THREE.Mesh).material as THREE.Material).transparent)) continue;
      // (`post`: upright, but too narrow for a wall)
      const rough = ROUGH.includes(o.def.category), wall = rough ? null : this.wallAt(p, n, o, def, self), post = !wall && Math.abs(n.y) < 0.35;
      if (def.rests === 'wall') {
        if (rough || o.height <= 1 || post) continue;
        return wall ?? (n.y > 0.9 ? { point: p, on: o } : null);
      }
      if (def.rests === 'ceiling') {
        if (rough || o.height <= 0.05) continue;
        return n.y < -0.6 ? { point: p, on: o } : this.ceilingOver(p.addScaledVector(n, 0.2)) ?? (n.y > 0.9 ? { point: p.setY(p.y - 0.2 + (def.lift ?? 2) + (boxOf(def.id)?.[4] ?? 0) * (self?.root.scale.x ?? 1)), on: o } : null);
      }
      if (own && !def.rests) {
        // (furniture stands on floors, decks and flat roofs, but not on other furniture)
        if (o.def.category !== 'human' || o.radius < 1.5 || post) continue;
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
  private wallAt(p: THREE.Vector3, n: THREE.Vector3, o: Actor, def: AssetDef, self?: Actor, still = false): Spot | null {
    const flat = Math.hypot(n.x, n.z), b = boxOf(def.id), root = [this.body(o)];
    if (flat < 0.3) return null;
    const out = new THREE.Vector3(n.x / flat, 0, n.z / flat), side = new THREE.Vector3(out.z, 0, -out.x), back = out.clone().negate(), w = 0.4 * (b ? (b[3] - b[0]) * (self?.root.scale.x ?? 1) : 0.5);
    const feel = (x: number, y: number) => {
      const h = this.hits(p.clone().addScaledVector(out, 0.4).addScaledVector(side, x).setY(p.y + y), back, 0.55, root)[0];
      if (still) for (let j: THREE.Object3D | null = h?.object ?? null; j && j !== o.root; j = j.parent) if (o.model!.joints?.includes(j.name)) return 9;
      return h?.distance ?? 9;
    };
    const l = feel(-w, 0), r = feel(w, 0), all = [l, r, 0.4];
    if (Math.abs(l - 0.4) > 0.15 || Math.abs(r - 0.4) > 0.15) return null;
    for (const y of [-0.21, 0.21, -0.14, 0.14, -0.07, 0.07]) { const d = feel(0, y); if (Math.abs(d - 0.4) > 0.15) return null; all.push(d); }
    // (the stone or the log at that point may lean a little to one side: it faces square to the line from its left to its right)
    return { point: p.clone().addScaledVector(out, 0.4 - Math.min(...all)), on: o, rotY: Math.atan2(out.x, out.z) + (w > 0.1 && Math.abs(l + r - 0.8) < 0.03 ? Math.atan2(r - l, 2 * w) : 0) };
  }
  /** the ceiling over a point */
  private ceilingOver(p: THREE.Vector3): Spot | null {
    const h = this.hits(p, UP, 7, this.things(['human']).roots).find((t) => facing(t, UP).y < -0.6);
    return h ? { point: h.point, on: this.e.getActor(h.object.userData.actorId as string) } : null;
  }
  /** the nearest top above a point on the side of a thing that has air over it, unless that is out of reach */
  private topOver(p: THREE.Vector3, n: THREE.Vector3, o: Actor): THREE.Vector3 | undefined {
    const root = [this.body(o)], from = new THREE.Vector3(p.x - n.x * 0.05, p.y + 1.25, p.z - n.z * 0.05), back = n.clone().negate();
    return this.hits(from, DOWN, 1.25, root).reverse().find((h) => facing(h, DOWN).y > 0.5 && !this.hits(new THREE.Vector3(p.x + n.x * 0.5, h.point.y + 0.1, p.z + n.z * 0.5), back, 0.55, root).length)?.point;
  }
  /** the floor or the ground at the foot of a wall, as far from it as the thing itself needs */
  private footOf({ point: p, rotY: away = 0 }: Spot, o: Actor, def: AssetDef, self?: Actor): Spot {
    const b = boxOf(def.id) ?? [0, 0, 0, 0, 0, 0], turn = self ? away - self.root.rotation.y : 0, s = Math.sin(turn), c = Math.cos(turn);
    const far = 0.05 - (Math.min(s * b[0], s * b[3]) + Math.min(c * b[2], c * b[5])) * (self?.root.scale.x ?? 1), q = new THREE.Vector3(p.x + Math.sin(away) * far, p.y, p.z + Math.cos(away) * far);
    const g = this.e.groundAt(q.x, q.z), f = this.floorUnder(q, o);
    return { point: q.setY(f), on: f > g + 0.02 ? o : undefined, rotY: self ? undefined : away, firm: true };
  }
  /** the height of the floor under a point: of the building it is in, or of the ground */
  private floorUnder(p: THREE.Vector3, o: Actor): number {
    const g = this.e.groundAt(p.x, p.z), h = this.hits(p, DOWN, 6, [this.body(o)]).find((t) => facing(t, DOWN).y > 0.9);
    return Math.max(g, h?.point.y ?? g);
  }

  /** where something new goes that is added near a point: on what is selected if that has room for it, or on the nearest wall */
  near(def: AssetDef, p: THREE.Vector3): Spot {
    const { e } = this, chosen = e.getActor(e.selectedId), holder = chosen && (e.getActor(chosen.doc.on) ?? chosen);
    return (def.rests === 'top' && holder?.model && holder.def.category === 'furniture' ? this.roomOn(holder, def) : def.rests === 'wall' ? this.wallNear(def, p) : null) ?? { point: e.findSpot(def, p) };
  }
  /** whether nothing stands within a distance of a point of the ground (a rug is not in the way) */
  free(x: number, z: number, r: number): boolean {
    return this.e.actorList.every((a) => {
      const b = boxOf(a.def.id), k = a.root.scale.x;
      if (!b || !a.root.visible || (b[4] - b[1]) * k < 0.06 || a.root.position.y + b[1] * k > this.e.groundAt(x, z) + 2) return true;
      const dx = x - a.root.position.x, dz = z - a.root.position.z, c = Math.cos(a.root.rotation.y), s = Math.sin(a.root.rotation.y), lx = dx * c - dz * s, lz = dx * s + dz * c;
      return Math.hypot(Math.max(b[0] * k - lx, 0, lx - b[3] * k), Math.max(b[2] * k - lz, 0, lz - b[5] * k)) > r;
    });
  }
  /** a free place on top of a table, a shelf or a bed, as near its middle as can be */
  private roomOn(o: Actor, def: AssetDef): Spot | null {
    const b = boxOf(o.def.id), of = boxOf(def.id), k = o.root.scale.x;
    if (!b || !of) return null;
    const need = (Math.max(of[3] - of[0], of[5] - of[2]) / 2) * 0.9, from = new THREE.Vector3();
    for (let i = 0; i < 60; i++) {
      const r = Math.sqrt(i / 60), t = i * 2.4;
      from.set(((b[0] + b[3]) / 2 + (r * Math.cos(t) * (b[3] - b[0])) / 2.2) * k, b[4] * k + 0.3, ((b[2] + b[5]) / 2 + (r * Math.sin(t) * (b[5] - b[2])) / 2.2) * k).applyAxisAngle(UP, o.root.rotation.y).add(o.root.position);
      const h = this.hits(from, DOWN, 1.3, [this.body(o)])[0];
      if (!h || facing(h, DOWN).y < 0.9) continue;
      if (this.ridersOf(o).every((a) => Math.hypot(a.root.position.x - from.x, a.root.position.z - from.z) > a.radius + need || Math.abs(a.root.position.y - h.point.y) > 0.4)) return { point: h.point, on: o };
    }
    return null;
  }
  /** a free place on the nearest wall, at the height that such a thing usually hangs at */
  private wallNear(def: AssetDef, near: THREE.Vector3): Spot | null {
    const { e } = this, b = boxOf(def.id), { roots, list } = this.things(LEVEL);
    if (!b) return null;
    const tall = roots.filter((_, i) => list[i].height > 1.7), mid = (b[1] + b[4]) / 2, wide = b[3] - b[0], from = near.clone(), dir = new THREE.Vector3();
    from.y = e.groundAt(near.x, near.z) + (def.lift ?? 1) + mid;
    let best: Spot | null = null, far = 14;
    for (let i = 0; i < 24; i++) {
      dir.set(Math.sin((i * Math.PI) / 12), 0, Math.cos((i * Math.PI) / 12));
      const h = this.hits(from, dir, far, tall)[0], o = h && e.getActor(h.object.userData.actorId as string), spot = o && this.wallAt(h.point, facing(h, dir), o, def, undefined, true);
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
      if (spot && this.ridersOf(o).every((a) => { const w = boxOf(a.def.id); return !w || a.def.rests !== 'wall' || Math.hypot(a.root.position.x - p.x, a.root.position.z - p.z) > (wide + (w[3] - w[0]) * a.root.scale.x) / 2; })) return spot;
    }
    return best;
  }
  /** beside something that stands or hangs on another: the place for its copy, if there is one */
  beside(a: Actor): Spot | null {
    const o = this.e.getActor(a.doc.on), b = boxOf(a.def.id), yaw = a.root.rotation.y, k = a.root.scale.x;
    if (!o?.model || !b || a.doc.grounded !== false) return null;
    const wall = a.def.rests === 'wall', out = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), side = new THREE.Vector3(out.z, 0, -out.x), mid = a.root.position.clone();
    if (wall) mid.y += ((b[1] + b[4]) / 2) * k;
    for (const s of [1, -1]) {
      const p = mid.clone().addScaledVector(side, s * (b[3] - b[0] + 0.08) * k);
      const h = wall ? this.hits(p.clone().addScaledVector(out, 0.4), out.clone().negate(), 0.8, [this.body(o)])[0] : this.hits(p.clone().setY(p.y + 0.3), DOWN, 0.5, [this.body(o)])[0];
      if (h && (wall || facing(h, DOWN).y > 0.5)) return { point: h.point, on: o, rotY: wall ? yaw : undefined };
    }
    return null;
  }

  /* ---------- putting it there ---------- */
  /** how something of a kind, drawn at size `k`, stands at a spot */
  pose(def: AssetDef, { point, on, rotY }: Spot, k = 1): Pick<ActorDoc, 'pos' | 'grounded' | 'lift' | 'on'> & { rotY?: number } {
    // (a window whose curtain reaches below its sill stands on the hem of it)
    const b = boxOf(def.id) ?? [0, 0, 0, 0, 0, 0], q = point.clone(), g = this.e.groundAt(q.x, q.z), stand = def.category === 'furniture' ? Math.max(0, -0.03 - b[1] * k) : 0;
    if (!on) {
      const lift = def.category !== 'furniture' ? liftOf(def) : def.rests === 'ceiling' ? def.lift ?? 2 : stand;
      return { pos: [q.x, g + lift, q.z], grounded: true, lift, on: undefined };
    }
    if (def.rests === 'wall' && rotY !== undefined) {
      // its back touches the wall; what is made for an opening goes into it as far as its panes. A door stands on the floor
      const n = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
      q.y = def.lift ? q.y - ((b[1] + b[4]) / 2) * k : this.floorUnder(q.clone().addScaledVector(n, 0.2), on);
      q.addScaledVector(n, -Math.min(0, b[2] + 0.06) * k);
    } else if (def.rests === 'ceiling') q.y -= b[4] * k;
    else q.y += stand;
    return { pos: [q.x, q.y, q.z], grounded: false, lift: 0, on: on.id, rotY };
  }
  /** puts an object where a spot is; `grip` is how far its middle was from the point of the ground it was taken hold of by */
  put(a: Actor, s: Spot, grip?: THREE.Vector3) {
    const { bounds: b, worldQuery } = this.e, d = a.doc, r = a.root;
    const to = this.pose(a.def, s.on || s.firm || !grip ? s : { ...s, point: s.point.clone().add(grip) }, r.scale.x);
    r.position.set(THREE.MathUtils.clamp(to.pos[0], b.minX + 0.2, b.maxX - 0.2), to.pos[1], THREE.MathUtils.clamp(to.pos[2], b.minZ + 0.2, b.maxZ - 0.2));
    if (to.rotY !== undefined) r.rotation.y = to.rotY;
    if (d.on !== to.on) { this.known = null; s.on?.stand(); }
    d.grounded = to.grounded;
    if (to.on) d.on = to.on; else delete d.on;
    if (s.on) a.lift = 0;
    // (a bird that is moved over the ground keeps the height it has)
    else if (a.def.category === 'furniture') a.lift = d.lift = to.lift;
    if (!s.on) a.followGround(worldQuery);
  }
}
