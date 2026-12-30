import * as THREE from 'three';

/** Work done on the graphics card: a shader run over a whole picture, and the pictures it writes to. */

const triangle = new THREE.BufferGeometry();
triangle.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const passCamera = new THREE.Camera();

const HEAD = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
`;

export type Uniforms = Record<string, THREE.IUniform>;
export interface PassOptions { outputs?: number; defines?: Record<string, string | number>; blending?: THREE.Blending }

/** A fragment shader (GLSL 3; it writes `o0`, `o1`, … and reads its place in the picture from `vUv`). */
export class Pass {
  readonly material: THREE.RawShaderMaterial;
  private readonly scene = new THREE.Scene();

  constructor(fragment: string, readonly uniforms: Uniforms, o: PassOptions = {}) {
    let outs = '';
    for (let i = 0; i < (o.outputs ?? 1); i++) outs += `layout(location=${i}) out vec4 o${i};\n`;
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms, defines: o.defines ?? {}, depthTest: false, depthWrite: false, blending: o.blending ?? THREE.NoBlending,
      vertexShader: `${HEAD}in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `${HEAD}${outs}in vec2 vUv;\n${fragment}`,
    });
    const mesh = new THREE.Mesh(triangle, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.scene.matrixWorldAutoUpdate = false;
  }

  render(renderer: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null, layer = 0) {
    renderer.setRenderTarget(to, layer);
    renderer.render(this.scene, passCamera);
  }

  dispose() { this.material.dispose(); }
}

export interface TargetOptions { type?: THREE.TextureDataType; linear?: boolean; mips?: boolean; repeat?: boolean; count?: number; depth?: boolean; samples?: number; anisotropy?: number }

function options(o: TargetOptions) {
  const wrap: THREE.Wrapping = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  return {
    type: o.type ?? THREE.HalfFloatType, format: THREE.RGBAFormat as THREE.PixelFormat,
    minFilter: (o.mips ? THREE.LinearMipmapLinearFilter : o.linear === false ? THREE.NearestFilter : THREE.LinearFilter) as THREE.MinificationTextureFilter,
    magFilter: (o.linear === false ? THREE.NearestFilter : THREE.LinearFilter) as THREE.MagnificationTextureFilter,
    wrapS: wrap, wrapT: wrap, generateMipmaps: !!o.mips, depthBuffer: !!o.depth, stencilBuffer: false, count: o.count ?? 1, samples: o.samples ?? 0, anisotropy: o.anisotropy ?? 1,
  };
}
export const target = (w: number, h: number, o: TargetOptions = {}) => new THREE.WebGLRenderTarget(w, h, options(o));
export const arrayTarget = (w: number, h: number, layers: number, o: TargetOptions = {}) => new THREE.WebGLArrayRenderTarget(w, h, layers, options(o));

/** make the smaller copies of a picture only when `on` is set, so that writing it in parts makes them once */
export function autoMips(t: THREE.WebGLRenderTarget, on: boolean) {
  for (const tex of t.textures) (tex as THREE.Texture & { mipmapsAutoUpdate?: boolean }).mipmapsAutoUpdate = on;
}

/** what this graphics card can write to, and read smoothly from */
export interface GpuPowers { half: boolean; float: boolean; floatLinear: boolean; samples: number }
export function gpuPowers(renderer: THREE.WebGLRenderer): GpuPowers {
  const has = (n: string) => !!renderer.extensions.get(n), float = has('EXT_color_buffer_float');
  return { half: float || has('EXT_color_buffer_half_float'), float, floatLinear: float && has('OES_texture_float_linear'), samples: renderer.capabilities.maxSamples };
}

/** Runs passes between the frames of a host without disturbing how it draws. */
export function compute(renderer: THREE.WebGLRenderer, work: () => void) {
  const to = renderer.getRenderTarget(), layer = renderer.getActiveCubeFace(), clear = renderer.autoClear, xr = renderer.xr.enabled, shadows = renderer.shadowMap.autoUpdate;
  const colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  renderer.autoClear = false; renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false;
  try { work(); } finally {
    renderer.autoClear = clear; renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = shadows;
    renderer.setClearColor(colour, alpha);
    renderer.setRenderTarget(to, layer);
  }
}

const black = new THREE.Color(0);
export function clearTarget(renderer: THREE.WebGLRenderer, t: THREE.WebGLRenderTarget, alpha = 0) {
  renderer.setRenderTarget(t);
  renderer.setClearColor(black, alpha);
  renderer.clear(true, true, false);
}

/** a picture of one pixel, for samplers that have nothing to show yet */
export function pixel(r: number, g: number, b: number, a: number) {
  const t = new THREE.DataTexture(new Float32Array([r, g, b, a]), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}
/** the same with three layers, for the wave field's stacks of pictures */
export function layers(v: [number, number, number, number]) {
  const t = new THREE.DataArrayTexture(new Float32Array([...v, ...v, ...v]), 1, 1, 3);
  t.format = THREE.RGBAFormat; t.type = THREE.FloatType;
  t.needsUpdate = true;
  return t;
}
