/*
 * A loader on four big wheels with a clamp over its forks, so that the logs it carries cannot roll off. It bends in the
 * middle to steer, and bars protect its cab.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCab, addCone, addCylinder, addExhaust, addGrating, addHazard, addHose, addLamp, addLog, addPrism, addProfileX, addRail, addRam, addText, addWheel, addWire, arcPts, clamp, fine, industrial, lerp, makeNode, rad, unitNumber, xf } from './kit.mjs';

/** Polyline [[z,y]...] to a thick strip polygon (offset +-t/2 along averaged normals). */
function strip(pts, th) {
  const n = pts.length, Lft = [], Rgt = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dz = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dz, dy); dz /= l; dy /= l;
    const t = (Array.isArray(th) ? th[i] : th) / 2;
    Lft.push([pts[i][0] - dy * t, pts[i][1] + dz * t]); Rgt.push([pts[i][0] + dy * t, pts[i][1] - dz * t]);
  }
  return { poly: [...Rgt, ...Lft.slice().reverse()], left: Lft, right: Rgt };
}

/** Fine-wire anti-branch mesh: nu wires along edge vector u, nv along v, from corner o. */
function addMesh(parts, o, u, v, nu, nv, hex) {
  for (let i = 0; i <= nu; i++) { const f = i / nu; addWire(parts, [o[0] + u[0] * f, o[1] + u[1] * f, o[2] + u[2] * f], [o[0] + u[0] * f + v[0], o[1] + u[1] * f + v[1], o[2] + u[2] * f + v[2]], hex, 0.008, 3); }
  for (let j = 0; j <= nv; j++) { const f = j / nv; addWire(parts, [o[0] + v[0] * f, o[1] + v[1] * f, o[2] + v[2] * f], [o[0] + v[0] * f + u[0], o[1] + v[1] * f + u[1], o[2] + v[2] * f + u[2]], hex, 0.008, 3); }
}

