/*
 * Wall Build-Up Cutaway: shows what is inside a wall. Each layer steps back to reveal the next, and the explode rig
 * pulls them apart. Eight real construction systems.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addWire, assemble, BASE, bindPart, COLORWAYS, core, hexOf, MASONRY, MAT, rectPoly, rng, shade, skin, span, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-build-up',
  name: 'Wall Build-Up Cutaway',
  category: 'Walls',
  summary:
    'Shows what is inside a wall. Each layer steps back to reveal the next, and the explode rig pulls them apart. Eight real construction systems.',
};
export const VARIANTS = {
  'timber-stud': { label: 'Timber stud', params: {} },
  'brick-cavity': { label: 'Brick cavity', params: { system: 'cavity', colorway: 'heritage-brick' } },
  'steel-stud': { label: 'Steel stud rainscreen', params: { system: 'steelStud', colorway: 'monochrome' } },
  'clt-panel': { label: 'Cross-laminated timber', params: { system: 'clt', colorway: 'nordic-timber' } },
  'straw-bale': { label: 'Straw bale', params: { system: 'strawBale', colorway: 'desert-adobe' } },
  'insulated-concrete': { label: 'Insulated concrete form', params: { system: 'icf', colorway: 'coastal' } },
  'log-insulated': { label: 'Party wall', params: { system: 'partyWall', colorway: 'limestone' } },
  'green-build': { label: 'Hemp and lime', params: { system: 'hempcrete', colorway: 'mediterranean' } },
};
export const params = {
  mergeForProduction: {
    type: 'toggle',
    default: true,
    label: 'Merge for Production',
    affects: 'geometry',
    describe: 'On: one mesh per material. Off: named layers of individually selectable meshes.',
  },
  colorway: {
    type: 'choice',
    default: 'nordic-timber',
    options: Object.keys(COLORWAYS),
    label: 'Colorway',
    affects: 'colors',
    describe: 'Palette shared across the kit.',
  },
  system: {
    type: 'choice',
    default: 'timberStud',
    options: ['timberStud', 'cavity', 'steelStud', 'clt', 'strawBale', 'icf', 'partyWall', 'hempcrete'],
    label: 'System',
    affects: 'geometry',
    describe: 'System.',
  },
  width: { type: 'range', default: 3, min: 1.6, max: 6, step: 0.2, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: { type: 'range', default: 2.5, min: 1.2, max: 4, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  layerStep: {
    type: 'range',
    default: 0.75,
    min: 0,
    max: 1,
    step: 0.05,
    label: 'Layer Step',
    affects: 'geometry',
    describe: 'How far each layer steps back. Zero closes the wall.',
  },
  spacing: {
    type: 'range',
    default: 0.4,
    min: 0.3,
    max: 0.8,
    step: 0.05,
    label: 'Stud Spacing (m)',
    affects: 'geometry',
    describe: 'Stud Spacing (m).',
  },
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
  },
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
  },
  trim: {
    type: 'color',
    default: BASE.trim,
    label: 'Trim',
    affects: 'colors',
    describe: 'Trim colour. Leave unset to follow the colorway.',
  },
  metal: {
    type: 'color',
    default: BASE.metal,
    label: 'Metal',
    affects: 'colors',
    describe: 'Metal colour. Leave unset to follow the colorway.',
  },
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
  },
  reveal: {
    type: 'color',
    default: BASE.reveal,
    label: 'Reveal',
    affects: 'colors',
    describe: 'Reveal colour. Leave unset to follow the colorway.',
  },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
  leaf: {
    type: 'color',
    default: BASE.leaf,
    label: 'Foliage',
    affects: 'colors',
    describe: 'Foliage colour. Leave unset to follow the colorway.',
  },
  fabric: {
    type: 'color',
    default: BASE.fabric,
    label: 'Fabric',
    affects: 'colors',
    describe: 'Fabric colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
};
export const rig = { explode: { axis: 'z', range: [0, 0.35], mode: 'slide', describe: 'Pulls every layer apart' } };
export const detach = ['explode'];
export const night = {};
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    tone = [C.clad, C.clad2, C.clad3, C.trim],
    w2 = W / 2,
    insul = '#e8c9a0',
    wool = C.fabric,
    sheath = C.beam;
  // A layer draws itself between x0 and x1 with its back at z = 0 and reports its depth.
  const finishLayer = style => ({
    t: 0.05,
    draw: (l, a, b) => {
      core(l, [rectPoly(a, b, 0, H)], [], 0, 0.012, MASONRY.has(style) ? C.mortar : C.reveal);
      skin(l, style, 1, 0.012, [rectPoly(a, b, 0, H)], [], tone, 1, 2);
    },
  });
  const sheet = (t, c, joint = 1.2) => ({
    t,
    draw: (l, a, b) => {
      for (let x = -w2; x < b; x += joint)
        for (let y = 0; y < H; y += 2.4)
          span(l, Math.max(a, x + 0.003), Math.min(b, x + joint - 0.003), y + 0.003, Math.min(H, y + 2.4) - 0.003, 0, t, c);
    },
  });
  const board = (t, c) => sheet(t, c, 0.6);
  const battens = (t, c, sp = 0.4, vert = true) => ({
    t,
    draw: (l, a, b) => {
      if (vert) {
        for (let x = -w2 + 0.025; x < b; x += sp) if (x - 0.025 >= a - 0.01) span(l, x - 0.025, Math.min(b, x + 0.025), 0, H, 0, t, c);
      } else for (let y = 0.1; y < H; y += sp) span(l, a, b, y, y + 0.045, 0, t, c);
    },
  });
  const studs = (t, c, steel) => ({
    t,
    draw: (l, a, b) => {
      span(l, a, b, 0, 0.045, 0, t, c);
      span(l, a, b, H - 0.045, H, 0, t, c);
      const n = Math.max(1, Math.round((b - a) / p.spacing));
      for (let i = 0; i <= n; i++) {
        const x = THREE.MathUtils.clamp(a + ((b - a) * i) / n, a + 0.0225, b - 0.0225);
        if (steel) {
          span(l, x - 0.0225, x - 0.0195, 0.045, H - 0.045, 0, t, c);
          for (const z of [0, t - 0.003]) span(l, x - 0.0195, x + 0.0225, 0.045, H - 0.045, z, z + 0.003, c);
        } else span(l, x - 0.0225, x + 0.0225, 0.045, H - 0.045, 0, t, c);
        if (i < n - 1 || n === 1) {
          const x1 = x + (b - a) / n - 0.045;
          let y = 0.05;
          const k = 9;
          for (let j = 0; j < k; j++) {
            const h = (H - 0.1) / k;
            const g = new THREE.SphereGeometry(0.5, 7, 5)
              .scale(x1 - x, h * 1.06, t * 0.86)
              .translate((x + x1) / 2 + 0.0225, y + h / 2, t / 2);
            const pos = g.attributes.position;
            for (let v = 0; v < pos.count; v++) pos.setX(v, THREE.MathUtils.clamp(pos.getX(v), x + 0.024, x1 + 0.02));
            g.deleteAttribute('normal');
            l.push({ g, c: j & 1 ? wool : C.fabric });
            y += h;
          }
        }
      }
    },
  });
  const blocks = (t, style, c = null) => ({
    t,
    draw: (l, a, b) => {
      core(l, [rectPoly(a, b, 0, H)], [], 0.03, t - 0.03, C.mortar);
      const tn = c || [C.stone, C.stone2, C.stone3, C.trim];
      skin(l, style, 1, t - 0.03, [rectPoly(a, b, 0, H)], [], tn, 1, 3);
      skin(l, style, -1, 0.03, [rectPoly(a, b, 0, H)], [], tn, 1, 4);
    },
  });
  const mass = (t, c, bands = 0) => ({
    t,
    draw: (l, a, b) => {
      if (!bands) return span(l, a, b, 0, H, 0, t, c);
      for (let i = 0; i < bands; i++) {
        const vert = i % 2 === 0,
          z0 = (t * i) / bands,
          z1 = (t * (i + 1)) / bands;
        if (vert) {
          const n = Math.max(1, Math.round((b - a) / 0.16));
          for (let k = 0; k < n; k++)
            span(l, a + ((b - a) * k) / n + 0.001, a + ((b - a) * (k + 1)) / n - 0.001, 0, H, z0, z1, k % 3 ? c : shade(c, 0.93));
        } else {
          const n = Math.round(H / 0.16);
          for (let k = 0; k < n; k++)
            span(l, a, b, (H * k) / n + 0.001, (H * (k + 1)) / n - 0.001, z0 + 0.001, z1 - 0.001, k % 3 ? shade(c, 0.9) : c);
        }
      }
    },
  });
  const ties = t => ({
    t,
    draw: (l, a, b) => {
      for (let y = 0.3; y < H; y += 0.45)
        for (let x = -w2 + 0.3; x < b; x += 0.7) if (x > a) addWire(l, [x, y, -0.02], [x, y, t + 0.02], C.metal, 0.006, 5);
    },
  });
  const bales = t => ({
    t,
    draw: (l, a, b) => {
      const h = 0.36,
        r = rng(4);
      for (let j = 0; j * h < H; j++)
        for (let x = -w2 - (j & 1 ? 0.45 : 0); x < b; x += 0.9) {
          const x0 = Math.max(a, x + 0.01),
            x1 = Math.min(b, x + 0.89),
            y1 = Math.min(H, (j + 1) * h);
          if (x1 - x0 < 0.06 || y1 - j * h < 0.05) continue;
          span(l, x0, x1, j * h + 0.008, y1 - 0.008, 0, t, j & 1 ? insul : shade(hexOf(insul), 0.94));
          for (const q of [0.28, 0.62])
            if (x + q > x0 && x + q < x1) span(l, x + q - 0.008, x + q + 0.008, j * h + 0.006, y1 - 0.006, -0.004, t + 0.004, C.trim);
          for (let k = 0; k < 10; k++) {
            const sx = x0 + r() * (x1 - x0),
              sy = j * h + 0.04 + r() * (y1 - j * h - 0.08);
            addWire(l, [sx, sy, t], [sx + (r() - 0.5) * 0.12, sy + (r() - 0.5) * 0.05, t + 0.02], insul, 0.004, 3);
          }
        }
    },
  });
  const membrane = c => ({
    t: 0.004,
    draw: (l, a, b) => {
      for (let y = 0; y < H; y += 0.9) span(l, a, b, y, Math.min(H, y + 0.93), 0, (y / 0.9) % 2 < 1 ? 0.003 : 0.0045, c);
    },
  });
  // Inside to outside.
  const S = {
    timberStud: [
      sheet(0.013, C.lining),
      studs(0.14, C.beam),
      sheet(0.012, sheath),
      membrane(C.leaf),
      battens(0.03, C.trim),
      finishLayer('clapboard'),
    ],
    cavity: [sheet(0.013, C.lining), blocks(0.12, 'blockwork'), board(0.06, C.leaf), ties(0.05), blocks(0.1, 'brick', tone)],
    steelStud: [
      sheet(0.013, C.lining),
      sheet(0.013, C.lining2),
      studs(0.12, C.metal, true),
      sheet(0.013, C.stone),
      membrane(C.leaf),
      board(0.08, C.fabric),
      battens(0.04, C.metal, 0.6),
      finishLayer('cassette'),
    ],
    clt: [mass(0.14, C.beam, 5), membrane(C.leaf), board(0.12, wool), battens(0.04, C.trim), finishLayer('verticalWood')],
    strawBale: [mass(0.035, C.lining), bales(0.42), mass(0.02, C.clad2), battens(0.006, C.metal, 0.1, false), mass(0.03, C.clad)],
    icf: [
      sheet(0.013, C.lining),
      board(0.065, C.lining3),
      mass(0.15, C.stone),
      board(0.065, C.lining3),
      battens(0.006, C.metal, 0.12, false),
      finishLayer('stucco'),
    ],
    partyWall: [
      sheet(0.013, C.lining),
      sheet(0.013, C.lining2),
      studs(0.09, C.beam),
      ties(0.05),
      studs(0.09, C.beam),
      sheet(0.013, C.lining2),
      sheet(0.013, C.lining),
    ],
    hempcrete: [mass(0.02, C.lining), battens(0.02, C.trim, 0.12, false), mass(0.3, C.clad3), mass(0.025, C.clad2), finishLayer('stucco')],
  }[p.system];
  const total = S.reduce((s, l) => s + l.t, 0),
    k = S.length;
  let z = -total / 2;
  const weight = S.map(l => (l.t > 0.08 ? 2.4 : l.t < 0.01 ? 0.7 : 1)),
    sum = weight.reduce((a, b) => a + b, 0);
  S.forEach((layer, i) => {
    const step = W * p.layerStep * (i ? weight.slice(0, i).reduce((a, b) => a + b, 0) / sum : 0),
      piv = pivot('explode', [0, 0, z], { ...rig.explode, range: [0, (i - (k - 1) / 2) * 0.32] }, i),
      l = [];
    layer.draw(l, -w2, w2 - step);
    assemble(piv, [[`layer_${i + 1}`, l, MAT]], p.mergeForProduction);
    root.add(piv);
    z += layer.t;
  });
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: total };
  return root;
}
