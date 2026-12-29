import * as THREE from 'three';
import { clamp, lerp, wrapAngle } from '../core/util.ts';

/** what a foot can stand on, seen from the side (y up, z ahead, model units): the points that are the lowest however it is turned, each
 * [y, z from the tip of the toes, y, z from the ball, how far it follows the toes]; arm: the ball from the tip of the toes */
export interface Sole { arm: [number, number]; points: [number, number, number, number, number][] }
/** a leg as the mammal rig describes it in its asset's userData.legs (legsOf in mammal-rig.mjs) */
export interface LegSpec { front: boolean; side: number; chain: 'panto' | 'sole'; bones: string[]; J: number[][]; bend: number; kp: number; sole: Sole }

/**
 * How the actor stands this frame. 'stand': on its feet, which are placed; 'lie': lying or sitting, the body on the
 * ground and the legs as the clip folds them; 'off': as the clip has it (swimming, in the air, set on a ledge).
 */
export type FeetMode = 'stand' | 'lie' | 'off';

export interface FeetFrame {
  mode: FeetMode;
  /** going somewhere in a gait; otherwise it stands, and its feet settle under it */
  moving: boolean;
  /** how far each leg bears weight in the clips playing (0-1, the legs in the order of userData.legs) */
  down: number[];
  /** seconds until the gait playing most sets each foot down, as it plays now (0 without one) */
  swing: number[];
  /** the world heading's forward direction (x, z) */
  fx: number; fz: number;
  /** bones scripts hold (their legs are left as posed) */
  held: Map<string, number>;
}

interface Leg {
  /** the leg's place in userData.legs */
  i: number;
  front: boolean; left: boolean; bend: number; kp: number; panto: boolean;
  names: string[]; bones: THREE.Object3D[]; parent: THREE.Object3D;
  /** the bone turning at the root joint (thigh or upper arm), and the effector: the bone whose head the solve places,
   * which with the bones below it keeps the turn the clip gives it */
  u: number; e: number;
  /** the ground contact in the last bone's frame, and at rest (model space) */
  tip: THREE.Vector3; restTip: THREE.Vector3;
  /** how far the root joint reaches toward the effector's joint, how high the effector's joint stands at rest, and how
   * far the sole reaches back from the contact (model units) */
  reach: number; hE: number; back: number;
  /** what the foot rolls over: which of its points it stands on, and how far ahead of the contact that one is (model units) */
  sole: Sole; on: number; ahead: number;
  /** how much higher than the clip has it a lifted foot goes to clear the ground under its heel (world) */
  raise: number;
  // read each frame: the contact where the clip puts it before the body bends or tilts, its height at rest, and how far
  // the clip has the lowest point of the foot above the flat ground it walks on (world)
  anim: THREE.Vector3; restW: THREE.Vector3; hRest: number; lift: number;
  P: THREE.Vector3[]; Q: THREE.Quaternion[]; Qp: THREE.Quaternion;
  // planting (over: planted where the leg cannot reach it, as when the body has left it behind or turned off it)
  down: boolean; over: boolean; lock: THREE.Vector3; off0: THREE.Vector3; offT: number; offDur: number;
  stepT: number; stepDur: number; stepFrom: THREE.Vector3;
  tiltW: number; target: THREE.Vector3; Et: THREE.Vector3; keep: THREE.Quaternion; skip: boolean;
  /** the foot as the clip last stood on it (the effector's attitude in the body's frame, the contact in the effector's
   * frame, the turns of the bones the solve carries between the middle joint and the effector, as a foreleg's cannon,
   * and of the bones below the effector), and how far a planted foot keeps it */
  att: THREE.Quaternion; attOff: THREE.Vector3; attMid: THREE.Quaternion[]; attLow: THREE.Quaternion[]; attW: number;
  /** a planted foot's heading on the ground (world yaw) when it touched down, along its sole and along the bone that
   * stands on the ground, and how far it is turned from the clip's */
  yawS: number; yawB: number; yawD: number;
}

const UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(1, 0, 0), FZ = new THREE.Vector3(0, 0, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _s = new THREE.Vector3();
const _f = new THREE.Vector3(), _m = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const M2 = [0, 0], OUT = [0, 0, 0], ON = { y: 0, z: 0 };
const ease = (t: number) => t * t * (3 - 2 * t);
/** how high a foot is lifted for each unit of ground a step or a catch-up covers */
const STEP_LIFT = 0.2;
const toward = (v: number, goal: number, step: number) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));

/** the point of a sole that a foot stands on with the foot turned by psi and its toes by tau (or point `one`): its number, with how high and how far
 * ahead of the tip of the toes it is in ON */
function standsOn({ arm, points }: Sole, psi: number, tau: number, one = -1) {
  const cp = Math.cos(psi), sp = Math.sin(psi), ct = Math.cos(tau), st = Math.sin(tau), ay = arm[0] * ct - arm[1] * st, az = arm[0] * st + arm[1] * ct;
  let y = Infinity, at = -1;
  for (let i = one < 0 ? 0 : one, end = one < 0 ? points.length : one + 1; i < end; i++) {
    const p = points[i], w = p[4], v = w * (p[0] * ct - p[1] * st) + (1 - w) * (ay + p[2] * cp - p[3] * sp);
    if (v < y) { y = ON.y = v; at = i; ON.z = w * (p[0] * st + p[1] * ct) + (1 - w) * (az + p[2] * sp + p[3] * cp); }
  }
  if (at < 0) ON.y = ON.z = 0;
  return at;
}
/** how far a bone's own z axis, turned by q, points down from the ground whose normal is n */
const pitchOf = (q: THREE.Quaternion, n: THREE.Vector3) => Math.asin(clamp(-_s.copy(FZ).applyQuaternion(q).dot(n), -1, 1));

