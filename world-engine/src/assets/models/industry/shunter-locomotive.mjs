/*
 * A diesel locomotive for yards and works, with walkways all round it and a cab one can see out of on both sides.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCab, addCylinder, addExhaust, addGrating, addHazard, addHose, addLamp,
  addLathe, addLouvers, addProfileX, addProfileY, addProfileZ, addRail, addStair, addText, addWire, box, inkOn,
  makeNode, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const twin = p.hoodLength !== 'One';
  const e = p.cabElevation;
  const rotary = p.couplerType === 'Rotary';
  const unit = p.unitNumber;
  const txtHex = inkOn(C);

  // dimensions (metres)
  const R = 0.508, GA = 0.7175, DY = 1.45;                        // wheel radius (40 in), half gauge, deck height
  const cabL = 3.2, cabW = 2.8, hoodFL = twin ? 4.6 : 4.8, hoodRL = twin ? 4.6 : 2.4, endP = 1.1;
  const total = 2 * endP + cabL + hoodFL + hoodRL, zE = total / 2;
  const zCabR = -zE + endP + hoodRL, zc = zCabR + cabL / 2, zCabF = zCabR + cabL;
  const cT = zE - 2.6, AX = 1.25;                                 // truck centre offset, half axle spacing
  const rise = 0.6 * e, fy = DY + rise, cabH = 2.3 + 0.4 * e, roofTop = fy + cabH + 0.08;
  const bellY = DY + 1.35 + 0.85, bellZ = zCabF + 0.7;

  // articulated nodes
  const root = makeNode('root');
  const truckF = makeNode('truckF', [0, 0.9, cT], root), truckR = makeNode('truckR', [0, 0.9, -cT], root);
  const wsA = makeNode('wheelsetA', [0, R, cT + AX], truckF), wsB = makeNode('wheelsetB', [0, R, cT - AX], truckF);
  const wsC = makeNode('wheelsetC', [0, R, -cT + AX], truckR), wsD = makeNode('wheelsetD', [0, R, -cT - AX], truckR);
  const hoodF = makeNode('hoodF', [0, DY, zCabF], root), hoodR = makeNode('hoodR', [0, DY, zCabR], root);
  const cab = makeNode('cab', [0, fy, zc], root);
  const beacon = makeNode('beacon', [0.75, roofTop + 0.2, zc + 0.85], cab);
  const bell = makeNode('bell', [0, bellY, bellZ], hoodF);
  const couplerF = makeNode('couplerF', [0, 0.88, zE - 0.2], root), couplerR = makeNode('couplerR', [0, 0.88, -(zE - 0.2)], root);
  const S = root.solid, G = root.glass;

  // underframe: main frame, deck plate, side sills, fuel tank, battery boxes
  addBox(S, 3.0, 0.4, total - 0.3, 0, 1.25, 0, C.frame);
  addBox(S, 3.2, 0.05, total - 0.3, 0, 1.425, 0, C.dark);
  for (const sg of [-1, 1]) addBox(S, 0.12, 0.3, total - 0.3, sg * 1.55, 1.2, 0, C.frame);
  {
    const tl = 2 * (cT - AX - R - 0.35), nst = Math.max(2, Math.floor(tl / 1.0));
    addBox(S, 2.2, 0.5, tl, 0, 0.78, 0, C.frame);                                                    // fuel tank, hung from the sills
    for (let i = 0; i < nst; i++) addBox(S, 2.26, 0.54, 0.08, 0, 0.78, -tl / 2 + (i + 0.5) * tl / nst, C.steel);
    addCylinder(S, 0.07, 0.07, 0.22, 8, 0.8, 1.06, tl / 2 - 0.3, 0, 0, 0, C.steel);                  // fill neck
    for (const sg of [-1, 1]) for (const z of [-0.7, 0.7]) addBox(S, 0.4, 0.5, 1.0, sg * 1.32, 0.8, z, C.accent);   // battery boxes
  }

  // end sills, cowcatchers, striker castings, air hoses, chevrons
  for (const ee of [1, -1]) {
    const zz = (d) => ee * (zE + d), yaw = ee > 0 ? 0 : Math.PI;
    addBox(S, 3.0, 0.4, 0.3, 0, 1.25, zz(-0.15), C.frame);                                          // end sill
    addHazard(S, 2.2, 0.34, xf(0, 1.25, zz(0.0), yaw), C.hazard, C.hazardDark, 0.22, 0.03);          // low-clearance chevrons
    addBox(S, 0.9, 0.42, 0.3, 0, 0.84, zz(-0.12), C.dark);                                           // striker casting
    for (const sx of [-1, 1]) {                                                                       // cast-steel cowcatcher halves
      const poly = ee > 0 ? [[zz(0), 1.04], [zz(0.85), 0.32], [zz(0.85), 0.14], [zz(0), 0.55]] : [[zz(0), 0.55], [zz(0.85), 0.14], [zz(0.85), 0.32], [zz(0), 1.04]];
      addProfileX(S, poly, 0.9, sx * 0.67, C.frame);
      for (let k = 0; k < 4; k++) { const x = sx * (0.3 + k * 0.25); addBeam(S, [x, 1.07, zz(0.02)], [x, 0.35, zz(0.83)], 0.06, 0.05, C.wear); }   // scoured slats
      addBox(S, 0.5, 0.2, 0.2, sx * 0.55, 1.1, zz(-0.05), C.dark); addAxleX(S, 0.04, 0.12, 8, sx * 0.55, 1.1, zz(0.06), C.brass);   // air manifold + brass fitting
      addHose(S, [[sx * 0.55, 1.05, zz(0.08)], [sx * 0.6, 0.9, zz(0.3)], [sx * 0.5, 0.74, zz(0.45)], [sx * 0.4, 0.88, zz(0.52)]], 0.035, C.rubber, C.steel, C.brass, 0.4);
      addLamp(S, G, sx * 0.95, 1.2, zz(0.02), 0.26, 0.18, 0.1, yaw, C.frame, C.light, 0);              // ditch lights
    }
  }

  // couplers (knuckle or rotary), pivoting on the drawbar pin
  const buildCoupler = (N, ee) => {
    const A = N.solid, z = (d) => ee * (zE + d);
    addCylinder(A, 0.13, 0.13, 0.36, 10, 0, 0.88, z(-0.2), 0, 0, 0, C.steel);
    if (!rotary) {
      addBox(A, 0.24, 0.26, 0.9, 0, 0.88, z(0.05), C.dark);
      addBox(A, 0.4, 0.4, 0.4, 0.03, 0.88, z(0.5), C.dark);
      addProfileY(A, [[-0.04, z(0.69)], [0.22, z(0.69)], [0.3, z(0.78)], [0.24, z(0.88)], [0.0, z(0.9)], [-0.12, z(0.78)]], 0.34, 0.71, C.steel);   // knuckle hook
      addCylinder(A, 0.045, 0.045, 0.46, 8, 0.06, 0.88, z(0.74), 0, 0, 0, C.chrome);
      addBox(A, 0.12, 0.2, 0.2, -0.22, 0.88, z(0.5), C.frame);
      addWire(A, [-0.2, 0.98, z(0.5)], [-0.7, 0.98, z(0.5)], C.steel, 0.022, 5); addWire(A, [-0.7, 0.98, z(0.5)], [-0.7, 1.32, z(-0.1)], C.steel, 0.022, 5);   // cut lever
    } else {
      addCylinder(A, 0.15, 0.15, 0.9, 12, 0, 0.88, z(0.05), Math.PI / 2, 0, 0, C.dark);              // barrel shank
      for (const d of [-0.2, 0.2, 0.45]) addCylinder(A, 0.2, 0.2, 0.07, 12, 0, 0.88, z(d), Math.PI / 2, 0, 0, C.steel);   // swivel collars
      addCylinder(A, 0.27, 0.27, 0.36, 14, 0, 0.88, z(0.58), Math.PI / 2, 0, 0, C.dark);              // drum head
      addProfileY(A, [[-0.05, z(0.74)], [0.2, z(0.74)], [0.28, z(0.84)], [0.2, z(0.94)], [-0.05, z(0.94)]], 0.3, 0.73, C.steel);
      addBox(A, 0.18, 0.12, 0.3, 0, 1.12, z(0.5), C.frame); addCylinder(A, 0.05, 0.05, 0.5, 8, 0.1, 0.88, z(0.84), 0, 0, 0, C.chrome);
    }
  };
  buildCoupler(couplerF, 1); buildCoupler(couplerR, -1);

  // blomberg-style trucks and spinning wheelsets
  const buildWheelset = (node, za, k) => {
    const A = node.solid;
    addAxleX(A, 0.095, 2.1, 10, 0, R, za, C.dark);
    addAxleX(A, 0.27, 0.2, 14, 0, R, za, C.steel);                                                    // bull gear
    for (const sx of [-1, 1]) {
      const x0 = sx * GA;
      const prof = [[0.10, -0.08], [0.20, -0.08], [0.22, -0.03], [R - 0.09, -0.03], [R - 0.04, -0.065], [R, -0.065], [R, 0.05], [R + 0.035, 0.058], [R + 0.035, 0.075], [R - 0.02, 0.075], [R - 0.05, 0.065], [R - 0.09, 0.03], [0.22, 0.03], [0.20, 0.08], [0.10, 0.08], [0.10, -0.08]].map(([r, s]) => [r, sx * s]);
      addLathe(A, prof, 26, x0, R, za, 0, 0, Math.PI / 2, C.dark);
      addLathe(A, [[R - 0.015, sx * -0.066], [R + 0.001, sx * -0.066], [R + 0.001, sx * 0.05], [R - 0.015, sx * 0.05]], 26, x0, R, za, 0, 0, Math.PI / 2, C.steel);   // worn bright tread
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + k * 0.4; addCylinder(A, 0.055, 0.055, 0.06, 8, x0 + sx * 0.03, R + Math.cos(a) * 0.34, za + Math.sin(a) * 0.34, 0, 0, Math.PI / 2, C.frame); }
      const cw = new THREE.BoxGeometry(0.05, 0.22, 0.36); cw.translate(0, 0.33, 0); cw.rotateX(0.9 + k * 1.3); cw.translate(x0 + sx * 0.06, R, za); A.push({ g: cw, c: C.frame });   // counterweight
      addAxleX(A, 0.14, 0.05, 12, x0 + sx * 0.1, R, za, C.steel);
    }
  };
  const buildTruck = (node, z0) => {
    const T = node.solid, axles = [z0 + AX, z0 - AX];
    for (const sx of [-1, 1]) {
      addBox(T, 0.14, 0.2, 3.3, sx * 1.2, 0.98, z0, C.frame);                                         // cast side frame top chord
      addBox(T, 0.12, 0.1, 2 * AX + 0.5, sx * 1.2, R - 0.28, z0, C.frame);                            // equalizer beam
      for (const dz of [-0.55, 0.55]) addCylinder(T, 0.09, 0.09, 0.55, 8, sx * 1.2, 0.6, z0 + dz, 0, 0, 0, C.accent);   // coil springs
    }
    addBox(T, 2.4, 0.3, 0.5, 0, 0.98, z0, C.frame); addCylinder(T, 0.3, 0.3, 0.14, 14, 0, 1.1, z0, 0, 0, 0, C.steel);   // transom + centre plate
    addCylinder(T, 0.12, 0.12, 0.5, 10, 0.4, 0.5, z0, Math.PI / 2, 0, 0, C.accent);                  // brake cylinder
    for (const za of axles) {
      const dOut = Math.sign(za - z0), outer = (z0 > 0) === (dOut > 0);
      addCylinder(T, 0.26, 0.26, 0.85, 12, 0, R + 0.02, za - dOut * 0.55, 0, 0, Math.PI / 2, C.dark);   // nose-hung traction motor
      for (const sx of [-1, 1]) {
        addBox(T, 0.3, 0.3, 0.36, sx * 1.0, R, za, C.dark);                                           // journal box
        addAxleX(T, 0.1, 0.06, 8, sx * 1.17, R, za, C.steel);
        for (const dz of [-1, 1]) addBox(T, 0.16, 0.7, 0.07, sx * 1.2, R + 0.08, za + dz * 0.23, C.frame);   // pedestal jaws
      }
      for (const dz of [-1, 1]) {                                                                      // exposed clasp brake rigging
        const zb = za + dz * (R + 0.06);
        addBox(T, 1.9, 0.08, 0.08, 0, R - 0.02, zb, C.dark);
        for (const sx of [-1, 1]) {
          addBox(T, 0.14, 0.26, 0.1, sx * GA, R, zb, C.steel);
          addWire(T, [sx * 0.95, 1.0, zb], [sx * 0.95, R + 0.05, zb], C.steel, 0.02, 4);
        }
      }
      addWire(T, [0.4, 0.5, z0 + Math.sign(za - z0) * 0.25], [0, R - 0.02, za - dOut * (R + 0.06)], C.steel, 0.022, 5);   // push rod to the inner beam
      if (outer) for (const sx of [-1, 1]) {                                                           // sand hopper and pipe to the rail
        addBox(T, 0.2, 0.3, 0.35, sx * 1.45, 0.82, za + dOut * 1.0, C.accent);
        addWire(T, [sx * 1.45, 0.66, za + dOut * 1.0], [sx * 0.72, 0.1, za + dOut * (R + 0.16)], C.steel, 0.022, 5);
      }
    }
  };
  buildTruck(truckF, cT); buildTruck(truckR, -cT);
  buildWheelset(wsA, cT + AX, 0); buildWheelset(wsB, cT - AX, 1); buildWheelset(wsC, -cT + AX, 2); buildWheelset(wsD, -cT - AX, 3);
  // hoods: chamfered engine hoods with louvred access doors, radiator housings with roof fans, stacks, bell mount
  const buildHood = (N, ee, L, front) => {
    const A = N.solid, GL = N.glass, zA = ee > 0 ? zCabF : zCabR, z = (d) => zA + ee * d, yaw = ee > 0 ? 0 : Math.PI;
    const radL = 1.4, bodyL = L - radL, zr = z(bodyL + radL / 2);
    addProfileZ(A, [[-1.1, DY], [1.1, DY], [1.1, DY + 0.95], [0.9, DY + 1.35], [-0.9, DY + 1.35], [-1.1, DY + 0.95]], bodyL, z(bodyL / 2), C.body);
    addProfileZ(A, [[-1.1, DY], [1.1, DY], [1.1, DY + 1.15], [0.9, DY + 1.55], [-0.9, DY + 1.55], [-1.1, DY + 1.15]], radL, zr, C.body);
    const n = Math.max(2, Math.floor((bodyL - 0.3) / 1.15)), sp = bodyL / n;
    for (const sx of [-1, 1]) {
      for (let i = 0; i <= n; i++) addBox(A, 0.05, 1.3, 0.07, sx * 1.11, DY + 0.65, z(i * sp), C.frame);                       // door posts
      for (let i = 0; i < n; i++) {
        addLouvers(A, sp - 0.4, 0.45, xf(sx * 1.12, DY + 0.8, z((i + 0.5) * sp), sx * Math.PI / 2), C.dark, 0.09, 0.05, C.frame);
        addBox(A, 0.05, 0.16, 0.05, sx * 1.14, DY + 0.4, z((i + 0.5) * sp + 0.3), C.steel);                                   // door handle
        addBox(A, 0.04, 0.05, 0.12, sx * 1.13, DY + 1.0, z((i + 0.5) * sp - 0.3), C.steel);                                     // hinge
      }
      addText(A, unit, 0.24, 0, 0, txtHex, 0.02, xf(sx * 1.115, DY + 0.5, zr, sx * Math.PI / 2), 0.045);
    }
    addLouvers(A, 1.8, 0.8, xf(0, DY + 0.45, z(L), yaw), C.dark, 0.1, 0.06, C.frame);                                          // radiator end grille
    for (const sx of [-1, 1]) addLamp(A, GL, sx * 0.65, DY + 1.0, z(L) + ee * 0.05, 0.34, 0.22, 0.1, yaw, C.frame, C.light, 0.05);   // headlamps
    addCylinder(A, 0.57, 0.57, 0.14, 18, 0, DY + 1.6, zr, 0, 0, 0, C.accent); addCylinder(A, 0.5, 0.5, 0.04, 18, 0, DY + 1.58, zr, 0, 0, 0, C.dark);   // fan shroud
    for (let k = 0; k < 4; k++) A.push({ g: new THREE.BoxGeometry(0.46, 0.02, 0.13).translate(0.25, 0, 0).rotateY(k * Math.PI / 2 + 0.3).translate(0, DY + 1.64, zr), c: C.steel });
    addCylinder(A, 0.07, 0.07, 0.1, 8, 0, DY + 1.64, zr, 0, 0, 0, C.steel);
    for (const a of [0, Math.PI / 3, 2 * Math.PI / 3]) addWire(A, [Math.cos(a) * 0.56, DY + 1.7, zr + Math.sin(a) * 0.56], [-Math.cos(a) * 0.56, DY + 1.7, zr - Math.sin(a) * 0.56], C.steel, 0.012, 4);   // guard bars
    addLouvers(A, 0.9, 1.1, xf(0, DY + 1.36, z(bodyL * 0.5), 0, -Math.PI / 2), C.dark, 0.11, 0.05, C.frame);                  // roof vents
    addBox(A, 0.5, 0.12, 0.45, -0.5, DY + 1.4, z(0.9), C.accent);                                                              // sand fill hatch
    if (twin || front) addExhaust(A, front ? 0.6 : -0.6, DY + 1.35, z(2.1), 1.15, 0.12, C.dark, C.rust, C.heat);
    else addCylinder(A, 0.09, 0.09, 0.45, 8, -0.5, DY + 1.58, z(0.9), 0, 0, 0, C.dark);
    if (front) {                                                                                                                  // bell mount
      for (const sx of [-1, 1]) addBox(A, 0.07, 0.85, 0.07, sx * 0.42, DY + 1.35 + 0.43, bellZ, C.steel);
      addAxleX(A, 0.035, 0.95, 8, 0, bellY, bellZ, C.steel);
      addCylinder(A, 0.07, 0.07, 0.4, 8, 0, bellY + 0.2, bellZ + 0.95, Math.PI / 2, 0, 0, C.accent);                                  // air cylinder
      addWire(A, [0, bellY + 0.2, bellZ + 0.75], [0, bellY + 0.2, bellZ + 0.24], C.chrome, 0.025, 6);
      addHose(A, [[0, bellY + 0.22, bellZ + 1.15], [0.1, bellY - 0.3, bellZ + 1.2], [0.05, DY + 1.45, bellZ + 1.2]], 0.025, C.rubber, C.steel, C.brass, 0.5);
    }
  };
  buildHood(hoodF, 1, hoodFL, true); buildHood(hoodR, -1, hoodRL, false);
  addLathe(bell.solid, [[0.04, -0.03], [0.1, -0.04], [0.16, -0.12], [0.22, -0.26], [0.29, -0.4], [0.31, -0.46], [0.27, -0.46], [0.22, -0.34], [0.15, -0.2], [0.07, -0.09], [0.04, -0.03]], 14, 0, bellY, bellZ, 0, 0, 0, C.brass);
  addBlob(bell.solid, 0.06, 0, 0, bellY - 0.38, bellZ, C.dark, 1, 1.4, 1);
  addBeam(bell.solid, [0, bellY, bellZ], [0, bellY + 0.2, bellZ + 0.24], 0.04, 0.04, C.steel);

  // cab: armour-plated centre cab (built facing sideways so the door sits on the left walkway), riser, roof equipment
  {
    const tmp = [], tg = [];
    addCab(tmp, tg, { cx: 0, cz: 0, fy, w: cabL, d: cabW, h: cabH, grille: true, doorX: 0, hex: C });
    const M = xf(0, 0, zc, -Math.PI / 2);
    for (const q of tmp) { q.g.applyMatrix4(M); cab.solid.push(q); }
    for (const q of tg) { q.g.applyMatrix4(M); cab.glass.push(q); }
    const A = cab.solid, AG = cab.glass;
    for (const sx of [-1, 1]) {                                                                                                  // armour skirt plates with bolts
      const spans = sx > 0 ? [[zc - cabL / 2 + 0.05, zc - 0.4], [zc + 0.4, zc + cabL / 2 - 0.05]] : [[zc - cabL / 2 + 0.05, zc + cabL / 2 - 0.05]];
      for (const [z0, z1] of spans) {
        addBox(A, 0.08, 0.9, z1 - z0, sx * 1.46, fy + 0.5, (z0 + z1) / 2, C.frame);
        for (let z = z0 + 0.2; z < z1 - 0.1; z += 0.4) for (const y of [0.2, 0.8]) addCylinder(A, 0.03, 0.03, 0.04, 6, sx * 1.51, fy + y, z, 0, 0, Math.PI / 2, C.steel);
      }
    }
    for (const ee of [1, -1]) {
      addBox(A, cabW - 0.1, 0.9, 0.08, 0, fy + 0.5, zc + ee * (cabL / 2 + 0.04), C.frame);
      for (let x = -1.2; x <= 1.21; x += 0.4) for (const y of [0.2, 0.8]) addCylinder(A, 0.03, 0.03, 0.04, 6, x, fy + y, zc + ee * (cabL / 2 + 0.09), Math.PI / 2, 0, 0, C.steel);
      for (const sx of [-1, 1]) addLamp(A, AG, sx * 0.9, roofTop + 0.12, zc + ee * 1.68, 0.4, 0.22, 0.16, ee > 0 ? 0 : Math.PI, C.frame, C.light, 0.2);   // roof floods
    }
    const wh = cabH - 0.3, wsill = 0.72;                                                                                          // closed cab door on the left
    addBox(A, 0.06, wsill, 0.66, 1.43, fy + 0.07 + wsill / 2, zc, C.body);
    addBox(A, 0.06, 0.08, 0.66, 1.43, fy + 0.07 + wh - 0.04, zc, C.body);
    for (const s of [-1, 1]) addBox(A, 0.06, wh - wsill, 0.07, 1.43, fy + 0.07 + (wsill + wh) / 2, zc + s * 0.3, C.body);
    AG.push({ g: box(0.03, wh - wsill - 0.1, 0.52, 1.44, fy + 0.07 + (wsill + wh) / 2, zc), c: C.glass });
    addBox(A, 0.05, 0.14, 0.05, 1.47, fy + 0.07 + wsill - 0.15, zc + 0.22, C.steel);
    addBox(A, 0.9, 0.35, 1.2, -0.7, roofTop + 0.175, zc - 0.5, C.accent); addCylinder(A, 0.3, 0.3, 0.04, 14, -0.7, roofTop + 0.37, zc - 0.5, 0, 0, 0, C.dark);   // roof air conditioner
    addBox(A, 0.5, 0.06, 0.4, -0.55, roofTop + 0.03, zc + 0.9, C.frame);
    for (let i = 0; i < 3; i++) addCylinder(A, 0.07, 0.03, 0.34 + i * 0.07, 8, -0.7 + i * 0.15, roofTop + 0.2 + i * 0.035, zc + 0.9, 0, 0, 0, C.brass);   // air horns
    addCylinder(A, 0.14, 0.17, 0.2, 10, 0.75, roofTop + 0.1, zc + 0.85, 0, 0, 0, C.frame);                                      // beacon base
    beacon.glass.push({ g: new THREE.CylinderGeometry(0.16, 0.16, 0.26, 12).translate(0.75, roofTop + 0.35, zc + 0.85), c: C.beacon });
    addBox(beacon.solid, 0.2, 0.14, 0.05, 0.75 + 0.07, roofTop + 0.35, zc + 0.85, C.chrome); addBox(beacon.solid, 0.08, 0.1, 0.08, 0.75 - 0.08, roofTop + 0.35, zc + 0.85, C.dark);
    addCylinder(beacon.solid, 0.025, 0.025, 0.2, 6, 0.75, roofTop + 0.35, zc + 0.85, 0, 0, 0, C.light);
  }
  if (rise > 0.02) {                                                                                                            // riser under a raised cab
    addBox(S, 2.9, rise, 3.3, 0, DY + rise / 2, zc, C.frame);
    if (rise > 0.15) for (const ee of [1, -1]) addHazard(S, 2.4, rise - 0.04, xf(0, DY + rise / 2, zc + ee * 1.66, ee > 0 ? 0 : Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);
    for (let i = 0; i < Math.ceil(rise / 0.2); i++) addBox(S, 0.5, 0.05, 0.3, 1.5, DY + 0.1 + i * 0.2, zc + 0.7, C.wear);
  }

  // wrap-around walkways: grated decks with 4 in kick plates, yellow rails, corner stairs
  for (const sx of [-1, 1]) {
    addGrating(S, 0.5, total - 0.4, xf(sx * 1.35, DY, 0), C.dark, C.steel, 0.1, C.hazard);
    addRail(S, [[sx * 1.56, DY, zE - 1.0], [sx * 1.56, DY, -zE + 1.0]], C.hazard, { h: 1.0, kick: 0, gap: 1.4 });
  }
  for (const ee of [1, -1]) {
    addGrating(S, 2.2, endP, xf(0, DY, ee * (zE - endP / 2 - 0.02)), C.dark, C.steel, 0.1, C.hazard);
    addRail(S, [[-1.05, DY, ee * (zE - 0.12)], [1.05, DY, ee * (zE - 0.12)]], C.hazard, { h: 1.0, kick: 0, gap: 1.4 });
    for (const sx of [-1, 1]) addStair(S, [sx * 1.35, 0.4, ee * (zE + 0.55)], [sx * 1.35, DY, ee * (zE - 0.45)], 0.5, C.frame, C.dark, C.hazard);
  }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Shunting locomotive',
  settings: {
    unitNumber: unitNumber('TL-1500', 'along both sides of its hood'),
    hoodLength: { type: 'choice', default: 'Two', label: 'Engines', affects: 'geometry', options: ['One', 'Two'], describe: 'One engine under a long hood, or two, with the cab between them.' },
    cabElevation: { type: 'range', default: 0.3, min: 0, max: 1, step: 0.05, label: 'Cab raised by', affects: 'geometry', describe: 'Low on the deck (0), or up on a tower with taller windows (1).' },
    couplerType: { type: 'choice', default: 'Knuckle', label: 'Couplers', affects: 'geometry', options: ['Knuckle', 'Rotary'], describe: 'Ordinary couplers, or ones that let wagons be turned over while they stay coupled.' },
  },
  rig: {
    wheels: { axis: 'x', range: [-360, 360], driver: 'roll', gain: 112.8, nodes: ['wheelsetA', 'wheelsetB', 'wheelsetC', 'wheelsetD'], describe: 'Its wheels turn as it drives.' },
    couplers: { axis: 'y', range: [-14, 14], nodes: ['couplerF', 'couplerR'], describe: 'Its couplers swing.' },
    beacon: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3.6, describe: 'The beacon on its roof turns.' },
    bell: { axis: 'x', range: [-30, 30], describe: 'Its bell swings.' },
  },
  build,
});
