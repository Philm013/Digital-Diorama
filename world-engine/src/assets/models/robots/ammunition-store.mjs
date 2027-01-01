/*
 * A bunker of thick concrete for what may blow up: two sliding doors one behind the other, racks to the ceiling and a hoist
 * that runs along it.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { TAU, addCylinder, addHazard, addLadder, addStrut, addWire, box, lettering, mat, put, stencil, robot } from './kit.mjs';

const decal = lettering(0.06);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const Wd = 20, Dd = 8 + 3 * Math.round(p.depotSize), WH = 4.6, wx = Wd / 2 - 1.0, wz = Dd / 2 - 1.0, Wg = 8, ix = wx - 0.9, iz = wz - 0.9;

  /* floor + painted aisle */
  put(body, box(Wd - 0.4, 0.1, Dd - 0.4, 0, 0.05, 0), C.concrete2);
  for (const s of [-1, 1]) put(body, box(0.18, 0.02, Dd - 1.8, s * 3.1, 0.11, 0), C.hazard);

  /* blast walls: plinth + body + cap; side walls full length, back wall with slit windows, front wall with door gap */
  for (const s of [-1, 1]) {
    put(body, box(2.6, 0.8, Dd, s * wx, 0.4, 0), C.concrete2);
    put(body, box(1.8, WH - 0.8, Dd, s * wx, 0.8 + (WH - 0.8) / 2, 0), C.concrete);
    put(body, box(1.8, 0.18, Dd, s * wx, WH + 0.09, 0), C.concrete2);
    put(body, box(4.5, 0.16, Dd - 1.4, s * wx, WH + 0.26, 0), C.steel);        // top service walk, sized for a mech stance
    for (let z = -Dd / 2 + 1.4; z < Dd / 2 - 1.0; z += 2.0) for (const side of [-1, 1]) {
      addWire(body.solid, [s * wx + side * 0.92, WH - 0.65, z], [s * wx + side * 2.04, WH + 0.16, z], C.steel, 0.06, 6);
      addWire(body.solid, [s * wx + side * 0.92, WH + 0.14, z], [s * wx + side * 2.04, WH + 0.16, z], C.steel, 0.05, 6);
      put(body, box(0.09, 0.42, 0.28, s * wx + side * 0.94, WH - 0.53, z), C.steel);
    }
    for (let z = -wz + 1.2; z < wz - 0.5; z += 1.0) put(body, box(4.2, 0.025, 0.08, s * wx, WH + 0.35, z), C.dark);
    const railX = s * (wx + 2.15);
    for (let z = -wz + 1.2; z <= wz - 1.0; z += 2.0) addWire(body.solid, [railX, WH + 0.34, z], [railX, WH + 1.35, z], C.hazard, 0.035, 5);
    addWire(body.solid, [railX, WH + 1.35, -wz + 1.2], [railX, WH + 1.35, wz - 1.0], C.hazard, 0.035, 5);
    for (let z = -Dd / 2 + 2.5; z < Dd / 2 - 1; z += 4) put(body, box(1.86, WH - 0.8, 0.07, s * wx, 0.8 + (WH - 0.8) / 2, z), C.dark);
    decal(body.solid, 'DANGER: EXPLOSIVES', 0.34, s * (wx + 0.93), 2.6, 0, s * Math.PI / 2, C.hazard);
    addHazard(body.solid, 3.6, 0.5, C.hazard, C.dark, mat(s * (wx + 0.93), 1.7, 0, s * Math.PI / 2));
  }
  // back wall: lower strip, upper strip, three piers between two slit windows (x = +-5.0)
  put(body, box(2 * ix, 0.8, 2.6, 0, 0.4, -wz), C.concrete2);
  put(body, box(2 * ix, 2.2 - 0.8, 1.8, 0, 0.8 + (2.2 - 0.8) / 2, -wz), C.concrete);
  put(body, box(2 * ix, WH - 3.0, 1.8, 0, 3.0 + (WH - 3.0) / 2, -wz), C.concrete);
  put(body, box(2 * ix, 0.18, 1.8, 0, WH + 0.09, -wz), C.concrete2);
  for (const [xa, xb] of [[-ix, -5.4], [-4.6, 4.6], [5.4, ix]]) put(body, box(xb - xa, 0.8, 1.8, (xa + xb) / 2, 2.6, -wz), C.concrete);
  for (const s of [-1, 1]) {
    put(body, box(1.0, 0.1, 1.9, s * 5, 2.15, -wz), C.steel); put(body, box(1.0, 0.1, 1.9, s * 5, 3.05, -wz), C.steel);
    body.glass.push({ g: box(0.8, 0.8, 0.04, s * 5, 2.6, -wz + 0.94), c: C.steel });
    body.glow.push({ g: box(0.7, 0.1, 0.05, s * 5, 2.6, -wz + 0.97), c: C.lamp });
  }
  decal(body.solid, 'DANGER: EXPLOSIVES', 0.34, 0, 2.6, -wz - 0.93, Math.PI, C.hazard);
  // front wall: two segments + lintel over the 8 m door gap
  for (const s of [-1, 1]) {
    const xa = ix, xb = Wg / 2, cx = s * (xa + xb) / 2;
    put(body, box(xa - xb - 0.4, 0.8, 2.6, s * (xa + xb - 0.4) / 2, 0.4, wz), C.concrete2);
    put(body, box(xa - xb, WH - 0.8, 1.8, cx, 0.8 + (WH - 0.8) / 2, wz), C.concrete);
    put(body, box(xa - xb, 0.18, 1.8, cx, WH + 0.09, wz), C.concrete2);
    decal(body.solid, 'DANGER', 0.5, cx, 3.3, wz + 0.93, 0, C.hazard);
    decal(body.solid, 'AMMO', 0.5, cx, 2.5, wz + 0.93, 0, C.decal);
    addHazard(body.solid, 3.0, 0.4, C.hazard, C.dark, mat(cx, 1.4, wz + 0.93, 0));
  }
  put(body, box(Wg + 0.2, WH - 4.0, 1.8, 0, 4.0 + (WH - 4.0) / 2, wz), C.concrete);
  put(body, box(Wg + 0.2, 0.18, 1.8, 0, WH + 0.09, wz), C.concrete2);
  put(body, box(Wg + 7.6, 0.26, 0.3, 0, 4.3, wz + 1.5), C.steel);
  put(body, box(Wg + 1.0, 0.8, 0.12, 0, 4.2, wz + 1.0), C.dark);
  decal(body.solid, p.customText, 0.55, 0, 4.2, wz + 1.08, 0, C.decal);

  /* sliding blast doors (bones), parked on rails in front of the wall segments */
  for (const [nm, s] of [['blast_door_l', -1], ['blast_door_r', 1]]) {
    const dw = Wg / 2 + 0.45, cx = s * (dw / 2 - 0.4), zd = wz + 1.5 + (s > 0 ? 0.45 : 0), dr = Ly.get(nm, [cx, 2.2, zd], 'body');
    put(dr, box(dw, 4.2, 0.4, cx, 2.2, zd), C.steel);
    for (let j = 0; j < 4; j++) put(dr, box(dw - 0.2, 0.18, 0.12, cx, 0.7 + j * 1.0, zd + 0.26), C.dark);
    put(dr, box(0.22, 4.0, 0.14, cx - s * (dw / 2 - 0.3), 2.2, zd + 0.27), C.concrete2);
    addHazard(dr.solid, dw - 0.3, 0.5, C.hazard, C.dark, mat(cx, 3.7, zd + 0.22));
    dr.solid.push({ g: new THREE.TorusGeometry(0.45, 0.07, 5, 14).translate(cx - s * 0.7, 2.0, zd + 0.3), c: C.accent });
    for (let q = 0; q < 4; q++) addWire(dr.solid, [cx - s * 0.7, 2.0, zd + 0.3], [cx - s * 0.7 + Math.cos(q * Math.PI / 2 + 0.4) * 0.45, 2.0 + Math.sin(q * Math.PI / 2 + 0.4) * 0.45, zd + 0.3], C.accent, 0.04, 4);
    dr.glow.push({ g: box(0.3, 0.3, 0.05, cx - s * (dw / 2 - 0.5), 3.3, zd + 0.24), c: C.lamp });
    for (const dz of [-0.25, 0.25]) put(dr, box(0.3, 0.2, 0.15, cx, 4.35, zd + dz), C.dark);
  }

  /* partial roof over the rear of the depot: beams + corrugated sheets */
  const rz0 = -wz + 0.9, rz1 = 0.8, rlen = rz1 - rz0;
  for (let z = rz0 + 0.4; z < rz1; z += 1.6) put(body, box(2 * ix, 0.22, 0.25, 0, WH - 0.15, z), C.steel);
  put(body, box(2 * ix, 0.07, rlen, 0, WH + 0.04, (rz0 + rz1) / 2), C.concrete2);
  for (let x = -ix + 0.4; x < ix; x += 0.8) put(body, box(0.14, 0.06, rlen, x, WH + 0.1, (rz0 + rz1) / 2), C.steel);
  for (const [x, z] of [[-6, rz0 + 2.2], [6, rz0 + 2.2], [-6, rz1 - 1.5], [6, rz1 - 1.5]]) {
    addWire(body.solid, [x, WH - 0.3, z], [x, WH - 0.9, z], C.steel, 0.025, 4);
    put(body, box(0.5, 0.25, 0.5, x, WH - 1.0, z), C.dark);
    body.glow.push({ g: box(0.36, 0.05, 0.36, x, WH - 1.15, z), c: C.decal });
  }

  /* racks: right block = rackType (missiles are removable bones); left block = complementary stock; spare rotary barrels at the back */
  const zB = -Dd / 2 + 2.6, zF = Dd / 2 - 2.8, nrow = Math.max(3, Math.floor((zF - zB) / 1.4) + 1), zr = (j) => zB + j * ((zF - zB) / (nrow - 1)), shelfY = (t) => 0.5 + t * 1.2;
  const missileAt = (L, cx, cy, cz, dir) => {
    const T = (g) => g.rotateY(dir < 0 ? Math.PI : 0).translate(cx, cy, cz);
    L.solid.push({ g: T(new THREE.CylinderGeometry(0.38, 0.38, 3.0, 10).rotateZ(-Math.PI / 2)), c: C.ordnance });
    L.solid.push({ g: T(new THREE.ConeGeometry(0.38, 1.05, 10).rotateZ(-Math.PI / 2).translate(2.0, 0, 0)), c: C.accent });
    L.solid.push({ g: T(new THREE.CylinderGeometry(0.39, 0.39, 0.2, 10).rotateZ(-Math.PI / 2).translate(0.5, 0, 0)), c: C.hazard });
    L.solid.push({ g: T(new THREE.CylinderGeometry(0.3, 0.22, 0.4, 8).rotateZ(-Math.PI / 2).translate(-1.6, 0, 0)), c: C.dark });
    for (let f = 0; f < 4; f++) L.solid.push({ g: T(new THREE.BoxGeometry(0.7, 0.04, 0.3).translate(-1.25, 0, 0.43).rotateX(Math.PI / 4 + (f * Math.PI) / 2)), c: C.steel });
  };
  const shellAt = (L, cx, cy, cz, dir) => {
    const T = (g) => g.rotateZ(-Math.PI / 2).translate(-0.9, 0, 0).rotateY(dir < 0 ? Math.PI : 0).translate(cx, cy, cz);
    L.solid.push({ g: T(new THREE.LatheGeometry([[0.27, 0], [0.29, 0.08], [0.29, 0.55]].map(([r, y]) => new THREE.Vector2(r, y)), 8)), c: C.brass });
    L.solid.push({ g: T(new THREE.LatheGeometry([[0.28, 0.55], [0.28, 1.05], [0.24, 1.3], [0.15, 1.55], [0.05, 1.72], [0.001, 1.78]].map(([r, y]) => new THREE.Vector2(r, y)), 8)), c: C.ordnance });
    L.solid.push({ g: T(new THREE.CylinderGeometry(0.285, 0.285, 0.1, 8).translate(0, 1.0, 0)), c: C.hazard });
  };
  const cellAt = (L, cx, cy, cz) => {
    for (const dx of [-0.95, 0.95]) {
      L.solid.push({ g: new THREE.CylinderGeometry(0.34, 0.34, 1.7, 10).rotateZ(Math.PI / 2).translate(cx + dx, cy, cz), c: C.steel });
      L.solid.push({ g: new THREE.CylinderGeometry(0.36, 0.36, 0.2, 10).rotateZ(Math.PI / 2).translate(cx + dx + 0.8, cy, cz), c: C.hazard });
      L.glow.push({ g: new THREE.TorusGeometry(0.35, 0.03, 4, 12).rotateY(Math.PI / 2).translate(cx + dx - 0.1, cy, cz), c: C.glow });
    }
  };
  const block = (sx, kind) => {
    const dir = -sx;                                          // nose / terminals face the aisle
    for (const x of [sx * 3.5, sx * 8.0]) for (let j = -1; j <= nrow - 1; j++) put(body, box(0.14, 3.9, 0.14, x, 1.95, (j < 0 ? zr(0) - 0.7 : zr(j) + 0.7)), C.steel);
    for (let t = 0; t < 3; t++) {
      put(body, box(4.6, 0.07, zr(nrow - 1) - zr(0) + 1.4, sx * 5.8, shelfY(t), (zr(0) + zr(nrow - 1)) / 2), C.steel);
      for (const x of [sx * 3.5, sx * 8.0]) put(body, box(0.12, 0.12, zr(nrow - 1) - zr(0) + 1.4, x, shelfY(t) - 0.08, (zr(0) + zr(nrow - 1)) / 2), C.dark);
    }
    let idx = 0;
    for (let j = 0; j < nrow; j++) for (let t = 0; t < 3; t++) {
      const cy = shelfY(t) + 0.04 + 0.4, cz = zr(j);
      if (kind === 'Rockets') {
        for (const dx of [-0.62, 0.62]) body.solid.push({ g: new THREE.TorusGeometry(0.40, 0.045, 5, 12, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(sx * 6.1 + dx, cy, cz), c: C.dark });
        const front = nrow - 1 - j, isBone = sx > 0 && front < 3 && t < 2;
        if (isBone) { idx++; missileAt(Ly.get('missile_' + idx, [sx * 6.1, cy, cz], 'body'), sx * 6.1, cy, cz, dir); }
        else missileAt(body, sx * 6.1, cy, cz, dir);
      } else if (kind === 'Shells') { for (const dx of [-1.0, 1.0]) shellAt(body, sx * 6.1 + dx, cy - 0.08, cz, dir); }
      else cellAt(body, sx * 6.1, cy - 0.05, cz);
    }
  };
  const right = p.rackType, left = right === 'Shells' ? 'Batteries' : 'shells';
  block(1, right); block(-1, left);
  for (const [sx, label] of [[1, right], [-1, left]]) {
    put(body, box(0.1, 0.5, 2.2, sx * 3.4, 3.65, zr(nrow - 1)), C.dark);
    decal(body.solid, label.toUpperCase(), 0.3, sx * 3.33, 3.65, zr(nrow - 1), -sx * Math.PI / 2, C.decal);
  }

  // spare rotary-cannon barrel bundles in a cradle at the back
  const zbk = -wz + 1.55;
  for (const x of [-2.6, 2.6]) put(body, box(0.14, 3.2, 0.5, x, 1.7, zbk), C.steel);
  for (let t = 0; t < 3; t++) {
    const y = 0.7 + t * 1.0;
    put(body, box(5.4, 0.08, 0.5, 0, y - 0.35, zbk), C.dark);
    for (const dx of [-1.4, 0, 1.4]) addCylinder(body.solid, 0.5, 0.5, 0.1, 8, dx, y, zbk, 0, 0, Math.PI / 2, C.steel);
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * TAU, by = y + Math.sin(a) * 0.22, bz = zbk + Math.cos(a) * 0.22;
      addStrut(body.solid, [-1.7, by, bz], [1.7, by, bz], 0.07, 0.07, b % 2 ? C.steel : C.dark, 6);
      addStrut(body.solid, [1.0, by, bz], [1.7, by, bz], 0.075, 0.075, C.brass, 6);
    }
  }
  decal(body.solid, 'SPARE BARRELS', 0.3, 0, 3.3, -wz + 0.95, 0, C.hazard);

  /* crates, ladder, fire extinguisher */
  for (const [x, z] of [[-2.0, 2.4], [-1.4, 2.4], [-1.7, 2.4]]) put(body, box(0.9, 0.7, 0.9, x, 0.45 + (x === -1.7 ? 0.7 : 0), z), C.ordnance);
  addHazard(body.solid, 0.7, 0.18, C.hazard, C.dark, mat(-1.55, 0.5, 2.86));
  addLadder(body.solid, 7.8, 0.85, WH + 0.25, wz + 0.98, 0.5, C.steel);
  put(body, box(0.2, 1.0, 0.2, -3.0, 0.55, wz - 1.0), C.steel);
  addCylinder(body.solid, 0.09, 0.09, 0.45, 8, -3.0, 1.3, wz - 0.82, 0, 0, 0, C.accent);
  addCylinder(body.solid, 0.04, 0.05, 0.1, 6, -3.0, 1.58, wz - 0.82, 0, 0, 0, C.steel);
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Ammunition store',
  zones: {
    concrete: '#a89e8a', concrete2: '#8b826f', steel: '#6f7377', dark: '#2a2826', ordnance: '#7a7a52', brass: '#b08a3e', hazard: '#e3a21c', decal: '#efe6cf',
    accent: '#c0392b', glow: '#ff9a2e', lamp: '#ff8a00',
  },
  made: { steel: 'worn', grate: 'worn' },
  colorways: {
    'Neon Syndicate': { concrete: '#262a35', concrete2: '#171a22', steel: '#434a5e', dark: '#08090d', ordnance: '#1d2030', brass: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', accent: '#12d6ff', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { concrete: '#cdd5db', concrete2: '#aeb8c0', steel: '#8f9aa4', dark: '#3a424a', ordnance: '#e6ebef', brass: '#7d8a95', hazard: '#ffd400', decal: '#1d4f9c', accent: '#2f6fd6', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { concrete: '#6e675c', concrete2: '#544d44', steel: '#5a544b', dark: '#1c1814', ordnance: '#5f6340', brass: '#9a6b2a', hazard: '#c9a227', decal: '#d8cfae', accent: '#8a3f22', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { concrete: '#8d7f78', concrete2: '#6c5f5a', steel: '#b38f40', dark: '#1d1315', ordnance: '#8e0f1e', brass: '#d9ac3c', hazard: '#e8c24a', decal: '#f3e7c2', accent: '#d9ac3c', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { concrete: 'Concrete', ordnance: 'Rockets', accent: 'Accents' },
  settings: {
    customText: stencil('ARMORY-3', 'over its doors'),
    rackType: { type: 'choice', default: 'Rockets', label: 'Holds', affects: 'geometry', options: ['Rockets', 'Shells', 'Batteries'], describe: 'What lies in the racks on the right.' },
    depotSize: { type: 'range', default: 2, min: 1, max: 3, step: 1, label: 'Depth', affects: 'geometry', describe: 'How deep it is: 11, 14 or 17 m.' },
  },
  rig: {
    doors: { axis: 'x', range: [0, 4.4], slide: true, driver: 'door', nodes: ['blast_door_l', 'blast_door_r'], ratio: { blast_door_l: -1 }, describe: 'Its two doors slide apart.' },
    racks: { axis: 'x', range: [-4, 0], slide: true, nodes: ['missile_1', 'missile_2', 'missile_3', 'missile_4', 'missile_5', 'missile_6'], describe: 'What lies in the nearest rack slides out.' },
  },
  lacks: (p) => (p.rackType === 'Rockets' ? [] : ['racks']),
  build,
});
