import * as THREE from 'three';
import { AIR } from '../core/air.ts';
import { noiseTexture } from '../core/noise.ts';
import { layers, pixel, type Uniforms } from './gpu.ts';

const u = <T>(value: T) => ({ value });
const black = pixel(0, 0, 0, 0), white = pixel(1, 1, 1, 1), flat = layers([0, 0, 0, 1]), still = layers([0, 0, 0, 0]);
function noShadow() {
  const t = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  t.compareFunction = THREE.LessEqualCompare;
  t.needsUpdate = true;
  return t;
}
export const blank = { black, white };

/**
 * The state of the water: one set of uniforms that the surface, the light on the bed, the lens and the probe all read,
 * so they always agree on where the water is. A page shows one world at a time, so there is one of these.
 */
export const W = {
  uTime: AIR.weTime,
  // the camera the picture is drawn with
  uRes: u(new THREE.Vector2(1, 1)), uNear: u(0.1), uFar: u(1000), uProj: u(new THREE.Matrix4()),
  // light: where the sun (or moon) stands, how much of it arrives, and the light of the sky all round
  uSunDir: AIR.weSunDir, uSun: u(new THREE.Color(1, 1, 1)), uAmbient: u(new THREE.Color(0.3, 0.4, 0.5)),
  uShadowMap: u<THREE.Texture>(noShadow()), uShadowMat: u(new THREE.Matrix4()), uShadowOn: u(0),
  /** the sky as the water mirrors it, laid out by direction */
  uSky: u<THREE.Texture>(black),
  /** how much of it reaches the water (0 in the deep sea, where none does) */
  uSkyLit: u(1),
  // what a metre of the water takes from the light, and what it throws back
  uAbsorb: AIR.weAbsorb, uScatter: AIR.weScatter, uFilter: AIR.weFilter,
  // waves: three stacked fields of different lengths, drawn over one another
  uDisp: u<THREE.Texture>(flat), uDeriv: u<THREE.Texture>(still), uLen: u(new THREE.Vector3(400, 64, 16)), uCascade: u(new THREE.Vector3(1, 1, 1)), uFFTN: u(256), uMss: u(0.03),
  /** the level the water stands at, the depth over which waves die out toward the shore, and the bed where nothing is known of it */
  uLevel: u(0), uShoal: u(4), uDeep: u(-60),
  /** the bed: heights over a rectangle (x0, z0, width, depth) */
  uBathy: u<THREE.Texture>(black), uBathyRect: u(new THREE.Vector4(-1, -1, 2, 2)), uBathyOn: u(0),
  /** moving water: (surface height, depth, foam, wetness of the bed) and (velocity x z, slope x z) over a rectangle */
  uSurfA: u<THREE.Texture>(black), uSurfB: u<THREE.Texture>(black), uSurfRect: u(new THREE.Vector4(-1, -1, 2, 2)), uSurfOn: u(0),
  /** how far inside the edges of that rectangle (m) it has fully taken over from the still water beyond them; 0 where there is none */
  uSurfFade: u(0),
  /** rings made by whatever touches the water: a square window (centre x z, size, on) */
  uRipple: AIR.weRings, uRippleRect: AIR.weRingBox, uRippleGain: u(1),
  /** light gathered on the bed, at three depths */
  uCaustic: AIR.weCaus, uCausticL: AIR.weCausL, uCausticGain: AIR.weCausGain,
  uRain: AIR.weRain, uWind: u(new THREE.Vector3(1, 0, 4)),
  /** the box that holds the water, seen from the side (x0, z0, x1, z1), where there is one: 1 with walls round it, 2 when its sides stand free in the air */
  uBox: u(new THREE.Vector4(-1e5, -1e5, 1e5, 1e5)), uBoxOn: u(0),
  /** how strongly the water glows where it is stirred at night */
  uGlow: u(0),
  uNoise: u<THREE.Texture>(white),
};
export type FieldKey = keyof typeof W;
export function pick(...keys: FieldKey[]): Uniforms {
  W.uNoise.value = noiseTexture();
  W.uRipple.value ??= black;
  const o: Uniforms = {};
  for (const k of keys) o[k] = W[k];
  return o;
}

