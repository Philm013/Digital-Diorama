import * as THREE from 'three';
import { AIR_GLSL, useAir } from '../core/air.ts';

/**
 * What a surface is, for the weather:
 *   solid   rock, wood, walls, leaves: snow settles on it, rain wets it
 *   ground  the land itself: puddles gather in it, snow lies on it
 *   blades  grass and flowers: a dusting of snow at most
 *   skin    animals: only the mist and the water around them
 *   glass   seen through: nothing settles on it
 */
export type Surface = 'solid' | 'ground' | 'blades' | 'skin' | 'glass';

const POSITION = /* glsl */ `#include <project_vertex>
{
  vec4 wePos = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
  wePos = batchingMatrix * wePos;
  #endif
  #ifdef USE_INSTANCING
  wePos = instanceMatrix * wePos;
  #endif
  vWe = (modelMatrix * wePos).xyz;
}`;

/** snow, rain and passing clouds, once the surface's own colour and normal are known */
const settle = (kind: Surface, rough: boolean) => /* glsl */ `#include <normal_fragment_maps>
float weWetHere = 0.0, wePuddle = 0.0;
if (weSnow > 0.0 || weWet > 0.0 || weShade > 0.0) {
  vec3 weN = inverseTransformDirection(normal, viewMatrix);
  vec4 weA = texture2D(weNoise, vWe.xz * 0.11 + 0.31), weB = texture2D(weNoise, vWe.xz * 0.021);
  // whatever lies under something else stays dry, and clear of snow
  float weOpen = smoothstep(-0.6, -0.22, vWe.y - weTopAt(vWe.xz + weN.xz * (1.0 - max(weN.y, 0.0)) * 0.6)) * smoothstep(-0.02, 0.04, vWe.y - weLevelAt(vWe.xz));
  float weGrain = weA.g * 0.6 + weB.r * 0.4;
  diffuseColor.rgb *= 1.0 - 0.36 * weShade * smoothstep(0.5, 0.68, texture2D(weNoise, (vWe.xz - weDrift) * 0.006).g);
  weWetHere = weWet * weOpen${kind === 'blades' ? ' * 0.5' : ''};
  ${kind === 'ground' ? 'wePuddle = weWetHere * smoothstep(0.975, 0.998, weN.y) * smoothstep(0.6, 0.72, weGrain);' : kind === 'solid' ? 'wePuddle = weWetHere * smoothstep(0.985, 0.999, weN.y) * smoothstep(0.62, 0.72, weGrain);' : ''}
  diffuseColor.rgb *= mix(1.0, 0.6, weWetHere * (0.65 + 0.35 * weGrain));
  diffuseColor.rgb *= mix(1.0, 0.72, wePuddle);
  ${rough ? 'roughnessFactor = mix(mix(roughnessFactor, min(roughnessFactor, 0.55), weWetHere), 0.12, wePuddle);' : ''}
  ${/* glsl */ `float weLie = weSnow * weOpen${kind === 'blades' ? ' * 0.42' : ''};
  float weCover = smoothstep(1.12 - weLie * 0.82, 1.3 - weLie * 0.82, weN.y * 0.86 + weGrain * 0.32) * step(0.02, weLie);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.97), weCover);
  wePuddle *= 1.0 - weCover; weWetHere *= 1.0 - weCover;
  ${rough ? 'roughnessFactor = mix(roughnessFactor, 0.85, weCover);' : ''}`}
}`;

/** wet sheen, then the water over it, then the mist in front of it */
const veil = (settles: boolean) => /* glsl */ `
${settles ? /* glsl */ `if (weWetHere > 0.0) {
  vec3 weN2 = inverseTransformDirection(normal, viewMatrix), weV = normalize(vWe - cameraPosition);
  float weF = pow(1.0 - max(dot(weN2, -weV), 0.0), 4.0);
  outgoingLight += weSkyIn(reflect(weV, weN2)) * (weWetHere * weF * 0.12 + wePuddle * (0.05 + weF * 0.4));
}` : ''}
{
  float weDeep = weWaterY < -1e3 ? -1.0 : weLevelAt(vWe.xz) - vWe.y;
  if (weDeep > 0.0) {
    // the light's way down through the water, and the way back up to the eye
    vec3 weTo = cameraPosition - vWe;
    float weFar = length(weTo);
    float weWay = weDeep * 0.6 + (cameraPosition.y > vWe.y + weDeep ? weDeep / max(weTo.y / weFar, 0.3) : weFar);
    vec2 weP = vWe.xz + weSunDir.xz * weDeep * 0.6;
    float weLine = 1.0 - abs(texture2D(weNoise, weP * 0.17 + weTime * 0.013).r - texture2D(weNoise, weP * 0.15 - weTime * 0.011 + 0.43).g);
    outgoingLight *= 1.0 + weCaustic * smoothstep(0.02, 0.35, weDeep) * exp(-weDeep * 0.55) * (pow(weLine, 16.0) * 1.5 - 0.22);
    vec3 wePass = exp(-weAbsorb * weWay);
    outgoingLight = outgoingLight * wePass + weScatter * (1.0 - wePass) * weAmb;
  }
}
outgoingLight = weMisted(outgoingLight, vWe);
#include <opaque_fragment>`;

/**
 * Lets the weather at a material: snow, rain, cloud shadows, the water it stands in and the mist around it. A patch the
 * material already carries stays (it runs first), so this comes last. Safe to call again.
 */
export function weathered(material: THREE.Material, kind: Surface = 'solid') {
  const m = material as THREE.MeshStandardMaterial & { isMeshStandardMaterial?: boolean; isMeshLambertMaterial?: boolean; isMeshPhongMaterial?: boolean; isMeshBasicMaterial?: boolean; isMeshToonMaterial?: boolean };
  if (material.userData.weathered) return;
  const lit = m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial;
  if (!lit && !m.isMeshBasicMaterial) return;
  material.userData.weathered = true;
  if (kind === 'solid' && material.transparent && material.opacity < 0.95) kind = 'glass';
  const settles = !!lit && kind !== 'skin' && kind !== 'glass';
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey?.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    if (!shader.vertexShader.includes('#include <project_vertex>') || !shader.fragmentShader.includes('#include <opaque_fragment>')) return;
    useAir(shader.uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWe;').replace('#include <project_vertex>', POSITION);
    let fs = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWe;\n' + AIR_GLSL);
    const land = settles && fs.includes('#include <normal_fragment_maps>');
    if (land) fs = fs.replace('#include <normal_fragment_maps>', settle(kind, !!m.isMeshStandardMaterial));
    shader.fragmentShader = fs.replace('#include <opaque_fragment>', veil(land));
  };
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|we-${kind}`;
  material.needsUpdate = true;
}

/** Lets the weather at everything in a model. */
export function weatherModel(root: THREE.Object3D, kind: Surface = 'solid') {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (mat) weathered(mat, kind);
  });
}
