/*
 * Furniture: lamps for the house and the garden.
 * After the "Roomly" collection.
 */
import * as THREE from 'three';
import { ball, brass, cylinder, disk, each, glow, group, halfPi, iron, lathe, mesh, metal, pieces, porcelain, ring,
  rod, tau, tube, wood } from './kit.mjs';

/** a pleated shade with a bulb in it, `top` and `bottom` wide */
function pleated(g, color, height, top, bottom, y) {
  const n = 112 / each(2, 4), geo = new THREE.CylinderGeometry(top, bottom, height, n, 1, true), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = (i % (n + 1)) % 2 ? 0.969 : 1.02;
    p.setXYZ(i, p.getX(i) * s, p.getY(i), p.getZ(i) * s);
  }
  mesh(g, glow(color, 0.28, { flat: true }), geo, 0, y, 0);
  for (const sign of [-1, 1]) {
    const r = sign < 0 ? bottom : top;
    ring(g, color, r, 0.006, 0, y + (sign * height) / 2, 0);
  }
  cylinder(g, glow('#ffefbc', 0.8), top * 0.98, 0.002, 0, y + height * 0.465, 0);
  ball(g, glow('#fff3ca', 1), 0.052, 0.063, 0.052, 0, y - 0.06, 0);
}

function floorLamp(g, color) {
  const steel = metal(brass);

  disk(g, metal('#9a6933'), 0.209, 0.045, 0, 0.029, 0);
  disk(g, steel, 0.16, 0.025, 0, 0.052, 0);
  cylinder(g, wood('#966239', true), 0.027, 1.58, 0, 0.844, 0, 0.036);
  cylinder(g, steel, 0.035, 0.13, 0, 0.133, 0, 0.041);
  cylinder(g, steel, 0.033, 0.22, 0, 1.549, 0);
  ball(g, steel, 0.054, 0.064, 0.054, 0, 1.534, 0);
  pleated(g, color, 0.386, 0.223, 0.333, 1.742);
  cylinder(g, steel, 0.003, 0.274, 0.113, 1.49, 0, 0.003, 6);
  ball(g, steel, 0.014, 0.019, 0.014, 0.113, 1.35, 0);
}

function mushroomLamp(g, color) {
  const mat = porcelain(color);

  lathe(g, mat, [[0, 0], [0.101, 0], [0.098, 0.046], [0.076, 0.107], [0.067, 0.217], [0, 0.26]]);
  disk(g, glow('#fff4b0', 0.67), 0.17, 0.028, 0, 0.222, 0);
  lathe(g, mat, [[0, 0.222], [0.18, 0.222], [0.178, 0.265], [0.165, 0.306], [0.134, 0.344], [0.098, 0.369], [0.05, 0.385], [0, 0.39]]);
}

function taskLamp(g, color) {
  const steel = metal(brass);

  disk(g, metal(color), 0.118, 0.037, 0, 0.021, 0);
  rod(g, steel, [0, 0.04, 0], [-0.103, 0.29, 0], 0.013);
  rod(g, steel, [-0.103, 0.29, 0], [0.052, 0.512, 0], 0.013);
  ball(g, metal(color), 0.036, 0.036, 0.036, -0.103, 0.29, 0);
  const hood = group(g, 0.05, 0.515, 0);
  hood.rotation.z = 0.44;
  hood.rotation.x = -0.24;
  cylinder(hood, metal(color), 0.044, 0.145, 0, -0.058, 0, 0.124);
  cylinder(hood, glow('#fff2c4', 0.7), 0.118, 0.01, 0, -0.13, 0);
}

function pendantLight(g, color) {
  cylinder(g, iron, 0.086, 0.052, 0, 0.804, 0);
  cylinder(g, iron, 0.007, 0.42, 0, 0.589, 0, 0.007, 6);
  cylinder(g, metal(color), 0.04, 0.093, 0, 0.368, 0);
  ball(g, glow('#fff3db', 0.7), 0.108, 0.134, 0.108, 0, 0.174, 0);
  const ribs = 36 / each(2, 3);
  for (let i = 0; i < ribs; i++) {
    const frame = group(g);
    frame.rotation.y = (i / ribs) * tau;
    tube(frame, color, [[0.013, 0.384, 0], [0.179, 0.347, 0], [0.315, 0.244, 0], [0.334, 0.123, 0], [0.244, 0.023, 0]], 0.009 * each(1.3, 1.7));
  }
  ring(g, color, 0.244, 0.012, 0, 0.024, 0);
  ring(g, color, 0.334, 0.008, 0, 0.127, 0);
}

function sputnikLight(g, color) {
  const gold = metal(color), bulb = glow('#fff5dc', 0.75);
  cylinder(g, gold, 0.085, 0.04, 0, 0.66, 0);
  cylinder(g, gold, 0.013, 0.44, 0, 0.44, 0);
  ball(g, gold, 0.055, 0.055, 0.055, 0, 0.22, 0);
  // Eight arms round it and one below, each with a globe of milk glass
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    const r = 0.39, dy = i % 2 === 0 ? 0.09 : -0.07;
    const tip = [Math.cos(a) * r, 0.22 + dy, Math.sin(a) * r];
    rod(g, gold, [0, 0.22, 0], tip, 0.009);
    ball(g, bulb, 0.072, 0.072, 0.072, tip[0], tip[1], tip[2], 16);
  }
  rod(g, gold, [0, 0.22, 0], [0, 0.06, 0], 0.009);
  ball(g, bulb, 0.072, 0.072, 0.072, 0, 0.055, 0, 16);
}

