/*
 * COASTAL HEADLAND (High Detail)
 * An island with sea cliffs to the east, a shelving beach to the west, footpaths and scattered rocks.
 * A parametric low-poly model for three.js: one import, no loader, no textures. Sea level is y = 0.
 *
 * QUICK START
 *   import { createAsset, heightAt } from './coastal-headland.mjs';
 *   scene.add(createAsset({ size: 46, cliff: 9, mergeForProduction: true }));
 *   house.position.y = heightAt(house.position.x, house.position.z, { size: 46, cliff: 9 });
 *
 * OPTIONS mergeForProduction, colorway, size, cliff, relief, resolution, rocks, terraces, paths, colours
 * SPECS   23,327 triangles, 2 merged draw calls (incl. rig parts), 150.1 x 17.4 x 147.4 m (real-world scale).
 * PARTS   detach: rocks
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { bindModule, bone, finish, MAT, rng } from './kit.mjs';

const BASE = {
  grass: '#7d9c57', grassLight: '#93ad62', heath: '#6a8a52', rock: '#8b8579', rockDark: '#6f6a62', rockLight: '#a39c8c', sand: '#dcc899', wetSand: '#bda67a', path: '#c4ad83', seabed: '#6d8278'
};
export const COLORWAYS = {
  default: { ...BASE },
  autumn: { ...BASE, grass: '#a8955a', grassLight: '#c0a866', heath: '#8a6257', path: '#c9b38a' },
  volcanic: { ...BASE, grass: '#6f9150', grassLight: '#86a65a', heath: '#55764a', rock: '#4d4c4e', rockDark: '#38383b', rockLight: '#646165', sand: '#5b5a5a', wetSand: '#454547', path: '#7b7164', seabed: '#3c4a4c' },
  chalk: { ...BASE, rock: '#e4e0d3', rockDark: '#cbc6b6', rockLight: '#f2efe5', sand: '#e6d9b6', path: '#e6dfcc' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge everything into one draw call. Off returns one mesh per surface zone and rock.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  size: { type: 'range', default: 46, min: 34, max: 56, step: 1, label: 'Island radius', affects: 'geometry', describe: 'Mean shoreline radius in metres.' },
  cliff: { type: 'range', default: 9, min: 4, max: 16, step: 0.5, label: 'Cliff height', affects: 'geometry', describe: 'Height of the eastern plateau in metres.' },
  relief: { type: 'range', default: 0.8, min: 0, max: 2.5, step: 0.1, label: 'Relief', affects: 'geometry', describe: 'Amplitude of rolling ground in metres.' },
  resolution: { type: 'range', default: 1.3, min: 0.9, max: 2.5, step: 0.1, label: 'Cell size', affects: 'geometry', describe: 'Mesh cell size in metres; smaller is finer.' },
  rocks: { type: 'range', default: 42, min: 0, max: 90, step: 1, label: 'Shore rocks', affects: 'geometry', describe: 'Number of boulders along the waterline.' },
  terraces: { type: 'toggle', default: true, label: 'Building terraces', affects: 'geometry', describe: 'Levels the ground at the three main building sites.' },
  paths: { type: 'toggle', default: true, label: 'Footpaths', affects: 'geometry', describe: 'Paints worn paths between the main sites.' },
  grass: tint('grass', 'Grass'), rock: tint('rock', 'Rock'), sand: tint('sand', 'Sand')
};
export const rig = {};
export const detach = ['rocks'];
export const night = {};
const ZONE_KEYS = Object.keys(BASE);
const { resolveParams } = bindModule({ BASE, COLORWAYS, params, ZONE_KEYS });

function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const PATHS = [[[-34, 22], [-26, 15], [-17, 11], [-8, 5], [1, 1], [12, 3], [22, 8], [29, 9]], [[1, 1], [1, -6]], [[1, -6], [12, -12]], [[-8, 5], [-12, -8], [-10, -20]]];
function pathDistance(x, z) {
  let best = 1e9;
  for (const line of PATHS) for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
function coast(x, z, size) {
  const a = Math.atan2(z, x), k = sm(-0.3, 0.5, Math.cos(a - 0.12));
  const R = size * (1 + 0.1 * Math.sin(2 * a + 0.5) + 0.06 * Math.sin(3 * a + 2.1) + 0.035 * Math.sin(5 * a + 0.7) + (0.012 + 0.018 * k) * Math.sin(13 * a + 1) + 0.014 * k * Math.sin(23 * a));
  return { t: Math.hypot(x, z) / R, k };
}
function rawHeight(x, z, o = {}) {
  const size = o.size ?? params.size.default, cliff = o.cliff ?? params.cliff.default, relief = o.relief ?? params.relief.default;
  const { t, k } = coast(x, z, size);
  const plateau = 3.0 + (cliff - 3.0) * sm(-0.35, 0.62, (x * 0.99 + z * 0.12) / size);
  const inner = sm(1, 0.72, t);
  const n = (Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13) + 0.5 * Math.sin(x * 0.23 + z * 0.19) + 0.25 * Math.sin(z * 0.41 - x * 0.33)) * relief * 0.55 * inner;
  const crag = k * sm(1.12, 0.98, t) * sm(0.86, 0.95, t) * Math.sin(x * 1.7) * Math.cos(z * 1.5) * 0.9;
  if (t <= 1) return plateau * sm(1, 1 - (0.52 - 0.42 * k), t) + n + crag;
  return -7 * sm(1, 1.55, t) * (0.65 + 0.35 * k) - 0.9 * k * sm(1, 1.04, t) - 0.12 + crag;
}
// Levelled building terraces: [x, z, radius]. Banks ease back into the natural slope.
const TERRACES = [[2, -10, 7], [-13, 5, 5.5], [30, 5, 4.2]];
/** Ground height in metres at (x, z); negative below sea level. */
export function heightAt(x, z, o = {}) {
  let h = rawHeight(x, z, o);
  if (o.terraces ?? params.terraces.default) for (const [tx, tz, r] of TERRACES) {
    const w = sm(r + 5, r, Math.hypot(x - tx, z - tz));
    if (w > 0 && coast(x, z, o.size ?? params.size.default).t < 0.9) h += (rawHeight(tx, tz, o) - h) * w;
  }
  return h;
}
export function createAsset(userParams = {}) {
  const { p, C } = resolveParams(userParams);
  const merge = p.mergeForProduction, cell = p.resolution, ext = p.size * 1.62, n = Math.ceil((ext * 2) / cell);
  const g = new THREE.Group();
  g.name = 'coastal-headland';
  const R = rng(17), V = [];
  // One jittered grid of shared vertices; triangles are then sorted into colour zones.
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = -ext + i * cell + (R() - 0.5) * cell * 0.55, z = -ext + j * cell + (R() - 0.5) * cell * 0.55;
    V.push([x, heightAt(x, z, p), z]);
  }
  const zones = {};
  const tri = (a, b, c) => {
    const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3;
    const { t, k } = coast(x, z, p.size);
    if (t > 1.6) return;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, up = Math.abs(ny) / Math.hypot(nx, ny, nz);
    const r = R(), patch = Math.sin(x * 0.16 + 2) * Math.cos(z * 0.19 - 1) + (r - 0.5) * 0.5;
    let zone;
    if (y < -0.7) zone = 'seabed';
    else if (up < 0.76 || (k > 0.5 && y < 1.5)) zone = r < 0.3 ? 'rockDark' : r < 0.55 ? 'rockLight' : 'rock';
    else if (y < 0.35) zone = 'wetSand';
    else if (y < 1.25 + r * 0.25) zone = 'sand';
    else if (p.paths && pathDistance(x, z) < 0.85 + r * 0.25) zone = 'path';
    else zone = patch > 0.42 ? 'grassLight' : patch < -0.42 ? 'heath' : 'grass';
    (zones[zone] ||= []).push(...a, ...b, ...c);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = V[j * (n + 1) + i], b = V[j * (n + 1) + i + 1], c = V[(j + 1) * (n + 1) + i + 1], d = V[(j + 1) * (n + 1) + i];
    if ((i + j) % 2) { tri(a, d, b); tri(b, d, c); } else { tri(a, d, c); tri(a, c, b); }
  }
  const parts = Object.entries(zones).map(([zone, v]) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    return { g: geo, c: C[zone] };
  });
  const ground = finish(parts, MAT, 'ground', merge);
  g.add(ground);

  const rocks = [];
  for (let i = 0, tries = 0; i < Math.round(p.rocks) && tries < 900; tries++) {
    const a = R() * Math.PI * 2, q = p.size * (0.86 + R() * 0.4), x = Math.cos(a) * q, z = Math.sin(a) * q, { t, k } = coast(x, z, p.size);
    if (t < 0.985 || t > 1.17 || (k < 0.4 && R() < 0.72)) continue;
    i++;
    const r = 0.5 + R() * R() * 2.1, ph = R() * 6;
    const geo = new THREE.IcosahedronGeometry(r, 1), pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v) / r, py = pos.getY(v) / r, pz = pos.getZ(v) / r, f = 1 + 0.2 * Math.sin(px * 3.2 + ph) + 0.16 * Math.sin(py * 4 - ph) + 0.16 * Math.sin(pz * 3.6 + ph);
      pos.setXYZ(v, px * r * f * 1.15, py * r * f * 0.8, pz * r * f);
    }
    geo.rotateY(R() * 6).translate(x, Math.max(-0.7, heightAt(x, z, p)) + r * 0.22, z);
    rocks.push({ g: geo, c: [C.rock, C.rockDark, C.rockLight][i % 3] });
  }
  if (rocks.length) g.add(bone('rocks', 0, 0, 0, rocks, merge));
  return g;
}
export default createAsset;
