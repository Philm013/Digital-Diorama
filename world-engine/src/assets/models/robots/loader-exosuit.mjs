/*
 * A suit one puts on to carry what no one could: its arms end in forks, clamps or welding torches, and a cage round its
 * driver keeps falling things off.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { ON_TWO, TAU, addCylinder, addExtrusion, addGear, addHazard, addHose, addPiston, addRam, addStrut, addWire,
  box, ik2, lettering, mat, mix, put, stencil, walks, robot } from './kit.mjs';

export const mounts = { forks: { at: [0, 1.2, 1.9], describe: 'Cargo rests on the fork tines here (forklift arm type)' } };
const decal = lettering(0.02);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const cage = p.rollcage;

  /* pelvis + short digitigrade legs with yellow shock absorbers */
  put(body, box(1.2, 0.35, 0.75, 0, 1.32, 0), C.dark);
  put(body, box(0.9, 0.2, 0.8, 0, 1.12, 0), C.plate);
  for (const s of [-1, 1]) {
    const H = [s * 0.46, 1.25, 0], F = [s * 0.52, 0.15, 0.1], Hk = [F[0], F[1] + 0.55, F[2] - 0.3], Kn = ik2(H, Hk, 0.7, 0.72, [0, 0, 1]);
    const k = s < 0 ? 'l' : 'r', leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, Hk, 'knee_' + k);
    put(leg, new THREE.SphereGeometry(0.2, 8, 6).translate(H[0], H[1], H[2]), C.steel);
    addGear(leg.solid, [H[0] + s * 0.18, H[1], H[2]], 0.17, 0.04, 9, C.hydraulic, 'x');
    addStrut(leg.solid, H, Kn, 0.13, 0.11, C.armor, 7);
    put(knee, new THREE.SphereGeometry(0.16, 8, 6).translate(Kn[0], Kn[1], Kn[2]), C.steel);
    addStrut(knee.solid, Kn, Hk, 0.11, 0.09, C.armor, 6);
    put(foot, new THREE.SphereGeometry(0.11, 8, 6).translate(Hk[0], Hk[1], Hk[2]), C.steel);
    addStrut(foot.solid, Hk, F, 0.07, 0.08, C.dark, 6);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.25, [s * 0.16, 0, -0.14]), mix(Kn, Hk, 0.5, [s * 0.16, 0, -0.12]), 0.05, C.yellow, C.steel);
    addHose(leg.solid, [mix(H, Kn, 0.1, [s * 0.2, 0, -0.1]), mix(H, Kn, 0.8, [s * 0.25, 0, -0.08]), mix(Kn, Hk, 0.04, [s * 0.18, 0, -0.08])], C.dark, 0.02, 8);
    addExtrusion(foot.solid, [[-0.35, -0.15], [0.55, -0.15], [0.72, -0.05], [0.4, 0.1], [-0.3, 0.12]], 0.5, C.armor, F, -Math.PI / 2, 0.015);
    put(foot, box(0.5, 0.04, 0.18, F[0], F[1] + 0.12, F[2] + 0.45), C.hazard);
  }

  /* spine + power pack + console */
  for (const s of [-1, 1]) addStrut(body.solid, [s * 0.3, 1.35, -0.2], [s * 0.34, 2.55, -0.35], 0.06, 0.05, C.yellow, 6);
  put(body, box(1.0, 1.1, 0.5, 0, 1.95, -0.62), C.armor);
  put(body, box(0.7, 0.4, 0.2, 0, 2.7, -0.55), C.plate);
  addCylinder(body.solid, 0.1, 0.12, 0.6, 8, 0.38, 2.7, -0.75, 0, 0, 0, C.dark);
  addCylinder(body.solid, 0.13, 0.1, 0.12, 8, 0.38, 3.03, -0.75, 0, 0, 0, C.dark);
  for (let j = 0; j < 3; j++) body.glow.push({ g: box(0.6, 0.04, 0.03, 0, 1.55 + j * 0.15, -0.88), c: C.lamp });
  decal(body.solid, p.customText, 0.28, 0, 2.3, -0.885, Math.PI, C.decal);
  decal(body.solid, 'CAUTION: LIFT', 0.09, 0, 1.45, -0.885, Math.PI, C.hazard);
  put(body, box(0.9, 0.35, 0.3, 0, 1.55, 0.5), C.dark);
  body.glow.push({ g: box(0.4, 0.12, 0.02, 0, 1.58, 0.665), c: C.glow });
  body.glow.push({ g: box(0.18, 0.12, 0.02, -0.28, 1.58, 0.665), c: C.lamp });
  put(body, box(1.0, 0.1, 0.9, 0, 1.2, 0.0), C.dark);   // standing deck

  /* operator (1.75 m) for scale */
  body.solid.push({ g: new THREE.CapsuleGeometry(0.2, 0.55, 3, 8).translate(0, 2.05, 0.05), c: C.decal });
  body.solid.push({ g: new THREE.SphereGeometry(0.15, 8, 6).translate(0, 2.65, 0.07), c: C.hazard });
  body.glass.push({ g: new THREE.SphereGeometry(0.155, 8, 5, 0, TAU, Math.PI * 0.32, Math.PI * 0.25).translate(0, 2.65, 0.07), c: C.glass });
  addStrut(body.solid, [0, 1.3, 0.05], [0, 1.75, 0.05], 0.14, 0.17, C.dark, 6);
  for (const s of [-1, 1]) addStrut(body.solid, [s * 0.24, 2.3, 0.03], [s * 0.34, 1.78, 0.38], 0.06, 0.05, C.decal, 5);

  /* roll-cage: posts + rings always; bars, glazing, roof plate and side armour scale with `rollcage` */
  const cx = 0.72, z0 = -0.6, z1 = 0.62, y0 = 1.25, y1 = 3.0;
  for (const sx of [-1, 1]) for (const z of [z0, z1]) addStrut(body.solid, [sx * cx, y0, z], [sx * cx, y1, z], 0.05, 0.05, C.yellow, 6);
  for (const y of [y1, y0 + 0.05]) {
    for (const sx of [-1, 1]) addWire(body.solid, [sx * cx, y, z0], [sx * cx, y, z1], C.yellow, 0.05, 6);
    for (const z of [z0, z1]) addWire(body.solid, [-cx, y, z], [cx, y, z], C.yellow, 0.05, 6);
  }
  const bars = 1 + Math.round(cage * 4);
  for (let b = 1; b <= bars; b++) {
    const y = y0 + ((y1 - y0) * b) / (bars + 1);
    for (const sx of [-1, 1]) addWire(body.solid, [sx * cx, y, z0], [sx * cx, y, z1], C.yellow, 0.035, 5);
    addWire(body.solid, [-cx, y, z1], [cx, y, z1], C.yellow, 0.035, 5);
  }
  for (const sx of [-1, 1]) addWire(body.solid, [sx * cx, y0 + 0.05, z0], [sx * cx, y1, z1], C.yellow, 0.03, 5);
  addHazard(body.solid, 1.3, 0.12, C.hazard, C.dark, mat(0, y1 + 0.02, z1 + 0.02, 0, 0));
  if (cage > 0.45) {
    body.glass.push({ g: box(2 * cx - 0.1, y1 - y0 - 0.5, 0.03, 0, (y0 + y1) / 2 + 0.1, z1 + 0.01), c: C.glass });
    for (const sx of [-1, 1]) body.glass.push({ g: box(0.03, y1 - y0 - 0.5, z1 - z0 - 0.1, sx * (cx + 0.01), (y0 + y1) / 2 + 0.1, (z0 + z1) / 2), c: C.glass });
  }
  if (cage > 0.7) put(body, box(2 * cx + 0.1, 0.08, z1 - z0 + 0.1, 0, y1 + 0.06, (z0 + z1) / 2), C.armor);
  if (cage > 0.9) for (const sx of [-1, 1]) put(body, box(0.05, 0.5, z1 - z0, sx * (cx + 0.02), y0 + 0.4, (z0 + z1) / 2), C.plate);
  body.glow.push({ g: box(0.5, 0.1, 0.025, 0, y1 - 0.15, z1 + 0.095), c: C.lamp });
  put(body, box(0.6, 0.18, 0.12, 0, y1 - 0.15, z1 + 0.02), C.dark);

  /* amber roof beacon + joysticks (animated bones) */
  const bc = Ly.get('beacon', [0.0, y1 + 0.2, z0 + 0.1], 'body');
  addCylinder(bc.solid, 0.14, 0.16, 0.1, 8, 0, y1 + 0.2, z0 + 0.1, 0, 0, 0, C.dark);
  bc.glass.push({ g: new THREE.SphereGeometry(0.13, 8, 6, 0, TAU, 0, Math.PI / 2).translate(0, y1 + 0.25, z0 + 0.1), c: C.lamp });
  bc.glow.push({ g: box(0.16, 0.08, 0.04, 0.0, y1 + 0.3, z0 + 0.1 + 0.05), c: C.lamp });
  put(bc, box(0.03, 0.08, 0.2, 0.05, y1 + 0.28, z0 + 0.1), C.steel);
  for (const [nm, s] of [['joystick_l', -1], ['joystick_r', 1]]) {
    const js = Ly.get(nm, [s * 0.3, 1.72, 0.52], 'body');
    addStrut(js.solid, [s * 0.3, 1.72, 0.52], [s * 0.3, 2.0, 0.5], 0.025, 0.02, C.steel, 5);
    js.solid.push({ g: new THREE.SphereGeometry(0.05, 6, 5).translate(s * 0.3, 2.03, 0.5), c: C.dark });
    js.glow.push({ g: new THREE.SphereGeometry(0.014, 5, 4).translate(s * 0.3, 2.09, 0.5), c: C.glow });
  }

  /* lifting arms: shoulder -> elbow -> wrist, hydraulic ram, end effector by armType */
  for (const [nm, s] of [['lift_arm_l', -1], ['lift_arm_r', 1]]) {
    const Sh = [s * 0.92, 2.3, 0.1], E = [s * 1.0, 1.65, 0.75], W = [s * 0.82, 1.12, 1.2];
    const arm = Ly.get(nm, Sh, 'body');
    arm.solid.push({ g: new THREE.SphereGeometry(0.2, 8, 6).translate(Sh[0], Sh[1], Sh[2]), c: C.steel });
    addGear(arm.solid, [Sh[0] + s * 0.18, Sh[1], Sh[2]], 0.17, 0.04, 9, C.hydraulic, 'x');
    addStrut(arm.solid, Sh, E, 0.12, 0.1, C.yellow, 7);
    arm.solid.push({ g: new THREE.SphereGeometry(0.15, 8, 6).translate(E[0], E[1], E[2]), c: C.steel });
    addStrut(arm.solid, E, W, 0.11, 0.09, C.yellow, 7);
    addRam(Ly, body, arm, `${nm}_ram`, [s * 0.9, 2.2, -0.35], mix(E, W, 0.3, [s * 0.1, 0.12, 0]), 0.055, C.yellow, C.steel);
    addHose(arm.solid, [[s * 0.9, 2.1, -0.4], [s * 1.15, 1.9, 0.2], mix(E, W, 0.4, [s * 0.15, 0.1, 0])], C.dark, 0.022, 10);
    arm.solid.push({ g: new THREE.SphereGeometry(0.11, 8, 6).translate(W[0], W[1], W[2]), c: C.steel });
    if (p.armType === 'Forks') {
      const tx = s * 0.32;                                                           // tines sit close together so a slim round load can rest across both
      put(arm, box(0.12, 0.5, 0.22, W[0], W[1] - 0.12, W[2] + 0.08), C.dark);
      put(arm, box(Math.abs(W[0]) - 0.32 + 0.1, 0.09, 0.12, s * (0.32 + (Math.abs(W[0]) - 0.32) / 2), W[1] - 0.3, W[2] + 0.08), C.steel);
      put(arm, box(0.16, 0.09, 2.0, tx, W[1] - 0.3, W[2] + 1.0), C.steel);
      if (p.loadSaddles) for (const z of [2.3, 2.9]) {
        arm.solid.push({ g: new THREE.TorusGeometry(0.395, 0.02, 5, 10, Math.PI / 2).rotateZ(s < 0 ? Math.PI : Math.PI * 1.5).translate(0, 1.25, z), c: C.dark });
        addStrut(arm.solid, [tx, W[1] - 0.255, z], [tx, 1.015, z], 0.035, 0.035, C.steel, 6);
      }
      addHazard(arm.solid, 0.12, 0.45, C.hazard, C.dark, mat(tx, W[1] - 0.249, W[2] + 1.7, 0, -Math.PI / 2), 0.012);
      arm.solid.push({ g: new THREE.ConeGeometry(0.08, 0.25, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).translate(tx, W[1] - 0.3, W[2] + 2.12), c: C.steel });
    } else if (p.armType === 'Clamps') {
      put(arm, box(0.3, 0.3, 0.3, W[0], W[1], W[2] + 0.15), C.dark);
      for (const q of [-1, 1]) {
        put(arm, box(0.07, 0.45, 0.95, W[0] + q * 0.26, W[1] - 0.1, W[2] + 0.65), C.hazard);
        put(arm, box(0.1, 0.5, 0.1, W[0] + q * 0.24, W[1] - 0.1, W[2] + 1.08), C.steel);
      }
      addPiston(arm.solid, [W[0] - 0.2, W[1] + 0.15, W[2] + 0.1], [W[0] + 0.2, W[1] + 0.15, W[2] + 0.5], 0.03, C.yellow, C.steel);
    } else {
      addStrut(arm.solid, W, [W[0], W[1] - 0.1, W[2] + 0.9], 0.07, 0.05, C.dark, 6);
      addCylinder(arm.solid, 0.1, 0.1, 0.35, 8, W[0], W[1] + 0.18, W[2] + 0.2, Math.PI / 2, 0, 0, C.hazard);
      arm.glow.push({ g: new THREE.ConeGeometry(0.045, 0.32, 6).rotateX(Math.PI / 2).translate(W[0], W[1] - 0.1, W[2] + 1.06), c: C.glow });
      arm.glow.push({ g: new THREE.SphereGeometry(0.035, 6, 5).translate(W[0], W[1] - 0.1, W[2] + 1.24), c: C.decal });
    }
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Loader suit',
  zones: {
    armor: '#b8a072', plate: '#8d7850', steel: '#8a8780', dark: '#2b2824', hydraulic: '#6a4f2e', yellow: '#e0a800', hazard: '#e3a21c', decal: '#efe6cf', glass: '#7fa3a0',
    glow: '#ff9a2e', lamp: '#ff8a00',
  },
  colorways: {
    'Neon Syndicate': { armor: '#101118', plate: '#1d2030', steel: '#3a4156', dark: '#08090d', hydraulic: '#12d6ff', yellow: '#f2e100', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { armor: '#eef2f6', plate: '#d3dce4', steel: '#98a4ae', dark: '#39424b', hydraulic: '#7d8a95', yellow: '#ffd400', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { armor: '#8a3f22', plate: '#5f6340', steel: '#5a544b', dark: '#1c1814', hydraulic: '#2d2320', yellow: '#c9a227', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { armor: '#8e0f1e', plate: '#6b0a16', steel: '#b38f40', dark: '#1d1315', hydraulic: '#c99a3b', yellow: '#d9ac3c', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { armor: 'Armour', yellow: 'Arms and cage' },
  settings: {
    customText: stencil('L-21', 'on its power pack'),
    armType: { type: 'choice', default: 'Forks', label: 'Arms', affects: 'geometry', options: ['Forks', 'Clamps', 'Welding torches'], describe: 'What its arms end in.' },
    rollcage: { type: 'range', default: 0.3, min: 0, max: 1, step: 0.1, label: 'Cage', affects: 'geometry', describe: 'From a few bars (0) to a closed cab with glass and side plates (1).' },
    loadSaddles: { type: 'toggle', default: true, label: 'Cradles', affects: 'geometry', describe: 'Curved rests on its forks for drums and pipes.', when: (p) => p.armType === 'Forks' },
  },
  rig: {
    stride: walks({ legs: ON_TWO, step: 0.62, lift: 0.13, reach: 0.55, sink: 0.03, sway: 0.09 }),
    arms: { axis: 'x', range: [-55, 0], nodes: ['lift_arm_l', 'lift_arm_r'], describe: 'Its arms lift their load.' },
    joysticks: { axis: 'x', range: [-25, 25], nodes: ['joystick_l', 'joystick_r'], describe: 'The levers its driver holds.' },
    beacon: { axis: 'y', range: [0, 360], driver: 'spin', gain: 4, describe: 'The beacon on its roof turns.' },
  },
  build,
});
