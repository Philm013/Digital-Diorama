import { clamp } from '../core/math.ts';

/** a grid of square cells laid over a region, centred on the origin */
export class Grid {
  readonly nx: number;
  readonly nz: number;
  readonly cell: number;
  readonly n: number;
  constructor(nx: number, nz: number, cell: number) { this.nx = nx; this.nz = nz; this.cell = cell; this.n = nx * nz; }
  static over(width: number, depth: number, cells: number) {
    const cell = Math.max(width, depth) / cells;
    return new Grid(Math.round(width / cell) + 1, Math.round(depth / cell) + 1, cell);
  }
  get width() { return (this.nx - 1) * this.cell; }
  get depth() { return (this.nz - 1) * this.cell; }
  x(k: number) { return (k % this.nx) * this.cell - this.width / 2; }
  z(k: number) { return Math.floor(k / this.nx) * this.cell - this.depth / 2; }
  /** the vertex nearest a point (kept on the grid) */
  near(x: number, z: number) {
    const i = clamp(Math.round((x + this.width / 2) / this.cell), 0, this.nx - 1), j = clamp(Math.round((z + this.depth / 2) / this.cell), 0, this.nz - 1);
    return j * this.nx + i;
  }
  inside(x: number, z: number, margin = 0) { return Math.abs(x) <= this.width / 2 - margin && Math.abs(z) <= this.depth / 2 - margin; }
  /** a field's value at a point, evened out between the four vertices around it */
  at(f: ArrayLike<number>, x: number, z: number) {
    const fx = clamp((x + this.width / 2) / this.cell, 0, this.nx - 1.0001), fz = clamp((z + this.depth / 2) / this.cell, 0, this.nz - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * this.nx + i;
    return (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + this.nx] * (1 - u) + f[k + this.nx + 1] * u) * v;
  }
  /** how steep a height field is at a point (rise over run), measured over `r` metres each way */
  slope(h: ArrayLike<number>, x: number, z: number, r = this.cell) {
    return Math.hypot(this.at(h, x + r, z) - this.at(h, x - r, z), this.at(h, x, z + r) - this.at(h, x, z - r)) / (2 * r);
  }
  /** the vertices within a distance of a point */
  each(x: number, z: number, r: number, fn: (k: number, d: number, vx: number, vz: number) => void) {
    const { cell, nx, nz } = this, ox = this.width / 2, oz = this.depth / 2;
    const i0 = Math.max(0, Math.ceil((x - r + ox) / cell)), i1 = Math.min(nx - 1, Math.floor((x + r + ox) / cell));
    const j0 = Math.max(0, Math.ceil((z - r + oz) / cell)), j1 = Math.min(nz - 1, Math.floor((z + r + oz) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const vx = i * cell - ox, vz = j * cell - oz, d = Math.hypot(vx - x, vz - z);
      if (d <= r) fn(j * nx + i, d, vx, vz);
    }
  }
}

/** A land in square parts of about 64 m, as far as one sees from one place to the next: how much there is to come upon in each. */
export class Parts {
  readonly across: number;
  readonly count: Float32Array;
  private readonly width: number;
  private readonly depth: number;
  constructor({ width, depth }: { width: number; depth: number }) { this.width = width; this.depth = depth; this.across = Math.max(3, Math.round(Math.min(width, depth) / 64)); this.count = new Float32Array(this.across ** 2); }
  of(x: number, z: number) { const n = this.across; return clamp(Math.floor((z / this.depth + 0.5) * n), 0, n - 1) * n + clamp(Math.floor((x / this.width + 0.5) * n), 0, n - 1); }
  add(x: number, z: number, much: number) { this.count[this.of(x, z)] += much; }
  /** whether there is hardly anything in the part round a point */
  empty(x: number, z: number) { return this.count[this.of(x, z)] < 0.5; }
  /** a point somewhere in a part, or its middle */
  point(q: number, R: () => number = () => 0.5): [number, number] { const n = this.across; return [(((q % n) + R()) / n - 0.5) * this.width, ((Math.floor(q / n) + R()) / n - 0.5) * this.depth]; }
}

/** a field moved onto a finer grid of the same extent, along smooth curves (Catmull–Rom) */
export function refine(from: Grid, f: Float32Array, to: Grid) {
  const out = new Float32Array(to.n), row = new Float32Array(4), sx = (from.nx - 1) / (to.nx - 1), sz = (from.nz - 1) / (to.nz - 1);
  const curve = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  for (let j = 0; j < to.nz; j++) {
    const fz = Math.min(j * sz, from.nz - 1.0001), j0 = Math.floor(fz), v = fz - j0;
    for (let i = 0; i < to.nx; i++) {
      const fx = Math.min(i * sx, from.nx - 1.0001), i0 = Math.floor(fx), u = fx - i0;
      for (let q = 0; q < 4; q++) {
        const r = clamp(j0 + q - 1, 0, from.nz - 1) * from.nx;
        row[q] = curve(f[r + Math.max(0, i0 - 1)], f[r + i0], f[r + Math.min(from.nx - 1, i0 + 1)], f[r + Math.min(from.nx - 1, i0 + 2)], u);
      }
      out[j * to.nx + i] = curve(row[0], row[1], row[2], row[3], v);
    }
  }
  return out;
}

/** a field evened out over `r` cells (three passes of a running mean, close to a bell curve) */
export function blur(f: Float32Array, nx: number, nz: number, r: number, passes = 3) {
  if (r < 1) return f.slice();
  r = Math.round(r);
  let a = f.slice(), b = new Float32Array(f.length);
  const w = 1 / (2 * r + 1);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < nz; j++) {
      const o = j * nx;
      let s = a[o] * (r + 1);
      for (let i = 0; i < r; i++) s += a[o + Math.min(nx - 1, i)];
      for (let i = 0; i < nx; i++) { s += a[o + Math.min(nx - 1, i + r)] - (i > 0 ? a[o + Math.max(0, i - r - 1)] : a[o]); b[o + i] = s * w; }
    }
    [a, b] = [b, a];
    for (let i = 0; i < nx; i++) {
      let s = a[i] * (r + 1);
      for (let j = 0; j < r; j++) s += a[Math.min(nz - 1, j) * nx + i];
      for (let j = 0; j < nz; j++) { s += a[Math.min(nz - 1, j + r) * nx + i] - (j > 0 ? a[Math.max(0, j - r - 1) * nx + i] : a[i]); b[j * nx + i] = s * w; }
    }
    [a, b] = [b, a];
  }
  return a;
}

