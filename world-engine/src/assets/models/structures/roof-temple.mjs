/*
 * Temple Roof: the wide roofs of the temples, halls and gates of the east. Their slopes hollow as they come down, the eaves
 * rise towards the corners, round ribs of tile run down them, and rafters carry them far out over the walls.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addBlob, addSheet, addTube, addWire, assemble, BASE, bindPart, CLADDINGS, COLORWAYS, core, covered, least, MASONRY, MAT, METAL, NOW, round, shade, skin, SMOOTH, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'roof-temple', name: 'Temple Roof', category: 'Roofs', summary: 'A wide roof with hollow slopes and rising corners, ribbed with round tiles, for temples, halls, gates and pagodas.' };
export const VARIANTS = {
  hall: { label: 'Hip-and-gable hall', params: {} }, hip: { label: 'Hipped hall', params: { form: 'hip', width: 9, depth: 6 } }, pavilion: { label: 'Pavilion', params: { form: 'hip', width: 4, depth: 4, pitch: 40, hollow: 1, lift: 1 } },
  storey: { label: 'Storey of a pagoda', params: { form: 'hip', width: 5, depth: 5, open: 4.2, pitch: 26 } }, bark: { label: 'Bark shingles', params: { covering: 'shingle', form: 'gable', colorway: 'forest-cabin', ornament: false } }, copper: { label: 'Copper roof', params: { covering: 'copper', roof: '#6f9a86' } },
};
const range = (label, def, min, max, step, describe) => ({ type: 'range', default: def, min, max, step, label, affects: 'geometry', describe }), toggle = (label, def, describe) => ({ type: 'toggle', default: def, label, affects: 'geometry', describe });
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: toggle('Merge for Production', true, 'On: one mesh per material. Off: named layers of individually selectable meshes.'),
  colorway: { type: 'choice', default: 'heritage-brick', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  form: { type: 'choice', default: 'hipGable', options: ['hipGable', 'hip', 'gable'], label: 'Form', affects: 'geometry', describe: 'A gable standing on a hipped skirt, four slopes, or two.' },
  covering: { type: 'choice', default: 'tile', options: ['tile', 'shingle', 'thatch', 'copper'], label: 'Covering', affects: 'geometry', describe: 'Round and flat tiles, bark shingles, thatch or copper sheets.' },
  width: range('Width (m)', 6, 1, 24, 0.1, 'Of the walls below, along the ridge.'), depth: range('Depth (m)', 5, 1, 20, 0.1, 'Of the walls below, across the ridge.'), pitch: range('Pitch (°)', 34, 12, 65, 1, 'The slope from the eaves to the ridge as a whole.'), overhang: range('Overhang (m)', 1.2, 0.2, 2.6, 0.05, 'How far the eaves stand out from the walls.'),
  hollow: range('Hollow', 0.7, 0, 1, 0.05, 'How much the slopes flatten towards the eaves.'), lift: range('Corner Rise', 0.6, 0, 1, 0.05, 'How much the eaves rise towards the corners.'), open: range('Open Middle (m)', 0, 0, 20, 0.1, 'Hip form only. Leaves the middle open for the storey above; measured along the shorter side.'),
  rafters: toggle('Rafters', true, 'Rafters under the eaves.'), ornament: toggle('Ridge Ends', true, 'Curled tiles at the ends of the ridge.'), gableCladding: { type: 'choice', default: 'stucco', options: CLADDINGS, label: 'Gable Cladding', affects: 'geometry', describe: 'What the gables are filled with.' },
  roof: zone('roof', 'Roof'), beam: zone('beam', 'Rafters'), trim: zone('trim', 'Boards'), clad: zone('clad', 'Gables'), lining: zone('lining', 'Underside'), metal: zone('metal', 'Metal'),
};
export const rig = {};
export const detach = ['covering', 'ribs', 'underside', 'rafters', 'gables', 'ridges'];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), W = p.width, D = p.depth, oh = p.overhang, gable = p.form === 'gable', Co = [], Rib = [], Un = [], Ra = [], Ga = [], Ri = [], M = [];
  root.name = meta.id;
  const xe = gable ? W / 2 + Math.min(oh, 0.9) : W / 2 + oh, ze = D / 2 + oh, small = gable ? ze : Math.min(xe, ze), open = p.form === 'hip' ? Math.min(p.open / 2, small - 0.3) : 0, run = small - open, rise = Math.tan((p.pitch * Math.PI) / 180) * run, straw = p.covering === 'thatch', th = straw ? 0.3 : 0.1;
  const f = (t) => t - p.hollow * 0.55 * t * (1 - t), y0 = th + 0.03 - rise * f(oh / run), up = p.lift * 0.62 * Math.min(1, small / 3.4), reach = small * 0.85 + 0.6;
  /** how far a point `d` metres along from a corner is lifted */
  const corner = (d) => up * Math.max(0, 1 - d / reach) ** 2.3, Y = (t, d) => y0 + rise * f(t) + corner(d) * (1 - t) ** 1.6;
  // the ends of a hip-and-gable roof are hipped up to `cut`; above that stand its gables
  const cut = p.form === 'hipGable' ? Math.min(0.52, (xe - 0.5) / run) : gable ? 0 : 1, verge = 0.38, wide = (t, L) => (gable ? L + 0.0 : t <= cut ? L - run * t : L - run * cut + verge);
  /** a point of the slope that faces +z (`L` half its eaves, `out` how far they are from the middle), at `x` along it and `t` up it */
  const on = (L, out, x, t, drop = 0) => { const h = wide(t, L), d = Math.max(0, h - Math.abs(x)), e = corner(d) * (1 - t) ** 1.6 * 0.4; return [x + Math.sign(x) * e * Math.max(0, 1 - d / 0.8), Y(t, d) - drop, out - run * t + e]; };
  const turns = [[0, xe, ze, 1], [Math.PI, xe, ze, 1], ...(gable ? [] : [[Math.PI / 2, ze, xe, 0], [-Math.PI / 2, ze, xe, 0]])], nt = Math.max(4, round(10)), ns = Math.max(6, round(18));
  const cover = covered({ tile: 'slate', shingle: 'shingle', thatch: 'thatch', copper: 'metalPanel' }[p.covering], C.roof), clay = p.covering === 'copper' ? cover : C.roof2, under = covered('floorBoards', C.lining);
  const spin = (list, from, a) => { const m = new THREE.Matrix4().makeRotationY(a); for (let i = from; i < list.length; i++) list[i].g.applyMatrix4(m); };
  for (const [a, L, out, main] of turns) {
    const from = [Co, Rib, Un, Ra].map((l) => l.length), tops = main ? (cut > 0 && cut < 1 ? [[0, cut], [cut, 1]] : [[0, 1]]) : [[0, Math.min(1, cut)]];
    for (const [t0, t1] of tops) {
      const n = Math.max(3, Math.round(nt * (t1 - t0))), half = (t) => (t0 > 0 ? wide(1, L) : t1 < 1 || cut >= 1 ? L - run * t : wide(t, L)), rows = (drop) => Array.from({ length: n + 1 }, (_, j) => { const t = t0 + ((t1 - t0) * j) / n, h = half(t); return Array.from({ length: ns * 2 + 1 }, (_, i) => { const u = i / ns - 1, s = Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.5); return on(L, out, s * h, t, drop); }); });
      const upper = rows(0), lower = rows(th); addSheet(Co, upper, cover, (q, i, j, v) => [q[0], v]); addSheet(Un, lower.map((r) => [...r].reverse()), under, (q, i, j, v) => [q[0], v]);
      if (!t0) addSheet(straw ? Co : Un, [lower[0], upper[0]], straw ? cover : C.trim); // the edge of the eaves
      if (t0 || gable) for (const s of [0, 1]) { const e = [upper, lower].map((g) => g.map((r) => r[s ? ns * 2 : 0])); addSheet(Un, s ? [e[1], e[0]].map((r) => [...r]) : [e[0], e[1]], C.trim); }
    }
    // ribs of round tiles, and the discs that close them along the eaves
    const far = NOW.detail === 'far', every = p.covering === 'tile' ? (far ? 0.45 : 0.3) : p.covering === 'copper' ? 0.5 : 0, r = p.covering === 'tile' ? (far ? 0.085 : 0.062) : 0.018;
    if (every && least() < 0.07) for (let k = -Math.floor((L - 0.12) / every); k <= Math.floor((L - 0.12) / every); k++) {
      const x = k * every, end = main && Math.abs(x) <= wide(1, L) - 0.04 && (gable || p.form === 'hipGable') ? 1 : Math.min(main ? 1 : cut, (L - Math.abs(x)) / run) - 0.01, m = Math.max(2, Math.round(nt * (far ? 0.5 : 0.8) * end)), line = Array.from({ length: m + 1 }, (_, i) => on(L, out, x, (end * i) / m)); if (end < 0.05) continue;
      const seg = far ? 2 : Math.max(2, round(5)), rows = Array.from({ length: seg + 1 }, (_, q) => { const b = (q / seg) * Math.PI; return line.map((c, i) => { const A = line[Math.max(0, i - 1)], B = line[Math.min(m, i + 1)], l = Math.hypot(B[1] - A[1], B[2] - A[2]) || 1; return [c[0] + Math.cos(b) * r, c[1] + (Math.sin(b) * r * (A[2] - B[2])) / l, c[2] + (Math.sin(b) * r * (B[1] - A[1])) / l]; }); }); addSheet(Rib, rows, shade(clay, 0.94 + ((k * 7) & 3) * 0.04));
      if (p.covering === 'tile' && least() < 0.02) addWire(Rib, [line[0][0], line[0][1] - 0.012, line[0][2] - 0.02], [line[0][0], line[0][1] - 0.012, line[0][2] + 0.035], shade(clay, 0.85), 0.072, 10);
    }
    if (p.rafters) { const n = Math.floor((L * 2 - 0.3) / 0.36), hold = Math.min(cut || 1, (oh + 0.25) / run); for (let i = 0; i <= n; i++) { const x = -L + 0.15 + ((L * 2 - 0.3) * i) / n, t = Math.min(hold, gable ? 1 : (L - Math.abs(x)) / run); if (t < 0.06) continue; addBeam(Ra, on(L, out - 0.05, x, 0.02, th + 0.055), on(L, out - 0.02, x, t, th + 0.055), 0.075, 0.1, C.beam); } }
    [Co, Rib, Un, Ra].forEach((l, i) => spin(l, from[i], a));
  }
  // the ridges: courses of flat tiles under a round one, the end of each turned up
  const ridge = (pts, w, h, curl) => { if (straw) { addTube(Rib, pts, 0.2, shade(cover, 0.8), 16, 8); return; } for (let i = 0; i < pts.length - 1; i++) addBeam(Ri, [pts[i][0], pts[i][1] + h * 0.35, pts[i][2]], [pts[i + 1][0], pts[i + 1][1] + h * 0.35, pts[i + 1][2]], h, w, shade(clay, i & 1 ? 0.95 : 0.9)); addTube(Rib, pts.map(([x, y, z]) => [x, y + h * 0.85, z]), w * 0.46, clay, pts.length * 2, 8); if (curl) for (const e of curl === 2 ? [0, 1] : [0]) { const a = e ? pts.at(-1) : pts[0], b = e ? pts.at(-2) : pts[1], l = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1, ux = (a[0] - b[0]) / l, uz = (a[2] - b[2]) / l, k = curl === 2 ? 1 : 0.55, at = (s, v) => [a[0] + ux * s * k, a[1] + h * 0.5 + v * k, a[2] + uz * s * k]; addTube(Rib, [at(-0.2, 0.05), at(0.08, 0.12), at(0.2, 0.36), at(0.06, 0.6), at(-0.12, 0.62)], 0.085 * k + 0.02, shade(clay, 0.8), 14, 8); addBlob(Rib, 0.1 * k + 0.02, 1, ...at(-0.14, 0.6), shade(clay, 0.8)); } };
  const top = Y(1, 9), N = Math.max(4, round(10)), curl = p.ornament && !straw;
  if (open) { const x = xe - run, z = ze - run; for (const [a, b] of [[[x, z], [-x, z]], [[x, -z], [-x, -z]], [[x, z], [x, -z]], [[-x, z], [-x, -z]]]) addBeam(Ri, [a[0], top + 0.05, a[1]], [b[0], top + 0.05, b[1]], 0.16, 0.16, shade(clay, 0.92)); }
  else { const e = gable ? xe - 0.06 : cut < 1 ? wide(1, xe) - 0.06 : Math.max(0, xe - run), z = gable || cut < 1 || ze <= xe ? 0 : ze - run, bow = (u) => top + 0.02 + 0.16 * p.lift * Math.abs(u) ** 3; if (e > 0.2) ridge(Array.from({ length: N + 1 }, (_, i) => { const u = (i / N) * 2 - 1; return [u * e, bow(u), 0]; }), 0.2, 0.3, curl ? 2 : 0); else if (z > 0.2) ridge(Array.from({ length: N + 1 }, (_, i) => { const u = (i / N) * 2 - 1; return [0, bow(u), u * z]; }), 0.2, 0.3, curl ? 2 : 0); else { addBlob(M, 0.16, 2, 0, top + 0.62, 0, C.metal, 1, 1.2, 1); addWire(M, [0, top + 0.7, 0], [0, top + 1.15, 0], C.metal, 0.03, 8); addTube(Rib, [[0, top - 0.02, 0], [0, top + 0.5, 0]], 0.12, clay, 2, 10); } }
  if (!gable) for (const sx of [1, -1]) for (const sz of [1, -1]) { const last = Math.min(1, cut); ridge(Array.from({ length: N + 1 }, (_, i) => { const t = 0.015 + (last - 0.015) * (i / N), q = on(xe, ze, xe - run * t, t); return [sx * q[0], q[1] + 0.02, sz * q[2]]; }), 0.15, 0.17, curl ? 1 : 0); const a = on(xe, ze, xe - run * 0.02, 0.02, th + 0.12), t = Math.min(last, (oh + 0.2) / run), b = on(xe, ze, xe - run * t, t, th + 0.12); if (p.rafters) addBeam(Ra, [sx * a[0], a[1], sz * a[2]], [sx * b[0], b[1], sz * b[2]], 0.16, 0.18, C.beam); }
  // the gables: filled under the hollow slopes, with boards along them
  if (gable || cut < 1) {
    const t0 = gable ? oh / run : cut, x = gable ? W / 2 - 0.1 : xe - run * cut - 0.02, n = 6, base = gable ? 0 : Y(cut, 9) - 0.05, strips = []; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = t0 + ((1 - t0) * i) / n, b = t0 + ((1 - t0) * (i + 1)) / n, za = s * (ze - run * a), zb = s * (ze - run * b), ha = Math.max(base + 0.01, Y(a, 9) - th - 0.01), hb = Y(b, 9) - th - 0.01; strips.push(s < 0 ? [[za, base], [zb, base], [zb, hb], [za, ha]] : [[zb, base], [za, base], [za, ha], [zb, hb]]); }
    for (const s of [-1, 1]) { const g = [], k = []; core(g, strips, [], -0.06, 0, MASONRY.has(p.gableCladding) ? C.mortar : C.reveal); skin(g, p.gableCladding, 1, 0, strips, [], [C.clad, C.clad2, C.clad3, C.trim], 1, 2); skin(g, 'plaster', -1, -0.06, strips, [], [C.lining, C.lining2, C.lining3, C.trim], 1, 1); const m = new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(s * x, 0, 0); for (const q of g) { q.g.applyMatrix4(m); k.push(q); } Ga.push(...k); const v = gable ? xe - 0.03 : wide(1, xe) - 0.03; for (const side of [-1, 1]) for (let i = 0; i < 8; i++) { const a = t0 * (gable ? 0.05 : 1) + ((1 - t0 * (gable ? 0.05 : 1)) * i) / 8, b = t0 * (gable ? 0.05 : 1) + ((1 - t0 * (gable ? 0.05 : 1)) * (i + 1)) / 8; addBeam(Ra, [s * v, Y(a, 9) - th * 0.6 - 0.08, side * (ze - run * a)], [s * v, Y(b, 9) - th * 0.6 - 0.08, side * (ze - run * b)], 0.24, 0.05, C.trim); } addBlob(Ra, 0.13, 1, s * (v + 0.02), top - th - 0.36, 0, C.trim, 0.3, 1.3, 1); const w = Math.max(0.4, (ze - run * t0) * 0.62); if (!gable) { addBeam(Ra, [s * (x + 0.04), base + (top - base) * 0.34, -w], [s * (x + 0.04), base + (top - base) * 0.34, w], 0.16, 0.1, C.beam); addBeam(Ra, [s * (x + 0.04), base + (top - base) * 0.34, 0], [s * (x + 0.04), top - th - 0.1, 0], 0.14, 0.1, C.beam); } }
  }
  assemble(root, [['covering', Co, SMOOTH], ['ribs', Rib, SMOOTH], ['underside', Un, SMOOTH], ['rafters', Ra, MAT], ['gables', Ga, MAT], ['ridges', Ri, MAT], ['finial', M, METAL]], p.mergeForProduction);
  root.userData.part = meta.id; root.userData.params = { ...userParams }; root.userData.footprint = { w: W, d: D, h: top + 0.4 };
  return root;
}
