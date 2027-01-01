/*
 * A fire engine, an ambulance or a search vehicle that climbs over rubble on four legs. A boom in two stages reaches a
 * basket out, which stays level however high it goes.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { CROSSWISE, SERVICE, TAU, V3, addCylinder, addExtrusion, addEye, addGlazing, addHazard, addHose, addLadder,
  addPiston, addRam, addRope, addStrut, addWire, box, hang, ik2, lettering, mat, mix, put, stencil, walks,
  robot } from './kit.mjs';

const decal = lettering(0.04);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const deck = 2.95, roof = 4.35, reach = p.boomReach;

  /* hull: crew cab forward, pump / module deck aft, belly plate between the leg mounts */
  addExtrusion(body.solid, [[-4.6, deck - 0.75], [3.9, deck - 0.75], [4.35, deck - 0.1], [4.35, deck + 1.2], [3.5, deck + 1.4], [-4.6, deck + 1.4]], 3.1, C.paint, [0, 0, 0], -Math.PI / 2, 0.04);
  put(body, box(3.2, 0.22, 8.6, 0, deck - 0.85, -0.35), C.dark);
  put(body, box(3.26, 0.26, 8.3, 0, deck + 1.52, -0.35), C.paint2);
  for (const s of [-1, 1]) {
    addHazard(body.solid, 2.6, 0.42, C.hazard, C.dark, mat(s * 1.58, deck - 0.42, -2.2, s * Math.PI / 2));
    decal(body.solid, p.customText, 0.46, s * 1.59, deck + 0.98, -2.2, s * Math.PI / 2, C.decal);
    put(body, box(0.06, 0.5, 5.6, s * 1.57, deck + 0.18, -1.4), C.trim);
  }

  /* four walking legs with shock towers */
  for (const [k, sx, sz] of [['fl', -1, 1], ['fr', 1, 1], ['bl', -1, -1], ['br', 1, -1]]) {
    const H = [sx * 1.45, deck - 0.8, sz * 2.45], F = [sx * 2.1, 0.3, sz * 3.0];
    const l = V3(H).distanceTo(V3(F)) * 0.6 + 0.26, Kn = ik2(H, F, l, l, [sx, 0.8, sz * 0.4]);
    const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, F, 'knee_' + k);
    leg.solid.push({ g: new THREE.SphereGeometry(0.38, 9, 6).translate(H[0], H[1], H[2]), c: C.metal });
    addStrut(leg.solid, H, Kn, 0.34, 0.28, C.paint2, 8);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.1, [sx * 0.34, 0.2, 0]), mix(Kn, F, 0.35, [sx * 0.3, 0, 0]), 0.085, C.metal, C.hydraulic);
    knee.solid.push({ g: new THREE.SphereGeometry(0.3, 9, 6).translate(Kn[0], Kn[1], Kn[2]), c: C.metal });
    addStrut(knee.solid, Kn, F, 0.26, 0.2, C.paint, 7);
    put(foot, box(1.0, 0.26, 1.4, F[0], 0.14, F[2]), C.rubber);
    addCylinder(foot.solid, 0.15, 0.15, 0.42, 8, F[0], 0.34, F[2], 0, 0, Math.PI / 2, C.metal);
  }

  /* outriggers: folded against the hull, or planted on pads that actually touch the ground */
  const out = p.stabilizers === 'On the ground';
  for (const s of [-1, 1]) for (const z of [2.0, -2.9]) {
    const base = [s * 1.6, deck - 0.5, z];
    const tip = out ? [s * 3.35, 0.26, z] : [s * 1.95, deck + 0.5, z];
    addStrut(body.solid, base, tip, 0.17, 0.15, C.metal, 7);
    addPiston(body.solid, [s * 1.5, deck + 0.3, z], mix(base, tip, 0.62), 0.07, C.metal, C.hydraulic);
    if (out) {
      addCylinder(body.solid, 0.46, 0.5, 0.16, 10, tip[0], 0.08, tip[2], 0, 0, 0, C.dark);
      addCylinder(body.solid, 0.18, 0.18, 0.3, 8, tip[0], 0.3, tip[2], 0, 0, 0, C.metal);
      addHazard(body.solid, 0.8, 0.2, C.hazard, C.dark, mat(tip[0], 0.2, tip[2] + 0.52, 0), 0.03);
    } else {
      put(body, box(0.5, 0.5, 0.14, tip[0], tip[1], tip[2]), C.dark);
    }
  }

  /* cab: hollow shell, thin glazing, seat, console, crew member and a hinged door */
  const cab = { x0: -1.5, x1: 1.5, y0: deck + 0.08, y1: roof, z0: 1.5, z1: 4.3 };
  put(body, box(3.0, 0.12, 2.8, 0, cab.y0, 2.9), C.dark);
  put(body, box(3.1, 0.2, 2.95, 0, roof + 0.1, 2.9), C.paint);
  for (const [x, z] of [[cab.x0, cab.z0], [cab.x1, cab.z0], [cab.x0, cab.z1], [cab.x1, cab.z1]]) addStrut(body.solid, [x, cab.y0, z], [x, cab.y1, z], 0.08, 0.08, C.metal, 6);
  addGlazing(body.glass, [[cab.z1, roof - 0.1], [cab.z1 + 0.05, cab.y0 + 0.5]], 2.84, C.glass);
  put(body, box(2.98, 0.14, 0.2, 0, cab.y0 + 0.42, cab.z1 + 0.02), C.paint2);
  const sidePane = (x) => { const g = new THREE.BufferGeometry(); const a = [x, roof - 0.12, cab.z1 - 0.1], b = [x, roof - 0.12, cab.z0 + 0.1], c = [x, cab.y0 + 0.55, cab.z0 + 0.1], d = [x, cab.y0 + 0.55, cab.z1 - 0.1]; g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); return g; };
  body.glass.push({ g: sidePane(cab.x1), c: C.glass });
  const door = Ly.get('cab_door', [cab.x0, cab.y0, cab.z0 + 0.12], 'body');
  door.glass.push({ g: sidePane(cab.x0), c: C.glass });
  put(door, box(0.08, 0.5, 2.5, cab.x0, cab.y0 + 0.3, 2.9), C.paint);
  addWire(door.solid, [cab.x0 - 0.1, cab.y0 + 0.95, 2.3], [cab.x0 - 0.1, cab.y0 + 0.95, 2.75], C.metal, 0.03, 5);
  put(body, box(0.66, 0.12, 0.66, -0.55, cab.y0 + 0.5, 2.7), C.dark);
  put(body, box(0.66, 0.78, 0.12, -0.55, cab.y0 + 0.92, 2.4), C.dark);
  put(body, box(2.4, 0.18, 0.46, 0, cab.y0 + 0.95, 3.85), C.dark);
  body.glow.push({ g: box(1.5, 0.02, 0.26, 0, cab.y0 + 1.05, 3.85), c: C.glow });
  body.solid.push({ g: new THREE.CapsuleGeometry(0.17, 0.42, 3, 8).translate(-0.55, cab.y0 + 1.1, 2.72), c: C.decal });
  body.solid.push({ g: new THREE.SphereGeometry(0.15, 10, 6).translate(-0.55, cab.y0 + 1.5, 2.76), c: C.hazard });
  for (const s of [-1, 1]) addWire(body.solid, [-0.55 + s * 0.17, cab.y0 + 1.2, 2.8], [-0.4 + s * 0.22, cab.y0 + 1.12, 3.6], C.decal, 0.045, 5);
  addLadder(body.solid, cab.x0 - 0.25, 0.55, deck - 0.1, 2.5, 0.52, C.metal);
  put(body, box(0.8, 0.1, 0.5, cab.x0 - 0.25, deck - 0.05, 2.5), C.metal);
  for (const s of [-1, 1]) {
    put(body, box(0.34, 0.22, 0.26, s * 1.25, cab.y0 + 0.15, cab.z1 + 0.16), C.dark);
    body.glow.push({ g: box(0.24, 0.12, 0.02, s * 1.25, cab.y0 + 0.15, cab.z1 + 0.3), c: C.lamp });
    put(body, box(0.42, 0.2, 0.24, s * 1.9, roof + 0.2, 3.4), C.dark);               // forward scene lights
    body.glow.push({ g: box(0.3, 0.12, 0.02, s * 1.9, roof + 0.2, 3.53), c: C.lamp });
  }
  if (p.lightBar) {
    put(body, box(2.5, 0.1, 0.34, 0, roof + 0.25, 2.35), C.dark);
    for (let i = -3; i <= 3; i++) body.glow.push({ g: box(0.26, 0.12, 0.03, i * 0.34, roof + 0.31, 2.52), c: i % 2 ? C.lamp : C.hazard });
    const lb = Ly.get('lightbar', [0, roof + 0.42, 2.35], 'body');
    addCylinder(lb.solid, 0.14, 0.16, 0.1, 10, 0, roof + 0.42, 2.35, 0, 0, 0, C.dark);
    lb.glass.push({ g: new THREE.SphereGeometry(0.15, 10, 6, 0, TAU, 0, Math.PI / 2).translate(0, roof + 0.45, 2.35), c: C.hazard });
    lb.glow.push({ g: box(0.18, 0.09, 0.03, 0, roof + 0.55, 2.47), c: C.lamp });
  }

  /* role module on the aft deck */
  if (p.role === 'Fire') {
    put(body, box(2.6, 1.0, 2.4, 0, deck + 2.05, -1.6), C.paint2);                   // foam tank
    addCylinder(body.solid, 0.5, 0.5, 2.3, 12, 0, deck + 2.05, -1.6, 0, 0, Math.PI / 2, C.metal);
    decal(body.solid, 'FOAM', 0.3, 0, deck + 2.05, -0.38, 0, C.decal);
    const mo = Ly.get('monitor', [0, roof + 0.32, 3.9], 'body');
    addCylinder(mo.solid, 0.3, 0.34, 0.26, 12, 0, roof + 0.32, 3.9, 0, 0, 0, C.metal);
    const mp = Ly.get('monitor_pitch', [0, roof + 0.5, 3.9], 'monitor');
    addStrut(mp.solid, [0, roof + 0.5, 3.9], [0, roof + 0.62, 4.9], 0.14, 0.11, C.metal, 8);
    addCylinder(mp.solid, 0.17, 0.13, 0.3, 10, 0, roof + 0.63, 5.02, Math.PI / 2, 0, 0, C.hazard);
    for (const s of [-1, 1]) addWire(mp.solid, [s * 0.16, roof + 0.5, 3.95], [s * 0.1, roof + 0.6, 4.65], C.dark, 0.03, 4);
    const hr = Ly.get('hose_reel', [-1.72, deck + 0.55, -3.3], 'body');
    addCylinder(hr.solid, 0.52, 0.52, 0.1, 14, -1.72, deck + 0.55, -3.3, 0, 0, Math.PI / 2, C.metal);
    addCylinder(hr.solid, 0.52, 0.52, 0.1, 14, -2.3, deck + 0.55, -3.3, 0, 0, Math.PI / 2, C.metal);
    for (let i = 0; i < 5; i++) addCylinder(hr.solid, 0.44 - i * 0.02, 0.44 - i * 0.02, 0.4, 12, -2.01, deck + 0.55, -3.3, 0, 0, Math.PI / 2, C.dark);
    addStrut(body.solid, [-1.6, deck + 0.55, -3.3], [-2.35, deck + 0.55, -3.3], 0.07, 0.07, C.metal, 6);
    addStrut(body.solid, [-1.6, deck - 0.2, -3.3], [-1.6, deck + 0.62, -3.3], 0.08, 0.08, C.metal, 6);
    addHose(body.solid, [[-2.0, deck + 0.18, -3.3], [-2.2, deck - 0.3, -2.6], [-1.7, deck - 0.5, -1.6]], C.dark, 0.075, 12);
  } else if (p.role === 'Ambulance') {
    put(body, box(2.9, 1.5, 3.6, 0, deck + 2.25, -1.8), C.decal);                    // treatment pod shell
    put(body, box(2.5, 1.1, 0.08, 0, deck + 2.3, -0.02), C.dark);
    body.glass.push({ g: box(2.2, 0.8, 0.03, 0, deck + 2.4, 0.03), c: C.glass });
    for (const s of [-1, 1]) {
      put(body, box(0.09, 0.9, 1.4, s * 1.46, deck + 2.3, -2.4), C.paint);
      decal(body.solid, 'MEDIC', 0.3, s * 1.52, deck + 2.3, -2.4, s * Math.PI / 2, C.paint2);
    }
    put(body, box(0.26, 1.05, 0.26, 0, deck + 2.25, -3.64), C.paint);                 // cross
    put(body, box(1.05, 0.26, 0.26, 0, deck + 2.25, -3.64), C.paint);
    const st = Ly.get('stretcher', [-1.45, deck + 0.95, -1.9], 'body');
    put(st, box(2.3, 0.1, 1.9, -0.9, deck + 0.95, -1.9), C.metal);
    put(st, box(2.1, 0.16, 0.62, -0.9, deck + 1.07, -1.9), C.decal);
    for (const dz of [-0.78, 0.78]) addWire(st.solid, [-2.0, deck + 1.02, -1.9 + dz], [0.2, deck + 1.02, -1.9 + dz], C.hazard, 0.035, 5);
    put(body, box(2.5, 0.14, 2.0, -0.2, deck + 0.84, -1.9), C.dark);                  // bay floor the tray rides on
  } else {
    put(body, box(2.4, 0.9, 2.2, 0, deck + 1.95, -1.7), C.paint2);
    const ms = Ly.get('mast', [1.05, deck + 2.4, -1.0], 'body');
    addCylinder(body.solid, 0.26, 0.3, 1.6, 10, 1.05, deck + 2.2, -1.0, 0, 0, 0, C.metal);
    addCylinder(ms.solid, 0.2, 0.22, 2.6, 10, 1.05, deck + 3.5, -1.0, 0, 0, 0, C.metal);
    addCylinder(body.solid, 0.15, 0.15, 2.4, 8, 1.05, deck + 3.4, -1.0, 0, 0, 0, C.metal);
    put(ms, box(0.9, 0.3, 0.3, 1.05, deck + 4.85, -1.0), C.dark);
    for (const s of [-1, 1]) { put(ms, box(0.3, 0.24, 0.2, 1.05 + s * 0.3, deck + 4.85, -0.88), C.dark); ms.glow.push({ g: box(0.22, 0.14, 0.02, 1.05 + s * 0.3, deck + 4.85, -0.77), c: C.lamp }); }
    addEye(ms, [1.05, deck + 5.15, -0.9], 0.16, C, 0);
    const wn = Ly.get('winch', [-1.2, deck + 1.55, 1.1], 'body');
    addCylinder(body.solid, 0.3, 0.3, 0.7, 12, -1.2, deck + 1.72, 1.1, 0, 0, Math.PI / 2, C.metal);
    addRope(Ly, body, 'winch_rope', [-1.2, deck + 1.68, 1.1], 0.58, 0.025, C.dark);
    wn.solid.push({ g: new THREE.TorusGeometry(0.16, 0.05, 5, 12, Math.PI * 1.5).rotateZ(Math.PI * 0.75).translate(-1.2, deck + 0.95, 1.1), c: C.metal });
  }

  /* two-stage rescue boom stowed on a rear cradle */
  const bp = [0, roof + 0.95, 1.4], tip = [0, roof + 0.95, 1.4 - reach];
  put(body, box(1.3, 0.55, 1.0, 0, roof + 0.52, 1.5), C.metal);
  addStrut(body.solid, [-0.5, roof + 0.3, 1.5], [0.5, roof + 0.3, 1.5], 0.1, 0.1, C.metal, 6);
  // The rest cradle stays on the hull deck; a longer boom simply overhangs it at the tail.
  const cradleZ = Math.max(-4.2, 1.4 - reach + 0.4);
  put(body, box(1.1, 0.5, 0.5, 0, roof + 0.62, cradleZ), C.dark);
  for (const s of [-1, 1]) addStrut(body.solid, [s * 0.42, roof + 0.45, cradleZ], [s * 0.42, deck + 1.52, cradleZ], 0.09, 0.09, C.metal, 6);
  addWire(body.solid, [-0.42, roof + 0.2, cradleZ], [0.42, roof + 0.2, cradleZ], C.metal, 0.05, 5);
  const boom = Ly.get('boom', bp, 'body');
  addCylinder(boom.solid, 0.26, 0.26, 0.9, 12, 0, bp[1], bp[2], 0, 0, Math.PI / 2, C.metal);
  addExtrusion(boom.solid, [[bp[2], bp[1] - 0.3], [tip[2] + 0.4, tip[1] - 0.24], [tip[2] + 0.4, tip[1] + 0.24], [bp[2], bp[1] + 0.3]], 0.62, C.paint, [0, 0, 0], -Math.PI / 2, 0.03);
  addHazard(boom.solid, 0.5, 0.18, C.hazard, C.dark, mat(0.33, bp[1], bp[2] - 1.0, Math.PI / 2), 0.03);
  addRam(Ly, body, boom, 'boom_ram', [0.42, roof + 0.3, 1.9], [0.3, bp[1] - 0.22, bp[2] - 1.6], 0.1, C.metal, C.hydraulic);
  const ext = Ly.get('boom_ext', [0, bp[1], bp[2] - 0.6], 'boom');
  addExtrusion(ext.solid, [[bp[2] - 1.1, bp[1] - 0.2], [tip[2] - 0.45, tip[1] - 0.16], [tip[2] - 0.45, tip[1] + 0.16], [bp[2] - 1.1, bp[1] + 0.2]], 0.44, C.paint2, [0, 0, 0], -Math.PI / 2, 0.02);
  addWire(ext.solid, [0, bp[1] + 0.22, bp[2] - 1.2], [0, tip[1] + 0.18, tip[2] - 0.4], C.metal, 0.03, 5);
  const bk = hang(Ly, 'basket', [0, tip[1] - 0.2, tip[2] - 0.5], 'boom_ext');
  if (p.role === 'Ambulance') {
    put(bk, box(0.9, 0.12, 2.0, 0, tip[1] - 0.26, tip[2] - 1.3), C.metal);
    for (const s of [-1, 1]) addWire(bk.solid, [s * 0.42, tip[1] - 0.2, tip[2] - 0.45], [s * 0.42, tip[1] - 0.2, tip[2] - 2.25], C.hazard, 0.035, 5);
    put(bk, box(0.78, 0.14, 1.8, 0, tip[1] - 0.16, tip[2] - 1.3), C.decal);
  } else {
    put(bk, box(1.1, 0.1, 1.0, 0, tip[1] - 0.52, tip[2] - 1.0), C.metal);
    for (const [dx, dz] of [[-0.52, -0.48], [0.52, -0.48], [-0.52, 0.48], [0.52, 0.48]]) addWire(bk.solid, [dx, tip[1] - 0.5, tip[2] - 1.0 + dz], [dx, tip[1] + 0.5, tip[2] - 1.0 + dz], C.hazard, 0.04, 5);
    for (const dy of [0.0, 0.46]) {
      addWire(bk.solid, [-0.52, tip[1] + dy, tip[2] - 1.48], [0.52, tip[1] + dy, tip[2] - 1.48], C.hazard, 0.035, 5);
      addWire(bk.solid, [-0.52, tip[1] + dy, tip[2] - 0.52], [0.52, tip[1] + dy, tip[2] - 0.52], C.hazard, 0.035, 5);
      for (const s of [-1, 1]) addWire(bk.solid, [s * 0.52, tip[1] + dy, tip[2] - 1.48], [s * 0.52, tip[1] + dy, tip[2] - 0.52], C.hazard, 0.035, 5);
    }
    addStrut(bk.solid, [0, tip[1] - 0.2, tip[2] - 0.5], [0, tip[1] - 0.42, tip[2] - 0.8], 0.12, 0.1, C.metal, 6);
  }

  if (p.serviceDetails) {
    const sv = Ly.get('service_panels', [0, deck, 0], 'body');
    for (const s of [-1, 1]) {
      for (const z of [-0.4, -2.6]) {
        put(sv, box(0.07, 0.8, 1.6, s * 1.6, deck + 0.3, z), C.paint2);
        for (const dy of [-0.3, 0.3]) for (const dz of [-0.65, 0.65]) addCylinder(sv.solid, 0.05, 0.05, 0.07, 6, s * 1.64, deck + 0.3 + dy, z + dz, 0, 0, Math.PI / 2, C.metal);
        addWire(sv.solid, [s * 1.66, deck + 0.3, z - 0.2], [s * 1.66, deck + 0.3, z + 0.2], C.metal, 0.03, 5);
      }
    }
    addCylinder(sv.solid, 0.1, 0.1, 0.5, 8, 1.45, deck + 1.05, 0.9, 0, 0, 0, C.paint2);
    addCylinder(sv.solid, 0.05, 0.06, 0.12, 6, 1.45, deck + 1.36, 0.9, 0, 0, 0, C.metal);
    addWire(sv.solid, [-1.5, deck + 1.46, -3.9], [-1.5, deck + 1.46, 0.6], C.metal, 0.035, 5);   // pike pole in its clips
    for (const z of [-3.4, -0.2]) put(sv, box(0.18, 0.14, 0.1, -1.5, deck + 1.52, z), C.dark);
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Rescue walker',
  zones: {
    paint: '#b8372b', paint2: '#8d241c', metal: '#8a8780', dark: '#2b2824', rubber: '#211f1d', hydraulic: '#c8972c', trim: '#f2efe4', hazard: '#e3a21c', decal: '#f7f4ea',
    glass: '#7fa3a0', glow: '#ffd79a', lamp: '#9fd8ff',
  },
  colorways: {
    'Neon Syndicate': { paint: '#14161f', paint2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', hydraulic: '#12d6ff', trim: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { paint: '#f0f4f7', paint2: '#2f6fd6', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', hydraulic: '#7d8a95', trim: '#1d4f9c', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { paint: '#8a3f22', paint2: '#5f3318', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', hydraulic: '#c9a227', trim: '#d8cfae', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { paint: '#8e0f1e', paint2: '#5e0a14', metal: '#b38f40', dark: '#1d1315', rubber: '#141210', hydraulic: '#d9ac3c', trim: '#f3e7c2', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { paint: 'Paint', paint2: 'Second paint', trim: 'Stripe' },
  settings: {
    customText: stencil('RESCUE-2', 'on its sides'),
    role: { type: 'choice', default: 'Fire', label: 'Work', affects: 'geometry', options: ['Fire', 'Ambulance', 'Search'], describe: 'A water gun and a hose reel, a bay with a stretcher, or a mast with lamps and a winch.' },
    boomReach: { type: 'range', default: 6, min: 4, max: 9, step: 0.5, label: 'Boom', affects: 'geometry', describe: 'How long its boom is while it is folded.', unit: 'm' },
    stabilizers: { type: 'choice', default: 'Folded', label: 'Outriggers', affects: 'geometry', options: ['Folded', 'On the ground'], describe: 'Folded to walk, or on their pads while the boom is out.' },
    lightBar: { type: 'toggle', default: true, label: 'Light bar', affects: 'geometry', describe: 'Warning lamps on the roof of its cab.' },
    serviceDetails: SERVICE,
  },
  rig: {
    stride: walks({ legs: CROSSWISE, step: 1.7, lift: 0.4, reach: 3.6, sink: 0.05 }),
    boom: { axis: 'x', range: [0, 70], describe: 'Its boom lifts off its cradle.' },
    boom_ext: { axis: 'z', range: [-4, 0], slide: true, label: 'Boom out', describe: 'The second stage of the boom slides out.' },
    monitor: { axis: 'y', range: [-120, 120], label: 'Water gun', describe: 'Its water gun turns.' },
    monitor_pitch: { axis: 'x', range: [-55, 0], label: 'Water gun up', describe: 'Its water gun aims higher.' },
    hose_reel: { axis: 'x', range: [0, 360], describe: 'The reel lets its hose out.' },
    stretcher: { axis: 'x', range: [-2.1, 0], slide: true, describe: 'The stretcher slides out of its bay.' },
    mast: { axis: 'y', range: [0, 2.4], slide: true, describe: 'The mast with its search lamps goes up.' },
    winch: { axis: 'y', range: [-3.2, 0], slide: true, ropes: ['winch_rope'], describe: 'The hook of the winch goes down.' },
    lightbar: { axis: 'y', range: [0, 360], driver: 'spin', gain: 4, describe: 'The beacon on its light bar turns.' },
    cab_door: { axis: 'y', range: [0, 95], describe: 'The door of its cab opens.' },
  },
  lacks: (p) => [...(p.stabilizers === 'Folded' ? [] : ['stride']), ...(p.lightBar ? [] : ['lightbar']), ...(p.role === 'Fire' ? [] : ['monitor', 'monitor_pitch', 'hose_reel']), ...(p.role === 'Ambulance' ? [] : ['stretcher']), ...(p.role === 'Search' ? [] : ['mast', 'winch'])],
  build,
});
