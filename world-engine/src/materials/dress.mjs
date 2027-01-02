import * as THREE from 'three';
import { drop, hold, MATERIALS, NUMBER, numberOf, rowOf } from './library.mjs';
import { MARKS } from './marks.mjs';
import { photosOf, truthOf } from './photos.mjs';
import { PARTS, SPREAD } from './spread.mjs';

/**
 * Dresses three.js materials in those of the library. The pictures are laid on by size in metres, so a brick is a brick
 * on a hut and on a castle, and they take the colour a model asks for: where that is near the material's own, the
 * picture keeps its hues; where it is far off (a white wall of red brick), only its light and dark. The repeat of the
 * tile does not show (spread.mjs).
 *
 * There are two ways. A model of many small pieces joined into one mesh (the buildings) carries two attributes:
 *   face  vec4  where the point is on its own piece, in metres, along the grain and across it, then half the piece's
 *               size each way, by which its edges are rounded and worn (0 none; negative: minus the distance to the rim)
 *   surf  vec4  bytes: its material, a seed for the piece, how shut in and how dirty the place is (marks.mjs)
 * and `faced(material)` shows them. Anything else is dressed whole with `dress(material, { id })`: the picture is
 * projected along the body's own axes, wrapped around one of them, or laid by the model's uv.
 */

/** 1 while the world shows its materials, 0 while it shows plain colours. What follows it shares this one uniform. */
export const LOOK = { value: 0 };
const ALWAYS = { value: 1 };

