import type { ItemDoc } from '../core/types.ts';

/**
 * Dioramas keep an animal's settings by name, and files from before the mammals of rigs/mammal-rig.mjs name them differently.
 * This puts such an item in today's terms, in place; anything else stays as it is.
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

export function readSaved<T extends Pick<ItemDoc, 'asset' | 'params'>>(item: T): T {
  const old = item.params;
  if (!old || !/^(mammal|wild)\//.test(item.asset) || !Object.keys(old).some((k) => k in NAMES || GONE.includes(k))) return item;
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
