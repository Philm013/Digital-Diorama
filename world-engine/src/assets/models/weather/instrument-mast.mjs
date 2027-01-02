/*
 * INSTRUMENT MAST (High Detail)
 * Guyed lattice mast with cup anemometer, wind vane, louvred screen and rain gauge.
 * A parametric low-poly model for three.js: one import, no loader, no textures.
 *
 * QUICK START
 *   import { createAsset } from './instrument-mast.mjs';
 *   scene.add(createAsset({ height: 10, mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, height, cups, guys, screen, colours
 * SPECS   3,268 triangles, 5 merged draw calls (incl. rig parts), 7.8 x 13.1 x 6.8 m (real-world scale).
 * PARTS   animate: cups (y), vane (y)
 *         detach:  cups, vane, screen
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { addBlob, addCylinder, addExtrusion, addLathe, addQuad, addWire, bindModule, bone, box, finish, halo, MAT, setNight, shine, update } from './kit.mjs';

const BASE = {
  lattice: '#e8e5da', band: '#d1432f', iron: '#48545b', cup: '#1f2a31', vane: '#d1432f', screen: '#fbfaf4', louvre: '#e3e4de', gauge: '#b8783f', panel: '#24456b', stone: '#8e908b'
};
/** what its zones are made of in the realistic look, beside what they usually are (see ../wear.mjs) */
export const MADE = { lattice: 'metal-painted', band: 'metal-painted', screen: 'wood-painted', louvre: 'wood-painted', gauge: 'metal-copper', stone: 'weathered-concrete' };
export const COLORWAYS = {
  default: { ...BASE },
  galvanised: { ...BASE, lattice: '#a9b2b5', band: '#8b969b', vane: '#e0a52e', gauge: '#8d989c' },
  highland: { ...BASE, lattice: '#5a6b5c', band: '#e6e1d0', vane: '#e6e1d0', cup: '#2c332d' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge each material into one draw call. Off returns individually selectable meshes.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  height: { type: 'range', default: 10, min: 5, max: 16, step: 0.5, label: 'Mast height', affects: 'geometry', describe: 'Height in metres; lattice bays are recalculated. 10 m is the WMO standard.' },
  cups: { type: 'range', default: 3, min: 3, max: 6, step: 1, label: 'Anemometer cups', affects: 'geometry', describe: 'Number of cups on the rotor.' },
  guys: { type: 'toggle', default: true, label: 'Guy wires', affects: 'geometry', describe: 'Adds three guy ropes and anchors.' },
  screen: { type: 'toggle', default: true, label: 'Stevenson screen', affects: 'geometry', describe: 'Adds the louvred thermometer shelter.' },
  lattice: tint('lattice', 'Mast'), band: tint('band', 'Bands'), vane: tint('vane', 'Vane')
};
export const rig = {
  cups: { axis: 'y', range: [0, 360], driver: 'wind-speed', gain: 0.9, describe: 'Cups spin with wind speed' },
  vane: { axis: 'y', range: [0, 360], driver: 'wind-direction', describe: 'Pointer faces the wind' }
};
export const detach = ['cups', 'vane', 'screen'];
export const night = { obstruction: { color: '#ff4a3a', intensity: 0.5, distance: 5, bone: 'beacon', blink: true, describe: 'Red obstruction light' } };
const ZONE_KEYS = Object.keys(BASE);
const { resolveParams } = bindModule({ BASE, COLORWAYS, params, ZONE_KEYS });

function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}
export function createAsset(userParams = {}) {
  const { p, C } = resolveParams(userParams);
  const merge = p.mergeForProduction;
  const g = new THREE.Group();
  g.name = 'instrument-mast';
  const parts = [];
  const add = (geo, c) => parts.push({ g: geo, c });
  const H = p.height, bays = Math.round(H / 0.8), bh = H / bays, rad = 0.24;
  const leg = (k, y) => { const a = (k / 3) * Math.PI * 2 + Math.PI / 6; return [Math.cos(a) * rad, y, Math.sin(a) * rad]; };

  addCylinder(parts, 0.6, 0.7, 1.4, 10, 0, -0.55, 0, 0, 0, 0, C.stone);
  for (let b = 0; b < bays; b++) {
    const y0 = 0.1 + b * bh, y1 = y0 + bh, c = Math.floor(b / 2) % 2 ? C.band : C.lattice;
    for (let k = 0; k < 3; k++) {
      addWire(parts, leg(k, y0), leg(k, y1), c, 0.03, 6);
      addWire(parts, leg(k, y1), leg(k + 1, y1), c, 0.016, 4);
      addWire(parts, leg(k + (b % 2), y0), leg(k + 1 - (b % 2), y1), c, 0.016, 4);
    }
  }
  const T = H + 0.1;
  addWire(parts, [-0.95, T, 0], [0.95, T, 0], C.iron, 0.035, 6);
  addWire(parts, [0.9, T, 0], [0.9, T + 0.42, 0], C.iron, 0.028, 6);
  addWire(parts, [-0.9, T, 0], [-0.9, T + 0.42, 0], C.iron, 0.028, 6);
  addWire(parts, [0, T, 0], [0, T + 1.3, 0], C.iron, 0.016, 5);

  if (p.guys) for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6, r = H * 0.42, foot = [Math.cos(a) * r, 0.1, Math.sin(a) * r];
    for (const f of [0.62, 0.95]) addWire(parts, leg(k, H * f), foot, C.iron, 0.012, 4);
    addLathe(parts, [[0.24, -0.9], [0.22, 0.06], [0.08, 0.16], [0, 0.17]], 8, foot[0], 0, foot[2], C.stone);
  }

  // Solar panel, logger, rain gauge (lathe-turned copper funnel).
  add(box(0.5, 0.7, 0.24, 0, 1.4, 0.36), C.louvre);
  add(box(0.9, 0.62, 0.05).rotateX(-0.85).translate(0, 2.35, 0.55), C.panel);
  addWire(parts, [0, 2.3, 0.1], [0, 2.3, 0.55], C.iron, 0.03);
  addLathe(parts, [[0.14, -0.6], [0.14, 0.02], [0.13, 0.5], [0.13, 0.62], [0.18, 0.72], [0.18, 0.92], [0.16, 0.92], [0.03, 0.7], [0, 0.7]], 16, 1.7, 0, 1.4, C.gauge);
  g.add(finish(parts, MAT, 'solid', merge));

  if (p.screen) {
    const s = [], put = (geo, c) => s.push({ g: geo, c });
    for (const a of [-0.38, 0.38]) for (const b of [-0.32, 0.32]) addWire(s, [a, -1.6, b], [a * 0.9, 1.15, b * 0.9], C.screen, 0.04, 5);
    put(box(0.96, 0.05, 0.8, 0, 1.17, 0), C.screen);
    for (const a of [-0.44, 0.44]) for (const b of [-0.36, 0.36]) put(box(0.06, 0.78, 0.06, a, 1.57, b), C.screen);
    // True slatted louvres: air (and light) passes between them.
    for (let i = 0; i < 9; i++) {
      const y = 1.24 + i * 0.082;
      for (const b of [-0.36, 0.36]) put(box(0.84, 0.012, 0.09).rotateX(b > 0 ? 0.7 : -0.7).translate(0, y, b), C.louvre);
      for (const a of [-0.44, 0.44]) put(box(0.09, 0.012, 0.68).rotateZ(a > 0 ? -0.7 : 0.7).translate(a, y, 0), C.louvre);
    }
    addWire(s, [0, 1.25, 0], [0, 1.85, 0], C.band, 0.025, 6);
    addQuad(s, [-0.58, 2.0, 0.5], [0.58, 2.0, 0.5], [0.58, 2.1, -0.5], [-0.58, 2.1, -0.5], C.screen, 0.05);
    g.add(bone('screen', -2.2, 0, 0.8, s, merge));
  }

  const cups = [], n = Math.round(p.cups);
  addCylinder(cups, 0.05, 0.05, 0.16, 8, 0, 0, 0, 0, 0, 0, C.iron);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, q = new THREE.Matrix4().makeRotationY(a);
    const arm = new THREE.CylinderGeometry(0.014, 0.014, 0.34, 5).rotateZ(Math.PI / 2).translate(0.17, 0, 0).applyMatrix4(q);
    const cup = new THREE.SphereGeometry(0.12, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0.4, 0, 0).applyMatrix4(q);
    cups.push({ g: arm, c: C.iron }, { g: cup, c: C.cup });
  }
  g.add(bone('cups', 0.9, T + 0.48, 0, cups, merge));

  // Vane: +z is downwind (tail), -z is the pointer.
  const vane = [];
  addWire(vane, [0, 0, -0.5], [0, 0, 0.5], C.iron, 0.02, 6);
  vane.push({ g: new THREE.ConeGeometry(0.07, 0.22, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.58), c: C.vane });
  const tail = new THREE.Shape(); tail.moveTo(0, 0); tail.lineTo(0.42, 0.24); tail.lineTo(0.55, 0.24); tail.quadraticCurveTo(0.42, 0, 0.55, -0.24); tail.lineTo(0.42, -0.24); tail.closePath();
  addExtrusion(vane, tail, 0.02, C.vane, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0.01, 0, 0.2));
  g.add(bone('vane', -0.9, T + 0.46, 0, vane, merge));

  const bc = [];
  addBlob(bc, 0.07, 1, 0, 0, 0, C.band);
  const beacon = bone('beacon', 0, T + 1.34, 0, shine(bc, 2), merge);
  beacon.add(halo(night.obstruction.color, 1.9, true));
  g.add(beacon);
  Object.assign(g.userData, { zones: C, setNight, update });
  return g;
}
export default createAsset;
