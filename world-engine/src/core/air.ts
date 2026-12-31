import * as THREE from 'three';
import { noiseTexture } from './noise.ts';

/**
 * The air of a world, and what it leaves on things: one block of uniforms that every weathered surface, the water, the
 * sky and the effects read, so they always agree. A page shows one world at a time, so there is one of these.
 */
const v2 = (x = 0, y = 0) => ({ value: new THREE.Vector2(x, y) });
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) });
const col = (c: THREE.ColorRepresentation) => ({ value: new THREE.Color(c) });
const f = (v = 0) => ({ value: v });

export const AIR = {
  weTime: f(), weNoise: { value: null as THREE.Texture | null },
  /** snow lying and water standing on things, 0..1 */
  weSnow: f(), weWet: f(),
  /** cloud shadows: how dark, and how far the clouds have drifted (m) */
  weShade: f(), weDrift: v2(),
  /** mist lying on the ground: density (1/m), the height it thins over, the level it lies on, its colour, and the sun in it */
  weMist: f(), weMistH: f(2.5), weMistY: f(), weMistCol: col('#c8ccd0'), weMistSun: col('#000000'),
  weSunDir: v3(0.4, 0.8, 0.4), weSunCol: col('#fff4d6'), weSunVis: f(1), weHorizon: col('#d8ecf5'), weTop: col('#7fb2e5'), weOver: col('#aab6be'), weOvercast: f(),
  weNight: f(), weFlash: f(), weRain: f(),
  /** light under open sky, for things that carry no lighting of their own (rain, spray, foam) */
  weAmb: col('#ffffff'),
  /** the highest surface over every point (packed heights): (x0, z0, 1/width, 1/depth), and (lowest, range, on) */
  weShelter: { value: null as THREE.Texture | null }, weShelterBox: v4(0, 0, 1, 1), weShelterY: v3(),
  /**
   * the land's water: its one level (or MANY_LEVELS: read them from the map), the area it lies in, the map (level, depth
   * and the way it flows) and where a point lies on it (scale, offset), what a metre of the water takes from the light, its
   * own colour, and the light a plain surface throws on its bed
   */
  weWaterY: f(-1e4), weWaterBox: v4(), weWaterMap: { value: null as THREE.Texture | null }, weWaterFit: v4(1, 1, 0, 0), weAbsorb: v3(0.75, 0.3, 0.26), weScatter: col('#1c5a66'), weCaustic: f(),
  /** how much the water over a thing dims the light on its way down to it (less where the light comes from lamps at hand) */
  weFilter: f(1),
  /**
   * 0: the surface is all there is of the water, and what lies in it is coloured by its depth. Otherwise the water is a body
   * (see water/RealWater.ts): the things in it are lit by what light reaches them, its surface and sides look through it,
   * and weScatter is what a metre of it throws back. 2: it is on the move, and its map holds (level, depth, foam, wetness).
   */
  weBody: f(),
  /** the net of light that its waves lay on the bed (a picture that repeats every weCausL metres, for three depths), its strength, and the rings on the water that bend it: a window (centre x z, size, on) */
  weCaus: { value: null as THREE.Texture | null }, weCausL: f(16), weCausGain: f(), weRings: { value: null as THREE.Texture | null }, weRingBox: v4(0, 0, 1, 0),
  /** how much of the sky and the ground shows in whatever shines (0 where materials are drawn in plain colours) */
  weMirror: f(),
  /** the exposure of a picture that is developed later (see film.ts); 0 where colours go straight to the screen */
  weFilm: f(),
};

/** the water level that means: there are several, look them up */
export const MANY_LEVELS = 1e4;

/** The same air as plain numbers, for models and sounds that answer to it. */
export const WEATHER_NOW = {
  time: 0, dt: 0,
  /** wind in m/s, the same with its gusts, and the way it blows (a heading: 0 toward +z, π/2 toward +x) */
  wind: 3, gust: 3, heading: 1.27,
  /** height of the swell on open water (m) */
  swell: 0,
  night: 0,
};