const VERTEX_HEAD = /* glsl */ `#include <common>
uniform highp sampler2D phTable;
flat varying vec4 phA;
flat varying vec4 phB;
flat varying vec4 phC;
flat varying vec4 phD;
varying vec3 vSpot;
#ifdef PH_FACE
attribute vec4 face;
attribute vec4 surf;
varying vec4 vFace;
varying vec3 vShade;
#else
uniform float phWhich;
uniform float phSeed;
varying vec3 vFacing;
#ifdef PH_UV
varying vec2 vLaid;
#endif
#endif`;
const VERTEX = /* glsl */ `#include <begin_vertex>
{
  vec3 phStretch = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  #ifdef USE_INSTANCING
  phStretch *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  #endif
  vSpot = position * phStretch;
  #ifdef PH_FACE
  ${MARKS}
  vFace = face;
  #else
  int phN = int(phWhich + 0.5);
  vFacing = normal / phStretch;
  float phOwn = phSeed;
  #ifdef PH_UV
  vLaid = uv;
  #endif
  #endif
  phA = texelFetch(phTable, ivec2(phN, 0), 0);
  phB = texelFetch(phTable, ivec2(phN, 1), 0);
  phC = texelFetch(phTable, ivec2(phN, 2), 0);
  phD = texelFetch(phTable, ivec2(phN, 3), 0);
  phC.w = phOwn;
}`;
/** what both shaders, that of a surface and that of its shadow, have to know of it */
const SEEN = /* glsl */ `
// bodies of one material show different parts of it, but laid patterns keep their place
#define PH_OWN (phC.w * (phC.x == 1.0 ? vec2(0.0) : phC.x == 2.0 ? vec2(5.37, 3.1) : vec2(13.71, 7.93)))
uniform highp sampler2D phTable;
uniform highp sampler2DArray phColour;
uniform highp sampler2DArray phMaps;
uniform float phReal;
uniform vec2 phDeep;     // steps to follow a relief in (0 not at all), pixels across a picture
flat varying vec4 phA;   // layer (-1 not here yet), pictures per metre, how true it keeps to its own colours, what the last map holds: 0 shade, 1 metal, 2 glow, 3 how clear it is
flat varying vec4 phB;   // the picture's mean colour, its roughness
flat varying vec4 phC;   // laid 1 or grained 2, how much edges wear, how round they are, a seed
flat varying vec4 phD;   // how deep the relief is (in pictures), metal, the material's number, how strongly it glows
varying vec3 vSpot;
#ifdef PH_FACE
varying vec4 vFace;
varying vec3 vShade;
#else
uniform vec4 phFit;      // pictures' scale, cos and sin of their turn, strength of the relief
uniform vec4 phWay;      // how much the model's colour counts, pictures around (0 if it does not close), how worn, 1 if colour, roughness and metal count from the library's
uniform vec4 phUsual;    // the colour and roughness that the library has for it, which an order may have changed
uniform vec4 phKind;     // its metal there, 1 if threads have to end in grains, where a pixel is not looked at several times, how strongly it glows, and how rough a surface is that wears it
varying vec3 vFacing;
#ifdef PH_UV
varying vec2 vLaid;
#endif
#endif
${SPREAD}`;
const FRAGMENT_HEAD = /* glsl */ `#include <common>
${SEEN}
float phOpen = 1.0, phLit = 1.0, phGlow = 0.0, phClear = 1.0;
vec3 phQ0, phQ1, phSun = vec3(0.0);
const vec3 PH_LIGHT = vec3(0.2126, 0.7152, 0.0722);
float phDots(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
// slow light and dark over metres
float phClouds(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(phDots(i), phDots(i + vec3(1, 0, 0)), f.x), mix(phDots(i + vec3(0, 1, 0)), phDots(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(phDots(i + vec3(0, 0, 1)), phDots(i + vec3(1, 0, 1)), f.x), mix(phDots(i + vec3(0, 1, 1)), phDots(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
/**
 * The photograph in the colour asked for. truth: how far it keeps to colours the material comes in, unless something
 * quite unlike it is asked for, which is paint. own: how much of the photograph stays as it is where it is near.
 */
vec3 phTinted(vec3 photo, vec3 want, float own, float truth) {
  float lm = max(dot(phB.rgb, PH_LIGHT), 0.004), lw = max(dot(want, PH_LIGHT), 0.004), lum = dot(photo, PH_LIGHT) / lm;
  vec3 hue = phB.rgb / lm;
  want = mix(want, hue * mix(lw, lm, 0.3), truth * (1.0 - smoothstep(0.9, 1.7, distance(want / lw, hue) * 0.5)));
  float near = 1.0 - smoothstep(0.1, 0.48, distance(want / max(dot(want, PH_LIGHT), 0.004), hue) * 0.5);
  vec3 c = want * mix(vec3(lum), photo / max(phB.rgb, vec3(0.004)), near);
  float top = max(c.r, max(c.g, c.b));
  if (top > 0.78) c *= (0.78 + 0.18 * (1.0 - exp(-(top - 0.78) * 2.4))) / top;
  return mix(c, photo, own * near);
}
// the ways across the surface in which a coordinate grows, in view space
void phAcross(vec3 n, vec2 d0, vec2 d1, out vec3 t, out vec3 b) {
  vec3 u = cross(phQ1, n), v = cross(n, phQ0);
  t = u * d0.x + v * d1.x; b = u * d0.y + v * d1.y;
  float d = max(dot(t, t), dot(b, b)), k = d == 0.0 ? 0.0 : inversesqrt(d);
  t *= k; b *= k;
}
/**
 * The relief has real depth: follows the eye's ray down to where it meets the surface, moves the coordinate there, and
 * looks from that spot towards the sun for what stands in its way.
 */
void phSink(inout vec2 at, vec2 d0, vec2 d1, vec3 n, vec3 t, vec3 b, float deep) {
  float px = max(max(length(d0), length(d1)), 1e-6), much = smoothstep(1.2, 4.0, deep / px);
  if (phDeep.x < 1.0 || much <= 0.0) return;
  vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
  float up = dot(eye, n), lod = max(0.0, log2(px * phDeep.y));
  if (up < 0.05) return;
  vec2 way = -vec2(dot(eye, t), dot(eye, b)) * deep * much / max(up, 0.28);
  float count = ceil(mix(phDeep.x, phDeep.x * 0.45, up)), part = 1.0 / count, high = 1.0, was = 1.0, top = 1.0;
  vec2 p = at;
  for (int i = 0; i < 24; i++) {
    top = textureLod(phColour, vec3(p, phA.x), lod).a;
    if (top >= high || float(i) >= count) break;
    was = top - high; high -= part; p += way * part;
  }
  float over = top - high, k = high < 1.0 ? clamp(over / max(over - was, 1e-4), 0.0, 1.0) : 0.0;
  p -= way * part * k; high += part * k;
  at = p;
  float rise = dot(phSun, n);
  if (rise > 0.02) {
    vec2 go = vec2(dot(phSun, t), dot(phSun, b)) * deep / max(rise, 0.2);
    float left = 1.0 - high, hid = 0.0;
    for (int i = 1; i <= 7; i++) {
      float f = float(i) / 7.0 * left;
      hid = max(hid, (textureLod(phColour, vec3(p + go * f, phA.x), lod + 0.6).a - high - f - 0.03) * (1.25 - 0.8 * float(i) / 7.0));
    }
    phLit = min(phLit, 1.0 - clamp(hid * 6.0, 0.0, 0.9) * much);
  }
}
vec2 phSlope(vec4 m) { vec2 n = m.xy * 2.0 - 1.0; return n / max(sqrt(max(0.0, 1.0 - dot(n, n))), 0.4); }
/** What shows at a place of a tile that is spread, once the eye has looked into its relief: colour with height, and maps. */
void phShow(vec2 at, vec2 d0, vec2 d1, vec3 n, vec3 t, vec3 b, float deep, out vec4 k, out vec4 m) {
  untileDx = d0; untileDy = d1;
  // (followed in the part of the tile that most of what shows is from)
  if (phDeep.x >= 1.0 && deep > 1.2 * max(length(d0), length(d1))) { vec2 by = phFrom(at); at += by; phSink(at, d0, d1, n, t, b, deep); at -= by; }
  phTake(at, k, m);
}
#ifndef PH_FACE
void phAdd(vec2 at, vec2 d0, vec2 d1, float w, vec3 n, inout vec4 c, inout vec4 m, inout vec3 lean) {
  vec3 t, b; vec4 k, q;
  phAcross(n, d0, d1, t, b);
  phShow(at + PH_OWN, d0, d1, n, t, b, w > 0.35 ? phD.x * phFit.w : 0.0, k, q);
  vec2 s = (phSlope(q) + untileTilt) * phFit.w;
  c += vec4(k.rgb * untileLit, k.a) * w; m += q * w; lean += (t * s.x + b * s.y) * w;
}
#endif`;
/** Where on the tile a point of a body is that wears one material: calls `add(place, its slopes, weight)` for each way it is looked at. */
const PLACED = (add) => /* glsl */ `
    phPlan(int(phD.z + 0.5));
    float s = phA.y * phFit.x; mat2 turn = mat2(phFit.y, -phFit.z, phFit.z, phFit.y);
    vec3 facing = dot(vFacing, vFacing) > 1e-8 ? vFacing : cross(dFdx(vSpot), dFdy(vSpot));
    #if defined(PH_UV)
    vec2 a = turn * vLaid * phFit.x;
    if (phWay.y > 0.5) phRound(phWay.y);
    ${add('a, dFdx(a), dFdy(a), 1.0')}
    #elif defined(PH_AROUND)
    vec3 q = PH_AROUND(vSpot), f = PH_AROUND(facing);
    // around the axis in whole pictures, and flat across the ends; the seam is read by whichever slope is the gentler
    float w = smoothstep(0.55, 0.8, abs(f.y) / max(length(f), 1e-5)), g = atan(q.x, q.z) / PI2;
    vec2 a = vec2(g * phWay.y, q.y * s), a2 = vec2(fract(g) * phWay.y, a.y), e = q.xz * s;
    vec2 a0 = dFdx(a), a1 = dFdy(a), b0 = dFdx(a2), b1 = dFdy(a2), e0 = dFdx(e), e1 = dFdy(e);
    if (abs(b0.x) + abs(b1.x) < abs(a0.x) + abs(a1.x)) { a0 = b0; a1 = b1; }
    if (w > 0.01) { ${add('e, e0, e1, w')} }
    #ifdef PH_SIDEWAYS
    a = vec2(a.y, -a.x); a0 = vec2(a0.y, -a0.x); a1 = vec2(a1.y, -a1.x); untileMode.x = 0.0;
    #else
    phRound(phWay.y);
    #endif
    if (w < 0.99) { ${add('a, a0, a1, 1.0 - w')} }
    #else
    vec3 q = vSpot;
    #ifdef PH_ALONG
    q = PH_ALONG(q); facing = PH_ALONG(facing);
    #endif
    vec3 f = normalize(facing), w = pow(abs(f), vec3(12.0)), g = sign(f);
    w /= w.x + w.y + w.z;
    vec2 ax = turn * vec2(-q.z * g.x, q.y) * s, ay = turn * vec2(q.x, -q.z * g.y) * s, az = turn * vec2(q.x * g.z, q.y) * s;
    vec2 x0 = dFdx(ax), x1 = dFdy(ax), y0 = dFdx(ay), y1 = dFdy(ay), z0 = dFdx(az), z1 = dFdy(az);
    if (w.x > 0.01) { ${add('ax, x0, x1, w.x')} }
    if (w.y > 0.01) { ${add('ay, y0, y1, w.y')} }
    if (w.z > 0.01) { ${add('az, z0, z1, w.z')} }
    #endif`;
