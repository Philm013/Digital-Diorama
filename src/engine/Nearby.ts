import * as THREE from 'three';
import { buildModel, buildShell, drawSimply, fullWithin, hasShell, type BuiltModel } from 'world-engine/assets/builder';
import type { Actor } from './Actor';
import type { Engine } from './Engine';

/**
 * A land too large to see all of it closely. Its buildings are drawn as simple shells from afar, and in full once someone
 * comes near; its animals are moved less often the smaller they look, mammals are drawn as a simple shape once they are
 * tiny, and none is drawn while it is out of view.
 */
export class Nearby {
  private frustum = new THREE.Frustum();
  private view = new THREE.Matrix4();
  private ball = new THREE.Sphere();
  private frame = 0;
  private building = false;
  /** when the camera last moved: buildings nobody is near are finished while it rests */
  private moved = 0;
  private eye = new THREE.Vector3();
  /** time that passed for an actor since it was last moved */
  private owed = new WeakMap<Actor, number>();

  /** how often an actor was asked for */
  private asked = new WeakMap<Actor, number>();

  constructor(private e: Engine) {}

  /** what an actor is drawn as when it is placed or made anew; null when it was asked for again meanwhile */
  async first(a: Actor, params: Record<string, unknown>): Promise<BuiltModel | null> {
    const { quality, env: { trueScale } } = this.e, turn = (this.asked.get(a) ?? 0) + 1;
    this.asked.set(a, turn);
    const shell = this.e.scenery.large && hasShell(a.def) ? await buildShell(a.def, params, trueScale) : null, model = shell ?? await buildModel(a.def, params, quality, trueScale);
    if (this.asked.get(a) !== turn) return null;
    a.full = null; a.shell = shell;
    return model;
  }

  /** once a frame, before the actors move */
  look(time: number) {
    const { camera } = this.e;
    this.frame++;
    if (this.eye.distanceToSquared(camera.position) > 0.01) { this.eye.copy(camera.position); this.moved = time; }
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (this.frame % 10 === 0) this.tend(time);
  }

  /** the time an actor should move on by now (0: not this frame) */
  step(a: Actor, dt: number, slot: number): number {
    const m = a.model;
    if (!m) return dt;
    const r = a.radius, d = Math.max(0.1, a.root.position.distanceTo(this.eye) - r), animal = a.def.category === 'animals', size = r / d;
    let every = size > 0.02 ? 1 : size > 0.008 ? 2 : 4;
    if (animal) {
      // (a little more than the view, for the shadows that fall into it)
      const seen = this.frustum.intersectsSphere(this.ball.set(a.root.position, r * 1.5 + 3)) && size > 0.0016;
      m.object.visible = seen || a.id === this.e.selectedId;
      if (!seen) every = 10;
      if (m.far) drawSimply(m, size < (m.far.skin.geometry === m.far.simple ? 0.042 : 0.034));
    }
    if (a.scripted) every = 1;
    const owed = (this.owed.get(a) ?? 0) + dt, now = (this.frame + slot) % every === 0;
    this.owed.set(a, now ? 0 : owed);
    return now ? Math.min(owed, 0.25) : 0;
  }

  /** draws each building as its distance asks, and has one more built in full if one is wanted */
  private tend(time: number) {
    const { e } = this;
    let next: Actor | null = null, nearest = Infinity;
    for (const a of e.actors.values()) {
      // a machine that is to be driven gets its wheels and joints, and one that no longer is becomes one mesh again
      if (a.model?.joints.length && a.model.whole !== null && a.model !== a.shell && a.model.whole === a.driven && !this.building) { this.building = true; void e.rebuildActor(a).finally(() => { this.building = false; }); }
      if (!a.shell) continue;
      const d = a.root.position.distanceTo(this.eye) - a.radius, near = d < fullWithin(a.radius, e.quality) * (a.model === a.full ? 1.15 : 1) || a.id === e.selectedId, want = near && a.full ? a.full : a.shell;
      if (a.model !== want) e.showModel(a, want);
      if (!a.full && (near || time - this.moved > 1.2) && d < nearest) { nearest = d; next = a; }
    }
    if (next && !this.building) { this.building = true; void this.finish(next).finally(() => { this.building = false; }); }
  }
  private async finish(a: Actor) {
    const { e } = this, shell = a.shell;
    // (a village is seen from many sides at once: its houses take one step less detail than a single one would)
    const model = await buildModel(a.def, e.paramsFor(a.doc, a.def), e.quality === 'high' ? 'medium' : 'low', e.env.trueScale).catch((err) => { console.error('Could not finish', a.def.id, err); return null; });
    if (model && a.shell === shell && e.actors.has(a.id)) a.full = model; else if (!model) a.shell = null;
  }
}
