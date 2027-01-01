/*
 * Industrial Bay: one structural bay of a shed or warehouse: steel columns and girts, sheet cladding over a masonry
 * dado, and a sectional door, dock, glazed wall or personnel door.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addCylinder, addExtrusion, addText, addWire, assemble, BASE, bindPart, boundsOf, box, clipTo, COLORWAYS, core, cut,
  EMIT, GLASS, glaze, insetPoly, MAT, METAL, prism, rectPoly, ring, skin, span, sweepX, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-industrial-bay',
  name: 'Industrial Bay',
  category: 'Walls',
  summary:
    'One structural bay of a shed or warehouse: steel columns and girts, sheet cladding over a masonry dado, and a sectional door, dock, glazed wall or personnel door.',
};
export const VARIANTS = {
  'solid-bay': { label: 'Solid bay', params: { colorway: 'coastal' } },
  'vehicle-door': {
    label: 'Vehicle door bay',
    params: { opening: 'sectionalDoor', colorway: 'industrial-loft', cladding: 'corrugated', clad: '#8f979b' },
  },
  'loading-dock': { label: 'Loading dock', params: { opening: 'dock', colorway: 'monochrome' } },
  'personnel-door': { label: 'Personnel door', params: { opening: 'personnel', colorway: 'coastal' } },
  'north-light': { label: 'Glazed bay', params: { opening: 'glazed', colorway: 'monochrome', height: 6 } },
  'strip-curtain': { label: 'Strip curtain bay', params: { opening: 'strips', colorway: 'nordic-timber' } },
  'open-bay': { label: 'Open frame bay', params: { opening: 'open', colorway: 'industrial-loft' } },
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
  opening: {
    type: 'choice',
    default: 'none',
    options: ['none', 'sectionalDoor', 'dock', 'personnel', 'glazed', 'strips', 'open'],
    label: 'Opening',
    affects: 'geometry',
    describe: 'Opening.',
  },
  cladding: {
    type: 'choice',
    default: 'metalPanel',
    options: ['metalPanel', 'corrugated', 'standingSeam', 'cassette', 'verticalWood'],
    label: 'Cladding',
    affects: 'geometry',
    describe: 'Cladding.',
  },
  width: { type: 'range', default: 6, min: 3, max: 10, step: 0.5, label: 'Bay Width (m)', affects: 'geometry', describe: 'Bay Width (m).' },
  height: {
    type: 'range',
    default: 5.5,
    min: 3.5,
    max: 12,
    step: 0.25,
    label: 'Eaves Height (m)',
    affects: 'geometry',
    describe: 'Eaves Height (m).',
  },
  dado: {
    type: 'range',
    default: 1.1,
    min: 0,
    max: 3,
    step: 0.1,
    label: 'Masonry Dado (m)',
    affects: 'geometry',
    describe: 'Masonry Dado (m).',
  },
  rooflight: { type: 'toggle', default: true, label: 'Clerestory Strip', affects: 'geometry', describe: 'Clerestory Strip.' },
  bollards: { type: 'toggle', default: true, label: 'Bollards', affects: 'geometry', describe: 'Bollards.' },
  signText: { type: 'text', default: '04', label: 'Bay Number', affects: 'geometry', describe: 'Painted bay number above the opening.' },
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
  composite: {
    type: 'color',
    default: BASE.composite,
    label: 'Composite',
    affects: 'colors',
    describe: 'Composite colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  glow: {
    type: 'color',
    default: BASE.glow,
    label: 'Light',
    affects: 'colors',
    describe: 'Light colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  sectional: { axis: 'y', range: [0, 3], mode: 'track', describe: 'Sectional door runs up and back' },
  doorL: { axis: 'y', range: [0, 95], mode: 'rotate', describe: 'Personnel door' },
  leveller: { axis: 'x', range: [6, -10], mode: 'rotate', describe: 'Dock leveller plate tilts' },
};
export const detach = ['sectional', 'doorL', 'leveller', 'steel', 'cladding', 'dado', 'glass'];
export const night = { flood: { color: '#ffe8c4', intensity: 1.6, distance: 12, describe: 'Bulkhead lamp over the opening.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    w2 = W / 2,
    St = [],
    Cl = [],
    Da = [],
    F = [],
    G = [],
    M = [],
    E = [],
    T = [],
    op = p.opening,
    dock = op === 'dock',
    base = dock ? 1.15 : 0,
    dadoH = dock ? 0 : Math.min(p.dado, H * 0.4),
    z = 0.13;
  const hBeam = (x, y0, y1, c = C.metal, zc = -0.16) => {
    span(St, x - 0.1, x + 0.1, y0, y1, zc + 0.125, zc + 0.14, c);
    span(St, x - 0.1, x + 0.1, y0, y1, zc - 0.14, zc - 0.125, c);
    span(St, x - 0.006, x + 0.006, y0, y1, zc - 0.125, zc + 0.125, c);
  };
  for (const s of [-1, 1]) {
    const x = s * (w2 - 0.1);
    hBeam(x, 0.02, H);
    span(St, x - 0.16, x + 0.16, 0, 0.025, -0.34, 0.02, C.metal);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) addCylinder(M, 0.016, 0.016, 0.05, 6, x + a * 0.125, 0.045, -0.16 + b * 0.14, C.metal);
  }
  span(St, -w2 + 0.2, w2 - 0.2, H - 0.25, H - 0.235, -0.24, -0.08, C.metal);
  span(St, -w2 + 0.2, w2 - 0.2, H - 0.015, H, -0.24, -0.08, C.metal);
  span(St, -w2 + 0.2, w2 - 0.2, H - 0.235, H - 0.015, -0.166, -0.154, C.metal);
  const ow = {
      sectionalDoor: Math.min(W - 1.4, 4),
      dock: Math.min(W - 1.6, 2.8),
      personnel: 1,
      strips: Math.min(W - 1.6, 3),
      glazed: W - 0.7,
      open: 0,
      none: 0,
    }[op],
    oh = {
      sectionalDoor: Math.min(H - 1.3, 4),
      dock: base + Math.min(2.7, H - base - 1),
      personnel: 2.15,
      strips: Math.min(H - 1.3, 3),
      glazed: H - 0.7,
      open: 0,
      none: 0,
    }[op],
    ox = op === 'personnel' ? -W * 0.18 : 0,
    oy = op === 'glazed' ? Math.max(0.3, dadoH) : base;
  const strip = p.rooflight && op !== 'glazed' && H - Math.max(oh, dadoH) > 1.35,
    holes = [];
  if (ow) holes.push(rectPoly(ox - ow / 2, ox + ow / 2, oy, oh));
  if (strip) holes.push(rectPoly(-w2 + 0.25, w2 - 0.25, H - 0.95, H - 0.3));
  for (let y = Math.max(0.8, dadoH + 0.1); y < H - 0.4; y += 1.25) {
    if (holes.some(h => y > h[0][1] - 0.1 && y < h[2][1] + 0.1 && h[1][0] - h[0][0] > W * 0.75)) continue;
    for (const q of cut(rectPoly(-w2 + 0.2, w2 - 0.2, y, y + 0.16), holes)) {
      const [a, b, c, d] = boundsOf(q);
      span(St, a, b, c, d, -0.02, 0, C.stone);
      if (d - c > 0.1) {
        span(St, a, b, c, c + 0.02, -0.08, 0, C.stone);
        span(St, a, b, d - 0.02, d, -0.08, 0, C.stone);
      }
    }
  }
  if (op !== 'open') {
    const o = [rectPoly(-w2, w2, dadoH || base, H)];
    core(Cl, o, holes, 0, z - 0.04, C.lining);
    skin(
      Cl,
      p.cladding,
      1,
      z - 0.04,
      o,
      holes.map(h => insetPoly(h, -0.03)),
      [C.clad, C.clad2, C.clad3, C.trim],
      1.3,
      2,
    );
    if (dadoH > 0.05) {
      const od = [rectPoly(-w2, w2, 0, dadoH)];
      core(Da, od, holes, -0.05, z, C.mortar);
      skin(Da, 'blockwork', 1, z, od, holes, [C.stone, C.stone2, C.stone3, C.trim], 1, 2);
      skin(Da, 'blockwork', -1, -0.05, od, holes, [C.stone, C.stone2, C.stone3, C.trim], 1, 2);
      for (const q of cut(rectPoly(-w2, w2, dadoH - 0.03, dadoH + 0.05), holes)) prism(Da, q, z - 0.04, z + 0.08, C.trim);
    }
    if (dock) {
      span(Da, -w2, w2, 0, base, -1.8, z, C.stone);
      for (const s of [-1, 1])
        for (let i = 0; i < 1; i++)
          span(F, s * (ow / 2 + 0.05) - 0.12, s * (ow / 2 + 0.05) + 0.12, base - 0.55, base - 0.05, z, z + 0.14, C.reveal);
      for (let i = 0; i < Math.round(W / 0.4); i++) {
        const x = -w2 + 0.4 * i;
        if (Math.abs(x + 0.1) > ow / 2 + 0.2) {
          const q = clipTo(
            [
              [x, base - 0.16],
              [x + 0.2, base - 0.16],
              [x + 0.36, base - 0.02],
              [x + 0.16, base - 0.02],
            ],
            rectPoly(-w2, w2, 0, base),
          );
          if (q) prism(F, q, z, z + 0.008, C.glow);
        }
      }
    }
    span(F, -w2 - 0.01, w2 + 0.01, H, H + 0.12, -0.05, z + 0.03, C.trim);
    const gut = [
      [0, 0],
      [0.16, 0],
      [0.2, 0.05],
      [0.2, 0.15],
      [0.18, 0.15],
      [0.17, 0.06],
      [0.15, 0.03],
      [0, 0.03],
    ];
    addExtrusion(F, gut, -w2, w2, C.trim, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, H - 0.12, z));
    addWire(M, [w2 - 0.12, base, z + 0.1], [w2 - 0.12, H - 0.1, z + 0.1], C.trim, 0.05, 12);
  }
  for (const h of holes.slice(ow ? 1 : 0)) {
    ring(F, h, insetPoly(h, 0.04), -0.02, z + 0.015, C.trim);
    const [a, b, c, d] = boundsOf(insetPoly(h, 0.04)),
      n = Math.round((b - a) / 1.2);
    for (let i = 0; i < n; i++)
      glaze(F, G, rectPoly(a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, c, d), {
        fw: 0.025,
        z: 0.05,
        depth: 0.05,
        c: C.frame,
        glass: C.glass,
      });
  }
  const mount = (piv, f, g2 = [], m = []) => {
    assemble(
      piv,
      [
        ['leaf', f, MAT],
        ['leaf_glass', g2, GLASS],
        ['leaf_metal', m, METAL],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
  };
  if (ow) {
    const h = holes[0],
      a = ox - ow / 2,
      b = ox + ow / 2;
    ring(F, insetPoly(h, -0.12, oy === base), h, -0.02, z + 0.035, C.trim, oy === base);
    if (op === 'sectionalDoor' || dock) {
      const n = Math.max(4, Math.ceil((oh - base) / 0.6)),
        sh = (oh - base) / n;
      for (let j = 0; j < n; j++) {
        const piv = pivot(
            'sectional',
            [0, base + sh * j, -0.07],
            { ...rig.sectional, range: [0, oh - base + 0.1], top: oh - 0.1, radius: 0.35 },
            j,
          ),
          f = [],
          g2 = [],
          win = j === (dock ? n - 2 : 2),
          m = Math.max(2, Math.round(ow / 0.8));
        if (win)
          for (let i = 0; i < m; i++)
            glaze(f, g2, rectPoly(a - 0.05 + ((ow + 0.1) * i) / m, a - 0.05 + ((ow + 0.1) * (i + 1)) / m, 0.004, sh - 0.004), {
              fw: 0.09,
              depth: 0.05,
              c: C.composite,
              glass: C.glass,
            });
        else {
          span(f, a - 0.05, b + 0.05, 0.004, sh - 0.004, -0.025, 0.025, C.composite);
          for (let k = 0; k < 3; k++) span(f, a, b, (sh * (k + 0.25)) / 3, (sh * (k + 0.65)) / 3, 0.024, 0.032, C.composite);
        }
        mount(piv, f, g2);
      }
      for (const x of [a - 0.08, b + 0.08]) {
        span(M, x - 0.02, x + 0.02, base, oh + 0.26, -0.1, -0.04, C.metal);
        span(M, x - 0.02, x + 0.02, oh + 0.2, oh + 0.26, -0.45 - (oh - base), -0.1, C.metal);
      }
      if (dock) {
        for (const s of [-1, 1])
          span(
            F,
            Math.min(s * (ow / 2 + 0.05), s * (ow / 2 + 0.5)),
            Math.max(s * (ow / 2 + 0.05), s * (ow / 2 + 0.5)),
            base,
            oh + 0.45,
            z,
            z + 0.45,
            C.reveal,
          );
        span(F, -ow / 2 - 0.05, ow / 2 + 0.05, oh, oh + 0.45, z, z + 0.45, C.reveal);
        const piv = pivot('leveller', [0, base + 0.012, -1.5]),
          f = [];
        span(f, -ow / 2 + 0.1, ow / 2 - 0.1, -0.02, 0.015, 0, 1.75, C.metal);
        for (const x of [-ow / 2 + 0.1, ow / 2 - 0.2]) span(f, x, x + 0.1, 0.015, 0.022, 0, 1.75, C.glow);
        piv.rotation.x = 0;
        assemble(piv, [['plate', f, METAL]], p.mergeForProduction);
        root.add(piv);
      }
    }
    if (op === 'personnel') {
      const piv = pivot('doorL', [a, 0, 0.05]),
        f = [],
        m = [],
        g2 = [];
      const lite = rectPoly(0.62, 0.82, 1.15, 1.85);
      for (const q of cut(rectPoly(0.005, 0.995, 0.02, 2.145), [lite])) prism(f, q, -0.022, 0.022, C.door);
      glaze(f, g2, lite, { fw: 0.025, depth: 0.056, c: C.frame, glass: C.glass });
      span(m, 0.1, 0.9, 0.12, 0.4, 0.022, 0.026, C.metal);
      addWire(m, [0.9, 1.02, 0.02], [0.9, 1.02, 0.08], C.metal, 0.012);
      addWire(m, [0.9, 1.02, 0.08], [0.77, 1.02, 0.08], C.metal, 0.011);
      span(m, 0.08, 0.92, 1.0, 1.05, -0.08, -0.045, C.metal);
      mount(piv, f, g2, m);
      sweepX(
        F,
        [
          [0, 0],
          [0.75, 0],
          [0.75, 0.05],
          [0, 0.16],
        ],
        a - 0.25,
        b + 0.25,
        C.trim,
        2.4,
        z,
      );
    }
    if (op === 'glazed') {
      const q = insetPoly(h, 0.05),
        [x0, x1, y0, y1] = boundsOf(q),
        n = Math.round((x1 - x0) / 0.95),
        m = Math.max(2, Math.round((y1 - y0) / 1.3));
      ring(F, h, q, -0.03, z + 0.03, C.frame);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++)
          glaze(
            F,
            G,
            rectPoly(x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n, y0 + ((y1 - y0) * j) / m, y0 + ((y1 - y0) * (j + 1)) / m),
            { fw: 0.022, z: 0.05, depth: 0.07, bars: 'cross', c: C.frame, glass: C.glass },
          );
    }
    if (op === 'strips') {
      const n = Math.round(ow / 0.22);
      for (let i = 0; i < n; i++)
        G.push({
          g: box((ow / n) * 1.25, oh - 0.12, 0.006)
            .rotateY((i & 1 ? 1 : -1) * 0.05)
            .translate(a + (ow * (i + 0.5)) / n, oh / 2 + 0.01, i & 1 ? 0.012 : -0.012),
          c: i % 5 ? C.glass : C.door,
        });
      span(M, a, b, oh - 0.07, oh, -0.03, 0.03, C.metal);
    }
    if (op !== 'glazed') {
      const ty = oh + (dock ? 0.62 : 0.32),
        size = Math.min(0.55, H - (strip ? 1.0 : 0.15) - ty - 0.05);
      if (size > 0.15) addText(T, p.signText, size, ox + (op === 'personnel' ? W * 0.36 : 0), ty, z + 0.02, C.lining, 0.02, 0.16);
    }
    const lx = ox + ow / 2 + (dock ? 0.7 : 0.42),
      ly = Math.min(oh + 0.1, H - 1.1);
    if (op !== 'glazed') {
      span(F, lx - 0.13, lx + 0.13, ly, ly + 0.1, z, z + 0.16, C.metal);
      span(E, lx - 0.1, lx + 0.1, ly - 0.015, ly, z + 0.03, z + 0.14, C.glow);
    }
    if (p.bollards && op !== 'glazed' && !dock)
      for (const s of [-1, 1]) {
        const x = ox + s * (ow / 2 + 0.22);
        addCylinder(M, 0.075, 0.075, 0.95, 14, x, 0.475, z + 0.4, C.glow);
        addCylinder(M, 0.077, 0.077, 0.12, 14, x, 0.68, z + 0.4, C.reveal);
        M.push({ g: new THREE.SphereGeometry(0.075, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 0.95, z + 0.4), c: C.glow });
      }
  }
  assemble(
    root,
    [
      ['steel', St, METAL],
      ['cladding', Cl, MAT],
      ['dado', Da, MAT],
      ['trim', F, MAT],
      ['sign', T, MAT],
      ['glass', G, GLASS],
      ['ironmongery', M, METAL],
      ['lights', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: 0.26 };
  return root;
}
