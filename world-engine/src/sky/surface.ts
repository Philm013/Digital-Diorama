import * as THREE from 'three';
import { AIR_GLSL, useAir } from '../core/air.ts';
import { UNFILM } from '../core/film.ts';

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
${kind === 'ground' ? '' : `// how it really lies: a leaf is lit as the crown it is part of
vec3 weFlat = normalize(cross(dFdx(vWe), dFdy(vWe)) + 1e-12);`}
${kind === 'blades' ? '' : /* glsl */ `if (weInWaters(vWe.xz)) {
  // whatever stands at the water's edge, or was just washed over, is dark and shines (deeper down the water's own colour takes over)
  vec4 weW = weWaterAt(vWe.xz); float weUp = vWe.y - (weWaterY < 1e3 ? weWaterY : weW.r);
  if (weUp > -1.1 && weUp < 0.6) {
    float weSoak = smoothstep(0.3 * (0.35 + texture2D(weNoise, vWe.xz * 0.31).r), 0.02, weUp) * smoothstep(-1.1, -0.1, weUp);
    weSoak = weBody > 1.5 ? max(weSoak * step(0.01, weW.g), weW.a * smoothstep(0.5, 0.05, weUp)) : weSoak * smoothstep(-0.7, -0.1, weW.g);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.52, 0.56) + diffuseColor.rgb * 0.25, weSoak);
    ${rough ? 'roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.24), weSoak * 0.82 * step(0.0, weUp));' : ''}
  }
}`}
if (weSnow > 0.0 || weWet > 0.0 || weShade > 0.0) {
  #ifdef WE_FACE
  // (the way it really faces, where its normal is bent for the light, and how much of the snow stays on it)
  vec3 weN = WE_FACE;
  #else
  vec3 weN = inverseTransformDirection(normal, viewMatrix);
  #define WE_HOLD 1.0
  #endif
  vec4 weA = texture2D(weNoise, vWe.xz * 0.11 + 0.31), weB = texture2D(weNoise, vWe.xz * 0.021);
  // whatever lies under something else stays dry, and clear of snow
  float weOpen = smoothstep(-0.6, -0.22, vWe.y - weTopAt(vWe.xz + weN.xz * (1.0 - max(weN.y, 0.0)) * 0.6)) * smoothstep(-0.02, 0.04, vWe.y - weLevelAt(vWe.xz));
  float weGrain = weA.g * 0.6 + weB.r * 0.4;
  diffuseColor.rgb *= 1.0 - 0.36 * weShade * smoothstep(0.5, 0.68, texture2D(weNoise, (vWe.xz - weDrift) * 0.006).g);
  weWetHere = weWet * weOpen${kind === 'blades' ? ' * 0.5' : ''};
  ${kind === 'ground' ? 'wePuddle = weWetHere * smoothstep(0.975, 0.998, weN.y) * smoothstep(0.6, 0.72, weGrain);' : kind === 'solid' ? 'wePuddle = weWetHere * smoothstep(0.985, 0.999, weN.y) * smoothstep(0.93, 0.98, abs(weFlat.y)) * smoothstep(0.62, 0.72, weGrain);' : ''}
  diffuseColor.rgb *= mix(1.0, 0.6, weWetHere * (0.65 + 0.35 * weGrain));
  diffuseColor.rgb *= mix(1.0, 0.72, wePuddle);
  ${rough ? 'roughnessFactor = mix(mix(roughnessFactor, min(roughnessFactor, 0.55), weWetHere), 0.12, wePuddle);' : ''}
  ${/* glsl */ `float weLie = weSnow * weOpen${kind === 'blades' ? ' * 0.42' : ''};
  float weCover = smoothstep(1.12 - weLie * 0.82, 1.3 - weLie * 0.82, weN.y * 0.86 + weGrain * 0.32) * step(0.02, weLie) * WE_HOLD;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.97), weCover);
  wePuddle *= 1.0 - weCover; weWetHere *= 1.0 - weCover;
  ${rough ? 'roughnessFactor = mix(roughnessFactor, 0.85, weCover);' : ''}`}
}`;

/** the sky and the ground, mirrored in what shines */
const mirror = (settles: boolean) => /* glsl */ `#if defined(RE_IndirectSpecular) && !defined(USE_ENVMAP)
if (weMirror > 0.0) {
  float weShine = weMirror * mix(smoothstep(0.62, 0.3, material.roughness), 1.0, metalnessFactor)${settles ? ' * (1.0 - max(weWetHere, wePuddle) * (1.0 - metalnessFactor))' : ''};
  if (weShine > 0.0) radiance += weSeen(vWe, inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix), material.roughness) * weShine;
  #ifdef USE_CLEARCOAT
  clearcoatRadiance += weSeen(vWe, inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix), material.clearcoatRoughness) * weMirror;
  #endif
}
#endif
`;

/** in a body of water: the sun as it gets down to a thing, bent, dimmed and gathered by the waves, the light of the sky from all round, and, just over the water, the light that it throws back up */
const SUNK = /* glsl */ `#include <lights_fragment_end>
if (weBody > 0.5 && weInWaters(vWe.xz)) {
  vec4 weW = weWaterAt(vWe.xz); float weDeep = (weWaterY < 1e3 ? weWaterY : weW.r) - vWe.y, weOverIt = weDeep * weFilter;
  if (weDeep > 0.0) {
    vec3 weK = weAbsorb + weScatter * 0.55, weBeam = exp(-weK * weOverIt / sqrt(1.0 - (1.0 - weSunDir.y * weSunDir.y) * 0.5625)) * mix(vec3(1.0), weLightNet(vWe, weDeep), weSunVis) * 0.95, weSoft = exp(-weK * weOverIt * 1.22);
    if (weBody > 1.5) { weBeam *= mix(1.0, 0.35, weW.b); weSoft *= mix(1.0, 0.55, weW.b); }
    reflectedLight.directDiffuse *= weBeam; reflectedLight.indirectDiffuse *= weSoft;
    // (under water light also comes from every side, so what faces away from the sun is never black)
    reflectedLight.indirectDiffuse += diffuseColor.rgb * weSunCol * (max(weSunDir.y, 0.0) * 0.14 * weSunVis) * exp(-weK * weOverIt);
    reflectedLight.directSpecular *= weBeam * 0.12; reflectedLight.indirectSpecular *= weSoft * 0.12;
  } else if (weDeep > -7.0 && weW.g > 0.05) {
    float weDown = clamp(0.35 - inverseTransformDirection(normal, viewMatrix).y, 0.0, 1.0);
    if (weDown > 0.0) reflectedLight.indirectDiffuse += diffuseColor.rgb * weSunCol * (weDown * exp(weDeep * 0.38) * max(texture2D(weCaus, (vWe.xz + vWe.y * 0.7) / weCausL * 1.7, 1.5).b - 0.55, 0.0) * weSunVis * weCausGain * 0.45);
  }
}`;

/** wet sheen, then the water over it, then the mist in front of it */
const veil = (settles: Surface | null, sunk: boolean, plain: boolean) => /* glsl */ `
${settles ? /* glsl */ `if (weWetHere > 0.0) {
  vec3 weN2 = inverseTransformDirection(normal, viewMatrix), weV = normalize(vWe - cameraPosition);
  float weF = pow(1.0 - clamp(${settles === 'ground' ? 'dot(weN2, -weV)' : 'max(dot(weN2, -weV), abs(dot(weFlat, weV)))'}, 0.0, 1.0), 4.0);
  outgoingLight += weSkyIn(reflect(weV, weN2)) * (weWetHere * weF * 0.12 + wePuddle * (0.05 + weF * 0.4));
}` : ''}
{
  float weDeep = weWaterY < -1e3 ? -1.0 : weLevelAt(vWe.xz) - vWe.y;
  ${sunk ? '' : 'if (weBody > 0.5 && weDeep > 0.0) outgoingLight *= exp(-(weAbsorb + weScatter * 0.55) * weDeep * weFilter * 1.2);'}
  if (weBody < 0.5 && weDeep > 0.0) {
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
${plain ? 'outgoingLight = weUnfilm(outgoingLight);\n' : ''}outgoingLight = weMisted(outgoingLight, vWe);
#include <opaque_fragment>`;

/** the land goes to the very edge of the box, which the water's own ends a little short of: its rim counts as in there (else a line of snow lies along it under water) */
const RIM = '#define WE_RIM 0.3\n';

type Patched = Pick<THREE.Material, 'onBeforeCompile' | 'customProgramCacheKey'>;
type Patch = THREE.Material['onBeforeCompile'] & { weather?: true; before?: Patched };
/** whether the weather was let at a material (told by the patch itself: a copy made by three's clone has neither the patch nor the mark) */
export const isWeathered = (material: THREE.Material) => !!(material.onBeforeCompile as Patch).weather;
/** what was let at a material's shader before the weather was: for a copy that gets the weather in its own way */
export const beforeWeather = (material: THREE.Material): Patched => (material.onBeforeCompile as Patch).before ?? material;

/**
 * Lets the weather at a material: snow, rain, cloud shadows, the water it stands in and the mist around it. A patch the
 * material already carries stays (it runs first), so this comes last. Safe to call again.
 */
export function weathered(material: THREE.Material, kind: Surface = 'solid') {
  const m = material as THREE.MeshStandardMaterial & { isMeshStandardMaterial?: boolean; isMeshLambertMaterial?: boolean; isMeshPhongMaterial?: boolean; isMeshBasicMaterial?: boolean; isMeshToonMaterial?: boolean };
  if (isWeathered(material)) return;
  const lit = m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial;
  if (!lit && !m.isMeshBasicMaterial) return;
  if (kind === 'solid' && material.transparent && material.opacity < 0.95) kind = 'glass';
  const settles = !!lit && kind !== 'skin' && kind !== 'glass';
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey?.bind(material);
  const patch: Patch = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    if (!shader.vertexShader.includes('#include <project_vertex>') || !shader.fragmentShader.includes('#include <opaque_fragment>')) return;
    useAir(shader.uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWe;').replace('#include <project_vertex>', POSITION);
    let fs = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWe;\n' + (kind === 'ground' ? RIM : '') + AIR_GLSL + (material.toneMapped ? '' : UNFILM));
    const land = settles && fs.includes('#include <normal_fragment_maps>'), sunk = !!lit && fs.includes('#include <lights_fragment_end>');
    if (land) fs = fs.replace('#include <normal_fragment_maps>', settle(kind, !!m.isMeshStandardMaterial));
    if (sunk) fs = fs.replace('#include <lights_fragment_end>', (m.isMeshStandardMaterial && kind !== 'ground' && kind !== 'blades' ? mirror(land) : '') + SUNK);
    shader.fragmentShader = fs.replace('#include <opaque_fragment>', veil(land ? kind : null, sunk, !material.toneMapped));
  };
  patch.weather = true; patch.before = { onBeforeCompile: prev, customProgramCacheKey: material.customProgramCacheKey };
  material.onBeforeCompile = patch;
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
