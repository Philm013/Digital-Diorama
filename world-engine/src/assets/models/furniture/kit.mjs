/*
 * The furniture: the shared library of its models.
 * A piece is put together from shapes in a group. Each shape has a finish: its colour, how it shines, the pattern drawn
 * on it, and the photograph that takes the pattern's place in a world with the realistic look. `pieces` joins them into
 * one mesh for each kind of surface, where colour and shine travel with the points, so a sofa or a stocked bookcase
 * costs a few draws however many parts and colours it has.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dress, LOOK } from '../../../materials/dress.mjs';

export const tau = Math.PI * 2;
export const halfPi = Math.PI / 2;
export const brass = '#bd8d50';
export const iron = '#35302b';
export const cream = '#fff4e0';
const { max, min, round, ceil, floor, abs } = Math;

/** the same numbers every time for one seed */
export function random(seed) {
  let n = seed;
  return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
}
/** lighter (or darker, below 0) */
export const shade = (hex, amount) => '#' + new THREE.Color(hex).offsetHSL(0, 0, amount).getHexString();

/* ------------------------------------------------------------------ how finely it is made */
// `off`: how far a round shape may lie from the true curve (m); `along`: the share of the steps along a bent tube or a
// draped cloth; `soft`: the steps across a cushion; `plain`: the smallest edge that is rounded at all (m)
const LEVELS = {
  high: { off: 0, along: 1, plain: 0 },
  medium: { off: 0.0012, along: 0.6, soft: [10, 6, 8], plain: 0.006 },
  low: { off: 0.004, along: 0.4, soft: [6, 4, 5], plain: 0.02 },
};
let fine = LEVELS.high;
/** whether this level leaves out what only shows close by: 0 high, 1 medium, 2 low */
export const plain = () => (fine === LEVELS.low ? 2 : fine === LEVELS.medium ? 1 : 0);
/** the steps along something bent or draped that has n of them in full */
export const steps = (n, least = 2) => (fine.off ? max(min(n, least), round(n * fine.along)) : n);
/** the sides of something round of radius r that has n of them in full */
export const sides = (r, n, least = 4) => (fine.off ? max(min(n, least), min(n, ceil(Math.PI / Math.acos(1 - min(0.7, fine.off / max(r, 1e-4)))))) : n);
/** every which one of a row of small things is made at this level: a third of them at low, and so on */
export const each = (medium, low) => (fine === LEVELS.low ? low : fine === LEVELS.medium ? medium : 1);

/* ------------------------------------------------------------------ patterns */
/**
 * A pattern that repeats, or with `once` a picture: drawn on a canvas when something with it is first shown (never, where
 * there is no canvas).
 */
