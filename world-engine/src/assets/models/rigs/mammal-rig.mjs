/**
 * MAMMAL-RIG: 171 mammals as one skin on one skeleton, with clips.
 *
 * mammals/animals.mjs grows an animal (its bones, skin, hair, eyes, horns) and poses it. This module makes that into a
 * model for an engine:
 *   createAsset(params)   the animal: a THREE.Group with a skeleton and one skinned mesh, drawn in one call
 *   createClips(asset)    its movements: walk, trot, gallop, the walk turning, idle, graze, alert, roar, sit, lie, rear
 *   setPose(asset, clip, phase)   the animal held at one moment of a clip, without a mixer
 *   params, species, rig  the settings, the names of the animals, the bones a program may turn
 *
 * It stands on y = 0 at its real size in metres and faces +z; its left side is +x.
 */
import * as THREE from 'three';
import { LEGS, SPECIES, between, boneList, dress, gaitOf, layout, lidOpen, lidsAt, pose, roomOf, sketch, solesOf, specOf, tune } from './mammals/animals.mjs';

const { clamp } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

/** every animal by its name, with the body plan it is built on */
const PLAN_OF = Object.fromEntries(Object.entries(SPECIES).flatMap(([plan, list]) => Object.keys(list).map((name) => [name, plan])));
export const species = Object.fromEntries(Object.keys(PLAN_OF).map((name) => [name, name]));

/* ─────────────────────────── SETTINGS ─────────────────────────── */
const slide = (group, label, min, max, def = 1, step = .01) => ({ type: 'range', group, label, min, max, step, default: def });
export const params = {
  species: { type: 'choice', group: 'Animal', label: 'Animal', default: 'Horse', options: Object.keys(PLAN_OF) },
  detail: { type: 'choice', group: 'Animal', label: 'Detail', default: 'Normal', options: ['Far', 'Low', 'Light', 'Fast', 'Normal', 'Fine'], describe: 'How fine its skin and hair are. Far is for animals a long way off.' },
  young: slide('Animal', 'Young', 0, 1, 0, .02),
  individual: { ...slide('Animal', 'Individual', 0, 99, 0, 1), describe: 'Every number is another animal of the same species, with its own build and markings.' },
  size: slide('Shape', 'Size', .25, 3),
  bodyLength: slide('Shape', 'Body length', .6, 1.7),
  girth: slide('Shape', 'Girth', .6, 1.7),
  legLength: slide('Shape', 'Leg length', .4, 1.7),
  legThickness: slide('Shape', 'Leg thickness', .5, 1.9),
  footSize: slide('Shape', 'Foot size', .5, 1.8),
  neckLength: slide('Shape', 'Neck length', .4, 2),
  neckThickness: slide('Shape', 'Neck thickness', .6, 1.7),
  neckAngle: slide('Shape', 'Neck angle', -40, 40, 0, 1),
  headSize: slide('Shape', 'Head size', .6, 1.7),
  muzzleLength: slide('Shape', 'Muzzle length', .5, 1.6),
  earSize: slide('Shape', 'Ear size', .2, 3),
  tailLength: slide('Shape', 'Tail length', .05, 2),
  hornSize: slide('Shape', 'Horn or tusk size', 0, 2),
  hairLength: slide('Shape', 'Hair length', 0, 2.2),
  ownCoat: { type: 'toggle', group: 'Coat', label: 'Use my colours', default: false },
  mainColor: { type: 'color', group: 'Coat', label: 'Main colour', default: '#a87a50' },
  bellyColor: { type: 'color', group: 'Coat', label: 'Belly', default: '#e8dcc8' },
  markColor: { type: 'color', group: 'Coat', label: 'Markings', default: '#2a1f1a' },
  pattern: { type: 'choice', group: 'Coat', label: 'Pattern', default: 'Plain', options: ['Plain', 'As the species', 'Stripes', 'Tiger', 'Spots', 'Rosettes', 'Patches', 'Net', 'Saddle', 'Belt', 'Points'] },
};
/** the settings that do something with these ones: a coat's colours and pattern once they are the user's own */
export const getRelevantParams = (p = {}) => Object.fromEntries(Object.entries(params).filter(([k, s]) => p.ownCoat || s.group !== 'Coat' || k === 'ownCoat'));
/** the settings asked for, with whatever is missing or makes no sense set to its default */
function settled(input) {
  const p = {};
  for (const [k, s] of Object.entries(params)) {
    const v = input?.[k];
    if (s.type === 'range') p[k] = v !== '' && v !== null && Number.isFinite(Number(v)) ? clamp(Number(v), s.min, s.max) : s.default;
    else if (s.type === 'choice') p[k] = s.options.includes(v) ? v : s.default;
    else if (s.type === 'toggle') p[k] = v === undefined ? s.default : v === true || v === 'true';
    else p[k] = typeof v === 'string' && v ? v : s.default;
  }
  return p;
}

