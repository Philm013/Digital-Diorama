import { buildFoodWeb, feedsOn, partnersOf, roleOf, type FoodWeb, type LinkKind } from '../assets/foodweb';
import {
  biomeHasWater,
  buildInitialBoard,
  generateTray14,
  getBiomeSpeciesPool,
  getFoodFightDef,
  getTotemCandidates,
} from './deck';
import {
  nextRand,
  ROLE_TUNING,
  SEAT_THEMES,
  type ActionPreview,
  type BoardSpecies,
  type BotSkill,
  type FoodFightConfig,
  type FoodFightState,
  type PlayerSeat,
  type PowerKind,
  type ScoreDeltaSummary,
  type SpeciesPopDelta,
  type TurnAction,
  type TurnEvent,
  type TurnLogEntry,
  type TurnResolution,
} from './types';
import { eligibleWildcards } from './wildcards';

const FEEDING_KINDS: LinkKind[] = ['eats', 'eggs', 'scavenges'];

export interface SeatSetupInput {
  name?: string;
  control: 'local' | 'remote' | 'ai';
  botSkill?: BotSkill;
  peerId?: string;
  clientSecret?: string;
  totemId?: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function cloneState(state: FoodFightState): FoodFightState {
  return {
    ...state,
    config: { ...state.config },
    seats: state.seats.map((s) => ({
      ...s,
      powersLeft: { ...s.powersLeft },
      lockedAction: s.lockedAction ? { ...s.lockedAction } : s.lockedAction,
    })),
    tray: state.tray.map((c) => ({ ...c })),
    board: Object.fromEntries(Object.entries(state.board).map(([k, v]) => [k, { ...v }])),
    scoreBreakdowns: Object.fromEntries(Object.entries(state.scoreBreakdowns).map(([k, v]) => [k, { ...v }])),
    lastEvents: state.lastEvents.map((e) => ({ ...e })),
    turnLog: (state.turnLog ?? []).map((t) => ({
      ...t,
      actionEvents: t.actionEvents.map((e) => ({ ...e })),
      chainEvents: t.chainEvents.map((e) => ({ ...e })),
      popDeltas: t.popDeltas.map((d) => ({ ...d })),
      scoreDeltas: t.scoreDeltas.map((d) => ({ ...d })),
    })),
    history: state.history.map((h) => ({
      round: h.round,
      scores: { ...h.scores },
      totemPops: { ...h.totemPops },
      totalBiomass: h.totalBiomass,
    })),
  };
}

/** Builds a FoodWeb over the currently active BoardSpecies. */
export function buildBoardWeb(board: Record<string, BoardSpecies>): FoodWeb {
  const items = Object.values(board)
    .filter((s) => s.pop > 0)
    .map((s) => {
      const def = getFoodFightDef(s.id);
      return def ? { id: s.id, def, name: s.name } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);

  return buildFoodWeb(items, { water: false });
}

/** Creates a fresh Food Fight lobby or active match state for any biome. */
export function createFoodFightState(
  config: FoodFightConfig,
  seatInputs: SeatSetupInput[],
  opts: { customSeedCounts?: Record<string, number>; hasWater?: boolean; startPlaying?: boolean } = {},
): FoodFightState {
  const hasWater = opts.hasWater ?? biomeHasWater(config.biomeId);
  const customAssetIds = opts.customSeedCounts ? Object.keys(opts.customSeedCounts) : undefined;
  const pool = getBiomeSpeciesPool(config.biomeId, { customAssetIds, hasWater });
  const candidates = getTotemCandidates(pool);

  const usedTotems = new Set<string>();
  const seats: PlayerSeat[] = seatInputs.slice(0, 4).map((inp, idx) => {
    const theme = SEAT_THEMES[idx] ?? SEAT_THEMES[0];
    let totemId = inp.totemId && candidates.some((c) => c.id === inp.totemId) ? inp.totemId : '';
    if (!totemId || usedTotems.has(totemId)) {
      const pick = candidates.find((c) => !usedTotems.has(c.id)) ?? candidates[idx % Math.max(1, candidates.length)];
      totemId = pick?.id ?? pool[0]?.id ?? 'mammal/deer';
    }
    usedTotems.add(totemId);
    const defaultPowers: Record<PowerKind, number> =
      config.ruleset === 'expanded' ? { adapt: 1, surge: 1, keystone: 1 } : { adapt: 0, surge: 0, keystone: 0 };

    return {
      id: theme.id,
      name: inp.name?.trim() || (inp.control === 'ai' ? `${capitalize(inp.botSkill ?? 'ranger')} Bot` : theme.defaultName),
      color: theme.color,
      edge: theme.edge,
      badge: theme.badge,
      control: inp.control,
      peerId: inp.peerId,
      clientSecret: inp.clientSecret,
      botSkill: inp.botSkill,
      totemId,
      score: 0,
      population: 0,
      peakPopulation: 0,
      wasIntroduced: false,
      wentExtinctOnce: false,
      powersLeft: defaultPowers,
      lockedAction: null,
      ready: inp.control !== 'remote',
      connected: true,
    };
  });

  const chosenTotems = seats.map((s) => s.totemId);
  const tray = generateTray14(pool, chosenTotems, config.ruleset, config.seed, config.fromCustomDiorama ? opts.customSeedCounts : undefined);
  const board = buildInitialBoard(tray, chosenTotems, config.seed, config.fromCustomDiorama ? opts.customSeedCounts : undefined);

  const state: FoodFightState = {
    config: { ...config },
    phase: opts.startPlaying ? 'playing' : 'lobby',
    round: 1,
    activeSeatIndex: 0,
    turnIndex: 0,
    rngState: (config.seed >>> 0) || 0x12345678,
    nutrientPool: config.ruleset === 'expanded' ? 25 : 0,
    hasWater,
    seats,
    tray,
    board,
    scoreBreakdowns: {},
    lastWildcardId: null,
    lastEvents: [],
    turnLog: [],
    history: [],
  };

  refreshWebMetricsAndScores(state);
  recordHistorySnapshot(state, 0);
  return state;
}

function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Rebuilds seats/tray/board when lobby settings or totem selections change before starting. */
export function startMatchFromLobby(lobby: FoodFightState, customSeedCounts?: Record<string, number>): FoodFightState {
  const next = cloneState(lobby);
  const pool = getBiomeSpeciesPool(next.config.biomeId, {
    customAssetIds: customSeedCounts ? Object.keys(customSeedCounts) : undefined,
    hasWater: next.hasWater,
  });
  const chosenTotems = next.seats.map((s) => s.totemId);
  next.tray = generateTray14(pool, chosenTotems, next.config.ruleset, next.config.seed, next.config.fromCustomDiorama ? customSeedCounts : undefined);
  next.board = buildInitialBoard(next.tray, chosenTotems, next.config.seed, next.config.fromCustomDiorama ? customSeedCounts : undefined);
  next.phase = 'playing';
  next.round = 1;
  next.activeSeatIndex = 0;
  next.turnIndex = 0;
  next.nutrientPool = next.config.ruleset === 'expanded' ? 25 : 0;
  next.lastWildcardId = null;
  next.lastEvents = [{
    kind: 'introduce',
    message: `🌱 Habitat seeded! Cultivate the food web and grow your Totem Animal over ${next.config.maxRounds} rounds.`,
  }];
  next.turnLog = [];
  next.history = [];
  for (const s of next.seats) {
    s.powersLeft = next.config.ruleset === 'expanded' ? { adapt: 1, surge: 1, keystone: 1 } : { adapt: 0, surge: 0, keystone: 0 };
    s.lockedAction = null;
    s.wasIntroduced = !!next.board[s.totemId];
    s.wentExtinctOnce = false;
    s.peakPopulation = next.board[s.totemId]?.pop ?? 0;
  }
  refreshWebMetricsAndScores(next);
  recordHistorySnapshot(next, 0);
  return next;
}

function applySinglePlayerAction(state: FoodFightState, seat: PlayerSeat, action: TurnAction, deterministicPreview = false): TurnEvent[] {
  const events: TurnEvent[] = [];

  if (action.kind === 'pass') {
    events.push({ kind: 'boost', seatId: seat.id, message: `${seat.name} observed the ecosystem.` });
    return events;
  }

  if (action.kind === 'power') {
    if (state.config.ruleset !== 'expanded' || seat.powersLeft[action.power] <= 0) {
      return [{ kind: 'boost', seatId: seat.id, message: `${seat.name} passed (no ${action.power} charge left).` }];
    }
    const target = state.board[action.targetSpeciesId];
    if (!target || target.pop <= 0) {
      return [{ kind: 'boost', seatId: seat.id, message: `${seat.name} tried to target an absent species.` }];
    }
    seat.powersLeft[action.power] -= 1;
    if (action.power === 'adapt') {
      target.shieldTurns = Math.max(target.shieldTurns, 2);
      target.pop = Math.min(capFor(state, target.id, target.role), target.pop + 1);
      events.push({
        kind: 'power',
        seatId: seat.id,
        speciesId: target.id,
        delta: 1,
        message: `🛡️ ${seat.name} adapted ${target.name}: -50% predation & Wild Card shield for 2 rounds (+1 pop)!`,
      });
    } else if (action.power === 'keystone') {
      target.keystoneOwner = seat.id;
      target.keystoneTurns = 3;
      target.pop = Math.min(capFor(state, target.id, target.role), target.pop + 1);
      events.push({
        kind: 'power',
        seatId: seat.id,
        speciesId: target.id,
        delta: 1,
        message: `🌟 ${seat.name} crowned ${target.name} a Keystone Species for 3 rounds!`,
      });
    }
    return events;
  }

  if (action.kind === 'wildcard') {
    const cards = eligibleWildcards(state.config.biomeId, state.config.ruleset);
    if (!cards.length) return events;
    let pickIdx = 0;
    if (deterministicPreview) {
      pickIdx = state.turnIndex % cards.length;
    } else {
      const [r, nextRng] = nextRand(state.rngState);
      state.rngState = nextRng;
      pickIdx = Math.floor(r * cards.length);
      // Avoid repeating the exact same Wild Card twice in a row when alternatives exist.
      if (cards.length > 1 && cards[pickIdx].id === state.lastWildcardId) {
        pickIdx = (pickIdx + 1) % cards.length;
      }
    }
    const chosen = cards[pickIdx];
    state.lastWildcardId = chosen.id;
    events.push(...chosen.apply(state, seat.id));
    return events;
  }

  // action.kind === 'card'
  const slot = state.tray.find((c) => c.speciesId === action.speciesId);
  const def = getFoodFightDef(action.speciesId);
  if (!slot || !def) return events;

  let mult = 1;
  if (action.surge && state.config.ruleset === 'expanded' && seat.powersLeft.surge > 0) {
    seat.powersLeft.surge -= 1;
    mult = 1.5;
  }

  const existing = state.board[slot.speciesId];
  if (!existing || existing.pop <= 0) {
    const intro = Math.min(slot.carryingCap, Math.ceil(slot.introducePop * mult));
    state.board[slot.speciesId] = {
      id: slot.speciesId,
      name: slot.name,
      emoji: slot.emoji,
      role: slot.role,
      level: slot.role === 'decomposer' ? 0 : slot.role === 'producer' ? 1 : slot.role === 'primary' ? 2 : slot.role === 'secondary' ? 3 : 4,
      pop: intro,
      prevPop: 0,
      foodRatio: slot.role === 'producer' ? 0.85 : 0.5,
      threatRatio: 0,
      hasPredators: false,
      shieldTurns: 0,
      keystoneTurns: 0,
      mutualistActive: false,
    };
    for (const s of state.seats) {
      if (s.totemId === slot.speciesId) s.wasIntroduced = true;
    }
    events.push({
      kind: 'introduce',
      seatId: seat.id,
      speciesId: slot.speciesId,
      delta: intro,
      message: `${slot.emoji} ${seat.name} introduced ${slot.name} (pop ${intro})${mult > 1 ? ' with ⚡ Migration Surge!' : '.'}`,
    });
  } else {
    const cap = slot.carryingCap;
    const gain = Math.ceil(slot.boostPop * mult);
    const nextPop = Math.min(cap, existing.pop + gain);
    const actual = nextPop - existing.pop;
    existing.pop = nextPop;
    events.push({
      kind: 'boost',
      seatId: seat.id,
      speciesId: slot.speciesId,
      delta: actual,
      message: `${slot.emoji} ${seat.name} boosted ${slot.name} (+${actual} → ${nextPop})${mult > 1 ? ' with ⚡ Surge!' : '.'}`,
    });
  }

  return events;
}

function capFor(state: FoodFightState, speciesId: string, role: BoardSpecies['role']): number {
  const slot = state.tray.find((c) => c.speciesId === speciesId);
  return slot?.carryingCap ?? ROLE_TUNING[role].carryingCap;
}

/** A shield or keystone timer after a tick that is `share` of a round (exactly zero once spent). */
function countDown(rounds: number, share: number): number {
  const left = rounds - share;
  return left > 1e-6 ? left : 0;
}

/**
 * Bottom-up Lotka-Volterra ecological tick.
 * `paceScale` normalizes alternating multi-seat sub-ticks so 2P, 3P, 4P, and Simultaneous feel equally paced.
 * `roundShare` is how much of a round the tick is (one seat's turn, or a whole simultaneous round): shields and
 * keystones last a number of rounds, whatever the turn mode and the number of seats.
 */
function stepEcosystem(state: FoodFightState, paceScale: number, roundShare: number): TurnEvent[] {
  const events: TurnEvent[] = [];

  const web = buildBoardWeb(state.board);
  const expanded = state.config.ruleset === 'expanded';

  // Sync dynamic trophic levels & mutualism flags.
  for (const sp of Object.values(state.board)) {
    const node = web.byId.get(sp.id);
    if (node) {
      sp.level = node.level;
    }
    if (expanded) {
      const partners = partnersOf(sp.id);
      const hasPartner = partners.some((p) => (state.board[p.other]?.pop ?? 0) > 0);
      if (hasPartner && !sp.mutualistActive) {
        events.push({
          kind: 'symbiosis',
          speciesId: sp.id,
          message: `🤝 Symbiosis active for ${sp.name}! Reduced predation & higher feeding efficiency.`,
        });
      }
      sp.mutualistActive = hasPartner;
    } else {
      sp.mutualistActive = false;
    }
  }

  // Compute food supply units per active node (including implicit 'src:aphids' scaled by land plants).
  const landPlantPop = Object.values(state.board)
    .filter((s) => s.role === 'producer' && !s.id.startsWith('ff:'))
    .reduce((sum, s) => sum + s.pop, 0);

  const supply = new Map<string, number>();
  for (const sp of Object.values(state.board)) {
    if (sp.pop <= 0) continue;
    const unitYield = sp.role === 'producer' ? 1.25 : sp.role === 'primary' ? 1.15 : sp.role === 'secondary' ? 1.05 : 0.9;
    supply.set(sp.id, sp.pop * unitYield);
  }
  if (web.byId.has('src:aphids')) {
    supply.set('src:aphids', Math.max(2, landPlantPop * 0.55));
  }

  // Compute appetite demands along every active feeding edge (from food -> consumer).
  const demandOnFood = new Map<string, number>();
  const consumerRequests = new Map<string, { foodId: string; ask: number }[]>();

  for (const sp of Object.values(state.board)) {
    if (sp.pop <= 0 || sp.role === 'producer' || sp.role === 'decomposer') continue;
    const incoming = web.food(sp.id).filter((e) => FEEDING_KINDS.includes(e.kind) && (supply.get(e.from) ?? 0) > 0);
    if (!incoming.length) {
      consumerRequests.set(sp.id, []);
      continue;
    }
    const unitNeed = sp.role === 'primary' ? 1.0 : sp.role === 'secondary' ? 0.9 : 0.8;
    const totalNeed = sp.pop * unitNeed;
    const weightSum = incoming.reduce((s, e) => s + (supply.get(e.from) ?? 1), 0) || 1;
    const reqs: { foodId: string; ask: number }[] = [];
    for (const e of incoming) {
      const w = (supply.get(e.from) ?? 1) / weightSum;
      const ask = totalNeed * w;
      reqs.push({ foodId: e.from, ask });
      demandOnFood.set(e.from, (demandOnFood.get(e.from) ?? 0) + ask);
    }
    consumerRequests.set(sp.id, reqs);
  }

  let deadBiomass = 0;
  const nextPops = new Map<string, number>();

  // 1. Update Producers.
  const nutrientMult = expanded ? 1 + 0.4 * (state.nutrientPool / 100) : 1;
  for (const sp of Object.values(state.board)) {
    if (sp.role !== 'producer' || sp.pop <= 0) continue;
    const cap = capFor(state, sp.id, sp.role);
    const demand = demandOnFood.get(sp.id) ?? 0;
    const eaters = web.eaters(sp.id).filter((e) => FEEDING_KINDS.includes(e.kind) && (state.board[e.to]?.pop ?? 0) > 0);
    sp.hasPredators = eaters.length > 0;
    sp.threatRatio = clamp(demand / Math.max(1, sp.pop * 1.4), 0, 1);

    const keystoneLinked = eaters.some((e) => (state.board[e.to]?.keystoneTurns ?? 0) > 0) || sp.keystoneTurns > 0;
    const keyMult = keystoneLinked ? 1.25 : 1;
    const shieldMult = sp.shieldTurns > 0 ? 0.5 : 1;

    const rawRegrowth = Math.max(0.8, (1 - sp.pop / (cap * 1.08)) * ROLE_TUNING.producer.reproRate * nutrientMult * keyMult);
    const grazingLoss = demand * 0.28 * shieldMult;
    const net = (rawRegrowth - grazingLoss) * paceScale;
    const delta = net >= 0 ? Math.ceil(net * 0.75) : Math.floor(net);
    const updated = clamp(sp.pop + delta, 0, cap);

    sp.foodRatio = clamp(0.55 * nutrientMult + 0.45 * (1 - sp.threatRatio * 0.65), 0.15, 1);
    if (updated < sp.pop) deadBiomass += sp.pop - updated;
    nextPops.set(sp.id, updated);
  }

  // 2. Update Consumers in bottom-up trophic order.
  const consumers = Object.values(state.board)
    .filter((s) => s.pop > 0 && s.role !== 'producer' && s.role !== 'decomposer')
    .sort((a, b) => a.level - b.level);

  for (const sp of consumers) {
    const cap = capFor(state, sp.id, sp.role);
    const reqs = consumerRequests.get(sp.id) ?? [];
    const unitNeed = sp.role === 'primary' ? 1.0 : sp.role === 'secondary' ? 0.9 : 0.8;
    const totalNeed = Math.max(0.5, sp.pop * unitNeed);

    let received = 0;
    for (const r of reqs) {
      const avail = supply.get(r.foodId) ?? 0;
      const totAsk = demandOnFood.get(r.foodId) ?? r.ask;
      const share = totAsk <= avail ? r.ask : avail * (r.ask / Math.max(0.01, totAsk));
      received += share;
    }
    const symFoodMult = sp.mutualistActive ? 1.15 : 1;
    sp.foodRatio = reqs.length === 0 ? 0 : clamp((received * symFoodMult) / totalNeed, 0, 1);

    const predators = web.eaters(sp.id).filter((e) => e.kind === 'eats' && (state.board[e.to]?.pop ?? 0) > 0);
    sp.hasPredators = predators.length > 0;
    const predDemand = demandOnFood.get(sp.id) ?? 0;
    sp.threatRatio = sp.hasPredators ? clamp(predDemand / Math.max(1, sp.pop * 1.25), 0, 1) : 0;

    const shieldMult = sp.shieldTurns > 0 ? 0.5 : 1;
    const symPredMult = sp.mutualistActive ? 0.7 : 1;
    const predLossRaw = sp.hasPredators ? predDemand * 0.3 * shieldMult * symPredMult * paceScale : 0;
    const predLoss = predLossRaw > 0.35 ? Math.min(Math.ceil(sp.pop * 0.45), Math.round(predLossRaw)) : 0;

    let updated = sp.pop;
    if (reqs.length === 0 || sp.foodRatio <= 0.02) {
      const starveLoss = Math.max(1, Math.ceil(sp.pop * 0.5 * paceScale));
      updated = Math.max(0, sp.pop - starveLoss - predLoss);
      events.push({
        kind: 'starve',
        speciesId: sp.id,
        delta: updated - sp.pop,
        message: `⚠️ ${sp.name} has nothing to eat and is starving (${updated - sp.pop})!`,
      });
    } else {
      const tuning = ROLE_TUNING[sp.role];
      const keystoneLinked = web.food(sp.id).some((e) => (state.board[e.from]?.keystoneTurns ?? 0) > 0) || sp.keystoneTurns > 0;
      const reproMult = keystoneLinked ? 1.2 : 1;
      let growth = 0;
      if (sp.foodRatio >= 0.62 && sp.pop < cap) {
        growth = Math.max(1, Math.round((sp.foodRatio - 0.48) * tuning.reproRate * reproMult * paceScale));
      } else if (sp.foodRatio < 0.34) {
        growth = -1;
      }
      updated = clamp(sp.pop + growth - predLoss, 0, cap);

      if (predLoss > 0 && predators.length > 0) {
        const hunter = state.board[predators[0].to];
        if (hunter) {
          events.push({
            kind: 'eat',
            speciesId: hunter.id,
            preyId: sp.id,
            delta: -predLoss,
            message: `🍽️ ${hunter.name} hunted ${sp.name} (-${predLoss}).`,
          });
        }
      } else if (updated - sp.pop >= 2) {
        events.push({
          kind: 'boom',
          speciesId: sp.id,
          delta: updated - sp.pop,
          message: `✨ Thriving ${sp.name} grew to ${updated}!`,
        });
      }
    }

    if (updated < sp.pop) deadBiomass += sp.pop - updated;
    nextPops.set(sp.id, updated);
  }

  // 3. Update Decomposers & Nutrient Pool (Expanded ruleset).
  const totalLiving = Object.values(state.board).reduce((s, x) => s + x.pop, 0);
  if (expanded) {
    state.nutrientPool = clamp(Math.round(state.nutrientPool * 0.86 + deadBiomass * 3.5), 0, 100);
    for (const sp of Object.values(state.board)) {
      if (sp.role !== 'decomposer' || sp.pop <= 0) continue;
      const cap = capFor(state, sp.id, sp.role);
      const detritusFeed = deadBiomass + totalLiving * 0.12;
      sp.foodRatio = clamp(detritusFeed / Math.max(2, sp.pop * 1.1), 0.25, 1);
      sp.hasPredators = false;
      sp.threatRatio = 0;
      const growth = sp.foodRatio >= 0.6 && sp.pop < cap ? 1 : 0;
      const updated = clamp(sp.pop + growth, 1, cap);
      nextPops.set(sp.id, updated);
      const recycled = Math.round(updated * 3.2 * paceScale);
      state.nutrientPool = clamp(state.nutrientPool + recycled, 0, 100);
      if (deadBiomass >= 2) {
        events.push({
          kind: 'recycle',
          speciesId: sp.id,
          delta: recycled,
          message: `♻️ ${sp.name} recycled remains into +${recycled} soil nutrients.`,
        });
      }
    }
  }

  // Commit populations, decrement buff timers, and clean up any 0-pop extinctions (including from Wild Cards).
  for (const [id, nextPop] of nextPops) {
    const sp = state.board[id];
    if (!sp) continue;
    sp.pop = nextPop;
    if (sp.shieldTurns > 0) sp.shieldTurns = countDown(sp.shieldTurns, roundShare);
    if (sp.keystoneTurns > 0) {
      sp.keystoneTurns = countDown(sp.keystoneTurns, roundShare);
      if (sp.keystoneTurns <= 0) sp.keystoneOwner = undefined;
    }
  }
  for (const id of Object.keys(state.board)) {
    const sp = state.board[id];
    if (sp && sp.pop <= 0) {
      delete state.board[id];
      for (const seat of state.seats) {
        if (seat.totemId === id && seat.wasIntroduced) {
          seat.wentExtinctOnce = true;
        }
      }
      events.push({
        kind: 'extinct',
        speciesId: id,
        message: `💀 ${sp.name} went extinct in this habitat! (It can be re-introduced once food returns.)`,
      });
    }
  }

  refreshWebMetricsAndScores(state);
  return events;
}

/** Refreshes dynamic web gauges and calculates every seat's ScoreBreakdown. */
export function refreshWebMetricsAndScores(state: FoodFightState): void {
  const web = buildBoardWeb(state.board);

  for (const sp of Object.values(state.board)) {
    const node = web.byId.get(sp.id);
    if (node) {
      sp.level = node.level;
    }
    const eaters = web.eaters(sp.id).filter((e) => FEEDING_KINDS.includes(e.kind) && (state.board[e.to]?.pop ?? 0) > 0);
    sp.hasPredators = eaters.length > 0;
    if (!sp.hasPredators) sp.threatRatio = 0;
  }

  for (const seat of state.seats) {
    const totemDef = getFoodFightDef(seat.totemId);
    const totemRole = totemDef ? roleOf(totemDef) : 'primary';
    const tierPts = ROLE_TUNING[totemRole].tierPoints;
    const onBoard = state.board[seat.totemId];
    const pop = onBoard?.pop ?? 0;
    seat.population = pop;
    if (pop > seat.peakPopulation) seat.peakPopulation = pop;

    const totemPoints = pop * tierPts;

    // Food-chain support bonus: +1 for each thriving direct food source of the totem, plus chain-depth bonus when fed.
    let preySupportBonus = 0;
    if (pop > 0 && totemDef) {
      const directFoods = Object.values(state.board).filter((b) => {
        if (b.pop <= 0 || b.id === seat.totemId) return false;
        const bDef = getFoodFightDef(b.id);
        return bDef ? !!feedsOn(totemDef, bDef) && b.foodRatio >= 0.45 : false;
      });
      const chainDepthBonus = directFoods.length > 0 ? (totemRole === 'tertiary' ? 2 : totemRole === 'secondary' ? 1 : 0) : 0;
      preySupportBonus = Math.min(6, directFoods.length + chainDepthBonus);
    }

    // Keystone bonus (Expanded ruleset): +2 per active feeding edge attached to any species marked by this seat.
    let keystoneBonus = 0;
    if (state.config.ruleset === 'expanded') {
      for (const sp of Object.values(state.board)) {
        if (sp.keystoneOwner === seat.id && sp.keystoneTurns > 0) {
          const links = web.food(sp.id).length + web.eaters(sp.id).length;
          keystoneBonus += Math.min(6, Math.max(2, links * 2));
        }
      }
    }

    const total = totemPoints + preySupportBonus + keystoneBonus;
    seat.score = total;
    state.scoreBreakdowns[seat.id] = { totemPoints, preySupportBonus, keystoneBonus, total };
  }
}

function recordHistorySnapshot(state: FoodFightState, round: number): void {
  const scores: Record<string, number> = {};
  const totemPops: Record<string, number> = {};
  for (const s of state.seats) {
    scores[s.id] = s.score;
    totemPops[s.id] = s.population;
  }
  const totalBiomass = Object.values(state.board).reduce((sum, sp) => sum + sp.pop, 0);
  state.history.push({ round, scores, totemPops, totalBiomass });
}

/**
 * Authoritative turn resolver for both Alternating (single active seat) and Simultaneous (all seats locked).
 */
export function resolveTurn(
  current: FoodFightState,
  actionsBySeat: Record<string, TurnAction>,
  opts: { deterministicPreview?: boolean } = {},
): TurnResolution {
  const state = cloneState(current);
  if (state.phase !== 'playing') return { state, events: [] };

  const beforePops = new Map<string, number>();
  for (const sp of Object.values(current.board)) {
    beforePops.set(sp.id, sp.pop);
  }

  const events: TurnEvent[] = [];
  const actionEvents: TurnEvent[] = [];
  const chainEvents: TurnEvent[] = [];
  const turnIndexBefore = state.turnIndex;
  const roundBefore = state.round;

  if (state.config.turnMode === 'alternating') {
    const seat = state.seats[state.activeSeatIndex] ?? state.seats[0];
    const act = actionsBySeat[seat.id] ?? { kind: 'pass' };
    actionEvents.push(...applySinglePlayerAction(state, seat, act, opts.deterministicPreview));

    const pace = clamp(2 / Math.max(2, state.seats.length), 0.5, 1);
    chainEvents.push(...stepEcosystem(state, pace, 1 / Math.max(1, state.seats.length)));
    events.push(...actionEvents, ...chainEvents);

    state.turnIndex += 1;
    const nextSeat = state.activeSeatIndex + 1;
    if (nextSeat >= state.seats.length) {
      recordHistorySnapshot(state, state.round);
      if (state.round >= state.config.maxRounds) {
        state.phase = 'finished';
      } else {
        state.round += 1;
        state.activeSeatIndex = 0;
      }
    } else {
      state.activeSeatIndex = nextSeat;
    }
  } else {
    // Simultaneous Secret Pick: powers first -> cards in rotating seat order -> wildcards -> 1 full ecosystem tick.
    const seatCount = state.seats.length;
    const orderedSeats = state.seats.map((_, idx) => state.seats[(idx + (state.round - 1)) % seatCount]);

    for (const s of orderedSeats) {
      const a = actionsBySeat[s.id];
      if (a?.kind === 'power') actionEvents.push(...applySinglePlayerAction(state, s, a, opts.deterministicPreview));
    }
    for (const s of orderedSeats) {
      const a = actionsBySeat[s.id];
      if (a?.kind === 'card') actionEvents.push(...applySinglePlayerAction(state, s, a, opts.deterministicPreview));
    }
    for (const s of orderedSeats) {
      const a = actionsBySeat[s.id];
      if (a?.kind === 'wildcard' || a?.kind === 'pass') actionEvents.push(...applySinglePlayerAction(state, s, a, opts.deterministicPreview));
    }
    for (const s of state.seats) {
      s.lockedAction = null;
    }

    chainEvents.push(...stepEcosystem(state, 1, 1));
    events.push(...actionEvents, ...chainEvents);
    state.turnIndex += 1;
    recordHistorySnapshot(state, state.round);
    if (state.round >= state.config.maxRounds) {
      state.phase = 'finished';
    } else {
      state.round += 1;
    }
  }

  for (const sp of Object.values(state.board)) {
    sp.prevPop = beforePops.get(sp.id) ?? 0;
  }

  state.lastEvents = events;
  if (!opts.deterministicPreview) {
    state.turnLog = [
      ...state.turnLog,
      buildTurnLogEntry(current, state, turnIndexBefore + 1, roundBefore, actionEvents, chainEvents),
    ].slice(-TURN_LOG_LIMIT);
  }
  return { state, events };
}

const TURN_LOG_LIMIT = 40;

/** Summarizes one resolved turn into a replayable Turn Log entry (pop & score deltas before → after). */
function buildTurnLogEntry(
  before: FoodFightState,
  after: FoodFightState,
  turnIndex: number,
  round: number,
  actionEvents: TurnEvent[],
  chainEvents: TurnEvent[],
): TurnLogEntry {
  const ids = new Set([...Object.keys(before.board), ...Object.keys(after.board)]);
  const popDeltas: SpeciesPopDelta[] = [];
  for (const id of ids) {
    const from = before.board[id]?.pop ?? 0;
    const to = after.board[id]?.pop ?? 0;
    if (from === to) continue;
    const ref = after.board[id] ?? before.board[id];
    popDeltas.push({ id, name: ref?.name ?? id, emoji: ref?.emoji ?? '🐾', from, to });
  }
  popDeltas.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));

