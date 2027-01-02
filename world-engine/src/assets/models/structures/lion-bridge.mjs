/*
 * A drawbridge between four gate towers, after the Bridge of Lions in St. Augustine, Florida: masonry piers and steel
 * girders carry the road to an opening in the middle, whose two leaves tip up for ships. Marble lions sit at both ends. The
 * towers, their roofs, the railings and the road each come in several styles. The way over runs along z; the road joins the
 * land at y = 0, slopes down into it beyond that, and the piers reach below by `deckHeight` and more.
 *
 * License: (c) Procedural asset. Free to use, modify and redistribute.
 */
import * as THREE from 'three';
import { nearest } from '../../../materials/find.mjs';
import { as, assemble, bindPart, EMIT, GLASS, hexOf, MAT, METAL, moved, NOW, round, shade } from './kit.mjs';
export { pose } from './kit.mjs';

export const meta = { id: 'lion-bridge', name: 'Bridge of Lions', category: 'Crossings', summary: 'A drawbridge with four gate towers, marble lions, lamps and balustrades; its two leaves tip up for ships.' };
export const VARIANTS = {
  lions: { label: 'Bridge of Lions', params: {} },
  open: { label: 'Open for a ship', params: { opening: 62 } },
  gothic: { label: 'Dark towers with spires', params: { roofStyle: 'spire', towerProfile: 'octagonal', railingStyle: 'solid parapet', colorway: 'gothic-fortress' } },
  domes: { label: 'Round towers with domes', params: { roofStyle: 'dome', towerProfile: 'cylindrical', railingStyle: 'iron picket', colorway: 'imperial-neoclassical' } },
};

const ZONES = ['stucco', 'stuccoShade', 'trim', 'stone', 'stoneDeep', 'pier', 'roof', 'roofDeep', 'marble', 'marbleShade', 'metal', 'brass', 'deck', 'walk', 'interior', 'glass'];
const row = (...colours) => Object.fromEntries(ZONES.map((k, i) => [k, colours[i]]));
export const COLORWAYS = {
  'heritage-sunrise': row('#f1e6d3', '#dbcbb1', '#efe4cd', '#e3d7c1', '#bcab92', '#d7c9b1', '#b95f3b', '#8e452c', '#f0ebe1', '#cdc4b4', '#5b594f', '#a98545', '#6d675f', '#cec5b4', '#c3b6a0', '#ffe4ad'),
  'moonlit-bay': row('#e9e6dd', '#c6c6c1', '#f0eee7', '#d9d8d2', '#a3a5a4', '#cbcbc6', '#8d5b4d', '#6c4238', '#dedcd6', '#b2b2ae', '#8b8f93', '#8a8b80', '#5a5d61', '#c2c3bf', '#adada6', '#ffd9a0'),
  'sun-weathered-coastal': row('#e6d9bd', '#c8b795', '#efe6cc', '#d9cbaf', '#ac9c7d', '#cdbc9c', '#b0755a', '#8a5540', '#eae5d7', '#c4bda9', '#7c8a76', '#8f8a5c', '#726c60', '#cbc0a6', '#b8a988', '#ffe0a8'),
  'festival-night': row('#c9b190', '#a58f70', '#dcc7a0', '#bfae90', '#8e7d63', '#ab9878', '#c1512a', '#8c3a20', '#ded6c6', '#b2a894', '#4a4438', '#c39244', '#4e4840', '#b3a68c', '#9c8b6c', '#ffcf7a'),
  'noir-industrial': row('#6f6c68', '#565450', '#807c76', '#63615d', '#403f3c', '#595753', '#4c4a47', '#343331', '#8d8a84', '#6a6863', '#33322f', '#8a6a38', '#3b3a38', '#77746e', '#4f4d49', '#ffb257'),
  'imperial-neoclassical': row('#f7f4ec', '#dcd7ca', '#fbf8f1', '#eeeae0', '#c4bdac', '#e6e1d5', '#4f9c8b', '#357063', '#fdfbf6', '#d7d2c6', '#7b7a74', '#d0a63f', '#4a4741', '#e2ddd0', '#cfc9ba', '#fff0c4'),
  'gothic-fortress': row('#5c6068', '#444851', '#6d717a', '#51555d', '#33363c', '#494d55', '#3c3f46', '#292b30', '#7d818a', '#5a5e66', '#2e2f33', '#7a6a52', '#35373b', '#5f636b', '#414449', '#c46ad4'),
};
const BASE = COLORWAYS['heritage-sunrise'], ROAD = { asphalt: 'worn-asphalt', cobblestone: 'paving-granite', planked: 'wood-decking' };
/** what each part is made of; the road follows its kind, a roof its colour */
const MADE = { stucco: 'plaster-stucco', stuccoShade: 'plaster-stucco', trim: 'plaster-lime', stone: 'concrete-smooth', stoneDeep: 'concrete-old', pier: 'stone-ashlar', marble: 'marble-white', marbleShade: 'marble-white', metal: 'metal-painted', brass: 'metal-brass', walk: 'concrete-slab', interior: 'plaster-rough' };
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
const range = (value, min, max, step, label, describe, unit) => ({ type: 'range', default: value, min, max, step, ...(unit ? { unit } : {}), label, affects: 'geometry', describe });
const pick = (value, options, label, describe) => ({ type: 'choice', default: value, options, label, affects: 'geometry', describe });
const yes = (label, describe) => ({ type: 'toggle', default: true, label, affects: 'geometry', describe });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'heritage-sunrise', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Its colours.' },
  opening: range(0, 0, 80, 1, 'Drawbridge', 'How far the two leaves in the middle are tipped up for ships.', '°'),
  spanLength: range(120, 48, 200, 2, 'Length', 'From end to end, without the squares where it meets the land.', 'm'),
  deckWidth: range(14, 10, 20, 0.5, 'Width', 'The road and its two pavements.', 'm'),
  rise: range(2, 0, 4, 0.1, 'Rise', 'How much higher the middle stands than the banks.', 'm'),
  deckHeight: range(4, 2.4, 11, 0.2, 'Height', 'From the feet of the piers to the road where it meets the land.', 'm'),
  towerHeight: range(10.5, 6, 17, 0.5, 'Tower height', 'Above the road.', 'm'),
  towerProfile: pick('square', ['square', 'octagonal', 'cylindrical'], 'Tower shape', 'The plan of the towers.'),
  roofStyle: pick('pyramid', ['pyramid', 'dome', 'flat parapet', 'spire'], 'Tower roofs', 'What covers the towers.'),
  railingStyle: pick('baluster', ['baluster', 'iron picket', 'solid parapet', 'cable rail'], 'Railing', 'Along both sides.'),
  roadSurface: pick('asphalt', Object.keys(ROAD), 'Road', 'What the road is made of.'),
  towerTaper: range(1, 0.75, 1.25, 0.05, 'Upper storey', 'Its width as a share of the one below.'),
  ornamentDensity: range(1, 0, 1, 0.1, 'Ornament', 'From plain walls to the full set of brackets, corner stones and medallions.'),
  lionGrandeur: range(1.15, 0.6, 1.9, 0.05, 'Size of the lions', 'And of the plinths they sit on.'),
  pierCount: range(4, 1, 8, 1, 'Piers', 'On each side of the opening.'),
  lampSpacing: range(15, 8, 30, 1, 'Between lamps', 'Along each pavement.', 'm'),
  balusterSpacing: range(1.6, 0.9, 3, 0.1, 'Between balusters', 'Along the railing.', 'm'),
  plazaLength: range(9, 4, 18, 0.5, 'Squares at the ends', 'Where the lions sit.', 'm'),
  showLions: yes('Lions', 'Marble lions at both ends.'),
  showLamps: yes('Lamps', 'Along both pavements.'),
  showRails: yes('Railings', 'Along both sides.'),
  showTowerCaps: yes('Roofs', 'On the towers.'),
  showTruss: yes('Girders', 'The steel under the road.'),
  stucco: zone('stucco', 'Walls'), trim: zone('trim', 'Mouldings'), stone: zone('stone', 'Stone'), roof: zone('roof', 'Roofs'), marble: zone('marble', 'Marble'), metal: zone('metal', 'Steel'), brass: zone('brass', 'Brass'), glass: zone('glass', 'Lamp glass'),
};
export const rig = {
  leafA: { axis: 'x', range: [0, 80], driver: 'held', describe: 'The leaf nearer +z tips up for a ship' },
  leafB: { axis: 'x', range: [0, -80], driver: 'held', describe: 'The leaf nearer -z tips up for a ship' },
};
export const detach = ['leafA', 'leafB'];
export const night = { lamps: { color: '#ffc477', intensity: 1.5, distance: 26 } };
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

