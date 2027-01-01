import type { Part } from '../assets/ranges.ts';
import type { EnvDoc } from '../core/types.ts';
import type { Landform, Mark, RegionPlan } from './types.ts';
import { heightIn, heightsOf } from './words.ts';
import { fits, worksById } from './works.ts';

/**
 * The kinds of country a region can be. Each is a real place with the plants, animals and buildings that belong
 * together there: nothing from another continent, no palace beside a hut, no bear without woods to live in. Everything
 * else about a region (where a plant grows, where a village stands) follows from its land.
 */

/** a range with soft edges: nothing below the first number or above the last, everything between the middle two */
export type Band = [number, number, number, number];

/** a kind of plant (or rock) in a community: how many stand on 100 m² where they do best */
export type Stand = [asset: string, n: number, how?: {
  /** sizes, from the smallest to the largest */
  s?: [number, number];
  /** 0 evenly spread … 1 in tight groups with bare ground between them */
  clump?: number;
  /** metres to the next one of its size (left out: from how wide it is) */
  r?: number;
  params?: Record<string, unknown>;
}];

/** plants that grow together, and where: each band is one thing about the ground they need */
export interface Community {
  id: string;
  name: string;
  /** its colour on the map */
  colour: string;
  /** 0 the lowest land … 1 the highest */
  alt?: Band;
  /** 0 dry … 1 standing in water */
  wet?: Band;
  /** rise over run */
  steep?: Band;
  /** metres from the sea (under it, and so below 0: metres from the shore) */
  sea?: Band;
  /** metres of sea water over it: what grows on the sea floor has one, what grows on land has none */
  deep?: Band;
  /** 0 open country … 1 deep in the woods */
  wood?: Band;
  /** −1 in the shade of a hill … 1 facing the sun */
  sun?: Band;
  /** how readily it takes hold where several could grow */
  w?: number;
  /** kinds of ground, and how much of each */
  ground: [string, number][];
  plants: Stand[];
}

/** where an animal is found ('reef': where something grows on the sea floor) */
export type Haunt = 'open' | 'wood' | 'bank' | 'water' | 'deep' | 'high' | 'rock' | 'farm' | 'home' | 'beach' | 'sea' | 'reef' | 'tree' | 'sky' | 'flower' | 'log';
/** an animal of the country: how common it is, how many keep together, where they are (`kin`: who goes with the first of a herd, by turns: its mates, its young) */
export type Beast = [asset: string, share: number, herd: [number, number], where: Haunt, how?: { name?: string; params?: Record<string, unknown>; scale?: number; kin?: string[] }];

/** something people built: how likely, and settings of its own */
export type Built = [asset: string, share: number, params?: Record<string, unknown>];
/** a building that stands by itself, and what kind of spot it needs (`share` above 1: what the country is known by, which chooses first; of those with the same number, one) */
export type Outpost = [asset: string, spot: 'stream' | 'height' | 'summit' | 'lake' | 'headland' | 'shore' | 'marsh' | 'open' | 'wood' | 'river' | 'village' | 'snow', share: number, params?: Record<string, unknown>];

/** something to come upon far from any house: what it is, where it stands (`bank`: by fresh water; `sea`: afloat on it), and its own name, size and settings */
export type Sight = [asset: string, where: 'way' | 'height' | 'wood' | 'open' | 'shore' | 'bank' | 'sea', name?: string, scale?: number, params?: Record<string, unknown>];

export interface Place {
  id: string;
  name: string;
  emoji: string;
  /** the habitat template closest to it (its food web, its lessons, the land that could lie beyond it) */
  biome: string;
  /** where in the world it is, as one writes it in a sentence */
  where: string;
  /** one sentence for its card */
  about: string;
  /** the parts of the world it belongs to and the habitats found in it: whoever lives in both is at home here, beside those its own lists name (natives.ts) */
  realms: Part[];
  habitats: string[];
  /** what its plan starts from */
  plan: Partial<RegionPlan> & { land: Landform; height: number };
  /** the other forms its land can take */
  lands: Landform[];
  /** how much of the rain reaches its rivers: 0.1 desert … 1 temperate … 1.6 rainforest */
  rain: number;
  /** snow lies above this share of its height (left out: nowhere) */
  snow?: number;
  /** the ground of its steep rock, its loose slopes, its river banks and beds, its roads */
  rock: string;
  scree: string;
  bank: string;
  bed: string;
  road: string;
  beach?: string;
  strata: string;
  env: Partial<EnvDoc>;
  communities: Community[];
  /** how far from the sea (m) the salt wind lets no trees grow */
  windy?: number;
  /** what lives on the floor of its sea, where its land has one */
  seas?: Community[];
  /** its sea is warm enough for a coral reef round the shore */
  reef?: boolean;
  /** plants of the water's edge and of still water */
  shore: Stand[];
  afloat: Stand[];
  rocks: Stand[];
  /** the settings of its boulders and crags, where its stone is not grey */
  stone?: Record<string, unknown>;
  wildlife: Beast[];
  homes: Built[];
  /** what a thing is called here, where that is not its name in the library */
  called?: Record<string, string>;
  /** what stands at the heart of a settlement, the first ones first */
  heart: Built[];
  /** a farm: its house, then its other buildings, the first ones first */
  farm: Built[];
  outposts: Outpost[];
  /** things beside houses, along streets, and in farmyards */
  yard: Built[];
  street: Built[];
  farmyard: Built[];
  /** the fence, wall or hedge round its fields and gardens */
  bounds: Record<string, unknown>;
  bridge: { road: Record<string, unknown>; path: Record<string, unknown> };
  /** the trains that run there, on how large a land there is a railway from the start (m; `wild`: also where there is no village), and how steeply it climbs (left out: 2.5 in 100). Without it, no railway belongs there. */
  rail?: { from: number; wild?: boolean; train: Built; climb?: number };
  /** animals its people keep: how likely, and how many together */
  stock: [asset: string, share: number, herd: [number, number], name?: string][];
  /** the ground round its houses (left out: grass) */
  green?: string;
  /** the ground at those places of work that lie in the green (left out: grass or a meadow, as they say) */
  turf?: string;
  /** places of work and of leisure that are at home here (works.ts), the most typical first */
  works: string[];
  /** what its people drive, and the share of homes that have one standing beside them */
  cars: Built[];
  parked: number;
  /** what else passes on its main road; and whether people drive on the left */
  through?: Built[];
  left?: boolean;
  /** what they go out on the water with */
  boats: Built[];
  /** minerals, rocks and things of the beach that are really found here */
  finds: string[];
  /** what marks its wild stretches */
  sights: Sight[];
  /** what its farmers grow: the ground of the field and the plants in it */
  fields: { id: 'pasture' | 'hay' | 'crop' | 'plough' | 'orchard' | 'rows' | 'paddy'; ground: string; share: number; plants?: Stand[] }[];
}

const VAN: Built = ['vehicle/delivery-van', 0.4], LORRY: Built = ['vehicle/box-truck', 0.5], MOTORHOME: Built = ['vehicle/motorhome', 0.3], BUS: Built = ['vehicle/city-bus', 0.8];
/* ---------- communities that many countries share, with their own species ---------- */
type Where = Pick<Community, 'alt' | 'wet' | 'steep' | 'sea' | 'wood' | 'sun' | 'deep' | 'w'>;
const zone = (id: string, name: string, colour: string, where: Where, ground: [string, number][], plants: Stand[]): Community => ({ id, name, colour, ...where, ground, plants });
const IN: Band = [0.42, 0.56, 1, 1], OUT: Band = [0, 0, 0.44, 0.6], DAMP: Band = [0.34, 0.5, 1, 1.2], DRY: Band = [-1, -1, 0.42, 0.62];
const rocks = (n: number, small = 1): Stand[] => [['rock/boulder', 0.5 * n, { s: [0.12, 0.42], clump: 0.6 }], ['rock/cluster', 0.14 * n, { s: [0.2, 0.5 * small], clump: 0.6 }], ['rock/shard', 0.18 * n, { s: [0.12, 0.4], clump: 0.7 }]];
const old = (asset: string, name: string, where: Sight[1] = 'open', scale = 1.45): Sight => [asset, where, name, scale, { seed: 3 }];
const VIEW: Sight = ['thing/bench', 'way', 'Bench with a view'], SIGN: Sight = ['thing/signpost', 'way'], LOGS: Sight = ['thing/log-pile', 'wood'], TABLE: Sight = ['thing/picnic-table', 'bank'], FIRE: Sight = ['thing/campfire', 'bank'], ERRATIC: Sight = ['rock/cluster', 'open', 'Glacial boulders', 1.2], CRAG: Sight = ['rock/crag', 'height'], HIVES: Sight = ['thing/beehives', 'open'];
const REEDS: Stand[] = [['plant/reeds', 9, { s: [0.4, 0.8], clump: 0.7 }]];
const LILIES: Stand[] = [['plant/water-lilies', 1.4, { s: [0.4, 0.75], clump: 0.75 }]];
const T: [number, number] = [0.75, 1.15], YOUNG: [number, number] = [0.35, 0.65];

/* ---------- the sea floor: what lives there goes by the depth of the water and by how far out it lies ---------- */
const ANY = 1e6, outFrom = (m: number): Band => [-ANY, -ANY, -m * 1.5, -m];
const bed = (id: string, name: string, colour: string, where: Where, ground: [string, number][], plants: Stand[] = []) => zone(id, name, colour, { deep: [-1, -1, ANY, ANY], ...where }, ground, plants);
const SAND_FLOOR = bed('sand', 'Sandy sea floor', '#b9ad86', { w: 0.6 }, [['sand', 4], ['seabed', 1.6], ['shells', 0.5]]);
const SEAGRASS = (name: string, deepest: number, n = 9) => bed('seagrass', name, '#6ba277', { deep: [0.6, 1, deepest * 0.8, deepest], sea: [-ANY, -ANY, -7, -4], steep: [0, 0, 0.16, 0.3], w: 0.95 }, [['seagrass', 6], ['sand', 1]], [['plant/seagrass', n, { s: [0.8, 1.5], clump: 0.25 }]]);
const KELP = (n: number, plants: Stand[] = []) => bed('kelp', 'Kelp forest', '#8a8340', { deep: [1.3, 2.2, 8, 9.5], sea: [-80, -52, -3, -1], w: 1 }, [['kelpbed', 4], ['algae', 1.4], ['rock', 0.8]], [['plant/sugar-kelp', n, { s: [0.8, 1.7], clump: 0.4 }], ...plants]);
const WRACK = bed('wrack', 'Wrack and rock pools', '#9a8f4c', { deep: [-1, -1, 1, 1.7], steep: [0.1, 0.18, 9, 9], w: 1.1 }, [['algae', 2], ['rock', 1.6], ['mussels', 1]], [['plant/rockweed', 7, { s: [0.7, 1.4], clump: 0.5 }], ['plant/sea-lettuce', 3, { clump: 0.6 }]]);
const COOL_SEA = [SAND_FLOOR, SEAGRASS('Eelgrass meadow', 4.5), KELP(7, [['plant/red-seaweed', 2.2, { clump: 0.6 }], ['rock/seaweed-boulders', 0.3, { s: [0.5, 1], clump: 0.6 }]]), WRACK];
/** a warm sea: a sandy lagoon with seagrass, then the reef, whose crest and slope have corals of their own */
const reefSea = (heads: Stand[], crest: Stand[], slope: Stand[]) => [
  bed('lagoon', 'Coral sand', '#d8cc9a', { w: 0.6 }, [['sand', 6], ['seabed', 1], ['rubble', 0.6]], heads), SEAGRASS('Seagrass meadow', 3.4),
  bed('crest', 'Reef crest', '#cf8f66', { deep: [0.2, 0.45, 1.4, 1.9], sea: outFrom(11), w: 1.5 }, [['coralline', 3], ['reef', 2.4], ['algae', 0.6]], crest),
  bed('slope', 'Reef slope', '#a8627c', { deep: [1.9, 2.6, 8.4, 9.3], sea: outFrom(17), w: 1.3 }, [['reef', 4], ['rubble', 1], ['coralline', 0.8]], slope),
];

/* ---------- fences ---------- */
const DRY_STONE = { style: 'dryStone', height: 1.05 }, HEDGE = { style: 'hedge', height: 1.3 }, RAILS = { style: 'ranch', height: 1.25 }, WATTLE = { style: 'wattle', height: 1.1 }, PICKET = { style: 'picket', height: 1 }, WIRE = { style: 'wire', height: 1.15 }, BAMBOO = { style: 'bamboo', height: 1.2 };

