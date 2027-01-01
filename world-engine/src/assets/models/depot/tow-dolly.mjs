/*
 * The smallest way to take a car along: its front wheels stand in two troughs on a pan that turns, its rear wheels
 * roll behind on the road.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { GEAR, PRICE_TAG, addAxle, addBar, addBox, addCoupler, addCylinder, addExtrusion, addFender, addJack,
  addMarker, addPlate, addTailLight, addTape, addTube, emit, kit, mtx, numberPlate, pivot, roundRect, shade,
  shiftKit, wheelsOf, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KP = kit(), KS = kit();
  const r = 0.26, tw = 0.17, half = 0.93, PY = 0.36, tz = 2.25, ty = 0.47;
  // axle, springs, tyres, fenders
  addAxle(g, K, C, half, r, 0, r, tw, PY - 0.1, { springLen: 0.5, lugs: 14, nuts: 4, brand: 'DOLLY' });
  for (const s of [-1, 1]) {
    addFender(K.m, s * half, r, 0, r, 0.24, C.fender, { diamond: true, skirt: 0.08 });
    addTailLight(K, C, s * (half + 0.02), r + 0.05, -0.40);   // on the fender's rear skirt
    addMarker(K, C, s * (half + 0.13), r + 0.3, 0.1, C.amber, s * Math.PI / 2);
    addTape(K, C, [s * (half + 0.122), r + 0.1, -0.25], [s * (half + 0.122), r + 0.1, 0.25], 0.12, 0.035);
    if (p.hasBrakes) addCylinder(K.s, r * 0.55, r * 0.55, 0.06, 14, s * (half - tw / 2 - 0.04), r, 0, 0, 0, Math.PI / 2, C.drum);
  }
  addPlate(K, C, half, r + 0.25, -0.34, p.plateText);
  // triangular frame converging to the coupler + turntable
  for (const s of [-1, 1]) addBar(K.s, [s * 0.72, PY - 0.12, 0.1], [s * 0.05, ty - 0.02, tz - 0.2], 0.08, 0.08, C.frame);
  addBox(K.s, 1.5, 0.08, 0.1, 0, PY - 0.12, 0.1, C.frame);
  addBar(K.s, [0, PY - 0.12, 0.1], [0, ty - 0.02, tz - 0.3], 0.08, 0.08, C.frame);
  addCylinder(K.s, 0.3, 0.3, 0.04, 20, 0, PY - 0.06, 0.35, 0, 0, 0, C.frame);
  addCylinder(K.m, 0.06, 0.06, 0.08, 10, 0, PY - 0.04, 0.35, 0, 0, 0, C.ratchet);
  // swivel car pan with wheel troughs, ramps, ratchets and tyre basket straps
  const tr = new THREE.Shape(); tr.moveTo(-0.45, 0.16); tr.quadraticCurveTo(-0.3, -0.02, 0, -0.03); tr.quadraticCurveTo(0.3, -0.02, 0.45, 0.16); tr.lineTo(0.45, 0.19); tr.quadraticCurveTo(0.3, 0.01, 0, 0.0); tr.quadraticCurveTo(-0.3, 0.01, -0.45, 0.19); tr.closePath();
  addBox(KP.s, 1.9, 0.06, 0.22, 0, 0.0, 0.35, C.pan);
  for (const s of [-1, 1]) addBox(KP.s, 0.1, 0.08, 1.1, s * 0.4, 0.0, 0, C.pan);
  for (const s of [-1, 1]) {
    const x = s * 0.68;
    addExtrusion(KP.s, tr, 0.38, C.trough, mtx(x, 0.02, 0, 0, Math.PI / 2, 0), 0, 10);
    for (const e of [-1, 1]) addBox(KP.s, 0.03, 0.18, 0.9, x + e * 0.2, 0.08, 0, C.pan);
    for (let i = 0; i < 7; i++) addBox(KP.s, 0.36, 0.008, 0.02, x, 0.02 + Math.pow((i - 3) / 3, 2) * 0.15, (i - 3) * 0.13, shade(C.trough, 0.2));
    // ramps hinged at the rear lip
    const rk = kit(), RL = 0.75;
    for (const e of [-1, 1]) addBox(rk.s, 0.03, 0.04, RL, e * 0.17, 0, -RL / 2, C.pan);
    for (let i = 0; i < 6; i++) addBox(rk.s, 0.34, 0.02, 0.03, 0, 0.01, -0.08 - i * 0.12, shade(C.trough, 0.1));
    for (const l of Object.keys(rk)) for (const q of rk[l]) q.g.applyMatrix4(mtx(0, 0, 0, p.rampsDeployed ? -Math.asin(Math.min(0.95, (PY + 0.19) / RL)) : Math.PI / 2 - 0.1, 0, 0));
    for (const l of Object.keys(rk)) for (const q of rk[l]) { q.g.translate(x, 0.19, -0.45); KP[l].push(q); }
    // ratchet winch at front of trough + basket straps over the (absent) car tyre envelope
    addCylinder(KP.m, 0.035, 0.035, 0.22, 10, x, 0.12, 0.47, 0, 0, Math.PI / 2, C.ratchet);
    addBox(KP.s, 0.05, 0.03, 0.2, x + s * 0.13, 0.16, 0.5, C.frame, 0.5, 0, 0);
    const R = 0.33, cy = 0.33;
    for (const dx of [-0.1, 0.1]) addTube(KS.s, [[x + dx, 0.12, 0.45], [x + dx, cy + R * 0.7, 0.25], [x + dx, cy + R, 0], [x + dx, cy + R * 0.7, -0.25], [x + dx, 0.15, -0.4]], 0.012, C.strapY, 24, 4);
    addTube(KS.s, [[x - 0.17, cy + R * 0.72, 0.18], [x, cy + R * 0.98, 0.05], [x + 0.17, cy + R * 0.72, 0.18]], 0.012, C.strapY, 10, 4);
    addTube(KS.s, [[x - 0.17, cy + R * 0.72, -0.18], [x, cy + R * 0.98, -0.05], [x + 0.17, cy + R * 0.72, -0.18]], 0.012, C.strapY, 10, 4);
    addBox(KS.m, 0.06, 0.03, 0.08, x - 0.1, cy + R * 0.85, 0.2, C.ratchet, -0.6, 0, 0);
  }
  addTape(KP, C, [-0.95, 0.0, 0.461], [0.95, 0.0, 0.461], 0.2, 0.04);
  const pan = pivot(g, 'pan', 0, PY, 0.35);
  shiftKit(KP, 0, 0, 0.35); shiftKit(KS, 0, 0, 0.35);
  emit(emit(pan, KS), KP);
  // surge brake actuator or straight coupler
  if (p.hasBrakes) {
    addExtrusion(K.s, roundRect(0.16, 0.14, 0.03), 0.45, C.actuator, mtx(0, ty + 0.03, tz - 0.3), 0.01);
    addCylinder(K.s, 0.035, 0.035, 0.12, 10, 0, ty + 0.13, tz - 0.35, 0, 0, 0, C.drum);
    addTube(K.s, [[0, ty, tz - 0.5], [0.1, ty - 0.08, tz - 0.9], [0.5, PY - 0.14, 0.2], [half - 0.15, r, 0.02]], 0.006, C.brakeLine, 30, 4);
    addTube(K.s, [[0, ty, tz - 0.5], [-0.1, ty - 0.08, tz - 0.9], [-0.5, PY - 0.14, 0.2], [-half + 0.15, r, 0.02]], 0.006, C.brakeLine, 30, 4);
  }
  addCoupler(K, C, tz, ty, { jackX: 0.16, jackZ: tz - 0.95 });
  addJack(K, C, 0.16, tz - 0.95, ty + 0.03, { foot: 'caster', label: p.priceTag && 'FOR HIRE $49/DAY' });
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Tow dolly',
  zones: {
    ...GEAR, frame: '#1f2023', pan: '#2b2d31', trough: '#3a3d42', strapY: '#f3e600', ratchet: '#8d9298', fender: '#c0c5ca', actuator: '#2a2b2e', drum: '#4a4d52',
    brakeLine: '#111111',
  },
  colorways: {
    'Midnight': { frame: '#141416', pan: '#1b1c1f', trough: '#26272a', fender: '#4b5057', strapY: '#e0261c', rim: '#2a2b2e' },
    'Route 66': { frame: '#5fbdb7', pan: '#f2ead2', trough: '#e2dac2', fender: '#dfe4e8', strapY: '#9c3328', rim: '#f2ead2' },
    'Fleet': { frame: '#f2b705', pan: '#2c2a28', strapY: '#ff6a00' },
  },
  colours: { strapY: 'Straps', frame: 'Frame', pan: 'Pan' },
  settings: {
    hasBrakes: { type: 'toggle', default: true, label: 'Brakes', affects: 'geometry', describe: 'It brakes by itself as it runs up on what tows it.' },
    rampsDeployed: { type: 'toggle', default: true, label: 'Ramps down', affects: 'geometry', describe: 'The ramps lie on the ground, or stand folded up.' },
    plateText: numberPlate('TD 1010'),
    priceTag: PRICE_TAG,
  },
  rig: {
    wheels: wheelsOf(0.26),
    pan: { axis: 'y', range: [-20, 20], describe: 'Its pan turns as the car behind it goes round a bend.' },
  },
  build,
});
