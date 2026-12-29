import { getDef } from 'world-engine/assets/catalog';
import { uid } from 'world-engine/core/util';
import { placeById } from 'world-engine/region/places';
import type { Region } from 'world-engine/region/types';
import { DEFAULT_ENV, type ActorDoc, type DioramaDoc } from '../engine/types';

/** A large environment as a diorama: its land and plants are its base, its buildings and animals are its actors. */
export function regionDoc({ plan, terrain, plants, items, zones, roads, fields }: Region, opts: { title?: string; author?: string } = {}): DioramaDoc {
  const now = Date.now(), place = placeById(plan.place), names = new Map<string, number>(), flagged = new Set<string>(), title = opts.title ?? place.name;
  const actors: ActorDoc[] = [];
  for (const it of items) {
    const def = getDef(it.asset);
    if (!def) continue;
    const name = it.name ?? def.name, n = (names.get(name) ?? 0) + 1;
    names.set(name, n);
    // a flag for the first of each kind of animal, and for the buildings a map would name
    const show = (it.role === 'animal' || it.role === 'landmark') && !flagged.has(it.asset);
    flagged.add(it.asset);
    actors.push({ id: uid('a'), asset: it.asset, name: n > 1 ? `${name} ${n}` : name, params: it.params ?? {}, pos: [it.x, it.y ?? 0, it.z], rotY: it.rotY, scale: it.scale ?? 1, lift: it.lift ?? 0, grounded: it.y === undefined, label: { show } });
  }
  return {
    format: 'digital-diorama', version: 1, id: uid('d'), title, author: opts.author ?? '', description: place.about, biome: place.biome, kind: 'model', created: now, updated: now,
    base: { kind: 'terrain', terrain, plants }, region: { plan, zones, roads, fields }, env: { ...DEFAULT_ENV, frame: 'open', ...place.env }, actors,
  };
}