// --- shapes
function T(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  return x || y || z ? geo.translate(x, y, z) : geo;
}
const aBox = (L, c, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (w > 0 && h > 0 && d > 0) L.push({ g: T(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), c }); };
/** (thin rods and what stands far away need few sides) */
const sides = (seg) => (NOW.detail === 'far' ? Math.min(seg, 5) : NOW.detail === 'low' ? Math.min(seg, 6) : seg);
const aCyl = (L, c, rt, rb, h, seg, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, open = false) => { if (h > 0) L.push({ g: T(new THREE.CylinderGeometry(rt, rb, h, Math.max(rt, rb) > 1 ? seg : sides(seg), 1, open), x, y, z, rx, ry, rz), c }); };
const aCone = (L, c, r, h, seg, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (h > 0 && r > 0) L.push({ g: T(new THREE.ConeGeometry(r, h, seg), x, y, z, rx, ry, rz), c }); };
const aBlob = (L, c, r, det, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => L.push({ g: T(new THREE.IcosahedronGeometry(r, NOW.detail === 'far' ? 0 : det).scale(sx, sy, sz), x, y, z, rx, ry, rz), c });
const aLathe = (L, c, pts, seg, x = 0, y = 0, z = 0, ry = 0) => L.push({ g: T(new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), round(seg)), x, y, z, 0, ry, 0), c });
const aTorus = (L, c, r, tube, seg, arc, x, y, z, rx = 0, ry = 0, rz = 0) => L.push({ g: T(new THREE.TorusGeometry(r, tube, NOW.detail === 'far' ? 3 : 4, seg, arc), x, y, z, rx, ry, rz), c });
const aDisc = (L, c, r, seg, from, arc, x = 0, y = 0, z = 0) => L.push({ g: new THREE.CircleGeometry(r, seg, from, arc).translate(x, y, z), c });
/** a prism with n sides round the y axis, `ap` from its middle to a side; one side faces +z */
function aPoly(L, c, ap, h, seg, y = 0, open = false) {
  const n = Math.max(3, Math.round(seg)), R = ap / Math.cos(Math.PI / n);
  if (ap > 0 && h > 0) L.push({ g: T(new THREE.CylinderGeometry(R, R, h, n, 1, open), 0, y, 0, 0, -Math.PI / n), c });
}
function orient(geo, a, b) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b);
  return geo.applyMatrix4(new THREE.Matrix4().compose(p.clone().lerp(q, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()), new THREE.Vector3(1, 1, 1)));
}
const gone = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const aWire = (L, c, a, b, r = 0.06, seg = 4) => { const d = gone(a, b); if (d > 1e-4) L.push({ g: orient(new THREE.CylinderGeometry(r, r, d, seg), a, b), c }); };
const aBone = (L, c, a, b, r = 0.12, seg = 6) => { const d = gone(a, b); if (d > 1e-4) L.push({ g: orient(new THREE.CapsuleGeometry(r, Math.max(0.01, d - r), 2, seg), a, b), c }); };
const aTube = (L, c, pts, r, tubSeg = 12, radSeg = 5) => L.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), tubSeg, r, radSeg, false), c });
const aShape = (L, c, shape, depth, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, curveSegments = 8) => L.push({ g: T(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1, curveSegments: Math.min(curveSegments, { low: 5, far: 2 }[NOW.detail] ?? 12) }), x, y, z, rx, ry, rz), c });
/** moves the pieces of one list, placed by m, into another */
function xform(src, dst, m) { for (const q of src) { q.g.applyMatrix4(m); dst.push(q); } src.length = 0; }
const matrixOf = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);

function matrixRZ(x, y, z, rz = 0, s = 1) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)),
    new THREE.Vector3(s, s, s));
}

// --- arched masonry

/* Outer wall outline with a genuine arched hole. `bottom` lets the panel start
   slightly below y=0 so a floor-level (sill=0) doorway hole never becomes
   degenerate against the outline edge. */
function archWallShape(w, h, openW, openH, sill, bottom = 0) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, bottom); s.lineTo(w / 2, bottom); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  const r = openW / 2, ys = sill + openH - r;
  const hp = new THREE.Path();
  hp.moveTo(-r, sill);
  hp.lineTo(-r, ys);
  hp.absarc(0, ys, r, Math.PI, 0, true);
  hp.lineTo(r, sill);
  hp.lineTo(-r, sill);
  s.holes.push(hp);
  return s;
}

function archBandShape(openW, openH, sill, bw) {
  const r = openW / 2, ys = sill + openH - r;
  const s = new THREE.Shape();
  s.moveTo(-r - bw, sill);
  s.lineTo(-r - bw, ys);
  s.absarc(0, ys, r + bw, Math.PI, 0, true);
  s.lineTo(r + bw, sill);
  s.lineTo(r, sill);
  s.lineTo(r, ys);
  s.absarc(0, ys, r, 0, Math.PI, false);
  s.lineTo(-r, sill);
  s.closePath();
  return s;
}

/* Round-headed glazing with tracery, sitting inside an arched void.
   Glass goes in with hex `glassHex`, muntins with `frameHex`. */
function archGlazing(L, glassHex, frameHex, openW, openH, sill, z) {
  const r = Math.max(0.08, openW / 2 - 0.05);
  const ys = sill + openH - openW / 2;
  const base = sill + 0.05;
  const bodyH = ys - base;

  if (bodyH > 0.12) aBox(L, glassHex, r * 2, bodyH, 0.035, 0, base + bodyH / 2, z);
  aDisc(L, glassHex, r, 10, 0, Math.PI, 0, ys, z);

  // muntins
  if (bodyH > 0.12) {
    aBox(L, frameHex, 0.05, bodyH, 0.075, 0, base + bodyH / 2, z);
    const rows = Math.max(1, Math.round(bodyH / 0.55));
    for (let i = 1; i < rows; i++)
      aBox(L, frameHex, r * 2, 0.05, 0.075, 0, base + bodyH * i / rows, z);
  }
  aBox(L, frameHex, r * 2 + 0.06, 0.06, 0.09, 0, ys, z);          // springing bar
  for (let i = 1; i < 4; i++) {                                    // fanlight spokes
    const a = i * Math.PI / 4;
    aBox(L, frameHex, 0.045, r, 0.075,
      Math.cos(a) * r / 2, ys + Math.sin(a) * r / 2, z, 0, 0, a - Math.PI / 2);
  }
}

/* Builds one masonry wall panel with a genuine arched void, in local space:
   width along X, height from y=0, thickness along Z centred on z=0, face toward +Z. */
function archWall(L, C, w, h, t, openW, openH, sill, wallHex, trimHex, opts = {}) {
  const bottom = sill > 0.02 ? 0 : -0.14;   // sink the panel so a floor-level hole stays clean
  aShape(L, wallHex, archWallShape(w, h, openW, openH, sill, bottom), t, 0, 0, -t / 2, 0, 0, 0, 8);

  // archivolt band proud of the outer face
  aShape(L, trimHex, archBandShape(openW, openH, sill, 0.14), 0.09, 0, 0, t / 2 - 0.005, 0, 0, 0, 8);
  // inner reveal band
  if (opts.innerBand !== false && NOW.detail !== 'far')
    aShape(L, trimHex, archBandShape(openW, openH, sill, 0.09), 0.05, 0, 0, -t / 2 - 0.045, 0, 0, 0, 8);

  const r = openW / 2, ys = sill + openH - r;
  // keystone
  aBox(L, trimHex, 0.22, 0.34, t + 0.22, 0, ys + r + 0.05, 0);
  // impost blocks
  aBox(L, trimHex, 0.26, 0.12, t + 0.18, -r - 0.05, ys, 0);
  aBox(L, trimHex, 0.26, 0.12, t + 0.18, r + 0.05, ys, 0);

  if (sill > 0.02) {
    aBox(L, trimHex, openW + 0.5, 0.12, t + 0.26, 0, sill + 0.06, 0);
    aBox(L, wallHex, openW + 0.26, 0.10, t + 0.16, 0, sill - 0.05, 0);
  } else {
    // threshold step
    aBox(L, trimHex, openW + 0.36, 0.10, t + 0.4, 0, 0.05, 0);
  }
}

// Blind (unpierced) wall panel with a shallow recessed niche
function blindWall(L, C, w, h, t, wallHex, shadeHex, trimHex) {
  aBox(L, wallHex, w, h, t, 0, h / 2, 0);
  aBox(L, shadeHex, w * 0.52, h * 0.46, 0.06, 0, h * 0.52, t / 2 - 0.01);
  aBox(L, trimHex, w * 0.62, 0.09, 0.10, 0, h * 0.78, t / 2 + 0.01);
  aBox(L, trimHex, w * 0.62, 0.08, 0.10, 0, h * 0.27, t / 2 + 0.01);
}

// --- roof engine

function roofFinial(L, C, y, s = 1) {
  aLathe(L, C.brass, [
    [0.0, 0], [0.13 * s, 0.02 * s], [0.09 * s, 0.10 * s], [0.05 * s, 0.17 * s],
    [0.11 * s, 0.24 * s], [0.05 * s, 0.33 * s], [0.0, 0.40 * s]
  ], 8, 0, y, 0);
}

// Tiled pyramid / hipped cap over an N-sided tower
function tiledRoof(L, C, ap, h, y0, eave, N) {
  const r = ap + eave;
  const R = r / Math.cos(Math.PI / N);
  const alpha = Math.atan2(h, r);
  const rows = 4;

  // solid core so nothing shows through between tile courses
  aCone(L, C.roofDeep, R * 0.995, h, N, 0, y0 + h / 2, 0, 0, Math.PI / N, 0);

  for (let f = 0; f < N; f++) {
    const a = f * Math.PI * 2 / N;
    const hw = r * Math.tan(Math.PI / N);

    // eave course
    let g = new THREE.BoxGeometry(2 * hw + 0.16, 0.16, 0.34);
    g.translate(0, y0 + 0.06, r + 0.04); g.rotateY(a);
    L.push({ g, c: C.roof });

    for (let i = 0; i < rows; i++) {
      const t0 = i / rows;
      const rr = r * (1 - t0);
      const yy = y0 + h * t0;
      const cl = 0.36;
      const w = Math.max(0.08, 2 * rr * Math.tan(Math.PI / N) - 0.05);
      g = new THREE.BoxGeometry(w, 0.09, cl);
      g.rotateX(alpha);
      g.translate(0, yy + 0.05 + cl * 0.5 * Math.sin(alpha), rr - cl * 0.45 * Math.cos(alpha));
      g.rotateY(a);
      L.push({ g, c: i % 2 ? C.roofDeep : C.roof });
    }
  }
  // hip caps (rounded barrel tiles along the hips)
  const apex = [0, y0 + h + 0.02, 0];
  for (let f = 0; f < N; f++) {
    const av = (f + 0.5) * Math.PI * 2 / N;
    aWire(L, C.roof, [Math.sin(av) * R, y0 + 0.06, Math.cos(av) * R], apex, 0.105, 5);
  }
  roofFinial(L, C, y0 + h - 0.02, 1);
}

