/*
 * A truck that bends in the middle to steer, for soft and steep ground: its rear half rolls against the front one and
 * its four rear wheels hang on beams that rock. It carries rock, logs or machines.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCab, addCylinder, addExhaust, addHazard, addHose, addLamp, addLog,
  addLouvers, addPanel, addPile, addProfileX, addRam, addText, addWheel, addWire, arcPts, clamp, inkOn, lerp,
  lerpHex, makeNode, mulberry32, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const role = p.chassisRole;
  const dmpA = role === 'Rock' ? p.dumpAngle : 0, th = dmpA * Math.PI / 180;
  const scissor = p.tailgateType !== 'None';
  const unit = p.unitNumber;
  const txtHex = inkOn(C);   // stencil colour that contrasts with the paint

  // main dimensions (metres)
  const R = 0.95, W = 0.8, TX = 1.4;                                   // tyre radius, tyre width, track half-width
  const ZF = 3.3, ZJ = 0.0, JY = 1.5;                                  // front axle z, centre joint z and height
  const ZB = -2.95, ZA1 = -1.8, ZA2 = -4.1;                            // bogie pin and the two rear axles
  const HZ = -6.0, HY = 2.25;                                          // body hinge
  const FT = 2.32, TOP = 3.7, XB = 1.45, XT = 1.72, ZR = -6.1, ZFw = -0.45, GZ = -6.12;   // body floor top / rim height / half-widths / rear / front / gate hinge z

  // articulated nodes
  const root = makeNode('root');
  const frontAxle = makeNode('frontAxle', [0, R, ZF], root), wheelsF = makeNode('wheelsF', [0, R, ZF], frontAxle);
  const cab = makeNode('cab', [0, 1.95, 1.95], root);
  const osc = makeNode('oscillation', [0, JY, ZJ], root);
  const rear = makeNode('rearUnit', [0, JY, ZJ], osc);
  const bogie = makeNode('bogie', [0, R, ZB], rear), wheelsM = makeNode('wheelsM', [0, R, ZA1], bogie), wheelsR = makeNode('wheelsR', [0, R, ZA2], bogie);
  const bodyN = makeNode('body', [0, HY, HZ], rear);
  const gate = makeNode('tailgate', [0, TOP, GZ], bodyN);
  const hoistL = makeNode('hoistL', [0.5, 1.0, -2.5], rear), hoistR = makeNode('hoistR', [-0.5, 1.0, -2.5], rear);
  const S = root.solid, G = root.glass, RS = rear.solid, RG = rear.glass, FA = frontAxle.solid;
  const wheel = (node, x, z, side) => addWheel(node.solid, { x, y: R, z, R, W, tyre: C.rubber, rim: C.frame, hub: C.steel, lug: C.dark, side, lugs: 22, segs: 20 });
  const fender = (parts, x, z) => {                                    // arched mud guard over a wheel
    const a = arcPts(z, R, R + 0.3, Math.PI * 0.08, Math.PI * 0.92, 8), b = arcPts(z, R, R + 0.22, Math.PI * 0.92, Math.PI * 0.08, 8);
    addProfileX(parts, a.concat(b), W + 0.1, x, C.body);
  };

  // front tractor unit: frame, axle, fenders, hood, grille, exhaust, tanks, cab with its boarding ladder
  for (const sx of [-1, 1]) addBox(S, 0.4, 0.5, 5.5, sx * 0.75, JY, 2.75, C.frame);                  // frame rails z 0 .. 5.5
  for (const z of [1.1, 2.3, 4.3, 5.2]) addBox(S, 1.1, 0.4, 0.3, 0, JY, z, C.frame);
  addBox(S, 2.8, 0.4, 0.4, 0, 1.3, 5.65, C.frame); addHazard(S, 2.4, 0.34, xf(0, 1.3, 5.87, 0), C.hazard, C.hazardDark, 0.22, 0.03);   // bumper + chevrons
  addBox(FA, 2.9, 0.42, 0.5, 0, R, ZF, C.frame); addBlob(FA, 0.42, 1, 0, R - 0.05, ZF, C.dark, 1.1, 0.9, 1);
  addWire(S, [0, 0.95, ZJ + 0.4], [0, 0.95, ZF - 0.4], C.dark, 0.07, 6);                              // front drive shaft
  for (const sx of [-1, 1]) {
    addAxleX(FA, 0.26, 0.9, 12, sx * 1.15, R, ZF, C.dark); wheel(wheelsF, sx * TX, ZF, sx);
    addCylinder(FA, 0.16, 0.16, 0.12, 8, sx * 0.75, R + 0.27, ZF, 0, 0, 0, C.rubber);                  // spring blocks
    fender(S, sx * (TX + 0.05), ZF);
    addBox(S, 0.6, 0.65, 0.9, sx * 1.3, 0.9, 1.0, sx > 0 ? C.accent : C.frame); addBox(S, 0.7, 0.05, 0.1, sx * 1.3, 0.9, 0.7, C.steel); addBox(S, 0.7, 0.05, 0.1, sx * 1.3, 0.9, 1.3, C.steel);   // fuel + hydraulic tanks
  }
  addProfileX(S, [[3.15, 1.75], [3.15, 2.45], [4.0, 2.6], [5.1, 2.45], [5.3, 2.2], [5.3, 1.75]], 1.7, 0, C.body);          // engine hood
  addLouvers(S, 1.4, 0.55, xf(0, 2.0, 5.31, 0), C.dark, 0.11, 0.06, C.frame);                          // radiator grille
  for (const sx of [-1, 1]) {
    addLouvers(S, 1.0, 0.35, xf(sx * 0.86, 1.98, 4.2, sx * Math.PI / 2), C.dark, 0.1, 0.05, C.frame);
    addText(S, unit, 0.26, 0, 0, txtHex, 0.02, xf(sx * 0.868, 2.3, 4.2, sx * Math.PI / 2), 0.04);
    addLamp(S, G, sx * 0.7, 2.32, 5.3, 0.36, 0.2, 0.14, 0, C.frame, C.light, 0.05);                    // headlamps
    addLamp(S, G, sx * 1.1, 1.3, 5.62, 0.26, 0.18, 0.14, 0, C.frame, C.light, 0);                      // bumper lamps
  }
  addExhaust(S, -0.65, 2.4, 3.45, 1.45, 0.1, C.dark, C.rust, C.heat); addBox(S, 0.3, 0.1, 0.1, -0.65, 2.7, 3.45, C.steel);
  addCylinder(S, 0.11, 0.11, 0.9, 10, 0.65, 2.9, 3.45, 0, 0, 0, C.accent); addCylinder(S, 0.14, 0.11, 0.12, 10, 0.65, 3.38, 3.45, 0, 0, 0, C.steel);   // exhaust + air pre-cleaner
  addBox(S, 0.18, 0.35, 0.5, -1.0, JY, 1.05, C.dark); addAxleX(S, 0.05, 0.14, 8, -1.12, JY + 0.1, 1.05, C.brass); addAxleX(S, 0.05, 0.14, 8, -1.12, JY - 0.1, 1.05, C.brass);   // steering valve block

  // cab (own node) and its boarding ladder, door facing the joint
  addCab(cab.solid, cab.glass, { cx: 0, cz: 1.95, fy: 1.95, w: 1.8, d: 2.2, h: 1.95, doorX: 0, hex: C });
  addLamp(cab.solid, cab.glass, -0.6, 3.97, 3.1, 0.3, 0.18, 0.18, 0, C.frame, C.light, 0.3); addLamp(cab.solid, cab.glass, 0.6, 3.97, 3.1, 0.3, 0.18, 0.18, 0, C.frame, C.light, 0.3);
  cab.glass.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8).translate(0.7, 4.07, 1.2), c: C.beacon });
  for (const sx of [-1, 1]) { addBox(cab.solid, 0.07, 0.5, 0.05, sx * 1.12, 3.05, 3.0, C.frame); addBox(cab.solid, 0.05, 0.45, 0.28, sx * 1.15, 3.05, 3.08, C.dark); }   // mirrors
  for (const sx of [-1, 1]) {
    addWire(S, [sx * 0.42, 0.35, 0.55], [sx * 0.42, 2.0, 0.55], C.hazard, 0.03, 6);
    addWire(cab.solid, [sx * 0.5, 2.1, 0.78], [sx * 0.5, 3.0, 0.78], C.hazard, 0.03, 6);                  // grab bars beside the door
  }
  for (const y of [0.55, 0.95, 1.35, 1.75]) addBox(S, 0.84, 0.05, 0.07, 0, y, 0.55, C.steel);

  // centre joint: clevis plates and pins in the tractor, oscillation tube and eye in the rolling node, steering rams
  for (const y of [JY - 0.34, JY + 0.34]) addBox(S, 1.1, 0.1, 0.6, 0, y, ZJ + 0.05, C.frame);
  addCylinder(S, 0.16, 0.16, 0.9, 12, 0, JY, ZJ, 0, 0, 0, C.chrome);
  addCylinder(S, 0.22, 0.22, 0.06, 12, 0, JY + 0.47, ZJ, 0, 0, 0, C.dark); addCylinder(S, 0.22, 0.22, 0.06, 12, 0, JY - 0.47, ZJ, 0, 0, 0, C.dark);
  addCylinder(osc.solid, 0.3, 0.3, 0.5, 14, 0, JY, ZJ, 0, 0, 0, C.dark);
  addCylinder(osc.solid, 0.26, 0.26, 1.0, 14, 0, JY, ZJ - 0.55, Math.PI / 2, 0, 0, C.steel); addCylinder(osc.solid, 0.3, 0.3, 0.12, 14, 0, JY, ZJ - 1.1, Math.PI / 2, 0, 0, C.dark);
  for (const sx of [-1, 1]) {
    const p1 = [sx * 1.1, JY, ZJ + 1.3], p2 = [sx * 1.1, JY, ZJ - 0.9];
    addBox(S, 0.34, 0.34, 0.3, p1[0], p1[1], p1[2], C.frame); addBox(S, 0.2, 0.3, 0.6, sx * 1.02, JY, ZJ + 1.15, C.frame);
    addBox(RS, 0.34, 0.34, 0.3, sx * 1.1, JY, ZJ - 0.9, C.frame); addBox(RS, 0.2, 0.3, 0.5, sx * 1.02, JY, ZJ - 0.8, C.frame);
    addRam(S, RS, p1, p2, C.body, C.chrome, 0.1, 0.055);
    addHose(S, [[sx * 1.12, JY + 0.22, ZJ + 1.25], [sx * 1.3, JY + 0.45, ZJ + 1.1], [sx * 1.15, JY + 0.1, 1.1], [-1.1, JY + 0.1, 1.05]], 0.035, C.rubber, C.steel, C.brass, 0.5);
  }

  // rear unit: frame, bogie hangers, walking-beam bogie with four flotation tyres, hinge brackets, rear lamps
  for (const sx of [-1, 1]) addBox(RS, 0.4, 0.5, 6.0, sx * 0.75, JY, -3.3, C.frame);                    // rails z -0.3 .. -6.3
  addBox(RS, 1.5, 0.5, 0.45, 0, JY, ZJ - 0.55, C.frame);
  for (const z of [-1.35, -2.0, -3.1, -5.2, -6.2]) addBox(RS, 1.1, 0.42, 0.22, 0, JY, z, C.frame);
  addWire(RS, [0, 0.95, ZJ - 0.4], [0, 0.95, ZA1 + 0.45], C.dark, 0.07, 6);                              // rear drive shaft
  addCylinder(RS, 0.22, 0.22, 1.7, 14, 0, R, ZB, 0, 0, Math.PI / 2, C.dark);                              // bogie cross tube
  for (const sx of [-1, 1]) {
    addBox(RS, 0.25, 0.4, 0.4, sx * 0.65, 1.18, ZB, C.frame);                                            // bogie hangers
    for (const z of [-1.4, -4.9]) { addBox(RS, 0.32, 0.37, 0.5, sx * 0.8, 1.935, z, C.frame); addBox(RS, 0.3, 0.08, 0.46, sx * 0.8, 2.16, z, C.rubber); }   // body seat pads
    addBox(RS, 0.3, 0.8, 0.5, sx * 1.2, 1.95, HZ, C.frame);                                              // hinge brackets
    addBox(RS, 0.8, 0.55, 0.05, sx * TX, 0.75, ZA2 - R - 0.25, C.rubber); addBox(RS, 0.8, 0.08, 0.1, sx * TX, 1.1, ZA2 - R - 0.25, C.frame);   // mud flaps
    addBeam(RS, [sx * 0.95, 1.4, -5.2], [sx * 1.2, 1.1, ZA2 - R - 0.25], 0.08, 0.08, C.frame);
    addLamp(RS, RG, sx * 1.05, 1.62, -6.45, 0.3, 0.2, 0.1, Math.PI, C.frame, C.light, 0);                // tail lamps
  }
  addBox(RS, 2.8, 0.3, 0.32, 0, 1.9, HZ, C.frame);                                                       // hinge beam
  addBox(RS, 2.4, 0.3, 0.2, 0, 1.5, -6.42, C.frame); addHazard(RS, 2.2, 0.26, xf(0, 1.5, -6.54, Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);   // rear bumper + chevrons
  {                                                                                                      // walking-beam bogie
    const B = bogie.solid;
    addAxleX(B, 0.12, 2.2, 10, 0, R, ZB, C.chrome);
    for (const sx of [-1, 1]) {
      addBox(B, 0.22, 0.42, 2.7, sx * 0.9, R, ZB, C.frame);
      for (const z of [ZA1, ZA2]) addBox(B, 0.3, 0.62, 0.55, sx * 0.9, R, z, C.dark);
      addBox(B, 0.34, 0.5, 0.2, sx * 0.9, R, ZB, C.steel);
    }
    for (const z of [ZA1, ZA2]) {
      addAxleX(B, 0.17, 2.5, 12, 0, R, z, C.dark); addBlob(B, 0.38, 1, 0, R, z, C.dark, 1, 1, 0.9);
      for (const sx of [-1, 1]) { wheel(z === ZA1 ? wheelsM : wheelsR, sx * TX, z, sx); addCylinder(B, 0.12, 0.12, 0.22, 8, sx * 0.72, R + 0.3, z - 0.28, 0, 0, Math.PI / 2, C.accent); }   // brake chambers
    }
    addWire(B, [0, R, ZA1 - 0.4], [0, R, ZA2 + 0.4], C.dark, 0.07, 6);
  }
  // hoist cylinders (rock role, rebuilt for the dump angle; the nodes stay empty for the other roles)
  const B = bodyN.solid, BG = bodyN.glass;
  const ZC = (ZR + ZFw) / 2, LL = ZFw - ZR, rnd = mulberry32(17);
  const wx = (y) => XB + (y - FT) / (TOP - FT) * (XT - XB);                                              // inner wall half-width at height y
  const hexW = C.wear, scour = lerpHex(C.wear, C.dark, 0.4), scour2 = lerpHex(C.wear, C.white, 0.5);
  if (role === 'Rock') {
    const padY = 2.12, padZ = -2.5, dy = padY - HY, dz = padZ - HZ;
    const upY = HY + dy * Math.cos(th) + dz * Math.sin(th), upZ = HZ - dy * Math.sin(th) + dz * Math.cos(th);
    for (const [N, sx] of [[hoistL, 1], [hoistR, -1]]) {
      const A = N.solid, x = sx * 0.5, p1 = [x, 1.0, -2.5], p2 = [x, upY, upZ];
      const L = Math.hypot(p2[1] - p1[1], p2[2] - p1[2]), LB = Math.min(1.5, L * 0.6);
      const at = (d) => [x, lerp(p1[1], p2[1], d / L), lerp(p1[2], p2[2], d / L)];
      addWire(A, p1, at(LB), C.dark, 0.12, 12); addWire(A, at(LB - 0.05), at(LB + 0.06), C.steel, 0.15, 12); addWire(A, at(LB), p2, C.chrome, 0.07, 10);
      addAxleX(A, 0.15, 0.34, 8, p1[0], p1[1], p1[2], C.steel); addAxleX(A, 0.12, 0.3, 8, p2[0], p2[1], p2[2], C.steel);
      addBox(RS, 0.1, 0.55, 0.5, x + 0.17, 1.12, -2.5, C.frame); addBox(RS, 0.1, 0.55, 0.5, x - 0.17, 1.12, -2.5, C.frame);   // trunnion cradle
      addBox(B, 0.36, 0.2, 0.4, x, 2.15, padZ, C.frame);                                                // body pad
      addHose(RS, [[sx * 0.78, 1.78, -1.55], [sx * 0.66, 1.3, -1.95], [x + sx * 0.12, 1.0, -2.35]], 0.035, C.rubber, C.steel, C.brass, 0.6);
    }
    addBox(RS, 0.3, 0.3, 0.4, 0.78, 1.9, -1.5, C.dark); addAxleX(RS, 0.05, 0.14, 8, 0.92, 1.9, -1.5, C.brass);   // hoist valve
  }

  // body (all roles share the hinge ears and pin barrels; the horizontal pose is tipped by the node)
  for (const sx of [-1, 1]) {
    addCylinder(B, 0.13, 0.13, 0.75, 10, sx * 1.15, HY, HZ, 0, 0, Math.PI / 2, C.steel);
    addBox(B, 0.3, 0.36, 0.5, sx * 0.9, 2.3, HZ + 0.05, C.frame);
  }
  if (role === 'Rock') {
    addBox(B, 2 * XB, 0.12, LL, 0, 2.26, ZC, C.body);                                                     // floor
    addBox(B, 2 * XB - 0.1, 0.05, LL - 0.2, 0, FT + 0.025, ZC, hexW);                                     // floor wear plate
    for (const x of [-0.95, 0.95]) addBox(B, 0.12, 0.12, LL - 0.2, x, 2.14, ZC, C.frame);
    for (const z of [-5.6, -4.3, -3.0, -1.7, -0.8]) addBox(B, 2.7, 0.1, 0.12, 0, 2.15, z, C.frame);
    addBox(B, 0.5, 0.2, 4.7, 0, 2.1, -3.4, lerpHex(C.rust, C.heat, 0.4));                                // exhaust heating duct under the floor
    for (const z of [-5.4, -4.4, -3.4, -2.4, -1.4]) addBox(B, 0.56, 0.24, 0.07, 0, 2.1, z, C.steel);
    addBox(B, 0.64, 0.3, 0.4, 0, 2.1, -0.85, C.heat); addCylinder(B, 0.18, 0.18, 0.3, 10, 0, 2.1, -5.95, Math.PI / 2, 0, 0, C.dark);
    addHose(RS, [[0, 1.8, -0.5], [0, 2.05, -0.62], [0, 2.1, -0.8]], 0.09, C.dark, C.steel, C.brass, 0.4);
    for (const sx of [-1, 1]) {
      addPanel(B, [sx * XB, FT, ZR], [sx * XB, FT, ZFw], [sx * XT, TOP, ZFw], [sx * XT, TOP, ZR], C.body, 0.08, [0, 3, ZC]);                  // slanted side wall
      const y1 = FT + 0.05, y2 = TOP - 0.25;
      addPanel(B, [sx * wx(y1), y1, ZR + 0.12], [sx * wx(y1), y1, ZFw - 0.12], [sx * wx(y2), y2, ZFw - 0.12], [sx * wx(y2), y2, ZR + 0.12], hexW, 0.04, [0, 3, ZC], true);   // wear liner
      addBox(B, 0.26, 0.2, LL + 0.1, sx * (XT + 0.04), TOP, ZC, C.body);                                    // rolled top rail
      for (let k = 0; k < 6; k++) { const z = -5.65 + k * 1.0; if (k === 2 || k === 3) continue; addBeam(B, [sx * (XB + 0.13), FT + 0.05, z], [sx * (XT + 0.13), TOP - 0.12, z], 0.1, 0.12, C.accent); }
      for (const y of [2.75, 3.3]) { const x = sx * (wx(y) + 0.13); addBeam(B, [x, y, ZR + 0.1], [x, y, ZFw - 0.1], 0.1, 0.1, C.accent); }
      addText(B, unit, 0.4, 0, 0, C.dark, 0.03, xf(sx * (wx(3.02) + 0.24), 2.98, -3.3, sx * Math.PI / 2), 0.07);
      for (let k = 0; k < 8; k++) {                                                                       // scoured streaks on the side liner
        const y = 2.5 + rnd() * 1.0, z0 = ZR + 0.6 + rnd() * (LL - 2.6), Lg = 0.6 + rnd() * 1.6, xi = sx * (wx(y) - 0.045);
        addWire(B, [xi, y, z0], [xi, y + (rnd() - 0.5) * 0.1, z0 + Lg], rnd() < 0.55 ? scour : scour2, 0.016, 4);
      }
    }
    addPanel(B, [-XB, FT, ZFw], [XB, FT, ZFw], [XT, TOP + 0.15, ZFw], [-XT, TOP + 0.15, ZFw], C.body, 0.1, [0, 3, ZC]);                          // front wall
    addPanel(B, [-wx(FT + 0.05), FT + 0.05, ZFw], [wx(FT + 0.05), FT + 0.05, ZFw], [wx(TOP - 0.2), TOP - 0.2, ZFw], [-wx(TOP - 0.2), TOP - 0.2, ZFw], hexW, 0.04, [0, 3, ZC], true);
    for (const x of [-1.05, -0.35, 0.35, 1.05]) addBox(B, 0.12, 1.4, 0.12, x, 3.05, ZFw + 0.16, C.accent);
    addProfileX(B, [[ZFw - 0.05, TOP + 0.15], [ZFw + 0.5, TOP + 0.05], [ZFw + 0.5, TOP - 0.03], [ZFw - 0.05, TOP + 0.07]], 2 * XT + 0.2, 0, C.body);   // cab-protection canopy
    for (const sx of [-1, 1]) addBox(B, 0.1, 0.35, 0.5, sx * 1.6, TOP - 0.15, ZFw + 0.2, C.accent);
    addHazard(B, 2.8, 0.08, xf(0, TOP + 0.01, ZFw + 0.53, 0), C.hazard, C.hazardDark, 0.14, 0.03);
    for (let k = 0; k < 40; k++) {                                                                       // scoured gouges in the floor wear plate
      const Lg = 0.6 + rnd() * 2.2, a = (rnd() - 0.5) * 0.18;
      B.push({ g: new THREE.BoxGeometry(0.04 + rnd() * 0.05, 0.012, Lg).rotateY(a).translate((rnd() - 0.5) * 2.4, FT + 0.06, ZC + (rnd() - 0.5) * (LL - 2.4)), c: rnd() < 0.55 ? scour : scour2 });
    }
    if (scissor) {
      addBox(B, 2 * XB, 0.28, 0.2, 0, 2.3, ZR, C.body);                                                   // tail beam under the gate
      const a = clamp(dmpA * 1.1, 0, 70) * Math.PI / 180;
      for (const sx of [-1, 1]) {
        const reel = [sx * (XT + 0.14), TOP - 0.15, ZR + 0.7], arm = [sx * (XT + 0.12), TOP - 0.65 * Math.cos(a), GZ - 0.65 * Math.sin(a)];
        addBox(B, 0.14, 0.5, 0.9, sx * (XT + 0.12), TOP - 0.2, ZR + 0.45, C.frame); addCylinder(B, 0.1, 0.1, 0.2, 10, reel[0], reel[1], reel[2], 0, 0, Math.PI / 2, C.steel);
        addWire(B, reel, arm, C.chrome, 0.016, 4);                                                        // cable drawn for the baked gate angle
      }
    } else {
      addProfileX(B, [[ZR + 0.05, 2.2], [ZR - 0.55, 2.32], [ZR - 0.85, 2.85], [ZR - 0.72, 2.88], [ZR - 0.45, 2.45], [ZR + 0.05, 2.32]], 2 * XB - 0.1, 0, C.body);   // ducktail scoop lip
      addBox(B, 2.6, 0.06, 0.8, 0, 2.55, ZR - 0.5, hexW);
    }
    // payload: heaped ore that slides rearward and thins as the body tips
    const f = clamp(1 - dmpA / 65 * 0.92, 0.1, 1), ore = lerpHex(C.rock, C.sand, 0.2), oreHi = lerpHex(C.rock, C.sand, 0.45), y0 = FT + 0.05, slide = (1 - f) * 2.2;
    addPile(B, 0, y0, -4.1 - slide, 1.25 * f + 0.25, C.rock, ore, oreHi, 5, 14);
    addPile(B, 0.05, y0, -3.0 - slide * 1.15, 1.2 * f + 0.2, C.rock, ore, oreHi, 9, 14);
    addPile(B, 0, y0, -1.9 - slide * 1.3, 1.25 * f + 0.2, C.rock, ore, oreHi, 11, 14);
    for (let k = 0; k < 16; k++) { const aa = rnd() * Math.PI * 2, rr = rnd() * 1.0 * f, zz = -1.8 - rnd() * 2.8 * f - slide; addBlob(B, 0.12 + rnd() * 0.2, 0, Math.cos(aa) * rr, y0 + 0.5 * f + rnd() * 0.3 * f + 0.1, zz, lerpHex(C.rock, C.sand, rnd() * 0.6), 1.2, 0.8, 1.1); }
  } else if (role === 'Logs') {
    addBox(B, 2.8, 0.16, LL, 0, 2.28, ZC, C.frame);                                                       // bed, top 2.36
    for (const x of [-0.95, 0.95]) addBox(B, 0.14, 0.12, LL - 0.3, x, 2.14, ZC, C.frame);
    for (const z of [-1.15, -3.05, -4.95]) {
      addBox(B, 3.3, 0.18, 0.4, 0, 2.45, z, C.body);                                                      // bolster, top 2.54
      for (const sx of [-1, 1]) {
        addBox(B, 0.26, 0.3, 0.3, sx * 1.62, 2.7, z, C.frame); addBox(B, 0.12, 2.0, 0.16, sx * 1.62, 3.55, z, C.accent); addBox(B, 0.16, 0.26, 0.2, sx * 1.62, 4.5, z, C.hazard);
        addBeam(B, [sx * 1.5, 2.54, z + 0.0], [sx * 1.62, 3.1, z], 0.08, 0.08, C.frame);
      }
    }
    for (const sx of [-1, 1]) addBox(B, 0.16, 2.1, 0.16, sx * 1.55, 3.45, -0.62, C.frame);                  // bulkhead posts
    for (const y of [3.05, 3.65, 4.3]) addBox(B, 3.1, 0.14, 0.14, 0, y, -0.62, C.accent);
    addBeam(B, [-1.5, 2.5, -0.62], [1.5, 3.65, -0.62], 0.08, 0.08, C.frame); addBeam(B, [1.5, 2.5, -0.62], [-1.5, 3.65, -0.62], 0.08, 0.08, C.frame);
    addHazard(B, 2.9, 0.34, xf(0, 4.3, -0.53, 0), C.hazard, C.hazardDark, 0.22, 0.03);
    const rows = [[2.87, [-1.05, -0.35, 0.35, 1.05]], [3.43, [-0.7, 0, 0.7]], [3.99, [-1.05, -0.35, 0.35, 1.05]]];
    let seed = 3;
    for (const [y, xs] of rows) for (const x of xs) {
      const z0 = -6.0 - rnd() * 0.25 + (rnd() < 0.3 ? 0.35 : 0), z1 = -0.95 + rnd() * 0.12;
      addLog(B, { p0: [x, y, z0], p1: [x, y, z1], r0: 0.33, r1: 0.28 + rnd() * 0.03, bark: C.bark, wood: C.timber, seed: seed++, rough: 0.08, sides: 9, stubs: 2 });
    }
    for (const z of [-2.1, -4.0]) {                                                                        // yellow ratchet chokers
      const path = [[-1.43, 2.5], [-1.43, 3.99], [-1.1, 4.34], [1.1, 4.34], [1.43, 3.99], [1.43, 2.5]];
      for (let i = 0; i < path.length - 1; i++) addWire(B, [path[i][0], path[i][1], z], [path[i + 1][0], path[i + 1][1], z], C.hazard, 0.028, 5);
      addBox(B, 0.22, 0.1, 0.12, 0.6, 4.39, z, C.steel); addBox(B, 0.05, 0.3, 0.05, 0.6, 4.55, z, C.dark); addBox(B, 0.4, 0.04, 0.06, 0.75, 4.37, z + 0.06, C.hazard);
    }
  } else {
    addBox(B, 2.9, 0.16, LL, 0, 2.28, ZC, C.frame);                                                       // equipment deck frame
    for (const x of [-0.95, 0.95]) addBox(B, 0.14, 0.12, LL - 0.3, x, 2.14, ZC, C.frame);
    for (const z of [-5.5, -4.0, -2.5, -1.0]) addBox(B, 2.8, 0.1, 0.14, 0, 2.15, z, C.frame);
    for (let i = 0; i < 22; i++) addBox(B, 2.8, 0.07, 0.22, 0, 2.395, ZR + 0.2 + i * 0.245, lerpHex(C.timber, C.bark, 0.15 + rnd() * 0.3));   // oak planking
    for (const sx of [-1, 1]) {
      addBox(B, 0.14, 0.2, LL, sx * 1.5, 2.45, ZC, C.body);                                               // edge curbs
      for (const z of [-5.5, -4.2, -2.9, -1.6]) {                                                          // tie-down rings
        addWire(B, [sx * 1.57, 2.5, z - 0.08], [sx * 1.72, 2.5, z - 0.08], C.steel, 0.018, 4); addWire(B, [sx * 1.72, 2.5, z - 0.08], [sx * 1.72, 2.5, z + 0.08], C.steel, 0.018, 4); addWire(B, [sx * 1.72, 2.5, z + 0.08], [sx * 1.57, 2.5, z + 0.08], C.steel, 0.018, 4);
      }
      addBox(B, 0.16, 1.1, 0.16, sx * 1.5, 2.95, -0.62, C.frame);
    }
    for (const y of [2.85, 3.3]) addBox(B, 3.0, 0.14, 0.14, 0, y, -0.62, C.accent);
    addHazard(B, 2.9, 0.34, xf(0, 3.3, -0.53, 0), C.hazard, C.hazardDark, 0.22, 0.03);
    const mat = (cx, y, cz, alongZ) => {                                                                   // timber crane mat: boards, steel straps
      const lx = alongZ ? 1.2 : 2.6, lz = alongZ ? 2.6 : 1.2;
      for (let i = 0; i < 5; i++) {
        const t = (i + 0.5) / 5 - 0.5, hex = lerpHex(C.timber, C.bark, 0.1 + ((i * 7 + Math.round(cx * 3 + cz)) & 3) * 0.08);
        if (alongZ) addBox(B, lx / 5 - 0.012, 0.27, lz, cx + t * lx, y, cz, hex); else addBox(B, lx, 0.27, lz / 5 - 0.012, cx, y, cz + t * lz, hex);
      }
      for (const k of [-0.38, 0.38]) { if (alongZ) addBox(B, lx + 0.03, 0.29, 0.07, cx, y, cz + k * lz, C.dark); else addBox(B, 0.07, 0.29, lz + 0.03, cx + k * lx, y, cz, C.dark); }
    };
    for (const z of [-1.9, -4.7]) { mat(-0.68, 2.565, z, true); mat(0.68, 2.565, z, true); mat(0, 2.835, z, false); }
    for (const z of [-1.9, -4.7]) {                                                                        // chokers over the stacks
      const path = [[-1.36, 2.45], [-1.36, 2.9], [-1.2, 3.0], [1.2, 3.0], [1.36, 2.9], [1.36, 2.45]];
      for (let i = 0; i < path.length - 1; i++) addWire(B, [path[i][0], path[i][1], z + 0.45], [path[i + 1][0], path[i + 1][1], z + 0.45], C.hazard, 0.028, 5);
      addBox(B, 0.22, 0.1, 0.12, -0.5, 3.05, z + 0.45, C.steel);
    }
  }
  // tailgate (scissor type on the rock body): hinged at the top rear edge, free swinging; empty node otherwise
  if (role === 'Rock' && scissor) {
    const T = gate.solid;
    addPanel(T, [-XB, FT + 0.1, GZ], [XB, FT + 0.1, GZ], [XT, TOP, GZ], [-XT, TOP, GZ], C.body, 0.1, [0, 3, ZC]);
    addPanel(T, [-XB + 0.05, FT + 0.15, GZ], [XB - 0.05, FT + 0.15, GZ], [XT - 0.06, TOP - 0.1, GZ], [-XT + 0.06, TOP - 0.1, GZ], hexW, 0.03, [0, 3, ZC], true);
    for (const x of [-1.1, -0.37, 0.37, 1.1]) addBeam(T, [x * 0.9, FT + 0.2, GZ - 0.15], [x * 1.12, TOP - 0.1, GZ - 0.15], 0.1, 0.1, C.accent);
    addBox(T, 2.9, 0.12, 0.14, 0, 3.05, GZ - 0.15, C.accent);
    addHazard(T, 2.4, 0.26, xf(0, 2.8, GZ - 0.12, Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);
    addAxleX(T, 0.07, 3.9, 8, 0, TOP, GZ, C.steel);
    for (const sx of [-1, 1]) addBox(T, 0.14, 0.7, 0.14, sx * (XT + 0.12), TOP - 0.33, GZ, C.frame);
    for (let k = 0; k < 12; k++) { const y = FT + 0.4 + rnd() * 1.0; addWire(T, [(rnd() - 0.5) * 2.4, y, GZ + 0.04], [(rnd() - 0.5) * 2.4, y + 0.1, GZ + 0.04], rnd() < 0.5 ? scour : scour2, 0.014, 4); }
  }
  bodyN.turn.x = -th;
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Articulated dump truck',
  settings: {
    unitNumber: unitNumber('AH-60', 'on its hood and the sides of its body'),
    chassisRole: { type: 'choice', default: 'Rock', label: 'Built for', affects: 'geometry', options: ['Rock', 'Logs', 'Machines'], describe: 'A tipping body for rock, a cradle with a load of logs, or a flat deck for machines.' },
    dumpAngle: { type: 'range', default: 0, min: 0, max: 65, step: 1, label: 'Tipped by', affects: 'geometry', describe: 'How far its rock body is tipped: the rams and the load go with it.', unit: '°', when: (p) => p.chassisRole === 'Rock' },
    tailgateType: { type: 'choice', default: 'Swinging', label: 'Tailgate', affects: 'geometry', options: ['None', 'Swinging'], describe: 'A rock body that ends in an open lip, or in a gate that opens as it tips.', when: (p) => p.chassisRole === 'Rock' },
  },
  rig: {
    wheels: { axis: 'x', range: [-360, 360], driver: 'roll', gain: 60.3, nodes: ['wheelsF', 'wheelsM', 'wheelsR'], describe: 'Its wheels turn as it drives.' },
    steering: { axis: 'y', range: [-45, 45], driver: 'steer', nodes: ['rearUnit'], ratio: { rearUnit: -1 }, describe: 'It bends in the middle to steer.' },
    roll: { axis: 'z', range: [-8, 8], nodes: ['oscillation'], describe: 'Its rear half rolls against its front half.' },
    rearWheels: { axis: 'x', range: [-8, 8], nodes: ['bogie'], describe: 'The beams its rear wheels hang on rock.' },
    tailgate: { axis: 'x', range: [0, 70], describe: 'Its tailgate swings open.' },
  },
  lacks: (p) => (p.chassisRole === 'Rock' && p.tailgateType === 'Swinging' ? [] : ['tailgate']),
  build,
});
