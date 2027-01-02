import * as THREE from 'three';
import { sampleNoise } from '../core/noise.ts';
import type { Season } from '../core/types.ts';
import { LOOK } from '../materials/dress.mjs';
import { NUMBER } from '../materials/library.mjs';
import { photosOf } from '../materials/photos.mjs';
import { SPREAD } from '../materials/spread.mjs';
import { weathered } from '../sky/surface.ts';
import { GROUND_TYPES, groundColours, groundPhoto } from './groundTypes.ts';
import { MOST, type StrataStyle } from './strata.ts';

export { GROUND_INDEX, GROUND_TYPES, groundColours, type GroundType } from './groundTypes.ts';

/**
 * The ground: its painted kinds, how they meet, and the material that shows them. Which kind shows is decided per pixel.
 * For every vertex of the painted grid a `PaintMap` holds the two kinds that count most within a metre of it; the shader
 * reads the four vertices round a pixel, bends the lookup with noise and weighs the kinds, so that two kinds of ground run
 * into each other in tongues and tufts, as far as they are of that sort: a meadow thins out into soil over a stride or two,
 * a road has an edge. The CPU can ask the same question (`dominantGround`), so that grass, flowers and pebbles thin out
 * where the ground does. In the realistic look (materials/dress.mjs) every kind shows its photograph instead of its two
 * colours.
 */

