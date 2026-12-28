export interface PhotoMaterial {
  id: string; name: string; group: string;
  /** metres one picture covers */
  size: number;
  /** a pattern of laid pieces, which keeps its place */
  laid?: 1;
  /** one piece, its grain along the picture */
  grain?: 1;
  tags: string;
  /** where the picture came from */
  from?: string;
  /** measured: the average colour (linear), roughness and metal */
  mean?: [number, number, number]; rough?: number; metal?: number;
  /** measured: how deep its relief is, in metres */
  deep?: number;
}
export const MATERIALS: PhotoMaterial[];
