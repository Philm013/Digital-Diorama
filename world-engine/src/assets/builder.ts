import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { ANIMALS as WILDFORM } from './models/wildform/species.ts';
import { WILDFORM_SIZE_FIX } from './data-wildform.ts';
import type { AssetDef } from './types.ts';
import { loadModule, type AssetModule, type RigSpec } from './modules.ts';
import { outletsOf } from './outlets.ts';
import { BUILTINS } from './models/builtin/index.ts';
import { LOOK, dressModel, joinWorn } from '../materials/dress.mjs';
import { leavesReady } from '../materials/leaves.mjs';
import { wear } from './models/wear.mjs';
import type { Quality } from '../core/types.ts';

export type RigRole = 'head' | 'tail' | 'wing' | 'leg' | 'jaw' | 'body' | 'other';
export interface RigNode {
  name: string;
  node: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  min: number; // degrees (or scale)
  max: number;
  speed: number;
  phase: number;
  scale: boolean;
  role: RigRole;
  base: number;
  /** user/script override in degrees (or scale); null = automatic */
  hold: number | null;
  /** it slides along its axis (min and max in metres) instead of turning */
  slide?: boolean;
  /** moved by something other than the model's own life: the weather (see motion/drivers.ts), or whoever opens it */
  driver?: string;
  gain?: number;
  /** the most a driver gives (turns a second for something that spins) */
  top?: number;
  /** how far a door stands open now (0..1) */
  open?: number;
  /** a joint its model moves itself, with all that follows it, and where it is now */
  pose?: (v: number, ahead?: number, turn?: number) => void;
  at?: number;
  /** a walker on its way: how much of a whole step it goes ahead and round to the left */
  walk?: { ahead: number; turn: number };
}

export interface BuiltModel {
  /** wrapper: yaw-corrected, exhibit-scaled, centred */
  object: THREE.Group;
  raw: THREE.Object3D;
  clips: THREE.AnimationClip[];
  rig: RigNode[];
  /** the joints it has; a machine is built `whole`, as one mesh without those someone has to move (its doors stay: they open for whoever comes), unless `mergeForProduction` is off (null: what it is made of never changes) */
  joints: string[];
  whole: boolean | null;
  /** the places that smoke comes out of (see outlets.ts) */
  outlets: THREE.Object3D[];
  update?: (t: number) => void;
  setNight?: (v: number) => void;
  height: number;
  radius: number;
  /** half the footprint across the body (local x) */
  halfWidth: number;
  length: number;
  exhibitScale: number;
  /**
   * pivot-legged walkers: the mean distance a foot sweeps along the ground between its leg's two extreme angles (model
   * units), so the gait can step at the cadence that keeps pace with the ground
   */
  legStroke?: number;
  skinned: boolean;
  /** the simple shape its skin can be drawn as from afar (see drawSimply) */
  far?: { skin: THREE.SkinnedMesh; full: THREE.BufferGeometry; simple: THREE.BufferGeometry };
  triangles: number;
  schema: Record<string, import('./modules.ts').ParamSpec>;
}

const WILD_BY_ID = Object.fromEntries(WILDFORM.map((a) => [a.id, a]));

export function exhibitScale(length: number) {
  if (!(length > 0)) return 1;
  const target = Math.max(length, 0.3 + 0.7 * Math.sqrt(length));
  return target / length;
}

function roleOf(name: string): RigRole {
  const n = name.toLowerCase();
  if (n.includes('wing') || n.startsWith('humerus') || n.includes('flipper') || n === 'fin') return 'wing';
  if (n.startsWith('leg') || n.startsWith('thigh') || n.startsWith('shin') || n.startsWith('arm') || n.startsWith('forearm')) return 'leg';
  if (n.includes('tail') || n === 'rattle' || n.includes('fluke')) return 'tail';
  if (n.includes('head') || n.includes('neck') || n.includes('cranium')) return 'head';
  if (n.includes('jaw') || n.includes('tongue') || n.includes('throat') || n.includes('dewlap') || n.includes('valve')) return 'jaw';
  if (n === 'body' || n === 'shell') return 'body';
  return 'other';
}

