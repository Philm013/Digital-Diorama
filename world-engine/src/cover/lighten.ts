import * as THREE from 'three';
import { rng } from '../core/util.ts';

/**
 * Plants drawn by the hundred. A plant is taken apart into its leaves (the many small pieces), its limbs (the long ones)
 * and whatever else it has. Close to the eye it is drawn as it is, its finest parts more simply; further off its limbs
 * become plain tubes, the largest first, and its leaves are gathered in clumps, each clump one or two flat cards with a
 * picture of its own leaves on them.
 */

/** triangles with a colour and a normal at every corner, nine numbers each */
interface Soup { pos: Float32Array; nor: Float32Array; col: Float32Array; tris: number }
interface Piece { tris: number[]; box: THREE.Box3 }
/** the round body of a plant's leaves: its middle, its half width and its half height */
export interface Crown { y: number; r: number; h: number; /** 0 no crown … 1 a dense one */ dense: number }
export interface Light { geometry: THREE.BufferGeometry; /** the pictures on its cards: colour to the left, the way the leaves face to the right */ cards: THREE.WebGLRenderTarget | null }
interface Leaf { soup: Soup; piece: Piece }
interface Limb { soup: Soup; piece: Piece; long: number; axis: THREE.Vector3; mid: THREE.Vector3; /** its radius */ thick: number }
/** a plant in its parts */
export interface Anatomy { leaves: Leaf[]; limbs: Limb[]; rest: (Leaf & { long: number })[]; span: number; crown: Crown; tris: number }

interface Source { geometry: THREE.BufferGeometry; material: THREE.Material }
/** coloured by its vertices alone, so that it can be drawn again in another form */
export const isPlain = (m: THREE.Material) => { const s = m as THREE.MeshStandardMaterial; return !!s.isMeshStandardMaterial && !s.map && !s.normalMap && !s.emissiveMap && !s.transparent && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile; };

function soupOf({ geometry: g, material }: Source): Soup {
  const { position: p, normal: n, color: c } = g.attributes, idx = g.index, count = idx ? idx.count : p.count, tint = (material as THREE.MeshStandardMaterial).color, by = material.vertexColors && c;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const k = idx ? idx.getX(i) : i;
    pos[i * 3] = p.getX(k); pos[i * 3 + 1] = p.getY(k); pos[i * 3 + 2] = p.getZ(k);
    if (n) { nor[i * 3] = n.getX(k); nor[i * 3 + 1] = n.getY(k); nor[i * 3 + 2] = n.getZ(k); }
    col[i * 3] = tint.r * (by ? c.getX(k) : 1); col[i * 3 + 1] = tint.g * (by ? c.getY(k) : 1); col[i * 3 + 2] = tint.b * (by ? c.getZ(k) : 1);
  }
  if (!n || (material as THREE.MeshStandardMaterial).flatShading) for (let t = 0; t < count * 3; t += 9) {
    const ax = pos[t + 3] - pos[t], ay = pos[t + 4] - pos[t + 1], az = pos[t + 5] - pos[t + 2], bx = pos[t + 6] - pos[t], by2 = pos[t + 7] - pos[t + 1], bz = pos[t + 8] - pos[t + 2], x = ay * bz - az * by2, y = az * bx - ax * bz, z = ax * by2 - ay * bx, l = Math.hypot(x, y, z) || 1;
    for (let q = 0; q < 9; q += 3) { nor[t + q] = x / l; nor[t + q + 1] = y / l; nor[t + q + 2] = z / l; }
  }
  return { pos, nor, col, tris: count / 3 };
}

