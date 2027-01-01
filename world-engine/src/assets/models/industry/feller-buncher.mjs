/*
 * A machine that holds a tree, saws it off with a disc and lays it down, then the next, until it has a bunch. Its cab stays
 * level when its tracks stand on a slope.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCab, addCone, addCrawlerTrack, addCrown, addCylinder, addExhaust,
  addGrating, addHazard, addHose, addLamp, addLog, addPrism, addProfileX, addProfileY, addProfileZ, addRail,
  addRam, addText, addWire, box, lerp, lerpHex, makeNode, mulberry32, rad, unitNumber, xf, industrial } from './kit.mjs';

const shiftNode = (n, dx, dy, dz) => {
  for (const q of n.solid) q.g.translate(dx, dy, dz);
  for (const q of n.glass) q.g.translate(dx, dy, dz);
  n.pivot.x += dx; n.pivot.y += dy; n.pivot.z += dz;
  for (const k of n.kids) shiftNode(k, dx, dy, dz);
};

function build(p, C) {
  const ext = p.boomExtension, tilt = p.tiltAngle, th = rad(tilt);
  const nTrunk = p.heldTrunkCount;

  // main dimensions (metres)
  const R = 0.72, Lc = 3.3, TW = 0.8, TX = 1.5;                         // tracks: 1.44 m tall, 4.7 m long, 0.8 m shoes
  const Q0 = [0, 2.1, 0], FY = 2.57;                                    // levelling pin, house floor top
  const B0 = [0, 3.0, 1.8], Lb = 4.3, Ls = 3.5;
  const beta = rad(lerp(64, 26, ext)), delta = rad(lerp(-80, -49, ext));
  const cb = [Math.sin(beta), Math.cos(beta)], nb = [Math.cos(beta), -Math.sin(beta)];       // boom chord / normal in (y, z)
  const cs = [Math.sin(delta), Math.cos(delta)], ns = [Math.cos(delta), -Math.sin(delta)];   // stick chord / normal in (y, z)
  const E = [0, B0[1] + Lb * cb[0], B0[2] + Lb * cb[1]];
  const H0 = [0, E[1] + Ls * cs[0], E[2] + Ls * cs[1]];
  const pb = (u, v, x = 0) => [x, B0[1] + cb[0] * u + nb[0] * v, B0[2] + cb[1] * u + nb[1] * v];
  const ps = (u, v, x = 0) => [x, E[1] + cs[0] * u + ns[0] * v, E[2] + cs[1] * u + ns[1] * v];
  const hp = (x, y, z) => [H0[0] + x, H0[1] + y, H0[2] + z];

  const root = makeNode('root');
  const trackL = makeNode('trackL', [TX, R, 0], root);
  const trackR = makeNode('trackR', [-TX, R, 0], root);
  const lvl = makeNode('levelBase', Q0, root);
  const boom = makeNode('boom', B0, lvl);
  const stick = makeNode('stick', E, boom);
  const head = makeNode('head', H0, stick);
  const saw = makeNode('sawBlade', hp(0, -1.92, -0.05), head);
  const armL = makeNode('armL', hp(0.62, -1.12, 0.38), head);
  const armR = makeNode('armR', hp(-0.62, -1.12, 0.38), head);
  const trees = makeNode('heldTrees', H0, head);
  const slope = makeNode('slope', [0, 0, 0], root);

  // tracks + carrier
  for (const [node, sx] of [[trackL, 1], [trackR, -1]]) {
    addCrawlerTrack(node.solid, { x: sx * TX, w: TW, Lc, R, side: sx, thick: 0.15, pitch: 0.4, shoe: C.dark, cleat: C.frame, frame: C.frame, roller: C.frame, hub: C.steel, dark: C.dark, mud: p.trackMudBuildup, mudHex: C.earth, seed: sx > 0 ? 5 : 17 });
  }
  const rs = root.solid;
  addProfileX(rs, [[-2.3, 1.05], [-1.5, 0.8], [1.5, 0.8], [2.3, 1.05], [2.3, 1.55], [-2.3, 1.55]], 2.2, 0, C.frame);   // high-clearance carbody with belly skid
  addBox(rs, 2.5, 0.3, 3.4, 0, 1.7, 0, C.frame);                                                                       // cradle bed
  for (const sz of [-1.7, 1.7]) addBox(rs, 1.5, 0.7, 0.3, 0, 2.1, sz, C.frame);                                         // pin pedestals
  addCylinder(rs, 0.16, 0.16, 4.1, 14, 0, Q0[1], 0, Math.PI / 2, 0, 0, C.steel);                                        // levelling pin (axis Z)
  for (const sx of [-1, 1]) {
    addBox(rs, 0.3, 0.3, 0.4, sx * 1.35, 1.8, 0.4, C.frame);                                                             // levelling ram brackets
    for (const z of [-2.0, 2.0]) addBox(rs, 0.5, 0.35, 0.5, sx * 1.12, 1.45, z, C.dark);                                  // carbody-to-track pads
  }
  addHazard(rs, 2.0, 0.4, xf(0, 1.25, -2.34, Math.PI), C.hazard, C.hazardDark, 0.22);                                   // rear carbody chevrons

  // levelling house
  const S = lvl.solid, G = lvl.glass;
  addBox(S, 3.5, 0.14, 4.9, 0, FY - 0.07, -0.25, C.frame);                                                              // floor plate
  for (const sz of [-1.25, 1.25]) addBox(S, 0.9, 0.55, 0.3, 0, 2.3, sz, C.frame);                                        // pillow blocks on the pin
  for (const sx of [-1, 1]) addBox(S, 0.3, 0.3, 0.4, sx * 1.75, 2.3, 0.4, C.frame);                                      // ram lugs under the floor
  // engine hood (side profile extruded across the house)
  addProfileX(S, [[-2.7, FY], [-0.8, FY], [-0.8, 3.9], [-1.3, 4.15], [-2.45, 4.15], [-2.7, 3.8]], 3.3, 0, C.body);
  addBox(S, 3.5, 0.6, 0.3, 0, 2.87, -2.75, C.frame);                                                                     // rear counterweight
  addHazard(S, 3.0, 0.5, xf(0, 2.87, -2.92, Math.PI), C.hazard, C.hazardDark, 0.26);
  addBox(S, 2.2, 0.8, 0.05, 0, 3.55, -2.72, C.dark);                                                                     // radiator grille
  for (let k = 0; k < 6; k++) addBox(S, 2.1, 0.03, 0.06, 0, 3.25 + k * 0.12, -2.76, C.frame);
  for (let k = 0; k < 5; k++) addBox(S, 2.4, 0.05, 0.1, 0, 4.17, -1.4 - k * 0.2, C.frame);                                // roof louvres
  addExhaust(S, 1.25, 4.15, -2.0, 1.5, 0.12, C.dark, C.rust, C.heat);
  addCylinder(S, 0.11, 0.11, 0.7, 10, 0.6, 4.5, -1.1, 0, 0, 0, C.steel);                                                 // air pre-cleaner
  addCylinder(S, 0.15, 0.15, 0.08, 10, 0.6, 4.88, -1.1, 0, 0, 0, C.dark);
  addText(S, p.unitNumber, 0.45, 0, 0, C.white, 0.04, xf(1.68, 3.3, -1.75, Math.PI / 2));
  addText(S, p.unitNumber, 0.45, 0, 0, C.white, 0.04, xf(-1.68, 3.3, -1.75, -Math.PI / 2));
  // right-hand hydraulic tank, service platform and valve bank
  addBox(S, 1.3, 1.0, 1.6, -1.05, FY + 0.5, 0.3, C.body);
  addBox(S, 1.34, 0.08, 1.64, -1.05, FY + 1.02, 0.3, C.frame);
  addBox(S, 0.04, 0.6, 0.2, -1.71, FY + 0.55, 0.9, C.dark);                                                              // oil-level sight window frame
  G.push({ g: box(0.02, 0.5, 0.12, -1.73, FY + 0.55, 0.9), c: C.glass });
  addCylinder(S, 0.1, 0.1, 0.1, 8, -1.3, FY + 1.1, 0.0, 0, 0, 0, C.dark);
  addGrating(S, 1.1, 1.3, xf(-1.05, FY + 1.1, 0.3), C.dark, C.steel, 0.1, C.hazard);
  addRail(S, [[-1.65, FY + 1.06, -0.45], [-1.65, FY + 1.06, 1.05], [-0.45, FY + 1.06, 1.05]], C.hazard, { kick: 0 });
  addBox(S, 0.8, 0.5, 0.5, -0.65, FY + 0.25, 1.6, C.frame);                                                               // main valve bank
  for (let k = 0; k < 4; k++) addAxleX(S, 0.045, 0.1, 6, -0.65 + (k - 1.5) * 0.17, FY + 0.5, 1.88, C.brass);               // brass hex plugs
  // boom pedestal and pivot clevis
  addBox(S, 1.3, 0.45, 0.9, 0, FY + 0.22, 1.7, C.frame);
  for (const sx of [-1, 1]) addBox(S, 0.12, 0.85, 0.7, sx * 0.34, B0[1], B0[2], C.frame);
  addAxleX(S, 0.12, 0.9, 12, 0, B0[1], B0[2], C.steel);
  // left-hand hollow guarded cab with a walkway to its doorway
  addCab(S, G, { cx: 1.0, cz: 0.2, fy: FY, w: 1.4, d: 1.7, h: 2.0, grille: true, doorX: 1.0, hex: C });
  G.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(1.0, 4.85, -0.2), c: C.beacon });
  addCylinder(S, 0.14, 0.14, 0.05, 8, 1.0, 4.74, -0.2, 0, 0, 0, C.dark);
  for (const sx of [-1, 1]) addLamp(S, G, 1.0 + sx * 0.5, 4.74, 1.0, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.25);
  for (let k = 0; k < 3; k++) addBox(S, 0.5, 0.05, 0.36, 2.0, FY - 0.2 - k * 0.37, -0.25, C.dark);                         // boarding steps
  for (const z of [-0.45, -0.05]) addWire(S, [1.85, FY, z], [2.2, FY - 1.1, z], C.frame, 0.03, 5);
  addRail(S, [[1.78, FY, -0.8], [1.78, FY, 1.1]], C.hazard, { kick: 0, h: 0.8 });

  // boom (curved box girder) with hoses + rams
  const topB = (u) => 4 * 0.55 * u * (Lb - u) / (Lb * Lb);
  const thB = (u) => lerp(0.62, 0.42, u / Lb);
  {
    const bs = [], ts = [];
    for (let i = 0; i <= 12; i++) { const u = Lb * i / 12; bs.push([u, topB(u) - thB(u) / 2]); ts.push([u, topB(u) + thB(u) / 2]); }
    const mapB = (x0) => (u, v, w) => [x0 + w, B0[1] + cb[0] * u + nb[0] * v, B0[2] + cb[1] * u + nb[1] * v];
    addPrism(boom.solid, [...bs, ...ts.slice().reverse()], 0.46, C.body, mapB(-0.23));
    const d0 = 0.9, d1 = 3.4, ds = [], dt = [];
    for (let i = 0; i <= 8; i++) { const u = lerp(d0, d1, i / 8); ds.push([u, topB(u) - thB(u) / 2 - 0.03]); dt.push([u, topB(u) + thB(u) / 2 + 0.03]); }
    for (const sx of [-1, 1]) addPrism(boom.solid, [...ds, ...dt.slice().reverse()], 0.04, C.accent, mapB(sx > 0 ? 0.23 : -0.27));
    addAxleX(boom.solid, 0.22, 0.5, 14, 0, B0[1], B0[2], C.frame);
    addAxleX(boom.solid, 0.22, 0.5, 14, 0, E[1], E[2], C.frame);
    addAxleX(boom.solid, 0.1, 0.9, 10, 0, E[1], E[2], C.steel);
    // lift rams: barrel on the pedestal, chrome rod to lugs under the boom
    const vb = topB(1.5) - thB(1.5) / 2;
    for (const sx of [-1, 1]) {
      addBeam(boom.solid, pb(1.5, vb, sx * 0.3), pb(1.5, vb - 0.3, sx * 0.3), 0.1, 0.12, C.frame, [0, 0, 1]);
      addRam(lvl.solid, boom.solid, [sx * 0.55, FY + 0.2, 1.3], pb(1.5, vb - 0.3, sx * 0.3), C.frame, C.chrome, 0.12, 0.07);
    }
    // stick ram: barrel on a post above the boom, rod to the stick's rear lug
    const vt = topB(2.0) + thB(2.0) / 2;
    addBeam(boom.solid, pb(2.0, vt, 0), pb(2.0, vt + 0.32, 0), 0.22, 0.22, C.frame, [0, 0, 1]);
    for (const sx of [-1, 1]) addBeam(stick.solid, ps(0.2, 0.05, sx * 0.13), ps(-0.15, 0.55, sx * 0.13), 0.06, 0.16, C.frame);
    addRam(boom.solid, stick.solid, pb(2.0, vt + 0.32, 0), ps(-0.15, 0.55, 0), C.frame, C.chrome, 0.15, 0.085);
    // hose bundles with clamps and brass hex fittings
    for (const x of [-0.33, -0.39]) {
      addHose(boom.solid, [pb(0.35, 0.28, x), pb(1.4, topB(1.4) + 0.2, x), pb(2.6, topB(2.6) + 0.18, x), pb(Lb - 0.9, topB(Lb - 0.9) + 0.14, x), pb(Lb - 0.45, topB(Lb - 0.45) + 0.08, x)], 0.045, C.rubber, C.steel, C.brass, 1.0);
    }
    addBox(boom.solid, 0.16, 0.2, 0.34, -0.36, 0, 0, C.frame);
    const m0 = pb(0.2, 0.3, -0.36), m1 = pb(Lb - 0.35, topB(Lb - 0.35) + 0.04, -0.36);
    addBox(boom.solid, 0.18, 0.18, 0.18, m0[0], m0[1], m0[2], C.frame); addBox(boom.solid, 0.2, 0.2, 0.2, m1[0], m1[1], m1[2], C.frame);
    for (const m of [m0, m1]) for (let k = 0; k < 2; k++) addAxleX(boom.solid, 0.035, 0.08, 6, m[0] - 0.13, m[1] + (k - 0.5) * 0.08, m[2], C.brass);
    // coiled service loops from the house manifold to the boom base
    for (const x of [-0.33, -0.39]) addHose(lvl.solid, [[-0.62 + (x + 0.33) * 0.5, FY + 0.5, 1.9], [-0.55, FY + 1.0, 2.15], [-0.5, FY + 1.1, 1.95], m0], 0.045, C.rubber, C.steel, C.brass, 0.8);
    const lamp = pb(Lb - 1.2, topB(Lb - 1.2) + thB(Lb - 1.2) / 2 + 0.18, 0);
    addLamp(boom.solid, boom.glass, lamp[0], lamp[1], lamp[2], 0.3, 0.2, 0.2, 0, C.frame, C.light, -(beta - rad(5)));
  }

  // stick
  {
    const prof = [[-0.1, -0.28], [1.0, -0.35], [1.8, -0.3], [Ls, -0.2], [Ls, 0.2], [1.8, 0.31], [1.0, 0.36], [-0.1, 0.28]];
    addPrism(stick.solid, prof, 0.4, C.body, (u, v, w) => [-0.2 + w, E[1] + cs[0] * u + ns[0] * v, E[2] + cs[1] * u + ns[1] * v]);
    for (const sx of [-1, 1]) addPrism(stick.solid, [[0.5, -0.32], [2.9, -0.24], [2.9, 0.24], [0.5, 0.33]], 0.04, C.accent, (u, v, w) => [(sx > 0 ? 0.2 : -0.24) + w, E[1] + cs[0] * u + ns[0] * v, E[2] + cs[1] * u + ns[1] * v]);
    addAxleX(stick.solid, 0.18, 0.55, 12, H0[0], H0[1], H0[2], C.frame);
    addAxleX(stick.solid, 0.09, 0.8, 10, H0[0], H0[1], H0[2], C.steel);
    // tilt ram: barrel on a post atop the stick, rod to the head's rear lug
    const a = ps(1.5, 0.36, 0), post = ps(1.5, 0.62, 0);
    addBeam(stick.solid, a, post, 0.2, 0.2, C.frame, [0, 0, 1]);
    addRam(stick.solid, head.solid, post, hp(0, -0.3, -0.45), C.frame, C.chrome, 0.1, 0.06);
    // hoses along the stick to the head manifold
    for (const x of [-0.29, -0.35]) {
      addHose(stick.solid, [ps(0.3, 0.14, x), ps(1.2, 0.17, x), ps(2.3, 0.1, x), ps(Ls - 0.5, 0.0, x), ps(Ls - 0.15, -0.1, x)], 0.04, C.rubber, C.steel, C.brass, 0.9);
      addHose(head.solid, [ps(Ls - 0.15, -0.1, x), hp(x - 0.04, -0.12, 0.0), hp(x * 0.9, -0.35, -0.12), hp(x * 0.6, -0.5, -0.32)], 0.04, C.rubber, C.steel, C.brass, 0.5);
    }
  }

  // felling head
  {
    const h = head.solid;
    addBox(h, 0.7, 0.5, 0.4, 0, H0[1] - 0.3, H0[2] - 0.1, C.frame);                                                       // rotator / hanger housing
    addBox(h, 1.2, 1.4, 0.18, 0, H0[1] - 1.25, H0[2] - 0.31, C.body);                                                      // back plate
    for (const sx of [-1, 1]) {
      const cheek = [[-0.4, -0.55], [0.3, -0.55], [0.55, -0.85], [0.55, -1.75], [0.3, -1.98], [-0.4, -1.98]].map(([z, y]) => [H0[2] + z, H0[1] + y]);
      addProfileX(h, cheek, 0.12, sx * 0.55, C.body);
      addBox(h, 0.03, 1.1, 0.55, sx * 0.475, H0[1] - 1.3, H0[2] + 0.1, C.wear);                                            // scoured silver wear plate
      for (let k = 0; k < 4; k++) addBox(h, 0.04, 0.025, 0.5, sx * 0.475, H0[1] - 0.95 - k * 0.22, H0[2] + 0.1, C.frame);    // deep parallel gouges
    }
    addBox(h, 1.22, 0.1, 0.8, 0, H0[1] - 0.55, H0[2] - 0.0, C.body);
    addBox(h, 1.0, 1.0, 0.03, 0, H0[1] - 1.3, H0[2] - 0.215, C.wear);
    for (let k = 0; k < 4; k++) addBox(h, 1.0, 0.025, 0.04, 0, H0[1] - 0.95 - k * 0.22, H0[2] - 0.205, C.frame);
    addBox(h, 1.1, 0.12, 0.6, 0, H0[1] - 1.82, H0[2] - 0.0, C.frame);                                                      // saw housing
    addBox(h, 1.1, 0.06, 0.6, 0, H0[1] - 2.03, H0[2] - 0.0, C.frame);
    addCylinder(h, 0.13, 0.13, 0.55, 12, 0, H0[1] - 1.5, H0[2] - 0.05, 0, 0, 0, C.dark);                                  // saw motor
    addCylinder(h, 0.15, 0.15, 0.06, 12, 0, H0[1] - 1.22, H0[2] - 0.05, 0, 0, 0, C.steel);
    // manifold block with brass hex plugs
    addBox(h, 0.34, 0.2, 0.3, -0.3, H0[1] - 0.55, H0[2] - 0.4, C.frame);
    for (let k = 0; k < 3; k++) addAxleX(h, 0.035, 0.08, 6, -0.49, H0[1] - 0.55 + (k - 1) * 0.06, H0[2] - 0.4, C.brass);
    addHose(h, [hp(-0.3, -0.62, -0.4), hp(-0.45, -0.9, -0.5), hp(-0.2, -1.25, -0.42), hp(-0.06, -1.42, -0.2)], 0.035, C.rubber, C.steel, C.brass, 0.6);   // to the saw motor
    // disc saw: sawtooth blade with tungsten carbide tips
    const sc = hp(0, -1.92, -0.05), N = 24, Rr = 0.66, Rt = 0.72, pts = [];
    for (let i = 0; i < N; i++) {
      const a0 = i / N * Math.PI * 2, da = Math.PI * 2 / N;
      pts.push([sc[0] + Math.cos(a0) * Rr, sc[2] + Math.sin(a0) * Rr], [sc[0] + Math.cos(a0 + da * 0.35) * Rt, sc[2] + Math.sin(a0 + da * 0.35) * Rt], [sc[0] + Math.cos(a0 + da * 0.7) * Rr, sc[2] + Math.sin(a0 + da * 0.7) * Rr]);
    }
    addProfileY(saw.solid, pts, 0.04, sc[1] - 0.02, C.steel);
    addCylinder(saw.solid, 0.16, 0.16, 0.08, 12, sc[0], sc[1], sc[2], 0, 0, 0, C.dark);
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2 + Math.PI * 2 / N * 0.35, g = box(0.05, 0.055, 0.07, 0, 0, 0);
      g.rotateY(-a); g.translate(sc[0] + Math.cos(a) * (Rt - 0.02), sc[1], sc[2] + Math.sin(a) * (Rt - 0.02));
      saw.solid.push({ g, c: C.wear });
    }
  }

  // ---- accumulator arms: two curved arms per side that spiral in around the trunk; opening baked from the held-trunk count
  const openDeg = nTrunk === 0 ? 38 : nTrunk === 3 ? 15 : 0;
  for (const [node, sx] of [[armL, 1], [armR, -1]]) {
    const pv = node.pivot, op = rad(openDeg) * sx;
    const rot2 = ([x, z]) => [pv.x + (x - pv.x) * Math.cos(op) + (z - pv.z) * Math.sin(op), pv.z - (x - pv.x) * Math.sin(op) + (z - pv.z) * Math.cos(op)];
    const path = [], n = 9, ph0 = Math.atan2(-0.24, 0.62), hw = 0.075;
    for (let i = 0; i <= n; i++) {
      const s = i / n, ph = lerp(ph0, Math.PI / 2, s), rr = lerp(0.66, 0.28, s);
      const lx = -0.62 + Math.cos(ph) * rr, lz = 0.24 + Math.sin(ph) * rr;        // relative to the left hinge (x>0 side)
      path.push({ x: pv.x + sx * lx, z: pv.z + lz, nx: sx * Math.cos(ph), nz: Math.sin(ph) });
    }
    const outer = path.map(q => rot2([q.x + q.nx * hw * -1, q.z + q.nz * hw * -1]));
    const inner = path.map(q => rot2([q.x + q.nx * hw, q.z + q.nz * hw]));
    const poly = [...outer, ...inner.slice().reverse()];
    for (const yc of [-0.82, -1.42]) {
      addProfileY(node.solid, poly, 0.28, H0[1] + yc - 0.14, C.body);
      for (let k = 0; k < 3; k++) {                                              // gripping teeth on the inside edge, pointing at the trunk
        const q = path[3 + k * 2], a = rot2([q.x + q.nx * hw, q.z + q.nz * hw]), b = rot2([q.x, q.z]);
        addCone(node.solid, [a[0], H0[1] + yc, a[1]], [a[0] - b[0], 0, a[1] - b[1]], 0.1, 0.035, C.wear, 4);
      }
    }
    const tip = rot2([path[n].x, path[n].z]);
    addBox(node.solid, 0.12, 0.9, 0.05, tip[0] - sx * 0.0, H0[1] - 1.12, tip[1] + 0.07, C.rubber);                // rubber-faced tip link
    addCylinder(node.solid, 0.075, 0.075, 1.0, 10, pv.x, H0[1] - 1.12, pv.z, 0, 0, 0, C.steel);                    // hinge post
    // ram from the cheek to the arm
    const q = path[3], lug = rot2([q.x - q.nx * hw * 1.0, q.z - q.nz * hw * 1.0]);
    addBeam(node.solid, [lug[0], H0[1] - 1.12, lug[1]], [lug[0] + sx * 0.04, H0[1] - 1.12, lug[1] - 0.02], 0.08, 0.14, C.frame);
    addRam(head.solid, node.solid, [sx * 0.68, H0[1] - 1.12, H0[2] - 0.12], [lug[0], H0[1] - 1.12, lug[1]], C.frame, C.chrome, 0.08, 0.05);
  }

  // ---- held trees: cut trunks standing in the throat, with bark stubs and a spruce crown
  if (nTrunk > 0) {
    const spots = nTrunk === 1 ? [[0, 0.62, 0.19, 6.2]] : [[-0.34, 0.58, 0.15, 5.6], [0, 0.62, 0.16, 6.4], [0.34, 0.58, 0.15, 5.2]];
    spots.forEach(([x, z, r, len], i) => {
      const y0 = H0[1] - 1.88;
      addLog(trees.solid, { p0: [H0[0] + x, y0, H0[2] + z], p1: [H0[0] + x, y0 + len, H0[2] + z], r0: r, r1: 0.06, bark: C.bark, wood: C.timber, seed: 11 + i, stubs: 6, rough: 0.08, capB: false });
      addCrown(trees.solid, H0[0] + x, y0 + len * 0.4, H0[2] + z, len * 0.6, nTrunk === 1 ? 0.85 : 0.65, C.foliage, 4, 8);
    });
  }

  // slope: tilt the carrier, counter-rotate the levelling base
  if (Math.abs(tilt) > 0.4) {
    const sgn = th > 0 ? 1 : -1, xc = -sgn * (TX + TW / 2), tn = Math.tan(Math.abs(th)), yP = 0.15 + 1.3 * tn;
    const Mc = xf(0, yP, 0), M2 = xf(xc, 0, 0), M3 = xf(0, 0, 0, 0, 0, th), M4 = xf(-xc, 0, 0);
    M2.multiply(M3); M2.multiply(M4); Mc.multiply(M2);
    for (const n of [root, trackL, trackR]) { for (const q of n.solid) q.g.applyMatrix4(Mc); n.pivot.applyMatrix4(Mc); }
    const q0 = new THREE.Vector3(Q0[0], Q0[1], Q0[2]).applyMatrix4(Mc);
    const dx = q0.x - Q0[0], dy = q0.y - Q0[1], dz = q0.z - Q0[2];
    // the root pivot is the model origin; undo the shift on the root only (its kids are shifted individually)
    root.pivot.set(0, 0, 0);
    shiftNode(lvl, dx, dy, dz);
    for (const sxn of [-1, 1]) {                                                                                    // levelling rams drawn in final world space
      const a = new THREE.Vector3(sxn * 1.35, 1.8, 0.4).applyMatrix4(Mc), b = [sxn * 1.75 + dx, 2.3 + dy, 0.4 + dz];
      addRam(root.solid, lvl.solid, [a.x, a.y, a.z], b, C.frame, C.chrome, 0.1, 0.06);
    }
    if (p.slopePad) {
      const xmin = sgn > 0 ? xc - 1.3 : -xc - 1.3, xmax = sgn > 0 ? -xc + 1.3 : xc + 1.3;
      const top = (x) => 0.15 + (sgn > 0 ? (x - xmin) : (xmax - x)) * tn;
      const zc = 0.0, D = 7.2;
      addProfileZ(slope.solid, [[xmin, 0], [xmax, 0], [xmax, top(xmax)], [xmin, top(xmin)]], D, zc, C.earth);
      const rnd = mulberry32(77);
      for (let i = 0; i < 9; i++) { const x = lerp(xmin + 0.4, xmax - 0.4, rnd()); addBlob(slope.solid, 0.18 + rnd() * 0.2, 0, x, top(x) + 0.05, (rnd() - 0.5) * (D - 1.0), lerpHex(C.rock, C.earth, rnd() * 0.5), 1.3, 0.6, 1.1); }
    }
  } else {
    for (const sxn of [-1, 1]) addRam(root.solid, lvl.solid, [sxn * 1.35, 1.8, 0.4], [sxn * 1.75, 2.3, 0.4], C.frame, C.chrome, 0.1, 0.06);
  }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Feller buncher',
  settings: {
    unitNumber: unitNumber('FB-31', 'on both sides of its hood'),
    heldTrunkCount: { type: 'choice', default: 1, label: 'Trees it holds', affects: 'geometry', options: [0, 1, 3], describe: 'None, one, or a bunch of three.' },
    boomExtension: { type: 'range', default: 0.8, min: 0, max: 1, step: 0.05, label: 'Reach', affects: 'geometry', describe: 'Close to the cab (0), or right out to a stump (1).' },
    tiltAngle: { type: 'range', default: 0, min: -20, max: 20, step: 1, label: 'Slope under it', affects: 'geometry', describe: 'How far its tracks lean; the cab stays level.', unit: '°' },
    slopePad: { type: 'toggle', default: true, label: 'Show the slope', affects: 'geometry', describe: 'The wedge of earth under its tracks when they lean.', when: (p) => p.tiltAngle !== 0 },
    trackMudBuildup: { type: 'range', default: 0.25, min: 0, max: 1, step: 0.05, label: 'Mud', affects: 'geometry', describe: 'How much mud is caked on its tracks.' },
  },
  rig: {
    cabTilt: { axis: 'z', range: [-20, 20], nodes: ['levelBase'], describe: 'Its cab leans against its tracks.' },
    boom: { axis: 'x', range: [-25, 25], describe: 'Its boom goes up (less) and down (more).' },
    stick: { axis: 'x', range: [-35, 35], describe: 'Its stick goes out and in.' },
    head: { axis: 'x', range: [-25, 25], describe: 'The head with the saw tilts.' },
    saw: { axis: 'y', range: [0, 360], driver: 'spin', gain: 9, nodes: ['sawBlade'], describe: 'The saw turns.' },
    arms: { axis: 'y', range: [-10, 45], nodes: ['armL', 'armR'], ratio: { armR: -1 }, describe: 'The arms that hold the trees open.' },
  },
  build,
});
