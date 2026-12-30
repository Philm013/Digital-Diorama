import { MATERIALS } from './library.mjs';

/** A material's number, by its id: its place in the list, counted from 1 (0 is no photograph at all). */
export const NUMBER = Object.fromEntries(MATERIALS.map((m, i) => [m.id, i + 1]));
export const materialById = (id) => MATERIALS[NUMBER[id] - 1];
/** The kinds of material, in the order the list has them, with a name for each. */
export const GROUPS = {
  brick: 'Brick', stone: 'Stone walls', roof: 'Roofs', metal: 'Metal', wood: 'Wood', plaster: 'Plaster and earth', concrete: 'Concrete',
  paving: 'Paving and roads', tile: 'Tiles and marble', ground: 'Ground', rock: 'Rock', bark: 'Bark', fabric: 'Cloth, leather, weaves', other: 'Other',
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

/**
 * Looks for materials by words in their names, groups and tags: those that have all of them or, where none has, the most
 * of them. The best come first; with a colour, those nearest to it.
 */
export function findMaterials(words = '', { group, colour, limit = Infinity } = {}) {
  const want = String(words).toLowerCase().split(/[\s,]+/).filter(Boolean).map((w) => (w.length > 4 ? w.replace(/(ies|es|s)$/, '') : w));
  const hits = [];
  let most = want.length ? 1 : 0;
  MATERIALS.forEach((m, i) => {
    if (group && m.group !== group) return;
    const name = m.name.toLowerCase(), all = `${m.id} ${name} ${GROUPS[m.group] ?? m.group} ${m.tags}`.toLowerCase();
    let score = 0, found = 0;
    for (const w of want) if (all.includes(w)) { found++; score += m.id.includes(w) ? 3 : name.includes(w) ? 2 : 1; }
    if (found < most) return;
    most = found;
    hits.push([found, score - (colour === undefined ? 0 : unlike(i + 1, colour) * 8), m]);
  });
  return hits.filter((h) => h[0] === most).sort((a, b) => b[1] - a[1]).slice(0, limit).map((h) => h[2]);
}
