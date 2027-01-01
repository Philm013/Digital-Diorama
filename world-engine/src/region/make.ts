import { median } from '../core/math.ts';
import { bytesToB64, packLevels, type TerrainDoc, type WayDoc } from '../core/types.ts';
import { GROUND_INDEX } from '../land/groundTypes.ts';
import { DRY, drainLand, type Waters } from './drainage.ts';
import { Grid } from './grid.ts';
import { placeById, type Place } from './places.ts';
import { plantLand } from './planting.ts';
import { FIELD, RAIL, ROAD, UNDER, YARD, settleLand, settlement, type Settled } from './settle.ts';
import { shapeLand } from './shape.ts';
import { laySights } from './sights.ts';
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
  /** told what is being made, and how much of the whole is done (0..1) */
  say?: (what: string, share: number) => void;
  /** the land the last region stood on: while a plan changes only in who lives and what grows there, the next one begins with it (an empty object, to start with) */
  kept?: Partial<KeptLand>;
}
/** a land with its waters, before anybody settled on it */
export interface KeptLand { key: string; h: Float32Array; waters: Waters }
/** everything a land and its waters follow from */
const landKey = (p: RegionPlan, { rain, reef }: Place) => JSON.stringify([rain, reef, p.seed, p.width, p.depth, p.land, p.height, p.rugged, p.river, p.lakes, p.marks.filter((m) => m.kind in SHAPES)]);
const SHAPES = { mountain: 1, hill: 1, hollow: 1, plateau: 1, lake: 1, river: 1, plot: 1 };

/** metres between the vertices of a region's land */
export const regionCell = (width: number, depth: number) => { const m = Math.max(width, depth); return m <= 256 ? 0.5 : m <= 384 ? 0.75 : m / 640; };
const packHeights = (f: Float32Array) => bytesToB64(new Uint8Array(Int16Array.from(f, (v) => Math.max(-32000, Math.min(32000, Math.round(v * 100)))).buffer));

/** The land of a plan and its waters, before anybody settled there. */
export function bareLand(plan: RegionPlan, { say, kept = {} }: MakeOptions = {}): { g: Grid; h: Float32Array; waters: Waters } {
  const place = placeById(plan.place), g = Grid.over(plan.width, plan.depth, Math.round(Math.max(plan.width, plan.depth) / regionCell(plan.width, plan.depth))), key = landKey(plan, place);
  if (kept.key !== key) {
    say?.('Raising the land', 0.02);
    const shape = shapeLand(plan, g, 200, !!place.reef, (t) => say?.('Rain and rivers shape the land', 0.02 + 0.4 * t));
    say?.('Filling lakes and rivers', 0.44);
    kept.waters = drainLand(plan, g, shape, place.rain);
    kept.h = shape.h;
    kept.key = key;
  }
  // (whoever settles there digs and banks it up, so each region gets a copy)
  return { g, h: kept.h!.slice(), waters: structuredClone(kept.waters!) };
}

/** A land with its people. Brooks can cut the ground at a village's middle into strips too narrow for its houses: when most of them find no room there, it looks for another spot. */
function settled(plan: RegionPlan, place: Place, opts: MakeOptions) {
  const choice = plan.people > 1 && !plan.marks.some((m) => m.kind === 'village' || m.kind === 'road'), least = choice ? settlement(plan).homes * 0.65 : 0, avoid: [number, number][] = [];
  let best: ReturnType<typeof bareLand> & { people: Settled } | null = null, most = -1;
  for (let t = 0; t < 3; t++) {
    const land = bareLand(plan, opts);
    opts.say?.('Laying out roads and homes', 0.55 + 0.03 * t);
    const people = settleLand(plan, place, land.g, land.h, land.waters, avoid), homes = people.items.filter((i) => i.role === 'home').length;
    if (homes > most) { best = { ...land, people }; most = homes; }
    if (homes >= least || !people.heart) break;
    avoid.push(people.heart);
  }
  return best!;
}

/** Makes a large environment from its plan: the land, its waters, its people, its plants and its animals, in that order,
 *  each one shaped by those before it. The same plan always makes the same region. */
