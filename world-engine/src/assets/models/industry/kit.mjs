/*
 * What the machines and plants of a quarry, a timber landing and a railhead are made with: their colours and what those
 * are of, and the parts they share, from hydraulic rams and hoses to crawler tracks, cabs, stairs and stockpiles.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addBlob, addBox, addCylinder, addText, addWire, box, fine, machine, mixHex as lerpHex, shapes, sides, textWidth } from '../assembly.mjs';

export { addBlob, addBox, addCylinder, addText, addWire, box, fine, lerpHex, textWidth };

/** the colours of all zones, in the works' own paint and in three others */
const ZONES = {
  body: '#f2b01e', accent: '#2a2c31', frame: '#3d3e42', dark: '#121316', rubber: '#1c1c1f', steel: '#9ba2a7', wear: '#cfd5d9', chrome: '#dde0e2', hazard: '#f6c500', hazardDark: '#16161a',
  glass: '#7fb4cc', light: '#fff1c2', beacon: '#ff9a1a', signal: '#e5261f', concrete: '#a9a8a2', timber: '#b9894f', bark: '#4a3626', foliage: '#44603a', rust: '#8a4b2a', heat: '#b8481f', scorch: '#5a3f6e',
  rock: '#5a5650', earth: '#b0763a', sand: '#d0b184', white: '#f1f1ee', brass: '#b99a3e', sign: '#17a34a', siding: '#a7adb0', trim: '#6c7176',
};
const COLORWAYS = {
  'Sub-Arctic permafrost': {
    body: '#eef3f6', accent: '#ff6a13', frame: '#30343a', dark: '#191b1f', rubber: '#1e2025', steel: '#b7c2c9', wear: '#dbe3e8', chrome: '#e6edf1', hazard: '#ff7a1c', hazardDark: '#1b1d21',
    glass: '#8fd0e8', light: '#e8f6ff', beacon: '#ff4d12', signal: '#f02a22', concrete: '#c7cdd1', timber: '#c9b79a', bark: '#3b3a38', foliage: '#566f63', rust: '#7b5a47', heat: '#c4501f', scorch: '#6a4b7c',
    rock: '#4a525c', earth: '#8d98a3', sand: '#cfd8df', white: '#ffffff', brass: '#b8923a', sign: '#0e9f6e', siding: '#f4f7fa', trim: '#1d4ed8',
  },
  'Pacific timber': {
    body: '#8e2f1d', accent: '#2f5d3a', frame: '#2b2a28', dark: '#151413', rubber: '#1a1917', steel: '#6e7377', wear: '#a9aeb0', chrome: '#c8cbc9', hazard: '#e7b416', hazardDark: '#14130f',
    glass: '#6f9a8e', light: '#ffe9b0', beacon: '#ff9a1a', signal: '#d8261d', concrete: '#8c8a82', timber: '#c08d54', bark: '#352619', foliage: '#2a4a30', rust: '#a8512a', heat: '#8f3b1c', scorch: '#4a3160',
    rock: '#3f3d3a', earth: '#3a2c20', sand: '#6e6a5f', white: '#e9e6df', brass: '#c09a45', sign: '#1d8a45', siding: '#9c4a26', trim: '#5b2f1c',
  },
  'Atacama copper': {
    body: '#dccaa0', accent: '#1fb5a5', frame: '#6b5a4a', dark: '#2a2622', rubber: '#222020', steel: '#b9ad98', wear: '#d8d0c0', chrome: '#e6e1d6', hazard: '#f1d03a', hazardDark: '#2a2622',
    glass: '#8ac7c0', light: '#fff3cf', beacon: '#ff9a1a', signal: '#e0301f', concrete: '#cfc7b6', timber: '#d1b27d', bark: '#5a4630', foliage: '#7a8450', rust: '#9a4a2a', heat: '#a7421f', scorch: '#68465e',
    rock: '#3a9f8a', earth: '#b4573b', sand: '#efe9dc', white: '#faf8f2', brass: '#c2a24f', sign: '#1a9a55', siding: '#a8b79a', trim: '#c4684a',
  },
};
/** what they are of */
const MADE = {
  body: 'paint', accent: 'paint', hazard: 'paint', hazardDark: 'paint', white: 'paint', frame: 'worn', dark: 'black', rubber: 'rubber', steel: 'steel', wear: 'steel', chrome: 'chrome', brass: 'brass',
  glass: 'glass', light: 'lamp', beacon: 'lamp', signal: 'lamp', concrete: 'concrete', timber: 'wood', bark: 'wood', foliage: 'leaf', rust: 'rust', heat: 'iron', scorch: 'iron',
  rock: 'rock', earth: 'earth', sand: 'earth', sign: 'print', siding: 'zinc', trim: 'worn',
};
/** the setting of the number painted on a machine */
export const unitNumber = (number, where) => ({ type: 'text', default: number, label: 'Number', affects: 'geometry', describe: `Its number in the fleet, painted ${where} (letters, figures and dashes).` });

/** a machine of the works: `build` gives the node its tree hangs on */
export const industrial = ({ build, ...def }) => machine({
  zones: ZONES, made: MADE, panes: { heat: 'glow' }, colorways: COLORWAYS, colours: { body: 'Paint', accent: 'Second colour', hazard: 'Rails and stripes' }, ...def, build: (p, C) => treeOf(build(p, C)),
});

/** A part that moves or belongs together: its shapes are laid out where they are on the machine, and it turns about its pivot. */
export function makeNode(name, pivot = [0, 0, 0], parent = null) {
  const n = { name, pivot: new THREE.Vector3(...pivot), turn: new THREE.Euler(), shift: new THREE.Vector3(), solid: [], glass: [], kids: [] };
  n.solid.node = n;
  if (parent) parent.kids.push(n);
  return n;
}
function treeOf(n, about = new THREE.Vector3()) {
  const o = new THREE.Object3D();
  o.name = n.name; o.position.copy(n.pivot).sub(about).add(n.shift); o.rotation.copy(n.turn);
  if (n.mate) o.userData = { mate: n.mate.name, way: n.mate.pivot.clone().sub(n.pivot).normalize().toArray() };
  for (const [list, made] of [[n.solid, null], [n.glass, 'glass']]) if (list.length) { const s = shapes(list, made); s.position.copy(n.pivot).negate(); o.add(s); }
  for (const kid of n.kids) o.add(treeOf(kid, n.pivot));
  return o;
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const lerp = (a, b, t) => a + (b - a) * t;

export const rad = (d) => d * Math.PI / 180;

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cylinder whose axis runs along world X (pins, rollers, wheels). */
export function addAxleX(parts, r, len, segs, x, y, z, hex, rBot = r) {
  addCylinder(parts, r, rBot, len, segs, x, y, z, 0, 0, Math.PI / 2, hex);
}

/** Rectangular beam from p1 to p2 with a stable roll (cross-section w across, h along `up`). */
export function addBeam(parts, p1, p2, w, h, hex, up = [0, 1, 0]) {
  const a = new THREE.Vector3(p1[0], p1[1], p1[2]), b = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const f = b.clone().sub(a); const L = f.length(); if (L < 1e-5) return; f.multiplyScalar(1 / L);
  let u = new THREE.Vector3(up[0], up[1], up[2]);
  if (Math.abs(u.dot(f)) > 0.98) u = new THREE.Vector3(1, 0, 0);
  const right = new THREE.Vector3().crossVectors(u, f).normalize();
  const upv = new THREE.Vector3().crossVectors(f, right).normalize();
  const geo = new THREE.BoxGeometry(w, h, L);
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(right, upv, f));
  const mid = a.clone().lerp(b, 0.5);
  geo.translate(mid.x, mid.y, mid.z);
  parts.push({ g: geo, c: hex });
}

/** Lathe from [[radius, y], ...] profile, turned about Y then oriented/placed. */
export function addLathe(parts, prof, segs, x, y, z, rx = 0, ry = 0, rz = 0, hex = 0x888888) {
  const geo = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), sides(segs));
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  parts.push({ g: geo, c: hex });
}

/** Matrix from translation + Y, X, Z rotations (applied Y then X then Z about the local origin). */
export function xf(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Matrix4().makeTranslation(x, y, z);
  if (ry) m.multiply(new THREE.Matrix4().makeRotationY(ry));
  if (rx) m.multiply(new THREE.Matrix4().makeRotationX(rx));
  if (rz) m.multiply(new THREE.Matrix4().makeRotationZ(rz));
  return m;
}