/** how far each vertex is from the nearest marked one, in cells (exact: Felzenszwalb & Huttenlocher's two passes) */
export function distances(marked: (k: number) => boolean, nx: number, nz: number) {
  const FAR = 1e10, m = Math.max(nx, nz), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  const out = new Float32Array(nx * nz);
  for (let k = 0; k < out.length; k++) out[k] = marked(k) ? 0 : FAR;
  const pass = (n: number) => {
    let q = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let i = 1; i < n; i++) {
      let s = (f[i] + i * i - f[v[q]] - v[q] * v[q]) / (2 * i - 2 * v[q]);
      while (s <= z[q]) { q--; s = (f[i] + i * i - f[v[q]] - v[q] * v[q]) / (2 * i - 2 * v[q]); }
      q++; v[q] = i; z[q] = s; z[q + 1] = Infinity;
    }
    q = 0;
    for (let i = 0; i < n; i++) { while (z[q + 1] < i) q++; d[i] = (i - v[q]) * (i - v[q]) + f[v[q]]; }
  };
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) f[j] = out[j * nx + i];
    pass(nz);
    for (let j = 0; j < nz; j++) out[j * nx + i] = d[j];
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) f[i] = out[j * nx + i];
    pass(nx);
    for (let i = 0; i < nx; i++) out[j * nx + i] = Math.sqrt(d[i]);
  }
  return out;
}

