/** how sharp an edge is that stays one on most things (38 degrees, as a cosine) */
export const CREASE = Math.cos((38 * Math.PI) / 180);
/**
 * The normals of triangles that share no points (`at`: nine numbers for each), with what is round smooth: where corners lie
 * in one place, those triangles join that turn less than `crease` from each other (a cosine; 1 leaves every one flat).
 */
export function normalsOf(at, crease = CREASE) {
  const n = at.length / 3, flat = new Float32Array(n), large = new Float32Array(n / 3), out = new Float32Array(n * 3);
  for (let t = 0; t < n; t += 3) {
    const i = t * 3, ux = at[i + 3] - at[i], uy = at[i + 4] - at[i + 1], uz = at[i + 5] - at[i + 2], vx = at[i + 6] - at[i], vy = at[i + 7] - at[i + 1], vz = at[i + 8] - at[i + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1;
    flat[t] = x / l; flat[t + 1] = y / l; flat[t + 2] = z / l; large[t / 3] = l;
  }
  if (!(crease < 1)) { for (let c = 0; c < n; c++) { const t = c - (c % 3); out[c * 3] = flat[t]; out[c * 3 + 1] = flat[t + 1]; out[c * 3 + 2] = flat[t + 2]; } return out; }
  // (the corners that lie in one place, each place as a chain: a table of where the chains begin, and for each corner the next)
  const size = 2 ** Math.ceil(Math.log2(n * 2)), table = new Int32Array(size).fill(-1), next = new Int32Array(n).fill(-1), last = new Int32Array(n), first = new Int32Array(n);
  const cell = (i) => Math.round(at[i] * 2e4), same = (a, b) => cell(a * 3) === cell(b * 3) && cell(a * 3 + 1) === cell(b * 3 + 1) && cell(a * 3 + 2) === cell(b * 3 + 2);
  for (let c = 0; c < n; c++) {
    let h = Math.imul(cell(c * 3), 73856093) ^ Math.imul(cell(c * 3 + 1), 19349663) ^ Math.imul(cell(c * 3 + 2), 83492791); h = (h ^ (h >>> 15)) & (size - 1);
    while (table[h] >= 0 && !same(table[h], c)) h = (h + 1) & (size - 1);
    if (table[h] < 0) table[h] = c; else next[last[table[h]]] = c;
    first[c] = table[h]; last[first[c]] = c;
  }
  for (let c = 0; c < n; c++) {
    const t = c - (c % 3), fx = flat[t], fy = flat[t + 1], fz = flat[t + 2]; let x = 0, y = 0, z = 0;
    for (let o = first[c]; o >= 0; o = next[o]) { const q = o - (o % 3), ox = flat[q], oy = flat[q + 1], oz = flat[q + 2]; if (ox * fx + oy * fy + oz * fz > crease) { const s = large[q / 3]; x += ox * s; y += oy * s; z += oz * s; } }
    const l = Math.sqrt(x * x + y * y + z * z) || 1; out[c * 3] = x / l; out[c * 3 + 1] = y / l; out[c * 3 + 2] = z / l;
  }
  return out;
}
