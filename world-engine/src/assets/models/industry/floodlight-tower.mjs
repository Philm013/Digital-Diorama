/*
 * Lamps on a mast 37 m high that light a yard or a playing field so evenly that nothing throws a dark shadow.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addBeam, addBlob, addBollard, addBox, addCageLadder, addCylinder, addGrating, addHazard, addHose, addLouvers,
  addRail, addSweep, addText, addWire, box, clamp, lerp, lerpHex, makeNode, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const mono = p.towerStyle !== 'Lattice';
  const N = p.lightArraySize;
  const cols = N === 12 ? 4 : 6, rows = N === 12 ? 3 : N === 24 ? 4 : 6;
  const pitch = p.lightAngle * Math.PI / 180;
  const tag = p.unitNumber;

  const H = 36.6, B0 = 1.9, B1 = 0.6;                              // tower height, lattice half widths at base / top
  const FW = 0.82, FH = 0.74;                                      // fixture pitch along / down the rack
  const Wh = cols * FW + 0.5, Hh = rows * FH + 0.5;
  const yTop = H, yBot = H - Hh, yCat = yBot - 0.35;
  const zr = mono ? 0.55 : 1.0;                                    // rack back plane
  const rAt = (y) => lerp(0.62, 0.28, clamp((y - 0.5) / (H - 0.5), 0, 1));         // monopole radius
  const bAt = (y) => lerp(B0, B1, clamp((y - 0.5) / (H - 0.5), 0, 1));             // lattice half width
  const CZ = mono ? 2.5 : 3.3, CW = 1.7, CD = 1.1, CY0 = 0.15, CH = 1.8;             // cabinet centre z, width, depth, base, height
  const steelDark = lerpHex(C.steel, C.dark, 0.4);

  // nodes
  const root = makeNode('root');
  const cabinet = makeNode('cabinet', [0, CY0, CZ], root);
  const doorL = makeNode('doorL', [-CW / 2, CY0, CZ + CD / 2 + 0.03], cabinet), doorR = makeNode('doorR', [CW / 2, CY0, CZ + CD / 2 + 0.03], cabinet);
  const xm = mono ? 3.0 : 4.6, zm = 1.4, ym = 3.7, reach = mono ? 2.3 : 2.0;                  // davit mast
  const cradle = makeNode('cradle', [xm, ym, zm], root);
  const head = makeNode('head', [0, H - 2, zr], root);
  const strobe = makeNode('strobe', [0, H + 1.25, 0], head);
  const R = root.solid;
  const place = (src, dst, T) => { for (const q of src) { q.g.applyMatrix4(T); dst.push(q); } };

  // foundation and tower: monopole or lattice, platforms, ladder, conduit, tag plate
  addCylinder(R, 1.05, 1.15, 0.5, 16, 0, 0.25, 0, 0, 0, 0, C.concrete);                       // concrete pier
  addBox(R, 1.8, 0.06, 1.8, 0, 0.53, 0, C.steel);                                              // base plate
  for (const [bx, bz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7], [0, -0.7], [0, 0.7], [-0.7, 0], [0.7, 0]]) {
    addCylinder(R, 0.03, 0.03, 0.4, 6, bx, 0.75, bz, 0, 0, 0, C.steel);
    addBox(R, 0.1, 0.05, 0.1, bx, 0.62, bz, steelDark); addBox(R, 0.1, 0.05, 0.1, bx, 0.9, bz, steelDark);   // levelling + lock nuts
  }
  const platform = (yP, hw) => {
    addGrating(R, 2 * hw, 2 * hw, xf(0, yP, 0), C.dark, C.steel, 0.1, C.frame);
    addRail(R, [[-0.7, yP, -hw], [-hw, yP, -hw], [-hw, yP, hw], [hw, yP, hw], [hw, yP, -hw], [0.7, yP, -hw]], C.hazard, { h: 1.05, gap: 1.5, kick: 0.1 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const rr = mono ? rAt(yP) * 0.75 : bAt(yP);
      addBeam(R, [sx * hw * 0.92, yP - 0.05, sz * hw * 0.92], [sx * rr, yP - 1.3, sz * rr], 0.08, 0.1, C.frame);
    }
  };
  if (mono) {
    const ys = [0.55, 12.6, 24.6, H];
    for (let i = 0; i < 3; i++) addCylinder(R, rAt(ys[i + 1]), rAt(ys[i]), ys[i + 1] - ys[i], 12, 0, (ys[i] + ys[i + 1]) / 2, 0, 0, 0, 0, C.steel);
    for (const yj of [12.6, 24.6]) {                                                           // slip-joint flanges with bolts
      addCylinder(R, rAt(yj) + 0.1, rAt(yj) + 0.1, 0.12, 12, 0, yj, 0, 0, 0, 0, steelDark);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; addBox(R, 0.06, 0.06, 0.06, Math.cos(a) * (rAt(yj) + 0.11), yj + 0.07, Math.sin(a) * (rAt(yj) + 0.11), C.chrome); }
    }
    for (let k = 0; k < 8; k++) {                                                              // base gussets
      const a = k / 8 * Math.PI * 2 + Math.PI / 8, c = Math.cos(a), s = Math.sin(a);
      addBeam(R, [c * 0.95, 0.58, s * 0.95], [c * 0.6, 1.5, s * 0.6], 0.05, 0.22, C.steel);
    }
    addCylinder(R, rAt(H) + 0.04, rAt(H) + 0.04, 0.1, 12, 0, H - 0.05, 0, 0, 0, 0, steelDark);
    // handhole frame on the +x flank
    addBox(R, 0.06, 0.9, 0.5, rAt(1.5) + 0.02, 1.5, 0, steelDark);
    for (const dy of [-0.35, 0.35]) for (const dz of [-0.18, 0.18]) addBox(R, 0.04, 0.05, 0.05, rAt(1.5) + 0.06, 1.5 + dy, dz, C.chrome);
    // caged ladder up the -z flank, following the taper
    const zl = (y) => -(rAt(y) + 0.4);
    const yL0 = 0.9, yL1 = yCat + 1.0;
    for (const s of [-1, 1]) addWire(R, [s * 0.2, yL0, zl(yL0)], [s * 0.2, yL1, zl(yL1)], C.steel, 0.025, 5);
    for (let y = yL0 + 0.25; y < yCat + 0.05; y += 0.3) addWire(R, [-0.2, y, zl(y)], [0.2, y, zl(y)], C.steel, 0.016, 4);
    for (let y = 3; y < yCat; y += 3.5) for (const s of [-1, 1]) addBeam(R, [s * 0.2, y, zl(y)], [s * 0.14, y, -rAt(y) * 0.9], 0.05, 0.05, C.frame);
    for (let y = yL0 + 2.2; y < yCat - 0.2; y += 1.2) {
      const path = [];
      for (let i = 0; i <= 6; i++) { const t = (-135 + i * 270 / 6) * Math.PI / 180; path.push([Math.sin(t) * 0.45, y, zl(y) - (0.3 + Math.cos(t) * 0.45)]); }
      addSweep(R, path, 0.018, 4, C.steel, false);
    }
    for (const sx of [-0.3, 0.3]) addWire(R, [sx, yL0 + 2.2, zl(yL0 + 2.2) - 0.3 - 0.45], [sx, yCat - 0.2, zl(yCat - 0.2) - 0.3 - 0.45], C.steel, 0.012, 4);   // cage straps
    // conduit run up the +z flank
    const zc = (y) => rAt(y) + 0.13, cyL = [2.0];
    while (cyL[cyL.length - 1] < H - 1.8) cyL.push(Math.min(H - 1.8, cyL[cyL.length - 1] + 3.0));
    for (let i = 0; i < cyL.length - 1; i++) addWire(R, [0.25, cyL[i], zc(cyL[i])], [0.25, cyL[i + 1], zc(cyL[i + 1])], C.steel, 0.04, 6);
    for (const y of cyL) addBox(R, 0.1, 0.07, 0.14, 0.25, y, zc(y) - 0.05, steelDark);
    addWire(R, [0.25, 0.9, CZ - 0.2], [0.25, 0.9, zc(0.9)], C.steel, 0.04, 6);
    addWire(R, [0.25, 0.9, zc(0.9)], [0.25, 2.0, zc(2.0)], C.steel, 0.04, 6);
    addBox(R, 0.7, 0.3, 0.03, -0.15, 3.2, rAt(3.2) + 0.03, C.hazard);                          // tag plate
    addText(R, tag, 0.16, 0, 0, C.hazardDark, 0.012, xf(-0.15, 3.2, rAt(3.2) + 0.05), 0.03);
    platform(12.6, 1.3); platform(24.6, 1.3);
  } else {
    const nP = 12, yv = (i) => 0.5 + i * (H - 0.5) / nP;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBeam(R, [sx * B0, 0.55, sz * B0], [sx * B1, H, sz * B1], 0.17, 0.17, C.steel);   // tapering angle legs
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(R, 0.5, 0.06, 0.5, sx * B0, 0.53, sz * B0, C.steel);                       // leg foot plates
    for (let i = 0; i < nP; i++) {
      const y0 = yv(i), y1 = yv(i + 1), b0 = bAt(y0), b1 = bAt(y1);
      for (const [fx, fz, ax, az] of [[1, 0, 0, 1], [-1, 0, 0, 1], [0, 1, 1, 0], [0, -1, 1, 0]]) {   // four faces: (face normal) and in-face axis
        const P = (u, y, b) => [fx * b + ax * u * b, y, fz * b + az * u * b];
        addWire(R, P(-1, y0, b0), P(1, y1, b1), C.steel, 0.04, 4);
        addWire(R, P(1, y0, b0), P(-1, y1, b1), C.steel, 0.04, 4);
        if (i > 0) addBeam(R, P(-1, y0, b0), P(1, y0, b0), 0.1, 0.1, C.steel);
      }
    }
    // central caged ladder
    addCageLadder(R, 0, 0.35, 0.9, yCat + 1.0, C.steel, C.steel, -1);
    // conduit up the front-left leg
    const cyL = [2.0];
    while (cyL[cyL.length - 1] < H - 1.8) cyL.push(Math.min(H - 1.8, cyL[cyL.length - 1] + 3.0));
    for (let i = 0; i < cyL.length - 1; i++) addWire(R, [-bAt(cyL[i]) - 0.14, cyL[i], bAt(cyL[i]) + 0.14], [-bAt(cyL[i + 1]) - 0.14, cyL[i + 1], bAt(cyL[i + 1]) + 0.14], C.steel, 0.04, 6);
    for (const y of cyL) addBox(R, 0.12, 0.07, 0.12, -bAt(y) - 0.1, y, bAt(y) + 0.1, steelDark);
    addWire(R, [-0.5, 0.9, CZ - 0.3], [-0.5, 0.9, B0 + 0.4], C.steel, 0.04, 6);
    addWire(R, [-0.5, 0.9, B0 + 0.4], [-B0 - 0.14, 0.9, B0 + 0.4], C.steel, 0.04, 6);
    addWire(R, [-B0 - 0.14, 0.9, B0 + 0.4], [-B0 - 0.14, 0.9, B0 + 0.14], C.steel, 0.04, 6);
    addWire(R, [-B0 - 0.14, 0.9, B0 + 0.14], [-bAt(2.0) - 0.14, 2.0, bAt(2.0) + 0.14], C.steel, 0.04, 6);
    addBox(R, 0.7, 0.3, 0.03, 0, 3.4, bAt(3.4) + 0.12, C.hazard);                              // tag plate on the front bracing
    addText(R, tag, 0.16, 0, 0, C.hazardDark, 0.012, xf(0, 3.4, bAt(3.4) + 0.14), 0.03);
    platform(12.6, bAt(12.6) + 0.55); platform(24.6, bAt(24.6) + 0.55);
    addBox(R, 2 * B1 + 0.3, 0.1, 2 * B1 + 0.3, 0, H - 0.05, 0, C.steel);                       // top plate
  }

  // distribution cabinet on its pad: shell, breaker bus, louvred double doors with hazard plates; hazard bollards
  const CB = cabinet.solid;
  addBox(R, CW + 1.0, CY0, CD + 1.1, 0, CY0 / 2, CZ, C.concrete);                              // pad
  addBox(CB, CW, CH, 0.05, 0, CY0 + CH / 2, CZ - CD / 2 + 0.025, C.body);                       // back
  for (const sx of [-1, 1]) addBox(CB, 0.05, CH, CD, sx * (CW / 2 - 0.025), CY0 + CH / 2, CZ, C.body);
  addBox(CB, CW + 0.12, 0.08, CD + 0.14, 0, CY0 + CH + 0.04, CZ, C.body);                      // roof with drip overhang
  addBox(CB, CW - 0.1, 0.1, CD - 0.1, 0, CY0 + 0.05, CZ, C.frame);                             // floor frame
  for (const sx of [-1, 1]) addLouvers(CB, 0.7, 0.8, xf(sx * (CW / 2 + 0.005), CY0 + 1.2, CZ, sx * Math.PI / 2), C.frame, 0.14, 0.06, C.body);   // side vents
  addBox(CB, 1.0, 1.2, 0.04, 0, CY0 + 1.0, CZ - CD / 2 + 0.07, C.dark);                       // breaker back panel
  for (let k = -1; k <= 1; k++) {
    addBox(CB, 0.22, 0.5, 0.16, k * 0.3, CY0 + 1.3, CZ - CD / 2 + 0.16, C.frame);               // breaker modules
    addBox(CB, 0.05, 0.14, 0.05, k * 0.3, CY0 + 1.35, CZ - CD / 2 + 0.26, C.hazard);            // trip handles
    addBox(CB, 0.1, 0.5, 0.05, k * 0.3 + 0.0, CY0 + 0.72, CZ - CD / 2 + 0.12, C.brass);         // bus bars
    addCylinder(CB, 0.04, 0.04, 0.1, 8, k * 0.3, CY0 + 0.42, CZ - CD / 2 + 0.14, Math.PI / 2, 0, 0, C.brass);   // cable lugs
    addHose(CB, [[k * 0.3, CY0 + 0.4, CZ - CD / 2 + 0.2], [k * 0.3 + 0.1, CY0 + 0.2, CZ - CD / 2 + 0.3], [k * 0.3 + 0.2, CY0 + 0.1, CZ - 0.1]], 0.03, C.dark, C.steel, C.brass, 0.6);
  }
  addBox(CB, 0.18, 0.3, 0.1, 0.38, CY0 + 0.45, CZ - CD / 2 + 0.12, C.hazard);                  // disconnect handle box
  addBox(CB, 0.3, 0.08, 0.04, -0.62, CY0 + 0.2, CZ - CD / 2 + 0.08, C.steel);
  for (const [dx, door, sg] of [[-CW / 4, doorL, -1], [CW / 4, doorR, 1]]) {
    const D = door.solid, zf = CZ + CD / 2 + 0.03;
    addBox(D, CW / 2 - 0.02, CH - 0.1, 0.05, dx, CY0 + CH / 2, zf, C.body);
    addLouvers(D, 0.5, 0.7, xf(dx, CY0 + CH - 0.62, zf + 0.03), C.frame, 0.14, 0.06, C.body);
    addBox(D, 0.46, 0.3, 0.015, dx, CY0 + 0.65, zf + 0.03, C.hazard);                          // DANGER plate
    addText(D, 'DANGER', 0.08, 0, 0, C.hazardDark, 0.01, xf(dx, CY0 + 0.65, zf + 0.04), 0.016);
    addBox(D, 0.05, 0.3, 0.06, dx - sg * (CW / 4 - 0.1), CY0 + 1.0, zf + 0.04, C.steel);        // pull handle
    addBox(D, 0.08, 0.06, 0.05, dx - sg * (CW / 4 - 0.1), CY0 + 0.75, zf + 0.04, C.chrome);     // padlock hasp
    for (const dy of [0.25, CH - 0.35]) addCylinder(D, 0.035, 0.035, 0.2, 6, sg * (CW / 2 - 0.02), CY0 + dy, zf, 0, 0, 0, C.steel);   // hinge barrels
  }
  addText(CB, tag, 0.14, 0, 0, C.hazardDark, 0.012, xf(CW / 2 + 0.015, CY0 + 0.45, CZ + 0.1, Math.PI / 2), 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBollard(R, sx * 1.55, CZ + sz * 1.3, 1.1, C.hazard, C.hazardDark, C.dark);

  // servicing davit: fixed mast + swivelling jib with a personnel cradle (grated floor, yellow rails, kick plates)
  addCylinder(R, 0.55, 0.6, 0.3, 12, xm, 0.15, zm, 0, 0, 0, C.concrete);
  addCylinder(R, 0.12, 0.14, ym - 0.4, 10, xm, 0.3 + (ym - 0.4) / 2, zm, 0, 0, 0, C.steel);
  for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + Math.PI / 4; addBeam(R, [xm + Math.cos(a) * 0.4, 0.32, zm + Math.sin(a) * 0.4], [xm + Math.cos(a) * 0.14, 1.0, zm + Math.sin(a) * 0.14], 0.04, 0.16, C.steel); }
  addCylinder(R, 0.2, 0.2, 0.12, 12, xm, ym - 0.2, zm, 0, 0, 0, steelDark);
  const J = cradle.solid, jx = (d) => xm - d;                                                  // jib reaches toward -x (the tower)
  addCylinder(J, 0.24, 0.24, 0.3, 12, xm, ym, zm, 0, 0, 0, C.frame);                          // slew bearing
  addBeam(J, [xm, ym + 0.2, zm], [jx(reach), ym + 0.2, zm], 0.12, 0.1, C.hazard);              // top chord
  addBeam(J, [xm, ym - 0.2, zm], [jx(reach), ym - 0.1, zm], 0.12, 0.1, C.hazard);               // bottom chord
  for (let i = 0; i < 5; i++) addBeam(J, [jx(i * reach / 5), i % 2 ? ym + 0.2 : ym - 0.18, zm], [jx((i + 1) * reach / 5), i % 2 ? ym - 0.1 : ym + 0.2, zm], 0.07, 0.07, C.frame);
  addBox(J, 0.8, 0.5, 0.5, xm + 0.65, ym, zm, C.frame);                                        // counterweight
  addHazard(J, 0.4, 0.4, xf(xm + 1.06, ym, zm, Math.PI / 2), C.hazard, C.hazardDark, 0.1, 0.03);
  for (const dz of [-0.4, 0.4]) addWire(J, [jx(reach - 0.05), ym + 0.1, zm + dz * 0.8], [jx(reach - 0.05) + dz * 0.2, ym - 2.1, zm + dz], C.steel, 0.02, 4);   // hanger rods
  const cx = jx(reach - 0.05), cy = ym - 2.2;
  addGrating(J, 1.0, 1.0, xf(cx, cy, zm), C.dark, C.steel, 0.1, C.frame);
  addRail(J, [[cx - 0.5, cy, zm - 0.5], [cx - 0.5, cy, zm + 0.5], [cx + 0.5, cy, zm + 0.5], [cx + 0.5, cy, zm - 0.5], [cx - 0.5, cy, zm - 0.5]], C.hazard, { h: 1.05, gap: 1.0, kick: 0.1 });
  addCylinder(J, 0.05, 0.05, 0.1, 8, cx, cy + 1.1, zm - 0.5, Math.PI / 2, 0, 0, C.chrome);   // lanyard anchor

  // head: lamp rack, fixtures, service catwalk, yoke arms, lightning-rod mast, aviation strobe
  const HD = head.solid, HG = head.glass;
  const yMid = (yTop + yBot) / 2;
  addBox(HD, Wh, 0.14, 0.14, 0, yTop - 0.07, zr, C.frame);
  addBox(HD, Wh, 0.14, 0.14, 0, yBot + 0.07, zr, C.frame);
  for (let c = 0; c <= cols; c++) addBox(HD, 0.1, Hh - 0.2, 0.1, (c - cols / 2) * FW, yMid, zr, C.frame);
  for (let r = 1; r < rows; r++) addBox(HD, Wh - 0.1, 0.08, 0.08, 0, yTop - 0.25 - r * FH + FH * 0.0, zr, C.frame);
  for (const s of [-1, 1]) addBeam(HD, [-Wh / 2 + 0.1, s > 0 ? yBot + 0.1 : yTop - 0.1, zr - 0.12], [Wh / 2 - 0.1, s > 0 ? yTop - 0.1 : yBot + 0.1, zr - 0.12], 0.07, 0.07, C.frame);
  for (const y of [yTop - 0.5, yBot + 0.5]) {                                                  // arms from the tower to the rack
    addBeam(HD, [0, y, mono ? 0.15 : 0.5], [0, y, zr], 0.2, 0.16, C.frame);
    for (const sx of [-1, 1]) addBeam(HD, [sx * 0.15, y, mono ? 0.2 : 0.55], [sx * 1.0, y, zr], 0.1, 0.1, C.frame);
  }
  const fx = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) fx.push([(c - (cols - 1) / 2) * FW, yTop - 0.25 - FH / 2 - r * FH]);
  const zf = zr + 0.34;
  for (const [x, y] of fx) {
    const S = [], Gt = [];
    addBox(S, 0.62, 0.46, 0.24, 0, 0, 0, C.accent);                                           // housing
    addBox(S, 0.5, 0.34, 0.03, 0, 0, -0.135, C.frame);
    for (let k = -2; k <= 2; k += 1) addBox(S, 0.03, 0.38, 0.16, k * 0.1, 0, -0.21, C.steel);   // heat-sink fins
    const vz = box(0.68, 0.02, 0.3, 0, 0, 0).rotateX(-0.22).translate(0, 0.265, 0.14);          // visor hood
    S.push({ g: vz, c: C.frame });
    for (const sx of [-1, 1]) addBox(S, 0.02, 0.2, 0.26, sx * 0.335, 0.15, 0.13, C.frame);       // visor cheeks
    Gt.push({ g: box(0.54, 0.38, 0.02, 0, 0, 0.125), c: C.light });                            // LED lens
    for (const sx of [-1, 1]) addCylinder(S, 0.035, 0.035, 0.1, 6, sx * 0.34, 0, 0, 0, 0, Math.PI / 2, C.steel);   // trunnion pins
    place(S, HD, xf(x, y, zf, 0, pitch)); place(Gt, HG, xf(x, y, zf, 0, pitch));
    for (const sx of [-1, 1]) addBox(HD, 0.05, 0.05, 0.34, x + sx * 0.37, y, zr + 0.17, C.frame);   // yoke arms to the rack
  }
  // service catwalk wrapping the tower top, yellow rails, hatch gap at the ladder
  const cz0 = -0.95, cz1 = zr + 0.75, czc = (cz0 + cz1) / 2;
  addGrating(HD, Wh, cz1 - cz0, xf(0, yCat, czc), C.dark, C.steel, 0.1, C.frame);
  addRail(HD, [[-0.55, yCat, cz0], [-Wh / 2, yCat, cz0], [-Wh / 2, yCat, cz1], [Wh / 2, yCat, cz1], [Wh / 2, yCat, cz0], [0.55, yCat, cz0]], C.hazard, { h: 1.05, gap: 1.5, kick: 0.1 });
  for (const sx of [-1, 1]) for (const z of [cz0 + 0.2, cz1 - 0.2]) addBeam(HD, [sx * (Wh / 2 - 0.3), yCat - 0.05, z], [sx * (Wh / 2 - 0.3), yBot + 0.1, zr], 0.07, 0.07, C.frame);   // catwalk knee braces
  addBox(HD, 0.5, 0.4, 0.25, -0.9, yBot + 0.5, zr - 0.2, C.dark);                              // junction box
  addHose(HD, [[-0.9, yBot + 0.7, zr - 0.2], [-0.5, yBot + 0.95, zr - 0.15], [0, yTop - 0.4, zr - 0.1]], 0.03, C.dark, C.steel, C.brass, 0.7);
  // mast, lightning rod, strobe
  addWire(HD, [0, H, 0], [0, H + 1.05, 0], C.steel, 0.045, 6);
  addWire(HD, [0, H + 1.45, 0], [0, H + 2.4, 0], C.steel, 0.018, 4);
  addBlob(HD, 0.04, 0, 0, H + 2.42, 0, C.chrome);
  addCylinder(strobe.solid, 0.14, 0.16, 0.2, 10, 0, H + 1.15, 0, 0, 0, 0, C.frame);
  strobe.glass.push({ g: new THREE.CylinderGeometry(0.115, 0.115, 0.2, 10).translate(0, H + 1.35, 0), c: C.signal });
  addCylinder(strobe.solid, 0.12, 0.12, 0.03, 10, 0, H + 1.47, 0, 0, 0, 0, C.frame);
  addBox(strobe.solid, 0.04, 0.16, 0.04, 0.0, H + 1.35, 0.06, C.chrome);
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Floodlight tower',
  settings: {
    unitNumber: unitNumber('FT-07', 'on a plate at its foot'),
    towerStyle: { type: 'choice', default: 'Pole', label: 'Tower', affects: 'geometry', options: ['Pole', 'Lattice'], describe: 'A steel pole, or a tower of four legs.' },
    lightArraySize: { type: 'choice', default: 24, label: 'Lamps', affects: 'geometry', options: [12, 24, 36], describe: 'How many lamps it has.' },
    lightAngle: { type: 'range', default: 32, min: 8, max: 55, step: 1, label: 'Lamps tilted by', affects: 'geometry', describe: 'Far across the yard (small), or down in front of it (large).', unit: '°' },
  },
  rig: {
    strobe: { axis: 'y', range: [0, 360], driver: 'spin', gain: 4.8, describe: 'The light that warns aircraft turns.' },
    cradle: { axis: 'y', range: [-120, 120], describe: 'The cradle for the people who change the lamps swings.' },
    cabinetDoors: { axis: 'y', range: [0, 110], nodes: ['doorL', 'doorR'], ratio: { doorL: -1 }, describe: 'The doors of the cabinet at its foot open.' },
  },
  build,
});
