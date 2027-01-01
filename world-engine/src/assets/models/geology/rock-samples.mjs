/*
 * Hand samples of rocks and ores on labelled stands, and trays of a whole family of them: sedimentary, igneous,
 * metamorphic and ores. A sample is one closed body, in beds where the rock has them, with broken faces or a sawn one,
 * made of the grains that tell it from the others; pebbles, shells, crystals and fossils lie in its surface.
 * Generated geometry, palettes and lettering: MIT.
 */
import * as THREE from 'three';
import { mesh, pieces, plain } from '../furniture/kit.mjs';
import { clamp, crystal, Facets, gem, inlay, lay, mix, plate, post, randomFor, range, recoloured, rock, solid, stroke, TAU, toggle, UP, V, write } from './kit.mjs';

const { sin, cos, abs, min, max, PI } = Math;
/* ------------------------------------------------------------------ the rocks */
// size (m), caption, colours: [rock, other beds, fine layers, light, dark and warm stones, shell, fossil, seam, hole], then
//   grains  what the rock is made of (see `rock` in kit.mjs)         photo   the photograph that gives it its relief, its scale
//   beds    layers it splits along, with `fine` lines in each         power   outline: 0.5 squarish, 1 oval
//   rough, cleavage, ripple   relief of its faces                     cuts    broken faces, sawn: a polished one in front
//   top, side   holes there, `hole`: [radius, depth]                  stones  [how many, kind, size (m)] that lie in it
//   fossil  [kind, how often], seams: thin veins, gloss: roughness (and metal) of its faces
const R = (caption, size, colours, more) => ({ caption, size, colours, power: 0.6, rough: 0.035, cleavage: 0.15, ripple: 0, cuts: 0, top: 0, side: 0, hole: [0.008, 0.003], seams: 0, photo: ['rock-sandstone', 0.16], grains: { size: 0.003, glint: 0.15 }, ...more });
const SEDIMENTARY = {
  sandstone: R('SAND GRAINS', [0.254, 0.133, 0.209], ['#c49b63', '#aa7f4e', '#e0c18d', '#e3d1ad', '#705e48', '#a56844', '#eadab8', '#8d7759', '#d9b584', '#80613e'], { beds: 6, power: 0.57, rough: 0.03, cleavage: 0.3, ripple: 0.041, top: 3, side: 2, stones: [36, 'grain', 0.002], fossil: ['ammonite', 0.62], seams: 1, grains: { size: 0.0024, second: ['#e3d1ad', 0.25], third: ['#8f6a3e', 0.14], glint: 0.35 } }),
  shale: R('FISSILE CLAY', [0.27, 0.097, 0.211], ['#657078', '#495760', '#939b9b', '#b6b9a8', '#414a4d', '#96856b', '#d6d0b3', '#bdbb9d', '#b5b5a7', '#303e45'], { beds: 7, fine: 2, striped: true, power: 0.52, rough: 0.026, cleavage: 1, ripple: 0.013, side: 1, hole: [0.007, 0.002], stones: [16, 'grain', 0.0013], fossil: ['plant', 0.95], seams: 1, grains: { size: 0.0022, flat: 7, second: ['#4d5a62', 0.3], third: ['#8b9393', 0.1], glint: 0.1 } }),
  limestone: R('MARINE CARBONATE', [0.258, 0.143, 0.211], ['#bebbad', '#a6a696', '#dbd8c6', '#d7ceb7', '#7d8278', '#b49a78', '#e5dec8', '#8e7a5e', '#f0ebda', '#858777'], { beds: 4, power: 0.65, rough: 0.031, cleavage: 0.22, ripple: 0.004, top: 7, side: 5, hole: [0.01, 0.005], stones: [25, 'smallShell', 0.007], fossil: ['ammonite', 1.05], seams: 2, photo: ['rock-pale', 0.14], grains: { size: 0.0035, second: ['#d3cfbf', 0.3], third: ['#97968a', 0.1] } }),
  conglomerate: R('ROUNDED CLASTS', [0.265, 0.153, 0.216], ['#9b8f7c', '#827865', '#b6a994', '#ded0b7', '#586970', '#a15f48', '#e6d4b5', '#b9a17c', '#d9cbaa', '#675f50'], { power: 0.73, rough: 0.036, top: 3, side: 3, hole: [0.011, 0.004], stones: [88, 'rounded', 0.018], fossil: ['shell', 0.18], seams: 1, grains: { size: 0.0038, second: ['#c9bda5', 0.28], third: ['#5f5a50', 0.16], glint: 0.2 } }),
  breccia: R('ANGULAR FRAGMENTS', [0.262, 0.148, 0.212], ['#b5a395', '#96877d', '#d9ccbb', '#dbad89', '#645052', '#a75440', '#e9d5b5', '#b19374', '#eee1cb', '#786557'], { power: 0.56, rough: 0.042, top: 3, side: 3, hole: [0.011, 0.004], stones: [72, 'angular', 0.02], fossil: ['shell', 0.1], seams: 2, grains: { size: 0.0038, second: ['#d3c6b8', 0.28], third: ['#7e6a5e', 0.16], glint: 0.2 } }),
  chalk: R('MICROFOSSIL OOZE', [0.249, 0.145, 0.209], ['#ecebdd', '#d6d7ca', '#f7f5e9', '#f0eadd', '#c1c0b2', '#d4c9af', '#e5dcc6', '#b7ab8d', '#f5f0de', '#b5b7a6'], { beds: 3, power: 0.66, rough: 0.031, top: 13, side: 9, hole: [0.0065, 0.004], stones: [24, 'grain', 0.0011], fossil: ['shell', 0.34], photo: ['plaster-rough', 0.12], grains: { size: 0.002, second: ['#dfddcd', 0.2] } }),
  chert: R('MICROCRYSTAL SILICA', [0.253, 0.127, 0.207], ['#6a6257', '#554f48', '#c5baa1', '#aaa393', '#4f514c', '#977252', '#d9d0b5', '#b5a17c', '#bdb8a4', '#393b38'], { power: 0.81, rough: 0.033, cleavage: 0.04, rind: true, scars: true, stones: [10, 'grain', 0.0015], fossil: ['shell', 0.14], seams: 1, photo: null, gloss: [0.34], grains: { size: 0.02, second: ['#5b544b', 0.35], third: ['#857b6b', 0.12] } }),
  coal: R('COMPACTED PLANTS', [0.262, 0.133, 0.209], ['#252b31', '#161d23', '#535c63', '#ad9a65', '#3c454a', '#9a7f47', '#b8ab89', '#b0a084', '#bea15a', '#10161c'], { beds: 7, fine: 2, striped: true, power: 0.62, rough: 0.045, cleavage: 0.9, side: 1, stones: [34, 'pyrite', 0.0017], fossil: ['plant', 0.85], seams: 2, photo: null, gloss: [0.38], grains: { size: 0.007, flat: 5, second: ['#0f1418', 0.4], third: ['#3a434a', 0.12], glint: 0.6 } }),
  mudstone: R('COMPACT SILTY CLAY', [0.257, 0.135, 0.213], ['#a87965', '#8f6558', '#c3987d', '#d0b59a', '#745a53', '#a45f48', '#dbc4a0', '#d1b087', '#d8b68b', '#715347'], { beds: 4, power: 0.61, rough: 0.033, cleavage: 0.2, ripple: 0.014, top: 3, side: 2, cracks: true, stones: [22, 'grain', 0.0014], fossil: ['plant', 0.78], seams: 1, photo: ['plaster-clay', 0.14], grains: { size: 0.0018, second: ['#94675a', 0.25] } }),
  siltstone: R('FINE SILT BEDS', [0.254, 0.131, 0.21], ['#b39c7c', '#95866e', '#d2bea0', '#dbcbb1', '#7d7565', '#b2825d', '#e4d5b7', '#86775c', '#d8c79e', '#7a705b'], { beds: 6, power: 0.58, rough: 0.027, cleavage: 0.4, ripple: 0.03, top: 3, side: 3, stones: [36, 'grain', 0.0015], fossil: ['plant', 0.63], seams: 1, grains: { size: 0.0017, flat: 1.6, second: ['#c8b594', 0.25], third: ['#857961', 0.14], glint: 0.2 } }),
  travertine: R('SPRING DEPOSIT', [0.264, 0.151, 0.213], ['#d7c39b', '#b69b6d', '#eee0bc', '#e5d3ad', '#9b875e', '#bf9563', '#eee0c0', '#b29a73', '#f0e6cb', '#92784f'], { beds: 7, fine: 2, striped: true, power: 0.52, rough: 0.025, cleavage: 0.42, ripple: 0.005, top: 18, side: 17, hole: [0.01, 0.008], stones: [14, 'grain', 0.0022], fossil: ['shell', 0.07], seams: 1, photo: ['rock-pale', 0.14], grains: { size: 0.009, flat: 2.4, second: ['#c6ac7d', 0.25], holes: 0.22 } }),
  coquina: R('CEMENTED SHELL HASH', [0.256, 0.138, 0.213], ['#bda071', '#a48a60', '#d6bf92', '#e8d7b1', '#998064', '#c19c6e', '#f0dfba', '#cfb17f', '#e7d4ac', '#876b45'], { power: 0.72, rough: 0.042, top: 12, side: 10, hole: [0.01, 0.006], stones: [95, 'shell', 0.018], fossil: ['shell', 0.6], seams: 1, grains: { size: 0.005, flat: 1.8, second: ['#e3d0a6', 0.34], third: ['#92764c', 0.16], holes: 0.15 } }),
};
// a rock without beds needs fewer colours: itself, its light and its dark side
const S = (caption, [base, light, dark], more) => R(caption, [0.25, 0.145, 0.205], [base, dark, light, light, dark, more.warm ?? mix(base, '#a05a3c', 0.5), light, light, more.seam ?? light, mix(dark, '#000000', 0.35)], { cuts: 6, rough: 0.05, ...more });
const IGNEOUS = {
  granite: S('COOLED SLOWLY UNDERGROUND', ['#cbb0a0', '#e0d2c4', '#8f8a86'], { sawn: true, grains: { size: 0.0085, second: ['#9fa09e', 0.32], third: ['#26262a', 0.13], glint: 0.5 } }),
  diorite: S('FELDSPAR AND HORNBLENDE', ['#cdccc3', '#e2e2da', '#7c807f'], { sawn: true, grains: { size: 0.007, second: ['#22272a', 0.34], third: ['#8d928f', 0.14], glint: 0.45 } }),
  gabbro: S('DARK AND COARSE', ['#3e4642', '#8f978c', '#20262a'], { sawn: true, grains: { size: 0.0095, second: ['#8b938a', 0.3], third: ['#171c20', 0.2], glint: 0.7 } }),
  pegmatite: S('GIANT CRYSTALS', ['#dbb7a6', '#ece3d8', '#a5867a'], { sawn: true, rough: 0.07, stones: [8, 'schorl', 0.013], grains: { size: 0.03, second: ['#c6cbc9', 0.34], third: ['#8d8062', 0.1], glint: 0.9 } }),
  rhyolite: S('FLOW BANDS IN FINE LAVA', ['#bd9384', '#dcc3ae', '#8a6c62'], { sawn: true, grains: { size: 0.0045, flat: 2.4, layers: 62, fold: 0.006, second: ['#e0c9b4', 0.36], third: ['#7b615a', 0.1], glint: 0.2 } }),
  andesite: S('CRYSTALS IN FINE LAVA', ['#7c8280', '#a9ada8', '#555c5c'], { grains: { size: 0.0075, second: ['#dcdcd3', 0.17], third: ['#25292b', 0.1], glint: 0.35 } }),
  basalt: S('RUNNY LAVA', ['#4b4f50', '#6c7170', '#2c3032'], { side: 3, top: 3, grains: { size: 0.0042, second: ['#333738', 0.34], third: ['#79854f', 0.035], holes: 0.12, glint: 0.2 } }),
  obsidian: S('VOLCANIC GLASS', ['#16181c', '#3d444d', '#0b0c0f'], { cuts: 11, scars: true, rough: 0.02, photo: null, glass: 0.16, gloss: [0.07], grains: null }),
  pumice: S('FROTH OF LAVA', ['#cfcaba', '#e6e1d2', '#a29c8a'], { cuts: 3, power: 0.8, rough: 0.07, top: 9, side: 9, hole: [0.011, 0.006], photo: ['rock-pale', 0.12], grains: { size: 0.0062, flat: 1.5, second: ['#bcb5a2', 0.3], holes: 0.9 } }),
  scoria: S('CINDERS', ['#74412f', '#9a6048', '#4a2b23'], { cuts: 2, power: 0.84, rough: 0.09, top: 12, side: 11, hole: [0.014, 0.008], photo: ['rock-pale', 0.12], grains: { size: 0.0115, second: ['#8d5440', 0.3], third: ['#4f2f27', 0.2], holes: 0.85 } }),
  'volcanic-tuff': S('WELDED ASH', ['#b9a988', '#d9cdb0', '#857459'], { beds: 3, soft: true, cuts: 4, warm: '#9a6a4b', stones: [34, 'angular', 0.0095], grains: { size: 0.006, second: ['#d8ccb0', 0.25], third: ['#7d6b56', 0.14], holes: 0.14 } }),
};
const METAMORPHIC = {
  slate: S('CLAY, SQUEEZED FLAT', ['#56626b', '#7c8890', '#3b454d'], { size: [0.262, 0.105, 0.208], beds: 9, fine: 1, striped: true, cuts: 3, power: 0.5, rough: 0.018, cleavage: 1, photo: ['rock-sandstone', 0.3], gloss: [0.78], grains: { size: 0.003, flat: 9, second: ['#65717a', 0.3], glint: 0.15 } }),
  phyllite: S('A SILKY SHEEN', ['#7d8a83', '#a9b4a8', '#58645f'], { size: [0.26, 0.118, 0.208], beds: 7, fine: 1, striped: true, cuts: 3, power: 0.52, rough: 0.03, cleavage: 0.9, ripple: 0.05, photo: null, gloss: [0.42, 0.3], grains: { size: 0.0042, flat: 7, layers: 70, fold: 0.006, second: ['#95a197', 0.35], glint: 0.5 } }),
  schist: S('FLAKES OF MICA', ['#8c8672', '#c9c0a2', '#5d594b'], { size: [0.258, 0.13, 0.208], beds: 6, striped: true, cuts: 4, power: 0.55, rough: 0.05, cleavage: 0.8, ripple: 0.03, stones: [15, 'garnet', 0.0085], grains: { size: 0.0075, flat: 4.5, fold: 0.005, second: ['#5e5a50', 0.22], third: ['#cfc6aa', 0.34], ore: 0.55, glint: 0.9 } }),
  gneiss: S('LIGHT AND DARK BANDS', ['#c9c0b2', '#e4ddcd', '#6b6961'], { sawn: true, grains: { size: 0.0052, flat: 3.2, layers: 58, fold: 0.011, second: ['#44474b', 0.4], third: ['#b98e7a', 0.1], glint: 0.5 } }),
  migmatite: S('PART ROCK, PART MELT', ['#d3c0b1', '#e8dbcd', '#6a645e'], { sawn: true, grains: { size: 0.0075, flat: 1.9, layers: 21, fold: 0.034, second: ['#41444a', 0.5], third: ['#c9937f', 0.08], glint: 0.5 } }),
  amphibolite: S('HORNBLENDE NEEDLES', ['#353f3b', '#76857a', '#1d2422'], { grains: { size: 0.0068, flat: 2.8, second: ['#1f2725', 0.34], third: ['#c9c8ba', 0.11], glint: 0.75 } }),
  serpentinite: S('GREEN AS A SNAKE', ['#4c7259', '#9fbb9d', '#2b4437'], { sawn: true, gloss: [0.5], photo: ['rock-pale', 0.2], grains: { size: 0.016, second: ['#2c463a', 0.42], third: ['#b6cdb0', 0.03], seams: 0.11 } }),
  hornfels: S('BAKED BY MAGMA', ['#54585a', '#7d8180', '#35393b'], { cuts: 9, grains: { size: 0.0024, second: ['#404547', 0.34], third: ['#83766b', 0.08], glint: 0.2 } }),
  marble: S('LIMESTONE, GROWN ANEW', ['#e7e4db', '#f6f4ee', '#b3b3ae'], { sawn: true, photo: ['marble-white', 0.26], grains: { size: 0.0044, layers: 15, fold: 0.03, second: ['#aeb2b3', 0.24], glint: 0.7 } }),
  quartzite: S('SANDSTONE, FUSED', ['#dbc8bb', '#efe3d8', '#b0988a'], { cuts: 8, gloss: [0.6], grains: { size: 0.0036, second: ['#c6ac9c', 0.3], third: ['#efe7de', 0.2], glint: 0.8 } }),
  soapstone: S('SOFT AS SOAP', ['#98a498', '#c6cdba', '#6e7c72'], { cuts: 4, power: 0.7, rough: 0.03, gloss: [0.5], photo: ['rock-pale', 0.2], grains: { size: 0.014, second: ['#808f85', 0.36], third: ['#c2c9b6', 0.1] } }),
};
const ORES = {
  ironstone: S('IRON', ['#8b4a38', '#b8745a', '#4f555b'], { size: [0.26, 0.135, 0.208], beds: 7, striped: true, cuts: 3, power: 0.55, cleavage: 0.3, photo: ['rock-rusty', 0.12], grains: { size: 0.0035, flat: 3, layers: 52, fold: 0.004, third: ['#6a727a', 0.42], ore: 0.8, glint: 0.3 } }),
  'copper-ore': S('COPPER', ['#77705f', '#a29a84', '#4d493f'], { crust: ['#2f9468', '#6fc28f', '#1a5b41', '#14422f'], photo: ['rock-pale', 0.14], grains: { size: 0.013, second: ['#2f9a6c', 0.3], third: ['#c8963c', 0.12], ore: 0.85, glint: 0.4 } }),
  'lead-zinc-ore': S('LEAD AND ZINC', ['#8f918d', '#b9bbb5', '#62656a'], { stones: [34, 'galena', 0.0105], grains: { size: 0.011, second: ['#5d3d29', 0.24], third: ['#9aa5b0', 0.12], ore: 0.85, glint: 0.5 } }),
  'mixed-sulfide': S('IRON, COPPER AND ZINC', ['#6c675d', '#96907f', '#45423c'], { stones: [40, 'pyrites', 0.0085], grains: { size: 0.009, second: ['#3a2f29', 0.2], third: ['#cda64c', 0.3], ore: 0.9, glint: 0.4 } }),
  'manganese-ore': S('MANGANESE', ['#2f2c31', '#59555d', '#18171b'], { crust: ['#35323a', '#6d6a74', '#1c1a20', '#242128'], gloss: [0.45, 0.35], photo: null, grains: { size: 0.007, second: ['#1d1b20', 0.34], third: ['#6b6872', 0.1], ore: 0.5, glint: 0.3 } }),
  chromite: S('CHROMIUM', ['#8d927f', '#b6baa4', '#5b6052'], { grains: { size: 0.0115, second: ['#a5aa94', 0.2], third: ['#141518', 0.46], ore: 0.5, glint: 0.3 } }),
  cinnabar: S('MERCURY', ['#bba893', '#ded0bc', '#86735f'], { stones: [26, 'ruby', 0.0095], grains: { size: 0.011, second: ['#b3222c', 0.32], third: ['#e2d7c6', 0.14], glint: 0.3 } }),
  bauxite: S('ALUMINIUM', ['#b06a4b', '#d9a57f', '#7d4431'], { cuts: 3, power: 0.75, warm: '#8a3f2b', stones: [74, 'pea', 0.0088], grains: { size: 0.005, second: ['#cf8d68', 0.25], third: ['#8b4a35', 0.14], holes: 0.12 } }),
  graphite: S('CARBON', ['#474b50', '#7b8087', '#2c2f33'], { size: [0.25, 0.115, 0.205], beds: 6, striped: true, cleavage: 0.8, cuts: 5, photo: null, gloss: [0.36, 0.6], grains: { size: 0.008, flat: 5, second: ['#5f646b', 0.35], glint: 0.8 } }),
  talc: S('THE SOFTEST MINERAL', ['#ccd5c3', '#e9eddf', '#9dab98'], { beds: 4, soft: true, cleavage: 0.6, cuts: 5, photo: null, gloss: [0.4], grains: { size: 0.014, flat: 3.4, second: ['#b7c4b2', 0.32], third: ['#eef1e6', 0.14], glint: 0.35 } }),
  kaolinite: S('CHINA CLAY', ['#ece8db', '#fbf9f0', '#cfc8b4'], { cuts: 4, power: 0.72, photo: ['plaster-rough', 0.12], grains: { size: 0.006, second: ['#ddd6c4', 0.24] } }),
};
const FAMILIES = {
  sedimentary: { rows: SEDIMENTARY, title: 'SEDIMENTARY ROCKS', under: 'CLASTIC / CHEMICAL / BIOGENIC' },
  igneous: { rows: IGNEOUS, title: 'IGNEOUS ROCKS', under: 'MAGMA AND LAVA, COOLED', key: ['READING THE GRAIN', 'LARGE CRYSTALS: IT COOLED', 'SLOWLY, DEEP UNDERGROUND', 'FINE OR GLASSY: IT COOLED', 'FAST, AT THE SURFACE', 'HOLES: GAS WAS IN THE LAVA'] },
  metamorphic: { rows: METAMORPHIC, title: 'METAMORPHIC ROCKS', under: 'CHANGED BY HEAT AND PRESSURE', key: ['FROM CLAY TO GNEISS', 'SLATE, PHYLLITE, SCHIST,', 'GNEISS: THE DEEPER IT WENT,', 'THE LARGER ITS CRYSTALS.', 'MARBLE WAS LIMESTONE,', 'QUARTZITE WAS SANDSTONE'] },
  ores: { rows: ORES, title: 'ORES AND MINERALS IN USE', under: 'WHAT METALS AND CHINA ARE MADE FROM', key: ['WHAT AN ORE IS', 'ROCK WITH SO MUCH METAL', 'IN IT THAT IT IS WORTH', 'DIGGING UP. IT IS CRUSHED,', 'SORTED AND SMELTED'] },
};
const ROWS = Object.fromEntries(Object.values(FAMILIES).flatMap((f) => Object.entries(f.rows))), ALL = Object.keys(ROWS);

