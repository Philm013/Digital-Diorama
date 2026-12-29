/*
 * Tapered Tower: a round or many-sided tower that narrows as it rises, for windmills, lookouts, minarets and bell
 * towers. Every side is a flat facet clad like any other wall, with true openings.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, assemble, BASE, bindPart, CLADDINGS, COLORWAYS, core, facetFrame, GLASS, glaze, insetPoly, MAT, MASONRY, METAL,
  moved, openingPoly, OPENING_SHAPES, ring, skin, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'wall-tower', name: 'Tapered Tower', category: 'Walls', summary: 'A round or many-sided tower that narrows as it rises, clad like any wall, with a door, rows of windows and a gallery.' };
export const VARIANTS = {
  'smock-mill': { label: 'Eight-sided timber mill', params: { sides: 8, cladding: 'verticalWood', colorway: 'coastal' } },
  'brick-mill': { label: 'Round brick mill', params: { sides: 16, cladding: 'brickEnglish', plinth: 0.6, colorway: 'heritage-brick' } },
  minaret: { label: 'Minaret', params: { radius: 1.3, top: 0.85, height: 13, sides: 12, cladding: 'stucco', windows: 3, gallery: 11.4, colorway: 'mediterranean' } },
  watch: { label: 'Coast watchtower', params: { radius: 3.4, top: 0.8, height: 8, sides: 14, cladding: 'rubble', windows: 1, colorway: 'limestone' } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'coastal', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  radius: { type: 'range', default: 3.2, min: 0.15, max: 9, step: 0.1, unit: 'm', label: 'Radius', affects: 'geometry', describe: 'At the foot, to the middle of a side.' },
  top: { type: 'range', default: 0.62, min: 0.3, max: 1.2, step: 0.01, label: 'Narrowing', affects: 'geometry', describe: 'Radius at the top as a share of the foot.' },
  height: { type: 'range', default: 9, min: 1, max: 30, step: 0.1, unit: 'm', label: 'Height', affects: 'geometry', describe: 'Without the cap.' },
  sides: { type: 'range', default: 8, min: 4, max: 24, step: 1, label: 'Sides', affects: 'geometry', describe: 'Eight for a smock mill, sixteen and more for a round tower.' },
  cladding: { type: 'choice', default: 'verticalWood', options: CLADDINGS, label: 'Cladding', affects: 'geometry', describe: 'What the sides are covered with.' },
  plinth: { type: 'range', default: 1, min: 0, max: 6, step: 0.1, unit: 'm', label: 'Masonry base', affects: 'geometry', describe: 'Height of the brick or stone foot.' },
  base: { type: 'choice', default: 'brickEnglish', options: CLADDINGS, label: 'Base finish', affects: 'geometry', describe: 'What the foot is built of.' },
  shape: { type: 'choice', default: 'segmentalArch', options: OPENING_SHAPES, label: 'Window shape', affects: 'geometry', describe: 'Shape of the windows.' },
  windows: { type: 'range', default: 2, min: 0, max: 8, step: 1, label: 'Window rows', affects: 'geometry', describe: 'Rows of windows up the tower.' },
  every: { type: 'range', default: 2, min: 1, max: 24, step: 1, label: 'Window spacing', affects: 'geometry', describe: 'A window on every so many sides.' },
  glazed: { type: 'toggle', default: true, label: 'Glazed', affects: 'geometry', describe: 'Glass in the windows; otherwise open slits.' },
  door: { type: 'toggle', default: true, label: 'Door', affects: 'geometry', describe: 'A door on the front.' },
  gallery: { type: 'range', default: 0, min: 0, max: 28, step: 0.1, unit: 'm', label: 'Gallery height', affects: 'geometry', describe: 'A walkway round the tower at this height; 0 for none.' },
  unitScale: { type: 'range', default: 1.3, min: 0.6, max: 2.5, step: 0.05, label: 'Unit scale', affects: 'geometry', describe: 'Size of the bricks, boards or stones.' },
  seed: { type: 'range', default: 1, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Variation of the units.' },
  clad: zone('clad', 'Cladding'), trim: zone('trim', 'Trim'), stone: zone('stone', 'Stone'), door_: zone('door', 'Door'),
};
export const rig = { doorL: { axis: 'y', range: [0, 95], mode: 'rotate', describe: 'The door opens' } };
export const detach = ['shell', 'gallery', 'door'];
export const night = { inside: { color: '#ffd9a0', intensity: 0.8, distance: 7, describe: 'Light inside the tower.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), S = [], F = [], G = [], M = [], n = p.sides, H = p.height, t = 0.3;
  root.name = meta.id;
  const half = Math.tan(Math.PI / n), at = (y) => p.radius * (1 + (p.top - 1) * (y / H)), foot = Math.min(p.plinth, H * 0.7), pivots = [];
  // (a brick foot under timber walls is red, not the colour of the boards)
  const bricks = /^brick/.test(p.cladding) ? null : [0xa5523a, 0x96492f, 0xb35f45, C.trim];
  const tone = (style) => (bricks && /^brick/.test(style) ? bricks : MASONRY.has(style) && !/^(stucco|adobe|concrete)/.test(style) && !/^brick/.test(style) ? [C.stone, C.stone2, C.stone3, C.trim] : [C.clad, C.clad2, C.clad3, C.trim]);
  const doorW = Math.min(1, half * at(0) * 1.3), doorH = 2.05;
  for (let i = 0; i < n; i++) {
    const turn = new THREE.Matrix4().makeRotationY((2 * Math.PI * i) / n);
    const side = (y0, y1, style, out, holes = [], glass = false) => {
      const r0 = at(y0) + out, r1 = at(y1) + out, pts = [[-half * r0, y0, r0], [half * r0, y0, r0], [half * r1, y1, r1], [-half * r1, y1, r1]];
      const { m, poly } = facetFrame(pts), a = S.length, b = F.length, c = G.length, slope = Math.hypot(1, (r0 - r1) / (y1 - y0));
      const cut = holes.map(([w, lo, hi, shape]) => openingPoly(shape, half * r0, w, (lo - y0) * slope, (hi - y0) * slope));
      const reach = Math.max(...poly.map((q) => q[0]));
      skin(S, style, 1, 0, [poly.map(([u, v]) => [Math.min(reach, u), v])], cut, tone(style), p.unitScale, p.seed + i);
      core(S, [poly], cut, -t, 0, C.mortar);
      cut.forEach((q, k) => {
        ring(F, insetPoly(q, -0.07), q, -0.02, 0.06, C.trim);
        ring(F, insetPoly(q, -0.012), q, -t, 0.02, C.reveal);
        if (glass && holes[k][4] !== 'door') glaze(F, G, q, { z: -0.12, bars: 'cross', c: C.frame, glass: C.glass });
      });
      m.premultiply(turn);
      moved(S, m, a); moved(F, m, b); moved(G, m, c);
    };
    const rows = [];
    for (let k = 0; k < p.windows && i % p.every === 0; k++) {
      const y = (H * (k + (i ? 0.62 : 0.8))) / p.windows, w = Math.min(0.75, half * at(y) * 1.05);
      if (w > 0.16) rows.push([p.glazed ? w : Math.min(0.24, w), y - 0.55, Math.min(H - 0.25, y + 0.5), p.shape]);
    }
    const entry = p.door && i === 0 ? [[doorW, 0.02, doorH, 'segmentalArch', 'door']] : [], low = (h) => h[2] < foot - 0.15, high = (h) => h[1] > foot + 0.1;
    if (foot > 0.05) side(0, foot, p.base, 0.05, [...(foot > doorH + 0.2 ? entry : []), ...rows.filter((h) => low(h) && !(entry.length && h[1] < doorH + 0.2))], p.glazed);
    side(foot, H, p.cladding, 0, [...(foot < 0.05 ? entry : []), ...rows.filter((h) => high(h) && !(entry.length && h[1] < doorH + 0.2))], p.glazed);
    if (entry.length) {
      // a door leaf in its opening; over a low foot it stands in a porch that carries it through both courses
      const z = at(0) + (foot > 0.05 ? 0.05 : 0), hinge = pivot('doorL', [-doorW / 2 + 0.03, 0.03, z - 0.12]), leaf = [];
      for (let b = 0; b < 5; b++) span(leaf, (b * (doorW - 0.06)) / 5 + 0.004, ((b + 1) * (doorW - 0.06)) / 5 - 0.004, 0, doorH - 0.1, -0.03, 0.03, b % 2 ? C.door : C.painted);
      span(leaf, 0.02, doorW - 0.08, 0.35, 0.47, 0.03, 0.05, C.metal); span(leaf, 0.02, doorW - 0.08, 1.45, 1.57, 0.03, 0.05, C.metal);
      assemble(hinge, [['door', leaf, MAT]], true);
      pivots.push(hinge);
      if (foot > 0.05 && foot <= doorH + 0.2) {
        span(F, -doorW / 2 - 0.22, -doorW / 2, 0, doorH + 0.12, z - 0.35, z + 0.12, C.stone); span(F, doorW / 2, doorW / 2 + 0.22, 0, doorH + 0.12, z - 0.35, z + 0.12, C.stone);
        span(F, -doorW / 2 - 0.3, doorW / 2 + 0.3, doorH + 0.02, doorH + 0.24, z - 0.35, z + 0.2, C.stone2);
        span(F, -doorW / 2, doorW / 2, 0, doorH + 0.02, z - 0.34, z - 0.3, C.reveal);
      }
    }
    // the rim at the top, and a corner board down each edge of a boarded tower
    const a = F.length, rt = at(H);
    addBeam(F, [-half * rt - 0.02, H + 0.05, rt - 0.08], [half * rt + 0.02, H + 0.05, rt - 0.08], 0.14, 0.3, C.trim);
    if (!MASONRY.has(p.cladding) && n <= 10) addBeam(F, [half * (at(foot) + 0.03), foot, at(foot) + 0.03], [half * (rt + 0.03), H, rt + 0.03], 0.12, 0.12, C.trim);
    moved(F, turn, a);
    if (p.gallery > 0.5) {
      const y = Math.min(p.gallery, H - 0.2), r = at(y), o = r + 1.1, b = F.length, c = M.length;
      const plate = (r0, r1, y0, y1, color) => { const q = [[-half * r0, r0], [half * r0, r0], [half * r1, r1], [-half * r1, r1]].map(([x, z]) => new THREE.Vector2(x, -z)); F.push({ g: new THREE.ExtrudeGeometry(new THREE.Shape(q), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0), c: color }); };
      plate(r, o, y - 0.08, y, C.floor);
      for (const s of [-0.5, 0.5]) { addBeam(F, [s * half * r, y - 0.95, r - 0.02], [s * half * o, y - 0.1, o - 0.12], 0.09, 0.09, C.beam); addBeam(F, [s * half * r, y - 0.13, r - 0.1], [s * half * o, y - 0.13, o - 0.02], 0.09, 0.1, C.beam); }
      for (const h of [0.5, 1]) addBeam(F, [-half * o, y + h, o - 0.05], [half * o, y + h, o - 0.05], 0.06, 0.06, C.trim);
      for (const s of [-1, -0.5, 0, 0.5]) addBeam(F, [s * half * o, y, o - 0.05], [s * half * o, y + 1, o - 0.05], s === -1 ? 0.09 : 0.05, s === -1 ? 0.09 : 0.05, C.trim);
      moved(F, turn, b); moved(M, turn, c);
    }
  }
  assemble(root, [['shell', S, MAT], ['trim', F, MAT], ['metal', M, METAL], ['glass', G, GLASS]], p.mergeForProduction);
  for (const q of pivots) root.add(q);
  root.userData.top = at(H);
  return root;
}
export default createAsset;
