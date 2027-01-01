import { getDef } from '../assets/catalog.ts';
import type { WorldDoc } from '../biomes/make.ts';
import { DEFAULT_ENV, type ItemDoc, type Quality, type TerrainDoc, type WayDoc } from '../core/types.ts';
import { uid } from '../core/util.ts';
import { placeById, type Place } from './places.ts';
import type { PlantsDoc, Region, RegionItem } from './types.ts';

const LAID = 'land';
/** whether an item of a world was laid out with its land (`regionItems`), and not placed by hand */
export const laidOut = ({ id }: { id: string }) => id.startsWith(`${LAID}_`);
/** what part it plays there: that of a thing laid out with the land is in its id (`land_home_…`) */
const roleOf = ({ id, asset }: { id: string; asset: string }, place: Place) => (laidOut({ id }) ? id.split('_')[1] as RegionItem['role'] : partOf(asset, place));

/** what a region has placed, as the items of a world: each with a name of its own, and what it was placed for */
export function regionItems({ items }: Pick<Region, 'items'>): { item: ItemDoc; from: RegionItem }[] {
  const named = new Map<string, number>(), out: { item: ItemDoc; from: RegionItem }[] = [];
  for (const from of items) {
    const def = getDef(from.asset);
    if (!def) continue;
    const name = from.name ?? def.name, n = (named.get(name) ?? 0) + 1;
    named.set(name, n);
    out.push({ from, item: { id: uid(`${LAID}_${from.role}`), asset: from.asset, name: n > 1 ? `${name} ${n}` : name, params: from.params ?? {}, pos: [from.x, from.y ?? 0, from.z], rotY: from.rotY, scale: from.scale ?? 1, lift: from.lift ?? 0, grounded: from.y === undefined, ...(from.ambient ? { ambient: true } : {}) } });
  }
  return out;
}

/** A large environment as a world any app can open: its land and plants are its base, its buildings, vehicles and animals the things placed in it. */
export function regionWorld(region: Region, quality: Quality = 'medium'): WorldDoc {
  const place = placeById(region.plan.place);
  return {
    biome: place.biome, base: { kind: 'terrain', terrain: region.terrain, plants: region.plants, ...(region.ways.length ? { ways: region.ways } : {}) }, items: regionItems(region).map(({ item }) => item),
    env: { ...DEFAULT_ENV, frame: 'open', ...place.env, ...(quality === 'low' ? {} : { look: 'real' as const }) },
  };
}

/** what part a thing plays on the land of a country, wherever it came from */
export function partOf(asset: string, { homes, farm }: Place): RegionItem['role'] {
  const def = getDef(asset), among = (list: Place['homes']) => list.some((b) => b[0] === asset);
  if (!def) return 'yard';
  if (def.category === 'animals') return 'animal';
  if (def.family === 'vehicle') return 'vehicle';
  if (asset === 'part/bridge-span') return 'bridge';
  if (asset === 'thing/rails') return 'track';
  if (def.category === 'plants' || def.category === 'finds') return 'find';
  if (asset.startsWith('rock/')) return 'rock';
  if (among(homes)) return 'home';
  if (among(farm)) return 'farm';
  return asset.startsWith('works/') ? 'work' : asset.startsWith('building/') ? 'landmark' : 'yard';
}

/** what an app keeps of a region beside its world, so that its map and its review can be asked for again */
export type RegionNotes = Pick<Region, 'plan' | 'zones' | 'roads' | 'fields'> & Partial<Pick<Region, 'sites' | 'heart'>>;

/** A region as it stands now, with everything that was changed in its world since it was made: for `RegionMaker.look`. */
export function regionNow(notes: RegionNotes, base: { terrain: TerrainDoc; plants?: PlantsDoc; ways?: WayDoc[] }, items: readonly Pick<ItemDoc, 'id' | 'asset' | 'name' | 'params' | 'pos' | 'rotY' | 'scale' | 'lift' | 'grounded'>[]): Region {
  const place = placeById(notes.plan.place);
  return {
    sites: [], heart: null, ...notes, missing: [], ways: base.ways ?? [], terrain: base.terrain, plants: base.plants ?? { kinds: [], data: '' },
    items: items.map(({ id, asset, name, params, pos: [x, y, z], rotY, scale, lift, grounded }) => ({ asset, name, params, x, z, ...(grounded ? {} : { y }), rotY, scale, lift, role: roleOf({ id, asset }, place) })),
  };
}