export const texture = (key, w, h, draw, once = false) => ({ key, w, h, draw, once });
const drawn = new Map(), MANY = 80;
function pictureOf({ key, w, h, draw, once }) {
  let tex = drawn.get(key);
  if (tex === undefined) {
    const canvas = typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : null;
    tex = null;
    if (canvas) {
      draw(canvas.getContext('2d'));
      tex = Object.assign(new THREE.CanvasTexture(canvas), { name: key, colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
      if (!once) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    }
  }
  // (a colour tried on a rug or a print makes a picture of its own: the ones not asked for the longest make room, and
  // are only uploaded again if something still shows them)
  drawn.delete(key);
  drawn.set(key, tex);
  if (drawn.size > MANY) {
    const [old, gone] = drawn.entries().next().value;
    gone?.dispose();
    drawn.delete(old);
    for (const k of kinds.keys()) if (k.startsWith(`${old}|`)) kinds.delete(k);
  }
  return tex;
}
/** fine grains of light and dark all over a picture */
export function speckle(c, alpha, seed = 151) {
  const image = c.getImageData(0, 0, c.canvas.width, c.canvas.height), { data } = image, rng = random(seed);
  for (let i = 0; i < data.length; i += 4) { const light = alpha * (rng() + rng() - 1); data[i] += light; data[i + 1] += light; data[i + 2] += light; }
  c.putImageData(image, 0, 0);
}
/** strokes of wood grain along x */
export function grain(c, seed, width, height) {
  const rng = random(seed);
  for (let i = 0; i < height * 1.4; i++) {
    const y = rng() * height, x = (rng() - 0.38) * width, length = width * (0.14 + rng() * 0.9);
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + 0.4 * length, y + rng() * 10 - 6, x + 0.74 * length, y + rng() * 8 - 3, x + length, y + rng() * 4 - 2);
    c.lineWidth = rng() ** 4 * 3 + 0.38;
    c.strokeStyle = rng() < 0.59 ? `rgba(66,22,4,${rng() * 0.095})` : `rgba(255,247,202,${rng() * 0.16})`;
    c.stroke();
  }
}

const fineGrain = texture('fine-grain', 256, 256, (c) => {
  const rng = random(42);
  for (let y = 0; y < 256; y++) {
    const wave = Math.sin(y * 0.14) * 8 + Math.sin(y * 0.04) * 14, light = 212 + round(Math.sin((y + wave) * 0.32) * 18 + (rng() - 0.5) * 10);
    c.fillStyle = `rgb(${light},${light - 2},${light - 5})`;
    c.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 420; i++) {
    const x = rng() * 256, y = rng() * 256, length = 10 + rng() * 48;
    c.fillStyle = `rgba(110,95,80,${0.06 + rng() * 0.09})`;
    c.fillRect(x, y, length, 1);
  }
  c.strokeStyle = 'rgba(120,100,82,0.08)';
  c.lineWidth = 1.2;
  for (let r = 10; r < 110; r += 11) { c.beginPath(); c.ellipse(128, 128, r * 1.9, r * 0.45, 0, 0, tau); c.stroke(); }
});
const threads = texture('threads', 128, 128, (c) => {
  const rng = random(108);
  for (let y = 0; y < 128; y += 2)
    for (let x = 0; x < 128; x += 2) {
      const light = ((x + y) >> 1 & 1 ? 236 : 218) + round((rng() - 0.5) * 20);
      c.fillStyle = `rgb(${light},${light},${light})`;
      c.fillRect(x, y, 2, 2);
    }
  for (let i = 0; i < 160; i++) {
    const x = rng() * 128, y = rng() * 128;
    c.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(90,85,78,0.1)';
    if (rng() > 0.5) c.fillRect(x, y, 6 + rng() * 14, 1); else c.fillRect(x, y, 1, 6 + rng() * 14);
  }
});
const veins = (warm) => texture(warm ? 'warm-marble' : 'marble', 512, 512, (c) => {
  const rng = random(warm ? 77 : 33);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) {
    const x = rng() * 512, y = rng() * 512, r = 30 + rng() * 90, cloud = c.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, warm ? 'rgba(205,190,170,0.16)' : 'rgba(195,198,204,0.15)');
    cloud.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = cloud;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 14; i++) {
    let x = rng() * 512, y = -10;
    const drift = (rng() - 0.5) * 30.8;
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 0; j < 32; j++) { x += drift + (rng() - 0.5) * 26; y += 17 + rng() * 4; c.lineTo(x, y); }
    c.strokeStyle = `rgba(${warm ? '155,134,112' : '130,136,146'},${0.12 + rng() * 0.22})`;
    c.lineWidth = 0.8 + rng() * 2.2;
    c.stroke();
  }
});
const cane = texture('cane', 128, 128, (c) => {
  const line = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[2], p[3]); c.stroke(); };
  c.fillStyle = '#9c7b52';
  c.fillRect(0, 0, 128, 128);
  Object.assign(c, { strokeStyle: '#d8bc8e', lineWidth: 4 });
  for (let i = 0; i <= 128; i += 16) { line(i, 0, i, 128); line(0, i, 128, i); }
  Object.assign(c, { strokeStyle: '#c8a875', lineWidth: 2.5 });
  for (let i = -128; i <= 256; i += 16) { line(i, 0, i + 128, 128); line(i + 128, 0, i, 128); }
  c.fillStyle = 'rgba(58,40,22,0.45)';
  for (let y = 8; y < 128; y += 16) for (let x = 8; x < 128; x += 16) { c.beginPath(); c.arc(x, y, 2.6, 0, tau); c.fill(); }
});

/* ------------------------------------------------------------------ finishes */
/** for what is seen from both sides */
export const both = { side: THREE.DoubleSide };
/**
 * What something is made of. `more`: roughness, metalness, side; transparent with its opacity; emissive with its
 * emissiveIntensity, for lamps, and `day`, the share of it that shows by day (below 0 it flickers, like a flame);
 * photo, the material in the library that takes the pattern's place in a realistic world (with `along`, its grain runs
 * the long way of each shape); repeat [u, v] and bump (m) of its pattern; flat for faces with hard edges; painted for a
 * shape that brings the colour of each of its points; skin, a look of its own: { key, vertex: [declarations, code],
 * fragment: [[chunk, code after it, code before it], …], put(finish) → [[attribute, size, values, array type], …] }.
 */
