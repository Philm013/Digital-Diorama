import type { ItemDoc } from '../core/types.ts';
import { getDef } from './catalog.ts';
import { VEHICLES } from './data-vehicles.ts';

/**
 * Dioramas keep a model's settings by name, and some files name those of the mammals (rigs/mammal-rig.mjs), of the
 * garden's plants (garden/), of plants in pots, of the boulder cluster (rocks/) and of the vehicles of models/studio/
 * differently. This puts such an item in the terms of the library, in place; anything else stays as it is.
 */
const NAMES: Record<string, string> = { bodyLen: 'bodyLength', legLen: 'legLength', neckLen: 'neckLength', muzzleLen: 'muzzleLength', tailLen: 'tailLength' };
const GONE = ['age', 'showHorns', 'showTusks', 'hide', 'seed', 'colorway', 'body', 'belly', 'marking', 'coatPattern', 'countershading', 'earStyle', 'tailStyle', 'skin', 'mane', 'lid', 'hoof', 'horn', 'eye', 'pupil', 'nose', 'mouth',
  'teeth', 'web', 'coat', 'coatGrain', 'shading', 'pose', 'posePhase', 'rigMode', 'mergeForProduction', 'specOverride', 'detail'];
/** back, belly and markings of the colourways */
const COATS: Record<string, [string, string, string]> = {
  albino: ['#f6f1e7', '#fbf8f1', '#ece3d3'], melanistic: ['#2a2420', '#3a332e', '#171310'], arctic: ['#dfe4e8', '#f7f8f8', '#9aa3ab'], golden: ['#cf9a45', '#ead9ae', '#7a5420'],
  twilight: ['#5d5596', '#b3abd8', '#2a2550'], toy: ['#d9803a', '#f6e0b5', '#5a3420'], porcelain: ['#f3f1ec', '#f8f7f3', '#2f5597'], bronze: ['#8a5e32', '#b98a55', '#4b3115'],
};
const PATTERNS: Record<string, string> = {
  none: 'Plain', stripes: 'Stripes', tiger: 'Tiger', tabby: 'Tiger', spots: 'Spots', hyena: 'Spots', rosettes: 'Rosettes', giraffe: 'Net', patches: 'Patches', panda: 'Belt', raccoon: 'Points', anteater: 'Saddle', chipmunk: 'Stripes',
};

/** the plants of models/garden/ that have been in the library under other settings: the part that `bloom` coloured, and how many grow together */
const GARDEN: Record<string, [string, number]> = {
  'plant/sunflower': ['petal', 1], 'plant/daisies': ['petal', 2], 'plant/poppies': ['petal', 2], 'plant/foxglove': ['bell', 1], 'plant/bluebells': ['bell', 3], 'plant/dandelions': ['petal', 2], 'plant/clover': ['bloom', 1],
  'plant/monstera': ['', 1], 'plant/bird-of-paradise': ['', 1], 'plant/pampas-grass': ['', 1], 'plant/lavender-shrub': ['', 1], 'plant/hydrangea-shrub': ['', 1],
};
function readPlant(old: Record<string, unknown>, [flower, together]: [string, number]) {
  const { bloom, density, spread, potStyle, species, mergeForProduction, detail, ...now } = old;
  // (as a patch, `spread` was how many times its usual size: 0.4 to 2.5; as a plant it is how far its stems lean out, under 0.5 m)
  const wide = typeof spread === 'number' && (spread > 0.5 || density !== undefined) ? spread : undefined;
  if (wide === undefined && spread !== undefined) now.spread = spread;
  if (wide !== undefined || density !== undefined) now.plants = Math.min(9, Math.max(1, Math.round(together * (wide ?? 1) ** 2 * Number(density ?? 1))));
  if (bloom && flower) now[flower] = bloom;
  if (potStyle && potStyle !== 'none') now.potted = true;
  return now;
}

/** the boulder cluster's colours by the names they have in some files */
const STONES: Record<string, string> = { default: 'verdant', sandstone: 'autumn', basalt: 'dusk', limestone: 'moonstone', glacial: 'moonstone' };
function readStones(old: Record<string, unknown>) {
  const { size, mossAmount, rock, rockDark, pebbles, colorway, base, inWater, waterLevel, current, resolution, style, ...now } = old;
  if (typeof size === 'number') { now.radius = size * 0.85; now.height = size; }
  if (mossAmount !== undefined) now.mossy = mossAmount;
  if (rock) now.stone = rock;
  if (rockDark) now.shadow = rockDark;
  if (pebbles === false) now.chips = 0;
  if (colorway) now.colorway = STONES[String(colorway)] ?? colorway;
  return now;
}

