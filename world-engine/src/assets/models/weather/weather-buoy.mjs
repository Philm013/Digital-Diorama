/*
 * WEATHER BUOY (High Detail)
 * Moored discus buoy with instrument tripod, solar panels and flashing light. Origin sits on the waterline.
 * A parametric low-poly model for three.js: one import, no loader, no textures.
 *
 * QUICK START
 *   import { createAsset } from './weather-buoy.mjs';
 *   scene.add(createAsset({ hullRadius: 1.5, customText: '44025', mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, customText, hullRadius, towerHeight, colours
 * SPECS   1,863 triangles, 4 merged draw calls (incl. rig parts), 3.2 x 4.6 x 3.2 m (real-world scale).
 * PARTS   animate: cups (y), vane (y)
 *         detach:  cups, vane
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { addCylinder, addLathe, addQuad, addText, addWire, bindModule, bone, box, finish, halo, MAT, setNight, shine, textWidth, update } from './kit.mjs';

const BASE = { hull: '#f0b32c', band: '#2c3a42', tower: '#f0e9d6', iron: '#566168', panel: '#234468', cup: '#1f2a31', light: '#ffd66b', sign: '#1f2a31', plate: '#f8f5ea' };
/** what its zones are made of in the realistic look, beside what they usually are (see ../wear.mjs) */
export const MADE = { hull: 'metal-painted', band: 'metal-painted', tower: 'metal-painted' };
export const COLORWAYS = {
  default: { ...BASE },
  special: { ...BASE, hull: '#d6402e', band: '#f4efe0' },
  weathered: { ...BASE, hull: '#b98d3e', band: '#5a5a4f', tower: '#c2bba7' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge each material into one draw call. Off returns individually selectable meshes.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  customText: { type: 'text', default: '44025', label: 'Station number', affects: 'geometry', describe: 'Lettering on the tower plate.' },
  hullRadius: { type: 'range', default: 1.5, min: 1, max: 2.6, step: 0.1, label: 'Hull radius', affects: 'geometry', describe: 'Discus radius in metres.' },
  towerHeight: { type: 'range', default: 3, min: 2, max: 5, step: 0.25, label: 'Tower height', affects: 'geometry', describe: 'Instrument deck height in metres.' },
  hull: tint('hull', 'Hull'), band: tint('band', 'Band'), tower: tint('tower', 'Tower')
};
export const rig = {
  cups: { axis: 'y', range: [0, 360], driver: 'wind-speed', gain: 0.9, describe: 'Cups spin with wind speed' },
  vane: { axis: 'y', range: [0, 360], driver: 'wind-direction', describe: 'Pointer faces the wind' }
};
export const detach = ['cups', 'vane'];
export const night = { light: { color: '#ffd66b', intensity: 1, distance: 14, bone: 'beacon', blink: true, describe: 'Yellow flashing light' } };
const ZONE_KEYS = Object.keys(BASE);
const { resolveParams } = bindModule({ BASE, COLORWAYS, params, ZONE_KEYS });

function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}
export function createAsset(userParams = {}) {
  const { p, C } = resolveParams(userParams);
  const merge = p.mergeForProduction;
  const g = new THREE.Group();
  g.name = 'weather-buoy';
  const parts = [], R = p.hullRadius, H = p.towerHeight, D = 0.42;
  addLathe(parts, [[0, -0.75], [R * 0.5, -0.68], [R * 0.9, -0.3], [R, 0]], 24, 0, 0, 0, C.band);
  addLathe(parts, [[R, 0], [R * 1.02, 0.2], [R * 0.95, D - 0.06], [R * 0.86, D], [0, D + 0.03]], 24, 0, 0, 0, C.hull);
  parts.push({ g: new THREE.TorusGeometry(R * 1.02, 0.07, 6, 28).rotateX(Math.PI / 2).translate(0, 0.14, 0), c: C.band });
  const leg = (k, f) => { const a = (k / 3) * Math.PI * 2 + Math.PI / 2, r = R * 0.68 * (1 - f) + 0.26 * f; return [Math.cos(a) * r, D + (H - D) * f, Math.sin(a) * r]; };
  for (let k = 0; k < 3; k++) {
    addWire(parts, leg(k, 0), leg(k, 1), C.tower, 0.045, 6);
    for (const f of [0.35, 0.72]) addWire(parts, leg(k, f), leg(k + 1, f), C.tower, 0.028, 5);
    addWire(parts, leg(k, 0), leg(k + 1, 0.35), C.iron, 0.018, 4);
    // Solar panels share the leg corners, inset between two legs.
    const a = new THREE.Vector3(...leg(k, 0.38)), b = new THREE.Vector3(...leg(k + 1, 0.38)), c = new THREE.Vector3(...leg(k + 1, 0.68)), d = new THREE.Vector3(...leg(k, 0.68));
    const mix = (u, v, f) => u.clone().lerp(v, f).toArray();
    addQuad(parts, mix(b, a, 0.12), mix(a, b, 0.12), mix(d, c, 0.12), mix(c, d, 0.12), C.panel, 0.03);
  }
  addCylinder(parts, 0.44, 0.44, 0.06, 16, 0, H, 0, 0, 0, 0, C.tower);
  addWire(parts, [0, H, 0], [0, H + 0.6, 0], C.iron, 0.045, 7);
  addWire(parts, [0.34, H, 0], [0.34, H + 0.5, 0], C.iron, 0.02);
  addWire(parts, [-0.34, H, 0], [-0.34, H + 0.5, 0], C.iron, 0.02);
  addLathe(parts, [[0.1, 0], [0.13, 0.05], [0.1, 0.1], [0.13, 0.15], [0.1, 0.2], [0.13, 0.25], [0, 0.3]], 10, 0, H + 0.03, 0.3, C.plate);
  const size = 0.24, tw = textWidth(p.customText, size);
  if (tw > 0) {
    const z = R * 0.72, y = D + 0.36;
    parts.push({ g: box(tw + 0.2, size + 0.18, 0.04, 0, y, z), c: C.plate });
    addText(parts, p.customText, size, 0, y - size / 2, C.sign, 0.03, new THREE.Matrix4().makeTranslation(0, 0, z + 0.03));
    for (const s of [-0.3, 0.3]) addWire(parts, [s * tw, D - 0.02, z], [s * tw, y - 0.1, z], C.iron, 0.02);
  }
  g.add(finish(parts, MAT, 'solid', merge));

  const cups = [];
  for (let i = 0; i < 3; i++) {
    const q = new THREE.Matrix4().makeRotationY((i / 3) * Math.PI * 2);
    cups.push({ g: new THREE.CylinderGeometry(0.012, 0.012, 0.2, 5).rotateZ(Math.PI / 2).translate(0.1, 0, 0).applyMatrix4(q), c: C.iron });
    cups.push({ g: new THREE.SphereGeometry(0.08, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0.24, 0, 0).applyMatrix4(q), c: C.cup });
  }
  g.add(bone('cups', 0.34, H + 0.54, 0, cups, merge));
  const vane = [];
  addWire(vane, [0, 0, -0.3], [0, 0, 0.32], C.iron, 0.014);
  vane.push({ g: new THREE.ConeGeometry(0.045, 0.14, 7).rotateX(-Math.PI / 2).translate(0, 0, -0.35), c: C.hull });
  addQuad(vane, [0, -0.13, 0.36], [0, 0.13, 0.36], [0, 0.05, 0.14], [0, -0.05, 0.14], C.hull, 0.015);
  g.add(bone('vane', -0.34, H + 0.53, 0, vane, merge));
  const bc = [];
  addLathe(bc, [[0.09, -0.12], [0.1, 0], [0.07, 0.1], [0, 0.13]], 10, 0, 0, 0, C.light);
  const beacon = bone('beacon', 0, H + 0.72, 0, shine(bc, 2), merge);
  beacon.add(halo(night.light.color, 1.9, true));
  g.add(beacon);
  Object.assign(g.userData, { zones: C, setNight, update });
  return g;
}
export default createAsset;
