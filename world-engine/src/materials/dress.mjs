import * as THREE from 'three';
import { MATERIALS } from './library.mjs';
import { NUMBER } from './find.mjs';
import { photosOf, truthOf } from './photos.mjs';

/**
 * Dresses materials in photographs. The pictures are laid on by size in metres, so a brick is a brick on a hut and on a
 * castle, and they take the colour a model asks for: where that is near the material's own, the photograph keeps its
 * hues; where it is far off (a white wall of red brick), only its light and dark.
 *
 * There are two ways. A model of many small pieces joined into one mesh (the buildings) carries two attributes:
 *   face  vec4  where the point is on its own piece, in metres, along the grain and across it, then half the piece's
 *               size each way, by which its edges are rounded and worn (0 none; negative: minus the distance to the rim)
 *   surf  vec4  bytes: the material's number (its low 8 bits), a seed for the piece, how shut in the place is (0 open),
 *               and how dirty (3 bits, 0 clean), how much the rain splashes up on it (3 bits; the splash itself fades with
 *               the height over y = 0) and the number's high 2 bits
 * and `faced(material)` shows them. Anything else is dressed whole with `dress(material, { id })`: the picture is
 * projected along the body's own axes, wrapped around one of them, or laid by the model's uv.
 */

/** 1 while the world shows photographs, 0 while it shows plain colours. What follows it shares this one uniform. */
export const LOOK = { value: 0 };
const ALWAYS = { value: 1 };

