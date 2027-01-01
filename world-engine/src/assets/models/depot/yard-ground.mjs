/*
 * The ground of a yard: gravel and asphalt that run into each other, ruts where trailers turn, cracks and potholes, a
 * row of slanted parking lines and a strip of the road it lies by. It lies flat on level land.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBar, addBlob, addBox, addLathe, addText, emit, fine, kit, mix, mtx, pivot, rng, depot } from './kit.mjs';

function build(p, C) {
  const g = pivot(null, 'root'), yard = pivot(g, 'yard', 0, 0.035, 0);   // (just above the land it is laid on)
  const K = kit(), KW = kit(), KM = kit(), KP = kit(), KH = kit();
  const W = p.width, D = p.depth, roadZ = 19.5, zc = p.highwayStrip ? 2 : -2.25, wx = p.potholeWeathering, rnd = rng(4242);   // (without the road it lies evenly round the yard)
  const x0 = -W / 2, z0 = zc - D / 2, road = p.highwayStrip && z0 + D > roadZ + 5;
  // (from farther off what lies on the ground needs more room above it, or the two flicker through each other)
  const up = fine('high') ? 1 : fine('medium') ? 1.5 : fine('low') ? 3 : 6, low = 0.004 * up, high = 0.008 * up;
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, z) => noise(x * 0.15, z * 0.15) * 0.65 + noise(x * 0.5, z * 0.5) * 0.3 + noise(x * 1.7, z * 1.7) * 0.05;
  const sstep = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const isRoad = (x, z) => road && z > roadZ;
  /** from gravel (0) to asphalt (1), which run into each other */
  const asph = (x, z) => {
    if (isRoad(x, z)) return 1;
    if (p.groundLotMix === 'Asphalt') return 1;
    const apron = sstep(14.6, 15.4, z) * sstep(-3.5, -2.5, x) * sstep(-5.5, -4.5, -x);   // the way in through the gate
    if (p.groundLotMix === 'Gravel') return apron;
    const zT = 4 - 7 * sstep(6, 9, x) + (fbm(x, z) - 0.5) * 3;   // the asphalt reaches back along the row of parking places
    const stage = sstep(0, 2.0, z - zT) * sstep(0, 2.0, Math.hypot(x, z) - (6.8 + fbm(x, z) * 1.5));   // but for the circle where they turn
    return Math.max(apron, stage);
  };
  const isAsphalt = (x, z) => asph(x, z) > 0.5;
  const colorAt = (x, z) => {
    const n = fbm(x, z), j = hash(x * 3.1, z * 2.7), a = asph(x, z);
    const gravelB = mix(C.gravel, C.gravelDark, n * 0.55 + j * 0.15);
    const gravelC = wx > 0.02 ? mix(gravelB, C.dirt, 0.4 * wx * sstep(0.62, 0.78, noise(x * 0.4 + 10, z * 0.4))) : gravelB;   // (with wear the dirt shows)
    let tar = isRoad(x, z) ? mix(C.road, C.asphaltBleach, n * 0.25) : mix(C.asphalt, C.asphaltBleach, wx * 0.45 + (n - 0.5) * 0.28 + j * 0.06);
    if (!isRoad(x, z) && wx > 0.02) tar = mix(tar, C.dirt, 0.6 * sstep(1 - wx * 0.22 - 0.06, 1 - wx * 0.22 + 0.02, noise(x * 0.35 + 50, z * 0.35)));
    return mix(gravelC, tar, a);
  };
  // the ground in squares, each corner in a colour of its own
  const cell = fine('high') ? 0.5 : fine('medium') ? 1 : fine('low') ? 2 : 3.5, nx = Math.round(W / cell), nz = Math.round(D / cell), pos = [], col = [], cc = new THREE.Color();
  const hAt = (x, z) => -0.012 * (1 - asph(x, z));
  const vtx = (x, z) => { pos.push(x, hAt(x, z), z); cc.setHex(colorAt(x, z)); col.push(cc.r, cc.g, cc.b); };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const xa = x0 + (i / nx) * W, xb = x0 + ((i + 1) / nx) * W, za = z0 + (k / nz) * D, zb = z0 + ((k + 1) / nz) * D;
    vtx(xa, za); vtx(xa, zb); vtx(xb, zb); vtx(xa, za); vtx(xb, zb); vtx(xb, za);
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  K.s.push({ g: tg, c: C.gravel });
  // its edge, down into the land
  addBox(K.s, W, 0.3, D, 0, -0.24, zc, C.skirt);
  for (const [bw, bd, bx, bz] of [[W + 0.08, 0.04, 0, z0 - 0.02], [W + 0.08, 0.04, 0, z0 + D + 0.02], [0.04, D, x0 - 0.02, zc], [0.04, D, -x0 + 0.02, zc]]) addBox(K.s, bw, 0.1, bd, bx, -0.04, bz, C.skirt);
  // ruts: the circles in which trailers turn, the marks of tyres that slid, and the lanes behind
  if (p.tireRuts && p.groundLotMix !== 'Asphalt') {
    const ring = (r, w, a0, a1, hex) => { const g = new THREE.RingGeometry(r - w / 2, r + w / 2, 90, 1, a0, a1 - a0); g.rotateX(-Math.PI / 2); g.translate(0, low, 0); K.s.push({ g, c: hex }); };
    ring(3.4, 0.28, 0.3, 6.0, C.rut); ring(4.9, 0.28, 0.3, 6.0, C.rut); ring(5.5, 0.26, 3.2, 8.9, C.rut); ring(7.0, 0.26, 0.6, 5.2, C.rut);
    ring(4.15, 0.07, 1.0, 2.2, mix(C.oil, C.gravelDark, 0.45)); ring(6.2, 0.07, 4.0, 4.9, mix(C.oil, C.gravelDark, 0.45));
    for (const x of [-5.4, -3.6, -1.8, -0.1]) addBox(K.s, 0.26, 0.004, 11, x, low, -11.5, C.rut);
    for (const z of [-9.2, -10.9]) addBox(K.s, 24, 0.004, 0.26, 2, low, z, C.rut);
  }
  // oil where cars and trailers stand
  for (const [ox, oz, r] of [[-10.8, -4.0, 0.7], [-10.2, -3.3, 0.35], [-6.6, -3.8, 0.3], [-15.6, -12.5, 0.9], [-13.4, -10.0, 0.5], [-2, -6, 0.4], [10, 1, 0.3], [11, 8, 0.35], [-4, 8.3, 0.3]]) {
    for (let s = 0; s < 3; s++) { const c = new THREE.CircleGeometry(r * (1 - s * 0.25), 14); c.rotateX(-Math.PI / 2); c.scale(1, 1, 0.7 + rnd() * 0.4); c.translate(ox + (rnd() - 0.5) * 0.3, (0.012 + s * 0.002) * up, oz + (rnd() - 0.5) * 0.3); K.s.push({ g: c, c: mix(C.oil, C.asphalt, s * 0.25) }); }
  }
  // cracks and potholes
  for (let i = 0; i < Math.round(wx * 45); i++) {
    let x = x0 + 2 + rnd() * (W - 4), z = z0 + 2 + rnd() * (D - 4);
    if (!isAsphalt(x, z) || isRoad(x, z)) continue;
    let a = rnd() * Math.PI * 2;
    for (let s = 0; s < 4 + Math.floor(rnd() * 5); s++) { const l = 0.4 + rnd() * 0.8, nxp = x + Math.cos(a) * l, nzp = z + Math.sin(a) * l; addBar(K.s, [x, low, z], [nxp, low, nzp], 0.025, 0.004, C.crack); x = nxp; z = nzp; a += (rnd() - 0.5) * 1.4; }
  }
  for (let i = 0; i < Math.round(wx * 9); i++) {
    const x = x0 + 3 + rnd() * (W - 6), z = z0 + 3 + rnd() * (D - 6);
    if (!isAsphalt(x, z) || isRoad(x, z)) continue;
    const r = 0.25 + rnd() * 0.45;
    addLathe(K.s, [[0, 0], [r * 0.9, 0.001], [r * 1.05, 0.008], [r * 1.15, 0]], 12, C.dirt, mtx(x, low, z));
    for (let b = 0; b < 4; b++) addBlob(K.s, 0.05, 0, x + (rnd() - 0.5) * r, low, z + (rnd() - 0.5) * r, C.asphaltBleach, 1, 0.4, 1);
  }
  // slanted parking lines in two rows, and the way in
  if (p.parkingLines && p.groundLotMix !== 'Gravel') {
    const stall = (cx, cz, ang, len, n, gap) => { for (let i = 0; i <= n; i++) { const ox = cx, oz = cz + i * gap; addBar(KP.s, [ox, high, oz], [ox + Math.sin(ang) * len, high, oz + Math.cos(ang) * len], 0.16, 0.004, C.line); } };
    stall(6.5, -2.5, Math.PI / 3, 6.5, 5, 3.6);
    stall(-7.5, 5.5, Math.PI * 2 / 3, 6.0, 2, 3.4);
    for (let i = 0; i < 6; i++) addBar(KP.s, [-1.5 + i * 0.9, high, 13.2], [-1.0 + i * 0.9, high, 14.2], 0.25, 0.004, C.line);
    addText(KP.s, 'ENTER', 1.1, 0, 0, C.line, 0.006, mtx(1, high, 12, -Math.PI / 2, 0, 0), 0.16);
  }
  // the road
  if (road) {
    const zr0 = roadZ, zr1 = z0 + D;
    addBox(KH.s, W, 0.12, 0.3, 0, 0.06, zr0 - 0.15, C.curb);
    addBox(KH.s, 6.0, 0.03, 0.32, 1, 0.135, zr0 - 0.15, C.road);
    for (let x = x0 + 1; x < W / 2 - 2; x += 6) addBox(KH.s, 3, 0.006, 0.15, x + 1.5, high, (zr0 + zr1) / 2 + 0.6, C.line);
    for (const z of [zr0 + 1.0, zr1 - 0.6]) addBox(KH.s, W, 0.006, 0.15, 0, high, z, C.roadLine);
  }
  // weeds along its edges
  if (p.weeds) {
    const tuft = (x, z) => { const n = 3 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) { const c = new THREE.ConeGeometry(0.03 + rnd() * 0.03, 0.18 + rnd() * 0.3, 4); c.translate(0, 0.12, 0); c.rotateZ((rnd() - 0.5) * 0.9); c.rotateY(rnd() * Math.PI * 2); c.translate(x + (rnd() - 0.5) * 0.25, 0, z + (rnd() - 0.5) * 0.25); KW.s.push({ g: c, c: mix(C.weed, C.weedDry, rnd()) }); } addBlob(KW.s, 0.08, 0, x, 0.03, z, mix(C.weed, C.weedDry, 0.3), 1.6, 0.6, 1.6); };
    for (let x = -19.5; x <= 19.5; x += 1.2 + rnd() * 1.5) { tuft(x, -17.6 + rnd() * 0.5); if (Math.abs(x - 1) > 3.5) tuft(x, 14.6 + rnd() * 0.6); }
    for (let z = -17; z <= 14.5; z += 1.3 + rnd() * 1.6) { tuft(-19.6 + rnd() * 0.4, z); tuft(19.6 - rnd() * 0.4, z); }
    for (let i = 0; i < 18; i++) { const x = x0 + rnd() * W, z = z0 + rnd() * D; if (!isAsphalt(x, z) && Math.hypot(x, z) > 8) tuft(x, z); }
  }
  // heaps of gravel in its back corners
  for (const [mx, mz, r] of [[17, -16, 1.6], [15.2, -16.4, 1.0], [-6.5, -16.8, 1.1]]) { const m = new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); m.scale(1, 0.38, 1); m.translate(mx, -0.02, mz); KM.s.push({ g: m, c: C.gravel }); for (let i = 0; i < 14; i++) addBlob(KM.s, 0.06 + rnd() * 0.05, 0, mx + (rnd() - 0.5) * r * 2.2, 0.02, mz + (rnd() - 0.5) * r * 2.2, mix(C.gravel, C.gravelDark, rnd())); }
  // (a smaller yard has room for less)
  const fits = ({ g: { boundingBox: b } }) => b.min.x > x0 - 0.1 && b.max.x < 0.1 - x0 && b.min.z > z0 - 0.1 && b.max.z < z0 + D + 0.1;
  for (const k of [KW, KM, KP, KH, K]) { for (const { g: part } of k.s) part.computeBoundingBox(); k.s = k.s.filter(fits); emit(yard, k); }
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Yard with parking lines',
  zones: {
    asphalt: '#3b3b3d', asphaltBleach: '#6d6a66', gravel: '#cdc4b0', gravelDark: '#9d937f', rut: '#8c826f', dirt: '#8a6f4f', oil: '#1c1b1a', line: '#f2c400', crack: '#232324',
    road: '#2c2c2e', roadLine: '#f4f4f0', weed: '#6f8a3a', weedDry: '#a39a52', skirt: '#7a6a52', curb: '#bdb8ad',
  },
  colorways: {
    'Midnight': { asphalt: '#2a2b2e', asphaltBleach: '#3c3d41', gravel: '#77767a', gravelDark: '#5c5b5f', rut: '#4a494c', line: '#c0261e', road: '#1e1f21', weed: '#3f4f2c' },
    'Route 66': { asphalt: '#45403c', asphaltBleach: '#7b7266', gravel: '#e3d4b8', gravelDark: '#c2ab88', line: '#f2ead2', dirt: '#a57a4e' },
    'Fleet': { gravel: '#b9b3a6', gravelDark: '#8e877a', line: '#f2b705', asphaltBleach: '#5c5a57' },
  },
  colours: { asphalt: 'Asphalt', gravel: 'Gravel', line: 'Lines' },
  settings: {
    width: { type: 'range', default: 56, min: 20, max: 80, step: 2, label: 'Width', affects: 'geometry', describe: 'From side to side.', unit: 'm' },
    depth: { type: 'range', default: 52, min: 20, max: 80, step: 2, label: 'Depth', affects: 'geometry', describe: 'From front to back.', unit: 'm' },
    groundLotMix: { type: 'choice', default: 'Both', options: ['Asphalt', 'Gravel', 'Both'], label: 'Surface', affects: 'geometry', describe: 'What it is laid with.' },
    potholeWeathering: { type: 'range', default: 0.5, min: 0, max: 1, step: 0.05, label: 'Worn', affects: 'geometry', describe: 'From a new yard to one full of cracks and potholes.' },
    highwayStrip: { type: 'toggle', default: true, label: 'Road', affects: 'geometry', describe: 'Two lanes of the road along its front.' },
    parkingLines: { type: 'toggle', default: true, label: 'Parking lines', affects: 'geometry', describe: 'Yellow lines and the word ENTER.' },
    tireRuts: { type: 'toggle', default: true, label: 'Ruts', affects: 'geometry', describe: 'The tracks of tyres in the gravel.' },
    weeds: { type: 'toggle', default: true, label: 'Weeds', affects: 'geometry', describe: 'Tufts along its edges.' },
  },
  build,
});
