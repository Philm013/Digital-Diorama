/*
 * A mule of steel: it carries boxes, drums or medical cases on both flanks over ground no cart can cross, and finds its own
 * way with the lenses in its head.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { CROSSWISE, SERVICE, addCylinder, addExtrusion, addEye, addHazard, addHose, addRam, addStrut, addWire, box,
  ik2, lettering, mat, mix, put, stencil, walks, robot } from './kit.mjs';

const decal = lettering(0.03);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const low = p.gait === 'Kneeling', spineY = low ? 0.78 : 1.25;

  /* spine chassis: faceted shell over a visible frame */
  addExtrusion(body.solid, [[-1.5, -0.3], [1.35, -0.3], [1.55, 0.1], [1.35, 0.45], [-1.45, 0.45], [-1.65, 0.08]], 1.08, C.shell, [0, spineY, 0], -Math.PI / 2, 0.03);
  put(body, box(0.95, 0.2, 2.9, 0, spineY - 0.34, -0.05), C.dark);
  for (let z = -1.3; z <= 1.2; z += 0.52) put(body, box(1.14, 0.1, 0.07, 0, spineY - 0.24, z), C.metal);
  for (const s of [-1, 1]) {
    put(body, box(0.07, 0.42, 2.5, s * 0.56, spineY + 0.08, -0.1), C.shell2);
    decal(body.solid, p.customText, 0.22, s * 0.605, spineY + 0.1, -0.5, s * Math.PI / 2, C.decal);
    addHazard(body.solid, 0.7, 0.16, C.hazard, C.dark, mat(s * 0.605, spineY - 0.2, 0.7, s * Math.PI / 2), 0.03);
  }

  /* four digitigrade legs, all feet flat on the floor */
  for (const [k, sx, sz] of [['fl', -1, 1], ['fr', 1, 1], ['bl', -1, -1], ['br', 1, -1]]) {
    const ahead = !low ? 0.1 : sz > 0 ? 0.3 : 0.2;
    const H = [sx * 0.52, spineY - 0.2, sz * 1.1];
    const F = [sx * 0.72, 0.1, sz * (1.35 + ahead)];
    const Hk = [F[0], F[1] + 0.42, F[2] - sz * 0.28];
    const Kn = ik2(H, Hk, 0.62, 0.64, [0, 0, sz]);
    const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, Hk, 'knee_' + k);
    leg.solid.push({ g: new THREE.SphereGeometry(0.17, 9, 6).translate(H[0], H[1], H[2]), c: C.metal });
    addCylinder(leg.solid, 0.19, 0.19, 0.28, 10, H[0], H[1], H[2], 0, 0, Math.PI / 2, C.dark);
    addStrut(leg.solid, H, Kn, 0.14, 0.11, C.shell2, 7);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.14, [sx * 0.14, 0.1, 0]), mix(Kn, Hk, 0.4, [sx * 0.12, 0, 0]), 0.04, C.metal, C.hydraulic);
    knee.solid.push({ g: new THREE.SphereGeometry(0.13, 9, 6).translate(Kn[0], Kn[1], Kn[2]), c: C.metal });
    addStrut(knee.solid, Kn, Hk, 0.11, 0.08, C.shell, 6);
    addStrut(foot.solid, Hk, F, 0.07, 0.06, C.dark, 6);
    addCylinder(foot.solid, 0.17, 0.2, 0.08, 10, F[0], F[1] - 0.04, F[2], 0, 0, 0, C.rubber);
    addCylinder(knee.solid, 0.1, 0.1, 0.1, 8, Kn[0] + sx * 0.12, Kn[1], Kn[2], 0, 0, Math.PI / 2, C.hazard);
  }

  /* cargo rails and clip-on pods; each pod is its own detachable bone */
  const n = Math.round(p.podCount), perSide = Math.ceil(n / 2);
  for (const s of [-1, 1]) addWire(body.solid, [s * 0.66, spineY + 0.3, -1.25], [s * 0.66, spineY + 0.3, 1.15], C.metal, 0.035, 5);
  for (let i = 0; i < n; i++) {
    const s = i % 2 === 0 ? -1 : 1, slot = Math.floor(i / 2);
    const z = perSide > 1 ? -1.0 + slot * (2.0 / (perSide - 1)) : 0;
    const pod = Ly.get('pod_' + (i + 1), [s * 0.78, spineY + 0.1, z], 'body');
    addStrut(pod.solid, [s * 0.6, spineY + 0.28, z], [s * 0.78, spineY + 0.22, z], 0.045, 0.04, C.metal, 5);
    if (p.podType === 'Drums') {
      addCylinder(pod.solid, 0.26, 0.26, 0.86, 12, s * 0.86, spineY - 0.02, z, 0, 0, Math.PI / 2, C.pod);
      for (const dz of [-0.3, 0.3]) pod.solid.push({ g: new THREE.TorusGeometry(0.27, 0.025, 5, 12).rotateY(Math.PI / 2).translate(s * 0.86, spineY - 0.02, z + dz), c: C.metal });
      addCylinder(pod.solid, 0.06, 0.06, 0.1, 6, s * 0.86, spineY + 0.28, z, 0, 0, 0, C.hazard);
    } else if (p.podType === 'Medical cases') {
      put(pod, box(0.42, 0.5, 0.82, s * 0.86, spineY - 0.02, z), C.pod);
      put(pod, box(0.08, 0.3, 0.08, s * 1.08, spineY - 0.02, z), C.hazard);
      put(pod, box(0.08, 0.08, 0.3, s * 1.08, spineY - 0.02, z), C.hazard);
      pod.glow.push({ g: box(0.02, 0.05, 0.2, s * 1.08, spineY + 0.18, z), c: C.glow });
    } else {
      put(pod, box(0.44, 0.52, 0.8, s * 0.86, spineY - 0.02, z), C.pod);
      for (const dy of [-0.14, 0.14]) put(pod, box(0.46, 0.05, 0.72, s * 0.86, spineY - 0.02 + dy, z), C.shell2);
      decal(pod.solid, 'SUP', 0.12, s * 1.09, spineY - 0.02, z, s * Math.PI / 2, C.decal);
    }
    addWire(pod.solid, [s * 0.66, spineY + 0.26, z - 0.3], [s * 0.66, spineY + 0.26, z + 0.3], C.hazard, 0.022, 4);
  }

  /* stowage hatch on the spine, plus optional weather canopy */
  const hatch = Ly.get('hatch', [0, spineY + 0.47, -0.95], 'body');
  put(hatch, box(0.92, 0.07, 0.8, 0, spineY + 0.49, -0.55), C.shell2);
  addHazard(hatch.solid, 0.6, 0.12, C.hazard, C.dark, mat(0, spineY + 0.54, -0.55, 0, -Math.PI / 2), 0.03);
  for (const s of [-1, 1]) addCylinder(hatch.solid, 0.05, 0.05, 0.1, 6, s * 0.3, spineY + 0.47, -0.95, 0, 0, Math.PI / 2, C.metal);
  if (p.canopy) {
    const can = Ly.get('canopy', [0, spineY + 0.45, 0], 'body');
    for (const z of [-0.85, 0.0, 0.85]) {
      for (const s of [-1, 1]) addStrut(can.solid, [s * 0.52, spineY + 0.44, z], [s * 0.42, spineY + 1.0, z], 0.028, 0.025, C.metal, 5);
      addWire(can.solid, [-0.42, spineY + 1.0, z], [0.42, spineY + 1.0, z], C.metal, 0.025, 5);
    }
    put(can, box(0.92, 0.05, 1.95, 0, spineY + 1.03, 0), C.shell2);
    for (const s of [-1, 1]) addWire(can.solid, [s * 0.42, spineY + 1.0, -0.9], [s * 0.42, spineY + 1.0, 0.9], C.metal, 0.022, 5);
  }

  /* sensor head on a short neck */
  const neck = [0, spineY + 0.4, 1.3], head = Ly.get('head', [0, spineY + 0.62, 1.42], 'body');
  addStrut(body.solid, [0, spineY + 0.2, 1.2], neck, 0.1, 0.09, C.metal, 6);
  addCylinder(body.solid, 0.12, 0.12, 0.18, 10, neck[0], neck[1], neck[2], 0, 0, Math.PI / 2, C.dark);
  addExtrusion(head.solid, [[1.26, spineY + 0.48], [1.66, spineY + 0.52], [1.72, spineY + 0.76], [1.3, spineY + 0.82]], 0.6, C.shell, [0, 0, 0], -Math.PI / 2, 0.02);
  addEye(head, [-0.17, spineY + 0.65, 1.7], 0.1, C, 0);
  addEye(head, [0.17, spineY + 0.65, 1.7], 0.1, C, 0);
  head.glow.push({ g: box(0.34, 0.05, 0.02, 0, spineY + 0.8, 1.69), c: C.lamp });
  const ant = Ly.get('antenna', [0.2, spineY + 0.8, 1.32], 'head');
  addWire(ant.solid, [0.2, spineY + 0.8, 1.32], [0.24, spineY + 1.75, 1.2], C.dark, 0.016, 4);
  ant.glow.push({ g: new THREE.SphereGeometry(0.035, 6, 5).translate(0.24, spineY + 1.78, 1.19), c: C.lamp });
  body.glow.push({ g: box(0.2, 0.05, 0.02, 0, spineY + 0.2, -1.42), c: C.glow });

  if (p.serviceDetails) {
    const sv = Ly.get('service_panels', [0, spineY, 0], 'body');
    addCylinder(sv.solid, 0.2, 0.2, 0.5, 10, 0, spineY - 0.3, -1.1, 0, 0, Math.PI / 2, C.metal);
    addHose(sv.solid, [[0.2, spineY - 0.3, -1.1], [0.42, spineY - 0.15, -0.6], [0.3, spineY - 0.3, 0.1]], C.dark, 0.028, 10);
    for (const s of [-1, 1]) {
      put(sv, box(0.05, 0.26, 0.46, s * 0.595, spineY - 0.12, 0.85), C.shell2);
      for (const dz of [-0.16, 0.16]) addCylinder(sv.solid, 0.03, 0.03, 0.05, 6, s * 0.62, spineY - 0.12, 0.85 + dz, 0, 0, Math.PI / 2, C.metal);
    }
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Pack robot',
  zones: {
    shell: '#5d6f4f', shell2: '#44523a', metal: '#8a8780', dark: '#262421', rubber: '#1b1917', hydraulic: '#c8972c', pod: '#c9c2ad', hazard: '#e3a21c', decal: '#f2efe4',
    glass: '#7fa3a0', glow: '#ffd79a', lamp: '#fff0cf',
  },
  colorways: {
    'Neon Syndicate': { shell: '#14161f', shell2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', hydraulic: '#12d6ff', pod: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { shell: '#e8edf1', shell2: '#b7c3cc', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', hydraulic: '#2f6fd6', pod: '#ffffff', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { shell: '#6b5f45', shell2: '#4a4231', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', hydraulic: '#c9a227', pod: '#9a7c4e', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { shell: '#5e1420', shell2: '#410d16', metal: '#b38f40', dark: '#1a1214', rubber: '#141210', hydraulic: '#d9ac3c', pod: '#e8dcbb', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { shell: 'Shell', shell2: 'Second colour', pod: 'Loads' },
  settings: {
    customText: stencil('MULE-6', 'on its flanks'),
    podType: { type: 'choice', default: 'Boxes', label: 'Carries', affects: 'geometry', options: ['Boxes', 'Drums', 'Medical cases'], describe: 'What hangs on its rails.' },
    podCount: { type: 'range', default: 4, min: 2, max: 6, step: 1, label: 'Loads', affects: 'geometry', describe: 'How many of them it carries.' },
    gait: { type: 'choice', default: 'Upright', label: 'Stands', affects: 'geometry', options: ['Upright', 'Kneeling'], describe: 'Upright, or low to be loaded.' },
    canopy: { type: 'toggle', default: true, label: 'Roof', affects: 'geometry', describe: 'A light roof on hoops keeps rain off the load.' },
    serviceDetails: SERVICE,
  },
  rig: {
    stride: walks({ legs: CROSSWISE, step: 0.75, lift: 0.16, reach: 1.6, stance: 0.55, sink: 0.02 }),
    head: { axis: 'y', range: [-70, 70], driver: 'sweep', gain: 0.06, describe: 'Its head looks about.' },
    antenna: { axis: 'x', range: [-60, 0], describe: 'Its aerial folds back.' },
    hatch: { axis: 'x', range: [-80, 0], describe: 'The hatch in its back opens.' },
    pods: { axis: 'y', range: [-0.4, 0], slide: true, nodes: ['pod_1', 'pod_2', 'pod_3', 'pod_4', 'pod_5', 'pod_6'], label: 'Unload', describe: 'Its loads come down off their rails.' },
  },
  build,
});
