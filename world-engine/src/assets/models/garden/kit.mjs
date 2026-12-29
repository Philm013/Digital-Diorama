/*
 * The garden plants: the shared library of their models.
 * A plant is a few lists of pieces (its leaves, its blooms, its soil, its label), each a geometry and a colour. They
 * become one vertex-coloured mesh, or one group for each list with every piece on its own.
 *
 * Licence: MIT.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2, { sin, cos, max, min, round, pow, abs } = Math;
/** the angle between one leaf and the next that lets each of them see the sky */
export const GOLDEN = 2.3999632;
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const mix = (a, b, t) => a + (b - a) * t;
/** the turn that lays what stands upright along `dir` */
export const upTo = (dir) => new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), dir);
export const turned = (x, y, z, order) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
export const place = (at, turn = new THREE.Quaternion(), size = 1) => new THREE.Matrix4().compose(at, turn, typeof size === 'number' ? vec(size, size, size) : size);
/** a curve through points, evenly led */
export const through = (...points) => new THREE.CatmullRomCurve3(points);
/** the same numbers every time for one seed */
export function random(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ how finely it is made */
// how much of a stem's or a leaf's length, of its breadth and of a crowd of small pieces is made at each level, and the
// smallest piece that is (m)
const FINE = { high: { along: 1, round: 1, crowd: 1, least: 0 }, medium: { along: 0.6, round: 0.75, crowd: 0.75, least: 0.004 }, low: { along: 0.4, round: 0.55, crowd: 0.4, least: 0.012 } };
let fine = FINE.high;
const few = (n, k, least) => (fine === FINE.high ? n : max(min(n, least), round(n * k)));
/** whether this level leaves out what only shows close by */
export const plain = () => fine !== FINE.high;
/** how many of n small pieces are made at this level, and how much larger each is to fill the same room */
export const crowd = (n, least = 1) => { const k = few(n, fine.crowd, least); return [k, Math.sqrt(n / k)]; };
/** passes over numbers that pieces left out would have drawn, so that the rest of the plant is the same at every level */
export const skip = (rng, n) => { while (n-- > 0) rng(); };

/** a stem along a curve, from r0 thick to r1 */
export function tube(curve, along, around, r0, r1) {
  const u = few(along, fine.along, 2), n = few(around, fine.round, 3), frames = curve.computeFrenetFrames(u, false), pts = curve.getSpacedPoints(u), at = [];
  const ring = (i) => {
    const r = r0 + ((r1 - r0) * i) / u, P = pts[i], N = frames.normals[i], B = frames.binormals[i];
    return Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU, c = cos(a), s = sin(a); return [P.x + (N.x * c + B.x * s) * r, P.y + (N.y * c + B.y * s) * r, P.z + (N.z * c + B.z * s) * r]; });
  };
  for (let i = 1, a = ring(0); i <= u; i++) { const b = ring(i); for (let j = 0; j < n; j++) { const k = (j + 1) % n; at.push(...a[j], ...a[k], ...b[k], ...a[j], ...b[k], ...b[j]); } a = b; }
  return mesh(at);
}
/** a leaf or a petal: `fn(u, v)` gives the point u (0..1) along it and v (-1..1) across; it keeps `least` steps along it */
export function surface(along, across, fn, least = 2) {
  const u = few(along, fine.along, least), n = few(across, fine.round, 2), at = [];
  for (let i = 0; i < u; i++) for (let j = 0; j < n; j++) {
    const u0 = i / u, u1 = (i + 1) / u, v0 = (j / n) * 2 - 1, v1 = ((j + 1) / n) * 2 - 1, a = fn(u0, v0), b = fn(u0, v1), c = fn(u1, v1), d = fn(u1, v0);
    // (where it runs out to a point, half of each step has no breadth)
    if (!plain() || apart(a, b)) at.push(...a, ...b, ...c);
    if (!plain() || apart(c, d)) at.push(...a, ...c, ...d);
  }
  return mesh(at);
}
const apart = (a, b) => abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2]) > 1e-6;
/** triangles, as a list of numbers */
export const mesh = (at) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); return g; };
/** a turned shape: [radius, height] pairs */
export const lathe = (profile, around) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), few(around, fine.round, 4));
export const ball = (r, detail) => (!plain() ? new THREE.IcosahedronGeometry(r, detail) : detail ? new THREE.IcosahedronGeometry(r, detail - 1) : new THREE.OctahedronGeometry(r));
export const cone = (r, h, around, open = plain()) => new THREE.ConeGeometry(r, h, few(around, fine.round, 3), 1, open);
export const rod = (r0, r1, h, around, open = false) => new THREE.CylinderGeometry(r0, r1, h, few(around, fine.round, 3), 1, open);
/** a straight stalk from one point to another, `tip` as thick at its end as at its foot */
export function wire(parts, a, b, hex, r, around, name, tip = 1) {
  const from = vec(...a), to = vec(...b), long = from.distanceTo(to);
  if (long > 1e-5) parts.push({ g: rod(r * tip, r, long, around, plain()).applyMatrix4(place(from.clone().lerp(to, 0.5), upTo(to.clone().sub(from).normalize()))), c: hex, n: name });
}
/** the low heap of earth a plant grows from: [radius, height] pairs, from the middle out */
export const mound = (parts, hex, ...profile) => parts.push({ g: lathe(profile, 14), c: hex, n: 'soil_mound' });

