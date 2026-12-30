/**
 * Vector Hypercar (High Detail)
 * Procedural smooth-surface model for Three.js. Meters, +Y up, -X forward.
 *
 * QUICK START
 *   import { createAsset } from './auto-hypercar.mjs';
 *   scene.add(createAsset({ mergeForProduction: true }));
 *   // For articulation use createAsset() and model.pose({ door: -72 }).
 *
 * SPECS  16294 triangles, 2 material(s), 4.932 x 1.208 x 2.492 m at default settings (including detachable effects).
 * PARTS  animate: door, doorRight, headlights, spoiler, steering
 *        detach: door, doorRight, headlights, spoiler, steering, roof, frontWheels, rearWheels
 * OPTIONS  roofState (Hardtop | Glass canopy | Open cockpit)
 *          aeroPackage (Track wing and diffuser | Clean street)
 *          popUpLights (toggle)
 *          mergeForProduction, colorway, per-zone hex overrides. See params.
 * LICENSE  MIT. Copyright 2026 OmniTransit. Three.js is separately MIT licensed.
 */


import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = {
  body: "#151a25",
  accent: "#22e5cf",
  trim: "#e4edf5",
  interior: "#322923",
  glass: "#375b72",
  frame: "#101923",
  rubber: "#10131a",
  tread: "#262934",
  steel: "#596573",
  rim: "#eff5fb",
  lamp: "#efffff",
  tail: "#fa2035",
  amber: "#ff9e1c",
  white: "#f6f7fa",
  mud: "#98613e",
};

export const COLORWAYS = {
  default: { ...BASE },
  'Showroom Platinum': {
    body: '#e2e9f2',
    accent: '#2d4659',
    trim: '#d0dce6',
    interior: '#dfd6c4',
    glass: '#55758e',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#596573',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#98613e',
  },
  'Site-Work Heavy': {
    body: '#ffb317',
    accent: '#f77812',
    trim: '#383d45',
    interior: '#424856',
    glass: '#507888',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#636874',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#85512d',
  },
  'Overland Expedition': {
    body: '#6d7950',
    accent: '#dfb57f',
    trim: '#303a3c',
    interior: '#795539',
    glass: '#5b716f',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#596573',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#8a5730',
  },
  'Nautical Leisure & Speed': {
    body: '#13cacd',
    accent: '#16365b',
    trim: '#fbfdff',
    interior: '#c08754',
    glass: '#498b9d',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#596573',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#98613e',
  },
  'Corsa Red': {
    body: '#ff3026',
    accent: '#262736',
    trim: '#424e57',
    interior: '#373b46',
    glass: '#55758e',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#596573',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#98613e',
  },
  'Alpine Blue': {
    body: '#1671de',
    accent: '#91bfe8',
    trim: '#353b43',
    interior: '#413735',
    glass: '#55758e',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#596573',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#98613e',
  },
  'Sunset Orange': {
    body: '#fa5b17',
    accent: '#ffe1ad',
    trim: '#383d45',
    interior: '#424856',
    glass: '#507888',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#636874',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#85512d',
  },
  'Desert Sand': {
    body: '#d7ad73',
    accent: '#875338',
    trim: '#303a3c',
    interior: '#795539',
    glass: '#5b716f',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#596573',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#8a5730',
  },
  'Coral Rush': {
    body: '#ff3472',
    accent: '#482355',
    trim: '#fbfdff',
    interior: '#c08754',
    glass: '#498b9d',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#596573',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#98613e',
  },
  Midnight: {
    body: '#243348',
    accent: '#f5cb54',
    trim: '#737e8b',
    interior: '#705751',
    glass: '#59839c',
    frame: '#192632',
    rubber: '#10131a',
    tread: '#262934',
    steel: '#596573',
    rim: '#eff5fb',
    lamp: '#efffff',
    tail: '#fa2035',
    amber: '#ff9e1c',
    white: '#f6f7fa',
    mud: '#98613e',
  },
};
export const presets = COLORWAYS;
export const params = {
  mergeForProduction: {
    type: "toggle",
    default: false,
    label: "Merge for production",
    affects: "geometry",
    describe: "Bake joints and merge into one solid and, when needed, one glass draw. Switch off for editable parts.",
  },
  colorway: {
    type: "choice",
    default: "default",
    label: "Colorway",
    affects: "colors",
    options: ["default", "Showroom Platinum", "Site-Work Heavy", "Overland Expedition", "Nautical Leisure & Speed", "Corsa Red", "Alpine Blue", "Sunset Orange", "Desert Sand", "Coral Rush", "Midnight"],
    describe: "Select a complete material palette.",
  },
  roofState: {
    type: "choice",
    default: "Hardtop",
    options: ["Hardtop", "Glass canopy", "Open cockpit"],
    label: "Roof State",
    affects: "geometry",
    describe: "Rebuild roof state: Hardtop or Glass canopy or Open cockpit.",
  },
  aeroPackage: {
    type: "choice",
    default: "Track wing and diffuser",
    options: ["Track wing and diffuser", "Clean street"],
    label: "Aero Package",
    affects: "geometry",
    describe: "Rebuild aero package: Track wing and diffuser or Clean street.",
  },
  popUpLights: {
    type: "toggle",
    default: false,
    label: "Pop Up Lights",
    affects: "geometry",
    describe: "Toggle pop up lights.",
  },
  body: {
    type: "color",
    default: "#151a25",
    label: "Body",
    affects: "colors",
    describe: "Set the body albedo, overriding the selected palette.",
  },
  accent: {
    type: "color",
    default: "#22e5cf",
    label: "Accent",
    affects: "colors",
    describe: "Set the accent albedo, overriding the selected palette.",
  },
  trim: {
    type: "color",
    default: "#e4edf5",
    label: "Trim",
    affects: "colors",
    describe: "Set the trim albedo, overriding the selected palette.",
  },
  interior: {
    type: "color",
    default: "#322923",
    label: "Interior",
    affects: "colors",
    describe: "Set the interior albedo, overriding the selected palette.",
  },
  glass: {
    type: "color",
    default: "#375b72",
    label: "Glass",
    affects: "colors",
    describe: "Set the glass albedo, overriding the selected palette.",
  },
  frame: {
    type: "color",
    default: "#101923",
    label: "Frame",
    affects: "colors",
    describe: "Set the frame albedo, overriding the selected palette.",
  },
  rubber: {
    type: "color",
    default: "#10131a",
    label: "Rubber",
    affects: "colors",
    describe: "Set the rubber albedo, overriding the selected palette.",
  },
  tread: {
    type: "color",
    default: "#262934",
    label: "Tread",
    affects: "colors",
    describe: "Set the tread albedo, overriding the selected palette.",
  },
  steel: {
    type: "color",
    default: "#596573",
    label: "Steel",
    affects: "colors",
    describe: "Set the steel albedo, overriding the selected palette.",
  },
  rim: {
    type: "color",
    default: "#eff5fb",
    label: "Rim",
    affects: "colors",
    describe: "Set the rim albedo, overriding the selected palette.",
  },
  lamp: {
    type: "color",
    default: "#efffff",
    label: "Lamp",
    affects: "colors",
    describe: "Set the lamp albedo, overriding the selected palette.",
  },
  tail: {
    type: "color",
    default: "#fa2035",
    label: "Tail",
    affects: "colors",
    describe: "Set the tail albedo, overriding the selected palette.",
  },
  amber: {
    type: "color",
    default: "#ff9e1c",
    label: "Amber",
    affects: "colors",
    describe: "Set the amber albedo, overriding the selected palette.",
  },
  white: {
    type: "color",
    default: "#f6f7fa",
    label: "White",
    affects: "colors",
    describe: "Set the white albedo, overriding the selected palette.",
  },
  mud: {
    type: "color",
    default: "#98613e",
    label: "Mud",
    affects: "colors",
    describe: "Set the mud albedo, overriding the selected palette.",
  },
};
export const rig = {
  door: {
    axis: "z",
    range: [0, -72],
    describe: "Raise the dihedral left door.",
  },
  doorRight: {
    axis: "z",
    range: [0, 72],
    describe: "Raise the dihedral right door.",
  },
  headlights: {
    axis: "z",
    range: [0, -27],
    describe: "Rotate the retractable headlamps.",
  },
  spoiler: {
    axis: "y",
    range: [0, 0.24],
    describe: "Lift the active rear wing.",
    motion: "slide",
  },
  steering: {
    axis: "x",
    range: [-120, 120],
    describe: "Turn the steering wheel and both front knuckles.",
  },
};
export const detach = ['door','doorRight','headlights','spoiler','steering','roof','frontWheels','rearWheels'];
export const night = {
  lamp: {
    color: '#e1faff',
    intensity: 1.7,
    distance: 7,
    describe: 'Running lights, headlamps and mast lamps.',
  },
  tail: {
    color: '#ff1829',
    intensity: 1.1,
    distance: 3,
    describe: 'Rear markers and port navigation lights.',
  },
  amber: {
    color: '#ff9a24',
    intensity: 1.2,
    distance: 3,
    describe: 'Hazard markers and indicators.',
  },
};

