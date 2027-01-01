/*
 * The truck that moves trailers about the yard: a crew cab, a flat bed with sides that fold down and the plate of a
 * fifth wheel, a ball on its front bumper too, and a beacon on its roof.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { GEAR, addBar, addBlob, addBox, addCylinder, addExtrusion, addFender, addLathe, addLeafSpring, addPlate,
  addQuad, addTailLight, addTape, addText, addTire, addTube, addWire, diamondMesh, emit, kit, mtx, numberPlate,
  pivot, roundRect, shade, wallPanels, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KD = kit(), KB = kit(), KT = kit(), KX = kit(), KM = kit();
  const BW = 2.0, BL = 1.42, ROOF = 2.02, zFa = 2.05, zRa = -1.95, r = 0.4, tw = 0.26, zCabF = 1.45, zCabR = -0.95, DECK = 1.12;
  // chassis
  for (const s of [-1, 1]) addBox(K.s, 0.09, 0.22, 7.0, s * 0.45, 0.58, -0.45, C.black);
  for (const z of [2.6, 1.0, -0.6, -2.2, -3.6]) addBox(K.s, 0.9, 0.12, 0.08, 0, 0.58, z, C.black);
  addCylinder(K.s, 0.05, 0.05, 1.7, 10, 0, r, zRa, 0, 0, Math.PI / 2, C.black);
  addBlob(K.s, 0.17, 1, 0, r, zRa, C.black, 1, 0.9, 1.1);
  addCylinder(K.s, 0.05, 0.05, 1.6, 10, 0, r, zFa, 0, 0, Math.PI / 2, C.black);
  addCylinder(K.s, 0.04, 0.04, 3.6, 8, 0, 0.45, 0.05, Math.PI / 2, 0, 0, C.black);
  addExtrusion(K.s, roundRect(0.5, 0.35, 0.08), 0.9, C.black, mtx(-0.75, 0.62, -0.3));
  addTube(K.m, [[0.3, 0.45, 1.6], [0.35, 0.38, 0.5], [0.7, 0.36, -1.0], [0.9, 0.36, -3.0], [1.0, 0.38, -3.75]], 0.04, C.exhaust, 20, 8);
  for (const s of [-1, 1]) addLeafSpring(K, C, s * 0.45, r, zRa, 1.2, 0.5, 5);
  // wheels: the front ones steer, two on each side behind
  for (const [s, nm] of [[1, 'steerLeft'], [-1, 'steerRight']]) {
    const kw = kit(); addTire(kw, C, 0, 0, 0, r, tw, { side: s, nuts: 8, rimR: r * 0.55, brand: 'HAULER HD', lugs: 18 });
    emit(pivot(pivot(g, nm, s * 0.86, r, zFa), s > 0 ? 'wheelL' : 'wheelR'), kw);
  }
  const rear = kit();
  for (const s of [-1, 1]) for (const x of [0.82, 0.82 + tw + 0.03]) addTire(rear, C, s * x, 0, 0, r, tw, { nuts: 8, rimR: r * 0.55, brand: 'HAULER HD', lugs: 18 });
  emit(pivot(g, 'axle1', 0, r, zRa), rear);
  // front clip: hood + fenders, one smooth extruded side profile with a true wheel-arch cut
  const fc = new THREE.Shape(); fc.moveTo(zCabF, 0.45); fc.lineTo(1.53, 0.45); fc.absarc(zFa, 0.45, 0.52, Math.PI, 0, true); fc.lineTo(3.15, 0.45); fc.lineTo(3.2, 1.08); fc.lineTo(3.05, 1.32); fc.lineTo(zCabF, BL); fc.closePath();
  addExtrusion(K.s, fc, BW, C.paint, mtx(0, 0, 0, 0, -Math.PI / 2, 0), 0.03, 14);
  addBox(K.s, 1.5, 0.012, 1.3, 0, 1.39, 2.25, shade(C.paint, -0.06), -0.05, 0, 0);
  addBox(K.s, 1.55, 0.55, 0.05, 0, 0.9, 3.22, C.grille);
  for (let i = 0; i < 5; i++) addBox(K.m, 1.5, 0.03, 0.03, 0, 0.7 + i * 0.1, 3.25, C.chromeT);
  for (const s of [-1, 1]) { addBox(K.s, 0.32, 0.22, 0.05, s * 0.78, 1.0, 3.2, C.black); addExtrusion(K.gw, roundRect(0.28, 0.17, 0.05), 0.02, C.head, mtx(s * 0.78, 1.0, 3.235)); addBox(K.gw, 0.1, 0.05, 0.02, s * 0.92, 1.18, 3.15, C.amber); }
  // cab lower walls from panels around true door openings
  const CL = zCabR - zCabF, cz = (zCabF + zCabR) / 2, doorF = { a: 0.32, b: 1.38 }, doorR = { a: -0.88, b: 0.26 };
  for (const s of [-1, 1]) {
    const lops = [doorF, doorR].map(d => s > 0 ? { x0: d.a - cz, x1: d.b - cz, y0: 0.12, y1: BL - 0.45 } : { x0: -(d.b - cz), x1: -(d.a - cz), y0: 0.12, y1: BL - 0.45 });
    wallPanels(K.s, -CL, BL - 0.45, 0.04, lops, C.paint, mtx(s * BW / 2, 0.45, cz, 0, -s * Math.PI / 2, 0));
    // B/C pillars + rails
    for (const z of [0.29, zCabR + 0.03]) addBox(K.s, 0.06, ROOF - BL, 0.07, s * (BW / 2 - 0.05), (ROOF + BL) / 2, z, C.paint);
    addBar(K.s, [s * (BW / 2 - 0.05), BL, zCabF - 0.02], [s * (BW / 2 - 0.12), ROOF, 0.82], 0.06, 0.07, C.paint);
    addBox(K.s, 0.06, 0.06, 1.8, s * (BW / 2 - 0.1), ROOF - 0.02, -0.05, C.paint);
    addBox(K.s, 0.18, 0.1, 2.35, s * (BW / 2 + 0.06), 0.42, cz, C.black);
    // rear passenger doors (fixed leaves filling the shared openings); the driver's door is a part of its own
    const fillDoor = (list, gl, d, x) => { addBox(list, 0.05, BL - 0.47, d.b - d.a - 0.02, x, (0.57 + BL) / 2, (d.a + d.b) / 2, C.paint); addBox(gl, 0.01, ROOF - BL - 0.1, d.b - d.a - 0.12, x - s * 0.04, (ROOF + BL) / 2 - 0.02, (d.a + d.b) / 2, C.glassTint); addBox(K.m, 0.03, 0.03, 0.14, x + s * 0.03, BL - 0.15, d.a + 0.15, C.chromeT); };
    fillDoor(K.s, K.gl, doorR, s * (BW / 2 + 0.005));
    if (s < 0) fillDoor(K.s, K.gl, doorF, s * (BW / 2 + 0.005));
  }
  // driver door leaf: same doorF coordinates
  const dl = doorF.b - doorF.a;
  addBox(KD.s, 0.05, BL - 0.47, dl - 0.02, 0, (0.57 + BL) / 2, -dl / 2, C.paint);
  addBox(KD.gl, 0.01, ROOF - BL - 0.1, dl - 0.12, -0.04, (ROOF + BL) / 2 - 0.02, -dl / 2 - 0.02, C.glassTint);
  addBar(KD.s, [0, BL, -dl + 0.03], [0, ROOF - 0.05, -dl + 0.05], 0.05, 0.05, C.paint);
  addBox(KD.s, 0.04, 0.5, dl - 0.15, -0.03, 1.0, -dl / 2, C.interior);
  addBox(KD.m, 0.03, 0.03, 0.14, 0.03, BL - 0.15, -dl + 0.15, C.chromeT);
  addText(KD.s, p.fleetNumber, 0.12, 0, 0, C.fleetInk, 0.006, mtx(0.03, 1.08, -dl / 2, 0, Math.PI / 2, 0), 0.02);
  { // driver-side tow mirror is door-mounted (swings with the door): bracket on the door's top edge, twin arms, housing, rearward glass
    const ox = BW / 2 + 0.005, oz = doorF.b, mx = BW / 2 + 0.36 - ox, z0 = 1.28 - oz;
    addBox(KD.s, 0.05, 0.16, 0.07, 0, 1.46, -0.05, C.black);
    addWire(KD.s, [-0.005, 1.4, 1.38 - oz], [BW / 2 + 0.27 - ox, 1.52, 1.31 - oz], C.black, 0.018, 6);
    addWire(KD.s, [-0.005, 1.52, 1.35 - oz], [BW / 2 + 0.27 - ox, 1.7, 1.31 - oz], C.black, 0.018, 6);
    addBox(KD.s, 0.24, 0.42, 0.07, mx, 1.64, z0, C.black);
    addBox(KD.gl, 0.2, 0.36, 0.01, mx, 1.64, z0 - 0.04, C.chromeT);
  }
  emit(pivot(g, 'driverDoor', BW / 2 + 0.005, 0, doorF.b), KD);
  // greenhouse: windshield, roof, back wall with rear window (true opening)
  addQuad(K.gl, [-BW / 2 + 0.06, BL, zCabF - 0.03], [BW / 2 - 0.06, BL, zCabF - 0.03], [BW / 2 - 0.12, ROOF - 0.03, 0.84], [-BW / 2 + 0.12, ROOF - 0.03, 0.84], C.glassTint);
  addExtrusion(K.s, roundRect(BW - 0.12, 0.08, 0.035), 1.82, C.paint, mtx(0, ROOF, -0.06));
  addBox(K.s, BW - 0.2, 0.012, 1.75, 0, ROOF - 0.045, -0.06, C.interior);
  wallPanels(K.s, BW, ROOF - 0.45, 0.04, [{ x0: -0.6, x1: 0.6, y0: BL - 0.4, y1: ROOF - 0.55 }], C.paint, mtx(0, 0.45, zCabR, 0, 0, 0));
  addBox(K.gl, 1.2, ROOF - BL - 0.15, 0.01, 0, (ROOF + BL) / 2 - 0.05, zCabR - 0.01, C.glassTint);
  addBox(K.s, BW - 0.06, 0.04, -CL, 0, 0.6, cz, C.interior);
  // interior: dash, wheel, buckets, bench
  addBox(K.s, BW - 0.1, 0.25, 0.35, 0, BL - 0.08, zCabF - 0.2, C.dash);
  const sw = new THREE.TorusGeometry(0.19, 0.025, 6, 18); sw.rotateX(-0.45); sw.translate(0.45, BL + 0.05, zCabF - 0.5); K.s.push({ g: sw, c: C.black });
  addWire(K.s, [0.45, BL - 0.02, zCabF - 0.3], [0.45, BL + 0.05, zCabF - 0.5], C.black, 0.03, 6);
  for (const x of [-0.45, 0.45]) { addBox(K.s, 0.55, 0.14, 0.55, x, 0.98, 0.65, C.seat); addBox(K.s, 0.55, 0.65, 0.12, x, 1.35, 0.35, C.seat, -0.15, 0, 0); addBox(K.s, 0.32, 0.16, 0.1, x, 1.75, 0.3, C.seat); }
  addBox(K.s, BW - 0.15, 0.14, 0.5, 0, 0.98, -0.55, C.seat); addBox(K.s, BW - 0.15, 0.6, 0.12, 0, 1.32, -0.83, C.seat, -0.1, 0, 0);
  addBox(K.s, 0.4, 0.3, 1.2, 0, 0.8, 0.0, C.interior);
  // mirrors (extended towing heads)
  {   // (the driver's hangs on the door)
    const s = -1;
    const mx = s * (BW / 2 + 0.36);                                                          // mirror head stands off the door on twin tow-arms
    addWire(KM.s, [s * (BW / 2), 1.5, 1.38], [s * (BW / 2 + 0.27), 1.56, 1.31], C.black, 0.018, 6);
    addWire(KM.s, [s * (BW / 2), 1.76, 1.33], [s * (BW / 2 + 0.27), 1.72, 1.31], C.black, 0.018, 6);
    addBox(KM.s, 0.24, 0.42, 0.07, mx, 1.64, 1.28, C.black);                                 // housing
    addBox(KM.gl, 0.2, 0.36, 0.01, mx, 1.64, 1.28 - 0.04, C.chromeT);                         // glass faces rearward (-Z)
  }
  emit(g, KM);
  // roof beacon bar with a reflector that turns
  addBox(K.s, 1.25, 0.06, 0.25, 0, ROOF + 0.07, 0.25, C.black);
  for (const s of [-1, 1]) addExtrusion(K.gw, roundRect(0.38, 0.12, 0.05), 0.2, C.beaconAmber, mtx(s * 0.38, ROOF + 0.16, 0.25), 0.01);
  addCylinder(K.gl, 0.12, 0.12, 0.16, 14, 0, ROOF + 0.18, 0.25, 0, 0, 0, C.beaconAmber);
  const kb = kit(); addBox(kb.gw, 0.18, 0.1, 0.02, 0, 0, 0.02, C.beaconAmber); addCylinder(kb.m, 0.04, 0.04, 0.12, 8, 0, 0, 0, 0, 0, 0, C.chromeT);
  emit(pivot(g, 'beacon', 0, ROOF + 0.18, 0.25), kb);
  // push bumper + auxiliary front receiver hitch + tow hooks
  addBox(K.s, 2.1, 0.3, 0.18, 0, 0.62, 3.33, C.bumper);
  for (const s of [-1, 1]) { addTube(K.s, [[s * 0.55, 0.75, 3.38], [s * 0.55, 1.15, 3.42], [s * 0.3, 1.25, 3.42]], 0.035, C.bumper, 10, 8); addTube(K.s, [[s * 0.95, 0.47, 3.3], [s * 1.0, 0.42, 3.42], [s * 0.95, 0.38, 3.38]], 0.02, C.lamp, 8, 5); }
  addWire(K.s, [-0.3, 1.25, 3.42], [0.3, 1.25, 3.42], C.bumper, 0.035, 8);
  addBox(K.s, 0.08, 0.08, 0.3, 0, 0.55, 3.52, C.black); addBox(K.m, 0.06, 0.06, 0.28, 0, 0.52, 3.72, C.chromeT); addBox(K.m, 0.06, 0.1, 0.12, 0, 0.56, 3.88, C.chromeT); addBlob(K.m, 0.05, 1, 0, 0.66, 3.88, C.chromeT);
  // bed
  const bz0 = -1.05, bz1 = -3.95, BLn = bz0 - bz1, bzc = (bz0 + bz1) / 2, BWd = 2.4;
  if (p.bedType === 'Flat, with sides') {
    addBox(K.s, BWd, 0.12, BLn, 0, DECK - 0.06, bzc, C.black);
    addBox(K.m, BWd, 0.008, BLn, 0, DECK + 0.004, bzc, C.deck);
    for (let x = -BWd / 2 + 0.1; x < BWd / 2; x += 0.16) for (let z = bz1 + 0.1; z < bz0; z += 0.16) addBox(K.m, 0.035, 0.006, 0.012, x + ((Math.round(z * 6.25) % 2) * 0.08), DECK + 0.01, z, shade(C.deck, 0.18), 0, Math.PI / 4, 0);
    // fold-down steel sides: hinged at the deck edge, fold outward (truck left = +X)
    for (const [k, s, nm] of [[kit(), 1, 'sideLeft'], [kit(), -1, 'sideRight']]) {
      addBox(k.s, 0.04, 0.3, BLn, -s * 0.02, 0.15, 0, C.deck);
      addBox(k.m, 0.07, 0.035, BLn, -s * 0.02, 0.31, 0, C.chromeT);
      for (let z = -BLn / 2 + 0.3; z < BLn / 2; z += 0.9) addBox(k.m, 0.03, 0.12, 0.05, s * 0.02, 0.2, z, C.black);
      for (let z = -BLn / 2 + 0.2; z < BLn / 2; z += 0.5) addBox(k.s, 0.012, 0.18, 0.04, -s * 0.045, 0.15, z, shade(C.deck, 0.15));
      emit(pivot(g, nm, s * BWd / 2, DECK, bzc), k);
    }
    addBox(KT.s, BWd - 0.08, 0.3, 0.04, 0, 0.15, 0, C.deck);
    addBox(KT.m, 0.2, 0.04, 0.03, 0, 0.25, -0.03, C.chromeT);
    // headache rack
    for (const s of [-1, 1]) addBox(K.s, 0.08, 0.95, 0.08, s * (BWd / 2 - 0.1), DECK + 0.47, bz0 - 0.05, C.rack);
    addBox(K.s, BWd - 0.12, 0.08, 0.08, 0, DECK + 0.95, bz0 - 0.05, C.rack);
    diamondMesh(K.m, -BWd / 2 + 0.14, BWd / 2 - 0.14, DECK + 0.05, DECK + 0.9, 0.1, 0.006, C.rack, mtx(0, 0, bz0 - 0.05));
    // recessed gooseneck ball + fifth-wheel plate on rails
    addCylinder(K.s, 0.12, 0.12, 0.012, 16, 0, DECK + 0.006, -1.75, 0, 0, 0, C.black);
    addLathe(K.m, [[0, 0.1], [0.04, 0.095], [0.058, 0.06], [0.058, 0.02], [0.03, 0.0]], 12, C.chromeT, mtx(0, DECK, -1.75));
    for (const s of [-1, 1]) addBox(K.s, 0.08, 0.06, 0.9, s * 0.45, DECK + 0.03, -2.35, C.black);
    const fw = new THREE.Shape(); fw.absarc(0, 0, 0.55, -Math.PI * 0.3, Math.PI * 1.3, false); fw.lineTo(-0.1, -0.2); fw.lineTo(-0.06, 0.2); fw.lineTo(0.06, 0.2); fw.lineTo(0.1, -0.2); fw.closePath();
    addExtrusion(K.s, fw, 0.06, C.black, mtx(0, DECK + 0.32, -2.35, -Math.PI / 2, 0, 0), 0.01, 20);
    for (const s of [-1, 1]) addBox(K.s, 0.1, 0.22, 0.4, s * 0.4, DECK + 0.17, -2.35, C.black);
    // underbody toolboxes, one with a door that opens
    for (const s of [-1, 1]) { addBox(K.s, 0.3, 0.42, 1.0, s * 1.05, DECK - 0.33, -3.1, C.toolbox); if (s > 0) addBox(K.m, 0.01, 0.38, 0.96, s * 1.205, DECK - 0.33, -3.1, shade(C.toolbox, 0.1)); }
    addBox(KX.m, 0.012, 0.38, 0.96, 0, 0, -0.48, shade(C.toolbox, 0.1)); addBox(KX.m, 0.02, 0.03, 0.15, -0.015, 0.12, -0.85, C.chromeT);
    emit(pivot(g, 'toolbox', -1.205, DECK - 0.33, -2.62), KX);
  } else {
    addBox(K.s, BWd - 0.3, 0.06, BLn, 0, DECK - 0.15, bzc, C.black);
    for (const s of [-1, 1]) { addBox(K.s, 0.06, 0.55, BLn, s * (BWd / 2 - 0.18), DECK + 0.1, bzc, C.paint); addFender(K.s, s * 1.1, r, zRa, r + 0.02, 0.3, C.paint, { skirt: 0.04 }); }
    addBox(K.s, BWd - 0.36, 0.55, 0.06, 0, DECK + 0.1, bz0, C.paint);
    addBox(KT.s, BWd - 0.4, 0.55, 0.06, 0, 0.275, 0, C.paint); addBox(KT.m, 0.25, 0.06, 0.02, 0, 0.42, -0.04, C.chromeT);
  }
  emit(pivot(g, 'tailgate', 0, p.bedType === 'Flat, with sides' ? DECK : DECK - 0.17, bz1 + 0.02), KT);
  // rear bumper, receiver, plate, lights, mud flaps
  addBox(K.s, BWd, 0.16, 0.12, 0, 0.62, bz1 - 0.05, C.bumper);
  addBox(K.s, 0.08, 0.08, 0.25, 0, 0.55, bz1 - 0.2, C.black);
  for (const s of [-1, 1]) { addTailLight(K, C, s * 0.95, DECK - 0.15, bz1 - 0.01); addBox(K.s, 0.4, 0.4, 0.012, s * 0.95, 0.38, zRa - 0.6, C.black); }
  addPlate(K, C, 0, 0.82, bz1 - 0.04, p.plateText);
  addTape(K, C, [-BWd / 2 + 0.1, 0.62, bz1 - 0.115], [BWd / 2 - 0.1, 0.62, bz1 - 0.115]);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Yard truck',
  zones: {
    ...GEAR, paint: '#f2f2ee', black: '#18191b', grille: '#26272a', chromeT: '#cfd3d7', glassTint: '#6f8a99', seat: '#3b3d40', dash: '#2a2b2e', head: '#fffbe8',
    beaconAmber: '#ffaa00', bumper: '#202124', deck: '#b8bdc3', rack: '#2a2c30', toolbox: '#c4c8cd', exhaust: '#cfd6dc', interior: '#6c6f73', fleetInk: '#d23a12',
  },
  colorways: {
    'Midnight': { paint: '#1c1d20', bumper: '#111113', deck: '#4b5057', rack: '#141416', fleetInk: '#c0261e', rim: '#2a2b2e', toolbox: '#3a3d42' },
    'Route 66': { paint: '#6cc6c0', bumper: '#d8dde2', deck: '#c88a3c', fleetInk: '#9c3328', rim: '#f2ead2' },
    'Fleet': { paint: '#f4f4f0', bumper: '#2c2a28', fleetInk: '#ff6a00', rack: '#f2b705' },
  },
  colours: { paint: 'Paint', bumper: 'Bumpers' },
  settings: {
    bedType: { type: 'choice', default: 'Flat, with sides', options: ['Flat, with sides', 'Pickup'], label: 'Bed', affects: 'geometry', describe: 'A flat bed with sides that fold down, or the bed of a pickup.' },
    fleetNumber: { type: 'text', default: 'YARD 07', label: 'Lettering', affects: 'geometry', describe: 'What stands on its door (letters, figures and dashes).' },
    plateText: numberPlate('SHNT 07'),
  },
  rig: {
    wheels: { axis: 'x', range: [-360, 360], driver: 'roll', gain: 143.3, nodes: ['wheelL', 'wheelR', 'axle1'], describe: 'Its wheels turn as it drives.' },
    steering: { axis: 'y', range: [-30, 30], driver: 'steer', nodes: ['steerLeft', 'steerRight'], describe: 'Its front wheels steer.' },
    driverDoor: { axis: 'y', range: [-70, 0], describe: "The driver's door opens." },
    tailgate: { axis: 'x', range: [-90, 0], describe: 'Its tailgate comes down.' },
    sides: { axis: 'z', range: [0, 88], nodes: ['sideLeft', 'sideRight'], ratio: { sideLeft: -1 }, describe: 'The sides of its bed fold down.' },
    toolbox: { axis: 'y', range: [0, 95], describe: 'The door of its toolbox opens.' },
    beacon: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3, describe: 'The beacon on its roof turns.' },
  },
  lacks: (p) => (p.bedType === 'Pickup' ? ['sides', 'toolbox'] : []),
  build,
});
