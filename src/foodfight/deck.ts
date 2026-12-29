import { CATALOG, getDef } from 'world-engine/assets/catalog';
import { dietText, feedsOn, partnersOf, roleOf } from 'world-engine/assets/foodweb';
import type { AssetDef } from 'world-engine/assets/types';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import { makeRng, ROLE_TUNING, type BoardSpecies, type CardSlot, type Ruleset } from './types';

/** Playable primary-producer cards for what is too small to place: the plankton and films of sunlit water, and the bacteria that feed the deep sea. */
export const VIRTUAL_SPECIES: Record<string, AssetDef> = {
  'ff:plankton': {
    id: 'ff:plankton',
    name: 'Phytoplankton',
    emoji: '🦠',
    category: 'plants',
    group: 'Aquatic flora',
    family: 'water',
    path: '',
    params: {},
    loco: 'sessile',
    biomes: ['reef', 'kelp', 'shore', 'headland', 'tundra', 'wetland'],
    water: 'column',
    living: true,
    realLength: 0.02,
    info: {
      scientific: 'Phytoplankton spp.',
      kingdom: 'Chromista',
      diet: 'producer',
      habitat: 'Sunlit ocean, coastal, and wetland waters',
      tags: ['plankton', 'aquatic-plants'],
      fact: 'Phytoplankton produce roughly half of Earth’s oxygen while feeding filter-feeders, corals, and small fish.',
      blurb: 'Sunlit microscopic drifters that power marine and coastal food webs.',
    },
  },
  'ff:algae': {
    id: 'ff:algae',
    name: 'Marine Algae',
    emoji: '🟢',
    category: 'plants',
    group: 'Aquatic flora',
    family: 'water',
    path: '',
    params: {},
    loco: 'sessile',
    biomes: ['reef', 'kelp', 'shore', 'headland', 'tundra', 'wetland'],
    water: 'bed',
    living: true,
    realLength: 0.15,
    info: {
      scientific: 'Chlorophyta & Rhodophyta',
      kingdom: 'Plantae',
      diet: 'producer',
      habitat: 'Submerged rocks, reefs, and shallow seabeds',
      tags: ['algae', 'aquatic-plants'],
      fact: 'Turf and crustose algae grow rapidly in sunlit shallows, feeding reef fish, snails, crabs, and sea urchins.',
      blurb: 'Photosynthetic seaweeds and rock-coating films grazed by aquatic herbivores.',
    },
  },
  'ff:bacteria': {
    id: 'ff:bacteria',
    name: 'Vent Bacteria',
    emoji: '🦠',
    category: 'plants',
    group: 'Aquatic flora',
    family: 'water',
    path: '',
    params: {},
    loco: 'sessile',
    biomes: ['deep'],
    water: 'column',
    living: true,
    realLength: 0.02,
    info: {
      scientific: 'Chemosynthetic bacteria',
      kingdom: 'Bacteria',
      diet: 'producer',
      habitat: 'Hot, mineral-rich water around deep-sea vents',
      tags: ['plankton', 'algae'],
      fact: 'Vent bacteria make food from hydrogen sulphide, a chemical in the hot water, with no sunlight at all.',
      blurb: 'Microbes that drift around the vents and grow in mats on the rocks, feeding a whole community in the dark.',
    },
  },
};

const AQUATIC_PRODUCER_BIOMES = new Set(['reef', 'kelp', 'shore', 'headland', 'tundra', 'wetland']);

export function getFoodFightDef(id: string): AssetDef | undefined {
  return VIRTUAL_SPECIES[id] ?? getDef(id);
}

export function isVirtualSpecies(id: string): boolean {
  return id in VIRTUAL_SPECIES;
}

export function biomeHasWater(biomeId: string): boolean {
  const bm = BIOME_BY_ID[biomeId];
  if (!bm) return false;
  return !!bm.base || !!bm.terrain?.ponds?.length || !!bm.terrain?.river || (bm.terrain?.waterLevel !== undefined && bm.terrain?.waterLevel !== null);
}

