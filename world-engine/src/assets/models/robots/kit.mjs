/*
 * What the robots and the base they stand in are made with: parts laid out where they are on the whole machine, legs
 * that bend at the knee, hydraulic rams that follow what they move, and the hazard stripes, ladders, rails, lenses and
 * thin glazing they share.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { addCylinder, addStrut, addText, addWire, box, fine, machine, shapes, sides, textWidth } from '../assembly.mjs';

export { addCylinder, addStrut, addText, addWire, box, fine, sides, textWidth };

export const TAU = Math.PI * 2;

/** what their zones are of; a module names those it has besides */
const MADE = {
  armor: 'paint', plate: 'paint', accent: 'paint', paint: 'paint', paint1: 'paint', paint2: 'paint', shell: 'paint', shell2: 'paint', hull: 'paint', hull2: 'paint', body: 'paint', body2: 'paint', frame: 'paint', frame2: 'paint',
  trim: 'paint', yellow: 'paint', orange: 'paint', red: 'paint', rail: 'paint', hazard: 'paint', lattice: 'paint', buoy: 'paint', ordnance: 'paint', decal: 'print', steel: 'steel', metal: 'steel', hydraulic: 'steel', heat: 'iron', beam: 'worn', grate: 'iron',
  dark: 'black', rubber: 'rubber', cable: 'rubber', crate: 'worn', pod: 'plastic', vane: 'worn', sensor: 'plastic', brass: 'brass', concrete: 'concrete', concrete2: 'concrete', grain: 'earth', glass: 'glass', glow: 'glow', lamp: 'lamp',
};
/** a robot, or a piece of its base: `build(p, C, Ly)` lays out its parts; `rise`: how far below the middle of one that flies the ground is, in metres, or (settings) → metres */
export const robot = ({ build, made, rise = 0, ...def }) => machine({ made: { ...MADE, ...made }, panes: { hazard: 'glass' }, ...def, build: (p, C) => { const Ly = layers(); build(p, C, Ly); return Ly.tree(typeof rise === 'function' ? rise(p) : rise); } });
/** the setting of what is stencilled on it */
export const stencil = (text, where) => ({ type: 'text', default: text, label: 'Lettering', affects: 'geometry', describe: `What is stencilled ${where} (letters, figures and dashes).` });
export const SERVICE = { type: 'toggle', default: true, label: 'Small parts', affects: 'geometry', describe: 'Lockers, hoses, bolted panels and what else its mechanics need.' };
/** the joint of a walker: `legs` says how far through the stride each stands, `step` how far it goes while a foot is on the ground, `reach` how far its feet are from its middle (all in metres) */
export const walks = ({ legs, step, lift, reach, stance = 0.6, ...more }) => ({ axis: 'x', range: [0, 360], driver: 'stride', gain: Math.round((360 * stance) / step), max: reach, legs, step, lift, stance, ...more, label: 'Stride', describe: 'How far through its stride it is: at 0 it stands, and as it goes it walks by itself.' });
/** legs that step crosswise, two and two; threes of six; one after the other */
export const CROSSWISE = { fl: 0, br: 0, fr: 0.5, bl: 0.5 }, BY_THREES = { fl: 0, mr: 0, bl: 0, fr: 0.5, ml: 0.5, br: 0.5 }, ON_TWO = { l: 0, r: 0.5 };

/** The parts of a machine by name. Each has a pivot, the part it hangs on and how it is turned, and lists of its shapes, laid out where they are on the whole machine: solid ones, panes and lamps. */
function layers() {
  const all = new Map();
  return {
    get(name, pivot = [0, 0, 0], parent = null, turn = [0, 0, 0]) {
      if (!all.has(name)) all.set(name, { name, pivot, parent, turn, solid: [], glass: [], glow: [], mate: null, plumb: false, long: 0 });
      return all.get(name);
    },
    tree(rise) {
      const root = new THREE.Object3D(), nodes = new Map();
      for (const l of all.values()) {
        const from = all.get(l.parent)?.pivot ?? [0, -rise, 0], o = new THREE.Object3D();
        o.name = l.name; o.position.set(l.pivot[0] - from[0], l.pivot[1] - from[1], l.pivot[2] - from[2]); o.rotation.set(...l.turn);
        if (l.plumb) o.userData.plumb = true;
        if (l.long) o.userData.long = l.long;
        if (l.mate) o.userData = { mate: l.mate.name, way: V3(l.mate.pivot).sub(V3(l.pivot)).normalize().toArray() };
        for (const [list, made] of [[l.solid, null], [l.glass, 'glass'], [l.glow, 'glow']]) if (list.length) { const s = shapes(list, made); s.position.set(-l.pivot[0], -l.pivot[1], -l.pivot[2]); o.add(s); }
        (nodes.get(l.parent) ?? root).add(o); nodes.set(l.name, o);
      }
      return root;
    },
  };
}
/** adds a shape to a part */
export const put = (part, g, c) => part.solid.push({ g, c });

