/*
 * Corner & Junction: pieces that close the gaps between wall panels: outside and inside corners, tee, cross and end
 * caps, with quoins, corner boards, pilasters or a round post.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addCylinder, assemble, BASE, bindPart, CLADDINGS, COLORWAYS, LININGS, MASONRY, MAT, moved, rectPoly, skin, SMOOTH,
  span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-corner-junction',
  name: 'Corner & Junction',
  category: 'Walls',
  summary:
    'Pieces that close the gaps between wall panels: outside and inside corners, tee, cross and end caps, with quoins, corner boards, pilasters or a round post.',
};
export const VARIANTS = {
  'timber-corner-board': { label: 'Timber corner boards', params: {} },
  'brick-quoins': {
    label: 'Brick with stone quoins',
    params: { cornerTrim: 'quoins', exteriorCladding: 'brickFlemish', colorway: 'heritage-brick' },
  },
  'ashlar-pilaster': {
    label: 'Ashlar pilaster',
    params: { cornerTrim: 'pilaster', exteriorCladding: 'ashlar', colorway: 'limestone', height: 3.6 },
  },
  'stucco-plain': { label: 'Plain render corner', params: { cornerTrim: 'plain', exteriorCladding: 'stucco', colorway: 'mediterranean' } },
  'round-post': {
    label: 'Round post corner',
    params: { cornerTrim: 'roundPost', exteriorCladding: 'logSiding', colorway: 'forest-cabin' },
  },
  'inside-corner': { label: 'Inside corner', params: { junction: 'insideCorner', exteriorCladding: 'clapboard', colorway: 'coastal' } },
  'partition-tee': { label: 'Partition tee', params: { junction: 'tee', interiorLining: 'wainscot', thickness: 0.16, height: 2.7 } },
  'partition-cross': {
    label: 'Partition cross',
    params: { junction: 'cross', interiorLining: 'beadboard', thickness: 0.16, height: 2.7, colorway: 'coastal' },
  },
  'end-cap': {
    label: 'Finished wall end',
    params: { junction: 'endCap', exteriorCladding: 'brick', cornerTrim: 'quoins', colorway: 'heritage-brick', leg: 1.2 },
  },
  'metal-corner': {
    label: 'Metal panel corner',
    params: { cornerTrim: 'cornerBoard', exteriorCladding: 'metalPanel', colorway: 'monochrome' },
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
  junction: {
    type: 'choice',
    default: 'outsideCorner',
    options: ['outsideCorner', 'insideCorner', 'tee', 'cross', 'endCap'],
    label: 'Junction',
    affects: 'geometry',
    describe: 'Junction.',
  },
  cornerTrim: {
    type: 'choice',
    default: 'cornerBoard',
    options: ['plain', 'cornerBoard', 'quoins', 'pilaster', 'roundPost'],
    label: 'Corner Trim',
    affects: 'geometry',
    describe: 'Corner Trim.',
  },
  exteriorCladding: {
    type: 'choice',
    default: 'verticalWood',
    options: CLADDINGS,
    label: 'Cladding',
    affects: 'geometry',
    describe: 'Cladding.',
  },
  interiorLining: { type: 'choice', default: 'drywall', options: LININGS, label: 'Lining', affects: 'geometry', describe: 'Lining.' },
  leg: {
    type: 'range',
    default: 0.8,
    min: 0,
    max: 4,
    step: 0.1,
    label: 'Leg Length (m)',
    affects: 'geometry',
    describe: 'Wall length beyond the corner square. Zero gives only the corner block.',
  },
  height: { type: 'range', default: 3, min: 0.6, max: 8, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  thickness: {
    type: 'range',
    default: 0.26,
    min: 0.12,
    max: 0.6,
    step: 0.01,
    label: 'Thickness (m)',
    affects: 'geometry',
    describe: 'Match the neighbouring wall panels.',
  },
  unitScale: { type: 'range', default: 1, min: 0.6, max: 2.5, step: 0.1, label: 'Unit Size', affects: 'geometry', describe: 'Unit Size.' },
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
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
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
export const detach = ['core', 'cladding', 'lining', 'trim'];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const H = p.height,
    T = p.thickness,
    h = T / 2,
    cz = h - 0.04,
    l = Math.max(p.leg, 0) + h,
    L = { core: [], cladding: [], lining: [], trim: [] },
    SM = [];
  const ext = [C.clad, C.clad2, C.clad3, C.trim],
    inn = p.interiorLining === 'exposedBrick' ? ext : [C.lining, C.lining2, C.lining3, C.trim],
    q = Math.PI / 2;
  // One face: a panel [x0,x1] in a frame turned by ry; its outside is +z of that frame.
  let n = 0;
  const face = (kind, ry, x0, x1) => {
    if (x1 - x0 < 0.02) return;
    const list = kind === 'ext' ? L.cladding : L.lining,
      from = list.length;
    skin(
      list,
      kind === 'ext' ? p.exteriorCladding : p.interiorLining,
      1,
      cz,
      [rectPoly(x0, x1, 0, H)],
      [],
      kind === 'ext' ? ext : inn,
      p.unitScale,
      p.seed + n++,
    );
    moved(list, new THREE.Matrix4().makeRotationY(ry), from);
  };
  const slab = (x0, x1, z0, z1) => span(L.core, x0, x1, 0, H, z0, z1, MASONRY.has(p.exteriorCladding) ? C.mortar : C.reveal);
  const J = p.junction,
    e = 0.034;
  if (J === 'outsideCorner' || J === 'insideCorner') {
    const [o, i] = J === 'outsideCorner' ? ['ext', 'int'] : ['int', 'ext'];
    slab(-l, cz, -cz, cz);
    slab(-cz, cz, -l, -cz);
    face(o, 0, -l, cz + e);
    face(o, q, -cz - e, l);
    face(i, Math.PI, cz, l);
    face(i, -q, -l, -cz);
  } else if (J === 'tee') {
    slab(-l, l, -cz, cz);
    slab(-cz, cz, -l, -cz);
    face('int', 0, -l, l);
    face('int', Math.PI, -l, -cz);
    face('int', Math.PI, cz, l);
    face('int', q, cz, l);
    face('int', -q, -l, -cz);
  } else if (J === 'cross') {
    slab(-l, l, -cz, cz);
    slab(-cz, cz, -l, -cz);
    slab(-cz, cz, cz, l);
    for (let k = 0; k < 4; k++) {
      face('int', k * q, cz, l);
      face('int', k * q, -l, -cz);
    }
  } else {
    slab(-l, cz, -cz, cz);
    face('ext', 0, -l, cz + e);
    face('int', Math.PI, -cz - e, l);
    face('ext', q, -cz - e, cz + e);
  }
  // Trim
  const out = h + 0.012,
    corners =
      J === 'outsideCorner'
        ? [[1, 1]]
        : J === 'endCap'
          ? [
              [1, 1],
              [1, -1],
            ]
          : J === 'insideCorner'
            ? [[1, 1]]
            : [];
  for (const [sx, sz] of corners) {
    const at = (a, b, y0, y1, c, d) =>
      span(L.trim, Math.min(sx * a, sx * b), Math.max(sx * a, sx * b), y0, y1, Math.min(sz * c, sz * d), Math.max(sz * c, sz * d), C.trim);
    if (J === 'insideCorner') continue;
    if (p.cornerTrim === 'cornerBoard') {
      at(h - 0.1, out, 0, H, h - 0.02, out);
      at(h - 0.02, out, 0, H, h - 0.1, h - 0.02);
    }
    if (p.cornerTrim === 'pilaster') {
      at(h - 0.3, out + 0.05, 0.3, H - 0.3, h - 0.02, out + 0.05);
      at(h - 0.02, out + 0.05, 0.3, H - 0.3, h - 0.3, h - 0.02);
      for (const [y0, y1, x] of [
        [0, 0.22, 0.1],
        [0.22, 0.3, 0.075],
        [H - 0.3, H - 0.2, 0.075],
        [H - 0.2, H, 0.11],
      ]) {
        at(h - 0.3 - x + 0.05, out + x, y0, y1, h - 0.02, out + x);
        at(h - 0.02, out + x, y0, y1, h - 0.3 - x + 0.05, h - 0.02);
      }
    }
    if (p.cornerTrim === 'quoins') {
      const qh = H / Math.max(2, Math.round(H / 0.3));
      for (let i = 0; i * qh < H - 0.01; i++) {
        const [a, b] = i & 1 ? [0.42, 0.22] : [0.22, 0.42],
          c = Math.min(b, J === 'endCap' ? T * 0.45 : 9);
        L.trim.length;
        for (const [x0, x1, z0, z1] of [
          [h - a, out, h - 0.02, out],
          [h - 0.02, out, h - c, h - 0.02],
        ])
          span(
            L.trim,
            Math.min(sx * x0, sx * x1),
            Math.max(sx * x0, sx * x1),
            i * qh + 0.006,
            (i + 1) * qh - 0.006,
            Math.min(sz * z0, sz * z1),
            Math.max(sz * z0, sz * z1),
            [C.stone, C.stone2, C.stone3][i % 3],
          );
      }
    }
    if (p.cornerTrim === 'roundPost') {
      addCylinder(SM, 0.11, 0.115, H, 20, sx * (h - 0.01), H / 2, sz * (h - 0.01), C.trim);
    }
  }
  if (J === 'insideCorner' && p.cornerTrim !== 'plain') span(L.trim, -h - 0.05, -h + 0.02, 0, H, -h - 0.05, -h + 0.02, C.trim);
  if (J === 'insideCorner') for (const k in L) moved(L[k], new THREE.Matrix4().makeRotationY(Math.PI)); // legs run +x and +z, exterior faces +z and +x
  assemble(
    root,
    [
      ['core', L.core, MAT],
      ['cladding', L.cladding, MAT],
      ['lining', L.lining, MAT],
      ['trim', L.trim, MAT],
      ['post', SM, SMOOTH],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: l + h, h: H, t: T };
  return root;
}