/** the pieces a mesh consists of: triangles that share an edge belong together (a leaf that only touches its twig is a piece of its own) */
function piecesOf({ geometry: g }: Source, soup: Soup): Piece[] {
  const { pos, tris } = soup, n = tris * 3, idx = g.index, id = new Int32Array(n), up = new Int32Array(tris), root = (a: number) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
  g.computeBoundingBox();
  const b = g.boundingBox!, q = 4000 / Math.max(1e-3, b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
  if (idx) for (let k = 0; k < n; k++) id[k] = idx.getX(k);
  else {
    const seen = new Map<number, number>();
    for (let k = 0; k < n; k++) {
      const key = Math.round((pos[k * 3] - b.min.x) * q) * 16785409 + Math.round((pos[k * 3 + 1] - b.min.y) * q) * 4097 + Math.round((pos[k * 3 + 2] - b.min.z) * q);
      let o = seen.get(key);
      if (o === undefined) seen.set(key, (o = seen.size));
      id[k] = o;
    }
  }
  for (let t = 0; t < tris; t++) up[t] = t;
  const edges = new Map<number, number>();
  for (let t = 0; t < tris; t++) for (let e = 0; e < 3; e++) {
    const x = id[t * 3 + e], y = id[t * 3 + ((e + 1) % 3)], key = x < y ? x * 67108864 + y : y * 67108864 + x, o = edges.get(key);
    if (x === y) continue;
    if (o === undefined) edges.set(key, t); else { const r = root(o), s = root(t); if (r !== s) up[s] = r; }
  }
  const by = new Map<number, Piece>(), v = new THREE.Vector3();
  for (let t = 0; t < soup.tris; t++) {
    const r = root(t);
    let p = by.get(r);
    if (!p) by.set(r, (p = { tris: [], box: new THREE.Box3() }));
    p.tris.push(t);
    for (let o = 0; o < 3; o++) p.box.expandByPoint(v.fromArray(pos, (t * 3 + o) * 3));
  }
  return [...by.values()];
}

/** the directions a cloud of points stretches in, the longest first, and its middle */
function axesOf(points: Iterable<[number, number, number]>): { mid: THREE.Vector3; axes: [THREE.Vector3, THREE.Vector3, THREE.Vector3]; spread: [number, number, number] } {
  let n = 0, mx = 0, my = 0, mz = 0, xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
  for (const [x, y, z] of points) { n++; mx += x; my += y; mz += z; xx += x * x; yy += y * y; zz += z * z; xy += x * y; xz += x * z; yz += y * z; }
  n ||= 1; mx /= n; my /= n; mz /= n;
  const m = [[xx / n - mx * mx, xy / n - mx * my, xz / n - mx * mz], [0, yy / n - my * my, yz / n - my * mz], [0, 0, zz / n - mz * mz]], e = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  m[1][0] = m[0][1]; m[2][0] = m[0][2]; m[2][1] = m[1][2];
  // (Jacobi's method: turn the three axes until nothing is left off the diagonal)
  for (let s = 0; s < 12; s++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
    if (Math.abs(m[p][q]) < 1e-12) continue;
    const th = (m[q][q] - m[p][p]) / (2 * m[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), d = t * c;
    for (let k = 0; k < 3; k++) { const a = m[k][p], b = m[k][q]; m[k][p] = c * a - d * b; m[k][q] = d * a + c * b; }
    for (let k = 0; k < 3; k++) { const a = m[p][k], b = m[q][k]; m[p][k] = c * a - d * b; m[q][k] = d * a + c * b; }
    for (let k = 0; k < 3; k++) { const a = e[k][p], b = e[k][q]; e[k][p] = c * a - d * b; e[k][q] = d * a + c * b; }
  }
  const order = [0, 1, 2].sort((a, b) => m[b][b] - m[a][a]), axis = (k: number) => new THREE.Vector3(e[0][k], e[1][k], e[2][k]).normalize();
  return { mid: new THREE.Vector3(mx, my, mz), axes: [axis(order[0]), axis(order[1]), axis(order[2])], spread: order.map((k) => Math.sqrt(Math.max(0, m[k][k]))) as [number, number, number] };
}

/** the round body that leaves make, from the distance of each from the stem and its height */
function crownIn(out: number[], up: number[], span: number, dense: number): Crown {
  const [, far] = range(out), [lo, hi] = range(up);
  return { y: (lo + hi) / 2, r: Math.max(span * 0.08, far * 1.04), h: Math.max(span * 0.08, ((hi - lo) / 2) * 1.06), dense: Math.min(1, dense) };
}
/** the crown that photographed sprays make: cards of `geometry.userData.card` corners each (see materials/leaves.mjs), which are darker inside it as they are */
export function crownOf(sprays: THREE.BufferGeometry[]): Crown {
  const out: number[] = [], up: number[] = [];
  for (const { attributes: { position: p }, userData: { card } } of sprays) for (let k = card >> 1; k < p.count; k += card) { out.push(Math.hypot(p.getX(k), p.getZ(k))); up.push(p.getY(k)); }
  return crownIn(out, up, up.reduce((a, y) => Math.max(a, y), 0.1), Math.min(0.55, out.length / 160));
}
/**
 * The shade inside a plant, for where it is drawn without shadows: a copy of a part of it, its colours darker the less of
 * the sky shows from there. Its leaves are taken as a haze that thins the light on its way in, from above and from four
 * sides, in a grid as tall as the plant. `whole`: how much of their light the leaves that are seen keep between them.
 */
export function shadeIn(parts: THREE.BufferGeometry[], { r, y0, y1 }: { r: number; y0: number; y1: number }, whole: number): (g: THREE.BufferGeometry) => THREE.BufferGeometry {
  const cell = Math.max(y1 - y0, 2 * r, 0.1) / 44, nx = Math.ceil((2 * r) / cell) + 3, ny = Math.ceil((y1 - y0) / cell) + 3, flat = nx * nx, leaf = new Float32Array(flat * ny), sky = new Float32Array(flat * ny);
  const at = (v: number, from: number, n: number) => Math.max(1, Math.min(n - 2, Math.floor((v - from) / cell) + 1)), spot = (x: number, y: number, z: number) => at(y, y0, ny) * flat + at(z, -r, nx) * nx + at(x, -r, nx);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), mid = new THREE.Vector3();
  for (const { index: ix, attributes: { position: p }, userData: { card } } of parts) for (let t = 0, n = ix ? ix.count : p.count; t < n; t += 3) {
    a.fromBufferAttribute(p, ix ? ix.getX(t) : t); b.fromBufferAttribute(p, ix ? ix.getX(t + 1) : t + 1); c.fromBufferAttribute(p, ix ? ix.getX(t + 2) : t + 2);
    mid.copy(a).add(b).add(c).divideScalar(3);
    // (half of what it covers lies across the light, and half of a card with leaves on it is open)
    leaf[spot(mid.x, mid.y, mid.z)] += (b.sub(a).cross(c.sub(a)).length() / 2) * (card ? 0.25 : 0.5) / (cell * cell);
  }
  for (const [dx, dz, share] of [[0, 0, 0.28], [1, 0, 0.18], [-1, 0, 0.18], [0, 1, 0.18], [0, -1, 0.18]]) {
    const step = dz * nx + dx, long = dx || dz ? Math.SQRT2 : 1;
    let over = new Float32Array(flat).fill(1), here = new Float32Array(flat).fill(1);
    for (let j = ny - 1; j >= 0; j--) {
      for (let k = 1; k < nx - 1; k++) for (let i = 1; i < nx - 1; i++) { const q = k * nx + i, o = j * flat + q; here[q] = j < ny - 1 ? over[q + step] * Math.exp(-leaf[o + flat + step] * long) : 1; sky[o] += share * here[q] * Math.exp(-leaf[o] * long * 0.5); }
      [over, here] = [here, over];
    }
  }
  // (the more of the sky a leaf sees, the more often it is seen itself)
  let seen = 0, light = 0;
  for (let q = 0; q < leaf.length; q++) if (leaf[q]) { const w = leaf[q] * sky[q]; seen += w; light += w * (DIM + (1 - DIM) * sky[q]); }
  const gain = light ? (whole * seen) / light : 1;
  return (g) => {
    const { position: p, color: was } = g.attributes, out = new THREE.BufferGeometry(), col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const s = gain * (DIM + (1 - DIM) * sky[spot(p.getX(i), p.getY(i), p.getZ(i))]); col[i * 3] = s * (was ? was.getX(i) : 1); col[i * 3 + 1] = s * (was ? was.getY(i) : 1); col[i * 3 + 2] = s * (was ? was.getZ(i) : 1); }
    out.setIndex(g.index);
    for (const [name, v] of Object.entries(g.attributes)) out.setAttribute(name, v);
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.userData = g.userData;
    return out;
  };
}
/** what a leaf has of the light where no sky shows at all, next to one in the open */
const DIM = 0.4;
/** at most so many of the sprays, each as one flat square, and so much larger that they cover about as much as all of them do */
export function fewer(g: THREE.BufferGeometry, most: number): THREE.BufferGeometry {
  const { position: p, normal: n, color: c, uv } = g.attributes, card = g.userData.card as number, count = p.count / card, keep = Math.min(count, most), grow = Math.min(2.1, Math.sqrt(count / keep) * 0.97), four = [0, 2, card - 1, card - 3];
  const pos: number[] = [], nor: number[] = [], col: number[] = [], at: number[] = [], idx: number[] = [], mid = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    if (Math.floor(((i + 1) * keep) / count) === Math.floor((i * keep) / count)) continue;
    const a = pos.length / 3;
    mid.setScalar(0);
    for (const q of four) mid.add(v.fromBufferAttribute(p, i * card + q).multiplyScalar(0.25));
    for (const q of four) {
      const k = i * card + q;
      v.fromBufferAttribute(p, k).sub(mid).multiplyScalar(grow).add(mid);
      pos.push(v.x, v.y, v.z); nor.push(n.getX(k), n.getY(k), n.getZ(k)); col.push(c.getX(k), c.getY(k), c.getZ(k)); at.push(uv.getX(k), uv.getY(k));
    }
    idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  const out = new THREE.BufferGeometry();
  for (const [key, list, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', at, 2]] as const) out.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
  out.setIndex(idx);
  out.userData.card = 4;
  return out;
}

/** what a light model is put together from */
class Body {
  pos: number[] = []; nor: number[] = []; col: number[] = []; uv: number[] = []; idx: number[] = [];
  get n() { return this.pos.length / 3; }
  add(p: THREE.Vector3, n: THREE.Vector3, c: ArrayLike<number>, u = -1, v = -1) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c[0], c[1], c[2]); this.uv.push(u, v); return this.n - 1; }
}