/** Merge sibling meshes that share a material so each animated pivot costs one draw call. */
export function consolidate(root: THREE.Object3D) {
  const parents = new Set<THREE.Object3D>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && o.parent && !Array.isArray(m.material)) parents.add(o.parent);
  });
  for (const parent of parents) {
    const meshes = parent.children.filter((c) => (c as THREE.Mesh).isMesh && !(c as THREE.SkinnedMesh).isSkinnedMesh && c.children.length === 0 && !Array.isArray((c as THREE.Mesh).material)) as THREE.Mesh[];
    if (meshes.length < 2) continue;
    const byMat = new Map<THREE.Material, THREE.Mesh[]>();
    for (const m of meshes) {
      const mat = m.material as THREE.Material;
      if (!byMat.has(mat)) byMat.set(mat, []);
      byMat.get(mat)!.push(m);
    }
    for (const [mat, list] of byMat) {
      if (list.length < 2) continue;
      const names = Object.keys(list[0].geometry.attributes).filter((k) => list.every((m) => k in m.geometry.attributes && m.geometry.attributes[k].itemSize === list[0].geometry.attributes[k].itemSize));
      if (!names.includes('position')) continue;
      const anyIndexed = list.some((m) => m.geometry.index), allIndexed = list.every((m) => m.geometry.index);
      const geos = list.map((m) => {
        let g = m.geometry.clone();
        if (anyIndexed && !allIndexed && g.index) g = g.toNonIndexed();
        for (const k of Object.keys(g.attributes)) if (!names.includes(k)) g.deleteAttribute(k);
        for (const k of Object.keys(g.morphAttributes)) delete (g.morphAttributes as Record<string, unknown>)[k];
        m.updateMatrix();
        g.applyMatrix4(m.matrix);
        return g;
      });
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      joinWorn(merged, list.map((m) => m.geometry));
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `${parent.name || 'part'}-merged`;
      mesh.castShadow = list.some((m) => m.castShadow);
      mesh.receiveShadow = true;
      mesh.renderOrder = list[0].renderOrder;
      for (const m of list) { parent.remove(m); m.geometry.dispose(); }
      parent.add(mesh);
    }
  }
}

/** One mesh for each material of a whole model, as it is posed (what is hidden is left out). */
function flatten(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const flat = new THREE.Group(), toRoot = root.matrixWorld.clone().invert();
  const visit = (o: THREE.Object3D) => {
    if (!o.visible) return;
    const m = o as THREE.Mesh;
    if (m.isMesh) { const copy = new THREE.Mesh(m.geometry, m.material); copy.applyMatrix4(toRoot.clone().multiply(m.matrixWorld)); copy.castShadow = m.castShadow; copy.renderOrder = m.renderOrder; flat.add(copy); }
    o.children.forEach(visit);
  };
  visit(root);
  consolidate(flat);
  root.clear();
  root.add(...flat.children);
}

/**
 * Gives the points that a generator left without a direction (the tip of a tube, a closed seam) that of the faces round
 * them: without one their light cannot be worked out, and they stand out as white specks.
 */
function mend(root: THREE.Object3D) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  root.traverse((o) => {
    const g = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry : null, n = g?.attributes.normal, p = g?.attributes.position;
    if (!g || !n || !p) return;
    const lost = new Map<number, THREE.Vector3>();
    for (let i = 0; i < n.count; i++) if (!(Math.abs(n.getX(i)) + Math.abs(n.getY(i)) + Math.abs(n.getZ(i)) > 1e-6)) lost.set(i, new THREE.Vector3());
    if (!lost.size) return;
    const ix = g.index, count = ix ? ix.count : p.count, at = (k: number) => (ix ? ix.getX(k) : k);
    for (let k = 0; k + 2 < count; k += 3) {
      const of = [at(k), at(k + 1), at(k + 2)];
      if (!of.some((i) => lost.has(i))) continue;
      a.fromBufferAttribute(p, of[0]); b.fromBufferAttribute(p, of[1]).sub(a); c.fromBufferAttribute(p, of[2]).sub(a); b.cross(c);
      for (const i of of) lost.get(i)?.add(b);
    }
    for (const [i, d] of lost) { if (d.lengthSq() < 1e-24) d.set(0, 1, 0); d.normalize(); n.setXYZ(i, d.x, d.y, d.z); }
  });
}

