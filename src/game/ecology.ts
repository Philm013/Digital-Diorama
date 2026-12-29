import type { Engine } from '../engine/Engine';
import { buildFoodWeb, dietText, roleOf, type FoodWeb, type Role } from 'world-engine/assets/foodweb';
import { speciesOf } from 'world-engine/assets/catalog';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import { waterFor } from 'world-engine/water/looks';
import { isDiscovered } from './progress';
import { isUnlocked } from './unlocks';

/* ======================================================================== */
/*  ecosystem health                                                        */
/* ======================================================================== */
export interface Health {
  score: number;
  label: string;
  color: string;
  parts: { name: string; got: number; max: number }[];
  tips: string[];
  species: number;
  roles: Record<Role, number>;
  maxLevel: number;
}

const living = (e: Engine) => e.actorList.filter((a) => !a.isClone && a.def.living !== false && a.def.category !== 'habitats');
/** what is planted, by kind (a planted thing is no object of its own: in the food web it goes by `PLANTED` and its kind) */
const planted = (e: Engine) => e.planted.filter((p) => p.def.living !== false);
export const PLANTED = 'planted:';
/** the kinds of living things in a diorama, placed or planted */
export const kindsHere = (e: Engine) => new Set([...living(e).map((a) => speciesOf(a.def)), ...planted(e).map((p) => p.def.id)]);

export function hasWater(e: Engine) {
  return e.terrain ? e.terrain.waterLevel !== null && e.terrain.minHeight() < e.terrain.waterLevel : e.doc.base.kind === 'asset' || e.actorList.some((a) => a.def.category === 'water');
}

/** the deep sea, where no sunlight reaches */
export const inTheDark = (e: Engine) => hasWater(e) && (e.env.water ?? waterFor(e.doc.biome)) === 'deep';

/** the food web of a diorama's living things (with plankton and algae when it has water, or the bacteria of the deep sea) */
export function dioramaWeb(e: Engine): FoodWeb {
  const placed = e.actorList.filter((a) => !a.isClone).map((a) => ({ id: a.id, def: a.def, name: a.name }));
  return buildFoodWeb([...placed, ...planted(e).map(({ def, n }) => ({ id: PLANTED + def.id, def, name: def.name, n }))], { water: hasWater(e) || !!e.env.underwater, dark: inTheDark(e) });
}

/**
 * A 0–100 score for how complete and balanced the food web is. It rewards
 * variety, every trophic role, food for every consumer, a plausible pyramid
 * (more producers than plant-eaters, more prey than predators) and water.
 * Planted corals and sponges add to the variety; the animals it asks for are
 * those that were placed.
 */
