/*
 * What a trailer depot is made with: the running gear, couplers and lamps that all its trailers share, walls with real
 * openings in them, corrugated sheet, chain-link mesh, and what the things of its yard are of.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBlob, addBox, addCylinder, addText as write, addWire, box, fine, machine, mixHex as mix, shadeHex as shade, shapes, sides, textWidth } from '../assembly.mjs';

export { addBlob, addBox, addCylinder, addWire, box, fine, mix, shade, textWidth };

/** what each zone is of, wherever it is */
const MADE = Object.fromEntries(Object.entries({
  paint: 'ac accent blackRim body bollard cabinet cap chock divider drawer drum drumHoop frame header hook hookRed housing iron lift lock lockbox meter model motor paint pan pintle pole pump rack rail ramp rib rub shackle shellA shellB sign signBoard skin tank transformer trim whiteRim yellow',
  worn: 'actuator axle bar boxIn caster clad coupler grate shelf spring tool trough',
  black: 'black blackSteel bumper grille slider stove winch',
  zinc: 'alu band barb bars coneBand conduit etrack fender fitting galv galvRim hatch ladder lower mesh pipe plate post rim roof stone toolbox track trimAl',
  steel: 'cableSteel chain dring drumLid exhaust nut ratchet ring steel valve', chrome: 'ball chrome chromeT piston ram', brass: 'brass', rust: 'rebar rust',
  rubber: 'chockBlack chockYellow coneBase hose hoseRed mat mudflap roller sidewall tire vblock', cloth: 'banner carpet mattress seat strap strapY tarp tent',
  wood: 'block counter deck floor galley lining pallet', concrete: 'asphalt asphaltBleach collar concrete curb road slab', earth: 'dirt gravel gravelDark rut skirt', rock: 'aggregate', leaf: 'hay moss weed weedDry',
  print: 'bannerInk boxInk fleetInk headerInk ink letter line logoInk needle placard placardInk roadLine signBlue signInk sticker tapeR tapeW',
  plastic: 'amber battery beacon bin binLid board brakeLine cable cone dash dome downlight face flame galleyLight grease head hub keypad keys lamp led light marquee neon oil p1 p2 p3 p4 p5 p6 pad plug poly reservoir screen signFrame sleeve step tray vent wall wheel',
  glass: 'beaconAmber glass glassTint',
}).flatMap(([kind, zones]) => zones.split(' ').map((zone) => [zone, kind])));
/** the colours of what every trailer has: tyres and axles, its coupler with chains and plug, lamps, tape and number plate */
export const GEAR = {
  tire: '#1d1d1f', rim: '#c9ccd0', hub: '#141414', axle: '#2b2b2d', spring: '#303033', sidewall: '#e6e6e6', chain: '#a9adb2', hook: '#f2c200', tapeR: '#d01c1c', tapeW: '#f4f4f4', amber: '#ffa31a', lamp: '#e01818',
  plate: '#dfe4ea', ink: '#1d3a7a', sticker: '#fbfbfb', paper: '#f6f3e8', cable: '#1f5fd0', plug: '#101010', pad: '#f0c419', block: '#8a7350', coupler: '#3a3a3c',
};
/** a piece of the depot */
export const depot = ({ made = {}, ...def }) => machine({ made: { ...MADE, ...made }, panes: { oil: 'glass', chromeT: 'chrome' }, ...def });
/** settings that several of them have */
export const numberPlate = (text) => ({ type: 'text', default: text, label: 'Number plate', affects: 'geometry', describe: 'What its number plate says (letters, figures and dashes).' });
export const PRICE_TAG = { type: 'toggle', default: false, label: 'Price tag', affects: 'geometry', describe: 'A clipboard with its price hangs on the jack.' };
/** the joint of its wheels: they turn as it rolls */
export const wheelsOf = (r) => ({ axis: 'x', range: [-360, 360], driver: 'roll', gain: Math.round(573 / r) / 10, nodes: ['axle1', 'axle2'], describe: 'Its wheels turn as it rolls.' });

