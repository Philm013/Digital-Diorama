/*
 * Tanks & Stacks: the round things that stand beside farms and works. Grain silos and bins, water towers, fuel tanks,
 * brick chimney stacks, cooling towers, gasholders and bottle kilns.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addCylinder, addLathe, addTube, addWire, as, assemble, BASE, bindPart, COLORWAYS, covered, insetPoly, MAT, METAL, moved, openingPoly, prism, ring, shade, SMOOTH, span, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'tank-silo', name: 'Tanks & Stacks', category: 'Works', summary: 'Grain silos and bins, water towers, fuel tanks, chimney stacks, cooling towers, gasholders and bottle kilns.' };
export const VARIANTS = {
  silo: { label: 'Tower silo', params: {} },
  'grain-bin': { label: 'Grain bin', params: { type: 'bin', radius: 3, height: 5 } },
  'water-tower': { label: 'Water tower', params: { type: 'waterTower', radius: 2.2, height: 11, colorway: 'forest-cabin' } },
  'fuel-tank': { label: 'Fuel tank', params: { type: 'tank', radius: 1.1, height: 4.5, colorway: 'coastal' } },
  stack: { label: 'Mill chimney', params: { type: 'stack', radius: 1.4, height: 22, colorway: 'heritage-brick' } },
  kiln: { label: 'Bottle kiln', params: { type: 'kiln', radius: 3, height: 11, colorway: 'heritage-brick' } },
  'cooling-tower': { label: 'Cooling tower', params: { type: 'cooling', radius: 9, height: 22, colorway: 'monochrome' } },
  gasholder: { label: 'Gasholder', params: { type: 'gasholder', radius: 8, height: 11, colorway: 'industrial-loft', painted: '#6d8f86' } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'nordic-timber', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  type: { type: 'choice', default: 'silo', options: ['silo', 'bin', 'waterTower', 'tank', 'stack', 'cooling', 'gasholder', 'kiln'], label: 'Type', affects: 'geometry', describe: 'What it is.' },
  radius: { type: 'range', default: 2, min: 0.5, max: 14, step: 0.1, unit: 'm', label: 'Radius', affects: 'geometry', describe: 'At its widest.' },
  height: { type: 'range', default: 11, min: 1.5, max: 40, step: 0.5, unit: 'm', label: 'Height', affects: 'geometry', describe: 'From the ground to the top (a lying tank: its length).' },
  ladder: { type: 'toggle', default: true, label: 'Ladder', affects: 'geometry', describe: 'A caged ladder up the side.' },
  clad: zone('clad', 'Cladding'), stone: zone('stone', 'Concrete'), metal: zone('metal', 'Metal'), roof: zone('roof', 'Roof'), beam: zone('beam', 'Timber'), painted: zone('painted', 'Paint'),
};
export const rig = {};
export const detach = [];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), S = [], M = [], Sm = [], R = p.radius, H = p.height, seg = Math.max(28, Math.min(56, Math.round(R * 11)));
  root.name = meta.id;
  const hoop = (list, r, y, h, c) => addLathe(list, [[r - 0.02, y], [r + 0.03, y], [r + 0.03, y + h], [r - 0.02, y + h]], seg, 0, 0, 0, c);
  const ladder = (x, y0, y1, cage = true) => {
    for (const s of [-0.22, 0.22]) addWire(M, [x, y0, s], [x, y1, s], C.metal, 0.022, 5);
    for (let y = y0 + 0.3; y < y1; y += 0.3) addWire(M, [x, y, -0.22], [x, y, 0.22], C.metal, 0.014, 4);
    if (cage) for (let y = y0 + 2.4; y < y1; y += 1.1) M.push({ g: new THREE.TorusGeometry(0.36, 0.014, 4, 12, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2).translate(x + 0.02, y, 0), c: C.metal });
  };
  if (p.type === 'silo') {
    const top = H - R * 0.75;
    addLathe(S, [[R + 0.18, 0], [R + 0.18, 0.35], [R, 0.42], [R, top]], seg, 0, 0, 0, as(C.stone, 'board-formed-concrete'));
    for (let y = 0.7; y < top; y += 0.62) hoop(M, R, y, 0.05, C.metal);
    addLathe(Sm, Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [Math.max(0.001, (R + 0.06) * Math.cos(a)), top + R * 0.75 * Math.sin(a)]; }), seg, 0, 0, 0, as(0xb9c0c2, 'metal-galvanised')); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; addTube(M, Array.from({ length: 6 }, (_, k) => { const e = (k / 5) * (Math.PI / 2) * 0.96; return [Math.cos(a) * (R + 0.075) * Math.cos(e), top + (R * 0.75 + 0.015) * Math.sin(e), Math.sin(a) * (R + 0.075) * Math.cos(e)]; }), 0.018, 0xaab2b4, 8, 5); } addLathe(M, [[0.3, 0], [0.3, 0.3], [0.38, 0.32], [0.001, 0.5]], 18, 0, top + R * 0.75 - 0.05, 0, 0xaab2b4);
    hoop(M, R + 0.05, top - 0.06, 0.14, C.metal);
    // the chute the silage falls down
    span(S, -0.5, 0.5, 0, top - 0.2, -R - 0.75, -R + 0.1, as(0xb9c0c2, 'corrugated-iron')); addBeam(S, [0, top - 0.2, -R - 0.75], [0, top + 0.35, -R + 0.1], 1.06, 0.08, C.roof);
    if (p.ladder) ladder(R + 0.2, 0.3, top + 0.3);
  } else if (p.type === 'bin') {
    const cone = R * 0.42, top = H - cone, waves = Math.round(top / 0.24), prof = [[R + 0.12, 0], [R + 0.12, 0.2], [R, 0.22]];
    for (let i = 0; i <= waves * 2; i++) prof.push([R + (i % 2 ? 0.035 : 0), 0.22 + ((top - 0.22) * i) / (waves * 2)]);
    addLathe(M, prof, seg, 0, 0, 0, as(0xb4bcbe, 'metal-galvanised'));
    addLathe(M, [[R + 0.18, top - 0.06], [0.35, H - 0.12], [0.35, H], [0, H]], seg, 0, 0, 0, as(0xa6b0b4, 'metal-galvanised'));
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; addWire(M, [Math.cos(a) * (R + 0.15), top - 0.01, Math.sin(a) * (R + 0.15)], [Math.cos(a) * 0.35, H - 0.09, Math.sin(a) * 0.35], 0x8a9498, 0.025, 5); }
    span(S, -0.5, 0.5, 0.2, 2.2, R - 0.05, R + 0.06, as(0x9fa9ac, 'metal-galvanised')); span(S, -0.43, 0.43, 0.27, 2.12, R + 0.05, R + 0.09, as(0x8b969a, 'metal-riveted')); for (const y of [0.6, 1.75]) span(M, -0.47, -0.2, y - 0.03, y + 0.03, R + 0.09, R + 0.11, C.metal); addWire(M, [0.32, 1.1, R + 0.09], [0.32, 1.1, R + 0.16], C.metal, 0.012, 6); addWire(M, [0.2, 1.1, R + 0.15], [0.34, 1.1, R + 0.15], C.metal, 0.014, 6);
    if (p.ladder) ladder(R + 0.12, 0.3, top + 0.2, false);
  } else if (p.type === 'waterTower') {
    const tank = Math.min(H * 0.32, R * 1.5), y0 = H - tank - R * 0.55, f = R * 1.15, legs = 6;
    for (let i = 0; i < legs; i++) {
      const P = (k, r, y) => { const a = ((k + 0.5) * 2 * Math.PI) / legs; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, rows = Math.max(2, Math.round(y0 / 2.6)), at = (y) => f + (R * 0.8 - f) * (y / y0);
      addBeam(S, P(i, f, 0), P(i, R * 0.8, y0), 0.2, 0.2, C.beam);
      span(S, P(i, f, 0)[0] - 0.25, P(i, f, 0)[0] + 0.25, -0.1, 0.12, P(i, f, 0)[2] - 0.25, P(i, f, 0)[2] + 0.25, C.stone);
      for (let j = 0; j < rows; j++) { const a = (y0 * j) / rows, b = (y0 * (j + 1)) / rows; addBeam(S, P(i, at(b), b - 0.1), P(i + 1, at(b), b - 0.1), 0.12, 0.12, C.beam); addWire(M, P(i, at(a), a), P(i + 1, at(b), b), C.metal, 0.018, 5); addWire(M, P(i + 1, at(a), a), P(i, at(b), b), C.metal, 0.018, 5); }
    }
    addCylinder(S, R + 0.25, R + 0.25, 0.14, seg, 0, y0 + 0.07, 0, C.floor);
    const n = Math.round(R * 14);
    for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n, w = (2 * Math.PI * R) / n; S.push({ g: new THREE.BoxGeometry(w * 0.96, tank, 0.06).translate(0, y0 + 0.14 + tank / 2, R - 0.03).rotateY(a), c: [C.clad, C.clad2, C.clad3][(i * 7) % 3] }); }
    for (let i = 0; i < 5; i++) hoop(M, R + 0.03, y0 + 0.3 + (tank - 0.4) * Math.pow(i / 4, 1.2), 0.05, C.metal);
    addLathe(S, [[R + 0.16, y0 + 0.14 + tank], [0.02, H]], seg, 0, 0, 0, C.roof);
    addCylinder(M, 0.12, 0.12, y0, 8, 0, y0 / 2, 0, C.metal);
    if (p.ladder) ladder(R + 0.12, 0.2, y0 + tank);
  } else if (p.type === 'tank') {
    const L = H, y = R + 0.55;
    Sm.push({ g: new THREE.CylinderGeometry(R, R, L - R * 0.5, seg).rotateZ(Math.PI / 2).translate(0, y, 0), c: C.clad });
    for (const s of [-1, 1]) { Sm.push({ g: new THREE.SphereGeometry(R, seg, 8).scale(0.25, 1, 1).translate(s * (L / 2 - R * 0.25), y, 0), c: C.clad3 }); span(S, s * L * 0.28 - 0.18, s * L * 0.28 + 0.18, 0, y - R * 0.6, -R * 0.85, R * 0.85, C.stone); }
    addCylinder(M, 0.18, 0.18, 0.3, 12, 0, y + R + 0.1, 0, C.metal); addWire(M, [L * 0.2, y + R, 0], [L * 0.2, y + R + 0.7, 0], C.metal, 0.04, 6);
    if (p.ladder) { for (const s of [-0.2, 0.2]) addWire(M, [s, 0, R + 0.35], [s, y + R + 0.1, R * 0.25], C.metal, 0.02, 5); for (let k = 1; k < 8; k++) addWire(M, [-0.2, (k * (y + R)) / 8, R + 0.35 - (k * (R * 0.75 + 0.1)) / 8], [0.2, (k * (y + R)) / 8, R + 0.35 - (k * (R * 0.75 + 0.1)) / 8], C.metal, 0.014, 4); }
  } else if (p.type === 'stack') {
    const base = R * 1.5, bh = Math.min(3, H * 0.16), rt = R * 0.62, bricks = covered('brick', C.clad), band = shade(bricks, 0.86);
    for (const [w, y0, y1, c] of [[base, 0, bh, bricks], [base + 0.1, bh - 0.32, bh - 0.12, band], [base + 0.12, 0, 0.35, C.quoin], [base + 0.12, bh - 0.12, bh, C.quoin]]) span(S, -w, w, y0, y1, -w, w, c);
    S.push({ g: new THREE.CylinderGeometry(R * 1.02, base * 1.38, 0.5, 4, 1).rotateY(Math.PI / 4).translate(0, bh + 0.2, 0), c: C.quoin });
    addLathe(S, Array.from({ length: 13 }, (_, i) => [R + (rt - R) * (i / 12), bh + (H - bh) * (i / 12)]), seg, 0, 0, 0, bricks);
    for (const [k, h, o] of [[0.1, 0.22, 0.07], [0.9, 0.22, 0.08], [0.93, 0.3, 0.17], [0.962, 0.34, 0.28], [0.99, 0.18, 0.2]]) { const r = R + (rt - R) * k, y = bh + (H - bh) * k; addLathe(S, [[r - 0.02, y], [r + o, y + 0.04], [r + o, y + h], [r - 0.15, y + h]], seg, 0, 0, 0, k > 0.98 ? C.quoin : band); }
    addLathe(S, [[rt - 0.2, H - 0.6], [rt - 0.2, H + 0.1]], 20, 0, 0, 0, 0x2b2622);
    for (let y = bh + 2.5; y < H - 1; y += 3.2) hoop(M, R + (rt - R) * ((y - bh) / (H - bh)), y, 0.09, C.metal);
    if (p.ladder) addWire(M, [R + 0.05, bh, 0], [rt + 0.2, H + 1, 0], C.metal, 0.025, 5);
  } else if (p.type === 'kiln') {
    // a bottle of brick: straight at its foot, drawn in to a neck, with a corbelled rim, a doorway and holes for the draught
    const bricks = covered('brick', C.clad), old = shade(bricks, 0.82), body = new THREE.SplineCurve([[1, 0.02], [1, 0.14], [0.97, 0.25], [0.85, 0.38], [0.65, 0.5], [0.49, 0.6], [0.41, 0.7], [0.375, 0.82], [0.36, 0.95]].map(([r, h]) => new THREE.Vector2(r * R, h * H))), prof = body.getPoints(30).map((v) => [v.x, v.y]), at = (y) => { let i = 1; while (i < prof.length - 1 && prof[i][1] < y) i++; const [a, b] = [prof[i - 1], prof[i]], f = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1]))); return a[0] + (b[0] - a[0]) * f; };
    addLathe(S, prof, seg, 0, 0, 0, bricks); addLathe(S, [[R + 0.02, 0], [R + 0.14, 0], [R + 0.14, 0.32], [R - 0.02, 0.4]], seg, 0, 0, 0, C.stone); const rim = at(H * 0.95); addLathe(S, [[rim - 0.02, H * 0.95 - 0.22], [rim + 0.07, H * 0.95 - 0.18], [rim + 0.07, H * 0.95 - 0.08], [rim + 0.15, H * 0.95 - 0.06], [rim + 0.15, H * 0.95 + 0.1], [rim + 0.06, H], [rim - 0.16, H], [rim - 0.16, H - 0.8]], seg, 0, 0, 0, old);
    for (const k of [0.17, 0.4, 0.72]) hoop(M, at(H * k), H * k, 0.07, as(C.metal, 'metal-iron'));
    const hole = (w, h, y, a, door) => { const T = [], r = at(y + h * 0.6), o = openingPoly('segmentalArch', 0, w, 0, h); prism(T, o, r - 0.04, r + 0.03, 0x1d1815); ring(T, o, insetPoly(o, -(door ? 0.24 : 0.12)), r - 0.3, r + (door ? 0.12 : 0.06), old); if (door) for (let i = 0; i < 5; i++) span(T, -w / 2 + (i * w) / 5 + 0.006, -w / 2 + ((i + 1) * w) / 5 - 0.006, 0.03, h * 0.9, r + 0.03, r + 0.06, shade(as(C.door, 'wood-boards-grey'), 0.9 + (i % 2) * 0.12)); S.push(...moved(T, new THREE.Matrix4().makeRotationY(a).setPosition(0, y, 0))); };
    hole(1.15, 2.05, 0.02, 0, true); for (let i = 0; i < 6; i++) hole(0.34, 0.42, H * 0.2, ((i + 0.5) * Math.PI) / 3); for (let i = 0; i < 4; i++) hole(0.26, 0.34, H * 0.47, (i * Math.PI) / 2 + 0.4);
  } else if (p.type === 'cooling') {
    const waist = 0.72, shell = as(C.stone, 'concrete-smooth'), r = (h) => { const k = (h - waist) / waist; return R * Math.sqrt(0.36 + 0.64 * k * k * (h < waist ? 1 : 0.55)); }, y0 = H * 0.08, rows = 18;
    addLathe(Sm, Array.from({ length: rows + 1 }, (_, j) => [r(j / rows), y0 + (H - y0) * (j / rows)]), 56, 0, 0, 0, shell); for (let j = 1; j < 9; j++) addLathe(Sm, [[r(j / 9) - 0.02, y0 + ((H - y0) * j) / 9 - 0.05], [r(j / 9) + 0.035, y0 + ((H - y0) * j) / 9 - 0.03], [r(j / 9) + 0.035, y0 + ((H - y0) * j) / 9 + 0.03], [r(j / 9) - 0.02, y0 + ((H - y0) * j) / 9 + 0.05]], 56, 0, 0, 0, shade(shell, 0.9));
    addLathe(Sm, [[r(1) + 0.1, H - 0.25], [r(1) + 0.1, H + 0.05], [r(1) - 0.25, H + 0.05], [r(0.8) - 0.25, y0 + (H - y0) * 0.8], [r(0.6) - 0.25, y0 + (H - y0) * 0.6]], 56, 0, 0, 0, shade(shell, 0.8));
    for (let i = 0; i < 28; i++) for (const s of [-1, 1]) { const a = (i * 2 * Math.PI) / 28, b = a + (s * Math.PI) / 28, q = r(0); addBeam(S, [Math.cos(a) * q * 1.03, 0, Math.sin(a) * q * 1.03], [Math.cos(b) * q, y0 + 0.1, Math.sin(b) * q], 0.2, 0.2, C.stone3); }
    addLathe(S, [[R * 1.12, 0], [R * 1.12, 0.5], [R * 1.08, 0.5], [R * 1.08, 0]], 40, 0, 0, 0, C.stone);
  } else {
    const n = 14, lift = H * 0.72, q = R + 0.35;
    const drum = as(C.painted, 'metal-painted'); addLathe(Sm, Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * (Math.PI / 2); return [Math.max(0.001, (R - 0.05) * Math.cos(a)), lift + R * 0.14 * Math.sin(a)]; }), seg, 0, 0, 0, drum);
    addLathe(Sm, [[R - 0.05, 0], [R - 0.05, lift]], seg, 0, 0, 0, drum); for (const k of [0.33, 0.66, 0.985]) hoop(M, R - 0.02, lift * k, 0.16, shade(C.painted, 0.8));
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; addWire(M, [Math.cos(a) * (R - 0.03), 0, Math.sin(a) * (R - 0.03)], [Math.cos(a) * (R - 0.03), lift, Math.sin(a) * (R - 0.03)], shade(C.painted, 0.85), 0.04, 6); }
    for (let i = 0; i < n; i++) {
      const P = (k, y) => { const a = (k * 2 * Math.PI) / n; return [Math.cos(a) * q, y, Math.sin(a) * q]; };
      addBeam(M, P(i, 0), P(i, H), 0.22, 0.22, C.metal);
      for (const y of [H * 0.5, H]) addBeam(M, P(i, y - 0.1), P(i + 1, y - 0.1), 0.26, 0.14, C.metal);
      addWire(M, P(i, 0.2), P(i + 1, H * 0.5), C.metal, 0.025, 4); addWire(M, P(i, H * 0.5), P(i + 1, H - 0.2), C.metal, 0.025, 4);
    }
    addLathe(S, [[R + 0.8, 0], [R + 0.8, 0.4], [R + 0.05, 0.4]], seg, 0, 0, 0, C.stone);
  }
  return assemble(root, [['masonry', S, MAT], ['metal', M, METAL], ['shell', Sm, SMOOTH]], p.mergeForProduction);
}
export default createAsset;
