import type { BufferGeometry, Material, Mesh, Object3D } from 'three';
import type { Order, PhotoMaterial } from './library.mjs';
export interface Photo {
  id: string; make?: Order; scale?: number; turn?: number; tint?: number; relief?: number; rough?: number; glow?: number; where?: number; own?: boolean; still?: boolean; seed?: string;
  wrap?: 'box' | 'around' | 'uv'; axis?: 'x' | 'y' | 'z'; radius?: number;
}
export const LOOK: { value: number };
export function faced<M extends Material>(material: M, look?: { value: number }): M;
export function joinWorn(whole: BufferGeometry, parts: BufferGeometry[]): void;
/** a row of the library (as it was ordered), how its picture lies on a material, and how often it goes around a mesh */
export interface Worn {
  pieces?: undefined; number: number; m: PhotoMaterial; wrap: 'box' | 'around' | 'uv'; axis: 'x' | 'y' | 'z'; scale: number; turn: number;
  relief: number; tint: number; rough: number; glow: number; where: number; own: boolean; still: boolean; radius?: number; seed: number; times: (mesh: Mesh) => number;
}
export function wornBy(material: Material): Worn | { pieces: true } | null;
export function shownColour(id: string, want: [number, number, number]): [number, number, number];
export function dress<M extends Material>(material: M, photo: Photo | null, options?: { look?: { value: number }; seed?: string }): M;
export function dressModel<O extends Object3D>(root: O, options?: { look?: { value: number }; seed?: string }): O;