/** from 0 to 1, a different number at every pixel, and about evenly spread over any nine that lie together */
const GRAIN = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';
const SURFACE = /* glsl */ `
  roughnessFactor = clamp(phRough, 0.03, 1.0); metalnessFactor = phMetal;`;
const FRAGMENT = /* glsl */ `#include <normal_fragment_begin>
{
  phQ0 = dFdx(-vViewPosition); phQ1 = dFdy(-vViewPosition);
  #if NUM_DIR_LIGHTS > 0
  phSun = directionalLights[0].direction;
  #endif
  float phHere = phReal * step(0.0, phA.x);
  vec3 c = diffuseColor.rgb;
  #ifdef STANDARD
  float phRough = roughnessFactor, phMetal = metalnessFactor;
  #else
  float phRough = 1.0, phMetal = 0.0;
  #endif
  #ifdef PH_FACE
  vec2 d0 = dFdx(vFace.xy), d1 = dFdy(vFace.xy);
  vec3 phT, phU;
  phAcross(normal, d0, d1, phT, phU);
  float phPx = max(max(length(d0), length(d1)), 1e-5), phHigh = 0.5;
  vec2 phLean = vec2(0.0);
  if (phHere > 0.5) {
    // pieces show different parts of the picture; laid patterns keep their place
    vec2 at = vFace.xy * phA.y + (phC.x == 1.0 ? vec2(0.0) : phC.w * vec2(13.71, 7.93));
    vec4 k, m;
    phPlan(int(phD.z + 0.5));
    phShow(at, d0 * phA.y, d1 * phA.y, normal, phT, phU, phD.x, k, m);
    phHigh = k.a; phLean = phSlope(m);
    c = phTinted(k.rgb, c, 0.4, phA.z);
    phRough = m.b; phMetal = phA.w == 1.0 ? m.a : 0.0; phOpen = phA.w == 0.0 ? m.a : 1.0; phGlow = phA.w == 2.0 ? m.a : 0.0;
  } else {
    c *= 1.0 + (phClouds(vSpot * 9.0) - 0.5) * 0.06;
    phRough = phB.a; phMetal = phD.y * 0.55;
  }
  // each piece a little unlike the next, painted ones hardly
  c *= 1.0 + (fract(phC.w * vec3(91.7, 57.3, 131.9)) - 0.5) * vec3(0.12, 0.1, 0.11) * (phC.x == 1.0 ? 0.0 : phA.z > 0.0 ? 1.0 : 0.3);
  // round and wear the edges
  float phRim = 1e3, phWide = phC.z;
  if (vFace.z > 0.0) {
    vec2 h = vec2(vFace.z, vFace.w > 0.0 ? vFace.w : 1e3), e = h - abs(vFace.xy);
    float r = min(phWide, 0.42 * min(h.x, h.y)), w = max(r, phPx * 1.2);
    vec2 k = clamp(1.0 - e / w, 0.0, 1.0);
    phLean += sign(vFace.xy) * k * k * (r / w);
    phRim = min(e.x, e.y);
  } else if (vFace.z < 0.0) {
    phRim = -vFace.z - 0.001;
    float w = max(phWide, phPx * 1.2), k = clamp(1.0 - phRim / w, 0.0, 1.0), area = dot(phQ0, cross(phQ1, normal));
    vec3 g = (cross(phQ1, normal) * dFdx(vFace.z) + cross(normal, phQ0) * dFdy(vFace.z)) * (abs(area) > 1e-12 ? 1.0 / area : 0.0);
    if (dot(g, g) < 4.0) normal = normalize(normal + g * k * k * (phWide / w));
  }
  normal = normalize(normal + phT * phLean.x + phU * phLean.y);
  float phWorn = smoothstep(phWide * 2.0, phWide * 0.2, phRim + (0.5 - phHigh) * phWide * 2.6) * clamp(phWide * 2.0 / phPx, 0.0, 1.0) * phC.y;
  c = mix(c, c * 1.4 + 0.025, phWorn);
  // years outdoors: broad patches, and dirt where the ground splashes, where nothing washes it off and in the hollows
  float phStain = phClouds(vSpot * vec3(0.55, 0.22, 0.55)) * 0.65 + phClouds(vSpot * vec3(2.3, 0.8, 2.3) + 7.0) * 0.35;
  c *= 0.9 + 0.2 * phStain;
  float phDirt = clamp((vShade.y + vShade.z * (vSpot.y > -0.05 ? exp(-max(0.0, vSpot.y) / 0.28) : 1.05)) * (0.25 + 0.9 * phStain + 0.9 * (0.5 - phHigh)), 0.0, 1.0);
  c = mix(c, c * vec3(0.5, 0.45, 0.37) + vec3(0.011, 0.01, 0.006), phDirt * 0.85);
  phRough = clamp(phRough + phDirt * 0.2 - phWorn * 0.12, 0.03, 1.0); phMetal *= 1.0 - phDirt;
  #else
  // (eyes, horn and wet noses are of the same material as the coat around them)
  float phHas = phKind.w > 0.0 ? smoothstep(phKind.w - 0.1, phKind.w, phRough) : 1.0;
  if (phHere * phHas > 0.0) {
    vec4 k = vec4(0.0), m = vec4(0.0); vec3 lean = vec3(0.0), plain = c; vec2 bare = vec2(phRough, phMetal);
    ${PLACED((at) => `phAdd(${at}, normal, k, m, lean);`)}
    normal = normalize(normal + lean * phHas);
    float slow = mix(0.92, 1.08, phClouds(vSpot * 0.8)), metal = phA.w == 1.0 ? m.a : 0.0;
    if (phWay.w > 0.5) c *= phB.rgb / max(phUsual.rgb, vec3(0.004));
    c = mix(k.rgb * slow, phTinted(k.rgb, c, 0.0, 0.0) * mix(1.0, slow, phWay.w), phWay.x);
    phRough = clamp(m.b + phWay.z + phWay.w * (phRough - phUsual.a), 0.0, 1.0);
    if (phWay.w > 0.5) metal = phMetal < phKind.x ? metal * phMetal / phKind.x : mix(metal, 1.0, (phMetal - phKind.x) / max(1.0 - phKind.x, 0.001));
    phMetal = metal; phOpen = phA.w == 0.0 ? m.a : 1.0; phGlow = phA.w == 2.0 ? m.a : 0.0; phClear = phA.w == 3.0 ? m.a : 1.0;
    c = mix(plain, c, phHas); phRough = mix(bare.x, phRough, phHas); phMetal = mix(bare.y, phMetal, phHas); phOpen = mix(1.0, phOpen, phHas); phGlow *= phHas;
    // (what light goes through as it does through glass is not left out as well)
    #if defined(PH_HOLES) && !defined(USE_TRANSMISSION)
    diffuseColor.a *= k.a;
    #ifdef PH_NET
    // a thread much thinner than a pixel covers none of its samples; spread over its neighbours it still shows
    if (phKind.y > 0.5) { if (diffuseColor.a < 0.02 + 0.96 * ${GRAIN}) discard; diffuseColor.a = 1.0; }
    else if (diffuseColor.a > 0.004 && diffuseColor.a < 0.6) diffuseColor.a += (${GRAIN} - 0.5) * 0.25;
    if (diffuseColor.a <= 0.0) discard;
    #endif
    #endif
  }
  #endif
  diffuseColor.rgb = c * (1.0 - phGlow);
  #ifdef PH_FACE
  totalEmissiveRadiance += c * phGlow * phD.w;
  #else
  totalEmissiveRadiance += c * phGlow * phD.w * phKind.z;
  #endif
  #ifdef STANDARD${SURFACE}
  #endif
}`;
/** the same of what casts a shadow: only whether there is anything */
const SHADOW = /* glsl */ `#include <alphatest_fragment>
  if (phReal * step(0.0, phA.x) > 0.5) {
    float hit = 0.0; vec4 k, m;
    ${PLACED((at) => `phHole(${at}, hit);`)}
    if (hit < 0.02 + 0.96 * ${GRAIN}) discard;
  }`;
