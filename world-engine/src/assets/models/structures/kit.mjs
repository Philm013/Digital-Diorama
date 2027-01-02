/*
 * The building kit: what every wall, roof, window and stair in this folder is made with. Parts are lists of pieces (a
 * shape and a tone: a colour with the material it is the colour of), which lib/weld.mjs makes into one mesh, so a whole
 * street shares a handful of materials. Exteriors face +Z, the origin is on the floor in the middle, units are metres.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { hueApart, nearest, unlike } from '../../../materials/find.mjs';
import { NUMBER } from '../../../materials/library.mjs';
import { CLEAR, EMIT, FILM, GLASS, LIT, NET, PANE, SOLID, setNight } from './lib/glass.mjs';
import { as, bend, Shade, Slab, weld } from './lib/weld.mjs';
export { addText, textWidth } from './lib/letters.mjs';
export { as, bend, CLEAR, EMIT, FILM, GLASS, LIT, NET, PANE, setNight };

/** how the pieces being made are to look: with photographs or drawn, how finely, how weathered */
export const NOW = { real: false, detail: 'high', age: 0.6, collect: false };

const ZONES = ['clad', 'trim', 'frame', 'reveal', 'glass', 'door', 'painted', 'metal', 'roof', 'stone', 'mortar', 'floor', 'beam', 'lining', 'composite', 'fabric', 'leaf', 'soil', 'glow'];
const row = (...hex) => Object.fromEntries(ZONES.map((z, i) => [z, hex[i]]));
/** the colour of every zone (cladding, trim, roof …), as one matched palette for all the parts */
export const COLORWAYS = {
  'nordic-timber': row('#d9cfc0', '#c9bda9', '#42403c', '#2e2c29', '#b9d9e8', '#8a6a4a', '#e4e0d7', '#5a5d61',
    '#4a5054', '#a9a59b', '#b9b1a4', '#b99a72', '#a98b62', '#f2efe9', '#484b50', '#5f7f86', '#6f8f5a', '#5d4a3a',
    '#ffd9a0'),
  'industrial-loft': row('#8d4a3c', '#3a3735', '#1e1f21', '#2e2c29', '#adcbd6', '#4c4744', '#3a3735', '#2b2d30',
    '#3b3f43', '#8b8680', '#b3a798', '#8f7a62', '#6f6a64', '#c9c3ba', '#26282b', '#2f3437', '#5f7d4e', '#4d4036',
    '#ffd9a0'),
  mediterranean: row('#e9dcc6', '#d8c6a6', '#7a6142', '#4a3c2e', '#cfe4e6', '#a8623c', '#eadfce', '#9a7b4f',
    '#b8603f', '#d6c3a0', '#d9c8a8', '#c98f63', '#7d5a3c', '#f6f0e4', '#6f5c48', '#c9733f', '#7c9455', '#6b4f38',
    '#ffd9a0'),
  monochrome: row('#4d5054', '#33363a', '#1a1b1d', '#1c1d1f', '#abb9c3', '#26282b', '#dfe0e2', '#202225',
    '#2a2c2f', '#8d9195', '#6d7176', '#a7a9ab', '#5b5f64', '#e8e9ea', '#3a3d42', '#2a2c2f', '#6c8468', '#3b3835',
    '#ffe2b8'),
  'heritage-brick': row('#a5523a', '#e6dcc6', '#f1ede2', '#3a2f29', '#b5d0da', '#2f4f46', '#2c4a5a', '#2f3336',
    '#4b4a50', '#cdbf9f', '#cfc3ae', '#9c7046', '#7d5f41', '#efe8da', '#3b4247', '#7a2f2c', '#63844c', '#56432f',
    '#ffd9a0'),
  coastal: row('#a9c4c9', '#f2f1ea', '#fbfbf7', '#4a5558', '#bfe0e6', '#e0a13c', '#3f7f93', '#7b868a',
    '#7d8a8f', '#c4c0b2', '#d5d9d6', '#cbb592', '#c7b594', '#f4f5f0', '#6d7f86', '#3f7f93', '#86a06a', '#6f5c48',
    '#ffe0ad'),
  cottage: row('#e8dcc0', '#6a5038', '#5b4632', '#3d3024', '#c3d8d3', '#4d6b57', '#8fa58a', '#3d3a36',
    '#a58a5a', '#b7a888', '#d4c4a2', '#8a6844', '#5f4a34', '#f3ead6', '#5f5a50', '#8c4b3c', '#6d8d4a', '#5a4531',
    '#ffcf8f'),
  'forest-cabin': row('#8b6a47', '#6d5236', '#35443a', '#2f261d', '#b4cfc4', '#7a3b2b', '#35564a', '#3b3f3c',
    '#3f5147', '#7f7d74', '#a89a80', '#8f6b47', '#7c5d3d', '#c9a77a', '#3f4a44', '#7a3b2b', '#557a46', '#4a3b2b',
    '#ffcf8f'),
  limestone: row('#dccfb2', '#e8dec6', '#3f4a4d', '#4b443a', '#b7cfd6', '#5a4030', '#556f73', '#4a4d4b',
    '#5c6670', '#d3c5a4', '#c2b494', '#b39c7a', '#6f553b', '#ece6d8', '#50565a', '#6d3b3f', '#6f8a55', '#5f4c39',
    '#ffd9a0'),
  'desert-adobe': row('#c98d62', '#8a5f40', '#6b4a33', '#4b3324', '#c6dcd8', '#3c8086', '#3c8086', '#57493d',
    '#b07a55', '#c2a07c', '#b57c54', '#b97b52', '#6f4e34', '#eed9bd', '#7a5a44', '#3c8086', '#8a9a5a', '#7a5236',
    '#ffcf8f'),
};
export const BASE = COLORWAYS['nordic-timber'];

export const hexOf = v =>
  typeof v === 'number' && Number.isFinite(v)
    ? v & 0xffffff
    : typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v)
      ? parseInt(v.replace('#', ''), 16)
      : null;

/** a colour part of the way (`k`) from one to another */
const between = (a, b, k) => [65536, 256, 1].reduce((o, m) => o + Math.round((Math.floor(a / m) & 255) * (1 - k) + (Math.floor(b / m) & 255) * k) * m, 0);
/** a tone lighter or darker, of the same material */
export const shade = (tone, f) => [16, 8, 0].reduce((a, s) => a + Math.min(255, Math.round((((tone & 0xffffff) >> s) & 255) * f)) * 2 ** s, 0) + Math.floor(tone / 0x1000000) * 0x1000000;

// ---------------------------------------------------------------------------
// What things are made of. Where the colour asked for is near a photograph's own, that photograph is taken.
// ---------------------------------------------------------------------------
const of = (...ids) => (c) => nearest(ids, c & 0xffffff);
const CLEAN = ['wood-oak', 'wood-walnut', 'wood-pine', 'wood-ash', 'wood-black', 'wood-mahogany'], OLD = ['wood-old', 'wood-cracked', 'wood-driftwood', 'wood-oak', 'wood-walnut', 'wood-black'];
/** planed timber, or paint on it where no timber has that colour */
const woods = (ids, far) => (c) => { const id = nearest(ids, c & 0xffffff), n = NUMBER[id]; return unlike(n, c & 0xffffff) < far && hueApart(n, c & 0xffffff) < 0.42 ? id : 'wood-painted'; };
const timber = woods(CLEAN, 0.15), beams = woods(OLD, 0.2);
const dressed = of('rock-sandstone', 'concrete-brushed', 'rock-sea', 'plaster-rough');
const render = of('plaster-painted', 'plaster-rough', 'plaster-stucco', 'plaster-smooth', 'plaster-harled', 'plaster-fan', 'plaster-clay');
const light = (c) => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
const sheet = of('metal-painted', 'metal-painted-blue', 'metal-galvanised', 'metal-lead', 'metal-copper', 'metal-verdigris', 'metal-rust', 'metal-iron', 'metal-gold');
/** each zone's material, by its colour */
const ZONE = {
  clad: render, trim: (c) => (timber(c) === 'wood-painted' ? 'plaster-rough' : timber(c)), frame: (c) => (light(c) < 0.24 ? 'metal-painted' : timber(c)), reveal: () => 'plaster-rough', glass: () => '',
  door: timber, painted: () => 'wood-painted', metal: () => '', roof: (c) => ((c >> 16) & 255) > (c & 255) * 1.35 ? 'plaster-clay' : 'rock-sea', stone: dressed, mortar: () => 'plaster-rough',
  floor: timber, beam: beams, lining: () => 'plaster-smooth', composite: () => 'concrete-smooth', fabric: () => 'cloth-canvas', leaf: () => 'moss', soil: () => 'soil-forest', glow: () => '',
};
const BRICKS = ['red-clay-brick', 'handmade-brick', 'reclaimed-mixed-brick', 'burnt-clinker-brick', 'london-stock-brick', 'buff-brick', 'grey-brick', 'black-brick', 'white-painted-brick'], brick = of(...BRICKS), rubble = of('stone-field', 'stone-cream', 'cotswold-stone-wall', 'fieldstone-wall', 'stone-grey', 'stone-mossy', 'stone-dark');
/**
 * What each covering is made of. `laid`: with photographs, one slab shows a picture of the whole pattern, `t` thick, and
 * without them its bricks or slates are laid one by one. `piece`: it is always laid piece by piece, of this material. `plain`: one even surface.
 */
