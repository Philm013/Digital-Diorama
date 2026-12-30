import { rng } from '../core/math.ts';
import type { Season } from '../core/types.ts';
import type { BackdropLayer, CloudKind, Cover, TreeKind } from './backdrops.ts';

/*
 * Paints the backdrop, pixel by pixel, into plain arrays (no canvas, so it runs anywhere, including Node).
 *
 * A painted band is a Plate: colour (RGBA, not premultiplied) plus one relief byte per pixel saying which way the
 * surface faces, 0 = left, 128 = toward you, 255 = right. The shader lights the colour with the moving sun using
 * the relief, so ridges, crowns and roofs catch the light from the side it is on. Colours are the surface's own
 * under midday light, already mixed with the haze of distance; light from above (bright crests, dark undersides)
 * is painted in, since the sun is always above.
 */
export interface Plate { W: number; H: number; color: Uint8ClampedArray; relief: Uint8Array }
/** open water: its relief byte says how far down the water it is (0 = the far edge, 255 = near), for reflections */
export const SEA_ALPHA = 250;
/** lit windows: they glow at night */
export const GLOW_ALPHA = 245;

export function newPlate(W: number, H: number): Plate {
  return { W, H, color: new Uint8ClampedArray(W * H * 4), relief: new Uint8Array(W * H) };
}

type RGB = [number, number, number];

export interface PaintOptions {
  /** the horizon as a fraction of the plate's height from the top */
  horizon: number;
  seed: number;
  /** the haze colour distant layers are mixed toward */
  haze: string;
  season?: Season;
  /** 0..1 snow lying on the land, as on the terrain */
  snow?: number;
  /** a colour the whole band leans toward */
  tint?: string;
  /** scales the height of hills, mountains, cliffs, reefs and kelp */
  height?: number;
  /** the colour of the diorama's own ground along the back wall, so the painted ground meets it */
  ground?: string;
  /** mark open water and lit windows with their alpha flags (the live backdrop; postcards don't need them) */
  flags?: boolean;
}

/* ---------- colour and noise ---------- */