function isPlayableOrganism(d: AssetDef): boolean {
  if (d.living === false && d.category !== 'fungi') return false;
  if (d.category === 'habitats') return false;
  if (d.id.startsWith('grove/')) return false;
  const r = roleOf(d);
  return r !== 'abiotic';
}

export function getBiomeSpeciesPool(biomeId: string, opts: { customAssetIds?: string[]; hasWater?: boolean } = {}): AssetDef[] {
  const byId = new Map<string, AssetDef>();
  const add = (d: AssetDef | undefined) => {
    if (d?.formOf) d = getDef(d.formOf); // (a lioness plays as a lion)
    if (d && isPlayableOrganism(d)) byId.set(d.id, d);
  };

  if (biomeId === 'blank') {
    for (const d of CATALOG) if (!d.home) add(d);
  } else {
    for (const d of CATALOG) {
      if (d.biomes.includes(biomeId)) add(d);
    }
    const bm = BIOME_BY_ID[biomeId];
    if (bm) {
      for (const p of bm.placements) add(getDef(p.asset));
    }
    if (biomeId === 'taiga') add(getDef('water/fish-school'));
  }

  for (const id of opts.customAssetIds ?? []) add(getFoodFightDef(id));

  const water = opts.hasWater ?? biomeHasWater(biomeId);
  const needsAquaticProducers =
    AQUATIC_PRODUCER_BIOMES.has(biomeId) ||
    (water && [...byId.values()].some((d) => (d.info.eats ?? []).some((e) => e === 'plankton' || e === 'algae')));

  if (biomeId === 'deep') byId.set('ff:bacteria', VIRTUAL_SPECIES['ff:bacteria']); // (no light, so neither plankton nor algae)
  else if (needsAquaticProducers) {
    byId.set('ff:plankton', VIRTUAL_SPECIES['ff:plankton']);
    byId.set('ff:algae', VIRTUAL_SPECIES['ff:algae']);
  }

  return [...byId.values()];
}

function isLandPlant(d: AssetDef): boolean {
  return d.category === 'plants' && d.water === undefined && !(d.info.tags ?? []).every((t) => t === 'aquatic-plants' || t === 'algae' || t === 'plankton');
}

function canEatInPool(consumer: AssetDef, foodCandidate: AssetDef): boolean {
  const link = feedsOn(consumer, foodCandidate);
  if (link && (link.kind === 'eats' || link.kind === 'eggs' || link.kind === 'scavenges')) return true;
  // Aphid-eating insects (e.g. ladybird) are sustained directly by terrestrial plants hosting aphids.
  if ((consumer.info.eats ?? []).includes('aphids') && isLandPlant(foodCandidate)) return true;
  return false;
}

/** Checks whether `target` can trace at least one complete feeding chain down to a Producer in `pool`. */
export function hasViableChainToProducer(target: AssetDef, pool: AssetDef[]): boolean {
  const memo = new Map<string, boolean>();
  const visiting = new Set<string>();

  const check = (d: AssetDef): boolean => {
    if (roleOf(d) === 'producer') return true;
    if (memo.has(d.id)) return memo.get(d.id)!;
    if (visiting.has(d.id)) return false;
    visiting.add(d.id);
    let ok = false;
    for (const p of pool) {
      if (p.id === d.id) continue;
      if (canEatInPool(d, p) && check(p)) {
        ok = true;
        break;
      }
    }
    visiting.delete(d.id);
    memo.set(d.id, ok);
    return ok;
  };

  return check(target);
}

