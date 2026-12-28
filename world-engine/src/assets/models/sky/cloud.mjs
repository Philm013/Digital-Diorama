/*
 * CLOUD (High Detail)
 * Cumulus, towering cumulonimbus or stratus built from smooth overlapping billows with a flat base.
 * A parametric low-poly model for three.js: one import, no loader, no textures.
 *
 * QUICK START
 *   import { createAsset } from './cloud.mjs';
 *   scene.add(createAsset({ kind: 'cumulus', width: 30, mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, kind, width, puffs, detail, seed, colours
 * SPECS   4,800 triangles, 1 merged draw calls (incl. rig parts), 30.5 x 12.7 x 19.5 m (real-world scale).
 * PARTS   none; drift the whole group
 * NOTE    Smooth analytic normals are kept (no flat shading) so billows read as soft volumes.
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = { crown: '#ffffff', body: '#f1f4f6', base: '#c9d2da' };
export const COLORWAYS = {
  default: { ...BASE },
  storm: { crown: '#aeb7bf', body: '#7f8a94', base: '#4b5660' },
  sunset: { crown: '#ffe6cc', body: '#f7b9a0', base: '#9a7f9c' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge everything into one draw call. Off returns individually selectable billows.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  kind: { type: 'choice', default: 'cumulus', label: 'Genus', affects: 'geometry', options: ['cumulus', 'cumulonimbus', 'stratus'], describe: 'Cloud genus; each has its own billow layout.' },
  width: { type: 'range', default: 30, min: 8, max: 80, step: 1, label: 'Width', affects: 'geometry', describe: 'Horizontal extent in metres.' },
  puffs: { type: 'range', default: 15, min: 6, max: 34, step: 1, label: 'Billows', affects: 'geometry', describe: 'Number of overlapping billows.' },
  detail: { type: 'range', default: 3, min: 1, max: 5, step: 1, label: 'Smoothness', affects: 'geometry', describe: 'Subdivision of every billow.' },
  seed: { type: 'range', default: 7, min: 1, max: 99, step: 1, label: 'Seed', affects: 'geometry', describe: 'Random seed.' },
  crown: tint('crown', 'Crown'), body: tint('body', 'Body'), base: tint('base', 'Base')
};
export const rig = {};
export const detach = [];
export const night = {};

/* ------------------------------------------------------------------ *
 * Inline helpers (this file is 100% standalone: nothing is shared)
 * ------------------------------------------------------------------ */
const ZONE_KEYS = Object.keys(BASE);
const hexOf = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v & 0xFFFFFF;
  if (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v)) return parseInt(v.replace('#', ''), 16);
  return null;
};
// Every zone gets a unique integer hex, so colour pickers can isolate zones reliably.
function zonesFor(name, o = {}) {
  const cw = COLORWAYS[name] || COLORWAYS['default'];
  const used = new Set(), out = {};
  for (const k of ZONE_KEYS) {
    let hex = (hexOf(o[k]) ?? hexOf(cw[k]) ?? hexOf(BASE[k])) & 0xFFFFFF;
    while (used.has(hex)) hex = (hex + 1) & 0xFFFFFF;
    used.add(hex); out[k] = hex;
  }
  return out;
}
function prep(geo, hex) {
  if (geo.index) geo = geo.toNonIndexed();
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
const MAT = new THREE.MeshStandardMaterial({
  vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0.0, side: THREE.DoubleSide
});
const GLASS_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true, flatShading: true, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false
});
// merge = true: one mesh, one draw call. merge = false: a group of individually selectable meshes.
function finish(list, material = MAT, name = 'solid', merge = true) {
  if (list.length === 0) return null;
  if (merge) {
    const merged = mergeGeometries(list.map((p) => prep(p.g, p.c)));
    if (!merged) return null;
    merged.computeVertexNormals();
    const m = new THREE.Mesh(merged, material);
    m.name = name; m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  const g = new THREE.Group();
  g.name = name;
  list.forEach((p, i) => {
    const geo = prep(p.g, p.c);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, material);
    m.name = `${name}_part_${i + 1}`;
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  });
  return g;
}
function resolveParams(userParams) {
  const p = {};
  for (const k of Object.keys(params)) p[k] = params[k].default;
  const user = Object.fromEntries(Object.entries(userParams).filter(([, v]) => v !== undefined));
  Object.assign(p, user);
  // Colour params only override the colourway when the caller set them explicitly.
  const overrides = {};
  for (const k of ZONE_KEYS) if (user[k] !== undefined) overrides[k] = user[k];
  return { p, C: zonesFor(p.colorway, overrides) };
}
// A named, pivoted sub-assembly: used for every rig bone and detachable part.
function bone(name, x, y, z, solidParts, merge, glassParts = []) {
  const b = new THREE.Group();
  b.name = name;
  b.position.set(x, y, z);
  const s = finish(solidParts, MAT, `${name}_solid`, merge);
  if (s) b.add(s);
  const gl = finish(glassParts, GLASS_MAT, `${name}_glass`, merge);
  if (gl) b.add(gl);
  return b;
}
function box(w, h, d, x = 0, y = 0, z = 0) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}
function addCylinder(parts, rTop, rBot, h, segs, x, y, z, rx = 0, ry = 0, rz = 0, hex = '#888888') {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  parts.push({ g: geo, c: hex });
}
function addWire(parts, p1, p2, hex, r = 0.01, radialSegments = 5) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dist = v1.distanceTo(v2);
  if (dist < 1e-5) return;
  const geo = new THREE.CylinderGeometry(r, r, dist, radialSegments, 1, r < 0.03);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
  geo.applyMatrix4(new THREE.Matrix4().compose(v1.clone().lerp(v2, 0.5), q, new THREE.Vector3(1, 1, 1)));
  parts.push({ g: geo, c: hex });
}
// Exact-corner panel. Neighbouring panels handed the same corners meet without gaps.
function addQuad(parts, a, b, c, d, hex, t = 0) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const Cc = new THREE.Vector3(...c), D = new THREE.Vector3(...d);
  const v = [];
  const tri = (p, q, r) => v.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
  if (t <= 0) {
    tri(A, B, Cc); tri(A, Cc, D);
  } else {
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(D, A)).normalize().multiplyScalar(t);
    const A2 = A.clone().add(n), B2 = B.clone().add(n), C2 = Cc.clone().add(n), D2 = D.clone().add(n);
    tri(A, B, Cc); tri(A, Cc, D);
    tri(D2, C2, B2); tri(D2, B2, A2);
    tri(A, A2, B2); tri(A, B2, B);
    tri(B, B2, C2); tri(B, C2, Cc);
    tri(Cc, C2, D2); tri(Cc, D2, D);
    tri(D, D2, A2); tri(D, A2, A);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  parts.push({ g, c: hex });
}
function addExtrusion(parts, shape, depth, hex, mtx = null, bevel = 0) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, curveSegments: 10, bevelEnabled: bevel > 0, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel
  });
  if (mtx) geo.applyMatrix4(mtx);
  parts.push({ g: geo, c: hex });
}
// Profile is [[radius, y], ...] from bottom to top.
function addLathe(parts, profile, segs, x, y, z, hex) {
  const geo = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segs);
  geo.translate(x, y, z);
  parts.push({ g: geo, c: hex });
}
function addBlob(parts, r, detail, x, y, z, hex, sx = 1, sy = 1, sz = 1) {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  geo.scale(sx, sy, sz);
  geo.translate(x, y, z);
  parts.push({ g: geo, c: hex });
}
// Deterministic random stream so a seed always rebuilds the same asset.
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}