function hex(c: string): RGB {
  const p = parseInt(c.slice(1), 16);
  return [(p >> 16) & 255, (p >> 8) & 255, p & 255];
}
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
export function mixHex(a: string, b: string, t: number) {
  const c = mix(hex(a), hex(b), t);
  return '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
/** tanh, near enough for shading and much cheaper */
const tanh = (x: number) => (x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x));
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Seeded value noise on a 256×256 lattice, smoothly interpolated: cheap enough to call for every pixel (−1..1). */
class VNoise {
  private t: Float32Array;
  constructor(seed: number) { this.t = lattice(seed); }
  n(x: number, y: number) {
    const xf = Math.floor(x), yf = Math.floor(y);
    let u = x - xf, v = y - yf;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const x0 = xf & 255, x1 = (x0 + 1) & 255, y0 = (yf & 255) << 8, y1 = ((yf + 1) & 255) << 8;
    const t = this.t, a = t[y0 + x0], b = t[y0 + x1], c = t[y1 + x0], d = t[y1 + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  /** the noise's slope at the last nd() call */
  dx = 0;
  dy = 0;
  /** noise with its slope (left in dx, dy) */
  nd(x: number, y: number) {
    const xf = Math.floor(x), yf = Math.floor(y), fu = x - xf, fv = y - yf;
    const u = fu * fu * (3 - 2 * fu), v = fv * fv * (3 - 2 * fv), du = 6 * fu * (1 - fu), dv = 6 * fv * (1 - fv);
    const x0 = xf & 255, x1 = (x0 + 1) & 255, y0 = (yf & 255) << 8, y1 = ((yf + 1) & 255) << 8;
    const t = this.t, a = t[y0 + x0], b = t[y0 + x1], c = t[y1 + x0], d = t[y1 + x1], k = a - b - c + d;
    this.dx = du * (b - a + k * v); this.dy = dv * (c - a + k * u);
    return a + (b - a) * u + (c - a) * v + k * u * v;
  }
  /**
   * Eroded fractal noise: each finer octave counts for less where the slope gathered so far is steep, so ridges stay
   * sharp, valleys smooth out, and the land looks worn by water (after Iñigo Quilez's terrain).
   */
  eroded(x: number, y: number, oct: number) {
    let a = 0, b = 1, sx = 0, sy = 0, px = x, py = y;
    for (let o = 0; o < oct; o++) {
      const n = this.nd(px, py);
      sx += this.dx; sy += this.dy;
      a += b * n / (1 + sx * sx + sy * sy);
      b *= 0.5;
      const qx = 1.6 * px - 1.2 * py, qy = 1.2 * px + 1.6 * py;
      px = qx + 17.1; py = qy + 3.7;
    }
    return a;
  }
  fbm(x: number, y: number, oct: number) {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let o = 0; o < oct; o++) { s += a * this.n(x * f + o * 17.3, y * f + o * 9.1); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  }
  /** ridges where the noise crosses zero */
  ridged(x: number, y: number, oct: number) {
    let s = 0, a = 0.5, f = 1;
    for (let o = 0; o < oct; o++) { const v = 1 - Math.abs(this.n(x * f + o * 5.7, y * f + o * 3.3)); s += a * v * v; a *= 0.5; f *= 2.03; }
    return s;
  }
}
/** the random lattices behind VNoise, kept for the seeds used lately (repaints reuse them) */
const lattices = new Map<number, Float32Array>();
function lattice(seed: number) {
  let t = lattices.get(seed);
  if (t) { lattices.delete(seed); lattices.set(seed, t); return t; }
  const R = rng(seed);
  t = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) t[i] = R() * 2 - 1;
  lattices.set(seed, t);
  if (lattices.size > 48) lattices.delete(lattices.keys().next().value!);
  return t;
}
const hash2 = (x: number, y: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* ---------- the painting context and the pixel writer ---------- */

interface Ctx {
  p: Plate; W: number; H: number;
  /** brush scale: 1 on a plate 4096 px wide */
  px: number;
  /** the horizon row */
  hy: number;
  haze: RGB; season: Season; snow: number; tint?: RGB; hk: number; ground?: RGB; seed: number; flags: boolean;
}

/** Lays a pixel over what is there (alpha a), with its relief byte. */
function over(p: Plate, i: number, r: number, g: number, b: number, a: number, rel: number) {
  if (a <= 0.003) return;
  const c = p.color, j = i << 2;
  if (a >= 0.997) { c[j] = r; c[j + 1] = g; c[j + 2] = b; c[j + 3] = 255; p.relief[i] = rel; return; }
  const da = c[j + 3] / 255, oa = a + da * (1 - a), s = a / oa, k = 1 - s;
  c[j] = r * s + c[j] * k; c[j + 1] = g * s + c[j + 1] * k; c[j + 2] = b * s + c[j + 2] * k; c[j + 3] = oa * 255;
  p.relief[i] = rel * a + p.relief[i] * (1 - a);
}
const rel = (nx: number) => (nx < -1 ? 0 : nx > 1 ? 255 : nx * 127.5 + 127.5);

const SNOW: RGB = [240, 245, 250];
const AUTUMN: RGB[] = ['#b5562a', '#d08a2c', '#c9a43a', '#9c3d26', '#a8782c', '#c46a2a'].map(hex);
const BLOSSOM: RGB[] = ['#f4c6d6', '#fbe9ef', '#f7d2b8'].map(hex);
const DECIDUOUS = new Set<TreeKind>(['broadleaf', 'birch', 'shrub']);

function layerColor(c: Ctx, L: BackdropLayer): RGB {
  let col = hex(L.color);
  if (L.kind === 'ground' && c.ground) col = mix(col, c.ground, 0.7);
  if (c.tint) col = mix(col, c.tint, 0.5);
  return col;
}
/** mixes a colour with the haze of the layer's distance */
const hazed = (c: Ctx, col: RGB, h: number): RGB => mix(col, c.haze, h);

/** Fills whole rows [y0, y1) with one opaque colour (flat relief). */
function solidRows(p: Plate, y0: number, y1: number, col: RGB) {
  const { W, H } = p, a = Math.max(0, y0), b = Math.min(H, y1);
  if (a >= b) return;
  const c32 = new Uint32Array(p.color.buffer, p.color.byteOffset, W * H);
  c32.fill((255 << 24 | clamp(Math.round(col[2]), 0, 255) << 16 | clamp(Math.round(col[1]), 0, 255) << 8 | clamp(Math.round(col[0]), 0, 255)) >>> 0, a * W, b * W);
  p.relief.fill(128, a * W, b * W);
}

/** Box-blurs a grid in place, rx columns and ry rows either way (separable, edges clamped). */
function boxBlur(A: Float32Array, GX: number, GT: number, rx: number, ry: number) {
  const tmp = new Float32Array(Math.max(GX, GT));
  for (let y = 0; y < GT; y++) {
    for (let x = 0; x < GX; x++) { let s = 0; for (let k = -rx; k <= rx; k++) s += A[y * GX + clamp(x + k, 0, GX - 1)]; tmp[x] = s / (2 * rx + 1); }
    A.set(tmp.subarray(0, GX), y * GX);
  }
  for (let x = 0; x < GX; x++) {
    for (let y = 0; y < GT; y++) { let s = 0; for (let k = -ry; k <= ry; k++) s += A[clamp(y + k, 0, GT - 1) * GX + x]; tmp[y] = s / (2 * ry + 1); }
    for (let y = 0; y < GT; y++) A[y * GX + x] = tmp[y];
  }
}

/* ---------- landforms in perspective ---------- */

type TerrainKind = 'range' | 'hills' | 'volcano' | 'reef' | 'cliffs' | 'mesas' | 'ice' | 'dunes';

/**
 * Landforms seen in perspective. Each is a height field over its footprint (along the wall, and away from you), drawn
 * column by column from the near edge back, a farther stretch showing only where it rises above what is in front of it
 * (the way early flight games drew terrain). The ground recedes up the wall and far features shrink, so a range shows
 * foothills, valleys and spurs before its crest, and every face takes its shade from the way it slopes. Textures are
 * laid on the footprint, so fields and woods shrink with distance too.
 */
function terrain(c: Ctx, L: BackdropLayer, kind: TerrainKind) {
  const { p, W, H, px } = c;
  const base = c.hy - L.at * H, amp = (L.amp ?? 0.08) * c.hk * H, h = L.haze ?? 0, freq = L.freq ?? 1;
  const N = new VNoise(c.seed * 131 + (L.seed ?? 1) * 17 + Math.round(L.at * 1000));
  // how far the footprint recedes up the wall, from its near edge to its far edge
  const foot = (kind === 'hills' ? 0.05 : kind === 'cliffs' ? 0.014 : kind === 'range' || kind === 'mesas' ? 0.06 : 0.035) * H;
  // t runs from 1 at the far edge to −0.5, half a footprint nearer than the near edge, so the ground carries on toward you
  const T0 = -0.5, GX = (W >> 1) + 3, GT = kind === 'mesas' ? 300 : 150, NG = GX * GT;
  const hp = new Float32Array(NG), es = new Float32Array(NG);
  const persp = (t: number) => 1 / (1 + 1.3 * t);
  const tOf = (gt: number) => T0 + (1 - T0) * gt / (GT - 1);
  const sv = (L.seed ?? 1) * 3.7;
  const vs = (L.seed ?? 0) + c.seed * 0.37 + L.at * 10, cx = W * (0.3 + 0.4 * ((vs * 7.3) % 1));
  const heads: [number, number, number, number][] = [[0.6, 0.88, 1, 1], [0.06, 0.22, 0.65, -1]];
  let smax = 1e-6;
  for (let gt = 0; gt < GT; gt++) {
    const t = tOf(gt), stretch = 1 + 1.3 * t, k = persp(t);
    for (let gx = 0; gx < GX; gx++) {
      // features shrink toward the middle of the strip (the back wall) as they recede, so each side wall recedes toward the back
      const x = gx * 2, u = ((x - W / 2) * stretch + W / 2) / W * 3 * freq, v = t * 1.5 + sv;
      let s = 0;
      switch (kind) {
        case 'range': {
          // worn ranges: a few massifs along the wall, a main crest toward the back, foothills before it
          const massif = 0.5 + 0.5 * smooth(-0.6, 0.6, N.n(u * 0.45, 3.3));
          s = smooth(-0.1, 0.85, t) * massif * clamp(0.62 + 0.8 * N.eroded(u * 1.4, v * 0.9, 6), 0, 2);
          break;
        }
        case 'hills':
          s = smooth(-0.4, 0.8, t) * (0.5 + 0.5 * N.fbm(u * 1.3, v * 1.3, 4)) + 0.12 * (1 + Math.sin(u * 2.6 + v * 1.7));
          break;
        case 'reef':
          s = smooth(-0.3, 0.7, t) * (0.45 + 0.55 * N.fbm(u * 2.2, v * 2, 4)) + 0.18 * Math.max(0, N.n(u * 14, v * 12));
          break;
        case 'volcano': {
          const dxw = (x - cx) / W * 3 * stretch, dvw = (t - 0.62) * 1.5, d = Math.hypot(dxw, dvw) / 0.5;
          // a broad cone with a flat summit, like Kilimanjaro
          let prof = Math.max(0, 1 - Math.pow(d, 1.35));
          if (d < 0.16) prof = Math.min(prof, 0.86 + 0.04 * N.n(dxw * 40, dvw * 40));
          const g = 1 - Math.abs(N.n(Math.atan2(dvw, dxw) * 6, d * 5));
          s = prof * (0.9 + 0.1 * g * g);
          break;
        }
        case 'mesas': {
          // a plain, scree slopes up to sheer cliffs, flat tops, and here and there a higher butte on top
          const h0 = 0.5 + 0.5 * N.fbm(u * 1.1, v * 1.3, 4);
          s = 0.16 * smooth(0.42, 0.56, h0) + 0.55 * smooth(0.56, 0.585, h0) + 0.45 * smooth(0.69, 0.71, h0);
          s *= smooth(-0.3, 0.4, t);
          break;
        }
        case 'dunes': {
          // crests running across the wall, one behind another: long windward slopes, short steep slip faces
          const ph = v * 3.2 + 0.6 * N.n(u * 0.6, v * 0.8) + 0.25 * N.n(u * 2, v * 2), f = ph - Math.floor(ph);
          const prof = f < 0.7 ? Math.pow(f / 0.7, 1.5) : Math.pow((1 - f) / 0.3, 0.7);
          s = prof * (0.55 + 0.45 * N.n(u * 0.8 + 3, Math.floor(ph) * 1.7)) * smooth(-0.4, 0.3, t);
          break;
        }
        case 'ice': {
          // tabular bergs with sheer walls, floating apart (the sea shows between them)
          const h0 = 0.5 + 0.5 * N.fbm(u * 2.6, v * 2.2, 4);
          s = 0.6 * smooth(0.54, 0.575, h0) + 0.4 * smooth(0.63, 0.66, h0) * (0.6 + 0.4 * N.n(u * 3, v * 3));
          break;
        }
        case 'cliffs': {
          const ux = x / W;
          for (const [x0, x1, kk, face] of heads) {
            if (ux < x0 - 0.01 || ux > x1 + 0.01) continue;
            const tt = clamp((ux - x0) / (x1 - x0), 0, 1), uu = face > 0 ? tt : 1 - tt;
            const rise = Math.pow(Math.min(1, uu / 0.6), 0.7) * Math.min(1, (1 - uu) / 0.03);
            s = Math.max(s, kk * rise * (0.78 + 0.22 * N.fbm(u * 8, v * 3, 4) + 0.1 * N.ridged(u * 20, v * 6, 2)));
          }
          s *= smooth(-0.05, 0.3, t);
          break;
        }
      }
      if (s < 0) s = 0;
      es[gt * GX + gx] = s;
      hp[gt * GX + gx] = s * k;
      if (s > smax) smax = s;
    }
  }
  let mx = 1e-6;
  for (let i = 0; i < NG; i++) if (hp[i] > mx) mx = hp[i];
  const sc = amp / mx;
  for (let i = 0; i < NG; i++) { hp[i] *= sc; es[i] /= smax; }
  // a light smoothing, so knife-edge crests don't alias into sawteeth between the grid's columns
  if (kind === 'reef' || kind === 'cliffs' || kind === 'mesas' || kind === 'ice') boxBlur(hp, GX, GT, 1, 1);
  // slopes across the wall and away from you, and a blurred copy for hollows
  const DX = new Float32Array(NG), DT = new Float32Array(NG), BL = hp.slice();
  boxBlur(BL, GX, GT, 3, 2);
  const dtStep = (1 - T0) / (GT - 1);
  for (let gt = 0; gt < GT; gt++) for (let gx = 0; gx < GX; gx++) {
    const i = gt * GX + gx, l = gx > 0 ? i - 1 : i, r = gx < GX - 1 ? i + 1 : i, d = gt > 0 ? i - GX : i, u = gt < GT - 1 ? i + GX : i;
    DX[i] = (hp[r] - hp[l]) / ((r - l) * 2 || 1);
    DT[i] = (hp[u] - hp[d]) / (((u - d) / GX) * dtStep || 1);
  }

  // colours
  let col = layerColor(c, L);
  if (kind === 'hills') {
    if (c.season === 'autumn' && (L.cover === 'grass' || L.cover === 'fields')) col = mix(col, hex('#b09a4a'), 0.55);
    if (c.season === 'spring' && L.cover !== 'scrub') col = mix(col, hex('#8fc65e'), 0.15);
  }
  if (kind === 'cliffs' && c.snow > 0) col = mix(col, SNOW, c.snow * 0.25);
  let veg = L.veg ? hex(L.veg) : undefined;
  if (veg && c.tint) veg = mix(veg, c.tint, 0.5);
  if (veg && c.season === 'autumn') veg = mix(veg, hex('#9a7b3c'), 0.35);
  if (veg && c.snow > 0) veg = mix(veg, SNOW, c.snow * 0.45);
  const vegLine = L.vegLine ?? 0.3, cover: Cover = L.cover ?? 'grass';
  const snowK = kind === 'range' || kind === 'volcano' ? clamp((L.snow ?? 0) + c.snow * 0.5, 0, 1) : 0;
  const grassCap = hex(c.season === 'winter' && c.snow > 0 ? '#eef3f7' : c.season === 'autumn' ? '#8c8a4a' : '#6f8a4a');
  const coral: RGB[] = ['#d9707a', '#e8a052', '#a77ad0', '#e3cf62', '#5fb8a8'].map(hex);
  const strata: RGB[] = [col, mix(col, hex('#e9c29a'), 0.45), mix(col, hex('#8c4a2e'), 0.4), mix(col, hex('#d6a679'), 0.3), mix(col, hex('#b06a45'), 0.25)];
  const scree = mix(col, hex('#e0b48a'), 0.35), iceBlue = mix(col, hex('#5f97c0'), 0.55), iceGlow = mix(col, hex('#7fd6e6'), 0.6);
  const fieldCols: RGB[] = [col, mix(col, hex('#c8c060'), 0.45), mix(col, hex('#5f8a3a'), 0.4), mix(col, hex('#d9b55a'), 0.55), mix(col, hex('#9aa860'), 0.3)];
  const [hr, hg, hb] = c.haze, snow = c.snow, depthScale = 420 * px;
  let cPrev = NaN, cRow = -1;

  /** shades the terrain point (x, t) seen at row y, with coverage cov */
  const shade = (x: number, t: number, y: number, cov: number) => {
    const gxf = Math.min(GX - 1.001, x * 0.5), gtf = clamp((t - T0) / dtStep, 0, GT - 1.001), ix = gxf | 0, iy = gtf | 0;
    const ax = gxf - ix, ay = gtf - iy, i0 = iy * GX + ix, i1 = i0 + GX;
    const w00 = (1 - ax) * (1 - ay), w10 = ax * (1 - ay), w01 = (1 - ax) * ay, w11 = ax * ay;
    const hh = hp[i0] * w00 + hp[i0 + 1] * w10 + hp[i1] * w01 + hp[i1 + 1] * w11;
    const dx = DX[i0] * w00 + DX[i0 + 1] * w10 + DX[i1] * w01 + DX[i1 + 1] * w11;
    const dt = DT[i0] * w00 + DT[i0 + 1] * w10 + DT[i1] * w01 + DT[i1 + 1] * w11;
    const e = es[i0] * w00 + es[i0 + 1] * w10 + es[i1] * w01 + es[i1 + 1] * w11;
    const cav = clamp((hh - (BL[i0] * w00 + BL[i0 + 1] * w10 + BL[i1] * w01 + BL[i1 + 1] * w11)) / (amp * 0.04 + 1), -1, 1);
    const k = persp(t), wu = (x - W / 2) * (1 + 1.3 * t) + W / 2, wv = (t + 1) * depthScale;
    // faces rising away from you are steep walls; level ground is seen at a glance and catches the sky
    const steep = Math.max(0, dt) * k / (amp * 0.6 + foot), up = 1 / (1 + steep * 1.6 + Math.abs(dx) * 1.2);
    let nx = -tanh(dx * 2.4) * 0.95;
    const tex = kind === 'hills' ? 0 : 0.6 * N.n(wu / (4 * px) + 91.3, wv / (4 * px)) + 0.4 * N.n(wu / (18 * px), wv / (14 * px));
    let r: number, g: number, b: number, kk = 0.74 + 0.3 * up + 0.07 * tex + 0.12 * cav;
    if (kind === 'hills') {
      r = col[0]; g = col[1]; b = col[2];
      const m1 = N.n(wu / (50 * px), wv / (14 * px)), m2 = N.n(wu / (7 * px) + 13, wv / (3 * px));
      switch (cover) {
        case 'grass': case 'moss':
          kk *= 0.92 + 0.1 * m1 + 0.05 * m2;
          if (cover === 'moss') { const q = 0.5 + 0.5 * m1; r += (138 - r) * q * 0.4; g += (122 - g) * q * 0.4; b += (85 - b) * q * 0.4; }
          break;
        case 'forest': case 'spruce': {
          // a canopy of crowns too far off to count: bumps that catch the light
          const cs = (cover === 'spruce' ? 2.6 : 4.2) * px * (L.size ?? 1);
          const cn = cover === 'spruce' ? 0.6 * N.n(wu / (cs * 0.55), wv / (cs * 2)) + 0.4 * N.n(wu / (cs * 0.3) + 5, wv / cs)
            : 0.65 * N.n(wu / cs, wv / (cs * 0.8)) + 0.35 * N.n(wu / (cs * 0.5) + 11, wv / (cs * 0.42));
          const dc = cRow === y && cPrev === cPrev ? cn - cPrev : 0;
          cPrev = cn; cRow = y;
          kk *= 0.72 + 0.36 * cn;
          nx += -dc * (cover === 'spruce' ? 2 : 3) * px / k + cn * 0.1;
          if (c.season === 'autumn' && cover === 'forest') { const a = AUTUMN[(hash2(wu / (cs * 1.6), wv / (cs * 1.2)) * AUTUMN.length) | 0], q = 0.55 * (0.5 + 0.5 * m1); r += (a[0] - r) * q; g += (a[1] - g) * q; b += (a[2] - b) * q; }
          if (snow > 0) { const q = snow * (cover === 'spruce' ? 0.45 : 0.6) * smooth(-0.1, 0.5, cn); r += (SNOW[0] - r) * q; g += (SNOW[1] - g) * q; b += (SNOW[2] - b) * q; }
          break;
        }
        case 'fields': {
          const ffx = wu + 30 * px * N.n(wv / (40 * px), wu / (300 * px)), ffy = wv + 3 * px * N.n(wu / (120 * px), 3);
          const cxl = Math.floor(ffx / (90 * px)), cyl = Math.floor(ffy / (14 * px)), fc = fieldCols[(hash2(cxl, cyl) * fieldCols.length) | 0];
          r = fc[0]; g = fc[1]; b = fc[2];
          const ex = Math.min(ffx / (90 * px) - cxl, cxl + 1 - ffx / (90 * px)) * 90 / k, ey = Math.min(ffy / (14 * px) - cyl, cyl + 1 - ffy / (14 * px)) * 14 / k;
          kk *= 0.96 + 0.05 * m2;
          if (ex < 1.2 || ey < 1.1) { r = col[0] * 0.55; g = col[1] * 0.62; b = col[2] * 0.5; nx += 0.15 * m2; }
          break;
        }
        case 'scrub': {
          kk *= 0.93 + 0.08 * m1;
          const bush = N.n(wu / (2.4 * px) + 3, wv / (2 * px));
          if (bush > 0.5) { const q = Math.min(1, (bush - 0.5) * 4); r *= 1 - 0.55 * q; g *= 1 - 0.45 * q; b *= 1 - 0.6 * q; nx += (bush - 0.5) * 0.8; }
          break;
        }
      }
      if (snow > 0 && cover !== 'forest' && cover !== 'spruce') { const q = snow * 0.8; r += (SNOW[0] - r) * q; g += (SNOW[1] - g) * q; b += (SNOW[2] - b) * q; }
    } else {
      r = col[0]; g = col[1]; b = col[2];
      if (kind === 'cliffs') {
        kk *= 0.93 + 0.09 * Math.sin((hh / k) / (2.8 * px) + 2 * N.n(wu / (60 * px), wv / (20 * px)));
        if (up > 0.62) { const q = smooth(0.62, 0.8, up); r += (grassCap[0] - r) * q; g += (grassCap[1] - g) * q; b += (grassCap[2] - b) * q; }
      }
      if (kind === 'mesas') {
        // strata by height, sharpest on the cliffs; caprock on the tops; pale scree below the walls
        const band = (hh / k) / (amp * 0.075) + 0.6 * N.n(wu / (80 * px), wv / (30 * px));
        const sc = strata[((Math.floor(band) % strata.length) + strata.length) % strata.length];
        const cliff = smooth(0.72, 0.42, up), tc = e > 0.45 ? mul(col, 0.8) : scree;
        r = tc[0] + (sc[0] - tc[0]) * cliff; g = tc[1] + (sc[1] - tc[1]) * cliff; b = tc[2] + (sc[2] - tc[2]) * cliff;
        if (cliff < 0.5 && e > 0.45 && N.n(wu / (2 * px) + 7, wv / (2 * px)) > 0.55) kk *= 0.72;
        if (snow > 0 && up > 0.55) { const q = snow * 0.7; r += (SNOW[0] - r) * q; g += (SNOW[1] - g) * q; b += (SNOW[2] - b) * q; }
      }
      if (kind === 'dunes') {
        // wind ripples on the gentle slopes; the slip faces smooth and a shade deeper
        kk *= 0.98 + (up > 0.6 ? 0.05 * Math.sin((wu * 0.5 + wv * 2.2) / (2.4 * px) + 2.5 * N.n(wu / (30 * px), wv / (10 * px))) : -0.05);
        if (snow > 0) { const q = snow * 0.3; r += (SNOW[0] - r) * q; g += (SNOW[1] - g) * q; b += (SNOW[2] - b) * q; }
      }
      if (kind === 'ice') {
        // white where it faces the sky, blue down the walls, glowing turquoise at the waterline
        const wall = smooth(0.7, 0.35, up), crack = N.n(wu / (1.8 * px) + 5, (hh / k) / (14 * px));
        r = col[0]; g = col[1]; b = col[2];
        r += (iceBlue[0] - r) * wall; g += (iceBlue[1] - g) * wall; b += (iceBlue[2] - b) * wall;
        const low = smooth(0.25, 0, e) * wall;
        r += (iceGlow[0] - r) * low; g += (iceGlow[1] - g) * low; b += (iceGlow[2] - b) * low;
        if (Math.abs(crack) < 0.07 && wall > 0.5) kk *= 0.86;
        kk = 0.9 + 0.12 * up + 0.04 * crack;
      }
      if (kind === 'reef') {
        const cn = N.n(wu / (2.4 * px) + 40, wv / (2.4 * px));
        if (cn > 0.3) { const cc = coral[(hash2(wu / (5 * px), wv / (5 * px)) * 5) | 0], q = Math.min(1, (cn - 0.3) * 2.5) * 0.6; r += (cc[0] - r) * q; g += (cc[1] - g) * q; b += (cc[2] - b) * q; }
        kk *= 1 + 0.2 * up;
      }
      if (veg && e < vegLine + 0.15) {
        const vm = smooth(vegLine + 0.07, vegLine - 0.07, e + 0.1 * N.n(wu / (25 * px), wv / (12 * px)) + 0.1 * cav);
        if (vm > 0) {
          const crown = N.n(wu / (2.6 * px) + 30, wv / (2.2 * px)), kv = 0.78 + 0.3 * crown;
          r += (veg[0] * kv - r) * vm; g += (veg[1] * kv - g) * vm; b += (veg[2] * kv - b) * vm;
          nx = nx * (1 - vm * 0.4) + crown * 0.3 * vm;
        }
      }
      if (snowK > 0 && e > 0.8 - snowK) {
        // snow lies where the ground is gentle and in hollows, and blows off the steep faces
        const line = 1.02 - snowK * 0.85 + 0.1 * N.n(wu / (40 * px), wv / (30 * px)) + 0.22 * (1 - up) - 0.12 * Math.min(0, cav) * -1;
        const sm = smooth(line - 0.025, line + 0.025, e);
        if (sm > 0) { const ks = (0.9 + 0.08 * tex) / kk; r += (SNOW[0] * ks - r) * sm; g += (SNOW[1] * ks - g) * sm; b += (SNOW[2] * ks - b) * sm; nx *= 1 - 0.25 * sm; }
      }
    }
    r *= kk; g *= kk; b *= kk;
    // haze: more with distance, and thicker toward the foot of the range
    const hz = clamp(h + (1 - h) * (0.08 * t + 0.17 * clamp(1 - e * 1.6, 0, 1)), 0, 1);
    r += (hr - r) * hz; g += (hg - g) * hz; b += (hb - b) * hz;
    over(p, y * W + x, r, g, b, cov, rel(nx));
  };

  // a lone landform (a volcano, bergs, headlands) is painted on its own: the plain around it is left to the layers behind
  const nearY = base + (1 - T0) * foot, lone = kind === 'volcano' || kind === 'ice' || kind === 'cliffs';
  for (let x = 0; x < W; x++) {
    let yMin = nearY, tTop = T0, tPrev = T0, yPrev = nearY;
    // stepping exactly on the grid's rows catches every crest: between rows the surface is linear in t
    const gxf = Math.min(GX - 1.001, x * 0.5), ix = gxf | 0, ax = gxf - ix;
    for (let st = 0; st < GT; st++) {
      const t = tOf(st), j = st * GX + ix, hh = hp[j] + (hp[j + 1] - hp[j]) * ax;
      if (lone && hh < amp * 0.03) { tPrev = t; yPrev = base + (1 - t) * foot - hh; continue; }
      const y = base + (1 - t) * foot - hh;
      // a lone peak starts where it rises from the plain, not at the footprint's near edge
      if (lone && yMin === nearY) yMin = Math.min(yMin, Math.ceil(y) + 1);
      if (y < yMin) {
        // the rows now showing belong to the stretch between the last step and this one
        const r0 = Math.max(0, Math.ceil(y)), r1 = Math.min(H, Math.ceil(yMin));
        for (let r = r0; r < r1; r++) shade(x, tPrev + (t - tPrev) * clamp((yPrev - r - 0.5) / (yPrev - y), 0, 1), r, 1);
        yMin = y; tTop = t;
      }
      tPrev = t; yPrev = y;
    }
    const re = Math.floor(yMin);
    if (re >= 0 && re < H && re < yMin) shade(x, tTop, re, Math.ceil(yMin) - yMin);
  }
  // below the near edge: the same ground going on toward you
  const deep = hazed(c, mul(kind === 'range' && veg && vegLine > 0.2 ? veg : col, 0.84), h + (1 - h) * 0.2);
  if (!lone) solidRows(p, Math.ceil(nearY), H, deep);
  if (kind === 'cliffs') {
    // surf breaking along the feet of the headlands
    const R = rng(c.seed * 13 + 5), foam = hazed(c, [250, 252, 255], h);
    for (const [x0, x1, , face] of heads) {
      const fx = (face > 0 ? x1 : x0) * W;
      for (let k = 0; k < 50; k++) {
        const xx = fx + face * R() * (x1 - x0) * W * 0.12 - face * 3 * px, yy = nearY + (R() - 0.4) * 0.008 * H;
        capsule(c, xx, yy, xx + (4 + R() * 14) * px, yy, 0.9 * px, 0.7 * px, foam, 0, 0, 0.8);
      }
    }
  }
}

/** Open water from the horizon to the shore: lighter toward the far edge, streaked with waves that widen as they near. */
function sea(c: Ctx, L: BackdropLayer) {
  const { p, W, H, px } = c, N = new VNoise(c.seed * 43 + 9);
  const base = c.hy - L.at * H, h = L.haze ?? 0, depth = 0.07 * H;
  const col = layerColor(c, L), far = mix(col, c.haze, 0.35);
  for (let y = Math.max(0, Math.floor(base)); y < H; y++) {
    const t = clamp((y + 0.5 - base) / depth, 0, 1);
    const cc = mix(far, col, Math.pow(t, 0.7));
    const sx = (10 + 60 * t) * px, sy = (0.7 + 3.5 * t) * px;
    for (let x = 0; x < W; x++) {
      const cov = y + 1 - base >= 1 ? 1 : y + 1 - base;
      const w = N.n(x / sx, y / sy), w2 = N.n(x / (sx * 0.4) + 7, y / (sy * 0.5));
      const k = 1 + 0.1 * w + 0.05 * w2 + (w > 0.55 ? 0.12 : 0);
      let r = cc[0] * k, g = cc[1] * k, b = cc[2] * k;
      r += (c.haze[0] - r) * h; g += (c.haze[1] - g) * h; b += (c.haze[2] - b) * h;
      const i = y * W + x;
      over(p, i, r, g, b, cov, t * 255);
      if (c.flags && cov >= 1) p.color[(i << 2) + 3] = SEA_ALPHA;
    }
  }
}

/* ---------- strokes and heaps: the brushes for trees, grass, rocks and coral ---------- */

/**
 * A tapered stroke from (x0, y0) to (x1, y1) with rounded ends, shaded as a cylinder: twigs, trunks, grass blades,
 * reeds, cactus arms. ribs puts vertical ribs across it (a saguaro); alpha < 1 lays it on thinly.
 */
function capsule(c: Ctx, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, col: RGB, round = 0.35, ribs = 0, alpha = 1, nxBias = 0) {
  const { p, W, H } = c;
  const mr = Math.max(r0, r1) + 1.5;
  const bx0 = Math.max(0, Math.floor(Math.min(x0, x1) - mr)), bx1 = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + mr));
  const by0 = Math.max(0, Math.floor(Math.min(y0, y1) - mr)), by1 = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + mr));
  if (bx0 > bx1 || by0 > by1) return;
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-6, len = Math.sqrt(l2), qx = -dy / len, qy = dx / len;
  for (let y = by0; y <= by1; y++) {
    for (let x = bx0; x <= bx1; x++) {
      const ax = x + 0.5 - x0, ay = y + 0.5 - y0;
      let t = (ax * dx + ay * dy) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax - dx * t, ey = ay - dy * t, d = Math.sqrt(ex * ex + ey * ey), rr = r0 + (r1 - r0) * t;
      let cov = rr - d + 0.5;
      if (cov <= 0) continue;
      if (cov > 1) cov = 1;
      const across = clamp((ex * qx + ey * qy) / Math.max(rr, 0.5), -1, 1);
      let k = 1 - round + round * Math.sqrt(1 - across * across);
      let nx = across * qx * 0.9 + nxBias;
      if (ribs) { const w = Math.cos(across * Math.PI * ribs); k *= 0.88 + 0.12 * w; nx += 0.25 * Math.sin(across * Math.PI * ribs); }
      over(p, y * W + x, col[0] * k, col[1] * k, col[2] * k, cov * alpha, rel(nx));
    }
  }
}

