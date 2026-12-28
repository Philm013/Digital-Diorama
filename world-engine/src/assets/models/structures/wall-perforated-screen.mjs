/*
 * Perforated Screen: screens you can see and breathe through: breeze blocks, hit-and-miss brick, jali, timber
 * lattice, woven slats and fins. Every hole is a real hole.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addCylinder, addExtrusion, areaOf, assemble, BASE, bindPart, box, clipTo, COLORWAYS, core, MAT, prism, rectPoly,
  span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-perforated-screen',
  name: 'Perforated Screen',
  category: 'Walls',
  summary:
    'Screens you can see and breathe through: breeze blocks, hit-and-miss brick, jali, timber lattice, woven slats and fins. Every hole is a real hole.',
};
export const VARIANTS = {
  'breeze-circle': { label: 'Breeze block, circle', params: {} },
  'breeze-petal': { label: 'Breeze block, petal', params: { pattern: 'petal', colorway: 'limestone' } },
  'breeze-diamond': { label: 'Breeze block, diamond', params: { pattern: 'diamond', colorway: 'coastal' } },
  'breeze-cross': { label: 'Breeze block, cross', params: { pattern: 'cross', colorway: 'monochrome' } },
  'breeze-triangle': { label: 'Breeze block, pinwheel', params: { pattern: 'triangles', colorway: 'desert-adobe' } },
  'jali-hex': { label: 'Hexagonal jali', params: { pattern: 'hex', cell: 0.24, thickness: 0.1, colorway: 'limestone' } },
  'jali-star': { label: 'Star jali', params: { pattern: 'star', cell: 0.36, thickness: 0.1, colorway: 'desert-adobe' } },
  'hit-and-miss': { label: 'Hit-and-miss brick', params: { pattern: 'hitAndMiss', thickness: 0.11, colorway: 'heritage-brick' } },
  'twisted-brick': { label: 'Rotated brick', params: { pattern: 'twistedBrick', thickness: 0.16, colorway: 'industrial-loft' } },
  'timber-lattice': { label: 'Diagonal lattice', params: { pattern: 'lattice', cell: 0.2, thickness: 0.06, colorway: 'coastal' } },
  'woven-slats': { label: 'Woven slats', params: { pattern: 'woven', cell: 0.5, thickness: 0.08, colorway: 'forest-cabin' } },
  'vertical-fins': { label: 'Rippling fins', params: { pattern: 'fins', cell: 0.14, thickness: 0.3, width: 5, colorway: 'nordic-timber' } },
  'horizontal-louvre': { label: 'Horizontal blades', params: { pattern: 'blades', cell: 0.16, thickness: 0.12, colorway: 'monochrome' } },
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
  pattern: {
    type: 'choice',
    default: 'circle',
    options: [
      'circle',
      'petal',
      'diamond',
      'cross',
      'triangles',
      'hex',
      'star',
      'hitAndMiss',
      'twistedBrick',
      'lattice',
      'woven',
      'fins',
      'blades',
    ],
    label: 'Pattern',
    affects: 'geometry',
    describe: 'Pattern.',
  },
  border: {
    type: 'choice',
    default: 'frame',
    options: ['none', 'frame', 'coping'],
    label: 'Border',
    affects: 'geometry',
    describe: 'Border.',
  },
  width: { type: 'range', default: 3, min: 1, max: 12, step: 0.25, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: { type: 'range', default: 2.4, min: 0.6, max: 8, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  thickness: {
    type: 'range',
    default: 0.14,
    min: 0.04,
    max: 0.4,
    step: 0.01,
    label: 'Thickness (m)',
    affects: 'geometry',
    describe: 'Thickness (m).',
  },
  cell: {
    type: 'range',
    default: 0.3,
    min: 0.12,
    max: 0.8,
    step: 0.02,
    label: 'Cell Size (m)',
    affects: 'geometry',
    describe: 'Repeat size. The count adjusts so cells fit whole.',
  },
  openness: {
    type: 'range',
    default: 0.72,
    min: 0.4,
    max: 0.9,
    step: 0.02,
    label: 'Openness',
    affects: 'geometry',
    describe: 'Hole size within each cell.',
  },
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
  },
  trim: {
    type: 'color',
    default: BASE.trim,
    label: 'Trim',
    affects: 'colors',
    describe: 'Trim colour. Leave unset to follow the colorway.',
  },
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
  },
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
  },
  metal: {
    type: 'color',
    default: BASE.metal,
    label: 'Metal',
    affects: 'colors',
    describe: 'Metal colour. Leave unset to follow the colorway.',
  },
};
export const rig = { blades: { axis: 'x', range: [0, 70], mode: 'rotate', describe: 'Horizontal blades tilt shut' } };
export const detach = ['blades', 'screen', 'border'];
export const night = {
  behind: { color: '#ffd9a0', intensity: 1.2, distance: 6, describe: 'Light behind the screen throws the pattern forward.' },
};
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const b = p.border === 'frame' ? 0.09 : 0,
    W = p.width - 2 * b,
    H = p.height - b - (p.border === 'none' ? 0 : 0.09),
    y00 = b,
    T = p.thickness,
    S = [],
    B = [],
    tones = [C.clad, C.clad, C.clad2, C.clad3],
    o = p.openness;
  const nx = Math.max(1, Math.round(W / p.cell)),
    ny = Math.max(1, Math.round(H / p.cell)),
    sx = W / nx,
    sy = H / ny,
    reg = (n, r, cx, cy, a0 = 0, ky = 1) =>
      Array.from({ length: n }, (_, i) => {
        const a = a0 + (i * 2 * Math.PI) / n;
        return [cx + r * Math.cos(a), cy + r * Math.sin(a) * ky];
      });
  const quarter = (x, y, r, a0) => {
    const out = [[x, y]];
    for (let i = 0; i <= 5; i++) {
      const a = a0 + (i * Math.PI) / 10;
      out.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
    }
    return out;
  };
  const HOLES = {
    circle: (x, y) => [reg(16, (Math.min(sx, sy) / 2) * (0.25 + o * 0.85), x + sx / 2, y + sy / 2)],
    petal: (x, y) => {
      const g = 0.05 * sx,
        r = Math.min(sx, sy) * o * 0.62;
      return [
        quarter(x + g, y + g, r, 0),
        quarter(x + sx - g, y + g, r, Math.PI / 2),
        quarter(x + sx - g, y + sy - g, r, Math.PI),
        quarter(x + g, y + sy - g, r, -Math.PI / 2),
      ];
    },
    diamond: (x, y) => {
      const k = o * 0.52,
        cx = x + sx / 2,
        cy = y + sy / 2,
        e = 0.06 * sx,
        t = 0.5 * sx - k * sx * 0.72;
      return [
        [
          [cx, cy - sy * k * 0.72],
          [cx + sx * k * 0.72, cy],
          [cx, cy + sy * k * 0.72],
          [cx - sx * k * 0.72, cy],
        ],
        ...[
          [0, 0, 1, 1],
          [1, 0, -1, 1],
          [1, 1, -1, -1],
          [0, 1, 1, -1],
        ].map(([i, j, u, v]) => {
          const px = x + i * sx + u * e,
            py = y + j * sy + v * e,
            l = Math.max(0.02, t * 1.3),
            tri = [
              [px, py],
              [px + u * l, py],
              [px, py + v * l],
            ];
          return areaOf(tri) < 0 ? tri.reverse() : tri;
        }),
      ];
    },
    cross: (x, y) => {
      const g = (1 - o) * 0.24 * sx + 0.008,
        w = (sx - 3 * g) / 2,
        h = (sy - 3 * g) / 2;
      return [0, 1].flatMap(i =>
        [0, 1].map(j => rectPoly(x + g + i * (w + g), x + g + i * (w + g) + w, y + g + j * (h + g), y + g + j * (h + g) + h)),
      );
    },
    triangles: (x, y, i, j) => {
      const g = (1 - o) * 0.2 * sx + 0.01,
        q = rectPoly(x + g, x + sx - g, y + g, y + sy - g),
        k = g * 0.8;
      return (i + j) & 1
        ? [
            [[q[0][0], q[0][1] + k], [q[2][0] - k, q[2][1]], q[3]],
            [[q[0][0] + k, q[0][1]], q[1], [q[2][0], q[2][1] - k]],
          ]
        : [
            [q[0], [q[1][0] - k, q[1][1]], [q[3][0], q[3][1] - k]],
            [[q[1][0], q[1][1] + k], q[2], [q[3][0] + k, q[3][1]]],
          ];
    },
    star: (x, y) => {
      const cx = x + sx / 2,
        cy = y + sy / 2,
        r = (Math.min(sx, sy) / 2) * (0.3 + o * 0.35);
      return [
        reg(8, r, cx, cy, Math.PI / 8),
        ...Array.from({ length: 4 }, (_, i) => {
          const a = Math.PI / 4 + (i * Math.PI) / 2;
          const k = Math.min(sx, sy) * 0.57;
          return reg(4, sx * 0.13 * o * 1.2, cx + k * Math.cos(a) * 0.98, cy + k * Math.sin(a) * 0.98, 0);
        })
          .map(h => clipTo(h, rectPoly(x + 0.008, x + sx - 0.008, y + 0.008, y + sy - 0.008)))
          .filter(Boolean),
        ...Array.from({ length: 4 }, (_, i) => {
          const a = (i * Math.PI) / 2;
          const h = reg(3, sx * 0.09 * o, cx + sx * 0.41 * Math.cos(a), cy + sy * 0.41 * Math.sin(a), a);
          return h;
        }),
      ];
    },
  };
  const y0 = y00;
  if (HOLES[p.pattern])
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const x = -W / 2 + i * sx,
          y = y0 + j * sy;
        core(
          S,
          [rectPoly(x + 0.002, x + sx - 0.002, y + 0.002, y + sy - 0.002)],
          HOLES[p.pattern](x, y, i, j),
          -T / 2,
          T / 2,
          tones[(i * 7 + j * 5) % 4],
        );
      }
  if (p.pattern === 'hex') {
    const r = p.cell / 2,
      w = r * Math.sqrt(3),
      panel = rectPoly(-W / 2, W / 2, y0, y0 + H),
      hs = [];
    for (let j = -1; j * r * 1.5 < H + r; j++)
      for (let i = Math.floor(-W / 2 / w) - 1; i * w < W / 2 + w; i++) {
        const cx = i * w + (j & 1 ? w / 2 : 0),
          cy = y0 + j * r * 1.5 + r * 0.5,
          cell = clipTo(reg(6, r + 0.0005, cx, cy, Math.PI / 6), panel);
        if (!cell) continue;
        const h = clipTo(
          reg(6, r * (0.35 + o * 0.6), cx, cy, Math.PI / 6),
          rectPoly(-W / 2 + 0.01, W / 2 - 0.01, y0 + 0.01, y0 + H - 0.01),
        );
        core(S, [cell], h ? [h] : [], -T / 2, T / 2, tones[(i * 3 + j * 5 + 90) % 4]);
      }
    void hs;
  }
  if (p.pattern === 'hitAndMiss' || p.pattern === 'twistedBrick') {
    const bl = 0.25,
      gap = p.pattern === 'hitAndMiss' ? 0.3 * o * 0.5 : 0.02,
      bh = H / Math.round(H / 0.083),
      step = p.pattern === 'hitAndMiss' ? bl + gap : 0.24,
      n = Math.floor(H / bh + 0.01),
      m = Math.ceil(W / step) + 1;
    for (let j = 0; j < n; j++)
      for (let i = 0; i <= m; i++) {
        const x = -W / 2 + (i - (j & 1 ? 0.5 : 0)) * step + (p.pattern === 'twistedBrick' ? 0.12 : 0),
          c = tones[(i * 5 + j * 3) % 4];
        if (p.pattern === 'hitAndMiss') {
          const a = Math.max(-W / 2, x),
            e = Math.min(W / 2, x + bl);
          if (e - a > 0.03) span(S, a, e, y0 + j * bh + 0.004, y0 + (j + 1) * bh - 0.004, -T / 2, T / 2, c);
        } else if (x > -W / 2 + 0.06 && x < W / 2 - 0.06) {
          const wob = Math.sin(i * 0.55 + j * 0.16) * 0.7;
          S.push({
            g: box(0.2, bh - 0.006, 0.1)
              .rotateY(wob)
              .translate(x, y0 + (j + 0.5) * bh, 0),
            c,
          });
        }
      }
  }
  if (p.pattern === 'lattice') {
    const L = W + H,
      w = p.cell * (1 - o) * 0.34,
      panel = rectPoly(-W / 2, W / 2, y0, y0 + H);
    [1, -1].forEach((d, k) => {
      for (let i = -Math.ceil(L / p.cell); i < L / p.cell; i++) {
        const x = i * p.cell * Math.SQRT2 * 0.75,
          a = [x - L, y0 + H / 2 - d * L],
          e = [x + L, y0 + H / 2 + d * L],
          q = [
            [a[0] + w, a[1] - d * w],
            [e[0] + w, e[1] - d * w],
            [e[0] - w, e[1] + d * w],
            [a[0] - w, a[1] + d * w],
          ],
          c = clipTo(areaOf(q) < 0 ? q.reverse() : q, panel);
        if (c) prism(S, c, k ? 0 : (-T / 2) * 0.7, k ? (T / 2) * 0.7 : 0, k ? C.clad : C.clad2);
      }
    });
  }
  if (p.pattern === 'woven') {
    const rows = Math.round(H / 0.11),
      posts = Math.max(2, Math.round(W / p.cell)),
      rh = H / rows;
    for (let i = 0; i <= posts; i++) addCylinder(S, 0.018, 0.018, H, 8, -W / 2 + 0.02 + ((W - 0.04) * i) / posts, y0 + H / 2, 0, C.trim);
    for (let j = 0; j < rows; j++) {
      const N = posts * 6,
        d = j & 1 ? 1 : -1,
        z = i => d * 0.032 * Math.cos((i / 6) * Math.PI);
      for (let i = 0; i < N; i++) {
        const a = -W / 2 + (W * i) / N,
          e = -W / 2 + (W * (i + 1)) / N,
          z0 = z(i),
          z1 = z(i + 1);
        const f = x => z0 + ((z1 - z0) * (x - a)) / (e - a);
        const y = y0 + j * rh + rh * (1 - o) * 0.5,
          y1 = y0 + (j + 1) * rh - 0.004;
        const v = [],
          P = (x, yy, zz) => [x, yy, zz],
          quad = (q0, q1, q2, q3) => v.push(...q0, ...q1, ...q2, ...q0, ...q2, ...q3),
          h = 0.007;
        quad(P(a, y, f(a) + h), P(e, y, f(e) + h), P(e, y1, f(e) + h), P(a, y1, f(a) + h));
        quad(P(e, y, f(e) - h), P(a, y, f(a) - h), P(a, y1, f(a) - h), P(e, y1, f(e) - h));
        quad(P(a, y1, f(a) + h), P(e, y1, f(e) + h), P(e, y1, f(e) - h), P(a, y1, f(a) - h));
        quad(P(a, y, f(a) - h), P(e, y, f(e) - h), P(e, y, f(e) + h), P(a, y, f(a) + h));
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
        S.push({ g, c: tones[(j * 3) % 4] });
      }
    }
  }
  if (p.pattern === 'fins')
    for (let i = 0; i < nx; i++) {
      const x = -W / 2 + (i + 0.5) * sx,
        N = 14,
        pr = [];
      for (let j = 0; j <= N; j++) {
        const y = y0 + (H * j) / N;
        pr.push([T * (0.32 + 0.18 * Math.sin((j / N) * Math.PI * 2 + i * 0.33)), y]);
      }
      const v = pr.concat([
        [-T / 2, y0 + H],
        [-T / 2, y0],
      ]);
      addExtrusion(S, v, -0.014, 0.014, tones[i % 4], new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, 0, 0));
    }
  if (p.pattern === 'blades')
    for (let j = 0; j < ny; j++) {
      const piv = pivot('blades', [0, y0 + (j + 0.5) * sy, 0], rig.blades, j),
        l = [];
      l.push({ g: new THREE.CylinderGeometry(0.5, 0.5, W - 0.01, 10).rotateZ(Math.PI / 2).scale(1, 0.022, T), c: tones[0] });
      assemble(piv, [['blade', l, MAT]], p.mergeForProduction);
      root.add(piv);
    }
  if (p.border !== 'none') {
    const w = p.width / 2,
      t = T / 2 + 0.025;
    if (p.border === 'frame') {
      span(B, -w, w, 0, b, -t, t, C.trim);
      for (const s of [-1, 1]) span(B, Math.min(s * w, s * (w - b)), Math.max(s * w, s * (w - b)), b, b + H, -t, t, C.trim);
    }
    span(B, -w - (b ? 0 : 0.04), w + (b ? 0 : 0.04), y0 + H, y0 + H + 0.09, -t - (b ? 0 : 0.03), t + (b ? 0 : 0.03), C.trim);
  }
  assemble(
    root,
    [
      ['screen', S, MAT],
      ['border', B, MAT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: p.width, h: p.height, t: T };
  return root;
}