export function triGeo(v) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  return g;
}

// Exact-vertex prisms: any simple 2D polygon, ear-clipped and extruded (no loaders, no ExtrudeGeometry)
export function earClip(pts) {
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const idx = [...Array(n).keys()];
  if (area < 0) idx.reverse();
  const out = [];
  const inTri = (p, a, b, c) => {
    const d1 = (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
    const d2 = (p[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (p[1] - c[1]);
    const d3 = (p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1]);
    return !((d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9) && (d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9));
  };
  let guard = 0;
  while (idx.length > 3 && guard++ < 4000) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
      const A = pts[a], B = pts[b], C = pts[c];
      const cr = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (cr <= 1e-10) continue;
      let hit = false;
      for (const j of idx) { if (j !== a && j !== b && j !== c && inTri(pts[j], A, B, C)) { hit = true; break; } }
      if (hit) continue;
      out.push([a, b, c]); idx.splice(i, 1); clipped = true; break;
    }
    if (!clipped) { for (let i = 1; i < idx.length - 1; i++) out.push([idx[0], idx[i], idx[i + 1]]); return out; }
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}

export function prismGeo(poly, depth, map) {
  const n = poly.length, v = [];
  const P = (i, w) => map(poly[i][0], poly[i][1], w);
  const push = (p) => v.push(p[0], p[1], p[2]);
  for (const [a, b, c] of earClip(poly)) {
    push(P(a, depth)); push(P(b, depth)); push(P(c, depth));
    push(P(c, 0)); push(P(b, 0)); push(P(a, 0));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a0 = P(i, 0), b0 = P(j, 0), a1 = P(i, depth), b1 = P(j, depth);
    push(a0); push(b0); push(b1); push(a0); push(b1); push(a1);
  }
  return triGeo(v);
}

/** poly [[u,v]...] extruded by `depth` along w; map(u,v,w) -> [x,y,z]. */
export function addPrism(parts, poly, depth, hex, map = (u, v, w) => [u, v, w]) {
  parts.push({ g: prismGeo(poly, depth, map), c: hex });
}

/** Side-profile polygon [[z,y]...] extruded across X, centred on xc. */
export function addProfileX(parts, poly, width, xc, hex) {
  addPrism(parts, poly, width, hex, (u, v, w) => [xc - width / 2 + w, v, u]);
}

/** Front-profile polygon [[x,y]...] extruded along Z, centred on zc. */
export function addProfileZ(parts, poly, depth, zc, hex) {
  addPrism(parts, poly, depth, hex, (u, v, w) => [u, v, zc - depth / 2 + w]);
}

/** Plan polygon [[x,z]...] extruded upward from y0. */
export function addProfileY(parts, poly, height, y0, hex) {
  addPrism(parts, poly, height, hex, (u, v, w) => [u, y0 + w, v]);
}

export function arcPts(cx, cy, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}

/** Counter-clockwise rounded rectangle polygon. */
export function rrect(w, h, r, n = 3, cx = 0, cy = 0) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
  const x = w / 2 - r, y = h / 2 - r, H = Math.PI / 2;
  return [
    ...arcPts(cx + x, cy - y, r, -H, 0, n), ...arcPts(cx + x, cy + y, r, 0, H, n),
    ...arcPts(cx - x, cy + y, r, H, 2 * H, n), ...arcPts(cx - x, cy - y, r, 2 * H, 3 * H, n)
  ];
}

/** Stadium (two semicircles + straights), counter-clockwise, 2*(n+1) points. */
export function stadiumPts(Lc, R, n = 8) {
  return [...arcPts(Lc / 2, 0, R, -Math.PI / 2, Math.PI / 2, n), ...arcPts(-Lc / 2, 0, R, Math.PI / 2, 3 * Math.PI / 2, n)];
}

/** Hollow prism between two equal-length rings (outer/inner). */
export function addRingPrism(parts, outer, inner, depth, hex, map = (u, v, w) => [u, v, w]) {
  const n = outer.length, v = [];
  const push = (p) => v.push(p[0], p[1], p[2]);
  const quad = (a, b, c, d) => { push(a); push(b); push(c); push(a); push(c); push(d); };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const o0 = (w) => map(outer[i][0], outer[i][1], w), o1 = (w) => map(outer[j][0], outer[j][1], w);
    const i0 = (w) => map(inner[i][0], inner[i][1], w), i1 = (w) => map(inner[j][0], inner[j][1], w);
    quad(o0(depth), o1(depth), i1(depth), i0(depth));
    quad(i0(0), i1(0), o1(0), o0(0));
    quad(o0(0), o1(0), o1(depth), o0(depth));
    quad(i1(0), i0(0), i0(depth), i1(depth));
  }
  parts.push({ g: triGeo(v), c: hex });
}

/** Convex polygon clipped to an axis-aligned rectangle (Sutherland-Hodgman). */
export function clipRect(poly, x0, x1, y0, y1) {
  const edges = [[p => p[0] - x0, 1], [p => x1 - p[0], 1], [p => p[1] - y0, 1], [p => y1 - p[1], 1]];
  let out = poly;
  for (const [f] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length], fa = f(a), fb = f(b);
      if (fa >= 0) out.push(a);
      if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    if (out.length < 3) return [];
  }
  return out;
}

// Swept tubes: hoses, cables, curved pipes (parallel-transport frames, shared ring vertices)
export function catmull(pts, per = 6) {
  const P = pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y), f(p0.z, p1.z, p2.z, p3.z)]);
    }
  }
  const l = P[P.length - 1]; out.push([l.x, l.y, l.z]);
  return out;
}

export function bezier(p0, p1, p2, p3, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([0, 1, 2].map(k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]));
  }
  return out;
}

