/*
 * A lattice crane on four legs. Its turntable carries the cab, the hoist and the weights that balance the load; it walks to
 * its place, lets its outriggers down and lifts with a hook, a magnet or a grab.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { CROSSWISE, SERVICE, TAU, V3, addCylinder, addExtrusion, addGlazing, addHazard, addHose, addLadder, addPiston,
  addRail, addRam, addRope, addStrut, addWire, box, hang, ik2, lettering, mat, mix, put, stencil, walks, robot } from './kit.mjs';

const decal = lettering(0.04);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const deck = 2.5, ringY = deck + 0.45, sec = Math.round(p.boomSections), ang = THREE.MathUtils.degToRad(p.boomAngle);

  /* carrier deck + four walking legs */
  put(body, box(3.4, 0.7, 6.4, 0, deck - 0.2, 0), C.paint2);
  put(body, box(3.6, 0.16, 6.6, 0, deck + 0.2, 0), C.metal);
  for (let z = -2.8; z <= 2.8; z += 0.8) put(body, box(3.52, 0.04, 0.1, 0, deck + 0.3, z), C.dark);
  for (const [k, sx, sz] of [['fl', -1, 1], ['fr', 1, 1], ['bl', -1, -1], ['br', 1, -1]]) {
    const H = [sx * 1.6, deck - 0.4, sz * 2.2], F = [sx * 2.45, 0.32, sz * 2.85];
    const l = V3(H).distanceTo(V3(F)) * 0.6 + 0.3, Kn = ik2(H, F, l, l, [sx, 0.8, sz * 0.35]);
    const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, F, 'knee_' + k);
    leg.solid.push({ g: new THREE.SphereGeometry(0.42, 9, 6).translate(H[0], H[1], H[2]), c: C.metal });
    addStrut(leg.solid, H, Kn, 0.38, 0.32, C.paint, 8);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.1, [sx * 0.38, 0.2, 0]), mix(Kn, F, 0.32, [sx * 0.34, 0, 0]), 0.1, C.metal, C.hydraulic);
    addHose(leg.solid, [mix(H, Kn, 0.08, [sx * 0.3, 0.2, -sz * 0.26]), mix(Kn, F, 0.04, [sx * 0.34, 0, -sz * 0.22])], C.dark, 0.045, 10);
    knee.solid.push({ g: new THREE.SphereGeometry(0.33, 9, 6).translate(Kn[0], Kn[1], Kn[2]), c: C.metal });
    addStrut(knee.solid, Kn, F, 0.29, 0.23, C.paint2, 7);
    put(foot, box(1.2, 0.3, 1.6, F[0], 0.16, F[2]), C.dark);
    for (const gx of [-0.4, 0.4]) put(foot, box(0.28, 0.12, 1.5, F[0] + gx, 0.05, F[2]), C.rubber);
  }

  /* outriggers: stowed against the carrier or extended onto pads that reach the ground */
  const out = p.outriggers === 'On the ground';
  for (const s of [-1, 1]) for (const z of [2.45, -2.45]) {
    const base = [s * 1.7, deck - 0.3, z], tip = out ? [s * 3.5, 0.3, z] : [s * 2.0, deck + 0.35, z];
    addStrut(body.solid, base, tip, 0.2, 0.17, C.metal, 7);
    addPiston(body.solid, [s * 1.55, deck + 0.25, z], mix(base, tip, 0.6), 0.08, C.metal, C.hydraulic);
    if (out) {
      addCylinder(body.solid, 0.55, 0.6, 0.18, 12, tip[0], 0.09, tip[2], 0, 0, 0, C.dark);
      addCylinder(body.solid, 0.2, 0.2, 0.34, 8, tip[0], 0.33, tip[2], 0, 0, 0, C.metal);
      addHazard(body.solid, 0.95, 0.22, C.hazard, C.dark, mat(tip[0], 0.22, tip[2] + 0.62, 0), 0.03);
    } else {
      put(body, box(0.56, 0.56, 0.16, tip[0], tip[1], tip[2]), C.dark);
    }
  }
  addLadder(body.solid, -1.95, 0.6, deck + 0.2, 1.4, 0.5, C.metal);
  addRail(body.solid, [-1.75, deck + 0.28, 0.9], [-1.75, deck + 0.28, -2.6], 1.0, C.hazard);
  addRail(body.solid, [1.75, deck + 0.28, 0.9], [1.75, deck + 0.28, -2.6], 1.0, C.hazard);

  /* slewing turntable: ring bearing, cab, counterweight stack, hoist drum */
  addCylinder(body.solid, 1.45, 1.5, 0.3, 18, 0, deck + 0.35, 0, 0, 0, 0, C.dark);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; addCylinder(body.solid, 0.05, 0.05, 0.08, 6, Math.cos(a) * 1.3, deck + 0.52, Math.sin(a) * 1.3, 0, 0, 0, C.metal); }
  const slew = Ly.get('slew', [0, ringY, 0], 'body');
  addCylinder(slew.solid, 1.38, 1.42, 0.3, 18, 0, ringY + 0.1, 0, 0, 0, 0, C.metal);
  put(slew, box(3.0, 0.9, 4.6, 0, ringY + 0.65, -0.5), C.paint);
  put(slew, box(3.1, 0.14, 4.7, 0, ringY + 1.13, -0.5), C.metal);
  addHazard(slew.solid, 2.8, 0.26, C.hazard, C.dark, mat(0, ringY + 0.25, 1.83, 0), 0.04);
  for (const s of [-1, 1]) decal(slew.solid, p.customText, 0.3, s * 1.53, ringY + 0.62, 0.5, s * Math.PI / 2, C.decal);
  const cw = Ly.get('counterweight', [0, ringY + 1.2, -2.4], 'slew');
  const slabs = Math.round(p.counterweight);
  for (let i = 0; i < slabs; i++) put(cw, box(2.6 - i * 0.12, 0.42, 1.1, 0, ringY + 1.34 + i * 0.44, -2.4), i % 2 ? C.dark : C.paint2);
  addHazard(cw.solid, 2.2, 0.22, C.hazard, C.dark, mat(0, ringY + 1.34, -1.84, 0), 0.04);
  decal(cw.solid, `${slabs * 5}T`, 0.3, 0, ringY + 1.34 + (slabs - 1) * 0.44, -1.84, Math.PI, C.decal);
  for (const s of [-1, 1]) addWire(cw.solid, [s * 1.1, ringY + 1.2, -2.4], [s * 1.1, ringY + 1.34 + slabs * 0.44, -2.4], C.metal, 0.04, 5);

  const cab = { x0: 1.0, x1: 2.3, y0: ringY + 1.18, y1: ringY + 3.1, z0: 0.0, z1: 2.3 };
  put(slew, box(cab.x1 - cab.x0 + 0.1, 0.12, cab.z1 - cab.z0 + 0.1, (cab.x0 + cab.x1) / 2, cab.y0, (cab.z0 + cab.z1) / 2), C.dark);
  put(slew, box(cab.x1 - cab.x0 + 0.16, 0.16, cab.z1 - cab.z0 + 0.16, (cab.x0 + cab.x1) / 2, cab.y1 + 0.08, (cab.z0 + cab.z1) / 2), C.paint2);
  for (const [x, z] of [[cab.x0, cab.z0], [cab.x1, cab.z0], [cab.x0, cab.z1], [cab.x1, cab.z1]]) addStrut(slew.solid, [x, cab.y0, z], [x, cab.y1, z], 0.07, 0.07, C.metal, 6);
  addGlazing(slew.glass, [[cab.z1, cab.y1 - 0.1], [cab.z1 + 0.04, cab.y0 + 0.25]], cab.x1 - cab.x0 - 0.08, C.glass, [(cab.x0 + cab.x1) / 2, 0, 0]);
  const pane = (x) => { const g = new THREE.BufferGeometry(); const a = [x, cab.y1 - 0.12, cab.z1 - 0.08], b = [x, cab.y1 - 0.12, cab.z0 + 0.08], c = [x, cab.y0 + 0.3, cab.z0 + 0.08], d = [x, cab.y0 + 0.3, cab.z1 - 0.08]; g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); return g; };
  slew.glass.push({ g: pane(cab.x1), c: C.glass });
  const door = Ly.get('cab_door', [cab.x0, cab.y0, cab.z0 + 0.1], 'slew');
  door.glass.push({ g: pane(cab.x0), c: C.glass });
  put(door, box(0.07, 0.3, 2.1, cab.x0, cab.y0 + 0.16, 1.15), C.paint);
  const seat = [(cab.x0 + cab.x1) / 2, cab.y0, 0.95];
  put(slew, box(0.58, 0.1, 0.56, seat[0], seat[1] + 0.48, seat[2]), C.dark);
  put(slew, box(0.58, 0.66, 0.1, seat[0], seat[1] + 0.84, seat[2] - 0.3), C.dark);
  addStrut(slew.solid, [seat[0], seat[1] + 0.06, seat[2]], [seat[0], seat[1] + 0.44, seat[2]], 0.09, 0.08, C.metal, 6);
  slew.solid.push({ g: new THREE.CapsuleGeometry(0.16, 0.36, 3, 8).translate(seat[0], seat[1] + 1.0, seat[2] + 0.04), c: C.lattice });
  slew.solid.push({ g: new THREE.SphereGeometry(0.14, 10, 6).translate(seat[0], seat[1] + 1.36, seat[2] + 0.08), c: C.hazard });
  for (const s of [-1, 1]) {
    addStrut(slew.solid, [seat[0] + s * 0.32, seat[1] + 0.52, seat[2] + 0.2], [seat[0] + s * 0.32, seat[1] + 0.86, seat[2] + 0.42], 0.035, 0.03, C.metal, 5);
    slew.solid.push({ g: new THREE.SphereGeometry(0.055, 6, 5).translate(seat[0] + s * 0.32, seat[1] + 0.89, seat[2] + 0.44), c: C.dark });
    addWire(slew.solid, [seat[0] + s * 0.16, seat[1] + 1.06, seat[2] + 0.14], [seat[0] + s * 0.3, seat[1] + 0.9, seat[2] + 0.4], C.lattice, 0.04, 5);
  }
  put(slew, box(0.7, 0.12, 0.3, seat[0], seat[1] + 0.42, seat[2] + 0.85), C.dark);
  slew.glow.push({ g: box(0.44, 0.02, 0.16, seat[0], seat[1] + 0.49, seat[2] + 0.85), c: C.glow });
  const beacon = Ly.get('beacon', [cab.x1 - 0.3, cab.y1 + 0.26, cab.z0 + 0.4], 'slew');
  addCylinder(beacon.solid, 0.1, 0.12, 0.08, 10, cab.x1 - 0.3, cab.y1 + 0.26, cab.z0 + 0.4, 0, 0, 0, C.dark);
  beacon.glass.push({ g: new THREE.SphereGeometry(0.11, 10, 6, 0, TAU, 0, Math.PI / 2).translate(cab.x1 - 0.3, cab.y1 + 0.29, cab.z0 + 0.4), c: C.hazard });
  beacon.glow.push({ g: box(0.13, 0.06, 0.03, cab.x1 - 0.3, cab.y1 + 0.37, cab.z0 + 0.47), c: C.lamp });
  for (const s of [-1, 1]) {
    put(slew, box(0.4, 0.2, 0.24, s * 1.2, ringY + 2.1, 1.75), C.dark);
    slew.glow.push({ g: box(0.28, 0.12, 0.02, s * 1.2, ringY + 2.1, 1.88), c: C.lamp });
    addWire(slew.solid, [s * 1.2, ringY + 1.2, 1.7], [s * 1.2, ringY + 2.0, 1.73], C.metal, 0.04, 5);
  }
  const hoist = Ly.get('hoist', [-0.9, ringY + 1.75, -1.1], 'slew');
  addCylinder(hoist.solid, 0.38, 0.38, 1.1, 14, -0.9, ringY + 1.75, -1.1, 0, 0, Math.PI / 2, C.metal);
  for (const dx of [-0.58, 0.58]) addCylinder(hoist.solid, 0.46, 0.46, 0.08, 14, -0.9 + dx, ringY + 1.75, -1.1, 0, 0, Math.PI / 2, C.dark);
  addStrut(slew.solid, [-1.6, ringY + 1.2, -1.1], [-1.6, ringY + 1.8, -1.1], 0.09, 0.09, C.metal, 6);
  addStrut(slew.solid, [-0.2, ringY + 1.2, -1.1], [-0.2, ringY + 1.8, -1.1], 0.09, 0.09, C.metal, 6);

  /* lattice boom built at the requested angle, with pendants, head sheaves and a hanging load block */
  const bp = [0, ringY + 1.35, 1.2], L = sec * 3.2;
  const dir = [0, Math.sin(ang), Math.cos(ang)], tip = [bp[0], bp[1] + dir[1] * L, bp[2] + dir[2] * L];
  const boom = Ly.get('boom', bp, 'slew');
  for (const s of [-1, 1]) addCylinder(boom.solid, 0.22, 0.24, 0.5, 10, s * 0.62, bp[1], bp[2], 0, 0, Math.PI / 2, C.metal);
  const chord = (ox, oy) => [[bp[0] + ox, bp[1] + oy * Math.cos(ang), bp[2] - oy * Math.sin(ang)], [tip[0] + ox * 0.62, tip[1] + oy * 0.62 * Math.cos(ang), tip[2] - oy * 0.62 * Math.sin(ang)]];
  const corners = [[-0.62, -0.5], [0.62, -0.5], [0.62, 0.5], [-0.62, 0.5]];
  const ends = corners.map(([ox, oy]) => chord(ox, oy));
  for (const [a, b] of ends) addStrut(boom.solid, a, b, 0.11, 0.085, C.lattice, 6);
  for (let i = 0; i < sec * 2; i++) {
    const t0 = i / (sec * 2), t1 = (i + 1) / (sec * 2);
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      const a0 = mix(ends[k][0], ends[k][1], t0), a1 = mix(ends[k][0], ends[k][1], t1);
      const b0 = mix(ends[n][0], ends[n][1], t0), b1 = mix(ends[n][0], ends[n][1], t1);
      addWire(boom.solid, a0, b1, C.lattice, 0.035, 4);
      if (i % 2 === 0) addWire(boom.solid, a0, b0, C.lattice, 0.04, 4);
    }
  }
  for (let i = 1; i < sec; i++) {
    const t = i / sec;
    for (let k = 0; k < 4; k++) addWire(boom.solid, mix(ends[k][0], ends[k][1], t), mix(ends[(k + 1) % 4][0], ends[(k + 1) % 4][1], t), C.metal, 0.05, 5);
    addHazard(boom.solid, 0.5, 0.14, C.hazard, C.dark, mat(0, mix(ends[0][0], ends[0][1], t)[1] - 0.02, mix(ends[0][0], ends[0][1], t)[2], 0, -Math.PI / 2), 0.03);
  }
  // head: sheave block and pendant lines back to the gantry mast
  const head = [tip[0], tip[1] + 0.1, tip[2]];
  put(boom, box(1.0, 0.5, 0.6, head[0], head[1], head[2]), C.paint);
  for (const s of [-1, 1]) addCylinder(boom.solid, 0.26, 0.26, 0.1, 12, s * 0.22, head[1], head[2] + 0.1, 0, 0, Math.PI / 2, C.metal);
  boom.glow.push({ g: new THREE.SphereGeometry(0.1, 6, 5).translate(head[0], head[1] + 0.34, head[2]), c: C.glow });
  const mast = [bp[0], bp[1] + 2.2, bp[2] - 1.1];
  addStrut(boom.solid, [bp[0], bp[1] + 0.4, bp[2] - 0.3], mast, 0.12, 0.1, C.metal, 6);
  addWire(boom.solid, mast, [head[0], head[1] - 0.12, head[2] - 0.2], C.dark, 0.028, 4);
  addWire(boom.solid, mast, [-0.62, bp[1] + 0.4, bp[2] - 0.5], C.dark, 0.028, 4);
  addWire(boom.solid, mast, [0.62, bp[1] + 0.4, bp[2] - 0.5], C.dark, 0.028, 4);
  addRam(Ly, slew, boom, 'boom_ram_r', [0.5, ringY + 1.25, 0.1], mix(ends[1][0], ends[1][1], 0.22), 0.1, C.metal, C.hydraulic);
  addRam(Ly, slew, boom, 'boom_ram_l', [-0.5, ringY + 1.25, 0.1], mix(ends[0][0], ends[0][1], 0.22), 0.1, C.metal, C.hydraulic);

  const blockY = Math.max(1.35, head[1] - Math.max(3.0, head[1] - 1.35));
  const fall = hang(Ly, 'fall', [head[0], head[1] - 0.2, head[2] + 0.1], 'boom');
  addRope(Ly, fall, 'cable', [head[0], head[1] - 0.2, head[2] + 0.1], head[1] - 0.75 - blockY, 0.026, C.dark);
  addWire(boom.solid, [head[0], head[1] - 0.2, head[2] - 0.05], [-0.9, ringY + 1.9, -1.1], C.dark, 0.024, 4);
  const hook = Ly.get('hook', [head[0], blockY + 0.55, head[2] + 0.1], 'fall');
  put(hook, box(0.46, 0.6, 0.34, head[0], blockY + 0.3, head[2] + 0.1), C.paint2);
  for (const s of [-1, 1]) addCylinder(hook.solid, 0.17, 0.17, 0.08, 10, head[0] + s * 0.12, blockY + 0.42, head[2] + 0.1, 0, 0, Math.PI / 2, C.metal);
  addHazard(hook.solid, 0.4, 0.12, C.hazard, C.dark, mat(head[0], blockY + 0.08, head[2] + 0.28, 0), 0.03);
  if (p.attachment === 'Hook') {
    hook.solid.push({ g: new THREE.TorusGeometry(0.22, 0.06, 6, 14, Math.PI * 1.55).rotateZ(Math.PI * 0.75).translate(head[0], blockY - 0.1, head[2] + 0.1), c: C.metal });
  } else if (p.attachment === 'Magnet') {
    addCylinder(hook.solid, 0.72, 0.8, 0.34, 16, head[0], blockY - 0.18, head[2] + 0.1, 0, 0, 0, C.dark);
    hook.solid.push({ g: new THREE.TorusGeometry(0.8, 0.05, 5, 16).translate(head[0], blockY - 0.34, head[2] + 0.1), c: C.metal });
    hook.glow.push({ g: new THREE.CylinderGeometry(0.6, 0.6, 0.02, 14).translate(head[0], blockY - 0.36, head[2] + 0.1), c: C.glow });
    for (const [nm, s] of [['jaw_a', 1], ['jaw_b', -1]]) {
      const j = Ly.get(nm, [head[0] + s * 0.7, blockY - 0.1, head[2] + 0.1], 'hook');
      addStrut(j.solid, [head[0] + s * 0.7, blockY - 0.1, head[2] + 0.1], [head[0] + s * 0.86, blockY - 0.5, head[2] + 0.1], 0.05, 0.04, C.metal, 5);
    }
  } else {
    for (const [nm, s] of [['jaw_a', 1], ['jaw_b', -1]]) {
      const j = Ly.get(nm, [head[0] + s * 0.18, blockY - 0.05, head[2] + 0.1], 'hook');
      const shell = [[0, 0], [s * 0.95, -0.15], [s * 0.78, -0.95], [s * 0.1, -1.05]];
      addExtrusion(j.solid, shell.map(([a, b]) => [head[2] + 0.1 + a, blockY - 0.05 + b]), 1.1, C.paint2, [head[0] + s * 0.18, 0, 0], -Math.PI / 2, 0.02);
      addStrut(j.solid, [head[0] + s * 0.18, blockY - 0.05, head[2] + 0.1], [head[0] + s * 0.18, blockY + 0.22, head[2] + 0.1], 0.06, 0.05, C.metal, 5);
    }
  }

  if (p.serviceDetails) {
    const sv = Ly.get('service_panels', [0, ringY, 0], 'slew');
    put(sv, box(0.8, 0.5, 1.0, -1.05, ringY + 0.5, 0.9), C.dark);
    addCylinder(sv.solid, 0.1, 0.1, 0.46, 8, -1.45, ringY + 0.45, 1.5, 0, 0, 0, C.paint2);
    for (const s of [-1, 1]) {
      put(sv, box(0.06, 0.6, 1.3, s * 1.52, ringY + 0.62, -1.2), C.paint2);
      for (const dy of [-0.22, 0.22]) for (const dz of [-0.5, 0.5]) addCylinder(sv.solid, 0.045, 0.045, 0.06, 6, s * 1.55, ringY + 0.62 + dy, -1.2 + dz, 0, 0, Math.PI / 2, C.metal);
    }
    addCylinder(sv.solid, 0.34, 0.34, 0.5, 12, 1.1, ringY + 1.45, -2.0, 0, 0, Math.PI / 2, C.metal);
    addHose(sv.solid, [[1.1, ringY + 1.2, -2.0], [1.3, ringY + 0.9, -1.4], [1.45, ringY + 1.2, -0.8]], C.dark, 0.04, 10);
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Walking crane',
  zones: {
    paint: '#e0a01c', paint2: '#b47a12', metal: '#8a8780', dark: '#2b2824', rubber: '#211f1d', hydraulic: '#5a6670', lattice: '#c8c3b4', hazard: '#e3a21c', decal: '#2a2724',
    glass: '#7fa3a0', glow: '#ffd79a', lamp: '#fff0cf',
  },
  colorways: {
    'Neon Syndicate': { paint: '#14161f', paint2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', hydraulic: '#12d6ff', lattice: '#5b6478', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { paint: '#eef2f6', paint2: '#2f6fd6', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', hydraulic: '#7d8a95', lattice: '#c9d3da', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { paint: '#a8601c', paint2: '#6e3d12', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', hydraulic: '#4a4a44', lattice: '#8d8373', hazard: '#c9a227', decal: '#241f1a', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { paint: '#8e0f1e', paint2: '#5e0a14', metal: '#b38f40', dark: '#1d1315', rubber: '#141210', hydraulic: '#7a6230', lattice: '#d9c79a', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { paint: 'Paint', paint2: 'Second paint', lattice: 'Boom' },
  settings: {
    customText: stencil('LIFT-12', 'on its housing'),
    boomSections: { type: 'range', default: 4, min: 2, max: 5, step: 1, label: 'Boom', affects: 'geometry', describe: 'How many lattice sections its boom has; each is 3.2 m long.' },
    boomAngle: { type: 'range', default: 45, min: 20, max: 70, step: 5, label: 'Boom built at', affects: 'geometry', describe: 'How steep its boom stands; its rope is as long as it takes to reach the ground.', unit: '°' },
    attachment: { type: 'choice', default: 'Hook', label: 'Lifts with', affects: 'geometry', options: ['Hook', 'Magnet', 'Grab'], describe: 'What hangs on its rope: a hook, a magnet for scrap or a grab for loose earth.' },
    counterweight: { type: 'range', default: 3, min: 1, max: 4, step: 1, label: 'Weights', affects: 'geometry', describe: 'How many slabs of ballast balance the load, 5 t each.' },
    outriggers: { type: 'choice', default: 'Folded', label: 'Outriggers', affects: 'geometry', options: ['Folded', 'On the ground'], describe: 'Folded to walk, or out on their pads to lift.' },
    serviceDetails: SERVICE,
  },
  rig: {
    stride: walks({ legs: CROSSWISE, step: 1.7, lift: 0.35, reach: 3.8, sink: 0.05 }),
    slew: { axis: 'y', range: [-180, 180], label: 'Turntable', describe: 'Its upper works turn, boom and cab.' },
    boom: { axis: 'x', range: [-40, 0], limit: (p) => [Math.max(-40, p.boomAngle - 80), 0], describe: 'Its boom goes further up.' },
    hook: { axis: 'y', range: [0, 3.2], slide: true, ropes: ['cable'], label: 'Hoist', describe: 'The rope pulls its load up.' },
    jaws: { axis: 'z', range: [0, 32], nodes: ['jaw_a', 'jaw_b'], ratio: { jaw_b: -1 }, describe: 'The jaws of the grab open.' },
    beacon: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3.5, describe: 'The beacon on its roof turns.' },
    cab_door: { axis: 'y', range: [0, 95], describe: 'The door of its cab opens.' },
  },
  lacks: (p) => [...(p.outriggers === 'Folded' ? [] : ['stride']), ...(p.attachment === 'Hook' ? ['jaws'] : [])],
  build,
});
