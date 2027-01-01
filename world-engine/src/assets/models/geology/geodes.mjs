/*
 * Geodes and nodules, cut open and polished: an egg of rock with bands of agate round a hollow full of crystals, a
 * thunder egg with its star, a septarian nodule with its cracks healed by calcite, a bubble in lava that filled up.
 * Generated geometry, palettes and lettering: MIT.
 */
import * as THREE from 'three';
import { pieces, plain, steps } from '../furniture/kit.mjs';
import { along, choice, clamp, crystal, Facets, gem, lay, mix, plate, post, randomFor, range, recoloured, rock, solid, TAU, toggle, V, write } from './kit.mjs';

const { sin, cos, abs, max, min, PI } = Math, ONE = V(1, 1, 1);
// what is under the rind: bands, each [colour, how wide]; hollow: how much of the radius is left open; then the crystals
// that line it: [kind, how high (in radii), how wide, how many], their colours [crystal, tip, shadow, band] and lustre.
const GEODES = {
  amethyst: { name: 'AMETHYST GEODE', note: 'Quartz with a trace of iron', rind: '#6d7466', skin: ['#8a8f7c', '#4d5449'], bands: [['#3f5a52', 0.06], ['#c9cfc8', 0.05], ['#8fa0a3', 0.05], ['#e7e3ea', 0.1]], hollow: 0.62, line: ['quartz', 0.3, 0.3, 190], colors: ['#7c4fb8', '#3d1d78', '#6a42a4', '#c8b4e0'], clear: 0.62, rough: 0.1 },
  quartz: { name: 'QUARTZ GEODE', note: 'Clear crystals from hot water', rind: '#a8977a', skin: ['#c2b397', '#7c6c53'], lumpy: 1, bands: [['#d8cdb8', 0.07], ['#b9a78d', 0.03], ['#eee9df', 0.09]], hollow: 0.68, line: ['quartz', 0.17, 0.3, 300], colors: ['#dfe6ea', '#ffffff', '#aebcc6', '#f2f4f4'], clear: 0.72, rough: 0.07 },
  calcite: { name: 'DOGTOOTH CALCITE', note: 'The same mineral as chalk', rind: '#9d9384', skin: ['#b6ac9b', '#746a5c'], bands: [['#b8aa90', 0.09], ['#e6dcc4', 0.06]], hollow: 0.74, line: ['dogtooth', 0.5, 0.26, 58], colors: ['#dba94d', '#f3d48a', '#a87528', '#ecc67b'], clear: 0.55, rough: 0.16 },
  celestite: { name: 'CELESTITE', note: 'Blue from strontium', rind: '#c2b79f', skin: ['#d6ccb5', '#938871'], bands: [['#d9d2c0', 0.1], ['#eef0ec', 0.08]], hollow: 0.72, line: ['bladed', 0.34, 0.34, 110], colors: ['#8fbbd8', '#d3e8f3', '#5d8fb2', '#b5d4e6'], clear: 0.6, rough: 0.12 },
  agate: { name: 'AGATE', note: 'Bands laid down one by one', rind: '#7a5a48', skin: ['#96705a', '#523a2e'], angular: 0.55, bands: [['#5b3a2c', 0.05], ['#d9a679', 0.06], ['#f0dcc4', 0.03], ['#b5643c', 0.08], ['#e9c9a4', 0.04], ['#8c4630', 0.05], ['#f4e9da', 0.03], ['#c98a5a', 0.09], ['#eed9c0', 0.05], ['#a3543a', 0.07], ['#e8c8a8', 0.05], ['#d8d4d0', 0.06], ['#f3efe9', 0.04]], hollow: 0.24, line: ['quartz', 0.08, 0.3, 130], colors: ['#ece8e4', '#ffffff', '#b9b2ac', '#f5f2ee'], clear: 0.7, rough: 0.08 },
  'thunder-egg': { name: 'THUNDER EGG', note: 'A star of agate in lava', rind: '#8a6552', skin: ['#a57d68', '#5d4236'], lumpy: 0.6, shell: 0.34, star: 0.62, bands: [['#6b4536', 0.05], ['#3f6d83', 0.09], ['#a9c8d2', 0.05], ['#5a8ba0', 0.1], ['#e4ecec', 0.06], ['#7fa9b8', 0.13], ['#f2f4f2', 0.1], ['#9ec0ca', 0.2]], hollow: 0 },
  septarian: { name: 'SEPTARIAN NODULE', note: 'Mud that shrank and cracked', rind: '#8c8271', skin: ['#a59a86', '#645c4e'], sawn: { base: '#8b8374', size: 0.36, seam: '#dfb04c', width: 0.16 }, hollow: 0 },
  volcanic: { name: 'FILLED LAVA BUBBLE', note: 'Chalcedony in basalt', rind: '#474b4c', skin: ['#5d6263', '#2b2e30'], grains: true, shell: 0.3, bands: [['#3d5a50', 0.07], ['#a8bcc4', 0.08], ['#dfe7ea', 0.05]], hollow: 0.52, line: ['botryoidal', 0.26, 0.5, 34], colors: ['#9db6c4', '#dbe7ec', '#6d8c9c', '#b9cdd6'], clear: 0.5, rough: 0.22 },
};

