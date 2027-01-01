/*
 * What puts a machine together from its parts. A module (of a quarry, a trailer depot, a robot) lists shapes, each in
 * the colour of one of its zones: paint, steel, rubber, a lamp. It hangs them on a tree of joints, and this makes the
 * model: every zone gets its surface, what is too small to be seen at the level asked for is left out, what is round
 * looks round while edges stay edges, and all is joined into as few meshes as the joints allow.
 *
 * A model stands on y = 0, faces +z and is as large as the real thing, in metres.
 */
import * as THREE from 'three';
import { COATED, GLASS, PLAIN, SHADE, setNight } from './surfaces.mjs';

export const LEVELS = ['high', 'medium', 'low', 'far'];
const DEG = Math.PI / 180;

/* ------------------------------------------------------------------ zones and their surfaces */
/** what a thing is made of: how rough, how metallic and how glossy its coat (0 to 1), then whether it is a lamp (lit at `night`, or `always`), or how much one sees of what lets light through */
const SURFACES = {
  paint: [0.46, 0, 0.55], worn: [0.62, 0.05, 0.12], matt: [0.82, 0, 0], print: [0.6, 0, 0.1], plastic: [0.5, 0, 0], black: [0.58, 0.2, 0],
  steel: [0.42, 0.72, 0], chrome: [0.14, 1, 0], brass: [0.3, 0.85, 0], zinc: [0.5, 0.6, 0], iron: [0.6, 0.45, 0], rust: [0.92, 0.15, 0],
  rubber: [0.88, 0, 0], cloth: [0.94, 0, 0], wood: [0.78, 0, 0], concrete: [0.92, 0, 0], rock: [0.95, 0, 0], earth: [0.97, 0, 0], leaf: [0.85, 0, 0],
  lamp: [0.25, 0, 0, 'night'], glow: [0.3, 0, 0, 'always'], glass: [0.06, 0.1, 0, 0.42], mist: [1, 0, 0, 0.22],
};
/** rock and leaves keep the facets they are cut in */
const FACETED = new Set(['rock', 'leaf']);

/** the build under way: what each colour is made of, how fine it is to be */
let now = null;

export const hexOf = (v) => (typeof v === 'number' && Number.isFinite(v) ? v & 0xffffff : typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v) ? parseInt(v.replace('#', ''), 16) : null);
const C1 = new THREE.Color(), C2 = new THREE.Color();
/** a colour between two, on what the nearer one is made of */
export function mixHex(a, b, t) {
  const k = Math.max(0, Math.min(1, t)), hex = C1.set(a).lerp(C2.set(b), k).getHex(), of = now?.made.get(hexOf(a)) ?? now?.made.get(hexOf(b));
  if (of && !now.made.has(hex)) now.made.set(hex, of);
  return hex;
}
/** lighter (up to 1) or darker (down to -1) */
export const shadeHex = (hex, f) => (f >= 0 ? mixHex(hex, 0xffffff, f) : mixHex(hex, 0x000000, -f));
/** the sides something round is drawn with at the level of the build under way; what has a few is meant to have them */
export const sides = (n) => (!now || n <= 8 ? n : Math.max(8, Math.round(n * [1.35, 1, 0.7, 0.5][now.level])));
/** whether the build under way is as fine as `level` ('high' … 'far') */
export const fine = (level) => !now || now.level <= LEVELS.indexOf(level);

