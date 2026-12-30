import { CATALOG, getDef } from '../assets/catalog.ts';
import { boxOf } from '../assets/sizes.ts';
import { Noise2D, clamp, rng, smoothstep } from '../core/math.ts';
import { GROUND_TYPES } from '../land/groundTypes.ts';

/**
 * What grows where: gardens are lists of plants (corals, sponges and seaweeds too), each with the ground, the depth of
 * water and the steepness it lives on. They fill a biome's land, an area somebody selected, or the strokes of the
 * planting brush, by the hundred; the engine draws them all together (cover/Planting.ts).
 */
export interface Bed {
  asset: string;
  /** how many stand on 100 m² of the ground they like best */
  n: number;
  /** the kinds of ground it grows on, and how readily (0..1) */
  on: Record<string, number>;
  /** metres of water over its foot, least and most (below 0: above the water) */
  deep?: [number, number];
  /** how far it stands from the edge of the water, least and most (m; from 0: in it too) */
  shore?: [number, number];
  /** rise over run of the ground it holds on to, least and most (left out: up to 1.3) */
  steep?: [number, number];
  /** its size, least and most (1 as the library has it) … */
  s?: [number, number];
  /** … or how far up it reaches, as a share of the water's depth */
  reach?: [number, number];
  /** 0 evenly spread … 1 in patches with bare ground between them */
  clump?: number;
  /** colours it comes in: each patch has mostly one of them */
  colours?: string[];
  params?: Record<string, unknown>;
}
export interface Garden { id: string; name: string; emoji: string; beds: Bed[]; /** it grows on land, round the water */ land?: boolean }

/** hard ground of a warm reef, and of a cold one */
const REEF = { reef: 1, coralline: 0.55, algae: 0.4 }, WALL = { coralline: 1, reef: 0.55, vent: 0.2 }, KELP = { kelpbed: 1, algae: 0.6, coralline: 0.4 }, TIDE = { mussels: 1, algae: 0.8, rock: 0.55, kelpbed: 0.5 };

const REEF_BEDS: Bed[] = [
  { asset: 'reef/elkhorn', n: 17, on: { coralline: 1, reef: 0.7 }, deep: [0.35, 3.4], s: [0.7, 1.35], clump: 0.5, colours: ['#b9853f', '#a8743a'] },
  { asset: 'reef/staghorn-thicket', n: 18, on: { ...REEF, rubble: 0.3 }, deep: [1.2, 14], s: [0.6, 1.35], clump: 0.55, colours: ['#7f8fc9', '#b98a52', '#7a9a62'] },
  { asset: 'aqua/plate-coral', n: 8, on: { reef: 1 }, deep: [1.4, 13], s: [0.7, 1.5], clump: 0.3 },
  { asset: 'aqua/stony-coral', n: 7, on: { reef: 1, rubble: 0.35, seabed: 0.03 }, deep: [0.8, 16], s: [0.6, 1.7] },
  { asset: 'reef/star-coral', n: 8, on: { reef: 1, coralline: 0.4, rubble: 0.2 }, deep: [1, 20], s: [0.5, 1.3], colours: ['#8d8a4c', '#5f8a78', '#a4603c'] },
  { asset: 'reef/finger', n: 12, on: { reef: 1, rubble: 0.7, coralline: 0.2 }, deep: [0.8, 10], s: [0.6, 1.25], clump: 0.4, colours: ['#c9b27c', '#a99bb8'] },
  { asset: 'reef/pillar', n: 3.4, on: { reef: 1 }, deep: [2.2, 14], s: [0.65, 1.2], clump: 0.6 },
  { asset: 'reef/cabbage', n: 9, on: { reef: 1, rubble: 0.25 }, deep: [2.4, 20], s: [0.6, 1.35], clump: 0.35, colours: ['#c2ab4e', '#9aa655'] },
  { asset: 'reef/leather', n: 6, on: { reef: 1, rubble: 0.4, coralline: 0.3 }, deep: [1.5, 18], s: [0.6, 1.3], clump: 0.4 },
  { asset: 'reef/sea-fan', n: 12, on: WALL, deep: [1.8, 26], steep: [0.12, 6], s: [0.6, 1.3], clump: 0.3, colours: ['#8b5aa8', '#c9a23c'] },
  { asset: 'reef/sea-whip', n: 9, on: { ...WALL, rubble: 0.5 }, deep: [2.6, 30], steep: [0, 3], s: [0.6, 1.3], clump: 0.6, colours: ['#c8452e', '#d9822b'] },
  { asset: 'reef/carnation', n: 12, on: WALL, deep: [3, 40], steep: [0.6, 8], s: [0.6, 1.4], clump: 0.4, colours: ['#d2486e', '#e07a3c'] },
  { asset: 'reef/tube-sponge', n: 7, on: { reef: 1, coralline: 0.8, rubble: 0.2 }, deep: [2, 30], steep: [0, 4], s: [0.6, 1.3], clump: 0.5, colours: ['#e0b52e', '#8e6bb0'] },
  { asset: 'reef/vase-sponge', n: 5, on: { reef: 1, coralline: 0.8 }, deep: [2.4, 30], steep: [0, 4], s: [0.7, 1.4], colours: ['#a88fd0', '#d592b4'] },
  { asset: 'plant/sea-lettuce', n: 6, on: { algae: 1, rubble: 0.12 }, deep: [0.1, 6], s: [0.6, 1.1], clump: 0.4 },
  { asset: 'plant/red-seaweed', n: 7, on: { algae: 1, coralline: 0.25 }, deep: [0.4, 16], s: [0.6, 1.2], clump: 0.3 },
  { asset: 'plant/seagrass', n: 16, on: { seagrass: 1 }, deep: [0.3, 12], s: [0.7, 1.4], clump: 0.25 },
  // where the reef has an island
  { asset: 'tree/palm', n: 2.2, on: { jungle: 1, grass: 1, sand: 0.1 }, deep: [-99, -0.6], steep: [0, 0.8], s: [0.5, 0.95], clump: 0.25 },
];

