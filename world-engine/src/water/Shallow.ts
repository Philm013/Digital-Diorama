import * as THREE from 'three';
import { clamp } from '../core/util.ts';
import { W } from './field.ts';
import { Pass, target, type GpuPowers } from './gpu.ts';

/**
 * Moving water: a shallow-water solver on a staggered grid (after Chentanez and Müller, 2010). It carries its momentum
 * along, falls down its own slope, rubs over its bed and keeps its mass, over the real land and the rocks in it: so
 * rapids, eddies, standing waves, plunge pools and the run-up of surf come out of the water itself.
 */

/** what happens at a cell: nothing special, water may leave here, a river comes in here, or the sea lies beyond */
export const EDGE = { none: 0, out: 1, in: 2, sea: 3 } as const;

export interface FlowConfig {
  nx: number; nz: number; dx: number; x0: number; z0: number;
  /** for each cell (four numbers): the level kept there (m), the way it is pushed (m/s along x and z), and its EDGE */
  edges: Float32Array;
  /** for each cell: the level the water finds when it is left alone (far below the bed where there is none) */
  level: Float32Array;
  /** how fast it finds that level (1/s): this is what fills a hole dug below the water */
  seep: number;
  /** how fast it soaks into land that lies above that level (m/s) */
  soak: number;
  /** how rough the bed is (Manning's n) */
  friction: number;
  /** water that falls in from above, such as a waterfall: x, z, radius (m), m³/s */
  sources: [number, number, number, number][];
  /** waves that come in from the sea: height (m), period (s), change along the shore (rad/m), phase */
  waves: [number, number, number, number][];
  /** foam where water meets water, where it starts to, where it shoots, where it stands steep */
  foam: [number, number, number, number];
  foamDecay: number; wetDecay: number;
  /** the deepest water (m): it sets how large a step can be taken */
  deepest: number;
  /** it stands deeper when it runs more strongly */
  swells?: boolean;
}

const HEAD = /* glsl */ `
uniform sampler2D uS, uBed, uEdge; uniform ivec2 uN; uniform float uDx, uDt, uT, uPush; uniform vec4 uWaves[4]; uniform vec2 uOrg;
const float G = 9.81, EPS = .004;
vec4 S(ivec2 p) { return texelFetch(uS, clamp(p, ivec2(0), uN - 1), 0); }
float B(ivec2 p) { return texelFetch(uBed, clamp(p, ivec2(0), uN - 1), 0).r; }
float incoming(float along) { float e = 0.; for (int i = 0; i < 4; i++) e += uWaves[i].x * cos(uWaves[i].z * along - uWaves[i].y * uT + uWaves[i].w); return e; }
`;

const VELOCITY = /* glsl */ `${HEAD}
uniform float uFric;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 n = vec2(uN), pc = vec2(c) + .5; float k = uDt / uDx;
  vec4 s = S(c), r = S(c + ivec2(1, 0)), t = S(c + ivec2(0, 1)), l = S(c + ivec2(-1, 0)), d = S(c + ivec2(0, -1));
  float b = B(c), br = B(c + ivec2(1, 0)), bt = B(c + ivec2(0, 1));
  vec2 vu = vec2(s.y, .25 * (s.z + r.z + d.z + S(c + ivec2(1, -1)).z));
  vec2 vw = vec2(.25 * (s.y + t.y + l.y + S(c + ivec2(-1, 1)).y), s.z);
  float u = texture(uS, (pc - vu * k) / n).y, w = texture(uS, (pc - vw * k) / n).z;
  float H = b + s.x, Hr = br + r.x, Ht = bt + t.x;
  u -= G * k * (Hr - H); w -= G * k * (Ht - H);
  bool dc = s.x <= EPS, dr = r.x <= EPS, dt_ = t.x <= EPS;
  if ((dc && dr) || (dc && b > Hr) || (dr && br > H)) u = 0.;
  if ((dc && dt_) || (dc && b > Ht) || (dt_ && bt > H)) w = 0.;
  float hu = max(.5 * (s.x + r.x), .025), hw = max(.5 * (s.x + t.x), .025), gn = G * uFric * uFric;
  u /= 1. + uDt * gn / pow(hu, 1.3333) * length(vu); w /= 1. + uDt * gn / pow(hw, 1.3333) * length(vw);
  float lim = .24 / k; u = clamp(u, -lim, lim); w = clamp(w, -lim, lim);
  vec4 e = texelFetch(uEdge, c, 0);
  if (e.a > 1.5 && e.a < 2.5 && s.x > EPS) { u = e.g * uPush; w = e.b * uPush; }
  o0 = vec4(s.x, u, w, s.w);
}`;

