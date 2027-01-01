import { CATALOG, homeOf } from 'world-engine/assets/catalog';
import type { AssetDef } from 'world-engine/assets/types';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import { countryGardens, type CountryGardens } from 'world-engine/region/gardens';
import { livesIn } from 'world-engine/region/natives';
import { placeById } from 'world-engine/region/places';
import type { DioramaDoc } from '../engine/types';
import { landOf } from './region';

/** where a diorama lies: its habitat, or the country of a large environment */
export interface Home {
  /** the habitat, or the country */
  id: string;
  name: string;
  emoji: string;
  /** as one writes it in a sentence: the Coral Reef, Northern Europe */
  where: string;
  about: string;
  /** it is a country, with several habitats in it */
  country?: boolean;
  lives(d: AssetDef): boolean;
}

/** where a diorama lies (null: a blank one, where anything may live) */
export function homeFor(doc: DioramaDoc | undefined): Home | null {
  if (doc?.region && landOf(doc)) { const p = placeById(doc.region.plan.place), { id, name, emoji, where, about } = p; return { id, name, emoji, where, about, country: true, lives: (d) => livesIn(p, d) }; }
  const b = BIOME_BY_ID[doc?.biome ?? 'blank'];
  return !b || b.id === 'blank' ? null : { id: b.id, name: b.name, emoji: b.emoji, where: `the ${b.name}`, about: b.tagline, lives: (d) => homeOf(d).includes(b.id) };
}

/** the species to meet in a diorama, each once: those that live there (of what people keep in every country, what is `here`), or whatever is in a blank one */
export const speciesAt = (home: Home | null, here: Set<string>) => CATALOG.filter((d) => d.living !== false && d.category !== 'habitats' && !d.formOf && (!home ? here.has(d.id) : home.lives(d) && (!home.country || d.group !== 'Farm animals & pets' || here.has(d.id))));

let kept: { zones: object; gardens: CountryGardens } | undefined;
/** what the planting tools plant on the land of a large environment (null: a habitat has its gardens) */
export function gardensFor(doc: DioramaDoc): CountryGardens | null {
  if (!doc.region || !landOf(doc)) return null;
  const { zones, plan } = doc.region;
  if (kept?.zones !== zones) kept = { zones, gardens: countryGardens(placeById(plan.place), zones) };
  return kept.gardens;
}
