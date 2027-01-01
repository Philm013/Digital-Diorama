/*
 * Minerals for a cabinet: 31 of them in the shapes their crystals grow in, on a piece of the rock they come from, with a
 * stand and a placard that gives formula, crystal system and hardness.
 * Generated geometry, palettes and lettering: MIT.
 */
import * as THREE from 'three';
import { mesh, pieces, plain } from '../furniture/kit.mjs';
import { along, ASPECT, choice, clamp, crystal, Facets, gem, inlay, lay, lowest, plate, post, randomFor, range, recoloured, rock, solid, splinter, stroke, TAU, toggle, V, write } from './kit.mjs';

// name, formula, crystal system, hardness, kind of crystal, its width for its height; the colours of its faces, its tips,
// its shaded faces, its bands (and its core); then how it looks and grows where that is not the usual
const M = (label, formula, system, hardness, kind, aspect, colours, more = {}) => ({ label, formula, system, hardness, kind, aspect, colours, grows: 'matrix', clear: 0.5, roughness: 0.2, metalness: 0, host: ['#514d4c', '#80776b', '#302e30', '#c2b7a3'], ...more });
const PALE = ['#aaa294', '#d6cbb8', '#726d67', '#e6ddc8'];
export const MINERALS = {
  quartz: M('Rock crystal', 'SiO2', 'Trigonal', '7', 'quartz', 0.17, ['#c7e2ed', '#f0f8fb', '#799dad', '#e0e9e8'], { clear: 0.98 }),
  amethyst: M('Amethyst', 'SiO2', 'Trigonal', '7', 'quartz', 0.215, ['#8d58cc', '#cbb0ee', '#503075', '#e5d8ed'], { clear: 0.86, host: ['#48414c', '#756776', '#29272f', '#b8acbc'] }),
  citrine: M('Citrine', 'SiO2', 'Trigonal', '7', 'quartz', 0.18, ['#dda739', '#ffe7a0', '#956224', '#f5dab2'], { clear: 0.88 }),
  'smoky-quartz': M('Smoky quartz', 'SiO2', 'Trigonal', '7', 'quartz', 0.165, ['#76675c', '#bdac94', '#393641', '#d2c6b6'], { clear: 0.78 }),
  'rose-quartz': M('Rose quartz', 'SiO2', 'Trigonal', '7', 'massive', 0.66, ['#dc91a8', '#f8d3dc', '#a76888', '#efbbc8'], { grows: 'single', clear: 0.5, roughness: 0.3 }),
  'milky-quartz': M('Milky quartz', 'SiO2', 'Trigonal', '7', 'quartz', 0.235, ['#d8e1df', '#fff9ed', '#a3b5bc', '#ebe7db'], { clear: 0.35, roughness: 0.29 }),
  chalcedony: M('Chalcedony', 'SiO2', 'Trigonal', '6.5-7', 'botryoidal', 0.84, ['#8fbcc9', '#d5e9e9', '#567f99', '#b0d6de'], { grows: 'cluster', clear: 0.34, roughness: 0.24 }),
  calcite: M('Calcite', 'CaCO3', 'Trigonal', '3', 'rhombohedral', 0.81, ['#dec18b', '#fff0c7', '#a38960', '#eee0ba'], { clear: 0.65, glows: ['#ff9874', 0.35] }),
  fluorite: M('Fluorite', 'CaF2', 'Cubic', '4', 'cubic', 0.5, ['#987bcc', '#d8c5ef', '#604b99', '#8bcab5'], { clear: 0.83, glows: ['#7772ff', 0.55] }),
  halite: M('Halite', 'NaCl', 'Cubic', '2-2.5', 'hopper', 0.5, ['#e7b9a9', '#fff0df', '#bd8e92', '#f6d6c2'], { clear: 0.9, glows: ['#ff965b', 0.15], host: ['#a69685', '#d3c4ad', '#72695e', '#ece1cb'] }),
  gypsum: M('Gypsum', 'CaSO4.2H2O', 'Monoclinic', '2', 'bladed', 0.2, ['#d5ded8', '#f6f4df', '#a2b7bb', '#e6e8dc'], { clear: 0.86 }),
  pyrite: M('Pyrite', 'FeS2', 'Cubic', '6-6.5', 'cubic', 0.5, ['#bd993f', '#f2d882', '#76602d', '#d9bd66'], { clear: 0, metalness: 0.83, roughness: 0.23, host: ['#43474b', '#707477', '#272c32', '#b4aaa0'] }),
  galena: M('Galena', 'PbS', 'Cubic', '2.5', 'cubic', 0.5, ['#8794a2', '#dde5eb', '#404a59', '#b2c2cc'], { clear: 0, metalness: 0.88, roughness: 0.2 }),
  garnet: M('Garnet', 'Fe3Al2(SiO4)3', 'Cubic', '6.5-7.5', 'dodecahedral', 0.5, ['#963547', '#d3777b', '#4d2438', '#b95760'], { clear: 0.45, host: ['#696569', '#9d9494', '#403f45', '#d0c6bc'] }),
  tourmaline: M('Tourmaline', 'Na(Li,Al)3Al6(BO3)3Si6O18(OH)4', 'Trigonal', '7-7.5', 'tourmaline', 0.155, ['#367c60', '#94c396', '#1c493c', '#e4e1b5', '#d77d9f'], { said: 'BOROSILICATE', clear: 0.59, host: ['#b6a997', '#e1d3b9', '#776f66', '#ece1cc'] }),
  beryl: M('Beryl', 'Be3Al2Si6O18', 'Hexagonal', '7.5-8', 'beryl', 0.23, ['#9cbd83', '#e3e9b4', '#5c8d69', '#c2d6a3'], { clear: 0.66, host: PALE }),
  mica: M('Mica', 'KAl2(AlSi3O10)(OH)2', 'Monoclinic', '2-2.5', 'mica', 1.7, ['#a18c67', '#ded7b7', '#625c4b', '#bfb398'], { said: 'MUSCOVITE', clear: 0.1, metalness: 0.38, roughness: 0.28, film: 0.35 }),
  sulfur: M('Sulfur', 'S', 'Orthorhombic', '1.5-2.5', 'bipyramidal', 0.35, ['#e8ce29', '#fff17a', '#a48c15', '#f4df4e'], { clear: 0.3, roughness: 0.29, host: ['#8a8070', '#bcb091', '#59584b', '#d7c780'] }),
  malachite: M('Malachite', 'Cu2CO3(OH)2', 'Monoclinic', '3.5-4', 'botryoidal', 0.88, ['#267e52', '#66b478', '#104c35', '#123f30'], { grows: 'cluster', clear: 0, roughness: 0.22, host: ['#695448', '#998168', '#3f3733', '#67a36a'] }),
  azurite: M('Azurite', 'Cu3(CO3)2(OH)2', 'Monoclinic', '3.5-4', 'azurite', 0.25, ['#2853b4', '#668bd9', '#172865', '#3a73cb'], { clear: 0.22, roughness: 0.24, host: ['#715b49', '#a08c6e', '#453b34', '#4e9461'] }),
  hematite: M('Hematite', 'Fe2O3', 'Trigonal', '5-6.5', 'hematite', 1.1, ['#4c5862', '#adbdc8', '#242d36', '#815b51'], { grows: 'radiating', clear: 0, metalness: 0.88, roughness: 0.24 }),
  magnetite: M('Magnetite', 'Fe3O4', 'Cubic', '5.5-6.5', 'octahedral', 0.5, ['#39434c', '#899aa6', '#1a232d', '#5d6b79'], { clear: 0, metalness: 0.76, roughness: 0.25 }),
  feldspar: M('Feldspar', 'KAlSi3O8', 'Triclinic', '6', 'feldspar', 0.42, ['#d29b88', '#f1ccaf', '#a06e66', '#e4bbaa'], { clear: 0.08, roughness: 0.39 }),
  olivine: M('Olivine', '(Mg,Fe)2SiO4', 'Orthorhombic', '6.5-7', 'olivine', 0.35, ['#9ba94b', '#dbe38b', '#5a7536', '#bec462'], { clear: 0.69, host: ['#484c45', '#737c63', '#292f2d', '#aaa780'] }),
  apatite: M('Apatite', 'Ca5(PO4)3F', 'Hexagonal', '5', 'apatite', 0.29, ['#43a6a6', '#a1dfd6', '#286879', '#72bfb4'], { clear: 0.65, glows: ['#eacb7b', 0.24] }),
  corundum: M('Corundum', 'Al2O3', 'Trigonal', '9', 'corundum', 0.37, ['#97839f', '#cec0cf', '#5f526e', '#b0a0b8'], { clear: 0.4 }),
  aquamarine: M('Aquamarine', 'Be3Al2Si6O18', 'Hexagonal', '7.5-8', 'beryl', 0.19, ['#76c3d7', '#c8edf0', '#428aa7', '#a5d9df'], { clear: 0.89, host: PALE }),
  emerald: M('Emerald', 'Be3Al2Si6O18', 'Hexagonal', '7.5-8', 'beryl', 0.27, ['#27895c', '#7bc690', '#15533e', '#50a674'], { clear: 0.6, host: ['#565958', '#8b9085', '#353b3b', '#d1d4b9'] }),
  ruby: M('Ruby', 'Al2O3', 'Trigonal', '9', 'corundum', 0.4, ['#b83c69', '#ee92ad', '#742443', '#d66d92'], { clear: 0.55, glows: ['#ff315e', 0.52], host: ['#b5aea3', '#e0d6c6', '#817b75', '#f0e4cf'] }),
  sapphire: M('Sapphire', 'Al2O3', 'Trigonal', '9', 'corundum', 0.37, ['#3e64b6', '#8ea9df', '#253967', '#6585c5'], { clear: 0.62 }),
  'desert-rose': M('Desert rose', 'CaSO4.2H2O', 'Monoclinic', '2', 'bladed', 0.46, ['#c6a679', '#e8d1a5', '#8e7455', '#d7bc91'], { grows: 'radiating', clear: 0, roughness: 0.79, host: ['#b09a78', '#d6c39d', '#7d715c', '#e2ceaa'] }),
};
const ALL = Object.keys(MINERALS);