/* ------------------------------------------------------------------ the label beside it */
// strokes on a grid of 6 by 10
const GLYPHS = {
  A: '003a60|1454', B: '000a4a59574606|4655514000', C: '684a2a0802204062', D: '000a3a67633000', E: '6a0a0060|0545', F: '6a0a00|0545', G: '684a2a08022040626434', H: '000a|606a|0565', I: '1a5a|3a30|1050',
  J: '5a52301002', K: '000a|6a04|2660', L: '0a0060', M: '000a356a60', N: '000a606a', O: '204062684a2a080220', P: '000a4a68674505', Q: '204062684a2a080220|4360', R: '000a4a68674505|3560',
  S: '694a2a080725456362402001', T: '0a6a|3a30', U: '0a022040626a', V: '0a306a', W: '0a1036506a', X: '006a|0a60', Y: '0a356a|3530', Z: '0a6a0060', 0: '204062684a2a080220', 1: '183a30|1050', 2: '082a4a68670060',
  3: '0a6a36566562402002', 4: '404a0464', 5: '6a0a06466462402001', 6: '694a2a070220406264462604', 7: '0a6a20', 8: '2507082a4a6867452503022040626345', 9: '01204063684a2a0806244466', '-': '1555', '.': '2030312120', '/': '105a', "'": '3a39',
};
/** a wooden tag on a stick, with the plant's name; `tall` is its height and `size` that of its letters (m) */
export function label(parts, text, x, z, C, { tall = 0.13, size = 0.015, y = 0 } = {}) {
  const words = String(text || '').toUpperCase(), long = words.length ? (words.length * 8 - 2) * (size / 10) : 0, u = size / 10;
  const board = place(vec(x, y + tall + 0.005, z + 0.005), turned(-0.45, 0, 0)), face = board.clone().multiply(new THREE.Matrix4().makeTranslation(0, -size / 2, 0.0033));
  parts.push({ g: new THREE.BoxGeometry(size, tall, 0.005).translate(x, y + tall / 2, z), c: C.labelWood, n: 'label_stake' }, { g: new THREE.BoxGeometry(max(0.076, min(0.2, long + 0.025)), size * 2.4, 0.005).applyMatrix4(board), c: C.labelWood, n: 'label_plate' });
  [...words].forEach((letter, k) => {
    for (const stroke of GLYPHS[letter]?.split('|') ?? []) for (let i = 0; i + 3 < stroke.length; i += 2) {
      const [ax, ay, bx, by] = [0, 1, 2, 3].map((n) => parseInt(stroke[i + n], 16) * u), dx = bx - ax, dy = by - ay, x0 = k * 8 * u - long / 2;
      parts.push({ g: new THREE.BoxGeometry(Math.hypot(dx, dy) + size * 0.087, size * 0.145, 0.002).rotateZ(Math.atan2(dy, dx)).translate(x0 + (ax + bx) / 2, (ay + by) / 2, 0).applyMatrix4(face), c: C.labelText, n: 'label_glyph' });
    }
  });
}

