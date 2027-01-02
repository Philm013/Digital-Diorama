/**
 * How a generated material can be ordered otherwise than the library has it: { seed, colors, params, weather, adjust, span }.
 * make.mjs says what each is and makes it, in a worker; a page needs no more of it than what is here.
 */
/** what the years do to it, each 0 to 1 */
export const WEATHER = ['moss', 'lichen', 'snow', 'wet', 'dust', 'wear'];
/** what is turned up or down once it is made: the least, the most, and what leaves it as it is */
export const ADJUST = { relief: [0, 3, 1], hue: [-180, 180, 0], sat: [0, 2, 1], light: [0.2, 2, 1], rough: [-1, 1, 0], even: [0, 1, 1] };

const PARTS = ['seed', 'colors', 'params', 'weather', 'adjust', 'span'];
/** An order with only what it says, always in the same words, or null if that is nothing. */
export function tidyOrder(make) {
  const out = {}, number = (v) => (Number.isFinite(v) ? +(+v).toFixed(4) : undefined);
  for (const part of PARTS) {
    const v = make?.[part];
    if (part === 'seed' || part === 'span') { if (Number.isFinite(v) && !(part === 'span' && Math.round(v) <= 1)) out[part] = Math.round(v); }
    else if (part === 'colors') { if (Array.isArray(v) && v.some((c) => c !== null && c !== undefined)) out.colors = v.slice(0, 4).map((c) => (typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c ? String(c).toLowerCase() : null)); }
    else if (v && typeof v === 'object') {
      const some = Object.keys(v).sort().map((k) => [k, number(v[k])]).filter(([k, x]) => x !== undefined && !(part === 'adjust' && ADJUST[k]?.[2] === x));
      if (some.length) out[part] = Object.fromEntries(some);
    }
  }
  return Object.keys(out).length ? out : null;
}
