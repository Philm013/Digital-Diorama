/*
 * Door Set: complete door sets with frame, threshold and hardware to drop into any opening: panelled entrances with
 * fanlight and sidelights, plank, gothic, French, saloon, revolving, automatic, round and vault.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addCylinder, addExtrusion, addText, addTube, addWire, assemble, BASE, bindPart, boundsOf, box,
  clipTo, COLORWAYS, cut, EMIT, GLASS, glaze, insetPoly, MAT, METAL, moved, openingPoly, prism, rectPoly, ring, seam, shade,
  span, sweepX, tidy, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'door-unit',
  name: 'Door Set',
  category: 'Openings',
  summary:
    'Complete door sets with frame, threshold and hardware to drop into any opening: panelled entrances with fanlight and sidelights, plank, gothic, French, saloon, revolving, automatic, round and vault.',
};
export const VARIANTS = {
  'georgian-entrance': {
    label: 'Georgian entrance',
    params: { fanlight: 'arch', sidelights: true, hood: 'pediment', finish: 'painted', colorway: 'heritage-brick', number: '10' },
  },
  'six-panel': { label: 'Six panel', params: { number: '' } },
  craftsman: { label: 'Craftsman', params: { type: 'craftsman', sidelights: true, colorway: 'forest-cabin' } },
  'plank-ledged': { label: 'Ledged plank', params: { type: 'plank', number: '', colorway: 'cottage' } },
  'arched-gothic': { label: 'Gothic plank pair', params: { type: 'gothic', width: 1.8, height: 2.6, number: '', colorway: 'limestone' } },
  'full-glass': { label: 'Full glass', params: { type: 'glass', number: '', colorway: 'monochrome' } },
  'french-pair': { label: 'French pair', params: { type: 'french', width: 1.6, number: '', colorway: 'coastal' } },
  saloon: { label: 'Saloon doors', params: { type: 'saloon', width: 1.2, number: '', colorway: 'desert-adobe' } },
  revolving: { label: 'Revolving door', params: { type: 'revolving', width: 2.2, height: 2.4, number: '', colorway: 'monochrome' } },
  automatic: { label: 'Automatic sliders', params: { type: 'automatic', width: 2.4, height: 2.4, number: '', colorway: 'nordic-timber' } },
  'round-hatch': {
    label: 'Round door',
    params: { type: 'round', width: 1.9, height: 1.9, number: '', finish: 'painted', colorway: 'cottage' },
  },
  vault: {
    label: 'Vault door',
    params: { type: 'vault', width: 1.8, height: 1.8, number: '', colorway: 'monochrome', metal: '#9aa3a8', composite: '#5d666c' },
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
  type: {
    type: 'choice',
    default: 'panel',
    options: ['panel', 'craftsman', 'plank', 'gothic', 'glass', 'french', 'saloon', 'revolving', 'automatic', 'round', 'vault'],
    label: 'Type',
    affects: 'geometry',
    describe: 'Type.',
  },
  finish: {
    type: 'choice',
    default: 'wood',
    options: ['wood', 'painted', 'composite'],
    label: 'Finish',
    affects: 'geometry',
    describe: 'Finish.',
  },
  fanlight: {
    type: 'choice',
    default: 'none',
    options: ['none', 'rect', 'arch'],
    label: 'Fanlight',
    affects: 'geometry',
    describe: 'Fanlight.',
  },
  hood: { type: 'choice', default: 'none', options: ['none', 'flat', 'pediment'], label: 'Hood', affects: 'geometry', describe: 'Hood.' },
  sidelights: { type: 'toggle', default: false, label: 'Sidelights', affects: 'geometry', describe: 'Sidelights.' },
  number: {
    type: 'text',
    default: '24',
    label: 'House Number',
    affects: 'geometry',
    describe: 'Raised numerals on the leaf. Leave empty for none.',
  },
  width: {
    type: 'range',
    default: 0.95,
    min: 0.7,
    max: 3.4,
    step: 0.05,
    label: 'Leaf Width (m)',
    affects: 'geometry',
    describe: 'Leaf Width (m).',
  },
  height: {
    type: 'range',
    default: 2.1,
    min: 1.4,
    max: 3.4,
    step: 0.05,
    label: 'Leaf Height (m)',
    affects: 'geometry',
    describe: 'Leaf Height (m).',
  },
  depth: {
    type: 'range',
    default: 0.26,
    min: 0.1,
    max: 0.6,
    step: 0.01,
    label: 'Frame Depth (m)',
    affects: 'geometry',
    describe: 'Match the wall thickness.',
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
  composite: {
    type: 'color',
    default: BASE.composite,
    label: 'Composite',
    affects: 'colors',
    describe: 'Composite colour. Leave unset to follow the colorway.',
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
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
  },
  reveal: {
    type: 'color',
    default: BASE.reveal,
    label: 'Reveal',
    affects: 'colors',
    describe: 'Reveal colour. Leave unset to follow the colorway.',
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
  doorL: { axis: 'y', range: [0, 95], mode: 'rotate', describe: 'Left-hung leaf' },
  doorR: { axis: 'y', range: [0, -95], mode: 'rotate', describe: 'Right-hung leaf' },
  revolve: { axis: 'y', range: [0, 360], mode: 'rotate', describe: 'Wings turn a full circle' },
  slideL: { axis: 'x', range: [0, -0.8], mode: 'slide', describe: 'Left slider parts' },
  slideR: { axis: 'x', range: [0, 0.8], mode: 'slide', describe: 'Right slider parts' },
  wheel: { axis: 'z', range: [0, 540], mode: 'rotate', describe: 'Vault wheel spins' },
};
export const detach = [...Object.keys(rig), 'frame', 'hood', 'glass', 'hardware'];
export const night = { porch: { color: '#ffd9a0', intensity: 0.8, distance: 4, describe: 'Glow through fanlight and sidelights.' } };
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
    Ho = [],
    E = [],
    c = { wood: C.door, painted: C.painted, composite: C.composite }[p.finish],
    t = p.type,
    g = { c: C.frame, glass: C.glass };
  const mount = (piv, f, q = [], m = [], parent = root) => {
    assemble(
      piv,
      [
        ['leaf', f, MAT],
        ['leaf_glass', q, GLASS],
        ['leaf_hardware', m, METAL],
      ],
      p.mergeForProduction,
    );
    parent.add(piv);
    return piv;
  };
  const both = (l, q, a, b, col) => {
    for (const s of [1, -1]) prism(l, q, s * a, s * b, col);
  };
  const knob = (m, x, y) => {
    for (const s of [-1, 1]) {
      addWire(m, [x, y, 0], [x, y, s * 0.06], C.metal, 0.012);
      addBlob(m, 0.03, 2, x, y, s * 0.075, C.metal);
      addCylinder(m, 0.03, 0.03, 0.01, 14, x, y, s * 0.03, C.metal, Math.PI / 2);
    }
  };
  const raised = (f, q, z = 0.024) => {
    both(f, q, z - 0.004, z + 0.012, c);
    const i = insetPoly(q, 0.035);
    if (boundsOf(i)[1] - boundsOf(i)[0] > 0.03) both(f, i, z, z + 0.02, c);
  };
  const planks = (f, m, q, hx, dir) => {
    const [a, b, y0, y1] = boundsOf(q),
      n = Math.max(3, Math.round((b - a) / 0.15));
    prism(f, q, -0.022, 0.012, c);
    for (let i = 0; i < n; i++) {
      const k = clipTo(q, rectPoly(a + ((b - a) * i) / n + seam(0.003), a + ((b - a) * (i + 1)) / n - seam(0.003), y0, y1));
      if (k) prism(f, k, 0.01, 0.028, c);
    }
    for (const y of [y0 + 0.28, y0 + (y1 - y0) * 0.72]) {
      const k = clipTo(q, rectPoly(a + 0.03, b - 0.03, y, y + 0.13));
      if (k) prism(f, k, -0.022, -0.05, c);
      const s0 = dir > 0 ? a : b - (b - a) * 0.75,
        s1 = dir > 0 ? a + (b - a) * 0.75 : b;
      span(m, s0, s1, y + 0.045, y + 0.085, 0.028, 0.036, C.metal);
      for (let i = 0; i < 4; i++) addBlob(m, 0.012, 0, s0 + ((s1 - s0) * (i + 0.5)) / 4, y + 0.065, 0.037, C.metal);
      m.push({
        g: new THREE.ConeGeometry(0.035, 0.08, 4)
          .rotateZ(dir > 0 ? -Math.PI / 2 : Math.PI / 2)
          .scale(1, 1, 0.2)
          .translate(dir > 0 ? s1 + 0.03 : s0 - 0.03, y + 0.065, 0.032),
        c: C.metal,
      });
    }
    void hx;
  };
  const wings = p.sidelights && ['panel', 'craftsman', 'plank', 'glass'].includes(t) ? 0.34 : 0,
    X = w2 + wings + (wings ? 0.05 : 0);
  let top = H;
  if (['round', 'vault'].includes(t)) {
    const R = Math.min(W, H) / 2,
      poly = openingPoly('circle', 0, 2 * R, 0, 2 * R);
    ring(F, insetPoly(poly, t === 'vault' ? -0.22 : -0.12), poly, -D / 2, D / 2, t === 'vault' ? C.metal : C.trim);
    top = 2 * R + 0.12;
    const f = [],
      m = [],
      hx = -R,
      key = 'doorL',
      q = insetPoly(poly, 0.01).map(([x, y]) => [x - hx, y]),
      piv = pivot(key, [hx, 0, t === 'vault' ? D / 2 - 0.02 : 0], { ...rig.doorL, range: [0, t === 'vault' ? -110 : 95] });
    if (t === 'round') {
      planks(f, m, q, hx, 1);
      knob(m, R, R);
      ring(f, q, insetPoly(q, 0.09), 0.026, 0.045, c);
    } else {
      const cyl = (r, z0, z1, col, l = m, seg = 40) => addCylinder(l, r, r, z1 - z0, seg, R, R, (z0 + z1) / 2, col, Math.PI / 2);
      cyl(R - 0.02, -0.2, 0.02, C.metal);
      cyl(R * 0.96 + 0.06, 0.02, 0.09, C.composite);
      cyl(R * 0.72, 0.09, 0.12, C.metal);
      cyl(R * 0.16, 0.12, 0.2, C.composite);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        addBlob(m, 0.028, 1, R + R * 0.86 * Math.cos(a), R + R * 0.86 * Math.sin(a), 0.095, C.metal);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.2;
        addWire(
          m,
          [R + (R - 0.12) * Math.cos(a), R + (R - 0.12) * Math.sin(a), -0.11],
          [R + (R + 0.05) * Math.cos(a), R + (R + 0.05) * Math.sin(a), -0.11],
          C.metal,
          0.035,
          10,
        );
      }
      const wh = pivot('wheel', [R, R, 0.24]),
        w = [];
      w.push({ g: new THREE.TorusGeometry(R * 0.34, 0.022, 8, 32), c: C.metal });
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 0.4;
        addWire(w, [0, 0, 0], [Math.cos(a) * R * 0.34, Math.sin(a) * R * 0.34, 0], C.metal, 0.016);
      }
      addCylinder(w, 0.05, 0.05, 0.09, 16, 0, 0, 0, C.composite, Math.PI / 2);
      assemble(wh, [['handwheel', w, METAL]], p.mergeForProduction);
      piv.add(wh);
      for (const y of [R * 0.55, R * 1.45]) {
        span(m, -0.12, 0.35, y - 0.07, y + 0.07, 0.07, 0.13, C.composite);
        addCylinder(m, 0.05, 0.05, 0.24, 14, -0.09, y, 0.08, C.metal);
      }
    }
    mount(piv, f, [], m);
  } else if (t === 'revolving') {
    const R = w2,
      N = 24,
      wall = (a0, a1) => {
        for (let i = 0; i < 6; i++) {
          const a = a0 + ((a1 - a0) * i) / 6,
            b = a0 + ((a1 - a0) * (i + 1)) / 6,
            v = [
              [a, 0.12],
              [b, 0.12],
              [b, H],
              [a, H],
            ].map(([an, y]) => [R * Math.sin(an), y, R * Math.cos(an)]),
            geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([v[0], v[1], v[2], v[0], v[2], v[3]].flat()), 3));
          G.push({ g: geo, c: C.glass });
          addBeam(M, [v[0][0], 0.06, v[0][2]], [v[1][0], 0.06, v[1][2]], 0.12, 0.05, C.metal);
        }
        for (const an of [a0, a1])
          addWire(M, [R * Math.sin(an), 0, R * Math.cos(an)], [R * Math.sin(an), H, R * Math.cos(an)], C.metal, 0.035, 10);
      };
    wall(Math.PI * 0.25, Math.PI * 0.75);
    wall(-Math.PI * 0.25, -Math.PI * 0.75);
    addCylinder(F, R + 0.08, R + 0.08, 0.26, N * 2, 0, H + 0.13, 0, C.frame);
    addCylinder(F, R + 0.05, R + 0.05, 0.02, N * 2, 0, 0.01, 0, C.stone);
    const piv = pivot('revolve', [0, 0, 0]),
      f = [],
      q = [],
      m = [];
    addCylinder(m, 0.035, 0.035, H - 0.04, 14, 0, H / 2, 0, C.metal);
    for (let i = 0; i < 4; i++) {
      const k = [f.length, q.length, m.length],
        mt = new THREE.Matrix4().makeRotationY((i * Math.PI) / 2 + Math.PI / 4);
      glaze(f, q, rectPoly(0.03, R - 0.04, 0.04, H - 0.03), { ...g, fw: 0.05, depth: 0.045 });
      addWire(m, [R * 0.25, 1.02, 0.05], [R * 0.8, 1.02, 0.05], C.metal, 0.016);
      moved(f, mt, k[0]);
      moved(q, mt, k[1]);
      moved(m, mt, k[2]);
    }
    mount(piv, f, q, m);
    top = H + 0.26;
  } else if (t === 'automatic') {
    const s2 = w2,
      o = rectPoly(-s2 * 2, s2 * 2, 0, H + 0.3);
    ring(F, o, insetPoly(o, 0.05, true), -D / 2, D / 2, C.frame, true);
    span(F, -s2 * 2 + 0.05, s2 * 2 - 0.05, H, H + 0.25, -D / 2, D / 2 - 0.02, C.frame);
    for (const s of [-1, 1]) {
      glaze(F, G, s < 0 ? rectPoly(-s2 * 2 + 0.05, -s2, 0, H) : rectPoly(s2, s2 * 2 - 0.05, 0, H), { ...g, z: -0.04, fw: 0.04 });
      const piv = pivot(s < 0 ? 'slideL' : 'slideR', [0, 0, 0.04], { ...rig[s < 0 ? 'slideL' : 'slideR'], range: [0, s * (s2 - 0.06)] }),
        f = [],
        q = [];
      glaze(f, q, s < 0 ? rectPoly(-s2, -0.004, 0.02, H - 0.01) : rectPoly(0.004, s2, 0.02, H - 0.01), { ...g, fw: 0.04, depth: 0.045 });
      span(f, s < 0 ? -s2 + 0.04 : 0.044, s < 0 ? -0.044 : s2 - 0.04, 1.1, 1.18, -0.004, 0.004, C.lining);
      mount(piv, f, q);
    }
    span(E, -0.1, 0.1, H + 0.09, H + 0.14, D / 2 - 0.02, D / 2, C.glow);
    span(F, -s2 * 2, s2 * 2, 0, 0.015, -D / 2, D / 2, C.metal);
    top = H + 0.3;
  } else {
    const poly = t === 'gothic' ? openingPoly('pointedArch', 0, W, 0, H) : rectPoly(-w2, w2, 0, H),
      sal = t === 'saloon';
    if (t === 'gothic') {
      ring(F, insetPoly(poly, -0.1, true), poly, -D / 2, D / 2, C.stone, true);
    } else {
      for (const s of [-1, 1]) {
        const xs = [[s * w2, s * (w2 + 0.05)]];
        if (wings) xs.push([s * X, s * (X + 0.05)]);
        for (const [a, b] of xs) span(F, Math.min(a, b), Math.max(a, b), 0, H, -D / 2, D / 2, C.frame);
        if (wings) {
          const a = s * (w2 + 0.05),
            b = s * X,
            x0 = Math.min(a, b),
            x1 = Math.max(a, b);
          span(F, x0, x1, 0, 0.75, -0.04, 0.04, c);
          prism(F, rectPoly(x0 + 0.06, x1 - 0.06, 0.14, 0.65), 0.038, 0.055, c);
          glaze(F, G, rectPoly(x0, x1, 0.75, H), { ...g, fw: 0.035, bars: 'georgian' });
        }
      }
      span(F, -X - 0.05, X + 0.05, H, H + 0.06, -D / 2, D / 2, C.frame);
      top = H + 0.06;
    }
    if (p.fanlight !== 'none' && !sal && t !== 'gothic') {
      const fh = p.fanlight === 'arch' ? Math.min(X + 0.05, 0.75) : 0.42,
        fp =
          p.fanlight === 'arch'
            ? Array.from({ length: 17 }, (_, i) => [(X + 0.05) * Math.cos((Math.PI * i) / 16), top + fh * Math.sin((Math.PI * i) / 16)])
            : rectPoly(-X - 0.05, X + 0.05, top, top + fh);
      glaze(F, G, fp, { ...g, fw: 0.05, depth: D * 0.6, bars: p.fanlight === 'rect' ? 'singleDivider' : 'frameless' });
      if (p.fanlight === 'arch') {
        const rx = X,
          ry = fh - 0.05;
        for (let i = 1; i < 6; i++) {
          const a = (Math.PI * i) / 6;
          addBeam(
            F,
            [rx * 0.28 * Math.cos(a), top + 0.05 + ry * 0.28 * Math.sin(a), 0],
            [rx * 0.97 * Math.cos(a), top + 0.02 + ry * 0.97 * Math.sin(a), 0],
            0.02,
            0.04,
            C.frame,
          );
        }
        for (let i = 0; i < 10; i++) {
          const q = e => [rx * 0.28 * Math.cos((Math.PI * e) / 10), top + 0.05 + ry * 0.28 * Math.sin((Math.PI * e) / 10), 0];
          addBeam(F, q(i), q(i + 1), 0.022, 0.045, C.frame);
        }
      }
      top += fh;
    }
    if (!sal && t !== 'gothic') {
      ring(
        Ho,
        insetPoly(
          p.fanlight === 'arch'
            ? [
                [-X - 0.05, 0],
                [X + 0.05, 0],
                ...Array.from({ length: 17 }, (_, i) => [
                  (X + 0.05) * Math.cos((Math.PI * i) / 16),
                  H + 0.06 + (top - H - 0.06) * Math.sin((Math.PI * i) / 16),
                ]),
              ]
            : rectPoly(-X - 0.05, X + 0.05, 0, top),
          -0.09,
          true,
        ),
        p.fanlight === 'arch'
          ? [
              [-X - 0.05, 0],
              [X + 0.05, 0],
              ...Array.from({ length: 17 }, (_, i) => [
                (X + 0.05) * Math.cos((Math.PI * i) / 16),
                H + 0.06 + (top - H - 0.06) * Math.sin((Math.PI * i) / 16),
              ]),
            ]
          : rectPoly(-X - 0.05, X + 0.05, 0, top),
        D / 2,
        D / 2 + 0.03,
        C.trim,
        true,
      );
    }
    if (!sal) span(F, -X - 0.12, X + 0.12, -0.02, 0.018, -D / 2, D / 2 + 0.12, C.stone);
    const pair = ['french', 'saloon', 'gothic'].includes(t),
      z = 0.02;
    for (const s of pair ? [-1, 1] : [-1]) {
      const hx = s * w2,
        full = pair ? clipTo(poly, s < 0 ? rectPoly(-9, -0.003, 0, 9) : rectPoly(0.003, 9, 0, 9)) : poly,
        q = tidy(insetPoly(full, 0.004)).map(([x, y]) => [x - hx, Math.max(0.022, y)]),
        key = s < 0 ? 'doorL' : 'doorR',
        piv = pivot(key, [hx, 0, z]),
        f = [],
        gl = [],
        m = [],
        [a, b] = boundsOf(q),
        w = b - a,
        lx = s < 0 ? b - 0.07 : a + 0.07;
      if (t === 'panel') {
        prism(f, q, -0.022, 0.022, c);
        const cw = (w - 0.33) / 2;
        for (const [u, v] of [
          [0.2, 0.72],
          [0.86, 1.52],
          [1.62, H - 0.13],
        ])
          for (const i of [0, 1]) raised(f, rectPoly(a + 0.11 + i * (cw + 0.11), a + 0.11 + i * (cw + 0.11) + cw, u, v));
        addTube(
          m,
          Array.from({ length: 9 }, (_, i) => {
            const an = -Math.PI * (0.05 + (0.9 * i) / 8);
            return [(a + b) / 2 + 0.06 * Math.cos(an), 1.57 + 0.07 * Math.sin(an), 0.05];
          }),
          0.009,
          C.metal,
          16,
          6,
        );
        addBlob(m, 0.022, 1, (a + b) / 2, 1.58, 0.04, C.metal);
        span(m, (a + b) / 2 - 0.13, (a + b) / 2 + 0.13, 0.775, 0.825, 0.022, 0.03, C.metal);
        knob(m, lx, 1.02);
      }
      if (t === 'craftsman') {
        const lite = rectPoly(a + 0.13, b - 0.13, H - 0.62, H - 0.16);
        for (const k of cut(q, [lite])) prism(f, k, -0.022, 0.022, c);
        glaze(f, gl, lite, { ...g, fw: 0.02, depth: 0.05, c, bars: 'singleDivider' });
        span(f, a + 0.06, b - 0.06, H - 0.72, H - 0.66, 0.02, 0.07, c);
        for (let i = 0; i < 5; i++)
          span(f, a + 0.1 + ((w - 0.2) * i) / 4 - 0.02, a + 0.1 + ((w - 0.2) * i) / 4 + 0.02, H - 0.77, H - 0.72, 0.02, 0.055, c);
        const cw = (w - 0.4) / 3;
        for (let i = 0; i < 3; i++)
          both(f, rectPoly(a + 0.12 + i * (cw + 0.08), a + 0.12 + i * (cw + 0.08) + cw, 0.2, H - 0.86), 0.018, 0.0235, shade(c, 0.8));
        for (let i = 0; i <= 3; i++)
          both(f, rectPoly(a + 0.04 + i * (cw + 0.08), a + 0.12 + i * (cw + 0.08), 0.2, H - 0.86), 0.02, 0.034, c);
        knob(m, lx, 1.0);
      }
      if (t === 'plank' || t === 'gothic') {
        planks(f, m, q, hx, s < 0 ? 1 : -1);
        addTube(
          m,
          Array.from({ length: 10 }, (_, i) => [lx + 0.05 * Math.cos((i * Math.PI) / 5), 1.05 + 0.05 * Math.sin((i * Math.PI) / 5), 0.045]),
          0.008,
          C.metal,
          24,
          6,
          true,
        );
      }
      if (t === 'glass') {
        glaze(f, gl, q, { ...g, fw: 0.03, depth: 0.045 });
        for (const e of [-1, 1]) addWire(m, [lx, 0.6, e * 0.07], [lx, 1.6, e * 0.07], C.metal, 0.014, 12);
        for (const y of [0.7, 1.5]) addWire(m, [lx, y, -0.07], [lx, y, 0.07], C.metal, 0.009);
      }
      if (t === 'french') {
        span(f, a, b, 0.022, 0.42, -0.02, 0.02, c);
        raised(f, rectPoly(a + 0.1, b - 0.1, 0.12, 0.36), 0.022);
        glaze(f, gl, rectPoly(a, b, 0.42, H - 0.004), { ...g, c, fw: 0.085, depth: 0.042, bars: 'georgian' });
        if (s < 0) knob(m, lx, 1.0);
      }
      if (sal) {
        const y00 = 0.35,
          y11 = 1.35,
          bat = [
            [a, y00],
            [b, y00],
            ...Array.from({ length: 9 }, (_, i) => {
              const e = i / 8,
                x = b + (a - b) * e,
                hi = s < 0 ? 1 - e : e;
              return [x, y11 - 0.26 * Math.sin((hi * Math.PI) / 2) ** 2 + 0.0];
            }),
          ],
          hull = bat;
        for (let i = 2; i < hull.length - 1; i++)
          prism(f, [[hull[i + 1][0], y11 - 0.42], [hull[i][0], y11 - 0.42], hull[i], hull[i + 1]], -0.018, 0.018, c);
        for (const x of [a, b - 0.07]) span(f, x, x + 0.07, y00, y11 - 0.4, -0.018, 0.018, c);
        span(f, a, b, y00, y00 + 0.09, -0.018, 0.018, c);
        const sl = 9;
        for (let i = 0; i < sl; i++)
          f.push({
            g: box(w - 0.14, 0.012, 0.055)
              .rotateX(0.7)
              .translate((a + b) / 2, y00 + 0.12 + ((y11 - 0.44 - y00 - 0.12) * i) / (sl - 1), 0),
            c,
          });
        for (const y of [y00 + 0.05, y11 - 0.45]) addCylinder(m, 0.018, 0.018, 0.08, 10, s < 0 ? a : b, y, 0, C.metal);
      }
      if (p.number && !pair && t !== 'glass') {
        const sz = Math.min(0.11, (w * 0.5) / Math.max(1, p.number.length));
        addText(m, p.number, sz, (a + b) / 2, t === 'panel' ? 1.655 : 1.42, 0.044, C.metal, 0.014, 0.17);
      }
      mount(piv, f, gl, m);
    }
    if (p.hood !== 'none' && t !== 'gothic' && !sal) {
      const y = top + 0.1,
        hw = X + 0.28,
        dp = 0.42;
      if (p.hood === 'flat')
        sweepX(
          Ho,
          [
            [0, 0],
            [dp * 0.8, 0],
            [dp, 0.06],
            [dp, 0.13],
            [0, 0.16],
          ],
          -hw,
          hw,
          C.trim,
          y,
          D / 2,
        );
      else {
        sweepX(
          Ho,
          [
            [0, 0],
            [dp * 0.75, 0],
            [dp * 0.85, 0.05],
            [dp, 0.08],
            [dp, 0.13],
            [0, 0.13],
          ],
          -hw,
          hw,
          C.trim,
          y,
          D / 2,
        );
        const r = hw * 0.42;
        addExtrusion(
          Ho,
          [
            [-hw + 0.08, 0.13],
            [hw - 0.08, 0.13],
            [0, r],
          ],
          D / 2,
          D / 2 + dp * 0.6,
          C.lining,
          new THREE.Matrix4().setPosition(0, y, 0),
        );
        for (const s of [-1, 1])
          Ho.push({
            g: box(Math.hypot(hw, r - 0.1) + 0.05, 0.07, dp)
              .rotateZ(-s * Math.atan2(r - 0.1, hw))
              .translate((s * hw) / 2, y + 0.13 + (r - 0.1) / 2 + 0.03, D / 2 + dp / 2),
            c: C.trim,
          });
      }
      for (const s of [-1, 1])
        addExtrusion(
          Ho,
          [
            [0, 0],
            [0.05, 0.0],
            [0.1, 0.12],
            [0.12, 0.28],
            [0.26, 0.4],
            [0.3, 0.46],
            [0, 0.46],
          ],
          -0.05,
          0.05,
          C.trim,
          new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(s * (X + 0.16), y - 0.46, D / 2),
        );
    }
  }
  assemble(
    root,
    [
      ['frame', F, MAT],
      ['hood', Ho, MAT],
      ['glass', G, GLASS],
      ['hardware', M, METAL],
      ['sensor', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: top, t: D };
  return root;
}
