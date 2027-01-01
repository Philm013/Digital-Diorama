/*
 * Chain-link on steel posts with three strands of barbed wire that lean outwards. A stretch of it can have a gate that
 * rolls aside behind the mesh, with its motor, a flashing lamp and a keypad.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBar, addBox, addCylinder, addExtrusion, addGeo, addLathe, addText, addTube, addWire, box, diamondMesh,
  emit, kit, mtx, pivot, roundRect, textWidth, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KG = kit(), KK = kit(), KS = kit();
  const FH = 2.44, L = p.fenceRunLength, gw = p.gate ? Math.min(p.gateWidth, L - 1.5) : 0, fenceEnd = L - gw;
  // posts with concrete footings, top rail, tension wire
  const nSeg = Math.max(1, Math.round(fenceEnd / p.postSpacing));
  for (let i = 0; i <= nSeg; i++) {
    const x = (i / nSeg) * fenceEnd, term = i === 0 || i === nSeg;
    if ((i === 0 && !p.startPost) || (i === nSeg && !p.endPost)) continue;   // corner post is provided by the neighbouring run
    addCylinder(K.m, term ? 0.06 : 0.042, term ? 0.06 : 0.042, FH + 0.1, 10, x, (FH + 0.1) / 2, 0, 0, 0, 0, C.post);
    addCylinder(K.s, 0.16, 0.18, 0.08, 10, x, 0.04, 0, 0, 0, 0, C.concrete);
    addLathe(K.m, [[0, 0.06], [0.05, 0.04], [term ? 0.07 : 0.05, 0]], 10, C.post, mtx(x, FH + 0.1, 0));
    if (p.barbedWire) { addBar(K.m, [x, FH + 0.05, 0], [x, FH + 0.45, -0.4], 0.04, 0.03, C.post); }
    if (term) { addWire(K.m, [x, 0.4, 0], [x + (i === 0 ? 0.6 : -0.6), 1, 0], C.post, 0.02, 5); addCylinder(K.m, 0.008, 0.008, FH - 0.2, 4, x + (i === 0 ? 0.08 : -0.08), FH / 2, 0, 0, 0, 0, C.post); }
  }
  addCylinder(K.m, 0.03, 0.03, fenceEnd, 8, fenceEnd / 2, FH, 0, 0, 0, Math.PI / 2, C.post);
  addWire(K.m, [0, 0.12, 0], [fenceEnd, 0.12, 0], C.mesh, 0.005, 4);
  diamondMesh(K.m, 0, fenceEnd, 0.1, FH - 0.02, 0.2, 0.0045, C.mesh, mtx(0, 0, 0.01), 3);
  if (p.barbedWire) for (let j = 0; j < 3; j++) {
    const y = FH + 0.15 + j * 0.14, z = -0.13 - j * 0.13;
    addWire(K.m, [0, y, z], [fenceEnd, y, z], C.barb, 0.004, 3);
    for (let x = 0.2; x < fenceEnd; x += 0.5) { addWire(K.m, [x - 0.03, y - 0.03, z - 0.02], [x + 0.03, y + 0.03, z + 0.02], C.barb, 0.003, 3); addWire(K.m, [x - 0.03, y + 0.03, z + 0.02], [x + 0.03, y - 0.03, z - 0.02], C.barb, 0.003, 3); }
  }
  // warning signs on the outside face
  const signs = [p.warningSign1, p.warningSign2].filter(Boolean);
  signs.forEach((txt, i) => {
    const x = fenceEnd * (i + 1) / (signs.length + 1), m = mtx(x, 1.55, -0.03, 0, Math.PI, 0);
    const w = Math.max(0.9, textWidth(txt, 0.075) + 0.16);
    addGeo(KS.s, box(w, 0.42, 0.012), C.sign, m.clone());
    addGeo(KS.s, box(w, 0.12, 0.014, 0, 0.15, 0), i ? C.signBlue : C.signInk, m.clone());
    addText(KS.s, i ? 'NOTICE' : 'WARNING', 0.07, 0, 0.15, C.sign, 0.004, new THREE.Matrix4().multiplyMatrices(m, mtx(0, 0, 0.009)), 0.012);
    addText(KS.s, txt, 0.075, 0, -0.06, i ? C.signBlue : C.signInk, 0.004, new THREE.Matrix4().multiplyMatrices(m, mtx(0, 0, 0.008)), 0.012);
  });
  emit(g, KS);
  // cantilever gate, guide rollers, motor, keypad
  if (p.gate) {
    const GLn = gw * 1.45, gz = 0.32, gh = FH - 0.1;
    // gate frame built in closed position: spans x = L - GLn .. L
    const x0 = L - GLn, x1 = L;
    for (const y of [0.25, gh]) addCylinder(KG.m, 0.04, 0.04, GLn, 8, (x0 + x1) / 2, y, gz, 0, 0, Math.PI / 2, C.post);
    for (let i = 0; i <= 6; i++) { const x = x0 + (i / 6) * GLn; addCylinder(KG.m, 0.032, 0.032, gh - 0.25, 8, x, (gh + 0.25) / 2, gz, 0, 0, 0, C.post); }
    for (let i = 0; i < 6; i++) { const xa = x0 + (i / 6) * GLn, xb = x0 + ((i + 1) / 6) * GLn; addWire(KG.m, [xa, 0.27, gz], [xb, gh - 0.02, gz], C.post, 0.012, 4); }
    diamondMesh(KG.m, L - gw, L, 0.27, gh - 0.02, 0.2, 0.0045, C.mesh, mtx(0, 0, gz), 3);
    addBox(KG.m, GLn, 0.06, 0.06, (x0 + x1) / 2, 0.18, gz, C.rack);
    for (let x = x0 + 0.05; x < x1; x += 0.1) addBox(KG.m, 0.02, 0.02, 0.02, x, 0.14, gz + 0.03, C.rack);
    if (p.barbedWire) for (let j = 0; j < 3; j++) addWire(KG.m, [x0, gh + 0.12 + j * 0.12, gz], [x1, gh + 0.12 + j * 0.12, gz], C.barb, 0.004, 3);
    for (let x = x0; x <= x1 + 0.01; x += GLn / 6) addWire(KG.m, [x, gh, gz], [x, gh + 0.38, gz], C.post, 0.015, 4);
    emit(pivot(g, 'gate'), KG);
    // two posts with the rollers that guide it
    for (const rx of [fenceEnd - 0.3, fenceEnd - gw * 0.4]) {
      for (const dz of [0.2, 0.44]) { addCylinder(K.m, 0.06, 0.06, FH + 0.3, 10, rx, (FH + 0.3) / 2, dz, 0, 0, 0, C.post); addCylinder(K.s, 0.18, 0.2, 0.08, 10, rx, 0.04, dz, 0, 0, 0, C.concrete); }
      addBox(K.m, 0.3, 0.12, 0.34, rx, 0.08 + 0.06, gz, C.roller);
      for (const dx of [-0.08, 0.08]) addCylinder(K.s, 0.05, 0.05, 0.08, 12, rx + dx, 0.12, gz, 0, 0, Math.PI / 2, C.roller);
      addBox(K.m, 0.12, 0.08, 0.3, rx, gh + 0.05, gz, C.roller);
      addCylinder(K.s, 0.04, 0.04, 0.06, 10, rx, gh - 0.03, gz + 0.06, 0, 0, 0, C.roller);
    }
    // gate operator: motor housing + amber beacon + flasher
    const mx = fenceEnd - 1.2;
    addBox(K.s, 0.12, 0.08, 0.6, mx, 0.04, 0.8, C.concrete);
    addExtrusion(K.s, roundRect(0.45, 0.6, 0.06), 0.35, C.motor, mtx(mx, 0.38, 0.75), 0.01);
    addCylinder(K.s, 0.06, 0.06, 0.08, 10, mx, 0.72, 0.75, 0, 0, 0, C.motor);
    addLathe(K.gw, [[0, 0.16], [0.05, 0.14], [0.07, 0.06], [0.07, 0]], 12, C.beacon, mtx(mx, 0.76, 0.75));
    addBox(K.gw, 0.1, 0.05, 0.02, mx, 0.55, 0.57, C.beacon);
    addText(K.s, 'CAUTION', 0.04, 0, 0, C.beacon, 0.004, mtx(mx, 0.45, 0.574), 0.007);
    // keypad gooseneck pedestal outside the opening
    const kx = fenceEnd + 1.0, kz = -2.6;
    addBox(KK.s, 0.3, 0.1, 0.3, kx, 0.05, kz, C.concrete);
    addTube(KK.m, [[kx, 0.1, kz], [kx, 1.0, kz], [kx + 0.05, 1.25, kz + 0.1], [kx + 0.25, 1.3, kz + 0.2]], 0.04, C.post, 14, 8);
    addBox(KK.s, 0.22, 0.32, 0.12, kx + 0.3, 1.25, kz + 0.25, C.keypad, 0, -0.3, 0);
    for (let i = 0; i < 12; i++) addBox(KK.s, 0.035, 0.03, 0.01, kx + 0.3 + ((i % 3) - 1) * 0.05 - 0.012, 1.17 + Math.floor(i / 3) * 0.04, kz + 0.31 + ((i % 3) - 1) * -0.015, C.keys, 0, -0.3, 0);
    addBox(KK.gw, 0.14, 0.05, 0.01, kx + 0.29, 1.36, kz + 0.315, C.screen, 0, -0.3, 0);
    emit(g, KK);
  }
  emit(g, K);
  for (const part of g.children) part.position.x -= L / 2;   // (it stands about its middle)
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Security fence',
  zones: {
    post: '#84888c', mesh: '#787d81', barb: '#62666c', concrete: '#bcb7ab', motor: '#3a3d42', beacon: '#ffaa00', keypad: '#1d1e21', keys: '#d8dce0', sign: '#f4f4f1',
    signInk: '#c8201a', signBlue: '#1d3a7a', roller: '#2a2b2e', rack: '#5c6168', screen: '#4ad06a',
  },
  colorways: {
    'Midnight': { post: '#26282c', mesh: '#2f3236', barb: '#3a3d42', motor: '#141416', sign: '#1c1d20', signInk: '#ff5a1f', signBlue: '#e9e9e4' },
    'Route 66': { post: '#c9ced3', sign: '#f2ead2', signInk: '#9c3328', signBlue: '#2f6f73', motor: '#6cc6c0' },
    'Fleet': { motor: '#f2b705', sign: '#f2b705', signInk: '#111111', signBlue: '#111111' },
  },
  colours: { post: 'Posts' },
  settings: {
    fenceRunLength: { type: 'range', default: 18, min: 3, max: 48, step: 0.5, label: 'Length', affects: 'geometry', describe: 'How long this stretch is, its gate included.', unit: 'm' },
    postSpacing: { type: 'range', default: 3, min: 2, max: 3.5, step: 0.25, label: 'Posts apart', affects: 'geometry', describe: 'How far its posts stand from each other.', unit: 'm' },
    startPost: { type: 'toggle', default: true, label: 'Post at its start', affects: 'geometry', describe: 'Off where another stretch already has the corner post.' },
    endPost: { type: 'toggle', default: true, label: 'Post at its end', affects: 'geometry', describe: 'Off where another stretch already has the corner post.' },
    gate: { type: 'toggle', default: false, label: 'Gate', affects: 'geometry', describe: 'A gate at its right end that rolls aside.' },
    gateWidth: { type: 'range', default: 6, min: 3, max: 9, step: 0.5, label: 'Gate width', affects: 'geometry', describe: 'How wide the opening is.', unit: 'm', when: (p) => p.gate },
    barbedWire: { type: 'toggle', default: true, label: 'Barbed wire', affects: 'geometry', describe: 'Three strands on arms that lean outwards.' },
    warningSign1: { type: 'text', default: '24 HR SURVEILLANCE', label: 'First sign', affects: 'geometry', describe: 'What its first sign says (nothing: there is none).' },
    warningSign2: { type: 'text', default: 'AUTHORIZED VEHICLES ONLY', label: 'Second sign', affects: 'geometry', describe: 'What its second sign says (nothing: there is none).' },
  },
  rig: {
    gate: { axis: 'x', range: [-9, 0], slide: true, driver: 'door', describe: 'Its gate rolls aside.', limit: (p) => [-Math.min(p.gateWidth, p.fenceRunLength - 1.5), 0] },
  },
  lacks: (p) => (p.gate ? [] : ['gate']),
  build,
});
