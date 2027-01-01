/*
 * A tower that sorts crushed stone by size: it falls through one shaking sieve after another, and each size leaves by a
 * chute of its own.
 *
 * Procedural geometry, no third-party assets. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { addBeam, addBox, addCageLadder, addCorrugated, addCylinder, addDustCannon, addHazard, addLamp, addLathe,
  addLouvers, addPanel, addPile, addRail, addStair, addText, addWire, box, lerp, lerpHex, makeNode, mulberry32,
  openDeck, unitNumber, xf, industrial } from './kit.mjs';

function build(p, C) {
  const N = Math.round(p.screenDecks);
  const cfg = p.chuteConfiguration;
  const acc = p.accessGantries;
  const nCh = N + 1;

  // main dimensions (metres)
  const HW = 4.0, HL = 6.5, yF = [3, 7, 11, 15], yRf = 19, TH = 18 * Math.PI / 180;
  const LS = 8.0, WS = 2.8, DSP = 0.9, HDK = N * DSP + 0.55;
  const yc = 11.4 + 0.2 * N, zc = 0.4, CL = 0.3, HWc = HW + CL, HLc = HL + CL;
  const Ms = xf(0, yc, zc, 0, TH);
  const lw = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(Ms);
  const concreteDark = lerpHex(C.concrete, C.dark, 0.35), chuteHex = lerpHex(C.frame, C.siding, 0.4);
  const linerHex = lerpHex(C.wear, C.steel, 0.55);
  const deck = openDeck(C, 0.5);

  // articulation nodes
  const root = makeNode('root');
  const rs = root.solid, rg = root.glass;
  const clad = makeNode('cladding', [0, 0, 0], root);
  const chutesN = makeNode('chutes', [0, 0, 0], root);
  const stairN = makeNode('stairTower', [0, 0, 0], root);
  const body = makeNode('screenBody', [0, yc, zc], root);
  const exL = makeNode('exciterL', [0, 0, 0], body), exR = makeNode('exciterR', [0, 0, 0], body);
  const gateNames = ['gateA', 'gateB', 'gateC', 'gateD', 'gateE'];
  const gates = gateNames.map(n => makeNode(n, [0, 0, 0], root));

  // structure: foundations, columns, girts, floors with the central screen shaft, roof, bracing
  const colZ = [-HL, -HL / 3, HL / 3, HL];
  for (const sx of [-1, 1]) for (const z of colZ) {
    addBox(rs, 0.5, yRf + 0.6, 0.5, sx * HW, (yRf + 0.6) / 2, z, C.frame);
    addBox(rs, 1.2, 0.45, 1.2, sx * HW, 0.22, z, C.concrete);
    addBox(rs, 0.75, 0.05, 0.75, sx * HW, 0.47, z, C.steel);
    for (const dx of [-0.25, 0.25]) for (const dz of [-0.25, 0.25]) addCylinder(rs, 0.03, 0.03, 0.12, 6, sx * HW + dx, 0.55, z + dz, 0, 0, 0, C.chrome);
    addHazard(rs, 0.8, 0.8, xf(sx * HW + sx * 0.0, 1.2, z + (z > 0 ? 0.3 : -0.3), z > 0 ? 0 : Math.PI), C.hazard, C.hazardDark, 0.16, 0.03);
  }
  for (const y of [...yF, yRf]) {
    for (const sx of [-1, 1]) addBeam(rs, [sx * HW, y, -HL], [sx * HW, y, HL], 0.3, 0.34, C.frame, [1, 0, 0]);
    for (const sz of [-1, 1]) addBeam(rs, [-HW, y, sz * HL], [HW, y, sz * HL], 0.3, 0.34, C.frame, [0, 0, 1]);
  }
  // open ground-floor bracing (X-braces in the long bays and across the ends)
  for (const sx of [-1, 1]) for (let i = 0; i < colZ.length - 1; i++) {
    addWire(rs, [sx * HW, 0.5, colZ[i]], [sx * HW, yF[0] - 0.2, colZ[i + 1]], C.frame, 0.07, 5);
    addWire(rs, [sx * HW, 0.5, colZ[i + 1]], [sx * HW, yF[0] - 0.2, colZ[i]], C.frame, 0.07, 5);
  }
  for (const sz of [-1, 1]) if (sz < 0 || false) {
    addWire(rs, [-HW, 0.5, sz * HL], [HW, yF[0] - 0.2, sz * HL], C.frame, 0.07, 5);
    addWire(rs, [HW, 0.5, sz * HL], [-HW, yF[0] - 0.2, sz * HL], C.frame, 0.07, 5);
  }
  // floors: side strips and end caps around the central screen shaft (x +/-1.9, z +/-4.6)
  const SX = 1.9, SZ = 4.6;
  for (const y of yF) {
    for (const sx of [-1, 1]) deck(rs, HW - SX, 2 * HL, sx * (HW + SX) / 2, y, 0);
    for (const sz of [-1, 1]) deck(rs, 2 * SX, HL - SZ, 0, y, sz * (HL + SZ) / 2);
    for (const z of [-HL, -HL / 3, HL / 3, HL]) for (const sx of [-1, 1]) addBeam(rs, [sx * HW, y - 0.18, z], [sx * SX, y - 0.18, z], 0.2, 0.28, C.frame, [0, 0, 1]);
    const rr = [[-SX, -SZ], [SX, -SZ], [SX, SZ], [-SX, SZ], [-SX, -SZ]];
    addRail(rs, rr.map(([x, z]) => [x, y, z]), C.hazard, { h: 1.05, kick: 0.1, gap: 2.3 });
    addHazard(rs, 2 * SX - 0.4, 0.14, xf(0, y + 0.012, SZ - 0.2, 0, -Math.PI / 2), C.hazard, C.hazardDark, 0.14, 0.012);
    for (const sz of [-1, 1]) addLamp(rs, rg, 0, y + 2.9, sz * (HL - 0.4), 0.3, 0.2, 0.2, sz > 0 ? Math.PI : 0, C.frame, C.light, 0.5);
  }
  // roof slab with parapet
  addBox(rs, 2 * HW + 0.8, 0.3, 2 * HL + 0.8, 0, yRf + 0.15, 0, concreteDark);
  for (const sx of [-1, 1]) addBox(rs, 0.25, 0.9, 2 * HL + 0.8, sx * (HW + 0.3), yRf + 0.75, 0, C.concrete);
  for (const sz of [-1, 1]) addBox(rs, 2 * HW + 0.8, 0.9, 0.25, 0, yRf + 0.75, sz * (HL + 0.3), C.concrete);
  addBox(rs, 3.0, 0.4, 0.04, 0, yRf + 1.1, HL + 0.45, C.sign);
  addText(rs, p.unitNumber, 0.34, 0, yRf + 0.97, C.white, 0.02, xf(0, 0, HL + 0.49), 0.045);
  addHazard(rs, 2 * HW - 0.6, 0.3, xf(0, yRf + 0.45, HL + 0.44), C.hazard, C.hazardDark, 0.22, 0.02);

  // the screen: inclined multi-deck box on coil springs, exciter, feed box
  {
    const S = [], hd = HDK / 2, dY = (k) => (N - 1) / 2 * DSP - k * DSP;
    const place = (arr, node) => { for (const q of arr) { q.g.applyMatrix4(Ms); node.solid.push(q); } };
    for (const sx of [-1, 1]) {
      const x = sx * (WS / 2 + 0.05);
      addBox(S, 0.1, 0.22, LS, x, hd - 0.1, 0, C.accent); addBox(S, 0.1, 0.22, LS, x, -hd + 0.11, 0, C.accent);
      for (let z = -3.6; z <= 3.61; z += 1.2) addBox(S, 0.12, HDK, 0.14, x, 0, z, C.accent);
      for (let k = 0; k < N; k++) addBox(S, 0.07, 0.05, LS - 0.2, x, dY(k) - 0.02, 0, C.wear);               // deck support angles
      addBox(S, 0.09, HDK, 1.4, x, 0, -3.3, C.accent);                                                      // solid feed-end cheek
      for (const z of [-3.9, 3.9]) addCylinder(S, 0.06, 0.06, 0.2, 8, x + sx * 0.08, hd - 0.1, z, 0, 0, Math.PI / 2, C.chrome);
    }
    for (const z of [-3.9, -1.3, 1.3, 3.9]) addCylinder(S, 0.11, 0.11, WS + 0.3, 10, 0, -hd + 0.11, z, 0, 0, Math.PI / 2, C.frame);
    addCylinder(S, 0.12, 0.12, WS + 0.3, 10, 0, hd - 0.1, -3.9, 0, 0, Math.PI / 2, C.frame);
    // decks: dark base, steel cloth wires, wear lips, alternating urethane panel strips
    for (let k = 0; k < N; k++) {
      const y = dY(k);
      addBox(S, WS - 0.05, 0.035, LS - 0.5, 0, y, 0, C.dark);
      for (let x = -WS / 2 + 0.2; x < WS / 2; x += 0.4) addBox(S, 0.014, 0.02, LS - 0.5, x, y + 0.026, 0, C.steel);
      for (let z = -LS / 2 + 0.45; z < LS / 2 - 0.2; z += 0.4) addBox(S, WS - 0.05, 0.012, 0.014, 0, y + 0.032, z, C.steel);
      for (let z = -2.9; z < 3.2; z += 1.2) addBox(S, WS - 0.05, 0.02, 0.2, 0, y + 0.036, z, k % 2 ? C.hazard : C.sign);   // urethane tension rails
      addBox(S, WS - 0.05, 0.05, 0.5, 0, y - 0.01, LS / 2 - 0.1, C.wear);                                   // discharge lip
    }
    // feed box (top rear): wear-lined hopper
    const fb = [[-1.4, hd + 0.06, -3.75], [1.4, hd + 0.06, -3.75], [1.4, hd + 1.2, -4.0], [-1.4, hd + 1.2, -4.0]];
    for (const sx of [-1, 1]) addPanel(S, [sx * 1.4, hd + 0.06, -3.75], [sx * 1.4, hd + 0.06, -2.35], [sx * 1.4, hd + 1.15, -2.2], [sx * 1.4, hd + 1.2, -4.0], C.accent, 0.08, [0, hd, -3], false);
    addPanel(S, [-1.4, hd + 1.2, -4.0], [1.4, hd + 1.2, -4.0], [1.4, hd + 0.06, -3.75], [-1.4, hd + 0.06, -3.75], C.accent, 0.08, [0, hd, -3], false);
    addBox(S, 2.7, 0.06, 1.4, 0, hd + 0.14, -3.05, C.wear);
    for (let i = -1; i <= 1; i++) addWire(S, [i * 0.7, hd + 0.2, -3.7], [i * 0.7, hd + 0.2, -2.5], C.dark, 0.02, 4);
    addHazard(S, 1.2, 0.3, xf(0, hd + 0.72, -4.07, Math.PI), C.hazard, C.hazardDark, 0.14, 0.03);
    // exciter: cross-tube, motor and V-belt guard
    const ye = hd + 0.25;
    addBox(S, WS + 0.6, 0.4, 0.5, 0, ye - 0.05, -0.3, C.frame);
    addCylinder(S, 0.3, 0.3, WS + 0.7, 14, 0, ye, -0.3, 0, 0, Math.PI / 2, C.accent);
    for (const sx of [-1, 1]) { addBox(S, 0.12, 1.0, 0.6, sx * 1.15, ye - 0.35, -0.3, C.accent); addCylinder(S, 0.12, 0.12, 0.3, 8, sx * 1.9, ye, -0.3, 0, 0, Math.PI / 2, C.chrome); }
    addBox(S, 0.8, 0.3, 0.9, 2.15, ye - 0.25, 0.4, C.dark);
    addCylinder(S, 0.3, 0.3, 1.1, 14, 2.15, ye + 0.05, 0.4, Math.PI / 2, 0, 0, C.body);
    addBox(S, 0.2, 0.2, 0.2, 2.15, ye + 0.42, 0.2, C.dark);
    addBox(S, 0.18, 0.7, 1.2, 1.95, ye - 0.15, -0.1, C.hazard);
    addHazard(S, 0.7, 0.5, xf(2.05, ye - 0.15, -0.72, Math.PI), C.hazard, C.hazardDark, 0.14, 0.03);
    // exciter counterweight sets (spin nodes) sit outboard of the cheek plates
    for (const [node, sx] of [[exL, -1], [exR, 1]]) {
      const xw = sx * 1.68, pv = lw(xw, ye, -0.3);
      node.pivot.copy(pv);
      const W = [];
      addCylinder(W, 0.46, 0.46, 0.13, 18, xw, ye, -0.3, 0, 0, Math.PI / 2, C.frame);
      addBox(W, 0.14, 0.62, 0.34, xw, ye + 0.38, -0.3, C.hazard);
      addBox(W, 0.16, 0.34, 0.2, xw, ye - 0.3, -0.3, C.hazardDark);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; addCylinder(W, 0.03, 0.03, 0.17, 6, xw + sx * 0.02, ye + Math.cos(a) * 0.36, -0.3 + Math.sin(a) * 0.36, 0, 0, Math.PI / 2, C.chrome); }
      place(W, node);
    }
    // ring guards (open bar cages) around each counterweight set
    for (const sx of [-1, 1]) {
      const xg = sx * 1.78;
      for (let k = 0; k < 12; k++) {
        const a0 = k / 12 * Math.PI * 2, a1 = (k + 1) / 12 * Math.PI * 2;
        addWire(S, [xg, ye + Math.cos(a0) * 0.6, -0.3 + Math.sin(a0) * 0.6], [xg, ye + Math.cos(a1) * 0.6, -0.3 + Math.sin(a1) * 0.6], C.hazard, 0.022, 4);
      }
      for (const a of [0.5, 2.1, 3.7, 5.3]) addWire(S, [xg, ye, -0.3], [xg, ye + Math.cos(a) * 0.6, -0.3 + Math.sin(a) * 0.6], C.hazard, 0.016, 4);
    }
    place(S, body);

    // springs and the isolation frame (static, world frame): equal-length springs under an inclined support beam
    const sZ = [-HL / 3, HL / 3], yTopAt = (xs, z) => lw(xs, -hd - 0.05, (z - zc) / Math.cos(TH)).y - 0.04, SPH = 0.95;
    for (const sx of [-1, 1]) {
      const xs = sx * (WS / 2 + 0.05), za = -HL / 3 - 1.3, zb = HL / 3 + 1.3;
      addBeam(rs, [xs, yTopAt(xs, za) - SPH - 0.13, za], [xs, yTopAt(xs, zb) - SPH - 0.13, zb], 0.34, 0.26, C.frame, [1, 0, 0]);
      for (const z of sZ) {
        const yTop = yTopAt(xs, z), yBot = yTop - SPH;
        addBeam(rs, [sx * HW, yBot - 0.13, z], [xs, yBot - 0.13, z], 0.3, 0.3, C.frame, [0, 0, 1]);
        addCylinder(rs, 0.2, 0.2, 0.05, 12, xs, yBot + 0.02, z, 0, 0, 0, C.steel);
        addCylinder(rs, 0.2, 0.2, 0.05, 12, xs, yTop - 0.02, z, 0, 0, 0, C.steel);
        const nC = 7;
        for (let k = 0; k < nC; k++) { const y = lerp(yBot + 0.1, yTop - 0.1, k / (nC - 1)); addCylinder(rs, 0.2, 0.2, 0.05, 12, xs, y, z, 0, 0, 0, C.hazard); }
        addCylinder(rs, 0.06, 0.06, yTop - yBot, 8, xs, (yTop + yBot) / 2, z, 0, 0, 0, C.dark);
      }
    }
  }

  // chutes: one per deck plus a fines chute, each with a hinged diversion gate in the throat
  const chuteRoutes = [];
  {
    const alpha1 = N === 4 ? [26, 33, 40, 46, 55] : [30, 38, 46, 52, 55].slice(0, N).concat([55]);
    const laneX = [-3.6, 3.6, -1.2, 1.2, 0];
    for (let i = 0; i < nCh; i++) {
      const isFines = i === N, yd = (N - 1) / 2 * DSP - i * DSP;
      const P0 = isFines ? lw(0, -HDK / 2 - 0.4, 2.8) : lw(0, yd + 0.12, 4.3);
      const a1 = alpha1[i] * Math.PI / 180, z1 = HLc + 0.5;
      const P1 = new THREE.Vector3(0, P0.y - (z1 - P0.z) * Math.tan(a1), z1);
      let P2, pile = null, belt = null;
      const s = i % 2 === 0 ? 1 : -1;
      if (cfg === 'Onto heaps in front') { P2 = new THREE.Vector3(s * 3.1, 2.55, z1 + [12.5, 10.5, 8.5, 6.5, 4.5][i]); pile = [P2.x, P2.z]; }
      else if (cfg === 'Left and right') { P2 = new THREE.Vector3(s * (10.2 - 1.7 * Math.floor(i / 2)), 2.55, z1 + 2.2 + 1.5 * Math.floor(i / 2)); pile = [P2.x, P2.z]; }
      else { const yb = [6.6, 5.2, 3.9, 2.8, 1.9][i]; P2 = new THREE.Vector3(laneX[i], yb + 0.55, z1 + 3.2); belt = { x: laneX[i], y: yb, z: P2.z - 0.8 }; }
      chuteRoutes.push({ i, P0, P1, P2, pile, belt, isFines });
    }
    const trough = (parts, a, b, w, h, hexO, hexI, seed) => {
      const f = new THREE.Vector3().subVectors(b, a), L = f.length(); if (L < 0.05) return; f.normalize();
      const upw = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(upw, f).normalize(), upv = new THREE.Vector3().crossVectors(f, right).normalize();
      const A = (v) => [v.x, v.y, v.z];
      addBeam(parts, A(a), A(b), w, 0.07, hexO, [0, 1, 0]);
      for (const sgn of [-1, 1]) {
        const o = right.clone().multiplyScalar(sgn * (w / 2 - 0.02)), u = upv.clone().multiplyScalar(h / 2);
        addBeam(parts, A(a.clone().add(o).add(u)), A(b.clone().add(o).add(u)), 0.06, h, hexO, [0, 1, 0]);
        addBeam(parts, A(a.clone().add(o).add(upv.clone().multiplyScalar(h))), A(b.clone().add(o).add(upv.clone().multiplyScalar(h))), 0.1, 0.07, C.frame, [0, 1, 0]);
      }
      const lift = upv.clone().multiplyScalar(0.05);
      addBeam(parts, A(a.clone().add(lift)), A(b.clone().add(lift)), w - 0.14, 0.03, hexI, [0, 1, 0]);
      const rnd = mulberry32(seed);
      for (let k = 0; k < 5; k++) {
        const off = right.clone().multiplyScalar((rnd() - 0.5) * (w - 0.3)), t0 = rnd() * 0.3, t1 = 0.55 + rnd() * 0.45, up2 = upv.clone().multiplyScalar(0.075);
        addWire(parts, A(a.clone().lerp(b, t0).add(off).add(up2)), A(a.clone().lerp(b, t1).add(off).add(up2)), k % 2 ? C.dark : C.steel, 0.013, 4);
      }
      const nRib = Math.floor(L / 1.4);
      for (let k = 1; k <= nRib; k++) { const c = a.clone().lerp(b, k / (nRib + 1)); addBeam(parts, A(c.clone().add(upv.clone().multiplyScalar(h * 0.5))), A(c.clone().add(upv.clone().multiplyScalar(h * 0.5)).add(f.clone().multiplyScalar(0.1))), w + 0.14, h + 0.1, C.frame, [0, 1, 0]); }
    };
    const CH = chutesN.solid;
    for (const r of chuteRoutes) {
      const { P0, P1, P2, i } = r;
      trough(CH, P0, P1, 2.3, 0.55, chuteHex, linerHex, 100 + i);
      const P1b = P1.clone().add(new THREE.Vector3(0, -0.06, 0.0));
      addBox(CH, 1.9, 0.5, 0.5, P1.x, P1.y + 0.05, P1.z + 0.2, C.frame);                    // collar / transition box at the wall
      trough(CH, P1b, P2, 1.5, 0.5, chuteHex, linerHex, 200 + i);
      const q = new THREE.Vector3().subVectors(P2, P1b).normalize();
      addBeam(CH, [P2.x, P2.y + 0.0, P2.z], [P2.x + q.x * 0.5, P2.y - 0.2, P2.z + q.z * 0.5], 1.4, 0.05, C.wear, [0, 1, 0]);   // spoon lip
      // post support under the long exterior leg
      const pc = P1b.clone().lerp(P2, 0.62);
      addWire(CH, [pc.x, pc.y - 0.1, pc.z], [pc.x, 0.3, pc.z], C.frame, 0.09, 6);
      addBox(CH, 0.6, 0.3, 0.6, pc.x, 0.15, pc.z, C.concrete);
      addBox(CH, 0.3, 0.1, 0.3, pc.x, pc.y - 0.12, pc.z, C.frame);
      addLamp(CH, chutesN.glass, P1.x + 1.2, P1.y + 0.95, P1.z - 0.2, 0.26, 0.18, 0.18, 0, C.frame, C.light, 0.5);
      // diversion gate (own node): hinged on the left cheek, swings about the vertical
      const gn = gates[i], tg = 1.15, aG = P0.clone().lerp(P1, 0.28), bG = P0.clone().lerp(P1, 0.28 + 1.3 / P0.distanceTo(P1));
      const xh = -1.04;
      gn.pivot.set(xh, aG.y + 0.04, aG.z);
      addBeam(gn.solid, [xh, aG.y + 0.04, aG.z], [xh, bG.y + 0.04, bG.z], 0.06, 0.62, C.hazard, [0, 1, 0]);
      addHazard(gn.solid, 0.5, 0.5, xf(xh + 0.04, (aG.y + bG.y) / 2 + 0.3, (aG.z + bG.z) / 2, Math.PI / 2), C.hazard, C.hazardDark, 0.12, 0.012);
      addCylinder(gn.solid, 0.06, 0.06, 0.76, 8, xh, aG.y + 0.3, aG.z, 0, 0, 0, C.chrome);
      addBox(gn.solid, 0.5, 0.06, 0.06, xh + 0.25, aG.y + 0.65, aG.z, C.frame);                  // actuator lever
      addCylinder(CH, 0.1, 0.1, 0.5, 8, xh - 0.15, aG.y + 0.7, aG.z - 0.2, Math.PI / 2, 0, 0, C.accent);  // gate ram barrel
    }
    // terminals: stockpiles / conveyor stubs
    for (const r of chuteRoutes) {
      if (r.pile) addPile(rs, r.pile[0], 0, r.pile[1], 2.15, C.rock, lerpHex(C.rock, C.sand, 0.4), lerpHex(C.sand, C.earth, 0.3), 31 + r.i, 14);
      if (r.belt) {
        const b = r.belt, T = [], len = 8.0, z0 = b.z;
        for (const sx of [-1, 1]) { addBox(T, 0.1, 0.22, len, sx * 0.72, b.y - 0.35, z0 + len / 2, C.frame); addBox(T, 0.1, 0.22, len, sx * 0.72, b.y - 0.9, z0 + len / 2, C.frame); }
        addBox(T, 1.4, 0.04, len, 0, b.y - 0.02, z0 + len / 2, C.rubber);
        for (const sx of [-1, 1]) addBeam(T, [sx * 0.55, b.y + 0.14, z0], [sx * 0.55, b.y + 0.14, z0 + len], 0.05, 0.3, C.rubber, [0, 1, 0]);
        for (let z = z0 + 0.4; z < z0 + len; z += 0.9) { addBox(T, 1.5, 0.05, 0.05, 0, b.y - 0.32, z, C.frame); addBox(T, 0.35, 0.06, 0.04, 0, b.y - 0.06, z, C.steel); }
        for (let z = z0 + 0.4; z < z0 + len - 0.5; z += 3.2) for (const sx of [-1, 1]) {
          addBeam(T, [sx * 0.7, 0.3, z], [sx * 0.65, b.y - 0.9, z], 0.16, 0.16, C.frame, [0, 0, 1]);
          addBox(T, 0.6, 0.3, 0.6, sx * 0.7, 0.15, z, C.concrete);
        }
        addBox(T, 0.9, 0.5, 0.4, 0, b.y + 0.12, z0 + 0.25, C.wear);       // loading-zone skirt box under the chute spoon
        for (const q of T) rs.push(q);
        addHazard(rs, 1.1, 0.3, xf(0, b.y - 0.55, z0 + len - 0.05), C.hazard, C.hazardDark, 0.14, 0.03);
      }
    }
  }

  // cladding: generic cell-grid siding per face, with louvres, strip glazing, maintenance ports and chute openings
  const faceDef = {
    px: { yaw: Math.PI / 2, T: (u, v) => xf(HWc, v, -u, Math.PI / 2), lo: -HLc, hi: HLc, uOfWorld: (x, z) => -z },
    nx: { yaw: -Math.PI / 2, T: (u, v) => xf(-HWc, v, u, -Math.PI / 2), lo: -HLc, hi: HLc, uOfWorld: (x, z) => z },
    pz: { yaw: 0, T: (u, v) => xf(u, v, HLc, 0), lo: -HWc, hi: HWc, uOfWorld: (x, z) => x },
    nz: { yaw: Math.PI, T: (u, v) => xf(-u, v, -HLc, Math.PI), lo: -HWc, hi: HWc, uOfWorld: (x, z) => -x }
  };
  const cladFace = (id, rects, nMod) => {
    const fd = faceDef[id], uE = new Set([fd.lo, fd.hi]), vE = new Set([yF[0], ...yF.slice(1), yRf]);
    for (let m = 1; m < nMod; m++) uE.add(fd.lo + (fd.hi - fd.lo) * m / nMod);
    for (const r of rects) { uE.add(r.u0); uE.add(r.u1); vE.add(r.v0); vE.add(r.v1); }
    const U = [...uE].filter(u => u >= fd.lo - 1e-6 && u <= fd.hi + 1e-6).sort((a, b) => a - b), V = [...vE].sort((a, b) => a - b);
    const inRect = (uc, vc) => rects.find(r => uc > r.u0 && uc < r.u1 && vc > r.v0 && vc < r.v1);
    for (let iu = 0; iu < U.length - 1; iu++) for (let iv = 0; iv < V.length - 1; iv++) {
      const du = U[iu + 1] - U[iu], dv = V[iv + 1] - V[iv];
      if (du < 0.08 || dv < 0.08) continue;
      const uc = (U[iu] + U[iu + 1]) / 2, vc = (V[iv] + V[iv + 1]) / 2, r = inRect(uc, vc), T = fd.T(uc, vc);
      if (!r) addCorrugated(clad.solid, du - 0.02, dv - 0.02, T, C.siding, 0.42, 0.03);
      else if (r.kind === 'louver') addLouvers(clad.solid, du - 0.04, dv - 0.04, T, C.trim, 0.2, 0.12, C.siding);
      else if (r.kind === 'glass') clad.glass.push({ g: box(du - 0.06, dv - 0.06, 0.03).applyMatrix4(T), c: C.glass });
    }
    for (const r of rects) {
      if (r.kind === 'port' || r.kind === 'door' || r.kind === 'duct' || r.kind === 'glass') {
        const uc = (r.u0 + r.u1) / 2, vc = (r.v0 + r.v1) / 2, w = r.u1 - r.u0, h = r.v1 - r.v0, T = fd.T(uc, vc), hexF = r.kind === 'port' ? C.hazard : C.trim;
        const add = (g, c) => { g.applyMatrix4(T); rs.push({ g, c }); };
        for (const sy of [-1, 1]) add(box(w + 0.16, 0.1, 0.16, 0, sy * (h / 2 + 0.03), 0.05), hexF);
        for (const sx of [-1, 1]) add(box(0.1, h + 0.16, 0.16, sx * (w / 2 + 0.03), 0, 0.05), hexF);
        if (r.kind === 'port') {   // hinged cover leaf swung open against the wall
          const g = box(0.04, h - 0.1, w * 0.46, 0, 0, 0); g.applyMatrix4(xf(w / 2 + 0.2, 0, 0.32, 0.9)); g.applyMatrix4(T); rs.push({ g, c: C.frame });
        }
        if (r.kind === 'duct') {   // rubber dust-seal flap over the opening head
          const g = box(w, 0.4, 0.04, 0, h / 2 - 0.2, 0.12); g.applyMatrix4(T); rs.push({ g, c: C.rubber });
        }
      }
    }
  };
  {
    const sideRects = [];
    const portZ = [[-2.6, -0.4], [-5.9, -3.7]];
    for (const y0 of [yF[1], yF[2]]) for (const [z0, z1] of portZ) sideRects.push({ u0: -z1, u1: -z0, v0: y0 + 0.75, v1: y0 + 3.15, kind: 'port' });
    for (const y0 of [yF[0], yF[3]]) sideRects.push({ u0: -HL + 0.2, u1: HL - 0.2, v0: y0 + 2.7, v1: y0 + 3.6, kind: 'louver' });
    const doorRects = [];
    if (acc !== 'A ladder') for (const y0 of yF) doorRects.push({ u0: -3.9, u1: -2.9, v0: y0, v1: y0 + 2.2, kind: 'door' });          // stair doors, world z 2.9 .. 3.9
    cladFace('px', sideRects.concat(doorRects), 6);
    const nxRects = [];
    for (const y0 of [yF[1], yF[2]]) for (const [z0, z1] of [[-5.5, -1.7], [1.7, 5.5]]) nxRects.push({ u0: z0, u1: z1, v0: y0 + 1.1, v1: y0 + 2.9, kind: 'glass' });
    for (const y0 of [yF[0], yF[3]]) nxRects.push({ u0: -HL + 0.2, u1: HL - 0.2, v0: y0 + 2.7, v1: y0 + 3.6, kind: 'louver' });
    cladFace('nx', nxRects, 6);
    const pzRects = [];
    for (const r of chuteRoutes) pzRects.push({ u0: -1.3, u1: 1.3, v0: r.P1.y - 0.55, v1: r.P1.y + 0.75, kind: 'duct' });
    pzRects.push({ u0: -HW + 0.4, u1: HW - 0.4, v0: yF[3] + 2.7, v1: yF[3] + 3.6, kind: 'louver' });
    pzRects.push({ u0: -HW + 0.4, u1: -1.8, v0: yF[0] + 2.7, v1: yF[0] + 3.6, kind: 'louver' });
    pzRects.push({ u0: 1.8, u1: HW - 0.4, v0: yF[0] + 2.7, v1: yF[0] + 3.6, kind: 'louver' });
    cladFace('pz', pzRects, 4);
    const nzRects = [{ u0: -1.3, u1: 1.3, v0: 15.6 - 0.2, v1: 15.6 + 1.0, kind: 'duct' }];
    for (const y0 of [yF[0], yF[3]]) nzRects.push({ u0: -HW + 0.4, u1: HW - 0.4, v0: y0 + 2.7, v1: y0 + 3.6, kind: 'louver' });
    for (const y0 of [yF[1], yF[2]]) nzRects.push({ u0: -3.2, u1: -0.4, v0: y0 + 1.1, v1: y0 + 2.9, kind: 'glass' });
    cladFace('nz', nzRects, 4);
    // frame trim band at each floor and the eave, roof vent turbines, exhaust stack and hoist beam
    for (const y of yF.slice(1)) {
      for (const sx of [-1, 1]) addBox(clad.solid, 0.14, 0.2, 2 * HL + 0.4, sx * (HW + 0.13), y + 0.0, 0, C.trim);
      for (const sz of [-1, 1]) addBox(clad.solid, 2 * HW + 0.4, 0.2, 0.14, 0, y + 0.0, sz * (HL + 0.13), C.trim);
    }
  }
  // roof furniture
  for (const [x, z] of [[-2.2, -2.0], [2.2, 2.4]]) {
    addCylinder(rs, 0.5, 0.5, 0.5, 12, x, yRf + 0.55, z, 0, 0, 0, C.frame);
    addLathe(rs, [[0.5, 0], [0.62, 0.25], [0.5, 0.55], [0.12, 0.8], [0.0, 0.85]], 14, x, yRf + 0.8, z, 0, 0, 0, C.siding);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; addBox(rs, 0.04, 0.4, 0.2, x + Math.cos(a) * 0.55, yRf + 1.05, z + Math.sin(a) * 0.55, C.steel); }
  }
  addCylinder(rs, 0.5, 0.5, 3.2, 14, 3.0, yRf + 1.9, -3.4, 0, 0, 0, C.siding);
  addLathe(rs, [[0.5, 0], [0.56, 0.1], [0.5, 0.2]], 14, 3.0, yRf + 3.5, -3.4, 0, 0, 0, C.trim);
  addBox(rs, 1.2, 0.9, 0.9, 2.4, yRf + 0.75, -1.8, C.accent);
  addWire(rs, [2.4, yRf + 1.0, -2.2], [3.0, yRf + 1.0, -2.9], C.siding, 0.2, 8);
  addBeam(rs, [0, yRf + 2.4, -4.6], [0, yRf + 2.4, HL + 3.6], 0.25, 0.3, C.frame, [1, 0, 0]);       // hoist monorail projecting over the front
  for (const z of [-4.6, 3.0]) addBeam(rs, [0, yRf + 0.3, z], [0, yRf + 2.4, z], 0.2, 0.2, C.frame, [1, 0, 0]);
  addBox(rs, 0.5, 0.4, 0.5, 0, yRf + 2.1, HL + 2.0, C.body); addWire(rs, [0, yRf + 2.1, HL + 2.0], [0, yRf + 0.8, HL + 2.0], C.dark, 0.03, 4); addBox(rs, 0.3, 0.2, 0.1, 0, yRf + 0.7, HL + 2.0, C.hazard);
  for (const [x, z] of [[-HW - 0.3, -HL - 0.3], [HW + 0.3, -HL - 0.3]]) {
    addWire(rs, [x, yRf + 0.9, z], [x, yRf + 5.2, z], C.steel, 0.07, 8);
    for (const dz of [-0.14, 0.14]) addLamp(rs, rg, x, yRf + 5.3, z + dz * 2, 0.34, 0.22, 0.22, Math.PI, C.frame, C.light, 0.5);
  }
  rg.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(-HW - 0.3, yRf + 1.1, HL + 0.3), c: C.beacon });
  rg.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8).translate(0, yRf + 4.1, -3.4), c: C.beacon });

  // feed gallery: enclosed inclined belt gallery rising into the back wall, one a-frame bent under it
  {
    const zA = -HLc - 0.1, yA = 15.6, ang = 14 * Math.PI / 180, Lg = 12, zB = zA - Lg * Math.cos(ang), yB = yA - Lg * Math.sin(ang);
    const a = [0, yA, zA], b = [0, yB, zB];
    const gx = 1.25;
    for (const sx of [-1, 1]) { addBeam(rs, [sx * gx, yA - 0.5, zA], [sx * gx, yB - 0.5, zB], 0.14, 0.2, C.frame, [0, 1, 0]); addBeam(rs, [sx * gx, yA + 0.9, zA], [sx * gx, yB + 0.9, zB], 0.1, 0.14, C.frame, [0, 1, 0]); }
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, y = lerp(yA, yB, t), z = lerp(zA, zB, t);
      for (const sx of [-1, 1]) addWire(rs, [sx * gx, y - 0.5, z], [sx * gx, y + 0.9, z], C.frame, 0.035, 5);
      if (k < 6) { const t2 = (k + 1) / 6, y2 = lerp(yA, yB, t2), z2 = lerp(zA, zB, t2); for (const sx of [-1, 1]) addWire(rs, [sx * gx, y - 0.5, z], [sx * gx, y2 + 0.9, z2], C.frame, 0.03, 5); }
    }
    const P = (x, y, z) => [x, y, z];
    for (const sx of [-1, 1]) addPanel(clad.solid, P(sx * gx, yA - 0.5, zA), P(sx * gx, yA + 0.9, zA), P(sx * gx, yB + 0.9, zB), P(sx * gx, yB - 0.5, zB), C.siding, 0.04, [0, yA, zA], false);
    addPanel(clad.solid, P(-gx - 0.05, yA + 0.95, zA), P(gx + 0.05, yA + 0.95, zA), P(gx + 0.05, yB + 0.95, zB), P(-gx - 0.05, yB + 0.95, zB), C.siding, 0.05, [0, yA, zA], false);
    addBox(rs, 1.5, 0.05, Lg, 0, (yA + yB) / 2 - 0.3, (zA + zB) / 2, C.dark);
    const zb = lerp(zA, zB, 0.65), yb = lerp(yA, yB, 0.65) - 0.55;
    for (const sx of [-1, 1]) {
      addBeam(rs, [sx * 1.7, 0.4, zb], [sx * 1.0, yb, zb], 0.22, 0.22, C.frame, [0, 0, 1]);
      addBox(rs, 1.1, 0.4, 1.1, sx * 1.7, 0.2, zb, C.concrete);
    }
    addBeam(rs, [-1.0, yb, zb], [1.0, yb, zb], 0.2, 0.22, C.frame, [0, 0, 1]);
    addWire(rs, [-1.7, 0.6, zb], [1.0, yb - 0.4, zb], C.frame, 0.045, 5); addWire(rs, [1.7, 0.6, zb], [-1.0, yb - 0.4, zb], C.frame, 0.045, 5);
    addHazard(rs, 1.0, 0.3, xf(0, yA + 0.1, zB, 0), C.hazard, C.hazardDark, 0.14, 0.03);
    addBox(rs, 2.6, 1.6, 0.06, 0, yB + 0.2, zB - 0.02, C.siding);   // gallery open-end cap (belt continues off-module)
    addBox(rs, 1.2, 0.5, 0.04, 0, yB + 0.1, zB - 0.06, C.dark);
  }

  // access: switchback stair tower with landings (stairs / full), caged side gantries (full), hooped safety ladder (none)
  {
    const SN = stairN.solid, SGl = stairN.glass;
    const landing = (x0, x1, z0, z1, y, rails) => {
      deck(SN, x1 - x0, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2);
      for (const r of rails) addRail(SN, r.map(([x, z]) => [x, y, z]), C.hazard, { h: 1.05, kick: 0.1, gap: 2.2 });
      addBeam(SN, [x0, y - 0.18, (z0 + z1) / 2], [x1, y - 0.18, (z0 + z1) / 2], 0.14, 0.2, C.frame, [0, 0, 1]);
    };
    if (acc !== 'A ladder') {
      const x0 = HWc + 0.3, x1 = HWc + 2.9, z0 = 4.0, levels = [0, 3, 7, 11, 15, 19];
      for (let s = 0; s < levels.length - 1; s++) {
        const yA = levels[s], yB = levels[s + 1], rise = yB - yA, half = rise / 2, L = half * 1.28;
        const xa = x0 + 0.65, xb = x1 - 0.65;
        addStair(SN, [xa, yA + 0.05, z0], [xa, yA + half, z0 + L], 0.9, C.frame, C.dark, C.hazard);
        landing(x0, x1, z0 + L, z0 + L + 1.2, yA + half, [[[x0, z0 + L + 1.2], [x1, z0 + L + 1.2], [x1, z0 + L]], [[x0, z0 + L], [x0, z0 + L + 1.2]]]);
        addStair(SN, [xb, yA + half, z0 + L], [xb, yB, z0], 0.9, C.frame, C.dark, C.hazard);
        for (const [x, z] of [[x0, z0 + L + 1.2], [x1, z0 + L + 1.2]]) addBox(SN, 0.2, yA + half, 0.2, x, (yA + half) / 2, z, C.frame);
        if (yA > 0 || s === 0) for (const [x, z] of [[x1, z0 - 1.2], [x1, z0 + L + 1.2]]) addBox(SN, 0.2, yB, 0.2, x, yB / 2, z, C.frame);
        landing(x0 - 0.25, x1, z0 - 1.2, z0, yB, [[[x1, z0], [x1, z0 - 1.2], [x0 - 0.25, z0 - 1.2], [x0 - 0.25, z0]]]);
        addLamp(SN, SGl, x1 - 0.1, yB + 1.2, z0 - 1.2, 0.26, 0.18, 0.18, Math.PI, C.frame, C.light, 0.4);
        addHazard(SN, 1.2, 0.3, xf(x0 - 0.12, yB - 0.28, z0 - 0.6, Math.PI / 2), C.hazard, C.hazardDark, 0.12, 0.02);
      }
      // top landing roof ladder for 'Stairs' is the last flight; 'Stairs and galleries' adds the gantries
      addBox(SN, 1.3, 0.04, 0.55, x1 - 0.2, 0.02, z0 - 1.5, C.dark);
    } else {
      // hooped ladder up the back face with two intermediate landings
      const xl = -2.2, zl = -HLc - 0.55;
      addCageLadder(SN, xl, zl, 0, yRf + 0.2, C.hazard, C.steel, -1);
      for (const y of [7, 15]) { deck(SN, 1.4, 0.9, xl, y, zl - 0.05); addRail(SN, [[xl - 0.7, y, zl + 0.45], [xl - 0.7, y, zl - 0.5], [xl + 0.7, y, zl - 0.5], [xl + 0.7, y, zl + 0.45]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 }); }
    }
    if (acc === 'Stairs and galleries') {
      for (const y of [yF[1], yF[2]]) {
        const xg = HWc + 0.7;
        deck(SN, 1.4, 9.5, xg, y, -4.15);
        addRail(SN, [[HWc + 1.4, y, 0.6], [HWc + 1.4, y, -8.9], [HWc + 0.1, y, -8.9]], C.hazard, { h: 1.05, kick: 0.1, gap: 1.5 });
        for (let z = 0.4; z > -8.9; z -= 2.4) addBeam(SN, [HWc + 0.05, y - 0.18, z], [HWc + 1.4, y - 0.18, z], 0.12, 0.2, C.frame, [0, 0, 1]);
        for (const z of [-8.9, -3.0]) addBox(SN, 0.2, y, 0.2, HWc + 1.4, y / 2, z, C.frame);
        addLamp(SN, SGl, HWc + 1.35, y + 1.3, -2.2, 0.26, 0.18, 0.18, Math.PI / 2, C.frame, C.light, 0.4);
      }
      addCageLadder(SN, HWc + 0.8, -9.15, yF[1], yF[2], C.hazard, C.steel, -1);
      addCageLadder(SN, HWc + 0.8, -9.15, 0, yF[1], C.hazard, C.steel, -1);
    }
    // safety station by the stair foot
    const eyeX = acc === 'A ladder' ? -3.2 : HWc + 3.9, eyeZ = acc === 'A ladder' ? -HL - 1.6 : 2.2;
    addCylinder(rs, 0.04, 0.04, 1.0, 8, eyeX, 0.5, eyeZ, 0, 0, 0, C.hazard);
    addBox(rs, 0.5, 0.06, 0.4, eyeX, 1.0, eyeZ + 0.08, C.hazard);
    addCylinder(rs, 0.17, 0.12, 0.1, 10, eyeX, 1.06, eyeZ + 0.1, 0, 0, 0, C.steel);
    addBox(rs, 0.55, 0.45, 0.03, eyeX, 1.55, eyeZ, C.sign);
    addBox(rs, 0.12, 0.34, 0.04, eyeX, 1.55, eyeZ + 0.01, C.white); addBox(rs, 0.34, 0.12, 0.04, eyeX, 1.55, eyeZ + 0.01, C.white);
    addCylinder(rs, 0.04, 0.04, 2.3, 8, eyeX - 1.0, 1.15, eyeZ, 0, 0, 0, C.steel);
    addBox(rs, 0.95, 0.7, 0.05, eyeX - 1.0, 2.0, eyeZ, C.sign);
    addBox(rs, 0.84, 0.58, 0.02, eyeX - 1.0, 2.0, eyeZ + 0.03, C.white);
    addText(rs, 'MUSTER', 0.12, eyeX - 1.0, 1.9, C.white, 0.02, xf(0, 0, eyeZ + 0.06), 0.02);
  }
  // dust-suppression cannon aimed at the discharge piles / belt heads
  {
    const target = chuteRoutes.reduce((acc2, r) => acc2.add(r.P2), new THREE.Vector3()).multiplyScalar(1 / chuteRoutes.length);
    const cx = cfg === 'Left and right' ? 0 : 7.0, cz = cfg === 'Left and right' ? 14.0 : HL + 3.0;
    const cn = makeNode('dustCannon', [0, 0, 0], root);
    addDustCannon(cn.solid, cn.glass, { x: cx, y: 0, z: cz, yaw: Math.atan2(target.x - cx, target.z - cz), pitch: 0.34, skid: C.hazard, body: C.body, dark: C.dark, steel: C.steel, brass: C.brass, mist: C.white, mistLen: 4.2, mistR: 1.0 });
  }
  return root;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = industrial({
  name: 'Screen house',
  settings: {
    unitNumber: unitNumber('SC-12', 'on its front and its roof'),
    screenDecks: { type: 'range', default: 3, min: 2, max: 4, step: 1, label: 'Sieves', affects: 'geometry', describe: 'How many sieves lie above each other. Each has its own chute.' },
    chuteConfiguration: { type: 'choice', default: 'Onto heaps in front', label: 'Chutes', affects: 'geometry', options: ['Onto heaps in front', 'Left and right', 'Onto belts'], describe: 'Where the stones come out.' },
    accessGantries: { type: 'choice', default: 'Stairs and galleries', label: 'Ways up', affects: 'geometry', options: ['A ladder', 'Stairs', 'Stairs and galleries'], describe: 'How one gets to its floors.' },
  },
  rig: {
    sieves: { axis: 'x', range: [-1, 1], driver: 'sweep', gain: 6, nodes: ['screenBody'], describe: 'The sieves shake.' },
    shaker: { axis: 'x', range: [0, 360], driver: 'spin', gain: 15, nodes: ['exciterL', 'exciterR'], ratio: { exciterR: -1 }, describe: 'The weights that shake them turn.' },
    gates: { axis: 'y', range: [-35, 35], nodes: ['gateA', 'gateB', 'gateC', 'gateD', 'gateE'], describe: 'The flaps in the chutes swing.' },
  },
  build,
});