// Ribbed hemispherical dome with lantern cupola
function domeRoof(L, C, ap, y0, N) {
  const seg = Math.max(10, Math.min(18, N * 2));
  aPoly(L, C.stone, ap + 0.04, 0.32, N, y0 + 0.16);
  aPoly(L, C.trim, ap + 0.16, 0.12, N, y0 + 0.38);
  aPoly(L, C.stucco, ap - 0.08, 0.30, N, y0 + 0.59);

  const yb = y0 + 0.74;
  const R = ap * 1.02;
  const pts = [];
  const st = 8;
  for (let i = 0; i <= st; i++) {
    const th = i / st * Math.PI / 2;
    pts.push([Math.cos(th) * R, Math.sin(th) * R * 1.02]);
  }
  aLathe(L, C.roof, pts, seg, 0, yb, 0);

  // meridian ribs
  const ribs = Math.max(8, Math.min(12, N));
  for (let i = 0; i < ribs; i++) {
    const a = i * Math.PI * 2 / ribs;
    const p3 = [];
    for (let j = 0; j <= 6; j++) {
      const th = j / 6 * Math.PI / 2;
      const rr = Math.cos(th) * R * 1.015;
      p3.push([Math.sin(a) * rr, yb + Math.sin(th) * R * 1.04, Math.cos(a) * rr]);
    }
    aTube(L, C.roofDeep, p3, 0.055, 10, 4);
  }

  // cupola
  const yc = yb + R * 1.03;
  aCyl(L, C.trim, ap * 0.36, ap * 0.40, 0.13, seg, 0, yc + 0.06, 0);
  aCyl(L, C.stucco, ap * 0.28, ap * 0.30, 0.54, seg, 0, yc + 0.40, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    aCyl(L, C.marble, 0.045, 0.045, 0.50, 6,
      Math.sin(a) * ap * 0.30, yc + 0.40, Math.cos(a) * ap * 0.30);
  }
  aCyl(L, C.trim, ap * 0.34, ap * 0.30, 0.11, seg, 0, yc + 0.72, 0);
  const cp = [];
  for (let i = 0; i <= 5; i++) {
    const th = i / 5 * Math.PI / 2;
    cp.push([Math.cos(th) * ap * 0.30, Math.sin(th) * ap * 0.30]);
  }
  aLathe(L, C.roof, cp, seg, 0, yc + 0.78, 0);
  roofFinial(L, C, yc + 0.78 + ap * 0.30, 0.9);
}

// Crenellated stone parapet with corner pedestals and urns
function parapetRoof(L, C, p, ap, y0, N) {
  const OD = Math.min(p.ornamentDensity, { low: 0.5, far: 0 }[NOW.detail] ?? 1);
  aPoly(L, C.stone, ap - 0.02, 0.20, N, y0 + 0.10);
  aPoly(L, C.stoneDeep, ap - 0.34, 0.08, N, y0 + 0.24);
  aPoly(L, C.trim, ap + 0.10, 0.12, N, y0 + 0.06);

  const wt = 0.26;
  for (let f = 0; f < N; f++) {
    const a = f * Math.PI * 2 / N;
    const hw = ap * Math.tan(Math.PI / N);
    const zz = ap - wt / 2;

    let g = new THREE.BoxGeometry(2 * hw + 0.12, 0.42, wt);
    g.translate(0, y0 + 0.41, zz); g.rotateY(a);
    L.push({ g, c: C.stone });

    g = new THREE.BoxGeometry(2 * hw + 0.20, 0.09, wt + 0.10);
    g.translate(0, y0 + 0.66, zz); g.rotateY(a);
    L.push({ g, c: C.trim });

    const nm = Math.max(2, Math.round((2 * hw) / 0.78));
    const cell = (2 * hw) / nm;
    for (let i = 0; i < nm; i++) {
      const cx = -hw + cell * (i + 0.5);
      g = new THREE.BoxGeometry(cell * 0.58, 0.52, wt);
      g.translate(cx, y0 + 0.96, zz); g.rotateY(a);
      L.push({ g, c: C.stone });
      g = new THREE.BoxGeometry(cell * 0.66, 0.08, wt + 0.08);
      g.translate(cx, y0 + 1.26, zz); g.rotateY(a);
      L.push({ g, c: C.trim });
      if (OD > 0.4) {
        g = new THREE.BoxGeometry(cell * 0.24, 0.14, 0.05);
        g.translate(cx, y0 + 0.88, zz + wt / 2); g.rotateY(a);
        L.push({ g, c: C.stoneDeep });
      }
    }
  }

  // corner pedestals with urn finials
  const R = ap / Math.cos(Math.PI / N);
  const corners = Math.min(N, 8);
  for (let i = 0; i < corners; i++) {
    const av = (i + 0.5) * Math.PI * 2 / corners;
    const px = Math.sin(av) * (R - 0.14), pz = Math.cos(av) * (R - 0.14);
    aBox(L, C.stone, 0.40, 0.92, 0.40, px, y0 + 0.46, pz, 0, av, 0);
    aBox(L, C.trim, 0.50, 0.10, 0.50, px, y0 + 0.96, pz, 0, av, 0);
    if (OD > 0.2) {
      aLathe(L, C.marble, [
        [0.0, 0], [0.14, 0.02], [0.10, 0.09], [0.17, 0.20], [0.19, 0.30],
        [0.12, 0.40], [0.15, 0.46], [0.06, 0.52], [0.0, 0.55]
      ], 8, px, y0 + 1.01, pz);
    }
  }
}

// Tall steep gothic spire with belt mouldings and lucarnes
function spireRoof(L, C, ap, y0, N) {
  const spN = N === 4 ? 4 : 8;
  const base = ap + 0.10;
  aPoly(L, C.trim, base + 0.14, 0.16, N, y0 + 0.08);
  aPoly(L, C.stone, base + 0.02, 0.20, spN, y0 + 0.26);

  const yb = y0 + 0.36;
  const h = ap * 5.0;
  const c = Math.cos(Math.PI / spN);
  aCone(L, C.roof, base / c, h, spN, 0, yb + h / 2, 0, 0, Math.PI / spN, 0);

  // belt mouldings
  for (let i = 1; i <= 3; i++) {
    const u = i / 4;
    aPoly(L, C.roofDeep, base * (1 - u) + 0.07, 0.13, spN, yb + h * u);
    aPoly(L, C.trim, base * (1 - u) + 0.03, 0.05, spN, yb + h * u + 0.10);
  }

  // hip ribs
  const apex = [0, yb + h + 0.04, 0];
  for (let f = 0; f < spN; f++) {
    const av = (f + 0.5) * Math.PI * 2 / spN;
    aWire(L, C.roofDeep, [Math.sin(av) * base / c, yb, Math.cos(av) * base / c], apex, 0.06, 4);
  }

  // lucarnes on the four cardinal faces
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const d = base * 0.70;
    const tmp = [];
    aBox(tmp, C.stone, 0.42, 0.62, 0.34, 0, 0.31, 0);
    aBox(tmp, C.stoneDeep, 0.22, 0.34, 0.06, 0, 0.34, 0.18);
    aCone(tmp, C.roof, 0.34, 0.42, 4, 0, 0.78, 0, 0, Math.PI / 4, 0);
    const m = matrixOf(Math.sin(a) * d, yb + 0.18, Math.cos(a) * d, a);
    for (const q of tmp) { q.g.applyMatrix4(m); L.push(q); }
  }

  aLathe(L, C.brass, [[0.0, 0], [0.11, 0.04], [0.14, 0.13], [0.07, 0.22], [0.03, 0.30], [0.0, 0.34]], 8,
    0, yb + h + 0.02, 0);
  aCyl(L, C.brass, 0.018, 0.03, 0.55, 5, 0, yb + h + 0.60, 0);
  aBox(L, C.brass, 0.30, 0.03, 0.03, 0, yb + h + 0.78, 0);
  aBox(L, C.brass, 0.03, 0.03, 0.30, 0, yb + h + 0.78, 0);
}

function buildRoof(L, C, p, ap, y0, N) {
  switch (p.roofStyle) {
    case 'dome':         domeRoof(L, C, ap, y0, N); break;
    case 'flat parapet': parapetRoof(L, C, p, ap, y0, N); break;
    case 'spire':        spireRoof(L, C, ap, y0, N); break;
    default:             tiledRoof(L, C, ap, ap * 1.24, y0, 0.16, N); break;
  }
}

// --- gateway tower

const PROFILES = {
  'square':      { sides: 4,  openEvery: 1, scale: 1.00 },
  'octagonal':   { sides: 8,  openEvery: 1, scale: 1.14 },
  'cylindrical': { sides: 12, openEvery: 3, scale: 1.30 }
};