export function ecosystemHealth(e: Engine): Health {
  const acts = living(e);
  const roles: Record<Role, number> = { producer: 0, primary: 0, secondary: 0, tertiary: 0, decomposer: 0, abiotic: 0 };
  for (const a of acts) roles[roleOf(a.def)]++;
  for (const p of planted(e)) { const role = roleOf(p.def); if (role === 'producer' || p.def.category !== 'animals') roles[role] += p.n; }
  const species = kindsHere(e).size;
  const web = dioramaWeb(e);
  // the longest food chain, in organisms: 3 = plant → plant-eater → predator
  const maxLevel = web.maxChain;
  const tips: string[] = [];
  const parts: Health['parts'] = [];
  // variety
  const variety = Math.min(25, Math.round((species / 14) * 25));
  parts.push({ name: 'Variety of species', got: variety, max: 25 });
  if (species < 8) tips.push(`Add more kinds of living things — you have ${species} species.`);
  // every role
  let rolePts = 0;
  if (roles.producer) rolePts += 8; else tips.push(inTheDark(e) ? 'Add producers — down here it is giant tube worms, fed by the bacteria inside them.' : 'Add producers — plants or algae make the food everything else needs.');
  if (roles.primary) rolePts += 6; else tips.push(inTheDark(e) ? 'Add a primary consumer that lives on the bacteria, like a sponge or a lamp shell.' : 'Add a plant-eater (primary consumer), like a rabbit, deer or snail.');
  if (roles.secondary + roles.tertiary) rolePts += 6; else tips.push('Add a predator to keep plant-eaters in check.');
  if (roles.decomposer) rolePts += 5; else tips.push(e.env.underwater ? 'Add a decomposer — sea cucumbers and other animals that clean up the sea floor recycle nutrients.' : 'Add a decomposer — mushrooms, a rotting log or earthworms recycle nutrients.');
  parts.push({ name: 'Producers, consumers & decomposers', got: rolePts, max: 25 });
  // food for every consumer
  // every consumer needs something it can really eat here (the right food, small enough to catch)
  const consumers = web.nodes.filter((n) => n.def?.category === 'animals' && n.role !== 'decomposer' && !n.id.startsWith(PLANTED));
  const hungry = consumers.filter((n) => n.hungry);
  const fedPts = consumers.length ? Math.round(((consumers.length - hungry.length) / consumers.length) * 20) : 0;
  parts.push({ name: 'Food for every animal', got: fedPts, max: 20 });
  for (const h of hungry.slice(0, 2)) tips.push(`${h.def!.name} has nothing to eat here — it eats ${dietText(h.def!)}. The food web suggests what to add.`);
  // pyramid balance
  let bal = 15;
  const plantEaters = roles.primary, predators = roles.secondary + roles.tertiary;
  if (roles.producer && plantEaters > roles.producer * 2) { bal -= 7; tips.push('Too many plant-eaters for the plants — add more producers.'); }
  if (predators && predators > Math.max(1, plantEaters)) { bal -= 7; tips.push('More predators than prey! Real food pyramids have fewer animals at the top.'); }
  if (!roles.producer) bal = 0;
  parts.push({ name: 'Balanced food pyramid', got: Math.max(0, bal), max: 15 });
  // chain length
  const chainPts = maxLevel >= 4 ? 5 : maxLevel >= 3 ? 4 : maxLevel >= 2 ? 2 : 0;
  parts.push({ name: 'Long food chains', got: chainPts, max: 5 });
  if (maxLevel < 3 && roles.producer && plantEaters) tips.push('Make a 3-link food chain: plant → plant-eater → predator.');
  // water
  const water = hasWater(e) ? 10 : 0;
  parts.push({ name: 'Water', got: water, max: 10 });
  if (!water) tips.push('Every habitat needs water — dig a pond (Build → Land tools → Water).');
  const score = Math.max(0, Math.min(100, parts.reduce((s, p) => s + p.got, 0)));
  const label = score >= 85 ? 'Thriving' : score >= 65 ? 'Healthy' : score >= 40 ? 'Growing' : score >= 15 ? 'Struggling' : 'Barren';
  const color = score >= 85 ? '#28c76f' : score >= 65 ? '#7bc043' : score >= 40 ? '#f0b429' : score >= 15 ? '#f08c2e' : '#e5484d';
  return { score, label, color, parts, tips, species, roles, maxLevel };
}

/* ======================================================================== */
/*  quests                                                                  */
/* ======================================================================== */
export interface Quest { id: string; emoji: string; title: string; hint: string; cur: number; need: number; done: boolean; xp: number }

export function flag(e: Engine, f: string) {
  const p = (e.doc.progress ??= {});
  const flags = (p.flags ??= []);
  if (flags.includes(f)) return false;
  flags.push(f);
  return true;
}
export const hasFlag = (e: Engine, f: string) => !!e.doc.progress?.flags?.includes(f);

