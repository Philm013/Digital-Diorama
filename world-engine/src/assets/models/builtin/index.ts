import type * as THREE from 'three';
import type { ParamSpec } from '../../modules.ts';
import type { Made } from '../wear.mjs';
import { FUNGI_BUILTINS } from './fungi.ts';
import { createSeal, SEAL_PARAMS, SEAL_RIG, createCetacean, CETACEAN_PARAMS, CETACEAN_RIG } from './marine.ts';

export type RigSpec = Record<string, { axis: string; range: [number, number]; type?: string; speed?: number; phase?: number }>;
export interface Builtin { createAsset: (p?: Record<string, unknown>) => THREE.Object3D; params: Record<string, ParamSpec>; rig?: RigSpec; MADE?: Made }

/** Procedural assets that live in this app (path `builtin:<key>`). */
export const BUILTINS: Record<string, Builtin> = {
  ...FUNGI_BUILTINS,
  seal: { createAsset: createSeal, params: SEAL_PARAMS, rig: SEAL_RIG as unknown as RigSpec },
  cetacean: { createAsset: createCetacean, params: CETACEAN_PARAMS, rig: CETACEAN_RIG as unknown as RigSpec },
};
