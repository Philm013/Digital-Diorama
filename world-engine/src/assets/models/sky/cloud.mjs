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
// Deterministic random stream so a seed always rebuilds the same asset.
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}

// The billows keep their own normals: they are round, not faceted.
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
