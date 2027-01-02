import { materialById } from '../materials/find.mjs';
import { GROUND_INDEX, GROUND_TYPES, type GroundType } from './groundTypes.ts';

/**
 * Any material of the library can be ground as well: a market place of cobbles, a tennis court, a flow of lava. Such a kind
 * is made when it is first asked for and joins GROUND_TYPES behind the kinds that every land knows, under a name of its own
 * (`material/cobble-beach`), so that it is painted, blended and shown like those. What is saved of a land names them by
 * their materials, since their places in the list are of one run only.
 */
const KNOWN = GROUND_TYPES.length, MOST = 256, OWN = 'material/';
/** the kinds of its own that a land saves count from here; those that every land knows can become as many as come before */
const SAVED = 128;

const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
/** a colour (linear), lighter or darker, as '#rrggbb' */
const hex = (c: number[], k: number) => `#${c.map((v) => Math.round(Math.min(1, toSrgb(v * k)) * 255).toString(16).padStart(2, '0')).join('')}`;

/** The kind of ground that is made of a material (by its id), or undefined if there is no such material, or no room for another kind. */
export function materialGround(id: string): GroundType | undefined {
  const name = OWN + id, had = GROUND_INDEX[name];
  if (had !== undefined) return GROUND_TYPES[had];
  const m = materialById(id);
  if (!m || GROUND_TYPES.length >= MOST) return undefined;
  const mean = m.mean ?? [0.2, 0.2, 0.2];
  // (what is laid, and a field or a floor of whole pieces, ends at an edge; earth and sand run into what is beside them)
  const kind: GroundType = { id: name, name: m.name, emoji: '🧩', color: hex(mean, 0.8), color2: hex(mean, 1.2), grain: Math.min(0.3, 0.08 + (m.deep ?? 0) * 4), photo: m.id, tint: 0, edge: m.laid || m.parts ? 4 : 1.4, whole: true };
  GROUND_INDEX[name] = GROUND_TYPES.push(kind) - 1;
  return kind;
}
/** The material a kind of ground is made of, if it is one of these; undefined for the kinds that every land knows. */
export const materialOf = (ground: string) => (ground.startsWith(OWN) ? ground.slice(OWN.length) : undefined);
/** A kind of ground by what one would call it: its id, or the id of a material. */
export const groundNamed = (id: string): GroundType | undefined => GROUND_TYPES[GROUND_INDEX[id]] ?? materialGround(id);

/** The painted ground as it is saved: the numbers of its kinds, and, for those of its own, their materials with a colour for the map. */
export function savePaint(paint: Uint8Array): { paint: Uint8Array; own?: [material: string, colour: string][] } {
  const at = new Map<number, number>();
  for (const k of paint) if (k >= KNOWN && !at.has(k)) at.set(k, at.size);
  if (!at.size) return { paint };
  return { paint: paint.map((k) => (k < KNOWN ? k : Math.min(255, SAVED + at.get(k)!))), own: [...at.keys()].slice(0, 256 - SAVED).map((k) => [materialOf(GROUND_TYPES[k].id)!, GROUND_TYPES[k].color2]) };
}
/** … and back. A material that is not in this library leaves grass. */
export function readPaint(paint: Uint8Array, own: [material: string, colour: string][] = []): Uint8Array {
  if (!own.length) return paint;
  const now = own.map(([id]) => { const kind = materialGround(id); return kind ? GROUND_INDEX[kind.id] : 0; });
  return paint.map((k) => (k >= SAVED ? now[k - SAVED] ?? 0 : k));
}
