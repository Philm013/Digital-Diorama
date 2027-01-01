/*
 * A drone with four propellers in rings and a camera that stays level under its nose. It can bring a small box or a medical
 * kit on a hook.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { TAU, addCylinder, addExtrusion, addHazard, addStrut, addWire, box, lettering, mat, put, stencil, robot } from './kit.mjs';

const decal = lettering(0.025);

function build(p, C, Ly) {
  const body = Ly.get('body');
  /* spine, battery and four mirrored motor arms with high detail */
  addExtrusion(body.solid, [[-0.55, -0.12], [0.45, -0.14], [0.58, 0.12], [0.2, 0.24], [-0.55, 0.2]], 0.42, C.frame, [0, 0, 0], -Math.PI / 2, 0.025);
  // Center electronics bay upper shell & carbon top plate
  put(body, box(0.34, 0.06, 0.44, 0, 0.18, -0.06), C.frame2);
  for (let b = 0; b < 4; b++) {
    addCylinder(body.solid, 0.015, 0.015, 0.03, 6, -0.14 + (b % 2) * 0.28, 0.22, -0.22 + Math.floor(b / 2) * 0.32, 0, 0, 0, C.metal);
  }
  // Swappable lithium battery module with heat sink ribs
  put(body, box(0.30, 0.18, 0.52, 0, 0.02, -0.38), C.dark);
  for (let r = 0; r < 5; r++) {
    put(body, box(0.31, 0.015, 0.04, 0, 0.04 + r * 0.03, -0.38), C.metal);
  }
  // Battery power status LED strip
  for (let led = 0; led < 4; led++) {
    body.glow.push({ g: box(0.015, 0.015, 0.02, 0.155, 0.08, -0.48 + led * 0.06), c: led < 3 ? C.glow : C.hazard });
  }
  addHazard(body.solid, 0.26, 0.06, C.hazard, C.dark, mat(0, 0.12, -0.645, Math.PI), 0.012);
  decal(body.solid, p.customText, 0.11, 0, 0.18, -0.72, 0, C.decal, -Math.PI / 2);

  // Forward obstacle avoidance stereo cameras
  for (const s of [-1, 1]) {
    addCylinder(body.solid, 0.025, 0.025, 0.03, 8, s * 0.12, 0.06, 0.49, Math.PI / 2, 0, 0, C.dark);
    body.glass.push({ g: new THREE.SphereGeometry(0.02, 8, 6, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(s * 0.12, 0.06, 0.51), c: C.glass });
    body.glow.push({ g: new THREE.SphereGeometry(0.008, 6, 4).translate(s * 0.12, 0.06, 0.51), c: C.glow });
  }

  // Keep each swept prop disk clear of its two adjacent disks (about 1.1 m rotor-centre spacing).
  const motors = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  motors.forEach(([sx, sz], i) => {
    const x = sx * 0.58, z = sz * 0.56;
    // Twin carbon-tubular spar arms with diagonal truss bridge
    addStrut(body.solid, [sx * 0.18, 0.02, sz * 0.14], [x, 0.04, z], 0.035, 0.032, C.frame2, 6);
    addStrut(body.solid, [sx * 0.16, -0.06, sz * 0.18], [x - sx * 0.06, -0.02, z - sz * 0.06], 0.028, 0.025, C.frame2, 6);
    addWire(body.solid, [sx * 0.28, 0, sz * 0.22], [x - sx * 0.15, -0.02, z - sz * 0.15], C.metal, 0.014, 4);

    // Fixed vertical motor stator, motor bell and spindle. The spin bone starts at the shaft center.
    addCylinder(body.solid, 0.115, 0.13, 0.16, 12, x, 0.07, z, 0, 0, 0, C.dark);
    addCylinder(body.solid, 0.088, 0.088, 0.04, 12, x, 0.025, z, 0, 0, 0, C.hazard); // visible copper winding band
    addCylinder(body.solid, 0.12, 0.12, 0.03, 12, x, 0.14, z, 0, 0, 0, C.metal);
    addCylinder(body.solid, 0.035, 0.035, 0.075, 8, x, 0.18, z, 0, 0, 0, C.metal);

    // Protective rotor duct / impact guard ring
    if (p.rotorGuard) {
      body.solid.push({ g: new THREE.TorusGeometry(0.55, 0.018, 5, 24).rotateX(Math.PI / 2).translate(x, 0.19, z), c: C.metal });
      for (let g = 0; g < 3; g++) {
        const ga = (g / 3) * TAU;
        addWire(body.solid, [x, 0.19, z], [x + Math.cos(ga) * 0.55, 0.19, z + Math.sin(ga) * 0.55], C.frame2, 0.013, 4);
      }
    }

    // Two untapered-overlap aerodynamic blades span one diameter in the horizontal XZ plane.
    // Their motor axes are vertical (+Y); the authored geometry is centered on each bone pivot.
    const rotor = Ly.get('rotor_' + (i + 1), [x, 0.18, z], 'body');
    for (const direction of [0, Math.PI]) {
      const bladeShape = new THREE.Shape([
        [-0.025, -0.045], [0.24, -0.07], [0.42, -0.06], [0.53, -0.018],
        [0.53, 0.018], [0.43, 0.062], [0.23, 0.073], [-0.025, 0.045]
      ].map(([u, v]) => new THREE.Vector2(u, v)));
      const blade = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.022, bevelEnabled: false });
      blade.translate(0, 0, -0.011).rotateX(Math.PI / 2).rotateY(direction).translate(x, 0.18, z);
      rotor.solid.push({ g: blade, c: C.dark });
      const tipX = x + Math.cos(direction) * 0.485;
      const tipZ = z - Math.sin(direction) * 0.485;
      const tip = new THREE.BoxGeometry(0.065, 0.026, 0.048).rotateY(direction).translate(tipX, 0.18, tipZ);
      rotor.solid.push({ g: tip, c: C.hazard });
    }
    addCylinder(rotor.solid, 0.055, 0.055, 0.055, 10, x, 0.18, z, 0, 0, 0, C.metal);
    rotor.solid.push({ g: new THREE.ConeGeometry(0.042, 0.055, 8).translate(x, 0.235, z), c: C.hazard });
  });

  // Sturdy landing skids with rubber dampers
  for (const s of [-1, 1]) {
    addStrut(body.solid, [s * 0.18, -0.12, -0.32], [s * 0.22, -0.32, -0.34], 0.024, 0.022, C.metal, 5);
    addStrut(body.solid, [s * 0.18, -0.12, 0.32], [s * 0.22, -0.32, 0.34], 0.024, 0.022, C.metal, 5);
    addWire(body.solid, [s * 0.22, -0.32, -0.40], [s * 0.22, -0.32, 0.40], C.rubber, 0.035, 6);
    // Turned-up skid tips
    addWire(body.solid, [s * 0.22, -0.32, 0.40], [s * 0.22, -0.24, 0.46], C.rubber, 0.032, 5);
    addWire(body.solid, [s * 0.22, -0.32, -0.40], [s * 0.22, -0.24, -0.46], C.rubber, 0.032, 5);
  }

  /* sensor gimbal: the glass dome is a curved shell with a real camera/lidar/thermal core inside */
  const yaw = Ly.get('gimbal_yaw', [0, -0.2, 0.48], 'body');
  addCylinder(yaw.solid, 0.09, 0.1, 0.08, 12, 0, -0.2, 0.48, Math.PI / 2, 0, 0, C.metal);
  yaw.solid.push({ g: new THREE.TorusGeometry(0.12, 0.02, 5, 14).translate(0, -0.2, 0.50), c: C.dark });
  const pitch = Ly.get('gimbal_pitch', [0, -0.2, 0.52], 'gimbal_yaw');
  pitch.solid.push({ g: new THREE.TorusGeometry(0.13, 0.022, 5, 14).rotateY(Math.PI / 2).translate(0, -0.2, 0.52), c: C.metal });
  pitch.glass.push({ g: new THREE.SphereGeometry(0.15, 14, 10, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, -0.2, 0.54), c: C.glass });
  if (p.sensorType === 'Camera') {
    put(pitch, box(0.13, 0.11, 0.12, 0, -0.21, 0.52), C.dark);
    addCylinder(pitch.solid, 0.055, 0.045, 0.09, 10, 0, -0.21, 0.58, Math.PI / 2, 0, 0, C.sensor);
    pitch.glow.push({ g: new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8).rotateX(Math.PI / 2).translate(0, -0.21, 0.63), c: C.glow });
  } else if (p.sensorType === 'Laser') {
    addCylinder(pitch.solid, 0.08, 0.08, 0.16, 12, 0, -0.2, 0.52, Math.PI / 2, 0, 0, C.sensor);
    for (let i = 0; i < 6; i++) pitch.solid.push({ g: new THREE.BoxGeometry(0.025, 0.01, 0.14).rotateY(i * TAU / 6).translate(0, -0.12, 0.52), c: C.metal });
    pitch.glow.push({ g: new THREE.TorusGeometry(0.085, 0.008, 4, 12).translate(0, -0.2, 0.52), c: C.glow });
  } else {
    put(pitch, box(0.18, 0.12, 0.05, 0, -0.2, 0.54), C.sensor);
    pitch.glow.push({ g: box(0.14, 0.08, 0.01, 0, -0.2, 0.57), c: C.glow });
    for (const s of [-1, 1]) addWire(pitch.solid, [s * 0.08, -0.2, 0.53], [s * 0.08, -0.12, 0.52], C.dark, 0.015, 4);
  }

  /* belly payload */
  if (p.payload !== 'Nothing') {
    const cargo = Ly.get('cargo', [0, -0.42, 0], 'body');
    addWire(cargo.solid, [0, -0.34, 0], [0, -0.42, 0], C.metal, 0.02, 4);
    if (p.payload === 'Box') {
      put(cargo, box(0.34, 0.28, 0.34, 0, -0.56, 0), C.sensor);
      for (const s of [-1, 1]) put(cargo, box(0.05, 0.28, 0.28, s * 0.17, -0.56, 0), C.dark);
      decal(cargo.solid, 'SUP', 0.09, 0, -0.56, 0.18, 0, C.decal);
    } else {
      put(cargo, box(0.32, 0.22, 0.28, 0, -0.54, 0), C.decal);
      put(cargo, box(0.05, 0.14, 0.05, 0, -0.54, 0), C.hazard);
      put(cargo, box(0.05, 0.05, 0.14, 0, -0.54, 0), C.hazard);
      cargo.glow.push({ g: box(0.02, 0.04, 0.1, 0, -0.44, 0), c: C.glow });
    }
  }

  if (p.lights) {
    const beacon = Ly.get('beacon', [0, 0.3, -0.2], 'body');
    addCylinder(beacon.solid, 0.045, 0.055, 0.05, 8, 0, 0.3, -0.2, 0, 0, 0, C.dark);
    beacon.glass.push({ g: new THREE.SphereGeometry(0.055, 8, 6, 0, TAU, 0, Math.PI / 2).translate(0, 0.33, -0.2), c: C.hazard });
    beacon.glow.push({ g: new THREE.SphereGeometry(0.025, 6, 5).translate(0, 0.35, -0.2), c: C.lamp });
    const antenna = Ly.get('antenna', [0.18, 0.24, -0.48], 'body');
    addWire(antenna.solid, [0.18, 0.24, -0.48], [0.2, 0.72, -0.58], C.dark, 0.012, 4);
    antenna.glow.push({ g: new THREE.SphereGeometry(0.02, 5, 4).translate(0.2, 0.74, -0.59), c: C.lamp });
    body.glow.push({ g: new THREE.SphereGeometry(0.025, 5, 4).translate(-0.56, 0.05, -0.43), c: C.lamp });
    body.glow.push({ g: new THREE.SphereGeometry(0.025, 5, 4).translate(0.56, 0.05, -0.43), c: C.glow });
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Quadcopter',
  zones: {
    frame: '#4c5a66', frame2: '#33404a', metal: '#8a8780', dark: '#252523', rubber: '#1b1917', sensor: '#2f6f7a', hazard: '#e3a21c', decal: '#f2efe4', glass: '#86b8c4',
    glow: '#9fe8ff', lamp: '#e8f6ff',
  },
  colorways: {
    'Neon Syndicate': { frame: '#14161f', frame2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', sensor: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { frame: '#e8edf1', frame2: '#b7c3cc', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', sensor: '#2f6fd6', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { frame: '#6e6450', frame2: '#4c4537', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', sensor: '#8a5a24', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a9b74', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { frame: '#243246', frame2: '#172233', metal: '#b38f40', dark: '#151a1f', rubber: '#121416', sensor: '#8e0f1e', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#a8d8e8', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { frame: 'Body', frame2: 'Second colour', sensor: 'Instruments' },
  settings: {
    customText: stencil('EYE-1', 'on its back'),
    sensorType: { type: 'choice', default: 'Camera', label: 'Looks with', affects: 'geometry', options: ['Camera', 'Laser', 'Heat camera'], describe: 'What hangs under its nose.' },
    payload: { type: 'choice', default: 'Nothing', label: 'Carries', affects: 'geometry', options: ['Nothing', 'Box', 'Medical kit'], describe: 'What hangs on its hook.' },
    lights: { type: 'toggle', default: true, label: 'Lamps', affects: 'geometry', describe: 'A beacon, and red and green lamps on its arms.' },
    rotorGuard: { type: 'toggle', default: true, label: 'Rings', affects: 'geometry', describe: 'Rings round its propellers.' },
  },
  rig: {
    rotors: { axis: 'y', range: [0, 360], driver: 'rotor', max: 1700, nodes: ['rotor_1', 'rotor_2', 'rotor_3', 'rotor_4'], ratio: { rotor_2: -1, rotor_3: -1 }, describe: 'Its propellers turn.' },
    gimbal_yaw: { axis: 'y', range: [-80, 80], label: 'Camera', describe: 'Its camera turns.' },
    gimbal_pitch: { axis: 'x', range: [-35, 45], label: 'Camera down', describe: 'Its camera looks up (less) or down.' },
    cargo: { axis: 'y', range: [-0.35, 0], slide: true, label: 'Let down', describe: 'What it carries comes down off its hook.' },
  },
  lacks: (p) => (p.payload === 'Nothing' ? ['cargo'] : []),
  rise: 0.36,
  build,
});
