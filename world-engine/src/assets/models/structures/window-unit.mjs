/*
 * Window Set: complete windows with sill and hardware: casement, sash, awning, tilt, jalousie, bay, bow, oriel, round
 * and dormer-ready arch, plus working shutters, flower boxes, hoods and grilles.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBlob, addCylinder, addExtrusion, addTube, addWire, assemble, BASE, bindPart, boundsOf, box, clipTo, COLORWAYS,
  GLASS, glaze, GLAZING, insetPoly, MAT, METAL, moved, NOW, OPENING_SHAPES, openingPoly, rectPoly, ring, rng, shade, span,
  sweepX, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'window-unit',
  name: 'Window Set',
  category: 'Openings',
  summary:
    'Complete windows with sill and hardware: casement, sash, awning, tilt, jalousie, bay, bow, oriel, round and dormer-ready arch, plus working shutters, flower boxes, hoods and grilles.',
};
export const VARIANTS = {
  'casement-shutters': { label: 'Casement with shutters', params: { shutters: true, flowerBox: true, colorway: 'cottage' } },
  'double-hung': {
    label: 'Double hung',
    params: { type: 'sash', windowMullionStyle: 'georgian', height: 1.6, colorway: 'heritage-brick', hood: 'pediment' },
  },
  'awning-pair': {
    label: 'Awning stack',
    params: { type: 'awning', width: 1, height: 1.6, windowMullionStyle: 'frameless', colorway: 'monochrome' },
  },
  'tilt-turn': { label: 'Tilt window', params: { type: 'tilt', windowMullionStyle: 'frameless', width: 0.9 } },
  jalousie: { label: 'Jalousie', params: { type: 'jalousie', width: 0.9, colorway: 'coastal' } },
  bay: { label: 'Bay window', params: { type: 'bay', width: 2.4, height: 1.6, colorway: 'coastal' } },
  'bow-glazed': {
    label: 'Bow window',
    params: { type: 'bow', width: 2.4, height: 1.5, windowMullionStyle: 'georgian', colorway: 'heritage-brick' },
  },
  'oriel-box': {
    label: 'Box window seat',
    params: { type: 'box', width: 1.8, height: 1.5, windowMullionStyle: 'frameless', colorway: 'monochrome' },
  },
  'arched-lead': {
    label: 'Arched leaded light',
    params: { shape: 'roundArch', windowMullionStyle: 'diamond', width: 0.9, height: 1.7, colorway: 'limestone' },
  },
  'round-cross': {
    label: 'Round window',
    params: { shape: 'circle', width: 0.9, height: 0.9, windowMullionStyle: 'cross', colorway: 'coastal' },
  },
  'grille-courtyard': {
    label: 'Iron grille',
    params: { grille: true, windowMullionStyle: 'singleDivider', width: 1.1, height: 1.6, colorway: 'mediterranean', hood: 'flat' },
  },
  picture: { label: 'Picture window', params: { type: 'fixed', width: 2.6, height: 1.7, windowMullionStyle: 'frameless' } },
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
    default: 'casement',
    options: ['fixed', 'casement', 'sash', 'awning', 'tilt', 'jalousie', 'bay', 'bow', 'box'],
    label: 'Type',
    affects: 'geometry',
    describe: 'Type.',
  },
  shape: {
    type: 'choice',
    default: 'rect',
    options: OPENING_SHAPES,
    label: 'Shape',
    affects: 'geometry',
    describe: 'Fixed, casement and sash types only.',
  },
  windowMullionStyle: {
    type: 'choice',
    default: 'cross',
    options: GLAZING,
    label: 'Glazing Bars',
    affects: 'geometry',
    describe: 'Glazing Bars.',
  },
  hood: { type: 'choice', default: 'none', options: ['none', 'flat', 'pediment'], label: 'Hood', affects: 'geometry', describe: 'Hood.' },
  width: { type: 'range', default: 1.2, min: 0.4, max: 4, step: 0.05, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: { type: 'range', default: 1.4, min: 0.4, max: 3, step: 0.05, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  depth: {
    type: 'range',
    default: 0.26,
    min: 0.08,
    max: 0.6,
    step: 0.01,
    label: 'Frame Depth (m)',
    affects: 'geometry',
    describe: 'Match the wall thickness.',
  },
  projection: {
    type: 'range',
    default: 0.55,
    min: 0.2,
    max: 1.2,
    step: 0.05,
    label: 'Bay Projection (m)',
    affects: 'geometry',
    describe: 'Bay Projection (m).',
  },
  shutters: { type: 'toggle', default: false, label: 'Shutters', affects: 'geometry', describe: 'Shutters.' },
  flowerBox: { type: 'toggle', default: false, label: 'Flower Box', affects: 'geometry', describe: 'Flower Box.' },
  grille: { type: 'toggle', default: false, label: 'Iron Grille', affects: 'geometry', describe: 'Iron Grille.' },
  seed: { type: 'range', default: 1, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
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
  door: {
    type: 'color',
    default: BASE.door,
    label: 'Timber Door',
    affects: 'colors',
    describe: 'Timber Door colour. Leave unset to follow the colorway.',
  },
  painted: {
    type: 'color',
    default: BASE.painted,
    label: 'Painted Door',
    affects: 'colors',
    describe: 'Painted Door colour. Leave unset to follow the colorway.',
  },
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
  leaf: {
    type: 'color',
    default: BASE.leaf,
    label: 'Foliage',
    affects: 'colors',
    describe: 'Foliage colour. Leave unset to follow the colorway.',
  },
  fabric: {
    type: 'color',
    default: BASE.fabric,
    label: 'Fabric',
    affects: 'colors',
    describe: 'Fabric colour. Leave unset to follow the colorway.',
  },
  soil: {
    type: 'color',
    default: BASE.soil,
    label: 'Soil',
    affects: 'colors',
    describe: 'Soil colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  roof: {
    type: 'color',
    default: BASE.roof,
    label: 'Roof',
    affects: 'colors',
    describe: 'Roof colour. Leave unset to follow the colorway.',
  },
};
export const rig = {
  casement: { axis: 'y', range: [0, 75], mode: 'rotate', describe: 'Casements swing outward' },
  sash: { axis: 'y', range: [0, 0.6], mode: 'slide', describe: 'Lower sash lifts' },
  vent: { axis: 'x', range: [0, -35], mode: 'rotate', describe: 'Awning, tilt and jalousie lights' },
  shutterL: { axis: 'y', range: [0, 170], mode: 'rotate', describe: 'Left shutter closes over the window' },
  shutterR: { axis: 'y', range: [0, -170], mode: 'rotate', describe: 'Right shutter closes over the window' },
};
export const detach = [...Object.keys(rig), 'frame', 'glass', 'flowers', 'grille', 'hood'];
export const night = { interior: { color: '#ffd9a0', intensity: 0.8, distance: 4, describe: 'Warm room light.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    D = p.depth,
    w2 = W / 2,
    F = [],
    G = [],
    M = [],
    Bx = [],
    Fl = [],
    t = p.type,
    g = { c: C.frame, glass: C.glass, bars: p.windowMullionStyle },
    proj = ['bay', 'bow', 'box'].includes(t),
    P = p.projection;
  let id = 0;
  const mount = (key, pos, cfg, f, q, m = []) => {
    const piv = pivot(key, pos, cfg, id++);
    assemble(
      piv,
      [
        [key + '_frame', f, MAT],
        [key + '_glass', q, GLASS],
        [key + '_metal', m, METAL],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
    return piv;
  };
  if (!proj) {
    const shape = ['fixed', 'casement', 'sash'].includes(t) ? p.shape : 'rect',
      poly = openingPoly(shape, 0, W, 0, H),
      inner = insetPoly(poly, 0.045),
      [a, b, y0, y1] = boundsOf(inner),
      round = shape === 'circle' || shape === 'octagon';
    ring(F, insetPoly(poly, -0.005), inner, -D / 2, D / 2, C.frame);
    ring(F, insetPoly(poly, -0.1), insetPoly(poly, -0.004), D / 2 - 0.005, D / 2 + 0.028, C.trim);
    ring(F, insetPoly(poly, -0.07), insetPoly(poly, -0.004), -D / 2 - 0.02, -D / 2 + 0.005, C.trim);
    if (!round) {
      sweepX(
        F,
        [
          [-0.05, -0.05],
          [0.13, -0.05],
          [0.13, -0.015],
          [-0.05, 0.004],
        ],
        -w2 - 0.16,
        w2 + 0.16,
        C.trim,
        0,
        D / 2,
      );
      span(F, -w2 - 0.12, w2 + 0.12, -0.03, 0.005, -D / 2 - 0.1, -D / 2 + 0.02, C.trim);
    }
    const z = 0.03;
    if (t === 'fixed' || (t === 'casement' && round)) glaze(F, G, inner, { ...g, z });
    else if (t === 'casement') {
      const n = Math.max(1, Math.round((b - a) / 0.6));
      for (let i = 0; i < n; i++) {
        const s0 = a + ((b - a) * i) / n,
          s1 = a + ((b - a) * (i + 1)) / n,
          l = i < n / 2,
          q = clipTo(inner, rectPoly(s0, s1, y0, y1));
        if (!q) continue;
        if (n > 2 && i === n >> 1 && n % 2) {
          glaze(F, G, q, { ...g, z });
          continue;
        }
        const hx = l ? s0 : s1,
          f = [],
          gl = [],
          m = [];
        glaze(
          f,
          gl,
          insetPoly(q, 0.003).map(([x, y]) => [x - hx, y]),
          g,
        );
        addWire(
          m,
          [l ? s1 - hx - 0.025 : s0 - hx + 0.025, H * 0.42, -0.05],
          [l ? s1 - hx - 0.025 : s0 - hx + 0.025, H * 0.42 + 0.1, -0.05],
          C.metal,
          0.008,
        );
        mount('casement', [hx, 0, z], { ...rig.casement, range: [0, l ? -75 : 75] }, f, gl, m);
      }
    } else if (t === 'sash') {
      const mid = (y0 + y1) / 2,
        up = clipTo(inner, rectPoly(a, b, mid - 0.02, y1));
      glaze(F, G, up, { ...g, z: 0.045, depth: 0.045, fw: 0.042 });
      const f = [],
        gl = [],
        m = [];
      glaze(f, gl, insetPoly(clipTo(inner, rectPoly(a, b, y0, mid + 0.022)), 0.002), { ...g, depth: 0.045, fw: 0.045 });
      for (const x of [-W * 0.2, W * 0.2]) span(m, x - 0.03, x + 0.03, y0 + 0.015, y0 + 0.03, -0.045, -0.022, C.metal);
      mount('sash', [0, 0, -0.005], { ...rig.sash, range: [0, (y1 - y0) * 0.44] }, f, gl, m);
    } else if (t === 'awning' || t === 'tilt') {
      const n = t === 'awning' ? Math.max(1, Math.round((y1 - y0) / 0.7)) : 1,
        h = (y1 - y0) / n;
      for (let i = 0; i < n; i++) {
        const f = [],
          gl = [],
          m = [];
        if (t === 'awning') {
          glaze(f, gl, rectPoly(a + 0.003, b - 0.003, -h + 0.003, -0.003), g);
          addWire(m, [-0.04, -h + 0.03, -0.05], [0.04, -h + 0.03, -0.05], C.metal, 0.008);
          mount('vent', [0, y0 + h * (i + 1), z], { ...rig.vent, range: [0, -35] }, f, gl, m);
        } else {
          glaze(f, gl, rectPoly(a + 0.003, b - 0.003, 0.003, h - 0.003), g);
          addWire(m, [b - 0.025, h * 0.45, -0.05], [b - 0.025, h * 0.45 + 0.12, -0.05], C.metal, 0.009);
          mount('vent', [0, y0, z], { ...rig.vent, range: [0, -14] }, f, gl, m);
        }
      }
    } else if (t === 'jalousie') {
      const n = Math.max(3, Math.round((y1 - y0) / 0.13)),
        h = (y1 - y0) / n;
      for (let i = 0; i < n; i++) {
        const m = [];
        for (const x of [a + 0.01, b - 0.01]) span(m, x - 0.01, x + 0.01, -h / 2, h / 2, -0.012, 0.012, C.metal);
        mount(
          'vent',
          [0, y0 + h * (i + 0.5), z],
          { ...rig.vent, range: [0, -70] },
          [],
          [{ g: box(b - a - 0.04, h * 1.08, 0.007), c: C.glass }],
          m,
        );
      }
    }
    if (p.shutters && !round)
      for (const s of [-1, 1]) {
        const f = [],
          m = [],
          sw = w2 + 0.0,
          key = s < 0 ? 'shutterL' : 'shutterR',
          hx = s * (w2 + 0.09);
        const x0 = s < 0 ? -sw * 0.98 : 0.0,
          x1 = s < 0 ? 0 : sw * 0.98;
        ring(f, rectPoly(x0, x1, 0, H), rectPoly(x0 + 0.05, x1 - 0.05, 0.07, H - 0.07), -0.015, 0.015, C.painted);
        span(f, x0 + 0.05, x1 - 0.05, H * 0.5 - 0.03, H * 0.5 + 0.03, -0.015, 0.015, C.painted);
        // (from afar its slats are one board)
        const coarse = NOW.detail === 'low' || NOW.detail === 'far', n = coarse ? 0 : Math.round(H / 0.055);
        if (coarse) span(f, x0 + 0.05, x1 - 0.05, 0.07, H - 0.07, -0.008, 0.008, shade(C.painted, 0.93));
        for (let i = 0; i < n; i++) {
          const y = 0.09 + ((H - 0.18) * (i + 0.5)) / n;
          if (Math.abs(y - H / 2) < 0.045) continue;
          f.push({
            g: box(x1 - x0 - 0.1, 0.007, 0.045)
              .rotateX(0.75)
              .translate((x0 + x1) / 2, y, 0),
            c: C.painted,
          });
        }
        for (const y of [0.15, H - 0.15])
          span(m, Math.min(0, s * 0.18), Math.max(0, s * 0.18), y - 0.012, y + 0.012, 0.015, 0.021, C.metal);
        mount(key, [hx, 0, D / 2 + 0.045], rig[key], f, [], m);
      }
    if (p.grille) {
      const z0 = D / 2 + 0.16,
        n = Math.round(W / 0.12);
      for (let i = 0; i <= n; i++) {
        const x = -w2 + (W * i) / n;
        addTube(
          M,
          [
            [x, 0.02, z0],
            [x, H * 0.25, z0 + 0.07],
            [x, H * 0.45, z0],
            [x, H + 0.04, z0],
          ],
          0.008,
          C.metal,
          16,
          6,
        );
      }
      for (const y of [0.03, H * 0.46, H + 0.03]) {
        addWire(M, [-w2 - 0.03, y, z0], [w2 + 0.03, y, z0], C.metal, 0.012);
        for (const s of [-1, 1]) addWire(M, [s * (w2 + 0.03), y, D / 2], [s * (w2 + 0.03), y, z0], C.metal, 0.012);
      }
      for (let i = 0; i < n; i += 2)
        addTube(
          M,
          Array.from({ length: 10 }, (_, k) => [
            -w2 + (W * (i + 1)) / n + 0.05 * Math.cos((k * Math.PI) / 5),
            H * 0.74 + 0.08 * Math.sin((k * Math.PI) / 5),
            z0,
          ]),
          0.006,
          C.metal,
          18,
          5,
          true,
        );
    }
  } else {
    // Projecting windows: plan points, then one glazed panel per segment sharing corner points.
    const pts =
        t === 'box'
          ? [
              [-w2, 0],
              [-w2, P],
              [w2, P],
              [w2, 0],
            ]
          : t === 'bay'
            ? [
                [-w2, 0],
                [-w2 + Math.min(P, W * 0.28), P],
                [w2 - Math.min(P, W * 0.28), P],
                [w2, 0],
              ]
            : Array.from({ length: 6 }, (_, i) => {
                const a = (Math.PI * i) / 5;
                return [-w2 * Math.cos(a), P * Math.sin(a) ** 0.8 + 0 * a];
              }),
      z0 = D / 2;
    const plan = (o, k = 1) => pts.map(([x, z]) => [x * (1 + o / w2), z * (1 + o / P) * k]),
      lay = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    const slab = (o, y, h, c, l = F) => addExtrusion(l, plan(o), -y - h, -y, c, lay.clone().setPosition(0, 0, z0 - 0.01));
    slab(0.05, -0.12, 0.14, C.trim);
    slab(0.05, H - 0.0, 0.1, C.trim);
    slab(0.1, H + 0.1, 0.04, C.trim);
    if (t === 'box') {
      slab(0.06, H + 0.14, 0.02, C.metal, M);
    } else {
      const top = [0, H + 0.14 + P * 0.7, z0],
        o = plan(0.09);
      for (let i = 0; i < o.length - 1; i++) {
        const a = [o[i][0], H + 0.14, z0 + o[i][1]],
          b = [o[i + 1][0], H + 0.14, z0 + o[i + 1][1]],
          xt = w2 * 0.35,
          q0 = [THREE.MathUtils.clamp(a[0], -xt, xt), top[1], z0],
          q1 = [THREE.MathUtils.clamp(b[0], -xt, xt), top[1], z0],
          v = [...a, ...b, ...q1, ...a, ...q1, ...q0],
          geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
        F.push({ g: geo, c: i & 1 ? C.roof : C.roof2 });
        addWire(F, b, q1, C.roof2, 0.02, 6);
        if (!i) addWire(F, a, q0, C.roof2, 0.02, 6);
      }
      const low = 0.4;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = [pts[i][0], -0.12, z0 + pts[i][1]],
          b = [pts[i + 1][0], -0.12, z0 + pts[i + 1][1]],
          q0 = [a[0] * 0.6, -0.12 - low, z0],
          q1 = [b[0] * 0.6, -0.12 - low, z0],
          v = [...a, ...q0, ...q1, ...a, ...q1, ...b],
          geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
        F.push({ g: geo, c: C.lining });
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i],
        b = pts[i + 1],
        len = Math.hypot(b[0] - a[0], b[1] - a[1]),
        ang = -Math.atan2(b[1] - a[1], b[0] - a[0]),
        k = [F.length, G.length],
        n = t === 'box' && i === 1 ? 1 : Math.max(1, Math.round(len / 0.95)),
        m = new THREE.Matrix4().makeRotationY(ang).setPosition(a[0], 0, z0 + a[1]);
      for (let q = 0; q < n; q++) glaze(F, G, rectPoly((len * q) / n, (len * (q + 1)) / n, 0.02, H), { ...g, fw: 0.045 });
      moved(F, m, k[0]);
      moved(G, m, k[1]);
      if (i) addCylinder(F, 0.035, 0.035, H, 8, a[0], H / 2, z0 + a[1], C.frame);
    }
    ring(F, rectPoly(-w2 - 0.12, w2 + 0.12, -0.12, H + 0.14), rectPoly(-w2 + 0.0, w2 - 0.0, 0.0, H), -D / 2, D / 2 + 0.02, C.trim);
    span(F, -w2, w2, -0.02, 0.02, -D / 2 - 0.05, D / 2, C.door);
    if (p.shutters || p.grille) void 0;
  }
  if (p.flowerBox) {
    const z = D / 2 + (proj ? P + 0.05 : 0.14),
      r = rng(p.seed);
    sweepX(
      Bx,
      [
        [0, 0],
        [0.18, 0],
        [0.22, 0.2],
        [0, 0.2],
      ],
      -w2,
      w2,
      C.door,
      -0.28,
      z - 0.1,
    );
    span(Bx, -w2 + 0.02, w2 - 0.02, -0.085, -0.075, z - 0.08, z + 0.1, C.soil);
    for (let i = 0; i < W * 22; i++) {
      const x = -w2 + 0.07 + r() * (W - 0.14),
        h = r() * 0.12;
      addBlob(Fl, 0.045 + r() * 0.04, 0, x, -0.04 + h, z + (r() - 0.4) * 0.16, i & 1 ? C.leaf : C.leaf2, 1.2, 0.8, 1);
      if (r() < 0.55) addBlob(Fl, 0.03, 1, x + 0.03, 0.03 + h, z + 0.02 + r() * 0.1, r() < 0.6 ? C.fabric : C.lining3);
    }
  }
  if (p.hood !== 'none' && !proj) {
    const y = H + 0.12,
      z = D / 2,
      hw = w2 + 0.2;
    sweepX(
      F,
      [
        [0, 0],
        [0.09, 0],
        [0.12, 0.04],
        [0.17, 0.06],
        [0.17, 0.1],
        [0, 0.12],
      ],
      -hw,
      hw,
      C.trim,
      y,
      z,
    );
    if (p.hood === 'pediment') {
      const h = hw * 0.42;
      addExtrusion(
        F,
        [
          [-hw + 0.03, 0.1],
          [hw - 0.03, 0.1],
          [0, h],
        ],
        z,
        z + 0.07,
        C.lining,
        new THREE.Matrix4().setPosition(0, y, 0),
      );
      for (const s of [-1, 1])
        F.push({
          g: box(Math.hypot(hw, h - 0.08) + 0.03, 0.05, 0.19)
            .rotateZ(-s * Math.atan2(h - 0.08, hw))
            .translate((s * hw) / 2, y + 0.1 + (h - 0.08) / 2 + 0.02, z + 0.09),
          c: C.trim,
        });
    }
  }
  assemble(
    root,
    [
      ['frame', F, MAT],
      ['glass', G, GLASS],
      ['grille', M, METAL],
      ['planter', Bx, MAT],
      ['flowers', Fl, MAT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: D };
  return root;
}
