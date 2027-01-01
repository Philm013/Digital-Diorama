/*
 * A lookout on two long legs that wades through reeds and steps over hedges without a trace. Its head sees with one lens, two
 * or many; a small drone waits in a bay under its belly.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { ON_TWO, SERVICE, TAU, addCylinder, addExtrusion, addEye, addHazard, addHose, addRam, addStrut, addWire, box,
  ik2, lettering, mat, mix, put, stencil, walks, robot } from './kit.mjs';

const decal = lettering(0.035);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const hipY = p.strideHeight, thigh = hipY * 0.46, shin = hipY * 0.44;

  /* slim body pod over an exposed spine */
  addExtrusion(body.solid, [[-1.5, hipY + 0.15], [0.9, hipY + 0.2], [1.5, hipY + 0.75], [1.2, hipY + 1.45], [-1.2, hipY + 1.4], [-1.7, hipY + 0.8]], 1.9, C.shell, [0, 0, 0], -Math.PI / 2, 0.04);
  addCylinder(body.solid, 0.62, 0.68, 1.5, 12, 0, hipY + 0.1, -0.1, 0, 0, Math.PI / 2, C.dark);
  put(body, box(1.3, 0.5, 0.9, 0, hipY + 1.5, -0.7), C.shell2);
  for (const s of [-1, 1]) {
    decal(body.solid, p.customText, 0.3, s * 1.0, hipY + 0.9, 0.45, s * Math.PI / 2, C.decal);
    addHazard(body.solid, 0.8, 0.16, C.hazard, C.dark, mat(s * 0.99, hipY + 0.42, 0.55, s * Math.PI / 2), 0.03);
  }
  body.glow.push({ g: box(0.5, 0.04, 0.03, 0, hipY + 1.72, -1.14), c: C.glow });

  /* two long legs: hip -> knee -> ankle -> narrow foot, each sole flat on the ground */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'l' : 'r';
    const H = [s * 0.62, hipY, 0], F = [s * 0.78, 0.22, 0.35];
    const Hk = [F[0], F[1] + hipY * 0.16, F[2] - 0.5];
    const Kn = ik2(H, Hk, thigh, shin, [0, 0, 1]);
    const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, Hk, 'knee_' + k);
    leg.solid.push({ g: new THREE.SphereGeometry(0.3, 9, 6).translate(H[0], H[1], H[2]), c: C.metal });
    addCylinder(leg.solid, 0.34, 0.34, 0.5, 12, H[0], H[1], H[2], 0, 0, Math.PI / 2, C.dark);
    addStrut(leg.solid, H, Kn, 0.24, 0.19, C.shell2, 7);
    addStrut(leg.solid, mix(H, Kn, 0.14, [0, 0, 0.14]), mix(H, Kn, 0.86, [0, 0, 0.1]), 0.17, 0.13, C.shell, 6);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.1, [s * 0.22, 0.12, -0.2]), mix(Kn, Hk, 0.3, [s * 0.2, 0, -0.16]), 0.055, C.metal, C.hydraulic);
    addHose(leg.solid, [mix(H, Kn, 0.08, [s * 0.18, 0.1, -0.22]), mix(Kn, Hk, 0.04, [s * 0.18, 0, -0.18])], C.dark, 0.028, 10);
    knee.solid.push({ g: new THREE.SphereGeometry(0.23, 9, 6).translate(Kn[0], Kn[1], Kn[2]), c: C.metal });
    addExtrusion(knee.solid, [[-0.22, -0.3], [0.26, -0.24], [0.34, 0.16], [0.02, 0.4], [-0.26, 0.22]], 0.46, C.shell, Kn, -Math.PI / 2, 0.02);
    addStrut(knee.solid, Kn, Hk, 0.18, 0.13, C.shell2, 6);
    addCylinder(knee.solid, 0.18, 0.18, 0.34, 10, Hk[0], Hk[1], Hk[2], 0, 0, Math.PI / 2, C.metal);
    addStrut(foot.solid, Hk, F, 0.12, 0.1, C.dark, 6);
    addExtrusion(foot.solid, [[-0.42, -0.1], [0.62, -0.1], [0.74, 0.02], [0.5, 0.16], [-0.38, 0.14]], 0.46, C.shell2, [F[0], F[1] - 0.1, F[2]], -Math.PI / 2, 0.02);
    for (const t of [-0.16, 0.16]) put(foot, box(0.14, 0.07, 0.5, F[0] + t, F[1] - 0.17, F[2] + 0.3), C.rubber);
  }

  /* thermal dispersion vanes along the spine and thighs */
  if (p.camoVanes) {
    const vanes = Ly.get('camo_vanes', [0, hipY + 1.0, 0], 'body');
    for (let i = 0; i < 5; i++) {
      const z = -0.9 + i * 0.42;
      for (const s of [-1, 1]) addExtrusion(vanes.solid, [[z, hipY + 1.1], [z + 0.26, hipY + 1.12], [z + 0.2, hipY + 1.42], [z - 0.04, hipY + 1.4]], 0.05, C.vane, [s * (0.52 + i * 0.02), 0, 0], -Math.PI / 2);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) addExtrusion(vanes.solid, [[0.1, hipY - 0.6 - i * 0.5], [0.42, hipY - 0.58 - i * 0.5], [0.38, hipY - 0.4 - i * 0.5], [0.06, hipY - 0.42 - i * 0.5]], 0.04, C.vane, [s * 0.86, 0, 0], -Math.PI / 2);
  }

  /* sensor head on a short neck */
  const neck = [0, hipY + 1.72, 0.3], head = Ly.get('head', [0, hipY + 2.0, 0.3], 'body');
  addStrut(body.solid, [0, hipY + 1.45, 0.1], neck, 0.15, 0.13, C.metal, 7);
  addCylinder(body.solid, 0.22, 0.22, 0.2, 12, neck[0], neck[1], neck[2], 0, 0, 0, C.dark);
  addExtrusion(head.solid, [[-0.5, hipY + 1.86], [0.42, hipY + 1.9], [0.56, hipY + 2.22], [-0.46, hipY + 2.26]], 1.0, C.shell, [0, 0, 0], -Math.PI / 2, 0.03);
  const oc = Ly.get('optics', [0, hipY + 2.06, 0.5], 'head');
  if (p.opticSuite === 'One long lens') {
    addCylinder(oc.solid, 0.2, 0.22, 0.6, 12, 0, hipY + 2.06, 0.78, Math.PI / 2, 0, 0, C.dark);
    oc.glass.push({ g: new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12).rotateX(Math.PI / 2).translate(0, hipY + 2.06, 1.07), c: C.glass });
    oc.glow.push({ g: new THREE.SphereGeometry(0.06, 6, 5).translate(0, hipY + 2.06, 1.04), c: C.glow });
  } else if (p.opticSuite === 'Two lenses') {
    for (const s of [-1, 1]) addEye(oc, [s * 0.22, hipY + 2.06, 0.82], 0.15, C, 0);
  } else {
    addEye(oc, [0, hipY + 2.12, 0.82], 0.16, C, 0);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.6; addEye(oc, [Math.cos(a) * 0.3, hipY + 2.12 + Math.sin(a) * 0.22, 0.8], 0.08, C, 0); }
  }
  head.glow.push({ g: box(0.5, 0.04, 0.02, 0, hipY + 2.3, 0.78), c: C.lamp });
  for (const s of [-1, 1]) addWire(head.solid, [s * 0.42, hipY + 2.24, 0.1], [s * 0.5, hipY + 2.55, -0.2], C.metal, 0.02, 4);

  /* dorsal mast: whip, dish or phased array, all on the same telescoping bone */
  const mb = [0, hipY + 1.75, -0.95], mast = Ly.get('mast', mb, 'body');
  addCylinder(body.solid, 0.17, 0.2, 0.5, 10, mb[0], mb[1] - 0.1, mb[2], 0, 0, 0, C.metal);
  addCylinder(body.solid, 0.095, 0.095, 2.3, 8, mb[0], mb[1] + 1.15, mb[2], 0, 0, 0, C.metal);
  addCylinder(mast.solid, 0.12, 0.14, 2.2, 10, mb[0], mb[1] + 1.1, mb[2], 0, 0, 0, C.metal);
  const top = [0, mb[1] + 2.25, mb[2]], ant = Ly.get('antenna', top, 'mast');
  if (p.mastType === 'Aerial') {
    addWire(ant.solid, top, [top[0], top[1] + 1.9, top[2] - 0.12], C.dark, 0.022, 4);
    ant.glow.push({ g: new THREE.SphereGeometry(0.05, 6, 5).translate(top[0], top[1] + 1.95, top[2] - 0.13), c: C.lamp });
  } else if (p.mastType === 'Dish') {
    const pts = [];
    for (let r = 0; r <= 0.85; r += 0.17) pts.push(new THREE.Vector2(r + 0.001, (r * r) / 1.5));
    ant.solid.push({ g: new THREE.LatheGeometry(pts, 14).rotateX(Math.PI / 2).rotateX(-0.3).translate(top[0], top[1] + 0.2, top[2] + 0.1), c: C.vane });
    ant.solid.push({ g: new THREE.TorusGeometry(0.85, 0.035, 5, 14).rotateX(-0.3).translate(top[0], top[1] + 0.2, top[2] + 0.38), c: C.metal });
    addStrut(ant.solid, [top[0], top[1] + 0.2, top[2] + 0.12], [top[0], top[1] + 0.34, top[2] + 0.72], 0.03, 0.025, C.metal, 5);
    ant.glow.push({ g: new THREE.SphereGeometry(0.05, 6, 5).translate(top[0], top[1] + 0.35, top[2] + 0.75), c: C.glow });
  } else {
    put(ant, box(1.5, 0.9, 0.08, top[0], top[1] + 0.45, top[2]), C.shell2);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) ant.glow.push({ g: box(0.22, 0.2, 0.02, top[0] - 0.56 + i * 0.28, top[1] + 0.18 + j * 0.28, top[2] + 0.06), c: C.glow });
    for (const s of [-1, 1]) addStrut(ant.solid, [top[0], top[1], top[2]], [top[0] + s * 0.6, top[1] + 0.2, top[2] - 0.1], 0.03, 0.025, C.metal, 5);
  }
  addCylinder(ant.solid, 0.16, 0.16, 0.12, 10, top[0], top[1], top[2], 0, 0, 0, C.dark);

  /* belly drone bay with a hinged door and a stowed quad-rotor */
  if (p.droneBay) {
    put(body, box(1.0, 0.1, 1.3, 0, hipY + 0.18, 0.45), C.dark);
    const doorBone = Ly.get('bay_door', [0, hipY + 0.14, -0.2], 'body');
    put(doorBone, box(1.05, 0.07, 1.25, 0, hipY + 0.12, 0.45), C.shell2);
    addHazard(doorBone.solid, 0.7, 0.14, C.hazard, C.dark, mat(0, hipY + 0.07, 0.45, 0, -Math.PI / 2), 0.03);
    const dr = Ly.get('drone', [0, hipY + 0.2, 0.45], 'body');
    put(dr, box(0.42, 0.14, 0.42, 0, hipY + 0.28, 0.45), C.dark);
    for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
      addStrut(dr.solid, [0, hipY + 0.28, 0.45], [dx, hipY + 0.3, 0.45 + dz], 0.03, 0.025, C.metal, 5);
      dr.solid.push({ g: new THREE.TorusGeometry(0.17, 0.018, 4, 12).translate(dx, hipY + 0.33, 0.45 + dz), c: C.metal });
      for (let b = 0; b < 2; b++) dr.solid.push({ g: new THREE.BoxGeometry(0.3, 0.015, 0.05).rotateY(b * Math.PI / 2).translate(dx, hipY + 0.33, 0.45 + dz), c: C.vane });
    }
    dr.glow.push({ g: new THREE.SphereGeometry(0.035, 6, 5).translate(0, hipY + 0.22, 0.62), c: C.glow });
  }

  if (p.serviceDetails) {
    const sv = Ly.get('service_panels', [0, hipY, 0], 'body');
    for (const s of [-1, 1]) {
      put(sv, box(0.05, 0.42, 0.7, s * 0.985, hipY + 0.8, -0.55), C.shell2);
      for (const dy of [-0.15, 0.15]) for (const dz of [-0.24, 0.24]) addCylinder(sv.solid, 0.032, 0.032, 0.05, 6, s * 1.01, hipY + 0.8 + dy, -0.55 + dz, 0, 0, Math.PI / 2, C.metal);
      addWire(sv.solid, [s * 1.01, hipY + 1.3, 0.2], [s * 1.01, hipY + 1.3, 0.62], C.metal, 0.025, 5);
    }
    put(sv, box(0.5, 0.3, 0.2, 0, hipY + 1.45, -1.18), C.dark);
    sv.glow.push({ g: box(0.16, 0.1, 0.02, 0, hipY + 1.45, -1.29), c: C.glow });
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Strider',
  zones: {
    shell: '#7d8470', shell2: '#5b6151', metal: '#8a8780', dark: '#232523', rubber: '#171917', hydraulic: '#6f8f6a', vane: '#9aa08c', hazard: '#e3a21c', decal: '#eceade',
    glass: '#86b8c4', glow: '#9fe8ff', lamp: '#e8f6ff',
  },
  colorways: {
    'Neon Syndicate': { shell: '#14161f', shell2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', hydraulic: '#12d6ff', vane: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { shell: '#eaeff3', shell2: '#bcc7d0', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', hydraulic: '#2f6fd6', vane: '#d6dee5', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { shell: '#6e6450', shell2: '#4c4537', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', hydraulic: '#8a7440', vane: '#8c8470', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a9b74', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { shell: '#2a3b4f', shell2: '#1b2836', metal: '#b38f40', dark: '#151a1f', rubber: '#121416', hydraulic: '#d9ac3c', vane: '#c8b483', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#a8d8e8', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { shell: 'Shell', shell2: 'Second colour' },
  settings: {
    customText: stencil('EYE-3', 'on its sides'),
    strideHeight: { type: 'range', default: 9, min: 6, max: 11, step: 0.5, label: 'Height of its hips', affects: 'geometry', describe: 'How long its legs are.', unit: 'm' },
    opticSuite: { type: 'choice', default: 'Two lenses', label: 'Sees with', affects: 'geometry', options: ['One long lens', 'Two lenses', 'Many lenses'], describe: 'What its head looks with.' },
    mastType: { type: 'choice', default: 'Panel', label: 'On its mast', affects: 'geometry', options: ['Aerial', 'Dish', 'Panel'], describe: 'What stands on the mast on its back.' },
    droneBay: { type: 'toggle', default: true, label: 'Drone', affects: 'geometry', describe: 'A small drone waits in a bay under its belly.' },
    camoVanes: { type: 'toggle', default: true, label: 'Cooling vanes', affects: 'geometry', describe: 'Thin vanes along its back and its thighs carry its heat away.' },
    serviceDetails: SERVICE,
  },
  rig: {
    stride: walks({ legs: ON_TWO, step: 3.2, lift: 0.8, reach: 0.86, sink: 0.12, sway: 0.25 }),
    head: { axis: 'y', range: [-95, 95], driver: 'sweep', gain: 0.045, describe: 'Its head looks about.' },
    optics: { axis: 'x', range: [-30, 20], label: 'Lenses', describe: 'Its lenses look up (less) or down.' },
    mast: { axis: 'y', range: [0, 2.2], slide: true, describe: 'The mast on its back goes up.' },
    antenna: { axis: 'y', range: [0, 360], driver: 'spin', gain: 1, describe: 'What stands on its mast turns.' },
    bay_door: { axis: 'x', range: [0, 95], describe: 'The bay under its belly opens.' },
    drone: { axis: 'y', range: [-1.4, 0], slide: true, describe: 'Its drone comes down out of the bay.' },
  },
  lacks: (p) => [...(p.droneBay ? [] : ['bay_door', 'drone']), ...(p.mastType === 'Aerial' ? ['antenna'] : [])],
  build,
});
