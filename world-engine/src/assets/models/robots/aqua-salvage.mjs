/*
 * A submarine that walks on the bottom of the sea, on four legs or on six. Its pilot sits behind a bubble of glass; two arms
 * grab, cut or take samples, and what it finds goes into the basket at its back.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { BY_THREES, TAU, V3, addCylinder, addHazard, addHose, addRam, addStrut, addWire, box, ik2, lettering, mat,
  mix, put, stencil, walks, robot } from './kit.mjs';

function addRail(parts, p1, p2, h, hex, r = 0.035) {
  const a = V3(p1), b = V3(p2), n = Math.max(1, Math.round(a.distanceTo(b) / 0.9));
  for (let i = 0; i <= n; i++) { const q = a.clone().lerp(b, i / n); addWire(parts, q.toArray(), [q.x, q.y + h, q.z], hex, r, 5); }
  addWire(parts, [a.x, a.y + h, a.z], [b.x, b.y + h, b.z], hex, r, 5);
}
const decal = lettering(0.035);

function build(p, C, Ly) {
  const body = Ly.get('body');
  const rate = Math.round(p.hullRating), hullY = 2.25;

  /* pressure hull: lathe body, ribs scale with the depth rating, skid frame underneath */
  const prof = [[0.05, -1.05], [0.95, -1.0], [1.3, -0.55], [1.38, 0.3], [1.15, 0.85], [0.6, 1.05], [0.05, 1.05]];
  body.solid.push({ g: new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 16).rotateX(-Math.PI / 2).scale(1, 1, 1.35).translate(0, hullY, -0.6), c: C.hull });
  for (let i = 0; i < rate + 1; i++) {
    const z = -2.0 + i * (2.6 / (rate + 1));
    body.solid.push({ g: new THREE.TorusGeometry(1.33, 0.07, 6, 16).scale(1, 1, 1).translate(0, hullY, z), c: C.hull2 });
  }
  put(body, box(2.5, 0.26, 3.9, 0, hullY - 1.12, -0.6), C.dark);
  for (const s of [-1, 1]) put(body, box(0.22, 0.5, 3.7, s * 1.05, hullY - 1.4, -0.6), C.metal);

  /* ballast tanks with banding, fill marks and the hull number */
  for (const s of [-1, 1]) {
    addCylinder(body.solid, 0.52, 0.52, 3.3, 14, s * 1.72, hullY + 0.15, -0.7, Math.PI / 2, 0, 0, C.buoy);
    body.solid.push({ g: new THREE.SphereGeometry(0.52, 12, 8, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(s * 1.72, hullY + 0.15, 0.95), c: C.buoy });
    body.solid.push({ g: new THREE.SphereGeometry(0.52, 12, 8, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2).translate(s * 1.72, hullY + 0.15, -2.35), c: C.buoy });
    for (let i = 0; i <= rate + 1; i++) body.solid.push({ g: new THREE.TorusGeometry(0.54, 0.035, 5, 14).rotateY(Math.PI / 2).translate(s * 1.72, hullY + 0.15, -1.9 + i * (2.8 / (rate + 1))), c: C.hull2 });
    addStrut(body.solid, [s * 1.3, hullY + 0.2, 0.4], [s * 1.2, hullY + 0.15, 0.4], 0.16, 0.16, C.metal, 6);
    addStrut(body.solid, [s * 1.3, hullY + 0.2, -1.8], [s * 1.2, hullY + 0.15, -1.8], 0.16, 0.16, C.metal, 6);
    decal(body.solid, p.customText, 0.3, s * 2.26, hullY + 0.18, -0.7, s * Math.PI / 2, C.dark);
    addCylinder(body.solid, 0.08, 0.08, 0.12, 8, s * 1.72, hullY + 0.68, -0.7, 0, 0, 0, C.metal);
    addHose(body.solid, [[s * 1.72, hullY + 0.72, -0.7], [s * 1.45, hullY + 0.95, -0.95], [s * 0.6, hullY + 0.92, -1.3]], C.hydraulic, 0.05, 10);
  }

  /* pressure sphere cockpit: frame ring, thin dome pane, interior seat, console and pilot */
  const sc = [0, 2.42, 1.22], R = 1.06;
  body.solid.push({ g: new THREE.SphereGeometry(R, 16, 12, 0, TAU, Math.PI * 0.08, Math.PI * 0.84).translate(...sc), c: C.hull });
  body.solid.push({ g: new THREE.SphereGeometry(R * 1.02, 16, 10, 0, TAU, Math.PI * 0.08, Math.PI * 0.2).translate(...sc), c: C.hull2 });
  body.glass.push({ g: new THREE.SphereGeometry(R * 0.995, 18, 12, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.26, Math.PI * 0.5).rotateY(Math.PI).rotateX(-Math.PI / 2).translate(...sc), c: C.glass });
  for (let i = 0; i < 4; i++) {
    const a = -0.95 + i * 0.63;
    addWire(body.solid, [sc[0] + Math.sin(a) * R, sc[1] + 0.72, sc[2] + Math.cos(a) * R * 0.72], [sc[0] + Math.sin(a) * R, sc[1] - 0.72, sc[2] + Math.cos(a) * R * 0.72], C.metal, 0.035, 5);
  }
  body.solid.push({ g: new THREE.TorusGeometry(R * 0.86, 0.07 + 0.015 * rate, 6, 18).rotateY(0).translate(sc[0], sc[1], sc[2] + 0.5), c: C.metal });
  put(body, box(0.6, 0.1, 0.56, sc[0], sc[1] - 0.56, sc[2] - 0.1), C.dark);           // seat pan, inside the sphere
  put(body, box(0.6, 0.6, 0.1, sc[0], sc[1] - 0.26, sc[2] - 0.38), C.dark);
  body.solid.push({ g: new THREE.CapsuleGeometry(0.16, 0.34, 3, 8).translate(sc[0], sc[1] - 0.18, sc[2] - 0.2), c: C.decal });
  body.solid.push({ g: new THREE.SphereGeometry(0.14, 10, 6).translate(sc[0], sc[1] + 0.2, sc[2] - 0.16), c: C.hazard });
  put(body, box(0.72, 0.12, 0.3, sc[0], sc[1] - 0.3, sc[2] + 0.42), C.dark);
  body.glow.push({ g: box(0.52, 0.02, 0.18, sc[0], sc[1] - 0.23, sc[2] + 0.42), c: C.glow });
  for (const s of [-1, 1]) addWire(body.solid, [sc[0] + s * 0.15, sc[1] - 0.12, sc[2] - 0.1], [sc[0] + s * 0.22, sc[1] - 0.24, sc[2] + 0.3], C.decal, 0.04, 5);
  const hatch = Ly.get('hatch', [0, sc[1] + R * 0.86, sc[2] - 0.42], 'body');
  addCylinder(hatch.solid, 0.42, 0.46, 0.12, 12, sc[0], sc[1] + R * 0.88, sc[2] - 0.42, 0, 0, 0, C.metal);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; addCylinder(hatch.solid, 0.05, 0.05, 0.06, 6, sc[0] + Math.cos(a) * 0.34, sc[1] + R * 0.95, sc[2] - 0.42 + Math.sin(a) * 0.34, 0, 0, 0, C.hazard); }

  /* forward floodlight bar and sonar head */
  for (const s of [-1, 1]) {
    addStrut(body.solid, [s * 0.9, hullY + 0.6, 0.9], [s * 1.55, hullY + 0.8, 2.0], 0.09, 0.08, C.metal, 6);
    addCylinder(body.solid, 0.22, 0.24, 0.26, 12, s * 1.55, hullY + 0.8, 2.1, Math.PI / 2, 0, 0, C.dark);
    body.glow.push({ g: new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12).rotateX(Math.PI / 2).translate(s * 1.55, hullY + 0.8, 2.24), c: C.lamp });
  }
  const sonar = Ly.get('sonar', [0, hullY + 1.3, -1.5], 'body');
  addCylinder(body.solid, 0.16, 0.2, 0.4, 10, 0, hullY + 1.12, -1.5, 0, 0, 0, C.metal);
  addCylinder(sonar.solid, 0.26, 0.26, 0.2, 12, 0, hullY + 1.34, -1.5, 0, 0, 0, C.dark);
  sonar.solid.push({ g: new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI, 0, Math.PI).rotateX(-Math.PI / 2).translate(0, hullY + 1.5, -1.5), c: C.metal });
  sonar.glow.push({ g: new THREE.SphereGeometry(0.07, 6, 5).translate(0, hullY + 1.52, -1.2), c: C.glow });

  /* walking legs: four heavy or six scuttling, each foot flat on the floor */
  const legs = p.legCount === 'Six'
    ? [['fl', -1, 1, 2.0], ['ml', -1, 0, 0.1], ['bl', -1, -1, -1.9], ['fr', 1, 1, 2.0], ['mr', 1, 0, 0.1], ['br', 1, -1, -1.9]]
    : [['fl', -1, 1, 1.5], ['ml', -1, -1, -1.6], ['fr', 1, 1, 1.5], ['mr', 1, -1, -1.6]];
  for (const [k, sx, sz, z] of legs) {
    const H = [sx * 1.15, hullY - 0.5, z], F = [sx * (2.55 + Math.abs(sz) * 0.25), 0.12, z + sz * 0.8];
    const l = V3(H).distanceTo(V3(F)) * 0.63 + 0.2, Kn = ik2(H, F, l, l, [sx * 0.6, 1, sz * 0.3]);
    const leg = Ly.get('leg_' + k, H, 'body'), knee = Ly.get('knee_' + k, Kn, 'leg_' + k), foot = Ly.get('foot_' + k, F, 'knee_' + k);
    leg.solid.push({ g: new THREE.SphereGeometry(0.26, 9, 6).translate(H[0], H[1], H[2]), c: C.metal });
    addCylinder(leg.solid, 0.3, 0.3, 0.42, 10, H[0], H[1], H[2], 0, 0, Math.PI / 2, C.hull2);
    addStrut(leg.solid, H, Kn, 0.22, 0.18, C.hull, 7);
    addRam(Ly, leg, knee, `ram_${k}`, mix(H, Kn, 0.15, [0, 0.22, 0]), mix(Kn, F, 0.3, [0, 0.08, 0]), 0.055, C.metal, C.hydraulic);
    knee.solid.push({ g: new THREE.SphereGeometry(0.2, 9, 6).translate(Kn[0], Kn[1], Kn[2]), c: C.metal });
    addStrut(knee.solid, Kn, F, 0.17, 0.1, C.hull2, 6);
    addCylinder(foot.solid, 0.42, 0.34, 0.12, 10, F[0], 0.06, F[2], 0, 0, 0, C.dark);  // broad silt pad
    for (let t = 0; t < 3; t++) { const a = -0.6 + t * 0.6; foot.solid.push({ g: new THREE.ConeGeometry(0.07, 0.22, 5).rotateX(Math.PI).translate(F[0] + Math.sin(a) * 0.26, 0.04, F[2] + Math.cos(a) * 0.26), c: C.metal }); }
  }

  /* ducted manoeuvring pods on braced outriggers */
  const pods = Math.max(2, Math.round(p.thrusters / 2) * 2);
  const slots = [[-1, -2.3, hullY + 0.95], [1, -2.3, hullY + 0.95], [-1, 0.4, hullY + 1.15], [1, 0.4, hullY + 1.15], [-1, -0.95, hullY - 0.6], [1, -0.95, hullY - 0.6]];
  for (let i = 0; i < pods; i++) {
    const [sx, z, y] = slots[i], px = sx * 2.45, pod = Ly.get('pod_' + (i + 1), [px, y, z], 'body');
    addStrut(body.solid, [sx * 1.35, y, z], [px, y, z], 0.1, 0.09, C.metal, 6);
    addWire(body.solid, [sx * 1.3, y - 0.3, z], [px - sx * 0.12, y - 0.08, z], C.metal, 0.04, 5);
    pod.solid.push({ g: new THREE.CylinderGeometry(0.42, 0.42, 0.62, 14, 1, true).rotateX(Math.PI / 2).translate(px, y, z), c: C.hull2 });
    pod.solid.push({ g: new THREE.TorusGeometry(0.42, 0.05, 5, 14).translate(px, y, z + 0.3), c: C.metal });
    pod.solid.push({ g: new THREE.TorusGeometry(0.42, 0.05, 5, 14).translate(px, y, z - 0.3), c: C.metal });
    addCylinder(pod.solid, 0.12, 0.12, 0.5, 8, px, y, z, Math.PI / 2, 0, 0, C.dark);
    const prop = Ly.get('prop_' + (i + 1), [px, y, z], 'pod_' + (i + 1));
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * TAU;
      prop.solid.push({ g: new THREE.BoxGeometry(0.3, 0.1, 0.05).rotateZ(0.5).translate(0.22, 0, 0).rotateZ(a).translate(px, y, z), c: C.metal });
    }
    addHazard(pod.solid, 0.5, 0.12, C.hazard, C.dark, mat(px, y + 0.46, z, 0, -Math.PI / 2), 0.03);
  }

  /* manipulators: shoulder -> forearm -> interchangeable tool */
  for (const [nm, s] of [['arm_l', -1], ['arm_r', 1]]) {
    const Sh = [s * 1.0, hullY - 0.1, 1.5], E = [s * 1.35, hullY - 0.75, 2.5], W = [s * 1.2, hullY - 1.0, 3.4];
    const arm = Ly.get(nm, Sh, 'body'), fore = Ly.get(s < 0 ? 'fore_l' : 'fore_r', E, nm);
    addCylinder(arm.solid, 0.26, 0.28, 0.4, 10, Sh[0], Sh[1], Sh[2], 0, 0, Math.PI / 2, C.metal);
    addStrut(arm.solid, Sh, E, 0.2, 0.17, C.hull, 7);
    addRam(Ly, arm, fore, `${nm}_ram`, mix(Sh, E, 0.1, [0, 0.22, 0]), mix(E, W, 0.25, [0, 0.14, 0]), 0.05, C.metal, C.hydraulic);
    addHose(arm.solid, [mix(Sh, E, 0.1, [s * 0.16, -0.1, 0]), mix(Sh, E, 0.8, [s * 0.2, -0.12, 0]), mix(E, W, 0.04, [s * 0.18, -0.1, 0])], C.dark, 0.03, 10);
    fore.solid.push({ g: new THREE.SphereGeometry(0.19, 9, 6).translate(E[0], E[1], E[2]), c: C.metal });
    addStrut(fore.solid, E, W, 0.16, 0.13, C.hull2, 7);
    addCylinder(fore.solid, 0.16, 0.16, 0.2, 10, W[0], W[1], W[2], Math.PI / 2, 0, 0, C.metal);
    const kind = s < 0 ? 'Claw' : p.tool;
    if (kind === 'Claw') {
      for (const [tn, sg] of [['tool_a', 1], ['tool_b', -1]]) {
        const t = Ly.get(s < 0 ? (sg > 0 ? 'claw_a' : 'claw_b') : tn, [W[0] + sg * 0.1, W[1], W[2] + 0.12], s < 0 ? 'fore_l' : 'fore_r');
        addStrut(t.solid, [W[0] + sg * 0.1, W[1], W[2] + 0.12], [W[0] + sg * 0.22, W[1] - 0.05, W[2] + 0.62], 0.075, 0.055, C.metal, 6);
        addStrut(t.solid, [W[0] + sg * 0.22, W[1] - 0.05, W[2] + 0.62], [W[0] + sg * 0.05, W[1] - 0.12, W[2] + 0.95], 0.055, 0.03, C.hazard, 6);
      }
    } else if (kind === 'Cutting disc') {
      addStrut(fore.solid, [W[0], W[1], W[2] + 0.1], [W[0], W[1] - 0.05, W[2] + 0.5], 0.1, 0.09, C.dark, 6);
      fore.solid.push({ g: new THREE.CylinderGeometry(0.4, 0.4, 0.04, 16).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).translate(W[0], W[1] - 0.05, W[2] + 0.62), c: C.metal });
      const guard = Ly.get('tool_a', [W[0], W[1] + 0.1, W[2] + 0.55], 'fore_r');
      guard.solid.push({ g: new THREE.TorusGeometry(0.44, 0.05, 5, 14, Math.PI).rotateY(Math.PI / 2).translate(W[0] + 0.07, W[1] - 0.05, W[2] + 0.62), c: C.hazard });
    } else {
      addCylinder(fore.solid, 0.17, 0.17, 0.8, 10, W[0], W[1], W[2] + 0.5, Math.PI / 2, 0, 0, C.dark);
      const sleeve = Ly.get('tool_b', [W[0], W[1], W[2] + 0.55], 'fore_r');
      addCylinder(sleeve.solid, 0.22, 0.22, 0.44, 12, W[0], W[1], W[2] + 0.62, Math.PI / 2, 0, 0, C.metal);
      sleeve.glow.push({ g: new THREE.TorusGeometry(0.2, 0.02, 4, 12).translate(W[0], W[1], W[2] + 0.84), c: C.glow });
    }
  }

  /* rear recovery basket on braced arms */
  if (p.sampleBasket) {
    const bk = Ly.get('basket', [0, hullY - 0.9, -2.6], 'body');
    put(bk, box(2.0, 0.1, 1.5, 0, hullY - 1.15, -3.0), C.metal);
    for (const [dx, dz] of [[-0.95, -0.7], [0.95, -0.7], [-0.95, 0.7], [0.95, 0.7]]) addWire(bk.solid, [dx, hullY - 1.1, -3.0 + dz], [dx, hullY - 0.6, -3.0 + dz], C.metal, 0.035, 5);
    for (const dy of [-0.3, 0.05]) {
      addWire(bk.solid, [-0.95, hullY - 0.85 + dy, -3.7], [0.95, hullY - 0.85 + dy, -3.7], C.metal, 0.03, 5);
      addWire(bk.solid, [-0.95, hullY - 0.85 + dy, -2.3], [0.95, hullY - 0.85 + dy, -2.3], C.metal, 0.03, 5);
      for (const s of [-1, 1]) addWire(bk.solid, [s * 0.95, hullY - 0.85 + dy, -3.7], [s * 0.95, hullY - 0.85 + dy, -2.3], C.metal, 0.03, 5);
    }
    for (const s of [-1, 1]) addStrut(bk.solid, [s * 0.9, hullY - 0.55, -2.35], [s * 0.7, hullY - 0.25, -1.9], 0.07, 0.06, C.hull2, 6);
    addHazard(bk.solid, 1.4, 0.2, C.hazard, C.dark, mat(0, hullY - 0.95, -3.76, Math.PI), 0.03);
  }

  addRail(body.solid, [-0.9, hullY + 1.02, -0.2], [-0.9, hullY + 1.02, -2.2], 0.5, C.hazard);
  addRail(body.solid, [0.9, hullY + 1.02, -0.2], [0.9, hullY + 1.02, -2.2], 0.5, C.hazard);
  const sv = Ly.get('service_panels', [0, hullY, 0], 'body');
  for (const s of [-1, 1]) {
    put(sv, box(0.06, 0.55, 0.85, s * 1.3, hullY - 0.2, -1.5), C.hull2);
    for (const dy of [-0.2, 0.2]) for (const dz of [-0.32, 0.32]) addCylinder(sv.solid, 0.045, 0.045, 0.06, 6, s * 1.33, hullY - 0.2 + dy, -1.5 + dz, 0, 0, Math.PI / 2, C.metal);
  }
  decal(sv.solid, 'LIFT', 0.2, 0, hullY + 1.08, 0.3, 0, C.hazard, -Math.PI / 2);
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Diving walker',
  zones: {
    hull: '#d8a93b', hull2: '#9c7726', metal: '#8f9499', dark: '#20262b', hydraulic: '#3f8fb5', buoy: '#e8e2d2', hazard: '#e3a21c', decal: '#f4f1e6', glass: '#86b8c4',
    glow: '#9fe8ff', lamp: '#e8f6ff',
  },
  colorways: {
    'Neon Syndicate': { hull: '#14161f', hull2: '#23263a', metal: '#4a5268', dark: '#08090d', hydraulic: '#12d6ff', buoy: '#ff1fb4', hazard: '#00e5ff', decal: '#d8f6ff', glass: '#e9b72a', glow: '#27d8ff', lamp: '#ff2bd6' },
    'Arctic Peacekeeper': { hull: '#eef3f6', hull2: '#b9c6d0', metal: '#8f9ba5', dark: '#39424b', hydraulic: '#2f6fd6', buoy: '#ffd400', hazard: '#ffd400', decal: '#1d4f9c', glass: '#6fb4ff', glow: '#ffffff', lamp: '#e6f4ff' },
    'Rustbelt Scavenger': { hull: '#9a6327', hull2: '#6b441a', metal: '#5a544b', dark: '#1c1814', hydraulic: '#4e7f8a', buoy: '#c2b89a', hazard: '#c9a227', decal: '#d8cfae', glass: '#8a9b74', glow: '#ffb347', lamp: '#ff9d2e' },
    'Royal Vanguard': { hull: '#123a5e', hull2: '#0c2740', metal: '#b38f40', dark: '#14191d', hydraulic: '#d9ac3c', buoy: '#f3e7c2', hazard: '#e8c24a', decal: '#f3e7c2', glass: '#a8d8e8', glow: '#ffffff', lamp: '#fff3cf' },
  },
  colours: { hull: 'Hull', hull2: 'Second colour', buoy: 'Floats' },
  settings: {
    customText: stencil('ABYSS-9', 'on its tanks'),
    legCount: { type: 'choice', default: 'Six', label: 'Legs', affects: 'geometry', options: ['Four', 'Six'], describe: 'Four for hard ground, six for soft mud.' },
    tool: { type: 'choice', default: 'Claw', label: 'Right arm', affects: 'geometry', options: ['Claw', 'Cutting disc', 'Sampler'], describe: 'What its right arm holds; the left has a claw.' },
    hullRating: { type: 'range', default: 2, min: 1, max: 3, step: 1, label: 'Built for depth', affects: 'geometry', describe: 'The deeper it dives, the more ribs its hull has.' },
    thrusters: { type: 'range', default: 4, min: 2, max: 6, step: 2, label: 'Propellers', affects: 'geometry', describe: 'How many propellers it swims with.' },
    sampleBasket: { type: 'toggle', default: true, label: 'Basket', affects: 'geometry', describe: 'A basket at its back for what it brings up.' },
  },
  rig: {
    stride: walks({ legs: BY_THREES, step: 1.1, lift: 0.35, reach: 3.4, sink: 0.04 }),
    arm_l: { axis: 'x', range: [-35, 30], label: 'Left arm', describe: 'Its left arm goes up (less) or down.' },
    arm_r: { axis: 'x', range: [-35, 30], label: 'Right arm', describe: 'Its right arm goes up (less) or down.' },
    fore_l: { axis: 'x', range: [0, 55], label: 'Left forearm', describe: 'Its left forearm bends down.' },
    fore_r: { axis: 'x', range: [0, 55], label: 'Right forearm', describe: 'Its right forearm bends down.' },
    claw: { axis: 'y', range: [0, 26], nodes: ['claw_a', 'claw_b'], ratio: { claw_b: -1 }, label: 'Left claw', describe: 'Its left claw opens.' },
    tool: { axis: 'y', range: [0, 26], nodes: ['tool_a', 'tool_b'], ratio: { tool_b: -1 }, label: 'Right claw', describe: 'Its right claw opens.' },
    sonar: { axis: 'y', range: [0, 360], driver: 'spin', gain: 0.75, describe: 'Its sonar turns and listens for echoes.' },
    hatch: { axis: 'x', range: [-75, 0], describe: 'The hatch on its back opens.' },
    propellers: { axis: 'z', range: [0, 360], driver: 'rotor', max: 420, nodes: ['prop_1', 'prop_2', 'prop_3', 'prop_4', 'prop_5', 'prop_6'], ratio: { prop_2: -1, prop_4: -1, prop_6: -1 }, describe: 'Its propellers turn.' },
  },
  lacks: (p) => (p.tool === 'Claw' ? [] : ['tool']),
  build,
});
