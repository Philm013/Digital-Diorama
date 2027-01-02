/*
 * LIGHTHOUSE (High Detail)
 * A hollow tapered tower with true door and window voids, spiral stair, gallery and rotating lens.
 * A parametric low-poly model for three.js: one import, no loader, no textures.
 *
 * QUICK START
 *   import { createAsset } from './lighthouse.mjs';
 *   scene.add(createAsset({ height: 16, bands: 5, mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, height, baseRadius, taper, bands, colours
 * SPECS   7,640 triangles, 5 merged draw calls (incl. rig parts), 6.9 x 23.4 x 7.9 m (real-world scale).
 * PARTS   animate: door (y), lamp (y)
 *         detach:  door, lamp, cap
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { addCylinder, addLathe, addQuad, addWire, beams, bindModule, bone, box, finish, GLASS_MAT, halo, MAT, setNight, shine, update } from './kit.mjs';

const BASE = {
  wall: '#f1ede2', band: '#c4382b', gallery: '#3a464d', rail: '#4d5a61', glass: '#a5d3e0', frame: '#2f3b43',
  interior: '#d5ccb8', roof: '#b43226', door: '#2f5f73', stone: '#8e8f88', stair: '#6d7377', lamp: '#ffe7a3'
};
/** what its zones are made of in the realistic look, beside what they usually are (see ../wear.mjs) */
export const MADE = { wall: 'white-painted-wall', band: 'white-painted-wall', interior: 'white-painted-wall', gallery: 'metal-painted', roof: 'metal-painted', stair: 'metal-painted', door: 'wood-painted', stone: 'stone-ashlar' };
export const COLORWAYS = {
  default: { ...BASE },
  harbour: { ...BASE, band: '#27506e', roof: '#27506e', door: '#c4382b' },
  weathered: { ...BASE, wall: '#cfc8b6', band: '#a0564a', roof: '#6b5a50', gallery: '#5a5348', door: '#6a705c' },
  basalt: { ...BASE, wall: '#e8e5dc', band: '#2b3136', roof: '#2b3136', gallery: '#1f262b', door: '#d79a2b' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge each material into one draw call. Off returns individually selectable meshes.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  height: { type: 'range', default: 15, min: 9, max: 24, step: 0.5, label: 'Tower height', affects: 'geometry', describe: 'Ground to gallery in metres; stairs and window rows are recalculated.' },
  baseRadius: { type: 'range', default: 2.9, min: 2.3, max: 4, step: 0.1, label: 'Base radius', affects: 'geometry', describe: 'Radius at ground level in metres.' },
  taper: { type: 'range', default: 0.62, min: 0.5, max: 0.9, step: 0.02, label: 'Taper', affects: 'geometry', describe: 'Top radius as a fraction of the base.' },
  bands: { type: 'range', default: 5, min: 2, max: 8, step: 1, label: 'Bands', affects: 'geometry', describe: 'Painted daymark bands; each carries a window.' },
  wall: tint('wall', 'Tower'), band: tint('band', 'Bands'), roof: tint('roof', 'Cap')
};
export const rig = {
  door: { axis: 'y', range: [0, -100], driver: 'manual', describe: 'Entry door swings outward' },
  lamp: { axis: 'y', range: [0, 360], driver: 'spin', gain: 0.55, describe: 'Fresnel lens rotates' }
};
export const detach = ['door', 'lamp', 'cap'];
export const night = {
  lamp: { color: '#ffe9b0', intensity: 2.2, distance: 34, bone: 'lamp', beam: true, describe: 'Rotating main light' },
  interior: { color: '#ffb766', intensity: 0.5, distance: 9, offset: [0, 3, 0], describe: 'Stairwell light' }
};
const ZONE_KEYS = Object.keys(BASE);
const { resolveParams } = bindModule({ BASE, COLORWAYS, params, ZONE_KEYS });

function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}
export function createAsset(userParams = {}) {
  const { p, C } = resolveParams(userParams);
  const merge = p.mergeForProduction;
  const g = new THREE.Group();
  g.name = 'lighthouse';
  const parts = [], glassParts = [];
  const add = (geo, c) => parts.push({ g: geo, c });
  const N = 28, H = p.height, F = 0.3, rb = p.baseRadius, rt = rb * p.taper, T = 0.32;
  const rad = (y) => rb + (rt - rb) * Math.pow(Math.max(0, (y - F) / (H - F)), 0.8);
  const ang = (i) => Math.PI / 2 + ((i - 1) * Math.PI * 2) / N;
  const O = (i, y) => [Math.cos(ang(i)) * rad(y), y, Math.sin(ang(i)) * rad(y)];
  const I = (i, y) => [Math.cos(ang(i)) * (rad(y) - T), y, Math.sin(ang(i)) * (rad(y) - T)];
  const M = (i, y) => [Math.cos(ang(i)) * (rad(y) - T / 2), y, Math.sin(ang(i)) * (rad(y) - T / 2)];

  // Row levels: door head first, then three rows per painted band with the window in the middle one.
  const nb = Math.round(p.bands), doorTop = F + 2.2;
  const rows = [{ y0: F, y1: doorTop, c: C.wall, open: [0, 1], door: true }];
  const bh = (H - doorTop) / nb;
  for (let k = 0; k < nb; k++) {
    const y0 = doorTop + bh * k, wy = Math.min(1.15, bh * 0.55), m0 = y0 + (bh - wy) / 2, c = k % 2 ? C.wall : C.band;
    const spots = [(k * 5 + 27) % N, (k * 5 + 27 + 14) % N];
    rows.push({ y0, y1: m0, c, open: [] }, { y0: m0, y1: m0 + wy, c, open: spots }, { y0: m0 + wy, y1: y0 + bh, c, open: [] });
  }
  const isOpen = (r, i) => !!rows[r] && rows[r].open.includes(((i % N) + N) % N);
  rows.forEach((row, r) => {
    for (let i = 0; i < N; i++) {
      const { y0, y1 } = row;
      if (!isOpen(r, i)) {
        addQuad(parts, O(i + 1, y0), O(i, y0), O(i, y1), O(i + 1, y1), row.c);
        addQuad(parts, I(i, y0), I(i + 1, y0), I(i + 1, y1), I(i, y1), C.interior);
        continue;
      }
      // Reveal faces close the thickness of the wall around the void.
      if (!isOpen(r, i - 1)) addQuad(parts, O(i, y0), I(i, y0), I(i, y1), O(i, y1), C.interior);
      if (!isOpen(r, i + 1)) addQuad(parts, I(i + 1, y0), O(i + 1, y0), O(i + 1, y1), I(i + 1, y1), C.interior);
      addQuad(parts, O(i, y1), I(i, y1), I(i + 1, y1), O(i + 1, y1), C.interior);
      addQuad(parts, I(i, y0), O(i, y0), O(i + 1, y0), I(i + 1, y0), C.stone);
      addWire(parts, O(i, y1), O(i + 1, y1), C.frame, 0.07, 5);
      if (!row.door) {
        addWire(parts, O(i, y0), O(i + 1, y0), C.frame, 0.08, 5);
        addWire(parts, O(i, y0), O(i, y1), C.frame, 0.055, 5);
        addWire(parts, O(i + 1, y0), O(i + 1, y1), C.frame, 0.055, 5);
        addQuad(glassParts, M(i, y0), M(i + 1, y0), M(i + 1, y1), M(i, y1), C.glass);
        const ym = (y0 + y1) / 2;
        addWire(parts, M(i, ym), M(i + 1, ym), C.frame, 0.025, 4);
      } else if (i === 0) addWire(parts, O(0, y0), O(0, y1), C.frame, 0.08, 6);
      else addWire(parts, O(2, y0), O(2, y1), C.frame, 0.08, 6);
    }
  });

  shine(glassParts, 3);

  // Plinth, floor, doorstep.
  addLathe(parts, [[rb + 0.55, -2.6], [rb + 0.5, F - 0.16], [rb + 0.38, F - 0.04], [rb - T - 0.02, F - 0.04]], N, 0, 0, 0, C.stone);
  addCylinder(parts, rb - T, rb - T, 0.06, N, 0, F - 0.03, 0, 0, 0, 0, C.stair);
  add(box(1.7, 1.2, 0.8, 0, F - 0.72, rb + 0.7), C.stone);
  add(box(2.1, 1.2, 0.7, 0, F - 0.87, rb + 1.2), C.stone);

  // Spiral stair with central newel and handrail.
  const steps = Math.floor((H - F) / 0.2), newel = 0.14, turn = (Math.PI * 2) / 18;
  addCylinder(parts, newel, newel, H - F, 10, 0, F + (H - F) / 2, 0, 0, 0, 0, C.stair);
  let prev = null;
  for (let i = 0; i < steps; i++) {
    const y = F + 0.2 * (i + 1), a = Math.PI * 0.9 + i * turn, outer = rad(y) - T - 0.12;
    if (outer < 0.6) break;
    const c0 = Math.cos(a), s0 = Math.sin(a), c1 = Math.cos(a + turn), s1 = Math.sin(a + turn);
    addQuad(parts, [c0 * newel, y, s0 * newel], [c0 * outer, y, s0 * outer], [c1 * outer, y, s1 * outer], [c1 * newel, y, s1 * newel], C.stair, 0.05);
    const hr = [c0 * (outer - 0.06), y + 0.95, s0 * (outer - 0.06)];
    if (prev && i % 2 === 0) { addWire(parts, prev, hr, C.rail, 0.022, 4); addWire(parts, [hr[0], y, hr[2]], hr, C.rail, 0.016, 4); }
    if (i % 2 === 0) prev = hr;
  }

  // Corbelled gallery, open in the centre so the stair reaches the lantern room.
  const gr = rt + 0.95, lr = Math.max(1.15, rt - 0.2);
  addLathe(parts, [[rt - T, H - 0.02], [rt, H - 0.55], [rt + 0.18, H - 0.35], [rt + 0.45, H - 0.12], [gr, H], [gr, H + 0.16], [lr - 0.14, H + 0.16]], N, 0, 0, 0, C.gallery);
  const posts = 16;
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2, b = ((i + 1) / posts) * Math.PI * 2, r = gr - 0.08;
    addWire(parts, [Math.cos(a) * r, H + 0.16, Math.sin(a) * r], [Math.cos(a) * r, H + 1.2, Math.sin(a) * r], C.rail, 0.028, 5);
    for (const y of [0.5, 0.85, 1.2]) addWire(parts, [Math.cos(a) * r, H + y, Math.sin(a) * r], [Math.cos(b) * r, H + y, Math.sin(b) * r], C.rail, y > 1 ? 0.032 : 0.018, 5);
  }

  // Lantern room: low wall, glazed drum with astragals sharing the pane corners.
  const LB = H + 0.16, LG = LB + 0.75, LT = LG + 1.75, ln = 12;
  addLathe(parts, [[lr - 0.12, LB], [lr, LB], [lr, LG], [lr - 0.12, LG], [lr - 0.12, LB]], 24, 0, 0, 0, C.wall);
  for (let i = 0; i < ln; i++) {
    const a = (i / ln) * Math.PI * 2, b = ((i + 1) / ln) * Math.PI * 2, r = lr - 0.05;
    const q = [[Math.cos(a) * r, LG, Math.sin(a) * r], [Math.cos(b) * r, LG, Math.sin(b) * r], [Math.cos(b) * r, LT, Math.sin(b) * r], [Math.cos(a) * r, LT, Math.sin(a) * r]];
    addQuad(glassParts, ...q, C.glass);
    addWire(parts, q[0], q[3], C.frame, 0.035, 5);
    addWire(parts, q[0], q[1], C.frame, 0.035, 5);
    addWire(parts, q[3], q[2], C.frame, 0.045, 5);
  }
  const solid = finish(parts, MAT, 'solid', merge);
  if (solid) g.add(solid);
  const glass = finish(glassParts, GLASS_MAT, 'glass', merge);
  if (glass) g.add(glass);

  const cap = [];
  addLathe(cap, [[lr - 0.1, 0], [lr + 0.28, -0.04], [lr + 0.26, 0.08], [lr * 0.86, 0.52], [lr * 0.55, 0.88], [lr * 0.22, 1.06], [0.16, 1.12], [0.14, 1.3], [0.26, 1.42], [0.26, 1.54], [0.12, 1.68], [0, 1.72]], 24, 0, 0, 0, C.roof);
  addWire(cap, [0, 1.65, 0], [0, 3.1, 0], C.frame, 0.028, 5);
  g.add(bone('cap', 0, LT, 0, cap, merge));

  const lamp = [];
  addCylinder(lamp, 0.22, 0.32, 0.7, 12, 0, -0.75, 0, 0, 0, 0, C.gallery);
  const lens = [];
  for (let i = 0; i <= 10; i++) { const v = i / 10; lens.push([0.16 + 0.3 * Math.sin(v * Math.PI) + (i % 2 ? 0.05 : 0), -0.4 + v * 1.1]); }
  addLathe(lamp, lens, 14, 0, 0, 0, C.lamp);
  shine(lamp, 1, 1);
  for (const s of [0, 1, 2]) { const a = (s / 3) * Math.PI * 2; addWire(lamp, [Math.cos(a) * 0.5, -0.45, Math.sin(a) * 0.5], [Math.cos(a) * 0.5, 0.75, Math.sin(a) * 0.5], C.frame, 0.02, 4); }
  const lantern = bone('lamp', 0, LG + 0.75, 0, lamp, merge);
  lantern.add(halo(night.lamp.color, 5.5), beams(night.lamp.color, 95, 0.32, 6.5));
  g.add(lantern);

  // Door leaf spans exactly the two open facets.
  const A = O(2, F), B = O(0, F), lw = B[0] - A[0] - 0.16, lh = doorTop - F - 0.08, leaf = [];
  leaf.push({ g: box(lw, lh, 0.06, lw / 2, lh / 2, 0), c: C.door });
  for (const y of [0.35, 1.05, 1.75]) leaf.push({ g: box(lw - 0.08, 0.1, 0.03, lw / 2, y, 0.04), c: C.frame });
  addWire(leaf, [lw - 0.12, 0.95, 0.09], [lw - 0.12, 1.2, 0.09], C.lamp, 0.022);
  g.add(bone('door', A[0] + 0.08, F + 0.01, A[2] - 0.06, leaf, merge));
  Object.assign(g.userData, { zones: C, setNight, update });
  return g;
}
export default createAsset;
