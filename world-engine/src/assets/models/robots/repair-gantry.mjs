/*
 * A steel frame as high as a house in which giant machines are mended: catwalks on every level, two bridges that slide out
 * to them, a crane that travels along the roof and an arm that reaches in from the corner.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { TAU, V3, addCylinder, addHazard, addHose, addLadder, addPiston, addRail, addRope, addStrut, addWire, box,
  decal, mat, mix, put, stencil, robot } from './kit.mjs';

// unit I-profile (flange half-width 1, half-depth 1)
const IB = [[-1, -1], [1, -1], [1, -0.74], [0.18, -0.74], [0.18, 0.74], [1, 0.74], [1, 1], [-1, 1], [-1, 0.74], [-0.18, 0.74], [-0.18, -0.74], [-1, -0.74]];
function addIBeam(parts, a, b, s, hex) {           // horizontal, axis-aligned in X or Z
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz);
  if (L < 1e-4) return;
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(IB.map(([x, y]) => new THREE.Vector2(x * s, y * s))), { depth: L, bevelEnabled: false });
  geo.translate(0, 0, -L / 2);
  if (Math.abs(dx) > Math.abs(dz)) geo.rotateY(Math.PI / 2);
  geo.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); parts.push({ g: geo, c: hex });
}
function addIColumn(parts, x, y0, y1, z, s, hex) {
  const L = y1 - y0, geo = new THREE.ExtrudeGeometry(new THREE.Shape(IB.map(([px, py]) => new THREE.Vector2(px * s, py * s))), { depth: L, bevelEnabled: false });
  geo.translate(0, 0, -L / 2); geo.rotateX(-Math.PI / 2); geo.translate(x, (y0 + y1) / 2, z); parts.push({ g: geo, c: hex });
}
function addTruss(parts, a, b, h, hex, r = 0.06) {
  const n = Math.max(2, Math.round(V3(a).distanceTo(V3(b)) / 1.0));
  addWire(parts, [a[0], a[1] + h / 2, a[2]], [b[0], b[1] + h / 2, b[2]], hex, r);
  addWire(parts, [a[0], a[1] - h / 2, a[2]], [b[0], b[1] - h / 2, b[2]], hex, r);
  for (let i = 0; i < n; i++) {
    const p0 = mix(a, b, i / n), p1 = mix(a, b, (i + 1) / n), up = i % 2 === 0;
    addWire(parts, [p0[0], p0[1] + (up ? -h / 2 : h / 2), p0[2]], [p1[0], p1[1] + (up ? h / 2 : -h / 2), p1[2]], hex, r * 0.7, 4);
  }
}

function build(p, C, Ly) {
  const body = Ly.get('body');
  const ST = Math.round(p.height), SH = 4.6, H = ST * SH, W = p.width, D = 16, hw = W / 2, hd = D / 2, xi = hw - 2.4;

  /* columns, footings, hazard bases, bracing */
  for (const sx of [-1, 1]) for (const z of [-hd, 0, hd]) {
    addIColumn(body.solid, sx * hw, 0.3, H + 0.3, z, 0.3, C.beam);
    put(body, box(1.3, 0.3, 1.3, sx * hw, 0.15, z), C.grate);
    for (const dx of [-0.44, 0.44]) for (const dz of [-0.44, 0.44]) addCylinder(body.solid, 0.065, 0.065, 0.09, 6, sx * hw + dx, 0.345, z + dz, 0, 0, 0, C.steel);
    addHazard(body.solid, 0.6, 0.9, C.hazard, C.grate, mat(sx * hw, 0.85, z + 0.33, 0, 0));
  }
  for (const sx of [-1, 1]) addIColumn(body.solid, sx * xi, 0.3, H, -hd + 2.3, 0.2, C.beam);
  for (let k = 1; k <= ST; k++) {
    const y0 = (k - 1) * SH + (k === 1 ? 0.3 : 0), y1 = k * SH;
    for (const sx of [-1, 1]) for (const [za, zb] of [[-hd, 0], [0, hd]]) {
      addWire(body.solid, [sx * hw, y0, za], [sx * hw, y1, zb], C.steel, 0.08, 5);
      addWire(body.solid, [sx * hw, y0, zb], [sx * hw, y1, za], C.steel, 0.08, 5);
    }
    addWire(body.solid, [-hw, y0, -hd], [hw, y1, -hd], C.steel, 0.07, 5);
    addWire(body.solid, [hw, y0, -hd], [-hw, y1, -hd], C.steel, 0.07, 5);
  }

  /* catwalk levels: grating floors, I-beam supports, yellow safety rails, stencils, extinguishers */
  for (let k = 1; k <= ST; k++) {
    const y = k * SH, gap = k === 2;                           // level 2 carries the boarding bridges
    for (const sx of [-1, 1]) {
      put(body, box(2.4, 0.12, D, sx * (hw - 1.2), y, 0), C.grate);
      for (let g = 0; g < 4; g++) put(body, box(2.4, 0.03, 0.1, sx * (hw - 1.2), y + 0.07, -hd + 1.5 + g * 4.3), C.beam);
      for (const x of [hw - 0.15, xi + 0.1]) addIBeam(body.solid, [sx * x, y - 0.3, -hd], [sx * x, y - 0.3, hd], 0.18, C.beam);
      for (let z = -hd + 2; z < hd; z += 4) addIBeam(body.solid, [sx * (xi + 0.1), y - 0.25, z], [sx * (hw - 0.15), y - 0.25, z], 0.12, C.beam);
      addRail(body.solid, [sx * (hw - 0.1), y + 0.06, -hd], [sx * (hw - 0.1), y + 0.06, hd], 1.1, C.rail);
      if (gap) { addRail(body.solid, [sx * xi, y + 0.06, -hd], [sx * xi, y + 0.06, -2.4], 1.1, C.rail); addRail(body.solid, [sx * xi, y + 0.06, 0.4], [sx * xi, y + 0.06, hd], 1.1, C.rail); }
      else addRail(body.solid, [sx * xi, y + 0.06, -hd], [sx * xi, y + 0.06, hd], 1.1, C.rail);
      // fire extinguisher on the mid column
      const ex = sx * (hw - 0.5);
      put(body, box(0.20, 0.7, 0.08, ex, y + 0.85, 0.34), C.steel);
      addWire(body.solid, [sx * hw, y + 0.85, 0.2], [ex, y + 0.85, 0.34], C.steel, 0.035, 5);
      addCylinder(body.solid, 0.09, 0.09, 0.45, 8, ex, y + 0.75, 0.5, 0, 0, 0, C.red);
      addCylinder(body.solid, 0.04, 0.05, 0.1, 6, ex, y + 1.03, 0.5, 0, 0, 0, C.steel);
      addHose(body.solid, [[ex, y + 1.0, 0.55], [ex - sx * 0.12, y + 0.9, 0.65], [ex - sx * 0.1, y + 0.62, 0.62]], C.cable, 0.015, 6);
      put(body, box(0.27, 0.22, 0.03, ex, y + 1.3, 0.36), C.decal);
      decal(body.solid, 'FIRE', 0.065, ex, y + 1.3, 0.39, 0, C.red);
    }
    put(body, box(W - 4.8, 0.12, 2.4, 0, y, -hd + 1.2), C.grate);
    addIBeam(body.solid, [-hw, y - 0.3, -hd], [hw, y - 0.3, -hd], 0.18, C.beam);
    addIBeam(body.solid, [-xi, y - 0.3, -hd + 2.3], [xi, y - 0.3, -hd + 2.3], 0.15, C.beam);
    addRail(body.solid, [-xi, y + 0.06, -hd + 2.35], [xi, y + 0.06, -hd + 2.35], 1.1, C.rail);
    addRail(body.solid, [-hw, y + 0.06, -hd - 0.05], [hw, y + 0.06, -hd - 0.05], 1.1, C.rail);
    for (const sx of [-1, 1]) addHazard(body.solid, 2.2, 0.16, C.hazard, C.grate, mat(sx * (hw - 1.2), y + 0.065, hd - 0.2, 0, -Math.PI / 2));
    if (k < ST) addLadder(body.solid, hw - 1.6, y, y + SH + 1.0, -hd - 0.3, 0.55, C.steel);
  }
  addLadder(body.solid, hw - 1.6, 0.3, SH, -hd - 0.3, 0.55, C.steel);
  // ground stair to level 1 (0.2 m risers)
  {
    const n = Math.round(SH / 0.2), rise = SH / n, x = -hw - 1.1, endZ = hd - 0.4 - (n - 1) * 0.34;
    for (let i = 0; i < n; i++) put(body, box(1.0, 0.06, 0.34, x, (i + 1) * rise - 0.03, hd - 0.4 - i * 0.34), C.grate);
    for (const dx of [-0.5, 0.5]) {
      addStrut(body.solid, [x + dx, 0.05, hd - 0.2], [x + dx, SH - 0.08, endZ], 0.06, 0.06, C.beam, 5);
      addRail(body.solid, [x + dx, rise, hd - 0.4], [x + dx, SH, endZ], 1.0, C.rail);
    }
    put(body, box(1.55, 0.12, 1.0, -hw - 0.65, SH - 0.06, endZ - 0.6), C.grate);
    for (const dx of [-1.35, -0.1]) addIColumn(body.solid, -hw + dx, 0, SH - 0.12, endZ - 0.7, 0.075, C.beam);
  }

  /* roof: crane runways, bridge crane (bone), hook + cable (bones), articulated jib (bones) */
  for (const sx of [-1, 1]) addIBeam(body.solid, [sx * (hw - 0.3), H + 0.3, -hd], [sx * (hw - 0.3), H + 0.3, hd], 0.16, C.beam);
  for (const z of [-hd, 0, hd]) addIBeam(body.solid, [-hw, H + 0.12, z], [hw, H + 0.12, z], 0.12, C.beam);
  for (const z of [-4, -3, 4, 5]) addIBeam(body.solid, [-hw, H - 0.02, z], [hw, H - 0.02, z], 0.12, C.beam);
  for (const x of [-2.5, 2.5]) addIBeam(body.solid, [x, H - 0.08, -4], [x, H - 0.08, -3], 0.10, C.steel);
  const zc = 0.3 * (hd - 3), by = H + 0.85, xt = 2.0;
  const br = Ly.get('crane_bridge', [0, by, zc], 'body'), hk = Ly.get('crane_hook', [xt, by - 0.4 - 3.6, zc], 'crane_bridge');
  addIBeam(br.solid, [-hw + 0.3, by, zc], [hw - 0.3, by, zc], 0.32, C.rail);
  for (const sx of [-1, 1]) { put(br, box(0.9, 0.5, 1.8, sx * (hw - 0.3), H + 0.65, zc), C.dark); for (const dz of [-0.6, 0.6]) addCylinder(br.solid, 0.22, 0.22, 0.15, 10, sx * (hw - 0.3), H + 0.43, zc + dz, 0, 0, Math.PI / 2, C.steel); }
  put(br, box(1.5, 0.5, 1.3, xt, by - 0.55, zc), C.beam);
  addCylinder(br.solid, 0.35, 0.35, 0.6, 12, xt, by - 0.5, zc + 0.9, 0, 0, Math.PI / 2, C.accent);
  decal(br.solid, 'DANGER: OVERHEAD LOAD', 0.28, -2.5, by + 0.0, zc + 0.34, 0, C.hazard);
  addRope(Ly, br, 'crane_cable', [xt, by - 0.4, zc], 3.6, 0.045, C.cable);
  put(hk, box(0.55, 0.6, 0.4, xt, by - 0.4 - 3.9, zc), C.rail);
  hk.solid.push({ g: new THREE.TorusGeometry(0.26, 0.07, 5, 12, Math.PI * 1.5).rotateZ(Math.PI * 0.75).translate(xt, by - 0.4 - 4.45, zc), c: C.steel });
  addHazard(hk.solid, 0.4, 0.2, C.hazard, C.dark, mat(xt, by - 0.4 - 3.9, zc + 0.21));
  const jp = [hw - 1.2, H + 0.45, -hd + 1.2], j1 = [jp[0] - 6.0, jp[1] + 0.2, jp[2] + 1.0], jib = Ly.get('jib', jp, 'body'), jf = Ly.get('jib_fore', j1, 'jib');
  addCylinder(jib.solid, 0.7, 0.8, 0.5, 12, jp[0], jp[1] - 0.1, jp[2], 0, 0, 0, C.dark);
  addTruss(jib.solid, jp, j1, 0.7, C.rail, 0.06);
  addPiston(jib.solid, [jp[0] - 0.3, jp[1] + 0.9, jp[2]], mix(jp, j1, 0.7, [0, 0.4, 0]), 0.1, C.steel, C.accent);
  addCylinder(jib.solid, 0.3, 0.3, 0.6, 10, j1[0], j1[1], j1[2], 0, 0, 0, C.steel);
  const j2 = [j1[0] - 4.5, j1[1] - 0.4, j1[2] + 0.5];
  addTruss(jf.solid, j1, j2, 0.5, C.rail, 0.05);
  addStrut(jf.solid, j2, [j2[0], j2[1] - 1.8, j2[2]], 0.12, 0.1, C.cable, 6);
  put(jf, box(0.6, 0.4, 0.6, j2[0], j2[1] - 2.0, j2[2]), C.dark);
  jf.glow.push({ g: new THREE.ConeGeometry(0.08, 0.5, 6).rotateX(Math.PI).translate(j2[0], j2[1] - 2.4, j2[2]), c: C.glow });

  /* umbilical cables from the ceiling to heavy locking plugs */
  const ye = Math.min(8.4, H - 2.2);
  const um = Ly.get('umbilicals', [0, 0, 0], 'body');
  [[-1.1, ye - 0.9], [0.3, ye], [1.5, ye + 1.0]].forEach(([x, y], i) => {
    put(body, box(1.2, 0.3, 0.65, x * 2, H - 0.16, -3.0 - i * 0.4), C.dark);
    addHose(um.solid, [[x * 2, H - 0.2, -3.0 - i * 0.4], [x * 1.8, H - 3.2, -3.4], [x * 1.4, (H + y) / 2, -4.6], [x, y + 1.0, -4.99], [x, y, -4.99]], C.cable, 0.1, 22);
    addCylinder(um.solid, 0.24, 0.2, 0.55, 10, x, y, -4.715, Math.PI / 2, 0, 0, C.steel);
    addCylinder(um.solid, 0.29, 0.29, 0.14, 10, x, y, -4.65, Math.PI / 2, 0, 0, C.hazard);
    um.glow.push({ g: new THREE.TorusGeometry(0.19, 0.02, 4, 10).translate(x, y, -4.445), c: C.glow });
  });

  for (const sx of [-1, 1]) {
    const x = sx * (hw - 1.2);
    put(body, box(1.1, 2.1, 0.8, x, 1.05, -6.6), C.beam);
    put(body, box(0.94, 1.88, 0.07, x, 1.05, -6.165), C.dark);
    put(body, box(0.06, 0.28, 0.10, x + 0.3, 1.12, -6.09), C.steel);
    body.glow.push({ g: box(0.40, 0.12, 0.02, x - 0.12, 1.52, -6.11), c: C.glow });
    decal(body.solid, sx < 0 ? 'POWER' : 'COOLANT', 0.13, x, 1.78, -6.105, 0, C.decal);
    for (let j = 0; j < 4; j++) put(body, box(0.65, 0.06, 0.04, x, 0.36 + j * 0.13, -6.11), C.steel);
    addHose(body.solid, [[x, 0.22, -6.15], [x, 0.12, -5.2], [sx * (hw - 0.2), 0.12, -4.2], [sx * (hw - 0.2), 1.1, -4]], C.cable, 0.055, 14);
  }

  /* boarding bridges (level 2): retracted onto the catwalk, slide toward the bay centre */
  const y2 = Math.min(2, ST) * SH;
  for (const [nm, sx] of [['bridge_l', -1], ['bridge_r', 1]]) {
    const bd = Ly.get(nm, [sx * (xi + 1.2), y2, -1.2], 'body'), cx = sx * (xi + 1.2);
    put(bd, box(2.4, 0.12, 1.5, cx, y2 + 0.12, -1.2), C.beam);
    for (let g = 0; g < 4; g++) put(bd, box(0.06, 0.03, 1.5, cx - 0.9 + g * 0.6, y2 + 0.19, -1.2), C.hazard);
    for (const dz of [-0.75, 0.75]) addRail(bd.solid, [cx - 1.2, y2 + 0.18, -1.2 + dz], [cx + 1.2, y2 + 0.18, -1.2 + dz], 1.0, C.rail);
    put(bd, box(0.3, 0.3, 1.5, cx - sx * 1.2, y2 + 0.1, -1.2), C.dark);
  }

  /* strobe beacons at the roof corners (spinning bones) */
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
    const pos = [sx * hw, H + 0.7, sz * hd], st = Ly.get('strobe_' + (i + 1), pos, 'body');
    put(body, box(0.5, 0.4, 0.5, pos[0], H + 0.5, pos[2]), C.dark);
    addCylinder(st.solid, 0.25, 0.28, 0.2, 10, pos[0], pos[1], pos[2], 0, 0, 0, C.steel);
    st.glass.push({ g: new THREE.SphereGeometry(0.27, 10, 6, 0, TAU, 0, Math.PI / 2).translate(pos[0], pos[1] + 0.1, pos[2]), c: C.lamp });
    st.glow.push({ g: box(0.34, 0.12, 0.05, pos[0], pos[1] + 0.2, pos[2] + 0.12), c: C.lamp });
    put(st, box(0.05, 0.14, 0.3, pos[0], pos[1] + 0.2, pos[2]), C.steel);
  });

  /* overhead flood-lights + hanging bay sign */
  [[-5, -3], [5, 4], [-5, 5], [5, -4]].forEach(([x, z]) => {
    put(body, box(1.6, 0.3, 0.9, x, H - 0.55, z), C.dark);
    body.glow.push({ g: box(1.4, 0.05, 0.7, x, H - 0.72, z), c: C.decal });
    addWire(body.solid, [x - 0.6, H - 0.4, z], [x - 0.6, H + 0.1, z], C.steel, 0.04, 4);
    addWire(body.solid, [x + 0.6, H - 0.4, z], [x + 0.6, H + 0.1, z], C.steel, 0.04, 4);
  });
  put(body, box(7, 1.1, 0.12, 0, H - 1.5, hd + 0.2), C.grate);
  addHazard(body.solid, 7, 0.16, C.hazard, C.grate, mat(0, H - 2.12, hd + 0.2), 0.14);
  decal(body.solid, p.customText, 0.8, 0, H - 1.5, hd + 0.3, 0, C.decal);
  for (const sx of [-1, 1]) addWire(body.solid, [sx * 3.2, H - 0.9, hd + 0.2], [sx * 3.2, H - 0.1, hd + 0.1], C.steel, 0.03, 4);
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Repair gantry',
  zones: {
    beam: '#6e7378', steel: '#8b8f93', grate: '#3a3836', rail: '#e3a21c', red: '#b3261e', hazard: '#e3a21c', decal: '#efe6cf', accent: '#6a5638', cable: '#1d1b19',
    dark: '#252624', glow: '#ff9a2e', lamp: '#ff8a00',
  },
  made: { steel: 'worn', grate: 'worn' },
  colorways: {
    'Neon Syndicate': { beam: '#2b3040', steel: '#4a5268', grate: '#14161d', rail: '#ff1fb4', red: '#ff3355', hazard: '#00e5ff', decal: '#d8f6ff', accent: '#12d6ff', cable: '#06070a', dark: '#0a0c12', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { beam: '#aab5bf', steel: '#c4ccd3', grate: '#59626b', rail: '#ffd400', red: '#c62828', hazard: '#ffd400', decal: '#1d4f9c', accent: '#2f6fd6', cable: '#242a30', dark: '#343e47', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { beam: '#6a4a3a', steel: '#5a544b', grate: '#2a2420', rail: '#c9a227', red: '#8a2a1c', hazard: '#c9a227', decal: '#d8cfae', accent: '#8a3f22', cable: '#14110e', dark: '#201a16', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { beam: '#6c5a3a', steel: '#b38f40', grate: '#2a1c1e', rail: '#e8c24a', red: '#8e0f1e', hazard: '#e8c24a', decal: '#f3e7c2', accent: '#8e0f1e', cable: '#120c0d', dark: '#251a1d', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { beam: 'Steel frame', rail: 'Handrails', red: 'Red parts' },
  settings: {
    customText: stencil('BAY-01', 'on the sign it hangs over the way in'),
    height: { type: 'range', default: 4, min: 2, max: 5, step: 1, label: 'Levels', affects: 'geometry', describe: 'How many levels of 4.6 m it has.' },
    width: { type: 'range', default: 18, min: 12, max: 24, step: 2, label: 'Width', affects: 'geometry', describe: 'How wide the bay is.', unit: 'm' },
  },
  rig: {
    bridges: { axis: 'x', range: [0, 3], slide: true, nodes: ['bridge_l', 'bridge_r'], ratio: { bridge_r: -1 }, describe: 'Two bridges slide out to what stands in the bay.' },
    crane_bridge: { axis: 'z', range: [-6.5, 3.5], slide: true, label: 'Crane', describe: 'The crane under its roof travels along the bay.' },
    crane_hook: { axis: 'y', range: [-4.5, 0], slide: true, ropes: ['crane_cable'], describe: 'The hook of the crane goes down.' },
    jib: { axis: 'y', range: [-50, 50], label: 'Arm', describe: 'The arm in its corner turns.' },
    jib_fore: { axis: 'y', range: [-70, 70], label: 'Forearm', describe: 'The outer half of that arm turns.' },
    strobes: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3.4, nodes: ['strobe_1', 'strobe_2', 'strobe_3', 'strobe_4'], label: 'Beacons', describe: 'Four beacons turn at its corners.' },
  },
  build,
});