interface Sphere { x: number; y: number; z: number; r: number; sq: number }

/**
 * A heap of spheres seen from the front: a crown of leaves, a boulder, a coral head. Each pixel shows the front-most
 * sphere's surface, so the heap reads as lumps, each with its own lit and shaded side. Light from the sky brightens
 * what faces up; leafy roughens the outline and speckles the leaves; below flatBottom nothing is painted.
 */
function heap(c: Ctx, S: Sphere[], col: RGB, dark: RGB, h: number, N: VNoise, leafy: number, flatBottom = Infinity, groove = 0) {
  const { p, W, H, px } = c;
  let bx0 = W, bx1 = 0, by0 = H, by1 = 0;
  for (const s of S) {
    const m = s.r * (1 + leafy) + 2;
    bx0 = Math.min(bx0, s.x - m); bx1 = Math.max(bx1, s.x + m); by0 = Math.min(by0, s.y - m * s.sq); by1 = Math.max(by1, s.y + m * s.sq);
  }
  bx0 = Math.max(0, Math.floor(bx0)); bx1 = Math.min(W - 1, Math.ceil(bx1)); by0 = Math.max(0, Math.floor(by0)); by1 = Math.min(H - 1, Math.ceil(Math.min(by1, flatBottom + 1)));
  const hr = c.haze[0], hg = c.haze[1], hb = c.haze[2], row: Sphere[] = [];
  for (let y = by0; y <= by1; y++) {
    row.length = 0;
    for (const s of S) { const m = s.r * (1 + leafy) + 1.5; if (Math.abs(y + 0.5 - s.y) <= m * s.sq) row.push(s); }
    const n = row.length;
    if (!n) continue;
    for (let x = bx0; x <= bx1; x++) {
      const wob = leafy ? 1 + leafy * N.n(x / (2.3 * px), y / (2.3 * px)) : 1;
      let best = -1e9, nx = 0, ny = 0, nz = 1, cov = 0;
      for (let k = 0; k < n; k++) {
        const s = row[k], dx = x + 0.5 - s.x, dy = (y + 0.5 - s.y) / s.sq, r = s.r * wob, d2 = dx * dx + dy * dy;
        if (d2 >= (r + 1) * (r + 1)) continue;
        const d = Math.sqrt(d2), cv = r - d + 0.5;
        if (cv > cov) cov = cv;
        const zz = d < r ? Math.sqrt(r * r - d2) : 0, front = s.z + zz;
        if (front > best) { best = front; const inv = 1 / r; nx = dx * inv; ny = -dy * inv; nz = zz * inv; }
      }
      if (cov <= 0) continue;
      if (cov > 1) cov = 1;
      if (y + 0.5 > flatBottom) cov *= clamp(flatBottom - y + 0.5, 0, 1);
      const sp = leafy ? N.n(x / (1.4 * px) + 50, y / (1.4 * px)) : N.n(x / (3 * px) + 20, y / (3 * px));
      let t = clamp(0.5 + 0.5 * ny, 0, 1) * (0.7 + 0.3 * nz) + sp * (leafy ? 0.16 : 0.1);
      if (groove) t *= 0.8 + 0.2 * Math.abs(Math.sin((x + y * 0.6) / (1.6 * px) + 3 * N.n(x / (9 * px), y / (9 * px))));
      t = clamp(t, 0, 1.1);
      let r = dark[0] + (col[0] - dark[0]) * t, g = dark[1] + (col[1] - dark[1]) * t, b = dark[2] + (col[2] - dark[2]) * t;
      r += (hr - r) * h; g += (hg - g) * h; b += (hb - b) * h;
      over(p, y * W + x, r, g, b, cov, rel(nx * 0.85 + sp * (leafy ? 0.3 : 0.12)));
    }
  }
}

