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
   * and the way it flows), what a metre of it takes from the light, its own colour, and the light it throws on its bed
   */
  weWaterY: f(-1e4), weWaterBox: v4(), weWaterMap: { value: null as THREE.Texture | null }, weAbsorb: v3(0.75, 0.3, 0.26), weScatter: col('#1c5a66'), weCaustic: f(),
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
uniform float weTime, weSnow, weWet, weShade, weMist, weMistH, weMistY, weSunVis, weOvercast, weNight, weFlash, weRain, weWaterY, weCaustic;
uniform vec2 weDrift;
uniform vec3 weMistCol, weMistSun, weSunDir, weSunCol, weHorizon, weTop, weOver, weAmb, weShelterY, weAbsorb, weScatter;
uniform vec4 weShelterBox, weWaterBox;
uniform sampler2D weNoise, weShelter, weWaterMap;
float weH21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
/** the water map at a point: level, depth, and the way it flows (m/s) */
vec4 weWaterAt(vec2 p) {
  vec2 n = vec2(textureSize(weWaterMap, 0));
  return texture2D(weWaterMap, ((p - weWaterBox.xy) / (weWaterBox.zw - weWaterBox.xy) * (n - 1.0) + 0.5) / n);
}
/** the level water stands at over a point (far below everything where there is none) */
float weLevelAt(vec2 p) {
  if (weWaterY < -1e3 || p.x < weWaterBox.x || p.y < weWaterBox.y || p.x > weWaterBox.z || p.y > weWaterBox.w) return -1e4;
  return weWaterY < 1e3 ? weWaterY : weWaterAt(p).r;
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
`;

/** Gives a shader the air: the shared uniforms, and the noise they are used with. */
export function useAir(uniforms: Record<string, THREE.IUniform>) {
  AIR.weNoise.value ??= noiseTexture();
  return Object.assign(uniforms, AIR);
}

/** Draws something with the weather left out (a portrait of a model, while it snows in the world beside it). */
export function withoutWeather<T>(draw: () => T): T {
  const keep = [AIR.weSnow, AIR.weWet, AIR.weShade, AIR.weMist, AIR.weCaustic, AIR.weFlash].map((u) => [u, u.value] as const), y = AIR.weWaterY.value;
  for (const [u] of keep) u.value = 0;
  AIR.weWaterY.value = -1e4;
  try { return draw(); } finally { for (const [u, v] of keep) u.value = v; AIR.weWaterY.value = y; }
}
