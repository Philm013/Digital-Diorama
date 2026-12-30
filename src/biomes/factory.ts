import { landOf, plantLand, populate } from 'world-engine/biomes/populate';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import type { BiomeTemplate } from 'world-engine/biomes/types';
import { uid } from 'world-engine/core/util';
import { DEFAULT_ENV, type ActorDoc, type DioramaDoc, type Quality } from '../engine/types';
import { scriptsFor } from '../code/recipes';

/**
 * A new diorama of a habitat. By default it is a *starter*: the habitat's land, sky and climate,
 * ready for the student to fill with living things; `plants: true` lets the habitat's plants (or
 * corals and kelp) grow on it, and `land` picks another of its landscapes. `model: true` makes
 * the finished example diorama instead, with all its species, labels, notes and scripts.
 */
export interface NewOptions { title?: string; author?: string; size?: { width: number; depth: number }; model?: boolean; plants?: boolean; land?: string }
export function newDoc(biome: BiomeTemplate, quality: Quality, opts: NewOptions = {}): DioramaDoc {
  const now = Date.now();
  const example = opts.model ? biome.example : undefined, other = biome.lands?.find((l) => l.id === (opts.land ?? example?.land)), land = landOf(biome, opts.size ?? example?.size, other?.terrain);
  const labelled = new Set<string>();
  const actors = (opts.model ? populate(biome, land, quality) : []).map(({ item, placement: pl }): ActorDoc => ({
    ...item,
    // one toothpick flag per species keeps the scene readable; more can be switched on in Build
    label: pl.label ? { show: true, text: pl.label } : { show: !labelled.has(item.asset) && (labelled.add(item.asset), true) },
    note: pl.note, scripts: pl.acts ? scriptsFor(pl.acts, pl.as ?? item.name) : undefined,
  }));
  const thick = opts.model ? biome.garden ?? 0 : opts.plants ? 1 : 0;
  if (thick) plantLand(biome, land, actors, thick);
  return {
    format: 'digital-diorama', version: 1, id: uid('d'),
    title: opts.title ?? biome.name, author: opts.author ?? '', description: opts.model ? biome.tagline : `A new ${biome.name.toLowerCase()} diorama.`,
    biome: biome.id, kind: opts.model ? 'model' : 'starter', created: now, updated: now, base: land.base,
    // (photographs take more of a device than plain colours do)
    env: { ...DEFAULT_ENV, ...biome.env, ...other?.env, ...example?.env, frame: biome.env.frame ?? 'shoebox', ...(quality === 'low' ? {} : { look: 'real' }) },
    actors,
    worldScripts: opts.model && biome.worldRecipes?.length ? scriptsFor(biome.worldRecipes, opts.title ?? biome.name) : undefined,
  };
}

export function newDocById(id: string, quality: Quality, opts?: NewOptions) {
  return newDoc(BIOME_BY_ID[id] ?? BIOME_BY_ID.blank, quality, opts);
}