/* ------------------------------------------------------------------ shapes */
export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const turned = (g, rx, ry, rz) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g; };
/** a box, turned about its middle before it is put in its place */
export function addBox(list, w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  list.push({ g: g.translate(x, y, z), c: hex });
  return g;
}
export function addCylinder(list, rTop, rBot, h, segs, x, y, z, rx = 0, ry = 0, rz = 0, hex = 0x888888) {
  const g = turned(new THREE.CylinderGeometry(rTop, rBot, h, sides(segs)), rx, ry, rz).translate(x, y, z);
  // (what has five to seven sides and is long is a thin pipe; what is short, the head of a bolt)
  list.push({ g, c: hex, round: segs > 4 && h > 3 * Math.max(rTop, rBot) });
  return g;
}
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const vec = (p) => (Array.isArray(p) ? new THREE.Vector3(p[0], p[1], p[2]) : p);
/** a round bar from one point to another, as thick as `r1` where it starts and `r2` where it ends */
export function addStrut(list, from, to, r1, r2, hex, segs = 8) {
  const a = vec(from), b = vec(to), way = b.clone().sub(a), length = way.length();
  if (length < 1e-5) return;
  // (from farther off a thin one needs fewer sides, and nobody looks into its ends)
  const r = Math.max(r1, r2), level = now?.level ?? 0;
  const g = new THREE.CylinderGeometry(r2, r1, length, r < 0.12 ? Math.min(segs, [segs, 7, 5, 4][level]) : sides(segs), 1, r < [0, 0.02, 0.06, 0.2][level]);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, way.divideScalar(length)), ONE));
  // (however few sides it has, it is round)
  list.push({ g, c: hex, round: segs > 4 });
}
export const addWire = (list, from, to, hex, r = 0.01, segs = 5) => addStrut(list, from, to, r, r, hex, segs);
/** a lump of 20 faces, or 80 with `detail` 1 */
export function addBlob(list, r, detail, x, y, z, hex, sx = 1, sy = 1, sz = 1) {
  list.push({ g: new THREE.IcosahedronGeometry(r, now && now.level > 1 ? Math.min(detail, 1) : detail).scale(sx, sy, sz).translate(x, y, z), c: hex });
}

/** letters and figures as strokes on a grid of 7 by 10 */
const GLYPHS = {
  A: '003a60|1454', B: '000a4a59574606|4655514000', C: '684a2a0802204062', D: '000a3a67633000', E: '6a0a0060|0545', F: '6a0a00|0545', G: '684a2a08022040626434', H: '000a|606a|0565',
  I: '1a5a|3a30|1050', J: '5a52301002', K: '000a|6a04|2660', L: '0a0060', M: '000a356a60', N: '000a606a', O: '204062684a2a080220', P: '000a4a68674505', Q: '204062684a2a080220|4360',
  R: '000a4a68674505|3560', S: '694a2a080725456362402001', T: '0a6a|3a30', U: '0a022040626a', V: '0a306a', W: '0a1036506a', X: '006a|0a60', Y: '0a356a|3530', Z: '0a6a0060',
  0: '204062684a2a080220', 1: '183a30|1050', 2: '082a4a68670060', 3: '0a6a36566562402002', 4: '404a0464', 5: '6a0a06466462402001', 6: '694a2a070220406264462604', 7: '0a6a20',
  8: '2507082a4a6867452503022040626345', 9: '01204063684a2a0806244466', '-': '1555', '.': '2030312120', '/': '105a', ':': '2333342423|2636372726', "'": '3a39', ',': '2030312120|2110',
  '!': '3a33|3130', '+': '1555|3373', $: '694a2a080725456362402001|3b30', '%': '0a1a1909|6a00|5161605051',
};
export const textWidth = (str, size) => { const n = String(str || '').length; return n ? (n * 8 - 2) * (size / 10) : 0; };
/** raised lettering that faces +z, its middle at `cx` and its foot at `cy`, then moved by `m` */
export function addText(list, str, size, cx, cy, hex, thick, m = null, stroke = 0) {
  if (!fine('low')) return;
  const u = size / 10, s = String(str || '').toUpperCase(), wide = stroke || size * 0.145;
  let x = cx - textWidth(s, size) / 2;
  for (const chr of s) {
    for (const line of GLYPHS[chr]?.split('|') ?? []) {
      const at = []; for (let i = 0; i < line.length; i += 2) at.push([x + parseInt(line[i], 16) * u, cy + parseInt(line[i + 1], 16) * u]);
      for (let i = 0; i < at.length - 1; i++) {
        const [ax, ay] = at[i], [bx, by] = at[i + 1], long = Math.hypot(bx - ax, by - ay);
        if (long < 1e-6) continue;
        const g = new THREE.BoxGeometry(long + wide * 0.6, wide, thick).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, 0);
        // (a word is read or not: none of its strokes goes before the others)
        list.push({ g: m ? g.applyMatrix4(m) : g, c: hex, size: size * size * 0.35 });
      }
    }
    x += 8 * u;
  }
}

