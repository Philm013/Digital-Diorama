import { clamp } from '../core/math.ts';
import type { AreaMark, Landform, LineMark, Mark, PlaceMark, RegionPlan } from './types.ts';

// The choices of a plan in plain words, for the screens (and the assistants) that offer them.

export const LANDFORMS: Record<Landform, { name: string; emoji: string; about: string }> = {
  valley: { name: 'Valley', emoji: '🏞️', about: 'A river between two slopes' },
  hills: { name: 'Hills', emoji: '⛰️', about: 'Rounded hills with streams between them' },
  mountains: { name: 'Mountains', emoji: '🏔️', about: 'Ridges and peaks above steep valleys' },
  plains: { name: 'Plains', emoji: '🌾', about: 'Wide, gently rolling country' },
  canyon: { name: 'Canyon', emoji: '🏜️', about: 'A tableland cut deep by its river' },
  dunes: { name: 'Dunes', emoji: '🐪', about: 'Crests of sand across the wind' },
  coast: { name: 'Coast', emoji: '🏖️', about: 'Land on one side, the sea on the other' },
  island: { name: 'Island', emoji: '🏝️', about: 'Sea all round' },
  wetland: { name: 'Wetland', emoji: '🪷', about: 'Flat ground full of slow water' },
};

/** how large a land may be: its longer side in metres, and what that means for the device that shows it */
export const LAND_SIZES = [
  { size: 128, name: 'Small', about: 'A farm and its surroundings' },
  { size: 192, name: 'Medium', about: 'A hamlet between its fields' },
  { size: 256, name: 'Large', about: 'A village and its valley' },
  { size: 384, name: 'Very large', about: 'A country to get lost in' },
  { size: 512, name: 'Huge', about: 'For a fast computer' },
];
export const RIVERS = ['None', 'A stream', 'A river', 'A great river'];
export const PEOPLE = ['Nobody', 'A farm or a camp', 'A hamlet', 'A village', 'A small town'];

/** the sliders of a plan: what each one is called, and what its ends mean */
export const MEASURES: { key: 'height' | 'rugged' | 'lakes' | 'woods' | 'flowers' | 'rocks' | 'wildlife' | 'farming'; name: string; emoji: string; words: string[] }[] = [
  { key: 'height', name: 'How high it rises', emoji: '📏', words: [] },
  { key: 'rugged', name: 'How rugged', emoji: '🪨', words: ['Soft', 'Gentle', 'Broken', 'Rugged', 'Craggy'] },
  { key: 'lakes', name: 'Lakes and ponds', emoji: '💧', words: ['None', 'A pond', 'A few', 'Several', 'Many'] },
  { key: 'woods', name: 'Woods', emoji: '🌳', words: ['Open', 'Copses', 'Half wooded', 'Wooded', 'Forest'] },
  { key: 'flowers', name: 'Flowers', emoji: '🌼', words: ['Few', 'Some', 'Many', 'Full of them', 'In full bloom'] },
  { key: 'rocks', name: 'Rocks', emoji: '🪨', words: ['None', 'A few', 'Some', 'Many', 'Stony'] },
  { key: 'wildlife', name: 'Wildlife', emoji: '🦌', words: ['None', 'Shy', 'Some', 'Plenty', 'Teeming'] },
  { key: 'farming', name: 'Farmland', emoji: '🚜', words: ['None', 'A few fields', 'Some', 'Much', 'Mostly fields'] },
];
/** what a share (0..1) means, in the words of its slider */
export const inWords = (words: string[], v: number) => words[clamp(Math.round(v * (words.length - 1)), v > 0.02 ? 1 : 0, words.length - 1)];
/** how high a land of its size and form can sensibly rise (m): the least, the most, and what is usual */
export const heightsOf = ({ land, width, depth }: Pick<RegionPlan, 'land' | 'width' | 'depth'>): [number, number, number] => {
  const S = Math.min(width, depth), [low, high, mid] = { mountains: [0.12, 0.5, 0.34], canyon: [0.06, 0.2, 0.14], valley: [0.04, 0.28, 0.14], hills: [0.03, 0.2, 0.12], coast: [0.03, 0.26, 0.13], island: [0.03, 0.26, 0.15], dunes: [0.02, 0.09, 0.055], plains: [0.01, 0.06, 0.04], wetland: [0.006, 0.025, 0.014] }[land];
  return [Math.max(2, Math.round(S * low)), Math.max(6, Math.round(S * high)), Math.max(3, Math.round(S * mid))];
};
/** a height in a land of one size, in a land of another */
export const heightIn = (height: number, was: number, plan: Pick<RegionPlan, 'land' | 'width' | 'depth'>) => { const [low, high] = heightsOf(plan); return clamp(Math.round(height * (Math.min(plan.width, plan.depth) / was) ** 0.65 * 10) / 10, low, high); };

