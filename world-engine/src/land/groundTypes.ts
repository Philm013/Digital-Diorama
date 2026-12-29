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
  /** groundcover densities per m² */
  grass?: number;
  grassColor?: string;
  flowers?: number;
  pebbles?: number;
  litter?: number;
  /** strength of the fine speckle in the ground shader (0 smooth … 0.3 gritty) */
  grain?: number;
}

// New types are only ever appended: saved dioramas store these indices.
export const GROUND_TYPES: GroundType[] = [
  { id: 'grass', name: 'Grass', emoji: '🌱', color: '#5c8a3a', color2: '#77a347', grass: 4.2, grassColor: '#79aa45', grain: 0.1 },
  { id: 'meadow', name: 'Meadow', emoji: '🌼', color: '#6a9541', color2: '#8db45a', grass: 3.4, grassColor: '#88b850', flowers: 0.8, grain: 0.1 },
  { id: 'forest', name: 'Forest floor', emoji: '🍂', color: '#4d3d25', color2: '#6a5432', grass: 0.35, grassColor: '#5e7d36', litter: 3.5, pebbles: 0.1, grain: 0.18 },
  { id: 'dry', name: 'Dry grass', emoji: '🌾', color: '#a8914f', color2: '#c4ad68', grass: 3.0, grassColor: '#c8ae5e', grain: 0.12 },
  { id: 'jungle', name: 'Jungle floor', emoji: '🌿', color: '#3c5527', color2: '#536f34', grass: 1.4, grassColor: '#3f7a32', litter: 1.5, grain: 0.14 },
  { id: 'soil', name: 'Soil', emoji: '🟫', color: '#654a32', color2: '#7a5a3c', pebbles: 0.15, grain: 0.16 },
  { id: 'mud', name: 'Mud', emoji: '🪵', color: '#47382a', color2: '#56442f', pebbles: 0.05, grain: 0.08 },
  { id: 'sand', name: 'Sand', emoji: '🏖️', color: '#d8c08b', color2: '#e8d4a2', grass: 0.06, grassColor: '#a9a35c', pebbles: 0.05, grain: 0.07 },
  { id: 'redsand', name: 'Desert sand', emoji: '🏜️', color: '#c98a54', color2: '#dba46c', grass: 0.03, grassColor: '#a6935a', grain: 0.07 },
  { id: 'rock', name: 'Rock', emoji: '🪨', color: '#78756d', color2: '#918c82', pebbles: 0.9, grain: 0.22 },
  { id: 'gravel', name: 'Gravel', emoji: '⚪', color: '#8a8378', color2: '#a39a8b', pebbles: 3, grain: 0.3 },
  { id: 'moss', name: 'Tundra moss', emoji: '🍃', color: '#6b7a4c', color2: '#8a9361', grass: 1.2, grassColor: '#7f8b52', flowers: 0.12, grain: 0.14 },
  { id: 'snow', name: 'Snow', emoji: '❄️', color: '#e9eff4', color2: '#ffffff', grain: 0.03 },
  { id: 'ice', name: 'Ice', emoji: '🧊', color: '#b6d4e2', color2: '#d3e7f0', grain: 0.04 },
  { id: 'scree', name: 'Scree', emoji: '🪨', color: '#8c877c', color2: '#a7a193', pebbles: 2.4, grain: 0.32 },
  { id: 'cliff', name: 'Cliff rock', emoji: '⛰️', color: '#5e5850', color2: '#757068', pebbles: 0.3, grain: 0.26 },
  { id: 'ash', name: 'Volcanic ash', emoji: '🌋', color: '#3a3735', color2: '#4e4945', pebbles: 0.5, grain: 0.2 },
  { id: 'clay', name: 'Red clay', emoji: '🧱', color: '#a0563a', color2: '#bb7550', pebbles: 0.15, grain: 0.14 },
  { id: 'salt', name: 'Salt flat', emoji: '🧂', color: '#e3ddcd', color2: '#f3efe5', grain: 0.05 },
  { id: 'heath', name: 'Heather', emoji: '🪻', color: '#6e5e5a', color2: '#857262', grass: 1.6, grassColor: '#7c6a5e', flowers: 0.9, grain: 0.16 },
  { id: 'marsh', name: 'Marsh reeds', emoji: '🎋', color: '#4d5c34', color2: '#64733f', grass: 5.2, grassColor: '#7f9147', litter: 0.4, grain: 0.12 },
  { id: 'shingle', name: 'Pebble beach', emoji: '🫧', color: '#948f85', color2: '#b1ab9e', pebbles: 4.5, grain: 0.34 },
  { id: 'track', name: 'Dirt road', emoji: '🛤️', color: '#8d7758', color2: '#a68f6c', pebbles: 0.5, grain: 0.2 },
  { id: 'crop', name: 'Ripe crops', emoji: '🌾', color: '#b99a4b', color2: '#d1b45f', grass: 6.5, grassColor: '#d8b855', grain: 0.1 },
];
export const GROUND_INDEX: Record<string, number> = Object.fromEntries(GROUND_TYPES.map((g, i) => [g.id, i]));
/** size of the palette arrays in the shader */
export const MAX_GROUND = 24;