/** Samples a concrete food chain [producer, ..., target] inside `pool`. */
function sampleChainToProducer(target: AssetDef, pool: AssetDef[], rng: () => number, avoidIds?: Set<string>): AssetDef[] {
  const visited = new Set<string>();

  const walk = (d: AssetDef, depth: number): AssetDef[] | null => {
    if (roleOf(d) === 'producer') return [d];
    if (depth > 6 || visited.has(d.id)) return null;
    visited.add(d.id);

    const foods = pool.filter((p) => p.id !== d.id && !visited.has(p.id) && canEatInPool(d, p));
    // Prefer direct 'eats' links and unpicked species first for diverse multi-path trays.
    const scored = foods.map((f) => {
      const link = feedsOn(d, f);
      const directBonus = link?.kind === 'eats' ? 2 : 0;
      const novelBonus = avoidIds && !avoidIds.has(f.id) ? 1.2 : 0;
      const prodBonus = roleOf(f) === 'producer' ? 0.4 : 0;
      return { f, score: directBonus + novelBonus + prodBonus + rng() * 0.9 };
    });
    scored.sort((a, b) => b.score - a.score);

    for (const { f } of scored) {
      const sub = walk(f, depth + 1);
      if (sub) {
        visited.delete(d.id);
        return [...sub, d];
      }
    }
    visited.delete(d.id);
    return null;
  };

  return walk(target, 0) ?? [target];
}

/** The food chain [producer, ..., target] inside `pool` that adds the fewest cards not in `have`. */
function cheapestChainToProducer(target: AssetDef, pool: AssetDef[], have: Set<string>): AssetDef[] {
  const cost = new Map<string, number>([[target.id, 0]]), eater = new Map<string, AssetDef>(), done = new Set<string>();
  const open: AssetDef[] = [target];
  while (open.length) {
    open.sort((a, b) => cost.get(a.id)! - cost.get(b.id)!);
    const d = open.shift()!;
    if (done.has(d.id)) continue;
    done.add(d.id);
    if (roleOf(d) === 'producer') {
      const chain = [d];
      for (let n = eater.get(d.id); n; n = eater.get(n.id)) chain.push(n);
      return chain;
    }
    for (const f of pool) {
      if (f.id === d.id || done.has(f.id) || !canEatInPool(d, f)) continue;
      const c = cost.get(d.id)! + (have.has(f.id) ? 0 : 1);
      if (c < (cost.get(f.id) ?? Infinity)) {
        cost.set(f.id, c);
        eater.set(f.id, d);
        open.push(f);
      }
    }
  }
  return [target];
}

/** Macroscopic animal consumers eligible to serve as a player's Totem Animal. */
/**
 * The species a seat can take as its totem, top predators first. Within a tier the habitat's signature animals (the
 * ones its template places: the savanna's lion before a Komodo dragon) come before the rest, so the lobby's default
 * totems are the animals the habitat is known for.
 */
export function getTotemCandidates(pool: AssetDef[], biomeId?: string): AssetDef[] {
  const signature = new Set((biomeId ? BIOME_BY_ID[biomeId]?.placements ?? [] : []).map((p) => p.asset));
  const candidates = pool.filter((d) => {
    if (d.category !== 'animals') return false;
    if (d.info.diet === 'parasite') return false;
    if ((d.realLength ?? 0.05) < 0.01) return false;
    const r = roleOf(d);
    if (r !== 'primary' && r !== 'secondary' && r !== 'tertiary') return false;
    return hasViableChainToProducer(d, pool);
  });

  const tierOrder = (d: AssetDef) => ({ tertiary: 0, secondary: 1, primary: 2, producer: 3, decomposer: 4, abiotic: 5 }[roleOf(d)]);
  const sigOrder = (d: AssetDef) => (signature.has(d.id) ? 0 : 1);
  return candidates.sort((a, b) => tierOrder(a) - tierOrder(b) || sigOrder(a) - sigOrder(b) || a.name.localeCompare(b.name));
}

