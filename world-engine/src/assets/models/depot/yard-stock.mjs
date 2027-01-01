/*
 * What stands about in a yard: pallets with boxes on them, drums of oil and grease in a tray that catches what drips,
 * a bin, traffic cones, a board that folds.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBox, addCylinder, addGeo, addText, box, emit, kit, mix, mtx, pivot, rng, shade, textWidth, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KP = kit(), KD = kit(), KC = kit(), KS = kit(), KB = kit();
  const rnd = rng(1000 + p.seed * 77);
  // pallets: 7 deck boards, 3 stringers, 5 bottom boards; 3 columns, extra pallets stack as layer 2; filter boxes on top pallets
  const n = p.palletCount, jx = [0, 1, 2].map(() => (rnd() - 0.5) * 0.12), jz = [0, 1, 2].map(() => (rnd() - 0.5) * 0.16), jr = [0, 1, 2].map(() => (rnd() - 0.5) * 0.22);
  for (let i = 0; i < n; i++) {
    const col = i % 3, layer = Math.floor(i / 3), m = mtx((col - 1) * 1.4 + jx[col], layer * 0.144, jz[col], 0, jr[col] + layer * (rnd() - 0.5) * 0.08, 0);
    for (let b = 0; b < 7; b++) addGeo(KP.s, box(1.2, 0.022, 0.1, 0, 0.133, -0.5 + b * 0.167), shade(C.pallet, (rnd() - 0.5) * 0.14), m.clone());
    for (const dz of [-0.5, 0, 0.5]) addGeo(KP.s, box(1.2, 0.11, 0.1, 0, 0.077, dz), shade(C.pallet, -0.15), m.clone());
    for (let b = 0; b < 5; b++) addGeo(KP.s, box(1.2, 0.022, 0.1, 0, 0.011, -0.5 + b * 0.25), C.pallet, m.clone());
    if (i + 3 >= n) for (let b = 0; b < p.boxesPerPallet; b++) {
      const bx = ((b % 3) - 1) * 0.38, bz = (Math.floor(b / 3) - 0.5) * 0.46, bm = new THREE.Matrix4().multiplyMatrices(m, mtx(bx, 0.144 + 0.13, bz, 0, (rnd() - 0.5) * 0.3, 0));
      addGeo(KP.s, box(0.34, 0.26, 0.34), shade(C.box, (rnd() - 0.5) * 0.12), bm.clone());
      addGeo(KP.s, box(0.05, 0.004, 0.34, 0, 0.131, 0), shade(C.box, -0.25), bm.clone());                      // packing-tape strip
      addText(KP.s, 'FILTERS', 0.05, 0, 0, C.boxInk, 0.004, new THREE.Matrix4().multiplyMatrices(bm, mtx(0, 0, 0.172)), 0.008);
    }
  }
  // drum cluster in a spill-containment tray
  const dc = p.drumCount, tx = 3.6;
  if (dc > 0) {
    addBox(KD.s, 1.5, 0.04, 2.1, tx, 0.02, 0, C.tray);
    for (const sx of [-1, 1]) addBox(KD.s, 0.05, 0.12, 2.1, tx + sx * 0.725, 0.06, 0, C.tray);
    for (const sz of [-1, 1]) addBox(KD.s, 1.5, 0.12, 0.05, tx, 0.06, sz * 1.025, C.tray);
    for (let i = 0; i < dc; i++) {
      const cx = tx + ((i % 2) - 0.5) * 0.64, cz = (Math.floor(i / 2) - 1) * 0.68;
      addCylinder(KD.s, 0.29, 0.29, 0.84, 16, cx, 0.46, cz, 0, 0, 0, C.drum);
      for (const yy of [0.22, 0.46, 0.7]) addCylinder(KD.s, 0.298, 0.298, 0.035, 16, cx, 0.04 + yy, cz, 0, 0, 0, C.drumHoop);   // rolling hoops
      addCylinder(KD.m, 0.3, 0.3, 0.03, 16, cx, 0.885, cz, 0, 0, 0, C.drumLid);
      addCylinder(KD.m, 0.27, 0.27, 0.012, 16, cx, 0.896, cz, 0, 0, 0, C.drumLid);
      addCylinder(KD.m, 0.03, 0.03, 0.02, 8, cx + 0.12, 0.908, cz + 0.05, 0, 0, 0, C.steel);                                          // bung
      addText(KD.s, i % 2 ? 'OIL' : 'GREASE', 0.07, 0, 0, C.tray, 0.005, mtx(cx, 0.903, cz - 0.1, -Math.PI / 2, 0, 0), 0.012);
    }
  }
  // traffic cones (28in) with reflective collars on square rubber bases
  const cn = p.coneCount, rr = y => 0.16 - 0.125 * (y / 0.7);
  for (let i = 0; i < cn; i++) {
    const x = (i - (cn - 1) / 2) * 0.85;
    addBox(KC.s, 0.4, 0.03, 0.4, x, 0.015, 2.0, C.coneBase);
    addCylinder(KC.s, 0.035, 0.16, 0.7, 14, x, 0.38, 2.0, 0, 0, 0, C.cone);
    addCylinder(KC.m, rr(0.47) + 0.004, rr(0.38) + 0.004, 0.09, 14, x, 0.03 + 0.425, 2.0, 0, 0, 0, C.coneBand);
    addCylinder(KC.m, rr(0.58) + 0.004, rr(0.5) + 0.004, 0.08, 14, x, 0.03 + 0.54, 2.0, 0, 0, 0, C.coneBand);
  }
  // A-frame sandwich board: two leaves hinged along the top, bottoms resting on the ground
  if (p.sandwichSign) {
    const A = 0.28, HY = 0.95 * Math.cos(A) + 0.005, sx = -2.6, sz = 2.4;
    const words = String(p.signText || ' ').trim().split(/\s+/), l1 = words[0], l2 = words.slice(1).join(' ');
    for (const f of [1, -1]) {
      const m = mtx(sx, HY, sz, -f * A, f > 0 ? 0 : Math.PI, 0);   // front leaf leans toward +Z, rear leaf toward -Z
      addGeo(KS.s, box(0.66, 0.99, 0.025, 0, -0.475, 0), C.signFrame, m.clone());
      addGeo(KS.s, box(0.6, 0.93, 0.012, 0, -0.475, 0.016), C.sign, m.clone());
      for (const [line, dy] of [[l1, -0.3], [l2, -0.62]]) if (line) { const sz2 = Math.min(0.13, 0.5 / Math.max(1, textWidth(line, 1))); addText(KS.s, line, sz2, 0, 0, C.signInk, 0.01, new THREE.Matrix4().multiplyMatrices(m, mtx(0, dy, 0.026)), sz2 * 0.16); }
    }
    addCylinder(KS.m, 0.015, 0.015, 0.62, 8, sx, HY, sz, 0, 0, Math.PI / 2, C.steel);
  }
  // 96-gal wheeled trash bin (tapered body, hinged lid)
  if (p.trashBin) {
    const bx = -3.4, bz = -0.2, body = new THREE.BoxGeometry(0.58, 1.0, 0.7), pos = body.attributes.position;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0) { pos.setX(i, pos.getX(i) * 0.82); pos.setZ(i, pos.getZ(i) * 0.82); }
    body.translate(bx, 0.6, bz); K.s.push({ g: body, c: C.bin });
    for (const sx of [-1, 1]) { addCylinder(K.s, 0.1, 0.1, 0.06, 12, bx + sx * 0.26, 0.1, bz - 0.3, 0, 0, Math.PI / 2, C.wheel); addBox(K.s, 0.06, 0.1, 0.06, bx + sx * 0.2, 0.05, bz + 0.25, C.wheel); }
    addCylinder(K.m, 0.015, 0.015, 0.52, 8, bx, 0.1, bz - 0.3, 0, 0, Math.PI / 2, C.steel);
    addBox(K.s, 0.3, 0.04, 0.05, bx, 0.98, bz + 0.37, C.binLid);     // front grab bar
    addBox(KB.s, 0.64, 0.04, 0.78, 0, 0.02, 0.39, C.binLid);
    addBox(KB.s, 0.64, 0.07, 0.03, 0, -0.01, 0.77, C.binLid);
    addBox(KB.s, 0.3, 0.03, 0.04, 0, 0.055, 0.66, shade(C.binLid, 0.2));
    emit(pivot(g, 'binLid', bx, 1.1, bz - 0.36), KB);
  }
  // oil stains
  if (p.oilStains) {
    const spots = [[tx + 0.9, 1.4, 0.34], [tx - 1.0, -1.45, 0.22], [-1.9, 0.7, 0.3], [0.6, -0.9, 0.18]];
    for (const [x, z, r] of spots.slice(0, dc > 0 ? 4 : 2)) for (let s = 0; s < 2; s++) { const c = new THREE.CircleGeometry(r * (1 - s * 0.3), 14); c.rotateX(-Math.PI / 2); c.scale(1, 1, 0.7 + rnd() * 0.4); c.translate(x, 0.006 + s * 0.002, z); K.s.push({ g: c, c: mix(C.stain, 0x6b6558, s * 0.35) }); }
  }
  emit(g, KP);
  emit(g, KD);
  emit(g, KC);
  emit(g, KS);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Pallets and drums',
  zones: {
    pallet: '#a88456', box: '#b48a52', boxInk: '#2a3a8a', drum: '#2f4f8f', drumHoop: '#243f75', drumLid: '#c9ced3', tray: '#2b2d31', cone: '#ff6a1a', coneBand: '#f4f4f1',
    coneBase: '#1b1b1d', sign: '#f2c400', signInk: '#111111', signFrame: '#2a2b2e', bin: '#2f4a35', binLid: '#223a29', wheel: '#151517', stain: '#1c1b1a', steel: '#9aa0a6',
  },
  colorways: {
    'Midnight': { pallet: '#5c5348', box: '#6a5e50', drum: '#1d1e21', drumHoop: '#141416', cone: '#e0261c', sign: '#e0261c', signInk: '#f4f4f1', bin: '#26272a', binLid: '#1b1c1e' },
    'Route 66': { pallet: '#c88a3c', box: '#d8c9a8', boxInk: '#9c3328', drum: '#6cc6c0', drumHoop: '#58aaa4', cone: '#9c3328', sign: '#6cc6c0', signInk: '#9c3328', bin: '#9c3328', binLid: '#7a281f' },
    'Fleet': { drum: '#2c2a28', drumHoop: '#1d1c1b', cone: '#ff6a00', sign: '#f2b705', bin: '#2c2a28', binLid: '#1d1c1b' },
  },
  colours: { pallet: 'Pallets', drum: 'Drums', bin: 'Bin' },
  settings: {
    palletCount: { type: 'range', default: 3, min: 0, max: 6, step: 1, label: 'Pallets', affects: 'geometry', describe: 'Three stand side by side; more go on top.' },
    boxesPerPallet: { type: 'range', default: 2, min: 0, max: 6, step: 1, label: 'Boxes', affects: 'geometry', describe: 'How many boxes stand on each of the upper pallets.' },
    drumCount: { type: 'range', default: 4, min: 0, max: 6, step: 1, label: 'Drums', affects: 'geometry', describe: 'How many drums stand in the tray.' },
    coneCount: { type: 'range', default: 0, min: 0, max: 8, step: 1, label: 'Cones', affects: 'geometry', describe: 'Traffic cones in a row in front.' },
    sandwichSign: { type: 'toggle', default: false, label: 'Folding sign', affects: 'geometry', describe: 'A board on two legs that says what is for sale.' },
    signText: { type: 'text', default: 'HITCH SALE', label: 'It says', affects: 'geometry', describe: 'What the folding sign says: its first word above, the rest below.', when: (p) => p.sandwichSign },
    trashBin: { type: 'toggle', default: true, label: 'Bin', affects: 'geometry', describe: 'A bin on two wheels.' },
    oilStains: { type: 'toggle', default: true, label: 'Stains', affects: 'geometry', describe: 'Oil on the ground round the drums.' },
    seed: { type: 'range', default: 3, min: 1, max: 9, step: 1, label: 'Laid out', affects: 'geometry', describe: 'Another number lays the pallets and boxes out in another way.' },
  },
  rig: {
    binLid: { axis: 'x', range: [-105, 0], describe: 'The lid of the bin opens.' },
  },
  lacks: (p) => (p.trashBin ? [] : ['binLid']),
  build,
});
