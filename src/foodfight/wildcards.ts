import { getFoodFightDef } from './deck';
import { ROLE_TUNING, type EnvPatch, type FoodFightState, type Ruleset, type TurnEvent } from './types';

/** A habitat shock; the weather it brings to the diorama travels on the event `apply` returns (`envPatch`). */
export interface WildcardDef {
  id: string;
  name: string;
  emoji: string;
  classic: boolean;
  biomes?: string[];
  summary: string;
  apply: (state: FoodFightState, seatId: string) => TurnEvent[];
}

const MARINE_BIOMES = new Set(['reef', 'kelp', 'shore', 'deep']);
const COLD_BIOMES = new Set(['taiga', 'tundra', 'mountain']);

/** what a shock is called where it strikes: on land, in the sunlit sea, or in the dark at the bottom of it */
function where<T>(state: FoodFightState, land: T, sea: T, deep: T): T {
  const { biomeId } = state.config;
  return biomeId === 'deep' ? deep : MARINE_BIOMES.has(biomeId) ? sea : land;
}

function adjustPop(state: FoodFightState, id: string, rawDelta: number): number {
  const sp = state.board[id];
  if (!sp) return 0;
  let delta = rawDelta;
  if (delta < 0 && sp.shieldTurns > 0) {
    delta = Math.ceil(delta * 0.5);
  }
  const slot = state.tray.find((c) => c.speciesId === id);
  const cap = slot?.carryingCap ?? ROLE_TUNING[sp.role].carryingCap;
  const next = Math.max(0, Math.min(cap, sp.pop + delta));
  const actual = next - sp.pop;
  sp.pop = next;
  return actual;
}

