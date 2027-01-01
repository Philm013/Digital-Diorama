/*
 * Homes: houses of many countries, from a hut and a tent camp to a manor.
 *
 * License: MIT.
 */
import { along, at, bay, block, corners, count, dormer, flag, hall, many, num, pick, Q, sides, solid, stack, storey, tan, yard } from './shared.mjs';

const STONE = ['brick', 'stucco', 'ashlar', 'rubble'];
/** what the house is built like, by the country round it */
const HOUSE_STYLES = {
  brick: { colorway: 'heritage-brick', cladding: 'brickFlemish', roof: 'gable', covering: 'slate', pitch: 40 },
  stone: { colorway: 'cottage', cladding: 'rubble', roof: 'gable', covering: 'slate', pitch: 42, trim: 'quoins' },
  thatched: { colorway: 'cottage', cladding: 'stucco', roof: 'halfHip', covering: 'thatch', pitch: 48, gable: 'stucco' },
  timber: { colorway: 'nordic-timber', cladding: 'verticalWood', roof: 'gable', covering: 'standingSeam', pitch: 38 },
  red: { colorway: 'nordic-timber', clad: '#9a3b2c', cladding: 'verticalWood', roof: 'gable', covering: 'pantile', pitch: 38, white: true },
  coastal: { colorway: 'coastal', cladding: 'clapboard', roof: 'gable', covering: 'shingle', pitch: 38 },
  mediterranean: { colorway: 'mediterranean', cladding: 'stucco', roof: 'hip', covering: 'pantile', pitch: 24 },
  adobe: { colorway: 'desert-adobe', cladding: 'adobe', roof: 'flat', covering: 'membrane', pitch: 3 },
  cabin: { colorway: 'forest-cabin', cladding: 'logSiding', roof: 'gable', covering: 'shingle', pitch: 42 },
  modern: { colorway: 'monochrome', cladding: 'cassette', roof: 'flat', covering: 'membrane', pitch: 3 },
};

/** A round wall, `T` thick, from `y` up to the poles of a cone of thatch, whose eaves hang all round it at a height of `eaves`. */
function underThatch(add, radius, T, y, eaves, wall) {
  const r = radius + 0.42, H = 1.6 * r, head = eaves + H * (0.14 + 0.86 * Math.max(0, 1 - (radius + T / 2) / (0.92 * r)));
  add('wall-curved', { plan: 'drum', radius, height: head - y, thickness: T, ...wall }, 0, y);
  add('roof-dome-spire', { type: 'cone', radius: r, drum: 0, stretch: 0.8, sides: 24, finial: false, colorway: 'cottage', roof: '#b0945c' }, 0, eaves);
}

