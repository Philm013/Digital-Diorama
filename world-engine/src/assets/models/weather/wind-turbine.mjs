/*
 * WIND TURBINE (High Detail)
 * Small community turbine with lofted, twisted blades and a yawing nacelle.
 * A parametric low-poly model for three.js: one import, no loader, no textures.
 *
 * QUICK START
 *   import { createAsset } from './wind-turbine.mjs';
 *   scene.add(createAsset({ towerHeight: 20, bladeLength: 7, mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, towerHeight, bladeLength, blades, twist, colours
 * SPECS   1,544 triangles, 4 merged draw calls (incl. rig parts), 12.2 x 29.4 x 3.8 m (real-world scale).
 * PARTS   animate: nacelle (y), rotor (z)
 *         detach:  rotor
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { addBlob, addExtrusion, addLathe, addQuad, addWire, bindModule, bone, box, finish, halo, MAT, setNight, shine, update } from './kit.mjs';

const BASE = { tower: '#eef0ec', nacelle: '#e2e6e3', blade: '#f5f6f2', tip: '#d8452f', hub: '#c6cdcb', iron: '#56626a', stone: '#8c8f8b' };
/** what its zones are made of in the realistic look, beside what they usually are (see ../wear.mjs) */
export const MADE = { stone: 'weathered-concrete' };
export const COLORWAYS = {
  default: { ...BASE },
  forest: { ...BASE, tower: '#d6ddcf', nacelle: '#7f9a7c', hub: '#66805f', tip: '#e9b03a' },
  vintage: { ...BASE, tower: '#b7a27f', nacelle: '#8f4a36', blade: '#ece2cb', hub: '#6d3a2c', tip: '#8f4a36' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge each material into one draw call. Off returns individually selectable meshes.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  towerHeight: { type: 'range', default: 20, min: 12, max: 32, step: 1, label: 'Tower height', affects: 'geometry', describe: 'Hub height in metres.' },
  bladeLength: { type: 'range', default: 7, min: 4, max: 11, step: 0.5, label: 'Blade length', affects: 'geometry', describe: 'Rotor radius in metres.' },
  blades: { type: 'range', default: 3, min: 2, max: 5, step: 1, label: 'Blades', affects: 'geometry', describe: 'Number of blades.' },
  twist: { type: 'range', default: 18, min: 0, max: 35, step: 1, label: 'Blade twist', affects: 'geometry', describe: 'Root-to-tip twist in degrees.' },
  tower: tint('tower', 'Tower'), blade: tint('blade', 'Blades'), tip: tint('tip', 'Tips')
};
export const rig = {
  nacelle: { axis: 'y', range: [0, 360], driver: 'wind-direction', describe: 'Yaws into the wind' },
  rotor: { axis: 'z', range: [0, 360], driver: 'wind-speed', gain: 0.3, max: 4.2, describe: 'Rotor spins with wind speed' }
};
export const detach = ['rotor'];
export const night = { obstruction: { color: '#ff4a3a', intensity: 0.6, distance: 6, bone: 'beacon', blink: true, describe: 'Red obstruction light' } };
const ZONE_KEYS = Object.keys(BASE);
const { resolveParams } = bindModule({ BASE, COLORWAYS, params, ZONE_KEYS });

function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}
export function createAsset(userParams = {}) {
  const { p, C } = resolveParams(userParams);
  const merge = p.mergeForProduction;
  const g = new THREE.Group();
  g.name = 'wind-turbine';
  const parts = [], H = p.towerHeight, R = p.bladeLength, k = R / 7;
  addLathe(parts, [[1.5, -2.4], [1.45, 0.15], [1.3, 0.25], [0.78, 0.26]], 20, 0, 0, 0, C.stone);
  addLathe(parts, [[0.8, 0.24], [0.8, 0.34], [0.72, 0.36], [0.62, H * 0.33], [0.64, H * 0.33 + 0.03], [0.52, H * 0.66], [0.54, H * 0.66 + 0.03], [0.42, H - 0.45], [0.5, H - 0.4], [0.5, H - 0.3]], 20, 0, 0, 0, C.tower);
  const door = new THREE.Shape(); door.moveTo(-0.32, 0); door.lineTo(0.32, 0); door.lineTo(0.32, 1.4); door.absarc(0, 1.4, 0.32, 0, Math.PI, false); door.closePath();
  addExtrusion(parts, door, 0.1, C.iron, new THREE.Matrix4().setPosition(0, 0.45, 0.68), 0.02);
  parts.push({ g: box(0.9, 0.24, 0.6, 0, 0.32, 1.0), c: C.iron });
  g.add(finish(parts, MAT, 'solid', merge));

  // Nacelle: +z is downwind, so the rotor sits on -z facing the wind.
  const nac = [];
  nac.push({ g: new THREE.LatheGeometry([[0, -1.5], [0.3, -1.42], [0.46, -1.1], [0.52, 0], [0.48, 0.9], [0.36, 1.35], [0, 1.5]].map(([r, y]) => new THREE.Vector2(r * k ** 0.5, y)), 18).rotateX(Math.PI / 2).translate(0, 0, 0.35), c: C.nacelle });
  addWire(nac, [0, 0.4, 1.1], [0, 1.0, 1.1], C.iron, 0.03);
  const nacelle = bone('nacelle', 0, H, 0, nac, merge);
  const bc = [];
  addBlob(bc, 0.1, 1, 0, 0, 0, C.tip);
  const beacon = bone('beacon', 0, 1.05, 1.1, shine(bc, 2), merge);
  beacon.add(halo(night.obstruction.color, 1.9, true));
  nacelle.add(beacon);

  const rot = [], n = Math.round(p.blades);
  rot.push({ g: new THREE.LatheGeometry([[0.42, 0], [0.42, 0.3], [0.32, 0.62], [0.14, 0.82], [0, 0.86]].map(([r, y]) => new THREE.Vector2(r * k ** 0.5, y)), 16).rotateX(-Math.PI / 2), c: C.hub });
  // Blade loft: six-point aerofoil sections, neighbouring spans share their ring of vertices.
  const foil = [[-0.28, 0], [-0.12, 0.09], [0.2, 0.08], [0.72, 0], [0.2, -0.05], [-0.12, -0.07]];
  const S = 9;
  const ring = (i, a) => {
    const v = i / S, chord = (i === 0 ? 0.42 : 0.86 * (1 - v * 0.78)) * k, thick = i === 0 ? 2.6 : 1 - v * 0.55, tw = ((1 - v) * p.twist + 3) * Math.PI / 180;
    const c = Math.cos(tw), s = Math.sin(tw), y = 0.25 * k + v * (R - 0.25 * k);
    return foil.map(([x, z]) => {
      const fx = x * chord, fz = z * chord * thick, lx = fx * c - fz * s, lz = fx * s + fz * c - 0.3 - v * v * 0.25;
      return [lx * Math.cos(a) - y * Math.sin(a), lx * Math.sin(a) + y * Math.cos(a), lz];
    });
  };
  for (let b = 0; b < n; b++) {
    const a = (b / n) * Math.PI * 2;
    for (let i = 0; i < S; i++) {
      const r0 = ring(i, a), r1 = ring(i + 1, a), c = i >= S - 1 || i === S - 3 ? C.tip : C.blade;
      for (let j = 0; j < 6; j++) addQuad(rot, r0[j], r0[(j + 1) % 6], r1[(j + 1) % 6], r1[j], c);
      if (i === S - 1) { addQuad(rot, r1[0], r1[1], r1[2], r1[3], c); addQuad(rot, r1[0], r1[3], r1[4], r1[5], c); }
    }
  }
  nacelle.add(bone('rotor', 0, 0, -1.1, rot, merge));
  g.add(nacelle);
  Object.assign(g.userData, { zones: C, setNight, update });
  return g;
}
export default createAsset;