const STANDS = {
  museum: { stand: '#232d38', trim: '#b99b62', placard: '#e8e2d1', ink: '#27313b' },
  vintage: { stand: '#433c35', trim: '#c39750', placard: '#ead8af', ink: '#493728' },
  slate: { stand: '#1b2934', trim: '#a5bcc6', placard: '#dce6e7', ink: '#213746' },
  gallery: { stand: '#ddd9d0', trim: '#a48958', placard: '#f2eee3', ink: '#343c43' },
};
const HABITS = { 'As in nature': null, 'Six-sided prisms': 'quartz', Cubes: 'cubic', 'Hopper cubes': 'hopper', Octahedra: 'octahedral', Rhombohedra: 'rhombohedral', 'Rhombic dodecahedra': 'dodecahedral', 'Pentagonal dodecahedra': 'pyritohedral', Plates: 'tabular', Blades: 'bladed', Needles: 'acicular', Bipyramids: 'bipyramidal', 'Dogteeth': 'dogtooth', Barrels: 'corundum', Grapes: 'botryoidal', Massive: 'massive' };
const GROWTH = { 'As in nature': null, 'On its rock': 'matrix', 'In a dense group': 'cluster', 'In a rosette': 'radiating', 'A single crystal': 'single' };
const OWN = {
  size: range(0.5, 0.12, 1.2, 0.01, 'Size (m)', 'How large the specimen is.'),
  habit: choice(Object.keys(HABITS), 'Shape of the crystals', 'The shape the mineral grows in, or another to compare it with.'),
  growth: choice(Object.keys(GROWTH), 'How they grow', 'On the rock, in a dense group, from one point, or a single crystal.'),
  density: range(6, 1, 10, 1, 'Crystals', 'How many crystals there are.'),
  clarity: range(0.7, 0, 1, 0.01, 'Clarity', 'How clear and how polished the crystals are.', 'colors'),
  matrix: range(0.55, 0, 1, 0.01, 'Rock', 'How much of the rock it grew on is left.'),
  turned: range(0, -180, 180, 1, 'Turned (°)', 'Turns the specimen on its stand.'),
  stand: toggle(true, 'Stand', 'A bevelled stand with a fine inlay.'),
  placard: toggle(true, 'Placard', 'A placard with its name, formula, crystal system and hardness.'),
  chips: toggle(true, 'Loose splinters', 'A few splinters beside the specimen.'),
  seed: range(2718, 1, 99999, 1, 'Variation', 'Another specimen of the same mineral.'),
};
const UV = { ultraviolet: toggle(false, 'Ultraviolet light', 'How the crystals glow under an ultraviolet lamp.', 'colors') };

