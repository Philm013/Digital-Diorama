import * as THREE from 'three';
import { LOOK } from '../materials/dress.mjs';
import { NUMBER } from '../materials/library.mjs';
import { building, photosOf } from '../materials/photos.mjs';
import { defining } from '../materials/spread.mjs';

/** What the ground is made of where the sides of a land cut through it: the soil on top and under it, and the rock below in layers. */
export interface StrataStyle {
  id: string; name: string; soil: [string, string]; layers: string[]; bottom: string;
  /** the photographs whose grain and relief the soil and the rock have in the realistic look */
  grain: [string, string];
  /** for a land whose steep sides show these layers: the photograph of the bare rock. Without one they are grey rock */
  cliff?: string;
}
export const STRATA: Record<string, StrataStyle> = {
  loam: { id: 'loam', name: 'Loam & limestone', soil: ['#3a2a1b', '#5e4129'], layers: ['#806043', '#94744f', '#6f5d4a', '#a08f77', '#7d7468', '#8f8a7f'], bottom: '#3d342c', grain: ['forest-soil', 'rock-strata'] },
  desert: { id: 'desert', name: 'Sandstone', soil: ['#d8bb8a', '#c49a66'], layers: ['#c98a54', '#dba46a', '#b9764a', '#e3b47e', '#a8683f', '#cf9560'], bottom: '#7a4a2e', grain: ['sand-soft', 'rock-strata'], cliff: 'rock-strata' },
  polar: { id: 'polar', name: 'Snow & permafrost', soil: ['#f0f5f8', '#cfdce5'], layers: ['#8d9399', '#6f777e', '#9ca3a8', '#5f666c', '#7c848a'], bottom: '#3e4448', grain: ['fresh-snow', 'rock-strata'] },
  peat: { id: 'peat', name: 'Peat & clay', soil: ['#2a2016', '#3b2e1e'], layers: ['#5f604f', '#757260', '#565345', '#6b6a5a', '#4d4b3f'], bottom: '#2c2a24', grain: ['peat', 'rock-pale'] },
  laterite: { id: 'laterite', name: 'Red laterite', soil: ['#3a2a18', '#7a4325'], layers: ['#a55a31', '#b8784a', '#8c5233', '#c48a5a', '#7a4a32'], bottom: '#4a2c1e', grain: ['red-laterite-soil', 'rock-strata'] },
  coral: { id: 'coral', name: 'Sand over coral limestone', soil: ['#e8dcbc', '#d3c194'], layers: ['#cbbd9c', '#b9ab8c', '#d6cbb0', '#a99c82', '#c4b594', '#b2a68c'], bottom: '#7d735c', grain: ['sand-soft', 'rock-pale'] },
  seabed: { id: 'seabed', name: 'Shell sand over slate', soil: ['#a59c82', '#827a66'], layers: ['#6d6f6c', '#5a5f61', '#7b7c76', '#4f5558', '#666a69'], bottom: '#33383a', grain: ['shell-beach', 'rock-strata'] },
  basalt: { id: 'basalt', name: 'Ooze over basalt', soil: ['#6b6153', '#4d453b'], layers: ['#3d3a38', '#4a4643', '#332f2e', '#565049', '#3f3b38'], bottom: '#211e1d', grain: ['grey-marsh-clay', 'rock-jointed'] },
  granite: { id: 'granite', name: 'Granite', soil: ['#3e3527', '#5f5545'], layers: ['#8b8a86', '#9c9890', '#7b7a76', '#a7a39b', '#6c6b68'], bottom: '#45443f', grain: ['compacted-dirt-path', 'rock-jointed'] },
};
/** the most layers a style has */
export const MOST = 6;

