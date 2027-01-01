import { bedOf, type Bed, type Garden } from '../biomes/gardens.ts';
import { getDef } from '../assets/catalog.ts';
import { boxOf } from '../assets/sizes.ts';
import { b64ToBytes } from '../core/types.ts';
import { Grid } from './grid.ts';
import { rockOf, type Place, type Stand } from './places.ts';
import type { ZoneMap } from './types.ts';

/** the plants of a land that lies in a country, for the tools that plant: what belongs at each spot of it, and each of the country's communities, which grow wherever they are planted */
export interface CountryGardens { here: Garden; kinds: Garden[] }

/** on the map of a land's communities: fresh water */
const FRESH = 255;

export function countryGardens(place: Place, zones: ZoneMap): CountryGardens {
  const zone = b64ToBytes(zones.grid), g = new Grid(zones.nx, zones.nz, zones.cell), at = (x: number, z: number) => zone[g.near(x, z)], lists = [...place.communities, ...(place.seas ?? [])];
  // (the trees of a wood stand closer than its list says: that one counts those of an open country)
  const bed = (stand: Stand): Bed => { const [asset, n, how = {}] = rockOf(place, stand); return { ...bedOf(asset), n: n * ((boxOf(asset)?.[4] ?? 0) > 3 ? 1.3 : 1), ...(how.s ? { s: how.s } : {}), clump: how.clump ?? 0, ...(how.params ? { params: how.params } : {}) }; };
  const kinds = lists.filter((c) => c.plants.length).map((c): Garden => {
    // (its sign is that of what stands thickest in it, by the ground it covers)
    const sign = c.plants.map(([asset, n]) => { const b = boxOf(asset); return { asset, much: n * (b ? (b[3] - b[0]) * (b[5] - b[2]) : 1) }; }).sort((a, b) => b.much - a.much)[0].asset;
    return { id: `${place.id}-${c.id}`, name: c.name, emoji: getDef(sign)?.emoji ?? '🌿', ...(c.deep ? {} : { land: true }), beds: c.plants.map(bed) };
  });
  const beds: Bed[] = zones.names.flatMap(({ id }, i) => (lists.find((c) => c.id === id)?.plants ?? []).map((stand) => ({ ...bed(stand), where: (x: number, z: number) => (at(x, z) === i ? 1 : 0) })));
  // reeds stand along fresh water, and lilies float on it
  const near = (x: number, z: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a * 2, z + b * 2) === FRESH);
  for (const stand of place.shore) beds.push({ ...bed(stand), where: (x, z) => (near(x, z) ? 1 : 0) });
  for (const stand of place.afloat) beds.push({ ...bed(stand), where: (x, z) => (at(x, z) === FRESH ? 1 : 0) });
  return { here: { id: place.id, name: place.name, emoji: place.emoji, land: true, beds }, kinds };
}
