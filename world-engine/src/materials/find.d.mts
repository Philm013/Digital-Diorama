import type { PhotoMaterial } from './library.mjs';
export const NUMBER: Record<string, number>;
export const GROUPS: Record<string, string>;
export function materialById(id: string): PhotoMaterial | undefined;
export function unlike(number: number, colour: number | string): number;
export function hueApart(number: number, colour: number | string): number;
export function nearest(ids: string[], colour: number | string): string;
export function findMaterials(words?: string, options?: { group?: string; colour?: number | string; limit?: number }): PhotoMaterial[];
