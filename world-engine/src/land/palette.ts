import type { Season } from '../core/types.ts';
import { fileOf } from '../materials/files.mjs';
import { GROUND_TYPES, groundColours, groundOn, groundPhoto, type GroundType } from './groundTypes.ts';
import { materialOf } from './ownGround.ts';

/** the kinds of ground there are on a land, as it is painted in one version of it */
const painted = new WeakMap<object, { version: number; kinds: Set<number> }>();
/**
 * What there is to paint a land with (places in GROUND_TYPES): the kinds of ground of dry land, or of the bed of the sea, and
 * of the library's materials those that are on the land already, or in the brush.
 */
export function paletteFor(land: { paint: Uint8Array; version: number }, sea: boolean, brush = -1): number[] {
  const has = (i: number) => {
    let now = painted.get(land);
    if (now?.version !== land.version) painted.set(land, (now = { version: land.version, kinds: new Set(land.paint) }));
    return now!.kinds.has(i);
  };
  return GROUND_TYPES.flatMap((g, i) => (groundOn(g, sea) && (!materialOf(g.id) || i === brush || has(i)) ? [i] : []));
}

/** from so much on of its own colour, a kind of ground gives its picture that colour here too */
const TINTED = 0.3;
/** What a kind of ground looks like on a button, as CSS: its two colours or, for the realistic look, its picture in them. */
export function groundFace(g: GroundType, season: Season, real: boolean): { background: string; backgroundBlendMode: string } {
  const colours = `linear-gradient(135deg, ${groundColours(g, season).join(', ')})`, photo = real ? groundPhoto(g, season) : undefined;
  if (!photo) return { background: colours, backgroundBlendMode: 'normal' };
  return { background: `url("${fileOf(`${photo}.thumb`)}") center / cover, ${colours}`, backgroundBlendMode: (g.tint ?? 0) >= TINTED ? 'luminosity' : 'normal' };
}
