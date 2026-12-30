import * as THREE from 'three';

/**
 * Renders meshes from straight above, the highest surface of each spot packed into an RGBA8 target (which every WebGL
 * device can draw to and read from). The real objects stay where they are: stand-ins that share their geometry are drawn.
 */
const vert = /* glsl */ `
varying float vY;
#include <common>
#include <skinning_pars_vertex>
void main() {
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  vY = wp.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const frag = /* glsl */ `
uniform float uMin; uniform float uRange;
varying float vY;
void main() {
  float h = clamp((vY - uMin) / uRange, 0.0, 0.99999);
  vec3 enc = fract(h * vec3(1.0, 255.0, 65025.0));
  enc -= enc.yzz * vec3(1.0 / 255.0, 1.0 / 255.0, 0.0);
  gl_FragColor = vec4(enc, 1.0);
}`;

export interface TopArea { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; range: number }

const camera = new THREE.OrthographicCamera();
const clear = new THREE.Color();

/** the vertex shader of a picture from above: it hands the height of each point on as `vY` */
export const HEIGHT_VERT = vert;

/** a scene of stand-ins that share the meshes' geometry, drawn with one material */
export function standIns(meshes: THREE.Mesh[], mat: THREE.Material): THREE.Scene {
  const scene = new THREE.Scene();
  for (const m of meshes) {
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) continue;
    const many = m as THREE.InstancedMesh;
    const proxy = many.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, mat, 0) : new THREE.Mesh(m.geometry, mat);
    if (many.isInstancedMesh) { (proxy as THREE.InstancedMesh).instanceMatrix = many.instanceMatrix; (proxy as THREE.InstancedMesh).count = many.count; }
    proxy.matrixAutoUpdate = false;
    proxy.matrix.copy(m.matrixWorld);
    proxy.matrixWorld.copy(m.matrixWorld);
    proxy.frustumCulled = false;
    scene.add(proxy);
  }
  return scene;
}

/** draws the meshes' heights into a target: rows run from +Z at the bottom to −Z at the top */
export function renderHeights(renderer: THREE.WebGLRenderer, meshes: THREE.Mesh[], area: TopArea, target: THREE.WebGLRenderTarget) {
  const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { uMin: { value: area.minY }, uRange: { value: area.range } }, side: THREE.DoubleSide });
  const scene = standIns(meshes, mat);
  // looking straight down, with +X to the right and −Z up the picture
  camera.near = 0.1; camera.far = area.range + 10;
  camera.position.set(0, area.minY + area.range + 2, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, area.minY - 5, 0);
  camera.left = area.minX; camera.right = area.maxX; camera.top = -area.minZ; camera.bottom = -area.maxZ;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  const before = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.enabled, xr = renderer.xr.enabled;
  renderer.getClearColor(clear);
  renderer.shadowMap.enabled = false;
  renderer.xr.enabled = false;
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear(true, true, true);
  renderer.render(scene, camera);
  renderer.setRenderTarget(before);
  renderer.setClearColor(clear, alpha);
  renderer.shadowMap.enabled = shadows;
  renderer.xr.enabled = xr;
  mat.dispose();
}

export const heightTarget = (width: number, height = width) =>
  new THREE.WebGLRenderTarget(width, height, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
