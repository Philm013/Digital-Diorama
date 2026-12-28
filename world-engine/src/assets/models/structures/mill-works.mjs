/*
 * Sails & Wheels: what wind and water turn. The sails and cap of a windmill, a water wheel in its race, and the many-bladed
 * wind pump of dry grazing land. The wind (or the stream) turns them through their rig.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addCylinder, addExtrusion, addLathe, addWire, assemble, BASE, bindPart, bothSides, COLORWAYS, MAT, METAL, moved, place, SMOOTH, span, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'mill-works', name: 'Sails & Wheels', category: 'Machines', summary: 'The sails and cap of a windmill, a water wheel, or the wind pump of dry grazing land: turned by the wind or the stream.' };
export const VARIANTS = {
  sails: { label: 'Windmill cap and sails', params: {} },
  'water-wheel': { label: 'Water wheel', params: { type: 'waterWheel', radius: 2.2, colorway: 'cottage' } },
  'wind-pump': { label: 'Wind pump', params: { type: 'windPump', radius: 1.5, height: 9, colorway: 'desert-adobe' } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'coastal', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  type: { type: 'choice', default: 'sails', options: ['sails', 'waterWheel', 'windPump'], label: 'Type', affects: 'geometry', describe: 'What it is.' },
  radius: { type: 'range', default: 7, min: 0.8, max: 12, step: 0.1, unit: 'm', label: 'Radius', affects: 'geometry', describe: 'From the hub to the tip.' },
  cap: { type: 'range', default: 2.1, min: 0, max: 5, step: 0.1, unit: 'm', label: 'Cap radius', affects: 'geometry', describe: 'Sails only: the turning cap they are set in; 0 for none.' },
  width: { type: 'range', default: 1, min: 0.3, max: 2.4, step: 0.05, unit: 'm', label: 'Wheel width', affects: 'geometry', describe: 'Water wheel only.' },
  height: { type: 'range', default: 8, min: 3, max: 16, step: 0.5, unit: 'm', label: 'Tower height', affects: 'geometry', describe: 'Wind pump only.' },
  cloth: { type: 'toggle', default: true, label: 'Sailcloth', affects: 'geometry', describe: 'Sails only: canvas spread over the frames.' },
  roof: zone('roof', 'Cap'), trim: zone('trim', 'Frames'), fabric: zone('fabric', 'Canvas'), beam: zone('beam', 'Timber'), metal: zone('metal', 'Metal'),
};
export const rig = {
  sails: { axis: 'z', range: [0, 360], mode: 'rotate', driver: 'wind-speed', gain: 0.16, max: 1.5, describe: 'Turned by the wind' },
  wheel: { axis: 'x', range: [0, 360], mode: 'rotate', driver: 'spin', gain: 0.75, describe: 'Turned by the stream' },
  fan: { axis: 'z', range: [0, 360], mode: 'rotate', driver: 'wind-speed', gain: 0.6, max: 5, describe: 'Turned by the wind' },
};
export const detach = ['sails', 'wheel', 'fan', 'cap', 'tower'];
export const night = {};
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, { ...userParams, fabric: userParams.fabric ?? '#e9e0cc' }), root = new THREE.Group(), S = [], M = [], Sm = [], R = p.radius;
  root.name = meta.id;
  if (p.type === 'sails') {
    const r = p.cap, front = r > 0 ? r + 0.55 : 0.2, hub = r > 0 ? r * 0.62 : 0, tilt = 0.12;
    if (r > 0) {
      // a boat-shaped cap: ribs of boards over an oval, higher at the front
      const seg = 14, rows = 6;
      for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
        const P = (a, q) => { const k = Math.cos((q * Math.PI) / 2), h = Math.sin((q * Math.PI) / 2); return [Math.sin(a) * r * 1.06 * k, h * r * 1.15, Math.cos(a) * r * 1.16 * k]; };
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, q0 = j / rows, q1 = (j + 1) / rows, g = new THREE.BufferGeometry(), A = P(a0, q0), B = P(a1, q0), D = P(a1, q1), E = P(a0, q1);
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(j === rows - 1 ? [...A, ...B, ...D] : [...A, ...B, ...D, ...A, ...D, ...E]), 3));
        S.push({ g, c: [C.roof, C.roof2, C.roof3][(i * 5 + j * 3) % 3] });
      }
      addCylinder(S, r * 1.1, r * 1.14, 0.22, 20, 0, -0.05, 0, C.trim);
      // the tail pole that turns the cap into the wind
      addBeam(S, [0, r * 0.5, -r], [0, -r * 1.6, -r * 2.6], 0.16, 0.16, C.beam);
      for (const s of [-1, 1]) addBeam(S, [s * r * 0.8, 0.1, -r * 0.7], [0, -r * 1.5, -r * 2.5], 0.1, 0.1, C.beam);
    }
    const g = pivot('sails', [0, hub, front]), B = [], K = [], I = [];
    addCylinder(B, 0.22, 0.26, front * 0.9, 10, 0, 0, -front * 0.45, C.beam, Math.PI / 2);
    addCylinder(I, 0.34, 0.34, 0.34, 12, 0, 0, 0.12, C.metal, Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const b = B.length, k = K.length, m = new THREE.Matrix4().makeRotationZ((i * Math.PI) / 2 + 0.35), w = R * 0.21, y0 = R * 0.2, y1 = R * 0.98, bars = Math.max(6, Math.round(R * 1.5));
      addBeam(B, [0, 0, 0.12], [0, R, 0.12], R * 0.028 + 0.05, R * 0.02 + 0.05, C.beam);
      for (let j = 0; j <= bars; j++) { const y = y0 + ((y1 - y0) * j) / bars; addBeam(B, [-w * 0.18, y, 0.12], [w, y, 0.12 + tilt * w], 0.045, 0.04, C.trim); }
      for (const x of [-w * 0.18, w * 0.5, w]) addBeam(B, [x, y0, 0.12 + tilt * Math.max(0, x)], [x, y1, 0.12 + tilt * Math.max(0, x)], 0.05, 0.04, C.trim);
      if (p.cloth) { const q = new THREE.PlaneGeometry(w * 0.98, y1 - y0, 2, 8), a = q.attributes.position; for (let v = 0; v < a.count; v++) { const x = a.getX(v) + w / 2; a.setZ(v, 0.17 + tilt * x + Math.sin((x / w) * Math.PI) * 0.05); a.setX(v, x); } q.computeVertexNormals(); q.translate(0, (y0 + y1) / 2, 0); for (const g of bothSides(q)) K.push({ g, c: C.fabric }); }
      moved(B, m, b); moved(K, m, k);
    }
    assemble(g, [['frame', B, MAT], ['cloth', K, SMOOTH], ['hub', I, METAL]], p.mergeForProduction);
    root.add(g);
  } else if (p.type === 'waterWheel') {
    const g = pivot('wheel', [0, R * 0.82, 0]), B = [], I = [], w = p.width, n = Math.max(12, Math.round(R * 10));
    addCylinder(B, 0.16, 0.16, w + 1.3, 12, 0, 0, 0, C.beam, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      const x = (s * w) / 2;
      B.push({ g: new THREE.TorusGeometry(R * 0.92, 0.07, 4, n).rotateY(Math.PI / 2).scale(1, 1, 1).translate(x, 0, 0), c: C.beam }, { g: new THREE.TorusGeometry(R * 0.7, 0.05, 4, n).rotateY(Math.PI / 2).translate(x, 0, 0), c: C.beam });
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; addBeam(B, [x, 0.12 * Math.cos(a), 0.12 * Math.sin(a)], [x, R * 0.95 * Math.cos(a), R * 0.95 * Math.sin(a)], 0.09, 0.09, C.trim); }
      addCylinder(I, 0.24, 0.24, 0.1, 12, x + s * 0.02, 0, 0, C.metal, 0, 0, Math.PI / 2);
    }
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n, a2 = a + 0.16;
      addBeam(B, [0, R * 0.7 * Math.cos(a), R * 0.7 * Math.sin(a)], [0, R * Math.cos(a2), R * Math.sin(a2)], w, 0.035, i % 3 ? C.floor : C.floor2);
    }
    assemble(g, [['wheel', B, MAT], ['iron', I, METAL]], p.mergeForProduction);
    root.add(g);
    // the wheel stands in a stone race and is fed by a timber flume
    const x = w / 2 + 0.45, L = R + 0.6;
    span(S, x, x + 0.4, -0.6, R * 0.82 - 0.16, -0.5, 0.5, C.stone); span(S, x - 0.02, x + 0.42, R * 0.82 - 0.16, R * 0.82 + 0.18, -0.28, 0.28, C.beam);
    span(S, x, x + 0.4, -0.6, 0.35, -L, L, C.stone2);
    const top = R * 1.82 + 0.16;
    span(S, -w / 2, w / 2, top, top + 0.06, -R - 2.4, 0.1, C.floor);
    for (const s of [-1, 1]) span(S, (s * w) / 2 - 0.04, (s * w) / 2 + 0.04, top, top + 0.36, -R - 2.4, 0.1, C.beam);
    span(Sm, -w / 2 + 0.04, w / 2 - 0.04, top + 0.06, top + 0.2, -R - 2.4, 0.1, 0x7fb4c4);
    for (const s of [-1, 1]) addBeam(S, [(s * w) / 2, -0.4, -R - 1.4], [(s * w) / 2, top, -R - 1.4], 0.14, 0.14, C.beam);
  } else {
    const H = p.height, f = 0.13 * H, at = (y) => f * (1 - 0.78 * (y / H)), legs = [[1, 1], [1, -1], [-1, -1], [-1, 1]], rows = Math.max(3, Math.round(H / 2));
    for (const [sx, sz] of legs) addBeam(M, [sx * f, 0, sz * f], [sx * at(H), H, sz * at(H)], 0.07, 0.07, C.metal);
    for (let j = 0; j < rows; j++) { const y0 = (H * j) / rows, y1 = (H * (j + 1)) / rows; for (let i = 0; i < 4; i++) { const [ax, az] = legs[i], [bx, bz] = legs[(i + 1) % 4], q = at(y0), r = at(y1); addWire(M, [ax * r, y1, az * r], [bx * r, y1, bz * r], C.metal, 0.02, 5); addWire(M, [ax * q, y0, az * q], [bx * r, y1, bz * r], C.metal, 0.012, 5); } }
    addWire(M, [0, 0.2, 0], [0, H, 0], C.metal, 0.02, 5);
    span(S, -at(H * 0.93) - 0.25, at(H * 0.93) + 0.25, H * 0.93, H * 0.93 + 0.05, -at(H * 0.93) - 0.25, at(H * 0.93) + 0.25, C.floor);
    addCylinder(M, 0.13, 0.13, 0.7, 10, 0, H + 0.12, 0.05, C.metal, Math.PI / 2);
    addExtrusion(M, [[-0.25, 0], [-1.7, 0.45], [-2.1, 0.45], [-2.1, -0.45], [-1.7, -0.45]], -0.012, 0.012, C.roof, place(0, H + 0.12, 0, -Math.PI / 2));
    const g = pivot('fan', [0, H + 0.12, 0.42]), B = [], n = 18;
    for (let i = 0; i < n; i++) { const m = new THREE.Matrix4().makeRotationZ((i * 2 * Math.PI) / n), b = B.length; B.push({ g: new THREE.BoxGeometry(R * 0.23, R * 0.62, 0.012).rotateY(0.5).translate(0, R * 0.68, 0), c: i % 2 ? C.trim : C.clad3 }); addWire(B, [0, 0, 0], [0, R * 0.95, 0], C.metal, 0.014, 5); moved(B, m, b); }
    for (const r of [0.42, 0.9]) B.push({ g: new THREE.TorusGeometry(R * r, 0.015, 5, 30), c: C.metal });
    addCylinder(B, 0.1, 0.1, 0.2, 10, 0, 0, 0, C.metal, Math.PI / 2);
    assemble(g, [['fan', B, METAL]], p.mergeForProduction);
    root.add(g);
    // the tank it fills
    addLathe(M, [[0.75, 0], [0.78, 0], [0.78, 0.85], [0.72, 0.85], [0.72, 0.08], [0, 0.08]], 22, f + 1.5, 0.05, 0, C.metal);
    addCylinder(Sm, 0.72, 0.72, 0.02, 22, f + 1.5, 0.78, 0, 0x7fb4c4);
    addWire(M, [0, 0.95, 0], [f + 1, 0.95, 0], C.metal, 0.025, 6);
  }
  assemble(root, [['timber', S, MAT], ['metal', M, METAL], ['water', Sm, SMOOTH]], p.mergeForProduction);
  return root;
}
export default createAsset;