export const HOMES = {
  house: {
    name: 'House', summary: 'A house of any size: one to three storeys in brick, stone, timber, render or adobe, under a roof to match.',
    set: {
      style: pick('Style', 'brick', Object.keys(HOUSE_STYLES), 'What the house is built of.'), width: num('Width', 8, 5, 14, 0.5, 'Along the front.'), depth: num('Depth', 6, 4.5, 11, 0.5, 'From front to back.'),
      storeys: count('Storeys', 2, 1, 3, 'Floors under the roof.'), porch: flag('Porch', false, 'A covered porch at the front door.'),
    },
    plan(add, o) {
      const st = HOUSE_STYLES[o.style] ?? HOUSE_STYLES.brick, W = o.width, D = o.depth, n = o.storeys, H = 2.7, b = 0.3, T = 0.26, cw = o.colorway ?? st.colorway;
      const base = { colorway: cw, exteriorCladding: st.cladding, interiorLining: 'plaster', unitScale: 1.25, ...(st.clad ? { clad: st.clad } : {}) }, trim = st.trim ?? (STONE.includes(st.cladding) || st.cladding.startsWith('brick') ? 'plain' : 'cornerBoard');
      const win = { surfaceType: st.cladding === 'brickFlemish' || st.cladding === 'clapboard' ? 'sashWindow' : 'window', windowMullionStyle: o.style === 'modern' ? 'frameless' : 'cross', openingScale: o.style === 'adobe' ? 0.32 : 0.42, sillHeight: 0.9, headHeight: 2.15, ...(st.cladding === 'stucco' || o.style === 'modern' || o.style === 'adobe' ? {} : { surround: 'casing' }) };
      const door = { surfaceType: 'entryDoor', doorMaterial: st.white ? 'painted' : 'wood', doorStyle: o.style === 'brick' ? 'sixPanel' : o.style === 'modern' ? 'flush' : 'plank', surround: 'casing', headHeight: 2.15, width: 1.7 };
      const side = Math.max(1, Math.round((D - 1) / 3.2)), wide = Math.max(1, Math.round((W - 2.4) / 3)), wins = (k) => many(k, win);
      add('foundation-base', { type: 'plinth', finish: STONE.includes(st.cladding) ? st.cladding : 'rubble', width: W, depth: D, height: b, colorway: cw });
      for (let s = 0; s < n; s++) {
        const y = b + s * H, left = Math.floor(wide / 2);
        storey(add, { W, D, H, y, T, base, trim, front: s ? wins(Math.max(2, wide)) : [...wins(left), door, ...wins(Math.max(1, wide - left))], right: wins(side), back: wins(Math.max(2, wide)), left: s || side > 1 ? wins(side) : [solid] });
        const steps = Math.round(H / 0.175), run = 0.26 * (steps - 1), sx = W / 2 - T - 0.62, z0 = D / 2 - T - 0.35;
        add('floor-deck', { structure: s ? 'joists' : 'none', width: W - 2 * T, depth: D - 2 * T, colorway: cw, ...(s ? { voidType: 'stair', voidX: sx, voidZ: z0 - run + 1.45, voidWidth: 1.12, voidDepth: 2.9 } : {}) }, 0, y + 0.05);
        if (s < n - 1) add('stair-flight', { rise: H, railing: 'spindles', colorway: cw }, sx, y + 0.05, z0);
      }
      const y = b + n * H, across = D > W, ch = o.style !== 'modern' && o.style !== 'adobe';
      add('roof-pitched', { form: st.roof, covering: st.covering, width: across ? D : W, depth: across ? W : D, pitch: st.pitch, gableCladding: st.gable ?? st.cladding, gutters: n > 1, rafters: false, unitScale: 1.25, colorway: cw, ...(st.clad ? { clad: st.clad } : {}) }, 0, y, 0, across ? Q : 0);
      if (o.porch) add('porch-veranda', { width: Math.min(W, 5), depth: 1.8, bays: 2, deckHeight: b, height: 2.25, roofForm: 'shed', columns: 'square', colorway: cw }, 0, 0, D / 2 + 0.03);
      if (ch) add('chimney-hearth', { mode: 'stack', finish: st.cladding === 'stucco' ? 'plaster' : STONE.includes(st.cladding) ? st.cladding : 'brick', width: 0.95, height: 1.7, colorway: st.cladding === 'stucco' ? 'cottage' : cw === 'nordic-timber' || cw === 'coastal' ? 'heritage-brick' : cw }, across ? 0 : W / 2 - 1.1, y + (st.roof === 'hip' ? 0.5 : 0.72) * Math.tan((st.pitch * Math.PI) / 180) * (Math.min(W, D) / 2), across ? D / 2 - 1.1 : 0, across ? 0 : Q);
    },
  },
  cottage: {
    name: 'Thatched cottage', summary: 'A one-storey rubble cottage with a stable door, inglenook, thatch and a picket fence.',
    plan(add, o) {
      const W = 8, D = 5.6, H = 2.5, b = 0.35, cw = o.colorway ?? 'cottage', win = { surfaceType: 'window', windowMullionStyle: 'cross', surround: 'voussoirs', openingScale: 0.42, sillHeight: 0.85, headHeight: 2.0 };
      add('foundation-base', { type: 'plinth', finish: 'rubble', width: W + 0.1, depth: D + 0.1, height: b, colorway: cw });
      add('floor-deck', { finish: 'flagstone', structure: 'none', width: W - 0.52, depth: D - 0.52, colorway: cw }, 0, b + 0.04);
      storey(add, { W, D, H, y: b, base: { colorway: cw, exteriorCladding: 'rubble', interiorLining: 'plaster' }, trim: 'quoins', front: [win, { surfaceType: 'dutchDoor', doorMaterial: 'painted', doorStyle: 'plank', width: 1.8, headHeight: 2.05 }, win], right: [solid], back: [win, win, win], left: [win] });
      add('ceiling-panel', { type: 'beams', lights: 'none', width: W - 0.56, depth: D - 0.56, height: H - 0.04, colorway: cw }, 0, b);
      add('roof-pitched', { form: 'halfHip', covering: 'thatch', width: W, depth: D, pitch: 48, overhang: 0.45, gableCladding: 'stucco', gutters: false, colorway: cw }, 0, b + H);
      const tan = Math.tan((48 * Math.PI) / 180);
      for (const x of [-1.9, 1.9]) add('roof-dormer', { form: 'gable', covering: 'shingle', cladding: 'stucco', roofPitch: 48, width: 1.25, height: 1.1, colorway: cw }, x, b + H + 0.2 + 0.95 * tan, D / 2 - 0.95 + 0.12);
      add('chimney-hearth', { finish: 'rubble', opening: 'segmentalArch', width: 2, height: 7.2, stackBase: 2.4, openingWidth: 1.2, colorway: cw }, W / 2 - 0.26 - 0.34, b, 0, -Q);
      add('kitchen-run', { units: 4, fridge: false, colorway: cw, uppers: 'shelves' }, -1.6, b + 0.04, -D / 2 + 0.3);
      add('wall-living', { system: 'trellis', width: 1.3, height: 2.3, colorway: cw, seed: 8 }, -W / 2 + 0.95, 0, D / 2 + 0.22);
      if (!o.grounds) return;
      add('wall-boundary', { style: 'picket', gate: 'pedestrian', width: 11, height: 1, colorway: 'coastal', clad: '#f4f1e6' }, 0, 0, D / 2 + 3.2);
      for (const s of [-1, 1]) add('wall-boundary', { style: 'hedge', width: 8.4, height: 1.2, colorway: cw, seed: s + 5 }, s * 5.6, 0, D / 2 - 1.1, Q);
    },
  },
  bungalow: {
    name: 'Bungalow', summary: 'A craftsman bungalow: shingled walls on a stone base, a low roof with deep eaves and a porch on tapered columns.',
    set: { width: num('Width', 10, 8, 14, 0.5, 'Along the front.'), dormer: flag('Dormer', true, 'A shed dormer that lights the attic.') },
    plan(add, o) {
      const W = o.width, D = 8.6, H = 2.75, b = 0.55, cw = o.colorway ?? 'forest-cabin', own = o.colorway ? {} : { clad: '#7b8566', trim: '#ece4cf', beam: '#5c4632', roof: '#5b5148' };
      const base = { colorway: cw, ...own, exteriorCladding: 'shingle', interiorLining: 'paneling' }, win = { surfaceType: 'window', openingCount: 2, windowMullionStyle: 'prairie', surround: 'casing', openingScale: 0.66, sillHeight: 0.85, headHeight: 2.2 }, one = { ...win, openingCount: 1, openingScale: 0.4 };
      const door = { surfaceType: 'entryDoor', doorMaterial: 'wood', doorStyle: 'halfLight', surround: 'casing', width: 1.9, headHeight: 2.2 };
      const top = block(add, { W, D, H, y: b, base, trim: 'cornerBoard', front: [win, door, win], right: [one, win, one], left: [win, solid, one], back: [one, door, win], plinth: { finish: 'ledgestone', steps: false }, floor: { colorway: 'heritage-brick' }, roof: { covering: 'shingle', pitch: 25, overhang: 0.8, verge: 0.75, rafters: true, gutters: false, ...own } });
      add('porch-veranda', { roofForm: 'gable', columns: 'tapered', rail: 'square', width: W * 0.62, depth: 2.7, bays: 2, deckHeight: b, height: 2.3, colorway: cw, ...own }, 0, 0, D / 2 + 0.03);
      if (o.dormer) dormer(add, { form: 'shed', covering: 'shingle', cladding: 'shingle', windows: 3, width: 3.6, height: 0.95, windowMullionStyle: 'prairie', colorway: cw, ...own }, 0, top, D / 2, 0, 25, 2.5);
      add('chimney-hearth', { finish: 'ledgestone', width: 1.5, height: 6.1, stackBase: 2.5, colorway: cw }, W / 2 + 0.02, b, -0.6, -Q);
      add('kitchen-run', { units: 5, colorway: 'cottage' }, -W / 4, b + 0.05, -D / 2 + 0.3);
      if (o.grounds) add('floor-deck', { finish: 'flagstone', structure: 'none', width: 1.5, depth: 3.4, colorway: cw, outside: true }, 0, 0.04, D / 2 + 5.2);
    },
  },
  victorian: {
    name: 'Victorian house', summary: 'A painted lady: clapboard and fish-scale gables, a round corner tower with a witch’s-hat roof, a bay and a wraparound porch.',
    set: { tower: flag('Corner tower', true, 'A round tower at the corner of the front.') },
    plan(add, o) {
      const W = 7.6, D = 10, H = 3, b = 0.75, pitch = 50, cw = o.colorway ?? 'coastal', own = o.colorway ? {} : { clad: '#6f8f94', trim: '#f4efe2', frame: '#f4efe2', roof: '#4b4f57', painted: '#7c2f2d' };
      const base = { colorway: cw, ...own, exteriorCladding: 'clapboard', interiorLining: 'wainscot' }, sash = { surfaceType: 'sashWindow', surround: 'casing', openingScale: 0.42, sillHeight: 0.6, headHeight: 2.45 }, pair = { ...sash, openingCount: 2, openingScale: 0.6 };
      const door = { surfaceType: 'entryDoor', doorMaterial: 'painted', doorStyle: 'halfLight', surround: 'casing', width: 2, headHeight: 2.4 }, open = { surfaceType: 'openFrame', openingScale: 0.7, headHeight: 2.6 };
      const top = block(add, { W, D, H, n: 2, y: b, base, front: (s) => (s ? [pair, sash] : [pair, door]), right: () => [sash, open, sash], left: () => [sash, solid, sash], back: (s) => (s ? [sash, sash] : [sash, door, sash]), plinth: { finish: 'brick', steps: false }, floor: { colorway: 'heritage-brick' }, roof: { covering: 'fishScale', pitch, overhang: 0.35, verge: 0.4, gableCladding: 'fishScale', ...own }, ridge: 'z' });
      // a gable across the middle, over the bay
      add('roof-pitched', { covering: 'fishScale', width: W + 0.3, depth: 4.2, pitch, overhang: 0.25, verge: 0.3, gableCladding: 'fishScale', gutters: false, rafters: false, colorway: cw, ...own }, 0, top, 0);
      bay(add, { w: 2.6, out: 0.85, H, n: 2, y: b, base: { ...base, exteriorCladding: 'shiplap' }, front: pair, flank: { ...sash, openingScale: 0.6 }, plinth: { finish: 'brick' }, roof: { covering: 'fishScale', pitch: 30, ...own } }, W / 2, 0, Q);
      for (const s of [0, 1]) add('cornice-trim', { profile: s ? 'bracketed' : 'string', length: W + 0.1, scale: 0.8, colorway: cw, ...own }, 0, b + H * (s + 1) - (s ? 0.62 : 0.1), D / 2);
      if (o.tower) {
        const R = 1.65, x = -W / 2 + 0.35, z = D / 2 - 0.35, drum = { plan: 'drum', radius: R, exteriorCladding: 'clapboard', interiorLining: 'plaster', openings: 7, openingWidth: 0.72, sill: 0.65, head: 2.4, windowMullionStyle: 'singleDivider', colorway: cw, ...own };
        add('foundation-base', { type: 'plinth', finish: 'brick', steps: false, width: 2.5, depth: 2.5, height: b, colorway: cw }, x, 0, z);
        for (const [i, cl] of ['clapboard', 'clapboard', 'fishScale'].entries()) add('wall-curved', { ...drum, exteriorCladding: cl, height: i > 1 ? 2.3 : H, head: i > 1 ? 1.9 : 2.4 }, x, b + i * H, z);
        add('roof-dome-spire', { type: 'cone', radius: R + 0.3, drum: 0, stretch: 1.55, sides: 24, colorway: cw, ...own }, x, b + 2 * H + 2.28, z);
      }
      add('porch-veranda', { roofForm: 'shed', columns: 'turned', rail: 'square', width: o.tower ? 5.6 : W, depth: 2.1, bays: 4, deckHeight: b, height: 2.4, colorway: cw, ...own }, o.tower ? 1.05 : 0, 0, D / 2 + 0.03);
      add('chimney-hearth', { mode: 'stack', finish: 'brickBanded', width: 1.1, height: 3.4, colorway: 'heritage-brick' }, -W / 2 + 1.5, top + 1.2, -2.2, Q);
      if (o.grounds) add('wall-boundary', { style: 'iron', gate: 'pedestrian', width: 12, height: 1.1, colorway: 'monochrome' }, 0, 0, D / 2 + 4.6);
    },
  },
  semi: {
    name: 'Semi-detached pair', summary: 'Two homes in one: brick below and render above, square bays, a hipped roof and a shared chimney.',
    plan(add, o) {
      const W = 12.4, D = 8.2, H = 2.7, b = 0.3, cw = o.colorway ?? 'heritage-brick', own = o.colorway ? {} : { trim: '#f1ede2' }, brick = { colorway: cw, ...own, exteriorCladding: 'brick', interiorLining: 'plaster' }, render = { ...brick, exteriorCladding: 'stucco', clad: '#ece5d6' };
      const win = { surfaceType: 'window', openingCount: 2, windowMullionStyle: 'transom', openingScale: 0.6, sillHeight: 0.85, headHeight: 2.2 }, small = { ...win, openingCount: 1, openingScale: 0.42, sillHeight: 1.1 }, door = { surfaceType: 'entryDoor', doorMaterial: 'painted', doorStyle: 'halfLight', openingShape: 'segmentalArch', width: 2.2, headHeight: 2.2 }, open = { surfaceType: 'openFrame', openingScale: 0.62, headHeight: 2.35 };
      add('foundation-base', { type: 'plinth', finish: 'brick', steps: false, width: W, depth: D, height: b, colorway: cw });
      for (const s of [0, 1]) {
        storey(add, { W, D, H, y: b + s * H, base: s ? render : brick, trim: 'plain', front: s ? [small, { ...open, width: 3.6 }, { ...open, width: 3.6 }, small] : [door, { ...open, width: 3.6 }, { ...open, width: 3.6 }, door], right: [small, solid], back: s ? many(4, win) : [win, { ...door, openingShape: 'rect' }, { ...door, openingShape: 'rect' }, win], left: [solid, small] });
        add('floor-deck', { structure: s ? 'joists' : 'none', width: W - 0.52, depth: D - 0.52, colorway: cw }, 0, b + s * H + 0.05);
      }
      // the wall the two share
      add('configurable-wall-envelope', { ...render, surfaceType: 'solid', exteriorCladding: 'stucco', width: D - 0.5, height: 2 * H, thickness: 0.22, glowChannel: false }, 0, b, 0, Q);
      const top = b + 2 * H;
      for (const s of [-1, 1]) {
        bay(add, { w: 2.5, out: 0.75, H, y: b, base: brick, front: win, flank: { ...small, openingScale: 0.7, sillHeight: 0.85 }, plinth: { finish: 'brick' }, roof: false }, s * 1.8, D / 2);
        bay(add, { w: 2.5, out: 0.75, H, y: b + H, base: render, front: win, flank: { ...small, openingScale: 0.7, sillHeight: 0.85 }, roof: { covering: 'slate', pitch: 34, roof: '#7a4636' } }, s * 1.8, D / 2);
        add('canopy-awning', { type: 'hood', width: 1.7, projection: 0.8, height: b + 2.45, colorway: cw, roof: '#7a4636' }, s * (W / 2 - 1.36), 0, D / 2);
        if (o.grounds) { add('wall-boundary', { style: 'brickPier', width: 5.6, height: 0.9, gate: 'pedestrian', colorway: cw }, s * 3.1, 0, D / 2 + 4); add('wall-boundary', { style: 'hedge', width: 3.6, height: 1.1, seed: 3 + s, colorway: 'cottage' }, s * (W / 2 + 0.4), 0, D / 2 + 2.1, Q); }
      }
      if (o.grounds) add('wall-boundary', { style: 'privacy', width: 3.6, height: 1, colorway: 'forest-cabin' }, 0, 0, D / 2 + 2.2, Q);
      add('roof-pitched', { form: 'hip', covering: 'slate', width: W, depth: D, pitch: 38, overhang: 0.4, colorway: cw, roof: '#7a4636' }, 0, top);
      add('chimney-hearth', { mode: 'stack', finish: 'brick', width: 1.9, height: 2.4, colorway: cw }, 0, top + 2.2, 0, Q);
    },
  },
  townhouse: {
    name: 'Townhouse', summary: 'A narrow three-storey townhouse: brick with a dormer, stone with a mansard roof, or crow-stepped.',
    set: { look: pick('Front', 'brick', ['brick', 'stone', 'stepped'], 'The kind of townhouse.') },
    plan(add, o) { townhouse(add, FRONTS.indexOf(o.look), o); },
  },
  terrace: {
    name: 'Terraced row', summary: 'Narrow townhouses wall to wall, built from the same panels in three palettes: pitched with a dormer, mansard and crow-stepped.',
    set: { houses: count('Houses', 3, 2, 8, 'How many stand in the row.'), look: pick('Fronts', 'mixed', ['mixed', 'brick', 'stone', 'stepped'], 'All different, or all of a kind.') },
    plan(add, o) { along(o.houses * 5.6, o.houses, (x, i) => townhouse(at(add, x), o.look === 'mixed' ? i % 3 : FRONTS.indexOf(o.look), o)); },
  },
  manor: {
    name: 'Manor house', summary: 'A Georgian country house: seven bays of sash windows, a pedimented centre, a columned porch and wings to either side.',
    set: { walls: pick('Walls', 'stone', ['stone', 'brick'], 'Dressed stone, or brick with stone dressings.'), wings: flag('Wings', true, 'A pavilion on either side.') },
    plan(add, o) {
      const W = 18, D = 10, H = 3.5, b = 0.9, brick = o.walls === 'brick', cw = o.colorway ?? (brick ? 'heritage-brick' : 'limestone'), stone = 'limestone', base = { colorway: cw, exteriorCladding: brick ? 'brickFlemish' : 'ashlar', interiorLining: 'wainscot', unitScale: 1.2, frame: '#f4f1e8', ...(brick ? { trim: '#d9cfb8' } : {}) };
      const sash = { surfaceType: 'sashWindow', windowMullionStyle: 'georgian', surround: 'voussoirs', openingScale: 0.46, sillHeight: 0.6, headHeight: 2.75 }, low = { ...sash, sillHeight: 0.7, headHeight: 2.35 }, open = { surfaceType: 'openFrame', openingScale: 0.8, headHeight: 2.9 };
      const door = { surfaceType: 'entryDoor', openingShape: 'roundArch', doorMaterial: 'painted', doorStyle: 'sixPanel', surround: 'voussoirs', headHeight: 2.75, painted: '#26312c' };
      const top = block(add, { W, D, H, n: 2, y: b, base, trim: 'quoins', front: (s) => [...many(2, s ? low : sash), { ...open, width: 7.2 }, ...many(2, s ? low : sash)], back: (s) => many(7, s ? low : sash), right: (s) => many(3, s ? low : sash), left: (s) => many(3, s ? low : sash), plinth: { finish: 'ashlar', steps: false, colorway: stone }, floor: { finish: 'boards', colorway: 'heritage-brick' }, roof: { form: 'hip', covering: 'slate', pitch: 28, overhang: 0.35, roof: '#565b60' } });
      // the centre stands a step forward under a pediment
      const c = at(add, 0, 0, D / 2 + 0.6 - 0.78), CW = 7.6;
      add('foundation-base', { type: 'plinth', finish: 'ashlar', steps: false, width: CW, depth: 1.6, height: b, colorway: stone }, 0, 0, D / 2 - 0.2);
      for (const s of [0, 1]) storey(c, { W: CW, D: 1.56, H, y: b + s * H, base, trim: 'quoins', front: s ? many(3, low) : [sash, door, sash], right: [solid], left: [solid], back: null });
      add('roof-pitched', { covering: 'slate', width: D / 2 + 0.6, depth: CW, pitch: 24, overhang: 0.35, verge: 0.3, gableCladding: 'ashlar', gutters: false, rafters: false, colorway: stone, roof: '#565b60' }, 0, top, (D / 2 + 0.6) / 2, Q);
      sides(W, D, (x, z, ry, len, i) => { if (i) { add('cornice-trim', { profile: 'modillion', length: len + 0.2, colorway: stone }, x, top - 0.42, z, ry); add('cornice-trim', { profile: 'string', length: len, colorway: stone }, x, b + H - 0.1, z, ry); } });
      for (const s of [-1, 1]) for (const [p, y] of [['modillion', top - 0.42], ['string', b + H - 0.1]]) add('cornice-trim', { profile: p, length: (W - CW) / 2, colorway: stone }, (s * (W + CW)) / 4, y, D / 2);
      add('cornice-trim', { profile: 'modillion', length: CW + 0.2, colorway: stone }, 0, top - 0.42, D / 2 + 0.6);
      // the porch: a flat roof on four columns, with a balustrade
      add('foundation-base', { type: 'podium', finish: 'ashlar', width: 5.2, depth: 2.4, height: b, colorway: stone }, 0, 0, D / 2 + 1.75);
      add('column-post', { order: 'ionic', height: 3.1, diameter: 0.36, count: 4, spacing: 1.35, colorway: stone }, 0, b, D / 2 + 2.35);
      add('roof-pitched', { form: 'flat', width: 5, depth: 2.2, pitch: 3, gutters: false, gableCladding: 'ashlar', colorway: stone }, 0, b + 3.1, D / 2 + 1.7);
      for (const x of [-5.8, 5.8]) for (const z of [-2.4, 2.4]) stack(add, { finish: brick ? 'brick' : 'ashlar', width: 1.5, height: 2.4, colorway: cw }, x, top + 1.1, z, Q);
      for (const x of [-6.4, 6.4]) dormer(add, { form: 'hip', covering: 'slate', cladding: 'stucco', width: 1.25, height: 1.1, windowMullionStyle: 'georgian', colorway: stone, roof: '#565b60' }, x, top, D / 2, 0, 28, 1.9);
      if (o.wings) for (const s of [-1, 1]) {
        const w = at(add, s * (W / 2 + 5.4), 0, 0.6), arch = { ...sash, openingShape: 'roundArch', openingScale: 0.5 };
        const t = block(at(add, s * (W / 2 + 6.2), 0, 0.6), { W: 6, D: 7, H: 3.6, y: b, base, trim: 'quoins', front: many(2, arch), back: many(2, arch), right: s > 0 ? many(2, arch) : [solid], left: s < 0 ? many(2, arch) : [solid], plinth: { finish: 'ashlar', steps: false, colorway: stone }, roof: { form: 'pyramid', covering: 'slate', pitch: 28, roof: '#565b60' } });
        add('fittings', { type: 'ball', colorway: stone }, s * (W / 2 + 6.2), t + 1.75, 0.6);
        w('configurable-wall-envelope', { ...base, ...arch, width: 3.4, height: 3.2, thickness: 0.26, glowChannel: false }, 0 - s * 3.9 + s * 0.1, b, -0.4);
      }
      if (o.grounds) { yard(add, 'gravel', 16, 9, 0, D / 2 + 8.4); add('fittings', { type: 'fountain', size: 1.3, colorway: stone }, 0, 0, D / 2 + 9); }
    },
  },
  'tudor-house': {
    name: 'Half-timbered house', summary: 'Oak frames filled with plaster, an upper floor that juts out over the street, leaded windows and twisted chimneys.',
    set: { pattern: pick('Frame', 'cross', ['boxFrame', 'closeStudding', 'herringbone', 'chevron', 'cross', 'curvedBrace'], 'How the timbers are set.'), storeys: count('Storeys', 2, 2, 3, 'Floors under the roof.') },
    plan(add, o) {
      const W = 9, D = 6.4, H = 2.6, b = 0.35, J = 0.38, n = o.storeys, cw = o.colorway ?? 'cottage', own = o.colorway ? {} : { beam: '#3f2f22', roof: '#7b4c38' }, T = 0.24, fr = { height: H, thickness: T, colorway: cw, ...own, windowMullionStyle: 'diamond' }, pitch = 52;
      add('foundation-base', { type: 'plinth', finish: 'rubble', width: W, depth: D, height: b, colorway: cw });
      for (let s = 0; s < n; s++) {
        const y = b + s * H, d = D + J * s, z = (J * s) / 2, f = s ? o.pattern : 'closeStudding', w = W / 3, fill = s ? 'plaster' : 'brick';
        for (const i of [-1, 0, 1]) { add('wall-timber-frame', { ...fr, pattern: f, infill: fill, width: w, bays: 4, seed: i + 3 + s, opening: s || i ? 'window' : 'door', jetty: s ? J : 0 }, i * w, y, z + d / 2 - T / 2); add('wall-timber-frame', { ...fr, pattern: f, infill: fill, width: w, bays: 3, seed: i + 8, opening: 'window' }, i * w, y, z - d / 2 + T / 2, Math.PI); }
        for (const q of [-1, 1]) for (const k of [-1, 1]) add('wall-timber-frame', { ...fr, pattern: f, infill: fill, width: d / 2 - T, bays: 3, opening: k > 0 ? 'window' : 'none', seed: q + k + 5 }, q * (W / 2 - T / 2), y, z + k * (d / 4 - T / 2 + T / 2), q * Q);
        add('floor-deck', { structure: s ? 'joists' : 'none', finish: s ? 'boards' : 'flagstone', width: W - 0.5, depth: d - 0.5, colorway: cw }, 0, y + 0.05, z);
        if (s < n - 1) add('stair-flight', { rise: H, railing: 'spindles', colorway: cw }, W / 2 - 1, y + 0.05, D / 2 - 0.9);
      }
      const y = b + n * H, d = D + J * (n - 1), z = (J * (n - 1)) / 2, tb = { covering: 'slate', gutters: false, rafters: false, gableCladding: 'stucco', overhang: 0.4, verge: 0.35, pitch, colorway: cw, ...own };
      add('roof-pitched', { ...tb, width: W, depth: d }, 0, y, z);
      // a gable to the street, framed like the walls
      add('roof-pitched', { ...tb, width: d + 0.4, depth: W / 3 + 0.3, gableInfill: true }, -W / 3 + 0.1, y, z + 0.2, Q);
      for (const [x, fin, cap] of [[W / 2 - 1.2, 'brick', 'twisted'], [-W / 2 + 3.2, 'brick', 'twisted']]) add('chimney-hearth', { mode: 'stack', finish: fin, cap, width: 1.2, height: 3, colorway: 'heritage-brick' }, x, y + d * 0.32, z - 0.7, Q);
      add('chimney-hearth', { mode: 'hearth', finish: 'brick', opening: 'segmentalArch', width: 2, colorway: 'heritage-brick' }, W / 2 - 0.6, b + 0.05, -0.9, -Q);
      if (o.grounds) { yard(add, 'setts', W + 2, 3, 0, D / 2 + 1.6); add('fittings', { type: 'barrels', length: 2 }, -W / 2 + 1.2, 0, D / 2 + 0.55); }
    },
  },
  chalet: {
    name: 'Mountain chalet', summary: 'A white stone ground floor, dark timber above, flower balconies the width of the house and a broad roof that carries the snow.',
    plan(add, o) {
      const W = 9.6, D = 9, H = 2.65, b = 0.3, cw = o.colorway ?? 'forest-cabin', wood = { colorway: cw, exteriorCladding: 'verticalWood', interiorLining: 'shiplap', ...(o.colorway ? {} : { clad: '#6d4527', trim: '#54341d', frame: '#efe6d2' }) }, white = { colorway: 'cottage', exteriorCladding: 'stucco', clad: '#f3efe6', interiorLining: 'plaster', unitScale: 1 };
      const shut = { type: 'casement', shutters: true, flowerBox: true, windowMullionStyle: 'cross', painted: '#2f5a43', frame: '#f4efe2' }, win = { unit: shut, openingScale: 0.34, sillHeight: 0.95, headHeight: 2.1 }, bare = { ...win, unit: { ...shut, flowerBox: false } }, door = { surfaceType: 'entryDoor', doorMaterial: 'wood', doorStyle: 'braced', width: 2, headHeight: 2.1 }, french = { surfaceType: 'frenchDoor', openingScale: 0.5, headHeight: 2.15 };
      block(add, { W, D, H, y: b, base: white, trim: 'quoins', front: [win, door, win], right: [bare, bare], left: [solid, bare], back: [bare, solid, bare], plinth: { finish: 'rubble' }, floor: { finish: 'flagstone', colorway: 'cottage' }, stair: false });
      const top = block(add, { W, D, H, y: b + H, base: wood, front: [win, french, win], right: [bare, bare, bare], left: [bare, solid, bare], back: [bare, bare], plinth: false, floor: { structure: 'joists', colorway: cw }, roof: { covering: 'shingle', pitch: 24, overhang: 1.25, verge: 1.3, rafters: true, gutters: false, gableCladding: 'verticalWood' }, ridge: 'z' });
      add('balcony-unit', { type: 'timber', rail: 'boards', width: W, depth: 1.15, planters: true, colorway: cw, seed: 4 }, 0, b + H + 0.02, D / 2);
      add('balcony-unit', { type: 'timber', rail: 'boards', width: 3.6, depth: 0.9, planters: true, colorway: cw, seed: 9 }, 0, top + 0.02, D / 2);
      add('wall-gable-end', { ...wood, profile: 'gable', width: 3, eaveHeight: 0, rise: 0.9, thickness: 0.2, opening: 'none', edge: 'none' }, 0, top + 0.6, D / 2 - 0.02);
      stack(add, { finish: 'rubble', width: 1, height: 2.1, cap: 'slab', colorway: 'cottage' }, 2.2, top + 0.9, -1.4, Q);
      add('stair-flight', { rise: H, railing: 'rail', colorway: cw }, W / 2 - 0.9, b + 0.05, D / 2 - 0.8);
      add('kitchen-run', { units: 4, colorway: cw }, -2, b + H + 0.05, -D / 2 + 0.3);
      add('chimney-hearth', { mode: 'stove', height: 2.6, colorway: 'monochrome' }, -W / 2 + 1, b + H + 0.05, 1.4, Q);
      add('fittings', { type: 'logPile', length: 3.2 }, W / 2 + 0.55, 0, 0.6, Q);
      if (o.grounds) add('fittings', { type: 'bench' }, -2.9, 0, D / 2 + 0.55);
    },
  },
  'a-frame': {
    name: 'A-frame cabin', summary: 'All roof: a steep shingled A with a glass front and a deck to sit on.',
    plan(add, o) {
      const W = 7, L = 8.4, b = 0.55, cw = o.colorway ?? 'forest-cabin', pitch = 60, rise = (W / 2) * tan(pitch), base = { colorway: cw, exteriorCladding: 'verticalWood', interiorLining: 'shiplap', ...(o.colorway ? {} : { clad: '#4f4238' }) };
      add('foundation-base', { type: 'piers', width: W, depth: L, height: b, steps: false, colorway: cw });
      add('floor-deck', { width: W - 0.3, depth: L - 0.2, colorway: cw }, 0, b + 0.05);
      add('wall-gable-end', { ...base, profile: 'gable', width: W - 0.5, eaveHeight: 0, rise: rise - 0.45, thickness: 0.2, opening: 'glazed', edge: 'none' }, 0, b + 0.05, L / 2 - 0.35);
      add('wall-gable-end', { ...base, profile: 'gable', width: W - 0.5, eaveHeight: 0, rise: rise - 0.45, thickness: 0.2, opening: 'rect', openingSize: 1.6, edge: 'none' }, 0, b + 0.05, -L / 2 + 0.35, Math.PI);
      add('roof-pitched', { form: 'aFrame', covering: 'shingle', width: L + 0.4, depth: W, pitch, overhang: 0.15, verge: 0.45, gableInfill: false, gutters: false, rafters: true, colorway: cw }, 0, b, 0, Q);
      add('floor-deck', { width: 4.4, depth: 3, colorway: cw }, 0, b + 2.5, -L / 2 + 1.9);
      add('stair-flight', { layout: 'ladder', rise: 2.4, colorway: cw }, 1.6, b + 0.05, -0.4);
      add('chimney-hearth', { mode: 'stove', height: 3, colorway: 'monochrome' }, -1.4, b + 0.05, 0.4);
      add('floor-deck', { finish: 'deckBoards', width: W + 0.6, depth: 3, colorway: cw, outside: true }, 0, b + 0.02, L / 2 + 1.4);
      add('foundation-base', { type: 'piers', width: W + 0.4, depth: 2.8, height: b - 0.25, stepOffset: 0, colorway: cw }, 0, 0, L / 2 + 1.4);
      for (const s of [-1, 1]) add('railing-run', { style: 'square', length: 2.9, colorway: cw }, s * (W / 2 + 0.25), b + 0.02, L / 2 + 1.4, s * Q);
      for (const s of [-1, 1]) add('railing-run', { style: 'square', length: 2.2, colorway: cw }, s * 2.6, b + 0.02, L / 2 + 2.85);
      if (o.grounds) { add('fittings', { type: 'campfire' }, 0, 0, L / 2 + 5.6); add('fittings', { type: 'logPile', length: 2.4 }, W / 2 + 1, 0, -1.4, Q); }
    },
  },
  'log-cabin': {
    name: 'Log cabin', summary: 'Interlocking log walls, a shingle roof, a stone stove corner and a deck on piers.',
    plan(add, o) {
      const W = 7, D = 5.4, H = 2.64, b = 0.5, cw = o.colorway ?? 'forest-cabin', T = 0.24, log = { height: H, logSize: 0.24, colorway: cw, crossEnds: false };
      add('foundation-base', { type: 'piers', width: W + 0.3, depth: D + 0.3, height: b, steps: false, colorway: cw });
      add('floor-deck', { structure: 'none', width: W - T, depth: D - T, colorway: cw }, 0, b + 0.05);
      add('wall-log', { ...log, width: W, opening: 'doorAndWindow', openingWidth: 1.5 }, 0, b, D / 2);
      add('wall-log', { ...log, width: W, opening: 'window', openingWidth: 1.6 }, 0, b, -D / 2, Math.PI);
      for (const s of [-1, 1]) add('wall-log', { ...log, width: D, courseOffset: true, opening: s > 0 ? 'none' : 'window' }, s * (W / 2), b, 0, s * Q);
      add('roof-pitched', { width: W + 0.3, depth: D + 0.2, pitch: 34, overhang: 0.55, verge: 0.5, covering: 'shingle', gableCladding: 'logSiding', colorway: cw }, 0, b + H + 0.12);
      add('chimney-hearth', { finish: 'rubble', opening: 'roundArch', width: 1.7, height: 6.6, stackBase: 2.4, colorway: cw }, W / 2 + 0.44, 0, -0.4, -Q);
      add('kitchen-run', { units: 3, fridge: false, uppers: 'shelves', colorway: cw }, 1.9, b + 0.05, -D / 2 + 0.16);
      add('wall-partition', { style: 'bookcase', width: 1.9, height: 2.1, colorway: cw, hasDoor: false }, -W / 2 + 0.4, b + 0.05, 1.3, Q);
      add('porch-veranda', { roofForm: 'shed', columns: 'square', rail: 'cross', width: W, depth: 2, bays: 3, deckHeight: b, height: 2.0, colorway: cw }, 0, 0, D / 2 + 0.2);
      if (o.grounds) add('wall-boundary', { style: 'wattle', width: 5, height: 0.9, colorway: 'cottage' }, -6.2, 0, 0.5, Q);
    },
  },
  'courtyard-house': {
    name: 'Courtyard house', summary: 'Four ranges turned inward to an arcaded court with a fountain: shade, water and still air behind plain walls.',
    set: { size: num('Size', 14, 12, 18, 0.5, 'Along each side.') },
    plan(add, o) {
      const S = o.size, C = S - 7.6, H = 3.3, cw = o.colorway ?? 'mediterranean', own = o.colorway ? {} : { clad: '#efe3cb', roof: '#b5694a' }, base = { colorway: cw, ...own, exteriorCladding: 'stucco', interiorLining: 'plaster' }, T = 0.36, slot = { surfaceType: 'window', openingCount: 2, openingScale: 0.24, sillHeight: 1.5, headHeight: 2.5, windowMullionStyle: 'cross' };
      for (const f of [0, 1]) {
        const y = f * H;
        storey(add, { W: S, D: S, H, y, T, base, trim: 'plain', front: f ? [slot, { ...slot, openingShape: 'roundArch', openingCount: 1, openingScale: 0.3 }, slot] : [solid, { surfaceType: 'openFrame', openingShape: 'roundArch', openingScale: 0.5, headHeight: 2.9, width: 4 }, solid], right: [slot, slot], back: [slot, slot], left: [slot, slot] });
        sides(C, C, (x, z, ry) => add('wall-arcade', { width: C + 0.4, bays: Math.round(C / 1.7), height: H, springHeight: 1.75, column: f ? 'square' : 'round', columnWidth: 0.3, cladding: 'stucco', cornice: 'plain', balustrade: f ? 'balusters' : 'none', colorway: cw, ...own }, x, y, z, ry + Math.PI));
        for (const [x, z, w, d] of [[0, (S + C) / 4, S - 0.4, (S - C) / 2 - 0.2], [0, -(S + C) / 4, S - 0.4, (S - C) / 2 - 0.2], [(S + C) / 4, 0, (S - C) / 2 - 0.2, C], [-(S + C) / 4, 0, (S - C) / 2 - 0.2, C]]) add('floor-deck', { finish: 'squareTile', structure: f ? 'joists' : 'none', width: w, depth: d, colorway: cw, outside: true }, x, y + 0.05, z);
        // rooms behind the arcade
        sides(C + 3.6, C + 3.6, (x, z, ry) => add('configurable-wall-envelope', { ...base, surfaceType: 'frenchDoor', openingScale: 0.3, headHeight: 2.3, width: C + 3.6, height: H, thickness: 0.2, glowChannel: false }, x, y, z, ry + Math.PI));
      }
      add('door-unit', { type: 'panel', width: 2, height: 2.5, colorway: cw }, 0, 0.02, S / 2 - 0.4);
      const y = 2 * H, w = (S - C) / 2;
      for (const [x, z, len, ry] of [[0, (S + C) / 4, S, 0], [0, -(S + C) / 4, S, Math.PI], [(S + C) / 4, 0, S, Q], [-(S + C) / 4, 0, S, -Q]]) add('roof-pitched', { form: 'shed', covering: 'pantile', width: len - 2 * w * (ry % Math.PI ? 1 : 0), depth: w, pitch: 14, overhang: 0.25, verge: 0, gutters: false, rafters: false, gableCladding: 'stucco', colorway: cw, ...own }, x, y, z, ry + Math.PI);
      yard(add, 'flagstone', C - 0.2, C - 0.2, 0, 0, { colorway: cw });
      add('fittings', { type: 'fountain', size: 0.85, colorway: 'limestone' });
      corners(C - 1.7, C - 1.7, (x, z, i) => add('yard-props', { type: 'pots', length: 1.6, seed: i + 2, colorway: cw }, x, 0.04, z, (i * Math.PI) / 2));
    },
  },
  villa: {
    name: 'Mediterranean villa', summary: 'Sun-washed render under low tiled roofs, with a square tower, a loggia and a vine pergola.',
    plan(add, o) {
      const cw = o.colorway ?? 'mediterranean', own = o.colorway ? {} : { clad: '#ecd2a8', trim: '#f3ead6', roof: '#b8694b', painted: '#4f7a72' }, base = { colorway: cw, ...own, exteriorCladding: 'stucco', interiorLining: 'plaster' }, H = 3, b = 0.35, roof = { form: 'hip', covering: 'pantile', pitch: 20, overhang: 0.5, ...own };
      const shut = { type: 'casement', shutters: true, windowMullionStyle: 'cross', colorway: cw, ...own }, win = { unit: shut, openingScale: 0.32, sillHeight: 0.9, headHeight: 2.3 }, small = { ...win, openingScale: 0.3, sillHeight: 1.1, headHeight: 2.1 }, french = { surfaceType: 'frenchDoor', openingScale: 0.5, headHeight: 2.35 }, plinth = { finish: 'stucco', steps: false };
      const top = block(add, { W: 10, D: 7, H, n: 2, y: b, base, trim: 'plain', front: (s) => (s ? many(3, win) : [french, { surfaceType: 'entryDoor', doorStyle: 'plank', openingShape: 'roundArch', width: 2.2, headHeight: 2.5 }, french]), right: () => [win, win], left: () => [solid], back: () => many(3, win), plinth, floor: { finish: 'squareTile', colorway: cw }, roof });
      const t = at(add, -6.6, 0, 0.6);
      block(t, { W: 4.2, D: 4.6, H, n: 3, y: b, base, trim: 'plain', front: (s) => [s > 1 ? { surfaceType: 'openFrame', openingShape: 'roundArch', openingScale: 0.5, headHeight: 2.3 } : win], right: (s) => [s > 1 ? { surfaceType: 'openFrame', openingShape: 'roundArch', openingScale: 0.5, headHeight: 2.3 } : solid], left: (s) => [s > 1 ? { surfaceType: 'openFrame', openingShape: 'roundArch', openingScale: 0.5, headHeight: 2.3 } : small], back: () => [small], plinth, floor: { finish: 'squareTile', colorway: cw }, stair: false, roof: { ...roof, form: 'pyramid', pitch: 24 } });
      // the loggia across the front
      add('floor-deck', { finish: 'squareTile', structure: 'none', width: 15.6, depth: 5, colorway: cw, outside: true }, -1.6, b, 7 / 2 + 2.4);
      add('foundation-base', { type: 'plinth', finish: 'rubble', width: 15.8, depth: 5.2, height: b - 0.06, stepOffset: 1.6, colorway: 'cottage' }, -1.6, 0, 7 / 2 + 2.4);
      add('wall-arcade', { width: 10, bays: 4, height: 2.95, springHeight: 1.7, column: 'round', cladding: 'stucco', cornice: 'none', colorway: cw, ...own }, 0, b, 7 / 2 + 2.6);
      for (const s of [-1, 1]) add('wall-arcade', { width: 2.4, bays: 1, height: 2.95, springHeight: 1.7, column: 'square', cladding: 'stucco', cornice: 'none', colorway: cw, ...own }, s * 4.8, b, 7 / 2 + 1.25, s * Q);
      add('roof-pitched', { form: 'shed', covering: 'pantile', width: 10, depth: 2.9, pitch: 14, overhang: 0.35, gutters: false, rafters: false, gableCladding: 'stucco', colorway: cw, ...own }, 0, b + 2.95, 7 / 2 + 1.42);
      add('porch-veranda', { roofForm: 'pergola', columns: 'square', rail: 'none', width: 4.6, depth: 3.4, bays: 2, deckHeight: 0.05, height: 2.4, colorway: 'cottage' }, -7, b - 0.02, 0.6 + 2.3 + 0.1);
      add('wall-living', { system: 'trellis', width: 2, height: 2.6, blooms: 0.8, seed: 5, colorway: cw }, 3.9, b, 7 / 2 + 0.14);
      stack(add, { finish: 'plaster', cap: 'slab', width: 0.9, height: 1.7, colorway: cw, ...own }, 3, top + 0.7, -1.2);
      if (o.grounds) for (const x of [-8.6, 4.6, 5.9]) add('yard-props', { type: 'pots', length: 1.8, seed: Math.round(x + 12), colorway: cw }, x, b, 7 / 2 + 4.1);
    },
  },
  'modern-villa': {
    name: 'Modern villa', summary: 'Two offset volumes in render and slats, with sliders, floating stairs, an island kitchen, a glass balcony and a planted roof.',
    plan(add, o) {
      const H = 3, cw = o.colorway ?? 'nordic-timber', white = '#eceae3', oak = '#b98f5e', dark = 'monochrome', ins = 0.52, low = { W: 12, D: 7 }, up = { W: 8, D: 6 };
      const slide = { surfaceType: 'slidingGlass', openingScale: 0.86, headHeight: 2.6 }, slot = { surfaceType: 'window', openingScale: 0.35, sillHeight: 0.4, headHeight: 2.6 };
      add('floor-deck', { finish: 'terrazzo', structure: 'slab', width: 15, depth: 11, colorway: dark, outside: true }, 0, 0.12, 1.2);
      storey(add, { ...low, H, y: 0.12, trim: 'plain', base: { colorway: cw, clad: white, exteriorCladding: 'stucco', interiorLining: 'plaster' }, front: [{ ...slide, width: 5.5 }, { surfaceType: 'entryDoor', doorStyle: 'flush', headHeight: 2.6, width: 1.9, exteriorCladding: 'slatScreen', clad: oak }, slide], right: [slot, solid], back: [{ surfaceType: 'ribbonWindow', openingScale: 0.85, sillHeight: 1.7, headHeight: 2.5 }], left: [slide] });
      const run = 0.28 * (Math.round((H + 0.05) / 0.175) - 1);
      add('stair-flight', { rise: H + 0.05, construction: 'floating', railing: 'glass', going: 0.28, colorway: dark, floor: oak }, 0.55, 0.12, 2.0);
      add('floor-deck', { structure: 'clt', width: up.W - ins, depth: up.D - ins, voidType: 'stair', voidX: 0.55 + 1.6, voidZ: 2.0 - run + 1.5, voidWidth: 1.1, voidDepth: 3, colorway: cw }, -1.6, 0.12 + H + 0.05);
      add('roof-pitched', { form: 'flat', covering: 'planted', width: 4.3, depth: low.D, skylights: 1, colorway: cw, clad: white }, 3.85, 0.12 + H);
      const upper = at(add, -1.6, H + 0.17);
      storey(upper, { ...up, H: 2.8, trim: 'cornerBoard', base: { colorway: cw, clad: oak, exteriorCladding: 'slatScreen', interiorLining: 'plaster' }, front: [{ ...slide, headHeight: 2.4, width: 4.6 }, solid], right: [slot, solid], back: [slot, slot, slot], left: [slot, slot] });
      upper('roof-pitched', { form: 'flat', covering: 'membrane', width: up.W, depth: up.D, skylights: 2, colorway: cw, clad: white }, 0, 2.8);
      upper('balcony-unit', { type: 'cantilever', rail: 'glass', width: 5, depth: 1.5, colorway: cw }, -1.3, 0.05, up.D / 2 + 0.02);
      add('kitchen-run', { layout: 'island', front: 'slab', hood: 'box', units: 6, colorway: dark }, -3.2, 0.12, -low.D / 2 + 0.3);
      add('chimney-hearth', { mode: 'stove', height: 2.9, colorway: dark }, 4.6, 0.12, -1.8);
      add('wall-partition', { style: 'slats', width: 2.2, height: 2.8, colorway: cw, clad: oak }, 2.4, 0.12, 0.6, Q);
      add('porch-veranda', { roofForm: 'pergola', columns: 'steel', rail: 'none', width: 4, depth: 3, bays: 2, deckHeight: 0.14, colorway: cw }, 3.9, 0.06, low.D / 2 + 0.05);
      add('wall-living', { system: 'troughs', width: 2.2, height: 2.2, colorway: dark }, 6.25, 0.12, 1.5, Q);
      if (o.grounds) add('wall-retaining', { system: 'cantilever', width: 15, height: 1.1, colorway: dark }, 0, 0, -6.4);
    },
  },
  hut: {
    name: 'Round hut', summary: 'A round earth hut under a cone of thatch, as built across much of Africa.',
    set: { radius: num('Radius', 2.2, 1.6, 3.2, 0.1, 'From the middle to the wall.') },
    plan(add, o) {
      const cw = o.colorway ?? 'desert-adobe', R = o.radius;
      underThatch(add, R, 0.28, 0, 1.8, { exteriorCladding: 'adobe', interiorLining: 'stucco', openings: 5, openingWidth: 0.4, sill: 1.1, head: 1.6, infill: 'open', door: true, smoothness: 0.35, colorway: cw });
      add('floor-deck', { finish: 'concrete', structure: 'none', width: R * 1.32, depth: R * 1.32, colorway: cw }, 0, 0.03);
    },
  },
  homestead: {
    name: 'Homestead', summary: 'Round huts and a grain store inside a ring of brushwood that keeps the cattle in and the lions out.',
    set: { huts: count('Huts', 4, 2, 6, 'Round huts in the ring.') },
    plan(add, o) {
      const n = o.huts, R = 4.2 + n * 1.05, cw = o.colorway ?? 'desert-adobe';
      for (let i = 0; i < n; i++) { const a = Math.PI * (0.25 + (1.5 * (i + 0.5)) / n), x = Math.sin(a) * (R - 3.4), z = Math.cos(a) * (R - 3.4); HOMES.hut.plan(at(add, x, 0, z, Math.atan2(-x, -z)), { ...o, colorway: cw, radius: 1.8 + ((i * 7) % 3) * 0.25 }); }
      const k = Math.round((2 * Math.PI * R) / 2.4); for (let i = 0; i < k; i++) { const a = (i / k) * 2 * Math.PI; if (Math.cos(a) < 0.965 || k < 9) add('wall-boundary', { style: 'wattle', width: 2.45, height: 1.3, seed: i + 1, colorway: 'cottage' }, Math.sin(a) * R, 0, Math.cos(a) * R, a); }
      const g = at(add, R * 0.28, 0, R * 0.3); g('foundation-base', { type: 'piers', width: 1.5, depth: 1.5, height: 0.7, steps: false, colorway: 'cottage' }); underThatch(g, 1.2, 0.16, 0.7, 1.5, { exteriorCladding: 'adobe', openings: 0, colorway: cw });
      add('fittings', { type: 'campfire', size: 0.8 }, 0, 0, 0); add('fittings', { type: 'barrels', length: 1.4 }, -R * 0.3, 0, R * 0.36);
    },
  },
  pueblo: {
    name: 'Pueblo', summary: 'Earth rooms stacked like steps, roof upon terrace, with beam ends through the walls and ladders between.',
    plan(add, o) {
      const cw = o.colorway ?? 'desert-adobe', H = 2.7, base = { colorway: cw, exteriorCladding: 'adobe', interiorLining: 'stucco' }, win = { surfaceType: 'window', openingScale: 0.2, sillHeight: 1.1, headHeight: 1.9, windowMullionStyle: 'cross', ...(o.colorway ? {} : { frame: '#3f7f86' }) }, door = { surfaceType: 'entryDoor', doorMaterial: 'painted', doorStyle: 'plank', width: 2, headHeight: 2, ...(o.colorway ? {} : { painted: '#3f7f86' }) };
      const cell = (x, y, z, W, D, front, side = [win]) => { const to = at(add, x, y, z); storey(to, { W, D, H, T: 0.4, base, trim: 'plain', front, right: side, back: [solid], left: side }); to('roof-pitched', { form: 'flat', covering: 'membrane', pitch: 3, width: W, depth: D, gutters: false, rafters: false, gableCladding: 'adobe', colorway: cw, roof: '#b98f63' }, 0, H); to('fittings', { type: 'vigas', length: W - 0.8 }, 0, H - 0.35, D / 2); to('floor-deck', { finish: 'soil', structure: 'none', width: W - 0.8, depth: D - 0.8, colorway: cw }, 0, 0.04); };
      cell(0, 0, 0, 13, 7, [win, door, win, win, door]); cell(-5.4, 0, 5.2, 4.4, 4, [door, win]); cell(-1.4, H + 0.1, -0.7, 8.6, 5, [win, door, win]); cell(-2.6, 2 * H + 0.2, -1, 4.6, 3.8, [door, win]);
      for (const [x, y, z] of [[3.6, 0, 4.2], [1.4, H + 0.1, 2.5]]) add('stair-flight', { layout: 'ladder', rise: H + 0.5, width: 0.7, colorway: 'cottage', outside: true }, x, y, z);
      add('yard-props', { type: 'oven', colorway: cw }, 5.6, 0, 5.4, -0.5); add('fittings', { type: 'barrels', length: 1.4 }, 1, 0, 4.1); add('fittings', { type: 'logPile', length: 1.6 }, 6.9, 0, 3.4, Q);
    },
  },
  longhouse: {
    name: 'Longhouse', summary: 'One long room for a whole family and its fire, under a steep roof of thatch or turf with crossed boards at the gables.',
    set: { length: num('Length', 18, 12, 30, 1, 'From end to end.'), roof: pick('Roof', 'thatch', ['thatch', 'planted', 'shingle'], 'Thatch, turf or shingles.') },
    plan(add, o) {
      const W = 6.4, L = o.length, H = 2.3, cw = o.colorway ?? 'forest-cabin', base = { colorway: cw, exteriorCladding: 'verticalWood', interiorLining: 'plywood', baseboard: false }, slit = { surfaceType: 'window', openingScale: 0.14, sillHeight: 1.2, headHeight: 1.75, windowMullionStyle: 'cross' };
      const top = hall(add, { W, L, H, T: 0.28, pitch: 50, base, side: Array.from({ length: Math.round(L / 4) }, (_, i) => (i % 2 ? slit : solid)), front: { groundOpening: 'archDoor', opening: 'circle', openingSize: 0.6 }, back: { opening: 'circle', openingSize: 0.6 }, roof: { covering: o.roof, overhang: 0.9, verge: 0.55 }, floor: { finish: 'soil', colorway: 'cottage' }, truss: { type: 'cruck', count: Math.round(L / 3.4), spacing: (L - 1.4) / (Math.round(L / 3.4) - 1), colorway: 'cottage' } });
      // a low stone wall keeps the splash of the eaves off the boards
      for (const s of [-1, 1]) { add('wall-boundary', { style: 'dryStone', width: Math.min(20, L - 0.5), height: 0.7, colorway: 'cottage', seed: 4 + s }, s * (W / 2 + 0.24), 0, 0, Q); add('fittings', { type: 'crossBoards', length: 2.6, colorway: cw }, 0, top + 0.05, s * (L / 2 + 0.52), s > 0 ? 0 : Math.PI); }
      add('fittings', { type: 'campfire', size: 0.9, inside: true }, 0, 0.05, 0);
      if (o.grounds) { add('fittings', { type: 'logPile', length: 3 }, W / 2 + 1.4, 0, L / 4, Q); add('wall-boundary', { style: 'wattle', width: 6, height: 1, colorway: 'cottage' }, -W / 2 - 3.4, 0, L / 4); }
    },
  },
  'stilt-house': {
    name: 'Stilt house', summary: 'A house on poles above the flood: woven walls, a deep thatched roof and a veranda over the water.',
    set: { height: num('Height above ground', 2, 1, 3.6, 0.2, 'How far the floor stands above the ground.'), roof: pick('Roof', 'thatch', ['thatch', 'corrugated', 'shingle'], 'What covers it.') },
    plan(add, o) {
      const W = 7.6, D = 5.4, H = 2.5, b = o.height, cw = o.colorway ?? 'cottage', own = o.colorway ? {} : { clad: '#b08d5b', beam: '#6b5138' }, base = { colorway: cw, ...own, exteriorCladding: 'verticalWood', interiorLining: 'plywood', baseboard: false }, win = { surfaceType: 'louver', openingScale: 0.36, sillHeight: 0.9, headHeight: 1.95 };
      add('foundation-base', { type: 'stilts', width: W + 0.2, depth: D + 3, height: b, steps: false, colorway: cw, ...own }, 0, 0, 1.4);
      add('floor-deck', { finish: 'deckBoards', width: W + 0.5, depth: D + 3.1, colorway: cw, ...own, outside: true }, 0, b + 0.04, 1.4);
      storey(add, { W, D, H, y: b + 0.05, T: 0.18, base, front: [{ surfaceType: 'window', openingScale: 0.4, sillHeight: 0.9, headHeight: 1.95 }, { surfaceType: 'entryDoor', doorStyle: 'plank', width: 1.7, headHeight: 2 }, { surfaceType: 'window', openingScale: 0.4, sillHeight: 0.9, headHeight: 1.95 }], right: [win, win], back: [win, solid, win], left: [win, win] });
      add('roof-pitched', { form: 'halfHip', covering: o.roof, width: W, depth: D + 2.2, pitch: 40, overhang: 0.75, verge: 0.5, gutters: false, rafters: o.roof !== 'thatch', gableCladding: 'verticalWood', colorway: cw, ...own, ...(o.roof === 'corrugated' ? { roof: '#8a6a55' } : {}) }, 0, b + H + 0.05, 1.1);
      for (const x of [-1, -0.34, 0.34, 1]) add('column-post', { order: 'timber', height: H, diameter: 0.14, colorway: cw, ...own }, x * (W / 2 - 0.1), b + 0.05, D / 2 + 1.95);
      for (const s of [-1, 1]) add('railing-run', { style: 'cross', length: 2.6, height: 0.9, colorway: cw, ...own }, s * (W / 2 + 0.1), b + 0.05, D / 2 + 1.35, s * Q);
      for (const [x, l] of [[-2.2, 3.4], [2.7, 2.4]]) add('railing-run', { style: 'cross', length: l, height: 0.9, colorway: cw, ...own }, x, b + 0.05, D / 2 + 2.75);
      add('stair-flight', { construction: 'open', railing: 'rail', rise: b, width: 1.1, colorway: cw, ...own, outside: true }, 0.55, 0, D / 2 + 2.8 + 0.27 * Math.round(b / 0.175));
      add('yard-props', { type: 'pots', length: 1.6, seed: 6 }, -2.4, b + 0.05, D / 2 + 2.4);
      add('fittings', { type: 'crates', length: 1.4, seed: 4 }, 3.1, b + 0.05, D / 2 + 0.5);
    },
  },
  'japanese-house': {
    name: 'Japanese house', summary: 'A post-and-beam house with paper screens, a veranda all along the garden side and a great hipped roof.',
    set: { covering: pick('Roof', 'thatch', ['thatch', 'pantile'], 'Thatch in the country, tiles in town.') },
    plan(add, o) {
      const W = 10.4, D = 7, H = 2.7, b = 0.55, cw = o.colorway ?? 'nordic-timber', own = o.colorway ? {} : { beam: '#5a4330', clad: '#ece3cf', roof: o.covering === 'thatch' ? '#8d7a57' : '#4a4e52', frame: '#6b4f36' }, fr = { pattern: 'shinkabe', height: H, thickness: 0.18, colorway: cw, ...own }, w = W / 4;
      add('foundation-base', { type: 'piers', width: W, depth: D, height: b, steps: false, colorway: 'cottage' });
      add('floor-deck', { width: W - 0.3, depth: D - 0.3, colorway: cw }, 0, b + 0.05);
      for (let i = 0; i < 4; i++) { add('wall-timber-frame', { ...fr, width: w, opening: i === 3 ? 'none' : 'shoji', bays: 2, seed: i + 1 }, (i - 1.5) * w, b, D / 2 - 0.09); add('wall-timber-frame', { ...fr, width: w, opening: i === 1 ? 'door' : i === 2 ? 'window' : 'none', bays: 2, seed: i + 5 }, (i - 1.5) * w, b, -D / 2 + 0.09, Math.PI); }
      for (const s of [-1, 1]) for (const k of [-1, 1]) add('wall-timber-frame', { ...fr, width: D / 2 - 0.18, opening: k > 0 ? 'shoji' : 'window', bays: 2, seed: s + k + 9 }, s * (W / 2 - 0.09), b, (k * (D - 0.36)) / 4, s * Q);
      add('wall-partition', { style: 'shoji', width: D - 0.6, height: 2.1, colorway: cw, ...own }, w, b + 0.05, 0, Q);
      // the veranda
      for (const [x, z, ww, dd] of [[0, D / 2 + 0.55, W + 2.2, 1.1], [W / 2 + 0.55, 0, 1.1, D]]) add('floor-deck', { finish: 'boards', structure: 'joists', width: ww, depth: dd, colorway: cw, ...own, outside: true }, x, b, z);
      along(W + 1.9, 6, (x) => add('column-post', { order: 'timber', height: H - 0.15, diameter: 0.13, colorway: cw, ...own }, x, b, D / 2 + 0.98));
      add('foundation-base', { type: 'piers', width: W + 2, depth: 0.6, height: b - 0.25, steps: false, colorway: 'cottage' }, 0, 0, D / 2 + 0.7);
      add('roof-pitched', { form: 'halfHip', covering: o.covering, width: W, depth: D + 1.2, pitch: o.covering === 'thatch' ? 45 : 32, overhang: 0.95, verge: 0.5, gutters: false, rafters: o.covering !== 'thatch', gableCladding: 'stucco', colorway: cw, ...own }, 0, b + H, 0.5);
      if (!o.grounds) return;
      yard(add, 'gravel', W + 2, 4, 0, D / 2 + 3.4);
      add('yard-props', { type: 'steppingStones', length: 3.4, size: 1.15, colorway: 'cottage' }, 0.4, 0.02, D / 2 + 3.1);
      add('yard-props', { type: 'stoneLantern', colorway: 'cottage' }, 3.4, 0, D / 2 + 3); add('wall-boundary', { style: 'bamboo', width: 7, height: 1.8, colorway: 'cottage' }, -W / 2 - 1.6, 0, 1.6, Q);
    },
  },
  'turf-house': {
    name: 'Turf house', summary: 'A row of timber gables under one coat of living turf, warm behind walls a metre thick.',
    set: { gables: count('Gables', 3, 2, 5, 'Houses in the row.') },
    plan(add, o) {
      const n = o.gables, W = 4.2, L = 8, cw = o.colorway ?? 'nordic-timber', own = o.colorway ? {} : { clad: '#8c2f27', trim: '#f2ede0', frame: '#f2ede0' }, base = { colorway: cw, ...own, exteriorCladding: 'verticalWood', interiorLining: 'shiplap' }, pitch = 48;
      along(n * (W + 0.9), n, (x, i) => {
        const deep = i % 2 ? 0 : 0.5, to = at(add, x, 0, -deep / 2);
        to('wall-gable-end', { ...base, profile: 'gable', width: W, eaveHeight: 2.3, rise: 2, thickness: 0.2, opening: 'rect', openingSize: 0.7, groundOpening: i === (n >> 1) ? 'door' : 'windows', edge: 'bargeboard' }, 0, 0, L / 2);
        to('roof-pitched', { covering: 'planted', width: L, depth: W + 0.5, pitch, overhang: 0.2, verge: 0.12, gutters: false, rafters: false, gableInfill: false, colorway: 'cottage' }, 0, 2.05, -0.05, Q);
        to('wall-gable-end', { ...base, exteriorCladding: 'rubble', profile: 'gable', width: W, eaveHeight: 2.3, rise: 2, thickness: 0.3, opening: 'none', edge: 'none', colorway: 'cottage' }, 0, 0, -L / 2 + 0.2, Math.PI);
        to('floor-deck', { structure: 'none', width: W - 0.4, depth: L - 0.4, colorway: 'cottage' }, 0, 0.05);
      });
      // turf and stone between the houses and at either end
      along((n + 1) * (W + 0.9), n + 1, (x, i) => add('foundation-base', { type: 'plinth', finish: 'rubble', steps: false, width: i && i < n ? 1.15 : 1.5, depth: L - 0.4, height: 2.1, colorway: 'cottage' }, x + (i ? (i === n ? 0.15 : 0) : -0.15), 0, -0.1));
      along((n + 1) * (W + 0.9), n + 1, (x) => add('floor-deck', { finish: 'lawn', structure: 'none', width: 1.6, depth: L - 0.3, colorway: 'cottage', outside: true }, x, 2.14, -0.1));
      for (const x of [-(W + 0.9) / 2 * (n % 2 ? 1 : 0) - 0.6]) add('chimney-hearth', { mode: 'stack', finish: 'rubble', cap: 'flue', width: 0.7, height: 1.5, colorway: 'cottage' }, x, 3.4, -1);
    },
  },
  trulli: {
    name: 'Trulli', summary: 'Whitewashed rooms, each under its own cone of dry-laid stone.',
    set: { rooms: count('Cones', 3, 1, 5, 'Rooms, each with a cone.') },
    plan(add, o) {
      const cw = o.colorway ?? 'mediterranean', spots = [[0, 0, 4.6, 5.6], [4.1, -0.8, 4, 5], [-3.9, -1, 3.8, 4.6], [1.9, -4, 4, 4.8], [-1.9, -4.2, 3.6, 4.4]].slice(0, o.rooms);
      spots.forEach(([x, z, w, h], i) => add('shelter', { type: 'trullo', width: w, depth: w, height: h, seed: i + 3, colorway: cw }, x, 0, z, i === 1 ? 0.35 : i === 2 ? -0.35 : i > 2 ? Math.PI : 0));
      if (!o.grounds) return;
      for (const s of [-1, 1]) add('wall-boundary', { style: 'dryStone', width: 5, height: 0.8, seed: 5 + s, colorway: 'cottage' }, s * 4.4, 0, 5.4);
      yard(add, 'flagstone', 5, 2.6, 0, 3.8); add('yard-props', { type: 'pots', length: 1.6, colorway: cw }, -2.4, 0.03, 2.9); add('fittings', { type: 'bench' }, 2.6, 0.03, 2.7);
    },
  },
  'hillside-house': {
    name: 'Hillside house', summary: 'A home dug into a grassy bank, with round windows, a round door and a kitchen garden in front.',
    set: { width: num('Width', 10, 7, 15, 0.5, 'Along the front.') },
    plan(add, o) {
      const W = o.width, cw = o.colorway ?? 'cottage', D = W * 0.75;
      add('shelter', { type: 'mound', width: W, depth: D, height: 3.4 + (W - 7) * 0.08, colorway: cw });
      if (!o.grounds) return;
      const z = D / 2 + 3; add('wall-boundary', { style: 'picket', gate: 'pedestrian', width: W * 0.8, height: 0.9, colorway: 'cottage' }, 0, 0, z + 1.6);
      for (const s of [-1, 1]) { add('fittings', { type: 'flowerBed', length: W * 0.26, seed: 4 + s }, s * W * 0.25, 0, z - 0.6); add('wall-boundary', { style: 'hedge', width: 3.6, height: 0.9, seed: 7 + s, colorway: 'cottage' }, s * W * 0.41, 0, z - 0.3, Q); }
      add('fittings', { type: 'bench' }, W * 0.3, 0, D / 2 + 0.6);
    },
  },
  'shepherds-hut': {
    name: 'Shepherd’s hut', summary: 'A room on iron wheels, with a stove, a stable door and a curved tin roof.',
    plan(add, o) {
      const W = 2.4, L = 4.8, b = 0.85, cw = o.colorway ?? 'cottage', own = o.colorway ? {} : { clad: '#6f8a76', trim: '#ece5d2', roof: '#5c6660' }, base = { colorway: cw, ...own, exteriorCladding: 'shiplap', interiorLining: 'beadboard', baseboard: false }, win = { surfaceType: 'window', openingScale: 0.3, windowMullionStyle: 'cross', surround: 'casing', sillHeight: 0.85, headHeight: 1.7 };
      add('yard-props', { type: 'wheels', length: L, size: 1, colorway: 'monochrome' }, 0, 0, 0, Q);
      storey(add, { W: L, D: W, H: 2.4, y: b, T: 0.12, base, front: [win, win], right: [{ surfaceType: 'dutchDoor', doorMaterial: 'painted', doorStyle: 'plank', headHeight: 1.95 }], back: [win], left: [{ ...win, openingScale: 0.34 }] });
      add('floor-deck', { width: L - 0.2, depth: W - 0.2, colorway: cw }, 0, b + 0.05);
      add('roof-pitched', { form: 'barrel', covering: 'corrugated', width: L, depth: W, pitch: 24, overhang: 0.22, verge: 0.3, gutters: false, rafters: false, gableCladding: 'shiplap', colorway: cw, ...own }, 0, b + 2.4);
      add('chimney-hearth', { mode: 'stove', height: 3.1, colorway: 'monochrome' }, -L / 2 + 0.6, b + 0.05, -0.6);
      add('stair-flight', { construction: 'open', railing: 'none', rise: b, width: 0.9, colorway: 'forest-cabin', outside: true }, L / 2 + 1.35, 0, 0, Q);
      if (o.grounds) { add('fittings', { type: 'campfire', size: 0.75 }, 0.6, 0, 3.4); add('yard-props', { type: 'pots', length: 1.2, seed: 3 }, -1.3, 0, 1.7); }
    },
  },
  houseboat: {
    name: 'Houseboat', summary: 'A timber house on a pontoon, with a roof terrace, tyres for fenders and ducks for neighbours.',
    set: { storeys: count('Storeys', 1, 1, 2, 'Floors.') },
    plan(add, o) {
      const W = 4.6, L = 9.6, H = 2.5, y = 0.47, cw = o.colorway ?? 'nordic-timber', own = o.colorway ? {} : { clad: '#33586a', trim: '#f0ebde', frame: '#f0ebde' }, base = { colorway: cw, ...own, exteriorCladding: 'shiplap', interiorLining: 'shiplap' }, win = { surfaceType: 'window', openingCount: 2, openingScale: 0.62, windowMullionStyle: 'singleDivider', surround: 'casing', sillHeight: 0.85, headHeight: 2.05 };
      add('floating-base', { type: 'pontoon', width: W + 1.5, length: L + 3, colorway: 'forest-cabin' });
      for (let s = 0; s < o.storeys; s++) {
        const l = s ? L * 0.55 : L, to = at(add, 0, y + s * (H + 0.1), s ? -L * 0.225 : 0);
        storey(to, { W, D: l, H, T: 0.16, base, front: [{ surfaceType: 'slidingGlass', openingScale: 0.7, headHeight: 2.1 }], right: many(s ? 2 : 3, win), left: many(s ? 2 : 3, win), back: [{ ...win, openingCount: 1, openingScale: 0.4 }] });
        to('floor-deck', { width: W - 0.3, depth: l - 0.3, colorway: cw }, 0, 0.05);
        if (s) to('roof-pitched', { form: 'barrel', covering: 'standingSeam', width: l, depth: W, pitch: 16, overhang: 0.25, verge: 0.3, gutters: false, rafters: false, gableCladding: 'shiplap', colorway: cw, ...own }, 0, H, 0, Q); else to('roof-pitched', { form: 'flat', covering: 'planted', width: W, depth: l, gutters: false, colorway: cw, ...own }, 0, H);
      }
      add('kitchen-run', { units: 4, colorway: cw }, 0, y + 0.05, -L / 2 + 0.3); add('chimney-hearth', { mode: 'stove', height: 3.1, colorway: 'monochrome' }, 1.6, y + 0.05, 0.6);
      add('stair-flight', { layout: 'ladder', rise: H + 0.2, width: 0.8, colorway: 'monochrome', outside: true }, -W / 2 - 0.05, y, 0.4, Q);
      add('fittings', { type: 'cafeTable' }, 0.9, y, L / 2 + 0.9); add('yard-props', { type: 'pots', length: 1.6, seed: 3 }, -1.5, y, L / 2 + 1);
    },
  },
  'canal-boat': {
    name: 'Canal boat', summary: 'A narrowboat painted with roses and castles, a stove going and flowers on the roof.',
    set: { length: num('Length', 14, 9, 21, 0.5, 'From stem to stern.') },
    plan(add, o) { add('floating-base', { type: 'canalBoat', width: 2.1, length: o.length, name: 'KINGFISHER', colorway: o.colorway ?? 'heritage-brick' }); },
  },
  'apartment-block': {
    name: 'Apartment block', summary: 'Flats round a stair and a lift, each with a balcony, over an entrance hall.',
    set: { storeys: count('Storeys', 5, 3, 8, 'Floors.'), width: num('Width', 16, 12, 20, 1, 'Along the front.'), style: pick('Style', 'brick', ['brick', 'render', 'modern'], 'What its walls are.') },
    plan(add, o) {
      const W = o.width, D = 10, H = 2.9, n = o.storeys, b = 0.25, T = 0.26, k = Math.round(W / 4), look = { brick: ['heritage-brick', 'brick', {}], render: ['coastal', 'stucco', { clad: '#e8dcc6' }], modern: ['monochrome', 'cassette', { clad: '#7d8a90' }] }[o.style], cw = o.colorway ?? look[0], own = o.colorway ? {} : look[2], base = { colorway: cw, ...own, exteriorCladding: look[1], interiorLining: 'plaster', unitScale: 1.4 };
      const french = { surfaceType: 'slidingGlass', openingScale: 0.56, headHeight: 2.25 }, win = { surfaceType: 'window', openingCount: 1, openingScale: 0.42, sillHeight: 0.85, headHeight: 2.25, windowMullionStyle: 'singleDivider' }, mid = k >> 1, front = (s) => Array.from({ length: k }, (_, i) => (i === mid ? (s ? { surfaceType: 'curtainWall', openingScale: 0.5, windowMullionStyle: 'industrial' } : { surfaceType: 'openFrame', openingScale: 0.62, headHeight: 2.5 }) : s ? french : win));
      const top = block(add, { W, D, H, n, y: b, T, base, trim: 'plain', front, back: () => many(k, win), right: () => [win, solid, win], left: () => [win, solid, win], plinth: { finish: 'concrete', steps: false }, floor: { structure: 'slab', colorway: 'heritage-brick' }, stair: false, roof: { form: 'flat', covering: 'membrane', pitch: 3, gutters: false } }), pw = (W - 2 * T) / k;
      for (let s = 1; s < n; s++) for (let i = 0; i < k; i++) if (i !== mid) add('balcony-unit', { type: o.style === 'brick' ? 'steel' : 'cantilever', rail: o.style === 'modern' ? 'glass' : o.style === 'render' ? 'slats' : 'bars', width: pw * 0.8, depth: 1.25, planters: (i * 3 + s * 5) % 4 === 0, seed: i + s, colorway: cw }, (i - (k - 1) / 2) * pw, b + s * H + 0.04, D / 2);
      const dx = (mid - (k - 1) / 2) * pw; add('canopy-awning', { type: 'glass', width: 2.6, projection: 1.3, height: 2.9, colorway: 'monochrome' }, dx, 0, D / 2); add('door-unit', { type: 'french', finish: 'painted', width: 1.8, height: 2.35, number: '', colorway: 'monochrome' }, dx, b, D / 2 - T / 2 - 0.1);
      add('elevator-core', { floors: Math.min(12, n), floorHeight: H, cars: 1, colorway: 'monochrome', outside: true }, dx + 1.2, b, -1.6); for (let s = 0; s < n - 1; s++) add('stair-flight', { layout: 'uShape', rise: H, railing: 'iron', colorway: 'monochrome' }, dx - 1.6, b + s * H + 0.05, 0.6);
      add('fittings', { type: 'hvac', size: 0.9 }, -W / 4, top + 0.32, -1.5); add('fittings', { type: 'solar', length: 5 }, W / 4 - 0.4, top + 0.32, 0.6);
      if (o.grounds) for (const s of [-1, 1]) { add('wall-boundary', { style: 'hedge', width: W / 2 - 2.6, height: 0.9, seed: 5 + s, colorway: 'cottage' }, s * (W / 4 + 1), 0, D / 2 + 3); add('fittings', { type: 'lampPost' }, s * 2.2, 0, D / 2 + 3); }
    },
  },
  camp: {
    name: 'Camp', summary: 'Tents round a fire: ridge tents, yurts, tipis, safari tents, a desert camp or igloos.',
    set: { kind: pick('Camp', 'expedition', ['expedition', 'yurts', 'tipis', 'safari', 'desert', 'igloos', 'bell'], 'Whose camp it is.'), tents: count('Tents', 3, 1, 6, 'How many.') },
    plan(add, o) {
      const [type, w, d, h, cw] = { expedition: ['ridge', 2.6, 3.4, 1.9, 'nordic-timber'], yurts: ['yurt', 5.4, 5.4, 3, 'cottage'], tipis: ['tipi', 4.6, 4.6, 5.4, 'cottage'], safari: ['safari', 4.2, 6, 2.9, 'cottage'], desert: ['desert', 8, 5, 2.4, 'desert-adobe'], igloos: ['igloo', 3.8, 3.8, 2.3, 'coastal'], bell: ['bell', 5, 5, 3.1, 'cottage'] }[o.kind], n = o.tents, R = Math.max(w * 0.9 + 1.4, (n * (Math.max(w, 3.4) + 1)) / 4.4);
      const cloth = ['#d8783a', '#4f7f5c', '#3f6f94', '#d9b24a', '#a8493c', '#e9e2cf'];
      for (let i = 0; i < n; i++) { const a = Math.PI + ((i - (n - 1) / 2) * Math.PI * 1.25) / Math.max(n, 2); add('shelter', { type, width: w, depth: d, height: h, seed: i + 2, colorway: o.colorway ?? cw, ...(o.kind === 'expedition' && !o.colorway ? { fabric: cloth[i % 6] } : {}) }, Math.sin(a) * R, 0, Math.cos(a) * R, a + Math.PI); }
      if (o.kind === 'igloos') { add('fittings', { type: 'crates', length: 1.8, seed: 3 }, 1.4, 0, 1.2); return; }
      add('fittings', { type: 'campfire' }, 0, 0, 0.4);
      if (o.kind === 'expedition' || o.kind === 'safari') { add('fittings', { type: 'crates', length: 1.8, seed: 5 }, R * 0.5, 0, 1.6, 0.4); add('fittings', { type: 'flag', length: 1.6, size: 0.7 }, -R * 0.6, 0, 1.8); add('fittings', { type: 'barrels', length: 1.4 }, -R * 0.4, 0, 2.4); }
      if (o.kind === 'desert') { add('fittings', { type: 'sacks', length: 2 }, R * 0.4, 0, 1.9); add('yard-props', { type: 'pots', length: 1.4 }, -R * 0.4, 0, 1.6); }
      if (o.kind === 'yurts' || o.kind === 'bell') add('fittings', { type: 'logPile', length: 2 }, -R * 0.55, 0, 2, 0.5);
    },
  },
};

