/*
 * Column: classical orders with real entasis and fluting, plus twisted, square, tapered craftsman, tree, steel and
 * concrete columns. Height drives the proportions.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addCylinder, addExtrusion, addLathe, addTube, assemble, BASE, bindPart, COLORWAYS, MAT, METAL,
  moved, NOW, rectPoly, round, skin, SMOOTH, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'column-post',
  name: 'Column',
  category: 'Structure',
  summary:
    'Classical orders with real entasis and fluting, plus twisted, square, tapered craftsman, tree, steel and concrete columns. Height drives the proportions.',
};
export const VARIANTS = {
  doric: { label: 'Doric', params: {} },
  ionic: { label: 'Ionic', params: { order: 'ionic' } },
  corinthian: { label: 'Corinthian', params: { order: 'corinthian' } },
  tuscan: { label: 'Tuscan', params: { order: 'tuscan', colorway: 'mediterranean' } },
  solomonic: { label: 'Twisted', params: { order: 'twisted', colorway: 'mediterranean' } },
  'craftsman-taper': { label: 'Craftsman on pier', params: { order: 'craftsman', height: 2.6, colorway: 'forest-cabin' } },
  'timber-braced': { label: 'Timber with knee braces', params: { order: 'timber', height: 2.6, colorway: 'cottage' } },
  'steel-h': { label: 'Steel H section', params: { order: 'steel', colorway: 'industrial-loft' } },
  mushroom: { label: 'Mushroom slab column', params: { order: 'mushroom', colorway: 'monochrome' } },
  branching: { label: 'Branching tree column', params: { order: 'branching', height: 4.5, colorway: 'nordic-timber' } },
  'brick-pier': { label: 'Brick pier', params: { order: 'pier', height: 2.4, colorway: 'heritage-brick' } },
  'cast-iron': { label: 'Cast iron', params: { order: 'castIron', colorway: 'monochrome' } },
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
  order: {
    type: 'choice',
    default: 'doric',
    options: [
      'doric',
      'ionic',
      'corinthian',
      'tuscan',
      'twisted',
      'craftsman',
      'timber',
      'steel',
      'mushroom',
      'branching',
      'pier',
      'castIron',
    ],
    label: 'Order',
    affects: 'geometry',
    describe: 'Order.',
  },
  height: { type: 'range', default: 3, min: 0.4, max: 10, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  diameter: {
    type: 'range',
    default: 0.36,
    min: 0.05,
    max: 1.2,
    step: 0.02,
    label: 'Diameter (m)',
    affects: 'geometry',
    describe: 'Diameter (m).',
  },
  count: { type: 'range', default: 1, min: 1, max: 12, step: 1, label: 'Count', affects: 'geometry', describe: 'Count.' },
  spacing: { type: 'range', default: 2, min: 0.6, max: 6, step: 0.1, label: 'Spacing (m)', affects: 'geometry', describe: 'Spacing (m).' },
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
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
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
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
};
export const rig = {};
export const detach = ['base', 'shaft', 'capital'];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const H = p.height,
    R = p.diameter / 2,
    o = p.order,
    B = [],
    S = [],
    K = [],
    Sm = [],
    M = [],
    c = C.stone,
    classic = ['doric', 'ionic', 'corinthian', 'tuscan', 'twisted'].includes(o);
  if (classic) {
    const plH = o === 'doric' ? 0 : R * 0.45,
      baseH = o === 'doric' ? 0 : R * 0.75,
      capH = { doric: R * 1.1, ionic: R * 1.1, corinthian: R * 2.3, tuscan: R * 0.95, twisted: R * 1.3 }[o],
      y0 = plH + baseH,
      y1 = H - capH,
      rt = R * 0.84;
    if (plH) span(B, -R * 1.45, R * 1.45, 0, plH, -R * 1.45, R * 1.45, c);
    else span(B, -R * 1.35, R * 1.35, 0, R * 0.2, -R * 1.35, R * 1.35, c);
    if (baseH)
      addLathe(
        Sm,
        [
          [R * 1.25, 0],
          [R * 1.4, baseH * 0.12],
          [R * 1.42, baseH * 0.25],
          [R * 1.25, baseH * 0.38],
          [R * 1.1, baseH * 0.5],
          [R * 1.12, baseH * 0.62],
          [R * 1.24, baseH * 0.72],
          [R * 1.22, baseH * 0.85],
          [R * 1.02, baseH],
        ],
        32,
        0,
        plH,
        0,
        c,
      );
    const sy = o === 'doric' ? R * 0.2 : y0,
      plain = NOW.detail === 'low' || NOW.detail === 'far',
      flutes = o === 'tuscan' || o === 'twisted' || plain ? 0 : 20,
      seg = flutes ? flutes * (NOW.detail === 'high' ? 4 : 2) : round(28),
      rows = o === 'twisted' ? round(60) : NOW.detail === 'far' ? 2 : 5,
      v = [],
      rad = (a, q) => {
        const e = R - (R - rt) * q ** 1.7;
        if (o === 'twisted') return e * (0.88 + 0.16 * Math.sin(a * 1 + q * Math.PI * 9));
        if (!flutes || q < 0.02 || q > 0.98) return e;
        const f = Math.abs(Math.sin((a * flutes) / 2));
        return e * (1 - 0.075 * (o === 'doric' ? f : Math.max(0, f - 0.25) / 0.75));
      },
      pt = (i, j) => {
        const a = (2 * Math.PI * i) / seg,
          q = j / rows,
          r = rad(a, q);
        let x = 0,
          z = 0;
        if (o === 'twisted') {
          const w = q * Math.PI * 9;
          x = R * 0.14 * Math.cos(w);
          z = R * 0.14 * Math.sin(w);
          return [x + R * 0.86 * (1 - 0.1 * q) * Math.cos(a), sy + (y1 - sy) * q, z + R * 0.86 * (1 - 0.1 * q) * Math.sin(a)];
        }
        return [r * Math.cos(a), sy + (y1 - sy) * q, r * Math.sin(a)];
      };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < seg; i++) {
        const a = pt(i, j),
          b = pt(i + 1, j),
          d = pt(i + 1, j + 1),
          e = pt(i, j + 1);
        v.push(...a, ...d, ...b, ...a, ...e, ...d);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    if (flutes) S.push({ g, c });
    else {
      const idx = new THREE.BufferGeometry(),
        ps = [],
        id = [];
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) ps.push(...pt(i, j));
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < seg; i++) {
          const a = j * (seg + 1) + i;
          id.push(a, a + seg + 2, a + 1, a, a + seg + 1, a + seg + 2);
        }
      idx.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
      idx.setIndex(id);
      idx.computeVertexNormals();
      Sm.push({ g: idx, c });
    }
    const ab = (w, h) => span(K, -w, w, H - h, H, -w, w, c);
    if (o === 'doric' || o === 'tuscan') {
      addLathe(
        Sm,
        [
          [rt, 0],
          [rt * 1.08, capH * 0.08],
          [rt, capH * 0.14],
          [rt, capH * 0.3],
          [rt * 1.12, capH * 0.36],
          [rt * 1.5, capH * 0.62],
          [rt * 1.55, capH * 0.7],
        ],
        32,
        0,
        y1,
        0,
        c,
      );
      ab(R * 1.42, capH * 0.32);
    }
    if (o === 'ionic') {
      addLathe(
        Sm,
        [
          [rt, 0],
          [rt * 1.06, capH * 0.08],
          [rt, capH * 0.16],
          [rt * 1.3, capH * 0.5],
          [rt * 1.3, capH * 0.6],
        ],
        32,
        0,
        y1,
        0,
        c,
      );
      ab(R * 1.3, capH * 0.18);
      span(K, -R * 1.25, R * 1.25, H - capH * 0.45, H - capH * 0.18, -R * 1.12, R * 1.12, c);
      for (const s of [-1, 1])
        for (const f of [-1, 1])
          addTube(
            Sm,
            Array.from({ length: 26 }, (_, i) => {
              const a = (i / 25) * Math.PI * 4.4,
                q = R * 0.5 * (1 - i / 29);
              return [s * (R * 1.2 + q * Math.sin(a) * 0.95), H - capH * 0.3 - R * 0.42 + q * Math.cos(a), f * R * 1.12];
            }),
            R * 0.075,
            c,
            70,
            6,
          );
      for (const s of [-1, 1]) addCylinder(Sm, R * 0.42, R * 0.42, R * 2.2, 20, s * R * 1.2, H - capH * 0.3 - R * 0.42, 0, c, Math.PI / 2);
    }
    if (o === 'corinthian' || o === 'twisted') {
      addLathe(
        Sm,
        [
          [rt, 0],
          [rt * 1.12, capH * 0.05],
          [rt, capH * 0.1],
          [rt * 0.98, capH * 0.45],
          [rt * 1.15, capH * 0.75],
          [rt * 1.5, capH * 0.88],
        ],
        32,
        0,
        y1,
        0,
        c,
      );
      const leaf = (a, y, h, r0, n = 5) => {
        const v2 = [],
          w = h * 0.36;
        for (let i = 0; i < n; i++) {
          const e = i / n,
            f = (i + 1) / n,
            q = t => {
              const cu = t > 0.7 ? (t - 0.7) / 0.3 : 0;
              return {
                y: y + h * (Math.min(t, 0.85) - cu * 0.08),
                r: r0 + h * (0.06 + 0.12 * t + cu * 0.28),
                w: w * Math.sin(Math.PI * (0.18 + 0.8 * t)),
              };
            },
            A = q(e),
            D = q(f),
            P = (s, k) => [Math.cos(a) * k.r - Math.sin(a) * s * k.w, k.y, Math.sin(a) * k.r + Math.cos(a) * s * k.w];
          const pa = P(-1, A),
            pb = P(1, A),
            pc = P(1, D),
            pd = P(-1, D);
          v2.push(...pa, ...pc, ...pb, ...pa, ...pd, ...pc, ...pa, ...pb, ...pc, ...pa, ...pc, ...pd);
        }
        const g2 = new THREE.BufferGeometry();
        g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v2), 3));
        K.push({ g: g2, c: C.stone3 });
      };
      for (let i = 0; i < 8; i++) {
        leaf((i * Math.PI) / 4, y1 + capH * 0.08, capH * 0.42, rt);
        leaf(((i + 0.5) * Math.PI) / 4, y1 + capH * 0.1, capH * 0.68, rt * 0.98);
      }
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        addBlob(Sm, capH * 0.13, 2, Math.cos(a) * R * 1.6, H - capH * 0.24, Math.sin(a) * R * 1.6, c);
      }
      ab(R * 1.42, capH * 0.12);
    }
  }
  if (o === 'craftsman') {
    const ph = H * 0.38,
      w = R * 1.9;
    for (let k = 0; k < 4; k++) {
      const f = B.length;
      skin(B, 'ledgestone', 1, w - 0.035, [rectPoly(-w, w, 0, ph)], [], [C.stone, C.stone2, C.stone3, C.trim], 1, k + 1);
      moved(B, new THREE.Matrix4().makeRotationY((k * Math.PI) / 2), f);
    }
    span(B, -w + 0.035, w - 0.035, 0, ph, -w + 0.035, w - 0.035, C.mortar);
    span(B, -w - 0.06, w + 0.06, ph, ph + 0.08, -w - 0.06, w + 0.06, C.lining);
    S.push({
      g: new THREE.CylinderGeometry(R * 0.9 * Math.SQRT2, R * 1.4 * Math.SQRT2, H - ph - 0.22, 4)
        .rotateY(Math.PI / 4)
        .translate(0, ph + 0.08 + (H - ph - 0.22) / 2, 0),
      c: C.trim,
    });
    span(K, -R * 1.2, R * 1.2, H - 0.14, H - 0.07, -R * 1.2, R * 1.2, C.trim);
    span(K, -R * 1.45, R * 1.45, H - 0.07, H, -R * 1.45, R * 1.45, C.trim);
  }
  if (o === 'timber') {
    const w = R * 0.7;
    span(B, -R, R, 0, 0.22, -R, R, C.stone); B.at(-1).keep = true;
    addExtrusion(
      S,
      [
        [-w + 0.02, -w],
        [w - 0.02, -w],
        [w, -w + 0.02],
        [w, w - 0.02],
        [w - 0.02, w],
        [-w + 0.02, w],
        [-w, w - 0.02],
        [-w, -w + 0.02],
      ],
      -H + 0.02,
      -0.22,
      C.beam,
      new THREE.Matrix4().makeRotationX(Math.PI / 2),
    );
    span(K, -H * 0.36, H * 0.36, H - 0.02, H + 0.2, -w, w, C.beam);
    const bends = NOW.detail === 'far' ? 2 : 7;
    for (const s of [-1, 1])
      for (let i = 0; i < bends; i++) {
        const q = k => {
          const a = ((k / bends) * Math.PI) / 2;
          return [s * (w * 0.6 + H * 0.24 * (1 - Math.cos(a))), H - H * 0.27 * (1 - Math.sin(a)) + 0.02, 0];
        };
        addBeam(K, q(i), q(i + (bends - i > 1 ? 1.12 : 1)), w * 0.9, w * 1.2, C.beam); K.at(-1).keep = true;
      }
    for (const y of [H - 0.3, 0.4])
      for (const s of [-1, 1]) addCylinder(M, 0.018, 0.018, 0.02, 8, 0, y, s * (w + 0.005), C.metal, Math.PI / 2);
  }
  if (o === 'steel') {
    const t = R * 0.09;
    span(M, -R * 1.5, R * 1.5, 0, 0.025, -R * 1.5, R * 1.5, C.metal);
    for (const s of [-1, 1]) span(M, -R, R, 0.025, H, s > 0 ? R - t : -R, s > 0 ? R : -R + t, C.metal);
    span(M, -t / 2, t / 2, 0.025, H, -R + t, R - t, C.metal);
    span(M, -R * 1.2, R * 1.2, H - 0.02, H, -R * 1.2, R * 1.2, C.metal);
    for (const x of [-1, 1]) for (const z of [-1, 1]) addCylinder(M, 0.02, 0.02, 0.06, 6, x * R * 1.25, 0.05, z * R * 1.25, C.metal);
  }
  if (o === 'castIron') {
    addLathe(
      M,
      [
        [R * 1.3, 0],
        [R * 1.3, 0.06],
        [R * 0.9, 0.12],
        [R * 1.05, 0.2],
        [R * 0.7, 0.3],
        [R * 0.6, H * 0.3],
        [R * 0.68, H * 0.31],
        [R * 0.68, H * 0.33],
        [R * 0.55, H * 0.34],
        [R * 0.5, H - 0.42],
        [R * 0.65, H - 0.4],
        [R * 0.55, H - 0.36],
        [R * 0.7, H - 0.2],
        [R * 1.15, H - 0.08],
      ],
      24,
      0,
      0,
      0,
      C.metal,
    );
    span(M, -R * 1.3, R * 1.3, H - 0.08, H, -R * 1.3, R * 1.3, C.metal);
    for (const s of [-1, 1]) {
      const r = H * 0.13,
        cx = s * (R * 0.5 + r),
        cy = H - 0.05 - r;
      addTube(
        M,
        Array.from({ length: 9 }, (_, i) => {
          const a = ((Math.PI / 2) * i) / 8;
          return [cx - s * r * Math.cos(a), cy + r * Math.sin(a) - 0 * a, 0];
        }),
        0.02,
        C.metal,
        16,
        6,
      );
      addTube(
        M,
        Array.from({ length: 13 }, (_, i) => [
          cx - s * r * 0.35 + r * 0.3 * Math.cos((i * Math.PI) / 6),
          cy + r * 0.52 + r * 0.3 * Math.sin((i * Math.PI) / 6),
          0,
        ]),
        0.012,
        C.metal,
        24,
        6,
        true,
      );
    }
  }
  if (o === 'mushroom') {
    const v = [
      [R, 0],
      [R, H * 0.72],
    ];
    for (let i = 1; i <= 10; i++) {
      const a = ((Math.PI / 2) * i) / 10;
      v.push([R + R * 2.4 * (1 - Math.cos(a)), H * 0.72 + H * 0.24 * Math.sin(a)]);
    }
    addLathe(Sm, v, 36, 0, 0, 0, C.stone);
    addCylinder(Sm, R * 3.5, R * 3.5, H * 0.04, 36, 0, H * 0.98, 0, C.stone);
  }
  if (o === 'branching') {
    const j = H * 0.45;
    addCylinder(Sm, R * 0.75, R, j, 18, 0, j / 2, 0, C.beam);
    addCylinder(M, R * 1.2, R * 1.35, 0.14, 24, 0, 0.07, 0, C.metal);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4,
        m = [Math.cos(a) * H * 0.14, j + H * 0.24, Math.sin(a) * H * 0.14];
      addTube(Sm, [[0, j - 0.1, 0], [m[0] * 0.35, j + H * 0.09, m[2] * 0.35], m], R * 0.5, C.beam, 12, 10);
      addBlob(Sm, R * 0.52, 2, ...m, C.beam);
      for (const d of [-0.5, 0.5])
        addTube(
          Sm,
          [
            m,
            [m[0] + Math.cos(a + d) * H * 0.07, j + H * 0.38, m[2] + Math.sin(a + d) * H * 0.07],
            [m[0] + Math.cos(a + d) * H * 0.2, H, m[2] + Math.sin(a + d) * H * 0.2],
          ],
          R * 0.32,
          C.beam,
          12,
          8,
        );
    }
    addBlob(Sm, R * 0.85, 2, 0, j, 0, C.beam);
  }
  if (o === 'pier') {
    const w = R * 1.35;
    span(S, -w + 0.035, w - 0.035, 0, H - 0.2, -w + 0.035, w - 0.035, C.mortar);
    for (let k = 0; k < 4; k++) {
      const f = S.length;
      skin(S, 'brickEnglish', 1, w - 0.035, [rectPoly(-w, w, 0.25, H - 0.2)], [], [C.clad, C.clad2, C.clad3, C.trim], 1, k + 1);
      moved(S, new THREE.Matrix4().makeRotationY((k * Math.PI) / 2), f);
    }
    span(B, -w - 0.05, w + 0.05, 0, 0.25, -w - 0.05, w + 0.05, C.stone);
    span(K, -w - 0.03, w + 0.03, H - 0.2, H - 0.12, -w - 0.03, w + 0.03, C.clad);
    span(K, -w - 0.09, w + 0.09, H - 0.12, H, -w - 0.09, w + 0.09, C.stone);
  }
  const all = [B, S, K, Sm, M].map(l => l.splice(0));
  for (let i = 0; i < p.count; i++) {
    const x = (i - (p.count - 1) / 2) * p.spacing;
    all.forEach((l, k) => l.forEach(q => [B, S, K, Sm, M][k].push({ ...q, g: q.g.clone().translate(x, 0, 0) })));
  }
  assemble(
    root,
    [
      ['base', B, MAT],
      ['shaft', S, MAT],
      ['capital', K, MAT],
      ['turned', Sm, SMOOTH],
      ['metal', M, METAL],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: R * 2, h: H, t: R * 2 };
  return root;
}
