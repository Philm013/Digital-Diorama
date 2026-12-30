/**
 * TERRA / FIELD ROCK
 * Stones as the water worlds shape them: a ball swollen by noise, split along flat fractures and weathered, so that
 * every seed is another stone. Boulders, flat slabs, spires, crags, heaps of boulders left by the ice, and beds of
 * cobbles rounded by a river.
 *
 * QUICK START  import { createAsset } from './field-rock.mjs';
 *              scene.add(createAsset({ shape: 'crag', colorway: 'dusk' }));
 * SPECS  1 unit = 1 meter, Y-up, stands on y = 0 with its foot in the ground. One material, one draw call when merged.
 * PARTS  animate: stone (y).  detach: stone, chips.  Doubles as an InstancedMesh source.
 * LICENSE  MIT.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { dress, LOOK } from '../../../materials/dress.mjs';

const BASE = { stone: '#a4a599', shadow: '#7c8476', moss: '#7c8b60', iron: '#8c6a53' };

export const COLORWAYS = {
  verdant:   { ...BASE },
  river:     { stone: '#a39c90', shadow: '#6f6d68', moss: '#6d7f45', iron: '#8d7357' },
  autumn:    { stone: '#baab92', shadow: '#92866f', moss: '#91915f', iron: '#9d6a48' },
  moonstone: { stone: '#a2adb0', shadow: '#77888c', moss: '#708d82', iron: '#7d8794' },
  dusk:      { stone: '#948d99', shadow: '#6e6878', moss: '#71806f', iron: '#8b5f4e' }
};
export const presets = COLORWAYS;

/** how each shape is made: the cuts that split it, how far they go in, how soft its edges are, how high it stands for its `height` */
export const SHAPES = {
  boulder: { label: 'Boulder', cuts: 9, near: 0.5, far: 0.84, soft: 0.16, rough: 0.05, tall: [0.66, 0.96], top: 1 },
  bluff:   { label: 'Flat rock', cuts: 9, near: 0.5, far: 0.84, soft: 0.16, rough: 0.05, tall: [0.42, 0.42], top: 0.52, flat: 2.2 },
  shard:   { label: 'Spire', cuts: 13, near: 0.5, far: 0.84, soft: 0.16, rough: 0.05, tall: [0.9, 1.1], top: 1.22, flat: 0.5, taper: 0.6 },
  crag:    { label: 'Crag', cuts: 13, near: 0.5, far: 0.84, soft: 0.16, rough: 0.05, tall: [0.66, 0.96], top: 1 },
  cobbles: { label: 'Cobbles', cuts: 3, near: 0.8, far: 0.95, soft: 0.75, rough: 0.012, tall: [0.66, 0.96], top: 1 },
  cluster: { label: 'Heap of boulders', cuts: 9, near: 0.5, far: 0.84, soft: 0.16, rough: 0.05, tall: [0.66, 0.96], top: 1 }
};
export const shapeDefaults = SHAPES;

