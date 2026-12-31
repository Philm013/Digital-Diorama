import { DEFAULT_ENV, type BaseDoc, type EnvDoc, type ItemDoc, type Quality } from '../core/types.ts';
import type { Standing } from '../land/seat.ts';
import { landOf, plantLand, populate } from './populate.ts';
import type { BiomeTemplate, Placement } from './types.ts';

/** A world as it is saved: the habitat it is about, its land (or habitat tile) with what is planted there, its sky, weather and box, and everything placed in it. */
export interface WorldDoc { biome: string; base: BaseDoc; env: EnvDoc; items: ItemDoc[] }

/** what a new world starts as */
export interface WorldPlan {
  /** another land of the habitat, by its id; left out: the habitat's own, or the one its example is on */
  land?: string;
  /** how large (m); left out: 40 × 28, or as the example needs */
  size?: { width: number; depth: number };
  /** the same kind of land laid out differently; left out: as the habitat has it */
  seed?: number;
  /** `bare` land, land its plants have `grown` on, or the finished `example` with its animals */
  start?: 'bare' | 'grown' | 'example';
  /** for a slow device an example has fewer things in it, and is drawn in plain colours */
  quality?: Quality;
  /** what the app has standing round the middle already: the land is laid so that it stands on dry, level ground, in a box that has room for it, and what lives there keeps clear of it; with an empty list the middle of the land itself comes to lie at 0 (land/seat.ts) */
  around?: Standing[];
}

/** a new world of a habitat, and for each thing in it the placement it came from: its label, its notes and what it does, for apps that have such things */
export function makeWorld(biome: BiomeTemplate, { land: id, size, seed, start = 'grown', quality = 'medium', around }: WorldPlan = {}): { world: WorldDoc; placements: Map<string, Placement> } {
  const example = start === 'example' ? biome.example : undefined, other = biome.lands?.find((l) => l.id === (id ?? example?.land)), recipe = other?.terrain ?? biome.terrain;
  const land = landOf(biome, size ?? example?.size, recipe && seed !== undefined ? { ...recipe, seed } : recipe, around, start === 'example'), things = start === 'example' ? populate(biome, land, quality, around) : [], items = things.map(({ item }) => item);
  const thick = start === 'example' ? biome.garden ?? 0 : start === 'grown' ? 1 : 0;
  if (thick) plantLand(biome, land, items, thick, seed, around);
  return {
    world: {
      biome: biome.id, base: land.base, items,
      // (photographs take more of a device than plain colours do)
      env: { ...DEFAULT_ENV, ...biome.env, ...other?.env, ...example?.env, frame: biome.env.frame ?? DEFAULT_ENV.frame, ...(quality === 'low' ? {} : { look: 'real' as const }) },
    },
    placements: new Map(things.map(({ item, placement }) => [item.id, placement])),
  };
}