const COVER = {
  brick: { laid: brick }, exposedBrick: { laid: brick }, brickStack: { laid: of('stack-bond-brick', 'linear-grey-brick') }, brickBanded: { laid: brick, bands: 1 }, brickFlemish: { laid: of('flemish-bond-red-brick', 'brick-flemish', 'chequered-flemish-brick') }, brickEnglish: { laid: () => 'english-bond-brick' },
  herringbone: { laid: () => 'herringbone-brick-paving' }, basketweave: { laid: () => 'basket-weave-brick-paving' }, blockwork: { laid: of('breeze-block', 'painted-concrete-block') }, adobe: { laid: of('mud-brick', 'earth-adobe') },
  ashlar: { laid: of('coursed-limestone-ashlar', 'sandstone-block-wall', 'red-sandstone-ashlar', 'castle-stone-wall', 'rusticated-granite-wall', 'stone-lichen') }, dressedStone: { laid: of('coursed-limestone-ashlar', 'red-sandstone-ashlar') }, ledgestone: { laid: of('ledgestone-cladding', 'slate-stack-wall', 'dry-stone-wall') }, rubble: { laid: rubble }, cyclopean: { laid: of('castle-stone-wall', 'rusticated-granite-wall') },
  verticalWood: { piece: timber }, clapboard: { piece: timber }, shiplap: { piece: timber }, diagonalBoards: { piece: timber }, slatScreen: { piece: timber }, woodSlats: { piece: timber }, beadboard: { piece: timber }, paneling: { piece: timber }, wainscot: { piece: timber }, plywood: { piece: () => 'wood-plywood' },
  logSiding: { laid: of('peeled-pine-log-wall', 'dark-log-wall') }, shingle: { laid: of('cedar-shingles', 'silvered-cedar-shingles', 'hand-split-shakes') }, fishScale: { laid: of('fish-scale-clay-tiles', 'roof-fishscale') },
  concrete: { piece: () => 'concrete-smooth' }, boardFormed: { laid: () => 'board-formed-concrete' }, ribbedConcrete: { piece: () => 'concrete-brushed' }, rammedEarth: { piece: () => 'plaster-clay' }, concreteTile: { piece: () => 'concrete-brushed' },
  metalPanel: { piece: sheet }, cassette: { piece: sheet }, standingSeam: { piece: sheet }, corrugated: { laid: of('corrugated-iron', 'rusted-corrugated-iron', 'box-profile-cladding-grey', 'box-profile-cladding-green', 'metal-corrugated-blue') },
  drywall: { plain: () => 'plaster-smooth' }, plaster: { plain: () => 'plaster-painted' }, terraCotta: { piece: () => 'plaster-fan' }, squareTile: { laid: () => 'white-square-wall-tile' }, subwayTile: { laid: of('glazed-subway-tile', 'dark-green-subway-tile', 'black-metro-tile') }, hexTile: { laid: of('hexagonal-terracotta', 'hexagon-concrete-pavers') },
  slate: { laid: of('welsh-slate-roof', 'mixed-slate-roof', 'stone-slab-roof', 'clay-plain-tile-roof', 'beaver-tail-tile-roof', 'hand-split-shakes') }, pantile: { laid: of('terracotta-pantiles', 'weathered-pantiles', 'mission-barrel-tiles', 'flat-concrete-roof-tiles', 'glazed-green-roof-tiles') }, thatch: { laid: of('fresh-reed-thatch', 'old-thatch', 'roof-thatch'), t: 0.24 }, planted: { laid: of('grass-meadow', 'grass-dry', 'moss'), t: 0.09 },
  floorBoards: { laid: of('european-oak-boards', 'scots-pine-boards', 'smoked-oak-boards', 'mahogany-boards') }, parquet: { laid: () => 'oak-herringbone-parquet' }, floorTile: { laid: of('terracotta-floor-tile', 'red-quarry-tile', 'travertine-tile', 'slate-floor-tile') }, checkerTile: { laid: of('checkerboard-marble-floor', 'tile-checker') }, flagstones: { laid: of('york-stone-paving', 'limestone-opus-pattern', 'concrete-paving-slabs', 'bluestone-pavers') },
  terrazzo: { laid: () => 'venetian-terrazzo' }, carpet: { laid: () => 'carpet' }, setts: { laid: of('granite-cobbles', 'porphyry-setts', 'paving-cobbles', 'paving-dark') }, grass: { laid: of('grass-lawn', 'grass-meadow', 'grass-dry') }, gravel: { laid: of('gravel', 'gravel-grey', 'sand-gravelly') }, soil: { laid: of('soil-farm', 'soil-forest', 'soil-red') }, sand: { laid: of('sand', 'sand-firm', 'sand-red') },
};

/** The tones of a palette's zones. `clad2`, `clad3` … are the darker and lighter pieces of the same thing. */
export function zonesFor(name, o = {}) {
  const cw = COLORWAYS[name] || Object.values(COLORWAYS)[0], out = {};
  for (const k of ZONES) {
    const c = hexOf(o[k]) ?? hexOf(cw[k]) ?? hexOf(BASE[k]);
    out[k] = as(c, ZONE[k](c));
    if (TONED.has(k)) { out[k + '2'] = shade(out[k], 0.89); out[k + '3'] = shade(out[k], 1.08); }
  }
  // the dressed stones round an opening: the trim's colour where that is a stone's, else the stone itself
  const t = out.trim & 0xffffff;
  out.quoin = timber(t) === 'wood-painted' ? as(t, dressed(t)) : out.stone;
  // (joints are thinner than a pixel where the coarse levels are seen: pale ones between dark bricks would sparkle)
  if (NOW.detail === 'low' || NOW.detail === 'far') out.mortar = as(between(out.mortar & 0xffffff, out.clad & 0xffffff, 0.65), ZONE.mortar());
  return out;
}
const TONED = new Set(['clad', 'lining', 'roof', 'floor', 'stone', 'leaf']);