export const params = {
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for production', affects: 'geometry', describe: 'One merged mesh and draw call when true; stone and chips stay individually selectable when false.' },
  shape: { type: 'choice', default: 'boulder', options: Object.keys(SHAPES), label: 'Shape', affects: 'geometry', describe: 'boulder = split glacial till · bluff = flat slab · shard = tall spire · crag = broken outcrop · cobbles = a bed of small rounded stones.' },
  colorway: { type: 'choice', default: 'verdant', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Curated stone, shadow and moss palette.' },
  radius: { type: 'range', default: 1.2, min: 0.3, max: 4, step: 0.1, label: 'Radius', unit: 'm', affects: 'geometry', describe: 'Footprint radius in meters.' },
  height: { type: 'range', default: 1.5, min: 0.25, max: 5, step: 0.05, label: 'Height', unit: 'm', affects: 'geometry', describe: 'How high it stands.' },
  count: { type: 'range', default: 6, min: 2, max: 40, step: 1, label: 'Rocks', affects: 'geometry', describe: 'How many boulders lie in a heap.' },
  spread: { type: 'range', default: 3, min: 1, max: 30, step: 0.25, label: 'Spread', unit: 'm', affects: 'geometry', describe: 'How far a heap reaches.' },
  chips: { type: 'range', default: 3, min: 0, max: 6, step: 1, label: 'Debris chips', affects: 'geometry', describe: 'Fragments scattered around the base.' },
  mossy: { type: 'range', default: 0.4, min: 0, max: 1, step: 0.05, label: 'Moss', affects: 'colors', describe: 'How much of its top is overgrown.' },
  seed: { type: 'range', default: 12, min: 1, max: 99999, step: 1, label: 'Seed', affects: 'geometry', describe: 'Another seed, another stone.' },
  detail: { type: 'choice', default: 'high', options: ['high', 'medium', 'low'], label: 'Detail', affects: 'geometry', describe: 'How finely the surface is modelled.' },
  ...Object.fromEntries(Object.entries(BASE).map(([key, value]) => [key, { type: 'color', default: value, label: `${key[0].toUpperCase()}${key.slice(1)} color`, affects: 'colors', describe: `Albedo of the ${key} zone.` }]))
};

export const rig = { stone: { axis: 'y', range: [0, 360], describe: 'Rotate the stone about its base.' } };
export const detach = ['stone', 'chips'];
export const night = {};

const ZONE_KEYS = Object.keys(BASE);
const hexOf = (v) => typeof v === 'number' && Number.isFinite(v) ? v & 0xffffff : typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v) ? parseInt(v.replace('#', ''), 16) : null;
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* gradient noise in space, about -1 … 1 */
const P = new Uint8Array(512);
{ const r = rng(90210), p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y, z) => { const g = h & 15, u = g < 8 ? x : y, v = g < 4 ? y : g === 12 || g === 14 ? x : z; return (g & 1 ? -u : u) + (g & 2 ? -v : v); };
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi, X = xi & 255, Y = yi & 255, Z = zi & 255, u = fade(fx), v = fade(fy);
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  const floorAt = (o, z) => mix(mix(grad(P[AA + o], fx, fy, z), grad(P[BA + o], fx - 1, fy, z), u), mix(grad(P[AB + o], fx, fy - 1, z), grad(P[BB + o], fx - 1, fy - 1, z), u), v);
  return mix(floorAt(0, fz), floorAt(1, fz - 1), fade(fz));
}

/**
 * A stone about one unit in radius: a ball swollen by noise, cut by flat fractures, with a weathered skin and sharp edges
 * where two fractures meet. `cuts` holds which way each fracture faces.
 */
export function rockGeometry(seed, detail, shape) {
  const S = SHAPES[shape], r = rng(seed * 977 + 13), cuts = [], ball = new THREE.IcosahedronGeometry(1, detail);
  ball.deleteAttribute('uv'); ball.deleteAttribute('normal');
  const g = mergeVertices(ball, 1e-4), p = g.attributes.position, v = new THREE.Vector3();
  ball.dispose();
  for (let i = 0; i < S.cuts; i++) cuts.push([new THREE.Vector3(r() * 2 - 1, (r() * 2 - 1) * (S.flat ?? 1), r() * 2 - 1).normalize(), S.near + r() * (S.far - S.near)]);
  const size = new THREE.Vector3(0.85 + r() * 0.4, mix(S.tall[0], S.tall[1], r()), 0.85 + r() * 0.35), o = r() * 90;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + noise3(v.x * 1.1 + o, v.y * 1.1, v.z * 1.1) * 0.26);
    for (const [c, d] of cuts) { const e = v.dot(c) - d; if (e > 0) v.addScaledVector(c, -e * (1 - S.soft)); }
    const skin = noise3(v.x * 3.1 + o, v.y * 3.1, v.z * 3.1) * S.rough + noise3(v.x * 7.3, v.y * 7.3 + o, v.z * 7.3) * S.rough * 0.5;
    v.multiplyScalar(1 + skin).multiply(size);
    if (S.taper) { const k = mix(1, 1 - S.taper, step(-0.1, 1, v.y)); v.x *= k; v.z *= k; }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const sharp = toCreasedNormals(g, 0.5);
  if (sharp !== g) g.dispose();
  return { geometry: sharp, cuts: cuts.map(([c]) => c.clone().divide(size).normalize()) };
}

