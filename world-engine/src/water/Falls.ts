import * as THREE from 'three';
import { AIR_GLSL } from '../core/air.ts';
import { clamp } from '../core/util.ts';
import type { Terrain } from '../land/Terrain.ts';
import { airShader, OUT } from '../sky/Precipitation.ts';
import type { Cloud } from '../sky/Puffs.ts';
import type { Spray } from './Spray.ts';

/** water that falls free: the middle of the edge it leaves, the way it leaves it (radians from +x), how wide it is, how far it drops (m), and how fast it sets off (m/s) */
export interface Fall { x: number; y: number; z: number; angle: number; width: number; drop: number; speed: number }

/** how far water has to drop to fall free (m), and how far from the edge the water below may lie */
const LEAST = 0.8, FAR = 3;
const G = 9.81, TAU = Math.PI * 2;

/** Finds where a land's water falls: edges from which it can run over onto water that lies much lower and close by. */
export function findFalls(t: Terrain, most = 8): Fall[] {
  if (!t.levels || t.waterLevel === null) return [];
  const { nx, nz, dx, heights: h } = t, reach = Math.ceil(FAR / dx);
  const wet = (k: number) => { const l = t.levelOf(k); return l !== null && l > h[k] + 0.02 ? l : null; };
  interface Lip { i: number; j: number; level: number; foot: number; far: number; ux: number; uz: number; seen: boolean }
  const lips = new Map<number, Lip>(), ways = Array.from({ length: 16 }, (_, a) => [Math.cos((a / 16) * TAU), Math.sin((a / 16) * TAU)]);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, l = wet(k);
    if (l === null) continue;
    let ux = 0, uz = 0, far = 1e9, foot = 0;
    for (const [cx, cz] of ways) for (let s = 1; s <= reach; s++) {
      const p = Math.round(i + cx * s), q = Math.round(j + cz * s);
      if (p < 0 || q < 0 || p >= nx || q >= nz || h[q * nx + p] > l) break;
      const m = wet(q * nx + p);
      if (m === null) continue;
      if (m > l - 0.25) break;
      if (m > l - LEAST) continue;
      // (the shortest ways down say most about where the water goes)
      const d = s * dx, w = 1 / (d * d);
      ux += cx * w; uz += cz * w;
      if (d < far) { far = d; foot = m; }
      break;
    }
    if (far < 1e9) lips.set(k, { i, j, level: l, foot, far, ux, uz, seen: false });
  }
  const falls: Fall[] = [];
  for (const first of lips.values()) {
    if (first.seen) continue;
    // one edge: all of its places that lie next to each other
    const edge = [first];
    first.seen = true;
    for (let n = 0; n < edge.length; n++) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const o = edge[n].i + a >= 0 && edge[n].i + a < nx ? lips.get((edge[n].j + b) * nx + edge[n].i + a) : undefined;
      if (o && !o.seen && Math.abs(o.level - edge[n].level) < 0.3) { o.seen = true; edge.push(o); }
    }
    const mean = (of: Lip[], f: (l: Lip) => number) => of.reduce((a, l) => a + f(l), 0) / of.length, angle = Math.atan2(mean(edge, (l) => l.uz), mean(edge, (l) => l.ux)), sx = -Math.sin(angle), sz = Math.cos(angle);
    const along = (l: Lip) => l.i * dx * sx + l.j * dx * sz, sorted = edge.sort((a, b) => along(a) - along(b)), wide = along(sorted[sorted.length - 1]) - along(sorted[0]) + dx, parts = Math.max(1, Math.round(wide / 3.2));
    // a long edge falls in several sheets, each its own way
    for (let n = 0; n < parts; n++) {
      const from = along(sorted[0]) + (wide / parts) * n - dx * 0.51, part = sorted.filter((l) => along(l) >= from && along(l) < from + wide / parts + dx * 0.02);
      if (!part.length) continue;
      const turn = parts > 1 ? Math.atan2(mean(part, (l) => l.uz), mean(part, (l) => l.ux)) : angle, cx = Math.cos(turn), cz = Math.sin(turn), level = mean(part, (l) => l.level), foot = Math.min(...part.map((l) => l.foot)), drop = level - foot + 0.05;
      const lead = Math.max(...part.map((l) => l.i * dx * cx + l.j * dx * cz)), side = mean(part, (l) => -l.i * dx * cz + l.j * dx * cx), x = lead * cx - side * cz + t.xOf(0), z = lead * cz + side * cx + t.zOf(0);
      // the edge itself is shallow, and seldom as wide as the water that comes to it
      let width = wide / parts;
      if (parts === 1) {
        const back = 0.7, open = (way: number) => { let d = 0; for (; d < 4; d += dx / 2) { const p = Math.round((x - cx * back - cz * way * d - t.xOf(0)) / dx), q = Math.round((z - cz * back + cx * way * d - t.zOf(0)) / dx); if (p < 0 || q < 0 || p >= nx || q >= nz || wet(q * nx + p) === null) break; } return d; };
        width = Math.max(width, (open(-1) + open(1)) * 0.85);
      }
      const time = Math.sqrt((2 * drop) / G), near = mean(part, (l) => l.far);
      if (width > 0.3) falls.push({ x, y: level, z, angle: turn, width, drop, speed: clamp(Math.max(1.15 * Math.sqrt(drop), (near + 0.15) / time), 0.6, 4.5) });
    }
  }
  return falls.sort((a, b) => b.width * b.drop - a.width * a.drop).slice(0, most);
}

