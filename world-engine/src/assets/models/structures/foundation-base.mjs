/*
 * Foundation: what the house stands on. Slab, plinth, vented crawl space, piers, stilts, basement and stepped podium.
 * The top face is always at the Height value, ready for a floor.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addCylinder, assemble, BASE, bindPart, boundsOf, box, COLORWAYS, core, GLASS, glaze, insetPoly, MAT, METAL,
  moved, rectPoly, ring, skin, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'foundation-base',
  name: 'Foundation',
  category: 'Structure',
  summary:
    'What the house stands on. Slab, plinth, vented crawl space, piers, stilts, basement and stepped podium. The top face is always at the Height value, ready for a floor.',
};
export const VARIANTS = {
  'concrete-slab': { label: 'Ground slab', params: { height: 0.2 } },
  'stone-plinth': { label: 'Stone plinth', params: { type: 'plinth', finish: 'rubble', height: 0.5, colorway: 'cottage' } },
  'vented-crawl': { label: 'Vented crawl space', params: { type: 'crawl', finish: 'brick', height: 0.7, colorway: 'heritage-brick' } },
  'pier-and-beam': { label: 'Pier and beam', params: { type: 'piers', height: 0.7, colorway: 'nordic-timber' } },
  'stilt-house': { label: 'Stilts', params: { type: 'stilts', height: 2.4, colorway: 'coastal' } },
  'cutaway-basement': { label: 'Basement', params: { type: 'basement', height: 2.6, finish: 'blockwork', colorway: 'limestone' } },
  'temple-podium': { label: 'Stepped podium', params: { type: 'podium', height: 0.9, colorway: 'limestone' } },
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
  type: {
    type: 'choice',
    default: 'slab',
    options: ['slab', 'plinth', 'crawl', 'piers', 'stilts', 'basement', 'podium'],
    label: 'Type',
    affects: 'geometry',
    describe: 'Type.',
  },
  finish: {
    type: 'choice',
    default: 'concrete',
    options: ['concrete', 'rubble', 'ashlar', 'dressedStone', 'brick', 'blockwork', 'ledgestone', 'stucco'],
    label: 'Face Finish',
    affects: 'geometry',
    describe: 'Face Finish.',
  },
  width: { type: 'range', default: 6, min: 0.5, max: 40, step: 0.25, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  depth: { type: 'range', default: 5, min: 0.5, max: 40, step: 0.25, label: 'Depth (m)', affects: 'geometry', describe: 'Depth (m).' },
  height: { type: 'range', default: 0.3, min: 0.1, max: 4, step: 0.05, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  steps: { type: 'toggle', default: true, label: 'Entry Steps', affects: 'geometry', describe: 'Steps up to the top face at the front.' },
  stepOffset: {
    type: 'range',
    default: 0,
    min: -8,
    max: 8,
    step: 0.25,
    label: 'Step Offset (m)',
    affects: 'geometry',
    describe: 'Step Offset (m).',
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
  glass: {
    type: 'color',
    default: BASE.glass,
    label: 'Glass',
    affects: 'colors',
    describe: 'Glass colour. Leave unset to follow the colorway.',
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
  floor: {
    type: 'color',
    default: BASE.floor,
    label: 'Floor',
    affects: 'colors',
    describe: 'Floor colour. Leave unset to follow the colorway.',
  },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
};
export const rig = { hatch: { axis: 'x', range: [0, 100], mode: 'rotate', describe: 'Crawl space hatch drops open' } };
export const detach = ['hatch', 'structure', 'facing', 'steps'];
export const night = {};
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    D = p.depth,
    H = p.height,
    w2 = W / 2,
    d2 = D / 2,
    S = [],
    Fa = [],
    St = [],
    M = [],
    G = [],
    tone = p.finish === 'brick' ? [C.clad, C.clad2, C.clad3, C.trim] : [C.stone, C.stone2, C.stone3, C.trim],
    y = p.type;
  // Clad all four sides of a box. holes apply to the front only.
  const clad = (w, d, y0, y1, holes = [], style = p.finish) =>
    [
      [0, w / 2, d / 2],
      [Math.PI / 2, d / 2, w / 2],
      [Math.PI, w / 2, d / 2],
      [-Math.PI / 2, d / 2, w / 2],
    ].forEach(([ry, half, out], i) => {
      const k = Fa.length;
      skin(
        Fa,
        style,
        1,
        out - 0.035,
        [rectPoly(-half, half, y0, y1)],
        holes
          .map(h => (typeof h === 'function' ? h(half, i) : i ? null : h))
          .flat()
          .filter(Boolean),
        tone,
        1.1,
        i + 1,
      );
      moved(Fa, new THREE.Matrix4().makeRotationY(ry), k);
    });
  if (y === 'slab') {
    span(S, -w2, w2, H - 0.18 < 0 ? 0 : H - 0.18, H, -d2, d2, C.stone);
    if (H > 0.18) span(S, -w2 + 0.12, w2 - 0.12, 0, H - 0.18, -d2 + 0.12, d2 - 0.12, C.stone2);
    span(S, -w2 - 0.25, w2 + 0.25, 0, 0.04, -d2 - 0.25, d2 + 0.25, C.mortar);
  }
  if (y === 'plinth') {
    span(S, -w2 + 0.035, w2 - 0.035, 0, H - 0.1, -d2 + 0.035, d2 - 0.035, C.mortar);
    clad(W, D, 0, H - 0.1);
    span(S, -w2 - 0.05, w2 + 0.05, H - 0.1, H, -d2 - 0.05, d2 + 0.05, C.trim);
  }
  if (y === 'crawl' || y === 'basement') {
    const t = 0.24,
      bas = y === 'basement',
      vents = (half, i) => {
        const n = Math.max(1, Math.round((half * 2) / 1.6)),
          o = [];
        for (let k = 0; k < n; k++) {
          const x = -half + (2 * half * (k + 0.5)) / n;
          if (!bas && !(i === 0 && Math.abs(x - w2 + 0.7) < 0.6))
            o.push(rectPoly(x - 0.18, x + 0.18, H * 0.42, H * 0.42 + Math.min(0.18, H * 0.3)));
          if (bas) o.push(rectPoly(x - 0.4, x + 0.4, H - 0.75, H - 0.35));
        }
        if (!bas && i === 0) o.push(rectPoly(w2 - 1, w2 - 0.4, 0.06, H - 0.16));
        return o;
      };
    [
      [0, w2, d2],
      [Math.PI / 2, d2, w2],
      [Math.PI, w2, d2],
      [-Math.PI / 2, d2, w2],
    ].forEach(([ry, half, out], i) => {
      const hs = vents(half, i),
        k = S.length,
        f = Fa.length,
        m = M.length,
        gl = G.length;
      core(S, [rectPoly(-half, half, 0, H - 0.1)], hs, out - t, out - 0.035, C.mortar);
      skin(Fa, p.finish, 1, out - 0.035, [rectPoly(-half, half, 0, H - 0.1)], hs, tone, 1.1, i + 1);
      hs.forEach((h, q) => {
        if (!bas && i === 0 && q === hs.length - 1) return;
        const [a, b, lo, hi] = boundsOf(h);
        if (bas) glaze(S, G, h, { z: out - 0.12, fw: 0.045, bars: 'singleDivider', c: C.frame, glass: C.glass });
        else {
          ring(M, h, insetPoly(h, 0.015), out - 0.06, out + 0.012, C.metal);
          for (let v = 0; v < 4; v++)
            M.push({
              g: box(b - a - 0.02, 0.006, 0.05)
                .rotateX(0.6)
                .translate((a + b) / 2, lo + ((hi - lo) * (v + 0.5)) / 4, out - 0.02),
              c: C.metal,
            });
        }
      });
      const mt = new THREE.Matrix4().makeRotationY(ry);
      moved(S, mt, k);
      moved(Fa, mt, f);
      moved(M, mt, m);
      moved(G, mt, gl);
    });
    span(S, -w2 - 0.02, w2 + 0.02, H - 0.1, H, d2 - t, d2 + 0.02, C.beam);
    span(S, -w2 - 0.02, w2 + 0.02, H - 0.1, H, -d2 - 0.02, -d2 + t, C.beam);
    for (const s of [-1, 1]) span(S, s < 0 ? -w2 - 0.02 : w2 - t, s < 0 ? -w2 + t : w2 + 0.02, H - 0.1, H, -d2 + t, d2 - t, C.beam);
    span(S, -w2 + t, w2 - t, 0, 0.05, -d2 + t, d2 - t, bas ? C.floor : C.mortar);
    if (!bas) {
      const piv = pivot('hatch', [w2 - 0.7, 0.06, d2 - 0.03]),
        f = [];
      for (let i = 0; i < 4; i++)
        span(f, -0.295 + i * 0.1475 + 0.003, -0.295 + (i + 1) * 0.1475 - 0.003, 0.005, H - 0.225, -0.015, 0.02, C.beam);
      span(f, -0.26, 0.26, (H - 0.22) * 0.65, (H - 0.22) * 0.65 + 0.07, 0.02, 0.035, C.beam);
      assemble(piv, [['hatch_leaf', f, MAT]], p.mergeForProduction);
      root.add(piv);
      const n = Math.max(1, Math.round(W / 2));
      for (let i = 1; i < n; i++) span(S, -w2 + (W * i) / n - 0.15, -w2 + (W * i) / n + 0.15, 0, H - 0.3, -0.15, 0.15, C.stone2);
      span(S, -w2 + t, w2 - t, H - 0.3, H - 0.1, -0.08, 0.08, C.beam);
    } else
      for (let i = 1; i < Math.round(W / 2.5); i++) {
        const x = -w2 + (W * i) / Math.round(W / 2.5);
        addCylinder(M, 0.05, 0.05, H - 0.3, 14, x, (H - 0.3) / 2 + 0.05, 0, C.metal);
        span(M, x - 0.13, x + 0.13, H - 0.26, H - 0.24, -0.13, 0.13, C.metal);
      }
  }
  if (y === 'piers' || y === 'stilts') {
    const st = y === 'stilts',
      nx = Math.max(2, Math.round(W / (st ? 2.4 : 1.8)) + 1),
      nz = Math.max(2, Math.round(D / (st ? 2.4 : 1.8)) + 1),
      px = i => -w2 + 0.2 + ((W - 0.4) * i) / (nx - 1),
      pz = j => -d2 + 0.2 + ((D - 0.4) * j) / (nz - 1);
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const x = px(i),
          z = pz(j);
        if (st) {
          addCylinder(S, 0.12, 0.14, H - 0.42, 12, x, (H - 0.42) / 2, z, C.beam);
          addCylinder(S, 0.24, 0.28, 0.18, 12, x, 0.09, z, C.stone);
        } else {
          span(S, x - 0.3, x + 0.3, 0, 0.12, z - 0.3, z + 0.3, C.stone2);
          S.push({
            g: new THREE.CylinderGeometry(0.17 * 1.3, 0.24 * 1.3, Math.max(0.02, H - 0.54), 4)
              .rotateY(Math.PI / 4)
              .translate(x, 0.12 + (H - 0.54) / 2, z),
            c: C.stone,
          });
          span(M, x - 0.1, x + 0.1, H - 0.43, H - 0.4, z - 0.1, z + 0.1, C.metal);
        }
      }
    for (let j = 0; j < nz; j++) span(S, -w2, w2, H - 0.42, H - 0.2, pz(j) - 0.08, pz(j) + 0.08, C.beam);
    const k = Math.round(W / 0.45);
    for (let i = 0; i <= k; i++) {
      const x = -w2 + 0.03 + ((W - 0.06) * i) / k;
      span(S, x - 0.03, x + 0.03, H - 0.2, H - 0.02, -d2, d2, C.beam);
    }
    span(S, -w2, w2, H - 0.02, H, -d2, d2, C.floor);
    for (const s of [-1, 1]) span(S, -w2, w2, H - 0.2, H - 0.02, s < 0 ? -d2 - 0.04 : d2, s < 0 ? -d2 : d2 + 0.04, C.trim);
    if (st && H > 1.4)
      for (let i = 0; i < nx - 1; i++)
        for (const z of [pz(0), pz(nz - 1)]) {
          const a = [px(i), 0.35, z],
            b = [px(i + 1), H - 0.55, z],
            c = [px(i), H - 0.55, z],
            d = [px(i + 1), 0.35, z];
          if (i % 2 === 0) {
            addBeam(S, a, b, 0.09, 0.05, C.beam);
            addBeam(S, [c[0], c[1], z + 0.05], [d[0], d[1], z + 0.05], 0.09, 0.05, C.beam);
          }
        }
  }
  if (y === 'podium') {
    const n = Math.max(2, Math.round(H / 0.18)),
      h = H / n;
    for (let j = 0; j < n; j++) {
      const o = (n - 1 - j) * 0.32;
      span(S, -w2 - o, w2 + o, h * j, h * (j + 1) - 0.012, -d2 - o, d2 + o, [C.stone, C.stone2, C.stone3][j % 3]);
      span(S, -w2 - o - 0.02, w2 + o + 0.02, h * (j + 1) - 0.035, h * (j + 1), -d2 - o - 0.02, d2 + o + 0.02, C.stone3);
    }
  }
  if (p.steps && y !== 'podium' && y !== 'basement' && H > 0.2) {
    const n = Math.ceil(H / 0.18),
      h = H / n,
      x = THREE.MathUtils.clamp(p.stepOffset, -w2 + 0.7, w2 - 0.7),
      z0 = d2 + 0.03,
      open = y === 'stilts' || y === 'piers';
    for (let i = 0; i < n - 1; i++) {
      const top = H - h * (i + 1),
        z = z0 + 0.28 * i;
      if (open) span(St, x - 0.6, x + 0.6, top - 0.045, top, z, z + 0.29, C.floor);
      else {
        span(St, x - 0.65, x + 0.65, 0, top - 0.05, z, z + 0.28, tone[i % 2]);
        span(St, x - 0.68, x + 0.68, top - 0.05, top, z, z + 0.31, C.trim);
      }
    }
    if (open && n > 1)
      for (const s of [-1, 1]) {
        const run = 0.28 * (n - 1);
        addBeam(St, [x + s * 0.63, H - h - 0.04, z0], [x + s * 0.63, 0.03, z0 + run], 0.05, 0.22, C.beam);
        if (H > 1.2) {
          for (let i = 0; i <= 3; i++) {
            const t = i / 3,
              yy = (H - h) * (1 - t);
            span(St, x + s * 0.63 - 0.035, x + s * 0.63 + 0.035, yy, yy + 1, z0 + run * t, z0 + run * t + 0.07, C.trim);
          }
          addBeam(St, [x + s * 0.63, H - h + 1, z0], [x + s * 0.63, 1, z0 + run + 0.06], 0.07, 0.06, C.trim);
        }
      }
  }
  assemble(
    root,
    [
      ['structure', S, MAT],
      ['facing', Fa, MAT],
      ['steps', St, MAT],
      ['ironwork', M, METAL],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: D };
  return root;
}
