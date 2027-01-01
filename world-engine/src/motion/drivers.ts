import type * as THREE from 'three';
import type { RigNode } from '../assets/builder.ts';
import { WEATHER_NOW } from '../core/air.ts';
import { clamp, wrapAngle } from '../core/math.ts';

const DEG = Math.PI / 180;

/** puts a part of a model where it should be: `v` degrees from how it was built, `v` metres along, or `v` times as large */
export function setNode(r: RigNode, v: number) {
  if (r.pose) { if (r.at !== v) { r.at = v; r.pose(v); } }
  else if (r.scale) r.node.scale[r.axis] = v;
  else if (r.slide) r.node.position[r.axis] = r.base + v;
  else r.node.rotation[r.axis] = r.base + v * DEG;
}

/** where the model stands, for what moves its parts */
export interface Setting {
  /** its heading */
  yaw: number;
  /** a number of its own, so that two of a kind don't move alike */
  phase: number;
  x: number; z: number;
  /** whoever walks about: a door opens for them */
  walker?: THREE.Vector3 | null;
  /** how it is being driven: how far it went ahead (m, real size) and round to the left (radians) since the last frame, which way it bends (degrees, left is positive), whether it is under way and off the ground */
  ride?: { ahead: number; turn: number; bend: number; going: boolean; aloft: boolean };
}

const STANDS: NonNullable<Setting['ride']> = { ahead: 0, turn: 0, bend: 0, going: false, aloft: false };
/** what turns, steers or shows while a vehicle is driven; a joint with nothing to do goes back to where it was set */
function ride(r: RigNode, dt: number, { ahead, turn, bend, going, aloft }: NonNullable<Setting['ride']>) {
  const at = r.at ?? 0, gain = r.gain ?? 1, near = (to: number, pace: number) => { const v = at + (to - at) * (1 - Math.exp(-dt * pace)); setNode(r, Math.abs(to - v) < 0.01 ? to : v); };
  if (r.hold !== null) { near(r.hold, 6); return; }
  switch (r.driver) {
    case 'roll': if (ahead) setNode(r, at + ahead * gain); return;
    // (a walker's feet keep to the ground they stand on: it strides as far as it goes, and round as far as it turns, its feet `top` metres from its middle)
    case 'stride': {
      const round = turn * (r.top ?? 1), way = Math.abs(ahead) + Math.abs(round), walk = (r.walk ??= { ahead: 0, turn: 0 }), k = 1 - Math.exp(-dt * 7), on = !aloft && way > 0.02 * dt;
      if (!on && !walk.ahead && !walk.turn) return;
      walk.ahead += ((on ? ahead / way : 0) - walk.ahead) * k; walk.turn += ((on ? round / way : 0) - walk.turn) * k;
      const stands = !on && Math.hypot(walk.ahead, walk.turn) < 0.03;
      if (stands) walk.ahead = walk.turn = 0;
      r.at = stands ? r.base : (at + way * gain) % 360;
      r.pose!(r.at, walk.ahead, walk.turn);
      return;
    }
    case 'steer': near(going ? clamp(bend, r.min, r.max) : r.base, 7); return;
    // (an engine runs up as it is about to go, and down once it stands)
    case 'rotor': {
      const to = going || aloft ? r.top ?? 1100 : 0;
      r.speed += (to - r.speed) * (1 - Math.exp(-dt * (to ? 1.6 : 0.7)));
      if (r.speed > 1) setNode(r, (at + r.speed * dt) % 360);
      return;
    }
    case 'gear': near(aloft ? (Math.abs(r.max) > Math.abs(r.min) ? r.max : r.min) : r.base, 1.4); return;
    // (what rises on its fans turns them forward to fly)
    case 'tilt': near(going && aloft ? r.top ?? r.max : r.base, 1.1); return;
    case 'trail': if (going) setNode(r, r.max * (0.45 + 0.25 * Math.sin(WEATHER_NOW.time * 23 + r.max))); else if (at) setNode(r, 0); return;
    default: near(r.base, 6);
  }
}

/** how a joint that nothing outside the model moves swings by itself, a wing, a tail, a jaw, a feeler: its angle at the time `t` (its size, for one that swells) */
export function swing(r: RigNode, t: number, { moving = false, flying = false, gait = 0 } = {}): number {
  if (r.role === 'leg' && !moving) return r.scale ? r.base : 0;
  const wave = (pace: number, phase = r.phase) => (Math.sin(t * pace + phase) + 1) / 2, own = r.speed * 1.6;
  let u: number;
  switch (r.role) {
    case 'wing': u = flying ? (Math.sin(t * 18) * (/right|R$/.test(r.name) ? -1 : 1) + 1) / 2 : 0.35 + 0.3 * wave(own); break;
    case 'leg': u = (Math.sin(gait + r.phase) + 1) / 2; break;
    case 'tail': u = wave(moving ? own * 2.5 : own); break;
    case 'jaw': u = r.scale ? (Math.sin(t * 0.7 + r.phase) > 0.93 ? 1 : 0.05) : 0.18 * wave(r.speed); break;
    default: u = wave(own);
  }
  return r.min + (r.max - r.min) * u;
}

