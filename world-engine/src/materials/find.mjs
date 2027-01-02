import { MATERIALS, NUMBER } from './library.mjs';

export const materialById = (id) => MATERIALS[NUMBER[id] - 1];
/** The kinds of material, in the order the list has them, with a name for each: what things are built of, what nature is made of, and what things are made of. */
export const GROUPS = {
  brick: 'Brick', stone: 'Stone walls', front: 'House fronts', roof: 'Roofs', wood: 'Wood', plaster: 'Plaster and earth', concrete: 'Concrete',
  paving: 'Paving and roads', tile: 'Tiles and marble', metal: 'Metal', glass: 'Glass',
  ground: 'Ground', plants: 'Grass, moss and leaves', rock: 'Rock', water: 'Water, snow and ice', bark: 'Bark', gem: 'Crystals and gems', animal: 'Fur, skin and shell',
  fabric: 'Cloth and leather', weave: 'Rope, net and wicker', paper: 'Paper, card and cork', plastic: 'Plastic and rubber', food: 'Food', goods: 'Small goods',
};
/** one of each kind, whose picture shows what the kind is */
export const SAMPLES = {
  brick: 'flemish-bond-red-brick', stone: 'fieldstone-wall', front: 'black-and-white-half-timbering', roof: 'roof-clay', wood: 'western-red-cedar', plaster: 'fine-sand-stucco',
  concrete: 'cracked-concrete-slab', paving: 'fan-laid-granite-setts', tile: 'fish-scale-wall-tile', metal: 'metal-corrugated', glass: 'petal-stained-glass',
  ground: 'pea-gravel', plants: 'grass-meadow', rock: 'granite-cliff', water: 'glacier-ice', bark: 'ponderosa-pine-bark', gem: 'malachite', animal: 'leopard-fur',
  fabric: 'buttoned-velvet-teal', weave: 'wicker', paper: 'damask-wallpaper-sage', plastic: 'tyre-tread', food: 'jelly-beans', goods: 'wood-screws',
};

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** a colour as it is seen: lightness, then how far to red or green, yellow or blue (OKLab) */
function seen([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const LOOKS = [{}, ...MATERIALS].map((m) => seen(m.mean ?? [0.2, 0.2, 0.2]));
const rgb = (colour) => { const n = typeof colour === 'number' ? colour : parseInt(String(colour).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => toLinear(c / 255)); };
/** how unlike a material's own colour is to another (0 the same, 1 black against white); a hue that differs counts most */
export function unlike(number, colour) {
  const a = LOOKS[number], b = seen(rgb(colour));
  return Math.hypot((a[0] - b[0]) * 0.7, (a[1] - b[1]) * 1.6, (a[2] - b[2]) * 1.6);
}
/** how far apart their hues are, however light or dark each is (0 the same, above 0.4 plainly another colour) */
export function hueApart(number, colour) {
  const [a, b] = [MATERIALS[number - 1]?.mean ?? [0.2, 0.2, 0.2], rgb(colour)].map((c) => { const l = Math.max(0.004, c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722); return c.map((v) => v / l); });
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 0.5;
}
/** Of these materials (ids), the one whose own colour is nearest to `colour` (a number or '#rrggbb'). */
export function nearest(ids, colour) {
  let best = ids[0], d = Infinity;
  for (const id of ids) { const u = unlike(NUMBER[id], colour); if (u < d) { d = u; best = id; } }
  return best;
}

/** words that people use for what the library calls something else */
const ALSO = { tarmac: 'asphalt', bitumen: 'asphalt', blacktop: 'asphalt', timber: 'wood', lumber: 'wood', cement: 'concrete', lawn: 'grass', turf: 'grass', couch: 'upholstery', sofa: 'upholstery', cushion: 'upholstery', dirt: 'soil', earth: 'soil', stucco: 'render', aluminum: 'aluminium', gray: 'grey', colored: 'coloured', jeans: 'denim', fur: 'hide', plaid: 'tartan', fence: 'boards', window: 'glass', curtain: 'linen' };
const stem = (w) => (w.length > 4 ? w.replace(/(ies|es|s)$/, '') : w), split = (text) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const TEXTS = new WeakMap();
const textOf = (m) => { let t = TEXTS.get(m); if (!t) TEXTS.set(m, (t = { name: [...split(m.id), ...split(m.name)].map(stem), called: split(m.name).map(stem), tags: [...split(m.tags), ...split(GROUPS[m.group] ?? m.group)].map(stem) })); return t; };
/** how well a word fits a material: best if its name has it, less if one of its words only begins with or holds it, least if it is among its tags */
function fits({ name, tags }, w) {
  const has = (list, all, start, inside) => (list.includes(w) ? all : list.some((x) => x.startsWith(w)) ? start : list.some((x) => x.includes(w)) ? inside : 0);
  return has(name, 4, 2.5, 1.5) || has(tags, 1, 0.8, 0.4);
}
/**
 * Looks for materials by words in their names, kinds and tags: those that have all of them or, where none has, the most
 * of them. The best come first, above all those that are called just that ("oak" is oak before it is an oak shingle);
 * with a colour, those nearest to it.
 */
export function findMaterials(words = '', { group, colour, limit = Infinity } = {}) {
  const want = split(String(words)).map(stem), hits = [];
  let most = want.length ? 1 : 0;
  MATERIALS.forEach((m, i) => {
    if (group && m.group !== group) return;
    const text = textOf(m);
    let score = 0, found = 0;
    for (const w of want) { const fit = fits(text, w) || (ALSO[w] ? fits(text, stem(ALSO[w])) * 0.8 : 0); if (fit) { found++; score += fit; } }
    if (found < most) return;
    most = found;
    score += 2 * text.called.filter((w) => want.includes(w)).length / text.called.length;
    hits.push([found, score - (colour === undefined ? 0 : unlike(i + 1, colour) * 10), m]);
  });
  return hits.filter((h) => h[0] === most).sort((a, b) => b[1] - a[1]).slice(0, limit).map((h) => h[2]);
}
