import * as THREE from 'three';
import { pick, W } from './field.ts';
import { clearTarget, Pass, target } from './gpu.ts';

/**
 * Rings on the water: a wave equation solved over a square window, with the stiffness that surface tension gives small
 * waves, so a stone sends out a train of rings that spreads as it goes. They bounce off rocks and banks, drift with the
 * current, and bend both the light on the surface and the light on the bed.
 */
const STEP = /* glsl */ `
uniform sampler2D uPrev, uBathy, uSurfB, uSurfA; uniform vec2 uShift; uniform vec4 uDrops[24]; uniform int uCount;
uniform vec4 uRect, uBathyRect, uSurfRect; uniform float uBathyOn, uSurfOn, uLevel, uPx, uC2, uB4, uDamp, uDt, uFade;
vec4 T(vec2 uv) { vec2 e = min(uv, 1. - uv); return min(e.x, e.y) < 0. ? vec4(0.) : textureLod(uPrev, uv, 0.); }
bool inside(vec2 p, vec4 r) { vec2 q = (p - r.xy) / r.zw; return min(q.x, q.y) > 0. && max(q.x, q.y) < 1.; }
bool dry(vec2 p) {
  if (uBathyOn < .5 || !inside(p, uBathyRect)) return false;
  float lv = uSurfOn > .5 && inside(p, uSurfRect) ? textureLod(uSurfA, (p - uSurfRect.xy) / uSurfRect.zw, 0.).x : uLevel;
  return textureLod(uBathy, (p - uBathyRect.xy) / uBathyRect.zw, 0.).r > lv - .01;
}
void main() {
  vec2 p = uRect.xy + (vUv - .5) * uRect.z, uv = vUv + uShift; float wx = uRect.z * uPx;
  if (uSurfOn > .5 && inside(p, uSurfRect)) uv -= textureLod(uSurfB, (p - uSurfRect.xy) / uSurfRect.zw, 0.).xy * uDt / uRect.z;
  if (dry(p)) { o0 = vec4(0.); return; }
  vec4 c = T(uv);
  vec4 l = dry(p - vec2(wx, 0)) ? c : T(uv - vec2(uPx, 0)), r = dry(p + vec2(wx, 0)) ? c : T(uv + vec2(uPx, 0));
  vec4 d = dry(p - vec2(0, wx)) ? c : T(uv - vec2(0, uPx)), t = dry(p + vec2(0, wx)) ? c : T(uv + vec2(0, uPx));
  vec4 a = T(uv + uPx), b = T(uv - uPx), e = T(uv + vec2(uPx, -uPx)), f = T(uv + vec2(-uPx, uPx));
  float lap = (l.x + r.x + d.x + t.x) * .6667 + (a.x + b.x + e.x + f.x) * .16667 - c.x * 3.33333;
  // the stiffness is taken from the heights as they are now: from the step before, it would blow up
  float two = T(uv - vec2(2. * uPx, 0)).x + T(uv + vec2(2. * uPx, 0)).x + T(uv - vec2(0, 2. * uPx)).x + T(uv + vec2(0, 2. * uPx)).x;
  float bi = 20. * c.x - 8. * (l.x + r.x + d.x + t.x) + 2. * (a.x + b.x + e.x + f.x) + two;
  float v = c.y + uC2 * lap - uB4 * bi; vec2 q = min(vUv, 1. - vUv); float edge = smoothstep(0., .08, min(q.x, q.y));
  v *= mix(.9, uDamp, edge); float h = (c.x + v) * mix(.96, uFade, edge);
  for (int i = 0; i < uCount; i++) { vec2 k = (p - uDrops[i].xy) / uDrops[i].z; float s = dot(k, k); if (s < 9.) h += uDrops[i].w * (s - 1.) * exp(-s); }
  h = clamp(h, -.6, .6);
  float glow = clamp(max(c.w * exp(-uDt * 1.15), min(abs(v) * 26. + max(length(vec2(r.x - l.x, t.x - d.x)) * 7. - .05, 0.), 1.)), 0., 1.);
  o0 = vec4(h, v, lap, glow);
}`;