export const FIELD_KEYS: FieldKey[] = ['uDisp', 'uLen', 'uCascade', 'uFFTN', 'uLevel', 'uShoal', 'uDeep', 'uBathyOn', 'uSurfOn', 'uRippleGain', 'uSurfA', 'uSurfB', 'uBathy', 'uRipple', 'uSurfRect', 'uBathyRect', 'uRippleRect', 'uSurfFade'];
export const SHADOW_KEYS: FieldKey[] = ['uShadowMap', 'uShadowMat', 'uShadowOn'];
export const LIGHT_KEYS: FieldKey[] = ['uSun', 'uAmbient', 'uAbsorb', 'uScatter', 'uSunDir'];

export const HASH = /* glsl */ `
float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
`;

/**
 * Everything needed to work out the surface at a point. The surface itself, the probe that things float by and the
 * waterline on the lens all share this.
 */
export const WATER_FIELD = /* glsl */ `
uniform sampler2DArray uDisp;
uniform vec3 uLen, uCascade;
uniform float uFFTN, uLevel, uShoal, uDeep, uBathyOn, uSurfOn, uSurfFade, uRippleGain;
uniform sampler2D uSurfA, uSurfB, uBathy, uRipple;
uniform vec4 uSurfRect, uBathyRect, uRippleRect;
vec2 surfUv(vec2 p) { return clamp((p - uSurfRect.xy) / uSurfRect.zw, vec2(.0005), vec2(.9995)); }
float surfWeight(vec2 p) {
  if (uSurfOn < .5) return 0.;
  vec2 e = min(p - uSurfRect.xy, uSurfRect.xy + uSurfRect.zw - p);
  return uSurfFade > 0. ? smoothstep(0., uSurfFade, min(e.x, e.y)) : 1.;
}
float bedAt(vec2 p) {
  vec2 uv = (p - uBathyRect.xy) / uBathyRect.zw;
  if (uBathyOn < .5 || min(uv.x, uv.y) < 0. || max(uv.x, uv.y) > 1.) return uDeep;
  return textureLod(uBathy, uv, 0.).r;
}
vec4 rippleAt(vec2 p) {
  vec2 uv = (p - uRippleRect.xy) / uRippleRect.z + .5, e = min(uv, 1. - uv);
  return max(textureLod(uRipple, uv, 0.), vec4(-9., -9., -9., 0.)) * smoothstep(0., .06, min(e.x, e.y)) * uRippleRect.w;
}
vec3 waveDisp(vec2 p, vec3 lod) {
  return textureLod(uDisp, vec3(p / uLen.x, 0.), lod.x).xyz * uCascade.x + textureLod(uDisp, vec3(p / uLen.y, 1.), lod.y).xyz * uCascade.y + textureLod(uDisp, vec3(p / uLen.z, 2.), lod.z).xyz * uCascade.z;
}
float baseLevel(vec2 p) { float w = surfWeight(p); return w > 0. ? mix(uLevel, textureLod(uSurfA, surfUv(p), 0.).x, w) : uLevel; }
// waves are held down where the water under them is shallow
float shoalAt(vec2 p) { return mix(.06, 1., smoothstep(0., uShoal, baseLevel(p) - bedAt(p))); }
/** the height of the surface over a point; waves also move the water sideways, so it looks for the part that came here */
float surfaceY(vec2 xz) {
  float a = shoalAt(xz); vec2 p = xz; vec3 d = vec3(0.);
  for (int i = 0; i < 4; i++) { d = waveDisp(p, vec3(1., 1., 2.)) * a; p = xz - d.xz; }
  return baseLevel(xz) + d.y + rippleAt(xz).x * uRippleGain;
}
`;

/** the sky in a direction, from the picture kept of it: the rows gather toward the horizon, where most of it is seen */
export const SKY_MAP = /* glsl */ `
vec2 skyUv(vec3 d) { float e = asin(clamp(d.y, -1., 1.)) / 1.570796; return vec2(atan(d.z, d.x) / 6.283185 + .5, .5 + .5 * sign(e) * sqrt(abs(e))); }
vec3 skyDir(vec2 uv) { float s = uv.y * 2. - 1., e = sign(s) * s * s * 1.570796, a = (uv.x - .5) * 6.283185; return vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e)); }
`;

export const SHADOW = /* glsl */ `
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowMat;
uniform float uShadowOn;
float sunShadow(vec3 p) {
  if (uShadowOn < .5) return 1.;
  vec4 c = uShadowMat * vec4(p, 1.); c.xyz /= c.w;
  vec2 e = min(c.xy, 1. - c.xy); float edge = smoothstep(0., .03, min(e.x, e.y));
  if (edge <= 0. || c.z > 1. || c.z < 0.) return 1.;
  return mix(1., textureGrad(uShadowMap, vec3(c.xy, c.z - .0012), vec2(0.), vec2(0.)), edge);
}
`;