/** One part of a thing, sorted by what its shapes are of: `s` as their zones say, `m` metal, `gl` glass, `gw` lamps. */
export const kit = () => ({ s: [], m: [], gl: [], gw: [] });
/** A node of the tree, for a part that moves or belongs together. Its shapes are laid out about it. */
export function pivot(parent, name, x = 0, y = 0, z = 0) {
  const node = new THREE.Object3D();
  node.name = name; node.position.set(x, y, z); parent?.add(node);
  return node;
}
export function emit(node, k) {
  for (const [list, made] of [[k.s, null], [k.m, 'metal'], [k.gl, 'glass'], [k.gw, 'lamp']]) if (list.length) node.add(shapes(list, made));
  return node;
}
/** how many steps a curve is drawn with at the level of the build under way */
export const stepsOf = (n, least = 2) => (fine('high') ? n : Math.max(least, Math.round(n * (fine('medium') ? 0.7 : fine('low') ? 0.45 : 0.3))));
/** raised lettering, its middle at `cx`, `cy` */
export const addText = (list, str, size, cx, cy, hex, thick, m = null, stroke = 0) => write(list, str, size, cx, cy - size / 2, hex, thick, m, stroke);
/** A gas strut or a ram between two nodes: the barrel hangs on `on`, the rod on `onto`, and each goes on pointing at the other. `from` and `to` are the places of its pins in those nodes, `way` the one from the first to the second as it is built. */
export function addTelescope(on, onto, name, from, to, way, long, r, hexes) {
  const at = new THREE.Vector3(...way).normalize(), barrel = kit(), rod = kit();
  for (const [node, k, pin, s, mate] of [[on, barrel, from, 1, `${name} rod`], [onto, rod, to, -1, name]]) {
    const half = pivot(node, s > 0 ? name : `${name} rod`, ...pin), dir = at.clone().multiplyScalar(s);
    addWire(s > 0 ? k.s : k.m, [0, 0, 0], dir.clone().multiplyScalar(long).toArray(), hexes[s > 0 ? 0 : 1], s > 0 ? r : r * 0.55, 8);
    half.userData = { mate, way: dir.toArray() };
    emit(half, k);
  }
}

export function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

export function mtx(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
}

/** a bar with a square section from one point to another: a tube, a strap, a tape */
export function addBar(list, p1, p2, w, h, hex, roll = 0) {
  const v1 = new THREE.Vector3(...p1), v2 = new THREE.Vector3(...p2), d = v1.distanceTo(v2);
  if (d < 1e-5) return;
  const geo = new THREE.BoxGeometry(w, d, h);
  if (roll) geo.rotateY(roll);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
  geo.applyMatrix4(new THREE.Matrix4().compose(v1.clone().lerp(v2, 0.5), q, new THREE.Vector3(1, 1, 1)));
  list.push({ g: geo, c: hex });
}

export function addExtrusion(list, shape, depth, hex, m = null, bevel = 0, curveSegments = 10) {
  if (!fine('low')) bevel = 0;
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: stepsOf(curveSegments, 3), steps: 1 });
  g.translate(0, 0, -depth / 2);
  if (m) g.applyMatrix4(m);
  list.push({ g, c: hex }); return g;
}

export function addLathe(list, pts, segs, hex, m = null) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), sides(segs));
  if (m) g.applyMatrix4(m);
  list.push({ g, c: hex }); return g;
}

export function addGeo(list, g, hex, m = null) { if (m) g.applyMatrix4(m); list.push({ g, c: hex }); return g; }

export function addTube(list, pts, r, hex, tubular = 24, radial = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => Array.isArray(p) ? new THREE.Vector3(...p) : p), closed);
  list.push({ g: new THREE.TubeGeometry(curve, stepsOf(tubular, 3), r, fine('medium') ? radial : Math.min(radial, 4), closed), c: hex, round: radial > 3 });
}