function dot(c: Ctx, x: number, y: number, r: number, col: RGB, alpha = 1) { capsule(c, x, y, x, y, r, r, col, 0.25, 0, alpha); }

/* ---------- trees ---------- */

interface TreeStyle { leaf: RGB; dark: RGB; trunk: RGB; h: number; N: VNoise; R: () => number }

function broadleaf(c: Ctx, x: number, y: number, s: number, t: TreeStyle, kind: TreeKind, trunks: boolean) {
  const { R } = t, px = c.px;
  if (kind === 'shrub') {
    const R0 = s * 0.42, S: Sphere[] = [];
    for (let k = 0; k < 5 + ((R() * 3) | 0); k++) { const a = Math.PI * (0.1 + 0.8 * R()); S.push({ x: x + Math.cos(a) * R0 * 0.7, y: y - Math.sin(a) * R0 * 0.55 - R0 * 0.2, z: R() * R0 * 0.2, r: R0 * (0.4 + R() * 0.25), sq: 0.85 }); }
    heap(c, S, t.leaf, t.dark, t.h, t.N, 0.2, y);
    return;
  }
  const birch = kind === 'birch', jungle = kind === 'jungle';
  const lean = (R() - 0.5) * s * 0.08, cx = x + lean, R0 = s * (birch ? 0.34 : jungle ? 0.42 : 0.37), cy = y - s + R0 * (jungle ? 0.78 : 0.95);
  // trunk and the forks into the crown (a dense wood hides them behind its understory)
  const tw = s * (birch ? 0.022 : jungle ? 0.03 : 0.04);
  if (trunks) {
    capsule(c, x, y, cx, cy + R0 * 0.2, tw, tw * 0.7, t.trunk, 0.45);
    if (birch) for (let k = 0; k < 6; k++) { const yy = y - (0.08 + R() * 0.6) * (y - cy); capsule(c, x - tw * 0.6 + lean * (y - yy) / (y - cy), yy, x + tw * 0.3 + lean * (y - yy) / (y - cy), yy, 0.7 * px, 0.6 * px, mul(t.trunk, 0.22), 0); }
    for (const side of [-1, 1]) if (R() < 0.8) capsule(c, cx, cy + R0 * 0.35, cx + side * R0 * 0.55, cy - R0 * 0.1, tw * 0.55, tw * 0.3, t.trunk, 0.45);
  }
  if (birch) {
    // slender, its leaves hanging in a tall loose crown down two thirds of the stem
    const S: Sphere[] = [];
    for (let k = 0; k < 20; k++) {
      const f = k / 19, half = s * 0.17 * Math.sin(Math.PI * (0.12 + 0.76 * f)), at = R() - 0.5;
      S.push({ x: x + lean * (1 - 0.6 * f) + at * 1.7 * half, y: y - s * (0.95 - 0.62 * f) + Math.abs(at) * s * 0.06, z: R() * half * 0.7, r: s * (0.045 + 0.035 * R()) * (0.7 + 0.6 * Math.sin(Math.PI * f)), sq: 1.15 });
    }
    heap(c, S, t.leaf, t.dark, t.h, t.N, 0.36);
    return;
  }
  const S: Sphere[] = [{ x: cx, y: cy, z: 0, r: R0 * 0.62, sq: jungle ? 0.7 : 0.95 }];
  const lobes = 8 + ((R() * 4) | 0);
  for (let k = 0; k < lobes; k++) {
    const a = Math.PI * (k / (lobes - 1)) * 1.1 - Math.PI * 0.05 + (R() - 0.5) * 0.3;
    const rr = R0 * (jungle ? 0.85 : 0.6) * (0.8 + R() * 0.35);
    S.push({ x: cx + Math.cos(a) * rr, y: cy - Math.sin(a) * rr * (jungle ? 0.45 : 0.62) + R0 * 0.1, z: R0 * 0.25 * R(), r: R0 * (0.34 + R() * 0.18), sq: jungle ? 0.75 : 0.9 });
  }
  for (const side of [-1, 1]) S.push({ x: cx + side * R0 * 0.42, y: cy + R0 * 0.32, z: R0 * 0.3, r: R0 * 0.36, sq: 0.8 });
  heap(c, S, t.leaf, t.dark, t.h, t.N, 0.2);
}

/** A tree in winter: trunk and forking branches, snow along their tops. */
function bareTree(c: Ctx, x: number, y: number, s: number, t: TreeStyle, snowCol: RGB | null, birch: boolean) {
  const { R } = t, px = c.px;
  const branch = (x0: number, y0: number, len: number, ang: number, w: number, depth: number) => {
    const x1 = x0 + Math.sin(ang) * len, y1 = y0 - Math.cos(ang) * len;
    capsule(c, x0, y0, x1, y1, w, w * 0.7, t.trunk, 0.4);
    if (snowCol && depth >= 2 && w > 1.2 * px) capsule(c, x0, y0 - w * 0.55, x1, y1 - w * 0.55, w * 0.32, w * 0.22, snowCol, 0.2, 0, 0.8);
    if (depth <= 0) return;
    const n = 2 + (R() < 0.4 ? 1 : 0);
    for (let k = 0; k < n; k++) branch(x1, y1, len * (0.62 + R() * 0.15), ang + (k - (n - 1) / 2) * (0.5 + R() * 0.3), w * 0.62, depth - 1);
  };
  branch(x, y, s * 0.34, (R() - 0.5) * 0.12, Math.max(0.8 * px, s * (birch ? 0.03 : 0.045)), 4);
}