// Smooth variant of finish(): keeps the analytic billow normals instead of faceting them.
const CLOUD_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
function colourSmooth(geo, hex) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.deleteAttribute('uv');
  return geo;
}
function billow(r, detail, x, y, z, sx, sy, sz, phase) {
  const geo = new THREE.IcosahedronGeometry(r, detail), a = geo.attributes.position, n = geo.attributes.normal;
  const v = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i).divideScalar(r);
    const b = 1 + 0.07 * Math.sin(v.x * 5 + phase) + 0.06 * Math.sin(v.y * 6 - phase) + 0.06 * Math.sin(v.z * 5.5 + phase * 2);
    m.set(v.x / sx, v.y / sy, v.z / sz).normalize();
    let py = y + v.y * r * sy * b;
    if (py < 0) { py *= 0.16; m.y = -1; m.normalize(); }   // flatten at the condensation level
    a.setXYZ(i, x + v.x * r * sx * b, py, z + v.z * r * sz * b);
    n.setXYZ(i, m.x, m.y, m.z);
  }
  return geo;
}

export function createAsset(userParams = {}) {
  const { p, C } = resolveParams(userParams);
  const R = rng(Math.round(p.seed) + 3), W = p.width, n = Math.round(p.puffs), det = Math.round(p.detail), list = [];
  const push = (r, x, y, z, sx, sy, sz, c) => list.push({ g: billow(r, det, x, y, z, sx, sy, sz, R() * 6), c });
  for (let i = 0; i < n; i++) {
    const f = i / Math.max(1, n - 1), a = i * 2.399 + R() * 0.6;
    if (p.kind === 'stratus') {
      const q = Math.sqrt(f) * W * 0.4, r = W * (0.13 + R() * 0.06);
      push(r, Math.cos(a) * q, r * 0.1, Math.sin(a) * q * 0.6, 1.5, 0.3, 1.1, f > 0.5 ? C.base : C.body);
    } else if (p.kind === 'cumulonimbus') {
      if (f > 0.72) {        // anvil
        const q = W * 0.36 * R(), r = W * (0.13 + R() * 0.05);
        push(r, Math.cos(a) * q + W * 0.1, W * (0.92 + R() * 0.05), Math.sin(a) * q * 0.7, 1.6, 0.42, 1.2, C.crown);
      } else {
        const v = f / 0.72, q = W * (0.26 - v * 0.14) * Math.sqrt(R()), r = W * (0.2 - v * 0.05 + R() * 0.03);
        push(r, Math.cos(a) * q, W * 0.06 + v * W * 0.8, Math.sin(a) * q, 1, 0.95, 1, v < 0.25 ? C.base : v < 0.6 ? C.body : C.crown);
      }
    } else {
      const q = Math.sqrt(f) * W * 0.36, edge = 1 - q / (W * 0.5), r = W * (0.09 + 0.11 * edge + R() * 0.03);
      push(r, Math.cos(a) * q, r * (0.25 + R() * 0.75 * edge), Math.sin(a) * q * 0.62, 1.12, 0.92, 1, edge > 0.62 ? C.crown : edge > 0.35 ? C.body : C.base);
    }
  }
  const g = new THREE.Group();
  g.name = 'cloud';
  const coloured = list.map((q) => colourSmooth(q.g, q.c));
  const meshes = p.mergeForProduction ? [mergeGeometries(coloured)] : coloured;
  meshes.forEach((geo, i) => {
    const m = new THREE.Mesh(geo, CLOUD_MAT);
    m.name = p.mergeForProduction ? 'solid' : `solid_part_${i + 1}`;
    m.castShadow = true;
    g.add(m);
  });
  return g;
}
export default createAsset;
