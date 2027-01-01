import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { AssetDef } from 'world-engine/assets/types';
import type { BuiltModel } from 'world-engine/assets/builder';
import { footingOf } from 'world-engine/world/placed';
import type { ActorDoc } from './types';
import { clamp, cloneMaterial, rng, wrapAngle } from 'world-engine/core/util';
import { turnWeights } from 'world-engine/motion/turnBlend';
import { LegIK, type FeetFrame, type LegSpec } from 'world-engine/motion/legIK';
import { drive, setNode, swing } from 'world-engine/motion/drivers';

export interface WorldQuery {
  groundAt(x: number, z: number): number;
  waterAt(x: number, z: number): number | null;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  time: number;
  night?: number;
  /** whoever walks about in the world: doors open for them */
  walker?: THREE.Vector3 | null;
  /** the water under something that floats, as it is drawn: its height and slopes (null while that is not known) */
  afloat?(key: unknown, x: number, z: number, reach: number): { y: number; sx: number; sz: number } | null;
  /** something touches the water: `r` metres wide, pushing its surface down by `amp` (m) */
  touch?(x: number, z: number, r: number, amp: number): void;
  /** something falls into the water, or leaps out of it (`power` 0 … 1) */
  splash?(x: number, z: number, power: number): void;
}

const DEG = Math.PI / 180;
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
let haloTex: THREE.Texture | null = null;
function haloTexture() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  return haloTex;
}

export type AmbientState = 'idle' | 'move' | 'circle' | 'swim';

/** a bone a turn bends: its bind pose, the axis it turns about in its parent's frame, and its shares of the spine's
 * bend, the head's look and the tail's trailing curve */
interface TurnBone { bone: THREE.Object3D; axis: THREE.Vector3; bend: number; look: number; trail: number }

/** a walk's turning clips (see turnBlend.ts): the angle they turn a cycle, and each side's clips */
interface TurnSet { angle: number; L: Record<'turn' | 'curl' | 'arc', THREE.AnimationAction>; R: Record<'turn' | 'curl' | 'arc', THREE.AnimationAction> }
const TURN_LAYERS = ['turn', 'curl', 'arc'] as const;

