/** How a generated material is to differ from what the library has (make.mjs). */
export interface Order {
  seed?: number; colors?: (string | number | null)[]; params?: Record<string, number>;
  weather?: Partial<Record<'moss' | 'lichen' | 'snow' | 'wet' | 'dust' | 'wear', number>>;
  adjust?: Partial<Record<'relief' | 'hue' | 'sat' | 'light' | 'rough' | 'even', number>>;
  span?: number;
}
/** What the pictures of a material cannot say: a shine, a coat of varnish, how clear it is (metres of glass), how strongly it glows, and whether it is sheer. */
export interface MaterialLook { sheen?: number; sheenTint?: string; coat?: number; iridescence?: number; clear?: number; glow?: number; sheer?: boolean; glass?: boolean }
export interface PhotoMaterial {
  id: string; name: string; group: string;
  /** metres one picture covers */
  size: number;
  /** a pattern of laid pieces, which keeps its place */
  laid?: 1;
  /** one piece, its grain along the picture */
  grain?: 1;
  /** it was generated, and can be had otherwise (`Order`) */
  made?: true;
  /** it is hidden that its tile repeats by keeping these whole */
  parts?: 'pieces' | 'cells' | 'lines';
  /** the way its tile is spread, where that does not go without saying (`wayOf` in spread.mjs) */
  way?: string;
  tags: string;
  /** where the picture came from */
  from?: string;
  /** measured: the average colour (linear), roughness and metal */
  mean?: [number, number, number]; rough?: number; metal?: number;
  /** measured: how deep its relief is, in metres */
  deep?: number;
  /** measured: how much of it there is, for one with holes */
  open?: number;
  /** what its last picture holds beside its shade */
  holds?: 'glow' | 'through';
  look?: MaterialLook;
  /** how its tile may be moved about (spread.mjs) */
  shift?: Record<string, unknown>;
}
export const MATERIALS: PhotoMaterial[];
/** a material's number in this run, by its id */
export const NUMBER: Record<string, number>;
export function rowOf(number: number): PhotoMaterial & { order?: Order };
export function numberOf(id: string, make?: Order | null): number;
export function hold(number: number): void;
export function drop(number: number): void;