function build(p, C) {
  const open = p.grappleOpening, sp = p.forkTineSpacing;
  const s = lerp(0.55, 1.25, sp);                                          // fork / clamp centre offset from the machine centreline

  // main dimensions (metres)
  const R = 1.25, WW = 0.9, WX = 1.5, zF = 1.7, zR = -1.7;                 // 2.5 m tyres, 3.9 m overall width
  const HG = [0, 1.5, 0];                                                  // articulation pin
  const PB = [0, 2.75, 0.3], TP = [0, 1.35, 4.5];                          // lift-arm pivot, arm tip pin

  const root = makeNode('root');
  const wRL = makeNode('wheelRL', [WX, R, zR], root), wRR = makeNode('wheelRR', [-WX, R, zR], root);
  const front = makeNode('frontFrame', HG, root);
  const wFL = makeNode('wheelFL', [WX, R, zF], front), wFR = makeNode('wheelFR', [-WX, R, zF], front);
  const boom = makeNode('boom', PB, front);
  const forks = makeNode('forks', TP, boom);
  const clampL = makeNode('clampL', [s, 2.35, 4.72], forks), clampR = makeNode('clampR', [-s, 2.35, 4.72], forks);
  const logs = makeNode('logs', TP, forks);

  // rear frame (engine, counterweight, rear axle)
  const rs = root.solid, rg = root.glass;
  addBox(rs, 1.6, 1.0, 3.0, 0, 1.3, -1.9, C.frame);                                              // lower chassis
  addBox(rs, 1.4, 0.7, 2.8, 0, 2.15, -2.0, C.frame);                                             // mid body
  addProfileX(rs, [[-3.6, 2.5], [-1.0, 2.5], [-0.9, 3.1], [-1.5, 3.8], [-3.3, 3.9], [-3.6, 3.4]], 2.0, 0, C.body);   // engine hood
  addBox(rs, 2.4, 1.3, 0.5, 0, 2.2, -3.85, C.frame);                                             // counterweight
  addHazard(rs, 2.2, 0.55, xf(0, 2.0, -4.12, Math.PI), C.hazard, C.hazardDark, 0.26);
  addBox(rs, 1.8, 0.9, 0.05, 0, 3.3, -3.63, C.dark);                                             // radiator grille
  for (let k = 0; k < 6; k++) addBox(rs, 1.7, 0.03, 0.06, 0, 2.95 + k * 0.14, -3.66, C.frame);
  addExhaust(rs, 0.75, 3.85, -2.6, 1.5, 0.12, C.dark, C.rust, C.heat);
  addCylinder(rs, 0.12, 0.12, 0.7, 10, -0.7, 4.2, -1.9, 0, 0, 0, C.steel);                       // air pre-cleaner
  addCylinder(rs, 0.16, 0.16, 0.08, 10, -0.7, 4.58, -1.9, 0, 0, 0, C.dark);
  for (let k = 0; k < 5; k++) addBox(rs, 1.9, 0.05, 0.1, 0, 3.92, -1.7 - k * 0.3, C.frame);        // roof louvres
  addText(rs, p.unitNumber, 0.5, 0, 0, C.white, 0.04, xf(1.03, 3.15, -2.4, Math.PI / 2));
  addText(rs, p.unitNumber, 0.5, 0, 0, C.white, 0.04, xf(-1.03, 3.15, -2.4, -Math.PI / 2));
  rg.push({ g: new THREE.CylinderGeometry(0.12, 0.12, 0.22, 8).translate(0, 4.02, -2.9), c: C.beacon });
  addCylinder(rs, 0.15, 0.15, 0.05, 8, 0, 3.92, -2.9, 0, 0, 0, C.dark);
  for (const sx of [-1, 1]) addLamp(rs, rg, sx * 1.0, 2.7, -4.13, 0.4, 0.25, 0.2, Math.PI, C.frame, C.light);
  addAxleX(rs, 0.22, 3.0, 12, 0, R, zR, C.steel);
  addBlob(rs, 0.5, 0, 0, R, zR, C.frame, 1.0, 0.85, 1.0);
  for (const sx of [-1, 1]) addAxleX(rs, 0.34, 0.3, 12, sx * 0.95, R, zR, C.frame);
  // fenders over the rear tyres
  const fender = (zc) => { const a0 = rad(12), a1 = rad(168); return [...arcPts(zc, R, R + 0.2, a0, a1, 14), ...arcPts(zc, R, R + 0.1, a0, a1, 14).reverse()]; };
  for (const sx of [-1, 1]) {
    addProfileX(rs, fender(zR), 1.1, sx * WX, C.body);
    addHazard(rs, 0.9, 0.5, xf(sx * WX, R + R + 0.2 + 0.03, zR, 0, -Math.PI / 2), C.hazard, C.hazardDark, 0.14);
  }
  // hinge: lower + upper clevis plates with the vertical pin, hoses and steering-ram brackets
  for (const y of [1.0, 2.0]) addBox(rs, 1.1, 0.12, 0.6, 0, y, -0.3, C.frame);
  addCylinder(rs, 0.18, 0.18, 1.3, 12, HG[0], 1.55, HG[2], 0, 0, 0, C.steel);
  for (const sx of [-1, 1]) addBox(rs, 0.2, 0.3, 0.3, sx * 0.9, 1.4, -0.35, C.frame);

  // front frame (axle, tower, riser, cage cab)
  const fs = front.solid, fgl = front.glass;
  addBox(fs, 1.6, 1.0, 2.6, 0, 1.3, 1.65, C.frame);
  addBox(fs, 1.3, 0.5, 0.5, 0, 1.05, 3.05, C.frame);                                            // nose block
  addHazard(fs, 1.4, 0.4, xf(0, 1.05, 3.31), C.hazard, C.hazardDark, 0.22);
  for (const y of [1.0, 2.0]) addBox(fs, 1.1, 0.12, 0.6, 0, y, 0.3, C.frame);
  addAxleX(fs, 0.22, 3.0, 12, 0, R, zF, C.steel);
  addBlob(fs, 0.5, 0, 0, R, zF, C.frame, 1.0, 0.85, 1.0);
  for (const sx of [-1, 1]) addAxleX(fs, 0.34, 0.3, 12, sx * 0.95, R, zF, C.frame);
  for (const sx of [-1, 1]) {
    addProfileX(fs, fender(zF), 1.1, sx * WX, C.body);
    addBox(fs, 0.3, 0.3, 0.4, sx * 0.9, 1.4, 0.75, C.frame);                                     // steering-ram brackets
    addBox(fs, 0.12, 1.45, 0.65, sx * 0.98, 2.52, 0.32, C.frame);                                // boom pivot tower plates
    addBox(fs, 0.1, 0.5, 0.2, sx * 0.6, 1.95, 0.7, C.frame);                                     // lift-ram bracket
  }
  addAxleX(fs, 0.1, 2.3, 12, PB[0], PB[1], PB[2], C.steel);                                      // boom pivot pin
  // cab riser: posts + bracing up to the cab floor, landing deck and ladder
  const FYc = 3.5;
  for (const sx of [-1, 1]) for (const z of [-0.35, 1.45]) addBox(fs, 0.16, FYc - 1.8, 0.16, sx * 0.55, (FYc + 1.8) / 2, z, C.frame);
  for (const sx of [-1, 1]) { addWire(fs, [sx * 0.55, 1.9, -0.35], [sx * 0.55, 3.4, 1.45], C.frame, 0.04, 5); addWire(fs, [sx * 0.55, 1.9, 1.45], [sx * 0.55, 3.4, -0.35], C.frame, 0.04, 5); }
  addGrating(fs, 1.5, 0.5, xf(0, FYc, -0.75), C.dark, C.steel, 0.1, C.hazard);
  addRail(fs, [[-0.75, FYc, -1.0], [0.75, FYc, -1.0]], C.hazard, { kick: 0, h: 0.9 });
  addGrating(fs, 0.5, 1.3, xf(0.98, FYc - 0.02, -0.35), C.dark, C.steel, 0.1, C.hazard);                          // side landing beside the cab
  addRail(fs, [[1.25, FYc, -1.0], [1.25, FYc, 0.3]], C.hazard, { kick: 0, h: 0.9 });
  for (const x of [0.85, 1.15]) addWire(fs, [x, 0.95, 0.12], [x, FYc + 0.9, 0.12], C.hazard, 0.035, 6);        // ladder stiles
  for (let k = 0; k < 8; k++) addAxleX(fs, 0.03, 0.3, 6, 1.0, 1.15 + k * 0.32, 0.12, C.steel);
  // cab (hollow, rear doorway) inside a steel rollover cage with fine-wire mesh
  const cx = 0, cz = 0.55, cw = 1.5, cd = 1.9, chh = 2.0;
  addCab(fs, fgl, { cx, cz, fy: FYc, w: cw, d: cd, h: chh, grille: false, doorX: 0.3, hex: C });
  {
    const x0 = cx - cw / 2 - 0.07, x1 = cx + cw / 2 + 0.07, z0 = cz - cd / 2 - 0.07, z1 = cz + cd / 2 + 0.07, y0 = FYc, y1 = FYc + chh + 0.28;
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) addWire(fs, [x, y0, z], [x, y1, z], C.frame, 0.055, 6);
    for (const y of [y1, FYc + 0.7]) {
      addWire(fs, [x0, y, z0], [x1, y, z0], C.frame, 0.05, 6); addWire(fs, [x0, y, z1], [x1, y, z1], C.frame, 0.05, 6);
      addWire(fs, [x0, y, z0], [x0, y, z1], C.frame, 0.05, 6); addWire(fs, [x1, y, z0], [x1, y, z1], C.frame, 0.05, 6);
    }
    addWire(fs, [x0, FYc + 0.7, z1], [x0, y1, z0], C.frame, 0.04, 5); addWire(fs, [x1, FYc + 0.7, z1], [x1, y1, z0], C.frame, 0.04, 5);   // side bracing
    addWire(fs, [x0, y1, z1], [x1, FYc + 0.7, z1], C.frame, 0.04, 5); addWire(fs, [x1, y1, z1], [x0, FYc + 0.7, z1], C.frame, 0.04, 5);
    const gy = FYc + 0.82, gh = 1.0;
    addMesh(fs, [x0 + 0.04, gy, z1 + 0.02], [x1 - x0 - 0.08, 0, 0], [0, gh, 0], 22, 8, C.dark);                              // front
    addMesh(fs, [x1 + 0.02, gy, z0 + 0.04], [0, 0, z1 - z0 - 0.08], [0, gh, 0], 25, 8, C.dark);                              // right-hand side (+X)
    addMesh(fs, [x0 - 0.02, gy, z0 + 0.04], [0, 0, z1 - z0 - 0.08], [0, gh, 0], 25, 8, C.dark);                              // left-hand side (-X)
    addMesh(fs, [x0 + 0.04, gy, z0 - 0.02], [(cx + 0.3 - 0.45) - x0 - 0.04, 0, 0], [0, gh, 0], 9, 8, C.dark);                // rear beside the door
    addLamp(fs, fgl, cx - 0.5, y1 + 0.1, z1 - 0.1, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.2);
    addLamp(fs, fgl, cx + 0.5, y1 + 0.1, z1 - 0.1, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.2);
  }
  // hydraulic manifold block with brass fittings and slack coiled hoses across the articulation
  addBox(fs, 0.5, 0.3, 0.3, -0.45, 2.1, 0.6, C.frame);
  for (let k = 0; k < 4; k++) addAxleX(fs, 0.035, 0.08, 6, -0.45 + (k - 1.5) * 0.11, 2.1, 0.78, C.brass);
  addBox(rs, 0.5, 0.3, 0.3, -0.45, 2.1, -0.85, C.frame);
  for (const dx of [-0.52, -0.38]) addHose(fs, [[dx, 2.1, 0.45], [dx - 0.1, 2.4, 0.0], [dx + 0.1, 2.35, -0.3], [dx, 2.1, -0.7]], 0.04, C.rubber, C.steel, C.brass, 0.5);

  // lift arms (two bent side plates, cross tube, dual lift rams, hoses)
  const pathB = [[-0.3, 2.5], [0.3, 2.75], [1.4, 2.65], [2.6, 2.2], [3.7, 1.7], [4.5, 1.35]], thB = [0.6, 0.6, 0.55, 0.5, 0.46, 0.42];
  const B = strip(pathB, thB);
  for (const sx of [-1, 1]) {
    addPrism(boom.solid, B.poly, 0.16, C.body, (u, v, w) => [sx * 0.8 - 0.08 + w, v, u]);
    addAxleX(boom.solid, 0.2, 0.3, 12, sx * 0.8, PB[1], PB[2], C.frame);
    addAxleX(boom.solid, 0.16, 0.3, 12, sx * 0.8, TP[1], TP[2], C.frame);
    // lift cylinder: barrel on the front frame, chrome rod to the arm's underside
    addRam(fs, boom.solid, [sx * 0.6, 1.95, 0.7], [sx * 0.64, 2.12, 2.1], C.frame, C.chrome, 0.13, 0.08);
    // hoses along the outside of the arm with clamps and brass fittings
    const top = (i) => B.left[i], x = sx * 0.95;
    addHose(boom.solid, [[x, top(1)[1] + 0.12, top(1)[0]], [x, top(2)[1] + 0.12, top(2)[0]], [x, top(3)[1] + 0.12, top(3)[0]], [x, top(4)[1] + 0.12, top(4)[0]], [x, top(5)[1] + 0.08, top(5)[0] - 0.1]], 0.045, C.rubber, C.steel, C.brass, 0.9);
  }
  addAxleX(boom.solid, 0.2, 1.6, 12, 0, 2.3, 2.3, C.frame);                                      // cross tube
  addBox(boom.solid, 0.3, 0.2, 0.4, 0, 2.55, 2.3, C.frame);                                      // tilt ram bracket

  // fork carriage: rack, two l-shaped log forks, top clamp tines
  {
    const f = forks.solid;
    for (const y of [2.35, 1.3, 0.45]) addBox(f, 3.5, 0.22, 0.22, 0, y, 4.72, C.frame);          // rack bars
    for (const x of [-1.65, -0.9, 0, 0.9, 1.65]) addBox(f, 0.16, 2.3, 0.18, x, 1.4, 4.7, C.frame);   // rack posts
    for (const sx of [-1, 1]) addBox(f, 0.14, 0.5, 0.3, sx * 0.94, TP[1], 4.58, C.frame);        // arm tip lugs
    addBox(f, 0.3, 0.3, 0.3, 0, 2.45, 4.55, C.frame);                                            // tilt ram lug
    addRam(boom.solid, f, [0, 2.7, 2.3], [0, 2.5, 4.55], C.frame, C.chrome, 0.13, 0.08);
    const tine = [[4.6, 0.08], [7.9, 0.08], [7.9, 0.22], [5.0, 0.5], [5.0, 2.55], [4.6, 2.55]];
    for (const sx of [-1, 1]) {
      const x = sx * s;
      addPrism(f, tine, 0.32, C.accent, (u, v, w) => [x - 0.16 + w, v, u]);
      addBeam(f, [x, 0.516, 5.05], [x, 0.236, 7.85], 0.3, 0.032, C.wear);                         // scoured silver wear plate on the blade
      for (const o of [-0.09, 0, 0.09]) addBeam(f, [x + o, 0.54, 5.2], [x + o, 0.255, 7.8], 0.016, 0.03, C.frame);   // deep parallel gouges
      addBox(f, 0.32, 0.5, 0.3, x, 0.5, 5.15, C.frame);                                          // heel gusset
      addCone(f, [x, 0.15, 7.9], [0, 0, 1], 0.22, 0.12, C.accent, 4);                            // chisel toe
    }
    // clamp pivots on the top bar
    for (const sx of [-1, 1]) { addBox(f, 0.38, 0.4, 0.3, sx * s, 2.4, 4.72, C.frame); addAxleX(f, 0.09, 0.5, 8, sx * s, 2.35, 4.72, C.steel); }
    // hose bundle from the arm tip to the clamp rams
    for (const sx of [-1, 1]) addHose(f, [[sx * 0.94, 1.55, 4.45], [sx * 1.05, 1.9, 4.9], [sx * (s + 0.4), 2.2, 4.95], [sx * (s + 0.3), 2.0, 4.85]], 0.035, C.rubber, C.steel, C.brass, 0.6);
  }
  // top clamp tines: curved claw arms, opening baked from the parameter
  const claw = [[0, 0], [0.55, -0.35], [1.1, -0.78], [1.55, -1.05], [1.85, -1.3]], thC = [0.3, 0.26, 0.24, 0.22, 0.18], ph = rad(lerp(0, 62, open));
  const rotC = ([z, y]) => [4.72 + z * Math.cos(ph) - y * Math.sin(ph), 2.35 + z * Math.sin(ph) + y * Math.cos(ph)];
  const CL = strip(claw, thC), cpoly = CL.poly.map(rotC);
  for (const [node, sx] of [[clampL, 1], [clampR, -1]]) {
    const x = sx * s;
    addPrism(node.solid, cpoly, 0.28, C.accent, (u, v, w) => [x - 0.14 + w, v, u]);
    for (let k = 1; k <= 4; k++) {                                                              // gripping teeth along the inside edge
      const i = Math.min(4, k), a = rotC(CL.right[i]), b = rotC(claw[i]);
      addCone(node.solid, [x, a[1], a[0]], [0, a[1] - b[1], a[0] - b[0]], 0.12, 0.04, C.wear, 4);
    }
    const lugC = rotC([0.5, 0.5]), lugB = [x + sx * 0.3, lugC[1], lugC[0]];
    addBeam(node.solid, [x, lugC[1] - 0.2, lugC[0] - 0.1], lugB, 0.08, 0.14, C.frame);
    addRam(forks.solid, node.solid, [sx * (s + 0.3), 1.85, 4.85], lugB, C.frame, C.chrome, 0.08, 0.05);
  }

  // ---- three raw logs lying across the forks (stacked pyramid), bark on, cut ends visible
  if (p.loadedLogs) {
    const yT = (z) => 0.5 - (z - 5.0) * 0.0966 + 0.03;
    const spots = [[5.55, yT(5.55) + 0.28, 0.28, 4.4], [6.15, yT(6.15) + 0.28, 0.28, 4.2], [5.85, yT(5.55) + 0.28 + 0.48, 0.26, 4.0]];
    spots.forEach(([z, y, r, len], i) => addLog(logs.solid, { p0: [-len / 2 + (i - 1) * 0.15, y, z], p1: [len / 2 + (i - 1) * 0.15, y, z], r0: r + 0.02, r1: r - 0.02, bark: C.bark, wood: C.timber, seed: 21 + i, stubs: 5, rough: 0.09 }));
  }

  // wheels
  const wheel = (node, sx, z) => addWheel(node.solid, { x: sx * WX, y: R, z, R, W: WW, tyre: C.rubber, rim: C.frame, hub: C.steel, lug: C.dark, side: sx, lugs: 18 });
  wheel(wRL, 1, zR); wheel(wRR, -1, zR); wheel(wFL, 1, zF); wheel(wFR, -1, zF);

  // steering rams
  for (const sx of [-1, 1]) addRam(rs, front.solid, [sx * 0.9, 1.4, -0.35], [sx * 0.9, 1.4, 0.75], C.frame, C.chrome, 0.11, 0.07);
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Log loader',
  settings: {
    unitNumber: unitNumber('LL-12', 'on both sides of its hood'),
    grappleOpening: { type: 'range', default: 0.2, min: 0, max: 1, step: 0.05, label: 'Clamp open', affects: 'geometry', describe: 'Pressed on the load (0), or wide open (1).' },
    forkTineSpacing: { type: 'range', default: 0.3, min: 0, max: 1, step: 0.05, label: 'Forks apart', affects: 'geometry', describe: 'How far apart its forks are.' },
    loadedLogs: { type: 'toggle', default: true, label: 'Carries logs', affects: 'geometry', describe: 'Three logs lie on its forks.' },
  },
  rig: {
    wheels: { axis: 'x', range: [-360, 360], driver: 'roll', gain: 45.8, nodes: ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'], describe: 'Its wheels turn as it drives.' },
    steering: { axis: 'y', range: [-40, 40], driver: 'steer', nodes: ['frontFrame'], describe: 'It bends in the middle to steer.' },
    arms: { axis: 'x', range: [-45, 8], nodes: ['boom'], describe: 'Its arms go up (less) and down (more).' },
    forks: { axis: 'x', range: [-30, 35], describe: 'Its forks tilt.' },
    clamp: { axis: 'x', range: [-70, 8], nodes: ['clampL', 'clampR'], describe: 'The clamp over the logs opens (less).' },
  },
  build,
});
