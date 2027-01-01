/*
 * A broad shell of armour on four pillars that can kneel and dig its anchors into the ground. It carries a radar dish, or a
 * gun, on a turret.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { CROSSWISE, TAU, V3, addCylinder, addExtrusion, addEye, addGear, addHardpoint, addHazard, addHose, addLadder,
  addPiston, addRail, addRam, addStrut, addWire, box, decal, ik2, mat, mix, put, stencil, walks, robot } from './kit.mjs';

function build(p, C, Ly) {
  const body = Ly.get('body');
  const anch = p.deployState === 'Anchored';
  // (how high the lip of its shell is)
  const y0 = 3.1 * p.legLength + 1.0 - (anch ? 0.8 : 0);

  /* Shared ring vertices give neighboring armor facets identical edges, without overlay flicker. */
  const prof = [[0.01, 2.0], [1.8, 1.95], [3.2, 1.5], [4.0, 0.85], [4.4, 0.3], [4.5, 0.0], [4.45, -0.35], [3.9, -0.6]];
  const rings = prof.map(([r, y]) => Array.from({ length: 14 }, (_, i) => [Math.sin(i * TAU / 14) * r, y + y0, Math.cos(i * TAU / 14) * r * 1.15]));
  for (let i = 0; i < 14; i++) {
    const positions = [];
    for (let j = 0; j < prof.length - 1; j++) {
      const a = rings[j][i], b = rings[j][(i + 1) % 14], c = rings[j + 1][(i + 1) % 14], d = rings[j + 1][i];
      positions.push(...a, ...d, ...b, ...b, ...d, ...c);
    }
    const facet = new THREE.BufferGeometry();
    facet.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    body.solid.push({ g: facet, c: i % 4 < 2 ? C.armor : C.plate });
  }
  body.solid.push({ g: new THREE.CylinderGeometry(3.9, 3.9, 0.15, 14).scale(1, 1, 1.15).translate(0, y0 - 0.55, 0), c: C.dark });
  for (const s of [-1, 1]) {
    put(body, box(0.35, 1.0, 5.6, s * 4.6, y0 - 0.15, 0.2), C.plate);
    decal(body.solid, p.customText, 0.8, s * 4.8, y0 - 0.1, 0.2, s * Math.PI / 2, C.decal);
    addHazard(body.solid, 1.3, 0.5, C.hazard, C.dark, mat(s * 4.79, y0 - 0.45, -2.2, s * Math.PI / 2));
  }
  // rear radiators + vents
  put(body, box(2.6, 0.7, 0.5, 0, y0 + 0.8, -5.0), C.dark);
  for (let j = 0; j < 4; j++) body.glow.push({ g: box(2.2, 0.05, 0.05, 0, y0 + 0.62 + j * 0.16, -5.28), c: C.lamp });
  addLadder(body.solid, 1.6, 0.4, y0 + 0.5, -5.55, 0.6, C.steel);
  addWire(body.solid, [-1.8, y0 + 1.2, -4.6], [-2.2, y0 + 4.6, -5.2], C.dark, 0.04, 5);
  addWire(body.solid, [1.2, y0 + 1.2, -4.8], [1.5, y0 + 3.6, -5.4], C.dark, 0.04, 5);
  body.glow.push({ g: new THREE.SphereGeometry(0.14, 6, 5).translate(-2.2, y0 + 4.65, -5.2), c: C.lamp });
  for (const s of [-1, 1]) addRail(body.solid, [s * 2.7, y0 + 1.75, -2.2], [s * 2.7, y0 + 1.75, 1.2], 0.5, C.hazard);

  /* sensor pod, triple-layer optics, sliding blast shield */
  put(body, box(3.4, 1.1, 1.0, 0, y0 + 0.55, 5.35), C.dark);
  for (const s of [-1, 1]) {
    addStrut(body.solid, [s * 1.2, y0 + 0.6, 4.3], [s * 1.2, y0 + 0.3, 5.35], 0.15, 0.13, C.steel, 6);
    put(body, box(0.4, 0.24, 0.7, s * 1.65, y0 + 0.02, 5.72), C.plate);
    addCylinder(body.solid, 0.07, 0.07, 0.12, 6, s * 1.45, y0 + 0.7, 5.89, Math.PI / 2, 0, 0, C.steel);
  }
  addEye(body, [-1.05, y0 + 0.55, 5.88], 0.3, C, 0); addEye(body, [0, y0 + 0.55, 5.9], 0.42, C, 0); addEye(body, [1.05, y0 + 0.55, 5.88], 0.3, C, 0);
  decal(body.solid, 'DANGER: OPTICS', 0.2, 0, y0 + 1.12, 5.35, 0, C.hazard, -Math.PI / 2);
  for (const s of [-1, 1]) addWire(body.solid, [s * 1.85, y0 - 0.2, 6.0], [s * 1.85, y0 + 2.1, 6.0], C.steel, 0.07, 6);
  const sh = Ly.get('blast_shield', [0, y0 + 1.55, 6.05], 'body');
  put(sh, box(3.6, 1.0, 0.16, 0, y0 + 1.55, 6.05), C.armor);
  addHazard(sh.solid, 3.0, 0.5, C.hazard, C.dark, mat(0, y0 + 1.55, 6.15));

  /* four piston-driven pillar legs */
  for (const [k, sx, sz] of [['fl', -1, 1], ['fr', 1, 1], ['bl', -1, -1], ['br', 1, -1]]) {
    const H = [sx * 3.3, y0 + 0.1, sz * 3.5], F = [sx * 5.2, 0.5, sz * 5.0];
    const l = V3(H).distanceTo(V3(F)) * 0.54 + 0.3, Kn = ik2(H, F, l, l, [sx, 0.5, sz * 0.8]);
    const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, F, 'knee_' + k);
    put(leg, new THREE.SphereGeometry(1.1, 9, 6).translate(H[0], H[1], H[2]), C.steel);
    addStrut(leg.solid, H, Kn, 0.85, 0.7, C.armor, 8);
    addStrut(leg.solid, mix(H, Kn, 0.4), mix(H, Kn, 0.47), 0.93, 0.93, C.hazard, 8);
    put(knee, new THREE.SphereGeometry(0.92, 9, 6).translate(Kn[0], Kn[1], Kn[2]), C.steel);
    addGear(knee.solid, [Kn[0] + sx * 0.85, Kn[1], Kn[2]], 0.7, 0.14, 12, C.hydraulic, 'x');
    addPiston(knee.solid, Kn, F, 0.62, C.armor, C.steel);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.3, [sx * 1.0, 0.3, 0]), mix(Kn, F, 0.35, [sx * 0.95, 0, 0]), 0.2, C.steel, C.hydraulic);
    addHose(leg.solid, [mix(H, Kn, 0.1, [sx * 0.8, 0.4, -sz * 0.6]), mix(H, Kn, 0.7, [sx * 0.9, 0.5, -sz * 0.6]), mix(Kn, F, 0.03, [sx * 0.8, 0.3, -sz * 0.4])], C.dark, 0.09);
    put(foot, new THREE.SphereGeometry(0.6, 8, 6).translate(F[0], F[1] + 0.2, F[2]), C.steel);
    addCylinder(foot.solid, 1.5, 1.7, 0.45, 8, F[0], 0.22, F[2], 0, 0, 0, C.armor);
    addCylinder(foot.solid, 0.95, 0.95, 1.8, 10, F[0], 1.0, F[2], 0, 0, 0, C.dark);
    // the anchors: tucked into the foot, or biting into the ground
    const housingY = anch ? 0.95 : 1.85;
    const coneY = anch ? 0.5 : 1.5, coneLen = anch ? 1.0 : 0.9;
    for (let q = 0; q < 5; q++) {
      const a = (q - 1) * (Math.PI / 2), ox = q ? Math.cos(a) * 0.55 : 0, oz = q ? Math.sin(a) * 0.55 : 0;
      put(foot, new THREE.ConeGeometry(0.2, coneLen, 6).rotateX(Math.PI).translate(F[0] + ox, coneY, F[2] + oz), C.steel);
    }
    addCylinder(foot.solid, 0.7, 0.7, 0.2, 8, F[0], housingY, F[2], 0, 0, 0, C.hazard);
  }

  /* dorsal turret on a ring bearing */
  const TP = y0 + 2.0, TV = [0, TP + 0.3, -0.4];
  addCylinder(body.solid, 2.2, 2.3, 0.5, 14, 0, TP + 0.05, -0.4, 0, 0, 0, C.dark);
  const tur = Ly.get('turret', TV, 'body');
  addExtrusion(tur.solid, [[-1.9, 0], [1.5, 0], [2.0, 0.55], [1.7, 1.35], [-0.6, 1.7], [-1.9, 1.2]], 3.2, C.armor, TV, -Math.PI / 2, 0.04);
  for (const s of [-1, 1]) put(tur, box(0.2, 1.2, 2.8, s * 1.7, TP + 1.0, -0.2), C.plate);
  for (const s of [-1, 1]) for (const z of [-1.05, 0.55]) {
    addCylinder(tur.solid, 0.065, 0.065, 0.085, 6, s * 1.84, TP + 0.72, z, 0, 0, Math.PI / 2, C.steel);
  }
  addCylinder(tur.solid, 0.5, 0.5, 0.15, 10, 0.6, TP + 2.05, -1.3, 0, 0, 0, C.hazard);
  addEye(tur, [0, TP + 1.25, 1.64], 0.28, C, 0);
  decal(tur.solid, 'DANGER', 0.3, 1.72 + 0.12, TP + 1.0, -0.2, Math.PI / 2, C.hazard);

  const GY = TP + 1.15, GZ = 2.0, el = Ly.get('gun_elev', [0, GY, GZ], 'turret');
  put(el, box(2.0, 1.3, 1.6, 0, GY, GZ + 0.3), C.plate);
  addHardpoint(el.solid, [0, GY, GZ + 1.15], 0.85, C.dark, C.steel, 'z');
  if (p.turretType === 'Rail gun') {
    put(el, box(1.8, 1.2, 1.2, 0, GY, GZ + 0.3), C.armor);
    for (const s of [-1, 1]) {
      put(el, box(0.45, 0.55, 7.3, s * 0.55, GY, GZ + 4.65), C.steel);
      put(el, box(0.47, 0.57, 1.8, s * 0.55, GY, GZ + 9.2), C.heat);
      el.glow.push({ g: box(0.05, 0.3, 8.6, s * 0.3, GY, GZ + 5.5), c: C.glow });
      addCylinder(el.solid, 0.5, 0.5, 2.6, 10, s * 1.5, GY + 0.1, GZ + 0.4, Math.PI / 2, 0, 0, C.accent);
      addCylinder(el.solid, 0.53, 0.53, 0.3, 10, s * 1.5, GY + 0.1, GZ + 0.9, Math.PI / 2, 0, 0, C.hazard);
      addHose(el.solid, [[s * 1.5, GY + 0.3, GZ + 1.7], [s * 1.1, GY + 0.9, GZ + 1.9], [s * 0.6, GY + 0.4, GZ + 2.4]], C.dark, 0.07);
    }
    for (let j = 0; j < 6; j++) put(el, box(1.9, 1.0, 0.16, 0, GY, GZ + 1.7 + j * 1.4), C.dark);
    el.glow.push({ g: box(0.45, 0.3, 0.1, 0, GY, GZ + 10.15), c: C.glow });
  } else if (p.turretType === 'Flak gun') {
    for (const ox of [-0.5, 0.5]) for (const oy of [-0.5, 0.5]) {
      addStrut(el.solid, [ox, GY + oy, GZ + 1.0], [ox, GY + oy, GZ + 6.2], 0.24, 0.2, C.steel, 8);
      addStrut(el.solid, [ox, GY + oy, GZ + 6.2], [ox, GY + oy, GZ + 6.9], 0.34, 0.34, C.heat, 8);
      el.glow.push({ g: new THREE.CylinderGeometry(0.13, 0.13, 0.05, 8).rotateX(Math.PI / 2).translate(ox, GY + oy, GZ + 6.92), c: C.glow });
    }
    for (const dz of [2.2, 4.2]) put(el, box(1.7, 1.7, 0.22, 0, GY, GZ + dz), C.dark);
    addCylinder(el.solid, 0.9, 0.9, 1.3, 12, -1.9, GY - 0.1, GZ + 0.3, 0, 0, Math.PI / 2, C.plate);
    addHose(el.solid, [[-1.4, GY - 0.1, GZ + 0.3], [-0.9, GY + 0.5, GZ + 0.7], [-0.5, GY + 0.4, GZ + 1.3]], C.hydraulic, 0.12);
  } else {
    const DC = [0, GY + 0.9, GZ + 1.0], dp = [];
    for (let r = 0; r <= 3.01; r += 0.5) dp.push(new THREE.Vector2(r + 0.001, (r * r) / 7.2));
    el.solid.push({ g: new THREE.LatheGeometry(dp, 18).rotateX(Math.PI / 2).translate(DC[0], DC[1], DC[2]), c: C.decal });
    el.solid.push({ g: new THREE.TorusGeometry(3.0, 0.08, 4, 18).translate(DC[0], DC[1], DC[2] + 1.25), c: C.steel });
    addStrut(el.solid, DC, [DC[0], DC[1], DC[2] + 1.9], 0.1, 0.1, C.steel, 6);
    put(el, box(0.5, 0.5, 0.4, DC[0], DC[1], DC[2] + 1.95), C.dark);
    el.glow.push({ g: new THREE.SphereGeometry(0.14, 6, 5).translate(DC[0], DC[1], DC[2] + 2.2), c: C.glow });
    for (let q = 0; q < 3; q++) { const a = q * (TAU / 3) + 0.5; addWire(el.solid, [Math.cos(a) * 3, DC[1] + Math.sin(a) * 3, DC[2] + 1.25], [DC[0], DC[1], DC[2] + 1.85], C.steel, 0.04, 5); }
    for (const s of [-1, 1]) addStrut(el.solid, [s * 1.1, GY + 0.1, GZ + 0.5], [s * 0.4, DC[1], DC[2] - 0.2], 0.16, 0.12, C.steel, 6);
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Walking platform',
  zones: {
    armor: '#b8a072', plate: '#8d7850', accent: '#6a5638', steel: '#8a8780', dark: '#2b2824', hydraulic: '#6a4f2e', heat: '#4a5a7c', hazard: '#e3a21c', decal: '#efe6cf',
    glass: '#7fa3a0', glow: '#ff9a2e', lamp: '#ff8a00',
  },
  colorways: {
    'Neon Syndicate': { armor: '#101118', plate: '#1d2030', accent: '#ff1fb4', steel: '#3a4156', dark: '#08090d', hydraulic: '#12d6ff', heat: '#7a3cff', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { armor: '#eef2f6', plate: '#d3dce4', accent: '#2f6fd6', steel: '#98a4ae', dark: '#39424b', hydraulic: '#7d8a95', heat: '#6f86b8', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { armor: '#8a3f22', plate: '#5f6340', accent: '#a3a39a', steel: '#5a544b', dark: '#1c1814', hydraulic: '#2d2320', heat: '#3b4258', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a7440', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { armor: '#8e0f1e', plate: '#6b0a16', accent: '#d9ac3c', steel: '#b38f40', dark: '#1d1315', hydraulic: '#c99a3b', heat: '#6a5a9a', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#e8f4ff', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { armor: 'Armour', plate: 'Plates', accent: 'Accents' },
  settings: {
    customText: stencil('Q-12', 'on its skirts'),
    turretType: { type: 'choice', default: 'Rail gun', label: 'On its turret', affects: 'geometry', options: ['Rail gun', 'Flak gun', 'Radar dish'], describe: 'What its turret carries.' },
    legLength: { type: 'range', default: 1, min: 0.6, max: 1.6, step: 0.1, label: 'Height', affects: 'geometry', describe: 'From low (0.6) to high on its legs (1.6).' },
    deployState: { type: 'choice', default: 'Ready to walk', label: 'Stands', affects: 'geometry', options: ['Ready to walk', 'Anchored'], describe: 'Ready to walk, or kneeling with its anchors in the ground.' },
  },
  rig: {
    stride: walks({ legs: CROSSWISE, step: 2.4, lift: 0.55, reach: 7.2, sink: 0.08 }),
    turret: { axis: 'y', range: [-180, 180], describe: 'Its turret turns.' },
    gun_elev: { axis: 'x', range: [-28, 0], label: 'Aim higher', describe: 'What its turret carries aims higher.' },
    blast_shield: { axis: 'y', range: [-1, 0], slide: true, describe: 'A shield slides down over its lenses.' },
  },
  lacks: (p) => (p.deployState === 'Anchored' ? ['stride'] : []),
  build,
});
