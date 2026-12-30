import type { TerrainRecipe } from '../land/terrainGen.ts';
import type { EnvDoc } from '../core/types.ts';

export interface Placement {
  asset: string;
  /** fixed position [x, z] */
  at?: [number, number];
  /** scatter: number of copies */
  count?: number;
  /** scatter region [x, z, radius] (defaults to the whole base) */
  area?: [number, number, number];
  where?: 'dry' | 'wet' | 'any' | 'shore';
  params?: Record<string, unknown>;
  scale?: number | [number, number];
  lift?: number;
  name?: string;
  label?: string;
  note?: string;
  rotY?: number;
  /** keep apart from other placements by this distance */
  spacing?: number;
  skipOnLow?: boolean;
  /** what it does, by the names the app gives such things (Digital Diorama starts the code recipes of these names) */
  acts?: string[];
  /** what it calls itself while it does them ("Hi! I'm a red fox.") */
  as?: string;
  grounded?: boolean;
}

export interface BiomeGuide {
  summary: string;
  climate: string;
  where: string;
  adaptations: string[];
  threats: string[];
  vocab: [string, string][];
  questions: string[];
}

/** another land of a habitat, and what its scene has different: the water, the light, the view behind it */
export interface OtherLand { id: string; name: string; emoji: string; terrain: TerrainRecipe; env?: Partial<EnvDoc> }

export interface BiomeTemplate {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  accent: string;
  terrain?: TerrainRecipe;
  /** the land behind its dioramas whose recipe was not saved with them, where that differs: what lies round them continues it */
  unsaved?: TerrainRecipe;
  base?: { asset: string; params: Record<string, unknown> };
  env: Partial<EnvDoc>;
  placements: Placement[];
  /** the finished example also grows its garden (gardens.ts) among what is placed: how thickly, 1 as the garden says */
  garden?: number;
  /** the finished example, where it differs: which of the other lands it is on, the box it needs, its weather */
  example?: { land?: string; size?: { width: number; depth: number }; env?: Partial<EnvDoc> };
  /** other lands of the same habitat a new world can start on */
  lands?: OtherLand[];
  guide: BiomeGuide;
  /** the same for the world itself: names of what the app may start with it */
  worldRecipes?: string[];
}
