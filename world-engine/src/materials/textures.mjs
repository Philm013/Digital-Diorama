import * as THREE from 'three';
import { learn, MATERIALS, rowOf } from './library.mjs';
import { fileOf } from './files.mjs';
import { filesOf } from './maker.mjs';
import { shownColour, wornBy } from './dress.mjs';
import { dirtAt, numberAt, seedAt } from './marks.mjs';
import { leavesOf } from './leaves.mjs';

/**
 * A model with its materials as ordinary textures, for a file that other programs open (a GLB): the shader that lays
 * them on does not go along. Every triangle gets the part of the picture `dress.mjs` shows there, laid along the side it
 * faces most, and the pictures are the usual ones: colour, normals, and shade, roughness and metal in one. A picture holds
 * how much lighter and darker than its mean each spot is, and the colour stays in the material, or in the points where
 * they differ, so one picture does for a brick in all its colours. What is painted itself, like a bird, keeps its own
 * picture and its coordinates, and gets the relief, the shade and the roughness over it, by coordinates of their own.
 * What only the shader can do stays behind: worn edges, splashes of dirt, a relief one can look into, the patterns in a
 * stone, a tile whose repeat does not show.
 */

const AXES = ['x', 'y', 'z'], SIDES = 8;
/** how many times lighter than its mean a picture can be, by what the lightest colour asked for leaves room for */
const GAINS = [4, 3, 2.25, 1.7, 1.3, 1];
const lightOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
/** the linear light of a byte, and the byte of a linear light (by its square root, in 4096 steps) */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const BYTES = Uint8Array.from({ length: 4097 }, (_, i) => { const light = (i / 4096) ** 2; return Math.round(255 * (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055)); });
const byteOf = (light) => BYTES[Math.round(Math.sqrt(Math.min(1, light)) * 4096)];

/** how far a colour is from the hue of a picture whose mean is `mean`: 0 the same, 1 and more quite another */
function unlike(tone, mean) {
  const l = Math.max(lightOf(...tone), 0.004), m = Math.max(lightOf(...mean), 0.004);
  return Math.hypot(tone[0] / l - mean[0] / m, tone[1] / l - mean[1] / m, tone[2] / l - mean[2] / m);
}
/** the share of a photograph's own hues that a colour keeps, in quarters */
const nearness = (tone, mean, leaf) => Math.round((leaf ? (1 - ease(0.35, 1.3, unlike(tone, mean))) * 0.85 : 1 - ease(0.1, 0.48, unlike(tone, mean) * 0.5)) * 4) / 4;

/** what sets the pictures of a material apart from all others: its id and what was ordered, or the file of a sheet of leaves */
const nameOf = (m) => (m.order ? `${m.id} ${JSON.stringify(m.order)}` : m.id ?? m.file);

/** the points a bucket of triangles needs, each once for every way a picture lies on it (`side`: 0 to 6, or -1 for one of its own); `over`: where the second picture lies, if there are two */
class Points {
  constructor() { this.at = new Map(); this.from = []; this.index = []; this.uv = []; this.over = []; this.tone = []; }
  add(v, side, uv, tone, over) {
    const key = v * SIDES + side;
    let n = this.at.get(key);
    if (n === undefined) {
      n = this.from.length;
      if (side >= 0) this.at.set(key, n);
      this.from.push(v); this.uv.push(...uv); this.tone.push(...tone(v)); if (over) this.over.push(...over);
    }
    this.index.push(n);
  }
}

