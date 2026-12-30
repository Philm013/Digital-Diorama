/** Numbers without three.js, so that workers and Node can use them too. */

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** an angle brought into [−π, π) */
export const wrapAngle = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a || 1e-9), 0, 1);
  return t * t * (3 - 2 * t);
};

/** the larger (the smaller) of two numbers, without a crease where they meet; `k`: how far apart they still blend */
export const smax = (a: number, b: number, k: number) => (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2;
export const smin = (a: number, b: number, k: number) => (a + b - Math.sqrt((a - b) * (a - b) + k * k)) / 2;
/** a round hill: 1 in the middle, 0 from r = 1 on */
export const dome = (r: number) => (r >= 1 ? 0 : Math.pow(Math.cos(r * Math.PI * 0.5), 2));

/** the middle one of some numbers, by size (0 of none) */
export const median = (values: ArrayLike<number>) => { const s = Float32Array.from(values).sort(); return s[s.length >> 1] ?? 0; };

/** the numbers 0 … 255 in an order of the seed's own, twice over */
function shuffled(seed: number) {
  const r = rng(seed), p = new Uint8Array(512);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
  p.copyWithin(256, 0, 256);
  return p;
}

/* ---------- 2D simplex noise (Stefan Gustavson, public domain) ---------- */
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];

export class Noise2D {
  private perm: Uint8Array;
  constructor(seed = 1) { this.perm = shuffled(seed); }
  noise(xin: number, yin: number): number {
    const perm = this.perm;
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s), j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t), y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n0 = 0, n1 = 0, n2 = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) { const g = GRAD[perm[ii + perm[jj]] & 7]; t0 *= t0; n0 = t0 * t0 * (g[0] * x0 + g[1] * y0); }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) { const g = GRAD[perm[ii + i1 + perm[jj + j1]] & 7]; t1 *= t1; n1 = t1 * t1 * (g[0] * x1 + g[1] * y1); }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) { const g = GRAD[perm[ii + 1 + perm[jj + 1]] & 7]; t2 *= t2; n2 = t2 * t2 * (g[0] * x2 + g[1] * y2); }
    return 70 * (n0 + n1 + n2); // -1..1
  }
  fbm(x: number, y: number, octaves = 4, lac = 2, gain = 0.5): number {
    let a = 1, f = 1, s = 0, n = 0;
    for (let o = 0; o < octaves; o++) { s += a * this.noise(x * f, y * f); n += a; a *= gain; f *= lac; }
    return s / n;
  }
  ridged(x: number, y: number, octaves = 4): number {
    let a = 0.5, f = 1, s = 0;
    for (let o = 0; o < octaves; o++) { const v = 1 - Math.abs(this.noise(x * f, y * f)); s += a * v * v; a *= 0.5; f *= 2; }
    return s;
  }
}

/* ---------- gradient noise on a square grid ---------- */
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const slant = (h: number, x: number, y: number) => {
  switch (h & 7) {
    case 0: return x + y;
    case 1: return x - y;
    case 2: return y - x;
    case 3: return -x - y;
    case 4: return 1.414 * x;
    case 5: return -1.414 * x;
    case 6: return 1.414 * y;
    default: return -1.414 * y;
  }
};
/** Broader and calmer than Noise2D, about −1 … 1. Each octave turns the plane a little, so that the grid never shows. */
export class Gradient2D {
  private perm: Uint8Array;
  constructor(seed = 1) { this.perm = shuffled(seed); }
  noise(x: number, y: number): number {
    const P = this.perm, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fade(fx), v = fade(fy);
    const a = P[xi & 255] + (yi & 255), b = P[(xi & 255) + 1] + (yi & 255);
    return lerp(lerp(slant(P[a], fx, fy), slant(P[b], fx - 1, fy), u), lerp(slant(P[a + 1], fx, fy - 1), slant(P[b + 1], fx - 1, fy - 1), u), v);
  }
  fbm(x: number, y: number, octaves = 5): number {
    let a = 1, s = 0, n = 0;
    for (let o = 0; o < octaves; o++) {
      s += a * this.noise(x, y); n += a; a *= 0.5;
      const t = x * 0.8 - y * 0.6;
      y = (x * 0.6 + y * 0.8) * 2.03 + 17.3; x = t * 2.03 + 5.7;
    }
    return s / n;
  }
  /** mountains: sharp crests, and smooth valleys between them (0 … 1) */
  ridged(x: number, y: number, octaves = 6): number {
    let a = 0.5, s = 0, n = 0, prev = 1;
    for (let o = 0; o < octaves; o++) {
      const v = Math.pow(1 - Math.abs(this.noise(x, y)), 2);
      s += v * a * prev; n += a; a *= 0.5; prev = clamp(v * 1.6, 0, 1);
      const t = x * 0.8 - y * 0.6;
      y = (x * 0.6 + y * 0.8) * 2.07 + 3.1; x = t * 2.07 + 9.2;
    }
    return s / n;
  }
}
