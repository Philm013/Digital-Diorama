/*
 * A rack with two faces from the shop of a trailer dealer: ball mounts, pintle hooks, shackles, locks and chocks on
 * pegs and shelves.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBox, addCylinder, addExtrusion, addGeo, addText, addTube, addWire, box, emit, helixPts, kit, mix, mtx,
  pivot, rng, shade, textWidth, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KB = kit(), KC = kit(), KH = kit();
  const W = 2.4, H = 1.9, base = p.rackType === 'Wheels' ? 0.16 : 0.03, rnd = rng(31), dens = p.stockDensity;
  const keep = () => rnd() < dens;
  // A-frame ends + rails + pegboard faces on both sides
  for (const s of [-1, 1]) {
    addTube(K.s, [[s * W / 2, base, -0.6], [s * W / 2, base + H, -0.06], [s * W / 2, base + H + 0.04, 0], [s * W / 2, base + H, 0.06], [s * W / 2, base, 0.6]], 0.025, C.rack, 20, 6);
    addWire(K.s, [s * W / 2, base, -0.62], [s * W / 2, base, 0.62], C.rack, 0.025, 6);
    if (p.rackType === 'Wheels') for (const z of [-0.55, 0.55]) { addBox(K.s, 0.05, 0.05, 0.05, s * W / 2, base - 0.04, z, C.caster); addCylinder(K.s, 0.06, 0.06, 0.04, 12, s * W / 2, 0.06, z, 0, 0, Math.PI / 2, C.blackSteel); }
    else for (const z of [-0.55, 0.55]) addBox(K.s, 0.15, 0.012, 0.15, s * W / 2, 0.006, z, C.rack);
  }
  addWire(K.s, [-W / 2, base + H + 0.04, 0], [W / 2, base + H + 0.04, 0], C.rack, 0.025, 6);
  const faceAng = Math.atan2(0.54, H);
  for (const f of [-1, 1]) {
    const fm = mtx(0, base + H / 2 + 0.1, f * 0.3, -f * faceAng, f > 0 ? 0 : Math.PI, 0); // leaning A-frame face, local +Z = outward
    addGeo(K.s, box(W - 0.06, H - 0.3, 0.02), mix(C.peg, 0xd9dde2, 0.5), fm.clone());          // light slatwall face for contrast
    for (let y = -0.74; y < 0.78; y += 0.12) addGeo(K.s, box(W - 0.1, 0.014, 0.006, 0, y, 0.012), shade(C.peg, -0.1), fm.clone()); // slat grooves
    // hanging stock on pegs: rows of drop hitches / tri-balls / pintles / WD bars
    for (let row = 0; row < 4; row++) for (let i = 0; i < 8; i++) {
      if (!keep()) continue;
      const lx = -W / 2 + 0.2 + i * 0.285, ly = 0.62 - row * 0.36;
      const m = new THREE.Matrix4().multiplyMatrices(fm, mtx(lx, ly, 0.02, 0, 0, 0, 1.35));
      addGeo(K.m, new THREE.CylinderGeometry(0.006, 0.006, 0.16, 4).rotateX(Math.PI / 2).translate(0, 0.06, 0.08), C.chrome, m.clone());
      const kind = (row * 8 + i) % 5;
      if (kind === 4 && row >= 2) { addGeo(KB.s, box(0.04, 0.5, 0.04, 0, -0.2, 0.1), C.bar, m.clone()); addGeo(KB.s, box(0.05, 0.08, 0.06, 0, 0.06, 0.1), C.bar, m.clone()); continue; }
      const drop = [0.05, 0.1, 0.15, 0.2, 0.25][i % 5];
      addGeo(KB.s, box(0.05, 0.05, 0.12, 0, 0.0, 0.14), kind === 3 ? C.pintle : C.blackSteel, m.clone());
      addGeo(KB.s, box(0.06, drop + 0.08, 0.025, 0, -drop / 2, 0.21), kind === 3 ? C.pintle : C.blackSteel, m.clone());
      if (kind === 2) { for (const [dy, r] of [[0.05, 0.026], [-0.03, 0.03], [-0.11, 0.036]]) addGeo(KB.m, new THREE.SphereGeometry(r, 10, 6).translate(0, -drop + dy, 0.26), C.chrome, m.clone()); }
      else if (kind === 3) { addGeo(KB.s, new THREE.TorusGeometry(0.04, 0.012, 5, 10, Math.PI * 1.4).rotateY(Math.PI / 2).translate(0, -drop - 0.02, 0.26), C.pintle, m.clone()); }
      else addGeo(KB.m, new THREE.SphereGeometry(0.03 + (i % 3) * 0.004, 10, 6).translate(0, -drop + 0.06, 0.23), C.chrome, m.clone());
      addGeo(K.s, box(0.05, 0.035, 0.003, 0.0, 0.11, 0.035), C.tag, m.clone());
    }
  }
  emit(g, KB);
  // lower shelves: shackles, coupler locks, breakaway coils, chocks
  for (const f of [-1, 1]) {
    const sz = f * 0.48, sy = base + 0.22;
    addBox(K.s, W - 0.06, 0.025, 0.32, 0, sy, sz, C.shelf);
    addBox(K.s, W - 0.06, 0.06, 0.012, 0, sy + 0.03, sz + f * 0.16, C.shelf);
    for (let i = 0; i < 7; i++) {
      const x = -W / 2 + 0.2 + i * 0.33;
      if (!keep()) continue;
      if (i % 3 === 0) { const t = new THREE.TorusGeometry(0.05, 0.012, 5, 12, Math.PI); t.rotateZ(Math.PI); t.translate(x, sy + 0.08, sz); K.s.push({ g: t, c: C.shackle }); addCylinder(K.m, 0.01, 0.01, 0.13, 6, x, sy + 0.08, sz, 0, 0, Math.PI / 2, C.chrome); addCylinder(K.s, 0.06, 0.06, 0.012, 10, x + 0.1, sy + 0.02, sz, 0, 0, 0, C.shackle); }
      else if (i % 3 === 1) { addBox(K.s, 0.1, 0.07, 0.14, x, sy + 0.05, sz, C.lock); addBox(K.m, 0.06, 0.05, 0.02, x, sy + 0.1, sz - 0.05, C.chrome); }
      else addTube(K.s, helixPts(x, sy + 0.03, sz, 0.06, 0.012, 5, 'y', 10), 0.004, C.cable, 50, 4);
    }
    // rubber wheel chocks on the base deck
    for (let i = 0; i < 8; i++) {
      if (!keep()) continue;
      const ch = new THREE.Shape(); ch.moveTo(0, 0); ch.lineTo(0.24, 0); ch.lineTo(0.02, 0.15); ch.lineTo(0, 0.15); ch.closePath();
      addExtrusion(KC.s, ch, 0.11, i % 2 ? C.chockYellow : C.chockBlack, mtx(-W / 2 + 0.2 + i * 0.27, base + 0.02, f * 0.38, 0, f > 0 ? -Math.PI / 2 : Math.PI / 2, 0));
    }
  }
  addBox(K.s, W - 0.04, 0.02, 1.15, 0, base + 0.01, 0, C.shelf);
  emit(g, KC);
  // header sign
  const ht = p.headerText || ' ', hs = Math.min(0.22, (W - 0.3) / Math.max(1, textWidth(ht, 1)));
  for (const s of [-1, 1]) addWire(KH.s, [s * 0.9, base + H + 0.04, 0], [s * 0.9, base + H + 0.22, 0], C.rack, 0.015, 5);
  addBox(KH.s, W - 0.1, 0.34, 0.04, 0, base + H + 0.38, 0, C.header);
  for (const f of [1, -1]) addText(KH.s, ht, hs, 0, base + H + 0.38, C.headerInk, 0.012, mtx(0, 0, f * 0.026, 0, f > 0 ? 0 : Math.PI, 0), hs * 0.17);
  emit(g, KH);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Rack of hitches',
  zones: {
    rack: '#2a2c30', peg: '#3a3d42', shelf: '#45484d', chrome: '#d6dade', blackSteel: '#1b1c1e', pintle: '#c8201a', bar: '#2f2f31', shackle: '#e05a14', lock: '#f2c400',
    cable: '#d0201a', chockBlack: '#161616', chockYellow: '#f2c400', header: '#1d3a7a', headerInk: '#ffffff', tag: '#f6f3e8', caster: '#555a60',
  },
  colorways: {
    'Midnight': { rack: '#141416', peg: '#1d1e21', header: '#111113', headerInk: '#ff5a1f', shackle: '#c0261e', lock: '#c0261e' },
    'Route 66': { rack: '#6cc6c0', peg: '#5bb3ad', header: '#9c3328', headerInk: '#f2ead2', shelf: '#f2ead2' },
    'Fleet': { rack: '#2c2a28', header: '#f2b705', headerInk: '#111111', shackle: '#ff6a00' },
  },
  colours: { rack: 'Rack', header: 'Sign' },
  settings: {
    stockDensity: { type: 'range', default: 0.85, min: 0, max: 1, step: 0.05, label: 'Stock', affects: 'geometry', describe: 'From nearly sold out to full.' },
    rackType: { type: 'choice', default: 'Wheels', options: ['Wheels', 'Plates'], label: 'Stands on', affects: 'geometry', describe: 'On castors, or on plates.' },
    headerText: { type: 'text', default: 'HITCH SHOP', label: 'Sign', affects: 'geometry', describe: 'What the board on top says (letters, figures and dashes).' },
  },
  build,
});
