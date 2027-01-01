/*
 * A lean robot of 9 m on ostrich legs, with a cluster of lenses for a head, two jets on its back and a long rifle on its right
 * arm.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { ON_TWO, TAU, V3, addCylinder, addExtrusion, addEye, addGear, addHardpoint, addHazard, addHose, addPiston,
  addRam, addStrut, addWire, box, decal, ik2, mat, mix, put, sides, stencil, walks, robot } from './kit.mjs';

/** a plate of armour with four sides that lies along a limb, `wide` and `deep` times as thick as it is round */
function addBlade(list, p1, p2, r1, r2, hex, wide, deep) {
  const a = V3(p1), b = V3(p2), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r1, d.length(), 4).scale(wide, 1, deep);
  list.push({ g: g.applyMatrix4(new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))), c: hex });
}

function build(p, C, Ly) {
  const body = Ly.get('body');
  const cr = p.crouch, cam = p.chassisCamber;
  const hipY = 5.6 - 2.2 * cr, fz = 0.3 + 0.6 * cr;

  /* spine frame: lean angle from camber; P(t,u,x) = point t metres up the spine, u metres forward of it */
  const th = 0.1 + cam * 0.75, dn = [0, Math.cos(th), Math.sin(th)], fw = [0, -Math.sin(th), Math.cos(th)];
  const C0 = [0, hipY + 0.35, -0.1];
  const P = (t, u, x = 0) => [x, C0[1] + dn[1] * t + fw[1] * u, C0[2] + dn[2] * t + fw[2] * u];

  /* pelvis + skeletal legs (ostrich: short thigh, long digitigrade shin + metatarsus) */
  body.solid.push({ g: new THREE.CapsuleGeometry(0.34, 1.1, 3, 8).rotateZ(Math.PI / 2).translate(0, hipY + 0.05, 0), c: C.armor });
  for (const s of [-1, 1]) {
    const H = [s * 0.95, hipY, 0], F = [s * 0.62, 0.45, fz], Hk = [F[0], F[1] + 1.55, F[2] - 1.05];
    const Kn = ik2(H, Hk, 2.3, 3.0, [0, 0, 1]);
    const k = s < 0 ? 'l' : 'r', leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, Hk, 'knee_' + k);
    put(leg, new THREE.SphereGeometry(0.4, 8, 6).translate(H[0], H[1], H[2]), C.steel);
    addStrut(leg.solid, H, Kn, 0.22, 0.17, C.dark, 7);
    addBlade(leg.solid, mix(H, Kn, 0.05, [0, 0.05, 0.12]), mix(H, Kn, 0.95, [0, 0, 0.1]), 0.32, 0.24, C.armor, 0.45, 2.3);
    put(knee, new THREE.SphereGeometry(0.3, 8, 6).translate(Kn[0], Kn[1], Kn[2]), C.steel);
    addGear(knee.solid, [Kn[0] + s * 0.28, Kn[1], Kn[2]], 0.28, 0.07, 9, C.hydraulic, 'x');
    addStrut(knee.solid, Kn, Hk, 0.17, 0.14, C.dark, 7);
    addBlade(knee.solid, mix(Kn, Hk, 0.08, [0, 0, 0.1]), mix(Kn, Hk, 0.95, [0, 0, 0.08]), 0.26, 0.2, C.armor, 0.4, 2.6);
    put(foot, new THREE.SphereGeometry(0.26, 8, 6).translate(Hk[0], Hk[1], Hk[2]), C.steel);
    addStrut(foot.solid, Hk, F, 0.12, 0.14, C.steel, 6);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.25, [s * 0.22, 0, -0.3]), mix(Kn, Hk, 0.35, [s * 0.22, 0, -0.3]), 0.07, C.steel, C.hydraulic);
    addRam(Ly, knee, foot, `heel_${k}`, mix(Kn, Hk, 0.6, [s * 0.2, 0, -0.18]), mix(Hk, F, 0.8, [s * 0.18, 0, -0.2]), 0.055, C.steel, C.hydraulic);
    addHose(leg.solid, [mix(H, Kn, 0, [s * 0.3, 0, -0.4]), mix(H, Kn, 0.6, [s * 0.36, 0, -0.32]), mix(Kn, Hk, 0.03, [s * 0.3, 0, -0.15])], C.dark, 0.035, 10);
    addExtrusion(foot.solid, [[-0.5, -0.45], [1.1, -0.45], [1.45, -0.28], [0.9, 0.05], [-0.4, 0.1]], 0.5, C.armor, F, -Math.PI / 2, 0.02);
    for (const j of [-1, 1]) put(foot, new THREE.ConeGeometry(0.07, 0.8, 5).rotateX(Math.PI / 2 + 0.25).translate(F[0] + j * 0.17, F[1] - 0.4, F[2] + 1.45), C.steel);
    put(foot, new THREE.ConeGeometry(0.09, 0.5, 5).rotateX(-Math.PI / 2).translate(F[0], F[1] - 0.35, F[2] - 0.75), C.steel);
    addHazard(foot.solid, 0.4, 0.22, C.hazard, C.dark, mat(F[0], F[1] + 0.12, F[2] + 0.5, 0, -Math.PI / 2));
  }

  /* skeletal spine truss + aerodynamic chest capsule */
  for (const s of [-1, 1]) {
    addStrut(body.solid, [s * 0.5, hipY + 0.2, -0.2], P(2.3, -0.3, s * 0.45), 0.07, 0.07, C.steel, 6);
    addWire(body.solid, [s * 0.5, hipY + 0.2, -0.2], P(1.2, -0.3, -s * 0.45), C.dark, 0.035, 5);
    addPiston(body.solid, [s * 0.4, hipY + 0.1, 0.4], P(1.7, 0.45, s * 0.38), 0.07, C.steel, C.hydraulic);
  }
  body.solid.push({ g: new THREE.CapsuleGeometry(0.8, 1.9, 4, 10).scale(1.1, 1, 0.95).rotateX(th).translate(...P(1.75, 0)), c: C.armor });
  body.solid.push({ g: new THREE.CapsuleGeometry(0.58, 1.1, 3, 8).scale(1.0, 1, 0.8).rotateX(th).translate(...P(1.85, 0.55)), c: C.plate });
  put(body, box(1.3, 0.1, 0.9, 0, hipY + 0.55, 0.2), C.dark);
  for (let j = 0; j < 3; j++) body.glow.push({ g: box(0.7, 0.04, 0.04, 0, P(1.4 + j * 0.18, 0.8)[1], P(1.4 + j * 0.18, 0.8)[2] + 0.02), c: C.lamp });
  decal(body.solid, 'SCOUT', 0.16, 0.93, P(1.2, 0.2)[1], P(1.2, 0.2)[2], Math.PI / 2, C.decal);

  /* head: asymmetrical sensor cluster (head sweeps, lens wheel spins) */
  const N = P(3.55, 0.5 + 0.5 * cam), headTop = [[-0.6, -0.4], [0.6, -0.4], [0.85, 0], [0.3, 0.45], [-0.6, 0.35]];
  const head = Ly.get('sensor_head', N, 'body'), wp = [N[0], N[1] + 0.02, N[2] + 0.95];
  addStrut(body.solid, P(2.7, 0.45), [0, N[1] - 0.62, N[2] - 0.05], 0.19, 0.19, C.steel, 8);
  addExtrusion(head.solid, headTop, 1.0, C.armor, [N[0], N[1], N[2] + 0.1], -Math.PI / 2, 0.03);
  addCylinder(head.solid, 0.25, 0.3, 0.45, 8, 0, N[1] - 0.55, N[2] - 0.05, 0, 0, 0, C.dark);
  addEye(head, [N[0] + 0.62, N[1] + 0.15, N[2] + 0.68], 0.15, C, 0.5);
  addWire(head.solid, [N[0] - 0.4, N[1] + 0.4, N[2] - 0.3], [N[0] - 0.7, N[1] + 1.7, N[2] - 0.6], C.dark, 0.025, 5);
  head.glow.push({ g: new THREE.SphereGeometry(0.07, 6, 5).translate(N[0] - 0.7, N[1] + 1.72, N[2] - 0.6), c: C.lamp });
  if (p.opticLenses <= 1) {
    head.glass.push({ g: box(1.0, 0.24, 0.1, wp[0], wp[1], wp[2] - 0.1), c: C.glass });
    head.glow.push({ g: box(0.8, 0.05, 0.05, wp[0], wp[1], wp[2] - 0.04), c: C.glow });
    put(head, box(1.1, 0.34, 0.08, wp[0], wp[1], wp[2] - 0.16), C.steel);
  } else {
    const wh = Ly.get('lens_wheel', wp, 'sensor_head'), n = Math.round(p.opticLenses), lr = Math.max(0.09, 0.21 - 0.016 * n);
    addCylinder(wh.solid, 0.58, 0.58, 0.12, 14, wp[0], wp[1], wp[2], Math.PI / 2, 0, 0, C.dark);
    addCylinder(wh.solid, 0.62, 0.62, 0.05, 14, wp[0], wp[1], wp[2] - 0.05, Math.PI / 2, 0, 0, C.steel);
    if (n >= 3) addEye(wh, [wp[0], wp[1], wp[2] + 0.1], 0.2, C, 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.4;
      addEye(wh, [wp[0] + Math.cos(a) * 0.34, wp[1] + Math.sin(a) * 0.34, wp[2] + 0.1], lr * (1 + 0.4 * (i % 3) / 2), C, 0);
    }
  }

  /* back thrusters: housing, heat-blued bell, plasma core, flaring outer ring (bone) */
  const ts = p.backThrusters;
  for (const [nm, s] of [['thruster_l', -1], ['thruster_r', 1]]) {
    const b0 = P(2.5, -1.0, s * (0.25 + 0.88 * ts)), z1 = b0[2] - 0.5, z2 = z1 - 0.95 * ts;
    addStrut(body.solid, P(2.5, -0.6, s * 0.45), b0, 0.15, 0.13, C.steel, 7);
    addWire(body.solid, P(2.0, -0.5, s * 0.4), [b0[0], b0[1] - 0.12, b0[2]], C.steel, 0.07, 6);
    addCylinder(body.solid, 0.34 * ts, 0.38 * ts, 0.7, 10, b0[0], b0[1], b0[2] - 0.15, Math.PI / 2, 0, 0, C.dark);
    const bell = [[0.24, 0], [0.32, 0.25], [0.46, 0.65], [0.52, 0.95]].map(([r, y]) => new THREE.Vector2(r * ts, y * ts));
    body.solid.push({ g: new THREE.LatheGeometry(bell, 10).rotateX(-Math.PI / 2).translate(b0[0], b0[1], z1), c: C.steel });
    body.solid.push({ g: new THREE.LatheGeometry(bell.slice(2).map((v) => new THREE.Vector2(v.x + 0.03, v.y)), 10).rotateX(-Math.PI / 2).translate(b0[0], b0[1], z1), c: C.heat });
    body.glow.push({ g: new THREE.CylinderGeometry(0.38 * ts, 0.38 * ts, 0.04, 10).rotateX(Math.PI / 2).translate(b0[0], b0[1], z1 - 0.3 * ts), c: C.glow });
    const th2 = Ly.get(nm, [b0[0], b0[1], z2], 'body');
    body.solid.push({ g: new THREE.CylinderGeometry(0.59 * ts, 0.59 * ts, 0.8, 10, 1, true).rotateX(Math.PI / 2).translate(b0[0], b0[1], z2 + 0.2), c: C.dark });
    th2.solid.push({ g: new THREE.CylinderGeometry(0.55 * ts, 0.55 * ts, 0.85, 10, 1, true).rotateX(Math.PI / 2).translate(b0[0], b0[1], z2 + 0.225), c: C.steel });
    th2.solid.push({ g: new THREE.CylinderGeometry(0.62 * ts, 0.55 * ts, 0.3 * ts, 10, 1, true).rotateX(Math.PI / 2).translate(b0[0], b0[1], z2 - 0.1), c: C.heat });
    for (let q = 0; q < 6; q++) {
      const a = (q / 6) * TAU;
      addWire(th2.solid, [b0[0] + Math.cos(a) * 0.56 * ts, b0[1] + Math.sin(a) * 0.56 * ts, z2], [b0[0] + Math.cos(a) * 0.86 * ts, b0[1] + Math.sin(a) * 0.86 * ts, z2 - 0.4 * ts], C.steel, 0.03, 4);
    }
    th2.glow.push({ g: new THREE.TorusGeometry(0.56 * ts, 0.03, 4, 12).translate(b0[0], b0[1], z2 - 0.02), c: C.glow });
    decal(body.solid, 'HOT', 0.14, b0[0], b0[1] + 0.6 * ts, z2 + 0.25, 0, C.hazard, -Math.PI / 2);
  }

  /* arms: rifle arm (right) carries the slung sniper railgun; left arm carries an ECM blade */
  const SH = (s) => P(2.75, 0.2, s * 1.05);
  for (const s of [-1, 1]) {
    const Sh = SH(s), E = [s * 1.3, Sh[1] - 1.35, Sh[2] + 0.55], W = [s * 1.28, E[1] - 0.25, E[2] + 1.4];
    const arm = Ly.get(s < 0 ? 'arm_l' : 'arm_r', Sh, 'body');
    arm.solid.push({ g: new THREE.SphereGeometry(0.4, 8, 6).translate(Sh[0], Sh[1], Sh[2]), c: C.steel });
    addStrut(arm.solid, Sh, E, 0.17, 0.14, C.dark, 7); addBlade(arm.solid, mix(Sh, E, 0.1, [s * 0.08, 0, 0.06]), mix(Sh, E, 0.9, [s * 0.06, 0, 0.05]), 0.24, 0.18, C.armor, 1.8, 1);
    arm.solid.push({ g: new THREE.SphereGeometry(0.24, 8, 6).translate(E[0], E[1], E[2]), c: C.steel });
    addStrut(arm.solid, E, W, 0.18, 0.13, C.dark, 7); addBlade(arm.solid, mix(E, W, 0.1, [0, 0.08, 0]), mix(E, W, 0.9, [0, 0.07, 0]), 0.28, 0.2, C.armor, 1.3, 1.6);
    addPiston(arm.solid, mix(Sh, E, 0.15, [-s * 0.26, 0, -0.1]), mix(E, W, 0.3, [-s * 0.2, 0.05, 0]), 0.05, C.steel, C.hydraulic);
    addHardpoint(arm.solid, W, 0.2, C.dark, C.steel, 'z');
    if (s < 0) {
      put(arm, box(0.12, 0.5, 1.4, W[0] - 0.2, W[1] + 0.1, W[2] + 0.5), C.plate);
      addWire(arm.solid, [W[0] - 0.2, W[1] + 0.3, W[2] + 0.2], [W[0] - 0.25, W[1] + 1.3, W[2] - 0.4], C.dark, 0.025, 5);
      arm.glow.push({ g: box(0.04, 0.12, 0.8, W[0] - 0.27, W[1] + 0.1, W[2] + 0.5), c: C.glow });
    } else {
      const GC = [W[0] - 0.05, W[1] - 0.3, W[2] + 1.0];
      put(arm, box(0.55, 0.7, 2.2, GC[0], GC[1], GC[2]), C.armor);
      put(arm, box(0.4, 0.45, 1.4, GC[0], GC[1] - 0.05, GC[2] - 1.7), C.dark);
      put(arm, box(0.3, 0.6, 0.5, GC[0], GC[1] - 0.55, GC[2] + 0.1), C.steel);
      addStrut(arm.solid, [GC[0], GC[1], GC[2] + 1.0], [GC[0], GC[1], GC[2] + 5.4], 0.13, 0.1, C.steel, 8);
      for (let j = 0; j < 7; j++) addCylinder(arm.solid, 0.23, 0.23, 0.12, 8, GC[0], GC[1], GC[2] + 1.3 + j * 0.42, Math.PI / 2, 0, 0, C.dark);
      for (const q of [-1, 1]) {
        put(arm, box(0.07, 0.1, 4.0, GC[0] + q * 0.14, GC[1] + 0.2, GC[2] + 3.1), C.steel);
        arm.glow.push({ g: box(0.025, 0.05, 3.6, GC[0] + q * 0.1, GC[1] + 0.2, GC[2] + 3.1), c: C.glow });
        put(arm, box(0.075, 0.105, 1.3, GC[0] + q * 0.14, GC[1] + 0.2, GC[2] + 5.45), C.heat);
      }
      addStrut(arm.solid, [GC[0], GC[1], GC[2] + 5.4], [GC[0], GC[1], GC[2] + 6.0], 0.2, 0.2, C.heat, 6);
      addCylinder(arm.solid, 0.14, 0.14, 1.2, 10, GC[0], GC[1] + 0.5, GC[2] + 0.4, Math.PI / 2, 0, 0, C.dark);
      arm.glass.push({ g: new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10).rotateX(Math.PI / 2).translate(GC[0], GC[1] + 0.5, GC[2] + 1.02), c: C.glass });
      arm.glow.push({ g: new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8).rotateX(Math.PI / 2).translate(GC[0], GC[1] + 0.5, GC[2] + 1.0), c: C.glow });
      decal(arm.solid, p.customText, 0.26, GC[0] + 0.3, GC[1] + 0.05, GC[2] + 0.2, Math.PI / 2, C.decal);
      decal(arm.solid, 'DANGER: HV', 0.15, GC[0], GC[1] + 0.36, GC[2] - 0.2, 0, C.hazard, -Math.PI / 2);
      // bipod folds along the barrel; rotating +X swings the legs down
      const bp = Ly.get('bipod', [GC[0], GC[1] - 0.3, GC[2] + 2.2], 'arm_r');
      for (const q of [-1, 1]) {
        addStrut(bp.solid, [GC[0] + q * 0.08, GC[1] - 0.3, GC[2] + 2.2], [GC[0] + q * 0.32, GC[1] - 0.3, GC[2] + 4.2], 0.05, 0.035, C.steel, 5);
        bp.solid.push({ g: new THREE.ConeGeometry(0.08, 0.2, 5).rotateX(Math.PI / 2).translate(GC[0] + q * 0.32, GC[1] - 0.3, GC[2] + 4.3), c: C.dark });
      }
      addCylinder(bp.solid, 0.07, 0.07, 0.5, 6, GC[0], GC[1] - 0.3, GC[2] + 2.2, 0, 0, Math.PI / 2, C.steel);
    }
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Scout robot',
  zones: {
    armor: '#b8a072', plate: '#8d7850', steel: '#8a8780', dark: '#2b2824', hydraulic: '#6a4f2e', heat: '#4a5a7c', hazard: '#e3a21c', decal: '#efe6cf', glass: '#7fa3a0',
    glow: '#ff9a2e', lamp: '#ff8a00',
  },
  colorways: {
    'Neon Syndicate': { armor: '#101118', plate: '#1d2030', steel: '#3a4156', dark: '#08090d', hydraulic: '#12d6ff', heat: '#7a3cff', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { armor: '#eef2f6', plate: '#d3dce4', steel: '#98a4ae', dark: '#39424b', hydraulic: '#7d8a95', heat: '#6f86b8', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { armor: '#8a3f22', plate: '#5f6340', steel: '#5a544b', dark: '#1c1814', hydraulic: '#2d2320', heat: '#3b4258', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { armor: '#8e0f1e', plate: '#6b0a16', steel: '#b38f40', dark: '#1d1315', hydraulic: '#c99a3b', heat: '#6a5a9a', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { armor: 'Armour', plate: 'Plates' },
  settings: {
    customText: stencil('S-3', 'on its rifle'),
    chassisCamber: { type: 'range', default: 0.5, min: 0, max: 1, step: 0.1, label: 'Bend', affects: 'geometry', describe: 'From upright (0) to bent far forward (1).' },
    opticLenses: { type: 'range', default: 4, min: 1, max: 7, step: 1, label: 'Lenses', affects: 'geometry', describe: 'One wide visor, or up to seven lenses on a wheel.' },
    backThrusters: { type: 'range', default: 1, min: 0.6, max: 1.6, step: 0.1, label: 'Jets', affects: 'geometry', describe: 'How large the jets on its back are.' },
    crouch: { type: 'range', default: 0, min: 0, max: 1, step: 0.1, label: 'Crouch', affects: 'geometry', describe: 'From standing (0) to low on its legs (1).' },
  },
  rig: {
    stride: walks({ legs: ON_TWO, step: 2.6, lift: 0.7, reach: 0.75, stance: 0.55, sink: 0.1, sway: 0.18 }),
    sensor_head: { axis: 'y', range: [-35, 35], driver: 'sweep', gain: 0.08, label: 'Head', describe: 'Its head looks about.' },
    lens_wheel: { axis: 'z', range: [0, 360], describe: 'The wheel with its lenses turns.' },
    jets: { axis: 'z', range: [-0.6, 0], slide: true, nodes: ['thruster_l', 'thruster_r'], describe: 'The nozzles of its jets slide out.' },
    arm_l: { axis: 'x', range: [-50, 0], label: 'Left arm', describe: 'Its left arm goes up.' },
    arm_r: { axis: 'x', range: [-35, 0], label: 'Right arm', describe: 'Its right arm goes up.' },
    bipod: { axis: 'x', range: [0, 85], describe: 'The legs of its rifle fold down.' },
  },
  lacks: (p) => (p.opticLenses > 1 ? [] : ['lens_wheel']),
  build,
});
