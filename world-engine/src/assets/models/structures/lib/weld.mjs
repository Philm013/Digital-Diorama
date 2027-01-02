/*
 * The weld: turns lists of pieces ({ g: a shape, c: a tone }) into one mesh. Every piece keeps what the light and the
 * photographs need to know about it (attributes `face` and `surf`, see materials/dress.mjs): where a point is on its own
 * face in metres, along the grain and across it; how far the edges are, which are rounded and worn; its material; a seed,
 * so that no two boards match. What stands still is then shaded as a whole: corners, eaves, porches and rooms get less
 * of the sky, and walls are splashed with dirt near the ground.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { MATERIALS, NUMBER } from '../../../../materials/library.mjs';
import { mark } from '../../../../materials/marks.mjs';

const K = 0x1000000, OPEN = 500, CREASE = Math.cos((34 * Math.PI) / 180);
/** A tone is a colour together with its material, in one number: the colour in 24 bits, the material's number above. */
export const as = (tone, id) => (tone & 0xffffff) + (NUMBER[id] ?? 0) * K;
export const materialOf = (tone) => Math.floor(tone / K);
const LAID = [0, ...MATERIALS.map((m) => (m.laid ? m.size : 0))];

/** A flat piece: a convex outline [x, y] from z0 to z1 (a number, or a planar function of x and y). */
export class Slab {
  constructor(poly, z0, z1, caps, how) { this.poly = poly; this.z0 = z0; this.z1 = z1; this.caps = caps; this.how = how; this.m = null; this.warp = null; }
  applyMatrix4(m) { if (this.m) this.m.premultiply(m); else this.m = m.clone(); return this; }
  translate(x, y, z) { return this.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, z)); }
  rotateX(a) { return this.applyMatrix4(new THREE.Matrix4().makeRotationX(a)); }
  rotateY(a) { return this.applyMatrix4(new THREE.Matrix4().makeRotationY(a)); }
  rotateZ(a) { return this.applyMatrix4(new THREE.Matrix4().makeRotationZ(a)); }
  scale(x, y, z) { return this.applyMatrix4(new THREE.Matrix4().makeScale(x, y, z)); }
  clone() { const s = new Slab(this.poly, this.z0, this.z1, this.caps, this.how); s.m = this.m?.clone() ?? null; s.warp = this.warp; return s; }
  dispose() {}
  computeBoundingBox() {
    const b = (this.boundingBox = new THREE.Box3()), v = new THREE.Vector3();
    for (const [x, y] of this.poly) for (const z of [this.z0, typeof this.z1 === 'function' ? this.z1(x, y) : this.z1]) { v.set(...(this.warp ? this.warp(x, y, z) : [x, y, z])); if (this.m) v.applyMatrix4(this.m); b.expandByPoint(v); }
  }
}

/** Bends pieces: `fn(x, y, z)` gives each point's new place. */
export function bend(list, fn) {
  for (const { g } of list) {
    if (g instanceof Slab) { const was = g.warp; g.warp = was ? (x, y, z) => fn(...was(x, y, z)) : fn; continue; }
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) a.setXYZ(i, ...fn(a.getX(i), a.getY(i), a.getZ(i)));
    g.deleteAttribute('normal');
  }
  return list;
}

/** A rectangle's middle, the way of its longer side and half its size each way; null for any other outline. */
function rectangle(p) {
  if (p.length !== 4) return null;
  const ax = p[1][0] - p[0][0], ay = p[1][1] - p[0][1], bx = p[3][0] - p[0][0], by = p[3][1] - p[0][1], la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
  if (Math.abs(ax * bx + ay * by) > 1e-3 * la * lb || Math.hypot(p[2][0] - p[1][0] - bx, p[2][1] - p[1][1] - by) > 1e-3) return null;
  const o = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2];
  return la >= lb ? { o, u: [ax / la, ay / la], ha: la / 2, hb: lb / 2 } : { o, u: [bx / lb, by / lb], ha: lb / 2, hb: la / 2 };
}

class Weld {
  constructor(least = 0) {
    this.least = least; this.n = 0; this.t = 0; this.pieces = [];
    this.P = new Float32Array(3 << 13); this.N = new Float32Array(3 << 13); this.F = new Float32Array(4 << 13); this.W = new Uint32Array(1 << 13); this.I = new Uint32Array(3 << 13);
  }
  more(a) { const b = new a.constructor(a.length * 2); b.set(a); return b; }
  /** a corner: its place, the way it faces, and where it is on its face */
  v(x, y, z, nx, ny, nz, a, b, ha, hb) {
    const n = this.n++, i = n * 3, k = n * 4;
    if (n >= this.W.length) { this.P = this.more(this.P); this.N = this.more(this.N); this.F = this.more(this.F); this.W = this.more(this.W); }
    const P = this.P, N = this.N, F = this.F;
    P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = nx; N[i + 1] = ny; N[i + 2] = nz;
    if (this.laid) { // a laid pattern runs on over the whole building: along the wall, and up it
      const l = Math.hypot(nx, nz); let tx = 1, tz = 0; if (l > 0.2) { tx = nz / l; tz = -nx / l; }
      a = x * tx + z * tz; b = x * (ny * tz) + y * (nz * tx - nx * tz) - z * (ny * tx); ha = hb = 0;
    }
    F[k] = a; F[k + 1] = b; F[k + 2] = ha; F[k + 3] = hb; this.W[n] = this.pieces.length - 1;
    return n;
  }
  tri(a, b, c) {
    if (this.t + 3 > this.I.length) this.I = this.more(this.I);
    this.I[this.t++] = a; this.I[this.t++] = b; this.I[this.t++] = c;
  }
  /** the corner halfway between two others */
  half(a, b) {
    const { P, N, F } = this, h = (A, w, k) => (A[a * w + k] + A[b * w + k]) / 2;
    const m = this.v(h(P, 3, 0), h(P, 3, 1), h(P, 3, 2), h(N, 3, 0), h(N, 3, 1), h(N, 3, 2), h(F, 4, 0), h(F, 4, 1), h(F, 4, 2), h(F, 4, 3));
    this.W[m] = this.W[a];
    return m;
  }