export function addSweep(parts, path, r, radial, hex, caps = true) {
  // (from farther off it needs fewer rings)
  if (!fine('medium') && path.length > 5) { const step = fine('low') ? 2 : 3; path = path.filter((_, i) => i % step === 0 || i === path.length - 1); }
  if (!fine('low')) radial = Math.min(radial, 5);
  const N = path.length; if (N < 2) return;
  const P = path.map(p => new THREE.Vector3(p[0], p[1], p[2]));
  const T = P.map((p, i) => P[Math.min(N - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
  const seed = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  let nrm = seed.clone().sub(T[0].clone().multiplyScalar(seed.dot(T[0]))).normalize();
  const rings = [];
  for (let i = 0; i < N; i++) {
    if (i > 0) nrm = nrm.clone().sub(T[i].clone().multiplyScalar(nrm.dot(T[i]))).normalize();
    const bin = new THREE.Vector3().crossVectors(T[i], nrm);
    const ri = typeof r === 'function' ? r(i / (N - 1)) : r;
    const ring = [];
    for (let k = 0; k < radial; k++) {
      const a = k / radial * Math.PI * 2;
      ring.push(P[i].clone().add(nrm.clone().multiplyScalar(Math.cos(a) * ri)).add(bin.clone().multiplyScalar(Math.sin(a) * ri)));
    }
    rings.push(ring);
  }
  const v = [], push = (p) => v.push(p.x, p.y, p.z);
  for (let i = 0; i < N - 1; i++) for (let k = 0; k < radial; k++) {
    const k2 = (k + 1) % radial, a = rings[i][k], b = rings[i][k2], c = rings[i + 1][k2], d = rings[i + 1][k];
    push(a); push(b); push(c); push(a); push(c); push(d);
  }
  if (caps) for (let k = 0; k < radial; k++) {
    const k2 = (k + 1) % radial;
    push(P[0]); push(rings[0][k2]); push(rings[0][k]);
    push(P[N - 1]); push(rings[N - 1][k]); push(rings[N - 1][k2]);
  }
  parts.push({ g: triGeo(v), c: hex, round: radial > 4 });
}

// Fidelity details from the brief: hydraulic rams + hoses, rain-flapper exhausts, hazard chevrons,
// bar grating, tubular handrails, work lamps
/**
 * Hydraulic ram: barrel stays on the parent node, chrome rod rides the child node. Between two nodes (given their own
 * lists) each half hangs on its pin and goes on pointing at the other. `inside`: how much of its length the rod reaches
 * into the barrel as it is built, so that it can come out by as much.
 */
export function addRam(barrel, rod, p1, p2, hexBarrel, hexRod, rb = 0.2, rr = 0.11, inside = 0.36) {
  const a = new THREE.Vector3(p1[0], p1[1], p1[2]), b = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const d = b.clone().sub(a), L = d.length(); if (L < 1e-4) return;
  const u = d.clone().multiplyScalar(1 / L);
  const at = (t) => { const q = a.clone().add(u.clone().multiplyScalar(L * t)); return [q.x, q.y, q.z]; };
  if (barrel.node && rod.node && barrel.node !== rod.node) {
    const A = barrel.node, B = rod.node, name = `ram ${A.name} ${A.kids.length} ${B.name}`;
    const one = makeNode(name, p1, A), other = makeNode(`${name} rod`, p2, B);
    one.mate = other; other.mate = one; barrel = one.solid; rod = other.solid;
  } else inside = 0.12;
  addWire(barrel, p1, at(0.58), hexBarrel, rb, 10);
  addWire(barrel, at(0.5), at(0.56), hexBarrel, rb * 1.25, 10);
  addWire(rod, at(0.58 - inside), p2, hexRod, rr, 8);
  addAxleX(barrel, rb * 1.2, rb * 2.8, 8, p1[0], p1[1], p1[2], hexBarrel);
  addAxleX(rod, rr * 1.7, rr * 4.2, 8, p2[0], p2[1], p2[2], hexRod);
}

/** Neoprene hose through control points, with clamps along it and brass hex-head fittings at both ends. */
export function addHose(parts, pts, r, hexHose, hexClamp, hexFit, every = 0.9) {
  const path = catmull(pts, 5);
  addSweep(parts, path, r, 6, hexHose, false);
  const dir = (i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]; return new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); };
  const fit = (i) => {
    const t = dir(i), p = path[i];
    addWire(parts, [p[0] - t.x * 0.05, p[1] - t.y * 0.05, p[2] - t.z * 0.05], [p[0] + t.x * 0.05, p[1] + t.y * 0.05, p[2] + t.z * 0.05], hexFit, r * 1.55, 6);
  };
  fit(0); fit(path.length - 1);
  let acc = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1], b = path[i]; acc += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (acc >= every) {
      acc = 0; const t = dir(i);
      addWire(parts, [b[0] - t.x * 0.03, b[1] - t.y * 0.03, b[2] - t.z * 0.03], [b[0] + t.x * 0.03, b[1] + t.y * 0.03, b[2] + t.z * 0.03], hexClamp, r * 1.6, 7);
    }
  }
}

/** Vertical diesel stack, top cut at an angle, with a counterweighted cast-iron rain-cap flapper. */
export function addExhaust(parts, x, y, z, h, r, hexPipe, hexFlap, hexHeat) {
  const geo = new THREE.CylinderGeometry(r, r * 1.05, h, 10, 1, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) pos.setXYZ(i, pos.getX(i), pos.getY(i) + pos.getZ(i) * 0.7, pos.getZ(i));
  geo.translate(x, y + h / 2, z);
  parts.push({ g: geo, c: hexPipe });
  addCylinder(parts, r * 1.08, r * 1.08, h * 0.1, 10, x, y + h * 0.16, z, 0, 0, 0, hexHeat);
  const cut = Math.atan(0.7), top = y + h;
  addCylinder(parts, r * 1.18, r * 1.18, r * 0.12, 10, x, top + r * 0.04, z, -cut * 0.35, 0, 0, hexFlap);       // flapper disc, lifted slightly off the cut
  addAxleX(parts, r * 0.16, r * 2.4, 6, x, top + r * 0.8, z + r * 0.95, hexFlap);                                // hinge pin on the high side
  addWire(parts, [x, top + r * 0.8, z + r * 0.95], [x, top + r * 1.55, z + r * 1.5], hexFlap, r * 0.1, 5);       // counterweight arm
  addBlob(parts, r * 0.34, 0, x, top + r * 1.62, z + r * 1.56, hexFlap, 1, 1, 1);                                // counterweight
}

/** Black/yellow safety chevron panel. Local frame: x right, y up, +z out of the face. T places it. */
export function addHazard(parts, w, h, T, hexA, hexB, pitch = 0.32, depth = 0.05) {
  const place = (u, v, wv, z0) => { const p = new THREE.Vector3(u, v, z0 + wv).applyMatrix4(T); return [p.x, p.y, p.z]; }, far = !fine('low');
  addPrism(parts, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], depth, far ? lerpHex(hexA, hexB, 0.45) : hexA, (u, v, wv) => place(u, v, wv, -depth / 2));
  if (far) return;
  const cp = pitch * Math.SQRT2;
  for (const s of [1, -1]) {
    const x0 = s > 0 ? 0 : -w / 2, x1 = s > 0 ? w / 2 : 0;
    const cmin = -h / 2 - (s > 0 ? x1 : -x0) - cp, cmax = h / 2 + (s > 0 ? -x0 : x1) + cp;
    for (let k = Math.floor(cmin / cp); k * cp < cmax; k++) {
      const c0 = k * cp, c1 = c0 + cp / 2;
      const band = [[x0 - 1, s * (x0 - 1) + c0], [x1 + 1, s * (x1 + 1) + c0], [x1 + 1, s * (x1 + 1) + c1], [x0 - 1, s * (x0 - 1) + c1]];
      const poly = clipRect(band, x0, x1, -h / 2, h / 2);
      if (poly.length >= 3) addPrism(parts, poly, 0.012, hexB, (u, v, wv) => place(u, v, wv, depth / 2));
    }
  }
}

/** Open diamond bar-grating deck: dark plate, bearing bars and cross rods. Local: x width, z depth, y up. */
export function addGrating(parts, w, d, T, hexPlate, hexBar, kick = 0, hexKick = hexPlate) {
  const add = (g, c) => { g.applyMatrix4(T); parts.push({ g, c }); };
  add(box(w, 0.04, d, 0, -0.03, 0), hexPlate);
  if (kick > 0) { add(box(0.025, kick, d, -w / 2, kick / 2, 0), hexKick); add(box(0.025, kick, d, w / 2, kick / 2, 0), hexKick); }
  if (!fine('low')) return;
  const nb = Math.max(2, Math.round(w / (fine('medium') ? 0.14 : 0.28)));
  for (let i = 0; i < nb; i++) add(box(0.025, 0.06, d, -w / 2 + (i + 0.5) * w / nb, 0.01, 0), hexBar);
  const nc = Math.max(1, Math.round(d / 0.5));
  if (fine('medium')) for (let i = 0; i < nc; i++) add(box(w, 0.02, 0.025, 0, 0.045, -d / 2 + (i + 0.5) * d / nc), hexBar);
}

/** An open-grid deck of a dark plate with bearing bars `pitch` apart, and kick plates of the height `kick`: what makes one (its width and depth, and its middle). */
export const openDeck = (C, pitch = 0.45, thick = 0.05) => (parts, w, d, x, y, z, kick = 0) => {
  addBox(parts, w, thick, d, x, y - thick * 0.6, z, C.dark);
  if (kick) for (const s of [-1, 1]) addBox(parts, 0.025, kick, d, x + s * w / 2, y + kick / 2, z, C.hazard);
  if (!fine('low')) return;
  const nb = Math.max(2, Math.round(w / (fine('medium') ? pitch : pitch * 1.6)));
  for (let i = 0; i < nb; i++) addBox(parts, thick * 0.6, thick, d, x - w / 2 + (i + 0.5) * w / nb, y, z, C.steel);
};

/** the colour of lettering that can be read on the body's paint */
export const inkOn = (C) => { const { r, g, b } = new THREE.Color(C.body); return 0.3 * r + 0.59 * g + 0.11 * b > 0.6 ? C.dark : C.white; };