export function rng(seed) {
  let a = (seed * 7919 + 13) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What the lists of a part hold: solid things, round ones and ironwork (all drawn with one material), glass and lamps. */
export const MAT = { name: 'solid' }, SMOOTH = { name: 'smooth' }, METAL = { name: 'metal' };
const solid = (m) => m === MAT || m === SMOOTH || m === METAL;
/** the grid that finds the shade (cells along the longest side), and how faces are cut to show it (see Weld.light) */
export const FINE = { high: [84, [2.4, 0.3, 0.06, 90000]], medium: [60, [3.6, 0.5, 0.09, 45000]], low: [40, [7, 1, 0.14, 15000]], far: [40, [9, 1.6, 0.24, 9000]] };

/**
 * What a coarser level of detail leaves out: the pieces thinner than this (m), and part of the sides of round things. From
 * afar short pieces (under LONG) must be thicker to stay, while the posts, beams and planks go on holding up the roof.
 */
const LESS = { medium: [0.006, 0.75], low: [0.04, 0.5], far: [0.04, 0.34, 0.2] }, LONG = 0.7;
export const least = () => (LESS[NOW.detail] ? LESS[NOW.detail][0] - 1e-5 : 0); // (what is just that thick stays, however its numbers are rounded)
export const round = (n) => { const k = LESS[NOW.detail]?.[1]; return !k || n < 5 ? n : Math.max(n > 8 ? 6 : 4, Math.round(n * k)); };
/** Railings at a coarse level, which leaves out what is thinner than 4 or 6 cm: half the thickness of a bar that is to stay, and how far apart such bars stand. */
const BARS = { low: [0.021, 0.19], far: [0.03, 0.5] };
export const stout = (v) => Math.max(v, BARS[NOW.detail]?.[0] ?? 0), spaced = (d) => Math.max(d, BARS[NOW.detail]?.[1] ?? 0);
/** The gap between two boards, which is only noise from where the coarse levels are seen. */
export const seam = (v) => (NOW.detail === 'low' || NOW.detail === 'far' ? 0 : v);
/** the pieces of a list that are drawn at this level of detail: small ones go by the second longest of their sides */
export function worth(list) {
  const thin = least(), short = LESS[NOW.detail]?.[2] ?? thin, long = NOW.small ? LONG / 3 : LONG; if (!thin) return list;
  const big = (sides) => { const [, second, longest] = sides.sort((a, b) => a - b); return second >= (longest < long ? short : thin); };
  return list.filter(({ g, keep }) => {
    if (keep || g.how?.whole) return true; // what carries something, and a piece of one surface
    // (a slab may lie at a slant: its own outline tells how wide it is; what a window leaves of a board or a brick goes by
    // the whole one, or the wall would have a gap there)
    if (g.poly) { let a = 0, l = 0; (g.how?.unit ?? g.poly).forEach(([x, y], i, P) => { const [u, v] = P[(i + 1) % P.length]; a += x * v - u * y; l = Math.max(l, Math.hypot(u - x, v - y)); }); const w = Math.abs(a) / 2 / (l || 1), t = typeof g.z1 === 'function' ? w : Math.abs(g.z1 - g.z0); return big([w, l, t]); }
    if (!g.boundingBox) g.computeBoundingBox(); const { min, max } = g.boundingBox; return big([max.x - min.x, max.y - min.y, max.z - min.z]);
  });
}

export function meshOf(w, material, name) {
  const m = new THREE.Mesh(w.geometry(), material);
  m.name = name;
  m.castShadow = m.receiveShadow = !material.transparent;
  return m;
}
/** Makes a part's layers ([name, pieces, material]) into meshes: one for each material, or one for each layer. */
export function assemble(root, layers, merge) {
  const seen = layers.map(([name, list, m]) => [name, worth(list), m]).filter((l) => l[1].length);
  // (what is all thin bars, such as a railing that stands by itself, is drawn with every one of them)
  const thin = seen.length || NOW.collect ? least() : 0;
  layers = thin || NOW.collect ? seen : layers.filter((l) => l[1].length);
  if (NOW.collect) { (root.userData.layers ??= []).push(...layers); return root; }
  const [fine, cut] = FINE[NOW.detail] ?? FINE.high, all = layers.filter((l) => solid(l[2]));
  const groups = merge ? [['solid', all]] : all.map((l) => [l[0], [l]]), welds = groups.filter((g) => g[1].length).map(([name, g]) => [name, weld(g.map((l) => [l[1], l[2] === METAL]), thin)]);
  const shade = fine && welds.length ? new Shade(welds.map((w) => w[1]), { fine, age: NOW.age }) : null;
  for (const [name, w] of welds) { if (shade) w.light(shade, null, cut); root.add(meshOf(w, SOLID, name)); }
  for (const m of new Set(layers.map((l) => l[2]).filter((m) => !solid(m)))) root.add(meshOf(weld([[layers.filter((l) => l[2] === m).flatMap((l) => l[1])]]), m, m.name));
  return root;
}

export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// Box from extents: neighbours that share a coordinate share it exactly.
export function span(list, x0, x1, y0, y1, z0, z1, c) {
  if (x1 - x0 > 1e-5 && y1 - y0 > 1e-5 && z1 - z0 > 1e-5)
    list.push({ g: box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c });
}

export function addCylinder(list, rTop, rBot, h, seg, x, y, z, c, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, round(seg));
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  list.push({ g: g.translate(x, y, z), c });
}

export function aligned(g, a, b) {
  const p = new THREE.Vector3(...a),
    q = new THREE.Vector3(...b);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
  return g.translate(...p.lerp(q, 0.5).toArray());
}

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function addWire(list, a, b, c, r = 0.01, seg = 8) {
  const d = dist(a, b);
  // (the ends of a thin one are let into what it joins)
  if (d > 1e-5) list.push({ g: aligned(new THREE.CylinderGeometry(r, r, d, r < 0.016 ? Math.min(5, round(seg)) : round(seg), 1, r < 0.016), a, b), c });
}

/** A wire or a thin rod that carries something or closes a gap (a chain, the leg of a chair, a fence's wire): the coarse levels show it too, with three sides, where `addWire` leaves out what is thinner than 4 cm. */
export function addRod(list, a, b, c, r = 0.01, seg = 8) {
  const few = BARS[NOW.detail] && r < 0.0205, n = list.length;
  addWire(list, a, b, c, few ? Math.max(r, BARS[NOW.detail][0] / 2) : r, few ? 3 : seg);
  if (few && list.length > n) list[n].keep = true;
}

// Rectangular bar between two points lying in a plane of constant z, x or any mix.
export function addBeam(list, a, b, w, d, c) {
  const p = new THREE.Vector3(...a),
    q = new THREE.Vector3(...b),
    len = p.distanceTo(q);
  if (len < 1e-5) return;
  const y = q.clone().sub(p).normalize(),
    ref = Math.abs(y.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const x = new THREE.Vector3().crossVectors(y, ref).normalize(),
    z = new THREE.Vector3().crossVectors(x, y);
  list.push({ g: new THREE.BoxGeometry(w, len, d).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(p.lerp(q, 0.5))), c });
}

export function addTube(list, pts, r, c, seg = 24, radial = 8, closed = false) {
  list.push({
    g: new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        pts.map(p => new THREE.Vector3(...p)),
        closed,
      ),
      round(seg),
      r,
      round(radial),
      closed,
    ),
    c,
  });
}

export function addLathe(list, profile, seg, x, y, z, c, a0 = 0, a1 = Math.PI * 2) {
  list.push({
    g: new THREE.LatheGeometry(
      profile.map(([r, h]) => new THREE.Vector2(r, h)),
      round(seg),
      a0,
      a1,
    ).translate(x, y, z),
    c,
  });
}

export function addBlob(list, r, detail, x, y, z, c, sx = 1, sy = 1, sz = 1) {
  list.push({ g: new THREE.IcosahedronGeometry(r, NOW.detail === 'high' || (NOW.detail === 'medium' && r > 0.15) ? detail : Math.max(0, detail - 1)).scale(sx, sy, sz).translate(x, y, z), c });
}

// Extrude an [x,y] outline along +z from z0 to z1.
export function addExtrusion(list, outline, z0, z1, c, mtx = null) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), {
    depth: z1 - z0,
    bevelEnabled: false,
  }).translate(0, 0, z0);
  if (mtx) g.applyMatrix4(mtx);
  list.push({ g, c });
}

/**
 * A curved sheet through rows of points, seen from the side its rows run round anticlockwise (row by row to the left of
 * the way along them). `uv(p, i, j)` gives a point's place on its face; without it that is how far along and across it is.
 */
export function addSheet(list, rows, c, uv) {
  const n = rows[0].length, m = rows.length, P = [], N = [], U = [], I = [], at = (j, i) => rows[Math.max(0, Math.min(m - 1, j))][Math.max(0, Math.min(n - 1, i))], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mid = n >> 1, up = [0];
  for (let j = 1; j < m; j++) up.push(up[j - 1] + far(rows[j][mid], rows[j - 1][mid]));
  for (let j = 0; j < m; j++) {
    let along = 0;
    for (let i = 0; i < n; i++) {
      const q = rows[j][i], a = at(j, i - 1), b = at(j, i + 1), d = at(j - 1, i), e = at(j + 1, i), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - d[0], vy = e[1] - d[1], vz = e[2] - d[2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; if (i) along += far(q, rows[j][i - 1]);
      P.push(...q); N.push(x / l, y / l, z / l); U.push(...(uv ? uv(q, i, j, up[j]) : [along, up[j]]));
      if (i < n - 1 && j < m - 1) { const k = j * n + i; if (far(q, rows[j][i + 1]) > 1e-5) I.push(k, k + 1, k + n + 1); if (far(rows[j + 1][i], rows[j + 1][i + 1]) > 1e-5) I.push(k, k + n + 1, k + n); }
    }
  }
  const g = new THREE.BufferGeometry(); g.type = 'Sheet'; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  list.push({ g, c });
}

// Sweep a [z, y] profile along x, for cornices, copings, sills and gutters.
export function sweepX(list, profile, x0, x1, c, y = 0, z = 0) {
  addExtrusion(list, profile, -x1, -x0, c, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, y, z));
}