  const scoreDeltas: ScoreDeltaSummary[] = after.seats.map((s, idx) => {
    const prev = before.seats.find((p) => p.id === s.id);
    return {
      seatId: s.id,
      name: s.name,
      badgeEmoji: (SEAT_THEMES.find((t) => t.id === s.id) ?? SEAT_THEMES[idx] ?? SEAT_THEMES[0]).badgeEmoji,
      color: s.color,
      from: prev?.score ?? 0,
      to: s.score,
    };
  });

  return {
    turnIndex,
    round,
    turnMode: after.config.turnMode,
    actionEvents: actionEvents.map((e) => ({ ...e })),
    chainEvents: chainEvents.map((e) => ({ ...e })),
    popDeltas,
    scoreDeltas,
  };
}

/** Returns direct predator and prey species IDs within the 14-card tray + active board for hover highlighting. */
export function getRelatedTrophicIds(state: FoodFightState, speciesId: string): { predatorIds: string[]; preyIds: string[] } {
  const target = getFoodFightDef(speciesId);
  if (!target) return { predatorIds: [], preyIds: [] };

  const allIds = new Set<string>([...state.tray.map((c) => c.speciesId), ...Object.keys(state.board)]);
  const predatorIds: string[] = [];
  const preyIds: string[] = [];

  for (const otherId of allIds) {
    if (otherId === speciesId) continue;
    const other = getFoodFightDef(otherId);
    if (!other) continue;
    const eatsOther = feedsOn(target, other);
    if (eatsOther && FEEDING_KINDS.includes(eatsOther.kind)) preyIds.push(otherId);
    const eatenByOther = feedsOn(other, target);
    if (eatenByOther && FEEDING_KINDS.includes(eatenByOther.kind)) predatorIds.push(otherId);
  }
  return { predatorIds, preyIds };
}