export const tone = (color, map, more = {}) => ({ color, map: map ?? null, roughness: 0.83, metalness: 0, ...more });
// (bare metals keep most of their own colour: what they mirror makes them light or dark)
const bare = (id, tint = 0.3) => ({ id, tint }), BRASS = bare('brushed-brass'), BRONZE = bare('aged-bronze', 0.6), hsl = {};
/** what a metal of this colour is in a realistic world: a golden one brass, a brown one bronze, a grey one steel, and any other is painted */
function metalOf(color) {
  const { h, s, l } = new THREE.Color(color).getHSL(hsl, THREE.SRGBColorSpace);
  if (s > 0.2 && h > 0.05 && h < 0.15 && l < 0.75) return l > 0.36 ? BRASS : BRONZE;
  if (s < 0.12 && l > 0.4 && l < 0.86) return bare('brushed-stainless-steel');
  return l < 0.3 ? 'powder-coat-black' : 'powder-coat-white';
}
/** the case of a laptop */
export const aluminium = (color, roughness = 0.32, metalness = 0.28) => tone(color, null, { roughness, metalness, photo: bare('satin-aluminium', 0.5) });
export const metal = (color = brass) => tone(color, null, { metalness: 0.28, roughness: 0.32, photo: metalOf(color) });
export const porcelain = (color = cream) => tone(color, null, { roughness: 0.31 });
export const stone = (color, photo = 'concrete-smooth') => tone(color, null, { photo });
export const earth = stone('#613e29', 'soil-forest');
/** leaves so close together that they make one body: a hedge, a clipped crown */
export const thicket = (color, photo = 'boxwood-hedge') => tone(color, null, { photo });
/** the cloth on the boards of a book */
export const binding = (color, roughness = 0.83) => tone(color, null, { roughness, photo: { id: 'cloth-linen', scale: 0.4 } });
/** a lamp, a screen: brighter in the dark */
export const glow = (color, strength = 0.32, more = {}) => tone(color, null, { emissive: color, emissiveIntensity: strength, ...both, ...more });
/** a flame or embers, which burn by day too: its colour, and that of its light */
export const flame = (color, strength = 1, light = color) => glow(color, strength, { emissive: light, day: -0.4 });
export const glass = (color = '#d9ecf2', opacity = 0.3, more = {}) => tone(color, null, { transparent: true, opacity, roughness: 0.06, ...more });
const OAK = { id: 'wood-oak', along: true };
/** planks of oak in any colour, with a broad grain */
export function wood(hex = '#c08955', vertical = false) {
  const map = texture(vertical ? 'oak-upright' : 'oak', 512, 512, (c) => {
    if (vertical) { c.translate(512, 0); c.rotate(halfPi); }
    c.fillStyle = '#f7f1ed';
    c.fillRect(0, 0, 512, 512);
    grain(c, 322, 512, 512);
    speckle(c, 10);
  });
  return tone(hex, map, { roughness: 0.6, photo: OAK });
}
/** painted joinery: window frames, mouldings */
export const gloss = (color) => tone(color, null, { photo: { id: 'wood-painted', along: true } });
/** linen, or a striped cotton */
export function cloth(color, stripe) {
  const map = texture(`weave-${stripe ?? ''}`, 384, 384, (c) => {
    c.fillStyle = '#f8f6f5';
    c.fillRect(0, 0, 384, 384);
    if (stripe) {
      c.fillStyle = stripe;
      for (let x = 8; x < 384; x += 64) { c.fillRect(x, 0, 17, 384); c.fillRect(x + 26, 0, 4, 384); }
    }
    c.fillStyle = 'rgba(84,60,30,.05)';
    for (let i = 0; i < 384; i += 3) { c.fillRect(i, 0, 1, 384); c.fillRect(0, i, 384, 1); }
    speckle(c, 37);
  });
  return tone(color, map, { roughness: 0.97, ...(stripe ? {} : { photo: 'cloth-linen' }) });
}

/** turned and joined wood with a fine grain */
export const timber = (color = '#b88b5e', roughness = 0.58) => tone(color, fineGrain, { roughness, metalness: 0.02, bump: 0.004, photo: OAK });
/** upholstery, or anything woven of thick threads: `repeat` times over each shape */
export const fabric = (color = '#e6dfd3', roughness = 0.9, repeat = 3, photo = 'cloth-linen') => tone(color, threads, { roughness, bump: 0.006, repeat: [repeat, repeat], photo });
export const matte = (color, roughness = 0.72, metalness = 0.02) => tone(color, null, { roughness, metalness });
export const ceramic = (color = '#f4f0e8', roughness = 0.22) => tone(color, null, { roughness, metalness: 0.04 });
export const marble = (warm = false) => tone(warm ? '#f3ece2' : '#f4f3f0', veins(warm), { roughness: 0.24, metalness: 0.04, photo: 'marble-white' });
export const rattan = () => tone('#ffffff', cane, { roughness: 0.85, bump: 0.012, repeat: [3, 5], photo: { id: 'cane-webbing', tint: 0 } });
const ALLOYS = {
  brass: ['#cfa55b', 0.28, 0.88, BRASS], chrome: ['#d9dde2', 0.16, 0.94, bare('chrome')],
  bronze: ['#6f5540', 0.36, 0.78, BRONZE], black: ['#2b2d30', 0.42, 0.65, 'powder-coat-black'],
};
export const alloy = (kind = 'brass') => { const [color, roughness, metalness, photo] = ALLOYS[kind] ?? ALLOYS.black; return tone(color, null, { roughness, metalness, photo }); };
export const mirrored = () => tone('#dce5eb', null, { roughness: 0.04, metalness: 0.96 });
export const foliage = (color = '#4f7349') => tone(color, null, { roughness: 0.56, metalness: 0.02, ...both });
/** a shade or a bulb: its own colour, and the colour of its light */
export const lampglow = (color = '#fff4dc', light = '#ffcb7d', strength = 0.25, more = {}) => tone(color, null, { roughness: 0.45, emissive: light, emissiveIntensity: strength, ...more });

/** the woods that cupboards and tables come in, and the paints of kitchen units */
export const WOODS = {
  'Warm Oak': { primary: '#b88b5e', secondary: '#c4986a', metal: 'brass' },
  Walnut: { primary: '#6e4c32', secondary: '#7a563a', metal: 'brass' },
  'Pale Birch': { primary: '#d8c2a0', secondary: '#e1cda9', metal: 'black' },
  'Charcoal Ash': { primary: '#383432', secondary: '#45403d', metal: 'brass' },
};
export const CABINETS = {
  'Sage Green': { primary: '#7f937e', metal: 'brass' },
  'Warm Cream': { primary: '#ebe3d5', metal: 'brass' },
  'Deep Slate': { primary: '#3c5063', metal: 'brass' },
  'Soft Clay': { primary: '#b88b76', metal: 'black' },
};

