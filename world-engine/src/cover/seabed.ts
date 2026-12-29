import * as THREE from 'three';
import type { Quality } from '../core/types.ts';
import { applyBleach, applySurge } from '../core/sea.ts';
import { SMALL_SEA } from '../assets/models/flora/small-sea.ts';
import { Geo, mulberry } from '../assets/models/proc/kit.ts';

/**
 * What grows and lies on the floor of the sea by itself, by the kind of ground: seagrass, seaweeds, small corals, broken
 * coral, shells and mussels. Each comes in a few forms, drawn by the hundred; their vertices carry only light and dark,
 * the colour is each one's own.
 */
export const SEA_KINDS = ['seagrass', 'algae', 'corals', 'rubble', 'shells', 'mussels'] as const;
export type SeaKind = typeof SEA_KINDS[number];

interface Rule {
  /** how high over the water's level it is still found (below 0: only so deep under it), and how steep its ground may be */
  above: number; steep: number;
  /** it lies on dry beaches too, where there is no water at all */
  dry?: boolean;
  /** how far it leans with the ground (0 stands upright … 1 lies on it) */
  lean: number;
  /** how patchy it grows (0 evenly … 1 in drifts) */
  drift: number;
  /** its size varies from … to */
  size: [number, number];
  colours: string[];
  shadow?: boolean;
}
export const SEA_RULES: Record<SeaKind, Rule> = {
  seagrass: { above: -0.12, steep: 0.9, lean: 0.15, drift: 0.55, size: [0.7, 1.35], colours: ['#5f9a3e', '#77ab46', '#4d8638', '#8aa94e', '#6b8f3c'] },
  algae: { above: 0.12, steep: 3.2, lean: 0.5, drift: 0.6, size: [0.6, 1.4], colours: ['#7a6a2c', '#94803a', '#5f7a34', '#8a3a44', '#a8545e', '#6f8f3a', '#b5894a', '#7b2f4a'] },
  corals: { above: -0.3, steep: 5, lean: 0.6, drift: 0.75, size: [0.55, 1.7], shadow: true, colours: ['#d98a92', '#a678c4', '#e2b04a', '#e2805a', '#5aa79c', '#c9b489', '#93a552', '#c0564e', '#dc9cb6', '#7d95cf', '#e9d9b0', '#8b6f56'] },
  rubble: { above: 0.25, steep: 1, dry: true, lean: 0.9, drift: 0.4, size: [0.6, 1.5], colours: ['#dccfb9', '#c8b89e', '#e8dfcc', '#cfa7a6', '#b5a58e'] },
  shells: { above: 0.6, steep: 0.8, dry: true, lean: 0.95, drift: 0.5, size: [0.6, 1.5], colours: ['#f2e3cf', '#e9bb9c', '#d99378', '#f8f2e7', '#caa47f', '#bb7f80', '#9b8aa0'] },
  mussels: { above: 0.75, steep: 6, lean: 1, drift: 0.8, size: [0.7, 1.3], colours: ['#2c3446', '#3a4358', '#4a4550', '#26303a', '#54505a'] },
};

/** how high each stands, for the swell */
const TALL: Partial<Record<SeaKind, number>> = { seagrass: 0.55, algae: 0.3 };
const SWING: Partial<Record<SeaKind, number>> = { seagrass: 1.15, algae: 0.8 };

/** the forms of one kind and what they are drawn with */
export interface SeaCover { forms: THREE.BufferGeometry[]; material: THREE.MeshLambertMaterial; soft?: THREE.MeshLambertMaterial }
export function makeSeaCover(kind: SeaKind, quality: Quality, seed: number): SeaCover {
  const fine = quality === 'high' ? 1 : quality === 'medium' ? 0.7 : 0.3, sheets = kind === 'seagrass' || kind === 'algae';
  const forms = SMALL_SEA[kind].map((form, i) => { const g = new Geo(); form(g, mulberry(seed + i * 31 + 7), fine); return g.geometry(); });
  const make = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const material = make();
  if (sheets) {
    // (blades take their light from above, whichever way they face)
    material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );'); };
    material.customProgramCacheKey = () => 'sea-blades';
    applySurge(material, TALL[kind]!, SWING[kind], true);
  }
  let soft: THREE.MeshLambertMaterial | undefined;
  if (kind === 'corals') { soft = make(); applySurge(soft, 0.14, 0.55, true); applyBleach(material, true); applyBleach(soft, true); }
  return { forms, material, soft };
}
/** which of a kind's forms are soft and give way to the swell */
export const isSoft = (kind: SeaKind, form: number) => kind === 'corals' && form === 4;