const SHADOW_HEAD = /* glsl */ `#include <common>
${SEEN}
void phHole(vec2 at, vec2 d0, vec2 d1, float w, inout float hit) { vec4 k, m; untileDx = d0; untileDy = d1; phTake(at + PH_OWN, k, m); hit += k.a * w; }`;
const SHADE = /* glsl */ `#include <aomap_fragment>
{
  #ifdef PH_FACE
  float open = 1.0 - vShade.x;
  #else
  float open = 1.0;
  #endif
  reflectedLight.indirectDiffuse *= open * mix(0.35, 1.0, phOpen);
  reflectedLight.directDiffuse *= mix(0.72, 1.0, phOpen) * phLit;
  #ifdef STANDARD
  reflectedLight.indirectSpecular *= open * open * phOpen;
  reflectedLight.directSpecular *= (0.4 + 0.6 * open) * phOpen * phLit;
  #endif
}`;

/** how much light a clear material lets through, where its picture says so */
const THROUGH = THREE.ShaderChunk.transmission_fragment.replace('material.transmission = transmission;', 'material.transmission = transmission * phClear;');

/** adds the patch to a material: its own uniforms, the shader switches, and `draw`, which is called before each of its draws to fetch what it needs */
function patch(material, own, defines, draw, key) {
  const before = material.onBeforeCompile, keyBefore = material.customProgramCacheKey;
  // (three's own key is the text of the patch, which has to be the patch that was there)
  const base = keyBefore === THREE.Material.prototype.customProgramCacheKey ? before.toString() : null;
  material.defines = { ...material.defines, ...defines };
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, photosOf(renderer).uniforms, own);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <begin_vertex>', VERTEX);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', FRAGMENT_HEAD).replace('#include <normal_fragment_begin>', FRAGMENT).replace('#include <aomap_fragment>', SHADE).replace('#include <transmission_fragment>', THROUGH);
  };
  // (the weather that was let at it goes on working: sky/surface.ts)
  if (before.weather) material.onBeforeCompile.weather = true;
  material.customProgramCacheKey = () => `${base ?? keyBefore.call(material)}|${key}`;
  material.onBeforeRender = (renderer, scene, camera, geometry, object) => { if (own.phReal.value > 0) draw(photosOf(renderer), geometry, object, renderer); };
  material.needsUpdate = true;
  return material;
}

