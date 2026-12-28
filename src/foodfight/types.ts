import type { Role } from 'world-engine/assets/foodweb';
import type { Season, Weather } from '../engine/types';

export type Ruleset = 'classic' | 'expanded';
export type TurnMode = 'alternating' | 'simultaneous';
export type BotSkill = 'sprout' | 'ranger' | 'apex';
export type ViewMode = 'hybrid' | 'cinema3d' | 'board2d';
export type TurnPace = 'step' | 'normal' | 'fast';
export type PowerKind = 'adapt' | 'surge' | 'keystone';
export type SeatBadge = 'crown' | 'paw' | 'leaf' | 'wave';

export interface SeatTheme {
  id: string;
  defaultName: string;
  color: string;
  edge: string;
  badge: SeatBadge;
  badgeEmoji: string;
}

export const SEAT_THEMES: readonly SeatTheme[] = [
  { id: 'p1', defaultName: 'Player 1', color: '#b45309', edge: '#78350f', badge: 'crown', badgeEmoji: '👑' },
  { id: 'p2', defaultName: 'Player 2', color: '#2563eb', edge: '#1e40af', badge: 'paw', badgeEmoji: '🐾' },
  { id: 'p3', defaultName: 'Player 3', color: '#15803d', edge: '#14532d', badge: 'leaf', badgeEmoji: '🌿' },
  { id: 'p4', defaultName: 'Player 4', color: '#9333ea', edge: '#6b21a8', badge: 'wave', badgeEmoji: '🌊' },
];

export interface RoleTuning {
  introducePop: number;
  boostPop: number;
  carryingCap: number;
  tierPoints: number;
  reproRate: number;
  /** support points a totem of this role scores for having thriving food on the board (a longer chain is harder to hold) */
  chainBonus: number;
}

export const ROLE_TUNING: Record<Role, RoleTuning> = {
  producer: { introducePop: 8, boostPop: 5, carryingCap: 20, tierPoints: 1, reproRate: 3.2, chainBonus: 0 },
  decomposer: { introducePop: 5, boostPop: 3, carryingCap: 12, tierPoints: 2, reproRate: 2.2, chainBonus: 0 },
  primary: { introducePop: 5, boostPop: 3, carryingCap: 14, tierPoints: 2, reproRate: 2.45, chainBonus: 0 },
  secondary: { introducePop: 3, boostPop: 2, carryingCap: 9, tierPoints: 3, reproRate: 1.7, chainBonus: 2 },
  tertiary: { introducePop: 2, boostPop: 2, carryingCap: 7, tierPoints: 4, reproRate: 1.3, chainBonus: 0 },
  abiotic: { introducePop: 0, boostPop: 0, carryingCap: 0, tierPoints: 0, reproRate: 0, chainBonus: 0 },
};

export interface FoodFightConfig {
  biomeId: string;
  ruleset: Ruleset;
  turnMode: TurnMode;
  maxRounds: number;
  turnTimerSec: number | null;
  fromCustomDiorama: boolean;
  seed: number;
}

export interface PlayerSeat {
  id: string;
  name: string;
  color: string;
  edge: string;
  badge: SeatBadge;
  control: 'local' | 'remote' | 'ai';
  peerId?: string;
  clientSecret?: string;
  botSkill?: BotSkill;
  totemId: string;
  score: number;
  population: number;
  peakPopulation: number;
  wasIntroduced: boolean;
  wentExtinctOnce: boolean;
  powersLeft: Record<PowerKind, number>;
  lockedAction?: TurnAction | null;
  ready: boolean;
  connected: boolean;
}

export interface CardSlot {
  speciesId: string;
  name: string;
  emoji: string;
  role: Role;
  tierPoints: number;
  introducePop: number;
  boostPop: number;
  carryingCap: number;
  dietSummary: string;
}

export interface BoardSpecies {
  id: string;
  name: string;
  emoji: string;
  role: Role;
  level: number;
  pop: number;
  prevPop: number;
  foodRatio: number;
  threatRatio: number;
  hasPredators: boolean;
  shieldTurns: number;
  keystoneOwner?: string;
  keystoneTurns: number;
  mutualistActive: boolean;
}

export type TurnAction =
  | { kind: 'card'; speciesId: string; surge?: boolean }
  | { kind: 'wildcard' }
  | { kind: 'power'; power: 'adapt' | 'keystone'; targetSpeciesId: string }
  | { kind: 'pass' };

export type EnvPatch = Partial<{
  weather: Weather;
  season: Season;
  time: number;
  wind: number;
  fog: number;
}>;

export interface TurnEvent {
  kind: 'introduce' | 'boost' | 'wildcard' | 'power' | 'eat' | 'starve' | 'extinct' | 'boom' | 'symbiosis' | 'recycle';
  seatId?: string;
  speciesId?: string;
  preyId?: string;
  wildcardId?: string;
  power?: 'adapt' | 'keystone';
  delta?: number;
  message: string;
  envPatch?: EnvPatch;
}

export interface ScoreBreakdown {
  totemPoints: number;
  preySupportBonus: number;
  keystoneBonus: number;
  total: number;
}

export interface RoundSnapshot {
  round: number;
  scores: Record<string, number>;
  totemPops: Record<string, number>;
  totalBiomass: number;
}

export interface SpeciesPopDelta {
  id: string;
  name: string;
  emoji: string;
  from: number;
  to: number;
}

export interface ScoreDeltaSummary {
  seatId: string;
  name: string;
  badgeEmoji: string;
  color: string;
  from: number;
  to: number;
}

/**
 * A replayable record of one resolved turn, split into what players did (`actionEvents`, one per
 * acting seat) and how the food web reacted afterwards (`chainEvents`). Drives the step-by-step
 * Turn Recap and the Turn Log.
 */
export interface TurnLogEntry {
  turnIndex: number;
  round: number;
  turnMode: TurnMode;
  actionEvents: TurnEvent[];
  chainEvents: TurnEvent[];
  popDeltas: SpeciesPopDelta[];
  scoreDeltas: ScoreDeltaSummary[];
}

export interface FoodFightState {
  config: FoodFightConfig;
  phase: 'lobby' | 'playing' | 'finished';
  round: number;
  activeSeatIndex: number;
  turnIndex: number;
  rngState: number;
  nutrientPool: number;
  hasWater: boolean;
  seats: PlayerSeat[];
  tray: CardSlot[];
  board: Record<string, BoardSpecies>;
  scoreBreakdowns: Record<string, ScoreBreakdown>;
  lastWildcardId: string | null;
  lastEvents: TurnEvent[];
  turnLog: TurnLogEntry[];
  history: RoundSnapshot[];
}

export interface TurnResolution {
  state: FoodFightState;
  events: TurnEvent[];
}

/** What a move would do if every other seat passed: the mover's score change and every population change. */
export interface ActionPreview {
  action: TurnAction;
  warning?: string;
  scoreDelta: number;
  speciesDeltas: SpeciesPopDelta[];
}

/** Pure functional 32-bit PRNG step returning [0..1 float, nextState]. */
export function nextRand(state: number): [number, number] {
  const next = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const val = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [val, next >>> 0];
}

/** Stateful PRNG closure for shuffling and deck generation from a 32-bit seed. */
export function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    const [v, n] = nextRand(s);
    s = n;
    return v;
  };
}
