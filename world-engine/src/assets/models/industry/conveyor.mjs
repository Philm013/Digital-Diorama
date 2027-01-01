/*
 * A length of the belts that carry stone across a works: level, uphill, a tower where one belt drops its load onto the next,
 * or the end, where it falls on a heap.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addBeam, addBlob, addBox, addCageLadder, addCylinder, addDustCannon, addGouges, addGrating, addHazard,
  addLamp, addLoft, addPile, addProfileZ, addRail, addStair, addText, addWire, arcPts, box, clamp, lerp,
  lerpHex, makeNode, mulberry32, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const type = p.segmentType;
  const cover = p.dustCoverStyle;
  const hB = p.trestleHeight;

  // belt module constants (metres)
  const CR = 0.25, WR = 0.5, TRO = 35 * Math.PI / 180, WX = WR * Math.cos(TRO), WY = WR * Math.sin(TRO);   // trough: 0.5 m centre + two 0.5 m wings at 35 deg
  const BT = 0.03, PR = 0.42, PERIOD = 1.2, YSTR = -0.4, YCH = -1.3, YRET = -0.84, YRR = -0.96;           // belt thickness, pulley radius, mark pitch, stringer/chord/return belt/return roller heights (belt underside = 0)
  const UP = 0.58, ELEV = 15 * Math.PI / 180;

  // articulation nodes
  const root = makeNode('root');
  const rs = root.solid, rg = root.glass;
  const cfg = {
    Level: { L: 18, zLow: -9, y0: hB, elev: 0 },
    Uphill: { L: 19.4, zLow: -9.4, y0: hB, elev: ELEV },
    'Tower between two': { L: 10, zLow: -10, y0: hB + 4.8, elev: 0 },
    'End over a heap': { L: 9, zLow: -6, y0: Math.max(hB, 6.0), elev: 0 }
  }[type];
  const P0 = [0, cfg.y0, cfg.zLow];
  const frameN = makeNode('beltFrame', P0, root);
  const coversN = makeNode('covers', P0, frameN), burdenN = makeNode('burden', P0, frameN);
  const carryN = makeNode('beltCarry', P0, frameN), retN = makeNode('beltReturn', P0, frameN);
  const headN = makeNode('headPulley', [0, 0, 0], frameN);
  const lowN = { carry: makeNode('beltCarryLow', [0, 0, 0], root), ret: makeNode('beltReturnLow', [0, 0, 0], root), covers: makeNode('coversLow', [0, 0, 0], root), burden: makeNode('burdenLow', [0, 0, 0], root), tail: makeNode('tailPulley', [0, 0, 0], root) };
  const skirtLN = makeNode('skirtL', [0, 0, 0], root), skirtRN = makeNode('skirtR', [0, 0, 0], root);
  const cannonN = makeNode('dustCannon', [0, 0, 0], root);
  const rollerNodes = {};

  // a belt run: truss gallery, idlers, belt, burden, hoods, walkway. Authored in a local frame (z along the belt from the tail, y up from the belt underside)
  const place = (arr, M, node) => { for (const q of arr) { q.g.applyMatrix4(M); node.solid.push(q); } };
  const run = (o) => {
    const { len: L, M } = o, nB = Math.max(2, Math.round(L / 1.2)), dz = L / nB;
    const F = [], BU = [], CA = [], RE = [], CO = [], T = [];
    const hexL = o.frameHex ?? C.frame;
    for (const s of [-1, 1]) {
      addBox(F, 0.1, 0.24, L, s * 0.95, YSTR, L / 2, hexL);
      addBox(F, 0.08, 0.08, L, s * 0.95, YCH, L / 2, hexL);
      for (let i = 0; i <= nB; i++) {
        const z = i * dz;
        addWire(F, [s * 0.95, YSTR - 0.12, z], [s * 0.95, YCH, z], hexL, 0.028, 5);
        if (i < nB) { const dn = i % 2 === 0; addWire(F, [s * 0.95, dn ? YSTR - 0.12 : YCH, z], [s * 0.95, dn ? YCH : YSTR - 0.12, z + dz], hexL, 0.024, 5); }
      }
    }
    for (let i = 0; i <= nB; i += 2) addBox(F, 1.9, 0.07, 0.07, 0, YCH, i * dz, hexL);
    // module end flanges (bolted splice frames, belt passes through)
    for (const z of [0.02, L - 0.02]) {
      for (const s of [-1, 1]) addBox(F, 0.1, 1.08, 0.05, s * 0.95, (YCH + YSTR) / 2 - 0.1, z, C.steel);
      addBox(F, 2.0, 0.08, 0.05, 0, YCH, z, C.steel);
      for (const s of [-1, 1]) for (const yy of [-0.62, -0.95, YCH + 0.05]) addCylinder(F, 0.025, 0.025, 0.07, 6, s * 0.95, yy, z, Math.PI / 2, 0, 0, C.chrome);
    }
    // carry idler stations: 3-roller 35-degree troughing sets on cross frames
    for (let i = 0; i < nB; i++) {
      const z = (i + 0.5) * dz, imp = o.impact && z > o.impact[0] && z < o.impact[1], rc = imp ? C.rubber : C.steel;
      if ((o.head && z > L - 0.7) || (o.tail && z < 0.7)) continue;
      addBox(F, 1.9, 0.06, 0.08, 0, YSTR + 0.1, z, hexL);
      addCylinder(F, 0.075, 0.075, CR * 2, 8, 0, -0.075, z, 0, 0, Math.PI / 2, rc);
      for (const s of [-1, 1]) {
        addCylinder(F, 0.075, 0.075, WR, 8, s * (CR + WX / 2 + 0.075 * Math.sin(TRO)), WY / 2 - 0.075 * Math.cos(TRO), z, 0, 0, -s * (Math.PI / 2 - TRO), rc);
        addBox(F, 0.05, 0.2, 0.1, s * (CR + 0.01), -0.19, z, C.dark);
        addWire(F, [s * 0.95, YSTR + 0.08, z], [s * (CR + WX + 0.08), WY - 0.1, z], hexL, 0.022, 5);
        addBox(F, 0.06, 0.14, 0.1, s * (CR + WX + 0.1), WY - 0.17, z, C.dark);
        if (imp) addCylinder(F, 0.095, 0.095, 0.05, 8, s * (CR + WX * 0.55), WY * 0.55 - 0.05, z, 0, 0, -s * (Math.PI / 2 - TRO), C.rubber);
      }
    }
    // belt: carry (deep trough, rubber), return (flat)
    const ring = (z, k = 1, t = 0) => {
      const bot = [[-(CR + WX), WY], [-CR, 0], [CR, 0], [CR + WX, WY]].map(([x, y]) => [x, y + t, z]);
      const top = [[CR + WX, WY], [CR, 0], [-CR, 0], [-(CR + WX), WY]].map(([x, y]) => [x * k, y + t + BT, z]);
      return bot.concat(top);
    };
    const z0 = o.tail ? 0 : -0.02, z1 = o.head ? L : L + 0.02;
    addLoft(F, [ring(z0), ring(z1)], C.rubber);
    addBox(F, CR * 2 + WX * 2, BT, z1 - z0, 0, YRET - BT / 2, (z0 + z1) / 2, C.rubber);
    // burden: aggregate heaped on the carry belt (always the same flow, parametric heap section)
    {
      const rings = [], rnd = mulberry32(o.seed || 3), zb0 = o.tail ? 0.1 : 0.15, zb1 = o.head ? L - 0.05 : L - 0.15, nR = Math.max(3, Math.round((zb1 - zb0) / 0.55));
      for (let i = 0; i <= nR; i++) {
        const z = zb0 + (zb1 - zb0) * i / nR, e = Math.min(1, Math.min(z - zb0, zb1 - z) / 0.6 + 0.35), j = 0.88 + 0.12 * Math.sin(i * 1.7 + (o.seed || 3)) + (rnd() - 0.5) * 0.08, hh = UP * j * e;
        const yb = (x) => Math.max(0, (Math.abs(x) - CR) / WX * WY) + BT;
        const xs = [-0.62, -0.25, 0.25, 0.62];
        const bot = xs.map(x => [x, yb(x) - 0.01, z]);
        const top = [[0.62 * e, yb(0.62) + 0.03, z], [0.36 * e, hh * 0.78 + 0.03, z], [0, hh + 0.03, z], [-0.36 * e, hh * 0.78 + 0.03, z], [-0.62 * e, yb(0.62) + 0.03, z]];
        rings.push(bot.concat(top));
      }
      addLoft(BU, rings, C.rock);
      for (let i = 0; i < nR; i++) { const r = 0.07 + rnd() * 0.07, z = zb0 + (zb1 - zb0) * (i + rnd()) / nR; addBlob(BU, r, 0, (rnd() - 0.5) * 0.6, UP * 0.82 + r * 0.4, z, lerpHex(C.rock, i % 3 === 0 ? C.sand : C.earth, 0.3 + rnd() * 0.3), 1.3, 0.8, 1.1); }
    }
    // edge marks (animated nodes)
    for (let s = 0.3; s < L - 0.4; s += PERIOD) {
      for (const sx of [-1, 1]) {
        addBeam(CA, [sx * (CR + 0.55 * WX), 0.55 * WY + BT + 0.006, s], [sx * (CR + 0.97 * WX), 0.97 * WY + BT + 0.006, s], 0.014, 0.34, C.hazard, [0, 0, 1]);
        addBox(RE, 0.2, 0.014, 0.34, sx * 0.58, YRET - BT - 0.006, s, C.hazard);
      }
    }
    // return rollers (own spin nodes) with hangers
    const nRoll = Math.max(1, Math.min(o.rollNames.length, Math.floor(L / 3.6)));
    const rcount = nRoll, rz = (k) => (k + 0.5) * L / rcount;
    for (let k = 0; k < rcount; k++) {
      const z = rz(k);
      for (const s of [-1, 1]) {
        addBox(F, 0.06, 0.62, 0.14, s * 0.89, YSTR - 0.43, z, C.dark);
        addCylinder(F, 0.03, 0.03, 0.09, 6, s * 0.89, YRR, z, 0, 0, Math.PI / 2, C.chrome);
      }
      const nm = o.rollNames[k], pv = new THREE.Vector3(0, YRR, z).applyMatrix4(M);
      const rn = makeNode(nm, [pv.x, pv.y, pv.z], o.parent); rollerNodes[nm] = rn;
      const R = [];
      addCylinder(R, 0.09, 0.09, 1.7, 10, 0, YRR, z, 0, 0, Math.PI / 2, C.steel);
      for (const s of [-1, 1]) addCylinder(R, 0.1, 0.1, 0.05, 10, s * 0.62, YRR, z, 0, 0, Math.PI / 2, C.rubber);
      addBox(R, 1.6, 0.02, 0.04, 0, YRR + 0.092, z, C.hazard);
      addBox(R, 1.6, 0.02, 0.04, 0, YRR - 0.092, z, C.hazardDark);
      place(R, M, rn);
    }
    // walkway on +X with gantry rail
    for (let i = 0; i <= nB; i += 2) addBox(F, 0.98, 0.06, 0.1, 1.42, YSTR + 0.02, i * dz, hexL);
    addGrating(F, 0.98, L, xf(1.43, YSTR + 0.17, L / 2), C.dark, C.steel, 0.1, C.hazard);
    addRail(F, [[1.9, YSTR + 0.17, 1.0], [1.9, YSTR + 0.17, L - 1.0]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
    addWire(F, [1.93, YSTR + 0.62, 1.0], [1.93, YSTR + 0.62, L - 1.0], C.beacon, 0.012, 4);    // emergency pull cord
    // pulleys
    const pul = (z, node, R) => {
      const P = [], pv = new THREE.Vector3(0, -R, z).applyMatrix4(M);
      node.pivot.copy(pv);
      addCylinder(P, R + 0.03, R + 0.03, 1.56, 22, 0, -R, z, 0, 0, Math.PI / 2, C.rubber);
      for (const s of [-1, 1]) {
        addCylinder(P, R, R, 0.1, 18, s * 0.83, -R, z, 0, 0, Math.PI / 2, C.steel);
        addCylinder(P, 0.09, 0.09, 0.3, 8, s * 1.02, -R, z, 0, 0, Math.PI / 2, C.chrome);
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; addCylinder(P, 0.022, 0.022, 0.05, 6, s * 0.89, -R + Math.cos(a) * R * 0.78, z + Math.sin(a) * R * 0.78, 0, 0, Math.PI / 2, C.chrome); }
        addBox(P, 0.06, R * 0.95, 0.07, s * 0.89, -R + R * 0.48, z, C.hazard);
        addBox(F, 0.3, 0.34, 0.42, s * 1.2, -R, z, C.dark);
        addBox(F, 0.5, 0.1, 0.7, s * 1.18, -R - 0.22, z - 0.1, hexL);
      }
      place(P, M, node);
    };
    if (o.head) pul(L, o.head, o.headR || PR);
    if (o.tail) pul(0, o.tail, PR);
    // hoods
    if (cover !== 'None') {
      const arch = (R0, th, y0) => { const out = arcPts(0, 0.02, R0, 0, Math.PI, 14), inn = arcPts(0, 0.02, R0 - th, Math.PI, 0, 14); return [[R0, y0], ...out, [-R0, y0], [-(R0 - th), y0], ...inn, [R0 - th, y0]]; };
      const y0 = YSTR + 0.12, skin = arch(0.99, 0.035, y0), rib = arch(1.03, 0.07, y0);
      const bays = [];
      if (cover === 'Every other bay') for (let z = 0.2; z + 1.9 <= L - 0.1; z += 2.5) bays.push([z, z + 1.9]);
      else for (let z = 0; z + 0.3 < L; z += 2.4) bays.push([z + 0.02, Math.min(L - 0.02, z + 2.38)]);
      if (o.head) while (bays.length && bays[bays.length - 1][1] > L - 1.0) bays.pop();
      if (o.tail) while (bays.length && bays[0][0] < 1.0) bays.shift();
      for (const [a, b] of bays) {
        addProfileZ(CO, skin, b - a, (a + b) / 2, C.siding);
        for (const rz2 of cover === 'All along' ? [a + 0.03, (a + b) / 2, b - 0.03] : [a + 0.03, b - 0.03]) addProfileZ(CO, rib, 0.06, rz2, C.trim);
        for (let z = a + 0.4; z < b - 0.3; z += 0.4) addBox(CO, 0.025, 0.02, 0.03, 0, 1.0, z, C.trim);
        if (cover === 'All along') {
          addBox(CO, 0.03, 0.55, 0.9, 1.0, 0.12, (a + b) / 2, C.frame);                 // inspection door
          addBox(CO, 0.05, 0.05, 0.14, 1.03, 0.12, (a + b) / 2 + 0.3, C.chrome);
          addHazard(CO, 0.08, 0.5, xf(1.03, 0.12, (a + b) / 2 - 0.4, Math.PI / 2), C.hazard, C.hazardDark, 0.08, 0.02);
        }
      }
    }
    place(F, M, frameOf(o)); place(BU, M, o.burden); place(CA, M, o.carry); place(RE, M, o.ret); place(CO, M, o.covers);
    return { dz, nB };
  };
  const frameOf = (o) => o.frame;

  // trestle bents (world frame)
  const bent = (T, yTop, S) => {
    const tmp = [];
    if (yTop < 1.4) {
      for (const s of [-1, 1]) {
        addBox(tmp, 0.55, Math.max(0.1, yTop - 0.1), 0.55, s * 0.95, (yTop - 0.1) / 2 + 0.0, 0, C.concrete);
        addBox(tmp, 0.7, 0.1, 0.7, s * 0.95, yTop - 0.05, 0, C.frame);
      }
      addBox(tmp, 2.2, 0.1, 0.5, 0, yTop + 0.03, 0, C.frame);
    } else {
      const sp = 0.85, foot = Math.min(2.4, sp + 0.2 * yTop), xAt = (s, y) => s * lerp(foot, sp, clamp((y - 0.37) / (yTop - 0.37), 0, 1));
      for (const s of [-1, 1]) {
        addBeam(tmp, [xAt(s, 0.37), 0.37, 0], [xAt(s, yTop), yTop, 0], 0.22, 0.2, C.frame, [0, 0, 1]);
        addBeam(tmp, [xAt(s, 0.37) * 1.0 + 0, 0.37, 0.0], [xAt(s, yTop * 0.5), yTop * 0.5, 0.0], 0.07, 0.24, C.frame, [0, 0, 1]);
        addBox(tmp, 1.0, 0.36, 1.0, xAt(s, 0.37), 0.18, 0, C.concrete);
        addBox(tmp, 0.56, 0.04, 0.56, xAt(s, 0.37), 0.38, 0, C.steel);
        for (const dx of [-0.2, 0.2]) for (const dz of [-0.2, 0.2]) addCylinder(tmp, 0.025, 0.025, 0.1, 6, xAt(s, 0.37) + dx, 0.43, dz, 0, 0, 0, C.chrome);
      }
      addBox(tmp, 2.3, 0.12, 0.5, 0, yTop + 0.04, 0, C.frame);
      const nLev = Math.floor((yTop - 0.7) / 2.6);
      const ys = [0.37]; for (let k = 1; k <= nLev; k++) ys.push(0.37 + (yTop - 0.37) * k / (nLev + 1)); ys.push(yTop - 0.06);
      for (let k = 1; k < ys.length - 1; k++) addBeam(tmp, [xAt(-1, ys[k]), ys[k], 0], [xAt(1, ys[k]), ys[k], 0], 0.12, 0.12, C.frame, [0, 0, 1]);
      for (let k = 0; k < ys.length - 1; k++) {
        const a = k % 2 ? 1 : -1;
        addWire(tmp, [xAt(a, ys[k]), ys[k], 0], [xAt(-a, ys[k + 1]), ys[k + 1], 0], C.frame, 0.035, 5);
        addWire(tmp, [xAt(-a, ys[k]), ys[k], 0], [xAt(a, ys[k + 1]), ys[k + 1], 0], C.frame, 0.035, 5);
      }
    }
    for (const q of tmp) { q.g.applyMatrix4(T); S.push(q); }
  };
  const braceBay = (T1, T2, yTop1, yTop2, S) => {   // longitudinal X-bracing between two adjacent A-frame bents
    if (Math.min(yTop1, yTop2) < 3.0) return;
    const tmp = [], sp = 0.85, foot = (y) => Math.min(2.4, sp + 0.2 * y);
    const xAt = (s, y, yT) => s * lerp(foot(yT), sp, clamp((y - 0.37) / (yT - 0.37), 0, 1));
    const p = (T, x, y) => new THREE.Vector3(x, y, 0).applyMatrix4(T);
    for (const s of [-1, 1]) {
      const yl = 0.3, yh = 0.7;
      const a = p(T1, xAt(s, yTop1 * yl, yTop1), yTop1 * yl), b = p(T2, xAt(s, yTop2 * yh, yTop2), yTop2 * yh), c = p(T1, xAt(s, yTop1 * yh, yTop1), yTop1 * yh), d = p(T2, xAt(s, yTop2 * yl, yTop2), yTop2 * yl);
      addWire(tmp, [a.x, a.y, a.z], [b.x, b.y, b.z], C.frame, 0.03, 5); addWire(tmp, [c.x, c.y, c.z], [d.x, d.y, d.z], C.frame, 0.03, 5);
    }
    for (const q of tmp) S.push(q);
  };
  const supports = (L, posAt, hAt, S, o = {}) => {   // bents along a run; posAt(s) -> [x, z] on the ground, hAt(s) = belt underside world height at run distance s
    const ss = []; for (let s = o.s0 ?? 1.5; s < L - 0.5; s += 5) ss.push(s);
    const Ts = ss.map(s => { const [px, pz] = posAt(s); return { T: xf(px, 0, pz, o.ry || 0), y: hAt(s) - 1.3 - 0.06 }; });
    Ts.forEach(t => bent(t.T, t.y, S));
    for (let i = 0; i < Ts.length - 1; i++) braceBay(Ts[i].T, Ts[i + 1].T, Ts[i].y, Ts[i + 1].y, S);
  };

  // main run
  const Mmain = xf(0, cfg.y0, cfg.zLow);
  const mainOpt = { len: cfg.L, M: Mmain, frame: frameN, burden: burdenN, carry: carryN, ret: retN, covers: coversN, rollNames: ['rollerA', 'rollerB', 'rollerC', 'rollerD', 'rollerE', 'rollerF'], parent: frameN, seed: 5 };
  if (type === 'Tower between two') { mainOpt.head = headN; }
  if (type === 'End over a heap') { mainOpt.head = headN; mainOpt.headR = 0.5; }
  run(mainOpt);
  const cE = Math.cos(cfg.elev), sE = Math.sin(cfg.elev);
  const hAtMain = (s) => cfg.y0 + s * sE;
  const zAtMain = (s) => cfg.zLow + s * cE;
  if (type === 'Level' && hB < 3.0) {              // low: steel ground sled on timber sleepers with short posts
    for (const s of [-1, 1]) addBox(rs, 0.36, 0.3, cfg.L + 0.6, s * 0.95, 0.15, cfg.zLow + cfg.L / 2, C.frame);
    for (let z = cfg.zLow + 1.0; z < cfg.zLow + cfg.L; z += 2.4) {
      addBox(rs, 2.8, 0.2, 0.32, 0, 0.1, z, C.timber);
      for (const s of [-1, 1]) { addBox(rs, 0.22, hB - 1.64, 0.22, s * 0.95, 0.3 + (hB - 1.64) / 2, z, C.frame); addBox(rs, 0.3, 0.06, 0.3, s * 0.95, hB - 1.34, z, C.steel); }
    }
  } else if (type === 'Level' || type === 'Uphill') {
    supports(cfg.L, (s) => [0, zAtMain(s)], hAtMain, rs, { s0: 1.5 });
  }

  // type specific: transfer tower, drive terminal, access stairs
  const eyewash = (x, z, yaw) => {
    const T = xf(x, 0, z, yaw), tmp = [];
    addCylinder(tmp, 0.04, 0.04, 1.0, 8, 0, 0.5, 0, 0, 0, 0, C.hazard);
    addBox(tmp, 0.5, 0.06, 0.4, 0, 1.0, 0.08, C.hazard);
    addCylinder(tmp, 0.17, 0.12, 0.1, 10, 0, 1.06, 0.1, 0, 0, 0, C.steel);
    addBox(tmp, 0.55, 0.45, 0.03, 0, 1.55, 0, C.sign);
    addBox(tmp, 0.12, 0.34, 0.04, 0, 1.55, 0.01, C.white); addBox(tmp, 0.34, 0.12, 0.04, 0, 1.55, 0.01, C.white);
    for (const q of tmp) { q.g.applyMatrix4(T); rs.push(q); }
  };
  const tag = (x, y, z, yaw) => {    // belt-number plate: green board, white stencil
    const T = xf(x, y, z, yaw), tmp = [];
    addBox(tmp, 0.9, 0.34, 0.03, 0, 0, 0, C.sign);
    addText(tmp, p.unitNumber, 0.2, 0, -0.1, C.white, 0.02, null, 0.03);
    for (const q of tmp) { q.g.applyMatrix4(T); rs.push(q); }
  };
  const shrink = (c, f) => { const cx = c.reduce((q, v) => q + v[0], 0) / c.length, cz = c.reduce((q, v) => q + v[1], 0) / c.length; return c.map(([x, z]) => [cx + (x - cx) * f, cz + (z - cz) * f]); };
  const ringOf = (c, y, dirn) => { const n = 5, pts = []; for (let e = 0; e < 4; e++) { const a = c[e], b = c[(e + 1) % 4]; for (let k = 0; k < n; k++) pts.push([lerp(a[0], b[0], k / n), y, lerp(a[1], b[1], k / n)]); } return dirn > 0 ? pts : pts.slice().reverse(); };
  // stair (and cage ladder when tall) climbing to a platform edge. Local frame: origin at the platform edge top, stair runs away along local +Z.
  const accessStair = (T0, yWalk, w = 0.9) => {
    const tmp = [];
    if (yWalk <= 5.0) addStair(tmp, [0, 0.05, yWalk * 1.19 + 0.2], [0, yWalk, 0.0], w, C.frame, C.dark, C.hazard);
    else {
      const yL = 3.6;
      addStair(tmp, [0, 0.05, 1.5 + yL * 1.19], [0, yL, 1.5], w, C.frame, C.dark, C.hazard);
      addGrating(tmp, w + 0.3, 1.5, xf(0, yL, 0.75), C.dark, C.steel, 0.1, C.hazard);
      addRail(tmp, [[-(w / 2 + 0.15), yL, 0.0], [-(w / 2 + 0.15), yL, 1.5]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
      addRail(tmp, [[(w / 2 + 0.15), yL, 0.0], [(w / 2 + 0.15), yL, 1.5]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
      addCageLadder(tmp, 0, 0.15, yL, yWalk, C.hazard, C.steel, 1);
    }
    for (const q of tmp) { q.g.applyMatrix4(T0); rs.push(q); }
  };
  const chuteHex = lerpHex(C.frame, C.siding, 0.4);
  const chuteAt = (top, bot, y0, y1, hexO, hexI, ref, seed) => {
    const o1 = [ringOf(top, y0, 1), ringOf(bot, y1, 1)], i1 = [ringOf(shrink(top, 0.93), y0, -1), ringOf(shrink(bot, 0.93), y1, -1)];
    addLoft(rs, o1, hexO); addLoft(rs, i1, hexI);
    addGouges(rs, i1, 26, C.steel, seed, ref, 0.02, 0.016);
    addGouges(rs, i1, 14, C.dark, seed + 1, ref, 0.025, 0.014);
  };

  if (type === 'Tower between two') {
    const hU = cfg.y0, hL = hB, ts = 2.4;
    // lower belt along +X (local z -> world +X, local x -> world -Z)
    const Mlow = xf(-0.9, hL, 0, Math.PI / 2);
    run({ len: 12, M: Mlow, frame: root, burden: lowN.burden, carry: lowN.carry, ret: lowN.ret, covers: lowN.covers, rollNames: ['rollerG', 'rollerH', 'rollerI'], parent: root, tail: lowN.tail, impact: [0.2, 1.8], seed: 9 });
    if (hL < 3.0) {
      for (const s of [-1, 1]) addBox(rs, 12.6, 0.3, 0.36, 5.1, 0.15, -s * 0.95, C.frame);
      for (let x = 2.5; x < 10.8; x += 2.4) { addBox(rs, 0.32, 0.2, 2.8, x, 0.1, 0, C.timber); for (const s of [-1, 1]) { addBox(rs, 0.22, hL - 1.64, 0.22, x, 0.3 + (hL - 1.64) / 2, -s * 0.95, C.frame); addBox(rs, 0.3, 0.06, 0.3, x, hL - 1.34, -s * 0.95, C.steel); } }
    } else supports(12, (s) => [-0.9 + s, 0], () => hL, rs, { s0: 3.9, ry: Math.PI / 2 });
    // tower: four columns, X-braced faces, head platform, wear-lined drop chute
    const yTop = hU + 2.7;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * ts, z = sz * ts;
      addBox(rs, 0.38, yTop, 0.38, x, yTop / 2, z, C.frame);
      addBox(rs, 0.9, 0.3, 0.9, x, 0.15, z, C.concrete);
      addBox(rs, 0.6, 0.05, 0.6, x, 0.32, z, C.steel);
      addHazard(rs, 0.5, 0.7, xf(x, 1.0, z + sz * 0.21, sz > 0 ? 0 : Math.PI), C.hazard, C.hazardDark, 0.14, 0.03);
    }
    const lev = []; for (let y = 3.0; y < yTop - 1.0; y += 3.0) lev.push(y);
    lev.push(yTop - 0.2);
    const faces = [[-ts, -ts, ts, -ts, 'S'], [-ts, ts, ts, ts, 'N'], [-ts, -ts, -ts, ts, 'W'], [ts, -ts, ts, ts, 'E']];
    const clearOf = (face, y0, y1) => (face === 'S' ? (y1 < hU - 1.5 || y0 > hU + 1.2) : face === 'E' ? (y1 < hL - 1.5 || y0 > hL + 1.0) : true);
    const levAll = [0.4, ...lev];
    for (const [ax, az, bx, bz, nm] of faces) {
      for (const y of lev) if (!(nm === 'S' && Math.abs(y - hU) < 1.7) && !(nm === 'E' && Math.abs(y - hL) < 1.7)) addBeam(rs, [ax, y, az], [bx, y, bz], 0.14, 0.14, C.frame, nm === 'W' || nm === 'E' ? [1, 0, 0] : [0, 0, 1]);
      for (let k = 0; k < levAll.length - 1; k++) {
        const y0 = levAll[k], y1 = levAll[k + 1];
        if (!clearOf(nm, y0, y1)) continue;
        addWire(rs, [ax, y0, az], [bx, y1, bz], C.frame, 0.045, 5);
        addWire(rs, [bx, y0, bz], [ax, y1, az], C.frame, 0.045, 5);
      }
    }
    // head platform (same level as the belt walkway), rails, drop chute
    const yP = hU + YSTR + 0.17, pe = ts + 0.3;
    addGrating(rs, pe - 1.9, 2 * pe, xf((pe + 1.9) / 2, yP, 0), C.dark, C.steel, 0.1, C.hazard);                       // east
    addGrating(rs, 0.95, pe, xf(1.425, yP, pe / 2), C.dark, C.steel, 0.1, C.hazard);                                    // east inner, ahead of the head pulley
    addGrating(rs, pe - 0.95, 2 * pe, xf(-(pe + 0.95) / 2, yP, 0), C.dark, C.steel, 0.1, C.hazard);                     // west
    addGrating(rs, 1.9, pe - 1.15, xf(0, yP, (pe + 1.15) / 2), C.dark, C.steel, 0.1, C.hazard);                          // north
    addRail(rs, [[2.0, yP, -pe], [pe, yP, -pe], [pe, yP, pe], [0.65, yP, pe]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
    addRail(rs, [[-0.65, yP, pe], [-pe, yP, pe], [-pe, yP, -pe], [-1.15, yP, -pe]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
    for (const sx of [-1, 1]) for (const z of [-pe + 0.3, -1.2, 0.6, 1.9]) addBox(rs, 0.12, 0.08, 0.5, sx * (sx > 0 ? 1.4 : -1.4), yP - 0.25, z * 0 + z, C.frame);
    const yo = hL + 0.75, yt = hU - 0.55;
    chuteAt([[-0.95, -0.55], [0.95, -0.55], [0.95, 1.15], [-0.95, 1.15]], [[-0.78, -0.78], [0.78, -0.78], [0.78, 0.78], [-0.78, 0.78]], yt, yo, chuteHex, C.wear, [0, (yt + yo) / 2, 0.3], 17);
    for (const t of [0.2, 0.5, 0.8]) {     // chute stiffening collars
      const y = lerp(yt, yo, t), w = lerp(0.95, 0.78, t) + 0.05, zf = lerp(1.15, 0.78, t) + 0.05, zb = lerp(-0.55, -0.78, t) - 0.05;
      for (const sx of [-1, 1]) addBox(rs, 0.06, 0.1, zf - zb, sx * w, y, (zf + zb) / 2, C.frame);
      addBox(rs, 2 * w, 0.1, 0.06, 0, y, zf, C.frame); addBox(rs, 2 * w, 0.1, 0.06, 0, y, zb, C.frame);
    }
    // loading zone: skirt boards, rubber dust skirts (animated nodes)
    for (const sz of [-1, 1]) {
      addBox(rs, 3.9, 0.45, 0.06, 1.35, hL + 0.7, sz * 0.86, C.steel);
      addBox(rs, 3.9, 0.06, 0.1, 1.35, hL + 0.95, sz * 0.86, C.frame);
      const node = sz < 0 ? skirtLN : skirtRN;
      node.pivot.set(1.35, hL + 0.48, sz * 0.9);
      addBox(node.solid, 3.8, 0.34, 0.035, 1.35, hL + 0.3, sz * 0.9, C.rubber);
      addBox(node.solid, 3.8, 0.04, 0.05, 1.35, hL + 0.48, sz * 0.9, C.dark);
    }
    // head house (hooded styles) over the head pulley
    if (cover !== 'None') {
      const arch = (R0, th) => [[R0, hU - 0.45], ...arcPts(0, hU + 0.05, R0, 0, Math.PI, 16), [-R0, hU - 0.45], [-(R0 - th), hU - 0.45], ...arcPts(0, hU + 0.05, R0 - th, Math.PI, 0, 16), [R0 - th, hU - 0.45]];
      addProfileZ(coversN.solid, arch(1.35, 0.04), 2.2, 0.15, C.siding);
      addBox(coversN.solid, 2.7, 1.2, 0.05, 0, hU + 0.1, 1.28, C.siding);
      addBox(coversN.solid, 0.05, 0.4, 0.5, 0, hU + 0.3, 1.32, C.hazard);
    }
    for (const sx of [-1, 1]) addLamp(rs, rg, sx * 1.35, yP + 1.35, pe, 0.3, 0.2, 0.2, Math.PI, C.frame, C.light, 0.4);
    rg.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(pe, yP + 1.3, pe), c: C.beacon });
    addBox(rs, 1.9, 0.5, 0.04, 0, yTop + 0.3, ts + 0.22, C.sign);
    addText(rs, p.unitNumber, 0.3, 0, yTop + 0.19, C.white, 0.02, xf(0, 0, ts + 0.25), 0.04);
    tag(1.99, hU - 0.1, -4.5, Math.PI / 2);
    tag(2.4, hL - 0.1, -1.99, Math.PI);
    accessStair(xf(0, 0, pe), yP);                                   // tower stair from the +Z side
    // lower-belt walkway landing + stair at its downstream end
    const yWL = hL + YSTR + 0.17;
    addGrating(rs, 1.2, 0.98, xf(11.7, yWL, -1.45), C.dark, C.steel, 0.1, C.hazard);
    addRail(rs, [[11.1, yWL, -1.95], [12.3, yWL, -1.95], [12.3, yWL, -1.0]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
    accessStair(xf(12.3, 0, -1.45, Math.PI / 2), yWL, 0.9);
    eyewash(4.6, 3.1, -Math.PI / 2);
    addDustCannon(cannonN.solid, cannonN.glass, { x: 5.4, y: 0, z: 4.8, yaw: Math.atan2(-5.4, -4.8), pitch: 0.3, skid: C.hazard, body: C.body, dark: C.dark, steel: C.steel, brass: C.brass, mist: C.white, mistLen: 3.9, mistR: 0.95 });
    supports(cfg.L - 1.5, (s) => [0, cfg.zLow + s], () => cfg.y0, rs, { s0: 1.5 });
    for (const [x, z] of [[-0.9, 1.2], [0.9, 1.2]]) { addCylinder(rs, 0.045, 0.03, 0.18, 6, x, yt - 0.12, z, 0, 0, 0, C.brass); addWire(rs, [x, yt - 0.03, z], [x, yt + 0.5, z], C.steel, 0.03, 5); }
  }

  if (type === 'End over a heap') {
    const hD = cfg.y0, zH = cfg.zLow + cfg.L, yP = hD + YSTR + 0.17;
    // head frame: two portal bents carrying the head pulley bearings
    for (const dz of [-1.5, 1.5]) for (const sx of [-1, 1]) {
      addBox(rs, 0.38, hD - 0.35, 0.38, sx * 1.45, (hD - 0.35) / 2, zH + dz, C.frame);
      addBox(rs, 0.9, 0.3, 0.9, sx * 1.45, 0.15, zH + dz, C.concrete);
      addBox(rs, 0.6, 0.05, 0.6, sx * 1.45, 0.32, zH + dz, C.steel);
    }
    for (const sx of [-1, 1]) for (const [ya, yb] of [[0.6, hD * 0.5], [hD * 0.5, hD - 0.45]]) {
      addWire(rs, [sx * 1.45, ya, zH - 1.5], [sx * 1.45, yb, zH + 1.5], C.frame, 0.045, 5);
      addWire(rs, [sx * 1.45, ya, zH + 1.5], [sx * 1.45, yb, zH - 1.5], C.frame, 0.045, 5);
      addBeam(rs, [sx * 1.45, hD * 0.5, zH - 1.5], [sx * 1.45, hD * 0.5, zH + 1.5], 0.14, 0.14, C.frame, [1, 0, 0]);
    }
    for (const dz of [-1.5, 1.5]) { addBeam(rs, [-1.45, hD - 0.4, zH + dz], [1.45, hD - 0.4, zH + dz], 0.18, 0.2, C.frame, [0, 0, 1]); addBeam(rs, [-1.45, hD * 0.5, zH + dz], [1.45, hD * 0.5, zH + dz], 0.14, 0.14, C.frame, [0, 0, 1]); }
    supports(cfg.L - 2.0, (s) => [0, cfg.zLow + s], () => cfg.y0, rs, { s0: 1.5 });
    // drive deck, reducer, motor, coupling guard
    const yDk = hD - 0.85, yS = hD - 0.5 - 0.0;
    addGrating(rs, 3.8, 2.4, xf(2.9, yDk, zH), C.dark, C.steel, 0.1, C.hazard);
    addRail(rs, [[4.8, yDk, zH - 1.2], [4.8, yDk, zH + 1.2], [1.0, yDk, zH + 1.2]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
    addRail(rs, [[1.0, yDk, zH - 1.2], [4.8, yDk, zH - 1.2]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
    for (const [x, z] of [[1.0, zH - 1.2], [4.8, zH - 1.2], [4.8, zH + 1.2], [1.0, zH + 1.2]]) addBox(rs, 0.14, yDk - 0.4, 0.14, x, (yDk - 0.4) / 2 + 0.2, z, C.frame);
    addStair(rs, [1.45, yDk, zH - 1.3], [1.45, yP - 0.02, zH - 2.7], 0.8, C.frame, C.dark, C.hazard);
    addBox(rs, 0.9, 0.5, 0.9, 2.45, yDk + 0.25, zH, C.dark);                           // reducer plinth
    addBox(rs, 0.85, 0.72, 0.8, 2.45, yS, zH, C.accent);                              // reducer
    addCylinder(rs, 0.11, 0.11, 1.5, 8, 1.6, yS, zH, 0, 0, Math.PI / 2, C.chrome);    // pulley shaft extension
    addBox(rs, 0.5, 0.6, 0.24, 2.45, yS - 0.4, zH - 0.55, C.frame);                   // torque arm
    addBox(rs, 1.8, 0.5, 0.9, 3.8, yDk + 0.25, zH, C.dark);                           // motor skid
    addCylinder(rs, 0.4, 0.4, 1.3, 14, 3.8, yS, zH, 0, 0, Math.PI / 2, C.body);       // motor frame
    addBox(rs, 1.2, 0.05, 0.78, 3.8, yS + 0.37, zH, C.body);
    addCylinder(rs, 0.42, 0.42, 0.24, 14, 4.55, yS, zH, 0, 0, Math.PI / 2, C.dark);   // fan cowl
    addCylinder(rs, 0.2, 0.2, 0.5, 10, 3.0, yS, zH, 0, 0, Math.PI / 2, C.hazard);     // coupling guard
    addBox(rs, 0.34, 0.34, 0.34, 3.4, yS + 0.55, zH, C.dark);                         // terminal box
    // head hood and primary scraper
    if (cover !== 'None') {
      const arch = (R0, th) => [[R0, hD - 0.6], ...arcPts(0, hD - 0.1, R0, 0, Math.PI, 16), [-R0, hD - 0.6], [-(R0 - th), hD - 0.6], ...arcPts(0, hD - 0.1, R0 - th, Math.PI, 0, 16), [R0 - th, hD - 0.6]];
      addProfileZ(coversN.solid, arch(1.38, 0.04), 2.6, zH - 0.1, C.siding);
      addBox(coversN.solid, 2.76, 1.5, 0.05, 0, hD + 0.0, zH - 1.42, C.siding);
    }
    addBox(rs, 1.6, 0.06, 0.12, 0, hD - 2 * 0.5 - 0.03, zH + 0.15, C.hazard);
    // discharge chute to the stockpile with rubber skirts
    const zO = zH + 1.3, yO = 3.9, yT = hD - 0.65;
    chuteAt([[-1.0, zH - 0.5], [1.0, zH - 0.5], [1.0, zH + 1.3], [-1.0, zH + 1.3]], [[-0.8, zO - 0.8], [0.8, zO - 0.8], [0.8, zO + 0.8], [-0.8, zO + 0.8]], yT, yO, chuteHex, C.wear, [0, (yT + yO) / 2, zO], 21);
    for (const t of [0.25, 0.6]) { const y = lerp(yT, yO, t), w = lerp(1.0, 0.8, t) + 0.05; addBox(rs, 2 * w, 0.1, 0.06, 0, y, lerp(zH - 0.5, zO - 0.8, t) - 0.05, C.frame); addBox(rs, 2 * w, 0.1, 0.06, 0, y, lerp(zH + 1.3, zO + 0.8, t) + 0.05, C.frame); }
    for (const sz of [-1, 1]) {
      addBox(rs, 1.9, 0.4, 0.06, 0, yO + 0.35, zO + sz * 0.88, C.steel);
      const node = sz < 0 ? skirtLN : skirtRN;
      node.pivot.set(0, yO + 0.28, zO + sz * 0.92);
      addBox(node.solid, 1.8, 0.34, 0.035, 0, yO + 0.1, zO + sz * 0.92, C.rubber);
      addBox(node.solid, 1.8, 0.04, 0.05, 0, yO + 0.28, zO + sz * 0.92, C.dark);
    }
    addPile(rs, 0, 0, zO, 4.6, C.rock, lerpHex(C.rock, C.sand, 0.4), C.sand, 11, 16);
    addDustCannon(cannonN.solid, cannonN.glass, { x: 6.2, y: 0, z: zO + 1.2, yaw: Math.atan2(-6.2, -1.2), pitch: 0.28, skid: C.hazard, body: C.body, dark: C.dark, steel: C.steel, brass: C.brass, mist: C.white, mistLen: 3.8, mistR: 0.95 });
    addLamp(rs, rg, 1.7, hD + 0.9, zH + 1.65, 0.3, 0.2, 0.2, 0, C.frame, C.light, 0.4);
    rg.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(-1.45, hD + 0.1, zH + 1.5), c: C.beacon });
    tag(1.99, hD - 0.1, cfg.zLow + 4.5, Math.PI / 2);
    // run access: landing + stair at the tail end of the walkway
    addGrating(rs, 0.9, 1.0, xf(2.35, yP, cfg.zLow + 0.4), C.dark, C.steel, 0.1, C.hazard);
    addRail(rs, [[1.9, yP, cfg.zLow - 0.1], [2.8, yP, cfg.zLow - 0.1], [2.8, yP, cfg.zLow + 0.9]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
    addRail(rs, [[1.9, yP, cfg.zLow - 0.1]], C.hazard, { h: 1.05, kick: 0 });
    accessStair(xf(2.35, 0, cfg.zLow - 0.1, Math.PI), yP, 0.9);
    eyewash(3.6, zH - 4.2, -Math.PI / 2);
    addBox(rs, 1.9, 0.5, 0.04, 0, hD + 1.5, zH + 1.88, C.sign);
    addText(rs, p.unitNumber, 0.3, 0, hD + 1.39, C.white, 0.02, xf(0, 0, zH + 1.91), 0.04);
  }

  if (type === 'Level' || type === 'Uphill') {
    const yw = (s) => hAtMain(s) + YSTR + 0.17;
    tag(1.99, hAtMain(cfg.L / 2) - 0.1, zAtMain(cfg.L / 2), Math.PI / 2);
    const z0 = zAtMain(0), y0 = yw(0);
    addGrating(rs, 0.9, 1.0, xf(2.35, y0, z0 + 0.4), C.dark, C.steel, 0.1, C.hazard);
    addRail(rs, [[1.9, y0, z0 - 0.1], [2.8, y0, z0 - 0.1], [2.8, y0, z0 + 0.9]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
    accessStair(xf(2.35, 0, z0 - 0.1, Math.PI), y0, 0.9);
    eyewash(3.6, zAtMain(cfg.L) - 2.0, -Math.PI / 2);
    addDustCannon(cannonN.solid, cannonN.glass, { x: 5.4, y: 0, z: zAtMain(cfg.L * 0.72), yaw: -Math.PI / 2, pitch: 0.3, skid: C.hazard, body: C.body, dark: C.dark, steel: C.steel, brass: C.brass, mist: C.white, mistLen: 3.6, mistR: 0.9 });
  }

  if (cfg.elev) frameN.turn.x = -cfg.elev;
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Belt conveyor',
  settings: {
    unitNumber: unitNumber('CV-04', 'on a plate at its walkway and on the tower'),
    segmentType: { type: 'choice', default: 'Tower between two', label: 'Piece', affects: 'geometry', options: ['Level', 'Uphill', 'Tower between two', 'End over a heap'], describe: 'Which piece of a line of belts this is.' },
    dustCoverStyle: { type: 'choice', default: 'Every other bay', label: 'Covers', affects: 'geometry', options: ['None', 'Every other bay', 'All along'], describe: 'Hoods over the belt keep dust in and rain out.' },
    trestleHeight: { type: 'range', default: 4.2, min: 1.6, max: 9.14, step: 0.1, label: 'Height', affects: 'geometry', describe: 'How high its belt runs where it starts.', unit: 'm' },
  },
  rig: {
    belt: { axis: 'z', slide: true, range: [0, 1.2], driver: 'loop', gain: 1, nodes: ['beltCarry', 'beltReturn'], ratio: { beltReturn: -1 }, describe: 'The belt runs.' },
    lowerBelt: { axis: 'x', slide: true, range: [0, 1.2], driver: 'loop', gain: 1, nodes: ['beltCarryLow', 'beltReturnLow'], ratio: { beltReturnLow: -1 }, describe: 'The second belt runs.' },
    rollers: { axis: 'x', range: [0, 360], driver: 'spin', gain: 8, nodes: ['rollerA', 'rollerB', 'rollerC', 'rollerD', 'rollerE', 'rollerF', 'headPulley'], ratio: { headPulley: 0.3 }, describe: 'The rollers under the belt turn.' },
    lowerRollers: { axis: 'z', range: [0, 360], driver: 'spin', gain: -8, nodes: ['rollerG', 'rollerH', 'rollerI', 'tailPulley'], ratio: { tailPulley: 0.3 }, describe: 'The rollers under the second belt turn.' },
    skirts: { axis: 'x', range: [0, 18], nodes: ['skirtL', 'skirtR'], ratio: { skirtR: -1 }, describe: 'The rubber curtains where the stones fall swing out.' },
  },
  lacks: (p) => (p.segmentType === 'Tower between two' ? [] : ['lowerBelt', 'lowerRollers', 'skirts']),
  build,
});