function buildTower(out, caps, glassL, lampsL, lampGlass, lampGlow, C, p, o) {
  const S = [], K = [], G = [], LB = [], LG = [], LW = [];

  const prof = PROFILES[p.towerProfile];
  const N = prof.sides;
  const OD = Math.min(p.ornamentDensity, { low: 0.5, far: 0 }[NOW.detail] ?? 1);

  const size = o.size * prof.scale;
  const H = o.height;
  const ap = size / 2;
  const t = N > 6 ? 0.36 : 0.42;
  const faceW = 2 * ap * Math.tan(Math.PI / N) + 0.02;
  const pl = 0.55;
  const h1 = H * 0.50;
  const belt = 0.30;
  const h2 = H * 0.27;
  const inner = size - 2 * t;
  const R = ap / Math.cos(Math.PI / N);
  const faceM = (a, d, y) => matrixOf(Math.sin(a) * d, y, Math.cos(a) * d, a);

  // pedestal down to the pier cap
  if (o.drop > 0.05) {
    aPoly(S, C.pier, ap + 0.45, o.drop, N, -o.drop / 2);
    aPoly(S, C.stoneDeep, ap + 0.55, 0.16, N, -o.drop + 0.08);
    for (let i = 0; i < 3; i++)
      aPoly(S, C.stuccoShade, ap + 0.47, 0.05, N, -0.5 - i * 0.75);
  }

  // plinth
  aPoly(S, C.stone, ap + 0.28, pl, N, pl / 2);
  aPoly(S, C.trim, ap + 0.36, 0.13, N, pl - 0.05);
  aPoly(S, C.trim, ap + 0.31, 0.10, N, 0.07);

  // civic medallions on the two side faces
  if (OD > 0.25) {
    for (const idx of [N / 4, 3 * N / 4]) {
      const a = idx * Math.PI * 2 / N;
      const tmp = [];
      aCyl(tmp, C.stone, 0.34, 0.34, 0.09, 10, 0, pl * 0.62, 0.02, Math.PI / 2);
      aCyl(tmp, C.brass, 0.26, 0.26, 0.08, 10, 0, pl * 0.62, 0.06, Math.PI / 2);
      aCyl(tmp, C.stoneDeep, 0.17, 0.17, 0.07, 10, 0, pl * 0.62, 0.09, Math.PI / 2);
      const m = faceM(a, ap + 0.28, 0);
      for (const q of tmp) { q.g.applyMatrix4(m); S.push(q); }
    }
  }

  // main shaft: true arched walls all round
  const doorW = Math.max(0.62, Math.min(1.30, faceW - 0.52));
  const winW = Math.max(0.50, Math.min(1.00, faceW - 0.44));

  for (let f = 0; f < N; f++) {
    const a = f * Math.PI * 2 / N;
    const tmp = [];
    const isDoor = (f === 0);
    const isOpen = isDoor || (f % prof.openEvery === 0);

    if (isDoor) {
      archWall(tmp, C, faceW, h1, t, doorW, 2.45, 0.0, C.stucco, C.trim);
      // wrought-iron gate leaves folded back into the reveal (opening stays passable)
      for (const sx of [-1, 1]) {
        const gx = sx * (doorW / 2 - 0.05);
        aBox(tmp, C.metal, 0.06, 2.30, 0.30, gx, 1.18, -t / 2 + 0.18);
        for (let i = 0; i < 4; i++)
          aWire(tmp, C.metal, [gx, 0.16 + i * 0.62, -t / 2 + 0.06],
            [gx, 0.16 + i * 0.62, -t / 2 + 0.30], 0.022, 4);
      }
    } else if (isOpen) {
      archWall(tmp, C, faceW, h1, t, winW, 1.80, 1.05, C.stucco, C.trim);
      archGlazing(tmp, C.glass, C.metal, winW, 1.80, 1.05, -0.02);
    } else {
      blindWall(tmp, C, faceW, h1, t, C.stucco, C.stuccoShade, C.trim);
    }

    const m = faceM(a, ap - t / 2, pl);
    for (const q of tmp) {
      q.g.applyMatrix4(m);
      if (q.c === C.glass) G.push(q); else S.push(q);
    }
  }

  // corner seal piers (always) + decorative quoins (ornament driven)
  for (let f = 0; f < N; f++) {
    const av = (f + 0.5) * Math.PI * 2 / N;
    const d = R - 0.06;
    aBox(S, C.stucco, N === 4 ? 0.30 : 0.26, h1, N === 4 ? 0.30 : 0.24,
      Math.sin(av) * d, pl + h1 / 2, Math.cos(av) * d, 0, av, 0);
  }

  const qn = Math.round(Math.max(0, OD) * Math.max(3, Math.round(h1 / 0.62)));
  if (N === 4) {
    for (let i = 0; i < qn; i++) {
      const yy = pl + 0.22 + i * (h1 - 0.5) / Math.max(1, qn);
      const long = (i % 2 === 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        aBox(S, i % 2 ? C.trim : C.stone, long ? 0.62 : 0.34, 0.30, 0.16,
          sx * (ap - (long ? 0.31 : 0.17)), yy, sz * (ap + 0.04));
        aBox(S, i % 2 ? C.stone : C.trim, 0.16, 0.30, long ? 0.34 : 0.62,
          sx * (ap + 0.04), yy, sz * (ap - (long ? 0.17 : 0.31)));
      }
    }
  } else {
    for (let i = 0; i < qn; i++) {
      const yy = pl + 0.24 + i * (h1 - 0.5) / Math.max(1, qn);
      for (let f = 0; f < N; f++) {
        const av = (f + 0.5) * Math.PI * 2 / N;
        const d = R + 0.02;
        aBox(S, i % 2 ? C.trim : C.stone, 0.40, 0.26, 0.20,
          Math.sin(av) * d, yy, Math.cos(av) * d, 0, av, 0);
      }
    }
  }

  // hollow interior: floor, wainscot, joists, ceiling
  aPoly(S, C.stone, inner / 2 + 0.26, 0.14, N, pl + 0.07);
  aPoly(S, C.interior, inner / 2 + 0.18, 0.10, N, pl + 0.16);
  aPoly(S, C.interior, inner / 2 - 0.01, 0.92, N, pl + 0.58, true);
  aPoly(S, C.trim, inner / 2 + 0.02, 0.07, N, pl + 1.05);
  for (let i = -1; i <= 1; i++)
    aBox(S, C.stoneDeep, inner * 0.98, 0.14, 0.16, 0, pl + h1 - 0.18, i * inner * 0.30);
  aPoly(S, C.interior, inner / 2 + 0.24, 0.14, N, pl + h1 - 0.06);

  // interior stone stair hugging the +X wall, visible through the doorway
  if (NOW.detail !== 'far') {
    const sn = 9, rise = 0.215;
    const run = inner * (N === 4 ? 0.86 : 0.68);
    const dep = Math.max(0.16, run / sn);
    const sw = Math.min(0.85, inner * (N === 4 ? 0.42 : 0.32));
    const sx0 = inner / 2 - sw / 2 - (N === 4 ? 0.02 : 0.20);
    const zs = -run / 2;
    for (let i = 0; i < sn; i++) {
      const hgt = rise * (i + 1);
      aBox(S, C.stone, sw, hgt, dep, sx0, pl + 0.21 + hgt / 2, zs + dep * (i + 0.5));
      if (i % 2 === 0)
        aBox(S, C.stoneDeep, sw + 0.02, 0.03, dep * 0.9, sx0, pl + 0.21 + hgt, zs + dep * (i + 0.5));
    }
    const yTop = pl + 0.21 + rise * sn;
    aBox(S, C.stone, sw, 0.16, dep * 1.3, sx0, yTop - 0.08, zs + dep * (sn + 0.55));
    const rx = sx0 - sw / 2 + 0.05;
    aWire(S, C.metal, [rx, pl + 1.15, zs], [rx, yTop + 0.95, zs + dep * sn], 0.028, 5);
    for (let i = 0; i <= 3; i++) {
      const u = i / 3;
      const zz = zs + dep * sn * u;
      const yy = pl + 0.21 + rise * sn * u;
      aWire(S, C.metal, [rx, yy, zz], [rx, yy + 0.95, zz], 0.022, 4);
    }
  }

  // belt cornice
  const ap2 = Math.max(ap * 0.62, ap * 0.90 * p.towerTaper);
  const beltR = Math.max(ap, ap2);
  const yB = pl + h1;
  aPoly(S, C.trim, beltR + 0.21, 0.16, N, yB + 0.08);
  aPoly(S, C.stone, beltR + 0.15, 0.14, N, yB + 0.22);
  aPoly(S, C.stucco, beltR * 0.97, belt - 0.28, N, yB + 0.29 + (belt - 0.28) / 2);
  if (OD > 0.5) {
    for (const idx of [0, N / 4, N / 2, 3 * N / 4]) {
      const a = idx * Math.PI * 2 / N;
      const tmp = [];
      aCyl(tmp, C.brass, 0.13, 0.13, 0.06, 8, 0, yB + 0.30, 0.03, Math.PI / 2);
      const m = faceM(a, beltR + 0.14, 0);
      for (const q of tmp) { q.g.applyMatrix4(m); S.push(q); }
    }
  }

  // upper loggia stage
  const t2 = t * 0.82, y2 = yB + belt;
  const faceW2 = 2 * ap2 * Math.tan(Math.PI / N) + 0.02;
  const inner2 = ap2 * 2 - 2 * t2;
  const win2 = Math.max(0.44, Math.min(0.86, faceW2 - 0.40));
  const R2 = ap2 / Math.cos(Math.PI / N);

  for (let f = 0; f < N; f++) {
    const a = f * Math.PI * 2 / N;
    const tmp = [];
    const open = (f % prof.openEvery === 0);
    if (open) {
      archWall(tmp, C, faceW2, h2, t2, win2, 1.40, 0.34, C.stucco, C.trim, { innerBand: false });
      archGlazing(tmp, C.glass, C.metal, win2, 1.40, 0.34, -0.02);
    } else {
      blindWall(tmp, C, faceW2, h2, t2, C.stucco, C.stuccoShade, C.trim);
    }
    const m = faceM(a, ap2 - t2 / 2, y2);
    for (const q of tmp) {
      q.g.applyMatrix4(m);
      if (q.c === C.glass) G.push(q); else S.push(q);
    }
  }
  // corner pilasters
  for (let f = 0; f < N; f++) {
    const av = (f + 0.5) * Math.PI * 2 / N;
    const d = R2 - 0.05;
    aBox(S, C.trim, N === 4 ? 0.30 : 0.24, h2, N === 4 ? 0.30 : 0.22,
      Math.sin(av) * d, y2 + h2 / 2, Math.cos(av) * d, 0, av, 0);
  }
  aPoly(S, C.interior, inner2 / 2 + 0.20, 0.12, N, y2 + h2 - 0.06);
  aPoly(S, C.interior, inner2 / 2 + 0.20, 0.10, N, y2 + 0.05);

  // main cornice with dentils and corbels
  const yC = y2 + h2;
  aPoly(S, C.trim, ap2 + 0.15, 0.14, N, yC + 0.07);
  const dn = Math.round(Math.max(0, OD) * Math.max(4, Math.round(faceW2 / 0.34)));
  const cn = Math.round(Math.max(0, OD) * 3);
  for (let f = 0; f < N; f++) {
    const a = f * Math.PI * 2 / N;
    const tmp = [];
    for (let i = 0; i < dn; i++) {
      const u = (i + 0.5) / dn - 0.5;
      aBox(tmp, C.stone, 0.16, 0.17, 0.20, u * (faceW2 + 0.10), yC + 0.22, 0.11);
    }
    for (let i = 0; i < cn; i++) {
      const u = cn === 1 ? 0 : (i / (cn - 1) - 0.5) * (faceW2 * 0.72);
      aBox(tmp, C.trim, 0.22, 0.30, 0.34, u, yC - 0.16, 0.10);
    }
    const m = faceM(a, ap2 + 0.06, 0);
    for (const q of tmp) { q.g.applyMatrix4(m); S.push(q); }
  }
  aPoly(S, C.trim, ap2 + 0.35, 0.20, N, yC + 0.41);
  aPoly(S, C.stone, ap2 + 0.29, 0.14, N, yC + 0.58);

  // roof cap
  const apRoof = ap2 + 0.29;
  if (p.showTowerCaps) buildRoof(K, C, p, apRoof, yC + 0.62, N);
  else aPoly(S, C.stone, apRoof - 0.12, 0.22, N, yC + 0.72);

  // lantern bracket on the bridge-facing side
  if (p.showLamps) {
    const by = pl + h1 * 0.72, bz = ap + 0.06;
    aBox(LB, C.metal, 0.16, 0.16, 0.55, 0, by, bz + 0.24);
    aTorus(LB, C.metal, 0.22, 0.035, 6, Math.PI * 0.8, 0, by - 0.2, bz + 0.16, 0, 0, 0);
    aLathe(LB, C.metal, [[0.0, 0], [0.16, 0.03], [0.11, 0.1], [0.05, 0.16]], 6, 0, by - 0.06, bz + 0.5);
    aCyl(LB, C.metal, 0.03, 0.03, 0.16, 6, 0, by - 0.14, bz + 0.5); aCyl(LB, C.metal, 0.20, 0.16, 0.07, 6, 0, by - 0.24, bz + 0.5);
    aCyl(LG, C.glass, 0.155, 0.155, 0.34, 6, 0, by - 0.44, bz + 0.5, 0, 0, 0, true);
    aCyl(LW, C.glass, 0.10, 0.10, 0.26, 6, 0, by - 0.44, bz + 0.5);
    aCyl(LB, C.metal, 0.18, 0.13, 0.08, 6, 0, by - 0.63, bz + 0.5);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      aWire(LB, C.metal, [Math.cos(a) * 0.155, by - 0.61, bz + 0.5 + Math.sin(a) * 0.155],
        [Math.cos(a) * 0.155, by - 0.27, bz + 0.5 + Math.sin(a) * 0.155], 0.016, 4);
    }
  }

  const M = matrixOf(o.x, o.y, o.z, o.ry);
  xform(S, out, M); xform(K, caps, M); xform(G, glassL, M);
  xform(LB, lampsL, M); xform(LG, lampGlass, M); xform(LW, lampGlow, M);
}

