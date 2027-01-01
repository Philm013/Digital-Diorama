/*
 * Floor: floors and decks with a finished top at zero and real structure hanging below: joists, slab, CLT, steel deck
 * or waffle. Cut a stair, round or full-width void anywhere.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  assemble, BASE, bindPart, clipTo, COLORWAYS, core, covered, cut, insetPoly, MAT, METAL, moved, NOW, openingPoly, prism,
  rectPoly, ring, rng, top, unitsFor, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'floor-deck',
  name: 'Floor',
  category: 'Structure',
  summary:
    'Floors and decks with a finished top at zero and real structure hanging below: joists, slab, CLT, steel deck or waffle. Cut a stair, round or full-width void anywhere.',
};
export const VARIANTS = {
  'oak-boards': { label: 'Boards on joists', params: {} },
  parquet: { label: 'Herringbone parquet', params: { finish: 'herringbone', structure: 'slab', colorway: 'heritage-brick' } },
  'terracotta-tile': { label: 'Square tile', params: { finish: 'squareTile', structure: 'slab', colorway: 'mediterranean' } },
  'checker-hall': { label: 'Checker tile', params: { finish: 'checker', structure: 'slab', colorway: 'limestone' } },
  'hex-bath': { label: 'Hex tile', params: { finish: 'hexTile', structure: 'joists', colorway: 'coastal' } },
  flagstone: { label: 'Flagstones', params: { finish: 'flagstone', structure: 'slab', colorway: 'cottage' } },
  'stair-opening': { label: 'Stair opening', params: { voidType: 'stair', structure: 'joists' } },
  'round-opening': { label: 'Round opening', params: { voidType: 'round', structure: 'slab', finish: 'concrete', colorway: 'monochrome' } },
  'steel-deck': {
    label: 'Composite steel deck',
    params: { finish: 'concrete', structure: 'steelDeck', colorway: 'industrial-loft', width: 7 },
  },
  'waffle-slab': { label: 'Waffle slab', params: { finish: 'terrazzo', structure: 'waffle', colorway: 'monochrome' } },
  'clt-floor': { label: 'CLT floor', params: { structure: 'clt', finish: 'boards', colorway: 'nordic-timber' } },
  'garden-deck': { label: 'Garden deck', params: { finish: 'deckBoards', structure: 'joists', colorway: 'forest-cabin' } },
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
  finish: {
    type: 'choice',
    default: 'boards',
    options: [
      'boards',
      'deckBoards',
      'herringbone',
      'basketweave',
      'squareTile',
      'checker',
      'hexTile',
      'flagstone',
      'concrete',
      'terrazzo',
      'carpet',
      'setts',
      'gravel',
      'lawn',
      'soil',
      'sand',
    ],
    label: 'Finish',
    affects: 'geometry',
    describe: 'What you walk on: boards, tiles, stone or carpet; or, out of doors, setts, gravel, lawn, soil or sand.',
  },
  shape: { type: 'choice', default: 'rect', options: ['rect', 'round'], label: 'Shape', affects: 'geometry', describe: 'Rectangular, or round for towers and rings.' },
  structure: {
    type: 'choice',
    default: 'joists',
    options: ['joists', 'slab', 'clt', 'steelDeck', 'waffle', 'none'],
    label: 'Structure',
    affects: 'geometry',
    describe: 'Structure.',
  },
  voidType: {
    type: 'choice',
    default: 'none',
    options: ['none', 'stair', 'round', 'side'],
    label: 'Opening',
    affects: 'geometry',
    describe: 'Side leaves the back strip open for a double-height room.',
  },
  width: { type: 'range', default: 5, min: 0.3, max: 40, step: 0.25, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  depth: { type: 'range', default: 4, min: 0.3, max: 40, step: 0.25, label: 'Depth (m)', affects: 'geometry', describe: 'Depth (m).' },
  voidX: {
    type: 'range',
    default: 1,
    min: -9,
    max: 9,
    step: 0.25,
    label: 'Opening X (m)',
    affects: 'geometry',
    describe: 'Opening X (m).',
  },
  voidZ: {
    type: 'range',
    default: 0,
    min: -9,
    max: 9,
    step: 0.25,
    label: 'Opening Z (m)',
    affects: 'geometry',
    describe: 'Opening Z (m).',
  },
  voidWidth: {
    type: 'range',
    default: 1.1,
    min: 0.5,
    max: 6,
    step: 0.1,
    label: 'Opening Width (m)',
    affects: 'geometry',
    describe: 'Opening Width (m).',
  },
  voidDepth: {
    type: 'range',
    default: 2.6,
    min: 0.5,
    max: 8,
    step: 0.1,
    label: 'Opening Depth (m)',
    affects: 'geometry',
    describe: 'Opening Depth (m).',
  },
  unitScale: { type: 'range', default: 1, min: 0.6, max: 2.5, step: 0.1, label: 'Unit Size', affects: 'geometry', describe: 'Unit Size.' },
  seed: { type: 'range', default: 1, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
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
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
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
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
  },
};
export const rig = {};
export const detach = ['finish', 'structure', 'ceiling'];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    D = p.depth,
    w2 = W / 2,
    d2 = D / 2,
    Fi = [],
    S = [],
    M = [],
    Ce = [],
    ft = 0.045,
    o = [p.shape === 'round' ? openingPoly('circle', 0, Math.min(W, D), -Math.min(w2, d2), Math.min(w2, d2)) : rectPoly(-w2, w2, -d2, d2)],
    holes = [];
  // Plan coordinates are [x, -z]; everything is modelled flat and laid down in one step.
  const vx = THREE.MathUtils.clamp(p.voidX, -w2 + p.voidWidth / 2 + 0.1, Math.max(-w2 + p.voidWidth / 2 + 0.1, w2 - p.voidWidth / 2 - 0.1)),
    vz = THREE.MathUtils.clamp(-p.voidZ, -d2 + p.voidDepth / 2 + 0.1, Math.max(-d2 + p.voidDepth / 2 + 0.1, d2 - p.voidDepth / 2 - 0.1));
  if (p.voidType === 'stair') holes.push(rectPoly(vx - p.voidWidth / 2, vx + p.voidWidth / 2, vz - p.voidDepth / 2, vz + p.voidDepth / 2));
  if (p.voidType === 'round') {
    const r = Math.min(p.voidWidth, p.voidDepth, W * 0.4, D * 0.4) / 1.2 + 0.2;
    holes.push(
      openingPoly(
        'circle',
        THREE.MathUtils.clamp(vx, -w2 + r + 0.1, w2 - r - 0.1),
        r * 2,
        THREE.MathUtils.clamp(vz, -d2 + r + 0.1, d2 - r - 0.1) - r,
        THREE.MathUtils.clamp(vz, -d2 + r + 0.1, d2 - r - 0.1) + r,
      ),
    );
  }
  if (p.voidType === 'side') holes.push(rectPoly(-w2 - 1, w2 + 1, d2 - Math.min(D * 0.5, p.voidDepth), d2 + 1));
  const TONES = { lawn: [C.leaf], soil: [C.soil], sand: [0xd8c39a], carpet: [C.clad, C.clad, C.clad, C.trim] }, stony = ['flagstone', 'concrete', 'terrazzo', 'setts', 'gravel'].includes(p.finish);
  const tone = TONES[p.finish] ?? (stony ? [C.stone, C.stone2, C.stone3, C.trim] : [C.floor, C.floor2, C.floor3, C.trim]);
  const wood = ['boards', 'deckBoards', 'herringbone', 'basketweave'].includes(p.finish);
  // a photograph shows a whole floor at once; without one its boards and tiles are laid singly
  const laid = NOW.real && { boards: 'floorBoards', herringbone: 'parquet', basketweave: 'parquet', squareTile: 'floorTile', checker: 'checkerTile', hexTile: 'hexTile', flagstone: 'flagstones', terrazzo: 'terrazzo', carpet: 'carpet', setts: 'setts', gravel: 'gravel', lawn: 'grass', soil: 'soil', sand: 'sand' }[p.finish];
  if (laid || NOW.detail === 'far') core(Fi, o, holes, -ft, 0, laid ? covered(laid, tone[p.finish === 'checker' ? 3 : 0]) : tone[0]);
  else if (p.finish === 'deckBoards') {
    const n = Math.round(D / 0.145);
    for (let i = 0; i < n; i++)
      for (const a of [clipTo(rectPoly(-w2, w2, -d2 + (D * i) / n + 0.005, -d2 + (D * (i + 1)) / n - 0.005), o[0])])
        for (const q of cut(a, holes)) prism(Fi, q, -ft, 0, tone[i % 3]);
  } else {
    core(S, o, holes, -ft, -0.026, wood ? C.beam : C.mortar);
    if (p.finish === 'checker') {
      const s = 0.4 * p.unitScale;
      for (let i = Math.floor(-w2 / s); i * s < w2; i++)
        for (let j = Math.floor(-d2 / s); j * s < d2; j++) {
          const q = clipTo(rectPoly(i * s + 0.002, (i + 1) * s - 0.002, j * s + 0.002, (j + 1) * s - 0.002), o[0]);
          if (q) for (const k of cut(q, holes)) top(Fi, k, 0, (i + j) & 1 ? C.lining3 : C.stone2);
        }
    } else if (p.finish === 'boards') {
      const s = 0.15 * p.unitScale,
        r = rng(p.seed);
      for (let j = Math.floor(-d2 / s); j * s < d2; j++) {
        let x = -w2 - r() * 1.6;
        while (x < w2) {
          const l = 1.2 + r() * 1.4,
            q = clipTo(rectPoly(x + 0.0015, x + l - 0.0015, j * s + 0.0015, (j + 1) * s - 0.0015), o[0]);
          if (q) for (const k of cut(q, holes)) top(Fi, k, 0, tone[Math.floor(r() * 3)], r());
          x += l;
        }
      }
    } else {
      const st = {
          herringbone: 'herringbone',
          basketweave: 'basketweave',
          squareTile: 'squareTile',
          hexTile: 'hexTile',
          flagstone: 'cyclopean',
          setts: 'blockwork',
        }[p.finish],
        tmp = [];
      if (st) {
        for (const u of unitsFor(st, -w2, w2, -d2, d2, tone, p.unitScale * ({ squareTile: 2, setts: 0.6 }[p.finish] ?? 1), rng(p.seed))) {
          const q = clipTo(u.p, o[0]);
          if (q) for (const k of cut(q, holes)) p.finish === 'flagstone' ? prism(tmp, k, -0.026, -0.008 + (u.t - 0.022) * 0.4, u.c, 1) : top(tmp, k, 0, u.c);
        }
      } else core(tmp, o, holes, -0.026, 0, tone[0]);
      Fi.push(...tmp);
      if (p.finish === 'terrazzo') {
        const r = rng(p.seed);
        for (let i = 0; i < W * D * 14; i++) {
          const x = -w2 + 0.05 + r() * (W - 0.1),
            y = -d2 + 0.05 + r() * (D - 0.1),
            q = openingPoly('octagon', x, 0.03 + r() * 0.03, y - 0.02, y + 0.02);
          if (!holes.some(h => clipTo(q, h))) prism(Fi, q, -0.002, 0.0008, [C.trim, C.lining3, C.metal][i % 3], 1);
        }
      }
    }
  }
  const band = (z0, z1, c, list = S) => core(list, o, holes, z0, z1, c);
  let under = -ft;
  if (p.structure === 'slab') {
    band(-ft - 0.18, -ft, C.stone);
    under -= 0.18;
  }
  if (p.structure === 'clt') {
    for (let i = 0; i < 5; i++) band(-ft - 0.036 * (i + 1), -ft - 0.036 * i, i & 1 ? C.trim : C.beam);
    under -= 0.18;
  }
  if (p.structure === 'joists') {
    const dp = 0.22,
      n = Math.max(1, Math.round(W / 0.42));
    for (let i = 0; i <= n; i++) {
      const x = THREE.MathUtils.clamp(-w2 + (W * i) / n, -w2 + 0.0225, w2 - 0.0225);
      const joist = clipTo(rectPoly(x - 0.0225, x + 0.0225, -d2, d2), o[0]);
      if (joist) for (const q of cut(joist, holes)) prism(S, q, -ft - dp, -ft, C.beam);
    }
    if (p.shape === 'round') ring(S, o[0], insetPoly(o[0], 0.045), -ft - dp, -ft, C.beam);
    else
    for (const s of [-1, 1])
      for (const q of cut(rectPoly(-w2, w2, s < 0 ? -d2 : d2 - 0.045, s < 0 ? -d2 + 0.045 : d2), holes)) prism(S, q, -ft - dp, -ft, C.beam);
    for (const h of holes) if (p.voidType !== 'side') ring(S, insetPoly(h, -0.05), h, -ft - dp, -ft, C.beam);
    const m = Math.max(1, Math.round(D / 1.6));
    for (let j = 1; j < m; j++)
      for (const q of cut(clipTo(rectPoly(-w2, w2, -d2 + (D * j) / m - 0.02, -d2 + (D * j) / m + 0.02), o[0]), holes))
        prism(S, q, -ft - dp + 0.02, -ft - 0.02, C.trim);
    under -= dp;
  }
  if (p.structure === 'steelDeck') {
    const n = Math.round(W / 0.15) * 2,
      s = W / n;
    for (let i = 0; i < n; i++)
      for (const q of cut(rectPoly(-w2 + s * i, -w2 + s * (i + 1), -d2, d2), holes))
        prism(M, q, i & 1 ? -ft - 0.12 : -ft - 0.17, i & 1 ? -ft - 0.115 : -ft - 0.165, C.metal);
    band(-ft - 0.12, -ft, C.stone);
    const k = Math.max(1, Math.round(D / 2.2));
    for (let j = 0; j <= k; j++) {
      const y = THREE.MathUtils.clamp(-d2 + (D * j) / k, -d2 + 0.09, d2 - 0.09);
      for (const [a, b, z0, z1] of [
        [0.09, 0.09, -0.185, -0.17],
        [0.09, 0.09, -0.46, -0.445],
        [0.005, 0.005, -0.445, -0.185],
      ])
        for (const q of cut(rectPoly(-w2, w2, y - a, y + b), holes)) prism(M, q, -ft + z0, -ft + z1, C.metal);
    }
    under -= 0.17;
  }
  if (p.structure === 'waffle') {
    const n = Math.max(1, Math.round(W / 0.8)),
      m = Math.max(1, Math.round(D / 0.8)),
      a = W / n,
      b = D / m,
      pans = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++)
        pans.push(rectPoly(-w2 + a * i + 0.08, -w2 + a * (i + 1) - 0.08, -d2 + b * j + 0.08, -d2 + b * (j + 1) - 0.08));
    band(-ft - 0.1, -ft, C.stone);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const c = rectPoly(-w2 + a * i, -w2 + a * (i + 1), -d2 + b * j, -d2 + b * (j + 1));
        for (const q of cut(c, [pans[i * m + j], ...holes])) prism(S, q, -ft - 0.38, -ft - 0.1, C.stone2);
      }
    under -= 0.38;
  }
  for (const h of holes)
    if (p.voidType !== 'side') {
      const t = insetPoly(h, 0.03);
      ring(Fi, h, t, under, 0.004, C.trim);
    }
  const lay = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  for (const l of [Fi, S, M, Ce]) moved(l, lay);
  assemble(
    root,
    [
      ['finish', Fi, MAT],
      ['structure', S, MAT],
      ['steel', M, METAL],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: -under, t: D };
  return root;
}
