import type { BaseDoc, EnvDoc, ItemDoc } from 'world-engine/core/types';
import type { Region } from 'world-engine/region/types';
// (the world's own documents: land, environment, things placed in it)
export * from 'world-engine/core/types';

export type Mode = 'explore' | 'build' | 'code';

/** a placed asset with what a diorama adds to it: a flag, a note, code and a life of its own */
export interface ActorDoc extends ItemDoc {
  label?: { show: boolean; text?: string };
  note?: string;
  scripts?: unknown;
  ambient?: boolean;
}

export interface DioramaDoc {
  format: 'digital-diorama';
  version: 1;
  id: string;
  title: string;
  author: string;
  description: string;
  biome: string;
  /** a student's own diorama (starter) or a finished example of a habitat (model) */
  kind?: 'starter' | 'model';
  created: number;
  updated: number;
  base: BaseDoc;
  env: EnvDoc;
  /** a large environment: the plan it was made from, what grows where, its roads, its fields and its places of work */
  region?: Pick<Region, 'plan' | 'zones' | 'roads' | 'fields'> & Partial<Pick<Region, 'sites' | 'heart'>>;
  actors: ActorDoc[];
  worldScripts?: unknown;
  tour?: string[];
  /** game progress for this diorama: completed quests and one-off moments */
  progress?: { quests?: string[]; flags?: string[]; seasons?: string[]; /** ecosystem-badge conditions the diorama already met when it was created */ given?: string[] };
}
