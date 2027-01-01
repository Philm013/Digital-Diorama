/*
 * A closed box on two axles, its aluminium skin riveted to ribs and its nose pointed or rounded against the wind. At
 * its back a ramp comes down or two doors swing open; a side door lets its owner in.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { GEAR, PRICE_TAG, addAxle, addBar, addBox, addCoupler, addCylinder, addExtrusion, addJack, addMarker,
  addPlate, addQuad, addTailLight, addTape, addWire, box, emit, kit, mtx, numberPlate, pivot, wallPanels,
  wheelsOf, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KD = kit(), KS = kit(), KB = kit();
  const L = p.boxLength - 0.9, W = 2.46, FY = 0.62, H = 2.0, TOP = FY + H, r = 0.36, tw = 0.21, half = W / 2 - 0.08;
  const vnose = p.noseType === 'Pointed', NL = vnose ? 0.95 : 0.55, zF = L / 2, zR = -L / 2;
  // chassis
  for (const s of [-1, 1]) addBox(K.s, 0.1, 0.15, L + NL * 0.6, s * (W / 2 - 0.12), FY - 0.1, NL * 0.3, C.frame);
  for (let z = zR + 0.2; z < zF; z += 0.4) addBox(K.s, W - 0.1, 0.08, 0.05, 0, FY - 0.06, z, C.frame);
  addBox(K.s, W, 0.04, L, 0, FY - 0.02, 0, C.floor);
  // side walls (curbside = -X has door opening 0.8 x 1.85)
  const door = { x0: zF - 1.4, x1: zF - 0.6, y0: 0.06, y1: 1.85 };
  for (const s of [-1, 1]) {
    // wall-local x maps to world -z on the curbside (-X) wall, so mirror the shared door coordinates
    const lops = s < 0 ? [{ x0: -door.x1, x1: -door.x0, y0: door.y0, y1: door.y1 }] : [];
    const m = mtx(s * W / 2, FY, 0, 0, -s * Math.PI / 2, 0);
    wallPanels(K.s, L, H, 0.025, lops, C.skin, m);
    wallPanels(K.s, L, H, 0.012, lops, C.lining, new THREE.Matrix4().multiplyMatrices(m, mtx(0, 0, 0.03)));
    addBox(K.s, 0.26, 0.16, 1.7, s * (W / 2 - 0.14), FY + 0.08, -L * 0.06, C.lining);
    const nR = Math.round(L / 0.6);
    for (let i = 0; i <= nR; i++) {
      const z = zR + (i / nR) * L;
      if (s < 0 && z > door.x0 - 0.03 && z < door.x1 + 0.03) continue;
      addBox(K.s, 0.012, H - 0.02, 0.05, s * (W / 2 + 0.014), FY + H / 2, z, C.rib);
      for (let y = FY + 0.2; y < TOP - 0.1; y += 0.2) addBox(K.m, 0.016, 0.014, 0.014, s * (W / 2 + 0.024), y, z, C.etrack); // rivet column
    }
    for (const y of [FY + 0.25, FY + 1.1]) addBox(K.m, 0.02, 0.025, L - 0.1, s * (W / 2 - 0.035), y, 0, C.etrack);
    addBox(K.s, 0.03, 0.12, L, s * (W / 2 + 0.01), FY + 0.04, 0, C.trim);
    addTape(K, C, [s * (W / 2 + 0.027), FY + 0.04, zR + 0.1], [s * (W / 2 + 0.027), FY + 0.04, zF - 0.1]);
    addMarker(K, C, s * (W / 2 + 0.02), TOP - 0.08, zF - 0.05, C.amber, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.02), FY + 0.15, zF - 0.05, C.amber, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.02), TOP - 0.08, zR + 0.05, C.lamp, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.02), FY + 0.15, zR + 0.05, C.lamp, s * Math.PI / 2);
  }
  // door frame trim around the shared opening coordinates
  for (const [a, b] of [[[door.x0, door.y0], [door.x0, door.y1]], [[door.x1, door.y0], [door.x1, door.y1]], [[door.x0, door.y1], [door.x1, door.y1]]]) addBar(K.m, [-W / 2 - 0.02, FY + a[1], a[0]], [-W / 2 - 0.02, FY + b[1], b[0]], 0.04, 0.03, C.etrack);
  // roof: crowned extrusion + roof bows
  const crown = new THREE.Shape(); crown.moveTo(-W / 2 - 0.03, 0); crown.quadraticCurveTo(0, 0.14, W / 2 + 0.03, 0); crown.lineTo(W / 2 + 0.03, -0.03); crown.quadraticCurveTo(0, 0.11, -W / 2 - 0.03, -0.03); crown.closePath();
  addExtrusion(K.s, crown, L, C.skin, mtx(0, TOP, 0), 0, 16);
  for (let z = zR + 0.4; z < zF; z += 0.6) addBox(K.s, W - 0.06, 0.04, 0.04, 0, TOP - 0.03, z, C.lining);
  addBox(K.s, 0.4, 0.04, 0.4, 0, TOP - 0.06, 0, C.trim); addCylinder(K.gw, 0.12, 0.12, 0.03, 14, 0, TOP - 0.09, 0, 0, 0, 0, C.dome);
  for (const s of [-1, 1]) { addBox(K.s, 0.36, 0.09, 0.22, s * 0.55, TOP + 0.1, zF - 0.9, C.vent, 0.2, 0, 0); for (let i = 0; i < 4; i++) addBox(K.s, 0.32, 0.012, 0.005, s * 0.55, TOP + 0.08 + i * 0.012, zF - 0.79, C.trim, 0.2, 0, 0); }
  // nose
  if (vnose) {
    for (const s of [-1, 1]) {
      const a = [s * W / 2, FY, zF], b = [0, FY, zF + NL], c = [0, TOP, zF + NL], d = [s * W / 2, TOP, zF];
      addQuad(K.s, a, b, c, d, C.skin, 0.025);
      addQuad(K.m, [s * (W / 2 + 0.01), FY, zF + 0.01], [0, FY, zF + NL + 0.014], [0, FY + 0.65, zF + NL + 0.014], [s * (W / 2 + 0.01), FY + 0.65, zF + 0.01], C.stone, 0.004);
      addQuad(K.s, [s * W / 2, TOP, zF], [0, TOP, zF + NL], [0, TOP + 0.09, zF + NL - 0.1], [0, TOP + 0.13, zF], C.skin);
    }
    addQuad(K.s, [-W / 2, FY - 0.02, zF], [W / 2, FY - 0.02, zF], [0, FY - 0.02, zF + NL], [0, FY - 0.02, zF + NL], C.floor);
  } else {
    const cyl = new THREE.CylinderGeometry(W / 2, W / 2, H, 18, 1, true, -Math.PI / 2, Math.PI); cyl.scale(1, 1, NL / (W / 2)); cyl.translate(0, FY + H / 2, zF); K.s.push({ g: cyl, c: C.skin });
    const stone = new THREE.CylinderGeometry(W / 2 + 0.012, W / 2 + 0.012, 0.6, 18, 1, true, -Math.PI / 2, Math.PI); stone.scale(1, 1, (NL + 0.012) / (W / 2 + 0.012)); stone.translate(0, FY + 0.3, zF); K.m.push({ g: stone, c: C.stone });
    const cap = new THREE.SphereGeometry(W / 2, 18, 4, 0, Math.PI, 0, Math.PI / 2); cap.scale(1, 0.12 / (W / 2), NL / (W / 2)); cap.translate(0, TOP, zF); K.s.push({ g: cap, c: C.skin });
    const fl = new THREE.CircleGeometry(W / 2, 18, Math.PI, Math.PI); fl.rotateX(-Math.PI / 2); fl.scale(1, 1, NL / (W / 2)); fl.translate(0, FY - 0.02, zF); K.s.push({ g: fl, c: C.floor });
  }
  // rear frame
  for (const s of [-1, 1]) addBox(K.s, 0.12, H + 0.1, 0.1, s * (W / 2 - 0.06), FY + H / 2, zR, C.trim);
  addBox(K.s, W, 0.18, 0.1, 0, TOP - 0.04, zR, C.trim);
  addBox(K.s, W, 0.14, 0.12, 0, FY - 0.08, zR - 0.02, C.trim);
  addTape(K, C, [-W / 2 + 0.1, FY - 0.08, zR - 0.085], [W / 2 - 0.1, FY - 0.08, zR - 0.085]);
  for (const s of [-1, 1]) addTailLight(K, C, s * (W / 2 - 0.25), FY - 0.08, zR - 0.09);
  addPlate(K, C, W / 2 - 0.55, FY - 0.08, zR - 0.1, p.plateText);
  for (let i = -1; i <= 1; i++) addMarker(K, C, i * 0.12, TOP + 0.02, zR - 0.06, C.lamp, Math.PI);
  // running gear: tandem torsion axles, flat-top fenders
  const axles = [-0.42, 0.42].map(o => o - L * 0.06);
  for (const az of axles) addAxle(g, K, C, half, r, az, r, tw, FY - 0.17, { torsion: true, nuts: 6, brand: 'CARGOPRO' });
  for (const s of [-1, 1]) {
    const fz = (axles[0] + axles[1]) / 2;
    const fs = new THREE.Shape(); fs.moveTo(-1.05, 0); fs.lineTo(-0.95, 0.38); fs.quadraticCurveTo(-0.85, 0.45, -0.7, 0.45); fs.lineTo(0.7, 0.45); fs.quadraticCurveTo(0.85, 0.45, 0.95, 0.38); fs.lineTo(1.05, 0); fs.lineTo(0.98, 0); fs.lineTo(0.9, 0.33); fs.lineTo(0.7, 0.4); fs.lineTo(-0.7, 0.4); fs.lineTo(-0.9, 0.33); fs.lineTo(-0.98, 0); fs.closePath();
    addExtrusion(K.m, fs, 0.2, C.stone, mtx(s * (W / 2 + 0.09), FY - 0.05, fz, 0, Math.PI / 2, 0));
    addQuad(K.m, [s * W / 2, FY + 0.395, fz - 0.7], [s * (W / 2 + 0.19), FY + 0.395, fz - 0.7], [s * (W / 2 + 0.19), FY + 0.395, fz + 0.7], [s * W / 2, FY + 0.395, fz + 0.7], C.stone);
  }
  // tongue
  const tz = zF + NL + 1.35, ty = 0.47;
  for (const s of [-1, 1]) addBar(K.s, [s * (W / 2 - 0.12), FY - 0.1, zF + NL * 0.3], [s * 0.04, ty - 0.02, tz - 0.18], 0.1, 0.075, C.frame);
  // diamond-plate tongue deck resting on two crossmembers that bridge the A-frame arms (arm centre-line is ~0.48 m here)
  for (const dz of [-0.28, 0.28]) addBox(K.s, 1.24, 0.07, 0.08, 0, 0.481, zF + NL + 0.35 + dz, C.frame);
  addBox(K.m, 1.1, 0.012, 0.64, 0, 0.522, zF + NL + 0.35, C.stone);
  addCoupler(K, C, tz, ty, { jackX: 0.22, jackZ: zF + NL + 0.7 });
  addJack(K, C, 0.22, zF + NL + 0.7, ty + 0.06, { foot: 'block', label: p.priceTag && 'FOR HIRE $95/DAY' });
  // curbside RV door: same opening coordinates → exact fit
  const dw = door.x1 - door.x0, dh = door.y1 - door.y0;
  addBox(KS.s, 0.035, dh - 0.01, dw - 0.01, 0, dh / 2, -dw / 2, C.skin);
  for (let i = 1; i < 4; i++) addBox(KS.s, 0.01, dh - 0.04, 0.04, -0.022, dh / 2, -(i / 4) * dw, C.rib);
  addBox(KS.m, 0.04, 0.08, 0.12, -0.03, dh * 0.5, -dw + 0.1, C.chain);
  addCylinder(KS.m, 0.008, 0.008, dh - 0.2, 6, -0.04, dh / 2, -dw + 0.05, 0, 0, 0, C.chain);
  for (const y of [0.25, dh - 0.25]) addCylinder(KS.m, 0.015, 0.015, 0.08, 8, -0.025, y, 0, 0, 0, 0, C.etrack);
  emit(pivot(g, 'sideDoor', -W / 2 - 0.02, FY + door.y0, door.x1), KS);
  // rear door(s)
  const DH2 = H + 0.02, DW = W - 0.24;
  if (p.rearDoorStyle === 'Ramp') {
    addBox(KD.s, DW, DH2, 0.06, 0, DH2 / 2, 0, C.skin);
    addBox(KD.s, DW - 0.1, DH2 - 0.1, 0.02, 0, DH2 / 2, 0.035, C.floor);
    for (let i = 1; i < 8; i++) addBox(KD.s, DW - 0.12, 0.025, 0.02, 0, (i / 8) * DH2, 0.05, C.trim);
    addBox(KD.m, DW, 0.18, 0.012, 0, DH2 + 0.08, 0.02, C.stone, 0.25, 0, 0);
    for (const s of [-1, 1]) { addBox(KD.m, 0.06, 0.12, 0.04, s * (DW / 2 - 0.15), DH2 * 0.85, -0.04, C.chain); addWire(KD.m, [s * (DW / 2 - 0.05), DH2 * 0.9, 0], [s * (DW / 2 - 0.02), DH2 * 0.5, 0.02], C.chain, 0.004, 3); }
    emit(pivot(g, 'ramp', 0, FY - 0.03, zR - 0.08), KD);
  } else {
    for (const s of [1, -1]) {
      const k = s > 0 ? KD : KB;
      addBox(k.s, DW / 2 - 0.01, DH2, 0.05, -s * (DW / 4), DH2 / 2, 0, C.skin);
      for (let i = 1; i < 3; i++) addBox(k.s, 0.04, DH2 - 0.05, 0.01, -s * (i / 3) * DW / 2, DH2 / 2, -0.03, C.rib);
      addCylinder(k.m, 0.01, 0.01, DH2 - 0.1, 6, -s * (DW / 2 - 0.12), DH2 / 2, -0.05, 0, 0, 0, C.chain);
      addBox(k.m, 0.05, 0.2, 0.03, -s * (DW / 2 - 0.12), DH2 * 0.45, -0.06, C.chain);
      emit(pivot(g, s > 0 ? 'rearDoorLeft' : 'rearDoorRight', s * DW / 2, FY, zR - 0.08), k);
    }
  }
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Cargo trailer',
  zones: {
    ...GEAR, skin: '#f3f4f2', rib: '#e2e4e2', stone: '#d9dde1', frame: '#1e1f22', floor: '#a88a5e', lining: '#c9b28c', etrack: '#8e9399', trim: '#2a2b2e', dome: '#fff4d6',
    vent: '#cfd2d4',
  },
  colorways: {
    'Midnight': { skin: '#1b1c1f', rib: '#232428', stone: '#5a5e65', trim: '#b0201c', vent: '#2b2c30', rim: '#2b2c2f' },
    'Route 66': { skin: '#f2ead2', rib: '#6cc6c0', stone: '#dfe4e8', trim: '#9c3328', vent: '#e8e0c8' },
    'Fleet': { skin: '#f4f4f0', rib: '#ff6a00', stone: '#c9cdd1', trim: '#f2b705', frame: '#2c2a28' },
  },
  colours: { skin: 'Skin', rib: 'Ribs' },
  settings: {
    noseType: { type: 'choice', default: 'Pointed', options: ['Pointed', 'Rounded'], label: 'Nose', affects: 'geometry', describe: 'A point parts the wind; a round nose leaves more room.' },
    rearDoorStyle: { type: 'choice', default: 'Ramp', options: ['Ramp', 'Two doors'], label: 'At the back', affects: 'geometry', describe: 'A ramp to drive or roll things up, or two doors.' },
    plateText: numberPlate('CG 7731'),
    boxLength: { type: 'range', default: 5.5, min: 4.3, max: 7.3, step: 0.3, unit: 'm', label: 'Length', affects: 'geometry', describe: 'How long its box is.' },
    priceTag: PRICE_TAG,
  },
  rig: {
    wheels: wheelsOf(0.36),
    ramp: { axis: 'x', range: [-105, 0], describe: 'The ramp at its back comes down.' },
    rearDoors: { axis: 'y', range: [0, 100], nodes: ['rearDoorLeft', 'rearDoorRight'], ratio: { rearDoorLeft: -1 }, describe: 'The doors at its back swing open.' },
    sideDoor: { axis: 'y', range: [0, 100], describe: 'Its side door opens.' },
  },
  lacks: (p) => [p.rearDoorStyle === 'Ramp' ? 'rearDoors' : 'ramp'],
  build,
});