function arcLamp(g, color) {
  const steel = metal(brass);

  disk(g, '#504737', 0.187, 0.052, 0.15, 0.029, 0);

  cylinder(g, steel, 0.021, 1.46, 0.15, 0.76, 0);
  tube(g, steel, [[0.15, 1.45, 0], [0.137, 1.69, 0], [0.045, 1.85, 0], [-0.11, 1.9, 0], [-0.28, 1.855, 0], [-0.358, 1.726, 0]], 0.018);
  const shadeRoot = group(g, -0.359, 1.723, 0);
  shadeRoot.rotation.z = -0.25;
  ball(shadeRoot, glow('#fff1c5', 0.5), 0.107, 0.107, 0.107, 0, -0.15, 0);
  lathe(shadeRoot, metal(color), [[0.215, -0.195], [0.208, -0.114], [0.16, -0.055], [0.097, -0.016], [0.036, 0], [0, 0]]);
}

function tableLamp(g, color) {
  const steel = metal(brass);

  ball(g, porcelain(color), 0.138, 0.147, 0.138, 0, 0.13, 0);
  cylinder(g, steel, 0.03, 0.122, 0, 0.252, 0);
  pleated(g, '#f9e8cb', 0.22, 0.124, 0.195, 0.397);
}

function wallSconce(g, color) {
  disk(g, metal(color), 0.099, 0.03, 0, 0.109, 0.02).rotation.x = halfPi;
  tube(g, metal(color), [[0, 0.107, 0.02], [0, 0.107, 0.175], [0, 0.23, 0.175]], 0.016);
  cylinder(g, metal(color), 0.047, 0.063, 0, 0.2, 0.175);
  ball(g, glow('#fff3db', 0.68), 0.124, 0.124, 0.124, 0, 0.308, 0.175);
}

function fairyLights(g, color) {
  const wire = metal(color);
  // Two swags of wire
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = -1.18 + t * 2.36;
    const seg = (t * 2) % 1;
    const sag = Math.sin(seg * Math.PI) * 0.26;
    pts.push([x, 0.42 - sag, 0.055 + sag * 0.12]);
  }
  tube(g, wire, pts, 0.008);
  // Hooks
  for (const x of [-1.18, 0, 1.18]) cylinder(g, wire, 0.016, 0.06, x, 0.42, 0.03).rotation.x = halfPi;
  // Bulbs hanging from the wire
  for (let i = 1; i < 16; i += 2) {
    const [x, y, z] = pts[i];
    cylinder(g, wire, 0.019, 0.046, x, y - 0.025, z);
    ball(g, glow('#ffdf88', 0.95), 0.046, 0.062, 0.046, x, y - 0.088, z, 14);
  }
}

function gardenLantern(g, color) {
  const body = metal(color);

  lathe(g, body, [[0, 0], [0.145, 0], [0.13, 0.05], [0.082, 0.16], [0.06, 0.34], [0.042, 0.44], [0, 0.44]], 0, 0, 0, 24);
  cylinder(g, body, 0.028, 1.06, 0, 0.96, 0, 0.036);
  cylinder(g, body, 0.085, 0.045, 0, 1.49, 0, 0.045, 6);
  // Six-sided lantern with a rib at each corner
  cylinder(g, glow('#ffefc2', 0.82), 0.112, 0.25, 0, 1.63, 0, 0.082, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    rod(g, body, [Math.cos(a) * 0.085, 1.5, Math.sin(a) * 0.085], [Math.cos(a) * 0.12, 1.75, Math.sin(a) * 0.12], 0.009, 0.009, 6);
  }
  cylinder(g, body, 0.024, 0.11, 0, 1.8, 0, 0.148, 6);
  ball(g, body, 0.024, 0.03, 0.024, 0, 1.86, 0);
}

function pathBollards(g, color) {
  const body = metal(color);
  for (const s of [-1, 1]) {
    const x = s * 0.34;

    disk(g, body, 0.078, 0.024, x, 0.012, 0);
    cylinder(g, body, 0.048, 0.36, x, 0.2, 0, 0.054);
    cylinder(g, glow('#ffefc4', 0.85), 0.044, 0.14, x, 0.45, 0);
    for (let i = 0; i < 4; i++) {
      const a = i * halfPi + 0.4;
      rod(g, body, [x + Math.cos(a) * 0.048, 0.38, Math.sin(a) * 0.048], [x + Math.cos(a) * 0.048, 0.53, Math.sin(a) * 0.048], 0.006);
    }
    disk(g, body, 0.074, 0.034, x, 0.545, 0);
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  floorLamp: { color: '#f9e1b9', make: floorLamp }, mushroomLamp: { color: '#c86038', make: mushroomLamp },
  taskLamp: { color: '#586658', make: taskLamp }, pendantLight: { color: '#d9ab76', make: pendantLight },
  sputnikLight: { color: '#c79c5a', make: sputnikLight }, arcLamp: { color: '#e7c08a', make: arcLamp },
  tableLamp: { color: '#e6d4ac', make: tableLamp }, wallSconce: { color: '#bb8853', make: wallSconce },
  fairyLights: { color: '#3c3935', make: fairyLights }, gardenLantern: { color: '#383a39', make: gardenLantern },
  pathBollards: { color: '#464947', make: pathBollards },
});
