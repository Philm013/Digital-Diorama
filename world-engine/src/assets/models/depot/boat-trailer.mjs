/*
 * A trailer that rolls into the water until the boat floats off it. Carpeted beams or rubber rollers bear the hull, tall
 * poles show from the wheel where the trailer lies under water, and its lamps ride on them, clear of the wet.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { GEAR, PRICE_TAG, addAxle, addBar, addBox, addChain, addCoupler, addCylinder, addExtrusion, addFender,
  addJack, addLathe, addMarker, addPlate, addTape, addTube, addWire, emit, kit, mtx, numberPlate, pivot, shade,
  wheelsOf, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KP = kit(), KH = kit(), KW = kit();
  const tandem = p.axleType === 'Large, two axles', Lf = tandem ? 7.4 : 5.6, FY = 0.48, r = tandem ? 0.35 : 0.33, tw = 0.2, half = tandem ? 1.0 : 0.95;
  const alu = p.frameMaterial === 'Aluminium', FL = K.m, FC = alu ? C.alu : C.galv;
  const zR = -Lf / 2, zNeck = Lf / 2 - 1.8, tz = Lf / 2 + 0.2, ty = 0.47;
  const ib = new THREE.Shape(); ib.moveTo(-0.04, 0); ib.lineTo(0.04, 0); ib.lineTo(0.04, 0.012); ib.lineTo(0.006, 0.012); ib.lineTo(0.006, 0.138); ib.lineTo(0.04, 0.138); ib.lineTo(0.04, 0.15); ib.lineTo(-0.04, 0.15); ib.lineTo(-0.04, 0.138); ib.lineTo(-0.006, 0.138); ib.lineTo(-0.006, 0.012); ib.lineTo(-0.04, 0.012); ib.closePath();
  const ch = new THREE.Shape(); ch.moveTo(0, 0); ch.lineTo(0.06, 0); ch.lineTo(0.06, 0.008); ch.lineTo(0.008, 0.008); ch.lineTo(0.008, 0.142); ch.lineTo(0.06, 0.142); ch.lineTo(0.06, 0.15); ch.lineTo(0, 0.15); ch.closePath();
  const beam = (a, b, s = 1) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B); const geo = new THREE.ExtrudeGeometry(alu ? ib : ch, { depth: len, bevelEnabled: false }); if (!alu && s < 0) geo.scale(-1, 1, 1); geo.translate(0, -0.075, 0); const dir = B.clone().sub(A).normalize(); geo.applyMatrix4(new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir), new THREE.Vector3(1, 1, 1))); FL.push({ g: geo, c: FC }); };
  // ladder frame converging into the tongue
  for (const s of [-1, 1]) { beam([s * 0.55, FY, zR], [s * 0.55, FY, zNeck - 0.8], s); beam([s * 0.55, FY, zNeck - 0.8], [s * 0.06, FY, zNeck + 0.6], s); }
  beam([0, FY, zNeck + 0.4], [0, FY, tz - 0.25]);
  for (let z = zR + 0.15; z < zNeck - 0.6; z += 1.0) addBox(FL, 1.2, 0.08, 0.08, 0, FY - 0.03, z, FC);
  // axles + galvanized fenders with step pads
  const axles = tandem ? [-0.45, 0.45].map(o => o - Lf * 0.1) : [-Lf * 0.12];
  for (const az of axles) addAxle(g, K, C, half, r, az, r, tw, FY - 0.07, { springLen: 0.6, lugs: 14, nuts: 5, rimHex: C.galv, brand: 'MARINER' });
  for (const s of [-1, 1]) {
    const fz = axles.reduce((a, b) => a + b, 0) / axles.length;
    for (const az of axles) addFender(K.m, s * half, r, az, r, 0.28, C.fender, { skirt: 0.03 });
    addBox(K.s, 0.25, 0.012, 0.3, s * half, 2 * r + 0.085, fz, C.step);
    for (let i = 0; i < 5; i++) addBox(K.s, 0.22, 0.006, 0.015, s * half, 2 * r + 0.094, fz - 0.12 + i * 0.06, shade(C.step, 0.3));
    addWire(K.m, [s * 0.55, FY, fz - 0.3], [s * (half - 0.05), 2 * r + 0.05, fz - 0.3], C.galv, 0.015, 5);
    addWire(K.m, [s * 0.55, FY, fz + 0.3], [s * (half - 0.05), 2 * r + 0.05, fz + 0.3], C.galv, 0.015, 5);
    addTape(K, C, [s * (half + 0.142), r + 0.12, fz - 0.35], [s * (half + 0.142), r + 0.12, fz + 0.35], 0.18, 0.04);
    addMarker(K, C, s * (half + 0.15), 2 * r + 0.05, fz + 0.35, C.amber, s * Math.PI / 2);
  }
  // hull support
  const bunkLen = Lf - 2.0, bunkZ = zR + bunkLen / 2 + 0.15;
  if (p.hullSupportType === 'Carpeted beams') {
    for (const s of [-1, 1]) for (const [x, y, a] of [[0.33, FY + 0.18, 0.32], [0.78, FY + 0.32, 0.2]]) {
      addBox(K.s, 0.15, 0.05, bunkLen, s * x, y, bunkZ, C.carpet, 0, 0, -s * a);
      for (const dz of [-bunkLen * 0.35, bunkLen * 0.35]) addBox(K.m, 0.05, y - FY, 0.05, s * x, (y + FY) / 2, bunkZ + dz, C.galv);
    }
  } else {
    const nW = tandem ? 6 : 4;
    for (let i = 0; i < nW; i++) {
      const z = zR + 0.5 + i * ((zNeck - 0.95 - (zR + 0.5)) / (nW - 1));   // stations stay on the straight section of the beams
      for (const s of [-1, 1]) {
        addBox(K.m, 0.06, 0.18, 0.06, s * 0.6, FY + 0.09, z, C.galv);
        addBox(K.m, 0.05, 0.05, 0.6, s * 0.6, FY + 0.2, z, C.galv, 0, 0, -s * 0.25);
        for (const dz of [-0.22, 0.22]) addLathe(K.s, [[0.012, -0.08], [0.05, -0.07], [0.04, 0], [0.05, 0.07], [0.012, 0.08]], 10, C.roller, mtx(s * 0.6, FY + 0.27, z + dz, 0, 0, Math.PI / 2 + s * 0.25));
      }
    }
  }
  // keel rollers (polyurethane spools) on cross bars
  for (let i = 0; i < 4; i++) {
    const z = zR + 0.4 + i * (bunkLen / 4);
    addBox(FL, 1.1, 0.08, 0.08, 0, FY - 0.03, z, FC);  // crossbar bridging the beams under each keel roller
    addBox(K.m, 0.08, 0.12, 0.08, 0, FY + 0.05, z, C.galv);
    addLathe(K.s, [[0.015, -0.12], [0.07, -0.11], [0.045, 0], [0.07, 0.11], [0.015, 0.12]], 12, C.poly, mtx(0, FY + 0.17, z, 0, 0, Math.PI / 2));
  }
  // bow stop post, V-block, hand winch, strap, safety chain
  const postZ = zNeck + 1.0, postH = 0.75;
  addBox(K.m, 0.08, postH, 0.08, 0, FY + postH / 2, postZ, C.galv);
  addWire(K.m, [0, FY + postH * 0.8, postZ], [0, FY, postZ + 0.6], C.galv, 0.025, 6);
  const vb = new THREE.Shape(); vb.moveTo(-0.16, 0.12); vb.lineTo(0, -0.02); vb.lineTo(0.16, 0.12); vb.lineTo(0.12, 0.14); vb.lineTo(0, 0.04); vb.lineTo(-0.12, 0.14); vb.closePath();
  addExtrusion(K.s, vb, 0.1, C.vblock, mtx(0, FY + postH - 0.05, postZ - 0.06), 0.005);
  addBox(K.s, 0.22, 0.2, 0.16, 0, FY + postH - 0.25, postZ + 0.06, C.winch);
  addCylinder(K.s, 0.04, 0.04, 0.16, 12, 0, FY + postH - 0.25, postZ + 0.06, 0, 0, Math.PI / 2, C.strap);
  addCylinder(K.m, 0.07, 0.07, 0.01, 16, 0.1, FY + postH - 0.25, postZ + 0.06, 0, 0, Math.PI / 2, C.galv);
  addTube(KW.m, [[0.13, 0, 0], [0.13, 0.13, 0], [0.18, 0.15, 0]], 0.009, C.galv, 6, 5);
  addCylinder(KW.s, 0.015, 0.015, 0.09, 8, 0.23, 0.15, 0, 0, 0, Math.PI / 2, C.vblock);
  emit(pivot(g, 'winchCrank', 0, FY + postH - 0.25, postZ + 0.06), KW);
  addBar(K.s, [0, FY + postH - 0.25, postZ + 0.02], [0, FY + postH - 0.2, postZ - 0.25], 0.05, 0.004, C.strap);
  addBar(KH.s, [0, 0, 0], [0, -0.32, -0.05], 0.05, 0.004, C.strap);
  addTube(KH.m, [[0, -0.32, -0.05], [0, -0.38, -0.06], [0, -0.4, -0.02], [0, -0.37, 0.0]], 0.008, C.galv, 10, 5);
  emit(pivot(g, 'bowHook', 0, FY + postH - 0.2, postZ - 0.25), KH);
  addChain(K.m, [0.05, FY + postH - 0.1, postZ - 0.05], [0.06, FY + postH - 0.35, postZ - 0.15], 0.06, C.chain, 0.014);
  // guide poles with submersible LED bars
  const gh = p.guidePoleHeight;
  for (const s of [-1, 1]) {
    addBox(K.m, 0.06, 0.06, 0.45, s * 0.8, FY + 0.02, zR + 0.25, C.galv);
    addWire(K.m, [s * 0.55, FY, zR + 0.25], [s * 1.02, FY + 0.02, zR + 0.25], C.galv, 0.03, 4);
    addCylinder(K.m, 0.04, 0.04, 0.35, 8, s * 1.02, FY + 0.17, zR + 0.25, 0, 0, 0, C.galv);
    addCylinder(KP.s, 0.032, 0.032, gh, 10, s * 1.02, FY + gh / 2 + 0.05, zR + 0.25, 0, 0, 0, C.pole);
    addBox(KP.s, 0.09, 0.32, 0.05, s * 1.02, FY + gh - 0.1, zR + 0.22, C.vblock);
    addBox(KP.gw, 0.07, 0.28, 0.02, s * 1.02, FY + gh - 0.1, zR + 0.19, C.lamp);
    addBox(KP.gw, 0.02, 0.06, 0.03, s * 1.06, FY + gh - 0.1, zR + 0.25, C.amber);
  }
  emit(pivot(g, 'guidePoles'), KP);
  addPlate(K, C, 1.02, FY + 0.45, zR + 0.2, p.plateText);
  addBox(K.m, 0.04, 0.3, 0.02, 1.02, FY + 0.35, zR + 0.22, C.galv);
  // coupler & jack
  addCoupler(K, C, tz, ty, { jackX: 0.14, jackZ: tz - 1.1 });
  addJack(K, C, 0.14, tz - 1.1, ty + 0.05, { foot: 'caster', label: p.priceTag && 'FOR SALE $1,895' });
  addBox(K.m, 0.1, 0.12, 0.012, 0.08, ty, tz - 1.1, C.galv);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Boat trailer',
  zones: {
    ...GEAR, galv: '#888c90', alu: '#d5dade', carpet: '#2f3d4f', roller: '#1a1a1a', poly: '#d24a1c', strap: '#1f56c8', vblock: '#111111', pole: '#eef0f0', fender: '#b6bcc1',
    step: '#3a3c3f', winch: '#2a2c30',
  },
  colorways: {
    'Midnight': { galv: '#4b5057', alu: '#5c6168', carpet: '#1a1a1c', poly: '#b0201c', pole: '#2b2c30', fender: '#43474d', strap: '#c0261e', rim: '#2a2b2e' },
    'Route 66': { carpet: '#2f6f73', poly: '#9c3328', pole: '#f2ead2', strap: '#6cc6c0', rim: '#f2ead2' },
    'Fleet': { carpet: '#4a4a4a', poly: '#f2b705', pole: '#ff6a00', strap: '#ff6a00' },
  },
  colours: { carpet: 'Carpet', poly: 'Rollers' },
  settings: {
    hullSupportType: { type: 'choice', default: 'Carpeted beams', options: ['Carpeted beams', 'Rollers'], label: 'The hull rests on', affects: 'geometry', describe: 'Beams hold a hull all along; on rollers it slides off in shallow water.' },
    axleType: { type: 'choice', default: 'Small, one axle', options: ['Small, one axle', 'Large, two axles'], label: 'Size', affects: 'geometry', describe: 'For a boat of 5 m or one of 8 m.' },
    frameMaterial: { type: 'choice', default: 'Galvanised steel', options: ['Galvanised steel', 'Aluminium'], label: 'Frame of', affects: 'geometry', describe: 'Zinc or aluminium, so that salt water does not eat it.' },
    guidePoleHeight: { type: 'range', default: 1.1, min: 0.6, max: 1.5, step: 0.05, label: 'Guide poles', affects: 'geometry', describe: 'How high the poles stand.', unit: 'm' },
    plateText: numberPlate('BT 2026'),
    priceTag: PRICE_TAG,
  },
  rig: {
    wheels: wheelsOf(0.34),
    winchCrank: { axis: 'x', range: [0, 360], describe: 'The crank of its winch turns.' },
    guidePoles: { axis: 'y', range: [0, 0.4], slide: true, describe: 'Its guide poles slide up.' },
    bowHook: { axis: 'x', range: [0, 40], describe: 'The hook of the bow strap swings.' },
  },
  build,
});
