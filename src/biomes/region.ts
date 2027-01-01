import { uid } from 'world-engine/core/util';
import { boxOf } from 'world-engine/assets/sizes';
import { placeById } from 'world-engine/region/places';
import type { Region } from 'world-engine/region/types';
import { laidOut, regionItems, regionWorld } from 'world-engine/region/world';
import type { ActorDoc, DioramaDoc, Quality } from '../engine/types';

interface Words { title?: string; author?: string; quality?: Quality }

/** A large environment as a diorama: its land and plants are its base, its buildings and animals are its actors. */
export function regionDoc(region: Region, { title, author = '', quality = 'medium' }: Words = {}): DioramaDoc {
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

/** the land and the plants of a large environment (null for any other diorama) */
export const landOf = ({ region, base }: DioramaDoc) => (region && base.kind === 'terrain' ? base : null);

/** what is the student's own in a large environment: the things they placed, and those they gave code or a note */
export const ownThings = ({ actors }: DioramaDoc) => actors.filter((a) => !laidOut(a) || !!a.scripts || !!a.note?.trim());

/**
 * The same diorama on a land that was made from a changed plan. What is the student's own stays where it stood (in
 * proportion, where the land has another size), and nothing is laid out in its place.
 */
export function regionAgain(old: DioramaDoc, region: Region, words: Words): DioramaDoc {
  const next = regionDoc(region, words), was = old.region!.plan, { plan } = region, same = was.place === plan.place, kx = plan.width / was.width, kz = plan.depth / was.depth;
  const reach = ({ asset, scale }: ActorDoc) => { const b = boxOf(asset); return b ? (Math.min(b[3] - b[0], b[5] - b[2]) / 2) * scale : 0.5; };
  const own = ownThings(old).map(({ on: _, ...a }): ActorDoc => ({ ...a, pos: [a.pos[0] * kx, 0, a.pos[2] * kz], grounded: true })), ids = new Set(own.map((a) => a.id));
  const actors = [...next.actors.filter((a) => !own.some((o) => Math.hypot(o.pos[0] - a.pos[0], o.pos[2] - a.pos[2]) < reach(o) + reach(a))), ...own];
  return {
    ...old, title: words.title ?? old.title, author: words.author ?? old.author, biome: next.biome, base: next.base, region: next.region, actors, updated: Date.now(),
    ...(same ? {} : { env: next.env, description: next.description }), ...(old.tour ? { tour: old.tour.filter((id) => ids.has(id)) } : {}),
  };
}
