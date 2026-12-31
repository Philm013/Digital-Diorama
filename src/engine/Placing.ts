import * as THREE from 'three';
import type { AssetDef } from 'world-engine/assets/types';
import { Places, takeAlong, type Spot as SpotOf } from 'world-engine/world/Places';
import type { Actor } from './Actor';
import type { Engine } from './Engine';
import type { ActorDoc } from './types';

/** where an object goes: a point of the ground, or of another object that takes it along from then on */
export type Spot = SpotOf<Actor>;

/**
 * Puts objects where they belong (the engine's Places finds the spots). What stands or hangs on a thing goes along when
 * that is moved, turned or driven away.
 */
export class Placing {
  private places: Places<Actor>;
  private known: Map<string, Actor[]> | null = null;

  constructor(private e: Engine) {
    this.places = new Places<Actor>({
      holders: () => e.actorList.filter((o) => o.model && o.root.visible),
      ridersOf: (a) => this.ridersOf(a),
      groundAt: e.groundAt,
      groundUnder: (ray) => e.scenery.groundUnder(ray),
      land: () => ({ bounds: e.bounds, waterAt: e.waterAt, trees: e.garden.trees() }),
    });
    e.on((ev) => { if (ev.type === 'actors') this.known = null; });
  }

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

  /** takes along what stands on an object that has moved since the last time (what goes its own way stays behind) */
  carry(a: Actor) {
    const { p, yaw, s } = a.stood, r = a.root;
    if (r.rotation.y === yaw && r.scale.x === s && p.equals(r.position)) return;
    for (const b of this.ridersOf(a)) {
      if (b.scripted || b.ambient !== 'idle') continue;
      takeAlong(b.root, a.stood, r);
      this.carry(b);
    }
    a.stand();
  }
  /** once a frame */
  update() { for (const id of this.loads.keys()) { const a = this.e.getActor(id); if (a) this.carry(a); } }

  /** something comes to stand on an object: where that is now (a boat in the waves), with all it stands on and all they carry, is their place */
  hold(on: Actor) {
    const below = this.e.getActor(on.doc.on);
    if (below) this.hold(below); else this.e.commitTransform(on);
  }

  /** lets go of what an object stands on: it drops to the ground */
  drop(a: Actor) { this.put(a, { point: a.root.position.clone() }); }

  /* ---------- finding a place ---------- */
  /** where something would go that is let go at a point of the screen, or null when there is no place for it there; `fresh`: it comes from the library */
  at(def: AssetDef, x: number, y: number, self?: Actor, fresh = false): Spot | null { return this.places.at(def, this.e.rayAt(x, y), self, fresh); }
  /** where something new goes that is added near a point: on what is selected if that has room for it, or on the nearest wall, or on free ground */
  near(def: AssetDef, p: THREE.Vector3): Spot {
    const { e } = this, chosen = e.getActor(e.selectedId), holder = chosen && (e.getActor(chosen.doc.on) ?? chosen);
    const spot = this.places.near(def, p, holder?.model ? holder : null), { x, z } = spot?.point ?? this.freeNear(def, p);
    return spot ?? this.places.onGround(def, x, z);
  }
  /** the nearest free ground that suits something, or water for what lives there; each time in another direction */
  freeNear(def: AssetDef, p: { x: number; z: number }): THREE.Vector3 {
    return this.places.freeNear(def, p, { turn: Math.random() * Math.PI * 2 }) ?? new THREE.Vector3(p.x, this.e.groundAt(p.x, p.z), p.z);
  }
  /** beside something that stands or hangs on another: the place for its copy, if there is one */
  beside(a: Actor): Spot | null { return a.doc.grounded === false ? this.places.beside(a, this.e.getActor(a.doc.on)) : null; }

  /* ---------- putting it there ---------- */
  /** how something of a kind, drawn at size `k`, stands at a spot */
  pose(def: AssetDef, spot: Spot, k = 1): Pick<ActorDoc, 'pos' | 'grounded' | 'lift' | 'on'> & { rotY?: number } {
    const { x, y, z, lift, on, rotY } = this.places.pose(def, spot, k);
    return { pos: [x, y, z], grounded: !on, lift, on: on?.id, rotY };
  }
  /** puts an object where a spot is; `grip` is how far its middle was from the point of the ground it was taken hold of by */
  put(a: Actor, s: Spot, grip?: THREE.Vector3) {
    const { bounds: b, worldQuery } = this.e, d = a.doc, r = a.root;
    const to = this.pose(a.def, s.on || s.firm || !grip ? s : { ...s, point: s.point.clone().add(grip) }, r.scale.x);
    r.position.set(THREE.MathUtils.clamp(to.pos[0], b.minX + 0.2, b.maxX - 0.2), to.pos[1], THREE.MathUtils.clamp(to.pos[2], b.minZ + 0.2, b.maxZ - 0.2));
    if (to.rotY !== undefined) r.rotation.y = to.rotY;
    if (d.on !== to.on) { this.known = null; if (s.on) this.hold(s.on); }
    d.grounded = to.grounded;
    if (to.on) d.on = to.on; else delete d.on;
    if (s.on) a.lift = 0;
    // (a bird that is moved over the ground keeps the height it has)
    else if (a.def.category === 'furniture') a.lift = d.lift = to.lift;
    if (!s.on) a.followGround(worldQuery);
  }
}
