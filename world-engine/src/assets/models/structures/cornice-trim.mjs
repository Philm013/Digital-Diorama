/*
 * Cornice & Trim: runs of profile to finish a wall: crown, dentil, modillion and brick corbel cornices, parapets,
 * string courses, skirting, coping, and gutter with downpipe. Sits against a wall face at Z zero.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addCylinder, addExtrusion, addLathe, addTube, assemble, BASE, bindPart, box, COLORWAYS, core, covered, insetPoly,
  MAT, METAL, NOW, rectPoly, ring, shade, SMOOTH, span, sweepX, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'cornice-trim',
  name: 'Cornice & Trim',
  category: 'Structure',
  summary:
    'Runs of profile to finish a wall: crown, dentil, modillion and brick corbel cornices, parapets, string courses, skirting, coping, and gutter with downpipe. Sits against a wall face at Z zero.',
};
export const VARIANTS = {
  modillion: { label: 'Modillion cornice', params: { colorway: 'limestone' } },
  dentil: { label: 'Dentil cornice', params: { profile: 'dentil', colorway: 'heritage-brick' } },
  'brick-corbel': { label: 'Brick corbel table', params: { profile: 'corbel', colorway: 'heritage-brick' } },
  'balustrade-parapet': { label: 'Balustrade parapet', params: { profile: 'parapet', colorway: 'limestone' } },
  'bracketed-italianate': { label: 'Paired brackets', params: { profile: 'bracketed', colorway: 'cottage' } },
  'string-course': { label: 'String course', params: { profile: 'string', colorway: 'limestone' } },
  'gutter-downpipe': { label: 'Gutter and downpipe', params: { profile: 'gutter', drop: 3, colorway: 'monochrome' } },
  'crown-interior': { label: 'Interior crown', params: { profile: 'crown', colorway: 'heritage-brick' } },
  skirting: { label: 'Skirting and dado', params: { profile: 'skirting', colorway: 'coastal' } },
  'metal-coping': { label: 'Metal coping', params: { profile: 'coping', colorway: 'monochrome' } },
  battlement: { label: 'Battlement', params: { profile: 'battlement', colorway: 'limestone' } },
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
  profile: {
    type: 'choice',
    default: 'modillion',
    options: ['modillion', 'dentil', 'corbel', 'parapet', 'bracketed', 'string', 'gutter', 'crown', 'skirting', 'coping', 'capstones', 'battlement'],
    label: 'Profile',
    affects: 'geometry',
    describe: 'The moulding, the parapet or the crenellation.',
  },
  length: { type: 'range', default: 3, min: 0.5, max: 30, step: 0.25, label: 'Length (m)', affects: 'geometry', describe: 'Length (m).' },
  scale: {
    type: 'range',
    default: 1,
    min: 0.5,
    max: 2,
    step: 0.05,
    label: 'Profile Size',
    affects: 'geometry',
    describe: 'Scales the section. Repeats stay evenly spaced.',
  },
  drop: {
    type: 'range',
    default: 2.6,
    min: 0.5,
    max: 12,
    step: 0.1,
    label: 'Downpipe Drop (m)',
    affects: 'geometry',
    describe: 'Gutter profile only.',
  },
  mitre: {
    type: 'choice',
    default: 'none',
    options: ['none', 'left', 'right', 'both'],
    label: 'Return Ends',
    affects: 'geometry',
    describe: 'Turns the profile back to the wall at open ends.',
  },
  corner: {
    type: 'choice',
    default: 'none',
    options: ['none', 'left', 'right', 'both'],
    label: 'Corner Ends',
    affects: 'geometry',
    describe: 'Cuts an end to fit another length that goes on round an outer corner.',
  },
  bend: {
    type: 'range',
    default: 90,
    min: 10,
    max: 100,
    step: 1,
    label: 'Corner Angle (°)',
    affects: 'geometry',
    describe: 'How far the corner turns: 90 on a square building, 45 on one with eight sides.',
  },
  trim: {
    type: 'color',
    default: BASE.trim,
    label: 'Trim',
    affects: 'colors',
    describe: 'Trim colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
  },
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
  },
  metal: {
    type: 'color',
    default: BASE.metal,
    label: 'Metal',
    affects: 'colors',
    describe: 'Metal colour. Leave unset to follow the colorway.',
  },
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
  roof: {
    type: 'color',
    default: BASE.roof,
    label: 'Roof',
    affects: 'colors',
    describe: 'Roof colour. Leave unset to follow the colorway.',
  },
};
export const rig = {};
export const detach = ['profile', 'ornament', 'metal'];
export const night = {};
/** the settings that do something now */
export function getRelevantParams({ corner, profile } = {}) { return Object.keys(params).filter((k) => (k !== 'bend' || (corner && corner !== 'none')) && (k !== 'drop' || profile === 'gutter')); }
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const L = p.length,
    k = p.scale,
    l2 = L / 2,
    A = [],
    O2 = [],
    M = [],
    Sm = [],
    f = p.profile,
    S = q => q.map(([a, b]) => [a * k, b * k]),
    bend = Math.tan((p.bend * Math.PI) / 360),
    turns = (s) => p.corner === 'both' || p.corner === (s < 0 ? 'left' : 'right'),
    run = (q, c, y = 0, list = A) => {
      const pr = S(q);
      sweepX(list, pr, -l2, l2, c, y * k, 0);
      // at a corner every point of the profile goes on as far as it stands out from the wall
      const at = list.at(-1).g.attributes.position;
      for (let i = 0; i < at.count; i++) { const x = at.getX(i), s = Math.sign(x); if (turns(s)) at.setX(i, x + s * at.getZ(i) * bend); }
      for (const [n, s] of [
        ['left', -1],
        ['right', 1],
      ])
        if (p.mitre === n || p.mitre === 'both') {
          const d = Math.max(...pr.map(e => e[0]));
          addExtrusion(
            list,
            pr.map(([a, b]) => [s * a, b]),
            -0.25,
            d,
            c,
            new THREE.Matrix4().setPosition(s * l2, y * k, 0),
          );
        }
    };
  const rep = (step, fn) => {
    const n = Math.max(1, Math.round(L / (step * k)));
    for (let i = 0; i < n; i++) fn(-l2 + (L * (i + 0.5)) / n, L / n, i);
  };
  const crown = [
    [0, 0],
    [0.04, 0],
    [0.05, 0.05],
    [0.09, 0.08],
    [0.14, 0.15],
    [0.2, 0.19],
    [0.21, 0.24],
    [0, 0.24],
  ];
  if (f === 'modillion') {
    run(
      [
        [0, 0],
        [0.05, 0],
        [0.05, 0.12],
        [0.08, 0.16],
        [0.08, 0.2],
        [0, 0.2],
      ],
      C.stone,
    );
    run(
      [
        [0, 0.2],
        [0.09, 0.2],
        [0.09, 0.34],
        [0, 0.34],
      ],
      C.stone2,
    );
    run(
      [
        [0, 0.34],
        [0.42, 0.34],
        [0.42, 0.42],
        [0.45, 0.44],
        [0.5, 0.52],
        [0.52, 0.58],
        [0.52, 0.61],
        [0, 0.63],
      ],
      C.stone,
    );
    rep(0.42, x => {
      addExtrusion(
        O2,
        S([
          [0.09, 0.22],
          [0.16, 0.22],
          [0.2, 0.25],
          [0.3, 0.24],
          [0.37, 0.28],
          [0.37, 0.34],
          [0.09, 0.34],
        ]),
        -0.07 * k,
        0.07 * k,
        C.trim,
        new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, 0, 0),
      );
    });
  }
  if (f === 'dentil') {
    run(
      [
        [0, 0],
        [0.06, 0],
        [0.06, 0.1],
        [0, 0.1],
      ],
      C.trim,
    );
    run(
      [
        [0, 0.1],
        [0.05, 0.1],
        [0.05, 0.22],
        [0, 0.22],
      ],
      C.lining,
    );
    rep(0.1, (x, w) => span(O2, x - w * 0.3, x + w * 0.3, 0.115 * k, 0.215 * k, 0.05 * k, 0.12 * k, C.trim));
    run(
      crown.map(([a, b]) => [a + (a ? 0.09 : 0), b + 0.22]),
      C.trim,
    );
  }
  if (f === 'corbel') {
    const st = [0, 1, 2, 3], step = { medium: 0.36, low: 0.72, far: 99 }[NOW.detail] ?? 0.24; // (bricks further off run together)
    for (const j of st) {
      const y = j * 0.085,
        d = 0.05 + j * 0.045;
      if (j % 2)
        rep(step, (x, w, i) => {
          for (const s of [-1, 1])
            span(
              O2,
              x + (s < 0 ? -w / 2 : 0) + 0.004,
              x + (s < 0 ? 0 : w / 2) - 0.004,
              y * k,
              (y + 0.079) * k,
              0,
              d * k,
              [C.clad, C.clad2, C.clad3][(i + j) % 3],
            );
        });
      else
        rep(step, (x, w, i) => {
          span(O2, x - w * 0.28, x + w * 0.28, y * k, (y + 0.079) * k, 0, d * k, [C.clad, C.clad3][i % 2]);
        });
      run(
        [
          [0, y],
          [d - 0.045, y],
          [d - 0.045, y + 0.085],
          [0, y + 0.085],
        ],
        C.mortar,
      );
      if (turns(1) && p.bend > 80) span(O2, l2 + 0.004, l2 + d * k, y * k, (y + 0.079) * k, 0, d * k, [C.clad, C.clad2, C.clad3][j % 3]);
    }
    rep(0.12, (x, w, i) => {
      O2.push({
        g: box(0.09 * k, 0.085 * k, 0.09 * k)
          .rotateY(Math.PI / 4)
          .translate(x, 0.385 * k, 0.17 * k),
        c: i & 1 ? C.clad : C.clad2,
      });
    });
    if (turns(1) && p.bend > 80) span(O2, l2 + 0.004, l2 + 0.215 * k, 0.343 * k, 0.427 * k, 0, 0.215 * k, C.clad);
    run(
      [
        [0, 0.34],
        [0.16, 0.34],
        [0.16, 0.43],
        [0, 0.43],
      ],
      C.mortar,
    );
    run(
      [
        [0, 0.43],
        [0.27, 0.43],
        [0.3, 0.5],
        [0, 0.54],
      ],
      C.stone,
    );
  }
  if (f === 'parapet') {
    run(
      [
        [-0.28, 0],
        [0.12, 0],
        [0.16, 0.05],
        [0.16, 0.1],
        [0.05, 0.14],
        [0.05, 0.22],
        [-0.22, 0.22],
        [-0.28, 0.1],
      ],
      C.stone,
    );
    run(
      [
        [-0.23, 0.78],
        [0.06, 0.78],
        [0.1, 0.82],
        [0.1, 0.9],
        [-0.27, 0.9],
        [-0.27, 0.82],
      ],
      C.stone,
    );
    const n = Math.max(1, Math.round(L / (1.8 * k)));
    for (let i = 0; i <= n; i++) {
      const x = THREE.MathUtils.clamp(-l2 + (L * i) / n, -l2 + 0.17 * k, l2 - 0.17 * k);
      span(O2, x - 0.17 * k, x + 0.17 * k, 0.22 * k, 0.94 * k, -0.25 * k, 0.08 * k, C.stone);
      span(O2, x - 0.21 * k, x + 0.21 * k, 0.94 * k, 1.0 * k, -0.29 * k, 0.12 * k, C.trim);
      addLathe(
        Sm,
        S([
          [0.08, 1.0],
          [0.05, 1.04],
          [0.12, 1.14],
          [0.13, 1.22],
          [0.09, 1.34],
          [0.045, 1.38],
          [0.03, 1.46],
          [0, 1.5],
        ]),
        16,
        x,
        0,
        -0.085 * k,
        C.trim,
      );
    }
    rep(0.2, x => {
      const near = Array.from({ length: n + 1 }, (_, i) => -l2 + (L * i) / n).some(
        q => Math.abs(THREE.MathUtils.clamp(q, -l2 + 0.17 * k, l2 - 0.17 * k) - x) < 0.24 * k,
      );
      if (!near)
        addLathe(
          Sm,
          S([
            [0.055, 0.22],
            [0.055, 0.27],
            [0.034, 0.31],
            [0.07, 0.44],
            [0.062, 0.52],
            [0.03, 0.66],
            [0.05, 0.74],
            [0.055, 0.78],
          ].filter((_, i) => NOW.detail !== 'low' || i % 2 || !i)),
          9,
          x,
          0,
          -0.085 * k,
          C.stone,
        );
    });
  }
  if (f === 'bracketed') {
    run(
      [
        [0, 0],
        [0.04, 0],
        [0.04, 0.5],
        [0, 0.5],
      ],
      C.lining,
    );
    run(
      [
        [0, 0],
        [0.07, 0],
        [0.07, 0.06],
        [0, 0.06],
      ],
      C.trim,
    );
    run(
      [
        [0, 0.5],
        [0.5, 0.5],
        [0.5, 0.56],
        [0.56, 0.62],
        [0.58, 0.68],
        [0, 0.7],
      ],
      C.trim,
    );
    rep(1.1, (x, w) => {
      for (const s of [-1, 1])
        addExtrusion(
          O2,
          S([
            [0.04, 0.02],
            [0.09, 0.0],
            [0.13, 0.05],
            [0.11, 0.14],
            [0.13, 0.24],
            [0.22, 0.32],
            [0.36, 0.36],
            [0.42, 0.42],
            [0.42, 0.5],
            [0.04, 0.5],
          ]),
          -0.05 * k,
          0.05 * k,
          C.trim,
          new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x + s * 0.11 * k, 0, 0),
        );
      const c = x + w / 2;
      if (c < l2 - 0.1) {
        const q = rectPoly(c - w * 0.27, c + w * 0.27, 0.16 * k, 0.42 * k);
        ring(O2, q, insetPoly(q, 0.03 * k), 0.04 * k, 0.065 * k, C.trim);
      }
    });
  }
  if (f === 'string')
    run(
      [
        [0, 0],
        [0.05, 0],
        [0.08, 0.05],
        [0.12, 0.07],
        [0.12, 0.13],
        [0, 0.18],
      ],
      C.stone,
    );
  if (f === 'crown') {
    run(
      [
        [0, -0.02],
        [0.02, -0.02],
        [0.03, 0.04],
        [0.05, 0.05],
        [0.07, 0.1],
        [0.14, 0.18],
        [0.16, 0.18],
        [0.17, 0.22],
        [0, 0.22],
      ],
      C.lining,
    );
    run(
      [
        [0, -0.4],
        [0.015, -0.4],
        [0.025, -0.38],
        [0.015, -0.35],
        [0, -0.35],
      ],
      C.lining,
    );
  }
  if (f === 'skirting') {
    run(
      [
        [0, 0],
        [0.025, 0],
        [0.025, 0.12],
        [0.018, 0.15],
        [0.008, 0.17],
        [0, 0.17],
      ],
      C.lining,
    );
    run(
      [
        [0, 0],
        [0.04, 0],
        [0.036, 0.02],
        [0, 0.02],
      ],
      C.trim,
    );
    run(
      [
        [0, 0.92],
        [0.015, 0.92],
        [0.02, 0.95],
        [0.04, 0.97],
        [0.04, 0.99],
        [0, 1.0],
      ],
      C.lining,
    );
    rep(0.75, (x, w) => {
      const q = rectPoly(x - w * 0.42, x + w * 0.42, 0.26 * k, 0.83 * k);
      ring(O2, q, insetPoly(q, 0.025), 0, 0.016, C.lining);
    });
  }
  if (f === 'battlement') {
    // a wall top with merlons, each under a sloped cap; its outer face is flush with the wall below
    const th = 0.32, h = 0.5 * k, m = 0.62 * k, wall = covered('ashlar', C.stone), n = Math.max(2, Math.round((L + 0.42) / 1.05)), gap = (L - n * 0.6) / (n - 1), cap = (x0, x1, y) => sweepX(A, [[-th - 0.05, y], [0.05, y], [0.05, y + 0.05], [-th / 2, y + 0.13], [-th - 0.05, y + 0.05]], x0, x1, C.quoin);
    core(A, [rectPoly(-l2, l2, 0, h)], [], -th, 0, wall);
    for (let i = 0; i < n; i++) { const x = -l2 + i * (0.6 + gap); core(A, [rectPoly(x, x + 0.6, h, h + m)], [], -th, 0, wall); cap(x - 0.03, x + 0.63, h + m); if (i) span(A, x - gap, x, h, h + 0.05, -th - 0.02, 0.02, C.quoin); }
    run([[0, -0.16], [0.09, -0.06], [0.09, 0], [0, 0.04]], C.quoin);
  }
  if (f === 'coping') {
    run(
      [
        [-0.34, 0],
        [-0.33, 0],
        [-0.33, 0.08],
        [0.045, 0.13],
        [0.045, 0],
        [0.055, 0],
        [0.055, 0.14],
        [-0.34, 0.09],
      ],
      C.metal,
      0,
      M,
    );
    run(
      [
        [-0.3, -0.45],
        [0, -0.45],
        [0, 0.11],
        [-0.3, 0.07],
      ],
      C.clad,
    );
    rep(1.2, (x, w) => span(M, x - w / 2 - 0.012, x - w / 2 + 0.012, 0.0, 0.0 + 0.145 * k, 0.05 * k, 0.062 * k, C.metal));
  }
  if (f === 'capstones') {
    // stones that shed the rain off both sides of a free-standing wall, whose middle is at z = 0
    rep(0.78, (x, w, i) => sweepX(O2, S([[-0.25, 0], [-0.25, 0.07], [0, 0.15], [0.25, 0.07], [0.25, 0]]), x - w / 2 + 0.004, x + w / 2 - 0.004, shade(C.quoin, 0.94 + (i % 3) * 0.05), 0, 0));
  }
  if (f === 'gutter') {
    const n = 9,
      pr = [[0, 0.13]];
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (Math.PI * i) / n;
      pr.push([0.075 + 0.07 * Math.cos(a), 0.1 + 0.07 * Math.sin(a)]);
    }
    for (let i = n; i >= 0; i--) {
      const a = Math.PI + (Math.PI * i) / n;
      pr.push([0.075 + 0.06 * Math.cos(a), 0.1 + 0.06 * Math.sin(a)]);
    }
    run(pr.slice(1), C.metal, 0, M);
    rep(0.8, x => {
      addTube(
        M,
        S([
          [0, 0.14],
          [0.005, 0.05],
          [0.075, 0.018],
          [0.145, 0.05],
          [0.15, 0.105],
        ]).map(([z, y]) => [x, y, z]),
        0.007 * k,
        C.metal,
        14,
        5,
      );
    });
    const x = l2 - 0.18,
      r = 0.038 * k;
    addTube(
      M,
      [
        [x, 0.05 * k, 0.075 * k],
        [x, -0.08 * k, 0.075 * k],
        [x, -0.18 * k, 0.05 * k],
        [x, -0.3 * k, 0.05 * k],
        [x, -p.drop + 0.12, 0.05 * k],
        [x, -p.drop + 0.05, 0.08 * k],
        [x, -p.drop, 0.16 * k],
      ],
      r,
      C.metal,
      60,
      12,
    );
    for (let y = -0.5; y > -p.drop + 0.2; y -= 1.1) addCylinder(M, r * 1.25, r * 1.25, 0.05, 14, x, y, 0.05 * k, C.metal);
    run(
      [
        [0, -0.02],
        [0.022, -0.02],
        [0.022, 0.2],
        [0, 0.2],
      ],
      C.trim,
    );
  }
  assemble(
    root,
    [
      ['profile', A, MAT],
      ['ornament', O2, MAT],
      ['turned', Sm, SMOOTH],
      ['metal', M, METAL],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: L, h: 0.6 * k, t: 0.5 * k };
  return root;
}
