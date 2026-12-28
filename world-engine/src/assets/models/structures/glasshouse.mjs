/*
 * Glasshouse: greenhouses for growing. A timber or metal greenhouse on a low brick wall, a polytunnel, a conservatory with
 * a hipped roof and a domed palm house, with beds and benches of plants inside.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addBlob, addCylinder, addWire, assemble, BASE, bindPart, COLORWAYS, GLASS, MAT, moved, place, rng, SMOOTH, span, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'glasshouse', name: 'Glasshouse', category: 'Garden', summary: 'A greenhouse, a polytunnel, a conservatory or a domed palm house, with beds and benches of plants inside.' };
export const VARIANTS = {
  greenhouse: { label: 'Greenhouse', params: {} },
  polytunnel: { label: 'Polytunnel', params: { type: 'polytunnel', width: 5.5, depth: 14 } },
  conservatory: { label: 'Conservatory', params: { type: 'conservatory', width: 5, depth: 4, eaves: 2.3 } },
  'palm-house': { label: 'Palm house', params: { type: 'palmHouse', width: 10, depth: 18, eaves: 3.4 } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'coastal', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  type: { type: 'choice', default: 'greenhouse', options: ['greenhouse', 'polytunnel', 'conservatory', 'palmHouse'], label: 'Type', affects: 'geometry', describe: 'What it is.' },
  width: { type: 'range', default: 4, min: 2, max: 14, step: 0.25, unit: 'm', label: 'Width', affects: 'geometry', describe: 'Across the gable.' },
  depth: { type: 'range', default: 7, min: 2.5, max: 30, step: 0.5, unit: 'm', label: 'Length', affects: 'geometry', describe: 'Along the ridge.' },
  eaves: { type: 'range', default: 2, min: 1.4, max: 5, step: 0.1, unit: 'm', label: 'Eaves', affects: 'geometry', describe: 'Height of the glass sides.' },
  wall: { type: 'range', default: 0.7, min: 0, max: 1.2, step: 0.05, unit: 'm', label: 'Low wall', affects: 'geometry', describe: 'Height of the brick wall the glass stands on.' },
  planted: { type: 'toggle', default: true, label: 'Planted', affects: 'geometry', describe: 'Beds and benches of plants inside.' },
  seed: { type: 'range', default: 4, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Variation of the plants.' },
  frame: zone('frame', 'Frame'), trim: zone('trim', 'Glazing bars'), clad: zone('clad', 'Low wall'), glass: zone('glass', 'Glass'),
};
export const rig = {};
export const detach = [];
export const night = { inside: { color: '#e8f2d0', intensity: 0.6, distance: 8, describe: 'Growing lamps.' } };
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), F = [], G = [], S = [], L = [], R = rng(p.seed), W = p.width, D = p.depth, hw = W / 2, hd = D / 2;
  root.name = meta.id;
  const pane = (pts, c = C.glass) => { const v = []; for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); G.push({ g, c }); };
  const brick = 0xa5523a, brick2 = 0x8f4733;
  // a low wall in courses, with a gap for the door at the front
  const lowWall = (h) => { if (h < 0.1) return; for (let y = 0, j = 0; y < h - 0.01; y += 0.15, j++) { const y1 = Math.min(h, y + 0.15), c = j % 2 ? brick : brick2; for (const s of [-1, 1]) { span(S, s * hw - 0.1, s * hw + 0.1, y, y1, -hd, hd, c); span(S, s > 0 ? 0.55 : -hw, s > 0 ? hw : -0.55, y, y1, hd - 0.1, hd + 0.1, c); } span(S, -hw, hw, y, y1, -hd - 0.1, -hd + 0.1, c); } for (const s of [-1, 1]) { span(S, s * hw - 0.13, s * hw + 0.13, h, h + 0.05, -hd - 0.13, hd + 0.13, C.stone); span(S, s > 0 ? 0.55 : -hw, s > 0 ? hw : -0.55, h, h + 0.05, hd - 0.13, hd + 0.13, C.stone); } span(S, -hw, hw, h, h + 0.05, -hd - 0.13, -hd + 0.13, C.stone); };
  const door = (h) => { for (const x of [-0.55, 0.55]) addBeam(F, [x, 0, hd], [x, h, hd], 0.08, 0.1, C.frame); for (const y of [0.08, 1, h]) addBeam(F, [-0.55, y, hd], [0.55, y, hd], 0.08, 0.08, C.frame); addBeam(F, [0, 0, hd], [0, h, hd], 0.05, 0.05, C.trim); pane([[-0.55, 0.1, hd], [0.55, 0.1, hd], [0.55, h, hd], [-0.55, h, hd]]); };
  if (p.type === 'polytunnel') {
    const n = Math.max(3, Math.round(D / 1.8)), arc = 12, H = W * 0.5, P = (i, z) => { const a = Math.PI * (i / arc); return [-Math.cos(a) * hw, Math.pow(Math.sin(a), 0.8) * H, z]; };
    for (let j = 0; j <= n; j++) { const z = -hd + (D * j) / n; for (let i = 0; i < arc; i++) addWire(F, P(i, z), P(i + 1, z), 0xaab2b4, 0.03, 5); }
    for (let i = 0; i < arc; i++) pane([P(i, -hd), P(i, hd), P(i + 1, hd), P(i + 1, -hd)], 0xe9f1ee);
    for (const z of [-hd, hd]) { const v = []; for (let i = 0; i <= arc; i++) v.push(P(i, z)); pane(v, 0xe9f1ee); }
    addWire(F, [0, H, -hd], [0, H, hd], 0xaab2b4, 0.025, 5); for (const s of [-1, 1]) span(F, s * hw - 0.06, s * hw + 0.06, 0, 0.3, -hd, hd, C.beam);
    door(2);
  } else {
    const palm = p.type === 'palmHouse', hip = p.type === 'conservatory' || palm, y0 = p.wall, y1 = p.eaves, rise = palm ? hw * 0.95 : hw * (hip ? 0.62 : 0.75), n = Math.max(2, Math.round(D / 0.75)), m = Math.max(2, Math.round(W / 0.75));
    lowWall(y0);
    // the roof's section: straight for a greenhouse, bowed for a palm house
    const steps = palm ? 7 : 1, sec = (q) => (palm ? [hw * Math.cos((q * Math.PI) / 2), y1 + rise * Math.sin((q * Math.PI) / 2)] : [hw * (1 - q), y1 + rise * q]), end = hip ? hw : 0, ez = (q) => (hip ? hd - (hw - sec(q)[0]) : hd);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= n; i++) { const z = -hd + (D * i) / n; addBeam(F, [s * hw, y0, z], [s * hw, y1, z], 0.045, 0.045, C.trim); for (let j = 0; j < steps; j++) { const a = sec(j / steps), b = sec((j + 1) / steps); if (Math.abs(z) <= ez((j + 1) / steps) + 1e-3) addBeam(F, [s * a[0], a[1], z], [s * b[0], b[1], z], 0.04, 0.05, C.trim); } }
      pane([[s * hw, y0, -hd], [s * hw, y0, hd], [s * hw, y1, hd], [s * hw, y1, -hd]]);
      for (let j = 0; j < steps; j++) { const a = sec(j / steps), b = sec((j + 1) / steps), za = ez(j / steps), zb = ez((j + 1) / steps); pane([[s * a[0], a[1], -za], [s * a[0], a[1], za], [s * b[0], b[1], zb], [s * b[0], b[1], -zb]]); if (j) addBeam(F, [s * a[0], a[1], -za], [s * a[0], a[1], za], 0.05, 0.05, C.frame); }
      addBeam(F, [s * hw, y1, -hd], [s * hw, y1, hd], 0.09, 0.09, C.frame);
      for (const z of [-hd, hd]) addBeam(F, [s * hw, 0, z], [s * hw, y1, z], 0.1, 0.1, C.frame);
    }
    addBeam(F, [0, y1 + rise, -hd + end], [0, y1 + rise, hd - end], 0.09, 0.12, C.frame);
    for (const z of [-hd, hd]) {
      const s = Math.sign(z);
      addBeam(F, [-hw, y1, z], [hw, y1, z], 0.09, 0.09, C.frame);
      for (let i = 0; i <= m; i++) { const x = -hw + (W * i) / m, top = hip ? y1 : y1 + rise * (1 - Math.abs(x) / hw); if (s > 0 && Math.abs(x) < 0.55) { if (top > 2.15) addBeam(F, [x, 2.1, z], [x, top, z], 0.04, 0.045, C.trim); } else addBeam(F, [x, y0, z], [x, top, z], 0.04, 0.045, C.trim); }
      pane(hip ? [[-hw, y0, z], [hw, y0, z], [hw, y1, z], [-hw, y1, z]] : [[-hw, y0, z], [hw, y0, z], [hw, y1, z], [0, y1 + rise, z], [-hw, y1, z]]);
      if (hip) for (let j = 0; j < steps; j++) {
        const a = sec(j / steps), b = sec((j + 1) / steps), za = s * ez(j / steps), zb = s * ez((j + 1) / steps);
        pane([[-a[0], a[1], za], [a[0], a[1], za], [b[0], b[1], zb], [-b[0], b[1], zb]]);
        for (const q of [-1, 1]) addBeam(F, [q * a[0], a[1], za], [q * b[0], b[1], zb], 0.08, 0.08, C.frame);
        for (let i = 1; i < m; i++) { const x = -hw + (W * i) / m; if (Math.abs(x) < b[0]) addBeam(F, [x, a[1], za], [x, b[1], zb], 0.04, 0.05, C.trim); }
      }
    }
    door(Math.min(2.1, y1 + 0.05));
    if (palm) { addBeam(F, [0, y1 + rise, 0], [0, y1 + rise + 1.4, 0], 0.08, 0.08, C.metal); }
  }
  span(S, -hw, hw, 0, 0.03, -hd, hd, 0x8d7d66); span(S, -0.45, 0.45, 0.03, 0.05, -hd + 0.2, hd, C.stone);
  if (p.planted) {
    const tall = p.type === 'palmHouse', greens = [C.leaf, C.leaf2, C.leaf3, 0x4f7a3c], blooms = [0xd8543f, 0xe8b23a, 0xd46a9a, 0xf0ece0];
    for (const s of [-1, 1]) {
      const x0 = 0.62, x1 = hw - 0.25, bench = !tall && p.type !== 'polytunnel', y = bench ? 0.75 : 0.28;
      if (x1 - x0 < 0.3) continue;
      if (bench) { span(F, Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), 0.68, 0.75, -hd + 0.3, hd - 0.3, C.floor); for (let z = -hd + 0.5; z < hd - 0.3; z += 1.6) for (const x of [x0 + 0.05, x1 - 0.05]) addBeam(F, [s * x, 0, z], [s * x, 0.7, z], 0.06, 0.06, C.beam); }
      else { span(S, Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), 0.03, 0.24, -hd + 0.3, hd - 0.3, C.soil); span(F, s * x0 - 0.04, s * x0 + 0.04, 0.03, 0.3, -hd + 0.3, hd - 0.3, C.beam); }
      for (let z = -hd + 0.55; z < hd - 0.4; z += tall ? 1.7 : 0.42) for (let x = x0 + 0.2; x < x1; x += tall ? 1.6 : 0.42) {
        const X = s * (x + (R() - 0.5) * 0.08), Z = z + (R() - 0.5) * 0.1, k = R();
        if (tall && k < 0.55) {
          // a palm: a trunk and a crown of drooping fronds
          const h = 2.2 + R() * (p.eaves - 0.4), n = 9; addCylinder(S, 0.07, 0.11, h, 7, X, y + h / 2, Z, C.beam);
          for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + k, b = L.length; L.push({ g: new THREE.ConeGeometry(0.16, 1.3, 4).scale(1, 1, 0.22).translate(0, 0.62, 0).rotateX(1.15 + 0.35 * R()), c: greens[i % 3] }); moved(L, place(X, y + h, Z, a), b); }
        } else if (bench) { addCylinder(S, 0.1, 0.075, 0.16, 8, X, y + 0.08, Z, 0xb5653f); addBlob(L, 0.13 + R() * 0.06, 0, X, y + 0.28, Z, greens[Math.floor(R() * 4)], 1, 1.15, 1); if (k > 0.55) addBlob(L, 0.06, 0, X + 0.03, y + 0.42, Z + 0.04, blooms[Math.floor(R() * 4)]); }
        else { const h = tall ? 0.6 + R() * 0.8 : 0.3 + R() * 0.5; addBlob(L, 0.2 + R() * 0.1, 0, X, y + h * 0.5, Z, greens[Math.floor(R() * 4)], 1, h / 0.4, 1); if (!tall && k > 0.6) for (let q = 0; q < 3; q++) addBlob(L, 0.045, 0, X + (R() - 0.5) * 0.3, y + h * (0.3 + R() * 0.6), Z + (R() - 0.5) * 0.3, 0xd8432f); }
      }
    }
  }
  return assemble(root, [['frame', F, MAT], ['wall', S, MAT], ['plants', L, SMOOTH], ['glass', G, GLASS]], p.mergeForProduction);
}
export default createAsset;
