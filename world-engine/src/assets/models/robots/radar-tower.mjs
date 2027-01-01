/*
 * A lattice mast with dishes at every height and a radar that turns at its top. It stands on a bunker with thick walls, from
 * which it is run.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { TAU, V3, addCylinder, addHazard, addHose, addRail, addStrut, addWire, box, lettering, mat, put, stencil,
  robot } from './kit.mjs';

const decal = lettering(0.06);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const TH = p.towerHeight, zt = -4.8, b0 = 3.2, b1 = 0.55, hw = (y) => b0 + (b1 - b0) * Math.pow(Math.min(y, TH) / TH, 0.85);

  /* ───── command bunker: panel walls with real door + window openings, interior, roof ───── */
  const t = 0.6 + 0.6 * p.bunkerArmor, Bw = 14, Bd = 9, Bh = 4.2, zb0 = -1.5, zb1 = zb0 + Bd, zcb = (zb0 + zb1) / 2, xs = Bw / 2 - t, zf = zb1 - t / 2, zO = zb1 + 0.12;
  const WX = [-0.5, 2.0, 4.5];
  for (const s of [-1, 1]) {
    put(body, box(t, Bh, Bd, s * (Bw / 2 - t / 2), Bh / 2, zcb), C.concrete);
    put(body, box(1.4, 0.12, Bd + 0.4, s * (Bw / 2 + 0.7), 0.06, zcb), C.concrete2);
    addHazard(body.solid, 2.4, 0.45, C.hazard, C.dark, mat(s * (Bw / 2 + 0.03), 2.3, zcb + 3.1, s * Math.PI / 2));
  }
  put(body, box(Bw - 2 * t, Bh, t, 0, Bh / 2, zb0 + t / 2), C.concrete);
  const fw = (x0, x1, y0, y1) => put(body, box(x1 - x0, y1 - y0, t, (x0 + x1) / 2, (y0 + y1) / 2, zf), C.concrete);
  fw(-xs, -4.9, 0, 1.6); fw(-2.7, xs, 0, 1.6);                                       // below windows (door gap -4.9..-2.7 stays void)
  fw(-xs, -4.9, 1.6, 2.7); fw(-4.9, -2.7, 2.4, 2.7); fw(-2.7, -1.3, 1.6, 2.7);       // door lintel + piers between window openings
  fw(0.3, 1.2, 1.6, 2.7); fw(2.8, 3.7, 1.6, 2.7); fw(5.3, xs, 1.6, 2.7);
  fw(-xs, xs, 2.7, Bh);
  for (const x of WX) {
    put(body, box(1.9, 0.12, t + 0.1, x, 1.56, zf), C.steel); put(body, box(1.9, 0.12, t + 0.1, x, 2.74, zf), C.steel);       // sill + header frames
    body.glass.push({ g: box(1.6, 1.0, 0.05, x, 2.15, zf - t / 2 + 0.2), c: C.glass });
  }
  put(body, box(Bw, 0.7, Bd, 0, Bh + 0.35, zcb), C.concrete2);                         // roof slab (its underside is the ceiling)
  put(body, box(Bw - 1.6, 0.14, Bd - 1.6, 0, Bh + 0.77, zcb), C.steel);
  for (let z = zb0 + t + 0.8; z < zb1 - t; z += 1.8) put(body, box(Bw - 2 * t, 0.2, 0.3, 0, Bh - 0.1, z), C.steel);
  for (const s of [-1, 1]) { put(body, box(1.4, 0.2, Bd - 1, s * (Bw / 2 + 0.7), 0.1, zcb), C.concrete2); }
  for (const s of [-1, 1]) {                                                         // sloped armour wedges along the flanks
    const wedge = [[0, 0], [1.4, 0], [0, 1.7]];
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(wedge.map(([a, b]) => new THREE.Vector2(a, b))), { depth: Bd - 1, bevelEnabled: false });
    g.translate(0, 0, -(Bd - 1) / 2); if (s < 0) g.rotateY(Math.PI); g.translate(s * (Bw / 2), 0.12, zcb); body.solid.push({ g, c: C.concrete2 });
  }
  // door: real opening, threshold step, frame, sliding blast door (bone)
  put(body, box(2.6, 0.16, 1.1, -3.8, 0.08, zb1 + 0.5), C.concrete2);
  put(body, box(0.2, 2.5, t + 0.1, -4.95, 1.25, zf), C.steel); put(body, box(0.2, 2.5, t + 0.1, -2.65, 1.25, zf), C.steel);
  addHazard(body.solid, 0.5, 2.0, C.hazard, C.dark, mat(-5.35, 1.25, zb1 + 0.04));
  body.glow.push({ g: box(0.5, 0.2, 0.1, -3.8, 2.85, zb1 + 0.25), c: C.lamp });
  const door = Ly.get('blast_door', [-3.8, 1.25, zO + 0.15], 'body');
  put(door, box(2.6, 2.5, 0.25, -3.8, 1.25, zO + 0.15), C.steel);
  for (let j = 0; j < 3; j++) put(door, box(2.4, 0.14, 0.1, -3.8, 0.5 + j * 0.75, zO + 0.31), C.dark);
  door.solid.push({ g: new THREE.TorusGeometry(0.28, 0.05, 5, 12).translate(-3.3, 1.2, zO + 0.34), c: C.paint2 });
  decal(body.solid, p.customText, 0.45, -3.8, 3.5, zb1 + 0.04, 0, C.decal);
  decal(body.solid, 'COMMS RELAY 7', 0.42, Bw / 2 + 0.05, 2.5, zcb - 0.5, Math.PI / 2, C.decal);
  // blast shutters (bones): rest = open (raised); sliding down closes the window
  WX.forEach((x, i) => {
    const sh = Ly.get('shutter_' + (i + 1), [x, 3.35, zO], 'body');
    put(sh, box(1.9, 1.0, 0.14, x, 3.35, zO), C.steel);
    addHazard(sh.solid, 1.5, 0.3, C.hazard, C.dark, mat(x, 3.35, zO + 0.1));
    for (const dx of [-1.0, 1.0]) addWire(body.solid, [x + dx, 1.5, zO], [x + dx, 4.0, zO], C.steel, 0.05, 5);
  });
  // interior: floor, consoles, server racks, map table, chairs, ceiling lamps
  put(body, box(Bw - 2 * t, 0.12, Bd - 2 * t, 0, 0.06, zcb), C.dark);
  const zi = zb0 + t;
  [-4, -1.5, 1, 3.5].forEach((x) => {
    put(body, box(1.6, 0.95, 0.6, x, 0.55, zi + 0.4), C.dark);
    addWire(body.solid, [x, 1.02, zi + 0.4], [x, 1.32, zi + 0.49], C.steel, 0.045, 6);
    put(body, new THREE.BoxGeometry(1.32, 0.62, 0.07).translate(0, 0, -0.045).rotateX(-0.4).translate(x, 1.35, zi + 0.55), C.steel);
    body.glow.push({ g: new THREE.BoxGeometry(1.2, 0.5, 0.04).rotateX(-0.4).translate(x, 1.35, zi + 0.55), c: C.glow });
    for (let j = 0; j < 4; j++) put(body, box(0.13, 0.025, 0.11, x - 0.32 + j * 0.2, 1.04, zi + 0.63), C.steel);
  });
  for (let i = 0; i < 3; i++) {
    put(body, box(0.8, 2.2, 0.7, -xs + 0.45, 1.1, zi + 2.2 + i * 0.95), C.steel);
    for (let j = 0; j < 4; j++) body.glow.push({ g: box(0.03, 0.08, 0.5, -xs + 0.86, 0.6 + j * 0.4, zi + 2.2 + i * 0.95), c: j % 2 ? C.glow : C.lamp });
  }
  put(body, box(2.4, 0.9, 1.4, 1.2, 0.45, zcb + 1.2), C.dark);
  body.glow.push({ g: box(2.1, 0.04, 1.1, 1.2, 0.93, zcb + 1.2), c: C.glow });
  for (const x of [-0.6, 0.6]) { addCylinder(body.solid, 0.22, 0.22, 0.06, 8, x * 2, 0.5, zcb + 0.1, 0, 0, 0, C.paint2); addCylinder(body.solid, 0.04, 0.04, 0.5, 5, x * 2, 0.25, zcb + 0.1, 0, 0, 0, C.steel); }
  for (const z of [zi + 1.5, zi + 5.0]) body.glow.push({ g: box(Bw - 2 * t - 1, 0.05, 0.2, 0, Bh - 0.2, z), c: C.decal });
  // roof gear: whip antennas, hatch, AC unit, rail, dish
  for (const [x, z, h] of [[-5, 0.5, 5.5], [5.4, 0.2, 7], [-3, 6.5, 4]]) addWire(body.solid, [x, Bh + 0.84, z], [x + 0.2, Bh + 0.84 + h, z - 0.2], C.dark, 0.03, 5);
  put(body, box(1.2, 0.5, 1.2, 4, Bh + 1.1, 4.8), C.concrete); put(body, box(1.0, 0.3, 1.0, -4.3, Bh + 1.0, 5.0), C.dark);
  addCylinder(body.solid, 0.55, 0.6, 0.3, 10, -2, Bh + 1.0, 2.5, 0, 0, 0, C.dark);
  addRail(body.solid, [-xs + 0.4, Bh + 0.84, zb1 - 0.4], [xs - 0.4, Bh + 0.84, zb1 - 0.4], 1.0, C.hazard);
  // sandbag arc by the door, generator + fuel drums, cable run to the tower
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7 - r; i++) body.solid.push({ g: new THREE.CapsuleGeometry(0.17, 0.55, 3, 6).rotateZ(Math.PI / 2).translate(-7.6 + r * 0.25, 0.2 + r * 0.32, zb1 + 0.6 + i * 0.55), c: C.concrete2 });
  put(body, box(2.6, 1.4, 1.3, Bw / 2 + 3.2, 0.7, 2.0), C.steel); addCylinder(body.solid, 0.14, 0.17, 1.4, 8, Bw / 2 + 2.4, 2.1, 1.7, 0, 0, 0, C.dark);
  body.glow.push({ g: box(0.8, 0.12, 0.04, Bw / 2 + 3.2, 1.1, 2.67), c: C.glow });
  for (let i = 0; i < 3; i++) addCylinder(body.solid, 0.4, 0.4, 0.9, 10, Bw / 2 + 2 + i * 0.85, 0.45, 4.2, 0, 0, 0, i === 1 ? C.paint2 : C.paint1);
  decal(body.solid, 'GEN-2', 0.3, Bw / 2 + 3.2, 1.2, 2.68, 0, C.hazard);
  addHose(body.solid, [[0, 0.2, zb0 - 0.1], [1.2, 0.15, zt + 3.6], [0.4, 0.2, zt + 2.6]], C.cable, 0.12, 8);

  /* ───── lattice tower: tapered legs, rings, X-bracing, platforms, ladder ───── */
  const nseg = Math.max(4, Math.round(TH / 5)), ys = Array.from({ length: nseg + 1 }, (_, i) => (i * TH) / nseg);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], cp = (y, c) => [c[0] * hw(y), y, zt + c[1] * hw(y)];
  for (const c of corners) {
    put(body, box(1.4, 0.7, 1.4, c[0] * b0, 0.35, zt + c[1] * b0), C.concrete2);
    addCylinder(body.solid, 0.3, 0.3, 0.12, 8, c[0] * b0, 0.76, zt + c[1] * b0, 0, 0, 0, C.steel);
  }
  for (let i = 0; i < nseg; i++) {
    const ya = ys[i], yb = ys[i + 1], col = i % 2 ? C.paint1 : C.paint2, ra = 0.2 - 0.1 * (ya / TH), rb = 0.2 - 0.1 * (yb / TH);
    corners.forEach((c, k) => {
      addStrut(body.solid, cp(ya, c), cp(yb, c), ra, rb, col, 6);
      const n = corners[(k + 1) % 4], a1 = cp(ya, c), a2 = cp(yb, n), b1 = cp(ya, n), b2 = cp(yb, c);
      addWire(body.solid, a1, a2, C.steel, 0.07, 4); addWire(body.solid, b1, b2, C.steel, 0.07, 4);
      addWire(body.solid, cp(yb, c), cp(yb, n), C.steel, 0.09, 5);
    });
    const yl = ya, yh = yb, n = Math.max(2, Math.round((yh - yl) / 0.35));
    for (const x of [-0.3, 0.3]) addWire(body.solid, [x, yl, zt - hw(yl) - 0.12], [x, yh, zt - hw(yh) - 0.12], C.steel, 0.03, 4);   // ladder on the back face
    for (let r = 1; r < n; r++) { const y = yl + ((yh - yl) * r) / n, z = zt - hw(y) - 0.12; addWire(body.solid, [-0.3, y, z], [0.3, y, z], C.steel, 0.024, 4); }
  }
  [0.33, 0.66, 1].forEach((f, k) => {
    const y = TH * f, h = hw(y) + 0.5;
    put(body, box(2 * h, 0.12, 2 * h, 0, y, zt), C.dark);
    for (const [a, b] of [[[-h, -h], [h, -h]], [[h, -h], [h, h]], [[h, h], [-h, h]], [[-h, h], [-h, -h]]]) addRail(body.solid, [a[0], y + 0.06, zt + a[1]], [b[0], y + 0.06, zt + b[1]], 1.1, C.hazard);
    for (const c of corners) body.glow.push({ g: new THREE.SphereGeometry(0.16, 6, 5).translate(c[0] * h, y + 0.35, zt + c[1] * h), c: C.lamp });
    if (k < 2) { put(body, box(1.8, 0.4, 0.05, 0, y + 0.26, zt - h), C.dark); decal(body.solid, `LVL ${k + 1}`, 0.26, 0, y + 0.26, zt - h - 0.04, Math.PI, C.hazard); }
  });

  /* rotating dishes at staggered heights and azimuths (bones, each spins about its own vertical axis) */
  const nd = Math.round(p.dishCount);
  for (let i = 0; i < nd; i++) {
    const y = TH * (0.32 + (0.6 * (i + 0.5)) / nd), a = i * 2.4 + 0.6, rd = 1.0 + 0.35 * (i % 4), rm = hw(y) * Math.SQRT2 + rd + 0.35;
    const pos = [Math.sin(a) * rm, y, zt + Math.cos(a) * rm], face = [Math.sign(Math.sin(a)) * hw(y), y, zt + Math.sign(Math.cos(a)) * hw(y)];
    const dish = Ly.get('dish_' + (i + 1), pos, 'body');
    addStrut(body.solid, face, [pos[0], pos[1] - 0.5, pos[2]], 0.1, 0.1, C.steel, 6);
    addStrut(body.solid, [face[0], y - 1.3, face[2]], [pos[0], y - 0.5, pos[2]], 0.065, 0.065, C.steel, 5);
    addCylinder(dish.solid, 0.18, 0.22, 0.5, 8, pos[0], pos[1] - 0.25, pos[2], 0, 0, 0, C.dark);
    const f = rd * 0.6, pts = [];
    for (let r = 0; r <= rd + 0.001; r += rd / 6) pts.push(new THREE.Vector2(r + 0.001, (r * r) / (4 * f)));
    const T = (g) => g.rotateX(Math.PI / 2).rotateX(-0.25).rotateY(a).translate(pos[0], pos[1], pos[2]);
    dish.solid.push({ g: T(new THREE.LatheGeometry(pts, 14)), c: C.paint1 });
    const edge = pts[pts.length - 1], transform = mat(...pos, a, Math.PI / 2 - 0.25);
    const world = (point) => V3(point).applyMatrix4(transform).toArray();
    dish.solid.push({ g: T(new THREE.TorusGeometry(edge.x, 0.045, 5, 14).rotateX(Math.PI / 2).translate(0, edge.y, 0)), c: C.paint2 });
    const feed = world([0, rd * 0.72, 0]);
    for (let j = 0; j < 3; j++) {
      const theta = j * TAU / 3;
      addWire(dish.solid, world([Math.sin(theta) * edge.x, edge.y, Math.cos(theta) * edge.x]), feed, C.steel, 0.035, 5);
    }
    dish.solid.push({ g: T(new THREE.CylinderGeometry(0.12, 0.15, 0.23, 8).translate(0, rd * 0.72, 0)), c: C.dark });
    dish.glow.push({ g: T(new THREE.SphereGeometry(0.055, 6, 5).translate(0, rd * 0.72 + 0.13, 0)), c: C.lamp });
    dish.solid.push({ g: T(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 10).translate(0, -0.10, 0)), c: C.steel });
  }
  // microwave drum antennas (static, on opposite faces)
  for (let i = 0; i < Math.floor(nd / 2) + 1; i++) {
    const y = TH * (0.22 + 0.16 * i), a = Math.PI + i * 1.9, r = hw(y) + 0.75, x = Math.sin(a) * r, z = zt + Math.cos(a) * r;
    addStrut(body.solid, [Math.sin(a) * hw(y), y, zt + Math.cos(a) * hw(y)], [x, y, z], 0.12, 0.12, C.steel, 6);
    body.solid.push({ g: new THREE.CylinderGeometry(0.9, 0.9, 0.55, 14).rotateX(Math.PI / 2).rotateY(a).translate(x, y, z), c: C.paint1 });
    body.solid.push({ g: new THREE.CylinderGeometry(0.82, 0.82, 0.04, 14).rotateX(Math.PI / 2).rotateY(a).translate(x + Math.sin(a) * 0.3, y, z + Math.cos(a) * 0.3), c: C.paint1 });
    body.glow.push({ g: new THREE.SphereGeometry(0.07, 6, 5).translate(x + Math.sin(a) * 0.34, y, z + Math.cos(a) * 0.34), c: C.lamp });
  }

  /* top: long-range radar array (bone), lightning mast, pulsing aviation beacon (bone) */
  const ry = TH + 1.6, ra = Ly.get('radar_array', [0, ry, zt], 'body');
  addCylinder(body.solid, 0.6, 0.8, 1.2, 10, 0, TH + 0.7, zt, 0, 0, 0, C.dark);
  addCylinder(ra.solid, 0.5, 0.5, 0.5, 10, 0, ry, zt, 0, 0, 0, C.steel);
  for (let i = 0; i <= 10; i++) addWire(ra.solid, [-4 + i * 0.8, ry - 1.4, zt + 0.4], [-4 + i * 0.8, ry + 1.6, zt + 0.4], C.paint1, 0.05, 4);
  for (const y of [-1.4, -0.4, 0.6, 1.6]) addWire(ra.solid, [-4, ry + y, zt + 0.4], [4, ry + y, zt + 0.4], C.paint1, 0.06, 4);
  // An open conductive reflector grid, not a highly reflective glass billboard.
  for (let i = 0; i < 20; i++) addWire(ra.solid, [-3.8 + i * 0.4, ry - 1.4, zt + 0.43], [-3.8 + i * 0.4, ry + 1.6, zt + 0.43], C.steel, 0.013, 4);
  for (let j = 0; j < 7; j++) addWire(ra.solid, [-4, ry - 1.15 + j * 0.4, zt + 0.43], [4, ry - 1.15 + j * 0.4, zt + 0.43], C.steel, 0.013, 4);
  for (const sx of [-1, 1]) addStrut(ra.solid, [0, ry, zt], [sx * 3.9, ry + 1.6, zt + 0.4], 0.07, 0.05, C.steel, 5);
  addStrut(ra.solid, [0, ry + 0.1, zt + 0.4], [0, ry + 0.1, zt + 2.6], 0.06, 0.06, C.steel, 5);
  put(ra, box(0.5, 0.3, 0.5, 0, ry + 0.1, zt + 2.75), C.dark);
  put(ra, box(1.4, 1.2, 0.8, 0, ry, zt - 0.8), C.dark);
  addStrut(body.solid, [0, TH + 0.15, zt], [0, TH + 7.5, zt], 0.07, 0.03, C.steel, 5);
  const bt = Ly.get('beacon_top', [0, TH + 7.6, zt], 'body');
  bt.glow.push({ g: new THREE.SphereGeometry(0.22, 8, 6).translate(0, TH + 7.6, zt), c: C.lamp });
  put(body, box(4.6, 0.8, 0.1, 0, 2.1, zt - b0 - 1.0), C.dark);                    // warning board behind the tower base
  for (const x of [-2.1, 2.1]) addWire(body.solid, [x, 0.3, zt - b0 - 1.0], [x, 2.5, zt - b0 - 1.0], C.steel, 0.05, 5);
  decal(body.solid, 'DANGER: RF RADIATION', 0.3, 0, 2.1, zt - b0 - 1.07, Math.PI, C.hazard);
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Radar tower',
  zones: {
    concrete: '#a89e8a', concrete2: '#8b826f', steel: '#7a7e82', dark: '#2a2826', paint1: '#e8e2d2', paint2: '#c0392b', hazard: '#e3a21c', decal: '#efe6cf', cable: '#1d1b19',
    glass: '#7fa3a0', glow: '#7dffb0', lamp: '#ff3b2f',
  },
  made: { steel: 'worn', grate: 'worn' },
  colorways: {
    'Neon Syndicate': { concrete: '#262a35', concrete2: '#171a22', steel: '#434a5e', dark: '#08090d', paint1: '#1d2030', paint2: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', cable: '#06070a', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { concrete: '#cdd5db', concrete2: '#aeb8c0', steel: '#8f9aa4', dark: '#3a424a', paint1: '#f4f7fa', paint2: '#2f6fd6', hazard: '#ffd400', decal: '#1d4f9c', cable: '#242a30', glass: '#6fb4ff', glow: '#9be8ff', lamp: '#ff3b2f' },
    'Rustbelt Scavenger': { concrete: '#6e675c', concrete2: '#544d44', steel: '#5a544b', dark: '#1c1814', paint1: '#b9a98a', paint2: '#8a3f22', hazard: '#c9a227', decal: '#d8cfae', cable: '#14110e', glass: '#8a7440', glow: '#ffb347', lamp: '#ff6a2a' },
    'Royal Vanguard': { concrete: '#8d7f78', concrete2: '#6c5f5a', steel: '#b38f40', dark: '#1d1315', paint1: '#f3e7c2', paint2: '#8e0f1e', hazard: '#e8c24a', decal: '#f3e7c2', cable: '#120c0d', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { concrete: 'Concrete', paint1: 'Mast, light', paint2: 'Mast, dark' },
  settings: {
    customText: stencil('CMD BUNKER', 'over the door of the bunker'),
    towerHeight: { type: 'range', default: 40, min: 20, max: 60, step: 5, label: 'Height', affects: 'geometry', describe: 'How high its mast is.', unit: 'm' },
    dishCount: { type: 'range', default: 5, min: 2, max: 8, step: 1, label: 'Dishes', affects: 'geometry', describe: 'How many dishes it has.' },
    bunkerArmor: { type: 'range', default: 1, min: 0.5, max: 1.5, step: 0.1, label: 'Walls', affects: 'geometry', describe: 'How thick the walls of its bunker are: at 1 they are 1.2 m.' },
  },
  rig: {
    radar_array: { axis: 'y', range: [0, 360], driver: 'spin', gain: 1, label: 'Radar', describe: 'The radar at its top turns.' },
    dishes: { axis: 'y', range: [-60, 60], nodes: ['dish_1', 'dish_2', 'dish_3', 'dish_4', 'dish_5', 'dish_6', 'dish_7', 'dish_8'], ratio: { dish_2: -1, dish_4: -0.7, dish_5: 1.5, dish_6: -1.3, dish_7: 0.6 }, describe: 'Its dishes look elsewhere.' },
    shutters: { axis: 'y', range: [-1.2, 0], slide: true, nodes: ['shutter_1', 'shutter_2', 'shutter_3'], describe: 'Steel shutters slide down over its windows.' },
    blast_door: { axis: 'x', range: [-2.6, 0], slide: true, driver: 'door', label: 'Door', describe: 'The door of its bunker slides aside.' },
  },
  build,
});