/** the banks and slopes of a mountain valley: woods that keep back from the water, and shrubs and flowers in front of them */
const WOOD = { forest: 1, grass: 0.6, moss: 0.45, meadow: 0.25, soil: 0.4 }, TURF = { grass: 1, meadow: 1, forest: 0.35, moss: 0.4 }, STONY = { shingle: 1, gravel: 0.6, scree: 0.5, sand: 0.2, rock: 0.2 };
const VALLEY_BEDS: Bed[] = [
  { asset: 'tree/spruce', n: 3.4, on: WOOD, deep: [-99, -0.3], shore: [1.8, 999], steep: [0, 1.1], s: [0.42, 0.9], clump: 0.3 },
  { asset: 'tree/fir', n: 1.8, on: WOOD, deep: [-99, -0.3], shore: [1.8, 999], steep: [0, 1.1], s: [0.45, 0.95], clump: 0.45 },
  { asset: 'tree/small-fir', n: 2.6, on: WOOD, deep: [-99, -0.25], shore: [1.4, 999], steep: [0, 1.2], s: [0.4, 0.9], clump: 0.5 },
  { asset: 'tree/larch', n: 0.7, on: WOOD, deep: [-99, -0.3], shore: [3, 999], s: [0.45, 0.8], clump: 0.7 },
  { asset: 'tree/shrub', n: 3.2, on: { ...TURF, soil: 0.6, gravel: 0.1 }, deep: [-99, -0.2], shore: [0.7, 60], s: [0.25, 0.6], clump: 0.45 },
  { asset: 'tree/blueberry', n: 3.5, on: { forest: 1, moss: 0.8, grass: 0.3 }, deep: [-99, -0.25], shore: [1, 999], s: [0.6, 1], clump: 0.6 },
  { asset: 'plant/bracken', n: 4, on: { forest: 1, grass: 0.4 }, deep: [-99, -0.25], shore: [0.8, 60], s: [0.6, 1], clump: 0.6 },
  { asset: 'plant/lupines', n: 4, on: { meadow: 1, grass: 0.5, gravel: 0.05 }, deep: [-99, -0.2], s: [0.6, 0.95], clump: 0.75 },
  { asset: 'plant/daisies', n: 5, on: TURF, deep: [-99, -0.2], s: [0.6, 1], clump: 0.6 },
  { asset: 'plant/moss', n: 6, on: { rock: 0.5, scree: 0.3, forest: 0.4, soil: 0.3 }, deep: [-99, -0.05], shore: [0, 12], steep: [0, 2], s: [0.5, 1.1], clump: 0.4 },
  { asset: 'feature/log', n: 0.3, on: { forest: 1, grass: 0.3, gravel: 0.3 }, deep: [-99, 0.1], steep: [0, 0.6], s: [0.5, 0.9] },
];
/** the stones of a river: many small ones and a few large, thick on the bars where it breaks (which the land marks as scree), and beds of cobbles along its edge */
const riverStones = (n: number, on: Record<string, number>): Bed[] => [
  ...[12, 5, 31].map((seed): Bed => ({ asset: 'rock/river-boulder', n: 60, on: { scree: 1 }, deep: [-0.6, 1.6], shore: [0, 1.5], steep: [0, 1.6], s: [0.3, 0.72], params: { seed } })),
  { asset: 'rock/river-boulder', n: n * 0.6, on, deep: [-1.4, 2.6], shore: [0, 3.5], steep: [0, 1.4], s: [0.16, 0.5], clump: 0.15 },
  { asset: 'rock/river-boulder', n: n * 0.4, on, deep: [-1.4, 2.6], shore: [0, 3.5], steep: [0, 1.4], s: [0.2, 0.6], clump: 0.15, params: { seed: 5 } },
  { asset: 'rock/river-boulder', n: n * 0.14, on, deep: [-1.8, 2.2], shore: [0, 4.5], steep: [0, 1.4], s: [0.7, 1.5], clump: 0.1, params: { seed: 31 } },
  { asset: 'rock/cobbles', n: n * 0.4, on: { shingle: 1, gravel: 1, scree: 0.5, sand: 0.3 }, deep: [-0.7, 1.2], shore: [0, 2.5], steep: [0, 0.55], s: [0.45, 1.05], clump: 0.3 },
];
/** the jungle round a sinkhole, and what hangs on in the damp of its walls */
const JUNGLE = { jungle: 1, forest: 0.8, moss: 0.15 };
export const GARDENS: Garden[] = [
  { id: 'reef', name: 'Coral reef', emoji: '🪸', beds: REEF_BEDS },
  { id: 'lagoon', name: 'Seagrass lagoon', emoji: '🌱', beds: [{ asset: 'plant/seagrass', n: 26, on: { seagrass: 1, seabed: 0.02 }, deep: [0.2, 14], s: [0.6, 1.5], clump: 0.2 }, ...REEF_BEDS.filter((b) => /finger|leather|stony|star|sponge|lettuce|staghorn/.test(b.asset))] },
  { id: 'kelp', name: 'Kelp forest', emoji: '🌿', beds: [
    { asset: 'plant/kelp', n: 19, on: { ...KELP, gravel: 0.25 }, deep: [3, 40], steep: [0, 1.6], reach: [0.86, 1.06], clump: 0.45 },
    { asset: 'plant/bull-kelp', n: 11, on: KELP, deep: [2.2, 24], steep: [0, 1.6], reach: [0.7, 0.98], clump: 0.75 },
    { asset: 'plant/sugar-kelp', n: 24, on: { ...KELP, gravel: 0.5, shells: 0.12 }, deep: [0.8, 22], steep: [0, 2], s: [0.7, 1.4], clump: 0.4 },
    { asset: 'plant/red-seaweed', n: 26, on: { ...KELP, coralline: 1 }, deep: [0.5, 24], steep: [0, 5], s: [0.7, 1.4], clump: 0.3 },
    { asset: 'plant/sea-lettuce', n: 6, on: { algae: 1, kelpbed: 0.2 }, deep: [0.1, 5], s: [0.7, 1.2], clump: 0.4 },
    { asset: 'plant/rockweed', n: 60, on: TIDE, deep: [-0.7, 0.9], steep: [0, 3], s: [0.7, 1.3], clump: 0.25 },
    { asset: 'reef/sea-fan', n: 1.6, on: { coralline: 1, kelpbed: 0.2 }, deep: [3.5, 40], steep: [0.25, 6], s: [0.5, 0.9], clump: 0.6, params: { colour: '#b8452e' } },
    { asset: 'rock/seaweed-boulders', n: 0.8, on: { seabed: 0.25, gravel: 1, shells: 0.4, kelpbed: 0.5 }, deep: [0.6, 30], steep: [0, 0.6], s: [0.5, 1.2], clump: 0.4 },
  ] },
  { id: 'shore', name: 'Rocky shore', emoji: '🦀', beds: [
    { asset: 'plant/rockweed', n: 80, on: TIDE, deep: [-0.6, 1], steep: [0, 3], s: [0.6, 1.2], clump: 0.35 },
    { asset: 'plant/sea-lettuce', n: 26, on: { algae: 1, kelpbed: 0.4, mussels: 0.3, coralline: 0.2 }, deep: [0.05, 3], s: [0.6, 1.1], clump: 0.4 },
    { asset: 'plant/red-seaweed', n: 22, on: { coralline: 1, kelpbed: 0.6, algae: 0.6 }, deep: [0.2, 14], steep: [0, 4], s: [0.6, 1.2], clump: 0.35 },
    { asset: 'plant/sugar-kelp', n: 24, on: { ...KELP, shingle: 0.3 }, deep: [0.9, 14], s: [0.7, 1.3], clump: 0.4 },
    { asset: 'plant/bull-kelp', n: 12, on: KELP, deep: [1.8, 20], steep: [0, 1.6], reach: [0.7, 1], clump: 0.7 },
    { asset: 'plant/kelp', n: 14, on: KELP, deep: [2.6, 30], steep: [0, 1.6], reach: [0.85, 1.05], clump: 0.6 },
    { asset: 'plant/seagrass', n: 14, on: { seagrass: 1 }, deep: [0.4, 10], s: [0.6, 1.2] },
    { asset: 'rock/seaweed-boulders', n: 1.2, on: { shingle: 0.6, kelpbed: 0.5, seabed: 0.2 }, deep: [0.4, 12], steep: [0, 0.7], s: [0.5, 1.1] },
    { asset: 'rock/boulder', n: 1.4, on: { shingle: 1, sand: 0.12, rock: 0.4 }, deep: [-4, 0.2], s: [0.25, 0.6], clump: 0.4 },
    { asset: 'rock/cobbles', n: 5, on: { shingle: 1 }, deep: [-3, 0.6], steep: [0, 0.5], s: [0.5, 1.1], clump: 0.45 },
    { asset: 'plant/marram-grass', n: 40, on: { dry: 1, sand: 0.2, grass: 0.1 }, deep: [-9, -0.7], s: [0.7, 1.1], clump: 0.35 },
    { asset: 'plant/heather', n: 16, on: { heath: 1 }, deep: [-12, -0.9], s: [0.7, 1.1], clump: 0.3 },
    { asset: 'plant/daisies', n: 5, on: { meadow: 1, grass: 0.3 }, deep: [-12, -0.9], s: [0.6, 1], clump: 0.6 },
  ] },
  { id: 'headland', name: 'Sea cliffs', emoji: '🌬️', beds: [
    { asset: 'tree/shore-pine', n: 0.5, on: { grass: 1, meadow: 0.5, heath: 0.4 }, deep: [-99, -2.2], steep: [0, 0.5], s: [0.7, 1.15], clump: 0.95 },
    { asset: 'tree/sycamore', n: 0.45, on: { grass: 1, meadow: 1 }, deep: [-99, -2.2], steep: [0, 0.5], s: [0.75, 1.2], clump: 0.9 },
    { asset: 'tree/shrub', n: 0.35, on: { grass: 1, heath: 0.4 }, deep: [-99, -2], steep: [0, 0.7], s: [0.6, 1], clump: 0.7 },
    { asset: 'tree/gorse', n: 3.4, on: { heath: 1, grass: 0.4 }, deep: [-99, -1.6], steep: [0, 0.9], s: [0.6, 1.3], clump: 0.75 },
    { asset: 'plant/heather', n: 17, on: { heath: 1, rock: 0.15 }, deep: [-99, -1.5], s: [0.7, 1.15], clump: 0.35 },
    { asset: 'plant/bracken', n: 5, on: { grass: 0.7, heath: 0.6 }, deep: [-99, -1.8], s: [0.7, 1.1], clump: 0.85 },
    { asset: 'tree/blueberry', n: 3, on: { heath: 1 }, deep: [-99, -1.6], s: [0.6, 1], clump: 0.7 },
    { asset: 'plant/marram-grass', n: 34, on: { sand: 1, shingle: 0.1, grass: 0.08 }, deep: [-4, -0.95], s: [0.7, 1.15], clump: 0.6 },
    { asset: 'plant/daisies', n: 6, on: { meadow: 1, grass: 0.4 }, deep: [-99, -1.5], s: [0.7, 1.1], clump: 0.6 },
    { asset: 'plant/clover', n: 5, on: { meadow: 1, grass: 0.6 }, deep: [-99, -1.5], s: [0.7, 1.1], clump: 0.6 },
    { asset: 'plant/dandelions', n: 3, on: { meadow: 1, grass: 0.6, track: 0.1 }, deep: [-99, -1.5], s: [0.8, 1.1], clump: 0.5 },
    { asset: 'plant/foxglove', n: 1.6, on: { grass: 1, heath: 0.3 }, deep: [-99, -1.8], s: [0.8, 1.1], clump: 0.85 },
    { asset: 'fungi/puffball', n: 0.7, on: { meadow: 1, grass: 1 }, deep: [-99, -1.5], clump: 0.8 },
    { asset: 'plant/rockweed', n: 70, on: TIDE, deep: [-0.6, 1], steep: [0, 3], s: [0.6, 1.2], clump: 0.3 },
    { asset: 'plant/sea-lettuce', n: 16, on: { algae: 1, kelpbed: 0.4, mussels: 0.3 }, deep: [0.05, 3], s: [0.6, 1.1], clump: 0.4 },
    { asset: 'plant/red-seaweed', n: 16, on: { coralline: 1, kelpbed: 0.6, algae: 0.6 }, deep: [0.2, 14], steep: [0, 4], s: [0.6, 1.2], clump: 0.35 },
    { asset: 'plant/sugar-kelp', n: 24, on: { ...KELP, shingle: 0.3 }, deep: [0.9, 14], s: [0.7, 1.3], clump: 0.4 },
    { asset: 'plant/seagrass', n: 14, on: { seagrass: 1 }, deep: [0.4, 10], s: [0.6, 1.2] },
    { asset: 'rock/seaweed-boulders', n: 1, on: { shingle: 0.6, kelpbed: 0.5, seabed: 0.1 }, deep: [0.4, 12], steep: [0, 0.7], s: [0.5, 1.1] },
    { asset: 'rock/boulder', n: 0.8, on: { shingle: 1, sand: 0.08, rock: 0.5, heath: 0.1 }, deep: [-99, 0.3], s: [0.25, 0.7], clump: 0.4 },
    { asset: 'rock/cobbles', n: 4, on: { shingle: 1 }, deep: [-3, 0.6], steep: [0, 0.5], s: [0.5, 1.1], clump: 0.45 },
  ] },
  { id: 'deep', name: 'Deep-sea vents', emoji: '🌋', beds: [
    { asset: 'rock/vent-chimney', n: 2.4, on: { vent: 1 }, deep: [2, 200], steep: [0, 1], s: [0.6, 1.5], clump: 0.6 },
    { asset: 'reef/tube-worms', n: 20, on: { vent: 1, gravel: 0.2 }, deep: [2, 200], steep: [0, 2.5], s: [0.6, 1.4], clump: 0.75 },
    { asset: 'wild/venus-flower-basket', n: 3, on: { ooze: 1, gravel: 0.6 }, deep: [2, 200], s: [0.8, 1.5], clump: 0.6 },
    { asset: 'wild/glass-sponge', n: 3, on: { ooze: 1, gravel: 0.5 }, deep: [2, 200], s: [0.8, 1.4], clump: 0.6 },
    { asset: 'reef/sea-whip', n: 1.6, on: { vent: 0.5, gravel: 1, ooze: 0.25 }, deep: [2, 200], s: [0.6, 1.1], clump: 0.6, params: { colour: '#d9cfc0' } },
  ] },
  { id: 'valley', name: 'River valley', emoji: '🏞️', land: true, beds: [
    ...riverStones(26, STONY),
    { asset: 'tree/willow', n: 0.9, on: { ...WOOD, gravel: 0.25 }, deep: [-3, -0.2], shore: [1.2, 6], s: [0.35, 0.62], clump: 0.8 },
    ...VALLEY_BEDS,
  ] },
  { id: 'lakeside', name: 'Lake shore', emoji: '🏔️', land: true, beds: [
    ...riverStones(11, { shingle: 1, gravel: 0.8, sand: 0.3, soil: 0.5, grass: 0.05 }),
    { asset: 'plant/reeds', n: 9, on: { gravel: 1, sand: 1, shingle: 0.8, mud: 0.7 }, deep: [0.04, 0.6], s: [0.2, 0.42], clump: 0.75 },
    ...VALLEY_BEDS,
  ] },
  { id: 'mangrove', name: 'Mangrove swamp', emoji: '🦀', land: true, beds: [
    { asset: 'tree/mangrove', n: 17, on: { mud: 1, forest: 1, jungle: 1, marsh: 0.7, sand: 0.3 }, deep: [-0.4, 0.62], s: [0.4, 0.82] },
    { asset: 'plant/breathing-roots', n: 34, on: { mud: 1, marsh: 0.8, sand: 0.2, forest: 0.3 }, deep: [-0.3, 0.2], steep: [0, 0.6], s: [0.7, 1.4], clump: 0.35 },
    { asset: 'tree/shrub', n: 6, on: { jungle: 1, forest: 0.6 }, deep: [-99, -0.35], s: [0.35, 0.8], clump: 0.3 },
    { asset: 'feature/log', n: 0.5, on: { mud: 1, marsh: 0.5 }, deep: [-0.3, 0.5], steep: [0, 0.6], s: [0.6, 1] },
  ] },
  { id: 'cenote', name: 'Limestone & jungle', emoji: '🕳️', land: true, beds: [
    { asset: 'tree/jungle', n: 1.5, on: JUNGLE, deep: [-99, -2.5], steep: [0, 0.8], s: [0.28, 0.5], clump: 0.1 },
    { asset: 'tree/palm', n: 0.8, on: JUNGLE, deep: [-99, -2.2], steep: [0, 0.8], s: [0.45, 0.8], clump: 0.5 },
    { asset: 'tree/tree-fern', n: 2.4, on: JUNGLE, deep: [-99, -1], steep: [0, 1.1], s: [0.5, 1], clump: 0.4 },
    { asset: 'tree/banana', n: 1.8, on: JUNGLE, deep: [-99, -2], s: [0.5, 0.9], clump: 0.6 },
    { asset: 'tree/shrub', n: 5, on: JUNGLE, deep: [-99, -0.6], steep: [0, 1.6], s: [0.3, 0.8], clump: 0.2 },
    { asset: 'plant/monstera', n: 7, on: { ...JUNGLE, moss: 0.6 }, deep: [-99, -0.4], steep: [0, 2], s: [0.6, 1.1], clump: 0.4 },
    { asset: 'plant/heliconia', n: 4, on: JUNGLE, deep: [-99, -0.8], s: [0.6, 1], clump: 0.6 },
    { asset: 'plant/bromeliad', n: 6, on: { ...JUNGLE, moss: 1, rock: 0.4 }, deep: [-99, -0.5], steep: [0, 3], s: [0.7, 1.3], clump: 0.3 },
    { asset: 'plant/maidenhair-fern', n: 18, on: { moss: 1, rock: 0.4, scree: 0.5, jungle: 0.3 }, deep: [-6, -0.15], steep: [0, 4], s: [0.7, 1.4], clump: 0.3 },
    { asset: 'plant/moss', n: 10, on: { moss: 0.6, scree: 1, rock: 0.5 }, deep: [-5, -0.05], steep: [0, 3], s: [0.5, 1.1], clump: 0.3 },
    { asset: 'rock/boulder', n: 6, on: { scree: 1, gravel: 0.4, sand: 0.15 }, deep: [-99, 30], steep: [0, 1.4], s: [0.12, 0.5], clump: 0.2, params: { chips: 0, mossy: 0.8 } },
    { asset: 'rock/bluff', n: 4, on: { scree: 1, gravel: 0.4, sand: 0.15 }, deep: [-99, 30], steep: [0, 1.4], s: [0.12, 0.5], clump: 0.2, params: { chips: 0, mossy: 0.8 } },
  ] },
  { id: 'surf', name: 'Beach & dunes', emoji: '🌴', land: true, beds: [
    { asset: 'tree/palm', n: 1.7, on: { dry: 1, grass: 1, sand: 0.12 }, deep: [-99, -0.75], shore: [6, 999], steep: [0, 0.7], s: [0.55, 0.98], clump: 0.55 },
    { asset: 'plant/marram-grass', n: 46, on: { dry: 1, sand: 0.12, grass: 0.35 }, deep: [-99, -0.6], s: [0.6, 1.15], clump: 0.4 },
    { asset: 'tree/shrub', n: 1.4, on: { grass: 1, dry: 0.2 }, deep: [-99, -0.8], s: [0.3, 0.6], clump: 0.7 },
    { asset: 'rock/crag', n: 4, on: { rock: 1, mussels: 0.8, algae: 0.6, shingle: 0.2 }, deep: [-3, 2], steep: [0, 1.6], s: [0.2, 0.9], clump: 0.3 },
    { asset: 'rock/cobbles', n: 5, on: { shingle: 1, algae: 0.3 }, deep: [-1.5, 1], steep: [0, 0.5], s: [0.5, 1.1], clump: 0.4 },
    { asset: 'plant/rockweed', n: 60, on: TIDE, deep: [-0.6, 1], steep: [0, 3], s: [0.6, 1.2], clump: 0.35 },
    { asset: 'plant/seagrass', n: 12, on: { seagrass: 1 }, deep: [0.4, 10], s: [0.6, 1.2] },
  ] },
];
export const GARDEN_BY_ID: Record<string, Garden> = Object.fromEntries(GARDENS.map((g) => [g.id, g]));