/** a queue that gives back the entry with the smallest key first */
export class Heap {
  private keys: Float32Array;
  private ids: Int32Array;
  size = 0;
  constructor(room: number) { this.keys = new Float32Array(room + 1); this.ids = new Int32Array(room + 1); }
  push(key: number, id: number) {
    if (this.size + 1 >= this.keys.length) {
      const keys = new Float32Array(this.keys.length * 2), ids = new Int32Array(keys.length);
      keys.set(this.keys); ids.set(this.ids); this.keys = keys; this.ids = ids;
    }
    const { keys, ids } = this;
    let i = ++this.size;
    while (i > 1 && keys[i >> 1] > key) { keys[i] = keys[i >> 1]; ids[i] = ids[i >> 1]; i >>= 1; }
    keys[i] = key; ids[i] = id;
  }
  /** the smallest key, and its entry's id from `pop` */
  get top() { return this.keys[1]; }
  pop() {
    const { keys, ids } = this, id = ids[1], key = keys[this.size], last = ids[this.size--];
    let i = 1;
    for (;;) {
      let c = i * 2;
      if (c > this.size) break;
      if (c < this.size && keys[c + 1] < keys[c]) c++;
      if (keys[c] >= key) break;
      keys[i] = keys[c]; ids[i] = ids[c]; i = c;
    }
    keys[i] = key; ids[i] = last;
    return id;
  }
}

/** the eight ways from a vertex to its neighbours: steps along x and z, and their length in cells */
export const AROUND: [number, number, number][] = [[1, 0, 1], [0, 1, 1], [-1, 0, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2]];

/** how rain runs off a height field */
export interface Runoff {
  /** the height field with every hollow filled to the brim */
  filled: Float32Array;
  /** where the water of each vertex goes next (−1: off the map or into the sea) */
  to: Int32Array;
  /** the vertices from the outlets upward: each one after the one it runs to */
  order: Int32Array;
  /** the ground whose rain passes through each vertex (m²) */
  area: Float32Array;
}

/**
 * Finds the way every drop takes to an outlet: hollows are filled from their lowest rim (priority flood, after Barnes),
 * then each vertex drains to its steepest neighbour. `luck` lets the choice between nearly equal ways vary, and `apart`
 * gives the distances between vertices that stand unevenly, so that streams do not run in the grid's eight directions.
 */
export function runoff(g: Grid, h: Float32Array, outlet: (k: number) => boolean, opts: { springs?: [number, number][]; luck?: () => number; apart?: Float32Array } = {}): Runoff {
  const { nx, nz, n, cell } = g, filled = new Float32Array(n).fill(Infinity), to = new Int32Array(n).fill(-1), order = new Int32Array(n), heap = new Heap(n);
  for (let k = 0; k < n; k++) if (outlet(k)) { filled[k] = h[k]; heap.push(h[k], k); }
  let c = 0;
  const { springs, luck, apart } = opts, done = new Uint8Array(n), EPS = 2e-4 * cell;
  while (heap.size) {
    const k = heap.pop();
    if (done[k]) continue;
    done[k] = 1; order[c++] = k;
    const i = k % nx, j = (k / nx) | 0;
    for (let q = 0; q < 8; q++) {
      const a = i + AROUND[q][0], b = j + AROUND[q][1];
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const m = b * nx + a;
      if (done[m] || filled[m] !== Infinity) continue;
      filled[m] = Math.max(h[m], filled[k] + EPS * AROUND[q][2]);
      to[m] = k;
      heap.push(filled[m], m);
    }
  }
  const area = new Float32Array(n), one = cell * cell;
  for (let q = 0; q < c; q++) {
    const k = order[q];
    if (to[k] < 0) continue;
    const i = k % nx, j = (k / nx) | 0;
    let best = 0;
    for (let w = 0; w < 8; w++) {
      const a = i + AROUND[w][0], b = j + AROUND[w][1];
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const m = b * nx + a, s = ((filled[k] - filled[m]) / (apart ? apart[k * 8 + w] : AROUND[w][2])) * (luck ? 0.8 + 0.4 * luck() : 1);
      if (s > best) { best = s; to[k] = m; }
    }
  }
  for (let q = 0; q < c; q++) area[order[q]] = one;
  if (springs) for (const [k, a] of springs) area[k] += a;
  for (let q = c - 1; q >= 0; q--) { const k = order[q]; if (to[k] >= 0) area[to[k]] += area[k]; }
  return { filled, to, order: c === n ? order : order.subarray(0, c), area };
}