/** a panel between four corners, `t` thick: panels with corners in common close up without a gap */
export function addQuad(list, a, b, c, d, hex, t = 0) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), Cc = new THREE.Vector3(...c), D = new THREE.Vector3(...d);
  const v = [];
  const tri = (p, q, r) => v.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
  if (t <= 0) { tri(A, B, Cc); tri(A, Cc, D); }
  else {
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(D, A)).normalize().multiplyScalar(t);
    const A2 = A.clone().add(n), B2 = B.clone().add(n), C2 = Cc.clone().add(n), D2 = D.clone().add(n);
    tri(A, B, Cc); tri(A, Cc, D); tri(D2, C2, B2); tri(D2, B2, A2);
    tri(A, A2, B2); tri(A, B2, B); tri(B, B2, C2); tri(B, C2, Cc);
    tri(Cc, C2, D2); tri(Cc, D2, D); tri(D, D2, A2); tri(D, A2, A);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  list.push({ g, c: hex }); return g;
}

/** a box bent into a curve along its depth: a leaf spring, a tarpaulin, a rail that sags */
export function bentBox(w, h, d, sag, segs = 8) {
  const g = new THREE.BoxGeometry(w, h, d, 1, 1, stepsOf(segs, 3)), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = (2 * p.getZ(i)) / d; p.setY(i, p.getY(i) - sag * (1 - t * t)); }
  return g;
}

export function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function helixPts(cx, cy, cz, radius, pitch, turns, axis = 'y', perTurn = 12) {
  if (!fine('medium')) turns = 1, perTurn = 3;                                                  // (from farther off a coil is a line)
  const pts = [], n = Math.max(4, Math.round(turns * perTurn));
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * turns * Math.PI * 2, h = (i / n) * turns * pitch, c = Math.cos(a) * radius, s = Math.sin(a) * radius;
    if (axis === 'y') pts.push([cx + c, cy + h, cz + s]);
    else if (axis === 'x') pts.push([cx + h, cy + c, cz + s]);
    else pts.push([cx + c, cy + s, cz + h]);
  }
  return pts;
}

/** corrugated sheet about the origin: its ridges run along z (from farther off it has fewer, and from afar it is flat) */
export function corrugated(w, len, amp = 0.018, pitch = 0.12, t = 0.006) {
  if (!fine('low')) return new THREE.BoxGeometry(w, amp, len);
  if (!fine('medium')) pitch *= 2.5;
  const s = new THREE.Shape(), n = Math.max(4, Math.round(w / pitch) * 4);
  for (let i = 0; i <= n; i++) { const x = -w / 2 + (i / n) * w, y = amp * Math.sin((i / n) * (w / pitch) * Math.PI * 2); i ? s.lineTo(x, y + t) : s.moveTo(x, y + t); }
  for (let i = n; i >= 0; i--) { const x = -w / 2 + (i / n) * w, y = amp * Math.sin((i / n) * (w / pitch) * Math.PI * 2); s.lineTo(x, y); }
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -len / 2);
  return g;
}

/** a wall about its middle, `len` long, with real openings in it ({ x0, x1, y0, y1 }) */
export function wallPanels(list, len, h, t, openings, hex, m) {
  const ops = [...openings].sort((a, b) => a.x0 - b.x0);
  let x = -len / 2;
  const push = (w, hh, cx, cy) => { if (w > 1e-3 && hh > 1e-3) { const g = box(w, hh, t, cx, cy, 0); g.applyMatrix4(m); list.push({ g, c: hex }); } };
  for (const o of ops) {
    push(o.x0 - x, h, (x + o.x0) / 2, h / 2);
    push(o.x1 - o.x0, o.y0, (o.x0 + o.x1) / 2, o.y0 / 2);
    push(o.x1 - o.x0, h - o.y1, (o.x0 + o.x1) / 2, (o.y1 + h) / 2);
    x = o.x1;
  }
  push(len / 2 - x, h, (x + len / 2) / 2, h / 2);
}