/** A spruce: tiers of drooping branches, each widest at its tips, lit on top and shaded beneath. */
function spruce(c: Ctx, x: number, y: number, s: number, t: TreeStyle, snow: number) {
  const { p, W, H, px } = c, N = t.N;
  capsule(c, x, y, x, y - s * 0.16, s * 0.022, s * 0.018, t.trunk, 0.4);
  const tiers = 7 + Math.round(s / (18 * px)), w0 = s * (0.19 + t.R() * 0.05), phase = t.R();
  const yTop = y - s, yBot = y - s * 0.09;
  const hr = c.haze[0], hg = c.haze[1], hb = c.haze[2];
  for (let py = Math.max(0, Math.floor(yTop)); py <= Math.min(H - 1, Math.ceil(yBot)); py++) {
    const u = (y - py) / s;
    const tier = (u * tiers + phase) % 1;
    let half = w0 * Math.pow(Math.max(0, 1 - u), 0.92) * (0.6 + 0.4 * Math.pow(1 - tier, 1.6)) * (1 + 0.12 * N.n(py / (2 * px), x));
    if (py + 0.5 < yTop + 1.5 * px) half = Math.min(half, 0.8 * px);
    for (let xx = Math.max(0, Math.floor(x - half - 1)); xx <= Math.min(W - 1, Math.ceil(x + half + 1)); xx++) {
      const dx = xx + 0.5 - x, cov = Math.min(1, half - Math.abs(dx) + 0.5);
      if (cov <= 0) continue;
      const across = dx / Math.max(half, 0.5), sp = N.n(xx / (1.3 * px), py / (1.3 * px));
      const k = 0.58 + 0.42 * Math.pow(1 - tier, 0.7) + 0.12 * sp;
      let r = t.dark[0] + (t.leaf[0] - t.dark[0]) * k, g = t.dark[1] + (t.leaf[1] - t.dark[1]) * k, b = t.dark[2] + (t.leaf[2] - t.dark[2]) * k;
      if (snow > 0.3 && tier > 0.5 && tier < 0.85 && Math.abs(across) < 0.92) { const m = snow * smooth(0.5, 0.62, tier) * (0.7 + 0.3 * sp); r += (SNOW[0] - r) * m; g += (SNOW[1] - g) * m; b += (SNOW[2] - b) * m; }
      r += (hr - r) * t.h; g += (hg - g) * t.h; b += (hb - b) * t.h;
      over(p, py * W + xx, r, g, b, cov, rel(across * 0.75 + sp * 0.2));
    }
  }
}

function acacia(c: Ctx, x: number, y: number, s: number, t: TreeStyle) {
  const { R } = t;
  const cy = y - s * 0.66, R0 = s * 0.5, tw = s * 0.032;
  const forkY = y - s * 0.32;
  capsule(c, x, y, x + (R() - 0.5) * s * 0.05, forkY, tw, tw * 0.8, t.trunk, 0.4);
  for (let k = 0; k < 3; k++) { const ex = x + (k - 1) * R0 * 0.55 + (R() - 0.5) * s * 0.1; capsule(c, x, forkY, ex, cy + s * 0.04, tw * 0.7, tw * 0.4, t.trunk, 0.4); }
  const S: Sphere[] = [];
  const n = 7 + ((R() * 4) | 0);
  for (let k = 0; k < n; k++) { const u = k / (n - 1) * 2 - 1; S.push({ x: x + u * R0 * 0.85 + (R() - 0.5) * s * 0.05, y: cy - (1 - u * u) * s * 0.05 + (R() - 0.5) * s * 0.03, z: R() * s * 0.05, r: R0 * (0.24 + R() * 0.12), sq: 0.36 }); }
  heap(c, S, t.leaf, t.dark, t.h, t.N, 0.22);
}

function palm(c: Ctx, x: number, y: number, s: number, t: TreeStyle) {
  const { R } = t, px = c.px;
  const lean = (R() - 0.5) * s * 0.4, tx = x + lean, ty = y - s * 0.95;
  let px0 = x, py0 = y;
  for (let k = 1; k <= 10; k++) {
    const u = k / 10, bx = x + lean * u * u, by = y - s * 0.95 * u;
    capsule(c, px0, py0, bx, by, s * (0.034 - 0.012 * u), s * (0.034 - 0.012 * u), k % 2 ? t.trunk : mul(t.trunk, 0.85), 0.5);
    px0 = bx; py0 = by;
  }
  const fronds = 9 + ((R() * 3) | 0);
  for (let f = 0; f < fronds; f++) {
    const a = Math.PI * (f / (fronds - 1)) * 1.15 - Math.PI * 0.075 + (R() - 0.5) * 0.2;
    const dx = Math.cos(a), dy = -Math.sin(a), len = s * (0.42 + R() * 0.12), droop = 0.55 + R() * 0.35;
    let sx = tx, sy = ty;
    const col = f % 3 ? t.leaf : mul(t.leaf, 0.85);
    for (let k = 1; k <= 12; k++) {
      const u = k / 12, fx = tx + dx * len * u, fy = ty + dy * len * u + droop * len * u * u * 0.9;
      capsule(c, sx, sy, fx, fy, 1.1 * px, 0.8 * px, mul(col, 0.8), 0.2);
      const ll = s * 0.11 * (1 - u * 0.55);
      for (const side of [-1, 1]) capsule(c, fx, fy, fx + side * dy * ll * 0.4 - dx * ll * 0.2, fy + ll * 0.8, 1.3 * px, 0.5 * px, col, 0.3, 0, 1, side * 0.3);
      sx = fx; sy = fy;
    }
  }
}

function cactus(c: Ctx, x: number, y: number, s: number, t: TreeStyle) {
  const { R } = t, w = s * 0.07;
  capsule(c, x, y, x, y - s * 0.8, w, w * 0.95, t.leaf, 0.55, 3.5);
  const arms = 1 + ((R() * 2.5) | 0);
  for (let k = 0; k < arms; k++) {
    const side = k % 2 ? 1 : -1, ay = y - s * (0.3 + R() * 0.25), ax = x + side * s * (0.16 + R() * 0.05), top = ay - s * (0.15 + R() * 0.2);
    capsule(c, x, ay, ax, ay, w * 0.75, w * 0.75, t.leaf, 0.5, 0);
    capsule(c, ax, ay, ax, top, w * 0.75, w * 0.7, t.leaf, 0.55, 3);
  }
}

function reeds(c: Ctx, x: number, y: number, s: number, t: TreeStyle) {
  const { R } = t, px = c.px;
  for (let k = 0; k < 5; k++) {
    const bx = x + (R() - 0.5) * s * 0.35, hgt = s * (0.6 + R() * 0.55), lean = (R() - 0.5) * s * 0.3;
    capsule(c, bx, y, bx + lean, y - hgt, 1.4 * px, 0.35 * px, k % 2 ? t.leaf : mul(t.leaf, 0.86), 0.3);
    if (R() > 0.55) { const hx = bx + lean * 0.8, hy = y - hgt * 0.8; capsule(c, hx, hy, hx + lean * 0.1, hy - s * 0.12, 2.2 * px, 2.2 * px, t.trunk, 0.5); }
  }
}

function trees(c: Ctx, L: BackdropLayer) {
  const { W, H, px } = c, kind = L.tree ?? 'broadleaf';
  const R = rng(Math.floor((L.seed ?? 1) * 997 + c.seed * 31 + L.at * 1000)), N = new VNoise(c.seed * 59 + (L.seed ?? 1) * 3);
  const base = c.hy - L.at * H, sz = (L.size ?? 0.06) * H, h = L.haze ?? 0, rows = L.rows ?? 1, density = L.density ?? 1;
  const own = layerColor(c, L);
  const winterBare = c.season === 'winter' && DECIDUOUS.has(kind);
  let leaf = own;
  if (c.season === 'spring' && DECIDUOUS.has(kind)) leaf = mix(own, hex('#8cc760'), 0.25);
  if (c.season === 'autumn' && kind === 'reeds') leaf = mix(own, hex('#b09a4a'), 0.45);
  if (c.snow > 0 && !winterBare && kind !== 'reeds') leaf = mix(leaf, SNOW, c.snow * 0.12);
  const trunk = hex(kind === 'birch' ? '#c4c0ae' : kind === 'palm' ? '#7a6a52' : kind === 'reeds' ? '#6b4a2a' : '#4a3a2c');
  const crownW = { conifer: 0.42, broadleaf: 0.62, birch: 0.5, shrub: 0.8, jungle: 0.75, acacia: 1, palm: 0.9, cactus: 0.4, reeds: 0.35 }[kind];
  const spacing = sz * crownW * 0.9 / density;
  const groundAt = (x: number) => base - sz * 0.12 * (1 + N.n(x / (260 * px), 4.4));
  const snowCol = c.snow > 0 ? SNOW : null;
  for (let row = 0; row < rows; row++) {
    const back = rows - 1 - row, scale = 1 - back * 0.18, rh = h + back * 0.09;
    const yOff = -back * sz * 0.16, n = Math.ceil(W / spacing) + 1;
    // the understory: a dark mass of leaves under a dense wood, down to the floor, so no sky shows between the trunks
    const dense = density >= 0.9 && (kind === 'broadleaf' || kind === 'jungle' || kind === 'conifer');
    if (dense) {
      const top = new Float32Array(W);
      for (let x = 0; x < W; x++) top[x] = groundAt(x) + yOff - sz * scale * (kind === 'conifer' ? 0.22 : 0.36) * (1 + 0.3 * N.n(x / (5 * px), row * 7.7) + 0.2 * N.n(x / (30 * px), row));
      // in winter the wood's floor shows through bare branches: grey-brown, dusted with snow
      const und = hazed(c, winterBare ? mix([112, 102, 92], SNOW, c.snow * 0.35) : mix(mul(leaf, 0.7), [60, 52, 44], 0.12), rh);
      fillUnder(c, top, und, row === rows - 1);
      // the stems that stand in its shade
      if (row === rows - 1) for (let k = 0, n = Math.ceil(W / (spacing * 0.42)); k < n; k++) {
        const x = Math.min(W - 1, (k + R()) * spacing * 0.42), near = R(), w = sz * (0.006 + 0.014 * near);
        capsule(c, x, groundAt(x) + sz * (0.04 + 0.22 * near), x + (R() - 0.5) * sz * 0.05, top[x | 0] + sz * 0.03, w, w * 0.72, mix(mul(und, 0.75), hazed(c, winterBare ? [92, 80, 68] : [116, 100, 80], rh), 0.25 + 0.5 * near), 0.4);
      }
    }
    for (let i = 0; i < n; i++) {
      const x = (i + R() * 0.85) * spacing - spacing * 0.5, y = groundAt(x) + yOff + R() * sz * 0.08, s = sz * scale * (0.72 + R() * 0.5);
      let lc = leaf;
      if (c.season === 'autumn' && DECIDUOUS.has(kind)) lc = mix(own, AUTUMN[(R() * AUTUMN.length) | 0], 0.55 + R() * 0.3);
      const shade = 0.88 + R() * 0.22;
      const st: TreeStyle = { leaf: mul(lc, shade * 1.12), dark: mul(lc, shade * 0.42), trunk: hazed(c, trunk, rh), h: rh, N, R };
      // now and then a giant stands clear of the canopy
      const giant = kind === 'jungle' && R() < 0.12 ? 1.45 : 1;
      switch (kind) {
        case 'conifer': spruce(c, x, y, s * 1.1, st, c.snow); break;
        case 'acacia': acacia(c, x, y, s, st); break;
        case 'palm': palm(c, x, y, s, { ...st, leaf: hazed(c, mul(lc, shade), rh) }); break;
        case 'cactus': cactus(c, x, y, s, { ...st, leaf: hazed(c, mul(lc, shade), rh) }); break;
        case 'reeds': reeds(c, x, y, s, { ...st, leaf: hazed(c, mul(lc, shade), rh) }); break;
        default:
          if (winterBare) bareTree(c, x, y, s, { ...st, trunk: hazed(c, kind === 'birch' ? trunk : [96, 84, 74], rh) }, snowCol && hazed(c, SNOW, rh), kind === 'birch');
          else {
            broadleaf(c, x, y, s * giant, st, kind, !dense || giant > 1);
            if (c.season === 'spring' && DECIDUOUS.has(kind) && R() < 0.35) {
              const bc = hazed(c, BLOSSOM[(R() * BLOSSOM.length) | 0], rh);
              for (let k = 0; k < 14; k++) dot(c, x + (R() - 0.5) * s * 0.55, y - s * (0.55 + R() * 0.35), Math.max(0.8 * px, s * 0.018), bc);
            }
          }
      }
    }
  }
}

