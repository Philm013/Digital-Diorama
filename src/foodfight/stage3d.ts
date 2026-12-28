import * as THREE from 'three';
import { getDef } from 'world-engine/assets/catalog';
import { animalCallFor, playSound } from '../code/sound';
import type { Actor } from '../engine/Actor';
import type { Engine } from '../engine/Engine';
import type { ActorDoc, DioramaDoc, EnvDoc } from '../engine/types';
import { uid } from 'world-engine/core/util';
import { isVirtualSpecies } from './deck';
import type { RecapBeat } from './pacing';
import type { FoodFightState, TurnEvent } from './types';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

interface FxTask {
  elapsed: number;
  duration: number;
  step: (t: number) => void;
  done?: () => void;
}

/**
 * Non-destructive 3D diorama choreographer for Food Fight.
 * Snapshots the user's DioramaDoc on attach, mirrors live board populations as temporary 3D cohorts,
 * animates card plays (spring pop-ins, ground ripple rings, predator chase lunges, shrink dissolves,
 * camera spotlights, speech bubbles, and weather Wild Cards), and restores the diorama on detach.
 */
export class FoodFightStage3D {
  private engine: Engine;
  private savedDoc: DioramaDoc | null = null;
  private savedEnv: EnvDoc | null = null;
  private savedAutosave: ((doc: DioramaDoc) => void) | undefined;
  private cohorts = new Map<string, Actor[]>();
  private pendingRemovals = new Map<string, Actor[]>();
  private lastSpawned = new Map<string, Actor[]>();
  private beatQueue: { state: FoodFightState; beat: RecapBeat }[] = [];
  private speciesByActorId = new Map<string, string>();
  private fxTasks: FxTask[] = [];
  private fxMeshes = new Set<THREE.Mesh>();
  private tickFn: ((dt: number) => void) | null = null;
  private offEngineEvent: (() => void) | null = null;
  private syncing = false;
  private queued: { state: FoodFightState; events: TurnEvent[] } | null = null;
  private detached = false;
  private soundEnabled: () => boolean;
  private onSpeciesTapped?: (speciesId: string) => void;

  constructor(engine: Engine, soundEnabled: () => boolean, onSpeciesTapped?: (speciesId: string) => void) {
    this.engine = engine;
    this.soundEnabled = soundEnabled;
    this.onSpeciesTapped = onSpeciesTapped;
  }

  private reducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  attach(initialState: FoodFightState): void {
    this.detached = false;
    this.savedDoc = this.engine.serialize();
    this.savedEnv = JSON.parse(JSON.stringify(this.engine.env)) as EnvDoc;
    this.savedAutosave = this.engine.autosave;
    this.engine.autosave = undefined;
    this.engine.select(null);
    this.engine.setMode('explore');

    for (const a of [...this.engine.actorList]) {
      this.engine.removeActor(a.id, false);
    }

    // Drive smooth 3D card-play animations on the Engine's frame tick.
    const tick = (dt: number) => this.updateFx(Math.min(0.08, dt));
    this.tickFn = tick;
    this.engine.onTick.add(tick);

    // Map 3D actor taps directly back to Food Fight species inspection/actions!
    this.offEngineEvent = this.engine.on((e) => {
      if (e.type === 'tap' && e.id) {
        const spId = this.speciesByActorId.get(e.id);
        if (spId) {
          this.engine.select(null);
          this.onSpeciesTapped?.(spId);
        }
      }
    });

    this.engine.frameCamera(true);
    void this.syncState(initialState, []);
  }

