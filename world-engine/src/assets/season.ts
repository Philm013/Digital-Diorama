import type { Season } from '../core/types.ts';
import type { AssetDef } from './types.ts';

/** how a plant is built for a season: its blossom, its autumn colour, its bare twigs */
export function seasonParams(def: AssetDef, season: Season): Record<string, unknown> {
  if (def.family === 'deciduous') return { leafHueAndSeason: { spring: 'freshSpring', summer: 'deepSummer', autumn: 'peakAutumn', winter: 'moonlit' }[season] };
  if (def.family === 'water' && def.id.startsWith('grove/') && season === 'autumn') return { colorway: 'autumn' };
  if ((def.family === 'flora' || def.family === 'garden') && def.seasonal) return { season };
  return {};
}
