/*
 * A lorry on four or six legs: a long deck with twist locks for containers, a cab in front, a loading crane behind it and
 * a ramp at the back that folds down in two leaves.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { BY_THREES, SERVICE, TAU, V3, addCylinder, addExtrusion, addHazard, addHose, addLadder, addPane, addRail,
  addRam, addRope, addStrut, addWire, box, hang, ik2, lettering, mat, mix, put, stencil, walks, robot } from './kit.mjs';

const decal = lettering(0.04);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const L = p.deckLength, half = L / 2, deck = 3.15, pairs = Math.round(p.legPairs);

  /* spine frame + deck plate with twist locks */
  put(body, box(3.6, 0.75, L, 0, deck - 0.38, 0), C.paint2);
  put(body, box(4.3, 0.2, L, 0, deck + 0.1, 0), C.metal);
  for (let z = -half + 0.8; z < half; z += 1.2) put(body, box(4.24, 0.05, 0.12, 0, deck + 0.22, z), C.dark);
  for (const s of [-1, 1]) {
    put(body, box(0.22, 0.52, L, s * 2.14, deck + 0.3, 0), C.paint);
    addHazard(body.solid, L * 0.42, 0.34, C.hazard, C.dark, mat(s * 2.26, deck - 0.3, -L * 0.18, s * Math.PI / 2));
    decal(body.solid, p.customText, 0.42, s * 2.27, deck + 0.32, L * 0.2, s * Math.PI / 2, C.decal);
    for (let z = -half + 1.5; z < half - 1; z += 2.4) {                      // lashing rings along the deck edge
      body.solid.push({ g: new THREE.TorusGeometry(0.11, 0.028, 5, 10).rotateY(Math.PI / 2).translate(s * 2.27, deck + 0.14, z), c: C.metal });
    }
  }
  const slots = [];
  for (let i = 0; i < 3; i++) slots.push(-half + 2.6 + i * ((L - 4.6) / 2.4));
  for (const z of slots) for (const s of [-1, 1]) for (const dz of [-1.1, 1.1]) addCylinder(body.solid, 0.14, 0.16, 0.14, 8, s * 1.25, deck + 0.26, z + dz, 0, 0, 0, C.hazard);

  /* walking legs: two or three pairs, every foot flat on the ground */
  const rows = pairs === 3 ? [half - 4.2, 0.2, -half + 2.4] : [half - 4.0, -half + 2.6];
  const keys = pairs === 3 ? [['fl', 'fr'], ['ml', 'mr'], ['bl', 'br']] : [['fl', 'fr'], ['ml', 'mr']];
  rows.forEach((z, i) => {
    for (const [k, sx] of [[keys[i][0], -1], [keys[i][1], 1]]) {
      const H = [sx * 1.75, deck - 0.55, z], F = [sx * 2.75, 0.34, z - 0.35];
      const l = V3(H).distanceTo(V3(F)) * 0.6 + 0.3, Kn = ik2(H, F, l, l, [sx, 0.8, 0.2]);
      const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, F, 'knee_' + k);
      leg.solid.push({ g: new THREE.SphereGeometry(0.44, 9, 6).translate(H[0], H[1], H[2]), c: C.metal });
      addCylinder(leg.solid, 0.48, 0.48, 0.7, 12, H[0], H[1], H[2], 0, 0, Math.PI / 2, C.dark);
      addStrut(leg.solid, H, Kn, 0.4, 0.33, C.paint, 8);
      addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.12, [sx * 0.4, 0.2, 0]), mix(Kn, F, 0.3, [sx * 0.34, 0, 0]), 0.1, C.metal, C.hydraulic);
      addHose(leg.solid, [mix(H, Kn, 0.06, [sx * 0.3, 0.22, -0.26]), mix(Kn, F, 0.04, [sx * 0.32, 0, -0.22])], C.dark, 0.045, 10);
      knee.solid.push({ g: new THREE.SphereGeometry(0.35, 9, 6).translate(Kn[0], Kn[1], Kn[2]), c: C.metal });
      addStrut(knee.solid, Kn, F, 0.3, 0.24, C.paint2, 7);
      put(foot, box(1.3, 0.32, 1.7, F[0], 0.17, F[2]), C.dark);
      for (const gx of [-0.42, 0, 0.42]) put(foot, box(0.3, 0.13, 1.6, F[0] + gx, 0.05, F[2]), C.rubber);
      addCylinder(foot.solid, 0.17, 0.17, 0.52, 8, F[0], 0.43, F[2], 0, 0, Math.PI / 2, C.metal);
    }
  });

  /* cab: hollow shell, thin glazing, seat, console, driver, hinged door, head lights */
  const cz = half + 1.1, cab = { x0: -1.65, x1: 1.65, y0: deck + 0.2, y1: deck + 2.6, z0: cz - 1.4, z1: cz + 1.4 };
  addExtrusion(body.solid, [[cz - 2.0, deck - 0.6], [cz + 1.6, deck - 0.5], [cz + 1.7, deck + 0.3], [cz - 2.0, deck + 0.2]], 3.7, C.paint, [0, 0, 0], -Math.PI / 2, 0.03);
  put(body, box(3.4, 0.14, 2.9, 0, cab.y0, cz), C.dark);
  put(body, box(3.5, 0.2, 3.0, 0, cab.y1 + 0.1, cz), C.paint2);
  for (const [x, z] of [[cab.x0, cab.z0], [cab.x1, cab.z0], [cab.x0, cab.z1], [cab.x1, cab.z1]]) addStrut(body.solid, [x, cab.y0, z], [x, cab.y1, z], 0.08, 0.08, C.metal, 6);
  addPane(body.glass, [[-1.52, cab.y1 - 0.12, cab.z1], [1.52, cab.y1 - 0.12, cab.z1], [1.52, cab.y0 + 0.55, cab.z1 + 0.06], [-1.52, cab.y0 + 0.55, cab.z1 + 0.06]], C.glass);
  put(body, box(3.3, 0.14, 0.2, 0, cab.y0 + 0.46, cab.z1 + 0.06), C.paint2);
  addWire(body.solid, [0.9, cab.y0 + 0.62, cab.z1 + 0.05], [-0.3, cab.y1 - 0.3, cab.z1 - 0.01], C.dark, 0.022, 5);
  const pane = (x) => [[x, cab.y1 - 0.14, cab.z1 - 0.1], [x, cab.y1 - 0.14, cab.z0 + 0.1], [x, cab.y0 + 0.6, cab.z0 + 0.1], [x, cab.y0 + 0.6, cab.z1 - 0.1]];
  addPane(body.glass, pane(cab.x1), C.glass);
  const door = Ly.get('cab_door', [cab.x0, cab.y0, cab.z0 + 0.12], 'body');
  addPane(door.glass, pane(cab.x0), C.glass);
  put(door, box(0.08, 0.55, 2.6, cab.x0, cab.y0 + 0.3, cz), C.paint);
  addWire(door.solid, [cab.x0 - 0.1, cab.y0 + 1.0, cz - 0.5], [cab.x0 - 0.1, cab.y0 + 1.0, cz - 0.05], C.metal, 0.03, 5);
  put(body, box(0.64, 0.12, 0.62, -0.5, cab.y0 + 0.5, cz - 0.3), C.dark);
  put(body, box(0.64, 0.74, 0.12, -0.5, cab.y0 + 0.88, cz - 0.6), C.dark);
  addStrut(body.solid, [-0.5, cab.y0 + 0.08, cz - 0.3], [-0.5, cab.y0 + 0.46, cz - 0.3], 0.09, 0.08, C.metal, 6);
  put(body, box(2.3, 0.16, 0.42, 0, cab.y0 + 0.92, cz + 1.0), C.dark);
  body.glow.push({ g: box(1.3, 0.02, 0.24, 0, cab.y0 + 1.01, cz + 1.0), c: C.glow });
  body.solid.push({ g: new THREE.CapsuleGeometry(0.17, 0.4, 3, 8).translate(-0.5, cab.y0 + 1.06, cz - 0.26), c: C.decal });
  body.solid.push({ g: new THREE.SphereGeometry(0.15, 10, 6).translate(-0.5, cab.y0 + 1.45, cz - 0.22), c: C.hazard });
  for (const s of [-1, 1]) addWire(body.solid, [-0.5 + s * 0.17, cab.y0 + 1.16, cz - 0.18], [-0.35 + s * 0.2, cab.y0 + 1.08, cz + 0.78], C.decal, 0.045, 5);
  for (const s of [-1, 1]) {
    put(body, box(0.48, 0.3, 0.26, s * 1.7, deck - 0.05, cz + 1.65), C.dark);
    body.glow.push({ g: box(0.34, 0.16, 0.02, s * 1.7, deck - 0.05, cz + 1.79), c: C.lamp });
    addWire(body.solid, [s * 1.9, cab.y1 - 0.2, cab.z1 - 0.2], [s * 2.35, cab.y1 + 0.05, cab.z1 - 0.12], C.metal, 0.03, 5);
    put(body, box(0.07, 0.42, 0.24, s * 2.4, cab.y1 - 0.05, cab.z1 - 0.12), C.dark);
  }
  addLadder(body.solid, -2.0, 0.65, deck + 0.1, cz - 1.5, 0.5, C.metal);
  addRail(body.solid, [-2.1, deck + 0.22, cz - 1.9], [-2.1, deck + 0.22, half - 0.6], 0.95, C.hazard);
  addRail(body.solid, [2.1, deck + 0.22, cz - 1.9], [2.1, deck + 0.22, half - 0.6], 0.95, C.hazard);
  const beacon = Ly.get('beacon', [1.25, cab.y1 + 0.28, cz - 1.0], 'body');
  addCylinder(beacon.solid, 0.11, 0.13, 0.08, 10, 1.25, cab.y1 + 0.28, cz - 1.0, 0, 0, 0, C.dark);
  beacon.glass.push({ g: new THREE.SphereGeometry(0.12, 10, 6, 0, TAU, 0, Math.PI / 2).translate(1.25, cab.y1 + 0.31, cz - 1.0), c: C.hazard });
  beacon.glow.push({ g: box(0.14, 0.07, 0.03, 1.25, cab.y1 + 0.4, cz - 0.92), c: C.lamp });

  /* containers locked on the deck */
  const n = Math.round(p.containers);
  if (n > 0) {
    const cargo = Ly.get('cargo', [0, deck + 0.2, 0], 'body');
    for (let i = 0; i < n; i++) {
      const z = slots[Math.min(i, slots.length - 1)], len = Math.min(5.6, (L - 4.6) / Math.max(1, n) + 1.4);
      const y = deck + 0.2;
      put(cargo, box(2.9, 2.5, len, 0, y + 1.25, z), i % 2 ? C.crate : C.paint2);
      for (let cx = -1.3; cx <= 1.3; cx += 0.32) put(cargo, box(0.1, 2.3, 0.07, cx, y + 1.25, z + len / 2 + 0.02), C.dark);
      for (const s of [-1, 1]) for (let cz2 = -len / 2 + 0.3; cz2 < len / 2; cz2 += 0.34) put(cargo, box(0.07, 2.3, 0.1, s * 1.47, y + 1.25, cz2), C.dark);
      for (const s of [-1, 1]) for (const dz of [-1, 1]) {
        addCylinder(cargo.solid, 0.1, 0.1, 0.12, 6, s * 1.25, y + 0.06, z + dz * (len / 2 - 0.3), 0, 0, 0, C.metal);
        put(cargo, box(0.3, 0.2, 0.3, s * 1.3, y + 2.42, z + dz * (len / 2 - 0.25)), C.metal);
      }
      decal(cargo.solid, p.customText, 0.4, 0, y + 1.5, z + len / 2 + 0.07, 0, C.decal);
      addHazard(cargo.solid, 1.8, 0.22, C.hazard, C.dark, mat(0, y + 0.45, z + len / 2 + 0.06, 0), 0.04);
    }
  }

  /* knuckle loading crane behind the cab */
  if (p.deckCrane) {
    const bx = 1.2, bz = half - 1.6, slew = Ly.get('crane_slew', [bx, deck + 0.2, bz], 'body');
    addCylinder(body.solid, 0.55, 0.62, 0.36, 14, bx, deck + 0.32, bz, 0, 0, 0, C.dark);
    addCylinder(slew.solid, 0.46, 0.5, 0.5, 12, bx, deck + 0.72, bz, 0, 0, 0, C.metal);
    put(slew, box(0.9, 1.5, 0.8, bx, deck + 1.5, bz), C.paint);
    const boom = Ly.get('crane_boom', [bx, deck + 2.1, bz - 0.28], 'crane_slew');
    addExtrusion(boom.solid, [[bz - 0.28, deck + 1.8], [bz - 4.4, deck + 2.5], [bz - 4.4, deck + 2.86], [bz - 0.28, deck + 2.42]], 0.48, C.paint2, [bx, 0, 0], -Math.PI / 2, 0.02);
    addRam(Ly, slew, boom, 'boom_ram', [bx + 0.42, deck + 1.1, bz - 0.1], [bx + 0.3, deck + 2.1, bz - 1.5], 0.08, C.metal, C.hydraulic);
    addHazard(boom.solid, 0.8, 0.16, C.hazard, C.dark, mat(bx + 0.25, deck + 2.3, bz - 2.6, Math.PI / 2), 0.03);
    const tip = [bx, deck + 2.62, bz - 4.5];
    addCylinder(boom.solid, 0.14, 0.14, 0.4, 10, tip[0], tip[1], tip[2], 0, 0, Math.PI / 2, C.metal);
    const fall = hang(Ly, 'crane_fall', tip, 'crane_boom'), hook = Ly.get('crane_hook', [tip[0], tip[1] - 1.1, tip[2]], 'crane_fall');
    addRope(Ly, fall, 'crane_rope', [tip[0], tip[1] - 0.1, tip[2]], 1, 0.022, C.dark);
    put(hook, box(0.3, 0.4, 0.24, tip[0], tip[1] - 1.3, tip[2]), C.metal);
    hook.solid.push({ g: new THREE.TorusGeometry(0.17, 0.05, 6, 12, Math.PI * 1.55).rotateZ(Math.PI * 0.75).translate(tip[0], tip[1] - 1.62, tip[2]), c: C.metal });
  }

  /* a ramp of two leaves at the back, the outer one folded behind the inner */
  const ramp = Ly.get('ramp', [0, deck + 0.18, -half], 'body'), end = Ly.get('ramp_end', [0, deck + 3.05, -half - 0.24], 'ramp');
  put(ramp, box(2.8, 2.86, 0.14, 0, deck + 1.61, -half - 0.1), C.metal);
  put(end, box(2.8, 2.2, 0.12, 0, deck + 1.93, -half - 0.32), C.metal);
  for (let i = 0; i < 5; i++) put(ramp, box(2.7, 0.06, 0.06, 0, deck + 0.4 + i * 0.6, -half - 0.02), C.dark);
  for (let i = 0; i < 4; i++) put(end, box(2.7, 0.06, 0.06, 0, deck + 1.15 + i * 0.55, -half - 0.4), C.dark);
  for (const s of [-1, 1]) {
    addCylinder(ramp.solid, 0.1, 0.1, 0.34, 8, s * 1.2, deck + 0.18, -half, 0, 0, Math.PI / 2, C.metal);
    addCylinder(end.solid, 0.08, 0.08, 0.4, 8, s * 1.1, deck + 3.05, -half - 0.22, 0, 0, Math.PI / 2, C.hazard);
  }
  addHazard(end.solid, 2.5, 0.3, C.hazard, C.dark, mat(0, deck + 2.6, -half - 0.39, Math.PI), 0.04);

  if (p.serviceDetails) {
    const sv = Ly.get('service_panels', [0, deck, 0], 'body');
    for (const s of [-1, 1]) {
      addCylinder(sv.solid, 0.34, 0.34, 1.5, 12, s * 1.95, deck - 0.5, -half + 3.0, 0, 0, Math.PI / 2, C.metal);
      put(sv, box(0.9, 0.6, 1.2, s * 1.7, deck - 0.45, half - 3.4), C.dark);
      for (const dz of [-0.3, 0.3]) addCylinder(sv.solid, 0.05, 0.05, 0.07, 6, s * 2.16, deck - 0.45, half - 3.4 + dz, 0, 0, Math.PI / 2, C.metal);
    }
    addHose(sv.solid, [[1.3, deck - 0.6, half - 2.2], [1.6, deck - 0.9, half - 0.6], [1.2, deck - 0.5, half + 0.6]], C.dark, 0.05, 12);
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Walking hauler',
  zones: {
    paint: '#2f6a8d', paint2: '#21506c', metal: '#8a8780', dark: '#2b2824', rubber: '#211f1d', hydraulic: '#c8972c', crate: '#b8762c', hazard: '#e3a21c', decal: '#f2efe4',
    glass: '#7fa3a0', glow: '#ffd79a', lamp: '#fff0cf',
  },
  colorways: {
    'Neon Syndicate': { paint: '#14161f', paint2: '#23263a', metal: '#4a5268', dark: '#08090d', rubber: '#121319', hydraulic: '#12d6ff', crate: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { paint: '#e9eef2', paint2: '#2f6fd6', metal: '#98a4ae', dark: '#39424b', rubber: '#2a3036', hydraulic: '#7d8a95', crate: '#d8dee3', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { paint: '#6b6450', paint2: '#4b4639', metal: '#5a544b', dark: '#1c1814', rubber: '#171513', hydraulic: '#c9a227', crate: '#8a5a24', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { paint: '#1f3f6b', paint2: '#142a4a', metal: '#b38f40', dark: '#15181d', rubber: '#121416', hydraulic: '#d9ac3c', crate: '#8e0f1e', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { paint: 'Paint', paint2: 'Second paint', crate: 'Containers' },
  settings: {
    customText: stencil('HAUL-18', 'on its cab and its deck'),
    deckLength: { type: 'range', default: 15, min: 10, max: 18, step: 1, label: 'Deck', affects: 'geometry', describe: 'How long its deck is.', unit: 'm' },
    containers: { type: 'range', default: 2, min: 0, max: 3, step: 1, label: 'Containers', affects: 'geometry', describe: 'How many containers stand on its deck.' },
    legPairs: { type: 'range', default: 3, min: 2, max: 3, step: 1, label: 'Pairs of legs', affects: 'geometry', describe: 'It walks on four legs, or on six for heavy loads.' },
    deckCrane: { type: 'toggle', default: true, label: 'Loading crane', affects: 'geometry', describe: 'A crane behind its cab that loads the deck.' },
    serviceDetails: SERVICE,
  },
  rig: {
    stride: walks({ legs: BY_THREES, step: 2, lift: 0.35, reach: 5.6, sink: 0.05 }),
    crane_slew: { axis: 'y', range: [-180, 180], label: 'Crane', describe: 'Its loading crane turns.' },
    crane_boom: { axis: 'x', range: [-55, 0], describe: 'The boom of the crane lifts.' },
    crane_hook: { axis: 'y', range: [-3.2, 0], slide: true, ropes: ['crane_rope'], describe: 'The hook of the crane goes down on its rope.' },
    ramp: { axis: 'x', range: [-131, 0], nodes: ['ramp', 'ramp_end'], ratio: { ramp_end: -1.374 }, describe: 'The ramp at its back folds down to the ground.' },
    beacon: { axis: 'y', range: [0, 360], driver: 'spin', gain: 3.3, describe: 'The beacon on its roof turns.' },
    cab_door: { axis: 'y', range: [0, 95], describe: 'The door of its cab opens.' },
  },
  lacks: (p) => (p.deckCrane ? [] : ['crane_slew', 'crane_boom', 'crane_hook']),
  build,
});