const FACED = new WeakMap(), DRESSED = new WeakMap();
/** Lets a material show the pieces its geometry names (`face` and `surf`); geometry.userData.photos lists their numbers, and from `small` on those that cover little of it. */
export function faced(material, look = LOOK) {
  if (FACED.has(material)) return material;
  FACED.set(material, look);
  return patch(material, { phReal: look }, { PH_FACE: '' }, (photos, geometry) => { if (geometry.userData.photos) photos.want(geometry.userData.photos, geometry.userData.small); }, 'faced');
}

/** What a geometry wears that is put together from others: what each of them did (`userData.photos`), and first what covers much of one. */
export function joinWorn(whole, parts) {
  const worn = parts.map((g) => g.userData).filter((of) => of.photos); if (!worn.length) return;
  const large = new Set(worn.flatMap((of) => of.photos.slice(0, of.small)));
  Object.assign(whole.userData, { photos: [...new Set([...large, ...worn.flatMap((of) => of.photos)])], small: large.size });
}

const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const light = ([r, g, b]) => Math.max(0.2126 * r + 0.7152 * g + 0.0722 * b, 0.004);
/** The colour a piece of a `faced` model shows, on the whole, that asks for `want` (linear [r, g, b]) in a photograph (phTinted). */
export function shownColour(id, want) {
  const m = MATERIALS[NUMBER[id] - 1], lm = light(m.mean), lw = light(want), hue = m.mean.map((v) => v / lm);
  const unlike = (c) => { const l = light(c); return Math.hypot(...hue.map((h, i) => c[i] / l - h)) * 0.5; };
  const kept = truthOf(m) * (1 - ease(0.9, 1.7, unlike(want))), c = want.map((v, i) => v + (hue[i] * (lw * 0.7 + lm * 0.3) - v) * kept);
  const near = 0.4 * (1 - ease(0.1, 0.48, unlike(c)));
  return c.map((v, i) => v + (m.mean[i] - v) * near);
}

