/*
 * A mast on a trailer that brings logs down from a slope too steep for machines: a rope runs from its top to a stump across
 * the valley, and a carriage rides along it with the logs hanging below. Guy ropes hold the mast.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCab, addCylinder, addExhaust, addGrating, addHazard, addHose, addLamp,
  addLathe, addLattice, addLog, addProfileX, addRail, addSweep, addText, addWheel, addWire, lerp, lerpHex,
  makeNode, mulberry32, rrect, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const mh = p.mastHeight, cpos = p.carriagePosition;
  const nGuy = Number(p.guylineCount) === 3 ? 3 : 4;

  // main dimensions (metres)
  const DECK = 1.5, zT = 3.8;                                           // trailer deck height, spar foot
  const L1 = 7.2, L2 = 7.4, y0 = 2.0;                                   // fixed lower section, telescoping upper section
  const yU = lerp(2.2, y0 + L1 - 1.2, mh), top = yU + L2;               // upper section start / spar top
  const CH = [0, top + 0.75, zT + 0.95], TA = [0, 3.6, 33];             // skyline head sheave, tail-hold
  const dz = TA[2] - CH[2], dy = CH[1] - TA[1], Lsk = Math.hypot(dz, dy), pitch = Math.atan2(dy, dz);
  const sC = lerp(2.5, Lsk - 4.5, cpos), zc = CH[2] + sC;               // carriage station along the (pre-pitch) skyline axis

  const root = makeNode('root');
  const dMain = makeNode('drumMain', [0, 2.65, -0.9], root), dHaul = makeNode('drumHaul', [0, 2.65, 0.95], root), dStraw = makeNode('drumStraw', [0, 2.65, 2.2], root);
  const upper = makeNode('mastUpper', [0, yU, zT], root);
  const guys = makeNode('guylines', [0, 0, 0], root), anch = makeNode('anchors', [0, 0, 0], root);
  const sky = makeNode('skyline', CH, root);
  const car = makeNode('carriage', [0, CH[1], zc], sky);
  const chk = makeNode('chokers', [0, CH[1] - 0.95, zc], car);

  const rs = root.solid, rg = root.glass;

  // three-axle trailer
  const zr0 = -7.6, zr1 = 4.8, Ld = zr1 - zr0, zdc = (zr0 + zr1) / 2;
  addBox(rs, 3.0, 0.1, Ld, 0, DECK - 0.05, zdc, C.frame);                              // deck plate
  for (const sx of [-1, 1]) {
    addBox(rs, 0.12, 0.55, Ld, sx * 0.85, 1.12, zdc, C.frame);                         // I-beam webs
    addBox(rs, 0.38, 0.08, Ld, sx * 0.85, 0.82, zdc, C.frame);
    addBox(rs, 0.38, 0.08, Ld, sx * 0.85, 1.4, zdc, C.dark);
  }
  for (let z = zr0 + 0.4; z < zr1; z += 1.2) addBox(rs, 2.9, 0.22, 0.12, 0, 1.28, z, C.frame);   // cross members
  for (const z of [-6.3, -5.1, -3.9]) {
    addAxleX(rs, 0.09, 3.0, 10, 0, 0.52, z, C.steel);
    for (const sx of [-1, 1]) for (const dx of [1.0, 1.34]) addWheel(rs, { x: sx * dx, y: 0.52, z, R: 0.52, W: 0.3, tyre: C.rubber, rim: C.frame, hub: C.steel, lug: C.dark, side: sx, lugs: 0, segs: 12, nuts: false });
  }
  for (const sx of [-1, 1]) addBox(rs, 0.3, 0.22, 3.2, sx * 1.15, 1.2, -5.1, C.frame);   // suspension beams
  for (const sx of [-1, 1]) for (const z of [-7.15, -3.2]) addBox(rs, 0.5, 0.45, 0.04, sx * 1.15, 0.65, z, C.rubber);   // mud flaps
  addBox(rs, 3.0, 0.35, 0.25, 0, 1.0, zr0 - 0.12, C.frame);                              // rear bumper
  addHazard(rs, 2.8, 0.32, xf(0, 1.0, zr0 - 0.26, Math.PI), C.hazard, C.hazardDark, 0.2);
  for (const sx of [-1, 1]) addLamp(rs, rg, sx * 1.35, 1.25, zr0 - 0.2, 0.3, 0.18, 0.12, Math.PI, C.frame, C.beacon);
  // gooseneck with kingpin plate and two landing legs (jacks lowered)
  addProfileX(rs, [[zr1 - 0.2, 0.95], [zr1 + 0.8, 0.95], [zr1 + 1.9, 1.7], [zr1 + 2.5, 1.7], [zr1 + 2.5, 1.9], [zr1 + 1.7, 1.9], [zr1 + 0.5, 1.4], [zr1 - 0.2, 1.4]], 1.8, 0, C.frame);
  addCylinder(rs, 0.2, 0.2, 0.08, 14, 0, 1.66, zr1 + 2.2, 0, 0, 0, C.steel);
  for (const sx of [-1, 1]) {
    addBox(rs, 0.2, 1.15, 0.2, sx * 0.95, 0.85, zr1 + 0.2, C.frame); addBox(rs, 0.6, 0.1, 0.6, sx * 0.95, 0.07, zr1 + 0.2, C.dark);
    addBox(rs, 0.1, 0.1, 0.25, sx * 0.95, 0.55, zr1 + 0.5, C.steel);
  }
  addWire(rs, [-0.95, 0.3, zr1 + 0.2], [0.95, 1.2, zr1 + 0.2], C.frame, 0.04, 5); addWire(rs, [0.95, 0.3, zr1 + 0.2], [-0.95, 1.2, zr1 + 0.2], C.frame, 0.04, 5);

  // engine house + cab
  addProfileX(rs, [[-7.2, DECK], [-1.9, DECK], [-1.9, 2.8], [-2.4, 3.0], [-6.9, 3.0], [-7.2, 2.7]], 2.7, 0, C.body);
  addBox(rs, 2.2, 1.1, 0.05, 0, 2.15, -7.24, C.dark);                                    // radiator grille
  for (let k = 0; k < 7; k++) addBox(rs, 2.1, 0.03, 0.06, 0, 1.7 + k * 0.15, -7.28, C.frame);
  for (const sx of [-1, 1]) for (const z of [-3.2, -4.9, -6.3]) {
    addBox(rs, 0.04, 0.85, 1.4, sx * 1.37, 2.2, z, C.dark);                              // side access doors
    for (let k = 0; k < 4; k++) addBox(rs, 0.05, 0.03, 1.2, sx * 1.38, 1.95 + k * 0.17, z, C.frame);
  }
  addText(rs, p.unitNumber, 0.45, 0, 0, C.white, 0.04, xf(1.38, 2.7, -4.0, Math.PI / 2));
  addText(rs, p.unitNumber, 0.45, 0, 0, C.white, 0.04, xf(-1.38, 2.7, -4.0, -Math.PI / 2));
  addExhaust(rs, 1.0, 3.0, -6.2, 2.2, 0.14, C.dark, C.rust, C.heat);
  addExhaust(rs, 0.6, 3.0, -6.5, 1.6, 0.08, C.dark, C.rust, C.heat);
  addCylinder(rs, 0.12, 0.12, 0.7, 10, -1.0, 3.35, -5.2, 0, 0, 0, C.steel); addCylinder(rs, 0.16, 0.16, 0.08, 10, -1.0, 3.73, -5.2, 0, 0, 0, C.dark);
  addGrating(rs, 1.5, 2.3, xf(0, 3.04, -5.0), C.dark, C.steel, 0.1, C.hazard);          // roof catwalk
  addRail(rs, [[-0.75, 3.0, -6.1], [-0.75, 3.0, -3.85]], C.hazard, { kick: 0.1, h: 0.9 });
  addCab(rs, rg, { cx: 0, cz: -2.75, fy: 3.0, w: 1.6, d: 1.6, h: 1.9, grille: true, doorX: 0.2, hex: C });
  rg.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(0.5, 5.12, -2.75), c: C.beacon });
  addCylinder(rs, 0.14, 0.14, 0.05, 8, 0.5, 5.0, -2.75, 0, 0, 0, C.dark);
  for (const sx of [-1, 1]) addLamp(rs, rg, sx * 0.55, 4.95, -1.95, 0.32, 0.2, 0.2, 0, C.frame, C.light, 0.3);
  for (const z of [-4.25, -4.75]) addWire(rs, [1.45, DECK, z], [1.45, 3.9, z], C.hazard, 0.03, 6);          // ladder to the roof catwalk
  for (let k = 0; k < 8; k++) addWire(rs, [1.45, 1.8 + k * 0.28, -4.25], [1.45, 1.8 + k * 0.28, -4.75], C.steel, 0.025, 5);
  addRail(rs, [[1.1, 3.0, -4.9], [1.1, 3.0, -6.1]], C.hazard, { kick: 0, h: 0.9 });

  // drum bay: frame, drums, brake hydraulics
  const bz0 = -1.9, bz1 = 2.8;
  for (const sx of [-1, 1]) for (const z of [bz0 + 0.1, bz1 - 0.1]) addBox(rs, 0.2, 2.7, 0.2, sx * 1.1, DECK + 1.35, z, C.frame);   // corner posts
  for (const sx of [-1, 1]) {
    addBox(rs, 0.16, 0.2, bz1 - bz0, sx * 1.1, 4.1, (bz0 + bz1) / 2, C.frame);                                                     // top beams
    addBox(rs, 0.16, 0.2, bz1 - bz0, sx * 1.1, 1.75, (bz0 + bz1) / 2, C.frame);
    addWire(rs, [sx * 1.1, 1.75, bz0 + 0.1], [sx * 1.1, 4.1, bz1 - 0.1], C.frame, 0.045, 5); addWire(rs, [sx * 1.1, 1.75, bz1 - 0.1], [sx * 1.1, 4.1, bz0 + 0.1], C.frame, 0.045, 5);
  }
  for (const z of [bz0 + 0.1, bz1 - 0.1]) addBox(rs, 2.4, 0.2, 0.18, 0, 4.1, z, C.frame);
  for (const [node, z, Rf, Rb, wraps] of [[dMain, -0.9, 0.95, 0.58, 7], [dHaul, 0.95, 0.8, 0.5, 6], [dStraw, 2.2, 0.5, 0.32, 5]]) {
    for (const sx of [-1, 1]) addBox(rs, 0.3, 0.35, 0.4, sx * 1.1, 2.65, z, C.dark);                                                // bearing blocks
    addLathe(node.solid, [[0.1, -0.8], [Rf, -0.8], [Rf, -0.74], [Rb, -0.74], [Rb, 0.74], [Rf, 0.74], [Rf, 0.8], [0.1, 0.8]], 14, 0, 2.65, z, 0, 0, Math.PI / 2, C.frame);
    const prof = [[Rb, -0.7]]; for (let k = 0; k < wraps; k++) { const h = -0.7 + (k + 0.5) * 1.4 / wraps; prof.push([Rb + 0.07, h - 0.08], [Rb + 0.035, h]); } prof.push([Rb + 0.05, 0.7], [Rb, 0.7]);
    addLathe(node.solid, prof, 12, 0, 2.65, z, 0, 0, Math.PI / 2, C.dark);                                                          // wire rope wraps
    addAxleX(node.solid, 0.12, 2.3, 10, 0, 2.65, z, C.steel);
    addAxleX(node.solid, Rb * 1.1, 0.12, 14, 0.9, 2.65, z, C.steel);                                                                // brake drum
    addAxleX(node.solid, Rf * 0.45, 0.1, 12, -0.9, 2.65, z, C.steel);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; addWire(node.solid, [0.85, 2.65 + Math.cos(a) * 0.2, z + Math.sin(a) * 0.2], [0.85, 2.65 + Math.cos(a) * (Rf - 0.1), z + Math.sin(a) * (Rf - 0.1)], C.dark, 0.03, 4); }
    addBox(rs, 0.3, 0.9, 0.9, 1.25, 2.1, z - 0.25 * Math.sign(z - 0.7), C.accent);                                                  // chain / gear cases on the left
  }
  // brake cylinders + manifold + hoses with brass fittings
  addBox(rs, 0.5, 0.35, 0.3, -1.25, 2.0, 0.0, C.frame);
  for (let k = 0; k < 4; k++) addAxleX(rs, 0.035, 0.08, 6, -1.25 + (k - 1.5) * 0.11, 2.0, 0.17, C.brass);
  for (const [z, dz2] of [[-0.9, -0.2], [0.95, 0.0], [2.2, 0.3]]) addHose(rs, [[-1.25, 2.0, 0.0], [-1.3, 2.4, z * 0.4], [-1.2, 2.9, z - dz2], [-1.0, 3.35, z]], 0.04, C.rubber, C.steel, C.brass, 0.5);
  addBox(rs, 0.7, 0.7, 1.8, -1.0, DECK + 0.35, -1.0, C.body); addCylinder(rs, 0.1, 0.1, 0.1, 8, -1.0, DECK + 0.75, -1.4, 0, 0, 0, C.dark);   // fuel / hydraulic tank
  addGrating(rs, 0.5, bz1 - bz0 - 0.4, xf(1.38, DECK + 0.02, (bz0 + bz1) / 2), C.dark, C.steel, 0.1, C.hazard);                        // side walkway
  addRail(rs, [[1.63, DECK, bz0 + 0.3], [1.63, DECK, bz1 - 0.2]], C.hazard, { kick: 0.1, h: 1.0 });
  addRail(rs, [[-1.45, DECK, bz0 + 0.3], [-1.45, DECK, bz1 - 0.2]], C.hazard, { kick: 0.1, h: 1.0 });

  // spar foot, lower lattice, telescoping upper section, crown
  addBox(rs, 1.9, 0.35, 1.9, 0, DECK + 0.18, zT, C.frame);                                // foot base
  addBox(rs, 1.5, 0.35, 1.5, 0, DECK + 0.5, zT, C.dark);
  addHazard(rs, 1.4, 0.3, xf(0, DECK + 0.2, zT + 0.98), C.hazard, C.hazardDark, 0.2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBeam(rs, [sx * 0.85, DECK + 0.35, zT + sz * 0.85], [sx * 0.5, y0, zT + sz * 0.5], 0.14, 0.14, C.frame);   // gussets
  addLattice(rs, [0, y0, zT], [0, y0 + L1, zT], 0.55, 0.42, 7, C.steel, 0.05, [0, 0, 1]);
  for (const f of [0, 0.5, 1]) addBox(rs, 1.2 - f * 0.25, 0.1, 1.2 - f * 0.25, 0, y0 + L1 * f + (f === 1 ? -0.05 : 0.05), zT, C.frame);   // collars
  addLattice(upper.solid, [0, yU, zT], [0, top, zT], 0.34, 0.18, 7, C.hazard, 0.04, [0, 0, 1]);
  for (const f of [0, 0.5, 1]) addBox(upper.solid, 0.8 - f * 0.3, 0.08, 0.8 - f * 0.3, 0, yU + L2 * f + (f === 1 ? -0.04 : 0.04), zT, C.frame);
  // crown: head frame, three sheaves, skyline head block, guy collar with lugs, beacon
  {
    const U = upper.solid, sy = top + 0.45;
    addBox(U, 0.7, 0.1, 1.3, 0, top + 0.05, zT + 0.25, C.frame);
    for (const sx of [-1, 1]) addBox(U, 0.08, 0.7, 1.9, sx * 0.24, sy, zT + 0.3, C.frame);                           // cheek plates
    for (const z of [zT - 0.4, zT, zT + 0.4]) addLathe(U, [[0.08, -0.06], [0.32, -0.06], [0.32, 0.06], [0.08, 0.06]], 14, 0, sy, z, 0, 0, Math.PI / 2, C.dark);
    addLathe(U, [[0.08, -0.06], [0.3, -0.06], [0.3, 0.06], [0.08, 0.06]], 14, 0, sy, zT + 0.95, 0, 0, Math.PI / 2, C.dark);
    addAxleX(U, 0.06, 0.6, 8, 0, sy, zT - 0.4, C.steel); addAxleX(U, 0.06, 0.6, 8, 0, sy, zT + 0.95, C.steel);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { addBox(U, 0.1, 0.14, 0.1, sx * 0.4, top - 0.35, zT + sz * 0.4, C.steel); addBeam(U, [sx * 0.2, top - 0.2, zT + sz * 0.2], [sx * 0.4, top - 0.35, zT + sz * 0.4], 0.06, 0.06, C.frame); }
    upper.glass.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8).translate(0, top + 0.95, zT - 0.2), c: C.beacon });
    addLamp(U, upper.glass, 0, top - 0.8, zT + 0.45, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.4);
  }
  // wire ropes: three drums up to the crown sheaves (sag tightens with the spar)
  const slack = lerp(0.3, 0.03, mh * mh);
  const wire = (list, a, b, sag, r, hex) => {                                                                                        // rope that never dips below the ground
    const path = [], n = 16;
    for (let i = 0; i <= n; i++) { const t = i / n; path.push([lerp(a[0], b[0], t), Math.max(0.15, lerp(a[1], b[1], t) - 4 * sag * t * (1 - t)), lerp(a[2], b[2], t)]); }
    addSweep(list, path, r, 5, hex, true);
  };
  wire(rs, [-0.3, 3.35, -0.9], [-0.3, top + 0.8, zT - 0.4], 0.12, 0.03, C.dark);
  wire(rs, [0.0, 3.2, 0.95], [0.0, top + 0.8, zT], 0.1, 0.03, C.dark);
  wire(rs, [0.3, 3.0, 2.2], [0.3, top + 0.8, zT + 0.4], 0.08, 0.025, C.dark);

  // guylines + bedrock anchors
  {
    const lugs = { FL: [0.4, top - 0.35, zT + 0.4], FR: [-0.4, top - 0.35, zT + 0.4], RL: [0.4, top - 0.35, zT - 0.4], RR: [-0.4, top - 0.35, zT - 0.4], R0: [0, top - 0.35, zT - 0.4] };
    const spots = nGuy === 4 ? [['FL', [9, 0.5, 20.5]], ['FR', [-9, 0.5, 20.5]], ['RL', [8.5, 0.5, -13.5]], ['RR', [-8.5, 0.5, -13.5]]] : [['FL', [9, 0.5, 20.5]], ['FR', [-9, 0.5, 20.5]], ['R0', [0, 0.5, -15]]];
    const rnd = mulberry32(5);
    for (const [k, a] of spots) {
      const l = lugs[k], L = Math.hypot(a[0] - l[0], a[1] - l[1], a[2] - l[2]);
      wire(guys.solid, l, [a[0], 2.35, a[2]], slack * L * 0.5, 0.04, C.steel);
      addBox(guys.solid, 0.14, 0.1, 0.14, l[0], l[1] + 0.05, l[2], C.hazard);                                                      // tensioner at the spar end
      // bedrock anchor: rock outcrop, anchor plate, eye bolt, turnbuckle, shackle
      addBlob(anch.solid, 1.5, 1, a[0], 0.72, a[2], C.rock, 1.5, 0.55, 1.4);
      addBlob(anch.solid, 0.8, 0, a[0] + 0.9, 0.4, a[2] - 0.5, lerpHex(C.rock, C.earth, 0.3), 1.3, 0.6, 1.2);
      addBox(anch.solid, 0.8, 0.12, 0.8, a[0], 1.5, a[2], C.frame);
      addCylinder(anch.solid, 0.06, 0.06, 0.7, 8, a[0], 1.85, a[2], 0, 0, 0, C.steel);
      addCylinder(anch.solid, 0.1, 0.1, 0.35, 8, a[0], 2.1, a[2], 0, 0, 0, C.hazard);
      anch.solid.push({ g: new THREE.TorusGeometry(0.12, 0.035, 6, 10).translate(a[0], 2.35, a[2]), c: C.steel });
      for (let i = 0; i < 3; i++) { const br = 0.25 + rnd() * 0.25; addBlob(anch.solid, br, 0, a[0] + (rnd() - 0.5) * 3.8, br * 0.5, a[2] + (rnd() - 0.5) * 3.6, C.rock, 1.2, 0.6, 1.1); }
    }
    // tail-hold: rock outcrop under the skyline end with a concrete dead-man block and wedge socket
    const tx = TA[0], tz = TA[2];
    addBlob(anch.solid, 3.0, 1, tx, 1.5, tz, C.rock, 1.2, 0.55, 1.0);
    addBlob(anch.solid, 2.0, 1, tx + 2.2, 0.9, tz - 1.2, lerpHex(C.rock, C.earth, 0.3), 1.2, 0.5, 1.1);
    addBox(anch.solid, 1.6, 0.6, 1.6, tx, TA[1] - 0.45, tz, C.frame);
    addCylinder(anch.solid, 0.14, 0.14, 0.5, 10, tx, TA[1] - 0.05, tz, 0, 0, 0, C.steel);
    anch.solid.push({ g: new THREE.TorusGeometry(0.2, 0.05, 6, 10).translate(tx, TA[1] + 0.3, tz), c: C.steel });
  }

  // skyline, carriage, chokers (authored on the flat axis, pitched to the tail-hold by the skyline node)
  {
    const S = sky.solid;
    addSweep(S, [[0, CH[1], CH[2]], [0, CH[1], CH[2] + Lsk * 0.5], [0, CH[1], CH[2] + Lsk]], 0.045, 6, C.steel, true);            // taut skyline wire rope
    addSweep(S, [[0, CH[1] - 0.3, CH[2] - 0.0], [0, CH[1] - 0.3, zc - 0.3]], 0.025, 5, C.dark, true);                              // mainline to the carriage
    for (let k = 1; k < 8; k++) addBox(S, 0.07, 0.07, 0.09, 0, CH[1], CH[2] + Lsk * k / 8, C.hazard);                                 // marker clamps
    addBox(S, 0.3, 0.3, 0.3, 0, CH[1], CH[2] + Lsk, C.frame);
    // carriage: side plates, two riding sheaves, motor + drum housing, lamp
    const A = car.solid, y = CH[1];
    for (const sx of [-1, 1]) addProfileX(A, rrect(0.85, 1.05, 0.1, 3, zc, y - 0.1), 0.07, sx * 0.22, C.body);
    for (const dz2 of [-0.4, 0.4]) { addLathe(A, [[0.07, -0.07], [0.26, -0.07], [0.26, 0.07], [0.07, 0.07]], 12, 0, y + 0.26, zc + dz2, 0, 0, Math.PI / 2, C.dark); addAxleX(A, 0.04, 0.5, 6, 0, y + 0.26, zc + dz2, C.steel); }
    addBox(A, 0.5, 0.4, 0.75, 0, y - 0.55, zc, C.accent);
    addAxleX(A, 0.17, 0.5, 10, 0, y - 0.3, zc - 0.05, C.steel);
    addBox(A, 0.6, 0.18, 0.7, 0, y - 0.82, zc, C.frame);
    addLamp(A, car.glass, 0, y - 0.5, zc + 0.42, 0.22, 0.16, 0.14, 0, C.frame, C.light);
    addHazard(A, 0.45, 0.18, xf(0, y - 0.55, zc - 0.4, Math.PI), C.hazard, C.hazardDark, 0.12);
    // choker rigging: drop line, hook block, spreader, pendants, wire-rope chokers (and three logs)
    const K = chk.solid, pv = [0, CH[1] - 0.95, zc], yh = pv[1] - 4.4;
    addWire(K, pv, [0, yh + 0.45, zc], C.dark, 0.03, 6);
    addCylinder(K, 0.14, 0.14, 0.5, 10, 0, yh + 0.2, zc, 0, 0, 0, C.accent);
    K.push({ g: new THREE.TorusGeometry(0.16, 0.04, 6, 10).rotateY(Math.PI / 2).translate(0, yh - 0.2, zc), c: C.steel });
    addBox(K, 1.6, 0.1, 0.1, 0, yh - 0.45, zc, C.steel);
    const ly = yh - 0.45 - 1.15;
    for (const dx of [-0.6, 0, 0.6]) {
      addWire(K, [0, yh - 0.4, zc], [dx, yh - 0.45, zc], C.steel, 0.02, 5);
      if (p.skylinePayload) {
        addLog(K, { p0: [dx, ly, zc - 3.4 + dx * 0.4], p1: [dx, ly, zc + 3.4 + dx * 0.4], r0: 0.34 - Math.abs(dx) * 0.06, r1: 0.26 - Math.abs(dx) * 0.04, bark: C.bark, wood: C.timber, seed: 31 + Math.round(dx * 5), stubs: 7, rough: 0.1 });
        const cz2 = zc + dx * 0.4, r = 0.36 - Math.abs(dx) * 0.06;
        addWire(K, [dx, yh - 0.45, zc], [dx, ly + r, cz2], C.steel, 0.02, 5);
        K.push({ g: new THREE.TorusGeometry(r + 0.01, 0.025, 6, 14).translate(dx, ly, cz2), c: C.steel });                           // wire choker loop
        addBox(K, 0.09, 0.09, 0.09, dx, ly + r + 0.02, cz2, C.hazard);
      } else {
        addWire(K, [dx, yh - 0.45, zc], [dx, yh - 1.5, zc + dx * 0.3], C.steel, 0.02, 5);
        K.push({ g: new THREE.TorusGeometry(0.1, 0.025, 6, 10).translate(dx, yh - 1.58, zc + dx * 0.3), c: C.steel });                 // bare choker bell
        addBox(K, 0.09, 0.09, 0.09, dx, yh - 1.46, zc + dx * 0.3, C.hazard);
      }
    }
    const Mp = xf(pv[0], pv[1], pv[2]); Mp.multiply(xf(0, 0, 0, 0, -pitch)); Mp.multiply(xf(-pv[0], -pv[1], -pv[2]));             // hang truly vertical once the skyline node is pitched
    for (const q of K) q.g.applyMatrix4(Mp);
  }
  sky.turn.x = pitch;
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Yarder tower',
  settings: {
    unitNumber: unitNumber('YT-09', 'on both sides of its engine house'),
    mastHeight: { type: 'range', default: 1, min: 0, max: 1, step: 0.05, label: 'Mast raised', affects: 'geometry', describe: 'Pushed together for the road (0), or up to its full height (1).' },
    guylineCount: { type: 'choice', default: 4, label: 'Guy ropes', affects: 'geometry', options: [3, 4], describe: 'How many ropes hold the mast.' },
    skylinePayload: { type: 'toggle', default: true, label: 'Logs on the rope', affects: 'geometry', describe: 'Three logs hang from its carriage.' },
    carriagePosition: { type: 'range', default: 0.4, min: 0, max: 1, step: 0.05, label: 'Carriage out to', affects: 'geometry', describe: 'From the mast (0) to the far end of the rope (1).' },
  },
  rig: {
    drums: { axis: 'x', range: [0, 360], driver: 'spin', gain: 0.96, nodes: ['drumMain', 'drumHaul', 'drumStraw'], ratio: { drumHaul: -0.6, drumStraw: 1.25 }, describe: 'The drums wind the ropes in and out.' },
    carriage: { axis: 'z', slide: true, range: [-8, 8], driver: 'sweep', gain: 0.038, describe: 'The carriage runs along the rope.' },
    logs: { axis: 'x', range: [-6, 6], driver: 'sweep', gain: 0.25, nodes: ['chokers'], describe: 'The logs swing below it.' },
    mast: { axis: 'y', slide: true, range: [-5.8, 0], nodes: ['mastUpper'], describe: 'The upper half of its mast slides down into the lower one.' },
  },
  build,
});