/** the vehicles of models/studio/, as some files describe them: paint and second colour of their liveries, and what their joints are called */
const DRIVEN = new Set(Object.values(VEHICLES).flat().filter(([, , , module]) => module.startsWith('studio/')).map(([id]) => (id.includes('/') ? id : `vehicle/${id}`)));
const PAINTS: Record<string, [string, string]> = {
  'Showroom Platinum': ['#c7d1da', '#313e4c'], 'Site-Work Heavy': ['#ffae04', '#ea5a17'], 'Overland Expedition': ['#738261', '#dbc49c'], 'Nautical Leisure & Speed': ['#06cbbd', '#fc3468'], 'Heritage Racing': ['#ba1f26', '#f3d696'], 'Signal Blue': ['#2465ce', '#f9f9f8'],
};
const HINGES: Record<string, string> = { door: 'doors', rightDoor: 'doors', rearDoor: 'doors', rightRearDoor: 'doors', hood: 'bonnet', trunk: 'bootLid', liftgate: 'tailgate', popTop: 'popUpRoof', handlebars: 'steering', fork: 'steering', outboard: 'steering' };
/** … and those that do have a joint of that name */
const OWN: Record<string, string> = { 'vehicle/apex-sxs': 'hood', 'vehicle/snowmobile': 'hood', 'vehicle/travel-trailer': 'door' };
const hingeOf = (asset: string, k: string) => (k.startsWith('joint:') && k.slice(6) !== OWN[asset] ? HINGES[k.slice(6)] : undefined);
function readVehicle(asset: string, old: Record<string, unknown>) {
  const { colorway, hull, deck, ...rest } = old, now: Record<string, unknown> = {}, livery = PAINTS[String(colorway)];
  if (livery) [now.paint, now.accent] = livery; else if (colorway !== undefined) now.colorway = colorway;
  if (deck) now.paint = deck;
  if (hull) now.accent = hull;
  for (const [k, v] of Object.entries(rest)) {
    const joint = hingeOf(asset, k);
    if (joint) now[`joint:${joint}`] = joint === 'steering' ? v : Math.abs(Number(v)); else now[k] = v;
  }
  return now;
}

export function readSaved<T extends Pick<ItemDoc, 'asset' | 'params'>>(item: T): T {
  const old = item.params;
  if (old && item.asset in GARDEN) { if (['bloom', 'density', 'potStyle', 'species'].some((k) => k in old) || Number(old.spread) > 0.5) item.params = readPlant(old, GARDEN[item.asset]); return item; }
  // (the colour of a pot's foot and bands; `potDetail` is how strong they are)
  if (old && typeof old.potDetail === 'string') { const { potDetail, ...now } = old; item.params = { ...now, potTrim: potDetail }; return item; }
  if (old && item.asset === 'rock/cluster') { if (old.style === 'columns') item.asset = 'rock/columns'; else item.params = readStones(old); return item; }
  if (old && DRIVEN.has(item.asset)) { if (String(old.colorway) in PAINTS || 'hull' in old || 'deck' in old || Object.keys(old).some((k) => hingeOf(item.asset, k))) item.params = readVehicle(item.asset, old); return item; }
  if (!old || getDef(item.asset)?.family !== 'mammal' || !Object.keys(old).some((k) => k in NAMES || GONE.includes(k))) return item;
  const now: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(old)) if (k in NAMES) now[NAMES[k]] = v; else if (!GONE.includes(k) && !(k === 'pattern' && String(v).startsWith('#'))) now[k] = v;
  if (old.age === 'juvenile') now.young = 1;
  if (old.showHorns === false || old.showTusks === false) now.hornSize = 0;
  if (typeof old.seed === 'number' && old.seed !== 7) now.individual = old.seed % 100;
  if (item.asset === 'mammal/lion' && /mane/.test(String(old.hide ?? ''))) item.asset = 'mammal/lioness';
  const coat = COATS[String(old.colorway)], dyed = [old.body, old.belly, typeof old.pattern === 'string' && old.pattern.startsWith('#') ? old.pattern : old.marking], drawn = PATTERNS[String(old.coatPattern)];
  if (coat || drawn || dyed.some(Boolean)) {
    now.ownCoat = true;
    ['mainColor', 'bellyColor', 'markColor'].forEach((k, i) => { const c = dyed[i] ?? coat?.[i]; if (c) now[k] = c; });
    now.pattern = drawn ?? 'As the species';
  }
  item.params = now;
  return item;
}
