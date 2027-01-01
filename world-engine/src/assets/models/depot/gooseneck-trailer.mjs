/*
 * The long trailer for tractors and diggers: its neck arches over the bed of the truck and rests on a ball above the
 * rear axle, so that it carries far more than one that hangs on a bumper. Eight tyres, a deck of planks, a sloping tail.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { GEAR, addAxle, addBar, addBox, addChain, addCylinder, addExtrusion, addLathe, addMarker, addPlate,
  addTailLight, addTape, addText, addTube, addWire, box, emit, helixPts, kit, mtx, numberPlate, pivot, rng,
  shade, wheelsOf, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KR = kit(), KL = kit(), KG = kit();
  const W = 2.59, DY = 0.98, r = 0.4, tw = 0.22, dove = p.dovetailStyle === 'Sloping';
  const zRear = -4.9, zDove = dove ? zRear + 1.52 : zRear, zMain = 2.4, zUp = 4.6, UY = 1.42, tailY = dove ? 0.66 : DY;
  // main beams (I-beam extrusions) + crossmembers
  const ib = new THREE.Shape(); ib.moveTo(-0.07, 0); ib.lineTo(0.07, 0); ib.lineTo(0.07, 0.015); ib.lineTo(0.008, 0.015); ib.lineTo(0.008, 0.285); ib.lineTo(0.07, 0.285); ib.lineTo(0.07, 0.3); ib.lineTo(-0.07, 0.3); ib.lineTo(-0.07, 0.285); ib.lineTo(-0.008, 0.285); ib.lineTo(-0.008, 0.015); ib.lineTo(-0.07, 0.015); ib.closePath();
  for (const s of [-1, 1]) {
    addExtrusion(K.s, ib, zMain - zDove, C.frame, mtx(s * 0.48, DY - 0.36, (zMain + zDove) / 2));
    if (dove) addBar(K.s, [s * 0.48, DY - 0.21, zDove], [s * 0.48, tailY - 0.12, zRear], 0.14, 0.2, C.frame);
    addBar(K.s, [s * 0.48, DY - 0.21, zMain], [s * 0.48, UY - 0.2, zMain + 0.6], 0.14, 0.3, C.frame);
    addExtrusion(K.s, ib, zUp - zMain - 0.6, C.frame, mtx(s * 0.48, UY - 0.36, (zUp + zMain + 0.6) / 2));
  }
  for (let z = zRear + 0.2; z < zUp; z += 0.45) { const y = z > zMain + 0.6 ? UY : z > zMain ? DY + (UY - DY) * ((z - zMain) / 0.6) : z < zDove ? tailY + (DY - tailY) * ((z - zRear) / (zDove - zRear)) : DY; addBox(K.s, W - 0.1, 0.1, 0.07, 0, y - 0.11, z, C.frame); }
  // deck boards (main, dovetail slope, step, upper) + rub rails with stake pockets + chain spools
  const boards = (z0, z1, y0, y1) => { const n = Math.floor((W - 0.12) / 0.15), len = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(y1 - y0, z1 - z0); const rr = rng(Math.round(z0 * 100) + 7); for (let i = 0; i < n; i++) addBox(K.s, 0.142, 0.045, len, -W / 2 + 0.06 + 0.075 + i * 0.15, (y0 + y1) / 2 - 0.022, (z0 + z1) / 2, shade(C.deck, (rr() - 0.5) * 0.2), -a, 0, 0); };
  boards(zDove, zMain, DY, DY); boards(zMain, zMain + 0.6, DY, UY); boards(zMain + 0.6, zUp, UY, UY);
  if (dove) boards(zRear, zDove, tailY, DY);
  for (const s of [-1, 1]) {
    addBox(K.s, 0.1, 0.13, zMain - zDove, s * (W / 2 - 0.02), DY - 0.06, (zMain + zDove) / 2, C.rub);
    addBox(K.s, 0.1, 0.13, zUp - zMain - 0.6, s * (W / 2 - 0.02), UY - 0.06, (zUp + zMain + 0.6) / 2, C.rub);
    if (dove) addBar(K.s, [s * (W / 2 - 0.02), DY - 0.06, zDove], [s * (W / 2 - 0.02), tailY - 0.06, zRear], 0.1, 0.13, C.rub);
    addBar(K.s, [s * (W / 2 - 0.02), DY - 0.06, zMain], [s * (W / 2 - 0.02), UY - 0.06, zMain + 0.6], 0.1, 0.13, C.rub);
    for (let z = zDove + 0.3; z < zMain; z += 0.6) { addBox(K.s, 0.06, 0.1, 0.06, s * (W / 2 + 0.05), DY - 0.06, z, C.frame); addBox(K.s, 0.035, 0.02, 0.035, s * (W / 2 + 0.05), DY - 0.005, z, shade(C.frame, -0.4)); }
    for (let z = zDove + 0.9; z < zMain - 0.4; z += 1.2) { addCylinder(K.s, 0.06, 0.06, 0.1, 10, s * (W / 2 - 0.03), DY - 0.2, z, 0, 0, Math.PI / 2, C.frame); addCylinder(K.s, 0.08, 0.08, 0.01, 10, s * (W / 2 + 0.02), DY - 0.2, z, 0, 0, Math.PI / 2, C.frame); }
    addTape(K, C, [s * (W / 2 + 0.032), DY - 0.06, zDove + 0.1], [s * (W / 2 + 0.032), DY - 0.06, zMain - 0.1]);
    addTape(K, C, [s * (W / 2 + 0.032), UY - 0.06, zMain + 0.7], [s * (W / 2 + 0.032), UY - 0.06, zUp - 0.1]);
    for (const z of [zDove + 1, 0, zMain - 0.3]) addMarker(K, C, s * (W / 2 + 0.035), DY - 0.06, z, C.amber, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.035), tailY - 0.06, zRear + 0.1, C.lamp, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.035), UY - 0.06, zUp - 0.1, C.amber, s * Math.PI / 2);
  }
  addBox(K.s, W, 0.18, 0.12, 0, tailY - 0.12, zRear - 0.04, C.frame);
  addTape(K, C, [-W / 2 + 0.1, tailY - 0.12, zRear - 0.105], [W / 2 - 0.1, tailY - 0.12, zRear - 0.105]);
  for (const s of [-1, 1]) addTailLight(K, C, s * 0.95, tailY - 0.12, zRear - 0.11);
  addPlate(K, C, 0.55, tailY - 0.13, zRear - 0.12, p.plateText);
  // tandem dual axles with oil-bath hubs (amber sight glass) + mud flaps
  const axles = [-2.15, -3.25];
  for (const az of axles) {
    addAxle(g, K, C, 0.96, r, az, r, tw, DY - 0.36, { dual: true, nuts: 8, springLen: 0.8, lugs: 18, brand: 'HAULMAX' });
    for (const s of [-1, 1]) addCylinder(K.gl, 0.055, 0.055, 0.02, 12, s * (0.96 + tw + 0.03 + tw * 0.5 + 0.01), r, az, 0, 0, Math.PI / 2, C.oil);
  }
  for (const s of [-1, 1]) { addBox(K.s, 0.55, 0.5, 0.012, s * 1.08, 0.45, axles[1] - 0.6, C.mudflap); addBox(K.m, 0.6, 0.04, 0.04, s * 1.08, 0.72, axles[1] - 0.6, C.chain); }
  // arched dual-channel gooseneck + coupler + chain basket
  const cZ = zUp + 1.2, cY = 1.12;   // coupler socket sits at the truck bed-ball height
  for (const s of [-1, 1]) addTube(K.s, [[s * 0.3, UY - 0.1, zUp - 0.6], [s * 0.3, UY + 0.22, zUp - 0.1], [s * 0.26, UY + 0.3, zUp + 0.45], [s * 0.18, UY + 0.2, zUp + 0.95], [s * 0.1, cY + 0.34, cZ - 0.05]], 0.075, C.frame, 20, 4);
  addBox(K.s, 0.34, 0.1, 0.36, 0, cY + 0.34, cZ - 0.02, C.frame);                 // coupler mount plate
  for (const s of [-1, 1]) addBox(K.s, 0.04, 0.3, 0.2, s * 0.07, cY + 0.17, cZ, C.frame); // adjustable stem cheeks
  for (const y of [cY + 0.1, cY + 0.18, cY + 0.26]) addCylinder(K.m, 0.01, 0.01, 0.2, 6, 0, y, cZ, 0, 0, Math.PI / 2, C.chain); // height-adjust bolts
  addBox(K.s, 0.16, 0.1, 0.22, 0, cY + 0.07, cZ, C.coupler);                      // coupler head
  addLathe(K.s, [[0.075, 0.0], [0.09, 0.03], [0.09, 0.08], [0.05, 0.12], [0, 0.13]], 14, C.coupler, mtx(0, cY - 0.0, cZ));        // socket (opens downward)
  addBox(K.s, 0.03, 0.03, 0.14, 0.1, cY + 0.12, cZ - 0.05, C.lamp);              // latch lever
  addBox(K.s, 0.48, 0.3, 0.6, 0, UY + 0.12, zUp + 0.25, C.frame);
  for (const s of [-1, 1]) addChain(K.m, [s * 0.2, UY + 0.02, zUp + 0.95], [s * 0.12, cY - 0.28, cZ + 0.18], 0.12, C.chain, 0.02);
  addTube(K.s, [[-0.1, UY + 0.1, zUp + 0.6], [-0.08, UY - 0.1, zUp + 0.95], [-0.05, cY + 0.0, cZ + 0.1], [0.0, cY - 0.2, cZ + 0.12]], 0.008, C.plug, 24, 4);
  addBox(KL.s, 0.5, 0.025, 0.62, 0, 0, -0.31, C.frame);
  addBox(KL.m, 0.1, 0.03, 0.03, 0, 0.02, -0.6, C.chain);
  emit(pivot(g, 'basketLid', 0, UY + 0.28, zUp + 0.56), KL);
  // dual 12k drop-leg landing gear + hand cranks + pads
  const legZ = zUp - 0.35, drop = p.landingGear === 'Down' ? 0 : 0.35;
  for (const s of [-1, 1]) {
    addBox(K.s, 0.11, 0.55, 0.11, s * 0.95, UY - 0.48, legZ, C.frame);
    addBox(KG.s, 0.08, UY - 0.62, 0.08, s * 0.95, (UY - 0.62) / 2 + 0.04, legZ, shade(C.frame, 0.15));
    addBox(KG.s, 0.26, 0.03, 0.26, s * 0.95, 0.055, legZ, C.frame);
    addWire(K.s, [s * 0.95, UY - 0.6, legZ], [s * 0.48, UY - 0.33, legZ - 0.5], C.frame, 0.03, 6);
  }
  if (!drop) for (const s of [-1, 1]) { addBox(K.s, 0.4, 0.04, 0.4, s * 0.95, 0.02, legZ, C.pad); }
  addWire(K.s, [-0.95, UY - 0.4, legZ], [0.95, UY - 0.4, legZ], C.chain, 0.012, 6);
  addTube(K.s, [[1.0, UY - 0.4, legZ], [1.22, UY - 0.4, legZ], [1.22, UY - 0.62, legZ], [1.32, UY - 0.62, legZ]], 0.012, C.chain, 8, 5);
  emit(pivot(g, 'legs', 0, drop, 0), KG);
  // mid-deck toolbox
  if (p.midDeckToolbox) {
    addBox(K.m, 0.85, 0.42, 0.65, 0, DY - 0.45, 0.6, C.toolbox);
    for (let i = 0; i < 6; i++) addBox(K.m, 0.03, 0.006, 0.03, -0.3 + i * 0.12, DY - 0.24, 0.6, shade(C.toolbox, 0.2), 0, Math.PI / 4, 0);
    addBox(K.m, 0.12, 0.03, 0.02, 0, DY - 0.4, 0.93, C.chain);
  }
  // ramps
  const cfg = p.rampConfiguration === 'Two wide' ? [[-0.68, 1.0], [0.68, 1.0]] : [[-0.85, 0.66], [0, 0.66], [0.85, 0.66]], RL = 1.65;
  if (dove) {
    for (const [cx, rw] of cfg) {
      for (const s of [-1, 1]) addBox(KR.s, 0.06, RL, 0.1, cx + s * (rw / 2 - 0.03), RL / 2, 0, C.ramp);
      for (let y = 0.1; y < RL; y += 0.12) addBox(KR.s, rw - 0.08, 0.035, 0.06, cx, y, -0.01, shade(C.ramp, 0.12));
      addTube(KR.m, helixPts(cx - rw / 2 + 0.15, -0.02, 0.06, 0.045, 0.03, 7, 'x', 8), 0.007, C.chain, 50, 4);
      addCylinder(KR.s, 0.03, 0.03, rw, 8, cx, 0, 0, 0, 0, Math.PI / 2, C.frame);
    }
    emit(pivot(g, 'ramps', 0, tailY, zRear - 0.12), KR);
  } else {
    const slots = p.rampConfiguration === 'Two wide' ? [[-0.25, 0.3], [0.25, 0.3]] : [[-0.3, 0.2], [0, 0.2], [0.3, 0.2]];   // stowed between the beams, resting on the crossmembers
    for (const [x, w] of slots) { addBox(KR.s, w, 0.06, 2.4, x, DY - 0.19, zRear + 1.2, C.ramp); for (let z = 0.15; z < 2.3; z += 0.2) addBox(KR.s, w - 0.04, 0.02, 0.03, x, DY - 0.155, zRear + z, shade(C.ramp, 0.15)); }
    emit(g, KR);
  }
  // wheel chocks against the tandem tyres
  if (p.wheelChocks) for (const s of [-1, 1]) for (const [az, dir] of [[axles[0], 1], [axles[1], -1]]) {
    const ch = new THREE.Shape(); ch.moveTo(0, 0); ch.lineTo(0.3, 0); ch.lineTo(0.02, 0.2); ch.lineTo(0, 0.2); ch.closePath();
    addExtrusion(K.s, ch, 0.2, C.chock, mtx(s * (0.96 + tw + 0.03), 0, az + dir * (r * 0.72 + 0.01), 0, dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0));
  }
  // rolled OVERSIZE LOAD banner tied to the rail
  if (p.oversizeBanner) {
    addCylinder(K.s, 0.06, 0.06, 1.6, 12, W / 2 + 0.1, DY - 0.15, -0.5, Math.PI / 2, 0, 0, C.banner);
    addBox(K.s, 0.006, 0.28, 1.2, W / 2 + 0.165, DY - 0.32, -0.5, C.banner);
    addText(K.s, 'OVERSIZE', 0.16, 0, 0, C.bannerInk, 0.004, mtx(W / 2 + 0.17, DY - 0.33, -0.5, 0, Math.PI / 2, 0), 0.025);
    for (const z of [-1.1, 0.1]) { const t = new THREE.TorusGeometry(0.068, 0.008, 4, 12); t.rotateY(Math.PI / 2); t.translate(W / 2 + 0.1, DY - 0.15, z); K.s.push({ g: t, c: C.bannerInk }); }
  }
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Gooseneck hauler',
  zones: {
    ...GEAR, frame: '#2b2d31', deck: '#9b7a4f', rub: '#383a3e', ramp: '#3c3f44', oil: '#ffb21a', banner: '#ffd400', bannerInk: '#111111', toolbox: '#c9cdd1',
    mudflap: '#121212', chock: '#f5c400',
  },
  colorways: {
    'Midnight': { frame: '#141416', deck: '#4c4a46', rub: '#1c1d20', ramp: '#26272a', toolbox: '#2e3034', hook: '#c0261e', rim: '#2b2c2f' },
    'Route 66': { frame: '#5fbdb7', deck: '#c88a3c', rub: '#f2ead2', ramp: '#e9e1c9', toolbox: '#dfe4e8', rim: '#f2ead2' },
    'Fleet': { frame: '#f2b705', deck: '#7c6040', rub: '#2c2a28', ramp: '#f2b705', toolbox: '#f4f4f0', rim: '#f4f4f0' },
  },
  colours: { frame: 'Frame', deck: 'Planks', rub: 'Rails' },
  settings: {
    dovetailStyle: { type: 'choice', default: 'Sloping', options: ['Sloping', 'Straight'], label: 'Tail', affects: 'geometry', describe: 'A sloping tail with ramps that fold down, or a straight one with ramps stowed under the deck.' },
    rampConfiguration: { type: 'choice', default: 'Two wide', options: ['Two wide', 'Three narrow'], label: 'Ramps', affects: 'geometry', describe: 'How its ramps are divided.' },
    landingGear: { type: 'choice', default: 'Down', options: ['Down', 'Up'], label: 'Legs', affects: 'geometry', describe: 'It stands on two legs until a truck takes its neck.' },
    midDeckToolbox: { type: 'toggle', default: true, label: 'Toolbox', affects: 'geometry', describe: 'A box between the beams under the deck.' },
    wheelChocks: { type: 'toggle', default: true, label: 'Chocks', affects: 'geometry', describe: 'Wedges in front of and behind the tyres.' },
    oversizeBanner: { type: 'toggle', default: true, label: 'Banner', affects: 'geometry', describe: 'The banner for loads wider than a lane hangs rolled up on its rail.' },
    plateText: numberPlate('GN 3200'),
  },
  rig: {
    wheels: wheelsOf(0.4),
    ramps: { axis: 'x', range: [-111.5, 5], describe: 'Its ramps fold down to the ground.' },
    basketLid: { axis: 'x', range: [-100, 0], describe: 'The lid of the chain box in its neck opens.' },
  },
  lacks: (p) => (p.dovetailStyle === 'Sloping' ? [] : ['ramps']),
  build,
});