function* corners(s: Soup, tris: number[]): Generator<[number, number, number]> { for (const t of tris) for (let o = 0; o < 3; o++) { const k = (t * 3 + o) * 3; yield [s.pos[k], s.pos[k + 1], s.pos[k + 2]]; } }

/** the size of the skin some triangles make */
function areaOf({ pos }: Soup, tris: number[]): number {
  let a = 0;
  for (const t of tris) {
    const k = t * 9, x = pos[k + 3] - pos[k], y = pos[k + 4] - pos[k + 1], z = pos[k + 5] - pos[k + 2], u = pos[k + 6] - pos[k], v = pos[k + 7] - pos[k + 1], w = pos[k + 8] - pos[k + 2];
    a += Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2;
  }
  return a;
}

/** a limb as a plain tube along its length: how thick it is and where it bends, in a few places */
function tube(body: Body, { soup: s, piece: p, axis, mid, thick }: Limb, sides: number, steps: number) {
  let lo = Infinity, hi = -Infinity;
  const v = new THREE.Vector3();
  for (const c of corners(s, p.tris)) { const d = v.fromArray(c).sub(mid).dot(axis); lo = Math.min(lo, d); hi = Math.max(hi, d); }
  const at = Array.from({ length: steps }, () => ({ n: 0, p: new THREE.Vector3(), r: 0, c: [0, 0, 0] })), slot = (d: number) => Math.min(steps - 1, Math.floor(((d - lo) / Math.max(1e-6, hi - lo)) * steps));
  for (const t of p.tris) for (let o = 0; o < 3; o++) { const k = (t * 3 + o) * 3, a = at[slot(v.fromArray(s.pos, k).sub(mid).dot(axis))]; a.n++; a.p.add(v.fromArray(s.pos, k)); for (let q = 0; q < 3; q++) a.c[q] += s.col[k + q]; }
  const some = at.filter((a) => a.n > 2);
  if (some.length < 2) return;
  for (const a of some) { a.p.divideScalar(a.n); for (let q = 0; q < 3; q++) a.c[q] /= a.n; }
  for (const t of p.tris) for (let o = 0; o < 3; o++) { const k = (t * 3 + o) * 3, a = at[slot(v.fromArray(s.pos, k).sub(mid).dot(axis))]; if (a.n > 2) { v.fromArray(s.pos, k).sub(a.p); a.r += v.addScaledVector(axis, -v.dot(axis)).length() / a.n; } }
  // its two ends reach as far as the limb does
  const first = some[0], last = some[some.length - 1], ends: [typeof first, number][] = [[first, lo], [last, hi]];
  for (const [a, d] of ends) a.p.addScaledVector(axis, d - v.copy(a.p).sub(mid).dot(axis));
  const side = new THREE.Vector3(Math.abs(axis.x) < 0.8 ? 1 : 0, Math.abs(axis.x) < 0.8 ? 0 : 1, 0).cross(axis).normalize(), other = new THREE.Vector3().crossVectors(axis, side), base = body.n, out = new THREE.Vector3();
  some.forEach((a, i) => { for (let q = 0; q < sides; q++) { const w = (q / sides) * Math.PI * 2; out.copy(side).multiplyScalar(Math.cos(w)).addScaledVector(other, Math.sin(w)); body.add(v.copy(a.p).addScaledVector(out, Math.min(a.r, thick * 1.7) * (i === some.length - 1 ? 0.6 : 1.1)), out, a.c); } });
  for (let i = 0; i < some.length - 1; i++) for (let q = 0; q < sides; q++) { const a = base + i * sides + q, b = base + i * sides + ((q + 1) % sides); body.idx.push(a, b, a + sides, b, b + sides, a + sides); }
}