export const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
/** a point on the way from `a` to `b`, moved by `o` */
export const mix = (a, b, t, o = [0, 0, 0]) => [a[0] + (b[0] - a[0]) * t + o[0], a[1] + (b[1] - a[1]) * t + o[1], a[2] + (b[2] - a[2]) * t + o[2]];
/** a place, turned about y and then tilted about x */
export const mat = (x, y, z, ry = 0, rx = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);

/** where a joint is between `a` and `b` when the bars that meet there are `l1` and `l2` long and it bends towards `bend` */
export function ik2(a, b, l1, l2, bend) {
  const A = V3(a), d = V3(b).sub(A), L = THREE.MathUtils.clamp(d.length(), 0.05, l1 + l2 - 1e-3), dir = d.normalize();
  const x = (L * L + l1 * l1 - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0)), bd = V3(bend), perp = bd.sub(dir.clone().multiplyScalar(bd.dot(dir))).normalize();
  return A.add(dir.multiplyScalar(x)).add(perp.multiplyScalar(h)).toArray();
}

/** a ram that is part of what it hangs on */
export function addPiston(list, p1, p2, r, cBody, cRod) {
  addStrut(list, p1, mix(p1, p2, 0.55), r, r, cBody, 8);
  addStrut(list, mix(p1, p2, 0.55), p2, r * 0.55, r * 0.55, cRod, 6);
  addStrut(list, mix(p1, p2, 0.52), mix(p1, p2, 0.58), r * 1.28, r * 1.28, cBody, 8);
}
/** a ram between two parts that move: its barrel hangs on `a`, its rod on `b`, and each goes on pointing at the other */
export function addRam(Ly, a, b, name, p1, p2, r, cBody, cRod) {
  const barrel = Ly.get(name, p1, a.name), rod = Ly.get(`${name} rod`, p2, b.name);
  barrel.mate = rod; rod.mate = barrel;
  addStrut(barrel.solid, p1, mix(p1, p2, 0.55), r, r, cBody, 8);
  addStrut(barrel.solid, mix(p1, p2, 0.52), mix(p1, p2, 0.58), r * 1.28, r * 1.28, cBody, 8);
  addStrut(rod.solid, p2, mix(p1, p2, 0.2), r * 0.55, r * 0.55, cRod, 6);
}
export function addHose(list, pts, hex, r = 0.07, seg = 14) {
  if (!fine('low')) return;
  list.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), fine('medium') ? seg : Math.ceil(seg * 0.6), r, 5, false), c: hex, round: true });
}
/** a part that goes on hanging straight down from `at`, however what it hangs on is turned */
export const hang = (Ly, name, at, on) => Object.assign(Ly.get(name, at, on), { plumb: true });
/** a rope that is let down: it stretches with the joint that names it among its `ropes` */
export function addRope(Ly, on, name, top, long, r, hex) { const rope = Ly.get(name, top, on.name); rope.long = long; addWire(rope.solid, top, [top[0], top[1] - long, top[2]], hex, r, 4); }

/** an outline drawn out to a thickness; lying down it is [z, y] with `rotY` -90° */
export function addExtrusion(list, pts, depth, hex, pos = [0, 0, 0], rotY = 0, bevel = 0) {
  const bevelled = bevel > 0 && fine('medium'), geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: bevelled, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
  geo.translate(0, 0, -depth / 2);
  if (rotY) geo.rotateY(rotY);
  list.push({ g: geo.translate(pos[0], pos[1], pos[2]), c: hex });
}
/** a board with slanting stripes */
export function addHazard(list, w, h, cA, cB, m, d = 0.05) {
  list.push({ g: new THREE.BoxGeometry(w, h, d).applyMatrix4(m), c: cA });
  if (!fine('low')) return;
  const s = h * 0.7, n = Math.ceil((w + h) / (s * 2)), cl = (x) => Math.max(-w / 2, Math.min(w / 2, x));
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 - h / 2 + i * s * 2, q = [[cl(x0), -h / 2], [cl(x0 + s), -h / 2], [cl(x0 + s + h), h / 2], [cl(x0 + h), h / 2]];
    if (Math.abs(q[0][0] - q[1][0]) + Math.abs(q[3][0] - q[2][0]) < 1e-3) continue;
    list.push({ g: new THREE.ExtrudeGeometry(new THREE.Shape(q.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d * 0.6, bevelEnabled: false }).translate(0, 0, d / 2).applyMatrix4(m), c: cB, size: w * h * 0.12 });
  }
}
export function addLadder(list, x, y0, y1, z, w, hex, r = 0.03) {
  addWire(list, [x - w / 2, y0, z], [x - w / 2, y1, z], hex, r); addWire(list, [x + w / 2, y0, z], [x + w / 2, y1, z], hex, r);
  for (let y = y0 + 0.3; y < y1; y += 0.3) addWire(list, [x - w / 2, y, z], [x + w / 2, y, z], hex, r * 0.8);
}
/** a handrail; `knee`: with a second bar half way up */
export function addRail(list, p1, p2, h, hex, r = 0.035, knee = true) {
  const a = V3(p1), b = V3(p2), n = Math.max(1, Math.round(a.distanceTo(b) / 0.9));
  for (let i = 0; i <= n; i++) { const q = a.clone().lerp(b, i / n); addWire(list, q.toArray(), [q.x, q.y + h, q.z], hex, r, 5); }
  addWire(list, [a.x, a.y + h, a.z], [b.x, b.y + h, b.z], hex, r, 5);
  if (knee) addWire(list, [a.x, a.y + h * 0.5, a.z], [b.x, b.y + h * 0.5, b.z], hex, r * 0.8, 5);
}
/** lettering `thick` metres deep, its middle at a point of a wall that faces `ry`, or of a floor (`rx` -90°) */
export const lettering = (thick) => (list, str, size, x, y, z, ry, hex, rx = 0) => addText(list, str, size, 0, -size / 2, hex, thick, mat(x, y, z, ry, rx));
export const decal = lettering(0.05);

