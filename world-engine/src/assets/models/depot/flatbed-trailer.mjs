/*
 * The small trailer of gardeners and builders: a deck between low rails or mesh sides, on one axle or two, and a ramp
 * of expanded metal at its back that goes down to the ground or folds flat into the bed.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { GEAR, PRICE_TAG, addAxle, addBar, addBox, addCoupler, addCylinder, addExtrusion, addFender, addJack,
  addMarker, addPlate, addTailLight, addTape, addTube, box, diamondMesh, emit, helixPts, kit, mtx, numberPlate,
  pivot, rng, shade, shiftKit, wheelsOf, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KR = kit(), KJ = kit();
  const tandem = p.deckSize === '5 m, two axles';
  const L = tandem ? 4.88 : 3.05, W = 1.98, DH = 0.5, r = 0.35, tw = 0.2, half = W / 2 + 0.16, frameY = DH - 0.1;
  const rnd = rng(L * 1000);
  // frame: angle-iron side rails + channel crossmembers
  const ang = new THREE.Shape(); ang.moveTo(0, 0); ang.lineTo(0.075, 0); ang.lineTo(0.075, 0.006); ang.lineTo(0.006, 0.006); ang.lineTo(0.006, 0.075); ang.lineTo(0, 0.075); ang.closePath();
  for (const s of [-1, 1]) addExtrusion(K.s, ang, L, C.frame, new THREE.Matrix4().multiplyMatrices(mtx(s * W / 2, DH - 0.115, 0), new THREE.Matrix4().makeScale(-s, 1, 1)));
  addBox(K.s, W, 0.1, 0.075, 0, DH - 0.09, L / 2 - 0.04, C.frame);
  addBox(K.s, W, 0.1, 0.075, 0, DH - 0.09, -L / 2 + 0.04, C.frame);
  const nCross = Math.round(L / 0.6);
  for (let i = 1; i < nCross; i++) addBox(K.s, W - 0.02, 0.07, 0.05, 0, DH - 0.075, -L / 2 + (i / nCross) * L, C.frame);
  // deck
  if (p.deckMaterial === 'Planks') {
    const n = Math.floor((W - 0.04) / 0.142);
    for (let i = 0; i < n; i++) addBox(K.s, 0.134, 0.035, L - 0.02, -W / 2 + 0.02 + 0.071 + i * 0.142 + ((W - 0.04) - n * 0.142) / 2, DH - 0.0175, 0, shade(C.deck, (rnd() - 0.5) * 0.18));
  } else {
    addBox(K.m, W - 0.02, 0.006, L - 0.02, 0, DH - 0.003, 0, C.fender);
    for (let x = -W / 2 + 0.12; x < W / 2 - 0.05; x += 0.2) for (let z = -L / 2 + 0.12; z < L / 2 - 0.05; z += 0.2) addBox(K.m, 0.04, 0.006, 0.012, x + ((Math.round(z * 5) % 2) * 0.1), DH + 0.003, z, shade(C.fender, 0.15), 0, Math.PI / 4, 0);
  }
  // recessed D-rings
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const t = new THREE.TorusGeometry(0.04, 0.008, 5, 10, Math.PI); t.rotateY(Math.PI / 2); t.translate(sx * (W / 2 - 0.12), DH + 0.004, sz * (L / 2 - 0.25)); K.m.push({ g: t, c: C.ring });
    addBox(K.s, 0.12, 0.012, 0.05, sx * (W / 2 - 0.12), DH + 0.002, sz * (L / 2 - 0.25), C.frame);
  }
  // side rails
  const railH = p.sideRailType === 'Mesh' ? 0.6 : 0.3, ups = Math.round(L / 0.6);
  for (const s of [-1, 1]) {
    addCylinder(K.s, 0.022, 0.022, L, 10, s * (W / 2 - 0.02), DH + railH, 0, Math.PI / 2, 0, 0, C.rail);
    for (let i = 0; i <= ups; i++) {
      const z = -L / 2 + (i / ups) * L;
      addBox(K.s, 0.03, railH, 0.03, s * (W / 2 - 0.02), DH + railH / 2, z, C.rail);
      addBox(K.s, 0.055, 0.1, 0.055, s * (W / 2 + 0.02), DH - 0.06, z, C.frame);
      addBox(K.s, 0.03, 0.02, 0.03, s * (W / 2 + 0.02), DH - 0.005, z, shade(C.frame, -0.3));
    }
    if (p.sideRailType === 'Mesh') {
      addCylinder(K.s, 0.018, 0.018, L, 8, s * (W / 2 - 0.02), DH + 0.05, 0, Math.PI / 2, 0, 0, C.rail);
      diamondMesh(K.m, -L / 2, L / 2, DH + 0.05, DH + railH, 0.09, 0.004, C.mesh, mtx(s * (W / 2 - 0.02), 0, 0, 0, Math.PI / 2, 0));
    }
  }
  addCylinder(K.s, 0.022, 0.022, W - 0.04, 10, 0, DH + railH, L / 2 - 0.02, 0, 0, Math.PI / 2, C.rail);
  for (let i = 1; i < 4; i++) addBox(K.s, 0.03, railH, 0.03, -W / 2 + (i / 4) * W, DH + railH / 2, L / 2 - 0.02, C.rail);
  if (p.sideRailType === 'Mesh') diamondMesh(K.m, -W / 2, W / 2, DH + 0.05, DH + railH, 0.09, 0.004, C.mesh, mtx(0, 0, L / 2 - 0.02));
  // boards on posts in the stake pockets
  if (p.stakePanels) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) addBox(K.s, 0.035, 0.14, L - 0.1, s * (W / 2 + 0.06), DH + 0.12 + i * 0.17, 0, shade(C.deck, -0.05 * i));
  if (p.stakePanels) for (const s of [-1, 1]) for (let i = 0; i <= ups; i += 2) addBox(K.s, 0.04, 0.55, 0.05, s * (W / 2 + 0.02), DH + 0.2, -L / 2 + (i / ups) * L, shade(C.deck, -0.2));
  // running gear
  const axles = tandem ? [-0.42, 0.42].map(o => o - L * 0.05) : [-L * 0.06];
  for (const az of axles) addAxle(g, K, C, half, r, az, r, tw, frameY, { drop: 0.06, springLen: 0.6, lugs: 16 });
  const fz = axles.reduce((a, b) => a + b, 0) / axles.length, flen = tandem ? 1.9 : 1.0;
  for (const s of [-1, 1]) {
    if (tandem) { for (const az of axles) addFender(K.m, s * half, r, az, r, 0.3, C.fender, { diamond: true, skirt: 0.02 }); addBox(K.m, 0.3, 0.006, 0.12, s * half, r + 0.42, fz, C.fender); }
    else addFender(K.m, s * half, r, fz, r, 0.3, C.fender, { diamond: true, skirt: 0.12 });
    addBox(K.s, 0.18, 0.04, 0.04, s * (W / 2 + 0.06), DH - 0.12, fz - flen * 0.3, C.frame);
    addBox(K.s, 0.18, 0.04, 0.04, s * (W / 2 + 0.06), DH - 0.12, fz + flen * 0.3, C.frame);
    addTape(K, C, [s * (W / 2 + 0.004), DH - 0.08, -L / 2 + 0.05], [s * (W / 2 + 0.004), DH - 0.08, L / 2 - 0.05]);
    addMarker(K, C, s * (W / 2 + 0.01), DH - 0.08, L / 2 - 0.05, C.amber, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.01), DH - 0.08, -L / 2 + 0.05, C.lamp, s * Math.PI / 2);
    addTailLight(K, C, s * (W / 2 - 0.15), DH - 0.16, -L / 2 - 0.02);
  }
  addTape(K, C, [-W / 2 + 0.3, DH - 0.09, -L / 2 - 0.005], [W / 2 - 0.3, DH - 0.09, -L / 2 - 0.005]);
  addPlate(K, C, half, r + 0.3, fz - r - 0.14, p.plateText);
  addBox(K.s, 0.32, 0.18, 0.01, half, r + 0.3, fz - r - 0.13, C.frame);
  // tongue A-frame, lock box, coupler, jack
  const tz = L / 2 + 1.3, ty = 0.45;
  for (const s of [-1, 1]) addBar(K.s, [s * (W / 2 - 0.1), DH - 0.09, L / 2 - 0.4], [s * 0.04, ty - 0.02, tz - 0.18], 0.075, 0.075, C.frame);
  addBar(K.s, [0, DH - 0.09, L / 2 - 0.2], [0, ty - 0.02, tz - 0.2], 0.075, 0.075, C.frame);
  addBox(K.s, 0.55, 0.3, 0.32, 0, DH + 0.06, L / 2 + 0.38, C.lockbox);
  addBox(K.s, 0.56, 0.03, 0.33, 0, DH + 0.22, L / 2 + 0.38, shade(C.lockbox, 0.12));
  addBox(K.m, 0.04, 0.06, 0.02, 0, DH + 0.15, L / 2 + 0.55, C.chain);
  addCoupler(K, C, tz, ty, { jackX: 0.2, jackZ: L / 2 + 0.75 });
  addJack(KJ, C, 0.2, L / 2 + 0.75, ty + 0.05, { foot: 'caster', label: p.priceTag && 'FOR SALE $2,450' });
  addBox(K.s, 0.12, 0.12, 0.012, 0.13, ty, L / 2 + 0.75, C.frame);
  // strap coil
  if (p.strapCoil) {
    for (let i = 0; i < 6; i++) { const t = new THREE.TorusGeometry(0.1 - i * 0.008, 0.012, 3, 18); t.scale(1, 1, 0.9); t.rotateX(Math.PI / 2); t.translate(W / 2 - 0.25, DH + 0.012 + i * 0.002, L / 2 - 0.3); K.s.push({ g: t, c: C.strap }); }
    addBox(K.m, 0.12, 0.05, 0.07, W / 2 - 0.25, DH + 0.03, L / 2 - 0.48, C.chain);
    addBox(K.s, 0.4, 0.004, 0.05, W / 2 - 0.45, DH + 0.003, L / 2 - 0.55, C.strap, 0, 0.4, 0);
  }
  // rear ramp gate (expanded metal), hinged at rear deck edge
  const RH = 1.25;
  for (const s of [-1, 1]) addBox(KR.s, 0.05, RH, 0.05, s * (W / 2 - 0.05), DH + RH / 2, -L / 2 - 0.03, C.frame);
  for (const y of [DH + 0.03, DH + RH * 0.5, DH + RH - 0.03]) addBox(KR.s, W - 0.1, 0.05, 0.05, 0, y, -L / 2 - 0.03, C.frame);
  diamondMesh(KR.m, -W / 2 + 0.08, W / 2 - 0.08, DH + 0.05, DH + RH - 0.05, 0.1, 0.006, C.mesh, mtx(0, 0, -L / 2 - 0.03), 3);
  for (const s of [-1, 1]) { addTube(KR.m, helixPts(s * (W / 2 - 0.25), DH, -L / 2 - 0.03, 0.03, 0.025, 6, 'x', 8), 0.006, C.chain, 50, 4); addCylinder(KR.s, 0.02, 0.02, 0.18, 8, s * (W / 2 - 0.25), DH, -L / 2 - 0.03, 0, 0, Math.PI / 2, C.frame); }
  shiftKit(KR, 0, DH, -L / 2 - 0.03);
  emit(pivot(g, 'ramp', 0, DH, -L / 2 - 0.03), KR);
  // jack pivot
  shiftKit(KJ, 0.2, ty + 0.05, L / 2 + 0.75);
  emit(pivot(g, 'jack', 0.2, ty + 0.05, L / 2 + 0.75), KJ);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Flatbed trailer',
  zones: {
    ...GEAR, frame: '#1f2023', deck: '#b98f55', rail: '#26272a', mesh: '#3a3c40', fender: '#b8bcc2', lockbox: '#202124', strap: '#f2c10f', ring: '#8d9196',
  },
  colorways: {
    'Midnight': { frame: '#141416', deck: '#4b4d52', rail: '#18191b', fender: '#55595f', strap: '#c0261e', ring: '#b8202a', rim: '#2a2b2e' },
    'Route 66': { frame: '#5fbdb7', deck: '#c88a3c', rail: '#f1e9d2', fender: '#dfe3e6', rim: '#f2ead2', strap: '#9c3328' },
    'Fleet': { frame: '#f2b705', deck: '#8a6d45', rail: '#2c2a28', fender: '#c4c7ca', strap: '#ff6a00', rim: '#f4f4f0' },
  },
  colours: { frame: 'Frame', deck: 'Planks' },
  settings: {
    deckSize: { type: 'choice', default: '3 m, one axle', options: ['3 m, one axle', '5 m, two axles'], label: 'Deck', affects: 'geometry', describe: 'How long its deck is, and what carries it.' },
    sideRailType: { type: 'choice', default: 'Low rail', options: ['Low rail', 'Mesh'], label: 'Sides', affects: 'geometry', describe: 'A rail of tube, or sides of expanded metal that keep loose things in.' },
    deckMaterial: { type: 'choice', default: 'Planks', options: ['Planks', 'Checker plate'], label: 'Floor', affects: 'geometry', describe: 'Planks of pine, or steel plate with a grip.' },
    stakePanels: { type: 'toggle', default: false, label: 'Boards', affects: 'geometry', describe: 'Boards on posts in the stake pockets, for a higher load.' },
    strapCoil: { type: 'toggle', default: true, label: 'Strap', affects: 'geometry', describe: 'A lashing strap lies rolled up in a corner of the bed.' },
    plateText: numberPlate('UT 1042'),
    priceTag: PRICE_TAG,
  },
  rig: {
    wheels: wheelsOf(0.35),
    ramp: { axis: 'x', range: [-113.5, 89], describe: 'Its ramp goes down to the ground (less) or lies flat in the bed (more).' },
    jack: { axis: 'z', range: [0, 90], describe: 'The jack of its tongue swings up for the road.' },
  },
  build,
});
