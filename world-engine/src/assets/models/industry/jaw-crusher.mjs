/*
 * A crusher that drives to the rock: an excavator fills its hopper, a grid shakes the small stones out, two steel jaws bite
 * the rest to pieces, and a belt drops them on a heap.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCone, addCrawlerTrack, addCylinder, addExhaust, addGrating, addHazard,
  addLamp, addLathe, addPanel, addPrism, addProfileX, addRail, addRam, addText, addWire, arcPts, box, clamp,
  fine, flush, flushG, lerp, lerpHex, makeNode, mulberry32, rad, rrect, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  // main dimensions (metres)
  const R = 0.8, Lc = 4.0, TW = 0.8, TX = 1.45, TZ = 0.3;         // tracks: 1.6 m tall, 5.6 m long, 0.8 m shoes
  const ext = p.hopperSideExtensions, gap = p.jawGapSetting;
  const Gb = lerp(0.08, 0.3, gap);
  const alpha = rad(p.conveyorAngle), Lcv = 12.2, T0 = [0, 2.05, -1.5];
  const Tcv = xf(T0[0], T0[1], T0[2], 0, -alpha);                  // conveyor-local (x, y up, z along) -> asset
  const cv3 = (x, y, z) => { const q = new THREE.Vector3(x, y, z).applyMatrix4(Tcv); return [q.x, q.y, q.z]; };
  const Utip = Lcv - 2.6;
  const tipP = cv3(0, 0, Utip), head = [0, tipP[1] + 2.6 * Math.sin(alpha), tipP[2] + 2.6 * Math.cos(alpha)];   // where the last section starts, and where the stones fall

  const root = makeNode('root');
  const trackL = makeNode('trackL', [TX, R, TZ], root);
  const trackR = makeNode('trackR', [-TX, R, TZ], root);
  const swing = makeNode('swingJaw', [0, 4.35, -0.85], root);
  const flyL = makeNode('flywheelL', [1.27, 4.35, -0.85], root);
  const flyR = makeNode('flywheelR', [-1.27, 4.35, -0.85], root);
  const grizzly = makeNode('grizzly', [0, 5.4, -2.7], root);
  const phi = ext * rad(42);
  const H1 = [1.55, 6.35, 0.2], H2 = [1.55, 5.75, -4.6];          // left hopper rim edge (also the wing hinge line)
  const wingL = makeNode('wingL', [1.55, 6.05, -2.2], root);
  const wingR = makeNode('wingR', [-1.55, 6.05, -2.2], root);
  const conv = makeNode('conveyor', T0, root);
  const tip = makeNode('conveyorTip', cv3(0, 0, Utip), conv);
  const pile = makeNode('stockpile', [0, 0, head[2] + 0.6], root);

  // tracks + chassis
  for (const [node, sx] of [[trackL, 1], [trackR, -1]]) {
    const tmp = [];
    addCrawlerTrack(tmp, { x: sx * TX, w: TW, Lc, R, side: sx, thick: 0.17, pitch: 0.42, shoe: C.dark, cleat: C.frame, frame: C.frame, roller: C.frame, hub: C.steel, dark: C.dark, mud: p.trackMudBuildup, mudHex: C.earth, seed: sx > 0 ? 3 : 29 });
    for (const q of tmp) { q.g.translate(0, 0, TZ); node.solid.push(q); }
  }
  const rs = root.solid;
  for (const sx of [-1, 1]) {
    addBox(rs, 0.5, 0.6, 8.6, sx * 1.12, 2.0, -0.7, C.frame);                        // main chassis rails z -5 .. 3.6
    addBox(rs, 0.55, 0.12, 5.4, sx * 1.62, 2.36, 0.4, C.dark);                       // outer deck skirts
    addBox(rs, 0.7, 0.5, 1.6, sx * 1.4, 1.65, TZ, C.frame);                          // pedestals onto the track frames
  }
  for (const z of [-4.6, -3.0, -1.7, 0.7, 2.0, 3.4]) addBox(rs, 2.4, 0.4, 0.4, 0, 2.0, z, C.frame);   // cross members (the belly stays open for the conveyor)
  addBox(rs, 3.8, 0.1, 0.3, 0, 2.3, 3.7, C.hazard);                                  // front bumper bar
  addHazard(rs, 2.8, 0.45, xf(0, 2.0, -5.04, Math.PI), C.hazard, C.hazardDark, 0.26);
  for (const sx of [-1, 1]) for (const z of [-4.7, 3.6]) addAxleX(rs, 0.1, 0.4, 8, sx * 1.15, 2.0, z, C.steel);   // tow / lashing eyes

  // jaw crusher body
  const sidePoly = [[-2.5, 2.8], [0.6, 2.8], [0.6, 4.5], [-0.3, 5.1], [-2.1, 5.1], [-2.5, 4.7]];
  for (const sx of [-1, 1]) {
    addProfileX(rs, sidePoly, 0.24, sx * 0.95, C.body);
    for (let k = 0; k < 9; k++) addAxleX(rs, 0.05, 0.06, 5, sx * 1.09, 3.15 + (k % 3) * 0.6, -2.1 + Math.floor(k / 3) * 0.9, C.steel);   // bolt heads
    for (const z of [-2.2, 0.3]) addBox(rs, 0.5, 0.5, 0.5, sx * 0.9, 2.55, z, C.frame);        // stub columns up from the chassis
  }
  addBox(rs, 1.9, 0.5, 0.5, 0, 3.1, 0.4, C.frame);                                  // toggle beam
  addBox(rs, 1.9, 0.5, 0.4, 0, 3.0, -2.45, C.frame);                                // rear cross tie
  addBox(rs, 1.64, 0.8, 0.5, 0, 4.7, -2.3, C.frame);                                // fixed-jaw back block
  // jaw plates: fixed (wear steel with ridges) and swing (child node), V converging downward to the closed-side setting
  const plate = (list, p1, p2, side, hex) => {
    addBeam(list, p1, p2, 1.64, 0.2, hex);
    const dz = p2[2] - p1[2], dy = p2[1] - p1[1], L = Math.hypot(dy, dz), ny = -dz / L * side, nz = dy / L * side;   // normal into the cavity
    const s = Math.sign(nz) || 1;
    for (let k = 1; k <= 7; k++) { const f = k / 8; addBox(list, 1.6, 0.06, 0.1, 0, lerp(p1[1], p2[1], f) + Math.abs(ny) * 0.1 * Math.sign(ny || 1) * s, lerp(p1[2], p2[2], f) + nz * 0.1 * s, C.steel); }
  };
  plate(rs, [0, 4.95, -2.0], [0, 2.95, -1.65], 1, C.wear);
  const sjTop = [0, 4.95, -0.8], sjBot = [0, 2.95, -1.65 + Gb];
  plate(swing.solid, sjTop, sjBot, -1, C.wear);
  addBeam(swing.solid, [0, 4.95, -0.55], [0, 3.0, -1.3 + Gb], 1.6, 0.35, C.frame);       // pitman behind the swing jaw
  addAxleX(swing.solid, 0.3, 3.0, 12, 0, 4.35, -0.85, C.steel);                          // eccentric shaft
  addBeam(swing.solid, [0, 3.0, -1.35 + Gb], [0, 3.1, 0.2], 0.5, 0.12, C.steel);          // toggle plate
  addWire(swing.solid, [0, 3.35, -1.1], [0, 3.35, 1.0], C.chrome, 0.05, 6);                // tension rod
  for (let k = 0; k < 6; k++) addCylinder(swing.solid, 0.17, 0.17, 0.04, 10, 0, 3.35, 0.45 + k * 0.08, Math.PI / 2, 0, 0, C.chrome);   // spring coils (rings on the rod)
  // flywheels (lathe discs with spokes + bolt circles) and a belt guard
  for (const [node, sx] of [[flyL, 1], [flyR, -1]]) {
    const x = sx * 1.27, y = 4.35, z = -0.85, S = node.solid;
    addLathe(S, [[0.2, -0.12], [0.8, -0.12], [0.86, -0.06], [0.86, 0.1], [0.8, 0.14], [0.36, 0.05], [0.2, 0.05]], 22, x, y, z, 0, 0, Math.PI / 2, C.frame);
    addAxleX(S, 0.3, 0.4, 12, x + sx * 0.12, y, z, C.steel);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; addWire(S, [x, y + Math.cos(a) * 0.3, z + Math.sin(a) * 0.3], [x, y + Math.cos(a) * 0.78, z + Math.sin(a) * 0.78], C.dark, 0.05, 5); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; addAxleX(S, 0.04, 0.06, 5, x + sx * 0.14, y + Math.cos(a) * 0.22, z + Math.sin(a) * 0.22, C.steel); }
  }
  addProfileX(rs, rrect(1.3, 1.5, 0.25, 3, -0.85, 4.35).map(q => q), 0.12, 1.62, C.siding);   // belt guard over the left flywheel (z, y)
  addWire(rs, [1.27, 4.35, -0.85], [1.27, 3.2, 1.3], C.rubber, 0.05, 5);                       // V-belt run down to the engine pulley

  // feed hopper (exact-vertex walls, rubber liners, curtain, wings)
  const I = [0, 5.6, -1.8];                                                          // interior reference
  const BL_F = [0.83, 4.95, -0.6], BL_R = [0.83, 4.95, -2.2], BR_F = [-0.83, 4.95, -0.6], BR_R = [-0.83, 4.95, -2.2];
  const TL_F = H1, TL_R = H2, TR_F = [-1.55, 6.35, 0.2], TR_R = [-1.55, 5.75, -4.6];
  const walls = [[BL_F, BL_R, TL_R, TL_F], [BR_F, BR_R, TR_R, TR_F], [BL_F, BR_F, TR_F, TL_F], [BL_R, BR_R, TR_R, TL_R]];
  for (const w of walls) {
    addPanel(rs, w[0], w[1], w[2], w[3], C.body, 0.09, I);
    const ctr = [0, 1, 2].map(k => (w[0][k] + w[1][k] + w[2][k] + w[3][k]) / 4);
    const sh = w.map(q => [0, 1, 2].map(k => ctr[k] + (q[k] - ctr[k]) * 0.9));
    addPanel(rs, sh[0], sh[1], sh[2], sh[3], C.rubber, 0.05, I, true);              // heavy rubber impact liner on the inside
  }
  for (const [a, b] of [[TL_F, TL_R], [TR_F, TR_R], [TL_F, TR_F], [TL_R, TR_R]]) addBeam(rs, a, b, 0.16, 0.16, C.frame);   // rim beams
  for (const f of [0.25, 0.5, 0.75]) for (const sx of [-1, 1]) {                    // outer stiffening ribs
    const z = lerp(-0.6, -4.6, f), yTop = lerp(6.35, 5.75, f), xTop = 1.55;
    addBeam(rs, [sx * 0.9, 4.98, lerp(-0.6, -2.2, f)], [sx * (xTop + 0.05), yTop, z], 0.1, 0.12, C.frame);
  }
  addHazard(rs, 2.8, 0.5, xf(0, 5.5, -4.66, Math.PI), C.hazard, C.hazardDark, 0.26);        // loading-lip chevrons
  addBox(rs, 3.1, 0.12, 0.2, 0, 5.78, -4.62, C.frame);
  for (const sx of [-1, 1]) { addWire(rs, [sx * 1.5, 5.95, -3.0], [sx * 1.5, 6.9, -3.0], C.frame, 0.06, 6); }   // curtain posts
  addWire(rs, [-1.5, 6.9, -3.0], [1.5, 6.9, -3.0], C.frame, 0.06, 6);
  for (let k = 0; k < 12; k++) addBox(rs, 0.23, 1.0, 0.05, -1.375 + k * 0.25, 6.38, -3.0, C.rubber);       // hanging rubber impact curtain
  for (const sx of [-1, 1]) {                                                         // rear hopper support frames (box-section columns, rails, diagonals)
    const x = sx * 1.12;
    for (const z of [-4.6, -2.6]) addBeam(rs, [x, 2.3, z], [x, 5.1, z], 0.16, 0.2, C.frame);
    for (const y of [2.65, 5.05]) addBeam(rs, [x, y, -4.7], [x, y, -2.5], 0.16, 0.14, C.frame);
    addBeam(rs, [x, 2.65, -4.6], [x, 5.05, -2.6], 0.12, 0.12, C.frame);
    addBeam(rs, [x, 2.65, -2.6], [x, 5.05, -4.6], 0.12, 0.12, C.frame);
    addBox(rs, 0.5, 0.1, 2.6, x, 2.3, -3.6, C.dark);                                    // foot plate
  }
  // wings: quads hinged on the side rim edges, flared by the parameter (they ride the wing nodes)
  for (const [node, sx, a, b] of [[wingL, 1, H1, H2], [wingR, -1, [-1.55, 6.35, 0.2], [-1.55, 5.75, -4.6]]]) {
    const d = [sx * Math.sin(phi) * 0.95, Math.cos(phi) * 0.95, 0];
    const c = [b[0] + d[0], b[1] + d[1], b[2]], dd = [a[0] + d[0], a[1] + d[1], a[2]];
    addPanel(node.solid, a, b, c, dd, C.body, 0.07, I);
    const m = (q) => [0, 1, 2].map(k => ((a[k] + b[k] + c[k] + dd[k]) / 4) + (q[k] - (a[k] + b[k] + c[k] + dd[k]) / 4) * 0.88);
    addPanel(node.solid, m(a), m(b), m(c), m(dd), C.rubber, 0.04, I, true);
    addBeam(node.solid, dd, c, 0.1, 0.1, C.frame);
  }
  // vibrating grizzly feeder: bars sloped toward the jaw
  {
    const S = grizzly.solid;
    for (let k = 0; k < 9; k++) addBeam(S, [-0.76 + k * 0.19, 5.75, -3.7], [-0.76 + k * 0.19, 5.1, -1.8], 0.07, 0.22, C.wear);
    for (const sx of [-1, 1]) addBeam(S, [sx * 0.86, 5.75, -3.7], [sx * 0.86, 5.1, -1.8], 0.1, 0.3, C.frame);
    for (const z of [-3.4, -2.6, -1.9]) addBeam(S, [-0.86, lerp(5.75, 5.1, (z + 3.7) / 1.9) - 0.1, z], [0.86, lerp(5.75, 5.1, (z + 3.7) / 1.9) - 0.1, z], 0.1, 0.1, C.frame, [0, 1, 0]);
  }

  // power pack, tanks, walkway
  const pk = { x0: 0.78, x1: 1.88, z0: 0.8, z1: 3.4, y0: 2.4, y1: 4.1 };
  const pcx = (pk.x0 + pk.x1) / 2, pcz = (pk.z0 + pk.z1) / 2;
  addBox(rs, pk.x1 - pk.x0, pk.y1 - pk.y0, pk.z1 - pk.z0, pcx, (pk.y0 + pk.y1) / 2, pcz, C.body);
  addBox(rs, pk.x1 - pk.x0 + 0.1, 0.1, pk.z1 - pk.z0 + 0.1, pcx, pk.y1 + 0.05, pcz, C.frame);
  addBox(rs, 0.04, 1.0, 2.0, pk.x1 + 0.0, 3.0, 1.8, C.dark);
  for (let k = 0; k < 6; k++) addBox(rs, 0.06, 0.07, 1.9, pk.x1 + 0.03, 2.6 + k * 0.17, 1.8, C.frame);    // louvres
  addCylinder(rs, 0.42, 0.42, 0.06, 14, pcx, 3.2, pk.z1 + 0.04, Math.PI / 2, 0, 0, C.dark);                   // radiator fan ring
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; addWire(rs, [pcx + Math.cos(a) * 0.45, 3.2 + Math.sin(a) * 0.45, pk.z1 + 0.08], [pcx - Math.cos(a) * 0.45, 3.2 - Math.sin(a) * 0.45, pk.z1 + 0.08], C.frame, 0.02, 4); }
  addExhaust(rs, 1.35, 4.15, 1.2, 1.6, 0.14, C.dark, C.rust, C.heat);
  addCylinder(rs, 0.12, 0.12, 0.8, 8, 1.0, 4.5, 2.6, 0, 0, 0, C.steel);                                     // air-cleaner stack
  addCylinder(rs, 0.16, 0.16, 0.08, 8, 1.0, 4.95, 2.6, 0, 0, 0, C.dark);
  rs.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8).translate(1.3, 4.25, 3.0), c: C.dark });
  const bg = [];
  bg.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(1.3, 4.45, 3.0), c: C.beacon });
  flushG(bg, root, new THREE.Matrix4());
  addRail(rs, [[pk.x1 + 0.0, 4.1, 0.8], [pk.x1 + 0.0, 4.1, 3.4]], C.hazard, { kick: 0, h: 0.6 });
  // tanks + control station on the right
  addBox(rs, 1.1, 1.0, 1.7, -1.32, 2.95, 2.55, C.body); addBox(rs, 1.1, 0.8, 1.2, -1.32, 3.85, 2.35, C.frame);
  addCylinder(rs, 0.12, 0.12, 0.1, 8, -1.32, 4.3, 2.0, 0, 0, 0, C.steel);
  addBox(rs, 0.8, 1.3, 0.5, -1.45, 3.1, 1.15, C.dark); addBox(rs, 0.5, 0.8, 0.05, -1.45, 3.25, 0.88, C.light);       // control cabinet
  addGrating(rs, 0.6, 3.6, xf(-1.65, 2.42, -0.9), C.dark, C.steel, 0.1, C.hazard);
  addRail(rs, [[-1.95, 2.42, 0.9], [-1.95, 2.42, -2.6], [-1.3, 2.42, -2.6]], C.hazard, { kick: 0 });
  addText(rs, p.unitNumber, 0.5, 0, 0, C.white, 0.04, xf(pk.x1 + 0.03, 3.78, 1.8, Math.PI / 2));
  addText(rs, p.unitNumber, 0.5, 0, 0, C.white, 0.04, xf(-1.9, 3.1, 2.55, -Math.PI / 2));
  addLamp(rs, root.glass, 0, 6.2, 0.45, 0.45, 0.28, 0.24, 0, C.frame, C.light, 0.35);
  for (const sx of [-1, 1]) addLamp(rs, root.glass, sx * 1.4, 6.3, -4.55, 0.45, 0.28, 0.24, Math.PI, C.frame, C.light, 0.3);
  // dust suppression spray ring over the hopper throat and nozzles over the belt
  {
    const ring = [[1.0, 6.5, -1.0], [1.0, 6.5, -3.4], [-1.0, 6.5, -3.4], [-1.0, 6.5, -1.0], [1.0, 6.5, -1.0]];
    for (let i = 0; i < 4; i++) addWire(rs, ring[i], ring[i + 1], C.steel, 0.04, 5);
    for (const q of ring.slice(0, 4)) addCone(rs, [q[0], q[1] - 0.04, q[2]], [-q[0] * 0.3, -1, 0.0], 0.22, 0.07, C.chrome, 6);
    addWire(rs, [-1.0, 6.5, -1.0], [-1.0, 5.2, 0.3], C.steel, 0.04, 5);
  }

  // discharge conveyor (local frame: z along belt, y up) + folding head
  const cl = [], tl = [], cg = [], tg2 = [];
  const buildConv = (S, G, u0, u1, isHead) => {
    for (const sx of [-1, 1]) {
      addBeam(S, [sx * 0.62, 0, u0], [sx * 0.62, 0, u1], 0.12, 0.42, C.accent);                       // side frames
      addBeam(S, [sx * 0.58, 0.28, u0], [sx * 0.58, 0.28, u1], 0.1, 0.05, C.rubber);                  // skirt rubbers
    }
    const n = Math.max(1, Math.round((u1 - u0) / 0.95));
    for (let i = 0; i <= n; i++) {
      const u = lerp(u0, u1, i / n);
      addBox(S, 1.3, 0.07, 0.1, 0, -0.2, u, C.frame);
      if (i < n) {
        const um = lerp(u0, u1, (i + 0.5) / n);
        addAxleX(S, 0.07, 0.5, 6, 0, 0.13, um, C.steel);
        for (const sx of [-1, 1]) addWire(S, [sx * 0.24, 0.13, um], [sx * 0.46, 0.2, um], C.steel, 0.065, 6);
        if (i % 2 === 0) addAxleX(S, 0.06, 0.9, 6, 0, -0.12, um, C.steel);                             // return roller
      }
    }
    addBeam(S, [0, 0.19, u0], [0, 0.19, u1], 0.95, 0.04, C.rubber);                                    // belt
    for (let i = 0; i < n; i += 3) {                                                                    // arched weather hoods
      const a = lerp(u0, u1, i / n), b = lerp(u0, u1, Math.min(n, i + 2) / n);
      if (a < 3.0 && !isHead) continue;
      const outer = arcPts(0, 0.2, 0.62, 0, Math.PI, 8), inner = arcPts(0, 0.2, 0.57, 0, Math.PI, 8).reverse();
      addPrism(S, [...outer, ...inner], Math.max(0.2, b - a - 0.15), C.siding, (u, v, w) => [u, v, a + 0.05 + w]);
    }
  };
  buildConv(cl, cg, -0.8, Utip, false);
  buildConv(tl, tg2, Utip, Lcv, true);
  addAxleX(cl, 0.3, 1.1, 14, 0, 0.02, -0.8, C.steel);                                                  // tail pulley
  addAxleX(tl, 0.38, 1.15, 14, 0, 0.1, Lcv, C.steel);                                                  // head pulley
  addBox(tl, 1.5, 0.9, 1.3, 0, 0.35, Lcv + 0.3, C.frame);                                              // head chute housing
  addBeam(tl, [0, 0.0, Lcv + 0.8], [0, -0.7, Lcv + 1.2], 0.9, 0.08, C.wear);
  for (const sx of [-1, 1]) addBeam(tl, [sx * 0.45, 0.0, Lcv + 0.8], [sx * 0.45, -0.7, Lcv + 1.2], 0.07, 0.5, C.rubber);
  addAxleX(tl, 0.28, 0.5, 10, 0.95, 0.1, Lcv, C.frame);                                                // head drive motor
  for (const sx of [-1, 1]) addLamp(tl, tg2, sx * 0.55, 0.95, Lcv - 0.2, 0.4, 0.26, 0.22, 0, C.frame, C.light, 0.3);
  // walkway and rail on the right of the conveyor, over-belt magnet, spray bar
  addGrating(cl, 0.5, Utip - 4.0, xf(-1.0, -0.05, 4.5 + (Utip - 4.0) / 2), C.dark, C.steel, 0.1, C.hazard);
  addRail(cl, [[-1.25, -0.05, 4.5], [-1.25, -0.05, Utip - 0.5]], C.hazard, { kick: 0 });
  for (let i = 0; i < 4; i++) addWire(cl, [-0.62, -0.1, 4.8 + i * 1.8], [-0.95, -0.12, 4.8 + i * 1.8], C.frame, 0.04, 5);
  for (const sx of [-1, 1]) addWire(cl, [sx * 0.65, 0.3, 7.0], [sx * 0.65, 1.5, 7.0], C.frame, 0.06, 6);
  addBox(cl, 1.5, 0.12, 0.2, 0, 1.5, 7.0, C.frame); addBox(cl, 0.9, 0.35, 1.4, 0, 1.1, 7.0, C.accent); addBeam(cl, [0, 0.75, 6.4], [0, 0.75, 7.6], 0.95, 0.04, C.rubber);
  addWire(cl, [-0.6, 0.9, 2.2], [0.6, 0.9, 2.2], C.steel, 0.035, 5);
  for (const x of [-0.4, 0, 0.4]) addCone(cl, [x, 0.88, 2.2], [0, -1, 0], 0.15, 0.05, C.chrome, 6);
  // luffing rams: barrel on the chassis, chrome rod on the conveyor
  for (const sx of [-1, 1]) {
    const pm = cv3(sx * 0.62, -0.25, 5.8);
    addBox(rs, 0.4, 0.4, 0.4, sx * 0.62, 2.35, 3.5, C.frame);
    addRam(rs, conv.solid, [sx * 0.62, 2.35, 3.5], pm, C.frame, C.chrome, 0.12, 0.07);
  }
  addAxleX(rs, 0.12, 1.6, 8, 0, T0[1], T0[2], C.steel);                                                // tail pivot pin
  flush(cl, conv, Tcv); flushG(cg, conv, Tcv); flush(tl, tip, Tcv); flushG(tg2, tip, Tcv);

  // stockpile: 35 degree cone, graded colours, scattered ballast
  if (p.stockpile) {
    const Hp = clamp(head[1] - 1.6, 1.2, 4.6), Rp = Hp / Math.tan(rad(35)), S = pile.solid, rnd = mulberry32(41);
    const rAt = (y) => Rp * (1 - y / Hp);
    const bands = [[0, 0.34, lerpHex(C.rock, C.sand, 0.15)], [0.34, 0.68, C.rock], [0.68, 1.0, lerpHex(C.rock, C.sand, 0.35)]];
    for (const [a, b, hex] of bands) addLathe(S, [[rAt(a * Hp) , a * Hp], [rAt(b * Hp), b * Hp]], 22, 0, 0, 0, 0, 0, 0, hex);
    addLathe(S, [[Rp * 1.12, 0], [Rp, 0.18]], 22, 0, 0, 0, 0, 0, 0, lerpHex(C.sand, C.rock, 0.4));                           // fines spilled around the toe
    const stone = lerp(0.1, 0.32, gap);
    for (let i = 0; i < 70; i++) {
      const y = rnd() * Hp * 0.92, a = rnd() * Math.PI * 2, r = rAt(y) * 0.98, k = 1 - y / Hp * 0.55;
      addBlob(S, stone * (0.6 + rnd() * 0.8) * k, 0, Math.cos(a) * r, Math.max(y + stone * 0.2, stone * 0.5), Math.sin(a) * r, lerpHex(C.rock, C.sand, rnd() * 0.5), 1.2, 0.75, 1.1);
    }
    for (let i = 0; i < 14; i++) { const a = rnd() * Math.PI * 2, r = Rp * (1.0 + rnd() * 0.18); { const br = stone * (0.8 + rnd() * 0.9); addBlob(S, br, 0, Math.cos(a) * r, br * 0.55, Math.sin(a) * r, C.rock, 1.2, 0.7, 1.1); } }
    for (const q of S) q.g.translate(0, 0, pile.pivot.z);
  }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Crawler jaw crusher',
  settings: {
    unitNumber: unitNumber('JC-07', 'on its engine and its tank'),
    hopperSideExtensions: { type: 'range', default: 0.5, min: 0, max: 1, step: 0.05, label: 'Hopper sides out', affects: 'geometry', describe: 'Folded up for the road (0) or spread for a wide bucket (1).' },
    jawGapSetting: { type: 'range', default: 0.4, min: 0, max: 1, step: 0.05, label: 'Jaws apart', affects: 'geometry', describe: 'Close together for fine stones (0), wide for coarse ones (1).' },
    conveyorAngle: { type: 'range', default: 22, min: 10, max: 28, step: 1, label: 'Belt raised by', affects: 'geometry', describe: 'How steeply its belt climbs.', unit: '°' },
    stockpile: { type: 'toggle', default: true, label: 'Heap of stones', affects: 'geometry', describe: 'The heap of crushed stone under the end of its belt.' },
    trackMudBuildup: { type: 'range', default: 0.2, min: 0, max: 1, step: 0.05, label: 'Mud', affects: 'geometry', describe: 'How much mud is caked on its tracks.' },
  },
  rig: {
    jaw: { axis: 'x', range: [-2, 2], driver: 'sweep', gain: 2.2, nodes: ['swingJaw'], describe: 'The jaw bites.' },
    flywheels: { axis: 'x', range: [0, 360], driver: 'spin', gain: 7.2, nodes: ['flywheelL', 'flywheelR'], describe: 'Its flywheels turn.' },
    grizzly: { axis: 'x', range: [-0.6, 0.6], driver: 'sweep', gain: 7, describe: 'The grid that feeds the jaws shakes.' },
    conveyor: { axis: 'x', range: [-12, 6], describe: 'Its belt goes up (less) and down (more).' },
    conveyorTip: { axis: 'x', range: [0, 45], describe: 'The end of the belt folds down for the road.' },
    hopperSides: { axis: 'z', range: [0, 42], nodes: ['wingL', 'wingR'], ratio: { wingL: -1 }, describe: 'The sides of the hopper spread.' },
  },
  build,
});
