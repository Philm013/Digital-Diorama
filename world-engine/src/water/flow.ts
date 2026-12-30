import { clamp } from '../core/util.ts';

/** marks a place with no water over or near it, where the water's level is given point by point */
export const NO_WATER = -500;
/** what the flow and the water's levels are worked out on: a height grid */
export interface FlowGrid { nx: number; nz: number; dx: number; dz: number; heights: Float32Array }

/** a river that crosses land whose water stands at one level */
export interface River {
  /** the way it runs over every point of the land (m/s along x and z) */
  flow: Float32Array;
  /** on a coarser grid over the same land: whether a point lies in it, how far down its course it is (1 where it comes in, 0 where it leaves), and the points on the edge where it comes in (1) and leaves (2) */
  nx: number; nz: number; body: Uint8Array; pull: Float32Array; mouths: Uint8Array;
}

/**
 * How water moves through land that holds it at one level. Where it crosses the edge of the land in two places it is a
 * river: it runs from the opening in higher country to the one in lower country, faster where its bed narrows. Water with
 * fewer ways in or out is a pond, and stands still (null).
 */
export function riverThrough(t: FlowGrid, level: number, speed = 0.5): River | null {
  const step = Math.max(1, Math.ceil(Math.sqrt((t.nx * t.nz) / 9000))), nx = Math.floor((t.nx - 1) / step) + 1, nz = Math.floor((t.nz - 1) / step) + 1;
  if (nx < 6 || nz < 6) return null;
  const n = nx * nz, deep = new Float32Array(n);
  let wet = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const d = level - t.heights[j * step * t.nx + i * step]; if (d > 0.03) { deep[j * nx + i] = d; wet++; } }
  if (wet < 12 || wet > n * 0.75) return null;
  // walk round the edge and note each stretch that is under water, with how high its banks stand
  const edge: number[] = [];
  for (let i = 0; i < nx; i++) edge.push(i);
  for (let j = 1; j < nz; j++) edge.push(j * nx + nx - 1);
  for (let i = nx - 2; i >= 0; i--) edge.push((nz - 1) * nx + i);
  for (let j = nz - 2; j > 0; j--) edge.push(j * nx);
  const E = edge.length, dry = edge.findIndex((k) => deep[k] <= 0);
  if (dry < 0) return null;
  const mouths: { cells: number[]; bank: number }[] = [];
  let open: number[] = [];
  const close = (at: number) => {
    if (open.length > 1 && open.length < E * 0.3) {
      let bank = 0;
      for (let q = 1; q <= 4; q++) for (const k of [edge[(at + q) % E], edge[(at - open.length - 1 - q + 2 * E) % E]]) bank += t.heights[Math.floor(k / nx) * step * t.nx + (k % nx) * step] / 8;
      mouths.push({ cells: open, bank });
    }
    open = [];
  };
  for (let q = 0; q < E; q++) { const at = (dry + q) % E; if (deep[edge[at]] > 0) open.push(edge[at]); else close(at); }
  close((dry + E) % E);
  if (mouths.length < 2) return null;
  mouths.sort((a, b) => b.bank - a.bank || b.cells.length - a.cells.length);
  const body = flood(mouths[0].cells, deep, nx, nz), out = mouths.slice(1).reverse().find((m) => body[m.cells[0]]);
  if (!out) return null;
  // the pull of the river: 1 where it comes in, 0 where it leaves, and even in between (deep water carries more of it)
  const pull = new Float32Array(n), fixed = new Uint8Array(n);
  for (let k = 0; k < n; k++) pull[k] = 0.5;
  for (const k of mouths[0].cells) { pull[k] = 1; fixed[k] = 1; }
  for (const k of out.cells) { pull[k] = 0; fixed[k] = 1; }
  const carry = (a: number, b: number) => { const d = Math.min(deep[a], deep[b]); return d > 0 ? d * Math.sqrt(d) : 0; };
  for (let pass = 0; pass < 260; pass++) for (let j = 0; j < nz; j++) for (let i = (j + pass) & 1; i < nx; i += 2) {
    const k = j * nx + i;
    if (!body[k] || fixed[k]) continue;
    let s = 0, w = 0;
    if (i > 0) { const c = carry(k, k - 1); s += c * pull[k - 1]; w += c; }
    if (i < nx - 1) { const c = carry(k, k + 1); s += c * pull[k + 1]; w += c; }
    if (j > 0) { const c = carry(k, k - nx); s += c * pull[k - nx]; w += c; }
    if (j < nz - 1) { const c = carry(k, k + nx); s += c * pull[k + nx]; w += c; }
    if (w > 0) pull[k] += (s / w - pull[k]) * 1.85;
  }
  const vx = new Float32Array(n), vz = new Float32Array(n);
  let sum = 0, count = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (!body[k]) continue;
    const l = i > 0 && body[k - 1] ? k - 1 : k, r = i < nx - 1 && body[k + 1] ? k + 1 : k, u = j > 0 && body[k - nx] ? k - nx : k, d = j < nz - 1 && body[k + nx] ? k + nx : k;
    const c = Math.sqrt(deep[k]);
    vx[k] = r !== l ? (c * (pull[l] - pull[r])) / (r - l) : 0;
    vz[k] = d !== u ? (c * (pull[u] - pull[d])) / ((d - u) / nx) : 0;
    sum += Math.hypot(vx[k], vz[k]); count++;
  }
  if (!(sum > 0)) return null;
  const k0 = (speed * count) / sum, flow = new Float32Array(t.nx * t.nz * 2);
  const take = (v: Float32Array, x: number, z: number) => {
    const i = Math.min(nx - 2, Math.floor(x)), j = Math.min(nz - 2, Math.floor(z)), u = Math.min(1, x - i), w = Math.min(1, z - j), k = j * nx + i;
    return (v[k] * (1 - u) + v[k + 1] * u) * (1 - w) + (v[k + nx] * (1 - u) + v[k + nx + 1] * u) * w;
  };
  for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    let x = take(vx, i / step, j / step) * k0, z = take(vz, i / step, j / step) * k0;
    const v = Math.hypot(x, z), most = 3 * speed;
    if (v > most) { x *= most / v; z *= most / v; }
    flow[(j * t.nx + i) * 2] = x; flow[(j * t.nx + i) * 2 + 1] = z;
  }
  const ends = new Uint8Array(n);
  for (const k of mouths[0].cells) ends[k] = 1;
  for (const k of out.cells) ends[k] = 2;
  return { flow, nx, nz, body, pull, mouths: ends };
}