/** its stone drawn in colours: each fracture with a tone of its own, veined and mottled, dark at its foot, moss where rain stays on it */
function paint(g, cuts, zones, mossy, tint, o) {
  g.computeBoundingBox();
  const p = g.attributes.position, out = new Float32Array(p.count * 3), c = new THREE.Color(), top = Math.max(0.01, g.boundingBox.max.y);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), n = new THREE.Vector3();
  const [stone, shadow, moss, iron] = ZONE_KEYS.map((k) => new THREE.Color(zones[k]));
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2);
    n.copy(C).sub(B).cross(C.copy(A).sub(B)).normalize();
    // the fracture this face belongs to: the one it looks the same way as
    let own = 0, best = 0.9;
    cuts.forEach((d, k) => { const e = d.dot(n); if (e > best) { best = e; own = k + 1; } });
    const face = own ? 0.88 + 0.24 * ((own * 0.618 + o) % 1) : 1;
    for (let j = i; j < i + 3; j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j), a = noise3(x * 1.9 + o, y * 1.9, z * 1.9), b = noise3(x * 6.1, y * 6.1 + o, z * 6.1);
      c.copy(shadow).lerp(stone, Math.min(1, Math.max(0, 0.6 + 0.5 * a + 0.45 * b + 0.3 * n.y)));
      c.lerp(iron, 0.3 * step(0.2, 0.55, noise3(x * 2.3 + 40, y * 4.6, z * 2.3 + o)));
      const vein = step(0.09, 0.0, Math.abs(noise3(x * 1.5 + o, y * 2.4 + 9, z * 1.5)));
      c.multiplyScalar(face * (1 - 0.3 * vein) * mix(0.55, 1, step(-0.1, 0.45, y / top)) * (0.92 + 0.16 * b));
      c.r *= tint[0]; c.g *= tint[1]; c.b *= tint[2];
      if (mossy > 0) c.lerp(moss, Math.min(0.92, 1.5 * mossy) * step(0.5, 0.9, n.y + 0.42 * a + 0.3 * b) * step(0.15, 0.5, y / top));
      c.toArray(out, j * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
}

const MAT = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), { id: 'rock-jointed', relief: 1 }, { look: LOOK });
const FACES = { high: [7, 2], medium: [4, 1], low: [2, 0] };