/** a list of shapes ({ g: geometry, c: colour, size: how large it counts from afar, in m², where that is not a quarter of its own skin }, a geometry with colours of its own keeping them) in its place in a model's tree; `made`: what they are made of whatever their zone, or 'glass' for panes, plumes and lamps, which their zones tell apart, or 'metal' (steel, where the zone doesn't say which) */
export function shapes(list, made = null) {
  const o = new THREE.Object3D();
  o.userData.shapes = list; o.userData.made = made;
  return o;
}

/* ------------------------------------------------------------------ one geometry out of many shapes */
/** room to find a point by where it is, and the corners that meet there */
let table = new Int32Array(1 << 12), next = new Int32Array(1 << 10), corner = new Int32Array(1 << 10), spot = new Float64Array(3 << 10);
const HASH = new Float64Array(3), KEY = new Int32Array(HASH.buffer);
const CREASE = Math.cos(46 * DEG), ROUND = Math.cos(80 * DEG), FLAT = Math.cos(8 * DEG);
/**
 * Joins shapes into one geometry. A point has the direction of the faces round it, the larger ones counting more, as
 * far as they bend by less than 46° (80° for a bar, 8° for rock): a pipe is round, its end has an edge.
 */
function weld(list, wide) {
  let most = 0;
  for (const { g } of list) most += g.index ? g.index.count : g.attributes.position.count;
  const pos = new Float32Array(most * 3), nor = new Float32Array(most * 3), col = new Float32Array(most * wide), surf = new Uint8Array(most * 4), index = new Uint32Array(most);
  let points = 0, corners = 0;
  const v = new THREE.Vector3();
  for (const { g, colour, coat, crease, m } of list) {
    const p = g.attributes.position, own = g.attributes.color, ix = g.index, n = ix ? ix.count : p.count;
    if (next.length < n) { next = new Int32Array(n * 2); corner = new Int32Array(n * 2); spot = new Float64Array(n * 6); }
    let size = 64; while (size < n * 2) size *= 2;
    if (table.length < size) table = new Int32Array(size);
    table.fill(-1, 0, size);
    // the corners: which of them are the same point
    const at = new Float64Array(p.count * 3), same = new Int32Array(p.count);
    let spots = 0;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m);
      at[i * 3] = v.x; at[i * 3 + 1] = v.y; at[i * 3 + 2] = v.z;
      HASH[0] = Math.round(v.x * 2e4); HASH[1] = Math.round(v.y * 2e4); HASH[2] = Math.round(v.z * 2e4);
      let h = 2166136261; for (let k = 0; k < 6; k++) h = Math.imul(h ^ KEY[k], 16777619); h ^= h >>> 15;
      let slot = h & (size - 1);
      for (;; slot = (slot + 1) & (size - 1)) {
        const s = table[slot];
        if (s < 0) { table[slot] = spots; spot[spots * 3] = HASH[0]; spot[spots * 3 + 1] = HASH[1]; spot[spots * 3 + 2] = HASH[2]; same[i] = spots++; break; }
        if (spot[s * 3] === HASH[0] && spot[s * 3 + 1] === HASH[1] && spot[s * 3 + 2] === HASH[2]) { same[i] = s; break; }
      }
    }
    // the faces: the direction of each, and how large it is
    const faces = Math.floor(n / 3), face = new Float64Array(faces * 4), first = new Int32Array(spots).fill(-1), id = (c) => (ix ? ix.getX(c) : c);
    for (let f = 0; f < faces; f++) {
      const a = id(f * 3) * 3, b = id(f * 3 + 1) * 3, c = id(f * 3 + 2) * 3;
      const ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], wx = at[c] - at[a], wy = at[c + 1] - at[a + 1], wz = at[c + 2] - at[a + 2];
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.sqrt(x * x + y * y + z * z);
      face[f * 4 + 3] = l; if (l < 1e-12) continue;
      face[f * 4] = x / l; face[f * 4 + 1] = y / l; face[f * 4 + 2] = z / l;
      for (let k = 0; k < 3; k++) { const s = same[id(f * 3 + k)]; next[f * 3 + k] = first[s]; first[s] = f * 3 + k; }
    }
    // each corner: its direction, and the point of the geometry it shares with the corners that have the same one
    corner.fill(-1, 0, n);
    for (let f = 0; f < faces; f++) {
      if (face[f * 4 + 3] < 1e-12) continue;
      const fx = face[f * 4], fy = face[f * 4 + 1], fz = face[f * 4 + 2];
      for (let k = 0; k < 3; k++) {
        const c = f * 3 + k, i = id(c), s = same[i];
        let x = 0, y = 0, z = 0;
        for (let o = first[s]; o >= 0; o = next[o]) { const q = Math.floor(o / 3) * 4; if (face[q] * fx + face[q + 1] * fy + face[q + 2] * fz > crease) { const w = face[q + 3]; x += face[q] * w; y += face[q + 1] * w; z += face[q + 2] * w; } }
        const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l;
        let to = -1;
        for (let o = first[s]; o >= 0; o = next[o]) { const t = corner[o]; if (t >= 0 && nor[t * 3] * x + nor[t * 3 + 1] * y + nor[t * 3 + 2] * z > 0.9998) { to = t; break; } }
        if (to < 0) {
          to = points++;
          pos[to * 3] = at[i * 3]; pos[to * 3 + 1] = at[i * 3 + 1]; pos[to * 3 + 2] = at[i * 3 + 2]; nor[to * 3] = x; nor[to * 3 + 1] = y; nor[to * 3 + 2] = z;
          if (own) col.set([own.getX(i), own.getY(i), own.getZ(i)], to * wide); else col.set(colour, to * wide);
          surf.set(coat, to * 4);
        }
        corner[c] = to; index[corners++] = to;
      }
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, points * 3), 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, points * 3), 3));
  out.setAttribute('color', new THREE.BufferAttribute(col.slice(0, points * wide), wide)); out.setAttribute('surf', new THREE.BufferAttribute(surf.slice(0, points * 4), 4, true));
  out.setIndex(new THREE.BufferAttribute(points > 65535 ? index.slice(0, corners) : Uint16Array.from(index.subarray(0, corners)), 1));
  return out;
}
/** how large a shape looks from where it is seen: a quarter of its skin */
function sizeOf({ g, size, m }) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
  let sum = 0;
  if (size === undefined) for (let i = 0; i + 2 < n; i += 3) {
    const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
    const ux = p.getX(b) - p.getX(a), uy = p.getY(b) - p.getY(a), uz = p.getZ(b) - p.getZ(a), wx = p.getX(c) - p.getX(a), wy = p.getY(c) - p.getY(a), wz = p.getZ(c) - p.getZ(a);
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    sum += Math.sqrt(x * x + y * y + z * z) / 8;
  }
  return (size ?? sum) * (m ? m.getMaxScaleOnAxis() ** 2 : 1);
}