type MarkKind = Mark['kind'];
/** what can be put on the map by hand. `r`: how far it reaches (usual, least, most), `h`: how high it stands or how deep it lies, for its reach */
export const MARKS: Record<MarkKind, { name: string; emoji: string; about: string; draw: 'area' | 'line' | 'place'; r?: [number, number, number]; h?: { name: string; of: (r: number) => number; from: number; to: number } }> = {
  mountain: { name: 'Mountain', emoji: '🏔️', about: 'A peak of its own', draw: 'area', r: [55, 25, 130], h: { name: 'Height', of: (r) => r * 0.75, from: 10, to: 110 } },
  hill: { name: 'Hill', emoji: '⛰️', about: 'A rounded rise', draw: 'area', r: [34, 12, 80], h: { name: 'Height', of: (r) => r * 0.3, from: 2, to: 30 } },
  plateau: { name: 'Level ground', emoji: '🟫', about: 'A flat place high up, to look out from', draw: 'area', r: [30, 10, 80] },
  hollow: { name: 'Hollow', emoji: '🥣', about: 'A dip in the land, where water gathers', draw: 'area', r: [30, 12, 70] },
  lake: { name: 'Lake', emoji: '💧', about: 'Still water, fed by the streams round it', draw: 'area', r: [20, 7, 60], h: { name: 'Depth', of: () => 1.8, from: 0.8, to: 6 } },
  river: { name: 'River', emoji: '🌊', about: 'Draw its course with your finger', draw: 'line' },
  wood: { name: 'Wood', emoji: '🌲', about: 'Trees stand close together here', draw: 'area', r: [34, 10, 100] },
  clearing: { name: 'Clearing', emoji: '🌼', about: 'Open ground without trees', draw: 'area', r: [24, 8, 90] },
  village: { name: 'Village', emoji: '🏘️', about: 'Its middle: the houses and roads gather round it', draw: 'place' },
  farm: { name: 'Farm', emoji: '🚜', about: 'A farmyard, with its fields beside it', draw: 'place' },
  road: { name: 'Road', emoji: '🛣️', about: 'Draw the way it should take', draw: 'line' },
  rail: { name: 'Railway', emoji: '🚂', about: 'Draw roughly where it runs: it takes wide bends, and its station is by the village', draw: 'line' },
  landmark: { name: 'Building', emoji: '🏛️', about: 'One building of your choice', draw: 'place' },
  site: { name: 'Place of work', emoji: '🏗️', about: 'A quarry, a harbour, a camp site …', draw: 'place' },
  plot: { name: 'Building plot', emoji: '📐', about: 'Level ground with a lane to it, kept free for what you build there yourself', draw: 'area', r: [18, 8, 60] },
};

/** a mark of a kind at a point of the map (or along a line), as it is when it is first put there, in a land of this size */
export function markAt(kind: MarkKind, at: [number, number][], land: Pick<RegionPlan, 'width' | 'depth'>, asset?: string): Mark {
  const m = MARKS[kind], [x, z] = at[0];
  if (m.draw === 'line') return { kind, path: at } as LineMark;
  if (m.draw === 'place') return { kind, x, z, ...(asset ? { asset } : {}) } as PlaceMark;
  return { kind, x, z, r: Math.round(clamp(m.r![0] * Math.sqrt(Math.min(land.width, land.depth) / 256), m.r![1], m.r![2])) } as AreaMark;
}

/** a line drawn by hand with no more points than its bends need */
export function smoothLine(path: [number, number][], off = 3): [number, number][] {
  if (path.length < 3) return path;
  const [ax, az] = path[0], [bx, bz] = path[path.length - 1], l = Math.hypot(bx - ax, bz - az) || 1;
  let far = 0, at = 0;
  for (let i = 1; i < path.length - 1; i++) { const d = Math.abs((path[i][0] - ax) * (bz - az) - (path[i][1] - az) * (bx - ax)) / l; if (d > far) { far = d; at = i; } }
  return far < off ? [path[0], path[path.length - 1]] : [...smoothLine(path.slice(0, at + 1), off).slice(0, -1), ...smoothLine(path.slice(at), off)];
}