/** anything else on a coarser net: corners that share a cell of it become one */
function coarser(body: Body, s: Soup, tris: number[], span: number, most: number) {
  let cell = span * 0.006, faces: number[] = [], sum: number[][] = [];
  for (let q = 0; q < 12; q++, cell *= 1.35) {
    const map = new Map<string, number>(), had = new Set<string>();
    faces = []; sum = [];
    const corner = (k: number) => {
      const key = `${Math.round(s.pos[k] / cell)},${Math.round(s.pos[k + 1] / cell)},${Math.round(s.pos[k + 2] / cell)}`;
      let m = map.get(key);
      if (m === undefined) { map.set(key, (m = sum.length)); sum.push(new Array(10).fill(0)); }
      const a = sum[m];
      a[0]++; for (let c = 0; c < 3; c++) { a[1 + c] += s.pos[k + c]; a[4 + c] += s.nor[k + c]; a[7 + c] += s.col[k + c]; }
      return m;
    };
    for (const t of tris) {
      const a = corner(t * 9), b = corner(t * 9 + 3), c = corner(t * 9 + 6);
      if (a === b || b === c || a === c) continue;
      const key = [a, b, c].sort((x, y) => x - y).join();
      if (!had.has(key)) { had.add(key); faces.push(a, b, c); }
    }
    if (faces.length / 3 <= most) break;
  }
  const base = body.n;
  for (const a of sum) { const l = Math.hypot(a[4], a[5], a[6]) || 1; body.add(new THREE.Vector3(a[1] / a[0], a[2] / a[0], a[3] / a[0]), new THREE.Vector3(a[4] / l, a[5] / l, a[6] / l), [a[7] / a[0], a[8] / a[0], a[9] / a[0]]); }
  for (const f of faces) body.idx.push(base + f);
}

