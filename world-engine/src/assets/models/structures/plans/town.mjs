/*
 * The town: shops and a market, offices and flats, and the places people share, from the school and the library to the
 * station, the fire house and the bus stop.
 *
 * License: MIT.
 */
import { along, at, bay, block, corners, count, dormer, flag, hall, many, num, pick, Q, sides, solid, stack, storey, tan, tower, words, yard } from './shared.mjs';

/** what a street of shops is made of */
const SHOPS = [
  { style: 'victorian', signText: 'BAKER', colorway: 'heritage-brick', wall: 'brickFlemish', top: 'mansard', awning: true },
  { style: 'cafe', signText: 'CAFE', colorway: 'mediterranean', wall: 'stucco', top: 'parapet' },
  { style: 'victorian', signText: 'BOOKS', colorway: 'coastal', wall: 'clapboard', top: 'gable', smallPanes: true },
  { style: 'market', signText: 'FLOWERS', colorway: 'cottage', wall: 'rubble', top: 'stepped' },
  { style: 'modern', signText: 'STUDIO', colorway: 'monochrome', wall: 'ribbedConcrete', top: 'parapet' },
  { style: 'shutter', signText: 'CYCLES', colorway: 'industrial-loft', wall: 'brick', top: 'gable' },
];
/** a shop with rooms over it: a shopfront, windows in each storey above and a roof of its own */
function shop(add, s, { W = 6, D = 8, floors = 2, ends = [solid] } = {}) {
  const G = 3.7, H = 2.9, cw = s.colorway, T = 0.26, base = { colorway: cw, exteriorCladding: s.wall, interiorLining: 'plaster' }, win = { surfaceType: 'sashWindow', surround: s.wall === 'stucco' || s.wall === 'clapboard' ? 'casing' : 'voussoirs', openingScale: 0.42, sillHeight: 0.8, headHeight: 2.35 };
  add('foundation-base', { type: 'slab', width: W, depth: D, height: 0.15, steps: false, colorway: cw }); add('wall-shopfront', { style: s.style, signText: s.signText, width: W, height: G, awning: !!s.awning, smallPanes: !!s.smallPanes, colorway: cw }, 0, 0.12, D / 2 - 0.13);
  storey(add, { W, D: D - 0.26, H: G, y: 0.12, T, base, front: null, right: ends, left: ends, back: [win, { surfaceType: 'entryDoor', doorStyle: 'plank', headHeight: 2.1, width: 1.7 }] }); add('floor-deck', { finish: 'boards', structure: 'none', width: W - 0.5, depth: D - 0.6, colorway: cw }, 0, 0.17);
  for (let i = 1; i < floors; i++) { const y = 0.12 + G + (i - 1) * H; storey(add, { W, D, H, y, T, base, front: [win, win], right: ends, left: ends, back: [win, win], trim: 'plain' }); add('floor-deck', { width: W - 0.5, depth: D - 0.5, colorway: cw }, 0, y + 0.05); }
  const top = 0.12 + G + (floors - 1) * H;
  if (s.top === 'gable') add('roof-pitched', { covering: 'slate', width: W, depth: D, pitch: 40, gableCladding: s.wall, colorway: cw, rafters: false }, 0, top);
  else if (s.top === 'mansard') { add('roof-pitched', { form: 'mansard', covering: 'slate', width: W, depth: D, pitch: 62, colorway: cw, rafters: false, overhang: 0.2 }, 0, top); for (const x of [-W / 4, W / 4]) add('roof-dormer', { form: 'barrel', width: 1.1, height: 1.35, roofPitch: 72, colorway: cw }, x, top + 0.42, D / 2 - 0.02); }
  else if (s.top === 'stepped') { add('wall-gable-end', { profile: 'stepped', opening: 'roundArch', openingSize: 0.9, width: W, eaveHeight: 0, rise: 3, steps: 5, exteriorCladding: s.wall, colorway: cw }, 0, top, D / 2 - T / 2); add('roof-pitched', { covering: 'pantile', width: D - 0.3, depth: W, pitch: 43, gableCladding: s.wall, colorway: cw, rafters: false, verge: 0 }, 0, top, -0.15, Q); }
  else { add('roof-pitched', { form: 'flat', covering: 'membrane', width: W, depth: D, colorway: cw, rafters: false }, 0, top); add('cornice-trim', { profile: s.wall === 'stucco' ? 'dentil' : 'coping', length: W, colorway: cw }, 0, top + 0.28, D / 2); }
  return top;
}
/** a temple front: `n` columns `h` high on a podium of steps, under a pediment, standing out from the wall at z */
function portico(add, { w, out, h, y, n, order, cw, podium = true }, x, z) {
  const to = at(add, x, 0, z), d = Math.min(0.62, h * 0.12), top = y + h, e = 0.42;
  if (podium) to('foundation-base', { type: 'podium', finish: 'ashlar', width: w + 0.4, depth: out + 0.5, height: y, colorway: cw }, 0, 0, out / 2 + 0.2);
  along(w - d - 0.1 + (w - d - 0.1) / (n - 1), n, (u) => to('column-post', { order, height: h, diameter: d, colorway: cw }, u, y, out - d / 2 - 0.1)); for (const s of [-1, 1]) to('column-post', { order: 'pier', height: h, diameter: d, colorway: cw }, s * (w / 2 - d / 2 - 0.05), y, d / 2);
  for (const [u, v, l, ry] of [[0, out, w, 0], [w / 2, out / 2, out, Q], [-w / 2, out / 2, out, -Q]]) to('cornice-trim', { profile: 'modillion', length: l, colorway: cw }, u, top + 0.02, v, ry); to('floor-deck', { finish: 'concrete', structure: 'slab', width: w - 0.04, depth: out, colorway: cw, outside: true }, 0, top + e, out / 2);
  const rise = (w / 2) * tan(19); to('wall-gable-end', { eaveHeight: 0, rise, width: w, opening: 'none', groundOpening: 'none', exteriorCladding: 'ashlar', colorway: cw, thickness: 0.3 }, 0, top + e, out - 0.2); to('roof-pitched', { covering: 'standingSeam', width: out, depth: w, pitch: 19, gableInfill: false, gutters: false, rafters: false, verge: 0.12, colorway: cw }, 0, top + e, out / 2, Q);
}
/** a lamp, a bench and a bin along the kerb */
const kerb = (add, W, z) => { for (const s of [-1, 1]) add('fittings', { type: 'lampPost' }, s * (W / 2 - 1), 0.04, z); add('fittings', { type: 'bench' }, -1, 0.04, z, Math.PI); add('yard-props', { type: 'bin' }, 0.6, 0.04, z); };
const BRICK = { exteriorCladding: 'brickFlemish', interiorLining: 'plaster' };

