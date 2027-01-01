/*
 * Timber Frame Wall: exposed structural frames: Tudor close studding, box frames, herringbone and chevron struts,
 * curved braces, Japanese post-and-panel, and open stud framing.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addExtrusion, addTube, assemble, BASE, bindPart, clipTo, COLORWAYS, core, cut, GLASS, glaze, GLAZING, insetPoly, MAT,
  METAL, NOW, prism, rectPoly, ring, skin, span, stout, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-timber-frame',
  name: 'Timber Frame Wall',
  category: 'Walls',
  summary:
    'Exposed structural frames: Tudor close studding, box frames, herringbone and chevron struts, curved braces, Japanese post-and-panel, and open stud framing.',
};
export const VARIANTS = {
  'tudor-box': { label: 'Tudor box frame', params: {} },
  'close-studding': { label: 'Close studding', params: { pattern: 'closeStudding', bays: 4, colorway: 'cottage', opening: 'none' } },
  'herringbone-struts': { label: 'Herringbone struts', params: { pattern: 'herringbone', bays: 4, colorway: 'cottage', opening: 'none' } },
  'chevron-gallery': { label: 'Chevron struts', params: { pattern: 'chevron', bays: 4, opening: 'window', colorway: 'cottage' } },
  'curved-brace-hall': {
    label: 'Curved braces',
    params: { pattern: 'curvedBrace', bays: 3, opening: 'none', height: 3.4, colorway: 'cottage' },
  },
  'cross-lattice': { label: 'Quatrefoil crosses', params: { pattern: 'cross', bays: 4, opening: 'window', colorway: 'cottage' } },
  'brick-nogging': {
    label: 'Brick nogging',
    params: { pattern: 'boxFrame', infill: 'herringbone', opening: 'door', colorway: 'heritage-brick', beam: '#4a3a2c' },
  },
  'jettied-storey': {
    label: 'Jettied upper storey',
    params: { pattern: 'cross', jetty: 0.45, height: 2.6, width: 6, bays: 5, opening: 'window', colorway: 'cottage' },
  },
  shinkabe: {
    label: 'Japanese post and panel',
    params: { pattern: 'shinkabe', infill: 'plaster', bays: 3, height: 2.7, opening: 'shoji', colorway: 'nordic-timber' },
  },
  'open-studs': {
    label: 'Open stud frame',
    params: {
      pattern: 'openStud',
      infill: 'none',
      width: 4.8,
      height: 2.7,
      bays: 4,
      opening: 'window',
      thickness: 0.14,
      colorway: 'nordic-timber',
      beam: '#d3b27f',
    },
  },
  'barn-frame': {
    label: 'Braced barn frame',
    params: {
      pattern: 'boxFrame',
      infill: 'none',
      width: 6,
      height: 3.6,
      bays: 3,
      opening: 'none',
      thickness: 0.22,
      colorway: 'forest-cabin',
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
  pattern: {
    type: 'choice',
    default: 'boxFrame',
    options: ['boxFrame', 'closeStudding', 'herringbone', 'chevron', 'cross', 'curvedBrace', 'shinkabe', 'openStud'],
    label: 'Pattern',
    affects: 'geometry',
    describe: 'Pattern.',
  },
  infill: {
    type: 'choice',
    default: 'plaster',
    options: ['plaster', 'brick', 'herringbone', 'boards', 'none'],
    label: 'Infill',
    affects: 'geometry',
    describe: 'None leaves the frame open.',
  },
  opening: {
    type: 'choice',
    default: 'window',
    options: ['none', 'window', 'door', 'shoji'],
    label: 'Opening',
    affects: 'geometry',
    describe: 'Takes over one or more whole bays.',
  },
  windowMullionStyle: {
    type: 'choice',
    default: 'diamond',
    options: GLAZING,
    label: 'Glazing Bars',
    affects: 'geometry',
    describe: 'Glazing Bars.',
  },
  width: { type: 'range', default: 5, min: 2, max: 12, step: 0.25, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: { type: 'range', default: 2.9, min: 2, max: 6, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  thickness: {
    type: 'range',
    default: 0.24,
    min: 0.12,
    max: 0.4,
    step: 0.01,
    label: 'Thickness (m)',
    affects: 'geometry',
    describe: 'Thickness (m).',
  },
  bays: { type: 'range', default: 4, min: 2, max: 10, step: 1, label: 'Bays', affects: 'geometry', describe: 'Bays.' },
  timber: {
    type: 'range',
    default: 0.17,
    min: 0.05,
    max: 0.3,
    step: 0.01,
    label: 'Timber Size (m)',
    affects: 'geometry',
    describe: 'Timber Size (m).',
  },
  jetty: {
    type: 'range',
    default: 0,
    min: 0,
    max: 0.8,
    step: 0.05,
    label: 'Jetty (m)',
    affects: 'geometry',
    describe: 'Projects the wall forward on carved brackets.',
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
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  casement: { axis: 'y', range: [0, -70], mode: 'rotate', describe: 'Casement swings inward' },
  doorL: { axis: 'y', range: [0, 95], mode: 'rotate', describe: 'Door swings inward' },
  shoji: { axis: 'x', range: [0, -0.9], mode: 'slide', describe: 'Paper screen slides' },
};
export const detach = ['casement', 'doorL', 'shoji', 'timbers', 'infill', 'lining', 'glass'];
export const night = { interior: { color: '#ffcf8f', intensity: 0.9, distance: 7, describe: 'Warm light behind small panes.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    T = p.thickness,
    stud = p.pattern === 'openStud',
    tw = stud ? 0.045 : p.timber,
    n = p.bays,
    z0 = -T / 2,
    z1 = T / 2,
    pz = p.jetty;
  const F = [],
    N = [],
    Li = [],
    G = [],
    X = [],
    bay = (W - tw) / n,
    xs = i => -W / 2 + tw / 2 + bay * i;
  const bar = (a, b, w = tw, za = z0 + 0.02, zb = z1) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ox = ((-(b[1] - a[1]) / l) * w) / 2,
      oy = (((b[0] - a[0]) / l) * w) / 2;
    prism(
      F,
      [
        [a[0] - ox, a[1] - oy],
        [b[0] - ox, b[1] - oy],
        [b[0] + ox, b[1] + oy],
        [a[0] + ox, a[1] + oy],
      ],
      za,
      zb,
      C.beam,
    );
  };
  const strut = (poly, clip) => {
    const q = clipTo(poly, clip);
    if (q) prism(F, q, z0 + 0.03, z1 - 0.012, C.beam);
  };
  const line = (a, b, w) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ex = ((b[0] - a[0]) / l) * 0.3,
      ey = ((b[1] - a[1]) / l) * 0.3,
      ox = ((-(b[1] - a[1]) / l) * w) / 2,
      oy = (((b[0] - a[0]) / l) * w) / 2;
    return [
      [a[0] - ex - ox, a[1] - ey - oy],
      [b[0] + ex - ox, b[1] + ey - oy],
      [b[0] + ex + ox, b[1] + ey + oy],
      [a[0] - ex + ox, a[1] - ey + oy],
    ];
  };
  // Openings claim whole bays so posts always frame them.
  const need = p.opening === 'window' ? 1 : p.opening === 'door' ? 1 : p.opening === 'shoji' ? 2 : 0,
    span0 = Math.max(1, Math.min(n, need === 2 ? 2 : Math.ceil(0.85 / bay))),
    start = need ? Math.floor((n - span0) / 2) : -1;
  const ox0 = need ? xs(start) + tw / 2 : 0,
    ox1 = need ? xs(start + span0) - tw / 2 : 0,
    sill = p.opening === 'window' ? 0.95 : 0,
    head = Math.min(H - tw - 0.12, 2.1),
    midY = p.opening === 'window' ? sill - tw / 2 : H * 0.47;
  const inOpen = i => need && i >= start && i < start + span0;
  prism(F, rectPoly(-W / 2, W / 2, H - tw, H), z0, z1 + 0.012, C.beam);
  for (const q of cut(rectPoly(-W / 2, W / 2, 0, tw), sill || !need ? [] : [rectPoly(ox0, ox1, -1, 1)]))
    prism(F, q, z0, z1 + 0.012, C.beam);
  for (let i = 0; i <= n; i++) if (!(need && i > start && i < start + span0)) bar([xs(i), tw], [xs(i), H - tw]);
  if (need) {
    bar([ox0, head + tw / 2], [ox1, head + tw / 2]);
    if (sill) bar([ox0, sill - tw / 2], [ox1, sill - tw / 2]);
  }
  for (let i = 0; i < n; i++) {
    const a = xs(i) + tw / 2,
      b = xs(i + 1) - tw / 2,
      cells = inOpen(i)
        ? [[head + tw, H - tw], ...(sill ? [[tw, sill - tw]] : [])]
        : [
            [tw, midY - tw / 2],
            [midY + tw / 2, H - tw],
          ],
      cw = b - a;
    if (!inOpen(i) && !['closeStudding', 'openStud'].includes(p.pattern)) bar([a, midY], [b, midY]);
    if (!inOpen(i) && p.pattern === 'closeStudding') {
      const k = Math.max(1, Math.round(cw / 0.42));
      for (let j = 1; j < k; j++) bar([a + (cw * j) / k, tw], [a + (cw * j) / k, H - tw], tw * 0.8);
    }
    if (stud) {
      const k = Math.max(1, Math.round(cw / 0.4));
      for (let j = 1; j < k; j++)
        for (const [lo, hi] of inOpen(i) ? cells : [[tw, H - tw]]) bar([a + (cw * j) / k, lo], [a + (cw * j) / k, hi]);
      if (!inOpen(i))
        for (let j = 0; j < k; j++)
          bar([a + (cw * j) / k, H / 2 + (j & 1 ? 0.03 : -0.03)], [a + (cw * (j + 1)) / k, H / 2 + (j & 1 ? 0.03 : -0.03)]);
    }
    cells.forEach(([lo, hi], ci) => {
      const cell = rectPoly(a, b, lo, hi),
        h = hi - lo,
        m = (a + b) / 2,
        s = tw * 0.72;
      if (h < 0.25 || (inOpen(i) && h < 0.5)) return;
      if (p.pattern === 'cross') {
        strut(line([a, lo], [b, hi], s), cell);
        for (const q of cut(line([a, hi], [b, lo], s), [line([a, lo], [b, hi], s)])) strut(q, cell);
      }
      if (p.pattern === 'chevron') {
        for (let k = -1; k < h / 0.42 + 1; k++) {
          const y = lo + k * 0.42;
          strut(line([a, y], [m, y + cw / 2], s * 0.7), rectPoly(a, m, lo, hi));
          strut(line([m, y + cw / 2], [b, y], s * 0.7), rectPoly(m, b, lo, hi));
        }
      }
      if (p.pattern === 'herringbone') {
        const d = (i + ci) & 1 ? 1 : -1;
        for (let k = -Math.ceil(cw / 0.36) - 1; k < h / 0.36 + 2; k++) {
          const y = lo + k * 0.36;
          strut(line([a, d > 0 ? y : y + cw], [b, d > 0 ? y + cw : y], s * 0.7), cell);
        }
      }
      if (p.pattern === 'boxFrame' && ci === 0 && (i === 0 || i === n - 1)) {
        const l = i === 0;
        strut(line([l ? a : b, lo], [l ? b : a, hi], s), cell);
      }
      if (p.pattern === 'curvedBrace') {
        const d = i < n / 2 ? 1 : -1,
          x0 = d > 0 ? a : b,
          N2 = 8,
          pt = t => {
            const c = Math.sin((t * Math.PI) / 2),
              e = 1 - Math.cos((t * Math.PI) / 2);
            return ci ? [x0 + d * cw * (1 - c), hi - h * 0.95 * e] : [x0 + d * cw * c, hi - h * 0.95 * (1 - e)];
          };
        for (let k = 0; k < N2; k++)
          strut(
            line(pt(k / N2), pt((k + 1) / N2), s).map((q, qi) => q),
            rectPoly(Math.min(pt(k / N2)[0], pt((k + 1) / N2)[0]) - 0.02, Math.max(pt(k / N2)[0], pt((k + 1) / N2)[0]) + 0.02, lo, hi),
          );
      }
    });
    if (p.pattern === 'shinkabe' && !inOpen(i)) bar([a, H - tw - 0.42], [b, H - tw - 0.42], tw * 0.6);
  }
  // Infill panels sit back from the timber face.
  if (p.infill !== 'none') {
    const o = [rectPoly(-W / 2 + 0.01, W / 2 - 0.01, 0.01, H - 0.01)],
      holes = need ? [rectPoly(ox0, ox1, sill ? sill - 0.01 : 0, head)] : [],
      zf = z1 - 0.075;
    core(N, o, holes, z0 + 0.05, zf, p.infill === 'plaster' ? C.clad3 : C.mortar);
    skin(
      N,
      p.infill === 'plaster' ? 'stucco' : p.infill === 'boards' ? 'shiplap' : p.infill,
      1,
      zf,
      o,
      holes,
      [C.clad, C.clad2, C.clad3, C.trim],
      1,
      p.seed,
    );
    skin(Li, 'plaster', -1, z0 + 0.05, o, holes, [C.lining, C.lining2, C.lining3, C.trim], 1, 1);
  }
  const g = { bars: p.windowMullionStyle, c: C.frame, glass: C.glass };
  if (p.opening === 'window') {
    const k = Math.max(1, Math.round((ox1 - ox0) / 0.55)),
      w = (ox1 - ox0) / k;
    for (let i = 0; i < k; i++) {
      const q = rectPoly(ox0 + w * i, ox0 + w * (i + 1), sill, head);
      if (i !== k - 1) {
        glaze(F, G, q, g);
        continue;
      }
      const S = [],
        Q = [],
        piv = pivot('casement', [ox1, 0, 0]);
      glaze(
        S,
        Q,
        insetPoly(q, 0.003).map(([x, y]) => [x - ox1, y]),
        g,
      );
      assemble(
        piv,
        [
          ['casement_frame', S, MAT],
          ['casement_glass', Q, GLASS],
        ],
        p.mergeForProduction,
      );
      root.add(piv);
    }
    span(F, ox0 - 0.05, ox1 + 0.05, sill - 0.03, sill + 0.01, z1 - 0.04, z1 + 0.09, C.beam);
  }
  if (p.opening === 'door') {
    const S = [],
      M = [],
      w = ox1 - ox0,
      piv = pivot('doorL', [ox0, 0, 0]),
      k = Math.max(3, Math.round(w / 0.16));
    for (let i = 0; i < k; i++) span(S, (w * i) / k + 0.004, (w * (i + 1)) / k - 0.004, 0.015, head - 0.005, -0.025, 0.025, C.door);
    for (const y of [0.35, 1.5])
      for (const s of [1, -1]) span(M, 0.02, w * 0.75, y, y + 0.05, s > 0 ? 0.025 : -0.033, s > 0 ? 0.033 : -0.025, C.metal);
    addTube(
      M,
      Array.from({ length: 12 }, (_, i) => [w - 0.1 + 0.05 * Math.cos((i * Math.PI) / 6), 1.0 + 0.05 * Math.sin((i * Math.PI) / 6), 0.04]),
      0.008,
      C.metal,
      24,
      6,
      true,
    );
    assemble(
      piv,
      [
        ['door_leaf', S, MAT],
        ['door_hardware', M, METAL],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
  }
  if (p.opening === 'shoji') {
    const m = (ox0 + ox1) / 2;
    [
      [ox0, m + 0.02, -0.025],
      [m - 0.02, ox1, 0.025],
    ].forEach(([a, b, z], i) => {
      const S = [],
        put = S2 => {
          ring(S2, rectPoly(a, b, 0.02, head), rectPoly(a + 0.035, b - 0.035, 0.055, head - 0.035), z - 0.018, z + 0.018, C.trim);
          const coarse = NOW.detail === 'low', nx = coarse ? 3 : 4, ny = coarse ? 5 : 7, t = stout(0.007);
          for (let k = 1; k < nx; k++)
            span(S2, a + ((b - a) * k) / nx - t, a + ((b - a) * k) / nx + t, 0.05, head - 0.03, z - 0.01, z + 0.01, C.trim);
          for (let k = 1; k < ny; k++)
            span(S2, a + 0.03, b - 0.03, (head * k) / ny - t, (head * k) / ny + t, z - 0.009, z + 0.009, C.trim);
          span(S2, a + 0.03, b - 0.03, 0.05, head - 0.03, z - 0.004, z, C.lining3);
        };
      if (!i) return put(F);
      const piv = pivot('shoji', [0, 0, 0], { ...rig.shoji, range: [0, -(b - a) + 0.05] });
      put(S);
      assemble(piv, [['shoji_leaf', S, MAT]], p.mergeForProduction);
      root.add(piv);
    });
  }
  // Jetty: floor joist ends and quadrant brackets under a projecting sill.
  if (pz > 0) {
    const k = Math.max(3, Math.round(W / 0.45));
    for (let i = 0; i <= k; i++) {
      const x = -W / 2 + 0.09 + ((W - 0.18) * i) / k;
      span(X, x - 0.06, x + 0.06, -0.16, 0, z0 - pz, z1 + 0.05, C.beam);
    }
    for (let i = 0; i <= n; i++) {
      const x = THREE.MathUtils.clamp(xs(i), -W / 2 + 0.07, W / 2 - 0.07),
        out = [
          [0, 0],
          ...Array.from({ length: 9 }, (_, j) => {
            const t = ((j / 8) * Math.PI) / 2;
            return [pz * 0.92 * (1 - Math.sin(t)), -0.62 * (1 - Math.cos(t)) - 0.0 * t];
          }),
        ];
      const prof = [
        [0, -0.16],
        [0, -0.78],
        ...Array.from({ length: 8 }, (_, j) => {
          const t = (((j + 1) / 8) * Math.PI) / 2;
          return [pz * 0.92 * Math.sin(t), -0.78 + 0.62 * (1 - Math.cos(t))];
        }),
      ];
      void out;
      addExtrusion(X, prof, -0.05, 0.05, C.beam, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, 0, z1 - pz));
    }
  }
  assemble(
    root,
    [
      ['timbers', F, MAT],
      ['infill', N, MAT],
      ['lining', Li, MAT],
      ['jetty', X, MAT],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: T };
  return root;
}