/** what is built whole while nobody moves its joints, and in its parts when a script or a driver does */
export const isMachine = (def: AssetDef) => def.family === 'vehicle' || def.family === 'works';
/** the models whose joints are set in their settings (`joint:door`) and moved by scripts: machines, not animals */
const jointed = (def: AssetDef, mod: AssetModule) => !!mod.setPose && !!mod.rig && (isMachine(def) || (def.family === 'added' && def.category !== 'animals'));
const JOINT = 'joint:';
const inWords = (k: string) => k.replace(/([A-Z])/g, (c) => ' ' + c.toLowerCase()).replace(/^./, (c) => c.toUpperCase());
/** the joints a model has with these settings, and where they are as it is built */
const jointsOf = (mod: AssetModule, params: Record<string, unknown>) => ({ names: mod.jointsOf?.(params) ?? Object.keys(mod.rig!), rest: mod.poseOf?.(params) ?? {} });
/** a slider for each joint someone would set by hand (not the ones that turn as it drives, or by themselves) */
function jointSettings(rig: Record<string, RigSpec>, { names, rest }: ReturnType<typeof jointsOf>) {
  const out: Record<string, import('./modules.ts').ParamSpec> = {};
  for (const k of names) {
    const r = rig[k], [a, b] = r.range;
    if (r.driver && !['steer', 'gear', 'stride', 'door'].includes(r.driver)) continue;
    const metres = r.motion === 'slide' || r.motion === 'shutter', grows = r.motion === 'scale';
    out[JOINT + k] = {
      type: 'range', label: r.label ?? inWords(k), group: 'Moving parts', default: rest[k] ?? 0, min: Math.min(a, b), max: Math.max(a, b), step: metres || grows ? 0.01 : 1, ...(grows ? {} : { unit: metres ? 'm' : '°' }),
      affects: 'pose', describe: r.describe,
    };
  }
  return out;
}

/** models that are built in another way for a world of photographs (the ground, the rocks and the furniture take them on as they are) */
export const inPhotographs = (def: AssetDef) => def.family === 'structure' || LEAFED(def) || PIECED.has(def.family);
/** families put together from plain pieces that a colour tells apart: what each is made of is laid on it (models/wear.mjs) */
const PIECED = new Set(['water', 'weather', 'builtin']);
/** dresses such a model in the realistic look, as its module has it */
const worn = (raw: THREE.Object3D, p: Record<string, unknown>, made: AssetModule['MADE']) => { if (p.real && raw.userData.zones) wear(raw, raw.userData.zones, typeof made === 'function' ? made(p) : made); };
/** families with photographed leaves */
const LEAFED = (def: AssetDef) => ['flora', 'deciduous', 'water', 'weather'].includes(def.family);