/** Tubular handrail along a polyline at deck level: posts, top + mid rails, optional kick plate. */
export function addRail(parts, pts, hex, o = {}) {
  const H = o.h ?? 1.05, r = o.r ?? 0.035, near = fine('low'), gap = (o.gap ?? 1.4) * (near ? 1 : 2.5), kick = near ? o.kick ?? 0.1 : 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.ceil(L / gap));
    for (let k = 0; k <= n; k++) {
      if (k === 0 && i > 0) continue;
      const t = k / n; addWire(parts, [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + H, lerp(a[2], b[2], t)], hex, r, 6);
    }
    addWire(parts, [a[0], a[1] + H, a[2]], [b[0], b[1] + H, b[2]], hex, r, 6);
    if (near) addWire(parts, [a[0], a[1] + H * 0.52, a[2]], [b[0], b[1] + H * 0.52, b[2]], hex, r * 0.8, 5);
    if (kick > 0) addBeam(parts, [a[0], a[1] + kick / 2, a[2]], [b[0], b[1] + kick / 2, b[2]], 0.02, kick, hex);
  }
}

/** Work lamp: housing in the solid list, lens in the glass list (emissive zone `light` at night). */
export function addLamp(solid, glass, x, y, z, w, h, d, yaw, bodyHex, lensHex, pitch = 0) {
  const T = xf(x, y, z, yaw, pitch);
  const a = box(w, h, d, 0, 0, 0).applyMatrix4(T); solid.push({ g: a, c: bodyHex });
  const l = box(w * 0.86, h * 0.8, 0.03, 0, 0, d / 2 + 0.012).applyMatrix4(T); glass.push({ g: l, c: lensHex });
}

/** Exact-vertex thickened quad panel (shared corners => watertight seams). Thickness runs away from `ref` (or toward it when inward). */
export function addPanel(parts, a, b, c, d, hex, t = 0.06, ref = null, inward = false) {
  const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]);
  const Cc = new THREE.Vector3(c[0], c[1], c[2]), D = new THREE.Vector3(d[0], d[1], d[2]);
  const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(D, A)).normalize();
  if (ref) {
    const ctr = A.clone().add(B).add(Cc).add(D).multiplyScalar(0.25);
    if (n.dot(ctr.sub(new THREE.Vector3(ref[0], ref[1], ref[2]))) < 0) n.multiplyScalar(-1);
    if (inward) n.multiplyScalar(-1);
  }
  n.multiplyScalar(t);
  const A2 = A.clone().add(n), B2 = B.clone().add(n), C2 = Cc.clone().add(n), D2 = D.clone().add(n);
  const v = [], tri = (p, q, r) => v.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
  tri(A, B, Cc); tri(A, Cc, D);
  tri(D2, C2, B2); tri(D2, B2, A2);
  tri(A, A2, B2); tri(A, B2, B); tri(B, B2, C2); tri(B, C2, Cc);
  tri(Cc, C2, D2); tri(Cc, D2, D); tri(D, D2, A2); tri(D, A2, A);
  parts.push({ g: triGeo(v), c: hex });
}

/** Tapered cone / tooth from a base point along a direction (teeth, spigots, spikes). */
export function addCone(parts, base, dir, len, r, hex, segs = 4) {
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  const geo = new THREE.CylinderGeometry(0, r, len, segs);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  const mid = new THREE.Vector3(base[0], base[1], base[2]).add(d.clone().multiplyScalar(len / 2));
  geo.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  parts.push({ g: geo, c: hex });
}

// Processing-plant kit: lofted surfaces, scoured wear liners, corrugated cladding, louvres, ribbed concrete,
// graded 35-degree stockpiles, stairs, caged ladders, dust-suppression cannons and mist plumes
/** Surface through rings [[x,y,z]...] (equal length). closed joins the last point of each ring to its first. */
export function addLoft(parts, rings, hex, closed = true) {
  const v = [], push = (p) => v.push(p[0], p[1], p[2]);
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1], n = a.length, m = closed ? n : n - 1;
    for (let k = 0; k < m; k++) {
      const k2 = (k + 1) % n;
      push(a[k]); push(a[k2]); push(b[k2]); push(a[k]); push(b[k2]); push(b[k]);
    }
  }
  if (v.length) parts.push({ g: triGeo(v), c: hex });
}

/** Deep parallel scour gouges on a lofted wear liner: thin streaks running ring-to-ring, lifted toward `ref`. */
export function addGouges(parts, rings, n, hex, seed = 1, ref = [0, 0, 0], lift = 0.03, r = 0.022) {
  const rnd = mulberry32(seed), K = rings[0].length, R = rings.length - 1;
  for (let s = 0; s < n; s++) {
    const k = Math.floor(rnd() * K), i0 = Math.floor(rnd() * R * 0.6), i1 = Math.min(R, i0 + 1 + Math.floor(rnd() * Math.max(1, R * 0.7)));
    const a = new THREE.Vector3(...rings[i0][k]), b = new THREE.Vector3(...rings[i1][k]), c = new THREE.Vector3(...rings[i0][(k + 1) % K]);
    const nrm = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (nrm.dot(new THREE.Vector3(...ref).sub(a)) < 0) nrm.multiplyScalar(-1);
    const off = nrm.multiplyScalar(lift);
    addWire(parts, arr3(a.clone().add(off)), arr3(b.clone().add(off)), hex, r, 4);
  }
}

/** Corrugated sheet (vertical ribs). Local frame: x width, y height, ribs bulge along +/-z. T places it. */
export function addCorrugated(parts, w, h, T, hex, pitch = 0.2, amp = 0.03) {
  const n = Math.max(2, Math.round(w / pitch)) * 2, v = [];
  const P = (x, y, z) => { const q = new THREE.Vector3(x, y, z).applyMatrix4(T); v.push(q.x, q.y, q.z); };
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + w * i / n, x1 = -w / 2 + w * (i + 1) / n, z0 = (i % 2 ? amp : -amp), z1 = (i % 2 ? -amp : amp);
    P(x0, -h / 2, z0); P(x1, -h / 2, z1); P(x1, h / 2, z1); P(x0, -h / 2, z0); P(x1, h / 2, z1); P(x0, h / 2, z0);
  }
  parts.push({ g: triGeo(v), c: hex });
}

/** Louvre band: tilted slats (outward-down), backed by a frame. Local: x width, y height, +z outward. */
export function addLouvers(parts, w, h, T, hex, pitch = 0.22, depth = 0.1, hexFrame = hex) {
  const n = Math.max(1, Math.floor(h / pitch)), v = [];
  const P = (x, y, z) => { const q = new THREE.Vector3(x, y, z).applyMatrix4(T); v.push(q.x, q.y, q.z); };
  for (let k = 0; k < n; k++) {
    const y0 = -h / 2 + k * pitch + (h - n * pitch) / 2, y1 = y0 + pitch * 0.9;
    P(-w / 2, y0, depth); P(w / 2, y0, depth); P(w / 2, y1, 0); P(-w / 2, y0, depth); P(w / 2, y1, 0); P(-w / 2, y1, 0);
  }
  parts.push({ g: triGeo(v), c: hex });
  for (const sy of [-1, 1]) { const g = box(w, 0.06, 0.08, 0, sy * (h / 2), 0.02); g.applyMatrix4(T); parts.push({ g, c: hexFrame }); }
  for (const sx of [-1, 1]) { const g = box(0.06, h, 0.08, sx * (w / 2), 0, 0.02); g.applyMatrix4(T); parts.push({ g, c: hexFrame }); }
}

/** Slip-formed ribbed concrete (or any ribbed) cylinder: vertical trapezoid ribs, extruded upward from y0. */
export function addRibbed(parts, cx, y0, cz, R, h, n, depth, hex, phase = 0) {
  const poly = [], d = Math.PI * 2 / n;
  for (let i = 0; i < n; i++) {
    const a = phase + i * d;
    poly.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R], [cx + Math.cos(a + d * 0.12) * (R + depth), cz + Math.sin(a + d * 0.12) * (R + depth)],
      [cx + Math.cos(a + d * 0.5) * (R + depth), cz + Math.sin(a + d * 0.5) * (R + depth)], [cx + Math.cos(a + d * 0.62) * R, cz + Math.sin(a + d * 0.62) * R]);
  }
  addProfileY(parts, poly, h, y0, hex);
}

