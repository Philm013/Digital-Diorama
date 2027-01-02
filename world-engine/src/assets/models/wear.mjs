import * as THREE from 'three';
import { faced } from '../../materials/dress.mjs';
import { MATERIALS, NUMBER } from '../../materials/library.mjs';
import { mark } from '../../materials/marks.mjs';
import { Foliage } from './foliage.mjs';
import { normalsOf } from './normals.mjs';

/**
 * Materials for models put together from many plain pieces of a colour each, like those of water/ and weather/. In the
 * realistic look a piece wears what the zone of its colour is made of: the zones have the same names throughout (wood,
 * stone, rope, ice …), and a module says with its own table, MADE, where its own are of something else. The picture lies
 * along a piece, runs around what is round, and on walls in level courses (attributes `face` and `surf`, see
 * materials/dress.mjs).
 */

/** what the zones are made of: a material of the library, or [material, how much larger than life] */
const MADE_OF = {
  wood: 'wood-oak', woodDark: 'wood-cracked', timber: 'wood-oak', beam: 'wood-cracked', post: 'wood-cracked', deck: 'wood-old', deckDark: 'wood-old', pile: 'wood-old', rail: 'wood-old', log: ['scots-pine-bark', 0.7],
  bark: ['ash-bark', 0.6], trunk: ['ash-bark', 0.6], root: ['ash-bark', 0.4], rootDark: ['ash-bark', 0.4], palm: ['palm-trunk', 0.8], palmDark: ['palm-trunk', 0.8],
  stone: 'rough-grey-boulder', stoneDark: 'rough-grey-boulder', stoneTrough: ['granite-cliff', 0.3], plinth: 'weathered-concrete', millstone: ['granite-cliff', 0.2], mortar: 'rough-lime-render',
  rock: 'granite-cliff', rockDark: 'granite-cliff', rockLight: 'granite-cliff', wetRock: 'wet-sea-cliff', wet: 'wet-sea-cliff', reefRock: 'karst-limestone', bedrock: 'granite-cliff',
  iron: 'metal-iron', ironDark: 'metal-iron', brass: 'metal-brass', bronze: 'aged-bronze', pipe: 'metal-galvanised',
  sand: 'coarse-river-sand', wetSand: 'wet-tidal-sand', sandDark: 'coarse-river-sand', dune: 'fine-dune-sand', seabed: 'coarse-river-sand', pebble: 'river-pebbles',
  soil: 'garden-loam', mud: 'mud', mudWet: 'wet-mud', dirt: 'dry-topsoil', ground: 'lawn-grass', grass: 'lawn-grass', grassDark: 'lawn-grass', moss: 'sheet-moss', clay: 'clay-bank',
  leaf: 'laurel-hedge', leafDark: 'laurel-hedge', leafLight: 'laurel-hedge',
  snow: 'wind-packed-snow', snowShade: 'wind-packed-snow', ice: 'glacier-ice', iceDark: 'glacier-ice', blueIce: 'glacier-ice', underIce: 'glacier-ice', deepIce: 'glacier-ice', floe: 'wind-packed-snow',
  rope: ['manila-rope', 0.5], cloth: 'sailcloth', tent: 'cotton-canvas', tentDark: 'cotton-canvas',
};

const ROW = new Map();
/** { number, scale, along, laid } of an entry of such a table: it lies along the piece, or in level courses */
function madeOf(entry) {
  if (!entry) return null;
  const key = String(entry); let row = ROW.get(key);
  if (!row) {
    const [id, scale = 1] = [entry].flat(), number = NUMBER[id]; if (!number) throw new Error(`there is no material ${id}`);
    const m = MATERIALS[number - 1], along = !!m.grain || m.group === 'weave' || m.group === 'bark';
    ROW.set(key, (row = { number, scale, along, laid: !!m.laid && !along }));
  }
  return row;
}
/** What a triangle of this colour is made of, in a model whose zones have these colours ({ zone: hex }); `name` is that of its piece, which goes before its zone. */
function wearing(zones, own) {
  const c = new THREE.Color(), tones = Object.entries(zones).map(([k, hex]) => [k, ...c.set(hex).toArray().map(Math.sqrt)]), near = new Map();
  return (name, r, g, b) => {
    if (name in own) return madeOf(own[name]);
    const at = [r, g, b].map(Math.sqrt), key = at.reduce((n, v) => n * 256 + Math.round(v * 255), 0);
    if (!near.has(key)) { const [zone] = tones.reduce((best, t) => { const d = Math.hypot(t[1] - at[0], t[2] - at[1], t[3] - at[2]); return d < best[1] ? [t[0], d] : best; }, ['', Infinity]); near.set(key, madeOf(zone in own ? own[zone] : MADE_OF[zone])); }
    return near.get(key);
  };
}