function qualityParams(def: AssetDef, q: Quality): Record<string, unknown> {
  switch (def.family) {
    case 'mammal': return { detail: q === 'high' ? 'Fast' : q === 'medium' ? 'Light' : 'Low' };
    case 'bird': return { detail: q === 'high' ? 'standard' : 'draft' };
    // (small animals are shown magnified, so they keep their standard detail on the medium tier)
    case 'fish': case 'bug': case 'sea': return { detail: q === 'low' ? 'draft' : 'standard' };
    case 'wildform': return { detailLevel: q === 'high' ? 'Studio' : 'Draft', mergeForProduction: false };
    // (in a crown thinner than 0.46 each limb forks in two in place of three: a dense one that is thinned to that gets larger leaves)
    case 'deciduous': return { leafDetailLevel: 'low', ...(q === 'low' && { foliageDensity: 0.3, leafSizeScale: Number(def.params?.foliageDensity) > 0.46 ? 2 : 1 }) };
    case 'flora': case 'rock': return { detail: q };
    case 'water': return q === 'low' ? { resolution: 'low' } : {};
    case 'structure': return { detail: q };
    case 'vehicle': case 'works': return { detail: q, mergeForProduction: true };
    case 'weather': return { mergeForProduction: true };
    case 'garden': case 'furniture': return { detail: q, mergeForProduction: true };
    case 'added': return { detail: q, mergeForProduction: true };
    // Worldflora plants are very detailed; trim plumes/flowers/foliage on lower tiers
    case 'plant': return q === 'high' ? {} : q === 'medium'
      ? { grassPlumeFullness: 0.3, flowerDensity: 0.35, foliageCharacter: 0.45, branchingDensity: 0.35, flowering: 0.25 }
      : { flowering: 0.08, grassPlumeFullness: 0.2, flowerDensity: 0.2, foliageCharacter: 0.25, maturity: 0.65, branchingDensity: 0.25 };
    default: return {};
  }
}

interface Proto {
  raw: THREE.Object3D;
  clips: THREE.AnimationClip[];
  schema: Record<string, import('./modules.ts').ParamSpec>;
  rigSpec: Record<string, RigSpec>;
  /** for a model with joints: moves them, where they are (`rest`: as it is built, `pose`: put elsewhere by its settings), and whether it was built without them */
  joints?: { names: string[]; move: NonNullable<AssetModule['setPose']>; rest: Record<string, number>; pose: Record<string, number>; whole: boolean };
  /** the space it takes up, turned to face +z (every copy of it is the same) */
  box?: THREE.Box3;
}
const protoCache = new Map<string, Promise<Proto>>();
/** families whose modules may bring clips for their bones */
const RIGGED = new Set(['mammal', 'bird', 'reptile', 'fish', 'bug', 'sea', 'added']);
/** families whose settings depend on what is built: a species, or a building's plan */
const BY_PARAMS = new Set(['flora', 'structure', 'furniture']);
/** families whose objects carry their own update closures — never cloned */
const UNIQUE = new Set(['water', 'aquarium', 'builtin']);
/** added assets found to do the same */
const alive = new Set<string>();

async function buildRaw(def: AssetDef, params: Record<string, unknown>): Promise<Proto> {
  if (def.path.startsWith('builtin:')) {
    const b = BUILTINS[def.path.slice(8)], raw = b.createAsset(params);
    worn(raw, params, b.MADE); dressModel(raw, { look: LOOK, seed: def.id });
    mend(raw);
    return { raw, clips: [], schema: b.params, rigSpec: b.rig ?? {} };
  }
  const mod: AssetModule = await loadModule(def.path);
  const p = { ...params };
  let schema = mod.params ?? {};
  if (def.family === 'wildform') {
    const cfg = WILD_BY_ID[String(p.__animal)];
    p.__animal = cfg;
    if (mod.getSchema) schema = mod.getSchema(cfg);
  } else if (BY_PARAMS.has(def.family) && mod.getSchema) schema = mod.getSchema(p);
  let joints: Proto['joints'];
  if (jointed(def, mod)) {
    const pose: Record<string, number> = {}, own = jointsOf(mod, p), { names, rest } = own;
    for (const k of Object.keys(p)) if (k.startsWith(JOINT)) { const name = k.slice(JOINT.length), v = Number(p[k]); if (names.includes(name) && v !== (rest[name] ?? 0)) pose[name] = v; delete p[k]; }
    joints = { names, move: mod.setPose!, rest, pose, whole: p.mergeForProduction !== false };
    // (posed, it is built in its parts, and put together after; some see to that themselves)
    if (mod.jointsOf) p.pose = pose; else if (Object.keys(pose).length) p.mergeForProduction = false;
    schema = { ...schema, ...jointSettings(mod.rig!, own) };
  }
  const raw = mod.createAsset(p);
  if (PIECED.has(def.family)) worn(raw, p, mod.MADE);
  if (joints && !mod.jointsOf && p.mergeForProduction === false) { joints.move(raw, joints.pose); if (joints.whole) flatten(raw); else consolidate(raw); }
  if (def.family === 'wildform') {
    // some Wildform plans are built at the wrong real size (see WILDFORM_SIZE_FIX); scale about the origin and
    // scale the ground offset with it, so the model still stands on y = 0
    const fix = WILDFORM_SIZE_FIX[String(def.params.__animal)];
    if (fix && fix !== 1) { raw.scale.multiplyScalar(fix); raw.position.multiplyScalar(fix); }
  }
  let clips: THREE.AnimationClip[] = [];
  if (RIGGED.has(def.family) && mod.createClips) clips = mod.createClips(raw);
  else if (raw.animations?.length) clips = raw.animations;
  let rigSpec = (mod.rig ?? {}) as Proto['rigSpec'];
  if (raw.userData.rig && !raw.userData.rigKey) rigSpec = raw.userData.rig as Proto['rigSpec'];
  if (def.family === 'wildform' || def.family === 'reptile') consolidate(raw);
  // (an animal or an added model names what it wears on its materials, so that its module needs nothing of the engine)
  dressModel(raw, { look: LOOK, seed: def.id });
  mend(raw);
  return { raw, clips, schema, rigSpec, joints };
}

