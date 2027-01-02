/*
 * FISHING BOAT (High Detail)
 * Lofted hull with an open wheelhouse, mast, swinging boom and deck gear. Origin sits on the waterline.
 * A parametric low-poly model for three.js: one import, no loader, no textures.
 *
 * QUICK START
 *   import { createAsset } from './fishing-boat.mjs';
 *   scene.add(createAsset({ length: 10, customText: 'SK-204', mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, customText, length, beam, mastHeight, floats, colours
 * SPECS   4,628 triangles, 4 merged draw calls (incl. rig parts), 3.5 x 6.6 x 10.6 m (real-world scale).
 * PARTS   animate: boom (y)
 *         detach:  boom
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { addBlob, addExtrusion, addLathe, addQuad, addText, addWall, addWire, bindModule, bone, box, finish, GLASS_MAT, halo, MAT, rng, setNight, shine, textWidth, update } from './kit.mjs';

const BASE = {
  hull: '#2c6c86', keel: '#a63a2c', wall: '#f3efe3', trim: '#e7b23c', deck: '#b08a5c', glass: '#9accda', frame: '#2f3c44', interior: '#d9cbad',
  roof: '#c4452f', iron: '#5a666c', rope: '#c9b48a', float: '#ef7d31', sign: '#f8f4e8'
};
/** what its zones are made of in the realistic look, beside what they usually are (see ../wear.mjs) */
export const MADE = { hull: 'metal-painted', keel: 'metal-painted', wall: 'metal-painted', roof: 'metal-painted', trim: 'wood-painted', deck: 'wood-old', interior: 'wood-painted' };
export const COLORWAYS = {
  default: { ...BASE },
  crimson: { ...BASE, hull: '#b23a2c', keel: '#27343c', roof: '#27505f' },
  weathered: { ...BASE, hull: '#5f7a78', keel: '#7d4b3d', wall: '#cbc4b0', trim: '#a58a52', roof: '#7a5548' },
  night: { ...BASE, hull: '#22303a', keel: '#8c3a2e', trim: '#dcdccf', roof: '#dcdccf' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge each material into one draw call. Off returns individually selectable meshes.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  customText: { type: 'text', default: 'SK-204', label: 'Registration', affects: 'geometry', describe: 'Lettering on both sides of the wheelhouse roof board.' },
  length: { type: 'range', default: 10, min: 7, max: 15, step: 0.5, label: 'Length', affects: 'geometry', describe: 'Overall length in metres; hull stations are re-lofted.' },
  beam: { type: 'range', default: 3.4, min: 2.6, max: 4.6, step: 0.1, label: 'Beam', affects: 'geometry', describe: 'Maximum hull width in metres.' },
  mastHeight: { type: 'range', default: 5, min: 3, max: 8, step: 0.25, label: 'Mast height', affects: 'geometry', describe: 'Mast above deck in metres.' },
  floats: { type: 'range', default: 6, min: 0, max: 12, step: 1, label: 'Deck floats', affects: 'geometry', describe: 'Number of net floats stowed aft.' },
  hull: tint('hull', 'Hull'), roof: tint('roof', 'Wheelhouse roof'), trim: tint('trim', 'Rubbing strake')
};
export const rig = { boom: { axis: 'y', range: [-14, 14], driver: 'swing', describe: 'Boom swings as the hull rolls' } };
export const detach = ['boom'];
export const night = {
  masthead: { color: '#fff0c8', intensity: 0.8, distance: 9, bone: 'mastlight', describe: 'Masthead light' }
};
const ZONE_KEYS = Object.keys(BASE);
const { resolveParams } = bindModule({ BASE, COLORWAYS, params, ZONE_KEYS });

function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}
export function createAsset(userParams = {}) {
  const { p, C } = resolveParams(userParams);
  const merge = p.mergeForProduction;
  const g = new THREE.Group();
  g.name = 'fishing-boat';
  const parts = [], glassParts = [];
  const add = (geo, c) => parts.push({ g: geo, c });
  const L = p.length, B = p.beam / 2, S = 14, deckY = 0.55;

  // Hull stations from transom (v=0) to stem (v=1), bow towards +z. Six rings of shared vertices.
  const station = (i) => {
    const v = i / S, z = -L / 2 + v * L;
    const plan = Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (v - 0.42) / 0.58), 2.3)), 0.75) * (0.84 + 0.16 * Math.min(1, v / 0.4));
    const sheer = 0.95 + 0.95 * Math.pow(v, 2.6) + 0.12 * Math.pow(1 - v, 3), keel = -0.85 + 0.9 * Math.pow(v, 6), rake = 0.55 * Math.pow(v, 5);
    const b = B * plan + 0.02;
    return [[b, sheer, z + rake], [b * 0.985, sheer - 0.2, z + rake * 0.9], [b * 0.93, 0.18, z + rake * 0.5], [b * 0.8, Math.max(keel + 0.03, -0.3), z + rake * 0.2], [b * 0.38, Math.max(keel + 0.01, -0.68), z], [0.0, keel, z]];
  };
  const cols = [C.trim, C.hull, C.hull, C.keel, C.keel];
  for (let i = 0; i < S; i++) {
    const a = station(i), b = station(i + 1);
    for (let r = 0; r < 5; r++) for (const s of [1, -1]) {
      const f = (q) => [q[0] * s, q[1], q[2]];
      addQuad(parts, f(a[r]), f(b[r]), f(b[r + 1]), f(a[r + 1]), cols[r]);
    }
    // Deck planking follows the same station widths.
    if (i < S - 1) {
      const da = a[2], db = b[2], w0 = a[1][0] * 0.96, w1 = b[1][0] * 0.96;
      addQuad(parts, [-w0, deckY, da[2]], [w0, deckY, da[2]], [w1, deckY + 0.01, db[2]], [-w1, deckY + 0.01, db[2]], i % 2 ? C.deck : C.rope);
    }
    for (const s of [1, -1]) addWire(parts, [a[0][0] * s, a[0][1], a[0][2]], [b[0][0] * s, b[0][1], b[0][2]], C.trim, 0.055, 6);
  }
  const tr = station(0);
  for (let r = 0; r < 5; r++) addQuad(parts, [tr[r][0], tr[r][1], tr[r][2]], [-tr[r][0], tr[r][1], tr[r][2]], [-tr[r + 1][0], tr[r + 1][1], tr[r + 1][2]], [tr[r + 1][0], tr[r + 1][1], tr[r + 1][2]], cols[r]);
  addWire(parts, [-tr[0][0], tr[0][1], tr[0][2]], [tr[0][0], tr[0][1], tr[0][2]], C.trim, 0.055, 6);

  // Bow rail.
  let last = {};
  for (let i = S - 5; i <= S; i++) for (const s of [1, -1]) {
    const q = station(i)[0], a = [q[0] * s, q[1], q[2]], b = [q[0] * s * 1.02, q[1] + 0.55, q[2]];
    addWire(parts, a, b, C.iron, 0.02, 5);
    if (last[s]) addWire(parts, last[s], b, C.iron, 0.024, 5);
    last[s] = b;
  }

  // Wheelhouse: four punctured walls, door aft.
  const ww = Math.min(p.beam * 0.58, 2.1), wd = L * 0.2, wh = 1.95, wz = L * 0.08, y0 = deckY + 0.02;
  const win = (u, w) => ({ u, w, y0: 0.95, y1: 1.7, kind: 'window', mullions: 0 });
  const X = ww / 2, Z0 = wz - wd / 2, Z1 = wz + wd / 2;
  addWall(parts, glassParts, C, { a: [-X, Z1], b: [X, Z1], y0, h: wh, t: 0.1, openings: [win(ww * 0.27, ww * 0.42), win(ww * 0.73, ww * 0.42)] });
  addWall(parts, glassParts, C, { a: [X, Z1 - 0.1], b: [X, Z0 + 0.1], y0, h: wh, t: 0.1, openings: [win(wd / 2 - 0.1, wd * 0.6)] });
  addWall(parts, glassParts, C, { a: [X, Z0], b: [-X, Z0], y0, h: wh, t: 0.1, openings: [{ u: ww * 0.36, w: 0.72, y0: 0, y1: 1.8, kind: 'door' }] });
  addWall(parts, glassParts, C, { a: [-X, Z0 + 0.1], b: [-X, Z1 - 0.1], y0, h: wh, t: 0.1, openings: [win(wd / 2 - 0.1, wd * 0.6)] });
  const roof = new THREE.Shape(); roof.moveTo(-X - 0.2, 0); roof.quadraticCurveTo(0, 0.26, X + 0.2, 0); roof.lineTo(X + 0.2, -0.08); roof.lineTo(-X - 0.2, -0.08); roof.closePath();
  addExtrusion(parts, roof, wd + 0.5, C.roof, new THREE.Matrix4().setPosition(0, y0 + wh + 0.08, Z0 - 0.15));
  add(box(ww - 0.3, 0.5, 0.35, 0, y0 + 0.65, Z1 - 0.32), C.deck);
  parts.push({ g: new THREE.TorusGeometry(0.2, 0.025, 5, 14).translate(0, y0 + 1.05, Z1 - 0.56), c: C.iron });

  const size = 0.3, tw = textWidth(p.customText, size);
  if (tw > 0) for (const s of [1, -1]) {
    const m = new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(s * (X + 0.23), y0 + wh + 0.06, wz);
    parts.push({ g: box(Math.min(tw + 0.24, wd + 0.8), size + 0.16, 0.05).applyMatrix4(m), c: C.frame });
    addText(parts, p.customText, size, 0, -size / 2, C.sign, 0.03, new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(s * (X + 0.265), y0 + wh + 0.06, wz));
  }

  // Mast, stays, winch, floats and a coil of rope.
  const mz = Z0 - 0.35, mh = p.mastHeight, my = deckY + mh;
  addLathe(parts, [[0.1, 0], [0.09, mh * 0.6], [0.05, mh], [0, mh + 0.03]], 8, 0, deckY, mz, C.trim);
  const bow = station(S)[0];
  addWire(parts, [0, my, mz], [0, bow[1] + 0.05, bow[2]], C.iron, 0.012, 4);
  for (const s of [1, -1]) addWire(parts, [0, my - 0.2, mz], [s * B * 0.92, 0.95, mz - 0.8], C.iron, 0.012, 4);
  parts.push({ g: new THREE.CylinderGeometry(0.26, 0.26, 1.0, 14).rotateZ(Math.PI / 2).translate(0, deckY + 0.42, -L * 0.3), c: C.rope });
  for (const s of [-0.55, 0.55]) parts.push({ g: new THREE.CylinderGeometry(0.38, 0.38, 0.06, 14).rotateZ(Math.PI / 2).translate(s, deckY + 0.42, -L * 0.3), c: C.iron });
  parts.push({ g: new THREE.TorusGeometry(0.3, 0.07, 5, 14).rotateX(Math.PI / 2).translate(-B * 0.45, deckY + 0.08, L * 0.28), c: C.rope });
  const R = rng(5);
  for (let i = 0; i < Math.round(p.floats); i++) addBlob(parts, 0.17, 2, (R() - 0.5) * B * 1.1, deckY + 0.17 + (i > 6 ? 0.25 : 0), -L * 0.4 + (R() - 0.5) * 0.7, C.float);

  g.add(finish(parts, MAT, 'solid', merge));
  const glass = finish(glassParts, GLASS_MAT, 'glass', merge);
  if (glass) g.add(glass);

  const boom = [];
  addWire(boom, [0, 0, 0], [0, 0.7, -L * 0.34], C.trim, 0.055, 7);
  addWire(boom, [0, mh * 0.5, 0], [0, 0.7, -L * 0.34], C.iron, 0.012, 4);
  addWire(boom, [0, 0.7, -L * 0.34], [0, -0.25, -L * 0.34], C.rope, 0.014, 4);
  boom.push({ g: new THREE.TorusGeometry(0.08, 0.022, 5, 10).translate(0, -0.32, -L * 0.34), c: C.iron });
  g.add(bone('boom', 0, deckY + mh * 0.34, mz, boom, merge));
  const ml = [];
  addBlob(ml, 0.08, 1, 0, 0, 0, C.sign);
  const mastlight = bone('mastlight', 0, my + 0.08, mz, shine(ml), merge);
  mastlight.add(halo(night.masthead.color, 1.9));
  g.add(mastlight);
  Object.assign(g.userData, { zones: C, setNight, update });
  return g;
}
export default createAsset;
