/*
 * A drill on tracks that sinks rows of holes 18 m deep into a bench of rock, for the charges that break it. It stands on
 * four jacks as it drills, with spare pipes in a carousel on its mast.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCab, addCrawlerTrack, addCylinder, addExhaust, addHazard, addHose,
  addLamp, addLathe, addLouvers, addRail, addRam, addStair, addSweep, addText, addWire, box, clamp, lerp,
  lerpHex, makeNode, openDeck, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const transport = p.mastStance === 'Folded down';
  const nPipes = p.carouselLoad, jk = p.levelingJacks;
  const lift = 0.35 * jk;

  // main dimensions (metres)
  const R = 0.72, Lc = 4.2, TW = 0.95, TX = 1.62, TZ = -0.5;       // tracks: 1.44 m tall, 5.6 m long, 0.95 m shoes
  const yD = 2.0, zM = 3.6, zH = 2.1, yHinge = 5.3, yFoot = 2.2, Hm = 18.29, yTopM = yFoot + Hm;
  const MX = 0.75, MZ0 = 1.25, MZ1 = 3.0;                           // mast box: x +-MX, z MZ0..MZ1 (hole axis at zM, in front of the mast)
  const yHd = 15.0, pipeL = 9.144;                                  // rotary head centre at rest, 30 ft pipe
  const carX = -1.75, carZ = 2.1;
  const ang = transport ? -Math.PI / 2 : 0;
  const rotM = (pt) => { const dy = pt[1] - yHinge, dz = pt[2] - zH; return [pt[0], yHinge + dy * Math.cos(ang) - dz * Math.sin(ang), zH + dy * Math.sin(ang) + dz * Math.cos(ang)]; };

  const tmpPush = (arr, node, T) => { for (const q of arr) { if (T) q.g.applyMatrix4(T); node.solid.push(q); } };
  const deck = openDeck(C, 0.45);

  // articulation nodes
  const root = makeNode('root');
  const machine = makeNode('machine', [0, 0, 0], root);
  const trackL = makeNode('trackL', [TX, R, TZ], machine), trackR = makeNode('trackR', [-TX, R, TZ], machine);
  const cabN = makeNode('cab', [1.75, 4.6, 3.0], machine);
  const mastN = makeNode('mast', [0, yHinge, zH], machine);
  const head = makeNode('rotaryHead', [0, yHd, zM], mastN);
  const string = makeNode('drillString', [0, yHd, zM], head);
  const caro = makeNode('carousel', [carX, 8.0, carZ], mastN);
  const brk = makeNode('breakout', [0, 2.75, zM], mastN);
  const curtain = makeNode('dustCurtain', [0, 1.9, zM], machine);
  const jackPos = { FL: [2.5, 4.35], FR: [-2.5, 4.35], RL: [2.5, -3.6], RR: [-2.5, -3.6] };
  const padRel = lerp(0.6, -0.35, jk);                              // pad underside relative to the machine frame (world = rel + lift)
  const jack = {};
  for (const [k, [x, z]] of Object.entries(jackPos)) jack[k] = makeNode('jack' + k, [x, padRel + 0.08, z], machine);
  const pattern = makeNode('blastPattern', [0, 0, 0], root);
  const MS = machine.solid, MG = machine.glass, rs = root.solid;

  // tracks, chassis, decks, walkways
  for (const [node, sx] of [[trackL, 1], [trackR, -1]]) {
    const tmp = [];
    addCrawlerTrack(tmp, { x: sx * TX, w: TW, Lc, R, side: sx, thick: 0.17, pitch: 0.46, shoe: C.dark, cleat: C.frame, frame: C.frame, roller: C.frame, hub: C.steel, dark: C.dark, mud: 0.35, mudHex: C.earth, seed: sx > 0 ? 5 : 31 });
    for (const q of tmp) { q.g.translate(0, 0, TZ); node.solid.push(q); }
  }
  for (const sx of [-1, 1]) {
    addBox(MS, 0.6, 0.5, 9.2, sx * 1.1, 1.75, 0.3, C.frame);                          // main chassis rails z -4.3 .. 4.9
    addBox(MS, 0.7, 0.5, 1.8, sx * 1.4, 1.62, TZ, C.frame);                           // pedestals onto the track frames
    addBox(MS, 1.25, 0.34, 0.5, sx * 1.8, 1.72, 4.35, C.frame);                       // jack outrigger beams
    addBox(MS, 1.25, 0.34, 0.5, sx * 1.8, 1.72, -3.6, C.frame);
    for (const z of [4.35, -3.6]) addHazard(MS, 0.46, 0.3, xf(sx * 2.44, 1.72, z + (z > 0 ? 0 : 0), sx > 0 ? Math.PI / 2 : -Math.PI / 2), C.hazard, C.hazardDark, 0.14, 0.03);
  }
  for (const z of [-4.2, -2.4, -0.6, 1.2, 2.6, 4.8]) addBox(MS, 2.4, 0.36, 0.4, 0, 1.75, z, C.frame);   // cross members
  // main deck: house floor + hole slot (1.2 m x 1.2 m about the collar) + side walkways
  deck(MS, 3.1, 4.8, 0, yD, -1.7);                                                      // under the house
  for (const sx of [-1, 1]) { deck(MS, 0.75, 4.8, sx * 1.925, yD, -1.7, 0.1); deck(MS, 1.4, 2.2, sx * 1.6, yD, 3.6); }
  deck(MS, 4.0, 1.0, 0, yD, 2.0); deck(MS, 4.0, 0.7, 0, yD, 4.55); deck(MS, 2.0, 0.3, 0, yD, 4.95);
  addRail(MS, [[2.3, yD, -4.1], [2.3, yD, 0.65]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.4 });
  addRail(MS, [[-2.3, yD, -4.1], [-2.3, yD, 0.65]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.4 });
  addRail(MS, [[-2.0, yD, 5.0], [2.0, yD, 5.0]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
  addRail(MS, [[2.0, yD, 5.0], [2.0, yD, 4.3]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
  addRail(MS, [[-2.0, yD, 5.0], [-2.0, yD, 4.3]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
  addBox(MS, 3.7, 0.12, 0.28, 0, 2.3, -4.35, C.hazard);                                // rear bumper bar
  addHazard(MS, 3.0, 0.5, xf(0, 1.85, -4.45, Math.PI), C.hazard, C.hazardDark, 0.26, 0.03);
  for (const sx of [-1, 1]) addAxleX(MS, 0.1, 0.4, 8, sx * 1.1, 1.75, -4.45, C.steel);   // tow / lashing eyes

  // engine / compressor house: louvers, doors, radiator, roof gear, exhaust with rain flapper, dust collector
  {
    const hx = 1.55, y0 = yD, y1 = 4.1, z0 = -4.1, z1 = 0.7, hc = (y0 + y1) / 2, zc = (z0 + z1) / 2;
    addBox(MS, 2 * hx, y1 - y0, z1 - z0, 0, hc, zc, C.body);
    addBox(MS, 2 * hx + 0.02, 0.28, z1 - z0 + 0.02, 0, y0 + 0.14, zc, C.accent);       // dark skirt
    addBox(MS, 2 * hx + 0.3, 0.12, z1 - z0 + 0.3, 0, y1 + 0.06, zc, C.dark);           // roof plate with overhang
    addBox(MS, 2 * hx - 0.2, 0.06, z1 - z0 - 0.2, 0, y1 + 0.15, zc, lerpHex(C.body, C.dark, 0.2));
    for (const sx of [-1, 1]) {
      for (const z of [-3.3, -1.7, -0.1]) addBox(MS, 0.03, y1 - y0 - 0.5, 0.04, sx * (hx + 0.012), hc + 0.1, z, C.dark);          // door seams
      for (const z of [-3.0, -1.4, 0.2]) addBox(MS, 0.05, 0.14, 0.04, sx * (hx + 0.03), hc, z - 0.1, C.chrome);                  // door handles
      addLouvers(MS, 1.35, 1.0, xf(sx * (hx + 0.012), 3.3, -2.5, sx * Math.PI / 2), C.dark, 0.2, 0.09, C.frame);
      addHazard(MS, 1.2, 0.3, xf(sx * (hx + 0.012), 2.3, -2.5, sx * Math.PI / 2), C.hazard, C.hazardDark, 0.15, 0.03);
    }
    addLouvers(MS, 2.7, 1.5, xf(0, 3.05, z0 - 0.012, Math.PI), C.dark, 0.2, 0.1, C.frame);                                      // radiator
    for (const sx of [-1, 1]) addCylinder(MS, 0.55, 0.55, 0.06, 16, sx * 0.7, 3.05, z0 - 0.08, Math.PI / 2, 0, 0, C.dark);     // fan guards
    addHazard(MS, 2.6, 0.35, xf(0, 2.3, z0 - 0.012, Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);
    addLamp(MS, MG, -1.3, 3.9, z0 - 0.07, 0.3, 0.2, 0.2, Math.PI, C.frame, C.light, 0.3); addLamp(MS, MG, 1.3, 3.9, z0 - 0.07, 0.3, 0.2, 0.2, Math.PI, C.frame, C.light, 0.3);
    // flank stencils
    for (const sx of [-1, 1]) addText(MS, p.unitNumber, 0.55, 0, 0, C.dark, 0.02, xf(sx * (hx + 0.03), 3.15, 0.0, sx * Math.PI / 2), 0.07);
    // roof gear kept to the left side so the lowered mast and carousel clear it
    addExhaust(MS, 1.2, y1 + 0.12, -3.9, 2.1, 0.14, C.dark, C.rust, C.heat);
    for (const z of [-3.1, -2.4]) { addCylinder(MS, 0.24, 0.24, 0.8, 12, 1.25, y1 + 0.55, z, 0, 0, 0, C.accent); addCylinder(MS, 0.3, 0.3, 0.1, 12, 1.25, y1 + 1.0, z, 0, 0, 0, C.dark); }   // air cleaners
    addSweep(MS, [[1.25, y1 + 1.05, -2.4], [1.25, y1 + 1.3, -2.4], [1.25, y1 + 1.3, -1.4], [1.25, y1 + 0.2, -1.2]], 0.07, 8, C.steel, true);
    // dust collector: filter drum, pulse manifold, cone hopper, legs
    const dcx = 1.3, dcz = -0.45;
    addCylinder(MS, 0.42, 0.42, 1.5, 16, dcx, y1 + 1.15, dcz, 0, 0, 0, C.accent);
    addLathe(MS, [[0.42, 0], [0.38, 0.12], [0.0, 0.2]], 16, dcx, y1 + 1.9, dcz, 0, 0, 0, C.accent);
    addLathe(MS, [[0.2, 0], [0.42, -0.5]], 16, dcx, y1 + 0.4, dcz, 0, 0, 0, C.frame);
    for (let k = 0; k < 3; k++) addCylinder(MS, 0.05, 0.05, 0.4, 6, dcx + 0.2 * (k - 1), y1 + 2.1, dcz, 0, 0, Math.PI / 2, C.steel);
    addBox(MS, 0.4, 0.3, 0.3, dcx, y1 + 2.2, dcz, C.dark);
    addHose(MS, [[dcx + 0.1, y1 + 0.55, dcz + 0.3], [1.4, 3.6, 0.95], [1.4, 2.45, 2.5], [0.95, 2.3, 3.4], [0.55, 2.15, 3.55]], 0.11, C.rubber, C.steel, C.steel, 1.2);
    // hydraulic valve block on the front face, hoses up to the tilt rams
    addBox(MS, 0.7, 0.5, 0.25, -0.2, 3.4, z1 + 0.12, C.accent); for (let k = 0; k < 4; k++) addCylinder(MS, 0.035, 0.035, 0.14, 6, -0.45 + k * 0.17, 3.4, z1 + 0.3, Math.PI / 2, 0, 0, C.brass);
  }

  // cab: raised operator station with fops grilles and thick glazing, boarding stair and landing
  {
    const cx = 1.75, cz = 3.0, fy = 3.45, tmp = [], tg = [];
    addCab(tmp, tg, { cx, cz, fy, w: 1.8, d: 2.2, h: 2.3, grille: true, doorX: cx, hex: C });
    for (const q of tmp) cabN.solid.push(q); for (const q of tg) cabN.glass.push(q);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(cabN.solid, 0.2, fy - yD, 0.2, cx + sx * 1.05, yD + (fy - yD) / 2, cz + sz * 1.0, C.frame);
    addBox(cabN.solid, 2.5, 0.14, 2.5, cx + 0.05, fy - 0.05, cz, C.frame);
    addBox(cabN.solid, 0.12, 0.4, 2.2, cx + 1.15, fy - 0.2, cz, C.frame);
    // landing behind the cab door + stair down to the ground on the left flank
    deck(cabN.solid, 2.9, 1.1, 2.35, fy + 0.02, 1.3, 0.1);
    addBox(cabN.solid, 0.2, fy - yD, 0.2, 0.95, yD + (fy - yD) / 2, 0.85, C.frame); addBox(cabN.solid, 0.2, fy - yD, 0.2, 3.7, yD + (fy - yD) / 2, 0.85, C.frame);
    addRail(cabN.solid, [[0.9, fy + 0.02, 0.85], [3.8, fy + 0.02, 0.85]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.4 });
    addRail(cabN.solid, [[3.8, fy + 0.02, 0.85], [3.8, fy + 0.02, 1.8]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.4 });
    addStair(cabN.solid, [3.3, 0.14, -3.6], [3.3, fy + 0.02, 1.3], 0.9, C.frame, C.dark, C.hazard);
    // roof lamps + amber beacon + wiper hint
    addLamp(cabN.solid, cabN.glass, cx - 0.55, fy + 2.5, cz + 1.2, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.4); addLamp(cabN.solid, cabN.glass, cx + 0.55, fy + 2.5, cz + 1.2, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.4);
    cabN.glass.push({ g: new THREE.CylinderGeometry(0.12, 0.12, 0.22, 8).translate(cx + 0.7, fy + 2.62, cz - 0.7), c: C.beacon });
    addBox(cabN.solid, 0.22, 0.14, 0.14, cx, fy + 2.55, cz - 1.2, C.frame);
  }

  // mast: 60 ft lattice mast on twin hinge ears with tilt rams; crown sheaves; hole bushing, break-out wrench, dust curtain
  {
    const S = mastN.solid, panels = 12, ph = Hm / panels;
    for (const sx of [-1, 1]) for (const z of [MZ0, MZ1]) addBox(S, 0.16, Hm, 0.16, sx * MX, yFoot + Hm / 2, z, C.frame);
    for (let i = 0; i <= panels; i++) {
      const y = yFoot + i * ph;
      addBox(S, 2 * MX, 0.08, 0.08, 0, y, MZ0, C.frame); addBox(S, 2 * MX, 0.08, 0.08, 0, y, MZ1, C.frame);
      addBox(S, 0.08, 0.08, MZ1 - MZ0, -MX, y, (MZ0 + MZ1) / 2, C.frame); addBox(S, 0.08, 0.08, MZ1 - MZ0, MX, y, (MZ0 + MZ1) / 2, C.frame);
      if (i < panels) {
        const y2 = y + ph, f = i % 2 ? 1 : -1;
        addBeam(S, [-MX * f, y, MZ0], [MX * f, y2, MZ0], 0.07, 0.07, C.frame, [0, 0, 1]); addBeam(S, [MX * f, y, MZ1], [-MX * f, y2, MZ1], 0.07, 0.07, C.frame, [0, 0, 1]);
        addBeam(S, [-MX, y, f > 0 ? MZ0 : MZ1], [-MX, y2, f > 0 ? MZ1 : MZ0], 0.07, 0.07, C.frame, [1, 0, 0]); addBeam(S, [MX, y, f > 0 ? MZ1 : MZ0], [MX, y2, f > 0 ? MZ0 : MZ1], 0.07, 0.07, C.frame, [1, 0, 0]);
      }
    }
    // head guide rails on the front face + pulldown chain lines
    for (const sx of [-1, 1]) { addBox(S, 0.1, Hm - 0.4, 0.1, sx * 0.62, yFoot + Hm / 2, MZ1 + 0.1, C.steel); addWire(S, [sx * 0.3, yFoot + 0.6, MZ1 + 0.18], [sx * 0.3, yTopM - 0.5, MZ1 + 0.18], C.dark, 0.025, 4); }
    // foot plate, crown block with sheaves and lamps, wear plate band
    addBox(S, 2.0, 0.22, 2.3, 0, yFoot + 0.11, (MZ0 + MZ1) / 2, C.frame);
    addBox(S, 2.1, 0.55, 2.2, 0, yTopM + 0.28, (MZ0 + MZ1) / 2, C.body); addBox(S, 2.2, 0.1, 2.3, 0, yTopM + 0.58, (MZ0 + MZ1) / 2, C.dark);
    for (const sx of [-1, 1]) { addAxleX(S, 0.34, 0.1, 14, sx * 0.3, yTopM + 0.2, MZ1 + 0.28, C.steel); addBox(S, 0.08, 0.5, 0.5, sx * 0.55, yTopM + 0.1, MZ1 + 0.2, C.frame); }
    addLamp(S, mastN.glass, -0.7, yTopM + 0.15, MZ1 + 0.3, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.5); addLamp(S, mastN.glass, 0.7, yTopM + 0.15, MZ1 + 0.3, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.5);
    addBox(S, 2 * MX + 0.3, 1.0, 0.04, 0, 6.1, MZ0 - 0.1, C.hazard);
    addText(S, p.unitNumber, 0.5, 0, 0, C.dark, 0.02, xf(0, 8.0, MZ0 - 0.14, Math.PI), 0.06);
    for (let k = 0; k < 3; k++) addHazard(S, 0.7, 0.9, xf(0, yTopM - 2.6 - k * 0.0, MZ1 + 0.3 - 0.0), C.hazard, C.hazardDark, 0.22, 0.03), k = 3;
    // carousel mounting arms (rotate with the mast)
    for (const y of [4.1, 12.0]) { addBeam(S, [-MX - 0.05, y, carZ], [carX + 0.12, y, carZ], 0.2, 0.22, C.frame, [0, 1, 0]); }
    // hinge bracket ears + pin (static on the machine)
    for (const sx of [-1, 1]) { addBox(MS, 0.2, yHinge + 0.55 - yD, 0.9, sx * 0.98, yD + (yHinge + 0.55 - yD) / 2, zH, C.frame); addCylinder(MS, 0.2, 0.2, 0.1, 12, sx * 1.1, yHinge, zH, 0, 0, Math.PI / 2, C.steel); }
    addAxleX(MS, 0.12, 2.3, 12, 0, yHinge, zH, C.chrome);
    addBox(MS, 2.3, 0.2, 1.4, 0, yD + 0.1, zH, C.frame);
    // twin tilt rams: base on the house front, rod end tracks the mast rear face (rotated for the transport stance)
    for (const sx of [-1, 1]) {
      const p1 = [sx * 1.2, 2.6, 0.45], p2 = rotM([sx * 0.9, 6.5, MZ0]);
      addBox(MS, 0.3, 0.5, 0.4, p1[0], p1[1] - 0.1, p1[2] - 0.05, C.frame);
      addRam(MS, MS, p1, p2, C.body, C.chrome, 0.17, 0.09);
      addBox(MS, 0.3, 0.26, 0.26, p2[0], p2[1], p2[2], C.frame);
      addBox(MS, 0.3, 0.26, 0.3, sx * 0.9 + 0, 6.5 + 0, MZ0 - 0.08, C.dark);
      addHose(MS, [[p1[0] + sx * 0.2, p1[1] + 0.1, p1[2] + 0.2], [sx * 1.4, 3.0, 0.9], [sx * 1.1, 3.4, 0.75], [sx * 0.8, 3.4, 0.75]], 0.04, C.rubber, C.steel, C.brass, 0.5);
    }
    // hole bushing + steady rest, dust-hood ring on the deck
    addLathe(MS, [[0.3, yD], [0.55, yD + 0.0], [0.55, yD + 0.35], [0.3, yD + 0.35]], 20, 0, 0, zM, 0, 0, 0, C.frame);
    addLathe(MS, [[0.62, yD - 0.25], [0.95, yD - 0.25], [0.95, yD - 0.02], [0.62, yD - 0.02]], 22, 0, 0, zM, 0, 0, 0, C.steel);
    for (const sx of [-1, 1]) addCylinder(MS, 0.12, 0.12, 0.32, 10, sx * 0.4, yD + 0.18, zM, 0, 0, 0, C.dark);
    // break-out wrench: base plate, swinging jaws, clamp rams (child node of the mast)
    const B = brk.solid;
    addBox(S, 1.6, 0.18, 1.3, 0, 2.55, zM + 0.1, C.frame); addBox(S, 0.3, 0.7, 0.3, -0.7, 2.25, zM + 0.8, C.frame); addBox(S, 0.3, 0.7, 0.3, 0.7, 2.25, zM + 0.8, C.frame);
    for (const sx of [-1, 1]) {
      addBeam(B, [sx * 0.2, 2.8, zM + 0.05], [sx * 0.95, 2.8, zM + 0.7], 0.22, 0.34, C.accent, [0, 1, 0]);
      addBox(B, 0.26, 0.38, 0.3, sx * 0.2, 2.8, zM, C.wear);
      addRam(B, B, [sx * 1.15, 2.8, zM + 0.1], [sx * 0.95, 2.8, zM + 0.7], C.body, C.chrome, 0.1, 0.05);
      addHose(S, [[sx * 1.2, 2.9, zM + 0.08], [sx * 1.3, 3.6, zM - 0.3], [sx * 0.85, 3.9, MZ1 + 0.1]], 0.03, C.rubber, C.steel, C.brass, 0.5);
    }
    // dust curtain: steel collar + flexible skirt flaring to the ground with chain weights (bottom stays on the ground while lifted)
    const C0 = curtain.solid, top = 1.9, bot = 0.1 - lift;
    addLathe(C0, [[0.98, top + 0.1], [1.04, top + 0.1], [1.04, top - 0.12], [0.98, top - 0.12]], 22, 0, 0, zM, 0, 0, 0, C.steel);
    addLathe(C0, [[1.0, top - 0.1], [1.4, bot + 0.18]], 22, 0, 0, zM, 0, 0, 0, C.rubber);
    addLathe(C0, [[1.4, bot + 0.18], [1.42, bot]], 22, 0, 0, zM, 0, 0, 0, C.dark);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.2; addWire(C0, [Math.cos(a) * 1.01, top - 0.15, zM + Math.sin(a) * 1.01], [Math.cos(a) * 1.4, bot + 0.2, zM + Math.sin(a) * 1.4], C.steel, 0.025, 4); }
  }

  // rotary head + drill string (30 ft pipe, tool joints, tricone bit)
  {
    const H = head.solid;
    addBox(H, 1.0, 1.5, 0.95, 0, yHd, zM + 0.02, C.body);
    addBox(H, 1.1, 0.35, 1.05, 0, yHd + 0.85, zM + 0.02, C.accent);
    addBox(H, 1.7, 1.1, 0.24, 0, yHd, MZ1 + 0.05, C.frame);                                   // guide carriage plate
    for (const sx of [-1, 1]) { addBox(H, 0.3, 0.9, 0.3, sx * 0.62, yHd, MZ1 + 0.06, C.dark); addBox(H, 0.16, 1.2, 0.16, sx * 0.62, yHd, MZ1 + 0.2, C.steel); }
    for (const sx of [-1, 1]) { addCylinder(H, 0.23, 0.23, 0.8, 14, sx * 0.3, yHd + 1.2, zM + 0.02, 0, 0, 0, C.body); addCylinder(H, 0.26, 0.26, 0.1, 14, sx * 0.3, yHd + 1.62, zM + 0.02, 0, 0, 0, C.dark); }   // hydraulic motors
    addCylinder(H, 0.2, 0.2, 0.6, 12, 0, yHd + 1.35, zM + 0.02, 0, 0, 0, C.steel);               // swivel
    addSweep(H, [[0, yHd + 1.65, zM + 0.02], [0, yHd + 1.95, zM - 0.15], [0, yHd + 1.9, MZ1 - 0.2]], 0.08, 8, C.rubber, true);
    for (const sx of [-1, 1]) addHose(H, [[sx * 0.3, yHd + 1.55, zM + 0.25], [sx * 0.55, yHd + 1.1, MZ1 - 0.15], [sx * 0.62, yHd + 0.6, MZ1 + 0.05]], 0.035, C.rubber, C.steel, C.brass, 0.4);
    addBox(H, 0.34, 0.3, 0.3, 0.52, yHd + 0.2, zM + 0.5, C.dark);
    addCylinder(H, 0.32, 0.32, 0.12, 14, 0, yHd - 0.82, zM, 0, 0, 0, C.dark);                     // lower seal collar
    const D = string.solid, yTopPipe = yHd - 0.75, yBotPipe = yTopPipe - pipeL;
    addCylinder(D, 0.19, 0.19, 0.75, 12, 0, yHd - 0.45, zM, 0, 0, 0, C.steel);                    // drive sub
    addCylinder(D, 0.13, 0.13, pipeL, 12, 0, yTopPipe - pipeL / 2, zM, 0, 0, 0, lerpHex(C.steel, C.white, 0.2));
    for (const [y, h] of [[yTopPipe - 0.2, 0.42], [yBotPipe + 0.2, 0.42]]) addCylinder(D, 0.18, 0.18, h, 12, 0, y, zM, 0, 0, 0, C.dark);   // tool joints
    for (const f of [0.25, 0.5, 0.75]) addCylinder(D, 0.17, 0.17, 0.14, 12, 0, yTopPipe - pipeL * f, zM, 0, 0, 0, C.frame);                  // wear bands
    addCylinder(D, 0.22, 0.22, 0.3, 12, 0, yBotPipe - 0.1, zM, 0, 0, 0, C.dark);                  // bit sub
    addCylinder(D, 0.19, 0.28, 0.32, 12, 0, yBotPipe - 0.4, zM, 0, 0, 0, C.frame);                // bit body
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; addCylinder(D, 0.04, 0.2, 0.38, 8, Math.cos(a) * 0.2, yBotPipe - 0.62, zM + Math.sin(a) * 0.2, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35, C.chrome); }
  }

  // carousel: vertical rack of up to five 30 ft pipes
  {
    const K = caro.solid, yT = 12.7, yB = 3.3;
    addCylinder(K, 0.12, 0.12, yT - yB, 10, carX, (yT + yB) / 2, carZ, 0, 0, 0, C.frame);
    for (const y of [yT, yB]) {
      addLathe(K, [[0.0, y], [0.9, y], [0.9, y + 0.1], [0.0, y + 0.1]], 20, carX, 0, carZ, 0, 0, 0, C.frame);
      addLathe(K, [[0.88, y - 0.02], [0.96, y - 0.02], [0.96, y + 0.12], [0.88, y + 0.12]], 20, carX, 0, carZ, 0, 0, 0, C.hazard);
    }
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2, x = carX + Math.cos(a) * 0.62, z = carZ + Math.sin(a) * 0.62;
      for (const y of [4.0, 8.0, 11.9]) addCylinder(K, 0.2, 0.2, 0.18, 8, x, y, z, 0, 0, 0, C.steel);                     // pipe cradles
      if (k < nPipes) {
        addCylinder(K, 0.13, 0.13, pipeL, 10, x, (yB + 0.2 + yB + 0.2 + pipeL) / 2, z, 0, 0, 0, lerpHex(C.steel, C.white, 0.2));
        for (const y of [yB + 0.4, yB + 0.2 + pipeL - 0.2]) addCylinder(K, 0.18, 0.18, 0.4, 10, x, y, z, 0, 0, 0, C.dark);
      }
    }
  }

  // leveling jacks (pad plus rod are the moving node; housings stay on the frame) + crane mats
  for (const [k, [x, z]] of Object.entries(jackPos)) {
    const N = jack[k].solid, yPadB = padRel;
    addBox(MS, 0.46, 1.25, 0.46, x, 1.45, z, C.accent);                                   // housing
    addBox(MS, 0.6, 0.12, 0.6, x, 2.07, z, C.frame);
    addHazard(MS, 0.34, 0.8, xf(x, 1.45, z + 0.235, 0), C.hazard, C.hazardDark, 0.16, 0.03);
    addHose(MS, [[x + (x > 0 ? 0.2 : -0.2), 1.9, z - 0.2], [x * 0.7, 2.25, z * 0.9 - 0.1], [x * 0.5, 2.1, z * 0.82]], 0.03, C.rubber, C.steel, C.brass, 0.5);
    addCylinder(N, 0.12, 0.12, 1.7, 12, x, yPadB + 0.16 + 0.85, z, 0, 0, 0, C.chrome);      // rod (long enough to stay inside the housing)
    addBlob(N, 0.17, 0, x, yPadB + 0.2, z, C.steel, 1, 0.8, 1);                               // ball joint
    addCylinder(N, 0.46, 0.5, 0.16, 16, x, yPadB + 0.08, z, 0, 0, 0, C.frame);                 // pad
    addLathe(N, [[0.46, yPadB + 0.01], [0.5, yPadB + 0.01], [0.5, yPadB + 0.05], [0.46, yPadB + 0.05]], 16, x, 0, z, 0, 0, 0, C.hazard);
    if (jk >= 0.5) for (let q = 0; q < 3; q++) { const T = xf(x, 0.1 + 0.05, z, 0), tmp = []; addBox(tmp, 1.5, 0.1, 0.46, 0, 0, (q - 1) * 0.5, lerpHex(C.timber, C.dark, 0.08 * q)); for (const t of tmp) { t.g.applyMatrix4(T); rs.push(t); } }
  }

  // blast bench: active collar rings plus the 12-hole grid (11 plus the active collar), cuttings mounds, shock tube and stakes
  if (p.boreholePattern) {
    const P = pattern.solid, shock = lerpHex(C.heat, C.hazard, 0.45), holes = [];
    const cols = [-9, -4.5, 0, 4.5, 9];
    for (const x of cols) if (x !== 0) holes.push([x, zM]);
    for (const x of cols) holes.push([x, zM + 4.5]);
    for (const x of [-4.5, 4.5]) holes.push([x, zM + 9]);
    const hole = (x, z, active) => {
      addLathe(P, [[0.0, 0.03], [0.2, 0.03]], 12, x, 0, z, 0, 0, 0, C.dark);
      addLathe(P, [[0.2, 0.03], [0.3, 0.05], [0.3, 0.1], [0.2, 0.1]], 12, x, 0, z, 0, 0, 0, C.steel);
      if (!active) addLathe(P, [[0.28, 0.04], [0.9, 0.02]], 12, x, 0, z, 0, 0, 0, lerpHex(C.sand, C.white, 0.35));
      if (!active) addLathe(P, [[0.28, 0.12], [0.65, 0.04]], 12, x, 0, z, 0, 0, 0, C.sand);
    };
    hole(0, zM, true);
    holes.forEach(([x, z]) => hole(x, z, false));
    // staked orange shock-tube rows with surface connectors
    const stake = (x, z) => { addWire(P, [x, 0, z], [x, 0.7, z], C.timber, 0.035, 4); addBox(P, 0.12, 0.08, 0.02, x, 0.7, z + 0.04, shock); };
    const row = (z, xs) => { for (let i = 0; i < xs.length - 1; i++) addWire(P, [xs[i], 0.05, z + 0.55], [xs[i + 1], 0.05, z + 0.55], shock, 0.014, 3); xs.forEach((x) => stake(x + 0.35, z + 0.55)); };
    row(zM, [-9, -4.5]); row(zM, [4.5, 9]); row(zM + 4.5, cols); row(zM + 9, [-4.5, 4.5]);
    for (const x of [-4.5, 4.5]) addWire(P, [x - 0.1, 0.05, zM + 4.5 + 0.55], [x - 0.1, 0.05, zM + 9 + 0.55], shock, 0.014, 3);
  }
  machine.shift.y = lift;
  mastN.turn.x = ang;
  if (transport) curtain.shift.y = 1.6;
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Blast-hole drill',
  settings: {
    unitNumber: unitNumber('DR-23', 'on its engine house and its mast'),
    mastStance: { type: 'choice', default: 'Upright, drilling', label: 'Mast', affects: 'geometry', options: ['Upright, drilling', 'Folded down'], describe: 'Upright over the hole, or lying along its back for a drive.' },
    carouselLoad: { type: 'range', default: 5, min: 0, max: 5, step: 1, label: 'Spare pipes', affects: 'geometry', describe: 'How many drill pipes are left in its carousel.' },
    levelingJacks: { type: 'range', default: 1, min: 0, max: 1, step: 0.05, label: 'Raised on its jacks', affects: 'geometry', describe: 'From standing on its tracks (0) to standing on its four jacks (1).' },
    boreholePattern: { type: 'toggle', default: true, label: 'Rows of drilled holes', affects: 'geometry', describe: 'The holes it has drilled, each with its heap of dust, and the cords that will fire them.' },
  },
  rig: {
    mast: { axis: 'x', range: [-90, 0], describe: 'Its mast folds down along its back.' },
    rotaryHead: { axis: 'y', slide: true, range: [-9, 0], describe: 'The motor that turns the drill rides down the mast.' },
    drillString: { axis: 'y', range: [0, 360], driver: 'spin', gain: 6.6, describe: 'The drill turns.' },
    carousel: { axis: 'y', range: [0, 360], driver: 'spin', gain: 0.24, describe: 'The rack of spare pipes comes round.' },
    breakout: { axis: 'y', range: [0, 40], describe: 'The wrench that unscrews the pipes swings in.' },
    dustCurtain: { axis: 'y', slide: true, range: [0, 1.6], describe: 'The curtain round the hole lifts.' },
    jacks: { axis: 'y', slide: true, range: [-0.6, 0], nodes: ['jackFL', 'jackFR', 'jackRL', 'jackRR'], describe: 'Its four jacks go down.' },
  },
  lacks: (p) => (p.mastStance === 'Folded down' ? ['drillString', 'carousel'] : []),
  build,
});
