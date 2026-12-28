/*
 * Building plans: whole buildings laid out from the parts in this folder. A plan is a function that calls
 * add(part, params, x, y, z, ry) for every part; building.mjs puts them together. The front faces +Z.
 *
 * `o.interior` asks for the rooms (floors, stairs, kitchen …), `o.grounds` for the fences and hedges round about, and
 * `o.colorway` for another palette than the plan's own.
 *
 * License: MIT.
 */
const Q = Math.PI / 2;

/** the same adder, moved: what is added is placed relative to a point of the plan */
const at = (add, dx, dy = 0, dz = 0) => (part, params, x = 0, y = 0, z = 0, ry = 0) => add(part, params, x + dx, y + dy, z + dz, ry);

/** Four sides of wall panels and the corners between them. W and D are outside sizes; panels without a width share what is left. */
function storey(add, { W, D, H, y = 0, T = 0.26, base = {}, front = [{}], right = [{}], back = [{}], left = [{}], trim = 'cornerBoard' }) {
  for (const [panels, len, other, ry] of [[front, W, D, 0], [right, D, W, Q], [back, W, D, Math.PI], [left, D, W, -Q]]) {
    const run = len - 2 * T, fixed = panels.reduce((s, p) => s + (p.width || 0), 0), share = (run - fixed) / Math.max(1, panels.filter((p) => !p.width).length), off = other / 2 - T / 2;
    let u = -run / 2;
    for (const p of panels) {
      const w = p.width || share, c = u + w / 2;
      u += w;
      add('configurable-wall-envelope', { glowChannel: false, ...base, ...p, width: w, height: H, thickness: T }, c * Math.cos(ry) + off * Math.sin(ry), y, off * Math.cos(ry) - c * Math.sin(ry), ry);
    }
  }
  const { colorway, exteriorCladding, interiorLining, unitScale, clad } = base, cx = W / 2 - T / 2, cz = D / 2 - T / 2;
  for (const [x, z, ry] of [[cx, cz, 0], [cx, -cz, Q], [-cx, -cz, Math.PI], [-cx, cz, -Q]])
    add('wall-corner-junction', { colorway, exteriorCladding, interiorLining, unitScale, ...(clad ? { clad } : {}), leg: 0, height: H, thickness: T, cornerTrim: trim }, x, y, z, ry);
}

