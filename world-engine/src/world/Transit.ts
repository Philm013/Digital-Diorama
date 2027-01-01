import * as THREE from 'three';
import { boxOf } from '../assets/sizes.ts';
import type { AssetDef } from '../assets/types.ts';
import type { BaseDoc, ItemDoc, WayDoc } from '../core/types.ts';
import { Traffic, type Rider } from '../motion/traffic.ts';
import type { Scenery } from './Scenery.ts';

/** something placed in a world, as an app keeps it */
export interface Goer {
  readonly id: string;
  readonly def: AssetDef;
  readonly doc: ItemDoc;
  readonly root: THREE.Object3D;
  readonly model?: { object: THREE.Object3D; exhibitScale: number } | null;
  /** half its size on the ground, as it is drawn (m) */
  readonly radius: number;
  /** somebody else steers it just now */
  readonly scripted?: boolean;
  /** it goes along a way: Transit moves it, and nobody else may */
  riding?: boolean;
}

/** the land's four sides in the scene: what goes over its border is drawn no further. A page shows one world at a time, so there is one set of them. */
const SIDES = [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()];

/**
 * The trains and cars of a world, seen going along its ways (Traffic says where they are): all that is told to go about by
 * itself and stands on a way of its kind. They are cut off at the border as the land is. While the world stands still, for
 * somebody who builds, each of them is at its own place.
 */
export class Transit<T extends Goer> {
  private traffic: Traffic | null = null;
  private ways?: readonly WayDoc[];
  private places = '';
  private on = new Map<string, T>();
  /** an animal stands in the way of one of them */
  onWait?: (animal: T) => void;
  constructor(private readonly scenery: Scenery) {}

  /** a moment goes by; `walker` is whoever walks about in the world */
  step(things: Iterable<T>, base: BaseDoc, dt: number, live: boolean, walker: THREE.Vector3 | null = null) {
    const { scenery } = this, { bounds: b } = scenery, ways = base.kind === 'terrain' ? base.ways : undefined;
    if (ways !== this.ways) {
      this.rest();
      this.ways = ways;
      this.traffic = ways?.length ? new Traffic(ways, b.maxX - b.minX, b.maxZ - b.minZ, (x, z) => scenery.groundAt(x, z)) : null;
    }
    if (!this.traffic) return;
    if (!live) { this.rest(); return; }
    const all: T[] = [], beasts: T[] = [];
    for (const t of things) {
      if (t.def.family === 'vehicle') { if (t.doc.ambient && t.def.loco === 'drive' && !t.doc.hidden && !t.scripted && !t.doc.on) all.push(t); } else if (t.def.category === 'animals') beasts.push(t);
    }
    const now = all.map(({ id, doc }) => `${id} ${doc.pos} ${doc.rotY} ${doc.scale}`).join();
    if (now !== this.places) { this.places = now; this.take(all); }
    if (!this.on.size) return;
    this.traffic.step(dt, (x, z, r) => {
      if (walker && Math.hypot(walker.x - x, walker.z - z) < r + 0.4) return false;
      const t = beasts.find(({ root: { position: p }, radius }) => Math.abs(p.x - x) < 6 && Math.abs(p.z - z) < 6 && Math.hypot(p.x - x, p.z - z) < r + radius * 0.6 && p.y < scenery.groundAt(x, z) + 1.5);
      if (t) this.onWait?.(t);
      return !t;
    });
    scenery.group.updateWorldMatrix(true, false);
    SIDES[0].setComponents(1, 0, 0, -b.minX); SIDES[1].setComponents(-1, 0, 0, b.maxX); SIDES[2].setComponents(0, 0, 1, -b.minZ); SIDES[3].setComponents(0, 0, -1, b.maxZ);
    for (const s of SIDES) s.applyMatrix4(scenery.group.matrixWorld);
    for (const t of this.on.values()) {
      const at = this.traffic.at(t.id)!;
      t.root.position.set(at.x, at.y, at.z); t.root.rotation.y = at.turn; t.root.visible = !at.away;
      if (t.model) { t.model.object.rotation.x = -at.pitch; t.model.object.rotation.z = 0; this.cut(t.model.object); }
    }
  }

  /** who is there, and how large */
  private take(all: readonly T[]) {
    const riders = all.map(({ id, def, doc, model }): Rider => {
      const k = doc.scale * (model?.exhibitScale ?? 1), [x0, , z0, x1, , z1] = boxOf(def.id) ?? [-1, 0, -2, 1, 1.5, 2];
      return { id, x: doc.pos[0], z: doc.pos[2], turn: doc.rotY, front: z1 * k, back: -z0 * k, half: ((x1 - x0) / 2) * k, speed: (def.speed ?? 3) * 1.7, rail: def.rail };
    });
    this.traffic!.set(riders);
    const was = this.on;
    this.on = new Map(all.filter((t) => this.traffic!.at(t.id)).map((t) => [t.id, t]));
    for (const [id, t] of was) if (this.on.get(id) !== t) this.home(t);
    for (const t of this.on.values()) t.riding = true;
    if (this.on.size) this.scenery.renderer.localClippingEnabled = true;
  }
  private readonly done = new WeakSet<THREE.Object3D>();
  private cut(model: THREE.Object3D) {
    if (this.done.has(model)) return;
    this.done.add(model);
    model.traverse((o) => { for (const m of [(o as THREE.Mesh).material ?? []].flat()) { m.clippingPlanes = SIDES; m.clipShadows = true; } });
  }

  /** puts everything back at its place, to start from there */
  rest() {
    if (!this.on.size) return;
    this.traffic?.set([]);
    for (const t of this.on.values()) this.home(t);
    this.on.clear(); this.places = '';
  }
  private home(t: T) {
    const { root, doc, model } = t;
    t.riding = false;
    root.position.set(...doc.pos); root.rotation.y = doc.rotY; root.visible = !doc.hidden;
    if (model) model.object.rotation.x = 0;
  }
}