const wideOf = (asset: string) => { const b = boxOf(asset); return b ? Math.max(b[3] - b[0], b[5] - b[2]) : 1; }, tallOf = (asset: string) => boxOf(asset)?.[4] ?? 1;
/** the room something planted takes round its foot (m): something tall lets others stand under it */
export const roomOf = (asset: string, size: number) => { const wide = wideOf(asset); return wide * size * (tallOf(asset) > 3 * wide ? 0.42 : 0.36); };

/** grounds that nothing grows on, or only under water */
const BARE = new Set(['rock', 'cliff', 'scree', 'snow', 'ice', 'road', 'crop', 'ash', 'shingle']);

/** the garden of a biome: the sea's own, or for dry land its trees, shrubs, herbs, fungi and stones, as thick as a wood or a meadow of its kind */
export function gardenOf(biome: string): Garden {
  const own = { reef: 'reef', kelp: 'kelp', shore: 'shore', headland: 'headland', deep: 'deep' }[biome];
  if (own) return GARDEN_BY_ID[own];
  const on = Object.fromEntries(GROUND_TYPES.filter((g) => !g.sea && !BARE.has(g.id)).map((g) => [g.id, g.id === 'mud' || g.id === 'sand' || g.id === 'gravel' ? 0.25 : 1]));
  const open = ['savanna', 'desert', 'tundra', 'grassland', 'garden'].includes(biome), beds: Bed[] = [];
  for (const d of CATALOG) {
    if (!d.biomes.includes(biome) || d.group === 'Groves' || d.water) continue;
    const wide = wideOf(d.id), tree = d.id.startsWith('tree/') && tallOf(d.id) > 3;
    if (d.category === 'plants' && d.id !== 'plant/moss') beds.push({ asset: d.id, n: tree ? (open ? 0.35 : 1.2) : clamp((open ? 5 : 3) / Math.max(0.5, wide), 0.8, 8), on, deep: [-99, -0.15], s: tree ? [0.75, 1.15] : [0.8, 1.2], clump: tree ? 0.3 : 0.6 });
    else if (d.category === 'fungi') beds.push({ asset: d.id, n: 0.9, on, deep: [-99, -0.2], clump: 0.8 });
    else if (d.id === 'rock/boulder' || d.id === 'feature/log') beds.push({ asset: d.id, n: 0.35, on: { ...on, rock: 0.6, scree: 1 }, deep: [-99, 0.2], s: [0.5, 1.1] });
  }
  return { id: biome, name: 'What lives here', emoji: '🌿', beds };
}
/** biomes whose plants suit a style of ground, and the gardens that belong to one kind of land by the water */
const STYLE_BIOME: Record<string, string> = {
  meadow: 'grassland', forest: 'forest', taiga: 'taiga', grassland: 'grassland', savanna: 'savanna', rainforest: 'rainforest', desert: 'desert', badlands: 'desert',
  arctic: 'tundra', wetland: 'wetland', mountain: 'mountain', volcanic: 'mountain', heath: 'tundra', beach: 'shore', garden: 'garden',
};
const STYLE_GARDEN: Record<string, string> = {
  reef: 'reef', lagoon: 'lagoon', seafloor: 'lagoon', kelp: 'kelp', rockyshore: 'shore', headland: 'headland', deepsea: 'deep',
  valley: 'valley', lakeside: 'lakeside', mangrove: 'mangrove', cenote: 'cenote', surf: 'surf',
};
/** what grows on a style of ground */
export const gardenFor = (style: string): Garden => GARDEN_BY_ID[STYLE_GARDEN[style]] ?? gardenOf(STYLE_BIOME[style] ?? 'grassland');
/** what grows in a biome on a land of a style: the land's own garden where it has one, or else the biome's */
export const gardenOn = (biome: string, style?: string): Garden => GARDEN_BY_ID[STYLE_GARDEN[style ?? '']] ?? gardenOf(biome);
/** a garden of one kind of plant, wherever it can stand; `like`: the way it grows in the sea's gardens, if it is one of theirs */
export function bedOf(asset: string): Bed {
  const like = GARDENS.flatMap((g) => g.beds).find((b) => b.asset === asset), d = getDef(asset), wide = wideOf(asset);
  return { ...like, asset, on: {}, n: clamp(70 / Math.max(0.35, wide * wide), 4, 260), s: like?.s ?? [0.8, 1.2], clump: 0, deep: like?.reach ? like.deep : d?.category === 'land' ? [-999, 999] : d?.water === 'bed' ? [-0.6, 999] : [-999, 0.1], steep: [0, d?.water === 'bed' ? 9 : 1.4] };
}

