import * as THREE from 'three';
import { AIR_GLSL } from '../core/air.ts';
import { BEHIND, BEHIND_GLSL, behind } from '../core/behind.ts';
import { rng } from '../core/util.ts';
import { airShader, OUT } from './Precipitation.ts';

/** one cloud of puffs: the vapour at the foot of a waterfall, mist on a lake, the smoke of a chimney */
export interface Cloud {
  /** where it comes from … */
  x: number; y: number; z: number;
  /** … how far round that point (m), or the points it rises from, one after the other */
  area?: [number, number, number]; from?: [number, number, number][];
  /** how many puffs, how large (m), and how thick */
  n: number; size: number; alpha: number;
  /** how fast it rises (m/s), how much of the wind it takes, and how long a puff lasts (s) */
  rise: number; drift: number; life: number;
  /** 1 white … 0 black */
  shade?: number;
  /** it comes out thick and thins as it goes, like smoke */
  jet?: boolean;
}
/** clouds in one mesh */
const MOST = 24;

/** Soft puffs that drift, swell and fade: every cloud of a world is drawn in one go. */
export class Puffs {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private u = { uPower: { value: new Float32Array(MOST).fill(1) }, uDrift: { value: new THREE.Vector2() }, uIn: { value: new THREE.Vector4() }, ...BEHIND };
  /** (`under`: they hang in the water, not over it) */
  constructor(under = false) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    // (drawn before the surface of the water when it lies under it, and after it when it does not: see Stage.order)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, under ? -1e4 : 1e4, 0), 1e5);
    this.mesh = new THREE.Mesh(g, airShader(/* glsl */ `
      attribute vec4 aSeed, aAt, aArea, aGo; attribute vec2 aLook; uniform float uPower[${MOST}]; uniform vec2 uDrift;
      varying vec2 vQ; varying vec4 vLook; varying float vZ, vJet; varying vec3 vP, vW; ${AIR_GLSL}
      void main() {
        float life = aGo.z * (0.72 + 0.56 * aSeed.w), t = fract(weTime / life + aSeed.x), a = aSeed.y * 6.2832, jet = aLook.y;
        vec3 way = vec3(cos(a), 0.0, sin(a));
        vP = aAt.xyz + way * sqrt(aSeed.z) * aArea.xyz * vec3(1.0, 0.0, 1.0);
        vP.y += aSeed.x * aArea.y + aGo.x * life * mix(0.35 * t, (1.0 - exp(-0.83 * t)) / 0.83, jet);
        vP.xz += uDrift * aGo.y * life * t * mix(1.0, 0.35 + 0.65 * t, jet) + way.xz * t * aGo.x * mix(1.4, 0.45, jet);
        float size = aAt.w * mix((0.55 + 1.2 * t) * (0.7 + 0.6 * aSeed.w), (0.3 + 2.1 * t) * (0.8 + 0.4 * aSeed.w), jet), turn = a + weTime * 0.05 * (aSeed.x - 0.5);
        vec4 mv = viewMatrix * vec4(vP, 1.0);
        vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * position.xy * size;
        mv.xy += q;
        vW = vP + q.x * vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) + q.y * vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vZ = -mv.z; vQ = position.xy; vJet = jet;
        vLook = vec4(mix(sin(3.1416 * t), smoothstep(0.0, 0.05, t) * pow(1.0 - t, 1.4), jet) * aArea.w * uPower[int(aLook.x + 0.5)] * smoothstep(0.4, 0.8 + size, vZ), aSeed.x, aGo.w, size);
        gl_Position = vLook.x < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`, /* glsl */ `
      varying vec2 vQ; varying vec4 vLook; varying float vZ, vJet; varying vec3 vP, vW; uniform vec4 uIn; ${AIR_GLSL} ${BEHIND_GLSL}
      void main() {
        float r = dot(vQ, vQ), d = behind(vZ);
        if (r > 1.0 || d < 0.0) discard;
        float n = texture2D(weNoise, vQ * 0.16 + vLook.y * 3.0 + weTime * 0.004).r * 0.7 + texture2D(weNoise, vQ * 0.4 - vLook.y + weTime * 0.009).g * 0.5;
        float a = min(vLook.x, 1.0) * (1.0 - r) * smoothstep(0.25, mix(0.95, 0.6, vJet), n) * smoothstep(0.0, vLook.w, d);
        // it stays inside the walls of a diorama, and over the water (or in it)
        vec2 g = min(vW.xz - uIn.xy, uIn.zw - vW.xz); float up = vW.y - weLevelAt(vW.xz);
        a *= smoothstep(0.0, 0.5, min(g.x, g.y)) * ${under ? 'smoothstep(0.0, -0.3, up)' : 'smoothstep(-0.05, 0.3, up)'};
        vec3 c = (weAmb * 0.98 + weSunCol * 0.15 * weSunVis + vec3(0.6, 0.65, 0.9) * weFlash * 0.5) * vLook.z;
        gl_FragColor = vec4(weMisted(c, vP), a); ${OUT}
      }`, { transparent: true, depthWrite: false }, this.u));
    this.mesh.name = 'puffs';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
    this.mesh.visible = false;
    this.mesh.raycast = () => {};
    this.mesh.onBeforeRender = () => behind.look();
  }

  /** the clouds there are from now on (each at the strength it is given with `power`) */
  set(clouds: Cloud[]) {
    clouds = clouds.slice(0, MOST);
    const n = clouds.reduce((a, c) => a + c.n, 0), g = this.mesh.geometry, R = rng(clouds.length * 31 + n), put = (name: string, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); g.setAttribute(name, a); return a.array as Float32Array; };
    // (buffers of another length need a new geometry on the graphics card)
    g.dispose();
    const seed = put('aSeed', 4), at = put('aAt', 4), area = put('aArea', 4), go = put('aGo', 4), look = put('aLook', 2);
    let k = 0;
    clouds.forEach((c, i) => {
      const [rx, ry, rz] = c.area ?? [0, 0, 0];
      for (let j = 0; j < c.n; j++, k++) {
        const p = c.from?.length ? c.from[j % c.from.length] : [c.x, c.y, c.z];
        seed.set([R(), R(), R(), R()], k * 4);
        at.set([p[0], p[1], p[2], c.size], k * 4);
        area.set([rx, ry, rz, c.alpha], k * 4);
        go.set([c.rise, c.drift, c.life, c.shade ?? 1], k * 4);
        look.set([i, c.jet ? 1 : 0], k * 2);
      }
    });
    g.instanceCount = n;
    this.u.uPower.value.fill(0);
    this.mesh.visible = false;
  }
  /** how thick each of them is now (0 … 1) */
  power(i: number, k: number) { if (i < MOST) this.u.uPower.value[i] = k; }
  /** the wind that carries them (m/s along x and z), and the walls they stay inside of (x0, z0, x1, z1) */
  update(wx: number, wz: number, inside: THREE.Vector4) {
    this.u.uDrift.value.set(wx, wz);
    this.u.uIn.value.copy(inside);
    this.mesh.visible = this.mesh.geometry.instanceCount > 0 && this.u.uPower.value.some((v) => v > 0.02);
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
