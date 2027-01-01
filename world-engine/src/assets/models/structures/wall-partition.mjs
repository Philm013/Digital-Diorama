/*
 * Interior Partition: light dividers for homes and offices: steel-framed glazing, office fronts, shoji, slats,
 * bookcases, acoustic baffles, folding screens, boiserie, curtains and desk-height cubicles.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBlob, addExtrusion, addLathe, addWire, assemble, BASE, bindPart, clipTo, COLORWAYS, core, EMIT, GLASS, glaze,
  insetPoly, MAT, METAL, moved, NOW, openingPoly, place, prism, rectPoly, ring, rng, span, stout, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-partition',
  name: 'Interior Partition',
  category: 'Interior',
  summary:
    'Light dividers for homes and offices: steel-framed glazing, office fronts, shoji, slats, bookcases, acoustic baffles, folding screens, boiserie, curtains and desk-height cubicles.',
};
export const VARIANTS = {
  'crittall-screen': { label: 'Steel-framed screen', params: { colorway: 'industrial-loft' } },
  'office-front': { label: 'Glass office front', params: { style: 'officeGlass', width: 5, colorway: 'monochrome' } },
  'shoji-wall': { label: 'Shoji screens', params: { style: 'shoji', width: 3.6, height: 2.3, colorway: 'nordic-timber' } },
  'slat-divider': { label: 'Slat divider', params: { style: 'slats', width: 2.4, colorway: 'forest-cabin' } },
  'bookcase-wall': { label: 'Bookcase with hidden door', params: { style: 'bookcase', width: 3.6, colorway: 'cottage' } },
  'acoustic-felt': { label: 'Acoustic baffles', params: { style: 'acoustic', width: 3, colorway: 'coastal' } },
  'folding-screen': { label: 'Folding screen', params: { style: 'folding', width: 3, height: 1.9, colorway: 'heritage-brick' } },
  boiserie: { label: 'Boiserie panelling', params: { style: 'boiserie', width: 4, height: 3, colorway: 'limestone' } },
  'curtain-track': { label: 'Curtain track', params: { style: 'curtain', width: 3.2, height: 2.6, colorway: 'mediterranean' } },
  'cubicle-run': { label: 'Desk cubicle', params: { style: 'cubicle', width: 3.2, height: 1.4, colorway: 'coastal' } },
  'cubby-plywood': { label: 'Plywood cubby grid', params: { style: 'cubby', width: 2.8, height: 2.2, colorway: 'nordic-timber' } },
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
    default: 'crittall',
    options: ['crittall', 'officeGlass', 'shoji', 'slats', 'bookcase', 'acoustic', 'folding', 'boiserie', 'curtain', 'cubicle', 'cubby'],
    label: 'Style',
    affects: 'geometry',
    describe: 'Style.',
  },
  hasDoor: { type: 'toggle', default: true, label: 'Door', affects: 'geometry', describe: 'Adds a door on styles that support one.' },
  width: { type: 'range', default: 4, min: 1.2, max: 10, step: 0.2, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: { type: 'range', default: 2.6, min: 1, max: 4, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  thickness: {
    type: 'range',
    default: 0.1,
    min: 0.05,
    max: 0.4,
    step: 0.01,
    label: 'Thickness (m)',
    affects: 'geometry',
    describe: 'Thickness (m).',
  },
  seed: { type: 'range', default: 1, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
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
  reveal: {
    type: 'color',
    default: BASE.reveal,
    label: 'Reveal',
    affects: 'colors',
    describe: 'Reveal colour. Leave unset to follow the colorway.',
  },
  door: {
    type: 'color',
    default: BASE.door,
    label: 'Timber Door',
    affects: 'colors',
    describe: 'Timber Door colour. Leave unset to follow the colorway.',
  },
  fabric: {
    type: 'color',
    default: BASE.fabric,
    label: 'Fabric',
    affects: 'colors',
    describe: 'Fabric colour. Leave unset to follow the colorway.',
  },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
  glow: {
    type: 'color',
    default: BASE.glow,
    label: 'Light',
    affects: 'colors',
    describe: 'Light colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  doorL: { axis: 'y', range: [0, 90], mode: 'rotate', describe: 'Door swings inward' },
  slider: { axis: 'x', range: [0, -0.9], mode: 'slide', describe: 'Screens slide past each other' },
  fold: { axis: 'y', range: [0, 60], mode: 'rotate', describe: 'Screen leaves fold flat' },
  curtain: { axis: 'x', range: [0, 1], mode: 'slide', describe: 'Curtain gathers to one side' },
};
export const detach = ['doorL', 'slider', 'fold', 'curtain', 'frame', 'panels', 'glass', 'books'];
export const night = { shelf: { color: '#ffd9a0', intensity: 0.5, distance: 3, describe: 'Shelf strip lights.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    T = p.thickness,
    w2 = W / 2,
    F = [],
    P = [],
    G = [],
    M = [],
    Bk = [],
    E = [],
    R = rng(p.seed),
    st = p.style,
    dw = Math.min(0.95, W * 0.4),
    dh = Math.min(2.1, H - 0.1),
    g = { c: C.frame, glass: C.glass };
  const mount = (piv, f, q = [], m = []) => {
    assemble(
      piv,
      [
        ['leaf', f, MAT],
        ['leaf_glass', q, GLASS],
        ['leaf_metal', m, METAL],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
    return piv;
  };
  const lever = (m, x, s = -1) => {
    for (const z of [-0.055, 0.055]) {
      addWire(m, [x, 1, 0], [x, 1, z], C.metal, 0.009);
      addWire(m, [x, 1, z], [x + s * 0.12, 1, z], C.metal, 0.008);
    }
  };
  if (st === 'crittall' || st === 'officeGlass') {
    const cr = st === 'crittall',
      d0 = p.hasDoor ? w2 - dw - (cr ? 0.35 : 0.5) : w2,
      d1 = d0 + dw,
      fw = cr ? 0.028 : 0.035,
      bars = (x0, x1, y0, y1) => {
        const n = Math.max(1, Math.round((x1 - x0) / (cr ? 0.55 : 1.3)));
        for (let i = 0; i < n; i++)
          glaze(F, G, rectPoly(x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n, y0, y1), {
            ...g,
            fw: cr ? 0.018 : 0.008,
            depth: cr ? 0.05 : 0.03,
            bars: 'frameless',
          });
      };
    ring(F, rectPoly(-w2, w2, 0, H), rectPoly(-w2 + fw, w2 - fw, fw, H - fw), -T / 2, T / 2, C.frame);
    const rows = cr
        ? [
            [fw, 0.62],
            [0.62, 1.24],
            [1.24, 1.86],
            [1.86, H - fw],
          ]
        : [[fw, H - fw]],
      xs = p.hasDoor
        ? [
            [-w2 + fw, d0 - 0.03],
            [d1 + 0.03, w2 - fw],
          ]
        : [[-w2 + fw, w2 - fw]];
    for (const [a, b] of xs) if (b - a > 0.08) for (const [lo, hi] of rows) if (hi - lo > 0.05) bars(a, b, lo, hi);
    if (p.hasDoor) {
      for (const x of [d0 - 0.03, d1]) span(F, x, x + 0.03, 0, H, -T / 2, T / 2, C.frame);
      if (H - dh > 0.12) glaze(F, G, rectPoly(d0, d1, dh, H - fw), { ...g, fw: 0.02 });
      const f = [],
        q = [],
        m = [];
      for (const [lo, hi] of cr
        ? [
            [0.02, 0.62],
            [0.62, 1.24],
            [1.24, dh - 0.004],
          ]
        : [[0.02, dh - 0.004]])
        glaze(f, q, rectPoly(0.004, dw - 0.004, lo, hi), {
          ...g,
          fw: cr ? 0.03 : 0.045,
          depth: 0.04,
          bars: cr ? 'singleDivider' : 'frameless',
        });
      lever(m, dw - 0.07);
      mount(pivot('doorL', [d0, 0, 0]), f, q, m);
    }
    if (!cr) {
      span(P, -w2 + fw, p.hasDoor ? d0 - 0.03 : w2 - fw, 1.05, 1.3, -0.019, -0.016, C.lining3);
      span(P, -w2 + fw, p.hasDoor ? d0 - 0.03 : w2 - fw, 1.35, 1.4, -0.019, -0.016, C.lining3);
    }
  }
  if (st === 'shoji') {
    const n = Math.max(2, Math.round(W / 0.9)),
      pw = W / n;
    span(F, -w2, w2, 0, 0.04, -T / 2, T / 2, C.beam);
    span(F, -w2, w2, H, H + 0.12, -T / 2 - 0.02, T / 2 + 0.02, C.beam);
    for (const x of [-w2 - 0.1, w2]) span(F, x, x + 0.1, 0, H + 0.12, -T / 2 - 0.02, T / 2 + 0.02, C.beam);
    for (let i = 0; i < n; i++) {
      const mv = p.hasDoor && i % 2 === 1,
        z = i & 1 ? 0.022 : -0.022,
        a = -w2 + pw * i - 0.01,
        b = a + pw + 0.02,
        f = mv ? [] : F;
      ring(f, rectPoly(a, b, 0.045, H - 0.005), rectPoly(a + 0.035, b - 0.035, 0.1, H - 0.045), z - 0.016, z + 0.016, C.trim);
      span(f, a + 0.03, b - 0.03, 0.09, H - 0.04, z - 0.003, z + 0.003, C.lining3);
      span(f, a + 0.03, b - 0.03, 0.1, 0.45, z - 0.008, z + 0.008, C.door);
      const coarse = NOW.detail === 'low', nx = coarse ? 3 : 4, ny = coarse ? 4 : 7, t = stout(0.006);
      for (let k = 1; k < nx; k++)
        span(f, a + ((b - a) * k) / nx - t, a + ((b - a) * k) / nx + t, 0.45, H - 0.04, z - 0.01, z + 0.01, C.trim);
      for (let k = 0; k < ny; k++) {
        const y = 0.45 + ((H - 0.5) * k) / ny;
        span(f, a + 0.03, b - 0.03, y - t, y + t, z - 0.009, z + 0.009, C.trim);
      }
      if (mv) mount(pivot('slider', [0, 0, 0], { ...rig.slider, range: [0, -pw + 0.02] }, i), f);
    }
  }
  if (st === 'slats') {
    const n = Math.round(W / 0.1);
    span(F, -w2, w2, 0, 0.05, -T / 2, T / 2, C.trim);
    span(F, -w2, w2, H - 0.05, H, -T / 2, T / 2, C.trim);
    for (let i = 0; i < n; i++)
      span(
        P,
        -w2 + (W * (i + 0.5)) / n - 0.02,
        -w2 + (W * (i + 0.5)) / n + 0.02,
        0.05,
        H - 0.05,
        -T / 2 + 0.01,
        T / 2 - 0.01,
        [C.clad, C.clad2, C.clad3][i % 3],
      );
  }
  if (st === 'bookcase' || st === 'cubby') {
    const D = Math.max(T, 0.3),
      cub = st === 'cubby',
      n = Math.max(1, Math.round(W / (cub ? 0.42 : 0.9))),
      rows = Math.max(2, Math.round(H / (cub ? 0.42 : 0.36))),
      bw = W / n,
      rh = (H - 0.1) / rows,
      col = cub ? C.beam : C.trim,
      books = [C.fabric, C.door, C.clad, C.reveal, C.lining2, C.frame];
    const unit = (f, bk, x0, x1) => {
      span(f, x0, x1, 0, 0.1, -D / 2, D / 2 - 0.03, col);
      for (const x of [x0, x1 - 0.025]) span(f, x, x + 0.025, 0.1, H, -D / 2, D / 2, col);
      for (let j = 0; j <= rows; j++)
        span(
          f,
          x0 + 0.025,
          x1 - 0.025,
          0.1 + rh * j - (j === rows ? 0.025 : 0),
          0.1 + rh * j + (j === rows ? 0 : 0.025),
          -D / 2,
          D / 2 - 0.004,
          col,
        );
      if (!cub) span(f, x0 + 0.025, x1 - 0.025, 0.1, H, -D / 2, -D / 2 + 0.012, C.lining2);
      for (let j = 0; j < rows; j++) {
        const y = 0.1 + rh * j + 0.025,
          r = R();
        if (cub && r < 0.4) continue;
        if (r > 0.86) {
          addLathe(
            bk,
            [
              [0.03, 0],
              [0.07, 0.05],
              [0.075, 0.1],
              [0.04, 0.18],
              [0.05, 0.2],
            ],
            12,
            (x0 + x1) / 2,
            y,
            0,
            books[j % 4],
          );
          continue;
        }
        let x = x0 + 0.035;
        const end = x1 - 0.035 - R() * (x1 - x0) * 0.35;
        // only what shows of a book: its spine, its top, and close up its sides
        const near = NOW.detail === 'high', wide = near ? 1 : NOW.detail === 'medium' ? 1.7 : 4;
        while (x < end) {
          const bwd = (0.022 + R() * 0.03) * wide,
            bh = rh * (0.55 + R() * 0.28);
          if (x + bwd > x1 - 0.03) break;
          const q = rectPoly(x, x + bwd - 0.002, y, y + bh);
          q.sides = near ? [[q[1], q[2]], [q[2], q[3]], [q[3], q[0]]] : [[q[2], q[3]]];
          prism(bk, q, -0.09, 0.09 + R() * 0.02, books[Math.floor(R() * 6)], 1, { unit: q });
          x += bwd;
        }
      }
    };
    const di = p.hasDoor && !cub && n > 1 ? n - 1 : -1;
    for (let i = 0; i < n; i++) {
      const x0 = -w2 + bw * i;
      if (i === di) {
        const f = [],
          bk = [],
          m = [];
        unit(f, bk, 0.004, bw - 0.004);
        mount(pivot('doorL', [x0, 0, 0]), f.concat(bk), [], m);
      } else unit(F, Bk, x0, x0 + bw);
    }
    if (!cub) {
      addExtrusion(
        F,
        [
          [0, 0],
          [D / 2 + 0.02, 0],
          [D / 2 + 0.08, 0.07],
          [D / 2 + 0.08, 0.1],
          [0, 0.1],
        ],
        -w2 - 0.05,
        w2 + 0.05,
        C.trim,
        new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, H, 0),
      );
      span(F, -w2, w2, H, H + 0.1, -D / 2, 0.01, C.trim);
      span(E, -w2 + 0.05, w2 - 0.05, H - 0.04, H - 0.028, D / 2 - 0.03, D / 2 - 0.015, C.glow);
    }
  }
  if (st === 'acoustic') {
    const n = Math.max(3, Math.round(W / 0.16));
    span(F, -w2, w2, H - 0.04, H, -0.12, 0.12, C.frame);
    span(F, -w2, w2, 0, 0.04, -0.12, 0.12, C.frame);
    for (let i = 0; i < n; i++) {
      const x = -w2 + (W * (i + 0.5)) / n,
        N = 16,
        pr = [];
      for (let j = 0; j <= N; j++) pr.push([0.11 + 0.09 * Math.sin((j / N) * Math.PI * 3 + i * 0.5), 0.04 + ((H - 0.08) * j) / N]);
      addExtrusion(
        P,
        [[-0.08, 0.04], ...pr, [-0.08, H - 0.04]],
        -0.018,
        0.018,
        [C.clad, C.clad2, C.fabric, C.clad3][i % 4],
        new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, 0, 0),
      );
    }
  }
  if (st === 'folding') {
    const n = Math.max(2, Math.round(W / 0.55)),
      lw = W / n;
    let parent = root,
      base = -w2;
    for (let i = 0; i < n; i++) {
      const d = i & 1 ? 1 : -1,
        piv = pivot('fold', [i ? lw : base, 0, 0], { ...rig.fold, range: [0, i ? d * 100 : -50] }, i),
        f = [];
      piv.rotation.y = i ? d * THREE.MathUtils.degToRad(56) : -THREE.MathUtils.degToRad(28);
      const poly = openingPoly('segmentalArch', lw / 2, lw - 0.012, 0.08, H);
      ring(f, poly, insetPoly(poly, 0.045), -0.018, 0.018, C.door);
      const inn = insetPoly(poly, 0.045);
      for (const [lo, hi, c] of [
        [0, 0.62, C.fabric],
        [0.66, 1.24, C.lining],
        [1.28, 3, C.fabric],
      ]) {
        const q = clipTo(inn, rectPoly(-1, 9, lo, hi));
        if (q) prism(f, q, -0.006, 0.006, c);
      }
      for (const y of [0.62, 1.24]) span(f, 0.04, lw - 0.04, y, y + 0.04, -0.016, 0.016, C.door);
      for (const x of [0.03, lw - 0.03]) span(f, x - 0.02, x + 0.02, 0, 0.1, -0.016, 0.016, C.door);
      assemble(piv, [['fold_leaf', f, MAT]], p.mergeForProduction);
      parent.add(piv);
      parent = piv;
    }
  }
  if (st === 'boiserie') {
    const cz = T / 2,
      holes = p.hasDoor ? [rectPoly(-dw / 2 - 0.12, dw / 2 + 0.12, 0, dh + 0.04)] : [],
      o = [rectPoly(-w2, w2, 0, H)];
    core(F, o, holes, -cz, cz, C.lining);
    const n = Math.max(1, Math.round((w2 - (p.hasDoor ? dw / 2 + 0.2 : 0)) / 0.8)),
      mold = (a, b, lo, hi) => {
        for (const s of [1, -1]) {
          const q = rectPoly(a, b, lo, hi);
          ring(P, q, insetPoly(q, 0.022), s * cz, s * (cz + 0.022), C.lining3);
          const r = insetPoly(q, 0.05);
          ring(P, r, insetPoly(r, 0.012), s * cz, s * (cz + 0.012), C.lining3);
        }
      };
    const zones = p.hasDoor
      ? [
          [-w2, -dw / 2 - 0.16],
          [dw / 2 + 0.16, w2],
        ]
      : [[-w2, w2]];
    for (const [a, b] of zones) {
      const k = p.hasDoor ? n : Math.max(1, Math.round(W / 0.8)),
        w = (b - a) / k;
      for (let i = 0; i < k; i++) {
        mold(a + w * i + 0.07, a + w * (i + 1) - 0.07, 0.22, 0.86);
        mold(a + w * i + 0.07, a + w * (i + 1) - 0.07, 1.04, H - 0.24);
      }
      for (const s of [1, -1]) {
        span(P, a, b, 0, 0.14, s > 0 ? cz : -cz - 0.025, s > 0 ? cz + 0.025 : -cz, C.lining3);
        span(P, a, b, 0.92, 0.98, s > 0 ? cz : -cz - 0.035, s > 0 ? cz + 0.035 : -cz, C.lining3);
      }
    }
    for (const s of [1, -1])
      addExtrusion(
        P,
        [
          [0, 0],
          [0.03, 0],
          [0.05, 0.05],
          [0.11, 0.09],
          [0.11, 0.13],
          [0, 0.13],
        ],
        -w2,
        w2,
        C.lining3,
        new THREE.Matrix4().makeRotationY((-s * Math.PI) / 2).setPosition(0, H - 0.13, s * cz),
      );
    if (p.hasDoor) {
      const f = [],
        m = [];
      span(f, 0.004, dw - 0.004, 0.01, dh - 0.004, -0.02, 0.02, C.door);
      for (const [lo, hi] of [
        [0.18, 0.86],
        [1.04, dh - 0.16],
      ])
        for (const s of [1, -1]) {
          const q = rectPoly(0.13, dw - 0.13, lo, hi);
          ring(f, q, insetPoly(q, 0.03), s * 0.02, s * 0.036, C.door);
        }
      lever(m, dw - 0.07);
      mount(pivot('doorL', [-dw / 2, 0, 0]), f, [], m);
      const q = rectPoly(-dw / 2 - 0.12, dw / 2 + 0.12, 0, dh + 0.12);
      ring(
        F,
        q,
        insetPoly(q, 0.12, true).map(([x, y], i) => [x, y]),
        -cz - 0.03,
        cz + 0.03,
        C.trim,
        true,
      );
    }
  }
  if (st === 'curtain') {
    addWire(M, [-w2, H, 0], [w2, H, 0], C.metal, 0.016);
    for (const x of [-w2, w2]) addBlob(M, 0.04, 1, x, H, 0, C.metal);
    for (const s of [-1, 1]) {
      const N = Math.round(W * 22),
        v = [],
        x = t => (s < 0 ? -w2 + 0.03 + (w2 - 0.04) * t : w2 - 0.03 - (w2 - 0.04) * t),
        z = (t, y) => (0.045 + 0.02 * (1 - y)) * Math.sin(t * W * 14);
      const rows = 6;
      for (let i = 0; i < N; i++)
        for (let j = 0; j < rows; j++) {
          const t0 = i / N,
            t1 = (i + 1) / N,
            y0 = j / rows,
            y1 = (j + 1) / rows,
            q = (t, y) => [x(t), 0.02 + (H - 0.06) * y, z(t, y)];
          const A = q(t0, y0),
            B2 = q(t1, y0),
            C2 = q(t1, y1),
            D2 = q(t0, y1);
          v.push(...A, ...B2, ...C2, ...A, ...C2, ...D2, ...A, ...C2, ...B2, ...A, ...D2, ...C2);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
      const piv = pivot('curtain', [0, 0, 0], { ...rig.curtain, range: [0, s * (w2 - 0.45)] }, s > 0 ? 1 : 0);
      mount(piv, [{ g: geo, c: s < 0 ? C.fabric : C.fabric }]);
    }
  }
  if (st === 'cubicle') {
    const D = 1.7,
      n = Math.max(1, Math.round(W / 1.6)),
      pw = W / n,
      pan = (l, len, ry, x, z) => {
        const a = l.length;
        span(l, 0, len, 0.1, H - 0.03, -0.03, 0.03, C.fabric);
        span(l, 0, len, H - 0.03, H, -0.035, 0.035, C.metal);
        span(l, 0, len, 0.06, 0.1, -0.035, 0.035, C.metal);
        for (const q of [0.02, len - 0.02]) span(l, q - 0.02, q + 0.02, 0, H, -0.032, 0.032, C.metal);
        moved(l, place(x, 0, z, ry), a);
      };
    for (let i = 0; i < n; i++) {
      pan(P, pw, 0, -w2 + pw * i, 0);
      span(F, -w2 + pw * i + 0.05, -w2 + pw * (i + 1) - 0.05, 0.71, 0.74, 0.04, 0.78, C.beam);
      span(F, -w2 + pw * (i + 1) - 0.5, -w2 + pw * (i + 1) - 0.08, 0.02, 0.7, 0.1, 0.7, C.lining2);
      for (let k = 0; k < 3; k++)
        span(M, -w2 + pw * (i + 1) - 0.36, -w2 + pw * (i + 1) - 0.22, 0.14 + k * 0.23, 0.155 + k * 0.23, 0.7, 0.715, C.metal);
      span(F, -w2 + pw * i + pw / 2 - 0.3, -w2 + pw * i + pw / 2 + 0.3, 0.84, 1.2, 0.22, 0.25, C.frame);
      span(F, -w2 + pw * i + pw / 2 - 0.04, -w2 + pw * i + pw / 2 + 0.04, 0.74, 0.86, 0.2, 0.24, C.frame);
    }
    for (let i = 0; i <= n; i++) pan(P, D - 0.3, -Math.PI / 2, -w2 + pw * i, 0);
  }
  assemble(
    root,
    [
      ['frame', F, MAT],
      ['panels', P, MAT],
      ['books', Bk, MAT],
      ['glass', G, GLASS],
      ['metalwork', M, METAL],
      ['lights', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: T };
  return root;
}
