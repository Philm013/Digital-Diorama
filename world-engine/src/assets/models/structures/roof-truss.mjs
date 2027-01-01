/*
 * Truss Set: twelve truss and frame types in timber or steel, repeated along a bay with purlins. Members are laid out
 * from real node positions at any span.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addBlob, addCylinder, assemble, BASE, bindPart, box, COLORWAYS, MAT, METAL, span, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'roof-truss',
  name: 'Truss Set',
  category: 'Structure',
  summary:
    'Twelve truss and frame types in timber or steel, repeated along a bay with purlins. Members are laid out from real node positions at any span.',
};
export const VARIANTS = {
  'king-post': { label: 'King post', params: {} },
  'queen-post': { label: 'Queen post', params: { type: 'queenPost', span: 8 } },
  fink: { label: 'Fink', params: { type: 'fink', span: 8, material: 'lumber', count: 5, spacing: 0.9 } },
  howe: { label: 'Howe', params: { type: 'howe', span: 9 } },
  'pratt-steel': { label: 'Pratt, steel', params: { type: 'pratt', span: 12, material: 'steel', colorway: 'monochrome' } },
  'warren-flat': { label: 'Warren flat', params: { type: 'warren', span: 12, material: 'steel', colorway: 'industrial-loft' } },
  scissor: { label: 'Scissor', params: { type: 'scissor', span: 7, rise: 2.6 } },
  bowstring: { label: 'Bowstring', params: { type: 'bowstring', span: 12, material: 'steel', colorway: 'coastal' } },
  hammerbeam: { label: 'Hammerbeam', params: { type: 'hammerbeam', span: 9, rise: 5, colorway: 'cottage' } },
  'portal-frame': {
    label: 'Portal frame',
    params: { type: 'portal', span: 12, rise: 1.8, material: 'steel', postHeight: 4.5, spacing: 4, colorway: 'monochrome' },
  },
  'glulam-arch': { label: 'Glulam arch', params: { type: 'arch', span: 12, rise: 5, spacing: 3 } },
  cruck: { label: 'Cruck frame', params: { type: 'cruck', span: 7, rise: 5.5, spacing: 2.5, colorway: 'cottage' } },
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
    default: 'kingPost',
    options: ['kingPost', 'queenPost', 'fink', 'howe', 'pratt', 'warren', 'scissor', 'bowstring', 'hammerbeam', 'portal', 'arch', 'cruck'],
    label: 'Type',
    affects: 'geometry',
    describe: 'Type.',
  },
  material: {
    type: 'choice',
    default: 'timber',
    options: ['timber', 'lumber', 'steel'],
    label: 'Material',
    affects: 'geometry',
    describe: 'Material.',
  },
  span: { type: 'range', default: 6, min: 2, max: 24, step: 0.5, label: 'Span (m)', affects: 'geometry', describe: 'Span (m).' },
  rise: { type: 'range', default: 2.2, min: 0.6, max: 10, step: 0.1, label: 'Rise (m)', affects: 'geometry', describe: 'Rise (m).' },
  count: { type: 'range', default: 3, min: 1, max: 12, step: 1, label: 'Count', affects: 'geometry', describe: 'Count.' },
  spacing: {
    type: 'range',
    default: 1.8,
    min: 0.4,
    max: 6,
    step: 0.1,
    label: 'Spacing (m)',
    affects: 'geometry',
    describe: 'Spacing (m).',
  },
  postHeight: {
    type: 'range',
    default: 0,
    min: 0,
    max: 10,
    step: 0.25,
    label: 'Post Height (m)',
    affects: 'geometry',
    describe: 'Adds supporting posts below the truss.',
  },
  purlins: { type: 'toggle', default: true, label: 'Purlins', affects: 'geometry', describe: 'Purlins.' },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
  metal: {
    type: 'color',
    default: BASE.metal,
    label: 'Metal',
    affects: 'colors',
    describe: 'Metal colour. Leave unset to follow the colorway.',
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
};
export const rig = {};
export const detach = ['members', 'plates', 'purlins', 'posts'];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const S = p.span,
    s2 = S / 2,
    H = p.rise,
    Y = p.type === 'portal' ? Math.max(2, p.postHeight) : p.postHeight,
    st = p.material === 'steel',
    A = [],
    Pl = [],
    Pu = [],
    Po = [],
    c = st ? C.metal : C.beam,
    big = p.material === 'lumber' ? [0.045, 0.14] : st ? [0.11, 0.11] : [0.2, 0.22],
    web = p.material === 'lumber' ? [0.045, 0.09] : st ? [0.07, 0.07] : [0.16, 0.16],
    t = p.type;
  const mem = [],
    nodes = [],
    N = (x, y) => [x, Y + y];
  const m = (a, b, w = web) => mem.push([a, b, w]);
  const joint = q => nodes.push(q);
  const chord = pts => {
    for (let i = 0; i < pts.length - 1; i++) m(pts[i], pts[i + 1], big);
  };
  let slopeLine = [N(-s2, 0), N(0, H), N(s2, 0)];
  const at = x => H * (1 - Math.abs(x) / s2);
  if (['kingPost', 'queenPost', 'fink', 'howe', 'pratt'].includes(t)) {
    chord([N(-s2, 0), N(0, H)]);
    chord([N(s2, 0), N(0, H)]);
    m(N(-s2, 0), N(s2, 0), big);
  }
  if (t === 'kingPost') {
    m(N(0, 0), N(0, H));
    for (const s of [-1, 1]) m(N(0, H * 0.14), N(s * s2 * 0.5, at(s2 * 0.5)));
    joint(N(0, 0));
    joint(N(0, H));
  }
  if (t === 'queenPost') {
    const x = s2 * 0.38;
    for (const s of [-1, 1]) {
      m(N(s * x, 0), N(s * x, at(x)));
      m(N(s * x, 0.12), N(s * s2 * 0.68, at(s2 * 0.68)));
      joint(N(s * x, 0));
    }
    m(N(-x, at(x) - 0.12), N(x, at(x) - 0.12));
    joint(N(0, H));
  }
  if (t === 'fink')
    for (const s of [-1, 1]) {
      m(N((s * s2) / 3, 0), N(s * s2 * 0.5, at(s2 * 0.5)));
      m(N((s * s2) / 3, 0), N(0, H));
      joint(N((s * s2) / 3, 0));
      joint(N((s * s2) / 2, at(s2 / 2)));
    }
  if (t === 'howe' || t === 'pratt') {
    const n = Math.max(2, Math.round(s2 / 1.5)),
      x = i => (s2 * i) / n;
    m(N(0, 0), N(0, H));
    for (const s of [-1, 1])
      for (let i = 1; i < n; i++) {
        m(N(s * x(i), 0), N(s * x(i), at(x(i))));
        t === 'howe' ? m(N(s * x(i), at(x(i))), N(s * x(i - 1), 0)) : m(N(s * x(i), 0), N(s * x(i - 1), at(x(i - 1))));
        joint(N(s * x(i), 0));
        joint(N(s * x(i), at(x(i))));
      }
    joint(N(0, 0));
  }
  if (t === 'warren') {
    const h = Math.min(H, S / 7),
      n = Math.max(2, Math.round(S / (h * 1.5))),
      x = i => -s2 + (S * i) / n;
    m(N(-s2, h), N(s2, h), big);
    m(N(x(0.5), 0), N(x(n - 0.5), 0), big);
    for (let i = 0; i < n; i++) {
      m(N(x(i), h), N(x(i + 0.5), 0));
      m(N(x(i + 0.5), 0), N(x(i + 1), h));
      joint(N(x(i + 0.5), 0));
      joint(N(x(i), h));
    }
    joint(N(s2, h));
    slopeLine = [N(-s2, h), N(s2, h)];
  }
  if (t === 'scissor') {
    chord([N(-s2, 0), N(0, H)]);
    chord([N(s2, 0), N(0, H)]);
    const y = H * 0.42;
    for (const s of [-1, 1]) {
      m(N(s * s2, 0), N(-s * s2 * 0.42, at(s2 * 0.42)), web);
    }
    m(N(0, y * 0.72), N(0, H));
    joint(N(0, y * 0.72));
    joint(N(0, H));
  }
  if (t === 'bowstring') {
    const n = Math.max(4, Math.round(S / 1.3) * 1),
      h = Math.min(H, S / 5),
      y = x => h * (1 - (x / s2) ** 2) + 0.0,
      x = i => -s2 + (S * i) / n,
      pts = Array.from({ length: n + 1 }, (_, i) => N(x(i), y(x(i))));
    chord(pts);
    m(N(-s2, 0), N(s2, 0), big);
    for (let i = 1; i < n; i++) {
      m(N(x(i), 0), pts[i]);
      joint(pts[i]);
      if (i < n - 1) i < n / 2 ? m(N(x(i + 1), 0), pts[i]) : m(N(x(i), 0), pts[i + 1]);
    }
    slopeLine = pts;
  }
  if (t === 'portal') {
    chord([N(-s2, 0), N(0, H)]);
    chord([N(s2, 0), N(0, H)]);
    for (const s of [-1, 1]) {
      const k = 0.18;
      m(N(s * s2, -0.6), N(s * s2 * (1 - k), H * k - 0.06), big);
    }
    joint(N(0, H));
  }
  const turned = []; // where a post ends below its beam in a turned ball
  if (t === 'hammerbeam') {
    chord([N(-s2, 0), N(0, H)]);
    chord([N(s2, 0), N(0, H)]);
    const hx = s2 * 0.5;
    for (const s of [-1, 1]) {
      m(N(s * s2, 0.05), N(s * hx, 0.05), big);
      m(N(s * hx, -0.12), N(s * hx, at(hx)), web);
      m(N(s * s2, -1.5), N(s * s2, 0), web);
      const arc = (cx, cy, rx, ry, a0, a1) => {
        for (let i = 0; i < 8; i++) {
          const q = k => {
            const a = a0 + ((a1 - a0) * k) / 8;
            return N(cx + s * rx * Math.cos(a), cy + ry * Math.sin(a));
          };
          m(q(i), q(i + 1), [0.14, 0.14]);
        }
      };
      arc(hx, -1.45, s2 - hx, 1.45, 0, Math.PI / 2);
      arc(0, 0.1, hx, H * 0.58 - 0.1, 0, Math.PI / 2);
      turned.push(s * hx);
    }
    m(N(-s2 * 0.4, at(s2 * 0.4)), N(s2 * 0.4, at(s2 * 0.4)), web);
    m(N(0, H * 0.58), N(0, H), web);
  }
  if (t === 'arch') {
    const n = 18,
      pts = Array.from({ length: n + 1 }, (_, i) => {
        const a = (Math.PI * i) / n;
        return N(-s2 * Math.cos(a), H * Math.sin(a));
      });
    for (let i = 0; i < n; i++) mem.push([pts[i], pts[i + 1], [0.32, 0.18]]);
    slopeLine = pts;
  }
  if (t === 'cruck') {
    for (const s of [-1, 1]) {
      const pts = Array.from({ length: 11 }, (_, i) => {
        const k = i / 10;
        return N(s * s2 * (1 - k) * (1 + 0.42 * Math.sin(k * Math.PI)) * 0.96, H * k);
      });
      for (let i = 0; i < 10; i++) mem.push([pts[i], pts[i + 1], [0.28 - i * 0.009, 0.2]]);
      m(N(s * s2 * 1.02, H * 0.42), N(0, H + 0.12), web);
    }
    const y = H * 0.55;
    m(N(-s2 * 0.62, y), N(s2 * 0.62, y), web);
    m(N(-s2, H * 0.36), N(s2, H * 0.36), big);
    slopeLine = [N(-s2 * 1.02, H * 0.42), N(0, H + 0.12), N(s2 * 1.02, H * 0.42)];
  }
  const L = (p.count - 1) * p.spacing,
    from = Pl.length;
  for (let k = 0; k < p.count; k++) {
    const z = -L / 2 + k * p.spacing;
    for (const x of turned) addBlob(Pl, 0.13, 1, x, Y - 0.2, z, C.trim);
    for (const [a, b, w] of mem) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        e = Math.min(0.06, l * 0.05),
        ux = ((b[0] - a[0]) / l) * e,
        uy = ((b[1] - a[1]) / l) * e,
        p0 = [a[0] - ux, a[1] - uy, z],
        p1 = [b[0] + ux, b[1] + uy, z];
      if (st && w === big) {
        const d = w[0];
        addBeam(A, p0, p1, 0.012, d * 1.3, c);
        const nx = (-(b[1] - a[1]) / l) * d,
          ny = ((b[0] - a[0]) / l) * d;
        for (const s of [-1, 1]) addBeam(A, [p0[0] + nx * s, p0[1] + ny * s, z], [p1[0] + nx * s, p1[1] + ny * s, z], 0.02, d * 1.5, c);
        addBeam(A, p0, p1, d * 2, 0.012, c);
      } else addBeam(A, p0, p1, w[0], w[1], c);
    }
    for (const [x, y] of nodes) {
      if (st) A.push({ g: new THREE.CylinderGeometry(0.17, 0.17, 0.03, 6).rotateX(Math.PI / 2).translate(x, y, z), c });
      else if (p.material === 'lumber')
        for (const s of [-1, 1])
          span(Pl, x - 0.11, x + 0.11, y - 0.07, y + 0.07, z + (s > 0 ? 0.045 : -0.052), z + (s > 0 ? 0.052 : -0.045), C.metal);
      else
        for (const s of [-1, 1])
          for (const d of [-0.05, 0.05]) addCylinder(Pl, 0.018, 0.018, 0.03, 6, x + d, y, z + s * 0.12, C.metal, Math.PI / 2);
    }
    if (k && Pl.length === from) void 0;
    if (Y > 0)
      for (const s of [-1, 1]) {
        const x = s * (s2 - (t === 'portal' ? 0 : 0.08));
        if (st) {
          span(Po, x - 0.13, x + 0.13, 0, Y, z - 0.008, z + 0.008, c);
          for (const e of [-0.13, 0.115]) span(Po, x + e, x + e + 0.015, 0, Y, z - 0.1, z + 0.1, c);
        } else {
          span(Po, x - 0.1, x + 0.1, 0, Y, z - 0.1, z + 0.1, c);
          if (t !== 'hammerbeam') addBeam(Po, [x, Y - 0.8, z], [x - s * 0.8, Y - 0.02, z], 0.12, 0.12, c);
        }
        span(Po, x - 0.2, x + 0.2, 0, 0.05, z - 0.18, z + 0.18, C.stone);
      }
  }
  if (p.purlins && p.count > 1) {
    const lens = slopeLine.slice(1).map((b, i) => Math.hypot(b[0] - slopeLine[i][0], b[1] - slopeLine[i][1])),
      total = lens.reduce((a, b) => a + b, 0),
      n = Math.max(2, Math.round(total / 1.1));
    for (let i = 0; i <= n; i++) {
      let d = (total * i) / n,
        k = 0;
      while (k < lens.length - 1 && d > lens[k]) d -= lens[k++];
      const a = slopeLine[k],
        b = slopeLine[k + 1],
        q = Math.min(1, d / lens[k]),
        nx = -(b[1] - a[1]) / lens[k],
        ny = (b[0] - a[0]) / lens[k],
        o = (t === 'arch' ? 0.16 : t === 'cruck' ? 0.08 : big[0] / (st ? 1 : 2)) + 0.055,
        x = a[0] + (b[0] - a[0]) * q + nx * o,
        y = a[1] + (b[1] - a[1]) * q + ny * o;
      Pu.push({
        g: box(0.07, 0.11, L + 0.4)
          .rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]))
          .translate(x, y, 0),
        c: C.trim,
      });
    }
  }
  const met = st ? METAL : MAT;
  assemble(
    root,
    [
      ['members', A, met],
      ['plates', Pl, METAL],
      ['purlins', Pu, MAT],
      ['posts', Po, met],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: S, h: Y + H, t: L };
  return root;
}