const P = new THREE.Vector3(), Q = new THREE.Vector3(), R = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
/** the way a whole picture is laid on a mesh (the coordinates of dress.mjs), three corners at a time: [side, u, v] each */
function layer(mesh, fit) {
  const { position, uv } = mesh.geometry.attributes, { m, wrap, axis, seed } = fit, s = 1 / (m.size * fit.scale), cos = Math.cos(fit.turn), sin = Math.sin(fit.turn);
  const moved = m.laid ? [0, 0] : m.grain ? [seed * 5.37, seed * 3.1] : [seed * 13.71, seed * 7.93];
  const out = (x, y) => [x + moved[0], -(y + moved[1])], turned = (x, y) => out(cos * x + sin * y, cos * y - sin * x);
  if (wrap === 'uv' && uv) return (tri) => tri.map((v) => [0, turned(uv.getX(v) / fit.scale, uv.getY(v) / fit.scale)]);
  S.setFromMatrixScale(mesh.matrixWorld);
  if (mesh.isInstancedMesh && mesh.count) { mesh.getMatrixAt(0, M); S.multiply(P.setFromMatrixScale(M)); }
  const size = S.clone(), times = wrap === 'around' ? fit.times(mesh) : 0;
  // the axes in the order the projection reads them
  const order = wrap === 'around' ? (axis === 'x' ? 'yxz' : axis === 'z' ? 'xzy' : 'xyz') : axis === 'y' ? 'yxz' : axis === 'z' ? 'zyx' : 'xyz';
  const read = (v, to) => { P.fromBufferAttribute(position, v).multiply(size); return to.set(P[order[0]], P[order[1]], P[order[2]]); };
  const at = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], mirrored = order === 'xyz' ? 1 : -1;
  return (tri) => {
    tri.forEach((v, i) => read(v, at[i]));
    const facing = Q.subVectors(at[1], at[0]).cross(R.subVectors(at[2], at[0])).multiplyScalar(mirrored);
    if (wrap === 'around') {
      if (Math.abs(facing.y) > facing.length() * 0.675) return at.map((q) => [0, out(q.x * s, q.z * s)]);
      // round the axis, all three on the same turn; a tip has the middle of its edge's
      const near = Math.max(size.x, size.y, size.z) * 1e-6, tip = at.map((q) => Math.hypot(q.x, q.z) < near), g = at.map((q) => Math.atan2(q.x, q.z) / (Math.PI * 2));
      const known = g.filter((_, i) => !tip[i]), over = known.length && Math.max(...known) - Math.min(...known) > 0.5;
      const laps = g.map((turn, i) => (over && !tip[i] && turn < 0 ? 1 : 0)), middle = known.reduce((sum, _, i) => sum + _ / known.length, 0) + (over ? laps.reduce((a, b) => a + b, 0) / known.length : 0);
      return at.map((q, i) => { const x = (tip[i] ? middle : g[i] + laps[i]) * times, y = q.y * s; return [tip[i] ? -1 : 1 + laps[i], m.grain ? out(y, -x) : out(x, y)]; });
    }
    const [x, y, z] = AXES.map((a) => Math.abs(facing[a])), side = x >= y && x >= z ? 0 : y >= z ? 1 : 2, g = Math.sign(facing[AXES[side]]) || 1;
    return at.map((q) => [side * 2 + (g < 0 ? 1 : 0), side === 0 ? turned(-q.z * g * s, q.y * s) : side === 1 ? turned(q.x * s, -q.z * g * s) : turned(q.x * g * s, q.y * s)]);
  };
}

/** how rough a surface is by itself at a point, as the shader has it before it wears anything: the alpha of its own picture says so, or the fourth part of its points' colours */
function roughness({ roughness: all, map, vertexColors }, { color, uv }) {
  const { data, width, height } = map?.image ?? {}, texel = (x, size) => Math.min(size - 1, Math.floor((x - Math.floor(x)) * size));
  if (data && uv) return (v) => (all * data[(texel(uv.getY(v), height) * width + texel(uv.getX(v), width)) * 4 + 3]) / 255;
  return vertexColors && color?.itemSize === 4 ? (v) => all * Math.max(color.getW(v), 0.12) : () => all;
}

/**
 * What a mesh's triangles wear: [{ source (their material), m (a row of the library, or a picture of leaves), near, points, … }],
 * or null for a mesh that wears nothing of the library. Where its surface is too smooth for what it wears (`where`), such as
 * an eye or a wet nose, it is `bare`: how rough it is there.
 */