const VERTEX = /* glsl */ `#include <begin_vertex>
vCut = vec3(cut.x, position.y, cut.y);
vAlong = normalize(normalMatrix * cross(vec3(0.0, 1.0, 0.0), normal)); vUpward = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));`;
const HEAD = /* glsl */ `#include <common>
varying vec3 vCut; varying vec3 vAlong; varying vec3 vUpward;
uniform vec3 uSoil[2]; uniform vec3 uLayers[${MOST}]; uniform vec2 uKind; uniform vec2 uGrain;
uniform highp sampler2D phTable; uniform highp sampler2DArray phColour; uniform highp sampler2DArray phMaps;
float cutRough = 1.0, cutOpen = 1.0; vec2 cutLean = vec2(0.0);
float cutHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cutNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cutHash(i), cutHash(i + vec2(1.0, 0.0)), f.x), mix(cutHash(i + vec2(0.0, 1.0)), cutHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 cutLayer(float i) { return uLayers[int(mod(i, uKind.x) + 0.5)]; }
// a photograph's light and dark over its mean, with a little of its hues, its roughness, openness and slope; false while it is on its way
bool cutPhoto(float number, vec2 at, vec2 from, out vec3 light, out vec4 maps) {
  vec4 row = texelFetch(phTable, ivec2(int(number + 0.5), 0), 0);
  light = vec3(1.0); maps = vec4(0.5, 0.5, 1.0, 1.0);
  #ifndef PH_SHOWN
  return false;
  #else
  if (row.x < 0.0) return false;
  vec3 mean = texelFetch(phTable, ivec2(int(number + 0.5), 1), 0).rgb, p = vec3((at + from) * row.y, row.x), grey = vec3(0.2126, 0.7152, 0.0722);
  vec2 dx = dFdx(at) * row.y, dy = dFdy(at) * row.y;
  vec3 c = textureGrad(phColour, p, dx, dy).rgb;
  light = mix(vec3(dot(c, grey) / max(dot(mean, grey), 0.004)), c / max(mean, vec3(0.004)), 0.3);
  maps = textureGrad(phMaps, p, dx, dy);
  if (row.w > 0.5) maps.a = 1.0;
  return true;
  #endif
}
vec2 cutSlope(vec4 m) { vec2 n = m.xy * 2.0 - 1.0; return n / max(sqrt(max(0.0, 1.0 - dot(n, n))), 0.4); }
// how far below the surface, how high and how far along the sides
vec3 cutGround(float deep, float y, float s) {
  float px = max(length(vec2(dFdx(y), dFdy(y))), 1e-4), near = smoothstep(0.06, 0.012, px);
  float wob = (cutNoise(vec2(s * 0.45 + uKind.y, y * 0.3)) - 0.5) * 0.36;
  // rock in layers of uneven thickness, each of thin leaves, with joints across them; the blocks between show parts of their own of the photograph
  float band = (y + 40.0 + wob * 1.5 + (cutNoise(vec2(s * 0.08 + uKind.y, 3.1)) - 0.5) * 1.2) / 0.85, i = floor(band), f = band - i;
  float start = cutHash(vec2(i, uKind.y)) * 0.45 + (cutNoise(vec2(s * 0.22, i * 7.0)) - 0.2) * 0.24;
  if (f < start) { i -= 1.0; f += 1.0; }
  f = (f - start) * 0.85;
  float along = s * (0.35 + 0.3 * cutHash(vec2(i, 7.0))) + cutHash(vec2(i, 2.0)) + (cutNoise(vec2(y * 2.6, i)) - 0.5) * 0.16, joint = abs(fract(along) - 0.5) * 2.0;
  vec3 soilLight, rockLight; vec4 soilMaps, rockMaps;
  bool soilSeen = cutPhoto(uGrain.x, vec2(s, y), vec2(0.0), soilLight, soilMaps);
  bool rockSeen = cutPhoto(uGrain.y, vec2(s, y), vec2(cutHash(vec2(floor(along + 0.5), i)) * 9.0, cutHash(vec2(i, 5.0)) * 4.0), rockLight, rockMaps);
  float drawn = rockSeen ? 0.4 : 1.0;
  vec3 rock = mix(cutLayer(i - 1.0), cutLayer(i), smoothstep(0.0, max(px * 1.5, 0.03), f));
  float leaf = cutNoise(vec2(s * 0.5 + i * 3.7, y * 11.0)) * 0.6 + cutNoise(vec2(s * 1.7 - i, y * 31.0)) * 0.4;
  rock *= 1.0 + (cutNoise(vec2(s * 0.7, y * 1.3) + i * 5.1) - 0.5) * 0.16 + (leaf - 0.5) * 0.24 * drawn * smoothstep(0.12, 0.03, px);
  rock *= 1.0 - 0.34 * near * smoothstep(0.985, 0.998, 1.0 - joint) - 0.2 * exp(-f / max(0.03, px));
  rock *= rockLight;
  // soil, darkest on top, stony further down
  vec3 soil = mix(uSoil[0], uSoil[1], smoothstep(0.2, 0.95, deep));
  soil *= 1.0 + ((cutNoise(vec2(s, y) * 9.0) - 0.5) * 0.3 * smoothstep(0.1, 0.03, px) + (cutNoise(vec2(s, y) * 34.0) - 0.5) * 0.26 * near) * (soilSeen ? 0.4 : 1.0);
  soil *= soilLight;
  vec2 at = vec2(s, y) * 4.5, cell = floor(at), in1 = fract(at) - 0.5;
  float odd = cutHash(cell + 11.0), size = 0.08 + 0.24 * cutHash(cell + 5.0) * cutHash(cell + 6.0), lie = (cutHash(cell + 4.0) - 0.5) * 1.2;
  vec2 off = (vec2(cutHash(cell), cutHash(cell + 3.0)) - 0.5) * (1.0 - 2.0 * size) * 0.8, d = in1 - off;
  d = mat2(cos(lie), -sin(lie), sin(lie), cos(lie)) * d * vec2(0.8, 1.35);
  float far = length(d) + (cutNoise(at * 5.0) - 0.5) * size * 0.7;
  float below = smoothstep(-0.05 - px, 0.05 + px, deep - 0.95 - wob - (cutNoise(vec2(s * 2.3, 1.7)) - 0.5) * 0.24);
  float stone = (1.0 - below) * smoothstep(size, size - max(0.05, px * 5.0), far) * step(odd, 0.14 + 0.4 * smoothstep(0.35, 0.9, deep)) * step(0.1, deep) * smoothstep(0.09, 0.03, px);
  soil = mix(soil, mix(cutLayer(odd * 90.0), uSoil[1], 0.35) * rockLight * (0.72 + 0.3 * cutHash(cell + 8.0) + 0.8 * d.y), stone * 0.9);
  float hard = max(below, stone);
  vec4 maps = mix(soilMaps, rockMaps, hard);
  cutLean = mix(cutSlope(soilMaps), cutSlope(rockMaps), hard) + vec2(d.x, d.y) / max(size, 0.05) * stone * 0.5;
  cutRough = maps.b; cutOpen = maps.a;
  return mix(soil, rock, below);
}`;

