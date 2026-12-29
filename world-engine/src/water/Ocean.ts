import * as THREE from 'three';
import { rng } from '../core/util.ts';
import { W } from './field.ts';
import { arrayTarget, autoMips, Pass, target } from './gpu.ts';

/**
 * Wind waves (Tessendorf's method): a sea with the spread of lengths and headings that a wind makes over a stretch of
 * open water, worked out as a spectrum and turned into heights on the graphics card every frame, in three stacked fields
 * from swell to ripples. A short stretch gives a pond its ripples, a long one an ocean its swell.
 */

export interface SeaState {
  /** wind 10 m up (m/s), and the way the waves run (radians, from +x toward +z) */
  wind: number; dir: number;
  /** how far the wind blows over the water (m), and how deep the water is (m) */
  fetch: number; depth: number;
  /** 0 confused chop, 1 long even swell */
  swell: number;
  /** how far the water moves sideways: it sharpens the crests */
  choppy: number;
  /** wave height, times this */
  gain: number;
  /** the width of each field's repeating tile (m); the second is a whole number of the third */
  lengths: [number, number, number];
}

const COMMON = /* glsl */ `
#define PI 3.14159265359
#define TAU 6.28318530718
const float G = 9.81;
uniform vec3 uLen; uniform int uN; uniform float uDepth;
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
float omega(float k){ return sqrt(G * k * tanh(min(k * uDepth, 20.)) * (1. + k * k * 7.4e-6)); }
void locate(out ivec2 n, out int c, out vec2 k){
  ivec2 px = ivec2(gl_FragCoord.xy); c = px.x / uN; n = ivec2(px.x - c * uN, px.y);
  ivec2 s = ivec2(n.x < uN / 2 ? n.x : n.x - uN, n.y < uN / 2 ? n.y : n.y - uN);
  k = vec2(s) * TAU / uLen[c];
}
`;

const SPECTRUM = /* glsl */ `${COMMON}
uniform sampler2D uGauss; uniform vec4 uCut; uniform float uWind, uDir, uFetch, uSwell, uGain;
float jonswap(float w){
  float a = .076 * pow(uWind * uWind / (uFetch * G), .22), wp = 22. * pow(G * G / (uWind * uFetch), .333333);
  float s = w <= wp ? .07 : .09, r = exp(-pow(w - wp, 2.) / (2. * s * s * wp * wp));
  float wh = w * sqrt(uDepth / G); float tma = wh <= 1. ? .5 * wh * wh : wh < 2. ? 1. - .5 * (2. - wh) * (2. - wh) : 1.;
  return tma * a * G * G / pow(w, 5.) * exp(-1.25 * pow(wp / w, 4.)) * pow(3.3, r);
}
float norm(float s){
  float a = s * s, b = a * s, c = b * s;
  return s < 5. ? -.000564 * c + .00776 * b - .044 * a + .192 * s + .163 : -4.8e-8 * c + 1.07e-5 * b - 9.53e-4 * a + 5.9e-2 * s + .393;
}
float spread(float th, float w){
  float wp = 22. * pow(G * G / (uWind * uFetch), .333333), x = w / wp;
  float s = (x > 1. ? 9.77 * pow(x, -2.5) : 6.97 * pow(x, 5.)) + 16. * tanh(min(x, 20.)) * uSwell * uSwell; s = min(s, 40.);
  float d = norm(s) * pow(abs(cos(.5 * th)), 2. * s);
  return mix(2. / PI * pow(max(cos(th), 0.), 2.), d, .82);
}
float amp(vec2 k, int c){
  float l = length(k); if (l < 1e-6 || l < uCut[c] || l >= uCut[c + 1]) return 0.;
  float w = omega(l), kh = min(l * uDepth, 20.), ch = cosh(kh);
  float dw = G * (uDepth * l / (ch * ch) + tanh(kh)) / (2. * w), dk = TAU / uLen[c];
  float th = atan(k.y, k.x) - uDir; th = mod(th + PI, TAU) - PI;
  return .5 * sqrt(max(jonswap(w) * spread(th, w) * abs(dw) / l, 0.)) * dk * uGain * exp(-l * l * 6e-6);
}
void main(){
  ivec2 n; int c; vec2 k; locate(n, c, k);
  vec2 a = texelFetch(uGauss, ivec2(n.x + c * uN, n.y), 0).rg * amp(k, c);
  if (n.x == uN / 2 || n.y == uN / 2) a = vec2(0.);
  o0 = vec4(a, 0., 0.);
}`;