/* ------------------------------------------------------------------ settings */
/** a plant's settings: those every plant has, and its own; it is drawn as it stands in `season`, when it is at its best */
export function settings(COLORWAYS, text, seed, own, season = 'summer') {
  const all = {
    mergeForProduction: { type: 'toggle', default: false, label: 'Merge for production', affects: 'geometry', describe: 'One mesh instead of a group for each part with its pieces.' },
    colorway: { type: 'choice', default: 'default', options: Object.keys(COLORWAYS), label: 'Variety', affects: 'colors', describe: 'A set of colours for the whole plant.' },
    detail: { type: 'choice', default: 'high', options: ['high', 'medium', 'low'], label: 'Detail', affects: 'geometry', describe: 'How finely leaves and petals are made.' },
    season: { type: 'choice', default: season, options: ['spring', 'summer', 'autumn', 'winter'], label: 'Season', affects: 'geometry', describe: 'What it looks like at this time of the year.' },
    plants: { type: 'range', default: 1, min: 1, max: 9, step: 1, label: 'Plants', affects: 'geometry', describe: 'How many grow together.' },
    showSoil: { type: 'toggle', default: true, label: 'Soil mound', affects: 'geometry', describe: 'A low heap of earth under it.' },
    showLabel: { type: 'toggle', default: false, label: 'Garden marker', affects: 'geometry', describe: 'A wooden tag with its name.' },
    seed: { type: 'range', default: seed, min: 1, max: 999, step: 1, label: 'Variation seed', affects: 'geometry', describe: 'Another plant of the same kind.' },
    labelText: { type: 'text', default: text, label: 'Marker text', affects: 'geometry', describe: 'What the tag says.' },
    ...own,
  };
  // (the plant's own settings come first, and the colours last)
  const rank = (k, s) => (s.type === 'color' ? 3 : k in own && k !== 'showSoil' ? 1 : k === 'mergeForProduction' || k === 'colorway' || k === 'plants' ? 0 : 2);
  return Object.fromEntries(Object.entries(all).sort((a, b) => rank(...a) - rank(...b)));
}
const hexOf = (v) => (typeof v === 'number' && Number.isFinite(v) ? v & 0xffffff : typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v) ? parseInt(v.replace('#', ''), 16) : null);

/* ------------------------------------------------------------------ putting it together */
const PAINT = { vertexColors: true, flatShading: true, side: THREE.DoubleSide };
function solid(list, material, name) {
  const whole = mergeGeometries(list.map(painted));
  whole.computeVertexNormals();
  return Object.assign(new THREE.Mesh(whole, material), { name, castShadow: true, receiveShadow: true });
}
function painted({ g, c }) {
  const geo = g.index ? g.toNonIndexed() : g, n = geo.attributes.position.count, col = new Float32Array(n * 3), { r, g: green, b } = new THREE.Color(c);
  for (const k of Object.keys(geo.attributes)) if (k !== 'position') geo.deleteAttribute(k);
  for (let i = 0; i < n; i++) col.set([r, green, b], i * 3);
  return geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}
const small = new THREE.Box3(), span = new THREE.Vector3();
const wide = (g) => { small.setFromBufferAttribute(g.attributes.position).getSize(span); return max(span.x, span.y, span.z); };

/**
 * The createAsset of a plant. `make(p, C, rng, part)` fills its lists with pieces { g: geometry, c: colour, n: name };
 * `part('blooms')` gives the list of that name, `part('head', { on: 'stalk', at })` one that sits on another at a point,
 * `part('down', { clear: true })` one that light shines through. SEASONS says what is different in spring, autumn and
 * winter: a number is how much of a setting is left ({ bloomCount: 0 }: no blooms), a colour or a word takes the place
 * of the usual one (not of one that someone chose).
 */