  piece({ g, c, s }, metal) {
    let number = materialOf(c);
    if (metal && !METALS.has(number)) number = metalFor(c);
    this.pieces.push({ c: c & 0xffffff, number, seed: s ?? (this.pieces.length * 0.61803) % 1 });
    this.laid = LAID[number];
    if (g instanceof Slab) return this.slab(g);
    if (g.type === 'Sheet') return this.sheet(g);
    const at = g.attributes, flat = !at.normal || !at.uv;
    if (!flat && g.type === 'BoxGeometry' && at.position.count === 24) return this.box(g);
    if (!flat && (g.type === 'CylinderGeometry' || g.type === 'ConeGeometry')) return this.cylinder(g);
    if (g.type === 'LatheGeometry' && g.index) return this.lathe(g);
    if (!flat && g.type === 'TubeGeometry') return this.tube(g);
    if (g.type === 'ExtrudeGeometry' && at.uv && !g.index && (g.parameters?.options?.steps ?? 1) === 1) return this.extrusion(g);
    this.any(g);
  }

  slab(s) {
    const { poly, z0, z1, caps, m, warp } = s, how = s.how ?? {}, n = poly.length, e = m?.elements, height = typeof z1 === 'function' ? z1 : () => z1, up = how.sheet || height(poly[0][0], poly[0][1]) > z0;
    const q = [0, 0, 0], put = (x, y, z) => { if (warp) [x, y, z] = warp(x, y, z); if (!e) { q[0] = x; q[1] = y; q[2] = z; return q; } q[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; q[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; q[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; return q; };
    const whole = how.whole || (!how.unit && !how.frame && poly.sides), f = whole ? null : (how.frame ?? rectangle(how.unit ?? poly));
    if (whole) this.pieces.at(-1).seed = 0;
    // where a point of the outline is on the piece's face
    const on = (x, y) => (f ? [(x - f.o[0]) * f.u[0] + (y - f.o[1]) * f.u[1], (y - f.o[1]) * f.u[0] - (x - f.o[0]) * f.u[1]] : [x, y]);
    const cap = (high, outer) => {
      const pts = poly.map(([x, y]) => [...put(x, y, high ? height(x, y) : z0)]), o = pts[0]; let nx = 0, ny = 0, nz = 0;
      for (let i = 1; i < n - 1; i++) { const a = pts[i], b = pts[i + 1], ax = a[0] - o[0], ay = a[1] - o[1], az = a[2] - o[2], bx = b[0] - o[0], by = b[1] - o[1], bz = b[2] - o[2]; nx += ay * bz - az * by; ny += az * bx - ax * bz; nz += ax * by - ay * bx; }
      const l = (outer ? 1 : -1) / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
      const turned = (i) => { // a bent wall is as smooth as its bend
        if (!warp) return [nx, ny, nz];
        const [x, y] = poly[i], z = high ? height(x, y) : z0, a = pts[i], b = put(x, y, z + (outer === high ? 0.01 : -0.01) * (up ? 1 : -1)), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], k = Math.hypot(...d) || 1, w = (d[0] * nx + d[1] * ny + d[2] * nz) / k;
        return Math.abs(w) > 0.8 ? d.map((t) => (t / k) * Math.sign(w)) : [nx, ny, nz];
      };
      const T = (a, b, c) => (outer ? this.tri(a, b, c) : this.tri(a, c, b)), corner = (i, ha, hb) => { const [a, b] = on(poly[i][0], poly[i][1]), t = turned(i); return this.v(pts[i][0], pts[i][1], pts[i][2], t[0], t[1], t[2], a, b, ha, hb); };
      if (warp && this.laid) { const was = this.laid; this.laid = 0; const k = poly.map((_, i) => corner(i, 0, 0)); for (let i = 1; i < n - 1; i++) T(k[0], k[i], k[i + 1]); this.laid = was; return; }
      if (f || whole || this.laid) { const k = poly.map((_, i) => corner(i, f ? f.ha : 0, f ? f.hb : 0)); for (let i = 1; i < n - 1; i++) T(k[0], k[i], k[i + 1]); return; }
      // any other outline: a fan about its middle, which knows how far each edge is
      const cx = poly.reduce((a, p) => a + p[0], 0) / n, cy = poly.reduce((a, p) => a + p[1], 0) / n, mid = [...put(cx, cy, high ? height(cx, cy) : z0)];
      for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = Math.abs((b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0])) / L; T(this.v(mid[0], mid[1], mid[2], nx, ny, nz, cx, cy, -d - 0.001, 0), corner(i, -0.001, 0), corner((i + 1) % n, -0.001, 0)); }
    };
    cap(true, up);
    if (caps > 1) cap(false, !up);
    if (how.sheet) return;
    for (const [a, b] of poly.sides ?? poly.map((p, i) => [p, poly[(i + 1) % n]])) {
      const ha = height(a[0], a[1]), hb = height(b[0], b[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Math.min(L, Math.max(Math.abs(ha - z0), Math.abs(hb - z0))) < this.least) continue;
      const A = [...put(a[0], a[1], z0)], B = [...put(b[0], b[1], z0)], C = [...put(b[0], b[1], hb)], D = [...put(a[0], a[1], ha)];
      let nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      const l = (up ? 1 : -1) / (Math.hypot(nx, ny, nz) || 1), thick = Math.max(Math.abs(ha - z0), Math.abs(hb - z0)); nx *= l; ny *= l; nz *= l;
      const end = whole ? OPEN : L / 2, long = L >= thick, V = (p, x, y) => this.v(p[0], p[1], p[2], nx, ny, nz, long ? x : y, long ? y : x, long ? end : thick / 2, long ? thick / 2 : end);
      const i = V(A, -L / 2, -thick / 2), j = V(B, L / 2, -thick / 2), k = V(C, L / 2, thick / 2), o = V(D, -L / 2, thick / 2);
      if (up) { this.tri(i, j, k); this.tri(i, k, o); } else { this.tri(i, k, j); this.tri(i, o, k); }
    }
  }

  /** four corners and what is known of them; the grain runs along the longest side of the whole body */
  quad(A, B, C, D, longest) {
    let nx = (B[1] - A[1]) * (D[2] - A[2]) - (B[2] - A[2]) * (D[1] - A[1]), ny = (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]), nz = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]);
    const l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
    const u = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), v = Math.hypot(D[0] - A[0], D[1] - A[1], D[2] - A[2]), along = Math.abs(u - longest) <= Math.abs(v - longest);
    if (Math.min(u, v) < this.least) return;
    const V = (p, x, y) => this.v(p[0], p[1], p[2], nx, ny, nz, along ? x : y, along ? y : x, along ? u / 2 : v / 2, along ? v / 2 : u / 2), i = V(A, -u / 2, -v / 2), j = V(B, u / 2, -v / 2), k = V(C, u / 2, v / 2), o = V(D, -u / 2, v / 2);
    this.tri(i, j, k); this.tri(i, k, o);
  }
  box(g) {
    const p = g.attributes.position.array, at = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const longest = Math.max(len(at(16), at(17)), len(at(16), at(18)), len(at(0), at(1)));
    for (let f = 0; f < 24; f += 4) this.quad(at(f + 2), at(f + 3), at(f + 1), at(f), longest);
  }

  cylinder(g) {
    const q = g.parameters, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, I = g.index.array, rT = q.radiusTop ?? 0, rB = q.radiusBottom ?? q.radius, seg = q.radialSegments, rows = q.heightSegments, shell = (seg + 1) * (rows + 1), r = Math.max(rT, rB), count = P.length / 3;
    const D = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), long = D(0, (seg + 1) * rows), size = this.laid, round = size ? Math.max(1, Math.round((2 * Math.PI * r) / size)) * size : 2 * Math.PI * r, turn = q.thetaLength / (2 * Math.PI);
    const map = new Int32Array(count).fill(-1); this.laid = 0;
    if (seg < 10 && r > 0.035 && rows === 1) { // few sides: each is a face of its own, and none is left out, however narrow: together they are the pole
      const { least } = this; this.least = 0;
      for (let i = 0; i < seg; i++) { const at = (k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], a = i, b = i + seg + 1; this.quad(at(b), at(b + 1), at(a + 1), at(a), long); }
      this.least = least;
    } else {
      const V = (i) => { if (map[i] >= 0) return map[i]; const a = (0.5 - U[i * 2 + 1]) * -long, b = U[i * 2] * turn * round; return (map[i] = this.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], size ? b : a, size ? a : b, size ? OPEN : long / 2, size ? long / 2 : 0)); };
      for (let i = 0; i < I.length; i += 3) if (I[i] < shell && I[i + 1] < shell && I[i + 2] < shell) this.tri(V(I[i]), V(I[i + 1]), V(I[i + 2]));
    }
    const C = (i) => { if (map[i] >= 0) return map[i]; const u = U[i * 2] - 0.5, v = U[i * 2 + 1] - 0.5, k = Math.hypot(u, v) * 2, R = i < shell + seg * 2 + 1 && rT > 0 ? rT : rB; return (map[i] = this.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], u * 2 * R, v * 2 * R, -R * (1 - k) - 0.001, 0)); };
    for (let i = 0; i < I.length; i += 3) if (I[i] >= shell) this.tri(C(I[i]), C(I[i + 1]), C(I[i + 2]));
    this.laid = size;
  }

  lathe(g) {
    const P = g.attributes.position.array, q = g.parameters, m = q.points.length, seg = q.segments, at = (i, j) => [P[(i * m + j) * 3], P[(i * m + j) * 3 + 1], P[(i * m + j) * 3 + 2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
    const back = g.index.array[1] !== m, steps = [], sharp = [true]; // (turned inside out when the index runs backwards)
    for (let j = 0; j < m - 1; j++) steps.push(Math.hypot(...sub(at(0, j + 1), at(0, j))));
    for (let j = 1; j < m - 1; j++) { const a = q.points[j - 1], b = q.points[j], c = q.points[j + 1], x = b.x - a.x, y = b.y - a.y, u = c.x - b.x, v = c.y - b.y; sharp.push((x * u + y * v) / (Math.hypot(x, y) * Math.hypot(u, v) || 1) < CREASE); }
    sharp.push(true);
    const r = Math.max(...q.points.map((p) => p.x)), size = this.laid, turn = q.phiLength / (2 * Math.PI), round = turn * (size ? Math.max(1, Math.round((2 * Math.PI * r) / size)) * size : 2 * Math.PI * r), closed = turn > 0.999; this.laid = 0;
    // which way each strip faces along each meridian
    const face = Array.from({ length: seg + 1 }, (_, i) => steps.map((_, j) => { const a = closed && i === 0 ? at(seg - 1, j) : at(Math.max(0, i - 1), j), b = closed && i === seg ? at(1, j) : at(Math.min(seg, i + 1), j), c = closed && i === 0 ? at(seg - 1, j + 1) : at(Math.max(0, i - 1), j + 1), d = closed && i === seg ? at(1, j + 1) : at(Math.min(seg, i + 1), j + 1), w = sub(b, a), w2 = sub(d, c); return unit(cross([w[0] + w2[0], w[1] + w2[1], w[2] + w2[2]], sub(at(i, j + 1), at(i, j)))); }));
    for (let j0 = 0; j0 < m - 1;) {
      let j1 = j0 + 1; while (!sharp[j1]) j1++;
      const run = steps.slice(j0, j1).reduce((a, b) => a + b, 0), ids = []; let s = -run / 2;
      for (let j = j0; j <= j1; j++) {
        ids.push(Array.from({ length: seg + 1 }, (_, i) => { const p = at(i, j), a = face[i][Math.max(j0, j - 1)], b = face[i][Math.min(j1 - 1, j)], n = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]).map((k) => (back ? -k : k)), w = (i / seg) * round; return this.v(p[0], p[1], p[2], n[0], n[1], n[2], size ? w : s, size ? s : w, size ? OPEN : run / 2, size ? run / 2 : 0); }));
        s += steps[j] ?? 0;
      }
      for (let k = 0; k < j1 - j0; k++) for (let i = 0; i < seg; i++) { const a = ids[k][i], b = ids[k][i + 1], c = ids[k + 1][i + 1], d = ids[k + 1][i]; if (back) { this.tri(a, d, b); this.tri(c, b, d); } else { this.tri(a, b, d); this.tri(c, d, b); } }
      j0 = j1;
    }
    this.laid = size;
  }

  /** a curved sheet, whose uv says where each point is on its face in metres */
  sheet(g) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, I = g.index.array, was = this.laid, o = this.n; this.laid = 0;
    for (let i = 0; i < P.length / 3; i++) this.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1], 0, 0);
    for (let i = 0; i < I.length; i += 3) this.tri(o + I[i], o + I[i + 1], o + I[i + 2]);
    this.laid = was;
  }

  tube(g) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, I = g.index.array, q = g.parameters, row = q.radialSegments + 1, across = 2 * Math.PI * q.radius, was = this.laid; this.laid = 0;
    let long = 0; for (let i = 0; i < q.tubularSegments; i++) long += Math.hypot(P[(i + 1) * row * 3] - P[i * row * 3], P[(i + 1) * row * 3 + 1] - P[i * row * 3 + 1], P[(i + 1) * row * 3 + 2] - P[i * row * 3 + 2]);
    const o = this.n; for (let i = 0; i < P.length / 3; i++) this.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], (U[i * 2] - 0.5) * long, U[i * 2 + 1] * across, 0, 0);
    for (let i = 0; i < I.length; i += 3) this.tri(o + I[i], o + I[i + 1], o + I[i + 2]);
    this.laid = was;
  }

  /** an outline drawn out along a line: its two ends are flat, its sides are strips that meet in creases or run smooth */
  extrusion(g) {
    const P = g.attributes.position.array, U = g.attributes.uv.array, G = g.groups, sides = G.find((x) => x.materialIndex === 1), at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
    const ends = sides ? sides.start : P.length / 3, last = sides ? sides.start + sides.count : ends;
    for (let i = 0; i < ends; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), n = unit(cross(sub(b, a), sub(c, a))); this.tri(...[a, b, c].map((p, k) => this.v(p[0], p[1], p[2], n[0], n[1], n[2], U[(i + k) * 2], U[(i + k) * 2 + 1], 0, 0))); }
    // each strip is two triangles: a b d, b c d
    const Q = []; for (let i = ends; i < last; i += 6) { const a = at(i), b = at(i + 1), d = at(i + 2), c = at(i + 4); Q.push({ a, b, c, d, n: unit(cross(sub(b, a), sub(d, a))) }); }
    const key = (p) => `${Math.round(p[0] * 2e3)},${Math.round(p[1] * 2e3)},${Math.round(p[2] * 2e3)}`, byA = new Map(Q.map((s) => [key(s.a), s])), byB = new Map(Q.map((s) => [key(s.b), s]));
    for (const s of Q) {
      const deep = len(sub(s.d, s.a)), wide = len(sub(s.b, s.a)), smooth = (o) => o && o !== s && o.n[0] * s.n[0] + o.n[1] * s.n[1] + o.n[2] * s.n[2] > CREASE, pa = byB.get(key(s.a)), pb = byA.get(key(s.b)), ra = smooth(pa), rb = smooth(pb), mix = (o) => unit([o.n[0] + s.n[0], o.n[1] + s.n[1], o.n[2] + s.n[2]]), na = ra ? mix(pa) : s.n, nb = rb ? mix(pb) : s.n;
      // the edge is where the outline has a corner: at both sides of the strip, at one, or at neither
      const [y0, y1, hb] = !ra && !rb ? [-wide / 2, wide / 2, wide / 2] : ra && rb ? [0, wide, OPEN] : ra ? [100 - wide, 100, 100] : [-100, wide - 100, 100];
      const V = (p, n, x, y) => this.v(p[0], p[1], p[2], n[0], n[1], n[2], x, y, deep / 2, hb), i = V(s.a, na, -deep / 2, y0), j = V(s.b, nb, -deep / 2, y1), k = V(s.c, nb, deep / 2, y1), o = V(s.d, na, deep / 2, y0);
      this.tri(i, j, o); this.tri(j, k, o);
    }
  }

  /** any other shape, seen along whichever axis each triangle faces most */
  any(g) {
    const P = g.attributes.position.array, I = g.index?.array, n = I ? I.length : P.length / 3, N = g.attributes.normal?.array, faces = [], near = new Map(), key = (i) => `${Math.round(P[i * 3] * 2e3)},${Math.round(P[i * 3 + 1] * 2e3)},${Math.round(P[i * 3 + 2] * 2e3)}`;
    for (let t = 0; t < n; t += 3) {
      const [a, b, c] = I ? [I[t], I[t + 1], I[t + 2]] : [t, t + 1, t + 2], ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-12) continue;
      const f = { k: [a, b, c], x: x / l, y: y / l, z: z / l, l }; faces.push(f);
      if (!N && n > 36) for (const i of f.k) { const w = key(i); if (near.has(w)) near.get(w).push(f); else near.set(w, [f]); }
    }
    const seen = new Map();
    for (const f of faces) {
      const ax = Math.abs(f.x), ay = Math.abs(f.y), az = Math.abs(f.z), way = ay >= ax && ay >= az ? 1 : ax > az ? 0 : 2;
      this.tri(...f.k.map((i) => {
        const id = N ? i * 3 + way : -1, had = N ? seen.get(id) : undefined; if (had !== undefined) return had;
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let nx = f.x, ny = f.y, nz = f.z;
        if (N) { nx = N[i * 3]; ny = N[i * 3 + 1]; nz = N[i * 3 + 2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
        else if (n > 36) { nx = ny = nz = 0; for (const o of near.get(key(i))) if (o.x * f.x + o.y * f.y + o.z * f.z > CREASE) { nx += o.x * o.l; ny += o.y * o.l; nz += o.z * o.l; } const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
        const v = this.v(x, y, z, nx, ny, nz, way === 0 ? z : x, way === 1 ? z : y, 0, 0); if (N) seen.set(id, v); return v;
      }));
    }
  }

  /** takes out the faces that nobody can see, from outside or from any room with a window or a door */
  cull(shade) {
    const { P, N, I } = this, reach = shade.v * 0.75, gap = shade.v * 1.5, left = []; let kept = 0;
    for (let t = 0; t < this.t; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = reach / (Math.hypot(x, y, z) || 1), ox = P[a] + x * l, oy = P[a + 1] + y * l, oz = P[a + 2] + z * l, k = Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz)) / gap); let seen = false;
      if (k <= 1) seen = shade.sees(ox + (ux + wx) / 3, oy + (uy + wy) / 3, oz + (uz + wz) / 3);
      else for (let q = 0; q <= k && !seen; q++) for (let r = 0; r <= k - q && !seen; r++) seen = shade.sees(ox + (ux * q + wx * r) / k, oy + (uy * q + wy * r) / k, oz + (uz * q + wz * r) / k);
      if (seen) left.push(I[t], I[t + 1], I[t + 2]);
    }
    const to = new Int32Array(this.n).fill(-1), { F, W } = this;
    for (let i = 0; i < left.length; i++) {
      const v = left[i]; if (to[v] >= 0) { left[i] = to[v]; continue; }
      left[i] = to[v] = kept++;
    }
    const Q = new Float32Array(kept * 3), M = new Float32Array(kept * 3), G = new Float32Array(kept * 4), X = new Uint32Array(kept);
    for (let v = 0; v < this.n; v++) { const k = to[v]; if (k < 0) continue; for (let i = 0; i < 3; i++) { Q[k * 3 + i] = P[v * 3 + i]; M[k * 3 + i] = N[v * 3 + i]; } for (let i = 0; i < 4; i++) G[k * 4 + i] = F[v * 4 + i]; X[k] = W[v]; }
    Object.assign(this, { P: Q, N: M, F: G, W: X, I: Uint32Array.from(left), n: kept, t: left.length });
    return this;
  }

  /**
   * Finds the shade of every corner, and cuts a face in two where the shade between its corners is not what they say:
   * no edge stays longer than `long`, none gets shorter than `short`, and `off` is the error that is let pass (more of it on
   * narrow faces, where nobody sees it). As the count comes near `most` triangles, only the worst errors are still put right.
   */
  light(shade, place, [long, short, off, most = Infinity]) {
    const cuts = new Map(), out = [0, 0, 0], least = Math.max(short, shade.v * 1.1), key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a), { pieces } = this;
    let D = new Float32Array(this.P.length / 3), E = new Float32Array(D.length), R = new Float32Array(D.length);
    const see = (i) => { if (i >= D.length) { D = this.more(D); E = this.more(E); R = this.more(R); } shade.at(this, i, place, out); const k = METALS.has(pieces[this.W[i]].number) ? 0.5 : 1; D[i] = out[0]; E[i] = out[1] * k; R[i] = out[2] * k; };
    for (let i = 0; i < this.n; i++) see(i);
    this.laid = 0;
    let todo = this.I.slice(0, this.t); const done = [];
    while (todo.length) {
      const next = [];
      for (let t = 0; t < todo.length; t += 3) {
        const v = [todo[t], todo[t + 1], todo[t + 2]], len = (i) => { const a = v[i] * 3, b = v[(i + 1) % 3] * 3, Q = this.P; return Math.hypot(Q[a] - Q[b], Q[a + 1] - Q[b + 1], Q[a + 2] - Q[b + 2]); }, L = [len(0), len(1), len(2)];
        // where a neighbour is cut, this one is too, so that no cracks open
        let at = -1, far = 0;
        for (let i = 0; i < 3; i++) if (L[i] > far && L[i] > least && cuts.get(key(v[i], v[(i + 1) % 3])) >= 0) { at = i; far = L[i]; }
        if (at < 0) {
          const i = L[0] >= L[1] && L[0] >= L[2] ? 0 : L[1] >= L[2] ? 1 : 2, a = v[i], b = v[(i + 1) % 3], k = key(a, b), full = (done.length + next.length + todo.length - t) / 3 / most, stern = full > 0.4 ? 1 + (full - 0.4) * 7 : 1;
          if (L[i] > least && !cuts.has(k)) {
            const m = this.half(a, b), s = (L[0] + L[1] + L[2]) / 2, wide = (2 * Math.sqrt(Math.max(0, s * (s - L[0]) * (s - L[1]) * (s - L[2])))) / L[i], pass = off * stern * Math.max(1, 0.35 / Math.max(wide, 0.01)); see(m);
            if ((L[i] > long * stern && wide > 0.12) || Math.abs(D[m] - (D[a] + D[b]) / 2) > pass || Math.abs(E[m] - (E[a] + E[b]) / 2) > pass * 1.6) { cuts.set(k, m); at = i; } else { cuts.set(k, -1); this.n--; }
          }
        }
        if (at < 0) { done.push(v[0], v[1], v[2]); continue; }
        const a = v[at], b = v[(at + 1) % 3], c = v[(at + 2) % 3], m = cuts.get(key(a, b)); next.push(a, m, c, m, b, c);
      }
      todo = next;
    }
    // (a face may have been settled before its neighbour was cut)
    for (let again = true; again;) {
      again = false;
      for (let t = 0, end = done.length; t < end; t += 3) for (let i = 0; i < 3; i++) {
        const a = done[t + i], b = done[t + ((i + 1) % 3)], c = done[t + ((i + 2) % 3)], m = cuts.get(key(a, b));
        if (m >= 0) { done[t] = a; done[t + 1] = m; done[t + 2] = c; done.push(m, b, c); again = true; break; }
      }
    }
    this.I = Uint32Array.from(done); this.t = done.length; this.shut = D; this.dirt = E; this.wet = R;
    return this;
  }

  geometry() {
    const n = this.n, g = new THREE.BufferGeometry(), C = new Uint16Array(n * 3), S = new Uint8Array(n * 4), N = new Int16Array(n * 3), used = new Set(), col = new THREE.Color();
    const tones = this.pieces.map((p) => { col.setHex(p.c); used.add(p.number); return [col.r * 65535, col.g * 65535, col.b * 65535]; });
    for (let i = 0; i < n * 3; i++) N[i] = Math.round(this.N[i] * 32767);
    for (let i = 0; i < n; i++) {
      const w = this.W[i], t = tones[w], p = this.pieces[w]; C[i * 3] = t[0]; C[i * 3 + 1] = t[1]; C[i * 3 + 2] = t[2];
      if (this.shut) mark(S, i * 4, p.number, p.seed, this.shut[i], this.dirt[i] * 1.25, this.wet[i]); else mark(S, i * 4, p.number, p.seed);
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3, true));
    g.setAttribute('face', new THREE.BufferAttribute(this.F.slice(0, n * 4), 4));
    g.setAttribute('surf', new THREE.BufferAttribute(S, 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.I.slice(0, this.t) : Uint16Array.from(this.I.subarray(0, this.t)), 1));
    // what it is made of, the largest surfaces first, and from where on they are small
    const over = new Map([...used].map((number) => [number, 0])), { I, P } = this; let whole = 0;
    for (let i = 0; i < this.t; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      const area = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2, { number } = this.pieces[this.W[I[i]]]; over.set(number, over.get(number) + area); whole += area;
    }
    over.delete(0); g.userData.photos = [...over.keys()].sort((a, b) => over.get(b) - over.get(a)); g.userData.small = g.userData.photos.filter((number) => over.get(number) > Math.min(6, whole * 0.03)).length;
    return g;
  }
}