const noise = (x, z, seed) => 0.55 * sin(x * 8.13 + seed * 0.77) * cos(z * 7.71 - seed * 0.21) + 0.28 * sin(x * 17.03 + z * 11.81 + seed * 1.11) + 0.17 * cos(x * 33.17 - z * 22.04 + seed * 0.41);
const apart = (a, b) => Math.atan2(sin(a - b), cos(a - b));

/* ------------------------------------------------------------------ the body of a sample */
/** One closed body. Its top and its sides are found again from its own triangles, so what lies in them fits exactly. */
class Body {
  constructor(id, x, base, z, p) {
    const row = (this.row = ROWS[id]), seed = (this.seed = 101 + ALL.indexOf(id) * 173 + ((p.seed ?? 1) - 1) * 7919), rng = randomFor(seed), level = plain();
    Object.assign(this, { id, x, z, base, wear: p.wear ?? 0.35, n: [40, 28, 18][level], rings: [row.ripple > 0.02 ? 10 : 8, 6, 3][level] });
    [this.w, this.h, this.d] = row.size.map((v) => v * (0.93 + rng() * 0.14));
    const beds = (this.beds = row.beds ? p.beds ?? row.beds : 0), slabs = (this.slabs = beds || [5, 4, 2][level]), weights = Array.from({ length: slabs }, (_, i) => 0.86 + 0.23 * rng() + 0.1 * sin(i * 1.8 + seed)), total = weights.reduce((a, b) => a + b, 0);
    this.bounds = [0]; weights.reduce((sum, w, i) => { this.bounds.push(i === slabs - 1 ? 1 : (sum + w) / total); return sum + w; }, 0);
    this.levels = [0]; for (let i = 0; i < slabs; i++) { if (level < 2 || !beds) this.levels.push((this.bounds[i] + this.bounds[i + 1]) / 2); this.levels.push(this.bounds[i + 1]); }
    this.sidePits = Array.from({ length: row.side }, () => ({ at: Math.floor(rng() * this.n) * TAU / this.n, t: this.levels[1 + Math.floor(rng() * (this.levels.length - 2))], a: 0.075 + rng() * 0.07, b: 0.075 + rng() * 0.06, depth: 0.026 + rng() * 0.041 }));
    this.cuts = []; this.saw = null; this.topPits = [];
    for (let i = 0; i < row.top; i++) {
      const edge = this.edge(Math.floor(rng() * this.n) * TAU / this.n, 1), r = (2 + Math.floor(rng() * max(1, this.rings - 3))) / this.rings;
      this.topPits.push({ x: edge.x * r, z: edge.z * r, r: row.hole[0] * (0.7 + rng() * 0.6), depth: row.hole[1] * (0.6 + rng() * 0.65) * (0.42 + this.wear * 1.05) });
    }
    // where it was broken from its rock: planes that take off corners and edges
    const reach = []; for (let j = 0; j < 24; j++) for (const t of [0, 0.5, 1]) reach.push(this.point(j * TAU / 24, t));
    const plane = (way, share, flat) => { const n = way.normalize(), m = V(x, base + this.h / 2, z); return { n, flat, far: max(...reach.map((q) => q.clone().sub(m).dot(n))) * share, m }; };
    const cuts = Array.from({ length: row.cuts }, (_, i) => { const a = (i + rng() * 0.8) * TAU / row.cuts, up = i % 3 === 2 ? 0.5 + rng() * 0.7 : 0.05 + rng() * 0.5; return plane(V(cos(a) / this.w, up / this.h * 0.55, sin(a) / this.d), 0.76 + rng() * 0.15, false); });
    if (p.sawn ?? row.sawn) this.saw = plane(V(0.1, 0.42, 1), 0.72, true);
    this.cuts = cuts;

    this.sides = this.levels.map((t) => Array.from({ length: this.n }, (_, j) => this.point(j * TAU / this.n, t)));
    this.cap = (t, count, last) => {
      const rows = Array.from({ length: count }, (_, k) => (k === count - 1 ? last : Array.from({ length: this.n }, (_, j) => this.point(j * TAU / this.n, t, (k + 1) / count)))), mid = this.point(0, t, 0), faces = [];
      for (let j = 0; j < this.n; j++) { const i = (j + 1) % this.n; faces.push([mid, rows[0][i], rows[0][j]]); for (let k = 1; k < count; k++) faces.push([rows[k - 1][j], rows[k - 1][i], rows[k][i]], [rows[k - 1][j], rows[k][i], rows[k][j]]); }
      return faces;
    };
    this.top = this.cap(1, this.rings, this.sides[this.sides.length - 1]); this.foot = this.cap(0, 1, this.sides[0]);
    // the top's triangles by where they lie
    this.grid = 12; this.bins = Array.from({ length: 144 }, () => []);
    this.faces = this.top.map(([a, b, c]) => ({ a, b, c, k: (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z), normal: new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize() }));
    for (const f of this.faces) for (let j = this.cell(min(f.a.z, f.b.z, f.c.z) - z, this.d); j <= this.cell(max(f.a.z, f.b.z, f.c.z) - z, this.d); j++) for (let i = this.cell(min(f.a.x, f.b.x, f.c.x) - x, this.w); i <= this.cell(max(f.a.x, f.b.x, f.c.x) - x, this.w); i++) this.bins[j * 12 + i].push(f);
  }
  cell(v, wide) { return clamp(Math.floor((v / wide + 0.5) * 12), 0, 11); }
  pocket(a, t) { return min(1.5, this.sidePits.reduce((sum, q) => sum + Math.exp(-((apart(a, q.at) / q.a) ** 2 + ((t - q.t) / q.b) ** 2) * 1.7), 0)); }
  /** the outline at the height t (0 foot, 1 top) */
  edge(a, t) {
    const { row, wear } = this, phase = this.seed * 0.073, e = row.power + wear * 0.11, co = cos(a), si = sin(a);
    const outline = 1 + (0.024 + wear * 0.021) * sin(a * 3 + phase) + 0.018 * sin(a * 7 - phase * 0.7) + 0.01 * cos(a * 11 + phase), round = (0.035 + wear * 0.077) * abs(t * 2 - 1) ** 3.1;
    const layers = row.cleavage * 0.018 * (this.beds ? sin(t * this.beds * TAU + 0.32 * sin(a * 4 + phase)) : sin(t * 11 + sin(a * 3 + phase) * 2)), hollow = this.sidePits.reduce((sum, q) => sum + q.depth * Math.exp(-((apart(a, q.at) / q.a) ** 2 + ((t - q.t) / q.b) ** 2) * 1.7) * (0.45 + wear), 0);
    const k = outline * (1 - round + layers - min(0.16, hollow));
    return { x: Math.sign(co) * abs(co) ** e * this.w * 0.5 * k, z: Math.sign(si) * abs(si) ** e * this.d * 0.5 * k };
  }
  ripple(x, z) { return TAU * (4.15 * z / this.d + 0.32 * x / this.w + 0.17 * sin(x / this.w * 7 + this.seed * 0.1)); }
  topPocket(x, z) {
    let depth = 0, weight = 0;
    for (const q of this.topPits) { const k = Math.exp(-(((x - q.x) / q.r) ** 2 + ((z - q.z) / q.r) ** 2) * 2); depth += q.depth * k; weight += k; }
    return { depth: min(depth, this.h * 0.12), weight: min(weight, 1.5) };
  }
  height(t, x, z) {
    const { row, h } = this, u = x / this.w, v = z / this.d, q = this.ripple(x, z);
    let up = h * row.rough * (0.6 + this.wear * 0.8) * noise(u, v, this.seed) + h * row.ripple * (0.72 * sin(q) + 0.18 * sin(q * 2 + 0.4)) - this.topPocket(x, z).depth;
    if (row.scars) { const r = Math.hypot(u + 0.11, (v - 0.02) * 1.15); up -= h * 0.028 * Math.exp(-r * r * 5) * (0.5 + 0.5 * cos(r * 29)); }
    return this.base + t * (h + up) + h * 0.021 * sin(PI * t) * sin(u * 5.2 + v * 3.8 + this.seed * 0.1);
  }
  point(a, t, out = 1) {
    const e = this.edge(a, t), x = e.x * out, z = e.z * out, p = V(this.x + x, this.height(t, x, z), this.z + z);
    for (const c of this.cuts) { const over = p.clone().sub(c.m).dot(c.n) - c.far; if (over > 0) p.addScaledVector(c.n, -over * (0.93 + 0.07 * noise(p.x * 9, p.y * 9 + p.z * 7, this.seed))); }
    const s = this.saw, over = s ? p.clone().sub(s.m).dot(s.n) - s.far : -1;
    if (over > -1e-6) { p.addScaledVector(s.n, -over); p.sawn = true; }
    p.y = max(p.y, this.base); return p;
  }
  on(x, z) {
    const find = (faces) => { for (const f of faces) { if (abs(f.k) < 1e-14) continue; const a = ((f.b.z - f.c.z) * (x - f.c.x) + (f.c.x - f.b.x) * (z - f.c.z)) / f.k, b = ((f.c.z - f.a.z) * (x - f.c.x) + (f.a.x - f.c.x) * (z - f.c.z)) / f.k, c = 1 - a - b; if (a >= -1e-6 && b >= -1e-6 && c >= -1e-6) return { y: a * f.a.y + b * f.b.y + c * f.c.y, normal: f.normal }; } return null; };
    return find(this.bins[this.cell(z - this.z, this.d) * 12 + this.cell(x - this.x, this.w)]) ?? find(this.faces) ?? { y: this.height(1, x - this.x, z - this.z), normal: UP };
  }
  onTop(out, a) { const e = this.edge(a, 1), x = this.x + e.x * out, z = this.z + e.z * out, hit = this.on(x, z); return { point: V(x, hit.y, z), normal: hit.normal.clone(), t: 1 }; }
  onSide(a, t) {
    const f = (((a % TAU) + TAU) % TAU) / TAU * this.n, i = Math.floor(f) % this.n, j = (i + 1) % this.n, u = f - Math.floor(f), L = this.levels; t = clamp(t, 0, 1);
    const k = clamp(L.findIndex((v, q) => q < L.length - 1 && t <= L[q + 1] + 1e-10), 0, L.length - 2), v = clamp((t - L[k]) / (L[k + 1] - L[k]), 0, 1), [A, B, C, D] = [this.sides[k][i], this.sides[k + 1][i], this.sides[k + 1][j], this.sides[k][j]], p = new THREE.Vector3();
    const n = (q, r, s) => new THREE.Vector3().subVectors(r, q).cross(new THREE.Vector3().subVectors(s, q)).normalize();
    if (u <= v) return { point: p.addScaledVector(A, 1 - v).addScaledVector(B, v - u).addScaledVector(C, u), normal: n(A, B, C), t };
    return { point: p.addScaledVector(A, 1 - u).addScaledVector(C, v).addScaledVector(D, u - v), normal: n(A, C, D), t };
  }
}

