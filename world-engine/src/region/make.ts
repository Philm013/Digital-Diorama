import { median } from '../core/math.ts';
import { bytesToB64, type TerrainDoc } from '../core/types.ts';
import { GROUND_INDEX } from '../land/groundTypes.ts';
import { DRY, drainLand, type Waters } from './drainage.ts';
import { Grid } from './grid.ts';
import { placeById, type Place } from './places.ts';
import { plantLand } from './planting.ts';
import { FIELD, ROAD, YARD, settleLand, type Settled } from './settle.ts';
import { shapeLand } from './shape.ts';
import { populateRegion } from './wildlife.ts';
import { paintLand, surveyLand, type Survey } from './zones.ts';
import type { Region, RegionPlan, ZoneMap } from './types.ts';

/** a region while it is being made: its fields as they are, before they are packed into a document */
export interface Draft {
  plan: RegionPlan;
  place: Place;
  g: Grid;
  h: Float32Array;
  paint: Uint8Array;
  waters: Waters;
  survey: Survey;
  people: Settled;
}
export interface MakeOptions {
  /** a quick look for the map: a coarser land without its small plants */
  preview?: boolean;
  /** told what is being made, and how much of the whole is done (0..1) */
  say?: (what: string, share: number) => void;
}

/** metres between the vertices of a region's land */
export const regionCell = (width: number, depth: number) => { const m = Math.max(width, depth); return m <= 256 ? 0.5 : m <= 384 ? 0.75 : m / 640; };
const pack = (f: Float32Array, none: number) => { const q = new Int16Array(f.length); for (let k = 0; k < q.length; k++) q[k] = f[k] <= none ? -32768 : Math.max(-32000, Math.min(32000, Math.round(f[k] * 100))); return bytesToB64(new Uint8Array(q.buffer)); };

/** Makes a large environment from its plan: the land, its waters, its people, its plants and its animals, in that order,
 *  each one shaped by those before it. The same plan always makes the same region. */
export function makeRegion(plan: RegionPlan, opts: MakeOptions = {}): { region: Region; draft: Draft } {
  const { preview = false, say } = opts, place = placeById(plan.place), across = Math.max(plan.width, plan.depth);
  const g = Grid.over(plan.width, plan.depth, preview ? 256 : Math.round(across / regionCell(plan.width, plan.depth)));
  say?.('Raising the land', 0.02);
  const shape = shapeLand(plan, g, preview ? 128 : 200, (t) => say?.('Rain and rivers shape the land', 0.02 + 0.4 * t)), { h } = shape;
  say?.('Filling lakes and rivers', 0.44);
  const waters = drainLand(plan, g, shape, place.rain);
  say?.('Laying out roads and homes', 0.55);
  const people = settleLand(plan, place, g, h, waters);
  say?.('Finding what grows where', 0.68);
  let low = Infinity, high = -Infinity;
  for (let k = 0; k < g.n; k++) if (waters.deep[k] < 0.02) { low = Math.min(low, h[k]); high = Math.max(high, h[k]); }
  const survey = surveyLand(plan, place, g, h, waters, low, high), paint = paintLand(plan, place, g, h, waters, survey);
  paintPeople(place, g, waters, people, paint);
  say?.('Planting', 0.76);
  const plants = plantLand(plan, place, g, h, waters, survey, people, preview ? 5000 : 6500 + Math.round(9500 * Math.min(1, (plan.width * plan.depth) / 262144)));
  say?.('Letting the animals in', 0.9);
  const items = [...people.items, ...populateRegion(plan, place, g, h, waters, survey, people)];
  // where the land ends, the scene does not look into a cut-away: the sea is the only water that may reach its edge
  const terrain: TerrainDoc = {
    width: plan.width, depth: plan.depth, nx: g.nx, nz: g.nz, heights: pack(h, -1e9), paint: bytesToB64(paint), strata: place.strata, seed: plan.seed,
    waterLevel: waters.level ?? (waters.toSea ? 0 : waters.levels ? median(waters.levels.filter((l) => l > DRY / 2)) : null), ...(waters.levels ? { levels: pack(waters.levels, DRY / 2) } : {}),
  };
  const zones: ZoneMap = { nx: survey.g.nx, nz: survey.g.nz, cell: survey.g.cell, names: survey.list.map(({ id, name, colour }) => ({ id, name, colour })), grid: bytesToB64(survey.zone) };
  say?.('Done', 1);
  const fields = people.fields.map(({ x, z, w, d, turn, kind }) => ({ x, z, w, d, turn, kind: kind.id }));
  return { region: { plan, terrain, plants, zones, items, roads: people.roads, fields }, draft: { plan, place, g, h, paint, waters, survey, people } };
}

/** the ground under roads, yards and fields */
function paintPeople(place: Place, g: Grid, waters: Waters, people: Settled, paint: Uint8Array) {
  const road = GROUND_INDEX[place.road] ?? GROUND_INDEX.track, yard = GROUND_INDEX[place.green ?? 'grass'], grounds = people.fields.map((f) => GROUND_INDEX[f.kind.ground] ?? GROUND_INDEX.grass);
  for (let k = 0; k < g.n; k++) {
    if (waters.deep[k] > 0.02 && people.use[k] !== FIELD) continue;
    if (people.use[k] === ROAD) paint[k] = road;
    else if (people.use[k] === YARD) paint[k] = yard;
    else if (people.use[k] === FIELD) paint[k] = grounds[people.field[k] - 1];
  }
}
