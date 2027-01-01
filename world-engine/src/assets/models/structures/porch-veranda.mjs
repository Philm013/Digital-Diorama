/*
 * Porch: porches and verandas with deck, columns, rail, steps and roof. The back edge sits at the origin, ready to
 * butt against a wall, and the deck projects toward +Z.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addCylinder, addExtrusion, addLathe, addRod, addWire, areaOf, assemble, BASE, bindPart, box, COLORWAYS,
  core, EMIT, facet, GLASS, glaze, MAT, METAL, NOW, moved, place, prism, rectPoly, seam, skin, SMOOTH, spaced, span, stout,
  sweepX, tidy, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'porch-veranda',
  name: 'Porch',
  category: 'Outdoor',
  summary:
    'Porches and verandas with deck, columns, rail, steps and roof. The back edge sits at the origin, ready to butt against a wall, and the deck projects toward +Z.',
};
export const VARIANTS = {
  farmhouse: { label: 'Farmhouse porch', params: { colorway: 'coastal' } },
  craftsman: { label: 'Craftsman gable', params: { roofForm: 'gable', columns: 'tapered', width: 4.5, colorway: 'forest-cabin' } },
  portico: {
    label: 'Classical portico',
    params: { roofForm: 'gable', columns: 'round', rail: 'none', width: 4, depth: 2, bays: 3, deckHeight: 0.55, colorway: 'limestone' },
  },
  'modern-canopy': {
    label: 'Modern canopy',
    params: { roofForm: 'flat', columns: 'steel', rail: 'none', deckHeight: 0.15, colorway: 'monochrome' },
  },
  'long-veranda': { label: 'Long veranda', params: { width: 10, bays: 5, swing: true, colorway: 'heritage-brick' } },
  pergola: {
    label: 'Pergola',
    params: { roofForm: 'pergola', columns: 'square', rail: 'none', depth: 3, deckHeight: 0.15, colorway: 'nordic-timber' },
  },
  enclosed: { label: 'Glazed porch', params: { roofForm: 'shed', rail: 'glazed', width: 4, colorway: 'coastal' } },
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
  roofForm: {
    type: 'choice',
    default: 'shed',
    options: ['shed', 'gable', 'flat', 'pergola'],
    label: 'Roof',
    affects: 'geometry',
    describe: 'Roof.',
  },
  columns: {
    type: 'choice',
    default: 'turned',
    options: ['turned', 'square', 'tapered', 'round', 'steel'],
    label: 'Columns',
    affects: 'geometry',
    describe: 'Columns.',
  },
  rail: {
    type: 'choice',
    default: 'square',
    options: ['none', 'square', 'cross', 'glazed'],
    label: 'Rail',
    affects: 'geometry',
    describe: 'Rail.',
  },
  width: { type: 'range', default: 6, min: 2, max: 16, step: 0.5, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  depth: { type: 'range', default: 2.2, min: 1.2, max: 5, step: 0.1, label: 'Depth (m)', affects: 'geometry', describe: 'Depth (m).' },
  height: {
    type: 'range',
    default: 2.4,
    min: 1.9,
    max: 4,
    step: 0.1,
    label: 'Beam Height (m)',
    affects: 'geometry',
    describe: 'Underside of the beam above the deck.',
  },
  deckHeight: {
    type: 'range',
    default: 0.45,
    min: 0.05,
    max: 1.5,
    step: 0.05,
    label: 'Deck Height (m)',
    affects: 'geometry',
    describe: 'Deck Height (m).',
  },
  bays: { type: 'range', default: 3, min: 1, max: 9, step: 1, label: 'Bays', affects: 'geometry', describe: 'Bays.' },
  swing: { type: 'toggle', default: false, label: 'Porch Swing', affects: 'geometry', describe: 'Porch Swing.' },
  trim: {
    type: 'color',
    default: BASE.trim,
    label: 'Trim',
    affects: 'colors',
    describe: 'Trim colour. Leave unset to follow the colorway.',
  },
  roof: {
    type: 'color',
    default: BASE.roof,
    label: 'Roof',
    affects: 'colors',
    describe: 'Roof colour. Leave unset to follow the colorway.',
  },
  floor: {
    type: 'color',
    default: BASE.floor,
    label: 'Floor',
    affects: 'colors',
    describe: 'Floor colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
  metal: {
    type: 'color',
    default: BASE.metal,
    label: 'Metal',
    affects: 'colors',
    describe: 'Metal colour. Leave unset to follow the colorway.',
  },
  glass: {
    type: 'color',
    default: BASE.glass,
    label: 'Glass',
    affects: 'colors',
    describe: 'Glass colour. Leave unset to follow the colorway.',
  },
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
  },
  glow: {
    type: 'color',
    default: BASE.glow,
    label: 'Light',
    affects: 'colors',
    describe: 'Light colour. Leave unset to follow the colorway.',
  },
  fabric: {
    type: 'color',
    default: BASE.fabric,
    label: 'Fabric',
    affects: 'colors',
    describe: 'Fabric colour. Leave unset to follow the colorway.',
  },
};
export const rig = { swing: { axis: 'x', range: [-12, 12], mode: 'rotate', describe: 'Porch swing sways' } };
export const detach = ['swing', 'deck', 'columns', 'rail', 'roof', 'steps'];
export const night = { lantern: { color: '#ffd9a0', intensity: 1, distance: 5, describe: 'Hanging porch lantern.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    D = p.depth,
    w2 = W / 2,
    y0 = p.deckHeight,
    yb = y0 + p.height,
    n = p.bays,
    bw = (W - 0.24) / n,
    De = [],
    Co = [],
    Rl = [],
    Rf = [],
    Dk = [],
    St = [],
    Sm = [],
    M = [],
    G = [],
    E = [],
    zc = D - 0.15,
    mid = (n - 1) / 2,
    entry = n % 2 ? [Math.floor(mid)] : [n / 2 - 1];
  const nb = Math.round(W / 0.14);
  for (let i = 0; i < nb; i++)
    span(
      De,
      -w2 + (W * i) / nb + seam(0.003),
      -w2 + (W * (i + 1)) / nb - seam(0.003),
      y0 - 0.035,
      y0,
      0,
      D,
      [C.floor, C.floor2, C.floor3][(i * 5) % 3],
    );
  if (y0 > 0.12) {
    span(De, -w2 + 0.03, w2 - 0.03, y0 - 0.18, y0 - 0.035, D - 0.06, D - 0.02, C.trim);
    for (const s of [-1, 1])
      span(
        De,
        Math.min(s * (w2 - 0.02), s * (w2 - 0.06)),
        Math.max(s * (w2 - 0.02), s * (w2 - 0.06)),
        y0 - 0.18,
        y0 - 0.035,
        0,
        D - 0.06,
        C.trim,
      );
    if (y0 > 0.25)
      for (let i = 0; i <= n; i++) {
        const x = -w2 + 0.12 + bw * i;
        span(De, x - 0.16, x + 0.16, 0, y0 - 0.18, D - 0.34, D - 0.04, C.stone);
        span(De, x - 0.16, x + 0.16, 0, y0 - 0.18, 0.02, 0.3, C.stone2);
        if (i < n && y0 > 0.4) {
          const k = Math.round(bw / 0.09);
          for (let q = 0; q < k; q++)
            addBeam(
              De,
              [x + 0.16 + ((bw - 0.32) * q) / k, 0.03, D - 0.1],
              [x + 0.16 + ((bw - 0.32) * (q + 1)) / k, y0 - 0.19, D - 0.1],
              0.02,
              0.012,
              C.trim,
            );
        }
      }
  }
  const colX = i => -w2 + 0.12 + bw * i,
    h = p.height;
  for (let i = 0; i <= n; i++) {
    const x = colX(i);
    if (p.columns === 'turned' && NOW.detail === 'far') span(Co, x - 0.055, x + 0.055, y0, yb, zc - 0.055, zc + 0.055, C.trim);
    else if (p.columns === 'turned') {
      span(Co, x - 0.055, x + 0.055, y0, y0 + 0.85, zc - 0.055, zc + 0.055, C.trim);
      addLathe(
        Sm,
        [
          [0.05, 0.85],
          [0.058, 0.9],
          [0.035, 0.97],
          [0.052, 1.1],
          [0.048, h * 0.6],
          [0.036, h - 0.52],
          [0.055, h - 0.47],
          [0.04, h - 0.42],
        ],
        14,
        x,
        y0,
        zc,
        C.trim,
      );
      span(Co, x - 0.055, x + 0.055, yb - 0.42, yb, zc - 0.055, zc + 0.055, C.trim);
      for (const s of [-1, 1])
        if ((s < 0 && i > 0) || (s > 0 && i < n))
          for (let k = 0; k < 6; k++) {
            const q = e => {
              const a = ((e / 6) * Math.PI) / 2;
              return [x + s * (0.05 + 0.34 * (1 - Math.cos(a))), yb - 0.36 * (1 - Math.sin(a)), zc];
            };
            addBeam(Co, q(k), q(k + 1.1), 0.045, 0.035, C.trim);
          }
    }
    if (p.columns === 'square') {
      span(Co, x - 0.075, x + 0.075, y0, yb, zc - 0.075, zc + 0.075, C.trim);
      span(Co, x - 0.1, x + 0.1, y0, y0 + 0.14, zc - 0.1, zc + 0.1, C.trim);
      span(Co, x - 0.1, x + 0.1, yb - 0.1, yb, zc - 0.1, zc + 0.1, C.trim);
    }
    if (p.columns === 'tapered') {
      const ph = 0.95;
      for (let k = 0; k < 4; k++) {
        const f = Co.length;
        skin(Co, 'ledgestone', 1, 0.2, [rectPoly(-0.235, 0.235, 0, ph)], [], [C.stone, C.stone2, C.stone3, C.trim], 1, k + i * 4 + 1);
        moved(Co, place(x, y0, zc).multiply(new THREE.Matrix4().makeRotationY((k * Math.PI) / 2)), f);
      }
      span(Co, x - 0.2, x + 0.2, y0, y0 + ph, zc - 0.2, zc + 0.2, C.stone2);
      span(Co, x - 0.27, x + 0.27, y0 + ph, y0 + ph + 0.07, zc - 0.27, zc + 0.27, C.lining);
      Co.push({
        g: new THREE.CylinderGeometry(0.17, 0.25, h - ph - 0.07, 4)
          .rotateY(Math.PI / 4)
          .translate(x, y0 + ph + 0.07 + (h - ph - 0.07) / 2, zc),
        c: C.trim,
      });
    }
    if (p.columns === 'round') {
      span(Co, x - 0.21, x + 0.21, y0, y0 + 0.07, zc - 0.21, zc + 0.21, C.stone);
      addLathe(
        Sm,
        [
          [0.2, 0.07],
          [0.21, 0.1],
          [0.17, 0.15],
          [0.155, 0.18],
          [0.155, h * 0.35],
          [0.13, h - 0.24],
          [0.145, h - 0.22],
          [0.13, h - 0.2],
          [0.17, h - 0.1],
        ],
        24,
        x,
        y0,
        zc,
        C.stone,
      );
      span(Co, x - 0.2, x + 0.2, yb - 0.1, yb, zc - 0.2, zc + 0.2, C.stone);
    }
    if (p.columns === 'steel') addWire(M, [x, y0, zc], [x, yb, zc], C.metal, 0.045, 16);
  }
  const bh = p.roofForm === 'pergola' ? 0.2 : 0.24,
    bc = p.roofForm === 'pergola' ? C.beam : C.trim;
  span(Rf, -w2, w2, yb, yb + bh, zc - 0.07, zc + 0.07, bc);
  const top = yb + bh;
  if (p.roofForm === 'pergola') {
    span(Rf, -w2, w2, yb, yb + bh, 0, 0.08, bc);
    const k = Math.round(W / 0.45);
    for (let i = 0; i <= k; i++) {
      const x = -w2 + 0.05 + ((W - 0.1) * i) / k;
      addExtrusion(
        Rf,
        [
          [0, 0],
          [D + 0.2, 0],
          [D + 0.4, 0.09],
          [D + 0.4, 0.16],
          [0, 0.16],
        ],
        -0.022,
        0.022,
        C.beam,
        new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, top - 0.02, 0),
      );
    }
    for (let j = 0; j < D / 0.3; j++) span(Rf, -w2 - 0.1, w2 + 0.1, top + 0.14, top + 0.17, 0.15 + j * 0.3, 0.19 + j * 0.3, C.beam);
  } else {
    for (const s of [-1, 1]) span(Rf, Math.min(s * w2, s * (w2 - 0.14)), Math.max(s * w2, s * (w2 - 0.14)), yb, top, 0, zc - 0.07, C.trim);
    span(Rf, -w2 + 0.14, w2 - 0.14, top - 0.04, top, 0.0, zc - 0.07, C.lining);
    const f = 0.3,
      X = w2 + 0.2,
      tone = [C.roof, C.roof2, C.roof3, C.trim],
      o = { t: 0.08, deckC: C.trim, soffitC: C.lining, seed: 2 };
    if (p.roofForm === 'flat') {
      span(Rf, -X, X, top, top + 0.16, 0, D + f, C.trim);
      span(Dk, -X + 0.03, X - 0.03, top + 0.16, top + 0.18, 0, D + f - 0.03, C.roof);
    }
    if (p.roofForm === 'shed') {
      const rise = (D + f) * 0.3;
      facet(
        Dk,
        Rf,
        Rf,
        [
          [-X, top + 0.09, D + f],
          [X, top + 0.09, D + f],
          [X, top + 0.09 + rise, 0],
          [-X, top + 0.09 + rise, 0],
        ],
        'standingSeam',
        tone,
        o,
      );
      for (const s of [-1, 1]) {
        const q = [
            [0, top],
            [zc + 0.05, top],
            [0, top + rise - 0.03],
          ],
          k = Rf.length,
          poly = s > 0 ? q.map(([z, y]) => [-z, y]).reverse() : q;
        prism(Rf, tidy(areaOf(poly) < 0 ? poly.slice().reverse() : poly), w2 - 0.1, w2 - 0.03, C.clad);
        moved(Rf, new THREE.Matrix4().makeRotationY((s * Math.PI) / 2), k);
      }
      sweepX(
        M,
        [
          [0, 0],
          [0.09, 0],
          [0.11, 0.09],
          [0.095, 0.09],
          [0.08, 0.015],
          [0, 0.015],
        ],
        -X,
        X,
        C.metal,
        top - 0.02,
        D + f,
      );
    }
    if (p.roofForm === 'gable') {
      const rise = X * 0.5,
        yr = top + 0.1 + rise,
        zf = D + f;
      facet(
        Dk,
        Rf,
        Rf,
        [
          [X, top + 0.1, zf],
          [X, top + 0.1, 0],
          [0, yr, 0],
          [0, yr, zf],
        ],
        'slate',
        tone,
        o,
      );
      facet(
        Dk,
        Rf,
        Rf,
        [
          [-X, top + 0.1, 0],
          [-X, top + 0.1, zf],
          [0, yr, zf],
          [0, yr, 0],
        ],
        'slate',
        tone,
        o,
      );
      addWire(Dk, [0, yr + 0.02, 0], [0, yr + 0.02, zf], C.roof2, 0.07, 8);
      const tri = [
        [-w2, top],
        [w2, top],
        [0, top + (rise * w2) / X - 0.02],
      ];
      core(Rf, [tri], [], zc - 0.05, zc + 0.03, C.clad);
      skin(Rf, p.columns === 'round' ? 'stucco' : 'shingle', 1, zc + 0.03, [tri], [], [C.clad, C.clad2, C.clad3, C.trim], 1, 3);
      span(Rf, -w2 - 0.03, w2 + 0.03, top - 0.02, top + 0.07, zc - 0.07, zc + 0.12, C.trim);
      for (const s of [-1, 1]) addBeam(Rf, [s * X, top + 0.02, zf + 0.012], [0, yr - 0.08, zf + 0.012], 0.17, 0.03, C.trim);
    }
  }
  const railBay = (a, b, z, side = false) => {
    const k = [Rl.length, G.length, Rf.length];
    if (p.rail === 'glazed') glaze(Rl, G, rectPoly(a, b, y0, yb), { c: C.trim, glass: C.glass, fw: 0.05, bars: 'cross' });
    else {
      span(Rl, a, b, y0 + 0.86, y0 + 0.91, -0.04, 0.04, C.floor);
      span(Rl, a, b, y0 + 0.8, y0 + 0.86, -0.022, 0.022, C.trim);
      span(Rl, a, b, y0 + 0.09, y0 + 0.14, -0.022, 0.022, C.trim);
      if (p.rail === 'cross') {
        const q = Math.max(1, Math.round((b - a) / 0.8));
        for (let i = 0; i < q; i++) {
          const x0 = a + ((b - a) * i) / q,
            x1 = a + ((b - a) * (i + 1)) / q;
          addBeam(Rl, [x0, y0 + 0.14, 0], [x1, y0 + 0.8, 0], 0.04, 0.03, C.trim);
          addBeam(Rl, [x0, y0 + 0.8, 0], [x1, y0 + 0.14, 0], 0.04, 0.03, C.trim);
        }
      } else {
        const q = Math.round((b - a) / spaced(0.115)),
          bar = stout(0.015);
        for (let i = 1; i < q; i++)
          span(Rl, a + ((b - a) * i) / q - bar, a + ((b - a) * i) / q + bar, y0 + 0.13, y0 + 0.81, -bar, bar, C.trim);
      }
    }
    const m = side ? new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(z, 0, 0) : place(0, 0, z);
    moved(Rl, m, k[0]);
    moved(G, m, k[1]);
  };
  if (p.rail !== 'none') {
    const e = p.columns === 'tapered' ? 0.21 : 0.06;
    for (let i = 0; i < n; i++) if (!entry.includes(i)) railBay(colX(i) + e, colX(i + 1) - e, zc);
    for (const s of [-1, 1]) railBay(0.02, zc - e, s * (w2 - 0.12), true);
  }
  {
    const ex = (colX(entry[0]) + colX(entry[0] + 1)) / 2,
      sw = Math.min(bw - 0.2, 1.8),
      k = Math.ceil(y0 / 0.18),
      r = y0 / k;
    for (let i = 0; i < k - 1; i++) {
      const t = y0 - r * (i + 1),
        z = D + 0.29 * i;
      span(St, ex - sw / 2, ex + sw / 2, t - 0.045, t, z, z + 0.31, C.floor);
      span(St, ex - sw / 2 + 0.03, ex + sw / 2 - 0.03, 0, t - 0.045, z, z + 0.27, C.trim);
    }
  }
  if (p.swing) {
    const piv = pivot('swing', [colX(0) + bw / 2, yb - 0.02, D * 0.48]),
      f = [],
      m = [],
      l = Math.min(1.5, bw - 0.3),
      d = -(p.height - 0.42);
    for (const s of [-1, 1]) {
      addRod(m, [(s * l) / 2, 0, 0], [(s * l) / 2, d + 0.55, 0], C.metal, 0.007);
      addRod(m, [(s * l) / 2, d + 0.55, 0], [(s * l) / 2, d, 0.24], C.metal, 0.007);
      addRod(m, [(s * l) / 2, d + 0.55, 0], [(s * l) / 2, d, -0.22], C.metal, 0.007);
      span(f, (s * l) / 2 - 0.03, (s * l) / 2 + 0.03, d + 0.25, d + 0.29, -0.24, 0.26, C.beam);
    }
    for (let i = 0; i < 6; i++) span(f, -l / 2, l / 2, d - 0.02, d + 0.005, -0.23 + i * 0.082, -0.16 + i * 0.082, C.beam);
    for (let i = 0; i < 5; i++)
      f.push({
        g: box(l, 0.075, 0.02)
          .rotateX(-0.2)
          .translate(0, d + 0.12 + i * 0.09, -0.25 - i * 0.018),
        c: C.beam,
      });
    for (const s of [-0.3, 0.3]) addBlob(f, 0.17, 2, s * l, d + 0.17, -0.12, C.fabric, 1, 0.95, 0.4);
    assemble(
      piv,
      [
        ['swing_seat', f, MAT],
        ['swing_chain', m, METAL],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
  }
  if (p.roofForm !== 'pergola') {
    const lx = 0,
      y = top - 0.36,
      z = D * 0.5;
    addRod(M, [lx, y + 0.18, z], [lx, top - 0.04, z], C.metal, 0.006);
    addCylinder(M, 0.02, 0.08, 0.05, 4, lx, y + 0.17, z, C.metal, 0, Math.PI / 4);
    addCylinder(M, 0.07, 0.07, 0.015, 4, lx, y - 0.04, z, C.metal, 0, Math.PI / 4);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      addWire(
        M,
        [lx + 0.07 * Math.cos(a), y - 0.04, z + 0.07 * Math.sin(a)],
        [lx + 0.075 * Math.cos(a), y + 0.15, z + 0.075 * Math.sin(a)],
        C.metal,
        0.005,
        5,
      );
    }
    addBlob(E, 0.045, 1, lx, y + 0.05, z, C.glow, 1, 1.4, 1);
  }
  assemble(
    root,
    [
      ['deck', De, MAT],
      ['columns', Co, MAT],
      ['turned', Sm, SMOOTH],
      ['rail', Rl, MAT],
      ['roof', Rf.concat(Dk), MAT],
      ['steps', St, MAT],
      ['metalwork', M, METAL],
      ['glass', G, GLASS],
      ['lantern', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: top, t: D };
  return root;
}
