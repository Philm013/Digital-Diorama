/*
 * An open shed of red steel frames under a corrugated roof, for one trailer or two: a lift on four posts, a wall of
 * tools, a chest with drawers, hoses from the rafters, drums and tyres in the corners.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBar, addBox, addCylinder, addGeo, addLathe, addQuad, addText, addTube, addWire, box, corrugated, emit,
  kit, mix, mtx, pivot, rng, shade, wallPanels, wallRibs, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KL = kit(), KDr = kit(), KH = kit(), KP = kit();
  const bays = p.bayCount, BW = 5.2, W = bays * BW, D = 8.0, EAVE = 4.6, RIDGE = 5.4, cl = p.clutterLevel, rnd = rng(77);
  const ib = (w, h, t) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, -h / 2 + t); s.lineTo(t / 2, -h / 2 + t); s.lineTo(t / 2, h / 2 - t); s.lineTo(w / 2, h / 2 - t); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.lineTo(-w / 2, h / 2 - t); s.lineTo(-t / 2, h / 2 - t); s.lineTo(-t / 2, -h / 2 + t); s.lineTo(-w / 2, -h / 2 + t); s.closePath(); return s; };
  const IB = ib(0.18, 0.3, 0.02);
  const beam = (a, b, rollZ = 0) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B), geo = new THREE.ExtrudeGeometry(IB, { depth: len, bevelEnabled: false }); if (rollZ) geo.rotateZ(rollZ); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), B.clone().sub(A).normalize()); geo.applyMatrix4(new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1))); K.s.push({ g: geo, c: C.iron }); };
  const yRoof = (x) => EAVE + (RIDGE - EAVE) * (1 - Math.abs(x) / (W / 2));
  // slab + oil stains
  addBox(K.s, W + 0.6, 0.15, D + 1.0, 0, 0.075, 0.3, C.slab);
  for (let i = 0; i < 3 + Math.round(cl * 6); i++) { const c = new THREE.CircleGeometry(0.2 + rnd() * 0.5, 14); c.rotateX(-Math.PI / 2); c.scale(1, 1, 0.6 + rnd() * 0.6); c.translate(-W / 2 + 1 + rnd() * (W - 2), 0.152, -D / 2 + 1.5 + rnd() * (D - 2)); K.s.push({ g: c, c: mix(C.stain, C.slab, rnd() * 0.5) }); }
  // red-iron frames: columns + gabled rafters every 4 m; purlins & girts
  const frames = Math.round(D / 4);
  for (let i = 0; i <= frames; i++) {
    const z = -D / 2 + (i / frames) * D;
    for (const s of [-1, 1]) { beam([s * W / 2, 0.15, z], [s * W / 2, EAVE, z], Math.PI / 2); addBox(K.s, 0.4, 0.03, 0.4, s * W / 2, 0.165, z, C.frame); }
    beam([-W / 2, EAVE, z], [0, RIDGE, z]); beam([0, RIDGE, z], [W / 2, EAVE, z]);
    if (bays > 1) beam([0, 0.15, z], [0, RIDGE - 0.15, z], Math.PI / 2);
    for (const s of [-1, 1]) addBar(K.s, [s * W / 2, EAVE - 0.8, z], [s * (W / 2 - 0.8), EAVE + 0.12, z], 0.08, 0.2, C.iron);
  }
  for (let x = -W / 2; x <= W / 2 + 0.01; x += W / (bays * 4)) addBox(K.s, 0.08, 0.16, D + 0.6, x, yRoof(x) + 0.23, 0, C.iron, 0, 0, 0);
  // corrugated roof (two slopes)
  const slope = Math.atan2(RIDGE - EAVE, W / 2), rl = (W / 2 + 0.4) / Math.cos(slope);
  for (const s of [-1, 1]) { const rg = corrugated(D + 0.8, rl, 0.02, 0.15, 0.008); rg.rotateY(Math.PI / 2); rg.applyMatrix4(mtx(s * (W / 4 + 0.2), (EAVE + RIDGE) / 2 + 0.33 - 0.03, 0, 0, 0, s * -slope)); K.m.push({ g: rg, c: C.roof }); }
  // rear wall (corrugated cladding) with man-door + windows as real openings
  const doorO = { x0: W / 2 - 1.6, x1: W / 2 - 0.7, y0: 0.15, y1: 2.35 };
  const winO = []; for (let b = 0; b < bays; b++) winO.push({ x0: -W / 2 + b * BW + 1.0, x1: -W / 2 + b * BW + 2.4, y0: 2.7, y1: 3.6 });
  const rOps = [doorO, ...winO];
  const mR = mtx(0, 0, -D / 2 - 0.12);
  wallPanels(K.s, W + 0.4, EAVE, 0.04, rOps, C.clad, mR);
  wallRibs(K.s, W + 0.4, EAVE, rOps, 0.15, 0.035, 0.03, -0.03, shade(C.clad, -0.06), mR);
  addQuad(K.s, [-W / 2 - 0.2, EAVE, -D / 2 - 0.12], [W / 2 + 0.2, EAVE, -D / 2 - 0.12], [0, RIDGE, -D / 2 - 0.12], [0, RIDGE, -D / 2 - 0.12], C.clad);
  for (const o of winO) { for (const sg of [-1, 1]) addBox(K.gl, (o.x1 - o.x0) / 2 - 0.05, o.y1 - o.y0 - 0.05, 0.01, (o.x0 + o.x1) / 2 + sg * (o.x1 - o.x0) / 4, (o.y0 + o.y1) / 2, -D / 2 - 0.12, C.glass); for (const [a, b] of [[[o.x0, o.y0], [o.x1, o.y0]], [[o.x0, o.y1], [o.x1, o.y1]], [[o.x0, o.y0], [o.x0, o.y1]], [[o.x1, o.y0], [o.x1, o.y1]], [[(o.x0 + o.x1) / 2, o.y0], [(o.x0 + o.x1) / 2, o.y1]]]) addBar(K.s, [a[0], a[1], -D / 2 - 0.1], [b[0], b[1], -D / 2 - 0.1], 0.05, 0.06, C.frame); }
  addBox(K.s, doorO.x1 - doorO.x0 - 0.02, doorO.y1 - doorO.y0, 0.05, (doorO.x0 + doorO.x1) / 2 - 0.35, (doorO.y0 + doorO.y1) / 2, -D / 2 + 0.25, C.frame, 0, -1.1, 0);
  for (const [a, b] of [[[doorO.x0, doorO.y0], [doorO.x0, doorO.y1]], [[doorO.x1, doorO.y0], [doorO.x1, doorO.y1]], [[doorO.x0, doorO.y1], [doorO.x1, doorO.y1]]]) addBar(K.s, [a[0], a[1], -D / 2 - 0.08], [b[0], b[1], -D / 2 - 0.08], 0.07, 0.08, C.frame);
  // side walls: cladding with a high window strip
  for (const s of [-1, 1]) {
    const sw = { x0: -1.5, x1: 1.5, y0: 2.8, y1: 3.6 };
    const mS = mtx(s * (W / 2 + 0.17), 0, -0.07, 0, s * Math.PI / 2, 0);   // cladding sits OUTSIDE the 0.3 m deep columns (outer flange at W/2+0.15)
    wallPanels(K.s, D + 0.14, EAVE, 0.04, [sw], C.clad, mS);
    wallRibs(K.s, D + 0.14, EAVE, [sw], 0.15, 0.035, 0.03, 0.03, shade(C.clad, -0.06), mS);
    addBox(K.gl, 0.01, sw.y1 - sw.y0, sw.x1 - sw.x0, s * (W / 2 + 0.17), (sw.y0 + sw.y1) / 2, -0.07, C.glass);
  }
  // shop lights
  for (let b = 0; b < bays; b++) for (const z of [-2, 1.5]) { const x = -W / 2 + (b + 0.5) * BW; addWire(K.s, [x, yRoof(x) + 0.2, z], [x, 4.2, z], C.frame, 0.006, 3); addBox(K.s, 0.3, 0.06, 1.2, x, 4.17, z, C.frame); addBox(K.gw, 0.24, 0.02, 1.1, x, 4.13, z, C.light); }
  // back wall fittings: pegboard + tools, ball mount wall, air reel
  const bz = -D / 2 - 0.085; // pegboards sit flush on the inner face of the rear cladding
  addBox(K.s, Math.min(4.0, W - 1.4), 1.6, 0.03, -W / 2 + 0.4 + Math.min(4.0, W - 1.4) / 2, 1.7, bz, C.peg);
  for (let i = 0; i < 22; i++) { const x = -W / 2 + 0.6 + (i % 11) * 0.34, y = 1.2 + Math.floor(i / 11) * 0.7; addBox(K.s, 0.04, 0.3 + (i % 3) * 0.08, 0.02, x, y + 0.1, bz + 0.04, C.tool, 0, 0, (i % 4 - 1.5) * 0.15); addCylinder(K.m, 0.005, 0.005, 0.06, 4, x, y + 0.3, bz + 0.05, Math.PI / 2, 0, 0, C.ball); }
  for (let i = 0; i < 4; i++) addBox(K.s, 0.12, 0.08, 0.05, -W / 2 + 0.8 + i * 0.5, 2.4, bz + 0.05, [C.tool, C.cabinet, C.lift, C.tool][i]);
  if (bays > 1) {
    addBox(K.s, 1.8, 1.4, 0.03, 1.6, 1.6, bz, C.frame);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const x = 0.9 + j * 0.28, y = 1.05 + i * 0.32; addBox(K.m, 0.06, 0.06, 0.2, x, y, bz + 0.12, C.ball); addBox(K.m, 0.08, 0.06 + (j % 3) * 0.05, 0.02, x, y - (j % 3) * 0.025, bz + 0.22, C.ball); addLathe(K.m, [[0, 0.07], [0.03, 0.06], [0.03, 0.02], [0.012, 0]], 8, C.ball, mtx(x, y + 0.03, bz + 0.27)); }
  }
  if (bays > 1) { // wall-mounted power-tool rack: steel rail board + hanging cordless drills, impact guns and grinders
    const rx = W / 2 - 1.5, ry = 1.5;
    addBox(K.s, 1.6, 0.9, 0.03, rx, ry, bz, C.frame);
    for (const y of [ry + 0.2, ry - 0.2]) addBox(K.m, 1.5, 0.03, 0.05, rx, y, bz + 0.04, C.ball);
    for (let i = 0; i < 5; i++) { const x = rx - 0.6 + i * 0.3, y = ry + 0.2;
      addBox(K.m, 0.02, 0.1, 0.06, x, y - 0.03, bz + 0.07, C.ball);
      addBox(K.s, 0.09, 0.16, 0.14, x, y - 0.12, bz + 0.12, i % 2 ? C.cabinet : C.lift);
      addBox(K.s, 0.05, 0.12, 0.06, x, y - 0.26, bz + 0.15, C.tool);
      addBox(K.s, 0.08, 0.05, 0.1, x, y - 0.34, bz + 0.15, C.drawer); }
    addText(K.s, 'POWER TOOLS', 0.07, rx, ry + 0.38, C.yellow, 0.006, mtx(0, 0, bz + 0.02), 0.012);
  }
  addCylinder(K.s, 0.25, 0.25, 0.15, 14, -W / 2 + 0.3, 3.0, -1.0, 0, 0, Math.PI / 2, C.yellow); addBox(K.s, 0.4, 0.08, 0.12, -W / 2 + 0.1, 3.0, -1.0, C.frame); // reel + wall bracket
  // drive-on hydraulic lift in the first bay: its four posts stand, its runways go up
  const lx = -W / 2 + BW / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { addBox(K.s, 0.28, 2.3, 0.28, lx + sx * 1.35, 1.3, -0.5 + sz * 2.3, C.lift); addBox(K.s, 0.5, 0.03, 0.5, lx + sx * 1.35, 0.165, -0.5 + sz * 2.3, C.lift); }
  for (const sx of [-1, 1]) { addBox(KL.s, 0.55, 0.12, 4.4, lx + sx * 0.75, 0.31, -0.5, C.lift); for (let i = 0; i < 12; i++) addBox(KL.s, 0.5, 0.012, 0.03, lx + sx * 0.75, 0.375, -2.5 + i * 0.36, shade(C.lift, 0.2)); addBar(KL.s, [lx + sx * 0.75, 0.25, 1.7], [lx + sx * 0.75, 0.165, 2.6], 0.5, 0.04, C.lift); }
  for (const sz of [-1, 1]) addBox(KL.s, 2.9, 0.15, 0.3, lx, 0.31, -0.5 + sz * 2.3, C.lift);
  emit(pivot(g, 'lift'), KL);
  // roll-around tool cabinet with drawers
  const cx = bays > 1 ? 1.4 : W / 2 - 0.9, cz = -D / 2 + 0.75;
  addBox(K.s, 1.4, 1.05, 0.62, cx, 0.15 + 0.6, cz, C.cabinet);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addCylinder(K.s, 0.05, 0.05, 0.04, 10, cx + sx * 0.6, 0.2, cz + sz * 0.25, 0, 0, Math.PI / 2, C.tool);
  addBox(K.s, 1.42, 0.03, 0.64, cx, 1.29, cz, C.tool);
  addTube(K.m, [[cx - 0.75, 1.0, cz - 0.2], [cx - 0.8, 1.0, cz], [cx - 0.75, 1.0, cz + 0.2]], 0.015, C.ball, 6, 5);
  for (let i = 0; i < 6; i++) { const h = 0.12 + (i > 3 ? 0.06 : 0), y = 0.3 + i * 0.16; addBox(KDr.s, 1.32, h - 0.02, 0.02, cx, y + h / 2, cz + 0.32, C.cabinet); addBox(KDr.s, 1.24, h - 0.04, 0.5, cx, y + h / 2, cz + 0.07, shade(C.cabinet, -0.35)); addBox(KDr.m, 1.1, 0.02, 0.03, cx, y + h - 0.03, cz + 0.34, C.drawer); }
  emit(pivot(g, 'toolDrawers'), KDr);
  // coiled air hoses hanging from the rafters
  for (let b = 0; b < bays; b++) {
    const hx = -W / 2 + (b + 0.5) * BW; // hangs from the purlin line
    addTube(KH.s, [[hx, yRoof(hx) + 0.2, 3.0], [hx, EAVE - 0.2, 3.0], [hx, 3.2, 3.0]], 0.012, C.hose, 6, 5);
    for (let i = 0; i < 6; i++) { const t = new THREE.TorusGeometry(0.22, 0.012, 4, 18); t.translate(hx, 3.0 - i * 0.025, 3.0); KH.s.push({ g: t, c: i % 2 ? C.hose : C.hoseRed }); }
    addTube(KH.s, [[hx + 0.22, 2.9, 3.0], [hx + 0.25, 2.3, 3.05], [hx + 0.2, 1.9, 3.1]], 0.012, C.hose, 10, 5);
    addBox(KH.m, 0.03, 0.12, 0.03, hx + 0.2, 1.84, 3.1, C.ball);
  }
  emit(g, KH);
  // clutter: tyres, drums, pallets with empty oil filter boxes + bearing grease drum near the bay door
  for (let i = 0; i < Math.round(cl * 5); i++) for (let j = 0; j < 2 + (i % 2); j++) { const t = new THREE.TorusGeometry(0.28, 0.11, 6, 16); t.rotateX(Math.PI / 2); t.translate(W / 2 - 0.5, 0.26 + j * 0.22, -D / 2 + 2.0 + i * 0.75); K.s.push({ g: t, c: C.tire }); }
  for (let i = 0; i < Math.round(cl * 3); i++) addCylinder(K.s, 0.29, 0.29, 0.88, 14, -W / 2 + 0.5 + i * 0.62, 0.59, -D / 2 + 0.5, 0, 0, 0, i % 2 ? C.drum : C.cabinet);
  const pallet = (x, y, z, ry) => { const m = mtx(x, y, z, 0, ry, 0); for (let i = 0; i < 7; i++) addGeo(KP.s, box(1.2, 0.022, 0.1, 0, 0.133, -0.5 + i * 0.167), C.pallet, m.clone()); for (const dz of [-0.5, 0, 0.5]) addGeo(KP.s, box(1.2, 0.11, 0.1, 0, 0.077, dz), shade(C.pallet, -0.15), m.clone()); for (let i = 0; i < 5; i++) addGeo(KP.s, box(1.2, 0.022, 0.1, 0, 0.011, -0.5 + i * 0.25), C.pallet, m.clone()); };
  const px = -W / 2 + 0.4, pz = D / 2 - 0.1; // on the slab, just inside the bay mouth
  pallet(px + 0.6, 0.15, pz, 0.1); pallet(px + 0.62, 0.3, pz + 0.05, 0.25);
  for (let i = 0; i < 4; i++) addBox(KP.s, 0.3, 0.25, 0.3, px + 0.3 + (i % 2) * 0.4, 0.6 + Math.floor(i / 2) * 0.25, pz - 0.2 + (i % 2) * 0.3, shade(C.box, (i % 3) * 0.05), 0, i * 0.3, 0);
  addCylinder(KP.s, 0.29, 0.29, 0.88, 16, px + 1.8, 0.59, pz + 0.2, 0, 0, 0, C.drum);
  addCylinder(KP.s, 0.3, 0.3, 0.03, 16, px + 1.8, 1.04, pz + 0.2, 0, 0, 0, C.yellow);
  addText(KP.s, 'GREASE', 0.09, 0, 0, C.yellow, 0.01, mtx(px + 1.8, 0.65, pz + 0.49), 0.016);
  emit(g, KP);
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Open repair shop',
  zones: {
    iron: '#9e2b20', roof: '#b4b9be', clad: '#c3c8cc', slab: '#a7a299', stain: '#3a352e', peg: '#c8a874', tool: '#2b2d31', cabinet: '#c8201a', drawer: '#d8d9db',
    lift: '#2f5fb0', hose: '#f2c400', hoseRed: '#c8201a', ball: '#c9ced3', pallet: '#a88456', box: '#b48a52', drum: '#2f4f8f', glass: '#9cc7d8', frame: '#2a2b2e',
    light: '#fff4dc', tire: '#1c1c1e', yellow: '#f2c400',
  },
  colorways: {
    'Midnight': { iron: '#1d1e21', roof: '#43474d', clad: '#2c2f34', cabinet: '#b0201c', lift: '#b0201c', hose: '#c0261e' },
    'Route 66': { iron: '#9c3328', clad: '#f2ead2', roof: '#cfd4d8', cabinet: '#6cc6c0', lift: '#6cc6c0' },
    'Fleet': { iron: '#f2b705', clad: '#f4f4f0', cabinet: '#ff6a00', lift: '#2c2a28', hose: '#ff6a00' },
  },
  colours: { iron: 'Frame', clad: 'Walls', roof: 'Roof', lift: 'Lift', cabinet: 'Tool chest' },
  settings: {
    bayCount: { type: 'range', default: 2, min: 1, max: 2, step: 1, label: 'Bays', affects: 'geometry', describe: 'How many trailers it has room for.' },
    clutterLevel: { type: 'range', default: 0.6, min: 0, max: 1, step: 0.1, label: 'Clutter', affects: 'geometry', describe: 'From a tidy shop to one with tyres, drums and stains all over.' },
  },
  rig: {
    lift: { axis: 'y', range: [0, 1.8], slide: true, describe: 'The lift goes up.' },
    toolDrawers: { axis: 'z', range: [0, 0.35], slide: true, label: 'Drawers', describe: 'The drawers of the tool chest slide out.' },
  },
  build,
});
