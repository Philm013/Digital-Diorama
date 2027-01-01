/*
 * Where campers fill their gas bottles: a tank for propane on two saddles, a pump with its gauge and hose in a cage of
 * mesh, warning boards, and bollards that keep cars off.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBox, addCylinder, addExtrusion, addGeo, addLathe, addText, addTube, addWire, box, diamondMesh, emit,
  helixPts, kit, mix, mtx, pivot, rng, shade, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KG = kit(), KN = kit(), KB = kit(), KNd = kit();
  const big = p.tankSize === '3800 litres', TL = big ? 4.9 : 3.0, R = big ? 0.52 : 0.47, TY = R + 0.55, tx = -1.1, tz = -0.6, w = p.tankWeathering;
  const tankC = mix(C.tank, 0xd8cdb8, w * 0.4);
  // pad
  addBox(K.s, 8.0, 0.15, 5.0, 0, 0.075, 0, C.pad);
  // torpedo tank lathe (cylinder + elliptical heads) about X
  const prof = [[0, -TL / 2]], cap = R * 0.45;
  for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; prof.push([Math.sin(a) * R, -TL / 2 + cap - Math.cos(a) * cap]); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; prof.push([Math.cos(a) * R, TL / 2 - cap + Math.sin(a) * cap]); }
  addLathe(K.s, prof, 28, tankC, mtx(tx, TY, tz, 0, 0, -Math.PI / 2));
  for (const s of [-1, 1]) { const t = new THREE.TorusGeometry(R + 0.004, 0.012, 4, 28); t.rotateY(Math.PI / 2); t.translate(tx + s * (TL / 2 - cap), TY, tz); K.s.push({ g: t, c: mix(tankC, C.rust, w) }); }
  if (w > 0.15) { const rr = rng(5); for (let i = 0; i < Math.round(w * 14); i++) { const a = -0.3 - rr() * 1.2, x = tx + (rr() - 0.5) * TL * 0.8, len = 0.1 + rr() * 0.35 * w; addBox(K.s, 0.03, len, 0.01, x, TY + Math.sin(a) * (R + 0.003) * -1 - len / 2 + R * 0.2, tz + Math.cos(a) * (R + 0.003), mix(C.rust, tankC, 0.4 - w * 0.3), a + Math.PI / 2, 0, 0); } }
  // saddles: concave tops matching the tank radius (shared R)
  for (const s of [-1, 1]) {
    const s2 = new THREE.Shape(); const a0 = Math.asin(0.85); s2.moveTo(-R * 0.95, 0); s2.lineTo(R * 0.95, 0); s2.lineTo(R * 0.85, TY - 0.15 - Math.cos(a0) * R);
    s2.absarc(0, TY - 0.15, R, -Math.PI / 2 + a0, -Math.PI / 2 - a0, true); s2.closePath();
    addExtrusion(K.s, s2, 0.3, C.saddle, mtx(tx + s * TL * 0.3, 0.15, tz, 0, Math.PI / 2, 0));
    addBox(K.m, 0.06, 0.04, R * 1.6, tx + s * TL * 0.3, 0.17, tz, C.valve);
  }
  // valve dome, relief valve, gauge, fill pipe, lettering
  addLathe(K.s, [[0.2, 0], [0.2, 0.12], [0.16, 0.2], [0.0, 0.24]], 14, tankC, mtx(tx, TY + R - 0.02, tz));
  addCylinder(K.m, 0.025, 0.025, 0.2, 8, tx + 0.35, TY + R + 0.08, tz, 0, 0, 0, C.brass);
  addCylinder(K.s, 0.04, 0.04, 0.06, 8, tx + 0.35, TY + R + 0.2, tz, 0, 0, 0, C.valve);
  addText(K.s, 'PROPANE', 0.32, 0, 0, C.ink, 0.01, mtx(tx, TY + 0.05, tz + R + 0.003), 0.05);
  { const dy = 0.28, a = Math.asin(dy / R); addText(K.s, big ? '1000 GAL' : '500 GAL', 0.12, 0, 0, C.ink, 0.01, mtx(tx, TY - dy, tz + (R + 0.004) * Math.cos(a), a, 0, 0), 0.02); }   // (on the round of its belly)
  addGeo(K.s, box(0.34, 0.34, 0.01), C.placard, mtx(tx + TL * 0.35, TY + 0.05, tz + R * 0.98, 0, 0, Math.PI / 4));
  addText(K.s, '1075', 0.07, 0, 0, C.placardInk, 0.01, mtx(tx + TL * 0.35, TY + 0.05, tz + R * 0.98 + 0.01), 0.012);
  addTube(K.m, [[tx + TL / 2 - 0.4, TY - R + 0.05, tz + 0.2], [tx + TL / 2 - 0.2, 0.45, tz + 0.5], [1.4, 0.3, 0.3], [2.3, 0.3, 0.3]], 0.03, C.valve, 20, 6);
  // dispenser cage (chainlink lattice) + pump cabinet + meter + hose reel
  const cx0 = 1.6, cx1 = 3.6, cz0 = -0.7, cz1 = 0.9, CH = 2.2;
  addBox(K.s, 0.95, 1.4, 0.55, 2.6, 0.85, 0.0, C.pump);
  addBox(K.s, 1.0, 0.04, 0.6, 2.6, 1.57, 0.0, shade(C.pump, -0.2));
  addCylinder(K.s, 0.2, 0.2, 0.04, 20, 2.6, 1.2, 0.29, Math.PI / 2, 0, 0, C.meterFace);
  for (let i = 0; i < 10; i++) { const a = Math.PI * 1.25 - (i / 9) * Math.PI * 1.5; addBox(K.s, 0.008, 0.035, 0.01, 2.6 + Math.cos(a) * 0.16, 1.2 + Math.sin(a) * 0.16, 0.315, C.needle, 0, 0, a - Math.PI / 2); }
  addText(K.s, 'GALLONS', 0.035, 0, 0, C.needle, 0.004, mtx(2.6, 1.12, 0.315), 0.006);
  addCylinder(K.gl, 0.2, 0.2, 0.01, 20, 2.6, 1.2, 0.34, Math.PI / 2, 0, 0, C.glass); // cover glass sits proud of ticks, text and needle
  addBox(KNd.s, 0.012, 0.15, 0.006, 0, 0.065, 0, C.needle); addCylinder(KNd.s, 0.015, 0.015, 0.012, 8, 0, 0, 0, Math.PI / 2, 0, 0, C.needle);
  const needle = pivot(g, 'gauge', 2.6, 1.2, 0.322);
  needle.rotation.z = 0.6;
  emit(needle, KNd);
  const reelX = 3.25;
  addCylinder(K.s, 0.32, 0.32, 0.03, 18, reelX, 0.9, -0.2, 0, 0, Math.PI / 2, C.post); addCylinder(K.s, 0.32, 0.32, 0.03, 18, reelX + 0.35, 0.9, -0.2, 0, 0, Math.PI / 2, C.post);
  for (let i = 0; i < 4; i++) addTube(K.s, helixPts(reelX + 0.03, 0.9, -0.2, 0.17 + i * 0.03, 0.075, 4, 'x', 14), 0.017, C.hose, 60, 5);
  for (const s of [-1, 1]) addBox(K.s, 0.04, 0.9, 0.04, reelX + 0.17 + s * 0.2, 0.6, -0.2, C.post);
  const holster = [2.6, 0.9, 0.32];
  addBox(K.s, 0.12, 0.2, 0.1, holster[0] + 0.3, holster[1], holster[2], shade(C.pump, -0.3));
  if (p.hoseOut) { addTube(K.s, [[reelX, 0.6, 0.05], [3.0, 0.2, 0.6], [2.4, 0.18, 1.6], [1.6, 0.18, 2.1]], 0.02, C.hose, 30, 6); addCylinder(KN.m, 0.03, 0.03, 0.25, 8, 1.45, 0.2, 2.15, 0, 0, Math.PI / 2, C.brass); addBox(KN.s, 0.12, 0.06, 0.04, 1.5, 0.27, 2.15, C.hose); }
  else { addTube(K.s, [[reelX, 0.6, 0.05], [3.2, 0.5, 0.35], [2.95, 0.75, 0.4]], 0.02, C.hose, 14, 6); addCylinder(KN.m, 0.03, 0.03, 0.22, 8, holster[0] + 0.3, holster[1] + 0.05, holster[2] + 0.04, 0, 0, 0, C.brass); addBox(KN.s, 0.05, 0.12, 0.1, holster[0] + 0.3, holster[1] + 0.2, holster[2] + 0.05, C.hose); }
  emit(g, KN);
  // cage
  const gateW = 1.0;
  if (p.enclosureType === 'In a cage') {
    for (const [x, z] of [[cx0, cz0], [cx1, cz0], [cx0, cz1], [cx1, cz1], [cx0 + gateW, cz1]]) addCylinder(K.m, 0.035, 0.035, CH, 8, x, 0.15 + CH / 2, z, 0, 0, 0, C.post);
    for (const y of [0.25, CH + 0.12]) { addWire(K.m, [cx0, y, cz0], [cx1, y, cz0], C.post, 0.022, 6); addWire(K.m, [cx0, y, cz0], [cx0, y, cz1], C.post, 0.022, 6); addWire(K.m, [cx1, y, cz0], [cx1, y, cz1], C.post, 0.022, 6); addWire(K.m, [cx0 + gateW, y, cz1], [cx1, y, cz1], C.post, 0.022, 6); }
    addBox(K.m, cx1 - cx0, 0.03, cz1 - cz0, (cx0 + cx1) / 2, CH + 0.15, (cz0 + cz1) / 2, C.post);
    diamondMesh(K.m, cx0, cx1, 0.25, CH + 0.12, 0.14, 0.005, C.chain, mtx(0, 0, cz0));
    diamondMesh(K.m, cz0, cz1, 0.25, CH + 0.12, 0.14, 0.005, C.chain, mtx(cx0, 0, 0, 0, -Math.PI / 2, 0));
    diamondMesh(K.m, cz0, cz1, 0.25, CH + 0.12, 0.14, 0.005, C.chain, mtx(cx1, 0, 0, 0, -Math.PI / 2, 0));
    diamondMesh(K.m, cx0 + gateW, cx1, 0.25, CH + 0.12, 0.14, 0.005, C.chain, mtx(0, 0, cz1));
    // gate leaf (hinged at cx0)
    for (const [a, b] of [[[0, 0.1], [gateW, 0.1]], [[0, CH - 0.05], [gateW, CH - 0.05]], [[0, 0.1], [0, CH - 0.05]], [[gateW, 0.1], [gateW, CH - 0.05]], [[0, 0.1], [gateW, CH - 0.05]]]) addWire(KG.m, [a[0], a[1], 0], [b[0], b[1], 0], C.post, 0.02, 6);
    diamondMesh(KG.m, 0.02, gateW - 0.02, 0.12, CH - 0.07, 0.14, 0.005, C.chain, mtx());
    addBox(KG.m, 0.06, 0.08, 0.03, gateW - 0.04, 1.1, 0.04, C.brass); const sh = new THREE.TorusGeometry(0.025, 0.006, 4, 10, Math.PI); sh.translate(gateW - 0.04, 1.16, 0.04); KG.m.push({ g: sh, c: C.chain });
    addGeo(KG.s, box(0.6, 0.35, 0.01, gateW / 2, 1.5, 0.03), C.placard); addText(KG.s, 'NO SMOKING', 0.06, gateW / 2, 1.56, C.placardInk, 0.005, mtx(0, 0, 0.037), 0.011); addText(KG.s, 'FLAMMABLE GAS', 0.05, gateW / 2, 1.44, C.placardInk, 0.005, mtx(0, 0, 0.037), 0.009);
  }
  emit(pivot(g, 'cageGate', cx0, 0.15, cz1), KG);
  if (p.enclosureType !== 'In a cage') for (const x of [2.2, 3.0]) addCylinder(K.m, 0.03, 0.03, 2.3, 8, x, 0.15 + 1.15, cz1 + 0.04, 0, 0, 0, C.post); // sign posts when there is no cage to hang it on
  addGeo(K.s, box(0.9, 0.5, 0.01, 2.6, 1.95, cz1 + 0.04), C.placard);
  addText(K.s, 'FLAMMABLE GAS', 0.075, 2.6, 2.05, C.placardInk, 0.005, mtx(0, 0, cz1 + 0.047), 0.013);
  addText(K.s, 'NO SMOKING', 0.09, 2.6, 1.86, C.placardInk, 0.005, mtx(0, 0, cz1 + 0.047), 0.015);
  // crash bollards around tank + cage
  for (const [x, z] of [[-3.75, -2.3], [-3.75, 2.3], [3.75, -2.3], [3.75, 2.3], [tx + TL / 2 + 0.4, 1.0], [tx - TL / 2 - 0.4, 1.0], [cx0 - 0.25, 2.0], [cx1 + 0.05, 2.0]]) {
    addCylinder(KB.s, 0.09, 0.09, 1.07, 14, x, 0.15 + 0.535, z, 0, 0, 0, C.bollard);
    addLathe(KB.s, [[0, 0.1], [0.06, 0.085], [0.09, 0.04], [0.095, 0]], 14, C.cap, mtx(x, 1.2, z));
    for (const y of [0.85, 1.0]) addCylinder(KB.m, 0.095, 0.095, 0.05, 14, x, y, z, 0, 0, 0, C.post);
  }
  emit(g, KB);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Propane station',
  zones: {
    tank: '#f4f4f1', rust: '#8a4a22', saddle: '#b9b4a9', pad: '#c6c1b6', bollard: '#f2c400', cap: '#e0b300', chain: '#a6abb0', post: '#787d81', pump: '#c8201a',
    meterFace: '#f6f3e8', needle: '#111111', hose: '#141414', brass: '#c9a23a', placard: '#c8201a', placardInk: '#ffffff', valve: '#7d858c', glass: '#bfd9e0', ink: '#1d3a7a',
  },
  colorways: {
    'Midnight': { tank: '#d9dadc', pad: '#5a5c60', bollard: '#c0261e', cap: '#a01c16', pump: '#1c1d20', post: '#3a3d42', chain: '#4b5057' },
    'Route 66': { tank: '#f2ead2', pump: '#6cc6c0', bollard: '#f2c400', ink: '#9c3328' },
    'Fleet': { bollard: '#f2b705', pump: '#ff6a00', ink: '#2c2a28' },
  },
  colours: { tank: 'Tank', pump: 'Pump', bollard: 'Bollards' },
  settings: {
    tankSize: { type: 'choice', default: '3800 litres', options: ['1900 litres', '3800 litres'], label: 'Tank', affects: 'geometry', describe: 'How much it holds.' },
    enclosureType: { type: 'choice', default: 'In a cage', options: ['In a cage', 'In the open'], label: 'Pump', affects: 'geometry', describe: 'Whether the pump stands in a cage that is locked at night.' },
    tankWeathering: { type: 'range', default: 0.25, min: 0, max: 1, step: 0.05, label: 'Rust', affects: 'geometry', describe: 'From fresh paint to rusty seams.' },
    hoseOut: { type: 'toggle', default: false, label: 'Hose out', affects: 'geometry', describe: 'The hose lies on the ground, or hangs in its holder.' },
  },
  rig: {
    cageGate: { axis: 'y', range: [-110, 0], label: 'Gate', describe: 'The gate of the cage opens.' },
    gauge: { axis: 'z', range: [-270, 25], describe: 'The needle of its gauge turns.' },
  },
  lacks: (p) => (p.enclosureType === 'In a cage' ? [] : ['cageGate']),
  build,
});