const DEPTH = /* glsl */ `${HEAD}
uniform sampler2D uLevelMap; uniform vec4 uSrc[3], uPoke[6], uFoam; uniform float uDecay, uSeep, uSoak, uFull;
/** the speed across an outer wall of the grid (\`side\` is -1 at its low end, 1 at its high end): none, but at a mouth */
float wall(float edge, float own, float push, float side) { return edge < .5 ? 0. : edge > 1.5 ? push * uPush : side * max(own * side, 0.); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 n = vec2(uN), pc = vec2(c) + .5, p = uOrg + pc * uDx; float k = uDt / uDx;
  vec4 s = S(c), l = S(c + ivec2(-1, 0)), r = S(c + ivec2(1, 0)), d = S(c + ivec2(0, -1)), t = S(c + ivec2(0, 1)), e = texelFetch(uEdge, c, 0);
  float b = B(c), h = s.x, ul = l.y, ur = s.y, wb = d.z, wt = s.z, hl = l.x, hr = r.x, hb = d.x, ht = t.x;
  // the grid ends in walls, but for the mouths of rivers and the open sea; waves come in as the sea beyond would push them
  bool sea = e.a > 2.5; float still = max(e.r - b, .3), rise = b + h - e.r, sw = sqrt(G / still);
  if (c.x == 0) { hl = h; ul = sea ? clamp(sw * (2. * incoming(p.y) - rise), -3., 3.) : wall(e.a, s.y, e.g, -1.); }
  if (c.x == uN.x - 1) { hr = h; ur = sea ? -clamp(sw * (2. * incoming(p.y) - rise), -3., 3.) : wall(e.a, l.y, e.g, 1.); }
  if (c.y == 0) { hb = h; wb = sea ? clamp(sw * (2. * incoming(p.x) - rise), -3., 3.) : wall(e.a, s.z, e.b, -1.); }
  if (c.y == uN.y - 1) { ht = h; wt = sea ? -clamp(sw * (2. * incoming(p.x) - rise), -3., 3.) : wall(e.a, d.z, e.b, 1.); }
  float hn = h - k * ((ur > 0. ? ur * h : ur * hr) - (ul > 0. ? ul * hl : ul * h) + (wt > 0. ? wt * h : wt * ht) - (wb > 0. ? wb * hb : wb * h));
  if (e.a > .5 && !sea) hn = mix(hn, max(e.r - b, 0.) * uFull, .15);
  float rest = (texelFetch(uLevelMap, c, 0).r - b) * uFull;
  // (what runs or splashes onto land that lies above the water soaks away)
  hn += rest > 0. ? (rest - hn) * uSeep * uDt : -min(hn, uSoak * uDt);
  for (int i = 0; i < 3; i++) if (uSrc[i].z > 0.) { float q = length(p - uSrc[i].xy) / uSrc[i].z; if (q < 1.) hn += uDt * uSrc[i].w * (1. - q * q) * .6366 / (uSrc[i].z * uSrc[i].z); }
  for (int i = 0; i < 6; i++) if (uPoke[i].z > 0. && h > .02) { vec2 o = (p - uPoke[i].xy) / uPoke[i].z; float q = dot(o, o); if (q < 9.) hn += uPoke[i].w * (1. - q) * exp(-q) * min(h * 2., 1.); }
  hn = clamp(hn, 0., 60.);
  vec2 v = .5 * vec2(ul + ur, wb + wt); float sp = length(v);
  float f = texture(uS, (pc - v * k) / n).w, dv = (ur - ul + wt - wb) / uDx;
  float H = b + h, eR = r.x > EPS ? B(c + ivec2(1, 0)) + r.x : H, eL = l.x > EPS ? B(c + ivec2(-1, 0)) + l.x : H;
  float eT = t.x > EPS ? B(c + ivec2(0, 1)) + t.x : H, eB = d.x > EPS ? B(c + ivec2(0, -1)) + d.x : H;
  float steep = length(vec2(eR - eL, eT - eB)) / (2. * uDx), fr = sp / sqrt(G * max(h, .07));
  float curl = abs((r.z - l.z) - (t.y - d.y)) / (2. * uDx);
  float src = uFoam.x * max(-dv - uFoam.y, 0.) + uFoam.z * smoothstep(.7, 1.6, fr) * smoothstep(.5, 2.4, sp) + uFoam.w * smoothstep(.12, .55, steep) * min(sp, 2.) + .16 * smoothstep(1.6, 5., curl) * min(sp, 1.);
  if (e.a > .5 && !sea) src = 0.;
  f = clamp((f + uDt * src * (1. - f)) * exp(-uDt * uDecay), 0., 1.); if (hn < EPS) f *= .97;
  o0 = vec4(hn, s.y, s.z, f);
}`;