/** from a place in the picture to one in the world and back, for a camera whose picture may be shifted to one side */
export const VIEW = /* glsl */ `
uniform mat4 uProj; uniform vec4 uBox; uniform float uNear, uFar, uBoxOn;
float lin(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }
/** the way (in the world) from the eye to a place in the picture, one metre deep */
vec3 rayAt(vec2 uv, mat4 view) { return (vec4((uv * 2. - 1. + vec2(uProj[2][0], uProj[2][1])) / vec2(uProj[0][0], uProj[1][1]), -1., 0.) * view).xyz; }
/** how far a ray goes from inside the box before it leaves through a side; one that stands free in the air lets out only what meets it squarely, and mirrors the rest (see inBox) */
float leaves(vec3 p, vec3 d) {
  if (uBoxOn < .5) return 1e4;
  vec2 v = abs(d.xz) + 1e-5, t = mix(p.xz - uBox.xy, uBox.zw - p.xz, step(0., d.xz)) / v;
  if (uBoxOn > 1.5) t = mix(vec2(1e4), t, step(.661, v));
  return max(min(t.x, t.y), 0.);
}
/** where a mirrored ray is, given the place it would have come to outside the box (a little inside the edge, where the bed shows in the picture) */
vec2 inBox(vec2 p) { vec2 w = uBox.zw - uBox.xy; return uBoxOn > 1.5 ? clamp(uBox.xy + w - abs(mod(p - uBox.xy, 2. * w) - w), uBox.xy + .1, uBox.zw - .1) : p; }
`;

/** what a stretch of water does to the light that crosses it, with the beams the waves gather in it */
export const MURK = /* glsl */ `
uniform sampler2D uCaustic; uniform float uCausticL, uShafts;
float hg(float c, float g) { return (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * c, 1.5)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
/** \`col\` seen through \`d\` metres of water along \`rd\` from \`from\`, which lies \`deep\` metres under the surface */
vec3 submerged(vec3 col, vec3 from, vec3 rd, float d, float deep) {
  vec3 ls = refract(-uSunDir, vec3(0., 1., 0.), .75), ext = uAbsorb + uScatter, Kd = (uAbsorb + uScatter * .55) * uFilter / max(-ls.y, .35);
  float zc = max(deep, .02); if (rd.y > 0.) d = min(d, (zc + 1.2) / max(rd.y, 1e-3) + .5);
  float ct = dot(ls, -rd), ph = .05 + .62 * hg(ct, .74) * .75; vec3 g = max(ext - Kd * rd.y, vec3(.004));
  float shaft = 1., day = smoothstep(.0, .25, uSunDir.y);
  #if RAYS > 0
  float md = min(d, uShafts), ke = dot(ext, vec3(.1, .5, .4)), kk = dot(Kd, vec3(.1, .5, .4)), j = ign(gl_FragCoord.xy + mod(uTime * 60., 64.) * 5.588), acc = 0., ws = 0., top = from.y + deep;
  for (int i = 0; i < RAYS; i++) {
    float f = (float(i) + j) / float(RAYS), s = md * f * f; vec3 p = from + rd * s; float dep = max(top - p.y, 0.); vec3 q = p - ls * (dep / max(-ls.y, .3));
    vec3 cv = textureLod(uCaustic, q.xz / uCausticL * .72, 2.6).rgb, cw = textureLod(uCaustic, q.zx / uCausticL * .31 + .3, 3.2).rgb;
    float c = (cv.g * .45 + cv.b * .55) * .55 + (cw.g * .4 + cw.b * .6) * .45, w = exp(-ke * s - kk * dep) * f; acc += pow(max(c, 0.), 1.7) * sunShadow(vec3(q.x, top, q.z)) * w; ws += w;
  }
  shaft = mix(1., acc / max(ws, 1e-4), .9);
  #endif
  vec3 E = exp(-Kd * zc), S = uScatter * (uSun * ph * shaft * day + uAmbient * .5), L = S * E * (1. - exp(-g * d)) / g;
  if (uGlow > .01) L += vec3(.004, .05, .14) * uGlow * .12 * (1. - exp(-d * .12));
  return col * exp(-ext * d) + L;
}
`;
