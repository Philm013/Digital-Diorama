import type { Material, Mesh, Object3D } from 'three';
import type { PhotoMaterial } from './library.mjs';
export interface Photo {
  id: string; scale?: number; turn?: number; tint?: number; relief?: number; rough?: number; own?: boolean; seed?: string;
  wrap?: 'box' | 'around' | 'uv'; axis?: 'x' | 'y' | 'z'; radius?: number;
}
export const LOOK: { value: number };
export function faced<M extends Material>(material: M, look?: { value: number }): M;
/** a row of `MATERIALS`, how its picture lies on a material, and how often it goes around a mesh */
export interface Worn {
  pieces?: undefined; number: number; m: PhotoMaterial; wrap: 'box' | 'around' | 'uv'; axis: 'x' | 'y' | 'z'; scale: number; turn: number;
  relief: number; tint: number; rough: number; own: boolean; radius?: number; seed: number; times: (mesh: Mesh) => number;
}
export function wornBy(material: Material): Worn | { pieces: true } | null;
export function shownColour(id: string, want: [number, number, number]): [number, number, number];
export function dress<M extends Material>(material: M, photo: Photo | null, options?: { look?: { value: number }; seed?: string }): M;
export function dressModel<O extends Object3D>(root: O, options?: { look?: { value: number }; seed?: string }): O;