export async function buildModel(def: AssetDef, userParams: Record<string, unknown>, quality: Quality, trueScale: boolean, cache = true): Promise<BuiltModel> {
  const real = LOOK.value > 0 && inPhotographs(def) && (!LEAFED(def) || (await leavesReady()));
  const params = { ...def.params, ...stripUndefined(qualityParams(def, quality)), ...(real ? { real } : {}), ...userParams };
  const key = def.id + '|' + JSON.stringify(params);
  let proto: Proto;
  let raw: THREE.Object3D;
  if (UNIQUE.has(def.family) || alive.has(def.id) || !cache) {
    proto = await buildRaw(def, params);
    raw = proto.raw;
  } else {
    let pp = protoCache.get(key);
    if (!pp) { pp = buildRaw(def, params); protoCache.set(key, pp); pp.catch(() => protoCache.delete(key)); }
    proto = await pp;
    let skinned = false;
    proto.raw.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned = true; });
    if (def.family === 'added' && typeof proto.raw.userData.update === 'function') { alive.add(def.id); protoCache.delete(key); raw = proto.raw; }
    else {
      raw = skinned ? skeletonClone(proto.raw) : proto.raw.clone(true);
      raw.userData = { ...proto.raw.userData };
    }
  }
  if (def.stripWater) {
    const drop: THREE.Object3D[] = [];
    raw.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !Array.isArray(m.material) && /^(water|foam)$/i.test((m.material as THREE.Material).name ?? '')) drop.push(m);
    });
    for (const m of drop) m.parent?.remove(m);
  }
  const object = new THREE.Group();
  object.name = 'model';
  const yawWrap = new THREE.Group();
  yawWrap.rotation.y = def.yaw ?? 0;
  yawWrap.add(raw);
  object.add(yawWrap);
  object.updateMatrixWorld(true);
  let hasSkin = false;
  raw.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) hasSkin = true; });
  // (measuring a skinned model turns each of its points with the bones: once is enough)
  const box = (hasSkin && proto.box) || new THREE.Box3().setFromObject(object, hasSkin);
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
  if (hasSkin) proto.box = box;
  const size = box.getSize(new THREE.Vector3());
  // centre animals and small things on their footprint so they turn on the spot
  if (def.category === 'animals' || (def.category === 'finds' && def.family === 'beach')) {
    const c = box.getCenter(new THREE.Vector3());
    yawWrap.position.x -= c.x;
    yawWrap.position.z -= c.z;
  }
  const length = Math.max(size.x, size.z);
  let ex = 1;
  if (!trueScale) {
    if (def.scale) ex = def.scale;
    else if (def.category === 'animals' && def.family !== 'water' && def.family !== 'aquarium') ex = exhibitScale(length);
  }
  object.scale.setScalar(ex);
  let skinned = false, tris = 0, far: BuiltModel['far'];
  raw.traverse((o) => {
    const m = o as THREE.Mesh;
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      const skin = o as THREE.SkinnedMesh, simple = (skin.geometry as THREE.BufferGeometry & { far?: THREE.BufferGeometry }).far;
      skinned = true;
      // (left out while it is out of view where its rig says how far it can reach)
      skin.frustumCulled = !!skin.boundingSphere;
      if (simple && simple !== skin.geometry) far = { skin, full: skin.geometry, simple };
    }
    if (m.isMesh) {
      // small potted-scale plants skip the shadow pass (they are the heaviest meshes), and light goes through glass
      // (what draws nothing, such as the lid that keeps water out of a boat, casts no shadow either, and nothing touches it)
      if ([m.material].flat().every((t) => !t.colorWrite)) { m.castShadow = false; m.raycast = () => {}; return; }
      m.castShadow = def.family !== 'plant' && def.family !== 'aquarium' && (m.castShadow || def.category !== 'habitats') && ![m.material].flat().every((t) => t.transparent && t.opacity < 0.6);
      m.receiveShadow = true;
      const g = m.geometry;
      tris += (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
    }
  });
  // rig nodes for procedural idle / gait animation
  const rig: RigNode[] = [], { joints } = proto;
  if (joints) {
    // (one that is built whole may still say which of its joints are there: those that move by themselves, and its doors)
    for (const name of (raw.userData.joints as string[] | undefined) ?? (joints.whole ? [] : joints.names)) {
      const spec = proto.rigSpec[name], base = joints.pose[name] ?? joints.rest[name] ?? 0, reach = (raw.userData.limits as Record<string, number[]> | undefined)?.[name] ?? spec.range;
      rig.push({
        name, node: raw.getObjectByName(name) ?? raw, axis: spec.axis as 'x' | 'y' | 'z', min: Math.min(...reach), max: Math.max(...reach), speed: 0, phase: 0, scale: false, role: 'other', base, hold: null,
        driver: spec.driver ?? 'held', gain: spec.gain ?? 1, top: spec.max, at: base, pose: (v, ahead, turn) => joints.move(raw, { [name]: v }, ahead, turn),
      });
    }
  } else if (!skinned) {
    for (const [name, spec] of Object.entries(proto.rigSpec ?? {})) {
      const node = raw.getObjectByName(name);
      if (!node || !spec || !Array.isArray(spec.range)) continue;
      const axis = (['x', 'y', 'z'].includes(spec.axis) ? spec.axis : 'y') as 'x' | 'y' | 'z';
      const isScale = spec.type === 'scale' || spec.axis === 'scale', slide = !!spec.slide || spec.mode === 'slide' || spec.mode === 'track';
      const driver = spec.driver ?? (def.family === 'structure' || (def.family === 'added' && def.category !== 'animals') ? 'door' : undefined);
      rig.push({
        name, node, axis, min: spec.range[0], max: spec.range[1], speed: spec.speed ?? 0.6, phase: spec.phase ?? Math.random() * 6,
        scale: isScale, role: roleOf(name), base: isScale ? node.scale[axis] : slide ? node.position[axis] : node.rotation[axis], hold: null,
        ...(slide ? { slide } : {}), ...(driver ? { driver, gain: spec.gain ?? 1, top: spec.max } : {}),
      });
    }
  }
  const ud = raw.userData as { update?: (t: number) => void; setNight?: (v: number) => void };
  return {
    object, raw, clips: proto.clips, rig, joints: joints ? joints.names : rig.map((r) => r.name), whole: joints ? joints.whole : null, outlets: outletsOf(object), legStroke: legStrokeOf(object, rig, ex),
    update: typeof ud.update === 'function' ? ud.update.bind(ud) : undefined,
    setNight: typeof ud.setNight === 'function' ? ud.setNight.bind(ud) : undefined,
    height: Math.max(0.05, box.max.y * ex), radius: Math.max(0.05, (length / 2) * ex), halfWidth: Math.max(0.03, (size.x / 2) * ex), length: length * ex,
    exhibitScale: ex, skinned, far, triangles: Math.round(tris), schema: proto.schema,
  };
}