/** the rock the crystals stand on: its height at (x, z), its extent and its shape */
function hostRock(size, amount, base, palette, seed) {
  const rx = size * (0.29 + 0.19 * Math.sqrt(amount)), rz = size * (0.205 + 0.1 * Math.sqrt(amount)), height = amount > 0 ? size * (0.035 + 0.13 * amount) : 0, back = -size * 0.11, phase = (seed % 997) * 0.013;
  const edge = (a) => 1 + 0.058 * Math.sin(a * 3 + phase) + 0.032 * Math.cos(a * 7 - phase * 0.6);
  const top = (x, z) => {
    if (amount <= 0) return base;
    const nx = x / rx, nz = (z - back) / rz, rho = clamp(Math.hypot(nx, nz) / edge(Math.atan2(nz, nx)), 0, 1);
    return base + height * (0.22 + 0.78 * Math.sqrt(Math.max(0, 1 - rho * rho)) + 0.038 * Math.sin(nx * 13 + phase) * Math.sin(nz * 11 - phase) * rho + 0.05 * Math.sin(nx * 21 - nz * 17 + phase) * rho);
  };
  const f = new Facets(palette);
  if (amount > 0) {
    const n = [40, 28, 18][plain()], rings = (plain() > 1 ? [0.45, 0.8, 1] : [0.19, 0.39, 0.59, 0.77, 0.91, 1]).map((share) => Array.from({ length: n }, (_, i) => { const a = i * TAU / n, r = share * edge(a), x = Math.cos(a) * rx * r, z = back + Math.sin(a) * rz * r; return [x, top(x, z), z]; }));
    const zone = (p, k) => (k >= rings.length - 1 ? 'dark' : Math.sin(p[0] / size * 43 + phase) + Math.cos(p[2] / size * 37 - phase) > 0.65 ? 'light' : 'rock'), last = rings[rings.length - 1], foot = last.map((p) => [p[0] * 0.93, base, back + (p[2] - back) * 0.93]), mid = [0, top(0, back), back];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; f.tri(mid, rings[0][j], rings[0][i], zone(rings[0][i], 0));
      for (let k = 0; k < rings.length - 1; k++) { f.tri(rings[k][i], rings[k][j], rings[k + 1][j], zone(rings[k][i], k)); f.tri(rings[k][i], rings[k + 1][j], rings[k + 1][i], zone(rings[k + 1][i], k)); }
      f.quad(last[i], last[j], foot[j], foot[i], i % 5 === 0 ? 'light' : 'dark'); f.tri([0, base, back], foot[i], foot[j], 'dark');
    }
    // veins that follow the rock
    for (let v = 0, many = plain() > 1 ? 0 : 1 + Math.round(amount * 3); v < many; v++) {
      const steps = plain() ? 12 : 24, at = Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps; return [rx * (-0.83 + 1.66 * t), back + rz * ((v - (many - 1) / 2) * 0.3 + Math.sin(t * 5.2 + v * 1.4 + phase) * 0.09)]; });
      for (let i = 0; i < steps; i++) {
        const a = at[i], b = at[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = size * (0.0012 + 0.00065 * Math.sin(i * 0.8 + v) ** 2), p = (q, side) => { const x = q[0] - (b[1] - a[1]) / l * w * side, z = q[1] + (b[0] - a[0]) / l * w * side; return [x, top(x, z) + size * 0.0007, z]; };
        f.quad(p(a, 1), p(b, 1), p(b, -1), p(a, -1), 'vein');
      }
    }
  }
  return { f, rx, rz, height, back, edge, top };
}