/** the middle of a piece, and the way it is longest */
function length(p, from, to) {
  let x = 0, y = 0, z = 0; const n = to - from, s = [0, 0, 0, 0, 0, 0];
  for (let i = from * 3; i < to * 3; i += 3) { x += p[i]; y += p[i + 1]; z += p[i + 2]; }
  x /= n; y /= n; z /= n;
  for (let i = from * 3; i < to * 3; i += 3) { const a = p[i] - x, b = p[i + 1] - y, c = p[i + 2] - z; s[0] += a * a; s[1] += a * b; s[2] += a * c; s[3] += b * b; s[4] += b * c; s[5] += c * c; }
  let way = [0.37, 0.61, 0.7], l = 0;
  for (let k = 0; k < 24; k++) { way = [s[0] * way[0] + s[1] * way[1] + s[2] * way[2], s[1] * way[0] + s[3] * way[1] + s[4] * way[2], s[2] * way[0] + s[4] * way[1] + s[5] * way[2]]; l = Math.hypot(...way) || 1; way = way.map((v) => v / l); }
  // (as long one way as another, like a square plate: along its sides)
  if (l < (s[0] + s[3] + s[5] - l) * 1.25) { const most = Math.max(s[0], s[3], s[5]); way = most === s[0] ? [1, 0, 0] : most === s[3] ? [0, 1, 0] : [0, 0, 1]; }
  return { at: [x, y, z], way };
}

const UP = [0, 1, 0], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** lays its material on each triangle of a piece: where it is on its face, and what it is made of */
function lay(p, c, wide, from, to, of, seed, face, surf) {
  const { at, way } = length(p, from, to), side = unit(cross(Math.abs(way[1]) < 0.9 ? UP : [0, 0, 1], way)), over = cross(way, side);
  for (let t = from; t < to; t += 3) {
    const tone = (k) => (c[t * wide + k] + c[(t + 1) * wide + k] + c[(t + 2) * wide + k]) / 3, made = of(tone(0), tone(1), tone(2));
    if (!made) continue;
    const q = [0, 1, 2].map((k) => less([p[(t + k) * 3], p[(t + k) * 3 + 1], p[(t + k) * 3 + 2]], at)), f = unit(cross(less(q[1], q[0]), less(q[2], q[0]))), deep = dot(q[0], f);
    let u, v, du = 0, dv = 0;
    if (made.along) {
      // (along the piece, and around it as far as the side it is on)
      const a = dot(way, f);
      if (Math.abs(a) < 0.9) { u = unit([way[0] - f[0] * a, way[1] - f[1] * a, way[2] - f[2] * a]); v = cross(f, u); dv = deep * Math.atan2(dot(f, over), dot(f, side)); } else { u = side; v = over; }
    } else if (made.laid && Math.abs(f[1]) < 0.97) { u = unit(cross(UP, f)); v = cross(f, u); du = deep * Math.atan2(f[0], f[2]); } else {
      const x = Math.abs(f[0]), y = Math.abs(f[1]), z = Math.abs(f[2]);
      u = x > y && x > z ? [0, 0, 1] : [1, 0, 0]; v = y >= x && y >= z ? [0, 0, 1] : UP;
    }
    for (let k = 0; k < 3; k++) { const i = (t + k) * 4; face[i] = (dot(q[k], u) + du) / made.scale; face[i + 1] = (dot(q[k], v) + dv) / made.scale; mark(surf, i, made.number, seed); }
  }
}

