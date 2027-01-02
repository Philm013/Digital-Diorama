import type * as THREE from 'three';
import type { Made } from './models/wear.mjs';

/** Shape shared by every procedural asset module in models/. */
export interface ParamSpec {
  type: 'range' | 'choice' | 'toggle' | 'color' | 'text';
  default: unknown;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: (string | number)[];
  label?: string;
  affects?: string;
  describe?: string;
  group?: string;
}
/** what a model says about a part of it that moves */
export interface RigSpec {
  axis: string;
  /** degrees, or metres for a part that slides */
  range: [number, number];
  type?: string; mode?: string; speed?: number; phase?: number; describe?: string;
  slide?: boolean;
  /** what moves it, when that is not the model's own life (see motion/drivers.ts) */
  driver?: string; gain?: number; max?: number;
  /** what its numbers are, for a model with a setPose: metres for `slide` and `shutter`, how much larger for `scale`, degrees for the rest */
  motion?: string;
  /** what it is called, where its name does not say it */
  label?: string;
}
export interface AssetModule {
  createAsset: (p?: Record<string, unknown>) => THREE.Object3D;
  params?: Record<string, ParamSpec>;
  rig?: Record<string, RigSpec>;
  createClips?: (asset: THREE.Object3D) => THREE.AnimationClip[];
  /** what the pieces of its zones are made of, where that is its own (see models/wear.mjs) */
  MADE?: Made | ((params: Record<string, unknown>) => Made);
  /** moves the joints of a model built in parts: { door: 60 }; a walker on its way goes `ahead` and `turn`s, in shares of a whole step */
  setPose?: (asset: THREE.Object3D, pose: Record<string, number>, ahead?: number, turn?: number) => void;
  /** where its joints are as it is built with these settings, for those that are not at 0 */
  poseOf?: (params: Record<string, unknown>) => Record<string, number>;
  /** the joints it has with these settings; a module that says so takes `pose` among its params, and poses its parts before it joins them */
  jointsOf?: (params: Record<string, unknown>) => string[];
  getSchema?: (config: unknown) => Record<string, ParamSpec>;
  /** the settings that mean something together with these ones (a cactus has no fronds) */
  getRelevantParams?: (values: Record<string, unknown>) => Record<string, ParamSpec> | string[];
  getRig?: (config: unknown) => Record<string, { axis: string; range: [number, number] }>;
  info?: Record<string, string>;
  [k: string]: unknown;
}

/** A model module's path is its place in the models folder: 'water/lighthouse.mjs'. */
export const MODULE_PATHS = {
  mammal: 'rigs/mammal-rig.mjs',
  bird: 'rigs/bird-rig.mjs',
  herp: 'rigs/herp-rig.mjs',
  fish: 'rigs/fish-rig.mjs',
  bug: 'rigs/bug-rig.mjs',
  sea: 'rigs/sea-rig.mjs',
  wildform: 'wildform/wildform.mjs',
  plant: 'plants/worldflora.mjs',
  deciduous: 'plants/deciduous.mjs',
  rock: 'rocks/field-rock.mjs',
  water: (id: string) => `water/${id}.mjs`,
  beach: (id: string) => `beach/${id}.mjs`,
  aquarium: (id: string) => `aquarium/${id}.mjs`,
  flora: (id: 'trees' | 'herbs' | 'reef') => `flora/${id}.ts`,
  structure: (id: string) => `structures/${id}.mjs`,
  vehicle: (id: string) => `vehicles/${id}.mjs`,
  weather: (id: string) => `weather/${id}.mjs`,
  garden: (id: string) => `garden/${id}.mjs`,
  furniture: (id: string) => `furniture/${id}.mjs`,
  geology: (id: string) => `geology/${id}.mjs`,
  added: (id: string) => `added/${id}.mjs`,
} as const;

// The engine's own models in TypeScript are named one by one, because their file extension changes when they are
// compiled. Every other module is found by its path: a bundler makes one chunk of each file in models/, and a browser
// running the compiled engine imports the file it needs.
const OWN: Record<string, () => Promise<unknown>> = {
  'flora/trees.ts': () => import('./models/flora/trees.ts'),
  'flora/herbs.ts': () => import('./models/flora/herbs.ts'),
  'flora/reef.ts': () => import('./models/flora/reef.ts'),
};
const importModule = (path: string): Promise<unknown> => {
  const own = OWN[path];
  if (own) return own();
  const m = /^([\w-]+)\/([\w-]+)\.mjs$/.exec(path);
  if (!m) return Promise.reject(new Error('Unknown asset module: ' + path));
  const [, dir, name] = m;
  return import(`./models/${dir}/${name}.mjs`);
};

const cache = new Map<string, Promise<AssetModule>>();

export function loadModule(path: string): Promise<AssetModule> {
  let p = cache.get(path);
  if (!p) {
    p = importModule(path) as Promise<AssetModule>;
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}
/** Dev tools (Digital Diorama's animal workbench) swap in a freshly imported copy after its source is edited. */
export function replaceModule(path: string, mod: AssetModule) { cache.set(path, Promise.resolve(mod)); }