const AXES = ['x', 'y', 'z'], SCALE = new THREE.Vector3();
/** how thick a body is around one of its axes, in metres: half the mean of its other two sides */
function thickness(geometry, object, axis) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox, by = SCALE.setFromMatrixScale(object.matrixWorld), [a, b] = AXES.filter((other) => other !== axis);
  return ((max[a] - min[a]) * by[a] + (max[b] - min[b]) * by[b]) / 4;
}
/** how many whole pictures go around a body */
const timesRound = ({ m, scale, axis, radius }, geometry, object) => Math.max(1, Math.round((Math.PI * 2 * (radius > 0 ? radius : geometry ? thickness(geometry, object, axis) : 0.5)) / (m.size * scale)));
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 1000) / 1000; };
const SPANS = new WeakMap();
/** how many pictures lie side by side over a body's own coordinates if they are whole ones, and 0 if not: then nothing can close */
function timesAcross(geometry, scale) {
  const { uv } = geometry.attributes; if (!uv) return 0;
  let had = SPANS.get(uv);
  if (had?.version !== uv.version) { let low = Infinity, high = -Infinity; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); if (u < low) low = u; if (u > high) high = u; } SPANS.set(uv, (had = { version: uv.version, wide: high - low })); }
  const times = had.wide / scale, n = Math.round(times);
  return n >= 1 && Math.abs(times - n) < 0.002 ? n : 0;
}
/** What the options of `dress` come to, with the usual ones filled in. */
function fitOf(photo, look, seed) {
  const number = numberOf(photo.id, photo.make), m = rowOf(number), wrap = photo.wrap === 'uv' || photo.wrap === 'around' ? photo.wrap : 'box';
  return {
    number, m, wrap, axis: AXES.includes(photo.axis) ? photo.axis : wrap === 'box' ? 'x' : 'y', scale: Math.max(0.01, photo.scale ?? 1), turn: THREE.MathUtils.degToRad(photo.turn ?? 0),
    relief: photo.relief ?? 1, tint: photo.tint ?? (look === ALWAYS && !photo.own ? 0 : 1), rough: photo.rough ?? 0, glow: photo.glow ?? 1, where: photo.where ?? 0, own: !!photo.own, radius: photo.radius, seed: m.laid ? 0 : hash(String(photo.seed ?? seed)),
  };
}

/**
 * How a material shows photographs at the moment, for one who draws it in another way (textures.mjs): { pieces: true } the
 * ones its geometry names, else how its own lies (`fitOf`, with `times`, how often it goes around a mesh); null for none.
 */
export function wornBy(material) {
  const had = DRESSED.get(material), look = FACED.get(material) ?? had?.look ?? LOOK, photo = material.userData.photo;
  if (!(look.value > 0)) return null;
  if (material.defines?.PH_FACE !== undefined) return { pieces: true };
  const fit = had?.fit ?? (NUMBER[photo?.id] ? fitOf(photo, look, '') : null);
  return fit && { ...fit, times: (mesh) => timesRound(fit, mesh.geometry, mesh) };
}

