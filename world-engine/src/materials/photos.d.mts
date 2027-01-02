import type { DataTexture, IUniform, WebGLRenderer } from 'three';
export type PhotoTier = 'high' | 'medium' | 'low';
export class Photos {
  renderer: WebGLRenderer; tier: PhotoTier; table: DataTexture; uniforms: Record<string, IUniform>; layerOf: Map<number, number>; capacity: number;
  /** the numbers of those on their way */
  coming: Set<number>;
  /** the numbers of those there is no room for, each with the one that stands in for it (0 for none) */
  standIns: Map<number, number>;
  want(numbers: Iterable<number>, small?: number, whole?: boolean): void;
  whenReady(): Promise<void>;
  setTier(tier: PhotoTier): void;
  dispose(): void;
}
export function truthOf(material: { id: string; group: string }): number;
export function photosOf(renderer: WebGLRenderer): Photos;
export function setPhotoDetail(tier: PhotoTier | 'ultra', renderer?: WebGLRenderer): void;
export function onPhotos(fn: (photos: Photos) => void): () => void;
