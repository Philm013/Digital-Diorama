/*
 * A steel drum as long as six buses that turns slowly on rollers, a little lower at one end: ore tumbles down through it
 * towards the flame at the lower end, and comes out dry.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addBeam, addBlob, addBox, addCylinder, addDustCannon, addGouges, addGrating, addHazard, addHose, addLamp,
  addLathe, addLoft, addPile, addRail, addStair, addSweep, addText, addWire, box, clamp, fine, lerp, lerpHex,
  makeNode, mulberry32, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const L = p.cylinderLength, PAT = p.patina;
  const hot = p.burnStationType === 'Hot gas from a furnace';

  // main dimensions (metres)
  const R = 1.75, RT = 2.35, TH = 3 * Math.PI / 180, sT = Math.sin(TH), cT = Math.cos(TH);
  const nSt = clamp(Math.round(L / 10), 2, 4), zSt = Array.from({ length: nSt }, (_, k) => lerp(-L / 2 + 3.9, L / 2 - 4.7, k / (nSt - 1)));
  const RC = 2.55, aR = 32 * Math.PI / 180, rx = RC * Math.sin(aR), ry = -RC * Math.cos(aR), rr = 0.45;        // trunnion roller centre offsets and radius
  const yA = 0.95 + 3.15 + (zSt[nSt - 1]) * sT + 1.7;                                                                // axis height at mid length so the lowest pier is ~2.4 m
  const kw = (x, y, z) => new THREE.Vector3(x, yA + (y - yA) * cT - z * sT, (y - yA) * sT + z * cT);             // untilted kiln-frame point -> world
  const gY = (z) => yA + (z * sT - yA) / cT;                                                                       // kiln-frame y that lands on world ground at frame z
  const paint = lerpHex(C.steel, C.white, 0.4), soot = lerpHex(C.dark, C.scorch, 0.18), violet = C.scorch, rustHex = C.rust;

  // articulation nodes
  const root = makeNode('root');
  const rs = root.solid, rg = root.glass;
  const frame = makeNode('kilnFrame', [0, yA, 0], root);
  const drum = makeNode('drum', [0, yA, 0], frame);
  const cowl = makeNode('cowl', [0, yA, 0], frame);
  const eyeN = makeNode('burnerEye', [0, yA, 0], frame);
  const eyeC = makeNode('eyeCover', [0, yA, 0], frame);
  const cyc = makeNode('dustCollector', [0, 0, 0], root);
  const rn = {};
  for (let k = 0; k < 4; k++) for (const s of ['L', 'R']) {
    const nm = 'roller' + 'ABCD'[k] + s;
    rn[nm] = makeNode(nm, [(s === 'L' ? 1 : -1) * rx, yA + ry, zSt[Math.min(k, nSt - 1)]], frame);
  }
  const F = frame.solid, DM = drum.solid, CW = cowl.solid;

  // heat discolouration along the shell, d = metres from the burner end
  const zoneLen = 6.1 * (0.55 + 0.9 * PAT);
  const shellHex = (d) => {
    if (PAT <= 0.001) return paint;
    const t = d / zoneLen;
    let tgt;
    if (t < 0.22) tgt = soot; else if (t < 0.5) tgt = lerpHex(soot, violet, (t - 0.22) / 0.28); else if (t < 0.78) tgt = lerpHex(violet, rustHex, (t - 0.5) / 0.28); else if (t < 1) tgt = lerpHex(rustHex, paint, (t - 0.78) / 0.22); else tgt = paint;
    const w = t >= 1 ? 0 : Math.min(1, PAT * 1.25);
    return lerpHex(paint, tgt, w);
  };

  // drum: banded shell with weld seams, riding tyres + chocks, discolouration, blisters
  {
    const z0 = -L / 2, z1 = L / 2, segs = 30;
    const cuts = [z0];
    let z = z1;                                    // burner end: fine bands inside the scorch zone
    const bands = [];
    while (z > z0 + 0.4) { const d = z1 - z, step = d < zoneLen ? 0.6 : 2.4; const nz = Math.max(z0, z - step); bands.push([nz, z]); z = nz; }
    for (const [a, b] of bands) addLathe(DM, [[R, a], [R, b]], segs, 0, yA, 0, Math.PI / 2, 0, 0, shellHex(z1 - (a + b) / 2));
    for (const [a, b] of bands) { const hx = shellHex(z1 - b); if (b < z1) addLathe(DM, [[R, b - 0.04], [R + 0.05, b - 0.025], [R + 0.05, b + 0.025], [R, b + 0.04]], segs, 0, yA, 0, Math.PI / 2, 0, 0, lerpHex(hx, C.dark, 0.25)); }   // circumferential weld seams
    addLathe(DM, [[R - 0.01, z0], [R + 0.12, z0 + 0.12], [R + 0.12, z0 + 0.4], [R, z0 + 0.45]], segs, 0, yA, 0, Math.PI / 2, 0, 0, C.frame);        // feed-end shell lip
    addLathe(DM, [[R - 0.01, z1], [R + 0.12, z1 - 0.12], [R + 0.12, z1 - 0.4], [R, z1 - 0.45]], segs, 0, yA, 0, Math.PI / 2, 0, 0, lerpHex(C.frame, soot, PAT * 0.8));   // burner-end shell lip
    // hidden-to-visible interior: dark refractory sleeve glimpsed at both open ends
    addLathe(DM, [[R - 0.18, z0], [R - 0.18, z0 + 1.6]], segs, 0, yA, 0, Math.PI / 2, 0, 0, C.dark);
    addLathe(DM, [[R - 0.18, z1], [R - 0.18, z1 - 1.6]], segs, 0, yA, 0, Math.PI / 2, 0, 0, lerpHex(C.dark, C.heat, 0.25));
    // riding tyres: cast steel rings on chock blocks, polished rolling band, retaining stops
    for (const zk of zSt) {
      addLathe(DM, [[R + 0.24, zk - 0.48], [RT, zk - 0.48], [RT, zk + 0.48], [R + 0.24, zk + 0.48], [R + 0.24, zk - 0.48]], 36, 0, yA, 0, Math.PI / 2, 0, 0, C.frame);
      addLathe(DM, [[RT + 0.004, zk - 0.34], [RT + 0.004, zk + 0.34]], 36, 0, yA, 0, Math.PI / 2, 0, 0, C.chrome);
      for (const s of [-1, 1]) addLathe(DM, [[RT - 0.02, zk + s * 0.5], [RT + 0.04, zk + s * 0.5], [RT + 0.04, zk + s * 0.44], [RT - 0.02, zk + s * 0.44]], 36, 0, yA, 0, Math.PI / 2, 0, 0, C.steel);
      for (let k = 0; k < 14; k++) {
        const a = k / 14 * Math.PI * 2, rm = R + 0.12;
        addBox(DM, 0.34, 0.26, 0.5, 0, rm, 0, C.dark); DM[DM.length - 1].g.rotateZ(a - Math.PI / 2).translate(0, yA, zk);
        addBox(DM, 0.12, 0.12, 0.95, 0, R + 0.2, 0, C.steel); DM[DM.length - 1].g.rotateZ(a + 0.2 - Math.PI / 2).translate(0, yA, zk);
      }
    }
    // unit tag stencilled mid-drum
    addText(DM, p.unitNumber, 0.5, 0, 0, C.white, 0.02, xf(0, yA + R + 0.03, -L * 0.12, 0, -Math.PI / 2), 0.07);
    // blister bumps and rust runs in the scorched zone, heavier as the patina rises
    const rnd = mulberry32(21), nB = Math.round(PAT * 90);
    for (let i = 0; i < nB; i++) {
      const d = rnd() * zoneLen * 1.05, zz = z1 - 0.7 - d, a = rnd() * Math.PI * 2, rs0 = 0.05 + rnd() * 0.1;
      const t = d / zoneLen, hx = t < 0.5 ? lerpHex(violet, soot, 0.4) : rustHex, hh = lerpHex(hx, C.heat, rnd() * 0.35), sy = 0.3 + rnd() * 0.3;
      if (zz < z0 + 0.6) continue;
      addBlob(DM, rs0, 0, 0, R + 0.005, 0, hh, 1.5, sy, 1.5);
      DM[DM.length - 1].g.rotateZ(a - Math.PI / 2).translate(0, yA, zz);
    }
    for (let i = 0; i < Math.round(PAT * 14); i++) {
      const a = rnd() * Math.PI * 2, zz = z1 - zoneLen * (0.5 + rnd() * 0.7) - 0.8;
      if (zz < z0 + 1) continue;
      const len = 0.6 + rnd() * 1.4;
      addWire(DM, [Math.cos(a) * (R + 0.012), yA + Math.sin(a) * (R + 0.012), zz], [Math.cos(a) * (R + 0.012), yA + Math.sin(a) * (R + 0.012), zz - len], rustHex, 0.04 + rnd() * 0.04, 4);
    }
  }

  // trunnion stations: motorized roller pairs on bases, thrust rollers, concrete piers
  zSt.forEach((zk, k) => {
    const nL = rn['roller' + 'ABCD'[k] + 'L'], nR = rn['roller' + 'ABCD'[k] + 'R'];
    for (const [nd, sx] of [[nL, 1], [nR, -1]]) {
      const R1 = nd.solid, xr = sx * rx, yr = yA + ry;
      addCylinder(R1, rr, rr, 1.12, 22, xr, yr, zk, Math.PI / 2, 0, 0, C.frame);
      addCylinder(R1, rr + 0.004, rr + 0.004, 0.76, 22, xr, yr, zk, Math.PI / 2, 0, 0, C.chrome);
      for (const s of [-1, 1]) addCylinder(R1, rr + 0.07, rr + 0.07, 0.05, 22, xr, yr, zk + s * 0.58, Math.PI / 2, 0, 0, C.steel);
      addCylinder(R1, 0.12, 0.12, 1.9, 8, xr, yr, zk, Math.PI / 2, 0, 0, C.steel);
      for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2; addCylinder(R1, 0.025, 0.025, 0.06, 6, xr + Math.cos(a) * 0.32, yr + Math.sin(a) * 0.32, zk + 0.58, Math.PI / 2, 0, 0, C.chrome); }
      addBox(R1, 0.06, 0.52, 0.08, xr, yr, zk + 0.585, C.hazard);
      for (const s of [-1, 1]) {   // bearing pedestals
        addBox(F, 0.55, 0.62, 0.62, xr, yr - 0.55, zk + s * 0.88, C.accent);
        addCylinder(F, 0.19, 0.19, 0.3, 10, xr, yr, zk + s * 0.88, Math.PI / 2, 0, 0, C.dark);
        addBox(F, 0.5, 0.06, 0.5, xr, yr - 0.88, zk + s * 0.88, C.steel);
      }
      addBox(F, 0.9, 0.18, 2.4, xr, yA - 3.0, zk, C.frame);
    }
    addBox(F, 2 * rx + 1.4, 0.16, 2.5, 0, yA - 3.1, zk, C.frame);
    addBox(F, 2 * rx + 1.7, 0.1, 2.8, 0, yA - 3.24, zk, C.steel);
    for (let q = 0; q < 8; q++) { const bx = -rx - 0.6 + (q % 4) * (2 * rx + 1.2) / 3, bz = (q < 4 ? -1 : 1) * 1.1; addCylinder(F, 0.04, 0.04, 0.15, 6, bx, yA - 3.14, zk + bz, 0, 0, 0, C.chrome); }
    // thrust (anti-creep) rollers on the ring faces at the lowest station
    if (k === nSt - 1) for (const sx of [-1, 1]) {
      addCylinder(F, 0.2, 0.2, 0.36, 12, sx * 1.1, yA - 2.25, zk + 0.74, 0, 0, 0, C.chrome);
      addBox(F, 0.16, 0.5, 0.5, sx * 1.1, yA - 2.55, zk + 1.05, C.accent);
      addBox(F, 0.4, 0.1, 0.5, sx * 1.1, yA - 2.86, zk + 1.05, C.frame);
    }
    // drive station (middle): motor, reducer and guarded coupling on the +X roller
    if (k === Math.floor((nSt - 1) / 2) + (nSt % 2 === 0 ? 1 : 0)) {
      const xr = rx, yr = yA + ry;
      addBox(F, 1.4, 0.22, 2.8, xr + 1.9, yA - 3.05, zk, C.frame);
      addBox(F, 0.9, 0.9, 0.9, xr + 0.95, yr + 0.05, zk, C.accent);
      addCylinder(F, 0.42, 0.42, 1.5, 16, xr + 2.1, yr + 0.05, zk, 0, 0, Math.PI / 2, C.body);
      addCylinder(F, 0.44, 0.44, 0.3, 16, xr + 2.95, yr + 0.05, zk, 0, 0, Math.PI / 2, C.dark);
      addBox(F, 0.4, 0.4, 0.4, xr + 2.3, yr + 0.62, zk, C.dark);
      addCylinder(F, 0.27, 0.27, 0.6, 12, xr + 0.5, yr + 0.05, zk, 0, 0, Math.PI / 2, C.hazard);
      addHazard(F, 0.5, 0.5, xf(xr + 0.2, yr + 0.6, zk - 0.48, Math.PI), C.hazard, C.hazardDark, 0.14, 0.03);
      addHose(F, [[xr + 0.95, yr + 0.5, zk + 0.45], [xr + 1.3, yr + 1.0, zk + 0.8], [xr + 0.6, yr + 1.0, zk + 1.2], [xr + 0.2, yr - 0.3, zk + 0.88]], 0.035, C.rubber, C.steel, C.brass, 0.5);
      rg.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(xr + 2.9, yr + 0.85, zk), c: C.beacon });
    }
    // concrete pier + plinth (world frame, static)
    const yb = yA + (-3.24 - 0.05) * cT - zk * sT, zb = (-3.29) * sT + zk * cT;
    addBox(rs, 2 * rx + 2.4, Math.max(0.2, yb - 0.1), 3.6, 0, Math.max(0.2, yb - 0.1) / 2, zb, C.concrete);
    addBox(rs, 2 * rx + 2.7, 0.2, 3.9, 0, 0.1, zb, lerpHex(C.concrete, C.dark, 0.3));
    addHazard(rs, 1.4, 0.45, xf(0, Math.min(1.3, Math.max(0.4, yb * 0.5)), zb + 1.82, 0), C.hazard, C.hazardDark, 0.14, 0.03);
    addHazard(rs, 1.4, 0.45, xf(0, Math.min(1.3, Math.max(0.4, yb * 0.5)), zb - 1.82, Math.PI), C.hazard, C.hazardDark, 0.14, 0.03);
    for (const sx of [-1, 1]) addBox(rs, 0.8, 0.12, 0.9, sx * (rx + 1.3), 0.26, zb, C.steel);
  });

  // burner end: wheeled firing hood (direct) or hot-gas intake hood (hotgas), burner train, eye, discharge chute and stockpile
  {
    const zH = L / 2 - 0.4, hoodHex = lerpHex(C.steel, soot, clamp(PAT * 1.1, 0, 1) * 0.85), hoodHex2 = lerpHex(hoodHex, rustHex, PAT * 0.35);
    addLathe(CW, [[2.45, 0], [2.45, 2.1], [2.05, 2.55], [1.35, 3.0], [1.15, 3.1]], 34, 0, yA, zH, Math.PI / 2, 0, 0, hoodHex);                    // firing hood
    addLathe(CW, [[2.5, 0.08], [2.5, 0.17], [2.45, 0.17], [2.45, 0.08]], 34, 0, yA, zH, Math.PI / 2, 0, 0, C.frame);
    for (const zz of [0.9, 1.7]) addLathe(CW, [[2.44, zz - 0.04], [2.52, zz - 0.02], [2.52, zz + 0.02], [2.44, zz + 0.04]], 34, 0, yA, zH, Math.PI / 2, 0, 0, hoodHex2);
    addLathe(CW, [[2.4, 0], [2.4, 0.2], [R + 0.3, 0.2], [R + 0.3, 0]], 34, 0, yA, zH, Math.PI / 2, 0, 0, C.rubber);                                // labyrinth drum seal
    // wheeled carriage on rails
    const zc0 = zH - 0.2, zc1 = zH + 3.0, yRail = yA - 3.0;
    for (const sx of [-1, 1]) {
      addBox(F, 0.18, 0.18, 4.2, sx * 1.9, yRail + 0.2, (zc0 + zc1) / 2, C.frame);
      addBox(F, 0.12, 0.1, 5.4, sx * 1.9, yRail - 0.02, (zc0 + zc1) / 2 + 0.3, C.steel);
      for (const zz of [zc0 + 0.6, zc1 - 0.3]) { addCylinder(F, 0.25, 0.25, 0.14, 14, sx * 1.9, yRail + 0.05, zz, 0, 0, Math.PI / 2, C.dark); }
      addBeam(F, [sx * 1.9, yRail + 0.3, zc0], [sx * 1.9, yA - 1.9, zc0 + 0.2], 0.2, 0.2, C.frame, [0, 0, 1]);
      addBeam(F, [sx * 1.9, yRail + 0.3, zc1], [sx * 1.9, yA - 1.0, zc1 - 0.5], 0.2, 0.2, C.frame, [0, 0, 1]);
      for (const zz of [zc0 + 0.6, zc1 - 0.3]) { const g0 = gY(zz); addBox(F, 0.3, yRail - g0 - 0.05, 0.3, sx * 1.9, (yRail - 0.05 + g0) / 2, zz, C.frame); addBox(F, 0.6, 0.12, 0.6, sx * 1.9, g0 + 0.06, zz, C.concrete); }
    }
    const zF = zH + 3.1;
    if (!hot) {
      // flame cowl front plate, burner housing, air register, fan, gas train
      addLathe(CW, [[1.15, 0], [0.82, 0.12], [0.82, 0.5]], 24, 0, yA, zF, Math.PI / 2, 0, 0, lerpHex(C.steel, soot, 0.7));
      addCylinder(CW, 0.58, 0.58, 1.8, 20, 0, yA, zF + 0.9, Math.PI / 2, 0, 0, C.body);
      addCylinder(CW, 0.7, 0.7, 0.2, 20, 0, yA, zF + 0.1, Math.PI / 2, 0, 0, C.dark);
      addCylinder(CW, 0.46, 0.46, 0.6, 18, 0, yA, zF + 1.95, Math.PI / 2, 0, 0, C.accent);
      addCylinder(CW, 0.85, 0.85, 0.7, 22, 0, yA + 1.75, zF + 1.2, 0, 0, Math.PI / 2, C.body);
      addCylinder(CW, 0.55, 0.55, 0.1, 18, 0.4, yA + 1.75, zF + 1.2, 0, 0, Math.PI / 2, C.dark);
      addCylinder(CW, 0.34, 0.34, 0.9, 12, 0, yA + 1.0, zF + 1.2, 0, 0, 0, C.body);
      addCylinder(CW, 0.38, 0.38, 0.9, 14, 1.2, yA + 1.75, zF + 1.2, 0, 0, Math.PI / 2, C.accent);
      addBox(CW, 1.2, 0.08, 0.9, 0, yA + 1.4, zF + 1.2, C.frame);
      for (const [px, py, pz] of [[-1.55, yA - 0.3, zF + 0.5], [1.55, yA + 0.5, zF + 0.5]]) addBox(CW, 0.4, 0.4, 0.4, px, py, pz, C.dark);
      // gas train: yellow DN100 header from the ground, valves, regulator, pilot
      const gx = 3.4, gz = zF + 1.4, yy = yA - 2.2;
      addSweep(CW, [[gx, gY(gz + 4) + 0.1, gz + 4], [gx, yy, gz + 4], [gx, yy, gz], [1.2, yy, gz], [0.45, yA - 0.4, zF + 1.4], [0.35, yA, zF + 1.4]], 0.09, 8, C.hazard, true);
      for (const [vx, vz] of [[gx, gz + 2.2], [2.2, gz]]) { addCylinder(CW, 0.16, 0.16, 0.35, 10, vx, yy, vz, 0, 0, 0, C.dark); addCylinder(CW, 0.1, 0.1, 0.5, 8, vx, yy + 0.4, vz, 0, 0, 0, C.steel); addCylinder(CW, 0.2, 0.2, 0.04, 10, vx, yy + 0.66, vz, 0, 0, 0, C.beacon); }
      addBox(CW, 0.6, 0.5, 0.5, 2.0, yy + 0.15, gz, C.body);
      addCylinder(CW, 0.15, 0.15, 0.5, 10, 2.0, yy + 0.6, gz, 0, 0, 0, C.chrome);
      // glowing flame tube mouth
      CW.push({ g: new THREE.CylinderGeometry(0.34, 0.34, 0.06, 16).rotateX(Math.PI / 2).translate(0, yA, zF + 0.02), c: C.heat });
      // maintenance platform with rails and a stair
      const yP = yA - 1.5;
      addGrating(CW, 2.2, 3.4, xf(-2.7, yP, zF + 0.4), C.dark, C.steel, 0.1, C.hazard);
      addRail(CW, [[-3.8, yP, zF + 2.1], [-3.8, yP, zF - 1.3], [-1.6, yP, zF - 1.3]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
      addRail(CW, [[-3.8, yP, zF + 2.1], [-1.6, yP, zF + 2.1]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
      addStair(CW, [-2.7, gY(zF + 6.6) + 0.06, zF + 6.6], [-2.7, yP, zF + 2.1], 0.9, C.frame, C.dark, C.hazard);
      for (const [x, z] of [[-3.8, zF + 2.1], [-3.8, zF - 1.3]]) { const g0 = gY(z); addBox(CW, 0.2, yP - g0, 0.2, x, (yP + g0) / 2 - 0.1, z, C.frame); }
      addLamp(CW, cowl.glass, -2.0, yP + 1.4, zF + 2.1, 0.3, 0.2, 0.2, Math.PI, C.frame, C.light, 0.4);
    } else {
      // hot-gas intake: front plate with a bellows-jointed duct from a refractory combustion chamber on its own pad
      addLathe(CW, [[1.15, 0], [0.95, 0.12], [0.95, 0.3]], 24, 0, yA, zF, Math.PI / 2, 0, 0, lerpHex(C.steel, soot, 0.7));
      const xc = 8.2, zc = zF + 3.0, yc = kw(0, yA, zc).y, hC = yc - 1.55 - 0.4;
      addBox(rs, 6.0, 0.4, 8.0, xc, 0.2, zc, C.concrete);
      addLathe(rs, [[1.6, -2.6], [1.65, -2.4], [1.65, 2.4], [1.5, 2.8], [1.0, 3.0]], 30, xc, yc, zc, 0, 0, Math.PI / 2, C.siding);     // combustion chamber (axis along X)
      for (let q = -2; q <= 2; q++) addLathe(rs, [[1.62, q * 0.9 - 0.04], [1.7, q * 0.9 - 0.02], [1.7, q * 0.9 + 0.02], [1.62, q * 0.9 + 0.04]], 30, xc, yc, zc, 0, 0, Math.PI / 2, lerpHex(C.siding, soot, 0.5));
      for (const dz of [-1.5, 1.5]) addBox(rs, 0.5, hC, 1.0, xc + dz * 1.6, 0.4 + hC / 2, zc, C.frame);
      addCylinder(rs, 0.5, 0.5, 1.2, 16, xc + 3.4, yc, zc, 0, 0, Math.PI / 2, C.body);                                                   // burner assembly on the far end
      addCylinder(rs, 0.62, 0.62, 0.3, 16, xc + 2.85, yc, zc, 0, 0, Math.PI / 2, C.dark);
      addBox(rs, 1.1, 0.7, 1.1, xc + 4.0, yc + 1.0, zc, C.accent);
      addCylinder(rs, 0.36, 0.36, 0.8, 14, xc + 4.0, yc + 1.0, zc + 0.9, 0, 0, Math.PI / 2, C.body);
      rg.push({ g: new THREE.CylinderGeometry(0.3, 0.3, 0.06, 14).rotateZ(Math.PI / 2).translate(xc + 2.72, yc, zc), c: C.heat });
      addSweep(rs, [[xc + 5.6, 0.5, zc + 3.4], [xc + 5.6, yc - 1.6, zc + 3.4], [xc + 5.6, yc - 1.6, zc], [xc + 4.4, yc - 0.6, zc], [xc + 4.0, yc + 0.2, zc]], 0.09, 8, C.hazard, true);
      for (const [vx, vz] of [[xc + 5.6, zc + 1.6]]) { addCylinder(rs, 0.16, 0.16, 0.35, 10, vx, yc - 1.6, vz, 0, 0, 0, C.dark); addCylinder(rs, 0.2, 0.2, 0.04, 10, vx, yc - 0.94, vz, 0, 0, 0, C.beacon); }
      // duct from chamber exit (-X end) to the hood plate: rectangular insulated duct with bellows and flanges
      const dY = yc, x0 = xc - 3.0;
      addBeam(rs, [x0, dY, zc], [1.15, dY, zc], 1.5, 1.5, C.siding, [0, 1, 0]);
      addBeam(CW, [1.15, yA, zc], [0.0, yA, zc], 1.5, 1.5, C.siding, [0, 1, 0]);
      addBeam(CW, [0, yA, zc + 0.75], [0, yA, zF + 0.0], 1.5, 1.5, C.siding, [0, 1, 0]);
      for (let k = 0; k < 7; k++) addBox(rs, 0.14, 1.66, 1.66, lerp(x0 + 0.4, 1.4, k / 6), dY, zc, k === 3 ? C.frame : lerpHex(C.siding, soot, 0.45));
      for (const x of [x0 + 0.3, 1.55]) addBox(rs, 0.22, 1.8, 1.8, x, dY, zc, C.frame);
      for (let k = 0; k < 6; k++) addBox(rs, 0.06, 1.62, 1.7, lerp(3.0, 4.6, k / 5), dY, zc, C.rubber);   // expansion-joint bellows
      addBox(rs, 1.8, 0.1, 1.9, 5.2, dY + 0.86, zc, C.heat);
      // hood cap, burner-side eye plate and platform
      addGrating(CW, 2.2, 3.4, xf(-2.7, yA - 1.5, zF + 0.4), C.dark, C.steel, 0.1, C.hazard);
      addRail(CW, [[-3.8, yA - 1.5, zF + 2.1], [-3.8, yA - 1.5, zF - 1.3], [-1.6, yA - 1.5, zF - 1.3]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
      addRail(CW, [[-3.8, yA - 1.5, zF + 2.1], [-1.6, yA - 1.5, zF + 2.1]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
      addStair(CW, [-2.7, gY(zF + 6.6) + 0.06, zF + 6.6], [-2.7, yA - 1.5, zF + 2.1], 0.9, C.frame, C.dark, C.hazard);
      for (const [x, z] of [[-3.8, zF + 2.1], [-3.8, zF - 1.3]]) { const g0 = gY(z); addBox(CW, 0.2, yA - 1.6 - g0, 0.2, x, (yA - 1.6 + g0) / 2, z, C.frame); }
    }
    // thermal burner inspection eye: sight tube, glowing glass, hinged cover (front plate, upper left)
    {
      const ex = -0.55, ey = yA + 0.55, ez = zF + (hot ? 0.12 : 0.2);
      addCylinder(eyeN.solid, 0.2, 0.22, 0.2, 14, ex, ey, ez, Math.PI / 2, 0, 0, C.dark);
      addCylinder(eyeN.solid, 0.13, 0.13, 0.05, 14, ex, ey, ez - 0.06, Math.PI / 2, 0, 0, C.heat);
      eyeN.glass.push({ g: new THREE.CylinderGeometry(0.15, 0.15, 0.03, 14).rotateX(Math.PI / 2).translate(ex, ey, ez + 0.11), c: C.heat });
      for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2; addCylinder(eyeN.solid, 0.02, 0.02, 0.06, 6, ex + Math.cos(a) * 0.21, ey + Math.sin(a) * 0.21, ez + 0.12, Math.PI / 2, 0, 0, C.chrome); }
      eyeC.pivot.set(ex, ey + 0.24, ez + 0.14);
      addCylinder(eyeC.solid, 0.25, 0.25, 0.05, 16, ex, ey, ez + 0.17, Math.PI / 2, 0, 0, C.hazard);
      addBox(eyeC.solid, 0.08, 0.08, 0.1, ex, ey - 0.12, ez + 0.23, C.dark);
      addCylinder(eyeC.solid, 0.04, 0.04, 0.34, 8, ex, ey + 0.24, ez + 0.14, 0, 0, Math.PI / 2, C.chrome);
    }
    // wear-lined discharge chute under the hood onto a graded 35-degree stockpile, with a dust cannon
    {
      const zD = zH + 1.2, w0 = kw(0, yA - 2.5, zD), zw = w0.z, yTop = w0.y + 0.1, yBot = yTop - 1.0;
      const rect = (hw, hd, y) => { const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]], pts = []; for (let e = 0; e < 4; e++) { const a = c[e], b = c[(e + 1) % 4]; for (let k = 0; k < 4; k++) pts.push([lerp(a[0], b[0], k / 4), y, zw + lerp(a[1], b[1], k / 4)]); } return pts; };
      const outer = [rect(1.15, 0.95, yTop), rect(0.75, 0.75, yBot)], inner = [rect(1.07, 0.87, yTop - 0.01).reverse(), rect(0.67, 0.67, yBot).reverse()];
      addLoft(rs, outer, lerpHex(C.frame, C.siding, 0.4)); addLoft(rs, inner, C.wear);
      addGouges(rs, inner, 18, C.steel, 77, [0, (yTop + yBot) / 2, zw], 0.02, 0.016);
      addGouges(rs, inner, 10, C.dark, 78, [0, (yTop + yBot) / 2, zw], 0.025, 0.014);
      addBox(rs, 1.7, 0.1, 1.7, 0, yBot - 0.05, zw, C.frame);
      addPile(rs, 0, 0, zw, Math.max(2.4, (yBot - 0.05) / Math.tan(35 * Math.PI / 180)), C.rock, lerpHex(C.rock, C.sand, 0.45), C.sand, 41, 16);
      const cx0 = 6.2, cz0 = zw + 1.6;
      addDustCannon(rs, rg, { x: cx0, y: 0, z: cz0, yaw: Math.atan2(0 - cx0, zw - cz0), pitch: 0.28, skid: C.hazard, body: C.body, dark: C.dark, steel: C.steel, brass: C.brass, mist: C.white, mistLen: 3.4, mistR: 0.8 });
    }
  }

  // feed end: smoke box, feed chute, riser + breeching duct, cyclone dust collector, airlock, id fan, stack
  {
    const zb = -L / 2 - 1.15, sbHex = lerpHex(C.siding, C.trim, 0.35);
    // smoke box (stays with the frame): box with sloped roof and seal collar
    addBox(F, 4.6, 4.7, 2.3, 0, yA + 0.2, zb, sbHex);
    addBox(F, 4.8, 0.2, 2.5, 0, yA + 2.62, zb, C.frame);
    addBox(F, 4.8, 0.2, 2.5, 0, yA - 2.12, zb, C.frame);
    addLathe(F, [[R + 0.3, 0], [R + 0.3, 0.35], [R + 0.05, 0.35], [R + 0.05, 0]], 30, 0, yA, -L / 2 - 0.25, Math.PI / 2, 0, 0, C.rubber);
    addBox(F, 1.3, 0.8, 0.08, 0, yA - 1.2, zb + 1.2, C.frame);
    addText(F, p.unitNumber, 0.4, 0, 0, C.white, 0.02, xf(2.33, yA + 0.4, zb, Math.PI / 2), 0.06);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) addBox(F, 0.3, 0.3, 2.3, sx * 2.45, yA + 0.2 + sy * 2.2, zb, C.frame);
    addHazard(F, 2.4, 0.5, xf(0, yA - 1.7, zb - 1.17, Math.PI), C.hazard, C.hazardDark, 0.2, 0.03);
    addBox(F, 1.2, 1.2, 0.08, 0, yA + 0.6, zb - 1.17, C.frame);          // inspection hatch
    for (const sx of [-1, 1]) addCylinder(F, 0.06, 0.06, 0.1, 6, sx * 0.45, yA + 0.6, zb - 1.24, Math.PI / 2, 0, 0, C.chrome);
    // feed chute descending from a hopper into the smoke box roof, with legs
    const fz = zb - 4.6, fy = yA + 6.2;
    addBeam(F, [0, fy, fz], [0, yA + 1.2, zb - 0.6], 1.3, 0.12, lerpHex(C.frame, C.siding, 0.4), [0, 1, 0]);
    for (const sx of [-1, 1]) addBeam(F, [sx * 0.62, fy + 0.28, fz], [sx * 0.62, yA + 1.48, zb - 0.6], 0.08, 0.55, C.frame, [0, 1, 0]);
    addBox(F, 1.9, 0.12, 1.4, 0, fy + 0.65, fz - 0.2, C.frame);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addWire(F, [sx * 0.9, fy + 0.65, fz - 0.2 + sz * 0.6], [sx * 0.9, fy - 0.2, fz - 0.2 + sz * 0.6], C.frame, 0.06, 6);
    // riser + breeching duct to the cyclone
    const top = kw(1.0, yA + 2.75, zb), dY = Math.max(top.y + 0.9, 8.4), zCy = -L / 2 - 9.8, xCy = -0.7, rCy = 1.7;
    addCylinder(rs, 0.78, 0.78, dY - top.y + 0.2, 16, 1.0, (top.y + dY) / 2 - 0.1, top.z - 0.3, 0, 0, 0, lerpHex(C.siding, C.trim, 0.3));
    addCylinder(rs, 0.92, 0.92, 0.12, 16, 1.0, top.y + 0.05, top.z - 0.3, 0, 0, 0, C.rubber);       // expansion sleeve to the moving box
    addLathe(rs, [[0.78, 0], [0.78, 0.8], [0.7, 1.0]], 16, 1.0, dY - 0.4, top.z - 0.3, 0, 0, 0, C.siding);
    addCylinder(rs, 0.76, 0.76, top.z - 0.3 - (zCy + 0.9), 16, 1.0, dY + 0.35, (top.z - 0.3 + zCy + 0.9) / 2, Math.PI / 2, 0, 0, lerpHex(C.siding, C.trim, 0.3));
    for (let z = top.z - 1.5; z > zCy + 1.4; z -= 3.2) addCylinder(rs, 0.84, 0.84, 0.14, 16, 1.0, dY + 0.35, z, Math.PI / 2, 0, 0, C.frame);
    for (const z of [top.z - 4.0, zCy + 3.6]) { addWire(rs, [1.0, dY - 0.4, z], [1.0, 0.0, z], C.frame, 0.1, 6); addBox(rs, 0.8, 0.3, 0.8, 1.0, 0.15, z, C.concrete); addBeam(rs, [0.6, dY - 0.3, z], [1.4, dY - 0.3, z], 0.16, 0.16, C.frame, [0, 0, 1]); }
    // cyclone: cylinder + cone, scroll inlet, vortex finder, wear plates, airlock, hopper screw
    const yCone = 2.5, hCone = 4.2, hCyl = 3.6;
    const CY = cyc.solid;
    addLathe(CY, [[0.38, yCone], [rCy, yCone + hCone]], 28, xCy, 0, zCy, 0, 0, 0, C.siding);
    addLathe(CY, [[rCy, yCone + hCone], [rCy, yCone + hCone + hCyl], [rCy - 0.05, yCone + hCone + hCyl + 0.15], [0.9, yCone + hCone + hCyl + 0.15]], 28, xCy, 0, zCy, 0, 0, 0, C.siding);
    addLathe(CY, [[0.9, yCone + hCone + hCyl - 0.9], [0.9, yCone + hCone + hCyl + 1.5], [1.05, yCone + hCone + hCyl + 1.6], [0.9, yCone + hCone + hCyl + 1.7]], 20, xCy, 0, zCy, 0, 0, 0, C.trim);
    for (let k = 0; k < 4; k++) { const y = yCone + hCone + 0.5 + k * 0.85; addLathe(CY, [[rCy - 0.02, y - 0.05], [rCy + 0.08, y - 0.03], [rCy + 0.08, y + 0.03], [rCy - 0.02, y + 0.05]], 28, xCy, 0, zCy, 0, 0, 0, C.trim); }
    for (let k = 0; k < 3; k++) { const f = (k + 0.5) / 3, y = lerp(yCone + 0.4, yCone + hCone, f), rr2 = lerp(0.38, rCy, (y - yCone) / hCone); addLathe(CY, [[rr2 + 0.01, y - 0.07], [rr2 + 0.1, y - 0.04], [rr2 + 0.1, y + 0.04], [rr2 + 0.01, y + 0.07]], 28, xCy, 0, zCy, 0, 0, 0, C.trim); }
    // tangential inlet scroll from the duct (x = 1.0)
    const yIn = yCone + hCone + 1.6;
    addBeam(CY, [1.0, dY + 0.35, zCy + 3.0], [rCy * 0.9 + xCy, yIn, zCy + 0.5], 1.5, 1.6, lerpHex(C.siding, C.trim, 0.3), [0, 1, 0]);
    // legs and ring beam, platform, caged ladder
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = xCy + sx * 1.25, z = zCy + sz * 1.25;
      addBeam(CY, [x * 1.0 + sx * 0.4, 0.2, z + sz * 0.4], [x, yCone + hCone - 0.2, z], 0.28, 0.28, C.frame, [0, 0, 1]);
      addBox(CY, 0.8, 0.3, 0.8, x + sx * 0.4, 0.15, z + sz * 0.4, C.concrete);
    }
    for (const dz of [-1.25, 1.25]) addBeam(CY, [xCy - 1.25, yCone + 2.0, zCy + dz], [xCy + 1.25, yCone + 2.0, zCy + dz], 0.18, 0.18, C.frame, [0, 0, 1]);
    for (const dx of [-1.25, 1.25]) addBeam(CY, [xCy + dx, yCone + 2.0, zCy - 1.25], [xCy + dx, yCone + 2.0, zCy + 1.25], 0.18, 0.18, C.frame, [1, 0, 0]);
    // airlock valve + discharge screw to a skip
    addCylinder(CY, 0.5, 0.5, 0.9, 16, xCy, yCone - 0.3, zCy, Math.PI / 2, 0, 0, C.accent);
    addCylinder(CY, 0.3, 0.3, 0.3, 12, xCy + 0.8, yCone - 0.3, zCy, 0, 0, Math.PI / 2, C.body);
    addBox(CY, 0.5, 0.6, 0.5, xCy + 1.2, yCone - 0.3, zCy, C.accent);
    addCylinder(CY, 0.32, 0.32, 1.2, 12, xCy, yCone - 1.0, zCy, 0, 0, 0, C.siding);
    addBox(CY, 1.4, 1.1, 1.4, xCy, 0.55, zCy, lerpHex(C.frame, C.siding, 0.3));
    addHazard(CY, 1.0, 0.4, xf(xCy, 0.6, zCy + 0.72, 0), C.hazard, C.hazardDark, 0.14, 0.03);
    // cyclone outlet duct to the ID fan and stack
    const zf = zCy - 6.0, yTop = yCone + hCone + hCyl + 1.7;
    addCylinder(CY, 0.55, 0.55, 3.0, 14, xCy, yTop + 0.5, zCy, Math.PI / 2, 0, 0, C.siding);
    addCylinder(CY, 0.55, 0.55, 3.2, 14, xCy, yTop - 0.15, zCy - 2.2, Math.PI / 2, 0, 0, C.siding);
    addCylinder(CY, 0.55, 0.55, 1.2, 14, xCy, yTop - 0.7, zCy - 0.8, 0, 0, 0, C.siding);
    addLathe(CY, [[1.3, -0.5], [1.5, 0.0], [1.5, 0.8], [1.3, 1.3], [0.55, 1.35]], 24, xCy, 1.9, zf, 0, 0, Math.PI / 2, C.siding);       // ID fan scroll
    addBox(CY, 1.4, 1.5, 2.8, xCy, 1.0, zf, lerpHex(C.frame, C.dark, 0.4)); addBox(CY, 3.6, 0.3, 3.8, xCy, 0.15, zf, C.concrete);
    addCylinder(CY, 0.5, 0.5, 1.4, 16, xCy + 2.4, 1.7, zf, 0, 0, Math.PI / 2, C.body);
    addCylinder(CY, 0.48, 0.48, 3.0, 14, xCy, yTop - 0.7, zf, 0, 0, 0, C.siding);
    addCylinder(CY, 0.42, 0.5, 9.0, 16, xCy, 4.5 + 3.0, zf - 1.8, 0, 0, 0, C.siding);        // exhaust stack
    addLathe(CY, [[0.5, 0], [0.56, 0.1], [0.5, 0.25]], 16, xCy, 12.0, zf - 1.8, 0, 0, 0, C.hazard);
    for (const y of [3.0, 6.5, 10.0]) addLathe(CY, [[0.42, -0.03], [0.58, -0.02], [0.58, 0.02], [0.42, 0.03]], 16, xCy, y, zf - 1.8, 0, 0, 0, C.trim);
    addWire(CY, [xCy, yTop - 0.7, zf], [xCy, 7.0, zf - 1.8], C.siding, 0.4, 12);
    addLamp(CY, cyc.glass, xCy - 1.8, 2.4, zCy + 1.9, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.4);
    cyc.glass.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(xCy + 1.5, yTop + 0.3, zCy), c: C.beacon });
  }
  frame.turn.x = TH;
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Rotary kiln',
  settings: {
    unitNumber: unitNumber('RK-01', 'on the drum and at both ends'),
    cylinderLength: { type: 'range', default: 30.5, min: 15, max: 36, step: 0.5, label: 'Drum length', affects: 'geometry', describe: 'How long the drum is. A longer one lies on more rollers.', unit: 'm' },
    burnStationType: { type: 'choice', default: 'A gas flame', label: 'Heated by', affects: 'geometry', options: ['A gas flame', 'Hot gas from a furnace'], describe: 'A burner that points down the drum, or a furnace beside it.' },
    patina: { type: 'range', default: 0.5, min: 0, max: 1, step: 0.05, label: 'Scorched', affects: 'geometry', describe: 'From fresh paint (0) to rusted and burnt black at the hot end (1).' },
  },
  rig: {
    drum: { axis: 'z', range: [0, 360], driver: 'spin', gain: 0.3, describe: 'The drum turns.' },
    rollers: { axis: 'z', range: [0, 360], driver: 'spin', gain: -1.57, nodes: ['rollerAL', 'rollerAR', 'rollerBL', 'rollerBR', 'rollerCL', 'rollerCR', 'rollerDL', 'rollerDR'], describe: 'The rollers it lies on turn.' },
    eyeCover: { axis: 'x', range: [0, 100], describe: 'The cover of the window to the flame opens.' },
  },
  build,
});
