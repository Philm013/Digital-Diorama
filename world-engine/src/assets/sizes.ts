import SIZES_JSON from './sizes.json';

/** The box an asset fills as it stands facing +z, in metres: its least x, y, z and its greatest (measured by the engine's tools/assets.mjs). */
export type Box = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
const SIZES = SIZES_JSON as unknown as Record<string, Box>;
export const boxOf = (id: string): Box | undefined => SIZES[id];
/** Tells the size of something an app has besides the library's own pieces, so that it is put down by the same rules (no box: it is gone). */
export function keepBox(id: string, box?: Box) {
  if (box) SIZES[id] = box;
  else delete SIZES[id];
}