/**
 * Falling water: for each fall three sheets on the arcs that water thrown off an edge takes. The pattern of streaks is
 * tied to the moment each bit of it left the edge, so it stretches as the water speeds up. At their feet: vapour, drops
 * and rings.
 */
export class Falls {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  list: Fall[] = [];
  private u = { uFlow: { value: 1 } };
  private feet: { x: number; y: number; z: number }[] = [];
  private drops = 0;
  private rings = 0;

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), airShader(/* glsl */ `
      attribute vec2 aOn; attribute vec3 aOf; varying vec2 vOn; varying vec3 vOf, vP;
      void main() { vOn = aOn; vOf = aOf; vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, /* glsl */ `
      uniform float uFlow; varying vec2 vOn; varying vec3 vOf, vP; ${AIR_GLSL}
      void main() {
        float u = vOn.x, v = vOn.y, born = v * vOf.x - weTime, lat = u * vOf.y + vOf.z;
        float n1 = texture2D(weNoise, vec2(lat * 0.27, born * 0.5)).r, n2 = texture2D(weNoise, vec2(lat * 0.83 + 0.3, born * 1.25)).g, n3 = texture2D(weNoise, vec2(lat * 2.3 + 0.7, born * 2.9)).b;
        float n = n1 * 0.44 + n2 * 0.36 + n3 * 0.24, edge = smoothstep(0.5, 0.2 + n2 * 0.24, abs(u)), body = mix(0.95, 0.56, v) * uFlow;
        float a = clamp(edge * smoothstep(1.02 - body, 1.30 - body, n + 0.25 * (1.0 - v)), 0.0, 0.95) * smoothstep(1.0, 0.93, v);
        if (a < 0.03) discard;
        // it comes over the edge clear as glass, and breaks up white
        float white = smoothstep(0.04, 0.42, v + (n - 0.5) * 0.55);
        vec3 lit = weSunCol * weSunVis * (0.12 + 0.12 * max(weSunDir.y, 0.0)) + weAmb, glassy = weAmb * vec3(0.32, 0.56, 0.56) + weSunCol * weSunVis * 0.03;
        gl_FragColor = vec4(weMisted(mix(glassy, lit * (0.45 + 0.95 * n), white), vP), a); ${OUT}
      }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }, this.u));
    this.mesh.name = 'waterfalls';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    this.mesh.raycast = () => {};
  }

  set(list: Fall[]) {
    this.list = list;
    const at: number[] = [], on: number[] = [], of: number[] = [], index: number[] = [];
    this.feet = list.map((o, f) => {
      const time = Math.sqrt((2 * o.drop) / G), cx = Math.cos(o.angle), cz = Math.sin(o.angle), k = clamp(o.drop / 5.5, 0.25, 1), across = clamp(Math.round(o.width * 12), 8, 28), down = clamp(Math.round(o.drop * 9), 12, 40);
      for (let s = 0; s < 3; s++) {
        const first = at.length / 3;
        for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
          const v = j / down, u = i / across - 0.5, side = u * o.width * (1 + 0.45 * v) * (1 - s * 0.16), out = o.speed * time * v * (1 + (s - 1) * 0.11) + (Math.sin(u * 17 + s * 2.1) * 0.13 + (0.5 - Math.abs(u)) * 0.22) * k * v;
          at.push(o.x + cx * out - cz * side, o.y - o.drop * v * v + Math.sin(u * 23 + s) * 0.035 * k, o.z + cz * out + cx * side);
          on.push(u, v);
          of.push(time, o.width, f * 7.3);
        }
        for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) { const a = first + j * (across + 1) + i, b = a + across + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
      }
      return { x: o.x + cx * o.speed * time, y: o.y - o.drop, z: o.z + cz * o.speed * time };
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 2));
    g.setAttribute('aOf', new THREE.Float32BufferAttribute(of, 3));
    g.setIndex(index);
    // (drawn after the surface of the water: see Stage.order)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1e4, 0), 1e5);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.mesh.visible = list.length > 0;
  }

  /** the vapour at their feet */
  clouds(): Cloud[] {
    return this.list.map((o, i) => { const k = clamp(Math.sqrt(o.drop / 5.5), 0.35, 1); return { ...this.feet[i], n: Math.round(16 + 28 * k), area: [o.width * 0.9, 0.5 * k, o.width * 0.7], size: 1.05 * k, alpha: 0.3 * k, rise: 0.55 * k, drift: 0.12, life: 8 }; });
  }
  /** how thick that is with this much water */
  static vapour(flow: number) { return flow < 0.03 ? 0 : Math.min(1.5, 0.35 + flow * 0.65); }

  /** `flow`: how much water comes down (1: as much as the land gives) */
  update(dt: number, flow: number, eye: THREE.Vector3, spray: Spray, touch: (x: number, z: number, r: number, amp: number) => void) {
    this.u.uFlow.value = clamp(0.55 + flow * 0.45, 0.35, 1.25) * clamp(flow * 4, 0, 1);
    if (!this.list.length || flow < 0.03) return;
    // drops and rings only where they can be made out, and most where most water falls
    const near = this.list.map((o, i) => (Math.hypot(this.feet[i].x - eye.x, this.feet[i].y - eye.y, this.feet[i].z - eye.z) < 60 ? o.width * Math.sqrt(o.drop) : 0)), all = near.reduce((a, b) => a + b, 0);
    if (!all) return;
    const pick = () => { let r = Math.random() * all, i = 0; while (i < near.length - 1 && (r -= near[i]) > 0) i++; return i; };
    const share = Math.min(1.4, all / 5.4), much = Math.min(flow, 2);
    for (this.drops = Math.min(this.drops + dt * 240 * much * share, 40); this.drops >= 1; this.drops--) {
      const i = pick(), o = this.list[i], p = this.feet[i], cx = Math.cos(o.angle), cz = Math.sin(o.angle), k = clamp(Math.sqrt(o.drop / 5.5), 0.45, 1), u = (Math.random() - 0.5) * o.width * 1.3, f = (Math.random() - 0.5) * 0.7 * k, a = Math.random() * TAU, h = (0.25 + Math.random() * 1.3) * k;
      spray.drop(p.x - cz * u + cx * f, p.y + 0.25 * k, p.z + cx * u + cz * f, Math.cos(a) * h + cx * 0.6 * k, (0.7 + Math.random() * 2.3) * k, Math.sin(a) * h + cz * 0.6 * k, 0.35 + Math.random() * 0.5, 0.012 + Math.random() * 0.034);
    }
    for (this.rings = Math.min(this.rings + dt * 14 * Math.min(1, share), 4); this.rings >= 1; this.rings--) {
      const i = pick(), { width: w } = this.list[i], p = this.feet[i];
      touch(p.x + (Math.random() - 0.5) * w * 1.2, p.z + (Math.random() - 0.5) * w * 1.2, 0.25, 0.03 * much);
    }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
