/*
 * Castle Rampart: fortified wall with a walkable parapet, four merlon shapes, arrow loops cut right through, a
 * battered base, machicolations and a gate with working portcullis and doors.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addExtrusion, addLathe, addWire, assemble, BASE, bindPart, boundsOf, box, clipTo, COLORWAYS, core,
  EMIT, insetPoly, MAT, METAL, moved, openingPoly, prism, rectPoly, skin, span, sweepX, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-battlement',
  name: 'Castle Rampart',
  category: 'Walls',
  summary:
    'Fortified wall with a walkable parapet, four merlon shapes, arrow loops cut right through, a battered base, machicolations and a gate with working portcullis and doors.',
};
export const VARIANTS = {
  'curtain-rampart': { label: 'Curtain rampart', params: { colorway: 'cottage' } },
  gatehouse: {
    label: 'Gatehouse with portcullis',
    params: { gate: 'portcullis', width: 7, height: 6, machicolation: true, colorway: 'cottage' },
  },
  ghibelline: {
    label: 'Swallowtail merlons',
    params: { merlon: 'swallowtail', cladding: 'brickEnglish', height: 5.5, machicolation: true, colorway: 'heritage-brick' },
  },
  'desert-fort': {
    label: 'Desert fort',
    params: { merlon: 'rounded', cladding: 'adobe', loops: 'slit', batter: 0.6, colorway: 'desert-adobe' },
  },
  'pointed-kremlin': { label: 'Stepped merlons', params: { merlon: 'stepped', cladding: 'ashlar', colorway: 'limestone' } },
  'timber-hoarding': { label: 'Timber hoarding', params: { merlon: 'hoarding', cladding: 'rubble', colorway: 'cottage' } },
  postern: { label: 'Postern gate', params: { gate: 'postern', width: 4, cladding: 'cyclopean', colorway: 'limestone' } },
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
  cladding: {
    type: 'choice',
    default: 'rubble',
    options: ['rubble', 'cyclopean', 'ashlar', 'ledgestone', 'brick', 'brickEnglish', 'adobe', 'stucco'],
    label: 'Stonework',
    affects: 'geometry',
    describe: 'Stonework.',
  },
  merlon: {
    type: 'choice',
    default: 'square',
    options: ['square', 'swallowtail', 'rounded', 'stepped', 'hoarding'],
    label: 'Merlons',
    affects: 'geometry',
    describe: 'Merlons.',
  },
  loops: {
    type: 'choice',
    default: 'cross',
    options: ['none', 'slit', 'cross'],
    label: 'Arrow Loops',
    affects: 'geometry',
    describe: 'Arrow Loops.',
  },
  gate: {
    type: 'choice',
    default: 'none',
    options: ['none', 'postern', 'archway', 'portcullis'],
    label: 'Gate',
    affects: 'geometry',
    describe: 'Gate.',
  },
  width: { type: 'range', default: 6, min: 2, max: 16, step: 0.5, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  height: {
    type: 'range',
    default: 4.5,
    min: 2.5,
    max: 12,
    step: 0.1,
    label: 'Walk Height (m)',
    affects: 'geometry',
    describe: 'Height of the wall walk. The parapet stands above it.',
  },
  thickness: {
    type: 'range',
    default: 1.4,
    min: 0.8,
    max: 3,
    step: 0.1,
    label: 'Thickness (m)',
    affects: 'geometry',
    describe: 'Thickness (m).',
  },
  batter: {
    type: 'range',
    default: 0.35,
    min: 0,
    max: 1.2,
    step: 0.05,
    label: 'Base Batter (m)',
    affects: 'geometry',
    describe: 'How far the foot slopes outward.',
  },
  machicolation: {
    type: 'toggle',
    default: false,
    label: 'Machicolations',
    affects: 'geometry',
    describe: 'Projects the parapet on stone corbels.',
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
  portcullis: { axis: 'y', range: [0, 2.6], mode: 'slide', describe: 'Iron grille lifts into the wall' },
  doorL: { axis: 'y', range: [0, 100], mode: 'rotate', describe: 'Left gate leaf' },
  doorR: { axis: 'y', range: [0, -100], mode: 'rotate', describe: 'Right gate leaf' },
};
export const detach = ['portcullis', 'doorL', 'doorR', 'core', 'stonework', 'parapet', 'corbels'];
export const night = { torch: { color: '#ff9d4a', intensity: 1.4, distance: 6, describe: 'Torch brackets beside the gate.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    T = p.thickness,
    z = T / 2,
    K = [],
    S = [],
    Pa = [],
    Cb = [],
    M = [],
    E = [],
    tone = [C.clad, C.clad2, C.clad3, C.trim],
    holes = [],
    u = 1.25;
  const gated = p.gate !== 'none',
    gw = p.gate === 'postern' ? 1.1 : Math.min(W * 0.55, 3),
    gh = Math.min(H - 0.6, p.gate === 'postern' ? 2.2 : 3.6);
  if (gated) holes.push(openingPoly('roundArch', 0, gw, 0, gh));
  const loopY = Math.max(1.2, H * 0.45),
    nl = p.loops === 'none' ? 0 : Math.max(1, Math.floor(W / 2)),
    loops = [];
  for (let i = 0; i < nl; i++) {
    const x = -W / 2 + (W * (i + 0.5)) / nl;
    if (gated && Math.abs(x) < gw / 2 + 0.35) continue;
    loops.push(rectPoly(x - 0.06, x + 0.06, loopY, loopY + 1.1));
    if (p.loops === 'cross')
      loops.push(rectPoly(x - 0.24, x - 0.06, loopY + 0.66, loopY + 0.78), rectPoly(x + 0.06, x + 0.24, loopY + 0.66, loopY + 0.78));
  }
  const all = holes.concat(loops),
    o = [rectPoly(-W / 2, W / 2, 0, H)],
    bz = 0.03,
    vw = 0.24,
    cased = [...holes.map(h => insetPoly(h, -vw, true)), ...loops];
  core(K, o, all, -z + bz, z - bz, C.mortar);
  skin(S, p.cladding, 1, z - bz, o, cased, tone, u, p.seed);
  skin(S, p.cladding, -1, -z + bz, o, cased, tone, u, p.seed + 4);
  // Battered foot: the same stone laid on a sloping plane, split around the gate.
  if (p.batter > 0) {
    const bh = Math.min(H * 0.35, 1.6),
      k = p.batter;
    for (const [a, b] of gated
      ? [
          [-W / 2, -gw / 2 - vw],
          [gw / 2 + vw, W / 2],
        ]
      : [[-W / 2, W / 2]]) {
      if (b - a < 0.05) continue;
      sweepX(
        K,
        [
          [0, 0],
          [k - 0.03, 0],
          [0, bh],
        ],
        a,
        b,
        C.mortar,
        0,
        z - 0.02,
      );
      const l = Math.hypot(bh, k),
        from = S.length;
      skin(S, p.cladding, 1, 0, [rectPoly(a, b, 0, l)], [], tone, u, p.seed + 7);
      moved(S, new THREE.Matrix4().makeRotationX(-Math.atan2(k, bh)).setPosition(0, 0, z + k - 0.04), from);
    }
  }
  for (const h of holes) {
    const out = insetPoly(h, -vw, true);
    for (const s of [1, -1])
      for (let i = 1; i < h.length; i++) {
        const j = (i + 1) % h.length,
          len = Math.hypot(h[j][0] - h[i][0], h[j][1] - h[i][1]),
          m = Math.max(1, Math.round(len / 0.36)),
          at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        for (let e = 0; e < m; e++) {
          const q = [
            at(out[i], out[j], (e + 0.02) / m),
            at(out[i], out[j], (e + 0.98) / m),
            at(h[i], h[j], (e + 0.98) / m),
            at(h[i], h[j], (e + 0.02) / m),
          ];
          prism(S, q, s * (z - bz), s * (z + ((i + e) & 1 ? 0.03 : 0.055)), (i + e) & 1 ? C.stone : C.stone3);
        }
      }
  }
  // Parapet
  const out = p.machicolation ? 0.38 : 0.04,
    pf = z + out,
    pt = 0.4,
    sillH = 0.85,
    mh = 0.75,
    n = Math.max(2, Math.round(W / 1.25)),
    mw = (W / n) * 0.58,
    py = H + (p.machicolation ? 0.12 : 0);
  span(K, -W / 2, W / 2, H, H + 0.12, -z - 0.05, pf + 0.02, C.stone);
  const face = (list, poly, zz, s, seed) => skin(list, p.cladding, s, zz, poly, [], tone, u, seed);
  const topY = H + 0.12;
  if (p.merlon !== 'hoarding') {
    span(K, -W / 2, W / 2, topY, topY + sillH, pf - pt + 0.03, pf - 0.03, C.mortar);
    face(Pa, [rectPoly(-W / 2, W / 2, topY, topY + sillH)], pf - 0.03, 1, 2);
    face(Pa, [rectPoly(-W / 2, W / 2, topY, topY + sillH)], pf - pt + 0.03, -1, 3);
    const y0 = topY + sillH;
    for (let i = 0; i < n; i++) {
      const cx = -W / 2 + (W * (i + 0.5)) / n,
        a = cx - mw / 2,
        b = cx + mw / 2;
      let polys = [rectPoly(a, b, y0, y0 + mh)];
      if (p.merlon === 'swallowtail')
        polys = [
          [
            [a, y0],
            [cx, y0],
            [cx, y0 + mh * 0.62],
            [a + mw * 0.22, y0 + mh * 1.25],
            [a, y0 + mh * 1.25],
          ],
          [
            [cx, y0],
            [b, y0],
            [b, y0 + mh * 1.25],
            [b - mw * 0.22, y0 + mh * 1.25],
            [cx, y0 + mh * 0.62],
          ],
        ];
      if (p.merlon === 'rounded') polys = [openingPoly('roundArch', cx, mw, y0, y0 + mh * 1.15)];
      if (p.merlon === 'stepped')
        polys = [rectPoly(a, b, y0, y0 + mh * 0.6), rectPoly(cx - mw * 0.3, cx + mw * 0.3, y0 + mh * 0.6, y0 + mh * 1.15)];
      for (const q of polys) {
        prism(K, q, pf - pt + 0.03, pf - 0.03, C.mortar);
        face(Pa, [q], pf - 0.03, 1, i + 9);
        face(Pa, [q], pf - pt + 0.03, -1, i + 19);
      }
      if (p.merlon === 'square')
        prism(
          Pa,
          [
            [a - 0.05, y0 + mh],
            [b + 0.05, y0 + mh],
            [b + 0.05, y0 + mh + 0.06],
            [cx, y0 + mh + 0.17],
            [a - 0.05, y0 + mh + 0.06],
          ],
          pf - pt - 0.04,
          pf + 0.05,
          C.stone,
        );
      const w0 = b,
        w1 = i < n - 1 ? cx + W / n - mw / 2 : W / 2;
      if (w1 - w0 > 0.05) span(Pa, w0, w1, y0, y0 + 0.06, pf - pt - 0.02, pf + 0.04, C.stone);
      if (i === 0) span(Pa, -W / 2, a, y0, y0 + 0.06, pf - pt - 0.02, pf + 0.04, C.stone);
    }
  } else {
    const f = pf + 0.75,
      y1 = topY + 2.1,
      m = Math.round(W / 0.24);
    for (let i = 0; i <= 3; i++) {
      const x = THREE.MathUtils.clamp(-W / 2 + (W * i) / 3, -W / 2 + 0.08, W / 2 - 0.08);
      addBeam(Cb, [x, H - 0.75, z], [x, H + 0.02, f - 0.08], 0.14, 0.14, C.beam);
      span(Cb, x - 0.08, x + 0.08, H - 0.02, H + 0.14, -z * 0.2, f, C.beam);
      span(Cb, x - 0.07, x + 0.07, topY, y1, f - 0.14, f, C.beam);
      span(Cb, x - 0.07, x + 0.07, topY, y1 + 0.55, -z * 0.5, -z * 0.5 + 0.14, C.beam);
    }
    for (let i = 0; i < m; i++) {
      const a = -W / 2 + (W * i) / m,
        b = -W / 2 + (W * (i + 1)) / m;
      if (i % 5 === 2) {
        span(Pa, a, b - 0.008, topY, topY + 0.9, f, f + 0.03, C.beam);
        span(Pa, a, b - 0.008, topY + 1.35, y1, f, f + 0.03, C.beam);
      } else span(Pa, a, b - 0.008, topY, y1, f, f + 0.03, i & 1 ? C.beam : C.trim);
    }
    const rise = 0.55,
      run = f + 0.2 + z * 0.5,
      k = 9;
    for (let j = 0; j < k; j++) {
      const t0 = j / k,
        t1 = (j + 1) / k + 0.03,
        zA = f + 0.25 - run * t0 * 1.05,
        zB = f + 0.25 - run * t1 * 1.05,
        yA = y1 - 0.06 + rise * t0,
        yB = y1 - 0.06 + rise * t1;
      Pa.push({
        g: box(W + 0.2, 0.035, Math.hypot(zA - zB, yB - yA))
          .rotateX(Math.atan2(yB - yA, zA - zB))
          .translate(0, (yA + yB) / 2 + 0.03, (zA + zB) / 2),
        c: j & 1 ? C.trim : C.beam,
      });
    }
  }
  if (p.machicolation && p.merlon !== 'hoarding') {
    const m = Math.max(2, Math.round(W / 0.62));
    for (let i = 0; i < m; i++) {
      const x = -W / 2 + (W * (i + 0.5)) / m;
      for (let k = 0; k < 3; k++) {
        const e = (out * (k + 1)) / 3;
        addExtrusion(
          Cb,
          [
            [0, 0],
            [e - 0.08, 0],
            [e, 0.1],
            [e, 0.26],
            [0, 0.26],
          ],
          -0.13,
          0.13,
          k & 1 ? C.stone2 : C.stone,
          new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x, H - 0.78 + k * 0.26, z - 0.02),
        );
      }
    }
  }
  if (gated) {
    const ry = Math.max(0.4, gh - gw / 2);
    if (p.gate === 'portcullis') {
      const piv = pivot('portcullis', [0, 0, z * 0.45], { ...rig.portcullis, range: [0, gh * 0.86] }),
        I = [],
        k = Math.round(gw / 0.24),
        f = 0.022;
      for (let i = 0; i <= k; i++) {
        const x = -gw / 2 + 0.05 + ((gw - 0.1) * i) / k;
        span(I, x - f, x + f, 0.12, gh - 0.05, -f, f, C.metal);
        I.push({ g: new THREE.ConeGeometry(0.035, 0.12, 4).rotateX(Math.PI).translate(x, 0.06, 0), c: C.metal });
      }
      for (let y = 0.35; y < gh - 0.1; y += 0.3) span(I, -gw / 2 + 0.02, gw / 2 - 0.02, y - f, y + f, -f - 0.02, f + 0.02, C.metal);
      assemble(piv, [['grille', I, METAL]], p.mergeForProduction);
      root.add(piv);
    }
    if (p.gate !== 'archway') {
      const h = insetPoly(holes[0], 0.02),
        dz = p.gate === 'portcullis' ? -z * 0.35 : 0;
      [
        ['doorL', -1],
        ['doorR', 1],
      ].forEach(([key, s]) => {
        if (p.gate === 'postern' && s > 0) return;
        const hx = s * (gw / 2 - 0.02),
          q = p.gate === 'postern' ? h : clipTo(h, s < 0 ? rectPoly(-9, -0.005, 0, 99) : rectPoly(0.005, 9, 0, 99)),
          l = q.map(([x, y]) => [x - hx, Math.max(0.03, y)]),
          piv = pivot(key, [hx, 0, dz]),
          D = [],
          I = [],
          [a, b, c, d] = boundsOf(l),
          m = Math.max(3, Math.round((b - a) / 0.2));
        prism(D, l, -0.04, 0.03, C.door);
        for (let i = 0; i < m; i++) {
          const r = clipTo(l, rectPoly(a + ((b - a) * i) / m + 0.006, a + ((b - a) * (i + 1)) / m - 0.006, c, d));
          if (r) prism(D, r, 0.028, 0.055, C.door);
        }
        for (const y of [0.45, ry * 0.95]) {
          const r = clipTo(l, rectPoly(a, b, y, y + 0.09));
          if (r) prism(I, r, 0.054, 0.068, C.metal);
          for (let i = 0; i < m; i++) addBlob(I, 0.024, 0, a + ((b - a) * (i + 0.5)) / m, y + 0.045, 0.072, C.metal);
        }
        assemble(
          piv,
          [
            [key + '_leaf', D, MAT],
            [key + '_iron', I, METAL],
          ],
          p.mergeForProduction,
        );
        root.add(piv);
      });
    }
    for (const s of [-1, 1]) {
      const x = s * (gw / 2 + 0.5);
      if (Math.abs(x) > W / 2 - 0.1) continue;
      const zz = z + p.batter * 0.1;
      addWire(M, [x, 1.75, zz], [x, 1.95, zz + 0.25], C.metal, 0.02);
      addLathe(
        M,
        [
          [0.03, 0],
          [0.07, 0.12],
          [0.075, 0.18],
        ],
        10,
        x,
        1.95,
        zz + 0.25,
        C.metal,
      );
      E.push({ g: new THREE.ConeGeometry(0.06, 0.24, 8).translate(x, 2.24, zz + 0.25), c: C.door });
    }
  }
  assemble(
    root,
    [
      ['core', K, MAT],
      ['stonework', S, MAT],
      ['parapet', Pa, MAT],
      ['corbels', Cb, MAT],
      ['ironwork', M, METAL],
      ['flame', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: T };
  return root;
}
