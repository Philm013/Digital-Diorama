/*
 * Kitchen Run: fitted kitchens on a 600 mm module with opening doors, drawers and oven. Straight, L and island
 * layouts. The back sits at Z zero against a wall.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBlob, addCylinder, addLathe, addTube, addWire, assemble, BASE, bindPart, boundsOf, box, COLORWAYS, core, EMIT,
  GLASS, insetPoly, MAT, METAL, moved, prism, rectPoly, ring, skin, SMOOTH, span, sweepX, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'kitchen-run',
  name: 'Kitchen Run',
  category: 'Interior',
  summary:
    'Fitted kitchens on a 600 mm module with opening doors, drawers and oven. Straight, L and island layouts. The back sits at Z zero against a wall.',
};
export const VARIANTS = {
  'shaker-straight': { label: 'Shaker', params: { colorway: 'heritage-brick' } },
  'slab-modern': { label: 'Handleless slab', params: { front: 'slab', hood: 'box', colorway: 'monochrome' } },
  'l-shape': { label: 'L-shaped', params: { layout: 'lShape', colorway: 'cottage' } },
  island: { label: 'With island', params: { layout: 'island', colorway: 'coastal' } },
  'open-shelves': { label: 'Open shelves', params: { uppers: 'shelves', colorway: 'nordic-timber', painted: '#7f9183' } },
  'industrial-steel': {
    label: 'Steel worktop',
    params: { front: 'slab', uppers: 'shelves', hood: 'canopy', colorway: 'industrial-loft', stone: '#a9adaf' },
  },
  'galley-compact': { label: 'Compact', params: { units: 4, fridge: false, colorway: 'mediterranean' } },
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
  layout: {
    type: 'choice',
    default: 'straight',
    options: ['straight', 'lShape', 'island'],
    label: 'Layout',
    affects: 'geometry',
    describe: 'Layout.',
  },
  front: {
    type: 'choice',
    default: 'shaker',
    options: ['shaker', 'slab', 'beaded'],
    label: 'Door Front',
    affects: 'geometry',
    describe: 'Door Front.',
  },
  uppers: {
    type: 'choice',
    default: 'cabinets',
    options: ['none', 'cabinets', 'shelves'],
    label: 'Wall Units',
    affects: 'geometry',
    describe: 'Wall Units.',
  },
  hood: {
    type: 'choice',
    default: 'canopy',
    options: ['none', 'canopy', 'box'],
    label: 'Extractor',
    affects: 'geometry',
    describe: 'Extractor.',
  },
  units: {
    type: 'range',
    default: 6,
    min: 3,
    max: 14,
    step: 1,
    label: 'Base Units',
    affects: 'geometry',
    describe: 'Each unit is 600 mm.',
  },
  counterHeight: {
    type: 'range',
    default: 0.92,
    min: 0.8,
    max: 1.05,
    step: 0.01,
    label: 'Counter Height (m)',
    affects: 'geometry',
    describe: 'Counter Height (m).',
  },
  fridge: { type: 'toggle', default: true, label: 'Tall Fridge', affects: 'geometry', describe: 'Tall Fridge.' },
  splashback: { type: 'toggle', default: true, label: 'Splashback', affects: 'geometry', describe: 'Splashback.' },
  painted: {
    type: 'color',
    default: BASE.painted,
    label: 'Painted Door',
    affects: 'colors',
    describe: 'Painted Door colour. Leave unset to follow the colorway.',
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
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
  glass: {
    type: 'color',
    default: BASE.glass,
    label: 'Glass',
    affects: 'colors',
    describe: 'Glass colour. Leave unset to follow the colorway.',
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
};
export const rig = {
  cupboard: { axis: 'y', range: [0, -100], mode: 'rotate', describe: 'Hinged cupboards' },
  drawer: { axis: 'z', range: [0, 0.4], mode: 'slide', describe: 'Drawers slide out' },
  oven: { axis: 'x', range: [0, 85], mode: 'rotate', describe: 'Oven door drops' },
};
export const detach = ['cupboard', 'drawer', 'oven', 'carcass', 'worktop', 'uppers', 'appliances'];
export const night = { counter: { color: '#ffe2b8', intensity: 0.7, distance: 2.5, describe: 'Under-cabinet strips.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const U = 0.6,
    D = 0.6,
    H = p.counterHeight,
    n = p.units,
    K = [],
    T = [],
    Up = [],
    M = [],
    Sm = [],
    E = [],
    Ap = [],
    G = [];
  let id = 0;
  const front = (l, m, x0, x1, y0, y1, z, handle) => {
    const c = C.painted,
      q = rectPoly(x0 + 0.002, x1 - 0.002, y0 + 0.002, y1 - 0.002);
    prism(l, q, z, z + 0.014, c);
    if (p.front !== 'slab') {
      const i = insetPoly(q, Math.min(0.065, (y1 - y0) * 0.28));
      ring(l, q, i, z + 0.013, z + 0.022, c);
      if (p.front === 'beaded' && y1 - y0 > 0.3) {
        const [a, b, d, e] = boundsOf(i),
          k = Math.round((b - a) / 0.05);
        for (let s = 0; s < k; s++)
          span(l, a + ((b - a) * s) / k + 0.003, a + ((b - a) * (s + 1)) / k - 0.003, d, e, z + 0.013, z + 0.017, c);
      }
    } else prism(l, q, z + 0.013, z + 0.02, c);
    if (p.front === 'slab') span(m, x0 + 0.01, x1 - 0.01, y1 - 0.006, y1 + 0.004, z, z + 0.024, C.metal);
    else if (handle === 'bar') {
      const cx = (x0 + x1) / 2,
        y = (y0 + y1) / 2;
      addWire(m, [cx - 0.07, y, z + 0.048], [cx + 0.07, y, z + 0.048], C.metal, 0.006);
      for (const s of [-0.06, 0.06]) addWire(m, [cx + s, y, z + 0.02], [cx + s, y, z + 0.048], C.metal, 0.004);
    } else addBlob(m, 0.016, 2, handle, y1 > 1.3 ? y0 + 0.08 : y1 - 0.08, z + 0.036, C.metal);
  };
  const hang = (mt, x0, x1, y0, y1, z, left) => {
    const hx = left ? x0 : x1,
      piv = pivot('cupboard', [hx, 0, z], { ...rig.cupboard, range: [0, left ? -100 : 100] }, id++),
      l = [],
      m = [];
    front(l, m, x0 - hx, x1 - hx, y0, y1, 0, left ? x1 - hx - 0.045 : x0 - hx + 0.045);
    assemble(
      piv,
      [
        ['cupboard_front', l, MAT],
        ['cupboard_knob', m, METAL],
      ],
      p.mergeForProduction,
    );
    mt.add(piv);
  };
  const drawer = (mt, x0, x1, y0, y1, z) => {
    const piv = pivot('drawer', [0, 0, z], rig.drawer, id++),
      l = [],
      m = [];
    front(l, m, x0, x1, y0, y1, 0, 'bar');
    span(l, x0 + 0.03, x1 - 0.03, y0 + 0.02, y0 + 0.035, -0.5, 0, C.lining);
    for (const x of [x0 + 0.03, x1 - 0.042]) span(l, x, x + 0.012, y0 + 0.035, y0 + (y1 - y0) * 0.7, -0.5, 0, C.lining);
    assemble(
      piv,
      [
        ['drawer_box', l, MAT],
        ['drawer_pull', m, METAL],
      ],
      p.mergeForProduction,
    );
    mt.add(piv);
  };
  // A run of base units, then lay it down with one matrix. kinds: d door, w drawers, s sink, o oven
  function run(mtx, kinds, opts = {}) {
    const lists = [K, T, Up, M, Sm, E, Ap, G],
      from = lists.map(l => l.length),
      g = new THREE.Group();
    g.applyMatrix4(mtx);
    root.add(g);
    const L = kinds.length * U,
      x = i => -L / 2 + U * i,
      zf = D - 0.03;
    span(K, -L / 2, L / 2, 0, 0.1, 0.04, D - 0.09, C.frame);
    kinds.forEach((k, i) => {
      const a = x(i),
        b = a + U;
      if (k === 'gap') return;
      if (k === 'o') {
        span(Ap, a, b, 0.1, H - 0.04, 0, 0.03, C.frame);
        for (const q of [a, b - 0.02]) span(Ap, q, q + 0.02, 0.1, H - 0.04, 0.03, zf, C.frame);
        span(Ap, a + 0.02, b - 0.02, 0.1, 0.14, 0.03, zf, C.frame);
        span(Ap, a, b, H - 0.16, H - 0.04, 0.03, zf + 0.02, C.metal);
        for (let q = 0; q < 5; q++) addCylinder(M, 0.017, 0.02, 0.025, 14, a + 0.1 + q * 0.1, H - 0.1, zf + 0.032, C.metal, Math.PI / 2);
        addWire(M, [a + 0.03, 0.42, zf - 0.02], [b - 0.03, 0.42, 0.06], C.metal, 0.003, 4);
        const piv = pivot('oven', [0, 0.12, zf], rig.oven, id++),
          l = [],
          q = [],
          m = [];
        const dh = H - 0.29,
          o = rectPoly(a + 0.004, b - 0.004, 0, dh),
          w = rectPoly(a + 0.08, b - 0.08, 0.09, dh - 0.12);
        core(l, [o], [w], 0, 0.025, C.metal);
        q.push({ g: box(U - 0.15, dh - 0.2, 0.006, (a + b) / 2, 0.09 + (dh - 0.21) / 2, 0.015), c: C.glass });
        addWire(m, [a + 0.06, dh - 0.05, 0.055], [b - 0.06, dh - 0.05, 0.055], C.metal, 0.009);
        for (const e of [a + 0.08, b - 0.08]) addWire(m, [e, dh - 0.05, 0.02], [e, dh - 0.05, 0.055], C.metal, 0.006);
        assemble(
          piv,
          [
            ['oven_door', l, METAL],
            ['oven_glass', q, GLASS],
            ['oven_handle', m, METAL],
          ],
          p.mergeForProduction,
        );
        g.add(piv);
        return;
      }
      for (const q of [a, b - 0.018]) span(K, q, q + 0.018, 0.1, H - 0.04, 0, zf, C.lining2);
      span(K, a + 0.018, b - 0.018, 0.1, 0.118, 0, zf, C.lining2);
      span(K, a + 0.018, b - 0.018, 0.118, H - 0.04, 0, 0.01, C.lining2);
      if (k === 'w') {
        const hs = [0, 0.3, 0.6, 0.82].map(q => 0.1 + (H - 0.145) * q);
        for (let q = 0; q < 3; q++) drawer(g, a, b, hs[q], q === 2 ? H - 0.045 : hs[q + 1], zf);
      } else if (k === 's') {
        hang(g, a, a + U / 2, 0.1, H - 0.045, zf, true);
        hang(g, a + U / 2, b, 0.1, H - 0.045, zf, false);
      } else {
        span(K, a + 0.018, b - 0.018, H * 0.5, H * 0.5 + 0.016, 0.01, zf - 0.04, C.lining2);
        drawer(g, a, b, H - 0.2, H - 0.045, zf);
        hang(g, a, b, 0.1, H - 0.2, zf, i % 2 === 0);
      }
    });
    // worktop with a real sink cut-out
    const o = [rectPoly(-L / 2 - (opts.over ?? 0.01), L / 2 + (opts.over ?? 0.01), opts.back ?? 0, D + 0.02)],
      si = kinds.indexOf('s'),
      holes = [],
      t0 = T.length;
    if (si >= 0) holes.push(rectPoly(x(si) + 0.07, x(si) + U - 0.07, 0.13, 0.5));
    core(T, o, holes, 0, 0.04, C.stone);
    moved(T, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, H, 0), t0);
    if (si >= 0) {
      const a = x(si) + 0.07,
        b = a + U - 0.14,
        h = H - 0.24;
      span(M, a, b, h, h + 0.008, 0.13, 0.5, C.metal);
      for (const [u, v, w, z] of [
        [a - 0.006, a, 0.13, 0.5],
        [b, b + 0.006, 0.13, 0.5],
        [a, b, 0.124, 0.13],
        [a, b, 0.5, 0.506],
      ])
        span(M, u, v, h, H - 0.002, w, z, C.metal);
      const c = (a + b) / 2;
      addTube(
        M,
        [
          [c, H, 0.08],
          [c, H + 0.26, 0.08],
          [c, H + 0.36, 0.13],
          [c, H + 0.36, 0.22],
          [c, H + 0.27, 0.27],
        ],
        0.012,
        C.metal,
        30,
        10,
      );
      addWire(M, [c + 0.02, H + 0.07, 0.08], [c + 0.09, H + 0.1, 0.08], C.metal, 0.007);
    }
    const oi = kinds.indexOf('o');
    if (oi >= 0) {
      const a = x(oi);
      span(Ap, a + 0.02, a + U - 0.02, H, H + 0.008, 0.06, D - 0.04, C.frame);
      for (const [u, v, r] of [
        [0.17, 0.19, 0.07],
        [0.43, 0.19, 0.055],
        [0.17, 0.43, 0.055],
        [0.43, 0.43, 0.08],
      ]) {
        M.push({ g: new THREE.TorusGeometry(r, 0.006, 6, 24).rotateX(Math.PI / 2).translate(a + u, H + 0.018, v), c: C.metal });
        for (let q = 0; q < 4; q++)
          addWire(
            M,
            [a + u, H + 0.022, v],
            [a + u + r * 1.2 * Math.cos((q * Math.PI) / 2), H + 0.022, v + r * 1.2 * Math.sin((q * Math.PI) / 2)],
            C.metal,
            0.005,
            5,
          );
      }
      if (!opts.island)
        addLathe(
          Sm,
          [
            [0.1, 0],
            [0.105, 0.02],
            [0.1, 0.13],
            [0.11, 0.135],
            [0.03, 0.16],
            [0.02, 0.19],
            [0, 0.19],
          ],
          24,
          a + 0.43,
          H + 0.03,
          0.43,
          C.fabric,
        );
    }
    if (!opts.island) {
      if (p.splashback) {
        const s = [rectPoly(-L / 2, L / 2, H, H + 0.52)],
          q = T.length;
        skin(T, 'subwayTile', 1, 0.002, s, [], [C.lining, C.lining2, C.lining3, C.trim], 1, 3);
        void q;
      }
      const y0 = H + 0.52,
        y1 = Math.min(2.25, y0 + 0.75);
      kinds.forEach((k, i) => {
        const a = x(i),
          b = a + U;
        if (k === 'o') {
          if (p.hood === 'canopy') {
            Ap.push({
              g: new THREE.CylinderGeometry(0.17, 0.42, 0.24, 4)
                .rotateY(Math.PI / 4)
                .scale(1, 1, 0.8)
                .translate(a + U / 2, y0 + 0.2, 0.25),
              c: C.metal,
            });
            span(Ap, a + 0.18, b - 0.18, y0 + 0.3, 2.6, 0.02, 0.24, C.metal);
            span(Ap, a + 0.004, b - 0.004, y0 + 0.03, y0 + 0.085, 0.01, 0.49, C.metal);
          }
          if (p.hood === 'box') span(Ap, a, b, y0 + 0.08, y1, 0, 0.36, C.composite ?? C.painted);
          return;
        }
        if (k === 'gap') return;
        if (p.uppers === 'cabinets') {
          span(Up, a, b, y0, y0 + 0.018, 0, 0.31, C.lining2);
          span(Up, a, b, y1 - 0.018, y1, 0, 0.31, C.lining2);
          for (const q of [a, b - 0.018]) span(Up, q, q + 0.018, y0, y1, 0, 0.31, C.lining2);
          span(Up, a, b, y0, y1, 0, 0.008, C.lining2);
          span(Up, a + 0.018, b - 0.018, (y0 + y1) / 2, (y0 + y1) / 2 + 0.016, 0, 0.28, C.lining2);
          hang(g, a, b, y0, y1, 0.31, i % 2 === 0);
          span(E, a + 0.05, b - 0.05, y0 - 0.01, y0, 0.24, 0.27, C.glow);
        }
        if (p.uppers === 'shelves')
          for (const y of [y0 + 0.06, y0 + 0.42]) {
            span(Up, a, b, y, y + 0.03, 0, 0.26, C.floor);
            addWire(M, [a + 0.06, y - 0.12, 0.012], [a + 0.06, y, 0.22], C.metal, 0.007);
            for (let q = 0; q < 3; q++) {
              const r = 0.04 + ((i + q) % 2) * 0.012,
                h = 0.09 + ((i * 2 + q) % 3) * 0.04;
              addLathe(
                Sm,
                [
                  [r * 0.7, 0],
                  [r, h * 0.25],
                  [r, h * 0.8],
                  [r * 0.7, h],
                  [r * 0.6, h],
                ],
                14,
                a + 0.1 + q * 0.17,
                y + 0.03,
                0.13,
                [C.lining, C.fabric, C.painted][(i + q) % 3],
              );
            }
          }
      });
      if (p.uppers === 'cabinets') {
        kinds.forEach(
          (k, i) =>
            k !== 'o' &&
            k !== 'gap' &&
            sweepX(
              Up,
              [
                [0, 0],
                [0.34, 0],
                [0.37, 0.05],
                [0.37, 0.07],
                [0, 0.07],
              ],
              x(i),
              x(i) + U,
              C.painted,
              y1,
              0,
            ),
        );
      }
    }
    lists.forEach((l, i) => moved(l, mtx, from[i]));
    return L;
  }
  const kinds = Array.from({ length: n }, (_, i) =>
      i === Math.floor(n * 0.62) ? 'o' : i === Math.floor(n * 0.25) ? 's' : i % 3 === 2 ? 'w' : 'd',
    ),
    I = new THREE.Matrix4(),
    L = n * U;
  run(I, kinds);
  if (p.fridge) {
    const a = L / 2 + 0.03,
      b = a + 0.72;
    span(Ap, a, b, 0.04, 2.0, 0, 0.6, C.metal);
    for (const [y0, y1] of [
      [0.06, 0.72],
      [0.735, 1.98],
    ]) {
      span(Ap, a + 0.004, b - 0.004, y0, y1, 0.6, 0.645, C.metal);
      addWire(M, [a + 0.07, y0 + (y0 < 0.5 ? 0.3 : 0.12), 0.69], [a + 0.07, y0 < 0.5 ? y1 - 0.06 : y0 + 0.72, 0.69], C.metal, 0.011);
    }
  }
  if (p.layout === 'lShape') {
    const m = Math.max(2, Math.round(n / 2)),
      LL = m * U;
    run(
      new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-L / 2 - D - 0.02, 0, D + 0.02 + LL / 2),
      Array.from({ length: m }, (_, i) => (i % 2 ? 'w' : 'd')),
    );
    span(K, -L / 2 - D - 0.02, -L / 2, 0.1, H - 0.04, 0, D, C.painted);
    span(T, -L / 2 - D - 0.02, -L / 2, H - 0.04, H, 0, D + 0.02, C.stone);
  }
  if (p.layout === 'island') {
    const m = Math.max(3, n - 2);
    run(
      new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, 2.35),
      Array.from({ length: m }, (_, i) => (i % 2 ? 'w' : 'd')),
      { island: true, over: 0.06, back: -0.32 },
    );
    span(K, (-m * U) / 2, (m * U) / 2, 0.1, H - 0.04, 2.35, 2.37, C.painted);
    for (let i = 0; i < Math.min(4, m); i++) {
      const x = (-m * U) / 2 + (m * U * (i + 0.5)) / Math.min(4, m),
        z = 2.85;
      addLathe(
        Sm,
        [
          [0, 0.66],
          [0.16, 0.66],
          [0.175, 0.685],
          [0.16, 0.71],
          [0, 0.715],
        ],
        20,
        x,
        0,
        z,
        C.floor,
      );
      for (let q = 0; q < 4; q++) {
        const a = Math.PI / 4 + (q * Math.PI) / 2;
        addWire(
          M,
          [x + 0.1 * Math.cos(a), 0.66, z + 0.1 * Math.sin(a)],
          [x + 0.18 * Math.cos(a), 0, z + 0.18 * Math.sin(a)],
          C.metal,
          0.011,
        );
      }
      M.push({ g: new THREE.TorusGeometry(0.155, 0.007, 6, 24).rotateX(Math.PI / 2).translate(x, 0.25, z), c: C.metal });
    }
  }
  {
    const x = -L / 2 + 0.2;
    addLathe(
      Sm,
      [
        [0.05, 0],
        [0.07, 0.1],
        [0.075, 0.13],
        [0.06, 0.13],
        [0, 0.12],
      ],
      14,
      x,
      H,
      0.22,
      C.lining3,
    );
    for (let i = 0; i < 9; i++)
      addBlob(
        Up,
        0.045,
        0,
        x + 0.06 * Math.cos(i * 2.4),
        H + 0.17 + (i % 3) * 0.035,
        0.22 + 0.06 * Math.sin(i * 2.4),
        i & 1 ? C.leaf : C.leaf2,
      );
  }
  assemble(
    root,
    [
      ['carcass', K, MAT],
      ['worktop', T, MAT],
      ['uppers', Up, MAT],
      ['crockery', Sm, SMOOTH],
      ['appliances', Ap, METAL],
      ['metalwork', M, METAL],
      ['glass', G, GLASS],
      ['strips', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: L, h: 2.3, t: D };
  return root;
}
