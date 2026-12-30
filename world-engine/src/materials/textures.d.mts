import type { Object3D } from 'three';
/** Turns the photographs a model wears into ordinary textures, in place; resolves to the names of those that could not be fetched. */
export function asTextures(root: Object3D): Promise<string[]>;
