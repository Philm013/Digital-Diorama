/*
 * A line for logs: rollers push each one through a ring of turning arms that peel off its bark, and a drum behind it cuts
 * it into chips, which a blower throws out of a stack.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCab, addCone, addCylinder, addGrating, addHazard, addHose, addLamp,
  addLathe, addLog, addPanel, addProfileX, addRail, addRam, addRingPrism, addSweep, addText, addWire, lerp,
  lerpHex, makeNode, mulberry32, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const D = p.logDiameterRating;
  const nSec = Math.round(p.infeedLength);

  // main dimensions (metres), all rebuilt from the log rating
  const hb = 1.7;                                             // top of the bed rollers
  const Ra = D / 2 + 0.14, Ro = Ra + 0.85;                    // rotor aperture / housing radius
  const yc = hb + 0.47 * D;                                   // log axis height = ring centre
  const bw = Math.max(0.9, D + 0.5);                          // clear bed width
  const xr = bw / 2 + 0.12;                                   // bed rail centre
  const Rr = 0.13 + 0.05 * D, Rd = Rr + 0.03, Rt = Rd + 0.07 + 0.04 * D;   // roller / spiked drive wheel disc / spike tips
  const SEC = 3.0, zI0 = 1.1, zIend = zI0 + SEC * nSec;
  const zP = 2.5;                                             // pinch wheel station
  const RtP = 0.5 + 0.2 * D, RdP = RtP - 0.13;
  const yP = yc + 0.45 * D + RtP - 0.06;
  const rTip = 0.47 * D + 0.06;                               // peeling arm tips ride just off the log
  const zh = -6.2, Rh = 1.1 + 0.4 * D;                        // chipper drum housing
  const xS = 2.35, zS = zh + 0.85, H = 9.0;                   // blower stack
  const elev = 40 * Math.PI / 180;                            // snout outlet elevation above horizontal
  const SN = { x: xS, y: H, z: zS };
  const PL = { x: xS, y: H + 2.18, z: zS + 1.445 };           // plume origin (snout outlet lip, yaw 0)

  const root = makeNode('root');
  const fw = [0, 1, 2, 3, 4].map(i => makeNode('feedWheel' + (i + 1), [0, hb - Rr, zI0 + SEC * i + 1.25], root));
  const pinch = makeNode('pinchWheels', [0, yP, zP], root);
  const rot = makeNode('debarkRotor', [0, yc, 0], root);
  const trough = makeNode('barkTrough', [-3.0, 0.3, 0], root);
  const aug = makeNode('barkAuger', [-2.7, 0.34, 0], trough);
  const chp = makeNode('chipper', [0, yc, zh], root);
  const snout = makeNode('blowerSnout', [SN.x, SN.y, SN.z], chp);
  const plume = makeNode('exhaustPlume', [PL.x, PL.y, PL.z], snout);
  const flog = makeNode('feedLog', [0, yc, 0], root);
  const deck = makeNode('logDeck', [-(bw / 2 + 3.0), 0, 6.4], root);

  const rs = root.solid, rg = root.glass;
  const circ = (r, n = 28) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; o.push([Math.cos(a) * r, Math.sin(a) * r]); } return o; };

  // roller beds (infeed sections + outfeed)
  const bedFrame = (zA, zB, hazard) => {
    const L = zB - zA, zm = (zA + zB) / 2, yR = hb - Rr - 0.12, yLeg = hb - Rr - 0.42;
    for (const sx of [-1, 1]) {
      addBox(rs, 0.14, 0.3, L, sx * xr, yR, zm, C.accent);                              // channel web
      addBox(rs, 0.3, 0.05, L, sx * (xr + 0.08), yR - 0.15, zm, C.accent);               // bottom flange
      addBox(rs, 0.24, 0.04, L, sx * (xr + 0.05), yR + 0.15, zm, C.accent);              // top flange
      if (hazard) addHazard(rs, Math.min(1.4, L * 0.45), 0.24, xf(sx * (xr + 0.09), yR, zm, sx * Math.PI / 2), C.hazard, C.hazardDark, 0.14);
      for (const z of [zA + 0.35, zB - 0.35]) {
        addBox(rs, 0.16, yLeg, 0.16, sx * xr, yLeg / 2, z, C.frame);                    // legs
        addBox(rs, 0.42, 0.05, 0.42, sx * xr, 0.025, z, C.dark);                         // foot plates
        addAxleX(rs, 0.03, 0.05, 6, sx * (xr + 0.06), 0.05, z + 0.12, C.steel);          // anchor bolts
      }
    }
    for (let z = zA + 0.5; z < zB; z += 1.0) addBox(rs, 2 * xr, 0.1, 0.14, 0, hb - Rr - 0.38, z, C.frame);   // cross ties
    for (const z of [zA + 0.35, zB - 0.35]) addWire(rs, [-xr, 0.35, z], [xr, yLeg - 0.05, z], C.frame, 0.03, 5);    // sway brace
  };
  const idler = (z) => { addAxleX(rs, Rr, bw + 0.1, 10, 0, hb - Rr, z, C.steel); };
  for (let i = 0; i < nSec; i++) {
    const zA = zI0 + SEC * i, zB = zA + SEC;
    bedFrame(zA, zB, true);
    for (let k = 0; k < 6; k++) if (k !== 2) idler(zA + 0.25 + 0.5 * k);                       // k = 2 is the powered station (feedWheel node)
    const S = fw[i].solid, zc = zA + 1.25, yA = hb - Rr;
    addAxleX(S, Rr, bw + 0.1, 10, 0, yA, zc, C.steel);
    for (const sx of [-1, 1]) {
      const x = sx * bw * 0.26;
      addAxleX(S, Rd, 0.2, 12, x, yA, zc, C.frame);
      addAxleX(S, Rd * 0.5, 0.28, 8, x, yA, zc, C.wear);
      for (const row of [-1, 1]) for (let k = 0; k < 9; k++) {
        const a = (k + (row > 0 ? 0.5 : 0)) / 9 * Math.PI * 2;
        addCone(S, [x + row * 0.06, yA + Math.cos(a) * (Rd - 0.02), zc + Math.sin(a) * (Rd - 0.02)], [0, Math.cos(a), Math.sin(a)], Rt - Rd + 0.02, 0.04, C.wear, 4);   // scoured steel spikes
      }
    }
    addAxleX(S, Rr * 1.15, 0.05, 12, xr + 0.19, yA, zc, C.dark);                              // drive sprocket
    addAxleX(S, 0.03, 0.06, 6, xr + 0.15, yA, zc, C.steel);
    addBox(rs, 0.26, 0.3, 0.5, xr + 0.35, yA - 0.1, zc + 0.5, C.accent);                      // drive motor on the rail
    addAxleX(rs, 0.11, 0.38, 10, xr + 0.35, yA - 0.1, zc + 0.5, C.steel);
  }
  // infeed entry: funnel guides, end stop, and a bed-end lamp post
  for (const sx of [-1, 1]) addBeam(rs, [sx * xr, hb + 0.25, zIend - 1.0], [sx * (xr + 0.8), hb + 0.25, zIend + 0.3], 0.07, 0.5, C.accent);
  addHazard(rs, 0.7, 0.3, xf(0, hb - 0.4, zIend + 0.05), C.hazard, C.hazardDark, 0.14);
  // outfeed bed toward the chipper
  const zO0 = -1.1, zO1 = -3.7;
  bedFrame(zO1, zO0, true);
  for (let k = 0; k < 5; k++) idler(zO0 - 0.25 - 0.5 * k);

  // ring debarker housing
  const shellL = 0.9;
  addLathe(rs, [[Ro, -shellL], [Ro, shellL]], 28, 0, yc, 0, Math.PI / 2, 0, 0, C.body);
  for (const z of [-0.55, 0, 0.55]) addLathe(rs, [[Ro, z - 0.12], [Ro + 0.07, z - 0.12], [Ro + 0.07, z + 0.12], [Ro, z + 0.12], [Ro, z - 0.12]], 28, 0, yc, 0, Math.PI / 2, 0, 0, C.frame);
  for (const [z0, sgn] of [[shellL, 1], [-shellL - 0.1, -1]]) {                              // front and rear annular covers with collars
    addRingPrism(rs, circ(Ro, 28), circ(Ra + 0.32, 28), 0.1, C.body, (u, v, w) => [u, yc + v, z0 + w]);
    addLathe(rs, [[Ra + 0.32, sgn * 0.5], [Ra + 0.32, sgn * 1.04], [Ra + 0.42, sgn * 1.04], [Ra + 0.42, sgn * 0.5], [Ra + 0.32, sgn * 0.5]], 24, 0, yc, 0, Math.PI / 2, 0, 0, C.frame);
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; addCylinder(rs, 0.04, 0.04, 0.06, 6, Math.cos(a) * (Ro - 0.1), yc + Math.sin(a) * (Ro - 0.1), z0 + (sgn > 0 ? 0.13 : -0.03), Math.PI / 2, 0, 0, C.steel); }
    for (let k = 0; k < 8; k++) {
      const a = (22.5 + 45 * k) * Math.PI / 180, r1 = Ra + 0.5, r2 = Ro - 0.1, zz = z0 + (sgn > 0 ? 0.16 : -0.06);
      addBeam(rs, [Math.cos(a) * r1, yc + Math.sin(a) * r1, zz], [Math.cos(a) * r2, yc + Math.sin(a) * r2, zz], 0.1, 0.12, C.frame, [0, 0, 1]);
    }
  }
  addText(rs, p.unitNumber, 0.2, 0, 0, C.white, 0.03, xf(0, yc + Ra + 0.32 + (Ro - Ra - 0.32 - 0.2) / 2, shellL + 0.115));
  addHazard(rs, 0.9, 0.22, xf(0, yc - Ro + 0.3, shellL + 0.1), C.hazard, C.hazardDark, 0.13);
  // top inspection lid, lifting lugs
  addBox(rs, 1.0, 0.1, 0.9, 0, yc + Ro + 0.04, 0, C.accent);
  for (const sz of [-1, 1]) { addBox(rs, 0.08, 0.2, 0.08, 0.35, yc + Ro + 0.15, sz * 0.3, C.steel); addBox(rs, 0.08, 0.2, 0.08, -0.35, yc + Ro + 0.15, sz * 0.3, C.steel); addAxleX(rs, 0.06, 0.8, 8, 0, yc + Ro + 0.25, sz * 0.3, C.steel); }
  // base: concrete pads, saddle beams, drop skirt
  for (const sz of [-1, 1]) { addBox(rs, 2 * Ro + 0.9, 0.5, 0.5, 0, 0.25, sz * 0.78, C.concrete); addBox(rs, 2 * Ro + 0.6, 0.22, 0.3, 0, 0.61, sz * 0.78, C.frame); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addProfileX(rs, [[sz * 0.78 - 0.15, 0.7], [sz * 0.78 + 0.15, 0.7], [sz * 0.78 + 0.1, yc - Math.sqrt(1 - 0.62 * 0.62) * Ro + 0.03], [sz * 0.78 - 0.1, yc - Math.sqrt(1 - 0.62 * 0.62) * Ro + 0.03]], 0.06, sx * (Ro * 0.62), C.frame);
  addPanel(rs, [-0.5, 0.75, 0.5], [0.5, 0.75, 0.5], [0.5, 0.52, 0.36], [-0.5, 0.52, 0.36], C.frame, 0.05);
  addPanel(rs, [-0.5, 0.75, -0.5], [0.5, 0.75, -0.5], [0.5, 0.52, -0.36], [-0.5, 0.52, -0.36], C.frame, 0.05);
  for (const sx of [-1, 1]) addBox(rs, 0.05, 0.23, 0.78, sx * 0.5, 0.635, 0, C.frame);
  // rotor drive: motor on a pedestal at the left, belt guard to the housing
  {
    const mx = Ro + 1.25, my = yc - 1.05;
    addBox(rs, 1.3, my - 0.4, 1.7, mx, (my - 0.4) / 2, 0, C.concrete);
    addBox(rs, 1.2, 0.12, 1.6, mx, my - 0.34, 0, C.frame);
    addCylinder(rs, 0.4, 0.4, 1.4, 16, mx, my, 0, Math.PI / 2, 0, 0, C.accent);
    for (let k = 0; k < 7; k++) addCylinder(rs, 0.43, 0.43, 0.04, 16, mx, my, -0.6 + k * 0.2, Math.PI / 2, 0, 0, C.steel);
    addCylinder(rs, 0.34, 0.34, 0.25, 12, mx, my, -0.78, Math.PI / 2, 0, 0, C.dark);
    addBox(rs, 0.35, 0.3, 0.4, mx, my + 0.5, 0.1, C.frame);
    addBox(rs, 1.0 + (mx - Ro), 0.95, 0.5, (Ro + mx) / 2 + 0.2, yc - 0.55, 0, C.accent);
    addHazard(rs, 0.45, 0.6, xf((Ro + mx) / 2 + 0.2, yc - 0.55, 0.26), C.hazard, C.hazardDark, 0.13);
  }
  // dust suppression ring: spray arc in front of the aperture with brass nozzles, risers to the ground manifold
  {
    const rho = Ra + 0.55, zA = 1.35, path = [];
    for (let i = 0; i <= 18; i++) { const a = (-12 + 204 * i / 18) * Math.PI / 180; path.push([Math.cos(a) * rho, yc + Math.sin(a) * rho, zA]); }
    addSweep(rs, path, 0.035, 5, C.steel, true);
    for (let i = 1; i < 18; i += 2) { const a = (-12 + 204 * i / 18) * Math.PI / 180; addCone(rs, [Math.cos(a) * (rho - 0.02), yc + Math.sin(a) * (rho - 0.02), zA], [-Math.cos(a) * 0.5, -Math.sin(a) * 0.5, -0.85], 0.13, 0.04, C.brass, 5); }
    for (const sx of [-1, 1]) {
      const a = (sx > 0 ? -12 : 192) * Math.PI / 180, x = Math.cos(a) * rho, y = yc + Math.sin(a) * rho;
      addWire(rs, [x, y, zA], [x, 0.35, zA], C.steel, 0.035, 6);
      addBox(rs, 0.12, 0.12, 0.12, x, 0.6, zA, C.brass);
      addBox(rs, 0.3, 0.1, 0.3, x, 0.05, zA, C.dark);
    }
  }

  // debarker rotor (peeling arms and teeth)
  {
    const R = rot.solid;
    addLathe(R, [[Ra + 0.05, -0.3], [Ra + 0.5, -0.3], [Ra + 0.5, -0.2], [Ra + 0.05, -0.2], [Ra + 0.05, -0.3]], 26, 0, yc, 0, Math.PI / 2, 0, 0, C.frame);        // back plate
    for (const [r0, r1, hx] of [[Ra + 0.05, Ra + 0.2, C.frame], [Ra + 0.42, Ra + 0.5, C.frame]])                                                            // inner and outer carrier bands
      addLathe(R, [[r0, -0.3], [r1, -0.3], [r1, 0.34], [r0, 0.34], [r0, -0.3]], 26, 0, yc, 0, Math.PI / 2, 0, 0, hx);
    addLathe(R, [[Ra + 0.05, 0.34], [Ra + 0.2, 0.34], [Ra + 0.2, 0.37], [Ra + 0.05, 0.37], [Ra + 0.05, 0.34]], 26, 0, yc, 0, Math.PI / 2, 0, 0, C.wear);   // scoured wear lip
    for (let k = 0; k < 18; k++) {                                                                       // ring of inward scraper teeth
      const a = k / 18 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      addCone(R, [c * (Ra + 0.04), yc + s * (Ra + 0.04), 0.2], [-c, -s, 0], 0.15, 0.05, C.wear, 4);
    }
    for (let k = 0; k < 6; k++) {                                                                        // pivoting peeling arms with wear-plated knife tips
      const th = k * Math.PI / 3, th2 = th + 0.55;
      const P = [Math.cos(th) * (Ra + 0.34), yc + Math.sin(th) * (Ra + 0.34), 0.0], T = [Math.cos(th2) * rTip, yc + Math.sin(th2) * rTip, 0.0];
      addBeam(R, P, T, 0.14, 0.3, C.steel, [0, 0, 1]);
      const u = new THREE.Vector3(T[0] - P[0], T[1] - P[1], 0).normalize();
      addBeam(R, [T[0] - u.x * 0.16, T[1] - u.y * 0.16, 0], [T[0] + u.x * 0.03, T[1] + u.y * 0.03, 0], 0.08, 0.36, C.wear, [0, 0, 1]);
      addCylinder(R, 0.09, 0.09, 0.44, 8, P[0], P[1], 0, Math.PI / 2, 0, 0, C.chrome);
      const tc = th + 0.3;                                                                               // tension cylinder on the ring rim
      addCylinder(R, 0.06, 0.06, 0.34, 8, Math.cos(tc) * (Ra + 0.31), yc + Math.sin(tc) * (Ra + 0.31), 0.05, Math.PI / 2, 0, 0, C.dark);
    }
  }

  // pinch wheel gantry (infeed side)
  {
    const S = pinch.solid;
    addAxleX(S, RdP, 0.5, 14, 0, yP, zP, C.frame);
    addAxleX(S, 0.1, 0.8, 8, 0, yP, zP, C.steel);
    for (const sx of [-1, 1]) addAxleX(S, RdP + 0.02, 0.04, 14, sx * 0.27, yP, zP, C.wear);
    for (const row of [-1, 1]) for (let k = 0; k < 12; k++) {
      const a = (k + (row > 0 ? 0.5 : 0)) / 12 * Math.PI * 2;
      addCone(S, [row * 0.14, yP + Math.cos(a) * (RdP - 0.02), zP + Math.sin(a) * (RdP - 0.02)], [0, Math.cos(a), Math.sin(a)], RtP - RdP + 0.02, 0.055, C.wear, 4);
    }
    const yB = yP + 1.2 + 0.3 * D, zB = zP + 0.95, xg = bw / 2 + 0.4;
    for (const sx of [-1, 1]) {
      addBeam(rs, [sx * 0.26, yP, zP], [sx * 0.26, yB, zB], 0.28, 0.1, C.accent, [1, 0, 0]);          // swing arms
      addAxleX(rs, 0.12, 0.14, 10, sx * 0.26, yP, zP, C.steel);
      const a = [sx * 0.2, yB + 0.5, zB - 1.0], b = [sx * 0.26, lerp(yP, yB, 0.55), lerp(zP, zB, 0.55)];
      addBeam(rs, [sx * 0.2, yB + 0.3, zB], a, 0.1, 0.1, C.frame);
      addRam(rs, rs, a, b, C.accent, C.chrome, 0.07, 0.04);
      addHose(rs, [[sx * 0.35, yB + 0.45, zB - 0.3], [sx * 0.55, yB + 0.1, zB - 0.5], [sx * 0.5, lerp(yB, yP, 0.4), zB - 0.7], [sx * 0.33, lerp(yP, yB, 0.55) + 0.12, lerp(zP, zB, 0.55) - 0.1]], 0.025, C.rubber, C.steel, C.brass, 0.45);
      addBox(rs, 0.22, yB + 0.35, 0.22, sx * xg, (yB + 0.35) / 2, zB, C.frame);                          // portal posts
      addBox(rs, 0.5, 0.05, 0.5, sx * xg, 0.025, zB, C.dark);
      addWire(rs, [sx * xg, 0.4, zB], [sx * (xg - 0.35), yB, zB], C.frame, 0.035, 5);
    }
    addAxleX(rs, 0.07, 1.2, 8, 0, yB, zB, C.chrome);
    addBox(rs, 2 * xg + 0.3, 0.3, 0.3, 0, yB + 0.3, zB, C.frame);
    addBox(rs, 2 * xg + 0.3, 0.06, 0.34, 0, yB + 0.48, zB, C.hazard);
    for (const sx of [-1, 1]) addLamp(rs, rg, sx * 0.55, yB + 0.62, zB + 0.1, 0.28, 0.18, 0.18, 0, C.frame, C.light, 0.35);
    rg.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8).translate(xg, yB + 0.58, zB), c: C.beacon });
    addCylinder(rs, 0.13, 0.13, 0.05, 8, xg, yB + 0.45, zB, 0, 0, 0, C.dark);
  }

  // operator walkway, stair, booth
  {
    const xw0 = bw / 2 + 0.5, xw1 = bw / 2 + 1.3, xwc = (xw0 + xw1) / 2, yW = hb - 0.1;
    const zW0 = zP + 1.35, zW1 = zIend - 0.4, Lw = zW1 - zW0;
    addGrating(rs, xw1 - xw0, Lw, xf(xwc, yW, (zW0 + zW1) / 2), C.dark, C.steel, 0.1, C.hazard);
    addRail(rs, [[xw1, yW, zW0], [xw1, yW, zW1]], C.hazard, { kick: 0.1, h: 1.0 });
    addRail(rs, [[xw0, yW, zW0], [xw0, yW, zW1]], C.hazard, { kick: 0.1, h: 1.0 });
    for (const z of [zW0 + 0.3, (zW0 + zW1) / 2, zW1 - 0.3]) for (const x of [xw0, xw1]) { addBox(rs, 0.12, yW - 0.1, 0.12, x, (yW - 0.1) / 2, z, C.frame); addBox(rs, 0.3, 0.04, 0.3, x, 0.02, z, C.dark); }
    addBeam(rs, [xw0, yW - 0.1, zW0], [xw1, yW - 0.1, zW0], 0.1, 0.1, C.frame);
    // stair down beyond the walkway end
    const xs = xwc, run = 2.6, n = 8;
    for (const sx of [-1, 1]) addBeam(rs, [xs + sx * 0.4, yW - 0.05, zW1], [xs + sx * 0.4, 0.05, zW1 + run], 0.05, 0.22, C.frame);
    for (let k = 1; k <= n; k++) addGrating(rs, 0.76, 0.3, xf(xs, yW - k * (yW - 0.15) / n, zW1 + (k - 0.5) * run / n), C.dark, C.steel, 0, C.dark);
    addRail(rs, [[xs + 0.45, yW, zW1], [xs + 0.45, 0, zW1 + run]], C.hazard, { kick: 0, h: 0.95, gap: 1.0 });
    addRail(rs, [[xs - 0.45, yW, zW1], [xs - 0.45, 0, zW1 + run]], C.hazard, { kick: 0, h: 0.95, gap: 1.0 });
    // operator booth on stilts at the left, windows facing the ring
    const bx = bw / 2 + 2.6, bz = zP + 0.4, fy = 3.4, bd = 1.9;
    const tS = [], tG = [];
    addCab(tS, tG, { cx: 0, cz: 0, fy, w: 1.9, d: bd, h: 2.1, grille: false, doorX: 0, hex: C });
    const M = xf(bx, 0, bz, Math.PI);
    for (const q of tS) { q.g.applyMatrix4(M); rs.push(q); }
    for (const q of tG) { q.g.applyMatrix4(M); rg.push(q); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(rs, 0.18, fy - 0.07, 0.18, bx + sx * 0.9, (fy - 0.07) / 2, bz + sz * 0.9, C.frame);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(rs, 0.4, 0.04, 0.4, bx + sx * 0.9, 0.02, bz + sz * 0.9, C.dark);
    for (const sz of [-1, 1]) { addWire(rs, [bx - 0.9, 0.3, bz + sz * 0.9], [bx + 0.9, fy - 0.3, bz + sz * 0.9], C.frame, 0.035, 5); addWire(rs, [bx + 0.9, 0.3, bz + sz * 0.9], [bx - 0.9, fy - 0.3, bz + sz * 0.9], C.frame, 0.035, 5); }
    addBox(rs, 2.1, 0.12, 0.12, bx, fy - 0.2, bz + bd / 2 + 0.05, C.frame);
    const lz = bz + bd / 2 + 0.6;
    addGrating(rs, 1.2, 1.1, xf(bx, fy + 0.02, lz), C.dark, C.steel, 0.1, C.hazard);
    addRail(rs, [[bx - 0.6, fy + 0.04, lz - 0.5], [bx - 0.6, fy + 0.04, lz + 0.55], [bx - 0.3, fy + 0.04, lz + 0.55]], C.hazard, { kick: 0.1, h: 0.95 });
    addRail(rs, [[bx + 0.6, fy + 0.04, lz - 0.5], [bx + 0.6, fy + 0.04, lz + 0.55], [bx + 0.3, fy + 0.04, lz + 0.55]], C.hazard, { kick: 0.1, h: 0.95 });
    for (const sx of [-1, 1]) addWire(rs, [bx + sx * 0.28, 0, lz + 0.62], [bx + sx * 0.28, fy + 1.0, lz + 0.62], C.hazard, 0.03, 6);
    for (let k = 0; k < 12; k++) addWire(rs, [bx - 0.28, 0.3 + k * 0.28, lz + 0.62], [bx + 0.28, 0.3 + k * 0.28, lz + 0.62], C.steel, 0.022, 5);
    for (const sx of [-1, 1]) addLamp(rs, rg, bx + sx * 0.5, fy + 2.35, bz - 0.95, 0.3, 0.2, 0.2, Math.PI, C.frame, C.light, 0.3);
    rg.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8).translate(bx, fy + 2.5, bz), c: C.beacon });
    // muster point sign and eyewash station on the right-hand side of the infeed
    const mx = -(bw / 2 + 1.25), mz = 2.4;
    addCylinder(rs, 0.04, 0.04, 2.3, 8, mx, 1.15, mz, 0, 0, 0, C.steel);
    addBox(rs, 0.95, 0.7, 0.05, mx, 2.0, mz, C.sign);
    addBox(rs, 0.85, 0.6, 0.02, mx, 2.0, mz + 0.03, C.white);
    addBox(rs, 0.8, 0.55, 0.02, mx, 2.0, mz + 0.045, C.sign);
    addText(rs, 'MUSTER', 0.12, mx, 1.99, C.white, 0.02, xf(0, 0, mz + 0.06));
    addCylinder(rs, 0.07, 0.07, 1.0, 8, mx, 0.5, mz + 1.0, 0, 0, 0, C.sign);
    addLathe(rs, [[0.02, 0], [0.18, 0.05], [0.25, 0.14], [0.2, 0.14], [0.02, 0.06]], 10, mx, 1.0, mz + 1.0, 0, 0, 0, C.steel);
    for (const sx of [-1, 1]) addCone(rs, [mx + sx * 0.1, 1.12, mz + 1.0], [sx * 0.3, 1, 0], 0.12, 0.03, C.sign, 5);
    addBox(rs, 0.4, 0.04, 0.4, mx, 0.02, mz + 1.0, C.dark);
  }

  // bark trough + auger
  {
    const T = trough.solid, x0 = -6.0, x1 = 0.55, Lt = x1 - x0, xm = (x0 + x1) / 2;
    addBox(T, Lt, 0.06, 0.74, xm, 0.15, 0, C.frame);
    for (const sz of [-1, 1]) {
      addBox(T, Lt, 0.36, 0.05, xm, 0.33, sz * 0.345, C.frame);
      addBox(T, Lt, 0.04, 0.12, xm, 0.52, sz * 0.36, C.accent);
      for (const x of [-5.6, -4.2, -2.8, -1.4, 0.2]) addBox(T, 0.1, 0.34, 0.1, x, 0.17, sz * 0.43, C.frame);
      for (const x of [-4.7, -1.9]) addHazard(T, 1.5, 0.28, xf(x, 0.32, sz * 0.375, sz > 0 ? 0 : Math.PI), C.hazard, C.hazardDark, 0.14);
    }
    addBox(T, 0.06, 0.46, 0.74, x1 + 0.03, 0.29, 0, C.frame);
    addBox(T, 0.5, 0.45, 0.5, x1 + 0.4, 0.34, 0, C.accent);                                          // gearbox
    addAxleX(T, 0.22, 0.9, 12, x1 + 1.05, 0.34, 0, C.accent);                                        // motor
    for (let k = 0; k < 4; k++) addAxleX(T, 0.24, 0.04, 12, x1 + 0.75 + k * 0.2, 0.34, 0, C.steel);
    addAxleX(T, 0.16, 0.2, 10, x1 + 1.6, 0.34, 0, C.dark);
    addBox(T, 1.6, 0.06, 0.5, x1 + 0.9, 0.03, 0, C.dark);
    addGrating(T, 1.9, 0.74, xf(-5.05, 0.53, 0), C.dark, C.steel, 0, C.dark);                       // bridging covers, with an open window between
    addGrating(T, 1.2, 0.74, xf(-1.35, 0.53, 0), C.dark, C.steel, 0, C.dark);
    addBeam(T, [x0, 0.16, 0], [x0 - 0.7, 0.03, 0], 0.74, 0.05, C.frame);                              // spill lip
    for (const sz of [-1, 1]) addBox(T, 0.7, 0.2, 0.05, x0 - 0.3, 0.12, sz * 0.345, C.frame);
    addBlob(T, 1.25, 1, -7.3, 0.58, 0.0, C.bark, 1.35, 0.46, 1.1);                                     // bark pile
    addBlob(T, 0.8, 1, -6.4, 0.34, 0.5, lerpHex(C.bark, C.timber, 0.3), 1.2, 0.42, 1.0);
    addBlob(T, 0.6, 0, -8.3, 0.22, -0.4, lerpHex(C.bark, C.timber, 0.5), 1.2, 0.4, 1.0);
    // auger: shaft + twin helical flights
    const A = aug.solid, a0 = -5.8, a1 = 0.45, pitch = 0.5, nt = (a1 - a0) / pitch, n = Math.round(nt * 8), pts = [];
    addAxleX(A, 0.065, a1 - a0 + 0.2, 8, (a0 + a1) / 2, 0.34, 0, C.steel);
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * nt * Math.PI * 2; pts.push([lerp(a0, a1, t), 0.34 + Math.cos(a) * 0.17, Math.sin(a) * 0.17]); }
    addSweep(A, pts, 0.04, 4, C.wear, true);
    const pts2 = pts.map(([x, y, z]) => [x, 0.34 - (y - 0.34), -z]);
    addSweep(A, pts2, 0.04, 4, C.wear, true);
  }

  // whole-log chipper + blower stack
  {
    const S = chp.solid, G = chp.glass;
    // throat: rectangular feed tube with a flared bell mouth
    const tw = bw / 2 + 0.3, zm = -3.85, ze = zh + Rh * 0.85, tl = zm - ze, tz = (zm + ze) / 2;
    const yLo = hb - 0.1, yHi = yc + 0.5 * D + 0.35;
    for (const sx of [-1, 1]) { addBox(S, 0.12, yHi - yLo, tl, sx * tw, (yHi + yLo) / 2, tz, C.body); addBox(S, 0.2, 0.2, tl + 0.2, sx * (tw + 0.05), yHi, tz, C.frame); }
    addBox(S, 2 * tw, 0.12, tl, 0, yHi, tz, C.body); addBox(S, 2 * tw, 0.12, tl, 0, yLo, tz, C.frame);
    addBeam(S, [-tw, yHi, zm], [-tw - 0.5, yHi + 0.4, zm + 0.45], 0.1, 0.5, C.accent);
    addBeam(S, [tw, yHi, zm], [tw + 0.5, yHi + 0.4, zm + 0.45], 0.1, 0.5, C.accent);
    addBeam(S, [-tw, yHi, zm], [tw, yHi, zm + 0.0], 0.12, 0.2, C.accent);
    addBeam(S, [-tw - 0.15, yHi + 0.3, zm + 0.3], [tw + 0.15, yHi + 0.3, zm + 0.3], 0.1, 0.12, C.accent);
    addHazard(S, 1.0, 0.3, xf(0, yHi + 0.07, tz, 0, -Math.PI / 2), C.hazard, C.hazardDark, 0.14);
    // drum housing with end plates, hubs and bolt rings, base frame
    addLathe(S, [[Rh, -1.4], [Rh, 1.4]], 24, 0, yc, zh, 0, 0, Math.PI / 2, C.body);
    for (const sx of [-1, 1]) {
      addAxleX(S, Rh + 0.1, 0.12, 24, sx * 1.46, yc, zh, C.accent);
      addAxleX(S, 0.5, 0.2, 14, sx * 1.6, yc, zh, C.steel);
      addAxleX(S, 0.22, 0.12, 10, sx * 1.74, yc, zh, C.wear);
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; addAxleX(S, 0.04, 0.06, 6, sx * 1.55, yc + Math.cos(a) * (Rh * 0.8), zh + Math.sin(a) * (Rh * 0.8), C.steel); }
    }
    for (const x of [-0.9, 0, 0.9]) addLathe(S, [[Rh, -0.07], [Rh + 0.07, -0.07], [Rh + 0.07, 0.07], [Rh, 0.07], [Rh, -0.07]], 24, x, yc, zh, 0, 0, Math.PI / 2, C.frame);
    addBox(S, 8.9, 0.5, 3.4, -0.2, 0.25, zh, C.concrete);
    addBox(S, 3.2, 0.3, 2.6, 0, 0.65, zh, C.frame);
    for (const sx of [-1, 1]) addProfileX(S, [[zh - 1.2, 0.8], [zh + 1.2, 0.8], [zh + 0.6, yc - Rh * 0.55], [zh - 0.6, yc - Rh * 0.55]], 0.1, sx * 1.1, C.frame);
    // motor on the right with a coupling guard
    const mxm = -2.85;
    addAxleX(S, 0.62, 1.7, 18, mxm, yc - 0.1, zh, C.accent);
    for (let k = 0; k < 8; k++) addAxleX(S, 0.66, 0.05, 18, mxm - 0.7 + k * 0.2, yc - 0.1, zh, C.steel);
    addAxleX(S, 0.55, 0.34, 14, mxm - 1.0, yc - 0.1, zh, C.dark);
    addBox(S, 0.7, 0.35, 0.5, mxm, yc + 0.7, zh, C.frame);
    addBox(S, 1.5, 0.3, 1.2, mxm, 0.75, zh, C.frame);
    addBox(S, 0.55, 0.9, 0.7, -1.72, yc - 0.1, zh, C.accent);
    addHazard(S, 0.5, 0.6, xf(-1.72, yc - 0.1, zh + 0.36), C.hazard, C.hazardDark, 0.13);
    for (const sz of [-1, 1]) addCylinder(S, 0.05, 0.05, 0.3, 6, mxm + 0.2, yc + 0.95, zh + sz * 0.2, 0, 0, 0, C.steel);
    // blower: coupling duct, scroll housing, intake cone, square-to-round transition
    const fx = 2.35, fy = yc + 0.3;
    addAxleX(S, 0.38, 0.5, 14, 1.9, yc, zh, C.steel);
    addAxleX(S, 0.85, 0.75, 20, fx, fy, zh, C.accent);
    addAxleX(S, 0.9, 0.06, 20, fx - 0.4, fy, zh, C.frame); addAxleX(S, 0.9, 0.06, 20, fx + 0.4, fy, zh, C.frame);
    addLathe(S, [[0.08, 0], [0.25, 0.0], [0.5, 0.45]], 14, fx + 0.9, fy, zh, 0, 0, -Math.PI / 2, C.steel);
    addBox(S, 0.75, 0.9, 0.7, xS, fy + 0.45, zS, C.accent);
    addCylinder(S, 0.4, 0.4, 0.06, 14, xS, fy + 0.95, zS, 0, 0, 0, C.frame);
    // stack: flanged pipe sections, wear patches, braces
    const y0 = fy + 0.95;
    addCylinder(S, 0.34, 0.34, H - y0, 14, xS, (y0 + H) / 2, zS, 0, 0, 0, C.steel);
    for (let y = y0 + 1.4; y < H - 0.5; y += 1.5) { addCylinder(S, 0.41, 0.41, 0.08, 14, xS, y, zS, 0, 0, 0, C.frame); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; addCylinder(S, 0.035, 0.035, 0.12, 5, xS + Math.cos(a) * 0.38, y, zS + Math.sin(a) * 0.38, 0, 0, 0, C.dark); } }
    for (const y of [y0 + 0.8, y0 + 3.0]) addBeam(S, [xS, y, zS + 0.3], [xS, y + 0.9, zS + 0.3], 0.5, 0.05, C.wear, [0, 0, 1]);
    addCylinder(S, 0.38, 0.38, 0.5, 14, xS, H - 0.25, zS, 0, 0, 0, C.accent);
    addHazard(S, 0.5, 0.45, xf(xS, H - 0.45, zS + 0.37), C.hazard, C.hazardDark, 0.13);
    for (const [bx2, bz2, by2] of [[1.3, zh + 0.8, yc + Rh - 0.1], [1.3, zh - 0.8, yc + Rh - 0.1]]) addBeam(S, [xS - 0.3, 5.6, zS], [bx2, by2, bz2], 0.1, 0.1, C.frame);
    addBeam(S, [xS + 0.3, 5.6, zS], [4.9, 0.4, zS - 0.3], 0.1, 0.1, C.frame);
    addBox(S, 0.9, 0.5, 0.9, 4.9, 0.25, zS - 0.3, C.concrete);
    // platform on top of the housing, ladder from the rear, lamps and beacon
    const py = yc + Rh + 0.25;
    addGrating(S, 2.6, 2.7, xf(0, py, zh - 0.15), C.dark, C.steel, 0.1, C.hazard);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(S, 0.14, py - 0.5, 0.14, sx * 1.55, (py + 0.5) / 2, zh + sz * 1.25 - 0.15, C.frame);
    addRail(S, [[1.3, py, zh - 1.5], [1.3, py, zh + 1.2], [-1.3, py, zh + 1.2], [-1.3, py, zh - 1.5]], C.hazard, { kick: 0.1, h: 1.0 });
    for (const sx of [-0.8, -0.4]) addWire(S, [sx, 0.5, zh - 1.7], [sx, py + 1.0, zh - 1.7], C.hazard, 0.03, 6);
    for (let y = 0.7; y < py + 0.8; y += 0.3) addWire(S, [-0.8, y, zh - 1.7], [-0.4, y, zh - 1.7], C.steel, 0.022, 5);
    for (const sx of [-1, 1]) addLamp(S, G, sx * 1.0, py + 1.4, zh + 1.1, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.3);
    addWire(S, [1.0, py, zh + 1.1], [1.0, py + 1.3, zh + 1.1], C.frame, 0.04, 6); addWire(S, [-1.0, py, zh + 1.1], [-1.0, py + 1.3, zh + 1.1], C.frame, 0.04, 6);
    addWire(S, [xS + 0.5, H - 0.6, zS], [xS + 0.5, H - 0.3, zS], C.frame, 0.04, 6);
    G.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8).translate(xS + 0.5, H - 0.2, zS), c: C.beacon });
    // unit number on the chipper end plate
    for (const sx of [-1, 1]) addText(S, p.unitNumber, 0.26, 0, 0, C.white, 0.03, xf(sx * (tw + 0.07), (yLo + yHi) / 2 - 0.13, tz, sx * Math.PI / 2));
  }

  // blower snout (slews 360 degrees) + plume
  {
    const S = snout.solid, o = [SN.x, SN.y, SN.z];
    const P = (y, z) => [o[0], o[1] + y, o[2] + z];
    addCylinder(S, 0.5, 0.5, 0.14, 18, o[0], o[1] + 0.07, o[2], 0, 0, 0, C.dark);                         // slewing bearing
    addCylinder(S, 0.46, 0.46, 0.08, 18, o[0], o[1] + 0.17, o[2], 0, 0, 0, C.steel);
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; addBox(S, 0.07, 0.1, 0.07, o[0] + Math.cos(a) * 0.52, o[1] + 0.07, o[2] + Math.sin(a) * 0.52, C.wear); }
    addBox(S, 0.3, 0.3, 0.4, o[0], o[1] + 0.2, o[2] - 0.62, C.accent);                                         // slew drive motor
    addCylinder(S, 0.08, 0.08, 0.3, 8, o[0], o[1] + 0.1, o[2] - 0.5, Math.PI / 2, 0, 0, C.steel);
    const R = 1.0, pts = [P(0.1, 0), P(0.5, 0)];
    for (let i = 1; i <= 5; i++) { const f = i / 5 * 50 * Math.PI / 180; pts.push(P(0.5 + R * Math.sin(f), R * (1 - Math.cos(f)))); }
    const E0 = pts[pts.length - 1], t = [0, Math.cos(50 * Math.PI / 180), Math.sin(50 * Math.PI / 180)];
    pts.push([E0[0], E0[1] + t[1] * 0.65, E0[2] + t[2] * 0.65], [E0[0], E0[1] + t[1] * 1.3, E0[2] + t[2] * 1.3]);
    addSweep(S, pts, (u) => 0.34 + (u > 0.72 ? (u - 0.72) / 0.28 * 0.16 : 0), 12, C.steel, false);
    const E1 = pts[pts.length - 1];
    addWire(S, E1, [E1[0], E1[1] + t[1] * 0.12, E1[2] + t[2] * 0.12], C.accent, 0.55, 14);                      // outlet lip
    addWire(S, [E1[0], E1[1] - t[1] * 0.3, E1[2] - t[2] * 0.3], [E1[0], E1[1] - t[1] * 0.2, E1[2] - t[2] * 0.2], C.hazard, 0.52, 14);
    addWire(S, [E1[0], E1[1] - t[1] * 0.5, E1[2] - t[2] * 0.5], [E1[0], E1[1] - t[1] * 0.4, E1[2] - t[2] * 0.4], C.hazardDark, 0.51, 14);
    for (const f of [8, 25, 42]) {                                                                              // wear plating on the outer bend
      const a = f * Math.PI / 180, c = [o[0], o[1] + 0.5, o[2] + R], pp = [c[0], c[1] + R * Math.sin(a), c[2] - R * Math.cos(a)];
      const n = [0, Math.sin(a), -Math.cos(a)], tt = [0, Math.cos(a), Math.sin(a)], off = 0.355;
      addBeam(S, [pp[0], pp[1] + n[1] * off - tt[1] * 0.12, pp[2] + n[2] * off - tt[2] * 0.12], [pp[0], pp[1] + n[1] * off + tt[1] * 0.12, pp[2] + n[2] * off + tt[2] * 0.12], 0.04, 0.4, C.wear, [1, 0, 0]);
    }
    // plume: swirling puffs (glass) and flying chips (solid), authored along the outlet axis (+z of the plume node)
    const PG = plume.glass, PS = plume.solid, rnd = mulberry32(17), q = [PL.x, PL.y, PL.z];
    for (let i = 0; i < 5; i++) {
      const d = 0.5 + i * 0.8, r = 0.3 + i * 0.13, a = i * 1.25, off = 0.07 * i;
      addBlob(PG, r, 1, q[0] + Math.cos(a) * off, q[1] + Math.sin(a) * off + i * i * 0.025, q[2] + d, i % 2 ? C.white : C.sand, 1.1, 0.95, 1.2);
    }
    for (let i = 0; i < 28; i++) {
      const d = 0.2 + rnd() * 4.6, rr = 0.1 + d * 0.1, a = rnd() * Math.PI * 2, s = 0.05 + rnd() * 0.05;
      const g = new THREE.BoxGeometry(s * 2, s * 0.6, s * 1.2); g.rotateY(rnd() * 3).rotateX(rnd() * 3);
      g.translate(q[0] + Math.cos(a) * rr * rnd(), q[1] + Math.sin(a) * rr * rnd() + d * d * 0.012, q[2] + d);
      PS.push({ g, c: i % 3 ? C.timber : C.sand });
    }
  }

  // log on the line (bark on the infeed side, clean wood past the ring)
  if (p.logOnLine) {
    const K = flog.solid, zl0 = -3.3, zl1 = 3.1, zj = 0.15, rL = 0.42 * D, rT = 0.47 * D, at = (z) => lerp(rL, rT, (z - zl0) / (zl1 - zl0));
    addLog(K, { p0: [0, yc, zl0], p1: [0, yc, zj], r0: at(zl0) * 0.93, r1: at(zj) * 0.93, bark: C.timber, wood: C.sand, seed: 71, stubs: 0, rough: 0.03, sides: 10, capB: false });
    addLog(K, { p0: [0, yc, zj], p1: [0, yc, zl1], r0: at(zj), r1: at(zl1), bark: C.bark, wood: C.timber, seed: 73, stubs: 9, rough: 0.08, sides: 10, capA: false });
    addCylinder(K, at(zj), at(zj) * 0.93, 0.05, 10, 0, yc, zj, Math.PI / 2, 0, 0, C.sand);                    // peel line
  }

  // log deck: pyramid stack between i-beam stakes with ratchet straps
  if (p.logDeck) {
    const K = deck.solid, cx = -(bw / 2 + 3.0), zc = 6.4, Lg = 5.6, rr = 0.2 + 0.08 * D, pitch = 2 * rr + 0.03, rnd = mulberry32(23);
    const centres = [];
    for (const dz of [-2.2, 0, 2.2]) addBox(K, 4 * pitch + 0.9, 0.2, 0.55, cx, 0.1, zc + dz, C.timber);   // crane mats
    for (let t = 0; t < 4; t++) {
      const n = 4 - t; centres.push([]);
      for (let i = 0; i < n; i++) {
        const x = cx + (i - (n - 1) / 2) * pitch, y = 0.2 + rr + t * pitch * 0.866, z = zc + (rnd() - 0.5) * 0.5, len = Lg + (rnd() - 0.5) * 0.6, r0 = rr * (0.95 + rnd() * 0.1);
        centres[t].push([x, y]);
        addLog(K, { p0: [x, y, z - len / 2], p1: [x, y, z + len / 2], r0, r1: r0 * 0.9, bark: C.bark, wood: C.timber, seed: 90 + t * 5 + i, stubs: 2, rough: 0.07, sides: 8 });
      }
    }
    const xs = 1.5 * pitch + rr + 0.14, nL = [-0.866, 0.5], nR = [0.866, 0.5], off = rr + 0.03;
    for (const dz of [-2.0, 0, 2.0]) {
      for (const sx of [-1, 1]) {
        const x = cx + sx * xs, z = zc + dz;
        addBox(K, 0.04, 2.4, 0.2, x, 1.4, z, C.steel);                                                    // I-beam stake: web + flanges
        addBox(K, 0.16, 2.4, 0.04, x, 1.4, z - 0.1, C.steel); addBox(K, 0.16, 2.4, 0.04, x, 1.4, z + 0.1, C.steel);
        addBox(K, 0.3, 0.05, 0.3, x, 0.22, z, C.dark);
      }
      const path = [[cx - xs, 0.2 + rr]];
      for (let t = 0; t < 3; t++) path.push([centres[t][0][0] + nL[0] * off, centres[t][0][1] + nL[1] * off]);
      path.push([centres[3][0][0], centres[3][0][1] + off]);
      for (let t = 2; t >= 0; t--) path.push([centres[t][centres[t].length - 1][0] + nR[0] * off, centres[t][centres[t].length - 1][1] + nR[1] * off]);
      path.push([cx + xs, 0.2 + rr]);
      for (let i = 0; i < path.length - 1; i++) addBeam(K, [path[i][0], path[i][1], zc + dz], [path[i + 1][0], path[i + 1][1], zc + dz], 0.025, 0.09, C.hazard, [0, 0, 1]);
      addBox(K, 0.1, 0.12, 0.12, path[1][0] - 0.02, path[1][1] + 0.02, zc + dz, C.steel);                    // ratchet buckle
    }
  }
  snout.turn.y = 0.75 * Math.PI;
  plume.turn.x = -elev;
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Log debarker and chipper',
  settings: {
    unitNumber: unitNumber('DB-07', 'on the cover of its ring'),
    infeedLength: { type: 'range', default: 3, min: 2, max: 5, step: 1, label: 'Roller beds', affects: 'geometry', describe: 'How many beds of rollers, 3 m each, lead to the ring.' },
    logDiameterRating: { type: 'range', default: 0.8, min: 0.3, max: 1.6, step: 0.1, label: 'Logs up to', affects: 'geometry', describe: 'How thick a log it takes: everything grows with it.', unit: 'm' },
    logOnLine: { type: 'toggle', default: true, label: 'Log on the line', affects: 'geometry', describe: 'A log half way through: bark on one side, bare wood on the other.' },
    logDeck: { type: 'toggle', default: true, label: 'Stack of logs', affects: 'geometry', describe: 'The logs that wait beside it.' },
  },
  rig: {
    feedWheels: { axis: 'x', range: [0, 360], driver: 'spin', gain: 4.2, nodes: ['feedWheel1', 'feedWheel2', 'feedWheel3', 'feedWheel4', 'feedWheel5', 'pinchWheels'], ratio: { feedWheel2: -1, feedWheel4: -1 }, describe: 'Spiked wheels push the log along.' },
    ring: { axis: 'z', range: [0, 360], driver: 'spin', gain: 9.6, nodes: ['debarkRotor'], describe: 'The ring that peels the bark off turns.' },
    barkScrew: { axis: 'x', range: [0, 360], driver: 'spin', gain: 3.6, nodes: ['barkAuger'], describe: 'A screw carries the bark away.' },
    blower: { axis: 'y', range: [-180, 180], nodes: ['blowerSnout'], describe: 'The mouth of the blower turns round.' },
    log: { axis: 'z', slide: true, range: [-1.5, 6], nodes: ['feedLog'], describe: 'The log moves along the line.' },
  },
  lacks: (p) => (p.logOnLine ? [] : ["log"]),
  build,
});