const FLAT = new Set(['cubic', 'hopper', 'dodecahedral', 'pyritohedral', 'rhombohedral', 'octahedral']);
function howMany(growth, kind, density) {
  let n = growth === 'cluster' ? 14 + density * 7 : growth === 'radiating' ? 8 + density * 5 : 3 + density * 3;
  if (FLAT.has(kind)) n *= 0.58;
  if (kind === 'massive') n *= 0.25;
  if (kind === 'mica' || kind === 'tabular') n *= 0.62;
  if (kind === 'botryoidal') n = Math.min(16, Math.round(n * 0.25));
  return growth === 'single' ? 1 : Math.max(2, Math.round(n));
}

/** the crystals on their rock, each a shape of its own: one that leads, those around it, and a fringe of small ones */
function grow(g, finish, id, { kind, aspect, growth, palette }, p, host, base) {
  const rng = randomFor(p.seed ^ 0x632BE59B), size = p.size, count = howMany(growth, kind, p.density), golden = Math.PI * (3 - Math.sqrt(5)), sheets = ['mica', 'tabular', 'hematite'].includes(kind) || id === 'desert-rose', crease = kind === 'botryoidal' ? 80 : 0;
  const stand = (x, z, axis, height, radius, root, small) => {
    const turn = along(axis, rng() * TAU), f = crystal(kind, height, radius, palette, rng, id, small), m = mesh(g, finish, f.geometry(crease));
    m.quaternion.copy(turn); m.position.set(x, Math.max(root, base - lowest(f, turn) + size * 0.00008), z);
  };
  for (let i = 0; i < count; i++) {
    const first = i === 0, t = count <= 1 ? 0 : i / (count - 1), rho = Math.sqrt(t), a = i * golden + (rng() - 0.5) * 0.28, axis = V(0, 1, 0);
    let x = first ? -size * 0.03 : Math.cos(a) * host.rx * 0.78 * rho, z = first ? host.back - size * 0.025 : host.back + Math.sin(a) * host.rz * 0.77 * rho;
    let share = first ? 1 : Math.min(0.81, 0.43 + 0.33 * (1 - rho) + rng() * 0.14);
    if (!first && i < 3) share = i === 1 ? 0.84 : 0.74;
    if (growth === 'radiating') {
      const lean = first ? 0 : 0.2 + 1.06 * rho, spread = size * (sheets ? 0.11 : 0.035) * rho;
      axis.set(Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean) * 0.78).normalize();
      x = Math.cos(a) * spread; z = host.back + Math.sin(a) * spread * 0.7;
      share = first ? 0.9 : 0.55 + rng() * 0.28; if (axis.z > 0) share *= 0.86;
    } else if (!first) { const lean = 0.07 + rho * 0.35 + rng() * 0.07; axis.set(Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean) * 0.8).normalize(); }
    if (growth === 'single') { x = 0; z = host.back; }
    const root = host.height > 0 ? base + (host.top(x, z) - base) * 0.8 : base, most = size * (growth === 'single' ? 0.31 : first ? 0.185 : 0.132) * (first ? 1 : 0.76 + rng() * 0.24);
    let height = Math.min((size * 0.84 - root) * share, most / aspect);
    if (kind === 'botryoidal') height *= 0.86;
    if (sheets && growth === 'radiating') height = Math.min(height, size * (0.055 + rng() * 0.033));
    stand(x, z, axis, height, height * aspect, root, plain() > 1);
  }
  if (growth === 'single' || !(host.height > 0) || plain() > 1) return;
  const fringe = Math.round((4 + p.density * 1.1) * p.matrix / (plain() + 1));
  for (let i = 0; i < (['botryoidal', 'massive'].includes(kind) ? Math.min(fringe, 4) : fringe); i++) {
    const a = i * golden + 0.7, d = (0.78 + rng() * 0.16) * host.edge(a), x = Math.cos(a) * host.rx * d, z = host.back + Math.sin(a) * host.rz * d, height = Math.min(size * (0.033 + rng() * 0.039), size * 0.035 / aspect);
    stand(x, z, V(Math.cos(a) * 0.19, 1, Math.sin(a) * 0.19).normalize(), height, height * aspect, base + (host.top(x, z) - base) * 0.88, true);
  }
}
function splinters(g, finish, id, { kind, growth, palette }, p, base) {
  if (!p.chips || growth === 'single') return;
  const size = p.size, rng = randomFor(p.seed ^ 0x9E3779B9), sheet = ['mica', 'hematite', 'tabular', 'bladed', 'azurite'].includes(kind), chips = { ...palette, crystal: palette.tip };
  for (let i = 0, n = plain() > 1 ? 2 : 3 + Math.floor(p.density * 0.5); i < n; i++) {
    const side = i % 2 ? 1 : -1, h = size * (0.035 + rng() * 0.031), f = splinter(kind, sheet ? h * 0.65 : h, h * (sheet ? 0.65 : ['cubic', 'hopper', 'rhombohedral'].includes(kind) ? 0.5 : 0.25), chips, rng, id);
    const turn = along(V(side * (0.6 + rng()), 0.2 + rng() * 0.2, rng() - 0.5), rng() * TAU), m = mesh(g, finish, f.geometry());
    m.quaternion.copy(turn); m.position.set(side * size * (0.48 + rng() * 0.055), base - lowest(f, turn) + size * 0.00012, size * (0.11 + Math.floor(i / 2) * 0.062 + rng() * 0.021));
  }
}