/** a thin pane with four corners */
export function addPane(list, [a, b, c, d], hex) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  list.push({ g, c: hex });
}
/** the thin glass round a cab: its two sides and the panes between them, along an outline [z, y] that stays open at its sill */
export function addGlazing(list, outline, width, hex, at = [0, 0, 0]) {
  const w = width / 2, place = ([x, y, z]) => [x + at[0], y + at[1], z + at[2]];
  if (outline.length > 2) for (const s of [-1, 1]) list.push({ g: new THREE.ShapeGeometry(new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)))).rotateY(-Math.PI / 2).translate(at[0] + s * w, at[1], at[2]), c: hex });
  for (let i = 0; i < outline.length - 1; i++) { const [z0, y0] = outline[i], [z1, y1] = outline[i + 1]; addPane(list, [[-w, y0, z0], [w, y0, z0], [w, y1, z1], [-w, y1, z1]].map(place), hex); }
}
/** a lens: a metal ring and its housing, a dome of glass, a glowing pupil and four shutters; it looks along +z, turned by `ry` */
export function addEye(part, pos, r, C, ry = 0) {
  const t = (g) => g.rotateY(ry).translate(pos[0], pos[1], pos[2]), ring = C.steel ?? C.metal;
  put(part, t(new THREE.TorusGeometry(r, r * 0.22, 6, sides(14))), ring);
  put(part, t(new THREE.CylinderGeometry(r * 1.2, r * 1.2, r * 0.4, sides(12)).rotateX(Math.PI / 2).translate(0, 0, -r * 0.25)), C.dark);
  part.glass.push({ g: t(new THREE.SphereGeometry(r * 0.88, 10, 6, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2)), c: C.glass });
  part.glow.push({ g: t(new THREE.SphereGeometry(r * 0.38, 8, 6).translate(0, 0, r * 0.1)), c: C.glow });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; put(part, t(new THREE.BoxGeometry(r * 0.5, r * 0.18, r * 0.14).rotateZ(a).translate(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12, r * 0.1)), ring); }
}
export function addGear(list, pos, r, thick, teeth, hex, axis = 'x') {
  const pts = [];
  for (let i = 0; i < teeth * 2; i++) { const a = (i / (teeth * 2)) * TAU, rr = i % 2 ? r * 0.82 : r; pts.push(new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr)); }
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
  if (axis === 'x') geo.rotateY(Math.PI / 2); else if (axis === 'y') geo.rotateX(-Math.PI / 2);
  list.push({ g: geo.translate(pos[0], pos[1], pos[2]), c: hex });
}
/** the round plug a tool locks into, with its teeth */
export function addHardpoint(list, pos, r, hexRing, hexTeeth, axis = 'z') {
  const o = (g) => { if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2); return g.translate(pos[0], pos[1], pos[2]); };
  list.push({ g: o(new THREE.CylinderGeometry(r, r * 1.08, 0.22, sides(16))), c: hexRing });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; list.push({ g: o(new THREE.BoxGeometry(r * 0.3, 0.3, r * 0.22).rotateY(-a).translate(Math.cos(a) * r * 1.02, 0.02, Math.sin(a) * r * 1.02)), c: hexTeeth }); }
}
/** a coil spring between two points */
export function addSpring(list, p1, p2, r, turns, hex, wire = 0.035) {
  const a = V3(p1), b = V3(p2), len = a.distanceTo(b), n = turns * (fine('medium') ? 8 : 5), pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, w = t * turns * TAU; pts.push(new THREE.Vector3(Math.cos(w) * r, (t - 0.5) * len, Math.sin(w) * r)); }
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  list.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * (fine('medium') ? 2 : 1), wire, 4, false).applyMatrix4(new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))), c: hex, round: true });
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