const EVOLVE = /* glsl */ `${COMMON}
uniform sampler2D uH0; uniform float uT;
void main(){
  ivec2 n; int c; vec2 k; locate(n, c, k); float l = max(length(k), 1e-6), il = 1. / l;
  const float W0 = TAU / 600.; float w = floor(omega(l) / W0) * W0, p = w * uT; vec2 e = vec2(cos(p), -sin(p));
  ivec2 m = (ivec2(uN) - n) % uN;
  vec2 h0 = texelFetch(uH0, ivec2(gl_FragCoord.xy), 0).xy, h1 = texelFetch(uH0, ivec2(m.x + c * uN, m.y), 0).xy;
  vec2 h = cmul(h0, e) + cmul(vec2(h1.x, -h1.y), vec2(e.x, -e.y)), ih = vec2(-h.y, h.x);
  vec2 dx = ih * k.x * il, dz = ih * k.y * il, dxz = -h * k.x * k.y * il, dyx = ih * k.x, dyz = ih * k.y, dxx = -h * k.x * k.x * il, dzz = -h * k.y * k.y * il;
  o0 = vec4(dx.x - dz.y, dx.y + dz.x, h.x - dxz.y, h.y + dxz.x);
  o1 = vec4(dyx.x - dyz.y, dyx.y + dyz.x, dxx.x - dzz.y, dxx.y + dzz.x);
}`;

const BUTTERFLY = /* glsl */ `
#define TAU 6.28318530718
uniform sampler2D uA, uB; uniform int uN, uSize, uHoriz;
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy); int off = (px.x / uN) * uN, i = uHoriz == 1 ? px.x - off : px.y, hs = uSize / 2;
  int ev = (i / uSize) * hs + (i % hs), od = ev + uN / 2;
  ivec2 pe = uHoriz == 1 ? ivec2(off + ev, px.y) : ivec2(px.x, ev), po = uHoriz == 1 ? ivec2(off + od, px.y) : ivec2(px.x, od);
  float a = TAU * float(i) / float(uSize); vec2 w = vec2(cos(a), sin(a));
  vec4 e = texelFetch(uA, pe, 0), o = texelFetch(uA, po, 0); o0 = e + vec4(cmul(w, o.xy), cmul(w, o.zw));
  e = texelFetch(uB, pe, 0); o = texelFetch(uB, po, 0); o1 = e + vec4(cmul(w, o.xy), cmul(w, o.zw));
}`;

const MERGE = /* glsl */ `
uniform sampler2D uA, uB; uniform sampler2DArray uPrev; uniform int uN, uC; uniform float uLambda, uDt;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), q = p + ivec2(uC * uN, 0); vec4 a = texelFetch(uA, q, 0), b = texelFetch(uB, q, 0);
#ifdef DERIV
  o0 = vec4(b.xy, b.zw * uLambda);
#else
  float j = (1. + uLambda * b.z) * (1. + uLambda * b.w) - uLambda * uLambda * a.w * a.w;
  float prev = texelFetch(uPrev, ivec3(p, uC), 0).a;
  float t = max(min(j, min(prev + uDt * .42 / max(j, .5), 1.4)), -.35);
  o0 = vec4(a.x * uLambda, a.z, a.y * uLambda, t);
#endif
}`;

const G = 9.81;

export class Ocean {
  readonly N: number;
  state: SeaState = { wind: 9, dir: 0.6, fetch: 2e5, depth: 200, swell: 0.5, choppy: 1, gain: 1, lengths: [420, 64, 16] };
  /** the height of the larger waves (m) and the time between crests (s) */
  stats = { hs: 0, tp: 0 };
  private renderer: THREE.WebGLRenderer;
  private gauss: THREE.DataTexture;
  private h0: THREE.WebGLRenderTarget;
  private ping: THREE.WebGLRenderTarget[];
  private disp: THREE.WebGLArrayRenderTarget[];
  private deriv: THREE.WebGLArrayRenderTarget;
  private pSpec: Pass;
  private pEvolve: Pass;
  private pFFT: Pass;
  private pDisp: Pass;
  private pDeriv: Pass;
  private stale = true;
  /** has a frame's folds to go on from (foam fades from where the last frame left it) */
  private begun = false;
  private flip = 0;
  private stages: number;

  constructor(renderer: THREE.WebGLRenderer, N: number, floatOk: boolean) {
    this.renderer = renderer;
    this.N = N;
    this.stages = Math.log2(N);
    const w = N * 3, type = floatOk ? THREE.FloatType : THREE.HalfFloatType, g = new Float32Array(w * N * 4), rnd = rng(1337);
    for (let i = 0; i < g.length; i += 4) {
      const r = Math.sqrt(-2 * Math.log(1 - rnd())), a = rnd() * Math.PI * 2;
      g[i] = r * Math.cos(a); g[i + 1] = r * Math.sin(a);
    }
    this.gauss = new THREE.DataTexture(g, w, N, THREE.RGBAFormat, THREE.FloatType);
    this.gauss.needsUpdate = true;
    this.h0 = target(w, N, { type, linear: false });
    this.ping = [0, 1].map(() => target(w, N, { type, linear: false, count: 2 }));
    const mapOpts = { mips: true, repeat: true, anisotropy: 4 };
    this.disp = [0, 1].map(() => arrayTarget(N, N, 3, mapOpts));
    this.deriv = arrayTarget(N, N, 3, { ...mapOpts, anisotropy: 8 });

    const shared = { uLen: W.uLen, uN: { value: N }, uDepth: { value: 200 } };
    this.pSpec = new Pass(SPECTRUM, {
      ...shared, uGauss: { value: this.gauss }, uCut: { value: new THREE.Vector4() }, uWind: { value: 9 }, uDir: { value: 0 },
      uFetch: { value: 1e5 }, uSwell: { value: 0 }, uGain: { value: 1 },
    });
    this.pEvolve = new Pass(EVOLVE, { ...shared, uH0: { value: this.h0.texture }, uT: { value: 0 } }, { outputs: 2 });
    this.pFFT = new Pass(BUTTERFLY, {
      uA: { value: null }, uB: { value: null }, uN: { value: N }, uSize: { value: 2 }, uHoriz: { value: 1 },
    }, { outputs: 2 });
    const mu = {
      uA: { value: null as THREE.Texture | null }, uB: { value: null as THREE.Texture | null }, uPrev: { value: null as THREE.Texture | null },
      uN: { value: N }, uC: { value: 0 }, uLambda: { value: 1 }, uDt: { value: 0 },
    };
    this.pDisp = new Pass(MERGE, mu);
    this.pDeriv = new Pass(MERGE, mu, { defines: { DERIV: 1 } });
    W.uFFTN.value = N;
  }

