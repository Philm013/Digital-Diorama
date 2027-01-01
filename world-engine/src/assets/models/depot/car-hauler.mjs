/*
 * A low trailer for one car: two runners or a whole floor of checker plate that slope down at the back, ramps that
 * slide out from under them, and a winch that pulls up what does not run.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { GEAR, PRICE_TAG, addAxle, addBar, addBox, addCoupler, addCylinder, addExtrusion, addFender, addJack,
  addMarker, addPlate, addTailLight, addTape, addTube, box, emit, helixPts, kit, mtx, numberPlate, pivot,
  shade, shiftKit, wheelsOf, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KR = kit(), KF = kit(), KW = kit(), KDr = kit(), KB = kit();
  const L = 5.49, DT = 0.61, W = 2.08, DY = 0.56, r = 0.34, tw = 0.2, half = W / 2 + 0.17;
  const zF = L / 2, zD = -L / 2 + DT, zR = -L / 2, tailY = 0.42;
  // channel frame with dovetail kink
  for (const s of [-1, 1]) {
    addBox(K.s, 0.08, 0.15, zF - zD, s * (W / 2 - 0.04), DY - 0.075, (zF + zD) / 2, C.frame);
    addBar(K.s, [s * (W / 2 - 0.04), DY - 0.075, zD], [s * (W / 2 - 0.04), tailY - 0.075, zR], 0.08, 0.15, C.frame);
    addTape(K, C, [s * (W / 2 + 0.002), DY - 0.075, zD + 0.1], [s * (W / 2 + 0.002), DY - 0.075, zF - 0.1]);
    addMarker(K, C, s * (W / 2 + 0.005), DY - 0.075, zF - 0.06, C.amber, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.005), tailY - 0.075, zR + 0.08, C.lamp, s * Math.PI / 2);
    // recessed D-rings along the rail
    for (const z of [zF - 0.4, 0.9, -0.9, zD + 0.25]) { const t = new THREE.TorusGeometry(0.04, 0.009, 5, 10, Math.PI); t.rotateZ(Math.PI); t.rotateY(Math.PI / 2); t.translate(s * (W / 2 - 0.1), DY - 0.004, z); K.m.push({ g: t, c: C.dring }); addBox(K.s, 0.12, 0.012, 0.1, s * (W / 2 - 0.1), DY + 0.001, z, shade(C.frame, -0.3)); }
    // stake pockets
    for (let z = zD + 0.4; z < zF; z += 0.8) addBox(K.s, 0.05, 0.08, 0.05, s * (W / 2 + 0.02), DY - 0.05, z, C.frame);
  }
  for (let z = zR + 0.15; z < zF; z += 0.5) { const y = z < zD ? tailY + (DY - tailY) * ((z - zR) / DT) : DY; addBox(K.s, W - 0.04, 0.08, 0.06, 0, y - 0.08, z, C.frame); }
  addBox(K.s, W, 0.12, 0.08, 0, DY - 0.06, zF - 0.04, C.frame);
  addBox(K.s, W, 0.12, 0.1, 0, tailY - 0.06, zR - 0.02, C.frame);
  // deck
  const runner = (x0, x1) => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    addBox(K.m, w, 0.008, zF - zD, cx, DY + 0.004, (zF + zD) / 2, C.plate);
    addBar(K.m, [cx, DY + 0.004, zD], [cx, tailY + 0.004, zR], w, 0.008, C.plate, 0);
    const n = Math.floor(w / 0.12);
    for (let i = 0; i < n; i++) for (let z = zD + 0.1; z < zF - 0.05; z += 0.16) addBox(K.m, 0.035, 0.006, 0.012, x0 + 0.06 + i * 0.12 + ((Math.round(z * 6.25) % 2) * 0.06), DY + 0.01, z, shade(C.plate, 0.18), 0, Math.PI / 4, 0);
  };
  if (p.deckType === 'Two runners') { runner(-W / 2, -W / 2 + 0.55); runner(W / 2 - 0.55, W / 2); }
  else runner(-W / 2, W / 2);
  addTape(K, C, [-W / 2 + 0.1, tailY - 0.06, zR - 0.072], [W / 2 - 0.1, tailY - 0.06, zR - 0.072]);
  for (const s of [-1, 1]) addTailLight(K, C, s * (W / 2 - 0.15), tailY - 0.06, zR - 0.075);
  addPlate(K, C, 0.5, tailY - 0.06, zR - 0.08, p.plateText);
  // tandem axles + drive-over fenders
  const axles = [-0.4, 0.4].map(o => o - 0.3);
  for (const az of axles) addAxle(g, K, C, half, r, az, r, tw, DY - 0.15, { springLen: 0.6, lugs: 16, nuts: 5, spokes: true, brand: 'ROADSTAR' });
  const fz = (axles[0] + axles[1]) / 2, low = p.fenders === 'Low, to drive over';
  for (const s of [-1, 1]) {
    if (low) {
      const fs = new THREE.Shape(); fs.moveTo(-0.95, 0); fs.lineTo(-0.7, 0.24); fs.lineTo(0.7, 0.24); fs.lineTo(0.95, 0); fs.lineTo(0.9, 0); fs.lineTo(0.67, 0.21); fs.lineTo(-0.67, 0.21); fs.lineTo(-0.9, 0); fs.closePath();
      addExtrusion(KF.m, fs, 0.28, C.fender, mtx(s * half, DY - 0.02, fz, 0, Math.PI / 2, 0));
      for (let i = 0; i < 10; i++) addBox(KF.m, 0.04, 0.006, 0.04, s * half + ((i % 2) - 0.5) * 0.12, DY + 0.225, fz - 0.6 + i * 0.13, shade(C.fender, 0.2), 0, Math.PI / 4, 0);
      for (const dz of [-0.5, 0.5]) { addBox(KF.s, 0.05, 0.06, 0.05, s * (W / 2 + 0.04), DY - 0.02, fz + dz, C.frame); addCylinder(KF.m, 0.012, 0.012, 0.1, 6, s * (W / 2 + 0.04), DY + 0.02, fz + dz, 0, 0, 0, C.hookRed); }
    } else for (const az of axles) addFender(KF.m, s * half, r, az, r, 0.28, C.fender, { diamond: true, skirt: 0.04 });
    addMarker(KF, C, s * (half + 0.15), DY + 0.1, fz + 0.5, C.amber, s * Math.PI / 2);
  }
  emit(g, KF);
  // slide-in ramps under the dovetail
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    for (const e of [-1, 1]) addBox(KR.s, 0.035, 0.07, 1.8, x + e * 0.15, tailY - 0.2, zR + 0.85, C.ramp);
    for (let z = zR + 0.05; z < zR + 1.75; z += 0.12) addBox(KR.s, 0.3, 0.02, 0.025, x, tailY - 0.17, z, shade(C.ramp, 0.15));
    addBox(KR.m, 0.32, 0.03, 0.06, x, tailY - 0.16, zR - 0.03, C.chain);
    for (const e of [-1, 1]) addBox(K.s, 0.04, 0.03, 1.6, x + e * 0.18, tailY - 0.25, zR + 0.9, C.frame);
  }
  const out = p.rampsOut, pY = tailY - 0.2, pZ = zR + 1.75;   // pivot = the ramps' leading end, stowed under the deck
  shiftKit(KR, 0, pY, pZ);
  const rp = pivot(g, 'ramps', 0, pY, pZ - out * 1.7);
  if (out >= 0.85) rp.rotation.x = -Math.asin(Math.min(0.5, (pY - 0.04) / 1.8));   // fully out: lips hook the dovetail, far ends rest on the ground
  emit(rp, KR);
  // tongue, winch pedestal, battery box, coupler, jack
  const tz = zF + 1.5, ty = 0.47;
  for (const s of [-1, 1]) addBar(K.s, [s * (W / 2 - 0.05), DY - 0.08, zF - 0.1], [s * 0.04, ty - 0.02, tz - 0.18], 0.1, 0.075, C.frame);
  addBox(K.s, 0.06, 0.06, 1.0, 0, ty, zF + 0.6, C.frame);
    if (p.winchFitted) {
    addBox(KW.s, 0.62, 0.012, 0.32, 0, DY + 0.006, zF - 0.25, C.frame);
    addBox(KW.s, 0.34, 0.2, 0.2, -0.32, DY + 0.11, zF - 0.25, C.winch);
    addCylinder(KW.s, 0.08, 0.08, 0.26, 12, 0.3, DY + 0.1, zF - 0.25, 0, 0, Math.PI / 2, C.winch);
    for (const s of [-1, 1]) addBox(KW.s, 0.02, 0.2, 0.2, s * 0.13 - 0.02, DY + 0.1, zF - 0.25, C.winch);
    const drum = kit();
    addCylinder(drum.s, 0.045, 0.045, 0.24, 14, 0, 0, 0, 0, 0, Math.PI / 2, C.winch);
    for (let i = 0; i < 4; i++) addTube(drum.m, helixPts(-0.11, 0, 0, 0.05 + i * 0.008, 0.016, 13, 'x', 12), 0.004, C.cableSteel, 140, 3);
    emit(pivot(g, 'winchDrum', -0.02, DY + 0.1, zF - 0.25), drum);
    addTube(KW.m, [[-0.02, DY + 0.1, zF - 0.3], [-0.02, DY + 0.08, zF - 0.5], [-0.02, DY + 0.12, zF - 0.6], [-0.02, DY + 0.11, zF - 0.7]], 0.004, C.cableSteel, 10, 3);
    addTube(KW.s, [[-0.02, DY + 0.11, zF - 0.7], [-0.02, DY + 0.05, zF - 0.74], [-0.02, DY + 0.02, zF - 0.7], [-0.02, DY + 0.05, zF - 0.66]], 0.012, C.hookRed, 10, 5);
    addBox(KW.s, 0.08, 0.06, 0.06, -0.02, DY + 0.11, zF - 0.4, C.chain);
  }
  emit(g, KW);
  addBox(K.s, 0.5, 0.3, 0.32, 0, ty + 0.18, zF + 0.55, C.battery);
  addBox(K.s, 0.18, 0.16, 0.2, -0.08, ty + 0.2, zF + 0.55, C.winch);
  addCylinder(K.s, 0.015, 0.015, 0.03, 8, -0.14, ty + 0.3, zF + 0.55, 0, 0, 0, C.hookRed);
  addBox(KB.s, 0.52, 0.03, 0.34, 0, 0, -0.17, shade(C.battery, 0.1));
  addBox(KB.m, 0.08, 0.04, 0.02, 0, -0.02, -0.34, C.chain);
  emit(pivot(g, 'batteryLid', 0, ty + 0.345, zF + 0.72), KB);
  addCoupler(K, C, tz, ty, { jackX: 0.2, jackZ: zF + 1.0 });
  addJack(K, C, 0.2, zF + 1.0, ty + 0.05, { foot: 'pad', label: p.priceTag && 'FOR SALE $6,900' });
  addBox(K.s, 0.12, 0.12, 0.012, 0.12, ty, zF + 1.0, C.frame);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Car hauler',
  zones: {
    ...GEAR, frame: '#25272b', fender: '#c4c8cd', winch: '#151517', cableSteel: '#8d9298', hookRed: '#c8201a', battery: '#1c1c1e', dring: '#9aa0a6', ramp: '#2f3236',
  },
  colorways: {
    'Midnight': { frame: '#121214', plate: '#4c5056', fender: '#55595f', ramp: '#1b1c1f', hookRed: '#e0261c', rim: '#262729' },
    'Route 66': { frame: '#5fbdb7', plate: '#dfe3e6', fender: '#f2ead2', ramp: '#9c3328', rim: '#f2ead2' },
    'Fleet': { frame: '#f2b705', plate: '#b5b9be', fender: '#f4f4f0', ramp: '#2c2a28', hookRed: '#ff6a00' },
  },
  colours: { frame: 'Frame', fender: 'Mudguards', ramp: 'Ramps' },
  settings: {
    deckType: { type: 'choice', default: 'Two runners', options: ['Two runners', 'Whole'], label: 'Floor', affects: 'geometry', describe: 'A strip for the wheels on each side, or a floor all over.' },
    winchFitted: { type: 'toggle', default: true, label: 'Winch', affects: 'geometry', describe: 'A winch at the front of the deck.' },
    fenders: { type: 'choice', default: 'Low, to drive over', options: ['High', 'Low, to drive over'], label: 'Mudguards', affects: 'geometry', describe: 'High ones over each tyre, or low ones that a car door opens over.' },
    rampsOut: { type: 'range', default: 0, min: 0, max: 1, step: 0.05, label: 'Ramps out', affects: 'geometry', describe: 'How far the ramps are pulled out from under the deck: at 1 they lie on the ground.' },
    plateText: numberPlate('CH 5518'),
    priceTag: PRICE_TAG,
  },
  rig: {
    wheels: wheelsOf(0.34),
    winchDrum: { axis: 'x', range: [0, 360], describe: 'The drum of its winch turns.' },
    batteryLid: { axis: 'x', range: [-105, 0], describe: 'The lid of the battery box opens.' },
  },
  lacks: (p) => (p.winchFitted ? [] : ['winchDrum']),
  build,
});