/** the land a garden is planted on (a Terrain is one) */
export interface GardenLand {
  width: number; depth: number;
  /** the height of the water at a point, or of the nearest to it (null: none) */
  levelAt(x: number, z: number): number | null;
  heightAt(x: number, z: number): number; slopeAt(x: number, z: number): number; groundAt(x: number, z: number): { id: string };
  /** gives the metres to the water's edge at a point */
  shore?(): (x: number, z: number) => number;
}
/** as far above the water as land gets that has none near it (m) */
const HIGH = 50;
export interface Planted { asset: string; params?: Record<string, unknown>; x: number; z: number; turn: number; size: number; tone: number }
export interface Sowing {
  seed: number;
  /** what the patches of each kind follow (left out: `seed`): plots side by side with one pattern grow into each other */
  pattern?: number;
  /** how much of its room each keeps to itself (1); one that is set by hand makes do with less, and stands between others */
  room?: number;
  /** how thickly: 1 as the garden says */
  amount?: number;
  /** the part of the land to plant … */
  rect?: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** … and how much of each point of it (0..1) */
  within?: (x: number, z: number) => number;
  /** what stands there already, and how much room it takes (radius, m) */
  taken?: { x: number; z: number; r: number }[];
  /** plants at the most */
  most?: number;
}

