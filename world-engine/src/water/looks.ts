import type { SeaState } from './Ocean.ts';
import type { SheetLook } from './Sheet.ts';

/**
 * What water looks like. Clear mountain water takes red from the light first, so it turns blue-green with depth; peat
 * stains water brown, silt and rock flour make it milky.
 */
export interface WaterLook {
  name: string; emoji: string;
  /** a metre of it takes this much of the red, green and blue from the light, and throws this much back (1/m) */
  absorb: [number, number, number]; scatter: [number, number, number];
  /** how clear it is, on the scale of the clarity control: 0 like soup, 1 like air */
  clarity: number;
  /** how strongly its waves gather the light on its bed */
  net: number;
  waves: 'inland' | 'reef' | 'sea';
  /** how much it foams along its banks, next to other water with such waves: swamps and ponds hardly do */
  lap?: number;
  /** the same water as a plain coloured surface: what a metre takes, and its colour */
  plain: { absorb: [number, number, number]; colour: string };
}
export const WATER_LOOKS = {
  clear: { name: 'Clear stream', emoji: '💧', absorb: [0.46, 0.095, 0.075], scatter: [0.006, 0.015, 0.013], clarity: 0.85, net: 1.3, waves: 'inland', plain: { absorb: [0.55, 0.16, 0.14], colour: '#1f6f78' } },
  lake: { name: 'Lake', emoji: '🏞️', absorb: [0.42, 0.082, 0.072], scatter: [0.006, 0.018, 0.0175], clarity: 0.75, net: 1.2, waves: 'inland', plain: { absorb: [0.8, 0.32, 0.3], colour: '#1c5a66' } },
  green: { name: 'Pond', emoji: '🪷', absorb: [0.6, 0.2, 0.62], scatter: [0.03, 0.06, 0.018], clarity: 0.5, net: 0.9, waves: 'inland', lap: 0.15, plain: { absorb: [1.15, 0.55, 0.95], colour: '#3c5a34' } },
  peat: { name: 'Peaty swamp', emoji: '🐊', absorb: [0.55, 1.05, 2.4], scatter: [0.02, 0.014, 0.006], clarity: 0.55, net: 0.8, waves: 'inland', lap: 0.15, plain: { absorb: [0.9, 1.35, 2.3], colour: '#3a2c17' } },
  silt: { name: 'Muddy river', emoji: '🟤', absorb: [0.42, 0.72, 1.6], scatter: [0.62, 0.46, 0.26], clarity: 0.25, net: 0.5, waves: 'inland', plain: { absorb: [1.0, 1.25, 1.9], colour: '#7a6341' } },
  glacier: { name: 'Glacier water', emoji: '🧊', absorb: [0.62, 0.14, 0.12], scatter: [0.16, 0.3, 0.31], clarity: 0.35, net: 0.7, waves: 'inland', plain: { absorb: [1.5, 0.6, 0.5], colour: '#6fb0b4' } },
  sea: { name: 'Sea', emoji: '🌊', absorb: [0.36, 0.062, 0.034], scatter: [0.005, 0.014, 0.017], clarity: 0.75, net: 1.1, waves: 'sea', plain: { absorb: [0.62, 0.2, 0.15], colour: '#12506b' } },
  lagoon: { name: 'Tropical lagoon', emoji: '🏝️', absorb: [0.24, 0.046, 0.034], scatter: [0.004, 0.015, 0.018], clarity: 0.9, net: 1.45, waves: 'reef', plain: { absorb: [0.42, 0.075, 0.055], colour: '#2aa8ad' } },
  deep: { name: 'Deep ocean', emoji: '🌌', absorb: [0.4, 0.105, 0.062], scatter: [0.0012, 0.0028, 0.0046], clarity: 0.8, net: 0, waves: 'sea', plain: { absorb: [0.7, 0.3, 0.2], colour: '#06182c' } },
} satisfies Record<string, WaterLook>;
export type WaterKind = keyof typeof WATER_LOOKS;

const BY_BIOME: Record<string, WaterKind> = {
  forest: 'lake', taiga: 'peat', grassland: 'lake', savanna: 'silt', rainforest: 'silt', desert: 'green', tundra: 'clear', wetland: 'peat', mountain: 'glacier', garden: 'green', shore: 'sea', headland: 'sea', reef: 'lagoon', kelp: 'sea', deep: 'deep',
};
export const waterFor = (biome?: string): WaterKind => BY_BIOME[biome ?? ''] ?? 'lake';
export const lookOf = (kind: string | undefined, biome: WaterKind): WaterLook => WATER_LOOKS[kind as WaterKind] ?? WATER_LOOKS[biome] ?? WATER_LOOKS.lake;

/** a look with the clarity control applied: murkier water throws back more light, and takes more of it */
export function cleared(look: WaterLook, clarity = look.clarity) {
  const m = Math.pow(2, (look.clarity - clarity) * 6.2), a = Math.pow(m, 0.3);
  return { absorb: [look.absorb[0] * a, look.absorb[1] * a, look.absorb[2] * Math.sqrt(m)] as const, scatter: look.scatter.map((v) => Math.min(v * m, 6)) as [number, number, number] };
}

/** a small box holds the model of a water: deeper ones than 4 m are filled with thinner water, so that their far end can be seen; `across`: how large the land is (m) */
export const thinned = (deepest: number, across: number) => (across > 130 ? 1 : Math.min(1, Math.max(0.4, 4 / deepest)));

/** a look as the plain coloured surface draws it in a land so deep and so large, with the clarity control applied (`see`: how far it is cleared for somebody at work on its bed) */
export function plainly(look: WaterLook, deepest: number, across: number, clarity = look.clarity, see = 0): WaterLook['plain'] {
  const by = thinned(deepest, across) ** 2 * Math.pow(2, (look.clarity - clarity) * 3.1) * (1 - 0.8 * see), [r, g, b] = look.plain.absorb;
  return { colour: look.plain.colour, absorb: [r * by, g * by, b * by] };
}

/** the waves a wind makes on each kind of water, how deep the water has to be for them to stand up in full (m), and what they do to its surface */
export const WAVES: Record<WaterLook['waves'], { sea: Omit<SeaState, 'wind' | 'dir'>; most: number; shoal: number; sheet: SheetLook }> = {
  inland: { sea: { fetch: 600, depth: 12, swell: 0.1, choppy: 0.55, gain: 0.85, lengths: [64, 16, 4] }, most: 12, shoal: 1.6, sheet: { foamBias: 0.2, foamGain: 1, shore: 0.3, crest: 0.05, reflect: 40, turbulence: 0 } },
  reef: { sea: { fetch: 6000, depth: 8, swell: 0.45, choppy: 0.85, gain: 0.7, lengths: [120, 24, 6] }, most: 12, shoal: 3, sheet: { foamBias: 0.45, foamGain: 1.6, shore: 0.5, crest: 0.35, reflect: 30, turbulence: 0 } },
  sea: { sea: { fetch: 40000, depth: 9, swell: 0.75, choppy: 0.9, gain: 0.55, lengths: [120, 24, 6] }, most: 14, shoal: 2.6, sheet: { foamBias: 0.45, foamGain: 1.5, shore: 0.45, crest: 0.6, reflect: 14, turbulence: 0.6 } },
};