const ZONE_KEYS = Object.keys(BASE);
const hexOf = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v & 0xffffff;
  if (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v)) return parseInt(v.replace('#', ''), 16);
  return null;
};

export function zonesFor(name, o = {}) {
  const cw = COLORWAYS[name] || COLORWAYS.default;
  const used = new Set(),
    out = {};
  for (const k of ZONE_KEYS) {
    let hex = (hexOf(o[k]) ?? hexOf(cw[k]) ?? hexOf(BASE[k])) & 0xffffff;
    while (used.has(hex)) hex = (hex + 1) & 0xffffff;
    used.add(hex);
    out[k] = hex;
  }
  return out;
}

function prep(geo, hex) {
  if (geo.index) geo = geo.toNonIndexed();
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.85,
  metalness: 0,
  side: THREE.DoubleSide,
});
const GLASS_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.1,
  metalness: 0.8,
  transparent: true,
  opacity: 0.6,
  side: THREE.DoubleSide,
  depthWrite: false,
});
GLASS_MAT.forceSinglePass = true;

function finish(list, material = MAT, name = 'solid', merge = true) {
  if (list.length === 0) return null;
  if (merge) {
    const merged = mergeGeometries(list.map((p) => prep(p.g, p.c)));
    if (!merged) return null;
    merged.computeVertexNormals();
    const m = new THREE.Mesh(merged, material);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  } else {
    const g = new THREE.Group();
    g.name = name;
    list.forEach((p, i) => {
      const geo = prep(p.g, p.c);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, material);
      m.name = `${name}_part_${i + 1}`;
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    });
    return g;
  }
}

function box(w, h, d, x = 0, y = 0, z = 0) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

function addCylinder(parts, rTop, rBot, h, segs, x, y, z, rx = 0, ry = 0, rz = 0, hex = '#888888') {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  parts.push({ g: geo, c: hex });
}

function addWire(parts, p1, p2, hex, r = 0.01, radialSegments = 5) {
  const v1 = new THREE.Vector3(...p1),
    v2 = new THREE.Vector3(...p2);
  const dist = v1.distanceTo(v2);
  if (dist < 1e-5) return;
  const geo = new THREE.CylinderGeometry(r, r, dist, radialSegments);
  const mid = v1.clone().lerp(v2, 0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.sub(v1).normalize());
  geo.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  parts.push({ g: geo, c: hex });
}

function addExtrusion(parts, points, depth, z, hex, bevel = 0) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: bevel > 0,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  parts.push({ g: geo.translate(0, 0, z - depth / 2), c: hex });
}

const PI = Math.PI,
  TAU = PI * 2,
  sides = [-1, 1];
const vec = (a) => new THREE.Vector3(...a);
const mix = (a, b, f) => a + (b - a) * f;
const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