/** Conical stockpile at the natural 35-degree angle of repose: coarse ballast skirt, gravel flanks, fine sand crown. */
export function addPile(parts, cx, y0, cz, R, hexBase, hexMid, hexTop, seed = 1, n = 14) {
  const rnd = mulberry32(seed), Hh = R * Math.tan(35 * Math.PI / 180), fr = [1.12, 1.0, 0.7, 0.42, 0.18, 0.0], jit = [];
  for (let k = 0; k < n; k++) jit.push(1 + (rnd() - 0.5) * 0.12);
  const rings = fr.map((f, i) => {
    const y = i === 0 ? 0 : Hh * (1 - Math.min(1, f) ) * (1 + (i < fr.length - 1 ? (rnd() - 0.5) * 0.06 : 0));
    return Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2, rr = f * R * (f > 0 ? jit[k] : 1); return [cx + Math.cos(a) * rr, y0 + (i === 0 ? 0 : y), cz + Math.sin(a) * rr]; });
  });
  addLoft(parts, [rings[0], rings[1]], hexBase);
  addLoft(parts, [rings[1], rings[2]], hexBase);
  addLoft(parts, [rings[2], rings[3]], hexMid);
  addLoft(parts, [rings[3], rings[4]], hexTop);
  addLoft(parts, [rings[4], rings[5]], hexTop);
  for (let i = 0; i < Math.max(3, Math.round(R * 1.6)); i++) {                  // 4-inch ballast stones rolled out to the toe
    const a = rnd() * Math.PI * 2, rr = R * (0.85 + rnd() * 0.3), s = 0.05 + rnd() * 0.07;
    addBlob(parts, s, 0, cx + Math.cos(a) * rr, y0 + s * 0.6, cz + Math.sin(a) * rr, hexBase, 1.1, 0.7, 1);
  }
}

/** Stair flight from a (bottom) to b (top): checker treads, two stringers, yellow rails. */
export function addStair(parts, a, b, w, hexStr, hexTread, hexRail) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), rise = B.y - A.y, n = Math.max(2, Math.ceil(rise / 0.21));
  const dir = new THREE.Vector3(B.x - A.x, 0, B.z - A.z), run = dir.length(); dir.multiplyScalar(1 / run);
  const side = new THREE.Vector3(dir.z, 0, -dir.x);
  for (const s of [-1, 1]) {
    const o = side.clone().multiplyScalar(s * w / 2);
    addBeam(parts, arr3(A.clone().add(o)), arr3(B.clone().add(o)), 0.05, 0.24, hexStr);
  }
  for (let k = 1; k <= n; k++) {
    const f = k / n, p = A.clone().lerp(B, f).sub(dir.clone().multiplyScalar(run / n * 0.5));
    const g = new THREE.BoxGeometry(w - 0.06, 0.04, run / n * 0.95);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(side, new THREE.Vector3(0, 1, 0), dir));
    g.translate(p.x, p.y, p.z); parts.push({ g, c: hexTread });
  }
  for (const s of [-1, 1]) {
    const o = side.clone().multiplyScalar(s * (w / 2 + 0.02));
    addRail(parts, [arr3(A.clone().add(o)), arr3(B.clone().add(o))], hexRail, { kick: 0, h: 0.95, gap: 1.2 });
  }
}

/** Safety ladder with a hooped cage from y0 up to y1 at (x, z); face looks toward +dirZ (hoops open to the back). */
export function addCageLadder(parts, x, z, y0, y1, hexRail, hexCage, face = 1) {
  for (const s of [-1, 1]) addWire(parts, [x + s * 0.2, y0, z], [x + s * 0.2, y1, z], hexRail, 0.025, 5);
  for (let y = y0 + 0.3; y < y1; y += 0.3) addWire(parts, [x - 0.2, y, z], [x + 0.2, y, z], hexRail, 0.016, 4);
  for (let y = y0 + 2.2; y < y1 - 0.1; y += 0.8) {
    const path = [];
    for (let i = 0; i <= 8; i++) { const t = (-135 + i * 270 / 8) * Math.PI / 180; path.push([x + Math.sin(t) * 0.45, y, z + face * (0.3 + Math.cos(t) * 0.45)]); }
    addSweep(parts, path, 0.018, 4, hexCage, false);
  }
  for (const yy of [y0 + 2.4, (y0 + y1) / 2 + 1.0]) addWire(parts, [x, yy, z + face * 0.75], [x, yy, z], hexCage, 0.018, 4);
}

/** Heavy misting turbine blower on a yellow mobile skid (fan barrel + brass nozzle ring) with a translucent mist plume. */
export function addDustCannon(S, G, o) {
  const T = xf(o.x, o.y, o.z, o.yaw || 0);
  const add = (g, c) => { g.applyMatrix4(T); S.push({ g, c }); };
  for (const sx of [-1, 1]) add(box(0.16, 0.2, 2.7, sx * 0.7, 0.1, 0), o.skid);
  add(box(1.7, 0.1, 2.5, 0, 0.27, 0), o.skid);
  add(box(0.5, 0.5, 0.7, 0, 0.57, -0.2), o.dark);
  for (const sx of [-1, 1]) add(box(0.06, 0.34, 0.06, sx * 0.55, 0.6, 0.5), o.dark);
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6).rotateX(Math.PI / 2).translate(0, 0.35, 1.5), o.dark);   // drawbar
  const M = T.clone().multiply(xf(0, 1.15, 0.1)).multiply(xf(0, 0, 0, 0, -(o.pitch || 0)));
  const bar = (g, c) => { g.applyMatrix4(M); S.push({ g, c }); };
  bar(new THREE.CylinderGeometry(0.5, 0.5, 1.3, 14).rotateX(Math.PI / 2).translate(0, 0, 0.1), o.body);
  bar(new THREE.CylinderGeometry(0.72, 0.5, 0.3, 14).rotateX(Math.PI / 2).translate(0, 0, 0.9), o.body);
  bar(new THREE.CylinderGeometry(0.42, 0.42, 0.55, 12).rotateX(Math.PI / 2).translate(0, 0, -0.8), o.dark);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, g = box(0.05, 0.4, 0.04, 0, 0.22, 0.62); g.applyMatrix4(xf(0, 0, 0, 0, 0, a)); bar(g, o.steel); }   // fan blades
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * Math.PI * 2, g = new THREE.CylinderGeometry(0.0, 0.035, 0.12, 5).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.66, Math.sin(a) * 0.66, 1.08);
    bar(g, o.brass);
  }
  const mist = new THREE.CylinderGeometry(o.mistR || 1.6, 0.1, o.mistLen || 5, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.1 + (o.mistLen || 5) / 2);
  mist.applyMatrix4(M); G.push({ g: mist, c: o.mist });
}

// Heavy loader tyre on an X axle: lathe carcass, chevron tread lugs, dished rim, hub cap and lug nuts
export function addWheel(parts, o) {
  const { x, y, z, R, W, tyre, rim, hub } = o, side = o.side ?? 1, n = fine('low') ? o.lugs ?? 18 : 0, rr = o.rimR ?? R * 0.5, lug = o.lug ?? tyre, sg = o.segs ?? 20;
  addLathe(parts, [[rr, -W * 0.42], [R * 0.82, -W * 0.5], [R * 0.94, -W * 0.45], [R * 0.985, -W * 0.3], [R * 0.985, W * 0.3], [R * 0.94, W * 0.45], [R * 0.82, W * 0.5], [rr, W * 0.42]], sg, x, y, z, 0, 0, Math.PI / 2, tyre);
  const arc = 2 * Math.PI * R / (n || 1);
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2;
    for (const s of [-1, 1]) {
      const g = box(W * 0.3, R * 0.07, arc * 0.5, 0, 0, 0);
      g.rotateY(s * 0.5); g.translate(s * W * 0.17, R * 0.99, 0); g.applyMatrix4(xf(x, y, z, 0, a));
      parts.push({ g, c: lug });
    }
  }
  addAxleX(parts, rr * 1.04, W * 0.62, sg, x, y, z, rim);
  if (n) addAxleX(parts, rr * 0.86, W * 0.12, Math.max(8, sg - 4), x + side * W * 0.36, y, z, rim);
  addAxleX(parts, rr * 0.34, W * 0.3, 12, x + side * W * 0.46, y, z, hub);
  if (o.nuts !== false && fine('medium')) for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; addAxleX(parts, rr * 0.07, W * 0.1, 6, x + side * W * 0.5, y + Math.cos(a) * rr * 0.6, z + Math.sin(a) * rr * 0.6, hub); }
}

