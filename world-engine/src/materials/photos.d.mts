import type { BufferGeometry, DataTexture, IUniform, Material, Object3D, WebGLRenderer } from 'three';
export type PhotoTier = 'high' | 'medium' | 'low';
export class Photos {
  renderer: WebGLRenderer; tier: PhotoTier; table: DataTexture; uniforms: Record<string, IUniform>; layerOf: Map<number, number>; capacity: number;
  /** the numbers of those on their way */
  coming: Set<number>;
  /** the numbers of those there is no room for, each with the one that stands in for it (0 for none) */
  standIns: Map<number, number>;
  want(numbers: Iterable<number>, small?: number, whole?: boolean): void;
  /** what a shader has to have built in that shows this material, in names to #define */
  built(number: number, relief?: number, still?: boolean): string;
  /** the same for one that shows several, or whichever come along (null), none of them piece by piece */
  builtForAll(numbers: Iterable<number> | null, relief?: number): string;
  whenReady(): Promise<void>;
  setTier(tier: PhotoTier): void;
  dispose(): void;
}
export function truthOf(material: { id: string; group: string }): number;
export function photosOf(renderer: WebGLRenderer): Photos;
/** has the shader of a material built for what it shows at the moment; returns how to ask for that, in names to #define (`off` while the look is off) */
export function building<Off extends string | null>(material: Material, look: { value: number }, off: Off, draw: (photos: Photos, geometry: BufferGeometry, object: Object3D, renderer: WebGLRenderer) => string): () => string | Off;
export function setPhotoDetail(tier: PhotoTier | 'ultra', renderer?: WebGLRenderer): void;
export function onPhotos(fn: (photos: Photos) => void): () => void;