/* ------------------------------------------------------------------ holes */
/** What a material with holes needs of three.js, beside its shader: threads are drawn by how much of a pixel they cover, sheer cloth and glass by how much they hide. */
const sheer = (m) => !!(m.look?.sheer || m.look?.glass || m.holds === 'through');
// (how much of a pixel a thread covers stays out of the alpha of the picture, or what lies behind a page would shine through it)
const THREADS = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendEquationAlpha: THREE.MaxEquation };
const throughHoles = (m, { transmission }) => (m.open === undefined || (transmission > 0 && sheer(m)) ? null : { side: THREE.DoubleSide, ...(sheer(m) ? { transparent: true, depthWrite: false } : THREADS) });
/** the materials that cast the shadows of those with holes, by what such a material does before it is drawn (which its copies share) */
const SHADOWS = new WeakMap(), PIERCED = new WeakSet();
function shadowsOf(own, defines, key) {
  const cast = (Kind) => {
    const m = Object.assign(new Kind(), { defines: { ...defines }, customProgramCacheKey: () => `shadow-${key}` });
    m.onBeforeCompile = (shader, renderer) => {
      Object.assign(shader.uniforms, photosOf(renderer).uniforms, own);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <begin_vertex>', VERTEX);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', SHADOW_HEAD).replace('#include <alphatest_fragment>', SHADOW);
    };
    return m;
  };
  return { customDepthMaterial: cast(THREE.MeshDepthMaterial), customDistanceMaterial: cast(THREE.MeshDistanceMaterial) };
}
/** Has an object cast a shadow with holes, for as long as it wears a material that has them. */
function pierce(object) {
  if (PIERCED.has(object)) return; PIERCED.add(object);
  for (const key of ['customDepthMaterial', 'customDistanceMaterial']) {
    let given = object[key];
    Object.defineProperty(object, key, { configurable: true, enumerable: true, get() { return given ?? SHADOWS.get(this.material?.onBeforeRender)?.[key]; }, set(v) { given = v; } });
  }
}
/** whether a pixel is looked at several times where the renderer draws now, so that a thread can cover a part of it */
const SAMPLED = new WeakMap();
function sampled(renderer) {
  const target = renderer.getRenderTarget(); if (target) return target.samples > 0;
  if (!SAMPLED.has(renderer)) SAMPLED.set(renderer, !!renderer.getContext().getContextAttributes()?.antialias);
  return SAMPLED.get(renderer);
}

/* ------------------------------------------------------------------ one material for a body */
/** A material that nobody has any more no longer shows what was ordered for it. */
const gone = new FinalizationRegistry((shows) => { drop(shows.now); drop(shows.was); });
/** Before something dressed is drawn: fetches its pictures and says how it is spread. While a material ordered otherwise is being made, it shows as it was. */
function drawDressed(worn, photos, geometry, object, renderer) {
  const { own, shows, fit } = worn;
  photos.want([shows.now], Infinity, true);
  let n = shows.now;
  if (shows.was) { if (photos.layerOf.has(n)) { drop(shows.was); shows.was = 0; } else if (photos.layerOf.has(shows.was)) { n = shows.was; photos.seen[n] = photos.clock(); } }
  const spread = photos.spreads.get(photos.standIns.get(n) || n);
  own.phWhich.value = n; own.untilePieces.value = spread?.parts ?? null; own.untileScale.value = spread?.scale ?? null;
  if (fit.wrap === 'around' && !(fit.radius > 0)) own.phWay.value.y = timesRound(fit, geometry, object);
  else if (fit.wrap === 'uv') own.phWay.value.y = fit.turn ? 0 : timesAcross(geometry, fit.scale);
  if (fit.m.open !== undefined) { own.phKind.value.y = sampled(renderer) ? 0 : 1; if (object) pierce(object); }
}

/**
 * Dresses a material (standard, physical, lambert or phong) in one of the library:
 *   id      the material in the library
 *   make    how a generated one is to differ from what the library has: { seed, colors, params, weather, adjust, span }
 *           (make.mjs). It is made on the spot; until it is there the material shows as it was
 *   scale   1 is its real size, 2 twice as large
 *   turn    degrees
 *   tint    0 its own colour, 1 the model's (default 1 when the material follows a world's look, else 0)
 *   relief  1 as it is, 0 flat
 *   rough   added to its roughness, -1 to 1
 *   glow    how strongly what shines in it does, 1 as it is
 *   where   only where the surface is at least so rough by itself, as its points or its own picture say: 0.7 dresses the
 *           coat of an animal, and leaves its eyes, its horns and its wet nose
 *   own     true: the material's colour, roughness and metalness count from the library's (`mean`, `rough` and `metal`
 *           of its row). With those it looks as it is, and what is changed changes the picture: for a studio, whose
 *           sliders are the material's. tint is then 1 unless given
 *   wrap    'box' along the body's axes (default), 'around' an axis, 'uv' by the model's own coordinates
 *   axis    'around': the axis to go around, 'x', 'y' (default) or 'z'; 'box': the one the picture's width, and with it
 *           a grain, runs along on every side that holds it (default 'x')
 *   radius  how thick the body is there, in metres (default: as it is drawn): the picture repeats a whole number of times
 *   seed    any word: which place of the picture shows, for what has no laid pattern (default: the `seed` of the options)
 * `null` undresses it. Dressing again changes only what differs. The options stay on material.userData.photo.
 * What the library says of a shine, a clear coat or how clear it is (`look` of its row) is the material's own to have.
 */