function bucketsOf(mesh) {
  const { geometry } = mesh, { position, color, face, surf } = geometry.attributes, { index } = geometry;
  const total = index ? index.count : position.count, corner = index ? (i) => index.getX(i) : (i) => i, several = Array.isArray(mesh.material);
  const buckets = new Map(), c = new THREE.Color(), known = new Map();
  let worn = false;
  for (const { start, count, materialIndex } of several ? geometry.groups : [{ start: 0, count: total, materialIndex: 0 }]) {
    const source = several ? mesh.material[materialIndex] : mesh.material;
    if (!source) continue;
    const by = wornBy(source), leaf = leavesOf(source), fit = by && !by.pieces ? by : null, pieces = by?.pieces && face && surf, toned = source.vertexColors && color;
    worn ||= !!(leaf || fit || pieces);
    const paint = (v) => (toned ? [color.getX(v), color.getY(v), color.getZ(v)] : [1, 1, 1]), asked = (v) => c.setRGB(...paint(v)).multiply(source.color).toArray();
    const tone = fit ? (v) => asked(v).map((x, a) => mix(fit.m.mean[a], x, fit.tint)) : leaf ? asked : paint;
    const lay = fit && layer(mesh, fit), keep = geometry.attributes.uv ? (v) => [geometry.attributes.uv.getX(v), geometry.attributes.uv.getY(v)] : () => [0, 0];
    const painted = !!(fit && source.map && geometry.attributes.uv), rough = fit?.where > 0 ? roughness(source, geometry.attributes) : null;
    // a piece of a building: its own place in its picture, its colour as the photograph takes it, a little unlike the next, and darker in corners and where it is dirty
    const pieceTone = (v, m) => {
      const want = asked(v), key = `${m.id}${want.map((x) => Math.round(x * 512))}`;
      if (!known.has(key)) known.set(key, shownColour(m.id, want));
      const seed = seedAt(surf, v), shut = 1 - 0.6 * surf.getZ(v), dirt = dirtAt(surf, v) * 0.8 * 0.7 * 0.85, own = m.laid ? 0 : 1;
      return known.get(key).map((x, i) => { const y = x * (1 + (((seed * [91.7, 57.3, 131.9][i]) % 1) - 0.5) * [0.12, 0.1, 0.11][i] * own) * shut; return mix(y, y * [0.5, 0.45, 0.37][i] + [0.011, 0.01, 0.006][i], dirt); });
    };
    const bucket = (key, make) => { let b = buckets.get(key); if (!b) buckets.set(key, (b = { source, points: new Points(), ...make() })); return b; };
    for (let i = Math.max(start, geometry.drawRange.start), end = Math.min(start + count, total, geometry.drawRange.start + geometry.drawRange.count); i + 2 < end; i += 3) {
      const tri = [corner(i), corner(i + 1), corner(i + 2)];
      if (pieces) {
        const m = MATERIALS[numberAt(surf, tri[0]) - 1];
        if (m) {
          const near = nearness(pieceTone(tri[0], m), m.mean), b = bucket(`${source.uuid}|${m.id}|${near}`, () => ({ m, near, relief: 1 }));
          for (const v of tri) { const move = m.laid ? 0 : seedAt(surf, v); b.points.add(v, 0, [face.getX(v) / m.size + move * 13.71, -(face.getY(v) / m.size + move * 7.93)], (at) => pieceTone(at, m)); }
          continue;
        }
      }
      const own = rough ? tri.reduce((sum, v) => sum + rough(v) / 3, 0) : 1, bare = rough && own < fit.where ? Math.max(0.05, Math.round(own * 10) / 10) : null;
      if (bare !== null) { const b = bucket(`${source.uuid}|${bare}`, () => ({ bare })); for (const v of tri) b.points.add(v, 0, keep(v), paint, [0, 0]); continue; }
      const b = bucket(source.uuid, () => (fit ? { m: fit.m, fit, painted, relief: fit.relief } : leaf ? { m: leaf, leaf } : {})), places = lay?.(tri);
      const add = (v, k) => b.points.add(v, places ? places[k][0] : 0, places && !painted ? places[k][1] : keep(v), tone, painted ? places[k][1] : undefined);
      tri.forEach(add);
      // (a leaf is lit as its crown is, on both sides: other programs turn the light round on the back of a face, so it gets one of its own)
      if (leaf) [tri[0], tri[2], tri[1]].forEach(add);
    }
  }
  return worn ? [...buckets.values()] : null;
}