/** the ribs of its siding, which stop at the openings */
export function wallRibs(list, len, h, openings, spacing, ribH, ribD, z, hex, m) {
  for (let y = spacing * 0.5; y < h - 0.02; y += spacing) {
    let segs = [[-len / 2, len / 2]];
    for (const o of openings) {
      if (y < o.y0 - ribH || y > o.y1 + ribH) continue;
      const nxt = [];
      for (const [a, b] of segs) { if (o.x1 <= a || o.x0 >= b) nxt.push([a, b]); else { if (o.x0 > a) nxt.push([a, o.x0]); if (o.x1 < b) nxt.push([o.x1, b]); } }
      segs = nxt;
    }
    for (const [a, b] of segs) if (b - a > 0.02) { const g = box(b - a, ribH, ribD, (a + b) / 2, y, z); g.applyMatrix4(m); list.push({ g, c: hex }); }
  }
}

/** lays the shapes of a part out about its hinge */
export function shiftKit(k, x, y, z) { for (const l of Object.values(k)) for (const p of l) p.g.translate(-x, -y, -z); }

/** wire mesh in diamonds (a chain-link fence, expanded metal) in a rectangle, then moved by `m` */
export function diamondMesh(list, x0, x1, y0, y1, s, r, hex, m, radial = 3) {
  const h = y1 - y0;
  if (!fine('medium')) { s *= 1.5; r *= 1.3; }
  for (let c = x0 - h; c < x1; c += s) {
    for (const dir of [1, -1]) {
      const cc = dir > 0 ? c : c + h;
      const ya = dir > 0 ? Math.max(y0, y0 + (x0 - cc)) : Math.max(y0, y0 + (cc - x1));
      const yb = dir > 0 ? Math.min(y1, y0 + (x1 - cc)) : Math.min(y1, y0 + (cc - x0));
      if (yb - ya < 1e-3) continue;
      const pa = new THREE.Vector3(cc + dir * (ya - y0), ya, 0).applyMatrix4(m), pb = new THREE.Vector3(cc + dir * (yb - y0), yb, 0).applyMatrix4(m);
      addWire(list, pa.toArray(), pb.toArray(), hex, r, radial);
    }
  }
}

// ------------------------------------------------------------------ what trailers have in common
/** a tyre with its tread and lettering, on a rim with hub cap and nuts; its axle runs along x */
export function addTire(k, C, x, y, z, r, w, opt = {}) {
  const side = opt.side ?? (Math.sign(x) || 1), rimR = opt.rimR ?? r * 0.6, seg = sides(opt.seg ?? 22);
  const prof = [[rimR * 0.98, -w / 2], [r - 0.04, -w / 2], [r - 0.01, -w / 2 + 0.025], [r, -w / 2 + 0.055], [r, w / 2 - 0.055], [r - 0.01, w / 2 - 0.025], [r - 0.04, w / 2], [rimR * 0.98, w / 2]];
  const t = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), seg);
  t.rotateZ(Math.PI / 2); t.translate(x, y, z); k.s.push({ g: t, c: C.tire });
  const lugs = fine('medium') ? opt.lugs ?? 22 : 0;
  for (let i = 0; i < lugs; i++) {
    const a = (i / lugs) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(w * 0.3, 0.011, r * 0.11);
      g.rotateY(s * 0.55); g.translate(s * w * 0.19, r + 0.0005, 0); g.rotateX(a + (s > 0 ? Math.PI / lugs : 0)); g.translate(x, y, z);
      k.s.push({ g, c: C.tire });
    }
  }
  const rimList = opt.paintRim ? k.s : k.m, rimHex = opt.rimHex ?? C.rim;
  addCylinder(rimList, rimR, rimR, w * 0.86, seg, x, y, z, 0, 0, Math.PI / 2, rimHex);
  addCylinder(rimList, rimR * 0.78, rimR * 0.9, 0.03, seg, x + side * w * 0.44, y, z, 0, 0, Math.PI / 2, shade(rimHex, -0.15));
  if (opt.spokes && fine('low')) for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addBar(rimList, [x + side * w * 0.46, y + Math.cos(a) * rimR * 0.25, z + Math.sin(a) * rimR * 0.25], [x + side * w * 0.46, y + Math.cos(a) * rimR * 0.78, z + Math.sin(a) * rimR * 0.78], 0.02, 0.05, rimHex);
  }
  addCylinder(k.s, r * 0.16, r * 0.2, 0.06, 12, x + side * (w * 0.47), y, z, 0, 0, Math.PI / 2, opt.hubHex ?? C.hub);
  const nuts = fine('medium') ? opt.nuts ?? 5 : 0;
  for (let i = 0; i < nuts; i++) {
    const a = (i / nuts) * Math.PI * 2;
    addCylinder(k.m, 0.011, 0.011, 0.03, 6, x + side * w * 0.46, y + Math.cos(a) * r * 0.28, z + Math.sin(a) * r * 0.28, 0, 0, Math.PI / 2, C.chain);
  }
  if (opt.lettering !== false) {
    const sz = Math.max(0.022, (r - rimR) * 0.32);
    addText(k.s, opt.brand || 'TRAILMAX', sz, 0, 0, C.sidewall, 0.006, mtx(x + side * (w / 2 + 0.004), y + (r + rimR) / 2, z, 0, side * Math.PI / 2, 0), sz * 0.16);
  }
}

