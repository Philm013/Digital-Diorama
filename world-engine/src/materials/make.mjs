import { BY_SLUG, FAMILIES, NO_ADJUST, NO_WEATHER, defaults, generate, levelMap, lookOf, pieceMap, scaleMap, shade, shiftOf, strayMap } from './generators.mjs';
import { ADJUST } from './orders.mjs';

/**
 * Makes the pictures of a generated material, in the form the photographs have (photos.mjs): its colour, and six grey
 * pictures in one. It needs neither a page nor three.js, so it runs in a worker (makeWorker.mjs) and in Node.
 *
 * An order says what differs from the material as the library has it, every part of it optional:
 *   seed     which of its endless variants: a whole number
 *   colors   its colours, '#rrggbb' or null for the usual one, in the order `settingsOf` lists them
 *   params   the settings of its family, by name
 *   weather  what the years did: moss, lichen, snow, wet, dust, wear, each 0 to 1
 *   adjust   relief 0 to 3, hue -180 to 180, sat 0 to 2, light 0.2 to 2, rough -1 to 1, even 0 to 1
 *   span     1 to 4: so many times as wide a tile, with more in it before it repeats
 */
const within = (v, lo, hi, usual) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : usual);
const HEX = /^#?([0-9a-f]{6})$/i;

export function recipeOf(slug, order) {
  const m = BY_SLUG.get(slug), r = defaults(m), { defs } = FAMILIES[m.family];
  if (!order) return r;
  if (Number.isFinite(order.seed)) r.seed = Math.abs(Math.round(order.seed)) % 1e6;
  r.colors = r.colors.map((c, i) => { const hex = HEX.exec(order.colors?.[i] ?? ''); return hex ? `#${hex[1].toLowerCase()}` : c; });
  for (const [k, [, lo, hi]] of Object.entries(defs)) r.params[k] = within(order.params?.[k], lo, hi, r.params[k]);
  for (const k of Object.keys(NO_WEATHER)) r.weather[k] = within(order.weather?.[k], 0, 1, r.weather[k]);
  for (const [k, [lo, hi]] of Object.entries(ADJUST)) r.adjust[k] = within(order.adjust?.[k], lo, hi, r.adjust[k]);
  if (order.span > 1) r.span = Math.round(within(order.span, 1, 4, 1));
  return r;
}

/** What can be set on a material, in words, with the values it has by itself. */
export function settingsOf(slug) {
  const m = BY_SLUG.get(slug), f = FAMILIES[m.family], r = defaults(m);
  return {
    family: f.label, seed: r.seed, colors: r.colors.map((value, i) => ({ label: f.swatches[i] ?? `Colour ${i + 1}`, value })),
    params: Object.entries(f.defs).map(([key, [label, min, max, , step]]) => ({ key, label, min, max, step: step ?? 0.01, value: r.params[key] })),
    weather: r.weather, adjust: Object.entries(ADJUST).map(([key, [min, max]]) => ({ key, min, max, value: NO_ADJUST[key] })),
  };
}

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
/** the mean of each square of `k` by `k` points of a picture with `ch` numbers a point */
function smaller(data, N, ch, k) {
  if (k === 1) return data;
  const n = N / k, out = new Uint8Array(n * n * ch);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < ch; c++) {
    let sum = 0; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) sum += data[((y * k + b) * N + x * k + a) * ch + c];
    out[(y * n + x) * ch + c] = sum / (k * k) + 0.5;
  }
  return out;
}
const bytes = (f) => { const o = new Uint8Array(f.length); for (let i = 0; i < o.length; i++) o[i] = Math.min(1, Math.max(0, f[i])) * 255 + 0.5; return o; };
/** a picture turned a quarter, so that a grain that ran up it runs along it: a point at (x, y) from the top left goes to (y, N - 1 - x) */
function turned(data, N, ch) {
  const out = new data.constructor(data.length);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < ch; c++) out[((N - 1 - x) * N + y) * ch + c] = data[(y * N + x) * ch + c];
  return out;
}
const mean = (d) => { let sum = 0; for (let i = 0; i < d.length; i++) sum += d[i]; return sum / d.length; };

/** What the sixth picture of a material holds: its own shade, or what it has beside that. The table of photos.mjs has the same numbers. */
export const HOLDS = { shade: 0, metal: 1, glow: 2, through: 3 };
const holdsOf = (s) => (s.e ? 'glow' : s.through ? 'through' : s.m ? 'metal' : 'shade');

