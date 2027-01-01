/*
 * A trailer that empties itself: a pump in the box on its tongue pushes two rams, and a scissor frame keeps the body
 * straight as it rises. Its gates swing open, or lift at the foot to spread gravel as it rolls.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import { GEAR, PRICE_TAG, addAxle, addBar, addBox, addCoupler, addCylinder, addFender, addJack, addMarker, addPlate,
  addTailLight, addTape, addTelescope, addTube, addWire, bentBox, box, emit, helixPts, kit, numberPlate, pivot,
  shade, wheelsOf, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KB = kit(), KGL = kit(), KGR = kit(), KD = kit(), KT = kit();
  const L = 4.27, W = 2.13, FT = 0.78, r = 0.36, tw = 0.21, half = W / 2 + 0.16, WH = p.sideWallHeight === 'High' ? 1.22 : 0.61;
  const zH = -L / 2;
  // main frame (stays on axles)
  for (const s of [-1, 1]) addBox(K.s, 0.1, 0.2, L + 0.2, s * 0.5, FT - 0.12, 0, C.frame);
  for (const s of [-1, 1]) addBox(K.s, 0.08, 0.15, L, s * (W / 2 - 0.06), FT - 0.1, 0, C.frame);
  for (let z = -L / 2 + 0.3; z < L / 2; z += 0.6) addBox(K.s, W - 0.1, 0.1, 0.08, 0, FT - 0.1, z, C.frame);
  for (const s of [-1, 1]) { addBox(K.s, 0.1, 0.14, 0.14, s * 0.5, FT - 0.02, zH, C.frame); addCylinder(K.m, 0.03, 0.03, 0.18, 8, s * 0.5, FT, zH, 0, 0, Math.PI / 2, C.ram); }
  const axles = [-0.42, 0.42].map(o => o - 0.35);
  for (const az of axles) addAxle(g, K, C, half, r, az, r, tw, FT - 0.22, { springLen: 0.62, lugs: 16, nuts: 6, brand: 'DUMPRO' });
  for (const s of [-1, 1]) {
    for (const az of axles) addFender(K.s, s * half, r, az, r, 0.3, C.fender, { skirt: 0.02 });
    addBox(K.s, 0.3, 0.008, 0.25, s * half, 2 * r + 0.075, (axles[0] + axles[1]) / 2, C.fender);
    addTape(K, C, [s * (W / 2 + 0.004), FT - 0.1, -L / 2 + 0.1], [s * (W / 2 + 0.004), FT - 0.1, L / 2 - 0.1]);
    addMarker(K, C, s * (W / 2 + 0.01), FT - 0.1, L / 2 - 0.08, C.amber, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.01), FT - 0.1, -L / 2 + 0.1, C.lamp, s * Math.PI / 2);
    addTailLight(K, C, s * (W / 2 - 0.2), FT - 0.28, -L / 2 - 0.08);
  }
  addBox(K.s, W, 0.1, 0.1, 0, FT - 0.28, -L / 2 - 0.02, C.frame);
  addTape(K, C, [-W / 2 + 0.35, FT - 0.28, -L / 2 - 0.072], [W / 2 - 0.35, FT - 0.28, -L / 2 - 0.072]);
  addPlate(K, C, 0.45, FT - 0.4, -L / 2 - 0.06, p.plateText);
  // the hoses of its rams
  const baseZ = zH + 1.55, baseY = FT - 0.08, bed = pivot(g, 'bed', 0, FT, zH);
  for (const s of [-1, 1]) addTube(K.s, [[s * 0.18, baseY, baseZ - 0.1], [s * 0.1, baseY - 0.05, baseZ + 0.6], [s * 0.05, FT - 0.1, L / 2 - 0.2], [s * 0.05, FT + 0.1, L / 2 + 0.25]], 0.012, C.hose, 20, 5);
  // two rams from the frame to the body, and the scissor frame beside them
  for (const s of [-1, 1]) {
    addTelescope(g, bed, `ram${s}`, [s * 0.25, baseY, baseZ], [s * 0.25, -0.06, 2.5], [0, FT - 0.06 - baseY, zH + 2.5 - baseZ], 0.93, 0.06, [C.frame, C.ram]);
    addTelescope(g, bed, `arm${s}`, [s * 0.4, FT - 0.05, zH + 0.9], [s * 0.4, -0.06, 1.9], [0, -0.01, 1], 0.8, 0.04, [C.frame, C.frame]);
    addTelescope(g, bed, `leg${s}`, [s * 0.4, FT - 0.05, zH + 1.9], [s * 0.4, -0.06, 0.9], [0, -0.01, -1], 0.8, 0.04, [C.frame, C.frame]);
  }
  // dump body about its hinge at the back
  addBox(KB.s, W, 0.06, L, 0, 0.03, L / 2, C.body);
  for (const s of [-1, 1]) addBox(KB.s, 0.12, 0.14, L, s * 0.5, -0.07, L / 2, C.frame);
  for (let z = 0.3; z < L; z += 0.5) addBox(KB.s, W - 0.04, 0.08, 0.06, 0, -0.03, z, C.frame);
  const nr = Math.round(L / 0.55);
  for (const s of [-1, 1]) {
    addBox(KB.s, 0.012, WH, L, s * (W / 2 - 0.006), 0.06 + WH / 2, L / 2, C.body);
    addBox(KB.s, 0.012, WH, L, s * (W / 2 - 0.03), 0.06 + WH / 2, L / 2, shade(C.body, -0.12));
    addBox(KB.s, 0.1, 0.06, L + 0.04, s * (W / 2 + 0.02), 0.06 + WH, L / 2, C.rib);
    for (let i = 0; i <= nr; i++) addBox(KB.s, 0.04, WH, 0.07, s * (W / 2 + 0.02), 0.06 + WH / 2, 0.05 + (i / nr) * (L - 0.1), C.rib);
    addTape(KB, C, [s * (W / 2 + 0.042), 0.2, 0.15], [s * (W / 2 + 0.042), 0.2, L - 0.15]);
  }
  // front wall (taller) + tarp roller housing + crank
  addBox(KB.s, W, WH + 0.25, 0.012, 0, 0.06 + (WH + 0.25) / 2, L - 0.006, C.body);
  for (let i = 1; i < 4; i++) addBox(KB.s, 0.06, WH + 0.25, 0.04, -W / 2 + (i / 4) * W, 0.06 + (WH + 0.25) / 2, L + 0.02, C.rib);
  addBox(KB.s, W + 0.06, 0.08, 0.3, 0, 0.06 + WH + 0.25, L - 0.12, C.rib);
  addCylinder(KB.s, 0.035, 0.035, W + 0.15, 10, 0, 0.06 + WH + 0.33, L - 0.1, 0, 0, Math.PI / 2, C.roller);
  addTube(KB.m, [[W / 2 + 0.08, 0.06 + WH + 0.33, L - 0.1], [W / 2 + 0.12, 0.06 + WH + 0.1, L - 0.1], [W / 2 + 0.12, 0.06 + WH - 0.4, L - 0.1], [W / 2 + 0.2, 0.06 + WH - 0.42, L - 0.1]], 0.01, C.chain, 12, 5);
  if (p.tarpCoverState === 'Over the load') {
    const t = bentBox(W + 0.02, 0.01, L, 0.08, 10); t.translate(0, 0.06 + WH + 0.08, L / 2); KT.s.push({ g: t, c: C.tarp });
    for (const s of [-1, 1]) addWire(KT.m, [s * (W / 2 + 0.07), 0.06 + WH * 0.5, (L - 0.12)], [s * (W / 2 + 0.03), 0.06 + WH + 0.08, 0.05], C.chain, 0.015, 6);
    addCylinder(KT.s, 0.05, 0.05, W + 0.06, 12, 0, 0.06 + WH + 0.08, 0.04, 0, 0, Math.PI / 2, C.tarp);
  } else {
    addCylinder(KT.s, 0.08, 0.08, W - 0.04, 14, 0, 0.06 + WH + 0.35, L - 0.12, 0, 0, Math.PI / 2, C.tarp);
    for (const s of [-1, 1]) addWire(KT.m, [s * (W / 2 + 0.07), 0.06 + WH * 0.5, (L - 0.12)], [s * (W / 2 + 0.07), 0.06 + WH + 0.35, L - 0.12], C.chain, 0.015, 6);
  }
  for (const s of [-1, 1]) { addCylinder(KT.m, 0.05, 0.05, 0.08, 10, s * (W / 2 + 0.07), 0.06 + WH * 0.5, (L - 0.12), 0, 0, Math.PI / 2, C.chain); addTube(KT.m, helixPts(s * (W / 2 + 0.07), 0.06 + WH * 0.5, (L - 0.12), 0.04, 0.012, 4, 'x', 8), 0.006, C.chain, 30, 3); }
  emit(bed, KT);
  // rear barn gates (children of the bed) – hinge posts at the rear opening edges
  const GW = W / 2, GH = WH + 0.06;
  const barn = p.gateMode === 'Two doors';
  if (barn) for (const [k, s, nm] of [[KGL, 1, 'gateLeft'], [KGR, -1, 'gateRight']]) {
    addBox(k.s, GW - 0.01, GH, 0.04, -s * GW / 2, GH / 2, 0, C.body);
    for (let i = 0; i < 3; i++) addBox(k.s, GW - 0.06, 0.05, 0.03, -s * GW / 2, 0.15 + i * (GH - 0.2) / 2, -0.03, C.rib);
    addCylinder(k.m, 0.012, 0.012, GH + 0.25, 6, -s * (GW - 0.1), GH / 2, -0.06, 0, 0, 0, C.chain);
    addBox(k.m, 0.04, 0.18, 0.04, -s * (GW - 0.1), GH * 0.55, -0.09, C.chain);
    for (const y of [0.15, GH - 0.15]) addCylinder(k.s, 0.025, 0.025, 0.1, 8, 0, y, -0.02, 0, 0, 0, C.frame);
    emit(pivot(bed, nm, s * GW, 0, -0.03), k);
  }
  else {                                                    // one flap that hangs from the top edge
    const ks = kit();
    addBox(ks.s, W - 0.04, GH, 0.04, 0, -GH / 2, 0, C.body);
    for (let i = 0; i < 3; i++) addBox(ks.s, W - 0.1, 0.05, 0.03, 0, -0.14 - i * (GH - 0.3) / 2, -0.03, C.rib);
    for (const s of [-1, 1]) { addBox(ks.m, 0.05, 0.2, 0.05, s * (W / 2 - 0.12), -GH + 0.14, -0.05, C.chain); addCylinder(ks.m, 0.012, 0.012, GH - 0.1, 6, s * (W / 2 - 0.12), -GH / 2, -0.05, 0, 0, 0, C.chain); addCylinder(ks.s, 0.025, 0.025, 0.14, 8, s * (W / 2 - 0.2), 0, -0.02, 0, 0, Math.PI / 2, C.frame); }
    emit(pivot(bed, 'spreader', 0, GH, -0.03), ks);
  }
  emit(bed, KB);
  // tongue + front pump/battery box
  const tz = L / 2 + 1.55, ty = 0.5, bx = L / 2 + 0.42;
  for (const s of [-1, 1]) addBar(K.s, [s * 0.5, FT - 0.12, L / 2 - 0.2], [s * 0.05, ty - 0.02, tz - 0.18], 0.1, 0.1, C.frame);
  addBox(K.s, 0.9, 0.012, 0.52, 0, FT - 0.02, bx, C.boxIn);
  addBox(K.s, 0.012, 0.6, 0.52, -0.45, FT + 0.28, bx, C.body); addBox(K.s, 0.9, 0.6, 0.012, 0, FT + 0.28, bx - 0.26, C.body); addBox(K.s, 0.9, 0.6, 0.012, 0, FT + 0.28, bx + 0.26, C.body); addBox(K.s, 0.92, 0.015, 0.54, 0, FT + 0.585, bx, C.body);
  addBox(K.s, 0.3, 0.22, 0.18, -0.18, FT + 0.11, bx, C.battery); for (const [dx, c] of [[-0.26, C.reservoir], [-0.1, C.battery]]) addCylinder(K.s, 0.018, 0.018, 0.03, 8, dx, FT + 0.235, bx, 0, 0, 0, c);
  addCylinder(K.s, 0.07, 0.07, 0.24, 12, 0.18, FT + 0.12, bx, 0, 0, Math.PI / 2, C.pump);
  addBox(K.s, 0.16, 0.24, 0.16, 0.2, FT + 0.33, bx, C.reservoir);
  addTube(K.s, [[0.25, FT + 0.12, bx - 0.05], [0.3, FT + 0.05, bx - 0.25], [0.25, FT - 0.05, bx - 0.5]], 0.012, C.hose, 10, 5);
  addBox(KD.s, 0.012, 0.58, 0.5, 0, 0.29, -0.25, C.body);
  addBox(KD.m, 0.03, 0.12, 0.04, 0.012, 0.32, -0.45, C.chain);
  for (let i = 0; i < 4; i++) addBox(KD.s, 0.01, 0.015, 0.36, 0.008, 0.12 + i * 0.1, -0.25, C.rib);
  emit(pivot(g, 'boxDoor', 0.455, FT, bx + 0.25), KD);
  addCoupler(K, C, tz, ty, { jackX: 0.22, jackZ: L / 2 + 0.95 });
  addJack(K, C, 0.22, L / 2 + 0.95, ty + 0.06, { foot: 'block', label: p.priceTag && 'FOR HIRE $120/DAY' });
  addBox(K.s, 0.12, 0.12, 0.012, 0.15, ty, L / 2 + 0.95, C.frame);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Dump trailer',
  zones: {
    ...GEAR, body: '#e5b51c', frame: '#222326', rib: '#d6a814', tarp: '#2e5d34', roller: '#55585d', ram: '#c7ccd2', hose: '#121212', battery: '#202022', pump: '#3a63b0',
    reservoir: '#c8201a', fender: '#2a2b2e', boxIn: '#5a5d62',
  },
  colorways: {
    'Midnight': { body: '#151517', rib: '#1d1e21', tarp: '#26272a', pump: '#b0201c', rim: '#2b2c2f' },
    'Route 66': { body: '#6cc6c0', rib: '#5bb3ad', frame: '#2a2b2e', tarp: '#9c3328', fender: '#f2ead2', rim: '#f2ead2' },
    'Fleet': { body: '#f2b705', rib: '#e0a800', tarp: '#ff6a00', fender: '#2c2a28' },
  },
  colours: { body: 'Body', frame: 'Frame', tarp: 'Tarpaulin' },
  settings: {
    sideWallHeight: { type: 'choice', default: 'Low', options: ['Low', 'High'], label: 'Sides', affects: 'geometry', describe: 'Low sides for gravel, high ones for leaves and brush.' },
    tarpCoverState: { type: 'choice', default: 'Rolled up', options: ['Rolled up', 'Over the load'], label: 'Tarpaulin', affects: 'geometry', describe: 'It keeps the load from blowing off on the road.' },
    gateMode: { type: 'choice', default: 'Two doors', options: ['Two doors', 'Spreader'], label: 'Gate', affects: 'geometry', describe: 'Two doors, or one flap that hangs from the top and lets gravel out below.' },
    plateText: numberPlate('DT 8814'),
    priceTag: PRICE_TAG,
  },
  rig: {
    wheels: wheelsOf(0.36),
    bed: { axis: 'x', range: [-45, 0], label: 'Body', describe: 'Its body tips: the rams push and the scissor frame opens.' },
    gates: { axis: 'y', range: [0, 110], nodes: ['gateLeft', 'gateRight'], ratio: { gateLeft: -1 }, describe: 'The doors at its back swing open.' },
    spreader: { axis: 'x', range: [0, 55], describe: 'The flap at its back swings out.' },
    boxDoor: { axis: 'y', range: [-110, 0], describe: 'The door of the pump box opens.' },
  },
  lacks: (p) => (p.gateMode === 'Two doors' ? ['spreader'] : ['gates']),
  build,
});