// Timber: tapered knobbly trunks with a cut end face and growth-ring heart, spruce crowns, lattice masts, wire rope
export const arr3 = (v) => [v.x, v.y, v.z];

/** Tapered log from p0 to p1. bark = skin colour, wood = end-grain colour (use wood for both for a debarked log). */
export function addLog(parts, o) {
  const a = new THREE.Vector3(o.p0[0], o.p0[1], o.p0[2]), b = new THREE.Vector3(o.p1[0], o.p1[1], o.p1[2]);
  const L = a.distanceTo(b), d = b.clone().sub(a).multiplyScalar(1 / L);
  const r0 = o.r0, r1 = o.r1 ?? o.r0, rnd = mulberry32(o.seed ?? 1), N = Math.max(2, Math.round(L / 1.1));
  const jit = []; for (let i = 0; i <= N; i++) jit.push(1 + (rnd() - 0.5) * (o.rough ?? 0.1));
  const path = []; for (let i = 0; i <= N; i++) path.push(arr3(a.clone().lerp(b, i / N)));
  addSweep(parts, path, (t) => lerp(r0, r1, t) * jit[Math.round(t * N)], o.sides ?? 9, o.bark, false);
  const heart = lerpHex(o.wood, o.bark, 0.35);
  for (const [p, s, r] of [[a, -1, r0], [b, 1, r1]]) {
    if (s < 0 && o.capA === false) continue;
    if (s > 0 && o.capB === false) continue;
    const out = d.clone().multiplyScalar(s);
    addWire(parts, arr3(p.clone().add(out.clone().multiplyScalar(-0.02))), arr3(p.clone().add(out.clone().multiplyScalar(0.03))), o.wood, r * 0.96, o.sides ?? 9);
    addWire(parts, arr3(p.clone().add(out.clone().multiplyScalar(0.028))), arr3(p.clone().add(out.clone().multiplyScalar(0.04))), heart, r * 0.55, o.sides ?? 9);
  }
  const nst = o.stubs ?? 0;
  if (nst) {
    const ref = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(ref, d).normalize(), upv = new THREE.Vector3().crossVectors(d, right).normalize();
    for (let i = 0; i < nst; i++) {
      const t = 0.1 + rnd() * 0.8, ang = rnd() * Math.PI * 2;
      const dir = right.clone().multiplyScalar(Math.cos(ang)).add(upv.clone().multiplyScalar(Math.sin(ang)));
      const base = a.clone().lerp(b, t).add(dir.clone().multiplyScalar(lerp(r0, r1, t) * 0.9));
      addCone(parts, arr3(base), arr3(dir), 0.12 + rnd() * 0.2, 0.045, o.bark, 5);
    }
  }
}

/** Tiered spruce crown (lathe zigzag) standing on y with total height h and base radius r. */
export function addCrown(parts, x, y, z, h, r, hex, tiers = 4, segs = 8) {
  const pts = [[0, y]];
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers, rr = r * (1 - f * 0.78), yb = y + f * h * 0.82, yt = yb + h / tiers * 1.25;
    pts.push([rr, yb], [rr * 0.3, yt]);
  }
  pts.push([0, y + h]);
  addLathe(parts, pts, segs, x, 0, z, 0, 0, 0, hex);
}

/** Four-chord lattice tower/mast between a and b: chords, ring braces and alternating face diagonals. */
export function addLattice(parts, a, b, w0, w1, panels, hex, r = 0.05, up = [0, 1, 0]) {
  const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]);
  const f = B.clone().sub(A), L = f.length(); f.multiplyScalar(1 / L);
  let u = new THREE.Vector3(up[0], up[1], up[2]); if (Math.abs(u.dot(f)) > 0.98) u = new THREE.Vector3(1, 0, 0);
  const right = new THREE.Vector3().crossVectors(u, f).normalize(), upv = new THREE.Vector3().crossVectors(f, right).normalize();
  const corner = (t, i) => {
    const w = lerp(w0, w1, t), sx = (i === 1 || i === 2) ? 1 : -1, sy = i >= 2 ? 1 : -1;
    return arr3(A.clone().lerp(B, t).add(right.clone().multiplyScalar(sx * w)).add(upv.clone().multiplyScalar(sy * w)));
  };
  for (let i = 0; i < 4; i++) addWire(parts, corner(0, i), corner(1, i), hex, r * 1.4, 5);
  for (let p = 0; p <= panels; p++) {
    const t = p / panels;
    for (let i = 0; i < 4; i++) addWire(parts, corner(t, i), corner(t, (i + 1) % 4), hex, r * 0.8, 4);
  }
  for (let p = 0; p < panels; p++) {
    const t0 = p / panels, t1 = (p + 1) / panels;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      if ((p + i) % 2 === 0) addWire(parts, corner(t0, i), corner(t1, j), hex, r * 0.7, 4);
      else addWire(parts, corner(t0, j), corner(t1, i), hex, r * 0.7, 4);
    }
  }
}

/** Wire rope from a to b with a parabolic sag (metres, downward). */
export function addRope(parts, a, b, sag, r, hex, n = 14) {
  const path = [];
  for (let i = 0; i <= n; i++) { const t = i / n; path.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 4 * sag * t * (1 - t), lerp(a[2], b[2], t)]); }
  addSweep(parts, path, r, 5, hex, true);
}

// Hollow operator cab: floor, pillars, lower wall panels, glazed upper walls, roof, optional FOPS/ROPS grilles,
// seat, console and joysticks. The doorway is a real opening in the rear (-z) wall. Returns the doorway centre.
export function addCab(S, G, o) {
  const { cx, cz, fy, hex } = o;
  const w = o.w ?? 2.0, d = o.d ?? 2.4, h = o.h ?? 2.3, ry = fy + h;
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  const sill = 0.72, gx = o.doorX ?? cx;
  addBox(S, w + 0.2, 0.14, d + 0.2, cx, fy, cz, hex.frame);                                   // floor
  addProfileY(S, rrect(w + 0.4, d + 0.4, 0.3, 3, cx, cz), 0.18, ry - 0.1, hex.body);         // roof with overhang
  addBox(S, w, sill, 0.08, cx, fy + 0.07 + sill / 2, z1 - 0.04, hex.body);                    // front lower wall
  addBox(S, 0.08, sill, d, x1 - 0.04, fy + 0.07 + sill / 2, cz, hex.body);
  addBox(S, 0.08, sill, d, x0 + 0.04, fy + 0.07 + sill / 2, cz, hex.body);
  const dw = 0.7, a0 = x0, a1 = gx - dw / 2, b0 = gx + dw / 2, b1 = x1;                     // rear wall leaves the doorway
  if (a1 > a0) addBox(S, a1 - a0, sill, 0.08, (a0 + a1) / 2, fy + 0.07 + sill / 2, z0 + 0.04, hex.body);
  if (b1 > b0) addBox(S, b1 - b0, sill, 0.08, (b0 + b1) / 2, fy + 0.07 + sill / 2, z0 + 0.04, hex.body);
  addBox(S, dw, 0.14, 0.08, gx, ry - 0.17, z0 + 0.04, hex.body);                              // door header
  for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [gx - dw / 2, z0], [gx + dw / 2, z0]]) addBox(S, 0.1, h, 0.1, px, fy + h / 2, pz, hex.body);
  const gy = fy + 0.07 + sill + (h - sill - 0.2) / 2, gh = h - sill - 0.2;
  G.push({ g: box(w - 0.2, gh, 0.03, cx, gy, z1 + 0.0), c: hex.glass });
  G.push({ g: box(0.03, gh, d - 0.2, x1, gy, cz), c: hex.glass });
  G.push({ g: box(0.03, gh, d - 0.2, x0, gy, cz), c: hex.glass });
  if (a1 - a0 > 0.2) G.push({ g: box(a1 - a0 - 0.1, gh, 0.03, (a0 + a1) / 2, gy, z0), c: hex.glass });
  if (b1 - b0 > 0.2) G.push({ g: box(b1 - b0 - 0.1, gh, 0.03, (b0 + b1) / 2, gy, z0), c: hex.glass });
  addBox(S, 0.07, gh, 0.07, cx, gy, z1 + 0.02, hex.body);
  if (o.grille) {                                                                              // thick steel FOPS/ROPS window grilles
    const bars = (ax0, az0, ax1, az1, n) => {
      for (let i = 0; i <= n; i++) { const f = i / n; addWire(S, [lerp(ax0, ax1, f), fy + sill + 0.1, lerp(az0, az1, f)], [lerp(ax0, ax1, f), ry - 0.1, lerp(az0, az1, f)], hex.frame, 0.03, 5); }
      for (const f of [0, 0.5, 1]) addWire(S, [ax0, lerp(fy + sill + 0.1, ry - 0.1, f), az0], [ax1, lerp(fy + sill + 0.1, ry - 0.1, f), az1], hex.frame, 0.04, 5);
    };
    bars(x0 + 0.05, z1 + 0.08, x1 - 0.05, z1 + 0.08, Math.round(w / 0.17));
    bars(x1 + 0.08, z0 + 0.1, x1 + 0.08, z1 - 0.1, Math.round(d / 0.17));
    bars(x0 - 0.08, z0 + 0.1, x0 - 0.08, z1 - 0.1, Math.round(d / 0.17));
  }
  const sx = cx + (o.seatShift ?? 0.1);                                                        // interior
  addBox(S, 0.6, 0.18, 0.6, sx, fy + 0.45, cz - 0.1, hex.dark); addBox(S, 0.6, 0.75, 0.12, sx, fy + 0.88, cz - 0.4, hex.dark);
  addCylinder(S, 0.1, 0.12, 0.3, 8, sx, fy + 0.25, cz - 0.1, 0, 0, 0, hex.frame);
  addBox(S, w * 0.8, 0.5, 0.35, cx, fy + 0.6, z1 - 0.35, hex.frame);
  for (const k of [-1, 1]) { addBox(S, 0.22, 0.4, 0.7, sx + k * 0.5, fy + 0.6, cz + 0.2, hex.frame); addCylinder(S, 0.02, 0.025, 0.28, 5, sx + k * 0.5, fy + 0.95, cz + 0.15, 0, 0, 0, hex.rubber); }
  addBox(S, 0.3, 0.05, 0.3, cx, ry - 0.2, cz, hex.light);                                      // dome light
  return [gx, fy, z0];
}