// --- guardian lion

function buildLion(out, C, x, y, z, ry, s) {
  const L = [];
  const MB = C.marble, MS = C.marbleShade, ST = C.stone, SD = C.stoneDeep;

  // --- stepped plinth, lion sits on top at y = 1.65 ---
  aBox(L, ST, 2.70, 0.26, 1.90, 0, 0.13, 0);
  aBox(L, C.trim, 2.52, 0.20, 1.76, 0, 0.36, 0);
  aBox(L, ST, 2.36, 0.13, 1.62, 0, 0.52, 0);
  aBox(L, MS, 2.14, 0.82, 1.44, 0, 0.99, 0);          // die
  aBox(L, ST, 2.02, 0.06, 1.34, 0, 1.42, 0);
  aBox(L, C.trim, 2.32, 0.15, 1.60, 0, 1.50, 0);      // cornice
  aBox(L, ST, 2.20, 0.10, 1.50, 0, 1.60, 0);
  // engraved plaque + bronze medallions on the front face of the die
  aBox(L, SD, 1.20, 0.44, 0.05, 0, 1.02, 0.735);
  aBox(L, C.trim, 1.06, 0.32, 0.04, 0, 1.02, 0.755);
  aCyl(L, C.brass, 0.17, 0.17, 0.05, 10, -0.74, 1.02, 0.755, Math.PI / 2, 0, 0);
  aCyl(L, C.brass, 0.17, 0.17, 0.05, 10, 0.74, 1.02, 0.755, Math.PI / 2, 0, 0);
  for (const sz of [-1, 1]) aBox(L, SD, 1.90, 0.035, 0.03, 0, 1.20, sz * 0.725);

  const B = 1.65; // lion base level

  // --- body: noble seated posture, facing +X ---
  aBlob(L, MB, 1.0, 1, -0.52, B + 0.62, 0, 0.60, 0.62, 0.50);              // rump
  aBlob(L, MB, 1.0, 1, -0.12, B + 0.82, 0, 0.46, 0.60, 0.44);              // waist
  aBlob(L, MB, 1.0, 1, 0.26, B + 1.06, 0, 0.44, 0.58, 0.44);               // chest
  aBlob(L, MB, 1.0, 0, 0.40, B + 1.30, 0, 0.42, 0.34, 0.50);               // shoulders
  for (const sz of [-1, 1]) {
    aBlob(L, MS, 1.0, 0, -0.34, B + 0.52, sz * 0.30, 0.42, 0.42, 0.20);    // haunch disc
    aBlob(L, MB, 1.0, 0, -0.10, B + 0.28, sz * 0.34, 0.34, 0.26, 0.20);    // hock
    aBox(L, MB, 0.46, 0.16, 0.28, 0.16, B + 0.10, sz * 0.35);              // hind paw
    for (let i = 0; i < 3; i++)
      aBlob(L, MS, 0.062, 0, 0.36, B + 0.09, sz * 0.35 + (i - 1) * 0.085, 1, 0.8, 1);
    // foreleg
    aBone(L, MB, [0.42, B + 1.24, sz * 0.29], [0.60, B + 0.22, sz * 0.30], 0.135, 6);
    aBlob(L, MB, 1.0, 0, 0.50, B + 1.16, sz * 0.30, 0.20, 0.24, 0.19);     // elbow
    aBox(L, MB, 0.50, 0.19, 0.30, 0.74, B + 0.095, sz * 0.30);             // paw
    aBlob(L, MB, 0.13, 0, 0.62, B + 0.13, sz * 0.30, 1, 0.9, 1);
    for (let i = 0; i < 3; i++) {                                          // carved toes
      const zz = sz * 0.30 + (i - 1) * 0.098;
      aBlob(L, MS, 0.072, 0, 0.94, B + 0.10, zz, 1, 0.85, 1);
      aCone(L, SD, 0.028, 0.09, 5, 1.00, B + 0.055, zz, 0, 0, -Math.PI / 2);
    }
  }
  // tail curling around the flank
  aTube(L, MB, [
    [-0.72, B + 0.55, 0.05], [-0.86, B + 0.34, 0.30], [-0.72, B + 0.14, 0.48],
    [-0.34, B + 0.09, 0.50], [0.06, B + 0.12, 0.44]
  ], 0.075, 14, 5);
  aBlob(L, MS, 0.14, 0, 0.12, B + 0.15, 0.42, 1.2, 0.9, 0.9);

  // --- neck and head ---
  aBone(L, MB, [0.28, B + 1.28, 0], [0.42, B + 1.78, 0], 0.24, 6);
  aBlob(L, MB, 1.0, 1, 0.50, B + 1.98, 0, 0.30, 0.30, 0.28);               // skull
  aBlob(L, MB, 1.0, 0, 0.72, B + 1.88, 0, 0.20, 0.155, 0.165);             // muzzle
  aBlob(L, MS, 0.075, 0, 0.87, B + 1.93, 0, 1.1, 0.8, 1.0);                // nose
  aBox(L, SD, 0.13, 0.028, 0.035, 0.86, B + 1.83, 0);                      // mouth line
  for (const sz of [-1, 1]) {
    aBox(L, MS, 0.20, 0.055, 0.10, 0.68, B + 2.05, sz * 0.115, 0, 0, 0.22); // brow ridge
    aBlob(L, SD, 0.052, 0, 0.705, B + 2.00, sz * 0.115, 1, 1, 1);           // eye
    aBlob(L, MB, 0.085, 0, 0.60, B + 2.15, sz * 0.185, 0.7, 1.0, 0.6);      // ear
    aBox(L, MS, 0.055, 0.030, 0.06, 0.83, B + 1.86, sz * 0.055);            // nostril flare
  }

  // --- carved mane: two faceted rings plus a chest ruff ---
  const hc = [0.44, B + 1.98, 0];
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI * 2 / 16;
    const Rm = 0.44;
    aBlob(L, i % 2 ? MB : MS, 0.155, 0,
      hc[0] - 0.10 - 0.05 * Math.abs(Math.cos(a)),
      hc[1] + Math.sin(a) * Rm * 0.98,
      hc[2] + Math.cos(a) * Rm * 1.02,
      0.85, 1.35, 0.85, a, 0, 0);
  }
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 2 / 10 + 0.3;
    const Rm = 0.315;
    aBlob(L, i % 2 ? MS : MB, 0.125, 0,
      hc[0] - 0.02, hc[1] + Math.sin(a) * Rm, hc[2] + Math.cos(a) * Rm,
      0.8, 1.2, 0.8, a, 0, 0);
  }
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) / 2;
    aBlob(L, i % 2 ? MB : MS, 0.135, 0,
      0.42 - Math.abs(u) * 0.05, B + 1.52 - Math.abs(u) * 0.06, u * 0.20,
      0.9, 1.25, 0.9, 0, 0, u * 0.3);
  }

  xform(L, out, matrixOf(x, y, z, ry, s));
}

// --- railing engine

const BAL_PROFILE = [
  [0.115, 0.00], [0.078, 0.10], [0.055, 0.24], [0.100, 0.42],
  [0.062, 0.58], [0.105, 0.68], [0.118, 0.73]
];

