/*
 * A robot the size of a wheelbarrow that explores by itself: six wheels, a dome that measures how far everything is, a mast
 * that telescopes up and a rack for what it brings back.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { TAU, addCylinder, addHazard, addPiston, addStrut, addWire, box, lettering, mat, put, stencil, robot } from './kit.mjs';

const decal = lettering(0.022);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const R = 0.22, TW = 0.16;

  /* low chassis with a real equipment bay; the hatch opens onto a rack inside */
  put(body, box(1.25, 0.34, 1.35, 0, 0.34, 0), C.body);
  put(body, box(1.35, 0.12, 1.45, 0, 0.52, 0), C.body2);
  put(body, box(1.05, 0.08, 0.9, 0, 0.56, -0.15), C.dark);
  // Skid plate underneath
  put(body, box(1.08, 0.06, 1.42, 0, 0.14, 0), C.dark);
  for (const s of [-1, 1]) {
    put(body, box(0.08, 0.34, 1.25, s * 0.64, 0.34, 0), C.body2);
    decal(body.solid, p.customText, 0.14, s * 0.68, 0.34, 0, s * Math.PI / 2, C.decal);
    addHazard(body.solid, 0.48, 0.08, C.hazard, C.dark, mat(s * 0.68, 0.48, 0.3, s * Math.PI / 2), 0.015);
  }

  // Front bumper with brush-guard tubing & recovery winch
  put(body, box(1.15, 0.14, 0.16, 0, 0.32, 0.76), C.dark);
  for (const s of [-1, 1]) {
    addStrut(body.solid, [s * 0.45, 0.32, 0.76], [s * 0.52, 0.54, 0.82], 0.024, 0.022, C.metal, 5);
    addStrut(body.solid, [s * 0.22, 0.32, 0.76], [s * 0.22, 0.54, 0.82], 0.024, 0.022, C.metal, 5);
  }
  addWire(body.solid, [-0.52, 0.54, 0.82], [0.52, 0.54, 0.82], C.metal, 0.022, 5);
  // Winch spool in center
  addCylinder(body.solid, 0.07, 0.07, 0.22, 10, 0, 0.32, 0.84, 0, 0, Math.PI / 2, C.metal);
  body.solid.push({ g: new THREE.TorusGeometry(0.045, 0.012, 4, 10).translate(0, 0.32, 0.95), c: C.hazard });

  // Rear tow hitch & equipment rack
  body.solid.push({ g: new THREE.TorusGeometry(0.05, 0.015, 4, 10).rotateX(Math.PI / 2).translate(0, 0.28, -0.74), c: C.metal });
  put(body, box(0.72, 0.1, 0.42, 0, 0.58, -0.35), C.dark);
  for (const x of [-0.25, 0.25]) put(body, box(0.18, 0.28, 0.08, x, 0.44, -0.35), C.metal);
  const hatch = Ly.get('hatch', [0, 0.62, -0.57], 'body');
  put(hatch, box(0.74, 0.05, 0.44, 0, 0.62, -0.35), C.body2);
  addHazard(hatch.solid, 0.52, 0.12, C.hazard, C.dark, mat(0, 0.65, -0.35, 0, -Math.PI / 2), 0.012);
  addWire(hatch.solid, [-0.3, 0.62, -0.56], [-0.3, 0.62, -0.14], C.metal, 0.018, 4);
  if (p.cargoRack) {
    for (const s of [-1, 1]) addStrut(body.solid, [s * 0.4, 0.5, -0.55], [s * 0.4, 0.78, -0.78], 0.025, 0.022, C.metal, 5);
    put(body, box(0.62, 0.34, 0.32, 0, 0.78, -0.82), C.sensor);
    for (const s of [-1, 1]) put(body, box(0.05, 0.34, 0.26, s * 0.31, 0.78, -0.82), C.dark);
    decal(body.solid, 'CARGO', 0.1, 0, 0.78, -0.98, Math.PI, C.decal);
  }

  /* wheels: four corner or six with a centre axle; every tyre touches y = 0 */
  const zs = p.wheelCount === 6 ? [-0.55, 0, 0.55] : [-0.55, 0.55];
  let idx = 0;
  for (const z of zs) for (const sx of [-1, 1]) {
    idx++;
    const hub = [sx * 0.58, R, z], wheel = Ly.get('wheel_' + idx, hub, 'body');
    addStrut(body.solid, [sx * 0.54, 0.38, z], [hub[0] - sx * 0.06, hub[1] + 0.04, z], 0.045, 0.04, C.metal, 6);
    addPiston(body.solid, [sx * 0.52, 0.44, z], [hub[0] - sx * 0.08, hub[1] + 0.02, z], 0.028, C.dark, C.hydraulic);
    addCylinder(body.solid, 0.05, 0.05, 0.06, 8, sx * 0.54, 0.34, z, 0, 0, Math.PI / 2, C.metal);

    const tire = [[0.68, -1], [0.92, -1], [1, -0.7], [1, 0.7], [0.92, 1], [0.68, 1]].map(([r, y]) => new THREE.Vector2(r * R, (y * TW) / 2));
    wheel.solid.push({ g: new THREE.LatheGeometry(tire, 18).rotateZ(Math.PI / 2).translate(hub[0], hub[1], hub[2]), c: C.rubber });
    // Alloy rim and central hub
    addCylinder(wheel.solid, 0.62 * R, 0.62 * R, TW * 0.88, 14, hub[0], hub[1], hub[2], 0, 0, Math.PI / 2, C.metal);
    addCylinder(wheel.solid, 0.28 * R, 0.28 * R, TW * 1.05, 10, hub[0] + sx * 0.02, hub[1], hub[2], 0, 0, Math.PI / 2, C.dark);
    addCylinder(wheel.solid, 0.12 * R, 0.12 * R, TW * 1.12, 8, hub[0] + sx * 0.03, hub[1], hub[2], 0, 0, Math.PI / 2, C.hazard);
    // Lug nuts
    for (let l = 0; l < 5; l++) {
      const a = (l / 5) * TAU;
      addCylinder(wheel.solid, 0.025 * R, 0.025 * R, 0.03, 6, hub[0] + sx * (TW * 0.5 + 0.02), hub[1] + Math.cos(a) * 0.2 * R, hub[2] + Math.sin(a) * 0.2 * R, 0, 0, Math.PI / 2, C.metal);
    }
    // High-traction deep tread blocks
    for (let l = 0; l < 10; l++) {
      const a = (l / 10) * TAU;
      wheel.solid.push({ g: new THREE.BoxGeometry(TW * 0.9, 0.026, 0.05).rotateX(a).translate(hub[0], hub[1] + Math.cos(a) * R * 0.98, hub[2] + Math.sin(a) * R * 0.98), c: C.dark });
    }
  }

  /* glass sensor dome with a built-out lidar core; mast and antenna are optional */
  const dome = Ly.get('sensor_dome', [0, 0.48, 0.62], 'body');
  addCylinder(body.solid, 0.1, 0.12, 0.12, 10, 0, 0.42, 0.55, 0, 0, 0, C.dark);
  dome.glass.push({ g: new THREE.SphereGeometry(0.16, 12, 8, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0.48, 0.62), c: C.glass });
  addCylinder(dome.solid, 0.06, 0.06, 0.16, 10, 0, 0.46, 0.62, Math.PI / 2, 0, 0, C.sensor);
  for (let i = 0; i < 5; i++) dome.solid.push({ g: new THREE.BoxGeometry(0.02, 0.008, 0.14).rotateY(i * TAU / 5).translate(0, 0.54, 0.62), c: C.metal });
  dome.glow.push({ g: new THREE.TorusGeometry(0.065, 0.008, 4, 10).translate(0, 0.48, 0.62), c: C.glow });

  if (p.mastType !== 'None') {
    const mast = Ly.get('mast', [0, 0.58, 0.35], 'body');
    addCylinder(body.solid, 0.08, 0.1, 0.14, 10, 0, 0.52, 0.35, 0, 0, 0, C.metal);
    addCylinder(body.solid, 0.042, 0.042, 1.0, 8, 0, 1.06, 0.35, 0, 0, 0, C.metal);
    addCylinder(mast.solid, 0.055, 0.065, 1.0, 10, 0, 1.08, 0.35, 0, 0, 0, C.metal);
    const antenna = Ly.get('antenna', [0, 1.6, 0.35], 'mast');
    if (p.mastType === 'Aerial') {
      addWire(antenna.solid, [0, 1.6, 0.35], [0, 2.25, 0.28], C.dark, 0.014, 4);
      antenna.glow.push({ g: new THREE.SphereGeometry(0.025, 5, 4).translate(0, 2.28, 0.27), c: C.lamp });
    } else {
      put(antenna, box(0.42, 0.36, 0.05, 0, 1.78, 0.35), C.body2);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) antenna.glow.push({ g: box(0.1, 0.12, 0.015, -0.14 + i * 0.14, 1.66 + j * 0.16, 0.38), c: C.glow });
      for (const s of [-1, 1]) addStrut(antenna.solid, [0, 1.6, 0.35], [s * 0.18, 1.76, 0.35], 0.018, 0.015, C.metal, 5);
    }
  }

  if (p.lights) {
    for (const s of [-1, 1]) { put(body, box(0.12, 0.08, 0.05, s * 0.35, 0.48, 0.72), C.dark); body.glow.push({ g: box(0.09, 0.05, 0.015, s * 0.35, 0.48, 0.755), c: C.lamp }); }
    const beacon = Ly.get('beacon', [0, 0.66, -0.62], 'body');
    addCylinder(beacon.solid, 0.035, 0.045, 0.05, 8, 0, 0.66, -0.62, 0, 0, 0, C.dark);
    beacon.glass.push({ g: new THREE.SphereGeometry(0.045, 8, 6, 0, TAU, 0, Math.PI / 2).translate(0, 0.69, -0.62), c: C.hazard });
    beacon.glow.push({ g: new THREE.SphereGeometry(0.02, 5, 4).translate(0, 0.71, -0.62), c: C.lamp });
    body.glow.push({ g: new THREE.SphereGeometry(0.02, 5, 4).translate(0, 0.72, -0.62), c: C.glow });
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Rover',
  zones: {
    body: '#5a6a5d', body2: '#40503f', metal: '#8a8780', dark: '#252523', rubber: '#1b1917', hydraulic: '#c8972c', sensor: '#2f6f7a', hazard: '#e3a21c', decal: '#f2efe4',
    glass: '#86b8c4', glow: '#9fe8ff', lamp: '#e8f6ff',
  },
  colorways: {
    'Neon Syndicate': { body: '#14161f', body2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', hydraulic: '#12d6ff', sensor: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { body: '#e8edf1', body2: '#b7c3cc', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', hydraulic: '#2f6fd6', sensor: '#2f6fd6', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { body: '#6e6450', body2: '#4c4537', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', hydraulic: '#c9a227', sensor: '#8a5a24', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a9b74', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { body: '#243246', body2: '#172233', metal: '#b38f40', dark: '#151a1f', rubber: '#121416', hydraulic: '#d9ac3c', sensor: '#8e0f1e', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#a8d8e8', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { body: 'Body', body2: 'Second colour', sensor: 'Instruments' },
  settings: {
    customText: stencil('ROV-2', 'on its sides'),
    wheelCount: { type: 'range', default: 6, min: 4, max: 6, step: 2, label: 'Wheels', affects: 'geometry', describe: 'Four or six wheels.' },
    mastType: { type: 'choice', default: 'Panel', label: 'Mast', affects: 'geometry', options: ['None', 'Aerial', 'Panel'], describe: 'What stands on its mast.' },
    cargoRack: { type: 'toggle', default: true, label: 'Rack', affects: 'geometry', describe: 'A rack at its back with a box.' },
    lights: { type: 'toggle', default: true, label: 'Lamps', affects: 'geometry', describe: 'Headlamps, a beacon and a small lamp that shows it is awake.' },
  },
  rig: {
    wheels: { axis: 'x', range: [-360, 360], driver: 'roll', gain: 260.4, nodes: ['wheel_1', 'wheel_2', 'wheel_3', 'wheel_4', 'wheel_5', 'wheel_6'], describe: 'Its wheels turn as it rolls.' },
    mast: { axis: 'y', range: [0, 0.85], slide: true, describe: 'Its mast goes up.' },
    antenna: { axis: 'y', range: [0, 360], driver: 'spin', gain: 0.5, describe: 'What stands on its mast turns.' },
    hatch: { axis: 'x', range: [-95, 0], describe: 'The hatch over its instruments opens.' },
  },
  lacks: (p) => (p.mastType === 'None' ? ['mast', 'antenna'] : p.mastType === 'Aerial' ? ['antenna'] : []),
  build,
});
