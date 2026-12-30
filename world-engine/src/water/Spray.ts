import * as THREE from 'three';
import { AIR, AIR_GLSL } from '../core/air.ts';
import { BEHIND, BEHIND_GLSL, behind } from '../core/behind.ts';
import { airShader, OUT } from '../sky/Precipitation.ts';

const VERTEX = (bubble: boolean) => /* glsl */ `
attribute vec3 aGo; attribute vec3 aInfo; varying float vA, vZ; varying vec3 vP; ${AIR_GLSL} uniform vec4 uRange;
void main() {
  float t = weTime - aInfo.x, f = t / max(aInfo.y, 0.01);
  gl_PointSize = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vZ = 1.0; vP = position;
  if (f < 0.0 || f > 1.0) return;
  vP = ${bubble ? 'position + aGo * (1.0 - exp(-t * 3.0)) / 3.0 + vec3(sin(t * 7.0 + aInfo.z * 900.0) * 0.03, t * 0.42, cos(t * 6.0 + aInfo.z * 700.0) * 0.03)' : 'position + aGo * t * (1.0 - 0.1 * t) - vec3(0.0, 4.905 * t * t, 0.0)'};
  vec4 mv = viewMatrix * vec4(vP, 1.0);
  vZ = -mv.z; gl_Position = projectionMatrix * mv;
  float px = aInfo.z * ${bubble ? '1.0' : '(1.0 + f * 0.8)'} * uRange.w * projectionMatrix[1][1] * 0.5 / max(vZ, 0.05);
  vA = min(1.0, px * 0.7) * ${bubble ? 'smoothstep(1.0, 0.8, f) * step(vP.y, weLevelAt(vP.xz))' : '(1.0 - f * f)'};
  gl_PointSize = clamp(px, 1.2, 70.0);
}`;
const FRAGMENT = (bubble: boolean) => /* glsl */ `
varying float vA, vZ; varying vec3 vP; ${AIR_GLSL} ${BEHIND_GLSL}
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
  if (r > 1.0 || behind(vZ) < 0.0) discard;
  vec3 c = weAmb * 0.95 + weSunCol * 0.15 * weSunVis;
  ${bubble ? 'float rim = smoothstep(0.45, 0.95, r) * smoothstep(1.0, 0.92, r) + smoothstep(0.12, 0.0, length(q - vec2(-0.35, 0.4))); gl_FragColor = vec4(c * 0.8, vA * (rim * 0.8 + 0.06));' : 'gl_FragColor = vec4(weMisted(c, vP), vA * (1.0 - r) * 0.75);'}
  ${OUT}
}`;

/** drops that fly, or bubbles that rise: thrown out one by one, and moved on the graphics card */
class Pool {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private head = 0;
  private from: THREE.BufferAttribute; private go: THREE.BufferAttribute; private info: THREE.BufferAttribute;
  /** when the last of them is gone */
  private until = -1;
  constructor(private n: number, bubble: boolean) {
    const g = new THREE.BufferGeometry(), make = (fill: number) => { const a = new THREE.BufferAttribute(new Float32Array(n * 3).fill(fill), 3); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.from = make(0); this.go = make(0); this.info = make(-99);
    g.setAttribute('position', this.from); g.setAttribute('aGo', this.go); g.setAttribute('aInfo', this.info);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, bubble ? -1e4 : 1e4, 0), 1e5);
    this.points = new THREE.Points(g, airShader(VERTEX(bubble), FRAGMENT(bubble), { transparent: true, depthWrite: false }, { ...BEHIND }));
    this.points.name = bubble ? 'bubbles' : 'spray';
    this.points.frustumCulled = false;
    this.points.renderOrder = 12;
    this.points.visible = false;
    this.points.raycast = () => {};
    this.points.onBeforeRender = () => behind.look();
  }
  put(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number) {
    const i = this.head, now = AIR.weTime.value;
    this.head = (i + 1) % this.n;
    this.from.setXYZ(i, x, y, z); this.go.setXYZ(i, vx, vy, vz); this.info.setXYZ(i, now, life, size);
    for (const a of [this.from, this.go, this.info]) a.needsUpdate = true;
    this.until = Math.max(this.until > now + 60 ? 0 : this.until, now + life);
  }
  update() { this.points.visible = AIR.weTime.value < this.until; }
  dispose() { this.points.geometry.dispose(); this.points.material.dispose(); }
}

/** Drops of water in the air, and bubbles of air in the water. */
export class Spray {
  private drops = new Pool(1600, false);
  private air = new Pool(600, true);
  readonly parts = [this.drops.points, this.air.points];

  drop(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number) { this.drops.put(x, y, z, vx, vy, vz, life, size); }

  /** something falls into the water: a crown of drops flies out, and a jet goes up in the middle (`power` 0 … 1) */
  splash(x: number, y: number, z: number, power: number) {
    for (let i = 0, n = Math.round(14 + power * 46); i < n; i++) {
      const a = Math.random() * 6.283, jet = Math.random() < 0.3, h = (jet ? 0.25 : 1) * (0.5 + Math.random() * 0.9) * (0.5 + power * 1.1), v = (jet ? 2.2 : 1.35) * (0.5 + Math.random()) * (0.7 + power * 1.5), r = jet ? 0.02 : 0.05 + power * 0.1;
      this.drop(x + Math.cos(a) * r, y + 0.01, z + Math.sin(a) * r, Math.cos(a) * h, v, Math.sin(a) * h, (v / 4.9) * 1.05, 0.006 + Math.random() * 0.018 * (0.6 + power));
    }
  }
  /** `n` bubbles, `spread` metres round a point */
  bubbles(x: number, y: number, z: number, n: number, spread: number, v = 0.6) {
    const any = () => Math.random() - 0.5;
    for (let i = 0; i < n; i++) this.air.put(x + any() * spread, y + any() * spread, z + any() * spread, any() * v, (Math.random() - 0.7) * v, any() * v, 1.4 + Math.random() * 3, 0.004 + Math.random() ** 3 * 0.02);
  }
  update() { this.drops.update(); this.air.update(); }
  dispose() { this.drops.dispose(); this.air.dispose(); }
}