/** The colour of a made tile as RGBA from the top left, what shines in it (0 to 255, or null), and its mean colour where it is solid. */
function coloured({ s }, base) {
  const n = s.N * s.N, { data, ch } = base, colour = new Uint8ClampedArray(n * 4), glow = s.e && new Uint8Array(n), sum = [0, 0, 0]; let all = 0;
  for (let i = 0, j = 0; i < n; i++, j += ch) {
    const t = i * 4, solid = ch === 4 ? data[j + 3] / 255 : 1;
    colour[t] = data[j]; colour[t + 1] = data[j + 1]; colour[t + 2] = data[j + 2]; colour[t + 3] = 255;
    if (glow) { // (what shines has the colour of its light at full strength, and the glow says how much of it there is)
      const { r, g, b } = s.e, top = Math.min(1, Math.max(r[i], g[i], b[i]));
      if (top > 0.02) { const much = Math.min(1, top * 4); [r, g, b].forEach((e, c) => { colour[t + c] += ((e[i] / top) * 255 - colour[t + c]) * much; }); glow[i] = top * 255; }
    }
    for (let c = 0; c < 3; c++) sum[c] += LINEAR[colour[t + c]] * solid;
    all += solid;
  }
  return { colour, glow, mean: sum.map((v) => +(v / Math.max(all, 1)).toFixed(4)), solid: all / n };
}
/** What the library and the shader have to know of it. */
const infoOf = (m, recipe, { s }, { mean: of, solid }, turn) => ({
  size: s.size, mean: of, rough: +mean(s.r).toFixed(3), metal: +(s.m ? mean(s.m) : 0).toFixed(3),
  // (how deep the eye may see into it: of a cliff that is a small part of its relief)
  deep: +Math.min(s.depth, s.size * 0.06).toPrecision(3), holds: holdsOf(s), ...(s.o && { open: +solid.toFixed(3) }),
  shift: turn ? quarter(shiftOf(m, recipe, s)) : shiftOf(m, recipe, s), look: lookOf(m),
});
/** how a material may be moved about once its pictures are turned a quarter */
const quarter = (s) => ({ ...s, upright: !s.upright, ...(s.steps && { steps: [s.steps[1], s.steps[0]] }) });

/**
 * The pictures of a material, `N` pixels across (256, 512 or 1024): { N, H, colour, maps, parts, scale, info }, the first
 * two as RGBA from the top left. `colour` is N across; `maps` holds six pictures of `H` (512 at most), three across: the
 * slope to the right and up, the height (or, if it has holes, how solid it is), then roughness, shade, and metal, glow or
 * how clear it is (`info.holds`). `parts` and `scale` are what hides the repeat of things that must stay whole and of stripes that
 * run on (spread.mjs). With `turn` it is turned a quarter, for wood whose grain is to run along the picture.
 */
export function draw(slug, order, N, { turn = false } = {}) {
  const m = BY_SLUG.get(slug), recipe = recipeOf(slug, order), ms = generate(recipe, N), { s } = ms, H = Math.min(512, N), k = N / H;
  const base = ms.get('basecolor'), dyed = coloured(ms, base), info = infoOf(m, recipe, ms, dyed, turn);
  const q = (data, ch) => smaller(turn ? turned(data, N, ch) : data, N, ch, k), flat = (f) => q(f instanceof Uint8Array ? f : bytes(f), 1);
  const normal = q(ms.normal(false).data, 3), last = { glow: dyed.glow, through: s.through, metal: s.m }[info.holds];
  const way = (c, flip) => { const o = new Uint8Array(H * H); for (let i = 0; i < o.length; i++) o[i] = flip ? 255 - normal[i * 3 + c] : normal[i * 3 + c]; return o; };
  const six = [turn ? way(1, true) : way(0), turn ? way(0) : way(1), flat(s.o ?? s.h), flat(s.r), flat(ms.ao), last ? flat(last) : new Uint8Array(H * H)];
  const maps = new Uint8ClampedArray(H * 3 * H * 2 * 4).fill(255);
  six.forEach((d, t) => {
    const ox = (t % 3) * H, oy = t > 2 ? H : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { const o = ((y + oy) * H * 3 + x + ox) * 4; maps[o] = maps[o + 1] = maps[o + 2] = d[y * H + x]; }
  });
  const { way: how } = info.shift, parts = how === 'lines' ? levelMap(s.lines, N, true) : how === 'cells' ? strayMap(s.pieces, s.h, N, true) : how === 'pieces' ? pieceMap(s.pieces, s.h, N, true) : null;
  return { N, H, colour: turn ? turned(dyed.colour, N, 4) : dyed.colour, maps, parts, scale: how === 'lines' ? scaleMap(s.lines, base, N) : null, info };
}

/** The lit tile seen from above, as a list shows it: RGB, 512 pixels across, and what the library has to know of it. */
export function card(slug, order, turn = false) {
  const m = BY_SLUG.get(slug), recipe = recipeOf(slug, order), ms = generate(recipe, 512);
  return { N: 512, lit: shade(ms), info: infoOf(m, recipe, ms, coloured(ms, ms.get('basecolor')), turn) };
}