/* ======================= the painted grid ======================= */
/** how far round a vertex the kinds of ground count (m) */
const MEET = 1.05;
interface Cells { i0: number; i1: number; j0: number; j1: number }
/** the painted kinds of ground as the shader reads them: for every vertex the kind that counts most there, the next, and how much that one does */
export class PaintMap {
  readonly texture: THREE.DataTexture;
  private data: Uint8Array;
  /** the kinds painted here, and the numbers of what they wear at a time of year */
  private kinds = new Set<number>();
  private worn: Set<number> | null = null;
  private when?: Season;
  /** the vertices that count, as steps along x and z, and how much each does */
  private near: [number, number, number][] = [];
  constructor(private paint: Uint8Array, readonly nx: number, readonly nz: number, dx: number, dz: number) {
    const ri = Math.min(6, Math.floor(MEET / dx)), rj = Math.min(6, Math.floor(MEET / dz));
    for (let j = -rj; j <= rj; j++) for (let i = -ri; i <= ri; i++) { const d = Math.hypot(i * dx, j * dz) / (MEET + Math.max(dx, dz) * 0.5); if (d < 1) this.near.push([i, j, (1 - d * d) ** 2]); }
    this.data = new Uint8Array(nx * nz * 4);
    this.texture = new THREE.DataTexture(this.data, nx, nz, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.update();
  }
  /** the paint changed (`where`: only there) */
  update(where?: Cells) {
    const { paint, nx, nz, near, data } = this, r = near[0] ? Math.max(-near[0][0], -near[0][1]) : 0, much = new Float32Array(GROUND_TYPES.length);
    if (told.kinds < GROUND_TYPES.length) seasonGround(told.season);
    const { i0, i1, j0, j1 } = where ?? { i0: 0, i1: nx - 1, j0: 0, j1: nz - 1 };
    for (let j = Math.max(0, j0 - r); j <= Math.min(nz - 1, j1 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i1 + r); i++) {
      const k = j * nx + i, own = paint[k];
      let next = own, sum = 0;
      much.fill(0);
      for (const [a, b, w] of near) {
        const x = i + a, z = j + b;
        if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
        const t = paint[z * nx + x];
        much[t] += w; sum += w;
        if (t !== own && (next === own || much[t] > much[next])) next = t;
      }
      // (a kind keeps the upper hand where it is painted, so that a narrow path still shows)
      data[k * 4] = own; data[k * 4 + 1] = next; data[k * 4 + 2] = next === own ? 0 : Math.round(255 * Math.min(0.42, much[next] / sum)); data[k * 4 + 3] = 255;
    }
    this.kinds = new Set(paint); this.worn = null;
    this.texture.needsUpdate = true;
  }
  /** the materials its kinds show in the realistic look */
  get photos(): Set<number> {
    if (!this.worn || this.when !== told.season) {
      this.when = told.season;
      this.worn = new Set([...this.kinds].map((t) => NUMBER[(GROUND_TYPES[t] && groundPhoto(GROUND_TYPES[t], told.season)) ?? ''] ?? 0));
    }
    return this.worn;
  }
  /** the map as the CPU reads it, for a grid whose first vertex lies at (x0, z0) */
  grid(x0: number, z0: number, dx: number, dz: number): PaintGrid { return { map: this.data, nx: this.nx, nz: this.nz, x0, z0, dx, dz }; }
  dispose() { this.texture.dispose(); }
}

/* ======================= which kind shows (CPU twin of the shader) ======================= */
export interface PaintGrid { map: Uint8Array; nx: number; nz: number; x0: number; z0: number; dx: number; dz: number }
const nl = new Float32Array(4), nm = new Float32Array(4), nj = new Float32Array(4);
const jitterCoef = (t: number) => [Math.sin(t * 1.7 + 0.3), Math.cos(t * 1.3 + 1.1), Math.sin(t * 2.9 + 2.0), Math.cos(t * 0.7 + 0.4)];
const JITTER = Array.from({ length: 256 }, (_, t) => jitterCoef(t));
/** how sharply two kinds of ground part, by how far one is ahead of the other: 3 lets them run far into each other */
const parts = (t: number) => 3 * (GROUND_TYPES[t]?.edge ?? 1);
/** the kinds of ground around a point and a score for each. Returns how many kinds */
function groundScores(g: PaintGrid, x: number, z: number, types: number[], scores: number[]) {
  sampleNoise(x * 0.02, z * 0.02, nl);
  sampleNoise(x * 0.11 + 0.37, z * 0.11 + 0.61, nm);
  sampleNoise(x * 0.23 + 0.13, z * 0.23 + 0.29, nj);
  const gx = (x + (nl[0] - 0.5) * 0.9 + (nm[0] - 0.5) * 0.36 - g.x0) / g.dx;
  const gz = (z + (nl[1] - 0.5) * 0.9 + (nm[1] - 0.5) * 0.36 - g.z0) / g.dz;
  const bx = Math.floor(gx), bz = Math.floor(gz), fx = gx - bx, fz = gz - bz;
  const wc = [(1 - fx) * (1 - fz), fx * (1 - fz), (1 - fx) * fz, fx * fz];
  let n = 0;
  for (let i = 0; i < 4; i++) {
    const k = (Math.min(g.nz - 1, Math.max(0, bz + (i >> 1))) * g.nx + Math.min(g.nx - 1, Math.max(0, bx + (i & 1)))) * 4, share = g.map[k + 2] / 255;
    for (let two = 0; two < 2; two++) {
      const t = g.map[k + two], w = wc[i] * (two ? share : 1 - share);
      if (w <= 0) continue;
      let s = 0;
      while (s < n && types[s] !== t) s++;
      if (s === n) { if (n === 4) continue; types[n] = t; scores[n] = 0; n++; }
      scores[s] += w;
    }
  }
  if (n > 1) for (let s = 0; s < n; s++) {
    const k = JITTER[types[s]];
    scores[s] += (((nj[0] - 0.5) * k[0] + (nj[1] - 0.5) * k[1] + (nj[2] - 0.5) * k[2] + (nj[3] - 0.5) * k[3]) * 1.5) / parts(types[s]);
  }
  return n;
}
const _t = [0, 0, 0, 0], _w = [0, 0, 0, 0];
/** the kind of ground that shows at a point; with `chance` (0..1) one of those that run into each other there, each as often as it shows */
export function dominantGround(g: PaintGrid, x: number, z: number, chance?: number) {
  const n = groundScores(g, x, z, _t, _w);
  let best = 0, second = -1;
  for (let k = 1; k < n; k++) if (_w[k] > _w[best]) { second = best; best = k; } else if (second < 0 || _w[k] > _w[second]) second = k;
  if (chance === undefined || second < 0) return _t[best];
  const near = Math.exp((_w[second] - _w[best]) * Math.max(parts(_t[best]), parts(_t[second])));
  return _t[chance < near / (1 + near) ? second : best];
}

/* ======================= shared uniforms ======================= */
/** (stands in while no free-form area is selected) */
export const EMPTY_SELECTION = createSelectionTexture(new Float32Array([1e3]), 1, 1);
/** bare grey rock: what the steep sides of a land show in the realistic look, unless they show its layers */
const CRAG = NUMBER['granite-cliff'] ?? 0;
/** how many kinds of ground the shader can know, how many it does (a material can become one at any time, see ownGround.ts), and in the colours of which season */
const KINDS = 256, told = { kinds: 0, season: 'summer' as Season };
/**
 * What the shader knows of the kinds of ground, one column of texels for each: its colour and speckle; its other colour and
 * how much it ripples under water; its material's number, how far that is tinted, and 1 if its steep sides are made of it too
 * (those of a land are bare rock) or 2 if they are as far up as the sea wets them; and how sharply it parts from others.
 */
function kindTable(season: Season) {
  const n = KINDS, d = new Float32Array(n * 4 * 4), c = new THREE.Color();
  told.kinds = GROUND_TYPES.length; told.season = season;
  GROUND_TYPES.forEach((g, i) => {
    const shown = groundPhoto(g, season), photo = NUMBER[shown ?? ''] ?? 0, [one, two] = groundColours(g, season), turned = one !== g.color && shown === g.photo;
    d.set([...c.set(one).toArray(), g.grain ?? 0.12], i * 4);
    d.set([...c.set(two).toArray(), g.ripple ?? 0], (n + i) * 4);
    // (the photograph of green grass takes on more of a colour that is not its own)
    d.set([photo, turned ? 0.9 : g.tint ?? 0.5, g.whole ? 1 : g.sea ? 2 : 0, 0], (n * 2 + i) * 4);
    d.set([parts(i), 0, 0, 0], (n * 3 + i) * 4);
  });
  return d;
}
function kindTexture() {
  const t = new THREE.DataTexture(kindTable('summer'), KINDS, 4, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}
/** gives every kind of ground the colours of a season */
export function seasonGround(season: Season) {
  const t = GROUND_UNIFORMS.uKinds.value;
  (t.image.data as unknown as Float32Array).set(kindTable(season));
  t.needsUpdate = true;
}
/** distance to a free-form selection's outline, one texel per terrain vertex (read with texelFetch, so no float filtering is needed) */
export function createSelectionTexture(sdf: Float32Array, nx: number, nz: number) {
  const t = new THREE.DataTexture(sdf, nx, nz, THREE.RedFormat, THREE.FloatType);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
/** the kinds of ground and the editor overlays, shared by every ground mesh (the noise and the weather come from core/air.ts) */
export const GROUND_UNIFORMS = {
  uKinds: { value: kindTexture() },
  uRockTint: { value: new THREE.Color('#7d7466') },
  // editor overlays: a selected area, a brush / stamp footprint and a top-view grid.
  // uSelOpt: (on, shape: 0 box · 1 oval · 2 free, soft-edge width, time for the marching ants)
  uSelRect: { value: new THREE.Vector4() },
  uSelOpt: { value: new THREE.Vector4() },
  // a free shape's distance field over the terrain grid: (x0, z0, 1/dx, 1/dz) and (nx, nz)
  uSelTex: { value: EMPTY_SELECTION as THREE.Texture },
  uSelMap: { value: new THREE.Vector4(0, 0, 1, 1) },
  uSelN: { value: new THREE.Vector2(1, 1) },
  uCursor: { value: new THREE.Vector4() },
  uCursorOpt: { value: new THREE.Vector4(0, 1, 0, 0) },
  uCursorCol: { value: new THREE.Color('#ffffff') },
  uGridOn: { value: 0 },
};

const FRAG_PARS = /* glsl */ `
uniform sampler2D uPaint;
uniform vec4 uGrid;
uniform vec2 uGridN;
uniform float uOverlay;
uniform highp sampler2D uKinds;
uniform highp sampler2D phTable;
uniform highp sampler2DArray phColour;
uniform highp sampler2DArray phMaps;
uniform vec2 phDeep;
uniform float phReal;
uniform vec3 uRockTint;
uniform vec3 uBeds[${MOST}];
uniform vec3 uStone;
uniform vec4 uSelRect;
uniform vec4 uSelOpt;
uniform sampler2D uSelTex;
uniform vec4 uSelMap;
uniform vec2 uSelN;
uniform vec4 uCursor;
uniform vec4 uCursorOpt;
uniform vec3 uCursorCol;
uniform float uGridOn;
varying vec3 vGW;
varying vec3 vGN;
${SPREAD}
// how the ground leans (in the world), what shines in it by itself, its roughness and how open it lies, for the lighting further down
vec3 ddLean = vec3(0.0), ddShine = vec3(0.0);
float ddRough = 0.96, ddOpen = 1.0;
// a vertex of the painted grid: the kind that counts most there, the next, and how much that one does
vec3 ddAt(ivec2 c) { return texelFetch(uPaint, clamp(c, ivec2(0), ivec2(uGridN) - 1), 0).rgb * vec3(255.0, 255.0, 1.0); }
vec4 ddKind(float t, int row) { return texelFetch(uKinds, ivec2(int(t + 0.5), row), 0); }
// how much of a steep side here is made of a kind of ground itself, and not of bare rock; high: how far above the sea it is
float ddOwn(float sides, float high) { return sides < 1.5 ? sides : 1.0 - smoothstep(0.6, 1.2, high); }
// the rock of a land in its beds: thick ones, each of a colour, with thin ones in them. uStone says how many colours they have
// (0: the rock is grey, whatever the land is made of), where they begin, and which photograph the rock wears
float ddOne(float n) { return fract(sin(n * 91.7 + uStone.y) * 437.5); }
vec3 ddBed(float i) { return uBeds[int(ddOne(i) * uStone.x)] * (0.84 + 0.28 * ddOne(i + 31.0)); }
vec3 ddBeds(float y, float thick, float px) {
  float b = y / thick, i = floor(b), w = clamp(px / thick, 0.02, 0.14);
  return mix(ddBed(i - 1.0), ddBed(i), smoothstep(-w, w, b - i - 0.15 - 0.7 * ddOne(i + 7.0)));
}
// a material on one plane, added up in ddC (its colour and height) and ddM (its maps): returns its slope along that plane
vec4 ddC, ddM;
vec2 ddLaid(vec2 p, vec2 dx, vec2 dy, float per, float w) {
  // (read only once, on a slow device, it would show itself repeating across a hillside: with the distance it blurs into its own colour)
  float blur = phDeep.x < 0.5 ? max(1.0, 0.2 * smoothstep(12.0, 70.0, distance(vGW, cameraPosition)) / max(max(length(dx), length(dy)) * per, 1e-5)) : 1.0;
  untileDx = dx * per * blur; untileDy = dy * per * blur;
  vec4 k, m; phTake(p * per, k, m);
  vec2 n = m.xy * 2.0 - 1.0;
  ddC += k * w; ddM += m * w;
  return n / max(sqrt(max(0.0, 1.0 - dot(n, n))), 0.4) * w;
}
/**
 * The material of a kind of ground here: laid flat, or against a steep side. Gives its colour and the height of its
 * surface; the way it leans, its roughness, its shade and how strongly it glows.
 */
void ddPhoto(float number, vec3 dx, vec3 dy, float side, vec3 way, out vec4 c, out vec3 lean, out vec3 rest) {
  vec4 row = texelFetch(phTable, ivec2(int(number + 0.5), 0), 0);
  phPlan(int(number + 0.5));
  ddC = ddM = vec4(0.0); lean = vec3(0.0);
  if (side < 0.98) { vec2 s = ddLaid(vec2(vGW.x, -vGW.z), vec2(dx.x, -dx.z), vec2(dy.x, -dy.z), row.y, 1.0 - side); lean += vec3(s.x, 0.0, -s.y); }
  if (side > 0.02) {
    vec2 g = sign(way.xz), k = pow(abs(way.xz), vec2(4.0)); k /= max(k.x + k.y, 1e-5);
    if (k.x > 0.02) { vec2 s = ddLaid(vec2(-vGW.z * g.x, vGW.y), vec2(-dx.z * g.x, dx.y), vec2(-dy.z * g.x, dy.y), row.y, side * k.x); lean += vec3(0.0, s.y, -s.x * g.x); }
    if (k.y > 0.02) { vec2 s = ddLaid(vec2(vGW.x * g.y, vGW.y), vec2(dx.x * g.y, dx.y), vec2(dy.x * g.y, dy.y), row.y, side * k.y); lean += vec3(s.x * g.y, s.y, 0.0); }
  }
  c = ddC; rest = vec3(ddM.b, row.w > 0.5 ? 1.0 : ddM.a, row.w == 2.0 ? ddM.a * texelFetch(phTable, ivec2(int(number + 0.5), 3), 0).w : 0.0);
}
// distance to a free-form selection's outline (negative inside), bilinear between grid vertices
float ddSelSd(vec2 p) {
  vec2 g = (p - uSelMap.xy) * uSelMap.zw;
  vec2 b = floor(g);
  vec2 f = g - b;
  ivec2 c = ivec2(b), hi = ivec2(uSelN) - 1;
  float s00 = texelFetch(uSelTex, clamp(c, ivec2(0), hi), 0).r;
  float s10 = texelFetch(uSelTex, clamp(c + ivec2(1, 0), ivec2(0), hi), 0).r;
  float s01 = texelFetch(uSelTex, clamp(c + ivec2(0, 1), ivec2(0), hi), 0).r;
  float s11 = texelFetch(uSelTex, clamp(c + ivec2(1, 1), ivec2(0), hi), 0).r;
  return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
}
`;

const FRAG_COLOR = /* glsl */ `
float ddLine = 0.0;
vec3 ddLineCol = vec3(0.0);
{
  vec2 p = vGW.xz;
  vec4 nl = texture2D(weNoise, p * 0.02);
  vec4 nm = texture2D(weNoise, p * 0.11 + vec2(0.37, 0.61));
  vec4 nj = texture2D(weNoise, p * 0.23 + vec2(0.13, 0.29));
  vec4 nh = texture2D(weNoise, p * 2.1 + vec2(0.71, 0.53));
  // warp the lookup so edges between kinds of ground wander naturally
  vec2 g = (p + (nl.rg - 0.5) * 0.9 + (nm.rg - 0.5) * 0.36 - uGrid.xy) * uGrid.zw;
  vec2 b = floor(g);
  vec2 f = g - b;
  ivec2 c = ivec2(b);
  vec3 tc[4]; float wc[4];
  tc[0] = ddAt(c); tc[1] = ddAt(c + ivec2(1, 0)); tc[2] = ddAt(c + ivec2(0, 1)); tc[3] = ddAt(c + ivec2(1, 1));
  wc[0] = (1.0 - f.x) * (1.0 - f.y); wc[1] = f.x * (1.0 - f.y); wc[2] = (1.0 - f.x) * f.y; wc[3] = f.x * f.y;
  float tone = clamp((nl.b - 0.5) * 1.6 + (nm.b - 0.5) * 0.5 + 0.5, 0.0, 1.0), up = normalize(vGN).y;
  // the two kinds of ground that count most at this spot, and how much the second does beside the first (0 .. 1)
  float t0 = tc[0].x, t1 = -1.0, near = 0.0;
  if (tc[0].z + tc[1].z + tc[2].z + tc[3].z > 0.0 || tc[1].x != t0 || tc[2].x != t0 || tc[3].x != t0) {
    float st[4]; float sc[4];
    for (int s = 0; s < 4; s++) { st[s] = -1.0; sc[s] = 0.0; }
    for (int i = 0; i < 8; i++) {
      vec3 q = tc[i >> 1]; bool own = (i & 1) == 0;
      float t = own ? q.x : q.y, w = wc[i >> 1] * (own ? 1.0 - q.z : q.z);
      if (w > 0.0) for (int s = 0; s < 4; s++) if (st[s] < 0.0 || st[s] == t) { st[s] = t; sc[s] += w; break; }
    }
    float s0 = -9.0, s1 = -9.0;
    for (int s = 0; s < 4; s++) {
      float t = st[s];
      if (t < 0.0) continue;
      vec4 k = vec4(sin(t * 1.7 + 0.3), cos(t * 1.3 + 1.1), sin(t * 2.9 + 2.0), cos(t * 0.7 + 0.4));
      float v = sc[s] + dot(nj - 0.5, k) * 1.5 / ddKind(t, 3).x;
      if (v > s0) { t1 = s0 < -5.0 ? -1.0 : t0; s1 = s0; t0 = t; s0 = v; } else if (v > s1) { t1 = t; s1 = v; }
    }
    if (t1 >= 0.0) near = exp((s1 - s0) * max(ddKind(t0, 3).x, ddKind(t1, 3).x));
  }
  vec4 a0 = ddKind(t0, 0), b0 = ddKind(t0, 1), k0 = ddKind(t0, 2), a1 = a0, b1 = b0, k1 = k0;
  if (t1 >= 0.0) { a1 = ddKind(t1, 0); b1 = ddKind(t1, 1); k1 = ddKind(t1, 2); }
  // (in plain colours they part more sharply: there are no stones and blades to hide the gradient)
  float over = near * near / (1.0 + near * near);
  vec3 want0 = mix(a0.rgb, b0.rgb, tone), want1 = mix(a1.rgb, b1.rgb, tone), col = mix(want0, want1, over);
  float grain = mix(a0.a, a1.a, over), ripple = mix(b0.a, b1.a, over), salt = mix(min(k0.b, 1.0), min(k1.b, 1.0), over);
  float dw = weLevelAt(p) - vGW.y, steep = smoothstep(0.92, 0.6, up), shown = 0.0;
  float high = weWaterY < -1e3 ? 0.0 : (nm.g - 0.5) * 1.2 - dw, own0 = ddOwn(k0.b, high), own1 = ddOwn(k1.b, high);
  col *= 1.0 + (nh.a - 0.5) * grain * 2.0 + (nh.b - 0.5) * 0.06;
  vec3 stone = uRockTint;
  if (uStone.x > 0.5) {
    // (what runs down over the edges has darkened the beds in streaks)
    float y = vGW.y + (nl.g - 0.5) * 3.0 + (nm.g - 0.5) * 0.7, px = fwidth(vGW.y);
    stone = mix(ddBeds(y, 4.6, px), ddBeds(y, 0.8, px), 0.4 * smoothstep(0.4, 0.12, px)) * (1.0 - 0.4 * smoothstep(0.54, 0.72, nj.r));
  }
  // bare rock shows through on steep slopes; a reef's own sides are reef, uneven in its light and dark
  col = mix(mix(col, stone * (0.85 + 0.3 * nm.a), (uStone.x > 0.5 ? smoothstep(0.92, 0.74, up) * 0.95 : steep * 0.55)), col * mix(1.0, 0.66 + 0.68 * nm.a, steep), mix(own0, own1, over));
  if (phReal > 0.5) {
    // the photographs of the two kinds that count most here; the one whose surface stands higher shows
    vec3 dx = dFdx(vGW), dy = dFdy(vGW), way = normalize(vGN), lean, lean1;
    // (rock in beds breaks off in ledges: it shows where grey rock would still lie under soil)
    float side = uStone.x > 0.5 ? smoothstep(0.9, 0.74, abs(up)) : smoothstep(0.78, 0.58, abs(up));
    vec4 c0, c1 = vec4(0.0); vec3 r0, r1 = vec3(0.96, 1.0, 0.0);
    bool bare0 = side > 0.5 && own0 < 0.5, bare1 = side > 0.5 && own1 < 0.5, beds = uStone.x > 0.5;
    float number = bare0 ? uStone.z : k0.r;
    vec4 row = texelFetch(phTable, ivec2(int(number + 0.5), 1), 0);
    if (number > 0.5 && texelFetch(phTable, ivec2(int(number + 0.5), 0), 0).x >= 0.0) {
      ddPhoto(number, dx, dy, side, way, c0, lean, r0);
      c0.rgb *= mix(vec3(1.0), clamp((bare0 ? stone : want0) / max(row.rgb, vec3(0.02)), 0.25, 3.0), bare0 ? (beds ? 1.0 : 0.0) : k0.g);
      shown = 1.0;
      if (near > 0.08) {
        float n1 = bare1 ? uStone.z : k1.r;
        vec4 row1 = texelFetch(phTable, ivec2(int(n1 + 0.5), 1), 0);
        if (n1 > 0.5 && n1 != number && texelFetch(phTable, ivec2(int(n1 + 0.5), 0), 0).x >= 0.0) {
          ddPhoto(n1, dx, dy, side, way, c1, lean1, r1);
          c1.rgb *= mix(vec3(1.0), clamp((bare1 ? stone : want1) / max(row1.rgb, vec3(0.02)), 0.25, 3.0), bare1 ? (beds ? 1.0 : 0.0) : k1.g);
          float a = c0.a * 0.6 + 1.0 / (1.0 + near), b = c1.a * 0.6 + near / (1.0 + near), top = max(a, b) - 0.16, wa = max(a - top, 0.0), wb = max(b - top, 0.0), k2 = wb / (wa + wb);
          c0 = mix(c0, c1, k2); lean = mix(lean, lean1, k2); r0 = mix(r0, r1, k2);
        }
      }
      col = c0.rgb * (0.86 + 0.28 * tone);
      ddLean = lean; ddRough = r0.x; ddOpen = r0.y; ddShine = c0.rgb * r0.z;
    }
  }
  // silt and algae on the bed of fresh water
  if (dw > 0.0) col = mix(col, col * vec3(0.78, 0.82, 0.68), (0.35 + 0.65 * smoothstep(0.3, 2.0, dw)) * (1.0 - salt));
  // sand under water lies in ripples, across the run of the waves and branching like them
  if (ripple > 0.01 && dw > 0.04) {
    vec2 q = p + (nm.rg - 0.5) * 1.5 + (nl.rg - 0.5) * 4.0;
    float a = dot(q, vec2(0.94, 0.34)) * 17.0 + sin(dot(q, vec2(-0.34, 0.94)) * 2.1) * 0.9;
    float much = ripple * smoothstep(0.04, 0.35, dw) * (1.0 - smoothstep(0.7, 2.4, fwidth(a))) * smoothstep(0.75, 0.93, up) * (0.45 + 0.55 * nm.b) * mix(1.0, 0.55, shown);
    float r = sin(a);
    // (steep on the lee side, gentle on the other)
    ddLean += vec3(0.94, 0.0, 0.34) * (cos(a) + 0.35 * cos(a * 2.0)) * 0.3 * much;
    col *= 1.0 + r * 0.075 * much;
  }
  diffuseColor.rgb *= col;
  if (uOverlay > 0.5) {
    if (uGridOn > 0.0) {
      vec2 fw = max(fwidth(p), vec2(1e-4));
      vec2 a1 = abs(fract(p - 0.5) - 0.5) / fw;
      float l1 = (1.0 - min(min(a1.x, a1.y), 1.0)) * (1.0 - smoothstep(0.06, 0.25, max(fw.x, fw.y)));
      vec2 p5 = p * 0.2;
      vec2 a5 = abs(fract(p5 - 0.5) - 0.5) / (fw * 0.2);
      float l5 = 1.0 - min(min(a5.x, a5.y), 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), (l1 * 0.16 + l5 * 0.42) * uGridOn);
    }
    if (uSelOpt.x > 0.5) {
      vec2 sc = (uSelRect.xy + uSelRect.zw) * 0.5;
      vec2 hs = max((uSelRect.zw - uSelRect.xy) * 0.5, vec2(0.01));
      float d;
      if (uSelOpt.y > 1.5) { d = ddSelSd(p); }
      else if (uSelOpt.y > 0.5) { d = (length((p - sc) / hs) - 1.0) * min(hs.x, hs.y); }
      else { vec2 q = abs(p - sc) - hs; d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
      float px = max(fwidth(d), 1e-4);
      float edge = 1.0 - smoothstep(px * 1.2, px * 2.8, abs(d));
      float inner = (1.0 - smoothstep(px * 0.6, px * 1.6, abs(d + uSelOpt.z))) * step(0.5, fract((p.x - p.y) * 0.6));
      float inside = 1.0 - smoothstep(-px, px, d);
      float ants = step(0.5, fract((p.x + p.y) * 0.5 - uSelOpt.w * 0.6));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.07, 0.9) + vec3(0.05, 0.04, 0.0), inside * 0.75);
      vec3 lc = mix(vec3(1.0, 0.84, 0.22), vec3(1.0), ants);
      diffuseColor.rgb = mix(diffuseColor.rgb, lc, max(edge, inner * 0.55));
      ddLine = max(ddLine, edge);
      ddLineCol = lc;
    }
    if (uCursorOpt.x > 0.5) {
      vec2 q = p - uCursor.xy;
      q = vec2(q.x * uCursorOpt.y + q.y * uCursorOpt.z, -q.x * uCursorOpt.z + q.y * uCursorOpt.y);
      vec2 rr = max(uCursor.zw, vec2(0.01));
      float d = (length(q / rr) - 1.0) * min(rr.x, rr.y);
      float px = max(fwidth(d), 1e-4);
      float ring = 1.0 - smoothstep(px * 1.2, px * 2.8, abs(d));
      float inside = 1.0 - smoothstep(-px, px, d);
      // a short tick marks which way a stretched landform points
      float tick = uCursorOpt.w > 0.5 ? (1.0 - smoothstep(px, px * 2.5, abs(q.y))) * step(0.0, q.x) * step(q.x, rr.x * 1.25) * step(rr.x * 0.75, q.x) : 0.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, uCursorCol, max(ring, tick) * 0.9);
      diffuseColor.rgb *= 1.0 + inside * 0.08;
      ddLine = max(ddLine, max(ring, tick));
      ddLineCol = uCursorCol;
    }
  }
}
`;

export interface GroundMaterialOpts { paint: PaintMap; x0: number; z0: number; dx: number; dz: number; overlay?: boolean; /** what the land is made of */ strata?: StrataStyle; seed?: number }
export interface GroundLocalUniforms {
  uPaint: { value: THREE.Texture };
  uGrid: { value: THREE.Vector4 };
  uGridN: { value: THREE.Vector2 };
  uOverlay: { value: number };
  uBeds: { value: THREE.Color[] };
  uStone: { value: THREE.Vector3 };
}

/**
 * A MeshStandardMaterial whose diffuse colour comes from the painted ground. Vertex colours carry
 * only shading (valleys a little darker, ridges a little lighter), so the ground reads clearly
 * from above. Every ground material shares one compiled program.
 */
export function createGroundMaterial(o: GroundMaterialOpts) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const layers = o.strata?.cliff ? o.strata.layers : [], rock = NUMBER[o.strata?.cliff ?? ''] ?? CRAG, photos = [rock];
  const local: GroundLocalUniforms = {
    uPaint: { value: o.paint.texture },
    uGrid: { value: new THREE.Vector4(o.x0, o.z0, 1 / o.dx, 1 / o.dz) },
    uGridN: { value: new THREE.Vector2(o.paint.nx, o.paint.nz) },
    uOverlay: { value: o.overlay === false ? 0 : 1 },
    uBeds: { value: Array.from({ length: MOST }, (_, i) => new THREE.Color(layers[i] ?? '#ffffff')) },
    uStone: { value: new THREE.Vector3(layers.length, (o.seed ?? 1) % 50, rock) },
  };
  mat.userData.ground = local;
  mat.onBeforeCompile = (sh, renderer) => {
    Object.assign(sh.uniforms, GROUND_UNIFORMS, photosOf(renderer).uniforms, { phReal: LOOK }, local);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGW;\nvarying vec3 vGN;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvGN = objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= ddRough;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(normal + (viewMatrix * vec4(ddLean, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(0.4, 1.0, ddOpen); reflectedLight.directDiffuse *= mix(0.75, 1.0, ddOpen); reflectedLight.directSpecular *= ddOpen;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += ddShine + ddLineCol * ddLine * 0.55;');
  };
  mat.customProgramCacheKey = () => 'we-ground';
  mat.onBeforeRender = (renderer) => { if (LOOK.value > 0) { photosOf(renderer).want(o.paint.photos); photosOf(renderer).want(photos); } };
  weathered(mat, 'ground');
  return mat;
}
