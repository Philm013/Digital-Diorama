import { feedsOn } from '../assets/foodweb';
import { getFoodFightDef } from './deck';
import { cloneState, getRelatedTrophicIds, resolveTurn } from './engine';
import { makeRng, type BotSkill, type FoodFightState, type TurnAction } from './types';

/** Enumerates all legal strategic actions for `seatId` in `state`. */
export function enumerateLegalActions(state: FoodFightState, seatId: string): TurnAction[] {
  const seat = state.seats.find((s) => s.id === seatId);
  if (!seat) return [{ kind: 'pass' }];

  const actions: TurnAction[] = state.tray.map((c) => ({ kind: 'card', speciesId: c.speciesId }));
  actions.push({ kind: 'wildcard' });

  if (state.config.ruleset === 'expanded') {
    if (seat.powersLeft.surge > 0) {
      for (const c of state.tray) {
        actions.push({ kind: 'card', speciesId: c.speciesId, surge: true });
      }
    }
    if (seat.powersLeft.adapt > 0) {
      for (const sp of Object.values(state.board)) {
        if (sp.pop > 0 && sp.shieldTurns <= 0) {
          actions.push({ kind: 'power', power: 'adapt', targetSpeciesId: sp.id });
        }
      }
    }
    if (seat.powersLeft.keystone > 0) {
      for (const sp of Object.values(state.board)) {
        if (sp.pop > 0 && !sp.keystoneOwner && sp.id !== seat.totemId) {
          actions.push({ kind: 'power', power: 'keystone', targetSpeciesId: sp.id });
        }
      }
    }
  }

  return actions;
}

/** Evaluates a board position from `seatId`'s ecological & competitive perspective. */
function evaluatePosition(state: FoodFightState, seatId: string, endgameAware = false): number {
  const me = state.seats.find((s) => s.id === seatId);
  if (!me) return 0;

  const rivals = state.seats.filter((s) => s.id !== seatId);
  const maxRivalScore = rivals.length ? Math.max(...rivals.map((r) => r.score)) : 0;

  const roundsLeft = Math.max(0, state.config.maxRounds - state.round);
  if (endgameAware && (state.phase === 'finished' || roundsLeft === 0)) {
    return (me.score - maxRivalScore) * 12 + me.population * 0.5;
  }

  const futureWeight = endgameAware ? Math.min(1, roundsLeft / 3) : 1;
  let val = me.score * 3.2 - maxRivalScore * (endgameAware ? 2.6 : 1.7);

  // Reward building and sustaining a sturdy food pyramid under `me.totemId`.
  const totemOnBoard = state.board[me.totemId];
  const { preyIds, predatorIds } = getRelatedTrophicIds(state, me.totemId);
  const activePreyBiomass = preyIds.reduce((s, id) => s + (state.board[id]?.pop ?? 0), 0);
  const activePredBiomass = predatorIds.reduce((s, id) => s + (state.board[id]?.pop ?? 0), 0);

  val += Math.min(18, activePreyBiomass * 1.15) * futureWeight;
  val -= activePredBiomass * 1.45 * futureWeight;

  // Also reward second-order food (the producers feeding our prey).
  let foundationBiomass = 0;
  for (const preyId of preyIds) {
    const sub = getRelatedTrophicIds(state, preyId);
    for (const subId of sub.preyIds) {
      foundationBiomass += state.board[subId]?.pop ?? 0;
    }
  }
  val += Math.min(10, foundationBiomass * 0.35) * futureWeight;

  if (totemOnBoard) {
    val += totemOnBoard.foodRatio * 8 * futureWeight;
    val -= totemOnBoard.threatRatio * 6 * futureWeight;
    if (totemOnBoard.shieldTurns > 0) val += 3.5 * futureWeight;
  }

  const powersRemaining = me.powersLeft.adapt + me.powersLeft.surge + me.powersLeft.keystone;
  if (roundsLeft >= 2) {
    val += powersRemaining * 1.5;
  }

  return val;
}

function simulateStepForEval(state: FoodFightState, seatId: string, action: TurnAction): FoodFightState {
  const sim = cloneState(state);
  const idx = sim.seats.findIndex((s) => s.id === seatId);
  if (idx >= 0) sim.activeSeatIndex = idx;

  const map: Record<string, TurnAction> = {};
  if (sim.config.turnMode === 'simultaneous') {
    for (const s of sim.seats) {
      map[s.id] = s.id === seatId ? action : { kind: 'pass' };
    }
  } else {
    map[seatId] = action;
  }
  return resolveTurn(sim, map, { deterministicPreview: true }).state;
}

