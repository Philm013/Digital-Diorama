/*
 * A small drill that brings up rods of rock, so that geologists can read what lies under the ground. It works in a canvas
 * hut through the winter; the cores are laid out in order in boxes on the racks beside it.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCylinder, addExhaust, addHazard, addHose, addLamp, addLathe,
  addLouvers, addPanel, addPile, addProfileZ, addRail, addSweep, addText, addWire, lerpHex, makeNode,
  mulberry32, openDeck, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const canvas = p.enclosureType !== 'Open frame';
  const tiers = Math.round(p.coreBoxStack), H = p.mastHeight;

  // main dimensions (metres)
  const yDk = 0.47, zM = 2.0, yB = 0.55, yTop = yB + H, yHinge = 3.45;       // platform top, drill axis z, mast base, mast top, hinge height above the roof
  const SX = 1.1, sz0 = -0.55, sz1 = 2.3, yEv = 2.6, yRd = 3.1;              // shack half-width, rear/front walls, eaves, ridge
  const yHd = 2.55;                                                          // rotary head centre at rest
  const canvasHex = lerpHex(C.sand, C.siding, 0.35), pipeHex = lerpHex(C.trim, C.dark, 0.3);
  const deck = openDeck(C, 0.4);
  const rodHex = lerpHex(C.steel, C.white, 0.2);

  // articulation nodes
  const root = makeNode('root');
  const machine = makeNode('machine', [0, 0, 0], root);
  const shack = makeNode('shack', [0, 0, 0], machine);
  const mast = makeNode('mast', [0, yHinge, zM], machine);
  const head = makeNode('drillHead', [0, yHd, zM], mast);
  const barrel = makeNode('coreBarrel', [0, yHd - 0.45, zM], head);
  const flapL = makeNode('flapL', [SX, 1.3, sz1], machine), flapR = makeNode('flapR', [-SX, 1.3, sz1], machine);
  const flywheel = makeNode('pumpFlywheel', [-0.45, 0.78, -2.75], machine);
  const racks = makeNode('coreRacks', [2.55, 0, 0], root);
  const ground = makeNode('groundSet', [0, 0, 0], root);
  const MS = machine.solid, MG = machine.glass, rs = root.solid;

  // drag skids, platform, cross tubes
  for (const sx of [-1, 1]) {
    const x = sx * 0.8;
    addCylinder(MS, 0.11, 0.11, 5.7, 10, x, 0.15, -0.15, Math.PI / 2, 0, 0, C.frame);                          // runners z -3.0 .. 2.7
    addSweep(MS, [[x, 0.15, 2.7], [x, 0.16, 3.0], [x, 0.3, 3.28], [x, 0.55, 3.42]], 0.11, 8, C.frame, true);   // upturned nose
    addBlob(MS, 0.11, 0, x, 0.15, -3.0, C.frame);
    addCylinder(MS, 0.09, 0.09, 0.06, 12, x, 0.55, 3.46, Math.PI / 2, 0, 0, C.steel);                            // tow eye
    addBox(MS, 0.2, 0.04, 5.2, x, 0.04, -0.2, C.wear);                                                         // wear shoe
    addBox(MS, 0.12, 0.14, 5.6, sx * 1.0, 0.4, -0.15, C.frame);                                                // platform edge channels
    for (const z of [-2.8, -1.5, -0.2, 1.2, 2.5]) addBox(MS, 0.1, 0.3, 0.1, x, 0.3, z, C.frame);
    addRail(MS, [[sx * 1.08, yDk, -2.9], [sx * 1.08, yDk, -2.4]], C.hazard, { h: 0.9, kick: 0.1, gap: 1.2 });
  }
  for (const z of [-2.8, -1.9, -1.0, 0, 1.0, 1.8, 2.5]) addCylinder(MS, 0.05, 0.05, 2.0, 8, 0, 0.33, z, 0, 0, Math.PI / 2, C.frame);
  deck(MS, 0.8, 5.6, 0.7, yDk, -0.15); deck(MS, 0.8, 5.6, -0.7, yDk, -0.15);                                   // grated platform with the hole slot between
  deck(MS, 0.6, 4.65, 0, yDk, -0.625); deck(MS, 0.6, 0.35, 0, yDk, 2.475);
  addLathe(MS, [[0.2, yDk - 0.02], [0.32, yDk - 0.02], [0.32, yDk + 0.1], [0.2, yDk + 0.1]], 16, 0, 0, zM, 0, 0, 0, C.steel);   // hole bushing
  for (const sx of [-1, 1]) addBox(MS, 0.1, 0.16, 0.34, sx * 0.3, yDk + 0.08, zM, C.dark);                      // rod slips

  // diesel power pack: louvers, door seams, radiator grille, exhaust with flapper, beacon, hydraulic tank
  {
    const x0 = -0.95, x1 = 0.95, y0 = yDk, y1 = 1.55, z0 = -2.3, z1 = -0.75, hc = (y0 + y1) / 2, zc = (z0 + z1) / 2;
    addBox(MS, x1 - x0, y1 - y0, z1 - z0, 0, hc, zc, C.body);
    addBox(MS, x1 - x0 + 0.04, 0.18, z1 - z0 + 0.04, 0, y0 + 0.09, zc, C.accent);
    addBox(MS, x1 - x0 + 0.1, 0.08, z1 - z0 + 0.1, 0, y1 + 0.04, zc, C.dark);
    for (const sx of [-1, 1]) {
      for (const z of [-1.9, -1.1]) addBox(MS, 0.03, y1 - y0 - 0.35, 0.03, sx * (x1 + 0.012), hc + 0.05, z, C.dark);
      addLouvers(MS, 0.9, 0.6, xf(sx * (x1 + 0.012), 1.1, -1.5, sx * Math.PI / 2), C.dark, 0.18, 0.07, C.frame);
      addHazard(MS, 0.7, 0.18, xf(sx * (x1 + 0.012), 0.72, -1.5, sx * Math.PI / 2), C.hazard, C.hazardDark, 0.12, 0.02);
      addText(MS, p.unitNumber, 0.28, 0, 0, C.dark, 0.02, xf(sx * (x1 + 0.03), 1.4, -1.5, sx * Math.PI / 2), 0.04);
    }
    addLouvers(MS, 1.4, 0.8, xf(0, 1.0, z0 - 0.012, Math.PI), C.dark, 0.2, 0.08, C.frame);
    addLamp(MS, MG, 0, 1.5, z0 - 0.07, 0.22, 0.14, 0.14, Math.PI, C.frame, C.light, 0.3);
    addExhaust(MS, 0.55, y1 + 0.08, -1.2, 1.4, 0.09, C.dark, C.rust, C.heat);
    addCylinder(MS, 0.13, 0.13, 0.5, 10, -0.5, y1 + 0.33, -1.0, 0, 0, 0, C.accent); addCylinder(MS, 0.17, 0.17, 0.07, 10, -0.5, y1 + 0.62, -1.0, 0, 0, 0, C.dark);
    MG.push({ g: new THREE.CylinderGeometry(0.08, 0.08, 0.16, 8).translate(-0.7, y1 + 0.17, -1.8), c: C.beacon }); addBox(MS, 0.18, 0.09, 0.18, -0.7, y1 + 0.09, -1.8, C.frame);
    // hydraulic tank + valve block on the front face, hoses forward to the mast and the head
    addBox(MS, 0.7, 0.55, 0.3, -0.55, 0.78, -0.58, C.accent); addBox(MS, 0.7, 0.05, 0.34, -0.55, 1.07, -0.58, C.dark);
    addBox(MS, 0.03, 0.3, 0.06, -0.9, 0.8, -0.58, C.glass);
    addBox(MS, 0.5, 0.4, 0.22, 0.5, 0.75, -0.62, C.accent); for (let k = 0; k < 4; k++) addCylinder(MS, 0.03, 0.03, 0.12, 6, 0.32 + k * 0.12, 0.75, -0.46, Math.PI / 2, 0, 0, C.brass);
  }

  // water pump + poly tank (rear skid extension): volute, motor, belt-driven flywheel, suction hose
  {
    const pz = -2.72;
    addBox(MS, 1.7, 0.1, 0.55, 0.05, yDk + 0.05, pz, C.frame);
    addCylinder(MS, 0.17, 0.17, 0.22, 14, -0.75, 0.78, pz, 0, 0, Math.PI / 2, C.body);                         // volute casing
    addCylinder(MS, 0.06, 0.06, 0.3, 8, -0.75, 0.98, pz, 0, 0, 0, C.steel); addCylinder(MS, 0.05, 0.05, 0.25, 8, -0.75, 0.78, pz - 0.2, Math.PI / 2, 0, 0, C.steel);   // discharge, inlet
    addBox(MS, 0.4, 0.34, 0.4, -0.2, 0.7, pz, C.accent); addCylinder(MS, 0.12, 0.12, 0.3, 12, -0.2, 0.7, pz + 0.26, Math.PI / 2, 0, 0, C.dark);   // drive motor
    addCylinder(MS, 0.06, 0.06, 0.1, 10, -0.45, 0.66, pz, 0, 0, Math.PI / 2, C.steel);                         // motor pulley
    addBox(MS, 0.03, 0.06, 0.4, -0.45, 0.9, pz, C.hazard); addBox(MS, 0.03, 0.06, 0.4, -0.45, 0.54, pz, C.hazard);   // open belt guard rails
    const W = flywheel.solid;
    addCylinder(W, 0.2, 0.2, 0.06, 16, -0.5, 0.78, pz, 0, 0, Math.PI / 2, C.steel);                              // flywheel rim
    addCylinder(W, 0.07, 0.07, 0.1, 10, -0.5, 0.78, pz, 0, 0, Math.PI / 2, C.dark);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; addBeam(W, [-0.5, 0.78, pz], [-0.5, 0.78 + Math.sin(a) * 0.18, pz + Math.cos(a) * 0.18], 0.04, 0.04, C.frame, [1, 0, 0]); }
    addCylinder(W, 0.035, 0.035, 0.05, 6, -0.5, 0.97, pz, 0, 0, Math.PI / 2, C.hazard);                          // timing mark
    addCylinder(MS, 0.4, 0.4, 0.8, 16, 0.65, yDk + 0.45, pz, 0, 0, 0, C.accent);                                // poly water tank
    addCylinder(MS, 0.15, 0.15, 0.08, 12, 0.65, yDk + 0.88, pz, 0, 0, 0, C.dark);
    for (const y of [0.7, 1.0]) addCylinder(MS, 0.41, 0.41, 0.04, 16, 0.65, y, pz, 0, 0, 0, C.frame);           // tank straps
    addHose(MS, [[0.3, 0.7, pz], [0.1, 0.55, pz - 0.28], [-0.55, 0.62, pz - 0.28], [-0.75, 0.78, pz - 0.25]], 0.05, C.rubber, C.steel, C.brass, 0.5);
    addHose(MS, [[-0.75, 1.13, pz], [-0.8, 1.5, pz + 0.3], [-0.95, 2.2, -0.2], [-0.5, 2.7, 1.2]], 0.045, C.rubber, C.steel, C.brass, 0.7);   // delivery hose up toward the mast
  }
  // weather shack: tubular frame, canvas walls and roof (canvas) or guard rails and bracing (open), hatch for the mast, flap doors
  {
    const SH = shack.solid, SG = shack.glass, zc = (sz0 + sz1) / 2, rl = sz1 - sz0;
    const roofY = (x) => (Math.abs(x) >= SX ? yEv - 0.04 : yEv + (1 - Math.abs(x) / SX) * (yRd - yEv) + 0.03);
    for (const sx of [-1, 1]) for (const z of [sz0, 0.875, sz1]) addCylinder(SH, 0.04, 0.04, yEv - yDk, 8, sx * SX, (yEv + yDk) / 2, z, 0, 0, 0, C.frame);   // columns
    for (const sx of [-1, 1]) {
      addCylinder(SH, 0.035, 0.035, rl, 8, sx * SX, yEv, zc, Math.PI / 2, 0, 0, C.frame);                                    // eave rails
      addCylinder(SH, 0.03, 0.03, rl, 8, sx * SX, 1.3, zc, Math.PI / 2, 0, 0, C.frame);                                     // girts
      addWire(SH, [sx * SX, yDk, sz0], [sx * SX, yEv, 0.875], C.frame, 0.016, 4); addWire(SH, [sx * SX, yEv, 0.875], [sx * SX, yDk, sz1], C.frame, 0.016, 4);   // side bracing
    }
    addCylinder(SH, 0.03, 0.03, 2 * SX, 8, 0, 1.3, sz0, 0, 0, Math.PI / 2, C.frame);                                         // rear girt
    for (const z of [sz0, 0.875, 1.65]) { for (const sx of [-1, 1]) addWire(SH, [sx * SX, yEv, z], [0, yRd, z], C.frame, 0.025, 6); }   // rafters
    for (const sx of [-1, 1]) { addWire(SH, [sx * SX, yEv, sz1], [sx * 0.3, roofY(0.3) - 0.04, sz1], C.frame, 0.025, 6); addBox(SH, SX - 0.45, 0.06, 0.06, sx * (SX + 0.45) / 2 + 0, yEv, sz1, C.frame); }   // front half rafters + header stubs
    addCylinder(SH, 0.03, 0.03, 1.65 - sz0, 8, 0, yRd, (sz0 + 1.65) / 2, Math.PI / 2, 0, 0, C.frame);                       // ridge
    for (const sx of [-1, 1]) for (const z of [1.65, sz1]) addBox(SH, 0.05, 0.05, 0.06, sx * 0.3, yRd - 0.28, z, C.frame);
    addBox(SH, 0.6, 0.05, 0.05, 0, yRd - 0.04, 1.65, C.frame);                                                               // hatch header
    for (const sx of [-1, 1]) addCylinder(SH, 0.05, 0.05, yHinge - yDk, 8, sx * 0.7, (yHinge + yDk) / 2, zM, 0, 0, 0, C.frame);   // hinge pylons through the roof
    for (const sx of [-1, 1]) { addBox(SH, 0.34, 0.08, 0.1, sx * 0.55, yHinge - 0.28, zM, C.frame); addBox(SH, 0.06, 0.5, 0.5, sx * 0.37, yHinge, zM, C.frame); }
    addWire(SH, [-0.7, yDk + 0.2, zM], [-SX, 1.3, sz1], C.frame, 0.016, 4); addWire(SH, [0.7, yDk + 0.2, zM], [SX, 1.3, sz1], C.frame, 0.016, 4);
    if (canvas) {
      const wy = (yEv - yDk - 0.1) / 2 + yDk + 0.1, wh = yEv - yDk - 0.1;
      for (const sx of [-1, 1]) {
        addBox(SH, 0.03, wh, rl + 0.1, sx * (SX + 0.03), wy, zc, canvasHex);                                                  // side canvas
        addBox(SH, 0.045, 0.06, rl + 0.12, sx * (SX + 0.03), yDk + 0.14, zc, pipeHex);                                        // bottom batten
        for (const z of [sz0 + 0.3, 0.875, sz1 - 0.3]) addBox(SH, 0.045, wh, 0.05, sx * (SX + 0.03), wy, z, pipeHex);        // seam straps
      }
      SG.push({ g: new THREE.BoxGeometry(0.02, 0.5, 0.7).translate(SX + 0.06, 1.75, 0.9), c: C.glass });
      for (const [bw, bh, bd, bx, by, bz] of [[0.03, 0.55, 0.04, SX + 0.06, 1.75, 0.53], [0.03, 0.55, 0.04, SX + 0.06, 1.75, 1.27], [0.03, 0.04, 0.78, SX + 0.06, 2.03, 0.9], [0.03, 0.04, 0.78, SX + 0.06, 1.47, 0.9]]) addBox(SH, bw, bh, bd, bx, by, bz, pipeHex);
      addBox(SH, 2 * SX + 0.06, wh, 0.03, 0, wy, sz0 - 0.03, canvasHex);                                                       // rear wall
      addProfileZ(SH, [[-SX, yEv], [SX, yEv], [0, yRd]], 0.03, sz0 - 0.03, canvasHex);                                          // rear gable
      addText(SH, p.unitNumber, 0.4, 0, 0, C.dark, 0.015, xf(0, 1.55, sz0 - 0.06, Math.PI), 0.05);
      const quad = (xa, xb, za, zb) => addPanel(SH, [xa, roofY(xa), za], [xa, roofY(xa), zb], [xb, roofY(xb), zb], [xb, roofY(xb), za], canvasHex, 0.03);
      quad(-SX - 0.08, 0, sz0 - 0.08, 1.65); quad(0, SX + 0.08, sz0 - 0.08, 1.65);                                              // roof planes behind the hatch
      quad(-SX - 0.08, -0.3, 1.65, sz1 + 0.1); quad(0.3, SX + 0.08, 1.65, sz1 + 0.1);                                           // roof planes beside the hatch
      for (const z of [sz0 + 0.3, 0.875, 1.4]) for (const sx of [-1, 1]) addWire(SH, [sx * (SX + 0.08), yEv - 0.02, z], [0, yRd + 0.05, z], pipeHex, 0.012, 4);   // roof tie cords
      for (const sx of [-1, 1]) { addBox(SH, 0.04, 0.08, 0.7, sx * 0.3, roofY(0.3) + 0.03, 1.98, pipeHex); addBox(SH, 0.7, 0.04, 0.04, 0, yRd + 0.06, 1.65, pipeHex); }
      for (const z of [0.3, 1.5]) for (const sx of [-1, 1]) addAxleX(SH, 0.025, 0.1, 6, sx * (SX + 0.07), 0.75, z, C.hazard);   // tie-down cleats
      for (const [sx, node] of [[1, flapL], [-1, flapR]]) {                                                                     // flap doors, hinged on the outer column
        const F = node.solid, fw = 0.65, fx = sx * (SX - fw / 2);
        addBox(F, fw, wh, 0.03, fx, wy, sz1, canvasHex);
        addBox(F, fw, 0.06, 0.045, fx, yDk + 0.14, sz1, pipeHex); addBox(F, 0.05, wh, 0.045, sx * (SX - fw), wy, sz1, pipeHex); addBox(F, fw, 0.05, 0.045, fx, yEv - 0.05, sz1, pipeHex);
        addBox(F, 0.04, 0.2, 0.05, sx * (SX - fw + 0.1), 1.2, sz1 + 0.03, C.chrome);                                          // grab strap
        for (const y of [0.8, 1.3, 2.0]) addCylinder(F, 0.03, 0.03, 0.12, 6, sx * SX, y, sz1, 0, 0, 0, C.steel);                // hinge barrels
      }
    } else {
      for (const sx of [-1, 1]) addRail(SH, [[sx * (SX + 0.1), yDk, sz0], [sx * (SX + 0.1), yDk, sz1]], C.hazard, { h: 1.0, kick: 0.1, gap: 1.2 });
      addRail(SH, [[-SX, yDk, sz0 - 0.1], [SX, yDk, sz0 - 0.1]], C.hazard, { h: 1.0, kick: 0.1, gap: 1.2 });
    }
    // interior: ceiling lamps, operator console with levers and gauges, stool
    for (const sx of [-1, 1]) addBox(SH, 0.07, 0.05, 0.9, sx * 0.55, yEv + 0.22, 0.6, C.light);
    addLamp(SH, SG, 0.9, 2.35, 1.9, 0.22, 0.16, 0.16, 0, C.frame, C.light, 0.4); addLamp(SH, SG, -0.9, 2.35, 1.9, 0.22, 0.16, 0.16, 0, C.frame, C.light, 0.4);
    addBox(SH, 0.4, 0.85, 0.7, -0.8, yDk + 0.43, 1.05, C.accent); addBox(SH, 0.44, 0.05, 0.74, -0.8, yDk + 0.88, 1.05, C.dark);
    addBox(SH, 0.34, 0.34, 0.05, -0.8, yDk + 1.12, 0.76, C.dark);
    for (let k = 0; k < 3; k++) { addBox(SH, 0.08, 0.08, 0.02, -0.92 + k * 0.12, yDk + 1.12, 0.735, C.glass); addCylinder(SH, 0.014, 0.014, 0.2, 6, -0.92 + k * 0.12, yDk + 0.99, 1.2, 0, 0, 0, C.dark); addBlob(SH, 0.03, 0, -0.92 + k * 0.12, yDk + 1.1, 1.2, k === 1 ? C.hazard : C.dark); }
    addCylinder(SH, 0.04, 0.04, 0.35, 8, -0.15, yDk + 0.18, 1.1, 0, 0, 0, C.steel); addCylinder(SH, 0.18, 0.18, 0.05, 10, -0.15, yDk + 0.37, 1.1, 0, 0, 0, C.rubber);
  }

  // fold-down lattice mast: square lattice, guide rails, crown sheaves; rotary head (water swivel, motor, chuck); core barrel string
  {
    const MN = mast.solid, panels = Math.max(5, Math.round(H / 0.55)), ph = H / panels, a = 0.25;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(MN, 0.07, H, 0.07, sx * a, yB + H / 2, zM + sz * a, C.frame);
    for (let i = 0; i <= panels; i++) {
      const y = yB + i * ph;
      for (const sz of [-1, 1]) addBox(MN, 2 * a, 0.045, 0.045, 0, y, zM + sz * a, C.frame);
      for (const sx of [-1, 1]) addBox(MN, 0.045, 0.045, 2 * a, sx * a, y, zM, C.frame);
      if (i < panels) {
        const y2 = y + ph, f = i % 2 ? 1 : -1;
        for (const sz of [-1, 1]) addWire(MN, [-a * f, y, zM + sz * a], [a * f, y2, zM + sz * a], C.frame, 0.018, 4);
        for (const sx of [-1, 1]) addWire(MN, [sx * a, y, zM - a * f], [sx * a, y2, zM + a * f], C.frame, 0.018, 4);
      }
    }
    for (const sx of [-1, 1]) addBox(MN, 0.05, H - 0.4, 0.05, sx * 0.13, yB + H / 2, zM + a + 0.05, C.steel);                    // head guide flats
    addBox(MN, 0.62, 0.08, 0.62, 0, yB + 0.04, zM, C.frame);                                                                       // base plate
    addBox(MN, 0.6, 0.3, 0.6, 0, yTop + 0.15, zM, C.body); addBox(MN, 0.66, 0.05, 0.66, 0, yTop + 0.32, zM, C.dark);              // crown block
    for (const sx of [-1, 1]) addAxleX(MN, 0.12, 0.05, 12, sx * 0.1, yTop + 0.1, zM + 0.34, C.steel);
    addLamp(MN, mast.glass, -0.2, yTop - 0.3, zM + 0.34, 0.2, 0.14, 0.14, 0, C.frame, C.light, 0.5); addLamp(MN, mast.glass, 0.2, yTop - 0.3, zM + 0.34, 0.2, 0.14, 0.14, 0, C.frame, C.light, 0.5);
    addHazard(MN, 0.4, 0.7, xf(0, yHinge + 0.9, zM + a + 0.04, 0), C.hazard, C.hazardDark, 0.14, 0.02);                              // chevrons above the hinge
    addAxleX(MN, 0.07, 0.7, 10, 0, yHinge, zM, C.chrome);                                                                           // hinge pin
    addHose(MN, [[-0.5, 2.7, 1.2], [-0.35, 3.1, 1.6], [-0.18, 3.2, zM + 0.1], [-0.02, yHd + 0.58, zM + 0.06]], 0.045, C.rubber, C.steel, C.brass, 0.7);   // water delivery to the swivel
    const HD = head.solid;
    addBox(HD, 0.5, 0.6, 0.46, 0, yHd, zM, C.body); addBox(HD, 0.52, 0.08, 0.48, 0, yHd + 0.34, zM, C.accent);
    for (const sx of [-1, 1]) for (const dy of [-0.2, 0.2]) addBox(HD, 0.1, 0.14, 0.08, sx * 0.13, yHd + dy, zM + 0.27, C.dark);   // guide shoes on the flats
    addCylinder(HD, 0.12, 0.12, 0.36, 12, 0.38, yHd + 0.1, zM, 0, 0, Math.PI / 2, C.accent); addCylinder(HD, 0.14, 0.14, 0.05, 12, 0.58, yHd + 0.1, zM, 0, 0, Math.PI / 2, C.dark);   // hydraulic motor
    addCylinder(HD, 0.09, 0.09, 0.3, 10, 0, yHd + 0.5, zM, 0, 0, 0, C.steel); addCylinder(HD, 0.035, 0.035, 0.18, 8, 0.1, yHd + 0.52, zM, 0, 0, Math.PI / 2, C.brass);   // water swivel
    addCylinder(HD, 0.17, 0.17, 0.2, 14, 0, yHd - 0.4, zM, 0, 0, 0, C.dark); addCylinder(HD, 0.19, 0.19, 0.04, 14, 0, yHd - 0.32, zM, 0, 0, 0, C.steel);   // chuck
    for (const sx of [-1, 1]) addHose(HD, [[sx * 0.38, yHd + 0.1, zM + 0.05], [sx * 0.3, yHd + 0.2, zM + 0.4], [sx * 0.2, yHd + 0.6, zM + 0.5]], 0.03, C.rubber, C.steel, C.brass, 0.4);
    const BN = barrel.solid; let y = yHd - 0.45;
    const seg = (len, r, hex) => { addCylinder(BN, r, r, len, 12, 0, y - len / 2, zM, 0, 0, 0, hex); y -= len; };
    seg(0.25, 0.065, C.steel); seg(0.35, 0.045, rodHex); seg(0.12, 0.06, C.dark);
    const yt = y; seg(1.1, 0.07, lerpHex(C.steel, C.white, 0.35));
    for (const f of [0.2, 0.8]) addCylinder(BN, 0.077, 0.077, 0.05, 12, 0, yt - 1.1 * f, zM, 0, 0, 0, C.dark);
    seg(0.14, 0.08, C.dark); seg(0.1, 0.082, C.rubber);
    for (let k = 0; k < 8; k++) { const t = k / 8 * Math.PI * 2; addBox(BN, 0.04, 0.03, 0.04, Math.cos(t) * 0.075, y + 0.015, zM + Math.sin(t) * 0.075, C.white); }   // diamond segments
  }
  // core racks: two oak-timber racks of labelled corrugated plastic core boxes, each holding rock core
  {
    const R = racks.solid, rnd = mulberry32(11), boxHex = lerpHex(C.white, C.sand, 0.4), zc = -0.05, topY = 0.24 + tiers * 0.3;
    let lab = 0;
    for (const x of [2.2, 2.95]) {
      for (const sx of [-1, 1]) for (const z of [zc - 1.2, zc, zc + 1.2]) addBox(R, 0.09, topY, 0.09, x + sx * 0.3, topY / 2, z, C.timber);   // posts
      for (const z of [zc - 0.6, zc + 0.6]) addBox(R, 0.7, 0.1, 0.12, x, 0.05, z, lerpHex(C.timber, C.dark, 0.2));                           // sleepers
      for (let k = 0; k < tiers; k++) {
        const y = 0.2 + k * 0.3;
        for (const sx of [-1, 1]) addBox(R, 0.06, 0.06, 2.5, x + sx * 0.3, y, zc, lerpHex(C.timber, C.dark, 0.1));                              // tier rails
        for (const z of [zc - 1.2, zc, zc + 1.2]) addBox(R, 0.6, 0.04, 0.06, x, y - 0.03, z, C.timber);                                         // cross bearers
        for (const z of [zc - 0.6, zc + 0.6]) {
          addBox(R, 0.46, 0.1, 1.05, x, y + 0.08, z, boxHex);                                                                                     // corrugated plastic tray
          for (const sx of [-1, 1]) addBox(R, 0.02, 0.12, 1.05, x + sx * 0.235, y + 0.09, z, lerpHex(boxHex, C.dark, 0.18));                    // tray side lips
          addBox(R, 0.4, 0.12, 0.02, x, y + 0.09, z - 0.535, lerpHex(boxHex, C.dark, 0.18)); addBox(R, 0.4, 0.12, 0.02, x, y + 0.09, z + 0.535, lerpHex(boxHex, C.dark, 0.18));
          for (let c = 0; c < 5; c++) addCylinder(R, 0.036, 0.036, 0.8 + rnd() * 0.18, 6, x - 0.17 + c * 0.085, y + 0.145, z, Math.PI / 2, 0, 0, lerpHex(C.rock, C.sand, 0.15 + rnd() * 0.6));   // rock core
          addBox(R, 0.3, 0.07, 0.015, x, y + 0.08, z + 0.545, C.white); addBox(R, 0.3, 0.012, 0.016, x, y + 0.07, z + 0.546, C.hazard);          // label plate
          if (k === tiers - 1 && lab++ < 4) addText(R, '0' + lab, 0.05, 0, 0, C.dark, 0.012, xf(x, y + 0.095, z + 0.555, 0), 0.01);
        }
      }
    }
  }

  // ground set: gravel pad, casing collar and return hose, sump pit with liner, crane mats, water drums, spare rods
  if (p.groundSet) {
    const G = ground.solid, gravel = lerpHex(C.rock, C.sand, 0.45), water = lerpHex(C.dark, C.steel, 0.25);
    addBox(G, 3.6, 0.04, 8.4, 0.2, 0.0, 0, gravel);
    addPile(G, -1.6, 0.04, -3.4, 0.7, C.rock, lerpHex(C.rock, C.sand, 0.4), C.sand, 5, 12);
    addPile(G, 1.9, 0.04, 3.9, 0.55, C.rock, lerpHex(C.rock, C.sand, 0.4), C.sand, 9, 10);
    addCylinder(G, 0.12, 0.12, 0.34, 12, 0, 0.17, zM, 0, 0, 0, C.steel);                                      // casing collar
    addLathe(G, [[0.12, 0.28], [0.22, 0.28], [0.22, 0.34], [0.12, 0.34]], 14, 0, 0, zM, 0, 0, 0, C.dark);
    addCylinder(G, 0.05, 0.05, 0.25, 8, -0.17, 0.2, zM, 0, 0, Math.PI / 2, C.steel);                           // return tee
    addHose(G, [[-0.28, 0.2, zM], [-0.7, 0.1, zM + 0.5], [-1.5, 0.1, zM + 0.4], [-2.2, 0.22, zM]], 0.06, C.rubber, C.steel, C.brass, 0.6);
    const px = -2.5, pz = 2.0;                                                                                   // sump pit
    addBox(G, 1.5, 0.02, 1.0, px, 0.05, pz, water);
    for (const [w, d, x, z] of [[1.7, 0.18, px, pz - 0.58], [1.7, 0.18, px, pz + 0.58], [0.18, 1.0, px - 0.8, pz], [0.18, 1.0, px + 0.8, pz]]) addBox(G, w, 0.14, d, x, 0.07, z, C.earth);
    for (let k = 0; k < 3; k++) addBox(G, 0.3, 0.025, 0.12, px - 0.9 + k * 0.9, 0.15, pz - 0.6 + (k % 2) * 1.2, C.accent);   // liner weights
    for (const [x, z] of [[-2.4, -1.4], [-2.95, -1.2]]) { addCylinder(G, 0.3, 0.3, 0.9, 14, x, 0.45, z, 0, 0, 0, C.accent); for (const y of [0.2, 0.7]) addCylinder(G, 0.31, 0.31, 0.04, 14, x, y, z, 0, 0, 0, C.dark); addCylinder(G, 0.07, 0.07, 0.05, 8, x + 0.12, 0.92, z, 0, 0, 0, C.steel); }
    for (let k = 0; k < 3; k++) addBox(G, 1.2, 0.16, 3.4, -4.2, 0.08 + k * 0.16, -0.4 + (k % 2) * 0.1, lerpHex(C.timber, C.dark, 0.07 * k));   // oak crane mats
    for (const z of [-1.4, 1.2]) addBox(G, 0.9, 0.1, 0.14, 4.0, 0.05, z, C.timber);                              // rod dunnage
    for (const [x, y] of [[-0.14, 0.15], [0, 0.15], [0.14, 0.15], [-0.07, 0.27], [0.07, 0.27]]) {
      addCylinder(G, 0.04, 0.04, 3.0, 8, 4.0 + x, y, -0.1, Math.PI / 2, 0, 0, rodHex);
      for (const o of [-1, 1]) addCylinder(G, 0.06, 0.06, 0.2, 8, 4.0 + x, y, -0.1 + o * 1.4, Math.PI / 2, 0, 0, C.dark);
    }
  }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Core drill',
  settings: {
    unitNumber: unitNumber('CR-09', 'on its engine and the hut'),
    enclosureType: { type: 'choice', default: 'Canvas hut', label: 'Shelter', affects: 'geometry', options: ['Canvas hut', 'Open frame'], describe: 'A canvas hut with doors, or a bare frame with a rail.' },
    coreBoxStack: { type: 'range', default: 3, min: 1, max: 5, step: 1, label: 'Boxes of cores', affects: 'geometry', describe: 'How high the boxes of cores are stacked.' },
    mastHeight: { type: 'range', default: 6.5, min: 4, max: 9, step: 0.5, label: 'Mast', affects: 'geometry', describe: 'How high its mast is.', unit: 'm' },
    groundSet: { type: 'toggle', default: true, label: 'Yard round it', affects: 'geometry', describe: 'The gravel, the pit for the water, the timber mats and the drums.' },
  },
  rig: {
    mast: { axis: 'x', range: [-90, 0], describe: 'Its mast folds back over the roof.' },
    drillHead: { axis: 'y', slide: true, range: [-0.4, 1], describe: 'The motor that turns the drill goes up and down the mast.' },
    drill: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3.6, nodes: ['coreBarrel'], describe: 'The drill turns.' },
    doors: { axis: 'y', range: [0, 110], nodes: ['flapL', 'flapR'], ratio: { flapR: -1 }, describe: 'The doors of the hut swing open.' },
    pump: { axis: 'x', range: [0, 360], driver: 'spin', gain: 4.8, nodes: ['pumpFlywheel'], describe: 'The flywheel of the water pump turns.' },
  },
  lacks: (p) => (p.enclosureType === 'Open frame' ? ['doors'] : []),
  build,
});
