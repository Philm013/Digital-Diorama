/*
 * Dormer: dormers that die into a slope of any pitch. Set the same pitch as the main roof and the cheeks, valleys and
 * roof all meet it. Origin is the base of the front window wall.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addWire, aligned, areaOf, assemble, BASE, bindPart, boundsOf, CLADDINGS, COLORWAYS, core, dist,
  facet, GLASS, glaze, GLAZING, insetPoly, MASONRY, MAT, moved, openingPoly, prism, ring, skin, span, tidy, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'roof-dormer',
  name: 'Dormer',
  category: 'Roofs',
  summary:
    'Dormers that die into a slope of any pitch. Set the same pitch as the main roof and the cheeks, valleys and roof all meet it. Origin is the base of the front window wall.',
};
export const VARIANTS = {
  'gable-dormer': { label: 'Gable dormer', params: {} },
  'shed-dormer': { label: 'Shed dormer', params: { form: 'shed', width: 2.6, windows: 3, colorway: 'coastal' } },
  'hipped-dormer': { label: 'Hipped dormer', params: { form: 'hip', covering: 'pantile', colorway: 'mediterranean' } },
  'flat-dormer': {
    label: 'Flat box dormer',
    params: { form: 'flat', width: 2.4, windows: 2, covering: 'standingSeam', cladding: 'standingSeam', colorway: 'monochrome' },
  },
  'barrel-dormer': {
    label: 'Barrel dormer',
    params: { form: 'barrel', covering: 'standingSeam', windowShape: 'roundArch', colorway: 'limestone' },
  },
  'pointed-lucarne': {
    label: 'Pointed lucarne',
    params: {
      form: 'steep',
      width: 1.2,
      windowShape: 'pointedArch',
      windowMullionStyle: 'diamond',
      colorway: 'cottage',
      cladding: 'stucco',
    },
  },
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
  form: {
    type: 'choice',
    default: 'gable',
    options: ['gable', 'steep', 'hip', 'shed', 'flat', 'barrel'],
    label: 'Form',
    affects: 'geometry',
    describe: 'Form.',
  },
  covering: {
    type: 'choice',
    default: 'slate',
    options: ['slate', 'shingle', 'fishScale', 'pantile', 'standingSeam', 'corrugated'],
    label: 'Covering',
    affects: 'geometry',
    describe: 'Covering.',
  },
  cladding: {
    type: 'choice',
    default: 'clapboard',
    options: CLADDINGS,
    label: 'Cheek Cladding',
    affects: 'geometry',
    describe: 'Cheek Cladding.',
  },
  windowShape: {
    type: 'choice',
    default: 'rect',
    options: ['rect', 'roundArch', 'segmentalArch', 'pointedArch'],
    label: 'Window Shape',
    affects: 'geometry',
    describe: 'Window Shape.',
  },
  windowMullionStyle: {
    type: 'choice',
    default: 'cross',
    options: GLAZING,
    label: 'Glazing Bars',
    affects: 'geometry',
    describe: 'Glazing Bars.',
  },
  width: { type: 'range', default: 1.5, min: 0.8, max: 5, step: 0.1, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: {
    type: 'range',
    default: 1.35,
    min: 0.7,
    max: 2.6,
    step: 0.05,
    label: 'Wall Height (m)',
    affects: 'geometry',
    describe: 'Wall Height (m).',
  },
  roofPitch: {
    type: 'range',
    default: 40,
    min: 15,
    max: 65,
    step: 1,
    label: 'Main Roof Pitch (deg)',
    affects: 'geometry',
    describe: 'Match the roof this dormer sits on.',
  },
  windows: { type: 'range', default: 1, min: 1, max: 5, step: 1, label: 'Windows', affects: 'geometry', describe: 'Windows.' },
  roof: {
    type: 'color',
    default: BASE.roof,
    label: 'Roof',
    affects: 'colors',
    describe: 'Roof colour. Leave unset to follow the colorway.',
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
  trim: {
    type: 'color',
    default: BASE.trim,
    label: 'Trim',
    affects: 'colors',
    describe: 'Trim colour. Leave unset to follow the colorway.',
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
  metal: {
    type: 'color',
    default: BASE.metal,
    label: 'Metal',
    affects: 'colors',
    describe: 'Metal colour. Leave unset to follow the colorway.',
  },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
  reveal: {
    type: 'color',
    default: BASE.reveal,
    label: 'Reveal',
    affects: 'colors',
    describe: 'Reveal colour. Leave unset to follow the colorway.',
  },
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
  },
};
export const rig = { casement: { axis: 'y', range: [0, -70], mode: 'rotate', describe: 'Casements swing inward' } };
export const detach = ['casement', 'walls', 'covering', 'trim', 'glass'];
export const night = { interior: { color: '#ffd9a0', intensity: 0.7, distance: 4, describe: 'Attic light.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    w2 = W / 2,
    H = p.height,
    tan = Math.tan(THREE.MathUtils.degToRad(p.roofPitch)),
    f = p.form,
    V = [],
    Co = [],
    De = [],
    Tr = [],
    G = [],
    tone = [C.clad, C.clad2, C.clad3, C.trim],
    rt = [C.roof, C.roof2, C.roof3, C.trim],
    onRoof = y => -Math.max(0, y) / tan; // z where the main slope reaches height y
  const oh = 0.16,
    X = w2 + oh,
    rise = { gable: w2 * 0.8, steep: w2 * 1.9, hip: w2 * 0.8, shed: 0, flat: 0, barrel: w2 * 0.75 }[f],
    top = [
      [w2, H],
      ...({
        gable: [[0, H + rise]],
        steep: [[0, H + rise]],
        barrel: Array.from({ length: 11 }, (_, i) => {
          const a = (Math.PI * (i + 1)) / 12;
          return [w2 * Math.cos(a), H + rise * Math.sin(a)];
        }),
      }[f] || []),
      [-w2, H],
    ];
  // Front wall with its windows
  const o = [[[-w2, 0], [w2, 0], ...top]],
    n = p.windows,
    ww = Math.min(1.1, (W - 0.24) / n - 0.08),
    wy0 = 0.16,
    wy1 = f === 'steep' ? H + rise * 0.3 : H - 0.1,
    holes = [];
  for (let i = 0; i < n; i++) holes.push(openingPoly(p.windowShape, -w2 + (W * (i + 0.5)) / n, ww, wy0, wy1));
  const t = 0.16;
  core(V, o, holes, -t, -0.035, MASONRY.has(p.cladding) ? C.mortar : C.reveal);
  skin(
    V,
    p.cladding,
    1,
    -0.035,
    o,
    holes.map(h => insetPoly(h, -0.06)),
    tone,
    0.8,
    2,
  );
  skin(V, 'plaster', -1, -t, o, holes, [C.lining, C.lining2, C.lining3, C.trim], 1, 1);
  holes.forEach((h, i) => {
    ring(Tr, insetPoly(h, -0.075), insetPoly(h, 0.03), -t - 0.01, 0.03, C.frame);
    const q = insetPoly(h, 0.03),
      [a, b] = boundsOf(q),
      piv = pivot('casement', [b, 0, -0.06], rig.casement, i),
      fr = [],
      g = [];
    glaze(
      fr,
      g,
      insetPoly(q, 0.003).map(([x, y]) => [x - b, y]),
      { fw: 0.045, bars: p.windowMullionStyle, c: C.frame, glass: C.glass },
    );
    assemble(
      piv,
      [
        ['casement_frame', fr, MAT],
        ['casement_glass', g, GLASS],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
    span(Tr, a - 0.1, b + 0.1, wy0 - 0.05, wy0, -0.04, 0.08, C.trim);
  });
  // Cheeks: triangles between the front wall and the main slope
  for (const s of [-1, 1]) {
    const back = onRoof(H),
      tri = [
        [0, 0],
        [0, H],
        [back, H],
      ],
      poly = tri.map(([z, y]) => [-s * z, y]),
      q = areaOf(poly) < 0 ? poly.reverse() : poly,
      k = V.length;
    core(V, [q], [], w2 - t, w2 - 0.035, C.reveal);
    skin(V, p.cladding, 1, w2 - 0.035, [q], [], tone, 0.8, 3);
    skin(V, 'plaster', -1, w2 - t, [q], [], [C.lining, C.lining2, C.lining3, C.trim], 1, 1);
    moved(V, new THREE.Matrix4().makeRotationY((s * Math.PI) / 2), k);
    span(Tr, s > 0 ? w2 - 0.06 : -w2 - 0.012, s > 0 ? w2 + 0.012 : -w2 + 0.06, 0, H, -0.05, 0.012, C.trim);
  }
  // Roof facets end exactly where their height meets the main slope
  const add = pts => facet(Co, De, De, pts, p.covering, rt, { t: 0.07, deckC: C.trim, soffitC: null, u: 0.75, seed: 4 }),
    y0 = H + 0.075,
    zf = 0.24;
  if (f === 'gable' || f === 'steep' || f === 'hip') {
    const k = rise / w2,
      ye = y0 - oh * k,
      yr = y0 + rise,
      hipZ = f === 'hip' ? zf - X * 0.9 : zf;
    add([
      [X, ye, zf],
      [X, ye, onRoof(ye)],
      [0, yr, onRoof(yr)],
      [0, yr, hipZ],
    ]);
    add([
      [-X, ye, onRoof(ye)],
      [-X, ye, zf],
      [0, yr, hipZ],
      [0, yr, onRoof(yr)],
    ]);
    if (f === 'hip')
      add([
        [-X, ye, zf],
        [X, ye, zf],
        [0, yr, hipZ],
      ]);
    else for (const s of [-1, 1]) addBeam(Tr, [s * X, ye - 0.06, zf + 0.01], [0, yr - 0.06, zf + 0.01], 0.14, 0.03, C.trim);
    for (let i = 0; i < 8; i++) {
      const z = q => hipZ + (onRoof(yr) - hipZ) * q;
      Tr.push({
        g: aligned(
          new THREE.CylinderGeometry(0.06, 0.065, dist([0, 0, z(i / 8)], [0, 0, z((i + 1) / 8 + 0.02)]), 8),
          [0, yr, z(i / 8)],
          [0, yr, z((i + 1) / 8 + 0.02)],
        ),
        c: i & 1 ? C.roof2 : C.roof,
      });
    }
    if (f === 'hip') for (const s of [-1, 1]) addWire(Tr, [s * X, ye, zf], [0, yr, hipZ], C.roof2, 0.05, 8);
    if (f === 'steep') {
      span(Tr, -0.03, 0.03, yr, yr + 0.45, zf - 0.03, zf + 0.03, C.trim);
      addBlob(Tr, 0.06, 1, 0, yr + 0.48, zf, C.trim);
    }
  }
  if (f === 'shed') {
    const k = Math.min(0.28, tan * 0.45),
      zb = -y0 / (tan - k),
      yb = y0 - k * zb;
    add([
      [-X, y0 - k * zf, zf],
      [X, y0 - k * zf, zf],
      [X, yb, zb],
      [-X, yb, zb],
    ]);
    span(Tr, -X, X, y0 - k * zf - 0.12, y0 - k * zf, zf - 0.03, zf, C.trim);
    for (const s of [-1, 1]) {
      const ch = [
          [0, H],
          [0, H + 0.02],
          [zb, yb - 0.08],
          [onRoof(H), H],
        ].map(([z, y]) => [-s * z, y]),
        q = areaOf(ch) < 0 ? ch.reverse() : ch,
        kk = V.length,
        c = q.length > 2 && areaOf(q) > 1e-4;
      if (c) {
        prism(V, tidy(q), w2 - t, w2 - 0.01, C.clad);
        moved(V, new THREE.Matrix4().makeRotationY((s * Math.PI) / 2), kk);
      }
    }
  }
  if (f === 'flat') {
    const zb = onRoof(y0);
    add([
      [-X, y0 + 0.02, zf],
      [X, y0 + 0.02, zf],
      [X, y0 + 0.02, zb],
      [-X, y0 + 0.02, zb],
    ]);
    span(Tr, -X, X, y0 - 0.12, y0 + 0.07, zf - 0.03, zf, C.trim);
    for (const s of [-1, 1])
      span(Tr, Math.min(s * X, s * (X - 0.03)), Math.max(s * X, s * (X - 0.03)), y0 - 0.12, y0 + 0.07, zb, zf, C.trim);
  }
  if (f === 'barrel') {
    const N = 12,
      pt = i => {
        const a = (Math.PI * i) / N;
        return [X * Math.cos(a), y0 + (rise + 0.04) * Math.sin(a)];
      };
    for (let i = 0; i < N; i++) {
      const [xa, ya] = pt(i),
        [xb, yb] = pt(i + 1);
      facet(
        Co,
        De,
        De,
        [
          [xa, ya, zf],
          [xa, ya, onRoof(ya)],
          [xb, yb, onRoof(yb)],
          [xb, yb, zf],
        ],
        'membrane',
        [i & 1 ? C.roof : C.roof3, C.roof2, C.roof3, C.trim],
        { t: 0.05, deckC: C.trim, soffitC: null, seed: 1 },
      );
      addBeam(Tr, [xa, ya - 0.05, zf + 0.01], [xb, yb - 0.05, zf + 0.01], 0.12, 0.03, C.trim);
    }
  }
  assemble(
    root,
    [
      ['walls', V, MAT],
      ['covering', Co, MAT],
      ['deck', De, MAT],
      ['trim', Tr, MAT],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H + rise, t: -onRoof(H + rise) };
  return root;
}