/**
 * A wood's understory: leaves from a ragged line down, darkening as they go; the front row then carries on as the
 * forest floor all the way down (rows behind it stop where the next row covers them).
 */
function fillUnder(c: Ctx, top: Float32Array, col: RGB, toFloor: boolean) {
  const { p, W, H, px } = c;
  const N = new VNoise(c.seed * 61 + 5), depth = 40 * px;
  const c32 = new Uint32Array(p.color.buffer, p.color.byteOffset, W * H);
  const floor = (255 << 24 | Math.round(col[2] * 0.82) << 16 | Math.round(col[1] * 0.82) << 8 | Math.round(col[0] * 0.82)) >>> 0;
  for (let x = 0; x < W; x++) {
    const tp = top[x], end = toFloor ? H : Math.min(H, Math.ceil(tp + depth));
    for (let y = Math.max(0, Math.floor(tp)); y < end; y++) {
      const d = y + 0.5 - tp, i = y * W + x;
      if (d > depth) { c32[i] = floor; p.relief[i] = 128; continue; }
      const cov = y + 1 - tp >= 1 ? 1 : y + 1 - tp, lf = N.n(x / (2.2 * px), y / (2 * px));
      const k = (0.98 + 0.18 * lf) * (1 - 0.18 * d / depth);
      over(p, i, col[0] * k, col[1] * k, col[2] * k, cov, rel(0.35 * lf));
    }
  }
}

/* ---------- small things: grass, rocks, houses, kelp, coral ---------- */

function grass(c: Ctx, L: BackdropLayer) {
  const { W, H, px } = c, R = rng(c.seed * 67 + Math.round(L.at * 1000));
  const base = c.hy - L.at * H, sz = (L.size ?? 0.03) * H, h = L.haze ?? 0;
  let col = layerColor(c, L);
  if (c.season === 'autumn') col = mix(col, hex('#b8a050'), 0.4);
  if (c.season === 'spring') col = mix(col, hex('#8fd060'), 0.2);
  if (c.snow > 0) col = mix(col, SNOW, c.snow * 0.55);
  const n = Math.floor((L.density ?? 1) * W / (6 * px));
  const flowers = c.season === 'spring' || c.season === 'summer' ? (L.flowers ?? 0) * (c.snow > 0 ? 0 : 1) : 0;
  const petals: RGB[] = ['#f4d23c', '#ffffff', '#c58ad8', '#f08a6a'].map(hex);
  for (let i = 0; i < n; i++) {
    const x = R() * W, y = base + R() * sz * 0.7, hgt = sz * (0.35 + R() * 0.7);
    const cc = hazed(c, mul(col, 0.78 + R() * 0.42), h);
    for (let k = 0; k < 3; k++) {
      const lean = (R() - 0.5) * hgt * 0.8;
      capsule(c, x + k * 2 * px, y, x + k * 2 * px + lean, y - hgt * (0.7 + R() * 0.3), 1.1 * px, 0.3 * px, cc, 0.25);
    }
    if (R() < 0.12 * flowers) dot(c, x + (R() - 0.5) * 4 * px, y - hgt * 0.8, 1.6 * px, hazed(c, petals[(R() * petals.length) | 0], h));
  }
}

function rock(c: Ctx, x: number, y: number, w: number, col: RGB, h: number, N: VNoise, R: () => number) {
  const S: Sphere[] = [{ x, y: y - w * 0.15, z: 0, r: w * 0.62, sq: 0.62 + R() * 0.2 }];
  if (R() < 0.6) S.push({ x: x + (R() - 0.5) * w * 0.9, y: y - w * 0.05, z: w * 0.1, r: w * (0.3 + R() * 0.2), sq: 0.7 });
  const cc = mul(col, 0.9 + R() * 0.2);
  heap(c, S, hazed(c, mul(cc, 1.12), h), hazed(c, mul(cc, 0.45), h), 0, N, 0, y);
  if (c.snow > 0.3) heap(c, [{ x, y: y - w * 0.42, z: 0, r: w * 0.45, sq: 0.22 }], hazed(c, SNOW, h), hazed(c, mul(SNOW, 0.8), h), 0, N, 0.15, y - w * 0.32);
}

function rocks(c: Ctx, L: BackdropLayer) {
  const { W, H } = c, R = rng(c.seed * 71 + Math.round(L.at * 1000)), N = new VNoise(c.seed * 73 + 1);
  const base = c.hy - L.at * H, sz = (L.size ?? 0.03) * H, col = layerColor(c, L), n = Math.floor((L.density ?? 0.3) * W / (sz * 3.5));
  for (let i = 0; i < n; i++) rock(c, R() * W, base + R() * sz * 0.5, sz * (0.5 + R() * 1.1), col, L.haze ?? 0, N, R);
}

/**
 * The ground from the foot of the painted hills and woods down to the land, which hides most of it, and shows more
 * where it falls away along a wall: growth in patches that widen toward you, and on them tufts, bushes and stones, in
 * rows that come nearer until a metre of the painting is a metre of the wall.
 */
function ground(c: Ctx, L: BackdropLayer) {
  const { p, W, H, px } = c, N = new VNoise(c.seed * 47 + 2), R = rng(c.seed * 53 + 7), g = L.growth ?? {}, base = c.hy - L.at * H;
  // (in autumn what is green turns; snow and sand stay as they are)
  const seasoned = (col: RGB) => (c.season === 'autumn' ? mix(col, hex('#a8904a'), (g.evergreen ? 0.15 : 0.6) * clamp((col[1] - (col[0] + col[2]) / 2) / 30, 0, 1)) : c.season === 'spring' ? mix(col, hex('#8fd060'), 0.1) : col), snowed = (col: RGB, k: number) => (c.snow > 0 ? mix(col, SNOW, c.snow * k) : col);
  const own = layerColor(c, L), col = snowed(seasoned(own), 0.8), patch = snowed(g.patch ? mix(seasoned(hex(g.patch)), own, 0.35) : mul(col, 0.86), 0.76);
  const rise = Float32Array.from({ length: W }, (_, x) => base + 5 * px * N.n(x / (75 * px), 2.2) + 2 * px * N.n(x / (17 * px), 7.7));
  for (let y = Math.max(0, Math.floor(base - 7 * px)); y < H; y++) {
    // (the noise doubles its size in steps, one fading into the next, so nothing is drawn out sideways)
    const d = Math.max(0, y - base), size = Math.log2(3 + d / (7 * px)), step = Math.floor(size), f = smooth(0.15, 0.85, size - step), a = 1 / (px * 2 ** step), b = a / 2, u = step * 31.7, row = 1.05 - 0.2 * Math.min(1, d / (420 * px));
    const at = (sx: number, sy: number, x: number) => N.n(x * a * sx + u, y * a * sy + u) * (1 - f) + N.n(x * b * sx + u + 31.7, y * b * sy + u + 31.7) * f;
    for (let x = 0; x < W; x++) {
      const cov = Math.min(1, y + 1 - rise[x]);
      if (cov <= 0) continue;
      const m = smooth(-0.15, 0.6, at(0.07, 0.26, x)) * 0.75, grain = at(0.55, 1.5, x), k = row * (1 + 0.085 * grain);
      over(p, y * W + x, (col[0] + (patch[0] - col[0]) * m) * k, (col[1] + (patch[1] - col[1]) * m) * k, (col[2] + (patch[2] - col[2]) * m) * k, cov, rel(0.22 * grain));
    }
  }
  const { tufts = 0, bushes = 0, stones = 0, flowers = 0, evergreen } = g, leaf = hex(g.leaf ?? '#4f7036'), blade = seasoned(mix(own, hex(g.blade ?? '#7d9a4a'), 0.5)), stone = hex(g.stone ?? '#85827a'), blooms = c.season === 'winter' || c.season === 'autumn' || c.snow > 0 ? 0 : flowers;
  const petals: RGB[] = ['#f4d23c', '#ffffff', '#c58ad8', '#f08a6a'].map(hex), bare = c.season === 'winter' && !evergreen;
  for (let y = base + 7 * px, metre = 0; y < H + 24 * px; y += 0.42 * metre) {
    metre = (9 + 29 * Math.min(1, (y - base) / (330 * px))) * px;
    const h = 0.07 * (1 - Math.min(1, (y - base) / (200 * px))), some = (each: number, draw: (x: number, y: number) => void) => { for (let k = Math.floor((W / metre) * each + R()); k > 0; k--) draw(R() * W, y + (R() - 0.5) * 0.4 * metre); };
    some(stones * 0.09, (x, y) => rock(c, x, y, metre * (0.12 + 0.6 * R() * R()), stone, h, N, R));
    some(bushes * 0.16, (x, y) => {
      // (they stand in thickets, with open ground between)
      if (N.n(x / (150 * px), y / (60 * px) + 9) < R() * 0.9 - 0.5) return;
      const s = metre * (0.9 + 1.5 * R()), lc = snowed(c.season === 'autumn' && !evergreen ? mix(leaf, AUTUMN[(R() * AUTUMN.length) | 0], 0.5) : leaf, evergreen ? 0.3 : 0.15), k = 0.85 + R() * 0.3, st: TreeStyle = { leaf: mul(lc, k * 1.12), dark: mul(lc, k * 0.42), trunk: hazed(c, [96, 84, 74], h), h, N, R };
      if (bare) bareTree(c, x, y, s * 0.8, st, c.snow > 0 ? hazed(c, SNOW, h) : null, false); else broadleaf(c, x, y, s, st, 'shrub', false);
    });
    some(tufts * 0.62, (x, y) => {
      const tall = metre * (0.16 + 0.34 * R()), cc = hazed(c, snowed(mul(blade, 0.72 + R() * 0.5), 0.5), h);
      for (let k = 0; k < 5; k++) { const lean = (R() - 0.5) * tall * 0.9, foot = x + (k - 2) * tall * 0.09; capsule(c, foot, y, foot + lean, y - tall * (0.6 + R() * 0.4), Math.max(0.7 * px, tall * 0.045), 0.3 * px, cc, 0.25); }
      if (R() < 0.3 * blooms) dot(c, x + (R() - 0.5) * tall * 0.5, y - tall * 0.9, Math.max(1.2 * px, tall * 0.11), hazed(c, petals[(R() * petals.length) | 0], h));
    });
  }
}

/** Convex polygon (points in order round it), with antialiased edges. */
function poly(c: Ctx, pts: number[], col: RGB, nx: number, alpha = 255) {
  const { p, W, H } = c, n = pts.length / 2;
  let bx0 = W, bx1 = 0, by0 = H, by1 = 0, area = 0;
  for (let k = 0; k < n; k++) { const x = pts[k * 2], y = pts[k * 2 + 1]; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); const x2 = pts[((k + 1) % n) * 2], y2 = pts[((k + 1) % n) * 2 + 1]; area += x * y2 - x2 * y; }
  const sgn = area > 0 ? 1 : -1;
  const E: number[] = [];
  for (let k = 0; k < n; k++) {
    const x0 = pts[k * 2], y0 = pts[k * 2 + 1], x1 = pts[((k + 1) % n) * 2], y1 = pts[((k + 1) % n) * 2 + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1;
    E.push(-(y1 - y0) / l * sgn, (x1 - x0) / l * sgn, x0, y0);
  }
  for (let y = Math.max(0, Math.floor(by0)); y <= Math.min(H - 1, Math.ceil(by1)); y++) {
    for (let x = Math.max(0, Math.floor(bx0)); x <= Math.min(W - 1, Math.ceil(bx1)); x++) {
      let m = 1e9;
      for (let k = 0; k < n; k++) { const d = (x + 0.5 - E[k * 4 + 2]) * E[k * 4] + (y + 0.5 - E[k * 4 + 3]) * E[k * 4 + 1]; if (d < m) m = d; }
      const cov = -m + 0.5;
      if (cov <= 0) continue;
      const i = y * W + x;
      over(p, i, col[0], col[1], col[2], cov > 1 ? 1 : cov, rel(nx));
      if (alpha !== 255 && c.flags && cov >= 1) p.color[(i << 2) + 3] = alpha;
    }
  }
}