  /**
   * Takes the match off the stage. `restore` puts the diorama back as it was; without it the engine is left empty,
   * for a caller that loads another habitat or closes the studio next.
   */
  async detach(restore = true): Promise<void> {
    this.detached = true;
    this.queued = null;
    if (this.tickFn) {
      this.engine.onTick.delete(this.tickFn);
      this.tickFn = null;
    }
    this.offEngineEvent?.();
    this.offEngineEvent = null;
    this.clearFxMeshes();
    this.fxTasks = [];

    for (const list of [...this.cohorts.values(), ...this.pendingRemovals.values()]) {
      for (const a of list) {
        this.engine.removeActor(a.id, false);
      }
    }
    this.cohorts.clear();
    this.beatQueue = [];
    this.pendingRemovals.clear();
    this.lastSpawned.clear();
    this.speciesByActorId.clear();
    this.engine.setViewInset(0, 0);
    if (restore && this.savedDoc) {
      await this.engine.load(this.savedDoc);
      if (this.engine.disposed) return;
      if (this.savedEnv) this.engine.setEnv(this.savedEnv, false);
      this.engine.frameCamera();
    }
    // (only now: a save due from the match's weather must not catch the diorama half loaded)
    this.engine.autosave = this.savedAutosave;
  }

  private updateFx(dt: number): void {
    if (!this.fxTasks.length) return;
    const keep: FxTask[] = [];
    for (const task of this.fxTasks) {
      task.elapsed += dt;
      const t = clamp(task.elapsed / Math.max(0.001, task.duration), 0, 1);
      task.step(t);
      if (t < 1) {
        keep.push(task);
      } else {
        task.done?.();
      }
    }
    this.fxTasks = keep;
  }

  private clearFxMeshes(): void {
    for (const m of this.fxMeshes) {
      this.engine.world.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.fxMeshes.clear();
  }

  /** Spawns an expanding glowing ground/water ring beneath an actor when cards or attacks trigger. */
  private spawnGroundRing(at: THREE.Vector3, colorHex: string, maxRadius = 2.1, duration = 0.65): void {
    if (this.reducedMotion() || this.detached) return;
    const geom = new THREE.RingGeometry(0.68, 1.0, 36);
    geom.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geom, mat);
    const y = Math.max(this.engine.groundAt(at.x, at.z), this.engine.waterAt(at.x, at.z) ?? -999) + 0.08;
    mesh.position.set(at.x, y, at.z);
    mesh.scale.setScalar(0.2);
    mesh.renderOrder = 12;
    this.engine.world.add(mesh);
    this.fxMeshes.add(mesh);

    this.fxTasks.push({
      elapsed: 0,
      duration,
      step: (t) => {
        const s = 0.25 + maxRadius * (1 - Math.pow(1 - t, 3));
        mesh.scale.setScalar(s);
        mat.opacity = 0.9 * (1 - t);
      },
      done: () => {
        this.engine.world.remove(mesh);
        geom.dispose();
        mat.dispose();
        this.fxMeshes.delete(mesh);
      },
    });
  }

  /** Smoothly shrinks and dissolves a removed/eaten actor before disposing it. */
  private shrinkAndRemoveActor(actor: Actor): void {
    this.speciesByActorId.delete(actor.id);
    if (this.reducedMotion() || this.detached) {
      this.engine.removeActor(actor.id, false);
      return;
    }
    const startScale = actor.root.scale.x || 1;
    this.spawnGroundRing(actor.root.position, '#ef4444', Math.max(1.2, (actor.model?.radius ?? 0.6) * 2), 0.45);
    this.fxTasks.push({
      elapsed: 0,
      duration: 0.36,
      step: (t) => {
        actor.root.scale.setScalar(Math.max(0.04, startScale * (1 - t)));
      },
      done: () => {
        if (!this.detached) this.engine.removeActor(actor.id, false);
      },
    });
  }

  /** Animates a newly spawned actor popping out of the ground/sky with a playful bounce. */
  private animateSpawnBounce(actor: Actor, targetScale: number, ringColor = '#4ade80'): void {
    if (this.reducedMotion() || this.detached) {
      actor.root.scale.setScalar(targetScale);
      return;
    }
    actor.root.scale.setScalar(0.08);
    this.spawnGroundRing(actor.root.position, ringColor, Math.max(1.4, (actor.model?.radius ?? 0.7) * 2.3), 0.65);
    this.fxTasks.push({
      elapsed: 0,
      duration: 0.48,
      step: (t) => {
        const s = Math.max(0.06, targetScale * easeOutBack(t));
        actor.root.scale.setScalar(s);
      },
      done: () => {
        actor.root.scale.setScalar(targetScale);
        actor.syncLabel();
      },
    });
  }

