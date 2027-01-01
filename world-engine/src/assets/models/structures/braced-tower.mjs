/*
 * Braced Tower: four legs of timber or steel that lean together as they rise, tied by girts and crossed by braces, with a
 * ladder up one side. It carries lookouts, winding wheels, tanks, platforms and masts.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addCylinder, addWire, assemble, BASE, bindPart, COLORWAYS, MAT, METAL, shade, span, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'braced-tower', name: 'Braced Tower', category: 'Structure', summary: 'Four leaning legs with girts, braces and a ladder, in timber or steel.' };
export const VARIANTS = {
  lookout: { label: 'Timber lookout legs', params: {} }, steel: { label: 'Steel lattice', params: { material: 'steel', height: 14, base: 3.4, top: 1.2, colorway: 'monochrome' } }, stand: { label: 'Low stand', params: { height: 2.6, base: 2.4, top: 2.2, ladder: false } }, mast: { label: 'Lattice mast', params: { material: 'steel', height: 24, base: 1.2, top: 0.4, ladder: false, colorway: 'monochrome' } },
};
const range = (label, def, min, max, step, describe) => ({ type: 'range', default: def, min, max, step, unit: 'm', label, affects: 'geometry', describe });
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'forest-cabin', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  material: { type: 'choice', default: 'timber', options: ['timber', 'steel'], label: 'Material', affects: 'geometry', describe: 'Squared timber on stone pads, or steel angles on concrete.' },
  height: range('Height', 9, 1, 40, 0.1, 'From the ground to the top of its legs.'), base: range('Width at the foot', 4, 0.4, 12, 0.1, 'Between the legs on the ground.'), top: range('Width at the top', 3, 0.2, 12, 0.1, 'Between the legs at the top.'),
  ladder: { type: 'toggle', default: true, label: 'Ladder', affects: 'geometry', describe: 'A ladder up the front.' }, beam: zone('beam', 'Timber'), metal: zone('metal', 'Steel'), stone: zone('stone', 'Pads'),
};
export const rig = {};
export const detach = [];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), S = [], M = [], K = [], H = p.height, steel = p.material === 'steel';
  root.name = meta.id;
  const half = (y) => (p.base + ((p.top - p.base) * y) / H) / 2, leg = steel ? Math.max(0.05, Math.min(0.16, p.base * 0.035)) : Math.max(0.12, Math.min(0.28, 0.1 + H * 0.012)), thin = leg * (steel ? 0.62 : 0.6), L = steel ? M : S, c = steel ? C.metal : C.beam, at = (i, y) => { const h = half(y); return [[h, y, h], [h, y, -h], [-h, y, -h], [-h, y, h]][i % 4]; };
  // storeys about as high as they are wide
  const levels = [0.35]; while (levels.at(-1) < H - 0.4) { const y = levels.at(-1), step = Math.max(0.8, half(y) * 2.1); levels.push(y + step > H - step * 0.45 ? H : y + step); }
  for (let i = 0; i < 4; i++) {
    const f = at(i, 0); span(K, f[0] - leg * 1.6, f[0] + leg * 1.6, -0.25, 0.28, f[2] - leg * 1.6, f[2] + leg * 1.6, C.stone); K.at(-1).keep = true;
    addBeam(L, at(i, 0.2), at(i, H), leg, leg, shade(c, 0.96 + i * 0.02));
    for (let k = 0; k < levels.length; k++) {
      const y = levels[k], out = (q) => { const l = Math.hypot(q[0], q[2]) || 1; return [q[0] + (q[0] / l) * 0.01, q[1], q[2] + (q[2] / l) * 0.01]; }; addBeam(L, at(i, y), at(i + 1, y), thin, leg * 0.9, c);
      if (k === levels.length - 1) continue; const y1 = levels[k + 1], a = [at(i, y), at(i + 1, y1)], b = [at(i + 1, y), at(i, y1)], push = (q, d) => { const n = [[1, 0], [0, -1], [-1, 0], [0, 1]][i]; return [q[0] + n[0] * d, q[1], q[2] + n[1] * d]; };
      addBeam(L, push(out(a[0]), leg * 0.3), push(out(a[1]), leg * 0.3), thin * 0.8, thin * 0.5, shade(c, 1.04)); addBeam(L, push(out(b[0]), -leg * 0.3), push(out(b[1]), -leg * 0.3), thin * 0.8, thin * 0.5, shade(c, 0.94));
      if (!steel) for (const q of [a[0], a[1], b[0], b[1]]) { const n = push(q, leg * 0.62); addCylinder(M, 0.022, 0.022, 0.03, 8, n[0], q[1] + (q[1] > y ? -0.12 : 0.12), n[2], C.metal, i % 2 ? Math.PI / 2 : 0, 0, i % 2 ? 0 : Math.PI / 2); }
      else for (const q of [a[0], b[0]]) { const n = push(q, leg * 0.55), w = leg * 1.5; span(M, n[0] - (i % 2 ? w : 0.008), n[0] + (i % 2 ? w : 0.008), q[1] - w, q[1] + w, n[2] - (i % 2 ? 0.008 : w), n[2] + (i % 2 ? 0.008 : w), shade(c, 0.9)); }
    }
  }
  if (p.ladder) { const a = (y) => half(y) + leg * 0.5 + 0.14; for (const s of [-1, 1]) addWire(M, [s * 0.21, 0, a(0)], [s * 0.21, H + 0.9, a(H)], C.metal, 0.02, 7); for (let y = 0.3; y < H + 0.1; y += 0.3) addWire(M, [-0.21, y, a(Math.min(y, H))], [0.21, y, a(Math.min(y, H))], C.metal, 0.012, 6); for (const y of levels.slice(0, -1)) for (const s of [-1, 1]) addWire(M, [s * 0.21, y, a(y)], [s * 0.21, y, half(y)], C.metal, 0.012, 6); if (H > 5) for (let y = 2.6; y < H + 0.8; y += 0.75) { const z = a(Math.min(y, H)), n = 7; for (let i = 0; i < n; i++) { const q = (t) => [Math.cos((t / n) * Math.PI) * 0.34, y, z + Math.sin((t / n) * Math.PI) * 0.62]; addWire(M, q(i), q(i + 1), C.metal, 0.011, 5); } } }
  assemble(root, [['frame', S, MAT], ['steel', M, METAL], ['pads', K, MAT]], p.mergeForProduction);
  root.userData.part = meta.id; root.userData.params = { ...userParams }; root.userData.footprint = { w: p.base, d: p.base, h: H };
  return root;
}
