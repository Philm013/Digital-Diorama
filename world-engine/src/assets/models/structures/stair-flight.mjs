/*
 * Staircase: six stair layouts that solve their own risers. Set the floor-to-floor rise and steps stay between 150
 * and 190 mm. Starts at the origin and climbs toward -Z.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addCylinder, addExtrusion, addLathe, addTube, addWire, assemble, BASE, bindPart, COLORWAYS, GLASS,
  MAT, METAL, moved, NOW, SMOOTH, spaced, span, stout, sweepX, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'stair-flight',
  name: 'Staircase',
  category: 'Circulation',
  summary:
    'Six stair layouts that solve their own risers. Set the floor-to-floor rise and steps stay between 150 and 190 mm. Starts at the origin and climbs toward -Z.',
};
export const VARIANTS = {
  'closed-straight': { label: 'Straight, closed', params: {} },
  'floating-treads': { label: 'Floating treads', params: { construction: 'floating', railing: 'glass', colorway: 'monochrome' } },
  'l-landing': { label: 'L with landing', params: { layout: 'lShape', railing: 'spindles', colorway: 'heritage-brick' } },
  'u-return': { label: 'U return', params: { layout: 'uShape', colorway: 'limestone' } },
  spiral: { label: 'Spiral', params: { layout: 'spiral', construction: 'steel', width: 0.8, colorway: 'industrial-loft' } },
  'helical-stone': {
    label: 'Curved stone',
    params: { layout: 'curved', construction: 'stone', railing: 'iron', width: 1.2, colorway: 'limestone' },
  },
  'steel-industrial': { label: 'Steel industrial', params: { construction: 'steel', railing: 'cable', colorway: 'industrial-loft' } },
  monumental: { label: 'Monumental steps', params: { construction: 'stone', width: 4, rise: 1.4, railing: 'none', colorway: 'limestone' } },
  'ships-ladder': {
    label: "Ship's ladder",
    params: { layout: 'ladder', construction: 'open', width: 0.65, railing: 'rail', colorway: 'nordic-timber' },
  },
  'storage-stair': { label: 'Drawers under stairs', params: { construction: 'storage', railing: 'glass', colorway: 'coastal' } },
  'fire-escape': {
    label: 'Two-storey escape',
    params: { layout: 'uShape', construction: 'steel', railing: 'cable', rise: 3.4, colorway: 'monochrome' },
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
  layout: {
    type: 'choice',
    default: 'straight',
    options: ['straight', 'lShape', 'uShape', 'spiral', 'curved', 'ladder'],
    label: 'Layout',
    affects: 'geometry',
    describe: 'Layout.',
  },
  construction: {
    type: 'choice',
    default: 'closed',
    options: ['closed', 'open', 'floating', 'steel', 'stone', 'storage'],
    label: 'Construction',
    affects: 'geometry',
    describe: 'Construction.',
  },
  railing: {
    type: 'choice',
    default: 'spindles',
    options: ['none', 'rail', 'spindles', 'glass', 'cable', 'iron'],
    label: 'Railing',
    affects: 'geometry',
    describe: 'Railing.',
  },
  rise: {
    type: 'range',
    default: 2.8,
    min: 0.4,
    max: 6,
    step: 0.05,
    label: 'Floor to Floor (m)',
    affects: 'geometry',
    describe: 'Floor to Floor (m).',
  },
  width: { type: 'range', default: 1, min: 0.6, max: 5, step: 0.05, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  going: {
    type: 'range',
    default: 0.26,
    min: 0.2,
    max: 0.36,
    step: 0.01,
    label: 'Tread Depth (m)',
    affects: 'geometry',
    describe: 'Tread Depth (m).',
  },
  turn: {
    type: 'range',
    default: 270,
    min: 90,
    max: 540,
    step: 15,
    label: 'Turn (deg)',
    affects: 'geometry',
    describe: 'Total rotation of spiral and curved stairs.',
  },
  runner: { type: 'toggle', default: false, label: 'Carpet Runner', affects: 'geometry', describe: 'Carpet Runner.' },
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
  glass: {
    type: 'color',
    default: BASE.glass,
    label: 'Glass',
    affects: 'colors',
    describe: 'Glass colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  floor: {
    type: 'color',
    default: BASE.floor,
    label: 'Floor',
    affects: 'colors',
    describe: 'Floor colour. Leave unset to follow the colorway.',
  },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
  frame: {
    type: 'color',
    default: BASE.frame,
    label: 'Frame',
    affects: 'colors',
    describe: 'Frame colour. Leave unset to follow the colorway.',
  },
};
export const rig = { drawer: { axis: 'x', range: [0, 0.45], mode: 'slide', describe: 'Under-stair drawers pull out' } };
export const detach = ['drawer', 'treads', 'structure', 'railing', 'glass'];
export const night = { strips: { color: '#ffd9a0', intensity: 0.4, distance: 2, describe: 'Tread nosing light.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const H = p.rise,
    W = p.width,
    w2 = W / 2,
    lad = p.layout === 'ladder',
    n = Math.max(2, Math.round(H / (lad ? 0.235 : 0.175))),
    r = H / n,
    g = lad ? 0.13 : p.going,
    k = p.construction,
    T = [],
    S = [],
    Ra = [],
    M = [],
    G = [],
    Sm = [],
    treadC = k === 'stone' ? C.stone : k === 'steel' ? C.metal : C.floor,
    tt = k === 'steel' ? 0.035 : k === 'floating' ? 0.07 : 0.04,
    bodyC = k === 'stone' ? C.stone2 : C.lining,
    mt = k === 'steel' ? M : T;
  let dr = 0;
  // A straight run of steps in its own frame: starts at z = 0, climbs toward -z.
  const run = (count, y0, m, sides = [1, 1], last = true) => {
    const k0 = [T, S, Ra, M, G, Sm].map(l => l.length);
    for (let i = 0; i < count; i++) {
      const y = y0 + r * (i + 1),
        z = -g * i,
        top = i === count - 1 && last;
      if (top) {
        if (k === 'closed' || k === 'storage' || k === 'stone') span(S, -w2, w2, y - r, y - 0.002, z - 0.03, z, bodyC);
        continue;
      }
      span(mt, -w2 - (k === 'floating' ? 0 : 0.02), w2 + (k === 'floating' ? 0 : 0.02), y - tt, y, z - g, z + 0.025, treadC);
      if (['closed', 'storage'].includes(k)) span(S, -w2 + 0.01, w2 - 0.01, y - r, y - tt, z - 0.02, z, C.lining3);
      if (k === 'stone') span(S, -w2, w2, Math.max(0, y - r - (y0 > 0.1 || i > 3 ? 0.35 : 9)), y - tt, z - g, z, bodyC);
      if (k === 'steel') {
        for (let q = 0; q < 4; q++)
          span(M, -w2 + 0.03, w2 - 0.03, y, y + 0.004, z - g + 0.03 + (q * g) / 4.4, z - g + 0.04 + (q * g) / 4.4, C.frame);
      }
      if (p.runner && k !== 'steel') {
        span(T, -w2 * 0.62, w2 * 0.62, y, y + 0.008, z - g, z + 0.028, C.frame);
        span(T, -w2 * 0.62, w2 * 0.62, y - r, y, z, z + 0.008, C.frame);
      }
    }
    const L = g * (count - (last ? 1 : 0)),
      a = [y0 + r * 0.55, 0.0],
      b = [y0 + r * (count - (last ? 0.45 : -0.55)) - (last ? 0 : r), -L];
    if (['open', 'steel', 'closed', 'storage'].includes(k))
      for (const s of [-1, 1]) {
        const x = s * (w2 + (k === 'steel' ? 0.01 : 0.0));
        if (k === 'closed' || k === 'storage') {
          if (k === 'storage' && s > 0) continue;
          const pr = [
            [0, y0],
            ...Array.from({ length: count - (last ? 1 : 0) }, (_, i) => [
              [-g * i, y0 + r * (i + 1) - tt],
              [-g * (i + 1), y0 + r * (i + 1) - tt],
            ]).flat(),
            [-L, y0 > 0.1 ? Math.max(0, y0 - 0) : 0],
          ];
          if (y0 > 0.1) {
            pr[0] = [0, y0 - 0.25];
            pr[pr.length - 1] = [-L, y0 + r * (count - 1) - 0.3];
          }
          sweepX(S, pr, x - 0.02, x + 0.02, bodyC);
          if (y0 <= 0.1 && last) continue;
        } else
          addBeam(
            k === 'steel' ? M : S,
            [x, a[0] - 0.12, a[1] + 0.02],
            [x, b[0] - 0.12, b[1]],
            k === 'steel' ? 0.012 : 0.045,
            k === 'steel' ? 0.24 : 0.26,
            k === 'steel' ? C.metal : C.beam,
          );
      }
    if (k === 'floating') addBeam(M, [0, a[0] - 0.2, 0], [0, b[0] - 0.2, b[1]], 0.12, 0.16, C.metal);
    if (k === 'storage') {
      const bays = Math.max(2, Math.floor(L / 0.62));
      for (let i = 0; i < bays; i++) {
        const z1 = (-L * i) / bays,
          z0 = (-L * (i + 1)) / bays,
          st = Math.floor(-z1 / g + 0.001),
          h = y0 + r * (st + 1) - tt - 0.02;
        if (h < 0.18) {
          span(S, w2 - 0.02, w2, 0, h + 0.02, z0, z1, C.lining);
          continue;
        }
        const nd = Math.max(1, Math.round(h / 0.55));
        for (let q = 0; q < nd; q++) {
          const piv = pivot('drawer', [0, 0, 0], rig.drawer, dr++),
            f = [],
            d0 = 0.03 + ((h - 0.03) * q) / nd,
            d1 = 0.03 + ((h - 0.03) * (q + 1)) / nd;
          span(f, w2 - 0.02, w2 + 0.005, d0 + 0.005, d1 - 0.005, z0 + 0.006, z1 - 0.006, C.lining3);
          span(f, w2 - 0.5, w2 - 0.02, d0 + 0.02, Math.min(d1 - 0.04, d0 + 0.25), z0 + 0.03, z1 - 0.03, C.floor);
          span(f, w2 + 0.005, w2 + 0.02, d1 - 0.05, d1 - 0.035, (z0 + z1) / 2 - 0.08, (z0 + z1) / 2 + 0.08, C.metal);
          assemble(piv, [['drawer_front', f, MAT]], p.mergeForProduction);
          if (m) {
            const h2 = new THREE.Group();
            h2.applyMatrix4(m);
            h2.add(piv);
            root.add(h2);
          } else root.add(piv);
        }
      }
    }
    rail([0, y0 + r, -g * 0.5], [0, y0 + r * (count - (last ? 0 : 0)), -L - (last ? -g * 0.5 : -g * 0.5)], sides);
    if (m) [T, S, Ra, M, G, Sm].forEach((l, i) => moved(l, m, k0[i]));
  };
  // Railing between two points on the nosing line, for each side of the flight.
  function rail(a, b, sides) {
    if (p.railing === 'none') return;
    const h = 0.92,
      len = Math.hypot(b[1] - a[1], b[2] - a[2]),
      flat = Math.abs(b[2] - a[2]) + Math.abs(b[0] - a[0]);
    [
      [-1, sides[0]],
      [1, sides[1]],
    ].forEach(([s, on]) => {
      if (!on || flat < 0.05) return;
      const x = s * (w2 - 0.04),
        at = q => [x, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q],
        up = (q, d) => [q[0], q[1] + d, q[2]],
        A = at(0),
        B = at(1),
        tim = p.railing === 'spindles',
        col = tim ? C.trim : C.metal,
        list = tim ? Ra : M;
      if (tim || p.railing === 'rail') addBeam(tim ? Ra : M, up(A, h), up(B, h), 0.06, 0.05, tim ? C.floor : C.metal);
      else if (p.railing !== 'glass') addWire(M, up(A, h), up(B, h), C.metal, 0.022, 10);
      for (const [q, e] of [
        [A, 0],
        [B, 1],
      ]) {
        if (p.railing === 'glass') continue;
        if (tim) {
          span(Ra, q[0] - 0.045, q[0] + 0.045, q[1] - r, q[1] + h + 0.1, q[2] - 0.045, q[2] + 0.045, C.trim);
          addBlob(Sm, 0.055, 2, q[0], q[1] + h + 0.14, q[2], C.trim);
        } else addWire(M, up(q, -0.05), up(q, h), C.metal, 0.02, 10);
        void e;
      }
      if (tim || p.railing === 'iron') {
        const c = Math.max(2, Math.round(flat / (tim ? 0.12 : spaced(0.12))));
        for (let i = 1; i < c; i++) {
          const q = at(i / c);
          if (tim)
            addLathe(
              Sm,
              [
                [0.014, -0.02],
                [0.014, 0.1],
                [0.022, 0.13],
                [0.012, 0.18],
                [0.02, 0.4],
                [0.013, 0.66],
                [0.02, 0.7],
                [0.013, 0.74],
                [0.013, h],
              ],
              8,
              q[0],
              q[1],
              q[2],
              C.trim,
            );
          else {
            addWire(M, up(q, 0), up(q, h), C.metal, stout(0.008), 6);
            if (i % 2)
              addTube(
                M,
                Array.from({ length: 8 }, (_, e) => [
                  q[0],
                  q[1] + 0.5 + 0.13 * Math.sin((e * Math.PI) / 4),
                  q[2] + 0.04 * Math.cos((e * Math.PI) / 4),
                ]),
                0.006,
                C.metal,
                16,
                5,
                true,
              );
          }
        }
      }
      if (p.railing === 'cable') {
        for (let i = 1; i < 6; i++) addWire(M, up(A, (h * i) / 6), up(B, (h * i) / 6), C.metal, 0.005, 5);
        const c = Math.max(1, Math.round(len / 1.3));
        for (let i = 1; i < c; i++) addWire(M, up(at(i / c), -0.05), up(at(i / c), h), C.metal, stout(0.016), 8);
      }
      if (p.railing === 'glass') {
        const pts = [up(A, -0.06), up(B, -0.06), up(B, h), up(A, h)],
          v = [];
        for (const o of [0.006, -0.006]) {
          const q = pts.map(e => [e[0] + o, e[1], e[2]]);
          v.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
        G.push({ g: geo, c: C.glass });
        addBeam(M, up(A, h + 0.01), up(B, h + 0.01), 2 * stout(0.015), 2 * stout(0.0175), C.metal);
        for (const q of [0.15, 0.5, 0.85]) addCylinder(M, 0.022, 0.022, 0.05, 12, x, at(q)[1] + 0.02, at(q)[2], C.metal, 0, 0, Math.PI / 2);
      }
      void list;
      void col;
    });
  }
  const landing = (x0, x1, z0, z1, y) => {
    span(mt, x0, x1, y - tt, y, z0, z1, treadC);
    span(k === 'steel' ? M : S, x0 + 0.01, x1 - 0.01, y - 0.2, y - tt, z0 + 0.01, z1 - 0.01, k === 'steel' ? C.metal : bodyC);
    const posts = [
      [x0 + 0.06, z0 + 0.06],
      [x1 - 0.06, z0 + 0.06],
      [x0 + 0.06, z1 - 0.06],
      [x1 - 0.06, z1 - 0.06],
    ];
    if (k === 'closed' || k === 'stone' || k === 'storage') span(S, x0 + 0.02, x1 - 0.02, 0, y - 0.2, z0 + 0.02, z1 - 0.02, bodyC);
    else
      for (const [x, z] of posts)
        span(k === 'steel' ? M : S, x - 0.04, x + 0.04, 0, y - 0.2, z - 0.04, z + 0.04, k === 'steel' ? C.metal : C.beam);
  };
  if (p.layout === 'straight' || lad) run(n, 0, null, [1, k === 'storage' ? 1 : 1]);
  if (p.layout === 'lShape') {
    const a = Math.ceil(n / 2) - 1,
      b = n - a - 0,
      z = -g * a,
      y = r * (a + 1);
    run(a, 0, null, [1, 1], false);
    landing(-w2, w2, z - W, z, y);
    span(S, -w2, w2, y - r, y - tt, z - 0.02, z, C.lining3);
    run(b - 1, y, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(w2, 0, z - w2), [1, 1]);
  }
  if (p.layout === 'uShape') {
    const a = Math.ceil(n / 2) - 1,
      b = n - a - 1,
      z = -g * a,
      y = r * (a + 1),
      gap = 0.12;
    run(a, 0, null, [1, 1], false);
    landing(-w2, w2 + W + gap, z - W, z, y);
    span(S, -w2, w2, y - r, y - tt, z - 0.02, z, C.lining3);
    run(b, y, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(W + gap, 0, z), [1, 1]);
  }
  if (p.layout === 'spiral' || p.layout === 'curved') {
    const sp = p.layout === 'spiral',
      ri = sp ? 0.06 : 0.9,
      ro = ri + W,
      tot = THREE.MathUtils.degToRad(sp ? Math.max(p.turn, 270) : Math.min(p.turn, 180)),
      da = tot / (n - 1),
      P = (rad, a, y) => [rad * Math.cos(a), y, -rad * Math.sin(a)];
    for (let i = 0; i < n - 1; i++) {
      const a0 = da * i - (sp ? 0.04 : 0),
        a1 = da * (i + 1),
        y = r * (i + 1),
        N = 3,
        out = [];
      for (let q = 0; q <= N; q++) {
        const a = a0 + ((a1 - a0) * q) / N;
        out.push([ro * Math.cos(a), ro * Math.sin(a)]);
      }
      for (let q = N; q >= 0; q--) {
        const a = a0 + ((a1 - a0) * q) / N;
        out.push([ri * Math.cos(a), ri * Math.sin(a)]);
      }
      const lay = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
      addExtrusion(k === 'steel' ? M : T, out, y - tt, y, treadC, lay);
      if (k !== 'steel' && k !== 'open' && k !== 'floating')
        addExtrusion(S, out, Math.max(0, y - r - (k === 'stone' ? 0.28 : 0.2)), y - tt, bodyC, lay);
      if (sp) addCylinder(M, 0.075, 0.075, 0.09, 14, 0, y - 0.045, 0, C.metal);
    }
    if (sp) addCylinder(M, 0.055, 0.055, H + 1, 18, 0, (H + 1) / 2, 0, C.metal);
    const line = (rad, h) =>
      Array.from({ length: (n - 1) * 2 + 1 }, (_, i) => P(rad, (da * i) / 2, r + ((r * i) / 2) * ((n - 1) / (n - 1)) + h));
    if (p.railing !== 'none')
      for (const rad of sp ? [ro - 0.03] : [ri + 0.04, ro - 0.04]) {
        addTube(p.railing === 'spindles' ? Ra : M, line(rad, 0.9), 0.024, p.railing === 'spindles' ? C.floor : C.metal, n * 5, 8);
        if (p.railing === 'cable') for (let q = 1; q < 5; q++) addTube(M, line(rad, 0.18 * q), 0.005, C.metal, n * 4, 5);
        if (p.railing === 'glass') {
          const pt = line(rad, 0),
            v = [];
          for (let i = 0; i < pt.length - 1; i++) {
            const a = pt[i],
              b = pt[i + 1],
              c = [b[0], b[1] + 0.88, b[2]],
              d = [a[0], a[1] + 0.88, a[2]];
            v.push(...a, ...b, ...c, ...a, ...c, ...d);
          }
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
          G.push({ g: geo, c: C.glass });
        } else {
          const sub = (p.railing === 'spindles' || p.railing === 'iron') && NOW.detail !== 'low' ? 2 : 1;
          for (let i = 0; i < (n - 1) * sub; i++) {
            const a = (da * (i + 0.5)) / sub,
              y = r * (Math.floor(i / sub) + 1),
              e = P(rad, a, y),
              f = P(rad, a, r + (r * (i + 0.5)) / sub + 0.9);
            addWire(
              p.railing === 'spindles' ? Ra : M,
              e,
              f,
              p.railing === 'spindles' ? C.trim : C.metal,
              stout(p.railing === 'spindles' ? 0.014 : 0.01),
              7,
            );
          }
        }
      }
  }
  assemble(
    root,
    [
      ['treads', T, MAT],
      ['structure', S, MAT],
      ['railing', Ra, MAT],
      ['spindles', Sm, SMOOTH],
      ['steel', M, METAL],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: g * n };
  return root;
}
