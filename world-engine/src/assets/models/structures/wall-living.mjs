/*
 * Living Wall: planted walls: climbers on a trellis, moss panels, felt pockets, stacked trough planters, ivy over
 * brick and a vertical herb rack. Foliage is grown from a seed.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addExtrusion, addLathe, addTube, addWire, assemble, BASE, bindPart, COLORWAYS, core, insetPoly,
  MAT, METAL, NOW, rectPoly, ring, rng, skin, span, stout, zonesFor,
} from './kit.mjs';
import { Leaves } from './lib/green.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-living',
  name: 'Living Wall',
  category: 'Walls',
  summary:
    'Planted walls: climbers on a trellis, moss panels, felt pockets, stacked trough planters, ivy over brick and a vertical herb rack. Foliage is grown from a seed.',
};
export const VARIANTS = {
  'trellis-climber': { label: 'Climber on trellis', params: {} },
  'moss-panels': { label: 'Moss panels', params: { system: 'moss', colorway: 'nordic-timber' } },
  'pocket-garden': { label: 'Pocket garden', params: { system: 'pockets', density: 1.1, colorway: 'forest-cabin' } },
  'trough-stack': { label: 'Stacked troughs', params: { system: 'troughs', colorway: 'monochrome' } },
  'ivy-brick': { label: 'Ivy over brick', params: { system: 'ivy', colorway: 'heritage-brick', width: 4, height: 3 } },
  'herb-rack': { label: 'Herb rack', params: { system: 'pots', width: 2, height: 1.9, colorway: 'mediterranean' } },
  'wire-facade': { label: 'Cable facade climbers', params: { system: 'cables', height: 5, width: 4, colorway: 'limestone' } },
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
    default: 'trellis',
    options: ['trellis', 'moss', 'pockets', 'troughs', 'ivy', 'pots', 'cables'],
    label: 'System',
    affects: 'geometry',
    describe: 'System.',
  },
  width: { type: 'range', default: 3, min: 1, max: 10, step: 0.25, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: { type: 'range', default: 2.4, min: 1, max: 8, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  density: {
    type: 'range',
    default: 0.8,
    min: 0.1,
    max: 1.5,
    step: 0.05,
    label: 'Growth',
    affects: 'geometry',
    describe: 'Share of the wall covered by leaves.',
  },
  blooms: { type: 'range', default: 0.3, min: 0, max: 1, step: 0.05, label: 'Flowers', affects: 'geometry', describe: 'Flowers.' },
  seed: { type: 'range', default: 3, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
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
  soil: {
    type: 'color',
    default: BASE.soil,
    label: 'Soil',
    affects: 'colors',
    describe: 'Soil colour. Leave unset to follow the colorway.',
  },
  door: {
    type: 'color',
    default: BASE.door,
    label: 'Timber Door',
    affects: 'colors',
    describe: 'Timber Door colour. Leave unset to follow the colorway.',
  },
};
export const rig = {};
export const detach = ['structure', 'foliage', 'planters'];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    w2 = W / 2,
    S = [],
    P = [],
    Lf = [],
    M = [],
    R = rng(p.seed),
    leaf = () => [C.leaf, C.leaf, C.leaf2, C.leaf3][Math.floor(R() * 4)],
    y = p.system;
  // the leaves of the whole wall, a set for each green, and its flowers
  const greens = [C.leaf, C.leaf, C.leaf2, C.leaf3].map((c, i, all) => (all.indexOf(c) === i ? new Leaves(c) : null)), blooms = [new Leaves(C.fabric & 0xffffff), new Leaves(C.lining3 & 0xffffff)];
  greens[1] = greens[0];
  // a clump of leaves of a climber, hanging outwards round (x, yy)
  const clump = (x, yy, z, r) => {
    for (let i = 0; i < 9; i++) {
      const a = R() * 6.28, q = r * (0.2 + R() * 0.75), l = r * (0.95 + R() * 0.5), at = [x + Math.cos(a) * q, yy + Math.sin(a) * q, z + r * R() * 0.45];
      greens[Math.floor(R() * 4)].leaf(at, -Math.PI / 2 - Math.cos(a) * 0.9 + (R() - 0.5) * 0.7, 0.45 * Math.sin(a) + 0.1 - R() * 0.5, l, l * 0.72, 0.6, 0.42);
    }
    if (R() < p.blooms * 0.7) { const set = blooms[R() < 0.5 ? 0 : 1], at = [x + (R() - 0.5) * r, yy + (R() - 0.3) * r, z + r * 0.8], l = r * 0.42; for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; set.leaf(at, -Math.PI / 2 + Math.cos(a) * 1.05, Math.sin(a) * 1.05, l, l * 0.8, 0.3, 0.62); } }
  };
  const vine = (x, yEnd, z, spread) => {
    const pts = [];
    let cx = x;
    const n = Math.max(3, Math.round(yEnd / 0.2));
    for (let i = 0; i <= n; i++) {
      pts.push([cx, (yEnd * i) / n, z + 0.012 * Math.sin(i * 2)]);
      cx = THREE.MathUtils.clamp(cx + (R() - 0.5) * spread, -w2 + 0.1, w2 - 0.1);
    }
    addTube(Lf, pts, 0.014, C.door, n * 3, 5);
    return pts;
  };
  if (y === 'trellis') {
    for (const s of [-1, 1]) span(S, s * w2 - 0.045, s * w2 + 0.045, 0, H + 0.1, -0.045, 0.045, C.trim);
    span(S, -w2 - 0.1, w2 + 0.1, H, H + 0.08, -0.06, 0.06, C.trim);
    const step = NOW.detail === 'low' ? 0.4 : 0.2,
      bar = stout(0.012),
      nx = Math.round(W / step),
      ny = Math.round((H - 0.3) / step);
    for (let i = 1; i < nx; i++) span(S, -w2 + (W * i) / nx - bar, -w2 + (W * i) / nx + bar, 0.25, H, 0, 0.018, C.clad);
    for (let j = 0; j <= ny; j++)
      span(S, -w2, w2, 0.3 + ((H - 0.3) * j) / ny - bar, 0.3 + ((H - 0.3) * j) / ny + bar, -0.018, 0, C.clad);
    span(P, -w2 + 0.05, w2 - 0.05, 0, 0.3, -0.2, 0.2, C.door);
    span(P, -w2 + 0.08, w2 - 0.08, 0.28, 0.31, -0.17, 0.17, C.soil);
  }
  if (y === 'cables') {
    span(S, -w2, w2, 0, H, -0.22, -0.1, C.clad);
    const n = Math.round(W / 0.5);
    for (let i = 0; i <= n; i++) {
      const x = -w2 + 0.1 + ((W - 0.2) * i) / n;
      addWire(M, [x, 0.3, 0.03], [x, H - 0.1, 0.03], C.metal, 0.005, 5);
      for (const q of [0.35, H / 2, H - 0.15]) addWire(M, [x, q, -0.1], [x, q, 0.04], C.metal, 0.01, 6);
    }
    for (let j = 1; j < H; j++) addWire(M, [-w2 + 0.1, j, 0.03], [w2 - 0.1, j, 0.03], C.metal, 0.004, 5);
    span(P, -w2 + 0.05, w2 - 0.05, 0, 0.34, -0.1, 0.3, C.trim);
    span(P, -w2 + 0.09, w2 - 0.09, 0.32, 0.35, -0.08, 0.26, C.soil);
  }
  if (y === 'trellis' || y === 'cables') {
    const n = Math.max(2, Math.round(W / 0.55));
    for (let i = 0; i < n; i++) {
      const top = Math.min(H * 1.03, H * (0.45 + R() * 0.6) * Math.min(1.1, 0.4 + p.density));
      for (const [x, yy] of vine(-w2 + (W * (i + 0.5)) / n, top, 0.035, 0.28))
        if (yy > 0.35 && R() < 0.35 + p.density * 0.6) {
          clump(x + (R() - 0.5) * 0.12, yy, 0.05, 0.1 + R() * 0.09);
          if (R() < p.density)
            clump(THREE.MathUtils.clamp(x + (R() - 0.5) * 0.5, -w2 + 0.08, w2 - 0.08), Math.min(H, yy + 0.12), 0.06, 0.07 + R() * 0.07);
        }
    }
    for (let i = 0; i < W * 5; i++) clump(-w2 + 0.15 + R() * (W - 0.3), 0.38, y === 'cables' ? 0.12 : 0.04, 0.07 + R() * 0.05);
  }
  if (y === 'ivy') {
    const o = [rectPoly(-w2, w2, 0, H)];
    core(S, o, [], -0.09, 0.09, C.mortar);
    for (const s of [1, -1]) skin(S, 'brick', s, s * 0.09, o, [], [C.clad, C.clad2, C.clad3, C.trim], 1, 2);
    span(S, -w2 - 0.03, w2 + 0.03, H, H + 0.07, -0.17, 0.17, C.trim);
    const n = Math.round(W * 1.6);
    for (let i = 0; i < n; i++) {
      const x0 = -w2 + W * Math.pow(R(), 1.6),
        top = H * Math.min(1, (0.35 + R() * 0.75) * (0.35 + p.density)) * (1 - (0.35 * (x0 + w2)) / W);
      for (const [x, yy] of vine(x0, top, 0.13, 0.45))
        for (let k = 0; k < 3; k++)
          if (R() < 0.35 + p.density * 0.5)
            clump(
              THREE.MathUtils.clamp(x + (R() - 0.5) * 0.35, -w2 + 0.05, w2 - 0.05),
              Math.min(H + 0.05, yy + (R() - 0.5) * 0.3 + 0.05),
              0.15,
              0.06 + R() * 0.07,
            );
    }
  }
  if (y === 'moss') {
    const nx = Math.max(1, Math.round(W / 0.75)),
      ny = Math.max(1, Math.round(H / 0.8)),
      a = W / nx,
      b = H / ny;
    span(S, -w2, w2, 0, H, -0.06, 0, C.trim);
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const q = rectPoly(-w2 + a * i + 0.02, -w2 + a * (i + 1) - 0.02, b * j + 0.02, b * (j + 1) - 0.02);
        ring(S, q, insetPoly(q, 0.022), 0, 0.07, C.clad);
        span(S, q[0][0], q[1][0], q[0][1], q[2][1], 0, 0.02, C.leaf2);
        const few = { high: 1, medium: 0.6, low: 0.35, far: 0.12 }[NOW.detail], n = Math.round((26 * p.density + 8) * few);
        for (let k = 0; k < n; k++) {
          const r = (0.045 + R() * 0.09) / Math.sqrt(few);
          addBlob(Lf, r, 1, q[0][0] + r + R() * (a - 0.04 - 2 * r), q[0][1] + r + R() * (b - 0.04 - 2 * r), 0.02, leaf(), 1, 1, 0.55);
        }
      }
  }
  if (y === 'pockets') {
    span(S, -w2, w2, 0.08, H, -0.05, 0, C.frame);
    for (const s of [-1, 1]) span(S, s * w2 - 0.03, s * w2 + 0.03, 0, H + 0.04, -0.07, 0.03, C.trim);
    const nx = Math.round(W / 0.32),
      ny = Math.round((H - 0.2) / 0.3);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = -w2 + 0.05 + ((W - 0.1) * (i + 0.5)) / nx,
          yy = 0.14 + ((H - 0.25) * j) / ny,
          r = ((W - 0.1) / nx) * 0.44;
        const g = new THREE.CylinderGeometry(r, r * 0.55, 0.17, 10, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 0.85);
        P.push({ g: g.translate(x, yy + 0.085, 0), c: j & 1 ? C.fabric : C.clad });
        if (R() < 0.3 + p.density * 0.6) {
          clump(x, yy + 0.22, r * 0.55, 0.08 + R() * 0.05);
          if (R() < 0.6) clump(x + (R() - 0.5) * r, yy + 0.16, r * 0.8, 0.055);
        }
      }
  }
  if (y === 'troughs') {
    const n = Math.max(2, Math.round(H / 0.5)),
      th = H / n;
    for (const x of [-w2 + 0.04, w2 - 0.04]) span(S, x - 0.035, x + 0.035, 0, H, -0.18, -0.1, C.frame);
    for (let j = 0; j < n; j++) {
      const yy = th * j + 0.06;
      addExtrusion(
        P,
        [
          [-0.1, 0],
          [0.09, 0],
          [0.16, 0.22],
          [0.14, 0.22],
          [0.12, 0.18],
          [-0.1, 0.18],
        ],
        -w2,
        w2,
        j & 1 ? C.clad : (C.clad2 ?? C.clad),
        new THREE.Matrix4()
          .makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0))
          .setPosition(0, yy, 0),
      );
      span(P, -w2 + 0.01, w2 - 0.01, yy + 0.16, yy + 0.19, -0.09, 0.12, C.soil);
      for (let i = 0; i < W * 7 * p.density; i++)
        clump(-w2 + 0.1 + R() * (W - 0.2), yy + 0.23 + R() * 0.05, 0.03 + R() * 0.1, 0.07 + R() * 0.06);
    }
  }
  if (y === 'pots') {
    const ny = Math.max(2, Math.round(H / 0.45)),
      nx = Math.max(2, Math.round(W / 0.32));
    for (const x of [-w2, w2 - 0.05]) {
      span(S, x, x + 0.05, 0, H, -0.06, 0, C.trim);
      addBeam(S, [x + 0.025, 0.02, -0.55], [x + 0.025, H - 0.1, -0.05], 0.05, 0.03, C.trim);
    }
    for (let j = 0; j < ny; j++) {
      const yy = 0.18 + ((H - 0.4) * j) / (ny - 1);
      span(S, -w2, w2, yy - 0.03, yy, -0.04, 0.2, C.clad);
      span(S, -w2, w2, yy, yy + 0.05, 0.19, 0.205, C.clad);
      for (let i = 0; i < nx; i++) {
        const x = -w2 + 0.05 + ((W - 0.1) * (i + 0.5)) / nx;
        addLathe(
          P,
          [
            [0.055, 0],
            [0.075, 0.13],
            [0.088, 0.13],
            [0.088, 0.165],
            [0.074, 0.165],
            [0.07, 0.15],
            [0, 0.15],
          ],
          14,
          x,
          yy,
          0.085,
          [C.door, C.clad, C.fabric][(i + j) % 3],
        );
        if (R() < 0.3 + p.density) clump(x, yy + 0.23, 0.085, 0.07 + R() * 0.045);
      }
    }
  }
  for (const set of [greens[0], greens[2], greens[3], ...blooms]) set.into(Lf);
  assemble(
    root,
    [
      ['structure', S, MAT],
      ['planters', P, MAT],
      ['foliage', Lf, MAT],
      ['wires', M, METAL],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: 0.3 };
  return root;
}