export class Rings {
  /** the width of the window (m) */
  size = 40;
  private renderer: THREE.WebGLRenderer;
  private n: number;
  private rts: THREE.WebGLRenderTarget[];
  private pass: Pass;
  private cur = 0;
  private center = new THREE.Vector2();
  private last = new THREE.Vector2();
  private drops = Array.from({ length: 24 }, () => new THREE.Vector4());
  private queue: [number, number, number, number][] = [];
  private acc = 0;

  constructor(renderer: THREE.WebGLRenderer, n: number) {
    this.renderer = renderer;
    this.n = n;
    this.rts = [0, 1].map(() => target(n, n));
    this.pass = new Pass(STEP, {
      ...pick('uBathy', 'uSurfA', 'uSurfB', 'uBathyRect', 'uSurfRect', 'uBathyOn', 'uSurfOn', 'uLevel'),
      uPrev: { value: null }, uShift: { value: new THREE.Vector2() }, uDrops: { value: this.drops }, uCount: { value: 0 }, uRect: { value: new THREE.Vector4() },
      uPx: { value: 1 / n }, uC2: { value: 0.05 }, uB4: { value: 0.022 }, uDamp: { value: 0.9965 }, uFade: { value: 0.9994 }, uDt: { value: 1 / 60 },
    });
    this.reset(40);
  }

  /** clears the water and sets the width of the window */
  reset(size: number) {
    this.size = size;
    for (const t of this.rts) clearTarget(this.renderer, t);
    // rings run at about 1.2 m/s, however fine the grid
    this.pass.uniforms.uC2.value = Math.min(0.25, (1.25 / 60 / (size / this.n)) ** 2);
    this.queue.length = 0;
    W.uRipple.value = this.rts[this.cur].texture;
  }

  /** something touches the water: `r` is its radius and `amp` how far it pushes the surface down (m) */
  drop(x: number, z: number, r: number, amp: number) {
    const min = (this.size / this.n) * 1.7;
    if (this.queue.length < 96) this.queue.push([x, z, Math.max(r, min), r < min ? (amp * r) / min : amp]);
  }

  /** the window follows (x, z); while it is off, the rings rest */
  update(dt: number, x: number, z: number, on: boolean) {
    const u = this.pass.uniforms, texel = this.size / this.n;
    this.center.set(Math.round(x / texel) * texel, Math.round(z / texel) * texel);
    W.uRippleRect.value.set(this.center.x, this.center.y, this.size, on ? 1 : 0);
    if (!on) { this.queue.length = 0; return; }
    this.acc = Math.min(this.acc + dt, 3 / 60);
    let first = true;
    while (this.acc >= 1 / 60 || first) {
      // (when no step is due, one is still taken if the window moved, so that it stays where it is drawn)
      if (this.acc < 1 / 60 && this.last.equals(this.center)) break;
      this.acc = Math.max(0, this.acc - 1 / 60);
      (u.uShift.value as THREE.Vector2).copy(this.center).sub(this.last).divideScalar(this.size);
      this.last.copy(this.center);
      const n = Math.min(this.queue.length, 24);
      for (let i = 0; i < n; i++) this.drops[i].set(...this.queue[i]);
      this.queue.splice(0, n);
      u.uCount.value = n;
      u.uRect.value.copy(W.uRippleRect.value);
      u.uPrev.value = this.rts[this.cur].texture;
      this.cur = 1 - this.cur;
      this.pass.render(this.renderer, this.rts[this.cur]);
      first = false;
    }
    W.uRipple.value = this.rts[this.cur].texture;
  }

  dispose() { for (const t of this.rts) t.dispose(); this.pass.dispose(); }
}