/** a pack of leaf springs with its hangers and U-bolts */
export function addLeafSpring(k, C, x, yAxle, z, len, frameY, leaves = 4) {
  if (!fine('medium')) leaves = 1;
  for (let i = 0; i < leaves; i++) {
    const L = len * (1 - i * 0.18), g = bentBox(0.055, 0.011, L, -0.035 + i * 0.002, 8);
    g.translate(x, yAxle + 0.05 + i * 0.012 - (leaves - 1) * 0.012, z); k.s.push({ g, c: C.spring });
  }
  for (const s of [-1, 1]) {
    const hz = z + s * len / 2;
    addBox(k.s, 0.07, Math.max(0.02, frameY - (yAxle + 0.1)), 0.04, x, (frameY + yAxle + 0.1) / 2, hz, C.axle);
    addBox(k.s, 0.075, 0.06, 0.025, x, yAxle + 0.1, hz, shade(C.axle, 0.1));
  }
  for (const s of [-1, 1]) addTube(k.m, [[x + s * 0.035, yAxle + 0.09, z - 0.04], [x + s * 0.035, yAxle - 0.06, z - 0.04], [x + s * 0.035, yAxle - 0.075, z], [x + s * 0.035, yAxle - 0.06, z + 0.04], [x + s * 0.035, yAxle + 0.09, z + 0.04]], 0.007, C.chain, 12, 4);
  addBox(k.s, 0.09, 0.012, 0.11, x, yAxle - 0.075, z, C.axle);
}

/** An axle with its springs and tyres (`dual`: two on each side). The tyres hang on a node of their own, `axle1` or `axle2`, which turns. */
export function addAxle(on, k, C, halfTrack, y, z, r, w, frameY, opt = {}) {
  const tyres = kit(), node = pivot(on, `axle${on.children.filter((o) => o.name.startsWith('axle')).length + 1}`, 0, y, z);
  addCylinder(k.s, 0.04, 0.04, halfTrack * 2 - w * 0.2, 10, 0, y + (opt.drop ?? 0), z, 0, 0, Math.PI / 2, C.axle);
  if (opt.drop) for (const s of [-1, 1]) addBox(k.s, 0.06, opt.drop, 0.06, s * (halfTrack - w * 0.5 - 0.08), y + opt.drop / 2, z, C.axle);
  for (const s of [-1, 1]) {
    if (!opt.torsion) addLeafSpring(k, C, s * (halfTrack - w * 0.5 - 0.12), y, z, opt.springLen ?? 0.66, frameY);
    else { addBox(k.s, 0.07, 0.07, 0.24, s * (halfTrack - w * 0.5 - 0.12), y + 0.05, z + 0.08, C.axle, -0.5, 0, 0); addBox(k.s, 0.09, Math.max(0.02, frameY - y - 0.04), 0.1, s * (halfTrack - w * 0.5 - 0.12), (frameY + y + 0.08) / 2, z + 0.14, C.axle); }
    addTire(tyres, C, s * halfTrack, 0, 0, r, w, opt);
    if (opt.dual) addTire(tyres, C, s * (halfTrack + w + 0.03), 0, 0, r, w, opt);
  }
  emit(node, tyres);
}

