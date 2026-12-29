import * as THREE from 'three';
import { sampleNoise } from '../core/noise.ts';
import { LOOK } from '../materials/dress.mjs';
import { NUMBER } from '../materials/find.mjs';
import { photosOf } from '../materials/photos.mjs';
import { weathered } from '../sky/surface.ts';
import { GROUND_TYPES } from './groundTypes.ts';

export { GROUND_INDEX, GROUND_TYPES, type GroundType } from './groundTypes.ts';

/**
 * Ground types, the tiling noise shared by the terrain shader and the CPU, and the terrain
 * material itself. Ground colour is decided per pixel: the shader looks up the painted type of
 * the four grid vertices around a pixel, warps the lookup with noise and sharpens the blend, so
 * two kinds of ground meet in an organic, slightly ragged edge instead of a blurry gradient or
 * a pixel staircase. The CPU can ask the same question (`groundScores`) so grass, flowers and
 * pebbles stop exactly where the painted ground does. In the realistic look (materials/dress.mjs)
 * every kind of ground shows its photograph instead of its two colours.
 */

/* ======================= ground scores (CPU twin of the shader) ======================= */
export interface PaintGrid { paint: Uint8Array; nx: number; nz: number; x0: number; z0: number; dx: number; dz: number }
const nl = new Float32Array(4), nm = new Float32Array(4), nj = new Float32Array(4);
const jitterCoef = (t: number) => [Math.sin(t * 1.7 + 0.3), Math.cos(t * 1.3 + 1.1), Math.sin(t * 2.9 + 2.0), Math.cos(t * 0.7 + 0.4)];
const JITTER = Array.from({ length: 256 }, (_, t) => jitterCoef(t));
/**
 * The kinds of ground around a point and a score for each (same maths as the shader): coverage
 * from the four surrounding grid vertices plus each kind's own noise. Returns how many kinds.
 */
export function groundScores(g: PaintGrid, x: number, z: number, types: number[], scores: number[]) {
  sampleNoise(x * 0.02, z * 0.02, nl);
  sampleNoise(x * 0.11 + 0.37, z * 0.11 + 0.61, nm);
  sampleNoise(x * 0.23 + 0.13, z * 0.23 + 0.29, nj);
  const gx = (x + (nl[0] - 0.5) * 0.9 + (nm[0] - 0.5) * 0.36 - g.x0) / g.dx;
  const gz = (z + (nl[1] - 0.5) * 0.9 + (nm[1] - 0.5) * 0.36 - g.z0) / g.dz;
  const bx = Math.floor(gx), bz = Math.floor(gz), fx = gx - bx, fz = gz - bz;
  const at = (i: number, j: number) => g.paint[Math.min(g.nz - 1, Math.max(0, j)) * g.nx + Math.min(g.nx - 1, Math.max(0, i))];
  const tc = [at(bx, bz), at(bx + 1, bz), at(bx, bz + 1), at(bx + 1, bz + 1)];
  const wc = [(1 - fx) * (1 - fz), fx * (1 - fz), (1 - fx) * fz, fx * fz];
  let n = 0;
  for (let i = 0; i < 4; i++) {
    let s = 0;
    while (s < n && types[s] !== tc[i]) s++;
    if (s === n) { types[n] = tc[i]; scores[n] = 0; n++; }
    scores[s] += wc[i];
  }
  for (let s = 0; s < n; s++) {
    const k = JITTER[types[s]];
    scores[s] += ((nj[0] - 0.5) * k[0] + (nj[1] - 0.5) * k[1] + (nj[2] - 0.5) * k[2] + (nj[3] - 0.5) * k[3]) * 0.7;
  }
  return n;
}
const _t = [0, 0, 0, 0], _w = [0, 0, 0, 0];
/** the ground type that shows at a point */
export function dominantGround(g: PaintGrid, x: number, z: number) {
  const n = groundScores(g, x, z, _t, _w);
  let best = 0;
  for (let k = 1; k < n; k++) if (_w[k] > _w[best]) best = k;
  return _t[best];
}

/* ======================= shared uniforms ======================= */
/** (stands in while no free-form area is selected) */
export const EMPTY_SELECTION = createSelectionTexture(new Float32Array([1e3]), 1, 1);
/** what the bare rock of a steep side shows in the realistic look */
const CRAG = NUMBER['rock-jointed'] ?? 0;
/**
 * What the shader knows of the kinds of ground, one column of texels for each: its colour and speckle; its other colour and
 * how much it ripples under water; then its photograph's number, how far that is tinted, 1 for a kind of sea floor, and the
 * photograph of its steep sides.
 */