/**
 * How far a pivot leg's foot (the lowest vertex under the pivot) travels along the ground between the leg's min and max
 * angles, averaged over the legs, in model units (undefined without leg pivots).
 */
function legStrokeOf(object: THREE.Object3D, rig: RigNode[], ex: number) {
  const legs = rig.filter((r) => r.role === 'leg' && !r.scale);
  if (!legs.length) return undefined;
  object.updateMatrixWorld(true);
  const v = new THREE.Vector3(), strokes: number[] = [];
  for (const r of legs) {
    let low: THREE.Vector3 | null = null, ly = Infinity;
    r.node.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.y < ly) { ly = v.y; low = v.clone(); } }
    });
    if (!low) continue;
    const local = r.node.worldToLocal(low), keep = r.node.rotation[r.axis];
    const at = (deg: number) => { r.node.rotation[r.axis] = r.base + deg * THREE.MathUtils.DEG2RAD; r.node.updateMatrixWorld(true); return r.node.localToWorld(local.clone()); };
    const a = at(r.min), b = at(r.max);
    r.node.rotation[r.axis] = keep; r.node.updateMatrixWorld(true);
    strokes.push(Math.hypot(a.x - b.x, a.z - b.z) / ex);
  }
  const s = strokes.length ? strokes.reduce((t, x) => t + x, 0) / strokes.length : 0;
  return s > 1e-4 ? s : undefined;
}

