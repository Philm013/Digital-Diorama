/*
 * The largest of dump trucks, for 400 tonnes of rock: six tyres of 4 m, a cab up on the deck beside the engine, a stair
 * across its front, and a ribbed body lined with wear plate on two telescoping rams.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCab, addCylinder, addExhaust, addGrating, addHazard, addHose, addLamp,
  addLouvers, addPile, addProfileX, addRail, addRam, addStair, addSweep, addText, addWheel, addWire, box,
  clamp, lerp, lerpHex, makeNode, mulberry32, openDeck, textWidth, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const ang = p.dumpBedAngle, th = ang * Math.PI / 180, load = p.rockLoad;

  // main dimensions (metres)
  const R = 2.0, W = 1.45, XF = 3.9, XRI = 2.6, XRO = 4.1, ZF = 4.6, ZR = -2.6;       // tyre radius / width, tyre centres, axle z
  const HY = 3.6, HZ = -5.9;                                                            // body hinge height and z
  const deck = openDeck(C, 0.5, 0.06);
  const wheel = (node, x, z, side) => addWheel(node.solid, { x, y: R, z, R, W, tyre: C.rubber, rim: C.frame, hub: C.steel, lug: C.dark, side, lugs: 26, segs: 20 });

  // articulation nodes
  const root = makeNode('root');
  const steerL = makeNode('steerL', [XF, R, ZF], root), steerR = makeNode('steerR', [-XF, R, ZF], root), wheelFL = makeNode('wheelFL', [XF, R, ZF], steerL), wheelFR = makeNode('wheelFR', [-XF, R, ZF], steerR);
  const axle = makeNode('rearAxle', [0, R, ZR], root), wheelsRL = makeNode('wheelsRL', [XRI, R, ZR], axle), wheelsRR = makeNode('wheelsRR', [-XRI, R, ZR], axle);
  const cab = makeNode('cab', [2.9, 4.7, 5.3], root);
  const grid = makeNode('retarderBox', [-2.9, 5.3, 5.2], root);
  const hoistL = makeNode('hoistL', [1.6, 3.1, -3.2], root), hoistR = makeNode('hoistR', [-1.6, 3.1, -3.2], root);
  const bodyN = makeNode('body', [0, HY, HZ], root);
  const S = root.solid, G = root.glass;

  // frame, suspension, axles, tyres
  for (const sx of [-1, 1]) addBox(S, 0.8, 1.0, 13.8, sx * 1.5, 2.9, 0.5, C.frame);                    // main rails z -6.4 .. 7.4
  for (const z of [-5.5, -3.9, -1.2, 1.0, 3.0, 5.6, 7.0]) addBox(S, 3.2, 0.7, 0.5, 0, 2.9, z, C.frame);
  addBox(S, 6.4, 1.0, 0.7, 0, 3.1, 7.65, C.frame); addBox(S, 3.6, 0.9, 0.6, 0, 3.0, -6.5, C.frame);       // front bumper, rear tow plate
  addHazard(S, 5.6, 0.7, xf(0, 3.05, 8.02, 0), C.hazard, C.hazardDark, 0.3, 0.04); addHazard(S, 3.2, 0.6, xf(0, 3.0, -6.82, Math.PI), C.hazard, C.hazardDark, 0.28, 0.04);
  addAxleX(S, 0.2, 0.5, 10, 0, 3.0, 8.15, C.steel);                                                         // tow hook
  addBox(S, 6.4, 0.9, 1.0, 0, R, ZF, C.frame);                                                              // front axle beam
  for (const sx of [-1, 1]) {
    addCylinder(S, 0.36, 0.36, 0.9, 14, sx * 2.4, 2.75, ZF, 0, 0, 0, C.dark); addCylinder(S, 0.25, 0.25, 1.0, 12, sx * 2.4, 3.55, ZF, 0, 0, 0, C.chrome);   // front hydropneumatic struts
    addBox(S, 0.9, 0.2, 0.9, sx * 2.4, 3.9, ZF, C.frame);
    addRam(S, S, [sx * 1.4, 2.2, 5.5], [sx * 3.3, 2.2, 5.15], C.body, C.chrome, 0.16, 0.09);                 // steering cylinders
    addCylinder(S, 0.35, 0.35, 1.5, 14, sx * 1.9, 2.95, ZR, 0, 0, 0, C.dark); addCylinder(S, 0.26, 0.26, 0.9, 12, sx * 1.9, 3.6, ZR, 0, 0, 0, C.chrome);   // rear struts
    addBox(S, 0.9, 0.2, 0.9, sx * 1.9, 3.85, ZR, C.frame);
    addBeam(S, [sx * 1.5, 2.6, -0.4], [sx * 1.5, 2.0, ZR - 0.3], 0.5, 0.5, C.frame);                          // trailing links
    addHose(S, [[sx * 1.4, 2.1, 5.5], [sx * 1.2, 2.7, 5.9], [sx * 1.0, 3.2, 6.4]], 0.07, C.rubber, C.steel, C.brass, 0.5);
  }
  addWire(S, [-2.4, 2.6, -3.9], [2.4, 2.6, -3.9], C.frame, 0.2, 8);                                          // lateral link
  addBox(S, 1.6, 1.3, 3.0, -2.35, 2.75, 1.3, C.accent); addBox(S, 1.6, 1.3, 3.0, 2.35, 2.75, 1.3, C.accent);   // hydraulic + fuel tanks
  addCylinder(S, 0.18, 0.18, 0.1, 10, 2.35, 3.45, 0.4, 0, 0, 0, C.steel); addBox(S, 0.05, 0.9, 0.1, -2.35, 2.75, 2.82, C.glass);
  addBox(S, 0.9, 0.5, 0.4, 0, 3.15, -1.2, C.accent); for (let k = 0; k < 5; k++) addCylinder(S, 0.05, 0.05, 0.2, 6, -0.32 + k * 0.16, 3.15, -1.0, Math.PI / 2, 0, 0, C.brass);   // valve manifold
  addHose(S, [[-0.3, 3.15, -1.0], [-0.9, 3.4, -1.8], [-1.5, 3.2, -3.0]], 0.07, C.rubber, C.steel, C.brass, 0.6); addHose(S, [[0.3, 3.15, -1.0], [0.9, 3.4, -1.8], [1.5, 3.2, -3.0]], 0.07, C.rubber, C.steel, C.brass, 0.6);
  // rear dual axle (articulating node): housing, differential, wheel stations and four tyres
  addBox(axle.solid, 6.4, 1.2, 1.4, 0, R, ZR, C.frame); addBlob(axle.solid, 0.95, 1, 0, R, ZR - 0.5, C.frame, 1.1, 1, 0.9);
  for (const sx of [-1, 1]) {
    addAxleX(axle.solid, 0.55, 3.4, 14, sx * 3.35, R, ZR, C.dark);
    const rear = sx > 0 ? wheelsRL : wheelsRR;
    wheel(rear, sx * XRI, ZR, sx); wheel(rear, sx * XRO, ZR, sx);
    addAxleX(axle.solid, 0.45, 0.2, 12, sx * (XRI + XRO) / 2, R, ZR, C.frame);
  }
  if (p.tireChains) for (const [sx, tyre] of [[-1, wheelsRR.solid], [1, wheelsRL.solid]]) for (const xc of [XRI, XRO]) {
    for (let k = 0; k < 20; k++) {
      const a = k / 20 * Math.PI * 2, pt = (dx, rr) => [sx * xc + dx, R + Math.cos(a) * rr, ZR + Math.sin(a) * rr];
      addSweep(tyre, [pt(-W * 0.5, R * 0.86), pt(-W * 0.34, R * 1.0), pt(W * 0.34, R * 1.0), pt(W * 0.5, R * 0.86)], 0.035, 5, C.steel, false);
    }
    for (const dx of [-0.34, 0.34]) { const path = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; path.push([sx * xc + dx * W, R + Math.cos(a) * R * 1.005, ZR + Math.sin(a) * R * 1.005]); } addSweep(tyre, path, 0.04, 5, C.steel, false); }
  }
  // steering fronts: knuckle, spindle and tyre
  for (const [node, sx] of [[steerL, 1], [steerR, -1]]) {
    addBox(node.solid, 0.9, 1.4, 0.9, sx * (XF - 0.95), R, ZF, C.frame); addAxleX(node.solid, 0.5, 1.6, 12, sx * (XF - 0.4), R, ZF, C.dark);
    wheel(sx > 0 ? wheelFL : wheelFR, sx * XF, ZF, sx);
  }
  // decks, hood, radiator, exhausts, access stair, cab, retarding grid box
  deck(S, 8.7, 4.4, 0.45, 4.6, 5.5, 0.1); deck(S, 7.2, 1.5, 1.2, 4.6, 8.45, 0.1);                    // main deck, front catwalk
  for (const sx of [-1, 1]) for (const z of [3.8, 7.0]) addBox(S, 0.5, 1.1, 0.5, sx * 2.9, 4.0, z, C.frame);
  addRail(S, [[4.8, 4.6, 3.3], [4.8, 4.6, 9.2], [1.15, 4.6, 9.2]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.6 });
  addRail(S, [[0.05, 4.6, 9.2], [-2.4, 4.6, 9.2], [-2.4, 4.6, 7.7], [-3.9, 4.6, 7.7], [-3.9, 4.6, 3.3]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.6 });
  addStair(S, [-3.0, 0.12, 11.6], [0.6, 4.58, 9.0], 1.1, C.frame, C.dark, C.hazard);               // diagonal stair crossing over the bumper
  addHazard(S, 1.0, 0.5, xf(0.6, 4.35, 9.22, 0), C.hazard, C.hazardDark, 0.14, 0.03);
  addProfileX(S, [[3.4, 4.6], [3.4, 5.5], [4.6, 5.7], [7.1, 5.6], [7.1, 4.6]], 3.4, -0.05, C.body);  // engine hood
  for (const sx of [-1, 1]) addLouvers(S, 2.4, 0.7, xf(-0.05 + sx * 1.71, 5.05, 5.0, sx * Math.PI / 2), C.dark, 0.18, 0.07, C.frame);
  addBox(S, 3.4, 2.0, 0.5, -0.05, 5.65, 7.35, C.body);                                                // radiator housing
  addLouvers(S, 2.9, 1.6, xf(-0.05, 5.65, 7.62, 0), C.dark, 0.2, 0.1, C.frame);
  addBox(S, 3.4, 0.14, 0.52, -0.05, 6.72, 7.35, C.accent);
  for (const sx of [-1, 1]) { addLamp(S, G, sx * 1.4, 4.95, 7.64, 0.5, 0.28, 0.18, 0, C.frame, C.light, 0); addLamp(S, G, sx * 1.0, 6.5, 7.64, 0.3, 0.2, 0.16, 0, C.frame, C.light, 0); }
  addText(S, p.unitNumber, 0.4, -0.05, 6.55, C.white, 0.02, xf(0, 0, 7.64, 0), 0.05);
  addExhaust(S, -1.2, 5.7, 4.4, 1.0, 0.15, C.dark, C.rust, C.heat); addExhaust(S, 0.9, 5.7, 4.4, 1.0, 0.15, C.dark, C.rust, C.heat);
  addCylinder(S, 0.2, 0.2, 0.6, 12, -0.2, 6.0, 6.5, 0, 0, 0, C.accent);                              // air cleaner
  addHose(S, [[-0.2, 6.3, 6.5], [-0.4, 6.4, 5.5], [-0.3, 5.9, 4.6]], 0.14, C.rubber, C.steel, C.steel, 1.0);
  {                                                                                                    // operator cab, offset left
    const tmp = [], tg = [];
    addCab(tmp, tg, { cx: 2.9, cz: 5.3, fy: 4.75, w: 2.0, d: 2.4, h: 2.2, doorX: 2.6, hex: C });
    for (const q of tmp) cab.solid.push(q); for (const q of tg) cab.glass.push(q);
    addLamp(cab.solid, cab.glass, 2.35, 7.1, 6.55, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.3); addLamp(cab.solid, cab.glass, 3.45, 7.1, 6.55, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.3);
    cab.glass.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8).translate(3.7, 7.2, 4.6), c: C.beacon });
    addBox(cab.solid, 0.5, 0.06, 0.04, 2.5, 6.4, 6.52, C.dark);                                         // wiper blade
    addBox(cab.solid, 0.1, 0.5, 0.2, 4.05, 5.9, 6.45, C.frame); addBox(cab.solid, 0.05, 0.5, 0.35, 4.1, 5.95, 6.55, C.dark);   // mirror
  }
  {                                                                                                    // retarding grid box
    const Q = grid.solid, x0 = -3.9, x1 = -1.9, y0 = 4.6, y1 = 6.0, z0 = 3.6, z1 = 6.9, xc = -2.9, zc = 5.25;
    addBox(Q, x1 - x0, y1 - y0, z1 - z0, xc, (y0 + y1) / 2, zc, C.body);
    addBox(Q, x1 - x0 + 0.1, 0.1, z1 - z0 + 0.1, xc, y0 + 0.05, zc, C.accent);
    addLouvers(Q, 2.9, 0.9, xf(x0 - 0.012, 5.3, zc, -Math.PI / 2), C.dark, 0.17, 0.08, C.frame);
    addLouvers(Q, 1.6, 0.9, xf(xc, 5.3, z1 + 0.012, 0), C.dark, 0.17, 0.08, C.frame);
    addGrating(Q, 1.8, 3.1, xf(xc, y1 + 0.04, zc, 0), C.dark, C.steel, 0.08, C.hazard);
    addCylinder(Q, 0.5, 0.5, 0.15, 14, xc, y1 + 0.1, 4.4, 0, 0, 0, C.dark);                           // cooling fan housing
    addBox(Q, 0.3, 0.4, 0.4, x1, 5.4, 4.2, C.accent); addHazard(Q, 1.4, 0.4, xf(xc, 4.85, z0 - 0.012, Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);
  }

  // three-stage hoist cylinders (rebuilt for the body angle)
  const padY = 3.75, padZ = -2.0, dy = padY - HY, dz = padZ - HZ;
  const upY = HY + dy * Math.cos(-th) - dz * Math.sin(-th), upZ = HZ + dy * Math.sin(-th) + dz * Math.cos(-th);
  for (const [N, sx] of [[hoistL, 1], [hoistR, -1]]) {
    const A = N.solid, p1 = [sx * 1.6, 3.1, -3.2], p2 = [sx * 1.6, upY, upZ];
    const at = (t) => [p1[0], lerp(p1[1], p2[1], t), lerp(p1[2], p2[2], t)];
    addBox(S, 0.9, 0.5, 0.7, sx * 1.6, 3.0, -3.3, C.frame);
    addWire(A, at(0), at(0.46), C.dark, 0.3, 14); addWire(A, at(0.34), at(0.74), C.steel, 0.22, 12); addWire(A, at(0.62), at(0.99), C.chrome, 0.15, 10);
    for (const t of [0.46, 0.74]) addWire(A, at(t - 0.02), at(t + 0.02), C.dark, t < 0.5 ? 0.36 : 0.27, 14);
    addAxleX(A, 0.3, 0.9, 12, p1[0], p1[1], p1[2], C.dark); addAxleX(A, 0.2, 0.8, 10, p2[0], p2[1], p2[2], C.steel);
  }

  // dump body (horizontal pose, tipped by the node): wear-plated floor and walls, ribbed flanks, rock canopy, tail, load
  {
    const B = [], BG = [], H = bodyN.solid, FY = 0.55, zC = -1.4, L = 9.2, hexW = C.wear, scour = lerpHex(C.wear, C.dark, 0.4), scour2 = lerpHex(C.wear, C.white, 0.5), rnd = mulberry32(31);
    addBox(B, 7.6, 0.22, L, 0, 3.8, zC, C.body);                                                           // floor structure
    for (const x of [-1.6, 0, 1.6]) addBox(B, 0.25, 0.5, L - 0.4, x, 3.5, zC, C.frame);        // longitudinal stiffeners
    for (const z of [-5.4, -3.4, -1.4, 0.6, 2.6]) addBox(B, 7.4, 0.2, 0.22, 0, 3.59, z, C.frame);
    for (const sx of [-1, 1]) {
      addBox(B, 0.25, 3.1, L, sx * 3.725, 5.45, zC, C.body);                                               // side walls
      addBox(B, 0.5, 0.34, L + 0.1, sx * 3.75, 7.1, zC, C.accent);                                         // top rail box
      addBox(B, 0.06, 2.9, L - 0.4, sx * 3.58, 5.4, zC, hexW);                                             // wear liner
      for (let k = 0; k < 8; k++) addBox(B, 0.14, 2.8, 0.14, sx * 3.88, 5.45, -5.5 + k * 1.2, C.accent);   // vertical rib posts
      for (const y of [4.6, 6.2]) addBox(B, 0.12, 0.14, L - 0.2, sx * 3.88, y, zC, C.accent);
      addBox(B, 0.06, 1.24, textWidth(p.unitNumber, 0.9) + 0.6, sx * 3.95, 6.25, -1.7, C.body);                 // the number, on a plate clear of the ribs
      addText(B, p.unitNumber, 0.9, 0, 0, C.dark, 0.03, xf(sx * 3.99, 5.8, -1.7, sx * Math.PI / 2), 0.1);
      addCylinder(H, 0.28, 0.28, 0.9, 12, sx * 2.3, HY, HZ, 0, 0, Math.PI / 2, C.steel);                  // hinge pin barrels
      addBox(H, 0.5, 0.9, 0.5, sx * 2.3, 3.95, HZ - 0.05, C.frame);
      addBox(H, 0.5, 0.2, 0.5, sx * 1.6, padY + 0.1, padZ, C.frame);                                              // hoist pads
    }
    addBox(B, 7.2, 3.6, 0.25, 0, 5.7, 3.2, C.body); addBox(B, 6.9, 3.4, 0.06, 0, 5.6, 3.05, hexW);       // front wall + liner
    for (let k = 0; k < 6; k++) addBox(B, 0.14, 3.2, 0.12, -3.0 + k * 1.2, 5.6, 3.35, C.accent);
    addBox(B, 6.9, 0.06, L - 0.4, 0, 3.94, zC, hexW);                                                        // floor wear plate
    addBox(B, 7.4, 0.36, 0.3, 0, 4.0, -6.15, C.body); addHazard(B, 6.6, 0.3, xf(0, 3.98, -6.32, Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);   // tail lip
    addCylinder(B, 0.12, 0.12, 7.6, 8, 0, 4.15, -6.1, 0, 0, Math.PI / 2, C.accent);
    addProfileX(B, [[3.0, 7.55], [7.5, 7.35], [7.5, 7.12], [3.0, 7.32]], 7.9, 0, C.body);                    // rock canopy plate
    for (const sx of [-1, 1]) addBox(B, 0.2, 0.7, 4.6, sx * 3.95, 7.0, 5.3, C.accent);
    for (const z of [4.4, 5.8, 7.2]) addBox(B, 7.6, 0.22, 0.14, 0, 7.12, z, C.accent);
    addHazard(B, 7.4, 0.3, xf(0, 7.22, 7.52, 0), C.hazard, C.hazardDark, 0.22, 0.03);
    for (const x of [-2.0, 2.0]) addLamp(B, BG, x, 7.0, 7.45, 0.34, 0.22, 0.2, 0, C.frame, C.light, 0.3);
    for (let k = 0; k < 70; k++) {                                                                           // scoured gouges in the floor wear plate
      const Lg = 0.8 + rnd() * 3.0, a = (rnd() - 0.5) * 0.18;
      const g2 = new THREE.BoxGeometry(0.04 + rnd() * 0.05, 0.012, Lg).rotateY(a).translate((rnd() - 0.5) * 6.5, 3.975, zC + (rnd() - 0.5) * (L - 3));
      B.push({ g: g2, c: rnd() < 0.55 ? scour : scour2 });
    }
    for (const sx of [-1, 1]) for (let k = 0; k < 18; k++) {
      const g2 = new THREE.BoxGeometry(0.012, 0.04 + rnd() * 0.04, 0.8 + rnd() * 2.4).rotateX((rnd() - 0.5) * 0.1).translate(sx * 3.545, 4.4 + rnd() * 2.2, zC + (rnd() - 0.5) * (L - 3));
      B.push({ g: g2, c: rnd() < 0.55 ? scour : scour2 });
    }
    // payload: slides rearward and thins as the body tips
    const f = clamp(1 - ang / 50 * 0.85, 0.15, 1), ore = lerpHex(C.rock, C.sand, 0.2), oreHi = lerpHex(C.rock, C.sand, 0.45);
    if (load === 'Ore') {
      addPile(B, 0, 3.97, -4.2 - (1 - f) * 1.6, 3.3 * f + 0.4, C.rock, ore, oreHi, 3, 14);
      addPile(B, 0.2, 3.97, -1.0 - (1 - f) * 3.0, 3.1 * f + 0.3, C.rock, ore, oreHi, 8, 14);
      for (let k = 0; k < 46; k++) { const a = rnd() * Math.PI * 2, rr = rnd() * 2.6 * f; addBlob(B, 0.14 + rnd() * 0.3, 0, Math.cos(a) * rr, 3.97 + (1 - rr / (3.1 * f + 0.3)) * 2.0 * f + 0.1, -2.6 - (1 - f) * 2.2 + Math.sin(a) * 2.8 * f, lerpHex(C.rock, C.sand, rnd() * 0.6), 1.2, 0.8, 1.1); }
    } else if (load === 'Boulders') {
      const bz = -(1 - f) * 2.4;
      [[-1.9, -4.9, 1.2], [1.8, -4.6, 1.1], [0.1, -3.4, 1.3], [-2.3, -1.8, 1.0], [2.2, -1.6, 0.9], [-0.4, -0.2, 1.1], [1.0, -4.2, 0.8], [-1.0, -2.3, 0.7]].forEach(([x, z, r], i) => {
        addBlob(B, r, 1, x, 3.97 + r * 0.72 + (i === 6 ? 0.9 : 0), z + bz, lerpHex(C.rock, C.sand, 0.3 + (i % 4) * 0.08), 1.05, 0.85, 1.0);
      });
    }
    for (const q of B) q.g.translate(0, FY, 0); for (const q of BG) q.g.translate(0, FY, 0);
    for (const q of B) bodyN.solid.push(q); for (const q of BG) bodyN.glass.push(q);
  }
  bodyN.turn.x = -th;
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Mining haul truck',
  settings: {
    unitNumber: unitNumber('HT-400', 'on both sides of the body and over the radiator'),
    dumpBedAngle: { type: 'range', default: 0, min: 0, max: 50, step: 1, label: 'Tipped by', affects: 'geometry', describe: 'How far its body is tipped: the rams and the load go with it.', unit: '°' },
    rockLoad: { type: 'choice', default: 'Ore', label: 'Load', affects: 'geometry', options: ['Empty', 'Ore', 'Boulders'], describe: 'What it carries.' },
    tireChains: { type: 'toggle', default: false, label: 'Tyre chains', affects: 'geometry', describe: 'Chains round the rear tyres, for ice and sharp rock.' },
  },
  rig: {
    wheels: { axis: 'x', range: [-360, 360], driver: 'roll', gain: 28.6, nodes: ['wheelFL', 'wheelFR', 'wheelsRL', 'wheelsRR'], describe: 'Its wheels turn as it drives.' },
    steering: { axis: 'y', range: [-30, 30], driver: 'steer', nodes: ['steerL', 'steerR'], describe: 'Its front wheels steer.' },
    rearAxle: { axis: 'z', range: [-5, 5], describe: 'Its rear axle rocks over rough ground.' },
  },
  build,
});