function houses(c: Ctx, L: BackdropLayer) {
  const { W, H, px } = c, R = rng(c.seed * 79 + Math.round(L.at * 1000));
  const base = c.hy - L.at * H, sz = (L.size ?? 0.06) * H, h = L.haze ?? 0, own = layerColor(c, L);
  const walls = ['#d9cbb4', '#c9b7a0', '#e0d6c4', '#b8c3c9', '#d7b9a0', '#cfc2a8'].map(hex), roofs = ['#8a4f3c', '#5f5a5a', '#7a5a46', '#6e3f35', '#53585f'].map(hex);
  const snowy = c.season === 'winter' && c.snow > 0;
  let x = R() * sz * 2;
  while (x < W) {
    const w = sz * (0.9 + R() * 0.8), hh = sz * (0.5 + R() * 0.3), rh = sz * (0.32 + R() * 0.18), y = base + R() * sz * 0.1, side = R() < 0.5 ? -1 : 1, sw = w * (0.4 + R() * 0.3);
    const wall = hazed(c, mix(walls[(R() * walls.length) | 0], own, 0.25), h), roof = hazed(c, snowy ? SNOW : roofs[(R() * roofs.length) | 0], h);
    const x0 = x, x1 = x + w, xm = (x0 + x1) / 2, top = y - hh, apex = top - rh;
    // the side wall and roof slope seen past the gable end, then the gable end facing you
    const sx = side > 0 ? x1 : x0, ex = sx + side * sw;
    poly(c, [sx, y, sx, top, ex, top - sw * 0.12, ex, y - sw * 0.05], mul(wall, 0.82), side * 0.8);
    poly(c, [xm, apex, sx, top, ex, top - sw * 0.12, xm + side * sw, apex - sw * 0.12], roof, side * 0.45);
    poly(c, [x0, y, x0, top, xm, apex, x1, top, x1, y], wall, -side * 0.08);
    capsule(c, xm, apex, side > 0 ? x0 - 1.5 * px : x1 + 1.5 * px, top + 1.5 * px, 1.2 * px, 1.2 * px, mul(roof, 0.8), 0.2);
    // windows (they light up at night) and a door
    const win = hazed(c, [70, 82, 96], h * 0.6);
    for (const u of [0.2, 0.62]) poly(c, [x0 + w * u, top + hh * 0.22, x0 + w * u + w * 0.17, top + hh * 0.22, x0 + w * u + w * 0.17, top + hh * 0.5, x0 + w * u, top + hh * 0.5], win, 0, GLOW_ALPHA);
    if (R() < 0.7) poly(c, [xm - w * 0.08, y, xm - w * 0.08, y - hh * 0.42, xm + w * 0.08, y - hh * 0.42, xm + w * 0.08, y], mul(wall, 0.55), 0);
    if (R() < 0.6) { const cx = xm + side * sw * 0.5; poly(c, [cx, apex + rh * 0.2, cx, apex - rh * 0.3, cx + 4 * px, apex - rh * 0.3, cx + 4 * px, apex + rh * 0.28], mul(roof, 0.7), side * 0.3); }
    x += w + sw + sz * (0.6 + R() * 3.5) / (L.density ?? 0.5);
  }
}

function kelp(c: Ctx, L: BackdropLayer) {
  const { W, H, px } = c, R = rng(Math.floor((L.seed ?? 1) * 997 + c.seed * 31 + L.at * 1000));
  const base = c.hy - L.at * H, sz = (L.size ?? 0.4) * H * c.hk, h = L.haze ?? 0, col = layerColor(c, L);
  const n = Math.floor((L.density ?? 1) * 46);
  const bladder = hazed(c, mix(col, hex('#c9a24a'), 0.6), h);
  for (let i = 0; i < n; i++) {
    const x = R() * W, hgt = sz * (0.55 + R() * 0.6), phase = R() * 6, amp = (6 + R() * 10) * px;
    const cc = hazed(c, mul(col, 0.85 + R() * 0.3), h), blade = hazed(c, mix(mul(col, 1.1), hex('#9a8a3a'), 0.2), h);
    let sx = x, sy = base + 0.02 * H;
    const steps = Math.max(8, Math.round(hgt / (10 * px)));
    for (let k = 1; k <= steps; k++) {
      const u = k / steps, fx = x + Math.sin(u * 5 + phase) * amp * u, fy = base + 0.02 * H - hgt * u;
      capsule(c, sx, sy, fx, fy, 2.2 * px, 1.8 * px, cc, 0.4);
      if (k < steps) {
        const side = k % 2 ? 1 : -1, bl = (12 + 14 * (1 - u)) * px * (0.8 + R() * 0.5);
        capsule(c, fx, fy, fx + side * bl * 0.55, fy - bl * 0.45, 1.6 * px, 3.2 * px, blade, 0.35, 0, 1, side * 0.3);
        capsule(c, fx + side * bl * 0.55, fy - bl * 0.45, fx + side * bl * 0.9, fy - bl * 1.05, 3.2 * px, 0.6 * px, blade, 0.35, 0, 1, side * 0.3);
        dot(c, fx + side * 1.5 * px, fy, 2 * px, bladder);
      }
      sx = fx; sy = fy;
    }
  }
}

/** Coral heads, sea fans, branching coral and sponges along the near reef. */
function corals(c: Ctx, L: BackdropLayer) {
  const { p, W, H, px } = c, R = rng(c.seed * 83 + 3), N = new VNoise(c.seed * 89 + 2);
  const base = c.hy - L.at * H, sz = (L.size ?? 0.06) * H, h = L.haze ?? 0, own = layerColor(c, L);
  const pal: RGB[] = [own, ...['#e8a052', '#b77ad9', '#e8d064', '#6fc3b5', '#e86a8a'].map(hex)];
  const n = Math.floor((L.density ?? 1) * W / (sz * 1.6));
  for (let i = 0; i < n; i++) {
    const x = R() * W, y = base + R() * sz * 0.3, s = sz * (0.5 + R() * 0.7), cc = hazed(c, pal[(R() * pal.length) | 0], h), dark = hazed(c, mul(pal[(R() * pal.length) | 0], 0.45), h);
    const kind = (R() * 4) | 0;
    if (kind === 0) {
      heap(c, [{ x, y: y - s * 0.2, z: 0, r: s * 0.45, sq: 0.62 }], cc, dark, 0, N, 0.05, y, 1);
    } else if (kind === 1) {
      const branch = (x0: number, y0: number, len: number, ang: number, w: number, depth: number) => {
        const x1 = x0 + Math.sin(ang) * len, y1 = y0 - Math.cos(ang) * len;
        capsule(c, x0, y0, x1, y1, w, w * 0.8, cc, 0.4);
        if (depth > 0) for (const da of [-0.45, 0.4]) branch(x1, y1, len * 0.72, ang + da + (R() - 0.5) * 0.3, w * 0.75, depth - 1);
      };
      branch(x, y, s * 0.3, (R() - 0.5) * 0.3, Math.max(1, s * 0.05), 3);
    } else if (kind === 2) {
      // a sea fan: a lattice spread across a half-disc
      const rr = s * 0.6;
      for (let yy = Math.max(0, Math.floor(y - rr)); yy <= Math.min(H - 1, Math.ceil(y)); yy++) {
        for (let xx = Math.max(0, Math.floor(x - rr)); xx <= Math.min(W - 1, Math.ceil(x + rr)); xx++) {
          const dx = xx + 0.5 - x, dy = y - (yy + 0.5), d = Math.hypot(dx, dy * 1.2);
          if (dy < 0 || d > rr) continue;
          const a = Math.atan2(dx, dy), lat = Math.max(1 - Math.abs(((a * 9) % 1 + 1) % 1 - 0.5) * 7, 1 - Math.abs(((d / (3 * px)) % 1) - 0.5) * 5, 0);
          const edge = clamp(rr - d + 0.5, 0, 1) * (0.35 + 0.65 * lat) * (0.85 + 0.15 * N.n(xx / (3 * px), yy / (3 * px)));
          over(p, yy * W + xx, cc[0], cc[1], cc[2], edge, 128);
        }
      }
    } else {
      for (let k = 0; k < 3 + ((R() * 3) | 0); k++) {
        const tx = x + (R() - 0.5) * s * 0.5, th = s * (0.35 + R() * 0.45), tw = s * (0.06 + R() * 0.04);
        capsule(c, tx, y, tx, y - th, tw, tw * 1.1, cc, 0.5);
        heap(c, [{ x: tx, y: y - th, z: 0, r: tw * 0.75, sq: 0.35 }], dark, mul(dark, 0.5), 0, N, 0);
      }
    }
  }
}

/* ---------- a band ---------- */

/** Paints one band's layers, back to front, into a plate (cleared first). */
export function paintBand(p: Plate, layers: BackdropLayer[], o: PaintOptions) {
  const { W, H } = p;
  const haze = hex(o.haze);
  // transparent pixels keep the haze colour, so texture filtering at a silhouette's edge blends toward haze, not black
  const px32 = new Uint32Array(p.color.buffer, p.color.byteOffset, W * H);
  p.color.set([haze[0], haze[1], haze[2], 0], 0);
  px32.fill(px32[0]);
  p.relief.fill(128);
  const c: Ctx = {
    p, W, H, px: Math.max(0.25, W / 4096), hy: o.horizon * H, haze, season: o.season ?? 'summer', snow: o.snow ?? 0, tint: o.tint ? hex(o.tint) : undefined,
    hk: o.height ?? 1, ground: o.ground ? hex(o.ground) : undefined, seed: o.seed, flags: !!o.flags,
  };
  for (const L of layers) {
    switch (L.kind) {
      case 'mountains': terrain(c, L, 'range'); break;
      case 'volcano': terrain(c, L, 'volcano'); break;
      case 'cliffs': terrain(c, L, 'cliffs'); break;
      case 'reef': terrain(c, L, 'reef'); break;
      case 'hills': terrain(c, L, 'hills'); break;
      case 'mesas': terrain(c, L, 'mesas'); break;
      case 'dunes': terrain(c, L, 'dunes'); break;
      case 'ice': terrain(c, L, 'ice'); break;
      case 'sea': sea(c, L); break;
      case 'ground': ground(c, L); break;
      case 'trees': trees(c, L); break;
      case 'grass': grass(c, L); break;
      case 'rocks': rocks(c, L); break;
      case 'houses': houses(c, L); break;
      case 'kelp': kelp(c, L); break;
      case 'corals': corals(c, L); break;
    }
  }
}

/** Everything one repaint needs: each band's size, layers and options, and the clouds. */
export interface PaintJob {
  id: number;
  bands: { W: number; H: number; layers: BackdropLayer[]; opts: PaintOptions }[];
  clouds: { W: number; H: number; amount: number; kind: CloudKind; horizon: number; seed: number };
}
export interface PaintResult { id: number; bands: { color: Uint8ClampedArray; relief: Uint8Array }[]; clouds: Uint8ClampedArray }

/** Paints a whole backdrop: in the worker, or on the main thread where workers are unavailable. */
export function paintBackdrop(job: PaintJob): PaintResult {
  const bands = job.bands.map((b) => { const p = newPlate(b.W, b.H); paintBand(p, b.layers, b.opts); return { color: p.color, relief: p.relief }; });
  const cl = newPlate(job.clouds.W, job.clouds.H);
  paintClouds(cl, job.clouds.amount, job.clouds.kind, job.clouds.horizon, job.clouds.seed);
  return { id: job.id, bands, clouds: cl.color };
}

