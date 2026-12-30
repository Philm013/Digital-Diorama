import * as THREE from 'three';
import { AIR_GLSL } from '../core/air.ts';
import { BEHIND, BEHIND_GLSL, behind } from '../core/behind.ts';
import { rng } from '../core/util.ts';
import { airShader, OUT } from './Precipitation.ts';

/** what drifts by: pollen in the sun, fireflies in the dark, plankton in the water */
export type Drifting = 'pollen' | 'fireflies' | 'plankton';
const KIND: Record<Drifting, number> = { pollen: 1, fireflies: 2, plankton: 3 };

/** Small things adrift, in a box round the eye (or over the whole of a small land). */
export class Motes {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private u = { uKind: { value: 1 }, uMost: { value: 0 }, uFixed: { value: 0 }, uIn: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) }, uMid: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(20, 8, 20) }, uGo: { value: new THREE.Vector3() }, ...BEHIND };
  constructor(n: number) {
    const g = new THREE.BufferGeometry(), R = rng(4711), fill = (size: number) => new THREE.BufferAttribute(Float32Array.from({ length: n * size }, R), size);
    g.setAttribute('position', fill(3)); g.setAttribute('aSeed', fill(4)); g.setAttribute('aHome', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1e4, 0), 1e5);
    this.points = new THREE.Points(g, airShader(/* glsl */ `
      attribute vec4 aSeed; attribute vec3 aHome; uniform float uKind, uMost, uFixed; uniform vec3 uMid, uBox, uGo; uniform vec4 uIn; varying float vA, vZ, vWide; varying vec3 vC, vP; ${AIR_GLSL} uniform vec4 uRange;
      void main() {
        float wide = uKind > 2.5 ? 0.14 : uKind > 1.5 ? 0.7 : 0.2;
        vec3 sway = vec3(sin(weTime * (0.3 + aSeed.x) + aSeed.y * 40.0), sin(weTime * (0.2 + aSeed.z * 0.6) + aSeed.x * 40.0), cos(weTime * (0.25 + aSeed.y) + aSeed.z * 40.0)) * wide;
        vP = uFixed > 0.5 ? aHome + sway * vec3(1.0, 0.45, 1.0) : mod(position * uBox + uGo + sway - uMid, uBox) - uBox * 0.5 + uMid;
        vec4 mv = viewMatrix * vec4(vP, 1.0);
        float l = length(vP - cameraPosition), size, lv = weLevelAt(vP.xz);
        vZ = -mv.z;
        if (uKind > 2.5) { size = 0.0035 + 0.011 * pow(aSeed.x, 4.0); vA = smoothstep(5.5, 2.5, l) * smoothstep(0.12, 0.5, l) * 0.55 * step(vP.y, lv - 0.05); vC = vec3(0.75, 0.85, 0.9); }
        else if (uKind > 1.5) { size = 0.045; vA = pow(max(0.0, sin(weTime * (0.7 + aSeed.x * 0.9) + aSeed.y * 50.0)), 7.0) * weNight * step(lv + 0.15, vP.y); vC = vec3(0.9, 1.0, 0.25); }
        else { size = 0.005 + 0.006 * aSeed.x; vA = smoothstep(10.0, 5.0, l) * smoothstep(0.3, 1.2, l) * 0.6 * step(lv + 0.1, vP.y); vC = vec3(1.0, 0.95, 0.8); }
        float px = size * uRange.w * projectionMatrix[1][1] * 0.5 / max(vZ, 0.05);
        vA *= min(1.0, px * 0.8) * step(aSeed.w, uMost) * step(uIn.x, vP.x) * step(uIn.y, vP.z) * step(vP.x, uIn.z) * step(vP.z, uIn.w);
        // (a light far away is still a light: it covers a few pixels, and fades instead of shrinking)
        gl_PointSize = vWide = clamp(px * 2.0, uKind > 1.5 && uKind < 2.5 ? 3.6 : 1.4, 40.0);
        gl_Position = vA < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`, /* glsl */ `
      uniform float uKind; varying float vA, vZ, vWide; varying vec3 vC, vP; ${AIR_GLSL} ${BEHIND_GLSL}
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
        if (r > 1.0 || behind(vZ) < 0.0) discard;
        if (uKind > 1.5 && uKind < 2.5) { float core = exp(-r * mix(1.5, 9.0, smoothstep(4.0, 12.0, vWide))); gl_FragColor = vec4(vC * (0.75 + 0.7 * core), vA * (core + exp(-r * 2.5) * 0.2) * (1.0 - r)); }
        else {
          // (down in the water there is less light for them to catch)
          float deep = uKind > 2.5 ? max(weLevelAt(vP.xz) - vP.y, 0.0) : 0.0;
          gl_FragColor = vec4((weAmb * 0.9 + weSunCol * 0.2 * weSunVis) * vC * exp(-weAbsorb * deep * 1.2), vA * (1.0 - r) * (1.0 - r));
        }
        ${OUT}
      }`, { transparent: true, depthWrite: false }, this.u));
    this.points.name = 'motes';
    this.points.frustumCulled = false;
    this.points.renderOrder = 11;
    this.points.visible = false;
    this.points.raycast = () => {};
    this.points.onBeforeRender = () => behind.look();
  }
  /** the places they keep to when they are drawn as `fixed` */
  fix(places: [number, number, number][]) {
    const a = this.points.geometry.getAttribute('aHome') as THREE.BufferAttribute;
    this.homes = Math.min(places.length, a.count);
    for (let i = 0; i < this.homes; i++) a.setXYZ(i, ...places[i]);
    a.needsUpdate = true;
  }
  private homes = 0;
  /** `kind` of them at `most` (0..1) of their number: at their places, or in a box round a point, carried along by a wind or a current (m/s), and kept inside walls (x0, z0, x1, z1) */
  update(dt: number, kind: Drifting | null, most: number, mid: THREE.Vector3, box: THREE.Vector3, wx: number, wz: number, fixed = false, inside?: THREE.Vector4) {
    const u = this.u;
    if (inside) u.uIn.value.copy(inside); else u.uIn.value.set(-1e6, -1e6, 1e6, 1e6);
    this.points.visible = !!kind && most > 0.01;
    this.points.geometry.setDrawRange(0, fixed ? this.homes : Infinity);
    u.uFixed.value = fixed ? 1 : 0;
    if (!kind) return;
    u.uKind.value = KIND[kind]; u.uMost.value = most; u.uMid.value.copy(mid); u.uBox.value.copy(box);
    u.uGo.value.x = (u.uGo.value.x + wx * dt) % 1e3; u.uGo.value.z = (u.uGo.value.z + wz * dt) % 1e3; u.uGo.value.y = (u.uGo.value.y - (kind === 'plankton' ? 0.016 : -0.02) * dt) % 1e3;
  }
  dispose() { this.points.geometry.dispose(); this.points.material.dispose(); }
}