export function toCardSlot(def: AssetDef): CardSlot {
  const role = roleOf(def);
  const t = ROLE_TUNING[role];
  const dietSummary =
    role === 'producer'
      ? def.biomes[0] === 'deep' ? 'Makes food from vent chemicals' : 'Makes food from sunlight'
      : role === 'decomposer'
        ? 'Recycles remains into soil nutrients'
        : `Eats ${dietText(def, 3) || 'smaller organisms'}`;

  return {
    speciesId: def.id,
    name: def.name,
    emoji: def.emoji,
    role,
    tierPoints: t.tierPoints,
    introducePop: t.introducePop,
    boostPop: t.boostPop,
    carryingCap: t.carryingCap,
    dietSummary,
  };
}

function shuffleWith<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Dynamically builds the 14-card shared species tray around the chosen Totem Animals,
 * guaranteeing complete food chains down to Producers plus counter-play and niche variety.
 */
export function generateTray14(
  pool: AssetDef[],
  chosenTotemIds: string[],
  ruleset: Ruleset,
  seed: number,
  customSeedCounts?: Record<string, number>,
): CardSlot[] {
  const rng = makeRng(seed ^ 0x5f3759df);
  const picked = new Map<string, AssetDef>();
  const add = (d: AssetDef | undefined) => {
    if (d && picked.size < 14 && !picked.has(d.id)) picked.set(d.id, d);
  };

  const totems = chosenTotemIds.map((id) => pool.find((p) => p.id === id) ?? getFoodFightDef(id)).filter((d): d is AssetDef => !!d);
  for (const t of totems) picked.set(t.id, t);

  // Include custom diorama organisms first when playing "Fight in My Diorama" (leaving room for chains).
  if (customSeedCounts) {
    const customSorted = Object.entries(customSeedCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => pool.find((p) => p.id === id) ?? getFoodFightDef(id))
      .filter((d): d is AssetDef => !!d);
    for (const d of customSorted.slice(0, 5)) add(d);
  }

  // Primary chain for every totem (guaranteed even before hitting the 14-card cap). Where the sampled chains would not
  // all fit, the last totems' give way to the chains that add the fewest cards, reusing the cards the others bring.
  const chains = totems.map((t) => sampleChainToProducer(t, pool, rng));
  const cardsWith = (skip: number) => new Set([...picked.keys(), ...chains.filter((_, j) => j !== skip).flat().map((n) => n.id)]);
  for (let i = chains.length - 1; i >= 0 && cardsWith(-1).size > 14; i--) chains[i] = cheapestChainToProducer(totems[i], pool, cardsWith(i));
  for (const chain1 of chains) {
    for (const node of chain1) {
      if (!picked.has(node.id) && picked.size < 14) picked.set(node.id, node);
    }
  }

  // Secondary alternative prey path per totem when space permits.
  const seenSoFar = new Set(picked.keys());
  for (const t of totems) {
    const chain2 = sampleChainToProducer(t, pool, rng, seenSoFar);
    for (const node of chain2) {
      add(node);
      seenSoFar.add(node.id);
    }
  }

  // Guarantee at least 3 Producers so primary consumers have meaningful grazing dynamics.
  const producers = shuffleWith(pool.filter((d) => roleOf(d) === 'producer'), rng);
  for (const p of producers) {
    if ([...picked.values()].filter((x) => roleOf(x) === 'producer').length >= 3) break;
    add(p);
  }

  // Expanded ruleset: include 1 Decomposer and any Mutualistic Partner of cards already in tray.
  if (ruleset === 'expanded') {
    const decomposers = shuffleWith(pool.filter((d) => roleOf(d) === 'decomposer'), rng);
    if (decomposers.length) add(decomposers[0]);

    for (const cur of [...picked.values()]) {
      for (const partner of partnersOf(cur.id)) {
        const pDef = pool.find((x) => x.id === partner.other);
        if (pDef && hasViableChainToProducer(pDef, pool)) add(pDef);
      }
    }
  }

  // Counter-play: include at least 1 predator that threatens a non-apex totem, and 1 competing consumer.
  const hunters = shuffleWith(
    pool.filter((d) => {
      if (picked.has(d.id) || d.category !== 'animals' || d.info.diet === 'parasite') return false;
      return totems.some((t) => feedsOn(d, t)?.kind === 'eats') && hasViableChainToProducer(d, pool);
    }),
    rng,
  );
  if (hunters.length) add(hunters[0]);

  const activePreyIds = new Set([...picked.values()].map((d) => d.id));
  const competitors = shuffleWith(
    pool.filter((d) => {
      if (picked.has(d.id) || d.category !== 'animals' || d.info.diet === 'parasite') return false;
      return [...picked.values()].some((f) => activePreyIds.has(f.id) && canEatInPool(d, f));
    }),
    rng,
  );
  if (competitors.length) add(competitors[0]);

  // Top up remaining slots to 14 with viable, diverse species from the biome pool.
  const remaining = shuffleWith(
    pool.filter((d) => !picked.has(d.id) && d.info.diet !== 'parasite' && (roleOf(d) === 'producer' || roleOf(d) === 'decomposer' || hasViableChainToProducer(d, pool))),
    rng,
  );
  for (const d of remaining) {
    if (picked.size >= 14) break;
    //Ensure any consumer we add can actually eat something already in `picked` (or is a producer/decomposer).
    const r = roleOf(d);
    if (r === 'producer' || (r === 'decomposer' && ruleset === 'expanded') || [...picked.values()].some((p) => canEatInPool(d, p))) {
      add(d);
    }
  }
  // Fallback if a small biome still has < 14 cards.
  for (const d of shuffleWith(pool, rng)) {
    if (picked.size >= 14) break;
    add(d);
  }

  const roleSort = (d: AssetDef) => ({ producer: 0, decomposer: 1, primary: 2, secondary: 3, tertiary: 4, abiotic: 5 }[roleOf(d)]);
  return [...picked.values()]
    .sort((a, b) => roleSort(a) - roleSort(b) || a.name.localeCompare(b.name))
    .map(toCardSlot);
}

