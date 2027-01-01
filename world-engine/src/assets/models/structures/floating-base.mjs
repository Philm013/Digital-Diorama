/*
 * Floating Base: what floats. A pontoon to stand a building on, a barge with its hatches and wheelhouse, and a canal
 * boat with a painted cabin. The water's surface is y = 0; the deck of the pontoon is 0.45 m above it, and the bow points
 * along +z.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addCylinder, addLathe, addText, addTube, addWire, as, assemble, BASE, bindPart, CLEAR, COLORWAYS, MAT, METAL, moved, place, prism, rng, seam, shade, SMOOTH, span, zonesFor } from './kit.mjs';
import { addPlant } from './lib/green.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'floating-base', name: 'Boats and Pontoons', category: 'Foundations', summary: 'A pontoon to stand a building on, a barge with hatches and a wheelhouse, and a canal boat with a painted cabin.' };
export const VARIANTS = {
  pontoon: { label: 'Pontoon', params: {} },
  barge: { label: 'Barge', params: { type: 'barge', width: 5, length: 20, colorway: 'coastal', painted: '#2f4a5c', trim: '#e9e4d6' } },
  'canal-boat': { label: 'Canal boat', params: { type: 'canalBoat', width: 2.1, length: 16, colorway: 'heritage-brick', painted: '#1f4a3a', clad: '#8f2f28', trim: '#e3c98a' } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'coastal', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  type: { type: 'choice', default: 'pontoon', options: ['pontoon', 'barge', 'canalBoat'], label: 'Type', affects: 'geometry', describe: 'What it is.' },
  width: { type: 'range', default: 5, min: 1.5, max: 14, step: 0.1, unit: 'm', label: 'Width', affects: 'geometry', describe: 'Side to side.' },
  length: { type: 'range', default: 7, min: 2, max: 30, step: 0.5, unit: 'm', label: 'Length', affects: 'geometry', describe: 'Along z, bow at the front.' },
  cabin: { type: 'toggle', default: true, label: 'Cabin', affects: 'geometry', describe: 'The cabin of a canal boat, the wheelhouse and hatches of a barge.' },
  name: { type: 'text', default: '', label: 'Name', affects: 'geometry', describe: 'Painted on the side or the bow.' },
  seed: { type: 'range', default: 3, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Variation of the pieces.' },
  painted: zone('painted', 'Hull'), clad: zone('clad', 'Panels'), beam: zone('beam', 'Timber'), floor: zone('floor', 'Deck'), trim: zone('trim', 'Trim'),
};
export const rig = {};
export const detach = [];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });
const BRASS = 0xc39a45, TAR = 0x1c1f21;

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), S = [], M = [], K = [], G = [], R = rng(p.seed), W = p.width, hw = W / 2, L = p.length, hl = L / 2;
  root.name = meta.id;
  const old = as(C.beam, 'wood-old'), deckTones = [as(C.floor, 'wood-old'), as(shade(C.floor, 0.87), 'wood-old')], steel = as(C.painted, 'metal-painted'), black = as(TAR, 'metal-painted'), line = as(C.trim, 'metal-painted');
  const face = (pts, c, into = S) => { const v = []; for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); into.push({ g, c }); };
  const bollard = (x, y, z) => { for (const s of [-1, 1]) addLathe(M, [[0.07, 0], [0.055, 0.03], [0.05, 0.16], [0.075, 0.19], [0.07, 0.215], [0.001, 0.225]], 12, x, y + 0.02, z + s * 0.11, TAR); span(M, x - 0.08, x + 0.08, y, y + 0.022, z - 0.2, z + 0.2, TAR); };
  const ring = (x, y, z, ry) => { const T = []; for (let i = 0; i < 4; i++) T.push({ g: new THREE.TorusGeometry(0.29, 0.065, 8, 10, Math.PI / 2 - 0.02).rotateZ((i * Math.PI) / 2), c: i % 2 ? 0xe9e6de : 0xd0392b }); T.push({ g: new THREE.TorusGeometry(0.36, 0.01, 5, 28), c: 0xe2d8bf }); K.push(...moved(T, place(x, y, z, ry))); };
  const tyre = (x, y, z, s) => { const T = [{ g: new THREE.TorusGeometry(0.24, 0.085, 8, 18), c: 0x26282a }]; K.push(...moved(T, place(x, y, z, Math.PI / 2))); addWire(K, [x, y + 0.22, z], [x - s * 0.05, y + 0.55, z], 0x9c8a63, 0.012, 5); };
  const flag = (x, y, z, h) => { addWire(S, [x, y, z], [x, y + h, z - 0.25], 0xe6dfcf, 0.018, 8); for (let i = 0; i < 6; i++) { const q = (k) => [x + 0.05 * Math.sin(k * 1.4), z - 0.24 - k * 0.09], [a, b] = [q(i), q(i + 1)], c = i < 2 ? 0x2f4a7c : 0xb7332c; for (const f of [0, 1]) { const v = [[a[0], y + h - 0.36, a[1]], [b[0], y + h - 0.38, b[1]], [b[0], y + h - 0.03, b[1]], [a[0], y + h - 0.02, a[1]]]; face(f ? v : v.reverse(), c, K); } } };

  if (p.type === 'pontoon') pontoon(); else if (p.type === 'barge') barge(); else canalBoat();
  return assemble(root, [['timber', S, MAT], ['metal', M, METAL], ['hull', K, SMOOTH], ['glass', G, CLEAR]], p.mergeForProduction);

  function pontoon() {
    const deck = 0.45, floats = Math.max(2, Math.round(W / 2.6));
    for (let z = -hl; z < hl - 0.01; z += 0.145) span(S, -hw - R() * 0.01, hw + R() * 0.01, deck - 0.035, deck, z + seam(0.004), Math.min(hl, z + 0.145 - seam(0.004)), R() < 0.7 ? deckTones[0] : deckTones[1]);
    for (let i = 0; i < floats; i++) { const x = -hw * 0.78 + (i * hw * 1.56) / (floats - 1), m = Math.max(2, Math.round(L / 1.5)); for (let k = 0; k < m; k++) { const z = -hl + (L * (k + 0.5)) / m, r = 0.36, h = L / m - 0.14; K.push({ g: new THREE.CylinderGeometry(r, r, h, 20).rotateX(Math.PI / 2).translate(x, -0.03, z), c: as(0x3f6f94, 'metal-painted-blue') }); for (const q of [-0.32, 0.32]) K.push({ g: new THREE.TorusGeometry(r, 0.02, 6, 24).translate(x, -0.03, z + q * h), c: 0x35607f }); } }
    for (let z = -hl + 0.15; z < hl; z += (L - 0.3) / Math.max(2, Math.round(L / 1.2))) span(S, -hw, hw, deck - 0.17, deck - 0.036, z - 0.05, z + 0.05, old);
    for (const s of [-1, 1]) { span(S, s * hw - 0.045, s * hw + 0.045, deck - 0.21, deck - 0.004, -hl - 0.03, hl + 0.03, old); span(S, -hw, hw, deck - 0.21, deck - 0.004, s * hl - 0.03, s * hl + 0.03, old); for (let z = -hl + 0.8; z < hl; z += 1.9) K.push({ g: new THREE.CapsuleGeometry(0.075, 0.34, 6, 12).translate(s * (hw + 0.12), deck - 0.24, z), c: 0xe8e6df }, { g: new THREE.CylinderGeometry(0.008, 0.008, 0.26, 5).translate(s * (hw + 0.1), deck + 0.02, z), c: 0x9c8a63 }); }
    for (const x of [-hw + 0.22, hw - 0.22]) for (const z of [-hl + 0.45, hl - 0.45]) bollard(x, deck, z);
  }

  /** half the breadth of the hull at z, as a part of its full breadth */
  function hull(taper, sheer, { deep = 0.65, line2 = 0.1, n = 36, foot = 0.88, bow = 0 }) {
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const Z = (k) => -hl + (L * (0.5 - 0.5 * Math.cos((Math.PI * k) / n))), z0 = Z(i), z1 = Z(i + 1), a = hw * taper(z0), b = hw * taper(z1), rake = (z, y) => (bow && z > hl * 0.6 ? bow * ((z - hl * 0.6) / (hl * 0.4)) ** 2 * (y - 0.1) : 0);
      for (const [y0, y1, c, k0, k1] of [[-deep, -0.02, black, foot, 1], [-0.02, line2, black, 1, 1.004], [line2, line2 + 0.035, line, 1.004, 1.005], [line2 + 0.035, null, steel, 1.005, 1.03]]) { const t0 = y1 ?? sheer(z0), t1 = y1 ?? sheer(z1), q = [[s * a * k0, y0, z0 + rake(z0, y0)], [s * b * k0, y0, z1 + rake(z1, y0)], [s * b * k1, t1, z1 + rake(z1, t1)], [s * a * k1, t0, z0 + rake(z0, t0)]]; face(s < 0 ? q : q.reverse(), c); }
      // the rubbing strakes and the rail along the top
      for (const [y, w, h, c] of [[1, 0.075, 0.05, old], [0.55, 0.05, 0.04, black]]) { const h0 = line2 + (sheer(z0) - line2) * y, h1 = line2 + (sheer(z1) - line2) * y; addBeam(S, [s * a * 1.03, h0, z0 + rake(z0, h0)], [s * b * 1.03, h1, z1 + rake(z1, h1)], h, w, c); }
    }
  }
  /** a deck of boards between two places along the hull */
  function decking(z0, z1, y, taper, inset = 0.02) { for (let z = z0; z < z1 - 0.01; z += 0.13) { const w = hw * Math.min(taper(z), taper(Math.min(z1, z + 0.13))) - inset; if (w > 0.03) span(S, -w, w, y(z) - 0.03, y(z), z + 0.004, Math.min(z1, z + 0.126), R() < 0.7 ? deckTones[0] : deckTones[1]); } }

  function barge() {
    const taper = (z) => { const f = Math.max(0, (z - hl * 0.6) / (hl * 0.4)), a = Math.max(0, (-z - hl * 0.7) / (hl * 0.3)); return 1 - 0.62 * f ** 2.4 - 0.3 * a ** 2.2; }, sheer = (z) => 0.85 + 0.55 * Math.max(0, z / hl) ** 3 + 0.25 * Math.max(0, -z / hl) ** 3, deckY = (z) => sheer(z) - 0.22;
    hull(taper, sheer, { deep: 0.9, line2: 0.16, bow: 0.55 });
    { const w = hw * taper(-hl), y = sheer(-hl); face([[w * 1.03, y, -hl], [w, -0.5, -hl], [-w, -0.5, -hl], [-w * 1.03, y, -hl]], steel); const b = hw * taper(hl), h = sheer(hl), k = 0.55 * (h - 0.1); face([[-b, -0.6, hl - 0.385], [b, -0.6, hl - 0.385], [b * 1.03, h, hl + k], [-b * 1.03, h, hl + k]], steel); }
    decking(-hl + 0.04, hl - 0.03, deckY, taper, 0.05);
    for (const s of [-1, 1]) { const T = [], z = hl * 0.72, a = hw * taper(z) * 1.03, yaw = Math.atan2(hw * (taper(z - 0.6) - taper(z + 0.6)) * 1.03, 1.2); addText(T, (p.name || 'EMMA').toUpperCase(), 0.26, 0, 0, 0, line, 0.012, 0.16); S.push(...moved(T, place(s * (a + 0.02), sheer(z) - 0.5, z, s * (Math.PI / 2 - yaw)))); }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -hl * 0.62 + i * hl * 0.3; tyre(s * (hw * taper(z) * 1.03 + 0.1), 0.35, z, s); }
    for (const z of [hl * 0.72, -hl * 0.86]) for (const s of [-1, 1]) bollard(s * hw * taper(z) * 0.72, deckY(z), z);
    // windlass and anchor at the bow
    { const z = hl * 0.62, y = deckY(z); for (const s of [-1, 1]) span(M, s * 0.42 - 0.05, s * 0.42 + 0.05, y, y + 0.55, z - 0.16, z + 0.16, TAR); addWire(M, [-0.62, y + 0.42, z], [0.62, y + 0.42, z], 0x3a3f42, 0.05, 10); addWire(M, [-0.3, y + 0.42, z], [0.3, y + 0.42, z], 0x6a4a35, 0.15, 14); for (const s of [-1, 1]) M.push({ g: new THREE.TorusGeometry(0.2, 0.02, 6, 20).rotateY(Math.PI / 2).translate(s * 0.6, y + 0.42, z), c: 0x3a3f42 }); addWire(M, [0, y + 0.55, z], [0, sheer(hl) - 0.05, hl + 0.3], 0x3a3f42, 0.022, 6); }
    if (!p.cabin) return;
    // the hold, under a pitched row of hatch boards
    const z0 = -hl * 0.3, z1 = hl * 0.48, w = hw * 0.66, y0 = 0.6, y1 = 1.12;
    for (const s of [-1, 1]) span(S, s * w - 0.03, s * w + 0.03, y0, y1, z0, z1, steel); for (const z of [z0, z1]) span(S, -w, w, y0, y1 + 0.02, z - 0.03, z + 0.03, steel);
    for (let i = 0, n = Math.round((z1 - z0) / 0.62); i < n; i++) for (const s of [-1, 1]) { const a = z0 + ((z1 - z0) * i) / n, b = z0 + ((z1 - z0) * (i + 1)) / n, c = [as(0x9b7a50, 'wood-cracked'), as(0x8a6b45, 'wood-cracked'), as(0xa98a5d, 'wood-cracked')][Math.floor(R() * 3)], T = []; span(T, 0, Math.hypot(w + 0.08, 0.36), 0, 0.045, a + 0.006, b - 0.006, c); const m = new THREE.Matrix4().makeRotationZ(-Math.atan2(0.36, w + 0.08)).setPosition(0, y1 + 0.36, 0); if (s < 0) m.premultiply(new THREE.Matrix4().makeRotationY(Math.PI)).premultiply(new THREE.Matrix4().makeTranslation(0, 0, a + b)); moved(T, m); S.push(...T); }
    addBeam(S, [0, y1 + 0.42, z0], [0, y1 + 0.42, z1], 0.12, 0.1, old); for (const z of [z0 + 0.02, z1 - 0.02]) prism(S, [[-w, y1], [w, y1], [0, y1 + 0.37]], z - 0.025, z + 0.025, steel, 2);
    // a wheelhouse of varnished boards, glass all round
    const c0 = -hl * 0.74, c1 = -hl * 0.4, cw = hw * 0.56, base = deckY(c0), sill = base + 1.05, head = base + 1.95, top = base + 2.15, varnish = as(0x8a4f2a, 'wood-mahogany'), white = as(0xf1efe8, 'wood-painted');
    for (const [a, b, z] of [[-cw, cw, c0], [-cw, cw, c1]]) for (let x = a; x < b - 0.01; x += 0.12) span(S, x + 0.002, Math.min(b, x + 0.118), base, sill, z - 0.025, z + 0.025, varnish); for (const s of [-1, 1]) for (let z = c0; z < c1 - 0.01; z += 0.12) { if (s > 0 && z > c0 + 0.3 && z < c0 + 0.95) continue; span(S, s * cw - 0.025, s * cw + 0.025, base, sill, z + 0.002, Math.min(c1, z + 0.118), varnish); }
    for (const [x, z] of [[-cw, c0], [cw, c0], [-cw, c1], [cw, c1]]) span(S, x - 0.05, x + 0.05, base, top, z - 0.05, z + 0.05, varnish);
    for (const z of [c0, c1]) { span(S, -cw, cw, sill, sill + 0.05, z - 0.05, z + 0.05, varnish); span(S, -cw, cw, head, top, z - 0.035, z + 0.035, varnish); for (const x of [-cw / 3, cw / 3]) span(S, x - 0.025, x + 0.025, sill, head, z - 0.03, z + 0.03, varnish); face([[-cw, sill, z], [cw, sill, z], [cw, head, z], [-cw, head, z]], C.glass, G); }
    for (const s of [-1, 1]) { span(S, s * cw - 0.05, s * cw + 0.05, sill, sill + 0.05, c0, c1, varnish); span(S, s * cw - 0.035, s * cw + 0.035, head, top, c0, c1, varnish); for (const z of [c0 + 0.95, (c0 + 0.95 + c1) / 2]) span(S, s * cw - 0.03, s * cw + 0.03, sill, head, z - 0.025, z + 0.025, varnish); face([[s * cw, sill, c0], [s * cw, sill, c1], [s * cw, head, c1], [s * cw, head, c0]], C.glass, G); }
    span(S, -cw - 0.2, cw + 0.2, top, top + 0.045, c0 - 0.2, c1 + 0.28, white); span(S, -cw - 0.14, cw + 0.14, top + 0.045, top + 0.075, c0 - 0.14, c1 + 0.2, white);
    K.push({ g: new THREE.TorusGeometry(0.34, 0.025, 8, 26).rotateX(-0.25).translate(0, base + 1.12, c1 - 0.32), c: as(0x6b3d22, 'wood-mahogany') }); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, q = [Math.cos(a) * 0.44, Math.sin(a) * 0.44]; addWire(S, [-q[0], base + 1.12 - q[1], c1 - 0.32], [q[0], base + 1.12 + q[1], c1 - 0.32], as(0x6b3d22, 'wood-mahogany'), 0.016, 6); }
    addWire(M, [0, top, c0 + 0.5], [0, top + 2.2, c0 + 0.35], 0xe6e2d6, 0.035, 8); addWire(M, [-0.5, top + 1.7, c0 + 0.38], [0.5, top + 1.7, c0 + 0.38], 0xe6e2d6, 0.018, 6); for (const [x, c] of [[-0.5, 0xc0392b], [0.5, 0x2e8b57]]) addLathe(K, [[0.05, 0], [0.06, 0.02], [0.05, 0.11], [0.02, 0.14]], 10, x, top + 1.6, c0 + 0.38, c);
    ring(cw + 0.07, base + 0.62, c1 - 0.45, Math.PI / 2); flag(0, sheer(-hl), -hl + 0.05, 1.5);
    addCylinder(M, 0.09, 0.09, 0.75, 14, -hw * 0.3, deckY(-hl * 0.85) + 0.38, -hl * 0.85, TAR);
    for (const s of [-1, 1]) { const pts = Array.from({ length: 9 }, (_, i) => { const z = -hl * 0.98 + i * hl * 0.075; return [s * hw * taper(z) * 0.98, sheer(z) + 0.75, z]; }); addTube(M, pts, 0.017, 0xd9d6cc, 24, 6); for (let i = 0; i < 9; i += 2) addWire(M, [pts[i][0], pts[i][1] - 0.78, pts[i][2]], pts[i], 0xd9d6cc, 0.015, 6); }
  }

  function canalBoat() {
    const taper = (z) => { const f = Math.max(0, (z - hl * 0.7) / (hl * 0.3)), a = Math.max(0, (-z - hl * 0.8) / (hl * 0.2)); return 1 - 0.93 * f ** 2.1 - 0.42 * a ** 2.4; }, sheer = (z) => 0.52 + 0.42 * Math.max(0, (z - hl * 0.45) / (hl * 0.55)) ** 2, well = (z) => sheer(z) - (z > 0 ? 0.3 : 0.06);
    hull(taper, sheer, { deep: 0.55, line2: 0.1, foot: 0.93 });
    { const w = hw * taper(-hl), y = sheer(-hl); face([[w * 1.03, y, -hl], [w, -0.4, -hl], [-w, -0.4, -hl], [-w * 1.03, y, -hl]], steel); }
    addBeam(S, [0, -0.5, hl + 0.01], [0, sheer(hl) + 0.12, hl + 0.05], 0.1, 0.13, black);
    // foredeck, the open well behind it, and the stern where the steerer stands
    decking(hl * 0.8, hl - 0.05, sheer, taper, 0.04); decking(hl * 0.5, hl * 0.8, well, taper, 0.04); decking(-hl + 0.03, -hl * 0.72, (z) => sheer(z) - 0.02, taper, 0.04);
    span(S, -hw * taper(hl * 0.8), hw * taper(hl * 0.8), 0.2, sheer(hl * 0.8), hl * 0.8 - 0.03, hl * 0.8 + 0.03, as(C.clad, 'wood-painted'));
    // the cabin: steel sides leaning in a little, painted in panels with a line round each
    const z0 = -hl * 0.72, z1 = hl * 0.5, y0 = 0.5, y1 = 1.62, foot = hw * 0.93, head = hw * 0.83, len = z1 - z0, panels = Math.max(3, Math.round(len / 2.4)), lean = Math.atan2(foot - head, y1 - y0), tall = Math.hypot(foot - head, y1 - y0), red = as(C.clad, 'metal-painted'), green = steel;
    if (p.cabin) {
      for (const s of [-1, 1]) {
        const T = [], Q = [], B = []; // in the plane of the side: x along the boat, y up it
        span(T, -len / 2, len / 2, 0, tall, -0.03, 0, green);
        for (let i = 0; i < panels; i++) {
          const a = -len / 2 + (len * i) / panels + 0.1, b = -len / 2 + (len * (i + 1)) / panels - 0.1, m = (a + b) / 2, edge = (d, w, c, z) => { span(T, a + d, b - d, 0.1 + d, 0.1 + d + w, 0, z, c); span(T, a + d, b - d, tall - 0.1 - d - w, tall - 0.1 - d, 0, z, c); span(T, a + d, a + d + w, 0.1 + d, tall - 0.1 - d, 0, z, c); span(T, b - d - w, b - d, 0.1 + d, tall - 0.1 - d, 0, z, c); };
          span(T, a, b, 0.1, tall - 0.1, 0, 0.004, red); edge(0, 0.028, line, 0.008); edge(0.07, 0.01, line, 0.007);
          const named = i === (s > 0 ? 0 : panels - 1), port = i % 2 === 1;
          if (named && p.name !== ' ') { addText(T, (p.name || 'KINGFISHER').toUpperCase(), Math.min(0.3, ((b - a) / Math.max(4, (p.name || 'KINGFISHER').length)) * 1.05), m, tall / 2 - 0.12, 0.004, line, 0.012, 0.17); for (const e of [-1, 1]) for (let k = 0; k < 3; k++) { const x = m + e * (0.18 + k * 0.17), y = tall * 0.24; Q.push({ g: new THREE.CircleGeometry(0.055, 10).translate(x, y - 0.02, 0.009), c: [0xf2efe4, 0xd8433a, 0xe6b93c][k] }); for (let f = 0; f < 5; f++) { const t = (f / 5) * 6.283; Q.push({ g: new THREE.CircleGeometry(0.03, 7).translate(x + Math.cos(t) * 0.045, y - 0.02 + Math.sin(t) * 0.045, 0.0075), c: [0xd8433a, 0xf2efe4, 0xd8433a][k] }); } } continue; }
          for (const x of port ? [m - (b - a) * 0.22, m + (b - a) * 0.22] : [m]) {
            if (port) { addLathe(B, [[0.15, 0], [0.2, 0], [0.205, 0.018], [0.185, 0.032], [0.155, 0.026], [0.15, 0.01]], 26, 0, 0, 0, BRASS); moved(B, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, tall * 0.56, 0.004), B.length - 1); G.push({ g: new THREE.CircleGeometry(0.153, 24).translate(x, tall * 0.56, 0.014).applyMatrix4(side(s)), c: C.glass }); Q.push({ g: new THREE.CircleGeometry(0.153, 24).translate(x, tall * 0.56, 0.006), c: 0x2a2622 }); }
            else { const w = Math.min(0.42, (b - a) * 0.3), h0 = tall * 0.36, h1 = tall * 0.78; for (const [u0, u1, v0, v1] of [[-w - 0.03, w + 0.03, h0 - 0.03, h0], [-w - 0.03, w + 0.03, h1, h1 + 0.03], [-w - 0.03, -w, h0, h1], [w, w + 0.03, h0, h1], [-0.012, 0.012, h0, h1]]) span(B, x + u0, x + u1, v0, v1, 0.002, 0.026, BRASS); G.push({ g: new THREE.PlaneGeometry(w * 2, h1 - h0).translate(x, (h0 + h1) / 2, 0.013).applyMatrix4(side(s)), c: C.glass }); for (const e of [-1, 1]) for (let k = 0; k < 5; k++) span(T, x + e * (w * 0.62) - 0.07 + k * 0.03, x + e * (w * 0.62) - 0.045 + k * 0.03, h0, h1, 0.0045, 0.008, k % 2 ? 0xf0ebdf : 0xe2dac8); span(Q, x - w, x + w, h0, h1, 0.003, 0.0045, 0x2a2622); }
          }
        }
        const at = side(s); S.push(...moved(T, at)); K.push(...moved(Q, at)); M.push(...moved(B, at));
      }
      // roof with a slight camber, a handrail along each edge, and what lives up there
      const n = 6, yR = (x) => y1 + 0.075 * (1 - (x / head) ** 2); for (let i = 0; i < n; i++) { const a = -head - 0.03 + ((2 * head + 0.06) * i) / n, b = -head - 0.03 + ((2 * head + 0.06) * (i + 1)) / n, T = []; prism(T, [[a, yR(a) - 0.03], [b, yR(b) - 0.03], [b, yR(b)], [a, yR(a)]], z0 - 0.08, z1 + 0.1, as(0x5d6b66, 'metal-painted'), 2); S.push(...T); }
      for (const s of [-1, 1]) { addBeam(S, [s * (head - 0.07), y1 + 0.1, z0], [s * (head - 0.07), y1 + 0.1, z1], 0.045, 0.045, line); for (let z = z0 + 0.4; z < z1; z += 1.1) span(S, s * (head - 0.07) - 0.015, s * (head - 0.07) + 0.015, y1, y1 + 0.09, z - 0.04, z + 0.04, line); }
      addLathe(M, [[0.1, 0], [0.08, 0.03], [0.075, 0.2]], 16, head * 0.45, yR(head * 0.45), z0 + 1.0, TAR); addLathe(M, [[0.085, 0.2], [0.075, 0.24], [0.072, 0.72], [0.09, 0.74], [0.09, 0.78], [0.06, 0.78]], 16, head * 0.45, yR(head * 0.45), z0 + 1.0, TAR); for (const y of [0.3, 0.44, 0.58]) addLathe(M, [[0.08, 0], [0.08, 0.035]], 16, head * 0.45, yR(0.3) + y, z0 + 1.0, BRASS);
      for (const [x, z, f] of [[-0.35, z0 + 1.7, 1], [0.32, z0 + 2.6, 1], [-0.3, z0 + len * 0.62, 1], [0.35, z0 + len * 0.75, 0]]) { addLathe(K, [[0.12, 0], [0.15, 0.03], [0.17, 0.2], [0.17, 0.22], [0.15, 0.21], [0, 0.19]], 16, x, yR(x), z, f ? as(C.clad, 'metal-painted') : as(0x2f5d8a, 'metal-painted-blue')); addLathe(K, [[0.166, 0.1], [0.171, 0.115], [0.171, 0.15], [0.168, 0.165]], 16, x, yR(x), z, line); if (f) for (let k = 0; k < 3; k++) addPlant(K, 'flower', x + (k - 1) * 0.07, yR(x) + 0.18, z + (k % 2) * 0.05, 0.26, R, [C.leaf, C.leaf2], [0xd8433a, 0xe88fb0, 0xf0ece0][k]); }
      addWire(S, [-0.12, yR(0) + 0.05, z0 + len * 0.3], [-0.05, yR(0) + 0.05, z0 + len * 0.98], old, 0.025, 8); span(S, 0.02, 0.26, yR(0.1) + 0.02, yR(0.1) + 0.06, z0 + len * 0.28, z0 + len * 0.6, old); K.push({ g: new THREE.TorusGeometry(0.15, 0.028, 6, 20).rotateX(Math.PI / 2).translate(-0.4, yR(0.4) + 0.03, z1 - 0.5), c: 0xd9cba4 }, { g: new THREE.TorusGeometry(0.12, 0.028, 6, 20).rotateX(Math.PI / 2).translate(-0.4, yR(0.4) + 0.08, z1 - 0.5), c: 0xd9cba4 });
      // ends of the cabin with their double doors
      for (const [z, s] of [[z0, -1], [z1, 1]]) {
        const T = []; prism(T, [[-foot, y0], [foot, y0], [head, y1], [-head, y1]], z - 0.02, z + 0.02, green, 2); for (const e of [-1, 1]) { span(T, e > 0 ? 0.006 : -0.34, e > 0 ? 0.34 : -0.006, y0 - 0.12, y1 - 0.06, z + s * 0.03 - 0.014, z + s * 0.03 + 0.014, red); span(T, e > 0 ? 0.05 : -0.3, e > 0 ? 0.3 : -0.05, y0 + 0.02, y0 + 0.44, z + s * 0.046 - 0.004, z + s * 0.046 + 0.004, green); span(M, e > 0 ? 0.06 : -0.29, e > 0 ? 0.29 : -0.06, y0 + 0.56, y1 - 0.2, z + s * 0.046 - 0.006, z + s * 0.046 + 0.006, BRASS); face(s > 0 ? [[e * 0.175 - 0.095, y0 + 0.58, z + s * 0.054], [e * 0.175 + 0.095, y0 + 0.58, z + s * 0.054], [e * 0.175 + 0.095, y1 - 0.22, z + s * 0.054], [e * 0.175 - 0.095, y1 - 0.22, z + s * 0.054]] : [[e * 0.175 + 0.095, y0 + 0.58, z + s * 0.054], [e * 0.175 - 0.095, y0 + 0.58, z + s * 0.054], [e * 0.175 - 0.095, y1 - 0.22, z + s * 0.054], [e * 0.175 + 0.095, y1 - 0.22, z + s * 0.054]], 0x2a2622, K); } S.push(...T);
        span(S, -0.4, 0.4, y1 + 0.075, y1 + 0.105, z - (s > 0 ? 0.55 : 0.05), z + (s > 0 ? 0.05 : 0.55), as(C.clad, 'metal-painted')); // the sliding hatch
      }
    }
    // the tiller with its brass end, the rudder under it; ropes and rope fenders
    addWire(M, [0, -0.4, -hl - 0.09], [0, 0.9, -hl - 0.09], 0x3a3f42, 0.035, 10); addTube(M, [[0, 0.88, -hl - 0.09], [0, 1.2, -hl + 0.0], [0, 1.28, -hl + 0.3], [0, 1.27, -hl + 0.62]], 0.026, BRASS, 18, 8); addWire(S, [0, 1.27, -hl + 0.62], [0, 1.25, -hl + 1.05], as(0x8a4f2a, 'wood-mahogany'), 0.022, 8); span(M, -0.012, 0.012, -0.5, 0.1, -hl - 0.5, -hl - 0.08, TAR);
    K.push({ g: new THREE.CapsuleGeometry(0.1, 0.3, 6, 14).translate(0, sheer(hl) - 0.3, hl + 0.16), c: as(0xb7a67c, 'rope') }, { g: new THREE.CapsuleGeometry(0.1, 0.34, 6, 14).rotateZ(Math.PI / 2).translate(0, 0.32, -hl - 0.14), c: as(0xb7a67c, 'rope') });
    for (const [x, z] of [[hw * 0.5, -hl * 0.82], [-hw * 0.5, -hl * 0.82], [0, hl * 0.88]]) addLathe(M, [[0.05, 0], [0.035, 0.03], [0.032, 0.12], [0.055, 0.14], [0.001, 0.16]], 12, x, sheer(z), z, TAR);
    for (const s of [-1, 1]) for (const z of [-hl * 0.45, hl * 0.2]) { K.push({ g: new THREE.CapsuleGeometry(0.06, 0.3, 5, 10).translate(s * (hw + 0.09), 0.22, z), c: 0x26282a }); addWire(K, [s * (hw + 0.09), 0.42, z], [s * (hw - 0.02), 0.62, z], 0x9c8a63, 0.008, 5); }

    /** stands a flat panel up as the port or starboard side of the cabin */
    function side(s) { return new THREE.Matrix4().makeTranslation(s * foot, y0, (z0 + z1) / 2).multiply(new THREE.Matrix4().makeRotationY((s * Math.PI) / 2)).multiply(new THREE.Matrix4().makeRotationX(-lean)); }
  }
}
export default createAsset;
