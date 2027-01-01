/*
 * A small digger on four short legs, with two arms that take a tool each: a gripper, a drill or shears on the left; a bucket,
 * an auger or a breaker on the right. A blade at its back props it while it digs.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { CROSSWISE, SERVICE, TAU, V3, addCylinder, addExtrusion, addHazard, addHose, addLadder, addPane, addPiston,
  addRam, addStrut, addWire, box, ik2, lettering, mat, mix, put, stencil, walks, robot } from './kit.mjs';

const decal = lettering(0.035);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const deck = 1.55, reach = p.armReach;

  /* compact hull over four short legs */
  addExtrusion(body.solid, [[-1.9, deck - 0.5], [1.6, deck - 0.5], [1.9, deck + 0.1], [1.6, deck + 0.95], [-1.7, deck + 0.95], [-2.0, deck + 0.2]], 2.5, C.paint, [0, 0, 0], -Math.PI / 2, 0.04);
  put(body, box(2.2, 0.22, 3.6, 0, deck - 0.62, -0.1), C.dark);
  for (const s of [-1, 1]) {
    put(body, box(0.08, 0.5, 2.2, s * 1.28, deck + 0.3, -0.2), C.trim);
    decal(body.solid, p.customText, 0.27, s * 1.33, deck + 0.32, 0.1, s * Math.PI / 2, C.paint);
    addHazard(body.solid, 0.9, 0.2, C.hazard, C.dark, mat(s * 1.33, deck - 0.26, 0.9, s * Math.PI / 2), 0.03);
  }
  for (const [k, sx, sz] of [['fl', -1, 1], ['fr', 1, 1], ['bl', -1, -1], ['br', 1, -1]]) {
    const H = [sx * 1.0, deck - 0.6, sz * 1.25], F = [sx * 1.55, 0.22, sz * 1.65];
    const l = V3(H).distanceTo(V3(F)) * 0.62 + 0.2, Kn = ik2(H, F, l, l, [sx, 0.8, sz * 0.3]);
    const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, F, 'knee_' + k);
    leg.solid.push({ g: new THREE.SphereGeometry(0.26, 9, 6).translate(H[0], H[1], H[2]), c: C.metal });
    addStrut(leg.solid, H, Kn, 0.23, 0.19, C.paint2, 7);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.12, [sx * 0.22, 0.14, 0]), mix(Kn, F, 0.3, [sx * 0.2, 0, 0]), 0.06, C.metal, C.hydraulic);
    knee.solid.push({ g: new THREE.SphereGeometry(0.2, 9, 6).translate(Kn[0], Kn[1], Kn[2]), c: C.metal });
    addStrut(knee.solid, Kn, F, 0.18, 0.14, C.paint, 7);
    put(foot, box(0.8, 0.22, 1.1, F[0], 0.11, F[2]), C.dark);
    for (const gx of [-0.24, 0.24]) put(foot, box(0.2, 0.1, 1.0, F[0] + gx, 0.04, F[2]), C.rubber);
  }

  /* cab: open roll cage or glazed; seat, console and operator sit inside either way */
  const cab = { x0: -0.95, x1: 0.95, y0: deck + 0.45, y1: deck + 2.3, z0: -0.9, z1: 0.95 };
  put(body, box(2.0, 0.12, 1.95, 0, cab.y0, 0.02), C.dark);
  put(body, box(2.1, 0.16, 2.05, 0, cab.y1 + 0.08, 0.02), C.paint2);
  for (const [x, z] of [[cab.x0, cab.z0], [cab.x1, cab.z0], [cab.x0, cab.z1], [cab.x1, cab.z1]]) addStrut(body.solid, [x, cab.y0, z], [x, cab.y1, z], 0.07, 0.07, C.hazard, 6);
  for (const y of [cab.y0 + 0.5, cab.y1 - 0.1]) {
    for (const s of [-1, 1]) addWire(body.solid, [s * 0.95, y, cab.z0], [s * 0.95, y, cab.z1], C.hazard, 0.04, 5);
    addWire(body.solid, [-0.95, y, cab.z0], [0.95, y, cab.z0], C.hazard, 0.04, 5);
  }
  if (p.cabType === 'Glazed') {
    addPane(body.glass, [[-0.88, cab.y1 - 0.12, cab.z1], [0.88, cab.y1 - 0.12, cab.z1], [0.88, cab.y0 + 0.2, cab.z1 + 0.04], [-0.88, cab.y0 + 0.2, cab.z1 + 0.04]], C.glass);
    addPane(body.glass, [[0.95, cab.y1 - 0.14, cab.z1 - 0.08], [0.95, cab.y1 - 0.14, cab.z0 + 0.08], [0.95, cab.y0 + 0.25, cab.z0 + 0.08], [0.95, cab.y0 + 0.25, cab.z1 - 0.08]], C.glass);
    put(body, box(1.94, 0.1, 0.12, 0, cab.y0 + 0.16, cab.z1 + 0.03), C.paint2);
    addWire(body.solid, [0.5, cab.y0 + 0.3, cab.z1 + 0.03], [-0.2, cab.y1 - 0.25, cab.z1 - 0.01], C.dark, 0.02, 5);
  }
  const door = Ly.get('cab_door', [cab.x0, cab.y0, cab.z0 + 0.1], 'body');
  if (p.cabType === 'Glazed') addPane(door.glass, [[cab.x0, cab.y1 - 0.14, cab.z1 - 0.08], [cab.x0, cab.y1 - 0.14, cab.z0 + 0.08], [cab.x0, cab.y0 + 0.25, cab.z0 + 0.08], [cab.x0, cab.y0 + 0.25, cab.z1 - 0.08]], C.glass);
  put(door, box(0.07, 0.42, 1.7, cab.x0, cab.y0 + 0.25, 0.02), C.paint);
  addWire(door.solid, [cab.x0 - 0.09, cab.y0 + 0.85, -0.3], [cab.x0 - 0.09, cab.y0 + 0.85, 0.1], C.metal, 0.028, 5);
  put(body, box(0.56, 0.1, 0.54, 0, cab.y0 + 0.44, -0.25), C.dark);
  put(body, box(0.56, 0.62, 0.1, 0, cab.y0 + 0.78, -0.52), C.dark);
  addStrut(body.solid, [0, cab.y0 + 0.06, -0.25], [0, cab.y0 + 0.4, -0.25], 0.08, 0.07, C.metal, 6);
  body.solid.push({ g: new THREE.CapsuleGeometry(0.16, 0.36, 3, 8).translate(0, cab.y0 + 0.95, -0.22), c: C.trim });
  body.solid.push({ g: new THREE.SphereGeometry(0.14, 10, 6).translate(0, cab.y0 + 1.31, -0.18), c: C.hazard });
  for (const s of [-1, 1]) {
    addStrut(body.solid, [s * 0.3, cab.y0 + 0.5, 0.18], [s * 0.3, cab.y0 + 0.84, 0.4], 0.034, 0.03, C.metal, 5);
    body.solid.push({ g: new THREE.SphereGeometry(0.05, 6, 5).translate(s * 0.3, cab.y0 + 0.87, 0.42), c: C.dark });
    addWire(body.solid, [s * 0.15, cab.y0 + 1.03, -0.12], [s * 0.28, cab.y0 + 0.88, 0.38], C.trim, 0.038, 5);
  }
  put(body, box(0.72, 0.12, 0.26, 0, cab.y0 + 0.4, 0.74), C.dark);
  body.glow.push({ g: box(0.44, 0.02, 0.14, 0, cab.y0 + 0.47, 0.74), c: C.glow });
  addLadder(body.solid, cab.x0 - 0.3, 0.45, deck + 0.4, -0.5, 0.42, C.metal);
  for (const s of [-1, 1]) {
    put(body, box(0.36, 0.18, 0.22, s * 1.1, cab.y1 + 0.16, 0.9), C.dark);
    body.glow.push({ g: box(0.26, 0.1, 0.02, s * 1.1, cab.y1 + 0.16, 1.02), c: C.lamp });
  }
  const beacon = Ly.get('beacon', [0.72, cab.y1 + 0.24, -0.6], 'body');
  addCylinder(beacon.solid, 0.1, 0.12, 0.08, 10, 0.72, cab.y1 + 0.24, -0.6, 0, 0, 0, C.dark);
  beacon.glass.push({ g: new THREE.SphereGeometry(0.11, 10, 6, 0, TAU, 0, Math.PI / 2).translate(0.72, cab.y1 + 0.27, -0.6), c: C.hazard });
  beacon.glow.push({ g: box(0.13, 0.06, 0.03, 0.72, cab.y1 + 0.35, -0.53), c: C.lamp });

  /* two mirrored work arms with interchangeable tools */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'l' : 'r', kind = s < 0 ? p.leftTool : p.rightTool;
    const Sh = [s * 1.28, deck + 0.75, 0.75];
    const E = [s * 1.55, deck + 0.3, 0.75 + reach * 0.45];
    const W = [s * 1.42, deck + 0.05, 0.75 + reach];
    const arm = Ly.get('arm_' + k, Sh, 'body'), fore = Ly.get('fore_' + k, E, 'arm_' + k), tool = Ly.get('tool_' + k, W, 'fore_' + k);
    addCylinder(arm.solid, 0.3, 0.32, 0.4, 12, Sh[0], Sh[1], Sh[2], 0, 0, Math.PI / 2, C.metal);
    addStrut(arm.solid, Sh, E, 0.23, 0.19, C.paint, 7);
    addExtrusion(arm.solid, [[Sh[2] + 0.1, Sh[1] + 0.18], [E[2] - 0.2, E[1] + 0.2], [E[2] - 0.2, E[1] - 0.02], [Sh[2] + 0.1, Sh[1] - 0.05]], 0.2, C.paint2, [s * 1.42, 0, 0], -Math.PI / 2, 0.02);
    addRam(Ly, body, arm, `arm_ram_${k}`, [s * 1.2, deck + 0.95, 0.1], mix(Sh, E, 0.72, [0, 0.22, 0]), 0.075, C.metal, C.hydraulic);
    addHose(arm.solid, [mix(Sh, E, 0.1, [s * 0.18, -0.12, 0]), mix(Sh, E, 0.85, [s * 0.2, -0.1, 0]), mix(E, W, 0.04, [s * 0.18, -0.1, 0])], C.dark, 0.028, 12);
    fore.solid.push({ g: new THREE.SphereGeometry(0.22, 9, 6).translate(E[0], E[1], E[2]), c: C.metal });
    addStrut(fore.solid, E, W, 0.19, 0.15, C.paint, 7);
    addPiston(fore.solid, mix(E, W, 0.08, [0, 0.24, 0]), mix(E, W, 0.78, [0, 0.12, 0]), 0.055, C.metal, C.hydraulic);
    addCylinder(fore.solid, 0.17, 0.17, 0.26, 10, W[0], W[1], W[2], 0, 0, Math.PI / 2, C.metal);
    if (kind === 'Gripper') {
      put(tool, box(0.34, 0.3, 0.3, W[0], W[1], W[2] + 0.2), C.dark);
      for (const q of [-1, 1]) {
        put(tool, box(0.08, 0.4, 0.62, W[0] + q * 0.22, W[1] - 0.04, W[2] + 0.6), C.metal);
        put(tool, box(0.12, 0.42, 0.1, W[0] + q * 0.2, W[1] - 0.04, W[2] + 0.92), C.hazard);
      }
      addPiston(tool.solid, [W[0] - 0.18, W[1] + 0.18, W[2] + 0.18], [W[0] + 0.18, W[1] + 0.18, W[2] + 0.5], 0.03, C.metal, C.hydraulic);
    } else if (kind === 'Drill') {
      addCylinder(tool.solid, 0.2, 0.22, 0.6, 12, W[0], W[1], W[2] + 0.34, Math.PI / 2, 0, 0, C.dark);
      addCylinder(tool.solid, 0.1, 0.13, 1.0, 10, W[0], W[1], W[2] + 1.1, Math.PI / 2, 0, 0, C.metal);
      for (let i = 0; i < 7; i++) tool.solid.push({ g: new THREE.BoxGeometry(0.26, 0.05, 0.12).rotateZ(i * 0.9).translate(W[0], W[1], W[2] + 0.72 + i * 0.12), c: C.metal });
      tool.solid.push({ g: new THREE.ConeGeometry(0.1, 0.26, 6).rotateX(Math.PI / 2).translate(W[0], W[1], W[2] + 1.72), c: C.hazard });
    } else if (kind === 'Shears') {
      put(tool, box(0.32, 0.36, 0.42, W[0], W[1], W[2] + 0.24), C.dark);
      for (const q of [-1, 1]) addExtrusion(tool.solid, [[W[2] + 0.4, W[1] + q * 0.06], [W[2] + 1.15, W[1] + q * 0.3], [W[2] + 1.2, W[1] + q * 0.16], [W[2] + 0.42, W[1] - q * 0.04]], 0.1, C.metal, [W[0], 0, 0], -Math.PI / 2, 0.015);
      addPiston(tool.solid, [W[0] + 0.2, W[1] + 0.2, W[2] + 0.2], [W[0] + 0.12, W[1] + 0.02, W[2] + 0.66], 0.032, C.metal, C.hydraulic);
    } else if (kind === 'Bucket') {
      const shell = [[0.1, -0.05], [0.95, -0.2], [1.0, -0.78], [0.12, -0.92], [-0.12, -0.5]];
      addExtrusion(tool.solid, shell.map(([a, b]) => [W[2] + a, W[1] + b]), 0.92, C.paint2, [W[0], 0, 0], -Math.PI / 2, 0.02);
      for (let i = -2; i <= 2; i++) tool.solid.push({ g: new THREE.ConeGeometry(0.075, 0.26, 4).rotateX(-Math.PI / 2).translate(W[0] + i * 0.2, W[1] - 0.85, W[2] + 1.1), c: C.metal });
      addStrut(tool.solid, [W[0], W[1], W[2] + 0.04], [W[0], W[1] - 0.2, W[2] + 0.3], 0.1, 0.09, C.metal, 6);
    } else if (kind === 'Auger') {
      addCylinder(tool.solid, 0.22, 0.24, 0.42, 12, W[0], W[1] - 0.2, W[2] + 0.18, 0, 0, 0, C.dark);
      addCylinder(tool.solid, 0.08, 0.08, 1.5, 10, W[0], W[1] - 1.1, W[2] + 0.18, 0, 0, 0, C.metal);
      for (let i = 0; i < 12; i++) {
        const a = i * 0.62;
        tool.solid.push({ g: new THREE.BoxGeometry(0.42, 0.04, 0.16).rotateY(a).translate(W[0], W[1] - 0.45 - i * 0.11, W[2] + 0.18), c: C.hazard });
      }
      tool.solid.push({ g: new THREE.ConeGeometry(0.1, 0.3, 6).rotateX(Math.PI).translate(W[0], W[1] - 1.95, W[2] + 0.18), c: C.metal });
    } else {
      addCylinder(tool.solid, 0.24, 0.26, 0.7, 12, W[0], W[1] - 0.3, W[2] + 0.16, 0, 0, 0, C.dark);
      addCylinder(tool.solid, 0.12, 0.12, 1.1, 10, W[0], W[1] - 1.1, W[2] + 0.16, 0, 0, 0, C.metal);
      tool.solid.push({ g: new THREE.ConeGeometry(0.13, 0.3, 6).rotateX(Math.PI).translate(W[0], W[1] - 1.78, W[2] + 0.16), c: C.hazard });
      for (const q of [-1, 1]) addWire(tool.solid, [W[0] + q * 0.2, W[1] - 0.1, W[2] + 0.16], [W[0] + q * 0.12, W[1] - 0.72, W[2] + 0.16], C.metal, 0.025, 4);
    }
  }

  /* rear stabilizer blade, planted just on the ground */
  if (p.stabilizer) {
    const sb = Ly.get('blade', [0, deck - 0.45, -1.85], 'body');
    put(sb, box(2.3, 0.5, 0.22, 0, 0.3, -2.45), C.paint2);
    addHazard(sb.solid, 2.0, 0.22, C.hazard, C.dark, mat(0, 0.3, -2.57, Math.PI), 0.03);
    for (const s of [-1, 1]) {
      addStrut(sb.solid, [s * 0.8, deck - 0.45, -1.85], [s * 0.8, 0.42, -2.4], 0.11, 0.09, C.metal, 6);
      addRam(Ly, body, sb, `blade_ram${s}`, [s * 0.55, deck + 0.1, -1.7], [s * 0.78, 0.6, -2.3], 0.05, C.metal, C.hydraulic);
    }
  }

  if (p.serviceDetails) {
    const rack = Ly.get('roof_rack', [0, cab.y1 + 0.18, 0], 'body');
    for (const s of [-1, 1]) addWire(rack.solid, [s * 0.86, cab.y1 + 0.3, -0.75], [s * 0.86, cab.y1 + 0.3, 0.8], C.metal, 0.028, 5);
    for (const z of [-0.7, 0.0, 0.75]) addWire(rack.solid, [-0.86, cab.y1 + 0.3, z], [0.86, cab.y1 + 0.3, z], C.metal, 0.025, 5);
    put(rack, box(0.9, 0.18, 0.4, -0.2, cab.y1 + 0.4, -0.3), C.dark);
    const sv = Ly.get('service_panels', [0, deck, 0], 'body');
    addCylinder(sv.solid, 0.3, 0.3, 0.3, 12, -1.15, deck + 0.3, -1.3, 0, 0, Math.PI / 2, C.metal);
    for (let i = 0; i < 4; i++) addCylinder(sv.solid, 0.26 - i * 0.015, 0.26 - i * 0.015, 0.2, 10, -1.15, deck + 0.3, -1.3, 0, 0, Math.PI / 2, C.dark);
    put(sv, box(0.7, 0.4, 0.5, 1.1, deck + 0.3, -1.35), C.dark);
    for (const s of [-1, 1]) {
      put(sv, box(0.05, 0.4, 0.8, s * 1.33, deck + 0.1, -1.1), C.paint2);
      for (const dz of [-0.28, 0.28]) addCylinder(sv.solid, 0.035, 0.035, 0.05, 6, s * 1.36, deck + 0.1, -1.1 + dz, 0, 0, Math.PI / 2, C.metal);
    }
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Walking worker',
  zones: {
    paint: '#d2a52a', paint2: '#9c7a17', metal: '#8a8780', dark: '#2b2824', rubber: '#1d1b19', hydraulic: '#4f6470', trim: '#3c4a52', hazard: '#e3a21c', glass: '#7fa3a0',
    glow: '#ffd79a', lamp: '#fff0cf',
  },
  colorways: {
    'Neon Syndicate': { paint: '#14161f', paint2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', hydraulic: '#12d6ff', trim: '#ff1fb4', hazard: '#00e5ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { paint: '#edf1f4', paint2: '#2f6fd6', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', hydraulic: '#7d8a95', trim: '#1d4f9c', hazard: '#ffd400', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { paint: '#a8601c', paint2: '#6e3d12', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', hydraulic: '#4a4a44', trim: '#5f6340', hazard: '#c9a227', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { paint: '#8e0f1e', paint2: '#5e0a14', metal: '#b38f40', dark: '#1d1315', rubber: '#141210', hydraulic: '#7a6230', trim: '#d9ac3c', hazard: '#e8c24a', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { paint: 'Paint', paint2: 'Second paint', trim: 'Panels' },
  settings: {
    customText: stencil('WORK-9', 'on its sides'),
    leftTool: { type: 'choice', default: 'Gripper', label: 'Left tool', affects: 'geometry', options: ['Gripper', 'Drill', 'Shears'], describe: 'What its left arm works with.' },
    rightTool: { type: 'choice', default: 'Bucket', label: 'Right tool', affects: 'geometry', options: ['Bucket', 'Auger', 'Breaker'], describe: 'What its right arm works with.' },
    armReach: { type: 'range', default: 3.2, min: 2.4, max: 4.6, step: 0.2, label: 'Arms', affects: 'geometry', describe: 'How far its arms reach.', unit: 'm' },
    cabType: { type: 'choice', default: 'Open', label: 'Cab', affects: 'geometry', options: ['Open', 'Glazed'], describe: 'A roll cage for fair weather, or glass all round against dust and rain.' },
    stabilizer: { type: 'toggle', default: true, label: 'Blade', affects: 'geometry', describe: 'A blade at its back that props it while it works.' },
    serviceDetails: SERVICE,
  },
  rig: {
    stride: walks({ legs: CROSSWISE, step: 0.9, lift: 0.2, reach: 2.25, sink: 0.03 }),
    arm_l: { axis: 'x', range: [-45, 35], label: 'Left arm', describe: 'Its left arm goes up (less) or down.' },
    arm_r: { axis: 'x', range: [-45, 35], label: 'Right arm', describe: 'Its right arm goes up (less) or down.' },
    fore_l: { axis: 'x', range: [0, 70], label: 'Left forearm', describe: 'Its left forearm bends down.' },
    fore_r: { axis: 'x', range: [0, 70], label: 'Right forearm', describe: 'Its right forearm bends down.' },
    tool_l: { axis: 'x', range: [-40, 40], label: 'Left tool', describe: 'The tool on its left arm tips.' },
    tool_r: { axis: 'x', range: [-40, 40], label: 'Right tool', describe: 'The tool on its right arm tips.' },
    blade: { axis: 'x', range: [0, 45], describe: 'Its blade lifts off the ground.' },
    beacon: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3.6, describe: 'The beacon on its roof turns.' },
    cab_door: { axis: 'y', range: [0, 95], describe: 'The door of its cab opens.' },
  },
  lacks: (p) => (p.stabilizer ? [] : ['blade']),
  build,
});
