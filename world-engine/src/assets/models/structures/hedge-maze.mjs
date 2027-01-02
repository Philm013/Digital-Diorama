/*
 * Hedge Maze: a square of clipped hedges with one way through every turn of it, laid out anew for each seed, with gravel
 * between them and a clearing in the middle.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { as, assemble, BASE, bindPart, COLORWAYS, MAT, NOW, rng, SMOOTH, span, zonesFor } from './kit.mjs';
import { addSprigs } from './lib/green.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'hedge-maze', name: 'Hedge Maze', category: 'Garden', summary: 'Clipped hedges with one way through, a different maze for every seed.' };
export const VARIANTS = { small: { label: 'Small maze', params: { cells: 5 } }, grand: { label: 'Grand maze', params: { cells: 11, height: 2 } }, low: { label: 'Knee-high maze', params: { cells: 7, height: 0.6 } } };
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'cottage', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  cells: { type: 'range', default: 7, min: 3, max: 13, step: 2, label: 'Size', affects: 'geometry', describe: 'Paths across it: an odd number, so that it has a middle.' },
  path: { type: 'range', default: 1.5, min: 1, max: 2.6, step: 0.1, unit: 'm', label: 'Path', affects: 'geometry', describe: 'From hedge to hedge, middle to middle.' },
  height: { type: 'range', default: 1.8, min: 0.4, max: 2.6, step: 0.1, unit: 'm', label: 'Height', affects: 'geometry', describe: 'Of the hedges.' },
  seed: { type: 'range', default: 3, min: 1, max: 200, step: 1, label: 'Seed', affects: 'geometry', describe: 'A different maze for every number.' }, leaf: zone('leaf', 'Hedge'),
};
export const rig = {};
export const detach = [];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), S = [], K = [], n = p.cells | 1, u = p.path, H = p.height, R = rng(p.seed * 131), T = 0.42, half = (n * u) / 2, mid = (n - 1) / 2;
  root.name = meta.id;
  // paths are dug from the middle, always on to a cell not yet reached, back along the way when there is none
  const seen = new Set(), open = new Set(), id = (x, z) => x + z * n, wall = (x, z, d) => (d === 0 ? `h${x},${z + 1}` : d === 1 ? `v${x + 1},${z}` : d === 2 ? `h${x},${z}` : `v${x},${z}`), step = [[0, 1], [1, 0], [0, -1], [-1, 0]], way = [[mid, mid]];
  seen.add(id(mid, mid)); while (way.length) { const [x, z] = way.at(-1), next = [0, 1, 2, 3].filter((d) => { const a = x + step[d][0], b = z + step[d][1]; return a >= 0 && b >= 0 && a < n && b < n && !seen.has(id(a, b)); }); if (!next.length || (x === mid && z === mid && way.length > 1)) { way.pop(); continue; } const d = next[Math.floor(R() * next.length)], a = x + step[d][0], b = z + step[d][1]; open.add(wall(x, z, d)); seen.add(id(a, b)); way.push([a, b]); }
  open.add(wall(mid, n - 1, 0)); // the way in, at the front
  // hedges run on through every wall in line with them
  const run = (x0, z0, x1, z1) => {
    const long = Math.max(x1 - x0, z1 - z0), along = x1 > x0, w = long + T, bit = { low: 1, far: 3 }[NOW.detail] ?? 0.5, m = Math.max(1, Math.round(w / bit)), g = new THREE.BoxGeometry(along ? w : T, H, along ? T : w, along ? m : bit > 1 ? 1 : 2, Math.max(1, Math.round(H / bit)), along ? (bit > 1 ? 1 : 2) : m), q = g.attributes.position, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i) + cx, y = q.getY(i) + H / 2, z = q.getZ(i) + cz, wob = (a, b) => Math.sin(a * 3.1 + b * 5.3 + p.seed) * 0.018 + Math.sin(a * 7.7 - b * 4.1) * 0.012, k = 1 - (0.1 * y) / H; q.setXYZ(i, cx + (along ? x - cx : (x - cx) * k) + wob(y, z), y + (y > 0.1 ? wob(x, z) : 0), cz + (along ? (z - cz) * k : z - cz) + wob(x, y)); }
    g.deleteAttribute('normal'); g.deleteAttribute('uv'); S.push({ g, c: as(C.leaf2, 'boxwood-hedge') });
    addSprigs(K, w * (2 * H * 13 + 12), () => { const t = (R() - 0.5) * w, top = R() < 0.42 / (0.42 + 2 * H * 0.75), s = R() < 0.5 ? -1 : 1, o = top ? (R() - 0.5) * T : s * T * 0.49, y = top ? H - 0.01 : 0.05 + Math.sqrt(R()) * (H - 0.06), nn = top ? [0, 1, 0] : along ? [0, 0.15, s] : [s, 0.15, 0]; return [[cx + (along ? t : o), y, cz + (along ? o : t)], nn]; }, 0.085, R, [C.leaf, C.leaf2, C.leaf3]);
  };
  for (const flat of [true, false]) for (let j = 0; j <= n; j++) { let from = -1; for (let i = 0; i <= n; i++) { const shut = i < n && !open.has(flat ? `h${i},${j}` : `v${j},${i}`); if (shut && from < 0) from = i; if (!shut && from >= 0) { const a = -half + from * u, b = -half + i * u, c = -half + j * u; flat ? run(a, c, b, c) : run(c, a, c, b); from = -1; } } }
  span(S, -half - 0.5, half + 0.5, -0.08, 0.03, -half - 0.5, half + 0.9, as(0xb9a98a, 'gravel'));
  assemble(root, [['hedges', S, MAT], ['leaves', K, SMOOTH]], p.mergeForProduction);
  root.userData.part = meta.id; root.userData.params = { ...userParams }; root.userData.footprint = { w: 2 * half + 1, d: 2 * half + 1, h: H };
  return root;
}
export default createAsset;