/** an attribute's values for a new list of points */
function taken(attribute, from) {
  const { itemSize: n, normalized, array } = attribute, loose = attribute.isInterleavedBufferAttribute, to = loose ? new Float32Array(from.length * n) : new array.constructor(from.length * n);
  from.forEach((v, i) => { for (let k = 0; k < n; k++) to[i * n + k] = loose ? attribute.getComponent(v, k) : array[v * n + k]; });
  return new THREE.BufferAttribute(to, n, loose ? false : normalized);
}

/** A mesh without photographs, and without what a building's pieces say of theirs. */
function bare(geometry) {
  const g = new THREE.BufferGeometry();
  for (const [key, attribute] of Object.entries(geometry.attributes)) if (key !== 'face' && key !== 'surf') g.setAttribute(key, attribute);
  return Object.assign(g, { name: geometry.name, index: geometry.index, groups: geometry.groups, morphAttributes: geometry.morphAttributes, morphTargetsRelative: geometry.morphTargetsRelative });
}
/**
 * What a machine's points say of their surface (models/surfaces.mjs), for a file: one picture for all of them, with a
 * texel for each finish there is (its clear coat, how rough and how metallic it is), and one with the light it gives.
 * A lamp shines as it does by day.
 */
class Finishes {
  constructor() { this.texels = new Map(); this.meshes = []; this.materials = new Map(); this.brightest = 2.2; }
  /** a mesh's { geometry, material }; its texture coordinates come with the pictures */
  of({ geometry, material: source }) {
    const { surf, color } = geometry.attributes, g = bare(geometry), cells = new Uint16Array(surf.count), tones = color.clone();
    for (let i = 0; i < surf.count; i++) {
      const light = surf.getW(i), rgb = [color.getX(i), color.getY(i), color.getZ(i)], screen = light > 0.9;
      const glow = screen ? rgb.map((x) => 1.35 * x ** 1.35) : rgb.map((x) => (light > 0.1 ? x * (light >= 0.6 ? 2.2 : 0.3) : 0));
      if (screen) tones.setXYZ(i, ...rgb.map((x) => x * 0.12));
      const texel = [surf.getZ(i), surf.getX(i), surf.getY(i)].map((x) => Math.round(x * 255)).concat(glow.map((x) => byteOf(x / this.brightest))), key = texel.join();
      if (!this.texels.has(key)) this.texels.set(key, { at: this.texels.size, texel });
      cells[i] = this.texels.get(key).at;
    }
    g.setAttribute('color', tones);
    if (!this.materials.has(source)) this.materials.set(source, Object.assign(source.clone(), { roughness: 1, metalness: 1 }));
    this.meshes.push({ g, cells });
    return { geometry: g, material: this.materials.get(source) };
  }
  paint() {
    if (!this.meshes.length) return;
    const list = [...this.texels.values()].map(({ texel }) => texel), wide = Math.min(1024, 2 ** Math.ceil(Math.log2(list.length))), high = 2 ** Math.ceil(Math.log2(Math.max(1, list.length / wide)));
    const sheet = (from) => {
      const t = picture(wide, high, (to) => { for (let i = 0; i < wide * high; i++) { const texel = list[Math.min(i, list.length - 1)]; for (let k = 0; k < 3; k++) to[i * 4 + k] = texel[from + k]; to[i * 4 + 3] = 255; } });
      return Object.assign(t, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, userData: { mimeType: 'image/png' } });
    };
    const finish = sheet(0), glow = list.some((texel) => texel[3] + texel[4] + texel[5]) ? Object.assign(sheet(3), { colorSpace: THREE.SRGBColorSpace }) : null;
    for (const m of this.materials.values()) {
      m.roughnessMap = m.metalnessMap = finish;
      if (m.clearcoat > 0) m.clearcoatMap = finish;
      if (glow) { m.emissiveMap = glow; m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = this.brightest; }
    }
    for (const { g, cells } of this.meshes) {
      const uv = new Float32Array(cells.length * 2);
      cells.forEach((at, i) => { uv[i * 2] = ((at % wide) + 0.5) / wide; uv[i * 2 + 1] = (Math.floor(at / wide) + 0.5) / high; });
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
  }
}
/** A mesh's { geometry, material } with texture coordinates; `materialFor` makes a material from a bucket. */
function relaid(mesh, buckets, materialFor) {
  const { geometry } = mesh, g = new THREE.BufferGeometry(), materials = [], sum = (key) => buckets.reduce((n, { points }) => n + points[key].length, 0);
  const all = sum('from'), from = new Uint32Array(all), uv = new Float32Array(all * 2), over = buckets.some((b) => b.painted) ? new Float32Array(all * 2) : null, tones = new Float32Array(all * 3), index = new Uint32Array(sum('index'));
  let first = 0, start = 0;
  g.name = geometry.name;
  for (const b of buckets) {
    const { points, m } = b, n = points.from.length;
    const low = [1, 1, 1], high = [0, 0, 0], mean = [0, 0, 0];
    for (let i = 0; i < n * 3; i++) { const x = points.tone[i], a = i % 3; if (x < low[a]) low[a] = x; if (x > high[a]) high[a] = x; mean[a] += x / n; }
    const one = high.every((x, a) => x - low[a] < 0.004), most = Math.max(...high), gain = m && !b.painted ? GAINS.find((k) => k * most <= 1) ?? 1 : 1;
    if (m) { b.near ??= nearness(mean, m.mean, b.leaf); b.gain = gain; b.colour = one ? mean.map((x) => Math.min(1, x * gain)) : null; }
    from.set(points.from, first); uv.set(points.uv, first * 2); if (b.painted) over.set(points.over, first * 2);
    for (let i = 0; i < n * 3; i++) tones[first * 3 + i] = m ? (one ? 1 : Math.min(1, points.tone[i] * gain)) : points.tone[i];
    points.index.forEach((i, k) => { index[start + k] = first + i; });
    g.addGroup(start, points.index.length, materials.length);
    materials.push(m || b.bare ? materialFor(b) : b.source);
    first += n; start += points.index.length;
  }
  for (const [key, attribute] of Object.entries(geometry.attributes)) if (!/^(face|surf|color|tangent|uv\d*)$/.test(key)) g.setAttribute(key, taken(attribute, from));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (over) g.setAttribute('uv1', new THREE.BufferAttribute(over, 2));
  if (tones.some((x) => x < 0.999)) g.setAttribute('color', new THREE.BufferAttribute(tones, 3));
  for (const [key, list] of Object.entries(geometry.morphAttributes)) g.morphAttributes[key] = list.map((attribute) => taken(attribute, from));
  g.morphTargetsRelative = geometry.morphTargetsRelative;
  g.setIndex(new THREE.BufferAttribute(all > 65535 ? index : Uint16Array.from(index), 1));
  if (materials.length === 1) g.clearGroups();
  return { geometry: g, material: materials.length === 1 ? materials[0] : materials };
}