/** gathers points round `k` middles, each going to the one nearest to it */
function clump(at: Float32Array, k: number): { own: Int32Array; mid: Float32Array } {
  const n = at.length / 3, R = rng(7), mid = new Float32Array(k * 3), own = new Int32Array(n), sum = new Float32Array(k * 4);
  // (the first middles are spread out: each is the point furthest from those before it, of a few drawn at random)
  for (let c = 0; c < k; c++) {
    let best = 0, far = -1;
    for (let q = 0; q < 8; q++) { const i = Math.floor(R() * n) * 3; let d = Infinity; for (let o = 0; o < c; o++) d = Math.min(d, (at[i] - mid[o * 3]) ** 2 + (at[i + 1] - mid[o * 3 + 1]) ** 2 + (at[i + 2] - mid[o * 3 + 2]) ** 2); if (d > far) { far = d; best = i; } }
    mid.set(at.subarray(best, best + 3), c * 3);
  }
  for (let turn = 0; turn < 6; turn++) {
    sum.fill(0);
    for (let i = 0; i < n; i++) {
      const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2];
      let best = 0, d0 = Infinity;
      for (let c = 0; c < k; c++) { const dx = x - mid[c * 3], dy = y - mid[c * 3 + 1], dz = z - mid[c * 3 + 2], d = dx * dx + dy * dy + dz * dz; if (d < d0) { d0 = d; best = c; } }
      own[i] = best;
      sum[best * 4] += x; sum[best * 4 + 1] += y; sum[best * 4 + 2] += z; sum[best * 4 + 3]++;
    }
    for (let c = 0; c < k; c++) if (sum[c * 4 + 3]) for (let q = 0; q < 3; q++) mid[c * 3 + q] = sum[c * 4 + q] / sum[c * 4 + 3];
  }
  return { own, mid };
}

const bakeMaterial = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, blending: THREE.NoBlending, toneMapped: false, vertexColors: true, defines: {},
  vertexShader: 'attribute vec3 aFace; varying vec3 vC, vN; varying float vForm; void main() { vC = color; vN = aFace; vForm = step(0.0, position.x); gl_Position = vec4(position, 1.0); }',
  fragmentShader: 'varying vec3 vC, vN; varying float vForm; void main() { gl_FragColor = vec4(vForm > 0.5 ? normalize(vN) * (gl_FrontFacing ? 0.5 : -0.5) + 0.5 : sqrt(clamp(vC, 0.0, 1.0)), 1.0); }',
});
const bakeEye = new THREE.Camera();

interface Card { mid: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; out: THREE.Vector3; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; tris: [Soup, number][] }

