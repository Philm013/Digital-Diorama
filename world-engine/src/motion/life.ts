import * as THREE from 'three';
import type { BuiltModel, RigNode } from '../assets/builder.ts';
import { byItself, drive, driveTo, setNode, swing, type Setting } from './drivers.ts';

/**
 * What a model does by itself where it stands: an animal breathes and looks about, the tail and the feelers of a small
 * one swing, the wind turns a vane and the sails of a mill, water runs, a fire flickers. `step` takes it on from frame to
 * frame; `pose` puts it where it is at a moment, the same each time that moment is asked for, for pictures and films;
 * `rest` puts it back as it was built.
 */
export class Life {
  readonly model: BuiltModel;
  /** whether anything of it moves by itself */
  readonly lively: boolean;
  /** a number of its own, so that two of a kind don't move alike */
  private phase: number;
  private mixer: THREE.AnimationMixer | null = null;
  private idle: THREE.AnimationAction | null = null;
  /** its joints as they were built */
  private built: { node: THREE.Object3D; position: THREE.Vector3; quaternion: THREE.Quaternion; scale: THREE.Vector3 }[];
  constructor(model: BuiltModel, phase = 0) {
    this.model = model; this.phase = phase;
    const clip = model.clips.find((c) => c.name === 'idle') ?? model.clips.find((c) => c.name === 'perch');
    if (clip) { this.mixer = new THREE.AnimationMixer(model.raw); this.idle = this.mixer.clipAction(clip); }
    this.lively = !!clip || !!model.update || model.rig.some((r) => !r.driver || byItself(r));
    this.built = model.rig.filter((r) => !r.pose).map(({ node }) => ({ node, position: node.position.clone(), quaternion: node.quaternion.clone(), scale: node.scale.clone() }));
  }
  private breathe(time: number | null, dt: number) {
    const { idle, mixer } = this;
    if (!idle || !mixer) return;
    const { duration } = idle.getClip(), at = (t: number) => (duration > 0 ? ((t % duration) + duration) % duration : 0);
    if (!idle.isRunning()) { idle.reset().play(); idle.time = at(this.phase); }
    if (time !== null) idle.time = at(time + this.phase);
    mixer.update(dt);
  }
  private joints(t: number, move: (r: RigNode) => void) { for (const r of this.model.rig) if (r.driver) move(r); else setNode(r, swing(r, t)); }
  private where(at?: Partial<Setting>): Setting { return { yaw: 0, phase: this.phase, x: 0, z: 0, ...at }; }

  /** `dt` seconds on, to the time `t` */
  step(dt: number, t: number, at?: Partial<Setting>) {
    const here = this.where(at);
    this.breathe(null, dt);
    this.model.update?.(t);
    this.joints(t, (r) => drive(r, dt, here));
  }
  /** as it is at the time `t` */
  pose(t: number, at?: Partial<Setting>) {
    const here = this.where(at);
    this.breathe(t, 0);
    this.model.update?.(t);
    this.joints(t, (r) => driveTo(r, t, here));
  }
  rest() {
    this.mixer?.stopAllAction();
    for (const r of this.model.rig) if (r.pose) setNode(r, r.base);
    for (const { node, position, quaternion, scale } of this.built) { node.position.copy(position); node.quaternion.copy(quaternion); node.scale.copy(scale); }
  }
}