const VERTEX_HEAD = /* glsl */ `#include <common>
uniform highp sampler2D phTable;
flat varying vec4 phA;
flat varying vec4 phB;
flat varying vec4 phC;
flat varying vec2 phD;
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
  float phLast = floor(surf.w * 255.0 + 0.5), phHigh = floor(phLast / 64.0);
  int phN = int(floor(surf.x * 255.0 + 0.5) + phHigh * 256.0);
  float phLow = phLast - phHigh * 64.0, phWet = floor(phLow / 8.0);
  vFace = face; vShade = vec3(surf.z, (phLow - phWet * 8.0) / 7.0 * 0.8, phWet / 7.0);
  float phOwn = surf.y;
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
  phD = texelFetch(phTable, ivec2(phN, 3), 0).xy;
  phC.w = phOwn;
}`;
const FRAGMENT_HEAD = /* glsl */ `#include <common>
uniform highp sampler2DArray phColour;
uniform highp sampler2DArray phMaps;
uniform float phReal;
uniform vec2 phDeep;     // steps to follow a relief in (0 not at all), pixels across a picture
flat varying vec4 phA;   // layer (-1 not here yet), pictures per metre, how true it keeps to its own colours, 1 if the shade picture holds metal
flat varying vec4 phB;   // the picture's mean colour, its roughness
flat varying vec4 phC;   // laid 1 or grained 2, how much edges wear, how round they are, a seed
flat varying vec2 phD;   // how deep the relief is (in pictures), metal
varying vec3 vSpot;
#ifdef PH_FACE
varying vec4 vFace;
varying vec3 vShade;
#else
uniform vec4 phFit;      // pictures' scale, cos and sin of their turn, strength of the relief
uniform vec4 phWay;      // how much the model's colour counts, pictures around, how worn, 1 if roughness and metal count from the picture's
varying vec3 vFacing;
#ifdef PH_UV
varying vec2 vLaid;
#endif
#endif
float phOpen = 1.0, phLit = 1.0;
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
#ifndef PH_FACE
void phAdd(vec2 at, vec2 d0, vec2 d1, float w, vec3 n, inout vec4 c, inout vec4 m, inout vec3 lean) {
  vec3 p = vec3(at + phC.w * vec2(13.71, 7.93) * step(phC.x, 0.5) + vec2(phC.w * 5.37, phC.w * 3.1) * step(1.5, phC.x), phA.x), t, b;
  phAcross(n, d0, d1, t, b);
  if (w > 0.35) phSink(p.xy, d0, d1, n, t, b, phD.x * phFit.w);
  vec4 k = textureGrad(phMaps, p, d0, d1); vec2 s = phSlope(k) * phFit.w;
  c += textureGrad(phColour, p, d0, d1) * w; m += k * w; lean += (t * s.x + b * s.y) * w;
}
#endif`;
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
    d0 *= phA.y; d1 *= phA.y;
    phSink(at, d0, d1, normal, phT, phU, phD.x);
    vec4 k = textureGrad(phColour, vec3(at, phA.x), d0, d1), m = textureGrad(phMaps, vec3(at, phA.x), d0, d1);
    phHigh = k.a; phLean = phSlope(m);
    c = phTinted(k.rgb, c, 0.4, phA.z);
    phRough = m.b; phMetal = phA.w > 0.5 ? m.a : 0.0; phOpen = phA.w > 0.5 ? 1.0 : m.a;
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
  if (phHere > 0.5) {
    vec4 k = vec4(0.0), m = vec4(0.0); vec3 lean = vec3(0.0);
    float s = phA.y * phFit.x; mat2 turn = mat2(phFit.y, -phFit.z, phFit.z, phFit.y);
    vec3 facing = dot(vFacing, vFacing) > 1e-8 ? vFacing : cross(dFdx(vSpot), dFdy(vSpot));
    #if defined(PH_UV)
    vec2 a = turn * vLaid * phFit.x;
    phAdd(a, dFdx(a), dFdy(a), 1.0, normal, k, m, lean);
    #elif defined(PH_AROUND)
    vec3 q = PH_AROUND(vSpot), f = PH_AROUND(facing);
    // around the axis in whole pictures, and flat across the ends; the seam is read by whichever slope is the gentler
    float w = smoothstep(0.55, 0.8, abs(f.y) / max(length(f), 1e-5)), g = atan(q.x, q.z) / PI2;
    vec2 a = vec2(g * phWay.y, q.y * s), a2 = vec2(fract(g) * phWay.y, a.y), e = q.xz * s;
    vec2 a0 = dFdx(a), a1 = dFdy(a), b0 = dFdx(a2), b1 = dFdy(a2), e0 = dFdx(e), e1 = dFdy(e);
    if (abs(b0.x) + abs(b1.x) < abs(a0.x) + abs(a1.x)) { a0 = b0; a1 = b1; }
    #ifdef PH_SIDEWAYS
    a = vec2(a.y, -a.x); a0 = vec2(a0.y, -a0.x); a1 = vec2(a1.y, -a1.x);
    #endif
    if (w < 0.99) phAdd(a, a0, a1, 1.0 - w, normal, k, m, lean);
    if (w > 0.01) phAdd(e, e0, e1, w, normal, k, m, lean);
    #else
    vec3 q = vSpot;
    #ifdef PH_ALONG
    q = PH_ALONG(q); facing = PH_ALONG(facing);
    #endif
    vec3 f = normalize(facing), w = pow(abs(f), vec3(12.0)), g = sign(f);
    w /= w.x + w.y + w.z;
    vec2 ax = turn * vec2(-q.z * g.x, q.y) * s, ay = turn * vec2(q.x, -q.z * g.y) * s, az = turn * vec2(q.x * g.z, q.y) * s;
    vec2 x0 = dFdx(ax), x1 = dFdy(ax), y0 = dFdx(ay), y1 = dFdy(ay), z0 = dFdx(az), z1 = dFdy(az);
    if (w.x > 0.01) phAdd(ax, x0, x1, w.x, normal, k, m, lean);
    if (w.y > 0.01) phAdd(ay, y0, y1, w.y, normal, k, m, lean);
    if (w.z > 0.01) phAdd(az, z0, z1, w.z, normal, k, m, lean);
    #endif
    normal = normalize(normal + lean);
    float slow = mix(0.92, 1.08, phClouds(vSpot * 0.8)), metal = phA.w > 0.5 ? m.a : 0.0;
    c = mix(k.rgb * slow, phTinted(k.rgb, c, 0.0, 0.0) * mix(1.0, slow, phWay.w), phWay.x);
    phRough = clamp(m.b + phWay.z + phWay.w * (phRough - phB.a), 0.0, 1.0);
    if (phWay.w > 0.5) metal = phMetal < phD.y ? metal * phMetal / phD.y : mix(metal, 1.0, (phMetal - phD.y) / max(1.0 - phD.y, 0.001));
    phMetal = metal; phOpen = phA.w > 0.5 ? 1.0 : m.a;
  }
  #endif
  diffuseColor.rgb = c;
  #ifdef STANDARD${SURFACE}
  #endif
}`;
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

/** adds the patch to a material: its own uniforms, the shader switches, and the numbers of the photographs it needs on what it is drawn on */
function patch(material, own, defines, wants, key) {
  const before = material.onBeforeCompile, keyBefore = material.customProgramCacheKey;
  // (three's own key is the text of the patch, which has to be the patch that was there)
  const base = keyBefore === THREE.Material.prototype.customProgramCacheKey ? before.toString() : null;
  material.defines = { ...material.defines, ...defines };
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, photosOf(renderer).uniforms, own);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <begin_vertex>', VERTEX);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', FRAGMENT_HEAD).replace('#include <normal_fragment_begin>', FRAGMENT).replace('#include <aomap_fragment>', SHADE);
  };
  // (the weather that was let at it goes on working: sky/surface.ts)
  if (before.weather) material.onBeforeCompile.weather = true;
  material.customProgramCacheKey = () => `${base ?? keyBefore.call(material)}|${key}`;
  material.onBeforeRender = (renderer, scene, camera, geometry, object) => { if (own.phReal.value > 0) { const w = wants(geometry, object); if (w) photosOf(renderer).want(w); } };
  material.needsUpdate = true;
  return material;
}

const FACED = new WeakMap(), DRESSED = new WeakMap();
/** Lets a material show the pieces its geometry names (`face` and `surf`); geometry.userData.photos lists their numbers. */
export function faced(material, look = LOOK) {
  if (FACED.has(material)) return material;
  FACED.set(material, look);
  return patch(material, { phReal: look }, { PH_FACE: '' }, (g) => g.userData.photos, 'faced');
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
/** What the options of `dress` come to, with the usual ones filled in. */
function fitOf(photo, look, seed) {
  const number = NUMBER[photo.id], m = MATERIALS[number - 1], wrap = photo.wrap === 'uv' || photo.wrap === 'around' ? photo.wrap : 'box';
  return {
    number, m, wrap, axis: AXES.includes(photo.axis) ? photo.axis : wrap === 'box' ? 'x' : 'y', scale: Math.max(0.01, photo.scale ?? 1), turn: THREE.MathUtils.degToRad(photo.turn ?? 0),
    relief: photo.relief ?? 1, tint: photo.tint ?? (look === ALWAYS && !photo.own ? 0 : 1), rough: photo.rough ?? 0, own: !!photo.own, radius: photo.radius, seed: m.laid ? 0 : hash(String(photo.seed ?? seed)),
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

/**
 * Dresses a material (standard, physical, lambert or phong) in a photograph:
 *   id      the material in the library
 *   scale   1 is its real size, 2 twice as large
 *   turn    degrees
 *   tint    0 its own colour, 1 the model's (default 1 when the material follows a world's look, else 0)
 *   relief  1 as photographed, 0 flat
 *   rough   added to its roughness, -1 to 1
 *   own     true: the material's colour, roughness and metalness count from the photograph's own (`mean`, `rough` and
 *           `metal` of its row). With those it looks as photographed, and what is changed changes the picture: for a
 *           studio, whose sliders are the material's. tint is then 1 unless given
 *   wrap    'box' along the body's axes (default), 'around' an axis, 'uv' by the model's own coordinates
 *   axis    'around': the axis to go around, 'x', 'y' (default) or 'z'; 'box': the one the picture's width, and with it
 *           a grain, runs along on every side that holds it (default 'x')
 *   radius  how thick the body is there, in metres (default: as it is drawn): the picture repeats a whole number of times
 *   seed    any word: which place of the picture shows, for what has no laid pattern (default: the `seed` of the options)
 * `null` undresses it. Dressing again changes only what differs. The options stay on material.userData.photo.
 */
export function dress(material, photo, { look = ALWAYS, seed = '' } = {}) {
  const had = DRESSED.get(material);
  if (!photo || NUMBER[photo.id] === undefined) {
    if (had) { material.onBeforeCompile = had.before[0]; material.customProgramCacheKey = had.before[1]; material.onBeforeRender = had.before[2]; material.defines = had.before[3]; DRESSED.delete(material); material.needsUpdate = true; }
    delete material.userData.photo;
    return material;
  }
  const fit = fitOf(photo, look, seed), { wrap, axis, number, m } = fit;
  const key = wrap === 'around' ? `around-${axis}${m.grain ? '-long' : ''}` : wrap === 'box' && axis !== 'x' ? `box-${axis}` : wrap;
  if (had && (had.key !== key || had.look !== look)) { dress(material, null); return dress(material, photo, { look, seed }); }
  const own = had?.own ?? { phReal: look, phWhich: { value: 0 }, phSeed: { value: 0 }, phFit: { value: new THREE.Vector4() }, phWay: { value: new THREE.Vector4() } };
  own.phWhich.value = number; own.phSeed.value = fit.seed;
  own.phFit.value.set(1 / fit.scale, Math.cos(fit.turn), Math.sin(fit.turn), fit.relief);
  own.phWay.value.set(fit.tint, timesRound(fit), fit.rough, fit.own ? 1 : 0);
  const measure = wrap === 'around' && !(fit.radius > 0) ? (geometry, object) => { own.phWay.value.y = timesRound(fit, geometry, object); } : null;
  material.userData.photo = photo;
  if (had) { had.wants[0] = number; had.measure = measure; had.fit = fit; return material; }
  const wants = [number], defines = wrap === 'uv' ? { PH_UV: '' } : wrap === 'around' ? { 'PH_AROUND(v)': axis === 'x' ? 'v.yxz' : axis === 'z' ? 'v.xzy' : 'v', ...(m.grain ? { PH_SIDEWAYS: '' } : {}) } : axis === 'x' ? {} : { 'PH_ALONG(v)': axis === 'y' ? 'v.yxz' : 'v.zyx' };
  const worn = { own, key, look, wants, measure, fit, before: [material.onBeforeCompile, material.customProgramCacheKey, material.onBeforeRender, material.defines] };
  DRESSED.set(material, worn);
  return patch(material, own, defines, (geometry, object) => { worn.measure?.(geometry, object); return wants; }, `dressed-${key}`);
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
