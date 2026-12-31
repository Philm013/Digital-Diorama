import type { Material, Mesh, MeshStandardMaterial, Vector3 } from 'three';
/** a part of a picture */
export interface Patch { mid: number; side: number; from: number; to: number }
export const LEAFY: Patch;
export const SHOOT: Patch;
export const SPRAYS: Patch[];
export const THIN_SHADE: string;
export function thin<M extends Material>(material: M): M;
export function leavesReady(): Promise<boolean>;
export function leavesOf(material: Material): { file: string; size: number; mean: [number, number, number] } | null;
export function inPhoto(kind: 'bough' | 'twig', colour: [number, number, number]): [number, number, number];
export function leafMaterial(kind: 'bough' | 'twig'): MeshStandardMaterial;
export function spray(random: () => number): { on: Patch; broad: number };
export class LeafCards {
  constructor(kind: 'bough' | 'twig', rows: number);
  rows: number;
  p: number[];
  c: number[];
  readonly triangles: number;
  add(path: Vector3[], o: { wide: number; up: Vector3; sag?: number; on?: Patch; normal: (p: Vector3, side: Vector3, q: number) => Vector3; color: (s: number) => [number, number, number] }): void;
  mesh(name: string): Mesh;
}
export function crownShade(g: { p: number[]; c: number[] }, from: number, center: Vector3, radius: number, height: number, amount?: number): void;
