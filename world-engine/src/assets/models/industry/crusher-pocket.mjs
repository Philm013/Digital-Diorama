/*
 * Where a quarry tips its rock: trucks back up to the edge of a concrete pit, a cone turning at the bottom of it crushes
 * the boulders, and an arm with a hammer breaks those that jam. The stones leave by a belt through the wall below.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addBeam, addBlob, addBox, addCab, addCone, addCylinder, addDustCannon, addGouges, addGrating, addHazard,
  addHose, addLamp, addLathe, addLoft, addProfileX, addRail, addRam, addStair, addText, addWire, box, clamp,
  lerp, lerpHex, makeNode, mulberry32, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const dual = p.dumpBayWidth !== 'One side';
  const tB = p.breakerBoomPosition, L = p.boulderLevel;

  // main dimensions (metres)
  const yD = 8.0, PX = 6.5, PZ = 4.5, WALL = 2.5;               // dump deck height, pocket half extents, wall thickness
  const yW = 5.0, yR = 2.6, Rf = 3.4, Rm = 3.05;                  // vertical-wall base, crusher rim height, rock-box foot radius, maw radius
  const AW = 7.4, AZ0 = PZ + WALL, AZ1 = 20;                      // apron half width, apron start and end |z|
  const concreteDark = lerpHex(C.concrete, C.dark, 0.3), fillRock = lerpHex(C.rock, C.earth, 0.5);

  const root = makeNode('root');
  const mantle = makeNode('mantle', [0, 0.4, 0], root);
  // breaker kinematic chain, solved in the XY plane for the requested pose
  const P0 = [-PX - 1.25, yD, 0], Lb = 6.5, Ls = 5.6, Lh = 3.1;
  const a1 = lerp(0, 52, tB) * Math.PI / 180, sA = lerp(162, 146, tB) * Math.PI / 180;
  const B0 = [P0[0], yD + 2.4, 0];
  const B1 = [B0[0] + Lb * Math.sin(a1), B0[1] + Lb * Math.cos(a1), 0];
  const S1 = [B1[0] + Ls * Math.sin(sA), B1[1] + Ls * Math.cos(sA), 0];
  const bPed = makeNode('breakerSlew', [P0[0], yD + 1.35, 0], root);
  const bBoom = makeNode('breakerBoom', B0, bPed);
  const bStick = makeNode('breakerStick', B1, bBoom);
  const bTool = makeNode('breakerTool', S1, bStick);
  const rocks = makeNode('boulders', [0, 4, 0], root);
  const mist = makeNode('mistNozzles', [0, yD + 0.6, 0], root);
  const cannons = makeNode('dustCannons', [0, 0, 0], root);
  const rs = root.solid, rg = root.glass;

  // concrete monolith (walls around the pit, plant-face portal)
  const wallBand = (x, y, z, w, h, d) => addBox(rs, w, h, d, x, y, z, concreteDark);
  addBox(rs, WALL, yD, 2 * (PZ + WALL), -(PX + WALL / 2), yD / 2, 0, C.concrete);                 // hillside (-X) wall
  addBox(rs, 2 * PX, yD, WALL, 0, yD / 2, -(PZ + WALL / 2), C.concrete);                          // -Z lip wall
  addBox(rs, 2 * PX, yD, WALL, 0, yD / 2, PZ + WALL / 2, C.concrete);                             // +Z lip wall
  const xP = PX + WALL / 2, portalW = 4.2, portalH = 3.9;
  addBox(rs, WALL, yD, (2 * (PZ + WALL) - portalW) / 2, xP, yD / 2, -(PZ + WALL) + (2 * (PZ + WALL) - portalW) / 4, C.concrete);   // plant face split around the portal
  addBox(rs, WALL, yD, (2 * (PZ + WALL) - portalW) / 2, xP, yD / 2, (PZ + WALL) - (2 * (PZ + WALL) - portalW) / 4, C.concrete);
  addBox(rs, WALL, yD - portalH, portalW, xP, (yD + portalH) / 2, 0, C.concrete);                  // lintel
  addBox(rs, WALL + 0.1, 0.3, portalW + 0.5, xP, portalH + 0.15, 0, C.frame);                      // steel lintel plate
  for (const sz of [-1, 1]) addBox(rs, WALL + 0.12, portalH, 0.25, xP, portalH / 2, sz * (portalW / 2 + 0.12), C.frame);   // portal jambs
  addBox(rs, WALL, 0.2, portalW, xP, 0.1, 0, C.dark);                                               // tunnel floor
  for (let y = 1.0; y < yD; y += 1.3) {                                                             // board-formed lift lines
    if (y < portalH + 0.2) for (const sz of [-1, 1]) wallBand(PX + WALL + 0.012, y, sz * (portalW / 2 + 2.4), 0.03, 0.07, 4.5);
    else wallBand(PX + WALL + 0.012, y, 0, 0.03, 0.07, 2 * (PZ + WALL) - 0.2);
    wallBand(-(PX + WALL) - 0.012, y, 0, 0.03, 0.07, 2 * (PZ + WALL) - 0.2);
    for (const sz of [-1, 1]) wallBand(0, y, sz * (PZ + WALL + 0.012), 2 * PX - 0.2, 0.07, 0.03);
  }
  for (const z of [-4.2, 4.2]) wallBand(PX + WALL + 0.012, yD / 2, z, 0.03, yD - 0.4, 0.07);   // expansion joints
  addText(rs, p.unitNumber, 1.0, 0, 0, C.white, 0.06, xf(PX + WALL + 0.04, 6.3, 0, Math.PI / 2));
  addHazard(rs, 3.0, 0.5, xf(PX + WALL + 0.05, 4.35, 3.2, Math.PI / 2), C.hazard, C.hazardDark, 0.22);
  addHazard(rs, 3.0, 0.5, xf(PX + WALL + 0.05, 4.35, -3.2, Math.PI / 2), C.hazard, C.hazardDark, 0.22);
  // pit: vertical wall liners + sloped rock box into the maw
  const rectR = (th) => Math.min(PX / Math.max(1e-4, Math.abs(Math.cos(th))), PZ / Math.max(1e-4, Math.abs(Math.sin(th))));
  const N = 36, rings = [];
  for (let j = 0; j <= 4; j++) {
    const t = j / 4, y = lerp(yW, yR, t), ring = [];
    for (let k = 0; k < N; k++) { const th = k / N * Math.PI * 2, rr = lerp(rectR(th), Rf, Math.pow(t, 0.85)); ring.push([Math.cos(th) * rr, y, Math.sin(th) * rr]); }
    rings.push(ring);
  }
  addLoft(rs, rings, C.wear);
  addGouges(rs, rings, 70, C.dark, 11, [0, yD, 0], 0.04, 0.03);
  addGouges(rs, rings, 30, C.steel, 12, [0, yD, 0], 0.045, 0.025);
  for (const [x0, z0, sx, sz] of [[0, -PZ, 1, 1], [0, PZ, 1, -1]]) {                              // vertical wear plates on the lip walls
    for (let k = -2; k <= 2; k++) addBox(rs, 2.3, yD - yW - 0.2, 0.09, k * 2.5, (yD + yW) / 2, z0 + sz * 0.05, C.wear);
  }
  for (const sx of [-1, 1]) for (let k = -1; k <= 1; k++) addBox(rs, 0.09, yD - yW - 0.2, 2.6, sx * (PX - 0.05), (yD + yW) / 2, k * 2.8, C.wear);
  for (let y = yW + 0.4; y < yD - 0.3; y += 0.9) for (const sz of [-1, 1]) addBox(rs, 2 * PX - 0.1, 0.03, 0.03, 0, y, sz * (PZ - 0.1), C.dark);
  addGouges(rs, [[[-6, yD - 0.3, -PZ + 0.1], [6, yD - 0.3, -PZ + 0.1]], [[-6, yW + 0.2, -PZ + 0.1], [6, yW + 0.2, -PZ + 0.1]]], 12, C.dark, 3, [0, yD, 0], 0.02, 0.02);

  // crusher: top-shell rim, spider, concave liner, mantle
  addLathe(rs, [[Rm, yR], [4.5, yR], [4.5, yR - 0.35], [Rm, yR - 0.35]], 28, 0, 0, 0, 0, 0, 0, C.frame);                              // top-shell flange
  addLathe(rs, [[3.05, yR], [2.7, 1.9], [2.2, 1.1], [1.95, 0.4], [0.2, 0.4]], 26, 0, 0, 0, 0, 0, 0, C.wear);                         // concave liner
  for (let i = 0; i < 4; i++) { const f = i / 3, rr = lerp(2.95, 2.0, f), y = lerp(yR - 0.15, 0.55, f); addLathe(rs, [[rr, y - 0.03], [rr + 0.03, y], [rr, y + 0.03]], 26, 0, 0, 0, 0, 0, 0, C.dark); }   // scour grooves
  for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; addCylinder(rs, 0.09, 0.09, 0.12, 6, Math.cos(a) * 3.95, yR - 0.1, Math.sin(a) * 3.95, 0, 0, 0, C.steel); }
  addLathe(rs, [[4.1, 0], [4.1, yR - 0.35]], 28, 0, 0, 0, 0, 0, 0, C.frame);                                                              // shell body below the flange (open tube)
  for (const sx of [-1, 1]) { addBox(rs, 4.0, 1.0, 1.1, sx * 2.3, yR + 0.7, 0, C.accent); addBox(rs, 1.1, 1.3, 1.5, sx * 4.25, yR + 0.65, 0, C.frame); }   // spider arms + seats
  addCylinder(rs, 0.95, 1.15, 1.25, 16, 0, yR + 0.7, 0, 0, 0, 0, C.accent);                                                             // spider hub
  addCylinder(rs, 0.05, 0.8, 0.55, 16, 0, yR + 1.62, 0, 0, 0, 0, C.dark);                                                               // spider cap
  addBox(rs, 1.0, 0.2, 1.6, -2.4, yR + 1.3, 0, C.frame);
  for (const sz of [-1, 1]) addHose(rs, [[-0.9, yR + 1.0, sz * 0.4], [-1.4, yR + 1.6, sz * 0.7], [-2.2, yR + 1.45, sz * 0.5], [-2.6, yR + 1.35, sz * 0.5]], 0.04, C.rubber, C.steel, C.brass, 0.6);
  {
    const Mt = xf(0, 0.4, 0); Mt.multiply(xf(0, 0, 0, 0, 2.2 * Math.PI / 180)); Mt.multiply(xf(0, -0.4, 0));
    const M = mantle.solid, tmp = [];
    addLathe(tmp, [[0.0, 3.95], [0.45, 3.85], [0.85, 3.3], [1.0, 2.6], [1.35, 1.7], [1.72, 0.9], [1.78, 0.4], [0.0, 0.4]], 26, 0, 0, 0, 0, 0, 0, C.wear);
    addLathe(tmp, [[0.46, 3.84], [0.5, 3.6], [0.42, 3.5]], 12, 0, 0, 0, 0, 0, 0, C.dark);
    for (const [r, y] of [[1.0, 2.6], [1.35, 1.7], [1.72, 0.9]]) addLathe(tmp, [[r - 0.02, y - 0.04], [r + 0.04, y], [r - 0.02, y + 0.04]], 26, 0, 0, 0, 0, 0, 0, C.dark);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; addWire(tmp, [Math.cos(a) * 0.95, 2.7, Math.sin(a) * 0.95], [Math.cos(a) * 1.7, 0.8, Math.sin(a) * 1.7], C.steel, 0.025, 4); }   // scour streaks down the mantle
    for (const q of tmp) { q.g.applyMatrix4(Mt); M.push(q); }
  }

  // aprons, bumper stops, embankments, hillside terraces
  const apron = (sgn) => {
    addProfileX(rs, [[AZ0 * sgn, 0], [AZ1 * sgn, 0], [AZ1 * sgn, yD - 0.3], [AZ0 * sgn, yD - 0.3]].map(([z, y]) => [z, y]), 2 * AW, 0, C.concrete);
    addBox(rs, 2 * AW - 0.3, 0.3, AZ1 - AZ0, 0, yD - 0.15, sgn * (AZ0 + AZ1) / 2, fillRock);              // rock-fill running surface
    for (const sx of [-1, 1]) {
      addBox(rs, 0.6, 0.6, AZ1 - AZ0, sx * (AW - 0.3), yD + 0.3, sgn * (AZ0 + AZ1) / 2, C.concrete);     // wheel-guide curbs
      addHazard(rs, 3.0, 0.4, xf(sx * (AW - 0.62), yD + 0.3, sgn * (AZ0 + 2.4), -sx * Math.PI / 2), C.hazard, C.hazardDark, 0.18);
      addHazard(rs, 3.0, 0.4, xf(sx * (AW - 0.62), yD + 0.3, sgn * (AZ0 + 8.4), -sx * Math.PI / 2), C.hazard, C.hazardDark, 0.18);
    }
    for (const sx of [-3.4, 3.4]) {                                                                         // cast-steel bumper stops
      const z = sgn * (PZ + 1.7);
      addBox(rs, 2.0, 0.75, 1.0, sx, yD + 0.38, z, C.frame);
      addProfileX(rs, [[z - 0.5, yD + 0.75], [z + 0.5, yD + 0.75], [z + 0.3, yD + 1.0], [z - 0.3, yD + 1.0]], 2.0, sx, C.steel);
      addHazard(rs, 1.9, 0.5, xf(sx, yD + 0.45, z + sgn * 0.51, sgn > 0 ? 0 : Math.PI), C.hazard, C.hazardDark, 0.2);
      for (const dx of [-0.75, 0.75]) addCylinder(rs, 0.1, 0.1, 0.1, 6, sx + dx, yD + 0.8, z, 0, 0, 0, C.dark);
    }
    addBox(rs, 2 * PX, 0.4, 0.5, 0, yD + 0.2, sgn * (PZ + 0.25), C.frame);                                  // lip edge beam
    addHazard(rs, 2 * PX - 0.6, 0.3, xf(0, yD + 0.3, sgn * (PZ + 0.52), sgn > 0 ? 0 : Math.PI), C.hazard, C.hazardDark, 0.22);
    addProfileX(rs, [[sgn * (AZ1 - 0.1), 0], [sgn * (AZ1 + 13), 0], [sgn * AZ1, yD - 0.04]], 2 * AW + 1.0, 0, C.earth);   // haul-road ramp (truncated for the asset)
    addProfileX(rs, [[sgn * AZ1, yD - 0.06], [sgn * (AZ1 + 1.4), yD - 0.5], [sgn * (AZ1 + 1.4), yD - 0.52], [sgn * AZ1, yD - 0.1]], 2 * AW + 1.0, 0, fillRock);   // gravel top over the ramp crest
  };
  apron(-1);
  if (dual) apron(1);
  else {                                                                                                      // single: +Z side is a closed parapet with a service lane
    addBox(rs, 2 * PX + 1.0, 1.5, 0.8, 0, yD + 0.75, PZ + 0.6, C.concrete);
    addHazard(rs, 2 * PX - 0.6, 0.5, xf(0, yD + 0.85, PZ + 1.01), C.hazard, C.hazardDark, 0.22);
    for (const sx of [-1, 1]) addBox(rs, 0.5, 2.2, 0.5, sx * (PX - 0.2), yD + 1.1, PZ + 0.6, C.frame);
  }
  // hillside terraces behind the -X wall
  const terrace = (x0, x1, z0, z1, y1) => {
    addBox(rs, x1 - x0, y1 - 0.08, z1 - z0, (x0 + x1) / 2, (y1 - 0.08) / 2, (z0 + z1) / 2, C.earth);
    addBox(rs, x1 - x0 + 0.02, 0.9, z1 - z0 + 0.02, (x0 + x1) / 2, y1 - 0.45, (z0 + z1) / 2, fillRock);
    addBox(rs, 0.5, y1 * 0.85, z1 - z0, x1 + 0.02, y1 * 0.425, (z0 + z1) / 2, C.concrete);                   // retaining face toward the pit
  };
  terrace(-17, -(PX + WALL), -17, 17, 8.0);
  terrace(-25, -17, -21, 21, 12.5);
  const rnd = mulberry32(7);
  for (let i = 0; i < 12; i++) { const r = 0.5 + rnd() * 1.0, x = -24 + rnd() * 14, z = -17 + rnd() * 34, y = (x < -17 ? 12.5 : 8) + r * 0.5; if (x > -16.2 && x < -9.5 && Math.abs(z + 10.8) < 4) continue; addBlob(rs, r, 0, x, y, z, lerpHex(C.rock, C.earth, rnd() * 0.5), 1.2, 0.7, 1.0); }
  for (let i = 0; i < 5; i++) { const r = 0.4 + rnd() * 0.6; for (const sgn of dual ? [-1, 1] : [-1]) addBlob(rs, r, 0, (rnd() - 0.5) * 11, r * 0.4 + (1 - i / 5) * 0.4, sgn * (AZ1 + 2 + i * 2.2), C.rock, 1.2, 0.7, 1); }
  // crane mats (swamp pads) staged at the terrace foot, steel diamond plate over the portal trench
  for (let k = 0; k < 3; k++) for (let j = 0; j < 3 - k; j++) addBox(rs, 4.8, 0.22, 1.2, -13.0, 8.11 + k * 0.22, -12.5 + j * 1.3 + k * 0.65, C.timber);
  for (let k = 0; k < 4; k++) addBox(rs, 0.6, 0.06, portalW + 1.6, xP + 3.2 + k * 0.6, 0.03, 0, C.steel);

  // plant face: apron-feeder conveyor stub, catwalk, stair
  {
    const x0 = PX + WALL - 1.0, x1 = x0 + 12;
    for (const sz of [-1, 1]) addBox(rs, x1 - x0, 0.5, 0.1, (x0 + x1) / 2, 1.3, sz * 0.8, C.frame);
    addBox(rs, x1 - x0, 0.06, 1.5, (x0 + x1) / 2, 1.05, 0, C.dark);
    for (let x = x0 + 0.6; x < x1; x += 1.2) { addBox(rs, 0.12, 1.0, 1.7, x, 0.55, 0, C.frame); addBox(rs, 0.4, 0.04, 0.4, x, 0.02, 0.9, C.dark); addBox(rs, 0.4, 0.04, 0.4, x, 0.02, -0.9, C.dark); }
    const belt = [], bw = 0.55;
    for (let i = 0; i <= 8; i++) { const x = lerp(x0, x1, i / 8); belt.push([[x, 1.12, -bw - 0.3], [x, 1.02, -bw], [x, 0.98, 0], [x, 1.02, bw], [x, 1.12, bw + 0.3]]); }
    addLoft(rs, belt, C.rubber, false);
    for (let x = x0 + 0.8; x < x1; x += 1.2) { addWire(rs, [x, 1.0, -0.2], [x, 1.0, 0.2], C.steel, 0.07, 6); for (const sz of [-1, 1]) addWire(rs, [x, 1.0, sz * 0.2], [x, 1.14, sz * 0.7], C.steel, 0.07, 6); }
    addBox(rs, 2.0, 0.2, 1.5, x0 + 1.2, 1.6, 0, C.wear);                                                      // apron-feeder skirt plate
    addHazard(rs, 1.6, 0.3, xf(x0 + 2.0, 0.8, -0.86, Math.PI), C.hazard, C.hazardDark, 0.14);
    // catwalk on the plant face
    const yc = 4.7, ze = PZ + WALL - 0.8;
    addGrating(rs, 1.3, 2 * ze, xf(PX + WALL + 0.75, yc, 0), C.dark, C.steel, 0.1, C.hazard);
    addRail(rs, [[PX + WALL + 1.4, yc, -ze], [PX + WALL + 1.4, yc, ze]], C.hazard, { kick: 0.1, h: 1.05 });
    for (const z of [-ze + 0.3, -ze / 2, 0, ze / 2, ze - 0.3]) addBeam(rs, [PX + WALL + 1.2, yc - 0.1, z], [PX + WALL + 0.2, yc - 1.3, z], 0.1, 0.12, C.frame);
    for (const z of [-5.0, 5.0]) addBox(rs, 0.2, yc - 0.2, 0.2, PX + WALL + 1.3, (yc - 0.2) / 2, z, C.frame);
    addStair(rs, [PX + WALL + 1.0, 0.05, ze + 3.1], [PX + WALL + 1.0, yc, ze], 0.9, C.frame, C.dark, C.hazard);
    for (const z of [-ze + 0.5, ze - 0.5]) addLamp(rs, rg, PX + WALL + 1.0, yc + 1.2, z, 0.32, 0.2, 0.2, Math.PI / 2, C.frame, C.light, 0.3);
  }

  // control cab, mast lamps, safety station
  {
    const cx = -(PX + WALL / 2) , cz = PZ + 0.8 + 0.5;
    addCab(rs, rg, { cx, cz: cz + 0.2, fy: yD + 0.06, w: 2.0, d: 2.2, h: 2.2, grille: false, doorX: 0.3, hex: C });
    rg.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(cx + 0.5, yD + 2.6, cz + 0.2), c: C.beacon });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (PX + 0.5), z = sz * (PZ + 1.3);
      addWire(rs, [x, yD, z], [x, yD + 5.2, z], C.steel, 0.09, 8);
      addBox(rs, 0.5, 0.06, 0.5, x, yD + 0.03, z, C.dark);
      for (const dz of [-0.12, 0.12]) addLamp(rs, rg, x, yD + 5.35, z + dz * 2, 0.34, 0.22, 0.22, sx > 0 ? -Math.PI / 2 : Math.PI / 2, C.frame, C.light, 0.55);
    }
    addCylinder(rs, 0.04, 0.04, 2.3, 8, -(PX + 2.0), yD + 1.15, -PZ - 1.2, 0, 0, 0, C.steel);
    addBox(rs, 0.95, 0.7, 0.05, -(PX + 2.0), yD + 2.0, -PZ - 1.2, C.sign);
    addBox(rs, 0.84, 0.58, 0.02, -(PX + 2.0), yD + 2.0, -PZ - 1.17, C.white);
    addText(rs, 'MUSTER', 0.12, -(PX + 2.0), yD + 1.9, C.white, 0.02, xf(0, 0, -PZ - 1.14), 0.02);
  }

  // rock breaker: slewing pedestal, boom, stick, moil-point hammer
  {
    const x0 = P0[0], PS = bPed.solid, BM = bBoom.solid, ST = bStick.solid, TL = bTool.solid;
    addBox(rs, 1.8, 0.7, 1.8, x0, yD + 0.35, 0, C.frame);
    addCylinder(rs, 0.55, 0.75, 0.9, 12, x0, yD + 0.95, 0, 0, 0, 0, C.accent);
    addHazard(rs, 1.4, 0.4, xf(x0 + 0.92, yD + 0.35, 0, Math.PI / 2), C.hazard, C.hazardDark, 0.18);
    addCylinder(PS, 0.9, 0.9, 0.2, 16, x0, yD + 1.45, 0, 0, 0, 0, C.dark);                                  // slew bearing
    addBox(PS, 1.2, 0.5, 1.4, x0, yD + 1.8, 0, C.body);
    for (const sz of [-1, 1]) addBox(PS, 0.6, 1.3, 0.14, x0, yD + 2.0, sz * 0.5, C.body);                    // boom cheeks
    addCylinder(PS, 0.2, 0.2, 1.4, 10, x0, B0[1], 0, Math.PI / 2, 0, 0, C.chrome);
    addBox(PS, 0.5, 0.6, 0.6, x0 - 0.9, yD + 1.9, 0, C.accent);                                              // slew motor
    // boom
    const dB = [Math.sin(a1), Math.cos(a1)], pB = (f, off = 0) => [B0[0] + dB[0] * Lb * f + dB[1] * off, B0[1] + dB[1] * Lb * f - dB[0] * off, 0];
    addBeam(BM, [B0[0], B0[1], 0], [B1[0], B1[1], 0], 1.0, 0.75, C.body, [0, 0, 1]);
    addBeam(BM, pB(0.04, 0.1), pB(0.97, 0.1), 0.8, 0.95, C.accent, [0, 0, 1]);
    for (let f = 0.15; f < 0.95; f += 0.2) addBox(BM, 0.1, 0.1, 0.8, pB(f)[0], pB(f)[1], 0, C.hazard);
    addCylinder(BM, 0.18, 0.18, 1.2, 10, B1[0], B1[1], 0, Math.PI / 2, 0, 0, C.chrome);
    // stick
    const dS = [Math.sin(sA), Math.cos(sA)], pS = (f, off = 0) => [B1[0] + dS[0] * Ls * f + dS[1] * off, B1[1] + dS[1] * Ls * f - dS[0] * off, 0];
    addBeam(ST, [B1[0], B1[1], 0], [S1[0], S1[1], 0], 0.85, 0.6, C.body, [0, 0, 1]);
    for (const sz of [-1, 1]) addBeam(ST, pS(0.05, 0), pS(0.95, 0), 0.5, 0.1, C.accent, [0, 0, 1]);
    // hammer: housing, power cell, moil point
    TL.push({ g: new THREE.BoxGeometry(0.85, 1.9, 0.85).translate(S1[0], S1[1] - 1.0, 0), c: C.body });
    TL.push({ g: new THREE.BoxGeometry(0.95, 0.5, 0.95).translate(S1[0], S1[1] - 0.15, 0), c: C.accent });
    TL.push({ g: new THREE.BoxGeometry(0.95, 0.25, 0.95).translate(S1[0], S1[1] - 2.0, 0), c: C.frame });
    addCone(TL, [S1[0], S1[1] - 1.95, 0], [0, -1, 0], 1.7, 0.16, C.wear, 8);
    addCylinder(TL, 0.2, 0.2, 0.4, 8, S1[0], S1[1] - 2.0, 0, 0, 0, 0, C.dark);
    addHazard(TL, 0.8, 0.5, xf(S1[0], S1[1] - 0.9, 0.44), C.hazard, C.hazardDark, 0.14);
    addLamp(TL, bTool.glass, S1[0] + 0.0, S1[1] - 0.05, 0.55, 0.26, 0.18, 0.14, 0, C.frame, C.light, 0.5);
    // boom + stick rams with brass-fitted hoses
    const r1a = [B0[0] + 0.95, B0[1] - 1.0, 0], r1b = pB(0.3, 0.62);
    addRam(PS, BM, r1a, r1b, C.accent, C.chrome, 0.2, 0.11);
    const r2a = pB(0.78, 0.62), r2b = pS(0.2, 0.52);
    addRam(BM, ST, r2a, r2b, C.accent, C.chrome, 0.17, 0.095);
    addHose(BM, [pB(0.05, 0.8), pB(0.25, 0.95), pB(0.55, 0.95), pB(0.78, 0.85)], 0.04, C.rubber, C.steel, C.brass, 0.8);
    addHose(ST, [pS(0.0, 0.5), pS(0.3, 0.7), pS(0.7, 0.62), pS(0.98, 0.45)], 0.035, C.rubber, C.steel, C.brass, 0.7);
  }

  // dust suppression: misting manifolds + water-cannon skids
  {
    const M = mist.solid, MG = mist.glass, nz = 9;
    for (const sz of dual ? [-1, 1] : [-1]) {
      const z = sz * (PZ + 0.95), y = yD + 0.7;
      addWire(M, [-PX + 0.8, y, z], [PX - 0.8, y, z], C.steel, 0.06, 7);
      for (const sx of [-1, 1]) { addWire(M, [sx * (PX - 0.8), y, z], [sx * (PX - 0.8), yD, z], C.steel, 0.06, 6); addBox(M, 0.18, 0.14, 0.18, sx * (PX - 0.8), yD + 0.35, z, C.brass); }
      for (let k = 0; k < nz; k++) {
        const x = lerp(-PX + 1.2, PX - 1.2, k / (nz - 1));
        addWire(M, [x, y, z], [x, y - 0.12, z - sz * 0.06], C.brass, 0.03, 5);
        addCone(M, [x, y - 0.1, z - sz * 0.05], [0, -0.6, -sz * 0.8], 0.12, 0.04, C.brass, 5);
        const g = new THREE.CylinderGeometry(0.04, 0.55, 2.2, 8, 1, true); g.translate(0, -1.1, 0); g.applyMatrix4(xf(x, y - 0.1, z - sz * 0.05, 0, 0.0, 0)); MG.push({ g, c: C.white });
      }
    }
    const cn = [[5.9, -PZ - 3.4, -0.35], [-5.9, -PZ - 3.4, 0.35]];
    if (dual) cn.push([5.9, PZ + 3.4, Math.PI + 0.35], [-5.9, PZ + 3.4, Math.PI - 0.35]);
    for (const [x, z, yaw] of cn) addDustCannon(cannons.solid, cannons.glass, { x, y: yD, z, yaw, pitch: 0.38, skid: C.hazard, body: C.body, dark: C.dark, steel: C.steel, brass: C.brass, mist: C.white, mistLen: 4.2, mistR: 1.05 });
    addDustCannon(cannons.solid, cannons.glass, { x: PX + WALL + 5.0, y: 0, z: 4.6, yaw: -2.3, pitch: 0.25, skid: C.hazard, body: C.body, dark: C.dark, steel: C.steel, brass: C.brass, mist: C.white, mistLen: 3.8, mistR: 0.95 });
  }

  // boulders (raw rock in the throat, heaped as high as the lips when overflowing)
  if (L > 0.02) {
    const R = rocks.solid, rr = mulberry32(41), cnt = Math.round(10 + 72 * L);
    for (let i = 0; i < cnt; i++) {
      const th = rr() * Math.PI * 2, e = Math.sqrt(rr()) * 0.96, rt = rectR(th), r = e * rt, x = Math.cos(th) * r, z = Math.sin(th) * r, s = 0.35 + rr() * 0.75 * (1.2 - e * 0.4);
      const u = clamp((rt - r) / (rt - Rf), 0, 1), fy = lerp(yW, yR, Math.pow(u, 1 / 0.85)) + (r < Rf ? 0.2 : 0);
      const y = fy + s * 0.65 + L * 5.4 * Math.max(0, 1 - Math.pow(e, 1.6)) * (0.55 + rr() * 0.45);
      addBlob(R, s, 0, x, y, z, lerpHex(C.rock, i % 3 ? C.sand : C.earth, 0.12 + rr() * 0.3), 1.1 + rr() * 0.3, 0.8 + rr() * 0.3, 1.0 + rr() * 0.3);
    }
  }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Primary crusher',
  settings: {
    unitNumber: unitNumber('GC-60', 'on its concrete face'),
    dumpBayWidth: { type: 'choice', default: 'Both sides', label: 'Trucks tip from', affects: 'geometry', options: ['One side', 'Both sides'], describe: 'A ramp for trucks on one side of the pit, or on both.' },
    breakerBoomPosition: { type: 'range', default: 0.55, min: 0, max: 1, step: 0.05, label: 'Hammer reaches', affects: 'geometry', describe: 'Folded away (0), or down in the pit (1).' },
    boulderLevel: { type: 'range', default: 0.5, min: 0, max: 1, step: 0.05, label: 'Rock in the pit', affects: 'geometry', describe: 'Empty (0), or heaped over its edge (1).' },
  },
  rig: {
    crusher: { axis: 'y', range: [0, 360], driver: 'spin', gain: 4.2, nodes: ['mantle'], describe: 'The cone turns.' },
    breakerSlew: { axis: 'y', range: [-55, 55], describe: 'The arm with the hammer swings over the pit.' },
    breakerBoom: { axis: 'z', range: [-35, 35], describe: 'Its boom goes out (less) and back (more).' },
    breakerStick: { axis: 'z', range: [-60, 60], describe: 'Its stick goes out and in.' },
    breakerTool: { axis: 'z', range: [-45, 45], describe: 'The hammer tilts.' },
  },
  build,
});