/** what the solver holds, as a smooth surface to draw, carried a little way over the dry land at its edge */
const SURFACE = /* glsl */ `${HEAD}
uniform sampler2D uPrev; uniform float uWetK;
float E(ivec2 p, float self) { vec4 q = S(p); return q.x > EPS ? B(p) + q.x : self; }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec4 s = S(c); float b = B(c); float se = 0., sw = 0., sn = 0., nw = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    ivec2 q = c + ivec2(x, y); vec4 a = S(q); if (a.x <= EPS) continue; float d2 = float(x * x + y * y), g = exp(-d2 * .45), e = B(q) + a.x;
    se += g * e; sw += g; if (d2 < 2.5) { sn += g * e; nw += g; }
  }
  float eta; bool wet = s.x > EPS;
  if (wet) eta = mix(b + s.x, sn / max(nw, 1e-4), .62); else if (sw > 0.) eta = min(se / sw, b - .015); else eta = texelFetch(uBed, c, 0).g - .7;
  float me = b + s.x; if (!wet) me = eta;
  vec2 g = vec2(E(c + ivec2(1, 0), me) - E(c + ivec2(-1, 0), me), E(c + ivec2(0, 1), me) - E(c + ivec2(0, -1), me)) / (2. * uDx);
  vec2 v = .5 * vec2(s.y + S(c + ivec2(-1, 0)).y, s.z + S(c + ivec2(0, -1)).z);
  float w = max(texelFetch(uPrev, c, 0).a * uWetK, smoothstep(.003, .02, s.x));
  o0 = vec4(eta, wet ? s.x : 0., s.w, w);
  o1 = vec4(wet ? v : vec2(0.), clamp(g, -1.6, 1.6));
}`;

const INIT = /* glsl */ `uniform sampler2D uBed, uLevelMap;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); o0 = vec4(max(texelFetch(uLevelMap, c, 0).r - texelFetch(uBed, c, 0).r, 0.), 0., 0., 0.); }`;

export class ShallowWater {
  readonly cfg: FlowConfig;
  /** the strength of its rivers and its surf: 1 as the land makes them */
  force = 1;
  private renderer: THREE.WebGLRenderer;
  private state: THREE.WebGLRenderTarget[];
  private surf: THREE.WebGLRenderTarget[];
  private maps: THREE.DataTexture[];
  private pV: Pass;
  private pH: Pass;
  private pS: Pass;
  private pI: Pass;
  private a = 0;
  private s = 0;
  private time = 0;
  private acc = 0;
  private readonly dt: number;
  private pokes = Array.from({ length: 6 }, () => new THREE.Vector4());
  private nPoke = 0;
  /** steps still to be taken before the water has settled into its course */
  private warm = 0;

  constructor(renderer: THREE.WebGLRenderer, cfg: FlowConfig, bed: THREE.Texture, gpu: GpuPowers) {
    this.renderer = renderer;
    this.cfg = cfg;
    const { nx, nz, dx } = cfg, type = gpu.floatLinear ? THREE.FloatType : THREE.HalfFloatType;
    // a wave may not cross more than half a cell in a step
    this.dt = Math.min(1 / 60, (0.5 * dx) / Math.sqrt(9.81 * Math.max(cfg.deepest, 0.5)));
    this.state = [0, 1].map(() => target(nx, nz, { type }));
    this.surf = [0, 1].map(() => target(nx, nz, { type: THREE.HalfFloatType, count: 2 }));
    const map = (data: Float32Array, format: THREE.PixelFormat) => { const t = new THREE.DataTexture(data, nx, nz, format, THREE.FloatType); t.needsUpdate = true; return t; };
    this.maps = [map(cfg.edges, THREE.RGBAFormat), map(cfg.level, THREE.RedFormat)];
    const four = <T>(v: T[], n: number, make: (q?: T) => THREE.Vector4) => Array.from({ length: n }, (_, i) => make(v[i]));
    const waves = four(cfg.waves, 4, (w) => (w ? new THREE.Vector4(w[0], (Math.PI * 2) / w[1], w[2], w[3]) : new THREE.Vector4()));
    const base = {
      uBed: { value: bed }, uEdge: { value: this.maps[0] }, uN: { value: new THREE.Vector2(nx, nz) }, uDx: { value: dx }, uDt: { value: this.dt }, uPush: { value: 1 },
      uWaves: { value: waves }, uT: { value: 0 }, uOrg: { value: new THREE.Vector2(cfg.x0, cfg.z0) }, uS: { value: null as THREE.Texture | null },
    };
    this.pV = new Pass(VELOCITY, { ...base, uFric: { value: cfg.friction } });
    this.pH = new Pass(DEPTH, {
      ...base, uLevelMap: { value: this.maps[1] }, uSeep: { value: cfg.seep }, uSoak: { value: cfg.soak }, uFull: { value: 1 }, uSrc: { value: four(cfg.sources, 3, (q) => (q ? new THREE.Vector4(...q) : new THREE.Vector4())) },
      uPoke: { value: this.pokes }, uFoam: { value: new THREE.Vector4(...cfg.foam) }, uDecay: { value: cfg.foamDecay },
    });
    this.pS = new Pass(SURFACE, { ...base, uPrev: { value: null }, uWetK: { value: 1 } }, { outputs: 2 });
    this.pI = new Pass(INIT, { uBed: base.uBed, uLevelMap: { value: this.maps[1] } });
    this.reset();
  }