function buildRail(L, C, p, xa, xb, z, yf, newel = true) {
  const style = p.railingStyle;
  const len = xb - xa;
  if (len <= 0.4) return;
  const nC = Math.max(1, Math.round(len / 3.2));
  const chunk = (i) => {
    const x1 = xa + len * i / nC, x2 = xa + len * (i + 1) / nC;
    const y1 = yf(x1), y2 = yf(x2);
    return { x1, x2, xm: (x1 + x2) / 2, l: (x2 - x1) + 0.03, ym: (y1 + y2) / 2, rz: Math.atan2(y2 - y1, x2 - x1) };
  };

  if (style === 'solid parapet') {
    for (let i = 0; i < nC; i++) {
      const c = chunk(i);
      aBox(L, C.stone, c.l, 1.02, 0.44, c.xm, c.ym + 0.51, z, 0, 0, c.rz);
      aBox(L, C.stoneDeep, c.l, 0.11, 0.50, c.xm, c.ym + 0.09, z, 0, 0, c.rz);
      aBox(L, C.trim, c.l, 0.15, 0.58, c.xm, c.ym + 1.09, z, 0, 0, c.rz);
      aBox(L, C.stone, c.l, 0.06, 0.52, c.xm, c.ym + 1.19, z, 0, 0, c.rz);
      for (const sz of [-1, 1]) {
        aBox(L, C.stoneDeep, c.l * 0.70, 0.44, 0.05, c.xm, c.ym + 0.62, z + sz * 0.215, 0, 0, c.rz);
        aBox(L, C.trim, c.l * 0.54, 0.28, 0.04, c.xm, c.ym + 0.62, z + sz * 0.235, 0, 0, c.rz);
      }
      const nw = Math.max(1, Math.round(c.l / 1.6));
      for (let j = 0; j < nw; j++) {
        const u = (j + 0.5) / nw - 0.5;
        aBox(L, C.stoneDeep, 0.10, 0.17, 0.50, c.xm + u * c.l * 0.86, c.ym + 0.21, z, 0, 0, c.rz);
      }
    }
    const np = Math.max(2, Math.round(len / 12) + 1);
    for (let i = 0; i < np && newel; i++) {
      const x = xa + len * i / (np - 1), y = yf(x);
      aBox(L, C.stone, 0.56, 1.30, 0.56, x, y + 0.65, z);
      aBox(L, C.trim, 0.68, 0.12, 0.68, x, y + 1.32, z);
      aBox(L, C.stoneDeep, 0.44, 0.30, 0.44, x, y + 1.53, z);
    }

  } else if (style === 'iron picket') {
    for (let i = 0; i < nC; i++) {
      const c = chunk(i);
      aBox(L, C.stone, c.l, 0.28, 0.44, c.xm, c.ym + 0.14, z, 0, 0, c.rz);
      aBox(L, C.trim, c.l, 0.08, 0.52, c.xm, c.ym + 0.32, z, 0, 0, c.rz);
      aBox(L, C.metal, c.l, 0.09, 0.15, c.xm, c.ym + 1.16, z, 0, 0, c.rz);
      aBox(L, C.brass, c.l, 0.05, 0.20, c.xm, c.ym + 1.23, z, 0, 0, c.rz);
      aBox(L, C.metal, c.l, 0.06, 0.10, c.xm, c.ym + 0.72, z, 0, 0, c.rz);
      // cast-iron scrollwork medallion
      aTorus(L, C.metal, 0.17, 0.024, 8, Math.PI * 2, c.xm, c.ym + 0.94, z);
      aTorus(L, C.brass, 0.09, 0.020, 8, Math.PI * 2, c.xm, c.ym + 0.94, z);
      for (const sx of [-1, 1]) {
        aTorus(L, C.metal, 0.12, 0.018, 6, Math.PI * 1.3, c.xm + sx * (c.l * 0.26), c.ym + 0.94, z, 0, 0, sx > 0 ? 0.5 : 2.6);
      }
    }
    const sp = Math.max(0.24, p.balusterSpacing * 0.45) * ({ low: 1.5, far: 4 }[NOW.detail] ?? 1);
    const n = Math.max(1, Math.round(len / sp));
    for (let i = 0; i <= n; i++) {
      const x = xa + len * i / n, y = yf(x) + 0.36;
      aCyl(L, C.metal, 0.024, 0.024, 0.84, 5, x, y + 0.42, z);
      aCone(L, C.brass, 0.05, 0.15, 5, x, y + 0.92, z);
    }
    const np = Math.max(2, Math.round(len / 6) + 1);
    for (let i = 0; i < np; i++) {
      const x = xa + len * i / (np - 1), y = yf(x);
      aBox(L, C.stone, 0.44, 0.44, 0.52, x, y + 0.22, z);
      aBox(L, C.metal, 0.14, 1.00, 0.14, x, y + 0.94, z);
      aLathe(L, C.brass, [[0.0, 0], [0.10, 0.03], [0.07, 0.10], [0.03, 0.15], [0.0, 0.18]], 6, x, y + 1.42, z);
    }

  } else if (style === 'cable rail') {
    for (let i = 0; i < nC; i++) {
      const c = chunk(i);
      aBox(L, C.stone, c.l, 0.24, 0.40, c.xm, c.ym + 0.12, z, 0, 0, c.rz);
      aBox(L, C.metal, c.l, 0.07, 0.46, c.xm, c.ym + 0.27, z, 0, 0, c.rz);
      aCyl(L, C.brass, 0.055, 0.055, c.l, 8, c.xm, c.ym + 1.14, z, 0, 0, Math.PI / 2 + c.rz);
      for (let k = 0; k < 5; k++)
        aCyl(L, C.metal, 0.018, 0.018, c.l, 5, c.xm, c.ym + 0.44 + k * 0.16, z, 0, 0, Math.PI / 2 + c.rz);
    }
    const np = Math.max(2, Math.round(len / 2.6) + 1);
    for (let i = 0; i < np; i++) {
      const x = xa + len * i / (np - 1), y = yf(x);
      aBox(L, C.stone, 0.34, 0.30, 0.48, x, y + 0.15, z);
      aBox(L, C.metal, 0.11, 0.94, 0.17, x, y + 0.30 + 0.47, z);
      aBox(L, C.brass, 0.17, 0.06, 0.23, x, y + 1.21, z);
      aCyl(L, C.brass, 0.035, 0.035, 0.20, 6, x, y + 1.31, z);
    }

  } else {
    // classic turned marble balusters
    const sp = p.balusterSpacing * ({ low: 1.5, far: 3 }[NOW.detail] ?? 1);
    const n = Math.max(1, Math.round(len / sp));
    const step = len / n;
    for (let i = 0; i <= n; i++) {
      const x = xa + i * step;
      const y = yf(x) + 0.20;
      aLathe(L, C.marble, BAL_PROFILE, 6, x, y, z, (i % 2) * 0.4);
    }
    for (let i = 0; i < nC; i++) {
      const c = chunk(i);
      aBox(L, C.stone, c.l, 0.20, 0.46, c.xm, c.ym + 0.10, z, 0, 0, c.rz);
      aBox(L, C.trim, c.l, 0.06, 0.52, c.xm, c.ym + 0.22, z, 0, 0, c.rz);
      aBox(L, C.marble, c.l, 0.15, 0.44, c.xm, c.ym + 1.00, z, 0, 0, c.rz);
      aBox(L, C.trim, c.l, 0.07, 0.54, c.xm, c.ym + 1.10, z, 0, 0, c.rz);
    }
    if (newel) {
      const posts = Math.max(2, Math.round(len / 11) + 1);
      for (let i = 0; i < posts; i++) {
        const x = xa + len * i / (posts - 1);
        const y = yf(x);
        aBox(L, C.stone, 0.52, 1.22, 0.52, x, y + 0.61, z);
        aBox(L, C.trim, 0.64, 0.10, 0.64, x, y + 1.24, z);
        aBox(L, C.trim, 0.60, 0.08, 0.60, x, y + 0.10, z);
        aLathe(L, C.marble, [[0.0, 0], [0.16, 0.03], [0.20, 0.12], [0.14, 0.22], [0.06, 0.30], [0.0, 0.33]], 8,
          x, y + 1.29, z);
      }
    }
  }
}

// --- road surface engine

function addRoad(L, C, p, xm, ym, l, rz, roadW) {
  if (l <= 0.05 || roadW <= 0.2) return;
  const T2 = [];
  const dark = shade(C.deck, 0.72), light = shade(C.deck, 1.16), mid = shade(C.deck, 1.3);

  if (p.roadSurface === 'cobblestone') {
    aBox(T2, dark, l, 0.06, roadW, 0, 0.03, 0);
    const nC = Math.max(1, Math.round(l / 0.82));
    const cl = l / nC;
    const nB = Math.max(3, Math.round(roadW / 1.35));
    const bw = roadW / nB;
    for (let i = 0; i < nC; i++) {
      const off = (i % 2) ? bw * 0.5 : 0;
      for (let j = 0; j <= nB; j++) {
        const zz = -roadW / 2 + off + (j + 0.5) * bw - bw * 0.5 + bw * 0.5;
        if (zz > roadW / 2 - 0.06 || zz < -roadW / 2 + 0.06) continue;
        const s = (i * 7 + j * 3) % 3;
        const cc = s === 0 ? C.deck : (s === 1 ? mid : light);
        aBox(T2, cc, cl * 0.88, 0.075, bw * 0.86, -l / 2 + cl * (i + 0.5), 0.042, zz);
      }
    }
    for (const sz of [-1, 1]) {
      aBox(T2, C.stoneDeep, l, 0.085, 0.34, 0, 0.045, sz * (roadW / 2 - 0.17));
      aBox(T2, mid, l, 0.08, 0.16, 0, 0.045, sz * (roadW / 2 - 0.42));
    }

  } else if (p.roadSurface === 'planked') {
    aBox(T2, dark, l, 0.06, roadW, 0, 0.03, 0);
    const nP = Math.max(4, Math.round(roadW / 0.42));
    const pw = roadW / nP;
    for (let j = 0; j < nP; j++) {
      const zz = -roadW / 2 + (j + 0.5) * pw;
      const s = j % 3;
      const cc = s === 0 ? light : (s === 1 ? C.deck : mid);
      aBox(T2, cc, l - 0.02, 0.075, pw * 0.86, 0, 0.042, zz);
    }
    const ns = Math.max(1, Math.round(l / 2.0));
    for (let i = 0; i <= ns; i++) {
      const xx = -l / 2 + l * i / ns;
      aBox(T2, C.metal, 0.10, 0.088, roadW, xx, 0.046, 0);
      for (const sz of [-1, 1]) {
        aBox(T2, C.brass, 0.24, 0.095, 0.24, xx, 0.05, sz * roadW * 0.24);
        aCyl(T2, C.metal, 0.035, 0.035, 0.05, 6, xx, 0.10, sz * roadW * 0.24);
      }
    }
    for (const sz of [-1, 1])
      aBox(T2, C.metal, l, 0.09, 0.14, 0, 0.048, sz * (roadW / 2 - 0.08));

  } else {
    aBox(T2, C.deck, l, 0.07, roadW, 0, 0.035, 0);
    for (const sz of [-1, 1])
      aBox(T2, C.trim, l, 0.02, 0.12, 0, 0.076, sz * (roadW / 2 - 0.24));
  }

  xform(T2, L, matrixRZ(xm, ym, 0, rz));
}

// --- lamp post

