import * as THREE from 'three';

/**
 * What has been drawn behind the things one can see through, so that mist and spray melt into whatever they touch. It is
 * known only while a Stage puts the picture together (`uSoft` 1); anywhere else they end where they end.
 */
export const BEHIND = {
  uSceneZ: { value: null as THREE.Texture | null },
  /** the near and far planes of the camera, and the size of the picture (px) */
  uRange: { value: new THREE.Vector4(0.1, 1000, 1, 1) },
  uSoft: { value: 0 },
};
/** `look` is called before such a thing is drawn: it sees to it that there is a copy of the picture so far */
export const behind = { look: () => {} };
export const BEHIND_GLSL = /* glsl */ `
uniform highp sampler2D uSceneZ; uniform vec4 uRange; uniform float uSoft;
/** how far (m) behind a point at depth z the next solid thing is */
float behind(float z) {
  if (uSoft < 0.5) return 1e3;
  float d = texture2D(uSceneZ, gl_FragCoord.xy / uRange.zw).r;
  return uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x)) - z;
}
`;
