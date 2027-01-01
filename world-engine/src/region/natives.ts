import { homeOf, speciesOf } from '../assets/catalog.ts';
import { rangeOf } from '../assets/ranges.ts';
import type { AssetDef } from '../assets/types.ts';
import type { Place } from './places.ts';

const named = new WeakMap<Place, Set<string>>();
/** the species a country's own lists name: its wild plants and animals, those of its shores and seas, its crops and its herds */
function listed(p: Place): Set<string> {
  let ids = named.get(p);
  if (!ids) named.set(p, ids = new Set([...[...p.communities, ...(p.seas ?? [])].flatMap((c) => c.plants), ...p.shore, ...p.afloat, ...p.fields.flatMap((f) => f.plants ?? []), ...p.wildlife, ...p.stock].map((q) => q[0] as string)));
  return ids;
}
/** whether a species is at home in a country: its lists name it, its people keep or grow it, or it has both its part of the world and a habitat there */
export function livesIn(p: Place, d: AssetDef): boolean {
  const ids = listed(p), range = rangeOf(d);
  if (ids.has(d.id) || ids.has(speciesOf(d))) return true;
  // (farm animals and pets go where people go, but for those that bear only the climate they come from: a yak, a camel)
  if (d.group === 'Garden plants') return p.habitats.includes('garden');
  if (d.group === 'Farm animals & pets' && !range) return true;
  return (!range || range.some((r) => p.realms.includes(r))) && homeOf(d).some((b) => p.habitats.includes(b));
}
