/*
 * Glasshouse: greenhouses for growing. A greenhouse on a low brick wall with benches of pot plants, a polytunnel with
 * beds of vegetables, a conservatory to sit in, and a palm house with a raised lantern along its roof.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addCylinder, addLathe, addRod, addTube, addWire, as, assemble, BASE, bindPart, CLEAR, COLORWAYS, core, covered, FILM, MAT, METAL, moved, place, rectPoly, rng, skin, SMOOTH, span, zonesFor } from './kit.mjs';
import { addPlant } from './lib/green.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'glasshouse', name: 'Glasshouse', category: 'Garden', summary: 'A greenhouse, a polytunnel, a conservatory or a palm house, planted inside.' };
export const VARIANTS = {
  greenhouse: { label: 'Greenhouse', params: {} },
  polytunnel: { label: 'Polytunnel', params: { type: 'polytunnel', width: 5.5, depth: 14, colorway: 'coastal' } },
  conservatory: { label: 'Conservatory', params: { type: 'conservatory', width: 5, depth: 4.5, eaves: 2.3, wall: 0.6 } },
  'palm-house': { label: 'Palm house', params: { type: 'palmHouse', width: 11, depth: 20, eaves: 3.4, wall: 0.9, colorway: 'limestone', frame: '#f4f5f0', trim: '#f4f5f0' } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'heritage-brick', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  type: { type: 'choice', default: 'greenhouse', options: ['greenhouse', 'polytunnel', 'conservatory', 'palmHouse'], label: 'Type', affects: 'geometry', describe: 'What it is.' },
  width: { type: 'range', default: 4, min: 2.5, max: 16, step: 0.25, unit: 'm', label: 'Width', affects: 'geometry', describe: 'Across the gable.' },
  depth: { type: 'range', default: 7, min: 2.5, max: 32, step: 0.5, unit: 'm', label: 'Length', affects: 'geometry', describe: 'Along the ridge.' },
  eaves: { type: 'range', default: 1.9, min: 1.4, max: 5, step: 0.1, unit: 'm', label: 'Eaves', affects: 'geometry', describe: 'Height of the glass sides.' },
  wall: { type: 'range', default: 0.7, min: 0, max: 1.2, step: 0.05, unit: 'm', label: 'Low wall', affects: 'geometry', describe: 'Height of the wall the glass stands on.' },
  planted: { type: 'toggle', default: true, label: 'Planted', affects: 'geometry', describe: 'Benches, beds and plants inside.' },
  seed: { type: 'range', default: 4, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Variation of the plants.' },
  frame: zone('frame', 'Frame'), trim: zone('trim', 'Glazing bars'), clad: zone('clad', 'Low wall'), glass: zone('glass', 'Glass'),
};
export const rig = {};
export const detach = [];
export const night = { inside: { color: '#e8f2d0', intensity: 0.6, distance: 8, describe: 'Growing lamps.' } };
const { resolve } = bindPart({ params: () => params, rig: () => rig });
const POT = 0xb5653f, BLOOMS = [0xd8543f, 0xe8b23a, 0xd46a9a, 0xf0ece0, 0x8a5fb0];

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), F = [], G = [], S = [], L = [], M = [], K = [], R = rng(p.seed), W = p.width, D = p.depth, hw = W / 2, hd = D / 2;
  root.name = meta.id;
  const greens = [C.leaf, C.leaf2, C.leaf3, 0x4f7a3c], frame = as(C.frame, 'wood-painted'), bar = as(C.trim, 'wood-painted');
  const pane = (pts, c = C.glass) => { const v = []; for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); G.push({ g, c }); };
  const terracotta = (x, y, z, r, h) => addLathe(S, [[r * 0.68, 0], [r * 0.95, h * 0.78], [r * 1.08, h * 0.78], [r * 1.08, h], [r * 0.92, h], [r * 0.88, h * 0.88], [0, h * 0.88]], 14, x, y, z, as(POT, 'plaster-clay'));
  const wood = covered('verticalWood', C.beam);
  if (p.type === 'polytunnel') tunnel(); else glass();
  return assemble(root, [['frame', F, MAT], ['wall', S, MAT], ['metal', M, METAL], ['round', K, SMOOTH], ['plants', L, SMOOTH], ['glass', G, p.type === 'polytunnel' ? FILM : CLEAR]], p.mergeForProduction);

  function tunnel() {
    // steel hoops in the ground, film stretched over them and buried along both sides
    const n = Math.max(3, Math.round(D / 1.8)), arc = 16, H = Math.min(3.1, W * 0.5), P = (i, z, o = 0) => { const a = Math.PI * (i / arc); return [-Math.cos(a) * (hw + o), Math.pow(Math.sin(a), 0.75) * (H + o), z]; }, steel = 0xb4bcbd;
    for (let j = 0; j <= n; j++) { const z = -hd + (D * j) / n; addTube(M, Array.from({ length: arc + 1 }, (_, i) => P(i, z)), 0.022, steel, 28, 6); if (j % 2 === 0 && j) { const y = H * 0.74, x = hw * Math.sqrt(Math.max(0, 1 - 0.74 ** (2 / 0.75))); addWire(M, [-x, y, z], [x, y, z], steel, 0.016, 6); } }
    for (let j = 0; j < n; j++) for (let i = 0; i < arc; i++) { const z0 = -hd + (D * j) / n, z1 = -hd + (D * (j + 1)) / n, m = (z0 + z1) / 2, q = [P(i, z0, 0.02), P(i, m, -0.015), P(i, z1, 0.02), P(i + 1, z1, 0.02), P(i + 1, m, -0.015), P(i + 1, z0, 0.02)], film = 0xe6eeec; pane([q[0], q[1], q[4], q[5]], film); pane([q[1], q[2], q[3], q[4]], film); }
    addWire(M, [0, H - 0.02, -hd], [0, H - 0.02, hd], steel, 0.018, 6);
    for (const z of [-hd, hd]) { // the ends: film on a timber doorway
      const dw = 0.75, dh = 2.05, side = (s) => { const v = [[s * dw, 0, z]]; for (let i = 0; i <= arc / 2; i++) { const q = P(s < 0 ? i : arc - i, z); if (Math.abs(q[0]) > dw) v.push(q); } v.push([s * dw, P(arc / 2, z)[1] * 0.985, z]); return s < 0 ? v : v.reverse(); };
      pane(side(-1), 0xe6eeec); pane(side(1), 0xe6eeec); pane([[-dw, dh, z], [dw, dh, z], [dw, H * 0.985, z], [-dw, H * 0.985, z]], 0xe6eeec);
      for (const s of [-1, 1]) addBeam(F, [s * dw, 0, z], [s * dw, H * 0.97, z], 0.09, 0.07, wood);
      addBeam(F, [-dw, dh, z], [dw, dh, z], 0.09, 0.07, wood);
      // two sliding doors of slats and film, one pushed open at the front
      const o = z > 0 ? 0.6 : 0; for (const s of [-1, 1]) { const x = s * (dw / 2 + o), zz = z + Math.sign(z) * 0.06; for (const q of [-1, 1]) addBeam(F, [x + q * dw * 0.46, 0.05, zz], [x + q * dw * 0.46, dh, zz], 0.07, 0.04, wood); for (const y of [0.09, 0.75, dh - 0.04]) addBeam(F, [x - dw * 0.5, y, zz], [x + dw * 0.5, y, zz], 0.08, 0.035, wood); pane([[x - dw * 0.46, 0.05, zz], [x + dw * 0.46, 0.05, zz], [x + dw * 0.46, dh, zz], [x - dw * 0.46, dh, zz]], 0xe6eeec); }
      addBeam(F, [-dw * 2.1, dh + 0.05, z + Math.sign(z) * 0.06], [dw * 2.1, dh + 0.05, z + Math.sign(z) * 0.06], 0.08, 0.05, wood);
    }
    for (const s of [-1, 1]) span(F, s * hw - 0.03, s * hw + 0.03, 0, 0.18, -hd, hd, wood);
    span(S, -hw, hw, 0, 0.03, -hd, hd, as(0x6b5641, 'soil-forest')); span(S, -0.42, 0.42, 0.03, 0.05, -hd, hd, as(0xa58a66, 'forest-floor'));
    if (!p.planted) return;
    for (const s of [-1, 1]) {
      const x0 = 0.5, x1 = hw - 0.35, w = x1 - x0; if (w < 0.6) continue;
      span(S, Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), 0.03, 0.21, -hd + 0.4, hd - 0.4, as(0x5b4634, 'soil-farm'));
      for (const x of [x0, x1]) span(F, s * x - 0.022, s * x + 0.022, 0.03, 0.26, -hd + 0.38, hd - 0.38, wood);
      for (const z of [-hd + 0.38, hd - 0.38]) span(F, Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), 0.03, 0.26, z - 0.022, z + 0.022, wood);
      // tomatoes on canes at the back, lettuces, carrots and flowers in rows in front
      for (let z = -hd + 0.7; z < hd - 0.6; z += 0.62) { const x = s * (x1 - 0.3), h = 1.25 + R() * 0.35; addWire(F, [x, 0.2, z], [x, 1.95, z], as(0xc9b67c, 'bamboo-dry'), 0.012, 5); addPlant(L, 'vine', x, 0.2, z, h, R, greens, R() < 0.75 ? 0xd2402c : 0xe0a02c); }
      addWire(F, [s * (x1 - 0.3), 1.8, -hd + 0.6], [s * (x1 - 0.3), 1.8, hd - 0.6], 0x9a8a5a, 0.006, 4);
      const rows = Math.max(1, Math.floor((w - 0.55) / 0.32)); for (let k = 0; k < rows; k++) for (let z = -hd + 0.65; z < hd - 0.55; z += 0.31) { const crop = Math.floor((z + hd) / (D / 3.02) + k) % 3; addPlant(L, ['rosette', 'grass', 'rosette'][crop], s * (x0 + 0.22 + k * 0.32), 0.2, z, [0.17, 0.26, 0.15][crop] * (0.85 + R() * 0.3), R, crop === 2 ? [0x7d3b46, 0x8a4a4a, 0x6b7a3a] : [0x8fb553, 0x7ba548, 0xa3c265]); }
    }
    // a watering can left on the path
    addLathe(M, [[0.11, 0], [0.12, 0.02], [0.12, 0.24], [0.1, 0.27]], 14, 0.2, 0.05, hd - 1.4, 0x5f7d6a); addWire(M, [0.31, 0.1, hd - 1.4], [0.55, 0.36, hd - 1.4], 0x5f7d6a, 0.018, 6); addTube(M, [[0.1, 0.27, hd - 1.4], [0.02, 0.45, hd - 1.4], [0.2, 0.5, hd - 1.4], [0.32, 0.3, hd - 1.4]], 0.01, 0x5f7d6a, 14, 5);
  }

  function glass() {
    const palm = p.type === 'palmHouse', room = p.type === 'conservatory', hip = room || palm, y0 = p.wall, y1 = p.eaves, step = palm ? 0.9 : 0.62, n = Math.max(2, Math.round(D / step)), m = Math.max(2, 2 * Math.round(W / step / 2)), doorW = palm ? 1.0 : room ? 0.85 : 0.6, doorH = Math.min(palm ? 2.6 : 2.1, y1 - 0.02);
    // the low wall and its coping, open at the door
    const wall = (len, x, z, ry, style = palm ? 'ashlar' : 'brick') => { if (y0 < 0.1 || len < 0.05) return; const T = [], o = [rectPoly(-len / 2, len / 2, 0, y0)]; core(T, o, [], -0.1, 0.1, C.mortar); for (const s of [-1, 1]) skin(T, style, s, s * 0.1, o, [], palm ? [C.stone, C.stone2, C.stone3, C.trim] : [C.clad, C.clad2, C.clad3, C.trim], 1, 3); span(T, -len / 2 - 0.02, len / 2 + 0.02, y0, y0 + 0.055, -0.15, 0.15, C.quoin); span(T, -len / 2, len / 2, 0, 0.16, -0.135, 0.135, C.quoin); S.push(...moved(T, place(x, 0, z, ry))); };
    for (const s of [-1, 1]) wall(D + 0.2, s * hw, 0, s * Math.PI / 2);
    wall(W - 0.2, 0, -hd, Math.PI); for (const s of [-1, 1]) wall(hw - doorW - 0.1, s * (hw + doorW - 0.1) / 2, hd, 0);
    // the roof's outline from the eaves to the ridge: straight, or a bow with an upright lantern and a second bow over it
    const line = palm ? [...Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * 1.12; return [hw * (1 - (1 - Math.cos(a)) * 1.02), y1 + hw * 0.62 * Math.sin(a) / Math.sin(1.12)]; })] : [[hw, y1], [0, y1 + hw * (hip ? 0.6 : 0.72)]];
    if (palm) { const [x, y] = line.at(-1), up = 0.95, r = hw * 0.34; line.push([x, y + up]); for (let i = 1; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); line.push([x * Math.cos(a), y + up + r * Math.sin(a)]); } }
    const steps = line.length - 1, top = line.at(-1)[1], end = (x) => (hip ? Math.max(0, hd - (hw - x)) : hd), rib = palm ? 0.045 : 0.034, deep = palm ? 0.09 : 0.055;
    // a bar down a slope between two heights, stopped where a hip cuts it
    const slope = (make, z, a, b, za, zb, w, d, c) => { const t = Math.abs(z) <= zb + 1e-4 ? 1 : (za - Math.abs(z)) / (za - zb); if (t < 0.03) return; const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; addBeam(F, make(a[0], a[1], z), make(q[0], q[1], z), w, d, c); };
    for (const s of [-1, 1]) {
      const at = (x, y, z) => [s * x, y, z];
      for (let i = 0; i <= n; i++) { const z = -hd + (D * i) / n, main = i % 4 === 0; addBeam(F, [s * hw, y0, z], [s * hw, y1, z], main ? rib * 1.7 : rib, main ? 0.09 : deep, main ? frame : bar); for (let j = 0; j < steps; j++) slope(at, z, line[j], line[j + 1], end(line[j][0]), end(line[j + 1][0]), main ? rib * 1.4 : rib, main ? deep * 1.5 : deep, main ? frame : bar); }
      pane([[s * hw, y0, -hd], [s * hw, y0, hd], [s * hw, y1, hd], [s * hw, y1, -hd]]);
      for (let j = 0; j < steps; j++) { const a = line[j], b = line[j + 1], za = end(a[0]), zb = end(b[0]); pane([[s * a[0], a[1], -za], [s * a[0], a[1], za], [s * b[0], b[1], zb], [s * b[0], b[1], -zb]]); if (j) addBeam(F, [s * a[0], a[1], -za], [s * a[0], a[1], za], palm ? 0.07 : 0.05, 0.07, frame); }
      // panes lap one over the next
      if (!palm) { const [a, b] = line, run = Math.hypot(a[0] - b[0], a[1] - b[1]), laps = Math.floor(run / 0.5); for (let k = 1; k < laps; k++) { const t = k / laps, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = end(x); addBeam(F, [s * x, y + 0.012, -z], [s * x, y + 0.012, z], 0.006, 0.01, 0xdfe9ea); } }
      if (y1 - y0 > 1.4) addBeam(F, [s * hw, y0 + (y1 - y0) * 0.55, -hd], [s * hw, y0 + (y1 - y0) * 0.55, hd], 0.04, 0.05, bar);
      addBeam(F, [s * hw, y0 + 0.08, -hd], [s * hw, y0 + 0.08, hd], 0.09, 0.07, frame); addBeam(F, [s * hw, y1, -hd - 0.03], [s * hw, y1, hd + 0.03], 0.11, 0.1, frame);
      // gutters, and a pipe into a water butt
      addTube(M, [[s * (hw + 0.1), y1 - 0.02, -hd - 0.08], [s * (hw + 0.1), y1 - 0.02, 0], [s * (hw + 0.1), y1 - 0.02, hd + 0.08]], 0.042, frame & 0xffffff, 4, 8);
      for (const z of [-hd, hd]) addBeam(F, [s * hw, 0.05, z], [s * hw, y1 + 0.02, z], palm ? 0.2 : 0.11, palm ? 0.2 : 0.11, frame);
    }
    if (!palm) { const x = hw + 0.42, z = -hd + 0.5; addTube(M, [[hw + 0.1, y1 - 0.05, z], [hw + 0.16, y1 - 0.3, z], [x, y1 - 0.42, z], [x, 1.0, z]], 0.032, C.metal, 16, 8); addLathe(K, [[0.24, 0], [0.29, 0.3], [0.29, 0.62], [0.25, 0.95], [0.27, 0.97], [0.27, 1.0], [0.05, 1.03]], 20, x, 0.06, z, 0x35503f); for (const y of [0.24, 0.72]) K.push({ g: new THREE.TorusGeometry(0.29, 0.012, 5, 24).rotateX(Math.PI / 2).translate(x, y + 0.06, z), c: 0x2a3f33 }); addWire(M, [x, 0.22, z + 0.27], [x, 0.22, z + 0.36], 0xb08d4a, 0.018, 8); }
    const ridge = end(0); addBeam(F, [0, top + 0.03, -ridge - 0.02], [0, top + 0.03, ridge + 0.02], 0.08, 0.15, frame);
    // a crest of little spikes along the ridge, and a finial at each end
    if (hip) for (let i = 0, q = Math.max(4, Math.round((2 * ridge) / 0.22)); i <= q; i++) addLathe(F, [[0.014, 0], [0.026, 0.05], [0.012, 0.08], [0.02, 0.11], [0.001, 0.16]], 6, 0, top + 0.09, -ridge + (2 * ridge * i) / q, frame);
    for (const z of [-ridge, ridge]) addLathe(F, [[0.05, 0], [0.05, 0.08], [0.025, 0.12], [0.06, 0.2], [0.05, 0.26], [0.018, 0.3], [0.012, 0.42], [0.001, palm ? 0.95 : 0.55]].map(([r, y]) => [r * (palm ? 1.6 : 1), y * (palm ? 1.4 : 1)]), 12, 0, top + 0.08, z, frame);
    for (const z of [-hd, hd]) {
      const s = Math.sign(z), front = s > 0, high = (x) => { if (hip) return y1; return y1 + (top - y1) * (1 - Math.abs(x) / hw); };
      addBeam(F, [-hw, y1, z], [hw, y1, z], 0.11, 0.1, frame); if (front) { addBeam(F, [-hw, y0 + 0.08, z], [-doorW, y0 + 0.08, z], 0.09, 0.07, frame); addBeam(F, [doorW, y0 + 0.08, z], [hw, y0 + 0.08, z], 0.09, 0.07, frame); } else addBeam(F, [-hw, y0 + 0.08, z], [hw, y0 + 0.08, z], 0.09, 0.07, frame);
      for (let i = 1; i < m; i++) { const x = -hw + (W * i) / m; if (front && Math.abs(x) < doorW + 0.05) { if (high(x) > doorH + 0.15) addBeam(F, [x, doorH, z], [x, high(x), z], rib, deep, bar); } else addBeam(F, [x, y0, z], [x, high(x), z], rib, deep, bar); }
      if (!hip) for (const q of [-1, 1]) addBeam(F, [q * hw * 1.03, y1 - 0.02, z + s * 0.03], [0, top + 0.05, z + s * 0.03], 0.13, 0.045, frame);
      const sides = front ? [[-hw, -doorW], [doorW, hw]] : [[-hw, hw]]; for (const [a, b] of sides) pane([[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]]);
      if (front) pane([[-doorW, doorH, z], [doorW, doorH, z], [doorW, y1, z], [-doorW, y1, z]]);
      if (!hip) pane([[-hw, y1, z], [hw, y1, z], [0, top, z]]);
      else for (let j = 0; j < steps; j++) {
        const a = line[j], b = line[j + 1], za = s * end(a[0]), zb = s * end(b[0]);
        if (a[0] > hd + hw) continue;
        pane([[-a[0], a[1], za], [a[0], a[1], za], [b[0], b[1], zb], [-b[0], b[1], zb]]); if (j) addBeam(F, [-a[0], a[1], za], [a[0], a[1], za], palm ? 0.07 : 0.05, 0.07, frame);
        for (const q of [-1, 1]) addBeam(F, [q * a[0], a[1], za], [q * b[0], b[1], zb], palm ? 0.1 : 0.075, palm ? 0.12 : 0.08, frame);
        for (let i = 1; i < m; i++) { const x = -hw + (W * i) / m; if (Math.abs(x) >= a[0]) continue; const t = Math.abs(x) <= b[0] ? 1 : (a[0] - Math.abs(x)) / (a[0] - b[0]); if (t > 0.03) addBeam(F, [x, a[1], za], [x, a[1] + (b[1] - a[1]) * t, za + (zb - za) * t], rib, deep, bar); }
      }
    }
    // roof lights propped open along the ridge
    if (!palm) { const [a, b] = line, L2 = Math.hypot(a[0], b[1] - a[1]), tilt = Math.atan2(b[1] - a[1], a[0]), w = (D / n) * 2 - 0.03, count = Math.max(1, Math.round(ridge / 1.6)); for (const s of [-1, 1]) for (let k = 0; k < count; k++) { const z = -ridge + ((k + 0.5) * 2 * ridge) / count, open = (k + (s > 0 ? 1 : 0)) % 2 ? 0.32 : 0.03, h = Math.min(0.75, L2 * 0.36), e = tilt - open, X = (q) => [s * (0.05 + Math.cos(e) * q), top + 0.07 - Math.sin(e) * q]; for (const q of [0, h]) addBeam(F, [...X(q), z - w / 2], [...X(q), z + w / 2], 0.04, 0.05, frame); for (const v of [-0.5, 0, 0.5]) addBeam(F, [...X(0), z + v * w], [...X(h), z + v * w], 0.035, 0.04, frame); pane([[...X(0), z - w / 2], [...X(0), z + w / 2], [...X(h), z + w / 2], [...X(h), z - w / 2]]); if (open > 0.1) { const q = h * 0.95; addWire(M, [...X(q), z], [s * (0.05 + Math.cos(tilt) * q), top + 0.02 - Math.sin(tilt) * q, z], C.metal, 0.008, 5); } } }
    doors(doorW, doorH, palm, room);
    // the floor inside
    span(S, -hw + 0.1, hw - 0.1, 0, 0.03, -hd + 0.1, hd - 0.1, room ? as(0xb0603f, 'terracotta-floor-tile') : palm ? as(0x6b5641, 'soil-forest') : as(0xa49a88, 'gravel')); if (!room) span(S, palm ? -0.95 : -0.42, palm ? 0.95 : 0.42, 0.03, 0.055, -hd + 0.1, hd - 0.1, palm ? as(0xb9ab90, 'york-stone-paving') : as(0x9a5a48, 'herringbone-brick-paving'));
    span(S, -doorW - 0.25, doorW + 0.25, -0.05, 0.06, hd - 0.1, hd + 0.75, palm ? as(0xb9ab90, 'york-stone-paving') : C.quoin);
    if (p.planted) (palm ? jungle : room ? sittingRoom : benches)();
  }

  function doors(w, h, palm, room) {
    for (const s of [-1, 1]) addBeam(F, [s * (w + 0.03), 0, hd], [s * (w + 0.03), palm || room ? p.eaves : h + 0.05, hd], 0.09, 0.12, frame);
    addBeam(F, [-w, h, hd], [w, h, hd], 0.09, 0.1, frame);
    for (const s of [-1, 1]) { // two leaves, glass over a panel, the right one ajar; each reaches from its hinge towards the middle
      const T = [], P = [], Q = [], lw = w - 0.03, low = palm ? 0.95 : 0.75, X = (x) => -s * x;
      for (const x of [0.04, lw - 0.04]) addBeam(T, [X(x), 0.07, 0], [X(x), h - 0.05, 0], 0.075, 0.045, frame);
      for (const y of [0.12, low, h - 0.09]) addBeam(T, [X(0.02), y, 0], [X(lw - 0.02), y, 0], 0.1, 0.042, frame);
      for (let x = 0.08; x < lw - 0.09; x += 0.09) { const x1 = Math.min(lw - 0.08, x + 0.086); span(T, Math.min(X(x), X(x1)), Math.max(X(x), X(x1)), 0.16, low - 0.04, -0.01, 0.01, frame); }
      addBeam(T, [X(lw / 2), low, 0], [X(lw / 2), h - 0.1, 0], 0.025, 0.03, bar); P.push({ g: new THREE.PlaneGeometry(lw - 0.12, h - low - 0.18).translate(X(lw / 2), (h + low) / 2 - 0.02, 0), c: C.glass });
      addLathe(Q, [[0.02, 0], [0.008, 0.02], [0.028, 0.05], [0.001, 0.07]], 10, 0, 0, 0, 0xb08d4a); moved(Q, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(X(lw - 0.07), low + 0.12, 0.02));
      const at = place(s * w, 0, hd, s * (s > 0 ? 0.95 : 0.03)); F.push(...moved(T, at)); G.push(...moved(P, at)); M.push(...moved(Q, at));
    }
  }

  function benches() {
    const x0 = 0.55, x1 = hw - 0.2, w = x1 - x0; if (w < 0.35) return;
    for (const s of [-1, 1]) {
      // staging of slats, a shelf of spare pots under it
      for (const [y, k] of [[0.78, 1], [0.32, 0.8]]) for (let x = x0; x < x0 + w * k - 0.04; x += 0.085) span(F, Math.min(s * x, s * (x + 0.06)), Math.max(s * x, s * (x + 0.06)), y - 0.022, y, -hd + 0.25, hd - 0.35, wood);
      for (let z = -hd + 0.4; z < hd - 0.3; z += 1.35) { for (const x of [x0 + 0.05, x1 - 0.05]) addBeam(F, [s * x, 0.03, z], [s * x, 0.76, z], 0.055, 0.055, wood); for (const y of [0.735, 0.275]) addBeam(F, [s * x0, y, z], [s * x1, y, z], 0.045, 0.06, wood); }
      for (let z = -hd + 0.5; z < hd - 0.5; z += 0.36) for (let x = x0 + 0.16; x < x1 - 0.05; x += 0.36) {
        const X = s * (x + (R() - 0.5) * 0.06), Z = z + (R() - 0.5) * 0.08, k = R(), r = 0.075 + R() * 0.045, h = r * 1.75;
        if (k < 0.1) { addLathe(S, [[r * 0.7, 0], [r, h]], 12, X, 0.78, Z, as(POT, 'plaster-clay')); continue; }
        terracotta(X, 0.78, Z, r, h); addPlant(L, k < 0.4 ? 'flower' : k < 0.62 ? 'bush' : k < 0.8 ? 'fern' : 'rosette', X, 0.78 + h * 0.85, Z, 0.2 + R() * 0.17, R, greens, BLOOMS[Math.floor(R() * 5)]);
      }
      for (let z = -hd + 0.6; z < hd - 0.6; z += 0.55 + R() * 0.9) { const c = 1 + Math.floor(R() * 4); for (let q = 0; q < c; q++) terracotta(s * (x0 + w * 0.4), 0.32 + q * 0.055, z, 0.1, 0.17); }
    }
    // tomatoes trained up strings at the far end
    for (const s of [-1, 1]) { const x = s * 0.42, z = -hd + 0.35; terracotta(x, 0.03, z, 0.17, 0.3); addWire(F, [x, 0.3, z], [x, p.eaves + 0.2, z], as(0xc9b67c, 'bamboo-dry'), 0.01, 5); addPlant(L, 'vine', x, 0.3, z, p.eaves - 0.4, R, greens, 0xd2402c); }
  }

  function sittingRoom() {
    const cane = as(0xb98f5c, 'wicker');
    const chair = (x, z, ry) => { const T = [], U = []; addLathe(T, [[0.3, 0], [0.34, 0.36], [0.36, 0.4], [0.36, 0.44], [0, 0.44]], 20, 0, 0, 0, cane); for (let i = -7; i <= 7; i++) { const a = Math.PI + i * 0.21, h = 0.98 - Math.abs(i) * 0.04; addBeam(T, [Math.sin(a) * 0.33, 0.42, Math.cos(a) * 0.33], [Math.sin(a) * 0.4, h, Math.cos(a) * 0.42], 0.085, 0.03, cane); } addTube(T, Array.from({ length: 15 }, (_, i) => { const a = Math.PI + (i - 7) * 0.21; return [Math.sin(a) * 0.4, 0.99 - Math.abs(i - 7) * 0.04, Math.cos(a) * 0.42]; }), 0.026, cane, 28, 6); addLathe(U, [[0.29, 0.44], [0.32, 0.47], [0.32, 0.51], [0.28, 0.545], [0, 0.555]], 20, 0, 0, 0, as(C.fabric, 'cloth-linen')); moved(T, place(x, 0.03, z, ry)); moved(U, place(x, 0.03, z, ry)); F.push(...T); K.push(...U); };
    chair(-hw * 0.36, -hd * 0.1, 0.7); chair(hw * 0.4, -hd * 0.2, -0.6);
    addLathe(F, [[0.16, 0], [0.04, 0.04], [0.035, 0.44], [0.3, 0.47], [0.3, 0.5], [0, 0.5]], 20, 0.05, 0.03, -hd * 0.38, cane); addLathe(S, [[0.04, 0], [0.055, 0.02], [0.05, 0.13], [0.035, 0.15]], 12, 0.05, 0.53, -hd * 0.38, 0xe8e4da); addPlant(L, 'flower', 0.05, 0.62, -hd * 0.38, 0.3, R, greens, BLOOMS[2]);
    for (const [x, z, kind, size, r] of [[-hw + 0.5, -hd + 0.5, 'palm', p.eaves + 0.25, 0.24], [hw - 0.5, -hd + 0.5, 'fern', 0.75, 0.2], [-hw + 0.45, hd - 0.55, 'bush', 0.7, 0.19], [hw - 0.45, hd - 0.55, 'flower', 0.55, 0.17], [hw - 0.45, -hd * 0.1, 'fern', 0.5, 0.15], [-hw + 0.42, hd * 0.2, 'flower', 0.45, 0.15]]) { terracotta(x, 0.03, z, r, r * 1.7); addPlant(L, kind, x, 0.03 + r * 1.45, z, size, R, greens, BLOOMS[Math.floor(R() * 5)]); }
    for (const z of [-hd * 0.5, hd * 0.55]) { const y = p.eaves - 0.15; addRod(M, [0, y + 0.9, z], [0, y + 0.1, z], 0x4a4a44, 0.005, 4); addLathe(F, [[0.03, 0], [0.13, 0.06], [0.17, 0.16]], 12, 0, y - 0.1, z, as(0x7a6242, 'wicker')); addPlant(L, 'fern', 0, y + 0.02, z, 0.34, R, greens); addPlant(L, 'flower', 0, y + 0.02, z, 0.24, R, greens, BLOOMS[0]); }
  }

  function jungle() {
    const kerb = as(0xb9ab90, 'rock-sandstone'), ring = 0.95;
    for (const s of [-1, 1]) for (let z = -hd + 0.3; z < hd - 0.35; z += 0.8) span(S, s * (ring + 0.07) - 0.07, s * (ring + 0.07) + 0.07, 0.02, 0.2, z, Math.min(hd - 0.3, z + 0.79), kerb);
    for (const s of [-1, 1]) for (let z = -hd + 0.9; z < hd - 0.7; z += 1.55) for (let x = 1.6; x < hw - 0.9; x += 1.3) {
      const X = s * (x + (R() - 0.5) * 0.4), Z = z + (R() - 0.5) * 0.5, k = R(), room = line(x) - 0.3;
      if (k < 0.36) addPlant(L, 'palm', X, 0.03, Z, Math.min(room, 2.6 + (hw - x) * 0.75 + R() * 1.6), R, greens);
      else if (k < 0.52) { const h = Math.min(room * 0.72, 1.6 + R() * 1.2); addCylinder(L, 0.05, 0.09, h * 0.5, 8, X, h * 0.25, Z, 0x6f8a4a); addPlant(L, 'rosette', X, h * 0.45, Z, h * 0.62, R, [0x5f8f3e, 0x74a34a, 0x4f7f38]); }
      else if (k < 0.8) addPlant(L, 'fern', X, 0.03, Z, 0.8 + R() * 0.4, R, greens);
      else addPlant(L, 'bush', X, 0.03, Z, 0.8 + R() * 0.7, R, greens, R() < 0.6 ? BLOOMS[Math.floor(R() * 5)] : undefined);
      if (R() < 0.6) addPlant(L, R() < 0.5 ? 'fern' : 'grass', X - s * 0.4, 0.03, Z + 0.6, 0.45 + R() * 0.2, R, greens);
    }
    // how high the roof is over x
    function line(x) { return p.eaves + hw * 0.62 * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2)); }
  }
}
export default createAsset;
