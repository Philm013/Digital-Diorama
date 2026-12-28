/*
 * Lift Core: lift shafts for multi-storey buildings with a car that travels, landing doors that part, and floor
 * numbers. Concrete core, glass scenic lift, open cage or goods hoist.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addCylinder, addText, addWire, assemble, BASE, bindPart, box, COLORWAYS, core, cut, EMIT, GLASS, glaze, insetPoly,
  MAT, METAL, prism, rectPoly, ring, skin, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'elevator-core',
  name: 'Lift Core',
  category: 'Circulation',
  summary:
    'Lift shafts for multi-storey buildings with a car that travels, landing doors that part, and floor numbers. Concrete core, glass scenic lift, open cage or goods hoist.',
};
export const VARIANTS = {
  'concrete-core': { label: 'Concrete core', params: { colorway: 'monochrome' } },
  'glass-scenic': { label: 'Glass scenic lift', params: { type: 'glass', floors: 4, colorway: 'coastal' } },
  'wrought-cage': { label: 'Iron cage lift', params: { type: 'cage', floors: 3, colorway: 'limestone' } },
  'goods-hoist': { label: 'Goods hoist', params: { type: 'goods', width: 2.6, floors: 2, colorway: 'industrial-loft' } },
  'twin-core': { label: 'Twin lifts', params: { cars: 2, floors: 4, colorway: 'nordic-timber' } },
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
    default: 'core',
    options: ['core', 'glass', 'cage', 'goods'],
    label: 'Type',
    affects: 'geometry',
    describe: 'Type.',
  },
  floors: { type: 'range', default: 3, min: 2, max: 12, step: 1, label: 'Floors', affects: 'geometry', describe: 'Floors.' },
  floorHeight: {
    type: 'range',
    default: 3,
    min: 2.6,
    max: 5,
    step: 0.1,
    label: 'Floor Height (m)',
    affects: 'geometry',
    describe: 'Floor Height (m).',
  },
  cars: { type: 'range', default: 1, min: 1, max: 3, step: 1, label: 'Cars', affects: 'geometry', describe: 'Cars.' },
  width: {
    type: 'range',
    default: 2,
    min: 1.5,
    max: 3.5,
    step: 0.1,
    label: 'Shaft Width (m)',
    affects: 'geometry',
    describe: 'Shaft Width (m).',
  },
  depth: {
    type: 'range',
    default: 2,
    min: 1.5,
    max: 3.5,
    step: 0.1,
    label: 'Shaft Depth (m)',
    affects: 'geometry',
    describe: 'Shaft Depth (m).',
  },
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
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
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
  floor: {
    type: 'color',
    default: BASE.floor,
    label: 'Floor',
    affects: 'colors',
    describe: 'Floor colour. Leave unset to follow the colorway.',
  },
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
  },
  glow: {
    type: 'color',
    default: BASE.glow,
    label: 'Light',
    affects: 'colors',
    describe: 'Light colour. Leave unset to follow the colorway.',
  },
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
  },
  reveal: {
    type: 'color',
    default: BASE.reveal,
    label: 'Reveal',
    affects: 'colors',
    describe: 'Reveal colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  car: { axis: 'y', range: [0, 3], mode: 'slide', describe: 'Cars travel the full shaft' },
  doorL: { axis: 'x', range: [0, -0.45], mode: 'slide', describe: 'Left landing doors part' },
  doorR: { axis: 'x', range: [0, 0.45], mode: 'slide', describe: 'Right landing doors part' },
};
export const detach = ['car', 'doorL', 'doorR', 'shaft', 'rails', 'signs', 'glass'];
export const night = { car: { color: '#ffe2b8', intensity: 1.2, distance: 5, describe: 'Car ceiling light.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    D = p.depth,
    FH = p.floorHeight,
    n = p.floors,
    H = FH * n + 0.6,
    t = p.type,
    S = [],
    G = [],
    M = [],
    Sg = [],
    E = [],
    total = W * p.cars,
    T = 0.2,
    dw = Math.min(W - 0.7, t === 'goods' ? 1.8 : 1.0),
    dh = 2.1;
  let id = 0;
  for (let k = 0; k < p.cars; k++) {
    const cx = -total / 2 + W * (k + 0.5),
      holes = Array.from({ length: n }, (_, i) => rectPoly(cx - dw / 2, cx + dw / 2, FH * i, FH * i + dh)),
      zf = D / 2;
    if (t === 'core' || t === 'goods') {
      const o = [rectPoly(cx - W / 2, cx + W / 2, 0, H)];
      core(S, o, holes, zf - T, zf - 0.03, C.mortar);
      skin(
        S,
        t === 'goods' ? 'blockwork' : 'concrete',
        1,
        zf - 0.03,
        o,
        holes.map(h => insetPoly(h, -0.08, true)),
        t === 'goods' ? [C.clad, C.clad2, C.clad3, C.trim] : [C.stone, C.stone2, C.stone3, C.trim],
        1,
        3,
      );
      span(S, cx - W / 2, cx + W / 2, 0, H, -zf, -zf + T, C.stone);
      for (const s of [-1, 1])
        if ((s < 0 && !k) || s > 0)
          span(
            S,
            s < 0 ? cx - W / 2 : cx + W / 2 - T / (k < p.cars - 1 ? 2 : 1),
            s < 0 ? cx - W / 2 + T : cx + W / 2 + (k < p.cars - 1 ? T / 2 : 0),
            0,
            H,
            -zf + T,
            zf - T,
            C.stone,
          );
      if (!k) span(S, -total / 2 - 0.05, total / 2 + 0.05, H, H + 0.15, -zf - 0.05, zf + 0.05, C.stone);
    } else {
      const bays = n * 2,
        gl = t === 'glass';
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          span(
            M,
            cx + sx * (W / 2 - 0.05) - 0.05,
            cx + sx * (W / 2 - 0.05) + 0.05,
            0,
            H,
            sz * (zf - 0.05) - 0.05,
            sz * (zf - 0.05) + 0.05,
            C.metal,
          );
      for (let i = 0; i <= bays; i++) {
        const y = (H * i) / bays - (i ? 0.03 : 0);
        for (const sz of [-1, 1])
          if (sz < 0 || !holes.some(h => y + 0.06 > h[0][1] + 0.05 && y < h[2][1]))
            span(M, cx - W / 2, cx + W / 2, y, y + 0.06, sz * (zf - 0.05) - 0.03, sz * (zf - 0.05) + 0.03, C.metal);
        for (const sx of [-1, 1]) span(M, cx + sx * (W / 2 - 0.05) - 0.03, cx + sx * (W / 2 - 0.05) + 0.03, y, y + 0.06, -zf, zf, C.metal);
      }
      if (gl) {
        for (const sx of [-1, 1]) G.push({ g: box(0.012, H, D - 0.2, cx + sx * (W / 2 - 0.05), H / 2, 0), c: C.glass });
        G.push({ g: box(W - 0.2, H, 0.012, cx, H / 2, -zf + 0.05), c: C.glass });
        for (const q of cut(
          rectPoly(cx - W / 2 + 0.1, cx + W / 2 - 0.1, 0, H),
          holes.map(h => insetPoly(h, -0.05, true)),
        ))
          prism(G, q, zf - 0.056, zf - 0.044, C.glass);
      } else {
        const bar = (x, z, y0, y1) => addWire(M, [x, y0, z], [x, y1, z], C.metal, 0.008, 5),
          m = Math.round(W / 0.14);
        for (let i = 1; i < m; i++) {
          const x = cx - W / 2 + (W * i) / m;
          bar(x, -zf + 0.05, 0, H);
          if (Math.abs(x - cx) > dw / 2 + 0.02) bar(x, zf - 0.05, 0, H);
          else for (let q = 0; q < n; q++) bar(x, zf - 0.05, FH * q + dh, q < n - 1 ? FH * (q + 1) : H);
        }
        const m2 = Math.round(D / 0.14);
        for (let i = 1; i < m2; i++) for (const s of [-1, 1]) bar(cx + s * (W / 2 - 0.05), -zf + (D * i) / m2, 0, H);
        for (let q = 0; q < n; q++)
          for (let i = 0; i < 5; i++)
            M.push({
              g: new THREE.TorusGeometry(0.1, 0.007, 5, 20).translate(cx - 0.44 + i * 0.22, FH * q + dh + 0.28, zf - 0.03),
              c: C.metal,
            });
      }
      if (!k) span(M, -total / 2, total / 2, H, H + 0.08, -zf, zf, C.metal);
    }
    for (let i = 0; i < n; i++) {
      const y = FH * i,
        z = zf - (t === 'core' || t === 'goods' ? 0.12 : 0.05),
        h = holes[i];
      ring(M, insetPoly(h, -0.08, true), h, zf - T - 0.0 + (t === 'core' || t === 'goods' ? 0 : 0.08), zf + 0.025, C.metal, true);
      span(M, cx - dw / 2, cx + dw / 2, y, y + 0.012, zf - T, zf, C.metal);
      for (const s of [-1, 1]) {
        const key = s < 0 ? 'doorL' : 'doorR',
          piv = pivot(key, [0, 0, 0], { ...rig[key], range: [0, s * (dw / 2 - 0.04)] }, id++),
          l = [],
          g = [],
          x0 = s < 0 ? cx - dw / 2 : cx + 0.003,
          x1 = s < 0 ? cx - 0.003 : cx + dw / 2;
        if (t === 'glass') glaze(l, g, rectPoly(x0, x1, y + 0.012, y + dh), { fw: 0.035, z, depth: 0.03, c: C.frame, glass: C.glass });
        else if (t === 'cage') {
          const q = 4;
          for (let b = 0; b <= q; b++)
            addWire(l, [x0 + ((x1 - x0) * b) / q, y + 0.02, z], [x0 + ((x1 - x0) * b) / q, y + dh, z], C.metal, 0.007, 5);
          for (let b = 0; b < 5; b++)
            for (let e = 0; e < q; e++) {
              const a = [x0 + ((x1 - x0) * e) / q, y + 0.05 + ((dh - 0.1) * b) / 5, z],
                c = [x0 + ((x1 - x0) * (e + 1)) / q, y + 0.05 + ((dh - 0.1) * (b + 1)) / 5, z];
              addWire(l, a, c, C.metal, 0.005, 4);
              addWire(l, [a[0], c[1], z], [c[0], a[1], z], C.metal, 0.005, 4);
            }
        } else {
          span(l, x0, x1, y + 0.012, y + dh, z - 0.018, z + 0.018, C.metal);
          if (t === 'goods')
            for (let b = 0; b < 6; b++)
              span(l, x0 + 0.02, x1 - 0.02, y + 0.12 + b * 0.32, y + 0.36 + b * 0.32, z + 0.017, z + 0.026, C.metal);
        }
        assemble(
          piv,
          [
            ['landing_door', l, METAL],
            ['landing_glass', g, GLASS],
          ],
          p.mergeForProduction,
        );
        root.add(piv);
      }
      const px = cx + dw / 2 + 0.2;
      span(Sg, px - 0.045, px + 0.045, y + 1.0, y + 1.25, zf, zf + 0.018, C.trim);
      for (const b of [0.07, 0.16]) addCylinder(E, 0.018, 0.018, 0.012, 12, px, y + 1.02 + b, zf + 0.022, C.glow, Math.PI / 2);
      if (t !== 'cage')
        addText(Sg, String(i), 0.3, cx - dw / 2 - 0.3 * 0.75, y + 1.35, zf + 0.012, t === 'glass' ? C.frame : C.lining, 0.02, 0.17);
      else addText(Sg, String(i), 0.16, cx, y + dh + 0.2, zf + 0.0, C.metal, 0.02, 0.17);
    }
    const piv = pivot('car', [cx, 0, -0.02], { ...rig.car, range: [0, FH * (n - 1)] }, k),
      l = [],
      g = [],
      m = [],
      e = [],
      a = W / 2 - T - 0.14,
      b = D / 2 - T - 0.1,
      h = 2.35;
    span(l, -a, a, 0.0, 0.07, -b, b, C.floor);
    span(l, -a, a, h, h + 0.1, -b, b, C.frame);
    if (t === 'glass') {
      for (const s of [-1, 1]) g.push({ g: box(0.01, h - 0.1, 2 * b - 0.06, s * a, h / 2 + 0.03, 0), c: C.glass });
      g.push({ g: box(2 * a - 0.06, h - 0.1, 0.01, 0, h / 2 + 0.03, -b), c: C.glass });
    } else {
      span(l, -a, a, 0.07, h, -b, -b + 0.03, C.lining);
      for (const s of [-1, 1]) {
        span(l, s < 0 ? -a : a - 0.03, s < 0 ? -a + 0.03 : a, 0.07, h, -b, b, C.lining);
        for (let q = 0; q < 3; q++)
          span(
            l,
            s < 0 ? -a + 0.03 : a - 0.042,
            s < 0 ? -a + 0.042 : a - 0.03,
            0.2,
            h - 0.25,
            -b + 0.08 + (q * (2 * b - 0.1)) / 3,
            -b + ((q + 1) * (2 * b - 0.1)) / 3,
            C.trim,
          );
      }
    }
    for (const s of [-1, 1])
      for (const q of [-1, 1]) span(m, s * a - 0.025, s * a + 0.025, 0, h + 0.1, q * b - 0.025, q * b + 0.025, C.metal);
    addWire(m, [-a + 0.1, 0.95, -b + 0.09], [a - 0.1, 0.95, -b + 0.09], C.metal, 0.016, 10);
    span(e, -a * 0.6, a * 0.6, h - 0.015, h, -b * 0.5, b * 0.5, C.glow);
    span(m, -0.3, 0.3, h + 0.1, h + 0.2, -0.05, 0.05, C.metal);
    assemble(
      piv,
      [
        ['car_body', l, MAT],
        ['car_glass', g, GLASS],
        ['car_metal', m, METAL],
        ['car_light', e, EMIT],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
    for (const s of [-1, 1])
      span(M, cx + s * (W / 2 - T - 0.06) - 0.02, cx + s * (W / 2 - T - 0.06) + 0.02, 0, H - 0.05, -0.04, 0.02, C.metal);
    for (const s of [-0.08, 0.08]) addWire(M, [cx + s, FH * (n - 1) + 2.5, -0.02], [cx + s, H, -0.02], C.metal, 0.006, 5);
  }
  assemble(
    root,
    [
      ['shaft', S, MAT],
      ['rails', M, METAL],
      ['signs', Sg, MAT],
      ['glass', G, GLASS],
      ['buttons', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: total, h: H, t: D };
  return root;
}
