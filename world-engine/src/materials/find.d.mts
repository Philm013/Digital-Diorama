import type { PhotoMaterial } from './library.mjs';
export const GROUPS: Record<string, string>;
/** one of each kind (its id), whose picture shows what the kind is */
export const SAMPLES: Record<string, string>;
export function materialById(id: string): PhotoMaterial | undefined;
export function unlike(number: number, colour: number | string): number;
export function hueApart(number: number, colour: number | string): number;
export function nearest(ids: string[], colour: number | string): string;
export function findMaterials(words?: string, options?: { group?: string; colour?: number | string; limit?: number }): PhotoMaterial[];
