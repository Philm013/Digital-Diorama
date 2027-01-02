import type { Order, PhotoMaterial } from './library.mjs';
/** What can be set on a generated material, in words, with the values it has by itself. */
export interface MaterialSettings {
  family: string; seed: number; colors: { label: string; value: string }[];
  params: { key: string; label: string; min: number; max: number; step: number; value: number }[];
  weather: Record<string, number>; adjust: { key: string; min: number; max: number; value: number }[];
}
type Info = Pick<PhotoMaterial, 'size' | 'mean' | 'rough' | 'metal' | 'deep' | 'open' | 'look'> & { holds: string; shift: Record<string, unknown> };
export function settingsFor(slug: string): Promise<MaterialSettings>;
export function cardOf(slug: string, order?: Order | null, options?: { N?: number; turn?: boolean }): Promise<{ picture: Blob; info: Info }>;
export function filesOf(slug: string, order: Order | null, N: 256 | 512 | 1024, turn?: boolean): Promise<{ colour: Blob; maps: Blob; info: Info }>;
