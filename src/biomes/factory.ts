import { landOf, populate } from 'world-engine/biomes/populate';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import type { BiomeTemplate } from 'world-engine/biomes/types';
import { uid } from 'world-engine/core/util';
import { DEFAULT_ENV, type ActorDoc, type DioramaDoc, type Quality } from '../engine/types';
import { scriptsFor } from '../code/recipes';

/**
 * A new diorama of a habitat. By default it is a *starter*: the habitat's land, sky and climate,
 * ready for the student to fill with living things. `model: true` makes the finished example
 * diorama instead, with all its species, labels, notes and scripts.
 */
export function newDoc(biome: BiomeTemplate, quality: Quality, opts: { title?: string; author?: string; size?: { width: number; depth: number }; model?: boolean } = {}): DioramaDoc {
  const now = Date.now();
  const land = landOf(biome, opts.size);
  const labelled = new Set<string>();
  const actors = (opts.model ? populate(biome, land, quality) : []).map(({ item, placement: pl }): ActorDoc => ({
    ...item,
    // one toothpick flag per species keeps the scene readable; more can be switched on in Build
    label: pl.label ? { show: true, text: pl.label } : { show: !labelled.has(item.asset) && (labelled.add(item.asset), true) },
    note: pl.note, scripts: pl.acts ? scriptsFor(pl.acts, pl.as ?? item.name) : undefined,
  }));
  return {
    format: 'digital-diorama', version: 1, id: uid('d'),
    title: opts.title ?? biome.name, author: opts.author ?? '', description: opts.model ? biome.tagline : `A new ${biome.name.toLowerCase()} diorama.`,
    biome: biome.id, kind: opts.model ? 'model' : 'starter', created: now, updated: now, base: land.base,
    env: { ...DEFAULT_ENV, ...biome.env, frame: biome.env.frame ?? 'shoebox' },
    actors,
    worldScripts: opts.model && biome.worldRecipes?.length ? scriptsFor(biome.worldRecipes, opts.title ?? biome.name) : undefined,
  };
}

export function newDocById(id: string, quality: Quality, opts?: { title?: string; author?: string; model?: boolean; size?: { width: number; depth: number } }) {
  return newDoc(BIOME_BY_ID[id] ?? BIOME_BY_ID.blank, quality, opts);
}