/** the faces of the body: weathered ones, and those that were sawn */
function faces(s, c, rough, sawn) {
  const { row } = s, tri = (A, B, C, zone) => (A.sawn && B.sawn && C.sawn ? sawn : rough).tri(A, B, C, zone), bed = (i) => (!s.beds || row.soft ? 'rock' : (row.striped ? i % 2 === 0 : i % 3 === 1) ? 'bed' : 'rock');
  for (const [A, B, C] of s.foot) tri(C, B, A, bed(0));
  for (const [A, B, C] of s.top) {
    const x = (A.x + B.x + C.x) / 3 - s.x, z = (A.z + B.z + C.z) / 3 - s.z, pit = s.topPocket(x, z).weight;
    tri(A, B, C, pit > 0.43 ? 'hole' : pit > 0.16 ? 'bed' : row.rind && abs(x / s.w * 2) ** 2.4 + abs(z / s.d * 2) ** 2.4 > 0.73 ? 'line' : row.ripple > 0.02 && sin(s.ripple(x, z)) > 0.88 ? 'line' : 'rock');
  }
  const perSlab = (s.levels.length - 1) / s.slabs;
  for (let k = 0; k < s.levels.length - 1; k++) for (let j = 0; j < s.n; j++) {
    const i = (j + 1) % s.n, slab = Math.floor(k / perSlab), a = s.sides[k], b = s.sides[k + 1], pit = s.pocket((j + 0.5) * TAU / s.n, (s.levels[k] + s.levels[k + 1]) / 2), zone = pit > 0.42 ? 'hole' : row.rind && (slab === 0 || slab === s.slabs - 1) && pit < 0.2 ? 'line' : bed(slab);
    tri(a[j], b[j], b[i], zone); tri(a[j], b[i], a[i], zone);
  }
  // hairlines along the beds
  const lines = s.beds && !row.soft && plain() < 2 ? row.fine ?? 1 : 0;
  for (let q = 0; q < s.slabs; q++) for (let line = 0; line < lines; line++) {
    const lo = s.bounds[q], hi = s.bounds[q + 1], t0 = lo + (hi - lo) * (lines === 1 ? 0.78 : 0.38 + line * 0.42), t1 = min(hi, t0 + (hi - lo) * (s.id === 'travertine' ? 0.08 : 0.037)), at = (j, t) => { const f = s.onSide(j * TAU / s.n, t); return f.point.addScaledVector(f.normal, 0.00025); };
    for (let j = 0; j < s.n; j++) rough.quad(at(j, t0), at(j, t1), at(j + 1, t1), at(j + 1, t0), 'line');
  }
}