export function moved(list, mtx, from = 0) {
  for (let i = from; i < list.length; i++) list[i].g.applyMatrix4(mtx);
  return list;
}

/** a sheet and its back, each lit from its own side */
export function bothSides(g) {
  const b = g.clone(), n = b.attributes.normal;
  b.index.array.reverse();
  for (let i = 0; i < n.array.length; i++) n.array[i] *= -1;
  return [g, b];
}

export const place = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

// ---------------------------------------------------------------------------
// PANEL KIT: convex polygon clipping. Openings are true voids, and every brick, board
// and tile is laid on one continuous grid and then cut to the wall outline and openings.
// ---------------------------------------------------------------------------
export const rectPoly = (x0, x1, y0, y1) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

export const areaOf = p => {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i][0] * q[1] - q[0] * p[i][1];
  }
  return a / 2;
};

export const boundsOf = p =>
  (p.bb ??= p.reduce((b, [x, y]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], y), Math.max(b[3], y)], [1e9, -1e9, 1e9, -1e9]));

// Drop duplicate and collinear vertices so offsets stay well defined.
export function tidy(p) {
  const r = p.filter((q, i) => {
    const a = p[(i + p.length - 1) % p.length];
    return Math.abs(q[0] - a[0]) + Math.abs(q[1] - a[1]) > 1e-5;
  });
  const s = r.filter((q, i) => {
    const a = r[(i + r.length - 1) % r.length],
      b = r[(i + 1) % r.length];
    return Math.abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])) > 1e-8;
  });
  return s.length > 2 ? s : p;
}

// Keep the part of a convex polygon left (s=1) or right (s=-1) of the line a -> b.
export function clipHalf(poly, a, b, s = 1) {
  const out = [],
    len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const side = p => (s * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]))) / len;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i],
      q = poly[(i + 1) % poly.length],
      dp = side(p),
      dq = side(q);
    if (dp >= -1e-6) out.push(p);
    if ((dp > 1e-6 && dq < -1e-6) || (dp < -1e-6 && dq > 1e-6)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out.length > 2 && areaOf(out) > 1e-5 ? tidy(out) : null;
}

export function clipTo(poly, convex) {
  let r = poly;
  for (let i = 0; r && i < convex.length; i++) r = clipHalf(r, convex[i], convex[(i + 1) % convex.length]);
  return r;
}

// Subtract convex holes from a convex polygon -> convex pieces with exact shared edges.
export function cut(poly, holes, unit = poly, rim = []) {
  let pieces = [poly];
  for (const h of holes) {
    const [hx0, hx1, hy0, hy1] = boundsOf(h),
      next = [];
    for (const p of pieces) {
      const [x0, x1, y0, y1] = boundsOf(p);
      if (x0 >= hx1 || x1 <= hx0 || y0 >= hy1 || y1 <= hy0 || !clipTo(p, h)) {
        next.push(p);
        continue;
      }
      let rest = p;
      for (let i = 0; rest && i < h.length; i++) {
        const a = h[i],
          b = h[(i + 1) % h.length],
          off = clipHalf(rest, a, b, -1);
        if (off) next.push(off);
        rest = clipHalf(rest, a, b, 1);
      }
    }
    pieces = next;
  }
  return pieces.map(p => (p === unit ? p : seal(p, unit, rim.length ? holes.concat(rim) : holes)));
}

// Pieces of one cut unit are coplanar. Lap their hidden joints by 0.4 mm and keep side faces only on
// real edges, so no hairline seams radiate from arched or round openings.
export function seal(p, unit, holes) {
  const n = p.length,
    sides = [],
    d = [];
  const off = (q, a, b) => ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
  for (let i = 0; i < n; i++) {
    const a = p[i],
      b = p[(i + 1) % n];
    if (
      unit.some((u, k) => {
        const w = unit[(k + 1) % unit.length];
        return Math.abs(off(a, u, w)) < 1e-5 && Math.abs(off(b, u, w)) < 1e-5;
      })
    ) {
      sides.push([a, b]);
      d.push(0);
      continue;
    }
    d.push(-0.0004);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / L,
      uy = (b[1] - a[1]) / L;
    for (const h of holes)
      for (let k = 0; k < h.length; k++) {
        const u = h[k],
          w = h[(k + 1) % h.length];
        if (Math.abs(off(u, a, b)) > 1e-5 || Math.abs(off(w, a, b)) > 1e-5) continue;
        const s = [u, w].map(q => (q[0] - a[0]) * ux + (q[1] - a[1]) * uy),
          lo = Math.max(0, Math.min(...s)),
          hi = Math.min(L, Math.max(...s));
        if (hi - lo > 1e-5)
          sides.push([
            [a[0] + ux * lo, a[1] + uy * lo],
            [a[0] + ux * hi, a[1] + uy * hi],
          ]);
      }
  }
  const out = insetPoly(p, d).map((q, i) => (Math.hypot(q[0] - p[i][0], q[1] - p[i][1]) < 0.004 ? q : p[i]));
  out.sides = sides;
  return out;
}

// Convex polygon extruded from z0 to z1. z1 may be a planar function (x, y) => z. caps 1 = outer face only, 2 = both.
// how: `unit` the outline this is a piece of, `whole` part of a wall that runs on, `frame` the way its grain runs, `seed`.
export function prism(list, poly, z0, z1, c, caps = 2, how) {
  if (list.step) {
    const [x0, x1] = boundsOf(poly), s = list.step;
    if (Math.floor(x0 / s + 1e-6) !== Math.floor(x1 / s - 1e-6)) {
      how = { unit: poly.sides ? undefined : poly, whole: !!poly.sides, seed: (Math.abs(x0 * 7.31 + poly[0][1] * 3.17) * 11) % 1, ...how };
      for (let k = Math.floor(x0 / s + 1e-6); k * s < x1 - 1e-6; k++) {
        const q = clipTo(poly, rectPoly(k * s, (k + 1) * s, -99, 99));
        if (!q) continue;
        const flat = v => Math.abs(v / s - Math.round(v / s)) < 1e-5;
        q.sides = q
          .map((a, i) => [a, q[(i + 1) % q.length]])
          .filter(([a, b]) => !(Math.abs(a[0] - b[0]) < 1e-6 && flat(a[0]) && a[0] > x0 + 1e-5 && a[0] < x1 - 1e-5));
        list.push({ g: new Slab(q, z0, z1, caps, how), c, s: how.seed });
      }
      return;
    }
  }
  list.push({ g: new Slab(poly, z0, z1, caps, how), c, s: how?.seed });
}

// Offset a convex polygon inward (d > 0) or outward (d < 0). openBase leaves the bottom edge in place for doors.
export function insetPoly(poly, d, openBase = false) {
  const n = poly.length,
    line = i => {
      const a = poly[i],
        b = poly[(i + 1) % n],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        k = Array.isArray(d) ? d[i] : openBase && i === 0 ? 0 : d;
      const nx = -(b[1] - a[1]) / L,
        ny = (b[0] - a[0]) / L;
      return [nx, ny, nx * a[0] + ny * a[1] + k];
    };
  return poly.map((_, i) => {
    const [a, b, e] = line((i + n - 1) % n),
      [c, d2, f] = line(i),
      det = a * d2 - b * c;
    return [(e * d2 - b * f) / det, (a * f - e * c) / det];
  });
}

export function ring(list, outer, inner, z0, z1, c, openBase = false) {
  for (let i = openBase ? 1 : 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length, [a, b] = [outer[i], outer[j]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], w = Math.abs((inner[i][1] - a[1]) * u[0] - (inner[i][0] - a[0]) * u[1]) / 2;
    prism(list, [a, b, inner[j], inner[i]], z0, z1, c, 2, { frame: { o: [(a[0] + b[0]) / 2 - u[1] * w, (a[1] + b[1]) / 2 + u[0] * w], u, ha: 500, hb: w || 500 } });
  }
}