const FRONTS = ['brick', 'stone', 'stepped'];
function townhouse(add, i, o) {
  const W = 5.6, D = 8, H = 2.9, b = 0.6, [cw0, cladding, kind] = [['heritage-brick', 'brickFlemish', 'gable'], ['limestone', 'ashlar', 'mansard'], ['coastal', 'stucco', 'stepped']][i], cw = o.colorway ?? cw0;
  const base = { colorway: cw, exteriorCladding: cladding, interiorLining: 'wainscot', unitScale: 1.3 }, rear = [{ surfaceType: 'sashWindow', openingCount: 2, openingScale: 0.4, headHeight: 2.3 }];
  const sash = { surfaceType: 'sashWindow', openingCount: 2, windowMullionStyle: 'georgian', openingShape: i === 1 ? 'roundArch' : 'segmentalArch', surround: 'voussoirs', openingScale: 0.46, sillHeight: 0.75, headHeight: 2.5 };
  const door = { surfaceType: 'entryDoor', doorMaterial: 'painted', doorStyle: 'sixPanel', openingShape: 'roundArch', surround: 'voussoirs', headHeight: 2.65, width: 2 };
  add('foundation-base', { type: 'plinth', finish: i ? 'stucco' : 'ashlar', width: W - 0.12, depth: D, height: b, stepOffset: -1.45, colorway: cw });
  for (let f = 0; f < 3; f++) {
    storey(add, { W, D, H, y: b + f * H, base, trim: f || i !== 2 ? 'plain' : 'quoins', front: f ? [sash] : [door, { ...sash, openingCount: 1, openingScale: 0.5 }], right: [solid], back: rear, left: [solid] });
    add('floor-deck', { width: W - 0.52, depth: D - 0.52, structure: f ? 'joists' : 'none', voidType: f ? 'stair' : 'none', voidX: 1.9, voidZ: -1, colorway: 'heritage-brick' }, 0, b + f * H + 0.05);
    if (f) add('cornice-trim', { profile: 'string', length: W, colorway: cw }, 0, b + f * H - 0.1, D / 2);
  }
  const y = b + 3 * H;
  if (kind === 'gable') {
    add('roof-pitched', { width: W, depth: D, verge: 0, pitch: 36, covering: 'slate', gableCladding: 'brick', colorway: cw }, 0, y);
    add('cornice-trim', { profile: 'dentil', length: W, colorway: cw }, 0, y - 0.45, D / 2);
    add('roof-dormer', { roofPitch: 36, width: 1.5, height: 1.2, colorway: cw }, 0, y + 0.18 + 1.5 * 0.7265, D / 2 - 1.5 + 0.1);
  } else if (kind === 'mansard') {
    add('roof-pitched', { form: 'mansard', covering: 'fishScale', width: W - 0.36, depth: D - 0.3, colorway: cw }, 0, y + 0.05);
    add('cornice-trim', { profile: 'modillion', length: W, scale: 0.8, colorway: cw }, 0, y - 0.45, D / 2);
    add('balcony-unit', { type: 'corbelled', rail: 'iron', width: 3.6, depth: 0.7, colorway: cw }, 0, b + H + 0.02, D / 2 + 0.01);
    for (const x of [-1.2, 1.2]) add('roof-dormer', { form: 'barrel', covering: 'standingSeam', windowShape: 'roundArch', roofPitch: 65, width: 1, height: 1.1, cladding: 'stucco', colorway: cw }, x, y + 0.3, D / 2 + 0.1);
  } else {
    for (const s of [1, -1]) add('wall-gable-end', { profile: 'stepped', width: W, eaveHeight: 0, rise: 3.2, steps: 5, opening: 'roundArch', openingSize: 0.9, edge: 'coping', exteriorCladding: 'stucco', colorway: cw }, 0, y, s * (D / 2 - 0.13), s > 0 ? 0 : Math.PI);
    add('roof-pitched', { width: D - 0.52, depth: W, verge: 0, overhang: 0, pitch: 42, covering: 'pantile', gableInfill: false, gutters: false, colorway: cw }, 0, y, 0, Q);
  }
  add('chimney-hearth', { mode: 'stack', width: 1.3, height: i === 2 ? 3.7 : 2.6, colorway: i === 1 ? 'limestone' : 'heritage-brick' }, W / 2 - 0.35, y + (i === 2 ? 0.1 : 1.2), -1.4, Q); // (a stepped front's roof slopes down to this side)
  if (!o.grounds) return;
  add('railing-run', { style: 'scroll', length: 2.5, height: 1, colorway: 'monochrome' }, 1.45, 0, D / 2 + 1.7);
  add('railing-run', { style: 'scroll', length: 0.9, height: 1, colorway: 'monochrome' }, -2.3, 0, D / 2 + 1.7);
}