/* ------------------------------------------------------------------ shapes */
export function group(parent, x = 0, y = 0, z = 0) {
  const child = new THREE.Group();
  child.position.set(x, y, z);
  parent.add(child);
  return child;
}
/** a shape of finish m (a colour alone is paint) at a place in `parent` */
export function mesh(parent, m, geometry, x = 0, y = 0, z = 0) {
  const node = new THREE.Mesh(geometry, typeof m === 'string' ? tone(m) : m);
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}
export function box(parent, m, width, height, depth, x = 0, y = 0, z = 0, radius = 0, segments = radius > 0.02 ? 3 : 1) {
  const n = fine.off ? min(segments, radius > 0.06 && fine === LEVELS.medium ? 2 : 1) : segments;
  return mesh(parent, m, radius > fine.plain ? new RoundedBoxGeometry(width, height, depth, n, radius) : new THREE.BoxGeometry(width, height, depth), x, y, z);
}
/** `r` at its top, `rb` at its foot */
export const cylinder = (parent, m, r, h, x = 0, y = 0, z = 0, rb = r, n = 32) => mesh(parent, m, new THREE.CylinderGeometry(r, rb, h, n > 8 ? sides(max(r, rb), n) : n), x, y, z);
export function ball(parent, m, rx, ry, rz, x = 0, y = 0, z = 0, n = 20, tall = max(5, floor(n * 0.65))) {
  const k = sides(max(rx, ry, rz), n, 6), orb = mesh(parent, m, new THREE.SphereGeometry(1, k, k < n ? max(4, round((tall * k) / n)) : tall), x, y, z);
  orb.scale.set(rx, ry, rz);
  return orb;
}
export function ring(parent, m, r, thick, x = 0, y = 0, z = 0, horizontal = true, n = 48, arc = tau) {
  const shape = mesh(parent, m, new THREE.TorusGeometry(r, thick, sides(thick, 8), sides(r, n, 6), arc), x, y, z);
  if (horizontal) shape.rotation.x = halfPi;
  return shape;
}
/** a straight bar from one point to another, `r` thick at its start and `top` at its end */
export function rod(parent, m, start, end, r, top = r, n = 12) {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end), center = a.clone().lerp(b, 0.5), shape = cylinder(parent, m, top, a.distanceTo(b), center.x, center.y, center.z, r, n);
  shape.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return shape;
}
/** a bar bent through points */
export function tube(parent, m, points, r, closed = false, along = points.length * 4, around = 7) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  return mesh(parent, m, new THREE.TubeGeometry(path, steps(along, points.length - 1), r, sides(r, around), closed));
}
/** a turned shape: [radius, height] pairs */
export const lathe = (parent, m, profile, x = 0, y = 0, z = 0, n = 40) => mesh(parent, m, new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides(max(...profile.map(([r]) => r)), n, 6)), x, y, z);
/** a round plate with a softened rim; the grain runs straight across it */
export function disk(parent, m, r, height, x = 0, y = 0, z = 0) {
  const h = height / 2, b = min(0.02, h * 0.48);
  const rim = b > fine.plain ? [[r - b, -h], [r - b * 0.29, -h + b * 0.29], [r, -h + b], [r, h - b], [r - b * 0.29, h - b * 0.29], [r - b, h]] : [[r, -h], [r, -h], [r, h], [r, h]];
  const plate = lathe(parent, m, [[0, -h], ...rim, [0, h]], x, y, z, 64), { uv, position } = plate.geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + position.getX(i) / (r * 2), 0.5 + position.getZ(i) / (r * 2));
  return plate;
}
export const plane = (parent, m, w, h, x = 0, y = 0, z = 0) => mesh(parent, m, new THREE.PlaneGeometry(w, h), x, y, z);
/** a loose upholstered cushion: a rounded block whose faces bulge by `puff` and whose edges are drawn in by `pinch` */
export function cushion(parent, m, w, h, d, x, y, z, radius = 0.09, puff = 0.022, pinch = 0) {
  const [nx, ny, nz] = fine.soft ?? [16, 12, 12], geo = new THREE.BoxGeometry(w, h, d, nx, ny, nz), p = geo.attributes.position, half = [w / 2, h / 2, d / 2];
  const r = min(radius, w * 0.49, h * 0.49, d * 0.49), most = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r), least = most.clone().negate(), v = new THREE.Vector3(), near = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // (where there are few steps, more of them go to the edges, which are round)
    if (fine.soft) for (let k = 0; k < 3; k++) { const at = v.getComponent(k) / half[k]; v.setComponent(k, Math.sign(at) * (1 - (1 - min(1, abs(at))) ** 1.5) * half[k]); }
    near.copy(v).clamp(least, most);
    const a = (v.x * 2) / w, b = (v.y * 2) / h, c = (v.z * 2) / d;
    v.sub(near).normalize().multiplyScalar(r).add(near);
    v.x += a * (1 - b * b) * ((1 - c * c) * puff - pinch);
    v.y += b * (1 - a * a) * ((1 - c * c) * puff - pinch);
    v.z += c * (1 - a * a) * (1 - b * b) * (puff + pinch * 3);
    v.z += pinch * (Math.cos(a * 11 + b * 2) * 0.26 + Math.sin(b * 9) * 0.17);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return mesh(parent, m, geo, x, y, z);
}
/** a sheet of cloth or a leaf: `at(u, v, i)` gives the point u across and v along it (0..1), of nu by nv steps */
export function sheet(parent, m, nu, nv, at) {
  const geo = new THREE.PlaneGeometry(1, 1, nu, nv), { uv, position } = geo.attributes;
  for (let i = 0; i < position.count; i++) position.setXYZ(i, ...at(uv.getX(i), uv.getY(i), i));
  geo.computeVertexNormals();
  return mesh(parent, m, geo);
}