/* ---------- clouds ---------- */

/**
 * Paints the clouds into a plate that tiles across its width (the shader drifts it round the walls with the wind).
 * Each pixel stores how brightly it is lit from the left, from above and from the right (premultiplied by its cover),
 * and its cover, so the shader can light the clouds from wherever the sun is and colour them with the hour.
 */
export function paintClouds(p: Plate, amount: number, kind: CloudKind, horizon: number, seed: number) {
  const { W, H } = p, col = p.color, px = W / 2048;
  col.fill(0);
  if (amount <= 0) return;
  const R = rng(seed), N = new VNoise(seed * 3 + 1);
  const hy = horizon * H;
  const [L0, L1, L2] = [[-0.72, 0.6, 0.35], [0, 0.85, 0.53], [0.72, 0.6, 0.35]].map(([x, y, z]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; });
  const put = (x: number, y: number, a: number, l0: number, l1: number, l2: number) => {
    const xx = ((x % W) + W) % W, i = (y * W + xx) << 2, k = 1 - a;
    col[i] = l0 * 255 * a + col[i] * k; col[i + 1] = l1 * 255 * a + col[i + 1] * k; col[i + 2] = l2 * 255 * a + col[i + 2] * k; col[i + 3] = a * 255 + col[i + 3] * k;
  };
  /**
   * One heap of cloud: spheres melted together (each adds (1 − d²/r²)² to a density), dissolving at a level base. The
   * surface's slope gives its normal, small lumps roughen it, and it darkens toward the base.
   */
  const cloud = (S: Sphere[], baseY: number, alpha: number, fuzz: number) => {
    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, rs = 0;
    for (const s of S) { bx0 = Math.min(bx0, s.x - s.r * 1.1); bx1 = Math.max(bx1, s.x + s.r * 1.1); by0 = Math.min(by0, s.y - s.r * s.sq * 1.1); rs += s.r; }
    rs /= S.length;
    const yTop = by0, n = S.length, T = 0.2, x0 = Math.floor(bx0), wspan = Math.ceil(bx1) - x0 + 1;
    const lumpRow = new Float32Array(wspan).fill(NaN);
    for (let y = Math.max(0, Math.floor(by0)); y <= Math.min(H - 1, Math.ceil(baseY + 1)); y++) {
      const shadow = 0.48 + 0.52 * smooth(baseY, yTop + (baseY - yTop) * 0.2, y);
      let lPrev = NaN;
      for (let xi = 0; xi < wspan; xi++) {
        const x = x0 + xi;
        let D = 0, gx = 0, gy = 0;
        for (let k = 0; k < n; k++) {
          const s = S[k], dx = x + 0.5 - s.x, dy = (y + 0.5 - s.y) / s.sq, r2 = s.r * s.r, t2 = (dx * dx + dy * dy) / r2;
          if (t2 >= 1) continue;
          const q = 1 - t2, k4 = -4 * q / r2;
          D += q * q; gx += k4 * dx; gy += k4 * dy / s.sq;
        }
        const lump = fuzz * (N.n(x / (11 * px), y / (9 * px)) + 0.35 * N.n(x / (4.5 * px) + 9, y / (4 * px)));
        const dlx = lPrev === lPrev ? lump - lPrev : 0, dly = lumpRow[xi] === lumpRow[xi] ? lump - lumpRow[xi] : 0;
        lPrev = lump; lumpRow[xi] = lump;
        const Dv = D + lump;
        if (Dv <= T - 0.05) continue;
        const cov = smooth(T - 0.05, T + 0.07, Dv) * smooth(baseY + px, baseY - (6 + 3.5 * N.n(x / (24 * px), 3.3) + 1.5 * N.n(x / (7 * px), 6.1)) * px, y);
        if (cov <= 0) continue;
        // height above the cloud's outline grows like √(density): steep at the rim, rounded on top
        const kk = rs / (2 * Math.sqrt(Math.max(0.004, Dv - T + 0.03)));
        let nx = -(gx + dlx * 0.9) * kk, ny = (gy + dly * 0.9) * kk;
        const nl = Math.sqrt(nx * nx + ny * ny + 1);
        nx /= nl; ny /= nl;
        const nz = 1 / nl;
        const v0 = 0.5 + 0.5 * (nx * L0[0] + ny * L0[1] + nz * L0[2]), v1 = 0.5 + 0.5 * (nx * L1[0] + ny * L1[1] + nz * L1[2]), v2 = 0.5 + 0.5 * (nx * L2[0] + ny * L2[1] + nz * L2[2]);
        put(x, y, cov * alpha, clamp(Math.pow(v0, 1.5) * shadow, 0, 1), clamp(Math.pow(v1, 1.5) * shadow, 0, 1), clamp(Math.pow(v2, 1.5) * shadow, 0, 1));
      }
    }
  };
  const cumulus = (cx: number, baseY: number, w: number, tall: number, sq: number, alpha: number) => {
    const S: Sphere[] = [], hgt = w * 0.42 * tall;
    const nb = 4 + ((R() * 3) | 0);
    for (let k = 0; k < nb; k++) { const u = k / (nb - 1) - 0.5; S.push({ x: cx + u * w * 0.9, y: baseY - hgt * 0.22, z: (0.5 - Math.abs(u)) * w * 0.2, r: w * (0.15 + R() * 0.07), sq }); }
    const nm = 3 + ((R() * 3) | 0);
    for (let k = 0; k < nm; k++) { const u = (k / Math.max(1, nm - 1) - 0.5) * 0.7; S.push({ x: cx + u * w + (R() - 0.5) * w * 0.1, y: baseY - hgt * (0.45 + R() * 0.15), z: w * 0.1, r: w * (0.17 + R() * 0.08), sq }); }
    const nt = 1 + ((R() * (tall > 1.3 ? 4 : 2.5)) | 0);
    for (let k = 0; k < nt; k++) S.push({ x: cx + (R() - 0.5) * w * 0.45, y: baseY - hgt * (0.7 + 0.35 * k / Math.max(1, nt - 1) * (tall - 0.6)), z: w * 0.15, r: w * (0.13 + R() * 0.07), sq });
    for (const s of S) s.r *= 1.2;
    cloud(S, baseY, alpha, 0.1);
  };
  // far clouds low over the horizon first: small, flat and faint; then nearer ones higher up, bigger and rounder
  const n = Math.round(4 + amount * 12);
  const list: { alt: number; x: number }[] = [];
  for (let i = 0; i < n; i++) list.push({ alt: Math.pow(R(), 0.8), x: R() * W });
  list.sort((a, b) => a.alt - b.alt);
  for (const { alt, x } of list) {
    const baseY = hy - (0.06 + alt * 0.62) * (hy - 0.06 * H), scale = 0.35 + 0.75 * alt;
    if (kind === 'cirrus' && alt > 0.35) continue;
    const w = W * 0.075 * scale * (0.6 + amount * 0.6) * (0.7 + R() * 0.6);
    cumulus(x, baseY, w, kind === 'towering' && alt > 0.4 ? 1.6 + R() * 0.6 : 0.85 + R() * 0.35, 0.55 + 0.4 * alt, 0.75 + 0.25 * alt);
  }
  if (kind === 'cirrus' || kind === 'stratus') {
    // high wisps or long low layers
    const streaks = Math.round(6 + amount * 10);
    for (let i = 0; i < streaks; i++) {
      const high = kind === 'cirrus', y0 = high ? hy * (0.12 + R() * 0.4) : hy - (0.02 + R() * 0.1) * hy, x0 = R() * W, len = W * (high ? 0.06 + R() * 0.1 : 0.12 + R() * 0.2), th = (high ? 3 : 6) * px * (0.6 + R());
      const slope = high ? (R() - 0.5) * 0.25 : 0;
      for (let x = Math.floor(x0); x < x0 + len; x++) {
        const u = (x - x0) / len, env = Math.sin(u * Math.PI);
        const yc = y0 + slope * (x - x0) + 3 * px * N.n(x / (60 * px), i);
        for (let y = Math.max(0, Math.floor(yc - th * 2)); y <= Math.min(H - 1, Math.ceil(yc + th * 2)); y++) {
          const d = Math.abs(y + 0.5 - yc) / th, a = clamp(1 - d, 0, 1) * env * (high ? 0.5 : 0.42) * (0.6 + 0.4 * N.n(x / (8 * px), y / (2 * px) + i));
          if (a > 0.01) put(x, y, a, 0.78, 0.86, 0.78);
        }
      }
    }
  }
  // stored premultiplied, so texture filtering never darkens the soft edges
  for (let i = 0; i < W * H * 4; i += 4) { const a = col[i + 3] / 255; col[i] *= a; col[i + 1] *= a; col[i + 2] *= a; }
}

/* ---------- a still picture of a backdrop, for postcards ---------- */

export interface StillLight { top: string; horizon: string; under: boolean; sun?: [number, number]; /** which side the light comes from, −1 left .. 1 right */ side?: number }

/**
 * Composes painted bands and clouds into one picture (RGBA, rows top to bottom), lit by a late-morning sun on the right:
 * the CPU twin of the backdrop shader, for the postcards in the picker.
 */
export function composeStill(out: Uint8ClampedArray, W: number, H: number, bands: Plate[], clouds: Plate | null, horizon: number, L: StillLight) {
  const top = hex(L.top), hor = hex(L.horizon), hv = horizon;
  const sun = L.sun ?? [0.78, 0.2], side = L.side ?? 0.6;
  for (let y = 0; y < H; y++) {
    const v = y / H, t = clamp((hv - v) / hv, 0, 1), k = Math.pow(t, 0.6);
    for (let x = 0; x < W; x++) {
      let r = hor[0] + (top[0] - hor[0]) * k, g = hor[1] + (top[1] - hor[1]) * k, b = hor[2] + (top[2] - hor[2]) * k;
      const i = y * W + x, j = i << 2;
      if (!L.under) {
        const dx = (x / W - sun[0]) * (W / H), dy = v - sun[1], ds = Math.sqrt(dx * dx + dy * dy);
        const glow = Math.exp(-ds * 7) * 0.35 + (ds < 0.045 ? 1 : 0);
        r += (255 - r) * glow; g += (246 - g) * glow; b += (225 - b) * glow;
      }
      if (clouds) {
        const a = clouds.color[j + 3] / 255;
        if (a > 0) { const lit = (clouds.color[j + 1] * 0.4 + clouds.color[j + 2] * 0.6) / 255 / a; const sh = mix(hor, top, 0.35); const cr = sh[0] * 0.72 + (255 - sh[0] * 0.72) * lit, cg = sh[1] * 0.74 + (252 - sh[1] * 0.74) * lit, cb = sh[2] * 0.8 + (250 - sh[2] * 0.8) * lit; r += (cr - r) * a; g += (cg - g) * a; b += (cb - b) * a; }
      }
      for (const p of bands) {
        const a = p.color[j + 3] / 255;
        if (a <= 0) continue;
        const nx = p.relief[i] / 127.5 - 1, diff = L.under ? 0.62 : clamp(0.62 + 0.62 * nx * side, 0.06, 1.3), light = 0.38 + 0.62 * diff;
        r += (p.color[j] * light - r) * a; g += (p.color[j + 1] * light - g) * a; b += (p.color[j + 2] * light - b) * a;
      }
      out[j] = r; out[j + 1] = g; out[j + 2] = b; out[j + 3] = 255;
    }
  }
}