export function makeRegion(plan: RegionPlan, opts: MakeOptions = {}): { region: Region; draft: Draft } {
  // (whoever draws a river wants water in it)
  if (plan.river < 1 && plan.marks.some((m) => m.kind === 'river')) plan = { ...plan, river: 1 };
  const { say } = opts, place = placeById(plan.place), { g, h, waters, people } = settled(plan, place, { ...opts, kept: opts.kept ?? {} });
  say?.('Finding what grows where', 0.68);
  let low = Infinity, high = -Infinity;
  for (let k = 0; k < g.n; k++) if (waters.deep[k] < 0.02) { low = Math.min(low, h[k]); high = Math.max(high, h[k]); }
  const survey = surveyLand({ ...plan, marks: [...plan.marks, ...people.woods] }, place, g, h, waters, low, high), paint = paintLand(plan, place, g, h, waters, survey);
  paintPeople(place, g, waters, people, paint);
  laySights(plan, place, g, h, waters, survey, people);
  say?.('Planting', 0.76);
  const plants = plantLand(plan, place, g, h, waters, survey, people, 6500 + Math.round(9500 * Math.min(1, (plan.width * plan.depth) / 262144)));
  say?.('Letting the animals in', 0.9);
  const items = [...people.items, ...populateRegion(plan, place, g, h, waters, survey, people)];
  for (const i of items) if (place.called?.[i.asset]) i.name ??= place.called[i.asset];
  // where the land ends, the scene does not look into a cut-away: the sea is the only water that may reach its edge
  const terrain: TerrainDoc = {
    width: plan.width, depth: plan.depth, nx: g.nx, nz: g.nz, heights: packHeights(h), paint: bytesToB64(paint), strata: place.strata, seed: plan.seed,
    waterLevel: waters.level ?? (waters.toSea ? 0 : waters.levels ? median(waters.levels.filter((l) => l > DRY / 2)) : null), ...(waters.levels ? { levels: packLevels(waters.levels, DRY / 2) } : {}),
  };
  const zones: ZoneMap = { nx: survey.g.nx, nz: survey.g.nz, cell: survey.g.cell, names: survey.list.map(({ id, name, colour }) => ({ id, name, colour })), grid: bytesToB64(survey.zone) };
  say?.('Done', 1);
  // (to the centimetre, as the land is)
  const cm = (v: number) => Math.round(v * 100) / 100, roads = people.roads.map((r) => ({ ...r, path: r.path.map(([x, z, y]): [number, number, number] => [cm(x), cm(z), cm(y)]) }));
  const ways = people.ways.map((w) => ({ ...w, path: w.path.map(([x, z, y]): WayDoc['path'][number] => (y === undefined ? [cm(x), cm(z)] : [cm(x), cm(z), cm(y)])) }));
  const fields = people.fields.map(({ x, z, w, d, turn, kind }) => ({ x, z, w, d, turn, kind: kind.id }));
  return { region: { plan, terrain, plants, zones, items, roads, ways, fields, sites: people.sites, missing: people.missing, heart: people.heart }, draft: { plan, place, g, h, paint, waters, survey, people } };
}

/** the ground under roads, yards and fields, and what has been laid by hand */
function paintPeople(place: Place, g: Grid, waters: Waters, people: Settled, paint: Uint8Array) {
  const road = GROUND_INDEX[place.road] ?? GROUND_INDEX.track, yard = GROUND_INDEX[place.green ?? 'grass'], bare = GROUND_INDEX[place.bank], grounds = people.fields.map((f) => GROUND_INDEX[f.kind.ground] ?? GROUND_INDEX.grass);
  for (let k = 0; k < g.n; k++) {
    if (people.floor[k]) { paint[k] = people.floor[k] - 1; if (people.use[k] !== ROAD) continue; }
    if (waters.deep[k] > 0.02 && people.use[k] !== FIELD) continue;
    if (people.use[k] === ROAD) paint[k] = road;
    else if (people.use[k] === RAIL) paint[k] = GROUND_INDEX.gravel;
    else if (people.use[k] === UNDER) paint[k] = bare;
    else if (people.use[k] === YARD) { if (paint[k] !== GROUND_INDEX.snow) paint[k] = yard; }
    else if (people.use[k] === FIELD) paint[k] = grounds[people.field[k] - 1];
  }
}