  /** Animates an existing 3D actor hopping and pulsing when its population is boosted or booms. */
  private animateBoostPulse(actor: Actor): void {
    if (this.reducedMotion() || this.detached) return;
    const baseScale = actor.doc.scale || 1;
    const baseY = this.engine.groundAt(actor.root.position.x, actor.root.position.z) + (actor.doc.lift ?? 0);
    this.fxTasks.push({
      elapsed: 0,
      duration: 0.44,
      step: (t) => {
        const arc = Math.sin(t * Math.PI);
        actor.root.scale.setScalar(baseScale * (1 + 0.2 * arc));
        if (actor.def.loco !== 'sessile') {
          actor.root.position.y = baseY + arc * 0.32;
        }
      },
      done: () => {
        actor.root.scale.setScalar(baseScale);
        if (actor.def.loco !== 'sessile') {
          actor.root.position.y = baseY;
        }
        actor.syncLabel();
      },
    });
  }

  /** Animates a 3D predator lunging/charging toward a 3D prey actor during predation events. */
  private animatePredationLunge(hunter: Actor, prey?: Actor): void {
    if (!prey || this.reducedMotion() || this.detached) return;
    const start = hunter.root.position.clone();
    const target = prey.root.position.clone();
    const dx = target.x - start.x;
    const dz = target.z - start.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.4) return;

    hunter.root.rotation.y = Math.atan2(dx, dz);
    const travel = Math.min(dist * 0.45, 4.2);
    const destX = start.x + (dx / dist) * travel;
    const destZ = start.z + (dz / dist) * travel;