/** clumps of leaves, with the twigs among them, as cards; their pictures are drawn all at once, each clump into a corner of its own */
function cardsOf(renderer: THREE.WebGLRenderer, body: Body, leaves: Leaf[], twigs: Leaf[], clumps: number, side: number): THREE.WebGLRenderTarget {
  const at = new Float32Array(leaves.length * 3), v = new THREE.Vector3();
  leaves.forEach((l, i) => l.piece.box.getCenter(v).toArray(at, i * 3));
  const { own, mid: heart } = clump(at, clumps), of: [Soup, number][][] = Array.from({ length: clumps }, () => []), cards: Card[] = [];
  leaves.forEach((l, i) => { for (const t of l.piece.tris) of[own[i]].push([l.soup, t]); });
  // (a twig may run through several clumps: each stretch of it goes to the nearest)
  for (const { soup, piece } of twigs) for (const t of piece.tris) {
    const k = t * 9, x = soup.pos[k], y = soup.pos[k + 1], z = soup.pos[k + 2];
    let best = 0, d0 = Infinity;
    for (let c = 0; c < clumps; c++) { const d = (x - heart[c * 3]) ** 2 + (y - heart[c * 3 + 1]) ** 2 + (z - heart[c * 3 + 2]) ** 2; if (d < d0) { d0 = d; best = c; } }
    if (of[best].length) of[best].push([soup, t]);
  }
  for (const tris of of) {
    if (!tris.length) continue;
    const pts = function* (): Generator<[number, number, number]> { for (const [s, t] of tris) for (let o = 0; o < 9; o += 3) yield [s.pos[t * 9 + o], s.pos[t * 9 + o + 1], s.pos[t * 9 + o + 2]]; }, { mid, axes: [a, b, c], spread } = axesOf(pts());
    // a flat spray of leaves needs one card; a round clump two that cross
    for (const [right, up] of spread[2] > spread[1] * 0.42 ? [[a, b], [a, c]] : [[a, b]]) {
      const n = new THREE.Vector3().crossVectors(right, up), card: Card = { mid, right, up, out: n, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity, tris };
      for (const p of pts()) { v.fromArray(p).sub(mid); const x = v.dot(right), y = v.dot(up), z = v.dot(n); card.x0 = Math.min(card.x0, x); card.x1 = Math.max(card.x1, x); card.y0 = Math.min(card.y0, y); card.y1 = Math.max(card.y1, y); card.z0 = Math.min(card.z0, z); card.z1 = Math.max(card.z1, z); }
      cards.push(card);
    }
  }
  // ---- a place on the sheet for each card: rows of cards of about one height
  cards.sort((p, q) => q.y1 - q.y0 - (p.y1 - p.y0));
  const area = cards.reduce((a, c) => a + (c.x1 - c.x0) * (c.y1 - c.y0), 0), spots: [number, number][] = [], gap = 3;
  let density = Math.sqrt((side * side) / Math.max(1e-6, area));
  for (let q = 0; q < 40; q++, density *= 0.95) {
    let x = gap, y = gap, row = 0, ok = true;
    spots.length = 0;
    for (const c of cards) {
      const w = Math.ceil((c.x1 - c.x0) * density) + gap, h = Math.ceil((c.y1 - c.y0) * density) + gap;
      if (x + w > side) { x = gap; y += row; row = 0; }
      if (w > side || y + h > side) { ok = false; break; }
      spots.push([x, y]); x += w; row = Math.max(row, h);
    }
    if (ok) break;
  }
  const total = cards.reduce((a, c) => a + c.tris.length, 0), pos = new Float32Array(total * 18), col = new Float32Array(total * 18), face = new Float32Array(total * 18);
  let o = 0;
  cards.forEach((c, i) => {
    const [px, py] = spots[i] ?? [0, 0], deep = Math.max(1e-4, c.z1 - c.z0);
    for (const half of [0, 1]) for (const [s, t] of c.tris) for (let q = 0; q < 9; q += 3, o += 3) {
      const k = t * 9 + q;
      v.set(s.pos[k], s.pos[k + 1], s.pos[k + 2]).sub(c.mid);
      pos[o] = (px + (v.dot(c.right) - c.x0) * density) / side - 1 + half; pos[o + 1] = ((py + (v.dot(c.up) - c.y0) * density) / side) * 2 - 1; pos[o + 2] = 0.9 - ((v.dot(c.out) - c.z0) / deep) * 1.8;
      for (let e = 0; e < 3; e++) { col[o + e] = s.col[k + e]; face[o + e] = s.nor[k + e]; }
    }
    // the card itself
    const base = body.n, u0 = px / side, u1 = (px + (c.x1 - c.x0) * density) / side, v0 = py / side, v1 = (py + (c.y1 - c.y0) * density) / side;
    for (const [x, y, uu, vv] of [[c.x0, c.y0, u0, v0], [c.x1, c.y0, u1, v0], [c.x1, c.y1, u1, v1], [c.x0, c.y1, u0, v1]]) body.add(v.copy(c.mid).addScaledVector(c.right, x).addScaledVector(c.up, y), c.out, [1, 1, 1], uu, vv);
    body.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aFace', new THREE.BufferAttribute(face, 3));
  // (where nothing is drawn both the colour and the cover are nought, so that averages come out weighted by cover)
  const sheet = new THREE.WebGLRenderTarget(side * 2, side, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), mesh = new THREE.Mesh(g, bakeMaterial);
  mesh.frustumCulled = false;
  sheet.texture.anisotropy = 2;
  const was = { target: renderer.getRenderTarget(), clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), auto: renderer.autoClear, xr: renderer.xr.enabled };
  renderer.xr.enabled = false; renderer.autoClear = true; renderer.setClearColor('#000000', 0);
  renderer.setRenderTarget(sheet);
  renderer.render(mesh, bakeEye);
  renderer.setRenderTarget(was.target);
  renderer.setClearColor(was.clear, was.alpha); renderer.autoClear = was.auto; renderer.xr.enabled = was.xr;
  g.dispose();
  return sheet;
}

/** the middle range of some numbers: all but the outermost few */
function range(v: number[]): [number, number] { v.sort((a, b) => a - b); return [v[Math.floor(v.length * 0.03)], v[Math.ceil(v.length * 0.97) - 1]]; }

/** the numbers of a body in a compact form: thousands of plants' worth of them stay in memory */
function geometryOf(b: Body): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = b.n, nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), byte = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 127), word = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 65535);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { nor[i * 4 + c] = byte(b.nor[i * 3 + c]); col[i * 4 + c] = word(b.col[i * 3 + c]); }
  for (let i = 0; i < n; i++) col[i * 4 + 3] = 65535;
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  g.setIndex(b.idx);
  return g;
}

