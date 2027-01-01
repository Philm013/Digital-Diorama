import { uid } from 'world-engine/core/util';
import { placeById } from 'world-engine/region/places';
import type { Region } from 'world-engine/region/types';
import { regionItems, regionWorld } from 'world-engine/region/world';
import type { DioramaDoc, Quality } from '../engine/types';

/** A large environment as a diorama: its land and plants are its base, its buildings and animals are its actors. */
export function regionDoc(region: Region, { title, author = '', quality = 'medium' }: { title?: string; author?: string; quality?: Quality } = {}): DioramaDoc {
  const { plan, zones, roads, fields, sites, heart } = region, place = placeById(plan.place), now = Date.now(), flagged = new Set<string>(), { base, env } = regionWorld({ ...region, items: [] }, quality);
  return {
    format: 'digital-diorama', version: 1, id: uid('d'), title: title ?? place.name, author, description: place.about, biome: place.biome, kind: 'model', created: now, updated: now,
    base, region: { plan, zones, roads, fields, sites, heart }, env,
    actors: regionItems(region).map(({ item, from: { role, asset } }) => {
      // a flag for the first of each kind of animal, and for the buildings a map would name
      const show = (role === 'animal' || role === 'landmark') && !flagged.has(asset);
      flagged.add(asset);
      return { ...item, label: { show } };
    }),
  };
}