/** Two-bone IK in a plane (ψ = atan2(z, y)): the middle joint for a root at the origin and target (tz, ty), bone lengths
 * a and b, on side `side` of the line to the target (the mammal rig's ik2). */
function ik2(tz: number, ty: number, a: number, b: number, side: number, out: number[]) {
  const L = Math.max(1e-9, Math.hypot(tz, ty)), d = clamp(L, Math.abs(a - b) + 1e-6, a + b - 1e-6);
  const A = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), base = Math.atan2(tz, ty);
  const z1 = a * Math.sin(base + A), y1 = a * Math.cos(base + A);
  if (Math.sign(tz * y1 - ty * z1) === side) { out[0] = z1; out[1] = y1; } else { out[0] = a * Math.sin(base - A); out[1] = a * Math.cos(base - A); }
}

/**
 * A hind leg as a pantograph, in its plane with the hip at the origin: stifle k, hock h and fetlock f where the clip has
 * them, the fetlock wanted at t. The thigh and shin reach for the hock while the cannon turns kp as far as the thigh does
 * (as the rig's clips solve it). Writes the turns of thigh, shin and cannon.
 */
function panto(kz: number, ky: number, hz: number, hy: number, fz: number, fy: number, tz: number, ty: number, kp: number, side: number, out: number[]) {
  const lf = Math.hypot(kz, ky), lt = Math.hypot(hz - kz, hy - ky), lm = Math.hypot(fz - hz, fy - hy);
  const pf0 = Math.atan2(kz, ky), pt0 = Math.atan2(hz - kz, hy - ky), pm0 = Math.atan2(fz - hz, fy - hy);
  let pf = pf0, pm = pm0, az = hz, ay = hy;
  for (let it = 0; it < 6; it++) {
    pm = pm0 + kp * wrapAngle(pf - pf0);
    az = tz - lm * Math.sin(pm); ay = ty - lm * Math.cos(pm);
    ik2(az, ay, lf, lt, side, M2);
    pf = Math.atan2(M2[0], M2[1]);
  }
  out[0] = wrapAngle(pf - pf0); out[1] = wrapAngle(Math.atan2(az - M2[0], ay - M2[1]) - pt0); out[2] = wrapAngle(pm - pm0);
}

/**
 * Places a rigged mammal's feet on the ground as it moves (the mammal rig's userData.legs).
 *
 * The clips walk on flat ground, and their feet stay planted only while they play at the pace they were made for. Each
 * frame this reads where the clip puts each foot and then:
 *  - plants it: a foot the clip sets down stays where it touched down, rolling over its sole from the heel to the toes as
 *    the clip turns it, until the clip lifts it, so it does not skate as a walk fades in or out, as the pace or the turn
 *    changes faster than the clip's rate follows, or as the body leans into a turn; a lifted foot catches up with the
 *    clip during its swing;
 *  - steps: a planted foot left well behind the clip's (as the first step sets off) steps there, and once the animal
 *    has stopped, a foot left away from where it stands steps under it, one foot at a time;
 *  - follows the ground: the body pitches with the slope under its feet and rolls a little with a cross slope, each foot
 *    is set on the ground under it, tipped to the slope under its sole with no part of a planted sole in the ground,
 *    and where a planted leg cannot reach, the body sinks. The neck dips against the body's pitch, so the head stays
 *    nearer level.
 * The legs are solved as the rig's clips solve them: a hind leg's cannon follows its thigh (a pantograph), a foreleg's
 * cannon stays in line with its forearm, a flat foot keeps its attitude; each leg swings out at the hip or shoulder to
 * keep its foot on its line.
 */
export class LegIK {
  private legs: Leg[] = [];
  private raw: THREE.Object3D;
  /** the rig's Root bone: the body tilts, rises and sinks with it */
  private root: THREE.Object3D | null;
  /** the point the body tilts about (model space): between the girdles, at their height */
  private pivot = new THREE.Vector3();
  private neck: { bone: THREE.Object3D; share: number }[] = [];
  /** hip height, model units (metres at real size), and the scale to the world, read each frame */
  private hipH: number;
  private scale = 1;
  private rootY = 0;
  private pitch = 0; private roll = 0; private rise = 0; private drop = 0;
  private placeW = 0; private groundW = 0;
  /** seconds standing still, and until the next foot may settle */
  private still = 0; private wait = 0;
  private fresh = true;

