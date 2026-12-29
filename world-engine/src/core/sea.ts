import * as THREE from 'three';
import { WIND } from './wind.ts';

/**
 * What the sea does to the things that grow in it: the swell swings them to and fro, and heat bleaches the corals. One
 * block of uniforms that everything on the sea floor reads.
 */
export const SEA = {
  /** the way the swell runs (x, z), how far it carries things (0 still … 1 a lively day), and its pace (rad/s) */
  uSurge: { value: new THREE.Vector4(0.94, 0.34, 0.5, 1.05) },
  /** how far the corals have bleached: 0 in full colour … 1 white */
  uBleach: { value: 0 },
};

/**
 * weSurge: how far (in metres, along the world's x and z) the water carries a point that stands `up` (0 at its foot … 1 at
 * its tip) in something `tall` metres high. The wave runs up tall kelp, so its fronds stream behind its stems; between two
 * waves everything leans a little with the current.
 */
export const SURGE_GLSL = /* glsl */ `uniform vec4 uSurge;
vec2 weSurge(vec2 at, float up, float tall, float t) {
  float ph = t * uSurge.w - dot(at, uSurge.xy) * 0.34 - up * min(tall, 9.0) * 0.17, far = uSurge.z * min(0.3 * pow(tall, 0.72), 1.7) * pow(up, 1.35);
  float go = sin(ph) + 0.32 * sin(ph * 1.73 + at.x * 0.61 + 1.3) + 0.22, by = 0.24 * sin(ph * 0.61 + at.y * 0.47) + 0.12 * sin(ph * 2.3 + at.x * 1.9 + up * 2.0);
  return (uSurge.xy * go + vec2(-uSurge.y, uSurge.x) * by) * far;
}
`;
/** weBleached: a coral's colour as it loses the algae that feed it. `own` (0..1) sets one colony apart from the next: they turn one after another. */
export const BLEACH_GLSL = /* glsl */ `uniform float uBleach;
vec3 weBleached(vec3 c, float own) {
  float k = smoothstep(own * 0.62, own * 0.62 + 0.38, uBleach);
  return mix(c, vec3(0.9, 0.88, 0.82) * (0.5 + 0.5 * smoothstep(0.0, 0.3, dot(c, vec3(0.3, 0.55, 0.15)))), k * 0.94);
}
`;

/** Lets the swell swing a model whose foot stands at y = 0. `instanced`: each copy has its own place. A patch the material already carries stays. */
export function applySurge(material: THREE.Material, height: number, strength = 1, instanced = false) {
  const ud = material.userData as { wind?: boolean };
  if (ud.wind) return;
  ud.wind = true;
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey?.bind(material), tall = Math.max(0.05, height);
  material.onBeforeCompile = (sh, renderer) => {
    prev?.call(material, sh, renderer);
    sh.uniforms.uWindTime = WIND.uTime; sh.uniforms.uSurge = SEA.uSurge;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uWindTime;\n${SURGE_GLSL}`).replace('#include <begin_vertex>', `#include <begin_vertex>
{
  mat4 seaM = modelMatrix${instanced ? ' * instanceMatrix' : ''};
  float seaS = max(length(seaM[1].xyz), 1e-4), seaTall = ${tall.toFixed(3)} * seaS;
  vec2 by = weSurge(seaM[3].xz, clamp(transformed.y / ${tall.toFixed(3)}, 0.0, 1.0), seaTall, uWindTime) * ${strength.toFixed(3)};
  transformed += vec3(dot(seaM[0].xz, by), 0.0, dot(seaM[2].xz, by)) / (seaS * seaS);
  transformed.y -= dot(by, by) / (seaTall * seaS * 2.0);
}`);
  };
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|surge${tall.toFixed(2)}${strength}${instanced}`;
  material.needsUpdate = true;
}

/** Lets heat bleach a coral's material: every colony at its own time (`own`, when the model stands alone). */
export function applyBleach(material: THREE.Material, instanced = false, own = 0.3) {
  const ud = material.userData as { bleaches?: boolean };
  if (ud.bleaches) return;
  ud.bleaches = true;
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey?.bind(material);
  material.onBeforeCompile = (sh, renderer) => {
    prev?.call(material, sh, renderer);
    sh.uniforms.uBleach = SEA.uBleach;
    if (instanced) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nflat varying float vColony;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvColony = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${instanced ? 'flat varying float vColony;\n' : ''}${BLEACH_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nif (uBleach > 0.0) diffuseColor.rgb = weBleached(diffuseColor.rgb, ${instanced ? 'vColony' : own.toFixed(3)});`);
  };
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|bleach${instanced ? 'i' : own.toFixed(3)}`;
  material.needsUpdate = true;
}