function buildLamp(L, glassL, glowL, C, x, y, z, s = 1) {
  const A = [], G = [], W = [];
  aBox(A, C.stone, 0.60, 0.20, 0.60, 0, 0.10, 0);
  aBox(A, C.trim, 0.52, 0.08, 0.52, 0, 0.24, 0);
  aLathe(A, C.metal, [[0.30, 0], [0.29, 0.08], [0.21, 0.17], [0.17, 0.28], [0.145, 0.40], [0.135, 0.52]], 8, 0, 0.26, 0);
  aCyl(A, C.metal, 0.078, 0.128, 2.55, 8, 0, 0.78 + 1.275, 0);
  for (let i = 0; i < 3; i++)
    aCyl(A, C.brass, 0.10 - i * 0.008, 0.105 - i * 0.008, 0.06, 8, 0, 1.05 + i * 0.75, 0);
  if (NOW.detail === 'far') aBox(A, C.metal, 0.21, 3.2, 0.21, 0, 1.75, 0);
  const ly = 3.42;
  aLathe(A, C.metal, [[0.075, 0], [0.16, 0.07], [0.22, 0.16], [0.20, 0.22]], 8, 0, ly - 0.22, 0);
  for (const sz of [-1, 1])
    aTorus(A, C.metal, 0.24, 0.028, 6, Math.PI * 0.72, sz * 0.22, ly - 0.30, 0, 0, sz > 0 ? 0 : Math.PI, 0.4);
  aCyl(A, C.metal, 0.235, 0.245, 0.09, 6, 0, ly + 0.02, 0);
  aCyl(G, C.glass, 0.195, 0.215, 0.50, 6, 0, ly + 0.32, 0, 0, 0, 0, true);
  aCyl(W, C.glass, 0.125, 0.135, 0.38, 6, 0, ly + 0.31, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    aWire(A, C.metal, [Math.cos(a) * 0.205, ly + 0.06, Math.sin(a) * 0.205],
      [Math.cos(a) * 0.195, ly + 0.58, Math.sin(a) * 0.195], 0.018, 4);
  }
  aCyl(A, C.metal, 0.225, 0.205, 0.07, 6, 0, ly + 0.60, 0);
  aCone(A, C.metal, 0.30, 0.24, 6, 0, ly + 0.75, 0);
  aLathe(A, C.brass, [[0.0, 0], [0.075, 0.03], [0.05, 0.10], [0.03, 0.16], [0.0, 0.19]], 6, 0, ly + 0.86, 0);


  const M = matrixOf(x, y, z, 0, s);
  xform(A, L, M); xform(G, glassL, M); xform(W, glowL, M);
}

// --- piers

function buildPier(L, C, x, topY, halfZ, xw) {
  const h = Math.max(1.8, topY);
  aBox(L, C.pier, xw, h, halfZ * 2, x, h / 2, 0);
  aBox(L, C.stoneDeep, xw + 0.7, 1.5, halfZ * 2 + 0.6, x, 0.75, 0);        // battered footing
  aBox(L, C.stuccoShade, xw + 0.75, 0.35, halfZ * 2 + 0.65, x, 1.42, 0);   // splash / algae band
  for (const sz of [-1, 1])
    aCyl(L, C.pier, xw * 0.46, xw * 0.56, h, 8, x, h / 2, sz * halfZ);     // rounded cutwaters
  const rows = Math.max(2, Math.floor((h - 2.2) / 1.1));
  for (let i = 0; i < rows; i++)
    aBox(L, C.stoneDeep, xw + 0.06, 0.06, halfZ * 2 + 0.06, x, 2.0 + i * 1.1, 0);
  aBox(L, C.trim, xw + 0.55, 0.28, halfZ * 2 + 1.0, x, h - 0.14, 0);       // cap cornice
  aBox(L, C.stone, xw + 0.35, 0.16, halfZ * 2 + 0.8, x, h - 0.36, 0);
}

// --- bascule leaf

function buildLeaf(C, p, D) {
  const L = [];
  const { W, deckT, walkW, walkH, leafLen, roadW } = D;
  const dy = deckT / 2 + 0.9;          // local Y of deck slab centre
  const top = dy + deckT / 2;

  // deck slab + fascia
  aBox(L, C.stone, leafLen, deckT, W, leafLen / 2, dy, 0);
  const nSeg = Math.max(1, Math.round(leafLen / 4));
  for (let i = 0; i < nSeg; i++) {
    const x1 = 0.03 + (leafLen - 0.06) * i / nSeg;
    const x2 = 0.03 + (leafLen - 0.06) * (i + 1) / nSeg;
    addRoad(L, C, p, (x1 + x2) / 2, top, (x2 - x1) + 0.02, 0, roadW);
  }
  for (const sz of [-1, 1]) {
    aBox(L, C.walk, leafLen - 0.06, walkH, walkW, leafLen / 2, top + walkH / 2, sz * (W / 2 - walkW / 2));
    aBox(L, C.stone, leafLen - 0.06, 0.24, 0.20, leafLen / 2, top + 0.10, sz * (W / 2 - walkW));
    aBox(L, C.trim, leafLen, 0.30, 0.22, leafLen / 2, dy + 0.10, sz * (W / 2 + 0.10));
    aBox(L, C.stoneDeep, leafLen, 0.18, 0.16, leafLen / 2, dy - 0.20, sz * (W / 2 + 0.06));
  }
  // centreline dashes (painted roads only)
  if (p.roadSurface === 'asphalt') {
    const dn = Math.max(1, Math.floor(leafLen / 5));
    for (let i = 0; i < dn; i++)
      aBox(L, C.trim, 2.0, 0.02, 0.16, 1.5 + i * 5, top + 0.085, 0);
  }

  // tapering main girders
  const gz = W / 2 - 1.35;
  for (const sz of [-1, 1]) {
    const s = new THREE.Shape();
    s.moveTo(-2.5, 0.55); s.lineTo(leafLen, 0.10);
    s.lineTo(leafLen, -0.30); s.lineTo(-2.5, -1.55); s.closePath();
    aShape(L, C.metal, s, 0.34, 0, dy - deckT / 2 - 0.05, sz * gz - 0.17, 0, 0, 0, 2);
    const sn = Math.max(3, Math.round(leafLen / 1.7));
    for (let i = 0; i <= sn; i++) {
      const u = i / sn, xx = -2.0 + (leafLen + 2.0) * u;
      const hh = 1.9 - 1.4 * Math.max(0, (xx + 2.0) / (leafLen + 2.0));
      aBox(L, C.metal, 0.12, hh, 0.42, xx, dy - deckT / 2 - 0.05 - hh / 2 + 0.35, sz * gz);
    }
  }
  // cross bracing
  const bn = Math.max(2, Math.round(leafLen / 3.0));
  for (let i = 0; i < bn; i++) {
    const x1 = 0.4 + (leafLen - 0.8) * i / bn, x2 = 0.4 + (leafLen - 0.8) * (i + 1) / bn;
    const yy = dy - deckT / 2 - 0.75 + 0.5 * (i / bn);
    aWire(L, C.metal, [x1, yy, -gz], [x2, yy, gz], 0.07, 4);
    aWire(L, C.metal, [x1, yy, gz], [x2, yy, -gz], 0.07, 4);
    aBox(L, C.metal, 0.20, 0.30, gz * 2, x1, yy + 0.28, 0);
  }

  // trunnion hub + counterweight tail
  aCyl(L, C.metal, 0.46, 0.46, W - 1.2, 12, 0, 0, 0, Math.PI / 2);
  for (const sz of [-1, 1]) {
    aCyl(L, C.stoneDeep, 0.72, 0.72, 0.34, 12, 0, 0, sz * gz, Math.PI / 2);
    aCyl(L, C.brass, 0.28, 0.28, 0.44, 10, 0, 0, sz * gz, Math.PI / 2);
  }
  aBox(L, C.stoneDeep, 2.4, 1.9, Math.max(2.0, W - 3.4), -1.45, -1.05, 0);
  aBox(L, C.metal, 2.6, 0.16, Math.max(2.2, W - 3.2), -1.45, -0.05, 0);
  aBox(L, C.metal, 0.9, 0.9, Math.max(2.2, W - 3.2), -2.45, -1.5, 0);

  // mitred tip, lock bar and joint plate
  aBox(L, C.metal, 0.22, 0.34, W - 0.6, leafLen - 0.05, dy - 0.10, 0);
  aBox(L, C.stoneDeep, 0.16, deckT + 0.08, W, leafLen + 0.01, dy, 0);
  aCyl(L, C.brass, 0.10, 0.10, 1.4, 8, leafLen - 0.18, dy - 0.02, 0, Math.PI / 2);

  return { L, top };
}

// --- asset

