/*
 * WINDSOCK (High Detail)
 * Striped fabric cone on a pole; five chained segments lift and droop with the wind.
 * A parametric low-poly model for three.js: one import, no loader, no textures.
 *
 * QUICK START
 *   import { createAsset } from './windsock.mjs';
 *   scene.add(createAsset({ poleHeight: 6, length: 3, mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, poleHeight, length, mouth, colours
 * SPECS   674 triangles, 7 merged draw calls (incl. rig parts), 1.0 x 7.5 x 3.8 m (real-world scale).
 * PARTS   animate: sock (y), sock_1 .. sock_5 (x)
 *         detach:  sock
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { addLathe, addWire, bindModule, bone, finish, MAT } from './kit.mjs';

const BASE = { stripe: '#e0512f', cloth: '#f7f3e8', pole: '#dfe1dc', iron: '#4b565c', stone: '#8d8f8a' };
/** what its zones are made of in the realistic look, beside what they usually are (see ../wear.mjs) */
export const MADE = { cloth: 'orange-ripstop-nylon', stripe: 'orange-ripstop-nylon', pole: 'metal-painted', stone: 'weathered-concrete' };
export const COLORWAYS = {
  default: { ...BASE },
  marine: { ...BASE, stripe: '#23577a', cloth: '#f4f4ee' },
  hazard: { ...BASE, stripe: '#1f262a', cloth: '#f2c335' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge each material into one draw call. Off returns individually selectable meshes.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  poleHeight: { type: 'range', default: 6, min: 3, max: 9, step: 0.5, label: 'Pole height', affects: 'geometry', describe: 'Pole height in metres.' },
  length: { type: 'range', default: 3, min: 1.6, max: 4.5, step: 0.1, label: 'Sock length', affects: 'geometry', describe: 'Fabric length in metres, split into five hinged segments.' },
  mouth: { type: 'range', default: 0.42, min: 0.25, max: 0.7, step: 0.01, label: 'Mouth radius', affects: 'geometry', describe: 'Radius of the wire hoop in metres.' },
  stripe: tint('stripe', 'Stripes'), cloth: tint('cloth', 'Cloth'), pole: tint('pole', 'Pole')
};
export const rig = {
  sock: { axis: 'y', range: [0, 360], driver: 'wind-direction', describe: 'Swivels downwind' },
  sock_1: { axis: 'x', range: [0, 34], driver: 'wind-droop', describe: 'Fabric droop' },
  sock_2: { axis: 'x', range: [0, 19], driver: 'wind-droop', describe: 'Fabric droop' },
  sock_3: { axis: 'x', range: [0, 14], driver: 'wind-droop', describe: 'Fabric droop' },
  sock_4: { axis: 'x', range: [0, 10], driver: 'wind-droop', describe: 'Fabric droop' },
  sock_5: { axis: 'x', range: [0, 7], driver: 'wind-droop', describe: 'Fabric droop' }
};
export const detach = ['sock'];
export const night = {};
const ZONE_KEYS = Object.keys(BASE);
const { resolveParams } = bindModule({ BASE, COLORWAYS, params, ZONE_KEYS });

function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}
export function createAsset(userParams = {}) {
  const { p, C } = resolveParams(userParams);
  const merge = p.mergeForProduction;
  const g = new THREE.Group();
  g.name = 'windsock';
  const parts = [], H = p.poleHeight, R = p.mouth, seg = 5, L = p.length / seg, gap = 0.16;
  addLathe(parts, [[0.5, -1.2], [0.46, 0.08], [0.2, 0.16], [0.11, 0.17], [0.09, 0.3], [0.055, H - 0.1], [0.075, H - 0.05], [0.075, H + 0.1], [0, H + 0.16]], 12, 0, 0, 0, C.pole);
  for (const a of [0, 1, 2]) { const q = (a / 3) * Math.PI * 2; addWire(parts, [Math.cos(q) * 0.36, 0.08, Math.sin(q) * 0.36], [Math.cos(q) * 0.07, 0.7, Math.sin(q) * 0.07], C.iron, 0.025, 5); }
  g.add(finish(parts, MAT, 'solid', merge));

  // Swivel frame and hoop. The sock flies along +z.
  const fr = [];
  fr.push({ g: new THREE.TorusGeometry(R, 0.022, 6, 20).translate(0, 0, gap + 0.1), c: C.iron });
  for (const s of [-1, 1]) addWire(fr, [0, s * R, gap + 0.1], [0, s * R * 0.35, 0], C.iron, 0.02, 5);
  addWire(fr, [0, -R * 0.45, 0], [0, R * 0.45, 0], C.iron, 0.05, 8);
  const sock = bone('sock', 0, H - 0.15, 0, fr, merge);

  // Neighbouring frusta share the same ring radius, so the cone stays continuous.
  const ringR = (i) => R * (1 - (i / seg) * 0.52);
  let parent = sock;
  for (let i = 0; i < seg; i++) {
    const f = [];
    const geo = new THREE.CylinderGeometry(ringR(i + 1), ringR(i), L * 1.03, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, L / 2);
    f.push({ g: geo, c: i % 2 ? C.cloth : C.stripe });
    const b = bone(`sock_${i + 1}`, 0, 0, i === 0 ? gap + 0.1 : L, f, merge);
    parent.add(b);
    parent = b;
  }
  g.add(sock);
  g.userData.zones = C;
  return g;
}
export default createAsset;