/** Builds the initial active board species (either 2 foundational Producers or custom diorama counts). */
export function buildInitialBoard(
  tray: CardSlot[],
  chosenTotemIds: string[],
  seed: number,
  customSeedCounts?: Record<string, number>,
): Record<string, BoardSpecies> {
  const board: Record<string, BoardSpecies> = {};
  const rng = makeRng(seed ^ 0x9e3779b9);

  if (customSeedCounts && Object.keys(customSeedCounts).length > 0) {
    for (const [id, rawCount] of Object.entries(customSeedCounts)) {
      const def = getFoodFightDef(id);
      if (!def || !isPlayableOrganism(def)) continue;
      const role = roleOf(def);
      const cap = ROLE_TUNING[role].carryingCap;
      const pop = Math.max(2, Math.min(cap, Math.round(rawCount * 2)));
      board[id] = {
        id,
        name: def.name,
        emoji: def.emoji,
        role,
        level: role === 'decomposer' ? 0 : role === 'producer' ? 1 : role === 'primary' ? 2 : role === 'secondary' ? 3 : 4,
        pop,
        prevPop: pop,
        foodRatio: 0.85,
        threatRatio: 0,
        hasPredators: false,
        shieldTurns: 0,
        keystoneTurns: 0,
        mutualistActive: false,
      };
    }
    if (Object.keys(board).length > 0) return board;
  }

  // Standard arena: seed 2 foundational Producers (preferring ones that feed the players' chains), 0 totems active.
  const totemSet = new Set(chosenTotemIds);
  const producers = shuffleWith(
    tray.filter((c) => c.role === 'producer' && !totemSet.has(c.speciesId)),
    rng,
  );
  for (const prod of producers.slice(0, 2)) {
    board[prod.speciesId] = {
      id: prod.speciesId,
      name: prod.name,
      emoji: prod.emoji,
      role: 'producer',
      level: 1,
      pop: 10,
      prevPop: 10,
      foodRatio: 0.85,
      threatRatio: 0,
      hasPredators: false,
      shieldTurns: 0,
      keystoneTurns: 0,
      mutualistActive: false,
    };
  }
  return board;
}