export const PLACES: Place[] = [
  {
    id: 'vale', name: 'River valley', emoji: '🏞️', biome: 'grassland', where: 'Northern Europe', about: 'Water meadows, hedged fields and oak woods, with a village beside the river.',
    realms: ['europe', 'northern-europe'], habitats: ['grassland', 'forest', 'wetland', 'garden'],
    plan: { land: 'valley', height: 34, rugged: 0.35, river: 2, lakes: 0.35, woods: 0.4, flowers: 0.6, rocks: 0.2, wildlife: 0.55, people: 3, farming: 0.6 }, lands: ['valley', 'hills', 'plains'],
    rain: 1, rock: 'rock', scree: 'soil', bank: 'mud', bed: 'gravel', road: 'track', strata: 'loam', env: { water: 'lake', backdrop: 'meadow', season: 'summer', time: 10 },
    communities: [
      zone('water-meadow', 'Water meadow', '#7fae5a', { wet: DAMP, wood: OUT, steep: [0, 0, 0.12, 0.25] }, [['meadow', 5], ['grass', 3], ['marsh', 0.8]], [['tree/willow', 0.16, { s: T }], ['plant/dandelions', 3, { clump: 0.5 }], ['plant/clover', 2.5, { clump: 0.4 }], ['plant/daisies', 1.6, { clump: 0.5 }]]),
      zone('wet-wood', 'Willow and birch carr', '#4f7a4a', { wet: DAMP, wood: IN, w: 0.95 }, [['forest', 2.4], ['marsh', 1.6], ['moss', 1.6], ['grass', 1.4]], [['tree/willow', 1.3, { s: T }], ['tree/birch', 1.4, { s: T }], ['tree/shrub', 1.6], ['plant/bracken', 2.5, { clump: 0.6 }], ['plant/moss', 2, { clump: 0.6 }], ['feature/log', 0.1]]),
      zone('oak-wood', 'Oak wood', '#3f6b36', { wood: IN, wet: DRY, alt: [-1, -1, 0.72, 0.95] }, [['forest', 3], ['moss', 1.8], ['grass', 2]], [['tree/oak', 1.25, { s: T }], ['tree/broadleaf', 0.8, { s: T }], ['tree/birch', 0.35, { s: T }], ['tree/cherry', 0.12], ['tree/shrub', 1.5, { clump: 0.3 }], ['plant/bracken', 3.5, { clump: 0.6 }], ['plant/bluebells', 7, { clump: 0.85 }], ['plant/foxglove', 0.8, { clump: 0.7 }], ['fungi/porcini', 0.35, { clump: 0.8 }], ['feature/log', 0.14]]),
      zone('beech-hanger', 'Beech and birch hillside', '#547f3c', { wood: IN, alt: [0.35, 0.6, 1, 1.2], w: 0.95 }, [['forest', 3.4], ['moss', 1.2], ['grass', 2], ['rock', 0.2]], [['tree/broadleaf', 1.6, { s: T }], ['tree/birch', 0.9, { s: T }], ['tree/shrub', 0.9], ['plant/bracken', 4, { clump: 0.6 }], ['plant/foxglove', 1, { clump: 0.7 }], ['feature/log', 0.1]]),
      zone('pasture', 'Pasture', '#93bb62', { wood: OUT, wet: DRY, alt: [-1, -1, 0.6, 0.85] }, [['grass', 5], ['meadow', 2.4]], [['tree/oak', 0.035, { s: [0.95, 1.2] }], ['tree/shrub', 0.12, { clump: 0.6 }], ['plant/daisies', 2, { clump: 0.6 }], ['plant/clover', 1.6, { clump: 0.6 }], ['plant/dandelions', 1.2, { clump: 0.6 }]]),
      zone('downland', 'Downland', '#b3c173', { wood: OUT, alt: [0.42, 0.66, 1, 1.2], w: 0.95 }, [['meadow', 4], ['grass', 2.4], ['dry', 1]], [['tree/shrub', 0.3, { clump: 0.7 }], ['plant/poppies', 1.8, { clump: 0.75 }], ['plant/daisies', 1.8, { clump: 0.6 }], ['plant/lavender-shrub', 0.3, { clump: 0.8 }], ['tree/birch', 0.04, { s: YOUNG }]]),
    ],
    shore: [...REEDS, ['tree/willow', 0.9, { s: T, clump: 0.4 }], ['plant/moss', 1]], afloat: LILIES, rocks: rocks(0.5),
    wildlife: [['mammal/stoat', 0.7, [1, 1], 'open'], ['mammal/fallowDeer', 3, [3, 6], 'open'], ['mammal/rabbit', 3, [2, 4], 'open'], ['mammal/hare', 1.5, [1, 2], 'open'], ['mammal/fox', 1.4, [1, 1], 'wood'], ['mammal/badger', 1.2, [1, 2], 'wood'], ['mammal/boar', 1, [2, 3], 'wood'], ['mammal/squirrel', 1.4, [1, 2], 'wood'], ['mammal/hedgehog', 1, [1, 1], 'home'], ['mammal/otter', 1, [1, 2], 'bank', { name: 'Otter' }], ['bird/heron', 1.4, [1, 1], 'bank'], ['bird/kingfisher', 1, [1, 1], 'bank'], ['bird/swan', 1.4, [2, 2], 'water'], ['bird/duck', 1.6, [2, 4], 'water'], ['wild/barn-owl', 1, [1, 1], 'farm'], ['bird/robin', 1.2, [1, 2], 'home'], ['bird/sparrow', 1.4, [2, 4], 'home'], ['bird/crow', 1.2, [2, 4], 'farm'], ['bird/woodpecker', 1, [1, 1], 'tree'], ['wild/honeybee', 0.8, [1, 2], 'flower'], ['wild/bumblebee', 0.7, [1, 2], 'flower'], ['wild/stag-beetle', 0.6, [1, 1], 'log'], ['wild/common-toad', 0.7, [1, 1], 'bank'], ['mammal/cat', 0.7, [1, 1], 'home'], ['mammal/dog', 0.6, [1, 1], 'home'], ['mammal/mouse', 0.8, [1, 2], 'farm'], ['wild/seven-spot-ladybird', 0.5, [1, 2], 'flower'], ['water/duck-family', 0.6, [1, 1], 'water']],
    homes: [['building/cottage', 4], ['building/tudor-house', 2], ['building/house', 2], ['building/terrace', 1.2], ['building/semi', 0.6], ['building/farmhouse', 0.8, { walls: 'rubble' }]],
    heart: [['building/church', 1], ['building/pub', 1], ['building/market-square', 0.8], ['building/shop', 1], ['building/school', 0.6], ['building/market-hall', 0.5], ['building/playground', 0.5]],
    farm: [['building/farmhouse', 1, { walls: 'brick' }], ['building/barn', 1], ['building/hay-barn', 0.8], ['building/stable', 0.6], ['building/granary', 0.5], ['building/dovecote', 0.4], ['building/oast-house', 0.3]],
    outposts: [['building/watermill', 'stream', 1], ['building/smock-mill', 'height', 0.7], ['building/ruined-abbey', 'river', 0.5], ['building/castle', 'summit', 0.55], ['building/stone-circle', 'height', 0.5], ['building/boathouse', 'lake', 0.6], ['building/bird-hide', 'lake', 0.6], ['building/sheepfold', 'height', 0.5], ['building/folly', 'wood', 0.3]],
    yard: [['thing/flower-bed', 2], ['thing/bird-bath', 1], ['thing/log-pile', 1], ['thing/planter', 1], ['thing/garden-pond', 0.6], ['thing/raised-bed', 1.2], ['thing/insect-hotel', 0.7], ['thing/beehives', 0.6]],
    street: [['thing/signpost', 1], ['thing/bench', 2], ['thing/post-box', 0.8], ['thing/phone-box', 0.6], ['thing/lamp-post', 2.4], ['thing/stone-well', 0.7]],
    farmyard: [['thing/haystack', 1.4], ['thing/hay-bales', 1.6], ['thing/farm-cart', 1], ['thing/trough', 1.2], ['thing/hen-coop', 0.8], ['thing/sacks', 0.6], ['thing/log-pile', 0.7]],
    stock: [['mammal/draftHorse', 0.6, [1, 2]], ['mammal/sheep', 3, [5, 9]], ['mammal/cow', 2.4, [3, 6]], ['mammal/horse', 0.9, [1, 3]], ['mammal/pig', 0.6, [2, 4]], ['bird/rooster', 0.8, [2, 5]]],
    bounds: HEDGE, bridge: { road: { type: 'arches', masonry: 'rubble' }, path: { type: 'timber' } },
    rail: { from: 256, train: ['vehicle/regional-train', 1] },
    works: ['camp', 'quarry', 'solar', 'wind', 'marina', 'landing', 'airfield', 'depot', 'stone-works', 'robot-farm', 'fort', 'relief', 'forward-base'],
    cars: [['vehicle/crossover', 2], ['vehicle/strada', 1.6], ['vehicle/pulse', 1.4], ['vehicle/sedan', 1], ['vehicle/linea', 1], ['vehicle/bicycle', 0.8], ['vehicle/city-bike', 0.8], ['vehicle/delivery-van', 0.5], ['vehicle/motorcycle', 0.3]], parked: 0.6,
    through: [VAN, LORRY, MOTORHOME, BUS],
    boats: [['thing/dinghy', 2], ['human/kayak', 1], ['vehicle/houseboat', 0.8]],
    finds: ['geology/chalk', 'geology/chert', 'geology/limestone', 'geology/coquina', 'geology/calcite', 'geology/pyrite', 'geology/sandstone'],
    sights: [old('tree/oak', 'Old oak'), ['thing/standing-stone', 'height'], VIEW, SIGN, LOGS, HIVES, TABLE],
    fields: [{ id: 'pasture', ground: 'grass', share: 3 }, { id: 'crop', ground: 'crop', share: 2.4, plants: [['plant/poppies', 0.8, { clump: 0.8 }]] }, { id: 'plough', ground: 'soil', share: 1 }, { id: 'hay', ground: 'dry', share: 1, plants: [['thing/hay-bales', 0.35, { s: [0.9, 1] }]] }, { id: 'orchard', ground: 'meadow', share: 0.9, plants: [['tree/apple', 2.6, { s: [0.7, 0.85] }]] }],
  },
  {
    id: 'woods', name: 'Autumn woods', emoji: '🍁', biome: 'forest', where: 'New England, USA', about: 'Maple and oak hills round a white village, with a covered bridge and a beaver pond.',
    realms: ['north-america', 'american-north', 'american-east', 'west-atlantic'], habitats: ['forest', 'wetland', 'grassland', 'garden', 'shore', 'headland'],
    plan: { land: 'hills', height: 30, rugged: 0.4, river: 1, lakes: 0.5, woods: 0.62, flowers: 0.4, rocks: 0.35, wildlife: 0.65, people: 2, farming: 0.35 }, lands: ['hills', 'valley', 'coast'],
    rain: 1, rock: 'rock', scree: 'forest', bank: 'gravel', bed: 'gravel', road: 'track', beach: 'shingle', strata: 'granite', env: { water: 'lake', backdrop: 'forest', season: 'autumn', time: 9.5 },
    communities: [
      zone('swamp', 'Beaver meadow', '#6f9a56', { wet: DAMP, wood: OUT }, [['meadow', 3], ['marsh', 2.4], ['grass', 1]], [['plant/goldenrod', 4, { clump: 0.6 }], ['plant/milkweed', 2, { clump: 0.6 }], ['tree/shrub', 0.5, { clump: 0.6 }]]),
      zone('maple-bottom', 'Red maple bottom', '#a85f3a', { wet: DAMP, wood: IN }, [['forest', 5], ['moss', 1.4], ['marsh', 0.6]], [['tree/maple', 1.9, { s: T }], ['tree/birch', 0.8, { s: T }], ['plant/bracken', 5, { clump: 0.6 }], ['plant/moss', 2.5, { clump: 0.6 }], ['tree/shrub', 0.8], ['feature/log', 0.18]]),
      zone('hardwoods', 'Maple and oak wood', '#b5712e', { wood: IN, wet: DRY, alt: [-1, -1, 0.66, 0.9] }, [['forest', 7], ['moss', 0.5]], [['tree/maple', 1.6, { s: T }], ['tree/oak', 0.9, { s: T }], ['tree/birch', 0.5, { s: T }], ['tree/pine', 0.14, { s: [1, 1.25] }], ['tree/shrub', 1.1], ['plant/bracken', 3, { clump: 0.6 }], ['tree/blueberry', 1.4, { clump: 0.6 }], ['fungi/puffball', 0.3, { clump: 0.8 }], ['fungi/chanterelle', 0.4, { clump: 0.85 }], ['feature/log', 0.16]]),
      zone('pine-ridge', 'Pine and birch ridge', '#3f6245', { wood: IN, alt: [0.5, 0.72, 1, 1.2] }, [['forest', 4], ['moss', 1], ['rock', 0.8]], [['tree/pine', 1.3, { s: T }], ['tree/birch', 0.9, { s: T }], ['tree/spruce', 0.5, { s: T }], ['tree/blueberry', 2.6, { clump: 0.6 }], ['plant/moss', 1.6, { clump: 0.6 }]]),
      zone('field', 'Old field', '#b9a75a', { wood: OUT, wet: DRY }, [['meadow', 3], ['dry', 1.6], ['grass', 3]], [['plant/goldenrod', 3, { clump: 0.7 }], ['plant/milkweed', 1.5, { clump: 0.7 }], ['plant/coneflower', 0.8, { clump: 0.7 }], ['plant/daisies', 1.2, { clump: 0.6 }], ['tree/maple', 0.05, { s: T }], ['tree/apple', 0.04], ['tree/shrub', 0.2, { clump: 0.6 }]]),
    ],
    seas: COOL_SEA,
    shore: [...REEDS, ['tree/shrub', 1.4, { clump: 0.5 }], ['tree/birch', 0.7, { s: T }]], afloat: LILIES, rocks: rocks(1.2),
    wildlife: [['mammal/groundhog', 1, [1, 2], 'open'], ['mammal/moose', 0.6, [1, 1], 'bank'], ['mammal/deer', 3, [2, 4], 'wood'], ['mammal/blackBear', 1, [1, 2], 'wood'], ['mammal/raccoon', 1.4, [1, 2], 'bank'], ['mammal/fox', 1.2, [1, 1], 'open'], ['mammal/beaver', 1.4, [2, 2], 'bank'], ['mammal/otter', 1, [1, 2], 'bank'], ['mammal/skunk', 1, [1, 1], 'open'], ['wild/virginia-opossum', 0.8, [1, 1], 'wood'], ['wild/eastern-cottontail', 2.4, [1, 3], 'open'], ['wild/eastern-chipmunk', 1.4, [1, 2], 'wood'], ['wild/eastern-gray-squirrel', 1.4, [1, 2], 'wood'], ['bird/turkey', 1.4, [3, 5], 'open'], ['bird/owl', 0.9, [1, 1], 'tree'], ['bird/cardinal', 1, [1, 2], 'home'], ['wild/blue-jay', 1.2, [1, 2], 'tree'], ['wild/downy-woodpecker', 0.9, [1, 1], 'tree'], ['wild/american-robin', 1.1, [1, 2], 'home'], ['bird/duck', 1.2, [2, 4], 'water'], ['bird/eagle', 0.7, [1, 1], 'sky'], ['wild/eastern-box-turtle', 0.8, [1, 1], 'wood'], ['reptile/american-bullfrog', 0.8, [1, 1], 'bank'], ['wild/common-garter-snake', 0.7, [1, 1], 'open'], ['wild/monarch-butterfly', 0.9, [2, 3], 'flower'], ['wild/firefly', 0.4, [2, 3], 'open'], ['wild/pill-bug', 0.4, [1, 1], 'log']],
    homes: [['building/house', 3, { colorway: 'coastal' }], ['building/victorian', 1.6], ['building/farmhouse', 2, { walls: 'clapboard' }], ['building/bungalow', 1.2], ['building/log-cabin', 0.8]],
    heart: [['building/chapel', 1], ['building/school', 0.8], ['building/shop', 1], ['building/bandstand', 0.8], ['building/library', 0.5], ['building/fire-station', 0.5]],
    farm: [['building/farmhouse', 1, { walls: 'clapboard' }], ['building/barn', 1], ['building/silos', 0.8], ['building/stable', 0.6], ['building/hen-house', 0.6], ['building/shed', 0.6]],
    outposts: [['building/watermill', 'stream', 0.8], ['building/boathouse', 'lake', 0.9], ['building/log-cabin', 'lake', 0.9], ['building/fire-lookout', 'summit', 0.8], ['building/treehouse', 'wood', 0.5], ['building/sawmill', 'river', 0.6], ['building/picnic-shelter', 'open', 0.5], ['building/light-station', 'headland', 1]],
    yard: [['thing/log-pile', 1.6], ['thing/swings', 0.8], ['thing/picnic-table', 1], ['thing/flower-bed', 1], ['thing/bird-bath', 0.8], ['thing/raised-bed', 0.8]],
    street: [['thing/lamp-post', 2], ['thing/bench', 1.6], ['thing/post-box', 0.6], ['thing/signpost', 1], ['thing/flagpole', 0.6]],
    farmyard: [['thing/hay-bales', 1.6], ['thing/trough', 1], ['thing/farm-cart', 0.8], ['thing/log-pile', 1], ['thing/crates', 0.8]],
    stock: [['mammal/cow', 2.4, [3, 6]], ['mammal/horse', 1.4, [2, 3]], ['mammal/sheep', 1.2, [4, 6]], ['bird/rooster', 1, [3, 5]], ['mammal/pig', 0.6, [2, 4]]],
    bounds: RAILS, bridge: { road: { type: 'covered' }, path: { type: 'logs' } },
    rail: { from: 256, train: ['vehicle/regional-train', 1, { colorway: 'Overland Expedition' }] },
    works: ['timber', 'camp', 'landing', 'quarry', 'harbour', 'marina', 'wind', 'solar', 'airfield', 'depot', 'stone-works', 'relief', 'forward-base'],
    cars: [['vehicle/suv', 2], ['vehicle/strada', 1.8], ['vehicle/pickup', 1.4], ['vehicle/crossover', 1.2], ['vehicle/mountain-bike', 0.6], ['vehicle/convertible', 0.3], ['vehicle/delivery-van', 0.4]], parked: 0.7,
    through: [VAN, LORRY, MOTORHOME, BUS],
    boats: [['thing/dinghy', 1.4], ['vehicle/sailboat', 1], ['vehicle/speedboat', 0.5]],
    finds: ['geology/granite', 'geology/garnet', 'geology/mica', 'geology/schist', 'geology/marble', 'geology/beryl', 'geology/slate'],
    sights: [old('tree/maple', 'Old maple'), ['rock/cluster', 'wood', 'Glacial boulders', 1.2], VIEW, SIGN, LOGS, FIRE, TABLE],
    fields: [{ id: 'pasture', ground: 'grass', share: 3 }, { id: 'crop', ground: 'crop', share: 1.4 }, { id: 'orchard', ground: 'meadow', share: 1.6, plants: [['tree/apple', 2.6, { s: [0.7, 0.9] }]] }, { id: 'plough', ground: 'soil', share: 0.8 }],
  },
  {
    id: 'glen', name: 'Highland glen', emoji: '🏴', biome: 'mountain', where: 'the Scottish Highlands', about: 'Heather moors and old pines above a loch, with a castle on its rock and stone cottages.',
    realms: ['europe', 'atlantic-europe', 'east-atlantic'], habitats: ['mountain', 'forest', 'wetland', 'grassland', 'garden', 'shore', 'headland'],
    plan: { land: 'mountains', height: 62, rugged: 0.55, river: 1, lakes: 0.8, woods: 0.28, flowers: 0.4, rocks: 0.6, wildlife: 0.5, people: 1, farming: 0.15 }, lands: ['mountains', 'valley', 'hills', 'coast'],
    windy: 45, rain: 1.3, rock: 'rock', scree: 'scree', bank: 'shingle', bed: 'gravel', road: 'track', beach: 'shingle', strata: 'granite', env: { water: 'lake', backdrop: 'mountains', season: 'summer', weather: 'cloudy', time: 11 },
    communities: [
      zone('bog', 'Peat bog', '#7d7f4c', { wet: DAMP, wood: OUT, steep: [0, 0, 0.18, 0.35] }, [['moss', 4], ['marsh', 1.5], ['heath', 1]], [['plant/cotton-grass', 9, { clump: 0.6 }], ['plant/moss', 3, { clump: 0.5 }], ['tree/blueberry', 1, { clump: 0.6 }]]),
      zone('birch-wood', 'Birch wood', '#6c8f4d', { wood: IN, wet: [0.2, 0.36, 1, 1.2], alt: [-1, -1, 0.42, 0.6] }, [['forest', 3], ['moss', 2.4], ['grass', 1.4]], [['tree/birch', 2, { s: T }], ['plant/bracken', 5, { clump: 0.5 }], ['plant/moss', 2.6, { clump: 0.5 }], ['tree/shrub', 0.5], ['plant/bluebells', 3, { clump: 0.85 }], ['feature/log', 0.1]]),
      zone('pinewood', 'Old pinewood', '#47684a', { wood: IN, alt: [-1, -1, 0.55, 0.75] }, [['forest', 3], ['moss', 2], ['heath', 1.4]], [['tree/pine', 1.3, { s: [0.8, 1.2] }], ['tree/small-pine', 0.5], ['plant/heather', 9, { clump: 0.5 }], ['tree/blueberry', 3, { clump: 0.5 }], ['fungi/chanterelle', 0.3, { clump: 0.85 }]]),
      zone('pasture', 'Glen pasture', '#8fae5f', { wood: OUT, alt: [-1, -1, 0.2, 0.34], steep: [0, 0, 0.28, 0.5] }, [['grass', 5], ['meadow', 1.6]], [['plant/bracken', 1, { clump: 0.85 }], ['plant/clover', 1, { clump: 0.6 }], ['tree/birch', 0.03]]),
      zone('moor', 'Heather moor', '#84627c', { wood: OUT, alt: [0.12, 0.24, 0.74, 0.92] }, [['heath', 5], ['moss', 1.4], ['grass', 1.4]], [['plant/heather', 16, { clump: 0.35 }], ['plant/bracken', 1.4, { clump: 0.85 }], ['tree/blueberry', 1.2, { clump: 0.7 }]]),
      zone('tops', 'Bare tops', '#9a9a8c', { alt: [0.66, 0.84, 1, 1.2] }, [['scree', 2.4], ['moss', 2.4], ['rock', 1.4]], [['plant/reindeer-lichen', 2.4, { clump: 0.6 }], ['plant/moss', 1.4, { clump: 0.6 }]]),
    ],
    seas: COOL_SEA,
    shore: [['plant/reeds', 3, { s: [0.35, 0.6], clump: 0.85 }], ['tree/birch', 0.7, { s: T }]], afloat: [], rocks: rocks(2.6),
    wildlife: [['mammal/redDeer', 3, [3, 7], 'open'], ['mammal/pineMarten', 0.8, [1, 1], 'wood'], ['mammal/stoat', 0.6, [1, 1], 'high'], ['mammal/hare', 1.6, [1, 2], 'high'], ['mammal/fox', 1, [1, 1], 'open'], ['mammal/badger', 0.8, [1, 1], 'wood'], ['mammal/squirrel', 1.4, [1, 2], 'wood'], ['mammal/otter', 1.4, [1, 2], 'bank', { name: 'Otter' }], ['mammal/reindeer', 1, [3, 5], 'high'], ['bird/falcon', 0.8, [1, 1], 'sky'], ['bird/crow', 1.2, [2, 3], 'open'], ['bird/heron', 1, [1, 1], 'bank'], ['bird/duck', 1.2, [2, 4], 'water'], ['bird/swan', 1, [2, 2], 'water'], ['wild/barn-owl', 0.8, [1, 1], 'home'], ['bird/robin', 0.9, [1, 1], 'home'], ['wild/bumblebee', 0.8, [1, 2], 'flower'], ['bird/puffin', 1.4, [4, 7], 'beach'], ['wild/bottlenose-dolphin', 0.7, [2, 3], 'sea'], ['wild/common-toad', 0.5, [1, 1], 'bank'], ['mammal/dog', 0.5, [1, 1], 'farm']],
    homes: [['building/cottage', 3, { colorway: 'limestone' }], ['building/farmhouse', 1.4, { walls: 'rubble' }]],
    heart: [['building/chapel', 1], ['building/pub', 0.8], ['building/shop', 0.6]],
    farm: [['building/farmhouse', 1, { walls: 'rubble' }], ['building/sheepfold', 1], ['building/shed', 0.6], ['building/hay-barn', 0.5]],
    outposts: [['building/castle', 'lake', 2], ['building/castle', 'height', 2], ['building/keep', 'lake', 2], ['building/keep', 'height', 2], ['building/keep', 'headland', 1], ['building/ruined-tower', 'height', 0.7], ['building/stone-circle', 'height', 0.6], ['building/boathouse', 'lake', 0.9], ['building/mountain-hut', 'summit', 0.6], ['building/sheepfold', 'height', 0.6], ['building/light-station', 'headland', 0.8]],
    yard: [['thing/log-pile', 1.6], ['thing/stone-well', 0.7], ['thing/raised-bed', 0.8], ['thing/bench', 0.8]],
    street: [['thing/signpost', 1.4], ['thing/phone-box', 0.8], ['thing/post-box', 0.8], ['thing/bench', 1]],
    farmyard: [['thing/trough', 1.4], ['thing/haystack', 1.2], ['thing/log-pile', 1], ['thing/sacks', 0.6]],
    stock: [['mammal/sheep', 4, [6, 11]], ['mammal/highlandCow', 1.6, [2, 4]], ['mammal/horse', 0.5, [1, 2]]],
    bounds: DRY_STONE, bridge: { road: { type: 'arches', masonry: 'rubble', rise: 1.3 }, path: { type: 'stones' } },
    rail: { from: 384, wild: true, train: ['vehicle/regional-train', 1, { colorway: 'Signal Blue' }], climb: 0.03 },
    works: ['camp', 'landing', 'wind', 'harbour', 'quarry', 'timber', 'marina', 'relief'],
    cars: [['vehicle/bastion-110', 1.6], ['vehicle/strada', 1.4], ['vehicle/crossover', 1], ['vehicle/mountain-bike', 0.6], ['vehicle/ridge-quad', 0.8], ['vehicle/motorcycle', 0.4]], parked: 0.6,
    through: [VAN, LORRY, MOTORHOME, BUS], left: true,
    boats: [['thing/dinghy', 2], ['weather/fishing-boat', 1], ['human/kayak', 0.8]],
    finds: ['geology/gneiss', 'geology/schist', 'geology/quartzite', 'geology/garnet', 'geology/granite', 'geology/smoky-quartz', 'geology/agate'],
    sights: [old('tree/pine', 'Old Scots pine'), ['thing/standing-stone', 'height'], CRAG, ERRATIC, VIEW, SIGN],
    fields: [{ id: 'pasture', ground: 'grass', share: 5 }, { id: 'hay', ground: 'meadow', share: 1 }],
  },
  {
    id: 'alps', name: 'Alpine valley', emoji: '🏔️', biome: 'mountain', where: 'the Alps', about: 'Chalets and flower meadows under spruce slopes, cliffs and snow.',
    realms: ['europe', 'alps'], habitats: ['mountain', 'forest', 'grassland', 'wetland', 'garden'],
    plan: { land: 'mountains', height: 96, rugged: 0.72, river: 1, lakes: 0.55, woods: 0.45, flowers: 0.8, rocks: 0.6, wildlife: 0.45, people: 2, farming: 0.25 }, lands: ['mountains', 'valley'],
    rain: 1.2, snow: 0.74, rock: 'cliff', scree: 'scree', bank: 'shingle', bed: 'gravel', road: 'track', strata: 'granite', env: { water: 'glacier', backdrop: 'mountains', season: 'summer', time: 10.5 },
    communities: [
      zone('meadow', 'Hay meadow', '#9cc466', { wood: OUT, alt: [-1, -1, 0.3, 0.44], steep: [0, 0, 0.5, 0.75] }, [['meadow', 5], ['grass', 2]], [['plant/daisies', 4, { clump: 0.5 }], ['plant/dandelions', 3, { clump: 0.5 }], ['plant/clover', 2.4, { clump: 0.5 }], ['plant/lupines', 1.2, { clump: 0.7 }], ['tree/broadleaf', 0.05, { s: T }]]),
      zone('beck', 'Streamside wood', '#5f8a55', { wet: DAMP, steep: [0, 0, 0.4, 0.7] }, [['grass', 2.4], ['forest', 2], ['gravel', 0.8]], [['tree/birch', 0.7, { s: T }], ['tree/willow', 0.3, { s: T }], ['tree/shrub', 1.6, { clump: 0.5 }], ['plant/moss', 2, { clump: 0.5 }]]),
      zone('spruce', 'Spruce forest', '#2f5a41', { wood: IN, alt: [-1, -1, 0.48, 0.66], steep: [0, 0, 1, 1.4] }, [['forest', 5], ['moss', 1.6]], [['tree/spruce', 2.6, { s: [0.7, 1.2] }], ['tree/fir', 0.9, { s: T }], ['tree/broadleaf', 0.2, { s: T }], ['tree/small-fir', 0.8], ['tree/blueberry', 2.6, { clump: 0.6 }], ['plant/bracken', 1.6, { clump: 0.6 }], ['fungi/porcini', 0.35, { clump: 0.85 }], ['fungi/fly-agaric', 0.3, { clump: 0.85 }], ['feature/log', 0.12]]),
      zone('larch', 'Larch and stone pine', '#7f9a4e', { wood: [0.36, 0.48, 1, 1], alt: [0.38, 0.5, 0.66, 0.78], steep: [0, 0, 0.9, 1.3] }, [['grass', 2.4], ['heath', 1.4], ['forest', 1]], [['tree/larch', 1.1, { s: [0.6, 1.05] }], ['tree/small-pine', 0.5, { s: [0.6, 1] }], ['tree/blueberry', 2.6, { clump: 0.6 }], ['plant/heather', 3, { clump: 0.6 }]]),
      zone('alp', 'Alpine pasture', '#a9bd70', { alt: [0.34, 0.48, 0.74, 0.88], steep: [0, 0, 0.7, 1], wood: OUT }, [['meadow', 3], ['grass', 2.4], ['rock', 0.5]], [['plant/edelweiss', 3, { clump: 0.7, s: [1, 1.6] }], ['plant/purple-saxifrage', 1.6, { clump: 0.7 }], ['plant/daisies', 1.6, { clump: 0.6 }], ['plant/heather', 1.6, { clump: 0.7 }], ['tree/arctic-willow', 0.4, { clump: 0.6 }]]),
      zone('tops', 'High rock and scree', '#a6a49c', { alt: [0.68, 0.84, 1, 1.2] }, [['scree', 3], ['rock', 2], ['moss', 0.6]], [['plant/purple-saxifrage', 1, { clump: 0.7 }], ['plant/moss', 0.6, { clump: 0.7 }]]),
    ],
    shore: [['tree/shrub', 1, { clump: 0.6 }], ['plant/moss', 1.4]], afloat: [], rocks: rocks(3),
    wildlife: [['mammal/ibex', 2, [3, 6], 'rock'], ['mammal/redDeer', 1.6, [2, 4], 'wood'], ['mammal/pineMarten', 0.6, [1, 1], 'wood'], ['mammal/hare', 1.6, [1, 2], 'high'], ['mammal/fox', 1, [1, 1], 'open'], ['mammal/lynx', 0.7, [1, 1], 'wood'], ['mammal/bear', 0.5, [1, 1], 'wood'], ['mammal/wolf', 0.6, [2, 3], 'high'], ['mammal/squirrel', 1.4, [1, 2], 'wood'], ['mammal/badger', 0.7, [1, 1], 'wood'], ['mammal/boar', 0.9, [2, 3], 'wood'], ['bird/falcon', 1, [1, 1], 'sky'], ['bird/crow', 1, [2, 3], 'high'], ['bird/woodpecker', 0.9, [1, 1], 'tree'], ['bird/robin', 0.9, [1, 1], 'home'], ['bird/sparrow', 0.9, [2, 3], 'home'], ['bird/duck', 0.9, [2, 3], 'water'], ['wild/alpine-newt', 1, [1, 2], 'bank'], ['reptile/fire-salamander', 0.9, [1, 1], 'log'], ['wild/bumblebee', 0.8, [1, 2], 'flower'], ['wild/honeybee', 0.6, [1, 2], 'flower'], ['mammal/dog', 0.4, [1, 1], 'home']],
    homes: [['building/chalet', 4], ['building/farmhouse', 1, { walls: 'stucco' }], ['building/log-cabin', 0.8]],
    heart: [['building/church', 1], ['building/hotel', 0.7], ['building/shop', 0.7], ['building/fountain-plaza', 0.5]],
    farm: [['building/chalet', 1], ['building/hay-barn', 1], ['building/stable', 0.7], ['building/shed', 0.6]],
    outposts: [['building/mountain-hut', 'summit', 2], ['building/castle', 'height', 0.6], ['building/chapel', 'height', 0.7], ['building/boathouse', 'lake', 0.8], ['building/observatory', 'summit', 0.5], ['building/sawmill', 'river', 0.5], ['building/log-cabin', 'wood', 0.6]],
    yard: [['thing/log-pile', 2], ['thing/flower-bed', 1], ['thing/plant-pots', 1.2], ['thing/bench', 1], ['thing/trough', 0.6]],
    street: [['thing/lamp-post', 1.6], ['thing/bench', 1.6], ['thing/signpost', 1.4], ['thing/fountain', 0.4]],
    farmyard: [['thing/hay-bales', 1.4], ['thing/trough', 1.2], ['thing/farm-cart', 0.8], ['thing/log-pile', 1.4]],
    stock: [['mammal/domesticGoat', 1, [3, 5]], ['mammal/cow', 4, [4, 7]], ['mammal/sheep', 1.2, [4, 8]], ['mammal/horse', 0.6, [1, 3]]],
    bounds: { style: 'ranch', height: 1.1 }, bridge: { road: { type: 'arches', masonry: 'ashlar' }, path: { type: 'timber' } },
    rail: { from: 256, train: ['vehicle/regional-train', 1], climb: 0.06 },
    works: ['camp', 'timber', 'landing', 'quarry', 'solar', 'marina', 'airfield', 'relief', 'stone-works'],
    cars: [['vehicle/strada', 1.8], ['vehicle/crossover', 1.4], ['vehicle/trail-4x4', 0.7], ['vehicle/mountain-bike', 1], ['vehicle/conversion-van', 0.5], ['vehicle/motorcycle', 0.5]], parked: 0.6,
    through: [VAN, LORRY, MOTORHOME, BUS],
    boats: [['thing/dinghy', 2], ['vehicle/sailboat', 0.8]],
    finds: ['geology/gneiss', 'geology/quartz', 'geology/smoky-quartz', 'geology/marble', 'geology/serpentinite', 'geology/fluorite', 'geology/mica'],
    sights: [old('tree/larch', 'Old larch'), VIEW, ['thing/trough', 'way', 'Water trough'], CRAG, LOGS, SIGN, HIVES],
    fields: [{ id: 'pasture', ground: 'meadow', share: 4 }, { id: 'hay', ground: 'dry', share: 1.4, plants: [['thing/haystack', 0.3]] }],
  },
  {
    id: 'mediterranean', name: 'Sunny hills', emoji: '🫒', biome: 'shore', where: 'the Mediterranean', about: 'Vineyards, lavender and cypress-lined lanes, whitewashed villas and very old stones.',
    realms: ['europe', 'mediterranean', 'east-atlantic'], habitats: ['shore', 'headland', 'forest', 'grassland', 'wetland', 'garden'],
    plan: { land: 'hills', height: 34, rugged: 0.45, river: 1, lakes: 0.1, woods: 0.3, flowers: 0.6, rocks: 0.45, wildlife: 0.4, people: 3, farming: 0.65 }, lands: ['hills', 'coast', 'valley', 'island'],
    rain: 0.5, rock: 'rock', scree: 'soil', bank: 'gravel', bed: 'gravel', road: 'track', beach: 'sand', strata: 'loam', env: { water: 'sea', backdrop: 'coast', season: 'summer', time: 16 },
    communities: [
      zone('riverine', 'River poplars', '#7da05a', { wet: DAMP }, [['grass', 3], ['gravel', 0.8], ['meadow', 1.4]], [['tree/willow', 0.5, { s: T }], ['tree/aspen', 1, { s: T }], ['tree/shrub', 1.4, { clump: 0.6 }]]),
      zone('pinewood', 'Pine and cedar wood', '#4d7048', { wood: IN, wet: DRY }, [['forest', 3], ['dry', 2]], [['tree/pine', 1.2, { s: [0.7, 1.05] }], ['tree/cedar', 0.5, { s: T }], ['tree/shrub', 1.4], ['plant/lavender-shrub', 1.4, { clump: 0.7 }]]),
      zone('maquis', 'Maquis', '#99a05c', { wood: [0.2, 0.32, 0.5, 0.66], wet: DRY }, [['dry', 4], ['soil', 0.8], ['rock', 0.5]], [['tree/shrub', 2.6, { s: [0.5, 1], clump: 0.4 }], ['plant/lavender-shrub', 3, { clump: 0.6, s: [1, 1.5] }], ['plant/fountain-grass', 1.6, { clump: 0.5 }], ['plant/agave', 0.4, { clump: 0.7 }]]),
      zone('grass', 'Dry hillside', '#c4b56c', { wood: OUT, wet: DRY }, [['dry', 5], ['grass', 1.2], ['meadow', 0.8]], [['plant/poppies', 3, { clump: 0.75 }], ['plant/lavender-shrub', 1.2, { clump: 0.8, s: [1, 1.5] }], ['tree/pine', 0.05, { s: [0.7, 1] }], ['tree/shrub', 0.3, { clump: 0.6 }], ['plant/daisies', 1, { clump: 0.7 }]]),
    ],
    seas: [SAND_FLOOR, SEAGRASS('Neptune grass meadow', 9, 8), WRACK, bed('rocks', 'Rocks under water', '#8d8a72', { deep: [1, 2, 9, 10], steep: [0.14, 0.26, 9, 9], w: 1 }, [['rock', 3], ['algae', 2], ['coralline', 1]], [['plant/red-seaweed', 3, { clump: 0.6 }], ['plant/sea-lettuce', 1, { clump: 0.6 }]])],
    shore: [['plant/reeds', 4, { s: [0.4, 0.7], clump: 0.8 }], ['tree/shrub', 1]], afloat: [], rocks: rocks(1.8),
    stone: { stone: '#cdc5b2', shadow: '#a09885', iron: '#b08a66', mossy: 0.12 },
    wildlife: [['mammal/porcupine', 0.8, [1, 2], 'open'], ['mammal/genet', 0.7, [1, 1], 'wood'], ['mammal/rabbit', 2.4, [2, 4], 'open'], ['mammal/hare', 1, [1, 1], 'open'], ['mammal/fox', 1.2, [1, 1], 'open'], ['mammal/boar', 1.4, [2, 4], 'wood'], ['mammal/fallowDeer', 1.4, [2, 4], 'wood'], ['mammal/hedgehog', 1, [1, 1], 'home'], ['mammal/badger', 0.6, [1, 1], 'wood'], ['bird/falcon', 1, [1, 1], 'sky'], ['wild/barn-owl', 0.9, [1, 1], 'farm'], ['bird/sparrow', 1.2, [2, 4], 'home'], ['bird/pigeon', 1.2, [3, 5], 'home'], ['bird/crow', 0.8, [2, 3], 'farm'], ['bird/kingfisher', 0.7, [1, 1], 'bank'], ['bird/flamingo', 0.8, [4, 7], 'bank'], ['wild/sand-lizard', 1, [1, 2], 'rock'], ['wild/honeybee', 1, [2, 3], 'flower'], ['wild/praying-mantis', 0.7, [1, 1], 'flower'], ['wild/field-cricket', 0.7, [1, 2], 'open'], ['mammal/cat', 1, [1, 2], 'home'], ['bird/seagull', 1, [2, 4], 'beach'], ['wild/bottlenose-dolphin', 0.8, [2, 3], 'sea'], ['water/fish-school', 0.8, [2, 3], 'reef'], ['wild/cuttlefish', 0.3, [1, 2], 'reef']],
    homes: [['building/villa', 3], ['building/trulli', 1.6], ['building/courtyard-house', 1.2, { colorway: 'mediterranean' }], ['building/terrace', 0.8, { colorway: 'mediterranean' }], ['building/farmhouse', 1, { walls: 'rubble', colorway: 'mediterranean' }]],
    heart: [['building/mission', 1, { colorway: 'mediterranean' }], ['building/market-square', 1], ['building/fountain-plaza', 0.8], ['building/clock-tower', 0.6, { colorway: 'mediterranean' }], ['building/hotel', 0.4, { colorway: 'mediterranean' }], ['building/shop', 0.8, { colorway: 'mediterranean' }]],
    farm: [['building/farmhouse', 1, { walls: 'stucco', colorway: 'mediterranean' }], ['building/barn', 0.6, { colorway: 'mediterranean' }], ['building/dovecote', 0.6], ['building/granary', 0.4]],
    outposts: [['building/temple', 'height', 0.9], ['building/amphitheatre', 'open', 0.5], ['building/aqueduct', 'river', 0.6], ['building/roman-villa', 'open', 0.6], ['building/monument', 'summit', 0.4], ['building/watchtower', 'summit', 0.7], ['building/windmill', 'height', 0.6], ['building/light-station', 'headland', 0.8], ['building/fishing-pier', 'shore', 0.8]],
    yard: [['thing/plant-pots', 2], ['thing/bread-oven', 1], ['thing/cafe-table', 1], ['thing/raised-bed', 0.8], ['thing/stone-well', 0.7]],
    street: [['thing/lamp-post', 1.6], ['thing/bench', 1.6], ['thing/planter', 1.2], ['thing/fountain', 0.4], ['thing/cafe-table', 1]],
    farmyard: [['thing/barrels', 1.4], ['thing/farm-cart', 1], ['thing/crates', 1], ['thing/beehives', 1]],
    stock: [['mammal/domesticGoat', 1.6, [4, 7]], ['mammal/sheep', 2.4, [5, 9]], ['mammal/donkey', 1.2, [1, 2]], ['bird/rooster', 1, [2, 5]], ['mammal/pig', 0.6, [2, 3]]], green: 'dry', turf: 'dry',
    bounds: DRY_STONE, bridge: { road: { type: 'arches', masonry: 'ashlar' }, path: { type: 'stones' } },
    rail: { from: 384, train: ['vehicle/regional-train', 1, { colorway: 'Showroom Platinum' }] },
    works: ['harbour', 'marina', 'solar', 'camp', 'quarry', 'fort', 'stone-works', 'wind', 'airfield', 'depot', 'relief'],
    cars: [['vehicle/pulse', 2], ['vehicle/convertible', 1], ['vehicle/solara', 0.8], ['vehicle/sedan', 0.8], ['vehicle/cruiser', 0.5], ['vehicle/e-scooter', 0.8], ['vehicle/delivery-van', 0.5]], parked: 0.6,
    through: [VAN, LORRY, MOTORHOME, BUS],
    boats: [['vehicle/sailboat', 1.6], ['weather/fishing-boat', 1.4], ['vehicle/motor-yacht', 0.6], ['thing/dinghy', 1]],
    finds: ['geology/marble', 'geology/limestone', 'geology/travertine', 'geology/sulfur', 'geology/pumice', 'geology/calcite', 'geology/gypsum', 'find/scallop', 'find/cuttlebone', 'find/sea-glass'],
    sights: [old('tree/pine', 'Old stone pine'), ['thing/stone-well', 'way'], ['thing/trilithon', 'height', 'Dolmen', 0.65], HIVES, VIEW, CRAG, old('tree/cedar', 'Old cedar')],
    fields: [{ id: 'rows', ground: 'soil', share: 3, plants: [['thing/vines', 1.9, { s: [1, 1] }]] }, { id: 'orchard', ground: 'dry', share: 2, plants: [['tree/apple', 2.4, { s: [0.55, 0.75] }]] }, { id: 'crop', ground: 'crop', share: 1.4 }, { id: 'pasture', ground: 'dry', share: 1 }],
  },
  {
    id: 'rockies', name: 'Rocky Mountains', emoji: '🐻', biome: 'mountain', where: 'western North America', about: 'Fir slopes, aspen groves and elk meadows below the snow line.',
    realms: ['north-america', 'american-north', 'american-west'], habitats: ['mountain', 'taiga', 'forest', 'grassland', 'wetland'],
    plan: { land: 'mountains', height: 100, rugged: 0.7, river: 2, lakes: 0.6, woods: 0.55, flowers: 0.6, rocks: 0.6, wildlife: 0.65, people: 1, farming: 0 }, lands: ['mountains', 'valley', 'canyon'],
    rain: 1, snow: 0.76, rock: 'cliff', scree: 'scree', bank: 'shingle', bed: 'gravel', road: 'track', strata: 'granite', env: { water: 'glacier', backdrop: 'mountains', season: 'summer', time: 9 },
    communities: [
      zone('willow-flat', 'Willow flats', '#7f9c5a', { wet: DAMP, wood: OUT, steep: [0, 0, 0.2, 0.4] }, [['meadow', 3], ['marsh', 1.6], ['grass', 1.4]], [['tree/arctic-willow', 4, { s: [1.1, 1.8], clump: 0.5 }], ['tree/willow', 0.1, { s: YOUNG }], ['plant/lupines', 1.4, { clump: 0.7 }]]),
      zone('meadow', 'Mountain meadow', '#a7bb66', { wood: OUT, alt: [-1, -1, 0.4, 0.56], steep: [0, 0, 0.45, 0.7] }, [['meadow', 4], ['grass', 1.6], ['dry', 1.2]], [['plant/lupines', 4, { clump: 0.65 }], ['plant/coneflower', 1.2, { clump: 0.7 }], ['plant/daisies', 2, { clump: 0.6 }], ['tree/shrub', 0.15, { clump: 0.6 }]]),
      zone('aspen', 'Aspen grove', '#a8b85a', { wood: [0.36, 0.5, 0.68, 0.82], alt: [-1, -1, 0.44, 0.6] }, [['grass', 2.4], ['forest', 2], ['meadow', 1]], [['tree/aspen', 4.2, { s: [0.7, 1.1], clump: 0.3 }], ['tree/shrub', 0.7], ['plant/bracken', 1.6, { clump: 0.6 }], ['plant/coneflower', 0.8, { clump: 0.7 }]]),
      zone('fir', 'Fir and spruce forest', '#2e5742', { wood: IN, alt: [-1, -1, 0.56, 0.72], steep: [0, 0, 1.1, 1.5] }, [['forest', 5], ['moss', 1.4]], [['tree/fir', 2, { s: [0.7, 1.25] }], ['tree/spruce', 1.2, { s: T }], ['tree/pine', 0.5, { s: T }], ['tree/small-fir', 0.8], ['tree/blueberry', 2, { clump: 0.6 }], ['plant/moss', 1.4, { clump: 0.6 }], ['fungi/morel', 0.3, { clump: 0.85 }], ['feature/log', 0.2]]),
      zone('timberline', 'Timberline', '#6f8a62', { wood: [0.36, 0.5, 1, 1], alt: [0.5, 0.6, 0.72, 0.82] }, [['grass', 2], ['moss', 1.4], ['rock', 1]], [['tree/small-fir', 1.1, { s: [0.4, 0.9], clump: 0.6 }], ['tree/small-pine', 0.6, { s: [0.4, 0.9], clump: 0.6 }], ['tree/blueberry', 1.4, { clump: 0.6 }]]),
      zone('tundra', 'Alpine tundra', '#a5a682', { alt: [0.56, 0.7, 1, 1.2] }, [['moss', 2.4], ['scree', 2.4], ['rock', 1.4]], [['plant/purple-saxifrage', 1.4, { clump: 0.7 }], ['plant/reindeer-lichen', 1.4, { clump: 0.7 }]]),
    ],
    shore: [['tree/arctic-willow', 2.4, { s: [1, 1.6], clump: 0.6 }], ['tree/spruce', 0.3, { s: T }]], afloat: [], rocks: rocks(3),
    wildlife: [['mammal/wolverine', 0.4, [1, 1], 'high'], ['mammal/stoat', 0.6, [1, 1], 'rock'], ['mammal/elk', 3, [3, 6], 'open'], ['mammal/muleDeer', 2, [2, 4], 'wood'], ['mammal/moose', 1.2, [1, 2], 'bank'], ['mammal/bison', 1.6, [4, 7], 'open'], ['mammal/bighorn', 1.6, [3, 5], 'rock'], ['mammal/goat', 1.4, [2, 4], 'high'], ['mammal/bear', 0.9, [1, 2], 'open', { name: 'Grizzly bear' }], ['mammal/blackBear', 0.8, [1, 1], 'wood'], ['mammal/wolf', 0.9, [3, 5], 'open'], ['mammal/cougar', 0.6, [1, 1], 'rock'], ['wild/coyote', 1, [1, 2], 'open'], ['mammal/beaver', 1.2, [2, 2], 'bank'], ['mammal/otter', 0.9, [1, 2], 'bank'], ['mammal/fox', 0.8, [1, 1], 'open'], ['bird/eagle', 0.9, [1, 1], 'sky'], ['bird/owl', 0.8, [1, 1], 'tree'], ['bird/falcon', 0.6, [1, 1], 'sky'], ['bird/duck', 1, [2, 4], 'water'], ['bird/crane', 0.8, [2, 3], 'open'], ['wild/american-robin', 0.8, [1, 2], 'tree'], ['wild/bumblebee', 0.7, [1, 2], 'flower'], ['wild/downy-woodpecker', 0.7, [1, 1], 'tree']],
    homes: [['building/log-cabin', 3], ['building/a-frame', 1.6]],
    heart: [['building/ranger-station', 1], ['building/visitor-centre', 0.8], ['building/picnic-shelter', 0.7], ['building/bell-tents', 0.6]],
    farm: [['building/log-cabin', 1], ['building/stable', 1], ['building/barn', 0.7], ['building/shed', 0.6]],
    outposts: [['building/fire-lookout', 'summit', 1], ['building/log-cabin', 'lake', 1], ['building/camp', 'river', 0.8], ['building/boathouse', 'lake', 0.6], ['building/mountain-hut', 'height', 0.6], ['building/bird-hide', 'marsh', 0.6]],
    yard: [['thing/log-pile', 2], ['thing/campfire', 1.2], ['thing/picnic-table', 1.4]],
    street: [['thing/signpost', 2], ['thing/picnic-table', 1.2], ['thing/flagpole', 0.6], ['thing/litter-bin', 0.6]],
    farmyard: [['thing/hay-bales', 1], ['thing/trough', 1.4], ['thing/log-pile', 1]],
    stock: [['mammal/palomino', 0.8, [1, 2]], ['mammal/horse', 2, [3, 5]]],
    bounds: RAILS, bridge: { road: { type: 'truss' }, path: { type: 'logs' } },
    rail: { from: 384, wild: true, train: ['vehicle/regional-train', 1, { colorway: 'Showroom Platinum' }], climb: 0.04 },
    works: ['timber', 'camp', 'landing', 'quarry', 'airfield', 'marina', 'wind', 'stone-works', 'relief'],
    cars: [['vehicle/pickup', 2], ['vehicle/suv', 1.2], ['vehicle/trail-4x4', 1.2], ['vehicle/mountain-bike', 0.7], ['vehicle/dirt-bike', 0.4], ['vehicle/apex-sxs', 0.4]], parked: 0.7,
    through: [VAN, LORRY, MOTORHOME],
    boats: [['thing/dinghy', 2], ['human/kayak', 1]],
    finds: ['geology/amethyst', 'geology/granite', 'geology/pyrite', 'geology/galena', 'geology/fluorite', 'geology/gneiss', 'geology/quartz-geode'],
    sights: [old('tree/fir', 'Old fir', 'open', 1.35), ERRATIC, CRAG, FIRE, LOGS, SIGN, ['thing/tent', 'bank']],
    fields: [{ id: 'pasture', ground: 'meadow', share: 1 }],
  },
  {
    id: 'boreal', name: 'Boreal forest', emoji: '🫎', biome: 'taiga', where: 'northern Canada', about: 'Endless spruce, muskeg and quiet lakes: the home of moose, caribou and wolves.',
    realms: ['north-america', 'american-north'], habitats: ['taiga', 'wetland', 'tundra', 'forest'],
    plan: { land: 'hills', height: 26, rugged: 0.35, river: 1, lakes: 1, woods: 0.72, flowers: 0.3, rocks: 0.5, wildlife: 0.55, people: 1, farming: 0 }, lands: ['hills', 'plains', 'mountains', 'wetland'],
    rain: 1.1, rock: 'rock', scree: 'moss', bank: 'gravel', bed: 'mud', road: 'track', strata: 'granite', env: { water: 'peat', backdrop: 'taiga', season: 'autumn', time: 9 },
    communities: [
      zone('muskeg', 'Muskeg', '#8a8b58', { wet: DAMP, wood: OUT, steep: [0, 0, 0.15, 0.3] }, [['moss', 4], ['marsh', 2.4]], [['plant/cotton-grass', 10, { clump: 0.6 }], ['tree/small-fir', 0.4, { s: [0.35, 0.7] }], ['tree/blueberry', 2, { clump: 0.5 }], ['plant/moss', 3, { clump: 0.5 }]]),
      zone('spruce', 'Spruce forest', '#335a45', { wood: IN }, [['forest', 3], ['moss', 3]], [['tree/spruce', 2.6, { s: [0.6, 1.1] }], ['tree/fir', 0.7, { s: T }], ['tree/small-fir', 0.7], ['tree/blueberry', 3, { clump: 0.5 }], ['plant/moss', 3, { clump: 0.5 }], ['plant/reindeer-lichen', 1.6, { clump: 0.6 }], ['fungi/fly-agaric', 0.4, { clump: 0.85 }], ['feature/log', 0.2]]),
      zone('birch', 'Birch and aspen', '#b59a48', { wood: [0.34, 0.46, 0.62, 0.78] }, [['forest', 3], ['grass', 1.4], ['moss', 1]], [['tree/birch', 1.8, { s: T }], ['tree/aspen', 1.2, { s: T }], ['tree/shrub', 0.8], ['tree/blueberry', 1.6, { clump: 0.6 }], ['fungi/porcini', 0.3, { clump: 0.85 }]]),
      zone('larch', 'Tamarack', '#c0a448', { wood: [0.3, 0.42, 0.8, 1], wet: [0.26, 0.4, 0.7, 0.9] }, [['moss', 4], ['marsh', 1]], [['tree/larch', 1.6, { s: [0.55, 0.95] }], ['tree/blueberry', 2, { clump: 0.5 }], ['plant/cotton-grass', 3, { clump: 0.6 }]]),
      zone('barrens', 'Lichen barrens', '#a7a889', { wood: OUT, wet: DRY }, [['moss', 4], ['rock', 1.2], ['heath', 1]], [['plant/reindeer-lichen', 6, { clump: 0.4 }], ['tree/blueberry', 2, { clump: 0.6 }], ['tree/small-fir', 0.15, { s: YOUNG }], ['tree/arctic-willow', 0.4, { clump: 0.6 }]]),
    ],
    shore: [['plant/reeds', 4, { s: [0.35, 0.6], clump: 0.8 }], ['tree/arctic-willow', 1.6, { clump: 0.6 }]], afloat: [['plant/water-lilies', 0.6, { s: [0.35, 0.6], clump: 0.85 }]], rocks: rocks(2),
    wildlife: [['mammal/lynx', 0.7, [1, 1], 'wood', { name: 'Canada lynx' }], ['mammal/wolverine', 0.6, [1, 1], 'wood'], ['mammal/moose', 2.4, [1, 2], 'bank'], ['mammal/reindeer', 2.4, [4, 7], 'open', { name: 'Caribou' }], ['mammal/wolf', 1, [3, 5], 'wood'], ['mammal/blackBear', 1, [1, 2], 'wood'], ['mammal/beaver', 1.6, [2, 3], 'bank'], ['mammal/otter', 1, [1, 2], 'bank'], ['mammal/fox', 1, [1, 1], 'open'], ['mammal/deer', 1, [1, 2], 'wood'], ['mammal/skunk', 0.6, [1, 1], 'wood'], ['bird/owl', 1, [1, 1], 'tree'], ['bird/eagle', 1, [1, 1], 'sky'], ['bird/duck', 1.6, [3, 5], 'water'], ['bird/crane', 0.8, [2, 3], 'open'], ['wild/downy-woodpecker', 0.8, [1, 1], 'tree'], ['wild/blue-jay', 0.8, [1, 2], 'tree'], ['wild/eastern-chipmunk', 1, [1, 2], 'wood'], ['wild/dragonfly', 0.6, [1, 2], 'bank']],
    homes: [['building/log-cabin', 4], ['building/a-frame', 0.8]],
    heart: [['building/ranger-station', 1], ['building/shop', 0.5, { colorway: 'forest-cabin' }], ['building/hangar', 0.4]],
    farm: [['building/log-cabin', 1], ['building/shed', 1], ['building/hen-house', 0.6]],
    outposts: [['building/boathouse', 'lake', 1], ['building/log-cabin', 'lake', 1], ['building/fire-lookout', 'summit', 0.9], ['building/camp', 'river', 0.7], ['building/bird-hide', 'marsh', 0.6]],
    yard: [['thing/log-pile', 2.4], ['thing/campfire', 1], ['thing/drying-rack', 0.8]],
    street: [['thing/signpost', 1.6], ['thing/log-pile', 1]],
    farmyard: [['thing/log-pile', 1.6], ['thing/trough', 0.8]],
    stock: [['mammal/husky', 1, [3, 5], 'Sled dog']], green: 'soil',
    bounds: { style: 'palisade', height: 1.2 }, bridge: { road: { type: 'timber' }, path: { type: 'logs' } },
    rail: { from: 384, wild: true, train: ['vehicle/regional-train', 1, { colorway: 'Signal Blue' }] },
    works: ['timber', 'landing', 'airfield', 'camp', 'marina', 'base', 'quarry', 'wind', 'relief'],
    cars: [['vehicle/pickup', 2], ['vehicle/snowmobile', 1.2], ['vehicle/ridge-quad', 1], ['vehicle/suv', 0.8], ['vehicle/trail-4x4', 0.8]], parked: 0.7,
    through: [VAN, LORRY, MOTORHOME],
    boats: [['thing/dinghy', 2], ['vehicle/seaplane', 0.9], ['human/kayak', 0.6]],
    finds: ['geology/gneiss', 'geology/granite', 'geology/pegmatite', 'geology/feldspar', 'geology/magnetite', 'geology/ironstone', 'geology/graphite'],
    sights: [old('tree/spruce', 'Old spruce', 'open', 1.35), ['rock/cluster', 'bank', 'Glacial boulders', 1.1], FIRE, LOGS, ['thing/dinghy', 'bank', 'Boat on the shore'], SIGN, ['thing/tent', 'bank']],
    fields: [{ id: 'pasture', ground: 'grass', share: 1 }],
  },
  {
    id: 'prairie', name: 'Prairie', emoji: '🦬', biome: 'grassland', where: 'the Great Plains', about: 'Grass to the horizon, bison herds, a red barn and a wind pump.',
    realms: ['north-america', 'american-west'], habitats: ['grassland', 'wetland', 'garden'],
    plan: { land: 'plains', height: 9, rugged: 0.35, river: 1, lakes: 0.25, woods: 0.1, flowers: 0.9, rocks: 0.1, wildlife: 0.65, people: 1, farming: 0.5 }, lands: ['plains', 'hills'],
    rain: 0.6, rock: 'rock', scree: 'soil', bank: 'mud', bed: 'mud', road: 'track', strata: 'loam', env: { water: 'silt', backdrop: 'meadow', season: 'summer', time: 17 },
    communities: [
      zone('cottonwood', 'Cottonwood creek', '#7f9b4c', { wet: DAMP }, [['grass', 3], ['meadow', 2], ['soil', 0.4]], [['tree/broadleaf', 0.8, { s: [0.9, 1.25] }], ['tree/willow', 0.4, { s: T }], ['tree/shrub', 1.6, { clump: 0.5 }], ['plant/prairie-grass', 3, { clump: 0.5 }], ['plant/goldenrod', 1.4, { clump: 0.6 }]]),
      zone('oak-savanna', 'Bur oaks', '#93a24e', { wood: IN, wet: DRY }, [['dry', 2], ['meadow', 2.4], ['forest', 0.8]], [['tree/oak', 0.6, { s: [0.8, 1.15] }], ['tree/shrub', 0.8, { clump: 0.6 }], ['plant/prairie-grass', 3, { clump: 0.5 }]]),
      zone('tallgrass', 'Tallgrass prairie', '#b8b25a', { wood: OUT, wet: [0.08, 0.2, 0.44, 0.6] }, [['meadow', 3], ['dry', 3]], [['plant/prairie-grass', 9, { s: [0.7, 1.1], clump: 0.35 }], ['plant/coneflower', 3, { clump: 0.65 }], ['plant/goldenrod', 2, { clump: 0.65 }], ['plant/milkweed', 1.2, { clump: 0.7 }], ['plant/sunflower', 0.8, { clump: 0.75, s: [0.6, 0.9] }]]),
      zone('mixedgrass', 'Mixed-grass prairie', '#cbb868', { wood: OUT, wet: DRY }, [['dry', 5], ['meadow', 2]], [['plant/prairie-grass', 3.5, { s: [0.45, 0.8], clump: 0.5 }], ['plant/coneflower', 1.8, { clump: 0.7 }], ['plant/lupines', 0.8, { clump: 0.75 }], ['tree/shrub', 0.05, { clump: 0.6 }]]),
      zone('shortgrass', 'Shortgrass rise', '#d2c17e', { wood: OUT, alt: [0.5, 0.72, 1, 1.2], w: 0.95 }, [['dry', 6], ['soil', 0.5], ['rock', 0.2]], [['plant/prairie-grass', 1, { s: [0.35, 0.6], clump: 0.6 }], ['plant/prickly-pear', 0.4, { clump: 0.8, s: [0.7, 1.1] }], ['plant/coneflower', 0.8, { clump: 0.7 }]]),
    ],
    shore: [...REEDS, ['tree/shrub', 0.8]], afloat: [], rocks: rocks(0.3),
    wildlife: [['mammal/prairieDog', 2.4, [4, 7], 'open'], ['mammal/bison', 4, [6, 12], 'open'], ['wild/pronghorn', 2.4, [3, 6], 'open'], ['mammal/deer', 1.2, [2, 3], 'bank'], ['wild/coyote', 1.2, [1, 2], 'open'], ['wild/eastern-cottontail', 2, [1, 3], 'open'], ['mammal/grayFox', 0.7, [1, 1], 'open'], ['mammal/skunk', 0.7, [1, 1], 'open'], ['mammal/raccoon', 0.7, [1, 1], 'bank'], ['bird/crane', 1.2, [3, 6], 'bank'], ['bird/turkey', 1.2, [3, 5], 'open'], ['bird/owl', 0.8, [1, 1], 'tree'], ['bird/falcon', 0.9, [1, 1], 'sky'], ['wild/mourning-dove', 1, [2, 3], 'farm'], ['bird/duck', 0.8, [2, 4], 'water'], ['wild/monarch-butterfly', 1, [2, 4], 'flower'], ['wild/bumblebee', 0.8, [1, 2], 'flower'], ['wild/field-cricket', 0.7, [1, 2], 'open'], ['wild/common-garter-snake', 0.6, [1, 1], 'open'], ['wild/eastern-box-turtle', 0.7, [1, 1], 'open']],
    homes: [['building/farmhouse', 3, { walls: 'clapboard' }], ['building/house', 1.4], ['building/bungalow', 1.4]],
    heart: [['building/chapel', 1], ['building/shop', 0.8], ['building/school', 0.6], ['building/steel-water-tower', 0.8]],
    farm: [['building/farmhouse', 1, { walls: 'clapboard' }], ['building/barn', 1], ['building/silos', 1], ['building/wind-pump', 1], ['building/hen-house', 0.6], ['building/stable', 0.5]],
    outposts: [['building/wind-pump', 'open', 2], ['building/tipi-camp', 'river', 1], ['building/hillside-house', 'height', 0.6], ['building/bird-hide', 'lake', 0.5]],
    yard: [['thing/raised-bed', 1], ['thing/swings', 0.7], ['thing/flower-bed', 0.8], ['thing/log-pile', 1]],
    street: [['thing/lamp-post', 1.6], ['thing/signpost', 1.2], ['thing/bench', 1]],
    farmyard: [['thing/hay-bales', 2], ['thing/trough', 1.2], ['thing/farm-cart', 1], ['thing/grain-bin', 0.8], ['thing/scarecrow', 0.6]],
    stock: [['mammal/angus', 2, [4, 8], 'Angus cattle'], ['mammal/cow', 1.4, [4, 7]], ['mammal/longhorn', 0.8, [3, 5]], ['mammal/horse', 1.4, [2, 4]], ['bird/rooster', 0.8, [3, 5]]], turf: 'dry',
    bounds: WIRE, bridge: { road: { type: 'truss' }, path: { type: 'timber' } },
    rail: { from: 256, wild: true, train: ['vehicle/regional-train', 1, { colorway: 'Showroom Platinum' }] },
    works: ['wind', 'airfield', 'robot-farm', 'camp', 'solar', 'depot', 'relief', 'stone-works', 'quarry', 'forward-base'],
    cars: [['vehicle/farm-pickup', 2], ['vehicle/pickup', 1.6], ['vehicle/suv', 0.8], ['vehicle/ridge-quad', 0.6], ['vehicle/livestock-trailer', 0.5], ['vehicle/flatbed-trailer', 0.4]], parked: 0.9,
    through: [VAN, LORRY, MOTORHOME],
    boats: [['thing/dinghy', 1]],
    finds: ['geology/limestone', 'geology/shale', 'geology/gypsum', 'geology/halite', 'geology/coal', 'geology/septarian-nodule', 'geology/celestite-geode'],
    sights: [old('tree/broadleaf', 'Lone cottonwood'), ['rock/boulder', 'open', 'Buffalo rubbing stone', 1.3], ['thing/farm-cart', 'way', 'Old wagon'], ['thing/hay-bales', 'open'], ['thing/stone-well', 'way'], SIGN],
    fields: [{ id: 'crop', ground: 'crop', share: 4 }, { id: 'pasture', ground: 'dry', share: 2 }, { id: 'plough', ground: 'soil', share: 1.2 }, { id: 'hay', ground: 'dry', share: 1.2, plants: [['thing/hay-bales', 0.35]] }],
  },
  {
    id: 'sonora', name: 'Canyon desert', emoji: '🌵', biome: 'desert', where: 'Arizona and Sonora', about: 'Giant saguaros and red cliffs above a green thread of river.',
    realms: ['north-america', 'american-west'], habitats: ['desert'],
    plan: { land: 'canyon', height: 36, rugged: 0.6, river: 1, lakes: 0, woods: 0.35, flowers: 0.4, rocks: 0.8, wildlife: 0.5, people: 1, farming: 0.1 }, lands: ['canyon', 'hills', 'plains', 'mountains'],
    rain: 0.18, rock: 'redsand', scree: 'redsand', bank: 'sand', bed: 'gravel', road: 'track', strata: 'desert', env: { water: 'silt', backdrop: 'desert', season: 'summer', time: 15.8 },
    communities: [
      zone('oasis', 'River cottonwoods', '#7f9d52', { wet: DAMP }, [['grass', 2.4], ['sand', 1.6], ['meadow', 1]], [['tree/broadleaf', 0.9, { s: [0.7, 1] }], ['tree/willow', 0.6, { s: T }], ['tree/shrub', 1.8, { clump: 0.5 }], ['plant/fountain-grass', 2, { clump: 0.5 }]]),
      zone('saguaro', 'Saguaro slopes', '#b98a52', { steep: [0.02, 0.06, 0.55, 0.8], wet: DRY }, [['redsand', 5], ['sand', 0.8], ['dry', 0.7]], [['tree/saguaro', 0.7, { s: [0.45, 1.1] }], ['tree/creosote', 1.4, { clump: 0.2 }], ['plant/prickly-pear', 1.8, { clump: 0.6, s: [0.8, 1.4] }], ['plant/barrel-cactus', 1, { clump: 0.4, s: [0.7, 1.3] }], ['plant/agave', 0.7, { clump: 0.5, s: [0.8, 1.4] }]]),
      zone('creosote-flat', 'Creosote flat', '#d0a266', { steep: [0, 0, 0.14, 0.26], wet: DRY }, [['redsand', 5], ['sand', 0.8], ['dry', 0.6]], [['tree/creosote', 2.6, { clump: 0.05 }], ['plant/prickly-pear', 0.5, { clump: 0.6 }], ['tree/saguaro', 0.08, { s: [0.6, 1.1] }], ['plant/fountain-grass', 0.6, { clump: 0.6 }]]),
      zone('joshua', 'Joshua tree upland', '#c2a068', { alt: [0.55, 0.72, 1, 1.2], wet: DRY }, [['redsand', 4], ['dry', 1.6], ['sand', 0.6]], [['tree/joshua-tree', 0.5, { s: [0.6, 1.1] }], ['tree/creosote', 1, { clump: 0.2 }], ['plant/agave', 1, { clump: 0.6, s: [0.8, 1.3] }], ['plant/fountain-grass', 1.4, { clump: 0.6 }]]),
    ],
    shore: [['plant/reeds', 3, { s: [0.4, 0.7], clump: 0.85 }], ['tree/shrub', 1.2]], afloat: [], rocks: [['rock/boulder', 1.4, { s: [0.12, 0.6], clump: 0.6 }], ['rock/bluff', 0.3, { s: [0.3, 0.8], clump: 0.6 }], ['rock/cluster', 0.4, { s: [0.2, 0.6], clump: 0.6 }]],
    stone: { stone: '#c48e66', shadow: '#94603f', iron: '#7d3f27', mossy: 0 },
    wildlife: [['mammal/kangarooRat', 1.2, [1, 3], 'open'], ['mammal/muleDeer', 2, [2, 4], 'bank'], ['mammal/bighorn', 2, [3, 5], 'rock'], ['wild/coyote', 1.4, [1, 2], 'open'], ['mammal/cougar', 0.6, [1, 1], 'rock'], ['mammal/grayFox', 1, [1, 1], 'open'], ['mammal/skunk', 0.7, [1, 1], 'open'], ['wild/pronghorn', 1.2, [3, 4], 'open'], ['mammal/coati', 0.8, [2, 4], 'bank'], ['bird/owl', 1, [1, 1], 'tree'], ['bird/falcon', 0.9, [1, 1], 'sky'], ['wild/mourning-dove', 1.4, [2, 4], 'open'], ['bird/turkey', 0.7, [2, 4], 'bank'], ['reptile/sidewinder', 1, [1, 1], 'open'], ['wild/tarantula', 1, [1, 1], 'rock'], ['mammal/mouse', 1, [1, 2], 'open'], ['wild/eastern-cottontail', 1.4, [1, 2], 'open', { name: 'Desert cottontail' }], ['mammal/donkey', 0.6, [2, 3], 'open', { name: 'Burro' }]],
    homes: [['building/pueblo', 3], ['building/courtyard-house', 1, { colorway: 'desert-adobe' }]],
    heart: [['building/mission', 1], ['building/market-square', 0.6], ['building/shop', 0.5, { colorway: 'desert-adobe' }]],
    farm: [['building/pueblo', 1], ['building/wind-pump', 1], ['building/stable', 0.7, { colorway: 'desert-adobe' }], ['building/field-shelter', 0.6]],
    outposts: [['building/ranger-station', 'open', 1], ['building/wind-pump', 'open', 0.8], ['building/fire-lookout', 'summit', 0.6], ['building/observatory', 'summit', 0.7], ['building/camp', 'river', 0.7], ['building/picnic-shelter', 'headland', 0.7]],
    yard: [['thing/bread-oven', 1.4], ['thing/plant-pots', 1.4], ['thing/log-pile', 0.8]],
    street: [['thing/signpost', 1.4], ['thing/barrels', 0.8], ['thing/bench', 0.8]],
    farmyard: [['thing/trough', 1.6], ['thing/farm-cart', 1], ['thing/crates', 0.6]],
    stock: [['mammal/longhorn', 1.2, [3, 5]], ['mammal/horse', 1.2, [2, 4]], ['mammal/sheep', 1.4, [4, 7]], ['mammal/donkey', 0.8, [1, 2]]], green: 'redsand', turf: 'redsand',
    bounds: RAILS, bridge: { road: { type: 'truss' }, path: { type: 'suspension' } },
    rail: { from: 384, train: ['vehicle/regional-train', 1, { colorway: 'Heritage Racing' }] },
    works: ['quarry', 'solar', 'camp', 'airfield', 'stone-works', 'depot', 'relief', 'forward-base'],
    cars: [['vehicle/pickup', 1.6], ['vehicle/trail-4x4', 1.2], ['vehicle/apex-sxs', 0.8], ['vehicle/dirt-bike', 0.6], ['vehicle/basecamp-pod', 0.4], ['vehicle/cruiser', 0.5]], parked: 0.8,
    through: [VAN, LORRY, MOTORHOME],
    boats: [],
    finds: ['geology/copper-ore', 'geology/malachite', 'geology/azurite', 'geology/amethyst-geode', 'geology/thunder-egg', 'geology/sandstone', 'geology/rhyolite', 'geology/obsidian'],
    sights: [old('tree/saguaro', 'Giant saguaro', 'open', 1.25), old('tree/joshua-tree', 'Old Joshua tree', 'open', 1.3), CRAG, ['rock/cluster', 'height', 'Red boulders', 1.3], ['thing/trough', 'way', 'Water trough'], SIGN],
    fields: [{ id: 'rows', ground: 'soil', share: 2, plants: [['thing/vegetable-rows', 2.6, { s: [1, 1] }]] }, { id: 'pasture', ground: 'dry', share: 1 }],
  },
  {
    id: 'bayou', name: 'Bayou', emoji: '🐊', biome: 'wetland', where: 'Louisiana', about: 'Cypress swamps and slow brown water, houses on stilts and alligators in the lilies.',
    realms: ['north-america', 'american-east', 'american-south', 'caribbean-sea'], habitats: ['wetland', 'forest', 'garden', 'shore'],
    plan: { land: 'wetland', height: 3.4, rugged: 0.3, river: 2, lakes: 0.55, woods: 0.6, flowers: 0.3, rocks: 0, wildlife: 0.65, people: 1, farming: 0 }, lands: ['wetland', 'plains'],
    rain: 1.4, rock: 'mud', scree: 'mud', bank: 'mud', bed: 'mud', road: 'track', strata: 'peat', env: { water: 'peat', backdrop: 'wetland', season: 'summer', time: 8, weather: 'fog' },
    communities: [
      zone('cypress', 'Cypress swamp', '#56744a', { wood: IN, wet: [0.5, 0.66, 1, 1.4] }, [['marsh', 3], ['mud', 2.4], ['forest', 1]], [['tree/bald-cypress', 1.6, { s: [0.7, 1.15] }], ['plant/bracken', 1.6, { clump: 0.6 }], ['plant/moss', 1.4, { clump: 0.6 }], ['feature/log', 0.3]]),
      zone('levee', 'Oak levee', '#5f7f45', { wood: IN, wet: [-1, -1, 0.5, 0.7] }, [['forest', 4], ['jungle', 1.4]], [['tree/oak', 1, { s: [0.85, 1.2] }], ['tree/maple', 0.4, { s: T }], ['tree/bald-cypress', 0.4, { s: T }], ['tree/shrub', 1.6], ['plant/bracken', 3, { clump: 0.6 }]]),
      zone('marsh', 'Fresh marsh', '#8a9a52', { wood: OUT, wet: [0.4, 0.56, 1, 1.4] }, [['marsh', 6], ['mud', 1]], [['plant/reeds', 4, { s: [0.4, 0.75], clump: 0.6 }], ['plant/pampas-grass', 0.6, { clump: 0.6 }], ['tree/bald-cypress', 0.06, { s: T }]]),
      zone('prairie', 'Wet prairie', '#a2ab5c', { wood: OUT, wet: [-1, -1, 0.5, 0.64] }, [['meadow', 3], ['marsh', 2], ['grass', 1]], [['plant/prairie-grass', 2, { clump: 0.6, s: [0.5, 0.9] }], ['plant/goldenrod', 1.4, { clump: 0.6 }], ['tree/shrub', 0.4, { clump: 0.6 }]]),
    ],
    shore: [['plant/reeds', 7, { s: [0.45, 0.8], clump: 0.7 }], ['tree/bald-cypress', 0.8, { s: T }]], afloat: [['plant/water-lilies', 2.4, { s: [0.4, 0.75], clump: 0.7 }], ['plant/lotus', 2, { clump: 0.8 }], ['tree/bald-cypress', 0.35, { s: [0.7, 1.1] }]], rocks: [],
    wildlife: [['mammal/armadillo', 1, [1, 2], 'wood'], ['wild/american-alligator', 2, [1, 2], 'bank'], ['bird/spoonbill', 1.6, [2, 5], 'bank'], ['bird/stilt', 1.4, [2, 4], 'bank'], ['bird/pelican', 1.2, [2, 4], 'water'], ['mammal/deer', 1.4, [1, 3], 'wood'], ['mammal/raccoon', 1.4, [1, 2], 'bank'], ['wild/virginia-opossum', 0.9, [1, 1], 'wood'], ['mammal/otter', 1.2, [1, 2], 'bank'], ['mammal/beaver', 0.8, [1, 2], 'bank'], ['mammal/blackBear', 0.6, [1, 1], 'wood'], ['reptile/american-bullfrog', 1.2, [1, 2], 'bank'], ['wild/eastern-box-turtle', 0.8, [1, 1], 'wood'], ['bird/eagle', 0.7, [1, 1], 'sky'], ['bird/duck', 1.2, [2, 5], 'water'], ['wild/dragonfly', 1.2, [2, 3], 'bank'], ['wild/firefly', 0.8, [3, 5], 'open'], ['wild/blue-crab', 0.7, [1, 1], 'bank'], ['wild/green-anole', 0.8, [1, 1], 'wood'], ['wild/eastern-gray-squirrel', 1, [1, 2], 'wood'], ['wild/common-garter-snake', 0.6, [1, 1], 'open']],
    homes: [['building/stilt-house', 4, { roof: 'corrugated' }], ['building/bungalow', 0.8]],
    heart: [['building/chapel', 1], ['building/net-loft', 0.7], ['building/shop', 0.6]],
    farm: [['building/stilt-house', 1, { roof: 'shingle' }], ['building/shed', 1]],
    outposts: [['building/bird-hide', 'marsh', 1], ['building/houseboat', 'river', 1], ['building/boathouse', 'lake', 0.8], ['building/fishing-pier', 'lake', 0.8]],
    yard: [['thing/lobster-pots', 1.2], ['thing/barrels', 1], ['thing/drying-rack', 0.8]],
    street: [['thing/lamp-post', 1], ['thing/signpost', 1], ['thing/dinghy', 1.4]],
    farmyard: [['thing/barrels', 1], ['thing/crates', 1]],
    stock: [['bird/rooster', 1, [2, 5]], ['mammal/dog', 0.5, [1, 1]]], green: 'grass',
    bounds: WIRE, bridge: { road: { type: 'timber' }, path: { type: 'boardwalk' } },
    rail: { from: 512, train: ['vehicle/regional-train', 1, { colorway: 'Showroom Platinum' }] },
    works: ['landing', 'camp', 'marina', 'relief', 'airfield', 'depot', 'solar'],
    cars: [['vehicle/pickup', 1.8], ['vehicle/ridge-quad', 1], ['vehicle/boat-trailer', 0.7], ['vehicle/suv', 0.6]], parked: 0.6,
    through: [VAN, LORRY, MOTORHOME],
    boats: [['vehicle/airboat', 2], ['vehicle/pontoon', 1.2], ['thing/dinghy', 1], ['vehicle/houseboat', 0.7]],
    finds: ['geology/halite', 'geology/sulfur', 'geology/mudstone', 'geology/kaolinite', 'geology/coal'],
    sights: [old('tree/bald-cypress', 'Old cypress', 'bank', 1.3), ['thing/lobster-pots', 'bank', 'Crab traps'], ['thing/dinghy', 'bank', 'Boat on the bank'], ['thing/drying-rack', 'way'], LOGS, VIEW],
    fields: [{ id: 'paddy', ground: 'marsh', share: 1 }],
  },
  {
    id: 'arctic', name: 'Arctic coast', emoji: '🐻‍❄️', biome: 'tundra', where: 'the High Arctic', about: 'Tundra flowers, snow-streaked hills and an icy sea with seals and whales.',
    realms: ['arctic'], habitats: ['tundra', 'shore'],
    plan: { land: 'coast', height: 38, rugged: 0.4, river: 1, lakes: 0.5, woods: 0, flowers: 0.6, rocks: 0.7, wildlife: 0.55, people: 1, farming: 0 }, lands: ['coast', 'mountains', 'island', 'plains'],
    rain: 0.8, snow: 0.34, rock: 'cliff', scree: 'scree', bank: 'gravel', bed: 'gravel', road: 'track', beach: 'shingle', strata: 'polar', env: { water: 'clear', backdrop: 'arctic', season: 'spring', time: 11 },
    communities: [
      zone('sedge', 'Cotton-grass marsh', '#8f9a68', { wet: DAMP, steep: [0, 0, 0.2, 0.4] }, [['moss', 4], ['marsh', 1.6]], [['plant/cotton-grass', 14, { clump: 0.5 }], ['tree/arctic-willow', 1.4, { clump: 0.6 }], ['plant/moss', 2.4, { clump: 0.5 }]]),
      zone('heath', 'Dwarf-shrub heath', '#94856a', { wet: DRY, alt: [-1, -1, 0.42, 0.6] }, [['moss', 4], ['heath', 2.4], ['gravel', 0.8]], [['tree/arctic-willow', 2.6, { clump: 0.5 }], ['plant/heather', 4, { clump: 0.6 }], ['plant/purple-saxifrage', 3, { clump: 0.7 }], ['plant/reindeer-lichen', 2, { clump: 0.6 }], ['tree/blueberry', 1, { clump: 0.6 }]]),
      zone('fell-field', 'Stony fell-field', '#a7a699', { alt: [0.26, 0.44, 1, 1.2] }, [['scree', 2.4], ['moss', 2], ['gravel', 1.6]], [['plant/reindeer-lichen', 2.4, { clump: 0.6 }], ['plant/purple-saxifrage', 1.6, { clump: 0.75 }], ['plant/moss', 1.2, { clump: 0.6 }]]),
    ],
    seas: [bed('mud', 'Muddy sea floor', '#8f9488', { w: 0.6 }, [['ooze', 3], ['gravel', 1.5], ['shells', 0.6]]), KELP(3, [['plant/red-seaweed', 1, { clump: 0.7 }]]), bed('mussels', 'Mussel bed', '#5f6a78', { deep: [-1, -1, 1.4, 2.2], steep: [0.06, 0.12, 9, 9], w: 0.9 }, [['mussels', 3], ['rock', 2]], [['plant/rockweed', 3, { clump: 0.7 }]])],
    shore: [['plant/moss', 2.4]], afloat: [], rocks: rocks(3),
    wildlife: [['mammal/muskOx', 2, [4, 7], 'open'], ['mammal/stoat', 0.7, [1, 1], 'rock'], ['mammal/polarBear', 1, [1, 2], 'beach'], ['mammal/reindeer', 2.6, [4, 8], 'open'], ['wild/arctic-fox', 1.6, [1, 2], 'open'], ['mammal/wolf', 0.7, [2, 4], 'high'], ['wild/harp-seal', 2, [3, 5], 'beach'], ['bird/puffin', 2, [5, 9], 'beach'], ['bird/seagull', 1.6, [3, 6], 'beach'], ['bird/falcon', 1, [1, 1], 'sky'], ['bug/arctic-bumblebee', 0.8, [1, 2], 'flower'], ['water/whale', 0.9, [1, 1], 'sea'], ['bird/duck', 0.8, [3, 6], 'water', { name: 'Duck' }]],
    homes: [['building/turf-house', 1], ['building/log-cabin', 1.4, { colorway: 'nordic-timber' }]],
    heart: [['building/polar-station', 1], ['building/camp', 0.7]],
    farm: [['building/camp', 1]],
    outposts: [['building/camp', 'open', 0.7], ['building/igloos', 'snow', 2], ['building/polar-station', 'height', 0.7]],
    yard: [['thing/barrels', 1.4], ['thing/drying-rack', 1.2], ['thing/crates', 1]],
    street: [['thing/signpost', 1], ['thing/flagpole', 1], ['thing/barrels', 1]],
    farmyard: [['thing/barrels', 1]],
    stock: [['mammal/husky', 1, [4, 6], 'Sled dog']], green: 'gravel',
    bounds: RAILS, bridge: { road: { type: 'timber' }, path: { type: 'logs' } },
    works: ['base', 'harbour', 'airfield', 'quarry', 'relief'],
    cars: [['vehicle/snowmobile', 2], ['vehicle/ridge-quad', 1], ['vehicle/snowcat', 0.6]], parked: 0.8,
    boats: [['weather/fishing-boat', 1.4], ['human/kayak', 1.4], ['vehicle/submersible', 0.3]],
    finds: ['geology/basalt', 'geology/gneiss', 'geology/coal', 'geology/shale', 'geology/garnet', 'geology/apatite'],
    sights: [['feature/iceberg', 'sea'], ['feature/iceberg', 'sea', 'Small iceberg', 0.55], ['find/driftwood', 'shore', 'Driftwood', 3], ['weather/mast', 'height', 'Weather mast'], CRAG, ['rock/cluster', 'height', 'Frost-split rocks', 1.2], ['thing/drying-rack', 'shore']],
    fields: [],
  },
  {
    id: 'savanna', name: 'Savanna', emoji: '🦁', biome: 'savanna', where: 'East Africa', about: 'Golden grass, flat-topped acacias and the great herds, with everyone who follows them.',
    realms: ['africa', 'east-africa'], habitats: ['savanna', 'wetland', 'grassland'],
    plan: { land: 'plains', height: 13, rugged: 0.45, river: 1, lakes: 0.4, woods: 0.28, flowers: 0.2, rocks: 0.35, wildlife: 0.95, people: 1, farming: 0 }, lands: ['plains', 'hills', 'valley'],
    rain: 0.45, rock: 'rock', scree: 'soil', bank: 'mud', bed: 'sand', road: 'track', strata: 'laterite', env: { water: 'silt', backdrop: 'savanna', season: 'summer', time: 16.8 },
    communities: [
      zone('riverine', 'River forest', '#6e8a44', { wet: DAMP }, [['grass', 2.4], ['dry', 1], ['soil', 0.8]], [['tree/acacia', 0.7, { s: [1, 1.3] }], ['tree/broadleaf', 0.7, { s: T }], ['tree/palm', 0.25, { s: T }], ['tree/shrub', 1.8, { clump: 0.5 }], ['plant/fountain-grass', 2, { clump: 0.5 }]]),
      zone('bush', 'Acacia bush', '#a89a4c', { wood: IN, wet: DRY }, [['dry', 4], ['soil', 1.4], ['clay', 0.6]], [['tree/acacia', 0.75, { s: [0.6, 1.1] }], ['tree/shrub', 1.4, { s: [0.5, 1], clump: 0.5 }], ['plant/red-oat-grass', 3, { clump: 0.5 }], ['plant/aloe-vera', 0.5, { clump: 0.6 }]]),
      zone('grassland', 'Open grassland', '#cdb45c', { wood: OUT, wet: DRY }, [['dry', 6], ['soil', 0.5]], [['plant/red-oat-grass', 5, { clump: 0.4 }], ['plant/fountain-grass', 1.4, { clump: 0.6 }], ['tree/acacia', 0.045, { s: [0.9, 1.3] }], ['tree/baobab', 0.014, { s: T }], ['feature/termite-mound', 0.05]]),
      zone('kopje', 'Rocky kopje', '#a39272', { alt: [0.62, 0.8, 1, 1.2] }, [['rock', 1.6], ['dry', 3], ['soil', 0.8]], [['tree/acacia', 0.12, { s: YOUNG }], ['plant/aloe-vera', 1.4, { clump: 0.6 }], ['tree/shrub', 0.8, { s: [0.4, 0.8], clump: 0.6 }], ['rock/boulder', 1.1, { s: [0.4, 1.1], clump: 0.7 }], ['plant/red-oat-grass', 2, { clump: 0.6 }]]),
    ],
    shore: [['plant/papyrus', 2, { s: [0.7, 1.1], clump: 0.8 }], ['plant/reeds', 3, { s: [0.4, 0.7], clump: 0.8 }], ['tree/shrub', 0.8]], afloat: [['plant/water-lilies', 0.8, { s: [0.4, 0.7], clump: 0.85 }]], rocks: rocks(0.8),
    stone: { stone: '#b3a28c', shadow: '#857462', iron: '#96694a', mossy: 0.05 },
    wildlife: [['mammal/warthog', 1.6, [2, 4], 'open'], ['mammal/baboon', 1.4, [3, 6], 'open'], ['mammal/serval', 0.5, [1, 1], 'open'], ['mammal/aardvark', 0.4, [1, 1], 'open'], ['mammal/zebra', 3, [4, 8], 'open'], ['mammal/wildebeest', 3.4, [6, 12], 'open'], ['mammal/impala', 2, [4, 7], 'open'], ['mammal/gazelle', 1.8, [3, 6], 'open'], ['mammal/giraffe', 1.6, [2, 4], 'wood'], ['mammal/elephant', 1.6, [3, 5], 'open', { kin: ['mammal/elephant', 'mammal/elephantCalf'] }], ['mammal/buffalo', 1.4, [3, 6], 'bank'], ['mammal/eland', 0.9, [2, 4], 'open'], ['mammal/rhino', 0.7, [1, 2], 'open'], ['mammal/hippo', 1.2, [2, 4], 'water'], ['mammal/lion', 1, [3, 5], 'open', { kin: ['mammal/lioness'] }], ['mammal/cheetah', 0.5, [1, 2], 'open'], ['mammal/leopard', 0.4, [1, 1], 'tree'], ['mammal/hyena', 0.8, [2, 3], 'open'], ['mammal/wildDog', 0.5, [3, 4], 'open'], ['wild/golden-jackal', 0.8, [1, 2], 'open'], ['mammal/dikdik', 0.9, [2, 2], 'wood'], ['reptile/nile-crocodile', 0.9, [1, 2], 'bank'], ['bird/ostrich', 1, [2, 4], 'open'], ['bird/fish-eagle', 0.8, [1, 1], 'sky'], ['bird/flamingo', 0.8, [5, 9], 'bank'], ['bird/stilt', 0.6, [2, 3], 'bank', { name: 'Black-winged stilt' }]],
    homes: [['building/hut', 3], ['building/homestead', 2]],
    heart: [['building/homestead', 1], ['building/school', 0.4], ['building/ranger-station', 0.6]],
    farm: [['building/homestead', 1], ['building/hut', 1], ['building/granary', 0.5]],
    outposts: [['building/safari-lodge', 'height', 1], ['building/safari-camp', 'river', 1], ['building/ranger-station', 'open', 0.7], ['building/bird-hide', 'lake', 0.7], ['building/watchtower', 'summit', 0.4]],
    yard: [['thing/log-pile', 1], ['thing/campfire', 1.4], ['thing/sacks', 1]],
    street: [['thing/signpost', 1], ['thing/stone-well', 1], ['thing/barrels', 0.8]],
    farmyard: [['thing/trough', 1.2], ['thing/sacks', 1], ['thing/log-pile', 1]],
    stock: [['mammal/brahman', 2, [4, 7], 'Zebu'], ['mammal/domesticGoat', 1.2, [3, 6]], ['mammal/donkey', 0.6, [1, 2]], ['bird/rooster', 0.6, [2, 4]]], green: 'soil', turf: 'dry',
    bounds: WATTLE, bridge: { road: { type: 'timber' }, path: { type: 'logs' } },
    rail: { from: 384, train: ['vehicle/regional-train', 1, { colorway: 'Site-Work Heavy' }] },
    works: ['camp', 'airfield', 'solar', 'quarry', 'relief', 'marina'],
    cars: [['vehicle/safari-110', 2], ['vehicle/bastion-110', 1], ['vehicle/motorcycle', 1], ['vehicle/bicycle', 0.8]], parked: 0.5,
    through: [LORRY], left: true,
    boats: [['thing/dinghy', 1.4]],
    finds: ['geology/obsidian', 'geology/basalt', 'geology/volcanic-tuff', 'geology/gneiss', 'geology/ruby', 'geology/scoria', 'geology/graphite'],
    sights: [old('tree/baobab', 'Old baobab', 'open', 1.25), ['rock/cluster', 'open', 'Kopje', 1.8], old('tree/acacia', 'Old acacia', 'open', 1.3), ['rock/boulder', 'open', 'Lookout rock', 1.5], ['thing/stone-well', 'way'], SIGN],
    fields: [{ id: 'crop', ground: 'crop', share: 1 }, { id: 'rows', ground: 'soil', share: 1, plants: [['thing/vegetable-rows', 2.4]] }],
  },
  {
    id: 'sahara', name: 'Dunes and oasis', emoji: '🐪', biome: 'desert', where: 'the Sahara', about: 'High dunes round a palm-ringed pool, mud-brick houses and camel tents.',
    realms: ['north-africa'], habitats: ['desert'],
    plan: { land: 'dunes', height: 14, rugged: 0.4, river: 0, lakes: 0.6, woods: 0.1, flowers: 0.1, rocks: 0.15, wildlife: 0.4, people: 2, farming: 0.2 }, lands: ['dunes', 'canyon', 'plains'],
    rain: 0.1, rock: 'rock', scree: 'sand', bank: 'sand', bed: 'sand', road: 'track', strata: 'desert', env: { water: 'clear', backdrop: 'desert', season: 'summer', time: 17.5 },
    communities: [
      zone('oasis', 'Oasis', '#7d9c4a', { wet: [0.22, 0.4, 1, 1.4] }, [['grass', 2.4], ['sand', 1.6], ['meadow', 1]], [['tree/date-palm', 2.4, { s: [0.7, 1.1], clump: 0.35 }], ['tree/shrub', 1.4, { clump: 0.5 }], ['plant/fountain-grass', 3, { clump: 0.5 }], ['plant/red-oat-grass', 2, { clump: 0.6 }]]),
      zone('dune', 'Dunes', '#e2c78c', { wet: DRY }, [['sand', 8], ['redsand', 1.4]], [['plant/fountain-grass', 0.12, { clump: 0.85, s: [0.6, 1] }]]),
      zone('wadi', 'Stony hollows', '#cfae78', { alt: [-1, -1, 0.16, 0.3], steep: [0, 0, 0.12, 0.24], wet: DRY }, [['redsand', 2.4], ['sand', 2.4], ['gravel', 1.4]], [['tree/acacia', 0.12, { s: [0.45, 0.8], clump: 0.6 }], ['tree/shrub', 0.35, { s: [0.4, 0.7], clump: 0.6 }], ['plant/fountain-grass', 0.8, { clump: 0.7, s: [0.6, 1] }]]),
    ],
    shore: [['plant/papyrus', 2.4, { s: [0.7, 1.1], clump: 0.7 }], ['plant/reeds', 3, { s: [0.4, 0.7], clump: 0.7 }], ['tree/date-palm', 1.8, { s: [0.8, 1.15] }]], afloat: [['plant/water-lilies', 0.6, { s: [0.35, 0.6], clump: 0.85 }]], rocks: rocks(0.4),
    stone: { stone: '#cbab7c', shadow: '#a07c54', iron: '#9a6238', mossy: 0 },
    wildlife: [['mammal/jerboa', 1.6, [1, 3], 'open'], ['mammal/caracal', 0.5, [1, 1], 'rock'], ['mammal/camel', 3, [3, 6], 'open'], ['wild/fennec-fox', 2, [1, 3], 'open'], ['mammal/stripedHyena', 0.7, [1, 1], 'open'], ['wild/golden-jackal', 0.9, [1, 2], 'open'], ['bird/ostrich', 1, [2, 4], 'open'], ['bird/falcon', 1, [1, 1], 'sky'], ['mammal/mouse', 1.6, [1, 3], 'open', { name: 'Desert mouse' }], ['mammal/donkey', 1, [1, 2], 'home'], ['mammal/hare', 1.2, [1, 2], 'open', { name: 'Cape hare' }], ['bird/stilt', 0.9, [2, 3], 'bank', { name: 'Black-winged stilt' }], ['bird/heron', 0.7, [1, 1], 'bank'], ['bird/duck', 0.7, [2, 3], 'water'], ['mammal/cat', 0.5, [1, 1], 'home']],
    homes: [['building/courtyard-house', 4, { colorway: 'desert-adobe' }], ['building/desert-camp', 1]],
    heart: [['building/mosque', 1], ['building/market-square', 1], ['building/desert-camp', 0.7]],
    farm: [['building/courtyard-house', 1, { colorway: 'desert-adobe' }], ['building/dovecote', 0.8, { colorway: 'desert-adobe' }], ['building/granary', 0.5]],
    outposts: [['building/desert-camp', 'open', 1], ['building/ruined-tower', 'height', 0.6, { colorway: 'desert-adobe' }], ['building/desert-camp', 'lake', 0.8]],
    yard: [['thing/bread-oven', 1.4], ['thing/plant-pots', 1.2], ['thing/sacks', 1], ['thing/stone-well', 0.8]],
    street: [['thing/stone-well', 1], ['thing/barrels', 1], ['thing/farm-cart', 0.8]],
    farmyard: [['thing/trough', 1.2], ['thing/sacks', 1.2]],
    stock: [['mammal/domesticGoat', 1.6, [4, 7]], ['mammal/camel', 2, [3, 5]], ['mammal/sheep', 1.2, [4, 7]], ['mammal/donkey', 0.8, [1, 2]]], green: 'sand', turf: 'sand',
    bounds: { style: 'wattle', height: 1.3 }, bridge: { road: { type: 'arches' }, path: { type: 'logs' } },
    works: ['solar', 'airfield', 'quarry', 'relief', 'camp'],
    cars: [['vehicle/bastion-110', 1.4], ['vehicle/pickup', 1], ['vehicle/motorcycle', 1]], parked: 0.35,
    through: [LORRY],
    boats: [],
    finds: ['geology/desert-rose', 'geology/sandstone', 'geology/gypsum', 'geology/halite', 'geology/ironstone', 'geology/limestone', 'geology/coquina'],
    sights: [['thing/stone-well', 'way', 'Desert well'], ['rock/cluster', 'height', 'Wind-worn rocks', 1.4], CRAG, old('tree/acacia', 'Lone acacia', 'open', 0.9), old('tree/date-palm', 'Old date palm', 'bank', 1.2), ['thing/tent', 'open', 'Traveller’s tent']],
    fields: [{ id: 'rows', ground: 'soil', share: 2, plants: [['thing/vegetable-rows', 2.6]] }, { id: 'orchard', ground: 'soil', share: 2, plants: [['tree/date-palm', 2.6, { s: [0.7, 1] }]] }],
  },
  {
    id: 'amazon', name: 'Amazon river', emoji: '🦜', biome: 'rainforest', where: 'the Amazon basin', about: 'A great brown river through towering rainforest, with houses on stilts along its banks.',
    realms: ['amazonia'], habitats: ['rainforest', 'wetland'],
    plan: { land: 'plains', height: 12, rugged: 0.5, river: 3, lakes: 0.5, woods: 0.88, flowers: 0.5, rocks: 0.05, wildlife: 0.75, people: 1, farming: 0.05 }, lands: ['plains', 'hills', 'wetland'],
    rain: 1.6, rock: 'soil', scree: 'jungle', bank: 'mud', bed: 'mud', road: 'track', strata: 'laterite', env: { water: 'silt', backdrop: 'rainforest', season: 'summer', time: 10, weather: 'cloudy' },
    communities: [
      zone('varzea', 'Flooded forest', '#4e7a3e', { wet: DAMP, wood: [0.3, 0.42, 1, 1] }, [['jungle', 4], ['mud', 1.4]], [['tree/jungle', 0.45, { s: [0.55, 0.85] }], ['tree/palm', 0.9, { s: [0.6, 1.05] }], ['tree/broadleaf', 0.7, { s: T }], ['plant/heliconia', 2.4, { clump: 0.6 }], ['tree/banana', 0.5, { clump: 0.7 }], ['plant/bracken', 2, { clump: 0.5 }], ['feature/log', 0.2]]),
      zone('terra-firme', 'Tall rainforest', '#2f6a35', { wood: IN, wet: DRY }, [['jungle', 5], ['forest', 1.4]], [['tree/jungle', 0.7, { s: [0.7, 1.05] }], ['tree/broadleaf', 1.1, { s: [0.9, 1.3] }], ['tree/palm', 0.8, { s: [0.5, 0.95] }], ['tree/tree-fern', 0.4, { s: T }], ['plant/monstera', 2.4, { clump: 0.5, s: [0.9, 1.5] }], ['plant/heliconia', 1.8, { clump: 0.6 }], ['plant/bromeliad', 1.4, { clump: 0.5 }], ['tree/banana', 0.3, { clump: 0.7 }], ['plant/bracken', 2.4, { clump: 0.5 }], ['feature/log', 0.2]]),
      zone('clearing', 'River grass', '#8bab52', { wood: OUT }, [['grass', 3], ['jungle', 1.4], ['soil', 0.6]], [['plant/pampas-grass', 1.6, { clump: 0.6 }], ['plant/heliconia', 1.4, { clump: 0.7 }], ['tree/shrub', 1, { clump: 0.5 }], ['tree/palm', 0.15, { s: T }]]),
    ],
    shore: [['plant/reeds', 4, { s: [0.45, 0.8], clump: 0.8 }], ['plant/heliconia', 2, { clump: 0.6 }], ['tree/palm', 0.8, { s: [0.6, 1] }]], afloat: [['plant/water-lilies', 2.4, { s: [0.6, 1.1], clump: 0.85 }]], rocks: [],
    wildlife: [['mammal/jaguar', 0.8, [1, 1], 'bank'], ['mammal/capybara', 2.4, [3, 6], 'bank'], ['mammal/anteater', 1.2, [1, 2], 'open'], ['mammal/ringTailedCoati', 1.4, [2, 4], 'wood'], ['mammal/tamandua', 0.8, [1, 1], 'wood'], ['mammal/marmoset', 1, [2, 4], 'wood'], ['mammal/armadillo', 0.7, [1, 1], 'open'], ['bird/macaw', 2, [2, 4], 'tree'], ['bird/toucan', 1.4, [1, 2], 'tree'], ['reptile/green-iguana', 1.2, [1, 2], 'bank'], ['reptile/poison-dart-frog', 1.2, [1, 3], 'log'], ['wild/glass-frog', 0.8, [1, 1], 'bank'], ['wild/blue-morpho', 1.4, [2, 3], 'flower'], ['wild/tarantula', 0.9, [1, 1], 'log'], ['bird/spoonbill', 1, [2, 4], 'bank'], ['aqua/neon-school', 0.9, [1, 1], 'deep'], ['aqua/angelfish', 0.8, [2, 4], 'deep'], ['mammal/cougar', 0.4, [1, 1], 'wood'], ['reptile/caecilian', 0.5, [1, 1], 'wood'], ['wild/velvet-worm', 0.5, [1, 1], 'log'], ['wild/giant-centipede', 0.5, [1, 1], 'log'], ['reptile/cane-toad', 0.6, [1, 1], 'open']],
    homes: [['building/stilt-house', 4, { roof: 'thatch' }], ['building/hut', 0.6]],
    heart: [['building/chapel', 0.7, { colorway: 'coastal' }], ['building/school', 0.4], ['building/market-square', 0.5]],
    farm: [['building/stilt-house', 1, { roof: 'thatch' }], ['building/hen-house', 0.8]],
    outposts: [['building/canopy-walk', 'wood', 1], ['building/ranger-station', 'river', 0.8], ['building/bird-hide', 'lake', 0.7], ['building/fishing-pier', 'river', 0.6], ['building/treehouse', 'wood', 0.7]],
    yard: [['thing/drying-rack', 1.2], ['thing/campfire', 1], ['thing/crates', 0.8]],
    street: [['thing/dinghy', 2], ['thing/signpost', 0.8]],
    farmyard: [['thing/crates', 1], ['thing/hen-coop', 1]],
    stock: [['bird/rooster', 1.4, [3, 6]], ['mammal/pig', 0.8, [2, 3]]], green: 'soil',
    bounds: WATTLE, bridge: { road: { type: 'timber' }, path: { type: 'suspension' } },
    works: ['airfield', 'landing', 'timber', 'marina', 'relief', 'base'],
    cars: [['vehicle/dirt-bike', 1.4], ['vehicle/motorcycle', 1], ['vehicle/ridge-quad', 0.6]], parked: 0.35,
    through: [LORRY],
    boats: [['thing/dinghy', 3], ['vehicle/houseboat', 0.9], ['vehicle/seaplane', 0.6]],
    finds: ['geology/bauxite', 'geology/kaolinite', 'geology/ironstone', 'geology/manganese-ore', 'geology/mudstone', 'geology/quartz'],
    sights: [old('tree/jungle', 'Kapok tree', 'wood', 1.35), ['thing/dinghy', 'bank', 'Boat on the bank'], ['rock/cluster', 'bank', 'River boulders'], ['thing/drying-rack', 'way'], old('tree/palm', 'Old palm', 'open', 1.2)],
    fields: [{ id: 'orchard', ground: 'jungle', share: 2, plants: [['tree/banana', 6, { s: [0.7, 1] }]] }, { id: 'rows', ground: 'soil', share: 1, plants: [['thing/vegetable-rows', 2.4]] }],
  },
  {
    id: 'jungle', name: 'Monsoon jungle', emoji: '🐅', biome: 'rainforest', where: 'Southeast Asia', about: 'Temples in the trees, rice paddies and lotus ponds, elephants and a tiger.',
    realms: ['southeast-asia', 'coral-seas'], habitats: ['rainforest', 'wetland', 'forest', 'shore', 'reef'],
    plan: { land: 'hills', height: 30, rugged: 0.55, river: 2, lakes: 0.5, woods: 0.68, flowers: 0.5, rocks: 0.25, wildlife: 0.6, people: 2, farming: 0.35 }, lands: ['hills', 'valley', 'mountains', 'island'],
    rain: 1.5, rock: 'rock', scree: 'jungle', bank: 'mud', bed: 'mud', road: 'track', beach: 'sand', strata: 'laterite', env: { water: 'silt', backdrop: 'rainforest', season: 'summer', time: 8.5 },
    communities: [
      zone('gallery', 'River bamboo', '#7f9f45', { wet: DAMP }, [['jungle', 3], ['grass', 1.4], ['mud', 0.8]], [['tree/bamboo', 1.1, { s: [0.6, 1], clump: 0.6 }], ['tree/palm', 0.6, { s: T }], ['tree/banana', 0.8, { clump: 0.7 }], ['plant/heliconia', 1.4, { clump: 0.6 }], ['plant/bracken', 2.4, { clump: 0.5 }]]),
      zone('rainforest', 'Tall jungle', '#316b38', { wood: IN, alt: [-1, -1, 0.72, 0.9] }, [['jungle', 5], ['forest', 1]], [['tree/jungle', 0.6, { s: [0.65, 1] }], ['tree/broadleaf', 1.1, { s: [0.9, 1.3] }], ['tree/tree-fern', 0.7, { s: T }], ['tree/palm', 0.5, { s: T }], ['tree/bamboo', 0.35, { s: [0.7, 1], clump: 0.8 }], ['plant/bracken', 3, { clump: 0.5 }], ['plant/nepenthes-pitcher-plant', 0.5, { clump: 0.8 }], ['tree/banana', 0.4, { clump: 0.7 }], ['feature/log', 0.16]]),
      zone('cloud-forest', 'Cloud forest', '#4a7a55', { wood: IN, alt: [0.6, 0.78, 1, 1.2] }, [['jungle', 2.4], ['moss', 3]], [['tree/tree-fern', 1.4, { s: T }], ['tree/broadleaf', 1, { s: [0.6, 0.9] }], ['plant/moss', 5, { clump: 0.5 }], ['plant/nepenthes-pitcher-plant', 0.8, { clump: 0.7 }], ['plant/bracken', 3, { clump: 0.5 }]]),
      zone('grass', 'Elephant grass', '#a3ae52', { wood: OUT, wet: DRY }, [['grass', 4], ['jungle', 1], ['dry', 0.8]], [['plant/pampas-grass', 2.6, { clump: 0.6 }], ['tree/shrub', 0.8, { clump: 0.5 }], ['tree/palm', 0.12, { s: T }], ['plant/fountain-grass', 1.4, { clump: 0.6 }]]),
    ],
    reef: true, seas: reefSea(
      [['reef/finger', 0.4, { s: [0.6, 1.1], clump: 0.75 }], ['reef/leather', 0.4, { s: [0.8, 1.5], clump: 0.6 }], ['wild/giant-clam', 0.12, { s: [0.7, 1.2] }]],
      [['reef/staghorn-thicket', 3, { s: [0.6, 1.2], clump: 0.5 }], ['aqua/plate-coral', 2.4, { s: [0.9, 1.8] }], ['aqua/stony-coral', 1.6, { s: [0.7, 1.6] }]],
      [['aqua/plate-coral', 2.4, { s: [1, 2.4], clump: 0.3 }], ['reef/staghorn-thicket', 2.2, { s: [0.7, 1.35], clump: 0.55 }], ['reef/cabbage', 1.8, { s: [0.7, 1.5], clump: 0.35 }], ['aqua/stony-coral', 1.4, { s: [0.9, 2.2] }], ['reef/leather', 1, { s: [0.7, 1.4], clump: 0.4 }], ['reef/carnation', 1, { s: [0.8, 1.6], clump: 0.4 }], ['wild/giant-clam', 0.2, { s: [0.8, 1.4] }], ['wild/barrel-sponge', 0.4, { s: [0.8, 1.5] }]]),
    shore: [['plant/reeds', 3, { s: [0.45, 0.8], clump: 0.8 }], ['plant/bracken', 2], ['tree/palm', 0.5, { s: T }]], afloat: [['plant/lotus', 3, { clump: 0.7 }], ['plant/water-lilies', 1, { s: [0.4, 0.7], clump: 0.8 }]], rocks: rocks(0.8),
    wildlife: [['mammal/orangutan', 1, [1, 2], 'wood'], ['mammal/macaque', 1.6, [3, 6], 'home'], ['mammal/tapir', 0.8, [1, 2], 'bank'], ['mammal/sunBear', 0.7, [1, 1], 'wood'], ['mammal/tiger', 0.9, [1, 1], 'wood'], ['mammal/asianElephant', 2.4, [3, 5], 'bank'], ['mammal/leopard', 0.5, [1, 1], 'tree'], ['bird/hornbill', 1.6, [1, 2], 'tree'], ['bird/peacock', 1.4, [1, 3], 'open'], ['reptile/king-cobra', 0.8, [1, 1], 'open'], ['reptile/reticulated-python', 0.8, [1, 1], 'wood'], ['mammal/boar', 1.8, [2, 4], 'wood'], ['mammal/blackRat', 1, [1, 2], 'wood'], ['wild/atlas-moth', 1, [1, 2], 'tree'], ['bird/kingfisher', 0.9, [1, 1], 'bank'], ['bird/heron', 1, [1, 2], 'bank'], ['wild/giant-centipede', 0.6, [1, 1], 'log'], ['wild/praying-mantis', 0.7, [1, 1], 'flower'], ['bird/pigeon', 0.8, [2, 4], 'home'], ['bird/duck', 0.8, [2, 4], 'water'], ['water/fish-school', 1, [2, 3], 'reef'], ['wild/clownfish', 0.6, [2, 3], 'reef'], ['wild/manta-ray', 0.6, [1, 1], 'sea'], ['reptile/green-sea-turtle', 0.8, [1, 2], 'sea']],
    homes: [['building/stilt-house', 4, { roof: 'thatch' }], ['building/longhouse', 0.8]],
    heart: [['building/stupa', 1], ['building/market-square', 0.8], ['building/pagoda', 0.7]],
    farm: [['building/stilt-house', 1, { roof: 'thatch' }], ['building/granary', 1], ['building/field-shelter', 0.6]],
    outposts: [['building/pagoda', 'height', 1], ['building/stupa', 'summit', 0.7], ['building/ranger-station', 'open', 0.5], ['building/canopy-walk', 'wood', 0.7], ['building/tea-pavilion', 'lake', 0.6]],
    yard: [['thing/plant-pots', 1.6], ['thing/drying-rack', 1], ['thing/sacks', 0.8]],
    street: [['thing/stone-lantern', 1.2], ['thing/signpost', 0.8], ['thing/farm-cart', 0.8]],
    farmyard: [['thing/farm-cart', 1.2], ['thing/sacks', 1.2], ['thing/hen-coop', 0.8]],
    stock: [['mammal/waterBuffalo', 1.8, [2, 4]], ['mammal/brahman', 0.6, [1, 3], 'Zebu'], ['bird/rooster', 1.2, [3, 6]], ['mammal/pig', 0.8, [2, 4]]], green: 'soil',
    bounds: BAMBOO, bridge: { road: { type: 'timber' }, path: { type: 'suspension' } },
    rail: { from: 384, train: ['vehicle/regional-train', 1, { colorway: 'Signal Blue' }] },
    works: ['harbour', 'quarry', 'landing', 'timber', 'camp', 'solar', 'marina', 'relief', 'stone-works'],
    cars: [['vehicle/motorcycle', 2], ['vehicle/city-bike', 1.2], ['vehicle/cruiser', 0.6], ['vehicle/farm-pickup', 0.6]], parked: 0.6,
    through: [LORRY], left: true,
    boats: [['thing/dinghy', 2], ['weather/fishing-boat', 1]],
    finds: ['geology/ruby', 'geology/sapphire', 'geology/limestone', 'geology/bauxite', 'geology/marble', 'geology/calcite', 'find/cowrie', 'find/conch'],
    sights: [old('tree/jungle', 'Strangler fig', 'wood', 1.3), ['thing/stone-lantern', 'way'], ['rock/cluster', 'wood', 'Mossy boulders', 1.1], ['thing/stone-well', 'way'], CRAG, ['thing/garden-obelisk', 'wood', 'Forgotten spire', 0.8]],
    fields: [{ id: 'paddy', ground: 'marsh', share: 4 }, { id: 'orchard', ground: 'jungle', share: 1.4, plants: [['tree/banana', 5, { s: [0.7, 1] }]] }, { id: 'rows', ground: 'soil', share: 1, plants: [['thing/vegetable-rows', 2.4]] }],
  },
  {
    id: 'bamboo', name: 'Panda mountains', emoji: '🐼', biome: 'forest', where: 'Sichuan, China', about: 'Misty bamboo slopes and pine crags, a timbered village and a pagoda over the gorge.',
    realms: ['east-asia', 'china'], habitats: ['forest', 'mountain', 'wetland', 'garden'],
    plan: { land: 'mountains', height: 74, rugged: 0.65, river: 2, lakes: 0.35, woods: 0.72, flowers: 0.4, rocks: 0.5, wildlife: 0.45, people: 2, farming: 0.25 }, lands: ['mountains', 'valley', 'hills'],
    rain: 1.2, snow: 0.9, rock: 'cliff', scree: 'moss', bank: 'gravel', bed: 'gravel', road: 'track', strata: 'granite', env: { water: 'clear', backdrop: 'mountains', season: 'spring', time: 8.5, weather: 'fog' },
    communities: [
      zone('river', 'River wood', '#7c9e4e', { wet: DAMP }, [['grass', 2.4], ['jungle', 1.4], ['gravel', 0.6]], [['tree/willow', 0.6, { s: T }], ['tree/bamboo', 0.7, { s: [0.5, 0.9], clump: 0.6 }], ['tree/shrub', 1.4, { clump: 0.5 }], ['plant/bracken', 2, { clump: 0.6 }]]),
      zone('bamboo', 'Bamboo forest', '#8fae48', { wood: IN, alt: [-1, -1, 0.5, 0.66] }, [['jungle', 2.4], ['forest', 2], ['moss', 0.8]], [['tree/bamboo', 3, { s: [0.7, 1.1], clump: 0.35 }], ['tree/broadleaf', 0.5, { s: T }], ['plant/bracken', 3, { clump: 0.6 }], ['plant/moss', 2, { clump: 0.6 }], ['feature/log', 0.1]]),
      zone('mixed', 'Maple and fir forest', '#4d7348', { wood: IN, alt: [0.4, 0.56, 0.82, 0.95] }, [['forest', 4], ['moss', 1.6]], [['tree/fir', 1.2, { s: T }], ['tree/maple', 0.8, { s: T }], ['tree/birch', 0.4, { s: T }], ['tree/bamboo', 0.5, { s: [0.4, 0.6], clump: 0.8 }], ['tree/shrub', 1], ['plant/moss', 2, { clump: 0.6 }]]),
      zone('meadow', 'Terrace grass', '#9dbb62', { wood: OUT, alt: [-1, -1, 0.66, 0.84] }, [['grass', 4], ['meadow', 1.6]], [['tree/cherry', 0.12, { s: T }], ['tree/shrub', 0.5, { clump: 0.6 }], ['plant/daisies', 1.4, { clump: 0.6 }], ['plant/hydrangea-shrub', 0.4, { clump: 0.7 }]]),
      zone('crags', 'Pine crags', '#8c9280', { alt: [0.74, 0.88, 1, 1.2] }, [['rock', 2.4], ['moss', 2], ['scree', 1]], [['tree/small-pine', 0.6, { s: [0.5, 1], clump: 0.5 }], ['plant/moss', 1.6, { clump: 0.6 }], ['plant/edelweiss', 0.6, { clump: 0.7 }]]),
    ],
    shore: [['plant/moss', 2], ['tree/shrub', 1, { clump: 0.5 }]], afloat: [['plant/lotus', 2.6, { clump: 0.75 }]], rocks: rocks(2),
    wildlife: [['mammal/redPanda', 1.4, [1, 2], 'wood'], ['mammal/macaque', 1.2, [3, 5], 'wood'], ['mammal/panda', 3, [1, 2], 'wood'], ['mammal/leopard', 0.6, [1, 1], 'rock'], ['wild/snow-leopard', 0.6, [1, 1], 'high'], ['mammal/boar', 1.6, [2, 4], 'wood'], ['mammal/blackRat', 1, [1, 2], 'farm'], ['reptile/chinese-giant-salamander', 1.2, [1, 1], 'bank'], ['bird/heron', 1.2, [1, 2], 'bank'], ['bird/kingfisher', 1, [1, 1], 'bank'], ['bird/duck', 1, [2, 4], 'water'], ['bird/falcon', 0.8, [1, 1], 'sky'], ['mammal/fox', 1, [1, 1], 'open'], ['mammal/hare', 1.2, [1, 2], 'open', { name: 'Hare' }], ['bird/crow', 0.9, [2, 3], 'open'], ['wild/praying-mantis', 0.8, [1, 1], 'flower'], ['wild/honeybee', 0.7, [1, 2], 'flower'], ['bird/rooster', 0.8, [2, 4], 'farm']],
    homes: [['building/japanese-house', 3, { covering: 'pantile' }], ['building/stilt-house', 1.4, { roof: 'shingle' }]], called: { 'building/japanese-house': 'Timber house' },
    heart: [['building/pagoda', 1], ['building/market-square', 0.7], ['building/tea-pavilion', 0.8]],
    farm: [['building/japanese-house', 1, { covering: 'pantile' }], ['building/granary', 0.7], ['building/shed', 0.6]],
    outposts: [['building/pagoda', 'height', 1], ['building/tea-pavilion', 'lake', 1], ['building/watchtower', 'summit', 0.6], ['building/ranger-station', 'wood', 0.6]],
    yard: [['thing/plant-pots', 1.6], ['thing/stone-lantern', 1], ['thing/raised-bed', 0.8], ['thing/garden-pond', 0.6]],
    street: [['thing/stone-lantern', 1.6], ['thing/moon-gate', 0.5], ['thing/bench', 1]],
    farmyard: [['thing/farm-cart', 1], ['thing/sacks', 1], ['thing/hen-coop', 0.8]],
    stock: [['mammal/waterBuffalo', 1, [1, 2]], ['mammal/pig', 1.2, [2, 4]], ['bird/rooster', 1.2, [3, 6]], ['bird/duck', 0.8, [3, 5]]],
    bounds: BAMBOO, bridge: { road: { type: 'arches', masonry: 'ashlar' }, path: { type: 'moon' } },
    rail: { from: 384, train: ['vehicle/regional-train', 1, { colorway: 'Overland Expedition' }], climb: 0.04 },
    works: ['quarry', 'solar', 'camp', 'stone-works', 'wind', 'relief', 'robot-farm'],
    cars: [['vehicle/e-bike', 2], ['vehicle/e-scooter', 1], ['vehicle/crossover', 0.8], ['vehicle/kestrel-ev', 0.7], ['vehicle/farm-pickup', 0.6]], parked: 0.5,
    through: [VAN, LORRY, MOTORHOME, BUS],
    boats: [['thing/dinghy', 1]],
    finds: ['geology/limestone', 'geology/cinnabar', 'geology/slate', 'geology/talc', 'geology/fluorite', 'geology/mixed-sulfide', 'geology/coal'],
    sights: [old('tree/small-pine', 'Crag pine', 'height', 1.4), ['thing/stone-lantern', 'way'], CRAG, VIEW, ['rock/cluster', 'bank', 'Stream boulders'], old('tree/cherry', 'Old cherry tree')],
    fields: [{ id: 'paddy', ground: 'marsh', share: 3 }, { id: 'rows', ground: 'soil', share: 2, plants: [['thing/vegetable-rows', 2.4]] }],
  },
  {
    id: 'japan', name: 'Cherry valley', emoji: '🌸', biome: 'forest', where: 'Japan', about: 'Cherry blossom along the river, a shrine on the hill and rice paddies between cedar woods.',
    realms: ['east-asia'], habitats: ['forest', 'mountain', 'wetland', 'grassland', 'garden'],
    plan: { land: 'valley', height: 44, rugged: 0.5, river: 2, lakes: 0.35, woods: 0.55, flowers: 0.6, rocks: 0.3, wildlife: 0.45, people: 2, farming: 0.45 }, lands: ['valley', 'hills', 'mountains', 'coast'],
    rain: 1.2, rock: 'rock', scree: 'forest', bank: 'gravel', bed: 'gravel', road: 'track', beach: 'sand', strata: 'loam', env: { water: 'clear', backdrop: 'mountains', season: 'spring', time: 9.5 },
    communities: [
      zone('riverside', 'Cherry riverside', '#d8a3b4', { wet: DAMP }, [['grass', 4], ['meadow', 2]], [['tree/cherry', 1.1, { s: T, clump: 0.4 }], ['tree/willow', 0.2, { s: T }], ['tree/shrub', 0.8, { clump: 0.6 }], ['plant/hydrangea-shrub', 0.8, { clump: 0.7 }]]),
      zone('cedar', 'Cedar forest', '#3a6146', { wood: IN, wet: DRY }, [['forest', 4], ['moss', 2]], [['tree/japanese-cedar', 1.6, { s: [0.7, 1.1] }], ['tree/pine', 0.3, { s: T }], ['tree/maple', 0.4, { s: T }], ['plant/bracken', 3, { clump: 0.6 }], ['plant/moss', 3, { clump: 0.5 }], ['plant/hydrangea-shrub', 0.6, { clump: 0.7 }], ['feature/log', 0.08]]),
      zone('maple', 'Maple wood', '#a2894a', { wood: [0.36, 0.5, 0.7, 0.86] }, [['forest', 3], ['moss', 1.6], ['grass', 1]], [['tree/maple', 1.4, { s: T }], ['tree/cherry', 0.4, { s: T }], ['tree/bamboo', 0.4, { s: [0.6, 0.9], clump: 0.85 }], ['tree/shrub', 1], ['plant/moss', 2.4, { clump: 0.6 }]]),
      zone('meadow', 'Meadow', '#9cba62', { wood: OUT, wet: DRY }, [['grass', 4], ['meadow', 2.4]], [['tree/cherry', 0.14, { s: T }], ['plant/daisies', 1.6, { clump: 0.6 }], ['plant/dandelions', 1.4, { clump: 0.6 }], ['tree/shrub', 0.3, { clump: 0.6 }], ['plant/pampas-grass', 0.4, { clump: 0.7 }]]),
      zone('ridge', 'Pine ridge', '#6f8866', { alt: [0.7, 0.84, 1, 1.2] }, [['rock', 1.4], ['moss', 2], ['forest', 1.4]], [['tree/small-pine', 0.9, { s: [0.6, 1.1] }], ['tree/pine', 0.3, { s: T }], ['plant/moss', 1.6, { clump: 0.6 }]]),
    ],
    seas: COOL_SEA,
    shore: [['plant/reeds', 3, { s: [0.4, 0.65], clump: 0.85 }], ['tree/cherry', 0.8, { s: T }], ['plant/moss', 1.4]], afloat: [['plant/lotus', 2.6, { clump: 0.7 }], ['plant/water-lilies', 0.8, { s: [0.35, 0.6], clump: 0.8 }]], rocks: rocks(1.2),
    wildlife: [['mammal/macaque', 1.6, [3, 6], 'wood', { name: 'Macaque' }], ['mammal/fox', 1.6, [1, 2], 'wood'], ['mammal/boar', 1.6, [2, 4], 'wood'], ['mammal/bear', 0.6, [1, 1], 'wood'], ['mammal/squirrel', 1.4, [1, 2], 'wood'], ['mammal/hare', 1.6, [1, 2], 'open', { name: 'Hare' }], ['mammal/fallowDeer', 2.4, [2, 5], 'open', { name: 'Deer' }], ['mammal/badger', 0.8, [1, 1], 'wood', { name: 'Badger' }], ['mammal/otter', 0.6, [1, 1], 'bank', { name: 'Otter' }], ['bird/heron', 1.4, [1, 2], 'bank'], ['bird/kingfisher', 1, [1, 1], 'bank'], ['bird/duck', 1.4, [2, 4], 'water'], ['bird/swan', 0.9, [2, 2], 'water'], ['bird/crow', 1, [2, 3], 'farm'], ['bird/falcon', 0.8, [1, 1], 'sky'], ['bird/pigeon', 0.8, [2, 4], 'home'], ['wild/honeybee', 0.7, [1, 2], 'flower'], ['wild/praying-mantis', 0.6, [1, 1], 'flower'], ['wild/stag-beetle', 0.8, [1, 1], 'log'], ['mammal/cat', 0.8, [1, 2], 'home'], ['water/fish-school', 0.6, [2, 3], 'reef']],
    homes: [['building/japanese-house', 1]],
    heart: [['building/shrine', 1], ['building/tea-pavilion', 0.8], ['building/pagoda', 0.7]],
    farm: [['building/japanese-house', 1], ['building/granary', 0.7], ['building/shed', 0.6]],
    outposts: [['building/shrine', 'height', 1], ['building/pagoda', 'height', 0.7], ['building/tea-pavilion', 'lake', 0.9], ['building/fishing-pier', 'shore', 0.6], ['building/light-station', 'headland', 0.6]],
    yard: [['thing/stone-lantern', 1.6], ['thing/garden-pond', 1], ['thing/topiary', 1], ['thing/plant-pots', 1]],
    street: [['thing/stone-lantern', 1.6], ['thing/torii', 0.6], ['thing/bench', 1], ['thing/signpost', 0.6]],
    farmyard: [['thing/sacks', 1.2], ['thing/farm-cart', 1], ['thing/log-pile', 1], ['thing/drying-rack', 1]],
    stock: [['mammal/cow', 1, [2, 3]], ['bird/rooster', 1, [3, 5]]],
    bounds: BAMBOO, bridge: { road: { type: 'moon', rise: 1.2 }, path: { type: 'moon' } },
    rail: { from: 256, train: ['vehicle/regional-train', 1, { colorway: 'Heritage Racing' }], climb: 0.04 },
    works: ['harbour', 'solar', 'camp', 'landing', 'robot-farm', 'timber', 'marina', 'quarry', 'relief'],
    cars: [['vehicle/pulse', 2], ['vehicle/kestrel-ev', 1], ['vehicle/linea', 1], ['vehicle/city-bike', 1.2], ['vehicle/farm-pickup', 0.6], ['vehicle/e-scooter', 0.5]], parked: 0.55,
    through: [VAN, LORRY, MOTORHOME, BUS], left: true,
    boats: [['weather/fishing-boat', 1.4], ['thing/dinghy', 1]],
    finds: ['geology/andesite', 'geology/obsidian', 'geology/sulfur', 'geology/scoria', 'geology/chalcedony', 'geology/volcanic-tuff', 'geology/serpentinite'],
    sights: [old('tree/cherry', 'Old cherry tree'), ['thing/stone-lantern', 'way'], ['thing/torii', 'way'], VIEW, ['rock/cluster', 'bank', 'Stream boulders'], old('tree/japanese-cedar', 'Old cedar', 'wood', 1.3)],
    fields: [{ id: 'paddy', ground: 'marsh', share: 4 }, { id: 'orchard', ground: 'meadow', share: 1, plants: [['tree/cherry', 2.4, { s: [0.6, 0.8] }]] }, { id: 'rows', ground: 'soil', share: 1.4, plants: [['thing/vegetable-rows', 2.4]] }],
  },
  {
    id: 'cliffs', name: 'Cliffs and bays', emoji: '⛵', biome: 'shore', where: 'the Atlantic coast of Europe', about: 'Puffin cliffs and sandy coves, with a lighthouse on the point and boats at the quay.',
    realms: ['europe', 'atlantic-europe', 'east-atlantic'], habitats: ['shore', 'headland', 'grassland', 'garden'],
    plan: { land: 'coast', height: 30, rugged: 0.6, river: 1, lakes: 0.2, woods: 0.16, flowers: 0.8, rocks: 0.5, wildlife: 0.55, people: 3, farming: 0.4 }, lands: ['coast', 'island'],
    windy: 75, rain: 1, rock: 'cliff', scree: 'grass', bank: 'gravel', bed: 'gravel', road: 'track', beach: 'sand', strata: 'granite', env: { water: 'sea', backdrop: 'coast', season: 'summer', time: 11 },
    communities: [
      zone('dune-grass', 'Dune grass', '#c9c07c', { sea: [2, 6, 20, 34], alt: [-1, -1, 0.14, 0.26], steep: [0, 0, 0.3, 0.5] }, [['sand', 3], ['dry', 2.4]], [['plant/fountain-grass', 4, { clump: 0.5, s: [0.5, 0.9] }], ['plant/daisies', 0.8, { clump: 0.7 }]]),
      zone('cliff-top', 'Cliff-top flowers', '#a9c06a', { sea: [2, 6, 40, 70], alt: [0.1, 0.2, 1, 1.2], wood: OUT }, [['meadow', 4], ['grass', 2.4], ['heath', 0.8]], [['plant/daisies', 3, { clump: 0.6 }], ['plant/foxglove', 1.2, { clump: 0.75 }], ['plant/heather', 4, { clump: 0.7 }], ['plant/clover', 1.6, { clump: 0.6 }], ['plant/bracken', 1, { clump: 0.8 }]]),
      zone('combe', 'Wooded combe', '#54793f', { wood: IN }, [['forest', 4], ['grass', 1], ['moss', 0.8]], [['tree/oak', 1, { s: [0.55, 0.85] }], ['tree/broadleaf', 0.8, { s: [0.7, 1] }], ['tree/birch', 0.4, { s: T }], ['tree/shrub', 1.6], ['plant/bracken', 4, { clump: 0.6 }], ['plant/bluebells', 6, { clump: 0.85 }], ['plant/foxglove', 1, { clump: 0.7 }]]),
      zone('marsh', 'Stream marsh', '#7f9a55', { wet: DAMP, wood: OUT }, [['grass', 2.4], ['marsh', 2]], [['plant/reeds', 2, { s: [0.4, 0.65], clump: 0.7 }], ['tree/willow', 0.2, { s: YOUNG }], ['plant/dandelions', 1.4, { clump: 0.6 }]]),
      zone('pasture', 'Sheep pasture', '#8fb35c', { wood: OUT, wet: DRY, sea: [16, 40, 9999, 9999] }, [['grass', 5], ['meadow', 1.6]], [['plant/clover', 1.4, { clump: 0.6 }], ['plant/daisies', 1.4, { clump: 0.6 }], ['tree/shrub', 0.2, { clump: 0.7 }]]),
      zone('moor', 'Moor', '#8a6b72', { alt: [0.6, 0.76, 1, 1.2], sea: [30, 60, 9999, 9999] }, [['heath', 4], ['grass', 1.6], ['rock', 0.5]], [['plant/heather', 12, { clump: 0.4 }], ['plant/bracken', 1.4, { clump: 0.8 }]]),
    ],
    seas: COOL_SEA,
    shore: [...REEDS, ['tree/shrub', 0.8]], afloat: LILIES, rocks: rocks(1.6),
    wildlife: [['bird/puffin', 3, [6, 10], 'beach'], ['bird/seagull', 2, [3, 6], 'beach'], ['water/seagull-flock', 0.8, [1, 1], 'sea'], ['mammal/rabbit', 2, [2, 5], 'open'], ['mammal/fox', 1, [1, 1], 'open'], ['mammal/badger', 0.8, [1, 1], 'wood'], ['mammal/hare', 0.8, [1, 1], 'open'], ['mammal/otter', 0.8, [1, 2], 'bank', { name: 'Otter' }], ['bird/falcon', 1, [1, 1], 'sky'], ['bird/crow', 1, [2, 3], 'farm'], ['wild/barn-owl', 0.8, [1, 1], 'farm'], ['bird/heron', 0.8, [1, 1], 'bank'], ['bird/robin', 0.8, [1, 1], 'home'], ['bird/sparrow', 0.8, [2, 3], 'home'], ['wild/bottlenose-dolphin', 1.2, [2, 3], 'sea'], ['wild/bumblebee', 0.8, [1, 2], 'flower'], ['wild/moon-jellyfish', 0.5, [2, 3], 'sea'], ['mammal/cat', 0.6, [1, 1], 'home'], ['mammal/dog', 0.4, [1, 1], 'home'], ['water/fish-school', 1, [2, 3], 'reef'], ['wild/cuttlefish', 0.4, [1, 2], 'reef']],
    homes: [['building/cottage', 3, { colorway: 'coastal' }], ['building/terrace', 2, { colorway: 'coastal' }], ['building/house', 1.4, { colorway: 'coastal' }]],
    heart: [['building/harbour-office', 1], ['building/pub', 1], ['building/chapel', 0.8], ['building/net-loft', 0.8], ['building/shop', 0.8, { colorway: 'coastal' }], ['building/hotel', 0.5, { colorway: 'coastal' }]],
    farm: [['building/farmhouse', 1, { walls: 'rubble' }], ['building/barn', 0.8], ['building/sheepfold', 0.8], ['building/shed', 0.5]],
    outposts: [['building/light-station', 'headland', 2], ['building/quay', 'shore', 3], ['building/beach-huts', 'shore', 0.8], ['building/pier', 'shore', 0.6], ['building/ruined-tower', 'height', 0.6], ['building/keep', 'headland', 0.5], ['building/lifeguard-tower', 'shore', 0.5]],
    yard: [['thing/lobster-pots', 1.6], ['thing/planter', 1], ['thing/flower-bed', 1], ['thing/bench', 1]],
    street: [['thing/lobster-pots', 1.6], ['thing/dinghy', 1.4], ['thing/anchor', 0.7], ['thing/lamp-post', 1.6], ['thing/bench', 1.4], ['thing/post-box', 0.6], ['thing/phone-box', 0.5]],
    farmyard: [['thing/hay-bales', 1.2], ['thing/trough', 1.2], ['thing/log-pile', 0.8]],
    stock: [['mammal/shetlandPony', 0.7, [2, 4]], ['mammal/sheep', 4, [6, 10]], ['mammal/cow', 1.4, [3, 5]], ['mammal/horse', 0.5, [1, 2]], ['bird/rooster', 0.6, [2, 4]]],
    bounds: DRY_STONE, bridge: { road: { type: 'arches', masonry: 'rubble' }, path: { type: 'timber' } },
    rail: { from: 384, train: ['vehicle/regional-train', 1, { colorway: 'Overland Expedition' }] },
    works: ['harbour', 'fort', 'camp', 'marina', 'wind', 'quarry', 'solar', 'airfield', 'relief', 'stone-works'],
    cars: [['vehicle/crossover', 1.6], ['vehicle/strada', 1.4], ['vehicle/pulse', 1], ['vehicle/camper-van', 0.9], ['vehicle/bicycle', 0.8], ['vehicle/mountain-bike', 0.5]], parked: 0.6,
    through: [VAN, LORRY, MOTORHOME, BUS],
    boats: [['weather/fishing-boat', 2], ['vehicle/sailboat', 1.6], ['human/kayak', 0.8], ['vehicle/sport-fisher', 0.5]],
    finds: ['geology/chalk', 'geology/chert', 'geology/limestone', 'geology/basalt', 'geology/serpentinite', 'find/scallop', 'find/mussels', 'find/mermaids-purse', 'find/cuttlebone', 'find/driftwood'],
    sights: [['thing/standing-stone', 'height'], ['thing/trilithon', 'height', 'Dolmen', 0.65], VIEW, ['thing/dinghy', 'shore', 'Boat on the beach'], ['thing/lobster-pots', 'shore'], SIGN, CRAG],
    fields: [{ id: 'pasture', ground: 'grass', share: 4 }, { id: 'hay', ground: 'meadow', share: 1 }, { id: 'crop', ground: 'crop', share: 1 }],
  },
  {
    id: 'caribbean', name: 'Tropical island', emoji: '🏝️', biome: 'shore', where: 'the Caribbean', about: 'White sand, mangroves and a forested peak in a warm blue sea.',
    realms: ['caribbean-islands', 'caribbean-sea'], habitats: ['shore', 'reef', 'rainforest', 'wetland', 'garden'],
    plan: { land: 'island', height: 40, rugged: 0.55, river: 1, lakes: 0.15, woods: 0.6, flowers: 0.6, rocks: 0.35, wildlife: 0.55, people: 2, farming: 0.15 }, lands: ['island', 'coast'],
    rain: 1.2, rock: 'rock', scree: 'jungle', bank: 'sand', bed: 'sand', road: 'track', beach: 'sand', strata: 'laterite', env: { water: 'lagoon', backdrop: 'coast', season: 'summer', time: 14 },
    communities: [
      zone('mangrove', 'Mangroves', '#5c8050', { sea: [-9, -4, 7, 14], alt: [-1, -1, 0.05, 0.1], steep: [0, 0, 0.14, 0.3], sun: [-1.2, -1.1, 0.1, 0.4] }, [['mud', 3], ['marsh', 1.4], ['sand', 0.8]], [['tree/mangrove', 2.6, { s: [0.6, 1.1], clump: 0.3 }]]),
      zone('strand', 'Palm beach', '#d5cc8c', { sea: [2, 5, 20, 34], alt: [-1, -1, 0.14, 0.24] }, [['sand', 5], ['dry', 0.8], ['grass', 0.6]], [['tree/palm', 1.1, { s: [0.65, 1.1], clump: 0.45 }], ['tree/shrub', 0.6, { s: [0.4, 0.8], clump: 0.6 }], ['plant/fountain-grass', 1, { clump: 0.6 }]]),
      zone('forest', 'Island forest', '#3a7040', { wood: IN, sea: [14, 26, 9999, 9999] }, [['jungle', 5], ['forest', 1]], [['tree/broadleaf', 1.3, { s: T }], ['tree/jungle', 0.35, { s: [0.5, 0.8] }], ['tree/palm', 0.6, { s: T }], ['tree/tree-fern', 0.4, { s: T }], ['plant/heliconia', 2, { clump: 0.6 }], ['tree/banana', 0.4, { clump: 0.7 }], ['plant/monstera', 1.4, { clump: 0.5, s: [0.9, 1.4] }], ['plant/bromeliad', 1, { clump: 0.6 }], ['plant/bracken', 1.6, { clump: 0.6 }]]),
      zone('scrub', 'Dry scrub', '#a4ab5c', { wood: OUT, sea: [12, 22, 9999, 9999] }, [['grass', 3], ['dry', 2.4], ['soil', 0.4]], [['tree/shrub', 1.4, { clump: 0.4, s: [0.6, 1.1] }], ['plant/agave', 0.6, { clump: 0.6, s: [0.8, 1.3] }], ['tree/palm', 0.15, { s: T }], ['plant/fountain-grass', 1.6, { clump: 0.6 }], ['plant/heliconia', 0.6, { clump: 0.8 }]]),
    ],
    reef: true, seas: reefSea(
      [['reef/finger', 0.35, { s: [0.6, 1.1], clump: 0.75 }], ['aqua/stony-coral', 0.4, { s: [0.9, 2], clump: 0.6 }], ['reef/sea-whip', 0.15, { clump: 0.7 }]],
      [['reef/elkhorn', 5, { s: [0.7, 1.35], clump: 0.5 }], ['aqua/stony-coral', 3, { s: [0.7, 1.8] }], ['reef/sea-fan', 1.6, { s: [0.6, 1.2], clump: 0.4 }]],
      [['reef/staghorn-thicket', 2.6, { s: [0.7, 1.35], clump: 0.55 }], ['reef/star-coral', 1.8, { s: [0.6, 1.4] }], ['aqua/stony-coral', 1.6, { s: [0.9, 2.2] }], ['reef/pillar', 0.5, { s: [0.7, 1.3], clump: 0.6 }], ['reef/sea-fan', 1.8, { s: [0.7, 1.4], clump: 0.3 }], ['reef/sea-whip', 1.1, { clump: 0.6 }], ['reef/tube-sponge', 1, { s: [0.7, 1.4], clump: 0.5 }], ['reef/vase-sponge', 0.8, { s: [0.7, 1.5] }], ['wild/barrel-sponge', 0.4, { s: [0.8, 1.6] }]]),
    shore: [['plant/reeds', 2.4, { s: [0.4, 0.7], clump: 0.85 }], ['plant/heliconia', 1.4, { clump: 0.6 }]], afloat: [], rocks: rocks(1),
    wildlife: [['bird/pelican', 2, [2, 5], 'beach'], ['reptile/green-sea-turtle', 1.6, [1, 2], 'beach'], ['bird/flamingo', 1.4, [4, 8], 'bank', { name: 'American flamingo' }], ['reptile/green-iguana', 1.6, [1, 3], 'rock'], ['aqua/hermit-crab', 1.2, [1, 3], 'beach'], ['wild/blue-crab', 1, [1, 2], 'beach'], ['wild/bottlenose-dolphin', 1.4, [2, 4], 'sea'], ['water/fish-school', 1.4, [2, 4], 'reef'], ['wild/manta-ray', 0.6, [1, 1], 'sea'], ['wild/lionfish', 0.6, [1, 2], 'reef'], ['bird/hummingbird', 1, [1, 2], 'flower'], ['wild/green-anole', 1, [1, 2], 'wood'], ['reptile/cane-toad', 0.8, [1, 1], 'open'], ['bird/seagull', 1, [2, 4], 'beach'], ['bird/heron', 0.7, [1, 1], 'bank', { name: 'Great blue heron' }], ['mammal/blackRat', 0.7, [1, 1], 'home'], ['bird/rooster', 0.8, [2, 4], 'home'], ['mammal/cat', 0.6, [1, 1], 'home'], ['bird/stilt', 0.8, [2, 3], 'beach']],
    homes: [['building/bungalow', 2.4, { colorway: 'coastal' }], ['building/stilt-house', 2, { roof: 'corrugated' }], ['building/beach-huts', 0.6]],
    heart: [['building/chapel', 0.8, { colorway: 'coastal' }], ['building/market-square', 1], ['building/hotel', 0.6, { colorway: 'coastal' }], ['building/shop', 0.7, { colorway: 'coastal' }]],
    farm: [['building/bungalow', 1, { colorway: 'coastal' }], ['building/shed', 0.8], ['building/windmill', 0.5]],
    outposts: [['building/light-station', 'headland', 1], ['building/fishing-pier', 'shore', 1], ['building/beach-huts', 'shore', 0.9], ['building/lifeguard-tower', 'shore', 0.8], ['building/pier', 'shore', 0.5], ['building/keep', 'headland', 0.5], ['building/boathouse', 'shore', 0.5]],
    yard: [['thing/plant-pots', 1.4], ['thing/dinghy', 1], ['thing/picnic-table', 1]],
    street: [['thing/dinghy', 1.6], ['thing/lamp-post', 1.4], ['thing/bench', 1], ['thing/lobster-pots', 1]],
    farmyard: [['thing/crates', 1.2], ['thing/barrels', 1], ['thing/hen-coop', 1]],
    stock: [['mammal/domesticGoat', 1.2, [2, 5]], ['bird/rooster', 1.4, [3, 6]], ['mammal/pig', 0.8, [2, 3]], ['mammal/donkey', 0.6, [1, 2]]], green: 'sand',
    bounds: PICKET, bridge: { road: { type: 'timber' }, path: { type: 'timber' } },
    works: ['marina', 'harbour', 'fort', 'camp', 'airfield', 'solar', 'wind', 'relief'],
    cars: [['vehicle/convertible', 1.4], ['vehicle/trail-4x4', 1.2], ['vehicle/city-bike', 1], ['vehicle/e-scooter', 0.7], ['vehicle/pickup', 0.6]], parked: 0.6,
    through: [VAN, LORRY, MOTORHOME], left: true,
    boats: [['vehicle/sailboat', 2], ['vehicle/sport-fisher', 1], ['vehicle/motor-yacht', 0.8], ['weather/fishing-boat', 1], ['vehicle/jet-ski', 0.6]],
    finds: ['geology/coquina', 'geology/limestone', 'geology/bauxite', 'geology/andesite', 'find/conch', 'find/sand-dollar', 'find/cowrie', 'find/sea-glass', 'find/dried-starfish', 'find/driftwood'],
    sights: [['thing/dinghy', 'shore', 'Boat on the beach'], ['find/driftwood', 'shore', 'Driftwood', 3], old('tree/palm', 'Old palm', 'shore', 1.15), ['rock/cluster', 'height', 'Peak rocks', 1.1], ['thing/lobster-pots', 'shore'], ['thing/drying-rack', 'shore'], old('tree/jungle', 'Old kapok', 'wood', 1.1)],
    fields: [{ id: 'orchard', ground: 'grass', share: 2, plants: [['tree/banana', 5, { s: [0.7, 1] }]] }, { id: 'rows', ground: 'soil', share: 1, plants: [['thing/vegetable-rows', 2.4]] }],
  },
];