function flood(start: number[], deep: Float32Array, nx: number, nz: number) {
  const seen = new Uint8Array(deep.length), queue = [...start];
  for (const k of start) seen[k] = 1;
  while (queue.length) {
    const k = queue.pop()!, i = k % nx, j = Math.floor(k / nx);
    for (const q of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, j > 0 ? k - nx : -1, j < nz - 1 ? k + nx : -1]) if (q >= 0 && !seen[q] && deep[q] > 0) { seen[q] = 1; queue.push(q); }
  }
  return seen;
}

/**
 * The flow of water that stands at many levels: it runs the way its surface falls, at the speed a natural bed lets a
 * stream of its depth run (Manning's formula, n = 0.04). Level water (a lake) stands still.
 */
export function slopeFlow(t: FlowGrid, levels: Float32Array): Float32Array {
  const flow = new Float32Array(t.nx * t.nz * 2);
  // the fall over a stretch of about two metres; it ends early at a bank or at the edge of the land
  const fall = (k: number, by: number, back: number, on: number, step: number) => {
    const most = Math.max(1, Math.round(1 / step));
    let a = 0, b = 0;
    while (a < most && a < back && levels[k - (a + 1) * by] > NO_WATER) a++;
    while (b < most && b < on && levels[k + (b + 1) * by] > NO_WATER) b++;
    return a + b ? (levels[k - a * by] - levels[k + b * by]) / ((a + b) * step) : 0;
  };
  for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    const k = j * t.nx + i, d = levels[k] - t.heights[k];
    if (!(d > 0.02)) continue;
    const sx = fall(k, 1, i, t.nx - 1 - i, t.dx), sz = fall(k, t.nx, j, t.nz - 1 - j, t.dz), s = Math.hypot(sx, sz);
    if (s < 4e-4) continue;
    const v = clamp((Math.pow(d, 2 / 3) * Math.sqrt(s)) / 0.04, 0, 3.2);
    flow[k * 2] = (sx / s) * v; flow[k * 2 + 1] = (sz / s) * v;
  }
  return flow;
}
