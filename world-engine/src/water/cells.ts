import { NO_WATER } from '../land/Terrain.ts';
import type { Basin } from './basin.ts';

/** a land whose water stands at many levels */
export type Filled = Pick<Basin, 'rect' | 'ground'> & { levels: Float32Array };

/** how many of the land's cells, each way, one cell of the open water takes the place of */
const OPEN = 8;

/**
 * The height of the surface over every point of the land. Where there is no water it is carried on a little way under the
 * dry land beside it, and lies well under the ground further off.
 */
export function carried({ ground: { data, nx, nz }, levels: L }: Filled): Float32Array {
  const out = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (L[k] > NO_WATER) { out[k] = L[k]; continue; }
    let s = 0, c = 0;
    for (let v = Math.max(0, j - 2); v <= Math.min(nz - 1, j + 2); v++) for (let u = Math.max(0, i - 2); u <= Math.min(nx - 1, i + 2); u++) { const q = L[v * nx + u]; if (q > NO_WATER) { const e = 1 / (1 + (u - i) ** 2 + (v - j) ** 2); s += q * e; c += e; } }
    out[k] = c ? Math.min(s / c, data[k] - 0.015) : data[k] - 0.7;
  }
  return out;
}

/**
 * That surface as triangles on the land's own points, which makes it as true far off as it is near: a cell wherever a
 * corner is under water, and a broad one for each block of open water at one level. A broad cell is cut to meet every
 * corner of the small ones beside it, so no gap opens between them when waves lift the surface. `points` holds x, the
 * breadth of the cells round the point (as a power of two: which waves it can show) and z; `least`: the least breadth to
 * reckon with (m).
 */
export function cellsOf({ rect: [x0, z0, w, d], ground: { data, nx, nz }, levels: L }: Filled, least: number): { points: Float32Array; index: Uint32Array } {
  const dx = w / (nx - 1), dz = d / (nz - 1), cell = Math.max(dx, dz), bx = Math.ceil((nx - 1) / OPEN), bz = Math.ceil((nz - 1) / OPEN), open = new Uint8Array(bx * bz);
  const wet = (k: number) => L[k] > NO_WATER && L[k] > data[k];
  // (what is left over at the land's far edges stays in small cells)
  for (let q = 0; (q + 1) * OPEN < nz; q++) for (let p = 0; (p + 1) * OPEN < nx; p++) {
    const level = L[q * OPEN * nx + p * OPEN];
    let same = true;
    for (let j = q * OPEN; same && j <= (q + 1) * OPEN; j++) for (let i = p * OPEN; same && i <= (p + 1) * OPEN; i++) { const k = j * nx + i; same = wet(k) && Math.abs(L[k] - level) < 0.002; }
    open[q * bx + p] = same ? 1 : 0;
  }
  const at = new Int32Array(nx * nz).fill(-1), points: number[] = [], index: number[] = [], small = Math.log2(Math.max(cell, least)), broad = Math.log2(Math.max(cell * OPEN * 0.7, least));
  const vertex = (i: number, j: number, by: number) => {
    const k = j * nx + i;
    if (at[k] < 0) { at[k] = points.length / 3; points.push(x0 + i * dx, by, z0 + j * dz); }
    return at[k];
  };
  const whole = (p: number, q: number) => p < 0 || q < 0 || p >= bx || q >= bz || open[q * bx + p] === 1;
  for (let q = 0; q < bz; q++) for (let p = 0; p < bx; p++) {
    if (!open[q * bx + p]) continue;
    const i0 = p * OPEN, j0 = q * OPEN, i1 = i0 + OPEN, j1 = j0 + OPEN, edge: number[] = [];
    const along = (i: number, j: number, di: number, dj: number, plain: boolean) => { for (let s = 0; s < OPEN; s += plain ? OPEN : 1) edge.push(vertex(i + di * s, j + dj * s, broad)); };
    along(i0, j0, 0, 1, whole(p - 1, q)); along(i0, j1, 1, 0, whole(p, q + 1)); along(i1, j1, 0, -1, whole(p + 1, q)); along(i1, j0, -1, 0, whole(p, q - 1));
    const middle = vertex(i0 + OPEN / 2, j0 + OPEN / 2, broad);
    edge.forEach((v, s) => index.push(middle, v, edge[(s + 1) % edge.length]));
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (open[Math.floor(j / OPEN) * bx + Math.floor(i / OPEN)]) continue;
    const k = j * nx + i;
    if (!(wet(k) || wet(k + 1) || wet(k + nx) || wet(k + nx + 1))) continue;
    const a = vertex(i, j, small), b = vertex(i + 1, j, small), c = vertex(i, j + 1, small), e = vertex(i + 1, j + 1, small);
    index.push(a, c, b, b, c, e);
  }
  return { points: Float32Array.from(points), index: Uint32Array.from(index) };
}
