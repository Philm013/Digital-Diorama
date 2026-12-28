/*
 * Floating Base: what a building stands on when it stands on water. A pontoon on floats, a barge, and the hull of a
 * canal boat. The water's surface is y = 0; decks are 0.45 m above it.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addCylinder, addWire, assemble, BASE, bindPart, COLORWAYS, MAT, METAL, moved, place, rng, shade, SMOOTH, span, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'floating-base', name: 'Floating Base', category: 'Foundations', summary: 'A pontoon on floats, a barge and the hull of a canal boat, to stand a building on water.' };
export const VARIANTS = {
  pontoon: { label: 'Pontoon', params: {} },
  barge: { label: 'Barge', params: { type: 'barge', width: 5, length: 14 } },
  'canal-boat': { label: 'Canal boat hull', params: { type: 'canalBoat', width: 2.1, length: 15, colorway: 'heritage-brick' } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'coastal', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  type: { type: 'choice', default: 'pontoon', options: ['pontoon', 'barge', 'canalBoat'], label: 'Type', affects: 'geometry', describe: 'What it is.' },
  width: { type: 'range', default: 5, min: 1.5, max: 12, step: 0.1, unit: 'm', label: 'Width', affects: 'geometry', describe: 'Side to side.' },
  length: { type: 'range', default: 7, min: 2, max: 30, step: 0.5, unit: 'm', label: 'Length', affects: 'geometry', describe: 'Along z, bow at the front.' },
  painted: zone('painted', 'Hull'), beam: zone('beam', 'Timber'), floor: zone('floor', 'Deck'), trim: zone('trim', 'Trim'),
};
export const rig = {};
export const detach = [];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), S = [], M = [], K = [], R = rng(3), hw = p.width / 2, hl = p.length / 2, deck = 0.45;
  root.name = meta.id;
  const taper = (z) => (p.type === 'pontoon' ? 1 : p.type === 'barge' ? 1 - 0.18 * Math.max(0, (Math.abs(z) - hl * 0.8) / (hl * 0.2)) ** 2 : 1 - Math.max(0, (z - hl * 0.72) / (hl * 0.28)) ** 1.7 * 0.94 - Math.max(0, (-z - hl * 0.84) / (hl * 0.16)) ** 2 * 0.45);
  for (let z = -hl; z < hl - 0.01; z += 0.16) { const w = hw * taper(z + 0.08); span(S, -w, w, deck - 0.05, deck, z + 0.005, Math.min(hl, z + 0.155), R() < 0.7 ? C.floor : C.floor2); }
  if (p.type === 'pontoon') {
    for (const x of [-hw * 0.72, hw * 0.72]) { K.push({ g: new THREE.CapsuleGeometry(0.42, p.length - 1, 6, 14).rotateX(Math.PI / 2).translate(x, -0.02, 0), c: 0x7d8a90 }); for (let z = -hl + 0.6; z < hl; z += 1.4) K.push({ g: new THREE.TorusGeometry(0.43, 0.025, 5, 16).translate(x, -0.02, z), c: 0x5a666c }); }
    for (const z of [-hl + 0.3, 0, hl - 0.3]) span(S, -hw, hw, deck - 0.2, deck - 0.05, z - 0.08, z + 0.08, C.beam);
    for (const s of [-1, 1]) span(S, s * hw - 0.05, s * hw + 0.05, deck - 0.2, deck + 0.02, -hl, hl, C.beam);
    for (const [x, z] of [[-hw + 0.15, hl - 0.3], [hw - 0.15, hl - 0.3], [-hw + 0.15, -hl + 0.3], [hw - 0.15, -hl + 0.3]]) addCylinder(M, 0.06, 0.08, 0.25, 8, x, deck + 0.12, z, C.metal);
  } else {
    const n = 28, sheer = (z) => deck + (p.type === 'canalBoat' ? 0.12 + 0.5 * Math.max(0, z / hl) ** 4 : 0.16), low = p.type === 'barge' ? 0.92 : 0.86;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const z0 = -hl + (p.length * i) / n, z1 = -hl + (p.length * (i + 1)) / n, a = hw * taper(z0) + 0.03, b = hw * taper(z1) + 0.03;
      for (const [y0, y1, c, k0, k1] of [[-0.65, -0.02, shade(0x23282b, 1), low, 1], [-0.02, 0.1, C.trim, 1, 1], [0.1, 0, C.painted, 1, 1.01]]) { const t0 = y1 || sheer(z0), t1 = y1 || sheer(z1), q = [[s * a * k0, y0, z0], [s * b * k0, y0, z1], [s * b * k1, t1, z1], [s * a * k1, t0, z0]], g = new THREE.BufferGeometry(), f = s < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(f.flatMap((k) => q[k])), 3)); S.push({ g, c }); }
      addBeam(S, [s * a, sheer(z0), z0], [s * b, sheer(z1), z1], 0.09, 0.06, C.trim);
    }
    for (const e of [-1, 1]) { const w = hw * taper(e * hl) + 0.03; if (w > 0.1) span(S, -w, w, -0.5, sheer(e * hl), e * hl - 0.03, e * hl + 0.03, C.painted); }
    if (p.type === 'canalBoat') { addBeam(S, [0, -0.6, hl], [0, sheer(hl) + 0.12, hl + 0.05], 0.12, 0.14, C.beam); addBeam(S, [0, -0.5, -hl - 0.1], [0, 0.9, -hl - 0.15], 0.1, 0.12, C.beam); addWire(M, [0, 0.95, -hl - 0.12], [0, 1.05, -hl + 1.1], C.trim, 0.03, 6); }
    // tyres hung over the side
    if (p.type === 'barge') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const b = K.length; K.push({ g: new THREE.TorusGeometry(0.24, 0.09, 6, 14), c: 0x26282a }); moved(K, place(s * (hw + 0.12), 0.22, -hl * 0.7 + (i * p.length * 0.7) / 3, Math.PI / 2), b); }
  }
  return assemble(root, [['timber', S, MAT], ['metal', M, METAL], ['hull', K, SMOOTH]], p.mergeForProduction);
}
export default createAsset;