    this.fxTasks.push({
      elapsed: 0,
      duration: 0.58,
      step: (t) => {
        // Lunge forward over first 65%, settle slightly on impact.
        const k = t < 0.65 ? t / 0.65 : 1 - (t - 0.65) * 0.25;
        const x = start.x + (destX - start.x) * k;
        const z = start.z + (destZ - start.z) * k;
        const groundY = this.engine.groundAt(x, z);
        const hop = hunter.def.loco === 'fly' ? 0 : Math.sin(Math.min(1, t / 0.65) * Math.PI) * 0.35;
        hunter.root.position.set(x, groundY + (hunter.doc.lift ?? 0) + hop, z);
      },
      done: () => {
        this.spawnGroundRing(prey.root.position, '#f87171', 1.8, 0.5);
      },
    });
  }

  setHudInset(bottomPx: number, rightPx = 0): void {
    if (!this.detached) {
      this.engine.setViewInset(bottomPx, rightPx);
    }
  }

  focusSpecies(speciesId: string): void {
    const list = this.cohorts.get(speciesId);
    if (list?.length) {
      const lead = list[0];
      this.spawnGroundRing(lead.root.position, '#fde047', 2.2, 0.7);
      this.engine.focusActor(lead.id, 0.65);
    } else {
      this.engine.frameCamera();
    }
  }

  overviewCamera(): void {
    if (!this.detached) this.engine.frameCamera();
  }

  async syncState(state: FoodFightState, _events: TurnEvent[]): Promise<void> {
    if (this.detached) return;
    if (this.syncing) {
      this.queued = { state, events: _events };
      return;
    }
    this.syncing = true;
    try {
      // Anything still waiting from the previous turn's recap disappears now.
      this.flushPendingRemovals();
      const spawned = await this.applyBoardCohorts(state);
      this.lastSpawned = spawned;
    } finally {
      this.syncing = false;
      if (this.queued && !this.detached) {
        const next = this.queued;
        this.queued = null;
        void this.syncState(next.state, next.events);
      } else {
        // Beats requested while new actors were still loading play now that they exist.
        for (const q of this.beatQueue.splice(0)) this.playBeat(q.state, q.beat);
      }
    }
  }

  /** Removes the deferred actors of one species (or every species) with a shrink-dissolve. */
  flushPendingRemovals(speciesId?: string): void {
    const ids = speciesId ? [speciesId] : [...this.pendingRemovals.keys()];
    for (const id of ids) {
      const list = this.pendingRemovals.get(id);
      if (!list) continue;
      for (const a of list) this.shrinkAndRemoveActor(a);
      this.pendingRemovals.delete(id);
    }
  }

  private deferRemoval(speciesId: string, actor: Actor): void {
    const list = this.pendingRemovals.get(speciesId) ?? [];
    list.push(actor);
    this.pendingRemovals.set(speciesId, list);
  }

  private resolveVisualAssetId(speciesId: string): string | null {
    if (!isVirtualSpecies(speciesId)) return speciesId;
    const under = !!this.engine.env.underwater || this.engine.doc?.biome === 'reef' || this.engine.doc?.biome === 'kelp';
    if (speciesId === 'ff:algae') return under ? 'plant/seagrass' : 'water/water-lilies';
    if (speciesId === 'ff:plankton') return under ? 'plant/seagrass' : null;
    return null;
  }

  private async applyBoardCohorts(state: FoodFightState): Promise<Map<string, Actor[]>> {
    const budget = this.engine.quality === 'low' ? 36 : this.engine.quality === 'medium' ? 52 : 66;
    const activeSpecies = Object.values(state.board).filter((s) => s.pop > 0);
    const perSpeciesCap = activeSpecies.length > 10 ? 4 : 6;
    const newlySpawned = new Map<string, Actor[]>();

    // Extinct species stay on stage until the recap beat that explains their disappearance.
    const activeIds = new Set(activeSpecies.map((s) => s.id));
    for (const [id, actors] of [...this.cohorts.entries()]) {
      if (!activeIds.has(id)) {
        for (const a of actors) this.deferRemoval(id, a);
        this.cohorts.delete(id);
      }
    }

    let totalVisual = [...this.cohorts.values()].reduce((s, list) => s + list.length, 0);

    for (const sp of activeSpecies) {
      if (this.detached) return newlySpawned;
      const assetId = this.resolveVisualAssetId(sp.id);
      if (!assetId) continue;
      const def = getDef(assetId);
      if (!def) continue;

      const desired = clamp(Math.ceil(sp.pop / 3), 1, perSpeciesCap);
      const current = this.cohorts.get(sp.id) ?? [];

      while (current.length > desired) {
        const removed = current.pop();
        if (removed) {
          this.deferRemoval(sp.id, removed);
          totalVisual--;
        }
      }

      const freshActors: Actor[] = [];
      while (current.length < desired && totalVisual < budget) {
        const near = current[0]?.root.position;
        const pos = this.engine.findSpot(def, near);
        const targetScale = isVirtualSpecies(sp.id) ? 0.72 : 0.92 + Math.random() * 0.16;
        const doc: ActorDoc = {
          id: uid('ff'),
          asset: def.id,
          name: `${sp.name} (${sp.pop})`,
          params: {},
          pos: [pos.x, pos.y, pos.z],
          rotY: (Math.random() - 0.5) * Math.PI * 2,
          scale: targetScale,
          lift: this.engine.defaultLift(def),
          grounded: true,
          label: { show: current.length === 0, text: `${sp.emoji} ${sp.name} · ${sp.pop}` },
        };
        const spawned = await this.engine.spawnTemp(doc, def);
        if (this.detached) {
          if (spawned) this.engine.removeActor(spawned.id, false);
          return newlySpawned;
        }
        if (spawned) {
          this.speciesByActorId.set(spawned.id, sp.id);
          const isTotem = state.seats.some((s) => s.totemId === sp.id);
          this.animateSpawnBounce(spawned, targetScale, isTotem ? '#fde047' : '#4ade80');
          current.push(spawned);
          freshActors.push(spawned);
          totalVisual++;
        } else {
          break;
        }
      }
      if (freshActors.length) newlySpawned.set(sp.id, freshActors);

      if (current.length > 0) {
        const lead = current[0];
        const diff = state.turnIndex > 0 ? sp.pop - sp.prevPop : 0;
        const deltaTag = diff > 0 ? ` ▲+${diff}` : diff < 0 ? ` ▼${diff}` : '';
        lead.doc.label = { show: true, text: `${sp.emoji} ${sp.name} · ${sp.pop}${deltaTag}` };
        lead.syncLabel();
        for (const a of current) {
          this.speciesByActorId.set(a.id, sp.id);
          if (sp.foodRatio <= 0.05 && sp.role !== 'producer' && sp.role !== 'decomposer') {
            a.setTint('#ef4444', 0.35);
          } else {
            a.setTint(null, 0);
          }
          if (sp.keystoneTurns > 0) a.setGlow('#f59e0b', 0.38);
          else if (sp.shieldTurns > 0) a.setGlow('#3b82f6', 0.35);
          else if (sp.mutualistActive) a.setGlow('#10b981', 0.26);
          else a.setGlow(null);
        }
      }

      this.cohorts.set(sp.id, current);
    }

    return newlySpawned;
  }

  /** First visible actor of a species, including actors held back for a pending removal. */
  private actorFor(speciesId: string | undefined): Actor | undefined {
    if (!speciesId) return undefined;
    return this.cohorts.get(speciesId)?.[0] ?? this.pendingRemovals.get(speciesId)?.[0];
  }

  /**
   * Plays the 3D animation for one Turn Recap beat. The recap UI calls this as each beat starts,
   * so the habitat and the on-screen narration always show the same moment.
   */
  playBeat(state: FoodFightState, beat: RecapBeat): void {
    if (this.detached) return;
    if (this.syncing) {
      this.beatQueue.push({ state, beat });
      return;
    }
    const soundOn = this.soundEnabled();
    let cameraTargetPos: THREE.Vector3 | null = null;

    if (beat.kind === 'score') {
      this.flushPendingRemovals();
      return;
    }

    const ev = beat.event;
    if (ev.envPatch) {
      this.engine.setEnv(ev.envPatch, false);
    }

    if ((ev.kind === 'introduce' || ev.kind === 'boost') && ev.speciesId) {
      const actors = this.cohorts.get(ev.speciesId);
      const fresh = this.lastSpawned.get(ev.speciesId) ?? [];
      const lead = fresh[0] ?? actors?.[0];
      if (actors && ev.kind === 'boost') {
        const freshSet = new Set(fresh);
        for (const a of actors) {
          if (!freshSet.has(a)) this.animateBoostPulse(a);
        }
      }
      if (lead && ev.delta && ev.delta > 0) {
        lead.say(`${ev.kind === 'introduce' ? '✨ New!' : '⬆️'} +${ev.delta}`, 2.6);
        lead.play('roar') || lead.play('peck') || lead.play('hop') || lead.play('graze');
        const isTotem = state.seats.some((s) => s.totemId === ev.speciesId);
        this.spawnGroundRing(lead.root.position, isTotem ? '#fde047' : '#4ade80', 2.4, 0.8);
        cameraTargetPos = lead.root.position;
      }
      if (soundOn) {
        const call = !isVirtualSpecies(ev.speciesId) ? animalCallFor(ev.speciesId) : null;
        playSound(call ?? 'pop');
      }
    } else if (ev.kind === 'boom' && ev.speciesId) {
      const lead = this.actorFor(ev.speciesId);
      if (lead) {
        for (const a of this.cohorts.get(ev.speciesId) ?? [lead]) this.animateBoostPulse(a);
        lead.say(`💚 Thriving +${ev.delta ?? 1}`, 2.2);
        this.spawnGroundRing(lead.root.position, '#86efac', 2, 0.7);
        cameraTargetPos = lead.root.position;
      }
      if (soundOn) playSound('pop');
    } else if (ev.kind === 'eat' && ev.speciesId) {
      const hunter = this.actorFor(ev.speciesId);
      const prey = this.actorFor(ev.preyId);
      const preyDef = ev.preyId ? getDef(ev.preyId) : undefined;
      if (hunter) {
        this.animatePredationLunge(hunter, prey);
        hunter.play('roar') || hunter.play('graze') || hunter.play('peck');
        hunter.say(`🍽️ Ate ${preyDef?.name ?? 'prey'}!`, 2.5);
      }
      if (prey && ev.delta) {
        prey.say(`💥 ${ev.delta} eaten`, 2.5);
      }
      cameraTargetPos = (prey ?? hunter)?.root.position ?? null;
      // Prey individuals that were eaten vanish right after the lunge lands.
      if (ev.preyId) {
        const preyId = ev.preyId;
        this.after(0.6, () => this.flushPendingRemovals(preyId));
      }
      if (soundOn) playSound('munch');
    } else if (ev.kind === 'starve' && ev.speciesId) {
      const lead = this.actorFor(ev.speciesId);
      if (lead) {
        lead.play('sit');
        lead.say(`🥀 Starving (${ev.delta ?? -1})`, 2.4);
        this.spawnGroundRing(lead.root.position, '#f59e0b', 1.8, 0.7);
        cameraTargetPos = lead.root.position;
      }
      const sid = ev.speciesId;
      this.after(0.8, () => this.flushPendingRemovals(sid));
    } else if (ev.kind === 'extinct' && ev.speciesId) {
      const lead = this.actorFor(ev.speciesId);
      if (lead) {
        lead.say('💀 Gone!', 1.8);
        cameraTargetPos = lead.root.position;
      }
      const sid = ev.speciesId;
      this.after(0.5, () => this.flushPendingRemovals(sid));
      if (soundOn) playSound('whoosh');
    } else if (ev.kind === 'recycle' && ev.speciesId) {
      const lead = this.actorFor(ev.speciesId);
      if (lead) {
        lead.say(`♻️ +${ev.delta ?? 0} nutrients`, 2.2);
        this.spawnGroundRing(lead.root.position, '#a16207', 1.8, 0.7);
      }
    } else if (ev.kind === 'power' && ev.speciesId) {
      const lead = this.actorFor(ev.speciesId);
      if (lead) {
        const isKeystone = ev.power === 'keystone';
        this.animateBoostPulse(lead);
        lead.say(isKeystone ? '🌟 Keystone!' : '🛡️ Adapted!', 2.6);
        this.spawnGroundRing(lead.root.position, isKeystone ? '#fbbf24' : '#38bdf8', 2.6, 0.8);
        cameraTargetPos = lead.root.position;
      }
      if (soundOn) playSound('chime');
    } else if (ev.kind === 'wildcard') {
      const ringColor =
        ev.wildcardId?.includes('rain') || ev.wildcardId?.includes('storm')
          ? '#38bdf8'
          : ev.wildcardId?.includes('fire') || ev.wildcardId?.includes('drought')
            ? '#fb923c'
            : ev.wildcardId?.includes('blizzard')
              ? '#e0f2fe'
              : '#4ade80';
      let ringCount = 0;
      for (const list of this.cohorts.values()) {
        if (!list.length || ringCount >= 6) break;
        this.spawnGroundRing(list[0].root.position, ringColor, 2.5, 0.9);
        if (ringCount === 0) {
          list[0].say('🎲 Wild Event!', 2.4);
        }
        ringCount++;
      }
      if (soundOn) {
        playSound(ev.envPatch?.weather === 'storm' ? 'thunder' : ev.delta && ev.delta > 0 ? 'chime' : 'whoosh');
      }
    }

    // Gently pan the camera's look-target toward this beat's subject so the action stays in view.
    if (cameraTargetPos && !this.reducedMotion()) {
      this.engine.centerOn(cameraTargetPos, 0.65);
    }
  }

  /** Runs `fn` after `seconds` on the frame clock (cancelled automatically on detach). */
  private after(seconds: number, fn: () => void): void {
    this.fxTasks.push({ elapsed: 0, duration: seconds, step: () => {}, done: () => { if (!this.detached) fn(); } });
  }
}