const METALS = new Set(MATERIALS.flatMap((m, i) => (m.group === 'metal' ? [i + 1] : [])));
/** what a piece of ironmongery is made of, by its colour */
function metalFor(tone) {
  const r = (tone >> 16) & 255, g = (tone >> 8) & 255, b = tone & 255, max = Math.max(r, g, b), grey = max - Math.min(r, g, b) < 22;
  return NUMBER[grey ? (max < 80 ? 'metal-iron' : max < 175 ? 'metal-galvanised' : 'metal-painted') : r > g && g > b && max > 120 && b < g * 0.75 ? (g > r * 0.68 ? 'metal-brass' : 'metal-copper') : 'metal-painted'];
}

/** Welds lists of pieces: `parts` are [list, metal]. Faces narrower than `least` (m) are left out. */
export function weld(parts, least = 0) {
  const w = new Weld(least);
  for (const [list, metal] of parts) for (const it of list) w.piece(it, metal);
  return w;
}

/** Lays points over a weld's faces, no further apart than `gap`. */
function spread({ P, I, t }, gap, put) {
  for (let i = 0; i < t; i += 3) {
    const a = I[i] * 3, e = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[e] - P[a], uy = P[e + 1] - P[a + 1], uz = P[e + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2], k = Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz)) / gap);
    if (k <= 1) { put(P[a] + (ux + wx) / 3, P[a + 1] + (uy + wy) / 3, P[a + 2] + (uz + wz) / 3); continue; }
    for (let q = 0; q <= k; q++) for (let r = 0; r <= k - q; r++) put(P[a] + (ux * q + wx * r) / k, P[a + 1] + (uy * q + wy * r) / k, P[a + 2] + (uz * q + wz * r) / k);
  }
}