const matt = solid({ roughness: 0.66, photo: 'wood-black' }), brass = solid({ roughness: 0.34, metalness: 0.75 }), card = solid({ roughness: 0.7 });
/** the stand; returns the height of its top */
function stand(g, size, c) {
  const f = new Facets(c), trim = new Facets(c), foot = size * 0.008, top = foot + size * 0.04, w = size * 1.32;
  plate(f, w, size, size * 0.04, 0, foot, 0, size * 0.052, size * 0.005, 'stand');
  for (const x of [-1, 1]) for (const z of [-1, 1]) post(f, size * 0.023, size * 0.026, foot, x * size * 0.535, 0, z * size * 0.39, 'stand', 12);
  inlay(trim, w, size, size * 0.052, size * 0.015, size * 0.018, top + size * 0.0004, 'trim');
  lay(g, matt, f); lay(g, brass, trim);
  return top;
}
function placard(g, size, c, id, y) {
  const info = MINERALS[id], sign = new THREE.Group(), w = size * 0.79, h = size * 0.2, t = size * 0.0034, lean = 65 * Math.PI / 180, left = -w / 2 + size * 0.031, face = t / 2 + size * 0.0006, close = plain() < 2;
  sign.position.set(0, y + size * 0.005, size * 0.44); sign.rotation.x = -lean; g.add(sign);
  // (plates are laid flat; turned up they stand)
  const up = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, h / 2, 0), back = new Facets(c), front = new Facets(c), ink = new Facets(c), gold = new Facets(c), board = (f, W, H, D, r, z, zone) => { const q = new Facets(c); plate(q, W, H, D, 0, z, 0, r, size * 0.0006, zone); f.add(q.geometry(), zone, up); };
  board(back, w + size * 0.009, h + size * 0.006, t, size * 0.013, -t * 1.3, 'trim'); board(front, w, h, t, size * 0.01, -t / 2, 'placard');
  if (close) { write(ink, 'MINERAL ATLAS', left, h * 0.875, face, size * 0.012, 'ink'); write(ink, `${ALL.indexOf(id) + 1} / ${ALL.length}`, w / 2 - size * 0.029, h * 0.875, face, size * 0.011, 'ink', { align: 'right' }); }
  write(ink, info.label.toUpperCase(), left, h * 0.55, face, size * 0.043, 'ink', { most: w * 0.79 });
  write(ink, info.said ?? info.formula, left, h * 0.335, face, size * 0.021, 'ink', { most: w * 0.79, formula: !info.said });
  write(ink, `${info.system.toUpperCase()} / MOHS ${info.hardness}`, left, h * 0.112, face, size * 0.012, 'ink', { most: w * 0.86 });
  stroke(gold, [[left, h * 0.255], [w / 2 - size * 0.03, h * 0.255]], size * 0.0012, 'trim', face);
  if (close) {
    const x = w / 2 - size * 0.052, m = h * 0.47, r = size * 0.022, line = (...pts) => stroke(gold, pts, size * 0.0012, 'trim', face);
    line([x, m + r * 1.8], [x + r, m + r * 0.65], [x + r, m - r * 0.7], [x, m - r], [x - r, m - r * 0.7], [x - r, m + r * 0.65], [x, m + r * 1.8]); line([x, m + r * 1.8], [x, m + r * 0.45], [x, m - r]); line([x - r, m + r * 0.65], [x, m + r * 0.45], [x + r, m + r * 0.65]);
  }
  // the wedges it leans on
  const wedge = new Facets(c);
  for (const side of [-1, 1]) {
    const x = side * w * 0.34, half = size * 0.011, dz = h * Math.sin(lean) * 0.76, dy = h * Math.cos(lean) * 0.76 - t * 1.4, p = [-half, half].flatMap((k) => [[x + k, 0, -size * 0.012], [x + k, 0, -dz], [x + k, dy, -dz]]);
    wedge.tri(p[0], p[2], p[1], 'stand'); wedge.tri(p[3], p[4], p[5], 'stand'); wedge.quad(p[1], p[2], p[5], p[4], 'stand'); wedge.quad(p[2], p[0], p[3], p[5], 'stand'); wedge.quad(p[0], p[1], p[4], p[3], 'stand');
  }
  lay(sign, brass, back); lay(sign, card, front); lay(sign, card, ink); lay(sign, brass, gold);
  const legs = lay(sign, matt, wedge); legs.rotation.x = lean;
}