/** The cut sides of a land. Their geometry says for every point how far it lies below the surface and how far along the sides: `cut`. */
export function strataMaterial(style: StrataStyle, seed: number) {
  const layers = Array.from({ length: MOST }, (_, i) => new THREE.Color(style.layers[i % style.layers.length])), grain = style.grain.map((id) => NUMBER[id]);
  const own = {
    uSoil: { value: style.soil.map((c) => new THREE.Color(c)) }, uLayers: { value: layers },
    uKind: { value: new THREE.Vector2(style.layers.length, (seed * 7.31) % 50) }, uGrain: { value: new THREE.Vector2(grain[0], grain[1]) },
  };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  const built = building(m, LOOK, '', (photos) => { photos.want(grain); return ''; });
  m.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, photosOf(renderer).uniforms, own);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cut; varying vec3 vCut; varying vec3 vAlong; varying vec3 vUpward;').replace('#include <begin_vertex>', VERTEX);
    shader.fragmentShader = defining(built().split(' ')) + shader.fragmentShader.replace('#include <common>', HEAD)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = cutGround(vCut.x, vCut.y, vCut.z);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= cutRough;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(normal + vAlong * cutLean.x + vUpward * cutLean.y);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(0.4, 1.0, cutOpen); reflectedLight.directDiffuse *= mix(0.72, 1.0, cutOpen); reflectedLight.directSpecular *= cutOpen;');
  };
  m.customProgramCacheKey = () => `we-strata|${built()}`;
  return m;
}
