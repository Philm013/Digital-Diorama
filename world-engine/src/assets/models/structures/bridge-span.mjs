/*
 * Bridge: carries a path or road over water. A humpback of stone arches, a timber trestle, a covered bridge, a steel truss,
 * a suspension footbridge, a garden moon bridge, stepping stones and a boardwalk. The way over runs along z; the land it
 * joins is at y = 0, and piers reach down below it by `drop`.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addCylinder, addTube, addWire, assemble, BASE, bindPart, COLORWAYS, facet, MAT, METAL, moved, rng, shade, SMOOTH, span, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'bridge-span', name: 'Bridge', category: 'Crossings', summary: 'Stone arches, a timber trestle, a covered bridge, a steel truss, a suspension footbridge, a moon bridge, stepping stones and a boardwalk.' };
export const VARIANTS = {
  'stone-arches': { label: 'Stone bridge', params: {} },
  trestle: { label: 'Timber bridge', params: { type: 'timber', length: 12, width: 3, colorway: 'forest-cabin' } },
  covered: { label: 'Covered bridge', params: { type: 'covered', length: 18, width: 4.4, colorway: 'forest-cabin' } },
  truss: { label: 'Steel truss bridge', params: { type: 'truss', length: 26, width: 5, colorway: 'forest-cabin' } },
  suspension: { label: 'Rope bridge', params: { type: 'suspension', length: 22, width: 1.3, colorway: 'cottage' } },
  moon: { label: 'Moon bridge', params: { type: 'moon', length: 6.5, width: 1.8, rise: 1.5, colorway: 'forest-cabin' } },
  'stepping-stones': { label: 'Stepping stones', params: { type: 'stones', length: 9, width: 1, drop: 0.7, colorway: 'limestone' } },
  boardwalk: { label: 'Boardwalk', params: { type: 'boardwalk', length: 14, width: 1.8, colorway: 'cottage' } },
  plank: { label: 'Log bridge', params: { type: 'logs', length: 6, width: 1.2, colorway: 'forest-cabin' } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'limestone', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  type: { type: 'choice', default: 'arches', options: ['arches', 'timber', 'covered', 'truss', 'suspension', 'moon', 'stones', 'boardwalk', 'logs'], label: 'Type', affects: 'geometry', describe: 'What it is.' },
  length: { type: 'range', default: 16, min: 3, max: 60, step: 0.5, unit: 'm', label: 'Length', affects: 'geometry', describe: 'From bank to bank.' },
  width: { type: 'range', default: 4, min: 0.8, max: 9, step: 0.1, unit: 'm', label: 'Width', affects: 'geometry', describe: 'Of the way over it.' },
  rise: { type: 'range', default: 0.9, min: 0, max: 4, step: 0.1, unit: 'm', label: 'Rise', affects: 'geometry', describe: 'How much higher the middle stands than the banks.' },
  drop: { type: 'range', default: 2.4, min: 0.4, max: 12, step: 0.1, unit: 'm', label: 'Drop', affects: 'geometry', describe: 'How far the piers reach down.' },
  spans: { type: 'range', default: 0, min: 0, max: 9, step: 1, label: 'Spans', affects: 'geometry', describe: 'Arches or bays; 0 fits them to the length.' },
  unitScale: { type: 'range', default: 1, min: 0.6, max: 2.5, step: 0.05, label: 'Unit scale', affects: 'geometry', describe: 'Size of the stones.' },
  seed: { type: 'range', default: 2, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Variation of the pieces.' },
  stone: zone('stone', 'Stone'), beam: zone('beam', 'Timber'), painted: zone('painted', 'Paint'), clad: zone('clad', 'Boards'), roof: zone('roof', 'Roof'),
};
export const rig = {};
export const detach = [];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), S = [], M = [], K = [], R = rng(p.seed), L = p.length, hl = L / 2, W = p.width, hw = W / 2, dn = p.drop, u = p.unitScale;
  root.name = meta.id;
  const hump = (z) => p.rise * (0.5 + 0.5 * Math.cos((Math.PI * z) / hl)), stones = [C.stone, C.stone2, C.stone3];
  // boards across the way, following the hump
  const boards = (top, c = [C.floor, C.floor2], w = hw, gap = 0.012, step = 0.19) => { const n = Math.round(L / step); for (let i = 0; i < n; i++) { const z = -hl + (L * (i + 0.5)) / n, a = Math.atan((top(z + 0.05) - top(z - 0.05)) / 0.1), b = S.length; span(S, -w - R() * 0.03, w + R() * 0.03, -0.06, 0, -L / n / 2 + gap / 2, L / n / 2 - gap / 2, R() < 0.7 ? c[0] : c[1]); moved(S, new THREE.Matrix4().makeRotationX(-a).setPosition(0, top(z), z), b); } };
  const rail = (top, x, h, bay, c, rows = [1, 0.5]) => { const n = Math.max(2, Math.round(L / bay)); for (let i = 0; i <= n; i++) { const z = -hl + (L * i) / n; addBeam(S, [x, top(z) - 0.2, z], [x, top(z) + h, z], 0.1, 0.1, c); if (i < n) { const z1 = -hl + (L * (i + 1)) / n; for (const r of rows) addBeam(S, [x, top(z) + h * r, z], [x, top(z1) + h * r, z1], r === 1 ? 0.11 : 0.06, 0.07, c); } } };
  const trestle = (top, bays, c, spread = 0.35) => { for (let i = 0; i <= bays; i++) { const z = -hl + 0.3 + ((L - 0.6) * i) / bays, y = top(z) - 0.32; for (const s of [-1, 1]) addBeam(S, [s * (hw * 0.8 + spread), -dn, z], [s * hw * 0.78, y, z], 0.2, 0.2, c); span(S, -hw - 0.1, hw + 0.1, y - 0.02, y + 0.16, z - 0.1, z + 0.1, c); if (dn > 1.2) { addBeam(S, [-hw * 0.8 - spread * 0.7, -dn * 0.65, z + 0.06], [hw * 0.8, y - 0.15, z + 0.06], 0.1, 0.08, c); addBeam(S, [hw * 0.8 + spread * 0.7, -dn * 0.65, z - 0.06], [-hw * 0.8, y - 0.15, z - 0.06], 0.1, 0.08, c); } } for (const s of [-0.62, 0, 0.62]) for (let i = 0; i < bays; i++) { const z0 = -hl + (L * i) / bays, z1 = -hl + (L * (i + 1)) / bays; addBeam(S, [s * W * 0.7, top(z0) - 0.15, z0], [s * W * 0.7, top(z1) - 0.15, z1], 0.2, 0.14, c); } };
  if (p.type === 'arches') {
    const n = p.spans || Math.max(1, Math.round(L / 7)), pier = Math.min(1.1, (L / n) * 0.2), a = (L - pier * (n + 1)) / n, spring = -dn * 0.45, top = (z) => hump(z), P = 0.75;
    // each side is built of courses that stop at the arches; the arch stones stand proud of them
    const arch = (z) => { for (let i = 0; i < n; i++) { const c = -hl + pier + a / 2 + i * (a + pier), d = Math.abs(z - c); if (d < a / 2) { const peak = Math.min(top(c) - 0.42, spring + a * 0.5), r = peak - spring; return spring + r * Math.sqrt(1 - (d / (a / 2)) ** 2); } } return -Infinity; };
    const ch = 0.3 * u, rows = Math.ceil((dn + p.rise + P) / ch);
    for (const s of [-1, 1]) {
      for (let j = 0; j < rows; j++) { const y0 = -dn + j * ch, y1 = y0 + ch; let z = -hl - R() * 0.3; while (z < hl) { const w = (0.45 + R() * 0.45) * u, z0 = Math.max(-hl, z), z1 = Math.min(hl, z + w), m = (z0 + z1) / 2; z += w; if (z1 - z0 < 0.05) continue; const lid = Math.min(top(z0), top(z1)) + P - 0.12, foot = Math.max(arch(z0 + 0.02), arch(z1 - 0.02), arch(m)); const a0 = Math.max(y0, foot === -Infinity ? y0 : foot + 0.02), b0 = Math.min(y1, lid); if (b0 - a0 > 0.03) span(S, Math.min(s * (hw + 0.02), s * (hw + 0.36 + R() * 0.02)), Math.max(s * (hw + 0.02), s * (hw + 0.36 + R() * 0.02)), a0 + 0.006, b0 - 0.006, z0 + 0.006, z1 - 0.006, stones[Math.floor(R() * 3)]); } }
      const cope = Math.round(L / 0.8); for (let i = 0; i < cope; i++) { const z0 = -hl + (L * i) / cope, z1 = -hl + (L * (i + 1)) / cope; addBeam(S, [s * (hw + 0.19), top(z0) + P - 0.05, z0 + 0.01], [s * (hw + 0.19), top(z1) + P - 0.05, z1 - 0.01], 0.14, 0.48, i % 3 ? C.stone3 : C.stone); }
      for (let i = 0; i < n; i++) { const c = -hl + pier + a / 2 + i * (a + pier), peak = Math.min(top(c) - 0.42, spring + a * 0.5), r = peak - spring, v = Math.max(9, Math.round(a * 2.2) | 1); for (let k = 0; k < v; k++) { const t0 = Math.PI * (k / v), t1 = Math.PI * ((k + 1) / v), Q = (t, e) => [c - Math.cos(t) * (a / 2 + e), spring + Math.sin(t) * (r + e)], o = [Q(t0 + 0.01, 0), Q(t1 - 0.01, 0), Q(t1 - 0.01, 0.34), Q(t0 + 0.01, 0.34)], g = new THREE.ExtrudeGeometry(new THREE.Shape(o.map((q) => new THREE.Vector2(q[0], q[1]))), { depth: 0.12, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(s > 0 ? hw + 0.44 : -hw - 0.32, 0, 0); S.push({ g, c: k === (v - 1) / 2 ? C.stone3 : k % 2 ? C.stone2 : C.stone }); } }
      // cutwaters split the stream at every pier
      for (let i = 0; i <= n; i++) if (i && i < n) { const z = -hl + pier / 2 + i * (a + pier), h = spring + a * 0.22, o = [[-pier / 2, 0], [pier / 2, 0], [0, pier * 0.75]].map(([x, y]) => new THREE.Vector2(x, y)), g = new THREE.ExtrudeGeometry(new THREE.Shape(o), { depth: h + dn, bevelEnabled: false }).rotateX(-Math.PI / 2).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2); S.push({ g: g.translate(s * (hw + 0.3), -dn, z), c: C.stone2 }); }
    }
    // the barrel under each arch, the piers and the road
    for (let i = 0; i < n; i++) { const c = -hl + pier + a / 2 + i * (a + pier), peak = Math.min(top(c) - 0.42, spring + a * 0.5), r = peak - spring, v = 14; for (let k = 0; k < v; k++) { const Q = (t) => [c - Math.cos(t) * (a / 2), spring + Math.sin(t) * r], A = Q((Math.PI * k) / v), B = Q((Math.PI * (k + 1)) / v), g = new THREE.BufferGeometry(), q = [[-hw - 0.32, A[1], A[0]], [hw + 0.32, A[1], A[0]], [hw + 0.32, B[1], B[0]], [-hw - 0.32, B[1], B[0]]]; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]]), 3)); S.push({ g, c: k % 2 ? C.stone2 : C.stone }); } }
    for (let i = 0; i <= n; i++) { const z = -hl + i * (a + pier); span(S, -hw - 0.3, hw + 0.3, -dn, spring, z, z + pier, C.stone2); }
    const road = Math.round(L / 0.5); for (let i = 0; i < road; i++) { const z0 = -hl + (L * i) / road, z1 = -hl + (L * (i + 1)) / road; addBeam(S, [0, top(z0) - 0.06, z0], [0, top(z1) - 0.06, z1], 0.12, W + 0.06, i % 2 ? 0xa39a88 : 0x9b927f); }
  } else if (p.type === 'timber' || p.type === 'boardwalk') {
    const low = p.type === 'boardwalk', top = low ? () => 0.35 : hump, bays = p.spans || Math.max(2, Math.round(L / (low ? 2 : 3)));
    boards(top); trestle(top, bays, C.beam, low ? 0 : 0.35);
    if (low) { for (const s of [-1, 1]) span(S, s * hw - 0.05, s * hw + 0.05, 0.35, 0.43, -hl, hl, C.beam); rail(top, hw + 0.05, 1, 2, C.beam, [1]); }
    else for (const s of [-1, 1]) rail(top, s * (hw + 0.05), 1.05, L / bays / 2, C.beam, [1, 0.66, 0.33]);
  } else if (p.type === 'covered') {
    const top = () => 0, H = 3.1, n = Math.max(3, Math.round(L / 3));
    boards(top, [C.floor, C.floor2], hw - 0.1, 0.01, 0.24);
    for (const s of [-1, 1]) {
      const x = s * hw; span(S, x - 0.16, x + 0.16, -0.42, -0.06, -hl, hl, C.beam); span(S, x - 0.12, x + 0.12, H - 0.22, H, -hl, hl, C.beam);
      for (let i = 0; i <= n; i++) { const z = -hl + 0.12 + ((L - 0.24) * i) / n; span(S, x - 0.11, x + 0.11, 0, H - 0.2, z - 0.11, z + 0.11, C.beam); if (i < n) { const z1 = -hl + 0.12 + ((L - 0.24) * (i + 1)) / n; addBeam(S, [x, 0.02, z], [x, H - 0.25, z1], 0.12, 0.16, C.beam); addBeam(S, [x, 0.02, z1], [x, H - 0.25, z], 0.12, 0.16, C.beam); } }
      const w = 0.2; for (let z = -hl; z < hl - 0.01; z += w) span(S, x + s * 0.12 - 0.02, x + s * 0.12 + 0.02, -0.3, H * 0.62 + R() * 0.01, z + 0.006, Math.min(hl, z + w - 0.006), [C.clad, C.clad2, C.clad3][Math.floor(R() * 3)]);
      span(S, x + s * 0.12 - 0.05, x + s * 0.12 + 0.05, H * 0.62, H * 0.62 + 0.06, -hl, hl, C.trim);
    }
    const rise = hw * 0.85, o = 0.45, e = hw + o, y = H - (o * rise) / hw, under = [];
    for (const s of [-1, 1]) facet(S, under, under, s > 0 ? [[e, y, hl + 0.7], [e, y, -hl - 0.7], [0, H + rise, -hl - 0.7], [0, H + rise, hl + 0.7]] : [[-e, y, -hl - 0.7], [-e, y, hl + 0.7], [0, H + rise, hl + 0.7], [0, H + rise, -hl - 0.7]], 'shingle', [C.roof, C.roof2, C.roof3, C.trim], { t: 0.08, deckC: C.beam, u: 1.7 * u, seed: p.seed });
    S.push(...under);
    addBeam(S, [0, H + rise + 0.02, -hl - 0.72], [0, H + rise + 0.02, hl + 0.72], 0.07, 0.3, C.roof2);
    // the portals: boards round an arched way in
    for (const z of [-hl - 0.62, hl + 0.62]) { const r = hw - 0.25; for (let i = 0; i < Math.round((W + 0.5) / 0.2); i++) { const x0 = -hw - 0.25 + i * 0.2, x1 = x0 + 0.19, m = (x0 + x1) / 2, lo = Math.abs(m) < r ? 1.9 + Math.sqrt(1 - (m / r) ** 2) * 0.75 : -0.3, hi = H + rise * (1 - Math.abs(m) / hw) - 0.1; if (hi > lo) span(S, x0, x1, lo, hi, z - 0.03, z + 0.03, i % 2 ? C.clad : C.clad3); } for (const s of [-1, 1]) { addBeam(S, [s * (r + 0.02), -0.3, z], [s * (r + 0.02), 1.95, z], 0.14, 0.12, C.trim); addBeam(S, [s * (hw + 0.42), y + 0.02, z + Math.sign(z) * 0.05], [0, H + rise + 0.02, z + Math.sign(z) * 0.05], 0.16, 0.06, C.trim); } }
    for (const z of [-hl + 0.6, ...(L > 14 ? [0] : []), hl - 0.6]) { span(S, -hw - 0.5, hw + 0.5, -dn, -0.42, z - 0.55, z + 0.55, C.stone); span(S, -hw - 0.6, hw + 0.6, -0.6, -0.4, z - 0.65, z + 0.65, C.stone3); }
  } else if (p.type === 'truss') {
    const top = () => 0, H = Math.min(5, L * 0.18 + 1), n = p.spans || Math.max(4, 2 * Math.round(L / 6)), c = C.painted;
    boards(top, [0x8f8b83, 0x85817a], hw - 0.1, 0.004, 0.5);
    for (const s of [-1, 1]) {
      const x = s * hw, Z = (i) => -hl + (L * i) / n; addBeam(M, [x, -0.2, -hl], [x, -0.2, hl], 0.32, 0.22, c); addBeam(M, [x, H, Z(1)], [x, H, Z(n - 1)], 0.24, 0.22, c); addBeam(M, [x, -0.1, Z(0)], [x, H, Z(1)], 0.22, 0.24, c); addBeam(M, [x, -0.1, Z(n)], [x, H, Z(n - 1)], 0.22, 0.24, c);
      for (let i = 1; i < n; i++) { addBeam(M, [x, -0.1, Z(i)], [x, H, Z(i)], 0.14, 0.16, c); if (i < n - 1) { const up = i < n / 2; addBeam(M, [x, up ? H : -0.1, Z(i)], [x, up ? -0.1 : H, Z(i + 1)], 0.11, 0.11, c); } }
      for (const h of [0.55, 1]) addWire(M, [x - s * 0.18, h, -hl], [x - s * 0.18, h, hl], C.metal, 0.03, 6);
    }
    for (let i = 1; i < n; i++) { const z = -hl + (L * i) / n; addBeam(M, [-hw, H, z], [hw, H, z], 0.14, 0.18, c); span(M, -hw, hw, -0.34, -0.08, z - 0.08, z + 0.08, c); if (i < n - 1) { const z1 = -hl + (L * (i + 1)) / n; addWire(M, [-hw, H, z], [hw, H, z1], c, 0.03, 5); addWire(M, [hw, H, z], [-hw, H, z1], c, 0.03, 5); } }
    for (const z of [-hl + 0.4, hl - 0.4]) span(S, -hw - 0.5, hw + 0.5, -dn, -0.36, z - 0.7, z + 0.7, C.stone);
  } else if (p.type === 'suspension') {
    const sag = 0.045 * L, top = (z) => 0.05 - sag * (1 - (z / hl) ** 2), T = 2.1, main = (z) => T - (T - 1.0 + sag) * (1 - (z / hl) ** 2);
    boards(top, [C.floor, C.floor2], hw, 0.05, 0.24);
    for (const s of [-1, 1]) {
      const x = s * (hw + 0.05), pts = (f) => Array.from({ length: 13 }, (_, i) => { const z = -hl + (L * i) / 12; return [x, f(z), z]; });
      addTube(M, pts(main), 0.03, 0x7a6a4a, 30, 5); addTube(M, pts((z) => top(z) - 0.05), 0.03, 0x7a6a4a, 30, 5);
      const n = Math.round(L / 0.8); for (let i = 1; i < n; i++) { const z = -hl + (L * i) / n; addWire(M, [x, top(z) - 0.05, z], [x, main(z), z], 0x8a7a58, 0.01, 4); }
      for (const e of [-1, 1]) { addBeam(S, [x + s * 0.1, -0.6, e * (hl + 0.15)], [x, T + 0.25, e * (hl + 0.15)], 0.22, 0.22, C.beam); addWire(M, [x, T, e * (hl + 0.15)], [x + s * 0.3, 0.02, e * (hl + 2.2)], 0x7a6a4a, 0.03, 5); }
    }
    for (const e of [-1, 1]) { span(S, -hw - 0.3, hw + 0.3, T + 0.02, T + 0.18, e * (hl + 0.15) - 0.08, e * (hl + 0.15) + 0.08, C.beam); span(S, -hw - 0.25, hw + 0.25, -0.35, 0.03, e > 0 ? hl - 0.1 : -hl - 0.9, e > 0 ? hl + 0.9 : -hl + 0.1, C.stone); }
  } else if (p.type === 'moon') {
    const r = p.rise || 1, top = (z) => r * Math.max(0, 1 - (z / hl) ** 2), n = 26;
    boards(top, [C.floor, C.floor2], hw, 0.02, 0.26);
    for (const s of [-1, 1]) { for (let i = 0; i < n; i++) { const z0 = -hl + (L * i) / n, z1 = -hl + (L * (i + 1)) / n; addBeam(S, [s * hw * 0.92, top(z0) - 0.2, z0], [s * hw * 0.92, top(z1) - 0.2, z1], 0.14, 0.3, C.painted); addBeam(S, [s * (hw + 0.02), top(z0) + 0.85, z0], [s * (hw + 0.02), top(z1) + 0.85, z1], 0.1, 0.09, C.painted); addBeam(S, [s * (hw + 0.02), top(z0) + 0.45, z0], [s * (hw + 0.02), top(z1) + 0.45, z1], 0.06, 0.06, C.painted); } for (let i = 0; i <= 6; i++) { const z = -hl + (L * i) / 6; addBeam(S, [s * (hw + 0.02), top(z) - 0.1, z], [s * (hw + 0.02), top(z) + (i % 6 ? 0.95 : 1.15), z], 0.11, 0.11, C.painted); if (i % 6 === 0) addCylinder(M, 0.04, 0.09, 0.2, 8, s * (hw + 0.02), top(z) + 1.24, z, 0xc9a24a); } }
    for (const z of [-hl * 0.45, hl * 0.45]) for (const s of [-1, 1]) addCylinder(S, 0.1, 0.1, dn + top(z) - 0.2, 8, s * hw * 0.8, (top(z) - 0.2 - dn) / 2, z, C.beam);
  } else if (p.type === 'stones') {
    const n = Math.round(L / 0.85); for (let i = 0; i < n; i++) { const z = -hl + (L * (i + 0.5)) / n, r = 0.33 + R() * 0.12, g = new THREE.CylinderGeometry(r, r * 1.25, dn, 7 + Math.floor(R() * 3)); const a = g.attributes.position; for (let v = 0; v < a.count; v++) { a.setX(v, a.getX(v) * (0.94 + 0.12 * Math.sin(v * 3 + i))); } g.rotateY(R() * 3).scale(1.15, 1, 0.85).translate((R() - 0.5) * 0.3, 0.16 - dn / 2, z); S.push({ g, c: shade(stones[i % 3], 0.9 + R() * 0.15) }); }
  } else {
    const n = Math.max(3, Math.round(W / 0.32)); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (W / n), r = (W / n) * 0.5; addCylinder(S, r * 0.94, r, L + 0.4 + R() * 0.5, 10, x, -r * 0.4, (R() - 0.5) * 0.3, shade(C.beam, 0.9 + R() * 0.25), Math.PI / 2); addCylinder(S, r * 0.8, r * 0.8, L + 0.42, 10, x, -r * 0.4, 0, 0xc9a77a, Math.PI / 2); }
    for (const z of [-hl * 0.7, 0, hl * 0.7]) addBeam(S, [-hw - 0.1, W / n * 0.35, z], [hw + 0.1, W / n * 0.35, z], 0.1, 0.05, C.beam);
    rail(() => 0, hw + 0.02, 1, L / 3, C.beam, [1]);
    for (const z of [-hl, hl]) span(S, -hw - 0.2, hw + 0.2, -0.7, -0.24, z - 0.3, z + 0.3, C.stone2);
  }
  return assemble(root, [['solid', S, MAT], ['metal', M, METAL], ['soft', K, SMOOTH]], p.mergeForProduction);
}
export default createAsset;
