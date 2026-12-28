/*
 * Bathroom Suite: tub, basin, toilet and shower with smooth ceramic forms, tiled backdrop and moving parts. Pick a
 * full suite or a single fixture. The back sits at Z zero.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBlob, addCylinder, addTube, addWire, assemble, BASE, bindPart, box, COLORWAYS, EMIT, GLASS, insetPoly, MAT, METAL,
  openingPoly, prism, rectPoly, ring, skin, SMOOTH, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'bathroom-suite',
  name: 'Bathroom Suite',
  category: 'Interior',
  summary:
    'Tub, basin, toilet and shower with smooth ceramic forms, tiled backdrop and moving parts. Pick a full suite or a single fixture. The back sits at Z zero.',
};
export const VARIANTS = {
  'classic-suite': { label: 'Classic suite', params: { colorway: 'coastal' } },
  'modern-suite': { label: 'Modern suite', params: { tub: 'oval', basin: 'vessel', tile: 'hexTile', colorway: 'monochrome' } },
  'wet-room': { label: 'Shower room', params: { fixtures: 'showerRoom', tile: 'subwayTile', colorway: 'heritage-brick' } },
  clawfoot: { label: 'Clawfoot tub', params: { fixtures: 'tub', tileWall: false, colorway: 'cottage' } },
  vanity: { label: 'Vanity', params: { fixtures: 'basin', basin: 'vanity', colorway: 'nordic-timber' } },
  pedestal: { label: 'Pedestal basin', params: { fixtures: 'basin', basin: 'pedestal', tileWall: false } },
  'shower-pod': { label: 'Walk-in shower', params: { fixtures: 'shower', tile: 'squareTile', colorway: 'mediterranean' } },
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
  fixtures: {
    type: 'choice',
    default: 'suite',
    options: ['suite', 'showerRoom', 'tub', 'basin', 'toilet', 'shower'],
    label: 'Fixtures',
    affects: 'geometry',
    describe: 'Fixtures.',
  },
  tub: {
    type: 'choice',
    default: 'clawfoot',
    options: ['clawfoot', 'oval', 'panelled'],
    label: 'Tub',
    affects: 'geometry',
    describe: 'Tub.',
  },
  basin: {
    type: 'choice',
    default: 'pedestal',
    options: ['pedestal', 'vanity', 'vessel'],
    label: 'Basin',
    affects: 'geometry',
    describe: 'Basin.',
  },
  tile: {
    type: 'choice',
    default: 'squareTile',
    options: ['squareTile', 'subwayTile', 'hexTile'],
    label: 'Tile',
    affects: 'geometry',
    describe: 'Tile.',
  },
  tileWall: { type: 'toggle', default: true, label: 'Tiled Backdrop', affects: 'geometry', describe: 'Tiled Backdrop.' },
  wallHeight: {
    type: 'range',
    default: 1.4,
    min: 0.6,
    max: 2.6,
    step: 0.1,
    label: 'Tile Height (m)',
    affects: 'geometry',
    describe: 'Tile Height (m).',
  },
  mirror: { type: 'toggle', default: true, label: 'Mirror', affects: 'geometry', describe: 'Mirror.' },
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
  floor: {
    type: 'color',
    default: BASE.floor,
    label: 'Floor',
    affects: 'colors',
    describe: 'Floor colour. Leave unset to follow the colorway.',
  },
  painted: {
    type: 'color',
    default: BASE.painted,
    label: 'Painted Door',
    affects: 'colors',
    describe: 'Painted Door colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
  },
  fabric: {
    type: 'color',
    default: BASE.fabric,
    label: 'Fabric',
    affects: 'colors',
    describe: 'Fabric colour. Leave unset to follow the colorway.',
  },
  glow: {
    type: 'color',
    default: BASE.glow,
    label: 'Light',
    affects: 'colors',
    describe: 'Light colour. Leave unset to follow the colorway.',
  },
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  showerDoor: { axis: 'y', range: [0, 85], mode: 'rotate', describe: 'Shower door' },
  lid: { axis: 'x', range: [0, -100], mode: 'rotate', describe: 'Toilet lid lifts' },
};
export const detach = ['showerDoor', 'lid', 'ceramic', 'tile', 'brassware', 'glass'];
export const night = { mirror: { color: '#ffe2b8', intensity: 0.6, distance: 2.5, describe: 'Mirror lights.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const Ce = [],
    T = [],
    M = [],
    G = [],
    F = [],
    E = [],
    white = C.lining3;
  // Superellipse loft: rows of [y, half width, half depth, z offset] with one exponent. Smooth shared vertices.
  const loft = (rows, e, x, z, c, seg = 36) => {
    const ps = [],
      id = [];
    rows.forEach(([y, a, b, dz = 0]) => {
      for (let i = 0; i <= seg; i++) {
        const t = (i / seg) * Math.PI * 2,
          cs = Math.cos(t),
          sn = Math.sin(t);
        ps.push(x + a * Math.sign(cs) * Math.abs(cs) ** (2 / e), y, z + dz + b * Math.sign(sn) * Math.abs(sn) ** (2 / e));
      }
    });
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < seg; i++) {
        const a = j * (seg + 1) + i,
          b = a + seg + 1;
        id.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
    g.setIndex(id);
    g.computeVertexNormals();
    Ce.push({ g, c });
  };
  const tap = (x, y, z, h = 0.14, r = 0.12) => {
    addTube(
      M,
      [
        [x, y, z],
        [x, y + h, z],
        [x, y + h + 0.03, z + r * 0.5],
        [x, y + h - 0.01, z + r],
      ],
      0.011,
      C.metal,
      18,
      8,
    );
    for (const s of [-1, 1]) {
      addWire(M, [x + s * 0.07, y, z], [x + s * 0.07, y + 0.05, z], C.metal, 0.009);
      addWire(M, [x + s * 0.05, y + 0.055, z], [x + s * 0.09, y + 0.055, z], C.metal, 0.008);
    }
  };
  const tub = x => {
    const w = 0.85,
      d = 0.37,
      z = 0.45;
    if (p.tub === 'panelled') {
      span(F, x - w, x + w, 0, 0.52, z - d - 0.04, z + d + 0.02, C.painted);
      for (let i = 0; i < 3; i++) {
        const q = rectPoly(x - w + 0.05 + (i * (2 * w - 0.05)) / 3, x - w + ((i + 1) * (2 * w - 0.05)) / 3, 0.08, 0.45),
          k = F.length;
        ring(F, q, insetPoly(q, 0.03), z + d + 0.02, z + d + 0.035, C.painted);
        void k;
      }
      loft(
        [
          [0.1, 0.55, 0.2],
          [0.14, 0.64, 0.26],
          [0.5, 0.78, 0.33],
          [0.56, 0.8, 0.345],
          [0.57, 0.84, 0.375],
          [0.56, 0.87, 0.4],
          [0.52, 0.87, 0.4],
        ].reverse(),
        3.4,
        x,
        z - 0.01,
        white,
        48,
      );
      loft(
        [
          [0.1, 0.01, 0.01],
          [0.1, 0.55, 0.2],
        ].reverse(),
        3,
        x,
        z - 0.01,
        white,
      );
    } else {
      const claw = p.tub === 'clawfoot',
        y = claw ? 0.16 : 0.02,
        ex = 2.6;
      loft(
        [
          [y, 0.01, 0.01],
          [y, w * 0.6, d * 0.55],
          [y + 0.05, w * 0.74, d * 0.74],
          [y + 0.22, w * 0.88, d * 0.92],
          [y + 0.44, w, d],
          [y + 0.47, w * 1.05, d * 1.1],
          [y + 0.49, w * 1.05, d * 1.1],
          [y + 0.5, w * 1.0, d * 1.02],
          [y + 0.48, w * 0.95, d * 0.92],
          [y + 0.25, w * 0.84, d * 0.8],
          [y + 0.09, w * 0.66, d * 0.58],
          [y + 0.07, 0.01, 0.01],
        ],
        ex,
        x,
        z,
        white,
        48,
      );
      if (claw)
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            addTube(
              M,
              [
                [x + a * w * 0.68, 0.26, z + b * d * 0.72],
                [x + a * w * 0.76, 0.17, z + b * d * 0.86],
                [x + a * w * 0.7, 0.07, z + b * d * 0.78],
                [x + a * w * 0.74, 0.02, z + b * d * 0.86],
              ],
              0.024,
              C.metal,
              14,
              8,
            );
            addBlob(M, 0.034, 1, x + a * w * 0.74, 0.03, z + b * d * 0.88, C.metal);
          }
    }
    const fx = x + w * 0.0;
    addWire(M, [fx - 0.08, 0, 0.07], [fx - 0.08, 0.82, 0.07], C.metal, 0.012);
    addWire(M, [fx + 0.08, 0, 0.07], [fx + 0.08, 0.82, 0.07], C.metal, 0.012);
    addWire(M, [fx - 0.1, 0.8, 0.07], [fx + 0.1, 0.8, 0.07], C.metal, 0.018);
    addTube(
      M,
      [
        [fx, 0.8, 0.07],
        [fx, 0.88, 0.1],
        [fx, 0.86, 0.2],
        [fx, 0.78, 0.23],
      ],
      0.013,
      C.metal,
      16,
      8,
    );
  };
  const basin = x => {
    if (p.basin === 'pedestal') {
      loft(
        [
          [0, 0.01, 0.01],
          [0, 0.15, 0.13],
          [0.05, 0.13, 0.11],
          [0.2, 0.085, 0.08],
          [0.6, 0.08, 0.075],
          [0.72, 0.13, 0.11],
        ],
        2.6,
        x,
        0.24,
        white,
      );
      loft(
        [
          [0.68, 0.12, 0.1],
          [0.74, 0.22, 0.17],
          [0.82, 0.29, 0.215],
          [0.85, 0.3, 0.225],
          [0.86, 0.29, 0.215],
          [0.85, 0.235, 0.15, 0.03],
          [0.78, 0.18, 0.11, 0.03],
          [0.74, 0.01, 0.01, 0.03],
        ],
        3,
        x,
        0.24,
        white,
      );
      tap(x, 0.86, 0.075);
    } else {
      const w = 0.55,
        h = 0.78;
      span(F, x - w, x + w, 0.14, h, 0, 0.48, p.basin === 'vanity' ? C.trim : C.painted);
      for (const s of [-1, 1]) {
        const q = rectPoly(s < 0 ? x - w + 0.02 : x + 0.01, s < 0 ? x - 0.01 : x + w - 0.02, 0.17, h - 0.03);
        prism(F, q, 0.48, 0.5, C.floor);
        const i = insetPoly(q, 0.05);
        ring(F, q, i, 0.499, 0.508, C.floor);
        addBlob(M, 0.014, 2, x + s * 0.06, 0.55, 0.525, C.metal);
        for (const z of [0.05, 0.43]) addWire(M, [x + s * (w - 0.05), 0, z], [x + s * (w - 0.05), 0.14, z], C.metal, 0.014);
      }
      span(F, x - w - 0.02, x + w + 0.02, h, h + 0.035, 0, 0.52, C.stone);
      loft(
        [
          [h + 0.035, 0.01, 0.01],
          [h + 0.035, 0.13, 0.11],
          [h + 0.09, 0.2, 0.155],
          [h + 0.155, 0.225, 0.175],
          [h + 0.16, 0.215, 0.165],
          [h + 0.09, 0.17, 0.125],
          [h + 0.055, 0.01, 0.01],
        ],
        2.3,
        x,
        0.28,
        white,
      );
      tap(x, h + 0.035, 0.06, 0.24, 0.13);
    }
    if (p.mirror) {
      const o = openingPoly(p.basin === 'pedestal' ? 'roundArch' : 'rect', x, p.basin === 'pedestal' ? 0.5 : 0.95, 1.15, 1.95);
      ring(F, insetPoly(o, -0.035), o, 0.03, 0.06, C.trim);
      prism(M, o, 0.03, 0.04, C.glass);
      for (const s of [-1, 1]) {
        const lx = x + s * (p.basin === 'pedestal' ? 0.38 : 0.6);
        addWire(M, [lx, 1.55, 0.02], [lx, 1.55, 0.09], C.metal, 0.012);
        addCylinder(E, 0.035, 0.045, 0.14, 14, lx, 1.62, 0.09, C.glow);
      }
    }
  };
  const wc = x => {
    loft(
      [
        [0, 0.01, 0.01],
        [0, 0.13, 0.22],
        [0.06, 0.115, 0.2],
        [0.2, 0.11, 0.19],
        [0.32, 0.17, 0.24, 0.03],
        [0.39, 0.185, 0.26, 0.04],
        [0.4, 0.18, 0.255, 0.04],
        [0.4, 0.13, 0.19, 0.06],
        [0.3, 0.1, 0.13, 0.06],
        [0.24, 0.01, 0.01, 0.06],
      ],
      2.4,
      x,
      0.42,
      white,
    );
    loft(
      [
        [0.38, 0.01, 0.01],
        [0.38, 0.19, 0.075],
        [0.42, 0.205, 0.085],
        [0.76, 0.215, 0.09],
        [0.77, 0.225, 0.1],
        [0.8, 0.225, 0.1],
        [0.81, 0.2, 0.08],
        [0.81, 0.01, 0.01],
      ],
      6,
      x,
      0.11,
      white,
    );
    addWire(M, [x - 0.23, 0.7, 0.14], [x - 0.23, 0.7, 0.22], C.metal, 0.009);
    const piv = pivot('lid', [x, 0.41, 0.23]),
      l = Ce.length;
    loft(
      [
        [0, 0.01, 0.01],
        [0, 0.185, 0.245],
        [0.022, 0.185, 0.245],
        [0.03, 0.16, 0.22],
        [0.03, 0.01, 0.01],
      ],
      2.4,
      0,
      0.24,
      C.lining,
    );
    const own = Ce.splice(l);
    assemble(piv, [['seat_lid', own, SMOOTH]], p.mergeForProduction);
    root.add(piv);
  };
  const shower = x => {
    const w = 0.95,
      d = 0.9,
      h = 2.05;
    span(F, x - w / 2, x + w / 2, 0, 0.07, 0, d, white);
    span(M, x - 0.07, x + 0.07, 0.07, 0.074, d / 2 - 0.07, d / 2 + 0.07, C.metal);
    for (const [a, b, z0, z1] of [[x - w / 2, x - w / 2 + 0.02, 0, d]]) {
      G.push({ g: box(0.008, h - 0.07, d - 0.02, (a + b) / 2, 0.07 + (h - 0.07) / 2, (z0 + z1) / 2), c: C.glass });
    }
    for (const s of [-1, 1]) {
      const px = x + s * (w / 2 - 0.01);
      span(M, px - 0.012, px + 0.012, 0.07, h + 0.02, d - 0.024, d, C.metal);
      span(M, px - 0.01, px + 0.01, h, h + 0.02, 0, d, C.metal);
    }
    G.push({ g: box(0.008, h - 0.07, d - 0.02, x + w / 2 - 0.01, 0.07 + (h - 0.07) / 2, d / 2), c: C.glass });
    span(M, x - w / 2, x + w / 2, h, h + 0.02, d - 0.022, d, C.metal);
    const piv = pivot('showerDoor', [x - w / 2 + 0.02, 0, d - 0.012], { ...rig.showerDoor, range: [0, -85] }),
      g = [{ g: box(w - 0.05, h - 0.1, 0.008, (w - 0.05) / 2, 0.08 + (h - 0.1) / 2, 0), c: C.glass }],
      m = [];
    addWire(m, [w - 0.12, 0.95, 0.045], [w - 0.12, 1.2, 0.045], C.metal, 0.009);
    for (const y of [0.97, 1.18]) addWire(m, [w - 0.12, y, 0], [w - 0.12, y, 0.045], C.metal, 0.006);
    for (const y of [0.35, 1.75]) span(m, -0.01, 0.06, y - 0.03, y + 0.03, -0.014, 0.014, C.metal);
    assemble(
      piv,
      [
        ['shower_glass', g, GLASS],
        ['shower_handle', m, METAL],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
    addTube(
      M,
      [
        [x, 1.0, 0.04],
        [x, 1.95, 0.04],
        [x, 2.08, 0.1],
        [x, 2.08, 0.32],
      ],
      0.011,
      C.metal,
      24,
      8,
    );
    addCylinder(M, 0.12, 0.12, 0.015, 24, x, 2.05, 0.34, C.metal);
    addCylinder(M, 0.04, 0.04, 0.03, 18, x, 1.1, 0.05, C.metal, Math.PI / 2);
    addWire(M, [x, 1.1, 0.06], [x + 0.06, 1.13, 0.075], C.metal, 0.007);
    if (p.tileWall) {
      const k = T.length;
      skin(T, p.tile, 1, 0.0, [rectPoly(x - w / 2, x + w / 2, p.wallHeight, 2.4)], [], [C.clad, C.clad2, C.clad3, C.trim], 1, 5);
      void k;
    }
  };
  const f = p.fixtures,
    W = { suite: 3.9, showerRoom: 3, tub: 2, basin: 1.5, toilet: 0.9, shower: 1.1 }[f];
  if (f === 'suite') {
    tub(-0.95);
    basin(0.6);
    wc(1.5);
  }
  if (f === 'showerRoom') {
    shower(-0.95);
    basin(0.2);
    wc(1.1);
  }
  if (f === 'tub') tub(0);
  if (f === 'basin') basin(0);
  if (f === 'toilet') wc(0);
  if (f === 'shower') shower(0);
  if (p.tileWall) {
    const o = [rectPoly(-W / 2, W / 2, 0, p.wallHeight)];
    span(T, -W / 2, W / 2, 0, p.wallHeight, -0.05, 0, C.mortar);
    skin(T, p.tile, 1, 0, o, [], [C.clad, C.clad2, C.clad3, C.trim], 1, 2);
    if (f !== 'shower') span(T, -W / 2, W / 2, p.wallHeight, p.wallHeight + 0.04, -0.05, 0.03, C.trim);
    if (f === 'showerRoom' || f === 'shower')
      span(T, f === 'shower' ? -W / 2 : -1.45, f === 'shower' ? W / 2 : -0.45, p.wallHeight, 2.4, -0.05, 0, C.mortar);
  }
  if (f === 'suite') {
    const x = 0.6;
    addWire(M, [x + 0.4, 0.95, 0.03], [x + 0.4, 0.95, 0.1], C.metal, 0.008);
    M.push({ g: new THREE.TorusGeometry(0.08, 0.007, 6, 24).translate(x + 0.4, 0.87, 0.1), c: C.metal });
    span(F, x + 0.34, x + 0.46, 0.5, 0.8, 0.09, 0.115, C.fabric);
  }
  assemble(
    root,
    [
      ['ceramic', Ce, SMOOTH],
      ['tile', T, MAT],
      ['furniture', F, MAT],
      ['brassware', M, METAL],
      ['glass', G, GLASS],
      ['lights', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: 2.1, t: 0.9 };
  return root;
}
