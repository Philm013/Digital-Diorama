/*
 * Chimney & Hearth: chimney stacks alone or as a full chimney breast with a real firebox, mantel and logs below.
 * Pots, cowls and corbelling are included. Set Stack Base to where the roof starts.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addCylinder, addExtrusion, addLathe, addTube, addWire, assemble, BASE, bindPart, box, COLORWAYS, core, EMIT, GLASS,
  insetPoly, MAT, METAL, moved, openingPoly, place, prism, rectPoly, ring, skin, SMOOTH, span, sweepX, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'chimney-hearth',
  name: 'Chimney & Hearth',
  category: 'Structure',
  summary:
    'Chimney stacks alone or as a full chimney breast with a real firebox, mantel and logs below. Pots, cowls and corbelling are included. Set Stack Base to where the roof starts.',
};
export const VARIANTS = {
  'brick-stack': { label: 'Brick stack', params: { mode: 'stack', height: 2.4 } },
  'stone-inglenook': {
    label: 'Stone inglenook',
    params: { finish: 'rubble', opening: 'segmentalArch', openingWidth: 1.4, width: 2.2, height: 6, colorway: 'cottage' },
  },
  'georgian-mantel': { label: 'Georgian mantel', params: { finish: 'plaster', mantel: 'classical', height: 6, colorway: 'limestone' } },
  'modern-linear': {
    label: 'Modern linear fire',
    params: { finish: 'boardFormed', mantel: 'none', opening: 'linear', width: 2.4, height: 5, cap: 'flue', colorway: 'monochrome' },
  },
  'tudor-twist': { label: 'Tudor clustered stacks', params: { mode: 'stack', cap: 'twisted', width: 1.6, height: 2.8 } },
  'beehive-adobe': { label: 'Kiva fireplace', params: { mode: 'kiva', width: 1.2, height: 4.2, colorway: 'desert-adobe' } },
  'stove-flue': { label: 'Stove and flue', params: { mode: 'stove', height: 4.5, colorway: 'nordic-timber' } },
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
    default: 'heritage-brick',
    options: Object.keys(COLORWAYS),
    label: 'Colorway',
    affects: 'colors',
    describe: 'Palette shared across the kit.',
  },
  mode: {
    type: 'choice',
    default: 'full',
    options: ['full', 'stack', 'hearth', 'kiva', 'stove'],
    label: 'Mode',
    affects: 'geometry',
    describe: 'Full runs from hearth to pots. Hearth stops at the stack base.',
  },
  finish: {
    type: 'choice',
    default: 'brickEnglish',
    options: ['brick', 'brickEnglish', 'brickBanded', 'rubble', 'ledgestone', 'ashlar', 'plaster', 'boardFormed', 'squareTile'],
    label: 'Finish',
    affects: 'geometry',
    describe: 'Finish.',
  },
  opening: {
    type: 'choice',
    default: 'rect',
    options: ['rect', 'roundArch', 'segmentalArch', 'linear'],
    label: 'Firebox',
    affects: 'geometry',
    describe: 'Firebox.',
  },
  mantel: {
    type: 'choice',
    default: 'beam',
    options: ['none', 'beam', 'classical'],
    label: 'Mantel',
    affects: 'geometry',
    describe: 'Mantel.',
  },
  cap: {
    type: 'choice',
    default: 'pots',
    options: ['pots', 'flue', 'twisted', 'slab'],
    label: 'Cap',
    affects: 'geometry',
    describe: 'Cap.',
  },
  width: {
    type: 'range',
    default: 1.7,
    min: 0.5,
    max: 4,
    step: 0.1,
    label: 'Breast Width (m)',
    affects: 'geometry',
    describe: 'Breast Width (m).',
  },
  depth: { type: 'range', default: 0.65, min: 0.45, max: 1.2, step: 0.05, label: 'Depth (m)', affects: 'geometry', describe: 'Depth (m).' },
  height: {
    type: 'range',
    default: 6.5,
    min: 1.2,
    max: 12,
    step: 0.1,
    label: 'Total Height (m)',
    affects: 'geometry',
    describe: 'Total Height (m).',
  },
  stackBase: {
    type: 'range',
    default: 2.7,
    min: 1.6,
    max: 8,
    step: 0.1,
    label: 'Stack Base (m)',
    affects: 'geometry',
    describe: 'Height where the breast narrows to the stack.',
  },
  openingWidth: {
    type: 'range',
    default: 0.95,
    min: 0.5,
    max: 3,
    step: 0.05,
    label: 'Firebox Width (m)',
    affects: 'geometry',
    describe: 'Firebox Width (m).',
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
  trim: {
    type: 'color',
    default: BASE.trim,
    label: 'Trim',
    affects: 'colors',
    describe: 'Trim colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  metal: {
    type: 'color',
    default: BASE.metal,
    label: 'Metal',
    affects: 'colors',
    describe: 'Metal colour. Leave unset to follow the colorway.',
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
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
  glow: {
    type: 'color',
    default: BASE.glow,
    label: 'Light',
    affects: 'colors',
    describe: 'Light colour. Leave unset to follow the colorway.',
  },
  glass: {
    type: 'color',
    default: BASE.glass,
    label: 'Glass',
    affects: 'colors',
    describe: 'Glass colour. Leave unset to follow the colorway.',
  },
};
export const rig = { stoveDoor: { axis: 'y', range: [0, -105], mode: 'rotate', describe: 'Stove door opens' } };
export const detach = ['stoveDoor', 'breast', 'stack', 'mantel', 'pots', 'fire'];
export const night = { fire: { color: '#ff9d4a', intensity: 1.6, distance: 5, describe: 'Embers and flames.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    D = p.depth,
    H = p.height,
    w2 = W / 2,
    B = [],
    K = [],
    Mt = [],
    Po = [],
    M = [],
    E = [],
    Sm = [],
    G = [],
    tone = ['rubble', 'ledgestone', 'ashlar'].includes(p.finish)
      ? [C.stone, C.stone2, C.stone3, C.trim]
      : p.finish === 'plaster'
        ? [C.lining, C.lining, C.lining, C.trim]
        : [C.clad, C.clad2, C.clad3, C.trim];
  const fire = (x, y, z, w) => {
    for (const s of [-1, 1]) addCylinder(M, 0.012, 0.012, 0.3, 6, x + s * w * 0.3, y + 0.06, z, C.metal, Math.PI / 2);
    for (let i = 0; i < 3; i++)
      addCylinder(
        Mt,
        0.045,
        0.05,
        w * 0.75,
        9,
        x + (i - 1) * 0.02,
        y + 0.12 + (i === 2 ? 0.085 : 0),
        z + (i === 2 ? 0 : (i - 0.5) * 0.12),
        i & 1 ? C.door : C.reveal,
        0,
        i * 0.18,
        Math.PI / 2,
      );
    for (let i = 0; i < 5; i++)
      E.push({
        g: new THREE.ConeGeometry(0.045 + (i % 2) * 0.02, 0.2 + (i % 3) * 0.08, 6).translate(
          x + (i - 2) * w * 0.13,
          y + 0.3 + (i % 3) * 0.03,
          z,
        ),
        c: C.glow,
      });
  };
  // Box clad on four sides, with optional openings on the front.
  const clad = (l, w, d, y0, y1, holes = [], zc = 0) =>
    [
      [0, w / 2, d / 2],
      [Math.PI / 2, d / 2, w / 2],
      [Math.PI, w / 2, d / 2],
      [-Math.PI / 2, d / 2, w / 2],
    ].forEach(([ry, half, out], i) => {
      const k = l.length;
      skin(l, p.finish, 1, out - 0.035, [rectPoly(-half, half, y0, y1)], i ? [] : holes, tone, 1, i + 1);
      moved(l, place(0, 0, zc).multiply(new THREE.Matrix4().makeRotationY(ry)), k);
    });
  const solid = (l, w, d, y0, y1, zc = 0) =>
    span(l, -w / 2 + 0.036, w / 2 - 0.036, y0, y1, zc - d / 2 + 0.036, zc + d / 2 - 0.036, C.mortar);
  if (p.mode === 'kiva') {
    const R = w2,
      prof = [
        [R * 1.05, 0],
        [R * 1.05, 0.35],
        [R, 0.4],
        [R * 1.02, 0.8],
        [R * 0.86, 1.25],
        [R * 0.55, 1.7],
        [R * 0.4, 2.1],
        [R * 0.36, H],
      ],
      seg = 40;
    const v = [];
    const pts = new THREE.SplineCurve(prof.map(q => new THREE.Vector2(...q))).getPoints(40),
      arch = (a, y) => {
        const x = R * Math.sin(a);
        return Math.cos(a) > 0 && y > 0.42 && y < 1.12 && Math.abs(x) < 0.34 * Math.sqrt(Math.max(0, 1 - ((y - 0.42) / 0.7) ** 2.4));
      };
    for (let j = 0; j < pts.length - 1; j++)
      for (let i = 0; i < seg; i++) {
        const a0 = (2 * Math.PI * i) / seg,
          a1 = (2 * Math.PI * (i + 1)) / seg;
        if (arch((a0 + a1) / 2, (pts[j].y + pts[j + 1].y) / 2)) continue;
        const q = (r, a, y) => [r * Math.sin(a), y, r * Math.cos(a)],
          A = q(pts[j].x, a0, pts[j].y),
          B2 = q(pts[j].x, a1, pts[j].y),
          D2 = q(pts[j + 1].x, a1, pts[j + 1].y),
          F2 = q(pts[j + 1].x, a0, pts[j + 1].y);
        v.push(...A, ...B2, ...D2, ...A, ...D2, ...F2);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    Sm.push({ g, c: C.clad });
    addLathe(
      B,
      [
        [0.01, 1.2],
        [R * 0.6, 1.1],
        [R * 0.86, 0.75],
        [R * 0.86, 0.4],
        [0.01, 0.4],
      ].reverse(),
      24,
      0,
      0,
      0,
      C.reveal,
    );
    B.at(-1).g.scale(-1, 1, 1);
    addTube(
      Sm,
      Array.from({ length: 15 }, (_, i) => {
        const a = (Math.PI * i) / 14,
          x = 0.36 * Math.cos(a),
          y = 0.42 + 0.72 * Math.sin(a);
        return [x, y, Math.sqrt(Math.max(0, (R * 1.0) ** 2 - x * x)) * (y > 0.95 ? 0.96 : 1.01)];
      }),
      0.05,
      C.trim,
      40,
      8,
    );
    addCylinder(Sm, R * 1.35, R * 1.4, 0.38, 36, 0, 0.19, 0, C.stone);
    fire(0, 0.42, R * 0.25, 0.42);
    addCylinder(Po, R * 0.42, R * 0.42, 0.08, 24, 0, H + 0.02, 0, C.trim);
  } else if (p.mode === 'stove') {
    span(B, -0.65, 0.65, 0, 0.05, -0.6, 0.65, C.stone);
    for (const x of [-1, 1]) for (const z of [-1, 1]) addWire(M, [x * 0.24, 0.05, z * 0.17], [x * 0.22, 0.32, z * 0.15], C.metal, 0.02);
    const poly = rectPoly(-0.3, 0.3, 0.3, 0.95),
      win = rectPoly(-0.23, 0.23, 0.38, 0.82);
    core(M, [poly], [win], 0.18, 0.22, C.metal);
    span(M, -0.3, 0.3, 0.3, 0.95, -0.22, -0.18, C.metal);
    for (const s of [-1, 1]) span(M, s < 0 ? -0.3 : 0.26, s < 0 ? -0.26 : 0.3, 0.3, 0.95, -0.18, 0.18, C.metal);
    span(M, -0.26, 0.26, 0.3, 0.36, -0.18, 0.18, C.metal);
    span(M, -0.34, 0.34, 0.95, 0.99, -0.26, 0.27, C.metal);
    const piv = pivot('stoveDoor', [0.25, 0, 0.225]),
      f = [],
      g = [];
    ring(f, rectPoly(-0.5, 0, 0.36, 0.84), rectPoly(-0.44, -0.06, 0.42, 0.78), 0, 0.03, C.metal);
    g.push({ g: box(0.39, 0.37, 0.008, -0.25, 0.6, 0.014), c: C.glass });
    addWire(f, [-0.47, 0.55, 0.03], [-0.47, 0.65, 0.07], C.door, 0.014);
    assemble(
      piv,
      [
        ['stove_door', f, METAL],
        ['stove_glass', g, GLASS],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
    fire(0, 0.36, 0, 0.38);
    addWire(M, [0, 0.99, -0.08], [0, H, -0.08], C.metal, 0.075, 20);
    for (let y = 1.7; y < H; y += 0.9) addCylinder(M, 0.082, 0.082, 0.04, 20, 0, y, -0.08, C.metal);
    addLathe(
      M,
      [
        [0.13, 0],
        [0.13, 0.03],
        [0.02, 0.14],
      ],
      18,
      0,
      H + 0.1,
      -0.08,
      C.metal,
    );
    for (let i = 0; i < 4; i++)
      addWire(
        M,
        [0.075 * Math.cos(i * 1.57), H, -0.08 + 0.075 * Math.sin(i * 1.57)],
        [0.1 * Math.cos(i * 1.57), H + 0.11, -0.08 + 0.1 * Math.sin(i * 1.57)],
        C.metal,
        0.007,
        5,
      );
  } else {
    const st = p.mode === 'stack',
      yS = st ? 0 : p.mode === 'hearth' ? H : Math.min(p.stackBase, H - 0.6),
      sw = st ? W * 0.95 : Math.max(0.6, W * 0.5),
      sd = st ? D : D * 0.85;
    if (!st) {
      const lin = p.opening === 'linear',
        fw = Math.min(p.openingWidth * (lin ? 1.6 : 1), W - 0.4),
        y0 = lin ? 0.55 : 0.08,
        fh = lin ? 0.4 : Math.min(0.95, fw * 0.95),
        op = openingPoly(lin ? 'rect' : p.opening, 0, fw, y0, y0 + fh),
        fd = D - 0.12;
      const hearthTop = lin ? 0.0 : 0.08;
      core(B, [rectPoly(-w2 + 0.036, w2 - 0.036, 0, yS)], [op], D / 2 - 0.2, D / 2 - 0.036, C.mortar);
      span(B, -w2 + 0.036, w2 - 0.036, y0 + fh + 0.05, yS, -D / 2 + 0.036, D / 2 - 0.2, C.mortar);
      span(B, -w2 + 0.036, w2 - 0.036, 0, y0, -D / 2 + 0.036, D / 2 - 0.2, C.mortar);
      span(B, -w2 + 0.036, w2 - 0.036, y0, y0 + fh + 0.05, -D / 2 + 0.036, -D / 2 + 0.12, C.reveal);
      for (const s of [-1, 1])
        span(B, s < 0 ? -w2 + 0.036 : fw / 2, s < 0 ? -fw / 2 : w2 - 0.036, y0, y0 + fh + 0.05, -D / 2 + 0.12, D / 2 - 0.2, C.reveal);
      const vs = p.mantel === 'classical' || lin ? 0.02 : 0.14,
        sur = insetPoly(op, -vs, !lin);
      clad(B, W, D, 0, yS, [sur]);
      if (vs > 0.05)
        for (let i = 1; i < op.length; i++) {
          const j = (i + 1) % op.length,
            len = Math.hypot(op[j][0] - op[i][0], op[j][1] - op[i][1]),
            m = Math.max(1, Math.round(len / 0.11)),
            at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          for (let e = 0; e < m; e++)
            prism(
              B,
              [
                at(sur[i], sur[j], (e + 0.04) / m),
                at(sur[i], sur[j], (e + 0.96) / m),
                at(op[i], op[j], (e + 0.96) / m),
                at(op[i], op[j], (e + 0.04) / m),
              ],
              D / 2 - 0.036,
              D / 2 + 0.012,
              [C.trim, C.stone][(i + e) % 2],
            );
        }
      else ring(M, sur, op, D / 2 - 0.036, D / 2 + 0.01, C.metal, !lin);
      if (!lin) span(B, -w2 - 0.1, w2 + 0.1, 0, hearthTop, D / 2 - 0.2, D / 2 + 0.45, C.stone);
      if (lin) {
        const n = Math.round(fw / 0.12);
        for (let i = 0; i < n; i++)
          E.push({
            g: new THREE.ConeGeometry(0.03, 0.14 + (i % 3) * 0.05, 6).translate(-fw / 2 + (fw * (i + 0.5)) / n, y0 + 0.12, D * 0.1),
            c: C.glow,
          });
        span(M, -fw / 2, fw / 2, y0, y0 + 0.04, D * 0.1 - 0.06, D * 0.1 + 0.06, C.metal);
        G.push({ g: box(fw - 0.02, fh - 0.02, 0.008, 0, y0 + fh / 2, D / 2 - 0.05), c: C.glass });
      } else fire(0, y0, 0.02, fw * 0.6);
      void fd;
      const my = Math.max(1.25, y0 + fh + 0.24);
      if (p.mantel === 'beam') {
        span(Mt, -w2 - 0.05, w2 + 0.05, my, my + 0.17, D / 2 - 0.01, D / 2 + 0.2, C.door);
        for (const s of [-1, 1])
          addExtrusion(
            Mt,
            [
              [0, 0],
              [0.06, 0],
              [0.16, 0.18],
              [0, 0.18],
            ],
            -0.05,
            0.05,
            C.stone,
            new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(s * (w2 - 0.2), my - 0.18, D / 2),
          );
      }
      if (p.mantel === 'classical') {
        const mw = Math.min(w2 - 0.05, fw / 2 + 0.36);
        for (const s of [-1, 1]) {
          const a = s < 0 ? -mw : mw - 0.26;
          span(Mt, a, a + 0.26, 0.08, my - 0.02, D / 2, D / 2 + 0.07, C.trim);
          span(Mt, a - 0.02, a + 0.28, 0.08, 0.24, D / 2, D / 2 + 0.1, C.trim);
          for (let i = 0; i < 4; i++)
            span(Mt, a + 0.045 + i * 0.047, a + 0.07 + i * 0.047, 0.34, my - 0.12, D / 2 + 0.07, D / 2 + 0.082, C.trim);
        }
        span(Mt, -mw, mw, y0 + fh + 0.03, my, D / 2, D / 2 + 0.08, C.trim);
        span(Mt, -mw * 0.3, mw * 0.3, y0 + fh + 0.07, my - 0.05, D / 2 + 0.08, D / 2 + 0.095, C.lining3);
        sweepX(
          Mt,
          [
            [0, 0],
            [0.1, 0],
            [0.13, 0.04],
            [0.19, 0.06],
            [0.22, 0.1],
            [0.22, 0.13],
            [0, 0.13],
          ],
          -mw - 0.1,
          mw + 0.1,
          C.trim,
          my,
          D / 2,
        );
      }
      if (p.mode === 'full')
        for (let i = 0; i < 5; i++) {
          const q = 1 - i / 5,
            ww = sw + (W - sw) * q,
            dd = sd + (D - sd) * q;
          span(K, -ww / 2, ww / 2, yS + i * 0.09, yS + (i + 1) * 0.09, -dd / 2, dd / 2, tone[i % 2]);
        }
    }
    if (p.mode !== 'hearth') {
      const a = st ? 0 : yS + 0.45,
        top = H - 0.45;
      if (p.cap === 'twisted') {
        const n = Math.max(2, Math.round(W / 0.55)),
          ph = 0.7;
        solid(K, W, D, a, a + ph);
        clad(K, W, D, a, a + ph);
        span(K, -w2 - 0.05, w2 + 0.05, a + ph, a + ph + 0.1, -D / 2 - 0.05, D / 2 + 0.05, C.stone);
        for (let i = 0; i < n; i++) {
          const x = -w2 + (W * (i + 0.5)) / n,
            r = (W / n) * 0.4,
            y0 = a + ph + 0.1,
            h = H - y0 - 0.3,
            sd2 = 8,
            N = 22,
            v = [];
          for (let j = 0; j < N; j++)
            for (let k = 0; k < sd2 * 2; k++) {
              const q = (jj, kk) => {
                  const tw = (((i & 1 ? 1 : -1) * jj) / N) * Math.PI * 1.4,
                    an = (Math.PI * kk) / sd2 + tw,
                    rr = r * (kk % 2 ? 1 : 0.84);
                  return [x + rr * Math.cos(an), y0 + (h * jj) / N, rr * Math.sin(an)];
                },
                A = q(j, k),
                B2 = q(j, k + 1),
                C2 = q(j + 1, k + 1),
                D2 = q(j + 1, k);
              v.push(...A, ...C2, ...B2, ...A, ...D2, ...C2);
            }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
          K.push({ g, c: i & 1 ? C.clad : C.clad2 });
          for (const [rr, yy] of [
            [1.12, 0],
            [1.3, 0.1],
            [1.5, 0.2],
          ])
            addCylinder(K, r * rr, r * rr, 0.1, 8, x, y0 + h + yy + 0.05, 0, C.clad3);
          addCylinder(Po, r * 0.6, r * 0.6, 0.02, 12, x, y0 + h + 0.31, 0, C.reveal);
        }
      } else {
        solid(K, sw, sd, a, top);
        clad(K, sw, sd, a, top);
        if (p.cap !== 'flue') {
          span(K, -sw / 2 - 0.045, sw / 2 + 0.045, top - 0.34, top - 0.26, -sd / 2 - 0.045, sd / 2 + 0.045, tone[1]);
          for (let i = 0; i < 3; i++) {
            const e = 0.03 * (i + 1);
            span(K, -sw / 2 - e, sw / 2 + e, top + i * 0.075, top + (i + 1) * 0.075, -sd / 2 - e, sd / 2 + e, tone[i % 2]);
          }
        }
        const cy = top + (p.cap === 'flue' ? 0 : 0.225);
        span(K, -sw / 2 - 0.05, sw / 2 + 0.05, cy, cy + 0.06, -sd / 2 - 0.05, sd / 2 + 0.05, C.stone);
        const n = Math.max(1, Math.round(sw / 0.42));
        if (p.cap === 'pots')
          for (let i = 0; i < n; i++) {
            const x = -sw / 2 + (sw * (i + 0.5)) / n;
            addLathe(
              Sm,
              [
                [0.13, 0],
                [0.13, 0.05],
                [0.105, 0.08],
                [0.095, 0.3],
                [0.12, 0.33],
                [0.12, 0.38],
                [0.1, 0.4],
                [0.075, 0.4],
                [0.075, 0.2],
              ],
              18,
              x,
              cy + 0.06,
              0,
              C.clad3,
            );
          }
        if (p.cap === 'flue') {
          addWire(M, [0, cy, 0], [0, cy + 0.5, 0], C.metal, 0.12, 20);
          addLathe(
            M,
            [
              [0.18, 0],
              [0.18, 0.02],
              [0.02, 0.1],
            ],
            20,
            0,
            cy + 0.56,
            0,
            C.metal,
          );
        }
        if (p.cap === 'slab') {
          for (const x of [-1, 1])
            for (const z of [-1, 1])
              span(
                Po,
                x * (sw / 2 - 0.08) - 0.05,
                x * (sw / 2 - 0.08) + 0.05,
                cy + 0.06,
                cy + 0.28,
                z * (sd / 2 - 0.08) - 0.05,
                z * (sd / 2 - 0.08) + 0.05,
                C.stone,
              ), Po.at(-1).keep = true;
          span(Po, -sw / 2 - 0.08, sw / 2 + 0.08, cy + 0.28, cy + 0.35, -sd / 2 - 0.08, sd / 2 + 0.08, C.stone);
        }
      }
    }
  }
  assemble(
    root,
    [
      ['breast', B, MAT],
      ['stack', K, MAT],
      ['mantel', Mt, MAT],
      ['pots', Po, MAT],
      ['turned', Sm, SMOOTH],
      ['metalwork', M, METAL],
      ['fire', E, EMIT],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: D };
  return root;
}
