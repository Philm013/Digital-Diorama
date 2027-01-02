/*
 * WEATHER STATION (High Detail)
 * A hollow, enterable observing station with a geodesic radome, roof deck and lettered sign.
 * A parametric low-poly model for three.js: one import, no loader, no textures.
 *
 * QUICK START
 *   import { createAsset } from './weather-station.mjs';
 *   scene.add(createAsset({ width: 10, customText: 'WX-01', mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, customText, width, depth, wallHeight, windows, radome, ladder, colours
 * SPECS   5,262 triangles, 6 merged draw calls (incl. rig parts), 10.8 x 9.6 x 7.4 m (real-world scale).
 * PARTS   animate: door (y), scanner (y)
 *         detach:  door, scanner, radome
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { addLathe, addText, addWall, addWire, bindModule, bone, box, finish, GLASS_MAT, MAT, setNight, shine, textWidth, update } from './kit.mjs';

const BASE = {
  wall: '#e9e6dc', trim: '#c23b2c', roof: '#5b6468', glass: '#8fc3d8', frame: '#33424c', interior: '#d9cfb8',
  floor: '#8d7255', stone: '#8b8d88', iron: '#4a555c', radome: '#f4f4ef', radomeAlt: '#e2e6e4', screen: '#6fe0b0', sign: '#fbf7ea'
};
/** what its zones are made of in the realistic look, beside what they usually are (see ../wear.mjs) */
export const MADE = { wall: 'white-painted-wall', interior: 'white-painted-wall', trim: 'metal-painted', roof: 'mineral-felt-roof', floor: 'european-oak-boards', stone: 'weathered-concrete' };
export const COLORWAYS = {
  default: { ...BASE },
  arctic: { ...BASE, wall: '#d8432f', trim: '#f2efe6', roof: '#394a57', frame: '#f2efe6', floor: '#7a6a58' },
  weathered: { ...BASE, wall: '#b9b3a1', trim: '#5f7f86', roof: '#6a6257', frame: '#4c4a42', radome: '#dcd9cd', radomeAlt: '#cbcabf' },
  modern: { ...BASE, wall: '#3c4a54', trim: '#e8b23a', roof: '#2a333a', frame: '#e4e6e3', interior: '#ece8df', stone: '#70767a' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge each material into one draw call. Off returns individually selectable meshes.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  customText: { type: 'text', default: 'WX-01', label: 'Sign text', affects: 'geometry', describe: 'Lettering on the roof sign.' },
  width: { type: 'range', default: 10, min: 8, max: 15, step: 0.5, label: 'Width', affects: 'geometry', describe: 'Frontage in metres.' },
  depth: { type: 'range', default: 6, min: 5, max: 9, step: 0.5, label: 'Depth', affects: 'geometry', describe: 'Building depth in metres.' },
  wallHeight: { type: 'range', default: 2.9, min: 2.6, max: 4, step: 0.1, label: 'Wall height', affects: 'geometry', describe: 'Floor to ceiling in metres.' },
  windows: { type: 'range', default: 3, min: 1, max: 5, step: 1, label: 'Front windows', affects: 'geometry', describe: 'Number of window bays beside the door.' },
  radome: { type: 'range', default: 1.9, min: 1.2, max: 2.5, step: 0.1, label: 'Radome radius', affects: 'geometry', describe: 'Radius of the geodesic radar cover.' },
  ladder: { type: 'toggle', default: true, label: 'Roof ladder', affects: 'geometry', describe: 'Adds the side access ladder.' },
  wall: tint('wall', 'Walls'), trim: tint('trim', 'Trim'), roof: tint('roof', 'Roof')
};
export const rig = {
  door: { axis: 'y', range: [0, -100], driver: 'manual', describe: 'Entry door swings outward' },
  scanner: { axis: 'y', range: [0, 360], driver: 'spin', gain: 2.2, describe: 'Roof radar bar rotates' }
};
export const detach = ['door', 'scanner', 'radome'];
export const night = {
  interior: { color: '#ffbe6b', intensity: 1, distance: 14, offset: [0, 2.2, 0], describe: 'Warm duty-room light' }
};
const ZONE_KEYS = Object.keys(BASE);
const { resolveParams } = bindModule({ BASE, COLORWAYS, params, ZONE_KEYS });

function tint(zone, label) {
  return { type: 'color', default: BASE[zone], label, affects: 'colors', describe: `Albedo of the ${zone} zone.` };
}
// Geodesic shell from exact icosphere corners; seams are laid along the very same edges.
function radomeParts(R, C) {
  const out = [], geo = new THREE.IcosahedronGeometry(R, 2), pos = geo.attributes.position, cut = -R * 0.62, seen = new Set();
  const P = (i) => [pos.getX(i), Math.max(pos.getY(i), cut), pos.getZ(i)];
  const key = (p) => p.map((v) => v.toFixed(3)).join(',');
  for (let i = 0; i < pos.count; i += 3) {
    const t = [P(i), P(i + 1), P(i + 2)];
    if (t.every((p) => p[1] <= cut + 1e-6)) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t.flat()), 3));
    out.push({ g, c: (i / 3) % 3 === 0 ? C.radomeAlt : C.radome });
    for (let e = 0; e < 3; e++) {
      const a = t[e], b = t[(e + 1) % 3], k = [key(a), key(b)].sort().join('|');
      if (seen.has(k)) continue;
      seen.add(k); addWire(out, a, b, C.radomeAlt, 0.022, 4);
    }
  }
  return out;
}
export function createAsset(userParams = {}) {
  const { p, C } = resolveParams(userParams);
  const merge = p.mergeForProduction;
  const g = new THREE.Group();
  g.name = 'weather-station';
  const parts = [], glassParts = [];
  const add = (geo, c) => parts.push({ g: geo, c });
  const w = p.width, d = p.depth, h = p.wallHeight, t = 0.22, F = 0.3, top = F + h;

  // Footing runs well below grade so the building can sit on sloping ground.
  add(box(w + 0.3, 2.8, d + 0.3, 0, F - 0.06 - 1.4, 0), C.stone);
  add(box(w - 0.06, 0.06, d - 0.06, 0, F - 0.03, 0), C.floor);

  const doorU = w - 1.35, doorW = 1.05, n = Math.round(p.windows);
  const span = w - 2.5 - 0.5, bay = span / n;
  const front = [{ u: doorU, w: doorW, y0: 0, y1: 2.15, kind: 'door' }];
  for (let i = 0; i < n; i++) front.push({ u: 0.5 + bay * (i + 0.5), w: bay - 0.34, y0: 0.9, y1: 2.15, kind: 'window', mullions: bay > 2 ? 2 : 1, transom: true });
  addWall(parts, glassParts, C, { a: [-w / 2, d / 2], b: [w / 2, d / 2], y0: F, h, t, openings: front });
  addWall(parts, glassParts, C, { a: [w / 2, d / 2 - t], b: [w / 2, -d / 2 + t], y0: F, h, t, openings: [{ u: d * 0.3, w: 1.3, y0: 0.9, y1: 2.15, kind: 'window', transom: true }] });
  addWall(parts, glassParts, C, { a: [w / 2, -d / 2], b: [-w / 2, -d / 2], y0: F, h, t, openings: [{ u: w * 0.3, w: 1.8, y0: 1.2, y1: 2.15, kind: 'window', mullions: 2 }, { u: w * 0.7, w: 1.8, y0: 1.2, y1: 2.15, kind: 'window', mullions: 2 }] });
  addWall(parts, glassParts, C, { a: [-w / 2, -d / 2 + t], b: [-w / 2, d / 2 - t], y0: F, h, t, openings: [{ u: d / 2 - t, w: 2, y0: 0.9, y1: 2.15, kind: 'window', mullions: 2, transom: true }] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(box(0.16, h, 0.16, sx * (w / 2 - 0.05), F + h / 2, sz * (d / 2 - 0.05)), C.trim);

  // Roof: ceiling lining, joists, slab, fascia.
  add(box(w - t * 2, 0.04, d - t * 2, 0, top - 0.02, 0), C.interior);
  const joists = Math.round(w / 0.9);
  for (let i = 1; i < joists; i++) add(box(0.08, 0.14, d - t * 2, -w / 2 + (w * i) / joists, top - 0.11, 0), C.floor);
  add(box(w + 0.6, 0.18, d + 0.6, 0, top + 0.09, 0), C.roof);
  for (const s of [-1, 1]) {
    add(box(w + 0.68, 0.26, 0.06, 0, top + 0.12, s * (d / 2 + 0.33)), C.trim);
    add(box(0.06, 0.26, d + 0.6, s * (w / 2 + 0.31), top + 0.12, 0), C.trim);
  }
  const RT = top + 0.18;

  // Railing.
  const rx = w / 2 + 0.12, rz = d / 2 + 0.12, corners = [[-rx, rz], [rx, rz], [rx, -rz], [-rx, -rz]];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4], k = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4));
    for (let j = 0; j < k; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / k, z = a[1] + ((b[1] - a[1]) * j) / k;
      addWire(parts, [x, RT, z], [x, RT + 1, z], C.iron, 0.028, 5);
    }
    for (const y of [0.52, 1]) addWire(parts, [a[0], RT + y, a[1]], [b[0], RT + y, b[1]], C.iron, 0.026, 5);
  });

  // Roof sign.
  const size = 0.62, tw = textWidth(p.customText, size), sx = Math.min(w / 2 - tw / 2 - 0.5, w * 0.2), sz = d / 2 + 0.2;
  if (tw > 0) {
    add(box(tw + 0.5, size + 0.36, 0.07, sx, RT + 0.62, sz), C.trim);
    addText(parts, p.customText, size, sx, RT + 0.62 - size / 2, C.sign, 0.05, new THREE.Matrix4().makeTranslation(0, 0, sz + 0.055));
  }

  // Door canopy, lamp, steps.
  const dx = -w / 2 + doorU;
  add(box(1.7, 0.08, 0.9, dx, F + 2.42, d / 2 + 0.42), C.trim);
  for (const s of [-0.75, 0.75]) addWire(parts, [dx + s, F + 2.38, d / 2 + 0.8], [dx + s, F + 1.95, d / 2], C.iron, 0.025);
  add(box(1.7, 0.6, 0.45, dx, F - 0.3, d / 2 + 0.36), C.stone);
  add(box(2.0, 0.6, 0.45, dx, F - 0.45, d / 2 + 0.78), C.stone);

  if (p.ladder) {
    const lx = w / 2 + 0.42, lz = -d * 0.28;
    for (const s of [-0.22, 0.22]) addWire(parts, [lx, 0.1, lz + s], [lx, RT + 1.05, lz + s], C.iron, 0.03);
    for (let y = 0.4; y < RT + 0.9; y += 0.3) addWire(parts, [lx, y, lz - 0.22], [lx, y, lz + 0.22], C.iron, 0.02);
  }

  // Duty room: chart table, desk with screens, equipment rack, stool.
  add(box(w * 0.5, 0.06, 0.8, -w * 0.12, F + 0.82, -d / 2 + t + 0.45), C.floor);
  for (const s of [-0.24, 0.24]) add(box(0.07, 0.8, 0.6, -w * 0.12 + s * w * 0.95, F + 0.4, -d / 2 + t + 0.45), C.frame);
  for (let i = 0; i < 3; i++) {
    const x = -w * 0.12 + (i - 1) * 0.85;
    add(box(0.68, 0.44, 0.05, x, F + 1.18, -d / 2 + t + 0.3), C.frame);
    add(box(0.6, 0.36, 0.02, x, F + 1.18, -d / 2 + t + 0.335), C.screen);
    addWire(parts, [x, F + 0.85, -d / 2 + t + 0.3], [x, F + 0.98, -d / 2 + t + 0.3], C.frame, 0.03);
  }
  add(box(0.7, 1.9, 0.6, w / 2 - t - 0.45, F + 0.95, -d / 2 + t + 0.4), C.iron);
  for (let i = 0; i < 5; i++) add(box(0.56, 0.05, 0.02, w / 2 - t - 0.45, F + 0.45 + i * 0.3, -d / 2 + t + 0.71), C.screen);
  add(box(1.6, 0.06, 1, -w * 0.15, F + 0.95, 0.4), C.floor);
  for (const a of [-0.7, 0.7]) for (const b of [-0.4, 0.4]) addWire(parts, [-w * 0.15 + a, F, 0.4 + b], [-w * 0.15 + a, F + 0.92, 0.4 + b], C.frame, 0.035);
  addLathe(parts, [[0.02, 0], [0.2, 0.02], [0.04, 0.08], [0.04, 0.6], [0.19, 0.64], [0.17, 0.7], [0, 0.71]], 12, -w * 0.05, F, -d / 2 + 1.7, C.trim);

  const solid = finish(parts, MAT, 'solid', merge);
  if (solid) g.add(solid);
  const glass = finish(shine(glassParts, 3), GLASS_MAT, 'glass', merge);
  if (glass) g.add(glass);

  // Radome on its drum.
  const R = p.radome, dome = radomeParts(R, C);
  addLathe(dome, [[R * 0.62, -R * 0.62 - 0.55], [R * 0.86, -R * 0.62 - 0.5], [R * 0.86, -R * 0.62], [R * 0.7, -R * 0.62 + 0.04]], 20, 0, 0, 0, C.trim);
  g.add(bone('radome', -w / 2 + R + 0.55, RT + 0.55 + R * 0.62, -d / 2 + R + 0.3, dome, merge));

  // Rotating radar bar on a short pole.
  const sc = [];
  addWire(sc, [0, -1.5, 0], [0, 0, 0], C.iron, 0.06, 8);
  add(box(0.5, 0.12, 0.5, w / 2 - 1, RT + 0.06, -d / 2 + 1), C.iron);
  sc.push({ g: new THREE.CapsuleGeometry(0.11, 1.5, 3, 8).rotateZ(Math.PI / 2).translate(0, 0.12, 0), c: C.radome });
  g.add(bone('scanner', w / 2 - 1, RT + 1.6, -d / 2 + 1, sc, merge));

  // Door leaf: same opening record, minus the frame.
  const leaf = [], lg = [], lw = doorW - 0.18, lh = 2.02;
  leaf.push({ g: box(lw, 1.0, 0.05, lw / 2, 0.5, 0), c: C.trim });
  leaf.push({ g: box(0.16, lh - 1.0, 0.05, 0.08, 1.0 + (lh - 1) / 2, 0), c: C.trim }, { g: box(0.16, lh - 1.0, 0.05, lw - 0.08, 1.0 + (lh - 1) / 2, 0), c: C.trim });
  leaf.push({ g: box(lw - 0.32, 0.16, 0.05, lw / 2, lh - 0.08, 0), c: C.trim });
  lg.push({ g: box(lw - 0.32, lh - 1.16, 0.02, lw / 2, 1.0 + (lh - 1.16) / 2, 0), c: C.glass });
  addWire(leaf, [lw - 0.1, 0.95, 0.07], [lw - 0.1, 1.2, 0.07], C.iron, 0.02);
  g.add(bone('door', dx - doorW / 2 + 0.09, F + 0.05, d / 2 - t / 2, leaf, merge, lg));
  Object.assign(g.userData, { zones: C, setNight, update });
  return g;
}
export default createAsset;
