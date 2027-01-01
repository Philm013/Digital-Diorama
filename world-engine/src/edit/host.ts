import type { Garden } from '../biomes/gardens.ts';
import type { AreaRect } from '../land/areaShape.ts';
import type { Standing } from '../land/seat.ts';
import type { SculptTool, Terrain } from '../land/Terrain.ts';
import type { BaseDoc, EnvDoc, ItemDoc } from '../core/types.ts';
import type { Scenery } from '../world/Scenery.ts';
import type { Gardener } from './Gardener.ts';
import type { LandEditor } from './LandEditor.ts';

export type LandTool = SculptTool | 'paint' | 'stamp' | 'area' | 'plant';
/** the tool in hand and its size; `ground` is a ground type's index, or −1 for the kinds that suit the shape of the land */
export interface BrushState { tool: LandTool | null; radius: number; strength: number; ground: number }

/** the land was edited: a brush stroke (its tool), a landform stamp (`detail`: which), an area, a repaint, planting or the water */
export interface LandEvent { type: 'land'; tool: string; detail?: string }

/** a planted thing that is to become an object of its own */
export interface FreePlant { asset: string; params: Record<string, unknown>; x: number; y: number; z: number; turn: number; size: number }

/**
 * What the tools that shape a land need of the app they work in. The app has its own way to keep what is placed in the
 * world, to undo, to save and to speak to its user; the tools ask for it here.
 */
export interface LandHost {
  readonly scenery: Scenery;
  readonly terrain?: Terrain;
  /** the habitat the world is about */
  readonly doc: { biome: string };
  /** the gardens of a land that has its own: what grows at each spot of it, and the kinds of place it has (`countryGardens` in region/gardens.ts gives those of a country) */
  readonly gardens?: { here: Garden; kinds: Garden[] } | null;
  readonly brush: BrushState;
  readonly land: LandEditor;
  readonly garden: Gardener;

  /** what plants keep clear of */
  standing(): Standing[];
  /** everything placed in the world, as it is saved */
  items(): ItemDoc[];
  /** what stands in this part of the land (null: anywhere) comes to stand on the ground as it is now; `keep`: that is its place from now on */
  reground(area: AreaRect | null, keep: boolean): void;
  /** makes a planted thing an object of its own */
  setFree(plant: FreePlant): Promise<unknown>;

  /** remembers the world as it is, before a change that can be undone */
  pushUndo(): void;
  /** … and forgets it again: nothing came of the change */
  dropUndo(): void;
  /** something changed: what shows it is drawn again and, unless `persist` is false, the world is saved */
  changed(persist?: boolean): void;
  setEnv(patch: Partial<EnvDoc>, recordUndo?: boolean): void;
  /** lays another land in place of the present one, with the water, the view and the plants that go with it; what is placed on it stays */
  layLand(biome: string, base: Extract<BaseDoc, { kind: 'terrain' }>, env: Partial<EnvDoc>): Promise<void>;
  emit(e: LandEvent): void;
  toast(text: string): void;
}