/** Selects an ecological move for an AI seat (`sprout`, `ranger`, or `apex`). */
export function chooseBotAction(state: FoodFightState, seatId: string, skill: BotSkill = 'ranger'): TurnAction {
  const rng = makeRng((state.rngState ^ (state.turnIndex * 2654435761)) >>> 0);
  const seat = state.seats.find((s) => s.id === seatId);
  if (!seat) return { kind: 'pass' };

  const legal = enumerateLegalActions(state, seatId);
  if (!legal.length) return { kind: 'pass' };

  // 1. SPROUT (Easy): Friendly learner bot — builds basic food links with occasional eager mistakes.
  if (skill === 'sprout') {
    const cardMoves = legal.filter((a): a is Extract<TurnAction, { kind: 'card' }> => a.kind === 'card' && !a.surge);
    const { preyIds } = getRelatedTrophicIds(state, seat.totemId);
    const activePrey = preyIds.filter((id) => (state.board[id]?.pop ?? 0) >= 3);

    if (activePrey.length > 0 && rng() < 0.55) {
      return { kind: 'card', speciesId: seat.totemId };
    }
    // Find a prey or producer card in tray.
    const helpful = cardMoves.filter((m) => {
      const def = getFoodFightDef(m.speciesId);
      if (!def) return false;
      if (def.category === 'plants') return true;
      return preyIds.includes(m.speciesId);
    });
    if (helpful.length > 0 && rng() < 0.72) {
      return helpful[Math.floor(rng() * helpful.length)];
    }
    return cardMoves[Math.floor(rng() * cardMoves.length)] ?? legal[0];
  }

  // Score every 1-ply candidate (avoid spamming Wild Card blindly unless trailing badly).
  const myScore = seat.score;
  const maxRival = Math.max(0, ...state.seats.filter((s) => s.id !== seatId).map((s) => s.score));

  const scored1Ply = legal.map((act) => {
    if (act.kind === 'wildcard') {
      const desperation = maxRival - myScore >= 8 ? 3.5 : -6.0;
      return { act, val: evaluatePosition(state, seatId) + desperation + rng() * 1.5 };
    }
    const next = simulateStepForEval(state, seatId, act);
    return { act, next, val: evaluatePosition(next, seatId) };
  });

  scored1Ply.sort((a, b) => b.val - a.val);

  // 2. RANGER (Medium): Solid 1-ply ecological planner focused primarily on its own chain, with natural variety.
  if (skill === 'ranger') {
    const rangerPool = scored1Ply.filter((c) => !(c.act.kind === 'card' && c.act.surge) && c.act.kind !== 'power');
    const list = rangerPool.length ? rangerPool : scored1Ply;
    const top = list.slice(0, 3).filter((x) => list[0].val - x.val < 4.5);
    return top[Math.floor(rng() * top.length)].act;
  }

  // 3. APEX (Hard): Endgame-aware 2-ply minimax lookahead simulating rival counter-play & full power usage!
  const scoredApex = legal
    .filter((a) => a.kind !== 'wildcard' || maxRival - myScore >= 10)
    .map((act) => {
      if (act.kind === 'wildcard') {
        return { act, next: null as FoodFightState | null, val: evaluatePosition(state, seatId, true) + 2 };
      }
      const next = simulateStepForEval(state, seatId, act);
      return { act, next, val: evaluatePosition(next, seatId, true) };
    })
    .sort((a, b) => b.val - a.val);

  const finalists = scoredApex.slice(0, 7);
  const rivals = state.seats.filter((s) => s.id !== seatId);
  const leadRival = [...rivals].sort((a, b) => b.score - a.score)[0];

  if (!leadRival || !finalists.length) return finalists[0]?.act ?? scored1Ply[0].act;

  let bestAct = finalists[0].act;
  let best2PlyVal = -Infinity;

  for (const cand of finalists) {
    if (!cand.next || cand.next.phase === 'finished') {
      if (cand.val > best2PlyVal) {
        best2PlyVal = cand.val;
        bestAct = cand.act;
      }
      continue;
    }

    const rivalLegal = enumerateLegalActions(cand.next, leadRival.id).filter((a) => a.kind !== 'wildcard');
    const myTotemDef = getFoodFightDef(seat.totemId);
    const rivalPriority = rivalLegal.filter((a) => {
      if (a.kind !== 'card') return true;
      if (a.speciesId === leadRival.totemId) return true;
      const d = getFoodFightDef(a.speciesId);
      if (d && myTotemDef && feedsOn(d, myTotemDef)?.kind === 'eats') return true;
      return getRelatedTrophicIds(cand.next!, leadRival.totemId).preyIds.includes(a.speciesId);
    });
    const sampleRival = (rivalPriority.length ? rivalPriority : rivalLegal).slice(0, 6);

    // Pick the single strongest move from the rival's own perspective, then score the resulting state for us.
    let bestRivalVal = -Infinity;
    let stateAfterBestRival = cand.next;
    for (const rAct of sampleRival) {
      const afterRival = simulateStepForEval(cand.next, leadRival.id, rAct);
      const rVal = evaluatePosition(afterRival, leadRival.id, true);
      if (rVal > bestRivalVal) {
        bestRivalVal = rVal;
        stateAfterBestRival = afterRival;
      }
    }

    const myValAfterRival = evaluatePosition(stateAfterBestRival, seatId, true);
    const blended = cand.val * 0.4 + myValAfterRival * 0.6;
    if (blended > best2PlyVal) {
      best2PlyVal = blended;
      bestAct = cand.act;
    }
  }

  return bestAct;
}
