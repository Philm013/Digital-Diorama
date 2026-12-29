/*
 * The farm: the house, barns and stables, places for growing and for storing, mills of wind and water, and shelters out in
 * the fields.
 *
 * License: MIT.
 */
import { along, at, block, corners, count, flag, hall, many, num, pick, Q, sides, solid, stack, storey, tan, tower, yard } from './shared.mjs';

const TIN = { covering: 'corrugated', roof: '#7d8486' };
const slats = { surfaceType: 'window', windowMullionStyle: 'cross', surround: 'casing', openingScale: 0.24, sillHeight: 1.3, headHeight: 2.2 };
/** a ranch fence round a paddock of W by D, open where `gate` says (a side's index) */
const paddock = (add, W, D, cw, gate = -1, style = 'ranch') => sides(W, D, (x, z, ry, len, i) => add('wall-boundary', { style, width: Math.min(20, len), height: 1.2, bay: 2, colorway: cw, ...(i === gate ? { gate: 'driveway' } : {}) }, x, 0, z, ry));

export const FARM = {
  farmhouse: {
    name: 'Farmhouse', summary: 'Two storeys with a full-width porch and a swing seat, a lower kitchen wing behind, and a hearth in the end wall.',
    set: { walls: pick('Walls', 'clapboard', ['clapboard', 'brick', 'rubble', 'stucco'], 'What it is built of.'), wing: flag('Kitchen wing', true, 'A lower wing at the back.') },
    plan(add, o) {
      const W = 9, D = 7, H = 2.8, b = 0.45, wood = o.walls === 'clapboard', cw = o.colorway ?? { clapboard: 'coastal', brick: 'heritage-brick', rubble: 'limestone', stucco: 'cottage' }[o.walls], own = o.colorway || !wood ? {} : { clad: '#f0efe6' }, brick = 'heritage-brick', cover = wood ? 'standingSeam' : 'slate';
      const base = { colorway: cw, ...own, exteriorCladding: o.walls === 'brick' ? 'brickFlemish' : o.walls, interiorLining: 'beadboard' }, sash = { surfaceType: 'sashWindow', windowMullionStyle: 'cross', surround: 'casing', openingScale: 0.42, sillHeight: 0.85, headHeight: 2.35 }, door = { surfaceType: 'entryDoor', doorMaterial: 'painted', doorStyle: 'halfLight', surround: 'casing', headHeight: 2.2, width: 2 };
      const top = block(add, { W, D, H, n: 2, y: b, base, trim: wood ? 'cornerBoard' : 'quoins', front: (s) => (s ? many(3, sash) : [sash, door, sash]), right: () => [sash, sash], left: () => [solid, sash], back: (s) => (s ? many(3, sash) : [sash, sash, { ...sash, surfaceType: 'entryDoor', doorStyle: 'halfLight', headHeight: 2.1, width: 1.8 }]), plinth: { type: 'crawl', finish: 'brick', steps: false, colorway: brick }, floor: { colorway: brick }, roof: { covering: cover, pitch: 38, gableCladding: wood ? 'fishScale' : base.exteriorCladding } });
      add('kitchen-run', { units: 4, colorway: cw }, -1.2, b + 0.05, -D / 2 + 0.3); add('bathroom-suite', { fixtures: 'suite', colorway: cw }, -2.1, b + H + 0.05, -D / 2 + 0.34);
      add('chimney-hearth', { width: 1.8, height: top - b + tan(38) * 2 + 1.1, stackBase: 2.6, finish: wood || o.walls === 'brick' ? 'brickEnglish' : 'rubble', colorway: wood ? brick : cw }, -W / 2 + 0.6, b, 1.6, Q);
      if (o.wing) { const w = { W: 4.8, D: 4.6, H: 2.6, n: 1, y: b }; block(at(add, -1.6, 0, -D / 2 - w.D / 2 + 0.02), { ...w, base, front: null, back: [sash, door], right: () => [sash], left: () => [sash], plinth: { type: 'crawl', finish: 'brick', steps: false, colorway: brick }, floor: { colorway: brick }, roof: { covering: cover, pitch: 34, gableCladding: wood ? 'fishScale' : base.exteriorCladding }, ridge: 'z' }); }
      add('porch-veranda', { width: W, depth: 2.2, bays: 5, deckHeight: b, height: 2.35, swing: true, colorway: wood ? cw : 'cottage', ...own }, 0, 0, D / 2 + 0.03);
      if (o.grounds) { add('wall-boundary', { style: 'ranch', width: 14, height: 1.2, bay: 2, gate: 'pedestrian', colorway: 'coastal', clad: '#f4f3ec', beam: '#f4f3ec' }, 0, 0, D / 2 + 5); for (const s of [-1, 1]) add('fittings', { type: 'flowerBed', length: 3, seed: 5 + s }, s * 3, 0, D / 2 + 2.95); }
    },
  },
  barn: {
    name: 'Barn', summary: 'A great timber barn under a gambrel roof, with sliding doors wide enough for a hay cart, a loft door above and a vent on the ridge.',
    set: { length: num('Length', 13, 8, 24, 1, 'From end to end.'), leanTo: flag('Lean-to', true, 'An open lean-to along one side for carts and cattle.') },
    plan(add, o) {
      const W = 9, L = o.length, H = 3.4, cw = o.colorway ?? 'nordic-timber', red = o.colorway ? {} : { clad: '#8f3527' }, base = { colorway: cw, ...red, exteriorCladding: 'verticalWood', interiorLining: 'plywood', glowChannel: false, baseboard: false }, n = Math.max(3, Math.round(L / 3.4)), wall = Array.from({ length: n }, (_, i) => (i % 2 ? solid : slats));
      add('foundation-base', { type: 'slab', finish: 'rubble', width: W + 0.1, depth: L + 0.1, height: 0.16, steps: false, colorway: 'cottage' });
      const top = hall(add, { W, L, H, y: 0.1, T: 0.26, profile: 'gambrel', base, side: wall, front: { opening: 'loftDoor', openingSize: 1.5, groundOpening: 'barnDoors' }, back: { opening: 'rect', openingSize: 1 }, floor: { finish: 'concrete', colorway: 'cottage' }, roof: { ...TIN, pitch: 41, ...(o.colorway ? { roof: undefined } : {}) } });
      add('roof-dome-spire', { type: 'cupola', radius: 0.55, stretch: 0.8, colorway: cw, ...red }, 0, top - 0.32, -L * 0.12); add('fittings', { type: 'vane', size: 0.9 }, 0, top + 1.55, -L * 0.12);
      add('yard-props', { type: 'hayStack', length: Math.min(8, L * 0.45), size: 0.9 }, -W / 2 + 1.7, 0.18, -L * 0.18, Q); add('fittings', { type: 'sacks', length: 2.4 }, W / 2 - 0.9, 0.18, L * 0.1, Q);
      if (o.leanTo) { const d = 3.4, x = W / 2 + d / 2; add('column-post', { order: 'timber', height: 2.4, diameter: 0.2, count: n, spacing: (L - 0.4) / (n - 1), colorway: 'cottage' }, W / 2 + d - 0.2, 0, 0, Q); add('roof-pitched', { form: 'shed', width: L, depth: d, pitch: 14, overhang: 0.3, gableInfill: false, gutters: false, colorway: cw, ...TIN }, x, 2.5, 0, Q); add('yard-props', { type: 'cart', length: 3.2 }, x, 0, L * 0.18); add('fittings', { type: 'logPile', length: 2.6 }, W / 2 + 0.7, 0, -L * 0.28, Q); }
    },
  },
  'hay-barn': {
    name: 'Hay barn', summary: 'An open steel barn with a curved tin roof, stacked with the summer’s hay.',
    set: { bays: count('Bays', 3, 2, 6, 'Bays between the posts.') },
    plan(add, o) {
      const W = 8, bay = 4.2, L = o.bays * bay, H = 4.4, cw = o.colorway ?? 'industrial-loft', steel = o.colorway ? {} : { metal: '#7a4a38', roof: '#8a4a38' };
      for (const s of [-1, 1]) { add('column-post', { order: 'steel', height: H, diameter: 0.24, count: o.bays + 1, spacing: bay, colorway: cw, ...steel }, (s * W) / 2, 0, 0, Q); for (let i = 0; i < o.bays; i++) add('wall-boundary', { style: 'ranch', width: bay, height: 1.1, bay: 2.1, colorway: 'cottage' }, (s * W) / 2, 0, (i - (o.bays - 1) / 2) * bay, Q); }
      add('roof-truss', { type: 'bowstring', material: 'steel', span: W - 0.2, rise: 1.4, count: o.bays + 1, spacing: bay, colorway: cw, ...steel, outside: true }, 0, H);
      add('roof-pitched', { form: 'barrel', width: L, depth: W, overhang: 0.3, verge: 0.4, gableInfill: false, gutters: false, rafters: false, colorway: cw, covering: 'corrugated', ...steel }, 0, H, 0, Q);
      for (let i = 0; i < o.bays; i++) if (i < o.bays - 1 || o.bays < 3) add('yard-props', { type: 'hayStack', length: W - 1.6, size: 1 + ((i * 3) % 2) * 0.4, seed: i + 2 }, 0, 0, (i - (o.bays - 1) / 2) * bay); else add('yard-props', { type: 'bales', length: 4, seed: 4 }, -0.6, 0, (i - (o.bays - 1) / 2) * bay);
    },
  },
  stable: {
    name: 'Stables', summary: 'Loose boxes with half doors round a cobbled yard, a hay loft over them and a clock above the ridge.',
    set: { boxes: count('Boxes', 4, 2, 8, 'Loose boxes in the front range.'), wings: flag('Wings', true, 'Two shorter ranges that close in the yard.') },
    plan(add, o) {
      const bw = 3.4, W = o.boxes * bw + 0.6, D = 4.6, H = 2.8, cw = o.colorway ?? 'heritage-brick', base = { colorway: cw, exteriorCladding: 'brickFlemish', interiorLining: 'plywood', baseboard: false }, door = { surfaceType: 'dutchDoor', doorMaterial: 'painted', doorStyle: 'plank', headHeight: 2.25, sillHeight: 0, ...(o.colorway ? {} : { painted: '#2f5a4a' }) }, light = { surfaceType: 'window', windowMullionStyle: 'cross', openingScale: 0.45, sillHeight: 1.35, headHeight: 2.2 }, roof = { covering: 'slate', pitch: 34, overhang: 0.7 };
      const range = (to, n) => { const w = n * bw + 0.6, top = block(to, { W: w, D, H, y: 0.12, base, trim: 'plain', front: Array.from({ length: n * 2 }, (_, i) => (i % 2 ? { ...light, width: bw * 0.46 } : door)), right: [light], left: [light], back: many(n, { ...light, openingScale: 0.2 }), plinth: false, floor: { finish: 'concrete', colorway: 'cottage' }, roof }); add('foundation-base', { type: 'slab', width: 1, depth: 1, height: 0.15, steps: false, colorway: 'cottage' }, 0, -0.4, 0); return top; };
      const top = range(add, o.boxes), ridge = top + tan(34) * (D / 2);
      add('roof-dome-spire', { type: 'cupola', radius: 0.7, colorway: 'coastal', ...(o.colorway ? {} : { roof: '#4a5a58' }) }, 0, ridge - 0.35, 0); add('fittings', { type: 'vane', size: 0.9 }, 0, ridge + 2.35); add('fittings', { type: 'clock', size: 0.55, colorway: cw }, 0, ridge + 0.5, 0.78);
      if (o.wings) for (const s of [-1, 1]) { const n = 2, w = n * bw + 0.6; range(at(add, s * (W / 2 + D / 2 + 0.05), 0, D / 2 + w / 2 - D + 0.6, -s * Q), n); }
      if (!o.grounds) return;
      const deep = o.wings ? 7.6 : 5; yard(add, 'setts', Math.min(20, W), deep, 0, D / 2 + deep / 2); add('fittings', { type: 'trough', length: 2.2 }, -W * 0.25, 0.04, D / 2 + deep * 0.62); add('fittings', { type: 'hayBales', length: 3 }, W * 0.3, 0.04, D / 2 + deep * 0.7); add('yard-props', { type: 'pots', length: 1.6, seed: 5 }, 0.4, 0.04, D / 2 + 0.5);
    },
  },
  shed: {
    name: 'Shed', summary: 'A small timber shed with a lean-to roof, a window over the bench and tools within.',
    set: { width: num('Width', 3, 2.2, 5, 0.1, 'Along the front.') },
    plan(add, o) {
      const W = o.width, cw = o.colorway ?? 'forest-cabin', base = { colorway: cw, exteriorCladding: 'shiplap', interiorLining: 'plywood', baseboard: false };
      storey(add, { W, D: 2.4, H: 2.4, y: 0.12, T: 0.16, base, front: [{ surfaceType: 'entryDoor', doorStyle: 'braced', headHeight: 2, width: 1.3 }, { surfaceType: 'window', openingScale: 0.55, sillHeight: 1.1, headHeight: 1.9, windowMullionStyle: 'cross' }], right: [solid], back: [solid], left: [solid] });
      add('foundation-base', { type: 'plinth', finish: 'concrete', width: W + 0.1, depth: 2.5, height: 0.12, colorway: cw });
      add('roof-pitched', { form: 'shed', covering: 'corrugated', width: W, depth: 2.4, pitch: 14, overhang: 0.25, gableCladding: 'shiplap', gutters: false, colorway: cw }, 0, 2.52);
      if (o.grounds) { add('fittings', { type: 'barrels', length: 0.7 }, W / 2 + 0.5, 0, 0.7); add('yard-props', { type: 'pots', length: 1.2, seed: 2 }, W / 2 - 0.5, 0, 1.6); }
    },
  },
  greenhouse: {
    name: 'Greenhouse', summary: 'Glass on a low brick wall, with benches of pot plants inside, a water butt and beds beside the path.',
    set: { length: num('Length', 7, 4, 16, 0.5, 'Along the ridge.') },
    plan(add, o) {
      add('glasshouse', { depth: o.length, width: 4, colorway: o.colorway ?? 'heritage-brick' });
      if (!o.grounds) return;
      yard(add, 'flagstone', 1.4, 3, 0, o.length / 2 + 1.5); add('fittings', { type: 'barrels', length: 0.7 }, 2.6, 0, o.length / 2 - 0.4);
      for (const s of [-1, 1]) add('yard-props', { type: 'raisedBed', length: Math.min(6, o.length - 1), seed: 6 + s, colorway: 'cottage' }, s * 3.6, 0, -0.4, Q); add('yard-props', { type: 'pots', length: 1.6, seed: 3 }, -1.5, 0.03, o.length / 2 + 0.5);
    },
  },
  polytunnel: {
    name: 'Polytunnel', summary: 'Film over steel hoops, open at the ends, with rows of vegetables growing under it and beside it.',
    set: { length: num('Length', 14, 6, 30, 1, 'From end to end.') },
    plan(add, o) {
      add('glasshouse', { type: 'polytunnel', width: 5.5, depth: o.length, colorway: o.colorway ?? 'coastal' });
      if (o.grounds) { add('yard-props', { type: 'rows', length: Math.min(20, o.length), seed: 2 }, 5, 0, 0, Q); add('fittings', { type: 'crates', length: 2 }, -1.7, 0, o.length / 2 + 1); }
    },
  },
  granary: {
    name: 'Granary', summary: 'A timber grain store on staddle stones, whose overhanging caps no rat can climb past.',
    plan(add, o) {
      const W = 4.8, D = 3.8, b = 0.95, cw = o.colorway ?? 'nordic-timber', own = o.colorway ? {} : { clad: '#4a4640' }, base = { colorway: cw, ...own, exteriorCladding: 'clapboard', interiorLining: 'plywood', baseboard: false };
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) add('yard-props', { type: 'staddle', seed: i * 3 + j + 1 }, (i - 1) * (W / 2 - 0.35), 0, (j - 1) * (D / 2 - 0.35));
      add('floor-deck', { structure: 'joists', width: W + 0.05, depth: D + 0.05, colorway: 'cottage', outside: true }, 0, b);
      const top = b + 2.4; storey(add, { W, D, H: 2.4, y: b, T: 0.16, base, front: [solid, { surfaceType: 'entryDoor', doorStyle: 'braced', headHeight: 1.95, width: 1.5 }, solid], back: [solid], right: [{ surfaceType: 'louver', openingScale: 0.3, sillHeight: 1.1, headHeight: 1.8 }], left: [solid] });
      add('roof-pitched', { form: 'halfHip', covering: 'slate', width: W, depth: D, pitch: 46, overhang: 0.35, gableCladding: 'clapboard', gutters: false, colorway: 'cottage', ...(o.colorway ? { colorway: cw } : { roof: '#a65a3c', clad: '#4a4640' }) }, 0, top);
      add('stair-flight', { layout: 'straight', construction: 'open', railing: 'rail', rise: b, width: 1.1, colorway: 'cottage', outside: true }, 0, 0, D / 2 + 1.35);
      if (o.grounds) { add('fittings', { type: 'sacks', length: 1.8 }, 1.7, 0, D / 2 + 0.7); add('yard-props', { type: 'cart', length: 3 }, -3.8, 0, D / 2 + 1.4, 0.7); }
    },
  },
  silos: {
    name: 'Grain silos', summary: 'Tower silos and a grain bin beside a slatted store, with an auger to fill them.',
    set: { towers: count('Silos', 2, 1, 4, 'Tall silos in the row.') },
    plan(add, o) {
      const cw = o.colorway ?? 'nordic-timber', n = o.towers; for (let i = 0; i < n; i++) add('tank-silo', { radius: 2, height: 11 + (i % 2) * 1.5, colorway: cw }, (i - (n - 1) / 2) * 4.4 - 2, 0, -1.4);
      add('tank-silo', { type: 'bin', radius: 2.9, height: 5, colorway: cw }, ((n - 1) / 2) * 4.4 + 3.4, 0, -0.9); add('yard-props', { type: 'auger', length: 8.5 }, ((n - 1) / 2) * 4.4 + 3.4, 0, 3.6, Math.PI);
      if (o.grounds) { yard(add, 'gravel', Math.min(20, n * 4.4 + 7), 8, 0.6, 0.6); add('fittings', { type: 'sacks', length: 2.6 }, -n * 2.2 - 1, 0.04, 2.6); }
    },
  },
  windmill: {
    name: 'Windmill', summary: 'A tower or smock mill whose cap turns the sails into the wind, with a gallery to set the cloth from.',
    set: { mill: pick('Mill', 'tower', ['tower', 'smock'], 'A round brick tower, or eight timber sides on a brick base.'), height: num('Height', 11, 8, 16, 0.5, 'Of the tower, without its cap.'), gallery: flag('Gallery', true, 'A walkway round the tower to set the sails from.') },
    plan(add, o) {
      const smock = o.mill === 'smock', cw = o.colorway ?? (smock ? 'coastal' : 'heritage-brick'), own = o.colorway || !smock ? {} : { clad: '#eceae2' }, H = o.height, r = 3 + H * 0.06, narrow = smock ? 0.6 : 0.64;
      add('wall-tower', { radius: r, top: narrow, height: H, sides: smock ? 8 : 20, cladding: smock ? 'verticalWood' : 'brickEnglish', plinth: smock ? 2.6 : 0.6, base: 'brickEnglish', windows: Math.round(H / 3.4), every: smock ? 2 : 5, gallery: o.gallery ? 2.9 : 0, colorway: cw, ...own });
      add('mill-works', { radius: Math.min(7.6, H * 0.62), cap: r * narrow, colorway: 'coastal', ...(o.colorway ? { colorway: cw } : { roof: smock ? '#4f5a5e' : '#e9e6dc' }) }, 0, H);
      if (o.grounds) { yard(add, 'gravel', 4, 4.5, 0, r + 2.2); add('fittings', { type: 'sacks', length: 2 }, 2, 0.04, r + 0.8); add('yard-props', { type: 'cart', length: 3 }, -2.6, 0.04, r + 2.6, 0.5); }
    },
  },
  watermill: {
    name: 'Watermill', summary: 'Three floors of stone and boards beside the stream, with a wheel fed by a timber flume and a hoist under the gable.',
    plan(add, o) {
      const W = 8, D = 6.4, H = 2.7, b = 0.4, cw = o.colorway ?? 'limestone', wood = o.colorway ? { colorway: cw } : { colorway: 'nordic-timber', clad: '#f0ece0' }, base = { colorway: cw, exteriorCladding: 'rubble', interiorLining: 'plaster' }, win = { surfaceType: 'window', windowMullionStyle: 'cross', openingScale: 0.32, sillHeight: 0.95, headHeight: 2.05 }, plank = { surfaceType: 'entryDoor', doorStyle: 'plank', headHeight: 2.1, width: 2 };
      const top = block(add, { W, D, H, n: 2, y: b, base, trim: 'quoins', front: (s) => (s ? [win, win, win] : [win, plank, win]), right: () => [solid], left: () => [win, win], back: () => [win, solid, win], plinth: { finish: 'rubble', steps: true }, floor: { colorway: 'cottage' } });
      hall(add, { W, L: D, H: 1.3, y: top, T: 0.26, pitch: 44, base: { ...wood, exteriorCladding: 'clapboard', interiorLining: 'plywood', baseboard: false }, side: [solid], front: { opening: 'loftDoor', openingSize: 1.4 }, back: { opening: 'rect', openingSize: 0.9 }, floor: { colorway: 'cottage' }, roof: { covering: 'slate', overhang: 0.3, verge: 0.5, roof: '#565b60' } });
      add('mill-works', { type: 'waterWheel', radius: 2.4, width: 1.2, colorway: 'cottage' }, W / 2 + 0.85, 0.05, 0);
      stack(add, { finish: 'rubble', height: 2, colorway: cw }, -1.6, top + 1.3 + tan(44) * 1.6, -1.6);
      if (o.grounds) { yard(add, 'setts', 6.5, 4, -0.6, D / 2 + 2.6); add('fittings', { type: 'sacks', length: 2.4 }, 2, 0.04, D / 2 + 1.3); add('yard-props', { type: 'cart', length: 3 }, -2.6, 0.04, D / 2 + 3, 0.6); }
    },
  },
  'hen-house': {
    name: 'Hen house', summary: 'A coop on legs with nest boxes and a ramp, in a run of wire that keeps the fox out.',
    plan(add, o) {
      add('yard-props', { type: 'henHouse', colorway: o.colorway ?? 'cottage', ...(o.colorway ? {} : { clad: '#8fa58c', trim: '#eee8d8' }) }, -0.8, 0, -0.7);
      if (o.grounds) { sides(6, 4.4, (x, z, ry, len, i) => add('wall-boundary', { style: 'wire', width: len, height: 1.7, bay: 1.5, colorway: 'cottage', ...(i ? {} : { gate: 'pedestrian' }) }, x, 0, z, ry)); add('fittings', { type: 'trough', length: 1.1, size: 0.6 }, 1.6, 0, 0.8); add('fittings', { type: 'perch', size: 0.45 }, 2, 0, -1.2); add('fittings', { type: 'hayBales', length: 2 }, -3.9, 0, 1, Q); }
    },
  },
  dovecote: {
    name: 'Dovecote', summary: 'An eight-sided pigeon house with rows of nest holes, a ledge to land on and an open lantern on the roof.',
    plan(add, o) {
      const cw = o.colorway ?? 'cottage', r = 2.3, H = 5.2;
      add('wall-tower', { radius: r, top: 0.97, height: H, sides: 8, cladding: 'brickFlemish', plinth: 0.6, base: 'rubble', windows: 0, colorway: cw, ...(o.colorway ? {} : { clad: '#b06a4a' }) });
      for (let i = 0; i < 8; i++) for (const y of [2.7, 3.9]) { const a = (i * Math.PI) / 4; if (y > 3 || i) add('yard-props', { type: 'nestHoles', length: 1.3 }, Math.sin(a) * r * 1.0, y, Math.cos(a) * r * 1.0, a); }
      add('roof-dome-spire', { type: 'cone', radius: r + 0.45, drum: 0, sides: 8, stretch: 0.8, finial: false, colorway: cw, ...(o.colorway ? {} : { roof: '#a65a3c' }) }, 0, H - 0.02);
      add('roof-dome-spire', { type: 'cupola', radius: 0.5, stretch: 0.8, colorway: 'coastal' }, 0, H + 1.55, 0); add('fittings', { type: 'vane', size: 0.7 }, 0, H + 3.3);
    },
  },
  'oast-house': {
    name: 'Oast house', summary: 'Round kilns for drying hops, each under a white cowl that turns from the wind, against a long brick and board store.',
    set: { kilns: count('Kilns', 2, 1, 3, 'Round kilns in the row.') },
    plan(add, o) {
      const n = o.kilns, r = 2.5, W = Math.max(8, n * 5.4), D = 6, H = 2.8, b = 0.25, cw = o.colorway ?? 'heritage-brick', white = o.colorway ? { colorway: cw } : { colorway: 'nordic-timber', clad: '#efece2' }, brick = { colorway: cw, exteriorCladding: 'brickFlemish', interiorLining: 'plaster' }, win = { surfaceType: 'window', windowMullionStyle: 'cross', openingScale: 0.4, sillHeight: 0.95, headHeight: 2.1 }, roof = { covering: 'slate', pitch: 46, ...(o.colorway ? {} : { roof: '#a2573b' }) };
      add('foundation-base', { type: 'plinth', finish: 'brick', width: W, depth: D, height: b, steps: false, colorway: cw }); storey(add, { W, D, H, y: b, base: brick, front: many(n * 2, solid), right: [win, { ...win, surfaceType: 'entryDoor', doorStyle: 'plank', width: 1.8 }], back: [win, win, { surfaceType: 'barnDoor', openingScale: 0.7, headHeight: 2.3 }, win], left: [win, win], trim: 'plain' }); add('floor-deck', { finish: 'flagstone', structure: 'none', width: W - 0.5, depth: D - 0.5, colorway: cw }, 0, b + 0.05);
      storey(add, { W, D, H: 2.4, y: b + H, base: { ...white, exteriorCladding: 'clapboard', interiorLining: 'plywood' }, front: many(n * 2, solid), right: [win, win], back: many(4, win), left: [win, win] }); add('floor-deck', { structure: 'joists', width: W - 0.5, depth: D - 0.5, colorway: cw }, 0, b + H + 0.05);
      const top = b + H + 2.4; add('roof-pitched', { form: 'halfHip', width: W, depth: D, ...roof, gableCladding: 'clapboard', colorway: cw, ...(o.colorway ? {} : { clad: '#efece2' }) }, 0, top);
      along(n * 5.3, n, (x) => { const z = D / 2 + r - 0.5; add('wall-curved', { plan: 'drum', radius: r, height: 5.4, thickness: 0.36, exteriorCladding: 'brickFlemish', openings: 3, openingWidth: 0.8, sill: 1, head: 2, windowMullionStyle: 'cross', smoothness: 0.3, colorway: cw }, x, 0, z); add('roof-dome-spire', { type: 'cone', radius: r + 0.28, drum: 0, stretch: 1.55, sides: 24, finial: false, colorway: cw, ...(o.colorway ? {} : { roof: '#a2573b' }) }, x, 5.35, z); add('fittings', { type: 'cowl', size: 1.05 }, x, 5.35 + (r + 0.28) * 1.55 * 1.55, z); });
    },
  },
  sheepfold: {
    name: 'Sheepfold', summary: 'A ring of dry stone on the open hill, with a hurdle for a gate and a low shelter against the wind.',
    set: { radius: num('Radius', 5, 3.5, 9, 0.5, 'Of the ring.') },
    plan(add, o) {
      const R = o.radius, n = Math.round((2 * Math.PI * R) / 2.2), cw = o.colorway ?? 'limestone'; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; if (i) add('wall-boundary', { style: 'dryStone', width: 2.42, height: 1.25, seed: i, colorway: cw }, Math.sin(a) * R, 0, Math.cos(a) * R, a); }
      add('wall-boundary', { style: 'wattle', width: 1.9, height: 1.1, colorway: 'cottage' }, 0.75, 0, R + 0.35, -0.5);
      const s = at(add, -R * 0.36, 0, -R * 0.42, 0.7); s('column-post', { order: 'timber', height: 1.6, diameter: 0.16, count: 3, spacing: 1.7, colorway: 'cottage' }, 0, 0, 1); s('wall-boundary', { style: 'dryStone', width: 4.2, height: 1.7, colorway: cw, seed: 9 }, 0, 0, -1); s('roof-pitched', { form: 'shed', covering: 'planted', width: 4.2, depth: 2.2, pitch: 9, gableInfill: false, gutters: false, colorway: 'cottage' }, 0, 1.72);
      add('fittings', { type: 'trough', length: 2 }, R * 0.35, 0, -R * 0.1, 0.8); add('fittings', { type: 'hayBales', length: 2, seed: 4 }, -R * 0.36, 0, -R * 0.35, 0.7);
    },
  },
  'wind-pump': {
    name: 'Wind pump', summary: 'A many-bladed pump on a lattice tower that lifts water for cattle on dry range.',
    set: { height: num('Height', 9, 5, 15, 0.5, 'Of the tower.') },
    plan(add, o) { const cw = o.colorway ?? 'desert-adobe'; add('mill-works', { type: 'windPump', radius: 1.5, height: o.height, colorway: cw }); if (o.grounds) { add('fittings', { type: 'trough', length: 3 }, 0.13 * o.height + 1.5, 0, 2.1); for (const [x, z, ry] of [[-3.4, 0, Q], [-1, -3.2, 0]]) add('wall-boundary', { style: 'ranch', width: 6, height: 1.2, bay: 2, colorway: 'cottage' }, x, 0, z, ry); } },
  },
  'field-shelter': {
    name: 'Field shelter', summary: 'Three walls and a roof with its back to the wind, where animals stand out of the rain.',
    set: { width: num('Width', 5, 3, 9, 0.5, 'Along the open front.') },
    plan(add, o) {
      const W = o.width, cw = o.colorway ?? 'cottage', D = 3.4, base = { colorway: cw, exteriorCladding: 'verticalWood', interiorLining: 'plywood', baseboard: false };
      storey(add, { W, D, H: 2.4, y: 0, T: 0.14, base, front: null, right: [solid], back: many(Math.round(W / 2.5), solid), left: [solid], trim: 'plain' }); const bays = Math.max(2, Math.round(W / 2.4)); add('column-post', { order: 'timber', height: 2.4, diameter: 0.18, count: bays - 1, spacing: W / bays, colorway: cw }, 0, 0, D / 2 - 0.1);
      add('roof-pitched', { form: 'shed', covering: 'corrugated', width: W, depth: D, pitch: 9, overhang: 0.35, gutters: false, gableCladding: 'verticalWood', colorway: cw }, 0, 2.4, 0, Math.PI); add('floor-deck', { finish: 'soil', structure: 'none', width: W - 0.2, depth: D - 0.2, colorway: 'cottage', outside: true }, 0, 0.02);
      add('fittings', { type: 'hayBales', length: 2, seed: 3 }, -W * 0.28, 0.02, -0.9); if (o.grounds) add('fittings', { type: 'trough', length: 1.8 }, W * 0.25, 0, D / 2 + 1.2);
    },
  },
  'farm-stall': {
    name: 'Farm stall', summary: 'A roadside stall of the farm’s own fruit, eggs and honey under a striped awning.',
    plan(add, o) { const cw = o.colorway ?? 'cottage'; add('fittings', { type: 'stall', length: 3.4, colorway: cw }); add('fittings', { type: 'crates', length: 2, seed: 4 }, -2.6, 0, 0.9, 0.3); add('fittings', { type: 'crates', length: 1.4, seed: 7 }, 2.5, 0, 1.1, -0.4); add('fittings', { type: 'signpost', text: 'EGGS,HONEY,APPLES' }, 3.3, 0, 1.8, 0.3); add('fittings', { type: 'hayBales', length: 2 }, -3.4, 0, -1.2, 0.2); if (o.grounds) { yard(add, 'gravel', 7, 4.4, 0, 0.9); add('yard-props', { type: 'pots', length: 1.6 }, 0.4, 0.04, 2.3); } },
  },
};
