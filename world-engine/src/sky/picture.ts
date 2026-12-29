import * as THREE from 'three';
import { SKY_MAP, W } from '../water/field.ts';
import { target } from '../water/gpu.ts';
import { SKY_FRAG, type SkyDome } from './Sky.ts';

/**
 * A small picture of the whole sky, laid out by direction, with its softer copies: what water and wet things mirror when
 * nothing nearer is in the way. It is drawn from the dome's own shader, so it always shows the sky that is overhead.
 */
export class SkyPicture {
  readonly rt = target(256, 128, { mips: true });
  private scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private material: THREE.ShaderMaterial;
  private age = 99;

  constructor(dome: SkyDome) {
    // (the sun and the moon are left out: whatever mirrors the sky adds its own glint)
    this.material = new THREE.ShaderMaterial({
      uniforms: dome.uniforms, depthTest: false, depthWrite: false, defines: { PICTURE: 1 },
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: SKY_FRAG.replace('varying vec3 vDir;', `varying vec2 vAt;${SKY_MAP}`).replace('normalize(vDir)', 'skyDir(vAt)'),
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new THREE.Mesh(g, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.rt.texture.wrapS = THREE.RepeatWrapping;
    W.uSky.value = this.rt.texture;
  }

  /** the sky changes slowly: every tenth call draws it again (`now`: this one does) */
  update(renderer: THREE.WebGLRenderer, now = false) {
    if (!now && ++this.age < 10) return;
    this.age = 0;
    renderer.setRenderTarget(this.rt);
    renderer.render(this.scene, this.cam);
  }

  dispose() { this.rt.dispose(); this.material.dispose(); }
}
