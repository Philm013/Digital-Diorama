/*
 * An armoured carrier on eight wheels, each on a spring of its own. A ramp at its back lets a troop or a rescue team out; in
 * front it pushes rubble aside with a blade or clears its way with rollers.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { TAU, addCylinder, addExtrusion, addEye, addHazard, addLadder, addPiston, addRail, addSpring, addStrut,
  addWire, box, decal, mat, mix, put, stencil, robot } from './kit.mjs';

function build(p, C, Ly) {
  const body = Ly.get('body');
  const R = 1.15 * p.wheelSize, TW = 0.95;
  const sp = Math.max(p.chassisLength * 0.25, R * 2 + 0.25);
  const Lh = Math.max(p.chassisLength, 3 * sp + 2 * R + 0.6), zf = Lh / 2;
  const axleZ = [-1.5 * sp, -0.5 * sp, 0.5 * sp, 1.5 * sp];

  /* hollow troop hull: side shells, floor and ceiling leave a real rear ramp opening */
  const hullProfile = [[-zf, 1.35], [zf - 0.6, 1.35], [zf, 1.9], [zf - 0.15, 2.9], [zf - 1.6, 3.5], [-zf + 0.4, 3.5], [-zf, 3.2]];
  for (const s of [-1, 1]) addExtrusion(body.solid, hullProfile, 0.46, C.armor, [s * 1.55, 0, 0], -Math.PI / 2, 0.04);
  put(body, box(3.15, 0.28, Lh - 0.35, 0, 1.38, 0), C.dark);
  put(body, box(3.0, 0.28, Lh - 2.1, 0, 3.36, -0.75), C.armor);
  put(body, box(2.85, 0.12, Lh - 2.3, 0, 3.17, -0.75), C.dark);                   // visible ceiling underside
  for (const s of [-1, 1]) {
    put(body, box(0.08, 1.75, Lh - 1.0, s * 1.31, 2.35, 0), C.plate);             // interior side lining
    put(body, box(0.44, 0.36, Lh * 0.48, s * 0.98, 1.78, -0.25), C.dark);         // troop bench
    for (const z of [-1.4, 0.7, 2.2]) addStrut(body.solid, [s * 0.98, 1.6, z], [s * 0.98, 1.95, z], 0.045, 0.045, C.steel, 5);
  }
  // Glazing, gasket and wipers derive from the same sloped surface, with a void behind it.
  const upperGlass = [0, 3.50, zf - 1.75], lowerGlass = [0, 2.92, zf - 0.25];
  addExtrusion(body.solid, [[zf - 1.8, 1.35], [zf - 0.6, 1.35], [zf, 1.9], [zf - 0.05, 2.57], [zf - 1.8, 2.57]], 3.1, C.armor, [0, 0, 0], -Math.PI / 2, 0.025);
  addExtrusion(body.solid, [[zf - 0.35, 2.88], [zf - 0.25, 2.92], [zf - 0.05, 2.57], [zf - 0.17, 2.52]], 3.1, C.armor, [0, 0, 0], -Math.PI / 2, 0.02);
  const cheek = [[upperGlass[2], upperGlass[1]], [lowerGlass[2], lowerGlass[1]], [lowerGlass[2], 2.57], [upperGlass[2], 2.57]];
  for (const s of [-1, 1]) addExtrusion(body.solid, cheek, 0.45, C.plate, [s * 1.345, 0, 0], -Math.PI / 2, 0.015);
  const corners = [[-1.1, upperGlass[1], upperGlass[2]], [1.1, upperGlass[1], upperGlass[2]], [1.1, lowerGlass[1], lowerGlass[2]], [-1.1, lowerGlass[1], lowerGlass[2]]];
  const windshield = new THREE.BufferGeometry();
  windshield.setAttribute('position', new THREE.Float32BufferAttribute([...corners[0], ...corners[2], ...corners[1], ...corners[0], ...corners[3], ...corners[2]], 3));
  body.glass.push({ g: windshield, c: C.glass });
  corners.forEach((corner, i) => addWire(body.solid, corner, corners[(i + 1) % 4], C.dark, 0.045, 6));
  addWire(body.solid, upperGlass, lowerGlass, C.steel, 0.045, 6);
  put(body, box(2.95, 0.12, 0.22, 0, 3.44, upperGlass[2] - 0.06), C.plate);
  for (const s of [-1, 1]) {
    const a = mix(upperGlass, lowerGlass, 0.90, [s * 0.85, 0.045, 0.018]);
    const b = mix(upperGlass, lowerGlass, 0.32, [s * 0.35, 0.045, 0.018]);
    addWire(body.solid, a, b, C.dark, 0.018, 5);
    addWire(body.solid, [b[0] - 0.24, b[1], b[2]], [b[0] + 0.24, b[1], b[2]], C.dark, 0.022, 5);
    put(body, box(0.64, 0.36, 0.6, s * 0.62, 1.70, zf - 2.35), C.dark);
    put(body, box(0.64, 0.72, 0.12, s * 0.62, 2.05, zf - 2.65), C.dark);
    put(body, box(0.82, 0.48, 0.32, s * 0.62, 2.23, zf - 1.94), C.plate);
    body.glow.push({ g: box(0.36, 0.11, 0.018, s * 0.62, 2.34, zf - 2.11), c: C.glow });
  }
  for (const s of [-1, 1]) {
    put(body, box(0.4, 1.5, Lh * 0.82, s * 1.8, 2.3, -0.2), C.plate);
    put(body, box(1.2, 0.12, Lh * 0.9, s * 2.5, R * 2 + 0.55, 0), C.armor);
    decal(body.solid, p.customText, 0.42, s * 2.02, 2.5, -Lh * 0.12, s * Math.PI / 2, C.decal);
    addHazard(body.solid, 1.4, 0.35, C.hazard, C.dark, mat(s * 2.02, 1.75, -Lh * 0.12, s * Math.PI / 2));
    addRail(body.solid, [s * 1.42, 3.5, -zf + 0.8], [s * 1.42, 3.5, zf - 1.9], 0.6, C.hazard);
    body.glow.push({ g: box(0.45, 0.28, 0.06, s * 1.2, 2.35, zf + 0.11), c: C.lamp });
    put(body, box(0.6, 0.4, 0.12, s * 1.2, 2.35, zf + 0.05), C.dark);
  }
  put(body, box(3.6, 0.5, 0.4, 0, 1.55, zf + 0.1), C.dark);
  addHazard(body.solid, 3.2, 0.3, C.hazard, C.dark, mat(0, 1.55, zf + 0.32));
  decal(body.solid, p.customText, 0.4, 0, 2.55, zf + 0.08, 0, C.decal, 0);
  for (const x of [-0.8, 0.8]) addCylinder(body.solid, 0.5, 0.55, 0.15, 12, x, 3.58, Lh * 0.12, 0, 0, 0, C.plate);
  put(body, box(0.7, 0.35, 0.7, 0, 3.67, Lh * 0.12 - 1.4), C.dark);
  addWire(body.solid, [-1.2, 3.5, -zf + 0.9], [-1.5, 6.2, -zf + 0.6], C.dark, 0.03, 5);
  body.glow.push({ g: new THREE.SphereGeometry(0.1, 6, 5).translate(-1.5, 6.25, -zf + 0.6), c: C.lamp });
  addLadder(body.solid, -1.92, 1.55, 3.4, -zf - 0.18, 0.44, C.steel);
  for (const y of [1.65, 3.0]) addWire(body.solid, [-1.92, y, -zf - 0.18], [-1.53, y, -zf + 0.03], C.steel, 0.04, 5);

  // Human-scale grab rails, secured bench backs and recessed ceiling lights.
  const seatCount = Math.max(3, Math.floor(Lh * 0.48 / 0.78));
  for (const s of [-1, 1]) for (let i = 0; i < seatCount; i++) {
    const z = -Lh * 0.24 + (i + 0.5) * (Lh * 0.48 / seatCount) - 0.25;
    put(body, box(0.11, 0.56, 0.58, s * 1.22, 2.21, z), C.dark);
    addWire(body.solid, [s * 1.19, 2.12, z - 0.18], [s * 0.84, 1.98, z + 0.14], C.hydraulic, 0.023, 4);
  }
  for (const s of [-1, 1]) {
    addWire(body.solid, [s * 0.95, 2.91, -zf + 0.7], [s * 0.95, 2.91, zf - 3.0], C.hazard, 0.035, 5);
    for (let z = -zf + 0.7; z <= zf - 3.0; z += 1.3) addWire(body.solid, [s * 0.95, 2.91, z], [s * 0.95, 3.18, z], C.steel, 0.026, 5);
  }
  for (let z = -zf + 1.4; z < zf - 2.8; z += 1.9) {
    put(body, box(0.62, 0.09, 0.26, 0, 3.08, z), C.dark);
    body.glow.push({ g: box(0.49, 0.02, 0.17, 0, 3.025, z), c: C.decal });
  }
  for (const s of [-1, 1]) {
    for (const z of [-zf + 1.0, zf - 2.0]) {
      put(body, box(0.07, 0.38, 0.54, s * 2.02, 2.46, z), C.dark);
      for (const dz of [-0.19, 0.19]) addCylinder(body.solid, 0.05, 0.05, 0.09, 6, s * 2.08, 2.46, z + dz, 0, 0, Math.PI / 2, C.steel);
    }
    for (const z of [-zf - 0.17, zf + 0.38]) body.solid.push({ g: new THREE.TorusGeometry(0.17, 0.04, 5, 10).translate(s * 1.5, 1.7, z), c: C.steel });
  }

  /* rear troop ramp: open bay is hollow to the troop deck; the panel hinges at deck height */
  for (const s of [-1, 1]) {
    body.glow.push({ g: box(0.22, 0.55, 0.06, s * 1.72, 2.35, -zf - 0.14), c: C.lamp });
    put(body, box(0.52, 2.2, 0.34, s * 1.48, 2.48, -zf + 0.04), C.plate);
  }
  put(body, box(3.1, 0.28, 0.42, 0, 3.42, -zf + 0.02), C.armor);
  put(body, box(2.8, 0.16, 0.65, 0, 1.37, -zf + 0.13), C.steel);                  // sill / deck threshold
  const ramp = Ly.get('ramp', [0, 1.5, -zf - 0.14], 'body');
  put(ramp, box(2.7, 2.1, 0.14, 0, 2.55, -zf - 0.14), C.armor);
  for (const x of [-0.92, 0, 0.92]) addCylinder(ramp.solid, 0.105, 0.105, 0.36, 8, x, 1.5, -zf - 0.14, 0, 0, Math.PI / 2, C.steel);
  for (const x of [-1.17, 1.17]) put(ramp, box(0.09, 1.94, 0.08, x, 2.55, -zf - 0.23), C.steel);
  for (let j = 0; j < 5; j++) put(ramp, box(2.45, 0.08, 0.08, 0, 1.55 + j * 0.42, -zf - 0.24), C.steel);
  addHazard(ramp.solid, 2.45, 0.3, C.hazard, C.dark, mat(0, 3.25, -zf - 0.22, Math.PI));
  decal(ramp.solid, 'DANGER: RAMP', 0.2, 0, 2.25, -zf - 0.23, Math.PI, C.hazard);

  /* eight wheels, each on a spring of its own */
  let idx = 0;
  for (const sx of [-1, 1]) for (const z of axleZ) {
    idx++;
    const hub = [sx * 2.55, R, z];
    const wh = Ly.get('wheel_' + idx, hub, 'body');
    addStrut(body.solid, [sx * 1.3, 1.55, z], [hub[0] - sx * 0.2, hub[1] + R * 0.32, z], 0.1, 0.09, C.steel, 6);
    addStrut(body.solid, [sx * 1.3, 1.4, z], [hub[0] - sx * 0.2, hub[1] - R * 0.3, z], 0.12, 0.1, C.steel, 6);
    addSpring(body.solid, [sx * 1.85, hub[1] + R * 1.15, z], [hub[0] - sx * 0.3, hub[1] + R * 0.45, z], 0.17, 4, C.hazard, 0.035);
    addPiston(body.solid, [sx * 1.85 + 0.02, hub[1] + R * 1.15, z], [hub[0] - sx * 0.3, hub[1] + R * 0.45, z], 0.07, C.dark, C.steel);
    const tire = [[0.55, -1], [0.9, -1], [0.99, -0.72], [1, -0.3], [1, 0.3], [0.99, 0.72], [0.9, 1], [0.55, 1]].map(([r, y]) => new THREE.Vector2(r * R, (y * TW) / 2));
    wh.solid.push({ g: new THREE.LatheGeometry(tire, 20).rotateZ(Math.PI / 2).translate(hub[0], hub[1], hub[2]), c: C.dark });
    for (let t = 0; t < 20; t++) {
      const a = (t / 20) * TAU;
      wh.solid.push({ g: new THREE.BoxGeometry(TW * 0.9, 0.12 * R, 0.2 * R).rotateX(a).translate(hub[0], hub[1] + Math.cos(a) * R * 0.995, hub[2] + Math.sin(a) * R * 0.995), c: C.dark });
    }
    addCylinder(wh.solid, 0.5 * R, 0.5 * R, TW * 1.02, 12, hub[0], hub[1], hub[2], 0, 0, Math.PI / 2, C.steel);
    addCylinder(wh.solid, 0.34 * R, 0.34 * R, 0.1, 10, hub[0] + sx * (TW / 2 + 0.05), hub[1], hub[2], 0, 0, Math.PI / 2, C.hazard);
    for (let l = 0; l < 6; l++) { const a = (l / 6) * TAU; addCylinder(wh.solid, 0.05 * R, 0.05 * R, 0.14, 6, hub[0] + sx * (TW / 2 + 0.06), hub[1] + Math.cos(a) * 0.22 * R, hub[2] + Math.sin(a) * 0.22 * R, 0, 0, Math.PI / 2, C.dark); }
  }

  /* the turret: its base, a radar dome and a gun that aims higher */
  if (p.turret) {
  const zc = -Lh * 0.12, cw = Ly.get('ciws', [0, 3.5, zc], 'body'), cg = Ly.get('ciws_gun', [0, 4.25, zc + 0.3], 'ciws'), cb = Ly.get('ciws_barrels', [0, 4.25, zc + 1.0], 'ciws_gun');
  addCylinder(cw.solid, 0.8, 0.9, 0.35, 12, 0, 3.67, zc, 0, 0, 0, C.dark);
  put(cw, box(1.3, 0.8, 1.1, 0, 4.1, zc), C.armor);
  cw.solid.push({ g: new THREE.SphereGeometry(0.34, 8, 6, 0, TAU, 0, Math.PI / 2).translate(-0.45, 4.5, zc - 0.2), c: C.steel });
  addEye(cw, [0.0, 4.05, zc + 0.58], 0.18, C, 0);
  for (const s of [-1, 1]) addStrut(cg.solid, [s * 0.55, 4.25, zc + 0.2], [s * 0.2, 4.25, zc + 0.6], 0.1, 0.07, C.steel, 6);
  addCylinder(cg.solid, 0.32, 0.36, 1.0, 10, 0, 4.25, zc + 0.8, Math.PI / 2, 0, 0, C.plate);
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * TAU, bx = Math.cos(a) * 0.17, by = 4.25 + Math.sin(a) * 0.17;
    addStrut(cb.solid, [bx, by, zc + 1.0], [bx, by, zc + 2.4], 0.045, 0.045, C.steel, 5);
    addStrut(cb.solid, [bx, by, zc + 2.1], [bx, by, zc + 2.4], 0.05, 0.05, C.heat, 5);
  }
  addCylinder(cb.solid, 0.24, 0.24, 0.08, 10, 0, 4.25, zc + 1.7, Math.PI / 2, 0, 0, C.dark);
  cb.glow.push({ g: new THREE.CylinderGeometry(0.04, 0.04, 0.04, 6).rotateX(Math.PI / 2).translate(0, 4.25, zc + 2.43), c: C.glow });
  decal(cw.solid, 'DANGER', 0.16, 0, 4.1, zc - 0.56, Math.PI, C.hazard);
  }

  /* front attachment */
  const fz = zf + 0.3;
  if (p.frontAttachment === 'Blade') {
    const front = zf + 2.9, tl = 0.9;
    body.solid.push({ g: new THREE.CylinderGeometry(6, 6, 1.5, 16, 1, true, Math.PI - tl / 2, tl).translate(0, 1.15, front + 6), c: C.armor });
    body.solid.push({ g: new THREE.CylinderGeometry(6.06, 6.06, 0.3, 16, 1, true, Math.PI - tl / 2, tl).translate(0, 0.45, front + 6), c: C.steel });
    body.solid.push({ g: new THREE.CylinderGeometry(6.05, 6.05, 0.14, 16, 1, true, Math.PI - tl / 2, tl).translate(0, 1.95, front + 6), c: C.hazard });
    for (const s of [-1, 1]) {
      addStrut(body.solid, [s * 1.2, 1.5, fz - 0.4], [s * 2.0, 1.2, front - 0.35], 0.18, 0.15, C.steel, 6);
      addPiston(body.solid, [s * 1.0, 2.6, zf - 0.7], [s * 2.2, 1.9, front - 0.35], 0.14, C.steel, C.hydraulic);
      addWire(body.solid, [s * 0.9, 0.8, front - 0.2], [s * 0.9, 1.9, front - 0.2], C.steel, 0.07, 5);
    }
    decal(body.solid, 'CAUTION', 0.3, 0, 1.15, front + 0.03, 0, C.hazard);
  } else if (p.frontAttachment === 'Rollers') {
    const front = zf + 3.9;
    put(body, box(5.8, 0.22, 0.28, 0, 1.25, front - 0.9), C.steel);
    for (const s of [-1, 1]) {
      addStrut(body.solid, [s * 1.3, 1.4, zf - 0.1], [s * 2.6, 1.3, front - 0.9], 0.16, 0.14, C.steel, 6);
      addPiston(body.solid, [s * 1.0, 2.5, zf - 0.6], [s * 2.5, 1.35, front - 0.9], 0.11, C.steel, C.hydraulic);
    }
    for (const x of [-2.15, -0.72, 0.72, 2.15]) {
      addCylinder(body.solid, 0.78, 0.78, 1.0, 14, x, 0.8, front, 0, 0, Math.PI / 2, C.plate);
      addCylinder(body.solid, 0.25, 0.25, 1.1, 8, x, 0.8, front, 0, 0, Math.PI / 2, C.hazard);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; body.solid.push({ g: new THREE.ConeGeometry(0.1, 0.4, 5).translate(0, 0.78, 0).rotateX(a).translate(x, 0.8, front), c: C.steel }); }
      addWire(body.solid, [x, 0.8, front], [x * 0.9, 1.25, front - 0.9], C.steel, 0.05, 5);
    }
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Eight-wheeled carrier',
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
    customText: stencil('APC-4', 'on its sides'),
    chassisLength: { type: 'range', default: 10, min: 6, max: 14, step: 1, label: 'Length', affects: 'geometry', describe: 'How long its hull is.', unit: 'm' },
    wheelSize: { type: 'range', default: 1, min: 0.8, max: 1.4, step: 0.1, label: 'Wheels', affects: 'geometry', describe: 'How large its wheels are: at 1 they are 2.3 m high.' },
    frontAttachment: { type: 'choice', default: 'Blade', label: 'In front', affects: 'geometry', options: ['Blade', 'Rollers', 'Nothing'], describe: 'A blade that pushes rubble aside, heavy rollers, or a bare bumper.' },
    turret: { type: 'toggle', default: true, label: 'Turret', affects: 'geometry', describe: 'A turret with a gun on its roof.' },
  },
  rig: {
    wheels: { axis: 'x', range: [-360, 360], driver: 'roll', gain: 49.8, nodes: ['wheel_1', 'wheel_2', 'wheel_3', 'wheel_4', 'wheel_5', 'wheel_6', 'wheel_7', 'wheel_8'], describe: 'Its wheels turn as it rolls.' },
    ramp: { axis: 'x', range: [-130, 0], describe: 'The ramp at its back comes down.' },
    ciws: { axis: 'y', range: [-180, 180], label: 'Turret', describe: 'Its turret turns.' },
    ciws_gun: { axis: 'x', range: [-40, 0], label: 'Aim higher', describe: 'Its gun aims higher.' },
    ciws_barrels: { axis: 'z', range: [0, 360], label: 'Barrels', describe: 'The barrels of its gun turn.' },
  },
  lacks: (p) => (p.turret ? [] : ['ciws', 'ciws_gun', 'ciws_barrels']),
  build,
});