  constructor(raw: THREE.Object3D, specs: LegSpec[], hipH: number) {
    this.raw = raw;
    this.hipH = hipH;
    this.root = raw.getObjectByName('Root') ?? null;
    const girdles: THREE.Vector3[] = [];
    specs.forEach((s, i) => {
      const bones = s.bones.map((n) => raw.getObjectByName(n));
      const parent = bones[0]?.parent;
      if (!parent || bones.some((b) => !b) || s.J.length < bones.length + 1) return;
      // (the joints: each bone's head, then the last bone's end, then the contact)
      const J = s.J.map((p) => new THREE.Vector3(p[0], p[1], p[2])), nb = bones.length, u = s.front ? 1 : 0, c = J[J.length - 1];
      const panto = s.chain === 'panto', e = panto ? nb - 1 : u + 2;
      if (e >= nb || e < u + 2 || (panto && !s.front && nb !== 4)) return;
      girdles.push(J[u]);
      this.legs.push({
        i, front: s.front, left: s.side > 0, bend: s.bend, kp: s.kp, panto, names: s.bones, bones: bones as THREE.Object3D[],
        parent, u, e,
        // (bones rest unturned, their frames lined up with the model's, so an offset at rest is one in the bone's frame)
        tip: c.clone().sub(J[nb - 1]), restTip: c.clone(), reach: legReach(J, u, e, panto && !s.front, s.kp, s.bend), hE: J[e].y, back: 0, raise: 0, sole: s.sole, on: -1, ahead: 0,
        anim: new THREE.Vector3(), restW: new THREE.Vector3(), hRest: 0, lift: 0,
        P: [...bones, c].map(() => new THREE.Vector3()), Q: bones.map(() => new THREE.Quaternion()), Qp: new THREE.Quaternion(),
        down: false, over: false, lock: new THREE.Vector3(), off0: new THREE.Vector3(), offT: 0, offDur: 1,
        stepT: -1, stepDur: 0.3, stepFrom: new THREE.Vector3(),
        tiltW: 0, target: new THREE.Vector3(), Et: new THREE.Vector3(), keep: new THREE.Quaternion(), skip: true,
        att: new THREE.Quaternion(), attOff: c.clone().sub(J[e]), attW: 0, yawS: NaN, yawB: NaN, yawD: 0,
        attMid: bones.slice(u + 2, panto && !s.front ? u + 2 : e).map(() => new THREE.Quaternion()), attLow: bones.slice(e + 1).map(() => new THREE.Quaternion()),
      });
    });
    if (girdles.length) for (const g of girdles) this.pivot.addScaledVector(g, 1 / girdles.length);
    this.measureSoles();
    for (const [n, share] of [['Neck1', 0.35], ['Head', 0.15]] as const) {
      const b = raw.getObjectByName(n);
      if (b) this.neck.push({ bone: b, share });
    }
  }