/* ------------------------------------------------------------------ a model */
const P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), WAY = new THREE.Vector3(), REST = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
/** what of a model moves: its nodes by name, each with where it rests, the rams between them, and what hangs plumb */
function partsOf(root) {
  const nodes = new Map(), mates = [], rams = [], plumb = [];
  root.traverse((o) => { if (o.name && !nodes.has(o.name)) nodes.set(o.name, o); if (o.userData.mate) mates.push(o); if (o.userData.plumb) plumb.push(o); });
  for (const o of mates) if (!rams.some(([, b]) => b === o) && nodes.has(o.userData.mate)) rams.push([o, nodes.get(o.userData.mate)]);
  return { root, nodes, rams, plumb };
}
/** what follows from where the joints are: what hangs on a rope goes on hanging straight down, and both halves of each ram turn towards the other's pin (`way`: which way each lies as it is built) */
function aim({ root, rams, plumb }) {
  for (const o of plumb) o.quaternion.copy(o.parent.getWorldQuaternion(Q1).invert()).multiply(root.getWorldQuaternion(Q2));
  for (const [a, b] of rams) {
    a.getWorldPosition(P1); b.getWorldPosition(P2);
    for (const [o, from, to] of [[a, P1, P2], [b, P2, P1]]) {
      WAY.copy(to).sub(from).applyQuaternion(o.parent.getWorldQuaternion(Q1).invert()).normalize();
      o.quaternion.setFromUnitVectors(REST.fromArray(o.userData.way), WAY);
    }
  }
}
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }, TURN = new THREE.Quaternion();
/** the nodes that make a walker walk: its body, and of each leg the hip, the knee and the ankle */
const walkers = (legs) => ['body', ...Object.keys(legs).flatMap((l) => [`leg_${l}`, `knee_${l}`, `foot_${l}`])];
const THIGH = new THREE.Vector3(), SHIN = new THREE.Vector3(), TO = new THREE.Vector3(), HINGE = new THREE.Vector3(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/**
 * A walker `v` degrees through its stride. A foot stands on the ground for `stance` of the time while the body goes
 * over it, `step` metres, then is lifted to its next place; `legs` says how far through (0 to 1) each of them is as the
 * stride begins. `ahead` and `turn` are how much of a whole step it goes ahead (back, below 0) and round to the left:
 * with neither it stands. The body sinks onto its feet by `sink` and leans over the foot that stands by `sway`. `part`
 * gives a node and where it rests.
 */
function stride({ legs, step, lift, stance = 0.6, sink = 0, sway = 0, roll = 10 }, v, ahead, turn, part) {
  const way = v / 360, much = Math.min(1, Math.hypot(ahead, turn)), body = part('body'), down = sink * much * (0.5 - 0.5 * Math.cos(way * 4 * Math.PI)), aside = sway * much * Math.sin(way * 2 * Math.PI);
  if (!body) return;
  body.o.position.set(body.rest[0] + aside, body.rest[1] - down, body.rest[2]);
  const parts = Object.entries(legs).map(([l, start]) => [start, part(`leg_${l}`), part(`knee_${l}`), part(`foot_${l}`)]).filter((l) => l[1] && l[2] && l[3]);
  // (how far from the middle its feet are, for turning)
  const reach = parts.reduce((far, [, hip, knee, foot]) => Math.max(far, Math.hypot(hip.rest[0] + knee.rest[0] + foot.rest[0], hip.rest[2] + knee.rest[2] + foot.rest[2])), 0.01);
  for (const [start, hip, knee, foot] of parts) {
    const u = (((way + start) % 1) + 1) % 1, stands = u < stance, w = stands ? u / stance : (u - stance) / (1 - stance), s = step * (stands ? 0.5 - w : w * w * (3 - 2 * w) - 0.5);
    THIGH.fromArray(knee.rest); SHIN.fromArray(foot.rest);
    const a = THIGH.length(), b = SHIN.length(), bent = THIGH.angleTo(SHIN);
    if (HINGE.crossVectors(THIGH, SHIN).lengthSq() < 1e-10) HINGE.copy(AXES.x);
    TO.addVectors(THIGH, SHIN);
    const x = hip.rest[0] + TO.x, z = hip.rest[2] + TO.z;
    TO.x += (s * turn * z) / reach - aside; TO.z += s * ahead - (s * turn * x) / reach; TO.y += down + (stands ? 0 : lift * much * Math.sin(Math.PI * w));
    const far = clamp(TO.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
    knee.o.quaternion.setFromAxisAngle(HINGE.normalize(), Math.acos(clamp((far * far - a * a - b * b) / (2 * a * b), -1, 1)) - bent);
    SHIN.applyQuaternion(knee.o.quaternion).add(THIGH).normalize();
    hip.o.quaternion.setFromUnitVectors(SHIN, TO.normalize());
    // (its sole stays level; it leaves the ground heel first, and comes down on the heel)
    foot.o.quaternion.copy(hip.o.quaternion).multiply(knee.o.quaternion).invert();
    if (!stands) foot.o.quaternion.multiply(TURN.setFromAxisAngle(AXES.x, roll * DEG * ahead * Math.sin(2 * Math.PI * w)));
  }
}
/** drivers of joints that move by themselves (motion/drivers.ts) */
const LIVELY = new Set(['spin', 'loop', 'sweep', 'wind-speed', 'wind-direction', 'swing']);

/**
 * A module out of what makes one kind of machine. Its `createAsset` takes its settings, and `pose`: { boom: 20 }.
 *   name       what it is
 *   zones      the colour of each of its zones, by name
 *   made       what they are made of: { frame: 'worn' }, a row of SURFACES; `panes`: the same for what hangs among the glass
 *   colorways  other colours for them, by the name of each set
 *   colours    the zones someone can colour, and what they are called ({ body: 'Paint' })
 *   settings   its own settings, as in any module's `params`; `when`: (settings) → whether one does something with the others
 *   rig        its joints: { boom: { axis, range, slide?, scale?, driver?, gain?, max?, nodes?, ratio?, label?, describe } }, degrees,
 *              or metres for one that slides; `nodes`: the names of those that one control moves (else the one of its name),
 *              and `ratio` how far each goes with it ({ name: -1 }); `ropes`: the names of what stretches as it lets
 *              something down (nodes with `userData.long`, their length); `limit`: (settings) → how far of its range it goes with them; the
 *              walk of a walker says how it steps (`legs`, see stride)
 *   lacks      (settings) → the names of the joints that are not there with them
 *   build      (settings, colours) → the tree of what it is made of, with `shapes` hung in it
 */
export function machine({ name, zones, made = {}, panes = {}, colorways = {}, colours = {}, settings = {}, rig: joints = {}, lacks, build }) {
  const COLORWAYS = { default: {}, ...colorways }, runs = Object.values(joints).some((j) => LIVELY.has(j.driver));
  const params = {
    ...Object.fromEntries(Object.entries(settings).map(([k, { when, ...setting }]) => [k, setting])),
    ...(Object.keys(colorways).length ? { colorway: { type: 'choice', default: 'default', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'A set of colours. A colour of your own goes before it.' } } : {}),
    ...Object.fromEntries(Object.entries(colours).map(([k, label]) => [k, { type: 'color', default: '#' + hexOf(zones[k]).toString(16).padStart(6, '0'), label, affects: 'colors', describe: `${label}: its colour.` }])),
    lights: { type: 'choice', default: 'At night', options: ['At night', 'On', 'Off'], label: 'Lights', affects: 'colors', describe: 'When its lamps are lit.' },
    ...(runs ? { running: { type: 'toggle', default: true, label: 'Running', affects: 'geometry', describe: 'What turns by itself turns. Off: it stands still.' } } : {}),
    detail: { type: 'choice', default: 'high', options: LEVELS, label: 'Mesh detail', affects: 'geometry', describe: 'Fewer triangles as it is seen from farther off.' },
    mergeForProduction: { type: 'toggle', default: false, label: 'Merge for production', affects: 'geometry', describe: 'One mesh, and one for its glass, beside those of what turns by itself and of its doors. Off: meshes for each of its joints.' },
  };
  const rig = Object.fromEntries(Object.entries(joints).map(([k, { axis = 'x', range, slide, scale, driver, gain, max, label, describe }]) => [k, {
    axis, range, motion: slide ? 'slide' : scale ? 'scale' : 'rotate', describe, ...(label ? { label } : {}), ...(driver ? { driver } : {}), ...(gain !== undefined ? { gain } : {}), ...(max !== undefined ? { max } : {}),
  }]));
  const nodesOf = (k) => (joints[k].legs ? walkers(joints[k].legs) : [...(Array.isArray(joints[k].nodes) ? joints[k].nodes : [k]), ...(joints[k].ropes ?? [])]);
  const settled = (user) => Object.fromEntries(Object.entries(params).map(([k, f]) => {
    const v = user[k] ?? f.default;
    if (f.type === 'choice') return [k, f.options.find((o) => String(o) === String(v)) ?? f.default];
    if (f.type === 'range') return [k, Number.isFinite(Number(v)) ? Math.min(f.max, Math.max(f.min, Number(v))) : f.default];
    return [k, v];
  }));

  function createAsset(user = {}) {
    const p = settled(user), level = LEVELS.indexOf(p.detail), afar = p.detail === 'far', own = COLORWAYS[p.colorway] ?? {}, C = {};
    now = { level, made: new Map() };
    // (each zone has a colour no other has, so that a shape's colour tells its zone)
    for (const k of Object.keys(zones)) {
      let hex = (k in colours ? hexOf(user[k]) : null) ?? hexOf(own[k]) ?? hexOf(zones[k]) ?? 0x808080;
      while (now.made.has(hex)) hex = (hex + 1) & 0xffffff;
      now.made.set(hex, k); C[k] = hex;
    }
    const tree = build(p, C), whole = !!p.mergeForProduction, { made: zoneOf } = now;
    now = null;
    tree.updateMatrixWorld(true);
    const reach = new THREE.Box3(), list = [];
    const seen = new Map(), look = (hex, of) => {
      const key = `${hex}|${of}`, zone = zoneOf.get(hex); if (seen.has(key)) return seen.get(key);
      let kind = made[zone] ?? 'matt';
      if (of === 'glass') { if (!['lamp', 'glow'].includes(kind)) kind = panes[zone] ?? (kind === 'glass' ? kind : 'mist'); } else if (of === 'metal') { if (SURFACES[kind][1] < 0.4) kind = 'steel'; } else if (of && !['lamp', 'glow'].includes(kind)) kind = of;
      const [rough, metal, coat, more] = SURFACES[kind], clear = of === 'glass' && typeof more === 'number', c = C1.set(hex);
      const lit = typeof more !== 'string' || p.lights === 'Off' ? 0 : more === 'always' ? 255 : p.lights === 'On' ? 200 : 100;
      // (from afar glass is something dark one cannot look through, and a plume is not there)
      const one = { pane: clear && !afar, gone: afar && kind === 'mist', crease: FACETED.has(kind) ? FLAT : CREASE, coat: [rough * 255, metal * 255, coat * 255, lit], colour: clear && !afar ? [...c.toArray(), more] : (clear ? c.lerp(SHADE, 0.65) : c).toArray() };
      seen.set(key, one);
      return one;
    };
    // the joints that stay: all of them, or in one mesh those that move by themselves and the doors that open for whoever comes
    const live = jointsOf(user).filter((k) => !whole || (!afar && (joints[k].driver === 'door' || (p.running !== false && LIVELY.has(joints[k].driver))))), stay = new Set(live.flatMap(nodesOf)), parts = partsOf(tree), { nodes, rams, plumb } = parts;
    const limits = Object.fromEntries(live.concat(Object.keys(user.pose ?? {})).filter((k) => joints[k]?.limit).map((k) => [k, joints[k].limit(p)]));
    if (whole) for (const [k, v] of Object.entries(user.pose ?? {})) if (joints[k] && !live.includes(k) && Number.isFinite(v)) move(nodes, k, v, restOf, limits);
    aim(parts);
    tree.updateMatrixWorld(true);
    // (a ram between two parts that stay is a part of its own on each, and so is what hangs on one)
    const keeper = (o) => { for (; o; o = o.parent) if (stay.has(o.name)) return o; return null; };
    const loose = new Set([...rams.filter(([a, b]) => keeper(a) !== keeper(b)).flat(), ...plumb.filter(keeper)]);
    const root = new THREE.Group();
    const walk = (o, to, base) => {
      if (!o.visible) return;
      let node = to, from = base;
      if (stay.has(o.name) || loose.has(o)) {
        node = new THREE.Group(); node.name = o.name; new THREE.Matrix4().copy(base).invert().multiply(o.matrixWorld).decompose(node.position, node.quaternion, node.scale);
        // (as numbers: a copy of a model takes them along)
        node.userData = loose.has(o) ? { ...o.userData } : { rest: [...node.position.toArray(), ...node.quaternion.toArray()], ...(o.userData.long ? { long: o.userData.long } : {}) };
        to.add(node); from = o.matrixWorld;
      }
      if (o.userData.shapes) {
        const m = from.equals(o.matrixWorld) ? null : new THREE.Matrix4().copy(from).invert().multiply(o.matrixWorld);
        for (const s of o.userData.shapes) {
          const { pane, gone, crease, coat, colour } = look(hexOf(s.c) ?? 0x808080, o.userData.made);
          if (gone) { s.g.dispose(); continue; }
          s.g.computeBoundingBox(); reach.union(s.g.boundingBox.clone().applyMatrix4(o.matrixWorld));
          list.push({ node, pane, g: s.g, size: s.size, colour, coat, m, crease: s.round && crease === CREASE ? ROUND : crease });
        }
      }
      for (const kid of o.children) walk(kid, node, from);
    };
    walk(tree, root, tree.matrixWorld);
    // what is too small to be seen from where one looks at it: a few pixels, however large the whole
    const wide = Math.min(25, reach.getSize(new THREE.Vector3()).length()), least = [0, 0.0024 * wide, 0.0056 * wide, 0.0048 * Math.min(70, Math.max(18, wide * 2.5))][level] ** 2;
    const heaps = new Map();
    for (const s of list) {
      if (least && sizeOf(s) < least) { s.g.dispose(); continue; }
      const h = heaps.get(s.node) ?? { solid: [], glass: [] }; heaps.set(s.node, h);
      h[s.pane ? 'glass' : 'solid'].push(s);
    }
    const SOLID = p.detail === 'high' || p.detail === 'medium' ? COATED : PLAIN;
    for (const [node, { solid, glass }] of heaps) for (const [heap, material, n] of [[solid, SOLID, 3], [glass, GLASS, 4]]) {
      if (!heap.length) continue;
      const mesh = new THREE.Mesh(weld(heap, n), material);
      mesh.name = `${node.name || name}${n === 4 ? ' glass' : ''}`; mesh.castShadow = mesh.receiveShadow = true;
      node.add(mesh);
    }
    root.name = name;
    root.userData = { setNight, zones: C, ...(Object.keys(limits).length ? { limits } : {}), joints: p.running === false ? live.filter((k) => !LIVELY.has(joints[k].driver)) : live };
    if (user.pose) setPose(root, whole ? Object.fromEntries(Object.entries(user.pose).filter(([k]) => live.includes(k))) : user.pose);
    return root;
  }

  const restOf = (o) => [...o.position.toArray(), ...o.quaternion.toArray()], known = new WeakMap();
  /** puts the nodes of a joint `v` (degrees, metres, or how much larger) from where they rest (`at` a node) */
  function move(nodes, k, to, at, limits, ahead, turn = 0) {
    const { axis = 'x', slide, scale, ratio, ropes, legs } = joints[k], v = limits?.[k] ? clamp(to, ...limits[k]) : to;
    // (by hand a walker comes from standing to walking in the first part of its stride)
    if (legs) { stride(joints[k], v, ahead ?? Math.min(1, v / 40), turn, (n) => { const o = nodes.get(n), rest = o && at(o); return rest ? { o, rest } : null; }); return; }
    for (const n of nodesOf(k)) {
      const o = nodes.get(n), rest = o && at(o), way = v * (ratio?.[n] ?? 1);
      if (!rest) continue;
      if (ropes?.includes(n)) o.scale.y = Math.max(0.01, 1 - v / o.userData.long);
      else if (slide) o.position.fromArray(rest).addScaledVector(AXES[axis], way);
      else if (scale) o.scale[axis] = Math.max(0.001, 1 + way);
      else o.quaternion.fromArray(rest, 3).multiply(TURN.setFromAxisAngle(AXES[axis], way * DEG));
    }
  }
  /** moves the joints of a model, each from where it was built: { boom: 20 }; `ahead` and `turn` for a walker that is on its way (see stride) */
  function setPose(asset, pose = {}, ahead, turn) {
    let parts = known.get(asset);
    if (!parts) known.set(asset, parts = partsOf(asset));
    for (const [k, v] of Object.entries(pose)) if (joints[k] && Number.isFinite(v)) move(parts.nodes, k, v, (o) => o.userData.rest, asset.userData.limits, ahead, turn);
    aim(parts);
  }
  /** the joints a model has with these settings */
  const jointsOf = (user = {}) => { const gone = new Set(lacks?.(settled(user)) ?? []); return Object.keys(rig).filter((k) => !gone.has(k)); };
  /** the settings that do something together with these ones */
  const getRelevantParams = (user = {}) => { const p = settled(user); return Object.fromEntries(Object.entries(params).filter(([k]) => settings[k]?.when?.(p) ?? true)); };
  return { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams };
}
