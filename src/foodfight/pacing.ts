import type { TurnEvent, TurnLogEntry, TurnPace } from './types';

/**
 * Turn pacing shared by the on-screen Turn Recap and the 3D stage, so both play a resolved turn as
 * the same ordered sequence of "beats" on the same clock:
 *
 *   1. one `action` beat per player move (a card, power, or Wild Card),
 *   2. up to MAX_CHAIN_BEATS `chain` beats for the food web's most important reactions,
 *   3. one closing `score` beat showing who gained or lost points.
 */
export type RecapBeat =
  | { kind: 'action'; event: TurnEvent }
  | { kind: 'chain'; event: TurnEvent }
  | { kind: 'score' };

export const MAX_CHAIN_BEATS = 4;

/** Milliseconds per beat. `step` waits for the player to tap Next, so its value is only the 3D stagger. */
export const PACE_BEAT_MS: Record<TurnPace, number> = {
  step: 1100,
  normal: 1850,
  fast: 700,
};

/** Action beats hold longer than chain beats so the played card registers before the web reacts. */
export const ACTION_BEAT_FACTOR = 1.45;

export const PACE_LABELS: Record<TurnPace, { label: string; emoji: string; hint: string }> = {
  step: { label: 'Step', emoji: '🐢', hint: 'Pause after every step until you tap Next' },
  normal: { label: 'Normal', emoji: '▶️', hint: 'Play each step at a readable pace' },
  fast: { label: 'Fast', emoji: '⏩', hint: 'Quick recap for experienced players' },
};

const PACE_STORAGE_KEY = 'dd-ff-pace';

export function loadPace(): TurnPace {
  try {
    const v = localStorage.getItem(PACE_STORAGE_KEY);
    if (v === 'step' || v === 'normal' || v === 'fast') return v;
  } catch { /* storage unavailable */ }
  return 'normal';
}

export function savePace(p: TurnPace): void {
  try {
    localStorage.setItem(PACE_STORAGE_KEY, p);
  } catch { /* storage unavailable */ }
}

/** How dramatic each ecological reaction is, for choosing which chain events earn their own beat. */
const CHAIN_PRIORITY: Record<TurnEvent['kind'], number> = {
  extinct: 6,
  eat: 5,
  starve: 4,
  boom: 3,
  symbiosis: 2,
  recycle: 1,
  introduce: 0,
  boost: 0,
  wildcard: 0,
  power: 0,
};

/** Picks the chain events worth narrating, highest drama first but kept in their original order. */
export function pickChainEvents(chain: TurnEvent[], limit = MAX_CHAIN_BEATS): TurnEvent[] {
  const ranked = chain
    .map((e, idx) => ({ e, idx, p: CHAIN_PRIORITY[e.kind] ?? 0 }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p || Math.abs(b.e.delta ?? 0) - Math.abs(a.e.delta ?? 0) || a.idx - b.idx)
    .slice(0, limit);
  return ranked.sort((a, b) => a.idx - b.idx).map((x) => x.e);
}

export function buildRecapBeats(entry: TurnLogEntry): RecapBeat[] {
  const beats: RecapBeat[] = entry.actionEvents.map((event) => ({ kind: 'action', event }));
  for (const event of pickChainEvents(entry.chainEvents)) {
    beats.push({ kind: 'chain', event });
  }
  beats.push({ kind: 'score' });
  return beats;
}

export function beatDurationMs(beat: RecapBeat, pace: TurnPace): number {
  const base = PACE_BEAT_MS[pace];
  return beat.kind === 'action' ? Math.round(base * ACTION_BEAT_FACTOR) : base;
}

/** Start offset (ms) of every beat, used to stagger the matching 3D animations. */
export function beatOffsetsMs(beats: RecapBeat[], pace: TurnPace): number[] {
  const offsets: number[] = [];
  let t = 0;
  for (const b of beats) {
    offsets.push(t);
    t += beatDurationMs(b, pace);
  }
  return offsets;
}