  /**
   * How far each sole reaches back from its contact, read from the skin at rest: the furthest back of the leg's vertices
   * that stand within 3% of the hip height of the ground (a hoof's heel, a bear's heel pad, the back of an elephant's
   * round foot).
   */
  private measureSoles() {
    const owner = new Map<THREE.Object3D, Leg>();
    for (const l of this.legs) for (const b of l.bones) owner.set(b, l);
    this.raw.updateMatrixWorld(true);
    const toRaw = _m.copy(this.raw.matrixWorld).invert();
    this.raw.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const { position: pos, skinIndex: si, skinWeight: sw } = ((m.geometry as THREE.BufferGeometry & { full?: THREE.BufferGeometry }).full ?? m.geometry).attributes;
      if (!pos || !si || !sw) return;
      const legOf = m.skeleton.bones.map((b) => owner.get(b)), mx = new THREE.Matrix4().multiplyMatrices(toRaw, m.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        let best = 0, bw = -1;
        for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
        const l = legOf[best];
        if (!l) continue;
        const v = _a.fromBufferAttribute(pos, i).applyMatrix4(mx);
        if (v.y < 0.03 * this.hipH) l.back = Math.max(l.back, l.restTip.z - v.z);
      }
    });
  }

  get ok() { return this.legs.length >= 2 && !!this.root; }
  /** the bones it turns or moves on top of the clips */
  get bones() { return [this.root!, ...this.legs.flatMap((l) => l.bones), ...this.neck.map((n) => n.bone)]; }

  /** forgets where the feet stand (after the actor is placed somewhere new) */
  reset() {
    this.fresh = true;
    this.unplant();
  }

  private unplant() {
    for (const l of this.legs) { l.down = false; l.stepT = l.on = -1; l.off0.set(0, 0, 0); l.tiltW = l.attW = l.yawD = l.raise = 0; l.yawS = l.yawB = NaN; }
  }

  /** reads where the clip puts each foot: called right after the mixer, before anything bends or tilts the body */
  capture(top: THREE.Object3D) {
    top.updateMatrixWorld(true);
    const mw = this.raw.matrixWorld;
    this.scale = mw.getMaxScaleOnAxis();
    this.rootY = top.matrixWorld.elements[13];
    for (const l of this.legs) {
      l.anim.copy(l.tip).applyMatrix4(l.bones[l.bones.length - 1].matrixWorld);
      l.restW.copy(l.restTip).applyMatrix4(mw);
      l.hRest = l.restW.y - this.rootY;
      const n = l.bones.length;
      standsOn(l.sole, pitchOf(l.bones[n - 2].getWorldQuaternion(_q), UP), pitchOf(l.bones[n - 1].getWorldQuaternion(_q), UP));
      l.lift = l.anim.y - this.rootY + ON.y * this.scale;
    }
  }

  /** tilts the body to the ground and places the feet: after the turn has bent the body and leaned it */
  solve(dt: number, ground: (x: number, z: number) => number, f: FeetFrame) {
    const root = this.root;
    if (!root || !this.legs.length) return;
    const fresh = this.fresh;
    this.fresh = false;
    this.placeW = fresh ? (f.mode === 'stand' ? 1 : 0) : toward(this.placeW, f.mode === 'stand' ? 1 : 0, dt / 0.3);
    this.groundW = fresh ? (f.mode === 'off' ? 0 : 1) : toward(this.groundW, f.mode === 'off' ? 0 : 1, dt / 0.3);
    if (this.placeW <= 0) this.unplant();
    if (this.placeW <= 0 && this.groundW <= 0) { this.pitch = this.roll = this.rise = this.drop = 0; return; }
    const s = this.scale, hipW = this.hipH * s, k = fresh ? 1 : 1 - Math.exp(-dt * 10);

    // The ground under the feet where they stand at rest: the body pitches with the slope between the girdles and rolls a
    // little with a cross slope (lying down, as far as the ground does), and stands as high above it as on flat ground.
    let gH = 0, gF = 0, gL = 0, gR = 0, nH = 0, nF = 0, nL = 0, nR = 0;
    const cH = _a.set(0, 0, 0), cF = _b.set(0, 0, 0), cL = _c.set(0, 0, 0), cR = _d.set(0, 0, 0);
    for (const l of this.legs) {
      const g = ground(l.restW.x, l.restW.z);
      if (l.front) { gF += g; nF++; cF.add(l.restW); } else { gH += g; nH++; cH.add(l.restW); }
      if (l.left) { gL += g; nL++; cL.add(l.restW); } else { gR += g; nR++; cR.add(l.restW); }
    }
    let pitchT = 0, rollT = 0, riseT = 0;
    if (nH && nF) {
      gH /= nH; gF /= nF; cH.divideScalar(nH); cF.divideScalar(nF);
      pitchT = clamp(Math.atan2(gF - gH, Math.max(1e-3, Math.hypot(cF.x - cH.x, cF.z - cH.z))), -0.6, 0.6);
      riseT = (gH + gF) / 2 - this.rootY;
    }
    if (nL && nR) {
      gL /= nL; gR /= nR; cL.divideScalar(nL); cR.divideScalar(nR);
      rollT = clamp(Math.atan2(gL - gR, Math.max(1e-3, Math.hypot(cL.x - cR.x, cL.z - cR.z))), -0.35, 0.35) * lerp(1, 0.3, this.placeW);
    }
    this.pitch += (pitchT - this.pitch) * k;
    this.roll += (rollT - this.roll) * k;
    this.rise += (riseT - this.rise) * k;
    const gw = this.groundW, pitch = this.pitch * gw, roll = this.roll * gw;
    // (about a point between the girdles at their height, so they rise and fall over their feet without swinging fore
    // and aft; lying down, about the ground)
    const tilt = _qr.setFromAxisAngle(FZ, roll).multiply(_q.setFromAxisAngle(AX, -pitch));
    const pv = _e.copy(this.pivot);
    pv.y *= this.placeW;
    root.position.sub(pv).applyQuaternion(tilt).add(pv);
    root.position.y += (this.rise * gw) / s;
    root.quaternion.premultiply(tilt);
    for (const n of this.neck) n.bone.quaternion.premultiply(_q.setFromAxisAngle(AX, n.share * pitch));
    if (this.placeW <= 0) { this.drop = 0; return; }

    root.updateMatrixWorld(true);
    for (const l of this.legs) {
      l.skip = l.names.some((n) => f.held.has(n));
      if (l.skip) { l.down = false; l.stepT = -1; continue; }
      l.parent.matrixWorld.decompose(_s, l.Qp, _s);
      l.bones.forEach((b, i) => b.matrixWorld.decompose(l.P[i], l.Q[i], _s));
      l.P[l.bones.length].copy(l.tip).applyMatrix4(l.bones[l.bones.length - 1].matrixWorld);
    }
    this.plant(dt, ground, f, hipW);

    // where each contact goes, and so each effector joint; a planted leg that cannot reach lowers the body
    // (the tilt is in the model's frame: the body's up in the world turns with the heading)
    this.raw.matrixWorld.decompose(_d, _q2, _s);
    const body = _qb.copy(_q2).multiply(tilt), bodyInv = _qi.copy(body).invert();
    const bodyUp = _a.copy(UP).applyQuaternion(_q.copy(_q2).multiply(tilt).multiply(_q2.invert()));
    let need = 0;
    for (const l of this.legs) {
      if (l.skip) continue;
      const T = l.target, P = l.P, nb = l.bones.length;
      this.contact(l, ground, hipW, T);
      // a foot on the ground or coming down to it is tipped from the body's slope toward the ground's under it
      const clear = T.y - ground(T.x, T.z), tiltT = l.down ? 1 : clamp(1 - clear / (0.1 * hipW), 0, 1);
      l.tiltW = fresh ? tiltT : toward(l.tiltW, tiltT, dt / 0.1);
      // a planted foot the clips have moved away from where it stands (a stride fading in or out, a step yet to come)
      // keeps the shape it stood with rather than taking the swing's, and a step takes the clip's shape as it goes
      const away = l.down ? Math.hypot(l.anim.x - l.lock.x, l.anim.z - l.lock.z) : 0;
      const hold = l.stepT >= 0 ? Math.min(l.attW, 1 - l.stepT / l.stepDur) : clamp((away - 0.03 * hipW) / (0.07 * hipW), 0, 1);
      l.attW = toward(l.attW, hold, dt / 0.1);
      if (l.attW > 0) l.attMid.forEach((q, j) => {
        const k = l.u + 2 + j;
        _q.copy(l.Q[k - 1]).multiply(_qr.copy(l.Q[k - 1]).invert().multiply(l.Q[k]).slerp(q, l.attW));
        this.turnBy(l, k, _q.multiply(_qr.copy(l.Q[k]).invert()));
      });
      l.keep.copy(l.Q[l.e]);
      const off = _b.subVectors(P[nb], P[l.e]);
      if (l.attW > 0) {
        _q.copy(body).multiply(l.att).multiply(_qr.copy(l.Q[l.e]).invert()).slerp(_qr.identity(), 1 - l.attW);
        l.keep.premultiply(_q);
        off.applyQuaternion(_q).lerp(_c.copy(l.attOff).applyQuaternion(l.keep), l.attW);
      } else {
        l.att.copy(bodyInv).multiply(l.Q[l.e]);
        l.attOff.copy(off).applyQuaternion(_q.copy(l.Q[l.e]).invert());
        l.attMid.forEach((q, j) => q.copy(l.Q[l.u + 1 + j]).invert().multiply(l.Q[l.u + 2 + j]));
        l.attLow.forEach((q, j) => q.copy(l.bones[l.e + 1 + j].quaternion));
      }
      // A planted foot keeps its heading on the ground as the body turns over it (within 20°), so a long foot does not
      // sweep its heel round its toes; a lifted one turns back to the clip's. The heading held is the sole's, from the
      // effector's joint to the contact, while the heel is down, and the toes' (the bone that stands on the ground) as
      // the heel lifts: the clips keep the toes in place as the foot above them rolls.
      _q.copy(l.keep).multiply(_qr.copy(l.Q[l.e]).invert()).multiply(l.Q[nb - 1]);
      const fw = _c.set(0, 0, 1).applyQuaternion(_q), yawS = Math.atan2(off.x, off.z), yawB = Math.atan2(fw.x, fw.z);
      // (how far the heel is up: the effector's joint above the contact, against its height at rest)
      const heelUp = l.down ? clamp((l.hRest - off.dot(bodyUp) - l.hE * s) / (0.04 * hipW), 0, 1) : 1;
      if (l.down) {
        if (Number.isNaN(l.yawS)) { l.yawS = wrapAngle(yawS + l.yawD); l.yawB = wrapAngle(yawB + l.yawD); }
        const d = lerp(wrapAngle(l.yawS - yawS), wrapAngle(l.yawB - yawB), heelUp);
        l.yawD = toward(l.yawD, clamp(d, -0.35, 0.35), 3 * dt);
        // (what it does not hold, the body turning further or a heading changing faster than it follows, the foot turns
        // with: it holds from there)
        l.yawS = wrapAngle(l.yawS - d + l.yawD); l.yawB = wrapAngle(l.yawB - d + l.yawD);
      } else {
        l.yawS = l.yawB = NaN;
        l.yawD = toward(l.yawD, 0, (0.35 * dt) / 0.15);
      }
      if (l.yawD !== 0) {
        _q.setFromAxisAngle(UP, l.yawD);
        l.keep.premultiply(_q);
        off.applyQuaternion(_q);
      }
      // the sole, from the contact back along the foot's heading on the ground the body stands on (as long as the skin
      // has it)
      const fd = _f.copy(off).addScaledVector(bodyUp, -off.dot(bodyUp)), hz = fd.length(), sole = l.back > 0 ? l.back * s : hz;
      if (hz > 1e-6) fd.divideScalar(hz);
      const n = _c.copy(UP);
      if (l.tiltW > 0) {
        // (the ground's slope across the sole: a long flat foot lies along it)
        const fx = T.x - 0.5 * sole * fd.x, fz = T.z - 0.5 * sole * fd.z, e = Math.max(0.08 * hipW, 0.6 * sole);
        n.set(ground(fx - e, fz) - ground(fx + e, fz), 2 * e, ground(fx, fz - e) - ground(fx, fz + e)).normalize();
        _q.setFromUnitVectors(bodyUp, n);
        const ang = 2 * Math.acos(clamp(Math.abs(_q.w), 0, 1));
        if (ang > 1e-4) {
          _q.slerp(_qr.identity(), 1 - Math.min(1, 0.5 / ang) * l.tiltW);
          l.keep.premultiply(_q);
          off.applyQuaternion(_q);
          fd.applyQuaternion(_q);
        }
      }
      // The foot stands on the lowest point of its sole as it is turned now, and rolls over it: that point stays where it
      // is on the ground, and the contact, at the tip of the toes, goes on ahead of it.
      const toes = _q.copy(l.keep), foot = _qr.copy(l.keep);
      if (l.e < nb - 1) toes.multiply(_q3.copy(l.Q[l.e]).invert().multiply(l.Q[nb - 1]).slerp(l.attLow[0], l.attW)); else foot.copy(l.Q[nb - 2]);
      const psi = pitchOf(foot, n), tau = pitchOf(toes, n);
      if (l.down && l.on >= 0) {
        standsOn(l.sole, psi, tau, l.on);
        const d = (l.ahead - ON.z) * s, w = _s.copy(FZ).applyQuaternion(toes), wide = Math.hypot(w.x, w.z);
        if (wide > 0.2) { l.lock.x += (d * w.x) / wide; l.lock.z += (d * w.z) / wide; T.set(l.lock.x, ground(l.lock.x, l.lock.z) + clear, l.lock.z); }
      }
      l.on = standsOn(l.sole, psi, tau); l.ahead = ON.z;
      const stand = (-ON.y * s) / Math.max(0.5, n.y);
      T.y += stand;
      T.lerp(P[nb], 1 - this.placeW);
      // A planted foot standing flat has no part of its sole in the ground: where the ground curves under a long sole it
      // stands on its heel or the middle of the sole rather than on its toe. (Lying down or getting up, the clip's legs
      // fold under it and take over from this as they do from the rest of the placement.)
      let sink = 0;
      if (l.down && heelUp < 1) {
        for (const k of [0.5, 1]) {
          const d = k * sole;
          sink = Math.max(sink, ground(T.x - d * fd.x, T.z - d * fd.z) - (T.y - stand - d * fd.y));
        }
        sink *= (1 - heelUp) * this.placeW;
        T.y += sink;
      }
      // A lifted foot clears the ground under its heel (the point under the effector's joint that stands on the ground at
      // rest, and a little behind it) as well as under its toe: over a rise there it is lifted by as much as the clip
      // does not lift it already. Set down, it settles onto the ground over a moment, as far as its sole is not held out
      // of the ground already.
      const rise = Math.max(ground(T.x - off.x, T.z - off.z), ground(T.x - 1.2 * off.x, T.z - 1.2 * off.z)) - ground(T.x, T.z);
      const spare = T.y - off.y - l.hE * s - ground(T.x, T.z) - 0.02 * hipW;
      const raise = l.down ? 0 : Math.max(0, rise - Math.max(0, spare));
      l.raise = fresh || raise > l.raise ? raise : Math.max(raise, l.raise - (hipW * dt) / 0.15);
      T.y += Math.max(0, l.raise - sink);
      l.Et.subVectors(T, off);
      if (l.down) {
        const v = _d.subVectors(l.Et, P[l.u]), hz = Math.hypot(v.x, v.z), r = l.reach * s;
        need = Math.max(need, hz >= r ? -v.y : -v.y - Math.sqrt(r * r - hz * hz));
      }
    }
    need = clamp(need, 0, 0.3 * hipW) * this.placeW;
    this.drop = fresh || need > this.drop ? need : Math.max(need, this.drop - 0.5 * hipW * dt);
    if (this.drop > 0) {
      root.position.y -= this.drop / s;
      for (const l of this.legs) if (!l.skip) for (const p of l.P) p.y -= this.drop;
    }
    for (const l of this.legs) if (l.skip) l.over = false; else {
      this.solveLeg(l, 0.002 * hipW);
      l.over = l.down && l.P[l.e].distanceTo(l.Et) > 0.04 * hipW;
    }
  }

  /**
   * The planting, the catch-up through the swing, and the steps the clips do not take. A foot plants once the clips
   * playing mostly bear weight on it, or once they set it on the ground (blending a stride into a stand drags a swinging
   * foot along it), and lifts once they mostly do not bear weight on it and have raised it.
   */
  private plant(dt: number, ground: (x: number, z: number) => number, f: FeetFrame, hipW: number) {
    // a step's time goes with the leg's length as a pendulum's does (a horse's about 0.3 s)
    const stepDur = clamp(0.9 * Math.sqrt(this.hipH / 9.81), 0.1, 0.45), hOn = 0.004 * hipW, hOff = 0.025 * hipW;
    for (const l of this.legs) {
      if (l.skip) continue;
      // (a swing the clips have mostly spent, as when a foot is held down while a stride fades in, is too short to
      // carry the foot to the clip's: it steps there instead)
      const swingLeft = f.swing[l.i], longSwing = swingLeft > 0.5 * stepDur;
      if (l.stepT >= 0) {
        l.stepT += dt;
        if (f.moving && f.down[l.i] < 0.4 && l.lift > hOff && longSwing) {
          // the clip lifts the foot itself: it carries on from where the step has it
          this.stepAt(l, ground, hipW, _a);
          l.off0.set(_a.x - l.anim.x, _a.y - ground(_a.x, _a.z) - l.lift, _a.z - l.anim.z);
          l.offT = 0; l.offDur = Math.max(0.05, Math.min(l.stepDur - l.stepT, 0.6 * swingLeft)); l.stepT = -1;
        } else if (l.stepT >= l.stepDur) { l.lock.copy(l.anim); l.down = true; l.stepT = -1; this.wait = 0.06; }
        continue;
      }
      if (l.down) {
        // (a foot the leg cannot reach where it stands steps after the body at once)
        if (l.over) { this.startStep(l, ground, stepDur); continue; }
        if (f.down[l.i] < 0.4 && l.lift > hOff) {
          if (f.moving && !longSwing) { this.startStep(l, ground, Math.max(swingLeft, 0.5 * stepDur)); continue; }
          l.down = false;
          l.off0.set(l.lock.x - l.anim.x, 0, l.lock.z - l.anim.z);
          // (the catch-up is done well before the foot comes down, so it never sweeps along the ground)
          l.offT = 0; l.offDur = f.moving ? Math.min(0.6 * swingLeft, 0.6) : stepDur;
        }
      } else {
        l.offT += dt;
        if (f.down[l.i] > 0.6 || l.lift < hOn) { const o = this.offNow(l); l.lock.set(l.anim.x + o.x, 0, l.anim.z + o.z); l.down = true; }
      }
    }
    // A foot the clip planted well ahead of where it stands (the first step as a walk fades in) steps there; one foot
    // of each girdle at a time.
    if (f.moving) {
      this.still = 0;
      let busyF = false, busyH = false;
      for (const l of this.legs) if (l.stepT >= 0) { if (l.front) busyF = true; else busyH = true; }
      for (const l of this.legs) {
        if (!l.down || l.skip || (l.front ? busyF : busyH)) continue;
        // (a foot the clip has behind it waits for the clip to lift it: stepping in place, the clip's planted feet sweep
        // back under a body that stays put)
        const dx = l.anim.x - l.lock.x, dz = l.anim.z - l.lock.z, ahead = dx * f.fx + dz * f.fz;
        if (ahead > 0.2 * hipW || Math.abs(dx * f.fz - dz * f.fx) > 0.3 * hipW) {
          this.startStep(l, ground, stepDur);
          if (l.front) busyF = true; else busyH = true;
        }
      }
      return;
    }
    // Standing, the feet settle under it one at a time, the one furthest from its place first.
    this.still += dt;
    this.wait -= dt;
    if (this.still < 0.15 || this.wait > 0 || this.legs.some((l) => l.stepT >= 0)) return;
    let best: Leg | null = null, far = 0.07 * hipW;
    for (const l of this.legs) {
      if (!l.down || l.skip) continue;
      const g = Math.hypot(l.anim.x - l.lock.x, l.anim.z - l.lock.z);
      if (g > far) { far = g; best = l; }
    }
    if (best) this.startStep(best, ground, stepDur);
  }

  private startStep(l: Leg, ground: (x: number, z: number) => number, dur: number) {
    l.stepFrom.set(l.lock.x, ground(l.lock.x, l.lock.z), l.lock.z);
    l.down = false; l.stepT = 0; l.stepDur = dur;
  }

  /** where a stepping foot is (its contact, and the height of its sole): on its way from where it stood to where the clip has it, lifted the higher the longer
   * the step */
  private stepAt(l: Leg, ground: (x: number, z: number) => number, hipW: number, out: THREE.Vector3) {
    const t = clamp(l.stepT / l.stepDur, 0, 1), far = Math.hypot(l.anim.x - l.stepFrom.x, l.anim.z - l.stepFrom.z);
    out.set(l.anim.x, ground(l.anim.x, l.anim.z) + Math.max(0, l.lift), l.anim.z).sub(l.stepFrom).multiplyScalar(ease(t)).add(l.stepFrom);
    out.y += (0.04 * hipW + STEP_LIFT * far) * Math.sin(Math.PI * t);
    return out;
  }

  /** what is left of a lifted foot's catch-up with the clip (it shrinks to nothing through the swing); its y is how
   * much higher the foot is lifted than the clip lifts it, so a long catch-up clears the ground as a long step does */
  private offNow(l: Leg) {
    const t = clamp(l.offT / l.offDur, 0, 1);
    _e.copy(l.off0).multiplyScalar(1 - ease(t));
    _e.y += STEP_LIFT * Math.hypot(l.off0.x, l.off0.z) * Math.sin(Math.PI * t);
    return _e;
  }

  /**
   * where a leg's contact goes this frame, and the height of its sole (world): as high above the ground under it as the
   * clip has it above flat ground, never below it (blending two clips blends the joints, so a leg half way between a
   * stride and a stand reaches lower than either)
   */
  private contact(l: Leg, ground: (x: number, z: number) => number, hipW: number, out: THREE.Vector3) {
    if (l.stepT >= 0) return this.stepAt(l, ground, hipW, out);
    const lift = Math.max(0, l.lift);
    if (l.down) return out.set(l.lock.x, ground(l.lock.x, l.lock.z) + lift, l.lock.z);
    const o = this.offNow(l), x = l.anim.x + o.x, z = l.anim.z + o.z;
    return out.set(x, ground(x, z) + Math.max(0, lift + o.y), z);
  }

  /** solves one leg so its effector joint reaches Et (to within tol, world), then writes its bones */
  private solveLeg(l: Leg, tol: number) {
    // (the swing out at the hip and the bend in the leg's plane each move the other's aim, so they take turns until the
    // effector is there: a foot the body has turned well off reaches it in three or four)
    this.planar(l);
    for (let it = 0; it < 5 && l.P[l.e].distanceToSquared(l.Et) > tol * tol; it++) { this.abduct(l); this.planar(l); }
    l.Q[l.e].copy(l.keep);
    for (let k = l.u; k <= l.e; k++) l.bones[k].quaternion.copy(_q.copy(k === 0 ? l.Qp : l.Q[k - 1]).invert().multiply(l.Q[k]));
    if (l.attW > 0) l.attLow.forEach((q, j) => l.bones[l.e + 1 + j].quaternion.slerp(q, l.attW));
  }

  /** turns bone k of a leg, and everything below it, by `angle` about `axis` (world) through its head */
  private turn(l: Leg, k: number, axis: THREE.Vector3, angle: number) {
    if (Math.abs(angle) > 1e-7) this.turnBy(l, k, _q.setFromAxisAngle(axis, angle));
  }

  /** turns bone k of a leg, and everything below it, by the world turn q through its head */
  private turnBy(l: Leg, k: number, q: THREE.Quaternion) {
    const o = l.P[k];
    for (let j = k; j < l.Q.length; j++) l.Q[j].premultiply(q);
    for (let j = k + 1; j < l.P.length; j++) l.P[j].sub(o).applyQuaternion(q).add(o);
  }

  /** the leg in its own plane (the one it flexes in, square to the upper bone's x axis): reaches for the target */
  private planar(l: Leg) {
    const u = l.u, P = l.P, R = P[u];
    const ax = _a.copy(AX).applyQuaternion(l.Q[u]);
    const ey = _b.copy(UP).addScaledVector(ax, -ax.y);
    if (ey.lengthSq() < 1e-6) return;
    ey.normalize();
    const ez = _c.crossVectors(ax, ey);
    const zOf = (p: THREE.Vector3) => (p.x - R.x) * ez.x + (p.y - R.y) * ez.y + (p.z - R.z) * ez.z;
    const yOf = (p: THREE.Vector3) => (p.x - R.x) * ey.x + (p.y - R.y) * ey.y + (p.z - R.z) * ey.z;
    const tz = zOf(l.Et), ty = yOf(l.Et);
    if (l.panto && !l.front) {
      panto(zOf(P[1]), yOf(P[1]), zOf(P[2]), yOf(P[2]), zOf(P[3]), yOf(P[3]), tz, ty, l.kp, l.bend, OUT);
      const [dF, dT, dM] = OUT;
      this.turn(l, 0, ax, dF); this.turn(l, 1, ax, dT - dF); this.turn(l, 2, ax, dM - dT);
      return;
    }
    const mz = zOf(P[u + 1]), my = yOf(P[u + 1]), ez2 = zOf(P[l.e]), ey2 = yOf(P[l.e]);
    ik2(tz, ty, Math.hypot(mz, my), Math.hypot(ez2 - mz, ey2 - my), l.bend, M2);
    const dU = wrapAngle(Math.atan2(M2[0], M2[1]) - Math.atan2(mz, my));
    const dV = wrapAngle(Math.atan2(tz - M2[0], ty - M2[1]) - Math.atan2(ez2 - mz, ey2 - my));
    this.turn(l, u, ax, dU); this.turn(l, u + 1, ax, dV - dU);
  }

  /** swings the leg out (or in) at the hip or shoulder, about the girdle's long axis, to bring the foot onto its line */
  private abduct(l: Leg) {
    const u = l.u, R = l.P[u], E = l.P[l.e];
    const fz = _b.copy(FZ).applyQuaternion(u === 0 ? l.Qp : l.Q[u - 1]).normalize();
    const a1 = _a.copy(AX).applyQuaternion(l.Q[u]);
    a1.addScaledVector(fz, -a1.dot(fz));
    if (a1.lengthSq() < 1e-6) return;
    a1.normalize();
    const a2 = _c.crossVectors(fz, a1);
    const p = _d.subVectors(E, R), p1 = p.dot(a1), p2 = p.dot(a2);
    const t1 = _d.subVectors(l.Et, R).dot(a1), rho = Math.hypot(p1, p2);
    if (rho < 1e-6) return;
    const beta = Math.atan2(p2, p1), ac = Math.acos(clamp(t1 / rho, -1, 1));
    const f1 = wrapAngle(ac - beta), f2 = wrapAngle(-ac - beta);
    this.turn(l, u, fz, clamp(Math.abs(f1) < Math.abs(f2) ? f1 : f2, -0.5, 0.5));
  }
}

