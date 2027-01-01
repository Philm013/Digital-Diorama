import { getDef } from '../assets/catalog.ts';
import type { WorldDoc } from '../biomes/make.ts';
import { DEFAULT_ENV, type ItemDoc, type Quality } from '../core/types.ts';
import { uid } from '../core/util.ts';
import { placeById } from './places.ts';
import type { Region, RegionItem } from './types.ts';

/** what a region has placed, as the items of a world: each with a name of its own, and what it was placed for */
export function regionItems({ items }: Pick<Region, 'items'>): { item: ItemDoc; from: RegionItem }[] {
  const named = new Map<string, number>(), out: { item: ItemDoc; from: RegionItem }[] = [];
  for (const from of items) {
    const def = getDef(from.asset);
    if (!def) continue;
    const name = from.name ?? def.name, n = (named.get(name) ?? 0) + 1;
    named.set(name, n);
    out.push({ from, item: { id: uid('a'), asset: from.asset, name: n > 1 ? `${name} ${n}` : name, params: from.params ?? {}, pos: [from.x, from.y ?? 0, from.z], rotY: from.rotY, scale: from.scale ?? 1, lift: from.lift ?? 0, grounded: from.y === undefined } });
  }
  return out;
}

/** A large environment as a world any app can open: its land and plants are its base, its buildings, vehicles and animals the things placed in it. */
export function regionWorld(region: Region, quality: Quality = 'medium'): WorldDoc {
  const place = placeById(region.plan.place);
  return {
    biome: place.biome, base: { kind: 'terrain', terrain: region.terrain, plants: region.plants }, items: regionItems(region).map(({ item }) => item),
    env: { ...DEFAULT_ENV, frame: 'open', ...place.env, ...(quality === 'low' ? {} : { look: 'real' as const }) },
  };
}
