import { buildModel, buildShell, hasShell, type BuiltModel } from 'world-engine/assets/builder';
import { Sight } from 'world-engine/world/Sight';
import type { Actor } from './Actor';
import type { Engine } from './Engine';

/**
 * A land too large to see all of it closely: its actors are drawn and moved as the engine's `Sight` says, its buildings as
 * simple shells from afar, and in full once someone comes near.
 */
export class Nearby {
  private sight = new Sight();
  private frame = 0;
  private building = false;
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
    this.sight.look(this.e.camera, time);
    if (++this.frame % 10 === 0) this.tend(time);
  }

  /** the time an actor should move on by now (0: not this frame) */
  step(a: Actor, dt: number, slot: number): number {
    if (!a.model) return dt;
    const every = this.sight.every(a.model, a.root.position, a.radius, a.def.category === 'animals', a.id === this.e.selectedId);
    const owed = (this.owed.get(a) ?? 0) + dt, now = a.scripted || (this.frame + slot) % every === 0;
    this.owed.set(a, now ? 0 : owed);
    return now ? Math.min(owed, 0.25) : 0;
  }

  /** draws each building as its distance asks, and has one more built in full if one is wanted */
  private tend(time: number) {
    const { e, sight } = this;
    let next: Actor | null = null, nearest = Infinity;
    for (const a of e.actors.values()) {
      // a machine that is to be driven gets its wheels and joints, and one that no longer is becomes one mesh again
      if (a.model?.joints.length && a.model.whole !== null && a.model !== a.shell && a.model.whole === a.driven && !this.building) { this.building = true; void e.rebuildActor(a).finally(() => { this.building = false; }); }
      if (!a.shell) continue;
      const at = a.root.position, near = sight.near(at, a.radius, e.quality, a.model === a.full) || a.id === e.selectedId, want = near && a.full ? a.full : a.shell, d = sight.from(at, a.radius);
      if (a.model !== want) e.showModel(a, want);
      // (buildings nobody is near are finished while the camera rests)
      if (!a.full && (near || time - sight.moved > 1.2) && d < nearest) { nearest = d; next = a; }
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
