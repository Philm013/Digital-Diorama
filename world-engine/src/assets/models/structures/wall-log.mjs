/*
 * Log Wall: stacked logs with crossed corner ends that interlock with a second log wall set at half a course. Round,
 * D-shaped or hewn profiles, chinking, and framed doors and windows.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addCylinder, addExtrusion, addTube, assemble, BASE, bindPart, boundsOf, clipTo, COLORWAYS, core, GLASS, glaze,
  GLAZING, insetPoly, MAT, METAL, NOW, openingPoly, rectPoly, ring, rng, round, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-log',
  name: 'Log Wall',
  category: 'Walls',
  summary:
    'Stacked logs with crossed corner ends that interlock with a second log wall set at half a course. Round, D-shaped or hewn profiles, chinking, and framed doors and windows.',
};
export const VARIANTS = {
  'round-log-window': { label: 'Round logs, window', params: {} },
  'round-log-door': { label: 'Round logs, door', params: { opening: 'door', width: 4 } },
  'hewn-chinked': {
    label: 'Hewn and chinked',
    params: { profile: 'hewn', logSize: 0.3, chinking: true, opening: 'doorAndWindow', width: 6, colorway: 'cottage', clad: '#8a6b4c' },
  },
  'd-log-modern': {
    label: 'D-log, picture window',
    params: { profile: 'dLog', logSize: 0.18, opening: 'window', openingWidth: 2, width: 5, colorway: 'nordic-timber', clad: '#c39a63' },
  },
  'solid-side': { label: 'Solid side wall', params: { opening: 'none', width: 5, courseOffset: true } },
  'low-stockade': { label: 'Low log wall', params: { opening: 'none', height: 1.1, width: 4, logSize: 0.28 } },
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
    default: 'forest-cabin',
    options: Object.keys(COLORWAYS),
    label: 'Colorway',
    affects: 'colors',
    describe: 'Palette shared across the kit.',
  },
  profile: {
    type: 'choice',
    default: 'round',
    options: ['round', 'dLog', 'hewn'],
    label: 'Log Profile',
    affects: 'geometry',
    describe: 'Log Profile.',
  },
  opening: {
    type: 'choice',
    default: 'window',
    options: ['none', 'window', 'door', 'doorAndWindow'],
    label: 'Opening',
    affects: 'geometry',
    describe: 'Opening.',
  },
  windowMullionStyle: {
    type: 'choice',
    default: 'cross',
    options: GLAZING,
    label: 'Glazing Bars',
    affects: 'geometry',
    describe: 'Glazing Bars.',
  },
  width: {
    type: 'range',
    default: 4.5,
    min: 2,
    max: 12,
    step: 0.25,
    label: 'Width (m)',
    affects: 'geometry',
    describe: 'Between wall centrelines, excluding crossed ends.',
  },
  height: { type: 'range', default: 2.7, min: 0.6, max: 5, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  logSize: {
    type: 'range',
    default: 0.24,
    min: 0.14,
    max: 0.45,
    step: 0.01,
    label: 'Log Size (m)',
    affects: 'geometry',
    describe: 'Log Size (m).',
  },
  overhang: {
    type: 'range',
    default: 0.35,
    min: 0,
    max: 0.8,
    step: 0.05,
    label: 'Corner Overhang (m)',
    affects: 'geometry',
    describe: 'Corner Overhang (m).',
  },
  openingWidth: {
    type: 'range',
    default: 1.1,
    min: 0.5,
    max: 3,
    step: 0.1,
    label: 'Window Width (m)',
    affects: 'geometry',
    describe: 'Window Width (m).',
  },
  chinking: { type: 'toggle', default: false, label: 'Chinking', affects: 'geometry', describe: 'Pale mortar between logs.' },
  crossEnds: {
    type: 'toggle',
    default: true,
    label: 'Crossed Log Ends',
    affects: 'geometry',
    describe: 'Short stubs of the crossing wall at each corner.',
  },
  courseOffset: {
    type: 'toggle',
    default: false,
    label: 'Half-Course Offset',
    affects: 'geometry',
    describe: 'Turn on for walls that cross this one.',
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
  door: {
    type: 'color',
    default: BASE.door,
    label: 'Timber Door',
    affects: 'colors',
    describe: 'Timber Door colour. Leave unset to follow the colorway.',
  },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  doorL: { axis: 'y', range: [0, 95], mode: 'rotate', describe: 'Door swings inward' },
  casement: { axis: 'y', range: [0, -70], mode: 'rotate', describe: 'Casement swings inward' },
};
export const detach = ['doorL', 'casement', 'logs', 'ends', 'chinking', 'frames', 'glass'];
export const night = { interior: { color: '#ffcf8f', intensity: 0.9, distance: 7, describe: 'Lamp light.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    D = p.logSize,
    n = Math.max(2, Math.round(p.height / D)),
    pitch = D,
    H = n * pitch,
    L = [],
    En = [],
    Ch = [],
    F = [],
    G = [],
    R = rng(p.seed),
    tn = [C.clad, C.clad2, C.clad3],
    ops = [],
    w2 = W / 2;
  const headFit = y => Math.min(H - pitch * 0.6, y);
  if (p.opening === 'window') ops.push([0, p.openingWidth, 0.95, headFit(2.1), 'w']);
  if (p.opening === 'door') ops.push([0, 1, 0, headFit(2.1), 'd']);
  if (p.opening === 'doorAndWindow')
    ops.push([-W * 0.22, 1, 0, headFit(2.1), 'd'], [W * 0.22, Math.min(p.openingWidth, W * 0.35), 0.95, headFit(2.1), 'w']);
  // Cross-section outline in [z, y], shared by wall logs and corner stubs.
  const r = (D / 2) * 1.06,
    sec =
      p.profile === 'hewn' && NOW.detail === 'far'
        ? [[-D * 0.42, -D * 0.4], [D * 0.42, -D * 0.4], [D * 0.42, D * 0.4], [-D * 0.42, D * 0.4]]
        : p.profile === 'hewn'
        ? [
            [-D * 0.36, -D * 0.4],
            [D * 0.36, -D * 0.4],
            [D * 0.42, -D * 0.33],
            [D * 0.42, D * 0.33],
            [D * 0.36, D * 0.4],
            [-D * 0.36, D * 0.4],
            [-D * 0.42, D * 0.33],
            [-D * 0.42, -D * 0.33],
          ]
        : p.profile === 'dLog'
          ? [
              [-D * 0.45, -D / 2],
              [D * 0.2, -D / 2],
              ...Array.from({ length: 7 }, (_, i) => {
                const a = (-Math.PI / 2) * 0.8 + (Math.PI * 0.8 * i) / 6;
                return [D * 0.2 + D * 0.38 * Math.cos(a), (D / 2) * 0.98 * Math.sin(a)];
              }),
              [D * 0.2, D / 2],
              [-D * 0.45, D / 2],
            ]
          : Array.from({ length: round(14) }, (_, i, a = (i * 2 * Math.PI) / round(14)) => [r * Math.cos(a), r * Math.sin(a)]);
  const alongX = (list, a, b, y, z, c) => {
    if (b - a < 0.02) return;
    addExtrusion(
      list,
      sec.map(([q, v]) => [-q, v]),
      a,
      b,
      c,
      new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, y, z),
    );
  };
  const alongZ = (list, x, y, a, b, c) => addExtrusion(list, sec, a, b, c, new THREE.Matrix4().setPosition(x, y, 0));
  const off = p.courseOffset ? 0.5 : 0,
    end = (a, b, y) => {
      const e = [a, b];
      for (const x of e)
        if (p.profile === 'round')
          addCylinder(En, r * 0.86, r * 0.86, 0.006, 14, x + (x < 0 ? -0.003 : 0.003), y, 0, C.lining, 0, 0, Math.PI / 2);
    };
  for (let j = 0; j < n + (off ? 0 : 0); j++) {
    const y = (j + 0.5 + off) * pitch,
      c = tn[Math.floor(R() * 3)],
      xe = w2 + p.overhang * (0.88 + R() * 0.2);
    let cuts = [[-xe, xe]];
    for (const [cx, w, lo, hi] of ops)
      if (y + pitch * 0.42 > lo && y - pitch * 0.42 < hi)
        cuts = cuts.flatMap(([a, b]) => [
          [a, Math.min(b, cx - w / 2)],
          [Math.max(a, cx + w / 2), b],
        ]);
    cuts.forEach(([a, b]) => alongX(L, a, b, y, 0, c));
    end(-xe, xe, y);
    if (p.crossEnds)
      for (const x of [-w2, w2]) {
        const yc = y + (off ? -0.5 : 0.5) * pitch,
          ze = p.overhang * (0.88 + R() * 0.2);
        if (yc > H + pitch * 0.4 || yc < 0) continue;
        alongZ(En, x, yc, -p.overhang - D * 0.5, ze, tn[Math.floor(R() * 3)]);
        if (p.profile === 'round') addCylinder(En, r * 0.86, r * 0.86, 0.006, 14, x, yc, ze + 0.003, C.lining, Math.PI / 2);
      }
  }
  if (off) {
    // Half-log sill: closes the gap under a wall that starts half a course up.
    const half = clipTo(sec, rectPoly(-9, 9, 0, 9)),
      m = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    let runs = [[-w2 - p.overhang * 0.9, w2 + p.overhang * 0.9]];
    for (const [cx, w, lo] of ops)
      if (lo < pitch / 2)
        runs = runs.flatMap(([a, b]) => [
          [a, Math.min(b, cx - w / 2)],
          [Math.max(a, cx + w / 2), b],
        ]);
    for (const [a, b] of runs) if (b - a > 0.02 && half) addExtrusion(L, half.map(([q, v]) => [-q, v]), a, b, tn[0], m);
  }
  const voids = ops.map(([cx, w, lo, hi]) => openingPoly('rect', cx, w, lo, hi));
  if (p.chinking || p.profile !== 'round') {
    const z = p.chinking ? D * 0.33 : D * 0.3;
    core(Ch, [rectPoly(-w2, w2, 0, H + off * pitch)], voids, -z, z, p.chinking ? C.mortar : C.clad2);
  } else core(Ch, [rectPoly(-w2, w2, 0.01, H + off * pitch - D * 0.3)], voids, -D * 0.2, D * 0.2, C.clad2);
  ops.forEach(([cx, w, lo, hi, kind], i) => {
    const poly = voids[i],
      door = kind === 'd',
      inner = insetPoly(poly, 0.05, door),
      [a, b, y0, y1] = boundsOf(inner),
      t = D * 0.56;
    ring(F, insetPoly(poly, -0.07, door), inner, -t, t, C.trim, door);
    if (!door) {
      span(F, a - 0.16, b + 0.16, lo - 0.1, lo - 0.04, t - 0.02, t + 0.09, C.trim);
      const k = Math.max(1, Math.round((b - a) / 0.8)),
        g = { c: C.frame, glass: C.glass, bars: p.windowMullionStyle, fw: 0.045 };
      for (let q = 0; q < k; q++) {
        const s0 = a + ((b - a) * q) / k,
          s1 = a + ((b - a) * (q + 1)) / k;
        if (q < k - 1) glaze(F, G, rectPoly(s0, s1, y0, y1), g);
        else {
          const piv = pivot('casement', [s1, 0, 0]),
            f = [],
            gl = [];
          glaze(f, gl, rectPoly(s0 - s1 + 0.003, -0.003, y0 + 0.003, y1 - 0.003), g);
          assemble(
            piv,
            [
              ['casement_frame', f, MAT],
              ['casement_glass', gl, GLASS],
            ],
            p.mergeForProduction,
          );
          root.add(piv);
        }
      }
    } else {
      const piv = pivot('doorL', [a, 0, 0]),
        f = [],
        m = [],
        dw = b - a;
      for (let q = 0; q < 5; q++) span(f, (dw * q) / 5 + 0.004, (dw * (q + 1)) / 5 - 0.004, 0.02, y1 - 0.004, -0.024, 0.024, C.door);
      for (const y of [0.3, y1 - 0.45]) {
        span(f, 0.03, dw - 0.03, y, y + 0.14, -0.055, -0.024, C.door);
        span(m, 0, dw * 0.7, y + 0.045, y + 0.095, 0.024, 0.032, C.metal);
      }
      addTube(
        m,
        [
          [dw - 0.12, 0.95, 0.03],
          [dw - 0.12, 1.0, 0.09],
          [dw - 0.12, 1.15, 0.09],
          [dw - 0.12, 1.2, 0.03],
        ],
        0.012,
        C.metal,
        12,
        6,
      );
      assemble(
        piv,
        [
          ['door_leaf', f, MAT],
          ['door_iron', m, METAL],
        ],
        p.mergeForProduction,
      );
      root.add(piv);
      span(F, a, b, 0, 0.018, -t, t, C.trim);
    }
  });
  assemble(
    root,
    [
      ['logs', L, MAT],
      ['ends', En, MAT],
      ['chinking', Ch, MAT],
      ['frames', F, MAT],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: D };
  return root;
}
