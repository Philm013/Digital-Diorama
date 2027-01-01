/*
 * A digger that never stops to swing: a wheel with buckets at the end of its boom cuts the bank away, a belt along the
 * boom carries it back, and a second boom throws it onto a conveyor or a heap.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBox, addCab, addCone, addCrawlerTrack, addCylinder, addExhaust, addGrating, addHazard,
  addHose, addLamp, addPrism, addProfileX, addProfileY, addRail, addRingPrism, addText, addWire, arcPts, box,
  flush, flushG, lerp, lerpHex, makeNode, rad, rrect, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  // main dimensions (metres)
  const R = 1.1, Lc = 6.0, TW = 1.8, TX = 2.9;      // tracks: 2.2 m tall, 8.2 m long, 1.8 m wide
  const SLEW = 2.9, DECK = 3.15;
  const nB = Math.round(p.bucketCount);
  const th = rad(p.armIncline);
  const cwm = p.counterweightMass;
  const H = [0, 5.4, 1.8], Lb = 11.4, Rw = 2.8, Uw = Lb + 0.9;                // boom heel pin, truss length, wheel radius, wheel axle station
  const Tboom = xf(H[0], H[1], H[2], 0, -th);                                // boom-local (x, v up, u along) -> asset
  const bw = (x, v, u) => { const q = new THREE.Vector3(x, v, u).applyMatrix4(Tboom); return [q.x, q.y, q.z]; };
  const Wc = bw(0, 0, Uw);
  const Pd = [0, 5.0, -6.4];

  // counterweight dimensions
  const cwW = lerp(2.4, 4.0, cwm), cwH = lerp(1.8, 3.6, cwm), cwL = lerp(2.4, 4.6, cwm);
  const cbz0 = -4.6, cbz1 = -12.6, cwZ = cbz1 - 0.3, cwY0 = 3.1;
  const cbLow = (z) => lerp(5.7, 6.5, (cbz0 - z) / (cbz0 - cbz1));
  const cwHex = lerpHex(C.steel, C.concrete, cwm);

  const root = makeNode('root');
  const trackL = makeNode('trackL', [TX, R, 0], root);
  const trackR = makeNode('trackR', [-TX, R, 0], root);
  const turret = makeNode('turret', [0, SLEW, 0], root);
  const cab = makeNode('cab', [3.2, 4.9, 2.6], turret);
  const boom = makeNode('boom', H, turret);
  const wheel = makeNode('wheel', Wc, boom);
  const discharge = makeNode('discharge', Pd, turret);
  const cwNode = makeNode('counterweight', [0, cwY0 + cwH / 2, cwZ], turret);

  // undercarriage
  for (const [node, sx] of [[trackL, 1], [trackR, -1]]) {
    addCrawlerTrack(node.solid, { x: sx * TX, w: TW, Lc, R, side: sx, shoe: C.dark, cleat: C.frame, frame: C.frame, roller: C.frame, hub: C.steel, dark: C.dark, mud: p.trackMudBuildup, mudHex: C.earth, seed: sx > 0 ? 5 : 17 });
  }
  const rs = root.solid;
  addBox(rs, 3.8, 1.6, 5.6, 0, 1.8, 0, C.frame);                                  // carbody
  addBox(rs, 3.4, 0.25, 5.2, 0, 0.95, 0, C.dark);                                 // belly plate
  for (const sx of [-1, 1]) for (const z of [-1.6, 1.6]) addBox(rs, 0.85, 0.8, 2.0, sx * 2.3, 1.5, z, C.frame);
  addCylinder(rs, 2.3, 2.3, 0.3, 26, 0, 2.75, 0, 0, 0, 0, C.dark);               // slew ring bearing
  addCylinder(rs, 2.45, 2.45, 0.08, 26, 0, 2.66, 0, 0, 0, 0, C.steel);
  for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; addBox(rs, 0.14, 0.07, 0.14, Math.cos(a) * 2.32, 2.92, Math.sin(a) * 2.32, C.steel); }

  // turret: deck, machinery house, walkways
  const ts = turret.solid, tg = turret.glass;
  addProfileY(ts, rrect(6.0, 10.0, 0.7, 3, 0, -2.0), 0.25, SLEW, C.frame);        // deck, z -7 .. 3
  addProfileX(ts, [[-4.6, DECK], [1.3, DECK], [1.3, 5.0], [0.7, 6.1], [-0.3, 6.4], [-4.2, 6.4], [-4.6, 6.0]], 4.6, 0, C.body);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 11; k++) addBox(ts, 0.1, 2.7, 0.13, sx * 2.35, 4.6, -4.2 + k * 0.5, C.body);
    addBox(ts, 0.05, 1.5, 1.8, sx * 2.38, 4.4, -3.3, C.dark);                      // louvre backing
    for (let k = 0; k < 8; k++) addBox(ts, 0.18, 0.06, 1.7, sx * 2.44, 3.8 + k * 0.19, -3.3, C.frame);
    addGrating(ts, 0.6, 5.4, xf(sx * 2.65, DECK, -1.8), C.dark, C.steel, 0.1, C.hazard);
    addRail(ts, [[sx * 2.95, DECK, 0.9], [sx * 2.95, DECK, -4.6]], C.hazard, { kick: 0 });
    addText(ts, p.unitNumber, 0.7, 0, 0, C.white, 0.05, xf(sx * 2.47, 5.55, -2.0, sx * Math.PI / 2));
  }
  // roof: fans, exhaust stacks with rain flappers, rail
  for (const fx of [-1.0, 1.0]) {
    ts.push({ g: new THREE.CylinderGeometry(0.8, 0.8, 0.4, 16, 1, true).translate(fx, 6.6, -3.0), c: C.frame });
    addCylinder(ts, 0.76, 0.76, 0.05, 16, fx, 6.45, -3.0, 0, 0, 0, C.dark);
    addCylinder(ts, 0.18, 0.18, 0.18, 10, fx, 6.55, -3.0, 0, 0, 0, C.steel);
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; addWire(ts, [fx + Math.cos(a) * 0.78, 6.8, -3.0 + Math.sin(a) * 0.78], [fx - Math.cos(a) * 0.78, 6.8, -3.0 - Math.sin(a) * 0.78], C.frame, 0.03, 5); }
  }
  addExhaust(ts, -1.4, 6.4, -1.4, 1.8, 0.2, C.dark, C.rust, C.heat);
  addExhaust(ts, 1.4, 6.4, -1.4, 1.8, 0.2, C.dark, C.rust, C.heat);
  addRail(ts, [[2.15, 6.4, -0.6], [2.15, 6.4, -4.1], [-2.15, 6.4, -4.1], [-2.15, 6.4, -0.6]], C.hazard, { kick: 0.08 });

  // ---- boom heel brackets
  for (const sx of [-1, 1]) addProfileX(ts, [[0.9, DECK], [2.7, DECK], [2.4, H[1] - 0.3], [1.8, H[1] + 0.8], [1.2, H[1] - 0.3]], 0.3, sx * 1.35, C.frame);
  addAxleX(ts, 0.3, 3.2, 12, 0, H[1], H[2], C.steel);

  // operator cab (cantilevered left of the boom, hollow, fops grilles)
  {
    const cs = cab.solid, cg = cab.glass, cx = 3.2, cz = 2.6, fy = 4.9;
    for (const z of [1.65, 3.55]) {
      addWire(cs, [2.4, DECK, z], [2.4, fy, z], C.frame, 0.12, 8);
      addWire(cs, [4.05, fy, z], [2.55, DECK + 0.3, z], C.frame, 0.09, 6);
    }
    addWire(cs, [2.4, DECK, 1.65], [4.05, fy, 1.65], C.frame, 0.05, 5); addWire(cs, [2.4, DECK, 3.55], [4.05, fy, 3.55], C.frame, 0.05, 5);
    const door = addCab(cs, cg, { cx, cz, fy, w: 2.0, d: 2.2, h: 2.2, grille: true, hex: C });
    for (let k = 0; k < 3; k++) addLamp(cs, cg, cx - 0.7 + k * 0.7, fy + 2.5, cz + 1.2, 0.3, 0.22, 0.2, 0, C.frame, C.light, 0.12);
    // rear access stair from the deck to the doorway
    for (let k = 0; k < 5; k++) addBox(cs, 0.7, 0.05, 0.28, door[0], DECK + 0.3 + k * 0.32, 0.7 + k * 0.16, C.steel);
    for (const sx of [-0.4, 0.4]) addWire(cs, [door[0] + sx, DECK + 0.2, 0.6], [door[0] + sx, fy + 0.1, 1.45], C.hazard, 0.035, 6);
  }

  // mast, tension rods, counterboom
  const A = [0, 13.2, -1.0];
  for (const sx of [-1, 1]) addBeam(ts, [sx * 1.7, 6.4, -1.0], [0, A[1], A[2]], 0.38, 0.38, C.body, [0, 0, 1]);
  addBeam(ts, [0, 6.4, -3.9], A, 0.3, 0.3, C.body, [1, 0, 0]);                      // rear back-stay
  for (const y of [7.8, 9.4, 11.0, 12.4]) {
    const hw = 1.7 * (A[1] - y) / (A[1] - 6.4);
    addWire(ts, [-hw, y, -1.0], [hw, y, -1.0], C.frame, 0.07, 5);
  }
  for (const [y0, y1] of [[6.4, 7.8], [7.8, 9.4], [9.4, 11.0], [11.0, 12.4]]) {
    const w0 = 1.7 * (A[1] - y0) / (A[1] - 6.4), w1 = 1.7 * (A[1] - y1) / (A[1] - 6.4);
    addWire(ts, [-w0, y0, -1.0], [w1, y1, -1.0], C.frame, 0.05, 5); addWire(ts, [w0, y0, -1.0], [-w1, y1, -1.0], C.frame, 0.05, 5);
  }
  addAxleX(ts, 0.4, 1.1, 12, 0, A[1] + 0.05, A[2], C.steel);                      // head sheave
  addBox(ts, 1.6, 0.14, 1.4, 0, A[1] - 0.5, A[2], C.hazard);                       // mast-head platform
  ts.push({ g: new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8).translate(0, A[1] + 0.55, A[2]), c: C.dark });
  tg.push({ g: new THREE.CylinderGeometry(0.15, 0.15, 0.2, 8).translate(0, A[1] + 0.75, A[2]), c: C.beacon });

  // counterboom truss (turret space)
  {
    const nS = 6, zS = (i) => lerp(cbz0, cbz1, i / nS), LXc = 0.85, Up = 1.5;
    for (const x of [-LXc, LXc]) addWire(ts, [x, cbLow(cbz0), cbz0], [x, cbLow(cbz1), cbz1], C.body, 0.11, 6);
    addWire(ts, [0, cbLow(cbz0) + Up, cbz0], [0, cbLow(cbz1) + Up, cbz1], C.body, 0.11, 6);
    for (let i = 0; i <= nS; i++) {
      const z = zS(i), yl = cbLow(z);
      addWire(ts, [-LXc, yl, z], [LXc, yl, z], C.frame, 0.07, 5); addWire(ts, [-LXc, yl, z], [0, yl + Up, z], C.frame, 0.07, 5); addWire(ts, [LXc, yl, z], [0, yl + Up, z], C.frame, 0.07, 5);
      if (i < nS) {
        const z2 = zS(i + 1), y2 = cbLow(z2), e = i % 2;
        addWire(ts, [-LXc, e ? yl : y2, e ? z : z2], [0, e ? y2 + Up : yl + Up, e ? z2 : z], C.frame, 0.05, 5);
        addWire(ts, [LXc, e ? yl : y2, e ? z : z2], [0, e ? y2 + Up : yl + Up, e ? z2 : z], C.frame, 0.05, 5);
        addWire(ts, [-LXc, e ? yl : y2, e ? z : z2], [LXc, e ? y2 : yl, e ? z2 : z], C.frame, 0.05, 5);
      }
    }
    // tension rods from the mast head to the counterboom
    for (const z of [-8.2, cbz1 + 0.2]) {
      const q = [0, cbLow(z) + Up, z], m = [lerp(A[0], q[0], 0.5), lerp(A[1], q[1], 0.5), lerp(A[2], q[2], 0.5)];
      addWire(ts, A, q, C.steel, 0.05, 5); addBox(ts, 0.26, 0.26, 0.26, m[0], m[1], m[2], C.steel);
    }
  }
  // counterweight (hung from the counterboom tip; steel box -> concrete block)
  {
    const S = cwNode.solid, cy = cwY0 + cwH / 2;
    addBox(S, cwW, cwH, cwL, 0, cy, cwZ, cwHex);
    const nLines = Math.max(2, Math.round(cwH / 0.6));
    for (let k = 1; k < nLines; k++) addBox(S, cwW + 0.04, 0.04, cwL + 0.04, 0, cwY0 + k * cwH / nLines, cwZ, C.dark);   // formwork joints
    addHazard(S, Math.min(cwW - 0.5, 3.0), Math.min(0.9, cwH - 0.4), xf(0, cwY0 + Math.min(0.9, cwH - 0.4) / 2 + 0.2, cwZ - cwL / 2 - 0.03, Math.PI), C.hazard, C.hazardDark, 0.3);
    for (const sx of [-1, 1]) addHazard(S, Math.min(cwL - 0.5, 2.4), Math.min(0.9, cwH - 0.4), xf(sx * (cwW / 2 + 0.03), cwY0 + Math.min(0.9, cwH - 0.4) / 2 + 0.2, cwZ, sx * Math.PI / 2), C.hazard, C.hazardDark, 0.3);
    const tTop = cbLow(cbz1) + 0.4;
    for (const sx of [-1, 1]) {
      addBeam(S, [sx * (cwW / 2 - 0.25), cwY0 + cwH, cwZ], [sx * 0.8, tTop, cbz1], 0.28, 0.22, C.frame, [0, 0, 1]);
      addAxleX(S, 0.12, 0.4, 8, sx * (cwW / 2 - 0.25), cwY0 + cwH + 0.1, cwZ, C.steel);
    }
    addText(S, p.unitNumber, Math.min(0.9, cwH * 0.35), 0, 0, C.white, 0.05, xf(0, cwY0 + cwH * 0.72, cwZ - cwL / 2 - 0.05, Math.PI));
  }

  // boom truss (local frame: x lateral, y up (v), z along (u))
  const bm = [], bmG = [], wh = [];
  const LX = 0.9, LV = -0.75, UV = 0.95, nSt = Math.round(Lb / 1.4), stA = (i) => i * Lb / nSt;
  for (const [x, v] of [[-LX, LV], [LX, LV], [0, UV]]) addWire(bm, [x, v, 0], [x, v, Lb], C.body, 0.11, 6);
  for (let i = 0; i <= nSt; i++) {
    const u = stA(i);
    addWire(bm, [-LX, LV, u], [LX, LV, u], C.frame, 0.07, 5); addWire(bm, [-LX, LV, u], [0, UV, u], C.frame, 0.07, 5); addWire(bm, [LX, LV, u], [0, UV, u], C.frame, 0.07, 5);
    if (i < nSt) {
      const u2 = stA(i + 1), e = i % 2 === 0;
      addWire(bm, e ? [-LX, LV, u] : [0, UV, u], e ? [0, UV, u2] : [-LX, LV, u2], C.frame, 0.05, 5);
      addWire(bm, e ? [LX, LV, u] : [0, UV, u], e ? [0, UV, u2] : [LX, LV, u2], C.frame, 0.05, 5);
      addWire(bm, e ? [-LX, LV, u] : [LX, LV, u], e ? [LX, LV, u2] : [-LX, LV, u2], C.frame, 0.05, 5);
      const um = (u + u2) / 2;                                                    // three-roller trough idler for the boom belt
      addAxleX(bm, 0.09, 0.7, 6, 0, LV + 0.12, um, C.steel);
      for (const sx of [-1, 1]) addWire(bm, [sx * 0.34, LV + 0.12, um], [sx * 0.64, LV + 0.24, um], C.steel, 0.08, 6);
    }
  }
  addBeam(bm, [0, LV + 0.22, 0.4], [0, LV + 0.22, Lb], 1.0, 0.05, C.rubber);       // belt
  addGrating(bm, 0.65, Lb - 1.4, xf(1.5, LV - 0.05, Lb / 2 + 0.2), C.dark, C.steel, 0.1, C.hazard);
  addRail(bm, [[1.85, LV - 0.05, 0.6], [1.85, LV - 0.05, Lb - 0.7]], C.hazard, { kick: 0 });
  for (let i = 1; i < nSt; i += 2) addWire(bm, [LX, LV, stA(i)], [1.4, LV - 0.05, stA(i)], C.frame, 0.05, 5);
  for (const sx of [-1, 1]) {                                                       // heel plates + cheeks that hold the wheel axle
    addProfileX(bm, [[-0.5, -1.0], [1.0, -1.0], [1.2, 1.2], [-0.4, 1.2]], 0.3, sx * 1.0, C.frame);
    addProfileX(bm, [[Lb - 1.0, -0.85], [Uw + 0.3, -0.75], [Uw + 0.55, 0], [Uw + 0.3, 0.75], [Lb - 1.0, 1.0]], 0.22, sx * 1.1, C.frame);
  }
  addAxleX(bm, 0.45, 2.4, 12, 0, 0, 0, C.steel);
  addAxleX(bm, 0.8, 0.8, 14, 1.6, 0, Uw, C.frame); addAxleX(bm, 0.5, 0.5, 12, 2.1, 0, Uw, C.steel);   // wheel gearbox + motor
  // transfer chute inside the wheel (top rear) onto the boom belt
  addBeam(bm, [0, 2.0, Uw + 0.5], [0, 0.45, Uw - 2.0], 1.15, 0.1, C.wear);
  for (const sx of [-1, 1]) addBeam(bm, [sx * 0.58, 2.1, Uw + 0.5], [sx * 0.58, 0.55, Uw - 2.0], 0.1, 0.5, C.frame);
  // hydraulic hose runs along the top chord, flood lamps at the wheel end
  for (const x of [-0.25, 0.25]) addHose(bm, [0.8, 2.6, 4.4, 6.2, 8.0, 9.8].map((u, i) => [x, UV + 0.17 + (i % 2) * 0.03, u]), 0.05, C.rubber, C.steel, C.hazard, 1.0);
  for (const sx of [-1, 1]) addLamp(bm, bmG, sx * 0.6, 1.25, Lb - 0.6, 0.45, 0.28, 0.24, 0, C.frame, C.light, -0.25);
  // tension rods (boom half): from the mast head down to the truss top chord
  for (const u of [3.6, 7.4, Lb - 0.3]) {
    const q = bw(0, UV, u), m = [lerp(A[0], q[0], 0.5), lerp(A[1], q[1], 0.5), lerp(A[2], q[2], 0.5)];
    addWire(ts, A, m, C.steel, 0.05, 5); addWire(boom.solid, m, q, C.steel, 0.05, 5);
    addBox(boom.solid, 0.3, 0.2, 0.3, q[0], q[1] + 0.1, q[2], C.steel);
  }
  // house-to-boom hydraulic hoses (turret half)
  for (const x of [-0.25, 0.25]) { const a = bw(x, UV + 0.17, 0.8); addHose(ts, [[x, 5.6, 0.9], [x, 6.2, 1.2], [a[0], a[1] + 0.5, a[2] - 0.6], a], 0.05, C.rubber, C.steel, C.hazard, 1.0); }

  // bucket wheel (local boom frame, centre at u = uw)
  const ringN = 32, ringPts = (r) => Array.from({ length: ringN }, (_, i) => { const a = i / ringN * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r]; });
  for (const sx of [-1, 1]) addRingPrism(wh, ringPts(2.35), ringPts(2.05), 0.14, C.frame, (u, v, w) => [sx * 0.5 - 0.07 + w, v, Uw + u]);
  addAxleX(wh, 0.95, 1.9, 16, 0, 0, Uw, C.frame);                                  // hub drum
  for (const sx of [-1, 1]) addAxleX(wh, 1.25, 0.2, 16, sx * 0.95, 0, Uw, C.steel);   // hub flanges
  addAxleX(wh, 0.5, 3.4, 12, 0, 0, Uw, C.steel);                                   // axle
  for (let i = 0; i < nB; i++) {
    const a = i / nB * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const M = (s, r) => [Uw + r * sa - s * ca, r * ca + s * sa];                     // (s tangential-leading, r radial) -> [z, y]
    for (const sx of [-1, 1]) {
      addWire(wh, [sx * 0.5, ca * 1.0, Uw + sa * 1.0], [sx * 0.5, ca * 2.1, Uw + sa * 2.1], C.frame, 0.1, 6);    // spoke
      addProfileX(wh, [[-0.65, 2.3], [0.7, 2.3], [0.98, 3.15], [0.8, 3.3], [-0.1, 3.2], [-0.72, 2.75]].map(q => M(q[0], q[1])), 0.14, sx * 0.72, C.frame);   // bucket side plate
    }
    addProfileX(wh, [[-0.72, 2.3], [-0.55, 2.3], [-0.55, 3.2], [-0.72, 2.75]].map(q => M(q[0], q[1])), 1.3, 0, C.frame);       // trailing wall
    addProfileX(wh, [[-0.65, 2.3], [0.7, 2.3], [0.7, 2.44], [-0.65, 2.44]].map(q => M(q[0], q[1])), 1.3, 0, C.wear);            // wear floor
    addProfileX(wh, [[0.7, 3.08], [1.06, 3.1], [0.96, 3.36], [0.7, 3.3]].map(q => M(q[0], q[1])), 1.5, 0, C.steel);              // cutting lip
    for (const x of [-0.56, -0.19, 0.19, 0.56]) {                                    // heavy teeth: forward and outward
      const base = [x, ca * 3.28 + sa * 1.0, Uw + sa * 3.28 - ca * 1.0], dir = [0, ca * 0.62 + sa * 0.78, sa * 0.62 - ca * 0.78];
      addCone(wh, base, dir, 0.55, 0.13, C.steel, 4);
    }
  }
  flush(bm, boom, Tboom); flushG(bmG, boom, Tboom); flush(wh, wheel, Tboom);

  // discharge conveyor (arm along +z at yaw 0, node swings it)
  {
    const dl = [], dg = [], Ld = 11.5, sl = rad(12), nD = 8, dz = (i) => 1.0 + i * (Ld - 1.0) / nD;
    addCylinder(discharge.solid, 1.1, 1.3, Pd[1] - DECK - 0.3, 18, Pd[0], (DECK + Pd[1] - 0.3) / 2, Pd[2], 0, 0, 0, C.frame);   // slewing pedestal
    addCylinder(discharge.solid, 1.35, 1.35, 0.2, 18, Pd[0], Pd[1] - 0.4, Pd[2], 0, 0, 0, C.steel);
    addBox(dl, 1.9, 0.9, 1.9, 0, 0.1, 0.3, C.frame);                                  // receiving hopper
    addBox(dl, 1.5, 0.12, 1.5, 0, 0.58, 0.3, C.wear);
    for (const sx of [-1, 1]) { addWire(dl, [sx * 0.75, -0.45, 1.0], [sx * 0.75, -0.45, Ld], C.accent, 0.09, 6); addWire(dl, [sx * 0.75, 0.55, 1.0], [sx * 0.75, 0.55, Ld], C.accent, 0.09, 6); }
    for (let i = 0; i <= nD; i++) {
      const z = dz(i);
      addWire(dl, [-0.75, -0.45, z], [0.75, -0.45, z], C.frame, 0.06, 5);
      for (const sx of [-1, 1]) addWire(dl, [sx * 0.75, -0.45, z], [sx * 0.75, 0.55, z], C.frame, 0.05, 5);
      if (i < nD) { const z2 = dz(i + 1), e = i % 2 === 0; for (const sx of [-1, 1]) addWire(dl, [sx * 0.75, e ? -0.45 : 0.55, z], [sx * 0.75, e ? 0.55 : -0.45, z2], C.frame, 0.045, 5); addAxleX(dl, 0.08, 1.2, 6, 0, 0.12, (z + z2) / 2, C.steel); }
    }
    addBeam(dl, [0, 0.2, 1.0], [0, 0.2, Ld], 1.1, 0.05, C.rubber);                    // belt
    for (const z0 of [2.0, 5.0, 8.0]) {                                                // arched weather hoods
      const outer = arcPts(0, 0.55, 0.95, 0, Math.PI, 8), inner = arcPts(0, 0.55, 0.88, 0, Math.PI, 8).reverse();
      addPrism(dl, [...outer, ...inner], 2.4, C.siding, (u, v, w) => [u, v, z0 + w]);
    }
    addGrating(dl, 0.6, Ld - 2.0, xf(-1.15, -0.5, Ld / 2 + 0.5), C.dark, C.steel, 0.1, C.hazard);
    addRail(dl, [[-1.5, -0.5, 1.6], [-1.5, -0.5, Ld - 0.4]], C.hazard, { kick: 0 });
    // head pulley housing + discharge chute with rubber skirts
    addAxleX(dl, 0.45, 1.3, 12, 0, 0.1, Ld, C.frame); addBox(dl, 1.5, 0.9, 1.2, 0, 0.0, Ld + 0.4, C.frame);
    addBeam(dl, [0, -0.2, Ld + 0.5], [0, -1.7, Ld + 0.9], 0.9, 0.08, C.wear); for (const sx of [-1, 1]) addBeam(dl, [sx * 0.45, -0.3, Ld + 0.5], [sx * 0.45, -1.7, Ld + 0.9], 0.07, 0.5, C.rubber);
    addAxleX(dl, 0.3, 0.6, 10, 1.15, 0.1, Ld, C.frame);                                // head drive motor
    for (const sx of [-1, 1]) addLamp(dl, dg, sx * 0.7, 0.9, Ld - 0.3, 0.35, 0.24, 0.2, 0, C.frame, C.light, 0.2);
    // A-frame hanger + rods holding the arm
    for (const sx of [-1, 1]) addWire(dl, [sx * 0.75, 0.55, 4.0], [0, 3.0, 4.0], C.accent, 0.08, 6);
    addWire(dl, [0, 3.0, 4.0], [0, 0.55, Ld], C.steel, 0.045, 5); addWire(dl, [0, 3.0, 4.0], [0, 0.55, 1.2], C.steel, 0.045, 5);
    addBox(dl, 0.35, 0.3, 0.35, 0, 3.05, 4.0, C.steel);
    flush(dl, discharge, xf(Pd[0], Pd[1], Pd[2], 0, -sl)); flushG(dg, discharge, xf(Pd[0], Pd[1], Pd[2], 0, -sl));
  }
  discharge.turn.y = rad(-115);
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Bucket-wheel excavator',
  settings: {
    unitNumber: unitNumber('BW-12', 'on both sides of its house and on the counterweight'),
    bucketCount: { type: 'range', default: 8, min: 6, max: 10, step: 1, label: 'Buckets', affects: 'geometry', describe: 'How many buckets its wheel has.' },
    armIncline: { type: 'range', default: -8, min: -15, max: 35, step: 1, label: 'Boom raised by', affects: 'geometry', describe: 'Down into a trench, or up the face of a high bank.', unit: '°' },
    counterweightMass: { type: 'range', default: 0.5, min: 0, max: 1, step: 0.05, label: 'Counterweight', affects: 'geometry', describe: 'From a compact steel box (0) to a long block of concrete (1).' },
    trackMudBuildup: { type: 'range', default: 0.3, min: 0, max: 1, step: 0.05, label: 'Mud', affects: 'geometry', describe: 'How much mud is caked on its tracks.' },
  },
  rig: {
    turret: { axis: 'y', range: [-180, 180], describe: 'Everything above its tracks swings round.' },
    boom: { axis: 'x', range: [-25, 20], describe: 'The boom with the wheel goes up (less) and down (more).' },
    wheel: { axis: 'x', range: [0, 360], driver: 'spin', gain: -0.72, describe: 'The wheel with its buckets turns and digs.' },
    discharge: { axis: 'y', range: [-60, 60], describe: 'The boom that throws the earth out swings.' },
  },
  build,
});