const piece = (id) => {
  const info = MINERALS[id], finishes = Object.fromEntries(Object.entries(STANDS).map(([name, s]) => [name, { primary: info.colours[0], ...s }]));
  return {
    finishes, own: { ...OWN, ...(info.glows && UV) },
    make(g, c, p) {
      const growth = GROWTH[p.growth] ?? info.grows, kind = HABITS[p.habit] ?? info.kind, aspect = kind === info.kind ? info.aspect : ASPECT[kind] ?? 0.2, size = p.size, [main, tip, shadow, band, core = tip] = recoloured(info.colours, c.primary);
      const [rockColour, light, dark, vein] = info.host, palette = { crystal: main, tip, shadow, band, core }, amount = growth === 'single' ? 0 : p.matrix;
      const clear = info.clear * (0.35 + 0.65 * p.clarity), rough = clamp(info.roughness + (1 - p.clarity) * (info.metalness > 0.5 ? 0.1 : 0.24) - 0.05, 0.06, 0.95), glow = p.ultraviolet && info.glows ? { emissive: info.glows[0], emissiveIntensity: info.glows[1], day: 1 } : {};
      const finish = info.clear || info.film ? gem({ roughness: rough, metalness: info.metalness, clear, cell: size * 0.12, film: info.film ?? 0, ...glow }) : solid({ roughness: rough, metalness: info.metalness });
      const base = p.stand ? stand(g, size, c) : 0, all = new THREE.Group(), host = hostRock(size, amount, base, { rock: rockColour, light, dark, vein }, p.seed);
      all.rotation.y = p.turned * Math.PI / 180; g.add(all);
      lay(all, rock({ size: size * 0.012, second: [light, 0.22], third: [dark, 0.14], glint: 0.25 }, { roughness: 0.93, photo: { id: 'rock-jointed', scale: size * 0.35 } }), host.f, 50);
      grow(all, finish, id, { kind, aspect, growth, palette }, p, host, base); splinters(all, finish, id, { kind, growth, palette }, p, base);
      if (p.placard) placard(g, size, c, id, base);
    },
  };
};
export const { createAsset, getSchema, params, PIECES } = pieces(Object.fromEntries(ALL.map((id) => [id, piece(id)])));
