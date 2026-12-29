import * as THREE from 'three';
import { pick, W } from './field.ts';
import { target } from './gpu.ts';

/**
 * The net of light on the bed: a fine mesh is bent by the waves the way the sunlight is, and laid down again at three
 * depths (one in each colour channel). Where it bunches up, the light is as much brighter as the mesh is smaller there,
 * so the lines sharpen and blur with depth as they do on a real bed.
 */
const DEPTHS = [0.45, 2, 7.5];

export class Caustics {
  private renderer: THREE.WebGLRenderer;
  private rt: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private masks = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  private black = new THREE.Color(0);

  constructor(renderer: THREE.WebGLRenderer, res: number, grid: number) {
    this.renderer = renderer;
    this.rt = target(res, res, { mips: true, repeat: true, anisotropy: 8 });
    // (the mesh is wider than the picture: light also comes in from beyond its edge)
    const g = new THREE.BufferGeometry(), n = grid + 1, pos = new Float32Array(n * n * 3), idx = new Uint32Array(grid * grid * 6);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) { pos[k] = (i / grid) * 1.36 - 0.18; pos[k + 1] = (j / grid) * 1.36 - 0.18; }
    for (let j = 0, k = 0; j < grid; j++) for (let i = 0; i < grid; i++, k += 6) { const a = j * n + i; idx.set([a, a + 1, a + n, a + 1, a + n + 1, a + n], k); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
      uniforms: { ...pick('uDeriv', 'uLen', 'uCascade'), uDepth: { value: 1 }, uMask: { value: this.masks[0] }, uPx: { value: 1 / res }, uLod: { value: Math.log2((1.36 / grid) * 256) } },
      vertexShader: /* glsl */ `uniform sampler2DArray uDeriv; uniform vec3 uLen, uCascade; uniform float uDepth, uLod; varying vec2 vOld;
        void main() {
          vec2 uv = position.xy, p = uv * uLen.y; float l1 = max(uLod, 0.);
          vec2 s = textureLod(uDeriv, vec3(uv, 1.), l1).xy * uCascade.y + textureLod(uDeriv, vec3(p / uLen.z, 2.), l1 + 1.4).xy * uCascade.z;
          s /= sqrt(1. + dot(s, s)); vec2 q = p - s * uDepth * .27; vOld = uv; gl_Position = vec4(q / uLen.y * 2. - 1., 0., 1.);
        }`,
      fragmentShader: /* glsl */ `uniform vec3 uMask; uniform float uPx; varying vec2 vOld;
        void main() { vec2 a = dFdx(vOld), b = dFdy(vOld); float i = abs(a.x * b.y - a.y * b.x) / (uPx * uPx); gl_FragColor = vec4(uMask * min(i, 14.), 1.); }`,
    }));
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.scene.matrixWorldAutoUpdate = false;
    W.uCaustic.value = this.rt.texture;
  }

  update() {
    const r = this.renderer, u = this.mesh.material.uniforms, picture = this.rt.texture as THREE.Texture & { mipmapsAutoUpdate?: boolean };
    W.uCausticL.value = W.uLen.value.y;
    r.setRenderTarget(this.rt);
    r.setClearColor(this.black, 1);
    r.clear(true, false, false);
    for (let i = 0; i < 3; i++) {
      u.uDepth.value = DEPTHS[i];
      u.uMask.value = this.masks[i];
      this.mesh.material.uniformsNeedUpdate = true;
      picture.mipmapsAutoUpdate = i === 2;
      r.render(this.scene, this.cam);
    }
  }

  dispose() { this.rt.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