async function pixels(from) {
  let blob = from;
  if (!(from instanceof Blob)) { const r = await fetch(from); if (!r.ok) throw new Error(`${r.status} for ${from}`); blob = await r.blob(); }
  const image = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const context = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0); image.close();
  return context.getImageData(0, 0, context.canvas.width, context.canvas.height);
}
function picture(width, height, paint, { alpha = false } = {}) {
  const canvas = new OffscreenCanvas(width, height), context = canvas.getContext('2d', { alpha }), image = context.createImageData(width, height);
  paint(image.data); context.putImageData(image, 0, 0);
  const t = new THREE.Texture(canvas);
  t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  if (!alpha) t.userData.mimeType = 'image/jpeg';
  return t;
}
/** the picture as shares of its mean, a `gain`th of them: with its own hues, or only its light and dark, or between; `solid` says how much there is at a spot */
function colours({ data, width, height }, { mean, near, gain, shade, solid, leaf }) {
  const light = lightOf(...mean);
  const t = picture(width, height, (to) => {
    for (let i = 0; i < data.length; i += 4) {
      const r = LINEAR[data[i]], g = LINEAR[data[i + 1]], b = LINEAR[data[i + 2]], k = shade ? shade(i >> 2, width) / gain : 1 / gain, l = (lightOf(r, g, b) / light) * (1 - near);
      to[i] = byteOf((l + (r / mean[0]) * near) * k); to[i + 1] = byteOf((l + (g / mean[1]) * near) * k); to[i + 2] = byteOf((l + (b / mean[2]) * near) * k);
      to[i + 3] = leaf ? data[i + 3] : solid ? 255 * solid(i >> 2, width) : 255;
    }
    if (leaf || solid) spread(to, width, height);
  }, { alpha: !!(leaf || solid) });
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** what is cut away takes the colour of the leaves beside it, so that no dark rim shows round them from afar (a trace of alpha keeps it) */
function spread(d, width, height) {
  const TRACE = 24, mean = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { n++; mean[0] += d[i]; mean[1] += d[i + 1]; mean[2] += d[i + 2]; }
  let edge = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= TRACE * 2) edge.push(i);
  for (let ring = 0; ring < 6; ring++) {
    const next = [];
    for (const i of edge) {
      const x = (i >> 2) % width, y = Math.floor((i >> 2) / width);
      for (const [ok, j] of [[x > 0, i - 4], [x < width - 1, i + 4], [y > 0, i - width * 4], [y < height - 1, i + width * 4]]) if (ok && d[j + 3] < TRACE) { d[j] = d[i]; d[j + 1] = d[i + 1]; d[j + 2] = d[i + 2]; d[j + 3] = TRACE; next.push(j); }
    }
    edge = next;
  }
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < TRACE) { d[i] = mean[0] / n; d[i + 1] = mean[1] / n; d[i + 2] = mean[2] / n; d[i + 3] = TRACE; }
}

