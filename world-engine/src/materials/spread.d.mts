/** GLSL: what a fragment shader needs to read pictures whose repeat does not show. */
export const SPREAD: string;
export const ROWS: number;
export const PARTS: Record<'pieces' | 'cells' | 'lines', number>;
/** the way the tile of a material is spread, by its row in the library */
export function wayOf(row: object): string;
/** lines of #define for these names; empty ones are left out */
export function defining(names: (string | false | null | undefined)[]): string;