/** what a corner belongs to, where there is no picture: a limb, or a leaf (light shines through those) */
const WOOD = -1, LEAF = -2;
/** triangles as they are */
function plain(body: Body, s: Soup, tris: number[], of = WOOD) {
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (const t of tris) for (let q = 0; q < 9; q += 3) body.idx.push(body.add(p.fromArray(s.pos, t * 9 + q), n.fromArray(s.nor, t * 9 + q), s.col.subarray(t * 9 + q, t * 9 + q + 3), of, of));
}

/** a leaf as two triangles, folded along its middle */
function blade(body: Body, { soup: s, piece: p }: Leaf) {
  const { mid, axes: [a, b, c] } = axesOf(corners(s, p.tris)), v = new THREE.Vector3(), n = new THREE.Vector3(), col = [0, 0, 0];
  let long = 0, wide = 0;
  for (const q of corners(s, p.tris)) { v.fromArray(q).sub(mid); long = Math.max(long, Math.abs(v.dot(a))); wide = Math.max(wide, Math.abs(v.dot(b))); }
  for (const t of p.tris) for (let q = 0; q < 9; q += 3) { v.fromArray(s.nor, t * 9 + q); n.addScaledVector(v, v.dot(c) < 0 ? -1 : 1); for (let e = 0; e < 3; e++) col[e] += s.col[t * 9 + q + e] / (p.tris.length * 3); }
  // (the way most of its triangles face)
  if (n.lengthSq() < 1e-6) n.copy(c); else n.normalize();
  const first = v.fromArray(s.nor, p.tris[0] * 9).dot(n) < 0 ? -1 : 1, base = body.n, tilt = new THREE.Vector3();
  n.multiplyScalar(first);
  for (const [x, y] of [[-1, 0], [0.05, 1], [1, 0], [0.05, -1]]) body.add(v.copy(mid).addScaledVector(a, x * long).addScaledVector(b, y * wide).addScaledVector(n, Math.abs(y) * wide * 0.3), tilt.copy(n).addScaledVector(b, -y * 0.35).normalize(), col, LEAF, LEAF);
  const up = new THREE.Vector3().crossVectors(a, b).dot(n) > 0;
  body.idx.push(...(up ? [base, base + 2, base + 1, base, base + 3, base + 2] : [base, base + 1, base + 2, base, base + 2, base + 3]));
}

/**
 * Takes a plant apart. `full` is how much leaf its crown should have, as a multiple of the crown's outline (a wood in
 * summer has about three): leaves that are too few for it grow, up to twice their size. `green` is how much its thinnest
 * twigs share the colour of the leaves (a willow's withes do). `bare` takes the leaves off.
 */
export function takeApart(parts: Source[], full = 0, green = 0, bare = false): Anatomy {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const p of parts) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox!); }
  const size = box.getSize(new THREE.Vector3()), span = Math.max(size.x, size.y, size.z) || 1, leaves: Leaf[] = [], limbs: Limb[] = [], rest: Anatomy['rest'] = [];
  let tris = 0;
  for (const part of parts) {
    // (a mesh of foliage alone has no twigs in it to tell from the leaves)
    const soup = soupOf(part), pieces = piecesOf(part, soup), bark = part.material.name === 'bark', foliage = part.material.name === 'leaves';
    tris += soup.tris;
    for (const piece of pieces) {
      const s = piece.box.getSize(v), long = Math.max(s.x, s.y, s.z), { mid, axes, spread } = axesOf(corners(soup, piece.tris));
      // (a leaf is small and flat; a twig is as thick one way as the other)
      if (!bark && pieces.length > 30 && piece.tris.length <= 24 && long < span * 0.3 && (foliage || piece.tris.length <= 4 || spread[2] < spread[1] * 0.55)) { if (bare) tris -= piece.tris.length; else leaves.push({ soup, piece }); }
      else {
        // (a limb is slender, a trunk with a wide foot less so: a seed head or a cone keeps the shape it has)
        const reach = spread[0] * 3.4, thick = areaOf(soup, piece.tris) / (reach * 6.2), slender = long > span * 0.3 ? 0.6 : 1;
        if (spread[0] > spread[1] * 3.2 * slender && piece.tris.length > 8 && reach > thick * 12 * slender) limbs.push({ soup, piece, long: reach, axis: axes[0].y < 0 ? axes[0].negate() : axes[0], mid, thick });
        else rest.push({ soup, piece, long });
      }
    }
  }
  limbs.sort((a, b) => b.long * b.thick - a.long * a.thick);
  let crown: Crown = { y: box.max.y / 2, r: Math.max(size.x, size.z) / 2, h: size.y / 2, dense: 0 };
  if (leaves.length) {
    crown = crownIn(leaves.map((l) => Math.hypot(l.piece.box.getCenter(v).x, v.z)), leaves.map((l) => l.piece.box.getCenter(v).y), span, leaves.length / 500);
    if (full) {
      const area = leaves.reduce((a, l) => a + areaOf(l.soup, l.piece.tris), 0), tone = [0, 0, 0], n = leaves.reduce((a, l) => a + l.piece.tris.length * 3, 0);
      for (const { soup: { col }, piece } of leaves) for (const t of piece.tris) for (let q = 0; q < 9; q++) tone[q % 3] += col[t * 9 + q] / n;
      if (green) for (const { soup: { col }, piece, thick } of limbs) if (thick < span * 0.004) for (const t of piece.tris) for (let q = 0; q < 9; q++) col[t * 9 + q] += (tone[q % 3] - col[t * 9 + q]) * green;
      const grow = Math.min(2, Math.max(1, Math.sqrt((full * Math.PI * crown.r * crown.h) / Math.max(1e-6, area))));
      if (grow > 1.02) for (const { soup: { pos }, piece } of leaves) {
        piece.box.getCenter(v);
        for (const t of piece.tris) for (let q = 0; q < 9; q += 3) for (let c = 0; c < 3; c++) { const k = t * 9 + q + c, m = v.getComponent(c); pos[k] = m + (pos[k] - m) * grow; }
        piece.box.min.sub(v).multiplyScalar(grow).add(v); piece.box.max.sub(v).multiplyScalar(grow).add(v);
      }
    }
  }
  return { leaves, limbs, rest: rest.sort((a, b) => b.long - a.long), span, crown, tris };
}