/** the arch of a mudguard over a tyre */
export function addFender(list, x, y, z, r, w, hex, opt = {}) {
  const R1 = r + 0.05, R2 = r + 0.075, sk = opt.skirt ?? 0.05, s = new THREE.Shape();
  s.moveTo(R2 + sk, 0); s.lineTo(R2, 0); s.absarc(0, 0, R2, 0, Math.PI, false); s.lineTo(-R2 - sk, 0); s.lineTo(-R2 - sk, -0.02); s.lineTo(-R1, -0.02); s.lineTo(-R1, 0);
  s.absarc(0, 0, R1, Math.PI, 0, true); s.lineTo(R2 + sk, -0.02); s.closePath();
  addExtrusion(list, s, w, hex, mtx(x, y, z, 0, Math.PI / 2, 0), 0, 18);
  if (opt.diamond) for (let i = 1; i < 9; i++) for (const d of [-0.25, 0.25]) {
    const a = (i / 9) * Math.PI, rr = R2 + 0.003;
    const gb = new THREE.BoxGeometry(0.03, 0.006, 0.03);
    gb.rotateY(Math.PI / 4); gb.rotateX(Math.PI / 2 - a);
    gb.translate(x + d * w, y + Math.sin(a) * rr, z + Math.cos(a) * rr);
    list.push({ g: gb, c: shade(hex, 0.2) });
  }
}

/** a chain that hangs between two points */
export function addChain(list, p1, p2, sag, hex, linkR = 0.016) {
  const A = new THREE.Vector3(...p1), B = new THREE.Vector3(...p2), len = A.distanceTo(B) + sag;
  const n = Math.max(3, Math.round(len / (linkR * 2.4))), X = new THREE.Vector3(1, 0, 0);
  const at = (t) => A.clone().lerp(B, t).add(new THREE.Vector3(0, -4 * sag * t * (1 - t), 0));
  if (!fine('low')) return;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, p = at((t0 + t1) / 2), tan = at(t1).sub(at(t0)).normalize();
    const g = new THREE.TorusGeometry(linkR, linkR * 0.28, 4, 8); g.scale(1.45, 1, 1);
    const q = new THREE.Quaternion().setFromUnitVectors(X, tan).premultiply(new THREE.Quaternion().setFromAxisAngle(tan, i % 2 ? Math.PI / 2 : 0));
    g.applyMatrix4(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)));
    list.push({ g, c: hex });
  }
}