/** Plants a garden: every kind where it would grow, the large ones first, each with room to stand. */
export function growGarden(land: GardenLand, beds: Bed[], { seed, pattern = seed, amount = 1, room = 1, rect, within, taken = [], most = 2400 }: Sowing): Planted[] {
  const R = rng(seed * 131 + 7), N = new Noise2D(pattern * 59 + 3), shore = beds.some((b) => b.shore) ? land.shore?.() : undefined, out: Planted[] = [], cell = 2.5, near = new Map<number, { x: number; z: number; r: number }[]>();
  const x0 = Math.max(-land.width / 2 + 0.25, rect?.minX ?? -Infinity), x1 = Math.min(land.width / 2 - 0.25, rect?.maxX ?? Infinity), z0 = Math.max(-land.depth / 2 + 0.25, rect?.minZ ?? -Infinity), z1 = Math.min(land.depth / 2 - 0.25, rect?.maxZ ?? Infinity);
  if (x1 <= x0 || z1 <= z0) return out;
  const at = (x: number, z: number) => Math.floor((x + 5000) / cell) * 8192 + Math.floor((z + 5000) / cell), stand = (o: { x: number; z: number; r: number }) => { const c = at(o.x, o.z); if (near.has(c)) near.get(c)!.push(o); else near.set(c, [o]); };
  for (const o of taken) stand({ x: o.x, z: o.z, r: o.r * room });
  const reach = Math.max(2, ...taken.map((o) => o.r), ...beds.map((b) => wideOf(b.asset) * 0.5 * (b.s?.[1] ?? 1.2)));
  const crowded = (x: number, z: number, r: number) => {
    const n = Math.ceil((r + reach) / cell);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const o of near.get(at(x + a * cell, z + b * cell)) ?? []) if (Math.hypot(o.x - x, o.z - z) < r + o.r) return true;
    return false;
  };
  const area = ((x1 - x0) * (z1 - z0)) / 100;
  for (const [q, b] of beds.map((b, i) => [i, b] as const).sort((a, b) => wideOf(b[1].asset) - wideOf(a[1].asset))) {
    const wide = wideOf(b.asset), tall = tallOf(b.asset), bent = getDef(b.asset)?.windswept, [least, large] = b.s ?? [0.85, 1.2], [flat, steep] = b.steep ?? [0, 1.3], wants = b.n * area * amount, tries = Math.floor(wants) + (R() < wants % 1 ? 1 : 0), clump = b.clump ?? 0, own = Object.keys(b.on).length > 0, across = 3 + wide * 2.2, off = q * 37.1 + 11;
    for (let t = 0; t < tries && out.length < most; t++) {
      const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0), chance = R();
      if (within && within(x, z) < 0.35 + 0.65 * R()) continue;
      if (own && chance > (b.on[land.groundAt(x, z).id] ?? 0)) continue;
      const y = land.heightAt(x, z), wl = land.levelAt(x, z), over = wl === null ? -HIGH : wl - y;
      if (b.deep && (over < b.deep[0] || over > b.deep[1])) continue;
      if (b.shore && shore) { const off = shore(x, z); if (off < b.shore[0] || (off > b.shore[1] && b.shore[1] < 999)) continue; }
      const slope = land.slopeAt(x, z);
      if (slope < flat || slope > steep) continue;
      // patches: a kind keeps to its own, and stands thicker in their middle
      const patch = 0.5 + 0.5 * N.fbm(x / across + off, z / across - off, 2);
      if (clump > 0 && R() > smoothstep(0.4 * clump, 0.4 * clump + 0.34, patch) / (1 - 0.3 * clump)) continue;
      const size = clamp(b.reach ? (over * (b.reach[0] + (b.reach[1] - b.reach[0]) * R())) / tall : least + (large - least) * Math.pow(R(), 1.2), 0.1, 3), r = roomOf(b.asset, size) * room;
      if (crowded(x, z, r)) continue;
      stand({ x, z, r });
      const hue = b.colours && b.colours[clamp(Math.floor(b.colours.length * (0.5 + 0.7 * N.noise(x / 9 + off, z / 9)) + (R() - 0.5) * 0.7), 0, b.colours.length - 1)];
      const spin = R();
      out.push({ asset: b.asset, params: hue ? { ...b.params, colour: hue } : b.params, x, z, turn: bent ? (spin - 0.5) * 0.7 : spin * Math.PI * 2, size, tone: clamp(0.5 + 0.3 * N.noise(x / 11, z / 11) + (R() - 0.5) * 0.35, 0, 1) });
    }
  }
  return out;
}