/** turns a shape into its mirror image (the other side of the cut) */
function mirrored(geometry) {
  for (const [name, a] of Object.entries(geometry.attributes)) {
    if (name === 'position' || name === 'normal') for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const b = (i + 1) * a.itemSize + k, c = (i + 2) * a.itemSize + k, v = a.array[b]; a.array[b] = a.array[c]; a.array[c] = v; }
  }
}
/** a half of the nodule, its cut face in the plane z = 0 and looking along +z */
function half(g, row, r, p, seed, colors, skin) {
  const rng = randomFor(seed), n = steps(72, 24), back = steps(14, 6), phase = (p.seed * 2.399) % TAU, lumpy = row.lumpy ?? 0.35, band = row.bands ?? [], total = band.reduce((s, [, w]) => s + w, 0), open = (row.hollow * (0.7 + 0.3 * p.open)) || 0, shell = row.shell ?? 0.1;
  const swell = (x, y, z) => 1 + 0.045 * sin(x * 2.3 + phase) * cos(y * 2.9 - z * 1.7) + lumpy * (0.028 * sin(x * 9 + y * 7 + phase) * sin(y * 11 - z * 8) + 0.018 * sin(x * 19 - z * 17 + y * 13));
  const egg = [1.12, 0.92, 0.95], outer = (a, t) => { const x = cos(a) * cos(t), y = sin(a) * cos(t), z = -sin(t), k = r * swell(x, y, z); return V(x * egg[0] * k, y * egg[1] * k, z * egg[2] * k); };
  // the outlines on the cut face: the rind's at 0, the hollow's at 1; agates grow corners on their way in, a thunder egg has its star
  const line = (u) => Array.from({ length: n }, (_, i) => {
    const a = i * TAU / n, q = outer(a, 0), far = Math.hypot(q.x, q.y), rim = far * (1 - shell), inner = open > 0 ? open : 0.03;
    let k = rim + (far * inner - rim) * u;
    if (row.star) { const b = ((a + phase) % (TAU / 5)) / (TAU / 5), point = 1 - abs(b * 2 - 1); k *= 1 - row.star * (1 - u * 0.25) * point ** 0.8 * 0.72; }
    if (row.angular) { const sides = 6, b = ((a + phase) % (TAU / sides)) - PI / sides; k *= 1 + row.angular * u * 0.34 * (cos(PI / sides) / cos(b) - 0.93); }
    k *= 1 + 0.018 * sin(a * 5 + u * 3 + phase) * u + 0.01 * sin(a * 13 - phase) * u;
    return V(cos(a) * k, sin(a) * k, 0);
  });
  const rind = new Facets({ a: skin[0], b: skin[1], c: row.rind }), cut = new Facets({ rock: row.sawn?.base ?? mix(row.rind, '#ffffff', 0.08), ...Object.fromEntries(band.map(([c], i) => ['b' + i, c])) }), agate = new Facets({ ...Object.fromEntries(band.map(([c], i) => ['b' + i, c])), ...Object.fromEntries(band.map(([c], i) => ['d' + i, mix(c, '#000000', 0.18)])) });
  // the rind, closed at the back
  const rows = Array.from({ length: back }, (_, k) => Array.from({ length: n }, (_, i) => outer(i * TAU / n, k / back * PI / 2))), pole = outer(0, PI / 2);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (let k = 0; k < back - 1; k++) rind.quad(rows[k][j], rows[k][i], rows[k + 1][i], rows[k + 1][j], sin(i * 1.3 + k * 2.1 + phase) > 0.55 ? 'a' : sin(i * 0.7 - k * 1.9) < -0.75 ? 'b' : 'c'); rind.tri(rows[back - 1][j], rows[back - 1][i], pole, 'c'); }
  // the cut face: a ring of rock, then the bands
  const rim = rows[0], first = line(0), middle = V(0, 0, 0);
  if (row.sawn) for (let i = 0; i < n; i++) cut.tri(middle, rim[i], rim[(i + 1) % n], 'rock');
  else {
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; cut.quad(first[i], rim[i], rim[j], first[j], 'rock'); }
    let at = 0, last = first;
    band.forEach(([, wide], b) => {
      const parts = plain() ? 1 : 2, from = at; at += wide / total;
      for (let q = 1; q <= parts; q++) { const next = line(from + (at - from) * q / parts); for (let i = 0; i < n; i++) { const j = (i + 1) % n; agate.quad(next[i], last[i], last[j], next[j], q === 2 ? 'b' + b : 'd' + b); } last = next; }
    });
    if (!open) for (let i = 0; i < n; i++) agate.tri(middle, last[i], last[(i + 1) % n], 'b' + (band.length - 1));
    else {
      // the hollow and what grew in it
      const deep = min(0.8, open * 1.15), wall = (a, t) => { const i = a / TAU * n, q = last[Math.floor(i) % n].clone().lerp(last[(Math.floor(i) + 1) % n], i % 1).multiplyScalar(cos(t)); q.z = -sin(t) * r * deep * swell(cos(a) * 2, sin(a) * 2, t * 2); return q; }, bed = new Facets({ a: colors[3], b: colors[2] }), ways = steps(36, 14), downs = steps(9, 4);
      for (let i = 0; i < ways; i++) for (let k = 0; k < downs; k++) { const a = i * TAU / ways, b = (i + 1) * TAU / ways, s = k / downs * PI / 2, t = (k + 1) / downs * PI / 2; if (k === downs - 1) bed.tri(wall(a, s), wall(b, s), wall(0, PI / 2), 'b'); else bed.quad(wall(a, s), wall(b, s), wall(b, t), wall(a, t), k < downs / 2 ? 'a' : 'b'); }
      lay(g, gem({ roughness: row.rough + 0.15, clear: row.clear * 0.5, cell: r * 0.08 }), bed, 0);
      const [kind, high, wide, many] = row.line, count = Math.round(many * p.crystals / 0.75 * [1, 0.55, 0.28][plain()]), grown = new Facets({}), hollow = open * r, center = V(0, 0, hollow * 0.55), more = [1, 1.3, 1.7][plain()], main = colors, pale = [mix(colors[0], colors[1], 0.3), ...colors.slice(1)];
      for (let i = 0; i < count; i++) {
        const t = Math.asin(clamp((i + 0.5) / count, 0, 1)) * 0.99, a = (i * 2.39996 + rng() * 0.3) % TAU, foot = wall(a, t), way = center.clone().sub(foot).normalize().add(V((rng() - 0.5) * 0.55, (rng() - 0.5) * 0.55, (rng() - 0.5) * 0.3)).normalize();
        const h = min(high * r * (0.55 + rng() * 0.8) * (kind === 'botryoidal' ? 1 : 0.75 + 0.5 * sin(t)) * Math.sqrt(more), hollow * 0.62), [c, tip, shadow, b] = i % 3 ? main : pale;
        if (h < r * 0.02) continue;
        grown.add(crystal(kind, h, h * wide * (0.85 + rng() * 0.35), { crystal: c, tip, shadow, band: b, core: tip }, rng, '', true).geometry(kind === 'botryoidal' ? 60 : 0), '', new THREE.Matrix4().compose(foot.addScaledVector(way, -h * (kind === 'botryoidal' ? 0.35 : 0.12)), along(way, rng() * TAU), ONE));
      }
      lay(g, gem({ roughness: row.rough, clear: row.clear, cell: r * 0.06 }), grown, kind === 'botryoidal' ? 60 : 0);
    }
  }
  const stone = row.grains ? { size: 0.0042, second: ['#333738', 0.34], third: ['#79854f', 0.05], holes: 0.3, glint: 0.2 } : { size: r * 0.03, second: [skin[0], 0.25], third: [skin[1], 0.15], holes: 0.1 }, s = row.sawn;
  lay(g, rock(stone, { photo: { id: 'rock-pale', scale: 0.3 } }), rind, 50);
  lay(g, s ? rock({ size: s.size * r, second: [mix(s.base, '#ffffff', 0.12), 0.4], third: [s.seam, 0], seams: s.width, glint: 0 }, { roughness: 0.14 }) : rock(stone, { roughness: 0.2 }), cut, 0);
  lay(g, gem({ roughness: 0.12, clear: 0.2, cell: r * 0.12 }), agate, 0);
}
const LOOKS = { museum: { stand: '#2c2a28', trim: '#b9935a', label: '#eee8d8', ink: '#29373b' }, oak: { stand: '#8d6a45', trim: '#c9a566', label: '#f1ead9', ink: '#3b3027' }, white: { stand: '#e4e3de', trim: '#9aa3a8', label: '#ffffff', ink: '#2b3236' } };
const SHOWN = ['One half', 'Both halves', 'Closed'];
const one = (row) => ({
  finishes: Object.fromEntries(Object.entries(LOOKS).map(([name, c]) => [name, { primary: row.colors?.[0] ?? row.sawn?.seam ?? row.bands[1][0], ...c }])),
  own: {
    halves: choice(SHOWN, 'Shown', 'One half on its stand, both halves, or the nodule still closed.'), radius: range(0.15, 0.04, 0.9, 0.01, 'Radius', 'In metres: a fist is 0.05, a showpiece as high as a child 0.6.'),
    ...(row.line && { crystals: range(0.75, 0.1, 1, 0.05, 'Crystals', 'How closely they stand.'), open: range(1, 0, 1, 0.05, 'Hollow', 'How much of it has stayed open.') }),
    lean: range(28, 0, 80, 1, 'Leaning back', 'In degrees.'), stand: toggle(true, 'Stand', 'A stand with three brass rests and its name.'), seed: range(1, 1, 999, 1, 'Variation', 'Another one of the same kind.'),
  },
  make(g, c, p) {
    const r = p.radius, two = p.halves === SHOWN[1], closed = p.halves === SHOWN[2], lean = (closed ? 0 : p.lean) * PI / 180, colors = row.colors ? recoloured(row.colors, c.primary) : ['#ffffff', '#ffffff', '#ffffff', '#ffffff'], own = row.sawn ? { ...row, sawn: { ...row.sawn, seam: c.primary } } : row, q = { crystals: 0.75, open: 1, ...p };
    const foot = p.stand ? 0.022 + r * 0.16 : 0;
    for (const side of two ? [-1, 1] : [0]) {
      const at = new THREE.Group(); g.add(at); half(at, own, r, q, 7 + p.seed * 31 + side * 5, colors, row.skin);
      if (closed) { const other = new THREE.Group(); at.add(other); other.rotation.y = PI; half(other, own, r, q, 99 + p.seed, colors, row.skin); }
      at.rotation.set(-lean, 0, 0); if (side > 0) at.traverse((o) => { if (o.isMesh) mirrored(o.geometry); });
      // it stands on its lowest point
      let low = 0; const v = new THREE.Vector3(); for (let i = 0; i < 48; i++) for (let k = 0; k <= 12; k++) { const a = i * TAU / 48, t = k / 12 * PI / 2; v.set(cos(a) * cos(t) * 1.12, sin(a) * cos(t) * 0.92, -sin(t) * 0.95).applyEuler(at.rotation); low = min(low, v.y * r * 1.03); }
      at.position.set(side * r * 1.22, foot - low, closed ? 0 : r * 0.34);
      if (!p.stand) continue;
      const wood = new Facets(c), gold = new Facets(c), words = new Facets(c), x = side * r * 1.22, w = r * 2.1, d = r * 1.7, high = 0.018 + r * 0.04;
      plate(wood, w, d, high, x, 0, 0, r * 0.2, min(0.004, r * 0.02), 'stand');
      for (const [px, pz] of [[-0.5, 0.34], [0.5, 0.34], [0, -0.5]]) { post(gold, r * 0.035, r * 0.05, foot - high + r * 0.16, x + px * r, high, pz * r, 'trim', 12); }
      if (side <= 0) { const high2 = max(0.012, r * 0.15), z = d / 2 - high2 * 0.75, f = new Facets(c); plate(words, w * 0.72, high2, 0.0016, x, high, z, 0.002, 0.0003, 'label'); write(f, row.name, 0, 0, 0, high2 * 0.42, 'ink', { align: 'center', most: w * 0.66 }); if (plain() < 2) write(f, row.note, 0, -high2 * 0.3, 0, high2 * 0.19, 'ink', { align: 'center', most: w * 0.66 }); words.add(f.geometry(), '', new THREE.Matrix4().makeTranslation(x, high + 0.0019, z - high2 * 0.02).multiply(new THREE.Matrix4().makeRotationX(-PI / 2))); }
      lay(g, solid({ roughness: 0.5, photo: 'wood-walnut' }), wood); lay(g, solid({ roughness: 0.32, metalness: 0.8 }), gold, 40); lay(g, solid({ roughness: 0.75 }), words);
    }
  },
});
export const { createAsset, getSchema, params, PIECES } = pieces(Object.fromEntries(Object.entries(GEODES).map(([id, row]) => [id, one(row)])));
