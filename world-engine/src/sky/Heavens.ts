import * as THREE from 'three';
import { AIR_GLSL, WEATHER_NOW } from '../core/air.ts';
import { rng, smoothstep } from '../core/util.ts';
import type { Quality } from '../core/types.ts';
import { createAsset as cloudModel } from '../assets/models/sky/cloud.mjs';
import type { Conditions } from './conditions.ts';
import { OUT, airShader } from './Precipitation.ts';
import type { SkyState } from './Sky.ts';

/**
 * What stands in an open sky besides the sun and the stars: clouds that drift, gather and tower, bolts of lightning, the
 * rainbow, the northern lights and a waterspout. Sizes suit a small world; `scale` grows them with a large one.
 */

/** a smooth hash of a place, from the shared noise */
const VN = /* glsl */ `float vn(vec2 p) { return texture2D(weNoise, p * 0.031).r; }`;

interface Puff { mesh: number; index: number; kind: 'small' | 'layer' | 'tower'; x: number; y: number; z: number; size: number; at: number; turn: number; grown: number }
const SPAN = 960;

class Clouds {
  group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private puffs: Puff[] = [];
  private place = new THREE.Object3D();
  private u = { uLit: { value: new THREE.Color('#ffffff') }, uDark: { value: new THREE.Color('#8f9bab') }, uFlashAt: { value: new THREE.Vector3(0, 1e4, 0) }, uReach: { value: 620 } };

