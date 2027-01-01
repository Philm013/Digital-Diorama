import * as THREE from 'three';
import { AIR_GLSL, useAir, WEATHER_NOW } from '../core/air.ts';
import { clamp } from '../core/util.ts';
import { NO_WATER, type Terrain } from '../land/Terrain.ts';
import { rippleTexture } from './ripples.ts';

/**
 * The surface of a world's water. What lies under it is coloured by the depth of water above it (see surface.ts), so the
 * surface itself only mirrors the sky, glitters in the sun, foams where it breaks, and ripples: with the wind on a pond,
 * and along the current in a river.
 */

/** the swell: direction, wavelength (m) and share of the height of each wave; code and shader add the same six */
const SWELL: [number, number, number, number][] = [[0.95, 0.31, 23, 0.34], [0.22, 0.98, 14.5, 0.24], [-0.69, 0.72, 9.2, 0.13], [0.72, -0.69, 17, 0.16], [0.36, 0.93, 11, 0.08], [0.99, -0.1, 7.1, 0.05]];
const G = 9.81;
const swellTerm = (i: number) => { const [x, z, len] = SWELL[i], k = (Math.PI * 2) / len; return { x, z, k, w: Math.sqrt(G * k) }; };

export const WATER_VERT = /* glsl */ `
uniform float uSwell;
varying vec3 vP;
varying vec4 vMap;
#ifdef DEPTH_ATTR
attribute float aDepth;
#endif
${AIR_GLSL}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  #ifdef DEPTH_ATTR
  vMap = vec4(wp.y, aDepth, 0.0, 0.0);
  #else
  vMap = weWaterAt(wp.xz);
  #endif
  // small ripples always, and a swell that dies out in the shallows
  float lift = 0.012 * sin(wp.x * 0.9 + weTime * 1.3) + 0.009 * sin(wp.z * 1.3 - weTime * 1.1);
  if (uSwell > 0.01) {
    float deep = clamp(vMap.y / (0.4 + uSwell), 0.0, 1.0);
    ${SWELL.map((s, i) => { const t = swellTerm(i); return `lift += uSwell * deep * ${s[3].toFixed(3)} * sin(dot(wp.xz, vec2(${t.x.toFixed(4)}, ${t.z.toFixed(4)})) * ${t.k.toFixed(5)} - weTime * ${t.w.toFixed(5)});`; }).join('\n    ')}
  }
  wp.y += lift;
  vP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const WATER_FRAG = /* glsl */ `