/* ------------------------------------------------------------------ what lies in it */
/** the place of something on the surface, turned by `a` and sunk by `deep` */
function seat({ point, normal }, a, deep) {
  const n = normal.clone().normalize(), u = V(1, 0, 0).projectOnPlane(n); if (u.lengthSq() < 0.01) u.set(0, 0, 1).projectOnPlane(n); u.normalize();
  return new THREE.Matrix4().makeBasis(u, n, new THREE.Vector3().crossVectors(u, n).normalize()).multiply(new THREE.Matrix4().makeRotationY(a)).setPosition(point.clone().addScaledVector(n, deep));
}
function pebble(r, seed, fine) {
  const rng = randomFor(seed), size = [r * (0.87 + rng() * 0.34), r * (0.69 + rng() * 0.29), r * (0.7 + rng() * 0.48)], phase = rng() * TAU, g = new THREE.IcosahedronGeometry(1, fine || plain() > 1 ? 0 : 1), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + 0.055 * sin(x * 7.1 + y * 4.3 - z * 5.7 + phase) + 0.025 * cos(x * 13.4 - y * 8.1 + z * 9.2); a.setXYZ(i, x * size[0] * k, y * size[1] * k, z * size[2] * k); }
  return g;
}
const SHARD = [[-0.85, -0.65, -0.72], [0.7, -0.7, -0.58], [0.82, -0.48, 0.71], [-0.64, -0.67, 0.88], [-0.7, 0.7, -0.45], [0.32, 0.93, -0.66], [0.86, 0.46, 0.47], [-0.58, 0.6, 0.75]];
function shard(r, seed) {
  const rng = randomFor(seed), size = [r * (0.91 + rng() * 0.5), r * (0.78 + rng() * 0.31), r * (0.7 + rng() * 0.54)], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(SHARD.flatMap((v) => v.map((q, i) => q * size[i])), 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0]);
  return g;
}
/** a ribbed shell, whole or a piece of one */
function shell(into, r, seed, broken, fine, put) {
  const rng = randomFor(seed), around = fine ? [20, 14, 8][plain()] : [12, 8, 6][plain()], out = fine ? 5 - plain() : 3 - (plain() > 0), spread = broken ? 0.65 + rng() * 1.05 : 2.28, inner = broken ? 0.2 + rng() * 0.25 : 0, thick = max(0.00035, r * 0.043), ribs = fine ? 12 : 9;
  const at = (u, a, low) => { const wave = cos(a * ribs), q = r * u * (1 + 0.035 * wave * u ** 4); return put(V(sin(a) * q, r * (0.2 * sin(PI * u) + 0.025 * wave * u + 0.035 * (1 - cos(a)) * u) + (low ? -thick : 0), cos(a) * q - r * 0.43)); };
  const rows = (low) => Array.from({ length: out + 1 }, (_, i) => Array.from({ length: around + 1 }, (_, j) => at(inner + (1 - inner) * i / out, -spread / 2 + spread * j / around, low))), A = rows(false), B = rows(true);
  for (let k = 1; k <= out; k++) for (let j = 0; j < around; j++) { into.quad(A[k - 1][j], A[k][j], A[k][j + 1], A[k - 1][j + 1], j % 3 === 0 ? 'fossil' : 'shell'); if (fine || broken) into.quad(B[k - 1][j + 1], B[k][j + 1], B[k][j], B[k - 1][j], 'fossil'); }
  for (let j = 0; j < around; j++) into.quad(A[out][j], B[out][j], B[out][j + 1], A[out][j + 1], 'shell');
  for (const [j, turn] of [[0, 1], [around, 0]]) for (let k = 1; k <= out; k++) if (turn) into.quad(A[k - 1][j], B[k - 1][j], B[k][j], A[k][j], 'fossil'); else into.quad(A[k][j], B[k][j], B[k - 1][j], A[k - 1][j], 'fossil');
}
const KINDS = { galena: ['cubic', 0.5, ['#8794a2', '#dde5eb', '#404a59', '#b2c2cc']], pyrites: ['cubic', 0.5, ['#bd993f', '#f2d882', '#76602d', '#d9bd66']], garnet: ['dodecahedral', 0.5, ['#7d2a38', '#b9565f', '#43202e', '#8d3a46']], ruby: ['rhombohedral', 0.81, ['#b31d2b', '#e0606a', '#6d1320', '#c93a48']], schorl: ['tourmaline', 0.2, ['#1c1d20', '#3b3d42', '#0d0e10', '#2a2c30', '#17181a']] };
/** pebbles, splinters, shells, grains and crystals in the surface */
function stones(s, c, much, { matt, metal, clear }) {
  const [many, kind, size] = s.row.stones ?? [0], rng = randomFor(s.seed + 9137), count = Math.round(many * much * (kind === 'grain' ? [1, 0.5, 0][plain()] : plain() > 1 && many > 30 ? 0.5 : 1)), there = [], tight = ['rounded', 'angular', 'pea'].includes(kind) ? 0.78 : 0.5, shells = kind === 'shell' || kind === 'smallShell';
  for (let i = 0; i < count; i++) {
    const r = size * (0.66 + rng() * 0.66); let place = null;
    for (let tries = 0; tries < 20 && !place; tries++) { const q = rng() < (kind === 'shell' ? 0.57 : 0.48) ? s.onTop(Math.sqrt(rng()) * 0.79, rng() * TAU) : s.onSide(rng() * TAU, 0.17 + rng() * 0.65); if (!there.some((o) => o.point.distanceToSquared(q.point) < ((o.r + r) * tight) ** 2)) place = q; }
    if (!place) continue;
    there.push({ point: place.point.clone(), r });
    const a = rng() * TAU, seed = s.seed * 101 + i * 71;
    if (shells) { const m = seat(place, a, -r * 0.028); shell(matt, r, seed, kind === 'shell' ? rng() > 0.3 : rng() > 0.65, false, (p) => p.applyMatrix4(m)); } else if (kind === 'angular') matt.add(shard(r, seed), ['warm', 'dark', 'light'][i % 3], seat(place, a, -r * 0.38));
    else if (kind === 'pyrite') metal.add(new THREE.BoxGeometry(r * 1.3, r, r * 1.05).rotateZ(rng() * 0.5), i % 3 === 0 ? 'warm' : 'seam', seat(place, a, -r * 0.22));
    else if (KINDS[kind]) { const [shape, wide, [main, tip, shadow, band, core]] = KINDS[kind], h = r * (kind === 'schorl' ? 3.4 : 1.7), f = crystal(shape, h, h * wide, { crystal: main, tip, shadow, band, core: core ?? tip }, rng, '', true); (kind === 'ruby' || kind === 'garnet' ? clear : metal).add(f.geometry(), '', seat(place, a, -h * (kind === 'schorl' ? 0.55 : 0.42)).multiply(new THREE.Matrix4().makeRotationZ((rng() - 0.5) * (kind === 'schorl' ? 1.9 : 1)))); } else {
      const fine = kind === 'grain'; matt.add(pebble(r, seed, fine), fine ? ['line', 'bed', 'seam'][i % 3] : kind === 'pea' ? ['warm', 'light', 'warm', 'bed'][i % 4] : ['light', 'dark', 'warm'][i % 3], seat(place, a, -r * (kind === 'pea' ? 0.35 : 0.49)));
    }
  }
}
/** a thin round line along a way over the surface */
function seam(into, zone, r, way, steps) {
  const n = max(6, Math.round(steps / (plain() + 1))), sides = plain() ? 4 : 5, at = Array.from({ length: n + 1 }, (_, i) => way(i / n)), rows = at.map((p, i) => {
    const t = (at[i + 1] ?? p).clone().sub(at[i - 1] ?? p).normalize(), u = new THREE.Vector3().crossVectors(t, abs(t.y) < 0.9 ? UP : V(1, 0, 0)).normalize(), v = new THREE.Vector3().crossVectors(u, t);
    return Array.from({ length: sides }, (_, k) => p.clone().addScaledVector(u, cos(k * TAU / sides) * r).addScaledVector(v, sin(k * TAU / sides) * r));
  });
  for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; into.quad(rows[i][k], rows[i + 1][k], rows[i + 1][j], rows[i][j], zone); }
}
function seams(s, matt) {
  const { row } = s; if (plain() > 1) return;
  for (let i = 0; i < row.seams; i++) {
    const r = (['breccia', 'limestone'].includes(s.id) ? 0.00115 : 0.00065) * (1 + s.wear * 0.2);
    seam(matt, s.id === 'coal' && i === 1 ? 'hole' : 'seam', r, i === 0 && s.id !== 'coal' ? (t) => { const x = s.x + (t - 0.5) * s.w * 0.73, z = s.z + s.d * (0.11 * sin(t * 4.7 + s.seed * 0.1) + 0.13 * (t - 0.5)); return V(x, s.on(x, z).y + r * 0.06, z); } : (t) => { const f = s.onSide(PI * 0.5 + i * 0.58 + 0.17 * sin(t * 6.4 + s.seed * 0.2), 0.08 + t * 0.84); return f.point.addScaledVector(f.normal, r * 0.06); }, 38);
  }
  // the ridges where flint breaks like glass
  if (row.scars && row.rind) for (let i = 0; i < 3; i++) { const q = 0.026 + i * 0.014; seam(matt, i ? 'bed' : 'line', 0.00042, (t) => { const a = -0.5 + t * 2.2, x = s.x - 0.026 + cos(a) * q, z = s.z - 0.027 + sin(a) * q * 0.83; return V(x, s.on(x, z).y + 0.0001, z); }, 25); }
  // mud that dried
  if (row.cracks) for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.3; seam(matt, 'hole', 0.00045 + s.wear * 0.00025, (t) => { const d = 0.008 + t * 0.046, x = s.x + cos(a) * d + 0.003 * sin(t * 8), z = s.z - 0.027 + sin(a) * d; return V(x, s.on(x, z).y - 0.0001, z); }, 20); }
}
function ammonite(into, r, put) {
  const n = [96, 56, 30][plain()], sides = [8, 6, 5][plain()], turns = PI * 4.6, rows = [];
  for (let i = 0; i <= n; i++) {
    const a = turns * i / n, q = r * Math.exp((a - turns) * 0.16), tube = q * 0.47 * (1 + (plain() ? 0 : 0.065 * cos(i * PI))), t = V(0.16 * cos(a) - sin(a), 0, 0.16 * sin(a) + cos(a)).normalize(), m = V(cos(a) * q, 0.001, sin(a) * q);
    rows.push(Array.from({ length: sides }, (_, j) => put(m.clone().addScaledVector(V(t.z, 0, -t.x), cos(j * TAU / sides) * tube).addScaledVector(UP, sin(j * TAU / sides) * tube * 0.47))));
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; into.quad(rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k], i % 4 === 0 ? 'shell' : 'fossil'); }
  for (const [row, turn, zone] of [[rows[0], 1, 'fossil'], [rows[n], 0, 'hole']]) { const mid = row.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(sides); for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; if (turn) into.tri(mid, row[k], row[j], zone); else into.tri(mid, row[j], row[k], zone); } }
}
function fern(into, long, put) {
  const stem = (t) => V(sin(t * 2) * long * 0.065, 0.0008, (t - 0.5) * long), lift = V(0, 0.00022, 0);
  const strip = (way, width, n, zone) => { for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, a = way(t0), b = way(t1), d = b.clone().sub(a).normalize(), q = V(d.z, 0, -d.x), p = (m, k) => put(m.clone().addScaledVector(q, k)), ac = put(a.clone().add(lift)), bc = put(b.clone().add(lift)); into.quad(p(a, width(t0)), p(b, width(t1)), bc, ac, zone); into.quad(ac, bc, p(b, -width(t1)), p(a, -width(t0)), zone); } };
  strip(stem, (t) => 0.00052 * (1 - t * 0.65), plain() ? 9 : 18, 'fossil');
  for (let i = 0; i < 11; i++) for (const side of [-1, 1]) {
    const t = 0.1 + i * 0.073, root = stem(t + (side > 0 ? 0.016 : 0)), span = long * (0.11 + 0.11 * sin(PI * t)), way = (u) => V(root.x + side * span * (u - 0.12 * u * u), 0.0007 + 0.0002 * sin(PI * u), root.z + long * 0.13 * u + long * 0.035 * sin(PI * u));
    strip(way, (u) => long * 0.02 * sin(PI * u), plain() ? 3 : 5, 'shell'); if (!plain()) strip(way, (u) => 0.00017 * (1 - u), 5, 'fossil');
  }
}
/** what once lived in the mud, pressed into the top */
function fossils(s, much, matt) {
  const [kind, often] = s.row.fossil ?? ['', 0], rng = randomFor(s.seed + 733), hoped = much * 2.4 * often, count = Math.floor(hoped) + (rng() < hoped % 1 ? 1 : 0);
  for (let i = 0; i < count; i++) {
    const phase = s.seed * 0.14 + i * 2.45, out = count > 1 ? 0.15 : 0.07, x = s.x + cos(phase) * s.w * out, z = s.z + sin(phase) * s.d * out, a = rng() * TAU, co = cos(a), si = sin(a), put = (lift) => (p) => { const wx = x + p.x * co - p.z * si, wz = z + p.x * si + p.z * co; return p.set(wx, s.on(wx, wz).y + p.y + lift, wz); };
    if (kind === 'ammonite' && i === 0) ammonite(matt, 0.021, put(-0.0008)); else if (kind === 'plant') fern(matt, i === 0 ? 0.07 : 0.054, put(0.00005)); else shell(matt, s.id === 'chert' ? 0.011 : i === 0 ? 0.023 : 0.017, s.seed + i * 17, false, true, put(0.0002));
  }
}