export const AIR_GLSL = /* glsl */ `
uniform float weTime, weSnow, weWet, weShade, weMist, weMistH, weMistY, weSunVis, weOvercast, weNight, weFlash, weRain, weWaterY, weCaustic, weBody, weCausL, weCausGain, weMirror, weFilter;
uniform vec2 weDrift;
uniform vec3 weMistCol, weMistSun, weSunDir, weSunCol, weHorizon, weTop, weOver, weAmb, weShelterY, weAbsorb, weScatter;
uniform vec4 weShelterBox, weWaterBox, weWaterFit, weRingBox;
uniform sampler2D weNoise, weShelter, weWaterMap, weCaus, weRings;
float weH21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
// (how far outside the water's box something still counts as in it)
#ifndef WE_RIM
#define WE_RIM 0.0
#endif
/** the water map at a point: level, depth, and the way it flows (m/s) */
vec4 weWaterAt(vec2 p) {
  vec2 u = p * weWaterFit.xy + weWaterFit.zw, m = abs(weWaterFit.xy) * WE_RIM, o = max(-u, u - 1.0) - m;
  return max(o.x, o.y) > 0.0 ? vec4(weWaterY < 1e3 ? weWaterY : -1e4, 0.0, 0.0, 0.0) : textureLod(weWaterMap, u, 0.0);
}
bool weInWaters(vec2 p) { return weWaterY > -1e3 && p.x >= weWaterBox.x - WE_RIM && p.y >= weWaterBox.y - WE_RIM && p.x <= weWaterBox.z + WE_RIM && p.y <= weWaterBox.w + WE_RIM; }
/** the level water stands at over a point (far below everything where there is none) */
float weLevelAt(vec2 p) { return !weInWaters(p) ? -1e4 : weWaterY < 1e3 ? weWaterY : weWaterAt(p).r; }
/** the sunlight at a point under water, as the waves over it gather and spread it: 1 where they leave it as it is */
vec3 weLightNet(vec3 p, float deep) {
  vec3 r = refract(-weSunDir, vec3(0.0, 1.0, 0.0), 0.75);
  vec2 q = p.xz - r.xz * (deep / max(-r.y, 0.2)), a = q / weCausL, b = mat2(0.819, 0.574, -0.574, 0.819) * a * 0.83 + 0.41, e = r.xz * 0.010 + 0.0016;
  vec3 w = deep < 2.0 ? vec3(1.0 - smoothstep(0.3, 2.0, deep), smoothstep(0.3, 2.0, deep), 0.0) : vec3(0.0, 1.0 - smoothstep(2.0, 9.0, deep), smoothstep(2.0, 9.0, deep));
  // two copies at different turns hide that the picture repeats, and a slight split of the colours follows the bend of the light
  float ca = dot(texture2D(weCaus, a).rgb, w), cb = dot(texture2D(weCaus, b).rgb, w), c = mix(ca, cb, 0.5 + 0.5 * sin(q.x * 0.13 + sin(q.y * 0.11) * 2.0)) * 0.55 + sqrt(max(ca * cb, 0.0)) * 0.45;
  vec3 col = c + vec3(dot(texture2D(weCaus, a + e).rgb, w) - ca, 0.0, dot(texture2D(weCaus, a - e).rgb, w) - ca) * 0.35;
  col = max(mix(vec3(1.0), col, smoothstep(0.0, 0.22, deep) * weCausGain), 0.0);
  vec2 u = (p.xz - weRingBox.xy) / weRingBox.z + 0.5, g = min(u, 1.0 - u);
  if (weRingBox.w > 0.5 && min(g.x, g.y) > 0.0) col *= clamp(1.0 - textureLod(weRings, u, 0.0).z * 55.0 * min(deep, 1.6), 0.25, 3.2);
  return col;
}
/** the highest surface over a point; far below everything where nothing is known */
float weTopAt(vec2 p) {
  vec2 u = (p - weShelterBox.xy) * weShelterBox.zw;
  if (weShelterY.z < 0.5 || u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return -1e4;
  vec4 h = texture2D(weShelter, vec2(u.x, 1.0 - u.y));
  return h.a < 0.5 ? -1e4 : weShelterY.x + dot(h.rgb, vec3(1.0, 1.0 / 255.0, 1.0 / 65025.0)) * weShelterY.y;
}
/** how much of the way from the eye to a point is lost in the mist that lies on the ground */
float weMistAt(vec3 wp) {
  if (weMist <= 0.0) return 0.0;
  float yc = max(cameraPosition.y - weMistY, 0.0), yp = max(wp.y - weMistY, 0.0), dy = yc - yp;
  float layer = abs(dy) < 0.05 ? exp(-yp / weMistH) : weMistH * (exp(-yp / weMistH) - exp(-yc / weMistH)) / dy;
  float swirl = 0.6 + 0.8 * texture2D(weNoise, wp.xz * 0.013 + weDrift * 0.004).r;
  return 1.0 - exp(-weMist * layer * distance(wp, cameraPosition) * swirl);
}
vec3 weMistColour(vec3 dir) { return weMistCol + weMistSun * pow(max(dot(dir, weSunDir), 0.0), 6.0) + weFlash * vec3(0.2, 0.22, 0.3); }
vec3 weMisted(vec3 c, vec3 wp) { return weMist <= 0.0 ? c : mix(c, weMistColour(normalize(wp - cameraPosition)), weMistAt(wp)); }
/** the colour of the open sky in a direction, as seen reflected in wet things */
vec3 weSkyIn(vec3 d) {
  vec3 c = mix(weHorizon, weTop, pow(max(d.y, 0.0), 0.55));
  return mix(c, weOver * (0.82 + 0.3 * exp(-max(d.y, 0.0) * 4.0)), weOvercast);
}
/** what a thing at a point has in front of it that way: the sky, or the lit ground under the horizon and whatever stands close by; blurred for a rough one */
vec3 weSeen(vec3 at, vec3 d, float rough) {
  vec3 p = at + d * 1.6, ground = weAmb * mix(vec3(0.24, 0.23, 0.18), vec3(0.8, 0.84, 0.88), weSnow * 0.8);
  float open = smoothstep(-0.02 - rough * 0.75, 0.03 + rough * 0.75, d.y) * (1.0 - 0.8 * smoothstep(0.1, 1.4, weTopAt(p.xz) - p.y));
  return mix(ground, mix(weSkyIn(d), weSkyIn(vec3(0.0, 0.4, 0.0)), rough), open);
}
`;

/** Gives a shader the air: the shared uniforms, and the noise they are used with. */
export function useAir(uniforms: Record<string, THREE.IUniform>) {
  AIR.weNoise.value ??= noiseTexture();
  return Object.assign(uniforms, AIR);
}

/** all that the weather does to things (at 0 it leaves them as they were made) */
const DONE = [AIR.weSnow, AIR.weWet, AIR.weShade, AIR.weMist, AIR.weCaustic, AIR.weFlash, AIR.weBody, AIR.weFilm];

/** Draws something with the weather left out (a portrait of a model, while it snows in the world beside it). */
export function withoutWeather<T>(draw: () => T): T {
  const keep = DONE.map((u) => [u, u.value] as const), y = AIR.weWaterY.value;
  for (const [u] of keep) u.value = 0;
  AIR.weWaterY.value = -1e4;
  try { return draw(); } finally { for (const [u, v] of keep) u.value = v; AIR.weWaterY.value = y; }
}

/** No world is shown: whatever the weather was let at looks as it was made, and is lit by the app alone. */
export function clearAir() {
  for (const u of [...DONE, AIR.weMirror, AIR.weRain]) u.value = 0;
  AIR.weWaterY.value = -1e4;
}