/**
 * How much of the sky a place sees. The whole building is sampled into a grid of small cells, and the distance from
 * every cell to the nearest solid one is worked out; a corner is darker the slower that distance grows on the way out
 * from it, and a porch or a room by how few ways lead from it into the open.
 */
export class Shade {
  constructor(welds, { fine = 72, ground = 0, age = 0.6 } = {}) {
    this.ground = ground; this.age = age;
    const b = new THREE.Box3(), p = new THREE.Vector3();
    for (const w of welds) for (let i = 0; i < w.n; i++) b.expandByPoint(p.fromArray(w.P, i * 3));
    const s = b.getSize(new THREE.Vector3()), v = (this.v = Math.min(0.34, Math.max(0.05, Math.max(s.x, s.y, s.z) / fine))), pad = Math.min(1.6, Math.max(s.x, s.y, s.z) * 0.35) + v * 2;
    this.o = b.min.clone().subScalar(pad); const n = (this.d = [s.x, s.y, s.z].map((k) => Math.ceil((k + pad * 2) / v) + 1)), [nx, ny, nz] = n, D = (this.D = new Float32Array(nx * ny * nz).fill(1e9));
    const ox = this.o.x, oy = this.o.y, oz = this.o.z;
    for (const w of welds) spread(w, v * 0.8, (x, y, z) => { D[(Math.floor((z - oz) / v) * ny + Math.floor((y - oy) / v)) * nx + Math.floor((x - ox) / v)] = 0; });
    // the exact distance, one axis after another
    const most = Math.max(nx, ny, nz), f = new Float32Array(most), h = new Int32Array(most), z = new Float32Array(most + 1);
    const line = (at, step, count) => {
      let any = false; for (let i = 0; i < count; i++) { f[i] = D[at + i * step]; if (f[i] < 1e8) any = true; }
      if (!any) return;
      let k = 0; h[0] = 0; z[0] = -1e20; z[1] = 1e20;
      for (let q = 1; q < count; q++) { let x; for (;;) { const r = h[k]; x = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); if (x <= z[k] && k > 0) k--; else break; } k++; h[k] = q; z[k] = x; z[k + 1] = 1e20; }
      k = 0; for (let q = 0; q < count; q++) { while (z[k + 1] < q) k++; const r = h[k]; D[at + q * step] = (q - r) * (q - r) + f[r]; }
    };
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) line((k * ny + j) * nx, 1, nx);
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) line(k * ny * nx + i, nx, ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) line(j * nx + i, nx * ny, nz);
    for (let i = 0; i < D.length; i++) D[i] = Math.min(9, Math.sqrt(D[i]) * v);
    // the same a little blurred, for the shade: a wall at a slant to the grid stands in steps in it, which would show as stripes
    const G = (this.G = D.slice()), soft = (at, step, count) => { let a = G[at]; for (let i = 0; i < count; i++) { const k = at + i * step, b = G[k], c = i + 1 < count ? G[k + step] : b; G[k] = (a + 2 * b + c) / 4; a = b; } };
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) soft((k * ny + j) * nx, 1, nx);
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) soft(k * ny * nx + i, nx, ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) soft(j * nx + i, nx * ny, nz);
    this.step = Math.max(2, Math.round(0.34 / v)); this.e = n.map((k) => Math.ceil(k / this.step) + 1); this.E = new Float32Array(this.e[0] * this.e[1] * this.e[2]).fill(-2);
  }
  /** finds the air that leads out into the open, and what it touches; `shut` are further welds that close it in */
  look(shut = []) {
    const { D, v, o, d: [nx, ny, nz] } = this, slice = nx * ny, S = new Uint8Array(D.length); // 1: air that is seen, 3: closed
    for (const w of shut) spread(w, v * 0.8, (x, y, z) => { S[(Math.floor((z - o.z) / v) * ny + Math.floor((y - o.y) / v)) * nx + Math.floor((x - o.x) / v)] = 3; });
    const next = new Int32Array(D.length); let n = 1; S[0] = 1;
    const go = (k) => { if (S[k] === 0 && D[k] > 1e-4) { S[k] = 1; next[n++] = k; } };
    while (n) {
      const i = next[--n], x = i % nx, y = ((i / nx) | 0) % ny, z = (i / slice) | 0;
      if (x > 0) go(i - 1); if (x < nx - 1) go(i + 1); if (y > 0) go(i - nx); if (y < ny - 1) go(i + nx); if (z > 0) go(i - slice); if (z < nz - 1) go(i + slice);
    }
    // what is next to it counts as seen: one cell each way, one axis after another
    const grow = (step, count, at) => { for (let i = 0; i < S.length; i++) if (S[i] === 1) { const p = at(i); if (p > 0 && S[i - step] !== 1) S[i - step] = 2; if (p < count - 1 && S[i + step] !== 1) S[i + step] = 2; } for (let i = 0; i < S.length; i++) if (S[i] === 2) S[i] = 1; };
    grow(1, nx, (i) => i % nx); grow(nx, ny, (i) => ((i / nx) | 0) % ny); grow(slice, nz, (i) => (i / slice) | 0);
    this.S = S; return this;
  }
  /** whether a place can be seen from the open (after `look`) */
  sees(x, y, z) {
    const { S, v, o, d: [nx, ny, nz] } = this, a = Math.floor((x - o.x) / v), b = Math.floor((y - o.y) / v), c = Math.floor((z - o.z) / v);
    return a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz || S[(c * ny + b) * nx + a] === 1;
  }
  /** metres to the nearest solid thing */
  far(x, y, z, D = this.D) {
    const { v, o, d: [nx, ny, nz] } = this, a = Math.min(nx - 1.001, Math.max(0, (x - o.x) / v - 0.5)), b = Math.min(ny - 1.001, Math.max(0, (y - o.y) / v - 0.5)), c = Math.min(nz - 1.001, Math.max(0, (z - o.z) / v - 0.5)), i = a | 0, j = b | 0, k = c | 0, u = a - i, w = b - j, t = c - k, q = (k * ny + j) * nx + i, r = q + nx * ny;
    return ((D[q] * (1 - u) + D[q + 1] * u) * (1 - w) + (D[q + nx] * (1 - u) + D[q + nx + 1] * u) * w) * (1 - t) + ((D[r] * (1 - u) + D[r + 1] * u) * (1 - w) + (D[r + nx] * (1 - u) + D[r + nx + 1] * u) * w) * t;
  }
  /** how open a node of the coarse grid is to the sky, 0 to 1; -1 inside something solid */
  node(i, j, k) {
    const { E, e, step, v, o, d } = this, at = (k * e[1] + j) * e[0] + i; if (E[at] > -2) return E[at];
    const x = o.x + (i * step + 0.5) * v, y = o.y + (j * step + 0.5) * v, z = o.z + (k * step + 0.5) * v; if (this.far(x, y, z) < v * 0.6) return (E[at] = -1);
    const top = o.y + (d[1] - 1) * v, x1 = o.x + (d[0] - 1) * v, z1 = o.z + (d[2] - 1) * v; let open = 0;
    for (const [dx, dy, dz, w] of WAYS) { let s = v, free = true; for (let q = 0; q < 40; q++) { const px = x + dx * s, py = y + dy * s, pz = z + dz * s; if (py > top || px < o.x || px > x1 || pz < o.z || pz > z1) break; if (py < this.ground) { free = false; break; } const f = this.far(px, py, pz); if (f < v * 0.55) { free = false; break; } s += Math.max(v * 0.5, f * 0.9); } if (free) open += w; }
    return (E[at] = open);
  }
  open(x, y, z) {
    const { o, v, step, e } = this, a = Math.min(e[0] - 1.001, Math.max(0, ((x - o.x) / v - 0.5) / step)), b = Math.min(e[1] - 1.001, Math.max(0, ((y - o.y) / v - 0.5) / step)), c = Math.min(e[2] - 1.001, Math.max(0, ((z - o.z) / v - 0.5) / step)), i = a | 0, j = b | 0, k = c | 0; let sum = 0, all = 0;
    for (let q = 0; q < 8; q++) { const p = q & 1, r = (q >> 1) & 1, t = q >> 2, w = (p ? a - i : 1 - a + i) * (r ? b - j : 1 - b + j) * (t ? c - k : 1 - c + k); if (w < 0.01) continue; const s = this.node(i + p, j + r, k + t); if (s >= 0) { sum += s * w; all += w; } }
    return all > 0.05 ? sum / all : 0.5;
  }
  /**
   * How shut in and how dirty a weld's corner is, and how much rain splashes up on it from the ground, 0 to 1 each. A piece
   * with a `place` of its own in the building has the splash in its dirt; on the others it is drawn by their height.
   */
  at(w, i, place, out) {
    const { P, N } = w, m = place?.elements, h0 = this.v * 1.25;
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2];
    if (m) { const X = x, Y = y, Z = z, A = a, B = b, C = c; x = m[0] * X + m[4] * Y + m[8] * Z + m[12]; y = m[1] * X + m[5] * Y + m[9] * Z + m[13]; z = m[2] * X + m[6] * Y + m[10] * Z + m[14]; a = m[0] * A + m[4] * B + m[8] * C; b = m[1] * A + m[5] * B + m[9] * C; c = m[2] * A + m[6] * B + m[10] * C; }
    const d0 = this.far(x + a * h0, y + b * h0, z + c * h0, this.G); let shut = 0;
    for (let k = 0; k < 4; k++) { const h = h0 + HOPS[k], py = y + b * h, grown = Math.min(this.far(x + a * h, py, z + c * h, this.G), Math.max(0.02, py - this.ground + h0) * 1.6) - d0; shut += SHARE[k] * Math.min(1, Math.max(0, 1 - grown / HOPS[k])); }
    const inside = Math.min(1, Math.max(0, 1 - this.open(x + a * 0.3, y + b * 0.3, z + c * 0.3) / 0.42)), up = y - this.ground, wet = (b > 0.6 ? 0.35 : 0.85) * this.age * Math.max(0, 1 - inside * 1.5), splash = place ? wet * (up > -0.05 ? Math.exp(-Math.max(0, up) / 0.28) : 1.05) : 0;
    out[0] = Math.min(1, 1 - (1 - shut * 0.62) * (1 - inside * 0.62));
    out[1] = Math.min(1, (0.14 + 0.3 * shut * (b < 0.5 ? 1 : 0.5)) * this.age * Math.max(0, 1 - inside * 1.5) + splash);
    out[2] = place ? 0 : wet;
  }
}
/** how far out from a corner the shade looks, in metres, and how much each distance counts */
const HOPS = [0.22, 0.55, 1.1, 2], SHARE = [0.34, 0.28, 0.22, 0.16];
/** the ways up to the sky: straight up, five steep, eight low */
const WAYS = (() => {
  const w = [[0, 1, 0, 0.2]]; for (const [count, up, share, off] of [[5, 0.82, 0.45, 0.3], [8, 0.3, 0.35, 0.1]]) for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2 + off, r = Math.sqrt(1 - up * up); w.push([Math.cos(a) * r, up, Math.sin(a) * r, share / count]); }
  return w;
})();