  /** fills the land to its levels and lets the water find its course over the next moments (`steps` of a sixtieth of a second) */
  reset(steps = 700) {
    this.pI.render(this.renderer, this.state[this.a]);
    this.warm = steps;
    this.publish(1); this.publish(1);
  }

  /** pushes the water aside at a point: a hump of no mass that runs off as waves */
  poke(x: number, z: number, r: number, amp: number) {
    if (this.nPoke < 6) this.pokes[this.nPoke++].set(x, z, Math.max(r, this.cfg.dx * 1.6), amp);
  }

  private step() {
    const r = this.renderer, v = this.pV.uniforms, h = this.pH.uniforms;
    this.time += this.dt;
    v.uT.value = this.time;
    v.uS.value = this.state[this.a].texture;
    this.pV.render(r, this.state[1 - this.a]);
    this.a = 1 - this.a;
    h.uS.value = this.state[this.a].texture;
    this.pH.render(r, this.state[1 - this.a]);
    this.a = 1 - this.a;
    if (this.nPoke) { for (const p of this.pokes) p.set(0, 0, 0, 0); this.nPoke = 0; }
  }

  private publish(dt: number) {
    const next = 1 - this.s, u = this.pS.uniforms;
    u.uS.value = this.state[this.a].texture;
    u.uPrev.value = this.surf[this.s].textures[0];
    u.uWetK.value = Math.exp(-dt / this.cfg.wetDecay);
    this.pS.render(this.renderer, this.surf[next]);
    this.s = next;
    W.uSurfA.value = this.surf[next].textures[0];
    W.uSurfB.value = this.surf[next].textures[1];
  }

  update(dt: number) {
    const { cfg, force: q } = this;
    this.pV.uniforms.uPush.value = Math.pow(Math.max(q, 0.02), 0.6);
    const src = this.pH.uniforms.uSrc.value as THREE.Vector4[], waves = this.pV.uniforms.uWaves.value as THREE.Vector4[];
    cfg.sources.forEach((s, i) => { if (i < 3) src[i].w = s[3] * q; });
    cfg.waves.forEach((w, i) => { if (i < 4) waves[i].x = w[0] * q; });
    if (cfg.swells) this.pH.uniforms.uFull.value = Math.pow(Math.max(q, 0.05), 0.5);
    if (this.warm > 0) { const n = Math.min(this.warm, 60); this.warm -= n; for (let i = 0; i < n; i++) this.step(); }
    this.acc = Math.min(this.acc + dt, this.dt * 8);
    while (this.acc >= this.dt) { this.step(); this.acc -= this.dt; }
    this.publish(dt);
  }

  dispose() {
    for (const t of [...this.state, ...this.surf, ...this.maps]) t.dispose();
    for (const p of [this.pV, this.pH, this.pS, this.pI]) p.dispose();
  }
}

/** a grid over a box for the solver: fine enough for its streams, small enough for the graphics card */
export function gridFor(width: number, depth: number, most: number, finest = 0.2) {
  const dx = Math.max(finest, Math.sqrt((width * depth) / most)), nx = clamp(Math.round(width / dx), 8, 1024), nz = clamp(Math.round(depth / dx), 8, 1024);
  return { nx, nz, dx: width / nx, dz: depth / nz };
}
