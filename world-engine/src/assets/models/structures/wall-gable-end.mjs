/*
 * Gable End Wall: end walls in ten roof profiles, from plain gable to stepped and curved Dutch gables. Eave height
 * can drop to zero for a gable triangle that sits on a storey below.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addWire, areaOf, assemble, BASE, bindPart, boundsOf, CLADDINGS, clipTo, COLORWAYS, core, GLASS, glaze,
  GLAZING, insetPoly, LININGS, MASONRY, MAT, METAL, OPENING_SHAPES, openingPoly, prism, rectPoly, ring, skin, span,
  tidy, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-gable-end',
  name: 'Gable End Wall',
  category: 'Walls',
  summary:
    'End walls in ten roof profiles, from plain gable to stepped and curved Dutch gables. Eave height can drop to zero for a gable triangle that sits on a storey below.',
};
export const VARIANTS = {
  'clapboard-gable': { label: 'Clapboard gable', params: {} },
  'gable-triangle': {
    label: 'Gable triangle',
    params: { eaveHeight: 0, opening: 'octagon', openingSize: 0.7, exteriorCladding: 'fishScale', colorway: 'coastal' },
  },
  'steep-chapel': {
    label: 'Chapel west front',
    params: {
      profile: 'steepGable',
      width: 6,
      eaveHeight: 3.6,
      rise: 5,
      opening: 'pointedArch',
      openingSize: 1.9,
      groundOpening: 'archDoor',
      exteriorCladding: 'ashlar',
      edge: 'coping',
      finial: true,
      colorway: 'limestone',
    },
  },
  'gambrel-barn': {
    label: 'Gambrel barn end',
    params: {
      profile: 'gambrel',
      width: 8,
      eaveHeight: 3.2,
      rise: 3.8,
      opening: 'loftDoor',
      openingSize: 1.4,
      groundOpening: 'barnDoors',
      exteriorCladding: 'verticalWood',
      colorway: 'forest-cabin',
    },
  },
  'stepped-gable': {
    label: 'Crow-stepped gable',
    params: {
      profile: 'stepped',
      width: 6,
      eaveHeight: 5,
      rise: 3.6,
      opening: 'roundArch',
      openingSize: 1,
      groundOpening: 'windows',
      exteriorCladding: 'brick',
      edge: 'coping',
      colorway: 'heritage-brick',
    },
  },
  'dutch-gable': {
    label: 'Curved Dutch gable',
    params: {
      profile: 'dutchCurve',
      width: 7,
      eaveHeight: 3,
      rise: 4,
      opening: 'circle',
      openingSize: 1,
      groundOpening: 'archDoor',
      exteriorCladding: 'stucco',
      edge: 'coping',
      colorway: 'mediterranean',
    },
  },
  'shed-end': {
    label: 'Mono-pitch end',
    params: {
      profile: 'shed',
      width: 5,
      eaveHeight: 2.5,
      rise: 1.4,
      opening: 'none',
      groundOpening: 'windows',
      exteriorCladding: 'standingSeam',
      colorway: 'monochrome',
    },
  },
  'saltbox-end': {
    label: 'Saltbox end',
    params: {
      profile: 'saltbox',
      width: 8,
      eaveHeight: 2.6,
      rise: 3,
      opening: 'rect',
      openingSize: 0.9,
      exteriorCladding: 'shingle',
      colorway: 'nordic-timber',
    },
  },
  'barrel-hangar': {
    label: 'Barrel vault end',
    params: {
      profile: 'barrel',
      width: 8,
      eaveHeight: 2.8,
      rise: 3.2,
      opening: 'none',
      groundOpening: 'barnDoors',
      exteriorCladding: 'corrugated',
      colorway: 'industrial-loft',
    },
  },
  'western-parapet': {
    label: 'False-front parapet',
    params: {
      profile: 'parapet',
      width: 6,
      eaveHeight: 4,
      rise: 1.2,
      opening: 'rect',
      openingSize: 1,
      groundOpening: 'door',
      exteriorCladding: 'shiplap',
      edge: 'coping',
      colorway: 'desert-adobe',
    },
  },
  'clipped-gable': {
    label: 'Clipped gable',
    params: {
      profile: 'clipped',
      width: 7,
      eaveHeight: 2.6,
      rise: 3,
      opening: 'segmentalArch',
      openingSize: 1.1,
      exteriorCladding: 'rubble',
      groundOpening: 'windows',
      colorway: 'cottage',
    },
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
  profile: {
    type: 'choice',
    default: 'gable',
    options: ['gable', 'steepGable', 'shed', 'saltbox', 'gambrel', 'barrel', 'stepped', 'dutchCurve', 'parapet', 'clipped'],
    label: 'Profile',
    affects: 'geometry',
    describe: 'Outline above the eave.',
  },
  opening: {
    type: 'choice',
    default: 'rect',
    options: ['none', 'loftDoor', 'glazed', ...OPENING_SHAPES],
    label: 'Upper Opening',
    affects: 'geometry',
    describe: 'Opening in the gable; “glazed” is glass from the floor to the roof.',
  },
  groundOpening: {
    type: 'choice',
    default: 'none',
    options: ['none', 'door', 'archDoor', 'archway', 'windows', 'barnDoors'],
    label: 'Ground Opening',
    affects: 'geometry',
    describe: 'Needs an eave height of at least 2.2 m.',
  },
  exteriorCladding: {
    type: 'choice',
    default: 'clapboard',
    options: CLADDINGS,
    label: 'Cladding',
    affects: 'geometry',
    describe: 'Cladding.',
  },
  interiorLining: { type: 'choice', default: 'drywall', options: LININGS, label: 'Lining', affects: 'geometry', describe: 'Lining.' },
  windowMullionStyle: {
    type: 'choice',
    default: 'cross',
    options: GLAZING,
    label: 'Glazing Bars',
    affects: 'geometry',
    describe: 'Glazing Bars.',
  },
  edge: {
    type: 'choice',
    default: 'bargeboard',
    options: ['none', 'bargeboard', 'coping'],
    label: 'Edge Trim',
    affects: 'geometry',
    describe: 'Timber bargeboard or a stone coping across the full thickness.',
  },
  width: { type: 'range', default: 5, min: 2.5, max: 14, step: 0.25, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  eaveHeight: {
    type: 'range',
    default: 2.6,
    min: 0,
    max: 8,
    step: 0.1,
    label: 'Eave Height (m)',
    affects: 'geometry',
    describe: 'Eave Height (m).',
  },
  rise: { type: 'range', default: 2.2, min: 0.4, max: 7, step: 0.1, label: 'Rise (m)', affects: 'geometry', describe: 'Rise (m).' },
  thickness: {
    type: 'range',
    default: 0.26,
    min: 0.14,
    max: 0.6,
    step: 0.01,
    label: 'Thickness (m)',
    affects: 'geometry',
    describe: 'Thickness (m).',
  },
  openingSize: {
    type: 'range',
    default: 1,
    min: 0.4,
    max: 2.6,
    step: 0.1,
    label: 'Opening Size (m)',
    affects: 'geometry',
    describe: 'Opening Size (m).',
  },
  steps: {
    type: 'range',
    default: 5,
    min: 3,
    max: 9,
    step: 1,
    label: 'Crow Steps',
    affects: 'geometry',
    describe: 'Step count per side on the stepped profile.',
  },
  unitScale: { type: 'range', default: 1, min: 0.6, max: 2.5, step: 0.1, label: 'Unit Size', affects: 'geometry', describe: 'Unit Size.' },
  finial: { type: 'toggle', default: false, label: 'Finial', affects: 'geometry', describe: 'Finial.' },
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
  reveal: {
    type: 'color',
    default: BASE.reveal,
    label: 'Reveal',
    affects: 'colors',
    describe: 'Reveal colour. Leave unset to follow the colorway.',
  },
  door: {
    type: 'color',
    default: BASE.door,
    label: 'Timber Door',
    affects: 'colors',
    describe: 'Timber Door colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  doorL: { axis: 'y', range: [0, 100], mode: 'rotate', describe: 'Left leaf swings inward' },
  doorR: { axis: 'y', range: [0, -100], mode: 'rotate', describe: 'Right leaf swings inward' },
  loftDoor: { axis: 'y', range: [0, -110], mode: 'rotate', describe: 'Loft door swings outward' },
};
export const detach = ['doorL', 'doorR', 'loftDoor', 'core', 'cladding', 'lining', 'frames', 'edge', 'glass'];
export const night = { interior: { color: '#ffd9a0', intensity: 0.9, distance: 9, describe: 'Warm interior light.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    r = W / 2,
    E = p.eaveHeight,
    A = E + p.rise,
    T = p.thickness,
    cz = T / 2 - 0.04;
  // Top edge, left to right. Everything (outline, coping, lining) reads from this one list.
  let top;
  const arc = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  if (p.profile === 'gable' || p.profile === 'steepGable')
    top = [
      [-r, E],
      [0, A],
      [r, E],
    ];
  if (p.profile === 'shed')
    top = [
      [-r, E],
      [r, A],
    ];
  if (p.profile === 'saltbox')
    top = [
      [-r, E],
      [r * 0.3, A],
      [r, E + p.rise * 0.42],
    ];
  if (p.profile === 'gambrel')
    top = [
      [-r, E],
      [-r * 0.68, E + p.rise * 0.62],
      [0, A],
      [r * 0.68, E + p.rise * 0.62],
      [r, E],
    ];
  if (p.profile === 'clipped')
    top = [
      [-r, E],
      [-r * 0.3, E + p.rise * 0.7 + p.rise * 0.02],
      [r * 0.3, E + p.rise * 0.72],
      [r, E],
    ];
  if (p.profile === 'barrel') top = arc(20, t => [-r * Math.cos(Math.PI * t), E + p.rise * Math.sin(Math.PI * t)]);
  if (p.profile === 'parapet')
    top = [
      [-r, E],
      [-r * 0.55, E],
      [-r * 0.55, A],
      [r * 0.55, A],
      [r * 0.55, E],
      [r, E],
    ];
  if (p.profile === 'stepped') {
    const n = p.steps,
      cap = r * 0.2,
      sw = (r - cap) / n,
      sh = p.rise / (n + 1);
    const left = [];
    for (let i = 0; i <= n; i++) {
      left.push([-r + sw * i, E + sh * (i ? i : 0)], [-r + sw * i, E + sh * (i + 1)]);
    }
    top = [...left, ...left.map(([x, y]) => [-x, y]).reverse()];
  }
  if (p.profile === 'dutchCurve') {
    const h = p.rise,
      half = [
        [-r, E],
        ...arc(7, t => [-r + r * 0.34 * Math.sin((t * Math.PI) / 2), E + h * 0.36 * (1 - Math.cos((t * Math.PI) / 2))]),
        [-r * 0.6, E + h * 0.36],
        [-r * 0.6, E + h * 0.46],
        ...arc(7, t => [-r * 0.6 + r * 0.28 * Math.sin((t * Math.PI) / 2), E + h * 0.46 + h * 0.26 * (1 - Math.cos((t * Math.PI) / 2))]),
        ...arc(8, t => [-r * 0.32 * Math.cos((t * Math.PI) / 2), E + h * 0.74 + h * 0.26 * Math.sin((t * Math.PI) / 2)]),
      ];
    top = [
      ...half,
      ...half
        .slice(0, -1)
        .map(([x, y]) => [-x, y])
        .reverse(),
    ];
  }
  // Convex profiles stay whole; stepped and curved ones become vertical strips that share edges.
  const outlines = [];
  if (['stepped', 'dutchCurve', 'parapet'].includes(p.profile)) {
    for (let i = 0; i < top.length - 1; i++) {
      const [a, b] = [top[i], top[i + 1]];
      if (b[0] - a[0] > 1e-4) outlines.push([[a[0], 0], [b[0], 0], b, a]);
    }
  } else outlines.push(tidy([[-r, 0], [r, 0], ...top.slice().reverse()]));
  if (E < 0.01)
    outlines.forEach((o, i) => {
      outlines[i] = tidy(o);
    });

  const L = { core: [], cladding: [], lining: [], frames: [], edge: [], glass: [], metal: [] },
    holes = [],
    g = { bars: p.windowMullionStyle, c: C.frame, glass: C.glass };
  const add = (poly, kind, door = false) => holes.push({ poly, kind, door });
  const peakX = p.profile === 'shed' ? r * 0.35 : p.profile === 'saltbox' ? r * 0.25 : 0,
    s = Math.min(p.openingSize, W * 0.42),
    ratio = { circle: 1, octagon: 1, loftDoor: 1.25, pointedArch: 1.7, roundArch: 1.5 }[p.opening] || 1.2;
  const h2 = Math.min(s * ratio, p.rise * 0.72),
    y0 = E + (E < 0.5 ? 0.25 : p.profile === 'stepped' || p.profile === 'dutchCurve' ? p.rise * 0.22 : -0.15);
  const glazed = p.opening === 'glazed' && outlines.length === 1;
  if (glazed) add(tidy(clipTo(insetPoly(outlines[0], 0.26), rectPoly(-r, r, 0.1, A))), 'glazed');
  else if (p.opening !== 'none')
    add(openingPoly(p.opening === 'loftDoor' || p.opening === 'glazed' ? 'rect' : p.opening, peakX, s, y0, y0 + h2), p.opening === 'loftDoor' ? 'loft' : 'window');
  if (E >= 2.2 && !glazed) {
    const dh = Math.min(E - 0.15, 2.3);
    if (p.groundOpening === 'door') add(openingPoly('rect', 0, 1, 0, Math.min(dh, 2.1)), 'door', true);
    if (p.groundOpening === 'archDoor')
      add(openingPoly(p.opening === 'pointedArch' ? 'pointedArch' : 'roundArch', 0, 1.7, 0, Math.min(E - 0.1, 2.8)), 'double', true);
    if (p.groundOpening === 'archway')
      add(openingPoly(p.profile === 'steepGable' ? 'pointedArch' : 'roundArch', 0, Math.min(W * 0.5, 3.6), 0, Math.min(E - 0.15, 4)), 'open', true);
    if (p.groundOpening === 'barnDoors') add(openingPoly('rect', 0, Math.min(W * 0.45, 3.4), 0, Math.min(E - 0.15, 3)), 'double', true);
    if (p.groundOpening === 'windows') {
      const n = Math.max(1, Math.floor(W / 2.2));
      for (let i = 0; i < n; i++) add(openingPoly('rect', -r + (W * (i + 0.5)) / n, 1, 0.9, dh - 0.1), 'window');
    }
  }
  const voids = holes.map(h => h.poly),
    cased = holes.map(h => insetPoly(h.poly, -0.07, h.door)),
    tone = [C.clad, C.clad2, C.clad3, C.trim];
  core(L.core, outlines, voids, -cz, cz, MASONRY.has(p.exteriorCladding) ? C.mortar : C.reveal);
  skin(L.cladding, p.exteriorCladding, 1, cz, outlines, cased, tone, p.unitScale, p.seed);
  skin(
    L.lining,
    p.interiorLining,
    -1,
    -cz,
    outlines,
    cased,
    p.interiorLining === 'exposedBrick' ? tone : [C.lining, C.lining2, C.lining3, C.trim],
    p.unitScale,
    p.seed + 1,
  );

  for (const { poly, kind, door } of holes) {
    const inner = insetPoly(poly, 0.05, door),
      [a, b, lo, hi] = boundsOf(inner),
      mid = (a + b) / 2;
    ring(L.frames, insetPoly(poly, -0.074, door), inner, -T / 2 - 0.012, T / 2 + 0.015, C.frame, door);
    if (kind === 'window') glaze(L.frames, L.glass, inner, { ...g, fw: 0.04 });
    if (kind === 'glazed') {
      // posts, a beam over a pair of doors in the middle, and a sheet of glass in every bay between them
      const n = Math.max(3, Math.round((b - a) / 1.5) | 1), w = (b - a) / n, rows = [lo, Math.min(2.25, hi - 0.4), ...(hi > 5.2 ? [4.6] : []), hi];
      for (let i = 0; i < n; i++) for (let j = 0; j < rows.length - 1; j++) {
        const q = clipTo(inner, rectPoly(a + w * i + (i ? 0.045 : 0), a + w * (i + 1) - (i < n - 1 ? 0.045 : 0), rows[j] + (j ? 0.06 : 0), rows[j + 1]));
        if (q && areaOf(q) > 0.02) glaze(L.frames, L.glass, tidy(q), { ...g, bars: 'frameless', fw: i === n >> 1 && !j ? 0.07 : 0.035 });
      }
      for (let i = 1; i < n; i++) { const q = clipTo(inner, rectPoly(a + w * i - 0.045, a + w * i + 0.045, lo, hi)); if (q) prism(L.frames, q, -T / 2 + 0.02, T / 2 + 0.02, C.frame); }
      for (const y of rows.slice(1, -1)) { const q = clipTo(inner, rectPoly(a, b, y, y + 0.06)); if (q) prism(L.frames, q, -T / 2 + 0.03, T / 2 + 0.01, C.frame); }
      for (const s of [-1, 1]) for (const z of [-0.07, 0.07]) addWire(L.metal, [s * 0.09, 0.95, z], [s * 0.09, 1.25, z], C.metal, 0.013);
    }
    const board = (key, hx, q) => {
      const S = [],
        piv = pivot(key, [hx, 0, kind === 'loft' ? T / 2 : 0]),
        l = q.map(([x, y]) => [x - hx, y]),
        [x0, x1, yb, yt] = boundsOf(l),
        n = Math.max(3, Math.round((x1 - x0) / 0.16));
      prism(S, l, -0.02, 0.02, C.door);
      for (let i = 0; i < n; i++) {
        const k = clipTo(l, rectPoly(x0 + ((x1 - x0) * i) / n + 0.004, x0 + ((x1 - x0) * (i + 1)) / n - 0.004, yb, yt));
        if (k) prism(S, k, 0.018, 0.03, C.door);
      }
      for (const y of [yb + 0.2, yb + (yt - yb) * 0.62]) {
        const k = clipTo(l, rectPoly(x0, x1, y, y + 0.09));
        if (k) for (const z of [1, -1]) prism(S, k, z * 0.02, z * 0.045, C.frame);
      }
      const M = [];
      const lx = Math.abs(x0) > Math.abs(x1) ? x0 + 0.08 : x1 - 0.08;
      if (yt - yb > 1.5) for (const z of [-0.07, 0.07]) addWire(M, [lx, 0.95, z], [lx, 1.2, z], C.metal, 0.013);
      assemble(
        piv,
        [
          [key + '_leaf', S, MAT],
          [key + '_hardware', M, METAL],
        ],
        p.mergeForProduction,
      );
      root.add(piv);
    };
    const leafBase = door ? inner.map(([x, y]) => [x, Math.max(0.02, y)]) : inner;
    if (kind === 'door') board('doorL', a, leafBase);
    if (kind === 'double') {
      board('doorL', a, clipTo(leafBase, rectPoly(a, mid - 0.003, 0, 99)));
      board('doorR', b, clipTo(leafBase, rectPoly(mid + 0.003, b, 0, 99)));
    }
    if (kind === 'loft') {
      board('loftDoor', a, inner);
      addBeam(L.edge, [mid, hi + 0.35, -T], [mid, hi + 0.35, T / 2 + 0.7], 0.12, 0.12, C.frame);
      addWire(L.metal, [mid, hi + 0.3, T / 2 + 0.6], [mid, hi - 0.1, T / 2 + 0.6], C.metal, 0.012);
    }
  }
  // Edge trim is a run of quads offset from the same top edge, mitred at every vertex.
  if (p.edge !== 'none') {
    const w = p.edge === 'coping' ? 0.09 : 0.17,
      z0 = p.edge === 'coping' ? -T / 2 - 0.05 : T / 2 - 0.005,
      z1 = p.edge === 'coping' ? T / 2 + 0.06 : T / 2 + 0.04,
      sgn = p.edge === 'coping' ? 1 : -1;
    const nrm = top.slice(0, -1).map((a, i) => {
      const b = top[i + 1],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
    const off = top.map((q, i) => {
      const a = nrm[Math.max(0, i - 1)],
        b = nrm[Math.min(nrm.length - 1, i)],
        k = 1 + a[0] * b[0] + a[1] * b[1],
        m = k < 0.2 ? 1 : 1 / k;
      return [q[0] + (a[0] + b[0]) * m * w * sgn, q[1] + (a[1] + b[1]) * m * w * sgn];
    });
    for (let i = 0; i < top.length - 1; i++) {
      let q = [top[i], top[i + 1], off[i + 1], off[i]];
      if (areaOf(q) < 0) q = q.reverse();
      if (areaOf(q) > 1e-5) prism(L.edge, q, z0, z1, C.trim);
    }
  }
  if (p.finial) {
    const [fx, fy] = top.reduce((m, q) => (q[1] > m[1] ? q : m));
    span(L.edge, fx - 0.13, fx + 0.13, fy + 0.02, fy + 0.3, -0.13, 0.13, C.trim);
    span(L.edge, fx - 0.045, fx + 0.045, fy + 0.3, fy + 1.05, -0.045, 0.045, C.trim);
    span(L.edge, fx - 0.24, fx + 0.24, fy + 0.68, fy + 0.77, -0.045, 0.045, C.trim);
  }
  assemble(
    root,
    [
      ['core', L.core, MAT],
      ['cladding', L.cladding, MAT],
      ['lining', L.lining, MAT],
      ['frames', L.frames, MAT],
      ['edge', L.edge, MAT],
      ['glass', L.glass, GLASS],
      ['hardware', L.metal, METAL],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: A, t: T };
  return root;
}