export function createAsset(userParams = {}) {
  const p = {};
  for (const [k, s] of Object.entries(params)) p[k] = s.default;
  Object.assign(p, userParams);
  for (const [k, s] of Object.entries(params)) {
    if (s.type === 'range') p[k] = THREE.MathUtils.clamp(+p[k], s.min, s.max);
  }
  // Only explicit albedo overrides take precedence over the selected palette.
  const C = zonesFor(p.colorway, userParams);
  const g = new THREE.Group();
  g.name = 'auto-hypercar';
  g.userData.zones = C;
  const parts = [],
    glassParts = [];
  const joints = new Map();
  const initialPose = {};
  const links = [];
  let current = '';
  let partStart = 0,
    glassStart = 0;
  const select = (name = '') => {
    for (; partStart < parts.length; partStart++) parts[partStart].joint = current;
    for (; glassStart < glassParts.length; glassStart++) glassParts[glassStart].joint = current;
    current = name;
  };
  const joint = (name, pivot = [0, 0, 0], parent = '') => {
    select(name);
    const group = new THREE.Group();
    group.name = name;
    const origin = vec(pivot);
    group.position.copy(origin);
    if (parent) group.position.sub(joints.get(parent).origin);
    const rest = group.position.clone();
    group.userData.pivot = pivot;
    (parent ? joints.get(parent).group : g).add(group);
    joints.set(name, { group, origin, rest });
    return group;
  };
  const add = (geo, c) => parts.push({ g: geo, c });
  const block = (w, h, d, x, y, z, c, rz = 0, ry = 0, rx = 0) => {
    const geom = box(w, h, d);
    if (rz) geom.rotateZ(rz);
    if (ry) geom.rotateY(ry);
    if (rx) geom.rotateX(rx);
    add(geom.translate(x, y, z), c);
  };
  const cyl = (r, h, x, y, z, c, axis = 'y', n = 16, top = r) =>
    addCylinder(parts, top, r, h, n, x, y, z, axis === 'z' ? PI / 2 : 0, 0, axis === 'x' ? -PI / 2 : 0, c);
  const rod = (a, b, r, c, n = 7) => addWire(parts, a, b, c, r, n);
  const bar = (a, b, w, d, c) => {
    const v = vec(b).sub(vec(a));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize());
    add(
      box(w, v.length(), d)
        .applyQuaternion(q)
        .translate(...lerp(a, b, 0.5)),
      c,
    );
  };
  const hose = (ps, r, c, n = 12, k = 5) => {
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps.map(vec)), n, r, k, false), c);
  };
  const ring = (r, t, x, y, z, c, axis = 'z', n = 20, k = 6, arc = TAU, rot = 0) => {
    const geom = new THREE.TorusGeometry(r, t, k, n, arc).rotateZ(rot);
    if (axis === 'y') geom.rotateX(PI / 2);
    if (axis === 'x') geom.rotateY(PI / 2);
    add(geom.translate(x, y, z), c);
  };
  const oval = (a, b, d, x, y, z, c, n = 12, rz = 0) =>
    add(new THREE.SphereGeometry(1, n, Math.ceil(n / 2)).scale(a, b, d).rotateZ(rz).translate(x, y, z), c);
  const poly = (pts, d, z, c, b = 0) => addExtrusion(parts, pts, d, z, c, b);
  const faces = (tris, c, glazed = false) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
    (glazed ? glassParts : parts).push({ g: geo, c });
  };
  const quad = (a, b, c, d, hex, glass = false) => faces([a, b, c, a, c, d], hex, glass);
  // Each adjacent pair uses exactly the same ring of section coordinates.
  const loft = (rows, c, cap = true, glazed = false) => {
    const ts = [],
      n = rows[0].length;
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1],
        b = rows[i];
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        ts.push(a[j], b[j], b[k], a[j], b[k], a[k]);
      }
    }
    if (cap)
      for (let j = 2; j < n; j++) {
        const a = rows[0],
          b = rows[rows.length - 1];
        ts.push(a[0], a[j - 1], a[j], b[0], b[j], b[j - 1]);
      }
    faces(ts, c, glazed);
  };
  // Longitudinal sections: station, bottom, top, half breadth, corner cut.
  const shell = (rows, c) =>
    loft(
      rows.map(([x, l, h, w, k = 0.035]) => {
        k = Math.max(0, Math.min((h - l) * 0.46, w * 0.46, k));
        return [
          [x, l, -w + k],
          [x, l, w - k],
          [x, l + k, w],
          [x, h - k, w],
          [x, h, w - k],
          [x, h, -w + k],
          [x, h - k, -w],
          [x, l + k, -w],
        ];
      }),
      c,
    );
  const pane = (a, b, c, d, t = 0.02, color = C.frame, glass = C.glass) => {
    quad(a, b, c, d, glass, true);
    if (t)
      for (const [l, r] of [
        [a, b],
        [b, c],
        [c, d],
        [d, a],
      ])
        rod(l, r, t, color, 6);
  };
  const linked = (name, fn) => links.push((values) => fn(joints.get(name).group, values));
  let seed = 3829;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Raised stroke lettering on plates and cast badges, not a font texture.
  const letters = (text, x, y, z, h, c, side = 'side', dir = 1) => {
    const alphabet = {
      A: '6028 35',
      B: '0615421058',
      C: '2068',
      D: '061528',
      E: '2068 34',
      F: '206 34',
      G: '206854',
      H: '06 28 35',
      I: '17',
      J: '2873',
      K: '06 238',
      L: '068',
      M: '60428',
      N: '6082',
      O: '02860',
      P: '60253',
      R: '6025348',
      S: '203586',
      T: '02 17',
      U: '0682',
      V: '072',
      W: '06482',
      X: '08 26',
      Y: '042 47',
      Z: '0268',
      0: '02860',
      1: '317 68',
      2: '025368',
      3: '0286 35',
      4: '035 28',
      5: '203586',
      6: '206853',
      7: '026',
      8: '02860 35',
      9: '682035',
      '-': '35',
    };
    [...text].forEach((key, i) => {
      const pt = (t) => {
        const a = ((i - (text.length - 1) / 2) * 0.98 + ((+t % 3) - 1) * 0.34) * h;
        const b = (1 - Math.floor(+t / 3)) * 0.5 * h;
        return side === 'side' ? [x + dir * a, y + b, z] : [x, y + b, z - dir * a];
      };
      for (const line of (alphabet[key] || '').split(' ')) {
        for (let j = 1; j < line.length; j++) rod(pt(line[j - 1]), pt(line[j]), h * 0.083, c, 4);
      }
    });
  };
  const plate = (x, y, s = -1, w = 0.41) => {
    block(0.017, 0.135, w, x, y, 0, C.frame);
    block(0.018, 0.111, w - 0.022, x + s * 0.006, y, 0, C.white);
    block(0.018, 0.111, 0.049, x + s * 0.007, y, s * (w / 2 - 0.038), C.accent);
    letters('OT-24', x + s * 0.016, y, -s * 0.021, 0.059, C.frame, 'end', s);
  };
  const wheel = (x, y, z, r, w, s, mode = 'alloy') => {
    const chunky = ['terrain', 'truck'].includes(mode),
      alloy = mode === 'alloy';
    const n = chunky ? 22 : 28,
      inner = r * (chunky ? 0.535 : 0.672);
    const contour = [
      [inner * 0.95, -0.485],
      [r * 0.89, -0.495],
      [r * 0.982, -0.39],
      [r, -0.31],
      [r, 0.31],
      [r * 0.982, 0.39],
      [r * 0.89, 0.495],
      [inner * 0.95, 0.485],
      [inner * 0.95, -0.485],
    ];
    const tire = new THREE.LatheGeometry(
      contour.map(([a, b]) => new THREE.Vector2(a, w * b)),
      n,
    );
    add(tire.rotateX(PI / 2).translate(x, y, z), C.rubber);
    const face = z + s * w * 0.475;
    ring(inner * 1.08, r * 0.021, x, y, face, C.tread, 'z', n, 4);
    if (chunky) {
      for (let j = 0; j < 26; j++) {
        const t = (TAU * j) / 26;
        block(
          0.156 * r,
          0.065 * r,
          w * 0.94,
          x + r * Math.sin(t),
          y + r * Math.cos(t),
          z,
          C.tread,
          -t,
          0,
          0.045 * (j % 2 ? 1 : -1),
        );
      }
    } else {
      for (let j = -1; j <= 1; j++) cyl(r * 1.002, w * 0.112, x, y, z + w * j * 0.225, C.tread, 'z', n);
    }
    cyl(inner * 1.01, w * 0.77, x, y, z, C.steel, 'z', n);
    cyl(inner * 0.965, 0.017, x, y, face - s * 0.023, z === 0 ? C.steel : C.frame, 'z', n);
    ring(inner * 0.965, r * 0.032, x, y, face, C.rim, 'z', n, 5);
    cyl(inner * 0.74, 0.016, x, y, face - s * 0.018, C.steel, 'z', n);
    if (alloy) block(inner * 0.24, inner * 0.67, 0.027, x + inner * 0.6, y, face - s * 0.011, C.tail, -0.08);
    if (mode === 'ev') cyl(inner * 0.9, 0.025, x, y, face, C.trim, 'z', n, inner * 0.68);
    const count = alloy ? 10 : mode === 'ev' ? 5 : 8;
    for (let j = 0; j < count; j++) {
      const t = (j * TAU) / count;
      if (!chunky && mode !== 'steel') {
        const start = t + (j % 2 === 0 ? 0.18 : -0.17);
        const a = [x + Math.sin(start) * inner * 0.24, y + Math.cos(start) * inner * 0.24, face + s * 0.022];
        const b = [x + Math.sin(t) * inner * 0.95, y + Math.cos(t) * inner * 0.95, face + s * 0.005];
        bar(a, b, inner * (alloy ? 0.124 : 0.22), 0.036, alloy && j % 2 === 0 ? C.trim : C.rim);
      } else {
        cyl(0.099 * inner, 0.018, x + Math.sin(t) * inner * 0.588, y + Math.cos(t) * inner * 0.588, face, C.rubber, 'z', 7);
      }
    }
    if (chunky || mode === 'steel') cyl(inner * 0.821, 0.032, x, y, face - s * 0.015, C.trim, 'z', n);
    cyl(0.295 * inner, 0.054, x, y, face, C.rim, 'z', 12);
    cyl(0.17 * inner, 0.064, x, y, face, C.frame, 'z', 10);
    for (let j = 0; j < 5; j++)
      cyl(
        inner * 0.052,
        0.011,
        x + Math.sin((j * TAU) / 5) * inner * 0.232,
        y + Math.cos((j * TAU) / 5) * inner * 0.232,
        face + s * 0.028,
        C.steel,
        'z',
        6,
      );
  };
  const chassis = (front, rear, r, z, w, mode = 'alloy', duals = false, third = null) => {
    const mid = (rear + front) / 2,
      base = rear - front;
    const jeep = g.name === 'auto-jeep';
    const high = ['terrain', 'truck'].includes(mode);
    joint('frame');
    for (const s of sides) {
      block(base + 0.64, r * 0.32, r * 0.28, mid, r * 1.14, z * 0.62 * s, C.frame);
      for (const j of [front, mid, rear]) block(r * 0.25, r * 0.22, z * 1.45, j, r * 1.11, 0, C.steel);
    }
    block(base, r * 0.25, z * 1.42, mid, r * 1.23, 0, C.frame);
    rod([front, r, 0], [rear, r, 0], r * 0.105, C.steel, 10);
    block(base * 0.36, r * 0.23, z * 0.68, mid, r * 0.99, z * 0.25, C.steel);
    for (const ax of [front, rear, ...(third === null ? [] : [third])]) {
      const name = ax === front ? 'front' : ax === rear ? 'rear' : 'tag';
      const parent = name + (jeep ? 'Axle' : 'Wheels');
      joint(parent, [ax, r, 0]);
      cyl(r * 0.14, z * 2, ax, r, 0, C.steel, 'z', 10);
      oval(r * 0.33, r * 0.34, r * 0.42, ax, r, 0, C.frame, 8);
      for (const s of sides) {
        select(parent);
        const offset = z * s;
        for (const k of sides) {
          rod([ax + r * 1.13 * k, r * 0.99, offset * 0.46], [ax, r * 0.87, offset * 0.89], 0.037, C.steel);
          rod([ax + r * 0.68 * k, r * 1.49, offset * 0.53], [ax, r * 1.12, offset * 0.88], 0.026, C.frame);
        }
        rod([ax, r * 0.78, offset * 0.79], [ax + 0.07, r * 1.83, offset * 0.66], r * 0.084, C.trim);
        cyl(0.082, 0.234, ax + 0.043, r * 1.32, offset * 0.69, C.frame, 'y', 8);
        if (high)
          for (let k = 0; k < 5; k++)
            ring(r * 0.19, 0.014, ax + 0.04, r * 1.21 + k * 0.054, offset * 0.695, C.steel, 'y', 9, 4);
        if (ax === front && rig.steering) {
          const knuckle = name + 'Steer' + s;
          joint(knuckle, [ax, r, offset], parent);
          linked(knuckle, (n, v) => (n.rotation.y = (-v.steering * PI) / 780));
        }
        wheel(ax, r, offset, r, w, s, mode);
        if (duals && ax !== front) wheel(ax, r, offset - s * (w + 0.022), r, w, s, mode);
      }
    }
    select();
  };
  const arch = (x, y, r, z, t, d, c, arc = PI + 0.42) => {
    const rows = [];
    for (let i = 0; i <= 22; i++) {
      const a = (PI - arc) / 2 + (arc * i) / 22;
      rows.push(
        [
          [r, -d / 2],
          [r, d / 2],
          [r + t, d / 2],
          [r + t, -d / 2],
        ].map(([radius, offset]) => [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z + offset]),
      );
    }
    loft(rows, c);
  };
  const drivingSeat = (x, y, z, w, color = C.interior) => {
    const t = w / 2;
    poly(
      [
        [x - 0.26, y],
        [x + 0.18, y],
        [x + 0.22, y + 0.1],
        [x - 0.22, y + 0.112],
      ],
      w,
      z,
      color,
      0.023,
    );
    poly(
      [
        [x + 0.09, y + 0.11],
        [x + 0.22, y + 0.06],
        [x + 0.33, y + 0.567],
        [x + 0.22, y + 0.64],
        [x + 0.16, y + 0.54],
      ],
      w - 0.046,
      z,
      color,
      0.022,
    );
    for (const s of sides) {
      bar([x + 0.102, y + 0.14, z + s * (t - 0.03)], [x + 0.203, y + 0.54, z + s * (t - 0.044)], 0.092, 0.064, color);
      cyl(0.013, 0.13, x + 0.279, y + 0.644, z + 0.068 * s, C.trim, 'y', 6);
    }
    oval(0.091, 0.107, w * 0.32, x + 0.29, y + 0.746, z, color, 10);
  };
  const steeringWheel = (x, y, z) => {
    rod([x - 0.26, y - 0.206, z], [x, y, z], 0.043, C.frame);
    joint('steering', [x, y, z]);
    ring(0.158, 0.017, x, y, z, C.rubber, 'x', 18);
    for (let i = 0; i < 3; i++)
      rod([x, y, z], [x, y + Math.cos((i * TAU) / 3 + PI) * 0.153, z + Math.sin((i * TAU) / 3 + PI) * 0.153], 0.023, C.frame);
    cyl(0.06, 0.062, x, y, z, C.frame, 'x', 10);
    select();
  };
  const splatter = (lo, hi, y, z, minY, k = 27) => {
    for (let i = 0; i < k; i++) {
      const f = rand() ** 2;
      const a = rand() * 0.07 * (1 - f * 0.7);
      oval(
        a + 0.01,
        0.011 + a * 0.44,
        0.006,
        mix(lo, hi, rand()),
        mix(minY, y, f),
        z,
        rand() > 0.3 ? C.mud : C.interior,
        5,
        0.2 * f,
      );
    }
  };
  // Profile stations are in meters. The floor, sills and door skins are separate
  // from the wheel wells: neither the passenger bay nor the arches have a solid core.
  const automobile = (spec) => {
    const {
      L,
      W,
      H,
      r,
      ax,
      belt,
      A,
      B,
      D,
      F,
      mode,
      coupe = false,
      tall = false,
      offroad = false,
      convertible = false,
      sunroof = false,
      sport = false,
      hatch = null,
      ev = false,
    } = spec;
    const front = -ax,
      back = ax,
      low = offroad ? 0.237 : sport ? 0.133 : 0.164;
    const sill = low + 0.09,
      archR = r + 0.044,
      edge = ax - archR - 0.015,
      nose = coupe ? 0.579 : tall ? belt - 0.09 : belt - 0.213;
    const roofZ = W * (tall ? 0.854 : 0.761),
      baseZ = W - 0.076,
      head = H - 0.073,
      roofEdge = H - 0.048;
    const strip = offroad ? C.frame : sport ? C.rubber : C.trim;
    const rim = offroad ? C.frame : C.body;
    const rowZ = (z) => z * (belt > 1.18 ? 0.578 : 0.537);
    const dashX = A + 0.085,
      midPillar = coupe ? 0.64 : 0.137;
    const endX = L - 0.076;
    chassis(front, back, r, W - r * 0.389, r * 0.707, mode);
    joint('floor');
    block(edge * 2 + 0.25, 0.096, W * 1.86, 0, sill - 0.03, 0, C.frame);
    block(0.25, belt - sill - 0.065, W * 1.66, A + 0.065, (belt + sill - 0.065) / 2, 0, C.frame);
    block(0.32, 0.17, W * 1.765, dashX, belt - 0.1, 0, C.frame);
    block(0.176, 0.106, 0.42, dashX + 0.068, belt - 0.005, 0, C.rubber);
    block(0.172, 0.106, 0.414, dashX + 0.075, belt, 0, C.glass);
    block(edge + 0.21, 0.14, 0.21, -edge * 0.41, sill + 0.13, 0, C.frame);
    const seatY = sill + (tall ? 0.225 : offroad ? 0.169 : 0.061);
    for (const s of sides) {
      drivingSeat(A + 0.678, seatY, rowZ(W) * s, 0.443, C.interior);
      if (!coupe) drivingSeat(tall ? 0.649 : 0.528, seatY + 0.013, rowZ(W) * s, 0.45);
    }
    if (tall) {
      drivingSeat(0.649, seatY + 0.013, 0, 0.43);
      joint('thirdRow', [ax + 0.144, seatY + 0.1, 0]);
      for (const s of [-1, 0, 1]) drivingSeat(ax - 0.022, seatY + 0.095, s * 0.486, 0.437);
    }
    steeringWheel(A + 0.408, belt - 0.058, rowZ(W));
    joint('bonnet');
    const fascia = -L,
      lip = low + 0.064;
    const frontDeck = [
      [fascia, lip, nose - 0.042, W * 0.761, 0.052],
      [fascia + 0.059, low + 0.04, nose + 0.01, W * 0.879, 0.082],
      [fascia + 0.228, low + 0.028, nose + 0.087, W * 0.944, 0.069],
      [front - archR - 0.04, low + 0.047, belt - 0.095, W * 0.974, 0.066],
    ];
    shell(frontDeck, C.body);
    const hoodStations = [
      [fascia + 0.16, nose + 0.035, W * 0.866],
      [front - 0.463, belt - 0.113, W * 0.943],
      [front - 0.214, belt - 0.055, W * 0.978],
      [A, belt, W * 0.983],
      [A + 0.046, belt - 0.013, W * 0.935],
    ];
    loft(
      hoodStations.map(([x, h, w]) => [
        [x, h - 0.109, -w * 0.898],
        [x, h - 0.109, w * 0.898],
        [x, h - 0.058, w],
        [x, h + 0.012, w * 0.862],
        [x, h - 0.006, w * 0.624],
        [x, h + 0.009, 0],
        [x, h - 0.006, -w * 0.624],
        [x, h + 0.012, -w * 0.862],
        [x, h - 0.058, -w],
      ]),
      C.body,
    );
    for (const s of sides) {
      const z = s * W;
      rod([fascia + 0.192, nose + 0.043, z * 0.46], [front - 0.204, belt - 0.041, z * 0.527], 0.008, C.accent, 4);
      rod([front - 0.204, belt - 0.041, z * 0.527], [A, belt + 0.001, z * 0.659], 0.008, C.accent, 4);
      if (coupe || sport) {
        for (let i = 0; i < 3; i++) {
          const a = front - 0.035 + i * 0.061;
          block(
            0.03,
            0.014,
            0.191,
            a,
            mix(belt - 0.033, belt + 0.009, (a - front + 0.035) / 0.25),
            z * 0.693,
            C.frame,
            0.125,
            -s * 0.28,
          );
        }
      }
    }
    for (const x of [front, back])
      for (const s of sides) {
        const z = W * s;
        const dx = archR + 0.026,
          f = x === front,
          top = belt + (f ? -0.026 : 0.017);
        const l = f ? fascia + 0.171 : edge,
          end = f ? -edge : endX - 0.088;
        const pts = [
          [l, sill],
          [l, f ? nose + 0.034 : top - 0.04],
          [x - 0.24, top - 0.014],
          [x + 0.14, top + 0.002],
          [end, f ? belt - 0.018 : top - 0.057],
          [end, sill],
          [x + dx, sill],
        ];
        for (let i = 0; i <= 18; i++) pts.push([x + dx * Math.cos((i * PI) / 18), r + archR * Math.sin((i * PI) / 18)]);
        pts.push([x - dx, sill]);
        poly(pts, 0.092, z - s * 0.063, C.body, 0.014);
        arch(x, r, archR - 0.016, s * (W - 0.01), offroad ? 0.073 : 0.049, 0.083, rim);
        arch(x, r, archR - 0.01, s * (W - 0.163), 0.026, 0.281, C.rubber);
        block(dx * 0.98, 0.094, 0.12, x + (f ? -1 : 1) * (dx + 0.16), sill - 0.026, z * 0.918, strip);
      }
    const grilleCol = ev ? C.body : C.rubber;
    const height = (nose - lip) * (sport ? 0.551 : 0.385),
      center = lip + height * 0.7;
    const lower = (arr, hex, offset = 0) => {
      const pts = arr.map(([a, y]) => [fascia - 0.006 - offset, y, a * W]);
      quad(...pts, hex);
    };
    if (sport || ev) {
      lower(
        [
          [-0.452, low + 0.058],
          [0.452, low + 0.058],
          [0.36, low + 0.076 + height],
          [-0.36, low + 0.076 + height],
        ],
        C.rubber,
        0.003,
      );
      for (let j = -5; j <= 5; j++)
        block(0.024, height * 0.835, 0.013, fascia - 0.013, low + 0.068 + height * 0.47, j * 0.065, C.frame);
    } else {
      const grille = p.accessories === 'Chrome grille' ? C.rim : C.trim;
      block(0.026, height + 0.05, 0.925, fascia - 0.006, nose - height * 0.55 - 0.074, 0, grille);
      block(0.023, height, 0.883, fascia - 0.023, nose - height * 0.55 - 0.074, 0, grilleCol);
      for (let j = 0; j < (tall ? 5 : 3); j++)
        block(0.025, 0.015, 0.87, fascia - 0.032, nose - 0.119 - (height * j) / (tall ? 5 : 3), 0, grille);
      block(0.024, 0.104, 1.104, fascia - 0.014, lip + 0.097, 0, C.frame);
    }
    for (const s of sides) {
      const z = W * s;
      const a = fascia - 0.017,
        b = fascia + 0.077;
      const u = low + 0.066,
        v = u + (tall ? 0.237 : coupe ? 0.178 : 0.141);
      const inset = [
        [a, u, z * 0.51],
        [b, u, z * 0.899],
        [b, v, z * 0.867],
        [a, v - 0.014, z * 0.439],
      ];
      quad(...inset, C.rubber);
      for (let i = 0; i < 3; i++)
        rod(
          [a - 0.008, mix(u, v, 0.2 + i * 0.26), z * 0.51],
          [b - 0.006, mix(u, v, 0.2 + i * 0.26), z * 0.865],
          0.009,
          C.steel,
          4,
        );
      if (!p.popUpLights) {
        const h = nose - (coupe ? 0.045 : 0.134);
        const a1 = [fascia - 0.019, h, z * 0.451],
          b1 = [fascia + 0.059, h + 0.029, z * 0.907];
        const a2 = [fascia + 0.042, nose + 0.031, z * 0.552],
          b2 = [fascia + (coupe ? 0.356 : 0.219), nose + 0.118, z * 0.943];
        quad(a1, b1, b2, a2, C.frame);
        const e = ([x, y, z]) => [x - 0.015, y + 0.008, z];
        quad(e(lerp(a1, a2, 0.16)), e(lerp(b1, b2, 0.16)), e(lerp(b1, b2, 0.67)), e(lerp(a1, a2, 0.51)), C.lamp);
        rod(e(a1), e(b1), 0.018, C.lamp);
        rod(e(b1), e(b2), 0.015, C.lamp);
        rod(b1, [b1[0] + 0.077, b1[1] + 0.009, z * 0.946], 0.021, C.amber);
      }
    }
    shell(
      [
        [fascia - 0.061, low - 0.019, low + 0.023, W * 0.73],
        [fascia + 0.123, low - 0.026, low + 0.028, W * 0.963],
        [fascia + 0.437, low - 0.008, low + 0.025, W * 0.974],
      ],
      strip,
    );
    cyl(0.055, 0.029, fascia - 0.044, nose - 0.087, 0, C.rim, 'x', 8);
    cyl(0.032, 0.032, fascia - 0.047, nose - 0.087, 0, C.frame, 'x', 6);
    plate(fascia - 0.051, sport ? center : lip + 0.121);
    // Door sections taper at both the rocker and the belt line.
    const doorSkin = (startX, endX, s, first = true) => {
      const z = W * s,
        v = belt - 0.009;
      loft(
        [startX + 0.009, endX - 0.009].map((x) => [
          [x, sill, z * 0.905],
          [x, sill, z * 0.944],
          [x, sill + 0.143, z * 0.964],
          [x, v - 0.157, z],
          [x, v - 0.045, z * 0.988],
          [x, v, s * baseZ],
          [x, v - 0.021, z * 0.9],
        ]),
        C.body,
      );
      rod([startX, sill, z * 0.948], [startX, v - 0.116, z * 1.003], 0.009, C.frame, 4);
      rod([startX, v - 0.12, z * 1.002], [startX, v, z * 0.944], 0.008, C.frame, 4);
      block(endX - startX, 0.022, 0.02, (startX + endX) / 2, v - 0.134, z * 0.998, C.body);
      const handle = endX - 0.148;
      if (first || !coupe) {
        block(0.156, 0.039, 0.026, handle, v - 0.091, z * 0.998, C.frame);
        block(0.13, 0.024, 0.029, handle, v - 0.086, z * 1.005, coupe ? C.body : C.trim);
      }
      if (first) {
        rod([A + 0.211, belt - 0.019, z * 0.94], [A + 0.171, belt + 0.061, z * 1.09], 0.026, C.frame);
        oval(0.126, 0.056, 0.098, A + 0.164, belt + 0.081, z * 1.096, C.frame, 10);
        oval(0.12, 0.047, 0.091, A + 0.153, belt + 0.094, z * 1.096, C.body, 10);
        oval(0.019, 0.031, 0.071, A + 0.26, belt + 0.083, z * 1.096, C.trim, 8);
      }
    };
    for (const s of sides) {
      const z = W * s;
      select('floor');
      block(edge * 2 + 0.017, 0.086, 0.108, 0, low + 0.065, z * 0.93, C.body);
      block(edge * 2 + 0.071, 0.046, 0.155, 0, low + 0.02, z * 0.958, strip);
      const x1 = coupe ? 0.638 : midPillar;
      joint(s === 1 ? 'door' : 'doorRight', [-edge, sill, z * 0.96]);
      doorSkin(-edge, x1, s);
      if (!convertible) {
        const a = [A, belt, s * baseZ],
          b = [x1, belt, s * baseZ],
          d = [D, head, s * roofZ],
          c = [x1 - 0.046, head, s * roofZ];
        pane(a, b, c, d, 0.028);
        rod(a, b, 0.024, C.trim, 5);
      }
      if (!coupe) {
        joint(s === 1 ? 'rearDoor' : 'rearDoorRight', [x1, sill, z * 0.96]);
        doorSkin(x1, edge, s, false);
        const last = Math.min(B - 0.052, F + 0.09);
        pane(
          [x1 + 0.035, belt, s * baseZ],
          [B, belt, s * baseZ],
          [F - 0.061, head, s * roofZ],
          [x1 + 0.008, head, s * roofZ],
          0.031,
        );
        rod([x1 + 0.034, belt, s * baseZ], [B, belt, s * baseZ], 0.022, C.trim);
        if (tall) rod([last - 0.368, belt, s * baseZ], [F - 0.337, head, s * roofZ], 0.044, C.frame);
      } else {
        select('floor');
        doorSkin(x1, edge, s, false);
        poly(
          [
            [0.456, sill + 0.021],
            [edge, sill + 0.126],
            [edge, belt - 0.208],
            [0.606, belt - 0.221],
            [0.692, belt - 0.353],
          ],
          0.031,
          z * 0.992,
          C.frame,
          0.017,
        );
      }
      letters(
        coupe ? 'V8' : ev ? 'EV' : tall ? '4X4' : 'GT',
        -edge - 0.174,
        belt - 0.149,
        z * 1.005,
        0.045,
        C.rim,
        'side',
        s,
      );
    }
    joint('roof');
    pane([A, belt, -baseZ], [A, belt, baseZ], [D, head, roofZ], [D, head, -roofZ], 0.042);
    for (const s of sides) {
      rod([A, belt, s * (baseZ + 0.022)], [D, roofEdge, s * (roofZ + 0.026)], 0.044, C.body);
      rod([A + 0.04, belt + 0.018, s * baseZ * 0.845], [A + 0.075, belt + 0.05, s * baseZ * 0.09], 0.013, C.rubber);
    }
    if (!convertible) {
      for (const s of sides) {
        rod([D, roofEdge, s * roofZ], [F, roofEdge, s * roofZ], 0.047, C.body, 8);
        const endZ = baseZ * s,
          tZ = roofZ * s;
        const a = [B, belt, endZ],
          b = [F, head, tZ];
        const c = [F + 0.066, head, tZ * 0.956],
          d = [B + 0.121, belt, endZ * 0.963];
        quad(a, b, c, d, C.body);
        rod(a, b, 0.038, C.body);
        if (coupe) {
          faces([[0.613, head, tZ], [0.622, belt, endZ], a], C.frame);
          rod([0.622, belt, endZ], a, 0.023, C.body);
        }
      }
      const crown = (a, b) =>
        shell(
          [
            [a, head, roofEdge + 0.026, roofZ],
            [mix(a, b, 0.39), head, H, roofZ + 0.015],
            [b, head, roofEdge + 0.029, roofZ],
          ],
          C.body,
        );
      if (sunroof) {
        crown(D - 0.02, D + 0.124);
        crown(F - 0.246, F + 0.026);
        for (const s of sides) block(F - D - 0.16, 0.053, 0.153, (F + D) / 2 - 0.036, roofEdge, s * (roofZ - 0.063), C.body);
      } else crown(D - 0.021, F + 0.045);
    }
    select('floor');
    shell(
      [
        [back + 0.34, sill, belt - 0.103, W * 0.972, 0.087],
        [endX - 0.181, low + 0.036, belt - 0.051, W * 0.963, 0.061],
        [L, low + 0.069, belt - 0.079, W * 0.847, 0.099],
      ],
      C.body,
    );
    block(0.25, 0.1, 1.75 * W, L - 0.133, low + 0.067, 0, C.frame);
    if (!ev)
      for (const s of sides) {
        cyl(0.061, 0.171, L - 0.038, low + 0.09, s * W * 0.688, C.rim, 'x');
        cyl(0.047, 0.18, L - 0.036, low + 0.09, s * W * 0.688, C.rubber, 'x');
      }
    if (hatch) joint(hatch, [F, head, 0]);
    if (!convertible) {
      const w = baseZ * 0.967,
        t = roofZ * 0.958;
      pane([B + 0.082, belt, -w], [B + 0.082, belt, w], [F + 0.029, head, t], [F + 0.029, head, -t], 0.034);
      for (let i = 1; i <= 9; i++) {
        const f = i / 10,
          y = mix(belt, head, f),
          x = mix(B + 0.082, F + 0.029, f),
          z = mix(w, t, f) * 0.949;
        rod([x, y, -z], [x, y, z], 0.0026, 0xbe733f, 4);
      }
    }
    if (!hatch) joint('trunk', [B, belt, 0]);
    shell(
      [
        [B - 0.051, belt - 0.093, belt + 0.012, W * 0.943],
        [endX - 0.13, belt - 0.129, belt + 0.037, W * 0.969],
        [L + 0.01, belt - 0.246, belt - 0.016, W * 0.825],
      ],
      C.body,
    );
    for (const s of sides) {
      block(0.051, 0.118, W * 0.55, L - 0.01, belt - 0.158, s * W * 0.572, C.frame, 0, s * 0.13);
      block(0.055, 0.072, W * 0.498, L + 0.008, belt - 0.144, s * W * 0.572, C.tail, 0, s * 0.13);
    }
    cyl(0.058, 0.037, L + 0.017, belt - 0.119, 0, C.rim, 'x', 7);
    plate(L + 0.026, belt - 0.31, 1);
    select();
    return { sill, low, roofZ, head, edge };
  };
  const track = p.aeroPackage.startsWith('Track');
  const topless = p.roofState === 'Open cockpit';
  automobile({
    L: 2.385,
    W: 1.056,
    H: 1.207,
    r: 0.352,
    ax: 1.455,
    belt: 0.739,
    A: -1.083,
    B: 1.558,
    D: -0.322,
    F: 0.748,
    mode: 'alloy',
    coupe: true,
    convertible: topless,
    sunroof: p.roofState === 'Glass canopy',
    sport: true,
  });
  if (p.roofState === 'Glass canopy') {
    joint('roof');
    loft(
      [
        [
          [-0.5, 1.12, -0.66],
          [-0.245, 1.188, -0.77],
          [0.578, 1.188, -0.77],
          [0.765, 1.115, -0.64],
        ],
        [
          [-0.5, 1.12, 0.66],
          [-0.245, 1.188, 0.77],
          [0.578, 1.188, 0.77],
          [0.765, 1.115, 0.64],
        ],
      ],
      C.glass,
      true,
      true,
    );
  }
  if (topless) {
    shell(
      [
        [0.309, 0.696, 0.829, 0.804],
        [1.098, 0.726, 0.862, 0.952],
        [1.584, 0.725, 0.84, 0.994],
      ],
      C.body,
    );
    for (const s of sides) ring(0.199, 0.032, 0.509, 0.897, s * 0.528, C.rim, 'x', 14, 6, PI);
  }
  for (const s of sides) {
    poly(
      [
        [0.147, 0.284],
        [0.651, 0.351],
        [1.194, 0.546],
        [1.112, 0.609],
        [0.526, 0.456],
        [0.081, 0.374],
      ],
      0.041,
      s * 1.064,
      C.frame,
      0.016,
    );
    block(1.618, 0.039, 0.13, -0.049, 0.111, s * 1.02, C.frame);
    rod([-2.436, 0.318, s * 0.514], [-2.436, 0.334, s * 0.966], 0.021, C.lamp, 6);
  }
  joint('headlights', [-2.014, 0.668, 0]);
  if (p.popUpLights)
    for (const s of sides) {
      block(0.294, 0.104, 0.344, -2.13, 0.596, s * 0.704, C.body, 0.216);
      block(0.034, 0.071, 0.304, -2.283, 0.568, s * 0.704, C.lamp);
    }
  select();
  if (track) {
    for (const s of sides)
      poly([[-2.418, 0.094], [-2.203, 0.095], [-1.941, 0.203], [-1.975, 0.242], [-2.393, 0.142]], 0.127, s * 0.929, C.frame, 0.012);
    for (let i = -3; i <= 3; i++) block(0.351, 0.1, 0.031, 2.294, 0.143, i * 0.184, C.frame, 0.139);
  }
  block(0.041, 0.032, 1.718, 2.367, 0.668, 0, C.tail);
  joint('spoiler', [2.125, 0.762, 0]);
  for (const s of sides) {
    poly([[2.026, 0.675], [2.189, track ? 0.985 : 0.837], [2.262, track ? 0.985 : 0.837], [2.169, 0.675]], 0.063, s * 0.594, C.frame);
    if (track) poly([[2.004, 0.943], [2.331, 0.962], [2.371, 1.096], [2.03, 1.07]], 0.039, s * 1.002, C.frame, 0.008);
  }
  block(0.279, 0.055, track ? 2.034 : 1.604, 2.168, track ? 1.006 : 0.848, 0, track ? C.frame : C.body, 0.091);
  select();

  const zoneByHex = new Map(Object.entries(C).map(([k, v]) => [v, k]));
  const usedColors = new Set([...parts, ...glassParts].map((item) => item.c));
  g.userData.activeZones = ZONE_KEYS.filter((k) => usedColors.has(C[k]));
  const state = Object.fromEntries(Object.entries(rig).map(([k, v]) => [k, v.default ?? 0]));
  const pose = (values = {}) => {
    for (const [key, s] of Object.entries(rig)) {
      const j = joints.get(key);
      if (!j) continue;
      const [a, b] = s.range;
      const value = THREE.MathUtils.clamp(values[key] ?? state[key], Math.min(a, b), Math.max(a, b));
      state[key] = value;
      if (s.motion === 'slide') j.group.position[s.axis] = j.rest[s.axis] + value;
      else j.group.rotation[s.axis] = (value * PI) / 180;
    }
    for (const update of links) update(state);
    return g;
  };
  pose(initialPose);
  g.userData.pose = state;
  if (p.mergeForProduction) {
    // Bake the entire joint hierarchy before collapsing to a draw per material.
    g.updateMatrixWorld(true);
    const transform = new THREE.Matrix4();
    for (const item of [...parts, ...glassParts]) {
      const j = joints.get(item.joint);
      if (j) {
        transform.makeTranslation(-j.origin.x, -j.origin.y, -j.origin.z).premultiply(j.group.matrixWorld);
        item.g.applyMatrix4(transform);
      }
    }
    g.clear();
    const solid = finish(parts, MAT, 'solid', true);
    if (solid) g.add(solid);
    const glass = finish(glassParts, GLASS_MAT, 'glass', true);
    if (glass) g.add(glass);
  } else {
    const assemble = (list, mat, name) => {
      const nodes = finish(list, mat, name, false);
      if (!nodes) return;
      g.add(nodes);
      [...nodes.children].forEach((mesh, i) => {
        const j = joints.get(list[i].joint);
        mesh.userData.zone = zoneByHex.get(list[i].c);
        if (j) {
          mesh.geometry.translate(-j.origin.x, -j.origin.y, -j.origin.z);
          j.group.add(mesh);
        }
      });
    };
    assemble(parts, MAT, 'solid');
    assemble(glassParts, GLASS_MAT, 'glass');
    g.pose = pose;
  }
  return g;
}

export default createAsset;
