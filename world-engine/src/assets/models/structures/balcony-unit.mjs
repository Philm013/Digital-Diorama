/*
 * Balcony: balconies that hang from a facade: Juliet, cantilever slab, stone on corbels, timber loggia, steel with
 * tension rods, curved iron and a covered box. Deck level is at zero.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addCylinder, addExtrusion, addLathe, addTube, addWire, assemble, BASE, bindPart, box, COLORWAYS,
  core, GLASS, MAT, METAL, moved, openingPoly, rectPoly, rng, seam, SMOOTH, spaced, span, stout, sweepX, zonesFor,
} from './kit.mjs';
import { addClimber, addPlant } from './lib/green.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'balcony-unit',
  name: 'Balcony',
  category: 'Outdoor',
  summary:
    'Balconies that hang from a facade: Juliet, cantilever slab, stone on corbels, timber loggia, steel with tension rods, curved iron and a covered box. Deck level is at zero.',
};
export const VARIANTS = {
  'steel-hung': { label: 'Steel with tension rods', params: { colorway: 'industrial-loft' } },
  juliet: { label: 'Juliet', params: { type: 'juliet', colorway: 'monochrome' } },
  'glass-cantilever': { label: 'Glass cantilever', params: { type: 'cantilever', rail: 'glass', colorway: 'coastal' } },
  'stone-corbel': { label: 'Stone on corbels', params: { type: 'corbelled', rail: 'stone', colorway: 'limestone' } },
  'alpine-timber': { label: 'Alpine timber', params: { type: 'timber', rail: 'boards', planters: true, width: 4, colorway: 'cottage' } },
  'curved-iron': { label: 'Curved iron', params: { type: 'curved', rail: 'iron', colorway: 'monochrome' } },
  'covered-box': { label: 'Covered loggia', params: { type: 'covered', rail: 'slats', colorway: 'nordic-timber' } },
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
    default: 'steel',
    options: ['juliet', 'steel', 'cantilever', 'corbelled', 'timber', 'curved', 'covered'],
    label: 'Type',
    affects: 'geometry',
    describe: 'Type.',
  },
  rail: {
    type: 'choice',
    default: 'bars',
    options: ['bars', 'glass', 'stone', 'boards', 'iron', 'slats'],
    label: 'Rail',
    affects: 'geometry',
    describe: 'Rail.',
  },
  width: { type: 'range', default: 2.8, min: 0.9, max: 10, step: 0.1, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  depth: { type: 'range', default: 1.3, min: 0.6, max: 3, step: 0.1, label: 'Depth (m)', affects: 'geometry', describe: 'Depth (m).' },
  height: {
    type: 'range',
    default: 1.1,
    min: 0.9,
    max: 1.3,
    step: 0.05,
    label: 'Rail Height (m)',
    affects: 'geometry',
    describe: 'Rail Height (m).',
  },
  planters: { type: 'toggle', default: false, label: 'Planters', affects: 'geometry', describe: 'Planters.' },
  seed: { type: 'range', default: 1, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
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
  leaf: {
    type: 'color',
    default: BASE.leaf,
    label: 'Foliage',
    affects: 'colors',
    describe: 'Foliage colour. Leave unset to follow the colorway.',
  },
  soil: {
    type: 'color',
    default: BASE.soil,
    label: 'Soil',
    affects: 'colors',
    describe: 'Soil colour. Leave unset to follow the colorway.',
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
};
export const rig = {};
export const detach = ['deck', 'support', 'rail', 'glass', 'planters'];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const t = p.type,
    W = p.width,
    D = t === 'juliet' ? 0.16 : p.depth,
    w2 = W / 2,
    H = p.height,
    De = [],
    S = [],
    Rl = [],
    M = [],
    G = [],
    Sm = [],
    Pl = [],
    th = t === 'corbelled' || t === 'curved' ? 0.16 : 0.12;
  const plan =
    t === 'curved'
      ? Array.from({ length: 17 }, (_, i) => {
          const a = (Math.PI * i) / 16;
          return [-w2 * Math.cos(a), D * Math.sin(a) ** 0.75];
        })
      : [
          [-w2, 0],
          [-w2, D],
          [w2, D],
          [w2, 0],
        ];
  const lay = new THREE.Matrix4().makeRotationX(Math.PI / 2),
    slab = (l, o, y, h, c) =>
      addExtrusion(
        l,
        plan.map(([x, z]) => [x * (1 + o / w2), z ? z + o : 0]),
        -y - h,
        -y,
        c,
        lay,
      );
  if (t !== 'juliet') {
    if (t === 'timber' || t === 'steel' || t === 'covered') {
      const n = Math.round(D / 0.13);
      for (let i = 0; i < n; i++)
        span(De, -w2, w2, -0.03, 0, (D * i) / n + seam(0.004), (D * (i + 1)) / n - seam(0.004), [C.floor, C.floor2, C.floor3][i % 3]);
    } else {
      slab(De, 0, -0.03, 0.03, C.stone);
      slab(S, 0, -th, th - 0.03, t === 'cantilever' ? C.lining : C.stone);
      if (t !== 'cantilever') {
        slab(S, 0.05, -0.07, 0.05, C.stone);
        slab(S, -0.04, -th - 0.05, 0.05, C.stone2);
      }
    }
  }
  if (t === 'steel') {
    for (const [a, b, z0, z1] of [
      [-w2, w2, D - 0.06, D],
      [-w2, w2, 0, 0.06],
    ])
      span(M, a, b, -0.17, -0.03, z0, z1, C.metal);
    for (const x of [-w2, w2 - 0.06]) span(M, x, x + 0.06, -0.17, -0.03, 0, D, C.metal);
    for (const s of [-1, 1]) {
      addWire(M, [s * (w2 - 0.03), -0.05, D - 0.05], [s * (w2 - 0.03), 2.0, 0.02], C.metal, 0.014);
      span(M, s * (w2 - 0.03) - 0.06, s * (w2 - 0.03) + 0.06, 1.92, 2.08, 0, 0.03, C.metal);
      addWire(M, [s * (w2 - 0.03), 0.95, D * 0.49], [s * (w2 - 0.03), 1.1, D * 0.42], C.metal, 0.026);
    }
  }
  if (t === 'timber' || t === 'covered') {
    const n = Math.max(2, Math.round(W / 1.1));
    for (let i = 0; i <= n; i++) {
      const x = THREE.MathUtils.clamp(-w2 + (W * i) / n, -w2 + 0.06, w2 - 0.06);
      addExtrusion(
        S,
        [
          [0, 0],
          [D - 0.06, 0],
          [D + 0.04, 0.06],
          [D + 0.06, 0.15],
          [0, 0.15],
        ],
        -0.055,
        0.055,
        C.beam,
        new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, -0.18, 0),
      );
      if (i % 1 === 0) {
        for (let k = 0; k < 6; k++) {
          const q = e => {
            const a = ((e / 6) * Math.PI) / 2;
            return [x, -0.8 + 0.66 * Math.sin(a) ** 1, 0.03 + D * 0.62 * (1 - Math.cos(a))];
          };
          addBeam(S, q(k), q(k + 1.1), 0.09, 0.09, C.beam);
        }
      }
    }
  }
  if (t === 'corbelled' || t === 'curved') {
    const n = Math.max(2, Math.round(W / 0.95)),
      dd = t === 'curved' ? 0.62 : 0.88;
    for (let i = 0; i < n; i++) {
      const x = -w2 + (W * (i + 0.5)) / n,
        e = dd * D * (t === 'curved' ? Math.sqrt(Math.max(0.25, 1 - (x / w2) ** 2)) : 1),
        pr = [
          [0, -0.62],
          [0.06, -0.62],
          [0.1, -0.5],
          [0.12, -0.36],
        ];
      for (let k = 0; k <= 7; k++) {
        const a = ((k / 7) * Math.PI) / 2;
        pr.push([0.12 + (e - 0.12) * Math.sin(a), -0.36 + 0.24 * (1 - Math.cos(a))]);
      }
      pr.push([e, -0.02], [0, -0.02]);
      addExtrusion(S, pr, -0.1, 0.1, C.stone2, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, -th - 0.03, 0));
      addCylinder(Sm, 0.075, 0.075, 0.22, 14, x, -th - 0.55, 0.11, C.stone, 0, 0, Math.PI / 2);
    }
  }
  if (t === 'covered') {
    for (const s of [-1, 1]) {
      const x = s * (w2 - 0.05);
      span(S, x - 0.05, x + 0.05, 0, 2.45, D - 0.1, D, C.beam);
      span(S, x - 0.05, x + 0.05, 0, 2.45, 0, 0.1, C.beam);
      for (let i = 0; i < Math.round(D / 0.12); i++)
        if (s < 0) span(S, x - 0.012, x + 0.012, 0.1, 2.45, 0.14 + i * 0.12, 0.18 + i * 0.12, C.trim);
    }
    span(S, -w2 - 0.1, w2 + 0.1, 2.45, 2.6, 0, D + 0.15, C.trim);
    span(S, -w2 - 0.12, w2 + 0.12, 2.6, 2.63, 0, D + 0.17, C.metal);
  }
  // Rail follows the plan edge by edge.
  const inn = plan.map(([x, z]) => [x * (1 - 0.05 / w2), Math.max(t === 'juliet' ? 0 : 0, z - (z ? 0.05 : 0))]);
  for (let i = 0; i < inn.length - 1; i++) {
    const [a, b] = [inn[i], inn[i + 1]],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.03) continue;
    const m = new THREE.Matrix4().makeRotationY(-Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition(a[0], 0, a[1]),
      ls = [Rl, M, G, Sm],
      k = ls.map(l => l.length),
      r = p.rail,
      short = t === 'curved';
    if (r === 'bars' || r === 'iron') {
      for (const y of [0.07, H - 0.02]) span(M, 0, L, y, y + 2 * stout(0.015), -stout(0.018), stout(0.018), C.metal);
      const n = Math.max(1, Math.round(L / spaced(0.11)));
      for (let q = 0; q <= n; q++) {
        const x = (L * q) / n;
        r === 'iron'
          ? addTube(
              M,
              [
                [x, 0.08, 0],
                [x, 0.25, 0.07],
                [x, 0.5, 0.05],
                [x, 0.7, 0],
                [x, H, 0],
              ],
              0.008,
              C.metal,
              6,
              4,
            )
          : addWire(M, [x, 0.08, 0], [x, H, 0], C.metal, stout(0.008), 6);
      }
    }
    if (r === 'glass') {
      G.push({ g: box(L - 0.02, H - 0.1, 0.014, L / 2, 0.02 + (H - 0.1) / 2, 0), c: C.glass });
      span(M, 0, L, -0.1, 0.05, 0.01, 0.035, C.metal);
      span(M, 0, L, H - 0.05 - 2 * stout(0.015), H - 0.05, -stout(0.02), stout(0.02), C.metal);
    }
    if (r === 'stone') {
      span(Rl, 0, L, 0, 0.12, -0.12, 0.08, C.stone);
      span(Rl, -0.02, L + 0.02, H - 0.15, H - 0.02, -0.14, 0.1, C.stone);
      const n = Math.max(1, Math.round(L / 0.24));
      for (let q = 0; q < n; q++)
        addLathe(
          Sm,
          [
            [0.055, 0],
            [0.055, 0.06],
            [0.034, 0.1],
            [0.07, 0.26],
            [0.062, 0.36],
            [0.03, 0.58],
            [0.05, 0.74],
            [0.055, H - 0.27],
          ],
          12,
          (L * (q + 0.5)) / n,
          0.12,
          -0.02,
          C.stone,
        );
      if (!short)
        for (const x of [0, L]) {
          span(Rl, x - 0.13, x + 0.13, 0, H, -0.13, 0.11, C.stone);
          span(Rl, x - 0.16, x + 0.16, H, H + 0.06, -0.16, 0.14, C.stone);
        }
    }
    if (r === 'boards') {
      span(Rl, 0, L, H - 0.05, H, -0.05, 0.05, C.beam);
      span(Rl, 0, L, 0.2, 0.27, -0.03, 0, C.beam);
      const n = Math.max(1, Math.round(L / 0.16));
      for (let q = 0; q < n; q++) {
        const x0 = (L * q) / n + 0.008,
          x1 = (L * (q + 1)) / n - 0.008,
          c = (x0 + x1) / 2,
          w = x1 - x0;
        const o = [rectPoly(x0, x1, 0.03, H - 0.05)],
          holes =
            L > 0.5
              ? [openingPoly('circle', c, w * 0.42, H * 0.62, H * 0.62 + w * 0.42), rectPoly(c - w * 0.09, c + w * 0.09, H * 0.44, H * 0.6)]
              : [];
        core(Rl, o, holes, 0, 0.022, [C.floor, C.floor2, C.floor3][q % 3]);
      }
    }
    if (r === 'slats') {
      const n = 8;
      for (let q = 0; q < n; q++)
        span(Rl, 0, L, 0.06 + ((H - 0.1) * q) / n, 0.06 + ((H - 0.1) * (q + 1)) / n - 0.03, -0.012, 0.012, C.trim);
      span(Rl, 0, L, H - 0.04, H, -0.04, 0.04, C.beam);
    }
    if (!short && r !== 'stone')
      for (const x of [0, L])
        if (r === 'boards' || r === 'slats') span(Rl, x - 0.04, x + 0.04, 0, H + 0.02, -0.04, 0.04, C.beam);
        else span(M, x - 0.02, x + 0.02, 0, H, -0.02, 0.02, C.metal);
    ls.forEach((l, q) => moved(l, m, k[q]));
  }
  if (p.planters) {
    const r = rng(p.seed),
      z = D + 0.06;
    sweepX(
      Pl,
      [
        [0, 0],
        [0.17, 0],
        [0.21, 0.19],
        [0, 0.19],
      ],
      -w2 + 0.1,
      w2 - 0.1,
      C.beam,
      H - 0.35,
      z - 0.05,
    );
    span(Pl, -w2 + 0.12, w2 - 0.12, H - 0.18, H - 0.165, z - 0.04, z + 0.14, C.soil);
    const greens = [C.leaf, C.leaf2, C.leaf3];
    for (let x = -w2 + 0.2; x < w2 - 0.18; x += 0.16) {
      const k = r();
      addPlant(Pl, k < 0.55 ? 'flower' : k < 0.8 ? 'bush' : 'fern', x, H - 0.165, z + 0.03 + r() * 0.05, 0.2 + r() * 0.1, r, greens, r() < 0.7 ? C.fabric & 0xffffff : C.lining & 0xffffff);
    }
    // trailing over the front of the trough
    addClimber(Pl, -w2 + 0.15, w2 - 0.15, H - 0.42, H - 0.17, z + 0.17, 1, r, greens, { count: W * 16, size: 0.075, bloom: C.fabric & 0xffffff });
  }
  assemble(
    root,
    [
      ['deck', De, MAT],
      ['support', S, MAT],
      ['rail', Rl, MAT],
      ['turned', Sm, SMOOTH],
      ['metalwork', M, METAL],
      ['glass', G, GLASS],
      ['planters', Pl, MAT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: D };
  return root;
}