/** a belt runs from one end of its range to the other, `gain` metres a second, and starts again where it looks the same */
const around = (r: RigNode, v: number) => { const span = r.max - r.min; return span > 0 ? r.min + ((((v - r.min) % span) + span) % span) : r.min; };
/** a sieve shakes, a load swings: from end to end of its range and back, `gain` times a second */
const toAndFro = (r: RigNode, t: number, phase: number) => (r.min + r.max) / 2 + ((r.max - r.min) / 2) * Math.sin(2 * Math.PI * (r.gain ?? 1) * t + phase);

const ease = (r: RigNode, to: number, dt: number, pace: number) => { r.node.rotation[r.axis] += wrapAngle(to - r.node.rotation[r.axis]) * (1 - Math.exp(-dt * pace)); };

/**
 * Moves a part of a model that something outside it moves: the wind turns a vane, fills a windsock and drives the sails
 * of a mill, a sign or a bell swings in it, a door opens for whoever comes near; the wheels of a vehicle turn as it is
 * driven. (What lives moves by itself.)
 */
export function drive(r: RigNode, dt: number, at: Setting) {
  const { time: t, wind, gust, heading, swell } = WEATHER_NOW, gain = r.gain ?? 1, kt = wind * 1.944;
  if (r.driver === 'loop') { setNode(r, around(r, (r.at ?? r.min) + gain * dt)); return; }
  if (r.driver === 'sweep') { setNode(r, toAndFro(r, t, at.phase)); return; }
  if (r.pose && r.driver === 'spin') { setNode(r, ((r.at ?? 0) + 60 * gain * dt) % 360); return; }
  if (r.pose && (at.ride || r.driver !== 'door')) { ride(r, dt, at.ride ?? STANDS); return; }
  switch (r.driver) {
    case 'spin': r.node.rotation[r.axis] += gain * dt; return;
    case 'wind-speed': r.node.rotation[r.axis] += Math.min(r.top ?? 16, gust * gain) * dt; return;
    // (the head of a turbine is heavy: it comes round slowly and does not flutter)
    case 'wind-direction': { const heavy = r.name === 'nacelle'; ease(r, heading - at.yaw + (heavy ? 0 : 0.09 * Math.sin(t * 1.7 + at.phase) * clamp(gust / 9, 0, 1)), dt, heavy ? 0.8 : 3); return; }
    // a windsock's rings hang in a calm and stand out in a fresh wind, the last of them flapping most
    case 'wind-droop': ease(r, r.base + DEG * (r.min + (r.max - r.min) * (1 - clamp((kt - 1) / 25, 0, 1) ** 2 * (3 - 2 * clamp((kt - 1) / 25, 0, 1))) + Math.sin(t * (4 + kt * 0.12) - Number(r.name.slice(-1)) * 0.9) * clamp(kt / 24, 0, 1) * 4.5), dt, 6); return;
    case 'swing': setNode(r, r.max * Math.sin(t * (0.8 + 0.5 * gain) + at.phase) * clamp(Math.max(gust / 18, swell) + 0.1, 0, 1)); return;
    case 'wind-sway': {
      // the crown leans the way the wind blows, whichever way the tree itself stands
      const lean = DEG * Math.abs(r.max) * clamp(gust / 18, 0, 1.4) * (0.75 + 0.35 * Math.sin(t * 1.6 + at.phase)), to = heading - at.yaw, k = 1 - Math.exp(-dt * 4);
      r.node.rotation.x += (Math.cos(to) * lean - r.node.rotation.x) * k; r.node.rotation.z += (-Math.sin(to) * lean - r.node.rotation.z) * k;
      return;
    }
    default: {
      const e = r.node.matrixWorld.elements, w = at.walker, near = !!w && Math.hypot(e[12] - w.x, e[14] - w.z) < 2.6 && Math.abs(e[13] - w.y) < 2.6, was = r.open ?? 0, to = r.hold ?? (near ? 1 : 0);
      if (was === to) return;
      r.open = Math.abs(to - was) < 0.004 ? to : was + (to - was) * (1 - Math.exp(-dt * 3.5));
      const shut = r.pose ? r.base : 0;
      setNode(r, shut + ((Math.abs(r.max) > Math.abs(r.min) ? r.max : r.min) - shut) * r.open);
    }
  }
}

/** the wind or its own motor keeps it moving; a door, a wheel and the like wait for someone */
export const byItself = (r: RigNode) => !!r.driver && (['spin', 'loop', 'sweep', 'swing'].includes(r.driver) || r.driver.startsWith('wind-'));

/** moves a part to where it is at the time `t`: what turns on and on has turned since 0, all else is where `drive` takes it in the end */
export function driveTo(r: RigNode, t: number, at: Setting) {
  if (r.driver === 'spin' && r.pose) setNode(r, (60 * (r.gain ?? 1) * t) % 360);
  else if (r.driver === 'loop') setNode(r, around(r, r.base + (r.gain ?? 1) * t));
  else if (r.driver === 'sweep') setNode(r, toAndFro(r, t, at.phase));
  else if (r.driver === 'spin') r.node.rotation[r.axis] = r.base + (r.gain ?? 1) * t;
  else if (r.driver === 'wind-speed') r.node.rotation[r.axis] = r.base + Math.min(r.top ?? 16, WEATHER_NOW.wind * (r.gain ?? 1)) * t;
  else drive(r, 1e3, at);
}