  constructor(quality: Quality) {
    const mat = airShader(/* glsl */ `
      attribute vec3 color; varying vec3 vN, vP; varying float vC;
      void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vC = color.r; gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */ `
      uniform vec3 uLit, uDark, uFlashAt; uniform float uReach; varying vec3 vN, vP; varying float vC; ${AIR_GLSL} ${VN}
      void main() {
        vec3 to = vP - cameraPosition; float l = length(to); vec3 V = to / l;
        vec3 n = normalize(normalize(vN) + (vec3(vn(vP.xy * 0.22), vn(vP.yz * 0.22), vn(vP.zx * 0.22)) - 0.5) * 0.75);
        float w = clamp(dot(n, weSunDir) * 0.55 + 0.45, 0.0, 1.0), up = n.y * 0.5 + 0.5;
        vec3 c = mix(uDark, uLit, smoothstep(0.12, 0.92, mix(up * 0.75 + 0.1, w * 0.72 + up * 0.28, weSunVis) * mix(0.75, 1.0, vC))) * (1.0 - 0.45 * weOvercast);
        c += weSunCol * pow(1.0 - abs(dot(n, V)), 2.5) * pow(max(dot(V, weSunDir), 0.0), 5.0) * 1.1 * weSunVis;
        c += vec3(0.7, 0.75, 1.0) * weFlash * (0.12 + 2.2 * exp(-distance(vP, uFlashAt) / 70.0));
        c = mix(c, mix(weHorizon, weOver, weOvercast * 0.7), 1.0 - exp(-(weMist * l * 0.3 + pow(l / uReach, 3.0))));
        gl_FragColor = vec4(c, 1.0); ${OUT}
      }`, {}, this.u);
    const q = quality === 'high' ? 1 : 0.6, fine = quality === 'high' ? 3 : 2;
    const kinds: [string, Puff['kind'], number, number, number, number][] = [
      ['cumulus', 'small', 30, 14, 7, 20], ['cumulus', 'small', 34, 17, 23, 20], ['cumulus', 'small', 26, 12, 41, 20],
      ['stratus', 'layer', 70, 13, 5, 14], ['stratus', 'layer', 80, 15, 19, 14], ['cumulonimbus', 'tower', 74, 30, 11, 7],
    ];
    const R = rng(91);
    kinds.forEach(([model, kind, width, puffs, seed, most], m) => {
      const n = kind === 'tower' ? most : Math.round(most * q);
      const src = cloudModel({ kind: model, width, puffs, seed, detail: kind === 'tower' ? 2 : fine, mergeForProduction: true }).children[0] as THREE.Mesh;
      const im = new THREE.InstancedMesh(src.geometry, mat, n);
      im.frustumCulled = false;
      im.raycast = () => {};
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.meshes.push(im);
      this.group.add(im);
      for (let i = 0; i < n; i++) this.puffs.push({
        mesh: m, index: i, kind, x: (R() - 0.5) * SPAN, z: (R() - 0.5) * SPAN, y: kind === 'layer' ? 92 + R() * 22 : kind === 'tower' ? 60 : 66 + R() * 26, size: 0.8 + R() * 0.95,
        // each cloud has the cover at which it appears, so a sky fills and clears one cloud at a time
        at: kind === 'small' ? 0.04 + (i / n) * 0.58 : kind === 'layer' ? 0.5 + (i / n) * 0.4 : 0.42 + (i / n) * 0.4, turn: R() * 6.28, grown: 0,
      });
    });
  }

  update(dt: number, now: Conditions, sky: SkyState, eye: THREE.Vector3, scale: number, storm: THREE.Vector2, flashAt: THREE.Vector3, snap: boolean) {
    const day = 1 - sky.night, u = this.u, half = SPAN / 2, o = this.place;
    u.uLit.value.set('#ffffff').lerp(sky.sunColor, 0.18 + 0.7 * sky.dusk).multiplyScalar(0.1 + 0.95 * day).lerp(u.uDark.value, now.overcast * 0.35);
    u.uDark.value.copy(sky.horizon).lerp(sky.top, 0.35).lerp(GREY, 0.35 + 0.45 * now.overcast).multiplyScalar((0.16 + 0.84 * day) * (1 - 0.42 * now.deep * now.overcast));
    u.uFlashAt.value.copy(flashAt);
    u.uReach.value = 620 * scale;
    // the sky is kept above the eye, however high a camera climbs over a small world
    const lift = Math.max(0, eye.y / scale - 34), vx = (Math.sin(now.heading) * now.wind * 1.4) / scale, vz = (Math.cos(now.heading) * now.wind * 1.4) / scale;
    this.group.scale.setScalar(scale);
    for (const p of this.puffs) {
      if (p.kind === 'tower') {
        // towers stand along the storm's side of the horizon
        const a = (p.index / 7 - 0.5) * 2.1, r = 330 + (p.index % 3) * 45, c = Math.cos(a), s = Math.sin(a);
        p.x = eye.x / scale + (storm.x * c - storm.y * s) * r; p.z = eye.z / scale + (storm.x * s + storm.y * c) * r;
      } else {
        const slow = p.kind === 'layer' ? 0.7 : 1;
        p.x += vx * dt * slow; p.z += vz * dt * slow;
        p.x -= SPAN * Math.round((p.x - eye.x / scale) / SPAN); p.z -= SPAN * Math.round((p.z - eye.z / scale) / SPAN);
      }
      const want = smoothstep(p.at, p.at + 0.16, p.kind === 'tower' ? now.deep : now.cloud);
      p.grown = snap ? want : p.grown + (want - p.grown) * Math.min(1, dt * 2.2);
      const edge = p.kind === 'tower' ? 1 : smoothstep(0, 70, half - Math.max(Math.abs(p.x - eye.x / scale), Math.abs(p.z - eye.z / scale)));
      const s = Math.max(1e-4, p.size * p.grown * edge * (1 + now.cloud * 0.35));
      o.position.set(p.x, p.y + lift, p.z); o.rotation.y = p.turn; o.scale.set(s, s * (p.kind === 'small' ? 0.9 + now.deep * 0.7 : 1), s); o.updateMatrix();
      this.meshes[p.mesh].setMatrixAt(p.index, o.matrix);
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); m.dispose(); } (this.meshes[0]?.material as THREE.Material | undefined)?.dispose(); }
}
const GREY = new THREE.Color('#8d97a3');

/** Lightning: the flash everything sees, and a bolt where the sky is open. */
export class Lightning {
  group = new THREE.Group();
  /** how bright the flash is now (0..1) */
  flash = 0;
  /** where the last bolt left the clouds */
  at = new THREE.Vector3(0, 1e4, 0);
  /** gentle flashes, for people who ask for less motion */
  calm = false;
  onStrike?: (distance: number) => void;
  private bolt: THREE.Mesh | null = null;
  private age = 9;
  private next = 1.2;
  private mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.1, 4), transparent: true, side: THREE.DoubleSide, depthWrite: false });

  update(dt: number, rate: number, eye: THREE.Vector3, open: boolean, scale: number, storm: THREE.Vector2, ground: number) {
    this.age += dt;
    this.next -= dt * (rate > 0.05 ? 0.35 + rate * 1.4 : 0);
    if (rate > 0.05 && this.next <= 0) { this.next = 2.4 + Math.random() * 6; this.strike(eye, open, scale, storm, ground); }
    // a strike flickers: the leader, a gap, the return stroke, then it fades
    const t = this.age, k = t < 0.09 ? 1 : t < 0.15 ? 0.25 : t < 0.26 ? 0.85 : Math.max(0, 0.7 - (t - 0.26) * 1.9);
    this.flash = t > 1 ? 0 : k * (this.calm ? 0.22 : 1);
    if (this.bolt) { this.mat.opacity = Math.min(1, k * 1.3); this.bolt.visible = open && k > 0.02; }
  }

  strike(eye: THREE.Vector3, open: boolean, scale: number, storm: THREE.Vector2, ground: number) {
    this.age = 0;
    const a = Math.atan2(storm.y, storm.x) + (Math.random() - 0.5) * 2.3, r = (110 + Math.random() * 190) * scale;
    const end = new THREE.Vector3(eye.x + Math.cos(a) * r, ground, eye.z + Math.sin(a) * r);
    const start = new THREE.Vector3(end.x + (Math.random() - 0.5) * 50 * scale, ground + Math.max(92 * scale, eye.y + 40), end.z + (Math.random() - 0.5) * 50 * scale);
    this.at.copy(start);
    this.onStrike?.(open ? end.distanceTo(eye) : 300 + Math.random() * 1500);
    if (!open) return;
    const v: number[] = [], side = new THREE.Vector3();
    const seg = (p: THREE.Vector3, q: THREE.Vector3, w: number) => {
      side.copy(q).sub(p).cross(p.clone().sub(eye)).normalize().multiplyScalar(w);
      const P = [p.x - side.x, p.y - side.y, p.z - side.z], P2 = [p.x + side.x, p.y + side.y, p.z + side.z], Q = [q.x - side.x, q.y - side.y, q.z - side.z], Q2 = [q.x + side.x, q.y + side.y, q.z + side.z];
      v.push(...P, ...P2, ...Q2, ...P, ...Q2, ...Q);
    };
    const path = (p: THREE.Vector3, q: THREE.Vector3, w: number, twig: boolean) => {
      const n = twig ? 9 : 22, len = p.distanceTo(q);
      let from = p.clone();
      for (let i = 1; i <= n; i++) {
        const c = p.clone().lerp(q, i / n), j = i < n ? len * 0.055 : 0;
        c.x += (Math.random() - 0.5) * j; c.y += (Math.random() - 0.5) * j * 0.5; c.z += (Math.random() - 0.5) * j;
        seg(from, c, w * (1 - (i / n) * (twig ? 0.8 : 0.35)));
        if (!twig && i > 3 && i < n - 3 && Math.random() < 0.3) path(c, c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 46, -12 - Math.random() * 26, (Math.random() - 0.5) * 46).multiplyScalar(scale)), w * 0.45, true);
        from = c;
      }
    };
    path(start, end, 0.12 * scale + end.distanceTo(eye) * 0.0011, false);
    if (this.bolt) { this.bolt.geometry.dispose(); this.group.remove(this.bolt); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    this.bolt = new THREE.Mesh(g, this.mat);
    this.bolt.frustumCulled = false;
    this.bolt.renderOrder = 3;
    this.bolt.raycast = () => {};
    this.group.add(this.bolt);
  }
  quiet() { this.age = 9; this.flash = 0; if (this.bolt) this.bolt.visible = false; }
  dispose() { this.bolt?.geometry.dispose(); this.mat.dispose(); }
}

/** the bow opposite the sun: the bright one at 42°, its faint mirror image at 51°, and the brighter sky inside */
function rainbow() {
  const u = { uBow: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(118, 48, 32), airShader(
    'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', /* glsl */ `
    varying vec3 vD; uniform float uBow; ${AIR_GLSL} ${VN}
    vec3 bow(float t) { vec3 c = clamp(vec3(1.5 - abs(t * 4.0 - 3.3), 1.35 - abs(t * 4.0 - 2.0), 1.4 - abs(t * 4.0 - 0.85)), 0.0, 1.0); c = mix(vec3(dot(c, vec3(0.33))), c, 0.72); return c * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.9, t); }
    void main() {
      vec3 d = normalize(vD); float a = degrees(acos(clamp(dot(d, -weSunDir), -1.0, 1.0)));
      vec3 c = bow((a - 39.6) / 3.1) * 0.5 + bow(1.0 - (a - 50.2) / 4.6) * 0.09 + vec3(0.07) * smoothstep(40.5, 26.0, a);
      gl_FragColor = vec4(c * uBow * (0.72 + 0.4 * vn(d.xz * 5.0 + weDrift * 0.01)) * smoothstep(-0.03, 0.06, d.y) * mix(1.0, 0.45, smoothstep(0.15, 0.6, d.y)), 1.0);
    }`, { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, u));
  m.renderOrder = 4;
  m.frustumCulled = false;
  m.raycast = () => {};
  return { mesh: m, u };
}

/** three curtains of the northern lights, over the far side of the world */
function aurora() {
  const strength = { value: 0 }, group = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 220, 1), airShader(/* glsl */ `
      varying vec2 vU; uniform float uK; ${AIR_GLSL}
      void main() {
        vU = uv;
        float a = -1.75 + uv.x * 3.1 + uK * 0.12, t = weTime * 0.05, r = 430.0 + uK * 70.0 + 48.0 * sin(uv.x * 9.0 + t * 2.0 + uK * 2.0) + 24.0 * sin(uv.x * 23.0 - t * 3.0 + uK);
        vec3 p = vec3(sin(a) * r, 62.0 + uK * 24.0 + 16.0 * sin(uv.x * 6.0 + t + uK) + uv.y * (125.0 + uK * 18.0), -cos(a) * r);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`, /* glsl */ `
      varying vec2 vU; uniform float uStrength, uK; ${AIR_GLSL} ${VN}
      void main() {
        float x = vU.x * 60.0, t = weTime * 0.16, y = vU.y;
        float ray = 0.35 + 0.65 * vn(vec2(x * 2.6 + t * 3.0, uK)) * vn(vec2(x * 0.5 - t, uK + 3.0)) * 2.0;
        float v = smoothstep(0.0, 0.1, y) * pow(1.0 - y, 1.9) * (0.6 + ray * 1.5), wide = smoothstep(0.32, 0.6, vn(vec2(vU.x * 7.0 - t * 0.35, uK * 5.0 + t * 0.1)));
        vec3 c = mix(vec3(0.12, 0.95, 0.5), vec3(0.5, 0.22, 0.85), smoothstep(0.25, 0.85, y));
        c = mix(c, vec3(0.9, 0.25, 0.5), smoothstep(0.07, 0.0, y) * 0.5);
        gl_FragColor = vec4(c * v * wide * uStrength * smoothstep(0.0, 0.12, vU.x) * smoothstep(1.0, 0.88, vU.x) * 0.42, 1.0);
      }`, { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, { uStrength: strength, uK: { value: i } }));
    m.frustumCulled = false;
    m.renderOrder = -8;
    m.raycast = () => {};
    group.add(m);
  }
  return { group, strength };
}

/** a waterspout reaching down from the storm to the sea, with the spray it throws up */
function waterspout() {
  const u = { uSpout: { value: 0 }, uDark: { value: new THREE.Color('#5b6570') }, uLit: { value: new THREE.Color('#aeb8c2') } }, line: THREE.Vector2[] = [];
  for (let i = 0; i <= 34; i++) { const t = i / 34; line.push(new THREE.Vector2(1.5 + 2.7 * Math.exp(-t * 14) + 2.6 * t + 17 * Math.pow(t, 5), t * 88)); }
  const soft = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const funnel = new THREE.Mesh(new THREE.LatheGeometry(line, 40), airShader(/* glsl */ `
    varying vec3 vP, vN; varying float vT; uniform float uSpout; ${AIR_GLSL}
    void main() {
      vec3 p = position; vT = p.y / 88.0; float g = mix(1.05 - uSpout, 0.0, uSpout);
      p.xz *= smoothstep(g - 0.02, g + 0.35, vT) * 0.9 + 0.0001;
      p.x += 9.0 * sin(vT * 3.2 + weTime * 0.35) * (1.0 - vT) + 10.0 * sin(vT * 6.0 - weTime * 0.8) * vT * (1.0 - vT); p.z += 7.0 * cos(vT * 2.7 + weTime * 0.28) * (1.0 - vT);
      vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w;
    }`, /* glsl */ `
    varying vec3 vP, vN; varying float vT; uniform float uSpout; uniform vec3 uDark, uLit; ${AIR_GLSL} ${VN}
    void main() {
      float e = abs(dot(normalize(vN), normalize(cameraPosition - vP))), a = atan(vN.z, vN.x);
      float b = vn(vec2(a * 2.5 + vT * 13.0 - weTime * 5.0, vT * 22.0 - weTime * 1.4) * 4.0), d = vn(vec2(-a * 3.0 + vT * 20.0 - weTime * 7.0, vT * 9.0) * 4.0);
      vec3 c = mix(uDark, uLit, 0.2 + 0.5 * b * d + 0.35 * clamp(dot(normalize(vN), weSunDir) * 0.5 + 0.5, 0.0, 1.0)) + vec3(0.6, 0.65, 0.9) * weFlash * 0.4;
      gl_FragColor = vec4(weMisted(c, vP), (0.45 + 0.55 * b) * smoothstep(0.0, 0.5, e) * uSpout * (0.8 + 0.2 * vT) * smoothstep(1.0, 0.93, vT)); ${OUT}
    }`, soft, u));
  const spray = new THREE.Mesh(new THREE.LatheGeometry([[2, 0], [9, 0.4], [12, 3], [9, 7], [4, 9]].map(([x, y]) => new THREE.Vector2(x, y)), 32), airShader(
    'varying vec3 vP; varying vec2 vU; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', /* glsl */ `
    varying vec3 vP; varying vec2 vU; uniform float uSpout; ${AIR_GLSL} ${VN}
    void main() { float a = smoothstep(0.35, 0.8, vn(vec2(vU.x * 22.0 - weTime * 6.0, vU.y * 5.0 - weTime * 2.0) * 4.0)) * (1.0 - vU.y) * uSpout; gl_FragColor = vec4(weMisted(weAmb * 0.95, vP), a * 0.8); ${OUT} }`, soft, u));
  const group = new THREE.Group();
  group.add(funnel, spray);
  group.traverse((o) => { o.frustumCulled = false; o.renderOrder = 2; o.raycast = () => {}; });
  return { group, u };
}

/** Everything in an open sky; its parts are made the first time they are needed. */
export class Heavens {
  group = new THREE.Group();
  lightning = new Lightning();
  private clouds?: Clouds;
  private bow?: ReturnType<typeof rainbow>;
  private lights?: ReturnType<typeof aurora>;
  private spout?: ReturnType<typeof waterspout>;
  private storm = new THREE.Vector2(-0.7, -0.7);

  constructor(private quality: Quality) { this.group.name = 'heavens'; this.group.add(this.lightning.group); }

  update(dt: number, now: Conditions, sky: SkyState, o: { eye: THREE.Vector3; open: boolean; scale: number; ground: number; sea: boolean; snap: boolean }) {
    // storms come up from where the wind blows from, swung toward the far side of the scene
    this.storm.set(-Math.sin(now.heading), -Math.cos(now.heading) - 0.6).normalize();
    this.lightning.update(dt, now.thunder, o.eye, o.open, o.scale, this.storm, o.ground);
    const showClouds = o.open && this.quality !== 'low';
    if (showClouds && !this.clouds) { this.clouds = new Clouds(this.quality); this.group.add(this.clouds.group); o.snap = true; }
    if (this.clouds) { this.clouds.group.visible = showClouds; if (showClouds) this.clouds.update(dt, now, sky, o.eye, o.scale, this.storm, this.lightning.at, o.snap); }
    const bow = o.open ? now.rainbow * smoothstep(0.04, 0.12, sky.sunDir.y) : 0;
    if (bow > 0.01 && !this.bow) { this.bow = rainbow(); this.group.add(this.bow.mesh); }
    if (this.bow) { this.bow.mesh.visible = bow > 0.01; this.bow.u.uBow.value = bow; this.bow.mesh.position.copy(o.eye); this.bow.mesh.scale.setScalar(o.scale); }
    const lit = o.open ? now.aurora * sky.night * (1 - now.overcast) : 0;
    if (lit > 0.01 && !this.lights) { this.lights = aurora(); this.group.add(this.lights.group); }
    if (this.lights) { this.lights.group.visible = lit > 0.01; this.lights.strength.value = lit; this.lights.group.position.set(o.eye.x, o.ground, o.eye.z); }
    const twist = o.open && o.sea ? now.spout : 0;
    if (twist > 0.02 && !this.spout) { this.spout = waterspout(); this.group.add(this.spout.group); }
    if (this.spout) {
      this.spout.group.visible = twist > 0.02;
      this.spout.u.uSpout.value = twist;
      const a = WEATHER_NOW.time * 0.012;
      this.spout.group.position.set((this.storm.x + Math.sin(a) * 0.2) * 190 * o.scale, o.ground, (this.storm.y + Math.cos(a) * 0.15) * 190 * o.scale);
      this.spout.group.scale.setScalar(o.scale);
    }
  }
  /** nothing shows (the sky is hidden) */
  hide() { this.group.visible = false; }
  dispose() {
    this.clouds?.dispose(); this.lightning.dispose();
    this.group.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  }
}