/* ─────────────────────────── THE MODEL ─────────────────────────── */
// what the bones are called in a model (scripts and saved work name them so)
const CALLED = { Shoulder: 'Scapula', UpperArm: 'Arm', Fingers: 'Finger', Toes: 'Toe' };
const nameOf = (bone) => bone.replace(/^(\w+)_([LR])$/, (_, b, side) => (CALLED[b] ?? b) + side);
// how rough each kind of surface is; it travels with the colours, so that the whole animal can be one mesh (a glint is 0)
const ROUGH = { coat: .84, hair: .92, horn: .48, mouth: .45, wet: .34, eye: .12, glint: 0 };

/** what an animal wears in the realistic look: its colours and markings stay its own, the material gives its hair, its folds and its shine */
const PELTS = {
  short: { id: 'chestnut-horse-coat' }, fur: { id: 'red-fox-fur' }, long: { id: 'highland-cattle-hair' }, soft: { id: 'mink-dark-brown' },
  wool: { id: 'sheepskin' }, hide: { id: 'elephant-hide' }, skin: { id: 'rhino-hide', scale: .5, relief: .5 },
};
/** the pelt of an animal so high at the shoulder: a small one's hair is finer. Horn, mouth, wet noses and eyes are smoother than `where` and wear none. */
const peltOf = (pelt, h) => { const p = PELTS[pelt]; return { ...p, tint: 1, where: .7, scale: (p.scale ?? 1) * clamp(h / .5, .2, 1) }; };

/** one material for coat, horn, wet noses and eyes: the colour of a point has its roughness for its fourth part */
function skinMaterial(photo) {
  const m = new THREE.MeshStandardMaterial({ name: 'mammal', vertexColors: true, roughness: 1 });
  m.userData.photo = photo;
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * max(vColor.a, 0.12);')
      // (the light in its eye is the sky's, so it is brighter than anything white around it, and dims with the day)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (vColor.a < 0.02) reflectedLight.indirectDiffuse *= 2.6;');
  };
  m.customProgramCacheKey = () => 'mammal';
  return m;
}