/* ------------------------------------------------------------------ parts that several pieces have */
/** four legs under something w by d, `incline` drawn in at the top */
export function legs(g, m, w, h, d, radius, incline = 0.04) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) rod(g, m, [(a * w) / 2, 0, (b * d) / 2], [a * (w / 2 - incline), h, b * (d / 2 - incline)], radius * 0.74, radius);
}
/** a scatter cushion with a piped seam, leaning back */
export function pillow(g, color, x, y, z, size, angle, tilt, stripe) {
  const p = group(g, x, y, z), linen = cloth(color, stripe), h = size / 2, path = [];
  p.rotation.set(-0.22, angle, tilt, 'YXZ');
  cushion(p, linen, size, size, size * 0.33, 0, 0, 0, size * 0.12, size * 0.06, size * 0.043);
  if (plain() === 2) return p;
  for (let i = 0; i < 4; i++) {
    const a = halfPi * i;
    for (const [u, v] of [[-0.95, -0.93], [-0.65, -0.957], [0, -0.95], [0.62, -0.964]]) path.push([h * (Math.cos(a) * u - Math.sin(a) * v), h * (Math.sin(a) * u + Math.cos(a) * v), 0]);
  }
  tube(p, linen, path, 0.005, true);
  return p;
}
/** a plant pot full of soil */
export function pot(g, r, h, color, ribs = false) {
  const m = porcelain(color), w = r * 0.075, count = 64 / each(2, 4), thick = r * 0.035 * each(1.5, 2);
  lathe(g, m, [[0, 0], [r * 0.64, 0], [r * 0.75, h * 0.05], [r * 0.8, h * 0.12], [r, h - w], [r, h], [r - w, h], [r - w, h - w], [r * 0.8, h * 0.54]]);
  if (ribs) for (let i = 0; i < count; i++) {
    const x = Math.cos((tau * i) / count), z = Math.sin((tau * i) / count);
    rod(g, m, [0.78 * r * x, h * 0.09, 0.78 * r * z], [0.98 * r * x, h - w, 0.98 * r * z], thick, thick * (8 / 7), 6);
  }
  ring(g, m, r - w / 2, w * 0.68, 0, h, 0);
  cylinder(g, earth, r * 0.93, w, 0, h - w * 1.8, 0);
}
/** a long folded leaf from `start` to `end`, `arc` high in the middle and turned by `twist` along the way */
export function blade(g, color, start, end, width, arc, twist = 0, narrow = false) {
  const pattern = texture(narrow ? 'snake-leaf' : 'blade', 128, 256, (c) => {
    const across = c.createLinearGradient(0, 0, 128, 0), edge = narrow ? ['#fff58e', '#fff595'] : ['#f6f6ea', '#dfe7cb'];
    for (const [at, of] of [[0, edge[0]], [0.1, '#ecefcc'], [0.47, '#c8d1ad'], [0.5, '#fffda8'], [0.53, '#e7e6bd'], [0.84, '#fffeee'], [1, edge[1]]]) across.addColorStop(at, of);
    c.fillStyle = across;
    c.fillRect(0, 0, 128, 256);
    c.strokeStyle = 'rgba(60,80,40,.094)';
    for (let i = 0; i < 40; i++) { c.beginPath(); c.moveTo(0, i * 7 - 18); c.quadraticCurveTo(64, i * 7 + 17, 128, i * 7 - 18); c.stroke(); }
    speckle(c, 15);
  });
  const dx = end[0] - start[0], dz = end[2] - start[2], angle = Math.atan2(dz, dx);
  return sheet(g, tone(color, pattern, { ...both, roughness: 0.68 }), plain() === 2 ? 2 : 4, steps(12), (across, v) => {
    const u = across * 2 - 1, size = width * max(0, Math.sin(Math.PI * v)) ** (narrow ? 0.23 : 0.64), turn = twist * v, side = size * (u * Math.cos(turn) + 0.2 * v);
    const fold = size * (Math.sin(turn) * u - abs(u) * 0.26 - u * u * 0.06);
    return [start[0] + dx * v - Math.sin(angle) * side, start[1] + (end[1] - start[1]) * v + 4 * arc * v * (1 - v) + fold, start[2] + dz * v + Math.cos(angle) * side];
  });
}
/** a pot of trailing pothos */
export function pothos(g, color) {
  const rng = random(135), greens = ['#4c7739', '#577f35', '#81a446', '#345e30', '#739044', '#3d7234'];
  pot(g, 0.147, 0.19, color, true);
  for (let i = 0; i < 24; i++) {
    const x = Math.cos(i * 2.39), z = Math.sin(i * 2.39), k = i / 24, r = 0.12 + k * 0.18;
    blade(g, greens[i % 6], [0.02 * x, 0.14, 0.02 * z], [r * x, 0.42 - k * 0.3, r * z], 0.068, 0.102, rng() - 0.5);
  }
  for (let i = 0; i < 3; i++) {
    const x = -0.14 + i * 0.12, z = 0.21 + rng() * 0.03, end = 0.051 - 0.08 * i;
    tube(g, greens[i], [[0, 0.18, 0], [x, 0.22, z * 0.8], [x, 0.14, z], [x + 0.016, end, z]], 0.004);
    for (let j = 0; j < 3 + i; j++) {
      const y = 0.14 - (j * (0.14 - end)) / (3 + i);
      blade(g, greens[i + (j % 3)], [x, y, z], [x + (j % 2 ? 0.08 : -0.075), y - 0.07, z + 0.04], 0.04, 0.026, 0.84);
    }
  }
}
/** eight books standing in a row, the last leaning on the others */
export function bookRow(g, color) {
  const rng = random(112);
  let x = -0.174;
  for (const [i, cover] of [color, '#924a35', '#f1e4c1', '#d89b49', '#e8ca9e', '#385251', '#eddfc3', '#b45534'].entries()) {
    const h = 0.185 + rng() * 0.103, w = 0.023 + rng() * 0.032, book = group(g, x, h / 2 + 0.002, -0.012 + rng() * 0.028);
    if (i === 7) { book.rotation.z = 0.24; book.position.x += 0.035; }
    box(book, binding(cover), w, h, 0.18, 0, 0, 0, 0.005);
    box(book, '#f3ead9', w * 0.8, 0.005, 0.165, 0, h / 2, -0.002);
    for (const y of [h * 0.36, h * -0.33, h * -0.382]) box(book, cream, w * 0.82, 0.004, 0.002, 0, y, 0.09);
    x += w + 0.004;
  }
}
/** three large books lying on each other */
export function bookStack(g, color) {
  for (const [i, cover] of ['#334945', '#e1b993', color].entries()) {
    const book = group(g, 0, 0.017 + 0.034 * i, 0), w = 0.333 - 0.016 * i, d = 0.245 - 0.012 * i, boards = binding(cover);
    book.rotation.y = [0, 0.12, -0.12][i];
    box(book, '#fbefd5', w - 0.009, 0.026, d - 0.006);
    box(book, boards, w, 0.032, 0.007, 0, 0, d / 2, 0.002);
    for (const sign of [-1, 1]) box(book, boards, w, 0.005, d, 0, sign * 0.014, 0);
    for (const x of [-0.086, 0.099]) box(book, cream, 0.05, 0.003, 0.001, x, 0, d / 2 + 0.004);
    if (i === 2) plane(book, tone('#ffffff', texture('book-title', 288, 194, (c) => {
      c.fillStyle = '#fff8e8';
      c.fillRect(0, 0, 288, 194);
      c.fillStyle = '#28211c';
      c.font = 'bold 34px Georgia';
      c.fillText('FORM', 14, 39);
      c.fillStyle = '#d98a61';
      c.beginPath(); c.arc(136, 126, 56, 0, tau); c.fill();
      c.fillStyle = '#436157';
      c.fillRect(136, 84, 80, 100);
    }, true)), 0.242, 0.178, 0, 0.017, 0).rotation.x = -halfPi;
  }
}