/** the six pictures of a maps file: how a spot leans (x, y), its height (or how solid it is), then its roughness, shade, and metal, glow or how clear it is */
const TILE = 512, tile = ({ data, width }, col, row) => (x, y) => data[((y + row * TILE) * width + x + col * TILE) * 4];

/**
 * Turns the materials that a model and all in it wear into ordinary textures, in place: meshes get new geometries and
 * materials, and the old ones stay as they are for whoever else uses them. Resolves to the names of those whose pictures
 * could not be had: their surfaces keep their plain colours.
 */
export async function asTextures(root) {
  root.updateMatrixWorld(true);
  const made = new Map(), wanted = new Map(), missing = [], finishes = new Finishes(), meshes = [], laid = new Map(), drawn = new Map();
  root.traverseVisible((o) => { if (o.isMesh && o.geometry?.attributes.position) meshes.push(o); });
  // (what has no files is made first: the colour of one that was ordered otherwise is known only then)
  const worn = new Set(meshes.flatMap(({ material, geometry }) => [material].flat().map((m) => m && wornBy(m)).flatMap((by) => (by?.pieces ? geometry.userData.photos ?? [] : by?.number ?? []))));
  await Promise.all([...worn].map((number) => [number, rowOf(number)]).filter(([, m]) => m?.made && (m.order || !m.shift)).map(async ([number, m]) => {
    try { const got = await filesOf(m.id, m.order ?? null, 1024, !!m.grain); learn(number, got.info); drawn.set(nameOf(m), got); } catch (e) { drawn.set(nameOf(m), { failed: e }); }
  }));
  const materialFor = (b) => {
    const { source, m, leaf, near, gain, colour, relief, fit, painted, bare } = b;
    if (bare) {
      const key = `${source.uuid}|${bare}`;
      if (!made.has(key)) { const plain = Object.assign(source.clone(), { roughness: bare }); delete plain.userData.photo; made.set(key, plain); }
      return made.get(key);
    }
    const metal = !leaf && fit?.own ? source.metalness : null, rough = leaf ? 0 : Math.round(((fit?.rough ?? 0) + (fit?.own ? source.roughness - m.rough : 0)) * 50) / 50;
    const key = [source.uuid, nameOf(m), near, gain, colour?.map((x) => Math.round(x * 1000)) ?? 'points', relief].join('|');
    if (made.has(key)) return made.get(key);
    const plain = source.isMeshStandardMaterial ? source.clone() : new THREE.MeshStandardMaterial({ side: source.side, transparent: source.transparent, opacity: source.opacity, alphaTest: source.alphaTest });
    delete plain.userData.photo; delete plain.userData.sheet;
    if (leaf) plain.side = THREE.FrontSide;
    plain.name = fit ? source.name || m.name : m.name ?? source.name;
    plain.vertexColors = !colour;
    plain.color.setRGB(...(colour ?? [1, 1, 1]));
    made.set(key, plain);
    const name = nameOf(m);
    if (!wanted.has(name)) wanted.set(name, { m, leaf, wear: [] });
    wanted.get(name).wear.push({ plain, near, gain, rough, metal, relief, glow: fit?.glow ?? 1, painted });
    return plain;
  };
  for (const mesh of meshes) {
    // (what is drawn many times, equally large, stays one shape in the file)
    const key = [mesh.geometry.uuid, ...[mesh.material].flat().map((m) => m?.uuid), ...S.setFromMatrixScale(mesh.matrixWorld).toArray().map((x) => x.toFixed(4)), mesh.isInstancedMesh].join('|');
    if (!laid.has(key)) {
      const buckets = bucketsOf(mesh), { face, surf, color } = mesh.geometry.attributes;
      laid.set(key, buckets ? relaid(mesh, buckets, materialFor) : surf && !face && color && !Array.isArray(mesh.material) ? finishes.of(mesh) : surf ? { geometry: bare(mesh.geometry) } : null);
    }
    Object.assign(mesh, laid.get(key));
  }
  finishes.paint();

  for (const [name, { m, leaf, wear }] of wanted) {
    try {
      const got = drawn.get(name); if (got?.failed) throw got.failed;
      const [photo, maps] = await Promise.all(leaf ? [pixels(name)] : got ? [pixels(got.colour), pixels(got.maps)] : [pixels(fileOf(name)), pixels(fileOf(`${name}.maps`))]), slots = new Map();
      const once = (key, make) => { if (!slots.has(key)) slots.set(key, make()); return slots.get(key); };
      // (the same picture by the second coordinates, where the first are for what is painted)
      const laid = (painted, key, make) => (painted ? once(`${key}|over`, () => Object.assign(once(key, make).clone(), { channel: 1 })) : once(key, make));
      const metallic = !m.holds && (m.metal ?? 0) > 0.02, shines = maps && m.holds === 'glow' ? tile(maps, 2, 1) : null, clear = maps && m.holds === 'through' ? tile(maps, 2, 1) : null;
      const open = maps && !metallic && !shines && !clear ? tile(maps, 1, 1) : null, covers = maps && m.open !== undefined ? tile(maps, 2, 0) : null;
      // (a point of the colour picture, in the maps, which may be smaller)
      const read = (of) => of && ((i, width) => { const k = TILE / width; return of(((i % width) * k) | 0, (Math.floor(i / width) * k) | 0) / 255; }), glowing = read(shines), shaded = read(open), solid = read(covers);
      for (const { plain, near, gain, rough, metal, relief, glow, painted } of wear) {
        // (the shade in the joints darkens the sun's light a little and the sky's a lot: the first is in the colour, the rest in the shade)
        const shade = shaded ? (i, width) => mix(0.72, 1, shaded(i, width)) : glowing ? (i, width) => 1 - glowing(i, width) : null;
        if (!painted) plain.map = once(`${near}|${gain}`, () => colours(photo, { mean: m.mean, near, gain, shade, leaf, solid: clear && plain.transmission > 0 ? null : solid }));
        if (leaf) continue;
        if (glowing) { plain.emissiveMap = once('glow', () => colours(photo, { mean: [1, 1, 1], near: 1, gain: 1, shade: glowing })); plain.emissive.setRGB(1, 1, 1); plain.emissiveIntensity = (m.look?.glow ?? 2.2) * glow; }
        if (clear && plain.transmission > 0) plain.transmissionMap = once('clear', () => picture(TILE, TILE, (to) => { for (let i = 0; i < TILE * TILE; i++) { to[i * 4] = to[i * 4 + 1] = to[i * 4 + 2] = clear(i % TILE, (i / TILE) | 0); to[i * 4 + 3] = 255; } }));
        // (a closed thing with a few holes hides its own far side; a net is so thin that only soft edges keep its threads from afar)
        else if (solid) Object.assign(plain, { side: THREE.DoubleSide, blending: THREE.NormalBlending, alphaToCoverage: false }, m.open > 0.45 && !m.look?.sheer && !clear ? { alphaTest: 0.5, transparent: false, depthWrite: true } : { alphaTest: 0, transparent: true, depthWrite: false });
        const [x, y, r] = [tile(maps, 0, 0), tile(maps, 1, 0), tile(maps, 0, 1)], metals = metallic && tile(maps, 2, 1), own = m.metal ?? 0;
        if (relief > 0) {
          plain.normalMap = laid(painted, 'normals', () => picture(TILE, TILE, (to) => { for (let i = 0; i < TILE * TILE; i++) { const a = x(i % TILE, (i / TILE) | 0), b = y(i % TILE, (i / TILE) | 0); to[i * 4] = a; to[i * 4 + 1] = b; to[i * 4 + 2] = 127.5 + 127.5 * Math.sqrt(Math.max(0, 1 - (a / 127.5 - 1) ** 2 - (b / 127.5 - 1) ** 2)); to[i * 4 + 3] = 255; } }));
          plain.normalScale.set(relief, -relief);
        }
        const metalAt = (k) => (metal === null || Math.abs(metal - own) < 0.01 ? k : metal < own ? (k * metal) / own : mix(k, 1, (metal - own) / Math.max(1 - own, 0.001)));
        plain.aoMap = plain.roughnessMap = plain.metalnessMap = laid(painted, `${rough}|${metal}`, () => picture(TILE, TILE, (to) => {
          for (let i = 0; i < TILE * TILE; i++) {
            const px = i % TILE, py = (i / TILE) | 0, o = open ? open(px, py) / 255 : 1;
            to[i * 4] = (255 * mix(0.35, 1, o)) / mix(0.72, 1, o); to[i * 4 + 1] = r(px, py) + rough * 255; to[i * 4 + 2] = 255 * metalAt(metals ? metals(px, py) / 255 : 0); to[i * 4 + 3] = 255;
          }
        }));
        plain.roughness = plain.metalness = 1;
      }
    } catch (e) {
      console.warn(`The pictures of "${m.name ?? 'leaves'}" could not be had: ${e.message}`);
      missing.push(m.name ?? 'Leaves');
      for (const { plain, gain } of wear) plain.color.multiplyScalar(1 / gain);
    }
  }
  return missing;
}