export function createAsset(userParams = {}) {
  const p = {};
  for (const key of Object.keys(params)) p[key] = params[key].default;
  Object.assign(p, userParams);
  for (const [key, s] of Object.entries(params)) {
    if (s.type === 'range') p[key] = Math.max(s.min, Math.min(s.max, Number.isFinite(+p[key]) ? +p[key] : s.default));
    else if (s.type === 'choice') p[key] = s.options.includes(p[key]) ? p[key] : s.default;
    else if (s.type === 'toggle') p[key] = Boolean(p[key]);
  }
  const colours = COLORWAYS[p.colorway], zones = Object.fromEntries(ZONE_KEYS.map((k) => [k, hexOf(userParams[k]) ?? hexOf(colours[k])]));
  const r = rng(p.seed * 31 + 7), [fine, small] = FACES[p.detail], stones = [], chips = [];
  /** a stone `wide` in radius and `high` above the ground, at a place on it; `tone` 0 a cool dark one … 1 a warm light one */
  const lay = (shape, seed, detail, wide, high, x, z, turn, tone, list) => {
    const { geometry: g, cuts } = rockGeometry(seed, detail, shape);
    paint(g, cuts, zones, shape === 'cobbles' ? 0 : p.mossy, [mix(0.62, 1.12, tone), mix(0.62, 1.05, tone), mix(0.64, 0.95, tone)], seed * 3.7);
    const { min, max } = g.boundingBox, k = wide / Math.max(max.x, -min.x, max.z, -min.z), sink = 0.16, ky = high / (max.y + sink), pos = g.attributes.position, nor = g.attributes.normal, n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      // (what is under the ground is pressed flat: it only has to close the gap on a slope)
      const y = (pos.getY(i) + sink) * ky, foot = -0.16 * high;
      pos.setXYZ(i, pos.getX(i) * k, y < foot ? foot + (y - foot) * 0.3 : y, pos.getZ(i) * k);
      n.fromBufferAttribute(nor, i);
      n.set(n.x / k, n.y / ky, n.z / k).normalize();
      nor.setXYZ(i, n.x, n.y, n.z);
    }
    g.boundingBox = null;
    g.rotateY(turn).translate(x, 0, z);
    list.push(g);
  };
  if (p.shape === 'cobbles') {
    // a bed of them, the larger ones toward its middle; `radius` is how far it reaches
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4 + r() * 0.8, d = p.radius * Math.sqrt((i + 0.3) / 30), s = p.radius * mix(0.05 + 0.16 * r() * r(), 0.05, (i / 30) ** 2);
      lay('cobbles', p.seed * 7 + (i % 6), small, s, s * (0.75 + 0.5 * r()) * p.height / 1.5, Math.cos(a) * d, Math.sin(a) * d, r() * 6.3, r(), stones);
    }
  } else if (p.shape === 'cluster') {
    // the largest in the middle, the others round it and leaning on it, smaller toward the edge
    for (let i = 0; i < p.count; i++) {
      const f = i / p.count, a = i * 2.4 + r() * 0.8, d = p.spread * Math.sqrt(f) * (0.8 + 0.3 * r()), s = p.radius * mix(1.15, 0.42, f) * (0.8 + 0.4 * r());
      lay('boulder', p.seed + i * 17, i < 4 ? fine : small, s, (s * p.height * (0.8 + 0.4 * r())) / p.radius, Math.cos(a) * d, Math.sin(a) * d, r() * 6.3, 0.45 + 0.45 * r(), stones);
    }
    for (let i = 0; i < p.chips; i++) {
      const a = r() * Math.PI * 2, d = p.spread * (0.5 + 0.7 * r()), s = p.radius * (0.08 + r() * 0.14);
      lay('boulder', p.seed * 5 + i, small, s, s * (0.6 + r() * 0.5), Math.cos(a) * d, Math.sin(a) * d, r() * 6.3, 0.5 + r() * 0.4, chips);
    }
  } else {
    lay(p.shape, p.seed, fine, p.radius, p.height * SHAPES[p.shape].top, 0, 0, 0, 0.76, stones);
    for (let i = 0; i < p.chips; i++) {
      const a = r() * Math.PI * 2, d = p.radius * (1.12 + r() * 0.85), s = p.radius * (0.1 + r() * 0.2);
      lay('boulder', p.seed * 5 + i, small, s, s * (0.6 + r() * 0.5), Math.cos(a) * d, Math.sin(a) * d, r() * 6.3, 0.5 + r() * 0.4, chips);
    }
  }
  const g = new THREE.Group();
  g.name = `rock-${p.shape}`;
  const mesh = (geo, name, zone) => { const m = new THREE.Mesh(geo, MAT); m.name = name; m.castShadow = m.receiveShadow = true; m.userData.zone = zone; return m; };
  const joined = (list) => { const all = mergeGeometries(list); list.forEach((x) => x.dispose()); return all; };
  if (p.mergeForProduction) g.add(mesh(joined([...stones, ...chips]), 'rock', 'stone'));
  else {
    g.add(mesh(joined(stones), 'stone', 'stone'));
    if (chips.length) { const rest = new THREE.Group(); rest.name = 'chips'; chips.forEach((geo, i) => rest.add(mesh(geo, `chip_${i + 1}`, 'chips'))); g.add(rest); }
  }
  g.userData.params = p;
  return g;
}

export default createAsset;