/* ------------------------------------------------------------------ putting it together */
const now = { uDark: { value: 0 }, uClock: { value: 0 }, uReal: LOOK };
const setNight = (k) => { now.uDark.value = k; };
const update = (t) => { now.uClock.value = t; };
// lamps shine this much stronger in the dark than their finish says, and this much weaker by day
const NIGHT = 2.6, DAY = 0.45;

const SHINE = {
  vertex: ['attribute vec4 shine; varying vec2 vShine;', 'vShine = shine.xy;'],
  fragment: [['#include <common>', 'varying vec2 vShine; uniform float uReal;'], ['#include <roughnessmap_fragment>', 'roughnessFactor = vShine.x;'], ['#include <metalnessmap_fragment>', `#ifdef USE_ENVMAP
    metalnessFactor = vShine.y;
    #else
    metalnessFactor = min(vShine.y, mix(.35, 1., uReal)); // (a metal with nothing to mirror is black)
    #endif`]],
};
// the drawn pattern gives way to the photograph
const FADES = { fragment: [['#include <map_fragment>', `#ifdef USE_MAP
    diffuseColor.rgb *= mix(vec3(1.), .9 / max(sampledDiffuseColor.rgb, vec3(.05)), uReal);
    #endif`]] };
// glow: the light it gives off in the dark, and the share of it by day (below 0: a flame, at its own beat)
const GLOWS = {
  vertex: ['attribute vec4 glow; varying vec3 vGlow; uniform float uDark, uClock;', `{
    float beat = uClock * 7. + dot(modelMatrix[3].xyz + position, vec3(23., 5., 31.));
    vGlow = glow.rgb * mix(abs(glow.w), 1., uDark) * (glow.w < 0. ? .84 + .1 * sin(beat) + .06 * sin(beat * 2.7 + 1.) : 1.);
  }`],
  fragment: [['#include <common>', 'varying vec3 vGlow;'], ['#include <emissivemap_fragment>', `#ifdef USE_MAP
    totalEmissiveRadiance += vGlow * sampledDiffuseColor.rgb;
    #else
    totalEmissiveRadiance += vGlow;
    #endif`]],
};
// clear from the front, a mirror at a slant
const SLANT = { fragment: [['#include <opaque_fragment>', null, 'diffuseColor.a = mix(diffuseColor.a, .92, pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 4.) * .8);']] };