export function dress(material, photo, { look = ALWAYS, seed = '' } = {}) {
  const had = DRESSED.get(material);
  if (!photo || NUMBER[photo.id] === undefined) {
    if (had) {
      [material.onBeforeCompile, material.customProgramCacheKey, material.onBeforeRender, material.defines] = had.before;
      for (const [k, [was, now]] of Object.entries(had.flags)) if (material[k] === now) material[k] = was;
      drop(had.shows.now); drop(had.shows.was); gone.unregister(had); DRESSED.delete(material); material.needsUpdate = true;
    }
    delete material.userData.photo;
    return material;
  }
  const fit = fitOf(photo, look, seed), { wrap, axis, number, m } = fit, base = MATERIALS[NUMBER[photo.id] - 1], open = throughHoles(m, material);
  const key = [wrap === 'around' ? `around-${axis}${m.grain ? '-long' : ''}` : wrap === 'box' && axis !== 'x' ? `box-${axis}` : wrap, m.parts, open && (sheer(m) ? 'sheer' : 'net')].filter(Boolean).join('-');
  if (had && (had.key !== key || had.look !== look)) { dress(material, null); return dress(material, photo, { look, seed }); }
  const own = had?.own ?? {
    phReal: look, phWhich: { value: 0 }, phSeed: { value: 0 }, phFit: { value: new THREE.Vector4() }, phWay: { value: new THREE.Vector4() }, phUsual: { value: new THREE.Vector4() }, phKind: { value: new THREE.Vector4() },
    untilePieces: { value: null }, untileScale: { value: null },
  };
  own.phWhich.value = number; own.phSeed.value = fit.seed;
  own.phFit.value.set(1 / fit.scale, Math.cos(fit.turn), Math.sin(fit.turn), fit.relief);
  own.phWay.value.set(fit.tint, wrap === 'uv' ? 0 : timesRound(fit), fit.rough, fit.own ? 1 : 0);
  own.phUsual.value.set(...base.mean, base.rough); own.phKind.value.set(base.metal ?? 0, 0, fit.glow, fit.where);
  material.userData.photo = photo;
  hold(number);
  if (had) {
    const { shows } = had;
    if (shows.now === number) drop(number);
    // (one that is still being made has nothing to show: what showed before it goes on)
    else { const same = had.base === base.id; if (same && !shows.was) shows.was = shows.now; else { drop(shows.now); if (!same) { drop(shows.was); shows.was = 0; } } shows.now = number; }
    had.fit = fit; had.base = base.id;
    return material;
  }
  const defines = { ...(wrap === 'uv' ? { PH_UV: '' } : wrap === 'around' ? { 'PH_AROUND(v)': axis === 'x' ? 'v.yxz' : axis === 'z' ? 'v.xzy' : 'v', ...(m.grain ? { PH_SIDEWAYS: '' } : {}) } : axis === 'x' ? {} : { 'PH_ALONG(v)': axis === 'y' ? 'v.yxz' : 'v.zyx' }),
    ...(m.parts ? { [PARTS[m.parts]]: '' } : {}), ...(open ? { PH_HOLES: '', ...(sheer(m) ? {} : { PH_NET: '' }) } : {}) };
  const worn = { own, key, look, fit, base: base.id, shows: { now: number, was: 0 }, flags: {}, before: [material.onBeforeCompile, material.customProgramCacheKey, material.onBeforeRender, material.defines] };
  for (const [k, v] of Object.entries(open ?? {})) { worn.flags[k] = [material[k], v]; material[k] = v; }
  DRESSED.set(material, worn); gone.register(material, worn.shows, worn);
  patch(material, own, defines, (photos, geometry, object, renderer) => drawDressed(worn, photos, geometry, object, renderer), `dressed-${key}`);
  // (glass lets the sun through, whichever way it is drawn)
  if (m.open !== undefined) SHADOWS.set(material.onBeforeRender, shadowsOf(own, defines, key));
  return material;
}

/** Dresses every material of a model that names a photograph (material.userData.photo). */
export function dressModel(root, options) {
  const done = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const photo = m?.userData?.photo;
      if (!photo || done.has(m)) continue;
      done.add(m);
      dress(m, typeof photo === 'string' ? { id: photo } : photo, { seed: o.name || String(o.id), ...options });
    }
  });
  return root;
}
