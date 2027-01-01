/*
 * A hall high enough for a haul truck with its body tipped: a crane along the roof, a pit in the floor, stores and an
 * office, and a yard outside where water cannons wash the mud off.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addAxleX, addBeam, addBlob, addBollard, addBox, addCageLadder, addCorrugated, addCylinder, addEyewash,
  addFoamStation, addHazard, addHose, addLamp, addLouvers, addMusterSign, addPanel, addProfileZ, addRail,
  addStair, addSweep, addText, addWire, box, catmull, clamp, lerpHex, makeNode, triGeo, unitNumber, xf,
  industrial } from './kit.mjs';

function build(p, C) {
  const n = p.bayCount;
  const cranePos = p.overheadCranePosition;
  const wash = p.washdownRack;
  const tag = p.unitNumber;

  // building constants
  const SW = n === 1 ? 34 : 26, WB = n * SW, LB = 44, NF = 9, FP = LB / (NF - 1);           // span, total width, length, frames, frame pitch
  const EV = 15.0, PA = 8 * Math.PI / 180, RISE = (SW / 2) * Math.tan(PA), RIDGE = EV + RISE;
  const FT = 25.3, DH = 11.6, SL = 0.12, PWd = SW - 0.5;                                        // facade top, door opening height, slab, door panel width
  const xc = (j) => -WB / 2 + j * SW;                                                           // column line x
  const zfr = (k) => -LB / 2 + k * FP;                                                          // frame z
  const cb = Math.floor(n / 2), xCB = xc(cb) + SW / 2;                                           // crane bay index and centre
  const steelDark = lerpHex(C.steel, C.dark, 0.4);
  const cladX = WB / 2 - 0.2;                                                                   // side cladding plane (inside the column faces)
  const roofY = (xoff) => EV + (SW / 2 - Math.abs(xoff)) * Math.tan(PA);                         // roof underside height at distance xoff from the span centre

  // nodes
  const root = makeNode('root');
  const doorsF = [0, 1, 2].map((i) => makeNode('doorF' + (i + 1), [xc(Math.min(i, n - 1)) + SW / 2, SL, LB / 2 + 0.35], root));
  const doorsR = [0, 1, 2].map((i) => makeNode('doorR' + (i + 1), [xc(Math.min(i, n - 1)) + SW / 2, SL, -LB / 2 - 0.35], root));
  const zBridge = cranePos === 'At the back' ? -18.8 : cranePos === 'Outside' ? LB / 2 + 8 : 0;
  const bridge = makeNode('craneBridge', [xCB, 10.6, zBridge], root);
  const trolley = makeNode('craneTrolley', [xCB, 12.0, zBridge], bridge);
  const hoist = makeNode('hoist', [xCB, 5.5, zBridge], trolley);
  const monDef = [[-1, 29.5], [-1, 38.0], [1, 29.5], [1, 38.0]];
  const monitors = monDef.map(([s, z], i) => makeNode('monitor' + (i + 1), [xCB + s * 9.2, 4.55, z], root));
  const R = root.solid, G = root.glass;
  const place = (src, dst, T) => { for (const q of src) { q.g.applyMatrix4(T); dst.push(q); } };

  const grate = (parts, w, d, T, hexPlate, hexBar, kick = 0, hexKick = hexPlate) => {                // bar grating whose bearing bars always run along the long side (cheap)
    if (kick > 0) for (const s of [-1, 1]) { const g = box(0.025, kick, d, s * w / 2, kick / 2, 0); g.applyMatrix4(T); parts.push({ g, c: hexKick }); }
    let W = w, D = d, M = T;
    if (w > d) { W = d; D = w; M = T.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)); }
    const add = (g, c) => { g.applyMatrix4(M); parts.push({ g, c }); };
    add(box(W, 0.04, D, 0, -0.03, 0), hexPlate);
    const nb = Math.max(2, Math.round(W / 0.2));
    for (let i = 0; i < nb; i++) add(box(0.03, 0.06, D, -W / 2 + (i + 0.5) * W / nb, 0.01, 0), hexBar);
    const nc = Math.max(1, Math.round(D / 0.9));
    for (let i = 0; i < nc; i++) add(box(W, 0.02, 0.03, 0, 0.045, -D / 2 + (i + 0.5) * D / nc), hexBar);
  };

  // member helpers (frame lies in the x-y plane; webs are thin in z)
  const ibV = (parts, x, z, y0, y1, depth, fw, hex) => {
    const tf = 0.05, tw = 0.04, L = y1 - y0, cy = (y0 + y1) / 2;
    addBox(parts, depth - 2 * tf, L, tw, x, cy, z, hex);
    for (const s of [-1, 1]) addBox(parts, tf, L, fw, x + s * (depth / 2 - tf / 2), cy, z, hex);
  };
  const ibS = (parts, p1, p2, depth, fw, hex, z) => {
    const tf = 0.05, tw = 0.04, dx = p2[0] - p1[0], dy = p2[1] - p1[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    addBeam(parts, [p1[0], p1[1], z], [p2[0], p2[1], z], tw, depth - 2 * tf, hex);
    for (const s of [-1, 1]) { const o = s * (depth / 2 - tf / 2); addBeam(parts, [p1[0] + nx * o, p1[1] + ny * o, z], [p2[0] + nx * o, p2[1] + ny * o, z], fw, tf, hex); }
  };
  const corrQuad = (parts, A, B, Cc, D, nn, amp, hex) => {                                      // ribbed sheet: A-B along the eave, D-Cc along the ridge, ribs run down the slope
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const u = sub(B, A), w = sub(D, A);
    let nrm = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const nl = Math.hypot(...nrm); nrm = nrm.map((v) => v / nl);
    const lp = (P, Q, t, o) => [P[0] + (Q[0] - P[0]) * t + nrm[0] * o, P[1] + (Q[1] - P[1]) * t + nrm[1] * o, P[2] + (Q[2] - P[2]) * t + nrm[2] * o];
    const v = [];
    for (let i = 0; i < nn; i++) {
      const t0 = i / nn, t1 = (i + 1) / nn, o0 = i % 2 ? amp : -amp, o1 = -o0;
      const a0 = lp(A, B, t0, o0), a1 = lp(A, B, t1, o1), d0 = lp(D, Cc, t0, o0), d1 = lp(D, Cc, t1, o1);
      v.push(...a0, ...a1, ...d1, ...a0, ...d1, ...d0);
    }
    parts.push({ g: triGeo(v), c: hex });
  };
  const panelAt = (kind, solid, glass, w, h, T) => {                                           // wall panel: ribbed siding or translucent fiberglass
    if (kind === 'siding') addCorrugated(solid, w, h, T, C.trim, 0.3, 0.04);
    else { const g = box(w, h, 0.05, 0, 0, 0); g.applyMatrix4(T); glass.push({ g, c: C.glass }); }
  };

  // floor slab, plinth walls, portal frames, purlins, girts
  addBox(R, WB, SL, LB, 0, SL / 2, 0, C.concrete);                                                // floor slab
  for (let k = 0; k < NF; k++) {
    const zk = zfr(k), end = k === 0 || k === NF - 1;
    for (let j = 0; j <= n; j++) {
      const x = xc(j);
      ibV(R, x, zk, 0, end ? FT : EV, 0.7, 0.3, C.steel);                                          // column (end frames are the tall door-pocket pilasters)
      addBox(R, 0.9, 0.05, 0.6, x, 0.025, zk, C.steel);                                            // base plate
      for (const [bx, bz] of [[-0.3, -0.2], [0.3, 0.2]]) addCylinder(R, 0.035, 0.035, 0.16, 4, x + bx, 0.11, zk + bz, 0, 0, 0, C.chrome);
      if (!end) addBox(R, 0.5, 0.35, 0.34, x, EV - 0.4, zk, steelDark);                             // knee splice block
    }
    for (let i = 0; i < n; i++) {
      const xl = xc(i), xm = xl + SW / 2, xr = xc(i + 1);
      ibS(R, [xl, EV], [xm, RIDGE], 0.62, 0.28, C.steel, zk);
      ibS(R, [xm, RIDGE], [xr, EV], 0.62, 0.28, C.steel, zk);
      for (const sgn of [1, -1]) {                                                                 // knee gusset plates under the rafters
        const x0 = sgn > 0 ? xl : xr, ph = (dx) => EV + dx * Math.tan(PA) - 0.31;
        addProfileZ(R, [[x0 + sgn * 0.35, EV - 1.3], [x0 + sgn * 0.35, ph(0.35)], [x0 + sgn * 2.8, ph(2.8)]], 0.04, zk, C.steel);
      }
      addBox(R, 0.5, 0.3, 0.34, xm, RIDGE + 0.1, zk, steelDark);                                   // apex plate
    }
  }
  // Z-purlins (full length) on each roof slope, eave struts, valley gutters between spans
  for (let i = 0; i < n; i++) {
    const xl = xc(i), xm = xl + SW / 2, xr = xc(i + 1);
    for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const side of [-1, 1]) {
      const x = side < 0 ? xl + (xm - xl) * t : xr - (xr - xm) * t;
      addBox(R, 0.1, 0.2, LB, x, EV + (SW / 2 - Math.abs(x - xm)) * Math.tan(PA) + 0.34, 0, C.accent);
    }
  }
  const girtYs = [3.6, 6.2, 8.8, 11.4, 14.0];
  for (const sx of [-1, 1]) for (const y of girtYs) addBox(R, 0.1, 0.16, LB - 0.4, sx * (WB / 2 - 0.45), y, 0, C.accent);

  // concrete plinth wall (both sides, 3 m) + side cladding: alternating dark ribbed siding and translucent fiberglass
  for (const sx of [-1, 1]) {
    addBox(R, 0.3, 3.0, LB - 0.4, sx * cladX, 1.5, 0, C.concrete);
    addBox(R, 0.5, 0.12, LB - 0.2, sx * (cladX + 0.05), 3.04, 0, C.concrete);                      // plinth cap
    for (let k = 0; k < NF - 1; k++) {
      const zc = (zfr(k) + zfr(k + 1)) / 2, w = FP - 0.36;
      panelAt((k + (sx > 0 ? 1 : 0)) % 2 ? 'glass' : 'siding', R, G, w, 11.8, xf(sx * (cladX + 0.0), 9.0, zc, sx * Math.PI / 2));
    }
    // eave gutter, downpipes, personnel door
    addBox(R, 0.36, 0.22, LB + 0.2, sx * (WB / 2 + 0.62), EV + 0.32, 0, C.accent);
    for (let k = 1; k < NF - 1; k++) addWire(R, [sx * (WB / 2 + 0.62), 0.1, zfr(k) + 0.3], [sx * (WB / 2 + 0.62), EV + 0.25, zfr(k) + 0.3], C.steel, 0.07, 6);
  }
  // valley gutters between spans and the continuous ridge vent
  for (let j = 1; j < n; j++) addBox(R, 0.9, 0.12, LB - 0.2, xc(j), EV + 0.58, 0, C.accent);
  for (let i = 0; i < n; i++) {
    const xm = xc(i) + SW / 2;
    addBox(R, 1.2, 0.5, LB - 0.4, xm, RIDGE + 0.8, 0, C.dark);                                    // ridge vent hood
    for (const sx of [-1, 1]) addLouvers(R, LB - 0.8, 0.4, xf(xm + sx * 0.61, RIDGE + 0.8, 0, sx * Math.PI / 2), C.frame, 0.1, 0.05, C.dark);
    addBox(R, 1.9, 0.06, LB - 0.2, xm, RIDGE + 1.06, 0, C.steel);
  }

  // roof sheet and roof lights
  const ys = (xoff) => EV + (SW / 2 - Math.abs(xoff)) * Math.tan(PA) + 0.55;
  for (let i = 0; i < n; i++) {
    const xl = xc(i), xm = xl + SW / 2, xr = xc(i + 1);
    const xlo = i === 0 ? xl - 0.7 : xl, xro = i === n - 1 ? xr + 0.7 : xr, zA = -LB / 2 + 0.1, zB = LB / 2 - 0.1;
    const nn = Math.round((zB - zA) / 0.4);
    corrQuad(R, [xlo, ys(xlo - xm), zA], [xlo, ys(xlo - xm), zB], [xm, ys(0), zB], [xm, ys(0), zA], nn, 0.045, C.siding);
    corrQuad(R, [xro, ys(xro - xm), zA], [xro, ys(xro - xm), zB], [xm, ys(0), zB], [xm, ys(0), zA], nn, 0.045, C.siding);
    for (let k = 1; k < NF - 2; k++) for (const side of [-1, 1]) {                                  // translucent roof lights between purlins
      if ((k + i + (side > 0 ? 1 : 0)) % 2) continue;
      const z0 = zfr(k) + 0.5, z1 = zfr(k + 1) - 0.5;
      const xa = side < 0 ? xl + (xm - xl) * 0.28 : xr - (xr - xm) * 0.28, xb = side < 0 ? xl + (xm - xl) * 0.7 : xr - (xr - xm) * 0.7;
      addPanel(G, [xa, ys(xa - xm) + 0.05, z0], [xa, ys(xa - xm) + 0.05, z1], [xb, ys(xb - xm) + 0.05, z1], [xb, ys(xb - xm) + 0.05, z0], C.glass, 0.04);
    }
  }

  // facades (front +z and rear -z): tall door-pocket pilasters, headers with chevrons, cladding, lettering band, door guides, motors, beacons
  const D_PH = 11.5;                                                                                 // door panel height
  const mkDoor = (node, xcn, zc, sz) => {
    const S = node.solid, GL = node.glass, ry = sz > 0 ? 0 : Math.PI, dzp = zc + sz * 0.35, yc = SL + D_PH / 2;
    addBox(S, PWd, D_PH, 0.06, xcn, yc, dzp, C.body);                                               // fabric panel
    for (let y = 1.5; y < D_PH - 0.5; y += 1.45) addBox(S, PWd - 0.5, 0.16, 0.14, xcn, SL + y, dzp + sz * 0.07, C.steel);   // wind bars
    for (let x = -PWd / 2 + 0.9; x < PWd / 2 - 0.5; x += 1.9) addBox(S, 0.12, D_PH - 0.8, 0.02, xcn + x, yc - 0.1, dzp + sz * 0.045, C.dark);   // lifting straps
    for (const s of [-1, 1]) addBox(S, 0.2, D_PH, 0.1, xcn + s * (PWd / 2 - 0.1), yc, dzp, C.dark);   // edge seals
    addBox(S, PWd, 0.6, 0.1, xcn, SL + 0.3, dzp + sz * 0.02, C.hazard);                              // hazard bottom bar
    for (let x = -PWd / 2 + 0.2; x < PWd / 2 - 0.5; x += 1.4) addProfileZ(S, [[xcn + x, SL], [xcn + x + 0.55, SL], [xcn + x + 0.85, SL + 0.6], [xcn + x + 0.3, SL + 0.6]], 0.03, dzp + sz * 0.08, C.hazardDark);
    const nv = SW > 30 ? 5 : 3;
    for (let k = 0; k < nv; k++) { const gx = xcn + (k - (nv - 1) / 2) * (PWd - 4) / (nv - 1); GL.push({ g: box(2.8, 0.7, 0.04, gx, SL + D_PH - 2.3, dzp + sz * 0.04), c: C.glass }); addBox(S, 3.0, 0.8, 0.02, gx, SL + D_PH - 2.3, dzp + sz * 0.02, C.dark); }   // vision strips
    // CE plate
    addBox(S, 1.4, 0.45, 0.03, xcn, SL + 1.5, dzp + sz * 0.09, C.dark);
  };
  const facade = (sz, withDoors) => {
    const zc = sz * LB / 2, ry = sz > 0 ? 0 : Math.PI, doors = sz > 0 ? doorsF : doorsR;
    const T = (x, y, dz) => xf(x, y, zc + sz * dz, ry);
    for (let i = 0; i < n; i++) {
      const xcn = xc(i) + SW / 2;
      addCorrugated(R, SW - 1.7, FT - 1.9 - (withDoors ? DH + 0.8 : 3.0), T(xcn, ((withDoors ? DH + 0.8 : 3.0) + FT - 1.9) / 2, 0.2), C.trim, 0.3, 0.04);
      if (withDoors) {
        addBox(R, SW - 0.7, 0.7, 0.3, xcn, DH + 0.45, zc, C.steel);                                  // header beam over the opening
        for (const s of [-1, 1]) addHazard(R, 3.2, 0.42, T(xcn + s * (SW / 2 - 2.4), DH + 0.3, 0.19), C.hazard, C.hazardDark, 0.7, 0.04);   // low-clearance chevrons
        mkDoor(doors[i], xcn, zc, sz);
        for (const s of [-1, 1]) {                                                                   // C-section guide channels outside the pilasters
          const gx = xcn + s * (PWd / 2 + 0.05 - 0.2);
          addBox(R, 0.05, 24.2, 0.42, gx + s * 0.17, 12.1, zc + sz * 0.36, C.steel);
          for (const dz of [0.17, 0.55]) addBox(R, 0.4, 24.2, 0.05, gx, 12.1, zc + sz * dz, C.steel);
          addBox(R, 0.34, 0.5, 0.42, gx, 24.5, zc + sz * 0.36, steelDark);                           // top roller housing
        }
        addBox(R, 3.0, 1.1, 1.3, xcn, FT + 0.55, zc + sz * 0.1, C.body);                              // drive motor housing on the parapet
        addCylinder(R, 0.28, 0.28, 3.4, 10, xcn, FT + 0.55, zc + sz * 0.1 + sz * 0.7, 0, 0, Math.PI / 2, C.steel);   // drum / shaft end
        for (const s of [-1, 1]) {                                                                   // door-motion amber beacons + floodlights
          const bx = xcn + s * (SW / 2 - 1.5);
          addBox(R, 0.34, 0.34, 0.2, bx, DH + 1.0, zc + sz * 0.25, C.dark);
          G.push({ g: box(0.24, 0.24, 0.05, bx, DH + 1.0, zc + sz * 0.365), c: C.beacon });
          const L1 = [], L2 = []; addLamp(L1, L2, 0, 0, 0, 0.7, 0.4, 0.25, 0, C.frame, C.light, 0);
          place(L1, R, xf(bx - s * 1.0, DH + 1.0, zc + sz * 0.3, ry, 0.5)); place(L2, G, xf(bx - s * 1.0, DH + 1.0, zc + sz * 0.3, ry, 0.5));
        }
        // trench-drain grating across the threshold
        grate(R, PWd - 0.6, 0.7, xf(xcn, SL + 0.01, zc + sz * 1.25, 0), C.dark, C.steel, 0, C.frame);
        if (n > 1 || sz > 0) addText(R, 'BAY ' + (i + 1), 1.8, 0, 17.6, C.white, 0.06, T(xcn, 0, 0.26), 0.28);
      } else {                                                                                       // solid rear wall of the single mega-bay
        addBox(R, SW - 0.7, 3.0, 0.3, xcn, 1.5, zc, C.concrete);
        G.push({ g: box(SW - 3, 3.6, 0.05, xcn, 7.2, 0), c: C.glass }); G[G.length - 1].g.applyMatrix4(T(0, 0, -0.04 + 0.06));
      }
    }
    // lettering band + parapet cap + girts + pilaster stiffeners
    addBox(R, WB - 0.9, 1.7, 0.14, 0, FT - 1.05, zc + sz * 0.22, C.accent);
    addBox(R, WB + 0.8, 0.3, 1.0, 0, FT + 0.12, zc, C.steel);
    addText(R, sz > 0 ? 'HEAVY MAINTENANCE' : (n > 1 ? 'DRIVE-THROUGH' : 'HEAVY MAINTENANCE'), 1.1, 0, FT - 1.05 - 0.55, C.white, 0.06, T(0, 0, 0.3), 0.16);
    addBox(R, 2.2, 0.9, 0.06, WB / 2 - 1.6, FT - 3.0, zc + sz * 0.26, C.hazard);                    // unit plate
    addText(R, tag, 0.5, 0, FT - 3.0 - 0.25, C.hazardDark, 0.04, T(WB / 2 - 1.6, 0, 0.3), 0.08);
    // pilaster bases protected by hazard bollards
    for (let j = 0; j <= n; j++) for (const s of [-1, 1]) addBollard(R, xc(j) + s * 0.9, zc + sz * 2.4, 1.1, C.hazard, C.hazardDark, C.dark);
  };
  facade(1, true);
  facade(-1, n > 1);

  // 50-ton bridge crane (middle bay): runway beams on corbels, interior + exterior runway, bridge, trolley, hoist, festoon cables
  const xrL = xc(cb) + 0.6, xrR = xc(cb + 1) - 0.6, SPN = xrR - xrL;
  const runway = (z0, z1) => {
    const L = z1 - z0, zm = (z0 + z1) / 2;
    for (const x of [xrL, xrR]) {
      addBox(R, 0.05, 0.7, L, x, 8.2, zm, C.steel);                                                   // web
      for (const y of [8.575, 7.825]) addBox(R, 0.42, 0.05, L, x, y, zm, C.steel);                    // flanges
      addBox(R, 0.1, 0.1, L, x, 8.65, zm, C.wear);                                                    // crane rail
      for (let z = z0 + 1.2; z < z1 - 0.5; z += 2.75) addBox(R, 0.02, 0.62, 0.3, x, 8.2, z, C.steel);  // web stiffeners
      for (const z of [z0 + 0.2, z1 - 0.2]) { addBox(R, 0.32, 0.5, 0.3, x, 9.0, z, C.hazard); addBox(R, 0.34, 0.1, 0.32, x, 9.3, z, C.hazardDark); }   // end stops
    }
  };
  runway(-LB / 2 + 0.4, LB / 2 - 0.4);
  runway(LB / 2 + 0.9, LB / 2 + 14.2);                                                                // exterior extension over the apron
  for (let k = 1; k < NF - 1; k++) for (const [x, s] of [[xrL, 1], [xrR, -1]]) {                         // corbels on the column faces
    const zk = zfr(k);
    addBox(R, 0.5, 0.45, 0.36, x, 7.45, zk, steelDark);
    addBeam(R, [x - s * 0.22, 6.2, zk], [x - s * 0.2, 7.3, zk], 0.06, 0.2, C.steel);
  }
  for (const [x] of [[xrL], [xrR]]) for (const z of [LB / 2 + 5.4, LB / 2 + 13.6]) {                    // exterior runway legs
    ibV(R, x, z, 0, 7.8, 0.4, 0.4, C.steel);
    addBox(R, 0.9, 0.05, 0.9, x, 0.025, z, C.steel);
    addBox(R, 0.5, 0.2, 0.5, x, 7.7, z, steelDark);
    for (const [bx, bz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) addCylinder(R, 0.035, 0.035, 0.16, 5, x + bx, 0.1, z + bz, 0, 0, 0, C.chrome);
    addBollard(R, x + (x < xCB ? 1.0 : -1.0), z, 1.1, C.hazard, C.hazardDark, C.dark);
  }
  for (const x of [xrL, xrR]) { addWire(R, [x, 0.3, LB / 2 + 5.4], [x, 7.4, LB / 2 + 13.6], C.steel, 0.05, 5); addWire(R, [x, 0.3, LB / 2 + 13.6], [x, 7.4, LB / 2 + 5.4], C.steel, 0.05, 5); }   // leg X-bracing

  // festoon: carts on a small track, cable loops hanging between them
  const festoon = (parts, P0, P1, sagMax) => {
    const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]), nC = clamp(Math.round(L / 1.25), 4, 22), sp = L / nC, sag = clamp(sp * 0.55, 0.25, sagMax);
    const at = (t, dy = 0) => [P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t + dy, P0[2] + (P1[2] - P0[2]) * t];
    addBeam(parts, P0, P1, 0.1, 0.1, C.steel);
    for (let i = 0; i <= nC; i++) { const q = at(i / nC, -0.1); addBox(parts, 0.15, 0.14, 0.15, q[0], q[1], q[2], C.hazard); }
    for (let i = 0; i < nC; i++) {
      const t0 = i / nC, d = 1 / nC;
      addSweep(parts, catmull([at(t0, -0.18), at(t0 + d * 0.25, -0.18 - sag * 0.65), at(t0 + d * 0.5, -0.18 - sag), at(t0 + d * 0.75, -0.18 - sag * 0.65), at(t0 + d, -0.18)], 2), 0.03, 4, C.dark, false);
    }
  };
  const fx = xrL + 0.55, fy = 7.55, zbr = zBridge - 2.6;
  if (cranePos === 'Outside') {
    festoon(R, [fx, fy, -LB / 2 + 0.9], [fx, fy, LB / 2 - 1.0], 1.0);
    festoon(R, [fx, fy, LB / 2 + 1.4], [fx, fy, Math.max(LB / 2 + 4.4, zbr)], 1.0);
  } else festoon(R, [fx, fy, -LB / 2 + 0.9], [fx, fy, Math.max(-LB / 2 + 3.4, zbr)], 1.0);
  for (let z = -LB / 2 + 2; z < LB / 2 - 1; z += 3.0) addBox(R, 0.6, 0.05, 0.12, xrL + 0.28, 7.72, z, C.steel);   // track hangers
  addBox(R, 0.5, 0.7, 0.4, fx, 7.6, -LB / 2 + 0.5, C.dark);                                           // power feed box
  addBox(R, 0.3, 0.2, 0.02, fx, 7.7, -LB / 2 + 0.72, C.hazard);

  // bridge: twin box girders, end trucks with chevron bumpers, walkway, operator cab, bridge festoon
  const zb = zBridge, BR = bridge.solid, BG = bridge.glass;
  for (const gz of [-1.3, 1.3]) {
    addBox(BR, SPN + 1.0, 1.4, 0.7, xCB, 10.65, zb + gz, C.body);                                       // box girder
    for (const y of [9.99, 11.31]) addBox(BR, SPN + 1.02, 0.1, 0.74, xCB, y, zb + gz, C.frame);        // chord bands
    for (let x = xrL + 0.6; x < xrR - 0.3; x += 2.0) addBox(BR, 0.06, 1.3, 0.78, x, 10.65, zb + gz, C.body);   // diaphragm ribs
    addBox(BR, SPN + 1.0, 0.12, 0.12, xCB, 11.4, zb + gz, C.wear);                                      // trolley rail
  }
  for (const x of [xrL, xrR]) {
    addBox(BR, 0.7, 0.7, 4.4, x, 9.6, zb, C.body);                                                     // end truck
    addBox(BR, 0.4, 0.8, 4.6, x, 9.6, zb, C.frame);
    for (const dz of [-1.7, 1.7]) {
      addAxleX(BR, 0.3, 0.24, 14, x, 9.0, zb + dz, C.steel);
      for (const s of [-1, 1]) addAxleX(BR, 0.36, 0.04, 14, x + s * 0.13, 9.0, zb + dz, C.wear);       // wheel flanges
    }
    addCylinder(BR, 0.22, 0.22, 0.9, 10, x + (x < xCB ? 0.55 : -0.55), 9.7, zb + 0.5, Math.PI / 2, 0, 0, C.frame);   // drive motor
    addBox(BR, 0.5, 0.5, 0.5, x + (x < xCB ? 0.55 : -0.55), 9.7, zb - 0.5, C.dark);                     // gearbox
    for (const s of [-1, 1]) addHazard(BR, 0.7, 0.5, xf(x, 9.6, zb + s * 2.34, s > 0 ? 0 : Math.PI), C.hazard, C.hazardDark, 0.16, 0.05);   // bumpers
  }
  grate(BR, 0.7, SPN, xf(xCB, 10.0, zb - 1.3 - 0.35 - 0.35, Math.PI / 2), C.dark, C.steel, 0.1, C.frame);   // walkway
  addRail(BR, [[xrL, 10.0, zb - 2.35], [xrR, 10.0, zb - 2.35]], C.hazard, { h: 1.05, gap: 2.2, kick: 0 });
  for (let x = xrL + 0.8; x < xrR - 0.4; x += 3.2) addBeam(BR, [x, 10.0, zb - 1.65], [x, 10.0, zb - 2.35], 0.1, 0.1, C.frame);
  // operator cab slung under the +z girder, west end
  const cabX = xrL + 2.6, cabZ = zb + 1.3, cabY = 8.8;
  addBox(BR, 2.0, 0.12, 1.9, cabX, cabY - 1.0, cabZ, C.frame);
  for (const [dx, dz] of [[-0.94, -0.88], [0.94, -0.88], [-0.94, 0.88], [0.94, 0.88]]) addBox(BR, 0.08, 1.8, 0.08, cabX + dx, cabY, cabZ + dz, C.frame);
  addBox(BR, 2.1, 0.1, 2.0, cabX, cabY + 0.95, cabZ, C.body);
  for (const [w, d, dx, dz] of [[1.84, 0.06, 0, -0.9], [1.84, 0.06, 0, 0.9]]) { addBox(BR, w, 0.6, d, cabX + dx, cabY - 0.6, cabZ + dz, C.body); BG.push({ g: box(w - 0.1, 1.0, 0.04, cabX + dx, cabY + 0.25, cabZ + dz), c: C.glass }); }
  for (const s of [-1, 1]) { addBox(BR, 0.06, 0.6, 1.7, cabX + s * 0.97, cabY - 0.6, cabZ, C.body); BG.push({ g: box(0.04, 1.0, 1.6, cabX + s * 0.97, cabY + 0.25, cabZ), c: C.glass }); }
  addBox(BR, 0.7, 0.5, 0.4, cabX + 0.1, cabY - 0.55, cabZ + 0.3, C.dark);                              // control desk
  BG.push({ g: box(0.16, 0.12, 0.16, cabX, cabY + 1.08, cabZ), c: C.signal });                         // red warning lamp
  for (const dx of [-0.9, 0.9]) addBeam(BR, [cabX + dx, cabY + 0.9, cabZ - 0.5], [cabX + dx, 9.95, cabZ - 0.5], 0.1, 0.1, C.frame);   // hangers
  // bridge festoon along the +z girder to the trolley
  festoon(BR, [xrL + 0.9, 10.95, zb + 1.3 + 0.55], [xCB - 1.7, 10.95, zb + 1.3 + 0.55], 0.9);
  for (let x = xrL + 1.5; x < xCB - 1.6; x += 3.0) addBox(BR, 0.06, 0.1, 0.3, x, 10.95, zb + 1.3 + 0.42, C.steel);

  // trolley: deck on rails, motors, tall hoist housing with louvres and SWL plate
  const TR = trolley.solid, TG = trolley.glass;
  for (const dz of [-1.3, 1.3]) for (const dx of [-1.0, 1.0]) addCylinder(TR, 0.2, 0.2, 0.16, 10, xCB + dx, 11.66, zb + dz, Math.PI / 2, 0, 0, C.steel);
  addBox(TR, 2.6, 0.35, 3.0, xCB, 11.93, zb, C.frame);
  addBox(TR, 2.4, 2.45, 2.6, xCB, 13.325, zb, C.body);                                                  // hoist housing
  addBox(TR, 2.5, 0.08, 2.7, xCB, 14.58, zb, C.frame);
  for (const s of [-1, 1]) {
    addLouvers(TR, 1.4, 1.2, xf(xCB + s * 1.21, 13.4, zb, s * Math.PI / 2), C.frame, 0.14, 0.06, C.body);
    addCylinder(TR, 0.3, 0.3, 0.8, 10, xCB + s * 1.7, 12.7, zb + 0.6, 0, 0, Math.PI / 2, C.frame);     // motors
    addCylinder(TR, 0.4, 0.4, 0.5, 10, xCB + s * 1.45, 12.7, zb - 0.7, 0, 0, Math.PI / 2, C.steel);    // gearbox drums
    addBox(TR, 0.45, 0.9, 0.04, xCB + s * 0.6, 13.3, zb + 1.32, C.dark);
  }
  addBox(TR, 1.5, 0.42, 0.03, xCB, 13.35, zb + 1.32, C.dark);
  addText(TR, 'SWL 50 T', 0.28, 0, 13.22, C.white, 0.012, xf(xCB, 0, zb + 1.345), 0.045);
  addBox(TR, 0.3, 0.2, 0.3, xCB, 14.72, zb, C.dark);
  TG.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8).translate(xCB, 14.9, zb), c: C.signal });   // warning lamp
  grate(TR, 0.7, 2.4, xf(xCB + 1.9, 12.12, zb, Math.PI / 2 * 0), C.dark, C.steel, 0, C.frame);  // service platform on the housing side
  addRail(TR, [[xCB + 1.55, 12.12, zb - 1.2], [xCB + 2.25, 12.12, zb - 1.2], [xCB + 2.25, 12.12, zb + 1.2], [xCB + 1.55, 12.12, zb + 1.2]], C.hazard, { h: 0.95, gap: 1.4, kick: 0.08 });

  // hoist: rope (hidden inside the housing), sheave block with hazard cheeks, hook
  const HO = hoist.solid;
  for (const dx of [-0.3, 0.3]) for (const dz of [-0.18, 0.18]) addWire(HO, [xCB + dx, 5.9, zb + dz], [xCB + dx, 13.0, zb + dz], C.dark, 0.03, 5);
  addBox(HO, 0.9, 0.7, 0.5, xCB, 5.5, zb, C.hazard);
  for (const s of [-1, 1]) addBox(HO, 0.9, 0.7, 0.04, xCB, 5.5, zb + s * 0.27, C.hazardDark);
  for (const dx of [-0.3, 0.3]) addCylinder(HO, 0.27, 0.27, 0.46, 12, xCB + dx, 5.82, zb, Math.PI / 2, 0, 0, C.steel);   // sheaves
  addCylinder(HO, 0.1, 0.1, 0.4, 8, xCB, 5.0, zb, 0, 0, 0, C.chrome);                                  // shank
  addSweep(HO, [[xCB, 5.0, zb], [xCB, 4.5, zb], [xCB, 4.1, zb], [xCB + 0.18, 3.78, zb], [xCB + 0.42, 3.62, zb], [xCB + 0.66, 3.74, zb], [xCB + 0.74, 4.0, zb], [xCB + 0.62, 4.22, zb]], 0.1, 6, C.frame, true);
  addBox(HO, 0.06, 0.2, 0.1, xCB + 0.55, 4.28, zb, C.hazard);                                           // safety latch
  addText(HO, 'SWL 50 T', 0.14, 0, 5.45, C.hazardDark, 0.01, xf(xCB, 0, zb + 0.26), 0.025);

  // aprons, personnel doors, roof-access ladder, ground facilities (muster point, eyewash, foam stations)
  const AZ1 = LB / 2 + 38;
  addBox(R, WB + 8, SL, AZ1 - LB / 2, 0, SL / 2, (LB / 2 + AZ1) / 2, C.concrete);                       // front apron
  if (n > 1) addBox(R, WB + 8, SL, 10, 0, SL / 2, -LB / 2 - 5, C.concrete);                             // rear apron (drive-through)
  for (let z = LB / 2 + 6; z < AZ1 - 1; z += 6) addBox(R, WB + 8, 0.01, 0.06, 0, SL + 0.004, z, C.frame);       // saw-cut joints
  for (let x = -WB / 2 - 4 + 8; x < WB / 2 + 4 - 1; x += 8) addBox(R, 0.06, 0.01, AZ1 - LB / 2, x, SL + 0.004, (LB / 2 + AZ1) / 2, C.frame);
  for (const sx of [-1, 1]) {                                                                          // personnel door on the plinth wall with a hazard step and canopy
    const dz = (zfr(2) + zfr(3)) / 2, wx = sx * (WB / 2);
    addBox(R, 0.08, 2.3, 1.2, wx, 1.27, dz, C.body);
    for (const e of [-1, 1]) addBox(R, 0.12, 2.42, 0.1, wx, 1.27, dz + e * 0.66, C.steel);
    addBox(R, 0.12, 0.1, 1.4, wx, 2.5, dz, C.steel);
    addBox(R, 0.04, 0.5, 0.9, sx * (WB / 2 + 0.06), 0.4, dz, C.hazard);
    addBox(R, 0.5, 0.18, 1.6, sx * (WB / 2 + 0.55), 0.09 + SL, dz, C.concrete);
    addBox(R, 0.7, 0.05, 1.8, sx * (WB / 2 + 0.35), 2.9, dz, C.accent);
    addBox(R, 0.1, 0.1, 0.1, sx * (WB / 2 + 0.1), 1.2, dz + 0.5, C.chrome);
    addBox(R, 0.05, 0.22, 0.6, wx + sx * 0.05, 2.7, dz, C.sign);                                       // exit sign
    addText(R, 'EXIT', 0.14, 0, 2.62, C.white, 0.01, xf(wx + sx * 0.08, 0, dz, sx * Math.PI / 2), 0.03);
  }
  {                                                                                                    // roof-access cage ladder on the west side wall (ends under the eave)
    const lz = (zfr(5) + zfr(6)) / 2;
    const L = [];
    for (const e of [-1, 1]) addWire(L, [e * 0.2, SL, 0], [e * 0.2, 9.0, 0], C.steel, 0.025, 4);
    for (let y = SL + 0.4; y < 9.0; y += 0.45) addWire(L, [-0.2, y, 0], [0.2, y, 0], C.steel, 0.016, 4);
    addCageLadder(L, 0, 0, 9.0, EV - 0.5, C.steel, C.steel, 1);
    place(L, R, xf(-WB / 2 + 0.02, 0, lz, -Math.PI / 2));
    addBox(R, 0.06, 0.06, 0.06, -WB / 2 - 0.02, EV - 0.4, lz, C.hazard);
  }
  addEyewash(R, xf(WB / 2 + 2.6, SL, 12.5, Math.PI / 2), C.hazard, C.frame, C.steel, C.sign, C.white);
  addMusterSign(R, xf(WB / 2 + 2.8, SL, 26.0, 0), C.steel, C.sign, C.white);
  addFoamStation(R, xf(WB / 2 + 0.15, SL, (zfr(7) + zfr(8)) / 2, Math.PI / 2), C.signal, C.dark, C.steel, C.white);
  addFoamStation(R, xf(-WB / 2 - 0.15, SL, (zfr(7) + zfr(8)) / 2, -Math.PI / 2), C.signal, C.dark, C.steel, C.white);

  // washdown rack (optional): bunded pad, trench grates, water monitors on towers, lance rack, settlement chambers, separators, pump skid
  const pipe = (pts, r, hexP, hexF) => {
    for (let i = 0; i < pts.length - 1; i++) addWire(R, pts[i], pts[i + 1], hexP, r, 8);
    for (const q of pts) addCylinder(R, r * 1.5, r * 1.5, 0.06, 8, q[0], q[1], q[2], 0, 0, 0, hexF);
  };
  const jet = (parts, p0, dir, len, r0, r1, hex) => {
    const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
    const geo = new THREE.CylinderGeometry(r1, r0, len, 8, 1, true);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    const mid = new THREE.Vector3(p0[0], p0[1], p0[2]).add(d.clone().multiplyScalar(len / 2));
    geo.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
    parts.push({ g: geo, c: hex });
  };
  if (wash) {
    const px0 = xCB - 8.2, px1 = xCB + 8.2, pz0 = LB / 2 + 2.6, pz1 = LB / 2 + 24;
    for (const x of [px0, px1]) {                                                                      // bund kerbs with hazard top strips
      addBox(R, 0.3, 0.28, pz1 - pz0, x, SL + 0.14, (pz0 + pz1) / 2, C.concrete);
      for (let z = pz0 + 0.3; z < pz1 - 0.5; z += 1.6) addBox(R, 0.32, 0.02, 0.8, x, SL + 0.29, z, C.hazard);
    }
    for (const z of [LB / 2 + 6, LB / 2 + 12, LB / 2 + 18]) {                                          // mud-settling trench grates
      for (const e of [-1, 1]) addBox(R, 16.2, 0.07, 0.08, xCB, SL + 0.035, z + e * 0.5, C.steel);
      grate(R, 16.0, 0.9, xf(xCB, SL + 0.01, z), C.dark, C.steel, 0, C.frame);
    }
    for (const s of [-1, 1]) {                                                                         // supply mains, branches, valve boxes
      const mx = xCB + s * 10.6;
      pipe([[mx, 0.35, LB / 2 + 4.0], [mx, 0.35, LB / 2 + 10], [mx, 0.35, LB / 2 + 16]], 0.12, C.steel, C.brass);
      for (const z of [29.5, 38.0]) {
        addWire(R, [mx, 0.35, z], [xCB + s * 9.5, 0.35, z], C.steel, 0.09, 8);
        addBox(R, 0.5, 0.4, 0.4, xCB + s * 9.95, 0.32, z + 0.55, C.body);
        addCylinder(R, 0.12, 0.12, 0.04, 8, xCB + s * 9.95, 0.55, z + 0.55, 0, 0, 0, C.hazard);
      }
    }
    {                                                                                                  // pump skid and control cabinet (east side, clear of the runway legs)
      const sx = xCB + 14.6, sz = LB / 2 + 9.0;
      addBox(R, 1.8, 0.2, 3.4, sx, 0.22, sz, C.frame);
      for (const dz of [-0.9, 0.9]) {
        addCylinder(R, 0.32, 0.32, 1.0, 12, sx, 0.72, sz + dz, 0, 0, Math.PI / 2, C.body);
        addCylinder(R, 0.28, 0.28, 0.5, 12, sx - 0.7, 0.72, sz + dz, 0, 0, Math.PI / 2, C.steel);
        addBox(R, 0.5, 0.4, 0.4, sx + 0.65, 0.5, sz + dz, steelDark);
        addCylinder(R, 0.1, 0.1, 0.6, 8, sx - 0.2, 1.1, sz + dz, 0, 0, 0, C.brass);
      }
      addWire(R, [sx - 0.95, 0.72, sz - 0.9], [sx - 0.95, 0.72, sz + 0.9], C.steel, 0.1, 8);
      addBox(R, 1.0, 1.9, 0.7, sx + 0.1, 1.15, sz + 2.5, C.body);
      addLouvers(R, 0.7, 0.8, xf(sx + 0.1, 1.1, sz + 2.86), C.frame, 0.14, 0.06, C.body);
      addText(R, 'PUMP', 0.16, 0, 1.9, C.hazardDark, 0.012, xf(sx + 0.1, 0, sz + 2.86), 0.03);
      pipe([[sx - 0.95, 0.72, sz], [xCB + 10.6, 0.35, sz], [xCB + 10.6, 0.35, LB / 2 + 10]], 0.12, C.steel, C.brass);
    }
    // water monitors on grated towers (the rotating head lives in the monitor node)
    monDef.forEach(([s, zz], i) => {
      const tx = xCB + s * 9.2, dirx = -s, nd = monitors[i];
      addBox(R, 0.4, 4.3, 0.4, tx, 2.15, zz, C.steel);
      addBox(R, 0.9, 0.06, 0.9, tx, 0.03, zz, C.steel);
      addCylinder(R, 0.26, 0.26, 0.1, 12, tx, 4.35, zz, 0, 0, 0, C.steel);
      addCylinder(R, 0.1, 0.1, 0.3, 8, tx, 4.45, zz, 0, 0, 0, C.body);
      grate(R, 1.5, 1.5, xf(tx, 3.4, zz), C.dark, C.steel, 0.1, C.frame);
      addRail(R, [[tx - 0.75, 3.4, zz - 0.75], [tx + 0.75, 3.4, zz - 0.75], [tx + 0.75, 3.4, zz + 0.75], [tx - 0.75, 3.4, zz + 0.75], [tx - 0.75, 3.4, zz - 0.75]], C.hazard, { h: 1.05, gap: 1.5, kick: 0 });
      addCageLadder(R, tx, zz - 0.95, 0.2, 3.5, C.steel, C.steel, -1);
      addWire(R, [tx + s * 0.32, 0.35, zz], [tx + s * 0.32, 4.1, zz], C.steel, 0.08, 8);
      addWire(R, [tx + s * 0.32, 4.1, zz], [tx, 4.5, zz], C.steel, 0.08, 8);
      addCylinder(R, 0.12, 0.12, 0.05, 8, tx + s * 0.32, 2.4, zz, 0, 0, 0, C.brass);
      const M = nd.solid, MG = nd.glass, ay = 5.15, cp = Math.cos(12 * Math.PI / 180), sp = Math.sin(12 * Math.PI / 180), bl = 1.5;
      addCylinder(M, 0.22, 0.22, 0.1, 12, tx, 4.6, zz, 0, 0, 0, C.steel);
      addCylinder(M, 0.1, 0.1, 0.55, 8, tx, 4.9, zz, 0, 0, 0, C.body);
      addBlob(M, 0.17, 0, tx, ay, zz, C.brass);
      addWire(M, [tx, ay, zz], [tx + dirx * bl * cp, ay - bl * sp, zz], C.body, 0.1, 10);
      addWire(M, [tx + dirx * bl * cp, ay - bl * sp, zz], [tx + dirx * (bl + 0.3) * cp, ay - (bl + 0.3) * sp, zz], C.brass, 0.07, 8);
      addBox(M, 0.08, 0.5, 0.08, tx + dirx * 0.7 * cp, ay + 0.3, zz, C.steel);                          // handle
      addCylinder(M, 0.22, 0.22, 0.05, 10, tx - dirx * 0.1, ay + 0.45, zz, 0, 0, 0, C.hazard);           // handwheel
      const a = 26 * Math.PI / 180;
      jet(MG, [tx + dirx * (bl + 0.3) * cp, ay - (bl + 0.3) * sp, zz], [dirx * Math.cos(a), -Math.sin(a), 0], 7.0, 0.04, 0.35, C.glass);
    });
    {                                                                                                  // lance rack with hose reels (west side, clear of the runway legs)
      const rx = xCB - 14.4, rz = LB / 2 + 9;
      for (const dz of [-1.7, 1.7]) addBox(R, 0.18, 2.5, 0.18, rx, 1.25, rz + dz, C.steel);
      addBox(R, 0.2, 0.2, 3.9, rx, 2.45, rz, C.steel);
      for (let k = 0; k < 6; k++) {
        const z = rz - 1.25 + k * 0.5;
        addWire(R, [rx + 0.1, 2.2, z], [rx + 0.38, 0.45, z], C.steel, 0.025, 5);
        addBox(R, 0.1, 0.1, 0.1, rx + 0.1, 2.28, z, C.hazard);
        addBox(R, 0.16, 0.1, 0.1, rx + 0.4, 0.4, z, C.brass);
      }
      for (const dz of [-1.7, 1.7]) {
        const rzz = rz + dz;
        addBox(R, 0.5, 0.12, 0.12, rx - 0.25, 1.5, rzz, C.steel);                                      // arm from the post to the reel
        addAxleX(R, 0.5, 0.2, 16, rx - 0.6, 1.5, rzz, C.body);
        for (const e of [-1, 1]) addAxleX(R, 0.62, 0.03, 16, rx - 0.6 + e * 0.12, 1.5, rzz, C.dark);
        addAxleX(R, 0.14, 0.34, 8, rx - 0.6, 1.5, rzz, C.steel);
        addHose(R, [[rx - 0.6, 1.0, rzz], [rx - 0.3, 0.5, rzz + dz * 0.1], [rx + 0.3, 0.15, rzz + dz * 0.25], [rx + 1.2, 0.1, rzz + dz * 0.3]], 0.06, C.dark, C.steel, C.brass, 0.8);
      }
      addBox(R, 0.04, 0.4, 1.2, rx - 0.12, 2.0, rz, C.hazard);
      addText(R, 'LANCES', 0.2, 0, 1.9, C.hazardDark, 0.01, xf(rx - 0.15, 0, rz, -Math.PI / 2), 0.035);
    }
    for (const s of [-1, 1]) {                                                                         // settlement chambers and horizontal oil-water separators
      const cx = xCB + s * 3.6, cz = LB / 2 + 26.2, tz2 = LB / 2 + 31.4, tr = 1.15, ty = SL + 0.7 + tr;
      addBox(R, 4.4, 0.9, 2.2, cx, SL + 0.45, cz, C.concrete);
      grate(R, 3.6, 1.6, xf(cx, SL + 0.9, cz), C.dark, C.steel, 0, C.frame);
      addRail(R, [[cx - 2.2, SL + 0.9, cz - 1.1], [cx + 2.2, SL + 0.9, cz - 1.1], [cx + 2.2, SL + 0.9, cz + 1.1], [cx - 2.2, SL + 0.9, cz + 1.1], [cx - 2.2, SL + 0.9, cz - 1.1]], C.hazard, { h: 0.95, gap: 2.2, kick: 0 });
      pipe([[cx, 0.4, LB / 2 + 24.0], [cx, 0.4, cz - 1.1]], 0.12, C.steel, C.brass);
      pipe([[cx, 0.4, cz + 1.1], [cx, 0.4, tz2 - 3.9]], 0.12, C.steel, C.brass);
      addCylinder(R, tr, tr, 7.0, 18, cx, ty, tz2, Math.PI / 2, 0, 0, C.steel);                       // horizontal tank
      for (const e of [-1, 1]) addBlob(R, tr, 1, cx, ty, tz2 + e * 3.5, C.steel, 1, 1, 0.38);
      for (const dz of [-2.4, 0, 2.4]) {
        addBox(R, 1.9, 0.7, 0.5, cx, SL + 0.35, tz2 + dz, C.concrete);
        addBeam(R, [cx - 1.18, ty - 0.2, tz2 + dz], [cx + 1.18, ty - 0.2, tz2 + dz], 0.14, 0.08, steelDark, [0, 0, 1]);
      }
      for (const dz of [-3.0, 3.0]) addCylinder(R, 1.17, 1.17, 0.12, 18, cx, ty, tz2 + dz, Math.PI / 2, 0, 0, C.hazard);   // hazard bands
      for (const dz of [-1.5, 0.2]) {                                                                 // manway stacks
        addCylinder(R, 0.4, 0.4, 0.4, 10, cx, ty + tr + 0.15, tz2 + dz, 0, 0, 0, C.steel);
        addCylinder(R, 0.46, 0.46, 0.06, 10, cx, ty + tr + 0.38, tz2 + dz, 0, 0, 0, C.frame);
        for (let b = 0; b < 6; b++) { const a = b / 6 * Math.PI * 2; addBox(R, 0.06, 0.05, 0.06, cx + Math.cos(a) * 0.42, ty + tr + 0.42, tz2 + dz + Math.sin(a) * 0.42, C.chrome); }
      }
      addWire(R, [cx, ty + tr, tz2 - 3.0], [cx, ty + tr + 2.0, tz2 - 3.0], C.steel, 0.07, 6);           // vent stack
      addCylinder(R, 0.14, 0.14, 0.08, 8, cx, ty + tr + 2.04, tz2 - 3.0, 0, 0, 0, C.frame);
      const wy = ty + tr + 0.6;                                                                         // top walkway on stilts, reached by a cage ladder at the far end
      grate(R, 0.9, 6.6, xf(cx, wy, tz2 + 1.0), C.dark, C.steel, 0.1, C.frame);
      for (const dz of [-1.6, 3.4]) addBox(R, 0.08, 0.6, 0.08, cx, ty + tr + 0.3, tz2 + dz, C.frame);
      addRail(R, [[cx - 0.45, wy, tz2 - 2.3], [cx - 0.45, wy, tz2 + 4.3], [cx + 0.45, wy, tz2 + 4.3], [cx + 0.45, wy, tz2 - 2.3]], C.hazard, { h: 0.95, gap: 2.2, kick: 0 });
      addCageLadder(R, cx, tz2 + 4.9, 0.2, wy + 0.2, C.steel, C.steel, 1);
      addText(R, 'OIL WATER', 0.34, 0, ty - 0.13, C.white, 0.015, xf(cx + s * (tr + 0.02), 0, tz2, s * Math.PI / 2), 0.04);
    }
  }

  // interior: floor markings, column guards and panels, grated mezzanine with stair + tool crib, lube station, high-bay led lights
  const MW = 5.4, ML = 16.5, mx0 = xc(0) + 0.45, mx1 = mx0 + MW, mz0 = -LB / 2 + 0.6, mz1 = mz0 + ML, MY = 4.6;
  for (let i = 0; i < n; i++) {                                                                        // yellow lane lines + stencilled floor tag
    const xl = xc(i), xr = xc(i + 1), xcn = xl + SW / 2;
    for (const side of [-1, 1]) {
      const x = side < 0 ? xl + 1.9 : xr - 1.9, z0 = (i === 0 && side < 0) ? mz1 + 1.2 : -LB / 2 + 1.5, z1 = LB / 2 - 1.5;
      addBox(R, 0.18, 0.01, z1 - z0, x, SL + 0.005, (z0 + z1) / 2, C.hazard);
    }
    addText(R, tag, 1.2, 0, 0, C.hazard, 0.01, xf(xcn, SL + 0.01, -2.0, 0, -Math.PI / 2), 0.2);
  }
  for (let k = 1; k < NF - 1; k++) for (let j = 0; j <= n; j++) {                                      // hazard column guards and electrical panels
    const zk = zfr(k), inw = j === 0 ? 1 : j === n ? -1 : 0;
    if (j === 0 && zk < mz1 + 0.5) continue;
    const gx = xc(j) + inw * 0.42;
    addBox(R, 1.0, 1.0, 0.8, gx, SL + 0.5, zk, C.hazard);
    addBox(R, 1.02, 0.2, 0.82, gx, SL + 0.5, zk, C.hazardDark);
    if (k % 3 === 1) {
      const dirp = j < n ? 1 : -1, px = xc(j) + dirp * 0.48;
      addBox(R, 0.28, 0.9, 0.6, px, 1.9, zk, C.body);
      addBox(R, 0.04, 0.7, 0.4, px + dirp * 0.15, 1.9, zk, C.dark);
      G.push({ g: new THREE.CylinderGeometry(0.04, 0.04, 0.03, 6).translate(px + dirp * 0.15, 2.25, zk), c: C.signal });
      addWire(R, [px, 2.35, zk - 0.2], [px, 8.0, zk - 0.2], C.dark, 0.03, 5);
    }
  }
  {                                                                                                    // mezzanine over the west rear corner
    const xm = (mx0 + mx1) / 2, zm = (mz0 + mz1) / 2;
    grate(R, MW, ML, xf(xm, MY, zm), C.dark, C.steel, 0.1, C.frame);
    for (const x of [mx0 + 0.1, mx1 - 0.1]) addBox(R, 0.2, 0.3, ML, x, MY - 0.17, zm, C.accent);
    for (let z = mz0 + 0.1; z <= mz1; z += ML / 6) addBox(R, MW, 0.2, 0.14, xm, MY - 0.12, z, C.accent);
    for (let z = mz0 + 0.4; z <= mz1; z += ML / 4) {
      addBox(R, 0.2, MY - 0.3, 0.2, mx1 - 0.1, (MY - 0.3) / 2 + SL, z, C.accent);
      addBeam(R, [mx1 - 0.1, MY - 1.4, z], [mx1 - 0.1, MY - 0.3, z - 1.2], 0.06, 0.12, C.steel);
    }
    addRail(R, [[mx1, MY, mz0], [mx1, MY, mz1 - 3.0]], C.hazard, { h: 1.05, gap: 2.0, kick: 0.1 });
    addRail(R, [[mx0, MY, mz1], [mx1, MY, mz1], [mx1, MY, mz1 - 1.0]], C.hazard, { h: 1.05, gap: 1.4, kick: 0.1 });
    addStair(R, [mx1 + 0.8, SL, mz1 + 5.2], [mx1 + 0.8, MY, mz1 - 2.0], 0.95, C.steel, C.dark, C.hazard);
    grate(R, 1.3, 1.0, xf(mx1 + 0.8, MY, mz1 - 2.5), C.dark, C.steel, 0, C.frame);                  // stair landing bridges onto the deck
    addBox(R, 0.7, 0.14, 1.0, mx1 + 0.25, MY, mz1 - 2.5, C.dark);
    // tool crib room beneath the deck: corrugated panels, a door with a glazed vision panel and a window
    const cx0 = mx0 + 0.02, cx1 = mx1 - 0.55, cz0 = mz0 + 0.3, cz1 = cz0 + 11.0, ch = MY - 0.2 - SL;
    panelAt('siding', R, G, 11.0, ch, xf(cx1, SL + ch / 2, (cz0 + cz1) / 2, Math.PI / 2));
    panelAt('siding', R, G, cx1 - cx0, ch, xf((cx0 + cx1) / 2, SL + ch / 2, cz1, 0));
    panelAt('siding', R, G, cx1 - cx0, ch, xf((cx0 + cx1) / 2, SL + ch / 2, cz0, Math.PI));
    addBox(R, cx1 - cx0, 0.1, 11.0, (cx0 + cx1) / 2, SL + ch + 0.05, (cz0 + cz1) / 2, C.accent);        // crib roof capping the walls
    const dz = cz0 + 8.2;
    addBox(R, 0.1, 2.1, 0.95, cx1 + 0.1, SL + 1.1, dz, C.accent);                                       // door leaf
    for (const e of [-1, 1]) addBox(R, 0.12, 2.25, 0.07, cx1 + 0.1, SL + 1.13, dz + e * 0.5, C.steel);
    addBox(R, 0.12, 0.07, 1.07, cx1 + 0.1, SL + 2.24, dz, C.steel);
    G.push({ g: box(0.04, 0.6, 0.4, cx1 + 0.17, SL + 1.6, dz), c: C.glass });
    addBox(R, 0.04, 0.1, 0.1, cx1 + 0.18, SL + 1.0, dz + 0.3, C.chrome);
    G.push({ g: box(0.05, 1.0, 2.2, cx1 + 0.06, SL + 2.2, cz0 + 3.6), c: C.glass });                    // window
    addBox(R, 0.1, 1.15, 2.35, cx1 + 0.03, SL + 2.2, cz0 + 3.6, C.dark);
    addBox(R, 0.1, 0.1, 2.4, cx1 + 0.06, SL + 1.6, cz0 + 3.6, C.steel);
    addBox(R, 0.08, 0.34, 2.4, cx1 + 0.1, SL + 3.4, cz0 + 5.5, C.dark);
    addText(R, 'TOOL CRIB', 0.22, 0, SL + 3.32, C.white, 0.01, xf(cx1 + 0.16, 0, cz0 + 5.5, Math.PI / 2), 0.04);
    // mezzanine stores: tool chests, drums on a bunded pallet, shelving
    for (let k = 0; k < 3; k++) {
      addBox(R, 0.9, 0.6, 0.55, mx0 + 0.9 + k * 1.1, MY + 0.35, mz1 - 1.0, C.signal);
      addBox(R, 0.92, 0.06, 0.57, mx0 + 0.9 + k * 1.1, MY + 0.66, mz1 - 1.0, C.dark);
      addBox(R, 0.3, 0.04, 0.04, mx0 + 0.9 + k * 1.1, MY + 0.5, mz1 - 0.7, C.chrome);
    }
    addBox(R, 1.8, 0.12, 1.2, mx0 + 2.0, MY + 0.12, mz1 - 3.2, C.hazard);
    [[-0.4, -0.25, C.body], [0.4, -0.25, C.accent], [0, 0.3, C.steel]].forEach(([dx, dzz, hx]) => {
      addCylinder(R, 0.28, 0.28, 0.85, 10, mx0 + 2.0 + dx, MY + 0.12 + 0.43, mz1 - 3.2 + dzz, 0, 0, 0, hx);
      addCylinder(R, 0.285, 0.285, 0.06, 10, mx0 + 2.0 + dx, MY + 0.12 + 0.4, mz1 - 3.2 + dzz, 0, 0, 0, C.hazardDark);
    });
    for (const z of [mz0 + 1.5, mz0 + 5.2]) {
      for (const dx of [-0.3, 0.3]) for (const e of [-1, 1]) addBox(R, 0.06, 2.0, 0.06, mx0 + 0.9 + dx, MY + 1.0, z + e * 1.5, C.accent);
      for (const y of [0.5, 1.1, 1.7]) addBox(R, 0.7, 0.04, 3.06, mx0 + 0.9, MY + y, z, C.steel);
      for (let b = 0; b < 4; b++) addBox(R, 0.4, 0.32, 0.5, mx0 + 0.9, MY + 0.2 + 0.6 * (b % 3), z - 1.0 + b * 0.7, b % 2 ? C.trim : C.body);
    }
  }
  {                                                                                                    // lube station on the east wall of the last bay: hose reels on a brass manifold + drums on a bund
    const wx = WB / 2 - 0.45, z0 = 6.4;
    addBox(R, 0.08, 2.0, 4.4, wx + 0.07, 1.95, z0 + 1.65, C.dark);
    addWire(R, [wx - 0.2, 2.75, z0 - 0.2], [wx - 0.2, 2.75, z0 + 3.5], C.steel, 0.07, 8);
    for (let k = 0; k < 4; k++) {
      const z = z0 + k * 1.1;
      addCylinder(R, 0.07, 0.07, 0.22, 8, wx - 0.2, 2.6, z, 0, 0, 0, C.brass);
      addAxleX(R, 0.34, 0.16, 14, wx - 0.1, 1.8, z, k % 2 ? C.hazard : C.body);
      addAxleX(R, 0.1, 0.4, 8, wx - 0.1, 1.8, z, C.steel);
      addWire(R, [wx - 0.2, 2.6, z], [wx - 0.2, 1.8, z], C.brass, 0.03, 5);
      addHose(R, [[wx - 0.25, 1.5, z], [wx - 0.45, 1.1, z + 0.1], [wx - 0.5, 0.75, z + 0.12]], 0.035, C.dark, C.steel, C.brass, 0.4);
      addBox(R, 0.1, 0.22, 0.06, wx - 0.5, 0.62, z + 0.12, C.brass);
    }
    addBox(R, 2.4, 0.2, 1.8, wx - 1.7, SL + 0.1, z0 + 1.65, C.hazard);                                    // spill bund
    for (const e of [-1, 1]) addBox(R, 2.4, 0.18, 0.1, wx - 1.7, SL + 0.28, z0 + 1.65 + e * 0.95, C.hazardDark);
    for (let d = 0; d < 3; d++) {
      const dx = wx - 1.2 - d * 0.7, dzz = z0 + 1.65 + (d % 2 ? 0.25 : -0.25), hx = [C.body, C.accent, C.steel][d];
      addCylinder(R, 0.3, 0.3, 0.9, 10, dx, SL + 0.2 + 0.45, dzz, 0, 0, 0, hx);
      addCylinder(R, 0.305, 0.305, 0.06, 10, dx, SL + 0.2 + 0.4, dzz, 0, 0, 0, C.hazardDark);
      addCylinder(R, 0.04, 0.04, 0.3, 6, dx, SL + 0.2 + 1.05, dzz, 0, 0, 0, C.brass);
    }
    addText(R, 'LUBE', 0.3, 0, 3.0, C.hazardDark, 0.012, xf(wx + 0.0, 0, z0 + 1.65, -Math.PI / 2), 0.05);
  }
  {                                                                                                    // high-bay LED fixtures hung under the roof framing (central row sits above the crane trolley)
    for (let i = 0; i < n; i++) {
      const xm = xc(i) + SW / 2;
      for (const off of [-(SW / 2 - 1.8), 0, SW / 2 - 1.8]) for (let k = (off === 0 ? 1 : 0); k < NF - 1; k += 2) {
        const x = xm + off, z = zfr(k) + FP / 2, yt = roofY(off) - 0.45;
        addBox(R, 0.04, 0.5, 0.04, x, yt + 0.25, z, C.steel);
        addCylinder(R, 0.12, 0.34, 0.36, 6, x, yt - 0.18, z, 0, 0, 0, C.frame);
        G.push({ g: new THREE.CylinderGeometry(0.31, 0.31, 0.04, 6).translate(x, yt - 0.38, z), c: C.light });
      }
    }
  }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Workshop for mining trucks',
  settings: {
    unitNumber: unitNumber('HB-01', 'on its front and its floor'),
    bayCount: { type: 'choice', default: 2, label: 'Bays', affects: 'geometry', options: [1, 2, 3], describe: 'One wide hall, or two or three that a truck can drive through.' },
    overheadCranePosition: { type: 'choice', default: 'In the middle', label: 'Crane', affects: 'geometry', options: ['At the back', 'In the middle', 'Outside'], describe: 'Where its crane stands.' },
    washdownRack: { type: 'toggle', default: true, label: 'Washing yard', affects: 'geometry', describe: 'The yard with the water cannons in front of it.' },
  },
  rig: {
    frontDoor1: { axis: 'y', slide: true, range: [0, 11.7], nodes: ['doorF1'], describe: 'The first door at the front goes up.' },
    frontDoor2: { axis: 'y', slide: true, range: [0, 11.7], nodes: ['doorF2'], describe: 'The second door at the front goes up.' },
    frontDoor3: { axis: 'y', slide: true, range: [0, 11.7], nodes: ['doorF3'], describe: 'The third door at the front goes up.' },
    rearDoors: { axis: 'y', slide: true, range: [0, 11.7], nodes: ['doorR1', 'doorR2', 'doorR3'], describe: 'The doors at the back go up.' },
    crane: { axis: 'z', slide: true, range: [-20, 20], nodes: ['craneBridge'], describe: 'The crane runs along the hall.' },
    craneTrolley: { axis: 'x', slide: true, range: [-9, 9], describe: 'Its hook runs from side to side.' },
    craneHook: { axis: 'y', slide: true, range: [-1, 0.8], nodes: ['hoist'], describe: 'Its hook goes up and down.' },
    waterCannons: { axis: 'y', range: [-70, 70], nodes: ['monitor1', 'monitor2', 'monitor3', 'monitor4'], describe: 'The water cannons turn.' },
  },
  lacks: (p) => [...(p.bayCount < 3 ? ['frontDoor3'] : []), ...(p.bayCount < 2 ? ['frontDoor2', 'rearDoors'] : []), ...(p.washdownRack ? [] : ['waterCannons'])],
  build,
});