export function plant(id, { COLORWAYS, params, SEASONS = {} }, make) {
  const usual = Object.fromEntries(Object.entries(params).map(([k, s]) => [k, s.default]));
  return function createAsset(user = {}) {
    const own = Object.fromEntries(Object.entries(user).filter(([, v]) => v !== undefined)), p = { ...usual, ...own }, now = SEASONS[p.season] ?? {};
    for (const [k, v] of Object.entries(now)) if (typeof v !== 'number') p[k] = own[k] ?? v; else p[k] = params[k].step === 1 ? round(p[k] * v) : p[k] * v;
    const zones = { ...COLORWAYS.default, ...COLORWAYS[p.colorway], ...now, ...own }, used = new Set(), C = {};
    // (no two zones quite the same, so that a piece's colour tells its zone)
    for (const k of Object.keys(COLORWAYS.default)) { let hex = hexOf(zones[k]) ?? hexOf(COLORWAYS.default[k]); while (used.has(hex)) hex = (hex + 1) & 0xffffff; used.add(hex); C[k] = hex; }
    const root = new THREE.Group(), lists = new Map(), n = max(1, round(p.plants)), rng = random(round(p.seed));
    root.name = id; fine = FINE[p.detail] ?? FINE.high;
    for (let i = 0, wideness = 0; i < n; i++) {
      const mine = new Map();
      make(n > 1 ? { ...p, showLabel: p.showLabel && !i, showSoil: p.showSoil } : p, C, i ? random(round(p.seed) + i * 97) : rng, (name, { on, at, clear } = {}) => { if (!mine.has(name)) mine.set(name, { list: [], on, at, clear }); return mine.get(name).list; });
      // (the others stand round the first, as near as their leaves let them)
      const turn = i * GOLDEN + p.seed, far = i ? wideness * 0.62 * Math.sqrt(i) : 0, shift = i ? new THREE.Matrix4().makeRotationY(turn * 3).setPosition(cos(turn) * far, 0, sin(turn) * far) : null;
      if (!i && n > 1) for (const { list } of mine.values()) for (const { g } of list) wideness = max(wideness, wide(g));
      for (const [name, q] of mine) {
        const all = lists.get(name) ?? { ...q, list: [] }; lists.set(name, all);
        for (const piece of q.list) { if (!piece.g?.attributes.position?.count || (fine.least && !piece.keep && wide(piece.g) < fine.least)) continue; if (shift) { if (q.at && i) piece.g.translate(q.at.x, q.at.y, q.at.z); piece.g.applyMatrix4(shift); if (q.at) piece.g.translate(-q.at.x, -q.at.y, -q.at.z); } all.list.push(piece); }
      }
    }
    const MAT = new THREE.MeshStandardMaterial({ ...PAINT, roughness: 0.78 }), CLEAR = new THREE.MeshStandardMaterial({ ...PAINT, roughness: 0.6, transparent: true, opacity: 0.72, depthWrite: false });
    if (p.mergeForProduction) {
      for (const [clear, material, name] of [[false, MAT, 'solid'], [true, CLEAR, 'down']]) {
        const all = [...lists.values()].filter((q) => !!q.clear === clear).flatMap(({ list, at }) => (at ? list.map((q) => ({ ...q, g: q.g.clone().translate(at.x, at.y, at.z) })) : list));
        if (all.length) { const m = solid(all, material, name); m.castShadow = !clear; root.add(m); }
      }
      return root;
    }
    const groups = new Map();
    for (const [name, { list, clear }] of lists) if (list.length) {
      const g = new THREE.Group(); g.name = name; groups.set(name, g);
      list.forEach((q, i) => { const m = solid([q], clear ? CLEAR : MAT, q.n || `${name}_${i + 1}`); m.castShadow = !clear; g.add(m); });
    }
    for (const [name, g] of groups) { const { on, at } = lists.get(name); if (at) g.position.copy(at); (groups.get(on) ?? root).add(g); }
    return root;
  };
}