export function quests(e: Engine, health?: Health): Quest[] {
  const acts = e.actorList.filter((a) => !a.isClone);
  const h = health ?? ecosystemHealth(e);
  const r = h.roles;
  const biome = BIOME_BY_ID[e.doc.biome];
  const labelled = acts.filter((a) => (a.doc.label?.text ?? '').trim()).length;
  const notes = acts.filter((a) => (a.doc.note ?? '').trim().length > 10).length;
  const coded = acts.some((a) => JSON.stringify(a.doc.scripts ?? '').includes('dd_when')) || JSON.stringify(e.doc.worldScripts ?? '').includes('dd_when');
  const seen = [...kindsHere(e)].filter(isDiscovered).length;
  const abiotic = hasWater(e) || acts.some((a) => a.def.category === 'land') || e.planted.some((p) => p.def.category === 'land');
  const Q = (id: string, emoji: string, title: string, hint: string, cur: number, need: number, xp = 30): Quest => ({ id, emoji, title, hint, cur: Math.min(cur, need), need, done: cur >= need, xp });
  return [
    Q('title', '✏️', 'Name your diorama', 'Tap the title in the top bar and give it your own name.', e.doc.title.trim() && e.doc.title.trim() !== biome?.name ? 1 : 0, 1, 20),
    Q('discover', '🔎', 'Discover 5 species', 'Explore mode: tap living things to read their field card.', seen, 5, 40),
    Q('producers', '🌱', 'Plant 3 producers', `${inTheDark(e) ? 'No sunlight reaches the deep sea: giant tube worms make food from the chemicals of a vent.' : 'Plants and algae make food from sunlight.'} Add them one by one, or plant many with Build → Land tools → Plant.`, r.producer, 3),
    Q('herbivores', '🐇', 'Add 2 plant-eaters', 'Herbivores are primary consumers.', r.primary, 2),
    Q('predator', '🦊', 'Add a predator', 'Secondary and top consumers eat other animals.', r.secondary + r.tertiary, 1),
    Q('decomposer', '🍄', 'Add a decomposer', 'Mushrooms, earthworms or a rotting log.', r.decomposer, 1),
    Q('chain', '🔗', 'Build a 3-link food chain', 'Plant → plant-eater → predator. Check the food web.', h.maxLevel >= 3 ? 1 : 0, 1, 40),
    Q('water', '💧', 'Provide water', 'Dig a pond or add a stream (Build → Land tools).', hasWater(e) ? 1 : 0, 1, 20),
    Q('abiotic', '🪨', 'Add non-living features', 'Rocks, water and soil are abiotic parts of a habitat.', abiotic ? 1 : 0, 1, 20),
    Q('health', '💚', 'Reach ecosystem health 70', 'Open the health meter for tips.', h.score, 70, 60),
    Q('labels', '🏷️', 'Write 3 of your own labels', 'Build → select something → label text.', labelled, 3),
    Q('notes', '📝', 'Research notes on 3 organisms', 'Build → select → My notes. They’re read aloud on the tour.', notes, 3, 40),
    Q('night', '🌙', 'See your habitat at night', 'Set the time to after 21:00.', hasFlag(e, 'night') ? 1 : 0, 1, 20),
    Q('walk', '🥾', 'Walk inside', 'Explore → Walk in.', hasFlag(e, 'walk') ? 1 : 0, 1, 20),
    // quests for tools further along the ranger path appear once they are unlocked
    ...(isUnlocked('code') ? [Q('code', '🧩', 'Bring something to life with code', 'Code → “when ▶ clicked”, then press Play.', coded ? 1 : 0, 1, 50)] : []),
    ...(isUnlocked('tour') ? [Q('tour', '🎤', 'Give a guided tour', 'Explore → Tour, and watch it to the end.', hasFlag(e, 'tour') ? 1 : 0, 1, 40)] : []),
  ];
}
/** quests for one, two (a completed expedition) and three stars */
export function starGoals(list: Quest[]) { return [5, 10, list.length] as const; }
export function starsFor(list: Quest[]) {
  const done = list.filter((q) => q.done).length;
  return done >= list.length ? 3 : done >= 10 ? 2 : done >= 5 ? 1 : 0;
}