// Always CCW and convex, starting with the bottom edge.
export function openingPoly(shape, cx, w, y0, y1) {
  const h = y1 - y0,
    r = w / 2,
    out = [
      [cx - r, y0],
      [cx + r, y0],
    ],
    N = Math.max(4, round(w < 0.75 ? 8 : 14));
  if (shape === 'circle' || shape === 'octagon') {
    const n = shape === 'circle' ? round(w < 0.75 ? 16 : 24) : 8,
      R = Math.min(w, h) / 2,
      k = 1 / Math.cos(Math.PI / n);
    return Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 - Math.PI / n + (i * 2 * Math.PI) / n;
      return [cx + R * k * Math.cos(a), (y0 + y1) / 2 + R * k * Math.sin(a)];
    });
  }
  if (shape === 'roundArch') {
    const rise = Math.min(r, h * 0.65);
    for (let i = 0; i <= N; i++) {
      const a = (Math.PI * i) / N;
      out.push([cx + r * Math.cos(a), y1 - rise + rise * Math.sin(a)]);
    }
    return out;
  }
  if (shape === 'segmentalArch') {
    const rise = Math.min(w * 0.16, h * 0.4),
      R = (r * r + rise * rise) / (2 * rise),
      A = Math.asin(r / R);
    for (let i = 0; i <= N; i++) {
      const a = A - (2 * A * i) / N;
      out.push([cx + R * Math.sin(a), y1 - R + R * Math.cos(a)]);
    }
    return out;
  }
  if (shape === 'pointedArch') {
    const rise = Math.min(w * 0.866, h * 0.65),
      k = rise / (w * 0.866),
      M = N >> 1;
    for (let i = 0; i <= M; i++) {
      const a = ((Math.PI / 3) * i) / M;
      out.push([cx - r + w * Math.cos(a), y1 - rise + w * Math.sin(a) * k]);
    }
    for (let i = M - 1; i >= 0; i--) {
      const a = ((Math.PI / 3) * i) / M;
      out.push([cx + r - w * Math.cos(a), y1 - rise + w * Math.sin(a) * k]);
    }
    return out;
  }
  return rectPoly(cx - r, cx + r, y0, y1);
}

/** A sheet of glass, which knows where its middle and its edges are. */
export function pane(poly, z, c) {
  const [x0, x1, y0, y1] = boundsOf(poly);
  return { g: new Slab(poly, z, z, 1, { sheet: true, frame: { o: [(x0 + x1) / 2, (y0 + y1) / 2], u: [1, 0], ha: (x1 - x0) / 2, hb: (y1 - y0) / 2 } }), c };
}

// Frame ring, pane cut from the frame's own inner polygon, and glazing bars clipped to that same polygon.
export function glaze(F, G, poly, { z = 0, fw = 0.05, depth = 0.07, bars = 'frameless', c, glass, bar = 0.026 }) {
  const inner = insetPoly(poly, fw),
    [x0, x1, y0, y1] = boundsOf(inner),
    w = x1 - x0,
    h = y1 - y0;
  if (w < 0.03 || h < 0.03) return;
  ring(F, poly, inner, z - depth / 2, z + depth / 2, c);
  if (bars === 'louvred') { // sloping boards that let the sound of bells out and keep the rain from coming in
    const n = Math.max(2, Math.round(h / 0.19)), s = h / n;
    for (let i = 0; i < n; i++) { const k = clipTo(rectPoly(x0, x1, y0 + s * i, y0 + s * (i + 1.12)), inner); if (k) prism(F, k, z - 0.13, (x, y) => z + 0.1 - ((y - y0 - s * i) / s) * 0.2, c, 1, { unit: k }); }
    for (let i = 1; i < Math.round(w / 0.9); i++) { const x = x0 + (w * i) / Math.round(w / 0.9), k = clipTo(rectPoly(x - 0.035, x + 0.035, y0, y1), inner); if (k) prism(F, k, z - 0.12, z + 0.12, c, 2, { unit: k }); }
    return;
  }
  G.push(pane(inner, z, glass));
  // the ends of a bar are let into the frame; from further off its sides are not seen either
  const put = (q, t = 0.042) => {
    const k = clipTo(q, inner);
    if (!k) return;
    const mid = k.map((a, i) => [a, k[(i + 1) % k.length]]).sort((a, b) => Math.hypot(b[0][0] - b[1][0], b[0][1] - b[1][1]) - Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]));
    k.sides = NOW.detail === 'high' ? mid.slice(0, 2) : [];
    prism(F, k, z - t / 2, z + t / 2, c, 2, { unit: k });
  };
  const vert = x => put(rectPoly(x - bar / 2, x + bar / 2, y0, y1)),
    horiz = y => put(rectPoly(x0, x1, y - bar / 2, y + bar / 2), 0.038);
  const even = (nx, ny) => {
    for (let i = 1; i < nx; i++) vert(x0 + (w * i) / nx);
    for (let j = 1; j < ny; j++) horiz(y0 + (h * j) / ny);
  };
  if (bars === 'singleDivider') even(2, 1);
  if (bars === 'cross') {
    even(2, 1);
    horiz(y0 + h * 0.64);
  }
  if (bars === 'georgian') even(Math.max(2, Math.round(w / 0.3)), Math.max(2, Math.round(h / 0.38)));
  if (bars === 'industrial') even(Math.max(2, Math.round(w / 0.6)), Math.max(2, Math.round(h / 0.65)));
  if (bars === 'transom') horiz(y0 + h * 0.74);
  if (bars === 'prairie') {
    const e = Math.min(0.16, w / 4);
    vert(x0 + e);
    vert(x1 - e);
    horiz(y0 + e);
    horiz(y1 - e);
  }
  if (bars === 'diamond') {
    const s = 0.24,
      L = w + h;
    for (const k of [1, -1])
      for (let i = -Math.ceil(L / s); i <= L / s; i++) {
        const m = [(x0 + x1) / 2 + i * s, (y0 + y1) / 2],
          a = [m[0] - L, m[1] - L * k * 1.35],
          b = [m[0] + L, m[1] + L * k * 1.35],
          n = Math.hypot(b[0] - a[0], b[1] - a[1]),
          ox = (-(b[1] - a[1]) / n) * 0.007,
          oy = ((b[0] - a[0]) / n) * 0.007;
        put(
          [
            [a[0] - ox, a[1] - oy],
            [b[0] - ox, b[1] - oy],
            [b[0] + ox, b[1] + oy],
            [a[0] + ox, a[1] + oy],
          ],
          0.018,
        );
      }
  }
}

export const MASONRY = new Set([
  'dressedStone',
  'brick',
  'brickFlemish',
  'brickEnglish',
  'brickStack',
  'brickBanded',
  'herringbone',
  'basketweave',
  'blockwork',
  'adobe',
  'ashlar',
  'ledgestone',
  'rubble',
  'cyclopean',
  'exposedBrick',
  'terraCotta',
  'squareTile',
  'subwayTile',
  'hexTile',
  'concreteTile',
  'stucco',
  'concrete',
  'boardFormed',
  'ribbedConcrete',
  'rammedEarth',
]);

