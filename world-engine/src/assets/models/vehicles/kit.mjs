/*
 * What the vehicles of this folder are built with: the workshop (body panels, glass, wheels, seats, lettering), the
 * settings, liveries and lamps they share, and the joints that open, steer, lift and roll.
 *
 * A vehicle points to -x, stands on y = 0 (a boat's waterline is at y = 0) and is as large as the real thing, in metres.
 * Its parts are made where they sit on the whole vehicle. `pin` starts a joint, and what is added from then on hangs on
 * it, until `use` names another (or none). Merged, a vehicle is one mesh, or two with its glass; taken apart, each part
 * is a mesh of its own under the joint it belongs to, and setPose moves the joints.
 *
 * LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PI = Math.PI, TAU = PI * 2;
export const { sin, cos } = Math;
export const vec = (a) => new THREE.Vector3(...a);
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const blend = (a, b, t) => a + (b - a) * t;
export const between = (x, a = 0, b = 1) => Math.min(1, Math.max(0, (x - a) / (b - a)));
export const ease = (x) => { const t = between(x); return t * t * (3 - 2 * t); };
export const power = (x, k) => Math.sign(x) * Math.abs(x) ** k;
export const bell = (x, w) => Math.exp(-((x / w) ** 2));
/** how high a circle of radius 1 is at x */
export const dome = (x) => Math.sqrt(Math.max(0, 1 - x * x));
/** n + 1 numbers from one to the other */
export const line = (n, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, i) => blend(from, to, i / n));
export const shade = (c, f) => new THREE.Color(c).multiplyScalar(f).getHex();
export const surface = (xyz) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); return g; };

/* ------------------------------------------------------------------ settings, liveries and lamps */
const ZONES = { paint: 'Body', lamp: 'Lights', tail: 'Tail lights' };
const zoneName = (k) => ZONES[k] ?? k[0].toUpperCase() + k.slice(1);
export const smooth = (on) => ({ type: 'toggle', label: 'Smooth surfaces', default: on, affects: 'geometry', describe: 'Blend vertex normals across curves while retaining panel creases.' });
/** the settings of a model: how it is put together, its livery, what is its own, and a colour for each of its zones */
export const settings = (COLORWAYS, own) => ({
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for production', affects: 'geometry', describe: 'Combine solid and glazed parts into one draw call per material. Turn off to select or animate parts.' },
  colorway: { type: 'choice', default: 'default', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Coordinated materials. Explicit paint overrides take priority.' },
  ...own,
  detail: { type: 'choice', default: 'high', options: ['high', 'medium', 'low', 'far'], label: 'Mesh detail', affects: 'geometry', describe: 'Fewer stations on curved surfaces, then fewer small parts: for a phone, or for a vehicle that is far off.' },
  lights: { type: 'choice', default: 'At night', options: ['At night', 'On', 'Off'], label: 'Lights', affects: 'colors', describe: 'When its lamps are lit.' },
  ...Object.fromEntries(Object.entries(COLORWAYS.default).map(([k, v]) => [k, { type: 'color', default: v, label: zoneName(k), affects: 'colors', describe: `${zoneName(k)} vertex albedo in sRGB.` }])),
});
/** a vehicle's own paint, and the liveries the whole fleet can wear */
export const liveries = (BASE) => ({
  default: { ...BASE },
  'Showroom Platinum': { ...BASE, paint: '#c7d1da', accent: '#313e4c', trim: '#0c1523', metal: '#e1eaf0', rubber: '#12151a', glass: '#446986', interior: '#f9f6ed' },
  'Site-Work Heavy': { ...BASE, paint: '#ffae04', accent: '#ea5a17', trim: '#2c3136', metal: '#a3acb2', rubber: '#20242b', glass: '#44677a', interior: '#463e39' },
  'Overland Expedition': { ...BASE, paint: '#738261', accent: '#dbc49c', trim: '#222b2b', metal: '#8f9894', rubber: '#262421', glass: '#466470', interior: '#af7b4a' },
  'Nautical Leisure & Speed': { ...BASE, paint: '#06cbbd', accent: '#fc3468', trim: '#102c50', metal: '#dce4ea', rubber: '#131a23', glass: '#245776', interior: '#bd8254' },
  'Heritage Racing': { ...BASE, paint: '#ba1f26', accent: '#f3d696', trim: '#121c24', metal: '#ccd1d4', glass: '#405875', interior: '#8b4928' },
  'Signal Blue': { ...BASE, paint: '#2465ce', accent: '#f9f9f8', trim: '#132035', metal: '#c2c9d3', glass: '#5086a1', interior: '#212e3c' },
});
export const night = {
  lamp: { color: '#ffedc2', intensity: 1.55, distance: 8, describe: 'Warm running lights' },
  tail: { color: '#ff2614', intensity: 1.3, distance: 3, describe: 'Red position lights' },
  glass: { color: '#ffb451', intensity: 0.45, distance: 3, describe: 'Cabin lighting' },
};
export const showNight = {
  lamp: { color: '#eeffff', intensity: 1.3, distance: 8, describe: 'Architectural downlights' },
  accent: { color: '#ff6924', intensity: 0.47, distance: 5, describe: 'Wayfinding strips' },
};

/**
 * The joints of what goes about on wheels. A rig says what moves a joint while the vehicle is under way (`driver`, see
 * motion/drivers.ts): `roll` the way it goes, in metres; `steer` the bend it takes; `rotor` its engine; `trail` shows
 * what it throws up behind it.
 */
export const rolling = { roll: { axis: 'z', range: [0, 10], describe: 'Roll along on its wheels', motion: 'slide', driver: 'roll' } };
/** spray, wake and smoke: there only while the vehicle is under way */
const TRAIL = /^(spray|wake|smoke|grain)/;

const hexOf = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v & 0xffffff;
  if (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v)) return parseInt(v.replace('#', ''), 16);
  return null;
};
/** the colour of each zone, no two of them quite the same, so that a part's colour tells its zone */
function zonesFor(COLORWAYS, name, o) {
  const cw = COLORWAYS[name] || COLORWAYS.default, used = new Set(), out = {};
  for (const [k, base] of Object.entries(COLORWAYS.default)) {
    let hex = (hexOf(o[k]) ?? hexOf(cw[k]) ?? hexOf(base)) & 0xffffff;
    while (used.has(hex)) hex = (hex + 1) & 0xffffff;
    used.add(hex); out[k] = hex;
  }
  return out;
}