/** A coupler for the ball of a hitch: its latch and pin, crossed safety chains with hooks, the cable that pulls the brake if it breaks loose, and the plug of its lamps, its cable wound round the jack. */
export function addCoupler(k, C, z, y, opt = {}) {
  const jx = opt.jackX ?? 0.18, jz = opt.jackZ ?? z - 0.55;
  addExtrusion(k.s, roundRect(0.11, 0.09, 0.025), 0.34, C.coupler, mtx(0, y + 0.02, z - 0.06), 0.008);
  addLathe(k.s, [[0, 0.07], [0.04, 0.066], [0.062, 0.04], [0.068, 0], [0.062, -0.012]], 14, C.coupler, mtx(0, y - 0.005, z + 0.1));
  addBox(k.s, 0.035, 0.02, 0.2, 0, y + 0.075, z + 0.02, shade(C.coupler, 0.15), -0.12, 0, 0);
  addBox(k.s, 0.02, 0.03, 0.03, 0, y + 0.09, z - 0.08, C.lamp);
  addCylinder(k.m, 0.004, 0.004, 0.06, 4, 0.06, y + 0.06, z - 0.05, 0, 0, Math.PI / 2, C.chain);
  const ring = new THREE.TorusGeometry(0.014, 0.003, 4, 10); ring.rotateY(Math.PI / 2); ring.translate(0.095, y + 0.06, z - 0.05); k.m.push({ g: ring, c: C.chain });
  addChain(k.m, [0.06, y + 0.04, z - 0.12], [0.07, y + 0.0, z - 0.2], 0.03, C.chain, 0.006);
  for (const s of [-1, 1]) {
    const a = [s * 0.07, y - 0.02, z - 0.28], b = [-s * 0.14, 0.13, z + 0.18];
    addChain(k.m, a, b, 0.08, C.chain, 0.016);
    addTube(k.s, [[b[0], b[1], b[2]], [b[0], b[1] - 0.03, b[2] + 0.02], [b[0], b[1] - 0.05, b[2]], [b[0], b[1] - 0.035, b[2] - 0.02], [b[0], b[1] - 0.06, b[2] - 0.03]], 0.007, C.hook, 10, 4);
  }
  addBox(k.s, 0.06, 0.07, 0.04, -0.09, y - 0.01, z - 0.42, C.plug);
  addBox(k.s, 0.04, 0.012, 0.03, -0.09, y + 0.03, z - 0.42, C.lamp);
  addTube(k.s, helixPts(-0.09, y - 0.09, z - 0.3, 0.03, 0.012, 3.5, 'z', 10), 0.004, C.lamp, 40, 4);
  const plugPts = [[-0.05, y - 0.02, z - 0.1], [-0.06, y - 0.06, z - 0.3]];
  for (const p of helixPts(jx, y - 0.25, jz, 0.065, 0.06, 2.4, 'y', 10)) plugPts.push(p);
  addTube(k.s, plugPts, 0.0065, C.plug, 60, 4);
  addCylinder(k.s, 0.03, 0.03, 0.06, 10, -0.05, y - 0.015, z + 0.02, Math.PI / 2, 0, 0, C.plug);
  addTube(k.s, helixPts(0.1, y - 0.12, z - 0.15, 0.025, 0.012, 3, 'z', 8), 0.0035, C.cable, 30, 4);
}

/** the jack of its tongue, with a crank and a foot (`foot`: 'pad', 'block' on timber, 'caster'); `label`: a clipboard with its price hangs on it */
export function addJack(k, C, x, z, topY, opt = {}) {
  const foot = opt.foot ?? 'pad';
  const footY = foot === 'caster' ? 0.13 : (foot === 'block' ? 0.1 + 0.035 : 0.035);
  addCylinder(k.s, 0.032, 0.032, topY - footY - 0.1, 10, x, (topY + footY + 0.1) / 2 + 0.05, z, 0, 0, 0, C.coupler);
  addCylinder(k.m, 0.024, 0.024, 0.22, 10, x, footY + 0.12, z, 0, 0, 0, C.chain);
  addCylinder(k.s, 0.04, 0.04, 0.06, 10, x, topY + 0.08, z, 0, 0, 0, C.coupler);
  addTube(k.m, [[x, topY + 0.1, z], [x, topY + 0.13, z], [x + 0.12, topY + 0.13, z], [x + 0.12, topY + 0.19, z]], 0.007, C.chain, 8, 4);
  addCylinder(k.s, 0.012, 0.012, 0.06, 8, x + 0.12, topY + 0.22, z, 0, 0, 0, C.plug);
  if (foot === 'caster') {
    addBox(k.s, 0.05, 0.06, 0.06, x, 0.12, z, C.coupler);
    addCylinder(k.s, 0.065, 0.065, 0.04, 14, x, 0.065, z, 0, 0, Math.PI / 2, C.tire);
    addBox(k.s, 0.24, 0.035, 0.24, x, 0.0175, z, C.pad);
  } else {
    addCylinder(k.s, 0.06, 0.06, 0.012, 12, x, footY + 0.006, z, 0, 0, 0, C.coupler);
    if (foot === 'block') { addBox(k.s, 0.3, 0.09, 0.09, x, 0.045, z - 0.05, C.block); addBox(k.s, 0.3, 0.09, 0.09, x, 0.045, z + 0.05, shade(C.block, -0.1)); addBox(k.s, 0.18, 0.035, 0.18, x, 0.1175, z, C.pad); }
    else addBox(k.s, 0.24, 0.035, 0.24, x, 0.0175, z, C.pad);
  }
  if (opt.label) {
    const cy = topY - 0.2, s = Math.sign(x) || 1, m = mtx(x + s * 0.05, cy, z, 0, s * Math.PI / 2, 0);
    addGeo(k.s, box(0.17, 0.23, 0.008), C.block, m.clone());
    addGeo(k.s, box(0.15, 0.2, 0.004, 0, -0.005, 0.005), C.paper, m.clone());
    addGeo(k.m, box(0.06, 0.02, 0.012, 0, 0.11, 0.004), C.chain, m.clone());
    addText(k.s, opt.label, 0.018, 0, 0.06, C.lamp, 0.003, new THREE.Matrix4().multiplyMatrices(m, mtx(0, 0, 0.008)), 0.003);
    for (let i = 0; i < 5; i++) addGeo(k.s, box(0.11, 0.004, 0.003, 0, 0.02 - i * 0.025, 0.008), C.ink, m.clone());
  }
}

