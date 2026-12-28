import type { Material, Object3D } from 'three';
export interface Photo {
  id: string; scale?: number; turn?: number; tint?: number; relief?: number; rough?: number;
  wrap?: 'box' | 'around' | 'uv'; axis?: 'x' | 'y' | 'z'; radius?: number;
}
export const LOOK: { value: number };
export function faced<M extends Material>(material: M, look?: { value: number }): M;
export function dress<M extends Material>(material: M, photo: Photo | null, options?: { look?: { value: number }; seed?: string }): M;
export function dressModel<O extends Object3D>(root: O, options?: { look?: { value: number }; seed?: string }): O;
