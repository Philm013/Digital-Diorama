/*
 * A six-legged robot that scuttles under and over what is broken: its left arm welds, clamps or plugs itself in, its right arm
 * holds the piece still.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { BY_THREES, V3, addCylinder, addEye, addGear, addHazard, addHose, addPiston, addRam, addStrut, addWire, box,
  ik2, lettering, mat, mix, put, stencil, walks, robot } from './kit.mjs';

const decal = lettering(0.03);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const K = p.chassisSize, arch = p.legArch;
  const TY = (1.0 + 0.9 * arch) * K, R = (3.1 - 1.1 * arch) * K;

  /* thorax: capsule hull, belly plate, diagnostic server rack, fuel tanks, arc welders */
  body.solid.push({ g: new THREE.CapsuleGeometry(0.75 * K, 1.2 * K, 4, 10).rotateX(Math.PI / 2).scale(1.2, 1, 1).translate(0, TY, 0.2 * K), c: C.armor });
  body.solid.push({ g: new THREE.CapsuleGeometry(0.55 * K, 0.8 * K, 3, 8).rotateX(Math.PI / 2).scale(1.1, 0.8, 1).translate(0, TY - 0.25 * K, 0.2 * K), c: C.dark });
  put(body, box(0.95 * K, 0.5 * K, 0.8 * K, 0, TY + 0.8 * K, 0.4 * K), C.dark);
  for (let j = 0; j < 4; j++) body.glow.push({ g: box(0.7 * K, 0.04 * K, 0.04 * K, 0, TY + 0.68 * K + j * 0.1 * K, 0.81 * K), c: j % 2 ? C.glow : C.lamp });
  for (const s of [-1, 1]) {
    addCylinder(body.solid, 0.36 * K, 0.36 * K, 1.8 * K, 10, s * 0.62 * K, TY + 0.5 * K, -0.55 * K, Math.PI / 2, 0, 0, C.accent);
    body.solid.push({ g: new THREE.SphereGeometry(0.36 * K, 9, 6).translate(s * 0.62 * K, TY + 0.5 * K, -1.45 * K), c: C.accent });
    body.solid.push({ g: new THREE.SphereGeometry(0.36 * K, 9, 6).translate(s * 0.62 * K, TY + 0.5 * K, 0.35 * K), c: C.accent });
    addCylinder(body.solid, 0.065 * K, 0.075 * K, 0.18 * K, 8, s * 0.62 * K, TY + 0.5 * K, -1.87 * K, Math.PI / 2, 0, 0, C.steel);
    body.solid.push({ g: new THREE.TorusGeometry(0.115 * K, 0.024 * K, 5, 10).translate(s * 0.62 * K, TY + 0.5 * K, -1.98 * K), c: C.hazard });
    addWire(body.solid, [s * 0.62 * K - 0.11 * K, TY + 0.5 * K, -1.98 * K], [s * 0.62 * K + 0.11 * K, TY + 0.5 * K, -1.98 * K], C.steel, 0.016 * K, 4);
    for (const dz of [-0.9, -0.2]) addCylinder(body.solid, 0.39 * K, 0.39 * K, 0.1 * K, 10, s * 0.62 * K, TY + 0.5 * K, dz * K, Math.PI / 2, 0, 0, C.steel);
    put(body, box(0.08 * K, 0.5 * K, 1.2 * K, s * 0.93 * K, TY + 0.05 * K, -0.2 * K), C.plate);
    decal(body.solid, 'DANGER: FUEL', 0.13 * K, s * 0.98 * K, TY + 0.05 * K, -0.2 * K, s * Math.PI / 2, C.hazard);
    // arc-welder pods
    put(body, box(0.3 * K, 0.3 * K, 0.5 * K, s * 0.95 * K, TY + 0.0, 0.85 * K), C.dark);
    body.solid.push({ g: new THREE.ConeGeometry(0.08 * K, 0.35 * K, 6).rotateZ(-s * Math.PI / 2).translate(s * 1.25 * K, TY, 0.85 * K), c: C.steel });
    body.glow.push({ g: new THREE.SphereGeometry(0.06 * K, 6, 5).translate(s * 1.45 * K, TY, 0.85 * K), c: C.glow });
    addHose(body.solid, [[s * 0.62 * K, TY + 0.85 * K, -0.4 * K], [s * 0.85 * K, TY + 0.6 * K, 0.2 * K], [s * 0.95 * K, TY + 0.1 * K, 0.7 * K]], C.dark, 0.035 * K, 10);
  }
  decal(body.solid, p.customText, 0.28 * K, 0, TY + 1.065 * K, 0.4 * K, 0, C.decal, -Math.PI / 2);
  put(body, box(0.8 * K, 0.3 * K, 0.09 * K, 0, TY + 0.3 * K, -1.5 * K), C.dark);
  for (const s of [-1, 1]) addWire(body.solid, [s * 0.3 * K, TY + 0.3 * K, -1.5 * K], [s * 0.52 * K, TY + 0.3 * K, -1.0 * K], C.steel, 0.026 * K, 5);
  addHazard(body.solid, 0.7 * K, 0.22 * K, C.hazard, C.dark, mat(0, TY + 0.3 * K, -1.56 * K, Math.PI));

  /* coolant vents (flap bone) over a glowing radiator core */
  const hz = -0.35 * K, ventY = TY + 0.88 * K;
  body.glow.push({ g: box(0.7 * K, 0.03 * K, 0.45 * K, 0, ventY - 0.03 * K, hz - 0.25 * K - 0.5 * K), c: C.lamp });
  const vents = Ly.get('vents', [0, ventY, hz - 0.5 * K], 'body');
  for (const x of [-0.25, 0, 0.25]) put(vents, box(0.2 * K, 0.03 * K, 0.42 * K, x * K, ventY, hz - 0.5 * K - 0.21 * K), C.steel);

  /* Only the emitter pulses; the lens and mechanical housing keep their physical dimensions. */
  const sp = [0, TY + 0.3 * K, 1.25 * K], housing = Ly.get('sensor_housing', sp, 'body');
  put(body, box(0.9 * K, 0.4 * K, 0.35 * K, 0, sp[1], sp[2] - 0.12 * K), C.dark);
  addEye(housing, [0, sp[1], sp[2] + 0.1 * K], 0.17 * K, C, 0);
  addEye(housing, [-0.3 * K, sp[1] + 0.04 * K, sp[2] + 0.06 * K], 0.1 * K, C, -0.3);
  addEye(housing, [0.3 * K, sp[1] + 0.04 * K, sp[2] + 0.06 * K], 0.1 * K, C, 0.3);
  const sens = housing;
  sens.glow.push(housing.glow.shift());
  addWire(body.solid, [0.4 * K, TY + 0.7 * K, -0.2 * K], [0.6 * K, TY + 1.9 * K, -0.7 * K], C.dark, 0.02 * K, 5);
  body.glow.push({ g: new THREE.SphereGeometry(0.05 * K, 6, 5).translate(0.6 * K, TY + 1.92 * K, -0.7 * K), c: C.lamp });

  /* six legs: coxa -> femur (up and out) -> tibia (down to a pointed foot) */
  for (const [k, deg] of [['fr', 35], ['mr', 90], ['br', 145], ['fl', -35], ['ml', -90], ['bl', -145]]) {
    const a = (deg * Math.PI) / 180, sn = Math.sin(a), cs = Math.cos(a);
    const H = [sn * 0.85 * K, TY - 0.1 * K, cs * 1.1 * K], F = [sn * R, 0.06, cs * R * 1.12];
    const d = V3(H).distanceTo(V3(F)), l = d * 0.72 + 0.2 * K, Kn = ik2(H, F, l, l, [sn * 0.4, 1, cs * 0.4]);
    const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, F, 'knee_' + k);
    put(leg, new THREE.SphereGeometry(0.24 * K, 8, 6).translate(H[0], H[1], H[2]), C.steel);
    addGear(leg.solid, [H[0] + sn * 0.2 * K, H[1], H[2] + cs * 0.2 * K], 0.2 * K, 0.05 * K, 8, C.hydraulic, 'y');
    addStrut(leg.solid, H, Kn, 0.14 * K, 0.11 * K, C.armor, 6);
    addStrut(leg.solid, mix(H, Kn, 0.15, [0, 0.07 * K, 0]), mix(H, Kn, 0.8, [0, 0.07 * K, 0]), 0.1 * K, 0.08 * K, C.plate, 5);
    put(knee, new THREE.SphereGeometry(0.18 * K, 8, 6).translate(Kn[0], Kn[1], Kn[2]), C.steel);
    addStrut(knee.solid, Kn, F, 0.1 * K, 0.04 * K, C.dark, 6);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.3, [0, 0.2 * K, 0]), mix(Kn, F, 0.2, [sn * 0.12 * K, 0, cs * 0.12 * K]), 0.04 * K, C.steel, C.hydraulic);
    put(foot, new THREE.ConeGeometry(0.07 * K, 0.18 * K, 5).rotateX(Math.PI).translate(F[0], F[1] + 0.05, F[2]), C.steel);
  }

  /* manipulator arms */
  for (const s of [-1, 1]) {
    const nm = s < 0 ? 'l' : 'r', B = [s * 0.55 * K, TY + 0.05 * K, 1.3 * K];
    const E = [B[0] + s * 0.4 * K, B[1] + 0.65 * K, B[2] + 1.0 * K], W = [E[0] + s * 0.08 * K, E[1] - 0.2 * K, E[2] + 1.5 * K];
    const arm = Ly.get('arm_' + nm, B, 'body'), fore = Ly.get('forearm_' + nm, E, 'arm_' + nm);
    arm.solid.push({ g: new THREE.SphereGeometry(0.17 * K, 8, 6).translate(B[0], B[1], B[2]), c: C.steel });
    addStrut(arm.solid, B, E, 0.1 * K, 0.08 * K, C.armor, 6);
    addPiston(arm.solid, mix(B, E, 0.1, [-s * 0.14 * K, -0.05 * K, 0]), mix(B, E, 0.9, [-s * 0.1 * K, 0.1 * K, 0]), 0.04 * K, C.steel, C.hydraulic);
    fore.solid.push({ g: new THREE.SphereGeometry(0.13 * K, 8, 6).translate(E[0], E[1], E[2]), c: C.steel });
    addStrut(fore.solid, E, W, 0.085 * K, 0.06 * K, C.armor, 6);
    addGear(fore.solid, [E[0] + s * 0.14 * K, E[1], E[2]], 0.12 * K, 0.04 * K, 8, C.hydraulic, 'x');
    if (s < 0) {
      const tl = p.toolLoadout;
      if (tl === 'Welding torch') {
        const t0 = [W[0], W[1] - 0.05 * K, W[2] + 0.5 * K], t1 = [W[0], W[1] - 0.1 * K, W[2] + 0.9 * K];
        addStrut(fore.solid, W, t0, 0.06 * K, 0.05 * K, C.dark, 6);
        addStrut(fore.solid, t0, t1, 0.05 * K, 0.035 * K, C.steel, 6);
        fore.solid.push({ g: new THREE.CylinderGeometry(0.075 * K, 0.075 * K, 0.18 * K, 8).rotateX(Math.PI / 2).translate(W[0], W[1] - 0.04 * K, W[2] + 0.35 * K), c: C.hazard });
        fore.glow.push({ g: new THREE.ConeGeometry(0.05 * K, 0.4 * K, 6).rotateX(Math.PI / 2).translate(t1[0], t1[1], t1[2] + 0.2 * K), c: C.glow });
        fore.glow.push({ g: new THREE.SphereGeometry(0.04 * K, 6, 5).translate(t1[0], t1[1], t1[2] + 0.42 * K), c: C.decal });
                addHose(fore.solid, [[W[0] - 0.05 * K, W[1] + 0.05 * K, W[2] + 0.1 * K], [W[0] - 0.3 * K, W[1] + 0.5 * K, W[2] - 0.8 * K], [E[0] - 0.5 * K, E[1] + 0.3 * K, E[2] - 0.8 * K]], C.hydraulic, 0.03 * K, 10);
      } else if (tl === 'Clamp') {
        put(fore, box(0.4 * K, 0.3 * K, 0.3 * K, W[0], W[1], W[2] + 0.1 * K), C.dark);
        for (const q of [-1, 1]) {
          put(fore, box(0.06 * K, 0.34 * K, 0.7 * K, W[0] + q * 0.28 * K, W[1], W[2] + 0.55 * K), C.hazard);
          put(fore, box(0.1 * K, 0.34 * K, 0.1 * K, W[0] + q * 0.22 * K, W[1], W[2] + 0.92 * K), C.steel);
        }
        addPiston(fore.solid, [W[0] - 0.2 * K, W[1] + 0.2 * K, W[2]], [W[0] + 0.2 * K, W[1] + 0.2 * K, W[2] + 0.4 * K], 0.03 * K, C.steel, C.hydraulic);
      } else {
        put(fore, box(0.2 * K, 0.2 * K, 0.3 * K, W[0], W[1], W[2] + 0.1 * K), C.dark);
        for (const [ox, oy] of [[-0.07, 0.05], [0.07, 0.05], [0, -0.07]]) {
          addStrut(fore.solid, [W[0] + ox * K, W[1] + oy * K, W[2] + 0.2 * K], [W[0] + ox * 1.6 * K, W[1] + oy * 1.6 * K, W[2] + 1.0 * K], 0.035 * K, 0.008 * K, C.steel, 5);
          fore.glow.push({ g: new THREE.SphereGeometry(0.03 * K, 6, 5).translate(W[0] + ox * 1.6 * K, W[1] + oy * 1.6 * K, W[2] + 1.0 * K), c: C.glow });
        }
        addHose(fore.solid, [[W[0], W[1] + 0.1 * K, W[2] + 0.1 * K], [W[0] - 0.3 * K, W[1] + 0.5 * K, W[2] - 0.7 * K], [E[0] - 0.5 * K, E[1] + 0.3 * K, E[2] - 0.8 * K]], C.glow, 0.02 * K, 10);
      }
    } else {
      // grabbing pincer: two articulated fingers
      put(fore, box(0.3 * K, 0.26 * K, 0.4 * K, W[0], W[1], W[2] + 0.15 * K), C.dark);
      for (const [pn, sg] of [['pincer_a', 1], ['pincer_b', -1]]) {
        const f = Ly.get(pn, [W[0] + sg * 0.1 * K, W[1], W[2] + 0.3 * K], 'forearm_r');
        const b0 = [W[0] + sg * 0.1 * K, W[1], W[2] + 0.3 * K], b1 = [W[0] + sg * 0.2 * K, W[1], W[2] + 0.8 * K], b2 = [W[0] + sg * 0.04 * K, W[1], W[2] + 1.2 * K];
        addStrut(f.solid, b0, b1, 0.045 * K, 0.035 * K, C.steel, 5); addStrut(f.solid, b1, b2, 0.035 * K, 0.01 * K, C.hazard, 5);
        f.solid.push({ g: new THREE.SphereGeometry(0.055 * K, 6, 5).translate(b0[0], b0[1], b0[2]), c: C.dark });
      }
    }
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Repair spider',
  zones: {
    armor: '#b8a072', plate: '#8d7850', accent: '#6a5638', steel: '#8a8780', dark: '#2b2824', hydraulic: '#6a4f2e', hazard: '#e3a21c', decal: '#efe6cf', glass: '#7fa3a0',
    glow: '#ff9a2e', lamp: '#ff8a00',
  },
  colorways: {
    'Neon Syndicate': { armor: '#101118', plate: '#1d2030', accent: '#ff1fb4', steel: '#3a4156', dark: '#08090d', hydraulic: '#12d6ff', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { armor: '#eef2f6', plate: '#d3dce4', accent: '#2f6fd6', steel: '#98a4ae', dark: '#39424b', hydraulic: '#7d8a95', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { armor: '#8a3f22', plate: '#5f6340', accent: '#a3a39a', steel: '#5a544b', dark: '#1c1814', hydraulic: '#2d2320', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { armor: '#8e0f1e', plate: '#6b0a16', accent: '#d9ac3c', steel: '#b38f40', dark: '#1d1315', hydraulic: '#c99a3b', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { armor: 'Armour', plate: 'Plates', accent: 'Tanks' },
  settings: {
    customText: stencil('R-9', 'on its back'),
    toolLoadout: { type: 'choice', default: 'Welding torch', label: 'Left arm', affects: 'geometry', options: ['Welding torch', 'Clamp', 'Plugs'], describe: 'What its left arm works with; the right one has fingers.' },
    legArch: { type: 'range', default: 0.3, min: 0, max: 1, step: 0.1, label: 'Legs', affects: 'geometry', describe: 'From low and sprawled (0) to high on its toes (1).' },
    chassisSize: { type: 'range', default: 1, min: 0.7, max: 1.5, step: 0.1, label: 'Size', affects: 'geometry', describe: 'How large it is: at 1 its legs span 6 m.' },
  },
  rig: {
    stride: walks({ legs: BY_THREES, step: 1.1, lift: 0.4, reach: 2.9, sink: 0.03 }),
    arm_l: { axis: 'x', range: [-35, 25], label: 'Left arm', describe: 'Its left arm goes up (less) or down.' },
    forearm_l: { axis: 'x', range: [-30, 30], label: 'Left forearm', describe: 'Its left forearm goes up (less) or down.' },
    arm_r: { axis: 'x', range: [-25, 15], label: 'Right arm', describe: 'Its right arm goes up (less) or down.' },
    forearm_r: { axis: 'x', range: [-20, 25], label: 'Right forearm', describe: 'Its right forearm goes up (less) or down.' },
    fingers: { axis: 'y', range: [0, 30], nodes: ['pincer_a', 'pincer_b'], ratio: { pincer_b: -1 }, describe: 'The fingers of its right hand open.' },
    vents: { axis: 'x', range: [0, 70], describe: 'The flaps on its back let its heat out.' },
  },
  build,
});
