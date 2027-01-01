/*
 * A bed on wheels under a shell like a drop: inside a mattress and a shelf, at the back a kitchen under a lid that
 * stands open on gas struts.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { GEAR, PRICE_TAG, addBar, addBox, addCoupler, addCylinder, addExtrusion, addFender, addJack, addMarker,
  addPlate, addQuad, addTailLight, addTelescope, addTire, addTube, addWire, box, emit, helixPts, kit, mtx,
  numberPlate, pivot, roundRect, shade, shiftKit, stepsOf, wheelsOf, depot } from './kit.mjs';

/** the outline that every part of the shell shares ([z, y]; its nose at +z) */
function outlineShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.45, 0); s.lineTo(1.2, 0);
  s.bezierCurveTo(1.55, 0, 1.62, 0.5, 1.25, 0.92);
  s.bezierCurveTo(0.9, 1.26, 0.15, 1.3, -0.4, 1.2);
  s.bezierCurveTo(-1.0, 1.08, -1.45, 0.68, -1.45, 0.3);
  s.lineTo(-1.45, 0);
  return s;
}
const DOOR = { z0: 0.1, z1: 0.75, y0: 0.3, y1: 1.02, port: { z: 0.42, y: 0.78, r: 0.12 } };
const doorShape = () => roundRect(DOOR.z1 - DOOR.z0, DOOR.y1 - DOOR.y0, 0.12);

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KH = kit(), KD = kit(), KR = kit(), tyres = kit();
  const lift = p.chassisLift === 'High', r = lift ? 0.42 : 0.34, tw = lift ? 0.27 : 0.2, BY = lift ? 0.78 : 0.56, W = 1.52, half = W / 2 + 0.2;
  const shape = outlineShape();
  const pts = shape.getSpacedPoints(stepsOf(90, 28)).map(v => [v.x, v.y]);
  // chassis
  for (const s of [-1, 1]) addBox(K.s, 0.08, 0.12, 3.0, s * 0.55, BY - 0.07, -0.1, C.frame);
  for (let z = -1.4; z <= 1.3; z += 0.45) addBox(K.s, 1.18, 0.06, 0.05, 0, BY - 0.06, z, C.frame);
  addBox(K.s, W, 0.03, 2.9, 0, BY, -0.1, C.interior);
  // independent trailing arms + coil-over shocks
  for (const s of [-1, 1]) {
    addBar(K.s, [s * 0.55, BY - 0.12, 0.55], [s * (half - 0.2), r, -0.05], 0.07, 0.09, C.frame);
    addCylinder(K.s, 0.035, 0.035, 0.3, 8, s * (half - 0.25), (BY + r) / 2 + 0.05, 0.05, 0, 0, 0, C.slider);
    addTube(K.s, helixPts(s * (half - 0.25), r + 0.1, 0.05, 0.055, 0.035, 6, 'y', 8), 0.009, C.hook, 50, 4);
    addTire(tyres, C, s * half, 0, 0, r, tw, { lugs: 20, rimR: r * 0.55, paintRim: true, rimHex: C.rim, brand: 'MUDTRAK' });
    // flared arch fender
    addFender(K.s, s * half, r, -0.05, r, tw + 0.1, C.slider, { skirt: 0.05 });
  }
  emit(pivot(g, 'axle1', 0, r, -0.05), tyres);
  // shell band (exact-vertex quads between L/R copies of the shared outline), split at hatch
  const hatchStart = pts.findIndex(([z, y]) => z < -0.39 && y > 1.1);
  const lo = (y) => (y < 0.28 ? C.shellB : C.shellA);
  for (let i = 0; i < pts.length - 1; i++) {
    const [z0, y0] = pts[i], [z1, y1] = pts[i + 1];
    if (y0 < 0.001 && y1 < 0.001) continue;
    const target = i >= hatchStart && z0 > -1.449 ? KH.s : K.s;
    addQuad(target, [-W / 2, BY + y0, z0], [W / 2, BY + y0, z0], [W / 2, BY + y1, z1], [-W / 2, BY + y1, z1], lo((y0 + y1) / 2), 0.03);
    if (target === K.s) addQuad(K.s, [-W / 2 + 0.03, BY + y0 - 0.03, z0 - Math.sign(z0) * 0.01], [W / 2 - 0.03, BY + y0 - 0.03, z0 - Math.sign(z0) * 0.01], [W / 2 - 0.03, BY + y1 - 0.03, z1 - Math.sign(z1) * 0.01], [-W / 2 + 0.03, BY + y1 - 0.03, z1 - Math.sign(z1) * 0.01], C.interior);
  }
  // side panels with true cut-outs (door shape is shared with the door leaf)
  for (const s of [-1, 1]) {
    const sp = outlineShape();
    if (s < 0) { const h = new THREE.Path(); const d = doorShape(); d.getPoints(8).forEach((v, i) => { const x = v.x + (DOOR.z0 + DOOR.z1) / 2, y = v.y + (DOOR.y0 + DOOR.y1) / 2; i ? h.lineTo(x, y) : h.moveTo(x, y); }); sp.holes.push(h); }
    else { const h = new THREE.Path(); h.absarc(0.6, 0.72, 0.16, 0, Math.PI * 2, true); sp.holes.push(h); addCylinder(K.gl, 0.16, 0.16, 0.01, 20, s * W / 2, BY + 0.72, 0.6, 0, 0, Math.PI / 2, C.glassTint); const ring = new THREE.TorusGeometry(0.17, 0.018, 5, 20); ring.rotateY(Math.PI / 2); ring.translate(s * (W / 2 + 0.02), BY + 0.72, 0.6); K.m.push({ g: ring, c: C.trimAl }); }
    addExtrusion(K.s, sp, 0.03, C.shellA, mtx(s * (W / 2 + 0.015), BY, 0, 0, -Math.PI / 2, 0), 0, 18);
    const belt = new THREE.Shape(); belt.moveTo(-1.45, 0); belt.lineTo(1.25, 0); belt.quadraticCurveTo(1.42, 0.05, 1.46, 0.28); belt.lineTo(-1.45, 0.28); belt.closePath();
    if (s > 0) addExtrusion(K.s, belt, 0.012, C.shellB, mtx(s * (W / 2 + 0.036), BY, 0, 0, -Math.PI / 2, 0), 0, 8);
    else { for (const [a, b] of [[-1.45, DOOR.z0 - 0.02], [DOOR.z1 + 0.02, 1.25]]) addBox(K.s, 0.012, 0.28, b - a, s * (W / 2 + 0.036), BY + 0.14, (a + b) / 2, C.shellB); }
    // aluminium edge trim following the outline
    addTube(K.m, pts.filter((_, i) => i % 3 === 0).map(([z, y]) => [s * (W / 2 + 0.035), BY + y, z]), 0.014, C.trimAl, 90, 4);
    // tubular exo rock sliders
    addTube(K.s, [[s * (W / 2 + 0.06), BY - 0.06, 1.25], [s * (W / 2 + 0.12), BY - 0.12, 0.95], [s * (W / 2 + 0.12), BY - 0.12, 0.55], [s * (W / 2 + 0.02), BY - 0.1, 0.45]], 0.03, C.slider, 16, 8);
    addTube(K.s, [[s * (W / 2 + 0.02), BY - 0.1, -0.6], [s * (W / 2 + 0.12), BY - 0.12, -0.7], [s * (W / 2 + 0.12), BY - 0.12, -1.2], [s * (W / 2 + 0.06), BY - 0.06, -1.45]], 0.03, C.slider, 16, 8);
    for (const z of [0.85, -1.0]) addWire(K.s, [s * 0.55, BY - 0.1, z], [s * (W / 2 + 0.16), BY - 0.12, z], C.slider, 0.025, 6);
    addMarker(K, C, s * (W / 2 + 0.04), BY + 0.15, 1.3, C.amber, s * Math.PI / 2);
    addMarker(K, C, s * (W / 2 + 0.04), BY + 0.15, -1.42, C.lamp, s * Math.PI / 2);
  }
  // interior: mattress, cabinet, reading light
  addBox(K.s, W - 0.08, 0.16, 1.9, 0, BY + 0.1, 0.45, C.mattress);
  addBox(K.s, W - 0.1, 0.26, 0.26, 0, BY + 0.62, 1.1, C.galley, -0.6, 0, 0); // overhead cabinet kept inside the ceiling line
  // galley bulkhead + counter + stove + boards + drawers (revealed by the hatch)
  addBox(K.s, W - 0.06, 1.05, 0.03, 0, BY + 0.55, -0.5, C.galley);
  addBox(K.s, W - 0.06, 0.04, 0.85, 0, BY + 0.55, -0.98, C.counter);
  addBox(K.s, W - 0.06, 0.03, 0.6, 0, BY + 0.95, -0.85, C.galley);
  for (let i = 0; i < 3; i++) { addBox(K.s, 0.42, 0.22, 0.02, -0.5 + i * 0.5, BY + 0.28, -1.38, shade(C.galley, -0.08)); addBox(K.m, 0.12, 0.02, 0.03, -0.5 + i * 0.5, BY + 0.34, -1.4, C.trimAl); }
  addBox(K.s, 0.5, 0.06, 0.32, -0.35, BY + 0.6, -1.0, C.stove);
  for (const dx of [-0.12, 0.12]) { const t = new THREE.TorusGeometry(0.055, 0.008, 4, 12); t.rotateX(Math.PI / 2); t.translate(-0.35 + dx, BY + 0.635, -1.0); K.s.push({ g: t, c: C.chain }); addCylinder(K.gw, 0.035, 0.035, 0.01, 10, -0.35 + dx, BY + 0.637, -1.0, 0, 0, 0, C.flame); }
  addBox(K.s, 0.38, 0.025, 0.28, 0.3, BY + 0.585, -1.0, shade(C.galley, 0.25));
  addBox(K.s, 0.24, 0.02, 0.18, 0.32, BY + 0.6, -1.0, shade(C.galley, 0.35), 0, 0.2, 0);
  addCylinder(K.s, 0.06, 0.06, 0.3, 10, 0.55, BY + 1.12, -0.85, 0, 0, 0, C.board);
  addBox(K.gw, W - 0.2, 0.02, 0.03, 0, BY + 1.02, -1.12, C.galleyLight);
  // hatch (shell strip split from the band at the same vertices) + gas struts
  const hz = -0.4, hy = BY + 1.2;
  for (const s of [-1, 1]) { addBar(KH.m, [s * (W / 2 - 0.05), BY + 0.8, -1.1], [s * (W / 2 - 0.05), BY + 0.3, -1.38], 0.02, 0.02, C.chain); addBox(KH.s, 0.035, 0.012, 0.6, s * (W / 2 + 0.01), BY + 0.75, -1.15, C.trimAl, -1.1, 0, 0); }
  addBox(KH.m, 0.25, 0.03, 0.04, 0, BY + 0.52, -1.455, C.trimAl); // hatch pull handle, on the hatch skin
  addTailLight(K, C, -0.5, BY + 0.35, -1.48);   // lamps live on the fixed body, not the lifting hatch
  addTailLight(K, C, 0.5, BY + 0.35, -1.48);
  shiftKit(KH, 0, hy, hz);
  const hp = pivot(g, 'hatch', 0, hy, hz);
  // the gas struts, from the wall of the kitchen to the lid
  const at = pts.slice(hatchStart).reduce((q, w) => (Math.abs(w[0] + 0.7) < Math.abs(q[0] + 0.7) ? w : q)), low = 0.72, zs = -0.95;
  for (const s of [-1, 1]) addTelescope(g, hp, `strut${s}`, [s * (W / 2 - 0.05), BY + low, zs], [s * (W / 2 - 0.05), BY + at[1] - 0.04 - hy, at[0] - hz], [0, at[1] - 0.04 - low, at[0] - zs], 0.45, 0.014, [C.slider, C.chain]);
  emit(hp, KH);
  // side door leaf built from the SAME door shape + same porthole circle
  const ds = doorShape(); const ph = new THREE.Path(); ph.absarc(DOOR.port.z - (DOOR.z0 + DOOR.z1) / 2, DOOR.port.y - (DOOR.y0 + DOOR.y1) / 2, DOOR.port.r, 0, Math.PI * 2, true); ds.holes.push(ph);
  const dcz = (DOOR.z0 + DOOR.z1) / 2, dcy = (DOOR.y0 + DOOR.y1) / 2;
  addExtrusion(KD.s, ds, 0.035, C.shellA, mtx(-W / 2 - 0.02, BY + dcy, dcz, 0, -Math.PI / 2, 0), 0, 6);
  addCylinder(KD.gl, DOOR.port.r, DOOR.port.r, 0.01, 18, -W / 2 - 0.02, BY + DOOR.port.y, DOOR.port.z, 0, 0, Math.PI / 2, C.glassTint);
  const pr = new THREE.TorusGeometry(DOOR.port.r + 0.01, 0.016, 5, 18); pr.rotateY(Math.PI / 2); pr.translate(-W / 2 - 0.04, BY + DOOR.port.y, DOOR.port.z); KD.m.push({ g: pr, c: C.trimAl });
  addBox(KD.m, 0.04, 0.03, 0.1, -W / 2 - 0.05, BY + 0.62, DOOR.z0 + 0.08, C.trimAl);
  shiftKit(KD, -W / 2 - 0.02, BY, DOOR.z1);
  emit(pivot(g, 'door', -W / 2 - 0.02, BY, DOOR.z1), KD);
  // roof rack, recovery boards, optional roof tent
  const topY = BY + 1.3;
  for (const s of [-1, 1]) addTube(KR.s, [[s * 0.66, topY - 0.06, 0.75], [s * 0.66, topY + 0.06, 0.6], [s * 0.66, topY + 0.07, -0.3], [s * 0.66, topY - 0.03, -0.45]], 0.018, C.rack, 16, 6);
  for (const z of [0.55, 0.15, -0.25]) addWire(KR.s, [-0.66, topY + 0.07, z], [0.66, topY + 0.07, z], C.rack, 0.016, 6);
  if (p.roofTentAttached) {
    addExtrusion(KR.s, roundRect(1.36, 0.22, 0.08), 1.0, C.tent, mtx(0, topY + 0.2, 0.15), 0.01);
    addBox(KR.s, 1.3, 0.02, 0.96, 0, topY + 0.32, 0.15, shade(C.tent, -0.25));
  } else {
    for (const s of [-1, 1]) {
      addBox(KR.s, 0.32, 0.03, 1.05, s * 0.3, topY + 0.1, 0.15, C.board);
      for (let i = 0; i < 9; i++) for (const dx of [-0.08, 0.08]) addBox(KR.s, 0.05, 0.02, 0.02, s * 0.3 + dx, topY + 0.125, -0.3 + i * 0.11, shade(C.board, -0.15), 0, Math.PI / 4, 0);
    }
    addTube(KR.s, [[-0.62, topY + 0.13, 0.4], [0, topY + 0.15, 0.4], [0.62, topY + 0.13, 0.4]], 0.012, C.hook, 6, 4);
  }
  emit(g, KR);
  // tongue, front box, spare, coupler, jack
  const tz = 2.9, ty = lift ? 0.55 : 0.45;
  for (const s of [-1, 1]) addBar(K.s, [s * 0.55, BY - 0.07, 1.2], [s * 0.04, ty, tz - 0.15], 0.08, 0.08, C.frame);
  addExtrusion(K.s, roundRect(0.9, 0.4, 0.05), 0.42, C.slider, mtx(0, BY + 0.12, 1.68), 0.01);
  addBox(K.m, 0.12, 0.03, 0.03, 0, BY + 0.2, 1.9, C.trimAl);
  const spare = (m) => { const tmp = kit(); addTire(tmp, C, 0, 0, 0, r, tw, { lugs: 20, rimR: r * 0.55, paintRim: true, rimHex: C.rim, lettering: false }); for (const l of Object.keys(tmp)) for (const q of tmp[l]) { q.g.applyMatrix4(m); K[l].push(q); } };
  if (p.spareTireMount === 'In front') {
    addBox(K.s, 0.9, 0.03, 0.42, 0, ty + 0.1, 2.25, C.rack);
    for (const s of [-1, 1]) { addWire(K.s, [s * 0.45, ty + 0.1, 2.05], [s * 0.45, ty + 0.3, 2.05], C.rack, 0.012, 5); addWire(K.s, [s * 0.45, ty + 0.1, 2.45], [s * 0.45, ty + 0.3, 2.45], C.rack, 0.012, 5); addWire(K.s, [s * 0.45, ty + 0.3, 2.05], [s * 0.45, ty + 0.3, 2.45], C.rack, 0.012, 5); }
    spare(mtx(0, ty + 0.12 + r, 2.25, 0, Math.PI / 2, 0));
    addWire(K.s, [0, ty + 0.12, 2.25], [0, ty + 0.12 + r, 2.25], C.rack, 0.02, 6);
  } else {
    addBox(K.s, W + 0.1, 0.1, 0.1, 0, BY - 0.15, -1.55, C.slider);
    spare(mtx(0, BY + 0.25, -1.68, 0, Math.PI / 2, 0));
    addBox(K.s, 0.1, 0.1, 0.18, 0, BY + 0.25, -1.56, C.slider);
  }
  addCoupler(K, C, tz, ty, { jackX: 0.24, jackZ: 1.98 });
  addJack(K, C, 0.24, 1.98, ty + 0.05, { foot: 'pad', label: p.priceTag && 'SHOW UNIT' });
  addPlate(K, C, 0.0, BY - 0.04, -1.5, p.plateText);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Teardrop camper',
  zones: {
    ...GEAR, shellA: '#e9e2cf', shellB: '#2f6f73', trimAl: '#c7ccd1', frame: '#1c1d20', slider: '#26282b', galley: '#c08a4e', counter: '#e8dcc4', stove: '#2a2a2c',
    board: '#e8541d', rack: '#1e1f22', tent: '#4f5a3c', mattress: '#7a8a96', interior: '#d9c7a4', glassTint: '#9fc4cf', flame: '#4aa8ff', galleyLight: '#fff1cc',
  },
  colorways: {
    'Midnight': { shellA: '#2a2c30', shellB: '#151517', trimAl: '#5c6168', board: '#c0261e', tent: '#3a3d42', rim: '#232427', slider: '#b8202a' },
    'Route 66': { shellA: '#f2ead2', shellB: '#6cc6c0', trimAl: '#dfe4e8', board: '#9c3328', galley: '#c88a3c', rim: '#f4f0e2' },
    'Fleet': { shellA: '#f4f4f0', shellB: '#f2b705', board: '#ff6a00', slider: '#2c2a28', tent: '#6b6b6b' },
  },
  colours: { shellA: 'Shell', shellB: 'Lower part' },
  settings: {
    chassisLift: { type: 'choice', default: 'High', options: ['Road', 'High'], label: 'Stance', affects: 'geometry', describe: 'Low for the road, or high on coarse tyres for tracks.' },
    roofTentAttached: { type: 'toggle', default: false, label: 'Roof tent', affects: 'geometry', describe: 'A folded tent on its roof, or a pair of boards to drive out of mud on.' },
    spareTireMount: { type: 'choice', default: 'In front', options: ['Behind', 'In front'], label: 'Spare wheel', affects: 'geometry', describe: 'Where its spare wheel hangs.' },
    plateText: numberPlate('TD 0066'),
    priceTag: PRICE_TAG,
  },
  rig: {
    wheels: wheelsOf(0.38),
    hatch: { axis: 'x', range: [0, 78], label: 'Kitchen lid', describe: 'The lid over its kitchen opens on gas struts.' },
    door: { axis: 'y', range: [-95, 0], describe: 'Its side door opens.' },
  },
  build,
});
