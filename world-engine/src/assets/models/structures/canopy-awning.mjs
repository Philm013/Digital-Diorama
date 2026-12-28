/*
 * Canopy & Awning: wall-hung cover for doors, windows and shopfronts: striped awnings, glass on steel arms, bracketed
 * slate hoods, theatre marquee, barrel fabric and tension sails. Attach at Z zero.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addCylinder, addExtrusion, addText, addWire, assemble, BASE, bindPart, box, COLORWAYS, dist, EMIT,
  facet, GLASS, MAT, METAL, moved, span, sweepX, textWidth, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'canopy-awning',
  name: 'Canopy & Awning',
  category: 'Outdoor',
  summary:
    'Wall-hung cover for doors, windows and shopfronts: striped awnings, glass on steel arms, bracketed slate hoods, theatre marquee, barrel fabric and tension sails. Attach at Z zero.',
};
export const VARIANTS = {
  'striped-retract': { label: 'Striped awning', params: { colorway: 'heritage-brick' } },
  'glass-hung': { label: 'Hung glass canopy', params: { type: 'glass', colorway: 'monochrome' } },
  'slate-hood': { label: 'Bracketed slate hood', params: { type: 'hood', width: 1.8, projection: 0.8, colorway: 'cottage' } },
  'theatre-marquee': {
    label: 'Theatre marquee',
    params: { type: 'marquee', width: 5, projection: 1.8, text: 'TONIGHT', colorway: 'heritage-brick' },
  },
  'barrel-fabric': { label: 'Barrel entrance awning', params: { type: 'barrel', width: 1.8, projection: 2.6, colorway: 'coastal' } },
  'dome-awning': { label: 'Dome awning', params: { type: 'dome', width: 1.6, projection: 0.8, colorway: 'mediterranean' } },
  'shade-sail': { label: 'Shade sail', params: { type: 'sail', width: 4, projection: 3.2, colorway: 'desert-adobe' } },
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
    default: 'striped',
    options: ['striped', 'glass', 'hood', 'marquee', 'barrel', 'dome', 'sail'],
    label: 'Type',
    affects: 'geometry',
    describe: 'Type.',
  },
  text: { type: 'text', default: 'OPEN', label: 'Marquee Text', affects: 'geometry', describe: 'Lettering on the marquee face.' },
  width: { type: 'range', default: 3, min: 0.8, max: 10, step: 0.1, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  projection: {
    type: 'range',
    default: 1.2,
    min: 0.4,
    max: 5,
    step: 0.1,
    label: 'Projection (m)',
    affects: 'geometry',
    describe: 'Projection (m).',
  },
  height: {
    type: 'range',
    default: 2.7,
    min: 2.1,
    max: 6,
    step: 0.1,
    label: 'Mounting Height (m)',
    affects: 'geometry',
    describe: 'Mounting Height (m).',
  },
  fabric: {
    type: 'color',
    default: BASE.fabric,
    label: 'Fabric',
    affects: 'colors',
    describe: 'Fabric colour. Leave unset to follow the colorway.',
  },
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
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
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
  },
};
export const rig = { awning: { axis: 'x', range: [0, -55], mode: 'rotate', describe: 'Awning folds up to the wall' } };
export const detach = ['awning', 'frame', 'cover', 'glass'];
export const night = { marquee: { color: '#ffc98a', intensity: 1.5, distance: 7, describe: 'Marquee bulbs and soffit lights.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    D = p.projection,
    Y = p.height,
    w2 = W / 2,
    F = [],
    S = [],
    M = [],
    G = [],
    E = [],
    t = p.type,
    tri = (l, c, ...q) => {
      const v = q.flat(2),
        g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
      l.push({ g, c });
    },
    two = (l, c, a, b, d, e) => {
      tri(l, c, a, b, d, a, d, e);
      tri(l, c, a, d, b, a, e, d);
    };
  const scallop = (l, x0, x1, y, z, c) =>
    addExtrusion(
      l,
      [[x0, 0], ...Array.from({ length: 7 }, (_, q) => [x0 + ((x1 - x0) * q) / 6, -0.12 - 0.07 * Math.sin((Math.PI * q) / 6)]), [x1, 0]],
      0,
      0.01,
      c,
      new THREE.Matrix4().makeTranslation(0, y, z),
    );
  if (t === 'striped') {
    const piv = pivot('awning', [0, Y, 0.06]),
      l = [],
      m = [],
      drop = D * 0.36,
      n = Math.max(2, Math.round(W / 0.26));
    for (let i = 0; i < n; i++) {
      const a = -w2 + (W * i) / n,
        b = -w2 + (W * (i + 1)) / n,
        c = i & 1 ? C.fabric : C.lining;
      two(l, c, [a, -drop, D], [b, -drop, D], [b, 0, 0], [a, 0, 0]);
      scallop(l, a, b, -drop, D, c);
    }
    for (const s of [-1, 1]) {
      tri(l, C.fabric, [s * w2, 0, 0], [s * w2, -drop, D], [s * w2, -drop, 0]);
      tri(l, C.fabric, [s * w2, 0, 0], [s * w2, -drop, 0], [s * w2, -drop, D]);
      addWire(m, [s * (w2 - 0.06), -drop - 0.25, 0], [s * (w2 - 0.06), -drop - 0.02, D - 0.03], C.metal, 0.013);
    }
    addWire(m, [-w2, -drop, D - 0.01], [w2, -drop, D - 0.01], C.metal, 0.016);
    assemble(
      piv,
      [
        ['awning_fabric', l, MAT],
        ['awning_frame', m, METAL],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
    span(S, -w2 - 0.04, w2 + 0.04, Y - 0.02, Y + 0.12, 0, 0.13, C.metal);
  }
  if (t === 'glass') {
    const n = Math.max(2, Math.round(W / 1.2) + 1);
    const sl = 0.12;
    for (let i = 0; i < n; i++) {
      const x = -w2 + 0.12 + ((W - 0.24) * i) / (n - 1);
      addBeam(M, [x, Y, 0], [x, Y + D * sl, D - 0.1], 0.03, 0.09, C.metal);
      addWire(M, [x, Y + D * sl * 0.8 + 0.03, D * 0.8], [x, Y + 0.95, 0], C.metal, 0.011);
      span(M, x - 0.06, x + 0.06, Y - 0.1, Y + 0.08, 0, 0.02, C.metal);
      span(M, x - 0.05, x + 0.05, Y + 0.88, Y + 1.02, 0, 0.02, C.metal);
      if (i < n - 1) {
        const x1 = -w2 + 0.12 + ((W - 0.24) * (i + 1)) / (n - 1),
          a = i ? x + 0.01 : -w2,
          b = i < n - 2 ? x1 - 0.01 : w2;
        G.push({
          g: box(b - a, 0.018, Math.hypot(D, D * sl))
            .rotateX(-Math.atan(sl))
            .translate((a + b) / 2, Y + (D * sl) / 2 + 0.07, D / 2),
          c: C.glass,
        });
      }
      for (const z of [0.2, 0.85]) addCylinder(M, 0.03, 0.03, 0.03, 12, x, Y + D * sl * z + 0.075, D * z, C.metal);
    }
    sweepX(
      M,
      [
        [0, 0],
        [0.09, 0],
        [0.09, 0.06],
        [0.075, 0.06],
        [0.075, 0.012],
        [0, 0.012],
      ],
      -w2,
      w2,
      C.metal,
      Y,
      0.0,
    );
  }
  if (t === 'hood') {
    const X = w2,
      r = D * 0.7;
    facet(
      F,
      S,
      S,
      [
        [-X, Y, D],
        [X, Y, D],
        [X, Y + r, 0],
        [-X, Y + r, 0],
      ],
      'slate',
      [C.roof, C.roof2, C.roof3, C.trim],
      { t: 0.05, deckC: C.trim, soffitC: C.lining, u: 0.8 },
    );
    span(S, -X, X, Y - 0.12, Y - 0.01, D - 0.04, D, C.beam);
    for (const s of [-1, 1]) {
      const x = s * (X - 0.12);
      span(S, x - 0.045, x + 0.045, Y - 0.9, Y + 0.05, 0, 0.09, C.beam);
      span(S, x - 0.045, x + 0.045, Y - 0.1, Y - 0.01, 0.09, D - 0.04, C.beam);
      for (let k = 0; k < 7; k++) {
        const q = e => {
          const a = ((e / 7) * Math.PI) / 2;
          return [x, Y - 0.8 + 0.72 * Math.sin(a), 0.08 + (D - 0.2) * (1 - Math.cos(a))];
        };
        addBeam(S, q(k), q(k + 1.08), 0.07, 0.07, C.beam);
      }
    }
    addWire(F, [-X, Y + r + 0.02, 0.03], [X, Y + r + 0.02, 0.03], C.metal, 0.03);
  }
  if (t === 'marquee') {
    const h = 0.85,
      nose = D * 0.35,
      pl = [
        [-w2, 0],
        [-w2, D - nose],
        [-w2 * 0.45, D],
        [w2 * 0.45, D],
        [w2, D - nose],
        [w2, 0],
      ],
      lay = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    addExtrusion(S, pl, -Y - h, -Y, C.fabric, lay);
    for (const [o, y, hh] of [
      [0.05, Y - 0.05, 0.1],
      [0.05, Y + h - 0.05, 0.12],
    ])
      addExtrusion(
        S,
        pl.map(([x, z]) => [x * (1 + o / w2), z ? z + o : 0]),
        -y - hh,
        -y,
        C.trim,
        lay,
      );
    for (let i = 0; i < pl.length - 1; i++) {
      const [a, b] = [pl[i], pl[i + 1]],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        ux = (b[0] - a[0]) / L,
        uz = (b[1] - a[1]) / L,
        n = Math.round(L / 0.16);
      for (let k = 0; k <= n; k++)
        for (const y of [Y + 0.0, Y + h + 0.01])
          addBlob(E, 0.026, 1, a[0] + (ux * L * k) / n + uz * -0.06, y, a[1] + (uz * L * k) / n + ux * 0.06, C.glow);
      if (L > 0.4) {
        const k = [F.length, S.length],
          m = new THREE.Matrix4().makeRotationY(-Math.atan2(uz, ux)).setPosition(a[0], 0, a[1]);
        span(F, 0.1, L - 0.1, Y + 0.12, Y + h - 0.12, 0, 0.02, C.lining);
        if (i === 2) {
          const s = Math.min(0.42, (L - 0.4) / Math.max(1, textWidth(p.text, 1)));
          addText(F, p.text, s, L / 2, Y + h / 2 - s / 2, 0.03, C.fabric, 0.025, 0.17);
        } else if (i === 1 || i === 3)
          for (let q = 0; q < 3; q++)
            span(F, 0.2, L * (0.85 - q * 0.12), Y + h - 0.28 - q * 0.17, Y + h - 0.24 - q * 0.17, 0.02, 0.026, C.frame);
        moved(F, m, k[0]);
      }
    }
    for (let i = 0; i < W * 3; i++)
      for (let j = 0; j < 3; j++) {
        const x = -w2 * 0.85 + (W * 0.85 * i) / (W * 3 - 1);
        addCylinder(E, 0.035, 0.035, 0.02, 10, x, Y - 0.052, D * (0.18 + j * 0.24), C.glow);
      }
    for (const s of [-1, 1]) addWire(M, [s * w2 * 0.6, Y + h, D * 0.6], [s * w2 * 0.6, Y + h + D * 0.55, 0], C.metal, 0.016);
  }
  if (t === 'barrel' || t === 'dome') {
    const N = 12,
      r = w2,
      rise = r * 0.8;
    if (t === 'barrel') {
      const pt = i => {
          const a = (Math.PI * i) / N;
          return [r * Math.cos(a), Y + rise * Math.sin(a)];
        },
        seg = Math.max(2, Math.round(D / 0.5));
      for (let i = 0; i < N; i++) {
        const [xa, ya] = pt(i),
          [xb, yb] = pt(i + 1);
        two(F, i & 1 ? C.fabric : C.lining, [xa, ya, D], [xa, ya, 0], [xb, yb, 0], [xb, yb, D]);
        two(F, C.fabric, [xa, ya, D], [xb, yb, D], [0, Y, D - 0.0], [0, Y, D]);
      }
      for (let j = 0; j <= seg; j++)
        for (let i = 0; i < N; i++)
          addWire(
            M,
            [pt(i)[0] * 0.985, pt(i)[1] - 0.01, (D * j) / seg],
            [pt(i + 1)[0] * 0.985, pt(i + 1)[1] - 0.01, (D * j) / seg],
            C.metal,
            0.012,
            6,
          );
      for (const s of [-1, 1]) {
        const n = Math.round(D / 0.25);
        for (let i = 0; i < n; i++) {
          const k = F.length;
          scallop(F, (D * i) / n, (D * (i + 1)) / n, 0, 0, i & 1 ? C.fabric : C.lining);
          moved(F, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(s * r, Y, 0), k);
        }
        addWire(M, [s * (r - 0.03), 0, D - 0.05], [s * (r - 0.03), Y, D - 0.05], C.metal, 0.025, 12);
      }
      const n2 = Math.round(W / 0.25);
      for (let i = 0; i < n2; i++) scallop(F, -r + (W * i) / n2, -r + (W * (i + 1)) / n2, Y, D, i & 1 ? C.fabric : C.lining);
    } else {
      const M2 = 6,
        pt = (i, j) => {
          const a = (Math.PI * i) / N,
            b = ((Math.PI / 2) * j) / M2;
          return [r * Math.cos(a) * Math.cos(b), Y + rise * Math.sin(b), D * Math.sin(a) * Math.cos(b)];
        };
      for (let i = 0; i < N; i++)
        for (let j = 0; j < M2; j++) two(F, i & 1 ? C.fabric : C.lining, pt(i + 1, j), pt(i, j), pt(i, j + 1), pt(i + 1, j + 1));
      for (let i = 0; i < N; i++) {
        const a = pt(i, 0),
          b = pt(i + 1, 0),
          L = dist(a, b),
          k = F.length;
        scallop(F, 0, L, 0, 0, i & 1 ? C.fabric : C.lining);
        moved(F, new THREE.Matrix4().makeRotationY(-Math.atan2(b[2] - a[2], b[0] - a[0])).setPosition(a[0], Y, a[2]), k);
        addWire(M, a, b, C.metal, 0.012, 6);
      }
    }
  }
  if (t === 'sail') {
    const c = [
        [-w2, Y + 0.7, 0.05],
        [w2, Y - 0.1, 0.05],
        [w2 * 0.95, Y + 0.5, D],
        [-w2 * 0.95, Y - 0.25, D],
      ],
      N = 10,
      pt = (u, v) => {
        const e = 1 - 0.13 * Math.sin(Math.PI * u) * Math.abs(2 * v - 1) ** 2,
          f = 1 - 0.13 * Math.sin(Math.PI * v) * Math.abs(2 * u - 1) ** 2,
          U = 0.5 + (u - 0.5) * f,
          V = 0.5 + (v - 0.5) * e;
        return [0, 1, 2].map(i => (c[0][i] * (1 - U) + c[1][i] * U) * (1 - V) + (c[3][i] * (1 - U) + c[2][i] * U) * V);
      };
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++)
        two(F, C.fabric, pt(i / N, (j + 1) / N), pt((i + 1) / N, (j + 1) / N), pt((i + 1) / N, j / N), pt(i / N, j / N));
    for (const q of [c[2], c[3]]) {
      const o = [q[0] * 1.12, q[1] + 0.12, q[2] * 1.08];
      addWire(M, q, o, C.metal, 0.012);
      addWire(M, [o[0] * 1.03, 0, o[2] * 1.04], [o[0], o[1] + 0.08, o[2]], C.metal, 0.05, 14);
      addCylinder(M, 0.16, 0.16, 0.02, 18, o[0] * 1.03, 0.01, o[2] * 1.04, C.metal);
    }
    for (const q of [c[0], c[1]]) {
      addWire(M, q, [q[0] * 1.05, q[1], 0], C.metal, 0.012);
      span(M, q[0] * 1.05 - 0.07, q[0] * 1.05 + 0.07, q[1] - 0.09, q[1] + 0.09, 0, 0.02, C.metal);
    }
  }
  assemble(
    root,
    [
      ['cover', F, MAT],
      ['frame', S, MAT],
      ['metalwork', M, METAL],
      ['glass', G, GLASS],
      ['bulbs', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: Y, t: D };
  return root;
}
