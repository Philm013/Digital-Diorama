import * as THREE from 'three';
import { inPhotographs, isMachine, type BuiltModel } from '../assets/builder.ts';
import { footprintOf, isCovered, spanLevel } from '../assets/footprint.ts';
import { seasonParams } from '../assets/season.ts';
import { boxOf } from '../assets/sizes.ts';
import type { AssetDef } from '../assets/types.ts';
import type { EnvDoc } from '../core/types.ts';
import { clamp } from '../core/util.ts';
import type { Covered } from '../cover/Planting.ts';
import type { Scenery } from './Scenery.ts';

/** Something placed in a world, however the app keeps it: what it is, the node that stands for it, and its model once that is built. */
export interface Placed {
  readonly def: AssetDef;
  readonly root: THREE.Object3D;
  readonly model?: BuiltModel | null;
  /** it keeps the height it was given, clear of the ground: on something else, or on legs of its own */
  readonly raised: boolean;
}

/** the height above the ground (or the bed) that something is placed at when it says nothing else: birds fly, fish swim */
export function liftOf(def: AssetDef): number {
  if (isMachine(def) || def.category === 'furniture') return 0;
  if (def.loco === 'fly') return def.family === 'bird' || (def.realLength ?? 1) > 0.15 ? 3.5 : 0.9;
  return def.loco === 'swim' || def.water === 'column' ? 1.2 : 0;
}

/** whether something wants level ground under it: a building or a tent, but not a bridge, a boat, or a part of a building */
export function wantsLevel(def: AssetDef): boolean {
  const b = def.category === 'human' && def.spans === undefined && !def.water && !def.id.startsWith('part/') ? boxOf(def.id) : null;
  return !!b && Math.min(b[3] - b[0], b[5] - b[2]) > 2.5;
}

/** where something stands in a world: its place, its heading, its height above the ground, and how tall and long it is there (m) */
export interface Stand { x: number; z: number; yaw: number; lift: number; tall: number; long: number }
export interface Footing {
  y: number;
  /** on the ground, afloat on the water, swimming in it, up to the chest in it, or in the air */
  how: 'stands' | 'floats' | 'swims' | 'wades' | 'flies';
  ground: number;
  water: number | null;
}
/**
 * How deep a boat or a buoy of this height lies in the water: how far it reaches below its waterline (y = 0). Nothing for
 * the keel of an iceberg, the stems of water lilies and the arms of a jelly, which are in the bed where the water is shallow.
 */
export function draftOf(def: AssetDef, tall: number): number {
  const b = def.water === 'surface' && (def.category === 'vehicles' || def.category === 'human') ? boxOf(def.id) : null;
  return b && b[4] > 0 ? Math.max(0, -b[1]) * (tall / b[4]) : 0;
}
/** how high something comes to be at its place, by its kind: boats on the water, fish in it, birds over it, bridges on their banks, everything else on the ground */
export function footingOf(def: AssetDef, at: Stand, land: { groundAt(x: number, z: number): number; waterAt(x: number, z: number): number | null }): Footing {
  const { x, z, lift, tall } = at, ground = land.groundAt(x, z), water = land.waterAt(x, z), as = (how: Footing['how'], y: number): Footing => ({ y, how, ground, water });
  if (def.water === 'surface') {
    // (on land, and in water too shallow for it, a boat stands on its keel)
    const keel = ground + draftOf(def, tall);
    return water === null || water < keel ? as('stands', keel) : as('floats', water);
  }
  if (def.water === 'bed') return as('stands', ground);
  if (def.loco === 'scenery' || def.loco === 'sessile') return as('stands', (def.spans === undefined ? ground : spanLevel(def.spans, at.long / 2, x, z, at.yaw, land)) + lift);
  if (def.loco === 'swim' || def.water === 'column') {
    if (water === null || water <= ground + 0.2) return as('stands', ground);
    const bottom = ground + 0.12;
    return as('swims', clamp(ground + lift, bottom, Math.max(bottom, water - Math.max(0.15, tall * 0.6))));
  }
  if (def.loco === 'fly' && lift > 0.05) return as('flies', Math.max(ground + lift, water === null ? -Infinity : water + 0.3));
  // (a walker wades, then swims with its head above the water)
  if (def.loco !== 'drive' && water !== null && water - ground > tall * 0.55) return as('wades', water - tall * 0.55);
  return as('stands', ground + Math.max(0, lift));
}

