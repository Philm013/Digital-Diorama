import type { Season } from '../core/types.ts';

/**
 * The kinds of ground a land can be painted with. (No three.js here: the region generator reads them in a worker, where
 * a page's import map does not reach.)
 */
export interface GroundType {
  id: string;
  name: string;
  emoji: string;
  color: string;
  color2: string;
  /** the same two colours in autumn, for what grows and turns, and its picture then, where it lies under what has fallen */
  autumn?: [string, string];
  autumnPhoto?: string;
  /** groundcover densities per m² */
  grass?: number;
  /** its grass: the colour of the tips, and how high it stands (m) */
  grassColor?: string;
  tall?: number;
  flowers?: number;
  pebbles?: number;
  litter?: number;
  /** what grows or lies there under water, per m² (mussels and shells also where the tide falls dry) */
  seagrass?: number;
  algae?: number;
  corals?: number;
  rubble?: number;
  shells?: number;
  mussels?: number;
  /** strength of the fine speckle in the ground shader (0 smooth … 0.3 gritty) */
  grain?: number;
  /** a kind of sea floor: it is `whole` as well */
  sea?: boolean;
  /** it keeps its own colour under water, and its steep sides are made of it too (those of the others are bare rock); found on land and under the sea */
  whole?: boolean;
  /** under water it lies in ripples: how much (0..1) */
  ripple?: number;
  /** its picture in the realistic look (an id of materials/library.mjs), and how far that takes on the colours above (0..1) */
  photo?: string;
  tint?: number;
  /** how sharply it parts from the ground beside it: 1 (or nothing) runs into it over a stride or two, 4 has an edge */
  edge?: number;
}

