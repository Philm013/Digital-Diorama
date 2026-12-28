/**
 * What water looks like: how much of the red, green and blue a metre of it takes from the light, and the colour it
 * scatters back. Clear mountain water takes red first, so it turns blue-green with depth; peat stains water brown, silt
 * and rock flour make it milky.
 */
export interface WaterLook { name: string; emoji: string; absorb: [number, number, number]; scatter: string }
export const WATER_LOOKS = {
  clear: { name: 'Clear stream', emoji: '💧', absorb: [0.55, 0.16, 0.14], scatter: '#1f6f78' },
  lake: { name: 'Lake', emoji: '🏞️', absorb: [0.8, 0.32, 0.3], scatter: '#1c5a66' },
  green: { name: 'Pond', emoji: '🪷', absorb: [1.15, 0.55, 0.95], scatter: '#3c5a34' },
  peat: { name: 'Peaty swamp', emoji: '🐊', absorb: [0.9, 1.35, 2.3], scatter: '#3a2c17' },
  silt: { name: 'Muddy river', emoji: '🟤', absorb: [1.0, 1.25, 1.9], scatter: '#7a6341' },
  glacier: { name: 'Glacier water', emoji: '🧊', absorb: [1.5, 0.6, 0.5], scatter: '#6fb0b4' },
  sea: { name: 'Sea', emoji: '🌊', absorb: [0.62, 0.2, 0.15], scatter: '#12506b' },
  lagoon: { name: 'Tropical lagoon', emoji: '🏝️', absorb: [0.42, 0.075, 0.055], scatter: '#2aa8ad' },
} satisfies Record<string, WaterLook>;
export type WaterKind = keyof typeof WATER_LOOKS;

const BY_BIOME: Record<string, WaterKind> = {
  forest: 'lake', taiga: 'peat', grassland: 'lake', savanna: 'silt', rainforest: 'silt', desert: 'green', tundra: 'clear', wetland: 'peat', mountain: 'glacier', garden: 'green', shore: 'lagoon', reef: 'sea',
};
export const waterFor = (biome?: string): WaterKind => BY_BIOME[biome ?? ''] ?? 'lake';
