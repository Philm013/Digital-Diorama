import type { TerrainGen } from './terrainGen';
export type Quality = 'low' | 'medium' | 'high';
export type FrameStyle = 'shoebox' | 'museum' | 'island' | 'open';
export type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Mode = 'explore' | 'build' | 'code';

export interface TerrainDoc {
  width: number;
  depth: number;
  nx: number;
  nz: number;
  /** base64 Int16 heights in centimetres */
  heights: string;
  /** base64 Uint8 ground-type index per vertex */
  paint: string;
  waterLevel: number | null;
  strata: string;
  seed: number;
  /** the recipe the land was generated from, so new land around it can carry on in kind */
  gen?: TerrainGen;
}

export type BaseDoc =
  | { kind: 'terrain'; terrain: TerrainDoc }
  | { kind: 'asset'; asset: string; params: Record<string, unknown> };

/** A student's changes to the painted backdrop; every field left out keeps the preset's own choice. */
export interface BackdropOptions {
  /** the preset that paints each band in place of the backdrop's own; 'none' leaves the band empty */
  far?: string;
  mid?: string;
  near?: string;
  /** a colour each band leans toward */
  tint?: { far?: string; mid?: string; near?: string };
  /** how tall the hills, mountains, cliffs and kelp stand (1 = as painted) */
  height?: number;
  /** 0..1 cloud cover */
  clouds?: number;
  /** the brushstroke seed: a new one repaints the same scene with different shapes */
  seed?: number;
  /** birds, fireflies, fish, aurora and heat haze moving over the painting */
  life?: boolean;
  /** far layers slide less than near ones as the camera turns, like a view through a window */
  depth?: boolean;
}

export interface EnvDoc {
  time: number;
  daySpeed: number;
  weather: Weather;
  fog: number;
  wind: number;
  season: Season;
  frame: FrameStyle;
  backdrop: string;
  backdropOpts?: BackdropOptions;
  grass: number;
  trueScale: boolean;
  labels: boolean;
  underwater: boolean;
}

export interface ActorDoc {
  id: string;
  asset: string;
  name: string;
  params: Record<string, unknown>;
  pos: [number, number, number];
  rotY: number;
  scale: number;
  /** height above the ground (flyers, swimmers) */
  lift: number;
  /** y follows the ground + lift; false when perched on another object */
  grounded: boolean;
  label?: { show: boolean; text?: string };
  note?: string;
  scripts?: unknown;
  ambient?: boolean;
  hidden?: boolean;
}

export interface DioramaDoc {
  format: 'digital-diorama';
  version: 1;
  id: string;
  title: string;
  author: string;
  description: string;
  biome: string;
  /** a student's own diorama (starter) or a finished example of a habitat (model) */
  kind?: 'starter' | 'model';
  created: number;
  updated: number;
  base: BaseDoc;
  env: EnvDoc;
  actors: ActorDoc[];
  worldScripts?: unknown;
  tour?: string[];
  /** game progress for this diorama: completed quests and one-off moments */
  progress?: { quests?: string[]; flags?: string[]; seasons?: string[]; /** ecosystem-badge conditions the diorama already met when it was created */ given?: string[] };
}

export const DEFAULT_ENV: EnvDoc = {
  time: 10.5,
  daySpeed: 0,
  weather: 'clear',
  fog: 0,
  wind: 0.35,
  season: 'summer',
  frame: 'shoebox',
  backdrop: 'meadow',
  grass: 1,
  trueScale: false,
  labels: true,
  underwater: false,
};

/* ---------- typed array <-> base64 ---------- */
export function bytesToB64(bytes: Uint8Array): string {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CH)));
  return btoa(s);
}
export function b64ToBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