export const WILDCARDS: readonly WildcardDef[] = [
  {
    id: 'rain_upwelling',
    name: 'Seasonal Surge',
    emoji: '🌧️',
    classic: true,
    summary: 'Heavy rains (or nutrient upwelling) boost all active Producers by +35%.',
    apply: (state, seatId) => {
      const [emoji, title] = where(state, ['🌧️', 'Heavy Rains'], ['🌊', 'Deep Nutrient Upwelling'], ['🌋', 'A New Vent Opens']);
      let gained = 0;
      for (const sp of Object.values(state.board)) {
        if (sp.role === 'producer') {
          gained += adjustPop(state, sp.id, Math.max(2, Math.ceil(sp.pop * 0.35)));
        }
      }
      if (state.config.ruleset === 'expanded') {
        state.nutrientPool = Math.min(100, state.nutrientPool + 20);
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'rain_upwelling',
        delta: gained,
        message: `${emoji} ${title}! Producers surged (+${gained} total growth).`,
        envPatch: where<EnvPatch | undefined>(state, { weather: 'rain', wind: 0.45 }, { wind: 0.4 }, undefined),
      }];
    },
  },
  {
    id: 'drought_heatwave',
    name: 'Severe Drought',
    emoji: '☀️',
    classic: true,
    summary: 'Scorching drought (or marine heatwave) reduces Producers by 30% and stresses thirsty wildlife.',
    apply: (state, seatId) => {
      const [emoji, title, how] = where(state, ['☀️', 'Severe Drought', 'Heat stress'], ['☀️', 'Marine Heatwave', 'Heat stress'], ['🧊', 'A Vent Runs Cold', 'The loss of its warm, mineral-rich water']);
      let lost = 0;
      for (const sp of Object.values(state.board)) {
        if (sp.role === 'producer') {
          lost += Math.abs(adjustPop(state, sp.id, -Math.max(2, Math.ceil(sp.pop * 0.3))));
        } else if (sp.role === 'primary' && sp.pop >= 4) {
          lost += Math.abs(adjustPop(state, sp.id, -1));
        }
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'drought_heatwave',
        delta: -lost,
        message: `${emoji} ${title}! ${how} trimmed ${lost} population across the web.`,
        envPatch: where<EnvPatch | undefined>(state, { weather: 'clear', time: 14.5, fog: 0.05 }, { weather: 'clear', time: 14.5, fog: 0.05 }, undefined),
      }];
    },
  },
  {
    id: 'fire_redtide',
    name: 'Brushfire & Ash',
    emoji: '🔥',
    classic: true,
    summary: 'Brushfire (or harmful algal bloom) cuts Producers by 40%, leaving mineral ash that enriches soil nutrients.',
    apply: (state, seatId) => {
      const [emoji, title] = where(state, ['🔥', 'Brushfire'], ['🧪', 'Harmful Red Tide'], ['🌋', 'Sea-Floor Eruption']);
      let lost = 0;
      for (const sp of Object.values(state.board)) {
        if (sp.role === 'producer') {
          lost += Math.abs(adjustPop(state, sp.id, -Math.max(2, Math.ceil(sp.pop * 0.4))));
        }
      }
      state.nutrientPool = Math.min(100, state.nutrientPool + 38);
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'fire_redtide',
        delta: -lost,
        message: `${emoji} ${title}! Producers lost ${lost}, releasing rich nutrients for future regrowth.`,
        envPatch: where<EnvPatch>(state, { weather: 'fog', fog: 0.35, wind: 0.55 }, { weather: 'fog', fog: 0.35, wind: 0.55 }, { fog: 0.35 }),
      }];
    },
  },
  {
    id: 'grazer_swarm',
    name: 'Grazer Swarm',
    emoji: '🦗',
    classic: true,
    summary: 'A sudden swarm strips -4 population from every active Producer.',
    apply: (state, seatId) => {
      const [emoji, title] = where(state, ['🦗', 'Locust Swarm'], ['🟣', 'Urchin Grazing Surge'], ['🐌', 'Limpet Swarm']);
      let lost = 0;
      for (const sp of Object.values(state.board)) {
        if (sp.role === 'producer') {
          lost += Math.abs(adjustPop(state, sp.id, -4));
        }
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'grazer_swarm',
        delta: -lost,
        message: `${emoji} ${title}! Hungry swarms stripped ${lost} Producer biomass.`,
        envPatch: where<EnvPatch | undefined>(state, { wind: 0.7 }, { wind: 0.7 }, undefined),
      }];
    },
  },
  {
    id: 'pathogen_wave',
    name: 'Pathogen Wave',
    emoji: '🦠',
    classic: true,
    summary: 'Crowding spreads a virus through the largest consumer population (-40%).',
    apply: (state, seatId) => {
      const consumers = Object.values(state.board)
        .filter((s) => s.role !== 'producer' && s.role !== 'decomposer' && s.pop > 0)
        .sort((a, b) => b.pop - a.pop);
      if (!consumers.length) {
        return [{
          kind: 'wildcard',
          seatId,
          wildcardId: 'pathogen_wave',
          delta: 0,
          message: '🦠 Pathogen Wave passed harmlessly — no crowded animal herds on the board.',
        }];
      }
      const target = consumers[0];
      const delta = adjustPop(state, target.id, -Math.max(1, Math.ceil(target.pop * 0.4)));
      return [{
        kind: 'wildcard',
        seatId,
        speciesId: target.id,
        wildcardId: 'pathogen_wave',
        delta,
        message: `🦠 Pathogen Wave swept crowded ${target.name} (${delta} pop)!`,
      }];
    },
  },
  {
    id: 'human_pressure',
    name: 'Human Pressure',
    emoji: '🪤',
    classic: true,
    summary: 'Poaching or overfishing reduces large and top-predator animals by -2 population.',
    apply: (state, seatId) => {
      const title = where(state, 'Poacher Activity', 'Illegal Overfishing', 'Deep-Sea Trawling');
      let lost = 0;
      for (const sp of Object.values(state.board)) {
        const def = getFoodFightDef(sp.id);
        const big = (def?.mass ?? 0) >= 20 || sp.role === 'tertiary';
        if (sp.role !== 'producer' && sp.role !== 'decomposer' && big) {
          lost += Math.abs(adjustPop(state, sp.id, -2));
        }
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'human_pressure',
        delta: -lost,
        message: lost > 0
          ? `🪤 ${title}! Large wildlife & predators lost ${lost} population.`
          : `🛡️ ${title} spotted, but no unshielded large wildlife was harmed.`,
      }];
    },
  },
  // ---------------- Expanded Habitat-Signature Wild Cards ----------------
  {
    id: 'mycorrhizal_boom',
    name: 'Mycorrhizal Boom',
    emoji: '🍄',
    classic: false,
    biomes: ['forest', 'rainforest', 'garden', 'taiga', 'wetland', 'blank'],
    summary: 'Fungal networks supercharge soil nutrients (+45) and boost Decomposers & Producers.',
    apply: (state, seatId) => {
      state.nutrientPool = Math.min(100, state.nutrientPool + 45);
      let gained = 0;
      for (const sp of Object.values(state.board)) {
        if (sp.role === 'decomposer') gained += adjustPop(state, sp.id, 3);
        else if (sp.role === 'producer') gained += adjustPop(state, sp.id, 3);
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'mycorrhizal_boom',
        delta: gained,
        message: `🍄 Mycorrhizal Boom! Soil nutrients surged and flora/fungi gained +${gained}.`,
        envPatch: { weather: 'cloudy', fog: 0.18 },
      }];
    },
  },
  {
    id: 'canopy_storm',
    name: 'Thunderstorm Squall',
    emoji: '⛈️',
    classic: false,
    biomes: ['forest', 'rainforest', 'grassland', 'savanna', 'wetland', 'headland', 'garden', 'blank'],
    summary: 'Lightning storm waters Producers (+3) while grounding aerial predators (-1).',
    apply: (state, seatId) => {
      let gained = 0;
      for (const sp of Object.values(state.board)) {
        const def = getFoodFightDef(sp.id);
        if (sp.role === 'producer') gained += adjustPop(state, sp.id, 3);
        else if (def?.loco === 'fly' && sp.role !== 'primary') adjustPop(state, sp.id, -1);
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'canopy_storm',
        delta: gained,
        message: '⛈️ Thunderstorm Squall! Plants drank deeply (+3 each) while gale winds buffeted flyers.',
        envPatch: { weather: 'storm', wind: 0.85 },
      }];
    },
  },
  {
    id: 'sudden_blizzard',
    name: 'Sudden Blizzard',
    emoji: '❄️',
    classic: false,
    biomes: ['taiga', 'tundra', 'mountain', 'forest', 'blank'],
    summary: 'Heavy snow slows plants and cold-blooded animals while hardy mammals & birds hold strong.',
    apply: (state, seatId) => {
      let deltaSum = 0;
      for (const sp of Object.values(state.board)) {
        const def = getFoodFightDef(sp.id);
        const cls = def?.info.class ?? '';
        if (sp.role === 'producer') {
          deltaSum += adjustPop(state, sp.id, -2);
        } else if (cls === 'Reptilia' || cls === 'Amphibia' || cls === 'Insecta') {
          deltaSum += adjustPop(state, sp.id, -2);
        } else if ((cls === 'Mammalia' || cls === 'Aves') && COLD_BIOMES.has(state.config.biomeId)) {
          deltaSum += adjustPop(state, sp.id, 1);
        }
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'sudden_blizzard',
        delta: deltaSum,
        message: '❄️ Sudden Blizzard blanketed the habitat! Cold-adapted fauna endured while foliage frosted.',
        envPatch: { weather: 'snow', wind: 0.65 },
      }];
    },
  },
  {
    id: 'nightfall_hunt',
    name: 'Nightfall Ambush',
    emoji: '🌙',
    classic: false,
    biomes: ['savanna', 'desert', 'forest', 'rainforest', 'grassland', 'garden', 'mountain', 'blank'],
    summary: 'Dusk falls across the diorama — active Secondary & Top Predators gain +2 population.',
    apply: (state, seatId) => {
      let gained = 0;
      for (const sp of Object.values(state.board)) {
        if ((sp.role === 'secondary' || sp.role === 'tertiary') && sp.foodRatio >= 0.35) {
          gained += adjustPop(state, sp.id, 2);
        }
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'nightfall_hunt',
        delta: gained,
        message: `🌙 Nightfall Ambush! Well-fed predators thrived under starlight (+${gained}).`,
        envPatch: { time: 22.0, weather: 'clear' },
      }];
    },
  },
  {
    id: 'desert_superbloom',
    name: 'Oasis Superbloom',
    emoji: '🌸',
    classic: false,
    biomes: ['desert', 'savanna', 'grassland', 'mountain'],
    summary: 'Rare flash rains trigger an explosive superbloom (+5 to every active Producer)!',
    apply: (state, seatId) => {
      let gained = 0;
      for (const sp of Object.values(state.board)) {
        if (sp.role === 'producer' || sp.role === 'primary') {
          gained += adjustPop(state, sp.id, sp.role === 'producer' ? 5 : 1);
        }
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'desert_superbloom',
        delta: gained,
        message: `🌸 Oasis Superbloom! Rare rains burst across the land (+${gained} total growth).`,
        envPatch: { weather: 'rain', time: 10.5 },
      }];
    },
  },
  {
    id: 'conservation_sanctuary',
    name: 'Ranger Sanctuary',
    emoji: '🛡️',
    classic: false,
    summary: 'Rangers establish a protected reserve: all active species gain a 2-round shield and +1 population!',
    apply: (state, seatId) => {
      let gained = 0;
      for (const sp of Object.values(state.board)) {
        sp.shieldTurns = Math.max(sp.shieldTurns, 2);
        gained += adjustPop(state, sp.id, 1);
      }
      return [{
        kind: 'wildcard',
        seatId,
        wildcardId: 'conservation_sanctuary',
        delta: gained,
        message: `🛡️ Ranger Sanctuary! Every active species gained protection and +1 population.`,
        envPatch: { weather: 'clear', time: 11.0 },
      }];
    },
  },
];

export function eligibleWildcards(biomeId: string, ruleset: Ruleset): WildcardDef[] {
  return WILDCARDS.filter((w) => {
    if (ruleset === 'classic' && !w.classic) return false;
    if (w.biomes && !w.biomes.includes(biomeId)) return false;
    return true;
  });
}