/** the plant for close by, in no more than about `most` triangles: twigs become thinner tubes, or go; intricate leaves become plain ones */
export function whole({ leaves, limbs, rest, span, tris }: Anatomy, most: number): THREE.BufferGeometry {
  const body = new Body(), fits = tris <= most, simple = !fits && leaves.some((l) => l.piece.tris.length > 4), leafTris = simple ? leaves.length * 2 : leaves.reduce((a, l) => a + l.piece.tris.length, 0);
  let left = Math.max(most * 0.3, most - leafTris), i = 0;
  const other = (some: typeof rest) => { for (const { soup, piece } of some) { if (!fits && left < 0) break; plain(body, soup, piece.tris); left -= piece.tris.length; } };
  other(rest.filter((r) => r.long > span * 0.06));
  for (; i < limbs.length && (fits || left - limbs[i].piece.tris.length > most * 0.12); i++) { plain(body, limbs[i].soup, limbs[i].piece.tris); left -= limbs[i].piece.tris.length; }
  for (; i < limbs.length && left > 0; i++) { const l = limbs[i], steps = l.long > l.thick * 100 ? 5 : 3; tube(body, l, 3, steps); left -= 6 * (steps - 1); }
  other(rest.filter((r) => r.long <= span * 0.06));
  // (more leaves than there is room for: one in so many is left out)
  const keep = Math.min(1, (most * 1.4) / Math.max(1, leafTris));
  let owed = 0;
  for (const l of leaves) { owed += keep; if (owed < 1) continue; owed -= 1; if (simple && l.piece.tris.length > 4) blade(body, l); else plain(body, l.soup, l.piece.tris, LEAF); }
  return geometryOf(body);
}

/** the plant for the middle distance. `wood` and `leaf` are the triangles its limbs and its leaves may take, `side` the size of the sheet its cards are drawn on. */
export function lighten(renderer: THREE.WebGLRenderer, { leaves, limbs, rest, span }: Anatomy, o: { wood: number; leaf: number; side: number }): Light {
  const body = new Body(), some = rest.filter((r) => !leaves.length || r.long > span * 0.05), others = some.reduce((a, r) => a + r.piece.tris.length, 0);
  let left = o.wood * (leaves.length ? 1 : 2.5), cards: THREE.WebGLRenderTarget | null = null, drawn = 0;
  for (const [i, l] of limbs.entries()) {
    const main = i === 0 || l.thick > limbs[0].thick * 0.6, sides = main ? 6 : 3, steps = Math.max(2, Math.min(main ? 8 : 5, Math.round((l.long / span) * 9))), cost = sides * 2 * (steps - 1);
    if (cost > left) break;
    left -= cost; drawn++;
    tube(body, l, sides, steps);
  }
  for (const soup of new Set(some.map((r) => r.soup))) { const tris = some.filter((r) => r.soup === soup).flatMap((r) => r.piece.tris); coarser(body, soup, tris, span, Math.max(60, (left + (leaves.length ? 0 : o.leaf)) * (tris.length / others))); }
  if (leaves.reduce((a, l) => a + l.piece.tris.length, 0) <= o.leaf) for (const l of leaves) plain(body, l.soup, l.piece.tris, LEAF);
  else cards = cardsOf(renderer, body, leaves, [...limbs.slice(drawn), ...rest.filter((r) => r.long <= span * 0.05)], Math.round(Math.max(18, Math.min(o.leaf / 4, leaves.length / 6))), o.side);
  return { geometry: geometryOf(body), cards };
}
