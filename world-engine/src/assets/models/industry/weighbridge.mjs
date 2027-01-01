/*
 * The gate of a works: trucks stop on a scale level with the road, first empty and then full, and the difference is what
 * they carry. The clerk sits between the lanes.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addBeam, addBlob, addBollard, addBox, addCageLadder, addCrashRail, addCylinder, addEyewash, addFoamStation,
  addGrating, addHazard, addHose, addLamp, addLathe, addLouvers, addMusterSign, addProfileX, addRail,
  addSpeedSign, addStair, addText, addWire, box, lerpHex, makeNode, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const dual = p.laneConfiguration !== 'One';
  const road = p.scalePlatformLength === '32 m, for a road train';
  const gantryOn = p.overheadGantry;
  const tag = p.unitNumber;

  // layout constants
  const LP = road ? 32.25 : 18.0, RA = 4.2, LT = LP + 2 * RA;        // platform assembly length, ramp length, total
  const segs = road ? [[-LP / 2, -0.125], [0.125, LP / 2]] : [[-LP / 2, LP / 2]];
  const lanes = dual ? [-1, 1] : [-1];                                // lane sign s: centre x = s * LX, trucks enter at z = s * LT / 2
  const LX = 5.4, PW = 4.8, DT = 0.32, CURB = 2.55, IH = 0.15;        // lane offset, deck width, deck top, curb offset, island height
  const PX = 2.38;                                                    // furniture line on the island (poles, booms, terminals)
  const zg = -(LP / 2 + 1.2), GX = 8.9, TB = 6.9, TT = 7.9;           // gantry z, leg x, bottom / top chord heights
  const steelDark = lerpHex(C.steel, C.dark, 0.4);

  // nodes
  const root = makeNode('root');
  const cabin = makeNode('cabin', [0, 1.1, 0], root);
  const yTop = 4.0;
  const roofBeacon = makeNode('roofBeacon', [1.0, yTop + 0.2, 2.6], cabin);
  const gantry = makeNode('gantry', [0, 0, zg], root);
  const bdefs = [[-1, 1], [-1, -1], [1, 1], [1, -1]];                 // [lane sign, +1 entry / -1 exit]
  const bz = (s, e) => e * s * (LT / 2 - 0.6);
  const booms = bdefs.map(([s, e], i) => makeNode('boom' + (i + 1), [s * 2.61, 1.0, bz(s, e)], root));
  const capsules = [-1, 1].map((s, i) => makeNode(i ? 'capsuleR' : 'capsuleL', [s * PX, 1.75, s * 1.7], root));
  const R = root.solid, RG = root.glass;
  const place = (src, dst, T) => { for (const q of src) { q.g.applyMatrix4(T); dst.push(q); } };

  // ground: asphalt apron, lane markings, traffic island
  const ax0 = dual ? -17.4 : -9.6, ax1 = dual ? 17.4 : 9.6, azL = LT + 4.4;
  addBox(R, ax1 - ax0, 0.04, azL, (ax0 + ax1) / 2, 0.02, 0, C.frame);
  const ix0 = -2.7, ix1 = dual ? 2.7 : 6.4;
  addBox(R, ix1 - ix0, IH, LT - 0.6, (ix0 + ix1) / 2, IH / 2, 0, C.concrete);
  addBox(R, ix1 - ix0 + 0.2, 0.06, LT - 0.4, (ix0 + ix1) / 2, 0.03 + 0.04, 0, C.concrete);          // island nose lip
  if (dual) {
    for (const s of [-1, 1]) {
      for (const lx of [11.0, 15.0]) addBox(R, 0.16, 0.012, LT + 3.6, s * lx, 0.046, 0, C.white);           // bypass edge lines
      for (let z = -LT / 2 + 1; z < LT / 2 - 1; z += 3.0) addBox(R, 0.14, 0.012, 1.6, s * 13.0, 0.046, z, C.white);   // dashed centre line
      addCrashRail(R, [[s * 9.9, 0, -LT / 2 + 0.6], [s * 9.9, 0, LT / 2 - 0.6]], C.steel, C.frame);
      // 60 km/h sign at the bypass entry (faces oncoming traffic)
      addSpeedSign(R, xf(s * 15.6, 0.04, s * (LT / 2 - 3.0), s > 0 ? 0 : Math.PI), '60', C.steel, C.signal, C.white, C.dark);
    }
  }

  // scale lanes: foundations, steel decks, ramps, curbs, wheel guides, stencils, junction boxes
  for (const s of lanes) {
    const X = s * LX;
    for (const [a, b] of segs) {
      const len = b - a, zc = (a + b) / 2;
      addBox(R, PW + 0.4, 0.07, len + 0.2, X, 0.075, zc, C.concrete);                                  // foundation slab
      addBox(R, PW, 0.05, len, X, DT - 0.025, zc, steelDark);                                        // deck plate
      for (const sx of [-1, 1]) {
        addBox(R, 0.12, 0.22, len, X + sx * (PW / 2 - 0.06), 0.18, zc, C.frame);                       // side girders
        addBox(R, 0.18, 0.03, len, X + sx * (PW / 2 - 0.12), DT + 0.005, zc, C.accent);                // edge stripe
        for (const zz of [a + 0.18, b - 0.18]) addCylinder(R, 0.045, 0.045, 0.035, 6, X + sx * (PW / 2 - 0.3), DT + 0.017, zz, 0, 0, 0, C.chrome);   // hold-down bolts
      }
      for (let z = a + 0.5; z < b - 0.3; z += 0.9) addBox(R, PW - 0.6, 0.012, 0.1, X, DT + 0.006, z, C.wear);   // wear ribs
    }
    if (road) addBox(R, PW - 0.2, 0.16, 0.25, X, 0.2, 0, C.dark);                                     // expansion-joint seal
    // approach ramps
    addProfileX(R, [[LP / 2, 0], [LP / 2 + RA, 0], [LP / 2, DT]], PW, X, C.concrete);
    addProfileX(R, [[-LP / 2, 0], [-LP / 2, DT], [-LP / 2 - RA, 0]], PW, X, C.concrete);
    // safety curbs with black slats
    for (const sx of [-1, 1]) {
      const cx = X + sx * CURB;
      addProfileX(R, [[-LT / 2, 0], [-LT / 2, 0.12], [-LP / 2, 0.46], [LP / 2, 0.46], [LT / 2, 0.12], [LT / 2, 0]], 0.3, cx, C.hazard);
      for (let z = -LP / 2 + 0.5; z < LP / 2 - 0.3; z += 1.0) addBox(R, 0.31, 0.02, 0.5, cx, 0.466, z, C.hazardDark);
      // wheel-guide pipe on short posts, with flared mouths
      const gx = X + sx * 2.12, gy = DT + 0.3, ge = LP / 2 - 0.2;
      addWire(R, [gx, gy, -ge], [gx, gy, ge], C.hazard, 0.05, 8);
      for (const e of [-1, 1]) addWire(R, [gx, gy, e * ge], [X + sx * 2.34, DT + 0.2, e * (LP / 2 + 0.5)], C.hazard, 0.05, 8);
      for (let z = -ge + 0.3; z <= ge - 0.2; z += 3.0) { addWire(R, [gx, DT, z], [gx, gy, z], C.steel, 0.04, 5); addBox(R, 0.16, 0.025, 0.16, gx, DT + 0.012, z, C.steel); }
    }
    // stencils on the deck, readable from the approach
    const zt = s * (LP / 2 - 2.0), ryT = s < 0 ? Math.PI : 0;
    addText(R, tag, 0.34, 0, 0, C.hazard, 0.012, xf(X, DT + 0.01, zt, ryT, -Math.PI / 2), 0.05);
    addText(R, 'MAX 120 T', 0.2, 0, 0, C.white, 0.012, xf(X, DT + 0.01, zt - s * 0.0, ryT, -Math.PI / 2).multiply(xf(0, -0.5, 0)), 0.03);
    // junction box and conduit on the outer side of the deck
    const jx = X + s * 3.1, jz = (segs[0][0] + segs[0][1]) / 2 + (road ? -6 : 3);
    addCylinder(R, 0.04, 0.04, 0.9, 6, jx, 0.45, jz, 0, 0, 0, C.steel);
    addBox(R, 0.4, 0.5, 0.25, jx, 1.0, jz, C.accent);
    addBox(R, 0.34, 0.44, 0.02, jx, 1.0, jz + 0.135, C.frame);
    addBox(R, 0.05, 0.1, 0.03, jx + 0.12, 1.0, jz + 0.16, C.chrome);
    addWire(R, [jx, 0.12, jz], [X + s * 2.5, 0.12, jz], C.steel, 0.035, 6);
  }

  // control island: plinth, stair, rails, bollards, ground facilities
  const y0 = 1.1;
  addBox(R, 4.2, y0 - IH, 8.4, 0, (y0 + IH) / 2, 0, C.concrete);                                      // plinth
  addBox(R, 4.34, 0.1, 8.54, 0, y0 - 0.05, 0, C.concrete);                                             // plinth cap with lip
  for (const sx of [-1, 1]) addHazard(R, 6.2, 0.4, xf(sx * 2.105, 0.6, 0, sx * Math.PI / 2), C.hazard, C.hazardDark, 0.2, 0.04);
  addHazard(R, 2.4, 0.4, xf(0, 0.6, -4.205, Math.PI), C.hazard, C.hazardDark, 0.2, 0.04);
  addStair(R, [0, IH, 5.95], [0, y0, 4.15], 1.0, C.frame, C.wear, C.hazard);
  addRail(R, [[-0.6, y0, 4.1], [-2.0, y0, 4.1], [-2.0, y0, -4.1], [2.0, y0, -4.1], [2.0, y0, 4.1], [0.6, y0, 4.1]], C.hazard, { h: 1.05, gap: 1.6, kick: 0.1 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBollard(R, sx * 2.45, sz * 4.8, 1.1, C.hazard, C.hazardDark, C.dark);
  // ground facilities
  addEyewash(R, xf(0.3, IH, -6.2, Math.PI), C.hazard, C.frame, C.steel, C.sign, C.white);
  addFoamStation(R, xf(0.5, IH, -8.3, Math.PI), C.signal, C.dark, C.steel, C.white);
  addMusterSign(R, xf(0, IH, 8.3, 0), C.steel, C.sign, C.white);
  if (!dual) {
    // service yard on the free side: power cabinet with louvres, bollards, tagged enclosure
    addBox(R, 1.6, 1.8, 0.9, 5.0, IH + 0.9, -2.0, C.body);
    addBox(R, 1.7, 0.08, 1.0, 5.0, IH + 1.84, -2.0, C.frame);
    addLouvers(R, 1.2, 0.9, xf(5.0, IH + 1.1, -2.0 + 0.46), C.frame, 0.14, 0.06, C.body);
    addText(R, tag, 0.16, 0, 0, C.hazardDark, 0.012, xf(5.0, IH + 1.55, -2.0 + 0.47), 0.03);
    for (const bx of [4.0, 6.0]) for (const bzz of [-3.2, -0.8]) addBollard(R, bx, bzz, 1.1, C.hazard, C.hazardDark, C.dark);
    addCrashRail(R, [[6.2, 0, 3.0], [6.2, 0, 10.0]], C.steel, C.frame);
  }

  // dispatch cabin: armoured panels, ballistic glazing, door, tray + grille per lane, interior, roof equipment
  const CB = cabin.solid, CG = cabin.glass;
  const CW = 3.4, CL = 6.4, WT = 0.12;
  const yb = y0 + 0.12, yArm = yb + 0.85, yGl0 = yArm + 0.05, yGl1 = yGl0 + 1.4;           // floor top, armour top, glass bottom, glass top
  addBox(CB, CW, 0.12, CL, 0, y0 + 0.06, 0, C.frame);                                          // floor frame
  addBox(CB, CW + 0.16, 0.1, CL + 0.16, 0, y0 + 0.17, 0, C.steel);                              // sill beam skirt
  // lane-side walls
  const NP = 4, stepZ = (CL - 0.4) / NP;
  for (const sx of [-1, 1]) {
    const wx = sx * (CW / 2 - WT / 2), fx = sx * (CW / 2 - 0.07);
    addBox(CB, WT, 0.85, CL, wx, yb + 0.425, 0, C.body);                                       // armour panel
    for (let z = -CL / 2 + 0.4; z <= CL / 2 - 0.3; z += 0.6) for (const yy of [yb + 0.12, yb + 0.73]) addBox(CB, 0.03, 0.045, 0.045, sx * (CW / 2 + 0.01), yy, z, C.chrome);   // bolt rows
    addBox(CB, 0.24, 0.06, CL + 0.04, sx * (CW / 2 + 0.0), yArm + 0.03, 0, C.steel);          // window sill ledge
    addBox(CB, 0.2, 0.46, CL + 0.04, sx * (CW / 2 - 0.06), yGl1 + 0.23, 0, C.trim);           // head fascia
    addBox(CB, 0.22, 0.06, CL + 0.08, sx * (CW / 2 - 0.06), yGl1 + 0.03, 0, C.accent);        // fascia band
    for (const yy of [yGl0 + 0.03, yGl1 - 0.03]) addBox(CB, 0.14, 0.06, CL - 0.1, fx, yy, 0, C.dark);   // sill / head frames
    for (let k = 0; k <= NP; k++) addBox(CB, 0.16, 1.4, 0.16, fx, (yGl0 + yGl1) / 2, -CL / 2 + 0.2 + k * stepZ, C.dark);   // mullions
    for (let k = 0; k < NP; k++) CG.push({ g: box(0.09, 1.3, stepZ - 0.16, fx, (yGl0 + yGl1) / 2, -CL / 2 + 0.2 + (k + 0.5) * stepZ), c: C.glass });   // ballistic panes
    // speaker grille + intercom plate low on the armour panel
    const dzs = lanes.includes(sx) ? sx : 1;
    addLouvers(CB, 0.3, 0.42, xf(sx * (CW / 2 + 0.015), yb + 0.45, dzs * 2.2, sx * Math.PI / 2), C.frame, 0.1, 0.05, C.dark);
    if (lanes.includes(sx)) {
      addBox(CB, 0.3, 0.04, 0.8, sx * (CW / 2 + 0.2), yArm + 0.08, dzs * 1.0, C.steel);           // transaction tray
      addBox(CB, 0.3, 0.07, 0.03, sx * (CW / 2 + 0.2), yArm + 0.11, dzs * 1.0 + 0.4, C.steel);
      addBox(CB, 0.05, 0.26, 0.26, sx * (CW / 2 + 0.03), 1.75, dzs * 1.0, C.brass);            // tube port plate
    }
  }
  // end walls: -z solid with glazing, +z with the door
  const ezW = -(CL / 2 - WT / 2);
  addBox(CB, CW, 0.85, WT, 0, yb + 0.425, ezW, C.body);
  addBox(CB, CW, 0.46, 0.2, 0, yGl1 + 0.23, -(CL / 2 - 0.06), C.trim);
  addBox(CB, CW, 0.06, 0.22, 0, yGl1 + 0.03, -(CL / 2 - 0.06), C.accent);
  for (let k = 0; k <= 2; k++) addBox(CB, 0.16, 1.4, 0.16, -CW / 2 + 0.2 + k * (CW - 0.4) / 2, (yGl0 + yGl1) / 2, -(CL / 2 - 0.07), C.dark);
  for (let k = 0; k < 2; k++) CG.push({ g: box((CW - 0.4) / 2 - 0.16, 1.3, 0.09, -CW / 2 + 0.2 + (k + 0.5) * (CW - 0.4) / 2, (yGl0 + yGl1) / 2, -(CL / 2 - 0.07)), c: C.glass });
  for (const yy of [yGl0 + 0.03, yGl1 - 0.03]) addBox(CB, CW - 0.1, 0.06, 0.14, 0, yy, -(CL / 2 - 0.07), C.dark);
  const ezE = CL / 2 - WT / 2;
  for (const sx of [-1, 1]) {
    addBox(CB, 1.25, 0.85, WT, sx * 1.075, yb + 0.425, ezE, C.body);                             // lower panels either side of the door
    addBox(CB, 0.16, 1.4, 0.16, sx * 1.62, (yGl0 + yGl1) / 2, CL / 2 - 0.07, C.dark);
    addBox(CB, 0.14, 2.1, 0.16, sx * 0.5, yb + 1.05, CL / 2 - 0.07, C.dark);                       // door jambs
    CG.push({ g: box(1.0, 1.3, 0.09, sx * 1.06, (yGl0 + yGl1) / 2, CL / 2 - 0.07), c: C.glass });
  }
  for (const yy of [yGl0 + 0.03, yGl1 - 0.03]) addBox(CB, CW - 0.1, 0.06, 0.14, 0, yy, CL / 2 - 0.07, C.dark);
  addBox(CB, CW, 0.46, 0.2, 0, yGl1 + 0.23, CL / 2 - 0.06, C.trim);
  addBox(CB, CW, 0.06, 0.22, 0, yGl1 + 0.03, CL / 2 - 0.06, C.accent);
  addBox(CB, 0.9, 0.3, 0.1, 0, yb + 2.17, CL / 2 - 0.05, C.body);                                // transom over the door
  addBox(CB, 0.82, 2.0, 0.08, 0, yb + 1.0, CL / 2 - 0.04, C.body);                              // door leaf
  CG.push({ g: box(0.5, 0.7, 0.04, 0, yb + 1.35, CL / 2 + 0.0), c: C.glass });
  addBox(CB, 0.58, 0.78, 0.03, 0, yb + 1.35, CL / 2 - 0.01, C.dark);                              // vision frame
  addBox(CB, 0.04, 0.5, 0.06, 0.32, yb + 1.0, CL / 2 + 0.06, C.chrome);                          // push bar
  for (const yy of [0.25, 1.0, 1.75]) addCylinder(CB, 0.03, 0.03, 0.16, 6, -0.42, yb + yy, CL / 2 - 0.03, 0, 0, 0, C.steel);   // hinge barrels
  addBox(CB, 0.4, 0.2, 0.02, -0.0, yb + 0.35, CL / 2 + 0.05, C.hazard);
  addText(CB, tag, 0.1, 0, 0, C.hazardDark, 0.01, xf(0, yb + 0.35, CL / 2 + 0.065), 0.02);
  // roof slab, edge, equipment
  addBox(CB, CW + 0.5, 0.12, CL + 0.5, 0, yTop + 0.06, 0, C.steel);
  for (const sx of [-1, 1]) addBox(CB, 0.08, 0.1, CL + 0.5, sx * (CW / 2 + 0.21), yTop + 0.17, 0, C.accent);
  for (const sz of [-1, 1]) addBox(CB, CW + 0.5, 0.1, 0.08, 0, yTop + 0.17, sz * (CL / 2 + 0.21), C.accent);
  const yR = yTop + 0.12;
  addBox(CB, 1.0, 0.75, 0.4, 0.8, yR + 0.375, -1.8, C.wear);                                          // AC condenser
  addCylinder(CB, 0.3, 0.3, 0.04, 12, 0.8, yR + 0.77, -1.8, 0, 0, 0, C.dark);
  addBox(CB, 0.52, 0.02, 0.04, 0.8, yR + 0.8, -1.8, C.chrome); addBox(CB, 0.04, 0.02, 0.52, 0.8, yR + 0.8, -1.8, C.chrome);   // fan guard cross
  addLouvers(CB, 0.8, 0.55, xf(0.8, yR + 0.375, -1.8 + 0.21), C.frame, 0.1, 0.05, C.dark);
  addHose(CB, [[0.4, yR + 0.1, -1.6], [0.2, yR + 0.05, -0.6], [-0.2, yR + 0.05, 0.4]], 0.03, C.dark, C.steel, C.brass, 0.7);
  addWire(CB, [-1.0, yR, 2.2], [-1.0, yR + 1.9, 2.2], C.steel, 0.04, 6);                              // antenna mast
  for (const [dy, w] of [[1.8, 0.7], [1.45, 0.55], [1.1, 0.4]]) addBox(CB, w, 0.02, 0.02, -1.0, yR + dy, 2.2, C.chrome);
  addWire(CB, [-1.0, yR + 1.9, 2.2], [-1.0, yR + 2.6, 2.2], C.chrome, 0.012, 4);
  for (const [dx, dz] of [[-1.6, 1.4], [-0.4, 3.0], [-1.6, 3.0]]) addWire(CB, [-1.0, yR + 1.2, 2.2], [dx, yR, dz], C.dark, 0.008, 3);   // guys
  addWire(CB, [-0.4, yR, 0.5], [-0.4, yR + 0.95, 0.5], C.steel, 0.04, 6);                              // dish post + dish
  addLathe(CB, [[0.02, 0], [0.2, 0.04], [0.38, 0.14]], 14, -0.4, yR + 0.98, 0.5, 1.0, 0, 0, C.wear);
  addWire(CB, [-0.4, yR + 0.99, 0.5], [-0.4, yR + 0.99 + 0.5 * Math.cos(1.0), 0.5 + 0.5 * Math.sin(1.0)], C.steel, 0.012, 4);
  addBox(CB, 0.06, 0.06, 0.06, -0.4, yR + 0.99 + 0.5 * Math.cos(1.0), 0.5 + 0.5 * Math.sin(1.0), C.dark);
  addCylinder(CB, 0.15, 0.17, 0.1, 10, 1.0, yTop + 0.17, 2.6, 0, 0, 0, C.frame);                     // beacon base
  roofBeacon.solid.push({ g: box(0.02, 0.1, 0.08, 0, 0, 0).translate(1.0, yTop + 0.32, 2.6), c: C.chrome });
  roofBeacon.solid.push({ g: new THREE.CylinderGeometry(0.03, 0.12, 0.04, 10).translate(1.0, yTop + 0.44, 2.6), c: C.frame });
  roofBeacon.glass.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 10).translate(1.0, yTop + 0.32, 2.6), c: C.beacon });
  // interior
  const yf = yb;
  addBox(CB, 2.7, 0.05, 0.8, 0, yf + 0.76, -2.65, C.wear);                                           // desk top
  for (const sx of [-1, 1]) addBox(CB, 0.5, 0.74, 0.7, sx * 1.1, yf + 0.37, -2.65, C.frame);
  for (const sx of [-0.65, 0.25]) {
    addBox(CB, 0.5, 0.3, 0.04, sx, yf + 1.18, -2.8, C.dark);                                         // monitor
    CG.push({ g: box(0.44, 0.24, 0.02, sx, yf + 1.18, -2.77), c: C.light });
    addBox(CB, 0.06, 0.2, 0.06, sx, yf + 0.9, -2.85, C.steel);
    addBox(CB, 0.4, 0.015, 0.14, sx, yf + 0.795, -2.4, C.dark);                                      // keyboard
  }
  addBox(CB, 0.5, 0.08, 0.5, 0.0, yf + 0.5, -1.6, C.dark);                                          // chair
  addBox(CB, 0.5, 0.5, 0.06, 0.0, yf + 0.8, -1.35, C.dark);
  addCylinder(CB, 0.04, 0.04, 0.4, 6, 0, yf + 0.25, -1.6, 0, 0, 0, C.steel);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; addBox(CB, 0.34, 0.04, 0.04, Math.cos(a) * 0.17, yf + 0.04, -1.6 + Math.sin(a) * 0.17, C.steel); }
  addBox(CB, 0.7, 1.7, 0.6, 1.2, yf + 0.85, 2.5, C.dark);                                           // rack cabinet
  for (let k = 0; k < 5; k++) addBox(CB, 0.5, 0.05, 0.02, 1.2, yf + 0.5 + k * 0.28, 2.2, C.frame);
  for (let k = 0; k < 5; k++) CG.push({ g: box(0.06, 0.03, 0.02, 1.4, yf + 0.5 + k * 0.28, 2.21), c: C.sign });
  for (const z of [-1.2, 1.2]) CG.push({ g: box(1.4, 0.04, 0.2, 0, yTop - 0.04, z), c: C.light });     // strip lights
  addBox(CB, 0.9, 0.03, 0.5, -1.0, yf + 0.9, 2.9, C.wear);                                           // wall shelf with a coffee machine
  addBox(CB, 0.2, 0.3, 0.2, -1.2, yf + 1.08, 2.9, C.frame);

  // pneumatic ticket tubes, driver terminals, alpr + signal poles, boom barriers (per lane)
  const mkCamera = (S, Gt, T) => {
    const cs = [], cg = [];
    addBox(cs, 0.2, 0.2, 0.5, 0, 0, 0, C.dark);
    addCylinder(cs, 0.075, 0.075, 0.14, 8, 0, 0, 0.3, Math.PI / 2, 0, 0, C.frame);
    addBox(cs, 0.26, 0.02, 0.62, 0, 0.13, 0.05, C.steel);
    cg.push({ g: new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8).rotateX(Math.PI / 2).translate(0, 0, 0.375), c: C.glass });
    place(cs, S, T); place(cg, Gt, T);
  };
  const mkIR = (S, Gt, T) => {
    const cs = [], cg = [];
    addBox(cs, 0.34, 0.26, 0.1, 0, 0, 0, C.frame);
    cg.push({ g: box(0.28, 0.2, 0.02, 0, 0, 0.06), c: C.light });
    place(cs, S, T); place(cg, Gt, T);
  };

  for (const s of lanes) {
    const px = s * PX, ry = s > 0 ? 0 : Math.PI, dz = s;
    // pneumatic ticket tube: cabin port -> island -> terminal
    const TY = 1.75, TR = 0.07;
    addWire(RG, [s * 1.72, TY, dz * 1.0], [px, TY, dz * 1.0], C.glass, TR, 8);
    addWire(RG, [px, TY, dz * 1.0], [px, TY, dz * 5.5], C.glass, TR, 8);
    addWire(RG, [px, TY, dz * 5.5], [px, 2.5, dz * 5.5], C.glass, TR, 8);
    addWire(RG, [px, 2.5, dz * 5.5], [px, 2.5, dz * 5.8], C.glass, TR, 8);
    for (const [ex, ey, ez] of [[px, TY, dz * 1.0], [px, TY, dz * 5.5], [px, 2.5, dz * 5.5]]) addBlob(R, 0.1, 0, ex, ey, ez, C.brass);
    for (let z = 1.8; z < 5.4; z += 1.2) addCylinder(R, 0.1, 0.1, 0.05, 8, px, TY, dz * z, Math.PI / 2, 0, 0, C.brass);
    for (const z of [2.6, 4.2]) { addBox(R, 0.08, TY - IH - TR, 0.08, px, (TY - TR + IH) / 2, dz * z, C.steel); addBox(R, 0.2, 0.04, 0.2, px, TY - TR - 0.02, dz * z, C.steel); }
    // capsule (slides along the tube)
    const cp = capsules[s < 0 ? 0 : 1];
    addCylinder(cp.solid, 0.045, 0.045, 0.3, 8, px, TY, dz * 1.7, Math.PI / 2, 0, 0, C.brass);
    for (const e of [-1, 1]) addBlob(cp.solid, 0.045, 0, px, TY, dz * 1.7 + e * 0.15, C.chrome);
    // driver terminal pedestal
    const pedZ = dz * 6.0;
    addBox(R, 0.14, 2.0, 0.14, px, IH + 1.0, pedZ, C.steel);
    addBox(R, 0.3, 0.04, 0.3, px, IH + 0.02, pedZ, C.steel);
    const tS = [], tG = [];
    addBox(tS, 0.6, 0.8, 0.3, 0, 0, 0, C.accent);
    addBox(tS, 0.66, 0.03, 0.34, 0, 0.415, 0.02, C.frame);                                           // visor hood
    tG.push({ g: box(0.4, 0.24, 0.02, 0, 0.18, 0.16), c: C.light });                                  // screen
    addBox(tS, 0.44, 0.28, 0.01, 0, 0.18, 0.152, C.dark);
    for (let i = -1; i <= 1; i++) for (let j = 0; j < 3; j++) addBox(tS, 0.07, 0.06, 0.03, i * 0.1, -0.06 - j * 0.09, 0.16, C.wear);   // keypad
    addBox(tS, 0.2, 0.04, 0.05, 0.18, -0.3, 0.16, C.dark);                                           // card reader slot
    addBox(tS, 0.22, 0.05, 0.05, -0.17, -0.3, 0.16, C.hazard);                                      // ticket slot
    addLouvers(tS, 0.14, 0.14, xf(0.2, -0.12, 0.155), C.frame, 0.05, 0.02, C.dark);                  // intercom grille
    place(tS, R, xf(px, IH + 2.5 - 0.1, pedZ, s * Math.PI / 2)); place(tG, RG, xf(px, IH + 2.5 - 0.1, pedZ, s * Math.PI / 2));
    // entry pole: traffic signal + ALPR camera; exit pole: go signal + ALPR camera
    for (const entry of [true, false]) {
      const pz = (entry ? s : -s) * (LT / 2 - 1.6), ph = entry ? 4.2 : 3.1;
      const T0 = xf(px, IH, pz, ry), S = [], Gt = [];
      addBox(S, 0.3, 0.04, 0.3, 0, 0.02, 0, C.steel);
      addCylinder(S, 0.07, 0.09, ph, 10, 0, ph / 2, 0, 0, 0, 0, C.steel);
      for (const [bx, bzz] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) addCylinder(S, 0.02, 0.02, 0.06, 5, bx, 0.07, bzz, 0, 0, 0, C.chrome);
      const n = entry ? 3 : 2, hy = ph - (entry ? 0.15 : 0.0) - n * 0.15;
      addBox(S, 0.34, n * 0.3 + 0.1, 0.26, 0, ph - n * 0.15 - 0.0, 0.12, C.dark);                       // signal housing
      addBox(S, 0.46, n * 0.3 + 0.2, 0.03, 0, ph - n * 0.15, -0.02, C.frame);                          // back plate
      const cols = entry ? [C.signal, C.beacon, C.sign] : [C.signal, C.sign];
      cols.forEach((col, i) => {
        const ly = ph - n * 0.15 + (n * 0.3) / 2 - 0.15 - i * 0.3;
        Gt.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.04, 12).rotateX(Math.PI / 2).translate(0, ly, 0.255), c: col });
        addBox(S, 0.26, 0.04, 0.14, 0, ly + 0.13, 0.31, C.frame);                                      // visor
      });
      place(S, R, T0); place(Gt, RG, T0);
      const CS = [], CGt = [];
      addBox(CS, 0.08, 0.08, 0.34, 0, 0, 0.17, C.steel);
      mkCamera(CS, CGt, xf(0, 0, 0.42, 0, 0.28));
      mkIR(CS, CGt, xf(0.3, 0, 0.3, 0, 0.1));
      place(CS, R, T0.clone().multiply(xf(0, 2.0, 0))); place(CGt, RG, T0.clone().multiply(xf(0, 2.0, 0)));
    }
  }

  // boom barriers
  bdefs.forEach(([s, e], i) => {
    if (!lanes.includes(s)) return;
    const z = bz(s, e), nd = booms[i], hx = s * PX;
    addBox(R, 0.46, 1.0, 0.5, hx, IH + 0.5, z, C.body);                                              // housing
    addBox(R, 0.52, 0.06, 0.56, hx, IH + 1.03, z, C.frame);
    addBox(R, 0.4, 0.5, 0.02, hx - s * 0.0, IH + 0.5, z + 0.26, C.hazard);
    addText(R, 'STOP', 0.08, 0, 0, C.hazardDark, 0.01, xf(hx, IH + 0.5, z + 0.275, 0), 0.016);
    addBox(R, 0.04, 0.4, 0.3, hx + s * 0.235, IH + 0.5, z, C.frame);                                 // arm slot cheek
    RG.push({ g: box(0.16, 0.1, 0.16, hx, IH + 1.11, z), c: C.beacon });                              // beacon lamp
    addBox(R, 0.22, 0.04, 0.22, hx, IH + 1.07, z, C.frame);
    addBox(R, 0.1, 0.95, 0.1, s * 8.2, 0.5, z, C.hazard);                                            // arm rest post + fork
    for (const dzz of [-0.07, 0.07]) addBox(R, 0.12, 0.14, 0.025, s * 8.2, 1.0, z + dzz, C.hazardDark);
    const B = nd.solid, ax = s * 2.61, segN = 11, segL = 0.5;
    addCylinder(B, 0.1, 0.1, 0.16, 10, ax, 1.0, z, Math.PI / 2, 0, 0, C.steel);
    for (let k = 0; k < segN; k++) addBox(B, segL, 0.14, 0.08, ax + s * (0.1 + segL * (k + 0.5)), 1.0, z, k % 2 ? C.hazardDark : C.hazard);
    addBox(B, 0.04, 0.16, 0.1, ax + s * (0.1 + segL * segN + 0.02), 1.0, z, C.chrome);
  });

  // overhead gantry: twin-leg portals, box truss, catwalk, ladder, alpr cameras, scanner, weight boards, floodlights
  if (gantryOn) {
    const G = gantry.solid, GG = gantry.glass;
    const tzh = 0.45;
    for (const sx of [-1, 1]) for (const dzz of [-1, 1]) {
      const lx = sx * GX, lz = zg + dzz * tzh;
      addBox(G, 0.32, TT + 0.15, 0.32, lx, (TT + 0.15) / 2, lz, C.steel);                              // leg
      addBox(G, 0.8, 0.06, 0.8, lx, 0.03, lz, C.steel);                                                 // base plate
      for (const [bx, bzz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) addCylinder(G, 0.03, 0.03, 0.1, 6, lx + bx, 0.09, lz + bzz, 0, 0, 0, C.chrome);
      addBeam(G, [lx, 5.6, lz], [lx - sx * 1.3, TB - 0.05, lz], 0.12, 0.14, C.steel);                    // knee brace
    }
    for (const sx of [-1, 1]) {
      const lx = sx * GX;                                                                                // leg X-bracing
      for (const [ya, yb2] of [[0.4, 2.2], [2.2, 4.0], [4.0, 5.8]]) {
        addWire(G, [lx, ya, zg - tzh], [lx, yb2, zg + tzh], C.steel, 0.035, 4);
        addWire(G, [lx, yb2, zg - tzh], [lx, ya, zg + tzh], C.steel, 0.035, 4);
      }
      addBox(G, 0.2, 0.1, 2 * tzh, lx, 5.8, zg, C.steel);
    }
    // box truss
    for (const dzz of [-1, 1]) for (const yy of [TB, TT]) addBeam(G, [-GX - 0.4, yy, zg + dzz * tzh], [GX + 0.4, yy, zg + dzz * tzh], 0.14, 0.14, C.steel);
    const nP = 16, tx = (i) => -GX + i * (2 * GX) / nP;
    for (let i = 0; i <= nP; i++) {
      for (const dzz of [-1, 1]) {
        addWire(G, [tx(i), TB, zg + dzz * tzh], [tx(i), TT, zg + dzz * tzh], C.steel, 0.035, 4);
        if (i < nP) addWire(G, i % 2 ? [tx(i), TT, zg + dzz * tzh] : [tx(i), TB, zg + dzz * tzh], i % 2 ? [tx(i + 1), TB, zg + dzz * tzh] : [tx(i + 1), TT, zg + dzz * tzh], C.steel, 0.035, 4);
      }
      for (const yy of [TB, TT]) addBox(G, 0.07, 0.07, 2 * tzh, tx(i), yy, zg, C.steel);
    }
    // catwalk, rails, caged ladder
    addGrating(G, 0.9, 2 * GX, xf(0, TT + 0.1, zg, Math.PI / 2), C.dark, C.steel, 0.1, C.frame);
    addRail(G, [[-GX + 0.7, TT + 0.1, zg - 0.55], [GX, TT + 0.1, zg - 0.55], [GX, TT + 0.1, zg + 0.55], [-GX, TT + 0.1, zg + 0.55], [-GX, TT + 0.1, zg - 0.1]], C.hazard, { h: 1.05, gap: 1.5, kick: 0.1 });
    addCageLadder(G, -GX, zg - tzh - 0.3, 0.3, TT + 0.2, C.steel, C.steel, -1);
    // lane equipment
    for (const s of lanes) {
      const X = s * LX, fd = s, ryG = fd < 0 ? Math.PI : 0, fz = zg + fd * (tzh + 0.07);
      // ALPR cameras on drop brackets + IR illuminators
      for (const dx of [-1.0, 1.0]) {
        addBeam(G, [X + dx, TB, zg + fd * tzh], [X + dx, TB - 0.38, zg + fd * (tzh + 0.2)], 0.07, 0.07, C.steel);
        mkCamera(G, GG, xf(X + dx, TB - 0.5, zg + fd * (tzh + 0.3), ryG, 0.55));
        mkIR(G, GG, xf(X + dx * 1.45, TB - 0.45, zg + fd * (tzh + 0.28), ryG, 0.5));
      }
      // profile scanner inside the truss
      addBox(G, 0.9, 0.45, 0.7, X, 7.4, zg, C.dark);
      addBox(G, 0.8, 0.03, 0.6, X, 7.16, zg, C.frame);
      GG.push({ g: box(0.7, 0.02, 0.1, X, 7.14, zg), c: C.signal });
      addBox(G, 0.14, 0.14, 0.14, X + 0.3, 7.7, zg + fd * 0.3, C.hazard);
      // LED weight board on the lane face of the truss
      const bzz = zg + fd * (tzh + 0.26);
      addBox(G, 3.4, 0.9, 0.22, X, 7.4, bzz, C.dark);
      addBox(G, 3.5, 0.06, 0.26, X, 7.88, bzz, C.frame); addBox(G, 3.5, 0.06, 0.26, X, 6.92, bzz, C.frame);
      for (const sx of [-1, 1]) addBox(G, 0.06, 0.9, 0.26, X + sx * 1.72, 7.4, bzz, C.frame);
      for (const sx of [-1, 1]) addBeam(G, [X + sx * 1.5, 7.9, zg + fd * tzh], [X + sx * 1.5, 7.7, bzz], 0.08, 0.08, C.steel);
      addText(G, 'GROSS 124.6 T', 0.27, 0, 0, C.beacon, 0.02, xf(X, 7.4, bzz + fd * 0.125, ryG), 0.04);
      // floodlights
      for (const dx of [-2.0, 2.0]) { const L1 = [], L2 = []; addLamp(L1, L2, 0, 0, 0, 0.5, 0.3, 0.2, 0, C.frame, C.light, 0); place(L1, G, xf(X + dx, TB - 0.3, zg + fd * (tzh + 0.2), ryG, 0.9)); place(L2, GG, xf(X + dx, TB - 0.3, zg + fd * (tzh + 0.2), ryG, 0.9)); }
    }
    // low-clearance chevrons on the bottom chord, both faces
    for (const fd of [-1, 1]) for (const hx of [-6.6, 6.6]) addHazard(G, 1.6, 0.3, xf(hx, TB, zg + fd * (tzh + 0.08), fd < 0 ? Math.PI : 0), C.hazard, C.hazardDark, 0.15, 0.04);
    // height plates on the legs
    for (const sx of [-1, 1]) for (const fd of [-1, 1]) {
      const T = xf(sx * GX, 5.0, zg + fd * (tzh + 0.2), fd < 0 ? Math.PI : 0);
      const S = []; addBox(S, 0.95, 0.36, 0.03, 0, 0, 0, C.hazard); addText(S, 'MAX 6.8 M', 0.1, 0, -0.05, C.hazardDark, 0.01, xf(0, 0, 0.02), 0.016); place(S, G, T);
      addBox(G, 0.12, 0.2, 0.12, sx * GX, 5.0, zg + fd * (tzh + 0.12), C.steel);
    }
    for (const sx of [-1, 1]) for (const dzz of [-1, 1]) addBollard(R, sx * 8.4, zg + dzz * 0.9, 1.1, C.hazard, C.hazardDark, C.dark);
  }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Weighbridge',
  settings: {
    unitNumber: unitNumber('WB-1', 'on the scales and the door'),
    laneConfiguration: { type: 'choice', default: 'Two', label: 'Scales', affects: 'geometry', options: ['One', 'Two'], describe: 'One lane beside the office, or one on each side of it.' },
    scalePlatformLength: { type: 'choice', default: '18 m, for a truck', label: 'Scale', affects: 'geometry', options: ['18 m, for a truck', '32 m, for a road train'], describe: 'How long a truck it weighs.' },
    overheadGantry: { type: 'toggle', default: true, label: 'Cameras over the lanes', affects: 'geometry', describe: 'A bridge with cameras that look into the load.' },
  },
  rig: {
    barriers: { axis: 'z', range: [0, 88], nodes: ['boom1', 'boom2', 'boom3', 'boom4'], ratio: { boom1: -1, boom2: -1 }, describe: 'The barriers go up.' },
    tickets: { axis: 'z', slide: true, range: [0, 3.4], nodes: ['capsuleL', 'capsuleR'], ratio: { capsuleL: -1 }, describe: 'A tube carries the ticket to the driver.' },
    beacon: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3, nodes: ['roofBeacon'], describe: 'The beacon on the roof turns.' },
  },
  build,
});
