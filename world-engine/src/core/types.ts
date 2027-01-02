import type { TerrainGen } from '../land/terrainGen.ts';
import type { PlantsDoc } from '../region/types.ts';
import type { Forecast } from '../sky/forecast.ts';
import type { WaterKind } from '../water/looks.ts';
export type Quality = 'low' | 'medium' | 'high';
export type FrameStyle = 'shoebox' | 'museum' | 'island' | 'open';
export type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export interface TerrainDoc {
  width: number;
  depth: number;
  nx: number;
  nz: number;
  /** base64 Int16 heights in centimetres */
  heights: string;
  /** base64 Uint8 ground-type index per vertex */
  paint: string;
  /** the materials that are kinds of ground here beside those that every land knows, each with a colour for maps (see land/ownGround.ts) */
  own?: [material: string, colour: string][];
  waterLevel: number | null;
  /** water levels per vertex (see packLevels), for rivers and lakes at several heights */
  levels?: string;
  strata: string;
  seed: number;
  /** the recipe the land was generated from, so new land around it can carry on in kind */
  gen?: TerrainGen;
}

export type BaseDoc =
  | { kind: 'terrain'; terrain: TerrainDoc; /** woods, meadows and rocks drawn by the thousand */ plants?: PlantsDoc; /** the ways its trains and cars go on */ ways?: WayDoc[] }
  | { kind: 'asset'; asset: string; params: Record<string, unknown> };

/** Changes to the painted backdrop; every field left out keeps the preset's own choice. */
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
  /** weather that changes through the day; while there is one, `weather` follows it */
  forecast?: Forecast;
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
  /** 'real': the ground, the rocks, the buildings, the furniture, the plants and the animals wear the materials of the library; left out, they are drawn in plain colours */
  look?: 'real';
  /** the look of the water (left out: the habitat's own), its waves (0 calm, 1 as the wind makes them), how clear it is (0..1; left out: as this water is) and how fast its rivers run (0 still, 1 lively) */
  water?: WaterKind;
  waves?: number;
  clarity?: number;
  flow?: number;
  /** how far heat has bleached the corals: 0 (left out) in full colour … 1 white */
  bleach?: number;
}

/** A road or a railway whose cars and trains go along it by themselves (motion/traffic.ts). */
export interface WayDoc {
  kind: 'road' | 'rail';
  /** points about a metre apart: x, z, and its height where it does not lie on the ground (rails, bridges, level crossings) */
  path: [x: number, z: number, y?: number][];
  width: number;
  /** people drive on the left there */
  left?: boolean;
  /** its trains go through without a stop */
  passes?: boolean;
}

/** A thing placed in a world: which asset, with which settings, and where. */
export interface ItemDoc {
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
  /** the id of the item it stands or hangs on, which takes it along when it is moved */
  on?: string;
  /** it goes about by itself while the world is alive: an animal does unless this is false; a car on a road and a train on its rails go along them if it is true */
  ambient?: boolean;
  hidden?: boolean;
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
/** a water level is kept to 2 mm: in whole centimetres a gently falling stream would be a flight of steps, each a rush of current */
const LEVEL_STEPS = 500;
/** the water levels of a land, one per vertex, as base64 Int16; at `none` or under it there is no water */
export function packLevels(levels: Float32Array, none: number): string {
  const q = Int16Array.from(levels, (l) => (l <= none ? -32768 : Math.max(-32767, Math.min(32767, Math.round(l * LEVEL_STEPS)))));
  return bytesToB64(new Uint8Array(q.buffer));
}
/** the levels of a land with `n` vertices again, `dry` where there is no water */
export function unpackLevels(b64: string, n: number, dry: number): Float32Array {
  const b = b64ToBytes(b64), q = new Int16Array(b.buffer, b.byteOffset, Math.floor(b.byteLength / 2)), out = new Float32Array(n).fill(dry);
  for (let k = 0; k < n && k < q.length; k++) if (q[k] !== -32768) out[k] = q[k] / LEVEL_STEPS;
  return out;
}