// Tracked undercarriage side: stadium belt ring, grouser cleats, roller frame, idler + toothed sprocket, mud
// Ground contact is y = 0; wheel centres are at y = R, z = +-Lc/2; the track spans x in [x - w/2, x + w/2].
export function addCrawlerTrack(parts, o) {
  const { x, w, Lc, R } = o;
  const thick = o.thick ?? R * 0.2, pitch = o.pitch ?? 0.5;
  const cH = thick * 0.55, cT = pitch * 0.28, Rb = R - cH, Rin = Rb - thick;
  const rnd = mulberry32(o.seed ?? 7);
  const mud = clamp(o.mud ?? 0, 0, 1);
  const shoeHex = lerpHex(o.shoe, o.mudHex ?? o.shoe, mud * 0.55);
  const map = (u, v, wv) => [x - w / 2 + wv, R + v, u];

  // belt: one swept ring (shared outer/inner vertices)
  addRingPrism(parts, stadiumPts(Lc, Rb, 9), stadiumPts(Lc, Rin, 9), w, shoeHex, map);

  // grouser cleats, oriented radially all the way round the stadium
  const P = 2 * Lc + 2 * Math.PI * Rb, N = Math.max(8, Math.round(P / pitch)), rc = Rb + cH / 2;
  if (fine('low')) for (let i = 0; i < N; i++) {
    let s = (i + 0.5) / N * P, py, pz, phi;
    if (s < Lc) { pz = -Lc / 2 + s; py = -rc; phi = -Math.PI / 2; }
    else if ((s -= Lc) < Math.PI * Rb) { phi = -Math.PI / 2 + s / Rb; pz = Lc / 2 + Math.cos(phi) * rc; py = Math.sin(phi) * rc; }
    else if ((s -= Math.PI * Rb) < Lc) { pz = Lc / 2 - s; py = rc; phi = Math.PI / 2; }
    else { s -= Lc; phi = Math.PI / 2 + s / Rb; pz = -Lc / 2 + Math.cos(phi) * rc; py = Math.sin(phi) * rc; }
    parts.push({ g: new THREE.BoxGeometry(w * 0.98, cH, cT).rotateX(Math.PI / 2 - phi).translate(x, R + py, pz), c: o.cleat });
  }

  // roller frame (central box beam), track rollers riding the belt, carrier rollers under the top run
  const fw = w * 0.34;
  addProfileX(parts, rrect(Lc + R * 0.9, R * 0.9, R * 0.22, 3, 0, R * 1.2), fw, x, o.frame);
  const nRoll = Math.max(3, Math.round(Lc / (R * 1.05))), rr = R * 0.32, yBot = R - Rin + rr;
  for (let i = 0; i < nRoll; i++) {
    const z = -Lc / 2 + R * 0.3 + (Lc - R * 0.6) * i / (nRoll - 1);
    for (const sx of [-1, 1]) addAxleX(parts, rr, w * 0.12, 10, x + sx * w * 0.26, yBot, z, o.roller);
    addAxleX(parts, rr * 0.5, fw * 1.1, 8, x, yBot, z, o.hub);
  }
  for (let i = 0; i < 3; i++) {
    const z = -Lc * 0.28 + Lc * 0.28 * i, cr = R * 0.2;
    for (const sx of [-1, 1]) addAxleX(parts, cr, w * 0.1, 8, x + sx * w * 0.26, R + Rin - cr * 0.95, z, o.roller);
  }
  // idler (front, +z) and toothed sprocket (rear, -z)
  const wr = Rin - 0.03;
  for (const [zc, sprocket] of [[Lc / 2, false], [-Lc / 2, true]]) {
    addAxleX(parts, wr, w * 0.8, 18, x, R, zc, o.roller);
    for (const sx of [-1, 1]) addAxleX(parts, wr * 1.04, w * 0.07, 18, x + sx * w * 0.36, R, zc, o.hub);
    addAxleX(parts, wr * 0.42, w * 1.04, 12, x, R, zc, o.hub);
    if (sprocket) for (let k = 0; k < 14; k++) {
      const a = k / 14 * Math.PI * 2, rt = wr + thick * 0.2;
      parts.push({ g: new THREE.BoxGeometry(w * 0.2, thick * 0.9, thick * 0.9).rotateX(-a).translate(x, R + Math.sin(a) * rt, zc + Math.cos(a) * rt), c: o.hub });
    }
    for (let k = 0; k < 6; k++) {   // hub bolt heads on the outer face
      const a = k / 6 * Math.PI * 2;
      addAxleX(parts, R * 0.05, R * 0.08, 5, x + Math.sign(o.side || 1) * w * 0.5, R + Math.sin(a) * wr * 0.3, zc + Math.cos(a) * wr * 0.3, o.dark ?? o.hub);
    }
  }
  // final-drive housing on the outer face of the sprocket
  addAxleX(parts, wr * 0.5, w * 0.16, 12, x + Math.sign(o.side || 1) * (w / 2 + w * 0.05), R, -Lc / 2, o.frame);

  // dry quarry mud caked on the belt and cleats
  const nMud = Math.round(mud * 70);
  for (let i = 0; i < nMud; i++) {
    const onBottom = rnd() < 0.7, zz = lerp(-Lc / 2, Lc / 2, rnd());
    const yy = onBottom ? R * 0.08 + rnd() * R * 0.3 : 2 * R - cH * 0.5;
    addBlob(parts, R * (0.06 + rnd() * 0.12) * (0.6 + mud), 0, x + (rnd() - 0.5) * w * 0.9, yy, zz, o.mudHex ?? 0x7a5a3a, 1.3, 0.7, 1.2);
  }
}

export const flush = (list, node, T) => { for (const q of list) { q.g.applyMatrix4(T); node.solid.push(q); } };

export const flushG = (list, node, T) => { for (const q of list) { q.g.applyMatrix4(T); node.glass.push(q); } };