/** a stand of plants or rocks as it is in a country: its rocks are of the country's stone */
export const rockOf = (place: Place, [asset, n, how]: Stand): Stand => (place.stone && asset.startsWith('rock/') ? [asset, n, { ...how, params: { ...place.stone, ...how?.params } }] : [asset, n, how]);
export const placeById = (id: string) => PLACES.find((p) => p.id === id) ?? PLACES[0];

const PLAN: RegionPlan = { place: 'vale', seed: 1, width: 256, depth: 256, land: 'valley', height: 34, rugged: 0.4, river: 2, lakes: 0.4, woods: 0.45, flowers: 0.5, rocks: 0.4, wildlife: 0.5, people: 2, farming: 0.4, marks: [] };
/** the places of work a land starts with: the most typical of its country that are sure to find room, more of them on a larger land */
const startsWith = (p: Place, plan: RegionPlan) => { const S = Math.min(plan.width, plan.depth); return p.works.filter((id) => { const w = worksById(id); return w && !w.armed && fits(w, plan); }).slice(0, S < 192 ? 0 : S < 300 ? 1 : S < 450 ? 2 : 3); };
/** a plan for a kind of country, with everything it does not say left to that country */
export function planFor(place: string, over: Partial<RegionPlan> = {}): RegionPlan {
  const p = placeById(place), plan: RegionPlan = { ...PLAN, ...p.plan, ...over, place: p.id, marks: over.marks ?? [] };
  // (a country's height is that of 256 m of it)
  if (over.height === undefined) plan.height = plan.land === p.plan.land ? heightIn(p.plan.height, 256, plan) : heightsOf(plan)[2];
  return { ...plan, works: over.works ?? startsWith(p, plan), rail: over.rail ?? hasRail(p, plan) };
}
/** whether a railway runs through a land from the start */
export const hasRail = (p: Place, plan: RegionPlan) => !!p.rail && plan.people > (p.rail.wild ? 0 : 1) && Math.min(plan.width, plan.depth) >= p.rail.from;
/** a plan with something changed; its places of work and its railway follow for as long as they are the ones it would start with */
function changed(plan: RegionPlan, over: Partial<RegionPlan>): RegionPlan {
  const p = placeById(plan.place), next = { ...plan, ...over, ...(!!plan.rail === hasRail(p, plan) ? { rail: hasRail(p, { ...plan, ...over }) } : {}) };
  return JSON.stringify(plan.works ?? []) === JSON.stringify(startsWith(p, plan)) ? { ...next, works: startsWith(p, next) } : next;
}
/** the same plan for land of another form, which rises as high as such land does */
export function planWithLand(plan: RegionPlan, land: Landform): RegionPlan { return changed(plan, { land, height: planFor(plan.place, { land, width: plan.width, depth: plan.depth }).height }); }
/** the same plan for a larger or smaller stretch of country: what was put on the map by hand keeps its place in it */
export function planWithSize(plan: RegionPlan, width: number, depth: number): RegionPlan {
  const was = Math.min(plan.width, plan.depth), kx = width / plan.width, kz = depth / plan.depth, k = Math.min(width, depth) / was;
  const marks = plan.marks.map((m): Mark => ('path' in m ? { ...m, path: m.path.map(([x, z]): [number, number] => [x * kx, z * kz]) } : { ...m, x: m.x * kx, z: m.z * kz, ...('r' in m ? { r: Math.round(m.r * Math.sqrt(k)) } : {}) }));
  return changed(plan, { width, depth, marks, height: heightIn(plan.height, was, { land: plan.land, width, depth }) });
}
/** the same stretch of land, with what was put on its map, in another country */
export function planWithPlace(plan: RegionPlan, place: string): RegionPlan {
  const { seed, width, depth } = plan, p = placeById(place), built = new Set([...p.homes, ...p.heart, ...p.farm, ...p.outposts].map((b) => b[0]));
  return planFor(place, { seed, width, depth, marks: plan.marks.filter((m) => m.kind === 'rail' ? !!p.rail : m.kind === 'landmark' ? built.has(m.asset ?? '') : m.kind === 'site' ? p.works.includes(m.asset ?? '') : true) });
}
