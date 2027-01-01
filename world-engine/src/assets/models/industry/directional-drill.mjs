/*
 * A drill that goes in at a slant and can be steered under a road or a river, to pull a pipe or a cable through without
 * digging a trench.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCrawlerTrack, addCylinder, addExhaust, addHazard, addHose, addLamp,
  addLathe, addLouvers, addRail, addRam, addSweep, addText, box, clamp, lerp, lerpHex, makeNode, openDeck,
  unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const aDeg = p.rampAngle, al = aDeg * Math.PI / 180, ta = Math.tan(al), sa = Math.sin(al), ca = Math.cos(al);
  const spa = p.anchoringSpades, nPipes = Math.round(p.pipeMagazine * 12);

  // main dimensions (metres)
  const R = 0.5, Lc = 3.4, TW = 0.62, TX = 1.18;                       // tracks: 1.0 m tall, 4.4 m long, 0.62 m shoes
  const yD = 1.3, yP = 1.55, zP = 2.7, Lf = 6.2, pipeL = 3.05;        // deck, frame pivot (axis) height and nose z, frame length, 10 ft rod
  const yAx = (z) => yP + (zP - z) * ta;                                // frame axis height above grade at plan z (frame baked at rampAngle)
  const fw = (dy, dz) => [yP + dy * ca - dz * sa, zP + dy * sa + dz * ca];  // frame-local (offset above axis, distance along frame from the nose; negative = rearward) -> world [y, z]
  const zE = zP + yP / ta;                                              // bore entry: frame axis meets grade
  const zc0 = zP - 3.1, zCh = zc0 + 1.0;                                // carriage mid-stroke centre, chuck centre
  const zA = 1.0, yG = yAx(zA) + 1.2 / ca, yArm = yG + 0.4, xArm = 1.25; // loader arm post and staged rod height

  const deck = openDeck(C, 0.45);
  const rodHex = lerpHex(C.steel, C.white, 0.2);

  // articulation nodes
  const root = makeNode('root');
  const machine = makeNode('machine', [0, 0, 0], root);
  const trackL = makeNode('trackL', [TX, R, 0], machine), trackR = makeNode('trackR', [-TX, R, 0], machine);
  const station = makeNode('operatorStation', [-1.05, yD, 1.2], machine);
  const pump = makeNode('mudPump', [-1.1, yD, -0.6], machine);
  const frame = makeNode('thrustFrame', [0, yP, zP], machine);
  const carr = makeNode('carriage', [0, yP, zc0], frame);
  const chuck = makeNode('chuck', [0, yP, zCh], carr);
  const arm = makeNode('loaderArm', [xArm, yArm, zA], machine);
  const mag = makeNode('magazine', [2.4, yD, -0.2], machine);
  const ybS = lerp(1.15, -0.5, spa);                                    // spade blade underside (world) when driven / stowed
  const ancL = makeNode('anchorL', [1.3, ybS + 0.5, -2.75], machine), ancR = makeNode('anchorR', [-1.3, ybS + 0.5, -2.75], machine);
  const ground = makeNode('groundSet', [0, 0, 0], root);
  const MS = machine.solid, MG = machine.glass, rs = root.solid;

  // tracks, chassis, decks, walkways
  for (const [node, sx] of [[trackL, 1], [trackR, -1]]) {
    const tmp = [];
    addCrawlerTrack(tmp, { x: sx * TX, w: TW, Lc, R, side: sx, thick: 0.14, pitch: 0.4, shoe: C.dark, cleat: C.frame, frame: C.frame, roller: C.frame, hub: C.steel, dark: C.dark, mud: 0.3, mudHex: C.earth, seed: sx > 0 ? 7 : 23 });
    for (const q of tmp) node.solid.push(q);
  }
  for (const sx of [-1, 1]) {
    addBox(MS, 0.62, 0.34, 4.5, sx * TX, 1.14, 0, C.frame);              // main chassis rails over the track frames
    addBox(MS, 0.3, 0.3, 0.7, sx * 1.34, 1.1, 2.55, C.frame);            // front lashing / jack points
    addAxleX(MS, 0.09, 0.34, 8, sx * 1.34, 1.1, 2.9, C.steel);
  }
  for (const z of [-2.0, -1.0, 0.0, 1.0, 2.0]) addBox(MS, 2.0, 0.28, 0.35, 0, 1.12, z, C.frame);   // cross members
  deck(MS, 2.9, 4.4, 0, yD, 0);                                          // main deck
  addBox(MS, 2.9, 0.14, 0.2, 0, 1.55, -2.3, C.hazard);                   // rear bumper bar
  addHazard(MS, 2.6, 0.32, xf(0, 1.27, -2.31, Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);
  for (const sx of [-1, 1]) addRail(MS, [[sx * 1.47, yD, 2.1], [sx * 1.47, yD, -2.15]], C.hazard, { h: 1.0, kick: 0.1, gap: 1.5 });
  addRail(MS, [[-1.47, yD, -2.15], [1.47, yD, -2.15]], C.hazard, { h: 1.0, kick: 0.1, gap: 1.5 });
  for (const z of [1.2, 1.9]) addBox(MS, 0.46, 0.04, 0.34, -1.74, 0.5 + (z - 1.2) * 0.0 + (z > 1.5 ? 0.45 : 0), z, C.hazard);   // boarding step plates
  addBox(MS, 0.04, 0.9, 0.04, -1.5, 0.95, 1.55, C.hazard); addBox(MS, 0.3, 0.04, 0.04, -1.5, 1.4, 1.55, C.hazard);

  // diesel house (left rear): louvers, door seams, radiator grille, exhaust with rain flapper, air cleaner, beacon
  {
    const x0 = 0.85, x1 = 1.45, y0 = yD, y1 = 2.5, z0 = -2.15, z1 = 0.15, xc = (x0 + x1) / 2, hc = (y0 + y1) / 2, zc = (z0 + z1) / 2;
    addBox(MS, x1 - x0, y1 - y0, z1 - z0, xc, hc, zc, C.body);
    addBox(MS, x1 - x0 + 0.04, 0.2, z1 - z0 + 0.04, xc, y0 + 0.1, zc, C.accent);
    addBox(MS, x1 - x0 + 0.1, 0.08, z1 - z0 + 0.1, xc, y1 + 0.04, zc, C.dark);
    for (const z of [-1.55, -0.3]) addBox(MS, 0.04, 1.0, 0.03, x1 + 0.012, hc - 0.05, z, C.dark);            // door seams
    for (const z of [-1.45, -0.2]) addBox(MS, 0.05, 0.12, 0.04, x1 + 0.03, hc - 0.05, z, C.chrome);          // door handles
    addLouvers(MS, 1.2, 0.6, xf(x1 + 0.012, 1.75, -0.92, Math.PI / 2), C.dark, 0.2, 0.08, C.frame);
    addHazard(MS, 0.9, 0.22, xf(x1 + 0.012, 1.45, -0.92, Math.PI / 2), C.hazard, C.hazardDark, 0.14, 0.03);
    addText(MS, p.unitNumber, 0.34, 0, 0, C.dark, 0.02, xf(x1 + 0.03, 2.2, -0.92, Math.PI / 2), 0.05);
    addLouvers(MS, 0.5, 0.9, xf(xc, 1.85, z0 - 0.012, Math.PI), C.dark, 0.2, 0.08, C.frame);               // radiator grille
    addLamp(MS, MG, xc, 2.38, z0 - 0.07, 0.25, 0.16, 0.16, Math.PI, C.frame, C.light, 0.3);
    addExhaust(MS, 1.2, y1 + 0.08, -1.7, 1.5, 0.1, C.dark, C.rust, C.heat);
    addCylinder(MS, 0.14, 0.14, 0.55, 10, 1.0, y1 + 0.35, -0.55, 0, 0, 0, C.accent); addCylinder(MS, 0.18, 0.18, 0.08, 10, 1.0, y1 + 0.66, -0.55, 0, 0, 0, C.dark);
    addSweep(MS, [[1.0, y1 + 0.7, -0.55], [1.0, y1 + 0.85, -0.55], [1.0, y1 + 0.85, -1.1], [1.0, y1 + 0.15, -1.2]], 0.05, 8, C.steel, true);
    MG.push({ g: new THREE.CylinderGeometry(0.09, 0.09, 0.18, 8).translate(1.35, y1 + 0.2, 0.0), c: C.beacon });
    addBox(MS, 0.2, 0.1, 0.2, 1.35, y1 + 0.1, 0.0, C.frame);
    // hydraulic hoses from the pack to the frame side (static runs on the deck)
    addHose(MS, [[0.85, 1.9, 0.0], [0.7, 1.7, 0.4], [0.7, 1.45, 1.1], [0.62, 1.4, 1.6]], 0.045, C.rubber, C.steel, C.brass, 0.5);
    addHose(MS, [[0.85, 1.7, -0.2], [0.72, 1.55, 0.5], [0.66, 1.4, 1.3], [0.5, 1.4, 1.8]], 0.045, C.rubber, C.steel, C.brass, 0.5);
  }

  // operator station (right front): canopy, windshield, seat, joystick console
  {
    const S = station.solid, cx = -1.05, cz = 1.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(S, 0.07, 1.95, 0.07, cx + sx * 0.42, yD + 0.975, cz + sz * 0.72, C.frame);
    addBox(S, 1.0, 0.07, 1.6, cx, 3.28, cz, C.body); addBox(S, 1.05, 0.04, 1.65, cx, 3.34, cz, C.dark);
    addLamp(S, station.glass, cx - 0.3, 3.22, cz + 0.83, 0.24, 0.16, 0.16, 0, C.frame, C.light, 0.3); addLamp(S, station.glass, cx + 0.3, 3.22, cz + 0.83, 0.24, 0.16, 0.16, 0, C.frame, C.light, 0.3);
    station.glass.push({ g: new THREE.BoxGeometry(0.76, 0.75, 0.02).translate(cx, 2.5, cz + 0.74), c: C.glass });
    station.glass.push({ g: new THREE.BoxGeometry(0.02, 0.75, 1.3).translate(cx - 0.43, 2.5, cz), c: C.glass });
    addBox(S, 0.8, 0.05, 0.05, cx, 2.1, cz + 0.74, C.frame); addBox(S, 0.05, 0.05, 1.4, cx - 0.43, 2.1, cz, C.frame);
    addCylinder(S, 0.06, 0.06, 0.4, 8, cx, yD + 0.2, cz - 0.15, 0, 0, 0, C.steel);       // seat pedestal
    addBox(S, 0.46, 0.1, 0.46, cx, yD + 0.45, cz - 0.15, C.rubber); addBox(S, 0.46, 0.5, 0.08, cx, yD + 0.75, cz - 0.4, C.rubber);
    addBox(S, 0.38, 0.45, 0.55, cx + 0.15, yD + 0.28, cz + 0.4, C.accent);                // control console
    addBox(S, 0.34, 0.12, 0.3, cx + 0.15, yD + 0.58, cz + 0.4, C.dark);
    for (const q of [-0.1, 0.1]) { addCylinder(S, 0.015, 0.015, 0.16, 6, cx + 0.15 + q, yD + 0.72, cz + 0.35, 0, 0, 0, C.dark); addBlob(S, 0.035, 0, cx + 0.15 + q, yD + 0.82, cz + 0.35, C.hazard); }
    addBox(S, 0.3, 0.2, 0.04, cx + 0.15, yD + 0.78, cz + 0.62, C.dark);                  // display
    addBox(S, 0.26, 0.14, 0.02, cx + 0.15, yD + 0.78, cz + 0.645, C.glass);
  }

  // mud pump skid + bentonite tank (right rear): triplex pump, pulsation dampener, brass manifold, hoses
  {
    const P = pump.solid, px = -1.1;
    addBox(P, 0.78, 0.12, 1.75, px, yD + 0.06, -0.55, C.frame);
    addBox(P, 0.6, 0.45, 0.5, px, yD + 0.35, 0.0, C.accent); addCylinder(P, 0.18, 0.18, 0.4, 12, px, yD + 0.4, 0.45, Math.PI / 2, 0, 0, C.dark);   // drive motor
    addBox(P, 0.62, 0.55, 0.55, px, yD + 0.4, -0.55, C.body);                                  // crankcase
    for (const q of [-0.18, 0, 0.18]) { addCylinder(P, 0.05, 0.05, 0.4, 10, px + q, yD + 0.45, -1.0, Math.PI / 2, 0, 0, C.chrome); addCylinder(P, 0.075, 0.075, 0.1, 10, px + q, yD + 0.45, -0.83, Math.PI / 2, 0, 0, C.steel); }
    addBox(P, 0.64, 0.38, 0.26, px, yD + 0.45, -1.28, C.wear);                                 // fluid end
    addBox(P, 0.78, 0.1, 0.1, px, yD + 0.72, -1.28, C.brass);                                  // discharge manifold
    for (const q of [-0.3, 0, 0.3]) addCylinder(P, 0.04, 0.04, 0.18, 8, px + q, yD + 0.78, -1.28, 0, 0, 0, C.brass);
    addLathe(P, [[0.0, 0], [0.2, 0.05], [0.24, 0.25], [0.12, 0.42], [0.06, 0.46]], 12, px, yD + 0.8, -1.28, 0, 0, 0, C.dark);   // pulsation dampener
    addCylinder(P, 0.05, 0.05, 0.12, 8, px, yD + 1.28, -1.28, 0, 0, 0, C.chrome);
    addBox(P, 0.5, 0.3, 0.04, px, yD + 0.45, -0.22, C.hazard);                                 // belt guard
    addHazard(P, 0.4, 0.2, xf(px, yD + 0.45, -0.19, 0), C.hazard, C.hazardDark, 0.12, 0.02);
    // bentonite tank behind the pump
    addBox(P, 0.78, 0.85, 0.62, px, yD + 0.43, -1.88, C.frame); addBox(P, 0.82, 0.06, 0.66, px, yD + 0.88, -1.88, C.dark);
    for (const q of [-0.26, 0.26]) addBox(P, 0.04, 0.8, 0.64, px + q, yD + 0.43, -1.88, C.accent);
    addCylinder(P, 0.14, 0.14, 0.1, 10, px - 0.2, yD + 0.96, -1.88, 0, 0, 0, C.steel); addCylinder(P, 0.05, 0.05, 0.16, 8, px + 0.2, yD + 1.0, -1.88, 0, 0, 0, C.dark);
    addBox(P, 0.03, 0.4, 0.06, px - 0.4, yD + 0.45, -1.88, C.glass);                           // sight glass
    // hose from the dampener out to the frame rear bracket (frame-local rear stop at -5.75)
    const [yR, zR] = fw(0.15, -5.75);
    addHose(P, [[px, yD + 1.3, -1.28], [px - 0.1, yD + 1.7, -1.6], [-0.9, Math.max(yR - 0.4, 2.9), zR + 0.7], [-0.62, yR - 0.05, zR + 0.05]], 0.07, C.rubber, C.steel, C.brass, 0.9);
  }
  // thrust frame: twin rack rails, cross members, nose with break-out vise and guide collar, rear stop, pivot ears, tilt rams, festoon
  {
    const F = frame.solid, zR = zP - Lf;
    for (const sx of [-1, 1]) {
      addBox(F, 0.2, 0.36, Lf, sx * 0.4, yP - 0.02, zP - Lf / 2, C.frame);
      addBox(F, 0.28, 0.03, Lf, sx * 0.4, yP + 0.175, zP - Lf / 2, C.dark);
      for (let z = zR + 0.2; z < zP - 0.4; z += 0.16) addBox(F, 0.1, 0.05, 0.07, sx * 0.34, yP + 0.215, z, C.steel);       // rack teeth
    }
    for (let z = zP - 0.7; z > zR + 0.1; z -= 0.9) addBox(F, 0.8, 0.1, 0.14, 0, yP - 0.2, z, C.frame);                      // cross members
    addBox(F, 1.1, 0.66, 0.5, 0, yP, zP, C.body);                                                                            // nose block
    addHazard(F, 0.9, 0.4, xf(0, yP, zP + 0.255, 0), C.hazard, C.hazardDark, 0.16, 0.03);
    addCylinder(F, 0.13, 0.13, 0.3, 14, 0, yP, zP + 0.4, Math.PI / 2, 0, 0, C.steel);                                        // guide collar
    addCylinder(F, 0.17, 0.17, 0.05, 14, 0, yP, zP + 0.55, Math.PI / 2, 0, 0, C.dark);
    for (const sx of [-1, 1]) {                                                                                              // break-out vise
      addBox(F, 0.22, 0.3, 0.3, sx * 0.2, yP, zP - 0.45, C.wear);
      addRam(F, F, [sx * 0.62, yP, zP - 0.45], [sx * 0.3, yP, zP - 0.45], C.body, C.chrome, 0.07, 0.035);
    }
    addBox(F, 1.1, 0.6, 0.2, 0, yP, zR - 0.1, C.frame); addHazard(F, 0.9, 0.4, xf(0, yP, zR - 0.205, Math.PI), C.hazard, C.hazardDark, 0.16, 0.03);   // rear stop
    addText(F, p.unitNumber, 0.22, 0, 0, C.dark, 0.015, xf(0.505, yP - 0.02, zP - 1.7, Math.PI / 2), 0.03);
    for (const sx of [-1, 1]) {                                                                                              // ram rod-end brackets
      addBox(F, 0.12, 0.2, 0.3, sx * 0.5, yP - 0.3, zP - 3.9, C.frame);
      addHazard(F, 0.8, 0.28, xf(sx * 0.505, yP - 0.02, zP - 4.7, sx * Math.PI / 2), C.hazard, C.hazardDark, 0.14, 0.03);
    }
    // rear hose bracket + festoon junction box
    addBox(F, 0.2, 0.2, 0.2, -0.62, yP + 0.15, zR + 0.45, C.accent); addCylinder(F, 0.05, 0.05, 0.1, 8, -0.62, yP + 0.28, zR + 0.45, 0, 0, 0, C.brass);
    addBox(F, 0.24, 0.26, 0.3, 0.64, yP + 0.2, zR + 0.4, C.accent); addBox(F, 0.04, 0.2, 0.2, 0.78, yP + 0.2, zR + 0.4, C.hazard);
    // HP mud hose from the rear bracket, looping under the left... right rail and up to the carriage swivel (mid-stroke pose)
    addHose(F, [[-0.62, yP + 0.15, zR + 0.55], [-0.68, yP - 0.2, zR + 1.0], [-0.64, yP - 0.28, zR + 1.7], [-0.4, yP + 0.32, zc0 - 0.95], [0, yP + 0.34, zc0 - 0.94]], 0.065, C.rubber, C.steel, C.brass, 0.9);
    // electrical festoon: trolley track on the left side with looping power + control cables
    const tx = 0.64, ty = yP + 0.42, zt = [zR + 0.4, zR + 0.85, zR + 1.3, zR + 1.75, zc0 - 0.78];
    addBox(F, 0.05, 0.07, zt[4] - zR - 0.1, tx, ty, (zt[4] + zR + 0.1) / 2, C.steel);
    for (let z = zR + 0.5; z < zt[4]; z += 0.9) { addBox(F, 0.08, 0.26, 0.05, tx, ty - 0.13, z, C.frame); addBox(F, 0.1, 0.04, 0.06, tx - 0.01, ty - 0.27, z, C.frame); }
    for (let i = 0; i < zt.length; i++) {
      addBox(F, 0.1, 0.08, 0.1, tx, ty - 0.08, zt[i], C.accent); addAxleX(F, 0.035, 0.12, 6, tx, ty + 0.0, zt[i], C.steel);
      addBox(F, 0.02, 0.12, 0.05, tx + 0.05, ty - 0.16, zt[i], C.brass);                                                      // cable clamp
      if (i + 1 < zt.length) {
        const z0 = zt[i], z1 = zt[i + 1], zm = (z0 + z1) / 2, dp = i === zt.length - 2 ? 0.3 : 0.4;
        for (const [o, hex, r] of [[0.05, C.heat, 0.024], [0.1, C.rubber, 0.02]])
          addSweep(F, [[tx + o, ty - 0.16, z0], [tx + o + 0.01, ty - 0.16 - dp * 0.6, z0 + (zm - z0) * 0.35], [tx + o + 0.02, ty - 0.16 - dp, zm], [tx + o + 0.01, ty - 0.16 - dp * 0.6, z1 - (z1 - zm) * 0.35], [tx + o, ty - 0.16, z1]], r, 5, hex, false);
      }
    }
    const [yJ, zJ] = fw(0.2, -5.55);
    addSweep(MS, [[1.1, 2.58, -1.9], [0.9, Math.max(yJ, 2.7) + 0.2, zJ + 0.5], [0.8, yJ + 0.05, zJ + 0.1]], 0.03, 5, C.heat, false);   // supply cable from the diesel house to the junction box
    // pivot ears + pin, front support, twin tilt rams to the frame underside
    for (const sx of [-1, 1]) addBox(MS, 0.14, yP + 0.45 - yD, 0.5, sx * 0.62, yD + (yP + 0.45 - yD) / 2, zP - 0.05, C.frame);
    addAxleX(MS, 0.1, 1.5, 12, 0, yP, zP - 0.05, C.chrome);
    addBox(MS, 1.4, 0.25, 0.9, 0, 1.2, 2.55, C.frame);
    for (const sx of [-1, 1]) {
      const p1 = [sx * 0.5, yD + 0.2, 0.2], [y2, z2] = fw(-0.3, -3.9), p2 = [sx * 0.5, y2, z2];
      addBox(MS, 0.2, 0.3, 0.3, p1[0], p1[1] - 0.12, p1[2], C.frame);
      addRam(MS, MS, p1, p2, C.body, C.chrome, 0.1, 0.055);
      addBox(MS, 0.16, 0.14, 0.14, p2[0], p2[1], p2[2], C.dark);
      addHose(MS, [[sx * 0.62, yD + 0.35, 0.5], [sx * 0.58, yD + 0.5, 0.2], [sx * 0.52, p1[1] + 0.1, p1[2] + 0.1]], 0.03, C.rubber, C.steel, C.brass, 0.4);
    }
  }

  // drive carriage (slides along the rack) + chuck and the steerable drill string
  {
    const K = carr.solid, zc = zc0;
    for (const sx of [-1, 1]) {
      addBox(K, 0.3, 0.12, 1.4, sx * 0.4, yP + 0.26, zc, C.frame);                                                          // slide shoes on the rails
      addBox(K, 0.06, 0.42, 1.3, sx * 0.55, yP + 0.08, zc, C.frame);                                                        // side skirts
      addCylinder(K, 0.15, 0.15, 0.3, 12, sx * 0.64, yP + 0.46, zc - 0.1, 0, 0, Math.PI / 2, C.accent);                   // pinion drive motors
      addCylinder(K, 0.19, 0.19, 0.06, 12, sx * 0.8, yP + 0.46, zc - 0.1, 0, 0, Math.PI / 2, C.dark);
      addCylinder(K, 0.11, 0.11, 0.26, 10, sx * 0.4, yP + 0.2, zc - 0.1, 0, 0, Math.PI / 2, C.steel);                     // pinions
    }
    addBox(K, 1.0, 0.65, 1.35, 0, yP + 0.65, zc, C.body);                                                                   // gearbox casing
    addBox(K, 1.04, 0.1, 1.4, 0, yP + 1.0, zc, C.accent);
    addCylinder(K, 0.26, 0.26, 0.95, 16, 0, yP + 1.28, zc - 0.1, 0, 0, Math.PI / 2, C.body);                                 // main drive motor
    for (const sx of [-1, 1]) addCylinder(K, 0.28, 0.28, 0.06, 16, sx * 0.5, yP + 1.28, zc - 0.1, 0, 0, Math.PI / 2, C.dark);
    addBox(K, 0.3, 0.2, 0.3, 0, yP + 1.55, zc - 0.1, C.dark);                                                               // motor terminal box
    addCylinder(K, 0.32, 0.32, 0.7, 14, 0, yP, zc + 0.4, Math.PI / 2, 0, 0, C.frame);                                       // spindle housing between the rails
    addHazard(K, 0.9, 0.3, xf(0, yP + 0.6, zc + 0.68, 0), C.hazard, C.hazardDark, 0.16, 0.03);
    addCylinder(K, 0.17, 0.17, 0.3, 12, 0, yP, zc - 0.9, Math.PI / 2, 0, 0, C.steel);                                       // mud swivel
    addCylinder(K, 0.07, 0.07, 0.25, 8, 0, yP + 0.28, zc - 0.94, 0, 0, 0, C.brass);
    addBox(K, 0.26, 0.28, 0.18, 0.64, yP + 0.55, zc - 0.62, C.accent); addBox(K, 0.04, 0.2, 0.14, 0.78, yP + 0.55, zc - 0.62, C.hazard);   // festoon connection box
    addSweep(K, [[0.64, yP + 0.55, zc - 0.74], [0.67, yP + 0.2, zc - 0.62], [0.66, yP + 0.42, zc - 0.95]], 0.022, 5, C.heat, false);
    addLamp(K, carr.glass, 0, yP + 1.13, zc + 0.6, 0.24, 0.14, 0.14, 0, C.frame, C.light, 0.3);
    // chuck: spinning face with jaws and bolt ring, drill string with tool joints, slant-faced steerable bit
    const Ch = chuck.solid, zf = zCh + 0.27, Lstr = zP + yP / sa + 1.0 - zf;
    addCylinder(Ch, 0.27, 0.27, 0.5, 16, 0, yP, zCh, Math.PI / 2, 0, 0, C.steel);
    addCylinder(Ch, 0.29, 0.29, 0.07, 16, 0, yP, zCh - 0.2, Math.PI / 2, 0, 0, C.dark);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; addBox(Ch, 0.1, 0.1, 0.09, Math.cos(a) * 0.19, yP + Math.sin(a) * 0.19, zCh + 0.29, C.wear); addCylinder(Ch, 0.022, 0.022, 0.05, 6, Math.cos(a) * 0.26, yP + Math.sin(a) * 0.26, zCh + 0.0, Math.PI / 2, 0, 0, C.chrome); }
    addCylinder(Ch, 0.05, 0.05, Lstr, 8, 0, yP, zf + Lstr / 2, Math.PI / 2, 0, 0, rodHex);                                  // drill string
    for (let z = zf + 0.2; z < zf + Lstr - 0.5; z += pipeL) addCylinder(Ch, 0.075, 0.075, 0.28, 8, 0, yP, z, Math.PI / 2, 0, 0, C.dark);   // 10 ft rod joints
    const zb = zf + Lstr;
    addCylinder(Ch, 0.085, 0.085, 0.45, 10, 0, yP, zb - 0.1, Math.PI / 2, 0, 0, C.frame);                                  // sonde housing
    addCylinder(Ch, 0.02, 0.085, 0.22, 10, 0, yP, zb + 0.22, Math.PI / 2, 0, 0, C.wear);                                    // nose cone
    addBox(Ch, 0.16, 0.025, 0.28, 0, yP - 0.04, zb + 0.16, C.chrome);                                                       // steering blade (slant face)
  }
  // pipe-loading crane arm (swings over the frame or the side rack) holding a staged 10 ft rod pitched to the frame
  {
    const A = arm.solid, dY = -sa, dZ = ca;
    addBox(MS, 0.3, yArm - 0.3 - yD, 0.3, xArm, yD + (yArm - 0.3 - yD) / 2, zA, C.frame);                                  // post
    addBox(MS, 0.5, 0.1, 0.5, xArm, yD + 0.05, zA, C.dark); addHazard(MS, 0.24, 0.5, xf(xArm, yD + 0.45, zA - 0.155, Math.PI), C.hazard, C.hazardDark, 0.14, 0.03);
    addCylinder(MS, 0.24, 0.24, 0.1, 14, xArm, yArm - 0.3, zA, 0, 0, 0, C.dark);
    addBox(A, 0.4, 0.3, 0.4, xArm, yArm - 0.1, zA, C.body);                                                                // turret
    addBox(A, 1.3, 0.22, 0.26, xArm - 0.62, yArm, zA, C.body);                                                             // boom
    addBox(A, 0.4, 0.3, 0.34, xArm + 0.4, yArm, zA, C.dark);                                                               // counterweight
    addBeam(A, [xArm, yArm - 0.3, zA], [xArm - 0.95, yArm - 0.1, zA], 0.1, 0.12, C.frame, [0, 0, 1]);
    addHazard(A, 0.6, 0.18, xf(xArm - 0.62, yArm, zA - 0.135, Math.PI), C.hazard, C.hazardDark, 0.12, 0.02);
    addBox(A, 0.12, 0.2, 0.12, 0, yArm - 0.2, zA, C.steel); addBox(A, 0.3, 0.1, 0.3, 0, yG + 0.13, zA, C.accent);          // hanger and gripper head
    for (const sx of [-1, 1]) { addBox(A, 0.05, 0.14, 0.26, sx * 0.07, yG + 0.02, zA, C.wear); addBox(A, 0.04, 0.24, 0.04, sx * 0.07, yG + 0.12, zA + 0.14, C.steel); }
    addCylinder(A, 0.045, 0.045, pipeL, 8, 0, yG, zA, Math.PI / 2 + al, 0, 0, rodHex);
    for (const o of [-1, 1]) addCylinder(A, 0.075, 0.075, 0.28, 8, 0, yG + dY * o * (pipeL / 2 - 0.2), zA + dZ * o * (pipeL / 2 - 0.2), Math.PI / 2 + al, 0, 0, C.dark);
  }

  // side pipe magazine: hinged rack arm with dividers, holding up to twelve 10 ft rods (bottom tier fills first)
  {
    const M = mag.solid, xs = [1.85, 2.15, 2.45, 2.75], zb = [-1.25, 0.85], zc = -0.2;
    for (const z of zb) {
      addBox(M, 1.55, 0.18, 0.2, 2.22, yD + 0.1, z, C.frame);                                                              // cantilever beams
      addCylinder(M, 0.1, 0.1, 0.26, 10, 1.47, yD + 0.1, z, Math.PI / 2, 0, 0, C.steel);                                    // hinge knuckles
      addBox(M, 0.06, 1.0, 0.1, 1.68, yD + 0.65, z, C.frame); addBox(M, 0.06, 1.0, 0.1, 2.92, yD + 0.65, z, C.frame);        // end posts
      addBox(M, 1.28, 0.05, 0.12, 2.3, yD + 1.15, z, C.hazard);                                                              // top tie bar
      for (const x of [2.0, 2.3, 2.6]) addBox(M, 0.025, 0.9, 0.08, x, yD + 0.65, z, C.steel);                                // slot dividers
    }
    addBox(M, 0.08, 0.08, zb[1] - zb[0], 2.92, yD + 1.15, (zb[0] + zb[1]) / 2, C.hazard);
    addHazard(M, 0.6, 0.18, xf(2.3, yD + 0.12, zb[1] + 0.105, 0), C.hazard, C.hazardDark, 0.12, 0.02);
    for (let i = 0; i < nPipes; i++) {
      const x = xs[i % 4], y = yD + 0.3 + Math.floor(i / 4) * 0.3;
      addCylinder(M, 0.05, 0.05, pipeL, 8, x, y, zc, Math.PI / 2, 0, 0, rodHex);
      for (const o of [-1, 1]) addCylinder(M, 0.075, 0.075, 0.26, 8, x, y, zc + o * (pipeL / 2 - 0.18), Math.PI / 2, 0, 0, C.dark);
    }
  }

  // rear anchoring spades: hydraulic housings on the chassis, toothed blades driven into the soil, heaved earth
  for (const [N, sx] of [[ancL, 1], [ancR, -1]]) {
    const x = sx * 1.3, A = N.solid, zS = -2.92;
    addBox(MS, 0.4, 0.26, 0.55, x, 1.3, -2.5, C.frame);                                                                   // bracket from the chassis rear
    addBox(MS, 0.34, 1.4, 0.34, x, 1.7, -2.72, C.accent); addBox(MS, 0.4, 0.1, 0.4, x, 2.45, -2.72, C.dark);
    addHazard(MS, 0.24, 0.9, xf(x, 1.75, -2.895, Math.PI), C.hazard, C.hazardDark, 0.14, 0.03);
    addHose(MS, [[x + sx * 0.18, 2.2, -2.72], [x + sx * 0.5, 2.0, -2.5], [x + sx * 0.3, 1.6, -2.1], [x + sx * 0.1, 1.5, -1.8]], 0.03, C.rubber, C.steel, C.brass, 0.5);
    addBox(A, 0.8, 1.0, 0.07, x, ybS + 0.5, zS, C.wear);                                                                  // blade plate
    for (let k = 0; k < 4; k++) addBox(A, 0.14, 0.16, 0.09, x - 0.3 + k * 0.2, ybS - 0.04, zS, C.steel);                    // digging teeth
    for (const q of [-0.3, 0.3]) addBox(A, 0.06, 1.2, 0.06, x + q, ybS + 0.7, zS + 0.07, C.frame);                          // guides
    { const rb = ybS + 0.95, rt = Math.min(ybS + 1.95, 2.35); addCylinder(A, 0.055, 0.055, rt - rb, 10, x, (rb + rt) / 2, zS + 0.02, 0, 0, 0, C.chrome); }   // rod (stays inside the housing when stowed)
    addBox(A, 0.5, 0.1, 0.14, x, ybS + 1.02, zS, C.frame);
    if (spa > 0.4) for (const q of [-0.5, 0.5]) addBlob(rs, 0.3, 0, x + q, 0.1, -3.0, C.earth, 1.5, 0.5, 1.1);              // heaved earth
  }

  // ground set: bore entry pit with spoil ring and mud, oak crane mats, spare rod stack
  if (p.groundSet) {
    const G = ground.solid, mud = lerpHex(C.dark, C.earth, 0.45);
    addLathe(G, [[0.5, 0.0], [0.9, 0.12], [1.3, 0.2], [1.75, 0.07], [2.0, 0.0]], 16, 0, 0, zE, 0, 0, 0, C.earth);
    addLathe(G, [[0.0, 0.06], [0.7, 0.06]], 14, 0, 0, zE, 0, 0, 0, mud);
    addLathe(G, [[0.1, 0.0], [0.2, 0.02], [0.2, 0.1], [0.1, 0.12]], 12, 0, 0, zE, 0, 0, 0, C.rubber);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3; addBlob(G, 0.16, 0, Math.cos(a) * 1.5, 0.08, zE + Math.sin(a) * 1.5, C.sand, 1.3, 0.5, 1.1); }
    for (let k = 0; k < 3; k++) addBox(G, 1.2, 0.16, 4.3, -3.4, 0.08 + k * 0.16, -0.4 + (k % 2) * 0.12, lerpHex(C.timber, C.dark, 0.07 * k));   // crane mat stack
    addBox(G, 1.2, 0.16, 4.3, -4.7, 0.08, -0.5, lerpHex(C.timber, C.dark, 0.1));
    for (const z of [-1.9, 1.1]) addBox(G, 1.0, 0.1, 0.14, 4.1, 0.05, z, C.timber);                                         // rod dunnage
    for (const [x, y] of [[-0.2, 0.2], [0, 0.2], [0.2, 0.2], [-0.1, 0.37], [0.1, 0.37], [0, 0.54]]) {
      addCylinder(G, 0.05, 0.05, pipeL, 8, 4.1 + x, y, -0.4, Math.PI / 2, 0, 0, rodHex);
      for (const o of [-1, 1]) addCylinder(G, 0.075, 0.075, 0.26, 8, 4.1 + x, y, -0.4 + o * (pipeL / 2 - 0.18), Math.PI / 2, 0, 0, C.dark);
    }
  }
  frame.turn.x = al;
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Directional drill',
  settings: {
    unitNumber: unitNumber('HD-17', 'on its engine and its frame'),
    rampAngle: { type: 'range', default: 20, min: 10, max: 35, step: 1, label: 'Drills down at', affects: 'geometry', describe: 'How steeply it goes into the ground.', unit: '°' },
    pipeMagazine: { type: 'range', default: 1, min: 0, max: 1, step: 0.25, label: 'Spare pipes', affects: 'geometry', describe: 'How full its rack of pipes is.' },
    anchoringSpades: { type: 'range', default: 1, min: 0, max: 1, step: 0.05, label: 'Anchors in the ground', affects: 'geometry', describe: 'The spades that hold it as it pushes: up (0) or driven in (1).' },
    groundSet: { type: 'toggle', default: true, label: 'Pit and mats', affects: 'geometry', describe: 'The pit where the drill goes in, the timber mats and the spare pipes.' },
  },
  rig: {
    carriage: { axis: 'z', slide: true, range: [-1.7, 1.7], describe: 'The motor that turns the drill slides along its frame.' },
    drill: { axis: 'z', range: [0, 360], driver: 'spin', gain: 4.8, nodes: ['chuck'], describe: 'The drill turns.' },
    loaderArm: { axis: 'y', range: [0, 180], describe: 'The arm that brings the next pipe swings.' },
    anchors: { axis: 'y', slide: true, range: [0, 1.6], nodes: ['anchorL', 'anchorR'], describe: 'Its anchors come out of the ground.' },
  },
  build,
});
