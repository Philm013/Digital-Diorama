/*
 * Tall silos that hold sorted stone and sand above a railway: a wagon stops under a spout, a gate opens and it is full in
 * minutes. A lift of buckets and a gallery along the top fill them.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addBeam, addBox, addCylinder, addDustCannon, addGouges, addHazard, addHose, addLamp, addLathe, addLoft,
  addPile, addProfileX, addProfileZ, addRail, addRam, addRibbed, addStair, addSweep, addText, addWire, fine,
  lerpHex, makeNode, openDeck, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const quad = p.siloArrangement !== 'Three in a row', steel = p.materialType === 'Steel', rotary = p.dischargeMechanism !== 'Slides';

  // main dimensions (metres)
  const R = 3.9, P = 4.95, yOut = 8.0, hCone = 4.6, yC0 = yOut + hCone, hCyl = 12.4, yTop = yC0 + hCyl, apexH = 1.5, yG = yTop + 3.0;
  const GW = 2.6, GH = 2.7, DC = 2.6, yDeck = 7.4, yTip = 5.05;
  const silos = quad ? [[-P, -P], [P, -P], [-P, P], [P, P]] : [[-2 * P, 0], [0, 0], [2 * P, 0]];
  const rows = quad ? [-P, P] : [0], tracks = quad ? [-P, P] : [0, -7.8];
  const side = (z) => (quad && z < 0 ? -1 : 1);
  const xm = quad ? 0 : -(2 * P + R + 3.6), zT = quad ? -20 : -17, xEnd = quad ? P + R + 0.9 : 2 * P + R + 0.9;
  const tx0 = quad ? -23 : -27, tx1 = quad ? 23 : 25;
  const roofY = (r) => yTop + apexH - (apexH - 0.05) * Math.min(1, r / (R + 0.12));
  const ringAt = (cx, y, cz, r, n = 12) => Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; });
  const concHex = (k) => lerpHex(C.concrete, C.white, 0.04 * (k % 3));
  const weather = lerpHex(C.concrete, C.dark, 0.22);
  const deck = openDeck(C, 0.4);
  const band = (parts, cx, y, cz, r, h, segs, hex) => addLathe(parts, [[r, y - h / 2], [r, y + h / 2]], segs, cx, 0, cz, 0, 0, 0, hex);
  const cage = (parts, x, z, y0, y1) => {                 // caged ladder: rails, rungs, sparse hoops (open toward +Z)
    for (const s of [-1, 1]) addWire(parts, [x + s * 0.2, y0, z], [x + s * 0.2, y1, z], C.steel, 0.025, 4);
    for (let y = y0 + 0.36; y < y1; y += 0.36) addWire(parts, [x - 0.2, y, z], [x + 0.2, y, z], C.steel, 0.016, 3);
    for (let y = y0 + 2.2; y < y1 - 0.1; y += 1.5) { const path = []; for (let i = 0; i <= 6; i++) { const t = (-135 + i * 270 / 6) * Math.PI / 180; path.push([x + Math.sin(t) * 0.45, y, z + 0.3 + Math.cos(t) * 0.45]); } addSweep(parts, path, 0.02, 3, C.hazard, false); }
    for (const yy of [y0 + 2.4, (y0 + y1) / 2 + 1.0]) addWire(parts, [x, yy, z + 0.75], [x, yy, z], C.hazard, 0.018, 3);
  };

  // articulation nodes
  const root = makeNode('root');
  const rs = root.solid, rg = root.glass;
  const silosN = makeNode('silos', [0, 0, 0], root), SN = silosN.solid;
  const galN = makeNode('gallery', [0, 0, 0], root), GS = galN.solid, GG = galN.glass;
  const cannonN = makeNode('dustCannon', [0, 0, 0], root);
  const gateN = [], belN = [];
  for (let k = 0; k < 4; k++) {
    const s = silos[k];
    gateN.push(makeNode('gate' + 'ABCD'[k], s ? [s[0], yOut, s[1]] : [0, 0, 0], root));
    belN.push(makeNode('bellows' + 'ABCD'[k], s ? [s[0], yTip, s[1]] : [0, 0, 0], root));
  }

  // ground: pad, dual rail tracks (ballast, ties, rails, buffer stops), crane mats, stockpiles, signs
  {
    const xs = silos.map(s => s[0]), zs = silos.map(s => s[1]);
    const px0 = Math.min(...xs) - R - 3.5, px1 = Math.max(...xs) + R + 3.5, pz0 = Math.min(Math.min(...zs) - R - 3.5, Math.min(...tracks) - 2.6), pz1 = Math.max(...zs) + R + 3.5;
    addBox(rs, px1 - px0, 0.12, pz1 - pz0, (px0 + px1) / 2, 0.06, (pz0 + pz1) / 2, lerpHex(C.concrete, C.dark, 0.12));
    for (let q = 0; q < 10; q++) addBox(rs, 0.04, 0.02, pz1 - pz0, px0 + (q + 0.5) * (px1 - px0) / 10, 0.125, (pz0 + pz1) / 2, weather);
    for (const z of tracks) {
      const L = tx1 - tx0, xc = (tx0 + tx1) / 2;
      addProfileX(rs, [[z - 1.9, 0.12], [z - 1.55, 0.3], [z + 1.55, 0.3], [z + 1.9, 0.12]], L, xc, lerpHex(C.rock, C.concrete, 0.55));
      for (let x = tx0 + 0.5; x < tx1 - 0.3; x += 0.9) addBox(rs, 0.24, 0.14, 2.6, x, 0.37, z, lerpHex(C.concrete, C.dark, 0.35));
      for (const s of [-1, 1]) {
        const zr = z + s * 0.7175;
        addBox(rs, L - 0.6, 0.03, 0.15, xc, 0.455, zr, C.steel);
        addBox(rs, L - 0.6, 0.1, 0.025, xc, 0.52, zr, C.steel);
        addBox(rs, L - 0.6, 0.045, 0.07, xc, 0.595, zr, C.chrome);
      }
      for (const [xb, sx] of [[tx1 - 0.2, 1], [tx0 + 0.2, -1]]) {
        addBox(rs, 0.4, 0.5, 2.2, xb, 0.7, z, C.frame);
        addHazard(rs, 1.5, 0.3, xf(xb - sx * 0.205, 0.78, z, -sx * Math.PI / 2), C.hazard, C.hazardDark, 0.16, 0.03);
        for (const s of [-1, 1]) addBox(rs, 0.3, 0.14, 0.14, xb - sx * 0.36, 0.55, z + s * 0.7175, C.dark);
      }
    }
    // crane-mat pad under the first stair foot and beside the feed tower (timber stacks)
    const mat = (x, z, rot) => { for (let q = 0; q < 2; q++) for (let r = 0; r < 3; r++) { const T = xf(x, 0.12 + 0.18 * q + 0.09, z, rot + q * Math.PI / 2), tmp = []; addBox(tmp, 4.2, 0.18, 0.3, 0, 0, (r - 1) * 0.31, lerpHex(C.timber, C.dark, 0.08 * r)); for (const t of tmp) { t.g.applyMatrix4(T); rs.push(t); } } };
    mat(xm + 6.5, zT - 4.2, 0);
    // graded stockpiles (ballast skirt -> gravel -> fine sand crown)
    if (quad) { addPile(rs, 14.2, 0.0, 0, 2.5, C.rock, lerpHex(C.rock, C.sand, 0.45), C.sand, 41, 16); addPile(rs, -13.4, 0, 0.3, 2.1, C.rock, lerpHex(C.rock, C.sand, 0.65), C.sand, 77, 14); }
    else { addPile(rs, 19.5, 0, 6.3, 3.0, C.rock, lerpHex(C.rock, C.sand, 0.45), C.sand, 41, 16); addPile(rs, -22.5, 0, 5.8, 2.4, C.rock, lerpHex(C.rock, C.sand, 0.65), C.sand, 77, 14); }
    // headroom + muster signs
    const sign = (x, z, yaw, hS, lines, hexBoard, hexText) => {
      const T = xf(x, 0, z, yaw), tmp = [];
      addCylinder(tmp, 0.04, 0.04, 2.3, 8, -0.5, 1.15, 0, 0, 0, 0, C.steel); addCylinder(tmp, 0.04, 0.04, 2.3, 8, 0.5, 1.15, 0, 0, 0, 0, C.steel);
      addBox(tmp, 1.3, hS, 0.05, 0, 1.9, 0, hexBoard); addBox(tmp, 1.18, hS - 0.12, 0.02, 0, 1.9, 0.03, C.white);
      lines.forEach((ln, i) => addText(tmp, ln, 0.15, 0, 1.9 + (lines.length - 1) * 0.1 - i * 0.22 - 0.07, hexText, 0.02, xf(0, 0, 0.05), 0.02));
      for (const t of tmp) { t.g.applyMatrix4(T); rs.push(t); }
    };
    sign(quad ? 10.8 : 17.0, quad ? -2.4 : 3.2, Math.PI, 0.9, ['MUSTER', 'POINT'], C.sign, C.sign);
    sign(quad ? -17.0 : -25.2, quad ? -1.9 : 3.2, Math.PI / 2, 0.8, ['HEADROOM', '5.0 M'], C.hazardDark, C.hazardDark);
  }

  // silos: shells, roofs, cone hoppers, ring girders, columns, bracing, gate decks, stairs
  silos.forEach(([cx, cz], k) => {
    const sgn = side(cz), hexW = steel ? C.siding : concHex(k), coneHex = lerpHex(C.frame, C.steel, 0.25);
    // shell
    addLathe(SN, [[R, yC0], [R, yTop]], 40, cx, 0, cz, 0, 0, 0, hexW);
    if (!steel) {
      addRibbed(SN, cx, yC0, cz, R - 0.01, hCyl, 24, 0.14, lerpHex(hexW, C.dark, 0.1), k * 0.13);
      for (let y = yC0 + 3.1; y < yTop - 0.4; y += 3.1) band(SN, cx, y, cz, R + 0.06, 0.1, 40, lerpHex(hexW, C.dark, 0.3));
      for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2 + k, h0 = 4 + (q * 37 % 9), y0 = yTop - h0 - 1; addWire(SN, [cx + Math.cos(a) * (R + 0.17), y0 + h0, cz + Math.sin(a) * (R + 0.17)], [cx + Math.cos(a) * (R + 0.17), y0, cz + Math.sin(a) * (R + 0.17)], weather, 0.07, 4); }
    } else {
      addRibbed(SN, cx, yC0, cz, R - 0.01, hCyl, 36, 0.07, lerpHex(C.siding, C.white, 0.22), k * 0.07);
      for (let y = yC0 + 3.1; y < yTop - 0.3; y += 3.1) band(SN, cx, y - 1.55, cz, R + 0.09, 0.07, 40, lerpHex(C.siding, C.dark, 0.32));
      for (let y = yC0 + 3.1; y < yTop - 0.3; y += 3.1) band(SN, cx, y, cz, R + 0.15, 0.2, 40, C.trim);
      for (let q = 0; q < 16; q++) { const a = q / 16 * Math.PI * 2 + 0.1; const g = new THREE.BoxGeometry(0.16, hCyl - 0.4, 0.2).translate(0, yC0 + hCyl / 2, R + 0.12).rotateY(a); g.translate(cx, 0, cz); SN.push({ g, c: C.trim }); }
    }
    for (let q = 0; q < 5; q++) { const a = q * 1.26 + k * 0.7, h = 1.4 + q * 0.5; addWire(SN, [cx + Math.cos(a) * (R + 0.2), yC0 + 0.2, cz + Math.sin(a) * (R + 0.2)], [cx + Math.cos(a) * (R + 0.2), yC0 + 0.2 + h, cz + Math.sin(a) * (R + 0.2)], C.rust, 0.05, 4); }
    // parapet, roof cone, roof ribs, inlet collar, bin vent, beacon pole
    addLathe(SN, [[R, yTop - 0.05], [R + 0.1, yTop - 0.05], [R + 0.1, yTop + 0.14], [R, yTop + 0.14]], 40, cx, 0, cz, 0, 0, 0, lerpHex(hexW, C.white, 0.15));
    addLathe(SN, [[0.0, yTop + apexH], [0.85, yTop + apexH - 0.05], [R + 0.12, yTop + 0.1], [R + 0.12, yTop]], 40, cx, 0, cz, 0, 0, 0, steel ? C.siding : lerpHex(C.concrete, C.dark, 0.3));
    for (let q = 0; q < 12; q++) { const a = q / 12 * Math.PI * 2 + 0.2; addWire(SN, [cx + Math.cos(a) * 0.85, yTop + apexH - 0.03, cz + Math.sin(a) * 0.85], [cx + Math.cos(a) * (R + 0.1), yTop + 0.12, cz + Math.sin(a) * (R + 0.1)], C.frame, 0.045, 4); }
    addCylinder(SN, 0.78, 0.78, 0.55, 16, cx, yTop + apexH + 0.22, cz, 0, 0, 0, C.frame);
    addCylinder(SN, 0.9, 0.9, 0.1, 16, cx, yTop + apexH + 0.52, cz, 0, 0, 0, C.dark);
    const vx = cx + 1.7, vz = cz + sgn * 2.1, vy = roofY(Math.hypot(1.7, 2.1));
    addBox(SN, 0.9, 1.0, 0.9, vx, vy + 0.5, vz, C.body); addCylinder(SN, 0.3, 0.3, 0.7, 12, vx, vy + 1.35, vz, 0, 0, 0, C.siding); addCylinder(SN, 0.42, 0.04, 0.12, 12, vx, vy + 1.76, vz, 0, 0, 0, C.dark);
    addBox(SN, 0.9, 0.5, 0.9, cx - 1.5, roofY(2.3) + 0.2, cz - sgn * 1.9, C.frame); addBox(SN, 0.78, 0.06, 0.78, cx - 1.5, roofY(2.3) + 0.47, cz - sgn * 1.9, C.dark);   // manway hatch
    if (k === 0 || k === 3) { addWire(SN, [cx - 2.3, roofY(2.9), cz - 1.2], [cx - 2.3, roofY(2.9) + 1.8, cz - 1.2], C.steel, 0.04, 6); rg.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(cx - 2.3, roofY(2.9) + 1.9, cz - 1.2), c: C.beacon }); }
    // bolted rim handrail on the gallery side of the roof edge
    { const pts = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.5 * i / 8 + (sgn > 0 ? Math.PI * 0.25 : Math.PI * 1.25); pts.push([cx + Math.cos(a) * (R - 0.15), yTop + 0.14, cz + Math.sin(a) * (R - 0.15)]); } addRail(SN, pts, C.hazard, { h: 1.05, kick: 0.1, gap: 1.2 }); }
    // cone hopper: shell, meridian ribs, stiffener rings, outlet flange, ring girder
    addLathe(SN, [[0.62, yOut], [R, yC0]], 40, cx, 0, cz, 0, 0, 0, coneHex);
    addLathe(SN, [[R - 0.12, yC0 - 0.45], [R + 0.35, yC0 - 0.45], [R + 0.35, yC0 + 0.05], [R - 0.12, yC0 + 0.05]], 40, cx, 0, cz, 0, 0, 0, C.frame);
    addLathe(SN, [[0.58, yOut - 0.06], [0.8, yOut - 0.06], [0.8, yOut + 0.1], [0.58, yOut + 0.1]], 24, cx, 0, cz, 0, 0, 0, C.steel);
    for (let q = 0; q < 8; q++) { const a = q / 8 * Math.PI * 2 + 0.2, c = Math.cos(a), s = Math.sin(a); addBeam(SN, [cx + c * 0.85, yOut + 0.28, cz + s * 0.85], [cx + c * (R + 0.02), yC0 - 0.05, cz + s * (R + 0.02)], 0.13, 0.11, C.frame, [0, 1, 0]); }
    for (let q = 1; q <= 3; q++) { const f = q / 4, y = yOut + hCone * f, r = 0.62 + (R - 0.62) * f + 0.08; band(SN, cx, y, cz, r, 0.14, 32, C.frame); }
    for (let q = 0; q < (steel ? 10 : 6); q++) { const a = q * 0.97 + k * 1.3, f0 = 0.15 + (q % 3) * 0.2, f1 = f0 + 0.3, r0 = 0.62 + (R - 0.62) * f0 + 0.02, r1 = 0.62 + (R - 0.62) * f1 + 0.02; addWire(SN, [cx + Math.cos(a) * r0, yOut + hCone * f0, cz + Math.sin(a) * r0], [cx + Math.cos(a) * r1, yOut + hCone * f1, cz + Math.sin(a) * r1], C.rust, 0.05, 4); }
    // columns, base plates, chevrons, tie beams, braces
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      const x = cx + dx * DC, z = cz + dz * DC, colHex = steel ? C.frame : concHex(k + 1);
      addBox(SN, 0.8, yC0 - 0.45 - 0.2, 0.8, x, 0.2 + (yC0 - 0.65) / 2, z, colHex);
      addBox(SN, 1.15, 0.12, 1.15, x, 0.18, z, C.steel);
      addBox(SN, 1.0, 0.18, 1.0, x, yC0 - 0.55, z, C.frame);
      addHazard(SN, 0.8, 1.5, xf(x, 0.95, z - dz * 0.405, dz > 0 ? Math.PI : 0), C.hazard, C.hazardDark, 0.3, 0.03);
      if (!steel) for (const h of [3.5, 7.0]) addBox(SN, 0.86, 0.06, 0.86, x, h, z, lerpHex(colHex, C.dark, 0.25));
    }
    for (const dz of [-1, 1]) { addBox(SN, 2 * DC - 0.7, 0.45, 0.35, cx, 9.4, cz + dz * DC, C.frame); addBox(SN, 2 * DC - 0.7, 0.35, 0.3, cx, 6.6, cz + dz * DC, C.frame); }
    for (const dx of [-1, 1]) addBox(SN, 0.35, 0.45, 2 * DC - 0.7, cx + dx * DC, 10.8, cz, C.frame);
    for (const dz of [-1, 1]) {
      addBeam(SN, [cx - DC + 0.35, 6.8, cz + dz * DC], [cx + DC - 0.35, 9.2, cz + dz * DC], 0.16, 0.16, C.frame, [0, 0, 1]);
      addBeam(SN, [cx + DC - 0.35, 6.8, cz + dz * DC], [cx - DC + 0.35, 9.2, cz + dz * DC], 0.16, 0.16, C.frame, [0, 0, 1]);
    }
    for (const dx of [-1, 1]) {
      addBeam(SN, [cx + dx * DC, 8.0, cz - DC + 0.35], [cx + dx * DC, 11.8, cz + DC - 0.35], 0.16, 0.16, C.frame, [1, 0, 0]);
      addBeam(SN, [cx + dx * DC, 8.0, cz + DC - 0.35], [cx + dx * DC, 11.8, cz - DC + 0.35], 0.16, 0.16, C.frame, [1, 0, 0]);
    }
    // stencilled bin number on the shell
    addText(SN, p.unitNumber + 'ABCD'[k], 0.9, 0, 0, steel ? C.dark : C.white, 0.03, xf(cx, 17.4, cz + sgn * (R + 0.2), sgn > 0 ? 0 : Math.PI), 0.12);

    // gate / feeder / bellows
    const GT = gateN[k].solid, BT = belN[k].solid;
    const ySp = rotary ? 5.85 : 6.8;                                    // top of the static telescoping sleeve
    if (rotary) {
      addBox(rs, 1.4, 0.34, 1.05, cx, yOut - 0.17, cz, C.frame);
      addHazard(rs, 1.0, 0.22, xf(cx, yOut - 0.17, cz + 0.535), C.hazard, C.hazardDark, 0.14, 0.03);
      addBox(GT, 1.1, 0.06, 0.9, cx, yOut - 0.17, cz, C.steel); addBox(GT, 0.2, 0.15, 0.22, cx + 0.62, yOut - 0.17, cz, C.dark);
      addRam(rs, GT, [cx + 2.05, yOut - 0.17, cz], [cx + 0.7, yOut - 0.17, cz], C.body, C.chrome, 0.12, 0.05, 0);
      addBox(rs, 0.4, 0.2, 0.3, cx + 1.25, yOut - 0.17, cz + 0.62, C.frame);
      addBox(rs, 1.2, 0.3, 1.2, cx, 7.5, cz, C.frame);                  // inlet adapter
      addCylinder(rs, 0.62, 0.62, 1.5, 22, cx, 6.8, cz, 0, 0, Math.PI / 2, lerpHex(C.frame, C.steel, 0.4));    // drum housing (axis X)
      for (const s of [-1, 1]) { addCylinder(rs, 0.72, 0.72, 0.1, 22, cx + s * 0.8, 6.8, cz, 0, 0, Math.PI / 2, C.frame); addCylinder(rs, 0.26, 0.26, 0.28, 12, cx + s * 1.0, 6.8, cz, 0, 0, Math.PI / 2, C.dark); }
      addBox(rs, 0.55, 0.55, 0.55, cx - 1.45, 6.8, cz, C.accent);                                              // gear reducer
      addCylinder(rs, 0.27, 0.27, 0.9, 14, cx - 2.2, 6.8, cz, 0, 0, Math.PI / 2, C.body);                       // drive motor
      addCylinder(rs, 0.3, 0.3, 0.14, 14, cx - 2.7, 6.8, cz, 0, 0, Math.PI / 2, C.dark);
      addCylinder(rs, 0.3, 0.3, 0.35, 12, cx - 1.1, 6.8, cz, 0, 0, Math.PI / 2, C.hazard);                      // coupling guard
      addBox(rs, 2.2, 0.12, 0.8, cx - 1.9, 6.35, cz, C.frame);
      addBox(rs, 0.5, 0.35, 0.45, cx - 2.2, 7.18, cz, C.dark);
      addLathe(rs, [[0.58, 6.2], [0.5, 5.9], [0.5, ySp]], 18, cx, 0, cz, 0, 0, 0, lerpHex(C.frame, C.steel, 0.3));
      addLathe(rs, [[0.5, ySp], [0.62, ySp], [0.62, ySp - 0.05], [0.5, ySp - 0.05]], 18, cx, 0, cz, 0, 0, 0, C.steel);
    } else {
      addBox(rs, 2.2, 0.7, 1.3, cx, yOut - 0.35, cz, C.frame);
      addBox(rs, 2.3, 0.08, 1.4, cx, yOut + 0.01, cz, C.steel);
      addHazard(rs, 1.8, 0.4, xf(cx, yOut - 0.35, cz + 0.655), C.hazard, C.hazardDark, 0.18, 0.03);
      addBox(GT, 1.5, 0.08, 1.2, cx, yOut - 0.35, cz, C.steel); addBox(GT, 0.2, 0.16, 0.22, cx + 0.85, yOut - 0.35, cz, C.dark);
      addRam(rs, GT, [cx + 2.95, yOut - 0.35, cz], [cx + 0.95, yOut - 0.35, cz], C.body, C.chrome, 0.16, 0.06, 0);
      addBox(rs, 0.5, 0.5, 0.5, cx + 1.45, yOut - 0.35, cz + 0.9, C.accent);
      addBox(rs, 0.5, 0.5, 0.5, cx - 1.45, yOut - 0.35, cz + 0.8, C.accent);
      addBox(rs, 1.3, 0.5, 1.3, cx, 7.05, cz, C.frame);                  // transition spout
      addLathe(rs, [[0.62, 7.3], [0.5, 6.9], [0.5, ySp]], 18, cx, 0, cz, 0, 0, 0, lerpHex(C.frame, C.steel, 0.3));
      addLathe(rs, [[0.5, 6.8], [0.5, ySp]], 18, cx, 0, cz, 0, 0, 0, lerpHex(C.frame, C.steel, 0.3));
      addLathe(rs, [[0.5, ySp], [0.62, ySp], [0.62, ySp - 0.05], [0.5, ySp - 0.05]], 18, cx, 0, cz, 0, 0, 0, C.steel);
    }
    // static telescoping outer sleeve + guide lugs
    addCylinder(rs, 0.5, 0.5, ySp - 5.25, 18, cx, (ySp + 5.25) / 2, cz, 0, 0, 0, lerpHex(C.frame, C.steel, 0.3));
    addLathe(rs, [[0.5, 5.25], [0.6, 5.25], [0.6, 5.3], [0.5, 5.3]], 18, cx, 0, cz, 0, 0, 0, C.steel);
    for (const s of [-1, 1]) { addBox(rs, 0.1, 0.4, 0.16, cx + s * 0.56, 5.5, cz, C.frame); addBox(rs, 0.1, 0.12, 0.22, cx + s * 0.58, 5.28, cz, C.dark); }
    // moving inner sleeve + wear-lined rubber skirt
    addCylinder(BT, 0.42, 0.42, 1.3, 14, cx, yTip + 0.65, cz, 0, 0, 0, C.steel);
    addLathe(BT, [[0.42, yTip + 0.12], [0.54, yTip + 0.12], [0.54, yTip + 0.2], [0.42, yTip + 0.2]], 18, cx, 0, cz, 0, 0, 0, C.trim);
    for (const s of [-1, 1]) { addBox(BT, 0.1, 0.12, 0.14, cx + s * 0.52, yTip + 0.28, cz, C.dark); addWire(BT, [cx + s * 0.55, yTip + 0.3, cz], [cx + s * 0.55, yTip + 1.0, cz], C.steel, 0.012, 4); }
    const rOut = [ringAt(cx, yTip + 0.02, cz, 0.43, 10), ringAt(cx, yTip - 0.4, cz, 0.8, 10)], rIn = [ringAt(cx, yTip + 0.02, cz, 0.4, 10).reverse(), ringAt(cx, yTip - 0.38, cz, 0.74, 10).reverse()];
    addLoft(BT, rOut, C.rubber); addLoft(BT, rIn, C.wear);
    addGouges(BT, rIn, 7, C.steel, 90 + k, [cx, yTip - 0.2, cz], 0.012, 0.012);
    band(BT, cx, yTip - 0.41, cz, 0.84, 0.06, 10, C.hazard);

    // service deck: diamond-tread grating, kick plates, yellow rails, brackets, stair, cabinet, hoses
    const zD = cz + sgn * 1.95;
    deck(rs, 4.0, 1.5, cx, yDeck, zD, 0.1);
    for (const s of [-1, 1]) {
      addBeam(rs, [cx + s * 1.9, yDeck - 0.14, cz + sgn * 1.1], [cx + s * 1.9, yDeck - 0.14, cz + sgn * 2.7], 0.14, 0.2, C.frame, [0, 1, 0]);
      addBeam(rs, [cx + s * 1.9, yDeck - 0.14, cz + sgn * 2.6], [cx + s * DC, yDeck - 0.14, cz + sgn * DC], 0.14, 0.2, C.frame, [0, 1, 0]);
      addBeam(rs, [cx + s * 1.9, yDeck - 0.2, cz + sgn * 2.4], [cx + s * DC, yDeck - 1.2, cz + sgn * DC], 0.1, 0.1, C.frame, [0, 1, 0]);
    }
    addRail(rs, [[cx - 2.0, yDeck, cz + sgn * 1.2], [cx - 2.0, yDeck, cz + sgn * 2.7], [cx - 0.55, yDeck, cz + sgn * 2.7]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.3 });
    addRail(rs, [[cx + 0.55, yDeck, cz + sgn * 2.7], [cx + 2.0, yDeck, cz + sgn * 2.7], [cx + 2.0, yDeck, cz + sgn * 1.2]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.3 });
    addRail(rs, [[cx - 2.0, yDeck, cz + sgn * 1.2], [cx - 0.9, yDeck, cz + sgn * 1.2]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.3 });
    addRail(rs, [[cx + 0.9, yDeck, cz + sgn * 1.2], [cx + 2.0, yDeck, cz + sgn * 1.2]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.3 });
    addStair(rs, [cx, 0.14, cz + sgn * (2.7 + yDeck / Math.tan(34 * Math.PI / 180))], [cx, yDeck, cz + sgn * 2.7], 0.95, C.frame, C.dark, C.hazard);
    addBox(rs, 1.8, 0.1, 1.2, cx, 0.17, cz + sgn * (2.7 + yDeck / Math.tan(34 * Math.PI / 180) + 0.5), lerpHex(C.timber, C.dark, 0.1));
    // pneumatic control cabinet on the outboard column with brass-fitted hoses to the air cylinder
    const kx = cx + DC - 0.5, kz = cz + sgn * DC - sgn * 0.1;
    addBox(rs, 0.5, 0.7, 0.28, kx, yDeck - 0.95, kz - sgn * 0.0, C.accent);
    addBox(rs, 0.4, 0.5, 0.02, kx, yDeck - 0.95, kz + sgn * 0.15, C.dark);
    rg.push({ g: new THREE.BoxGeometry(0.12, 0.08, 0.02).translate(kx, yDeck - 0.78, kz + sgn * 0.165), c: C.beacon });
    const cyP = rotary ? [cx + 1.9, yOut - 0.17, cz] : [cx + 2.75, yOut - 0.35, cz];
    addHose(rs, [[kx, yDeck - 0.7, kz - sgn * 0.14], [kx + 0.1, yDeck - 0.1, kz - sgn * 0.5], [cx + 2.1, yOut - 0.55, cz + sgn * 0.5], [cyP[0], cyP[1] - 0.15, cyP[2] + sgn * 0.12]], 0.035, C.rubber, C.steel, C.brass, 0.5);
    addLamp(rs, rg, cx - 1.9, yDeck + 1.9, cz + sgn * 2.7, 0.3, 0.2, 0.2, sgn > 0 ? 0 : Math.PI, C.frame, C.light, 0.5);
    // eyewash station at the stair head of the first silo of each row
    if (k === 0 || (quad && k === 2)) {
      const T = xf(cx - 1.55, yDeck, cz + sgn * 1.7, sgn > 0 ? Math.PI : 0), tmp = [];
      addCylinder(tmp, 0.04, 0.04, 1.0, 8, 0, 0.5, 0, 0, 0, 0, C.hazard); addBox(tmp, 0.5, 0.06, 0.4, 0, 1.0, 0.08, C.hazard);
      addCylinder(tmp, 0.17, 0.12, 0.1, 10, 0, 1.06, 0.1, 0, 0, 0, C.steel); addBox(tmp, 0.55, 0.45, 0.03, 0, 1.55, 0, C.sign);
      addBox(tmp, 0.12, 0.34, 0.04, 0, 1.55, 0.01, C.white); addBox(tmp, 0.34, 0.12, 0.04, 0, 1.55, 0.01, C.white);
      for (const t of tmp) { t.g.applyMatrix4(T); rs.push(t); }
    }
    // roof charge chute from the gallery floor to the roof collar
    addCylinder(GS, 0.4, 0.4, yG - 0.9 - (yTop + apexH + 0.55), 14, cx, (yG - 0.9 + yTop + apexH + 0.55) / 2, cz, 0, 0, 0, lerpHex(C.frame, C.steel, 0.3));
    addLathe(GS, [[0.4, yTop + apexH + 0.5], [0.58, yTop + apexH + 0.5], [0.58, yTop + apexH + 0.58], [0.4, yTop + apexH + 0.58]], 14, cx, 0, cz, 0, 0, 0, C.steel);
    addBox(GS, 0.9, 0.5, 0.7, cx, yG - 0.6, cz + 0.0, C.accent);
    // roof pylons carrying the branch gallery
    for (const dx of [-1, 1]) {
      const x = cx + dx * 3.3, yb = roofY(3.3), yt = yG - 0.95;
      addBox(GS, 0.4, yt - yb, 0.4, x, (yt + yb) / 2, cz, C.frame);
      addBox(GS, 0.7, 0.1, 0.7, x, yb + 0.03, cz, C.steel);
      addBeam(GS, [x, yb + 0.3, cz], [x + dx * -1.0, yt - 0.02, cz], 0.12, 0.12, C.frame, [0, 0, 1]);
    }
  });

  // gallery: enclosed truss conveyor galleries (main run across the tracks, branches over the roofs), feed tower, transfer house
  const gallery = (T, len, o = {}) => {
    const t = [], tg = [], td = o.td ?? 1.2;
    addBox(t, GW, 0.14, len, 0, -0.07, len / 2, C.dark);
    for (const s of [-1, 1]) {
      addBox(t, 0.16, 0.2, len, s * (GW / 2 - 0.08), -0.24, len / 2, C.frame);
      addBox(t, 0.16, 0.16, len, s * (GW / 2 - 0.08), -td, len / 2, C.frame);
    }
    const nP = Math.max(2, Math.round(len / 3.2));
    for (let i = 0; i <= nP; i++) {
      const z = i * len / nP;
      for (const s of [-1, 1]) {
        addBeam(t, [s * (GW / 2 - 0.08), -td, z], [s * (GW / 2 - 0.08), -0.24, z], 0.1, 0.1, C.frame, [1, 0, 0]);
        if (i < nP) { const z2 = (i + 1) * len / nP; addBeam(t, [s * (GW / 2 - 0.08), i % 2 ? -td : -0.24, z], [s * (GW / 2 - 0.08), i % 2 ? -0.24 : -td, z2], 0.1, 0.1, C.frame, [1, 0, 0]); }
      }
    }
    for (let i = 0; i < nP; i++) addBeam(t, [-GW / 2 + 0.1, -td + 0.02, (i + 0.5) * len / nP], [GW / 2 - 0.1, -td + 0.02, (i + 0.5) * len / nP], 0.1, 0.1, C.frame, [0, 0, 1]);
    const siding = lerpHex(C.siding, C.white, 0.1), rib = lerpHex(C.siding, C.dark, 0.2);
    for (const s of [-1, 1]) {
      addBox(t, 0.06, 1.0, len, s * GW / 2, 0.5, len / 2, siding);
      addBox(t, 0.06, GH - 1.85, len, s * GW / 2, 1.85 + (GH - 1.85) / 2, len / 2, siding);
      for (const yy of [0.3, 0.62, 2.18, 2.46]) addBox(t, 0.04, 0.04, len, s * (GW / 2 + 0.04), yy, len / 2, rib);
      const nb = Math.max(1, Math.floor(len / 3.0));
      for (let i = 0; i < nb; i++) { const zc = (i + 0.5) * len / nb; addBox(tg, 0.04, 0.82, len / nb - 0.5, s * GW / 2, 1.42, zc, C.glass); }
      for (let i = 0; i <= nb; i++) addBox(t, 0.1, 0.86, 0.1, s * (GW / 2 + 0.01), 1.42, i * len / nb, C.trim);
      addBox(t, 0.1, 0.06, len, s * (GW / 2 + 0.01), 1.0, len / 2, C.trim); addBox(t, 0.1, 0.06, len, s * (GW / 2 + 0.01), 1.85, len / 2, C.trim);
    }
    addProfileZ(t, [[-GW / 2 - 0.22, GH], [0, GH + 0.42], [GW / 2 + 0.22, GH], [GW / 2 + 0.22, GH - 0.08], [-GW / 2 - 0.22, GH - 0.08]], len + 0.2, len / 2, lerpHex(C.siding, C.trim, 0.55));
    addBox(t, 0.3, 0.12, len, 0, GH + 0.45, len / 2, C.dark);
    const cap = (z, dir) => {
      addBox(t, GW + 0.06, GH, 0.08, 0, GH / 2, z, siding);
      addBox(t, 0.9, 2.0, 0.06, 0, 1.0, z + dir * 0.05, C.frame);
      addBox(t, 0.7, 1.5, 0.02, 0, 1.0, z + dir * 0.09, lerpHex(C.frame, C.dark, 0.3));
      addLamp(t, tg, 0, 2.35, z + dir * 0.1, 0.3, 0.2, 0.2, dir > 0 ? 0 : Math.PI, C.frame, C.light, 0.4);
    };
    if (o.cap0) cap(0.04, -1); if (o.cap1) cap(len - 0.04, 1);
    if (len > 5) addBox(t, 0.08, 2.0, 0.9, GW / 2 + 0.07, 1.0, len * 0.3, C.frame);
    for (const q of t) { q.g.applyMatrix4(T); GS.push(q); }
    for (const q of tg) { q.g.applyMatrix4(T); GG.push(q); }
  };
  {
    const xT = xm, house = 5.3, cH = 2.35;
    const zRowLast = rows[rows.length - 1], zStart = zT + house / 2;
    // main run: tower house wall -> last branch junction, then branches along X over the silo roofs
    gallery(xf(xm, yG, zStart), zRowLast - zStart, { td: 1.4 });
    if (quad) for (const z of rows) gallery(xf(-xEnd, yG, z, Math.PI / 2), 2 * xEnd, { td: 0.9, cap0: true, cap1: true });
    else gallery(xf(xm - GW / 2, yG, 0, Math.PI / 2), xEnd - xm + GW / 2, { td: 0.9, cap0: true, cap1: true });
    // inclined feed stub off the house, ending on a bent
    { const th = 0.28, len = 11; gallery(xf(xm, yG, zT - house / 2, Math.PI, th), len, { td: 1.1, cap1: true }); const ze = zT - house / 2 - len * Math.cos(th), ye = yG - len * Math.sin(th);
      for (const s of [-1, 1]) addBox(GS, 0.45, ye - 1.0 - 0.12, 0.45, xm + s * 1.1, 0.12 + (ye - 1.1) / 2, ze + 0.8, C.frame);
      addBeam(GS, [xm - 1.1, ye - 1.0, ze + 0.8], [xm + 1.1, ye - 1.0, ze + 0.8], 0.3, 0.3, C.frame, [0, 0, 1]);
      addBeam(GS, [xm - 1.1, 1.4, ze + 0.8], [xm + 1.1, ye - 3.0, ze + 0.8], 0.12, 0.12, C.frame, [0, 0, 1]); addBeam(GS, [xm + 1.1, 1.4, ze + 0.8], [xm - 1.1, ye - 3.0, ze + 0.8], 0.12, 0.12, C.frame, [0, 0, 1]);
      addBox(GS, 1.8, 0.2, 1.8, xm, 0.1, ze + 0.8, C.concrete); }
    // feed tower: four legs, ring beams, X bracing, landings, caged ladder
    const lv = [0.4, 7.4, 14.4, 21.4, yG - 0.4], hh = 2.3;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(GS, 0.5, yG - 0.4 - 0.15, 0.5, xT + sx * hh, 0.15 + (yG - 0.55) / 2, zT + sz * hh, C.frame);
      addBox(GS, 1.2, 0.15, 1.2, xT + sx * hh, 0.2, zT + sz * hh, C.concrete); addBox(GS, 0.85, 0.08, 0.85, xT + sx * hh, 0.28, zT + sz * hh, C.steel);
      addHazard(GS, 0.5, 1.4, xf(xT + sx * hh, 1.1, zT + sz * hh + sz * 0.255, sz > 0 ? 0 : Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);
    }
    for (let i = 0; i < lv.length; i++) {
      const y = lv[i];
      if (i > 0) for (const s of [-1, 1]) { addBeam(GS, [xT - hh, y, zT + s * hh], [xT + hh, y, zT + s * hh], 0.26, 0.26, C.frame, [0, 0, 1]); addBeam(GS, [xT + s * hh, y, zT - hh], [xT + s * hh, y, zT + hh], 0.26, 0.26, C.frame, [1, 0, 0]); }
      if (i < lv.length - 1) {
        const y1 = lv[i + 1] - 0.15, y0 = y + 0.15;
        for (const s of [-1, 1]) {
          addBeam(GS, [xT - hh, y0, zT + s * hh], [xT + hh, y1, zT + s * hh], 0.14, 0.14, C.frame, [0, 0, 1]); addBeam(GS, [xT + hh, y0, zT + s * hh], [xT - hh, y1, zT + s * hh], 0.14, 0.14, C.frame, [0, 0, 1]);
          addBeam(GS, [xT + s * hh, y0, zT - hh], [xT + s * hh, y1, zT + hh], 0.14, 0.14, C.frame, [1, 0, 0]); addBeam(GS, [xT + s * hh, y0, zT + hh], [xT + s * hh, y1, zT - hh], 0.14, 0.14, C.frame, [1, 0, 0]);
        }
      }
    }
    cage(GS, xT - 0.8, zT + hh + 0.45, 0.35, yG - 0.4);
    for (const y of [7.4, 14.4, 21.4]) {
      deck(GS, 1.4, 1.5, xT + 0.95, y, zT + hh + 0.85, 0.1);
      addRail(GS, [[xT + 0.25, y, zT + hh + 1.6], [xT + 1.65, y, zT + hh + 1.6], [xT + 1.65, y, zT + hh + 0.1]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.3 });
    }
    // transfer house on top: floor, siding walls with windows and a door, gabled roof, hoist beam, lamps, obstruction beacon
    const yh = yG - 0.15;
    addBox(GS, house, 0.3, house, xT, yG - 0.3, zT, C.frame);
    for (const [dx, dz, w, d] of [[0, 1, house, 0.12], [0, -1, house, 0.12], [1, 0, 0.12, house], [-1, 0, 0.12, house]]) {
      const px = xT + dx * house / 2, pz = zT + dz * house / 2, along = dx ? 'z' : 'x';
      addBox(GS, w, 1.0, d, px, yh + 0.5, pz, lerpHex(C.siding, C.white, 0.1)); addBox(GS, w, 1.0, d, px, yh + cH + 0.9, pz, lerpHex(C.siding, C.white, 0.1));
      for (const yy of [0.3, 0.62]) addBox(GS, dx ? 0.04 : w, 0.04, dx ? d + 0.0 : 0.04, px, yh + yy, pz, C.dark);
      if (dz === 1 && false) continue;
      const wb = new THREE.BoxGeometry(dx ? 0.06 : 3.8, 0.9, dx ? 3.8 : 0.06).translate(px + dx * 0.02, yh + 1.5, pz + dz * 0.02);
      GG.push({ g: wb, c: C.glass });
      for (const q of [-1, 0, 1]) addBox(GS, dx ? 0.14 : 0.1, 0.95, dx ? 0.1 : 0.14, px + (dx ? dx * 0.02 : q * 1.9), yh + 1.5, pz + (dx ? q * 1.9 : dz * 0.02), C.trim);
    }
    addBox(GS, 0.1, 2.1, 1.0, xT + house / 2 + 0.08, yh + 1.05, zT + 1.9, C.frame);
    addProfileZ(GS, [[xT - house / 2 - 0.3, yh + 3.65], [xT, yh + 4.35], [xT + house / 2 + 0.3, yh + 3.65], [xT + house / 2 + 0.3, yh + 3.55], [xT - house / 2 - 0.3, yh + 3.55]], house + 0.6, zT, lerpHex(C.siding, C.trim, 0.55));
    addBeam(GS, [xT, yh + 3.9, zT - house / 2 - 0.1], [xT, yh + 3.9, zT - house / 2 - 1.6], 0.14, 0.2, C.frame, [0, 1, 0]); addBox(GS, 0.5, 0.22, 0.3, xT, yh + 3.7, zT - house / 2 - 1.5, C.accent);
    addLamp(GS, GG, xT + 1.6, yh + 3.2, zT + house / 2 + 0.15, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.5);
    addLamp(GS, GG, xT - 1.6, yh + 3.2, zT - house / 2 - 0.15, 0.3, 0.2, 0.2, Math.PI, C.frame, C.light, 0.5);
    addWire(GS, [xT, yh + 4.35, zT], [xT, yh + 5.4, zT], C.steel, 0.04, 6);
    rg.push({ g: new THREE.CylinderGeometry(0.13, 0.13, 0.22, 8).translate(xT, yh + 5.5, zT), c: C.beacon });
    // centre / mid pylon carrying the main run across the dual tracks
    { const xp = quad ? 0 : xm, zp = quad ? 0 : -3.9, yt = yG - 1.45;
      addBox(GS, 0.9, yt - 0.12, 0.9, xp, 0.12 + (yt - 0.12) / 2, zp, C.frame); addBox(GS, 1.5, 0.15, 1.5, xp, 0.2, zp, C.concrete);
      addHazard(GS, 0.9, 1.4, xf(xp, 1.1, zp + 0.455), C.hazard, C.hazardDark, 0.2, 0.03); addHazard(GS, 0.9, 1.4, xf(xp, 1.1, zp - 0.455, Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);
      addBeam(GS, [xp - 1.0, yt - 0.1, zp], [xp + 1.0, yt - 0.1, zp], 0.4, 0.3, C.frame, [0, 0, 1]);
      if (quad) for (const y of [12.6, 19.0]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBeam(GS, [xp + sx * 0.4, y, zp + sz * 0.4], [P * sx - sx * R * 0.7071 + sx * 0.05, y, P * sz - sz * R * 0.7071 + sz * 0.05], 0.16, 0.16, C.frame, [0, 1, 0]);
      else for (const s of [-1, 1]) addBeam(GS, [xp, 0.5, zp + s * 0.4], [xp, yt - 1.2, zp + s * 1.2], 0.12, 0.12, C.frame, [1, 0, 0]);
    }
  }

  // dust suppression: water cannons at the loadout bellows and the tower transfer point
  {
    const [cx, cz] = silos[quad ? 2 : 1], sgn = side(cz), x0 = cx + 5.2, z0 = cz + sgn * 5.5;
    addDustCannon(cannonN.solid, cannonN.glass, { x: x0, y: 0, z: z0, yaw: Math.atan2(cx - x0, cz - z0), pitch: 0.55, skid: C.hazard, body: C.body, dark: C.dark, steel: C.steel, brass: C.brass, mist: C.white, mistLen: 3.6, mistR: 0.8 });
    const tx = xm + 4.8, tz = zT + 0.8;
    addDustCannon(cannonN.solid, cannonN.glass, { x: tx, y: 0, z: tz, yaw: Math.atan2(xm - tx, zT - tz), pitch: 0.75, skid: C.hazard, body: C.body, dark: C.dark, steel: C.steel, brass: C.brass, mist: C.white, mistLen: 3.6, mistR: 0.8 });
  }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Aggregate silos',
  settings: {
    unitNumber: unitNumber('SL-01', 'on each silo, with a letter of its own'),
    siloArrangement: { type: 'choice', default: 'Four, over two tracks', label: 'Silos', affects: 'geometry', options: ['Four, over two tracks', 'Three in a row'], describe: 'How many there are, and how they stand.' },
    materialType: { type: 'choice', default: 'Concrete', label: 'Built of', affects: 'geometry', options: ['Concrete', 'Steel'], describe: 'Ribbed concrete, or bolted sheets of steel.' },
    dischargeMechanism: { type: 'choice', default: 'Turning drums', label: 'Let out by', affects: 'geometry', options: ['Turning drums', 'Slides'], describe: 'What is under each silo.' },
  },
  rig: {
    gates: { axis: 'x', slide: true, range: [0, 0.9], nodes: ['gateA', 'gateB', 'gateC', 'gateD'], describe: 'The slides under the silos open.' },
    spouts: { axis: 'y', slide: true, range: [-1, 0], nodes: ['bellowsA', 'bellowsB', 'bellowsC', 'bellowsD'], describe: 'The spouts come down to a wagon.' },
  },
  build,
});
