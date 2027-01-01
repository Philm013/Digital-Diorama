import type { TerrainDoc, WayDoc } from '../core/types.ts';

/** the form of a region's land */
export type Landform = 'valley' | 'hills' | 'mountains' | 'plains' | 'canyon' | 'dunes' | 'coast' | 'island' | 'wetland';

/** something put on the map by hand: the land, the rivers and the people keep to it */
export type Mark = AreaMark | LineMark | PlaceMark;
/** (a `plot` is level, dry ground with a way to it, kept free for what somebody wants to build there) */
export interface AreaMark { kind: 'mountain' | 'hill' | 'hollow' | 'plateau' | 'lake' | 'wood' | 'clearing' | 'plot'; x: number; z: number; r: number; h?: number }
export interface LineMark { kind: 'river' | 'road' | 'rail'; path: [number, number][] }
export interface PlaceMark { kind: 'village' | 'farm' | 'landmark' | 'site'; x: number; z: number; /** a landmark's building, or which place of work a site is (works.ts) */ asset?: string }

/** What a large environment is made from. Everything in it follows from these few choices, the same way every time. */
export interface RegionPlan {
  /** the kind of country (places.ts): its climate, plants, animals and buildings */
  place: string;
  seed: number;
  /** metres */
  width: number;
  depth: number;
  land: Landform;
  /** metres from the lowest land to the highest */
  height: number;
  /** 0 soft and rounded … 1 steep and craggy */
  rugged: number;
  /** the river that crosses the region: 0 none, 1 a stream, 2 a river, 3 a great river */
  river: number;
  /** 0..1 */
  lakes: number;
  woods: number;
  flowers: number;
  rocks: number;
  wildlife: number;
  /** 0 nobody, 1 a farmstead or camp, 2 a hamlet, 3 a village, 4 a small town */
  people: number;
  /** 0..1 how much of the good ground is farmed */
  farming: number;
  /** a railway crosses the land and stops at the village */
  rail?: boolean;
  /** places of work and of leisure: a quarry, a harbour, a camp site (their ids in works.ts) */
  works?: string[];
  marks: Mark[];
}

/** a stretch of running water, from its head to where it ends */
export interface River {
  /** x, z, half width, water level, depth of the bed below it, for every point along it */
  path: [number, number, number, number, number][];
  /** the ground it drains where it ends (m²) */
  area: number;
  /** the bed of a river that only runs after rain */
  dry: boolean;
}
export interface Lake { x: number; z: number; /** about how far its shore is from there */ r: number; level: number; area: number }

/** the ways people make for themselves; and a railway, which goes its own */
export type WayKind = 'road' | 'lane' | 'path';
export type RoadKind = WayKind | 'rail';
export interface Road {
  kind: RoadKind;
  /** x, z and the height of its surface (of a railway: of the bed its track lies on) */
  path: [number, number, number][];
  width: number;
  bridges: { x: number; z: number; y: number; turn: number; span: number; drop: number }[];
}

/** plants (and rocks) drawn by the thousand: which kinds, and where each one stands */
export interface PlantsDoc {
  kinds: { asset: string; params?: Record<string, unknown> }[];
  /** base64: 8 bytes a plant (see Planting.ts) */
  data: string;
}

/** a thing the region wants placed */
export interface RegionItem {
  asset: string;
  name?: string;
  params?: Record<string, unknown>;
  x: number;
  z: number;
  /** the height it stands at (left out: on the ground) */
  y?: number;
  rotY: number;
  scale?: number;
  lift?: number;
  /** what part it plays, for the review: a home, a landmark, a farm building, an animal … */
  role: 'home' | 'landmark' | 'farm' | 'work' | 'yard' | 'bridge' | 'track' | 'animal' | 'rock' | 'vehicle' | 'find';
  /** it goes along the way it stands on */
  ambient?: boolean;
}

/** what each point of a region is like, on a coarser grid than its land */
export interface ZoneMap {
  nx: number;
  nz: number;
  cell: number;
  /** the communities, in the order the grid counts them */
  names: { id: string; name: string; colour: string }[];
  /** base64: one byte a vertex */
  grid: string;
}

/** a field: its middle, half its sides, how it is turned, and what grows on it */
export interface FieldArea { x: number; z: number; w: number; d: number; turn: number; kind: string }

/** the ground of a place of work: which one it is, its middle, half its sides, how it is turned */
export interface SiteArea { id: string; x: number; z: number; w: number; d: number; turn: number }

export interface Region {
  plan: RegionPlan;
  terrain: TerrainDoc;
  plants: PlantsDoc;
  zones: ZoneMap;
  items: RegionItem[];
  roads: Road[];
  /** the railway and the road that its trains and cars go along */
  ways: WayDoc[];
  fields: FieldArea[];
  sites: SiteArea[];
  /** the places of work that found no room on this land */
  missing: string[];
  /** the middle of its settlement */
  heart: [number, number] | null;
}