/* ------------------------------------------------------------------ stands, trays and labels */
const LOOKS = {
  natural: { plinth: '#25323a', pad: '#47534f', rim: '#b79a62', label: '#eee8d8', ink: '#29373b', accent: '#986c42', fade: null },
  weathered: { plinth: '#455852', pad: '#647169', rim: '#abbcb0', label: '#e1e6d9', ink: '#263630', accent: '#7e9684', fade: ['#c9c8b7', 0.22] },
  vintage: { plinth: '#40372f', pad: '#5a4f40', rim: '#b18c53', label: '#dfcfaf', ink: '#3b3027', accent: '#947140', fade: ['#c4a376', 0.16] },
};
const board = solid({ roughness: 0.6, photo: 'wood-black' }), felt = solid({ roughness: 0.95, photo: { id: 'cloth-fleece', scale: 0.6 } }), brass = solid({ roughness: 0.34, metalness: 0.75 }), paper = solid({ roughness: 0.78 });
const flat = new THREE.Matrix4().makeRotationX(-PI / 2);
/** text lying on a plate: x, z is where its line begins */
function letter(into, c, text, x, y, z, height, zone, more) { const f = new Facets(c); write(f, text, 0, 0, 0, height, zone, more); if (f.at.length) into.add(f.geometry(), '', new THREE.Matrix4().makeTranslation(x, y, z).multiply(flat)); }
function display(g, width, depth, cols, rows, c, family, all) {
  const wood = new Facets(c), gold = new Facets(c), words = new Facets(c), { title, under } = family, left = -width / 2 + 0.049, back = -depth / 2, y = 0.0535, level = plain();
  plate(wood, width, depth, 0.032, 0, 0.014, 0, 0.028, 0.003, 'plinth'); plate(wood, width - 0.022, depth - 0.022, 0.006, 0, 0.046, 0, 0.02, 0.001, 'plinth');
  for (const x of [-1, 1]) for (const z of [-1, 1]) post(wood, 0.021, 0.024, 0.014, x * (width / 2 - 0.078), 0, z * (depth / 2 - 0.078), 'pad');
  inlay(gold, width, depth, 0.028, 0.0075, 0.0112, 0.0522, 'rim');
  // hoops to carry it by
  const hoop = new THREE.Shape(), hole = new THREE.Path(), corners = (path, w, h, r) => { path.moveTo(-w / 2 + r, -h / 2); for (const [x, y, sx, sy] of [[w / 2, -h / 2, -1, 1], [w / 2, h / 2, -1, -1], [-w / 2, h / 2, 1, -1], [-w / 2, -h / 2, 1, 1]]) { const on = sx === sy; path.lineTo(x + (on ? 0 : sx * r), y + (on ? sy * r : 0)); path.quadraticCurveTo(x, y, x + (on ? sx * r : 0), y + (on ? 0 : sy * r)); } };
  corners(hoop, 0.182, 0.192, 0.04); corners(hole, 0.16, 0.17, 0.029); hoop.holes.push(hole);
  const bent = new THREE.ExtrudeGeometry(hoop, { depth: 0.008, bevelEnabled: level < 1, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1, curveSegments: [8, 4, 2][level] }).translate(0, 0, -0.004);
  for (const side of [-1, 1]) { gold.add(bent, 'rim', new THREE.Matrix4().makeRotationY(PI / 2).setPosition(side * (width / 2 - 0.025), 0.153, 0)); for (const z of [-0.059, 0.059]) post(gold, 0.011, 0.013, 0.013, side * (width / 2 - 0.025), 0.052, z, 'rim', 12); }
  const line = (x, z, w, d) => gold.quad([x - w / 2, y, z - d / 2], [x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], 'rim');
  for (let k = 1; k < cols; k++) line(-cols * 0.17 + k * 0.34, back + 0.155 + rows * 0.175, 0.0012, rows * 0.35 - 0.018);
  letter(words, c, title, left, y, back + 0.077, cols === 1 ? 0.022 : 0.029, 'label', { most: width - 0.1 });
  if (level < 2) letter(words, c, under, left, y, back + 0.105, cols === 1 ? 0.0085 : 0.011, 'rim', { most: width - 0.1 });
  if (cols > 1 && level < 2) { letter(words, c, `${all} HAND SAMPLES`, width / 2 - 0.052, y, back + 0.073, 0.014, 'rim', { align: 'right' }); letter(words, c, 'GEOLOGICAL STUDY SERIES', width / 2 - 0.052, y, back + 0.103, 0.0075, 'label', { align: 'right' }); }
  // a scale of 20 cm
  const z = depth / 2 - 0.029; line(0, z, 0.2, 0.00085);
  if (level < 2) for (let i = 0; i <= 20; i++) { const major = i % 5 === 0, h = major ? 0.01 : 0.005; line(-0.1 + i * 0.01, z - h / 2, 0.00075, h); if (major && !level) letter(words, c, String(i), -0.1 + i * 0.01, y, z + 0.011, 0.0055, 'label', { align: 'center' }); }
  if (!level) letter(words, c, 'CM', 0.117, y, z + 0.011, 0.0055, 'rim');
  lay(g, board, wood); lay(g, brass, gold); lay(g, paper, words);
}
const spoken = (id) => id.replace(/-/g, ' ').toUpperCase();
function label(g, s, cell, c, number) {
  const z = cell + 0.115, pad = new Facets(c), card = new Facets({ ...c, own: s.c.rock }), y = 0.0558;
  plate(pad, 0.292, 0.244, 0.005, s.x, 0.052, s.z, 0.022, 0.0006, 'pad'); lay(g, felt, pad);
  plate(card, 0.288, 0.059, 0.003, s.x, 0.0525, z, 0.007, 0.0004, 'label');
  card.quad([s.x - 0.1, y, z - 0.0227], [s.x - 0.1, y, z - 0.0213], [s.x + 0.138, y, z - 0.0213], [s.x + 0.138, y, z - 0.0227], 'own');
  post(card, 0.0106, 0.0106, 0.0009, s.x - 0.12, 0.0553, z, 'accent', 20);
  if (plain() < 2) letter(card, c, String(number).padStart(2, '0'), s.x - 0.12, 0.0565, z + 0.004, 0.0081, 'label', { align: 'center' });
  letter(card, c, spoken(s.id), s.x + 0.018, y + 0.0002, z - 0.001, 0.013, 'ink', { align: 'center', most: 0.225 });
  if (plain() < 2) letter(card, c, s.row.caption, s.x + 0.018, y + 0.0002, z + 0.016, 0.0062, 'ink', { align: 'center', most: 0.222 });
  lay(g, paper, card);
}
/** the card in the last place of a tray */
function legend(g, x, z, c, lines) {
  const card = new Facets(c); plate(card, 0.288, 0.3, 0.003, x, 0.0525, z, 0.01, 0.0004, 'label');
  const y = 0.0562; letter(card, c, lines[0], x - 0.122, y, z - 0.108, 0.0135, 'accent', { most: 0.244 });
  if (plain() < 2) lines.slice(1).forEach((text, i) => letter(card, c, text, x - 0.122, y, z - 0.07 + i * 0.03, 0.0098, 'ink', { most: 0.244 }));
  lay(g, paper, card);
}

