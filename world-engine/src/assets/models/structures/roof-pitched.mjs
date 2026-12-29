/*
 * Roof: thirteen roof forms with nine coverings. Tiles are laid per slope and cut at hips, ridges and skylights.
 * Rafters, soffits, gutters and gable infill are all modelled. Origin sits on the wall plate.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addCylinder, addLathe, aligned, areaOf, assemble, BASE, bindPart, boundsOf, CLADDINGS, COLORWAYS, core,
  dist, facet, facetFrame, GLASS, glaze, insetPoly, MASONRY, MAT, METAL, moved, NOW, place, rectPoly, ring, rng,
  round, skin, span, sweepX, tidy, zonesFor,
} from './kit.mjs';
import { addPlant } from './lib/green.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'roof-pitched',
  name: 'Roof',
  category: 'Roofs',
  summary:
    'Thirteen roof forms with nine coverings. Tiles are laid per slope and cut at hips, ridges and skylights. Rafters, soffits, gutters and gable infill are all modelled. Origin sits on the wall plate.',
};
export const VARIANTS = {
  'slate-gable': { label: 'Slate gable', params: {} },
  'hip-pantile': { label: 'Pantile hip', params: { form: 'hip', covering: 'pantile', pitch: 28, colorway: 'mediterranean' } },
  'thatch-cottage': { label: 'Thatched half-hip', params: { form: 'halfHip', covering: 'thatch', pitch: 48, colorway: 'cottage' } },
  'gambrel-barn': { label: 'Gambrel barn', params: { form: 'gambrel', covering: 'shingle', colorway: 'forest-cabin', width: 8, depth: 6 } },
  mansard: { label: 'Mansard', params: { form: 'mansard', covering: 'fishScale', colorway: 'limestone', skylights: 0 } },
  'shed-seam': { label: 'Mono-pitch seam', params: { form: 'shed', covering: 'standingSeam', pitch: 14, colorway: 'monochrome' } },
  saltbox: { label: 'Saltbox', params: { form: 'saltbox', covering: 'shingle', colorway: 'coastal' } },
  pyramid: { label: 'Pyramid', params: { form: 'pyramid', width: 5, depth: 5, covering: 'slate', pitch: 40, colorway: 'heritage-brick' } },
  butterfly: { label: 'Butterfly', params: { form: 'butterfly', covering: 'standingSeam', pitch: 10, colorway: 'nordic-timber' } },
  'flat-parapet': { label: 'Flat with parapet', params: { form: 'flat', covering: 'membrane', skylights: 2, colorway: 'monochrome' } },
  'green-roof': { label: 'Green roof', params: { form: 'flat', covering: 'planted', skylights: 1, colorway: 'nordic-timber' } },
  'a-frame': { label: 'A-frame', params: { form: 'aFrame', pitch: 62, covering: 'shingle', width: 7, depth: 5, colorway: 'forest-cabin' } },
  'barrel-metal': {
    label: 'Barrel',
    params: { form: 'barrel', covering: 'standingSeam', colorway: 'industrial-loft', width: 8, depth: 6 },
  },
  'sawtooth-factory': {
    label: 'Sawtooth',
    params: { form: 'sawtooth', covering: 'corrugated', width: 9, depth: 6, colorway: 'industrial-loft' },
  },
  'skylit-gable': { label: 'Gable with skylights', params: { skylights: 3, covering: 'pantile', pitch: 38, colorway: 'heritage-brick' } },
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
  form: {
    type: 'choice',
    default: 'gable',
    options: [
      'gable',
      'hip',
      'halfHip',
      'pyramid',
      'shed',
      'saltbox',
      'gambrel',
      'mansard',
      'butterfly',
      'flat',
      'aFrame',
      'barrel',
      'sawtooth',
    ],
    label: 'Form',
    affects: 'geometry',
    describe: 'The ridge runs along the width.',
  },
  covering: {
    type: 'choice',
    default: 'slate',
    options: ['slate', 'shingle', 'fishScale', 'pantile', 'standingSeam', 'corrugated', 'thatch', 'membrane', 'planted'],
    label: 'Covering',
    affects: 'geometry',
    describe: 'Covering.',
  },
  width: {
    type: 'range',
    default: 6,
    min: 0.6,
    max: 40,
    step: 0.25,
    label: 'Width (m)',
    affects: 'geometry',
    describe: 'Outside of walls, along the ridge.',
  },
  depth: {
    type: 'range',
    default: 5,
    min: 0.6,
    max: 20,
    step: 0.25,
    label: 'Depth (m)',
    affects: 'geometry',
    describe: 'Outside of walls, across the ridge.',
  },
  pitch: { type: 'range', default: 35, min: 3, max: 70, step: 1, label: 'Pitch (deg)', affects: 'geometry', describe: 'Pitch (deg).' },
  overhang: {
    type: 'range',
    default: 0.4,
    min: 0,
    max: 1.6,
    step: 0.05,
    label: 'Eaves Overhang (m)',
    affects: 'geometry',
    describe: 'Eaves Overhang (m).',
  },
  verge: {
    type: 'range',
    default: 0.25,
    min: 0,
    max: 1.6,
    step: 0.05,
    label: 'Gable Overhang (m)',
    affects: 'geometry',
    describe: 'Gable Overhang (m).',
  },
  skylights: {
    type: 'range',
    default: 0,
    min: 0,
    max: 6,
    step: 1,
    label: 'Skylights',
    affects: 'geometry',
    describe: 'Real cuts through the front slope.',
  },
  ends: { type: 'choice', default: 'verge', options: ['verge', 'valley', 'hip'], label: 'Shed Ends', affects: 'geometry', describe: 'Shed form only. Square ends, or ends cut to meet the next roof at a corner: valley round a court, hip round a house. The width is that of the high side.' },
  gableInfill: {
    type: 'toggle',
    default: true,
    label: 'Gable Infill',
    affects: 'geometry',
    describe: 'Closes the gable triangles with cladding.',
  },
  gableCladding: {
    type: 'choice',
    default: 'clapboard',
    options: CLADDINGS,
    label: 'Gable Cladding',
    affects: 'geometry',
    describe: 'Gable Cladding.',
  },
  gutters: { type: 'toggle', default: true, label: 'Gutters', affects: 'geometry', describe: 'Gutters.' },
  rafters: { type: 'toggle', default: true, label: 'Exposed Rafters', affects: 'geometry', describe: 'Exposed Rafters.' },
  unitScale: { type: 'range', default: 1, min: 0.6, max: 2.5, step: 0.1, label: 'Unit Size', affects: 'geometry', describe: 'Unit Size.' },
  seed: { type: 'range', default: 1, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
  roof: {
    type: 'color',
    default: BASE.roof,
    label: 'Roof',
    affects: 'colors',
    describe: 'Roof colour. Leave unset to follow the colorway.',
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
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
  glass: {
    type: 'color',
    default: BASE.glass,
    label: 'Glass',
    affects: 'colors',
    describe: 'Glass colour. Leave unset to follow the colorway.',
  },
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
  },
  leaf: {
    type: 'color',
    default: BASE.leaf,
    label: 'Foliage',
    affects: 'colors',
    describe: 'Foliage colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  reveal: {
    type: 'color',
    default: BASE.reveal,
    label: 'Reveal',
    affects: 'colors',
    describe: 'Reveal colour. Leave unset to follow the colorway.',
  },
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
  },
};
export const rig = { skylight: { axis: 'x', range: [0, -28], mode: 'rotate', describe: 'Skylights hinge open at the top' } };
export const detach = ['skylight', 'covering', 'deck', 'rafters', 'gables', 'trim', 'gutters', 'glass'];
export const night = { loft: { color: '#ffd9a0', intensity: 0.6, distance: 6, describe: 'Loft light through the skylights.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    D = p.depth,
    w2 = W / 2,
    d2 = D / 2,
    oh = p.overhang,
    vg = p.verge,
    tan = Math.tan(THREE.MathUtils.degToRad(p.pitch)),
    form = p.form,
    Co = [],
    De = [],
    So = [],
    Ra = [],
    Ga = [],
    Tr = [],
    M = [],
    G = [],
    X = w2 + vg,
    thatch = p.covering === 'thatch',
    th = thatch ? 0.1 : 0.12;
  const tone = p.covering === 'planted' ? [C.leaf, C.leaf2, C.leaf3, C.trim] : [C.roof, C.roof2, C.roof3, C.trim],
    opt = { t: th, deckC: C.trim, soffitC: C.lining, u: p.unitScale, seed: p.seed };
  let sd = p.seed,
    sk = 0;
  const tv = th / Math.cos(Math.atan(tan)) + 0.01,
    lift = tv + 0.02; // deck underside just clears the wall plate at the outer wall face
  const slope = (pts, holes = []) => facet(Co, De, So, pts, p.covering, tone, { ...opt, seed: sd++, holes });
  const cap = (a, b, r = 0.09) => {
    if (p.covering === 'standingSeam' || p.covering === 'corrugated' || p.covering === 'membrane') return addBeam(Tr, a, b, 0.16, 0.05, C.roof2);
    // ridge tiles, each lapping the next; from afar they are one
    const far = NOW.detail === 'far', R = thatch ? 0.17 : far ? 0.13 : r, n = far ? 1 : Math.max(1, Math.round(dist(a, b) / (NOW.detail === 'low' ? 1.2 : 0.4))), q = (k) => a.map((v, j) => v + (b[j] - v) * k);
    for (let i = 0; i < n; i++) {
      const A = q(i / n), B = q((i + 1) / n + (far ? 0 : 0.02));
      Tr.push({ g: aligned(new THREE.CylinderGeometry(R, thatch ? R : R * 1.12, dist(A, B), round(8)), A, B), c: i & 1 ? C.roof2 : C.roof });
    }
  };
  const rafterRow = (x0, x1, y0, z0, y1, z1, every = 0.6) => {
    if (!p.rafters) return;
    const n = Math.max(1, Math.round((x1 - x0) / every)),
      a = Math.atan2(y1 - y0, Math.abs(z0 - z1)),
      oy = -(th + 0.075) / Math.cos(a);
    for (let i = 0; i <= n; i++) {
      const x = x0 + 0.03 + ((x1 - x0 - 0.06) * i) / n;
      addBeam(Ra, [x, y0 + oy, z0], [x, y1 + oy, z1], 0.05, 0.13, C.beam);
    }
  };
  const gutter = (y, z, s, x0 = -X, x1 = X) => {
    if (!p.gutters) return;
    const k = M.length,
      pr = [[0, 0]];
    for (let i = 0; i <= 8; i++) {
      const t = Math.PI + (Math.PI * i) / 8;
      pr.push([0.07 + 0.07 * Math.cos(t), 0.07 * Math.sin(t)]);
    }
    for (let i = 8; i >= 0; i--) {
      const t = Math.PI + (Math.PI * i) / 8;
      pr.push([0.07 + 0.058 * Math.cos(t), 0.058 * Math.sin(t)]);
    }
    sweepX(M, pr.slice(1), x0, x1, C.metal);
    moved(M, place(0, y, z, s > 0 ? 0 : Math.PI), k);
  };
  const fascia = (y, z, x0 = -X, x1 = X) =>
    span(
      Tr,
      x0,
      x1,
      y - th / Math.cos(Math.atan(tan)) - 0.04,
      y - 0.01,
      Math.min(z, z + Math.sign(z) * -0.03),
      Math.max(z, z + Math.sign(z) * -0.03),
      C.trim,
    );
  // Gable infill under a [z, y] profile. Cut to shape, clad outside, lined inside.
  const infill = prof => {
    if (!p.gableInfill) return;
    for (const s of [-1, 1]) {
      const poly = tidy((s > 0 ? prof : prof).map(([z, y]) => [-s * z, y])),
        q = areaOf(poly) < 0 ? poly.slice().reverse() : poly,
        k = Ga.length,
        z0 = w2 - 0.2;
      core(Ga, [q], [], z0, w2 - 0.035, MASONRY.has(p.gableCladding) ? C.mortar : C.reveal);
      skin(Ga, p.gableCladding, 1, w2 - 0.035, [q], [], [C.clad, C.clad2, C.clad3, C.trim], 1, 1);
      skin(Ga, 'plaster', -1, z0, [q], [], [C.lining, C.lining2, C.lining3, C.trim], 1, 1);
      moved(Ga, new THREE.Matrix4().makeRotationY((s * Math.PI) / 2), k);
    }
  };
  const verges = (z0, y0, z1, y1) => {
    for (const s of [-1, 1]) addBeam(Tr, [s * (X + 0.015), y0 - 0.09, z0], [s * (X + 0.015), y1 - 0.09, z1], 0.2, 0.035, C.trim);
  };
  // Skylight holes are in slope coordinates: u along the eave from the left end, v up the slope.
  const lights = (pts, vMax) => {
    const n = p.skylights;
    if (!n) return [];
    const { m, poly } = facetFrame(pts),
      L = boundsOf(poly)[1],
      w = Math.min(0.8, (L / n) * 0.6),
      h = Math.min(1.1, vMax * 0.45),
      v0 = vMax * 0.38,
      hs = [];
    for (let i = 0; i < n; i++) {
      const u = (L * (i + 0.5)) / n,
        q = rectPoly(u - w / 2, u + w / 2, v0, v0 + h);
      hs.push(q);
      const k = Tr.length;
      ring(Tr, insetPoly(q, -0.05), insetPoly(q, 0.02), -th - 0.02, 0.09, C.frame);
      moved(Tr, m, k);
      const hold = new THREE.Group();
      hold.applyMatrix4(m);
      const piv = pivot('skylight', [u, v0 + h, 0.1], rig.skylight, sk++),
        f = [],
        g = [];
      glaze(f, g, rectPoly(-w / 2 - 0.05, w / 2 + 0.05, -h - 0.05, 0.05), { fw: 0.07, depth: 0.05, c: C.frame, glass: C.glass });
      assemble(
        piv,
        [
          ['sash', f, MAT],
          ['sash_glass', g, GLASS],
        ],
        p.mergeForProduction,
      );
      hold.add(piv);
      root.add(hold);
    }
    return hs;
  };
  const at = z => lift + (d2 - Math.abs(z)) * tan; // roof surface height for simple symmetric forms

  if (form === 'gable' || form === 'aFrame') {
    const e = d2 + oh,
      ye = at(e),
      yr = at(0),
      F = [
        [-X, ye, e],
        [X, ye, e],
        [X, yr, 0],
        [-X, yr, 0],
      ];
    slope(F, lights(F, Math.hypot(e, yr - ye)));
    slope([
      [X, ye, -e],
      [-X, ye, -e],
      [-X, yr, 0],
      [X, yr, 0],
    ]);
    cap([-X, yr + 0.02, 0], [X, yr + 0.02, 0]);
    for (const s of [1, -1]) {
      rafterRow(-X, X, ye, s * e, yr, 0);
      fascia(ye, s * e);
      gutter(ye - 0.06, s * e, s);
      verges(s * e, ye, 0, yr);
    }
    infill([
      [-d2, -0.0],
      [d2, 0],
      [d2, at(d2) - tv],
      [0, yr - tv],
      [-d2, at(d2) - tv],
    ]);
  }
  if (form === 'hip' || form === 'pyramid') {
    const e = d2 + oh,
      xe = w2 + oh,
      ye = at(e),
      run = Math.min(e, xe),
      yr = ye + run * tan,
      rx = Math.max(0, xe - run),
      rz = Math.max(0, e - run);
    const A = [-rx, yr, rz],
      B = [rx, yr, rz],
      Cc = [rx, yr, -rz],
      Dd = [-rx, yr, -rz],
      fr = rx > 0.01 ? [[-xe, ye, e], [xe, ye, e], B, A] : [[-xe, ye, e], [xe, ye, e], B],
      bk = rx > 0.01 ? [[xe, ye, -e], [-xe, ye, -e], Dd, Cc] : [[xe, ye, -e], [-xe, ye, -e], Dd];
    slope(fr, rx > 0.6 ? lights(fr, Math.hypot(run, yr - ye) * 0.9) : []);
    slope(bk);
    slope(rz > 0.01 ? [[xe, ye, e], [xe, ye, -e], Cc, B] : [[xe, ye, e], [xe, ye, -e], Cc]);
    slope(rz > 0.01 ? [[-xe, ye, -e], [-xe, ye, e], A, Dd] : [[-xe, ye, -e], [-xe, ye, e], A]);
    if (rx > 0.01) cap(A, B);
    if (rz > 0.01) {
      cap(A, Dd);
    }
    for (const [c, q] of [
      [[-xe, ye, e], A],
      [[xe, ye, e], B],
      [[xe, ye, -e], Cc],
      [[-xe, ye, -e], Dd],
    ])
      cap(c, q, 0.07);
    for (const s of [1, -1]) {
      fascia(ye, s * e, -xe, xe);
      gutter(ye - 0.06, s * e, s, -xe, xe);
      const h = Math.max(rx, 0.1);
      rafterRow(-h, h, ye, s * e, yr, s * rz);
      span(
        Tr,
        Math.min(s * xe, s * (xe - 0.03)),
        Math.max(s * xe, s * (xe - 0.03)),
        ye - th / Math.cos(Math.atan(tan)) - 0.04,
        ye - 0.01,
        -e,
        e,
        C.trim,
      );
      if (p.gutters) {
        const k = M.length;
        const L = M.length;
        gutter(0, 0, 1, -e, e);
        moved(
          M,
          place(0, ye - 0.06, 0)
            .multiply(new THREE.Matrix4().makeRotationY((s * Math.PI) / 2))
            .multiply(place(0, 0, xe)),
          L,
        );
        void k;
      }
    }
    if (form === 'pyramid' || rx < 0.05) {
      addLathe(
        M,
        [
          [0.09, 0],
          [0.05, 0.08],
          [0.08, 0.16],
          [0.03, 0.26],
          [0.045, 0.32],
          [0.004, 0.55],
        ],
        12,
        0,
        yr,
        0,
        C.metal,
      );
    }
  }
  if (form === 'halfHip') {
    const e = d2 + oh,
      ye = at(e),
      yr = at(0),
      cut0 = 0.62,
      zc = e * (1 - cut0),
      yc = ye + (yr - ye) * cut0,
      rx = X - zc * 0.75;
    const F = [
      [-X, ye, e],
      [X, ye, e],
      [X, yc, zc],
      [rx, yr, 0],
      [-rx, yr, 0],
      [-X, yc, zc],
    ];
    slope(F, lights(F, Math.hypot(e, yr - ye) * 0.9));
    slope([
      [X, ye, -e],
      [-X, ye, -e],
      [-X, yc, -zc],
      [-rx, yr, 0],
      [rx, yr, 0],
      [X, yc, -zc],
    ]);
    slope([
      [X, yc, zc],
      [X, yc, -zc],
      [rx, yr, 0],
    ]);
    slope([
      [-X, yc, -zc],
      [-X, yc, zc],
      [-rx, yr, 0],
    ]);
    cap([-rx, yr + 0.02, 0], [rx, yr + 0.02, 0]);
    for (const s of [1, -1]) {
      for (const x of [1, -1]) cap([x * X, yc, s * zc], [x * rx, yr, 0], 0.07);
      rafterRow(-X, X, ye, s * e, yc, s * zc);
      if (!thatch) {
        fascia(ye, s * e);
        gutter(ye - 0.06, s * e, s);
      }
      verges(s * e, ye, s * zc, yc);
    }
    const g0 = at(d2) - tv;
    infill([
      [-d2, 0],
      [d2, 0],
      [d2, g0],
      [zc, yc - tv],
      [-zc, yc - tv],
      [-d2, g0],
    ]);
  }
  if (form === 'shed') {
    const f = d2 + oh, way = { verge: 0, valley: -1, hip: 1 }[p.ends], xf = way ? w2 + way * (D + oh) : X, xb = way ? w2 - way * oh : X,
      yf = lift - oh * tan,
      yb = lift + (D + oh) * tan,
      F = [
        [-xf, yf, f],
        [xf, yf, f],
        [xb, yb, -f],
        [-xb, yb, -f],
      ];
    slope(F, lights(F, Math.hypot(D + 2 * oh, yb - yf)));
    rafterRow(-Math.min(xf, xb), Math.min(xf, xb), yf, f, yb, -f);
    fascia(yf, f, -xf, xf);
    span(Tr, -xb, xb, yb - th - 0.08, yb, -f - 0.03, -f, C.trim);
    gutter(yf - 0.06, f, 1, -xf, xf);
    if (!way) verges(f, yf, -f, yb);
    else for (const s of [-1, 1]) if (way > 0) cap([s * xf, yf, f], [s * xb, yb, -f], 0.07); else addBeam(M, [s * xf, yf + 0.045, f], [s * xb, yb + 0.045, -f], 0.26, 0.012, C.metal);
    infill([
      [-d2, 0],
      [d2, 0],
      [d2, lift - tv],
      [-d2, lift + D * tan - tv],
    ]);
    if (p.gableInfill) {
      const h = lift + D * tan - tv;
      span(Ga, -w2, w2, 0, h, -d2 + 0.02, -d2 + 0.18, C.lining);
      const k = Ga.length;
      skin(Ga, p.gableCladding, 1, d2 - 0.035, [rectPoly(-w2, w2, 0, h)], [], [C.clad, C.clad2, C.clad3, C.trim], 1, 1);
      moved(Ga, new THREE.Matrix4().makeRotationY(Math.PI), k);
    }
  }
  if (form === 'saltbox') {
    const zr = d2 * 0.4,
      yr = lift + (d2 - zr) * tan * 1.05,
      t2 = (yr - lift - 0) / (d2 + zr),
      f = d2 + oh,
      b = d2 + oh,
      yf = lift - oh * tan * 1.05,
      yb = lift - oh * t2;
    const F = [
      [-X, yf, f],
      [X, yf, f],
      [X, yr, zr],
      [-X, yr, zr],
    ];
    slope(F, lights(F, Math.hypot(f - zr, yr - yf)));
    slope([
      [X, yb, -b],
      [-X, yb, -b],
      [-X, yr, zr],
      [X, yr, zr],
    ]);
    cap([-X, yr + 0.02, zr], [X, yr + 0.02, zr]);
    rafterRow(-X, X, yf, f, yr, zr);
    rafterRow(-X, X, yb, -b, yr, zr);
    fascia(yf, f);
    fascia(yb, -b);
    gutter(yf - 0.06, f, 1);
    gutter(yb - 0.06, -b, -1);
    verges(f, yf, zr, yr);
    verges(-b, yb, zr, yr);
    infill([
      [-d2, 0],
      [d2, 0],
      [d2, 0.005],
      [zr, yr - tv * 1.05],
      [-d2, 0.005],
    ]);
  }
  if (form === 'gambrel' || form === 'mansard') {
    const man = form === 'mansard',
      low = THREE.MathUtils.degToRad(man ? 72 : 62),
      hi = THREE.MathUtils.degToRad(man ? 12 : Math.min(p.pitch, 32)),
      kz = man ? Math.min(0.75, d2 * 0.35) : d2 * 0.34,
      e = d2 + (man ? 0.18 : 0.12),
      yl = lift - (e - d2) * Math.tan(low),
      yk = lift + kz * Math.tan(low),
      zk = d2 - kz;
    if (!man) {
      const yr = yk + zk * Math.tan(hi),
        F = [
          [-X, yl, e],
          [X, yl, e],
          [X, yk, zk],
          [-X, yk, zk],
        ];
      slope(F, lights(F, Math.hypot(e - zk, yk - yl)));
      slope([
        [X, yl, -e],
        [-X, yl, -e],
        [-X, yk, -zk],
        [X, yk, -zk],
      ]);
      slope([
        [-X, yk, zk],
        [X, yk, zk],
        [X, yr, 0],
        [-X, yr, 0],
      ]);
      slope([
        [X, yk, -zk],
        [-X, yk, -zk],
        [-X, yr, 0],
        [X, yr, 0],
      ]);
      cap([-X, yr + 0.02, 0], [X, yr + 0.02, 0]);
      for (const s of [1, -1]) {
        rafterRow(-X, X, yl, s * e, yk, s * zk);
        rafterRow(-X, X, yk, s * zk, yr, 0);
        verges(s * e, yl, s * zk, yk);
        verges(s * zk, yk, 0, yr);
        gutter(yl - 0.06, s * e, s);
        span(Tr, -X, X, yk - 0.03, yk + 0.05, Math.min(s * zk, s * (zk + 0.08)), Math.max(s * zk, s * (zk + 0.08)), C.trim);
      }
      infill([
        [-d2, 0],
        [d2, 0],
        [d2, lift - 0.02],
        [zk - 0.05, yk - th * 1.2],
        [0, yr - th * 1.3],
        [-zk + 0.05, yk - th * 1.2],
        [-d2, lift - 0.02],
      ]);
    } else {
      const xe = w2 + (e - d2),
        xk = w2 - kz,
        yt = yk + Math.min(zk, xk) * Math.tan(hi),
        m = Math.min(zk, xk),
        rx = xk - m,
        rz = zk - m;
      const ring4 = (x, y, z) => [
          [-x, y, z],
          [x, y, z],
          [x, y, -z],
          [-x, y, -z],
        ],
        a = ring4(xe, yl, e),
        b = ring4(xk, yk, zk),
        c = ring4(Math.max(rx, 0), yt, Math.max(rz, 0));
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        slope([a[i], a[j], b[j], b[i]], i === 0 ? lights([a[i], a[j], b[j], b[i]], Math.hypot(e - zk, yk - yl)) : []);
        cap(a[i], b[i], 0.07);
        const up = dist(c[i], c[j]) > 0.02 ? [b[i], b[j], c[j], c[i]] : [b[i], b[j], c[j]];
        const cv = p.covering;
        facet(Co, De, So, up, cv === 'fishScale' ? 'standingSeam' : cv, tone, { ...opt, seed: sd++ });
        addBeam(Tr, b[i], b[j], 0.12, 0.12, C.trim);
        addBeam(Tr, [a[i][0], a[i][1] - 0.02, a[i][2]], [a[j][0], a[j][1] - 0.02, a[j][2]], 0.12, 0.16, C.trim);
      }
      if (rx > 0.02) cap(c[0], c[1]);
    }
  }
  if (form === 'butterfly') {
    const e = d2 + oh,
      yv = lift + 0.1,
      ye = yv + e * tan;
    slope([
      [X, yv, 0],
      [-X, yv, 0],
      [-X, ye, e],
      [X, ye, e],
    ]);
    slope([
      [-X, yv, 0],
      [X, yv, 0],
      [X, ye, -e],
      [-X, ye, -e],
    ]);
    span(M, -X - 0.05, X + 0.05, yv + 0.01, yv + 0.05, -0.14, 0.14, C.metal);
    for (const s of [1, -1]) {
      rafterRow(-X, X, ye, s * e, yv, 0);
      span(Tr, -X, X, ye - th - 0.06, ye, Math.min(s * e, s * (e + 0.03)), Math.max(s * e, s * (e + 0.03)), C.trim);
      verges(s * e, ye, 0, yv);
      if (p.gableInfill) {
        const h = yv + d2 * tan - tv - 0.02,
          k = Ga.length;
        core(Ga, [rectPoly(-w2, w2, 0, h)], [], d2 - 0.2, d2 - 0.035, C.reveal);
        skin(Ga, p.gableCladding, 1, d2 - 0.035, [rectPoly(-w2, w2, 0, h)], [], [C.clad, C.clad2, C.clad3, C.trim], 1, 1);
        moved(Ga, new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI), k);
      }
    }
    for (const half of [1, -1])
      infill(
        [
          [0, 0],
          [half * d2, 0],
          [half * d2, yv + d2 * tan - tv - 0.02],
          [0, yv - tv - 0.02],
        ].slice(),
      );
  }
  if (form === 'flat') {
    const pts = [
        [-w2, 0.24, d2],
        [w2, 0.24, d2],
        [w2, 0.24, -d2],
        [-w2, 0.24, -d2],
      ],
      n = p.skylights,
      { m } = facetFrame(pts),
      hs = [];
    for (let i = 0; i < n; i++) {
      const u = (W * (i + 0.5)) / n,
        s = Math.min(1.1, (W / n) * 0.6),
        q = rectPoly(u - s / 2, u + s / 2, D * 0.5 - s / 2, D * 0.5 + s / 2);
      hs.push(q);
      const k = Tr.length;
      ring(Tr, insetPoly(q, -0.06), insetPoly(q, 0.01), -0.24, 0.2, C.frame);
      moved(Tr, m, k);
      const hold = new THREE.Group();
      hold.applyMatrix4(m);
      const piv = pivot('skylight', [u, D * 0.5 + s / 2, 0.22], rig.skylight, sk++),
        f = [],
        g = [];
      ring(
        f,
        rectPoly(-s / 2 - 0.07, s / 2 + 0.07, -s - 0.07, 0.07),
        rectPoly(-s / 2 + 0.02, s / 2 - 0.02, -s + 0.02, -0.02),
        -0.02,
        0.03,
        C.frame,
      );
      const dome = new THREE.SphereGeometry(s * 0.72, 16, 6, 0, Math.PI * 2, 0, 0.78).scale(1, 0.7, 1).rotateX(Math.PI / 2);
      dome.translate(0, -s / 2, -s * 0.72 * 0.7 * Math.cos(0.78) + 0.02);
      g.push({ g: dome, c: C.glass });
      assemble(
        piv,
        [
          ['sash', f, MAT],
          ['sash_glass', g, GLASS],
        ],
        p.mergeForProduction,
      );
      hold.add(piv);
      root.add(hold);
    }
    facet(Co, De, So, pts, p.covering, tone, { ...opt, t: 0.22, holes: hs.map(h => insetPoly(h, -0.05)) });
    // the parapet stands a finger's width proud of the deck, whose edges would otherwise lie in its face
    const q = rectPoly(-w2 - 0.012, w2 + 0.012, -d2 - 0.012, d2 + 0.012),
      k = Tr.length,
      k2 = Ga.length;
    ring(Ga, q, insetPoly(q, 0.212), 0, 0.62, C.clad);
    ring(Tr, insetPoly(q, -0.05), insetPoly(q, 0.25), 0.62, 0.68, C.trim);
    const lay = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    moved(Tr, lay, k);
    moved(Ga, lay, k2);
    if (p.covering === 'planted') {
      const r = rng(p.seed);
      for (let i = 0; i < W * D * 4; i++) {
        const x = -w2 + 0.35 + r() * (W - 0.7),
          z = -d2 + 0.35 + r() * (D - 0.7);
        if (hs.some(h => x + w2 > h[0][0] - 0.1 && x + w2 < h[1][0] + 0.1 && d2 - z > h[0][1] - 0.1 && d2 - z < h[2][1] + 0.1)) continue;
        addPlant(Co, i % 5 === 0 ? 'flower' : i % 3 ? 'grass' : 'rosette', x, 0.3, z, i % 3 ? 0.16 + r() * 0.14 : 0.1 + r() * 0.08, r, [C.leaf, C.leaf2, C.leaf3], [0xe8d25a, 0xc87a9a, 0xf0ece0][i % 3]);
      }
    } else {
      const u = [w2 - 0.9, -d2 + 0.9];
      span(M, u[0] - 0.4, u[0] + 0.4, 0.3, 0.85, u[1] - 0.35, u[1] + 0.35, C.metal);
      addCylinder(M, 0.26, 0.26, 0.05, 20, u[0], 0.875, u[1], C.reveal);
    }
    if (p.gutters) for (const s of [-1, 1]) span(M, s * (w2 - 0.6) - 0.1, s * (w2 - 0.6) + 0.1, 0.24, 0.34, d2 - 0.01, d2 + 0.14, C.metal);
  }
  if (form === 'barrel') {
    const N = 14,
      e = d2 + 0.12,
      rise = Math.max(0.6, D * 0.3),
      pt = i => {
        const a = (Math.PI * i) / N;
        return [e * Math.cos(a), lift + rise * Math.sin(a) - 0.05];
      };
    for (let i = 0; i < N; i++) {
      const a = pt(i),
        b = pt(i + 1);
      const pts = [
        [-X, a[1], a[0]],
        [X, a[1], a[0]],
        [X, b[1], b[0]],
        [-X, b[1], b[0]],
      ];
      facet(Co, De, So, pts, p.covering, tone, { ...opt, t: 0.08, seed: 1 });
    }
    if (p.rafters)
      for (let j = 0; j <= Math.round(W / 1.5); j++) {
        const x = THREE.MathUtils.clamp(-w2 + (W * j) / Math.round(W / 1.5), -w2 + 0.06, w2 - 0.06);
        for (let i = 0; i < N; i++) {
          const a = pt(i),
            b = pt(i + 1),
            k = 0.93;
          addBeam(Ra, [x, lift + (a[1] - lift) * k - 0.03, a[0] * k], [x, lift + (b[1] - lift) * k - 0.03, b[0] * k], 0.08, 0.14, C.beam);
        }
      }
    for (const s of [1, -1]) gutter(lift - 0.05, s * e, s);
    infill([
      [-d2 + 0.02, 0],
      [d2 - 0.02, 0],
      ...Array.from({ length: N + 1 }, (_, i) => {
        const [z, y] = pt(i);
        return [z * 0.93, Math.max(0.001, lift + (y - lift) * 0.93 - 0.05)];
      }),
    ]);
    for (const s of [-1, 1])
      for (let i = 0; i < N; i++) {
        const a = pt(i),
          b = pt(i + 1);
        addBeam(Tr, [s * (X + 0.012), a[1] - 0.04, a[0]], [s * (X + 0.012), b[1] - 0.04, b[0]], 0.14, 0.03, C.trim);
      }
  }
  if (form === 'sawtooth') {
    const n = Math.max(1, Math.round(W / 3)),
      bw = W / n,
      h = 1.5,
      e = d2 + 0.15;
    for (let i = 0; i < n; i++) {
      const x0 = -w2 + bw * i,
        x1 = x0 + bw,
        pts = [
          [x1, lift, -e],
          [x1, lift, e],
          [x0, lift + h, e],
          [x0, lift + h, -e],
        ];
      slope([pts[1], pts[0], pts[3], pts[2]]);
      const k = Tr.length,
        g = G.length,
        q = rectPoly(-d2, d2, 0.05, h + lift - 0.14),
        m = Math.round(D / 1.1),
        inn = insetPoly(q, 0.06),
        [a, b, c, d] = boundsOf(inn);
      ring(Tr, q, inn, -0.06, 0.04, C.frame);
      for (let j = 0; j < m; j++)
        glaze(Tr, G, rectPoly(a + ((b - a) * j) / m, a + ((b - a) * (j + 1)) / m, c, d), {
          fw: 0.025,
          z: -0.01,
          depth: 0.05,
          bars: 'singleDivider',
          c: C.frame,
          glass: C.glass,
        });
      const mt = place(x0, 0, 0, -Math.PI / 2);
      moved(Tr, mt, k);
      moved(G, mt, g);
      if (p.rafters)
        for (let j = 0; j <= Math.round(D / 1.4); j++) {
          const z = THREE.MathUtils.clamp(-d2 + (D * j) / Math.round(D / 1.4), -d2 + 0.06, d2 - 0.06);
          addBeam(Ra, [x1, lift - th - 0.08, z], [x0 + 0.05, lift + h - th - 0.12, z], 0.07, 0.12, C.beam);
        }
      if (p.gableInfill)
        for (const s of [1, -1]) {
          const poly = [
              [x0, 0],
              [x1, 0],
              [x0, h + lift - th - 0.05],
            ],
            f = s > 0 ? poly : poly.map(([x, y]) => [-x, y]).reverse(),
            kk = Ga.length;
          core(Ga, [f], [], d2 - 0.18, d2 - 0.035, C.reveal);
          skin(Ga, 'corrugated', 1, d2 - 0.035, [f], [], [C.clad, C.clad2, C.clad3, C.trim], 1.3, 1);
          moved(Ga, new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI), kk);
        }
    }
  }
  if (p.rafters && ['gable', 'saltbox', 'halfHip'].includes(form) && D > 3) {
    const y = Math.min(1.6, at(0) * 0.55),
      z = Math.max(0.2, d2 - (y - lift) / tan) * 0.92;
    if (form !== 'saltbox')
      for (let i = 0; i <= Math.round(W / 1.2); i++) {
        const x = -w2 + 0.3 + ((W - 0.6) * i) / Math.round(W / 1.2);
        span(Ra, x - 0.025, x + 0.025, y - 0.1, y, -z, z, C.beam);
      }
  }
  assemble(
    root,
    [
      ['covering', Co, MAT],
      ['deck', De.concat(So), MAT],
      ['rafters', Ra, MAT],
      ['gables', Ga, MAT],
      ['trim', Tr, MAT],
      ['gutters', M, METAL],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: new THREE.Box3().setFromObject(root).max.y, t: D };
  return root;
}
