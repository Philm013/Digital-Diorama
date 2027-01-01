/*
 * Shelters: homes that need no carpenter. Tents of cloth, hide and felt from around the world, a snow igloo, a stone
 * trullo, and a house dug into a grassy bank.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addCylinder, addLathe, addRod, addTube, addWire, as, assemble, BASE, bindPart, COLORWAYS, core, EMIT, GLASS, MAT, METAL, moved, NOW, pane, PANE, prism, rng, shade, skin, SMOOTH, span, stout, zonesFor } from './kit.mjs';
import { addPlant, addSprigs } from './lib/green.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'shelter', name: 'Shelters', category: 'Shelters', summary: 'Tents of cloth, hide and felt, a snow igloo, a stone trullo and a house dug into a grassy bank.' };
export const VARIANTS = {
  'ridge-tent': { label: 'Ridge tent', params: {} },
  'bell-tent': { label: 'Bell tent', params: { type: 'bell', width: 5, height: 3 } },
  tipi: { label: 'Tipi', params: { type: 'tipi', width: 5, height: 6 } },
  yurt: { label: 'Yurt', params: { type: 'yurt', width: 6, height: 2.9 } },
  'safari-tent': { label: 'Safari tent', params: { type: 'safari', width: 4.5, depth: 7, height: 3.2 } },
  marquee: { label: 'Marquee', params: { type: 'marquee', width: 8, depth: 14, height: 4.6 } },
  'black-tent': { label: 'Desert tent', params: { type: 'desert', width: 11, depth: 5, height: 2.5 } },
  igloo: { label: 'Igloo', params: { type: 'igloo', width: 4, height: 2.3 } },
  trullo: { label: 'Trullo', params: { type: 'trullo', width: 5, height: 6 } },
  mound: { label: 'House in a bank', params: { type: 'mound', width: 9, depth: 7, height: 3.4 } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the type.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'cottage', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  type: { type: 'choice', default: 'ridge', options: ['ridge', 'bell', 'tipi', 'yurt', 'safari', 'marquee', 'desert', 'igloo', 'trullo', 'mound'], label: 'Type', affects: 'geometry', describe: 'What it is.' },
  width: { type: 'range', default: 2.6, min: 1.5, max: 16, step: 0.1, unit: 'm', label: 'Width', affects: 'geometry', describe: 'Across the front.' },
  depth: { type: 'range', default: 3.4, min: 1.5, max: 30, step: 0.1, unit: 'm', label: 'Depth', affects: 'geometry', describe: 'Front to back, for those that are not round.' },
  height: { type: 'range', default: 1.9, min: 1.2, max: 9, step: 0.1, unit: 'm', label: 'Height', affects: 'geometry', describe: 'To the ridge or crown.' },
  ropes: { type: 'toggle', default: true, label: 'Guy ropes', affects: 'geometry', describe: 'Ropes and pegs.' },
  seed: { type: 'range', default: 3, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Variation of the pieces.' },
  fabric: zone('fabric', 'Cloth'), trim: zone('trim', 'Bands'), beam: zone('beam', 'Poles'), stone: zone('stone', 'Stone'),
};
export const rig = {};
export const detach = [];
export const night = { inside: { color: '#ffce8a', intensity: 0.8, distance: 6, describe: 'A lamp inside.' } };
const { resolve } = bindPart({ params: () => params, rig: () => rig });
const CLOTH = { ridge: '#c9b98a', bell: '#efe6d2', tipi: '#e8d9b8', yurt: '#f1ede4', safari: '#b9a67c', marquee: '#f7f5ee', desert: '#3b302a', igloo: '#eaf3f8', trullo: '#f5f1e8', mound: '#6f9a4a' };

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, { ...userParams, fabric: userParams.fabric ?? CLOTH[p.type] }), root = new THREE.Group(), K = [], S = [], F = [], M = [], G = [], E = [], Q = [], R = rng(p.seed), W = p.width, D = p.depth, H = p.height, hw = W / 2, hd = D / 2;
  root.name = meta.id;
  const dark = shade(C.fabric, 0.82), pole = C.beam;
  /** a sheet of cloth through a grid of points, seen from both sides; `tone` colours it by strip */
  const sheet = (list, P, nu, nv, tone = () => C.fabric) => {
    for (let i = 0; i < nu; i++) {
      const v = [];
      for (let j = 0; j < nv; j++) { const a = P(i / nu, j / nv), b = P((i + 1) / nu, j / nv), c = P((i + 1) / nu, (j + 1) / nv), d = P(i / nu, (j + 1) / nv); v.push(...a, ...b, ...c, ...a, ...c, ...d); }
      const g = new THREE.BufferGeometry(), w = [];
      for (let q = 0; q < v.length; q += 9) w.push(...v.slice(q, q + 3), ...v.slice(q + 6, q + 9), ...v.slice(q + 3, q + 6));
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...v, ...w]), 3));
      list.push({ g, c: tone(i, nu) });
    }
  };
  const peg = (a, b) => { if (!p.ropes) return; addWire(F, a, b, 0xe8dfc6, 0.008, 4); addWire(F, [b[0], -0.05, b[2]], [b[0] + (b[0] - a[0]) * 0.06, 0.14, b[2] + (b[2] - a[2]) * 0.06], pole, 0.018, 5); };
  const round = (r0, r1, y0, y1, n, tone, gap = 0) => sheet(K, (u, v) => { const a = gap / 2 + u * (2 * Math.PI - gap); return [Math.sin(a) * (r0 + (r1 - r0) * v), y0 + (y1 - y0) * v, Math.cos(a) * (r0 + (r1 - r0) * v)]; }, n, 4, tone);
  if (p.type === 'ridge') {
    const sag = 0.05 * H;
    for (const s of [-1, 1]) sheet(K, (u, v) => [s * hw * (1 - v) + 0, H * v - Math.sin(u * Math.PI) * sag * v - Math.sin(v * Math.PI) * 0.06, -hd + D * u], 6, 5, (i) => (i % 2 ? C.fabric : shade(C.fabric, 0.95)));
    sheet(K, (u, v) => [(-hw + W * u) * (1 - v), H * v, -hd + 0.02], 4, 3, () => dark);
    for (const s of [-1, 1]) sheet(K, (u, v) => { const x = hw * (1 - v) * u; return [s * (hw * (1 - v) - x * 0.55), H * v * 0.98, hd - 0.02 + x * 0.35]; }, 3, 4, () => dark);
    for (const z of [-hd, hd]) { addWire(F, [0, 0, z], [0, H + 0.12, z], pole, 0.025, 6); peg([0, H + 0.05, z], [0, 0, z * 1.55]); }
    for (const s of [-1, 1]) for (const z of [-0.85, 0, 0.85]) peg([s * hw * 0.55, H * 0.45, z * hd], [s * hw * 1.35, 0, z * hd * 1.1]);
    span(S, -hw + 0.1, hw - 0.1, 0.005, 0.03, -hd + 0.1, hd - 0.1, 0x6f7d55);
    span(S, -hw * 0.62, -hw * 0.1, 0.03, 0.12, -hd + 0.5, hd - 0.7, 0x3f7f93); span(S, -hw * 0.58, -hw * 0.14, 0.12, 0.2, -hd + 0.55, -hd + 0.9, 0xe9e2d2);
  } else if (p.type === 'bell') {
    const wall = H * 0.22;
    round(hw, hw * 0.97, 0, wall, 28, () => dark, 0.5); round(hw * 0.99, 0.05, wall, H, 28, (i) => (i % 2 ? C.fabric : shade(C.fabric, 0.96)), 0.32);
    for (let i = 0; i < 28; i++) { const a = (i * Math.PI) / 14; if (Math.abs(((a + Math.PI) % (2 * Math.PI)) - Math.PI) > 0.2) K.push({ g: new THREE.PlaneGeometry(hw * 0.2, 0.18).translate(0, wall - 0.06, hw * 1.0).rotateY(a), c: C.trim }); }
    for (const s of [-1, 1]) sheet(K, (u, v) => [s * (0.16 * hw + 0.42 * u * (1 - v * 0.9)), H * 0.62 * v, hw * (1 - v * 0.6) + 0.12 * u], 3, 4, () => dark);
    addWire(F, [0, 0, 0], [0, H + 0.12, 0], pole, 0.04, 8); addWire(F, [-0.4, 0, hw + 0.05], [0, H * 0.66, hw * 0.45], pole, 0.022, 6); addWire(F, [0.4, 0, hw + 0.05], [0, H * 0.66, hw * 0.45], pole, 0.022, 6);
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) * Math.PI) / 6; peg([Math.sin(a) * hw, wall, Math.cos(a) * hw], [Math.sin(a) * hw * 1.4, 0, Math.cos(a) * hw * 1.4]); }
    addCylinder(S, hw * 0.94, hw * 0.94, 0.03, 28, 0, 0.015, 0, 0xa9754f);
  } else if (p.type === 'tipi') {
    const top = H * 0.8, r1 = 0.2;
    sheet(K, (u, v) => { const g = 0.2 * Math.max(0, 1 - v / 0.36), a = g + u * (2 * Math.PI - 2 * g), r = hw + (r1 - hw) * v; return [Math.sin(a) * r, 0.04 + top * v, Math.cos(a) * r - 0.12 * v]; }, 26, 8, () => C.fabric);
    // the painted bands: earth below, sky above
    for (const [v0, v1, c] of [[0.02, 0.12, C.trim], [0.14, 0.17, 0xb5472f], [0.8, 0.86, 0x3a5f7a]]) sheet(K, (u, v) => { const q = v0 + (v1 - v0) * v, a = 0.18 + u * (2 * Math.PI - 0.36), r = hw + (r1 - hw) * q + 0.012; return [Math.sin(a) * r, 0.04 + top * q, Math.cos(a) * r - 0.12 * q]; }, 24, 1, () => c);
    for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2 + 0.24, r = hw * 0.985; addWire(F, [Math.sin(a) * r, 0, Math.cos(a) * r], [-Math.sin(a) * hw * 0.25, H, -Math.cos(a) * hw * 0.25 - 0.12], pole, 0.032, 5); }
    for (const s of [-1, 1]) sheet(K, (u, v) => [s * (0.14 + 0.5 * u), top * (0.8 + 0.22 * v) + 0.1 * u, hw * 0.2 * (1 - v * 0.4) + 0.12 * u], 2, 3, () => dark);
    K.push({ g: new THREE.CircleGeometry(0.42, 18).scale(1, 1.6, 1).rotateX(-0.36).translate(0, 0.86, hw * 0.84), c: 0x3a2c22 });
    for (let i = 0; i < 7; i++) { const v = 0.38 + i * 0.06, y = 0.04 + top * v, z = hw + (r1 - hw) * v - 0.12 * v + 0.012; addWire(F, [-0.12, y, z], [0.12, y, z], pole, 0.012, 4); }
  } else if (p.type === 'yurt') {
    const wall = Math.min(1.7, H * 0.58), crown = hw * 0.2, n = 36;
    addLathe(K, [[hw + 0.02, 0], [hw + 0.05, wall], [hw + 0.1, wall + 0.03]], n, 0, 0, 0, C.fabric);
    for (let j = 0; j < 5; j++) { const q = (k) => { const v = k / 5; return [hw + 0.1 + (crown - hw - 0.1) * v, wall + (H - wall) * (1 - Math.pow(1 - v, 1.5))]; }; addLathe(K, [q(j), q(j + 1)], n, 0, 0, 0, j % 2 ? C.fabric : shade(C.fabric, 0.95)); }
    for (const y of [0.28, wall * 0.55, wall * 0.92]) addLathe(S, [[hw + 0.03, y], [hw + 0.07, y + 0.02], [hw + 0.07, y + 0.09], [hw + 0.03, y + 0.11]], n, 0, 0, 0, C.painted);
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; K.push({ g: new THREE.CircleGeometry(0.17, 3, Math.PI * 1.167).translate(0, wall - 0.02, hw + 0.085).rotateY(a), c: C.trim }); addWire(F, [Math.sin(a) * (hw + 0.12), wall + 0.02, Math.cos(a) * (hw + 0.12)], [Math.sin(a) * crown, H + 0.02, Math.cos(a) * crown], 0x8b7a5a, 0.014, 4); }
    S.push({ g: new THREE.TorusGeometry(crown, 0.06, 6, 20).rotateX(Math.PI / 2).translate(0, H + 0.03, 0), c: 0xb5472f }); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; addWire(S, [Math.sin(a) * crown, H + 0.03, Math.cos(a) * crown], [-Math.sin(a) * crown, H + 0.03, -Math.cos(a) * crown], 0xb5472f, 0.025, 5); }
    addWire(M, [crown * 0.5, H - 0.1, 0], [crown * 0.5, H + 0.75, 0], C.metal, 0.06, 8);
    const z = hw + 0.06;
    span(S, -0.62, 0.62, 0, wall + 0.12, z - 0.12, z + 0.06, 0xb5472f); span(S, -0.48, -0.01, 0.12, wall - 0.02, z + 0.06, z + 0.1, 0x2f6f8f); span(S, 0.01, 0.48, 0.12, wall - 0.02, z + 0.06, z + 0.1, 0x2f6f8f);
    for (const x of [-0.245, 0.245]) for (const y of [0.45, 1.05]) S.push({ g: new THREE.CircleGeometry(0.14, 4).translate(x, y, z + 0.104), c: 0xe2b23f });
  } else if (p.type === 'safari') {
    const deck = 0.35, wall = 2.05, front = hd - 1.6;
    for (let z = -hd; z < hd - 0.01; z += 0.16) span(S, -hw - 0.3, hw + 0.3, deck - 0.05, deck, z + 0.006, Math.min(hd, z + 0.154), Math.round(z * 100) % 3 ? C.floor : C.floor2);
    for (const x of [-hw, 0, hw]) for (const z of [-hd + 0.2, 0, hd - 0.2]) span(S, x - 0.09, x + 0.09, -0.3, deck - 0.05, z - 0.09, z + 0.09, C.beam);
    span(S, -0.7, 0.7, 0, deck / 2, hd, hd + 0.34, C.floor2);
    for (const s of [-1, 1]) { sheet(K, (u, v) => [s * hw * 0.92, deck + wall * v, -hd + 0.1 + (front + hd - 0.1) * u], 4, 2, (i) => (i % 2 ? C.fabric : dark)); G.push({ g: new THREE.PlaneGeometry(D * 0.36, 0.85).rotateY((s * Math.PI) / 2).translate(s * hw * 0.93, deck + 1.35, (front - hd) / 2), c: 0x4a5548 }); }
    sheet(K, (u, v) => [-hw * 0.92 + W * 0.92 * u, deck + wall * v, -hd + 0.1], 4, 2, () => dark);
    for (const s of [-1, 1]) { sheet(K, (u, v) => [s * (0.55 + (hw * 0.92 - 0.55) * u), deck + wall * v, front], 2, 2, () => C.fabric); sheet(K, (u, v) => [s * (0.5 + 0.12 * Math.sin(u * 9)), deck + wall * v, front + 0.05 + 0.22 * u], 6, 2, () => dark); }
    // the flysheet stands clear of the tent, so air moves between
    const y1 = deck + wall + 0.1, rise = H - y1 + deck;
    for (const s of [-1, 1]) sheet(K, (u, v) => [s * (hw + 0.45) * (1 - v), y1 - 0.12 + rise * v - Math.sin(v * Math.PI) * 0.12, -hd - 0.3 + (D + 0.6) * u], 6, 6, (i) => (i % 2 ? C.fabric : shade(C.fabric, 1.06)));
    for (const z of [-hd + 0.05, front, hd - 0.1]) { addWire(F, [0, deck, z], [0, y1 + rise - 0.1, z], pole, 0.045, 7); for (const s of [-1, 1]) { addWire(F, [s * hw, deck, z], [s * hw, y1 - 0.05, z], pole, 0.04, 7); peg([s * (hw + 0.45), y1 - 0.12, z], [s * (hw + 1.5), 0, z * 1.05]); } }
    for (const s of [-1, 1]) for (const y of [0.5, 0.95]) addBeam(S, [s * (hw + 0.2), deck + y, front], [s * (hw + 0.2), deck + y, hd], 0.05, 0.05, C.beam);
    { const v = 1 - 0.5 / (hw + 0.45); addRod(F, [0.5, y1 - 0.35, front + 0.6], [0.5, y1 - 0.12 + rise * v - Math.sin(v * Math.PI) * 0.12, front + 0.6], 0xe8dfc6, 0.008, 4); E.push({ g: new THREE.SphereGeometry(0.1, 10, 8).translate(0.5, y1 - 0.35, front + 0.6), c: 0xffd9a0 }); }
  } else if (p.type === 'marquee') {
    const wall = H * 0.55, peaks = Math.max(1, Math.round(D / 6)), cell = D / peaks;
    for (let k = 0; k < peaks; k++) {
      const zc = -hd + cell * (k + 0.5);
      for (let q = 0; q < 4; q++) sheet(K, (u, v) => { const a = -1 + 2 * u, [x, z] = [[a * hw, cell / 2], [hw, -a * (cell / 2)], [-a * hw, -cell / 2], [-hw, a * (cell / 2)]][q], f = 1 - v; return [x * f, wall + (H - wall) * Math.pow(v, 1.7), zc + z * f]; }, 6, 7, (i) => (i % 2 ? C.trim : C.fabric));
      addWire(M, [0, 0, zc], [0, H + 0.5, zc], 0xb9c0c2, 0.05, 8); K.push({ g: new THREE.ConeGeometry(0.16, 0.6, 3).rotateZ(-Math.PI / 2).translate(0.32, H + 0.36, zc), c: C.painted });
    }
    for (const [x0, z0, x1, z1] of [[-hw, hd, hw, hd], [hw, hd, hw, -hd], [hw, -hd, -hw, -hd], [-hw, -hd, -hw, hd]]) { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.5); for (let i = 0; i < n; i++) { const m = (i + 0.5) / n, a = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2; K.push({ g: new THREE.CircleGeometry(0.26, 10, Math.PI, Math.PI).rotateY(a + Math.PI).translate(x0 + (x1 - x0) * m, wall + 0.01, z0 + (z1 - z0) * m), c: i % 2 ? C.trim : C.fabric }); K.push({ g: new THREE.CircleGeometry(0.26, 10, Math.PI, Math.PI).rotateY(a).translate(x0 + (x1 - x0) * m, wall + 0.01, z0 + (z1 - z0) * m), c: i % 2 ? C.trim : C.fabric }); } }
    for (const s of [-1, 1]) for (let i = 0; i <= peaks * 2; i++) { const z = -hd + (D * i) / (peaks * 2); addWire(M, [s * hw, 0, z], [s * hw, wall, z], 0xb9c0c2, 0.035, 6); peg([s * hw, wall, z], [s * (hw + 1.4), 0, z]); }
    sheet(K, (u, v) => [-hw + W * u, wall * v, -hd], 8, 1, (i) => (i % 2 ? shade(C.fabric, 0.94) : C.fabric));
    for (const z of [-hd * 0.45, hd * 0.35]) { span(S, -hw * 0.55, hw * 0.55, 0.7, 0.75, z - 0.4, z + 0.4, 0xf4f0e6); for (const s of [-0.48, 0.48]) { const x = s * W * 0.5; span(S, x - 0.04, x + 0.04, 0, 0.7, z - 0.3, z + 0.3, C.beam); span(S, x - 0.03, x + 0.03, 0.32, 0.4, z - 0.86, z + 0.86, C.beam); for (const q of [-0.75, 0.75]) span(S, x - 0.03, x + 0.03, 0, 0.32, z + q - 0.05, z + q + 0.05, C.beam); } for (const q of [-0.75, 0.75]) span(S, -hw * 0.5, hw * 0.5, 0.4, 0.45, z + q - 0.13, z + q + 0.13, C.floor); }
  } else if (p.type === 'desert') {
    const n = Math.max(3, Math.round(W / 3)), P = (u, v) => { const x = -hw + W * u, k = Math.abs(Math.sin(u * n * Math.PI)), lift = (1 - Math.pow(Math.abs(2 * v - 0.9), 1.6)); return [x, Math.max(0.3 + 0.9 * v, 0.7 + (H - 0.7) * Math.max(0, lift) * (0.72 + 0.28 * k)), -hd + D * v]; };
    sheet(K, P, 24, 8, (i) => (i % 6 === 0 ? C.trim : i % 2 ? C.fabric : shade(C.fabric, 1.25)));
    sheet(K, (u, v) => { const t = P(u, 0); return [t[0], t[1] * v, t[2]]; }, 12, 1, (i) => (i % 3 ? shade(C.fabric, 1.5) : 0x9a3b2c));
    for (const u of [0, 1]) sheet(K, (a, v) => { const t = P(u, a); return [t[0], t[1] * v, t[2]]; }, 6, 1, () => shade(C.fabric, 1.35));
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; for (const v of [0.5, 0.98]) { const t = P(u, v); addWire(F, [t[0], 0, t[2]], [t[0], t[1] + 0.03, t[2]], pole, 0.04, 6); } }
    for (let i = 0; i <= n; i++) for (const v of [0, 1]) { const t = P(Math.min(0.999, i / n), v); peg(t, [t[0] * 1.05, 0, t[2] + (v ? 1.9 : -1.6)]); }
    span(S, -hw * 0.9, hw * 0.9, 0.01, 0.05, -hd * 0.8, hd * 0.7, 0x9a3b2c); span(S, -hw * 0.84, hw * 0.84, 0.05, 0.056, -hd * 0.7, hd * 0.6, 0xc98d3f);
    for (let i = 0; i < 6; i++) { const x = -hw * 0.75 + (i * W * 0.75) / 5; span(S, x - 0.4, x + 0.4, 0.05, 0.3, -hd * 0.74, -hd * 0.45, [0xb5472f, 0xe2b23f, 0x2f6f8f][i % 3]); }
  } else if (p.type === 'igloo') {
    // courses of snow blocks leaning inward, each course its own number of blocks
    const rows = 8, r = hw, block = (P, c) => { const v = [], q = (a, b, d, e) => v.push(...P[a], ...P[b], ...P[d], ...P[a], ...P[d], ...P[e]); q(0, 1, 2, 3); q(4, 7, 6, 5); q(3, 2, 6, 7); q(0, 4, 5, 1); q(1, 5, 6, 2); q(0, 3, 7, 4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); S.push({ g, c }); };
    const snow = as(C.fabric, 'snow'), tone = () => shade(snow, 0.94 + R() * 0.08);
    for (let j = 0; j < rows; j++) {
      const q0 = (j / rows) * 1.45, q1 = ((j + 1) / rows) * 1.45, n = Math.max(5, Math.round(16 * Math.cos(q0))), off = R();
      for (let i = 0; i < n; i++) {
        const a0 = ((i + off + 0.012) / n) * Math.PI * 2, a1 = ((i + off + 0.988) / n) * Math.PI * 2, mid = Math.atan2(Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)), e = 0.012;
        if (Math.abs(mid) < 0.3 && j < 2) continue;
        const Q = (rad, a, q) => [Math.sin(a) * rad * Math.cos(q), H * (rad / r) * Math.sin(q), Math.cos(a) * rad * Math.cos(q)], o = r * (0.99 + R() * 0.02), t = r - 0.28;
        block([Q(o, a0, q0 + e), Q(o, a1, q0 + e), Q(o, a1, q1), Q(o, a0, q1), Q(t, a0, q0), Q(t, a1, q0), Q(t, a1, q1), Q(t, a0, q1)], tone());
      }
    }
    addLathe(K, [[r * 0.17, H * 0.975], [r * 0.12, H * 1.0], [0.001, H * 1.012]], 14, 0, 0, 0, snow);
    // the entrance tunnel
    const tw = 0.62, th = 1.05;
    for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI + 0.02, a1 = ((i + 1) / 6) * Math.PI - 0.02, z0 = r * 0.74 + k * 0.42, z1 = z0 + 0.4, Q = (o, a, z) => [Math.cos(a) * (tw + o), Math.sin(a) * (th + o), z];
      block([Q(0.22, a1, z1), Q(0.22, a0, z1), Q(0.22, a0, z0), Q(0.22, a1, z0), Q(0, a1, z1), Q(0, a0, z1), Q(0, a0, z0), Q(0, a1, z0)].map((x) => x), tone());
      const f = [Q(0.22, a0, z1), Q(0.22, a1, z1), Q(0, a1, z1), Q(0, a0, z1)]; if (k === 3) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...f[0], ...f[1], ...f[2], ...f[0], ...f[2], ...f[3]]), 3)); S.push({ g, c: tone() }); }
    }
    addCylinder(S, r * 0.99, r * 1.0, 0.05, 24, 0, 0.02, 0, shade(snow, 0.9));
    // snow banked up round the foot of the walls, a snow knife and a sledge outside
    addLathe(K, [[r + 0.42, 0], [r + 0.26, 0.09], [r + 0.08, 0.22], [r - 0.04, 0.3]], 40, 0, 0, 0, snow, 0.3, Math.PI * 2 - 0.6);
    for (const s of [-1, 1]) { const x = r * 0.9 + 0.75 + s * 0.24, z0 = r * 0.4; addTube(S, [[x, 0.08, z0 - 0.8], [x, 0.08, z0 + 0.5], [x, 0.2, z0 + 0.78], [x, 0.42, z0 + 0.86]], 0.026, as(0x8a6b45, 'wood-old'), 20, 6); addBeam(S, [x, 0.08, z0 - 0.75], [x, 0.85, z0 - 0.95], 2 * stout(0.0175), 2 * stout(0.0175), as(0x8a6b45, 'wood-old')); }
    for (let i = 0; i < 9; i++) span(S, r * 0.9 + 0.46, r * 0.9 + 1.04, 0.2, 0.225, r * 0.4 - 0.72 + i * 0.15, r * 0.4 - 0.63 + i * 0.15, as(0x9a7b52, 'wood-old')); addWire(S, [r * 0.9 + 0.5, 0.82, r * 0.4 - 0.94], [r * 0.9 + 1.0, 0.82, r * 0.4 - 0.94], as(0x8a6b45, 'wood-old'), 0.02, 7);
  } else if (p.type === 'trullo') {
    const wall = H * 0.36, far = NOW.detail === 'far', rows = Math.round((H - wall) / (far ? 0.34 : 0.115)), top = 0.16, slab = as(0xa8a18e, 'rock-sea');
    addLathe(K, [[hw + 0.12, 0], [hw + 0.12, 0.35], [hw, 0.4], [hw - 0.06, wall]], 26, 0, 0, 0, C.fabric);
    for (let j = 0; j < rows; j++) { const v = j / rows, r = (hw + 0.14) * Math.pow(1 - v, 0.86) + top * v, y = wall + (H - 0.5 - wall) * v, n = Math.max(far ? 6 : 9, Math.round(r * (far ? 5 : 13))), h = (H - 0.5 - wall) / rows; for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * Math.PI * 2, w = (2 * Math.PI * r) / n; S.push({ g: new THREE.BoxGeometry(w * 0.95, h * 1.08, 0.24).translate(0, y + h / 2, r - 0.12 + R() * 0.03).rotateY(a), c: shade(slab, 0.82 + R() * 0.3) }); } }
    addLathe(K, [[0.26, H - 0.62], [0.2, H - 0.3], [0.07, H - 0.25], [0.18, H - 0.1], [0.12, H + 0.06], [0.001, H + 0.1]], 14, 0, 0, 0, C.fabric);
    const z = hw - 0.02;
    span(S, -0.75, 0.75, 0, 2.2, z - 0.3, z + 0.2, C.fabric); S.push({ g: new THREE.CylinderGeometry(0.75, 0.75, 0.5, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 2.2, z - 0.05), c: C.fabric });
    span(S, -0.45, 0.45, 0, 2, z + 0.2, z + 0.23, C.door); for (let i = 0; i < 4; i++) span(S, -0.45 + i * 0.225 + 0.01, -0.45 + (i + 1) * 0.225 - 0.01, 0.02, 1.98, z + 0.23, z + 0.25, shade(C.door, 0.92 + (i % 3) * 0.08)); addWire(M, [0.32, 0.98, z + 0.25], [0.32, 1.12, z + 0.29], C.metal, 0.012, 6);
    for (const s of [-1, 1]) { const a = s * 1.15; S.push({ g: new THREE.BoxGeometry(0.55, 0.65, 0.1).translate(0, wall * 0.6, hw - 0.02).rotateY(a), c: C.trim }); { const q = pane([[-0.21, wall * 0.6 - 0.26], [0.21, wall * 0.6 - 0.26], [0.21, wall * 0.6 + 0.26], [-0.21, wall * 0.6 + 0.26]], hw + 0.04, C.glass); q.g.rotateY(a); Q.push(q); } }
  } else mound();
  return assemble(root, [['cloth', K, SMOOTH], ['solid', S, MAT], ['poles', F, MAT], ['metal', M, METAL], ['glass', G, GLASS], ['pane', Q, PANE], ['lamp', E, EMIT]], p.mergeForProduction);

  /** a bank of turf over the rooms, cut off straight at the front by a stone face with a round door and round windows */
  function mound() {
    const face = hd * 0.55, turf = as(C.fabric, 'grass-meadow'), nu = 44, nv = 12, top = H + 0.45, hill = (a, q) => { const k = Math.cos(q), x = Math.sin(a) * hw * 1.5 * k, z = Math.cos(a) * hd * 1.4 * k; return [x, top * Math.sin(q) * (1 + 0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 5)), Math.min(z, face - 0.3)]; };
    { const v = [], f = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) v.push(...hill((i / nu) * Math.PI * 2, (j / nv) * (Math.PI / 2))); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; f.push(a, b, d, a, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(f); g.computeVertexNormals(); K.push({ g, c: turf }); }
    const high = (x) => Math.max(0, top * Math.sqrt(Math.max(0, 1 - (x / (hw * 1.5)) ** 2 - (face / (hd * 1.4)) ** 2))) * (1 + 0.02 * Math.sin(x)), wide = hw * 1.5 * Math.sqrt(1 - (face / (hd * 1.4)) ** 2) * 0.985, wx = hw * 0.62;
    // the stone face, cut round the door and the windows
    const cells = 22, o = Array.from({ length: cells }, (_, i) => { const x0 = -wide + (2 * wide * i) / cells, x1 = -wide + (2 * wide * (i + 1)) / cells; return [[x0, -0.15], [x1, -0.15], [x1, Math.max(0.02, high(x1) + 0.16)], [x0, Math.max(0.02, high(x0) + 0.16)]]; }), circle = (cx, cy, r, n = 28) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + 0.01; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
    const T = [], holes = [circle(0, 1.0, 1.14), circle(-wx, 1.3, 0.56), circle(wx, 1.3, 0.56)]; core(T, o, holes, -0.34, -0.04, C.mortar); skin(T, 'rubble', 1, -0.04, o, holes, [C.stone, C.stone2, C.stone3, C.trim], 1.3, p.seed);
    for (let i = 0; i < cells; i++) { const x0 = -wide + (2 * wide * i) / cells, x1 = -wide + (2 * wide * (i + 1)) / cells; prism(T, [[x0 + 0.004, Math.max(0, high(x0) + 0.14)], [x1 - 0.004, Math.max(0, high(x1) + 0.14)], [x1 - 0.004, Math.max(0.05, high(x1) + 0.25)], [x0 + 0.004, Math.max(0.05, high(x0) + 0.25)]], -0.38, 0.08, shade(C.quoin, 0.94 + R() * 0.12), 2); }
    // rings of cut stone or oak round the openings
    const oak = as(C.beam, 'wood-old'), hoop = (cx, cy, r, w, z0, z1, n, c) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.008, b = ((i + 1) / n) * Math.PI * 2 - 0.008, Q = (t, k) => [cx + Math.cos(t) * k, cy + Math.sin(t) * k]; prism(T, [Q(a, r), Q(a, r + w), Q(b, r + w), Q(b, r)], z0, z1, shade(c, 0.94 + (i % 3) * 0.05), 2); } };
    hoop(0, 1.0, 1.0, 0.19, -0.2, 0.09, 22, C.quoin); for (const s of [-1, 1]) hoop(s * wx, 1.3, 0.47, 0.11, -0.12, 0.08, 16, oak);
    moved(T, new THREE.Matrix4().makeTranslation(0, 0, face + 0.02)); S.push(...T);
    // the round door: boards behind an iron-bound rim, long hinges, a brass knob in the middle
    const D0 = [], door = circle(0, 1.0, 1.0, 40), paint = as(C.door, 'wood-painted'); for (let i = 0; i < 9; i++) { const x0 = -1 + (2 * i) / 9, x1 = -1 + (2 * (i + 1)) / 9, y = (x) => Math.sqrt(Math.max(0, 1 - x * x)); prism(D0, [[x0 + 0.004, 1 - y(x0)], [x1 - 0.004, 1 - y(x1)], [x1 - 0.004, 1 + y(x1)], [x0 + 0.004, 1 + y(x0)]].filter((q, k, all) => k === 0 || Math.hypot(q[0] - all[k - 1][0], q[1] - all[k - 1][1]) > 0.01), -0.03, 0.03, shade(paint, 0.94 + (i % 3) * 0.05), 1); } for (let i = 0; i < 40; i++) { const [a, b] = [door[i], door[(i + 1) % 40]], k = (q) => [q[0] * 0.93, 1 + (q[1] - 1) * 0.93]; prism(D0, [a, b, k(b), k(a)], -0.03, 0.05, shade(paint, 0.85), 2); }
    moved(D0, new THREE.Matrix4().makeTranslation(0, 0, face - 0.02)); S.push(...D0);
    for (const y of [0.62, 1.38]) { const e = Math.sqrt(1 - (y - 1) ** 2); span(M, -e + 0.03, 0.42, y - 0.035, y + 0.035, face + 0.01, face + 0.03, C.metal); M.push({ g: new THREE.TorusGeometry(0.08, 0.016, 6, 16, Math.PI * 1.5).rotateZ(-2.35).translate(0.48, y, face + 0.02), c: C.metal }); for (let x = -e + 0.12; x < 0.4; x += 0.19) M.push({ g: new THREE.SphereGeometry(0.018, 8, 5).scale(1, 1, 0.6).translate(x, y, face + 0.034), c: C.metal }); }
    addLathe(M, [[0.09, 0], [0.09, 0.012], [0.03, 0.022], [0.028, 0.05], [0.066, 0.075], [0.07, 0.11], [0.04, 0.138], [0.001, 0.145]], 20, 0, 0, 0, 0xd9a93f); moved(M, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 1.0, face + 0.01), M.length - 1);
    for (const s of [-1, 1]) {
      const x = s * wx, y = 1.3; Q.push(pane(circle(x, y, 0.47), face - 0.05, C.glass)); addBeam(S, [x - 0.47, y, face - 0.03], [x + 0.47, y, face - 0.03], 0.045, 0.05, oak); addBeam(S, [x, y - 0.47, face - 0.03], [x, y + 0.47, face - 0.03], 0.045, 0.05, oak);
      span(S, x - 0.62, x + 0.62, 0.46, 0.7, face + 0.06, face + 0.34, oak); span(S, x - 0.58, x + 0.58, 0.68, 0.705, face + 0.1, face + 0.3, C.soil); for (const e of [-0.45, 0.45]) addBeam(S, [x + e, 0.47, face + 0.3], [x + e, 0.18, face + 0.04], 0.05, 0.05, oak); for (let i = 0; i < 6; i++) addPlant(K, i % 3 ? 'flower' : 'bush', x - 0.48 + i * 0.19, 0.69, face + 0.2 + (R() - 0.5) * 0.06, 0.28 + R() * 0.08, R, [C.leaf, C.leaf2, C.leaf3], [0xd8543f, 0xf0ece0, 0xe8b23a][i % 3]);
    }
    // a lantern by the door, a flagged path, and a stone chimney coming out of the grass
    addRod(M, [1.32, 1.95, face - 0.02], [1.32, 1.95, face + 0.34], C.metal, 0.012, 6); addRod(M, [1.32, 1.95, face + 0.32], [1.32, 1.84, face + 0.32], C.metal, 0.012, 6); span(M, 1.24, 1.4, 1.83, 1.83 + 2 * stout(0.015), face + 0.24, face + 0.4, C.metal); span(M, 1.24, 1.4, 1.62 - 2 * stout(0.01), 1.62, face + 0.24, face + 0.4, C.metal); E.push({ g: new THREE.BoxGeometry(0.11, 0.2, 0.11).translate(1.32, 1.725, face + 0.32), c: 0xffd9a0 });
    for (let i = 0; i < 6; i++) { const w = 0.62 + R() * 0.2, x = (R() - 0.5) * 0.25; prism(S, [[x - w, 0], [x - w * 0.3, -0.03], [x + w, 0.02], [x + w * 0.96, 0.44], [x - w * 0.95, 0.46]].map(([a, b]) => [a, b]), 0, 0.055, shade(as(C.stone, 'rock-sandstone'), 0.9 + R() * 0.16), 2); moved(S, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0, face + 0.66 + i * 0.52), S.length - 1); }
    { const x = hw * 0.42, z = -0.2, foot = top * 0.72, h = top + 0.95, B = []; for (const [w, ry] of [[0.62, 0], [0.62, Math.PI / 2], [0.62, Math.PI], [0.62, -Math.PI / 2]]) { const b = B.length; skin(B, 'rubble', 1, w / 2 - 0.05, [[[-w / 2, foot], [w / 2, foot], [w / 2, h], [-w / 2, h]]], [], [C.stone, C.stone2, C.stone3, C.trim], 1, 4); moved(B, new THREE.Matrix4().makeRotationY(ry), b); } span(B, -0.37, 0.37, h, h + 0.09, -0.37, 0.37, C.quoin); addLathe(B, [[0.13, 0], [0.11, 0.05], [0.1, 0.3], [0.13, 0.34], [0.13, 0.38], [0.1, 0.38]], 14, 0, h + 0.09, 0, as(0xb5653f, 'plaster-clay')); S.push(...moved(B, new THREE.Matrix4().makeTranslation(x, 0, z))); }
    // long grass and flowers over the bank, bushes where it meets the ground
    const out = (a, q) => { const e = 0.02, A = hill(a, q), B = hill(a + e, q), Q = hill(a, q + e), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [Q[0] - A[0], Q[1] - A[1], Q[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return [A, n.map((k) => k / l)]; }, wild = () => { for (let k = 0; k < 20; k++) { const a = R() * Math.PI * 2, q = Math.asin(R() * 0.98); if (hill(a, q)[2] < face - 0.15) return [a, q]; } return [Math.PI, 0.8]; }, greens = [0x6f8f45, 0x86a055, 0x5f7d3c, 0x98a85e];
    for (let i = 0; i < 150; i++) { const [q] = out(...wild()); addPlant(K, 'grass', q[0], q[1] - 0.02, q[2], 0.2 + R() * 0.2, R, greens); }
    for (let i = 0; i < 46; i++) { const [q] = out(...wild()); addPlant(K, 'flower', q[0], q[1] - 0.02, q[2], 0.2 + R() * 0.14, R, greens, [0xf3f0e6, 0xe8c23f, 0xc96a9a, 0x8a6fc0][i % 4]); }
    addSprigs(K, 90, () => out(...wild()), 0.09, R, greens);
    for (const [x, z, k] of [[-wide * 0.94, face + 0.35, 0.8], [wide * 0.94, face + 0.3, 0.95], [-wide * 0.72, face + 0.4, 0.55], [wide * 0.76, face + 0.42, 0.5]]) addPlant(K, 'bush', x, 0, z, k, R, greens, R() < 0.5 ? 0xe88fb0 : 0xf0ece0);
  }
}
export default createAsset;
