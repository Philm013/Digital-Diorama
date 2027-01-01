/*
 * An aircraft that rises straight up on four ducted fans and tilts them forward to fly. Under its belly a cradle with four
 * clamps takes a crate or a whole robot.
 *
 * CC0 – free for any use, no attribution required.
 */
import * as THREE from 'three';
import { SERVICE, TAU, addCylinder, addExtrusion, addEye, addGlazing, addHardpoint, addHazard, addHose, addPiston,
  addRail, addRam, addStrut, addWire, box, decal, mat, put, stencil, robot } from './kit.mjs';

// horizontal slab: polygon points are (x, z), thickness t, centred on height y
function addPlan(parts, pts, t, y, hex) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))), { depth: t, bevelEnabled: false });
  geo.translate(0, 0, -t / 2); geo.rotateX(Math.PI / 2); geo.translate(0, y, 0);
  parts.push({ g: geo, c: hex });
}
const GEAR_H = 3.4;

function build(p, C, Ly) {
  const body = Ly.get('body');
  /* Nose shell and cockpit glazing use a common sill; no solid hull passes through the cabin. */
  addExtrusion(body.solid, [[-12, 0.6], [-12, 4.4], [-6, 5.3], [4, 5.1], [7.5, 4.34], [7.5, 0.4], [-9, 0.4]], 6, C.armor, [0, 0, 0], -Math.PI / 2, 0.04);
  const noseProfile = [[7.5, 0.4], [11.6, 1.0], [12, 2.5], [11.5, 2.9], [7.5, 3.0]];
  for (const s of [-1, 1]) addExtrusion(body.solid, noseProfile, 0.9, C.armor, [s * 2.55, 0, 0], -Math.PI / 2, 0.025);
  addExtrusion(body.solid, [[7.5, 0.4], [11.6, 1.0], [12, 2.5], [7.5, 2.5]], 4.2, C.plate, [0, 0, 0], -Math.PI / 2);
  put(body, box(4.2, 0.10, 3.8, 0, 2.55, 9.4), C.dark);
  addExtrusion(body.solid, [[-11.5, 4.3], [-6, 5.55], [4, 5.35], [7, 4.6], [7, 4.2], [-11.5, 4.1]], 2.4, C.plate, [0, 0.05, 0], -Math.PI / 2, 0.03);
  const CK = [[7.6, 3.0], [7.6, 4.2], [8.7, 5.05], [10.3, 4.5], [11.5, 2.9]];
  addGlazing(body.glass, CK, 4.2, C.glass);
  for (const s of [-1, 1]) {
    const x = s * 0.85;
    put(body, box(0.36, 0.20, 0.42, x, 2.68, 8.75), C.steel);
    put(body, box(0.68, 0.22, 0.72, x, 2.88, 8.75), C.dark);
    put(body, box(0.68, 0.92, 0.15, x, 3.27, 8.4), C.dark);
    body.solid.push({ g: new THREE.CapsuleGeometry(0.18, 0.3, 3, 8).translate(x, 3.38, 8.78), c: C.decal });
    body.solid.push({ g: new THREE.SphereGeometry(0.17, 10, 6).translate(x, 3.89, 8.88), c: C.hazard });
    for (const side of [-1, 1]) {
      addWire(body.solid, [x + side * 0.11, 3.07, 8.8], [x + side * 0.15, 2.68, 9.36], C.dark, 0.07, 5);
      addWire(body.solid, [x + side * 0.2, 3.5, 8.82], [x + side * 0.22, 3.19, 9.36], C.decal, 0.055, 5);
      addWire(body.solid, [x + side * 0.17, 3.62, 8.92], [x + side * 0.08, 3.14, 8.96], C.dark, 0.025, 4);
    }
    put(body, box(0.4, 0.22, 0.3, x, 2.7, 9.65), C.steel);
    put(body, box(0.74, 0.48, 0.4, x, 3.05, 9.65), C.dark);
    body.glow.push({ g: box(0.46, 0.16, 0.025, x, 3.14, 9.435), c: C.glow });
  }
  CK.forEach((a, n) => {
    const b = CK[(n + 1) % CK.length];
    for (const x of [-2.1, 2.1]) addWire(body.solid, [x, a[1], a[0]], [x, b[1], b[0]], C.steel, 0.09, 5);
    addWire(body.solid, [-2.1, a[1], a[0]], [2.1, a[1], a[0]], C.steel, 0.08, 5);
  });
  addWire(body.solid, [0, 5.05, 8.7], [0, 4.5, 10.3], C.steel, 0.07, 5);
  addWire(body.solid, [0, 4.5, 10.3], [0, 2.9, 11.5], C.steel, 0.07, 5);
  addEye(body, [-1.2, 1.5, 11.9], 0.3, C, 0); addEye(body, [1.2, 1.5, 11.9], 0.3, C, 0);
  body.glow.push({ g: box(1.6, 0.12, 0.1, 0, 1.2, 12.05), c: C.lamp });
  // tail fins + tailplane
  for (const s of [-1, 1]) {
    addExtrusion(body.solid, [[-12, 4.2], [-9.5, 4.2], [-8.4, 8.6], [-11.6, 8.9]], 0.3, C.armor, [s * 2.6, 0, 0], -Math.PI / 2, 0.02);
    addHazard(body.solid, 1.6, 0.6, C.hazard, C.dark, mat(s * 2.78, 7.6, -10.0, s * Math.PI / 2));
    body.glow.push({ g: new THREE.SphereGeometry(0.14, 6, 5).translate(s * 2.6, 8.95, -11.6), c: C.lamp });
  }
  addPlan(body.solid, [[-3.2, -12], [3.2, -12], [3.0, -8.8], [-3.0, -8.8]], 0.3, 4.6, C.plate);
  // Flank stencils, attached access ladder and dorsal maintenance walk.
  for (const s of [-1, 1]) {
    decal(body.solid, p.customText, 1.1, s * 3.12, 3.3, -3.4, s * Math.PI / 2, C.decal);
    decal(body.solid, 'DANGER: INTAKE', 0.3, s * 3.12, 2.0, -3.4, s * Math.PI / 2, C.hazard);
    addRail(body.solid, [s * 1.1, 5.64, -5.5], [s * 1.1, 5.64, 2.0], 0.55, C.hazard);
    for (const y of [1.2, 2.3, 3.4]) addWire(body.solid, [s * 3.02, y, 6.6], [s * 3.22, y, 6.6], C.steel, 0.035, 5);
  }
  for (const z of [6.3, 6.9]) addWire(body.solid, [3.22, 0.7, z], [3.22, 4.45, z], C.steel, 0.035, 5);
  for (let y = 1.0; y < 4.45; y += 0.3) addWire(body.solid, [3.22, y, 6.3], [3.22, y, 6.9], C.steel, 0.03, 5);
  put(body, box(2.25, 0.08, 7.7, 0, 5.60, -1.75), C.dark);
  for (const x of [-0.85, 0.85]) for (const z of [-5.1, -1.5, 1.5]) put(body, box(0.09, 0.22, 0.14, x, 5.45, z), C.steel);

  if (p.serviceDetails) {
    for (const s of [-1, 1]) {
      for (const z of [-8.3, 1.8]) {
        put(body, box(0.06, 1.55, 2.1, s * 3.08, 2.65, z), C.dark);
        put(body, box(0.08, 1.37, 1.88, s * 3.12, 2.65, z), C.plate);
        for (const dy of [-0.56, 0.56]) for (const dz of [-0.77, 0.77]) addCylinder(body.solid, 0.065, 0.065, 0.08, 6, s * 3.2, 2.65 + dy, z + dz, 0, 0, Math.PI / 2, C.steel);
        for (let i = 0; i < 5; i++) put(body, box(0.07, 0.065, 1.2, s * 3.18, 2.36 + i * 0.14, z), C.dark);
      }
      for (const z of [-7.2, 3.0]) body.solid.push({ g: new THREE.TorusGeometry(0.18, 0.04, 5, 10).rotateY(Math.PI / 2).translate(s * 3.05, 1.1, z), c: C.steel });
    }
  }

  /* wings + canards (plan-view slabs) with hazard walkways */
  for (const s of [-1, 1]) {
    addPlan(body.solid, [[2.9 * s, -5.5], [13.5 * s, -4.6], [13.8 * s, -1.5], [2.9 * s, 1.8]], 0.55, 3.2, C.armor);
    addPlan(body.solid, [[2.9 * s, 6.6], [8.6 * s, 7.2], [8.6 * s, 8.8], [2.9 * s, 9.2]], 0.4, 2.9, C.armor);
    addHazard(body.solid, 5.6, 0.9, C.hazard, C.dark, mat(s * 7.2, 3.5, -1.8, 0, -Math.PI / 2));
    decal(body.solid, 'NO STEP', 0.5, s * 7.2, 3.5, -3.7, -Math.PI / 2 * s, C.decal, -Math.PI / 2);
    body.glow.push({ g: new THREE.SphereGeometry(0.16, 6, 5).translate(s * 13.7, 3.2, -3.0), c: C.lamp });
    addStrut(body.solid, [s * 4.0, 2.9, -2.0], [s * 10.5, 3.0, -2.4], 0.14, 0.12, C.steel, 5);
  }

  /* four ducted-fan nacelles on tilting pylons: duct, heat band, stators, rotor (bone), plasma core */
  const NAC = [['fl', [-11.2, 2.7, 8.0], -1], ['fr', [11.2, 2.7, 8.0], 1], ['bl', [-16.2, 3.2, -3.0], -1], ['br', [16.2, 3.2, -3.0], 1]];
  const duct = [[2.0, -1.7], [2.35, -1.85], [2.7, -1.3], [2.75, 1.1], [2.55, 1.75], [2.15, 1.75], [2.05, 1.0], [2.0, -1.0], [2.0, -1.7]].map(([r, y]) => new THREE.Vector2(r, y));
  const band = [[2.77, 0.95], [2.57, 1.76]].map(([r, y]) => new THREE.Vector2(r, y));
  for (const [k, c, s] of NAC) {
    const nac = Ly.get('nacelle_' + k, c, 'body'), fan = Ly.get('fan_' + k, c, 'nacelle_' + k);
    const T = (g) => g.translate(c[0], c[1], c[2]);
    nac.solid.push({ g: T(new THREE.LatheGeometry(duct, 20).rotateX(-Math.PI / 2)), c: C.armor });
    nac.solid.push({ g: T(new THREE.LatheGeometry(band, 20).rotateX(-Math.PI / 2)), c: C.heat });
    nac.solid.push({ g: T(new THREE.TorusGeometry(2.4, 0.07, 4, 20).translate(0, 0, 1.8)), c: C.hazard });
    addStrut(nac.solid, [c[0] - s * 3.0, c[1], c[2]], c, 0.45, 0.4, C.steel, 8);                 // pylon axle doubles as radial stator
    addCylinder(nac.solid, 0.75, 0.75, 0.9, 12, c[0] - s * 2.5, c[1], c[2], 0, 0, Math.PI / 2, C.dark);
    addHardpoint(nac.solid, [c[0] - s * 3.0, c[1], c[2]], 0.6, C.dark, C.steel, 'x');
    for (let v = 0; v < 7; v++) { const a = (v / 7) * TAU + 0.2; addWire(nac.solid, [c[0] + Math.cos(a) * 0.5, c[1] + Math.sin(a) * 0.5, c[2] - 0.9], [c[0] + Math.cos(a) * 2.05, c[1] + Math.sin(a) * 2.05, c[2] - 0.9], C.steel, 0.06, 4); }
    nac.solid.push({ g: T(new THREE.ConeGeometry(0.6, 1.1, 10).rotateX(-Math.PI / 2).translate(0, 0, -1.3)), c: C.dark });
    nac.glow.push({ g: T(new THREE.CylinderGeometry(1.75, 1.75, 0.04, 16).rotateX(Math.PI / 2).translate(0, 0, -1.55)), c: C.glow });
    nac.glow.push({ g: T(new THREE.TorusGeometry(1.95, 0.05, 4, 20).translate(0, 0, -1.72)), c: C.glow });
    if (p.serviceDetails) for (let j = 0; j < 12; j++) {
      const a = j * TAU / 12;
      addCylinder(nac.solid, 0.07, 0.07, 0.08, 6, c[0] + Math.cos(a) * 2.34, c[1] + Math.sin(a) * 2.34, c[2] + 1.85, Math.PI / 2, 0, 0, C.steel);
    }
    decal(nac.solid, 'DANGER: INTAKE', 0.3, c[0], c[1] + 2.8, c[2], -Math.PI / 2, C.hazard, -Math.PI / 2);
    // rotor
    fan.solid.push({ g: T(new THREE.CylinderGeometry(0.72, 0.72, 0.9, 12).rotateX(Math.PI / 2).translate(0, 0, 0.1)), c: C.steel });
    fan.solid.push({ g: T(new THREE.ConeGeometry(0.72, 1.1, 12).rotateX(Math.PI / 2).translate(0, 0, 1.1)), c: C.hazard });
    const blade = new THREE.Shape([[-0.12, 0.6], [0.16, 0.6], [0.4, 1.6], [0.32, 1.98], [-0.12, 1.92]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (let b = 0; b < 12; b++) fan.solid.push({ g: T(new THREE.ExtrudeGeometry(blade, { depth: 0.07, bevelEnabled: false }).rotateY(0.35).translate(0, 0, 0.1).rotateZ((b / 12) * TAU)), c: C.dark });
  }

  /* underside magnetic cradle: rails, cross-beams, magnet plate, four hinged clamp arms */
  for (const s of [-1, 1]) put(body, box(0.5, 0.5, 9.5, s * 2.0, 0.15, 0), C.steel);
  for (const z of [-3.6, -1.2, 1.2, 3.6]) put(body, box(4.6, 0.4, 0.5, 0, 0.1, z), C.dark);
  put(body, box(3.2, 0.12, 6.4, 0, -0.1, 0), C.plate);
  for (const z of [-2.4, 0, 2.4]) body.glow.push({ g: box(2.6, 0.04, 0.5, 0, -0.18, z), c: C.glow });
  addHose(body.solid, [[1.2, 0.3, -4.6], [1.9, -0.6, -4.2], [1.6, -0.3, -3.4]], C.hydraulic, 0.08);
  addHose(body.solid, [[-1.2, 0.3, 4.6], [-1.9, -0.6, 4.2], [-1.6, -0.3, 3.4]], C.hydraulic, 0.08);
  decal(body.solid, 'MAG-GRAPPLE', 0.4, 0, 0.36, 4.6, 0, C.hazard, -Math.PI / 2);
  const clampZ = p.load === 'A robot' ? 1.05 : 2.3;
  const contactX = p.load === 'A robot' ? 2.305 : 2.295;
  for (const [k, s, zc] of [['lf', -1, clampZ], ['lb', -1, -clampZ], ['rf', 1, clampZ], ['rb', 1, -clampZ]]) {
    const cl = Ly.get('clamp_' + k, [s * 3.15, 0.45, zc], 'body');
    addStrut(cl.solid, [s * 3.15, 0.45, zc], [s * 3.15, -3.3, zc], 0.24, 0.2, C.steel, 8);
    addStrut(cl.solid, [s * 3.15, -1.4, zc], [s * 3.15, -2.6, zc], 0.34, 0.34, C.hazard, 8);
    addStrut(cl.solid, [s * 3.15, -2.7, zc], [s * (contactX + 0.25), -2.7, zc], 0.2, 0.2, C.steel, 8);
    put(cl, box(0.5, 0.9, 0.85, s * (contactX + 0.25), -2.7, zc), C.plate);
    cl.glow.push({ g: new THREE.CylinderGeometry(0.30, 0.30, 0.012, 12).rotateZ(Math.PI / 2).translate(s * contactX, -2.7, zc), c: C.glow });
    addRam(Ly, body, cl, `clamp_ram_${k}`, [s * 1.9, 0.45, zc], [s * 3.1, -1.2, zc], 0.12, C.steel, C.hydraulic);
    addHardpoint(cl.solid, [s * 3.15, 0.45, zc], 0.5, C.dark, C.steel, 'z');
  }

  /* payload (detachable) */
  if (p.load !== 'Nothing') {
    const pl = Ly.get('payload', [0, -2, 0], 'body');
    if (p.load === 'A crate') {
      put(pl, box(4.5, 3.0, 6.0, 0, -2.2, 0), C.plate);
      for (const x of [-2.2, 0, 2.2]) put(pl, box(0.18, 3.1, 6.1, x, -2.2, 0), C.dark);
      for (const z of [-2.6, 0, 2.6]) put(pl, box(4.6, 0.18, 0.3, 0, -2.2, z), C.steel);
      addHazard(pl.solid, 3.0, 0.9, C.hazard, C.dark, mat(0, -1.9, 3.06));
      decal(pl.solid, 'DANGER: EXPLOSIVES', 0.3, 0, -2.9, 3.07, 0, C.decal);
      for (const [x, z] of [[-2, -2.6], [2, -2.6], [-2, 2.6], [2, 2.6]]) pl.solid.push({ g: new THREE.TorusGeometry(0.28, 0.07, 5, 10).rotateX(Math.PI / 2).translate(x, -0.62, z), c: C.steel });
    } else {
      // transport-mode mech: wrapped torso, stowed arms, folded legs
      addExtrusion(pl.solid, [[-1.7, 0], [1.2, 0.1], [1.9, 1.2], [1.4, 2.4], [0.5, 3.0], [-1.5, 2.9], [-1.9, 1.4]], 4.5, C.plate, [0, -3.7, 0], -Math.PI / 2, 0.05);
      put(pl, box(1.5, 0.9, 1.6, 0, -0.55, 0.8), C.dark);
      put(pl, box(3.6, 0.9, 2.2, 0, -4.2, 0), C.armor);
      for (const s of [-1, 1]) {
        addStrut(pl.solid, [s * 2.55, -3.9, 0], [s * 2.7, -6.4, 0.5], 0.5, 0.42, C.armor, 7);
        put(pl, box(0.9, 0.9, 1.0, s * 2.7, -6.8, 0.6), C.dark);
        addStrut(pl.solid, [s * 1.6, -4.5, 0], [s * 1.9, -6.6, 1.0], 0.6, 0.5, C.armor, 7);
        addStrut(pl.solid, [s * 1.9, -6.6, 1.0], [s * 1.7, -9.2, 0.3], 0.5, 0.4, C.plate, 6);
        put(pl, box(1.4, 0.5, 2.4, s * 1.7, -9.6, 0.9), C.dark);
        addHazard(pl.solid, 1.0, 0.4, C.hazard, C.dark, mat(s * 1.7, -9.34, 0.9, 0, -Math.PI / 2));
        addWire(pl.solid, [s * 2.3, -0.6, -1.6], [s * 2.6, -4.6, 1.6], C.dark, 0.05, 5);
      }
      decal(pl.solid, 'DO NOT DROP', 0.3, 0, -3.0, 2.2, 0, C.hazard);
    }
  }

  /* landing gear (authored deployed; rotate +X to retract) */
  const gn = Ly.get('gear_nose', [0, 0.5, 8.2], 'body');
  addPiston(gn.solid, [0, 0.5, 8.2], [0, -2.7, 8.2], 0.22, C.steel, C.hydraulic);
  addCylinder(gn.solid, 0.12, 0.12, 1.4, 8, 0, -2.9, 8.2, 0, 0, Math.PI / 2, C.steel);
  for (const x of [-0.6, 0.6]) { addCylinder(gn.solid, 0.55, 0.55, 0.4, 12, x, -2.9, 8.2, 0, 0, Math.PI / 2, C.dark); addCylinder(gn.solid, 0.25, 0.25, 0.42, 8, x, -2.9, 8.2, 0, 0, Math.PI / 2, C.hazard); }
  for (const s of [['gear_main_l', -1], ['gear_main_r', 1]]) {
    const gm = Ly.get(s[0], [s[1] * 2.4, 0.5, -6.0], 'body'), x = s[1] * 2.4;
    addPiston(gm.solid, [x, 0.5, -6.0], [x, -2.6, -6.0], 0.3, C.steel, C.hydraulic);
    addCylinder(gm.solid, 0.14, 0.14, 2.4, 8, x, -2.8, -6.0, Math.PI / 2, 0, 0, C.steel);
    for (const z of [-6.8, -5.2]) for (const dx of [-0.35, 0.35]) { addCylinder(gm.solid, 0.7, 0.7, 0.5, 12, x + dx, -2.7, z, 0, 0, Math.PI / 2, C.dark); addCylinder(gm.solid, 0.3, 0.3, 0.52, 8, x + dx, -2.7, z, 0, 0, Math.PI / 2, C.hazard); }
    addWire(gm.solid, [x, -1.0, -6.0], [s[1] * 1.0, 0.4, -5.0], C.steel, 0.1, 5);
  }
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = robot({
  name: 'Dropship',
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
    customText: stencil('DROP-7', 'on its hull'),
    load: { type: 'choice', default: 'Nothing', label: 'Load', affects: 'geometry', options: ['Nothing', 'A robot', 'A crate'], describe: 'What hangs in the cradle under its belly. With a load it hovers over the ground, and sets it down.' },
    serviceDetails: SERVICE,
  },
  rig: {
    engines: { axis: 'x', range: [-90, 0], driver: 'tilt', max: -20, nodes: ['nacelle_fl', 'nacelle_fr', 'nacelle_bl', 'nacelle_br'], describe: 'Its fans tilt: up to hover (less), forward to fly.' },
    fans: { axis: 'z', range: [0, 360], driver: 'rotor', max: 1300, nodes: ['fan_fl', 'fan_fr', 'fan_bl', 'fan_br'], ratio: { fan_fr: -1, fan_bl: -1 }, describe: 'Its fans turn.' },
    clamps: { axis: 'z', range: [0, 35], nodes: ['clamp_lf', 'clamp_lb', 'clamp_rf', 'clamp_rb'], ratio: { clamp_lf: -1, clamp_lb: -1 }, describe: 'The clamps of its cradle open.' },
    gear: { axis: 'x', range: [0, 90], driver: 'gear', nodes: ['gear_nose', 'gear_main_l', 'gear_main_r'], describe: 'Its wheels fold away in the air.' },
  },
  rise: (p) => ({ Nothing: 3.4, 'A crate': 3.75, 'A robot': 9.85 })[p.load],
  build,
});
