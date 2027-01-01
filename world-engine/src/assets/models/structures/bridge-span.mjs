/*
 * Bridge: carries a path or road over water. A humpback of stone arches, a timber trestle, a covered bridge, a steel truss,
 * a suspension footbridge, a garden moon bridge, stepping stones, a boardwalk, a bridge of logs, a pier on iron piles,
 * plate girders for a railway and a planted bridge for wildlife. The way over runs
 * along z; the land it joins is at y = 0, and piers reach down below it by `drop`.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addCylinder, addLathe, addTube, addWire, as, assemble, BASE, bindPart, COLORWAYS, core, covered, facet,
  MAT, METAL, moved, NOW, prism, rng, seam, shade, skin, SMOOTH, span, zonesFor,
} from './kit.mjs';
import { addPlant } from './lib/green.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'bridge-span', name: 'Bridge', category: 'Crossings', summary: 'Stone arches, a timber trestle, a covered bridge, a steel truss, a suspension footbridge, a moon bridge, stepping stones, a boardwalk, logs, a pier, plate girders and a planted bridge for wildlife.' };
export const VARIANTS = {
  'stone-arches': { label: 'Stone bridge', params: {} },
  trestle: { label: 'Timber bridge', params: { type: 'timber', length: 12, width: 3, colorway: 'forest-cabin' } },
  covered: { label: 'Covered bridge', params: { type: 'covered', length: 18, width: 4.4, colorway: 'forest-cabin', clad: '#8a3b2c' } },
  truss: { label: 'Steel truss bridge', params: { type: 'truss', length: 26, width: 5, colorway: 'forest-cabin' } },
  suspension: { label: 'Rope bridge', params: { type: 'suspension', length: 22, width: 1.3, colorway: 'cottage' } },
  moon: { label: 'Moon bridge', params: { type: 'moon', length: 6.5, width: 1.8, rise: 1.5, colorway: 'forest-cabin', painted: '#a8372b' } },
  'stepping-stones': { label: 'Stepping stones', params: { type: 'stones', length: 9, width: 1, drop: 0.7, colorway: 'limestone' } },
  boardwalk: { label: 'Boardwalk', params: { type: 'boardwalk', length: 14, width: 1.8, colorway: 'cottage' } },
  pier: { label: 'Pier deck', params: { type: 'pier', length: 18, width: 4, drop: 4, colorway: 'coastal' } },
  green: { label: 'Wildlife bridge', params: { type: 'green', length: 24, width: 12, rise: 1.2, drop: 5.4, spans: 2, colorway: 'monochrome' } },
  girder: { label: 'Railway bridge', params: { type: 'girder', length: 24, width: 4.6, drop: 4, colorway: 'forest-cabin' } },
  plank: { label: 'Log bridge', params: { type: 'logs', length: 6, width: 1.2, colorway: 'forest-cabin' } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'limestone', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  type: { type: 'choice', default: 'arches', options: ['arches', 'timber', 'covered', 'truss', 'suspension', 'moon', 'stones', 'boardwalk', 'logs', 'pier', 'girder', 'green'], label: 'Type', affects: 'geometry', describe: 'What it is.' },
  length: { type: 'range', default: 16, min: 3, max: 60, step: 0.5, unit: 'm', label: 'Length', affects: 'geometry', describe: 'From bank to bank.' },
  width: { type: 'range', default: 4, min: 0.8, max: 16, step: 0.1, unit: 'm', label: 'Width', affects: 'geometry', describe: 'Of the way over it.' },
  rise: { type: 'range', default: 0.9, min: 0, max: 4, step: 0.1, unit: 'm', label: 'Rise', affects: 'geometry', describe: 'How much higher the middle stands than the banks.' },
  drop: { type: 'range', default: 2.4, min: 0.4, max: 12, step: 0.1, unit: 'm', label: 'Drop', affects: 'geometry', describe: 'How far the piers reach down.' },
  spans: { type: 'range', default: 0, min: 0, max: 9, step: 1, label: 'Spans', affects: 'geometry', describe: 'Arches or bays; 0 fits them to the length.' },
  masonry: { type: 'choice', default: 'rubble', options: ['rubble', 'ashlar', 'brick', 'ledgestone'], label: 'Masonry', affects: 'geometry', describe: 'What an arched bridge is built of.' },
  unitScale: { type: 'range', default: 1, min: 0.6, max: 2.5, step: 0.05, label: 'Unit scale', affects: 'geometry', describe: 'Size of the stones.' },
  seed: { type: 'range', default: 2, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Variation of the pieces.' },
  stone: zone('stone', 'Stone'), clad: zone('clad', 'Bricks and boards'), beam: zone('beam', 'Timber'), painted: zone('painted', 'Paint'), roof: zone('roof', 'Roof'),
};
export const rig = {};
export const detach = [];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });
const HEMP = 0x9c8a63;

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, p.type === 'arches' && p.masonry === 'brick' ? { clad: '#a5523a', ...userParams } : userParams), root = new THREE.Group(), S = [], M = [], K = [], R = rng(p.seed), L = p.length, hl = L / 2, W = p.width, hw = W / 2, dn = p.drop, u = p.unitScale;
  root.name = meta.id;
  const hump = (z) => p.rise * (0.5 + 0.5 * Math.cos((Math.PI * z) / hl)), stones = [C.stone, C.stone2, C.stone3], aged = as(C.beam, 'wood-old'), planks = [as(C.floor, 'wood-old'), as(shade(C.floor, 0.86), 'wood-old')];
  // boards across the way, following the hump, each nailed at both ends
  const boards = (top, c = planks, w = hw, gap = 0.012, step = 0.19) => { const n = Math.round(L / step / ({ low: 2, far: 5 }[NOW.detail] ?? 1)), slot = (gap < 0.02 ? seam(gap) : gap) / 2; for (let i = 0; i < n; i++) { const z = -hl + (L * (i + 0.5)) / n, a = Math.atan((top(z + 0.05) - top(z - 0.05)) / 0.1), b = S.length, m = M.length; span(S, -w - R() * 0.03, w + R() * 0.03, -0.05, 0, -L / n / 2 + slot, L / n / 2 - slot, R() < 0.7 ? c[0] : c[1]); const at = new THREE.Matrix4().makeRotationX(-a).setPosition(0, top(z), z); moved(S, at, b); if (NOW.detail === 'high') { for (const s of [-1, 1]) for (const q of [-0.05, 0.05]) M.push({ g: new THREE.CylinderGeometry(0.008, 0.008, 0.006, 5).translate(s * w * 0.78, 0.001, q), c: C.metal }); moved(M, at, m); } } };
  // posts bolted to the outside of the way, a rounded handrail and lower rails between them
  const rail = (top, x, h, bay, c, rows = [1, 0.5]) => { const n = Math.max(2, Math.round(L / bay)), s = Math.sign(x) || 1; for (let i = 0; i <= n; i++) { const z = -hl + 0.06 + ((L - 0.12) * i) / n; addBeam(S, [x, top(z) - 0.24, z], [x, top(z) + h + 0.04, z], 0.1, 0.1, c); addLathe(S, [[0.075, 0], [0.075, 0.02], [0.001, 0.05]], 4, x, top(z) + h + 0.04, z, c, Math.PI / 4, Math.PI * 2 + Math.PI / 4); for (const y of [-0.06, -0.18]) addWire(M, [x + s * 0.045, top(z) + y, z], [x + s * 0.065, top(z) + y, z], C.metal, 0.018, 6); if (i < n) { const z1 = -hl + 0.06 + ((L - 0.12) * (i + 1)) / n; for (const r of rows) addBeam(S, [x - (r === 1 ? 0 : s * 0.065), top(z) + h * r - (r === 1 ? 0.03 : 0), z], [x - (r === 1 ? 0 : s * 0.065), top(z1) + h * r - (r === 1 ? 0.03 : 0), z1], r === 1 ? 0.12 : 0.035, r === 1 ? 0.06 : 0.11, c); } } };
  // pairs of raking posts, capped, braced across, with beams along them that carry the boards
  const trestle = (top, bays, c, spread = 0.35) => {
    for (let i = 0; i <= bays; i++) {
      const z = -hl + 0.3 + ((L - 0.6) * i) / bays, y = top(z) - 0.42;
      for (const s of [-1, 1]) { addWire(S, [s * (hw * 0.8 + spread), -dn, z], [s * hw * 0.78, y, z], c, 0.11, 12); if (W > 2.4) addWire(S, [s * hw * 0.26, -dn, z], [s * hw * 0.26, y, z], c, 0.1, 12); }
      span(S, -hw - 0.12, hw + 0.12, y, y + 0.17, z - 0.11, z + 0.11, c);
      if (dn > 1.2) for (const [a, b, o] of [[-1, 1, 0.13], [1, -1, -0.13]]) { addBeam(S, [a * (hw * 0.8 + spread * 0.7), -dn * 0.65, z + o], [b * hw * 0.8, y - 0.12, z + o], 0.13, 0.055, c); for (const q of [[a * (hw * 0.8 + spread * 0.7), -dn * 0.65 + 0.03], [b * hw * 0.8, y - 0.15]]) addWire(M, [q[0], q[1], z + o + Math.sign(o) * 0.02], [q[0], q[1], z + o + Math.sign(o) * 0.045], C.metal, 0.024, 6); }
    }
    for (const s of W > 2.4 ? [-0.62, -0.2, 0.2, 0.62] : [-0.62, 0.62]) for (let i = 0; i < bays; i++) { const z0 = -hl + (L * i) / bays, z1 = -hl + (L * (i + 1)) / bays; addBeam(S, [s * W * 0.7, top(z0) - 0.15, z0], [s * W * 0.7, top(z1) - 0.15, z1], 0.12, 0.2, c); }
  };
  /** an abutment of masonry under one end */
  const abutment = (z0, z1, w, top) => { const T = [], d = z1 - z0; for (const [len, dep, ry] of [[w * 2, d, 0], [d, w * 2, Math.PI / 2]]) { const o = [[[-len / 2, -dn], [len / 2, -dn], [len / 2, top], [-len / 2, top]]], b = T.length; if (!ry) core(T, o, [], -dep / 2 + 0.05, dep / 2 - 0.05, C.mortar); for (const s of [-1, 1]) skin(T, p.masonry, s, s * (dep / 2 - 0.05), o, [], p.masonry === 'brick' ? [C.clad, C.clad2, C.clad3, C.trim] : [...stones, C.trim], 1.2 * u, 3); moved(T, new THREE.Matrix4().makeRotationY(ry), b); } span(T, -w - 0.08, w + 0.08, top - 0.02, top + 0.12, -d / 2 - 0.08, d / 2 + 0.08, C.quoin); S.push(...moved(T, new THREE.Matrix4().makeTranslation(0, 0, (z0 + z1) / 2))); };

  if (p.type === 'arches') arches();
  else if (p.type === 'timber' || p.type === 'boardwalk') {
    const low = p.type === 'boardwalk', top = low ? () => 0.35 : hump, bays = p.spans || Math.max(2, Math.round(L / (low ? 2 : 3)));
    boards(top, planks, hw, low ? 0.015 : 0.012, low ? 0.145 : 0.19); trestle(top, bays, aged, low ? 0 : 0.35);
    if (low) { for (const s of [-1, 1]) span(S, s * hw - 0.05, s * hw + 0.05, 0.352, 0.42, -hl, hl, aged); rail(top, hw + 0.05, 1, 2, aged, [1, 0.55]); }
    else for (const s of [-1, 1]) rail(top, s * (hw + 0.05), 1.05, L / bays / 2, aged, [1, 0.68, 0.36]);
    if (!low) for (const e of [-1, 1]) abutment(e > 0 ? hl - 0.35 : -hl - 0.5, e > 0 ? hl + 0.5 : -hl + 0.35, hw + 0.25, -0.44);
  } else if (p.type === 'pier') {
    // rows of iron piles tied by rods, girders along them, and boards across
    const bays = p.spans || Math.max(2, Math.round(L / 3)), rows = Math.max(2, Math.round(W / 2.8) + 1), iron = as(shade(C.metal, 1.1), 'metal-painted'), x = (j) => -hw + 0.3 + ((W - 0.6) * j) / (rows - 1), z = (i) => -hl + 0.4 + ((L - 0.8) * i) / bays, y = -0.42;
    boards(() => 0, planks, hw, 0.012, 0.17); for (const s of [-1, 1]) span(S, s * hw - 0.07, s * hw + 0.07, -0.3, 0.06, -hl, hl, aged); for (let j = 0; j < rows; j++) { span(M, x(j) - 0.06, x(j) + 0.06, -0.36, -0.33, -hl, hl, iron); span(M, x(j) - 0.012, x(j) + 0.012, -0.33, -0.08, -hl, hl, iron); span(M, x(j) - 0.06, x(j) + 0.06, -0.08, -0.05, -hl, hl, iron); }
    for (let i = 0; i <= bays; i++) { span(S, -hw - 0.1, hw + 0.1, y - 0.12, y + 0.06, z(i) - 0.1, z(i) + 0.1, aged); for (let j = 0; j < rows; j++) { addLathe(M, [[0.115, -dn], [0.115, y - 0.4], [0.17, y - 0.24], [0.17, y - 0.12]], 14, x(j), 0, z(i), iron); addLathe(M, [[0.11, -dn * 0.5], [0.16, -dn * 0.5], [0.16, -dn * 0.5 + 0.1], [0.11, -dn * 0.5 + 0.1]], 14, x(j), 0, z(i), iron); if (dn > 1.4) { const lo = -dn * 0.82, hi = y - 0.3; if (j) for (const [a, b] of [[lo, hi], [hi, lo]]) addWire(M, [x(j - 1), a, z(i)], [x(j), b, z(i)], iron, 0.02, 6); if (i && i % 2 && (j === 0 || j === rows - 1)) for (const [a, b] of [[lo, hi], [hi, lo]]) addWire(M, [x(j), a, z(i - 1)], [x(j), b, z(i)], iron, 0.02, 6); } } }
  } else if (p.type === 'green') arches();
  else if (p.type === 'covered') coveredWay();
  else if (p.type === 'truss') truss();
  else if (p.type === 'girder') girders();
  else if (p.type === 'suspension') {
    const sag = 0.045 * L, top = (z) => 0.05 - sag * (1 - (z / hl) ** 2), T = 2.2, main = (z) => T - (T - 1.05 + sag) * (1 - (z / hl) ** 2), rope = as(HEMP, 'rope');
    boards(top, planks, hw, 0.045, 0.24);
    for (const s of [-1, 1]) {
      const x = s * (hw + 0.05), pts = (f) => Array.from({ length: 17 }, (_, i) => { const z = -hl + (L * i) / 16; return [x, f(z), z]; });
      addTube(S, pts(main), 0.034, rope, 40, 8); addTube(S, pts((z) => top(z) - 0.06), 0.034, rope, 40, 8); addTube(S, pts((z) => (top(z) + main(z)) / 2), 0.014, rope, 40, 6);
      // hangers in a zigzag, lashed at the knots
      const n = Math.round(L / 0.55); for (let i = 0; i < n; i++) { const z = -hl + (L * i) / n, z1 = -hl + (L * (i + 1)) / n; addWire(S, [x, i % 2 ? top(z) - 0.05 : main(z), z], [x, i % 2 ? main(z1) : top(z1) - 0.05, z1], rope, 0.009, 5); if (i % 2) K.push({ g: new THREE.TorusGeometry(0.04, 0.012, 5, 10).translate(x, main(z1), z1), c: HEMP }); }
      for (const e of [-1, 1]) {
        addWire(S, [x + s * 0.12, -0.7, e * (hl + 0.15)], [x, T + 0.35, e * (hl + 0.15)], aged, 0.13, 12); addWire(S, [x + s * 0.1, 0.1, e * (hl + 1.25)], [x, T - 0.25, e * (hl + 0.2)], aged, 0.08, 10);
        for (const y of [T - 0.06, T + 0.02, T + 0.1]) K.push({ g: new THREE.TorusGeometry(0.135, 0.022, 6, 16).rotateX(Math.PI / 2).translate(x + s * 0.005, y, e * (hl + 0.15)), c: HEMP });
        addTube(S, [[x, T, e * (hl + 0.15)], [x + s * 0.14, T * 0.52, e * (hl + 1.2)], [x + s * 0.3, 0.05, e * (hl + 2.3)]], 0.034, rope, 12, 8); addWire(S, [x + s * 0.32, 0.28, e * (hl + 2.18)], [x + s * 0.28, -0.3, e * (hl + 2.42)], aged, 0.06, 8); K.push({ g: new THREE.TorusGeometry(0.075, 0.025, 6, 12).rotateX(1.2).translate(x + s * 0.31, 0.12, e * (hl + 2.27)), c: HEMP });
      }
    }
    for (const e of [-1, 1]) { addWire(S, [-hw - 0.35, T + 0.2, e * (hl + 0.15)], [hw + 0.35, T + 0.2, e * (hl + 0.15)], aged, 0.09, 12); abutment(e > 0 ? hl - 0.15 : -hl - 0.95, e > 0 ? hl + 0.95 : -hl + 0.15, hw + 0.3, -0.1); }
  } else if (p.type === 'moon') {
    const r = p.rise || 1, top = (z) => r * Math.max(0, 1 - (z / hl) ** 2), n = 26, red = C.painted, brass = 0xc9a24a;
    boards(top, planks, hw, 0.014, 0.2);
    for (const s of [-1, 1]) {
      const x = s * (hw + 0.02), run = (dy, y1, w, d) => { for (let i = 0; i < n; i++) { const z0 = -hl + (L * i) / n, z1 = -hl + (L * (i + 1)) / n; addBeam(S, [y1, top(z0) + dy, z0 - 0.004], [y1, top(z1) + dy, z1 + 0.004], w, d, red); } };
      run(-0.21, s * hw * 0.92, 0.14, 0.3); run(0.84, x, 0.1, 0.075); run(0.9, x, 0.14, 0.03); run(0.46, x, 0.05, 0.075); run(0.14, x, 0.05, 0.075);
      const posts = 6; for (let i = 0; i <= posts; i++) { const z = -hl + (L * i) / posts, end = i % posts === 0; addCylinder(S, end ? 0.07 : 0.05, end ? 0.07 : 0.05, end ? 1.35 : 1.0, 14, x, top(z) + (end ? 0.5 : 0.4), z, red); if (end) { addLathe(M, [[0.075, 0], [0.085, 0.03], [0.07, 0.07], [0.05, 0.09], [0.075, 0.15], [0.07, 0.21], [0.02, 0.27], [0.001, 0.33]], 14, x, top(z) + 1.17, z, brass); addLathe(M, [[0.074, 0], [0.074, 0.06]], 14, x, top(z) + 0.98, z, brass); } else addLathe(M, [[0.054, 0], [0.054, 0.05]], 12, x, top(z) + 0.7, z, brass); }
    }
    for (const z of [-hl * 0.45, hl * 0.45]) { for (const s of [-1, 1]) addCylinder(S, 0.1, 0.12, dn + top(z) - 0.2, 14, s * hw * 0.8, (top(z) - 0.2 - dn) / 2, z, red); addBeam(S, [-hw * 1.05, top(z) - 0.45, z], [hw * 1.05, top(z) - 0.45, z], 0.16, 0.12, red); }
    for (const e of [-1, 1]) { span(S, -hw - 0.35, hw + 0.35, -0.35, 0.05, e > 0 ? hl - 0.1 : -hl - 0.55, e > 0 ? hl + 0.55 : -hl + 0.1, as(C.stone, 'rock-sandstone')); }
  } else if (p.type === 'stones') {
    const n = Math.round(L / 0.85);
    for (let i = 0; i < n; i++) {
      // a flat-topped boulder, worn round at its edge and wet with weed below
      const z = -hl + (L * (i + 0.5)) / n, r = 0.34 + R() * 0.12, sides = 14, x = (R() - 0.5) * 0.3, turn = R() * 6.28, wob = Array.from({ length: sides + 1 }, (_, k) => (k === sides ? 0 : 0.86 + 0.24 * R())); wob[sides] = wob[0];
      const g = new THREE.LatheGeometry([[r * 1.3, -dn], [r * 1.22, -0.05], [r * 1.08, 0.09], [r * 0.93, 0.155], [r * 0.7, 0.17], [0.001, 0.165]].map(([a, b]) => new THREE.Vector2(a, b)), sides), a = g.attributes.position;
      for (let v = 0; v < a.count; v++) { const k = Math.floor(v / 6) % (sides + 1), f = wob[k]; a.setX(v, a.getX(v) * f * 1.14); a.setZ(v, a.getZ(v) * f * 0.9); }
      g.computeVertexNormals(); S.push({ g: g.rotateY(turn).translate(x, 0, z), c: as(shade(stones[i % 3], 0.9 + R() * 0.15), ['rock-lichen', 'rock-sea', 'rock-brown'][i % 3]) });
      if (R() < 0.6) addPlant(K, 'grass', x + (R() < 0.5 ? -1 : 1) * r * 1.15, -0.02, z + (R() - 0.5) * r, 0.24 + R() * 0.16, R, [0x5f7d3f, 0x74904a, 0x86a055]);
    }
  } else {
    const n = Math.max(3, Math.round(W / 0.32)), bark = as(C.beam, 'bark-pine');
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (W / n), r = (W / n) * 0.5, o = (R() - 0.5) * 0.3, len = L + 0.4 + R() * 0.5; addCylinder(S, r * 0.94, r, len, 16, x, -r * 0.4, o, shade(bark, 0.9 + R() * 0.25), Math.PI / 2, 0, 0); for (const e of [-1, 1]) addCylinder(S, r * 0.86, r * 0.86, 0.012, 16, x, -r * 0.4, o + e * (len / 2 + 0.004), as(0xc9a77a, 'wood-cracked'), Math.PI / 2); }
    // flattened on top with boards nailed over
    boards(() => W / n * 0.36 + 0.05, planks, hw * 0.92, 0.03, 0.22);
    rail(() => 0.14, hw + 0.02, 0.95, L / 3, aged, [1, 0.5]);
    for (const z of [-hl, hl]) abutment(z - 0.35, z + 0.35, hw + 0.25, -0.32);
  }
  return assemble(root, [['solid', S, MAT], ['metal', M, METAL], ['soft', K, SMOOTH]], p.mergeForProduction);

  function arches() {
    const meadow = p.type === 'green', wall = meadow ? 'concrete' : p.masonry, n = p.spans || Math.max(1, Math.round(L / 7)), pier = Math.min(1.2, (L / n) * 0.2), a = (L - pier * (n + 1)) / n, spring = -dn * 0.45, P = meadow ? 0.5 : 0.82, thick = 0.38, out = hw + thick, tones = p.masonry === 'brick' ? [C.clad, C.clad2, C.clad3, C.trim] : [...stones, C.trim], road = meadow ? as(0x7d9550, 'grass-meadow') : as(0x9c917f, 'paving-setts'), lift = meadow ? 0.34 : 0;
    const at = Array.from({ length: n }, (_, i) => { const c = -hl + pier + a / 2 + i * (a + pier), peak = Math.min(hump(c) - 0.5, spring + a * 0.5); return { c, r: peak - spring }; }), arc = (o, t, e = 0) => [o.c - Math.cos(t) * (a / 2 + e), spring + Math.sin(t) * (o.r + e)];
    // the side walls: laid in the plane of the length, cut by the arches, then stood along it
    const cells = Math.max(8, Math.round(L / 0.9)), strip = (low) => Array.from({ length: cells }, (_, i) => { const x0 = -hl + (L * i) / cells, x1 = -hl + (L * (i + 1)) / cells; return [[x0, low ? -dn : hump(x0) - 0.12], [x1, low ? -dn : hump(x1) - 0.12], [x1, hump(x1) + P], [x0, hump(x0) + P]]; });
    const holes = at.map((o) => { const m = 22, v = [[o.c - a / 2, -dn - 1], [o.c + a / 2, -dn - 1]]; for (let k = m; k >= 0; k--) v.push(arc(o, (Math.PI * k) / m)); return v; });
    for (const s of [-1, 1]) {
      const T = [];
      core(T, strip(true), holes, hw + 0.05, out - 0.05, C.mortar); skin(T, wall, 1, out - 0.05, strip(true), holes, tones, 1.25 * u, 5); skin(T, wall, -1, hw + 0.05, strip(false), [], tones, 1.25 * u, 6);
      // the ring of cut stones round each arch, a course of flat ones over it, and the band at the level of the road
      for (const o of at) { const v = Math.max(11, Math.round((a + o.r) * 1.35 / 0.3) | 1); for (let k = 0; k < v; k++) { const t0 = Math.PI * (k / v) + 0.006, t1 = Math.PI * ((k + 1) / v) - 0.006, key = k === (v - 1) / 2, h = key ? 0.56 : 0.4 + (k % 2) * 0.05; prism(T, [arc(o, t0), arc(o, t1), arc(o, t1, h), arc(o, t0, h)], out - 0.14, out + (key ? 0.09 : 0.045), [C.quoin, shade(C.quoin, 0.93), shade(C.quoin, 1.05)][k % 3], 2); } }
      for (let i = 0; i < cells * 2; i++) { const x0 = -hl + (L * i) / cells / 2, x1 = -hl + (L * (i + 1)) / cells / 2; prism(T, [[x0 + 0.003, hump(x0) - 0.17], [x1 - 0.003, hump(x1) - 0.17], [x1 - 0.003, hump(x1) - 0.03], [x0 + 0.003, hump(x0) - 0.03]], out - 0.1, out + 0.07, C.quoin, 2); }
      // coping stones on the parapet, each a little uneven
      for (let i = 0, m = Math.round(L / 0.72); i < m; i++) { const x0 = -hl + (L * i) / m + 0.006, x1 = -hl + (L * (i + 1)) / m - 0.006, h = 0.17 + R() * 0.02; prism(T, [[x0, hump(x0) + P - 0.01], [x1, hump(x1) + P - 0.01], [x1, hump(x1) + P + h], [x0, hump(x0) + P + h]], hw - 0.06, out + 0.06, shade(C.quoin, 0.92 + R() * 0.16), 2); }
      moved(T, new THREE.Matrix4().makeRotationY(s > 0 ? Math.PI / 2 : -Math.PI / 2)); S.push(...T);
      // end posts
      for (const e of [-1, 1]) { const x = s * (hw + thick / 2), z = e * (hl + 0.12), y = hump(hl) + P; for (let k = 0, m = Math.ceil((y + 0.35) / 0.32); k < m; k++) span(S, x - 0.3 - (k % 2) * 0.012, x + 0.3 + (k % 2) * 0.012, -0.12 + k * 0.32 + 0.004, -0.12 + (k + 1) * 0.32 - 0.004, z - 0.3, z + 0.3, shade(C.quoin, 0.92 + R() * 0.16)); S.push({ g: new THREE.ConeGeometry(0.47, 0.26, 4, 1).rotateY(Math.PI / 4).translate(x, -0.12 + Math.ceil((y + 0.35) / 0.32) * 0.32 + 0.13, z), c: C.quoin }); }
    }
    // the vaults, the piers with their pointed cutwaters, and the cobbled road
    const inside = covered(meadow ? 'concrete' : p.masonry === 'brick' ? 'brick' : 'ashlar', !meadow && p.masonry === 'brick' ? C.clad : C.stone2);
    for (const o of at) { const g = new THREE.CylinderGeometry(1, 1, 2 * out - 0.1, 26, 1, true, 0, Math.PI), q = g.attributes.position, m = g.attributes.normal; for (let k = 0; k < q.count; k++) { const sx = Math.cos((Math.PI * (k % 27)) / 26), sy = Math.sin((Math.PI * (k % 27)) / 26), x = q.getY(k); q.setXYZ(k, x, spring + sy * o.r, o.c - sx * (a / 2)); const l = Math.hypot(sx * o.r, sy * a / 2) || 1; m.setXYZ(k, 0, -(sy * a / 2) / l, (sx * o.r) / l); } g.type = 'BufferGeometry'; turnIn(g, o.c, spring); S.push({ g, c: inside }); }
    for (let i = 0; i <= n; i++) {
      const z = -hl + i * (a + pier) + pier / 2, T = [], face = covered(wall, tones[0]); for (const s of [-1, 1]) { const o = [[[-out + 0.05, -dn], [out - 0.05, -dn], [out - 0.05, spring + 0.02], [-out + 0.05, spring + 0.02]]]; skin(T, wall, s, s * (pier / 2 - 0.05), o, [], tones, 1.25 * u, 8 + i); } core(T, [[[-out + 0.05, -dn], [out - 0.05, -dn], [out - 0.05, spring + 0.02], [-out + 0.05, spring + 0.02]]], [], -pier / 2 + 0.05, pier / 2 - 0.05, C.mortar); S.push(...moved(T, new THREE.Matrix4().makeTranslation(0, 0, z)));
      if (i && i < n) for (const s of [-1, 1]) { const h = spring + Math.min(1.1, dn * 0.5), nose = pier * 0.72, pts = [[out - 0.02, -pier / 2], [out + nose, 0], [out - 0.02, pier / 2]], wall = (A, B) => { const v = [[s * A[0], -dn, z + A[1]], [s * B[0], -dn, z + B[1]], [s * B[0], h, z + B[1]], [s * A[0], h, z + A[1]]], f = s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap((k) => v[k]), 3)); S.push({ g, c: face }); }, cap = (A, B) => { const v = [[s * A[0], h, z + A[1]], [s * B[0], h, z + B[1]], [s * (out - 0.02), h + 0.62, z]], f = s > 0 ? [0, 2, 1] : [0, 1, 2], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap((k) => v[k]), 3)); S.push({ g, c: C.quoin }); }; const big = pts.map(([x, y]) => [x + (x > out ? 0.07 : 0), y * 1.1]); wall(pts[0], pts[1]); wall(pts[1], pts[2]); cap(big[0], big[1]); cap(big[1], big[2]); }
    }
    for (let i = 0; i < cells * 2; i++) { const z0 = -hl + (L * i) / cells / 2, z1 = -hl + (L * (i + 1)) / cells / 2, v = [[-hw - 0.06, hump(z0) + lift, z0], [-hw - 0.06, hump(z1) + lift, z1], [hw + 0.06, hump(z1) + lift, z1], [hw + 0.06, hump(z0) + lift, z0]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((k) => v[k]), 3)); S.push({ g, c: road }); }
    if (meadow) {
      // hedges along both edges hide the traffic; between them grass, flowers, logs and stones to shelter under
      const green = [0x5f7d3f, 0x74904a, 0x86a055], ground = (z) => hump(z) + lift - 0.02; for (const s of [-1, 1]) for (let z = -hl + 0.4; z < hl - 0.3; z += 0.62) addPlant(K, 'bush', s * (hw - 0.55 - R() * 0.35), ground(z), z, 1.05 + R() * 0.75, R, green, R() < 0.3 ? 0xf3ede0 : undefined);
      for (let i = 0; i < L * W * 0.55; i++) { const z = -hl + R() * L, x = (R() - 0.5) * (W - 2.4), kind = ['grass', 'grass', 'flower', 'grass', 'fern'][Math.floor(R() * 5)]; addPlant(K, kind, x, ground(z), z, 0.3 + R() * 0.35, R, green, [0xf2f0e4, 0xd46a9a, 0xe8b23a, 0x7a6fc0][Math.floor(R() * 4)]); }
      for (let i = 0; i < Math.round(L / 6); i++) { const z = -hl * 0.8 + (i * L * 0.8) / Math.max(1, Math.round(L / 6) - 1), x = (R() - 0.5) * (W - 5); addCylinder(S, 0.19, 0.24, 1.8 + R() * 1.6, 14, x, ground(z) + 0.16, z, as(C.beam, 'bark-mossy'), Math.PI / 2, 0, R() * 3); }
    } else for (let i = 0; i < L * 1.6; i++) { // grass gets a hold where the parapet meets the road
      const z = -hl + R() * L, s = R() < 0.5 ? -1 : 1; addPlant(K, 'grass', s * (hw - 0.03 - R() * 0.1), hump(z) - 0.01, z, 0.1 + R() * 0.1, R, [0x6f8a4a, 0x86a055, 0x9aa860]); }
  }
  /** turns the faces of a vault towards its middle (x, height, along z) */
  function turnIn(g, z0, y0) { const q = g.attributes.position, m = g.attributes.normal, f = g.index.array, A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(); for (let k = 0; k < f.length; k += 3) { A.fromBufferAttribute(q, f[k]); B.fromBufferAttribute(q, f[k + 1]).sub(A); D.fromBufferAttribute(q, f[k + 2]).sub(A); const w = B.cross(D); if (w.y * (y0 - A.y) + w.z * (z0 - A.z) < 0) [f[k + 1], f[k + 2]] = [f[k + 2], f[k + 1]]; } for (let k = 0; k < q.count; k++) { const y = y0 - q.getY(k), z = z0 - q.getZ(k); if (m.getY(k) * y + m.getZ(k) * z < 0) m.setXYZ(k, 0, -m.getY(k), -m.getZ(k)); } }

  function coveredWay() {
    const top = () => 0, H = 3.3, n = Math.max(3, Math.round(L / 3)), boardsTone = [C.clad, C.clad2, C.clad3].map((c) => covered('verticalWood', c));
    boards(top, planks, hw - 0.1, 0.008, 0.24);
    for (const s of [-1, 1]) {
      const x = s * hw; span(S, x - 0.16, x + 0.16, -0.46, -0.06, -hl, hl, aged); span(S, x - 0.12, x + 0.12, H - 0.22, H, -hl, hl, aged);
      // the truss inside: posts, crossed braces and an arch bolted over them
      for (let i = 0; i <= n; i++) { const z = -hl + 0.12 + ((L - 0.24) * i) / n; span(S, x - 0.11, x + 0.11, 0, H - 0.2, z - 0.11, z + 0.11, aged); if (i < n) { const z1 = -hl + 0.12 + ((L - 0.24) * (i + 1)) / n; addBeam(S, [x + 0.05, 0.02, z], [x + 0.05, H - 0.25, z1], 0.16, 0.09, aged); addBeam(S, [x - 0.05, 0.02, z1], [x - 0.05, H - 0.25, z], 0.16, 0.09, aged); } }
      for (let i = 0, m = 22; i < m; i++) { const z0 = -hl + 0.3 + ((L - 0.6) * i) / m, z1 = -hl + 0.3 + ((L - 0.6) * (i + 1)) / m, y = (z) => 0.1 + (H - 0.6) * (1 - (z / (hl - 0.3)) ** 2); addBeam(S, [x - s * 0.16, y(z0), z0], [x - s * 0.16, y(z1), z1], 0.11, 0.24, aged); }
      // boards outside, open along the top under the eaves, with a window opening in the middle bay
      const w = 0.2, open = (z) => Math.abs(z) < 0.75 && L > 9; for (let z = -hl; z < hl - 0.01; z += w) { const x0 = x + s * 0.12 - 0.013, x1 = x + s * 0.12 + 0.013, z0 = z + 0.004, z1 = Math.min(hl, z + w - 0.004), c = boardsTone[Math.floor(R() * 3)], lo = -0.36 - R() * 0.03; if (open(z + w / 2)) { span(S, x0, x1, lo, 1.05, z0, z1, c); span(S, x0, x1, 1.95, H * 0.7, z0, z1, c); } else span(S, x0, x1, lo, H * 0.7, z0, z1, c); }
      if (L > 9) for (const [y0, y1, z0, z1] of [[1.0, 1.07, -0.82, 0.82], [1.93, 2.0, -0.82, 0.82], [1.0, 2.0, -0.82, -0.75], [1.0, 2.0, 0.75, 0.82]]) span(S, x + s * 0.12 - 0.05, x + s * 0.12 + 0.05, y0, y1, z0, z1, covered('verticalWood', C.trim));
      span(S, x + s * 0.12 - 0.05, x + s * 0.12 + 0.05, H * 0.7, H * 0.7 + 0.06, -hl, hl, covered('verticalWood', C.trim));
    }
    for (let i = 0; i <= n; i++) { const z = -hl + 0.12 + ((L - 0.24) * i) / n; span(S, -hw, hw, H - 0.2, H - 0.02, z - 0.09, z + 0.09, aged); for (const s of [-1, 1]) addBeam(S, [s * (hw - 0.05), H - 0.95, z], [s * (hw - 0.75), H - 0.2, z], 0.12, 0.09, aged); for (const s of [-1, 1]) addBeam(S, [s * hw, H, z], [0, H + hw * 0.85 - 0.12, z], 0.12, 0.09, aged); }
    const rise = hw * 0.85, o = 0.45, e = hw + o, y = H - (o * rise) / hw, under = [];
    for (const s of [-1, 1]) facet(S, under, under, s > 0 ? [[e, y, hl + 0.7], [e, y, -hl - 0.7], [0, H + rise, -hl - 0.7], [0, H + rise, hl + 0.7]] : [[-e, y, -hl - 0.7], [-e, y, hl + 0.7], [0, H + rise, hl + 0.7], [0, H + rise, -hl - 0.7]], 'shingle', [C.roof, C.roof2, C.roof3, C.trim], { t: 0.08, deckC: aged, u: 1.7 * u, seed: p.seed });
    S.push(...under);
    for (const s of [-1, 1]) addBeam(S, [s * 0.08, H + rise + 0.05, -hl - 0.72], [s * 0.08, H + rise + 0.05, hl + 0.72], 0.2, 0.025, covered('shingle', C.roof2));
    // the portals: boards round an arched way in, a name board over it
    for (const z of [-hl - 0.62, hl + 0.62]) {
      const r = hw - 0.25, q = Math.sign(z); for (let i = 0; i < Math.round((W + 0.6) / 0.2); i++) { const x0 = -hw - 0.3 + i * 0.2, x1 = x0 + 0.192, m = (x0 + x1) / 2, lo = Math.abs(m) < r ? 2.1 + Math.sqrt(1 - (m / r) ** 2) * 0.75 : -0.36, hi = (v) => H + rise * (1 - Math.abs(v) / hw) - 0.1; if (hi(m) > lo) { const T = []; prism(T, [[x0, lo], [x1, lo], [x1, Math.max(lo + 0.01, hi(x1))], [x0, Math.max(lo + 0.01, hi(x0))]], -0.014, 0.014, boardsTone[i % 3], 2); S.push(...moved(T, new THREE.Matrix4().makeTranslation(0, 0, z))); } }
      const trim = covered('verticalWood', C.trim); for (const s of [-1, 1]) { addBeam(S, [s * (r + 0.02), -0.3, z], [s * (r + 0.02), 2.15, z], 0.15, 0.09, trim); addBeam(S, [s * (hw + 0.42), y + 0.02, z + q * 0.05], [0, H + rise + 0.02, z + q * 0.05], 0.17, 0.04, trim); } for (let k = 0, m = 12; k < m; k++) { const t0 = (Math.PI * k) / m, t1 = (Math.PI * (k + 1)) / m, Q = (t) => [Math.cos(t) * (r + 0.02), 2.1 + Math.sin(t) * 0.77, z + q * 0.02]; addBeam(S, Q(t0), Q(t1), 0.15, 0.05, trim); }
      span(S, -0.9, 0.9, H + 0.08, H + 0.4, z + q * 0.02 - 0.025, z + q * 0.02 + 0.025, trim);
    }
    for (const z of [-hl + 0.6, ...(L > 14 ? [0] : []), hl - 0.6]) abutment(z - 0.6, z + 0.6, hw + 0.45, -0.58);
  }

  /** two deep girders of riveted plates with the way between them, on masonry piers where it is long */
  function girders() {
    const n = p.spans || Math.ceil(L / 24), deep = Math.min(2.4, Math.max(1.15, L / n / 10)), top = 0.62, c = C.painted, x0 = hw + 0.2, low = NOW.detail === 'low' || NOW.detail === 'far';
    for (const s of [-1, 1]) {
      const x = s * x0;
      span(M, x - 0.012, x + 0.012, top - deep, top, -hl, hl, c);
      for (const y of [top, top - deep]) { span(M, x - 0.2, x + 0.2, y - 0.02, y + 0.02, -hl, hl, c); span(M, x - 0.15, x + 0.15, y - 0.045, y + 0.045, -hl + 0.8, hl - 0.8, c); }
      // stiffeners, each between two angles, with a row of rivets along the flanges
      const m = Math.max(3, Math.round(L / 1.25));
      for (let i = 0; i <= m; i++) {
        const z = -hl + 0.06 + ((L - 0.12) * i) / m;
        span(M, x - 0.13, x + 0.13, top - deep + 0.03, top - 0.03, z - 0.012, z + 0.012, c);
        if (!low && i < m) for (let q = 0; q < 5; q++) for (const y of [top - 0.11, top - deep + 0.11]) M.push({ g: new THREE.SphereGeometry(0.02, 5, 3).scale(0.5, 1, 1).translate(x + s * 0.014, y, z + ((q + 0.5) * (L - 0.12)) / m / 5), c });
      }
    }
    // beams across from girder to girder, two under the rails, and the boards of the deck
    const k = Math.max(2, Math.round(L / 2.5)), steel = shade(c, 0.9);
    for (let i = 0; i <= k; i++) { const z = -hl + 0.15 + ((L - 0.3) * i) / k; span(M, -x0, x0, -0.52, -0.16, z - 0.01, z + 0.01, steel); for (const y of [-0.16, -0.52]) span(M, -x0, x0, y - 0.012, y + 0.012, z - 0.1, z + 0.1, steel); }
    for (const x of [-0.76, 0.76]) span(M, x - 0.09, x + 0.09, -0.3, -0.06, -hl, hl, steel);
    boards(() => 0, planks, hw, 0.02, 0.26);
    for (const e of [-1, 1]) abutment(e > 0 ? hl - 0.55 : -hl - 0.75, e > 0 ? hl + 0.75 : -hl + 0.55, x0 + 0.35, top - deep - 0.06);
    for (let i = 1; i < n; i++) { const z = -hl + (L * i) / n, y = top - deep - 0.06; abutment(z - 0.65, z + 0.65, x0 + 0.3, y - 0.32); span(S, -x0 - 0.5, x0 + 0.5, y - 0.32, y, z - 0.85, z + 0.85, C.stone); }
  }
  function truss() {
    const top = () => 0, H = Math.min(5, L * 0.18 + 1), n = p.spans || Math.max(4, 2 * Math.round(L / 6)), c = C.painted, x0 = hw;
    boards(top, planks, hw - 0.16, 0.006, 0.24);
    /** a rolled girder from a to b: a web between two flanges, `w` across and `h` deep; flanges face x */
    const girder = (a, b, w, h, t = 0.018) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), y = d.normalize(), x = Math.abs(y.x) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0), z = new THREE.Vector3().crossVectors(x, y).normalize(), T = [-1, 1].map((s) => ({ g: new THREE.BoxGeometry(w, l, t).translate(0, 0, (s * h) / 2), c })); T.push({ g: new THREE.BoxGeometry(0.014, l, h), c }); M.push(...moved(T, new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2))); };
    const rivets = (x, y, z, w, h) => { for (const s of [-1, 1]) for (const a of [-1, 0, 1]) for (const b of [-1, 1]) M.push({ g: new THREE.SphereGeometry(0.022, 6, 4).scale(0.6, 1, 1).translate(x + s * 0.145, y + (a * h) / 3, z + (b * w) / 3.2), c }); };
    for (const s of [-1, 1]) {
      const x = s * x0, Z = (i) => -hl + (L * i) / n; girder([x, -0.12, -hl], [x, -0.12, hl], 0.26, 0.34); girder([x, H, Z(1)], [x, H, Z(n - 1)], 0.26, 0.28); girder([x, -0.1, Z(0)], [x, H, Z(1)], 0.26, 0.26); girder([x, -0.1, Z(n)], [x, H, Z(n - 1)], 0.26, 0.26);
      for (let i = 1; i < n; i++) { girder([x, -0.1, Z(i)], [x, H, Z(i)], 0.2, 0.16); if (i < n - 1) { const up = i < n / 2; for (const o of [-0.07, 0.07]) addBeam(M, [x + o, up ? H : -0.1, Z(i)], [x + o, up ? -0.1 : H, Z(i + 1)], 0.09, 0.016, c); } }
      // gusset plates where members meet
      for (let i = 0; i <= n; i++) for (const y of [-0.08, H]) { if (y > 0 && (i === 0 || i === n)) continue; for (const o of [-0.137, 0.137]) span(M, x + o - 0.007, x + o + 0.007, y - 0.28, y + 0.28, Z(i) - 0.32, Z(i) + 0.32, c); rivets(x, y, Z(i), 0.52, 0.44); }
      for (const h of [0.55, 1.05]) addWire(M, [x - s * 0.2, h, -hl], [x - s * 0.2, h, hl], C.metal, 0.028, 8); for (let i = 0; i <= n * 2; i++) { const z = -hl + (L * i) / n / 2; addWire(M, [x - s * 0.2, -0.05, z], [x - s * 0.2, 1.05, z], C.metal, 0.022, 6); }
    }
    for (let i = 0; i <= n; i++) { const z = -hl + (L * i) / n; girder([-hw, -0.2, z], [hw, -0.2, z], 0.2, 0.26); if (i && i < n) girder([-hw, H, z], [hw, H, z], 0.16, 0.2); if (i && i < n - 1) { const z1 = -hl + (L * (i + 1)) / n; addWire(M, [-hw, H, z], [hw, H, z1], c, 0.028, 6); addWire(M, [hw, H, z], [-hw, H, z1], c, 0.028, 6); } }
    for (const x of [-0.6, -0.2, 0.2, 0.6]) addBeam(M, [x * hw * 1.2, -0.1, -hl], [x * hw * 1.2, -0.1, hl], 0.1, 0.12, c);
    for (const e of [-1, 1]) { abutment(e > 0 ? hl - 0.75 : -hl - 0.75, e > 0 ? hl + 0.75 : -hl + 0.75, hw + 0.5, -0.5); for (const s of [-1, 1]) span(M, s * hw - 0.22, s * hw + 0.22, -0.38, -0.29, e * hl - 0.25, e * hl + 0.25, C.metal); }
  }
}
export default createAsset;