/* ------------------------------------------------------------------ materials and meshes */
// what each point gives off in the dark: 1 lamps, 2 tail lights, 3 cabin windows, 4 signs; 5 more and it is always lit
const GLOW = { lamp: 1, tail: 2, glass: 3, accent: 4 }, dark = { value: 0 };
export const setNight = (k) => { dark.value = k; };
const light = ({ color, intensity }) => `vec3(${new THREE.Color(color).multiplyScalar(intensity).toArray().map((v) => v.toFixed(3))})`;
function lamps(s) {
  s.uniforms.uDark = dark;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark; varying float vGlow;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { float k = floor(vGlow + 0.5), on = step(4.5, k); k -= 5.0 * on;
      totalEmissiveRadiance += (k < 0.5 ? vec3(0.0) : k < 1.5 ? ${light(night.lamp)} : k < 2.5 ? ${light(night.tail)} : k < 3.5 ? ${light(night.glass)} : ${light(showNight.accent)}) * max(on, uDark); }`);
}
const paint = (o) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }); m.onBeforeCompile = lamps; m.customProgramCacheKey = () => 'vehicle'; return m; };
const glazing = (o) => paint({ transparent: true, depthWrite: false, forceSinglePass: true, ...o });
const MAT = paint({ flatShading: true, roughness: 0.85, metalness: 0 }), ENAMEL = paint({ roughness: 0.34, metalness: 0.13 });
const GLASS = glazing({ flatShading: true, roughness: 0.1, metalness: 0.8, opacity: 0.6 }), TINT = glazing({ roughness: 0.19, metalness: 0.34, opacity: 0.8 });

function prep(geo, hex, soft, glow) {
  // The normals are worked out while a panel still has its shared grid; taken apart into triangles, it keeps them.
  if (soft && !geo.attributes.normal) geo.computeVertexNormals();
  if (geo.index) geo = geo.toNonIndexed();
  geo.deleteAttribute('uv');
  if (!soft) geo.deleteAttribute('normal');
  const c = new THREE.Color(hex), n = geo.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < col.length; i += 3) c.toArray(col, i);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  return geo;
}
function meshOf(geo, material, name) {
  if (material.flatShading) geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.name = name; m.castShadow = m.receiveShadow = true;
  return m;
}
/** one mesh of all these parts, or a group with a mesh for each */
function finish(list, material, name, merge, glowOf) {
  if (!list.length) return null;
  const geos = list.map((p) => prep(p.g, p.c, !material.flatShading, glowOf(p.c)));
  if (merge) return meshOf(mergeGeometries(geos), material, name);
  const g = new THREE.Group(); g.name = name;
  geos.forEach((geo, i) => g.add(meshOf(geo, material, `${name}_part_${i + 1}`)));
  return g;
}
/** too small to be seen at this detail: a bolt, a wire, a strip of trim */
function slight(geo, least) {
  geo.computeBoundingBox();
  const s = geo.boundingBox.getSize(new THREE.Vector3()).toArray().sort((a, b) => b - a);
  return s[0] < least || s[1] < least * 0.16;
}

/* ------------------------------------------------------------------ joints */
/**
 * Moves the joints of a vehicle that was built in parts. A pose names some of them, in degrees, or metres for what
 * slides; a joint that follows another (both front wheels follow the steering) may turn on another axis, or further.
 */
export const poser = (rig) => function setPose(asset, pose = {}) {
  if (asset.userData.merged) return;
  const aimed = [];
  const visit = (part) => {
    const j = part.userData.joint;
    if (!j) return;
    const value = pose[j.drive];
    if (Number.isFinite(value)) {
      if (TRAIL.test(part.name)) part.visible = value > 0;
      const spec = rig[j.drive], t = value * j.ratio, axis = j.axis || spec?.axis || 'y', motion = j.motion || spec?.motion;
      if (motion === 'slide') {
        part.position.fromArray(j.home);
        if (j.direction) part.position.addScaledVector(vec(j.direction), t); else part.position[axis] += t;
      } else if (motion === 'shutter') {
        const travel = Math.min(t, j.clearance);
        part.position.fromArray(j.home); part.position.y += travel; part.position.x -= t - travel;
        part.rotation.z = (Math.min(1, (t - travel) * 9) * PI) / 2;
      } else if (motion === 'belt') {
        const { length, radius, start, center } = j.belt, loop = 2 * length + TAU * radius;
        let u = (((start + (t * radius * PI) / 180) % loop) + loop) % loop;
        const half = u >= loop / 2; if (half) u -= loop / 2;
        const a = Math.max(0, u - length) / radius, k = half ? -1 : 1;
        part.position.set(center[0] + k * (Math.min(u, length) - length / 2 + sin(a) * radius), center[1] + k * cos(a) * radius, center[2]);
        part.rotation.z = -a - (half ? PI : 0) + j.belt.offset;
      } else part.rotation[axis] = THREE.MathUtils.degToRad(t);
    }
    if (j.lookAt) aimed.push(part);
    part.children.forEach(visit);
  };
  asset.children.forEach(visit);
  // the barrel and the ram of a hydraulic cylinder each point at the other's end
  for (const part of aimed) {
    const j = part.userData.joint, dir = part.parent.worldToLocal(asset.getObjectByName(j.lookAt).getWorldPosition(new THREE.Vector3())).sub(part.position).normalize();
    part.quaternion.setFromUnitVectors(vec(j.rest), dir);
  }
};

/* ------------------------------------------------------------------ lettering */
// single strokes on a grid 4 wide and 6 high: pairs of digits are points, a space lifts the pen
const LETTERS = {
  0: '0600404606', 1: '032026 0646', 2: '004043030646', 3: '00404606 0343', 4: '000343 4046', 5: '400003434606', 6: '400006464303', 7: '004016', 8: '0006464000 0343', 9: '4640000343',
  A: '060110304146 0343', B: '0600304142330344453606', C: '40000646', D: '06003041453606', E: '40000646 0333', F: '400006 0333', G: '400006464323', H: '0006 4046 0343', I: '0040 2026 0646',
  J: '004045361605', K: '0006 400346', L: '000646', M: '0600234046', N: '06004640', O: '0006464000', P: '0600404303', Q: '000636454000 2446', R: '0600404303 2346', S: '400003434606',
  T: '0040 2026', U: '00054640', V: '002640', W: '0006234640', X: '0046 0640', Y: '002340 2326', Z: '00400646', '-': '0343',
};

/* ------------------------------------------------------------------ the workshop */
/** starts a vehicle: its settings `p`, its colours `C` and the tools that add parts to it; `done()` puts it together */
export function bench({ id, COLORWAYS, params, rig, signs = false }, user = {}) {
  const p = {};
  for (const [k, field] of Object.entries(params)) {
    const v = user[k] ?? field.default;
    p[k] = field.type === 'range' ? (Number.isFinite(+v) ? Math.max(field.min, Math.min(+v, field.max)) : field.default) : field.type === 'choice' ? (field.options.includes(v) ? v : field.default) : v;
  }
  // (only a colour the user sets goes before the livery's)
  const C = zonesFor(COLORWAYS, p.colorway, user), g = new THREE.Group(), lite = p.detail !== 'high', afar = p.detail === 'far', few = (n, most) => (afar ? Math.min(n, most) : n);
  g.name = id; g.userData = { zones: C, merged: !!p.mergeForProduction, smooth: !!p.smoothShading, setNight };
  const parts = [], glassParts = [], joints = new Map();
  let bone = '', wheels = 0;

  /* joints */
  const at = () => bone, use = (name = '') => { bone = name; };
  const pin = (name, x = 0, y = 0, z = 0, parent = '', options = {}) => { joints.set(name, { origin: [x, y, z], parent, drive: name, ratio: 1, ...options }); use(name); };
  /** what `make` adds turns about (x, y, z) as the vehicle rolls along on a wheel of radius r (a spare wheel does not) */
  const roll = (x, y, z, r, make) => {
    const last = bone;
    if (rig.roll && Math.abs(y - r) < 0.04) pin('wheel' + ++wheels, x, y, z, last, { drive: 'roll', axis: 'z', motion: 'rotate', ratio: 180 / (PI * r) });
    make(last); use(last);
  };

  /* shapes */
  const add = (geo, c, clear = false) => { (clear ? glassParts : parts).push({ g: geo, c, bone }); };
  const block = (w, h, d, x, y, z, c, rz = 0, ry = 0, rx = 0) => add(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), c);
  const cyl = (r, h, x, y, z, c, axis = 'y', n = 12, top = r) => {
    const geo = new THREE.CylinderGeometry(top, r, h, few(n, 8));
    if (axis === 'z') geo.rotateX(PI / 2); if (axis === 'x') geo.rotateZ(PI / 2);
    add(geo.translate(x, y, z), c);
  };
  const rod = (a, b, r, c, n = 6) => {
    const u = vec(a), v = vec(b), length = u.distanceTo(v);
    if (length < 1e-5) return;
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().sub(u).normalize());
    add(new THREE.CylinderGeometry(r, r, length, few(n, 3)).applyMatrix4(new THREE.Matrix4().compose(u.lerp(v, 0.5), turn, new THREE.Vector3(1, 1, 1))), c);
  };
  const tube = (path, r, c, n = 5, segments = path.length * 2) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(vec)), few(segments, 8), r, few(n, 3), false), c);
  /** a side view, as thick as `depth` */
  const profile = (pts, depth, z, c, bevel = 0) => add(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), {
    depth: depth - 2 * bevel, steps: 1, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 8,
  }).translate(0, 0, z - depth / 2 + bevel), c);
  const ring = (r, t, x, y, z, c, axis = 'z', n = 20, sides = 5) => {
    const geo = new THREE.TorusGeometry(r, t, few(sides, 3), few(n, 12));
    if (axis === 'y') geo.rotateX(PI / 2); if (axis === 'x') geo.rotateY(PI / 2);
    add(geo.translate(x, y, z), c);
  };
  const oval = (w, h, d, x, y, z, c, k = 0) => add(new THREE.IcosahedronGeometry(1, k).scale(w / 2, h / 2, d / 2).translate(x, y, z), c);
  const lens = (x, y, z, w, h, d, c, clear = false, angle = 0) => add(new THREE.SphereGeometry(1, few(lite ? 12 : 20, 8), few(lite ? 7 : 10, 4)).scale(w, h, d).rotateZ(angle).translate(x, y, z), c, clear);
  const quad = (a, b, e, d, c, clear = false) => add(surface([...a, ...b, ...e, ...a, ...e, ...d]), c, clear);
  /** a skin over rings of points, each as many as the last (neighbours share their edge exactly, so no seam opens) */
  function loft(rings, c, cap = true, clear = false) {
    const xyz = [], n = rings[0].length;
    rings.slice(1).forEach((next, i) => {
      const prev = rings[i];
      for (let j = 0; j < n; j++) { const k = (j + 1) % n; xyz.push(...prev[j], ...next[j], ...next[k], ...prev[j], ...next[k], ...prev[k]); }
    });
    if (cap) { const a = rings[0], b = rings[rings.length - 1]; for (let j = 1; j < n - 1; j++) xyz.push(...a[0], ...a[j], ...a[j + 1], ...b[0], ...b[j + 1], ...b[j]); }
    add(surface(xyz), c, clear);
  }
  /** a body along x, given at stations [x, bottom, top, half width, how far its edges are rounded] */
  const shell = (spec, c, center = 0) => loft(spec.map(([x, y1, y2, w, t = 0.06]) => [
    [x, y1, center - w * 0.92], [x, y1, center + w * 0.92], [x, y1 + t, center + w], [x, y2 - t, center + w],
    [x, y2, center + w * 0.87], [x, y2, center - w * 0.87], [x, y2 - t, center - w], [x, y1 + t, center - w],
  ]), c);
  const samples = (values) => (lite && values.length > 8 ? values.filter((_, i) => i % (afar ? 4 : 2) === 0 || i === values.length - 1) : values);
  /** a curved panel: `point(u, v)` over a grid of so many columns and rows (or at the given values) */
  function patch(cols, rows, point, c, clear = false) {
    const us = samples(typeof cols === 'number' ? line(cols) : cols), vs = samples(typeof rows === 'number' ? line(rows) : rows), pos = [], tri = [], ny = vs.length;
    for (let i = 0; i < us.length; i++) for (let j = 0; j < ny; j++) {
      pos.push(...point(us[i], vs[j]));
      if (i && j) { const q = i * ny + j; tri.push(q - ny - 1, q - 1, q, q - ny - 1, q, q - ny); }
    }
    const geo = surface(pos); geo.setIndex(tri); geo.computeVertexNormals();
    add(geo, c, clear);
  }
  /** a rounded tube at stations [x, middle, half height, half width], closed at both ends */
  function pod(stations, c, sides = 20, squareness = 0.83, center = 0, clear = false) {
    const section = ([x, y, r, w], a) => [x, y + r * power(cos(a), squareness), center + w * power(sin(a), squareness)];
    patch(stations, line(sides, 0, TAU), section, c, clear);
    for (const s of [stations[0], stations[stations.length - 1]]) {
      const pos = [];
      for (let i = 0; i < sides; i++) pos.push(s[0], s[1], center, ...section(s, (TAU * i) / sides), ...section(s, (TAU * (i + 1)) / sides));
      add(surface(pos), c, clear);
    }
  }
  /** a tube along `f(t)`, t from a to b */
  const rail = (f, a, b, r, c, n = 18) => tube(line(Math.min(n, 18), a, b).map(f), r, c, lite ? 4 : 6, lite ? Math.max(4, Math.ceil(0.52 * n)) : n);
  /** an arch over a wheel */
  function arch(x, y, z, r, t, d, c) {
    const pts = [], on = (k, i) => pts.push([x + k * cos((i * PI) / 14), y + k * sin((i * PI) / 14)]);
    for (let i = 0; i <= 14; i++) on(r + t, i);
    for (let i = 14; i >= 0; i--) on(r, i);
    profile(pts, d, z, c);
  }

  /* fittings */
  /** a pane between four corners, in its frame, with heating wires if it is a rear window */
  function glass(a, b, e, d, r = 0.021, frit = C.trim, defrost = false) {
    quad(a, b, e, d, C.glass, true);
    if (r) for (const [u, v] of [[a, b], [b, e], [e, d], [d, a]]) rod(u, v, r, frit, 5);
    if (defrost) for (let i = 1; i < 9; i++) rod(mix(a, d, i / 10), mix(b, e, i / 10), 0.0018, 0xcc6528, 3);
  }
  /** raised lettering */
  function mark(text, x, y, z, h, color, yaw = 0) {
    const co = cos(yaw), si = sin(yaw), t = 0.105 * h;
    for (let k = 0; k < text.length; k++) for (const path of (LETTERS[text[k]] || '').split(' ')) {
      const point = (i) => { const a = (k - (text.length - 1) / 2) * h * 0.98 + (+path[i] - 2) * h * 0.16; return [x + a * co, y + ((3 - path[i + 1]) * h) / 6, z - a * si]; };
      for (let i = 2; i < path.length; i += 2) {
        const a = point(i - 2), b = point(i), dx = (b[0] - a[0]) * co - (b[2] - a[2]) * si, dy = b[1] - a[1];
        block(Math.hypot(dx, dy) + t, 1.25 * t, t, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, color, Math.atan2(dy, dx), yaw);
      }
    }
  }
  /** a number plate */
  function plate(x, y, s = 1) {
    block(0.024, 0.127, 0.44, x, y, 0, C.trim); block(0.012, 0.108, 0.42, x + 0.015 * s, y, 0, 0xf0f3f0);
    block(0.014, 0.109, 0.049, x + 0.019 * s, y, 0.183 * s, 0x1254a3); mark('OT-25', x + 0.024 * s, y, -0.02 * s, 0.065, C.trim, (s * PI) / 2);
  }
  /** mud thrown up the side from x1 to x2 */
  function splatter(x1, x2, y, z, range = 0.23) {
    let seed = 3;
    const rand = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
    for (let i = 0; i < 52; i++) {
      const t = rand() ** 2, u = rand(), r = (0.009 + 0.04 * rand()) * (1 - 0.65 * t), x = x1 + (x2 - x1) * u, v = y + range * t;
      add(surface([x - r, v, z, x + 0.65 * r, v - 0.47 * r, z, x + r, v + r, z]), shade(C.mud, 0.7 + 0.8 * t));
    }
  }
  function seat(x, y, z, width = 0.48, c = C.interior) {
    profile([[x - 0.27, y], [x + 0.22, y], [x + 0.22, y + 0.12], [x - 0.23, y + 0.094]], width, z, c, 0.026);
    profile([[x + 0.105, y + 0.07], [x + 0.21, y + 0.07], [x + 0.31, y + 0.6], [x + 0.19, y + 0.59]], width - 0.027, z, c, 0.036);
    block(0.074, 0.11, 0.17, x + 0.25, y + 0.643, z, C.trim);
    profile([[x + 0.177, y + 0.67], [x + 0.322, y + 0.67], [x + 0.33, y + 0.8], [x + 0.21, y + 0.8]], 0.67 * width, z, c, 0.024);
  }
  /** a steering wheel on its column */
  function steer(x, y, z) {
    rod([x - 0.31, y - 0.15, z], [x, y, z], 0.038, C.trim);
    const last = bone;
    pin('steeringWheel', x, y, z, last, { drive: 'steering', axis: 'x', ratio: -5 });
    ring(0.155, 0.014, x, y, z, C.trim, 'x', 18); cyl(0.051, 0.05, x, y, z, C.trim, 'x', 10);
    block(0.02, 0.021, 0.302, x, y, z, C.metal); block(0.02, 0.14, 0.022, x, y - 0.071, z, C.metal);
    use(last);
  }
  /** a hydraulic cylinder between two joints */
  function piston(name, from, to, base, tip, r = 0.066) {
    const old = bone, heading = (a, b) => vec(b).sub(vec(a)).normalize().toArray();
    pin(name + 'Barrel', ...from, base, { lookAt: name + 'Ram', rest: heading(from, to) });
    rod(from, mix(from, to, 0.628), r, C.paint, 10); rod(mix(from, to, 0.564), mix(from, to, 0.663), 1.11 * r, C.trim, 10); cyl(1.22 * r, 2.58 * r, ...from, C.trim, 'z');
    pin(name + 'Ram', ...to, tip, { lookAt: name + 'Barrel', rest: heading(to, from) });
    rod(to, mix(from, to, 0.228), 0.601 * r, C.metal, 9); cyl(1.17 * r, 2.76 * r, ...to, C.metal, 'z');
    use(old);
  }
  const hoses = (points, count = 3) => { for (let i = 0; i < count; i++) tube(points.map(([x, y, z]) => [x, y, z + 0.042 * i]), 0.017, C.rubber, 5, 2 * points.length); };
  /** red and white warning tape */
  function tape(x, y, z, w, h, n = 7) {
    block(w, h, 0.017, x, y, z, 0xf5eee0);
    const stride = w / n;
    for (let i = 0; i < n; i++) { const a = x - w / 2 + i * stride; profile([[a, y - 0.49 * h], [a + 0.51 * stride, y - 0.49 * h], [a + 0.917 * stride, y + 0.49 * h], [a + 0.4 * stride, y + 0.49 * h]], 0.022, z, C.tail); }
  }
  /** the chainwheel of a bike */
  function sprocket(x, y, z, r) {
    ring(0.923 * r, 0.009, x, y, z, shade(C.metal, 0.497), 'z', 22, 4);
    for (let i = 0; i < 19; i++) { const a = (i * TAU) / 19; block(0.012, 0.009, 0.011, x + r * cos(a), y + r * sin(a), z, C.metal, a); }
    for (let i = 0; i < 5; i++) rod([x, y, z], [x + 0.9 * r * cos((i * TAU) / 5), y + 0.9 * r * sin((i * TAU) / 5), z], 0.007, C.trim, 4);
  }
  /** the drilled brake disc of a bike, with its caliper on `fixed`, the joint that does not turn with the wheel */
  function disc(x, y, z, r, fixed = bone, caliper = C.tail) {
    const shape = new THREE.Shape(), hole = (u, v, R) => shape.holes.push(new THREE.Path().absarc(u, v, R, 0, TAU, true));
    shape.absarc(0, 0, r, 0, TAU, false); hole(0, 0, 0.596 * r);
    for (let i = 0; i < 12; i++) hole(0.811 * r * cos((i * PI) / 6), 0.811 * r * sin((i * PI) / 6), 0.064 * r);
    add(new THREE.ExtrudeGeometry(shape, { depth: 0.005, bevelEnabled: false, curveSegments: 7 }).translate(x, y, z), C.metal);
    for (let i = 0; i < 6; i++) rod([x, y, z], [x + 0.648 * r * cos((i * PI) / 3), y + 0.648 * r * sin((i * PI) / 3), z], 0.058 * r, shade(C.metal, 0.281), 4);
    const last = bone;
    use(fixed); block(0.494 * r, 0.603 * r, 0.379 * r, x + 0.793 * r, y + 0.264 * r, z, caliper, 0.433); use(last);
  }

  /* wheels */
  const lugs = (n, x, y, z, r, w, deep = 0.038, long = 0.17) => { for (let i = 0; i < n; i++) { const a = (i * TAU) / n; block(deep, long * r, 0.94 * w, x + 0.988 * r * cos(a), y + 0.988 * r * sin(a), z, shade(C.rubber, 1.34), a, 0, i % 2 ? 0.11 : -0.11); } };
  /** a wheel of radius r and width w, its face to the side `s`: the design the user picks, or the plain kind `style` */
  const wheel = (x, y, z, r, w, style = 'alloy', s = Math.sign(z)) => roll(x, y, z, r, (fixed) => wheelOf(x, y, z, r, w, style, s, fixed));
  function wheelOf(x, y, z, r, w, style, s, fixed) {
    const offRoad = style === 'offroad', heavy = style === 'truck', design = p.wheels;
    const rim = p.rimSize ? Math.min((design ? 0.801 : 0.76) * r, 0.0127 * p.rimSize) : r * (offRoad ? 0.485 : heavy ? 0.57 : 0.615);
    const n = few(design ? (lite ? 24 : 48) : offRoad ? 22 : 24, 12), side = w / 2, face = z + side * s;
    const section = [[rim, 0.01 - side], [0.92 * r, -side], [r, 0.76 * -side], [r, 0.76 * side], [0.93 * r, side], [rim, side - 0.002], [rim, 0.01 - side]];
    add(new THREE.LatheGeometry(section.map(([a, b]) => new THREE.Vector2(a, b * s)), n).rotateX(PI / 2).translate(x, y, z), C.rubber);
    if (design) return designed(x, y, z, r, w, s, rim, n, face, offRoad, fixed);
    const alloy = style === 'alloy', num = alloy ? 5 : heavy ? 8 : 6;
    cyl(rim, 0.061, x, y, face - 0.046 * s, C.trim, 'z', n); cyl(0.74 * rim, 0.018, x, y, face - 0.014 * s, shade(C.metal, 0.33), 'z', n);
    cyl(0.5 * rim, 0.019, x, y, face - 0.011 * s, C.trim, 'z', 16); ring(0.98 * rim, 0.011, x, y, face, C.metal, 'z', n, 4);
    if (style === 'aero') cyl(0.94 * rim, 0.012, x, y, face, C.metal, 'z', n);
    else if (alloy) block(0.052, 0.39 * rim, 0.024, x + 0.6 * rim, y, face, C.tail);
    for (let i = 0; i < num; i++) {
      const a = (i * TAU) / num;
      if (alloy) for (const e of [-1, 1]) {
        const b = a + 0.23 * e;
        rod([x + 0.24 * rim * cos(a), y + 0.24 * rim * sin(a), face + 0.013 * s], [x + 0.985 * rim * cos(b), y + 0.985 * rim * sin(b), face], 0.059 * rim, C.metal, 4);
      } else if (style === 'hubcap' || heavy) block(0.77 * rim, 0.44 * rim, 0.02, x + rim * cos(a) * 0.53, y + rim * sin(a) * 0.53, face, C.metal, a);
      else block(0.79 * rim, 0.24 * rim, 0.02, x + rim * cos(a) * 0.56, y + rim * sin(a) * 0.56, face + 0.009 * s, C.trim, a + 0.13);
      cyl(0.016, 0.017, x + 0.235 * rim * cos(a), y + 0.235 * rim * sin(a), face + 0.024 * s, offRoad ? C.metal : C.trim, 'z', 5);
    }
    cyl(0.3 * rim, 0.045, x, y, face, C.metal, 'z', 10); cyl(0.154 * rim, 0.055, x, y, face, offRoad ? C.paint : C.trim, 'z', 8);
    if (offRoad) lugs(n, x, y, z, r, w, 0.041, 0.19);
  }
  /** the rims to choose from: split spokes, turbine, five star, aero disc, beadlock */
  function designed(x, y, z, r, w, s, rim, n, face, offRoad, fixed) {
    const alloy = C.metal, graphite = 0x262c36, bead = p.wheels === 'Beadlock';
    cyl(rim, 0.85 * w, x, y, z, 0x090d12, 'z', n); cyl(0.813 * rim, 0.029, x, y, face - 0.039 * s, 0x84878a, 'z', n); cyl(0.437 * rim, 0.029, x, y, face - 0.025 * s, graphite, 'z', 24);
    ring(0.976 * rim, 0.015, x, y, face - 0.009 * s, graphite, 'z', n, 6); ring(1.009 * rim, 0.004, x, y, face + 0.001 * s, alloy, 'z', n, 5);
    ring(0.924 * r, 0.003, x, y, face - 0.001 * s, 0x22272f, 'z', n, 4); ring(0.854 * r, 0.0024, x, y, face - 0.002 * s, 0x292e36, 'z', n, 4);
    // the caliper (which stays where it is), and the holes of the disc
    const turning = bone; use(fixed);
    profile([[x + 0.468 * rim, y - 0.086], [x + 0.756 * rim, y - 0.083], [x + 0.842 * rim, y], [x + 0.729 * rim, y + 0.105], [x + 0.531 * rim, y + 0.097]], 0.032, face - 0.029 * s, p.wheels === 'Five star' ? C.tail : C.accent, 0.008);
    use(turning);
    if (!lite) for (let i = 0; i < 24; i++) { const a = (i * TAU) / 24; cyl(0.006, 0.004, x + 0.716 * rim * cos(a), y + 0.716 * rim * sin(a), face - 0.023 * s, 0x22262b, 'z', 4); }
    if (p.wheels === 'Aero disc') {
      cyl(0.955 * rim, 0.018, x, y, face + 0.002 * s, graphite, 'z', n); ring(0.86 * rim, 0.016, x, y, face + 0.01 * s, alloy, 'z', n, 5);
      for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; block(0.68 * rim, 0.18 * rim, 0.012, x + 0.52 * rim * cos(a), y + 0.52 * rim * sin(a), face + 0.011 * s, alloy, a + 0.22); }
    } else if (bead) {
      const bolts = lite ? 10 : 18;
      ring(0.95 * rim, 0.022, x, y, face + 0.008 * s, alloy, 'z', n, 6);
      for (let i = 0; i < bolts; i++) { const a = (i * TAU) / bolts; cyl(0.009, 0.018, x + 0.95 * rim * cos(a), y + 0.95 * rim * sin(a), face + 0.019 * s, graphite, 'z', 5); }
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6, u = x + 0.52 * rim * cos(a), v = y + 0.52 * rim * sin(a);
        block(0.78 * rim, 0.23 * rim, 0.024, u, v, face - 0.004 * s, graphite, a); block(0.64 * rim, 0.08 * rim, 0.028, u, v, face + 0.001 * s, shade(alloy, 0.72), a);
      }
    } else {
      const fan = p.wheels === 'Turbine', split = p.wheels === 'Split spoke' || p.wheels === 'Alloy split-spoke', count = fan ? 10 : split ? 6 : 5;
      const spoke = (a, b, k, d) => [x + rim * k * cos(a + b), y + rim * k * sin(a + b), face + s * d];
      for (let i = 0; i < count; i++) for (const dir of split ? [-1, 1] : [1]) {
        const a = (i * TAU) / count, twist = dir * (split ? 0.332 : fan ? 0.361 : 0.103), blade = fan ? 0.238 : split ? 0.097 : 0.169, wide = split ? 0.632 : 0.39;
        const shape = [[0.13, -0.212, 0.001], [0.4, 0.5 * twist - 1.15 * blade, -0.004], [0.972, twist - blade, 0.002], [0.941, twist + blade, 0.003], [0.42, 0.56 * twist + 0.73 * blade, 0.001], [0.126, 0.21, 0.011]];
        loft([-0.013, 0.001].map((offset) => shape.map(([k, b, d]) => spoke(a, b, k, d + offset))), graphite);
        const v = (j, t) => { const [k, b, d] = shape[j], [k2, b2, d2] = shape[5 - j]; return mix(spoke(a, b, k, d + 0.003), spoke(a, b2, k2, d2 + 0.003), t); };
        for (let j = 0; j < 2; j++) quad(v(j, 0), v(j + 1, 0), v(j + 1, wide), v(j, wide), alloy);
      }
    }
    if (offRoad || bead) lugs(lite ? 18 : 28, x, y, z, r, w);
    // the hub, its nuts and its badge
    cyl(0.062, 0.037, x, y, face, graphite, 'z', 20);
    for (let i = 0; i < 5; i++) cyl(0.008, 0.014, x + 0.045 * cos((TAU * i) / 5), y + 0.045 * sin((TAU * i) / 5), face + 0.016 * s, alloy, 'z', 6);
    cyl(0.027, 0.02, x, y, face + 0.016 * s, 0x0b1019, 'z', 16);
    for (const j of [-1, 0, 1]) block(0.006, 0.025, 0.002, x + 0.011 * j, y, face + 0.027 * s, alloy, -0.432);
  }
  /** what a car stands on: its frame, axles, springs and wheels of radius r, `b` half the width of the body */
  function chassis(axles, b, r, style = 'alloy', lift = 0, dually = false) {
    const off = style === 'offroad', wide = style === 'truck' ? 0.315 : off ? 0.29 : 0.234, trim = C.trim, frameY = r + 0.08 + lift;
    const nose = axles[0], back = axles[axles.length - 1], mid = (nose + back) / 2;
    block(back - nose + 0.51, 0.09, 1.12 * b, mid, frameY, 0, trim);
    for (const s of [-1, 1]) {
      block(back - nose + 0.9, 0.16, 0.104, mid, frameY - 0.02, 0.48 * b * s, shade(trim, 0.67));
      rod([nose, frameY - 0.08, 0.37 * b * s], [back + 0.33, frameY - 0.12, 0.37 * b * s], 0.033, shade(C.metal, 0.66));
    }
    cyl(0.05, back - nose, mid, r, 0, trim, 'x', 8); block(0.62, 0.21, 0.91 * b, nose - 0.06, r + 0.107, 0, shade(C.metal, 0.42));
    axles.forEach((x, i) => {
      let axle = '';
      if (rig.frontAxle) { axle = i === 0 ? 'frontAxle' : i === 1 ? 'rearAxle' : 'tagAxle'; pin(axle, x, r, 0, '', i > 1 ? { drive: 'rearAxle', ratio: 0.7 } : {}); }
      const inset = dually && i > 0 ? 0.12 : 0;
      cyl(0.069, 2 * (b - 0.14), x, r, 0, trim, 'z', 8); oval(0.38, 0.23, 0.31, x, r, 0, shade(trim, 0.72));
      for (const s of [-1, 1]) {
        const z = (b - 0.48 * wide - inset) * s;
        for (const e of [-1, 1]) rod([x + 0.245 * e, frameY - 0.03, 0.45 * b * s], [x, r - 0.04, z], 0.027, shade(C.metal, 0.4));
        rod([x - 0.1, r - 0.018, z - 0.087 * s], [x + 0.032, frameY + 0.133, z - 0.24 * s], 0.032, C.metal);
        for (let j = 0; j < 5; j++) cyl(0.068, 0.018, x, r + 0.035 + ((frameY + 0.13 - r) * j) / 5, z - 0.19 * s, off ? C.accent : trim, 'y', 7);
        if (i === 0 && rig.steering) pin(s === 1 ? 'steering' : 'tieRod', x, r, z, axle, { drive: 'steering' });
        wheel(x, r, z, r, wide, style, s);
        if (dually && i > 0) wheel(x, r, z + (wide + 0.018) * s, r, wide, style, s);
        use(axle);
      }
      use();
    });
  }

  /** puts it together */
  function done() {
    const merge = p.mergeForProduction, zoneByHex = new Map(Object.entries(C).map(([k, v]) => [v, k])), least = { low: 0.05, far: 0.24 }[p.detail] ?? 0;
    const glowOf = (c) => (p.lights === 'Off' ? 0 : ((k) => (k && p.lights === 'On' ? k + 5 : k ?? 0))((zoneByHex.get(c) !== 'accent' || signs) && GLOW[zoneByHex.get(c)]) || 0);
    for (const list of [parts, glassParts]) for (let i = list.length; i--;) if ((merge && TRAIL.test(list[i].bone)) || (least && slight(list[i].g, least))) list.splice(i, 1);
    const solid = finish(parts, p.smoothShading ? ENAMEL : MAT, 'solid', merge, glowOf), clear = finish(glassParts, p.smoothShading ? TINT : GLASS, 'glass', merge, glowOf);
    if (solid) g.add(solid); if (clear) g.add(clear);
    if (merge) return g;
    // each part goes under its joint, at the place it was made at
    const nodes = new Map();
    for (const [name, j] of joints) {
      const o = new THREE.Group(); o.name = name;
      o.position.copy(vec(j.origin).sub(vec(joints.get(j.parent)?.origin || [0, 0, 0])));
      o.userData.joint = { ...j, home: o.position.toArray() }; o.visible = !TRAIL.test(name); nodes.set(name, o);
    }
    nodes.forEach((o, name) => (nodes.get(joints.get(name).parent) || g).add(o));
    for (const [group, list] of [[solid, parts], [clear, glassParts]]) {
      if (!group) continue;
      [...group.children].forEach((mesh, i) => {
        const { bone: name, c } = list[i];
        mesh.userData = { bone: name || '', zone: zoneByHex.get(c) || '', hex: c };
        if (nodes.has(name)) { mesh.position.copy(vec(joints.get(name).origin)).negate(); nodes.get(name).add(mesh); }
      });
      if (!group.children.length) g.remove(group);
    }
    return g;
  }
  return {
    p, C, g, lite, at, use, pin, roll, add, block, cyl, rod, tube, profile, ring, oval, lens, quad, loft, shell, samples, patch, pod, rail, arch, glass, mark, plate, splatter, seat, steer, piston, hoses, tape,
    sprocket, disc, wheel, chassis, done,
  };
}