// Site safety and ground-facility furniture (requires the text region): hazard bollards, green-and-white MUSTER POINT sign,
// yellow fibreglass eyewash/shower enclosure, red foam-suppression station, W-beam crash rail, round speed-limit sign.
// T (Matrix4 or null) places each item; local +z faces outward and y = 0 is the ground.
const put = (parts, g, T, c) => { if (T) g.applyMatrix4(T); parts.push({ g, c }); };

const pt = (T, x, y, z) => { if (!T) return [x, y, z]; const q = new THREE.Vector3(x, y, z).applyMatrix4(T); return [q.x, q.y, q.z]; };

const tm = (T, x, y, z) => (T ? T.clone() : new THREE.Matrix4()).multiply(new THREE.Matrix4().makeTranslation(x, y, z));

/** Concrete-filled steel bollard: yellow pipe with three black bands and a dark cap. */
export function addBollard(parts, x, z, h, hexPipe, hexBand, hexCap) {
  addCylinder(parts, 0.1, 0.1, h, 10, x, h / 2, z, 0, 0, 0, hexPipe);
  for (let k = 0; k < 3; k++) addCylinder(parts, 0.104, 0.104, 0.09, 10, x, h * 0.9 - k * 0.19, z, 0, 0, 0, hexBand);
  addCylinder(parts, 0.1, 0.1, 0.03, 10, x, h + 0.015, z, 0, 0, 0, hexCap);
}

/** Green-and-white MUSTER POINT sign on two posts (board 1.7 x 1.1 m, assembly figures under the lettering). */
export function addMusterSign(parts, T, hexPost, hexGreen, hexWhite) {
  for (const sx of [-1, 1]) put(parts, new THREE.CylinderGeometry(0.035, 0.035, 2.7, 6).translate(sx * 0.72, 1.35, 0), T, hexPost);
  put(parts, box(1.7, 1.1, 0.05, 0, 2.0, 0), T, hexGreen);
  for (const sy of [-1, 1]) put(parts, box(1.6, 0.035, 0.012, 0, 2.0 + sy * 0.5, 0.03), T, hexWhite);
  for (const sx of [-1, 1]) put(parts, box(0.035, 1.0, 0.012, sx * 0.8, 2.0, 0.03), T, hexWhite);
  const face = tm(T, 0, 0, 0.032);
  addText(parts, 'MUSTER', 0.25, 0, 2.2, hexWhite, 0.016, face, 0.04);
  addText(parts, 'POINT', 0.25, 0, 1.9, hexWhite, 0.016, face, 0.04);
  for (let k = -1; k <= 1; k++) {
    put(parts, new THREE.CylinderGeometry(0.035, 0.045, 0.17, 6).translate(k * 0.3, 1.64, 0.035), T, hexWhite);
    put(parts, new THREE.IcosahedronGeometry(0.045, 0).translate(k * 0.3, 1.78, 0.035), T, hexWhite);
  }
}

/** Yellow fibreglass emergency eyewash / shower enclosure, open at the front (+z). */
export function addEyewash(parts, T, hexBody, hexTrim, hexSteel, hexGreen, hexWhite) {
  put(parts, box(1.3, 0.1, 1.3, 0, 0.05, 0), T, hexTrim);
  put(parts, box(1.2, 2.3, 0.06, 0, 1.25, -0.57), T, hexBody);
  for (const sx of [-1, 1]) put(parts, box(0.06, 2.3, 1.2, sx * 0.57, 1.25, 0), T, hexBody);
  put(parts, box(1.3, 0.1, 1.3, 0, 2.45, 0), T, hexTrim);
  put(parts, box(0.8, 0.3, 0.03, 0, 2.62, 0.5), T, hexGreen);
  addText(parts, 'EYEWASH', 0.12, 0, 2.57, hexWhite, 0.015, tm(T, 0, 0, 0.52), 0.024);
  addWire(parts, pt(T, 0, 2.4, 0.05), pt(T, 0, 2.15, 0.05), hexSteel, 0.03, 6);                         // shower riser
  put(parts, new THREE.CylinderGeometry(0.2, 0.14, 0.08, 12).translate(0, 2.1, 0.05), T, hexSteel);        // shower rose
  addWire(parts, pt(T, 0.3, 2.0, -0.45), pt(T, 0.3, 0.9, -0.45), hexSteel, 0.025, 6);                   // pull rod
  addWire(parts, pt(T, 0.3, 1.95, -0.45), pt(T, 0.3, 1.95, 0.1), hexSteel, 0.02, 5);
  addWire(parts, pt(T, -0.2, 1.05, -0.45), pt(T, -0.2, 1.05, -0.2), hexSteel, 0.03, 6);                // eyewash feed
  put(parts, new THREE.CylinderGeometry(0.22, 0.14, 0.12, 12).translate(-0.2, 1.1, -0.02), T, hexSteel); // bowl
  for (const sx of [-1, 1]) put(parts, new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6).translate(-0.2 + sx * 0.08, 1.2, -0.02), T, hexWhite);
}

/** Red fire-suppression foam station: wall-style cabinet on two legs with a hose reel, nozzle and label. */
export function addFoamStation(parts, T, hexRed, hexDark, hexSteel, hexWhite) {
  for (const sx of [-1, 1]) put(parts, box(0.07, 0.5, 0.07, sx * 0.4, 0.25, -0.05), T, hexDark);
  put(parts, box(1.0, 1.3, 0.4, 0, 1.15, 0), T, hexRed);
  put(parts, box(1.04, 0.05, 0.44, 0, 1.82, 0), T, hexDark);
  addText(parts, 'FOAM', 0.2, 0, 1.55, hexWhite, 0.015, tm(T, 0, 0, 0.205), 0.035);
  const ring = [];
  for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2; ring.push(pt(T, -0.12 + Math.cos(a) * 0.27, 1.02 + Math.sin(a) * 0.27, 0.26)); }
  addSweep(parts, ring, 0.035, 5, hexDark, false);
  const ring2 = ring.map((_, i) => { const a = i / 14 * Math.PI * 2; return pt(T, -0.12 + Math.cos(a) * 0.19, 1.02 + Math.sin(a) * 0.19, 0.27); });
  addSweep(parts, ring2, 0.03, 5, hexDark, false);
  put(parts, new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8).rotateX(Math.PI / 2).translate(-0.12, 1.02, 0.27), T, hexSteel);
  addWire(parts, pt(T, 0.3, 0.98, 0.22), pt(T, 0.3, 0.62, 0.3), hexDark, 0.03, 5);                      // nozzle hose
  put(parts, new THREE.CylinderGeometry(0.03, 0.05, 0.22, 8).translate(0.3, 0.52, 0.3), T, hexSteel);
  put(parts, box(0.4, 0.24, 0.012, 0.0, 0.7, 0.205), T, hexWhite);                                        // instruction label
}

/** W-beam crash rail along a polyline (posts every 2 m, two-ridge rail on blocked-out posts). */
export function addCrashRail(parts, pts, hexRail, hexPost, h = 0.75) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / 2));
    for (let k = 0; k <= n; k++) { if (k === 0 && i > 0) continue; const t = k / n; addBox(parts, 0.1, h, 0.1, lerp(a[0], b[0], t), h / 2, lerp(a[2], b[2], t), hexPost); }
    for (const dy of [-0.06, 0.06]) addBeam(parts, [a[0], h - 0.18 + dy, a[2]], [b[0], h - 0.18 + dy, b[2]], 0.05, 0.1, hexRail);
    addBeam(parts, [a[0], h - 0.18, a[2]], [b[0], h - 0.18, b[2]], 0.04, 0.2, hexRail);
  }
}

/** Round speed-limit sign on a post: red ring, white face, dark numerals. */
export function addSpeedSign(parts, T, str, hexPost, hexRed, hexWhite, hexText) {
  put(parts, new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6).translate(0, 1.3, -0.05), T, hexPost);
  put(parts, new THREE.CylinderGeometry(0.4, 0.4, 0.03, 20).rotateX(Math.PI / 2).translate(0, 2.4, 0), T, hexRed);
  put(parts, new THREE.CylinderGeometry(0.31, 0.31, 0.03, 20).rotateX(Math.PI / 2).translate(0, 2.4, 0.012), T, hexWhite);
  addText(parts, str, 0.3, 0, 2.25, hexText, 0.012, tm(T, 0, 0, 0.03), 0.05);
}
