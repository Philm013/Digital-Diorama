/*
 * Railing: straight or raked guard rails in ten patterns, from stone balustrade and turned spindles to cable, glass
 * and Chippendale. Set Rake to follow a stair.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addLathe, addTube, addWire, assemble, BASE, bindPart, COLORWAYS, GLASS, MAT, METAL, NOW, prism,
  SMOOTH, spaced, span, stout, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'railing-run',
  name: 'Railing',
  category: 'Circulation',
  summary:
    'Straight or raked guard rails in ten patterns, from stone balustrade and turned spindles to cable, glass and Chippendale. Set Rake to follow a stair.',
};
export const VARIANTS = {
  'turned-spindles': { label: 'Turned spindles', params: { colorway: 'heritage-brick' } },
  'stone-balustrade': { label: 'Stone balustrade', params: { style: 'stone', height: 0.95, colorway: 'limestone' } },
  'cable-rail': { label: 'Cable', params: { style: 'cable', colorway: 'monochrome' } },
  'glass-frameless': { label: 'Frameless glass', params: { style: 'glass', colorway: 'coastal' } },
  'iron-scroll': { label: 'Iron scroll', params: { style: 'scroll', colorway: 'monochrome' } },
  chippendale: { label: 'Chippendale', params: { style: 'chippendale', colorway: 'coastal' } },
  'craftsman-square': { label: 'Square baluster', params: { style: 'square', colorway: 'cottage' } },
  'mesh-panel': { label: 'Mesh panel', params: { style: 'mesh', colorway: 'industrial-loft' } },
  crossbuck: { label: 'Farmhouse crossbuck', params: { style: 'cross', colorway: 'coastal' } },
  'horizontal-boards': { label: 'Horizontal boards', params: { style: 'boards', colorway: 'forest-cabin' } },
  'gated-landing': { label: 'Gated landing', params: { style: 'square', gate: true, colorway: 'nordic-timber' } },
  'raked-spindles': { label: 'Raked spindles', params: { rake: 34, colorway: 'heritage-brick' } },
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
    default: 'spindles',
    options: ['spindles', 'square', 'stone', 'cable', 'glass', 'scroll', 'chippendale', 'mesh', 'cross', 'boards'],
    label: 'Style',
    affects: 'geometry',
    describe: 'Style.',
  },
  length: {
    type: 'range',
    default: 3,
    min: 0.5,
    max: 20,
    step: 0.1,
    label: 'Length (m)',
    affects: 'geometry',
    describe: 'Measured along the floor.',
  },
  height: { type: 'range', default: 1, min: 0.6, max: 1.4, step: 0.05, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  bay: {
    type: 'range',
    default: 1.5,
    min: 0.6,
    max: 3,
    step: 0.1,
    label: 'Post Spacing (m)',
    affects: 'geometry',
    describe: 'Post Spacing (m).',
  },
  rake: {
    type: 'range',
    default: 0,
    min: -45,
    max: 45,
    step: 1,
    label: 'Rake (deg)',
    affects: 'geometry',
    describe: 'Rises left to right.',
  },
  gate: { type: 'toggle', default: false, label: 'Gate', affects: 'geometry', describe: 'Gate.' },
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
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
  },
};
export const rig = { gate: { axis: 'y', range: [0, 90], mode: 'rotate', describe: 'Safety gate opens' } };
export const detach = ['gate', 'posts', 'infill', 'glass'];
export const night = {};
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const L = p.length,
    H = p.height,
    st = p.style,
    P = [],
    F = [],
    M = [],
    G = [],
    Sm = [],
    n = Math.max(1, Math.round(L / p.bay)),
    w = L / n,
    tan = Math.tan(THREE.MathUtils.degToRad(p.rake)),
    metal = ['cable', 'glass', 'scroll', 'mesh'].includes(st),
    coarse = NOW.detail === 'low',
    y = x => x * tan;
  const quad = (l, x0, x1, a, b, z0, z1, c) =>
    prism(
      l,
      [
        [x0, y(x0) + a],
        [x1, y(x1) + a],
        [x1, y(x1) + b],
        [x0, y(x0) + b],
      ],
      z0,
      z1,
      c,
    );
  function bay(F, M, G, Sm, x0, x1) {
    const d = x1 - x0;
    if (st === 'spindles' || st === 'square' || st === 'stone') {
      const big = st === 'stone',
        c = big ? C.stone : C.trim,
        lo = big ? 0.12 : 0.1,
        hi = H - (big ? 0.14 : 0.06),
        plain = st === 'square' || NOW.detail === 'far',
        k = Math.max(1, Math.round(d / (big ? spaced(0.24) : plain ? spaced(0.115) : 0.115))),
        s = hi - lo;
      quad(F, x0, x1, big ? 0 : 0.05, lo, big ? -0.13 : -0.03, big ? 0.13 : 0.03, c);
      quad(F, x0, x1, hi, H, big ? -0.14 : -0.035, big ? 0.14 : 0.035, big ? C.stone : C.floor);
      for (let i = 0; i < k; i++) {
        const x = x0 + (d * (i + 0.5)) / k;
        if (plain) {
          const r = stout(big ? 0.06 : 0.016);
          quad(F, x - r, x + r, lo - 0.02, hi + 0.02, -r, r, c);
          continue;
        }
        const e = Math.abs(tan) * 0.03;
        addLathe(
          Sm,
          (big
            ? [
                [0.062, 0],
                [0.062, 0.07],
                [0.036, 0.11],
                [0.078, 0.3],
                [0.07, 0.42],
                [0.033, 0.68],
                [0.045, 0.74],
                [0.036, 0.8],
                [0.06, 0.93],
                [0.06, 1],
              ]
            : [
                [0.016, -0.02],
                [0.016, 0.12],
                [0.024, 0.15],
                [0.012, 0.21],
                [0.022, 0.42],
                [0.014, 0.72],
                [0.023, 0.77],
                [0.014, 0.82],
                [0.014, 1.02],
              ]
          ).map(([r, q]) => [r, q * s + (q > 0.95 ? e : q < 0.05 ? -e : 0)]),
          big ? 14 : 8,
          x,
          y(x) + lo,
          0,
          c,
        );
      }
    }
    if (st === 'cable') {
      for (let i = 1; i < 9; i++) addWire(M, [x0, y(x0) + (H * i) / 9.4, 0], [x1, y(x1) + (H * i) / 9.4, 0], C.metal, 0.004, 5);
      quad(F, x0, x1, H - 0.03, H, -0.035, 0.035, C.floor);
    }
    if (st === 'glass') {
      const v = [],
        g = 0.012;
      for (const z of [0.006, -0.006]) {
        const q = [
          [x0 + g, 0.04],
          [x1 - g, 0.04],
          [x1 - g, H],
          [x0 + g, H],
        ].map(([x, h]) => [x, y(x) + h, z]);
        v.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
      G.push({ g: geo, c: C.glass });
      quad(M, x0, x1, 0, 0.1, -0.03, 0.03, C.metal);
      quad(M, x0, x1, H, H + 0.025, -0.014, 0.014, C.metal);
    }
    if (st === 'scroll') {
      for (const h of [0.08, H - 0.14]) quad(M, x0, x1, h, h + 2 * stout(0.01), -0.008, 0.008, C.metal);
      quad(M, x0, x1, H - 0.025, H, -0.025, 0.025, C.metal);
      const k = Math.max(1, Math.round(d / 0.42));
      for (let i = 0; i < k; i++) {
        const cx = x0 + (d * (i + 0.5)) / k,
          m = H * 0.46,
          r = Math.min(0.11, (d / k) * 0.26);
        // a bar from rail to rail, and the scrolls that spring from it
        quad(M, cx - stout(0.007), cx + stout(0.007), 0.09, H - 0.13, -0.007, 0.007, C.metal);
        for (const s of coarse ? [i % 2 ? 1 : -1] : [1, -1])
          addTube(
            M,
            Array.from({ length: 16 }, (_, j) => {
              const a = (j / 15) * Math.PI * 2.4,
                q = r * (1 - j / 19),
                x = cx + s * (r - q * Math.cos(a)) * 0.95 - s * r * 0.0,
                h = m + s * (0.02 + q * 1.35 * Math.sin(a) + r * 0.9);
              return [x, y(x) + h, 0];
            }),
            0.008,
            C.metal,
            15,
            4,
          );
        const e = x0 + (d * i) / k;
        if (i) addWire(M, [e, y(e) + 0.09, 0], [e, y(e) + H - 0.02, 0], C.metal, 0.009);
        if (!coarse) addBlob(M, 0.022, 0, cx, y(cx) + m, 0, C.metal);
      }
    }
    if (st === 'mesh') {
      for (let i = 1; i < d / 0.06; i++) {
        const x = x0 + i * 0.06;
        addWire(M, [x, y(x) + 0.08, 0], [x, y(x) + H - 0.05, 0], C.metal, 0.0025, 4);
      }
      for (let h = 0.08; h < H - 0.05; h += 0.06) addWire(M, [x0, y(x0) + h, 0], [x1, y(x1) + h, 0], C.metal, 0.0025, 4);
      for (const h of [0.06, H - 0.05]) quad(M, x0, x1, h, h + 2 * stout(0.0125), -0.012, 0.012, C.metal);
      quad(F, x0, x1, H - 0.02, H + 0.02, -0.035, 0.035, C.floor);
    }
    if (st === 'cross' || st === 'chippendale' || st === 'boards') {
      quad(F, x0, x1, H - 0.05, H, -0.045, 0.045, C.floor);
      if (st === 'boards') {
        const k = 5;
        for (let i = 0; i < k; i++)
          quad(F, x0, x1, 0.08 + ((H - 0.16) * i) / k, 0.08 + ((H - 0.16) * (i + 1)) / k - 0.035, -0.012, 0.012, i & 1 ? C.beam : C.floor);
        return;
      }
      quad(F, x0, x1, 0.08, 0.13, -0.025, 0.025, C.trim);
      quad(F, x0, x1, H - 0.12, H - 0.05, -0.025, 0.025, C.trim);
      const b = (a, e, t = 0.045) => addBeam(F, [a[0], y(a[0]) + a[1], 0], [e[0], y(e[0]) + e[1], 0], 2 * stout(t / 2), 0.035, C.trim),
        lo = 0.13,
        hi = H - 0.12,
        k = st === 'cross' ? Math.max(1, Math.round(d / 0.9)) : 1;
      if (st === 'cross')
        for (let i = 0; i < k; i++) {
          const a = x0 + (d * i) / k,
            e = x0 + (d * (i + 1)) / k;
          b([a, lo], [e, hi]);
          b([a, hi], [e, lo]);
          if (i) b([a, lo], [a, hi]);
        }
      else {
        const q = d / 4,
          m = (lo + hi) / 2,
          xs = [0, 1, 2, 3, 4].map(i => x0 + q * i);
        b([xs[1], lo], [xs[1], hi], 0.03);
        b([xs[3], lo], [xs[3], hi], 0.03);
        b([xs[0], m], [xs[1], m], 0.03);
        b([xs[3], m], [xs[4], m], 0.03);
        b([xs[1], lo], [xs[2], m], 0.03);
        b([xs[2], m], [xs[3], lo], 0.03);
        b([xs[1], hi], [xs[2], m], 0.03);
        b([xs[2], m], [xs[3], hi], 0.03);
        b([xs[0], hi], [xs[1], m], 0.03);
        b([xs[0], lo], [xs[1], m], 0.03);
        b([xs[4], hi], [xs[3], m], 0.03);
        b([xs[4], lo], [xs[3], m], 0.03);
      }
    }
  }
  const gi = p.gate && !tan ? n >> 1 : -1;
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + w * i,
      Y = y(x);
    if (st === 'stone') {
      span(P, x - 0.15, x + 0.15, Y - Math.abs(tan) * 0.15, Y + H + 0.02, -0.15, 0.15, C.stone);
      span(P, x - 0.19, x + 0.19, Y + H + 0.02, Y + H + 0.09, -0.19, 0.19, C.stone);
      addLathe(
        Sm,
        [
          [0.06, 0],
          [0.05, 0.03],
          [0.09, 0.09],
          [0.11, 0.16],
          [0.08, 0.24],
          [0, 0.27],
        ],
        16,
        x,
        Y + H + 0.09,
        0,
        C.stone,
      );
    } else if (metal) {
      if (st !== 'glass') {
        span(M, x - stout(0.02), x + stout(0.02), Y, Y + H, -stout(0.02), stout(0.02), C.metal);
        span(M, x - 0.05, x + 0.05, Y, Y + 0.012, -0.05, 0.05, C.metal);
      }
    } else {
      span(P, x - 0.045, x + 0.045, Y, Y + H + 0.08, -0.045, 0.045, C.trim);
      span(P, x - 0.06, x + 0.06, Y + H + 0.08, Y + H + 0.105, -0.06, 0.06, C.trim);
      if (st === 'spindles') addBlob(Sm, 0.05, 2, x, Y + H + 0.15, 0, C.trim);
    }
    if (i < n) {
      const e = st === 'stone' ? 0.15 : metal ? 0.02 : 0.045;
      if (i === gi) {
        const piv = pivot('gate', [x + e, 0, 0]),
          l = [[], [], [], []];
        bay(...l, 0.012, w - 2 * e - 0.012);
        assemble(
          piv,
          [
            ['gate_leaf', l[0], MAT],
            ['gate_metal', l[1], METAL],
            ['gate_glass', l[2], GLASS],
            ['gate_turned', l[3], SMOOTH],
          ],
          p.mergeForProduction,
        );
        root.add(piv);
      } else bay(F, M, G, Sm, x + e, x + w - e);
    }
  }
  assemble(
    root,
    [
      ['posts', P, MAT],
      ['infill', F, MAT],
      ['turned', Sm, SMOOTH],
      ['metalwork', M, METAL],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: L, h: H, t: 0.1 };
  return root;
}