function kindTable() {
  const n = GROUND_TYPES.length, d = new Float32Array(n * 3 * 4), c = new THREE.Color();
  GROUND_TYPES.forEach((g, i) => {
    const photo = NUMBER[g.photo ?? ''] ?? 0;
    d.set([...c.set(g.color).toArray(), g.grain ?? 0.12], i * 4);
    d.set([...c.set(g.color2).toArray(), g.ripple ?? 0], (n + i) * 4);
    d.set([photo, g.tint ?? 0.5, g.sea ? 1 : 0, g.sea ? photo : CRAG], (n * 2 + i) * 4);
  });
  const t = new THREE.DataTexture(d, n, 3, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}
/** the photographs a painted grid needs, looked up again when its paint changes */
const wanted = new WeakMap<THREE.Texture, { version: number; numbers: number[] }>();
function photosIn(paint: THREE.Texture) {
  let w = wanted.get(paint);
  if (w?.version === paint.version) return w.numbers;
  const seen = new Set<number>(), numbers = new Set<number>([CRAG]);
  for (const t of (paint.image as { data: Uint8Array }).data) seen.add(t);
  for (const t of seen) numbers.add(NUMBER[GROUND_TYPES[t]?.photo ?? ''] ?? 0);
  w = { version: paint.version, numbers: [...numbers] };
  wanted.set(paint, w);
  return w.numbers;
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
  uKinds: { value: kindTable() },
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
// how the ground leans (in the world), its roughness and how open it lies, for the lighting further down
vec3 ddLean = vec3(0.0);
float ddRough = 0.96, ddOpen = 1.0;
float ddType(ivec2 c) { c = clamp(c, ivec2(0), ivec2(uGridN) - 1); return texelFetch(uPaint, c, 0).r * 255.0; }
vec4 ddKind(float t, int row) { return texelFetch(uKinds, ivec2(int(t + 0.5), row), 0); }
// what is gathered of a photograph: its colour and height, its maps, and its slope along the plane it is laid on
vec4 ddC, ddM;
vec2 ddS;
void ddRead(vec2 layer, vec2 p, vec2 dx, vec2 dy, float w) {
  vec3 at = vec3(p * layer.y, layer.x);
  dx *= layer.y; dy *= layer.y;
  vec4 m = textureGrad(phMaps, at, dx, dy);
  vec2 n = m.xy * 2.0 - 1.0;
  ddC += textureGrad(phColour, at, dx, dy) * w; ddM += m * w; ddS += n / max(sqrt(max(0.0, 1.0 - dot(n, n))), 0.4) * w;
}
// a photograph on one plane: twice, turned and at another size, so that it never shows itself repeating
void ddSpread(vec2 layer, vec2 p, vec2 dx, vec2 dy, float w, float other) {
  if (other > 0.02 && phDeep.x > 0.5) {
    const mat2 turn = mat2(0.7986, 0.6018, -0.6018, 0.7986);
    vec2 keep = ddS; ddS = vec2(0.0);
    ddRead(layer, turn * p * 0.61 + 17.3, turn * dx * 0.61, turn * dy * 0.61, w * other);
    ddS = keep + ddS * turn;
    w *= 1.0 - other;
  }
  if (w > 0.0) ddRead(layer, p, dx, dy, w);
}
/**
 * The photograph of a kind of ground here: laid flat, or against a steep side. Gives its colour and the height of its
 * surface; the way it leans, its roughness and its shade.
 */
void ddPhoto(float number, vec3 dx, vec3 dy, float other, float side, vec3 way, out vec4 c, out vec3 lean, out vec2 rest) {
  vec4 row = texelFetch(phTable, ivec2(int(number + 0.5), 0), 0);
  ddC = ddM = vec4(0.0); lean = vec3(0.0);
  if (side < 0.98) {
    ddS = vec2(0.0);
    ddSpread(row.xy, vec2(vGW.x, -vGW.z), vec2(dx.x, -dx.z), vec2(dy.x, -dy.z), 1.0 - side, other);
    lean += vec3(ddS.x, 0.0, -ddS.y);
  }
  if (side > 0.02) {
    vec2 s = sign(way.xz), k = pow(abs(way.xz), vec2(4.0)); k /= max(k.x + k.y, 1e-5);
    if (k.x > 0.02) { ddS = vec2(0.0); ddSpread(row.xy, vec2(-vGW.z * s.x, vGW.y), vec2(-dx.z * s.x, dx.y), vec2(-dy.z * s.x, dy.y), side * k.x, other); lean += vec3(0.0, ddS.y, -ddS.x * s.x); }
    if (k.y > 0.02) { ddS = vec2(0.0); ddSpread(row.xy, vec2(vGW.x * s.y, vGW.y), vec2(dx.x * s.y, dx.y), vec2(dy.x * s.y, dy.y), side * k.y, other); lean += vec3(ddS.x * s.y, ddS.y, 0.0); }
  }
  c = ddC; rest = vec2(ddM.b, row.w > 0.5 ? 1.0 : ddM.a);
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
  float tc[4];
  tc[0] = ddType(c); tc[1] = ddType(c + ivec2(1, 0)); tc[2] = ddType(c + ivec2(0, 1)); tc[3] = ddType(c + ivec2(1, 1));
  float wc[4];
  wc[0] = (1.0 - f.x) * (1.0 - f.y); wc[1] = f.x * (1.0 - f.y); wc[2] = (1.0 - f.x) * f.y; wc[3] = f.x * f.y;
  // how much of each kind of ground covers this spot (smooth), plus a little noise of its own
  float st[4]; float sc[4];
  for (int s = 0; s < 4; s++) { st[s] = -1.0; sc[s] = 0.0; }
  for (int i = 0; i < 4; i++) {
    for (int s = 0; s < 4; s++) {
      if (st[s] < 0.0 || st[s] == tc[i]) { st[s] = tc[i]; sc[s] += wc[i]; break; }
    }
  }
  float fw = max(length(fwidth(g)), 1e-3);
  float sharp = clamp(1.0 / (1.6 * fw), 2.0, 34.0);
  float best = -9.0;
  for (int s = 0; s < 4; s++) {
    if (st[s] < 0.0) continue;
    float t = st[s];
    vec4 k = vec4(sin(t * 1.7 + 0.3), cos(t * 1.3 + 1.1), sin(t * 2.9 + 2.0), cos(t * 0.7 + 0.4));
    sc[s] += dot(nj - 0.5, k) * 0.7;
    best = max(best, sc[s]);
  }
  float tone = clamp((nl.b - 0.5) * 1.6 + (nm.b - 0.5) * 0.5 + 0.5, 0.0, 1.0), up = normalize(vGN).y;
  vec3 col = vec3(0.0);
  float grain = 0.0, ripple = 0.0, sea = 0.0, wsum = 0.0, t0 = st[0], t1 = -1.0, s0 = -9.0, s1 = -9.0;
  for (int s = 0; s < 4; s++) {
    if (st[s] < 0.0) continue;
    float w = exp((sc[s] - best) * sharp);
    vec4 a = ddKind(st[s], 0), b = ddKind(st[s], 1);
    col += mix(a.rgb, b.rgb, tone) * w;
    grain += a.a * w; ripple += b.a * w; sea += ddKind(st[s], 2).b * w;
    wsum += w;
    if (sc[s] > s0) { t1 = t0; s1 = s0; t0 = st[s]; s0 = sc[s]; } else if (sc[s] > s1) { t1 = st[s]; s1 = sc[s]; }
  }
  col /= wsum; grain /= wsum; ripple /= wsum; sea /= wsum;
  float dw = weLevelAt(p) - vGW.y, steep = smoothstep(0.92, 0.6, up), shown = 0.0;
  col *= 1.0 + (nh.a - 0.5) * grain * 2.0 + (nh.b - 0.5) * 0.06;
  // bare rock shows through on steep slopes; a reef's own sides are reef, uneven in its light and dark
  col = mix(mix(col, uRockTint * (0.85 + 0.3 * nm.a), steep * 0.55), col * mix(1.0, 0.66 + 0.68 * nm.a, steep), sea);
  if (phReal > 0.5) {
    // the photographs of the two kinds that count most here; the one whose surface stands higher shows
    vec3 dx = dFdx(vGW), dy = dFdy(vGW), way = normalize(vGN), lean, lean1;
    float side = smoothstep(0.78, 0.58, abs(up)), other = smoothstep(0.38, 0.62, nm.g * 0.7 + nj.b * 0.3);
    vec4 c0, c1 = vec4(0.0); vec2 r0, r1 = vec2(0.96, 1.0);
    vec4 k = ddKind(t0, 2);
    float number = side > 0.5 ? k.a : k.r;
    vec4 row = texelFetch(phTable, ivec2(int(number + 0.5), 1), 0);
    if (number > 0.5 && texelFetch(phTable, ivec2(int(number + 0.5), 0), 0).x >= 0.0) {
      ddPhoto(number, dx, dy, other, side, way, c0, lean, r0);
      vec3 want = mix(ddKind(t0, 0).rgb, ddKind(t0, 1).rgb, tone);
      c0.rgb *= mix(vec3(1.0), clamp(want / max(row.rgb, vec3(0.02)), 0.25, 3.0), side > 0.5 && k.b < 0.5 ? 0.0 : k.g);
      shown = 1.0;
      float near = exp((s1 - s0) * 5.0);
      if (t1 >= 0.0 && near > 0.08) {
        vec4 k1 = ddKind(t1, 2);
        float n1 = side > 0.5 ? k1.a : k1.r;
        vec4 row1 = texelFetch(phTable, ivec2(int(n1 + 0.5), 1), 0);
        if (n1 > 0.5 && n1 != number && texelFetch(phTable, ivec2(int(n1 + 0.5), 0), 0).x >= 0.0) {
          ddPhoto(n1, dx, dy, other, side, way, c1, lean1, r1);
          want = mix(ddKind(t1, 0).rgb, ddKind(t1, 1).rgb, tone);
          c1.rgb *= mix(vec3(1.0), clamp(want / max(row1.rgb, vec3(0.02)), 0.25, 3.0), side > 0.5 && k1.b < 0.5 ? 0.0 : k1.g);
          float a = c0.a * 0.6 + 1.0 / (1.0 + near), b = c1.a * 0.6 + near / (1.0 + near), top = max(a, b) - 0.16, wa = max(a - top, 0.0), wb = max(b - top, 0.0), k2 = wb / (wa + wb);
          c0 = mix(c0, c1, k2); lean = mix(lean, lean1, k2); r0 = mix(r0, r1, k2);
        }
      }
      col = c0.rgb * (0.86 + 0.28 * tone);
      ddLean = lean; ddRough = r0.x; ddOpen = r0.y;
    }
  }
  // silt and algae on the bed of fresh water
  if (dw > 0.0) col = mix(col, col * vec3(0.78, 0.82, 0.68), (0.35 + 0.65 * smoothstep(0.3, 2.0, dw)) * (1.0 - sea));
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

export interface GroundMaterialOpts { paint: THREE.Texture; x0: number; z0: number; dx: number; dz: number; nx: number; nz: number; overlay?: boolean }
export interface GroundLocalUniforms {
  uPaint: { value: THREE.Texture };
  uGrid: { value: THREE.Vector4 };
  uGridN: { value: THREE.Vector2 };
  uOverlay: { value: number };
}

/**
 * A MeshStandardMaterial whose diffuse colour comes from the painted ground. Vertex colours carry
 * only shading (valleys a little darker, ridges a little lighter), so the ground reads clearly
 * from above. Every ground material shares one compiled program.
 */
export function createGroundMaterial(o: GroundMaterialOpts) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const local: GroundLocalUniforms = {
    uPaint: { value: o.paint },
    uGrid: { value: new THREE.Vector4(o.x0, o.z0, 1 / o.dx, 1 / o.dz) },
    uGridN: { value: new THREE.Vector2(o.nx, o.nz) },
    uOverlay: { value: o.overlay === false ? 0 : 1 },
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
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += ddLineCol * ddLine * 0.55;');
  };
  mat.customProgramCacheKey = () => 'we-ground';
  mat.onBeforeRender = (renderer) => { if (LOOK.value > 0) photosOf(renderer).want(photosIn(o.paint)); };
  weathered(mat, 'ground');
  return mat;
}

/** a single-channel texture of ground-type indices over a grid (one texel per vertex) */
export function createPaintTexture(paint: Uint8Array, nx: number, nz: number) {
  const t = new THREE.DataTexture(paint, nx, nz, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