uniform sampler2D uRipple;
uniform float uSwell, uFoam, uRough, uLap;
uniform vec2 uWindDir;
uniform vec3 fogColor;
uniform float fogNear, fogFar;
varying vec3 vP;
varying vec4 vMap;
${AIR_GLSL}
vec4 rip(vec2 p) { vec4 t = texture2D(uRipple, p); return vec4((t.rg * 2.0 - 1.0) * 1.4, t.b, t.a); }
void main() {
  #ifdef DEPTH_ATTR
  vec4 map = vMap;
  #else
  vec4 map = weWaterAt(vP.xz);
  #endif
  float depth = map.y;
  if (depth < -0.12) discard;
  vec2 p = vP.xz, flow = map.zw;
  float speed = length(flow), t = weTime;
  vec3 to = cameraPosition - vP;
  float far = length(to);
  vec3 V = to / far;
  // ripples: driven by the wind on still water, carried along by a current
  vec2 slope = vec2(0.0); float froth = 0.0, spread = 0.0;
  float still = 1.0 - smoothstep(0.05, 0.4, speed);
  if (still > 0.0) {
    vec4 a = rip(p * 0.29 - uWindDir * t * 0.055), b = rip(p.yx * 0.17 + 0.37 - uWindDir.yx * t * 0.035 + vec2(t * 0.011, 0.0)), c = rip(p * 0.71 + 0.61 - uWindDir * t * 0.11);
    slope += (a.xy * 0.5 + b.yx * 0.55 + c.xy * 0.32) * uRough * still; spread += 0.037 * uRough * uRough * still;
    froth += (a.w * 0.5 + c.w * 0.5) * still;
  }
  if (still < 1.0) {
    // two copies of the pattern, each carried along and faded out before it stretches, take turns; the larger ripples
    // lie at an angle to the small ones, and foam gathers in patches, so that no grid shows in a wide river (the patches
    // stand still: a flow that differs from place to place would tear them into streaks as time goes on)
    float ph = t * 0.55, p0 = fract(ph), p1 = fract(ph + 0.5), turn = abs(p0 * 2.0 - 1.0);
    mat2 askew = mat2(0.8, 0.6, -0.6, 0.8);
    vec2 q = askew * p, along = askew * flow;
    vec4 a = mix(rip(p * 0.42 - flow * p0 * 0.7), rip(p * 0.42 + 0.47 - flow * p1 * 0.7), turn);
    vec4 b = mix(rip(q * 0.13 - along * p0 * 0.24 + 0.2), rip(q * 0.13 + 0.71 - along * p1 * 0.24), turn);
    float rush = (1.0 - still) * (0.35 + 0.5 * clamp(speed, 0.0, 2.0)), patches = rip(q.yx * 0.031).b;
    slope += (a.xy * 0.75 + b.xy * askew * 0.6) * rush; spread += 0.052 * rush * rush;
    froth += (mix(a.w, b.w, 0.4) + 0.5 * (patches - 0.56)) * (1.0 - still);
  }
  if (uSwell > 0.01) {
    float deep = clamp(depth / (0.4 + uSwell), 0.0, 1.0);
    ${SWELL.map((s, i) => { const w = swellTerm(i); return `slope += vec2(${w.x.toFixed(4)}, ${w.z.toFixed(4)}) * (uSwell * deep * ${(s[3] * w.k).toFixed(5)} * cos(dot(p, vec2(${w.x.toFixed(4)}, ${w.z.toFixed(4)})) * ${w.k.toFixed(5)} - t * ${w.w.toFixed(5)}));`; }).join('\n    ')}
  }
  if (weRain > 0.0 && far < 60.0) {
    vec2 cell = floor(p * 1.6);
    for (int i = 0; i < 4; i++) {
      vec2 c = cell + vec2(float(i - (i / 2) * 2), float(i / 2));
      float h = weH21(c), age = fract(t / (0.9 + h * 0.8) + h * 7.0);
      vec2 d = p - (c + vec2(weH21(c + 3.1), weH21(c + 7.7))) / 1.6;
      float r = length(d);
      slope += d / (r + 1e-3) * sin((r - age * 0.6) * 40.0) * exp(-age * 3.0) * smoothstep(age * 0.6 + 0.05, age * 0.6 - 0.05, r) * 0.3 * weRain;
    }
  }
  // at a glancing angle the ripples hide each other, and what shows is the side that leans toward the eye; where a pixel
  // holds many of them, they add up to a duller mirror
  float over = length(V.xz), rms = sqrt(spread), lean = rms * over / max(V.y, 0.02), foot = length(fwidth(p));
  slope -= V.xz / max(over, 1e-3) * rms * lean / sqrt(1.0 + 0.64 * lean * lean);
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  float nv = max(dot(N, V), 0.03), lost = rms * foot / sqrt(foot * foot + 0.06);
  float mirror = 0.02 + 0.98 * pow(1.0 - nv, 5.0 * exp(-2.69 * lost)) / (1.0 + 22.7 * pow(lost, 1.5));
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 sky = weSkyIn(R);
  sky += weSunCol * pow(max(dot(R, weSunDir), 0.0), 10.0) * 0.25 * weSunVis;
  vec3 H = normalize(V + weSunDir);
  float gloss = mix(900.0, 90.0, smoothstep(4.0, 140.0, far)), glint = pow(max(dot(N, H), 0.0), gloss) * (gloss + 8.0) * 0.045 * weSunVis * step(0.0, weSunDir.y + 0.05);
  // foam: where water laps at its edge, breaks on a crest, or runs faster than its own waves (its Froude number is over
  // 1), as it does over a drop and in the shallows of a rapid; deep pools between them have a few streaks
  float lap = smoothstep(0.13, 0.0, depth + 0.045 * sin(t * 1.1 + froth * 7.0) - 0.02) * smoothstep(0.42, 0.8, froth);
  float wild = min(smoothstep(0.85, 1.5, speed / sqrt(9.8 * max(depth, 0.06))) + 0.3 * smoothstep(1.2, 3.0, speed), 1.0);
  float rapid = wild * smoothstep(0.64 - 0.24 * wild, 0.88, froth);
  float crest = smoothstep(0.35, 1.3, uSwell) * smoothstep(0.55, 0.9, froth) * smoothstep(0.1, 0.34, length(slope));
  float foam = clamp((lap * 0.6 * uLap + rapid * 0.85 + crest * 0.7) * uFoam, 0.0, 1.0);
  vec3 c = mix(sky, weAmb * vec3(0.9, 0.95, 0.96) + weSunCol * 0.12 * weSunVis, clamp(foam / (foam + mirror * 0.8 + 1e-3), 0.0, 1.0));
  float a = clamp(mirror * 0.96 + foam * 0.85, 0.0, 1.0);
  // the glitter is brighter than its share of the mirror: it lifts the surface's opacity with it
  float g = clamp(glint, 0.0, 6.0);
  c = (c * a + weSunCol * g) / max(a + g, 1e-3); c *= a + g < 1.0 ? 1.0 : a + g;
  a = clamp(a + g, 0.0, 1.0) * smoothstep(-0.12, 0.03, depth);
  c = weMisted(c, vP);
  #ifdef USE_FOG
  c = mix(c, fogColor, smoothstep(fogNear, fogFar, far));
  #endif
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Water {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  material: THREE.ShaderMaterial;
  /** open sea reaches the land's edge: waves come in from it */
  sea = false;
  private many = false;

  constructor(private terrain: Terrain) {
    this.material = waterMaterial();
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.mesh.name = 'water';
    this.mesh.renderOrder = 1;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.lay();
    this.sync();
  }

  /** the sheet of water: one plane over land with one water level, or a patch over every wet cell where there are several */
  private lay() {
    const t = this.terrain;
    this.mesh.geometry.dispose();
    this.many = !!t.levels;
    if (!t.levels) {
      // (inset slightly, so the surface never pokes through the walls of the box)
      const step = Math.max(1.2, Math.max(t.width, t.depth) / 180);
      this.mesh.geometry = new THREE.PlaneGeometry(t.width - 0.01, t.depth - 0.01, Math.max(8, Math.round(t.width / step)), Math.max(8, Math.round(t.depth / step))).rotateX(-Math.PI / 2);
      return;
    }
    const L = t.levels, { nx, nz, heights } = t, id = new Int32Array(nx * nz).fill(-1), pos: number[] = [], idx: number[] = [];
    const vertex = (k: number) => { if (id[k] < 0) { id[k] = pos.length / 3; pos.push(t.xOf(k % nx), L[k], t.zOf(Math.floor(k / nx))); } return id[k]; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const k = j * nx + i, q = [k, k + 1, k + nx, k + nx + 1];
      if (q.some((c) => L[c] <= NO_WATER) || !q.some((c) => heights[c] < L[c] + 0.05)) continue;
      const [a, b, c, d] = q.map(vertex);
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.mesh.geometry = g;
  }

  /** the land or its water changed (`settled`: the edit is over, so the sheet and the currents can be worked out again) */
  sync(settled = false) {
    const t = this.terrain, wl = t.waterLevel;
    if (settled) { t.readFlow(); t.updateWaterMap(); }
    if (settled && (this.many || !!t.levels)) this.lay();
    this.mesh.visible = t.wet;
    this.mesh.position.y = this.many ? 0 : wl ?? 0;
  }

  update() {
    const u = this.material.uniforms, w = WEATHER_NOW;
    (u.uWindDir.value as THREE.Vector2).set(Math.sin(w.heading), Math.cos(w.heading));
    // a breeze roughens water quickly, a gale only so much more; a small pond lies in the lee of its banks
    u.uRough.value = (0.28 + 0.72 * clamp(w.wind / 9, 0, 1.6)) * (this.sea ? 1 : 0.8);
    u.uSwell.value = this.sea ? w.swell : 0;
  }

  /** the height of the surface at a point and moment, for things that float on it */
  heightAt(x: number, z: number): number | null {
    const wl = this.terrain.levelAt(x, z);
    if (wl === null) return null;
    const t = WEATHER_NOW.time;
    let h = wl + 0.012 * Math.sin(x * 0.9 + t * 1.3) + 0.009 * Math.sin(z * 1.3 - t * 1.1);
    const swell = WEATHER_NOW.swell;
    if (this.sea && swell > 0.01) {
      const deep = clamp((wl - this.terrain.heightAt(x, z)) / (0.4 + swell), 0, 1);
      SWELL.forEach((s, i) => { const q = swellTerm(i); h += swell * deep * s[3] * Math.sin((x * q.x + z * q.z) * q.k - t * q.w); });
    }
    return h;
  }

  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}

/** the water's material; `defines.DEPTH_ATTR` makes it read each vertex's depth from an attribute instead of the map */
export function waterMaterial(defines: Record<string, unknown> = {}, uniforms?: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, transparent: true, depthWrite: false, fog: true, defines,
    uniforms: uniforms ?? useAir({
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uRipple: { value: rippleTexture() }, uSwell: { value: 0 }, uFoam: { value: 1 }, uLap: { value: 1 }, uRough: { value: 0.6 }, uWindDir: { value: new THREE.Vector2(1, 0) },
    }),
  });
}
