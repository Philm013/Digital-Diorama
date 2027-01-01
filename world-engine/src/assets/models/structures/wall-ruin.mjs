/*
 * Ruined Wall: what is left of an old wall. Its top is broken away, its rubble core is laid bare, the arches of its
 * windows stand or gape, and stones, moss and ivy lie over what has fallen.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, as, assemble, BASE, bindPart, boundsOf, CLADDINGS, COLORWAYS, core, covered, insetPoly, MAT, NOW, openingPoly, prism, rng, shade, skin, SMOOTH, zonesFor } from './kit.mjs';
import { addClimber, addSprigs } from './lib/green.mjs';
import { addRock } from './yard-props.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'wall-ruin', name: 'Ruined Wall', category: 'Exterior Walls', summary: 'What is left of an old wall: broken along its top, its core laid bare, with the arches of its windows still standing and ivy over it.' };
export const VARIANTS = {
  abbey: { label: 'Abbey wall', params: {} }, corner: { label: 'Fallen corner', params: { opening: 'none', fall: 'right', width: 4, height: 3.6, cladding: 'rubble' } }, window: { label: 'Great window', params: { count: 1, width: 6, height: 7, openingWidth: 3, openingHeight: 5, sill: 1.2, decay: 0.2, fall: 'both', tracery: true } },
  arches: { label: 'Broken arcade', params: { opening: 'roundArch', count: 3, sill: 0, openingWidth: 1.8, openingHeight: 3.2, width: 9, height: 4.6, fall: 'middle' } }, stub: { label: 'Footing', params: { opening: 'none', height: 1, decay: 0.7, thickness: 0.9, cladding: 'rubble' } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
const range = (label, def, min, max, step, describe) => ({ type: 'range', default: def, min, max, step, label, affects: 'geometry', describe });
export const params = {
  colorway: { type: 'choice', default: 'limestone', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  cladding: { type: 'choice', default: 'ashlar', options: CLADDINGS, label: 'Facing', affects: 'geometry', describe: 'What its faces are laid with.' },
  opening: { type: 'choice', default: 'pointedArch', options: ['none', 'pointedArch', 'roundArch', 'segmentalArch', 'rect'], label: 'Openings', affects: 'geometry', describe: 'The shape of its windows and arches.' },
  fall: { type: 'choice', default: 'right', options: ['left', 'right', 'both', 'middle', 'even'], label: 'Fallen side', affects: 'geometry', describe: 'Where most of it has come down.' },
  tracery: { type: 'toggle', default: false, label: 'Tracery', affects: 'geometry', describe: 'Stone bars left in the windows.' },
  width: range('Width (m)', 6, 1.5, 16, 0.1, 'Along the wall.'), height: range('Height (m)', 4.5, 0.6, 12, 0.1, 'Where it still stands highest.'), thickness: range('Thickness (m)', 0.7, 0.4, 2, 0.05, 'Through the wall.'),
  count: range('Openings', 2, 1, 6, 1, 'How many windows or arches.'), sill: range('Sill (m)', 1.1, 0, 5, 0.1, 'Where they begin; 0 for a doorway or an arcade.'), openingWidth: range('Opening width (m)', 1.2, 0.4, 5, 0.1, 'Of each.'), openingHeight: range('Opening height (m)', 2.5, 0.8, 9, 0.1, 'Of each, to the top of its arch.'),
  decay: range('Decay', 0.5, 0, 1, 0.05, 'How much has come down.'), ivy: range('Ivy', 0.5, 0, 1, 0.1, 'How much of it is overgrown.'), rubble: range('Fallen stones', 0.5, 0, 1, 0.1, 'How many lie at its foot.'), seed: range('Seed', 1, 1, 50, 1, 'Another wall of the same kind.'),
  clad: zone('clad', 'Facing'), trim: zone('trim', 'Dressed stone'), stone: zone('stone', 'Core'),
};
export const rig = {};
export const detach = [];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

/** how far it is from (x, y) to the edge of an outline, in the direction (u, v) */
function reach(outline, x, y, u, v) {
  let far = Infinity;
  outline.forEach((c, i) => { const d = outline[(i + 1) % outline.length], ex = d[0] - c[0], ey = d[1] - c[1], k = u * ey - v * ex, t = ((c[0] - x) * ey - (c[1] - y) * ex) / k, s = ((c[0] - x) * v - (c[1] - y) * u) / k; if (t > 0 && s >= 0 && s <= 1) far = Math.min(far, t); });
  return far;
}

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), R = rng(p.seed * 7 + 3), W = p.width, H = p.height, T = p.thickness, w2 = W / 2, S = [], K = [];
  root.name = meta.id;
  const n = p.opening === 'none' ? 0 : p.count, w = n ? Math.min(p.openingWidth, W / n - 0.35) : 0, holes = Array.from({ length: n }, (_, i) => openingPoly(p.opening, ((i + 0.5) / n - 0.5) * W, w, p.sill, p.sill + p.openingHeight));
  // the broken top: full height where it stands, down in steps and slopes where it has fallen
  const low = { left: (u) => 1 - u, right: (u) => u, both: (u) => Math.abs(u * 2 - 1), middle: (u) => 1 - Math.abs(u * 2 - 1), even: () => 0.5 }[p.fall], strips = Math.max(3, Math.round(W / 0.55)), course = 0.32;
  const tops = Array.from({ length: strips + 1 }, (_, i) => { const u = i / strips, k = Math.pow(low(u), 1.5) * 0.92 + (R() - 0.5) * 0.24; return Math.max(0.25, H * (1 - p.decay * Math.max(0, Math.min(1, k))) - R() * 0.12); });
  // an arch without its crown does not hold: over an opening the wall stands clear of it, or has come down to its sides
  const over = (x) => holes.findIndex((h) => { const [a, b] = boundsOf(h); return x > a - 0.02 && x < b + 0.02; }), stands = holes.map((h) => { const [a, b, , top] = boundsOf(h); let least = 1e9; for (let i = 0; i <= strips; i++) { const x = -w2 + (W * i) / strips; if (x > a - 0.4 && x < b + 0.4) least = Math.min(least, tops[i]); } return least > top - 0.25; });
  for (let i = 0; i <= strips; i++) { const x = -w2 + (W * i) / strips, k = over(x); if (k < 0) continue; const [a, b, , top] = boundsOf(holes[k]); if (stands[k]) tops[i] = Math.max(tops[i], top + 0.42 + R() * 0.2); else { const side = Math.min(x - a, b - x) / (b - a); tops[i] = Math.min(tops[i], side < 0.12 ? top * (0.62 + R() * 0.2) : p.sill > 0.3 ? p.sill - R() * 0.15 : 0.02); } }
  const parts = [], h = (x) => { const u = ((x + w2) / W) * strips, i = Math.min(strips - 1, Math.max(0, Math.floor(u))); return parts[i][0] + (parts[i][1] - parts[i][0]) * (u - i); };
  const outlines = Array.from({ length: strips }, (_, i) => { const x0 = -w2 + (W * i) / strips, x1 = -w2 + (W * (i + 1)) / strips, step = Math.abs(tops[i] - tops[i + 1]) > 0.5 || R() < 0.35; let a = tops[i], b = tops[i + 1]; if (step) { a = b = Math.max(0.06, Math.round(Math.min(a, b) / course) * course + 0.02); } parts.push([a, b]); return [[x0, 0], [x1, 0], [x1, Math.max(0.05, b)], [x0, Math.max(0.05, a)]]; });
  const rough = as(shade(C.stone, 0.9), p.cladding.startsWith('brick') ? 'brick-ancient' : 'stone-boulder'), moss = as(0x6d7f45, 'moss'), z = T / 2, inner = holes.map((q) => insetPoly(q, -0.17, p.sill < 0.02));
  for (const o of outlines) core(S, [o], inner, -z + 0.02, z - 0.02, NOW.real ? rough : C.mortar);
  for (const side of [1, -1]) skin(S, p.cladding, side, side * (z - 0.02), outlines, inner, [C.clad, C.clad2, C.clad3, C.trim], 1.15, p.seed + side);
  // the dressed stones round the openings: those that are held up
  const dressed = covered('ashlar', C.trim);
  holes.forEach((q, k) => {
    const out = inner[k], m = q.length; for (let i = p.sill < 0.02 ? 1 : 0; i < m; i++) {
      const a = q[i], b = q[(i + 1) % m], c = out[(i + 1) % m], d = out[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), cuts = Math.max(1, Math.round(L / 0.36));
      for (let j = 0; j < cuts; j++) { const mix = (s, t, f) => [s[0] + (t[0] - s[0]) * f, s[1] + (t[1] - s[1]) * f], poly = [mix(a, b, j / cuts + 0.004), mix(d, c, j / cuts + 0.004), mix(d, c, (j + 1) / cuts - 0.004), mix(a, b, (j + 1) / cuts - 0.004)], top = Math.max(...poly.map((v) => v[1])), x = (poly[1][0] + poly[2][0]) / 2; if (top > h(Math.max(-w2, Math.min(w2, x))) - 0.02) continue; const area = poly.reduce((s, v, e) => { const o = poly[(e + 1) % 4]; return s + v[0] * o[1] - o[0] * v[1]; }, 0); prism(S, area < 0 ? poly.reverse() : poly, -z - 0.012, z + 0.012, shade(dressed, 0.92 + R() * 0.14)); }
    }
    if (p.tracery && stands[k]) {
      // what is left of the tracery: mullions, two lights under a ring
      const [a, b, y0, y1] = boundsOf(q), r = (b - a) / 2, spring = y1 - r * 1.25, bars = Math.max(2, Math.round((b - a) / 0.85)), bar = (u, v) => addBeam(S, [u[0], u[1], 0], [v[0], v[1], 0], 0.09, 0.16, shade(dressed, 0.97));
      for (let i = 1; i < bars; i++) { const x = a + ((b - a) * i) / bars; if (R() < 0.8) bar([x, y0], [x, spring + (R() < 0.7 ? 0.3 : -0.6)]); }
      for (let i = 0; i < bars; i++) { const x0 = a + ((b - a) * i) / bars, x1 = x0 + (b - a) / bars, rr = (x1 - x0) / 2; for (const s of [0, 1]) for (let e = 0; e < 4; e++) { if (R() < 0.12) break; const P = (f) => [s ? x1 - 2 * rr * (1 - Math.cos(f)) : x0 + 2 * rr * (1 - Math.cos(f)), spring - rr * 0.6 + 2 * rr * Math.sin(f) * 0.82]; bar(P((e / 4) * 1.05), P(((e + 1) / 4) * 1.05)); } }
      const cy = spring + r * 0.42, ring = Math.min(r * 0.42, 0.7); for (let i = 0; i < 16; i++) if (i % 16 !== 5) bar([(a + b) / 2 + Math.cos((i / 16) * 6.283) * ring, cy + Math.sin((i / 16) * 6.283) * ring], [(a + b) / 2 + Math.cos(((i + 1) / 16) * 6.283) * ring, cy + Math.sin(((i + 1) / 16) * 6.283) * ring]);
      for (const v of [0.3927, Math.PI / 2, Math.PI - 0.3927]) { const u = Math.cos(v), w = Math.sin(v), x = (a + b) / 2, edge = reach(q, x, cy, u, w) + 0.05; bar([x + u * ring, cy + w * ring], [x + u * edge, cy + w * edge]); }
    }
  });
  // where something lies at x: on the broken top, or in an opening that has lost its crown, on what is under it
  const within = (q, x, y) => q.reduce((odd, [x0, y0], i) => { const [x1, y1] = q[(i + 1) % q.length]; return (y0 > y) !== (y1 > y) && x < x0 + ((y - y0) / (y1 - y0)) * (x1 - x0) ? !odd : odd; }, false);
  const rest = (x) => { const y = h(x), q = inner.find((q) => within(q, x, y - 0.01)); return q ? Math.max(0, boundsOf(q)[2]) : y; };
  // loose stones and moss along the broken top (each of these draws from numbers of its own: a coarser level shows some of the same)
  const greens = [0x4f6b33, 0x5d7a3a, 0x446030], at = (x, y, u, turn) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, u), few = { high: 1, medium: 0.6, low: 0.35, far: 0 }[NOW.detail];
  const own = (k) => rng(p.seed * 7 + 3 + k * 101), A = own(1), B = own(2), I = own(3), D = own(4);
  for (let x = -w2 + 0.2, i = 0; x < w2 - 0.15; x += 0.24 + A() * 0.3, i++) { const y = h(x), k = over(x), s = 0.2 + A() * 0.24, c = shade(A() < 0.35 ? as(C.stone, 'rock-mossy') : rough, 0.88 + A() * 0.24), spot = at(x, y - s * 0.22, (A() - 0.5) * (T - s) * 0.7, A() * 6); if (Math.floor((i + 1) * few) > Math.floor(i * few) && y > 0.3 && y < H * 1.05 && (k < 0 || stands[k])) addRock(S, s * 1.3, s * 0.72, Math.min(T * 0.95, s * 1.6), own(100 + i), c, { taper: 0.85, flat: true, at: spot }); }
  addSprigs(K, Math.round(W * 5 * p.ivy + 4), () => { const x = (B() - 0.5) * (W - 0.3); return [[x, rest(x), (B() - 0.5) * T * 0.8], [(B() - 0.5) * 0.5, 0.9, (B() - 0.5) * 0.5]]; }, 0.13, B, [moss, 0x7d8f4c, 0x5f7a3b]);
  if (p.ivy > 0) for (const side of [1, -1]) for (let i = 0; i < Math.ceil(W / 3); i++) { if (I() > 0.35 + p.ivy * 0.6) continue; const x = (I() - 0.5) * (W - 1.6), wide = 0.6 + I() * 1.1 * p.ivy, top = Math.min(h(x), h(Math.max(-w2, x - wide / 2)), h(Math.min(w2, x + wide / 2))), k = over(x); if (top < 0.6 || (k >= 0 && p.sill < 1)) continue; const y1 = k >= 0 ? p.sill : top * (0.55 + I() * 0.45); addClimber(K, x - wide / 2, x + wide / 2, 0, y1, side * z, side, I, greens, { count: Math.round(130 * wide * y1 * 0.5), size: 0.15 }); }
  // and what has come down
  for (let i = Math.round(W * 2.6 * p.rubble * Math.max(0.4, few)); i--;) { const u = Math.sqrt(D()), side = D() < 0.5 ? -1 : 1, x = (p.fall === 'left' ? -1 : p.fall === 'right' ? 1 : side) * w2 * (1 - u * 0.9) + (D() - 0.5) * 0.8, s = 0.14 + D() * D() * 0.5; addRock(S, s * 1.35, s * 0.85, s * 1.1, D, shade(D() < 0.4 ? as(C.stone, 'rock-mossy') : rough, 0.86 + D() * 0.26), { taper: 0.9, flat: true, at: at(x, -s * 0.12, (D() < 0.5 ? -1 : 1) * (z + 0.15 + D() * D() * 1.3), D() * 6) }); }
  assemble(root, [['solid', S, MAT], ['soft', K, SMOOTH]], p.mergeForProduction);
  root.userData.part = meta.id; root.userData.params = { ...userParams }; root.userData.footprint = { w: W, d: T + 1.4, h: H };
  return root;
}