  set(s: Partial<SeaState>) {
    Object.assign(this.state, s);
    this.stale = true;
  }

  private spectrum() {
    const s = this.state, L = s.lengths, u = this.pSpec.uniforms, tau = Math.PI * 2;
    W.uLen.value.set(L[0], L[1], L[2]);
    // each length of wave belongs to one field only
    u.uCut.value.set(1e-5, (tau / L[1]) * 5, (tau / L[2]) * 5, 1e5);
    u.uDepth.value = s.depth; u.uWind.value = Math.max(s.wind, 0.4); u.uDir.value = s.dir; u.uFetch.value = s.fetch; u.uSwell.value = s.swell; u.uGain.value = s.gain;
    this.pSpec.render(this.renderer, this.h0);
    this.integrate();
    this.stale = false;
  }

  /** adds the spectrum up: the height of the waves, their period, and how rough the surface is */
  private integrate() {
    const { wind: w0, fetch: F, depth: D, gain } = this.state;
    const U = Math.max(w0, 0.4);
    const a = 0.076 * Math.pow((U * U) / (F * G), 0.22);
    const wp = 22 * Math.pow((G * G) / (U * F), 1 / 3);
    const n = 400;
    let m0 = 0, mss = 0;
    for (let i = 0; i < n; i++) {
      const w = 0.12 + (i / n) ** 2 * 14;
      const dw = ((2 * (i + 0.5)) / n / n) * 14;
      const sg = w <= wp ? 0.07 : 0.09;
      const r = Math.exp(-((w - wp) ** 2) / (2 * sg * sg * wp * wp));
      const wh = w * Math.sqrt(D / G);
      const tma = wh <= 1 ? 0.5 * wh * wh : wh < 2 ? 1 - 0.5 * (2 - wh) ** 2 : 1;
      const S = ((tma * a * G * G) / w ** 5) * Math.exp(-1.25 * (wp / w) ** 4) * Math.pow(3.3, r) * gain * gain;
      m0 += S * dw;
      const k = (w * w) / G;
      mss += k * k * S * dw;
    }
    this.stats.hs = 4 * Math.sqrt(m0);
    this.stats.tp = (Math.PI * 2) / wp;
    W.uMss.value = Math.min(mss * 1.1 + 0.0004, 0.12);
  }

  update(t: number, dt: number) {
    if (this.stale) this.spectrum();
    const r = this.renderer, f = this.pFFT.uniforms;
    let [src, dst] = this.ping;
    this.pEvolve.uniforms.uT.value = t % 600;
    this.pEvolve.render(r, src);
    for (let axis = 1; axis >= 0; axis--) {
      f.uHoriz.value = axis;
      for (let s = 1; s <= this.stages; s++) {
        f.uSize.value = 1 << s; f.uA.value = src.textures[0]; f.uB.value = src.textures[1];
        this.pFFT.render(r, dst);
        [src, dst] = [dst, src];
      }
    }
    const prev = this.disp[this.flip], next = this.disp[1 - this.flip], m = this.pDisp.uniforms;
    this.flip = 1 - this.flip;
    m.uA.value = src.textures[0]; m.uB.value = src.textures[1]; m.uPrev.value = prev.texture; m.uLambda.value = this.state.choppy; m.uDt.value = this.begun ? dt : 10;
    this.begun = true;
    for (let c = 0; c < 3; c++) {
      m.uC.value = c;
      autoMips(next, c === 2);
      autoMips(this.deriv, c === 2);
      this.pDisp.render(r, next, c);
      this.pDeriv.render(r, this.deriv, c);
    }
    W.uDisp.value = next.texture;
    W.uDeriv.value = this.deriv.texture;
  }

  dispose() {
    this.gauss.dispose();
    for (const t of [this.h0, ...this.ping, ...this.disp, this.deriv]) t.dispose();
    for (const p of [this.pSpec, this.pEvolve, this.pFFT, this.pDisp, this.pDeriv]) p.dispose();
  }
}