/** all the parts of an animal as one skinned shape. bones: where each stands in the skeleton; lids: which bone carries each lid */
function weld(parts, bones, lids) {
  let points = 0, corners = 0;
  for (const q of parts) { q.n = q.geo.attributes.position.count; q.c = q.geo.index ? q.geo.index.count : q.n; q.twice = q.mat === 'mouth'; points += q.n * (q.twice ? 2 : 1); corners += q.c * (q.twice ? 2 : 1); }
  const position = new Float32Array(points * 3), normal = new Float32Array(points * 3), color = new Uint16Array(points * 4), skinIndex = new Uint8Array(points * 4), skinWeight = new Uint16Array(points * 4);
  const index = points > 65535 ? new Uint32Array(corners) : new Uint16Array(corners), v = V();
  let at = 0, ci = 0;
  for (const q of parts) {
    const { position: P, normal: N, color: C, skinIndex: S, skinWeight: W } = q.geo.attributes, I = q.geo.index?.array, rough = Math.round((ROUGH[q.mat] ?? .8) * 65535);
    const turn = q.q && (q.lid ? q.q.clone().multiply(lidOpen(q.lid)) : q.q), bone = q.lid ? lids.get(q) : q.bone ? bones.indexOf(q.bone) : -1;
    // (what is seen from both sides, like the inside of the mouth, stands twice, back to back)
    for (const side of q.twice ? [1, -1] : [1]) {
      for (let i = 0; i < q.n; i++) {
        const o = at + i;
        v.fromBufferAttribute(P, i); if (turn) v.applyQuaternion(turn); if (q.bone) v.add(q.pos); v.toArray(position, o * 3);
        v.fromBufferAttribute(N, i).multiplyScalar(side); if (turn) v.applyQuaternion(turn); v.toArray(normal, o * 3);
        for (let e = 0; e < 3; e++) color[o * 4 + e] = C ? Math.round(clamp(C.array[i * 3 + e], 0, 1) * 65535) : 65535;
        color[o * 4 + 3] = rough;
        if (bone >= 0) { skinIndex[o * 4] = bone; skinWeight[o * 4] = 65535; continue; }
        let sum = 0; for (let e = 0; e < 4; e++) sum += W.array[i * 4 + e]; let left = 65535, most = 0;
        for (let e = 0; e < 4; e++) { const w = Math.round(W.array[i * 4 + e] / sum * 65535); skinIndex[o * 4 + e] = w ? S.array[i * 4 + e] : 0; skinWeight[o * 4 + e] = w; left -= w; if (w > skinWeight[o * 4 + most]) most = e; }
        skinWeight[o * 4 + most] += left;
      }
      for (let i = 0; i < q.c; i += 3) for (const e of side > 0 ? [0, 1, 2] : [0, 2, 1]) index[ci++] = at + (I ? I[i + e] : i + e);
      at += q.n;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(color, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

// the skin; aiming at it goes by the simple shape, which is many times quicker to test than the full one
class Skin extends THREE.SkinnedMesh {
  raycast(ray, hits) { const full = this.geometry; this.geometry = full.far ?? full; super.raycast(ray, hits); this.geometry = full; }
}

const RIGS = new WeakMap(); // what createClips and setPose need to know of an asset
export function createAsset(input = {}) {
  const p = settled(input), s = tune(specOf(PLAN_OF[p.species], p.species), p), J = layout(s), list = boneList(s);
  const root = new THREE.Group(), bones = { Root: new THREE.Bone() }, above = {}, rest = {}, order = ['Root'], where = [V()];
  root.name = p.species; bones.Root.name = 'Root';
  for (const [name, parent, joint] of list) {
    const o = bones[name] = new THREE.Bone(); o.name = nameOf(name); o.rotation.order = 'YXZ';
    o.position.copy(J[joint]).sub(where[order.indexOf(parent)]); bones[parent].add(o);
    above[name] = parent; rest[name] = o.position.clone(); order.push(name); where.push(J[joint]);
  }
  const far = p.detail === 'Far', parts = far ? [] : dress(s, J, order, p.detail), all = order.map((n) => bones[n]), lids = new Map(), r = { s, J, bones, above, rest, lids: [], beds: [] };
  for (const q of parts) {
    if (q.lid) { // each eyelid has a bone of its own, in the middle of the eye
      const o = new THREE.Bone(); o.name = (q.lid > 0 ? 'LidTop' : 'LidLow') + (q.pos.x > 0 ? 'L' : 'R'); o.position.copy(q.pos).sub(J.head); bones.Head.add(o);
      lids.set(q, all.length); all.push(o); where.push(q.pos); r.lids.push([o, q.q, q.lid]);
    }
    if (q.bed) r.beds.push([q.bone, q.bed, q.bed.bones.map((b) => order[b]), q.bed.bones.map((b) => where[b])]);
  }
  // the simple shape for afar goes with the full one (geometry.far, and back by geometry.full): it fits the same skeleton, so a player can draw either
  const simple = weld(sketch(s, J, order), order, lids), shape = far ? simple : weld(parts, order, lids), mesh = new Skin(shape, skinMaterial(peltOf(s.pelt, s.h)));
  shape.far = simple; simple.full = shape;
  mesh.name = 'body'; mesh.castShadow = mesh.receiveShadow = true;
  root.add(bones.Root, mesh);
  mesh.bind(new THREE.Skeleton(all, where.map((v) => new THREE.Matrix4().makeTranslation(-v.x, -v.y, -v.z))), new THREE.Matrix4());
  r.soles = solesOf(r, shape.attributes, order); r.room = roomOf(shape.attributes, order);
  const box = shape.boundingBox, size = box.getSize(V()), legs = legsOf(r);
  mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); mesh.boundingSphere.radius *= 1.5; // (room for all of its movements)
  root.userData = { species: p.species, label: p.species, plan: PLAN_OF[p.species], params: p, dimensions: { width: size.x, height: box.max.y, length: size.z }, triangles: shape.index.count / 3, bones: all.map((o) => o.name), legs: legs.map(({ limb, k, ...leg }) => leg) };
  RIGS.set(root, { r, legs, moves: null });
  return root;
}
export default createAsset;

/* ── The legs, as an engine that sets the feet on uneven ground needs them (motion/legIK.ts): the bones from the shoulder blade or
   the thigh down, the joints at rest with the point that touches the ground last, and how a leg folds: 'panto' for hooves and paws,
   whose cannon follows the bone at the top by kp; 'sole' for flat feet, which keep their own turn. bend: the side of the line from
   shoulder or hip to foot that the elbow or knee lies on. sole: what the foot stands and rolls on (see solesOf in animals.mjs). ── */
function legsOf({ s, J, soles }) {
  const flat = !['hoof', 'paw', 'pillar'].includes(s.foot), out = [];
  const side = (a, b, c) => { const u = c.clone().sub(a), v = b.clone().sub(a); return Math.sign(u.z * v.y - u.y * v.z); };
  if (!LEGS[s.foot].arm) for (const k of ['_L', '_R']) {
    const j = ['blade', 'shoulder', 'elbow', 'wrist', 'knuckle', 'finger'].map((n) => J[n + k]);
    out.push({ limb: 'f', k, front: true, side: k === '_L' ? 1 : -1, chain: flat ? 'sole' : 'panto', bones: ['Shoulder', 'UpperArm', 'Forearm', 'Hand', 'Fingers'].map((n) => nameOf(n + k)), J: j.map((v) => v.toArray()), bend: side(j[1], j[2], flat ? j[3] : j[4]) || -1, kp: 0, sole: soles['f' + k] });
  }
  for (const k of ['_L', '_R']) {
    const j = ['hip', 'knee', 'hock', 'ball', 'toe'].map((n) => J[n + k]);
    out.push({ limb: 'b', k, front: false, side: k === '_L' ? 1 : -1, chain: flat ? 'sole' : 'panto', bones: ['Thigh', 'Shin', 'Foot', 'Toes'].map((n) => nameOf(n + k)), J: j.map((v) => v.toArray()), bend: side(j[0], j[1], j[2]) || 1, kp: s.foot === 'pillar' ? .4 : .9, sole: soles['b' + k] });
  }
  return out;
}

/* ─────────────────────────── MOVEMENTS ───────────────────────────
   Each is { lasts, keys, loop, at(u) }: at(u) puts the animal in place for a share u of it. Gaits also say how fast they go. */
const LIES = { hoof: 1, pillar: 1 }; // what rests by lying down; the others sit
function movesOf(asset) {
  const rig = RIGS.get(asset); if (!rig) return {};
  if (rig.moves) return rig.moves;
  const { r, legs } = rig, { s, J } = r, big = Math.sqrt(s.h), giant = s.foot === 'pillar', out = {};
  const stands = (lasts) => (u, c = {}) => pose(r, u * lasts, { action: 'Stand', loop: lasts, ...c });
  // the gaits: a foot is down from when it lands until its share of the cycle is over
  const feetOf = (g) => legs.map((l) => { const a = g.off[(l.limb === 'b' ? 2 : 0) + (l.k === '_R' ? 1 : 0)] % 1; return [a, (a + g.duty) % 1]; });
  const sets = (feet, duty) => { let best = 0, low = 9; for (let i = 0; i < 64; i++) { let far = 0; for (const [a] of feet) { const x = (i / 64 - a + 1) % 1; if (x < duty) far += Math.abs(x / duty - .5); } if (far < low - 1e-9) { low = far; best = i / 64; } } return best; };
  for (const act of ['Walk', 'Trot', 'Gallop']) {
    const g = gaitOf(r, act), feet = feetOf(g);
    out[act.toLowerCase()] = { lasts: g.lasts, keys: 64, loop: true, at: (u) => pose(r, u * g.lasts, { action: act, loop: g.lasts }),
      meta: { gait: g.kind, stride: g.goes, speed: g.goes / g.lasts, hipH: J.hip_L.y, start: sets(feet, g.duty), feet } };
  }
  /* The walk going round, in step with it so that a player can blend them: turnL and turnR on the spot, curlL and curlR half a stride
     forward, arcL and arcR a whole one, about the middle of the ground it covers, where an app that centres the animal turns it. How far
     round a step goes is set by the foot furthest from there: it crosses no more than .4 of its leg's height. */
  {
    const g = gaitOf(r, 'Walk'), feet = feetOf(g), box = asset.getObjectByName('body').geometry.boundingBox, x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2, h = J.hip_L.y;
    const angle = clamp(Math.min(...legs.map((l) => { const at = l.J[l.J.length - 1]; return .4 * l.J[l.front ? 1 : 0][1] / (Math.max(.1 * h, Math.hypot(at[0] - x, at[2] - z)) * g.duty); })), .3, .8);
    for (const [name, way, goes] of [['turnL', 1, 0], ['turnR', -1, 0], ['curlL', 1, .5], ['curlR', -1, .5], ['arcL', 1, 1], ['arcR', -1, 1]])
      out[name] = { lasts: g.lasts, keys: 48, loop: true, at: (u) => pose(r, u * g.lasts, { action: 'Walk', loop: g.lasts, turn: { angle: way * angle, goes: goes * g.goes, x, z } }), meta: { turn: way * angle, stride: goes * g.goes, feet } };
  }
  // standing about, with a blink now and then
  out.idle = { lasts: 12, keys: 150, loop: true, at: stands(12), blinks: [.13, .42, .47, .81] };
  out.graze = { lasts: 6, keys: 96, loop: true, at: (u) => pose(r, u * 6, { action: 'Graze', loop: 6 }), blinks: [.3, .78] };
  // head up, ears forward, looking one way and then the other
  const alert = stands(5);
  out.alert = { lasts: 5, keys: 60, loop: true, blinks: [.55], at: (u) => alert(u, { neckRaise: giant ? 6 : 13, headNod: giant ? 0 : 3, ears: giant ? .55 : -.55, headTurn: 24 * (smooth(.06, .16, u) - smooth(.40, .52, u) * 2 + smooth(.86, .98, u)), tailLift: giant ? 6 : 10 }) };
  // a call, with the head thrown up
  const calls = giant ? 2.6 : 1.4 + .5 * Math.min(1.4, big), call = stands(calls);
  out.roar = { lasts: calls, keys: 48, at: (u) => { const k = smooth(0, .28, u) * (1 - smooth(.70, .98, u)); call(u, { mouth: k * (.86 + .14 * Math.sin(u * 40)), neckRaise: k * (giant ? 5 : 12), headNod: -k * (giant ? 12 : 10), ears: giant ? .5 * k : .45 * k, trunk: k, tailLift: 14 * k }); } };
  // down to rest and up again: forelegs first in what lies down like a cow, haunches first in what sits like a dog
  const down = (act, lasts, front, back) => ({ lasts, keys: 40, at: (u) => between(r, { t: 0, c: { action: 'Stand', loop: 12 } }, { t: 0, c: { action: act, loop: 12 } }, smooth(...front, u), smooth(...back, u)), meta: { rests: true } });
  const lies = (kneels) => down('Lie down', (kneels ? 1.7 : 1.3) * clamp(big, .7, 1.7), kneels ? [0, .62] : [.18, 1], kneels ? [.34, 1] : [0, .80]);
  out.sit = LIES[s.foot] ? lies(true) : down('Sit', 1.2 * clamp(big, .6, 1.4), [.12, 1], [0, .9]);
  if (!LIES[s.foot]) out.lie = lies(false);
  // up on the hind legs for a moment
  const rears = 2.2 * clamp(big, .55, 1.6);
  const upright = ['small', 'bear', 'primate'].includes(PLAN_OF[asset.userData.species]) || ['Meerkat', 'Stoat', 'Ferret', 'Goat'].includes(asset.userData.species); // these do it all the time
  out.rear = { lasts: rears, keys: 56, at: (u) => { const k = smooth(.04, .36, u) * (1 - smooth(.62, .94, u)); between(r, { t: 0, c: { action: 'Stand', loop: 12 } }, { t: u * rears, c: { action: 'Rear up', loop: 12 } }, k, k); }, meta: { often: upright, feet: legs.map((l) => (l.front ? [.92, .06] : [0, 1])) } };
  return (rig.moves = out);
}

/** puts an animal in place for a share of one of its clips (0 to 1), without a mixer; 'stand' for how it is modelled */
export function setPose(asset, name = 'stand', phase = 0) {
  const rig = RIGS.get(asset); if (!rig) return;
  const m = movesOf(asset)[name]; if (m) { m.at(clamp(phase, 0, 1)); if (m.blinks) lidsAt(rig.r, 0); } else relax(rig.r);
  asset.updateMatrixWorld(true);
}
function relax(r) { for (const n in r.rest) { r.bones[n].quaternion.identity(); r.bones[n].position.copy(r.rest[n]); } for (const [o] of r.lids) o.quaternion.identity(); }

/** every clip of an asset made by createAsset */
export function createClips(asset) {
  const rig = RIGS.get(asset); if (!rig) return [];
  const { r } = rig, moves = movesOf(asset), out = Object.entries(moves).map(([name, m]) => baked(r, name, m));
  relax(r);
  return out;
}
/* A movement as keyframes: every bone's turn, and the place of the few that also move (hips and shoulder blades), taken at even times.
   Of the keys only those stay that the ones around them do not already give. */
const TURN = 0.0016, MOVE = 0.0006; // how far off a dropped key may be: a turn (half its angle, radians: 0.18 degrees), a move (shares of the height)
function baked(r, name, m) {
  const names = Object.keys(r.rest), n = m.keys, times = Float32Array.from({ length: n + 1 }, (_, i) => i / n * m.lasts), Q = names.map(() => new Float32Array((n + 1) * 4)), P = names.map(() => new Float32Array((n + 1) * 3)), tracks = [];
  for (let i = 0; i <= n; i++) {
    m.at(m.loop && i === n ? 0 : i / n);
    names.forEach((b, e) => {
      const o = r.bones[b], q = Q[e], k = i * 4; o.quaternion.toArray(q, k); o.position.toArray(P[e], i * 3);
      if (i && q[k] * q[k - 4] + q[k + 1] * q[k - 3] + q[k + 2] * q[k - 2] + q[k + 3] * q[k - 1] < 0) for (let d = 0; d < 4; d++) q[k + d] *= -1;
    });
  }
  const track = (Kind, path, values, size, slack) => { const keep = needed(values, size, n + 1, slack); tracks.push(new Kind(path, keep.map((i) => times[i]), keep.flatMap((i) => Array.from(values.subarray(i * size, (i + 1) * size))))); };
  names.forEach((b, e) => {
    track(THREE.QuaternionKeyframeTrack, nameOf(b) + '.quaternion', Q[e], 4, TURN);
    if (/^(Hips|Shoulder)/.test(b)) track(THREE.VectorKeyframeTrack, nameOf(b) + '.position', P[e], 3, MOVE * r.s.h);
  });
  // the eyelids: each blink shuts them in a twelfth of a second and lets them open again
  const T = [0], shut = [0]; for (const u of m.blinks ?? []) { const t = u * m.lasts; T.push(t, t + .08, t + .11, t + .22); shut.push(0, 1, 1, 0); }
  for (const [o] of r.lids) { const v = shut.flatMap((k) => { lidsAt(r, k); return o.quaternion.toArray(); }); tracks.push(new THREE.QuaternionKeyframeTrack(o.name + '.quaternion', T, v)); }
  const clip = new THREE.AnimationClip(name, m.lasts, tracks); clip.userData = { loop: !!m.loop, ...m.meta };
  return clip;
}
function needed(v, size, n, slack) {
  const at = (i, e) => v[i * size + e], keep = [0];
  const off = (a, b, i) => { const t = (i - a) / (b - a); let d = 0; for (let e = 0; e < size; e++) d += (at(a, e) + (at(b, e) - at(a, e)) * t - at(i, e)) ** 2; return d; };
  const split = (a, b) => { let far = slack * slack, m = -1; for (let i = a + 1; i < b; i++) { const d = off(a, b, i); if (d > far) { far = d; m = i; } } if (m < 0) return; split(a, m); keep.push(m); split(m, b); };
  split(0, n - 1); if (off(0, n - 1, 0) || keep.length > 1 || Math.sqrt(Array.from({ length: size }, (_, e) => (at(0, e) - at(n - 1, e)) ** 2).reduce((a, b) => a + b)) > slack) keep.push(n - 1);
  return keep;
}

/** the bones a program may turn, about which axis and how far (degrees) */
export const rig = {
  Hips: { axis: 'x', range: [-30, 20] }, Spine1: { axis: 'x', range: [-15, 15] }, Spine2: { axis: 'x', range: [-15, 15] }, Chest: { axis: 'x', range: [-20, 15] },
  Neck1: { axis: 'x', range: [-30, 45], describe: 'raises and lowers the neck' }, Neck2: { axis: 'x', range: [-25, 35] }, Neck3: { axis: 'x', range: [-25, 35] },
  Head: { axis: 'x', range: [-35, 40], describe: 'nods' }, Jaw: { axis: 'x', range: [0, 35], describe: 'opens the mouth' },
  EarL: { axis: 'z', range: [-30, 30] }, EarR: { axis: 'z', range: [-30, 30] },
  ScapulaL: { axis: 'x', range: [-25, 25] }, ArmL: { axis: 'x', range: [-50, 40] }, ForearmL: { axis: 'x', range: [-120, 20] }, HandL: { axis: 'x', range: [-20, 90] },
  ScapulaR: { axis: 'x', range: [-25, 25] }, ArmR: { axis: 'x', range: [-50, 40] }, ForearmR: { axis: 'x', range: [-120, 20] }, HandR: { axis: 'x', range: [-20, 90] },
  ThighL: { axis: 'x', range: [-60, 40] }, ShinL: { axis: 'x', range: [-20, 120] }, FootL: { axis: 'x', range: [-90, 30] },
  ThighR: { axis: 'x', range: [-60, 40] }, ShinR: { axis: 'x', range: [-20, 120] }, FootR: { axis: 'x', range: [-90, 30] },
  Tail1: { axis: 'y', range: [-30, 30], describe: 'swings the tail' }, Trunk1: { axis: 'x', range: [-40, 60], describe: 'curls the trunk' },
};