export class Actor {
  doc: ActorDoc;
  def: AssetDef;
  root = new THREE.Group();
  model?: BuiltModel;
  /** a building on a large land: its simple shell for afar, and the whole of it once it has been built */
  shell: BuiltModel | null = null;
  full: BuiltModel | null = null;
  mixer?: THREE.AnimationMixer;
  actions = new Map<string, THREE.AnimationAction>();
  current?: THREE.AnimationAction;
  currentName = '';
  /** clip forced by a script (null → automatic) */
  forcedClip: string | null = null;
  clipSpeed = 1;
  /** bones/rig nodes posed by scripts: name → degrees */
  holds = new Map<string, number>();
  private holdBones = new Map<string, THREE.Object3D | null>();
  /**
   * The bones posed on top of the clips (the turn's bend, the lean, the feet, scripts' holds), each with its pose as the
   * clips last left it. three.js writes a bone only when the clips' value for it changes, so before the mixer runs each
   * goes back to that pose (else a bone the clips hold still would keep last frame's bend, or a reset to rest), and
   * after it runs the poses are read again.
   */
  private posed = new Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }>();
  label?: CSS2DObject;
  labelSelected = false;
  toothpick?: THREE.Mesh;
  bubble?: CSS2DObject;
  private bubbleTimer = 0;
  ring?: THREE.Mesh;
  // motion bookkeeping
  velocity = new THREE.Vector3();
  private lastPos = new THREE.Vector3();
  /** where it was, and how turned and how large, when what stands on it was last brought along (see Placing) */
  readonly stood = { p: new THREE.Vector3(), yaw: 0, s: 1 };
  speedSmoothed = 0;
  /** a quicker speed estimate, for gait playback rates */
  private speedFast = 0;
  private relFast = 0;
  /** true while a script is steering this actor (ambient life pauses) */
  scripted = false;
  /** it goes along a road or a railway: the engine's Transit moves it */
  riding = false;
  ambientEnabled = true;
  ambient: AmbientState = 'idle';
  private ambientTimer = 1 + Math.random() * 3;
  private ambientTarget = new THREE.Vector3();
  /** ambient walking speed, eased in and out */
  private moveV = 0;
  /** the rate the steering turns at (rad/s, positive to the left), eased in and out like moveV */
  private turnV = 0;
  /** heading change (rad/s, positive to the left), measured each frame like the speed; a quicker estimate for gait rates */
  yawRate = 0;
  private yawFast = 0;
  private lastYaw = 0;
  /** how far it went the way it faces since the last frame, in metres at its real size: its wheels roll by it */
  private ahead = 0;
  /** world heading the head turns toward: where it is walking, what a script watches, a glance aside (null: ahead) */
  private lookHeading: number | null = null;
  /** seconds left of a glance aside while idle */
  private glance = 0;
  /** the sideways bend of spine, neck and tail, the head's look and the lean into a turn, eased each frame (rad) */
  private bendNow = 0;
  private lookNow = 0;
  private leanNow = 0;
  private trailNow = 0;
  private turnBones: TurnBone[] = [];
  /** the walk's turning clips, played in step with it (null: the model has none) */
  private turnSet: TurnSet | null = null;
  /** the turning clips' shares of the walk and which way they turn, set while it walks */
  private turnShare = { turn: 0, curl: 0, arc: 0 };
  private turnLeft = true;
  /** how far the walk has faded in (1) or out (0), read after each mixer update (a fade started this frame reads 0) */
  private walkFade = 0;
  private leanBone: TurnBone | null = null;
  /** places a rigged mammal's feet: planted while they bear weight, on the ground under them (null: no legs to place) */
  private feet: LegIK | null = null;
  /** standing on the ground on its own feet (not swimming, flying, lifted or set up on something), set as it follows the
   * ground */
  private standing = false;
  /** the slope a walker without placed feet lies along: its pitch (nose up) and roll (left side up), eased (rad) */
  private slopePitch = 0;
  private slopeRoll = 0;
  private feetFrame: FeetFrame = { mode: 'off', moving: false, down: [], swing: [], fx: 0, fz: 1, held: this.holds };
  /** lying or sitting down to rest: 1 while down, 2 while getting up */
  private resting = 0;
  private home = new THREE.Vector3();
  private circlePhase = Math.random() * Math.PI * 2;
  private R = rng(Math.floor(Math.random() * 1e9));
  /** current height above ground for flyers / depth for swimmers */
  lift = 0;
  airborne = false;
  tinted = false;
  private ownMaterials = false;
  private gaitPhase = 0;
  hidden = false;
  /** clones created by scripts are temporary */
  isClone = false;
  cloneOf?: string;
  baseScale = 1;
  dying = 0;
  /** fireflies (and glowing fungi) light up after dark */
  get glowAtNight() { return this.def.id === 'wild/firefly' || this.def.id === 'fungi/ghost-mycena'; }
  private lastBlink = -1;
  private halo?: THREE.Sprite;
  private setHalo(color: string, size: number, alpha: number) {
    if (!this.halo) {
      this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.halo.name = 'halo';
      this.halo.renderOrder = 5;
      this.root.add(this.halo);
    }
    const s = this.root.scale.x || 1;
    this.halo.position.set(0, (this.model?.height ?? 0.3) * 0.6 / s, 0);
    this.halo.scale.setScalar(size / s);
    (this.halo.material as THREE.SpriteMaterial).opacity = alpha;
    this.halo.visible = alpha > 0.01;
  }

  constructor(doc: ActorDoc, def: AssetDef) {
    this.doc = doc;
    this.def = def;
    this.root.name = 'actor:' + doc.id;
    this.root.userData.actorId = doc.id;
    this.applyDocTransform();
  }

  get id() { return this.doc.id; }
  get name() { return this.doc.name; }
  get height() { return (this.model?.height ?? 1) * this.root.scale.y; }
  /** what is drawn of it (only once its model is there), and the parts of that which turn on hinges: for what is put on it (the engine's Places) */
  get body() { return this.model!.object; }
  get joints() { return this.model?.joints; }
  /** it keeps the height it was put at: on something else, or on legs of its own (see Placed) */
  get raised() { return this.doc.grounded === false; }
  get radius() { return (this.model?.radius ?? 0.5) * this.root.scale.x; }
  get isFlyer() { return this.def.loco === 'fly'; }
  get isSwimmer() { return this.def.loco === 'swim' || this.def.water === 'column'; }
  /** in water deep enough to swim (swimmers only; set as the actor follows the ground) */
  wet = false;
  get moves() { return this.def.loco !== 'sessile' && this.def.loco !== 'scenery'; }
  /** goes about by itself: what lives does unless it is told not to, a vehicle on the ground only if it is told to */
  get roams() { return this.moves && (this.def.family === 'vehicle' && !((this.doc.lift ?? 0) > 0.3) ? this.doc.ambient === true : this.doc.ambient !== false); }
  /** needs joints of its own, to turn its wheels or its rotor: someone steers it, or it goes about */
  get driven() { return !!this.doc.scripts || this.isClone || (this.def.family === 'vehicle' && this.roams); }
  /** the model's length at its real size (model units: metres for the rigs), for the pace of its turns */
  private get realLength() { const m = this.model; return m ? Math.max(0.02, m.length / m.exhibitScale) : 1; }
  /**
   * How fast the animal turns on the spot, stepping round (rad/s). With turning clips, it steps round a little quicker
   * than its relaxed walk (a horse turns a quarter turn in about 2 s, its feet planted as it goes); otherwise, like a
   * pendulum's, the tempo of a turn goes with √(g / length): a mouse whips round, an elephant takes its time.
   */
  get pivotRate() {
    const ts = this.turnSet;
    if (this.def.loco === 'drive') return 0.8;
    if (ts) return (1.3 * ts.angle) / ts.L.turn.getClip().duration;
    return clamp(0.6 * Math.sqrt(9.81 / this.realLength), 0.6, 6);
  }
  /** the pace it goes about at, m/s: what its asset says, or for a rigged mammal its own natural walk */
  get cruise() {
    const walk = this.def.speed === undefined ? this.gaitMeta('walk')?.speed : undefined;
    return this.def.speed ?? (walk ? 1.8 * walk * Math.sqrt(this.model!.exhibitScale) : 1);
  }
  /** the tightest circle it walks round (world units): about half its body length, more for what steers with its wheels */
  get turnRadius() { return Math.max(0.05, this.radius * (this.def.loco === 'drive' ? 1.3 : 1)); }

  applyDocTransform() {
    const d = this.doc;
    this.root.position.set(d.pos[0], d.pos[1], d.pos[2]);
    this.root.rotation.y = d.rotY;
    this.lastYaw = d.rotY;
    this.feet?.reset();
    this.root.scale.setScalar(d.scale);
    this.baseScale = d.scale;
    this.lift = d.lift ?? 0;
    this.home.copy(this.root.position);
    this.lastPos.copy(this.root.position);
    this.root.visible = !d.hidden;
    this.stand();
  }
  /** from here on what stands on it goes along with it */
  stand() { this.stood.p.copy(this.root.position); this.stood.yaw = this.root.rotation.y; this.stood.s = this.root.scale.x; }

  setModel(m: BuiltModel) {
    if (this.model) {
      this.root.remove(this.model.object);
      this.mixer?.stopAllAction();
    }
    this.model = m;
    this.root.add(m.object);
    this.actions.clear();
    this.current = undefined;
    this.currentName = '';
    this.ownMaterials = false;
    this.tinted = false;
    this.holdBones.clear();
    this.posed.clear();
    this.resting = 0;
    this.turnSet = null;
    this.walkFade = 0;
    if (m.clips.length) {
      this.mixer = new THREE.AnimationMixer(m.raw);
      // (the walk's turning clips are layers of the walk, not clips of their own to choose)
      const layers = new Map<string, THREE.AnimationAction>();
      for (const c of m.clips) (c.userData?.turn ? layers : this.actions).set(c.name, this.mixer.clipAction(c));
      const side = (d: 'L' | 'R') => Object.fromEntries(TURN_LAYERS.map((n) => [n, layers.get(n + d)])) as TurnSet['L'];
      if (this.actions.has('walk') && TURN_LAYERS.every((n) => layers.has(n + 'L') && layers.has(n + 'R'))) {
        this.turnSet = { angle: Math.abs(Number(layers.get('turnL')!.getClip().userData.turn)), L: side('L'), R: side('R') };
        for (const a of layers.values()) { a.weight = 0; a.play(); }
      }
      this.play(this.idleClip(), 0);
    } else this.mixer = undefined;
    this.findTurnBones(m);
    const legs = m.raw.userData.legs as LegSpec[] | undefined, walk = this.gaitMeta('walk');
    this.feet = m.skinned && legs?.length && walk ? new LegIK(m.raw, legs, walk.hipH) : null;
    if (this.feet && !this.feet.ok) this.feet = null;
    for (const o of [...this.turnBones.map((b) => b.bone), this.leanBone?.bone, ...(this.feet?.bones ?? [])]) if (o) this.pose(o);
    this.slopePitch = this.slopeRoll = 0;
    m.object.traverse((o) => { o.userData.actorId = this.doc.id; });
    this.updateRing();
    this.syncLabel();
  }

  /** adds a bone to those posed on top of the clips (see `posed`) */
  private pose(o: THREE.Object3D) { if (!this.posed.has(o)) this.posed.set(o, { q: o.quaternion.clone(), p: o.position.clone() }); }

  /* ---------- clips ---------- */
  get clipNames() { return [...this.actions.keys()]; }
  idleClip() {
    if (this.actions.has('idle')) return 'idle';
    if (this.actions.has('perch')) return 'perch';
    return this.clipNames[0] ?? '';
  }
  play(name: string, fade = 0.25, timeScale = 1) {
    const a = this.actions.get(name);
    if (!a) return false;
    if (this.current === a) { a.timeScale = timeScale * this.clipSpeed; return true; }
    a.reset();
    // (a gait sets off from the phase its rig gives, where its planted feet stand nearest their places at rest)
    const start = Number(a.getClip().userData?.start ?? 0);
    if (start && !this.gaitMeta(this.currentName)) a.time = start * a.getClip().duration;
    a.setEffectiveWeight(1);
    a.timeScale = timeScale * this.clipSpeed;
    const loops = a.getClip().userData?.loop as boolean | undefined, once = loops === undefined ? name === 'roar' || name === 'peck' || name === 'hop' : !loops;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    a.clampWhenFinished = once;
    a.play();
    if (this.current && fade > 0) {
      // (a gait fading out into a standing clip holds its pose, so its planted feet don't keep walking back under a
      // stopped animal)
      if (this.gaitMeta(this.currentName) && !this.gaitMeta(name)) this.current.timeScale = 0;
      this.current.crossFadeTo(a, fade, false);
    }
    else if (this.current) this.current.stop();
    this.current = a;
    this.currentName = name;
    return true;
  }

  /* ---------- labels & bubbles ---------- */
  syncLabel() {
    const show = !!this.doc.label?.show;
    const text = this.doc.label?.text?.trim() || this.doc.name;
    if (!show) {
      if (this.label) { this.root.remove(this.label); this.label.element.remove(); this.label = undefined; }
      if (this.toothpick) { this.root.remove(this.toothpick); this.toothpick.geometry.dispose(); (this.toothpick.material as THREE.Material).dispose(); this.toothpick = undefined; }
      return;
    }
    const s = this.root.scale.x || 1;
    const floating = this.def.loco === 'fly' && (this.doc.lift ?? 0) > 0.3 || this.isSwimmer || this.def.water === 'surface';
    const h = (this.model?.height ?? 1) + (floating ? 0.25 : 0.55) / s;
    const off = floating ? 0 : ((this.model?.halfWidth ?? 0.3) + 0.18 / s);
    if (floating && this.toothpick) { this.root.remove(this.toothpick); this.toothpick.geometry.dispose(); (this.toothpick.material as THREE.Material).dispose(); this.toothpick = undefined; }
    if (!floating && !this.toothpick) {
      this.toothpick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#d9b77e', roughness: 0.8 }));
      this.toothpick.castShadow = true;
      this.toothpick.name = 'toothpick';
      this.toothpick.userData.actorId = this.doc.id;
      this.root.add(this.toothpick);
    }
    if (this.toothpick) {
      this.toothpick.position.set(off, 0, 0);
      this.toothpick.scale.set(1 / s, h, 1 / s);
    }
    if (!this.label) {
      const el = document.createElement('div');
      el.className = 'dd-flag';
      el.dataset.actorId = this.doc.id;
      this.label = new CSS2DObject(el);
      this.label.center.set(0, 1);
      this.root.add(this.label);
    }
    this.label.element.dataset.actorId = this.doc.id;
    this.label.element.textContent = text;
    this.label.element.classList.toggle('dd-flag-selected', this.labelSelected);
    this.label.center.set(floating ? 0.5 : 0, 1);
    this.label.position.set(off, h, 0);
  }

  setLabelSelected(on: boolean) {
    this.labelSelected = on;
    this.label?.element.classList.toggle('dd-flag-selected', on);
  }

  say(text: string, seconds = 0, think = false) {
    if (!text) { this.clearBubble(); return; }
    if (!this.bubble) {
      const el = document.createElement('div');
      el.className = 'dd-bubble';
      el.dataset.actorId = this.doc.id;
      this.bubble = new CSS2DObject(el);
      this.bubble.center.set(0.5, 1);
      this.root.add(this.bubble);
    }
    const el = this.bubble.element;
    el.dataset.actorId = this.doc.id;
    el.textContent = text;
    el.classList.toggle('think', think);
    this.bubble.position.set(0, (this.model?.height ?? 1) + 0.25 / (this.root.scale.x || 1), 0);
    this.bubbleTimer = seconds > 0 ? seconds : Infinity;
  }
  clearBubble() {
    if (this.bubble) { this.root.remove(this.bubble); this.bubble.element.remove(); this.bubble = undefined; }
  }

  /* ---------- selection ring ---------- */
  setSelected(on: boolean) {
    if (on && !this.ring) {
      this.ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.95, depthTest: false }));
      this.ring.renderOrder = 10;
      this.ring.name = 'selection-ring';
      this.root.add(this.ring);
      this.updateRing();
    } else if (!on && this.ring) {
      this.root.remove(this.ring);
      this.ring.geometry.dispose();
      (this.ring.material as THREE.Material).dispose();
      this.ring = undefined;
    }
  }
  updateRing() {
    if (!this.ring) return;
    const r = Math.max(0.25, (this.model?.radius ?? 0.5) * 1.15);
    this.ring.scale.setScalar(r);
    this.ring.position.y = 0.04 / (this.root.scale.x || 1);
  }

  /* ---------- looks ---------- */
  private ensureOwnMaterials() {
    if (this.ownMaterials || !this.model) return;
    this.model.object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material) {
        m.material = Array.isArray(m.material) ? m.material.map(cloneMaterial) : cloneMaterial(m.material);
      }
    });
    this.ownMaterials = true;
  }
  setTint(color: string | null, amount = 0.65) {
    if (!this.model) return;
    this.ensureOwnMaterials();
    const c = new THREE.Color(color ?? '#ffffff');
    const white = new THREE.Color('#ffffff');
    this.model.object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const sm = mat as THREE.MeshStandardMaterial;
        if (sm.color) sm.color.copy(white).lerp(c, color ? amount : 0);
      }
    });
    this.tinted = !!color;
  }
  setGlow(color: string | null, intensity = 0.8) {
    if (!this.model) return;
    this.ensureOwnMaterials();
    this.model.object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const sm = mat as THREE.MeshStandardMaterial;
        if (sm.emissive) { sm.emissive.set(color ?? '#000000'); sm.emissiveIntensity = color ? intensity : 1; }
      }
    });
  }
  setOpacity(alpha: number) {
    if (!this.model) return;
    this.ensureOwnMaterials();
    this.model.object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        mat.transparent = alpha < 0.999 || mat.userData.wasTransparent;
        if (mat.userData.wasTransparent === undefined) mat.userData.wasTransparent = mat.transparent && alpha >= 0.999;
        (mat as THREE.MeshStandardMaterial).opacity = alpha;
      }
    });
  }

  /** set a rig joint (skinned bone or pivot) to an angle in degrees; null releases it */
  setRig(name: string, deg: number | null) {
    if (deg === null) { this.holds.delete(name); return; }
    this.holds.set(name, deg);
  }
  get rigNames(): string[] {
    const names = new Set<string>();
    for (const n of this.model?.joints ?? []) names.add(n);
    if (this.model?.skinned) {
      this.model.raw.traverse((o) => { if ((o as THREE.Bone).isBone && /^(Head|Neck1|Jaw|Tail1?|Tail|EarL|EarR|HumerusL|HumerusR|ArmL|ArmR|Trunk1|ThighL|ThighR|Chest|Hips)$/.test(o.name)) names.add(o.name); });
    }
    return [...names];
  }

  /* ---------- per frame ---------- */
  update(dt: number, t: number, world: WorldQuery, live: boolean) {
    const m = this.model;
    if (!m) return;
    // ambient life (only when nothing else steers us)
    if (live && this.ambientEnabled && !this.scripted && !this.riding) {
      if (this.roams) this.runAmbient(dt, world);
      else if (!this.moves && this.doc.ambient !== false) this.runSessile(dt);
    }
    if (this.scripted && this.resting) this.resting = 0;
    // ground following
    if (!this.riding) this.followGround(world);
    // velocity estimate → automatic gait
    _v.subVectors(this.root.position, this.lastPos);
    _v.y = 0;
    const sp = dt > 0 ? _v.length() / dt : 0, heading = this.root.rotation.y;
    this.ahead = _v.length() > Math.max(1.2, 2 * this.radius) ? 0 : (_v.x * Math.sin(heading) + _v.z * Math.cos(heading)) / Math.max(1e-3, this.root.scale.x * m.exhibitScale);
    this.speedSmoothed += (sp - this.speedSmoothed) * Math.min(1, dt * 6);
    // The playback rate follows a quicker estimate of the speed (about 50 ms behind) than the gait choice does (about
    // 170 ms), so planted feet don't slide as an animal sets off or stops.
    this.speedFast += (sp - this.speedFast) * Math.min(1, dt * 20);
    this.lastPos.copy(this.root.position);
    // the heading's rate, the same way (a jump of more than half a radian in a frame is a placement, not a turn)
    const dYaw = wrapAngle(this.root.rotation.y - this.lastYaw);
    this.lastYaw = this.root.rotation.y;
    const w = dt > 0 && Math.abs(dYaw) < 0.5 ? dYaw / dt : 0;
    if (this.placedAnew(_v.length(), dYaw)) this.feet?.reset();
    this.yawRate += (w - this.yawRate) * Math.min(1, dt * 6);
    this.yawFast += (w - this.yawFast) * Math.min(1, dt * 20);
    const scale = this.root.scale.x * m.exhibitScale;
    // A turn on the spot steps too: the feet, about 0.3 body lengths from the middle, sweep round at the turn's rate
    // times that distance, which the gait takes with the ground speed.
    const footR = 0.3 * this.realLength;
    const rel = Math.hypot(this.speedSmoothed / Math.max(0.2, scale), this.yawRate * footR);
    this.relFast = Math.hypot(this.speedFast / Math.max(0.2, scale), this.yawFast * footR);
    if (this.mixer) {
      if (!this.forcedClip) this.autoClip(rel);
      // a gait chosen by a script still keeps its feet planted while the animal moves (and steps at its own pace in place)
      else if (this.currentName === this.forcedClip && this.gaitMeta(this.forcedClip)) {
        if (rel > 0.02) this.playGait(this.forcedClip, this.relFast); else this.play(this.forcedClip, 0.25, 1);
      }
      for (const [name] of this.holds) if (!this.holdBones.has(name)) {
        const b = m.raw.getObjectByName(name) ?? null;
        this.holdBones.set(name, b);
        if (b) this.pose(b);
      }
      if (this.turnSet) this.stepTurnLayers(scale, this.forcedClip === 'walk' && rel <= 0.02);
      for (const [o, k] of this.posed) { o.quaternion.copy(k.q); o.position.copy(k.p); }
      this.mixer.update(dt);
      for (const [o, k] of this.posed) { k.q.copy(o.quaternion); k.p.copy(o.position); }
      if (this.turnSet) { const w = this.actions.get('walk')!; this.walkFade = w.isScheduled() && w.weight > 0 ? w.getEffectiveWeight() / w.weight : 0; }
      for (const [name, deg] of this.holds) {
        const b = this.holdBones.get(name);
        if (b) b.quaternion.multiply(_q.setFromAxisAngle(this.boneAxis(name), deg * DEG));
      }
      // (the feet are read as the clip has them before the turn bends and leans the body, and placed after)
      this.feet?.capture(this.root);
      if (this.turnBones.length) this.bendIntoTurn(dt, this.speedSmoothed / Math.max(0.2, scale));
      if (this.feet) this.placeFeet(dt, world);
    }
    if (!this.feet && !this.riding) this.lieAlongGround(dt, world);
    if (m.rig.length) this.animateRig(dt, t, rel, world);
    m.update?.(t);
    if (this.glowAtNight && world.night !== undefined) {
      const fungus = this.def.category === 'fungi';
      const dark = THREE.MathUtils.smoothstep(world.night, 0.3, 0.8);
      const blink = fungus ? dark * (0.75 + 0.25 * Math.sin(t * 1.3 + this.circlePhase)) : dark * (Math.sin(t * 3.1 + this.circlePhase * 7) > 0.15 ? 1 : 0.08);
      if (Math.abs(blink - this.lastBlink) > 0.02) {
        if (!fungus) this.setGlow(blink > 0.1 ? '#d8ff6a' : null, 2.2 * blink);
        this.setHalo(fungus ? '#7dff5a' : '#e6ff7a', fungus ? 1.1 : 0.7, blink * (fungus ? 0.7 : 0.95));
        this.lastBlink = blink;
      }
    }
    if (this.bubble && this.bubbleTimer !== Infinity) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) this.clearBubble();
    }
  }

  /**
   * Blends the walk with its turning clips (turnBlend.ts), in step, so its planted feet stay put however it moves: the
   * pace and the rate of turn (both measured, the quick estimates) set the cycle rate and the shares. The layers take
   * the walk's own weight as it fades in or out, so they come and go with it.
   */
  private stepTurnLayers(scale: number, stationaryForcedWalk: boolean) {
    const ts = this.turnSet!, walk = this.actions.get('walk')!, meta = this.gaitMeta('walk');
    const fade = this.walkFade;
    if (this.currentName === 'walk' && meta) {
      const W = stationaryForcedWalk ? { rate: 0, walk: 1, arc: 0, curl: 0, turn: 0 }
        : turnWeights(this.speedFast / Math.max(0.2, scale) / meta.stride, Math.abs(this.yawFast) / ts.angle);
      walk.timeScale = (stationaryForcedWalk ? 1 : this.pace('walk', W.rate * walk.getClip().duration)) * this.clipSpeed;
      // (the weights are normalised, so a sliver of walk is as good as none, and leaves its fade to read)
      walk.weight = Math.max(1e-3, W.walk);
      for (const n of TURN_LAYERS) this.turnShare[n] = W[n];
      this.turnLeft = this.yawFast >= 0;
    }
    for (const side of ['L', 'R'] as const) for (const n of TURN_LAYERS) {
      const a = ts[side][n];
      a.time = walk.time;
      a.timeScale = walk.timeScale;
      a.weight = (side === 'L') === this.turnLeft ? this.turnShare[n] * fade : 0;
    }
  }

  /**
   * The bones a turn bends, on skinned animals with hips and a head (mammals, lizards and crocodiles, turtles, frogs, a
   * bird's neck). Spine, neck and head take shares of the bend that grow toward the front (a bird's body is rigid, so
   * only its neck bends), and the neck and head take the look; the tail trails round the curve, and the root leans into
   * a fast turn. Each bends about the body's vertical (the lean: forward) axis as its parent sees it in the bind pose, so
   * a rig whose bones are not lined up with the body bends the same way. A tail bone swings sideways about the axis
   * square to its own length instead, so a tail held out curves round the turn and a hanging one swings with it.
   */
  private findTurnBones(m: BuiltModel) {
    this.turnBones = [];
    this.leanBone = null;
    this.bendNow = this.lookNow = this.leanNow = this.trailNow = 0;
    const fam = this.def.family, raw = m.raw;
    if (!m.skinned || !m.clips.length || !(fam === 'mammal' || fam === 'reptile' || fam === 'bird')) return;
    const get = (n: string) => raw.getObjectByName(n);
    if (!get('Hips') || !get('Head')) return;
    raw.updateMatrixWorld(true);
    const rawQ = raw.getWorldQuaternion(new THREE.Quaternion());
    const make = (bone: THREE.Object3D, dir: THREE.Vector3, bend: number, look: number, trail = 0): TurnBone => {
      const parentQ = bone.parent ? bone.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
      const axis = dir.clone().applyQuaternion(rawQ).applyQuaternion(parentQ.invert()).normalize();
      return { bone, axis, bend, look, trail };
    };
    const up = new THREE.Vector3(0, 1, 0);
    // [bone, share of the bend, share of the look]; a rig has only some of them, and the shares it has are scaled to 1
    const AXIAL: [string, number, number][] = fam === 'bird'
      ? [['Neck1', 0.45, 0.3], ['Neck2', 0.35, 0.35], ['Head', 0.2, 0.35]]
      : [['Spine', 0.12, 0], ['Spine1', 0.1, 0], ['Spine2', 0.12, 0], ['Chest', 0.14, 0], ['Neck', 0.24, 0.55], ['Neck1', 0.14, 0.3],
        ['Neck2', 0.14, 0.35], ['Neck3', 0.1, 0.2], ['Head', 0.08, 0.35]];
    const found = AXIAL.map(([n, b, l]) => [get(n), b, l, n] as const).filter(([o]) => o);
    const sumB = found.reduce((a, [, b]) => a + b, 0) || 1, sumL = found.reduce((a, [, , l]) => a + l, 0) || 1;
    // (a walk's turning clips curve the spine themselves, with the legs solved under it, so only the neck and head bend
    // here: bending the spine on top would carry the planted forefeet sideways)
    const clipSpine = !!this.turnSet;
    for (const [o, b, l, n] of found) if (!(clipSpine && /^(Spine|Chest)/.test(n))) this.turnBones.push(make(o!, up, b / sumB, l / sumL));
    if (fam !== 'bird') {
      const tail: THREE.Object3D[] = [];
      for (let i = 1; i < 30; i++) { const o = get('Tail' + i); if (!o) break; tail.push(o); }
      const toBody = rawQ.clone().invert(), side = new THREE.Vector3(1, 0, 0);
      const at = tail.map((o) => o.getWorldPosition(new THREE.Vector3()));
      tail.forEach((o, i) => {
        const along = i + 1 < at.length ? at[i + 1].clone().sub(at[i]) : i > 0 ? at[i].clone().sub(at[i - 1]) : new THREE.Vector3(0, 0, -1).applyQuaternion(rawQ);
        // turning this way about along × side moves the bone toward the animal's left
        const axis = along.applyQuaternion(toBody).normalize().cross(side);
        if (axis.length() > 0.3) this.turnBones.push(make(o, axis, 0, 0, 0.5 / tail.length));
      });
    }
    const root = get('Root');
    if (root) this.leanBone = make(root, new THREE.Vector3(0, 0, 1), 0, 0);
  }

  /**
   * Bends the body into the turn it is making: the spine and neck curve with the turn's rate (fully at the animal's own
   * pivot rate), the head looks toward where it is heading, the tail follows the curve a moment later, and at speed the
   * body leans in. A runner on two legs leans as far as the turn's sideways acceleration tips it (tan lean = v·ω / g,
   * with v its ground speed at its real size); four legs hold most of that, so a quadruped leans a little over half as
   * far, and stepping round on the spot is no curve at all.
   */
  private bendIntoTurn(dt: number, v: number) {
    const k = Math.min(1, dt * 6);
    const bendT = clamp(this.yawRate / this.pivotRate, -1, 1) * 0.45;
    const lookT = this.lookHeading === null ? 0 : clamp(wrapAngle(this.lookHeading - this.root.rotation.y), -1.05, 1.05) * 0.8;
    const maxLean = this.airborne ? 0.35 : 0.2;
    const leanT = -clamp(Math.atan((v * this.yawRate) / 9.81) * (this.def.family === 'mammal' || this.def.family === 'reptile' ? 0.6 : 1), -maxLean, maxLean);
    this.bendNow += (bendT - this.bendNow) * k;
    this.lookNow += (lookT - this.lookNow) * Math.min(1, dt * 4);
    this.leanNow += (leanT - this.leanNow) * k;
    this.trailNow += (bendT - this.trailNow) * Math.min(1, dt * 2.5);
    for (const b of this.turnBones) {
      const a = b.bend * this.bendNow + b.look * this.lookNow + b.trail * this.trailNow;
      if (Math.abs(a) > 1e-4) b.bone.quaternion.premultiply(_q.setFromAxisAngle(b.axis, a));
    }
    if (this.leanBone && Math.abs(this.leanNow) > 1e-4) this.leanBone.bone.quaternion.premultiply(_q.setFromAxisAngle(this.leanBone.axis, this.leanNow));
  }

  /** sets a rigged mammal's feet on the ground under it, planted while they bear its weight (legIK.ts) */
  private placeFeet(dt: number, world: WorldQuery) {
    const h = this.root.rotation.y, f = this.feetFrame;
    f.mode = !this.standing ? 'off' : this.rests(this.currentName) ? 'lie' : 'stand';
    f.moving = !!this.gaitMeta(this.currentName);
    this.stance(f);
    f.fx = Math.sin(h); f.fz = Math.cos(h);
    this.feet!.solve(dt, world.groundAt, f);
  }

  /**
   * How far each leg bears weight in the clips playing, each clip's share by its weight: a gait clip's foot while its
   * stance lasts (the clip's userData.feet), every foot in a standing clip. And how long until the gait clip playing
   * most sets each foot down.
   */
  private stance(f: FeetFrame) {
    const n = (this.model!.raw.userData.legs as unknown[]).length, down = f.down;
    down.length = f.swing.length = n;
    down.fill(0);
    let sum = 0, most: THREE.AnimationAction | null = null, mostW = 0;
    const phase = (a: THREE.AnimationAction) => (((a.time / a.getClip().duration) % 1) + 1) % 1;
    const add = (a: THREE.AnimationAction) => {
      if (!a.isScheduled()) return;
      const w = a.getEffectiveWeight();
      if (!(w > 1e-4)) return;
      const feet = a.getClip().userData?.feet as [number, number][] | undefined, u = phase(a);
      for (let i = 0; i < n; i++) {
        const s = feet?.[i];
        down[i] += w * (!s ? 1 : (s[0] <= s[1] ? u >= s[0] && u < s[1] : u >= s[0] || u < s[1]) ? 1 : 0);
      }
      sum += w;
      if (feet && w > mostW) { most = a; mostW = w; }
    };
    for (const a of this.actions.values()) add(a);
    if (this.turnSet) for (const side of [this.turnSet.L, this.turnSet.R]) for (const k of TURN_LAYERS) add(side[k]);
    for (let i = 0; i < n; i++) down[i] = sum > 0 ? down[i] / sum : 1;
    const g = most as THREE.AnimationAction | null, feet = g?.getClip().userData.feet as [number, number][] | undefined;
    const rate = g ? Math.abs(g.getEffectiveTimeScale()) : 0;
    for (let i = 0; i < n; i++) {
      const s = feet?.[i];
      f.swing[i] = g && s && rate > 1e-3 ? ((((s[0] - phase(g)) % 1) + 1) % 1) * g.getClip().duration / rate : 0;
    }
  }

  /**
   * A walker without placed feet (a lizard, a tortoise, a frog, a beetle) lies along the ground: it pitches and rolls
   * with the slope under it, measured across its length and breadth, about the middle of its footprint. Birds stand
   * upright on their legs, so they stay level, as does anything set in place.
   */
  private lieAlongGround(dt: number, world: WorldQuery) {
    const m = this.model!, loco = this.def.loco;
    let pitch = 0, roll = 0;
    // (what floats tips with the water: see float)
    if (this.def.water === 'surface') return;
    if (this.standing && this.def.family !== 'bird' && (loco === 'walk' || loco === 'crawl' || loco === 'slither' || loco === 'hop' || loco === 'drive')) {
      const p = this.root.position, h = this.root.rotation.y, a = 0.4 * m.length * this.root.scale.x, b = 0.5 * a;
      const fx = Math.sin(h), fz = Math.cos(h), lx = fz, lz = -fx;
      pitch = clamp(Math.atan2(world.groundAt(p.x + fx * a, p.z + fz * a) - world.groundAt(p.x - fx * a, p.z - fz * a), 2 * a), -0.7, 0.7);
      roll = clamp(Math.atan2(world.groundAt(p.x + lx * b, p.z + lz * b) - world.groundAt(p.x - lx * b, p.z - lz * b), 2 * b), -0.5, 0.5);
    }
    const k = Math.min(1, dt * 8);
    this.slopePitch += (pitch - this.slopePitch) * k;
    this.slopeRoll += (roll - this.slopeRoll) * k;
    if (Math.abs(this.slopePitch) + Math.abs(this.slopeRoll) < 1e-4) this.slopePitch = this.slopeRoll = 0;
    m.object.rotation.x = -this.slopePitch;
    m.object.rotation.z = this.slopeRoll;
  }

  /**
   * One frame of walking toward (tx, tz) the way an animal does, not on a turntable. It turns toward the target
   * briskly (about 2.5 times the angle left each second) but no tighter than it can walk round (`turnRadius`) at the
   * pace it is going, and it slows down the further it has to turn: lined up it walks at full pace, a quarter turn
   * off it nearly stops, and with the target behind it it steps round on the spot at up to its `pivotRate` (the gait
   * plays at the pace the feet sweep round, so the legs step; a rigged mammal's walk blends with its turning clips, so its
   * feet stay planted). So a U-turn is a step round and a tight curve, then a straight walk; at a run it swings wide. The
   * head looks toward the target first. `agility` speeds the turn up (a startled animal whips round). Moves the actor
   * and returns the distance left to `stop` short of the target.
   */
  steerTo(tx: number, tz: number, speed: number, dt: number, stop = 0, agility = 1) {
    const p = this.root.position;
    const dx = tx - p.x, dz = tz - p.z, left = Math.hypot(dx, dz) - stop;
    if (left <= 0.02 || speed <= 0) { this.moveV = 0; this.turnV = 0; return Math.max(0, left); }
    const heading = Math.atan2(dx, dz), diff = wrapAngle(heading - this.root.rotation.y);
    this.lookHeading = heading;
    const R = this.turnRadius / agility, pivot = this.pivotRate * agility;
    const arrive = clamp(left / Math.max(1e-3, speed * 0.6), 0.25, 1);
    const wantV = speed * arrive * clamp(Math.cos(diff), 0.15, 1);
    this.moveV += (wantV - this.moveV) * Math.min(1, dt * 3);
    // As tight as it can walk round at this pace, plus a step round on the spot that grows as it slows down; at a run no
    // tighter than its feet can grip, about half a g sideways (ω = a / v at its real size), so it swings wide at speed.
    const real = this.moveV / Math.max(1e-3, this.root.scale.x * (this.model?.exhibitScale ?? 1));
    const cap = Math.min(this.moveV / R + pivot * clamp(1 - this.moveV / speed, 0, 1), (0.5 * 9.81) / Math.max(1e-3, real));
    const wantW = clamp(2.5 * agility * diff, -cap, cap);
    this.turnV += (wantW - this.turnV) * Math.min(1, dt * 6 * agility);
    const turn = this.turnV * dt;
    this.root.rotation.y += Math.abs(turn) > Math.abs(diff) ? diff : turn;
    const step = Math.min(left, this.moveV * dt);
    p.x += Math.sin(this.root.rotation.y) * step;
    p.z += Math.cos(this.root.rotation.y) * step;
    return left - step;
  }

  /** turns the head toward a point (a script's animal watching what it follows), or ahead again with null */
  lookToward(x: number | null, z = 0) {
    const p = this.root.position;
    this.lookHeading = x === null ? null : Math.atan2(x - p.x, z - p.z);
  }

  /** whether a clip ends in a pose to rest in: sitting or lying down */
  private rests(clip: string) { return !!this.actions.get(clip)?.getClip().userData?.rests; }
  /** lies down, or where it can only sit, sits */
  lieDown(fade = 0.4) { const clip = ['lie', 'sit'].find((c) => this.rests(c)); if (clip) this.play(clip, fade); return clip ?? null; }

  /** gets up after resting: the clip that sat or laid it down played back from its end */
  private getUp() {
    const a = this.actions.get(this.currentName);
    if (!a || !this.rests(this.currentName)) { this.resting = 0; return; }
    a.enabled = true;
    a.paused = false;
    a.timeScale = -this.clipSpeed;
    if (a.time <= 0) a.time = a.getClip().duration;
    this.resting = 2;
    this.ambientTimer = a.getClip().duration / Math.max(0.1, this.clipSpeed) + 0.1;
  }

  private boneAxis(name: string) {
    if (/^Ear|^Humerus/.test(name)) return new THREE.Vector3(0, 0, 1);
    if (/^Head$|^Tail/.test(name) && this.def.family === 'mammal' && name.startsWith('Tail')) return new THREE.Vector3(0, 1, 0);
    if (name === 'Head' && this.def.family === 'bird') return new THREE.Vector3(0, 1, 0);
    return new THREE.Vector3(1, 0, 0);
  }

  private autoClip(rel: number) {
    const has = (n: string) => this.actions.has(n);
    // (birds, and flying insects with a wingbeat clip: flap or glide in the air, walk on the ground)
    if (this.def.family === 'bird' || (this.isFlyer && has('flap'))) {
      if (this.airborne) {
        if (has('glide') && rel > 3 && Math.sin(performance.now() / 2300 + this.circlePhase) > 0.35) this.play('glide', 0.4);
        else this.play('flap', 0.25, clamp(0.8 + rel * 0.05, 0.8, 1.6));
      } else {
        // A bird's walk plants its feet and carries its stride, so it plays at the rate the feet need, starting and
        // stopping (like the mammals) at a share of its own pace.
        const walk = this.gaitMeta('walk'), cur = this.currentName;
        const start = walk ? (walk.speed ?? 1) * (cur === 'walk' ? 0.08 : 0.12) : 0.12;
        if (rel > start) {
          if (walk) this.playGait('walk', this.relFast, 0.2);
          else this.play(has('walk') ? 'walk' : 'hop', 0.2, clamp(rel * 1.2, 0.6, 2.2));
        } else if (cur === 'flap' || cur === 'glide' || cur === 'walk' || cur === 'hop' || !cur) this.play(this.idleClip(), 0.35);
      }
      return;
    }
    // A swimmer in the water swims (the herp rig's swim clip: tail sculling, legs folded or flippers beating), at the
    // rate its stroke carries it; on land it walks.
    const swim = this.wet ? this.gaitMeta('swim') : null;
    if (swim) {
      if (rel > (swim.speed ?? 0.5) * 0.06) this.playGait('swim', this.relFast, 0.35);
      else if (this.currentName === 'swim' || !this.currentName) this.play(this.idleClip(), 0.5);
      return;
    }
    if (this.gaitByStride(rel)) return;
    if (rel < 0.08) {
      if (['walk', 'trot', 'gallop'].includes(this.currentName) || !this.currentName) this.play(this.idleClip(), 0.35);
    } else if (rel < 1.1 || !has('trot')) this.play('walk', 0.25, clamp(rel / 0.75, 0.5, 2));
    else if (rel < 2.4 || !has('gallop')) this.play('trot', 0.25, clamp(rel / 1.6, 0.6, 1.8));
    else this.play('gallop', 0.25, clamp(rel / 3.2, 0.7, 1.6));
  }

  /** stride metadata of a gait clip (rigged mammals: distance per cycle and the hip height it was timed for) */
  private gaitMeta(name: string) {
    const ud = this.actions.get(name)?.getClip().userData as { stride?: number; speed?: number; hipH?: number } | undefined;
    return ud?.stride && ud.hipH ? (ud as { stride: number; speed?: number; hipH: number }) : null;
  }

  /**
   * play a gait clip at the rate that carries its planted feet back at ground speed `rel`, so they don't slide (down to a
   * tenth of the clip's own speed, so a slow walk keeps its feet planted too)
   */
  private playGait(name: string, rel: number, fade = 0.15) {
    const m = this.gaitMeta(name), a = this.actions.get(name);
    if (!m || !a) return this.play(name, fade);
    return this.play(name, fade, this.pace(name, (rel * a.getClip().duration) / m.stride));
  }
  /** the rate a gait can be played at: a leap takes its time in the air, however little ground it covers, so hops get shorter, not slower */
  private pace(gait: string, rate: number) { return clamp(rate, this.actions.get(gait)!.getClip().userData.gait === 'hop' ? 0.55 : 0.1, 3.2); }

  /**
   * Gaits for clips that carry stride metadata (the rigged mammals): picked by Froude number v²/(g·h), which is how
   * animals of every size change gait — walk below about 0.5, trot to about 2.5, gallop above (switching back a
   * little lower, so a steady speed never flickers between two gaits) — and played at the speed the feet need.
   */
  private gaitByStride(rel: number) {
    const walk = this.gaitMeta('walk');
    if (!walk) return false;
    const cur = this.currentName, moving = cur === 'walk' || cur === 'trot' || cur === 'gallop';
    const vWalk = walk.speed ?? Math.sqrt(0.2 * 9.81 * walk.hipH);
    // (an animal moving at more than a tenth of its walking pace walks, slowly, rather than gliding in its idle)
    if (rel < vWalk * (moving ? 0.08 : 0.12)) {
      if (moving || !cur) this.play(this.idleClip(), 0.35);
      return true;
    }
    const fr = (rel * rel) / (9.81 * walk.hipH);
    const toTrot = cur === 'trot' || cur === 'gallop' ? 0.42 : 0.5, toGallop = cur === 'gallop' ? 2.0 : 2.5;
    let want = fr < toTrot || !this.actions.has('trot') ? 'walk' : 'trot';
    if (want === 'trot' && fr >= toGallop && this.actions.has('gallop')) want = 'gallop';
    this.playGait(want, this.relFast);
    return true;
  }

  private animateRig(dt: number, t: number, rel: number, world: WorldQuery) {
    const moving = rel > 0.08, stroke = this.model!.legStroke;
    // Pivot legs step at the cadence whose back-swing keeps pace with the ground (half a cycle per stroke, within
    // 2-30 rad/s), so short legs don't skid; hoppers keep a fixed beat.
    const cadence = stroke && this.def.loco !== 'hop' ? clamp((Math.PI * rel) / stroke, 2, 30) : 6 + rel * 4;
    this.gaitPhase += dt * (moving ? cadence : 0);
    const flying = this.airborne || (this.isFlyer && moving), v = dt > 0 ? this.ahead / dt : 0;
    // (its front wheels point along the circle it is on, its rear wheels about 0.6 of its length behind them)
    const ride = this.def.family === 'vehicle' ? { ahead: this.ahead, turn: this.yawFast * dt, bend: Math.atan2(0.6 * this.realLength * this.yawFast, Math.max(0.3, Math.abs(v))) / DEG * (v < 0 ? -1 : 1), going: moving, aloft: this.airborne } : undefined;
    for (const r of this.model!.rig) {
      if (r.pose) r.hold = this.holds.get(r.name) ?? null;
      else if (this.holds.has(r.name)) { setNode(r, this.holds.get(r.name)!); continue; }
      if (r.driver) { drive(r, dt, { yaw: this.root.rotation.y, phase: this.circlePhase, x: this.root.position.x, z: this.root.position.z, walker: world.walker, ride }); continue; }
      setNode(r, swing(r, t, { moving, flying, gait: this.gaitPhase }));
    }
    // a little body bob while walking for models without leg rigs
    if (moving && this.moves && !this.model!.rig.some((r) => r.role === 'leg') && !flying && this.def.loco !== 'swim' && this.def.family !== 'vehicle') {
      this.model!.object.position.y = Math.abs(Math.sin(this.gaitPhase)) * 0.04 * (this.model!.height);
    } else this.model!.object.position.y *= 0.8;
  }

  followGround(world: WorldQuery) {
    const p = this.root.position, { loco, water } = this.def, still = loco === 'scenery' || loco === 'sessile';
    this.standing = false;
    if (this.doc.grounded === false && !this.scripted && this.ambient === 'idle' && (loco !== 'fly' || this.lift < 0.05)) return;
    const f = footingOf(this.def, { x: p.x, z: p.z, yaw: this.root.rotation.y, lift: still ? this.doc.lift ?? 0 : this.lift, tall: this.height, long: (this.model?.length ?? 0) * this.root.scale.x }, world);
    this.airborne = f.how === 'flies';
    if (f.how === 'floats') { this.float(world, f.water, f.ground); this.disturb(world, f.water); return; }
    if (!still || this.doc.grounded !== false) p.y = f.y;
    if (still || water === 'bed') return;
    if (this.isSwimmer) this.wet = f.how === 'swims';
    this.standing = f.how === 'stands' && (this.isSwimmer || this.lift < 0.02);
    if (!this.airborne) this.disturb(world, f.water);
  }

  /** rides the water: up and down with it, tipping with the waves under its length and breadth */
  private float(world: WorldQuery, w: number | null, g: number) {
    const p = this.root.position, m = this.model, f = w === null ? null : world.afloat?.(this, p.x, p.z, clamp(this.radius * 0.7, 0.15, 5));
    p.y = f ? f.y : w ?? g;
    if (!m) return;
    const s = Math.sin(this.root.rotation.y), c = Math.cos(this.root.rotation.y);
    this.slopePitch += ((f ? Math.atan(f.sx * s + f.sz * c) : 0) - this.slopePitch) * 0.2;
    this.slopeRoll += ((f ? Math.atan(f.sx * c - f.sz * s) : 0) - this.slopeRoll) * 0.2;
    m.object.rotation.x = -this.slopePitch;
    m.object.rotation.z = this.slopeRoll;
  }

  /** where it last left a ring on the water, and whether it stood in the surface then (null: not known yet) */
  private ringAt = { x: 1e9, z: 1e9 };
  private through: boolean | null = null;
  /** … and when it may splash again */
  private splashed = 0;
  /** leaves rings on the water where it moves through the surface, comes up or dives */
  private disturb(world: WorldQuery, w: number | null) {
    if (!world.touch) return;
    const p = this.root.position, h = this.height, r = clamp(this.radius * 0.5, 0.05, 0.8), through = w !== null && p.y < w - 0.015 && p.y + h * 0.9 > w;
    if (through !== this.through) {
      if (this.through !== null && w !== null) {
        world.touch(p.x, p.z, r * 1.3, clamp(h * 0.05, 0.008, 0.09));
        if (h > 0.12 && world.time > this.splashed) { this.splashed = world.time + 1.5; world.splash?.(p.x, p.z, clamp(h * 0.25, 0.04, 0.8)); }
      }
      this.through = through;
    }
    if (through && Math.hypot(p.x - this.ringAt.x, p.z - this.ringAt.z) > Math.max(0.14, r * 0.55)) {
      world.touch(p.x, p.z, r * 0.7, clamp(0.006 + h * 0.012, 0.006, 0.045));
      this.ringAt.x = p.x; this.ringAt.z = p.z;
    }
  }

  /* ---------- ambient behaviour ---------- */
  private pickTarget(world: WorldQuery, radius: number) {
    const b = world.bounds;
    for (let k = 0; k < 12; k++) {
      const a = this.R() * Math.PI * 2, d = (0.35 + this.R() * 0.65) * radius;
      const x = clamp(this.home.x + Math.cos(a) * d, b.minX + 0.8, b.maxX - 0.8);
      const z = clamp(this.home.z + Math.sin(a) * d, b.minZ + 0.8, b.maxZ - 0.8);
      const w = world.waterAt(x, z), g = world.groundAt(x, z);
      const wet = w !== null && w - g > this.height * 0.5;
      if ((this.isSwimmer ? wet : !wet || this.def.wades) && !this.cliffTo(world, x, z)) {
        this.ambientTarget.set(x, 0, z);
        return true;
      }
    }
    return false;
  }

  /** whether the way there leads up or down a cliff */
  private cliffTo(world: WorldQuery, x: number, z: number) {
    const p = this.root.position, n = Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.5);
    let g = world.groundAt(p.x, p.z);
    for (let k = 1; k <= n; k++) {
      const h = world.groundAt(p.x + ((x - p.x) * k) / n, p.z + ((z - p.z) * k) / n);
      if (Math.abs(h - g) > 0.7) return true;
      g = h;
    }
    return false;
  }

  /**
   * An animal fixed in place (an anemone, a fan worm, a clam) now and then plays its other clips — feeding, or drawing
   * in as if something passed overhead — once through, then settles back into its idle.
   */
  private runSessile(dt: number) {
    if (!this.mixer) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    const idle = this.idleClip();
    if (this.currentName !== idle) { this.play(idle, 0.6); this.ambientTimer = 6 + this.R() * 10; return; }
    const extra = ['peck', 'alert'].filter((n) => this.actions.has(n));
    if (extra.length && this.R() < 0.5) {
      const name = extra[Math.floor(this.R() * extra.length)];
      this.play(name, 0.4);
      this.ambientTimer = this.actions.get(name)!.getClip().duration + 0.3;
    } else this.ambientTimer = 5 + this.R() * 8;
  }

  /** the way round it goes: turned about where the water ends */
  private circleWay = 1;
  /** goes round its home: after a point that runs ahead of it on a winding course of this reach, inside the box and wherever `free` lets it go */
  private roundHome(world: WorldQuery, dt: number, reach: number, spd: number, free: (x: number, z: number) => boolean = () => true) {
    const p = this.root.position, b = world.bounds, long = 2 * this.radius, side = long / 2 + 0.3, wide = b.maxX - b.minX, deep = b.maxZ - b.minZ;
    const r = Math.max(0.3, Math.min(reach, (wide / 2 - side) / 1.2, deep / 2 - side));
    const cx = clamp(this.home.x, Math.min(b.minX + side + r * 1.2, b.minX + wide / 2), Math.max(b.maxX - side - r * 1.2, b.minX + wide / 2));
    const cz = clamp(this.home.z, Math.min(b.minZ + side + r, b.minZ + deep / 2), Math.max(b.maxZ - side - r, b.minZ + deep / 2));
    const at = (a: number) => ({ x: cx + Math.cos(a) * r * 1.2, z: cz + Math.sin(a * 0.8) * r });
    let to = at(this.circlePhase);
    for (let k = 0; k < 24 && !free(to.x, to.z); k++) to = at((this.circlePhase += 0.7 * this.circleWay));
    if (Math.hypot(to.x - p.x, to.z - p.z) < 0.4 + 0.7 * long) {
      const phase = this.circlePhase + (this.circleWay * dt * spd * 1.5) / r, next = at(phase);
      if (free(next.x, next.z)) { this.circlePhase = phase; to = next; } else this.circleWay = -this.circleWay;
    }
    // small ones turn quickly, large ones swing round
    const off = wrapAngle(Math.atan2(to.x - p.x, to.z - p.z) - this.root.rotation.y), most = dt * clamp(3 / Math.max(long, 0.1), 0.7, 4);
    this.root.rotation.y += clamp(off, -most, most);
    const go = dt * spd * (0.35 + 0.65 * Math.max(0, Math.cos(off))), x = p.x + Math.sin(this.root.rotation.y) * go, z = p.z + Math.cos(this.root.rotation.y) * go;
    if (free(x, z)) { p.x = clamp(x, b.minX + side, Math.max(b.minX + side, b.maxX - side)); p.z = clamp(z, b.minZ + side, Math.max(b.minZ + side, b.maxZ - side)); }
    // (no way ahead: it turns where it is, and when it looks the way it wanted to go and there is none, it goes elsewhere)
    else if (Math.abs(off) < 0.3) this.circlePhase += 0.7 * this.circleWay;
  }

  /** climbs or sinks gently toward a height, staying this far over the ground here and just ahead, and under `top` */
  private rise(world: WorldQuery, dt: number, y: number, over: number, top: number) {
    const p = this.root.position, yaw = this.root.rotation.y, far = 2 * this.radius + 0.8, g = world.groundAt(p.x, p.z);
    const low = Math.max(g, world.groundAt(p.x + Math.sin(yaw) * far, p.z + Math.cos(yaw) * far)) + over;
    this.lift = p.y + (clamp(y, low, Math.max(low, top)) - p.y) * Math.min(1, dt * 1.2) - g;
  }

  /** somebody on the road waits for it: where it stands and idles, it gets up and goes elsewhere */
  makeWay() { if (this.ambient === 'idle' && !this.scripted) this.inTheWay = true; }
  private inTheWay = false;

  private runAmbient(dt: number, world: WorldQuery) {
    const p = this.root.position;
    const loco = this.def.loco;
    const sc = this.root.scale.x * (this.model?.exhibitScale ?? 1);
    // (how wide it circles goes by how large it is in the scene: small things are shown many times their size)
    const long = 2 * this.radius;
    if (loco === 'fly' && (this.doc.lift ?? 0) > 0.3) {
      // birds & flying insects circle lazily above their home at about their placed height
      const small = this.height < 0.5, base = this.doc.lift ?? 1, fast = this.def.speed ?? 2;
      this.roundHome(world, dt, 0.5 + 1.2 * fast + long, fast * (small ? 0.6 : 0.5));
      this.rise(world, dt, world.groundAt(this.home.x, this.home.z) + base * (1 + 0.25 * Math.sin(world.time * (small ? 0.7 : 0.3) + this.circlePhase)), Math.min(base * 0.5, 1.5), 1e4);
      this.ambient = 'circle';
      return;
    }
    if (this.isSwimmer) {
      const w = world.waterAt(p.x, p.z), g = world.groundAt(p.x, p.z), room = Math.max(0.3, this.height * 1.2);
      if (w === null || w - g <= room) return;
      this.roundHome(world, dt, 0.8 + 1.3 * long, (this.def.speed ?? 0.8) * 0.5, (x, z) => { const l = world.waterAt(x, z); return l !== null && l - world.groundAt(x, z) > room; });
      // it keeps to the height it was given, over whatever rises ahead of it (without one, half way up)
      const placed = this.doc.lift ?? 0, at = placed > 0.05 ? world.groundAt(this.home.x, this.home.z) + placed : g + (w - g) * 0.45;
      this.rise(world, dt, at + Math.min(0.25, (w - g) * 0.08) * Math.sin(world.time * 0.4 + this.circlePhase), this.height * 0.6 + 0.15, w - this.height);
      this.ambient = 'swim';
      return;
    }
    if (loco === 'drive' && this.def.water === 'surface') {
      // a boat goes round on its water, where there is room for the whole of its hull; in the shallows and on land it lies still
      const r = this.radius * 0.8, deep = Math.min(0.8, this.height * 0.4);
      const free = (x: number, z: number) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([u, v]) => { const w = world.waterAt(x + u, z + v); return w !== null && w - world.groundAt(x + u, z + v) > deep; });
      this.ambient = free(p.x, p.z) ? 'swim' : 'idle';
      if (this.ambient === 'swim') this.roundHome(world, dt, 2 + 3 * long, (this.def.speed ?? 3) * 0.5, free);
      return;
    }
    // walkers / crawlers / hoppers
    this.ambientTimer -= dt;
    if (this.ambient === 'idle') {
      this.turnV = 0;
      if (this.inTheWay && this.resting !== 2) {
        this.inTheWay = false;
        if (this.resting) this.getUp(); else if (this.pickTarget(world, 3 + this.radius * 4)) { this.ambient = 'move'; this.ambientTimer = 12; }
        return;
      }
      // now and then it glances aside for a moment, every few seconds on average: the head turns, the body stays put
      if (this.glance > 0) this.glance -= dt;
      else if (!this.resting && this.turnBones.length && this.R() < dt * 0.2) {
        this.glance = 1.2 + this.R() * 1.8;
        this.lookHeading = this.root.rotation.y + (this.R() < 0.5 ? -1 : 1) * (0.45 + this.R() * 0.6);
      } else this.lookHeading = null;
      if (this.resting) {
        if (this.ambientTimer > 0) return;
        if (this.resting === 1) this.getUp();
        else { this.resting = 0; this.play(this.idleClip(), 0.3); this.ambientTimer = 1 + this.R() * 2; }
        return;
      }
      if (this.ambientTimer <= 0) {
        // now and then a mammal sits or lies down for a while
        const beds = this.mixer ? ['sit', 'lie'].filter((c) => this.rests(c)) : [];
        if (beds.length && this.R() < 0.12) {
          this.play(beds[Math.floor(this.R() * beds.length)], 0.4);
          this.resting = 1;
          this.ambientTimer = 10 + this.R() * 14;
          return;
        }
        const radius = Math.min(6, 1.2 + this.radius * 4);
        if (this.pickTarget(world, radius)) { this.ambient = 'move'; this.ambientTimer = 12; }
        else this.ambientTimer = 2 + this.R() * 3;
        if (this.mixer && this.R() < 0.35) {
          // (hunters sometimes call: a lion's roar, a wolf's howl, a big yawn; a bear or a squirrel stands up to look round)
          const hunter = this.def.info.diet === 'carnivore' || this.def.info.diet === 'omnivore';
          const extra = ['graze', 'alert', 'peck', ...(hunter && this.R() < 0.4 ? ['roar'] : []), ...(this.actions.get('rear')?.getClip().userData.often ? ['rear'] : [])].filter((n) => this.actions.has(n));
          if (extra.length) { this.play(extra[Math.floor(this.R() * extra.length)], 0.3); this.ambient = 'idle'; this.ambientTimer = 3 + this.R() * 2; }
        }
      }
      return;
    }
    const dx = this.ambientTarget.x - p.x, dz = this.ambientTarget.z - p.z;
    const d = Math.hypot(dx, dz);
    let spd = this.cruise * Math.max(0.5, Math.sqrt(sc)) * 0.55;
    // A bird or a flying insect on the ground walks no faster than its legs carry it (1.3 times its walk's own pace),
    // however fast it flies, so its feet don't slide.
    if (this.def.family === 'bird' || this.isFlyer) { const w = this.gaitMeta('walk'); if (w?.speed) spd = Math.min(spd, w.speed * sc * 1.3); }
    if (d < 0.08 || this.ambientTimer <= 0) {
      this.ambient = 'idle';
      this.ambientTimer = 3 + this.R() * 6;
      this.moveV = 0;
      this.turnV = 0;
      this.glance = 0;
      this.lookHeading = null;
      return;
    }
    // Walkers ease into their pace, curve round to their target and slow down as they arrive, so planted feet don't
    // slide; the gait's playback follows the actual speed and turn.
    this.steerTo(this.ambientTarget.x, this.ambientTarget.z, spd, dt);
  }

  /** moved further in a frame than it could walk, or turned further: set down somewhere new */
  private placedAnew(moved: number, dYaw: number) { return moved > Math.max(1.2, 2 * this.radius) || Math.abs(dYaw) >= 0.5; }

  /** reset ambient anchor after an edit */
  setHome() {
    _v.subVectors(this.root.position, this.lastPos).setY(0);
    if (this.placedAnew(_v.length(), wrapAngle(this.root.rotation.y - this.lastYaw))) this.feet?.reset();
    this.home.copy(this.root.position); this.lastPos.copy(this.root.position); this.lastYaw = this.root.rotation.y;
    this.stand();
    this.ambient = 'idle'; this.moveV = 0; this.turnV = 0; this.lookHeading = null; this.glance = 0;
  }

  dispose() {
    this.clearBubble();
    if (this.label) { this.label.element.remove(); this.label = undefined; }
    this.mixer?.stopAllAction();
    this.root.parent?.remove(this.root);
  }
}
