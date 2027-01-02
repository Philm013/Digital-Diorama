import type { Object3D } from 'three';
export type Made = Record<string, string | [material: string, scale: number] | null>;
export function wear<O extends Object3D>(root: O, zones: Record<string, number | string>, own?: Made): O;
