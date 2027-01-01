/*
 * Fence & Garden Wall: boundaries for the plot: pickets, panels, ranch rail, wrought iron, wattle, bamboo, palisades, dry stone,
 * brick piers, gabions and hedges, each with an optional working gate.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addCylinder, addExtrusion, addRod, addTube, addWire, as, assemble, BASE, bindPart, box, COLORWAYS, core, GLASS,
  hexOf, MAT, METAL, moved, NOW, place, prism, rectPoly, rng, round, shade, skin, SMOOTH, spaced, span, stout, zonesFor,
} from './kit.mjs';
import { addSprigs } from './lib/green.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-boundary',
  name: 'Fence & Garden Wall',
  category: 'Site',
  summary:
    'Boundaries for the plot: pickets, panels, ranch rail, wrought iron, wattle, bamboo, palisades, dry stone, brick piers, gabions and hedges, each with an optional working gate.',
};
export const VARIANTS = {
  'white-picket': { label: 'Picket fence', params: { colorway: 'coastal', clad: '#f7f7f1', gate: 'pedestrian' } },
  'privacy-boards': { label: 'Board fence', params: { style: 'privacy', height: 1.8, colorway: 'nordic-timber' } },
  'horizontal-slat': { label: 'Horizontal slats', params: { style: 'slats', height: 1.7, gate: 'pedestrian', colorway: 'forest-cabin' } },
  'ranch-rail': { label: 'Ranch rail', params: { style: 'ranch', height: 1.3, width: 8, gate: 'driveway', colorway: 'forest-cabin' } },
  'post-and-wire': { label: 'Post and wire', params: { style: 'wire', height: 1.1, width: 8, colorway: 'nordic-timber' } },
  'wrought-iron': {
    label: 'Wrought iron railings',
    params: { style: 'iron', height: 1.5, width: 6, gate: 'driveway', colorway: 'monochrome' },
  },
  'mesh-security': { label: 'Security mesh', params: { style: 'mesh', height: 2.2, width: 6, colorway: 'industrial-loft' } },
  'wattle-hurdle': { label: 'Wattle hurdle', params: { style: 'wattle', height: 1.4, colorway: 'cottage' } },
  'bamboo-screen': { label: 'Bamboo screen', params: { style: 'bamboo', height: 1.9, colorway: 'limestone' } },
  palisade: { label: 'Palisade', params: { style: 'palisade', height: 3, colorway: 'forest-cabin' } },
  'dry-stone': { label: 'Dry stone wall', params: { style: 'dryStone', height: 1.2, colorway: 'cottage' } },
  'brick-piers': {
    label: 'Brick wall and piers',
    params: { style: 'brickPier', height: 1.5, width: 7, gate: 'pedestrian', colorway: 'heritage-brick' },
  },
  'adobe-yard': {
    label: 'Rendered yard wall',
    params: { style: 'render', height: 1.9, width: 6, gate: 'pedestrian', colorway: 'desert-adobe' },
  },
  'gabion-run': { label: 'Gabion wall', params: { style: 'gabion', height: 1, width: 4, colorway: 'monochrome' } },
  'clipped-hedge': { label: 'Clipped hedge', params: { style: 'hedge', height: 1.6, width: 5, colorway: 'cottage' } },
  'glass-windbreak': { label: 'Glass windbreak', params: { style: 'glass', height: 1.5, colorway: 'coastal' } },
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
  style: {
    type: 'choice',
    default: 'picket',
    options: [
      'picket',
      'privacy',
      'slats',
      'ranch',
      'wire',
      'iron',
      'mesh',
      'wattle',
      'bamboo',
      'palisade',
      'dryStone',
      'brickPier',
      'render',
      'gabion',
      'hedge',
      'glass',
    ],
    label: 'Style',
    affects: 'geometry',
    describe: 'Style.',
  },
  gate: {
    type: 'choice',
    default: 'none',
    options: ['none', 'pedestrian', 'driveway'],
    label: 'Gate',
    affects: 'geometry',
    describe: 'Centres a gate of 1 m or 3 m.',
  },
  width: { type: 'range', default: 5, min: 1, max: 20, step: 0.25, label: 'Length (m)', affects: 'geometry', describe: 'Length (m).' },
  height: { type: 'range', default: 1.1, min: 0.5, max: 5, step: 0.05, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  bay: {
    type: 'range',
    default: 1.8,
    min: 0.8,
    max: 3,
    step: 0.1,
    label: 'Post Spacing (m)',
    affects: 'geometry',
    describe: 'Target spacing. Bays divide evenly.',
  },
  seed: { type: 'range', default: 1, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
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
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  door: {
    type: 'color',
    default: BASE.door,
    label: 'Timber Door',
    affects: 'colors',
    describe: 'Timber Door colour. Leave unset to follow the colorway.',
  },
  leaf: {
    type: 'color',
    default: BASE.leaf,
    label: 'Foliage',
    affects: 'colors',
    describe: 'Foliage colour. Leave unset to follow the colorway.',
  },
  glass: {
    type: 'color',
    default: BASE.glass,
    label: 'Glass',
    affects: 'colors',
    describe: 'Glass colour. Leave unset to follow the colorway.',
  },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  gateL: { axis: 'y', range: [0, 95], mode: 'rotate', describe: 'Left gate swings inward' },
  gateR: { axis: 'y', range: [0, -95], mode: 'rotate', describe: 'Right gate swings inward' },
};
export const detach = ['gateL', 'gateR', 'posts', 'panels', 'foliage', 'glass'];
export const night = {};
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    st = p.style,
    P = [],
    F = [],
    SM = [],
    M = [],
    G = [],
    R = rng(p.seed),
    solid = ['dryStone', 'brickPier', 'render', 'gabion', 'hedge'].includes(st);
  const gw = p.gate === 'none' ? 0 : Math.min(p.gate === 'driveway' ? 3 : 1, W * 0.6),
    runs = gw
      ? [
          [-W / 2, -gw / 2],
          [gw / 2, W / 2],
        ]
      : [[-W / 2, W / 2]],
    // (hazel and bamboo have the colour they grew with, unless another cladding is asked for)
    grown = { wattle: as(0x94734d, 'bark-ash'), bamboo: as(0xc9b67c, 'bamboo-dry') }[st],
    clad = grown && hexOf(userParams.clad) == null ? grown : C.clad,
    tone = [clad, shade(clad, 0.89), shade(clad, 1.08), C.trim],
    stone = [C.stone, C.stone2, C.stone3, C.trim];
  const postAt = (x, big = false) => {
    if (st === 'picket' || st === 'privacy' || st === 'slats' || st === 'bamboo') {
      const w = big ? 0.075 : 0.05,
        h = H + (big ? 0.18 : 0.08);
      span(P, x - w, x + w, 0, h, -w, w, C.trim);
      P.push({ g: new THREE.ConeGeometry(w * 1.75, 0.09, 4).rotateY(Math.PI / 4).translate(x, h + 0.045, 0), c: C.trim });
    }
    if (st === 'ranch' || st === 'wire') addCylinder(SM, 0.055, 0.065, H + 0.1, 10, x, (H + 0.1) / 2, 0, C.beam);
    if (st === 'wattle') addCylinder(SM, 0.025, 0.03, H + 0.12, 8, x, (H + 0.12) / 2, 0, C.beam);
    if (st === 'iron' || st === 'mesh') {
      span(M, x - 0.03, x + 0.03, 0, H + 0.06, -0.03, 0.03, C.metal);
      if (st === 'iron') addBlob(M, 0.05, 1, x, H + 0.1, 0, C.metal);
    }
    if (st === 'glass') span(M, x - 0.03, x + 0.03, 0, H, -0.04, 0.04, C.metal);
    if (st === 'brickPier' || (big && (st === 'render' || st === 'dryStone'))) {
      const w = 0.2,
        h = H + 0.25;
      pier(x, w, h);
    }
  };
  const pier = (x, w, h) => {
    const sty = st === 'brickPier' ? 'brick' : st === 'render' ? 'stucco' : 'rubble',
      t = st === 'dryStone' ? stone : tone;
    span(P, x - w + 0.03, x + w - 0.03, 0, h, -w + 0.03, w - 0.03, C.mortar);
    for (let k = 0; k < 4; k++) {
      const from = P.length;
      skin(P, sty, 1, w - 0.03, [rectPoly(-w, w, 0, h)], [], t, 1, p.seed + k);
      moved(P, place(x, 0, 0, 0).multiply(new THREE.Matrix4().makeRotationY((k * Math.PI) / 2)), from);
    }
    span(P, x - w - 0.05, x + w + 0.05, h, h + 0.07, -w - 0.05, w + 0.05, C.trim);
    P.push({ g: new THREE.ConeGeometry(w * 1.3, 0.12, 4).rotateY(Math.PI / 4).translate(x, h + 0.13, 0), c: C.trim });
  };
  const picket = (l, x, w, h, z) =>
    prism(
      l,
      [
        [x - w / 2, 0.06],
        [x + w / 2, 0.06],
        [x + w / 2, h - w * 0.6],
        [x, h],
        [x - w / 2, h - w * 0.6],
      ],
      z,
      z + 0.02,
      C.clad,
    );
  // One infill panel between x0 and x1. Gates reuse it so they always match the run.
  function panel(F, M, G, SM, x0, x1, gate = false) {
    const w = x1 - x0, coarse = NOW.detail === 'low';
    if (w < 0.08) return;
    if (st === 'picket') {
      for (const y of [0.28, H - 0.28]) span(F, x0, x1, y, y + 0.08, -0.035, 0, C.trim);
      const n = Math.max(1, Math.round(w / 0.14));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        picket(F, x0 + w * t, 0.085, H - 0.02 + (gate ? 0 : -0.1 * Math.sin(t * Math.PI)), 0);
      }
    }
    if (st === 'privacy') {
      for (const y of [0.25, H / 2, H - 0.25]) span(F, x0, x1, y, y + 0.09, -0.05, -0.01, C.trim);
      const n = Math.max(1, Math.round(w / 0.15));
      for (let i = 0; i < n; i++)
        span(
          F,
          x0 + (w * i) / n + 0.004,
          x0 + (w * (i + 1)) / n - 0.004,
          0.05,
          H - 0.04,
          i & 1 ? -0.008 : 0.004,
          i & 1 ? 0.012 : 0.024,
          tone[i % 3],
        );
      span(F, x0, x1, H - 0.04, H, -0.05, 0.05, C.trim);
    }
    if (st === 'slats') {
      const n = Math.max(3, Math.round((H - 0.08) / 0.105));
      for (let i = 0; i < n; i++)
        span(F, x0, x1, 0.06 + ((H - 0.08) * i) / n, 0.06 + ((H - 0.08) * (i + 1)) / n - 0.018, -0.012, 0.012, tone[(i * 2) % 3]);
      if (gate) for (const x of [x0 + 0.03, x1 - 0.08]) span(F, x, x + 0.05, 0.06, H - 0.02, -0.045, -0.012, C.trim);
    }
    if (st === 'ranch') {
      for (let i = 0; i < 3; i++) {
        const y = H * (0.28 + i * 0.32);
        span(F, x0, x1, y - 0.06, y + 0.06, 0.03, 0.065, tone[i]);
      }
      if (gate) {
        addBeam(F, [x0 + 0.05, H * 0.25, 0.048], [x1 - 0.05, H * 0.92, 0.048], 0.09, 0.03, C.clad);
        for (const x of [x0 + 0.05, x1 - 0.05]) span(F, x - 0.05, x + 0.05, H * 0.2, H * 0.98, 0.03, 0.066, C.clad);
      }
    }
    if (st === 'wire')
      for (let i = 0; i < 5; i += coarse ? 2 : 1) addRod(M, [x0, H * (0.18 + i * 0.19), 0.06], [x1, H * (0.18 + i * 0.19), 0.06], C.metal, 0.004, 5);
    if (st === 'iron') {
      const t = stout(0.012), h = 2 * stout(0.015);
      for (const y of coarse ? [0.12, H - 0.16] : [0.12, H - 0.3, H - 0.12]) span(M, x0, x1, y, y + h, -t, t, C.metal);
      const n = Math.max(2, Math.round(w / spaced(0.13)));
      for (let i = 1; i < n; i++) {
        const x = x0 + (w * i) / n,
          arch = gate ? 0.16 * Math.sin((i / n) * Math.PI) : 0;
        addRod(M, [x, 0.05, 0], [x, H + arch, 0], C.metal, 0.009, 6);
        M.push({ g: new THREE.ConeGeometry(0.022, 0.1, round(6)).translate(x, H + arch + 0.05, 0), c: C.metal });
        if (i % 2 && !coarse)
          addTube(
            M,
            Array.from({ length: 8 }, (_, k) => [
              x + 0.05 * Math.cos((k * Math.PI) / 4),
              H - 0.195 + 0.05 * Math.sin((k * Math.PI) / 4),
              0,
            ]),
            0.005,
            C.metal,
            14,
            5,
            true,
          );
      }
    }
    if (st === 'mesh') {
      const n = Math.round(w / (coarse ? 0.4 : 0.1)),
        m = Math.round(H / (coarse ? 0.45 : 0.2));
      for (let i = 1; i < n; i++) addRod(M, [x0 + (w * i) / n, 0.05, 0], [x0 + (w * i) / n, H, 0], C.metal, 0.004, 4);
      for (let j = 0; j <= m; j++)
        addRod(M, [x0, 0.05 + ((H - 0.06) * j) / m, 0.006], [x1, 0.05 + ((H - 0.06) * j) / m, 0.006], C.metal, 0.005, 4);
    }
    if (st === 'wattle') {
      // hazel rods woven through stakes; photographed or far away, the weave is one sheet that bends round them under a few real rods
      const n = Math.max(3, Math.round(w / (coarse ? 0.45 : 0.3))), step = coarse ? 0.11 : NOW.detail === 'high' ? 0.055 : 0.085, rows = Math.round(H / step), rod = (y, d, c) => addTube(SM, Array.from({ length: n * 2 + 1 }, (_, i) => [x0 + (w * i) / (n * 2), y + (R() - 0.5) * 0.012, i % 2 ? 0 : d * (i % 4 ? 1 : -1) * 0.028]), step * (coarse ? 0.5 : 0.38), c, n * 2, NOW.real ? 5 : coarse ? 8 : 3);
      for (let i = 1; i < n; i++) addCylinder(SM, 0.014, 0.018, H + 0.06, 6, x0 + (w * i) / n, H / 2, 0, C.beam);
      if (NOW.real || NOW.detail === 'far') {
        const g = new THREE.BoxGeometry(w, H - 0.09, 0.05, n * 4, 1, 1).translate((x0 + x1) / 2, H / 2 - 0.01, 0), a = g.attributes.position;
        for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + Math.sin(((a.getX(i) - x0) / w) * n * Math.PI) * 0.014);
        SM.push({ g, c: as(clad, 'wicker') }); for (const [y, d] of [[0.035, 1], [H - 0.045, -1], [H - 0.015, 1]]) rod(y, d, clad);
      } else for (let j = 0; j < rows; j++) rod(0.05 + ((H - 0.05) * (j + 0.5)) / rows, j & 1 ? 1 : -1, tone[j % 3]);
    }
    if (st === 'palisade') { // trunks set side by side in the ground, their tops cut to points, with rails along the back
      const n = Math.max(2, Math.round(w / 0.24)), one = w / n, bark = as(C.beam, 'bark-ash');
      for (let i = 0; i < n; i++) { const x = x0 + one * (i + 0.5), r = one * (0.47 + R() * 0.06), h = H * (0.93 + R() * 0.12), c = shade(R() < 0.3 ? bark : C.beam, 0.86 + R() * 0.26); addCylinder(SM, r * 0.94, r, h, 9, x, h / 2, 0, c); SM.push({ g: new THREE.CylinderGeometry(0.012, r * 0.94, 0.34, round(9)).translate(x, h + 0.17, 0), c: shade(c, 1.25) }); }
      for (const y of [H * 0.3, H * 0.74]) addWire(SM, [x0, y, -one * 0.75], [x1, y, -one * 0.75], shade(C.beam, 0.9), 0.07, 8);
    }
    if (st === 'bamboo') {
      const n = NOW.detail === 'far' ? 0 : Math.round(w / 0.055);
      if (!n) span(SM, x0, x1, 0.03, H, -0.03, 0.03, clad);
      for (let i = 0; i < n; i++) {
        const r = 0.023 + R() * 0.004;
        addCylinder(SM, r, r, H - 0.04 + R() * 0.05, 8, x0 + (w * (i + 0.5)) / n, H / 2, 0, tone[i % 3]);
      }
      for (const y of [H * 0.2, H * 0.55, H * 0.88]) for (const z of [0.036, -0.036]) addRod(SM, [x0, y, z], [x1, y, z], C.trim, 0.016, 8);
    }
    if (st === 'glass') {
      span(M, x0, x1, 0.04, 0.09, -0.02, 0.02, C.metal);
      G.push({ g: box(w - 0.02, H - 0.12, 0.012, (x0 + x1) / 2, 0.09 + (H - 0.12) / 2, 0), c: C.glass });
    }
    if (solid && gate) {
      const n = Math.max(3, Math.round(w / 0.14));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        span(
          F,
          x0 + (w * i) / n + 0.003,
          x0 + (w * (i + 1)) / n - 0.003,
          0.06,
          H - 0.12 + 0.16 * Math.sin(t * Math.PI),
          -0.02,
          0.02,
          C.door,
        );
      }
      for (const y of [0.3, H - 0.4]) span(F, x0 + 0.02, x1 - 0.02, y, y + 0.1, -0.05, -0.02, C.door);
      for (const y of [0.33, H - 0.37]) span(M, x0 + 0.02, x0 + w * 0.7, y, y + 0.035, 0.02, 0.028, C.metal);
    }
  }
  function masonry(x0, x1) {
    const w = x1 - x0;
    if (w < 0.05) return;
    if (st === 'hedge') {
      const step = { medium: 0.24, low: 0.45, far: 1 }[NOW.detail] ?? 0.16, g = new THREE.BoxGeometry(w, H, 0.55, Math.ceil(w / step), Math.ceil(H / step), NOW.detail === 'far' ? 1 : step > 0.2 ? 2 : 4).translate((x0 + x1) / 2, H / 2, 0),
        a = g.attributes.position,
        h = (x, y, z) => {
          const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5;
          return v - Math.floor(v) - 0.5;
        };
      for (let i = 0; i < a.count; i++) {
        const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)].map(v => Math.round(v * 1000) / 1000);
        a.setXYZ(i, x + h(x, y, z) * 0.07, y + (y > 0.01 ? h(y, z, x) * 0.07 : 0), z * (1 - (0.12 * y) / H) + h(z, x, y) * 0.07);
      }
      g.deleteAttribute('normal');
      g.deleteAttribute('uv');
      F.push({ g, c: C.leaf });
      // leaves all over it, thickest along the top where it is clipped
      const face = 2 * H + 0.5;
      addSprigs(F, w * face * 26, () => {
        const q = R() * face, x = x0 + R() * w;
        return q < 0.5 ? [[x, H - 0.02, q - 0.25], [0, 1, 0]] : [[x, 0.06 + ((q - 0.5) / (2 * H)) * (H - 0.06) * 2 % (H - 0.06), (q - 0.5 < H ? 1 : -1) * 0.255], [0, 0.1, q - 0.5 < H ? 1 : -1]];
      }, 0.075, R, [C.leaf, C.leaf2, C.leaf3]);
      return;
    }
    if (st === 'gabion') {
      const n = Math.max(1, Math.round(w / 1)),
        bw = w / n,
        tiers = Math.max(1, Math.round(H / 1)),
        th = H / tiers,
        d = 0.5;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < tiers; j++) {
          const a = x0 + bw * i,
            y = th * j;
          span(F, a + 0.04, a + bw - 0.04, y + 0.04, y + th - 0.04, -d / 2 + 0.04, d / 2 - 0.04, C.stone2);
          const put = (x, yy, z) => addBlob(F, 0.075 + R() * 0.035, 0, x, yy, z, stone[Math.floor(R() * 3)], 1.15, 0.8, 0.9);
          const nx = Math.round(bw / 0.13),
            ny = Math.round(th / 0.12),
            nz = Math.round(d / 0.13);
          for (let u = 0; u < nx; u++) {
            for (let v = 0; v < ny; v++)
              for (const s of [1, -1]) put(a + (bw * (u + 0.5)) / nx + (R() - 0.5) * 0.03, y + (th * (v + 0.5)) / ny, s * (d / 2 - 0.07));
            for (let k = 1; k < nz - 1; k++)
              if (j === tiers - 1) put(a + (bw * (u + 0.5)) / nx, y + th - 0.07, -d / 2 + (d * (k + 0.5)) / nz);
          }
          for (const s of [-1, 1]) {
            for (let u = 0; u <= Math.round(bw / 0.1); u++)
              addWire(
                M,
                [a + (bw * u) / Math.round(bw / 0.1), y, (s * d) / 2],
                [a + (bw * u) / Math.round(bw / 0.1), y + th, (s * d) / 2],
                C.metal,
                0.003,
                4,
              );
            for (let v = 0; v <= Math.round(th / 0.1); v++)
              addWire(
                M,
                [a, y + (th * v) / Math.round(th / 0.1), (s * d) / 2],
                [a + bw, y + (th * v) / Math.round(th / 0.1), (s * d) / 2],
                C.metal,
                0.003,
                4,
              );
          }
        }
      return;
    }
    const t = st === 'dryStone' ? 0.24 : st === 'render' ? 0.15 : 0.11,
      sty = st === 'dryStone' ? 'rubble' : st === 'render' ? 'stucco' : 'brickFlemish',
      tn = st === 'dryStone' ? stone : tone,
      o = [rectPoly(x0, x1, 0, H - 0.07)];
    core(F, o, [], -t + 0.03, t - 0.03, C.mortar);
    skin(F, sty, 1, t - 0.03, o, [], tn, st === 'dryStone' ? 0.8 : 1, p.seed);
    skin(F, sty, -1, -t + 0.03, o, [], tn, st === 'dryStone' ? 0.8 : 1, p.seed + 3);
    if (st === 'dryStone') {
      let x = x0;
      while (x < x1 - 0.02) {
        const l = Math.min(x1 - x, 0.09 + R() * 0.08);
        F.push({
          g: box(l - 0.008, 0.2 + R() * 0.06, t * 1.9)
            .rotateZ((R() - 0.5) * 0.16)
            .translate(x + l / 2, H + 0.01, 0),
          c: stone[Math.floor(R() * 3)],
        });
        x += l;
      }
    } else if (st === 'render')
      addExtrusion(
        F,
        [
          [-t - 0.03, H - 0.07],
          [t + 0.03, H - 0.07],
          ...Array.from({ length: 9 }, (_, i) => [(t + 0.03) * Math.cos((Math.PI * i) / 8), H - 0.05 + 0.1 * Math.sin((Math.PI * i) / 8)]),
        ],
        -w / 2,
        w / 2,
        C.trim,
        new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition((x0 + x1) / 2, 0, 0),
      );
    else span(F, x0, x1, H - 0.07, H, -t - 0.04, t + 0.04, C.trim);
  }
  runs.forEach(([a, b], ri) => {
    const n = Math.max(1, Math.round((b - a) / p.bay)),
      w = (b - a) / n;
    if (solid) {
      masonry(a, b);
      if (st === 'brickPier')
        for (let i = 0; i <= n; i++) {
          if (!(gw && (ri ? i === 0 : i === n)) && i % 2 === 0) postAt(THREE.MathUtils.clamp(a + w * i, a + 0.2, b - 0.2));
        }
    } else
      for (let i = 0; i <= n; i++) {
        const isGate = gw && (ri ? i === 0 : i === n);
        if (!isGate) postAt(a + w * i);
        if (i < n) panel(F, M, G, SM, a + w * i + 0.03, a + w * (i + 1) - 0.03);
      }
    if (gw) postAt(ri ? a + (solid ? 0.2 : 0.05) : b - (solid ? 0.2 : 0.05), true);
  });
  if (gw) {
    const edge = gw / 2 - 0,
      two = p.gate === 'driveway',
      leaf = (key, hx, x0, x1) => {
        const piv = pivot(key, [hx, 0, 0]),
          f = [],
          m = [],
          g = [],
          s = [];
        panel(f, m, g, s, x0 - hx, x1 - hx, true);
        if (st === 'picket' || st === 'privacy')
          addBeam(f, [x0 - hx + 0.05, 0.3, -0.02], [x1 - hx - 0.05, H - 0.25, -0.02], 0.07, 0.03, C.trim);
        const lx = hx < 0 ? x1 - hx - 0.08 : x0 - hx + 0.08;
        addBlob(m, 0.028, 1, lx, Math.min(1, H * 0.7), 0.06, C.metal);
        assemble(
          piv,
          [
            [key + '_leaf', f, MAT],
            [key + '_metal', m, METAL],
            [key + '_round', s, SMOOTH],
            [key + '_glass', g, GLASS],
          ],
          p.mergeForProduction,
        );
        root.add(piv);
      };
    two
      ? (leaf('gateL', -edge, -edge + 0.01, -0.01), leaf('gateR', edge, 0.01, edge - 0.01))
      : leaf('gateL', -edge, -edge + 0.01, edge - 0.01);
  }
  assemble(
    root,
    [
      ['posts', P, MAT],
      [st === 'hedge' ? 'foliage' : 'panels', F, MAT],
      ['rounds', SM, SMOOTH],
      ['metalwork', M, METAL],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: 0.5 };
  return root;
}