/** Fast (<1ms) non-mutating What-If preview for UI card/power hover & AI evaluation. */
export function previewAction(state: FoodFightState, seatId: string, action: TurnAction): ActionPreview {
  const seat = state.seats.find((s) => s.id === seatId) ?? state.seats[0];
  const beforeScore = seat?.score ?? 0;

  // Build synthetic action map (in Simultaneous mode, assume other seats pass so preview isolates this action).
  const actionsBySeat: Record<string, TurnAction> = {};
  if (state.config.turnMode === 'simultaneous') {
    for (const s of state.seats) {
      actionsBySeat[s.id] = s.id === seat.id ? action : { kind: 'pass' };
    }
  } else {
    // Temporarily align activeSeatIndex to `seat` so preview works even while planning ahead.
    actionsBySeat[seat.id] = action;
  }

  const temp = cloneState(state);
  temp.activeSeatIndex = Math.max(0, temp.seats.findIndex((s) => s.id === seat.id));
  const { state: after } = resolveTurn(temp, actionsBySeat, { deterministicPreview: true });
  const afterSeat = after.seats.find((s) => s.id === seat.id)!;
  const scoreDelta = afterSeat.score - beforeScore;

  const allIds = new Set([...Object.keys(state.board), ...Object.keys(after.board)]);
  const speciesDeltas: ActionPreview['speciesDeltas'] = [];
  for (const id of allIds) {
    const from = state.board[id]?.pop ?? 0;
    const to = after.board[id]?.pop ?? 0;
    if (from !== to) {
      const def = getFoodFightDef(id);
      speciesDeltas.push({ id, name: def?.name ?? id, emoji: def?.emoji ?? '🐾', from, to });
    }
  }
  speciesDeltas.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));

  if (action.kind === 'wildcard') {
    const pool = eligibleWildcards(state.config.biomeId, state.config.ruleset);
    return {
      action,
      headline: '🎲 Play Wild Card (Random Habitat Shock)',
      detail: `Draws 1 of ${pool.length} events (${pool.slice(0, 4).map((w) => w.name).join(', ')}…)`,
      scoreDelta: 0,
      speciesDeltas: [],
      predatorIds: [],
      preyIds: [],
    };
  }

  if (action.kind === 'power') {
    const target = state.board[action.targetSpeciesId];
    const rel = getRelatedTrophicIds(state, action.targetSpeciesId);
    return {
      action,
      headline: action.power === 'adapt' ? `🛡️ Adapt ${target?.name ?? ''}` : `🌟 Keystone ${target?.name ?? ''}`,
      detail: action.power === 'adapt' ? 'Halves predation & Wild Card losses for 2 rounds (+1 pop).' : 'Grants +2 bonus score per active food link for 3 rounds.',
      scoreDelta,
      speciesDeltas,
      ...rel,
    };
  }

  if (action.kind === 'card') {
    const slot = state.tray.find((c) => c.speciesId === action.speciesId);
    const onBoard = state.board[action.speciesId];
    const afterBoard = after.board[action.speciesId];
    const rel = getRelatedTrophicIds(state, action.speciesId);
    const activePreyCount = rel.preyIds.filter((id) => (state.board[id]?.pop ?? 0) > 0).length;
    const starves = slot && slot.role !== 'producer' && slot.role !== 'decomposer' && activePreyCount === 0;

    return {
      action,
      headline: onBoard
        ? `${slot?.emoji ?? ''} Boost ${slot?.name ?? ''} (${onBoard.pop} → ${afterBoard?.pop ?? 0})`
        : `${slot?.emoji ?? ''} Introduce ${slot?.name ?? ''} (→ ${afterBoard?.pop ?? 0})`,
      detail: `${slot?.dietSummary ?? ''}${scoreDelta !== 0 ? ` · ${scoreDelta > 0 ? '+' : ''}${scoreDelta} pts` : ''}`,
      warning: starves ? `No food for ${slot.name} on the board yet — it will starve immediately!` : undefined,
      scoreDelta,
      speciesDeltas,
      ...rel,
    };
  }

  return {
    action,
    headline: 'Observe Habitat',
    detail: 'Pass this turn without playing a card.',
    scoreDelta,
    speciesDeltas,
    predatorIds: [],
    preyIds: [],
  };
}

/** Returns seats sorted from 1st place to last place (tie-breaking by totem population, then peak population). */
export function rankSeats(state: FoodFightState): PlayerSeat[] {
  return [...state.seats].sort(
    (a, b) => b.score - a.score || b.population - a.population || b.peakPopulation - a.peakPopulation,
  );
}
