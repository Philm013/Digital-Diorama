import * as THREE from 'three';
import { AIR_GLSL, useAir } from '../core/air.ts';
import { rng } from '../core/util.ts';

/** the end of every fragment shader here: tone mapping and output colours, as for any lit surface */
export const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** a shader material that reads the air */
export const airShader = (vertexShader: string, fragmentShader: string, extra: Partial<THREE.ShaderMaterialParameters> = {}, uniforms: Record<string, THREE.IUniform> = {}) =>
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, fog: false, ...extra, uniforms: useAir({ ...uniforms }) });

const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
/** the surface that stops what falls: a roof, a crown, the ground, or the water */
const LANDING = /* glsl */ `
float weLanding(vec2 p) { return max(weTopAt(p), weLevelAt(p)); }`;

/**
 * Rain, snow or hail: one quad per drop, moved on the graphics card and stopped by whatever stands below it. It falls in
 * a box that either is the diorama's own or travels with the camera (`round`: it thins out with distance there).
 */
export class Precipitation {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private fall = new THREE.Vector3();
  private u;
  constructor(private max: number, o: { width: number; length: number; alpha: number; flutter?: number; flake?: boolean; seed: number }) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const R = rng(o.seed), seeds = new Float32Array(max * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = R();
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    g.instanceCount = 0;
    this.u = {
      uFall: v3(), uVel: v3(0, -1, 0), uCentre: v3(), uBox: v3(40, 24, 40), uSize: { value: new THREE.Vector2(o.width, o.length) }, uAlpha: { value: o.alpha },
      uFlutter: { value: o.flutter ?? 0 }, uFlake: { value: o.flake ? 1 : 0 }, uRound: { value: 0 },
    };
    this.mesh = new THREE.Mesh(g, airShader(/* glsl */ `
      attribute vec4 seed; uniform vec3 uFall, uVel, uCentre, uBox; uniform vec2 uSize; uniform float uFlutter, uFlake, uRound;
      varying vec2 vU; varying float vA; varying vec3 vP; ${AIR_GLSL} ${LANDING}
      void main() {
        vec3 p = seed.xyz * uBox + uFall * (0.85 + 0.3 * seed.w);
        p += uFlutter * vec3(sin(weTime * 1.7 + seed.w * 40.0), 0.0, cos(weTime * 1.4 + seed.x * 40.0));
        p = mod(p - uCentre, uBox) - uBox * 0.5 + uCentre;
        vec3 ax = uFlake > 0.5 ? vec3(0.0, 1.0, 0.0) : normalize(uVel), to = cameraPosition - p;
        float l = length(to);
        vec3 right = normalize(cross(ax, to)), up = uFlake > 0.5 ? normalize(cross(to, right)) : -ax;
        // (never thinner than about a pixel, or distant rain breaks up into glitter)
        float w = max(uSize.x, l * 0.0011) * (0.7 + 0.6 * seed.w);
        vec3 q = p + right * position.x * w + up * (position.y - (uFlake > 0.5 ? 0.5 : 0.0)) * (uFlake > 0.5 ? w : uSize.y * (0.6 + 0.8 * seed.w));
        vA = step(weLanding(p.xz), p.y) * smoothstep(1.5, 5.0, l) * (uRound > 0.5 ? 1.0 - smoothstep(0.38, 0.49, length((p - uCentre).xz) / uBox.x) : 1.0);
        vU = position.xy; vP = q;
        gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(q, 1.0);
      }`, /* glsl */ `
      uniform float uAlpha, uFlake; varying vec2 vU; varying float vA; varying vec3 vP; ${AIR_GLSL}
      void main() {
        float a = uFlake > 0.5 ? smoothstep(0.5, 0.2, length(vec2(vU.x, vU.y - 0.5))) : (1.0 - abs(vU.x) * 1.7) * smoothstep(0.0, 0.25, vU.y) * smoothstep(1.0, 0.6, vU.y);
        vec3 c = mix(weAmb * vec3(0.8, 0.88, 0.95), weAmb, uFlake) + weSunCol * 0.12 * weSunVis + vec3(0.6, 0.65, 0.9) * weFlash * 0.6;
        gl_FragColor = vec4(weMisted(c, vP), a * uAlpha * vA); ${OUT}
      }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }, this.u));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.raycast = () => {};
  }
  update(dt: number, amount: number, vel: THREE.Vector3, centre: THREE.Vector3, box: THREE.Vector3, round: boolean) {
    this.mesh.geometry.instanceCount = Math.round(this.max * THREE.MathUtils.clamp(amount, 0, 1));
    this.mesh.visible = amount > 0.003;
    // (kept small: the seconds of a long session would cost the shader its precision)
    this.fall.addScaledVector(vel, dt);
    for (const k of ['x', 'y', 'z'] as const) if (Math.abs(this.fall[k]) > box[k] * 200) this.fall[k] %= box[k] * 100;
    const u = this.u;
    u.uFall.value.copy(this.fall); u.uVel.value.copy(vel); u.uCentre.value.copy(centre); u.uBox.value.copy(box); u.uRound.value = round ? 1 : 0;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** rings where drops land */
export class Splashes {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private u = { uCentre: v3(), uBox: v3(40, 24, 40) };
  constructor(private max: number) {
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); g.setIndex(quad.index);
    const R = rng(77), seeds = new Float32Array(max * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = R();
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 3));
    this.mesh = new THREE.Mesh(g, airShader(/* glsl */ `
      attribute vec3 seed; uniform vec3 uCentre, uBox; varying vec2 vU; varying float vT; varying vec3 vP; ${AIR_GLSL} ${LANDING}
      void main() {
        float c = weTime * 2.4 + seed.z * 7.0, id = floor(c);
        vT = fract(c);
        vec2 xz = uCentre.xz + (vec2(weH21(seed.xy * 91.0 + id * 0.37), weH21(seed.yx * 57.0 + id * 0.71)) - 0.5) * uBox.xz;
        float y = weLanding(xz);
        vU = uv - 0.5; vP = vec3(xz.x, y + 0.05, xz.y) + position * (0.08 + vT * 0.34);
        gl_Position = y < -1e3 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`, /* glsl */ `
      varying vec2 vU; varying float vT; varying vec3 vP; ${AIR_GLSL}
      void main() { float r = length(vU), a = smoothstep(0.5, 0.44, r) * smoothstep(0.3, 0.42, r) * (1.0 - vT); gl_FragColor = vec4(weMisted(weAmb * 0.95, vP), a * 0.5); ${OUT} }`,
      { transparent: true, depthWrite: false }, this.u));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    this.mesh.raycast = () => {};
  }
  update(amount: number, centre: THREE.Vector3, box: THREE.Vector3) {
    this.mesh.geometry.instanceCount = Math.round(this.max * THREE.MathUtils.clamp(amount, 0, 1));
    this.mesh.visible = amount > 0.01;
    this.u.uCentre.value.copy(centre); this.u.uBox.value.copy(box);
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
