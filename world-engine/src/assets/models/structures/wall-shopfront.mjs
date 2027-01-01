/*
 * Shopfront: ground-floor retail fronts with a lettered fascia built from real geometry. Type any name. Victorian,
 * modern, cafe, market and arcade styles, with a working door, awning or shutter.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBlob, addExtrusion, addLathe, addText, addTube, addWire, assemble, BASE, bindPart, box, COLORWAYS, EMIT, GLASS,
  glaze, MAT, METAL, moved, openingPoly, prism, rectPoly, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-shopfront',
  name: 'Shopfront',
  category: 'Walls',
  summary:
    'Ground-floor retail fronts with a lettered fascia built from real geometry. Type any name. Victorian, modern, cafe, market and arcade styles, with a working door, awning or shutter.',
};
export const VARIANTS = {
  'victorian-grocer': { label: 'Victorian grocer', params: { signText: 'GREENGROCER', colorway: 'heritage-brick' } },
  'corner-cafe': { label: 'Cafe with awning', params: { style: 'cafe', signText: 'CAFE', awning: true, colorway: 'coastal' } },
  'modern-boutique': { label: 'Modern boutique', params: { style: 'modern', signText: 'STUDIO 9', colorway: 'monochrome', height: 3.4 } },
  bakery: { label: 'Bakery', params: { style: 'victorian', signText: 'BAKERY', awning: true, colorway: 'cottage' } },
  'market-stall': { label: 'Market counter', params: { style: 'market', signText: 'FISH', awning: true, width: 4, colorway: 'coastal' } },
  'workshop-shutter': { label: 'Shutter unit', params: { style: 'shutter', signText: 'UNIT 4', colorway: 'industrial-loft', width: 5 } },
  'bookshop-bow': {
    label: 'Small-paned bookshop',
    params: { style: 'victorian', smallPanes: true, signText: 'BOOKS', width: 4.5, colorway: 'forest-cabin' },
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
  style: {
    type: 'choice',
    default: 'victorian',
    options: ['victorian', 'modern', 'cafe', 'market', 'shutter'],
    label: 'Style',
    affects: 'geometry',
    describe: 'Style.',
  },
  signText: {
    type: 'text',
    default: 'GREENGROCER',
    label: 'Sign Text',
    affects: 'geometry',
    describe: 'Lettering on the fascia. Shrinks to fit.',
  },
  width: { type: 'range', default: 6, min: 3, max: 12, step: 0.25, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: { type: 'range', default: 3.8, min: 3, max: 5, step: 0.1, label: 'Height (m)', affects: 'geometry', describe: 'Height (m).' },
  awning: { type: 'toggle', default: false, label: 'Awning', affects: 'geometry', describe: 'Awning.' },
  smallPanes: { type: 'toggle', default: false, label: 'Small Panes', affects: 'geometry', describe: 'Small Panes.' },
  doorSide: {
    type: 'choice',
    default: 'center',
    options: ['left', 'center', 'right'],
    label: 'Door Position',
    affects: 'geometry',
    describe: 'Door Position.',
  },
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
  painted: {
    type: 'color',
    default: BASE.painted,
    label: 'Painted Door',
    affects: 'colors',
    describe: 'Painted Door colour. Leave unset to follow the colorway.',
  },
  fabric: {
    type: 'color',
    default: BASE.fabric,
    label: 'Fabric',
    affects: 'colors',
    describe: 'Fabric colour. Leave unset to follow the colorway.',
  },
  leaf: {
    type: 'color',
    default: BASE.leaf,
    label: 'Foliage',
    affects: 'colors',
    describe: 'Foliage colour. Leave unset to follow the colorway.',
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
  doorL: { axis: 'y', range: [0, 85], mode: 'rotate', describe: 'Shop door swings inward' },
  awning: { axis: 'x', range: [0, -52], mode: 'rotate', describe: 'Awning folds up against the fascia' },
  shutter: { axis: 'y', range: [0, 2.4], mode: 'track', describe: 'Roller shutter runs up and back' },
};
export const detach = ['doorL', 'awning', 'shutter', 'joinery', 'sign', 'glass'];
export const night = { window: { color: '#ffd9a0', intensity: 1.4, distance: 6, describe: 'Display window light and sign wash.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    J = [],
    G = [],
    M = [],
    Sg = [],
    E = [],
    In = [],
    st = p.style,
    vic = st === 'victorian',
    modern = st === 'modern',
    paint = modern || st === 'shutter' ? (C.composite ?? C.frame) : C.painted;
  const fh = modern ? 0.7 : 0.62,
    fy = H - fh - (modern ? 0.1 : 0.22),
    pw = vic ? 0.32 : modern ? 0.14 : 0.24,
    riser = { victorian: 0.55, modern: 0.12, cafe: 0.4, market: 0.95, shutter: 0 }[st],
    ix = W / 2 - pw,
    dw = 1.0,
    dh = Math.min(2.25, fy - 0.3),
    top = fy - 0.04;
  // Piers and fascia frame one continuous opening.
  for (const s of [-1, 1]) {
    const a = s < 0 ? -W / 2 : ix,
      b = s < 0 ? -ix : W / 2;
    span(J, a, b, 0, H, -0.13, 0.1, vic ? paint : C.clad);
    if (vic) {
      span(J, a - 0.02, b + 0.02, 0, 0.35, 0.1, 0.17, paint);
      span(J, a + 0.06, b - 0.06, 0.45, fy - 0.15, 0.1, 0.125, C.painted);
      span(J, a - 0.015, b + 0.015, fy - 0.12, fy - 0.04, 0.1, 0.16, C.trim);
      const prof = [
        [0, 0],
        [0.05, 0],
        [0.09, 0.05],
        [0.11, 0.18],
        [0.15, 0.36],
        [0.24, 0.5],
        [0.24, 0.62],
        [0, 0.62],
      ];
      addExtrusion(
        J,
        prof,
        -pw * 0.36,
        pw * 0.36,
        C.trim,
        new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition((a + b) / 2, fy, 0.1),
      );
    }
  }
  span(J, -ix, ix, fy, H, -0.13, 0.08, modern ? C.clad : paint);
  // Fascia board tilts forward on period fronts; lettering is placed with the same matrix.
  const tilt = vic ? 0.12 : 0,
    fm = new THREE.Matrix4().makeRotationX(tilt).setPosition(0, fy + 0.04, vic ? 0.1 : 0.09),
    from = Sg.length,
    fw = ix * 2 - 0.02;
  span(Sg, -fw / 2, fw / 2, 0, fh - 0.06, 0, 0.03, modern ? C.reveal : C.painted);
  const size = Math.min(fh * 0.52, (fw * 0.86) / Math.max(1, (p.signText.length * 8 - 2) / 10));
  addText(Sg, p.signText, size, 0, (fh - 0.06) / 2 - size / 2, 0.045, C.lining, 0.03, 0.15);
  moved(Sg, fm, from);
  if (!modern) {
    const cp = [
      [0, 0],
      [0.14, 0],
      [0.16, 0.05],
      [0.24, 0.09],
      [0.24, 0.15],
      [0.3, 0.19],
      [0.3, 0.22],
      [0, 0.22],
    ];
    addExtrusion(
      J,
      cp,
      -W / 2 - 0.04,
      W / 2 + 0.04,
      C.trim,
      new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, H - 0.22, 0.02),
    );
  } else span(E, -fw / 2 + 0.1, fw / 2 - 0.1, fy + 0.02, fy + 0.035, 0.13, 0.15, C.glow);
  if (vic || st === 'cafe') {
    const n = Math.max(2, Math.round(W / 1.6));
    for (let i = 0; i < n; i++) {
      const x = -ix + (ix * 2 * (i + 0.5)) / n;
      addTube(
        M,
        [
          [x, H - 0.05, 0.28],
          [x, H + 0.1, 0.42],
          [x, H + 0.06, 0.58],
          [x, H - 0.05, 0.62],
        ],
        0.012,
        C.metal,
        12,
        6,
      );
      addLathe(
        M,
        [
          [0.02, 0.09],
          [0.09, 0],
        ],
        12,
        x,
        H - 0.14,
        0.62,
        C.metal,
      );
      addBlob(E, 0.035, 1, x, H - 0.13, 0.62, C.glow);
    }
  }
  const g = { c: st === 'cafe' || vic ? C.painted : C.frame, glass: C.glass };
  const light = (a, b, lo, hi, z = 0) => {
    if (b - a < 0.15) return;
    const n = Math.max(1, Math.round((b - a) / (modern ? 1.6 : 1.1)));
    for (let i = 0; i < n; i++) {
      const q0 = a + ((b - a) * i) / n,
        q1 = a + ((b - a) * (i + 1)) / n,
        trans = vic || st === 'cafe' ? hi - 0.42 : hi;
      if (trans < hi) {
        glaze(J, G, rectPoly(q0, q1, trans, hi), { ...g, fw: 0.04, z, bars: vic ? 'georgian' : 'singleDivider' });
      }
      glaze(J, G, openingPoly('rect', (q0 + q1) / 2, q1 - q0, lo, trans), {
        ...g,
        fw: 0.045,
        z,
        bars: p.smallPanes ? 'georgian' : 'frameless',
      });
    }
  };
  const base = (a, b) => {
    if (riser < 0.01 || b - a < 0.1) return;
    span(J, a, b, 0, riser, -0.1, 0.06, st === 'market' ? C.clad : modern ? C.reveal : paint);
    if (riser > 0.35) {
      const n = Math.max(1, Math.round((b - a) / 0.75));
      for (let i = 0; i < n; i++)
        span(
          J,
          a + ((b - a) * i) / n + 0.08,
          a + ((b - a) * (i + 1)) / n - 0.08,
          0.12,
          riser - 0.09,
          0.055,
          0.08,
          st === 'market' ? C.trim : C.trim,
        );
    }
    span(J, a - 0.01, b + 0.01, riser, riser + 0.05, -0.12, 0.11, C.trim);
  };
  if (st === 'shutter') {
    const sw = Math.min(ix * 2 - 1.5, 3.6),
      x0 = -ix,
      x1 = x0 + sw,
      n = 16,
      sh = top / n;
    for (let j = 0; j < n; j++) {
      const piv = pivot('shutter', [0, sh * j, -0.02], { ...rig.shutter, range: [0, top - 0.1], top: top - 0.12, radius: 0.16 }, j),
        l = [];
      prism(l, rectPoly(x0 + 0.03, x1 - 0.03, 0.002, sh / 2), 0, (x, y) => 0.004 + (y / sh) * 0.05, C.metal);
      prism(l, rectPoly(x0 + 0.03, x1 - 0.03, sh / 2, sh - 0.002), 0, (x, y) => 0.029 - ((y - sh / 2) / sh) * 0.05, C.metal);
      assemble(piv, [['slat', l, METAL]], p.mergeForProduction);
      root.add(piv);
    }
    for (const x of [x0, x1 - 0.06]) span(M, x, x + 0.06, 0, top, -0.06, 0.06, C.metal);
    span(J, x1, x1 + 0.12, 0, top, -0.13, 0.1, C.clad);
    const d0 = x1 + 0.12;
    door(d0 + 0.02, d0 + 0.02 + Math.min(dw, ix - d0 - 0.02));
    if (dh + 0.06 < top) span(J, d0, ix, dh + 0.06, top, -0.1, 0.08, C.clad);
    if (ix - d0 - dw - 0.05 > 0) span(J, d0 + dw + 0.07, ix, 0, dh + 0.06, -0.1, 0.08, C.clad);
    span(J, -W / 2, W / 2, top - 0.02, fy, -0.13, 0.1, C.clad);
    span(In, x0, x1, top - 0.36, top, -0.45, -0.1, C.metal);
  } else {
    const cx = { left: -ix + dw / 2 + 0.06, center: 0, right: ix - dw / 2 - 0.06 }[p.doorSide],
      a = cx - dw / 2,
      b = cx + dw / 2,
      rec = vic ? 0.7 : 0;
    base(-ix, a - (rec ? 0.1 : 0.05));
    base(b + (rec ? 0.1 : 0.05), ix);
    light(-ix, a - (rec ? 0.1 : 0.05), riser + 0.05, top);
    light(b + (rec ? 0.1 : 0.05), ix, riser + 0.05, top);
    if (rec)
      for (const s of [-1, 1]) {
        // angled reveals lead back to a recessed door
        const p0 = [s < 0 ? a - 0.1 : b + 0.1, 0],
          p1 = [s < 0 ? a - 0.04 : b + 0.04, -rec],
          len = Math.hypot(p1[0] - p0[0], rec),
          jf = J.length,
          gf = G.length,
          ang = Math.atan2(rec, p1[0] - p0[0]);
        span(J, 0, len, 0, riser, -0.03, 0.03, paint);
        span(J, 0, len, riser, riser + 0.05, -0.04, 0.04, C.trim);
        glaze(J, G, rectPoly(0, len, riser + 0.05, top), { ...g, fw: 0.04 });
        const mt = new THREE.Matrix4().makeRotationY(ang).setPosition(p0[0], 0, 0);
        moved(J, mt, jf);
        moved(G, mt, gf);
      }
    door(a, b, -rec);
    glaze(J, G, rectPoly(a - 0.04, b + 0.04, dh + 0.05, top), { ...g, fw: 0.04, z: -rec, bars: vic ? 'georgian' : 'frameless' });
    for (const x of [a - 0.05, b]) span(J, x, x + 0.05, 0, dh + 0.05, -rec - 0.05, -rec + 0.05, g.c);
    span(J, a - 0.05, b + 0.05, dh, dh + 0.05, -rec - 0.05, -rec + 0.05, g.c);
    span(In, a - 0.12, b + 0.12, 0, 0.03, -rec - 0.05, 0.1, C.trim);
    if (rec) span(In, a - 0.12, b + 0.12, top, top + 0.04, -rec - 0.05, 0.05, C.lining);
    // display plinths behind the glass
    if (st !== 'market')
      for (const [q0, q1] of [
        [-ix, a - 0.2],
        [b + 0.2, ix],
      ])
        if (q1 - q0 > 0.4) {
          span(In, q0 + 0.03, q1 - 0.03, 0, riser, -0.75, -0.12, C.lining);
          const n = Math.max(1, Math.round((q1 - q0) / 0.7));
          for (let i = 0; i < n; i++) {
            const x = q0 + ((q1 - q0) * (i + 0.5)) / n,
              h = 0.18 + (i % 3) * 0.12;
            span(In, x - 0.16, x + 0.16, riser, riser + h, -0.6, -0.3, i & 1 ? C.clad : C.trim);
            addLathe(
              In,
              [
                [0.05, 0],
                [0.09, 0.08],
                [0.06, 0.2],
                [0.035, 0.25],
                [0.045, 0.28],
              ],
              12,
              x,
              riser + h,
              -0.45,
              i & 1 ? C.fabric : C.door,
            );
          }
          span(E, q0 + 0.1, q1 - 0.1, top - 0.03, top - 0.01, -0.09, -0.03, C.glow);
        } else
          for (const [q0, q1] of [
            [-ix, a - 0.05],
            [b + 0.05, ix],
          ])
            if (q1 - q0 > 0.4) {
              In.push({
                g: box(q1 - q0 - 0.05, 0.05, 0.75)
                  .rotateX(0.26)
                  .translate((q0 + q1) / 2, 0.86, 0.48),
                c: C.trim,
              });
              const n = Math.round((q1 - q0) / 0.36);
              for (let i = 0; i < n; i++)
                for (let k = 0; k < 2; k++) {
                  const x = q0 + 0.05 + ((q1 - q0 - 0.1) * (i + 0.5)) / n,
                    z = 0.3 + k * 0.33,
                    y = 0.96 - (z - 0.48) * 0.27;
                  span(In, x - 0.15, x + 0.15, y - 0.05, y + 0.06, z - 0.13, z + 0.13, C.door);
                  for (let q = 0; q < 6; q++)
                    addBlob(
                      In,
                      0.048,
                      1,
                      x - 0.09 + (q % 3) * 0.09,
                      y + 0.08,
                      z - 0.06 + ((q >> 1) & 1) * 0.11 + (q > 2 ? 0.02 : 0),
                      [C.fabric, C.leaf ?? C.painted, C.door][(i + k) % 3],
                    );
                }
              for (const x of [q0 + 0.08, q1 - 0.08]) span(In, x - 0.03, x + 0.03, 0, 0.78, 0.74, 0.8, C.trim);
            }
  }
  function door(a, b, z = 0) {
    const piv = pivot('doorL', [a, 0, z]),
      f = [],
      q = [],
      h = [];
    const w = b - a;
    if (st === 'shutter') {
      span(f, 0.004, w - 0.004, 0.03, dh - 0.004, -0.025, 0.025, C.door);
      span(f, 0.15, w - 0.15, 0.2, 1.0, 0.024, 0.034, C.door);
    } else {
      const l = rectPoly(0.004, w - 0.004, 0.035, dh - 0.004),
        kick = modern ? 0 : 0.6;
      if (kick) {
        span(f, 0.004, w - 0.004, 0.035, kick, -0.025, 0.025, C.door);
        span(f, 0.13, w - 0.13, 0.17, kick - 0.1, 0.024, 0.036, C.trim);
      }
      glaze(f, q, rectPoly(l[0][0], l[1][0], kick || 0.035, dh - 0.004), {
        ...g,
        c: modern ? C.frame : C.door,
        fw: modern ? 0.05 : 0.1,
        depth: 0.05,
      });
    }
    for (const s of [-1, 1]) {
      addWire(h, [w - 0.08, 0.95, s * 0.075], [w - 0.08, 1.3, s * 0.075], C.metal, 0.013);
      for (const y of [0.98, 1.27]) addWire(h, [w - 0.08, y, 0], [w - 0.08, y, s * 0.075], C.metal, 0.009);
    }
    assemble(
      piv,
      [
        ['door_leaf', f, MAT],
        ['door_glass', q, GLASS],
        ['door_handle', h, METAL],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
  }
  if (p.awning) {
    const piv = pivot('awning', [0, fy - 0.02, 0.14]),
      l = [],
      m = [],
      proj = 1.15,
      drop = 0.42,
      n = Math.round(W / 0.3),
      k = Math.hypot(proj, drop),
      a = Math.atan2(drop, proj);
    for (let i = 0; i < n; i++) {
      const x0 = -W / 2 + (W * i) / n,
        x1 = x0 + W / n,
        c = i & 1 ? C.fabric : C.lining;
      l.push({
        g: box(x1 - x0, 0.018, k)
          .translate((x0 + x1) / 2, 0, k / 2)
          .rotateX(a),
        c,
      });
      const pts = [
        [x0, 0],
        ...Array.from({ length: 7 }, (_, q) => [x0 + ((x1 - x0) * q) / 6, -0.13 - 0.07 * Math.sin((Math.PI * q) / 6)]),
        [x1, 0],
      ];
      addExtrusion(l, pts, 0, 0.012, c, new THREE.Matrix4().makeTranslation(0, -drop, proj));
    }
    for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) addWire(m, [x, -0.6, -0.02], [x, -drop - 0.02, proj - 0.05], C.metal, 0.014);
    addWire(m, [-W / 2, -drop - 0.01, proj], [W / 2, -drop - 0.01, proj], C.metal, 0.016);
    assemble(
      piv,
      [
        ['awning_fabric', l, MAT],
        ['awning_frame', m, METAL],
      ],
      p.mergeForProduction,
    );
    root.add(piv);
  }
  assemble(
    root,
    [
      ['joinery', J, MAT],
      ['sign', Sg, MAT],
      ['display', In, MAT],
      ['glass', G, GLASS],
      ['metalwork', M, METAL],
      ['lights', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: 0.26 };
  return root;
}
