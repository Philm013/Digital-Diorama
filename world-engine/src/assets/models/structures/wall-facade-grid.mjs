/*
 * Facade System: multi-storey commercial facades with floor slabs behind: stick and unitised curtain wall, spandrel
 * ribbons, precast grids, fins, brise-soleil, diagrid and double skin.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addCylinder, addWire, assemble, BASE, bindPart, boundsOf, box, COLORWAYS, core, EMIT, GLASS, glaze,
  insetPoly, MAT, METAL, openingPoly, prism, rectPoly, ring, skin, span, sweepX, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-facade-grid',
  name: 'Facade System',
  category: 'Walls',
  summary:
    'Multi-storey commercial facades with floor slabs behind: stick and unitised curtain wall, spandrel ribbons, precast grids, fins, brise-soleil, diagrid and double skin.',
};
export const VARIANTS = {
  'stick-curtain': { label: 'Stick curtain wall', params: { colorway: 'monochrome' } },
  'unitised-glass': { label: 'Unitised glass', params: { system: 'unitised', colorway: 'coastal', floors: 4 } },
  'spandrel-ribbon': { label: 'Ribbon and spandrel', params: { system: 'spandrel', colorway: 'limestone', floors: 4, width: 9, bays: 6 } },
  'precast-grid': { label: 'Precast concrete grid', params: { system: 'precast', colorway: 'nordic-timber', floors: 4, bays: 5 } },
  'vertical-fins': { label: 'Vertical fins', params: { system: 'fins', colorway: 'desert-adobe', bays: 6 } },
  'brise-soleil': { label: 'Brise-soleil blades', params: { system: 'briseSoleil', colorway: 'mediterranean' } },
  'diagrid-tower': { label: 'Diagrid', params: { system: 'diagrid', colorway: 'coastal', floors: 4, width: 9, bays: 6 } },
  'double-skin': { label: 'Double skin', params: { system: 'doubleSkin', colorway: 'monochrome', floors: 3 } },
  'timber-mass': { label: 'Mass timber frame', params: { system: 'timberGrid', colorway: 'nordic-timber', bays: 4, floors: 3 } },
  'brick-punched': {
    label: 'Brick punched windows',
    params: { system: 'punched', colorway: 'heritage-brick', floors: 4, bays: 5, width: 9 },
  },
  'deep-arch-grid': { label: 'Arched precast grid', params: { system: 'archGrid', colorway: 'limestone', floors: 3, bays: 4 } },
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
    default: 'stick',
    options: [
      'stick',
      'unitised',
      'spandrel',
      'precast',
      'fins',
      'briseSoleil',
      'diagrid',
      'doubleSkin',
      'timberGrid',
      'punched',
      'archGrid',
    ],
    label: 'System',
    affects: 'geometry',
    describe: 'System.',
  },
  width: { type: 'range', default: 7.5, min: 2, max: 24, step: 0.5, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  floors: { type: 'range', default: 3, min: 1, max: 12, step: 1, label: 'Floors', affects: 'geometry', describe: 'Floors.' },
  floorHeight: {
    type: 'range',
    default: 3.4,
    min: 2.6,
    max: 5,
    step: 0.1,
    label: 'Floor Height (m)',
    affects: 'geometry',
    describe: 'Floor Height (m).',
  },
  bays: { type: 'range', default: 5, min: 1, max: 20, step: 1, label: 'Bays', affects: 'geometry', describe: 'Bays.' },
  depth: {
    type: 'range',
    default: 0.35,
    min: 0.1,
    max: 1.2,
    step: 0.05,
    label: 'Projection (m)',
    affects: 'geometry',
    describe: 'Depth of fins, blades or the outer skin.',
  },
  slabs: {
    type: 'toggle',
    default: true,
    label: 'Floor Slabs',
    affects: 'geometry',
    describe: 'Slab edges and ceilings behind the glass.',
  },
  vents: {
    type: 'toggle',
    default: true,
    label: 'Opening Vents',
    affects: 'geometry',
    describe: 'One top-hung vent per floor on glazed systems.',
  },
  parapet: { type: 'toggle', default: true, label: 'Parapet', affects: 'geometry', describe: 'Parapet.' },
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
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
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
  vent: { axis: 'x', range: [0, -22], mode: 'rotate', describe: 'Top-hung vents push outward' },
  fins: { axis: 'y', range: [0, 65], mode: 'rotate', describe: 'Vertical fins turn with the sun' },
  blades: { axis: 'x', range: [0, 50], mode: 'rotate', describe: 'Horizontal blades tilt' },
};
export const detach = ['vent', 'fins', 'blades', 'structure', 'facade', 'frames', 'glass', 'slabs'];
export const night = { offices: { color: '#ffe2b8', intensity: 1, distance: 9, describe: 'Ceiling strips on each floor.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    FH = p.floorHeight,
    n = p.floors,
    m = p.bays,
    bw = W / m,
    H = FH * n,
    s = p.system,
    D = p.depth,
    F = [],
    G = [],
    A = [],
    S = [],
    M = [],
    E = [],
    g = { c: C.frame, glass: C.glass, bars: 'frameless' };
  const cell = (i, j) => rectPoly(-W / 2 + bw * i, -W / 2 + bw * (i + 1), FH * j, FH * (j + 1));
  let v = 0;
  const vent = (a, b, lo, hi, z = 0) => {
    const piv = pivot('vent', [0, hi, z], rig.vent, v++),
      f = [],
      q = [];
    glaze(f, q, rectPoly(a + 0.004, b - 0.004, lo - hi + 0.004, -0.004), { ...g, fw: 0.045, depth: 0.06 });
    assemble(
      piv,
      [
        ['vent_frame', f, MAT],
        ['vent_glass', q, GLASS],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
  };
  const glazed = (fw, depth, ratios, z = 0) => {
    for (let j = 0; j < n; j++)
      for (let i = 0; i < m; i++) {
        const [a, b, lo, hi] = boundsOf(cell(i, j));
        let y = lo;
        ratios.forEach(([r, kind], k) => {
          const y1 = lo + (hi - lo) * ratios.slice(0, k + 1).reduce((t, q) => t + q[0], 0),
            q = rectPoly(a, b, y, y1);
          if (kind === 'panel') {
            ring(F, q, insetPoly(q, fw), z - depth / 2, z + depth / 2, C.frame);
            prism(A, insetPoly(q, fw), z - 0.03, z + 0.02, C.clad);
          } else if (kind === 'vent' && p.vents && i === (j * 2 + 1) % m) {
            ring(F, q, insetPoly(q, fw), z - depth / 2, z + depth / 2, C.frame);
            vent(a + fw, b - fw, y + fw, y1 - fw, z + 0.02);
          } else glaze(F, G, q, { ...g, fw, depth, z });
          y = y1;
        });
      }
  };
  if (s === 'stick') {
    glazed(0.03, 0.14, [
      [0.24, 'panel'],
      [0.52, 'glass'],
      [0.24, 'vent'],
    ]);
    for (let i = 0; i <= m; i++) {
      const x = THREE.MathUtils.clamp(-W / 2 + bw * i, -W / 2 + 0.03, W / 2 - 0.03);
      span(M, x - 0.022, x + 0.022, 0, H, 0.07, 0.07 + D * 0.4, C.metal);
    }
  }
  if (s === 'unitised') {
    glazed(0.02, 0.1, [
      [0.78, 'glass'],
      [0.22, 'vent'],
    ]);
    for (let j = 1; j < n; j++) span(M, -W / 2, W / 2, FH * j - 0.02, FH * j + 0.02, 0.05, 0.075, C.metal);
  }
  if (s === 'spandrel') {
    for (let j = 0; j < n; j++) {
      const y = FH * j;
      for (let i = 0; i < m; i++) {
        const [a, b] = boundsOf(cell(i, j));
        span(A, a + 0.006, b - 0.006, y, y + FH * 0.36, -0.02, 0.16, i & 1 ? C.clad : C.clad3);
      }
      span(A, -W / 2, W / 2, y + FH * 0.36, y + FH * 0.36 + 0.05, -0.08, 0.2, C.trim);
      for (let i = 0; i < m; i++) {
        const [a, b] = boundsOf(cell(i, j));
        p.vents && i % 3 === 1
          ? vent(a, b, y + FH * 0.36 + 0.05, y + FH)
          : glaze(F, G, rectPoly(a, b, y + FH * 0.36 + 0.05, y + FH), { ...g, fw: 0.035, depth: 0.09 });
      }
    }
  }
  const punched = (shape, fx, fy0, fy1, dz, style, col) => {
    const holes = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < m; i++) {
        const [a, b, lo] = boundsOf(cell(i, j));
        holes.push(openingPoly(shape, (a + b) / 2, bw * fx, lo + FH * fy0, lo + FH * fy1));
      }
    const o = [rectPoly(-W / 2, W / 2, 0, H)];
    if (style) {
      core(A, o, holes, -0.12, dz - 0.03, C.lining);
      skin(
        A,
        style,
        1,
        dz - 0.03,
        o,
        holes.map(h => insetPoly(h, -0.02)),
        [C.clad, C.clad2, C.clad3, C.trim],
        1.2,
        3,
      );
    } else core(A, o, holes, -0.12, dz, col);
    holes.forEach((h, i) => {
      ring(F, insetPoly(h, -0.021), insetPoly(h, 0.02), -0.06, style ? dz + 0.01 : 0.02, style ? C.trim : C.frame);
      const q = insetPoly(h, 0.02),
        [a, b, lo, hi] = boundsOf(q);
      if (p.vents && shape === 'rect' && i % 4 === 1) {
        const mid = lo + (hi - lo) * 0.7;
        glaze(F, G, rectPoly(a, b, lo, mid), { ...g, fw: 0.045 });
        vent(a, b, mid, hi);
      } else glaze(F, G, q, { ...g, fw: 0.045, bars: shape === 'rect' ? 'frameless' : 'cross' });
      if (style) span(F, a - 0.08, b + 0.08, lo - 0.1, lo - 0.02, dz - 0.05, dz + 0.07, C.trim);
    });
    return holes;
  };
  if (s === 'punched') punched('rect', 0.55, 0.26, 0.84, 0.16, 'brickFlemish');
  if (s === 'precast') {
    punched('rect', 0.8, 0.1, 0.9, D, null, C.clad);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < m; i++) {
        const [a, b, lo] = boundsOf(cell(i, j));
        sweepX(
          A,
          [
            [0.02, 0],
            [D - 0.02, 0],
            [0.02, 0.22],
          ],
          a + bw * 0.1,
          b - bw * 0.1,
          C.clad3,
          lo + FH * 0.1,
        );
      }
  }
  if (s === 'archGrid') punched('roundArch', 0.8, 0.06, 0.92, D, null, C.clad);
  if (s === 'timberGrid') {
    for (let j = 0; j < n; j++)
      for (let i = 0; i < m; i++) {
        const [a, b, lo, hi] = boundsOf(cell(i, j));
        p.vents && (i + j) % 3 === 0
          ? (glaze(F, G, rectPoly(a + 0.12, b - 0.12, lo + 0.14, hi - 0.95), { ...g, fw: 0.05 }),
            vent(a + 0.12, b - 0.12, hi - 0.95, hi - 0.14))
          : glaze(F, G, rectPoly(a + 0.12, b - 0.12, lo + 0.14, hi - 0.14), { ...g, fw: 0.05, bars: 'transom' });
      }
    for (let i = 0; i <= m; i++) {
      const x = -W / 2 + bw * i;
      span(A, Math.max(-W / 2, x - 0.12), Math.min(W / 2, x + 0.12), 0, H, -0.12, D * 0.7, C.trim);
    }
    for (let j = 0; j <= n; j++)
      span(A, -W / 2, W / 2, Math.max(0, FH * j - 0.14), Math.min(H, FH * j + 0.14), -0.12, D * 0.7 - 0.03, C.clad);
  }
  if (s === 'fins') {
    glazed(0.03, 0.1, [
      [0.2, 'panel'],
      [0.8, 'glass'],
    ]);
    const k = m * 3;
    for (let i = 0; i < k; i++)
      for (let j = 0; j < n; j++) {
        const piv = pivot('fins', [-W / 2 + (W * (i + 0.5)) / k, FH * j, 0.12 + D / 2], rig.fins, i * n + j),
          l = [];
        l.push({
          g: new THREE.CylinderGeometry(0.5, 0.5, FH - 0.1, 12).scale(0.05, 1, D).translate(0, FH / 2, 0),
          c: (i + j) % 3 ? C.clad : C.clad3,
        });
        assemble(piv, [['fin', l, MAT]], p.mergeForProduction);
        root.add(piv);
      }
    for (let j = 0; j <= n; j++) span(M, -W / 2, W / 2, FH * j - 0.03, FH * j + 0.03, 0.05, 0.14 + D, C.metal);
  }
  if (s === 'briseSoleil') {
    glazed(0.03, 0.1, [
      [0.2, 'panel'],
      [0.8, 'glass'],
    ]);
    for (let j = 0; j < n; j++)
      for (let k = 0; k < 6; k++) {
        const piv = pivot('blades', [0, FH * j + FH * 0.28 + k * FH * 0.125, 0.14 + D / 2], rig.blades, j * 6 + k),
          l = [{ g: new THREE.CylinderGeometry(0.5, 0.5, W, 10).rotateZ(Math.PI / 2).scale(1, 0.035, D * 0.8), c: C.clad }];
        assemble(piv, [['blade', l, MAT]], p.mergeForProduction);
        root.add(piv);
      }
    for (let i = 0; i <= m; i += 1) {
      const x = THREE.MathUtils.clamp(-W / 2 + bw * i, -W / 2 + 0.02, W / 2 - 0.02);
      span(M, x - 0.015, x + 0.015, 0, H, 0.1 + D / 2, 0.16 + D / 2, C.metal);
      for (let j = 0; j <= n; j++)
        span(M, x - 0.015, x + 0.015, Math.max(0, FH * j - 0.03), Math.min(H, FH * j + 0.03), 0.04, 0.16 + D / 2, C.metal);
    }
  }
  if (s === 'diagrid') {
    glazed(0.025, 0.08, [[1, 'glass']]);
    const k = Math.max(1, Math.round(W / (FH * 1.15))),
      dw = W / k,
      z = 0.2;
    const seg = (a, b) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      addBeam(A, [a[0], a[1], z], [b[0], b[1], z], 0.2, 0.2, C.trim);
      void len;
    };
    for (let j = 0; j < n; j++)
      for (let i = 0; i < k; i++) {
        const x = -W / 2 + dw * i,
          y = FH * j;
        if (j & 1) {
          seg([x, y], [x + dw / 2, y + FH]);
          seg([x + dw, y], [x + dw / 2, y + FH]);
        } else {
          seg([x + dw / 2, y], [x, y + FH]);
          seg([x + dw / 2, y], [x + dw, y + FH]);
        }
      }
    for (let j = 0; j <= n; j++) {
      span(A, -W / 2, W / 2, FH * j - 0.07, FH * j + 0.07, 0.1, 0.27, C.trim);
      for (let i = 0; i <= k * 2; i++)
        if ((i + j) % 2 === 1 || i === -1) {
          const x = -W / 2 + (dw / 2) * i;
          A.push({ g: new THREE.CylinderGeometry(0.2, 0.2, 0.26, 6).rotateX(Math.PI / 2).translate(x, FH * j, z), c: C.trim });
        }
    }
  }
  if (s === 'doubleSkin') {
    glazed(0.03, 0.1, [
      [0.2, 'panel'],
      [0.8, 'glass'],
    ]);
    const z = 0.1 + Math.max(0.45, D);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < m; i++) {
        const [a, b, lo, hi] = boundsOf(cell(i, j));
        G.push({ g: box(bw - 0.02, FH - 0.26, 0.016, (a + b) / 2, (lo + hi) / 2, z), c: C.glass });
        for (const x of [a + 0.12, b - 0.12])
          for (const y of [lo + 0.22, hi - 0.22]) addCylinder(M, 0.03, 0.03, 0.05, 10, x, y, z, C.metal, Math.PI / 2);
      }
      span(M, -W / 2, W / 2, FH * j + 0.04, FH * j + 0.07, 0.06, z - 0.03, C.metal);
    }
    for (let i = 0; i <= m; i++) {
      const x = THREE.MathUtils.clamp(-W / 2 + bw * i, -W / 2 + 0.03, W / 2 - 0.03);
      addWire(M, [x, 0, z - 0.06], [x, H, z - 0.06], C.metal, 0.02);
    }
  }
  if (p.slabs)
    for (let j = 0; j <= n; j++) {
      const y = FH * j;
      span(S, -W / 2, W / 2, Math.max(0, y - 0.3), Math.max(0.02, y - (j === n ? 0 : 0)), -1.6, -0.13, C.stone);
      if (j) {
        span(S, -W / 2, W / 2, y - 0.36, y - 0.3, -1.6, -0.2, C.lining);
        for (let i = 0; i < m; i += 2) span(E, -W / 2 + bw * (i + 0.3), -W / 2 + bw * (i + 0.7), y - 0.372, y - 0.36, -1.1, -0.95, C.glow);
      }
    }
  if (p.parapet) {
    const z = s === 'punched' ? 0.16 : ['precast', 'archGrid'].includes(s) ? D : s === 'timberGrid' ? D * 0.7 : 0.08;
    span(A, -W / 2, W / 2, H, H + 0.55, -0.16, z, s === 'timberGrid' ? C.trim : C.clad);
    span(A, -W / 2 - 0.02, W / 2 + 0.02, H + 0.55, H + 0.61, -0.22, z + 0.05, C.trim);
  }
  assemble(
    root,
    [
      ['facade', A, MAT],
      ['frames', F, MAT],
      ['slabs', S, MAT],
      ['glass', G, GLASS],
      ['structure', M, METAL],
      ['lights', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: 0.26 };
  return root;
}