// New types are only ever appended: saved dioramas store these indices.
export const GROUND_TYPES: GroundType[] = [
  { id: 'grass', name: 'Grass', emoji: '🌱', color: '#5f7836', color2: '#7f9249', autumn: ['#6f7539', '#8d8f4c'], grass: 4.2, grassColor: '#8f9d52', grain: 0.1, photo: 'lawn-grass', tint: 0.55 },
  { id: 'meadow', name: 'Meadow', emoji: '🌼', color: '#6f8240', color2: '#939e5b', autumn: ['#82783f', '#a4965a'], grass: 4, grassColor: '#9ca45c', tall: 0.5, flowers: 0.8, grain: 0.1, photo: 'wild-meadow-grass', tint: 0.6 },
  { id: 'forest', name: 'Forest floor', emoji: '🍂', color: '#4d3d25', color2: '#6a5432', autumn: ['#5e4224', '#805a2e'], autumnPhoto: 'autumn-leaf-litter', grass: 0.35, grassColor: '#6f7f40', tall: 0.3, litter: 3.5, pebbles: 0.1, grain: 0.18, photo: 'mossy-forest-floor', tint: 0.3 },
  { id: 'dry', name: 'Dry grass', emoji: '🌾', color: '#a8914f', color2: '#c4ad68', grass: 3.0, grassColor: '#c8ae66', tall: 0.55, grain: 0.12, photo: 'dry-savanna-grass', tint: 0.5 },
  { id: 'jungle', name: 'Jungle floor', emoji: '🌿', color: '#415229', color2: '#586a36', grass: 1.4, grassColor: '#5f7f3a', tall: 0.4, litter: 1.5, grain: 0.14, photo: 'wet-leaf-litter', tint: 0.5 },
  { id: 'soil', name: 'Soil', emoji: '🟫', color: '#654a32', color2: '#7a5a3c', pebbles: 0.15, grain: 0.16, photo: 'forest-soil', tint: 0.4 },
  { id: 'mud', name: 'Mud', emoji: '🪵', color: '#47382a', color2: '#56442f', pebbles: 0.05, grain: 0.08, photo: 'wet-mud', tint: 0.4 },
  { id: 'sand', name: 'Sand', emoji: '🏖️', color: '#d8c08b', color2: '#e8d4a2', grass: 0.06, grassColor: '#a9a35c', tall: 0.45, pebbles: 0.05, grain: 0.07, ripple: 0.7, photo: 'sand-soft', tint: 0.45 },
  { id: 'redsand', name: 'Desert sand', emoji: '🏜️', color: '#c98a54', color2: '#dba46c', grass: 0.03, grassColor: '#a6935a', grain: 0.07, photo: 'rippled-desert-sand', tint: 0.75 },
  { id: 'rock', name: 'Rock', emoji: '🪨', color: '#78756d', color2: '#918c82', pebbles: 0.9, grain: 0.22, photo: 'granite-cliff', tint: 0.35, edge: 1.5 },
  { id: 'gravel', name: 'Gravel', emoji: '⚪', color: '#8a8378', color2: '#a39a8b', pebbles: 3, grain: 0.3, photo: 'grey-gravel', tint: 0.3 },
  { id: 'moss', name: 'Tundra moss', emoji: '🍃', color: '#6b7a4c', color2: '#8a9361', autumn: ['#7b5438', '#99724a'], grass: 1.6, grassColor: '#8b9058', tall: 0.17, flowers: 0.12, grain: 0.14, photo: 'sheet-moss', tint: 0.5 },
  { id: 'snow', name: 'Snow', emoji: '❄️', color: '#e9eff4', color2: '#ffffff', grain: 0.03, photo: 'fresh-snow', tint: 0.5 },
  { id: 'ice', name: 'Ice', emoji: '🧊', color: '#b6d4e2', color2: '#d3e7f0', grain: 0.04, photo: 'cracked-river-ice', tint: 0.4, edge: 1.8 },
  { id: 'scree', name: 'Scree', emoji: '🪨', color: '#8c877c', color2: '#a7a193', pebbles: 2.4, grain: 0.32, photo: 'mountain-scree', tint: 0.3 },
  { id: 'cliff', name: 'Cliff rock', emoji: '⛰️', color: '#5e5850', color2: '#757068', pebbles: 0.3, grain: 0.26, photo: 'granite-cliff', tint: 0.6, edge: 1.5 },
  { id: 'ash', name: 'Volcanic ash', emoji: '🌋', color: '#3a3735', color2: '#4e4945', pebbles: 0.5, grain: 0.2, photo: 'volcanic-ash', tint: 0.6 },
  { id: 'clay', name: 'Red clay', emoji: '🧱', color: '#a0563a', color2: '#bb7550', pebbles: 0.15, grain: 0.14, photo: 'red-laterite-soil', tint: 0.6 },
  { id: 'salt', name: 'Salt flat', emoji: '🧂', color: '#e3ddcd', color2: '#f3efe5', grain: 0.05, photo: 'salt-flat-crust', tint: 0.5, edge: 1.2 },
  { id: 'heath', name: 'Heather', emoji: '🪻', color: '#6e5e5a', color2: '#857262', autumn: ['#6d4f45', '#8c6c52'], grass: 1.6, grassColor: '#7c6a5e', tall: 0.3, flowers: 0.9, grain: 0.16, photo: 'heather-in-bloom', tint: 0.3 },
  { id: 'marsh', name: 'Marsh reeds', emoji: '🎋', color: '#4d5c34', color2: '#64733f', autumn: ['#6f6338', '#8d7d4b'], grass: 5.2, grassColor: '#8b9550', tall: 0.85, litter: 0.4, grain: 0.12, photo: 'peat', tint: 0.5 },
  { id: 'shingle', name: 'Pebble beach', emoji: '🫧', color: '#948f85', color2: '#b1ab9e', pebbles: 4.5, grain: 0.34, photo: 'beach-shingle', tint: 0.2, edge: 1.3 },
  { id: 'track', name: 'Dirt road', emoji: '🛤️', color: '#8d7758', color2: '#a68f6c', pebbles: 0.5, grain: 0.2, photo: 'compacted-dirt-path', tint: 0.4, edge: 2.6 },
  { id: 'crop', name: 'Ripe crops', emoji: '🌾', color: '#b99a4b', color2: '#d1b45f', grass: 6.5, grassColor: '#d8b862', tall: 0.8, grain: 0.1, photo: 'ripe-wheat-field', tint: 0.4, edge: 3.5 },
  { id: 'seabed', name: 'Sandy seabed', emoji: '🏝️', color: '#d6c69c', color2: '#eadcb6', shells: 0.35, grain: 0.05, sea: true, ripple: 1, photo: 'sand-soft', tint: 0.3 },
  { id: 'rubble', name: 'Coral rubble', emoji: '🦴', color: '#b3a088', color2: '#cfc0a8', rubble: 5, shells: 0.5, corals: 0.12, grain: 0.3, sea: true, photo: 'coral-rubble', tint: 0.25 },
  { id: 'reef', name: 'Living reef', emoji: '🪸', color: '#7a6644', color2: '#9a6b70', corals: 2.6, algae: 0.5, rubble: 0.4, grain: 0.32, sea: true, photo: 'reef-living', tint: 0, edge: 1.6 },
  { id: 'coralline', name: 'Pink coral rock', emoji: '🩷', color: '#a86f7d', color2: '#c697a0', corals: 0.8, algae: 0.25, grain: 0.26, sea: true, photo: 'reef-living', tint: 0.6, edge: 1.5 },
  { id: 'seagrass', name: 'Seagrass meadow', emoji: '🌿', color: '#9c9560', color2: '#bdb27c', seagrass: 9, shells: 0.15, grain: 0.1, sea: true, ripple: 0.4, photo: 'sand-soft', tint: 0.55, edge: 1.8 },
  { id: 'algae', name: 'Seaweed rock', emoji: '🥬', color: '#5a6436', color2: '#7b7f45', algae: 4.5, rubble: 0.3, grain: 0.22, sea: true, photo: 'rock-mossy', tint: 0.5, edge: 1.4 },
  { id: 'kelpbed', name: 'Kelp forest floor', emoji: '🟤', color: '#59503f', color2: '#776a4e', algae: 2.2, pebbles: 1.2, corals: 0.2, grain: 0.28, sea: true, photo: 'rock-sea', tint: 0.4 },
  { id: 'shells', name: 'Shell sand', emoji: '🐚', color: '#d9c7b2', color2: '#ece0ce', shells: 4, rubble: 0.6, grain: 0.18, sea: true, ripple: 0.35, photo: 'shell-beach', tint: 0.3 },
  { id: 'ooze', name: 'Deep-sea mud', emoji: '🌑', color: '#837d70', color2: '#99917f', grain: 0.05, sea: true, ripple: 0.12, photo: 'grey-marsh-clay', tint: 0.6 },
  { id: 'mussels', name: 'Mussel bed', emoji: '🦪', color: '#3c4450', color2: '#585f6a', mussels: 16, algae: 0.8, grain: 0.24, sea: true, photo: 'mussel-bed', tint: 0.75, edge: 1.8 },
  { id: 'vent', name: 'Vent crust', emoji: '♨️', color: '#46382f', color2: '#8c5c34', rubble: 0.4, grain: 0.3, sea: true, photo: 'ropy-pahoehoe-lava', tint: 0.5, edge: 1.4 },
  { id: 'tallgrass', name: 'Tall prairie grass', emoji: '🦬', color: '#7b8344', color2: '#a0985a', autumn: ['#8c6e3a', '#ab8b4e'], grass: 4.6, grassColor: '#bcab66', tall: 0.95, flowers: 0.25, grain: 0.12, photo: 'wild-meadow-grass', tint: 0.7 },
];
/** the two colours of a kind of ground at a time of year, and its picture */
export const groundColours = (g: GroundType, season: Season): [string, string] => (season === 'autumn' && g.autumn) || [g.color, g.color2];
export const groundPhoto = (g: GroundType, season: Season): string | undefined => (season === 'autumn' && g.autumnPhoto) || g.photo;
export const GROUND_INDEX: Record<string, number> = Object.fromEntries(GROUND_TYPES.map((g, i) => [g.id, i]));
/** the grounds of dry land that the bed of the sea has too */
const ON_BOTH = ['sand', 'gravel', 'rock', 'cliff', 'mud', 'ash'];
/** whether a ground is found on this side: on dry land, or on the bed of the sea */
export const groundOn = (g: GroundType, sea: boolean): boolean => !!g.whole || (sea ? !!g.sea || ON_BOTH.includes(g.id) : !g.sea);