// Lay out the units of a finish over a rectangle. tone = [base, darker, lighter, accent]. u scales the unit, never the wall.
export function unitsFor(style, x0, x1, y0, y1, tone, u, R) {
  const out = [],
    push = (p, t, c) => out.push({ p, t, c });
  const pick = () => {
    const r = R();
    return tone[r < 0.6 ? 0 : r < 0.82 ? 1 : 2];
  };
  const rect = (a, b, lo, hi, t, c = tone[0]) => {
    if (b - a > 0.003 && hi - lo > 0.003) push(rectPoly(a, b, lo, hi), t, c);
  };
  const rows = (h, fn, from = 0) => {
    for (let j = Math.floor((y0 - from) / h + 1e-6); from + j * h < y1 - 1e-6; j++) fn(j, from + j * h, from + (j + 1) * h);
  };
  const run = (len, off, fn) => {
    for (let i = Math.floor((x0 - off) / len + 1e-6); off + i * len < x1 - 1e-6; i++) fn(i, off + i * len, off + (i + 1) * len);
  };
  const bond = (len, h, g, t, shift = 0.5, col = pick) =>
    rows(h, (j, lo, hi) => run(len, (j & 1) * len * shift, (i, a, b) => rect(a + g, b - g, lo + g, hi - g, t, col(i, j))));
  const bl = 0.25 * u,
    bh = 0.083 * u,
    g = 0.005,
    bt = 0.03;
  switch (style) {
    case 'brick':
    case 'exposedBrick':
      bond(bl, bh, g, bt);
      break;
    case 'brickStack':
      bond(bl, bh, g, bt, 0);
      break;
    case 'brickBanded':
      bond(bl, bh, g, bt, 0.5, (i, j) => (((j % 8) + 8) % 8 > 5 ? tone[3] : pick()));
      break;
    case 'brickFlemish':
      rows(bh, (j, lo, hi) =>
        run(bl * 1.5, (j & 1) * bl * 0.75, (i, a) => {
          rect(a + g, a + bl - g, lo + g, hi - g, bt, pick());
          rect(a + bl + g, a + bl * 1.5 - g, lo + g, hi - g, bt, tone[1]);
        }),
      );
      break;
    case 'brickEnglish':
      rows(bh, (j, lo, hi) =>
        run(j & 1 ? bl / 2 : bl, j & 1 ? bl / 4 : 0, (i, a, b) => rect(a + g, b - g, lo + g, hi - g, bt, j & 1 ? tone[1] : pick())),
      );
      break;
    case 'basketweave': {
      const s = 0.24 * u;
      rows(s, (j, lo) =>
        run(s, 0, (i, a) => {
          for (const k of [0, 1])
            (i + j) & 1
              ? rect(a + (k * s) / 2 + g, a + ((k + 1) * s) / 2 - g, lo + g, lo + s - g, bt, pick())
              : rect(a + g, a + s - g, lo + (k * s) / 2 + g, lo + ((k + 1) * s) / 2 - g, bt, pick());
        }),
      );
      break;
    }
    case 'herringbone': {
      const s = 0.095 * u,
        q = Math.SQRT1_2,
        cx = (x0 + x1) / 2,
        cy = (y0 + y1) / 2,
        rad = Math.hypot(x1 - x0, y1 - y0) / 2 + 4 * s,
        n = Math.ceil(rad / s);
      const lay = (x, y, w, h) => {
        const p = rectPoly(x * s + g, (x + w) * s - g, y * s + g, (y + h) * s - g).map(([a, b]) => [cx + (a - b) * q, cy + (a + b) * q]);
        const [a, b, d, e] = boundsOf(p);
        if (b > x0 && a < x1 && e > y0 && d < y1) push(p, bt, pick());
      };
      for (let a = -n; a <= n; a++)
        for (let b = -Math.ceil(n / 2); b <= n / 2; b++) {
          const x = a + 2 * b,
            y = a - 2 * b;
          if (Math.abs(x) <= n && Math.abs(y) <= n) {
            lay(x, y, 2, 1);
            lay(x, y + 1, 1, 2);
          }
        }
      break;
    }
    case 'blockwork':
      bond(0.4 * u, 0.2 * u, 0.006, 0.026, 0.5);
      break;
    case 'dressedStone':
      bond(1.1 * u, 0.44 * u, 0.0035, 0.03, 0.5);
      break;
    case 'adobe':
      rows(0.13 * u, (j, lo, hi) =>
        run(0.38 * u, (j & 1) * 0.19 * u, (i, a, b) => rect(a + 0.012, b - 0.012, lo + 0.01, hi - 0.01, 0.022 + R() * 0.018, pick())),
      );
      break;
    case 'ashlar':
    case 'ledgestone': {
      const thin = style === 'ledgestone',
        hs = thin ? [0.06, 0.08, 0.11] : [0.2, 0.28, 0.36],
        first = Math.min(0, y0);
      let y = first;
      while (y < y1) {
        const h = hs[Math.floor(R() * 3)] * u;
        let x = x0 - R() * 0.4 * u;
        while (x < x1) {
          const l = (thin ? 0.2 + R() * 0.35 : 0.38 + R() * 0.5) * u;
          rect(Math.max(x0, x + g), Math.min(x1, x + l - g), y + g, y + h - g, thin ? 0.016 + R() * 0.026 : 0.03, pick());
          x += l;
        }
        y += h;
      }
      break;
    }
    case 'rubble':
    case 'cyclopean': {
      const s = (style === 'rubble' ? 0.3 : 0.62) * u,
        X0 = Math.floor(x0 / s) - 1,
        X1 = Math.ceil(x1 / s) + 1,
        Y0 = Math.floor(y0 / s) - 1,
        Y1 = Math.ceil(y1 / s) + 1,
        pt = {};
      for (let i = X0 - 2; i <= X1 + 2; i++)
        for (let j = Y0 - 2; j <= Y1 + 2; j++)
          pt[i + ',' + j] = [(i + 0.5 + (j & 1 ? 0.25 : -0.25) + (R() - 0.5) * 0.62) * s, (j + 0.5 + (R() - 0.5) * 0.6) * s];
      for (let i = X0; i <= X1; i++)
        for (let j = Y0; j <= Y1; j++) {
          const [px, py] = pt[i + ',' + j];
          let cell = rectPoly(px - 2 * s, px + 2 * s, py - 2 * s, py + 2 * s);
          for (let a = -2; cell && a <= 2; a++)
            for (let b = -2; cell && b <= 2; b++) {
              if (!a && !b) continue;
              const [qx, qy] = pt[i + a + ',' + (j + b)],
                dx = qx - px,
                dy = qy - py,
                L = Math.hypot(dx, dy),
                mx = px + dx / 2 - (dx / L) * 0.011,
                my = py + dy / 2 - (dy / L) * 0.011;
              cell = clipHalf(cell, [mx, my], [mx - dy, my + dx]);
            }
          if (cell) push(cell, 0.022 + R() * 0.018, pick());
        }
      break;
    }
    case 'verticalWood':
      run(0.19 * u, 0, (i, a, b) => {
        rect(a + 0.002, b - 0.002, y0, y1, 0.024, pick());
        rect(a - 0.017, a + 0.017, y0, y1, 0.038, tone[0]);
      });
      break;
    case 'clapboard':
      rows(0.15 * u, (j, lo, hi) => push(rectPoly(x0, x1, lo, hi - 0.002), (x, y) => 0.036 - (0.024 * (y - lo)) / (hi - lo), tone[0]));
      break;
    case 'shiplap':
      rows(0.145 * u, (j, lo, hi) => rect(x0, x1, lo + 0.004, hi - 0.004, 0.024, pick()));
      break;
    case 'diagonalBoards': {
      const s = 0.15 * u,
        q = Math.SQRT1_2,
        L = x1 - x0 + (y1 - y0);
      for (let k = -Math.ceil(((y1 - y0) / s) * q) - 1; k < L / s + 1; k++) {
        const o = k * s,
          at = (n, l) => [x0 + n * q + l * q, y0 - n * q + l * q];
        const p = [at(o + 0.003, -L), at(o + s - 0.003, -L), at(o + s - 0.003, L * 1.5), at(o + 0.003, L * 1.5)];
        push(p, 0.026, pick());
      }
      break;
    }
    case 'slatScreen':
    case 'woodSlats':
      run(0.075 * u, 0, (i, a, b) => rect(a + 0.014, b - 0.014, y0, y1, 0.036, style === 'woodSlats' ? tone[3] : pick()));
      break;
    case 'logSiding':
      rows(0.2 * u, (j, lo, hi) => {
        const n = 6,
          h = hi - lo,
          c = pick(),
          f = k => 0.004 + 0.036 * Math.sin((Math.PI * k) / n);
        for (let k = 0; k < n; k++)
          push(
            rectPoly(x0, x1, lo + (h * k) / n, lo + (h * (k + 1)) / n),
            (x, y) => f(k) + ((f(k + 1) - f(k)) * (y - lo - (h * k) / n)) / (h / n),
            c,
          );
      });
      break;
    case 'shingle':
      rows(0.16 * u, (j, lo, hi) => {
        let x = x0 - R() * 0.15 * u;
        while (x < x1) {
          const w = (0.11 + R() * 0.12) * u;
          push(
            rectPoly(x + 0.002, x + w - 0.002, lo - R() * 0.008, hi),
            (a, y) => Math.max(0.006, 0.036 - (0.024 * (y - lo)) / (hi - lo)),
            pick(),
          );
          x += w;
        }
      });
      break;
    case 'fishScale':
      rows(0.13 * u, (j, lo, hi) =>
        run(0.2 * u, (j & 1) * 0.1 * u, (i, a, b) => {
          const r = (b - a) / 2 - 0.003,
            m = (a + b) / 2,
            p = [];
          for (let k = 0; k <= 8; k++) {
            const t = Math.PI + (Math.PI * k) / 8;
            p.push([m + r * Math.cos(t), lo + 0.07 * u + 0.13 * u * Math.sin(t) * 0.9]);
          }
          p.push([m + r, hi], [m - r, hi]);
          push(p, (x, y) => 0.034 - ((0.1 * (y - lo)) / u) * 0.9, pick());
        }),
      );
      break;
    case 'concrete': {
      const w = 1.2 * u,
        h = 0.9 * u;
      rows(h, (j, lo, hi) =>
        run(w, 0, (i, a, b) => {
          rect(a + 0.004, b - 0.004, lo + 0.004, hi - 0.004, 0.03, pick());
          for (const [fx, fy] of [
            [0.2, 0.25],
            [0.8, 0.25],
            [0.2, 0.75],
            [0.8, 0.75],
          ])
            push(openingPoly('octagon', a + w * fx, 0.05, lo + h * fy - 0.025, lo + h * fy + 0.025), 0.032, tone[3]);
        }),
      );
      break;
    }
    case 'boardFormed':
      rows(0.12 * u, (j, lo, hi) =>
        run(1.6 * u, ((j * 0.61) % 1) * 1.6 * u, (i, a, b) => rect(a, b, lo + 0.001, hi - 0.001, 0.022 + R() * 0.012, pick())),
      );
      break;
    case 'ribbedConcrete':
      run(0.12 * u, 0, (i, a, b) => {
        const m = (b - a) / 6;
        rect(a, b, y0, y1, 0.012, tone[1]);
        push(rectPoly(a + m, a + 2 * m, y0, y1), x => 0.013 + (0.024 * (x - a - m)) / m, tone[0]);
        rect(a + 2 * m, b - 2 * m, y0, y1, 0.037, tone[0]);
        push(rectPoly(b - 2 * m, b - m, y0, y1), x => 0.013 + (0.024 * (b - m - x)) / m, tone[0]);
      });
      break;
    case 'rammedEarth':
      rows(0.13 * u, (j, lo, hi) => rect(x0, x1, lo, hi, 0.026 + R() * 0.008, tone[Math.floor(R() * 4)]));
      break;
    case 'metalPanel':
      run(0.3 * u, 0, (i, a, b) => rect(a + 0.006, b - 0.006, y0, y1, 0.028));
      break;
    case 'corrugated': {
      const w = 0.09 * u;
      run(w, 0, (i, a) => {
        for (let k = 0; k < 4; k++) {
          const f = m => 0.02 + 0.014 * Math.sin((m * Math.PI) / 2),
            s = w / 4;
          push(rectPoly(a + k * s, a + (k + 1) * s, y0, y1), x => f(k) + ((f(k + 1) - f(k)) * (x - a - k * s)) / s, tone[0]);
        }
      });
      break;
    }
    case 'standingSeam':
      run(0.45 * u, 0, (i, a, b) => {
        rect(a, b, y0, y1, 0.014, i & 1 ? tone[0] : tone[2]);
        rect(a - 0.009, a + 0.009, y0, y1, 0.042, tone[0]);
      });
      break;
    case 'cassette':
      rows(0.6 * u, (j, lo, hi) => run(1.2 * u, 0, (i, a, b) => rect(a + 0.007, b - 0.007, lo + 0.007, hi - 0.007, 0.03, pick())));
      break;
    case 'terraCotta':
      bond(0.6 * u, 0.15 * u, 0.005, 0.03, 0);
      break;
    case 'squareTile':
      bond(0.15 * u, 0.15 * u, 0.0025, 0.018, 0);
      break;
    case 'subwayTile':
      bond(0.2 * u, 0.1 * u, 0.0025, 0.018, 0.5);
      break;
    case 'hexTile': {
      const r = 0.09 * u,
        w = r * Math.sqrt(3);
      rows(r * 1.5, (j, lo) =>
        run(w, ((j & 1) * w) / 2, (i, a) =>
          push(
            Array.from({ length: 6 }, (_, k) => {
              const t = -Math.PI / 2 - (Math.PI / 6) * 0 + (k * Math.PI) / 3;
              return [a + w / 2 + (r - 0.003) * Math.cos(t), lo + r * 0.75 + (r - 0.003) * Math.sin(t)];
            }),
            0.018,
            pick(),
          ),
        ),
      );
      break;
    }
    case 'plywood':
      run(1.22 * u, 0, (i, a, b) => rows(2.44 * u, (j, lo, hi) => rect(a + 0.003, b - 0.003, lo + 0.003, hi - 0.003, 0.024, tone[3])));
      break;
    case 'concreteTile':
      bond(0.6 * u, 0.6 * u, 0.003, 0.028, 0);
      break;
    case 'beadboard':
      run(0.09 * u, 0, (i, a, b) => rect(a + 0.004, b - 0.004, y0, y1, 0.022));
      break;
    case 'paneling':
    case 'wainscot': {
      const top = style === 'wainscot' ? 1.05 : y1,
        w = 0.62 * u,
        rh = style === 'wainscot' ? 1.05 : 1.15 * u;
      rect(x0, x1, y0, y1, 0.014);
      run(w, 0, (i, a, b) =>
        rows(rh, (j, lo, hi) => {
          if (lo >= top) return;
          hi = Math.min(hi, top);
          rect(a, a + 0.05, lo, hi, 0.026, tone[2]);
          rect(b - 0.05, b, lo, hi, 0.026, tone[2]);
          rect(a + 0.05, b - 0.05, lo, lo + 0.1, 0.026, tone[2]);
          rect(a + 0.05, b - 0.05, hi - 0.06, hi, 0.026, tone[2]);
          rect(a + 0.09, b - 0.09, lo + 0.14, hi - 0.1, 0.021, tone[0]);
        }),
      );
      if (style === 'wainscot') rect(x0, x1, 1.05, 1.09, 0.045, tone[3]);
      break;
    }
    // roof coverings
    case 'slate':
      rows(0.2 * u, (j, lo, hi) =>
        run(0.24 * u, (j & 1) * 0.12 * u, (i, a, b) =>
          push(rectPoly(a + 0.003, b - 0.003, lo, hi), (x, y) => 0.034 - (0.024 * (y - lo)) / (hi - lo), pick()),
        ),
      );
      break;
    case 'pantile':
      rows(0.32 * u, (j, lo, hi) =>
        run(0.24 * u, 0, (i, a, b) => {
          const c = pick(),
            s = (b - a) / 6,
            f = k => 0.018 + 0.05 * Math.max(0, Math.sin((Math.PI * k) / 4));
          for (let k = 0; k < 6; k++)
            push(
              rectPoly(a + k * s, a + (k + 1) * s, lo, hi),
              (x, y) => (k < 4 ? f(k) + ((f(k + 1) - f(k)) * (x - a - k * s)) / s : 0.018) + 0.014 * (1 - (y - lo) / (hi - lo)),
              c,
            );
        }),
      );
      break;
    case 'thatch':
      // wide coats of straw, each hanging a little over the one below
      rows(0.6 * u, (j, lo, hi) =>
        run(0.9 * u, R() * 0.9, (i, a, b) => push(rectPoly(a, b, lo - 0.04 - R() * 0.03, hi), (x, y) => 0.2 - (0.05 * (y - lo)) / (hi - lo), tone[0])),
      );
      break;
    case 'planted':
      rect(x0, x1, y0, y1, 0.09, tone[0]);
      break;
    default:
      rect(x0, x1, y0, y1, 0.03); // stucco, drywall, plaster, membrane
  }
  return out;
}