const radiusOf = (p: Placed) => (p.model?.radius ?? 0.5) * p.root.scale.x;

/** tells the scenery about the things placed in its world: what keeps rain and snow off, what the water parts round, where nothing grows, and where smoke rises */
export function furnish(scenery: Scenery, placed: () => Iterable<Placed>) {
  const still = () => [...placed()].filter(({ def }) => def.category !== 'animals' && def.category !== 'sky');
  // (snow and rain fall through plants and past small things)
  scenery.solids = () => still().filter((p) => p.def.category !== 'plants' && !(p.def.category === 'furniture' && radiusOf(p) < 0.4)).map((p) => p.root);
  scenery.standing = () => still().filter((p) => p.def.water !== 'surface').map((p) => p.root);
  scenery.covers = () => coveredBy(placed());
  scenery.taken = () => coveredBy(placed(), true);
  scenery.outlets = () => [...placed()].flatMap((p) => (!p.root.visible || !p.model ? [] : p.model.outlets.map((o) => {
    const { x, y, z } = o.getWorldPosition(new THREE.Vector3());
    return { x, y, z, size: ((o.userData.size as number) ?? 1) * p.root.scale.x, sunk: p.def.water === 'bed' };
  })));
}

/**
 * Which spots lie under a rock, a tree stump, a water feature or a floor, and with `parked` also under vehicles, which
 * leave the grass as it is. What it gives also takes `high`: only buildings and other structures over 2.2 m count.
 */
function coveredBy(placed: Iterable<Placed>, parked = false): Covered {
  const SIDE = 8, by = new Map<number, Covered[]>(), at = (x: number, z: number) => Math.floor(x / SIDE) * 65536 + Math.floor(z / SIDE);
  for (const p of placed) {
    const { category, family } = p.def, m = p.model;
    let r = radiusOf(p) * 0.8, on: Covered;
    if (!m || category === 'animals') continue;
    p.root.updateWorldMatrix(true, false);
    const e = p.root.matrixWorld.elements, ax = e[12], az = e[14];
    if (family === 'structure' || family === 'works' || family === 'furniture' || (parked && family === 'vehicle')) {
      // (bridges and jetties stand clear of the ground)
      if (p.raised) continue;
      const f = footprintOf(m), wide = Math.hypot(e[0], e[2]) || 1, c = e[0] / wide, s = -e[2] / wide, k = 1 / wide;
      r = radiusOf(p) * 1.45;
      const low = (family !== 'structure' && family !== 'works') || m.height * wide < 2.2;
      on = (x, z, high) => { if (high && low) return false; const dx = (x - ax) * k, dz = (z - az) * k; return isCovered(f, dx * c - dz * s, dx * s + dz * c); };
    } else if (family === 'water' || family === 'rock' || family === 'builtin') { const rr = r * r; on = (x, z, high) => !high && (x - ax) ** 2 + (z - az) ** 2 < rr; } else continue;
    for (let i = Math.floor((ax - r) / SIDE); i <= Math.floor((ax + r) / SIDE); i++) for (let j = Math.floor((az - r) / SIDE); j <= Math.floor((az + r) / SIDE); j++) { const key = i * 65536 + j, list = by.get(key); if (list) list.push(on); else by.set(key, [on]); }
  }
  return (x, z, high) => by.get(at(x, z))?.some((on) => on(x, z, high)) ?? false;
}

/** lets the wind, the water and the weather at a model that was just built */
export function expose(scenery: Scenery, d: AssetDef, m: BuiltModel) {
  // (a tree whose model has a crown of its own to move is moved by the drivers)
  const under = d.water === 'bed', strength = d.sway ?? (m.rig.some((r) => r.driver === 'wind-sway') || d.category !== 'plants' || d.family === 'water' ? 0 : under ? 1 : d.family === 'plant' ? 0.6 : 0.35);
  scenery.adopt(m.object, d.category === 'animals' ? 'skin' : 'solid', { sway: strength ? { height: m.height / (m.exhibitScale || 1), strength, under } : undefined, bleaches: d.bleaches });
}

/** whether a change of the environment builds something in another way: photographed or drawn, or for another season */
export const wearsAnew = (def: AssetDef, now: EnvDoc, was: EnvDoc): boolean =>
  (now.look !== was.look && inPhotographs(def)) || (now.season !== was.season && JSON.stringify(seasonParams(def, now.season)) !== JSON.stringify(seasonParams(def, was.season)));
