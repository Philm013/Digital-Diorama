/*
 * Dome & Spire: crowning roofs for towers, halls and temples: ribbed dome, onion, cone, broach spire, bell cupola,
 * glass dome, geodesic shell, tent roof, observatory and the lantern of a lighthouse. Facets share exact corner points.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBeam, addBlob, addCylinder, addExtrusion, addLathe, addRod, addTube, addWire, as, assemble, BASE, bindPart, COLORWAYS, core,
  covered, EMIT, GLASS, glaze, insetPoly, MAT, METAL, moved, NOW, openingPoly, rectPoly, ring, round, shade, SMOOTH, span,
  stout, zonesFor,
} from './kit.mjs';
import { nearest } from '../../../materials/find.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'roof-dome-spire',
  name: 'Dome & Spire',
  category: 'Roofs',
  summary:
    'Crowning roofs for towers, halls and temples: ribbed dome, onion, cone, broach spire, bell cupola, glass dome, geodesic shell and tent roof. Facets share exact corner points.',
};
export const VARIANTS = {
  'ribbed-dome': { label: 'Ribbed dome on drum', params: { colorway: 'limestone' } },
  'onion-dome': { label: 'Onion dome', params: { type: 'onion', radius: 1.6, drum: 1, colorway: 'mediterranean', roof: '#3f7f7a' } },
  'witch-hat': { label: 'Conical turret', params: { type: 'cone', radius: 1.8, drum: 0, colorway: 'heritage-brick' } },
  'broach-spire': { label: 'Broach spire', params: { type: 'spire', radius: 1.8, drum: 0, colorway: 'limestone' } },
  'bell-cupola': { label: 'Bell cupola', params: { type: 'cupola', radius: 0.9, colorway: 'coastal' } },
  'glass-dome': { label: 'Glass dome', params: { type: 'glass', radius: 3, drum: 0.5, colorway: 'nordic-timber' } },
  geodesic: { label: 'Geodesic shell', params: { type: 'geodesic', radius: 3.5, drum: 0, colorway: 'monochrome' } },
  'tent-pavilion': { label: 'Swept tent roof', params: { type: 'tent', radius: 3, drum: 0, colorway: 'coastal' } },
  observatory: { label: 'Observatory', params: { type: 'observatory', radius: 3, drum: 0.6, finial: false, roof: '#dfe4e6', colorway: 'monochrome' } },
  lantern: { label: 'Lighthouse lantern', params: { type: 'lantern', radius: 1.6, drum: 0.9, colorway: 'coastal', roof: '#b23a30', frame: '#f4f2ea' } },
  'pagoda-tiers': { label: 'Tiered pagoda', params: { type: 'pagoda', radius: 2.6, drum: 0, colorway: 'forest-cabin' } },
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
    default: 'dome',
    options: ['dome', 'onion', 'cone', 'spire', 'cupola', 'glass', 'geodesic', 'tent', 'pagoda', 'observatory', 'lantern'],
    label: 'Type',
    affects: 'geometry',
    describe: 'Type.',
  },
  radius: { type: 'range', default: 2.4, min: 0.25, max: 10, step: 0.1, label: 'Radius (m)', affects: 'geometry', describe: 'Radius (m).' },
  stretch: {
    type: 'range',
    default: 1,
    min: 0.3,
    max: 3.5,
    step: 0.05,
    label: 'Height Ratio',
    affects: 'geometry',
    describe: 'Height Ratio.',
  },
  drum: {
    type: 'range',
    default: 1.2,
    min: 0,
    max: 4,
    step: 0.1,
    label: 'Drum Height (m)',
    affects: 'geometry',
    describe: 'Windowed ring below the roof.',
  },
  surface: { type: 'choice', default: 'metal', options: ['metal', 'plaster', 'stone', 'tile'], label: 'Surface', affects: 'geometry', describe: 'Dome and onion types only. Sheets of metal between ribs, or one smooth shell of plaster, stone or tiles.' },
  sides: { type: 'range', default: 12, min: 4, max: 32, step: 1, label: 'Ribs', affects: 'geometry', describe: 'Ribs.' },
  half: { type: 'toggle', default: false, label: 'Half Cone', affects: 'geometry', describe: 'Cone type only. Keeps the back half, to roof an apse against a wall.' },
  finial: { type: 'toggle', default: true, label: 'Finial', affects: 'geometry', describe: 'Finial.' },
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
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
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
  oculus: { axis: 'x', range: [0, -35], mode: 'rotate', describe: 'Vent panel in the glass dome opens' },
  bell: { axis: 'x', range: [-24, 24], mode: 'rotate', describe: 'Cupola bell swings' },
  lens: { axis: 'y', range: [0, 360], mode: 'rotate', driver: 'spin', gain: 0.9, describe: 'The lens turns round the lamp' },
};
export const detach = ['oculus', 'bell', 'shell', 'ribs', 'drum', 'finial', 'glass'];
export const night = { lantern: { color: '#ffd9a0', intensity: 1, distance: 8, describe: 'Light inside the drum or lantern.' } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const R0 = p.radius,
    k = p.stretch,
    n = p.sides,
    S = [],
    Ri = [],
    Dr = [],
    Sm = [],
    M = [],
    G = [],
    t = p.type;
  let y0 = t === 'cupola' ? Math.max(p.drum, R0 * 1.7) : p.drum,
    top = y0;
  // Shell of exact-corner facets from a [radius, height] profile. Neighbours share coordinates.
  const shell = (list, prof, sides, y, tone, inner = 0) => {
    const P = prof.map(([r, h]) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (2 * Math.PI * (i + 0.5)) / sides;
        return [r * Math.cos(a), y + h, -r * Math.sin(a)];
      }),
    );
    for (let j = 0; j < P.length - 1; j++)
      for (let i = 0; i < sides; i++) {
        const q = (i + 1) % sides,
          a = P[j][i],
          b = P[j][q],
          c = P[j + 1][q],
          d = P[j + 1][i],
          v = [],
          tri = (u, w, x) => v.push(...u, ...w, ...x);
        if (prof[j][0] > 1e-4) tri(a, b, c);
        if (prof[j + 1][0] > 1e-4) tri(a, c, d);
        if (inner) {
          if (prof[j][0] > 1e-4) tri(a, c, b);
          if (prof[j + 1][0] > 1e-4) tri(a, d, c);
          const e = v.length / 2;
          for (let z = e; z < v.length; z += 3) {
            v[z] *= 0.985;
            v[z + 1] -= 0.03;
            v[z + 2] *= 0.985;
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
        list.push({ g, c: Array.isArray(tone) ? tone[(i + j) % tone.length] : tone, keep: true });
      }
  };
  const ribs = (prof, r, c, sides = n, off = 0.5) => {
    for (let i = 0; i < sides; i++) {
      const a = (2 * Math.PI * (i + off)) / sides;
      addTube(Ri, prof.map(([q, h]) => [q * Math.cos(a), y0 + h, -q * Math.sin(a)]), r, c, prof.length - 1, 5);
    }
  };
  const orb = (y, s) => {
    addLathe(
      M,
      [
        [0.09 * s, 0],
        [0.05 * s, 0.08 * s],
        [0.12 * s, 0.2 * s],
        [0.12 * s, 0.26 * s],
        [0.03 * s, 0.38 * s],
        [0.055 * s, 0.46 * s],
        [0.02 * s, 0.56 * s],
        [0.004, 1.15 * s],
      ],
      14,
      0,
      y,
      0,
      C.metal,
    );
  };
  const ringBand = (r, y, h, o, c, sides = 32) =>
    addLathe(
      sides > 20 ? Sm : Dr,
      [
        [r - 0.12, y],
        [r + o * 0.3, y],
        [r + o * 0.6, y + h * 0.45],
        [r + o, y + h * 0.6],
        [r + o, y + h],
        [r - 0.12, y + h],
      ],
      sides,
      0,
      0,
      0,
      c,
    );
  if (p.drum > 0.05 && t !== 'cupola') {
    // drum panels between shared pilaster lines, each with a real arched opening
    const r = R0 * 0.94,
      w = 2 * r * Math.sin(Math.PI / n),
      ap = r * Math.cos(Math.PI / n),
      h = y0,
      op = h > 0.7 ? openingPoly('roundArch', 0, w * 0.56, h * 0.16, h * 0.84) : null;
    for (let i = 0; i < n; i++) {
      const kD = Dr.length,
        kG = G.length,
        m = new THREE.Matrix4().makeRotationY((2 * Math.PI * i) / n);
      core(Dr, [rectPoly(-w / 2, w / 2, 0, h)], op ? [op] : [], ap - 0.14, ap, C.clad);
      if (op) {
        glaze(Dr, G, op, { z: ap - 0.07, fw: 0.03, bars: NOW.detail === 'low' ? 'frameless' : 'cross', c: C.frame, glass: C.glass });
        ring(Dr, insetPoly(op, -0.05), op, ap - 0.01, ap + 0.03, C.trim);
      }
      span(Dr, -w / 2 - 0.05, -w / 2 + 0.05, 0, h, ap - 0.02, ap + 0.05, C.trim);
      moved(Dr, m, kD);
      moved(G, m, kG);
    }
    ringBand(R0 * 0.94, -0.0, 0.1, 0.1, C.stone);
    ringBand(R0 * 0.94, y0 - 0.12, 0.16, 0.16, C.trim);
    y0 += 0.04;
  }
  const arc = (N, f) => Array.from({ length: N + 1 }, (_, i) => f(i / N)),
    tones = [C.roof, C.roof, C.roof2, C.roof3], sheets = [1, 0.965, 1.03, 0.99].map((k) => shade(covered('metalPanel', C.roof), k));
  const smooth = p.surface !== 'metal' && (t === 'dome' || t === 'onion'), face = covered({ plaster: 'stucco', stone: 'dressedStone', tile: 'fishScale', metal: 'metalPanel' }[p.surface], C.roof);
  /** one shell, thick at its foot and closed at its top */
  const turned = (prof) => { addLathe(Sm, [[prof[0][0] - 0.14, 0], ...prof, [0.001, prof.at(-1)[1] + 0.01]].map(([r, h]) => [r, y0 + h]), 48, 0, 0, 0, face); addLathe(Sm, [...prof].reverse().map(([r, h]) => [Math.max(0.001, r - 0.14), y0 + h * 0.97]), 32, 0, 0, 0, C.lining); };
  if (t === 'dome' && smooth) { turned(arc(16, q => [R0 * Math.cos((q * Math.PI) / 2), R0 * k * Math.sin((q * Math.PI) / 2)])); ringBand(R0 - 0.02, y0 - 0.06, 0.16, 0.1, C.trim); top = y0 + R0 * k; }
  if (t === 'dome' && !smooth) {
    const prof = arc(round(10), q => [R0 * Math.cos(((q * Math.PI) / 2) * 0.94), R0 * k * Math.sin(((q * Math.PI) / 2) * 0.94)]);
    shell(S, prof, n * 2, y0, sheets, 1);
    ribs(
      prof.map(([r, h]) => [r + 0.01, h]),
      0.045,
      C.trim,
    );
    const [r, h] = prof.at(-1);
    ringBand(r + 0.05, y0 + h - 0.05, 0.12, 0.08, C.trim);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      addCylinder(
        Sm,
        stout((0.035 * R0) / 2),
        stout((0.035 * R0) / 2),
        R0 * 0.3,
        8,
        Math.cos(a) * r * 0.85,
        y0 + h + R0 * 0.15 + 0.05,
        Math.sin(a) * r * 0.85,
        C.stone,
      );
      Sm.at(-1).keep = true;
    }
    const ly = y0 + h + R0 * 0.3 + 0.05;
    ringBand(r * 0.9, ly - 0.03, 0.08, 0.06, C.trim);
    const cp = arc(6, q => [r * Math.cos((q * Math.PI) / 2), r * 1.1 * Math.sin((q * Math.PI) / 2)]);
    shell(S, cp, round(16), ly + 0.05, sheets[0]);
    top = ly + 0.05 + r * 1.1;
  }
  if (t === 'onion') {
    const pts = [
        [0.82, 0],
        [0.98, 0.16],
        [1.12, 0.42],
        [1.14, 0.7],
        [1.02, 1.0],
        [0.78, 1.3],
        [0.5, 1.56],
        [0.27, 1.82],
        [0.12, 2.1],
        [0.03, 2.4],
      ].map(([r, h]) => new THREE.Vector2(r * R0, h * R0 * 0.85 * k)),
      prof = new THREE.SplineCurve(pts).getPoints(round(22)).map(v => [Math.max(0.01, v.x), v.y]);
    if (smooth) turned(prof); else { shell(S, prof, n * 2, y0, [sheets[0], sheets[2]], 1); ribs(prof, 0.022, C.trim, n); }
    top = y0 + 2.4 * R0 * 0.85 * k;
  }
  if (t === 'cone') {
    const H = R0 * 2 * k,
      prof = [
        [R0 * 1.12, 0],
        [R0 * 0.92, H * 0.14],
        [0.02, H],
      ],
      rows = Math.round(H / 0.2),
      full = arc(rows, q => {
        const h = q * H,
          r = h < H * 0.14 ? R0 * (1.12 - (0.2 * h) / (H * 0.14)) : R0 * 0.92 * (1 - (h - H * 0.14) / (H * 0.86)) + 0.02;
        return [r, h];
      });
    const turn = p.half ? [Math.PI / 2, Math.PI] : [], kind = nearest(['roof-thatch', 'welsh-slate-roof', 'clay-plain-tile-roof', 'hand-split-shakes', 'metal-brass', 'metal-verdigris'], C.roof & 0xffffff), straw = kind === 'roof-thatch', gilt = kind.startsWith('metal'), whole = NOW.real || straw || NOW.detail === 'far';
    // (its colour says what covers it: straw, slates, or sheets of gilded or green copper, closed below)
    if (gilt) addLathe(S, [[0.001, 0.02], [R0 * 1.06, 0.02], ...prof].map(([r, h]) => [r, y0 + h]), 40, 0, 0, 0, covered('metalPanel', C.roof), ...turn);
    else if (whole) {
      // one surface, thick at the eaves, and its lining, with as many sides as it has
      const thick = straw ? 0.26 : 0.05, out = prof.map(([r, h]) => [r + thick * 0.6, h + thick * 0.75]);
      addLathe(S, [[prof[0][0] - 0.1, 0.05], [prof[0][0], 0], ...out.slice(0, -1), [0.02, H + thick]].map(([r, h]) => [r, y0 + h]), 40, 0, 0, 0, covered(straw ? 'thatch' : 'slate', C.roof), ...turn);
      addLathe(S, [[0.001, H - 0.03], prof[1], [prof[0][0] - 0.1, 0.05]].map(([r, h]) => [r, y0 + h]), 40, 0, 0, 0, C.roof2, ...turn);
      if (straw) addLathe(S, [[0.34, H - 0.42], [0.36, H - 0.36], [0.16, H + 0.12], [0.1, H + 0.42], [0.001, H + 0.5]].map(([r, h]) => [r, y0 + h]), 20, 0, 0, 0, covered('thatch', C.roof2), ...turn);
    } else for (let j = 0; j < rows; j++) {
      const [ra, ha] = full[j],
        [rb, hb] = full[j + 1],
        sides = Math.max(8, Math.round((ra * 6.28) / 0.2));
      const m = sides,
        off = (j & 1) * 0.5;
      for (let i = 0; i < m; i++) {
        const a0 = (2 * Math.PI * (i + off + 0.02)) / m,
          a1 = (2 * Math.PI * (i + off + 0.98)) / m,
          P = (r, a, h) => [r * Math.cos(a), y0 + h, -r * Math.sin(a)],
          A = P(ra + 0.035, a0, ha),
          B = P(ra + 0.035, a1, ha),
          Cc = P(rb + 0.008, a1, hb),
          D = P(rb + 0.008, a0, hb),
          a2 = P(ra, a0, ha),
          b2 = P(ra, a1, ha),
          v = [...A, ...B, ...Cc, ...A, ...Cc, ...D, ...a2, ...b2, ...B, ...a2, ...B, ...A],
          g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
        S.push({ g, c: tones[(i * 7 + j * 3) % 4] });
      }
    }
    if (!gilt && !whole) shell(S, full, 24, y0, C.roof2, 1);
    if (p.half) {
      // Keep the back half (z < 0) so the cone can close an apse against a wall.
      const kept = S.filter(q => {
        q.g.computeBoundingBox();
        return q.g.boundingBox.getCenter(new THREE.Vector3()).z <= 0;
      });
      S.length = 0;
      S.push(...kept);
      const y = y0 - 0.12;
      addLathe(Sm, [[R0 * 0.86, y], [R0 + 0.02, y], [R0 * 0.98 + 0.14, y + 0.07], [R0 * 0.98 + 0.14, y + 0.12], [R0 * 0.86, y + 0.12]], 24, 0, 0, 0, C.trim, Math.PI / 2, Math.PI);
    } else if (straw) for (let i = 0; i < n; i++) { const a = (2 * Math.PI * (i + 0.5)) / n, P = ([r, h]) => [r * Math.cos(a), y0 + h - 0.07, -r * Math.sin(a)], line = [[R0 * 1.07, H * 0.035 + 0.02], [R0 * 0.92, H * 0.14], [0.06, H * 0.98]].map(P); for (let j = 0; j < 2; j++) addRod(S, line[j], line[j + 1], C.beam, 0.035, 6); }
    else if (!gilt) ringBand(R0 * 0.98, y0 - 0.12, 0.12, 0.14, C.trim);
    top = y0 + H;
  }
  if (t === 'spire') {
    const H = R0 * 4.2 * k,
      sq = R0 * 1.04,
      b = H * 0.16;
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Matrix4().makeRotationY((i * Math.PI) / 2),
        kk = S.length,
        r = sq * Math.tan(Math.PI / 8),
        v = [],
        tri = (...q) => q.forEach(x => v.push(...x));
      const ap = [0, y0 + H, 0],
        f = h => sq * (1 - h / H),
        A = [-sq, y0, sq],
        B = [sq, y0, sq],
        e = f(b),
        L = [-e * Math.tan(Math.PI / 8), y0 + b, e],
        Rr = [e * Math.tan(Math.PI / 8), y0 + b, e],
        R2 = [e, y0 + b, e * Math.tan(Math.PI / 8)];
      void r;
      tri(A, B, Rr, A, Rr, L);
      tri(L, Rr, ap);
      tri(Rr, R2, ap);
      tri(B, R2, Rr);
      tri(A, B, [0, y0 + 0.01, 0]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
      S.push({ g, c: covered('slate', i & 1 ? C.roof : C.roof2) });
      for (const [a, c] of [
        [Rr, ap],
        [B, Rr],
        [B, R2],
        [R2, ap],
      ])
        addWire(Ri, a, c, C.trim, 0.035, 6);
      for (const q of [0.22, 0.45]) {
        const z = f(H * q),
          w = R0 * 0.16 * (1.2 - q),
          h = R0 * 0.5 * (1.3 - q),
          yb = y0 + H * q;
        addExtrusion(
          Ri,
          [
            [-w, 0],
            [w, 0],
            [w, h],
            [0, h + w * 1.8],
            [-w, h],
          ],
          z - h * 0.35,
          z + 0.06,
          C.trim,
          new THREE.Matrix4().setPosition(0, yb, 0),
        );
        addExtrusion(
          Ri,
          [
            [-w * 0.6, 0.05],
            [w * 0.6, 0.05],
            [w * 0.6, h * 0.9],
            [0, h + w * 0.7],
            [-w * 0.6, h * 0.9],
          ],
          z + 0.055,
          z + 0.07,
          C.frame,
          new THREE.Matrix4().setPosition(0, yb, 0),
        );
      }
      moved(S, m, kk);
      const all = Ri.length;
      void all;
      if (i < 3) continue;
    }
    const base = Ri.slice();
    for (let i = 1; i < 4; i++) void i;
    Ri.length = 0;
    base.slice(0, base.length / 4).forEach(q => {
      for (let i = 0; i < 4; i++) Ri.push({ ...q, g: q.g.clone().rotateY((i * Math.PI) / 2) });
    });
    span(Dr, -sq - 0.08, sq + 0.08, y0 - 0.14, y0, -sq - 0.08, sq + 0.08, C.trim);
    top = y0 + H;
  }
  if (t === 'cupola') {
    const h = y0,
      r = R0;
    span(Dr, -r * 1.15, r * 1.15, 0, r * 0.35, -r * 1.15, r * 1.15, C.clad);
    span(Dr, -r * 1.25, r * 1.25, r * 0.35, r * 0.42, -r * 1.25, r * 1.25, C.trim);
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      span(Dr, x * r - 0.09, x * r + 0.09, r * 0.42, h, z * r - 0.09, z * r + 0.09, C.trim);
    for (let i = 0; i < 4; i++) {
      const kk = Dr.length,
        w = r - 0.09,
        o = openingPoly('roundArch', 0, w * 2 - 0.04, r * 0.44, h - 0.12);
      core(Dr, [rectPoly(-w, w, h - w * 0.95, h)], [o], r - 0.06, r + 0.03, C.clad);
      span(Dr, -w, w, r * 0.42, r * 0.5, r - 0.05, r + 0.05, C.trim);
      moved(Dr, new THREE.Matrix4().makeRotationY((i * Math.PI) / 2), kk);
    }
    span(Dr, -r * 1.22, r * 1.22, h, h + 0.09, -r * 1.22, r * 1.22, C.trim);
    const prof = [
      [r * 1.55, 0],
      [r * 1.05, r * 0.42],
      [r * 0.6, r * 0.95 * k],
      [r * 0.28, r * 1.5 * k],
      [0.02, r * 2 * k],
    ];
    y0 = h + 0.09;
    shell(S, prof, 4, y0, [C.roof, C.roof2]);
    ribs(prof, 0.028, C.trim, 4);
    const piv = pivot('bell', [0, h - 0.12, 0]),
      b = [];
    const s = r * 0.42;
    addLathe(
      b,
      [
        [0.01, 0],
        [s * 0.4, -0.02],
        [s * 0.55, -s * 0.3],
        [s * 0.62, -s * 0.9],
        [s, -s * 1.35],
        [s * 0.94, -s * 1.35],
        [s * 0.5, -s * 0.8],
      ],
      20,
      0,
      -0.06,
      0,
      C.metal,
    );
    addRod(b, [0, -0.1, 0], [0, -s * 1.38, 0], C.metal, 0.012, 5); addBlob(b, s * 0.16, 1, 0, -s * 1.38, 0, C.metal);
    assemble(piv, [['bell_bronze', b, METAL]], p.mergeForProduction);
    root.add(piv);
    addWire(M, [-r, h - 0.1, 0], [r, h - 0.1, 0], C.metal, 0.03);
    top = y0 + r * 2 * k;
  }
  if (t === 'glass') {
    const N = 7,
      prof = arc(N, q => [R0 * Math.cos(((q * Math.PI) / 2) * 0.95), R0 * k * 0.85 * Math.sin(((q * Math.PI) / 2) * 0.95)]);
    const vent = [1, Math.floor(N * 0.55)];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < n; i++) {
        const P = (q, w) => {
            const a = (2 * Math.PI * (w + 0.5)) / n;
            return [prof[q][0] * Math.cos(a), y0 + prof[q][1], -prof[q][0] * Math.sin(a)];
          },
          a = P(j, i),
          b = P(j, i + 1),
          c = P(j + 1, i + 1),
          d = P(j + 1, i),
          v = [...a, ...b, ...c, ...a, ...c, ...d],
          isV = i === Math.floor(n * 0.7) && j === vent[1];
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
        if (isV) {
          const mid = c.map((q, e) => (q + d[e]) / 2),
            ang = Math.atan2(mid[0], mid[2]),
            piv = pivot('oculus', [0, 0, 0]),
            hold = new THREE.Group();
          hold.position.set(...mid);
          hold.rotation.y = ang;
          g.translate(-mid[0], -mid[1], -mid[2]).rotateY(-ang);
          const f = [],
            loc = [a, b, c, d].map(q =>
              new THREE.Vector3(...q)
                .sub(new THREE.Vector3(...mid))
                .applyAxisAngle(new THREE.Vector3(0, 1, 0), -ang)
                .toArray(),
            );
          loc.forEach((q, e) => addWire(f, q, loc[(e + 1) % 4], C.frame, 0.024, 6));
          assemble(
            piv,
            [
              ['vent_glass', [{ g, c: C.glass }], GLASS],
              ['vent_frame', f, METAL],
            ],
            p.mergeForProduction,
          );
          hold.add(piv);
          root.add(hold);
        } else G.push({ g, c: C.glass });
        addWire(M, a, b, C.frame, 0.018, 6);
      }
    ribs(prof, 0.028, C.frame);
    const e = prof[N];
    ringBand(e[0], y0 + e[1] - 0.05, 0.12, 0.08, C.frame, 32);
    shell(
      S,
      [
        [e[0], 0],
        [0.02, (0.18 * R0) / 2],
      ],
      n,
      y0 + e[1] + 0.07,
      C.roof,
    );
    ringBand(R0 - 0.02, y0 - 0.06, 0.12, 0.08, C.trim);
    top = y0 + e[1] + 0.09 * R0 + 0.05;
  }
  if (t === 'geodesic') {
    const ico = new THREE.IcosahedronGeometry(R0, 2),
      a = ico.attributes.position,
      seen = new Set(),
      lim = -0.02 * R0;
    for (let i = 0; i < a.count; i += 3) {
      const v = [0, 1, 2].map(j => [a.getX(i + j), a.getY(i + j), a.getZ(i + j)]);
      if (Math.min(...v.map(q => q[1])) < lim) continue;
      const pts = v.map(q => [q[0], y0 + q[1] * k, q[2]]),
        g = new THREE.BufferGeometry(),
        cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3,
        id = Math.round(cy * 97 + pts[0][0] * 31);
      if (cy < 1.1 + y0 && Math.abs(Math.atan2((v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][2] + v[1][2] + v[2][2]) / 3)) < 0.32) {
        continue;
      }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.flat()), 3));
      (Math.abs(id) % 5 < 3 ? S : G).push({ g, c: Math.abs(id) % 5 < 3 ? tones[Math.abs(id) % 4] : C.glass });
      if (S.at(-1)?.g === g) {
        const g2 = new THREE.BufferGeometry();
        g2.setAttribute(
          'position',
          new THREE.BufferAttribute(new Float32Array([pts[0], pts[2], pts[1]].flat().map((q, z) => q * 0.992)), 3),
        );
        S.push({ g: g2, c: C.lining });
      }
      for (let j = 0; j < 3; j++) {
        const A = pts[j],
          B = pts[(j + 1) % 3],
          key = [A, B]
            .map(q => q.map(x => x.toFixed(2)).join())
            .sort()
            .join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        addWire(M, A, B, C.frame, 0.03, 6);
        for (const q of [A, B]) addBlob(M, 0.055, 0, ...q, C.frame);
      }
    }
    top = y0 + R0 * k;
  }
  if (t === 'tent' || t === 'pagoda') {
    const tiers = t === 'pagoda' ? 3 : 1,
      sides = t === 'pagoda' ? 4 : Math.min(8, n);
    let y = y0;
    for (let q = 0; q < tiers; q++) {
      const r = R0 * (1 - q * 0.25),
        rN = q < tiers - 1 ? R0 * (1 - (q + 1) * 0.25) * 0.62 : 0.05,
        h = (t === 'tent' ? R0 * 1.0 : R0 * 0.36) * k * (q === tiers - 1 && tiers > 1 ? 1.8 : 1),
        prof = arc(7, e => [rN + (r - rN) * (1 - e) ** 1.7, h * e - 0 * r]),
        keep = y0;
      shell(S, prof, sides, y, [C.roof, C.roof2], 1);
      y0 = y;
      ribs(prof, 0.045, C.trim, sides);
      for (let i = 0; i < sides; i++) {
        const a0 = (2 * Math.PI * (i + 0.5)) / sides,
          a1 = (2 * Math.PI * (i + 1.5)) / sides,
          A = [r * Math.cos(a0), y, -r * Math.sin(a0)],
          B = [r * Math.cos(a1), y, -r * Math.sin(a1)];
        addBeam(Ri, A, B, 0.09, 0.07, C.trim);
        addTube(Ri, [A, [A[0] * 1.05, y + 0.02, A[2] * 1.05], [A[0] * 1.1, y + 0.14, A[2] * 1.1]], 0.035, C.trim, 6, 6);
        addLathe(
          M,
          [
            [0.012, 0],
            [0.04, -0.05],
            [0.05, -0.13],
            [0, -0.13],
          ],
          8,
          A[0] * 1.03,
          y - 0.05,
          A[2] * 1.03,
          C.metal,
        );
      }
      y0 = keep;
      y += h;
      if (q < tiers - 1) {
        const rr = rN * 1.0,
          wall = R0 * 0.34;
        shell(
          Dr,
          [
            [rr, -0.05],
            [rr, wall],
          ],
          4,
          y,
          C.clad,
        );
        for (let i = 0; i < 4; i++) {
          const a = (2 * Math.PI * (i + 0.5)) / 4;
          addWire(Dr, [rr * Math.cos(a), y, rr * Math.sin(a)], [rr * Math.cos(a), y + wall, rr * Math.sin(a)], C.beam, 0.06, 6);
        }
        y += wall;
      }
    }
    top = y - 0.02;
  }
  if (t === 'observatory') {
    // a dome with a slot from its rim to past its top, shutters drawn aside, and the telescope looking out of it
    const gap = 0.17, skin = as(C.roof, 'metal-painted'), prof = arc(16, (q) => [R0 * Math.cos((q * Math.PI) / 2), R0 * Math.sin((q * Math.PI) / 2)]), wide = R0 * Math.sin(gap), lay = (list, c, inner) => addLathe(list, (inner ? [...prof].reverse().map(([r, h]) => [r - 0.08, h * 0.98]) : prof).map(([r, h]) => [Math.max(0.001, r), y0 + h]), 40, 0, 0, 0, c, gap, 2 * Math.PI - 2 * gap);
    lay(Sm, skin); lay(Sm, C.lining, 1); ringBand(R0 - 0.02, y0 - 0.1, 0.2, 0.12, C.trim);
    const path = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 0.62; return [Math.cos(a), Math.sin(a)]; });
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const [[z0, h0], [z1, h1]] = [path[i], path[i + 1]], r = R0 * 1.01; addBeam(S, [s * wide, y0 + h0 * r, z0 * r], [s * wide, y0 + h1 * r, z1 * r], 0.07, 0.16, C.trim); const g = new THREE.BufferGeometry(), x0 = s * wide * 1.02, x1 = s * wide * 2.3, k0 = R0 * 1.035, y = (x, h, z) => { const l = Math.hypot(x / R0, h, z) || 1; return [x / l, y0 + (h * k0) / l, (z * k0) / l]; }, A = y(x0, h0, z0), B = y(x1, h0, z0), D = y(x1, h1, z1), E = y(x0, h1, z1); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...A, ...B, ...D, ...A, ...D, ...E, ...A, ...D, ...B, ...A, ...E, ...D]), 3)); S.push({ g, c: shade(skin, 0.94) }); }
    const aim = [0, Math.sin(0.86), Math.cos(0.86)], at = (d) => [0, y0 + 0.2 + aim[1] * d, aim[2] * d - 0.1]; addWire(Sm, at(-0.75), at(R0 * 0.78), 0xeef1f0, R0 * 0.13, 20); addWire(Sm, at(R0 * 0.78), at(R0 * 0.92), 0x24282a, R0 * 0.142, 20); addWire(M, at(-1.05), at(-0.75), C.metal, R0 * 0.05, 12); addWire(Sm, [wide * 0.55, y0 + 0.5, 0], [wide * 0.55, y0 + 0.9 + R0 * 0.16, R0 * 0.2], 0xeef1f0, 0.05, 10); addCylinder(Sm, 0.22, 0.34, Math.max(0.5, y0 + 0.1), 16, 0, (y0 + 0.1) / 2, -0.1, C.stone);
    top = y0 + R0;
  }
  if (t === 'lantern') {
    // a low iron wall, storm panes in slanting bars, a great lens turning round the lamp, and a domed roof with its ventilator
    const g0 = p.drum, H = R0 * 1.5 * k, y1 = g0 + H, iron = covered('metalPanel', C.frame), at = (a, y, r = R0) => [Math.cos(a) * r, y, Math.sin(a) * r], step = (2 * Math.PI) / n;
    Dr.length = 0; G.length = 0; Sm.length = 0; addLathe(Sm, [[R0 - 0.1, 0], [R0 + 0.06, 0], [R0 + 0.06, 0.1], [R0 + 0.01, 0.14], [R0 + 0.01, g0 - 0.1], [R0 + 0.07, g0 - 0.06], [R0 + 0.07, g0], [R0 - 0.1, g0], [R0 - 0.1, 0]], 40, 0, 0, 0, iron); addLathe(Sm, [[0.001, -0.08], [R0 - 0.04, -0.08], [R0 - 0.04, 0], [0.001, 0]], 40, 0, 0, 0, shade(iron, 0.8)); for (let i = 0; i < n; i++) addBeam(S, at(i * step, 0.12, R0 + 0.02), at(i * step, g0 - 0.08, R0 + 0.02), 0.05, 0.03, C.frame);
    for (let i = 0; i < n; i++) { const a = i * step, b = a + step; for (let j = 0; j < 2; j++) { const h0 = g0 + (H * j) / 2, h1 = g0 + (H * (j + 1)) / 2, up = (i + j) % 2; addWire(M, at(up ? a : b, h0), at(up ? b : a, h1), C.frame, 0.022, 7); const q = new THREE.BufferGeometry(), [A, B, D, E] = [at(b, h0), at(a, h0), at(a, h1), at(b, h1)]; q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...A, ...B, ...D, ...A, ...D, ...E]), 3)); G.push({ g: q, c: C.glass }); } for (const h of [g0 + 0.02, g0 + H / 2, y1 - 0.02]) addWire(M, at(a, h), at(b, h), C.frame, 0.024, 7); }
    const cap = arc(14, (q) => [R0 * 1.14 * Math.cos((q * Math.PI) / 2) ** 0.9 + 0.001, R0 * 0.72 * Math.sin((q * Math.PI) / 2)]), roof = covered('metalPanel', C.roof); addLathe(Sm, [[R0 - 0.05, y1 - 0.02], [R0 * 1.14, y1 - 0.02], [R0 * 1.17, y1 + 0.03], [R0 * 1.17, y1 + 0.1], ...cap.map(([r, h]) => [r, y1 + 0.1 + h])], 40, 0, 0, 0, roof); for (let i = 0; i < n; i++) for (let j = 0; j < 12; j++) addWire(Ri, at(i * step, y1 + 0.11 + cap[j][1], cap[j][0]), at(i * step, y1 + 0.11 + cap[j + 1][1], cap[j + 1][0]), shade(roof, 0.92), 0.022, 6);
    const v = y1 + 0.08 + R0 * 0.72, w = R0 * 0.2; addLathe(Sm, [[w * 0.7, v - 0.1], [w * 0.7, v + w * 0.5], [w * 1.25, v + w * 0.6], [w * 1.2, v + w * 1.1], [w * 0.8, v + w * 1.75], [w * 0.2, v + w * 2.05], [0.001, v + w * 2.1]], 24, 0, 0, 0, roof); addRod(M, [0, v + w * 2, 0], [0, v + w * 2 + R0 * 0.6, 0], C.metal, 0.018, 7); addRod(M, [0, v + w * 2.4, 0], [0, v + w * 2.4, R0 * 0.42], C.metal, 0.012, 6); addExtrusion(M, [[-0.09, -0.06], [0.13, 0], [-0.09, 0.06]].map((q) => [q[0] * R0, q[1] * R0]), -0.006, 0.006, C.metal, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, v + w * 2.4, R0 * 0.42));
    // the lens: a barrel of prisms with four bull's-eyes, on its iron table
    const r = R0 * 0.5, m = g0 + H * 0.5, h = H * 0.36, prisms = [], glow = [], brass = as(0xb8923f, 'metal-brass'), ring = (y) => r * Math.sqrt(Math.max(0.16, 1 - (y / h) ** 2 * 0.72)), N = 13; for (let i = 0; i < N; i++) { const a = -h + (2 * h * i) / N, b = a + (2 * h) / N; prisms.push([ring(a), m + a], [ring((a + b) / 2) + r * 0.09, m + (a + b) / 2], [ring(b), m + b]); } const lens = pivot('lens', [0, 0, 0]), Gl = [], Bl = []; addLathe(Gl, prisms, 28, 0, 0, 0, 0xdff2ea); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, disc = []; addLathe(disc, [[r * 0.34, 0], [r * 0.3, 0.05], [r * 0.2, 0.06], [r * 0.18, 0.09], [0.001, 0.12]], 20, 0, 0, 0, 0xeafaf2); Gl.push(...moved(disc, new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)).setPosition(Math.cos(a) * r * 1.02, m, Math.sin(a) * r * 1.02))); for (let j = 0; j < 8; j++) { const q = (e) => at(a + Math.PI / 4, m + e, ring(e) + r * 0.12); addWire(Bl, q(-h + (2 * h * j) / 8), q(-h + (2 * h * (j + 1)) / 8), brass, 0.02, 6); } } for (const e of [-h, h]) addLathe(Bl, [[ring(e) * 0.8, m + e - 0.03], [ring(e) + 0.06, m + e - 0.03], [ring(e) + 0.06, m + e + 0.03], [ring(e) * 0.8, m + e + 0.03]], 28, 0, 0, 0, brass); addBlob(glow, r * 0.3, 2, 0, m, 0, 0xfff0c8, 0.8, 1.5, 0.8); addWire(Bl, [0, m - h - 0.03, 0], [0, m - r * 0.35, 0], brass, 0.03, 8);
    assemble(lens, [['prisms', Gl, GLASS], ['frame', Bl, METAL], ['lamp', glow, EMIT]], p.mergeForProduction); root.add(lens); addLathe(Sm, [[r * 0.9, -0.01], [r * 0.5, 0.12], [r * 0.4, m - h - 0.16], [r * 0.95, m - h - 0.06], [r * 0.95, m - h - 0.03], [0.001, m - h - 0.03]], 24, 0, 0, 0, as(0x47605a, 'metal-painted'));
    top = v + w * 2;
  }
  if (p.finial && t !== 'geodesic' && t !== 'observatory' && t !== 'lantern') orb(top - 0.03, Math.max(0.6, R0 * 0.42));
  assemble(
    root,
    [
      ['shell', S, MAT],
      ['ribs', Ri, MAT],
      ['drum', Dr, MAT],
      ['turned', Sm, SMOOTH],
      ['finial', M, METAL],
      ['glass', G, GLASS],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: R0 * 2, h: top, t: R0 * 2 };
  return root;
}