/** what a mesh is drawn with; two finishes that differ only in colour, shine and light share it */
const kinds = new Map();
/** the photograph of a finish; wood grain runs up a tall shape and along any other */
function photoOf({ photo }, geo) {
  if (!photo?.along) return typeof photo === 'string' ? { id: photo } : photo;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const { min: a, max: b } = geo.boundingBox;
  return { id: photo.id, turn: b.y - a.y > max(b.x - a.x, b.z - a.z) ? 90 : 0 };
}
const kindOf = (f, photo) => [f.map?.key ?? '', f.map && f.bump ? f.bump : '', f.side === THREE.DoubleSide ? 'both' : '', f.transparent ? 'clear' : '', f.emissive ? 'glow' : '', f.skin?.key ?? '', photo ? [photo.id, photo.turn ?? 0, photo.scale ?? 1, photo.relief ?? 1, photo.rough ?? 0, photo.tint ?? 1].join(',') : ''].join('|');
function surface(f, photo, joined) {
  const map = f.map && pictureOf(f.map), clear = !!f.transparent, m = new THREE.MeshStandardMaterial({ map, roughness: 0.7, side: f.side ?? THREE.FrontSide, transparent: clear, depthWrite: !clear });
  m.name = clear ? 'glass' : f.emissive ? 'lamp' : f.map?.key ?? 'paint';
  if (clear) m.forceSinglePass = true;
  // (a picture lies on something, only just above it)
  if (f.map?.once) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  if (map && f.bump) { m.bumpMap = map; m.bumpScale = f.bump; }
  if (joined) {
    const fades = map && photo && !f.map.once, patches = [SHINE, ...(f.emissive ? [GLOWS] : []), ...(clear ? [SLANT] : []), ...(fades ? [FADES] : []), ...(f.skin ? [f.skin] : [])];
    m.vertexColors = true;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, now);
      if (fades && f.bump) s.uniforms.bumpScale = { get value() { return f.bump * (1 - LOOK.value); }, set value(_) {} };
      for (const { vertex, fragment } of patches) {
        if (vertex) s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vertex[0]}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex[1]}`);
        for (const [at, after, before] of fragment) s.fragmentShader = s.fragmentShader.replace(at, `${before ? before + '\n' : ''}${at}\n${after ?? ''}`);
      }
    };
    m.customProgramCacheKey = () => `furniture-${f.emissive ? 1 : 0}${clear ? 1 : 0}${fades ? 1 : 0}${f.skin?.key ?? ''}`;
  } else {
    Object.assign(m, { roughness: f.roughness, metalness: f.metalness, opacity: f.opacity ?? 1, flatShading: !!f.flat, vertexColors: !!f.painted });
    m.color.set(f.color);
    if (f.emissive) { m.emissive.set(f.emissive); m.emissiveIntensity = f.emissiveIntensity; m.emissiveMap = map; }
  }
  if (photo) dress(m, photo, { look: LOOK });
  return m;
}
// (the tip of a leaf and the axis of a turned shape have faces without area, and so points without a direction)
function mendNormals(geo) {
  const n = geo.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    const l2 = v.fromBufferAttribute(n, i).lengthSq();
    if (!(l2 >= 0.0001)) n.setXYZ(i, 0, 1, 0);
    else if (abs(l2 - 1) > 0.0001) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  }
}
const tint = new THREE.Color();
/** a shape's points where they stand in the piece, with its finish: colour, shine and light */
function finished({ geometry, material: f, matrixWorld }) {
  let geo = geometry.applyMatrix4(matrixWorld);
  if (f.flat) { if (geo.index) geo = geo.toNonIndexed(); geo.computeVertexNormals(); }
  const n = geo.attributes.position.count, put = (name, size, values, make = Float32Array) => {
    const all = new make(n * size);
    for (let i = 0; i < n; i++) all.set(values, i * size);
    geo.setAttribute(name, new THREE.BufferAttribute(all, size, make === Uint8Array));
  };
  if (!geo.index) geo.setIndex([...Array(n).keys()]);
  if (f.repeat && f.map) { const { uv } = geo.attributes; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * f.repeat[0], uv.getY(i) * f.repeat[1]); }
  for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'uv' && f.map) && !(k === 'color' && f.painted)) geo.deleteAttribute(k);
  mendNormals(geo);
  tint.set(f.color);
  if (f.transparent) put('color', 4, [tint.r, tint.g, tint.b, f.opacity ?? 1]); else if (!f.painted) put('color', 3, [tint.r, tint.g, tint.b]);
  put('shine', 4, [round(f.roughness * 255), round(f.metalness * 255), 0, 0], Uint8Array);
  if (f.emissive) { const k = f.emissiveIntensity * NIGHT; tint.set(f.emissive); put('glow', 4, [tint.r * k, tint.g * k, tint.b * k, f.day ?? DAY / NIGHT]); }
  for (const a of f.skin?.put(f) ?? []) put(...a);
  return geo;
}
function join(root) {
  const lots = new Map();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const f = o.material, geo = finished(o), photo = photoOf(f, geo), key = kindOf(f, photo);
    if (!kinds.has(key)) kinds.set(key, surface(f, photo, true));
    if (!lots.has(key)) lots.set(key, []);
    lots.get(key).push(geo);
  });
  const all = [...lots].map(([key, geos]) => {
    const node = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], kinds.get(key));
    node.name = node.material.name;
    node.castShadow = !node.material.transparent;
    node.receiveShadow = true;
    return node;
  });
  root.clear();
  // (what is seen through is drawn after what is behind it)
  root.add(...all.sort((a, b) => +a.material.transparent - +b.material.transparent));
}
/** every shape a mesh of its own, with a plain material, for taking a piece apart */
function apart(root) {
  const made = new Map(), count = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    const f = o.material, photo = photoOf(f, o.geometry), key = f.skin ? kindOf(f, photo) : JSON.stringify([f, f.map?.key, photo]);
    if (f.skin) o.geometry = finished({ geometry: o.geometry, material: f, matrixWorld: new THREE.Matrix4() });
    if (f.repeat && f.map) { const { uv } = o.geometry.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * f.repeat[0], uv.getY(i) * f.repeat[1]); }
    mendNormals(o.geometry);
    if (!made.has(key)) made.set(key, surface(f, photo, !!f.skin));
    o.material = made.get(key);
    o.name = `${o.material.name}_${(count[o.material.name] = (count[o.material.name] ?? 0) + 1)}`;
    o.castShadow = !f.transparent; o.receiveShadow = true;
  });
}

const WHEN = ['At night', 'On', 'Off'];
/**
 * What a module of furniture exports, from a table of its pieces: { color, make(g, color, p) } for one that comes in any
 * colour, { finishes: { name: { primary, … } }, make(g, finish, p) } for one that comes in a few sets of them; `own`
 * holds settings of its own.
 */
export function pieces(table) {
  const names = Object.keys(table), lit = new Map(), rowOf = (p) => table[p?.piece] ?? table[names[0]];
  const getSchema = (p = {}) => {
    const row = rowOf(p), name = table[p.piece] ? p.piece : names[0];
    // (whether it has lamps shows once it is built)
    if (!lit.has(name)) { fine = LEVELS.low; const g = new THREE.Group(); row.make(g, ...of(row, {})); let any = false; g.traverse((o) => { any ||= !!o.material?.emissive && o.material.day === undefined; }); lit.set(name, any); }
    const set = row.finishes && Object.keys(row.finishes);
    return {
      piece: { type: 'choice', default: name, options: names, label: 'Piece', affects: 'geometry', describe: 'Which piece of furniture it is.' },
      ...(set && { finish: { type: 'choice', default: set[0], options: set, label: 'Finish', affects: 'colors', describe: 'The materials and colours it comes in.' } }),
      color: { type: 'color', default: set ? row.finishes[row.finishes[p.finish] ? p.finish : set[0]].primary : row.color, label: 'Colour', affects: 'colors', describe: 'Its main colour.' },
      ...row.own,
      ...(lit.get(name) && { lights: { type: 'choice', default: WHEN[0], options: WHEN, label: 'Lights', affects: 'colors', describe: 'When its lamps are lit.' } }),
      detail: { type: 'choice', default: 'high', options: Object.keys(LEVELS), label: 'Detail', affects: 'geometry', describe: 'How finely it is made.' },
      mergeForProduction: { type: 'toggle', default: false, label: 'Merge for production', affects: 'geometry', describe: 'One mesh for each kind of surface instead of one for every part.' },
    };
  };
  const of = (row, p) => {
    const all = { ...Object.fromEntries(Object.entries(row.own ?? {}).map(([k, s]) => [k, s.default])), ...p };
    return [row.finishes ? { ...(row.finishes[p.finish] ?? Object.values(row.finishes)[0]), ...(p.color ? { primary: p.color } : {}) } : p.color || row.color, all];
  };
  function createAsset(p = {}) {
    const row = rowOf(p), root = new THREE.Group();
    root.name = table[p.piece] ? p.piece : names[0];
    fine = LEVELS[p.detail] ?? LEVELS.high;
    row.make(root, ...of(row, p));
    let lamps = false, burns = false;
    root.traverse((o) => {
      if (!o.isMesh || !o.material.emissive) return;
      const f = o.material;
      if (f.day !== undefined) burns ||= f.day < 0;
      else if (p.lights === 'Off') o.material = { ...f, emissive: null };
      else if (p.lights === 'On') o.material = { ...f, day: 1 };
      lamps = true;
    });
    if (p.mergeForProduction) join(root); else apart(root);
    if (lamps) root.userData.setNight = setNight;
    if (burns) root.userData.update = update;
    return root;
  }
  return { createAsset, getSchema, params: getSchema(), PIECES: table };
}