/** red and white reflecting tape from one point to another */
export function addTape(k, C, p1, p2, seg = 0.3, h = 0.05) {
  const A = new THREE.Vector3(...p1), B = new THREE.Vector3(...p2), L = A.distanceTo(B), n = Math.max(1, Math.round(L / seg));
  for (let i = 0; i < n; i++) {
    const a = A.clone().lerp(B, i / n), b = A.clone().lerp(B, (i + 0.98) / n);
    addBar(k.s, a.toArray(), b.toArray(), h, 0.004, i % 2 ? C.tapeW : C.tapeR);
  }
}

export function addMarker(k, C, x, y, z, hex, ry = 0) {
  addBox(k.s, 0.07, 0.04, 0.02, x, y, z, C.plug, 0, ry, 0);
  const g = new THREE.CapsuleGeometry(0.016, 0.03, 2, 6); g.rotateZ(Math.PI / 2); g.rotateY(ry); g.translate(x + Math.sin(ry) * 0.012, y, z + Math.cos(ry) * 0.012);
  k.gw.push({ g, c: hex });
}

export function addTailLight(k, C, x, y, z, facing = -1) {
  addBox(k.s, 0.2, 0.1, 0.03, x, y, z, C.plug);
  addExtrusion(k.gw, roundRect(0.17, 0.07, 0.02), 0.015, C.lamp, mtx(x, y, z + facing * 0.02));
  addCylinder(k.gw, 0.012, 0.012, 0.01, 8, x + 0.12 * Math.sign(x || 1), y, z + facing * 0.02, Math.PI / 2, 0, 0, C.amber);
}

/** a number plate with its sticker, which faces back (-z) as long as nothing else is said */
export function addPlate(k, C, x, y, z, text = 'TRL 4821', ry = Math.PI) {
  const m = mtx(x, y, z, 0, ry, 0);
  addExtrusion(k.s, roundRect(0.3, 0.15, 0.012), 0.006, C.plate, m.clone());
  addText(k.s, text, 0.05, 0, -0.005, C.ink, 0.004, new THREE.Matrix4().multiplyMatrices(m, mtx(0, 0, 0.004)), 0.009);
  addGeo(k.s, box(0.045, 0.03, 0.003, 0.11, 0.05, 0.004), C.sticker, m.clone());
  addGeo(k.s, box(0.26, 0.012, 0.003, 0, 0.058, 0.004), C.ink, m.clone());
}
