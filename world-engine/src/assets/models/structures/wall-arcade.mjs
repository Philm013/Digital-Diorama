/*
 * Arcade: a run of open arches on columns, for cloisters, loggias, market halls and viaducts. Arch shape, column type
 * and wall height above all adjust independently.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addExtrusion, addLathe, assemble, BASE, bindPart, CLADDINGS, clipTo, COLORWAYS, core, covered, insetPoly, MASONRY,
  MAT, NOW, openingPoly, prism, rectPoly, round, skin, SMOOTH, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-arcade',
  name: 'Arcade',
  category: 'Walls',
  summary:
    'A run of open arches on columns, for cloisters, loggias, market halls and viaducts. Arch shape, column type and wall height above all adjust independently.',
};
export const VARIANTS = {
  'tuscan-loggia': { label: 'Tuscan loggia', params: { colorway: 'mediterranean' } },
  'gothic-cloister': {
    label: 'Gothic cloister',
    params: { archShape: 'pointedArch', bays: 4, column: 'clustered', cladding: 'ashlar', balustrade: 'wall', colorway: 'limestone' },
  },
  'brick-viaduct': {
    label: 'Brick viaduct',
    params: {
      bays: 3,
      width: 12,
      springHeight: 3,
      height: 7,
      column: 'pier',
      depth: 1.2,
      cladding: 'brickEnglish',
      colorway: 'heritage-brick',
    },
  },
  'market-hall': {
    label: 'Market hall front',
    params: {
      archShape: 'segmentalArch',
      bays: 5,
      width: 12,
      column: 'square',
      cladding: 'brick',
      colorway: 'industrial-loft',
      height: 4.6,
    },
  },
  'adobe-portal': {
    label: 'Adobe arcade',
    params: { column: 'pier', cladding: 'stucco', bays: 3, voussoirs: false, colorway: 'desert-adobe', height: 3.8 },
  },
  'classical-colonnade': {
    label: 'Flat-headed colonnade',
    params: {
      archShape: 'rect',
      bays: 5,
      width: 9,
      column: 'fluted',
      cladding: 'stucco',
      springHeight: 2.8,
      voussoirs: false,
      cornice: 'dentil',
      height: 3.4,
      colorway: 'limestone',
    },
  },
  'blind-arcade': {
    label: 'Blind arcade',
    params: { bays: 5, blind: true, column: 'round', cladding: 'ashlar', springHeight: 1.7, height: 3.4, colorway: 'limestone' },
  },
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
  archShape: {
    type: 'choice',
    default: 'roundArch',
    options: ['roundArch', 'pointedArch', 'segmentalArch', 'rect'],
    label: 'Arch',
    affects: 'geometry',
    describe: 'Arch.',
  },
  column: {
    type: 'choice',
    default: 'round',
    options: ['round', 'fluted', 'square', 'clustered', 'pier'],
    label: 'Support',
    affects: 'geometry',
    describe: 'Support.',
  },
  cladding: { type: 'choice', default: 'stucco', options: CLADDINGS, label: 'Wall Finish', affects: 'geometry', describe: 'Wall Finish.' },
  cornice: {
    type: 'choice',
    default: 'plain',
    options: ['none', 'plain', 'dentil'],
    label: 'Cornice',
    affects: 'geometry',
    describe: 'Cornice.',
  },
  balustrade: {
    type: 'choice',
    default: 'none',
    options: ['none', 'wall', 'balusters'],
    label: 'Bay Base',
    affects: 'geometry',
    describe: 'Low infill between columns. The end bays stay open.',
  },
  width: { type: 'range', default: 8, min: 1.2, max: 20, step: 0.5, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  bays: { type: 'range', default: 4, min: 1, max: 12, step: 1, label: 'Bays', affects: 'geometry', describe: 'Bays.' },
  springHeight: {
    type: 'range',
    default: 2.2,
    min: 1,
    max: 6,
    step: 0.1,
    label: 'Spring Height (m)',
    affects: 'geometry',
    describe: 'Where the arch leaves the column.',
  },
  height: {
    type: 'range',
    default: 4.4,
    min: 2.6,
    max: 12,
    step: 0.1,
    label: 'Height (m)',
    affects: 'geometry',
    describe: 'Raised when needed to clear the arch.',
  },
  depth: { type: 'range', default: 0.45, min: 0.25, max: 6, step: 0.05, label: 'Depth (m)', affects: 'geometry', describe: 'Depth (m).' },
  columnWidth: {
    type: 'range',
    default: 0.36,
    min: 0.2,
    max: 3,
    step: 0.02,
    label: 'Support Width (m)',
    affects: 'geometry',
    describe: 'Support Width (m).',
  },
  voussoirs: { type: 'toggle', default: true, label: 'Arch Stones', affects: 'geometry', describe: 'Arch Stones.' },
  blind: {
    type: 'toggle',
    default: false,
    label: 'Blind Arcade',
    affects: 'geometry',
    describe: 'Closes the arches with a recessed back wall.',
  },
  seed: { type: 'range', default: 1, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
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
};
export const rig = {};
export const detach = ['wall', 'columns', 'voussoirs', 'cornice', 'balustrade'];
export const night = { arcade: { color: '#ffd9a0', intensity: 0.8, distance: 7, describe: 'Lanterns between the columns.' } };
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    n = p.bays,
    D = p.depth,
    cw = Math.min(p.columnWidth * (p.column === 'pier' ? 1.6 : 1), (W / n) * 0.45),
    pitch = (W - cw) / n,
    ow = pitch - cw,
    S = p.springHeight;
  const rise = { roundArch: ow / 2, pointedArch: ow * 0.866, segmentalArch: ow * 0.16, rect: 0 }[p.archShape],
    H = Math.max(p.height, S + rise + 0.3),
    V = [],
    K = [],
    SM = [],
    Vo = [],
    Co = [],
    Ba = [],
    tone = [C.clad, C.clad2, C.clad3, C.trim],
    pier = p.column === 'pier',
    under = MASONRY.has(p.cladding) ? covered(p.cladding, C.clad2) : C.lining;
  const arches = Array.from({ length: n }, (_, i) =>
      openingPoly(p.archShape, -W / 2 + cw + ow / 2 + pitch * i, ow, S - (rise ? 0.6 : 0.6), S + rise),
    ),
    base = pier ? 0 : S;
  const o = [rectPoly(-W / 2, W / 2, base, H)],
    holes = pier ? arches.map((a, i) => openingPoly(p.archShape, -W / 2 + cw + ow / 2 + pitch * i, ow, 0, S + rise)) : arches,
    vw = Math.min(0.2, cw * 0.48),
    ringHoles = p.voussoirs && rise ? holes.map(h => insetPoly(h, -vw)) : holes,
    cz = D / 2 - 0.035;
  core(V, o, holes, -cz, cz, MASONRY.has(p.cladding) ? C.mortar : C.reveal);
  for (const s of [1, -1])
    skin(
      V,
      p.cladding,
      s,
      s * cz,
      o,
      ringHoles.map((h, i) => (pier && p.voussoirs && rise ? clipToUnion(h, holes[i], S) : [h])).flat(),
      tone,
      1,
      p.seed,
    );
  for (const h of holes) {
    const inn = insetPoly(h, 0.03, true);
    for (let i = 1; i < h.length; i++) {
      const j = (i + 1) % h.length;
      if (Math.min(h[i][1], h[j][1]) >= base - 0.01 || (i > 1 && i < h.length - 1))
        prism(V, [h[i], h[j], inn[j], inn[i]], -D / 2, D / 2, under);
      else for (const q of [clipTo([h[i], h[j], inn[j], inn[i]], rectPoly(-99, 99, base, 99))]) if (q) prism(V, q, -D / 2, D / 2, under);
    }
  }
  function clipToUnion(h, inner, y) {
    return [clipTo(h, rectPoly(-99, 99, y, 99)), clipTo(inner, rectPoly(-99, 99, -1, y))].filter(Boolean);
  }
  if (p.voussoirs && rise)
    holes.forEach(h => {
      const out = insetPoly(h, -vw);
      for (let i = 2; i < h.length - 1; i++) {
        const top = Math.abs((h[i][0] + h[i + 1][0]) / 2 - (h[0][0] + h[1][0]) / 2) < ow * 0.06;
        const m = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
          q = [m(h[i], h[i + 1], 0.03), m(out[i], out[i + 1], 0.03), m(out[i], out[i + 1], 0.97), m(h[i], h[i + 1], 0.97)],
          k = clipTo(q, rectPoly(-W / 2, W / 2, S, H));
        if (k) for (const s of [1, -1]) prism(Vo, k, s * cz, s * (D / 2 + (top ? 0.05 : i & 1 ? 0.018 : 0.03)), i & 1 ? C.trim : C.stone);
      }
    });
  if (!pier)
    for (let i = 0; i <= n; i++) {
      const x = -W / 2 + cw / 2 + pitch * i,
        r = Math.min(cw, D) / 2,
        hB = 0.28,
        hC = 0.32;
      span(K, x - cw / 2 - 0.03, x + cw / 2 + 0.03, 0, 0.12, -r - 0.05, r + 0.05, C.stone);
      span(K, x - cw / 2 - 0.02, x + cw / 2 + 0.02, S - 0.1, S, -Math.max(r + 0.04, D / 2), Math.max(r + 0.04, D / 2), C.stone);
      const plain = NOW.detail === 'low' || NOW.detail === 'far', shaft = (cx, cz2, q, fl = 0) => {
        const top = S - hC,
          prof = plain ? [[q * 1.25, 0.12], [q * 1.12, 0.25], [q, hB], [q * 0.88, top], [q * 1.25, S - 0.1]] : [
            [q * 1.25, 0.12],
            [q * 1.3, 0.16],
            [q * 1.25, 0.2],
            [q * 1.02, 0.22],
            [q * 1.12, 0.25],
            [q, hB],
            ...Array.from({ length: 6 }, (_, k) => {
              const t = (k + 1) / 6;
              return [q * (1 - 0.14 * t * t), hB + (top - hB) * t];
            }),
            [q * 0.98, top + 0.02],
            [q * 0.98, top + 0.05],
            [q * 0.88, top + 0.07],
            [q * 0.95, top + 0.13],
            [q * 1.25, S - 0.1],
          ];
        const g = new THREE.LatheGeometry(
          prof.map(([a, b]) => new THREE.Vector2(a, b)),
          fl && !plain ? 40 : round(20),
        );
        if (fl && !plain) {
          const a = g.attributes.position;
          for (let v = 0; v < a.count; v++) {
            const y = a.getY(v);
            if (y < hB || y > top) continue;
            const an = Math.atan2(a.getZ(v), a.getX(v)),
              seg = Math.round(an / (Math.PI / 20));
            if (seg & 1) {
              a.setX(v, a.getX(v) * 0.92);
              a.setZ(v, a.getZ(v) * 0.92);
            }
          }
          g.deleteAttribute('normal');
        }
        (fl && !plain ? K : SM).push({ g: g.translate(cx, 0, cz2), c: C.stone });
      };
      if (p.column === 'round') shaft(x, 0, r * 0.8);
      if (p.column === 'fluted') shaft(x, 0, r * 0.8, 1);
      if (p.column === 'clustered') {
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ])
          shaft(x + a * r * 0.48, b * r * 0.48, r * 0.42);
        shaft(x, 0, r * 0.45);
      }
      if (p.column === 'square') {
        span(K, x - cw / 2 + 0.03, x + cw / 2 - 0.03, 0.12, S - 0.1, -r, r, C.clad);
        span(K, x - cw / 2, x + cw / 2, 0.12, 0.3, -r - 0.03, r + 0.03, C.stone);
        span(K, x - cw / 2, x + cw / 2, S - 0.2, S - 0.1, -r - 0.03, r + 0.03, C.stone);
      }
    }
  if (p.blind) {
    const bz = -D / 2 + 0.07;
    span(V, -W / 2, W / 2, 0, S + rise + 0.05, -D / 2 - 0.05, bz, C.lining);
  }
  if (p.cornice !== 'none') {
    const pr = [
      [0, -0.02],
      [0.03, -0.02],
      [0.05, 0.06],
      [0.1, 0.1],
      [0.1, 0.13],
      [0.17, 0.18],
      [0.17, 0.24],
      [0, 0.24],
    ];
    for (const s of [1, -1])
      addExtrusion(
        Co,
        pr.map(([a, b]) => [a, b]),
        -W / 2 - 0.05,
        W / 2 + 0.05,
        C.trim,
        new THREE.Matrix4().makeRotationY((-Math.PI / 2) * s).setPosition(0, H, s * cz),
      );
    span(Co, -W / 2 - 0.05, W / 2 + 0.05, H, H + 0.24, -cz, cz, C.trim);
    if (p.cornice === 'dentil') {
      const m = Math.round(W / 0.16);
      for (let i = 0; i < m; i++)
        for (const s of [1, -1])
          span(
            Co,
            -W / 2 + (W * (i + 0.2)) / m,
            -W / 2 + (W * (i + 0.75)) / m,
            H - 0.12,
            H - 0.02,
            Math.min(s * cz, s * (cz + 0.09)),
            Math.max(s * cz, s * (cz + 0.09)),
            C.trim,
          );
    }
  }
  if (p.balustrade !== 'none')
    for (let i = 0; i < n; i++) {
      if (n > 2 && (i === 0 || i === n - 1)) continue;
      const x0 = -W / 2 + cw + pitch * i,
        x1 = x0 + ow;
      if (p.balustrade === 'wall') {
        span(Ba, x0, x1, 0, 0.75, -0.11, 0.11, C.clad2);
        span(Ba, x0, x1, 0.75, 0.85, -0.16, 0.16, C.stone);
      } else {
        span(Ba, x0, x1, 0, 0.12, -0.12, 0.12, C.stone);
        span(Ba, x0, x1, 0.75, 0.86, -0.14, 0.14, C.stone);
        const m = Math.max(2, Math.round(ow / 0.22));
        for (let k = 0; k < m; k++)
          addLathe(
            SM,
            [
              [0.05, 0.12],
              [0.05, 0.16],
              [0.03, 0.2],
              [0.065, 0.32],
              [0.055, 0.42],
              [0.028, 0.58],
              [0.032, 0.66],
              [0.05, 0.7],
              [0.05, 0.75],
            ],
            10,
            x0 + (ow * (k + 0.5)) / m,
            0,
            0,
            C.stone,
          );
      }
    }
  assemble(
    root,
    [
      ['wall', V, MAT],
      ['columns', K, MAT],
      ['shafts', SM, SMOOTH],
      ['voussoirs', Vo, MAT],
      ['cornice', Co, MAT],
      ['balustrade', Ba, MAT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: D };
  return root;
}