// Clad one face. side +1 = exterior (+z), -1 = interior. outlines and holes are convex polygons.
/** From afar a covering is closed: without a photograph a wall is one surface, and a roof has broad courses, hardly different from each other. */
const closed = () => NOW.detail === 'far' && !NOW.real, COURSES = new Set(['slate', 'shingle', 'fishScale', 'pantile', 'thatch']);
function sheetsFor(style, x0, x1, y0, y1, tone, R) {
  if (!COURSES.has(style)) return slabsFor(COVER[style] ?? {}, x0, x1, y0, y1, tone);
  const n = Math.max(1, Math.round((y1 - y0) / 1.5)), h = (y1 - y0) / n, t = style === 'thatch' ? 0.18 : 0.034;
  return Array.from({ length: n }, (_, j) => ({ p: rectPoly(x0, x1, y0 + h * j, y0 + h * (j + 1)), t, c: shade(tone[0], 0.95 + R() * 0.09) }));
}

export function skin(list, style, side, z, outlines, holes, tone, u = 1, seed = 1) {
  const b = outlines.map(boundsOf),
    x0 = Math.min(...b.map(q => q[0])),
    x1 = Math.max(...b.map(q => q[1])),
    y0 = Math.min(...b.map(q => q[2])),
    y1 = Math.max(...b.map(q => q[3]));
  const cover = COVER[style], R = rng(seed), photo = NOW.real && cover?.laid, made = dressedIn(cover ? photo || cover.piece || cover.plain : render, tone), whole = !cover || !!cover.plain || !!photo || closed();
  for (const { p, t, c } of photo ? slabsFor(cover, x0, x1, y0, y1, made) : closed() ? sheetsFor(style, x0, x1, y0, y1, made, R) : unitsFor(style, x0, x1, y0, y1, made, u, R)) {
    const own = whole ? { whole } : { unit: p, seed: R() };
    for (const o of outlines) {
      const q = clipTo(p, o);
      if (!q) continue;
      for (const piece of outlines.length > 1 ? cut(q, holes, p, rimOf(o, x0, x1)) : cut(q, holes))
        prism(list, piece, z, typeof t === 'function' ? (x, y) => z + side * t(x, y) : z + side * t, c, 1, own);
    }
  }
}
/** tones with their material: the first three are shades of one thing, so they share it, and boards painted together are nearly one colour */
function dressedIn(find, tone) {
  if (!find) return tone.map((c) => c & 0xffffff);
  const same = find(tone[0]), ids = tone.map((c, i) => (i < 3 ? same : find(c))), painted = NOW.real && ids[0].includes('painted');
  return tone.map((c, i) => as(painted && i < 3 ? between(c & 0xffffff, tone[0] & 0xffffff, 0.7) : c, ids[i]));
}
/** a covering seen as one picture: a single slab, or bands of another colour */
function slabsFor({ t = 0.03, bands }, x0, x1, y0, y1, tone) {
  if (!bands) return [{ p: rectPoly(x0, x1, y0, y1), t, c: tone[0] }];
  const out = [], h = 0.083;
  for (let j = Math.floor(y0 / h / 8) * 8; j * h < y1 - 1e-6; j += 8) out.push({ p: rectPoly(x0, x1, j * h, (j + 6) * h), t, c: tone[0] }, { p: rectPoly(x0, x1, (j + 6) * h, (j + 8) * h), t, c: tone[3] });
  return out;
}
/** a tone in a covering's material, for a surface that is not flat */
export const covered = (style, c) => { const f = NOW.real ? (COVER[style]?.laid ?? COVER[style]?.piece) : COVER[style]?.piece; return f ? as(c, f(c)) : c; };

