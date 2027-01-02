/*
 * KEEPER'S COTTAGE (High Detail)
 * A hollow gabled cottage with open rafters, hearth, shutters and a working chimney outlet.
 * A parametric low-poly model for three.js: one import, no loader, no textures.
 *
 * QUICK START
 *   import { createAsset } from './cottage.mjs';
 *   scene.add(createAsset({ width: 7.5, roofPitch: 45, mergeForProduction: true }));
 *
 * OPTIONS mergeForProduction, colorway, width, depth, wallHeight, roofPitch, roofSag, shutters, colours
 * SPECS   3,664 triangles, 4 merged draw calls (incl. rig parts), 8.6 x 8.8 x 6.1 m (real-world scale).
 * PARTS   animate: door (y)
 *         detach:  door, shutters
 *         marker:  smoke_outlet (empty Object3D at the chimney pot)
 * LICENSE Free to use, modify and ship in any project. No attribution required.
 */
import * as THREE from 'three';
import { addBlob, addCylinder, addExtrusion, addLathe, addQuad, addWall, addWire, bindModule, bone, box, finish, GLASS_MAT, MAT, setNight, shine, update } from './kit.mjs';

const BASE = {
  wall: '#eee7d6', trim: '#2f6f73', roof: '#4c5660', roofAlt: '#58636d', glass: '#8fc0d2', frame: '#f6f2e7', interior: '#dbcdb0',
  floor: '#8a6a4a', beam: '#6d5138', stone: '#8f8b82', clay: '#b9603f', ember: '#ff9a4a', cloth: '#c4574a'
};
/** what its zones are made of in the realistic look, beside what they usually are (see ../wear.mjs) */
export const MADE = { wall: 'roughcast-render', trim: 'wood-painted', frame: 'wood-painted', interior: 'smooth-lime-plaster', roof: 'welsh-slate-roof', roofAlt: 'welsh-slate-roof', floor: 'european-oak-boards', stone: 'fieldstone-wall', clay: 'smooth-clay-plaster' };
export const COLORWAYS = {
  default: { ...BASE },
  rustic: { ...BASE, wall: '#c9ab84', trim: '#8a3b2c', roof: '#7a4a38', roofAlt: '#885542', frame: '#efe3cb' },
  nordic: { ...BASE, wall: '#a83427', trim: '#f3efe4', roof: '#3b4147', roofAlt: '#464d54' },
  weathered: { ...BASE, wall: '#b7ae9b', trim: '#6d7f7a', roof: '#66635a', roofAlt: '#737066', frame: '#ddd6c4' }
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'Merge each material into one draw call. Off returns individually selectable meshes.' },
  colorway: { type: 'choice', default: 'default', label: 'Theme', affects: 'colors', options: Object.keys(COLORWAYS), describe: 'Curated colourway.' },
  width: { type: 'range', default: 7.5, min: 6, max: 12, step: 0.5, label: 'Width', affects: 'geometry', describe: 'Frontage in metres; extra windows appear on long fronts.' },
  depth: { type: 'range', default: 5, min: 4, max: 7, step: 0.5, label: 'Depth', affects: 'geometry', describe: 'Gable width in metres.' },
  wallHeight: { type: 'range', default: 2.5, min: 2.3, max: 3.4, step: 0.1, label: 'Wall height', affects: 'geometry', describe: 'Floor to eaves in metres.' },
  roofPitch: { type: 'range', default: 42, min: 25, max: 58, step: 1, label: 'Roof pitch', affects: 'geometry', describe: 'Roof slope in degrees.' },
  roofSag: { type: 'range', default: 0.08, min: 0, max: 0.35, step: 0.01, label: 'Roof sag', affects: 'geometry', describe: 'How far the ridge dips mid-span, in metres.' },
  shutters: { type: 'toggle', default: true, label: 'Shutters', affects: 'geometry', describe: 'Adds window shutters.' },
  wall: tint('wall', 'Walls'), trim: tint('trim', 'Trim'), roof: tint('roof', 'Roof')
};
export const rig = { door: { axis: 'y', range: [0, -100], driver: 'manual', describe: 'Front door swings outward' } };
export const detach = ['door', 'shutters'];
export const night = {
  interior: { color: '#ffae5c', intensity: 0.9, distance: 12, offset: [0, 2, 0], describe: 'Hearth and lamp light' }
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
  g.name = 'cottage';
  const parts = [], glassParts = [], shut = [];
  const add = (geo, c) => parts.push({ g: geo, c });
  const w = p.width, d = p.depth, h = p.wallHeight, t = 0.28, F = 0.25, eave = F + h;
  const rise = Math.tan((p.roofPitch * Math.PI) / 180) * (d / 2);

  add(box(w + 0.24, 2.6, d + 0.24, 0, F - 0.05 - 1.3, 0), C.stone);
  add(box(w - 0.06, 0.05, d - 0.06, 0, F - 0.025, 0), C.floor);

  const doorU = w * 0.5, doorW = 1.05, perSide = w >= 9.5 ? 2 : 1, side = (w - 1.6) / 2;
  const win = (u, ww = 1.1) => ({ u, w: ww, y0: 0.85, y1: 2.0, kind: 'window', mullions: 1, transom: true });
  const fronts = [];
  for (let i = 0; i < perSide; i++) { const o = 0.1 + (side * (i + 0.5)) / perSide; fronts.push(win(o + 0.05), win(w - o - 0.05)); }
  addWall(parts, glassParts, C, { a: [-w / 2, d / 2], b: [w / 2, d / 2], y0: F, h, t, openings: [{ u: doorU, w: doorW, y0: 0, y1: 2.08, kind: 'door' }, ...fronts] });
  addWall(parts, glassParts, C, { a: [w / 2, d / 2 - t], b: [w / 2, -d / 2 + t], y0: F, h, t, openings: [win(d / 2 - t, 1.2)] });
  addWall(parts, glassParts, C, { a: [w / 2, -d / 2], b: [-w / 2, -d / 2], y0: F, h, t, openings: [win(w * 0.28), win(w * 0.62)] });
  addWall(parts, glassParts, C, { a: [-w / 2, -d / 2 + t], b: [-w / 2, d / 2 - t], y0: F, h, t });

  // Gable triangles: convex panels above the eaves line.
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? w / 2 - t : -w / 2;
    const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)]);
    const m = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x0, eave, 0);
    addExtrusion(parts, tri, t, C.wall, m);
  }

  // Sagging ridge: roof courses are laid between exact points on the curved ridge and the eaves.
  const over = 0.35, gx = w / 2 + 0.3, segs = 6, courses = 7, slope = rise / (d / 2);
  const ridgeY = (x) => eave + rise + 0.1 - p.roofSag * (1 - Math.pow(x / gx, 2));
  const eaveZ = d / 2 + over, eaveY = eave + 0.1 - over * slope;
  for (const s of [-1, 1]) {
    const nrm = new THREE.Vector2(slope, 1).normalize();
    const pt = (x, v, lift) => [x, ridgeY(x) + (eaveY - ridgeY(x)) * v + nrm.y * lift, s * (eaveZ * v + nrm.x * lift)];
    for (let c = 0; c < courses; c++) for (let i = 0; i < segs; i++) {
      const x0 = -gx + (2 * gx * i) / segs, x1 = -gx + (2 * gx * (i + 1)) / segs, v0 = c / courses, v1 = Math.min(1.02, (c + 1.12) / courses);
      const q = s > 0 ? [pt(x0, v1, 0.05), pt(x1, v1, 0.05), pt(x1, v0, 0), pt(x0, v0, 0)] : [pt(x1, v1, 0.05), pt(x0, v1, 0.05), pt(x0, v0, 0), pt(x1, v0, 0)];
      addQuad(parts, ...q, (c * 3 + i) % 4 === 0 ? C.roofAlt : C.roof, 0.05);
    }
    for (const gxs of [-gx, gx]) {
      const a = pt(gxs, 0, -0.04), b = pt(gxs, 1, -0.04);
      addWire(parts, a, b, C.trim, 0.08, 4);
    }
    // Rafters under the open roof.
    const nr = Math.round(w / 0.9);
    for (let i = 1; i < nr; i++) { const x = -w / 2 + (w * i) / nr; addWire(parts, pt(x, 0.03, -0.09), pt(x, 0.86, -0.09), C.beam, 0.05, 4); }
    addWire(parts, [-gx, eaveY + 0.04, s * (eaveZ + 0.06)], [gx, eaveY + 0.04, s * (eaveZ + 0.06)], C.trim, 0.06, 6);
  }
  for (let i = 0; i < segs; i++) {
    const x0 = -gx + (2 * gx * i) / segs, x1 = -gx + (2 * gx * (i + 1)) / segs;
    addWire(parts, [x0, ridgeY(x0) + 0.05, 0], [x1, ridgeY(x1) + 0.05, 0], C.roofAlt, 0.1, 6);
  }
  for (const f of [0.25, 0.5, 0.75]) add(box(0.14, 0.16, d - t * 2, -w / 2 + w * f, eave - 0.08, 0), C.beam);

  // Chimney against the left gable, hearth below it.
  const cx = -w / 2 - 0.05, ct = eave + rise + 0.95;
  addLathe(parts, [[0.95, -2], [0.92, F + 1.3], [0.58, eave + 0.1], [0.5, ct - 0.25], [0.6, ct - 0.2], [0.6, ct], [0.3, ct + 0.02]].map(([r, y]) => [r, y]), 4, 0, 0, 0, C.stone);
  parts[parts.length - 1].g.rotateY(Math.PI / 4).translate(cx, 0, 0);
  addLathe(parts, [[0.17, 0], [0.14, 0.28], [0.2, 0.34], [0.2, 0.42], [0.13, 0.42], [0.11, 0.05]], 12, cx, ct, 0, C.clay);
  const hx = -w / 2 + t;
  add(box(0.5, 1.1, 0.3, hx + 0.6, F + 0.55, -0.7), C.stone);
  add(box(0.5, 1.1, 0.3, hx + 0.6, F + 0.55, 0.7), C.stone);
  add(box(0.6, 0.18, 1.9, hx + 0.6, F + 1.19, 0), C.beam);
  addBlob(parts, 0.2, 1, hx + 0.6, F + 0.16, 0, C.ember, 1, 0.7, 1.5);
  for (const s of [-0.18, 0.18]) addCylinder(parts, 0.06, 0.06, 0.8, 7, hx + 0.6 + s, F + 0.07, 0, Math.PI / 2, 0, 0, C.beam);

  // Table, stools and a bed.
  addCylinder(parts, 0.62, 0.62, 0.06, 18, w * 0.12, F + 0.76, -d * 0.16, 0, 0, 0, C.floor);
  addLathe(parts, [[0.3, 0], [0.08, 0.08], [0.07, 0.7], [0.22, 0.74]], 10, w * 0.12, F, -d * 0.16, C.beam);
  for (const s of [-1, 1]) addLathe(parts, [[0.17, 0], [0.13, 0.4], [0.2, 0.44], [0, 0.46]], 10, w * 0.12 + s * 0.95, F, -d * 0.16, C.beam);
  add(box(1.0, 0.3, 1.9, w / 2 - t - 0.6, F + 0.25, -d / 2 + t + 1.05), C.beam);
  addExtrusion(parts, (() => { const s = new THREE.Shape(); s.moveTo(-0.48, 0); s.lineTo(0.48, 0); s.lineTo(0.48, 0.12); s.quadraticCurveTo(0, 0.3, -0.48, 0.12); return s; })(), 1.8, C.cloth, new THREE.Matrix4().setPosition(w / 2 - t - 0.6, F + 0.4, -d / 2 + t + 0.15));

  add(box(1.6, 0.8, 0.5, 0, F - 0.48, d / 2 + 0.35), C.stone);

  if (p.shutters) for (const o of fronts) for (const s of [-1, 1]) {
    const x = -w / 2 + o.u + s * (o.w / 2 + 0.24);
    shut.push({ g: box(0.4, 1.2, 0.05, x, F + 1.43, d / 2 + 0.035), c: C.trim });
    for (let k = 0; k < 6; k++) shut.push({ g: box(0.3, 0.05, 0.04, x, F + 1.0 + k * 0.17, d / 2 + 0.065).toNonIndexed(), c: C.frame });
  }

  const solid = finish(parts, MAT, 'solid', merge);
  if (solid) g.add(solid);
  const glass = finish(shine(glassParts, 3), GLASS_MAT, 'glass', merge);
  if (glass) g.add(glass);
  if (shut.length) g.add(bone('shutters', 0, 0, 0, shut, merge));

  const lw = doorW - 0.18, lh = 1.95, leaf = [];
  leaf.push({ g: box(lw, lh, 0.06, lw / 2, lh / 2, 0), c: C.trim });
  for (const y of [0.3, 1.0, 1.65]) leaf.push({ g: box(lw - 0.1, 0.09, 0.03, lw / 2, y, 0.04), c: C.frame });
  addBlob(leaf, 0.045, 1, lw - 0.12, 1.0, 0.09, C.clay);
  g.add(bone('door', -doorW / 2 + 0.09, F + 0.055, d / 2 - t / 2, leaf, merge));

  const outlet = new THREE.Object3D();
  outlet.name = 'smoke_outlet';
  outlet.position.set(cx, ct + 0.45, 0);
  g.add(outlet);
  Object.assign(g.userData, { zones: C, setNight, update });
  return g;
}
export default createAsset;