/**
 * How far a leg reaches from its root joint to its effector's joint before it straightens (model units): the two bones'
 * length, or for a hind pantograph the furthest its solve reaches straight along the line at rest, less a little so a
 * planted leg never locks straight.
 */
function legReach(J: THREE.Vector3[], u: number, e: number, hindPanto: boolean, kp: number, side: number) {
  const R = J[u], zy = (p: THREE.Vector3) => [p.z - R.z, p.y - R.y];
  if (!hindPanto) return 0.97 * (J[u + 1].distanceTo(R) + J[e].distanceTo(J[u + 1]));
  const [kz, ky] = zy(J[1]), [hz, hy] = zy(J[2]), [fz, fy] = zy(J[3]), d0 = Math.hypot(fz, fy), dz = fz / d0, dy = fy / d0;
  let best = d0;
  for (let d = d0; d < d0 * 2; d += d0 * 0.01) {
    panto(kz, ky, hz, hy, fz, fy, dz * d, dy * d, kp, side, OUT);
    // where the fetlock lands: the bones turned as solved
    const pf = Math.atan2(kz, ky) + OUT[0], pt = Math.atan2(hz - kz, hy - ky) + OUT[1], pm = Math.atan2(fz - hz, fy - hy) + OUT[2];
    const lf = Math.hypot(kz, ky), lt = Math.hypot(hz - kz, hy - ky), lm = Math.hypot(fz - hz, fy - hy);
    const ez = lf * Math.sin(pf) + lt * Math.sin(pt) + lm * Math.sin(pm), ey = lf * Math.cos(pf) + lt * Math.cos(pt) + lm * Math.cos(pm);
    if (Math.hypot(ez - dz * d, ey - dy * d) > 0.002 * d0) break;
    best = d;
  }
  return 0.97 * best;
}