/* ------------------------------------------------------------------ pieces */
const ZONES = ['rock', 'bed', 'line', 'light', 'dark', 'warm', 'shell', 'fossil', 'seam', 'hole'];
function sample(g, id, x, base, z, c, p, color) {
  const row = ROWS[id], s = new Body(id, x, base, z, p), fade = (hex) => (c.fade ? mix(hex, ...c.fade) : hex), shades = Object.fromEntries(recoloured(row.colours, color).map((hex, i) => [ZONES[i], fade(hex)])), f = () => new Facets(shades); s.c = shades;
  const rough = f(), sawn = f(), matt = f(), metal = f(), clear = f(), grains = row.grains && { ...row.grains, ...Object.fromEntries(['second', 'third'].filter((k) => row.grains[k]).map((k) => { const [hex, share] = row.grains[k]; return [k, [fade(recoloured([row.colours[0], hex], color)[1]), share]]; })) };
  faces(s, shades, rough, sawn); stones(s, shades, (p.stones ?? 0.6) / 0.6, { matt, metal, clear }); seams(s, matt); fossils(s, p.fossils ?? 0.35, matt);
  const [gloss, shine = 0] = row.gloss ?? [0.92], made = (more) => (row.glass ? gem({ clear: row.glass, roughness: gloss, cell: 0.05 }) : rock(grains, { roughness: gloss, metalness: shine, ...more }));
  lay(g, made(row.photo && { photo: { id: row.photo[0], scale: row.photo[1] } }), rough, row.glass ? 0 : 38); lay(g, made({ roughness: min(gloss, 0.2) }), sawn);
  lay(g, solid({ roughness: 0.82 }), matt, 30); lay(g, solid({ roughness: 0.28, metalness: 0.85 }), metal); lay(g, gem({ roughness: 0.16, clear: 0.55, cell: 0.008 }), clear);
  // a crust of round lobes, as malachite and manganese grow
  if (row.crust) {
    const rng = randomFor(s.seed + 41), [main, tip, shadow, band] = row.crust.map(fade), dark = id === 'manganese-ore';
    for (let i = 0; i < 5; i++) { const spot = i < 3 ? s.onTop(0.2 + rng() * 0.42, i * 2.1 + rng()) : s.onSide(0.7 + i * 0.55, 0.55 + rng() * 0.2), q = s.h * (0.16 + rng() * 0.12), n = mesh(g, dark ? solid({ roughness: 0.4, metalness: 0.5 }) : solid({ roughness: 0.3 }), crystal('botryoidal', q * 0.8, q, { crystal: main, tip, shadow, band, core: tip }, rng, dark ? '' : 'malachite', true).geometry(80)); seat(spot, rng() * TAU, -q * 0.12).decompose(n.position, n.quaternion, n.scale); }
  }
  return s;
}
const SEED = range(1, 1, 999, 1, 'Variation', 'Another sample of the same rock.'), WEAR = range(0.35, 0, 1, 0.05, 'Worn', 'How round its edges and how deep its hollows are.');
const one = (family, id) => {
  const row = ROWS[id], ids = Object.keys(family.rows);
  return {
    finishes: Object.fromEntries(Object.entries(LOOKS).map(([name, c]) => [name, { primary: row.colours[0], ...c }])),
    own: {
      ...(row.beds && { beds: range(row.beds, 1, 12, 1, 'Beds', 'How many layers it has.') }),
      ...(row.stones && { stones: range(0.6, 0, 1, 0.05, { shell: 'Shells', smallShell: 'Shells', galena: 'Galena', pyrites: 'Pyrite', pyrite: 'Pyrite', garnet: 'Garnets', ruby: 'Cinnabar crystals', schorl: 'Tourmaline' }[row.stones[1]] ?? 'Stones and grains', 'How much of it lies in the rock.') }),
      ...(row.fossil && { fossils: range(0.35, 0, 1, 0.05, 'Fossils', 'How many fossils there are.') }),
      wear: WEAR, sawn: toggle(!!row.sawn, 'Sawn face', 'A face that is sawn and polished, which shows the grain.'), stand: toggle(true, 'Stand', 'A stand with its name and a scale.'), seed: SEED,
    },
    make(g, c, p) {
      if (!p.stand) { sample(g, id, 0, 0, 0, c, p, c.primary); return; }
      display(g, 0.46, 0.55, 1, 1, c, family, 1); const cell = 0.055, s = sample(g, id, 0, 0.058, cell - 0.03, c, p, c.primary); label(g, s, cell, c, ids.indexOf(id) + 1);
    },
  };
};
const tray = (family) => ({
  finishes: Object.fromEntries(Object.entries(LOOKS).map(([name, c]) => [name, { primary: c.plinth, ...c }])), own: { wear: WEAR, seed: SEED },
  make(g, c, p) {
    const ids = Object.keys(family.rows), look = { ...c, plinth: c.primary }, width = 1.48, depth = 1.25, cellOf = (i) => [((i % 4) - 1.5) * 0.34, -depth / 2 + 0.155 + (Math.floor(i / 4) + 0.5) * 0.35];
    display(g, width, depth, 4, 3, look, family, ids.length);
    ids.forEach((id, i) => { const [x, cell] = cellOf(i), s = sample(g, id, x, 0.058, cell - 0.03, look, p); label(g, s, cell, look, i + 1); });
    if (family.key) { const [x, cell] = cellOf(11); legend(g, x, cell - 0.005, look, family.key); }
  },
});
export const { createAsset, getSchema, params, PIECES } = pieces({
  ...Object.fromEntries(Object.entries(FAMILIES).map(([name, family]) => [`${name}-tray`, tray(family)])),
  ...Object.fromEntries(Object.values(FAMILIES).flatMap((family) => Object.keys(family.rows).map((id) => [id, one(family, id)]))),
});