export const TOWN = {
  shop: {
    name: 'Shop', summary: 'A shop with its front, awning and a flat above.',
    set: { trade: pick('Trade', 'baker', ['baker', 'cafe', 'books', 'flowers', 'studio', 'cycles'], 'What it sells, and with it the look of the front.'), sign: words('Sign', '', 'What the sign says; empty for the trade’s own.'), floors: count('Floors', 2, 1, 4, 'With the shop itself.') },
    plan(add, o) { const s = SHOPS[['baker', 'cafe', 'books', 'flowers', 'studio', 'cycles'].indexOf(o.trade)]; shop(add, { ...s, ...(o.sign ? { signText: o.sign } : {}), ...(o.colorway ? { colorway: o.colorway } : {}) }, { floors: o.floors, ends: [solid, solid] }); if (o.grounds) { yard(add, 'flagstone', 8, 2.6, 0, 5.4); add('yard-props', { type: 'pots', length: 1.2, seed: 6 }, 2.4, 0.04, 4.6); if (o.trade === 'cafe') for (const x of [-2, 0.4]) add('fittings', { type: 'cafeTable' }, x, 0.04, 5.6); } },
  },
  'high-street': {
    name: 'High street', summary: 'A row of shops, each of its own age and material, with flats over them and a pavement with lamps and benches.',
    set: { shops: count('Shops', 5, 2, 6, 'Fronts in the row.') },
    plan(add, o) {
      let x = 0; const w = [6, 5.4, 5, 5.6, 6.4, 6], f = [3, 2, 3, 2, 3, 2], all = w.slice(0, o.shops).reduce((s, q) => s + q, 0);
      for (let i = 0; i < o.shops; i++) { shop(at(add, x + w[i] / 2 - all / 2), { ...SHOPS[i], ...(o.colorway ? { colorway: o.colorway } : {}) }, { W: w[i], floors: f[i] }); x += w[i]; }
      if (o.grounds) for (let u = -all / 2; u < all / 2 - 0.1; u += 15) { const l = Math.min(15, all / 2 - u); yard(add, 'flagstone', l, 3, u + l / 2, 5.5); kerb(at(add, u + l / 2), l, 6.6); }
    },
  },
  office: {
    name: 'Office block', summary: 'A curtain-walled block with a glass canopy, a lift core, ceilings, screens and a planted wall.',
    set: { floors: count('Floors', 5, 2, 12, 'Storeys above the ground.'), facade: pick('Facade', 'unitised', ['unitised', 'stick', 'spandrel', 'fins', 'briseSoleil', 'precast', 'timberGrid', 'punched', 'doubleSkin'], 'How its walls are made.') },
    plan(add, o) {
      const n = o.floors, F = 3.6, cw = o.colorway ?? 'monochrome', face = { system: o.facade, floors: n, floorHeight: F, slabs: false, colorway: cw };
      add('foundation-base', { type: 'slab', width: 15.6, depth: 12.6, height: 0.2, steps: false, colorway: cw });
      add('wall-facade-grid', { ...face, width: 15, bays: 10 }, 0, 0, 6); add('wall-facade-grid', { ...face, width: 15, bays: 10 }, 0, 0, -6, Math.PI); add('wall-facade-grid', { ...face, width: 11.6, bays: 8 }, 7.4, 0, 0, Q); add('wall-facade-grid', { ...face, width: 11.6, bays: 8 }, -7.4, 0, 0, -Q);
      for (let i = 0; i <= n; i++) add('floor-deck', { finish: i === n ? 'concrete' : i ? 'carpet' : 'terrazzo', structure: i ? 'slab' : 'none', width: 14.6, depth: 11.6, voidType: i && i < n ? 'stair' : 'none', voidX: 4.6, voidZ: -3.3, voidWidth: 5.3, voidDepth: 3.4, colorway: cw, ...(i === n ? { outside: true } : {}) }, 0, i * F + 0.06);
      add('elevator-core', { floors: Math.min(12, n), floorHeight: F, cars: 2, colorway: cw, outside: true }, 4.6, 0, -4.2);
      for (let i = 0; i < n; i++) { add('ceiling-panel', { type: 'grid', width: 9, depth: 10, height: 2.8, spacing: 1.2, colorway: cw }, -2.4, i * F, 0); if (i) add('wall-partition', { style: i % 2 ? 'officeGlass' : 'cubicle', width: 5, height: i % 2 ? 2.7 : 1.5, colorway: cw }, -2.6, i * F + 0.06, i % 2 ? 1 : 0); }
      add('canopy-awning', { type: 'glass', width: 5, projection: 2.4, height: 3.1, colorway: cw }, 0, 0, 6.05); add('wall-living', { system: 'moss', width: 4, height: 3, colorway: cw }, -4.4, 0.06, 4.2); for (const x of [-4.6, 0]) add('fittings', { type: 'hvac', size: 1.3 }, x, n * F + 0.1, -1.6);
      if (o.grounds) { yard(add, 'flagstone', 15, 5, 0, 8.7); for (const s of [-1, 1]) { add('yard-props', { type: 'raisedBed', length: 4, seed: 4 + s, colorway: 'monochrome' }, s * 5, 0.04, 9.6); add('fittings', { type: 'bench' }, s * 5, 0.04, 8.2); } add('yard-props', { type: 'bikeRack', length: 3 }, 8.6, 0, 8, Q); }
    },
  },
  'corner-shop': {
    name: 'Corner shop', summary: 'A shop on the bend of two streets, with a rounded corner, a domed turret and crates of fruit on the pavement.',
    plan(add, o) {
      const W = 8, D = 8, G = 3.7, H = 2.9, cw = o.colorway ?? 'heritage-brick', base = { colorway: cw, ...BRICK }, win = { surfaceType: 'sashWindow', surround: 'voussoirs', openingScale: 0.42, sillHeight: 0.8, headHeight: 2.35 }, r = 1.7;
      add('foundation-base', { type: 'slab', width: W, depth: D, height: 0.15, steps: false, colorway: cw }); add('wall-shopfront', { style: 'victorian', signText: 'GROCER', width: 6, height: G, awning: true, colorway: cw }, -1, 0.12, D / 2 - 0.13); add('wall-shopfront', { style: 'victorian', signText: 'FRUIT AND VEG', width: 6, height: G, awning: true, doorSide: 'right', colorway: cw }, W / 2 - 0.13, 0.12, -1, Q);
      storey(add, { W: W - 0.26, D: D - 0.26, H: G, y: 0.12, base, front: null, right: null, left: many(2, solid), back: [win, solid] }); add('floor-deck', { finish: 'checker', structure: 'none', width: W - 0.6, depth: D - 0.6, colorway: cw }, 0, 0.17);
      for (const s of [0, 1]) { const y = 0.12 + G + s * H; storey(add, { W, D, H, y, base, front: [win, win, { surfaceType: 'openFrame', openingScale: 0.8, headHeight: 2.6, width: 2 }], right: [{ surfaceType: 'openFrame', openingScale: 0.8, headHeight: 2.6, width: 2 }, win, win], left: many(2, solid), back: [win, win], trim: 'plain' }); add('floor-deck', { width: W - 0.5, depth: D - 0.5, colorway: cw }, 0, y + 0.05); add('wall-curved', { plan: 'drum', radius: r, height: H, thickness: 0.3, exteriorCladding: 'brickFlemish', openings: 7, openingWidth: 0.8, sill: 0.8, head: 2.35, windowMullionStyle: 'singleDivider', colorway: cw }, W / 2 - r + 0.35, y, D / 2 - r + 0.35); }
      add('column-post', { order: 'castIron', height: G, diameter: 0.22, colorway: cw }, W / 2 - 0.35, 0.12, D / 2 - 0.35);
      const top = 0.12 + G + 2 * H; add('roof-pitched', { form: 'hip', covering: 'slate', width: W, depth: D, pitch: 36, colorway: cw, rafters: false }, 0, top); add('wall-curved', { plan: 'drum', radius: r, height: 0.9, thickness: 0.3, exteriorCladding: 'brickFlemish', openings: 0, colorway: cw }, W / 2 - r + 0.35, top, D / 2 - r + 0.35); add('roof-dome-spire', { type: 'dome', radius: r + 0.12, drum: 0, stretch: 1.25, colorway: cw, ...(o.colorway ? {} : { roof: '#6f9a86' }) }, W / 2 - r + 0.35, top + 0.88, D / 2 - r + 0.35);
      stack(add, { finish: 'brick', height: 2.1, colorway: cw }, -W / 2 + 0.7, top + 1.2, -1);
      if (o.grounds) { yard(add, 'flagstone', 11, 2.6, 1.3, D / 2 + 1.4); yard(add, 'flagstone', 2.6, 8, D / 2 + 1.4, 0); for (const [x, z, ry] of [[-3, D / 2 + 0.6, 0], [1.6, D / 2 + 0.6, 0], [W / 2 + 0.6, -3, Q]]) add('fittings', { type: 'crates', length: 1.8, seed: Math.round(x * 3 + 12) }, x, 0.04, z, ry); add('fittings', { type: 'lampPost' }, W / 2 + 2, 0.04, D / 2 + 2); }
    },
  },
  'market-hall': {
    name: 'Market hall', summary: 'An open hall of arches with stalls under its roof, a clock over the entrance and a council room above.',
    plan(add, o) {
      const W = 15, D = 9, A = 3.8, H = 2.9, cw = o.colorway ?? 'limestone', base = { colorway: cw, exteriorCladding: 'ashlar', interiorLining: 'plaster' }, win = { surfaceType: 'sashWindow', openingShape: 'segmentalArch', surround: 'voussoirs', openingScale: 0.42, sillHeight: 0.7, headHeight: 2.35 };
      add('foundation-base', { type: 'plinth', finish: 'ashlar', width: W + 0.8, depth: D + 0.8, height: 0.3, colorway: cw }); add('floor-deck', { finish: 'flagstone', structure: 'none', width: W, depth: D, colorway: cw, outside: true }, 0, 0.34);
      for (const s of [-1, 1]) { add('wall-arcade', { width: W, bays: 5, height: A, springHeight: 1.7, column: 'pier', cladding: 'ashlar', cornice: 'none', depth: 0.6, colorway: cw }, 0, 0.3, s * (D / 2 - 0.3), s > 0 ? 0 : Math.PI); add('wall-arcade', { width: D - 1.2, bays: 3, height: A, springHeight: 1.7, column: 'pier', cladding: 'ashlar', cornice: 'none', depth: 0.6, colorway: cw }, s * (W / 2 - 0.3), 0.3, 0, s * Q); }
      const y = 0.3 + A; add('floor-deck', { structure: 'joists', width: W, depth: D, colorway: cw, outside: true }, 0, y + 0.05); storey(add, { W, D, H, y, base, trim: 'quoins', front: many(5, win), back: many(5, win), right: many(2, win), left: many(2, win) }); sides(W, D, (x, z, ry, len) => add('cornice-trim', { profile: 'string', length: len, colorway: cw }, x, y - 0.06, z, ry));
      add('roof-pitched', { form: 'hip', covering: 'slate', width: W, depth: D, pitch: 38, overhang: 0.45, colorway: cw, rafters: false }, 0, y + H); const top = y + H + tan(38) * (D / 2);
      add('roof-dome-spire', { type: 'cupola', radius: 1.1, colorway: 'coastal', ...(o.colorway ? {} : { roof: '#5b6f68' }) }, 0, top - 0.6); add('fittings', { type: 'clock', size: 0.8, colorway: cw }, 0, top + 0.75, 1.25); add('fittings', { type: 'vane' }, 0, top + 3.1);
      for (const [x, z, ry, i] of [[-4.6, 1.3, 0, 1], [0, 1.3, 0, 2], [4.6, 1.3, 0, 3], [-4.6, -1.9, Math.PI, 4], [4.6, -1.9, Math.PI, 5]]) add('fittings', { type: 'stall', length: 3, seed: i * 3, colorway: ['cottage', 'heritage-brick', 'coastal'][i % 3] }, x, 0.36, z, ry); add('stair-flight', { layout: 'uShape', rise: A, railing: 'iron', width: 0.9, colorway: cw, outside: true }, 0, 0.36, -1.2);
    },
  },
  'market-square': {
    name: 'Market stalls', summary: 'Rows of striped stalls on the setts, with crates, a lamp or two and strings of flags.',
    set: { stalls: count('Stalls', 6, 2, 10, 'In two rows.') },
    plan(add, o) {
      const n = Math.ceil(o.stalls / 2), W = n * 4.2 + 1; yard(add, 'setts', Math.min(20, W), 9.4); for (let i = 0; i < o.stalls; i++) { const back = i >= n, x = ((back ? i - n : i) - (n - 1) / 2) * 4.2; add('fittings', { type: 'stall', length: 2.8 + ((i * 7) % 3) * 0.3, seed: i + 2, colorway: o.colorway ?? ['cottage', 'heritage-brick', 'coastal', 'mediterranean'][(i * 3) % 4] }, x, 0.04, back ? 2.6 : -2.6, back ? Math.PI : 0); if (i % 2) add('fittings', { type: 'crates', length: 1.3, seed: i }, x + 2, 0.04, back ? 1.2 : -1.2, i); }
      for (const s of [-1, 1]) add('fittings', { type: 'lampPost' }, s * (W / 2 - 0.4), 0.04, 0); add('fittings', { type: 'bunting', length: Math.min(20, W - 1), size: 1.35 }, 0, 0.04, 0);
    },
  },
  'apartment-tower': {
    name: 'Tower block', summary: 'A slab of flats with balconies stacked up its front, a lift core and a garden on its roof.',
    set: { floors: count('Floors', 10, 6, 12, 'Storeys of flats.') },
    plan(add, o) {
      const n = o.floors, F = 2.9, W = 17, D = 11, cw = o.colorway ?? 'monochrome', y0 = 3.6, face = { floors: n, floorHeight: F, slabs: false, vents: false, colorway: cw, parapet: true }, warm = o.colorway ? {} : { clad: '#d8cbb4' };
      add('foundation-base', { type: 'slab', width: W + 0.6, depth: D + 0.6, height: 0.2, steps: false, colorway: cw }); storey(add, { W, D, H: y0, y: 0.1, base: { colorway: 'heritage-brick', exteriorCladding: 'brickStack', interiorLining: 'plaster' }, front: [{ surfaceType: 'curtainWall', openingScale: 0.9, headHeight: 3 }, { surfaceType: 'slidingGlass', openingScale: 0.7, headHeight: 2.6, width: 4.4 }, { surfaceType: 'curtainWall', openingScale: 0.9, headHeight: 3 }], right: many(3, solid), left: many(3, solid), back: [solid, { surfaceType: 'garageDoor', openingScale: 0.8, headHeight: 2.6 }, solid, solid], trim: 'plain' });
      add('wall-facade-grid', { ...face, ...warm, system: 'punched', width: W, bays: 8 }, 0, y0, D / 2 - 0.2); add('wall-facade-grid', { ...face, ...warm, system: 'punched', width: W, bays: 8 }, 0, y0, -D / 2 + 0.2, Math.PI); for (const s of [-1, 1]) add('wall-facade-grid', { ...face, ...warm, system: 'punched', width: D - 0.8, bays: 3 }, s * (W / 2 - 0.2), y0, 0, s * Q);
      for (let i = 0; i <= n; i++) add('floor-deck', { finish: i === n ? 'concrete' : 'boards', structure: 'slab', width: W - 0.5, depth: D - 0.5, colorway: cw, ...(i === n ? { outside: true } : {}) }, 0, y0 + i * F + 0.06);
      for (let i = 0; i < n; i++) for (const x of [-W * 0.3125, W * 0.3125]) add('balcony-unit', { type: 'cantilever', rail: i % 2 ? 'glass' : 'slats', width: 3.6, depth: 1.5, planters: i % 3 === 0, seed: i + 1, colorway: cw }, x, y0 + i * F + 0.1, D / 2 + 0.02);
      const top = y0 + n * F; block(at(add, 1, top - 0.24, -1.4), { W: 6, D: 4, H: 2.8, y: 0.3, base: { colorway: 'heritage-brick', exteriorCladding: 'brickStack', interiorLining: 'plaster' }, front: [solid, { surfaceType: 'louver', openingScale: 0.6 }], back: [solid], plinth: false, floor: false, roof: { form: 'flat', covering: 'membrane' } }); add('fittings', { type: 'solar', length: 6 }, -4.6, top + 0.06, -1); add('yard-props', { type: 'raisedBed', length: 5, seed: 3 }, -4.6, top + 0.1, 2.6); add('fittings', { type: 'mast', length: 1.4 }, 6.6, top + 0.1, -3);
      if (o.grounds) { yard(add, 'flagstone', W, 4, 0, D / 2 + 2.2); for (const s of [-1, 1]) { add('wall-boundary', { style: 'hedge', width: 6, height: 0.9, seed: 5 + s, colorway: 'cottage' }, s * 5, 0, D / 2 + 4.2); add('fittings', { type: 'lampPost' }, s * 2.4, 0.04, D / 2 + 3.6); } }
    },
  },
  pub: {
    name: 'Pub', summary: 'An old inn of timber and plaster with bow windows, a painted sign, benches in front and a brewhouse behind.',
    plan(add, o) {
      const W = 11, D = 7, b = 0.25, H = 2.7, cw = o.colorway ?? 'cottage', own = o.colorway ? {} : { painted: '#6a2a2a' }, low = { colorway: cw, ...own, exteriorCladding: 'brickFlemish', interiorLining: 'wainscot', ...(o.colorway ? {} : { clad: '#a65f45' }) }, bow = { unit: { type: 'bow', windowMullionStyle: 'georgian' }, openingScale: 0.6, sillHeight: 0.8, headHeight: 2.15 }, win = { surfaceType: 'window', windowMullionStyle: 'diamond', openingScale: 0.4, sillHeight: 0.9, headHeight: 2.1 }, door = { surfaceType: 'entryDoor', doorMaterial: 'painted', doorStyle: 'sixPanel', width: 1.8, headHeight: 2.15 };
      add('foundation-base', { type: 'plinth', finish: 'rubble', width: W, depth: D, height: b, colorway: cw }); storey(add, { W, D, H, y: b, base: low, front: [bow, door, bow, win], right: [win, win], back: [win, solid, { ...door, doorStyle: 'plank' }, win], left: [solid, win], trim: 'plain' }); add('floor-deck', { finish: 'flagstone', structure: 'none', width: W - 0.5, depth: D - 0.5, colorway: cw }, 0, b + 0.05); add('floor-deck', { width: W - 0.5, depth: D - 0.1, colorway: cw }, 0, b + H + 0.05);
      for (const s of [-1, 1]) { along(W, 2, (x) => add('wall-timber-frame', { pattern: 'closeStudding', width: W / 2, height: 2.6, bays: 5, opening: 'window', jetty: s > 0 ? 0.35 : 0, colorway: cw }, s * x, b + H, s * (D / 2 - 0.12 + (s > 0 ? 0.35 : 0)), s > 0 ? 0 : Math.PI)); add('wall-timber-frame', { pattern: 'boxFrame', width: D + 0.1, height: 2.6, bays: 5, opening: 'window', colorway: cw }, s * (W / 2 - 0.12), b + H, 0.17, s * Q); }
      const top = b + H + 2.6; add('roof-pitched', { covering: 'slate', width: W, depth: D + 0.36, pitch: 47, gableCladding: 'stucco', rafters: false, colorway: cw, ...(o.colorway ? {} : { roof: '#8f4f37', clad: '#efe6d2' }) }, 0, top, 0.17); for (const x of [-3.2, 3.2]) dormer(add, { form: 'gable', width: 1.4, colorway: cw, cladding: 'stucco', ...(o.colorway ? {} : { roof: '#8f4f37' }) }, x, top, D / 2 + 0.35, 0, 47, 0.75);
      for (const x of [-W / 2 + 0.8, 1.4]) stack(add, { finish: 'brick', cap: 'pots', height: 2.6, colorway: 'heritage-brick' }, x, top + 2.3, -0.9);
      add('fittings', { type: 'lantern', size: 1.4 }, -1.9, b + 2.3, D / 2 + 0.02); add('fittings', { type: 'sign', text: 'THE HERON', length: 3.4, size: 1.1, colorway: cw, ...own }, 2.2, b + H - 0.42, D / 2 + 0.06);
      block(at(add, -W / 2 + 2.4, 0, -D / 2 - 2.4), { W: 4.6, D: 4.8, H: 2.7, y: 0.2, base: low, front: null, back: [win], left: [solid, { surfaceType: 'entryDoor', doorStyle: 'plank', width: 1.6 }], right: [win], floor: { finish: 'flagstone' }, roof: { covering: 'slate', pitch: 40, ...(o.colorway ? {} : { roof: '#8f4f37' }) }, ridge: 'z' });
      if (o.grounds) { yard(add, 'setts', W + 1, 5, 0, D / 2 + 2.6); for (const x of [-3.4, 0, 3.4]) add('fittings', { type: 'picnicTable' }, x, 0.04, D / 2 + 3); add('fittings', { type: 'barrels', length: 1.4 }, W / 2 + 1.2, 0, 1); add('yard-props', { type: 'pots', length: 1.8, seed: 9 }, -W / 2 + 1.4, 0.04, D / 2 + 1); }
    },
  },
  school: {
    name: 'School', summary: 'A brick school with tall windows, a bell turret over the hall and a playground marked out in front.',
    set: { classrooms: count('Classrooms', 4, 2, 6, 'Along the front.') },
    plan(add, o) {
      const cw = o.colorway ?? 'heritage-brick', b = 0.3, D = 7, H = 3.6, k = Math.ceil(o.classrooms / 2), w = 5.6, base = { colorway: cw, ...BRICK }, tall = { surfaceType: 'sashWindow', openingShape: 'segmentalArch', surround: 'voussoirs', openingCount: 2, openingScale: 0.62, sillHeight: 0.9, headHeight: 3.1 }, plinth = { finish: 'rubble', steps: false }, roof = { covering: 'slate', pitch: 38, overhang: 0.35 };
      const hallW = 8, ridge = hall(add, { W: hallW, L: D + 2.6, H: 4.4, y: b, pitch: 46, profile: 'gable', base, side: [solid, { ...tall, openingCount: 1, openingScale: 0.4, sillHeight: 1.4, headHeight: 3.8 }, solid], front: { opening: 'roundArch', openingSize: 1.7, groundOpening: 'archDoor', windowMullionStyle: 'georgian' }, back: { opening: 'circle', openingSize: 1 }, floor: { finish: 'herringbone' }, roof: { covering: 'slate' }, truss: { type: 'queenPost' } });
      add('foundation-base', { type: 'plinth', ...plinth, steps: true, width: hallW, depth: D + 2.6, height: b, colorway: cw });
      for (const s of [-1, 1]) { const n = s < 0 ? k : o.classrooms - k; if (!n) continue; const W = n * w + 0.4, to = at(add, s * (hallW / 2 + W / 2 - 0.02), 0, -0.4); block(to, { W, D, H, y: b, base, trim: 'plain', front: many(n, tall), back: many(n, tall), right: s > 0 ? [tall] : null, left: s < 0 ? [tall] : null, plinth, floor: { finish: 'herringbone' }, roof }); add('cornice-trim', { profile: 'corbel', length: W, colorway: cw }, s * (hallW / 2 + W / 2), b + H - 0.32, D / 2 - 0.4); }
      add('roof-dome-spire', { type: 'cupola', radius: 0.8, stretch: 1.2, colorway: 'coastal' }, 0, ridge - 0.4, -1); add('fittings', { type: 'bell', size: 0.45 }, 0, ridge + 0.55, -1); add('fittings', { type: 'vane' }, 0, ridge + 3, -1); add('fittings', { type: 'clock', size: 0.8, colorway: cw }, 0, b + 7.6, (D + 2.6) / 2 + 0.06);
      if (o.grounds) { const z = D / 2 + 6; yard(add, 'concrete', 20, 8, 0, z, { colorway: 'monochrome' }); for (const [x, t] of [[-7, 'climber'], [6.4, 'roundabout']]) add('yard-props', { type: t }, x, 0.06, z + 0.6); add('fittings', { type: 'bench' }, 2.8, 0.05, z - 2.6); add('fittings', { type: 'flag', length: 2.4 }, -3, 0.05, z - 2.4); along(21, 3, (x, i) => add('wall-boundary', { style: 'iron', width: 7, height: 1.4, gate: i === 1 ? 'pedestrian' : 'none', colorway: cw }, x, 0, z + 4.2)); }
    },
  },
  library: {
    name: 'Library', summary: 'A stone library with a portico of columns, tall arched windows, shelves to the ceiling and a glass dome over the reading room.',
    plan(add, o) {
      const W = 16, D = 11, b = 1, H = 5.4, cw = o.colorway ?? 'limestone', base = { colorway: cw, exteriorCladding: 'ashlar', interiorLining: 'paneling' }, tall = { surfaceType: 'window', openingShape: 'roundArch', windowMullionStyle: 'georgian', surround: 'voussoirs', openingScale: 0.5, sillHeight: 0.9, headHeight: 4.3 }, open = { surfaceType: 'entryDoor', openingShape: 'roundArch', doorStyle: 'sixPanel', openingScale: 0.5, headHeight: 3.4 };
      add('foundation-base', { type: 'plinth', finish: 'ashlar', width: W, depth: D, height: b, steps: false, colorway: cw }); storey(add, { W, D, H, y: b, T: 0.4, base, trim: 'pilaster', front: [tall, tall, { ...open, width: 4.6 }, tall, tall], right: many(3, tall), left: many(3, tall), back: many(5, tall) }); add('floor-deck', { finish: 'checker', structure: 'none', width: W - 0.8, depth: D - 0.8, colorway: cw }, 0, b + 0.05);
      const top = b + H; sides(W, D, (x, z, ry, len) => { add('cornice-trim', { profile: 'modillion', length: len, scale: 1.3, colorway: cw }, x, top - 0.1, z, ry); add('cornice-trim', { profile: 'parapet', length: len, colorway: cw }, x, top + 0.55, z, ry); }); add('floor-deck', { finish: 'concrete', structure: 'slab', width: W, depth: D, colorway: cw, outside: true }, 0, top + 0.3); add('wall-curved', { plan: 'drum', radius: 3.1, height: 1.7, thickness: 0.35, exteriorCladding: 'ashlar', openings: 10, openingWidth: 0.9, openingShape: 'segmentalArch', sill: 0.4, head: 1.4, colorway: cw }, 0, top + 0.32, -0.6); add('roof-dome-spire', { type: 'glass', radius: 3.2, drum: 0, stretch: 0.75, colorway: cw }, 0, top + 2.02, -0.6);
      portico(add, { w: 7.4, out: 3, h: 4, y: b, n: 4, order: 'ionic', cw }, 0, D / 2); add('fittings', { type: 'lettering', text: 'LIBRARY', length: 4, size: 0.74, colorway: cw, metal: '#4a3b2a' }, 0, b + 4.88, D / 2 + 2.95);
      for (const s of [-1, 1]) for (const z of [-3, 0.2, 3.2]) add('wall-partition', { style: 'bookcase', width: 3.6, height: 3.4, colorway: 'heritage-brick' }, s * 5.2, b + 0.05, z);
      if (o.grounds) { yard(add, 'flagstone', 12, 4, 0, D / 2 + 6); for (const s of [-1, 1]) { add('fittings', { type: 'bench' }, s * 4.4, 0.04, D / 2 + 5.4); add('fittings', { type: 'lampPost' }, s * 5.6, 0.04, D / 2 + 7.2); add('wall-boundary', { style: 'hedge', width: 4, height: 0.8, seed: 5 + s, colorway: 'cottage' }, s * 6.2, 0, D / 2 + 1.2); } }
    },
  },
  museum: {
    name: 'Museum', summary: 'A temple front on broad steps, with a rotunda behind it and wings lit from the roof.',
    plan(add, o) {
      const cw = o.colorway ?? 'limestone', b = 1.4, W = 18, D = 9, H = 5.6, base = { colorway: cw, exteriorCladding: 'ashlar', interiorLining: 'plaster' }, niche = { surfaceType: 'window', openingShape: 'segmentalArch', openingScale: 0.3, sillHeight: 1.2, headHeight: 3.8, windowMullionStyle: 'georgian' };
      add('foundation-base', { type: 'podium', finish: 'ashlar', width: 10, depth: 5, height: b, colorway: cw }, 0, 0, D / 2 + 2.4); add('foundation-base', { type: 'plinth', finish: 'ashlar', width: W, depth: D, height: b, steps: false, colorway: cw }); storey(add, { W, D, H, y: b, T: 0.4, base, trim: 'pilaster', front: [niche, niche, { surfaceType: 'openFrame', openingScale: 0.6, headHeight: 4.2, width: 5 }, niche, niche], right: [niche, niche], left: [niche, niche], back: many(5, solid) }); add('floor-deck', { finish: 'terrazzo', structure: 'none', width: W - 0.8, depth: D - 0.8, colorway: cw }, 0, b + 0.05);
      const top = b + H; sides(W, D, (x, z, ry, len) => { add('cornice-trim', { profile: 'dentil', length: len, scale: 1.3, colorway: cw }, x, top - 0.12, z, ry); }); add('roof-pitched', { form: 'flat', covering: 'membrane', skylights: 6, width: W, depth: D, colorway: cw }, 0, top);
      portico(add, { w: 9.6, out: 4.4, h: 5, y: b, n: 6, order: 'corinthian', cw, podium: false }, 0, D / 2);
      add('wall-curved', { plan: 'drum', radius: 4, height: 2.6, thickness: 0.4, exteriorCladding: 'ashlar', openings: 14, openingWidth: 0.8, openingShape: 'roundArch', sill: 0.7, head: 2.1, colorway: cw }, 0, top + 0.3, 0); add('roof-dome-spire', { type: 'dome', radius: 4.1, drum: 0, stretch: 0.95, colorway: cw, ...(o.colorway ? {} : { roof: '#7fa08c' }) }, 0, top + 2.88);
      if (o.grounds) { for (const s of [-1, 1]) { add('fittings', { type: 'flag', length: 3 }, s * 6.6, 0, D / 2 + 6); add('fittings', { type: 'bench' }, s * 7, 0, D / 2 + 1.4); add('yard-props', { type: 'raisedBed', length: 5, seed: 3 + s, colorway: 'limestone' }, s * 6.8, 0, D / 2 + 3.4); } yard(add, 'flagstone', 18, 3, 0, D / 2 + 8.6); }
    },
  },
  'town-hall': {
    name: 'Town hall', summary: 'A civic hall with a clock tower over the arched entrance, a balcony for speeches and flags along the front.',
    plan(add, o) {
      const cw = o.colorway ?? 'heritage-brick', b = 0.6, W = 17, D = 9, H = 3.3, base = { colorway: cw, ...BRICK }, win = { surfaceType: 'sashWindow', surround: 'voussoirs', openingShape: 'segmentalArch', openingScale: 0.46, sillHeight: 0.8, headHeight: 2.75 }, S = 4.6;
      const top = block(add, { W, D, H, n: 2, y: b, base, trim: 'quoins', front: (s) => [win, win, { surfaceType: 'openFrame', openingScale: 0.7, headHeight: 2.8, width: S - 0.6 }, win, win], back: () => many(5, win), right: () => many(2, win), left: () => many(2, win), plinth: { finish: 'ashlar', steps: false }, floor: { finish: 'herringbone' }, roof: { form: 'hip', covering: 'slate', pitch: 36, overhang: 0.4 } }), z = D / 2 - S / 2 + 1.3; sides(W, D, (x, y, ry, len) => add('cornice-trim', { profile: 'modillion', length: len, colorway: cw }, x, top - 0.4, y, ry));
      const t = at(add, 0, 0, z); add('foundation-base', { type: 'plinth', finish: 'ashlar', width: S, depth: S, height: b, colorway: cw }, 0, 0, z); const arch = { surfaceType: 'entryDoor', openingShape: 'roundArch', doorStyle: 'sixPanel', openingScale: 0.5, headHeight: 2.9 }, light = { ...win, openingScale: 0.34 }, h = tower(t, { S, y: b, base, stages: [{ H, all: [solid], front: [arch] }, { H, all: [solid], front: [{ surfaceType: 'frenchDoor', openingScale: 0.4, headHeight: 2.5 }] }, { H: 3, all: [light] }, { H: 3.4, all: [solid] }] });
      sides(S, S, (x, y, ry) => { t('fittings', { type: 'clock', size: 1.5, colorway: cw }, x * 1.02, h - 1.7, y * 1.02, ry); t('cornice-trim', { profile: 'modillion', length: S, scale: 1.2, colorway: cw }, x, h - 0.1, y, ry); }); t('wall-arcade', { width: 2.6, bays: 1, height: 2.6, springHeight: 1.3, cladding: 'ashlar', column: 'square', colorway: cw }, 0, h + 0.4, 1.1); for (const [x, y, ry] of [[0, -1.1, Math.PI], [1.1, 0, Q], [-1.1, 0, -Q]]) t('wall-arcade', { width: ry === Math.PI ? 2.6 : 1.8, bays: 1, height: 2.6, springHeight: 1.3, cladding: 'ashlar', column: 'square', colorway: cw }, x, h + 0.4, y, ry); t('floor-deck', { finish: 'concrete', structure: 'slab', width: S, depth: S, colorway: cw, outside: true }, 0, h + 0.4); t('fittings', { type: 'bell', size: 0.8 }, 0, h + 0.45, 0); t('roof-dome-spire', { type: 'spire', radius: 1.9, drum: 0, sides: 8, stretch: 1, colorway: cw, ...(o.colorway ? {} : { roof: '#6f9a86' }) }, 0, h + 3); t('fittings', { type: 'vane' }, 0, h + 3 + 1.9 * 2.9);
      add('balcony-unit', { type: 'corbelled', rail: 'stone', width: 3.4, depth: 1.2, colorway: 'limestone' }, 0, b + H, z + S / 2 + 0.02); for (const s of [-1, 1]) { add('fittings', { type: 'flag', length: 2.6, size: 1.1 }, s * 5, 0, D / 2 + 3); if (o.grounds) add('fittings', { type: 'bench' }, s * 6.5, 0.04, D / 2 + 1); } if (o.grounds) yard(add, 'setts', 18, 6, 0, D / 2 + 3.1);
    },
  },
  'fire-station': {
    name: 'Fire station', summary: 'Bays with tall red doors for the engines, a watch room above and a tower to dry the hoses.',
    set: { bays: count('Bays', 3, 1, 5, 'Doors for engines.') },
    plan(add, o) {
      const cw = o.colorway ?? 'heritage-brick', b = 0.12, bw = 4.6, W = o.bays * bw + 0.6, D = 10, G = 4.4, H = 2.8, own = o.colorway ? {} : { composite: '#b32a20', painted: '#b32a20', door: '#b32a20', trim: '#efe9da' }, base = { colorway: cw, ...own, ...BRICK }, gate = { surfaceType: 'garageDoor', openingScale: 0.84, headHeight: 3.7, surround: 'voussoirs' }, win = { surfaceType: 'sashWindow', surround: 'voussoirs', openingCount: 2, openingScale: 0.56, sillHeight: 0.8, headHeight: 2.3 };
      storey(add, { W, D, H: G, y: b, T: 0.36, base, front: many(o.bays, gate), back: many(o.bays, solid), right: [solid, { surfaceType: 'entryDoor', doorMaterial: 'painted', doorStyle: 'halfLight', width: 2 }, solid], left: many(3, solid), trim: 'quoins' }); add('floor-deck', { finish: 'concrete', structure: 'slab', width: W, depth: D, colorway: cw }, 0, b + 0.03); storey(add, { W, D, H, y: b + G, base, front: many(o.bays, win), back: many(o.bays, win), right: [win, win], left: [win, win], trim: 'quoins' }); add('floor-deck', { width: W - 0.5, depth: D - 0.5, colorway: cw }, 0, b + G + 0.05);
      const top = b + G + H; add('cornice-trim', { profile: 'string', length: W, colorway: cw, ...own }, 0, b + G - 0.08, D / 2); add('roof-pitched', { form: 'hip', covering: 'slate', width: W, depth: D, pitch: 32, colorway: cw, rafters: false }, 0, top); add('fittings', { type: 'sign', text: 'FIRE STATION', length: Math.min(W - 1.5, 6), size: 1.1, colorway: cw, ...own }, 0, b + G - 0.62, D / 2 + 0.07);
      const S = 3.2, t = at(add, -W / 2 - S / 2 + 0.05, 0, -D / 2 + S / 2 + 0.6), slot = { surfaceType: 'window', openingScale: 0.24, sillHeight: 0.8, headHeight: 2.4, windowMullionStyle: 'cross' }, h = tower(t, { S, y: b, base, stages: [{ H: 4.4, all: [solid], front: [{ surfaceType: 'entryDoor', doorMaterial: 'painted', headHeight: 2.1, openingScale: 0.4 }] }, { H: 3, all: [slot] }, { H: 3, all: [slot] }, { H: 2.6, all: [{ surfaceType: 'louver', openingScale: 0.5, sillHeight: 0.5, headHeight: 2.1 }] }] }); t('roof-pitched', { form: 'pyramid', covering: 'slate', width: S, depth: S, pitch: 35, overhang: 0.4, colorway: cw, rafters: false }, 0, h); t('foundation-base', { type: 'slab', width: S, depth: S, height: 0.15, steps: false, colorway: cw });
      if (o.grounds) { yard(add, 'concrete', Math.min(20, W + 1), 7, 0, D / 2 + 3.5, { colorway: 'monochrome' }); add('fittings', { type: 'flag', length: 2.6 }, W / 2 + 0.9, 0, D / 2 + 1.4); add('fittings', { type: 'lantern', size: 1.6, colorway: 'monochrome' }, W / 2 - 0.4, b + 3.4, D / 2 + 0.03); }
    },
  },
  clinic: {
    name: 'Clinic', summary: 'A low white clinic round a planted court, with a covered way to the door and a ramp for wheels.',
    plan(add, o) {
      const cw = o.colorway ?? 'monochrome', b = 0.25, H = 3, own = o.colorway ? {} : { clad: '#eef0ec', trim: '#4f7f7a', frame: '#3f5a5a' }, base = { colorway: cw, ...own, exteriorCladding: 'stucco', interiorLining: 'plaster' }, band = { surfaceType: 'ribbonWindow', openingScale: 0.8, sillHeight: 1, headHeight: 2.3 }, flat = { form: 'flat', covering: 'planted', gutters: false };
      const wing = (x, z, W, D, q) => block(at(add, x, 0, z), { W, D, H, y: b, base, trim: 'plain', back: [band], front: [band], ...q, plinth: { finish: 'concrete', steps: false }, floor: { finish: 'terrazzo' }, roof: flat });
      wing(0, -3.6, 17, 5, { front: [band, { surfaceType: 'slidingGlass', openingScale: 0.8, headHeight: 2.6 }, band], back: many(4, band), right: [band], left: [band] }); wing(-6, 2.4, 5, 7, { front: [band], right: [band], left: [band], back: null }); wing(6, 2.4, 5, 7, { front: [band], right: [band], left: [band], back: null });
      add('canopy-awning', { type: 'glass', width: 5, projection: 2.4, height: 2.9, colorway: cw, ...own }, 0, b, -1.1); add('fittings', { type: 'sign', text: 'CLINIC', length: 2.6, size: 1, colorway: cw, ...(o.colorway ? {} : { painted: '#2f8a6a' }) }, 6, b + 2.4, 5.96); add('fittings', { type: 'solar', length: 6 }, -2, b + H + 0.3, -3.8); add('fittings', { type: 'hvac' }, 5, b + H + 0.3, -3.8);
      add('foundation-base', { type: 'slab', finish: 'concrete', width: 3, depth: 4, height: b, steps: false, colorway: cw }, 0, 0, 1); yard(add, 'flagstone', 7, 6.6, 0, 6.2); for (const s of [-1, 1]) { add('yard-props', { type: 'raisedBed', length: 4, seed: 4 + s }, s * 2.4, 0.03, 1.9, Q); add('fittings', { type: 'bench' }, s * 2.6, 0.04, 5.2); add('fittings', { type: 'lampPost' }, s * 3.2, 0.04, 8.4); }
    },
  },
  'railway-station': {
    name: 'Railway station', summary: 'A country station with a canopy on iron columns, a platform with benches and a signal of footbridge, clock and lamps.',
    set: { platform: num('Platform', 20, 12, 20, 1, 'Length of the platform.'), track: flag('Track', true, 'Rails along the platform.') },
    plan(add, o) {
      const cw = o.colorway ?? 'heritage-brick', b = 0.95, L = o.platform, W = 12, D = 5.6, H = 3.2, base = { colorway: cw, ...BRICK }, win = { surfaceType: 'sashWindow', openingShape: 'segmentalArch', surround: 'voussoirs', openingScale: 0.42, sillHeight: 0.9, headHeight: 2.6 }, door = { surfaceType: 'entryDoor', openingShape: 'segmentalArch', doorMaterial: 'painted', doorStyle: 'halfLight', surround: 'voussoirs', headHeight: 2.6, width: 1.9 };
      add('foundation-base', { type: 'plinth', finish: 'brick', width: Math.min(20, L), depth: D + 4, height: b, steps: false, colorway: cw }, 0, 0, 2); add('floor-deck', { finish: 'flagstone', structure: 'none', width: Math.min(20, L), depth: D + 4, colorway: cw, outside: true }, 0, b + 0.03, 2);
      const top = b + H; storey(add, { W, D, H, y: b, base, trim: 'quoins', front: [win, door, win, door, win], back: [win, win, door, win, win], right: [win, win], left: [win, win] }); add('roof-pitched', { covering: 'slate', width: W, depth: D, pitch: 38, verge: 0.4, gableCladding: 'brickFlemish', colorway: cw, rafters: false }, 0, top); for (const x of [-4.2, 4.2]) stack(add, { finish: 'brick', height: 2.6, colorway: cw }, x, top + 1.2, -0.6);
      add('column-post', { order: 'castIron', height: 3, diameter: 0.2, count: 5, spacing: 3.4, colorway: 'forest-cabin', ...(o.colorway ? {} : { metal: '#2f5a4a' }) }, 0, b, D / 2 + 2.6); add('roof-pitched', { form: 'shed', covering: 'standingSeam', width: 16, depth: 3.2, pitch: 9, overhang: 0.25, gutters: false, gableInfill: false, colorway: cw }, 0, b + 3, D / 2 + 1.55); add('cornice-trim', { profile: 'bracketed', length: 16, scale: 0.7, colorway: 'coastal' }, 0, b + 2.62, D / 2 + 3.05);
      add('fittings', { type: 'clock', size: 0.7, colorway: cw }, 0, b + 2.5, D / 2 + 3.2); add('fittings', { type: 'sign', text: 'RIVERSIDE', length: 4, size: 1, colorway: cw, ...(o.colorway ? {} : { painted: '#2f5a4a' }) }, -7.9, b + 1.4, D / 2 + 3.4); for (const x of [-9.3, -6.5]) add('column-post', { order: 'timber', height: 2.1, diameter: 0.12, colorway: 'coastal' }, x, b, D / 2 + 3.3); for (const x of [-3.4, 3.4]) add('fittings', { type: 'bench' }, x, b + 0.03, D / 2 + 0.7); add('yard-props', { type: 'postBox' }, 6.6, b + 0.03, D / 2 + 0.4); add('fittings', { type: 'sacks', length: 1.6 }, 7.8, b + 0.03, D / 2 + 1);
      if (o.track) add('rail-track', { length: Math.min(20, L) }, 0, 0, D / 2 + 5.75, Q); add('stair-flight', { construction: 'stone', railing: 'iron', rise: b, width: 2, colorway: cw, outside: true }, 0, 0, -D / 2 - 1.05, Math.PI); if (o.grounds) for (const s of [-1, 1]) add('fittings', { type: 'lampPost' }, s * 9, b + 0.03, D / 2 + 1.4);
    },
  },
  hotel: {
    name: 'Grand hotel', summary: 'Five storeys by the sea or the square, with bays, balconies, a mansard full of dormers and a glazed porch.',
    set: { floors: count('Floors', 4, 3, 6, 'Below the roof.') },
    plan(add, o) {
      const cw = o.colorway ?? 'coastal', b = 0.6, H = 3.2, W = 18, D = 10, n = o.floors, own = o.colorway ? {} : { clad: '#f3efe4', trim: '#ffffff', roof: '#59636b' }, base = { colorway: cw, ...own, exteriorCladding: 'stucco', interiorLining: 'plaster' }, win = { surfaceType: 'sashWindow', surround: 'casing', openingScale: 0.42, sillHeight: 0.6, headHeight: 2.55 }, open = { surfaceType: 'openFrame', openingScale: 0.7, headHeight: 2.7, width: 3 }, door = { surfaceType: 'frenchDoor', openingScale: 0.6, headHeight: 2.6, width: 2.6 };
      const top = block(add, { W, D, H, n, y: b, base, trim: 'pilaster', front: (s) => [win, open, win, s ? { ...win, width: 2.6 } : door, win, open, win], back: () => many(6, win), right: () => many(3, win), left: () => many(3, win), plinth: { finish: 'ashlar', stepOffset: 0 }, floor: { finish: 'carpet' } });
      for (const s of [-1, 1]) bay(add, { w: 2.9, out: 1, H, n, y: b, base, front: { ...win, openingCount: 2, openingScale: 0.62 }, flank: { ...win, openingScale: 0.55 }, plinth: { finish: 'ashlar' }, roof: { form: 'pyramid', covering: 'slate', pitch: 58, ...own } }, s * 5.2, D / 2);
      for (let f = 1; f < n; f++) { sides(W, D, (x, z, ry, len) => { if (f === 1) add('cornice-trim', { profile: 'string', length: len, colorway: cw, ...own }, x, b + H * f - 0.08, z, ry); }); add('balcony-unit', { type: f % 2 ? 'corbelled' : 'juliet', rail: 'iron', width: 2.4, depth: 1, planters: true, seed: f, colorway: cw }, 0, b + H * f, D / 2 + 0.02); }
      sides(W, D, (x, z, ry, len) => add('cornice-trim', { profile: 'modillion', length: len, colorway: cw, ...own }, x, top - 0.36, z, ry)); add('roof-pitched', { form: 'mansard', covering: 'slate', width: W, depth: D, pitch: 64, overhang: 0.25, rafters: false, colorway: cw, ...own }, 0, top); for (const x of [-7.6, -2.5, 0, 2.5, 7.6]) add('roof-dormer', { form: 'barrel', width: 1.1, height: 1.5, windowShape: 'segmentalArch', roofPitch: 72, colorway: cw, ...own }, x, top + 0.42, D / 2 - 0.02);
      add('canopy-awning', { type: 'glass', width: 4.4, projection: 2.6, height: 3, colorway: 'monochrome' }, 0, b, D / 2 + 0.05); add('fittings', { type: 'sign', text: 'GRAND HOTEL', length: 5, size: 1.1, colorway: cw, ...(o.colorway ? {} : { painted: '#2f4a5c' }) }, 0, top + 0.1, D / 2 + 0.55); for (const s of [-1, 1]) add('fittings', { type: 'flag', length: 1.6 }, s * 3.6, top + 3.56, 0);
      if (o.grounds) { yard(add, 'flagstone', W, 5, 0, D / 2 + 3.6); for (const s of [-1, 1]) { add('fittings', { type: 'cafeTable' }, s * 4.4, 0.04, D / 2 + 3); add('fittings', { type: 'cafeTable' }, s * 7.2, 0.04, D / 2 + 3.4); add('yard-props', { type: 'pots', length: 1.2, seed: 12 + s, size: 1.4 }, s * 2.2, 0.04, D / 2 + 1.9); add('fittings', { type: 'lampPost' }, s * 5.8, 0.04, D / 2 + 5.4); } }
    },
  },
  theatre: {
    name: 'Theatre', summary: 'A playhouse with a lit canopy, tall arches over the foyer and a fly tower behind the stage.',
    plan(add, o) {
      const cw = o.colorway ?? 'heritage-brick', b = 0.4, W = 13, D = 6, H = 4, own = o.colorway ? {} : { painted: '#8f2a2a' }, base = { colorway: cw, ...own, ...BRICK }, glass = { surfaceType: 'window', openingShape: 'roundArch', surround: 'voussoirs', openingScale: 0.55, sillHeight: 0.5, headHeight: 3.2, windowMullionStyle: 'georgian' }, doors = { surfaceType: 'frenchDoor', openingScale: 0.7, headHeight: 2.7 };
      const top = block(add, { W, D, H, n: 2, y: b, base, trim: 'pilaster', front: (s) => (s ? many(5, glass) : [solid, doors, doors, doors, solid]), right: () => [solid, glass], left: () => [glass, solid], back: () => many(3, solid), plinth: { finish: 'ashlar' }, floor: { finish: 'carpet' }, roof: { form: 'flat', covering: 'membrane' } }); sides(W, D, (x, z, ry, len) => add('cornice-trim', { profile: 'dentil', length: len, scale: 1.3, colorway: cw }, x, top - 0.2, z, ry));
      add('wall-gable-end', { profile: 'dutchCurve', width: 6, eaveHeight: 0.6, rise: 2.2, opening: 'circle', openingSize: 0.9, exteriorCladding: 'brickFlemish', edge: 'coping', colorway: cw }, 0, top + 0.4, D / 2 - 0.2); add('canopy-awning', { type: 'marquee', text: 'TONIGHT', width: 7.4, projection: 2.4, height: 3.3, colorway: cw, ...own }, 0, b, D / 2 + 0.04);
      block(at(add, 0, 0, -D / 2 - 6.4), { W: W + 1, D: 12.8, H: 7.2, y: b, base, trim: 'plain', front: null, right: many(4, solid), left: [solid, { surfaceType: 'entryDoor', doorMaterial: 'painted', headHeight: 2.2, width: 2.4 }, solid, solid], back: [solid, { surfaceType: 'barnDoor', headHeight: 3.6, openingScale: 0.6 }, solid], plinth: { finish: 'brick', steps: false }, floor: false, roof: { covering: 'slate', pitch: 24, gableCladding: 'brickFlemish' }, ridge: 'z' }); block(at(add, 0, 0, -D / 2 - 10), { W: 9, D: 5.4, H: 5, y: b + 7.2, base, trim: 'plain', front: many(2, solid), right: [solid], left: [solid], back: many(2, solid), plinth: false, floor: false, roof: { form: 'flat', covering: 'membrane' } });
      if (o.grounds) { yard(add, 'flagstone', 14, 4, 0, D / 2 + 2.6); for (const s of [-1, 1]) { add('fittings', { type: 'lampPost' }, s * 5.6, 0.04, D / 2 + 3.6); add('fittings', { type: 'bench' }, s * 5, 0.04, D / 2 + 1); } }
    },
  },
  'clock-tower': {
    name: 'Clock tower', summary: 'A tall square tower with a clock on every side, a belfry of open arches and a spire.',
    set: { height: count('Stages', 3, 2, 5, 'Between the door and the clock.') },
    plan(add, o) {
      const cw = o.colorway ?? 'heritage-brick', S = 4.2, base = { colorway: cw, ...BRICK }, slit = { surfaceType: 'window', openingShape: 'pointedArch', openingScale: 0.2, sillHeight: 0.8, headHeight: 2.5 }; add('foundation-base', { type: 'plinth', finish: 'ashlar', width: S + 1, depth: S + 1, height: 0.6, colorway: cw });
      const h = tower(add, { S, y: 0.6, base, stages: [{ H: 3.6, all: [solid], front: [{ surfaceType: 'entryDoor', openingShape: 'pointedArch', doorStyle: 'plank', openingScale: 0.36, headHeight: 2.6 }] }, ...many(o.height, { H: 3.2, all: [slit] }), { H: 3.6, all: [solid] }] }); sides(S, S, (x, z, ry) => { add('fittings', { type: 'clock', size: 1.9, colorway: 'limestone' }, x * 1.02, h - 1.8, z * 1.02, ry); add('cornice-trim', { profile: 'corbel', length: S, scale: 1.3, colorway: cw }, x, h - 0.3, z, ry); });
      add('floor-deck', { finish: 'concrete', structure: 'slab', width: S + 0.3, depth: S + 0.3, colorway: cw, outside: true }, 0, h + 0.12); const e = S + 0.1; sides(e, e, (x, z, ry) => add('wall-arcade', { width: ry % Math.PI ? e - 0.9 : e, bays: 2, archShape: 'pointedArch', column: 'square', cladding: 'ashlar', cornice: 'none', height: 3.2, springHeight: 1.6, colorway: 'limestone' }, x - Math.sin(ry) * 0.22, h + 0.12, z - Math.cos(ry) * 0.22, ry)); add('fittings', { type: 'bell', size: 1.2 }, 0, h + 0.16); corners(e, e, (x, z) => add('roof-dome-spire', { type: 'cone', radius: 0.34, drum: 0, sides: 8, stretch: 1.8, colorway: 'limestone' }, x * 0.95, h + 3.3, z * 0.95)); add('roof-dome-spire', { type: 'spire', radius: e / 2 + 0.1, drum: 0, sides: 8, stretch: 1.2, colorway: cw, ...(o.colorway ? {} : { roof: '#5f8f7c' }) }, 0, h + 3.3);
      if (o.grounds) { yard(add, 'setts', 9, 9); for (const s of [-1, 1]) add('fittings', { type: 'bench' }, s * 3.6, 0.04, 1, s * Q); }
    },
  },
  bandstand: {
    name: 'Bandstand', summary: 'An eight-sided stage under a swept roof on iron columns, with scrolled railings and steps up.',
    plan(add, o) {
      const cw = o.colorway ?? 'forest-cabin', r = 3, own = o.colorway ? {} : { metal: '#2f5a4a', trim: '#f1ead8', roof: '#54786c' }; add('wall-curved', { plan: 'drum', radius: r + 0.35, height: 0.8, thickness: 0.3, exteriorCladding: 'brickFlemish', openings: 0, smoothness: 0.6, colorway: 'heritage-brick' }); add('floor-deck', { shape: 'round', finish: 'boards', structure: 'none', width: 2 * r + 0.5, depth: 2 * r + 0.5, colorway: 'cottage', outside: true }, 0, 0.815);
      for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * Math.PI) / 4, m = (i * Math.PI) / 4, q = r * Math.cos(Math.PI / 8); add('column-post', { order: 'castIron', height: 2.9, diameter: 0.16, colorway: cw, ...own }, Math.sin(a) * r, 0.8, Math.cos(a) * r); if (i) add('railing-run', { style: 'scroll', length: 2.2, bay: 2.2, height: 0.95, colorway: cw, ...own }, Math.sin(m) * q, 0.8, Math.cos(m) * q, m); }
      add('roof-dome-spire', { type: 'tent', radius: r + 0.5, drum: 0, sides: 8, stretch: 0.9, colorway: cw, ...own }, 0, 3.66); add('stair-flight', { construction: 'stone', railing: 'none', rise: 0.8, width: 1.8, colorway: 'limestone', outside: true }, 0, 0, r + 1.25); if (o.grounds) for (const s of [-1, 1]) add('fittings', { type: 'bench' }, s * 3, 0, r + 2.6, Math.PI - s * 0.5);
    },
  },
  'bus-shelter': {
    name: 'Bus stop', summary: 'A glass shelter with a bench, a sign on a post and a bin.',
    plan(add, o) {
      const cw = o.colorway ?? 'monochrome', W = 3.8; yard(add, 'concrete', W + 2, 2.6, 0.3, 0.2, { colorway: 'monochrome' }); for (const x of [-W / 2, 0, W / 2]) add('column-post', { order: 'steel', height: 2.74, diameter: 0.12, colorway: cw }, x, 0.05, -0.7); add('wall-boundary', { style: 'glass', width: W, height: 2.2, colorway: cw }, 0, 0.1, -0.7); for (const s of [-1, 1]) add('wall-boundary', { style: 'glass', width: 1.2, height: 2.2, colorway: cw }, (s * W) / 2, 0.1, -0.1, Q); add('roof-pitched', { form: 'barrel', covering: 'standingSeam', width: W, depth: 1.9, overhang: 0.12, verge: 0.2, gableInfill: false, gutters: false, rafters: false, colorway: cw }, 0, 2.3, 0); add('fittings', { type: 'bench' }, 0, 0.05, -0.3); add('yard-props', { type: 'bin' }, W / 2 + 0.6, 0.05, -0.5); add('fittings', { type: 'signpost', text: 'BUS,TOWN' }, -W / 2 - 0.7, 0.03, 0.6);
    },
  },
  'petrol-station': {
    name: 'Petrol station', summary: 'Pumps on an island under a wide canopy, and a small shop with a striped awning.',
    set: { pumps: count('Pumps', 2, 1, 4, 'On the island.') },
    plan(add, o) {
      const cw = o.colorway ?? 'coastal', b = 0.1, own = o.colorway ? {} : { clad: '#f1efe6', trim: '#b8392c', roof: '#b8392c' }, base = { colorway: cw, ...own, exteriorCladding: 'stucco', interiorLining: 'plaster' }, W = 8, D = 5; yard(add, 'concrete', 18, 12, 0, 2.4, { colorway: 'monochrome' });
      const top = block(at(add, 0, 0, -3.2), { W, D, H: 3.2, y: b, base, trim: 'plain', front: [{ surfaceType: 'curtainWall', openingScale: 0.88, headHeight: 2.6, sillHeight: 0.4 }, { surfaceType: 'slidingGlass', openingScale: 0.85, headHeight: 2.4, width: 2.4 }], right: [solid], left: [{ surfaceType: 'window', openingScale: 0.5 }], back: [solid, { surfaceType: 'entryDoor', width: 1.6 }], plinth: false, floor: { finish: 'checker' }, roof: { form: 'flat', covering: 'membrane' } }); add('canopy-awning', { type: 'striped', width: 5, projection: 1.2, height: 2.75, colorway: 'heritage-brick' }, -1.2, b, -0.68); add('fittings', { type: 'sign', text: 'SERVICE', length: 3.6, size: 1.1, colorway: 'heritage-brick' }, 0, top + 0.1, -0.7);
      const L = Math.max(5, o.pumps * 2.6 + 1.4); add('foundation-base', { type: 'slab', width: L, depth: 1.2, height: 0.18, steps: false, colorway: 'monochrome' }, 0, 0.03, 3.6); along(o.pumps * 2.4, o.pumps, (x) => add('yard-props', { type: 'petrolPump' }, x, 0.2, 3.6)); for (const s of [-1, 1]) add('column-post', { order: 'steel', height: 4, diameter: 0.28, colorway: cw }, s * (L / 2 - 0.3), 0.2, 3.6); add('roof-pitched', { form: 'flat', covering: 'membrane', width: L + 2.4, depth: 6, gutters: false, colorway: cw, ...own }, 0, 4.15, 3.6); add('cornice-trim', { profile: 'coping', length: L + 2.4, scale: 1.4, colorway: 'heritage-brick' }, 0, 4.62, 6.62);
    },
  },
  playground: {
    name: 'Playground', summary: 'A climbing tower with a tube slide, swings, a seesaw, a roundabout and a sandpit inside a low fence.',
    plan(add, o) {
      const cw = o.colorway ?? 'coastal'; yard(add, 'sand', 15, 11, 0, 0); add('yard-props', { type: 'climber', colorway: cw }, -3.6, 0.03, -2.2); add('fittings', { type: 'swing', colorway: cw }, 4, 0.03, -3); add('yard-props', { type: 'seesaw', colorway: cw }, 0.6, 0.05, 2.6, 0.6); add('yard-props', { type: 'roundabout' }, 4.8, 0.05, 2); add('yard-props', { type: 'sandpit', colorway: 'cottage' }, -4.6, 0.03, 2.8); for (const [x, z, ry] of [[2.4, 4.6, Math.PI], [-1.6, 4.6, Math.PI]]) add('fittings', { type: 'bench' }, x, 0.04, z, ry); if (o.grounds) sides(16, 12, (x, z, ry, len, i) => add('wall-boundary', { style: 'picket', width: len, height: 0.9, gate: i ? 'none' : 'pedestrian', colorway: 'coastal' }, x, 0, z, ry));
    },
  },
};
