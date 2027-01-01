/*
 * A ball that hovers through tunnels and tanks to look for cracks. A ring round it lights up what its lens is looking at; the
 * cage keeps it from bumping into things.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { TAU, addCylinder, addHazard, addStrut, box, lettering, mat, put, stencil, robot } from './kit.mjs';

const decal = lettering(0.02);

function build(p, C, Ly) {
  const body = Ly.get('body');
  /* pressure shell and ring thruster; the rotor bone sits exactly on the ring axis */
  body.solid.push({ g: new THREE.SphereGeometry(0.34, 18, 14), c: C.shell });
  body.solid.push({ g: new THREE.TorusGeometry(0.34, 0.02, 6, 24), c: C.shell2 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    addCylinder(body.solid, 0.016, 0.016, 0.02, 6, Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0, Math.PI / 2, 0, 0, C.metal);
  }
  // Stator guide vanes mounting the shroud to the inner orb
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU + Math.PI / 4;
    addStrut(body.solid, [Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0], [Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0], 0.025, 0.02, C.metal, 6);
  }
  body.solid.push({ g: new THREE.SphereGeometry(0.24, 12, 8, 0, TAU, 0, Math.PI * 0.7).translate(0, -0.05, 0), c: C.dark });
  put(body, box(0.34, 0.08, 0.08, 0, 0.34, -0.16), C.shell2);
  decal(body.solid, p.customText, 0.1, 0, 0.37, -0.22, 0, C.decal, -Math.PI / 2);
  addHazard(body.solid, 0.28, 0.08, C.hazard, C.dark, mat(0, -0.34, -0.16, 0, -Math.PI / 2), 0.015);

  const rotor = Ly.get('rotor', [0, 0, 0], 'body');
  rotor.solid.push({ g: new THREE.TorusGeometry(0.48, 0.065, 8, 24), c: C.shell2 });
  rotor.solid.push({ g: new THREE.TorusGeometry(0.48, 0.015, 6, 24).translate(0, 0, 0.04), c: C.metal });
  for (let b = 0; b < 8; b++) {
    const a = (b / 8) * TAU;
    rotor.solid.push({ g: new THREE.BoxGeometry(0.32, 0.035, 0.06).rotateZ(0.45).translate(Math.cos(a) * 0.41, Math.sin(a) * 0.41, 0), c: C.metal });
  }
  addCylinder(rotor.solid, 0.09, 0.09, 0.08, 12, 0, 0, 0, 0, 0, Math.PI / 2, C.dark);

  /* viewport: curved sapphire glass with a real sensor core inside */
  const yaw = Ly.get('gimbal_yaw', [0, 0, 0.34], 'body');
  addCylinder(yaw.solid, 0.075, 0.085, 0.08, 12, 0, 0, 0.34, Math.PI / 2, 0, 0, C.metal);
  yaw.solid.push({ g: new THREE.TorusGeometry(0.12, 0.02, 5, 16).translate(0, 0, 0.36), c: C.dark });
  const pitch = Ly.get('gimbal_pitch', [0, 0, 0.38], 'gimbal_yaw');
  pitch.glass.push({ g: new THREE.SphereGeometry(0.14, 14, 10, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0, 0.40), c: C.glass });
  if (p.sensorType === 'Camera') {
    put(pitch, box(0.13, 0.12, 0.1, 0, 0, 0.38), C.dark);
    addCylinder(pitch.solid, 0.052, 0.042, 0.08, 10, 0, 0, 0.44, Math.PI / 2, 0, 0, C.sensor);
    addCylinder(pitch.solid, 0.058, 0.058, 0.02, 10, 0, 0, 0.47, Math.PI / 2, 0, 0, C.metal);
    pitch.glow.push({ g: new THREE.CylinderGeometry(0.026, 0.026, 0.02, 8).rotateX(Math.PI / 2).translate(0, 0, 0.49), c: C.glow });
  } else if (p.sensorType === 'Heat camera') {
    put(pitch, box(0.16, 0.12, 0.05, 0, 0, 0.38), C.sensor);
    for (let i = 0; i < 4; i++) put(pitch, box(0.02, 0.10, 0.02, -0.06 + i * 0.04, 0, 0.41), C.metal);
    pitch.glow.push({ g: box(0.12, 0.07, 0.015, 0, 0, 0.43), c: C.glow });
  } else {
    addCylinder(pitch.solid, 0.075, 0.075, 0.14, 12, 0, 0, 0.39, Math.PI / 2, 0, 0, C.sensor);
    for (let i = 0; i < 3; i++) pitch.glow.push({ g: new THREE.TorusGeometry(0.085 + i * 0.02, 0.007, 4, 12).translate(0, 0, 0.39 + i * 0.03), c: C.glow });
  }

  /* Protective impact roll-cage */
  if (p.cage) {
    const cage = Ly.get('cage', [0, 0, 0], 'body');
    // Primary orthogonal hoops (XZ, YZ, XY planes)
    cage.solid.push({ g: new THREE.TorusGeometry(0.52, 0.018, 5, 24).rotateX(Math.PI / 2), c: C.metal });
    cage.solid.push({ g: new THREE.TorusGeometry(0.52, 0.018, 5, 24).rotateY(Math.PI / 2), c: C.metal });
    cage.solid.push({ g: new THREE.TorusGeometry(0.52, 0.018, 5, 24), c: C.metal });
    // Diagonal reinforcement hoops
    cage.solid.push({ g: new THREE.TorusGeometry(0.52, 0.014, 4, 20).rotateX(Math.PI / 4), c: C.shell2 });
    cage.solid.push({ g: new THREE.TorusGeometry(0.52, 0.014, 4, 20).rotateX(-Math.PI / 4), c: C.shell2 });
    // Bumper collision dampers
    for (const [x, y, z] of [[0.52, 0, 0], [-0.52, 0, 0], [0, 0.52, 0], [0, -0.52, 0], [0, 0, 0.52], [0, 0, -0.52]]) {
      addCylinder(cage.solid, 0.038, 0.038, 0.05, 8, x, y, z, 0, 0, 0, C.hazard);
      addCylinder(cage.solid, 0.026, 0.026, 0.03, 6, x * 1.05, y * 1.05, z * 1.05, 0, 0, 0, C.rubber);
    }
  }

  if (p.lightRing) {
    const ring = Ly.get('light_ring', [0, 0, 0], 'body');
    ring.solid.push({ g: new THREE.TorusGeometry(0.41, 0.024, 6, 20).rotateX(Math.PI / 2), c: C.dark });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ring.glow.push({ g: box(0.08, 0.04, 0.015, Math.cos(a) * 0.41, 0, Math.sin(a) * 0.41), c: C.lamp });
    }
  }

  const beacon = Ly.get('beacon', [0, 0.44, 0], 'body');
  addCylinder(beacon.solid, 0.035, 0.045, 0.06, 8, 0, 0.44, 0, 0, 0, 0, C.dark);
  beacon.glass.push({ g: new THREE.SphereGeometry(0.045, 10, 6, 0, TAU, 0, Math.PI / 2).translate(0, 0.47, 0), c: C.hazard });
  beacon.glow.push({ g: new THREE.SphereGeometry(0.022, 6, 5).translate(0, 0.49, 0), c: C.lamp });
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Orb',
  zones: {
    shell: '#6f7d88', shell2: '#4c5862', metal: '#8a8780', dark: '#252523', rubber: '#1b1917', sensor: '#2f6f7a', hazard: '#e3a21c', decal: '#f2efe4', glass: '#86b8c4',
    glow: '#9fe8ff', lamp: '#e8f6ff',
  },
  colorways: {
    'Neon Syndicate': { shell: '#14161f', shell2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', sensor: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { shell: '#e8edf1', shell2: '#b7c3cc', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', sensor: '#2f6fd6', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { shell: '#6e6450', shell2: '#4c4537', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', sensor: '#8a5a24', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a9b74', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { shell: '#243246', shell2: '#172233', metal: '#b38f40', dark: '#151a1f', rubber: '#121416', sensor: '#8e0f1e', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#a8d8e8', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { shell: 'Shell', shell2: 'Second colour', sensor: 'Instruments' },
  settings: {
    customText: stencil('ORB-5', 'on its band'),
    cage: { type: 'toggle', default: true, label: 'Cage', affects: 'geometry', describe: 'Bars round it that take the bumps.' },
    lightRing: { type: 'toggle', default: true, label: 'Ring of light', affects: 'geometry', describe: 'A ring that lights up what it looks at.' },
    sensorType: { type: 'choice', default: 'Camera', label: 'Looks with', affects: 'geometry', options: ['Camera', 'Heat camera', 'Sound'], describe: 'What is behind its window.' },
  },
  rig: {
    rotor: { axis: 'z', range: [0, 360], driver: 'rotor', max: 760, label: 'Fan', describe: 'The fan that carries it turns.' },
    gimbal_yaw: { axis: 'y', range: [-90, 90], driver: 'sweep', gain: 0.1, label: 'Lens', describe: 'Its lens looks about.' },
    gimbal_pitch: { axis: 'x', range: [-45, 55], label: 'Lens down', describe: 'Its lens looks up (less) or down.' },
  },
  rise: 0.56,
  build,
});