function stripUndefined(o: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
  return out;
}

/** draws an animal as its simple shape, or in full again; false where it has none, or is drawn so already */
export function drawSimply(m: BuiltModel, simply: boolean) {
  if (!m.far || (m.far.skin.geometry === m.far.simple) === simply) return false;
  m.far.skin.geometry = simply ? m.far.simple : m.far.full;
  return true;
}

/** buildings and machines have a simple shell, without rooms and small parts, for when they are far off */
export const hasShell = (def: AssetDef) => def.id.startsWith('building/') || isMachine(def);
export const buildShell = (def: AssetDef, params: Record<string, unknown>, trueScale: boolean) => buildModel(def, { ...params, detail: 'far' }, 'low', trueScale);
/** how near (m, from its walls) someone must be before a building of this radius is drawn in full */
export const fullWithin = (radius: number, q: Quality) => Math.min(70, Math.max(18, radius * 5)) * (q === 'low' ? 0.6 : q === 'high' ? 1.4 : 1);

/** the module a piece is made by, or null for one of the engine's own (builtin) */
export const moduleOf = async (def: AssetDef): Promise<AssetModule | null> => (def.path.startsWith('builtin:') ? null : loadModule(def.path));

/** all settings of a piece's model, with `params` of its own; assets/settings.ts picks the ones to show */
export async function getSchema(def: AssetDef, params: Record<string, unknown> = {}) {
  const mod = await moduleOf(def);
  if (!mod) return BUILTINS[def.path.slice(8)].params;
  if (def.family === 'wildform' && mod.getSchema) return mod.getSchema(WILD_BY_ID[String(def.params.__animal)]);
  if (BY_PARAMS.has(def.family) && mod.getSchema) return mod.getSchema({ ...def.params, ...params });
  if (jointed(def, mod)) return { ...mod.params, ...jointSettings(mod.rig!, jointsOf(mod, { ...def.params, ...params })) };
  return mod.params ?? {};
}

export function clearModelCache() { protoCache.clear(); }
