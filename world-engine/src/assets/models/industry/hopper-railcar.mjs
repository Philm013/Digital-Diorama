/*
 * A railway wagon for stone and ore, filled from above and emptied through doors in its floor.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBox, addCylinder, addGrating, addHazard, addHose, addLamp, addLathe, addLoft,
  addPanel, addPile, addProfileX, addProfileY, addRail, addRam, addSweep, addText, addWire, box, inkOn, lerp,
  lerpHex, makeNode, mulberry32, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const nb = p.carCapacity === 'Three' ? 3 : 4;
  const load = p.loadLevel;
  const diag = p.sideStakes === 'Diagonal';
  const unit = p.unitNumber;

  // dimensions (metres)
  const R = 0.457, GA = 0.7175, WB = 0.89;                         // 36 in wheel, half gauge, half truck wheelbase (5 ft 10 in)
  const XI = 1.55, YT = 3.45, YS = 1.8, YO = 0.92;                 // inner half width, rim, slope top, outlet plane
  const HX = 0.68, HZ = 0.35, HP = 0.9, SP = 1.8;                  // outlet half x / z, bay half pitch, bay pitch
  const zks = Array.from({ length: nb }, (_, i) => (i - (nb - 1) / 2) * SP);
  const zLast = (nb - 1) / 2 * SP, zpo = zLast + HP;
  const cT = zLast + 2.1, hb = cT + 1.2;                           // truck centre offset, body half length
  const hx = XI - 0.03, hz = hb - 0.03;                            // clear interior half extents
  const rnd = mulberry32(23);
  const liner = load === 'Empty' ? lerpHex(C.rust, C.wear, 0.45) : C.wear;
  const wallLiner = lerpHex(C.wear, C.rust, load === 'Empty' ? 0.25 : 0.08);
  const txtHex = inkOn(C);   // stencil colour that contrasts with the paint
  const oreBase = lerpHex(C.rock, C.earth, 0.35), oreMid = C.rock, oreTop = lerpHex(C.rock, C.sand, 0.5);

  // nodes
  const root = makeNode('root');
  const body = makeNode('body', [0, 1.8, 0], root);
  const doors = [0, 1, 2, 3].map((i) => makeNode('door' + (i + 1), [0, 0.81, (zks[i] ?? zks[nb - 1]) - 0.4], body));
  const couplerF = makeNode('couplerF', [0, 0.88, hb], body), couplerR = makeNode('couplerR', [0, 0.88, -hb], body);
  const truckF = makeNode('truckF', [0, 0.5, cT], root), truckR = makeNode('truckR', [0, 0.5, -cT], root);
  const wsA = makeNode('wheelsetA', [0, R, cT + WB], truckF), wsB = makeNode('wheelsetB', [0, R, cT - WB], truckF);
  const wsC = makeNode('wheelsetC', [0, R, -cT + WB], truckR), wsD = makeNode('wheelsetD', [0, R, -cT - WB], truckR);
  const B = body.solid, BG = body.glass;

  // side walls: plate, inner liner, side sill, rolled top chord, exterior hat ribs or warren braces, stencils
  for (const sx of [-1, 1]) {
    addBox(B, 0.06, YT - YS, 2 * hb, sx * (XI + 0.03), (YT + YS) / 2, 0, C.body);                          // side wall plate
    addBox(B, 0.03, YT - 0.08 - YS, 2 * hb - 0.1, sx * (XI - 0.015), (YS + YT - 0.08) / 2, 0, wallLiner);   // inner wear liner
    addBox(B, 0.2, 0.22, 2 * hb + 0.1, sx * 1.62, 1.72, 0, C.frame);                                       // side sill
    addBox(B, 0.18, 0.12, 2 * hb + 0.1, sx * (XI + 0.1), YT + 0.04, 0, C.accent);                          // rolled top chord
    const xo = (u) => sx * (XI + 0.06 + u);
    if (!diag) {
      const n = Math.round(2 * hb / 0.95);
      for (let k = 0; k <= n; k++) {                                                                       // vertical hat-section ribs
        const zp = -hb + 0.12 + k * (2 * hb - 0.24) / n;
        if (Math.abs(zp) < 1.15) continue;                                                                 // clear panel for the stencil
        addProfileY(B, [[0, -0.11], [0.03, -0.11], [0.03, -0.06], [0.1, -0.06], [0.1, 0.06], [0.03, 0.06], [0.03, 0.11], [0, 0.11]].map(([u, v]) => [xo(u), zp + v]), YT - 0.1 - 1.85, 1.85, C.accent);
      }
    } else {
      const Np = 2 * Math.max(2, Math.round(hb / 1.5)), w = 2 * hb / Np;
      for (let j = 0; j <= Np; j++) if (j !== Np / 2) addBox(B, 0.12, YT - 0.1 - 1.85, 0.12, xo(0.06), (YT - 0.1 + 1.85) / 2, -hb + j * w, C.accent);
      for (let j = 0; j < Np; j++) {                                                                       // Warren diagonals, clear in the stencil bays
        if (j === Np / 2 - 1 || j === Np / 2) continue;
        const z0 = -hb + j * w, z1 = z0 + w, up = j % 2 === 0;
        addBeam(B, [xo(0.06), up ? YT - 0.15 : 1.95, z0], [xo(0.06), up ? 1.95 : YT - 0.15, z1], 0.11, 0.08, C.accent);
      }
      addBox(B, 0.08, 0.1, 2 * hb - 0.2, xo(0.05), 1.9, 0, C.accent);
      addBox(B, 0.08, 0.1, 2 * hb - 0.2, xo(0.05), YT - 0.12, 0, C.accent);
    }
    addText(B, unit, 0.42, 0, 0, txtHex, 0.025, xf(xo(0.015), 2.65, 0, sx * Math.PI / 2), 0.07);              // car number stencil
    addText(B, 'TITAN', 0.2, 0, 0, txtHex, 0.02, xf(xo(0.015), 2.15, 0, sx * Math.PI / 2), 0.035);
  }

  // end walls, shelves, underframe (draft sills, bolsters), chevroned low beams, ladders, marker lamps, air-brake gear
  for (const ee of [1, -1]) {
    const yaw = ee > 0 ? 0 : Math.PI;
    addBox(B, 2 * XI + 0.12, YT - 1.5, 0.06, 0, (YT + 1.5) / 2, ee * (hb + 0.03), C.body);                  // end wall with its sill skirt
    addBox(B, 2 * XI - 0.06, YT - 0.08 - YS, 0.03, 0, (YS + YT - 0.08) / 2, ee * (hb - 0.015), wallLiner);   // inner liner
    for (const x of [-0.85, 0.85]) addBox(B, 0.14, 1.75, 0.1, x, 2.475, ee * (hb + 0.11), C.accent);         // end stiffeners
    addBox(B, 2 * XI + 0.2, 0.12, 0.2, 0, YT + 0.04, ee * (hb + 0.08), C.accent);                            // end top chord
    addText(B, unit, 0.26, 0, 0, txtHex, 0.025, xf(0, 2.3, ee * (hb + 0.162), yaw), 0.05);
    // shelf over the truck, with its wear liner and cross-bearers
    const zm = ee * (zpo + hb) / 2;
    addBox(B, 2 * XI, 0.06, hb - zpo, 0, YS - 0.03, zm, C.frame);
    addBox(B, 2 * XI - 0.08, 0.03, hb - zpo - 0.06, 0, YS + 0.015, zm, liner);
    addBox(B, 2 * XI, 0.18, 0.12, 0, 1.62, ee * (zpo + 0.06), C.frame);
    addBox(B, 2.6, 0.3, 0.4, 0, 1.5, ee * cT, C.frame);                                                      // body bolster
    // draft sill: high over the truck, dropping to the coupler pocket between the wheels
    addProfileX(B, [[zpo + 0.15, 1.1], [cT + 0.55, 1.1], [cT + 0.85, 0.7], [hb + 0.35, 0.7], [hb + 0.35, 1.12], [hb, 1.12], [hb, 1.78], [zpo + 0.15, 1.78]].map(([z, y]) => [ee * z, y]), 0.5, 0, C.frame);
    // truck bolster (rides in the side-frame windows, so the body slide sinks it onto the springs) + centre bowl
    addBox(B, 2.1, 0.2, 0.4, 0, 0.9, ee * cT, C.frame);
    addCylinder(B, 0.26, 0.26, 0.1, 16, 0, 1.05, ee * cT, 0, 0, 0, C.steel);
    for (const sx of [-1, 1]) {
      addHazard(B, 0.38, 0.28, xf(sx * 1.32, 1.5, ee * cT, sx * Math.PI / 2), C.hazard, C.hazardDark, 0.1, 0.03);   // chevrons on the bolster ends
      addBox(B, 0.1, 0.1, 0.5, sx * 1.3, 1.5, ee * cT, C.frame);
    }
    // low end beam with a 45 degree chevron panel
    addBox(B, 2.0, 0.3, 0.25, 0, 1.3, ee * (hb + 0.1), C.frame);
    addHazard(B, 1.8, 0.26, xf(0, 1.3, ee * (hb + 0.24), yaw), C.hazard, C.hazardDark, 0.2, 0.03);
    // end ladders with yellow rails
    for (const sx of [-1, 1]) {
      const x = sx * 1.25, zl = ee * (hb + 0.2);
      for (const s of [-1, 1]) addWire(B, [x + s * 0.19, 1.0, zl], [x + s * 0.19, 3.35, zl], C.hazard, 0.025, 5);
      for (let y = 1.15; y < 3.3; y += 0.3) addBox(B, 0.38, 0.04, 0.06, x, y, zl, C.steel);
      for (const y of [1.2, 2.4, 3.3]) for (const s of [-1, 1]) addBox(B, 0.06, 0.06, 0.18, x + s * 0.19, y, ee * (hb + 0.12), C.frame);
      addLamp(B, BG, sx * 0.55, 3.05, ee * (hb + 0.1), 0.16, 0.12, 0.08, yaw, C.frame, C.light);              // marker lamps
    }
    // air-brake gear under the shelf: reservoir, brake cylinder, control valve, hoses with brass fittings
    addCylinder(B, 0.2, 0.2, 0.7, 12, 0.75, 1.42, ee * (zpo + 0.6), Math.PI / 2, 0, 0, C.dark);
    addCylinder(B, 0.14, 0.14, 0.45, 10, -0.75, 1.42, ee * (zpo + 0.45), Math.PI / 2, 0, 0, C.frame);
    addWire(B, [-0.75, 1.42, ee * (zpo + 0.68)], [-0.75, 1.42, ee * (zpo + 0.95)], C.chrome, 0.03, 6);
    addBox(B, 0.3, 0.28, 0.14, -0.75, 1.42, ee * (zpo + 0.88), C.dark);
    addHose(B, [[0.75, 1.42, ee * (zpo + 0.25)], [0.8, 1.58, ee * (zpo + 0.14)], [0.7, 1.7, ee * (zpo + 0.06)]], 0.025, C.dark, C.steel, C.brass, 0.5);
    addHose(B, [[-0.75, 1.5, ee * (zpo + 0.98)], [-0.62, 1.62, ee * (zpo + 0.9)], [-0.5, 1.7, ee * (zpo + 0.6)]], 0.025, C.dark, C.steel, C.brass, 0.5);
    addHose(B, [[-0.6, 1.2, ee * (hb + 0.23)], [-0.62, 1.0, ee * (hb + 0.4)], [-0.5, 0.82, ee * (hb + 0.36)]], 0.03, C.dark, C.steel, C.brass, 0.4);   // brake pipe glad-hand hose
  }

  // brake platform (grating deck, yellow rail, kick plates) and hand-brake wheel at the +Z end
  {
    const zb = hb + 0.5;
    addGrating(B, 2.0, 0.6, xf(0, 3.15, zb), C.dark, C.steel, 0.1, C.frame);
    for (const sx of [-1, 1]) addBeam(B, [sx * 0.9, 2.5, hb + 0.08], [sx * 0.9, 3.1, hb + 0.78], 0.06, 0.1, C.frame);
    addRail(B, [[-1.0, 3.17, hb + 0.2], [-1.0, 3.17, hb + 0.8], [1.0, 3.17, hb + 0.8], [1.0, 3.17, hb + 0.2]], C.hazard, { h: 1.0, gap: 1.0, kick: 0.1 });
    addWire(B, [-0.6, 3.17, zb], [-0.6, 4.0, zb], C.steel, 0.03, 6);
    addBox(B, 0.16, 0.2, 0.16, -0.6, 3.4, zb, C.dark);
    const ring = [];
    for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2; ring.push([-0.6 + Math.cos(a) * 0.22, 4.04, zb + Math.sin(a) * 0.22]); }
    addSweep(B, ring, 0.018, 5, C.dark, false);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; addWire(B, [-0.6 + Math.cos(a) * 0.22, 4.04, zb + Math.sin(a) * 0.22], [-0.6 - Math.cos(a) * 0.22, 4.04, zb - Math.sin(a) * 0.22], C.dark, 0.014, 4); }
  }

  // hopper bays: slope sheets, liners, scour, exterior ribs, outlet coaming, drop-doors with pneumatic linkage
  const sheetNormal = (q, ref) => {
    const A = new THREE.Vector3(...q[0]), Bv = new THREE.Vector3(...q[1]), Cv = new THREE.Vector3(...q[2]), D = new THREE.Vector3(...q[3]);
    const n = Bv.clone().sub(A).cross(D.clone().sub(A)).normalize();
    const ctr = A.clone().add(Bv).add(Cv).add(D).multiplyScalar(0.25);
    if (n.dot(ctr.sub(new THREE.Vector3(...ref))) < 0) n.multiplyScalar(-1);
    return n;
  };
  const onSheet = (q, u, v, off) => {                                                                       // point on a sheet: u across (-1..1), v top->bottom (0..1), off along `off`
    const A = new THREE.Vector3(...q[0]), Bv = new THREE.Vector3(...q[1]), Cv = new THREE.Vector3(...q[2]), D = new THREE.Vector3(...q[3]);
    const top = A.clone().lerp(Bv, (u + 1) / 2), bot = D.clone().lerp(Cv, (u + 1) / 2);
    const pt = top.lerp(bot, v);
    if (off) pt.add(off);
    return [pt.x, pt.y, pt.z];
  };
  const ridges = zks.map((z) => z - HP).concat([zpo]);
  for (const zr of ridges) addBox(B, 2 * XI - 0.06, 0.1, 0.2, 0, 1.84, zr, load === 'Empty' ? lerpHex(C.wear, C.steel, 0.3) : C.wear);   // saddle ridge cap

  for (let k = 0; k < nb; k++) {
    const zk = zks[k], ref = [0, 2.6, zk], zr = zk - HP;
    const qs = [];
    for (const sx of [-1, 1]) qs.push([[sx * XI, YS, zk - HP], [sx * XI, YS, zk + HP], [sx * HX, YO, zk + HZ], [sx * HX, YO, zk - HZ]]);
    for (const sz of [-1, 1]) qs.push([[-XI, YS, zk + sz * HP], [XI, YS, zk + sz * HP], [HX, YO, zk + sz * HZ], [-HX, YO, zk + sz * HZ]]);
    qs.forEach((q, qi) => {
      addPanel(B, q[0], q[1], q[2], q[3], C.body, 0.05, ref);
      const n = sheetNormal(q, ref), out = n.clone().multiplyScalar(0.07), inn = n.clone().multiplyScalar(-0.03);
      for (const u of qi < 2 ? [-0.5, 0.5] : [0]) addBeam(B, onSheet(q, u, 0.04, out), onSheet(q, u, 0.96, out), 0.08, 0.06, C.accent);   // exterior stiffeners
      if (load === 'Empty') {
        addPanel(B, q[0], q[1], q[2], q[3], liner, 0.02, ref, true);
        for (let i = 0; i < 6; i++) {                                                                       // scoured parallel gouges
          const u = rnd() * 1.8 - 0.9, v0 = 0.05 + rnd() * 0.4, v1 = Math.min(0.95, v0 + 0.25 + rnd() * 0.4), du = (rnd() - 0.5) * 0.08;
          addWire(B, onSheet(q, u, v0, inn), onSheet(q, u + du, v1, inn), C.steel, 0.011, 4);
          addWire(B, onSheet(q, u + 0.045, v0 + 0.03, inn), onSheet(q, u + 0.045 + du, v1 - 0.03, inn), C.chrome, 0.008, 4);
        }
        for (let i = 0; i < 3; i++) {                                                                       // rust streaks running down from the rim
          const u = rnd() * 1.8 - 0.9, v1 = 0.45 + rnd() * 0.45;
          addWire(B, onSheet(q, u, 0.02, inn), onSheet(q, u + (rnd() - 0.5) * 0.06, v1, inn), C.rust, 0.02, 4);
        }
      }
    });
    // outlet coaming
    for (const sx of [-1, 1]) addBox(B, 0.09, 0.1, 2 * HZ + 0.18, sx * (HX + 0.045), 0.87, zk, C.frame);
    for (const sz of [-1, 1]) addBox(B, 2 * HX + 0.18, 0.1, 0.09, 0, 0.87, zk + sz * (HZ + 0.045), C.frame);
    for (const sx of [-1, 1]) addBox(B, 0.1, 0.14, 0.12, sx * 0.7, 0.8, zk - 0.4, C.dark);                  // hinge lugs
    // drop-door and lever arm (door node: pivot on the hinge shaft)
    const D = doors[k].solid, hz0 = zk - 0.4;
    addBox(D, 1.5, 0.04, 0.8, 0, 0.8, zk, C.body);
    addBox(D, 1.4, 0.012, 0.7, 0, 0.826, zk, load === 'Empty' ? liner : C.wear);
    for (const dz of [-0.2, 0.2]) addBox(D, 1.5, 0.08, 0.06, 0, 0.74, zk + dz, C.frame);
    for (const sx of [-1, 1]) { addBox(D, 0.1, 0.1, 0.06, sx * 0.55, 0.78, zk + 0.4, C.dark); addCylinder(D, 0.02, 0.02, 0.14, 6, sx * 0.55, 0.78, zk + 0.42, 0, 0, Math.PI / 2, C.chrome); }
    addAxleX(D, 0.03, 1.56, 8, 0, 0.81, hz0, C.steel);
    addBox(D, 0.14, 0.14, 0.12, 0, 0.81, hz0 + 0.02, C.frame);
    const tip = [0, 0.692, zk - 0.654];
    addBeam(D, [0, 0.81, hz0], tip, 0.08, 0.07, C.frame);
    // air cylinder hung from the ridge, hose to the brass tee on the transverse header
    addRam(B, B, [0, 1.52, zr], tip, C.accent, C.chrome, 0.05, 0.028);
    addBox(B, 0.14, 0.1, 0.12, 0, 1.55, zr, C.frame);
    addBox(B, 0.08, 0.2, 0.05, 0, 1.7, zr, C.frame);
    addWire(B, [-1.42, 1.66, zr], [1.42, 1.66, zr], C.steel, 0.03, 6);                                      // header pipe in the void under the ridge
    addWire(B, [1.42, 1.66, zr], [1.35, 1.36, zr], C.steel, 0.03, 6);
    addBox(B, 0.14, 0.1, 0.1, 0, 1.64, zr, C.brass);
    addBox(B, 0.1, 0.1, 0.1, 1.35, 1.38, zr, C.brass);
    addBox(B, 0.08, 0.08, 0.08, 0.06, 1.23, zr + 0.086, C.brass);
    addHose(B, [[0.07, 1.62, zr], [0.19, 1.5, zr - 0.02], [0.19, 1.32, zr + 0.05], [0.07, 1.23, zr + 0.09]], 0.022, C.dark, C.steel, C.brass, 0.5);
  }
  addWire(B, [1.35, 1.36, -hb + 0.3], [1.35, 1.36, hb - 0.3], C.steel, 0.035, 6);                           // rail-long air main

  // load: gouged walls when empty, 35 degree cones when half, hip-roof surcharge heap when crowned
  if (load !== 'Heaped') {
    const yLo = load === 'Half full' ? 2.75 : 1.95;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < (load === 'Half full' ? 8 : 14); i++) {
        const z = (rnd() * 2 - 1) * (hb - 0.6), y0 = yLo + rnd() * (YT - 0.4 - yLo), len = 0.3 + rnd() * 0.55;
        addWire(B, [sx * (XI - 0.035), y0, z], [sx * (XI - 0.035), y0 - len, z + (rnd() - 0.5) * 0.18], C.steel, 0.012, 4);
      }
      if (load === 'Empty') for (let i = 0; i < 5; i++) {
        const z = (rnd() * 2 - 1) * (hb - 0.8);
        addWire(B, [sx * (XI - 0.035), YT - 0.12, z], [sx * (XI - 0.035), YT - 0.7 - rnd() * 0.6, z + (rnd() - 0.5) * 0.1], C.rust, 0.022, 4);
      }
    }
  }
  if (load === 'Half full') {
    const yf = 2.65;
    addBox(B, 2 * hx, yf - YS, 2 * hz, 0, (yf + YS) / 2, 0, oreBase);
    for (let k = 0; k < nb; k++) addPile(B, 0, yf, zks[k], 0.95, oreBase, oreMid, oreTop, 11 + k, 14);
    for (let i = 0; i < 10; i++) { const r = 0.12 + rnd() * 0.16; addBlob(B, r, 0, (rnd() * 2 - 1) * (hx - 0.3), yf + r * 0.25, (rnd() * 2 - 1) * (hz - 0.4), oreMid, 1.3, 0.45, 1.1); }
  }
  if (load === 'Heaped') {
    const y0 = 3.3, tn = Math.tan(35 * Math.PI / 180);
    addBox(B, 2 * hx, y0 - YS, 2 * hz, 0, (y0 + YS) / 2, 0, oreBase);
    const insets = [0, 0.55, 1.05, hx];
    const rings = insets.map((d, i) => {
      const X = hx - d, Z = hz - d, nz = 7, nx = 3, pts = [], mid = i > 0 && i < insets.length - 1;
      const push = (x, z) => pts.push([x + (mid ? (rnd() - 0.5) * 0.12 : 0), y0 + d * tn * (1 + (mid ? (rnd() - 0.5) * 0.08 : 0)), z + (mid ? (rnd() - 0.5) * 0.12 : 0)]);
      for (let a = 0; a < nz - 1; a++) push(X, lerp(-Z, Z, a / (nz - 1)));
      for (let a = 0; a < nx - 1; a++) push(lerp(X, -X, a / (nx - 1)), Z);
      for (let a = 0; a < nz - 1; a++) push(-X, lerp(Z, -Z, a / (nz - 1)));
      for (let a = 0; a < nx - 1; a++) push(lerp(-X, X, a / (nx - 1)), -Z);
      return pts;
    });
    addLoft(B, [rings[0], rings[1]], oreBase);
    addLoft(B, [rings[1], rings[2]], oreMid);
    addLoft(B, [rings[2], rings[3]], oreTop);
    for (let i = 0; i < 16; i++) {
      const x = (rnd() * 2 - 1) * (hx - 0.25), z = (rnd() * 2 - 1) * (hz - 0.5), s = 0.1 + rnd() * 0.14;
      const h = y0 + tn * Math.min(hx - Math.abs(x), hz - Math.abs(z));
      addBlob(B, s, 0, x, h + s * 0.1, z, i % 3 ? oreMid : oreTop, 1.2, 0.55, 1.0);
    }
  }

  // couplers (aar knuckle, swivelling on the drawbar pin)
  const buildCoupler = (N, ee) => {
    const A = N.solid, z = (d) => ee * (hb + d);
    addCylinder(A, 0.1, 0.1, 0.3, 10, 0, 0.88, z(0), 0, 0, 0, C.steel);
    addBox(A, 0.2, 0.22, 0.8, 0, 0.88, z(0.45), C.dark);
    addBox(A, 0.36, 0.36, 0.34, 0.03, 0.88, z(0.9), C.dark);
    addProfileY(A, [[-0.03, z(1.05)], [0.2, z(1.05)], [0.27, z(1.13)], [0.21, z(1.21)], [0, z(1.22)], [-0.1, z(1.13)]], 0.3, 0.73, C.steel);   // knuckle hook
    addCylinder(A, 0.04, 0.04, 0.4, 8, 0.05, 0.88, z(1.1), 0, 0, 0, C.chrome);
    addBox(A, 0.12, 0.16, 0.2, -0.17, 0.88, z(0.9), C.frame);
    addWire(A, [-0.16, 0.96, z(0.9)], [-0.62, 0.96, z(0.9)], C.steel, 0.02, 5); addWire(A, [-0.62, 0.96, z(0.9)], [-0.62, 1.3, z(0.45)], C.steel, 0.02, 5);   // cut lever
  };
  buildCoupler(couplerF, 1); buildCoupler(couplerR, -1);

  // three-piece freight trucks and spinning wheelsets
  const buildWheelset = (node, za, k) => {
    const A = node.solid;
    addAxleX(A, 0.095, 2.0, 10, 0, R, za, C.dark);
    for (const sx of [-1, 1]) {
      const x0 = sx * GA;
      const prof = [[0.10, -0.08], [0.19, -0.08], [0.21, -0.03], [R - 0.09, -0.03], [R - 0.04, -0.065], [R, -0.065], [R, 0.05], [R + 0.035, 0.058], [R + 0.035, 0.075], [R - 0.02, 0.075], [R - 0.05, 0.065], [R - 0.09, 0.03], [0.21, 0.03], [0.19, 0.08], [0.10, 0.08], [0.10, -0.08]].map(([r, s]) => [r, sx * s]);
      addLathe(A, prof, 24, x0, R, za, 0, 0, Math.PI / 2, C.dark);
      addLathe(A, [[R - 0.015, sx * -0.066], [R + 0.001, sx * -0.066], [R + 0.001, sx * 0.05], [R - 0.015, sx * 0.05]], 24, x0, R, za, 0, 0, Math.PI / 2, C.steel);   // worn bright tread
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + k * 0.4; addCylinder(A, 0.045, 0.045, 0.06, 8, x0 + sx * 0.03, R + Math.cos(a) * 0.29, za + Math.sin(a) * 0.29, 0, 0, Math.PI / 2, C.frame); }
    }
  };
  const buildTruck = (node, z0) => {
    const T = node.solid;
    for (const sx of [-1, 1]) {
      const x = sx * 1.0;
      addBox(T, 0.16, 0.14, 2.5, x, 1.07, z0, C.frame);                                                   // arched top chord
      addBox(T, 0.16, 0.07, 1.5, x, 0.4, z0, C.frame);                                                    // spring plank / bottom chord
      for (const dz of [-1, 1]) addBox(T, 0.16, 0.57, 0.1, x, 0.72, z0 + dz * 0.45, C.frame);             // spring-window columns
      for (const dz of [-0.22, 0, 0.22]) addCylinder(T, 0.055, 0.055, 0.36, 8, x, 0.62, z0 + dz, 0, 0, 0, C.accent);   // coil spring nest
      for (const dz of [-1, 1]) {
        const za = z0 + dz * WB;
        for (const s of [-1, 1]) addBox(T, 0.16, 0.64, 0.06, x, 0.68, za + s * 0.17, C.frame);            // pedestal jaws
        addBox(T, 0.26, 0.24, 0.3, sx * 0.95, R, za, C.dark);                                             // journal box
        addAxleX(T, 0.07, 0.06, 8, sx * 1.1, R, za, C.steel);
        const zb = za - dz * (R + 0.07);                                                                   // inboard brake beam, shoe and hanger
        addBox(T, 0.12, 0.24, 0.1, sx * GA, R, zb, C.steel);
        addWire(T, [sx * 0.93, 1.0, zb], [sx * 0.85, R + 0.02, zb], C.steel, 0.018, 4);
      }
    }
    for (const dz of [-1, 1]) addBox(T, 1.7, 0.1, 0.1, 0, R - 0.02, z0 + dz * (WB - R - 0.07), C.dark);   // brake beams
  };
  buildTruck(truckF, cT); buildTruck(truckR, -cT);
  buildWheelset(wsA, cT + WB, 0); buildWheelset(wsB, cT - WB, 1); buildWheelset(wsC, -cT + WB, 2); buildWheelset(wsD, -cT - WB, 3);
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Hopper wagon',
  settings: {
    unitNumber: unitNumber('TH-4417', 'on both sides and both ends'),
    carCapacity: { type: 'choice', default: 'Four', label: 'Bays', affects: 'geometry', options: ['Three', 'Four'], describe: 'How long it is.' },
    loadLevel: { type: 'choice', default: 'Heaped', label: 'Load', affects: 'geometry', options: ['Empty', 'Half full', 'Heaped'], describe: 'How full it is.' },
    sideStakes: { type: 'choice', default: 'Upright', label: 'Ribs', affects: 'geometry', options: ['Upright', 'Diagonal'], describe: 'How its sides are stiffened.' },
  },
  rig: {
    wheels: { axis: 'x', range: [-360, 360], driver: 'roll', gain: 125.4, nodes: ['wheelsetA', 'wheelsetB', 'wheelsetC', 'wheelsetD'], describe: 'Its wheels turn as it is pulled.' },
    doors: { axis: 'x', range: [0, 75], nodes: ['door1', 'door2', 'door3', 'door4'], describe: 'The doors in its floor open.' },
    couplers: { axis: 'y', range: [-14, 14], nodes: ['couplerF', 'couplerR'], describe: 'Its couplers swing.' },
    body: { axis: 'y', slide: true, range: [-0.08, 0.02], describe: 'It sinks on its springs.' },
  },
  build,
});