/** the upper face alone of a flat piece: a board or a tile that lies close to its neighbours */
export const top = (list, poly, z, c, seed) => list.push({ g: new Slab(poly, z, z, 1, { sheet: true, unit: poly, seed }), c, s: seed });

// Outlines made of several strips: every edge except the joints between strips.
export const rimOf = (o, x0, x1) =>
  o
    .map((a, i) => [a, o[(i + 1) % o.length]])
    .filter(([a, b]) => Math.abs(a[0] - b[0]) > 1e-5 || Math.abs(a[0] - x0) < 1e-5 || Math.abs(a[0] - x1) < 1e-5);

export function core(list, outlines, holes, z0, z1, c) {
  const b = outlines.map(boundsOf),
    x0 = Math.min(...b.map(q => q[0])),
    x1 = Math.max(...b.map(q => q[1]));
  for (const o of outlines)
    for (const piece of outlines.length > 1 ? cut(o, holes, [], rimOf(o, x0, x1)) : cut(o, holes)) prism(list, piece, z0, z1, c, 2, { whole: true });
}

// Map a flat [u,v] panel onto a 3D plane. pts run counter-clockwise seen from outside; pts[0] -> pts[1] is the eave.
export function facetFrame(pts) {
  const P = pts.map(p => new THREE.Vector3(...p)),
    u = P[1].clone().sub(P[0]).normalize(),
    n = new THREE.Vector3();
  for (let i = 1; i < P.length - 1; i++)
    n.add(
      P[i]
        .clone()
        .sub(P[0])
        .cross(P[i + 1].clone().sub(P[0])),
    );
  n.normalize();
  const v = n.clone().cross(u),
    m = new THREE.Matrix4().makeBasis(u, v, n).setPosition(P[0]);
  return {
    m,
    poly: P.map(p => {
      const d = p.clone().sub(P[0]);
      return [d.dot(u), d.dot(v)];
    }),
    toLocal: q => {
      const d = new THREE.Vector3(...q).sub(P[0]);
      return [d.dot(u), d.dot(v), d.dot(n)];
    },
  };
}

// Roof facet: deck slab below the plane, covering above it, soffit lining underneath.
export function facet(cover, deck, soffit, pts, style, tone, { t = 0.12, deckC, soffitC, holes = [], u = 1, seed = 1 }) {
  const { m, poly } = facetFrame(pts),
    a = cover.length,
    b = deck.length;
  skin(cover, style, 1, 0, [poly], holes, tone, u, seed);
  // (between slates laid one by one it is dark: only the edges of the deck have the colour of its boards)
  const open = COVER[style] && !COVER[style].plain && !(NOW.real && COVER[style].laid) && !closed();
  if (open) for (const piece of cut(poly, holes)) { prism(deck, piece, 0, -t, deckC, 1, { whole: true }); top(cover, piece, 0, shade(tone[0], 0.5), seed); }
  else core(deck, [poly], holes, -t, 0, deckC);
  moved(cover, m, a);
  moved(deck, m, b);
  if (soffitC != null) {
    const d = soffit.length;
    core(soffit, [insetPoly(poly, 0.01)], holes, -t - 0.012, -t, soffitC);
    moved(soffit, m, d);
  }
}

export const OPENING_SHAPES = ['rect', 'roundArch', 'segmentalArch', 'pointedArch', 'circle', 'octagon'];

export const GLAZING = ['frameless', 'singleDivider', 'cross', 'georgian', 'industrial', 'transom', 'diamond', 'prairie', 'louvred'];

export const CLADDINGS = [
  'verticalWood',
  'clapboard',
  'shiplap',
  'diagonalBoards',
  'slatScreen',
  'logSiding',
  'shingle',
  'fishScale',
  'brick',
  'brickFlemish',
  'brickEnglish',
  'brickStack',
  'brickBanded',
  'herringbone',
  'basketweave',
  'blockwork',
  'adobe',
  'ashlar',
  'dressedStone',
  'ledgestone',
  'rubble',
  'cyclopean',
  'stucco',
  'concrete',
  'boardFormed',
  'ribbedConcrete',
  'rammedEarth',
  'metalPanel',
  'corrugated',
  'standingSeam',
  'cassette',
  'terraCotta',
  'squareTile',
  'subwayTile',
  'hexTile',
];

export const LININGS = [
  'drywall',
  'plaster',
  'woodSlats',
  'exposedBrick',
  'paneling',
  'wainscot',
  'beadboard',
  'plywood',
  'concreteTile',
  'subwayTile',
  'hexTile',
  'shiplap',
  'stucco',
];

/** The functions of a part that read its own tables: `params` (its settings) and `rig` (what moves). */
export function bindPart({ params, rig }) {
  function resolve(user) {
    const p = {};
    if (!NOW.collect) Object.assign(NOW, { real: !!user.real, detail: user.detail ?? 'high', age: user.age ?? 0.6 });
    for (const [k, s] of Object.entries(params())) {
      let v = user[k] ?? s.default;
      if (s.type === 'range') v = THREE.MathUtils.clamp(Number.isFinite(+v) ? +v : s.default, s.min, s.max);
      if (s.type === 'choice' && !s.options.includes(v)) v = s.default;
      p[k] = v;
    }
    return p;
  }
  function pivot(key, pos, cfg = rig()[key], index = 0) {
    const g = new THREE.Group();
    g.name = index ? `${key}_${index + 1}` : key;
    g.position.set(...pos);
    g.userData.rigKey = key;
    g.userData.rig = { ...cfg };
    return g;
  }
  return { resolve, pivot };
}

/** Moves a door, sash, shutter …: `t` runs from closed (0) to open (1). */
export function pose(root, key, t) {
  root.traverse((o) => {
    const r = o.userData.rig;
    if (!r || o.userData.rigKey !== key) return;
    const rest = (o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() });
    const v = r.range[0] + (r.range[1] - r.range[0]) * t;
    if (r.mode === 'track') {
      // sectional door: up, round a quarter bend, then back under the ceiling
      const s = rest.p.y + v, bend = (r.radius * Math.PI) / 2, over = s - r.top, a = THREE.MathUtils.clamp(over / r.radius, 0, Math.PI / 2);
      o.position.y = over <= 0 ? s : r.top + r.radius * Math.sin(a);
      o.position.z = rest.p.z - (over <= 0 ? 0 : r.radius * (1 - Math.cos(a)) + Math.max(0, over - bend));
      o.rotation.x = -a;
    } else if (r.mode === 'slide') o.position[r.axis] = rest.p[r.axis] + v;
    else o.rotation[r.axis] = rest.r[r.axis] + THREE.MathUtils.degToRad(v);
  });
  return root;
}