/** the material of such pieces in the realistic look, in place of the `plain` one that all models of its kit share (what the kit let at the shader goes along); one that sways in the wind of its model is that model's own already */
function wornLike(plain) {
  if (plain.userData.uniforms) return faced(Object.assign(plain, { flatShading: false }));
  // (without the weather, if one of those models stands in it: sky/surface.ts)
  const { onBeforeCompile, customProgramCacheKey } = plain.onBeforeCompile.before ?? plain;
  return faced(Object.assign(plain.clone(), { flatShading: false, onBeforeCompile, customProgramCacheKey }));
}
/** pieces with these names are leaves, and grow as such (foliage.mjs) */
const LEAVES = new Set(['canopy', 'crown', 'bush', 'pine', 'strand']);
/** Takes the leaves among its pieces out of a mesh ([from, to, name] in points), and lets photographed ones grow in their place. */
function leafed(o, leaves) {
  const { position, color } = o.geometry.attributes, p = position.array, clumps = [], box = new THREE.Box3(), at = new THREE.Vector3(), foliage = new Foliage(leaves.length);
  for (const [from, to, name] of leaves) {
    box.makeEmpty(); for (let i = from; i < to; i++) box.expandByPoint(at.fromArray(p, i * 3));
    const hex = new THREE.Color().fromArray(color.array, from * color.itemSize).getHex(), middle = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    if (name === 'pine') { for (const [s, reach] of [[0.06, 0.95], [0.36, 0.72], [0.66, 0.45]]) foliage.storey(new THREE.Vector3(middle.x, box.min.y + s * r.y * 2, middle.z), Math.max(r.x, r.z) * reach, hex, middle); } else if (name === 'strand') foliage.strand(new THREE.Vector3(middle.x, box.max.y, middle.z), r.y * 2, hex, middle.clone().setY(box.max.y)); else clumps.push({ middle, r, hex });
  }
  for (const c of clumps) foliage.clump(c, clumps, c.r.x * 0.85);
  return foliage.meshes();
}
/** a mesh's geometry with only these of its pieces */
function only(g, pieces) {
  const out = new THREE.BufferGeometry(), n = pieces.reduce((sum, [from, to]) => sum + to - from, 0);
  for (const [name, a] of Object.entries(g.attributes)) { const list = new a.array.constructor(n * a.itemSize); let at = 0; for (const [from, to] of pieces) { list.set(a.array.subarray(from * a.itemSize, to * a.itemSize), at); at += (to - from) * a.itemSize; } out.setAttribute(name, new THREE.BufferAttribute(list, a.itemSize, a.normalized)); }
  return out;
}
/**
 * Dresses a model of plain pieces: its solid meshes, whose points carry the colours of its `zones` ({ zone: hex }). `own` is
 * its own table. A mesh of many pieces says where each ends, and what it is called (geometry.userData.pieces: [points, name]).
 */
export function wear(root, zones, own = {}) {
  const made = wearing(zones, own), meshes = [], worn = new Map(); let k = 0;
  root.traverse((o) => { const g = o.geometry, m = o.material; if (o.isMesh && !g.index && g.attributes.color && m.isMeshStandardMaterial && m.vertexColors && !m.transparent && (!m.userData.uniforms || g.attributes.aSway)) meshes.push(o); });
  for (const o of meshes) {
    let end = 0, pieces = (o.geometry.userData.pieces ?? [[o.geometry.attributes.position.count, '']]).map(([points, name]) => [end, (end += points), name]);
    const leaves = pieces.filter(([, , name]) => LEAVES.has(name));
    if (leaves.length) { for (const m of leafed(o, leaves)) o.parent.add(m); pieces = pieces.filter((one) => !leaves.includes(one)); if (!pieces.length) { o.removeFromParent(); continue; } o.geometry = only(o.geometry, pieces); let at = 0; pieces = pieces.map(([from, to, name]) => [at, (at += to - from), name]); }
    const g = o.geometry, { position, color } = g.attributes, p = position.array, n = position.count, face = new Float32Array(n * 4), surf = new Uint8Array(n * 4), over = new Map(); let whole = 0;
    for (const [from, to, name] of pieces) lay(p, color.array, color.itemSize, from, to, (r, v, b) => made(name, r, v, b), (++k * 0.618034) % 1, face, surf);
    for (let t = 0; t < n; t += 3) {
      const i = t * 3, area = Math.hypot(...cross([p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]])) / 2, number = surf[t * 4] | ((surf[t * 4 + 3] >> 6) << 8) | ((surf[t * 4 + 1] >> 6) << 10);
      whole += area; if (number) over.set(number, (over.get(number) ?? 0) + area);
    }
    g.setAttribute('face', new THREE.BufferAttribute(face, 4)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(normalsOf(p), 3));
    g.userData.photos = [...over.keys()].sort((a, b) => over.get(b) - over.get(a)); g.userData.small = g.userData.photos.filter((number) => over.get(number) > Math.min(6, whole * 0.03)).length;
    if (!worn.has(o.material)) worn.set(o.material, wornLike(o.material));
    o.material = worn.get(o.material);
  }
  return root;
}