export function createAsset(userParams = {}) {
  const p = resolve(userParams), tone = (k) => hexOf(userParams[k]) ?? hexOf((COLORWAYS[p.colorway] ?? BASE)[k]), covering = nearest(['mission-barrel-tiles', 'welsh-slate-roof', 'metal-verdigris', 'metal-lead'], tone('roof')), made = { ...MADE, roof: covering, roofDeep: covering === 'mission-barrel-tiles' ? 'plaster-clay' : covering, deck: ROAD[p.roadSurface] }, C = Object.fromEntries(ZONES.map((k) => [k, as(tone(k), made[k])])), root = new THREE.Group();
  if (p.roadSurface === 'planked') C.deck = as(0x8a7357, 'wood-decking');
  root.name = meta.id;
  // --- its measures. It is laid out along x with the feet of its piers at y = 0, and turned and set down at the end.
  const half = p.spanLength / 2, W = p.deckWidth, dY = p.deckHeight, deckT = 0.62, walkW = Math.min(2.4, W * 0.16), walkH = 0.18, roadW = W - 2 * walkW, gap = Math.min(p.spanLength * 0.26, 30), gh = gap / 2, leafLen = gh - 0.1, plaza = p.plazaLength, end = half + plaza;
  const yAt = (x) => { const u = Math.min(1, Math.max(Math.abs(x), gh) / half); return dY + p.rise * (1 - u * u); }, yTop = yAt(gh), yTrun = yTop - deckT - 0.9, railZ = W / 2 - 0.26, walkTop = (x) => yAt(x) + walkH, UNDER = -4.4, both = [-1, 1];
  const S = [], glassL = [], lionsL = [], lampsL = [], lampGlass = [], lampGlow = [], railsL = [], capsL = [], trussL = [];

  // --- the road over both approaches
  for (const [xa, xb] of [[-end, -gh], [gh, end]]) {
    const n = Math.max(2, Math.round((xb - xa) / 3));
    for (let i = 0; i < n; i++) {
      const x1 = xa + ((xb - xa) * i) / n, x2 = xa + ((xb - xa) * (i + 1)) / n, xm = (x1 + x2) / 2, l = x2 - x1 + 0.04, y1 = yAt(x1), y2 = yAt(x2), ym = (y1 + y2) / 2, rz = Math.atan2(y2 - y1, x2 - x1);
      aBox(S, C.stone, l, deckT, W, xm, ym - deckT / 2, 0, 0, 0, rz); addRoad(S, C, p, xm, ym, l, rz, roadW);
      for (const s of both) for (const [c, h, w, y, z] of [[C.walk, walkH, walkW, walkH / 2, W / 2 - walkW / 2], [C.stone, 0.26, 0.2, 0.1, W / 2 - walkW], [C.trim, 0.32, 0.24, -0.18, W / 2 + 0.11], [C.stoneDeep, 0.22, 0.18, -0.52, W / 2 + 0.07]]) aBox(S, c, l, h, w, xm, ym + y, s * z, 0, 0, rz);
    }
    if (p.roadSurface === 'asphalt') for (let x = xa + 2.4; x < xb - 1.4; x += 6) aBox(S, C.trim, 2.1, 0.02, 0.16, x, yAt(x) + 0.078, 0, 0, 0, Math.atan2(yAt(x + 1) - yAt(x - 1), 2));
  }
  // beyond the squares it slopes down into the land
  for (const s of both) { const l = 8, a = 0.17, cx = s * (end + (l / 2) * Math.cos(a) - 0.1), cy = dY - (l / 2) * Math.sin(a); aBox(S, C.stone, l, 1.2, roadW + 1.2, cx, cy - 0.6, 0, 0, 0, -s * a); addRoad(S, C, p, cx, cy, l, -s * a, roadW); for (const z of both) aBox(S, C.trim, l, 0.3, 0.3, cx, cy + 0.05, z * (roadW / 2 + 0.3), 0, 0, -s * a); }

  // --- the two hollow piers beside the opening, which take in the weights of the leaves
  const mpLen = 10, mpZ = W / 2 + 3.6, hp = yTop - deckT - 0.05;
  for (const s of both) {
    const cx = s * (gh + mpLen / 2);
    aBox(S, C.pier, 1.7, hp - UNDER, mpZ * 2, s * (gh + 0.85), (hp + UNDER) / 2, 0); aBox(S, C.pier, 2.1, hp - UNDER, mpZ * 2, s * (gh + mpLen - 1.05), (hp + UNDER) / 2, 0);
    for (const z of both) { aBox(S, C.pier, mpLen, hp - UNDER, 4.6, cx, (hp + UNDER) / 2, z * (W / 2 + 1.5)); aCyl(S, C.pier, 2.2, 2.7, hp - UNDER, 16, cx, (hp + UNDER) / 2, z * mpZ); aBox(S, C.trim, mpLen + 0.5, 0.3, 5.4, cx, hp - 0.15, z * (W / 2 + 1.5)); }
    aBox(S, C.stoneDeep, mpLen + 0.9, 1.7 - UNDER, mpZ * 2 + 0.8, cx, (1.7 + UNDER) / 2, 0); aBox(S, C.stuccoShade, mpLen + 0.95, 0.3, mpZ * 2 + 0.85, cx, 1.6, 0); aBox(S, C.trim, 2, 0.3, mpZ * 2 + 0.6, s * (gh + 0.9), hp - 0.15, 0);
    for (let y = 2.3; y < hp - 0.5; y += 1.2) aBox(S, C.stoneDeep, mpLen + 0.06, 0.07, mpZ * 2 + 0.06, cx, y, 0);
    for (const z of both) { aBox(S, C.stoneDeep, 1.6, 1.5, 1.2, s * (gh + 1), yTrun - 0.75, z * (W / 2 - 1.35)); aCyl(S, C.metal, 0.62, 0.62, 0.5, 12, s * (gh + 0.9), yTrun, z * (W / 2 - 1.35), Math.PI / 2); }
  }
  // --- the other piers, and steel girders from one to the next
  const x0 = gh + mpLen + 1, x1 = half - 1, count = x1 - x0 > 4 ? Math.min(Math.round(p.pierCount), Math.max(1, Math.floor((x1 - x0) / 6))) : 0;
  for (const s of both) {
    for (let i = 1; i <= count; i++) { const x = s * (x0 + ((x1 - x0) * i) / (count + 1)); buildPier(S, C, x, yAt(x) - deckT - 1.35, W / 2 + 0.5, 3); }
    if (!p.showTruss) continue;
    const a0 = s > 0 ? gh + mpLen : -end, b0 = s > 0 ? end : -(gh + mpLen), gz = W / 2 - 1.15, n = Math.max(4, Math.round((b0 - a0) / 2.2)), at = (i) => a0 + ((b0 - a0) * Math.min(i, n)) / n;
    for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), ya = yAt(a) - deckT - 0.52, yb = yAt(b) - deckT - 0.52; for (const z of both) { aBox(trussL, C.metal, b - a + 0.04, 0.86, 0.34, (a + b) / 2, (ya + yb) / 2, z * gz, 0, 0, Math.atan2(yb - ya, b - a)); aBox(trussL, C.metal, 0.12, 1.02, 0.46, a, ya + 0.05, z * gz); } }
    for (let i = 0; i < n; i += 2) { const a = at(i), b = at(i + 2), ya = yAt(a) - deckT - 0.95, yb = yAt(b) - deckT - 0.95; aWire(trussL, C.metal, [a, ya, -gz], [b, yb, gz], 0.075, 4); aWire(trussL, C.metal, [a, ya, gz], [b, yb, -gz], 0.075, 4); aBox(trussL, C.metal, 0.26, 0.34, gz * 2, a, ya + 0.34, 0); }
  }
  // --- the squares at the ends, walled up from the ground
  for (const s of both) {
    const cx = s * (half + plaza / 2), pw = W + 7, top = dY - 0.62;
    aBox(S, C.pier, plaza, top - UNDER, pw, cx, (top + UNDER) / 2, 0); aBox(S, C.stone, plaza + 0.5, 0.3, pw + 0.5, cx, top + 0.15, 0); aBox(S, C.trim, plaza + 0.75, 0.2, pw + 0.75, cx, dY - 0.55, 0); aBox(S, C.stone, plaza, deckT, W + 2, cx, dY - deckT / 2, 0); aBox(S, C.walk, plaza - 0.1, 0.1, W + 6.8, cx, dY - 0.27, 0);
    for (const z of both) aBox(S, C.walk, plaza - 0.1, 0.1, 1, cx, dY + 0.05, z * (W / 2 + 0.45));
    aBox(S, C.stoneDeep, plaza + 0.8, 1.4 - UNDER, pw + 0.8, cx, (1.4 + UNDER) / 2, 0); for (let y = 1.6; y < top - 0.4; y += 1.1) aBox(S, C.stoneDeep, plaza + 0.86, 0.06, pw + 0.86, cx, y, 0);
    for (const z of both) aBox(S, C.trim, plaza * 0.5 + 0.5, 0.9, 0.36, cx, dY - 0.3, z * (pw / 2 + 0.18));
  }
  // --- four towers round the opening
  const size = Math.min(4, Math.max(2.9, W * 0.27)), wide = PROFILES[p.towerProfile].scale;
  for (const s of both) for (const z of both) buildTower(S, capsL, glassL, lampsL, lampGlass, lampGlow, C, p, { x: s * (gh + 2.9), y: yTop + walkH - 0.02, z: z * (W / 2 + (size * wide) / 2 + 0.15), ry: z > 0 ? Math.PI : 0, size, height: p.towerHeight, drop: walkH + 0.9 });
  // --- railings, with a low wall across the back of each square on both sides of the road
  if (p.showRails) for (const z of both) {
    buildRail(railsL, C, p, -end + 0.5, -gh - 0.2, z * railZ, walkTop); buildRail(railsL, C, p, gh + 0.2, end - 0.5, z * railZ, walkTop);
    for (const s of both) { const cx = s * (end - 0.25), w = 3.2, cz = z * (W / 2 + 1.75); aBox(railsL, C.stone, 0.5, 1.5, w, cx, dY + 0.45, cz); aBox(railsL, C.trim, 0.66, 0.12, w + 0.16, cx, dY + 1.26, cz); aLathe(railsL, C.marble, [[0, 0], [0.18, 0.04], [0.22, 0.14], [0.15, 0.25], [0.06, 0.33], [0, 0.36]], 10, cx, dY + 1.32, z * (W / 2 + 0.4)); aLathe(railsL, C.marble, [[0, 0], [0.18, 0.04], [0.22, 0.14], [0.15, 0.25], [0.06, 0.33], [0, 0.36]], 10, cx, dY + 1.32, z * (W / 2 + 3.1)); }
  }
  // --- lamps along the pavements and beside the lions
  if (p.showLamps) for (const s of both) for (const z of both) {
    const a = gh + mpLen + 1.5, b = end - 1.6, n = Math.max(1, Math.round((b - a) / p.lampSpacing));
    if (b > a) for (let i = 0; i <= n; i++) { const x = s * (a + ((b - a) * i) / n); buildLamp(lampsL, lampGlass, lampGlow, C, x, walkTop(x), z * (W / 2 - 0.95), 1); }
    buildLamp(lampsL, lampGlass, lampGlow, C, s * (half + plaza * 0.16), dY - 0.24, z * (W / 2 + 2.3), 1.12);
  }
  if (p.showLions) for (const s of both) for (const z of both) buildLion(lionsL, C, s * (half + plaza * 0.62), dY - 0.24, z * (W / 2 + 2.15), s > 0 ? 0 : Math.PI, p.lionGrandeur);

  // --- all of it turned to run along z, with the road at the ends on y = 0
  const steel = new Set([C.metal, C.brass]), layers = (name, list, m) => { if (m) moved(list, m); return [[name, list.filter((q) => !steel.has(q.c)), MAT], [`${name} steel`, list.filter((q) => steel.has(q.c)), METAL]]; };
  const down = new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, -dY, 0);
  for (const L of [glassL, lampGlass, lampGlow]) moved(L, down);
  assemble(root, [...layers('bridge', S, down), ...layers('girders', trussL, down), ...layers('roofs', capsL, down), ...layers('railings', railsL, down), ...layers('lions', lionsL, down), ...layers('lamps', lampsL, down), ['glass', [...glassL, ...lampGlass], GLASS], ['light', lampGlow, EMIT]], p.mergeForProduction);
  for (const [key, s] of [['leafA', 1], ['leafB', -1]]) {
    // (each leaf is built from its hinge towards the middle)
    const { L, top } = buildLeaf(C, p, { W, deckT, walkW, walkH, leafLen, roadW }), at = pivot(key, [0, yTrun - dY, s * gh]); if (p.showRails) for (const z of both) buildRail(L, C, p, 0.35, leafLen - 0.35, z * railZ, () => top + walkH, false);
    root.add(assemble(at, layers('leaf', L, new THREE.Matrix4().makeRotationY(s > 0 ? Math.PI / 2 : -Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationX((s * p.opening * Math.PI) / 180))), p.mergeForProduction));
  }
  return root;
}
export default createAsset;