const solid = { surfaceType: 'solid' };
const STONE = ['brick', 'stucco', 'ashlar', 'rubble'];
/** what the village house is built like, by the country round it */
export const HOUSE_STYLES = {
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

export const PLANS = {
  house: {
    name: 'House', summary: 'A house of any size: one to three storeys in brick, stone, timber, render or adobe, under a roof to match.',
    plan(add, o) {
      const st = HOUSE_STYLES[o.style] ?? HOUSE_STYLES.brick, W = o.width, D = o.depth, n = o.storeys, H = 2.7, b = 0.3, T = 0.26, cw = o.colorway ?? st.colorway;
      const base = { colorway: cw, exteriorCladding: st.cladding, interiorLining: 'plaster', unitScale: 1.25, ...(st.clad ? { clad: st.clad } : {}) }, trim = st.trim ?? (STONE.includes(st.cladding) || st.cladding.startsWith('brick') ? 'plain' : 'cornerBoard');
      const win = { surfaceType: st.cladding === 'brickFlemish' || st.cladding === 'clapboard' ? 'sashWindow' : 'window', windowMullionStyle: o.style === 'modern' ? 'frameless' : 'cross', openingScale: o.style === 'adobe' ? 0.32 : 0.42, sillHeight: 0.9, headHeight: 2.15, ...(st.cladding === 'stucco' || o.style === 'modern' || o.style === 'adobe' ? {} : { surround: 'casing' }) };
      const door = { surfaceType: 'entryDoor', doorMaterial: st.white ? 'painted' : 'wood', doorStyle: o.style === 'brick' ? 'sixPanel' : o.style === 'modern' ? 'flush' : 'plank', surround: 'casing', headHeight: 2.15, width: 1.7 };
      const side = Math.max(1, Math.round((D - 1) / 3.2)), wide = Math.max(1, Math.round((W - 2.4) / 3)), many = (k) => Array.from({ length: k }, () => win);
      add('foundation-base', { type: 'plinth', finish: STONE.includes(st.cladding) ? st.cladding : 'rubble', width: W, depth: D, height: b, colorway: cw });
      for (let s = 0; s < n; s++) {
        const y = b + s * H, left = Math.floor(wide / 2);
        storey(add, { W, D, H, y, T, base, trim, front: s ? many(Math.max(2, wide)) : [...many(left), door, ...many(Math.max(1, wide - left))], right: many(side), back: many(Math.max(2, wide)), left: s || side > 1 ? many(side) : [solid] });
        const steps = Math.round(H / 0.175), run = 0.26 * (steps - 1), sx = W / 2 - T - 0.62, z0 = D / 2 - T - 0.35;
        add('floor-deck', { structure: s ? 'joists' : 'none', width: W - 2 * T, depth: D - 2 * T, colorway: cw, ...(s ? { voidType: 'stair', voidX: sx, voidZ: z0 - run + 1.45, voidWidth: 1.12, voidDepth: 2.9 } : {}) }, 0, y + 0.05);
        if (s < n - 1) add('stair-flight', { rise: H, railing: 'spindles', colorway: cw }, sx, y + 0.05, z0);
      }
      const y = b + n * H, across = D > W, ch = o.style !== 'modern' && o.style !== 'adobe';
      add('roof-pitched', { form: st.roof, covering: st.covering, width: across ? D : W, depth: across ? W : D, pitch: st.pitch, gableCladding: st.gable ?? st.cladding, gutters: n > 1, rafters: false, unitScale: 1.25, colorway: cw, ...(st.clad ? { clad: st.clad } : {}) }, 0, y, 0, across ? Q : 0);
      if (o.porch) add('porch-veranda', { width: Math.min(W, 5), depth: 1.8, bays: 2, deckHeight: b, height: 2.25, roofForm: 'shed', columns: 'square', colorway: cw }, 0, 0, D / 2 + 0.03);
      if (ch) add('chimney-hearth', { mode: 'stack', finish: STONE.includes(st.cladding) ? st.cladding : 'brick', width: 0.95, height: 1.7, colorway: st.cladding === 'stucco' ? 'cottage' : cw === 'nordic-timber' || cw === 'coastal' ? 'heritage-brick' : cw }, across ? 0 : W / 2 - 1.1, y + (st.roof === 'hip' ? 0.5 : 0.72) * Math.tan((st.pitch * Math.PI) / 180) * (Math.min(W, D) / 2), across ? D / 2 - 1.1 : 0, across ? 0 : Q);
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
  farmhouse: {
    name: 'Farmhouse', summary: 'Two clapboard storeys with a full-width porch, a staircase, kitchen, bathroom and hearth.',
    plan(add, o) {
      const W = 9, D = 7, H = 2.8, b = 0.45, cw = o.colorway ?? 'coastal', ins = 0.52, clad = o.colorway ? undefined : '#f0efe6', own = clad ? { clad } : {}, brick = 'heritage-brick';
      const base = { colorway: cw, ...own, exteriorCladding: 'clapboard', interiorLining: 'beadboard' }, sash = { surfaceType: 'sashWindow', windowMullionStyle: 'cross', surround: 'casing', openingScale: 0.42, sillHeight: 0.85, headHeight: 2.35 };
      const door = { surfaceType: 'entryDoor', doorMaterial: 'painted', doorStyle: 'halfLight', surround: 'casing', headHeight: 2.2, width: 2 };
      add('foundation-base', { type: 'crawl', finish: 'brick', width: W, depth: D, height: b, steps: false, colorway: brick });
      add('floor-deck', { structure: 'none', width: W - ins, depth: D - ins, colorway: brick }, 0, b + 0.05);
      storey(add, { W, D, H, y: b, base, front: [sash, door, sash], right: [sash, sash], back: [sash, door, sash], left: [solid, sash] });
      storey(add, { W, D, H: 2.5, y: b + H, base, front: [sash, sash, sash], right: [sash, sash], back: [sash, sash, sash], left: [solid, sash] });
      const run = 0.26 * (Math.round(H / 0.175) - 1), z0 = 2.4;
      add('stair-flight', { rise: H, railing: 'spindles', colorway: brick }, 1.15, b + 0.05, z0);
      add('floor-deck', { width: W - ins, depth: D - ins, voidType: 'stair', voidX: 1.15, voidZ: z0 - run + 1.45, voidWidth: 1.12, voidDepth: 2.9, colorway: brick }, 0, b + H + 0.05);
      add('kitchen-run', { units: 4, colorway: cw }, 2.55, b + 0.05, -D / 2 + 0.3);
      add('bathroom-suite', { fixtures: 'suite', colorway: cw }, -2.1, b + H + 0.05, -D / 2 + 0.34);
      add('roof-pitched', { form: 'gable', covering: 'standingSeam', width: W, depth: D, pitch: 38, gableCladding: 'fishScale', ...own, colorway: cw }, 0, b + H + 2.5);
      add('chimney-hearth', { width: 1.8, height: 9.4, stackBase: 2.6, colorway: brick }, -W / 2 + 0.26 + 0.34, b, 1.6, Q);
      add('porch-veranda', { width: W, depth: 2.2, bays: 5, deckHeight: b, height: 2.35, swing: true, colorway: cw, ...own }, 0, 0, D / 2 + 0.03);
      if (o.grounds) add('wall-boundary', { style: 'ranch', width: 14, height: 1.2, bay: 2, colorway: cw, clad: '#f4f3ec', beam: '#f4f3ec' }, 0, 0, D / 2 + 5);
    },
  },
  barn: {
    name: 'Barn', summary: 'A timber barn under a gambrel roof, with sliding doors wide enough for a hay cart and a loft door above.',
    plan(add, o) {
      const W = 9, L = 13, H = 3.4, T = 0.26, cw = o.colorway ?? 'nordic-timber', red = o.colorway ? {} : { clad: '#8f3527' }, base = { colorway: cw, ...red, exteriorCladding: 'verticalWood', interiorLining: 'plywood', glowChannel: false, baseboard: false };
      const pane = { surfaceType: 'window', windowMullionStyle: 'cross', surround: 'casing', openingScale: 0.24, sillHeight: 1.3, headHeight: 2.2 }, gable = { ...base, profile: 'gambrel', width: W, eaveHeight: H, rise: 3.9, thickness: T, edge: 'bargeboard' };
      add('floor-deck', { finish: 'concrete', structure: 'none', width: W - 0.2, depth: L - 0.2, colorway: 'cottage' }, 0, 0.06);
      add('wall-gable-end', { ...gable, opening: 'loftDoor', openingSize: 1.5, groundOpening: 'barnDoors' }, 0, 0, L / 2 - T / 2);
      add('wall-gable-end', { ...gable, opening: 'rect', openingSize: 1, groundOpening: 'none' }, 0, 0, -L / 2 + T / 2, Math.PI);
      for (const s of [1, -1]) for (const k of [-1, 0, 1]) add('configurable-wall-envelope', { ...base, ...(k ? pane : solid), width: (L - 2 * T) / 3, height: H, thickness: T }, s * (W / 2 - T / 2), 0, (k * (L - 2 * T)) / 3, s * Q);
      add('roof-pitched', { form: 'gambrel', covering: 'corrugated', width: L, depth: W, pitch: 41, gableInfill: false, gutters: false, colorway: cw, roof: '#7d8486' }, 0, H, 0, Q);
    },
  },
  shed: {
    name: 'Shed', summary: 'A small timber shed with a lean-to roof.',
    plan(add, o) {
      const cw = o.colorway ?? 'forest-cabin', base = { colorway: cw, exteriorCladding: 'shiplap', interiorLining: 'plywood', baseboard: false };
      storey(add, { W: 3, D: 2.4, H: 2.4, y: 0.12, T: 0.16, base, front: [{ surfaceType: 'entryDoor', doorStyle: 'braced', headHeight: 2, width: 1.3 }, solid], right: [solid], back: [solid], left: [{ surfaceType: 'window', openingScale: 0.4, sillHeight: 1.1, headHeight: 1.9 }] });
      add('foundation-base', { type: 'plinth', finish: 'concrete', width: 3.1, depth: 2.5, height: 0.12, colorway: cw });
      add('roof-pitched', { form: 'shed', covering: 'corrugated', width: 3, depth: 2.4, pitch: 14, overhang: 0.25, gableCladding: 'shiplap', gutters: false, colorway: cw }, 0, 2.52);
    },
  },
  hut: {
    name: 'Round hut', summary: 'A round earth hut under a cone of thatch, as built across much of Africa.',
    plan(add, o) {
      const cw = o.colorway ?? 'desert-adobe', R = 2.2;
      add('wall-curved', { plan: 'drum', radius: R, height: 2.2, thickness: 0.28, exteriorCladding: 'adobe', interiorLining: 'stucco', openings: 5, openingWidth: 0.4, sill: 1.1, head: 1.6, infill: 'open', door: true, smoothness: 0.35, colorway: cw });
      add('roof-dome-spire', { type: 'cone', radius: R + 0.75, drum: 0, stretch: 0.78, sides: 24, finial: false, colorway: 'cottage', roof: '#b0945c' }, 0, 1.98);
      add('floor-deck', { finish: 'concrete', structure: 'none', width: 2.9, depth: 2.9, colorway: cw }, 0, 0.03);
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
  townhouse: {
    name: 'Townhouse', summary: 'A narrow three-storey townhouse: brick with a dormer, stone with a mansard roof, or crow-stepped.',
    plan(add, o) { townhouse(add, o.look === 'stone' ? 1 : o.look === 'stepped' ? 2 : 0, o); },
  },
  terrace: {
    name: 'Terraced row', summary: 'Three narrow townhouses built from the same panels in three palettes: pitched with a dormer, mansard and crow-stepped.',
    plan(add, o) { for (let i = 0; i < 3; i++) townhouse(at(add, (i - 1) * 5.6), i, o); },
  },
  shop: {
    name: 'Shop', summary: 'A shop with flats above. The sign can say anything.',
    plan(add, o) { const i = Math.max(0, SHOPS.findIndex((s) => s[1] === o.shop)); shop(add, i, { ...o, sign: o.sign || SHOPS[i][0] }); },
  },
  'high-street': {
    name: 'High street', summary: 'Four shops with flats above, ending in a domed corner turret.',
    plan(add, o) {
      let x = -12;
      SHOPS.forEach((s, i) => { shop(at(add, x + s[4] / 2), i, { ...o, colorway: undefined, sign: s[0] }); x += s[4]; });
      const R = 1.7, tx = x + R - 0.35, tz = 7.5 / 2 - 1.2;
      for (const [y, h, door] of [[0, 3.8, true], [3.8, 3, false], [6.8, 3, false]]) add('wall-curved', { plan: 'drum', radius: R, height: h, openings: 7, openingWidth: 0.85, sill: door ? 0.6 : 0.8, head: door ? 3 : 2.4, openingShape: 'roundArch', exteriorCladding: 'ashlar', door, cap: 'coping', colorway: 'limestone' }, tx, y, tz);
      add('roof-dome-spire', { type: 'dome', radius: R + 0.15, drum: 0.9, sides: 10, colorway: 'limestone', roof: '#5f8f86' }, tx, 9.88, tz);
    },
  },
  chapel: {
    name: 'Chapel', summary: 'A pointed west front, lancet nave, hammerbeam roof, round apse and a bell tower with a broach spire.',
    plan(add, o) {
      const W = 7, L = 13, H = 4.4, T = 0.4, rise = 4.4, cw = o.colorway ?? 'limestone', st = { exteriorCladding: 'ashlar', interiorLining: 'stucco', colorway: cw, glowChannel: false, unitScale: 1.2 }, pitch = Math.round((Math.atan(rise / (W / 2)) * 180) / Math.PI);
      add('floor-deck', { finish: 'checker', structure: 'none', width: W - 0.2, depth: L - 0.2, colorway: cw }, 0, 0.04);
      for (const s of [1, -1]) add('configurable-wall-envelope', { ...st, surfaceType: 'window', openingShape: 'pointedArch', openingCount: 5, openingScale: 0.34, windowMullionStyle: 'diamond', surround: 'voussoirs', sillHeight: 1.1, headHeight: 3.7, width: L - 2 * T, height: H, thickness: T }, s * (W / 2 - T / 2), 0, 0, s * Q);
      const gable = { profile: 'steepGable', width: W, eaveHeight: H, rise, thickness: T, exteriorCladding: 'ashlar', interiorLining: 'stucco', edge: 'coping', unitScale: 1.2, colorway: cw };
      add('wall-gable-end', { ...gable, opening: 'pointedArch', openingSize: 2.1, groundOpening: 'archDoor', windowMullionStyle: 'diamond', finial: true }, 0, 0, L / 2 - T / 2);
      add('wall-gable-end', { ...gable, opening: 'none', groundOpening: 'archway' }, 0, 0, -L / 2 + T / 2, Math.PI);
      add('roof-pitched', { width: L - 0.9, depth: W, pitch, verge: 0, overhang: 0.35, covering: 'slate', gableInfill: false, rafters: false, colorway: cw }, 0, H, 0, Q);
      add('roof-truss', { type: 'hammerbeam', span: W - 1, rise: rise - 0.75, count: 5, spacing: 2.4, purlins: false, colorway: 'cottage' }, 0, H);
      add('wall-curved', { plan: 'arc', sweep: 180, radius: 2.4, height: 3.6, thickness: 0.36, openings: 3, openingShape: 'pointedArch', openingWidth: 0.7, sill: 1, head: 2.9, exteriorCladding: 'ashlar', windowMullionStyle: 'diamond', cap: 'coping', colorway: cw }, 0, 0, -L / 2 - 2.35, Math.PI);
      add('roof-dome-spire', { type: 'cone', radius: 2.35, drum: 0, stretch: 0.55, finial: false, half: true, colorway: cw }, 0, 3.68, -L / 2);
      // the bell tower stands beside the nave
      const tower = at(add, W / 2 + 1.7, 0, L / 2 - 2.6), S = 3.4, slit = { surfaceType: 'window', openingShape: 'pointedArch', openingScale: 0.18, sillHeight: 1.6, headHeight: 3, windowMullionStyle: 'diamond' }, bell = { surfaceType: 'openFrame', openingShape: 'pointedArch', openingScale: 0.42, headHeight: 2.9 };
      storey(tower, { W: S, D: S, H: 4.4, T, base: st, trim: 'quoins', front: [slit], right: [slit], back: [slit], left: [solid] });
      storey(tower, { W: S, D: S, H: 3.4, y: 4.4, T, base: st, trim: 'quoins', front: [slit], right: [slit], back: [slit], left: [solid] });
      storey(tower, { W: S, D: S, H: 3.4, y: 7.8, T, base: st, trim: 'quoins', front: [bell], right: [bell], back: [bell], left: [bell] });
      tower('roof-dome-spire', { type: 'spire', radius: S / 2, drum: 0, colorway: cw }, 0, 11.35);
      if (o.grounds) add('wall-boundary', { style: 'dryStone', width: 20, height: 1, gate: 'driveway', colorway: 'cottage' }, 0, 0, L / 2 + 5);
    },
  },
  castle: {
    name: 'Castle', summary: 'A gatehouse with a working portcullis, four drum towers, walkable ramparts and a timber-roofed great hall.',
    plan(add, o) {
      const X = 11, Z = 9, cw = o.colorway ?? 'limestone', wall = { cladding: 'ashlar', height: 4.6, colorway: cw };
      add('wall-battlement', { ...wall, gate: 'portcullis', width: 7, height: 6, machicolation: true, thickness: 1.8 }, 0, 0, Z);
      for (const s of [-1, 1]) {
        add('wall-battlement', { ...wall, width: 6, seed: s + 3 }, s * 6.45, 0, Z);
        add('wall-battlement', { ...wall, width: 15, seed: s + 9 }, s * X, 0, 0, s * Q);
      }
      add('wall-battlement', { ...wall, width: 16, seed: 21 }, -1.5, 0, -Z, Math.PI);
      [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([sx, sz], i) => {
        const h = i % 2 ? 8 : 7, r = 2.4;
        add('wall-curved', { plan: 'drum', radius: r, height: h, thickness: 0.5, exteriorCladding: 'ashlar', interiorLining: 'stucco', openings: 6, openingWidth: 0.22, sill: h - 2.6, head: h - 1.3, infill: 'open', door: true, cap: 'battlement', smoothness: 0.4, unitScale: 1.3, colorway: cw }, sx * X, 0, sz * Z, sx > 0 ? (sz > 0 ? -Q * 1.5 : -Q * 0.5) : sz > 0 ? Q * 1.5 : Q * 0.5);
        if (i) add('roof-dome-spire', { type: 'cone', radius: r - 0.45, drum: 0, stretch: 1.15, colorway: 'heritage-brick' }, sx * X, h + 0.35, sz * Z);
      });
      // the great hall in the yard
      const hall = at(add, -2.5, 0, -3.6), W = 6.5, L = 11, H = 3.6, T = 0.4, lancet = { surfaceType: 'window', openingShape: 'pointedArch', openingCount: 4, openingScale: 0.3, windowMullionStyle: 'diamond', surround: 'voussoirs', sillHeight: 1.2, headHeight: 3.1 };
      hall('floor-deck', { finish: 'flagstone', structure: 'none', width: L - 0.1, depth: W - 0.1, colorway: cw }, 0, 0.03);
      for (const s of [1, -1]) {
        hall('configurable-wall-envelope', { ...lancet, width: L - 2 * T, height: H, thickness: T, exteriorCladding: 'ashlar', interiorLining: 'stucco', glowChannel: false, colorway: cw }, 0, 0, s * (W / 2 - T / 2), s > 0 ? 0 : Math.PI);
        hall('wall-gable-end', { profile: 'gable', width: W, eaveHeight: H, rise: 3.35, thickness: T, opening: 'pointedArch', openingSize: 1.3, groundOpening: s > 0 ? 'archDoor' : 'none', exteriorCladding: 'ashlar', edge: 'coping', windowMullionStyle: 'diamond', colorway: cw }, s * (L / 2 - T / 2), 0, 0, s * Q);
      }
      hall('roof-pitched', { width: L - 0.8, depth: W, verge: 0, overhang: 0.3, pitch: 45, covering: 'slate', gableInfill: false, rafters: false, gutters: false, colorway: cw }, 0, H);
      hall('roof-truss', { type: 'hammerbeam', span: W - 0.9, rise: 2.75, count: 4, spacing: 2.6, purlins: false, colorway: 'cottage' }, 0, H, 0, Q);
      add('wall-arcade', { width: 9, bays: 4, height: 3.6, springHeight: 1.9, column: 'round', cladding: 'ashlar', colorway: cw }, 7.6, 0, 0, -Q);
      add('stair-flight', { construction: 'stone', railing: 'none', rise: 4.6, width: 1.4, colorway: cw, outside: true }, -9.4, 0, 6.0);
    },
  },
  watchtower: {
    name: 'Watchtower', summary: 'A round stone tower with a battlemented top, from the days of beacon fires.',
    plan(add, o) {
      const cw = o.colorway ?? 'limestone', R = 2.5;
      for (const [y, h, top] of [[0, 4, false], [4, 5, true]]) add('wall-curved', { plan: 'drum', radius: R, height: h, thickness: 0.55, exteriorCladding: 'rubble', interiorLining: 'stucco', openings: 5, openingWidth: 0.26, sill: h - 2.4, head: h - 1.2, infill: 'open', door: !y, cap: top ? 'battlement' : 'none', smoothness: 0.4, unitScale: 1.4, seed: 3 + y, colorway: cw }, 0, y);
      add('floor-deck', { finish: 'boards', width: 3.4, depth: 3.4, colorway: 'cottage' }, 0, 8.55);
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
  office: {
    name: 'Office block', summary: 'Five storeys of finned curtain wall around a twin lift core, with fitted floors, a glazed lobby and a revolving door.',
    plan(add, o) {
      const W = 15, D = 10, FH = 3.6, n = 5, L = 4.2, cw = 'monochrome', warm = o.colorway ?? 'nordic-timber', f = { floorHeight: FH, floors: n, slabs: false, colorway: warm, metal: '#6d7376', frame: '#3b4043' };
      add('floor-deck', { finish: 'terrazzo', structure: 'slab', width: W + 4, depth: D + 5, colorway: cw, outside: true }, 0, 0.1, 0.8);
      for (const s of [1, -1]) {
        add('wall-facade-grid', { ...f, system: 'fins', width: W, bays: 8 }, 0, L, s * (D / 2), s > 0 ? 0 : Math.PI);
        add('wall-facade-grid', { ...f, system: 'briseSoleil', width: D - 0.3, bays: 5 }, s * (W / 2 - 0.1), L, 0, s * Q);
      }
      for (let i = 0; i <= n; i++) add('floor-deck', { finish: i === n ? 'concrete' : i % 2 ? 'carpet' : 'boards', structure: 'slab', width: W - 0.35, depth: D - 0.35, voidType: i === n ? 'none' : 'stair', voidX: 0, voidZ: -2.6, voidWidth: 4.1, voidDepth: 2.1, colorway: i % 2 ? 'coastal' : 'nordic-timber', outside: true }, 0, L + i * FH);
      add('elevator-core', { cars: 2, floors: n + 1, floorHeight: (L - 0.1 + FH * n) / (n + 1), colorway: cw, outside: true }, 0, 0.1, -2.6);
      for (const z of [D / 2 - 0.9, -D / 2 + 0.7]) add('column-post', { order: 'mushroom', height: L - 0.33, diameter: 0.5, count: 4, spacing: 4.4, colorway: cw }, 0, 0.1, z);
      const lob = { style: 'officeGlass', height: 4, hasDoor: false, colorway: cw, outside: true };
      for (const s of [-1, 1]) { add('wall-partition', { ...lob, width: 5.2 }, s * 4, 0.1, D / 2 - 2.1); add('wall-partition', { ...lob, width: 7 }, s * 6.6, 0.1, -0.6, Q); }
      add('door-unit', { type: 'revolving', width: 2.6, height: 2.6, number: '', colorway: cw }, 0, 0.1, D / 2 - 2.1);
      add('canopy-awning', { type: 'glass', width: 5, projection: 2, height: 3.1, colorway: cw }, 0, 0.1, D / 2 - 0.1);
      for (let i = 0; i < n; i++) {
        add('wall-partition', { style: 'cubicle', width: 5, height: 1.3, colorway: i % 2 ? 'coastal' : 'nordic-timber' }, 4.2, L + i * FH, 1.6);
        if (i % 2 === 0) add('wall-partition', { style: 'crittall', width: 5, colorway: cw }, -4.4, L + i * FH, 0.6);
      }
    },
  },
  warehouse: {
    name: 'Warehouse', summary: 'Industrial bays under a sawtooth roof, with vehicle doors, a glazed front, an office mezzanine and yard fencing.',
    plan(add, o) {
      const n = 3, bw = 6, W = n * bw, D = 12, H = 5.5, cw = o.colorway ?? 'industrial-loft', grey = o.colorway ? {} : { clad: '#8f999d' }, c = { colorway: cw, ...grey, height: H, cladding: 'corrugated' };
      add('floor-deck', { finish: 'concrete', structure: 'slab', width: W + 1.2, depth: D + 1.2, colorway: 'monochrome', outside: true }, 0, 0.02);
      ['glazed', 'sectionalDoor', 'personnel'].forEach((opening, i) => add('wall-industrial-bay', { ...c, opening, width: bw, signText: `0${i + 1}` }, (i - 1) * bw, 0, D / 2));
      ['none', 'none', 'strips'].forEach((opening, i) => add('wall-industrial-bay', { ...c, opening, width: bw, signText: 'B' }, (1 - i) * bw, 0, -D / 2, Math.PI));
      for (const s of [-1, 1]) for (const k of [-1, 1]) add('wall-industrial-bay', { ...c, opening: s > 0 && k > 0 ? 'sectionalDoor' : 'none', width: D / 2, signText: '05' }, s * (W / 2), 0, (k * D) / 4, s * Q);
      add('roof-pitched', { form: 'sawtooth', covering: 'corrugated', width: W + 0.1, depth: D, colorway: cw, ...grey, overhang: 0 }, 0, H + 0.12);
      add('roof-truss', { type: 'warren', material: 'steel', span: D - 0.6, rise: 0.8, count: n + 1, spacing: bw - 0.15, purlins: false, colorway: cw }, 0, H - 0.75, 0, Q);
      add('floor-deck', { finish: 'boards', structure: 'steelDeck', width: bw - 0.6, depth: 4.4, colorway: cw }, -bw + 0.1, 2.9, -D / 2 + 2.6);
      for (const x of [-8.4, -3.4]) add('wall-partition', { style: 'cubby', width: 1.2, height: 2.3, colorway: cw }, x, 0.02, -2.6, Q);
      add('wall-partition', { style: 'officeGlass', width: 5.2, height: 2.3, colorway: cw }, -bw + 0.1, 2.9, -D / 2 + 4.6);
      add('stair-flight', { rise: 2.88, construction: 'steel', railing: 'cable', width: 0.95, colorway: cw }, -2.55, 0.02, -D / 2 + 7.4);
      if (o.grounds) add('wall-boundary', { style: 'mesh', height: 2.2, width: 20, gate: 'driveway', colorway: cw }, 0, 0, D / 2 + 6);
    },
  },
};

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
  add('chimney-hearth', { mode: 'stack', width: 1.3, height: 2.6, colorway: i === 1 ? 'limestone' : 'heritage-brick' }, W / 2 - 0.35, y + 1.2, -1.4, Q);
  if (!o.grounds) return;
  add('railing-run', { style: 'scroll', length: 2.5, height: 1, colorway: 'monochrome' }, 1.45, 0, D / 2 + 1.7);
  add('railing-run', { style: 'scroll', length: 0.9, height: 1, colorway: 'monochrome' }, -2.3, 0, D / 2 + 1.7);
}

/** sign, front, palette, cladding, width (m), floors above */
export const SHOPS = [['GREENGROCER', 'market', 'coastal', 'shiplap', 6, 2], ['BOOKS', 'victorian', 'heritage-brick', 'brickFlemish', 5.5, 2], ['CAFE', 'cafe', 'cottage', 'stucco', 5.5, 1], ['STUDIO 9', 'modern', 'monochrome', 'cassette', 6, 2]];
function shop(add, i, o) {
  const [, style, cw0, cladding, W, floors] = SHOPS[i], cw = o.colorway ?? cw0, D = 7.5, G = 3.8, H = 3, T = 0.26, base = { colorway: cw, exteriorCladding: cladding, unitScale: 1.3 };
  add('floor-deck', { finish: ['squareTile', 'boards', 'checker', 'concrete'][i], structure: 'none', width: W - 0.05, depth: D - 0.1, colorway: cw, outside: true }, 0, 0.03);
  add('wall-shopfront', { style, signText: o.sign, width: W, height: G, awning: i === 0 || i === 2, smallPanes: i === 1, colorway: cw }, 0, 0, D / 2 - 0.13);
  for (const s of [-1, 1]) add('configurable-wall-envelope', { ...base, ...solid, glowChannel: false, width: D - 2 * T, height: G, thickness: T }, s * (W / 2 - T / 2), 0, 0, s * Q);
  add('configurable-wall-envelope', { ...base, surfaceType: 'doorAndWindow', width: W, height: G, thickness: T }, 0, 0, -D / 2 + T / 2, Math.PI);
  add('wall-partition', { style: ['cubby', 'bookcase', 'slats', 'crittall'][i], width: W - 1.6, height: 2.4, colorway: cw, outside: true }, 0, 0.03, -1.6);
  for (let f = 0; f < floors; f++) {
    const y = G + f * H;
    add('floor-deck', { width: W - 0.52, depth: D - 0.52, colorway: cw }, 0, y + 0.05);
    const front = i === 3 ? { surfaceType: 'ribbonWindow', openingScale: 0.9, sillHeight: 0.8, headHeight: 2.6 } : { surfaceType: 'sashWindow', openingCount: 3, openingScale: 0.5, windowMullionStyle: i === 1 ? 'georgian' : 'cross', surround: i === 1 ? 'voussoirs' : 'casing', headHeight: 2.45, sillHeight: 0.7 };
    storey(add, { W, D, H, y, base, trim: i === 1 ? 'quoins' : 'plain', front: [front], right: [solid], back: [{ surfaceType: 'window', openingCount: 2, openingScale: 0.4 }], left: [solid] });
  }
  const y = G + floors * H;
  if (i === 1) {
    add('cornice-trim', { profile: 'parapet', length: W, colorway: 'limestone' }, 0, y, D / 2 - 0.05);
    add('roof-pitched', { form: 'flat', width: W, depth: D - 0.6, gutters: false, colorway: cw }, 0, y, -0.3);
  } else if (i === 3) add('roof-pitched', { form: 'flat', width: W, depth: D, skylights: 2, colorway: cw }, 0, y);
  else {
    add('roof-pitched', { width: W, depth: D, verge: 0, pitch: i ? 40 : 30, covering: i ? 'pantile' : 'slate', gableCladding: cladding, colorway: cw, skylights: i ? 2 : 0 }, 0, y);
    add('cornice-trim', { profile: i ? 'bracketed' : 'dentil', length: W, scale: 0.7, colorway: cw }, 0, y - 0.55, D / 2);
  }
}
