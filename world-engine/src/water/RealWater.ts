import * as THREE from 'three';
import { AIR, MANY_LEVELS } from '../core/air.ts';
import type { Quality } from '../core/types.ts';
import { clamp, smoothstep } from '../core/util.ts';
import { NO_WATER } from '../land/Terrain.ts';
import { type Basin } from './basin.ts';
import { carried, cellsOf, type Filled } from './cells.ts';
import { Bed } from './Bed.ts';
import { Caustics } from './Caustics.ts';
import { blank, W } from './field.ts';
import { drawFoam } from './foam.ts';
import { compute, gpuPowers, type GpuPowers } from './gpu.ts';
import { cleared, thinned, WAVES, type WaterLook } from './looks.ts';
import { Ocean } from './Ocean.ts';
import { Probe, type Afloat } from './Probe.ts';
import { Rings } from './Rings.ts';
import { EDGE, gridFor, ShallowWater, type FlowConfig } from './Shallow.ts';
import { Sheet } from './Sheet.ts';

/** (`see`: 0..1, how far the water is cleared for somebody at work on its bed) */
export interface WaterDials { look: WaterLook; clarity?: number; waves?: number; flow?: number; see?: number }
export interface WaterFrame {
  dt: number; time: number; eye: THREE.Vector3;
  /** wind (m/s) and the way it blows (radians, 0 toward +z) */
  wind: number; heading: number;
  rain: number; night: number;
  sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight;
  /** the sides of the box stand free in the air, with no walls round them */
  free: boolean;
}

const G = 9.81;
const half = THREE.DataUtils.toHalfFloat;
/** things whose shape parts the water: closed and solid, not leaves, glass or cloth */
const parts = (m: THREE.Mesh) => {
  const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
  return m.isMesh && m.visible && !(m as THREE.SkinnedMesh).isSkinnedMesh && mat && !mat.transparent && !mat.alphaTest && mat.side !== THREE.DoubleSide && !/leaf|leaves|foliage|water|foam|glass|glow|sway/i.test(`${mat.name} ${m.name}`);
};

/**
 * Water as a body: waves that the wind raises, a current that finds its way over the land and round the rocks in it,
 * surf that runs up a beach, rings from whatever touches it, the light that all of these gather on the bed, and the
 * surface and the cut sides through which it is seen. One world at a time has it, for its uniforms are shared.
 */
export class RealWater {
  readonly sheet: Sheet;
  readonly gpu: GpuPowers;
  /** the land runs on all round the eye */
  around = false;
  private renderer: THREE.WebGLRenderer;
  private quality: Quality;
  private foam: THREE.WebGLRenderTarget;
  private ocean: Ocean;
  private rings: Rings;
  private caustics: Caustics;
  private probe: Probe;
  private bed: Bed | null = null;
  private flow: ShallowWater | null = null;
  private maps: THREE.DataTexture[] = [];
  private basin: Basin | null = null;
  private dials: WaterDials;
  private plan = '';
  private frame = 0;
  private wind = -1;
  private heading = 0;
  private drops = 0;
  /** the greatest depth of the water in its box (m) */
  private deepest = 1;

  /** whether this graphics card can draw it */
  static runs(renderer: THREE.WebGLRenderer) { const g = gpuPowers(renderer); return g.float && !!renderer.extensions.get('OES_texture_float_linear') && renderer.capabilities.maxVertexTextures >= 6; }

  constructor(renderer: THREE.WebGLRenderer, quality: Quality, look: WaterLook) {
    this.renderer = renderer; this.quality = quality; this.dials = { look };
    this.gpu = gpuPowers(renderer);
    const high = quality === 'high';
    let foam!: THREE.WebGLRenderTarget;
    compute(renderer, () => { foam = drawFoam(renderer, high ? 1024 : 768); });
    this.foam = foam;
    this.ocean = new Ocean(renderer, high ? 256 : 128, this.gpu.floatLinear);
    this.caustics = new Caustics(renderer, high ? 1024 : 768, high ? 256 : 192);
    this.probe = new Probe(renderer);
    let rings!: Rings;
    compute(renderer, () => { rings = new Rings(renderer, high ? 512 : 384); });
    this.rings = rings;
    // (the finest pictures are drawn with a mirror picture of the world above; the others look for what they mirror in what is already drawn)
    this.sheet = new Sheet(foam.texture, high ? 12 : 8, high ? 24 : 16);
    this.sheet.group.name = 'real-water';
  }

  /* ---------------- the land it lies in ---------------- */

  /** lays the water into a piece of land */
  fill(b: Basin, solids: THREE.Object3D[]) {
    const [x0, z0, w, d] = b.rect, high = this.quality === 'high', large = Math.max(w, d) > 130;
    const surf = this.surfSide(b), stream = !!b.levels && this.streams(b), moving = !large && (this.dials.flow ?? 1) > 0.01 && (!!b.river || surf >= 0 || stream);
    const grid = gridFor(w, d, moving ? (high ? 90000 : 45000) : high ? 160000 : 90000, moving ? 0.16 : 0.2);
    // the same water in the same land keeps its course: only its bed is looked at again
    const plan = JSON.stringify([b.rect, !!b.levels, surf, grid, this.around, moving && [b.level, b.river && Array.from(b.river.mouths).join(''), stream && this.sumOf(b.levels!)], this.dials.look.waves]);
    const same = plan === this.plan && !!this.bed;
    this.basin = b;
    W.uLevel.value = b.level;
    const level = this.levelCells(b, grid.nx, grid.nz);
    if (!same) {
      this.plan = plan;
      this.drain();
      compute(this.renderer, () => {
        this.bed = new Bed(this.renderer, grid.nx, grid.nz, b.rect, b.ground, this.reach(b, level, large), this.gpu);
        this.bed.capture(this.solid(solids));
        if (moving) {
          this.flow = new ShallowWater(this.renderer, b.river ? this.riverIn(b, grid, level) : stream ? this.streamIn(b, grid, level) : this.surfIn(b, grid, level, surf), this.bed.rt.texture, this.gpu);
          this.flow.force = this.force;
          W.uSurfRect.value.set(x0, z0, w, d);
          W.uSurfOn.value = 1;
        }
      });
      const size = Math.max(w, d);
      compute(this.renderer, () => this.rings.reset(size <= 48 ? size + 0.5 : high ? 40 : 32));
      this.probe.reset();
      this.shape(b, large);
    } else { this.bed!.setGround(b.ground); this.bed!.setLevels(this.reach(b, level, large)); this.recast(solids); }
    this.sheet.surface.uniforms.uDry.value = b.levels && !this.flow ? 1 : 0;
    if (b.levels && !this.flow) this.chart(b);
    W.uDeep.value = b.level - 3;
    if (!this.around) { this.deepest = 0; b.ground.data.forEach((h, k) => { this.deepest = Math.max(this.deepest, (b.levels ? b.levels[k] : b.level) - h); }); }
    this.tune();
  }

  /** the land's heights changed under a brush */
  follow(b: Basin, solids: THREE.Object3D[]) { this.basin = b; this.bed?.setGround(b.ground); this.recast(solids); if (b.levels && !this.flow) this.chart(b); }
  /** something that stands in the water was set down, moved or taken away */
  recast(solids: THREE.Object3D[]) { const bed = this.bed; if (bed) compute(this.renderer, () => bed.capture(this.solid(solids))); }

  private solid(roots: THREE.Object3D[]) {
    const [x0, z0, w, d] = this.basin!.rect, out: THREE.Mesh[] = [], box = new THREE.Box3(), high = this.top + 2.5;
    for (const r of roots) {
      r.updateWorldMatrix(true, true);
      r.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!parts(m)) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        if ((m as THREE.InstancedMesh).isInstancedMesh) { out.push(m); return; }
        box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
        if (box.max.x > x0 && box.min.x < x0 + w && box.max.z > z0 && box.min.z < z0 + d && box.min.y < high) out.push(m);
      });
    }
    return out;
  }
  /** the highest level anywhere in it */
  private get top() { const b = this.basin!; if (!b.levels) return b.level; let t = -1e4; for (const l of b.levels) if (l > t) t = l; return t; }

  /** the level of the water in each cell of a grid over the land */
  private levelCells(b: Basin, nx: number, nz: number) {
    const out = new Float32Array(nx * nz).fill(b.levels ? -1e4 : b.level);
    if (b.levels) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const g = b.ground, k = Math.round(((j + 0.5) / nz) * (g.nz - 1)) * g.nx + Math.round(((i + 0.5) / nx) * (g.nx - 1));
      if (b.levels[k] > NO_WATER) out[j * nx + i] = b.levels[k];
    }
    return out;
  }

  /** the level up to which things stand in water: in a small place, also where only a wave may reach them */
  private reach(b: Basin, level: Float32Array, large: boolean) { return b.levels && !large ? level.map((l) => (l < -1e3 ? b.level : l)) : level; }

  /** the side from which the open sea rolls in: the one where most of the edge is under water, and the deepest */
  private surfSide(b: Basin): number {
    if (b.river || this.dials.look.waves === 'inland') return -1;
    const { data, nx, nz } = b.ground, under = (k: number) => (b.levels && b.levels[k] <= NO_WATER ? 0 : b.level - data[k]);
    let best = -1, deepest = 0.35, dry = false;
    for (let s = 0; s < 4; s++) {
      const n = s < 2 ? nz : nx;
      let wet = 0, deep = 0;
      for (let q = 0; q < n; q++) { const h = under(s === 0 ? q * nx : s === 1 ? q * nx + nx - 1 : s === 2 ? q : (nz - 1) * nx + q); if (h > 0.05) { wet++; deep += h; } }
      if (wet < n * 0.3) dry = true;
      if (wet > n * 0.7 && deep / wet > deepest) { deepest = deep / wet; best = s; }
    }
    // (water that reaches every side has no beach to run up)
    return dry ? best : -1;
  }

  /** whether water that stands at many levels runs from one to the next (or lies in separate pools) */
  private streams(b: Basin) { if (b.flow) for (let k = 0; k < b.flow.length; k += 2) if (Math.abs(b.flow[k]) + Math.abs(b.flow[k + 1]) > 0.15) return true; return false; }
  /** a number that tells one set of levels from another */
  private sumOf(levels: Float32Array) { let a = 7; for (let k = 0; k < levels.length; k++) a = (Math.imul(a, 31) + Math.round(levels[k] * 50)) | 0; return a; }
  /** how strongly its rivers run and its surf breaks */
  private get force() { return Math.max(0.05, this.dials.flow ?? 1); }

  private config(b: Basin, g: { nx: number; nz: number; dx: number }, level: Float32Array): FlowConfig {
    let deepest = 0.5;
    b.ground.data.forEach((h, k) => { deepest = Math.max(deepest, (b.levels ? b.levels[k] : b.level) - h); });
    return { nx: g.nx, nz: g.nz, dx: g.dx, x0: b.rect[0], z0: b.rect[1], edges: new Float32Array(g.nx * g.nz * 4), level, seep: 0.05, soak: 0.008, friction: 0.04, sources: [], waves: [], foam: [1, 0.3, 1.05, 1.15], foamDecay: 0.48, wetDecay: 6, deepest };
  }

  /** a river: it comes in where the land is higher, and its surface falls a little on its way across (as much above its level at one end as below it at the other) */
  private riverIn(b: Basin, g: { nx: number; nz: number; dx: number }, level: Float32Array): FlowConfig {
    const r = b.river!, cfg = this.config(b, g, level), { nx, nz } = g, speed = 0.65;
    let deep = 0, n = 0;
    const at = (i: number, j: number) => Math.round(((j + 0.5) / nz) * (r.nz - 1)) * r.nx + Math.round(((i + 0.5) / nx) * (r.nx - 1));
    for (let k = 0; k < r.body.length; k++) if (r.body[k]) { const i = k % r.nx, j = Math.floor(k / r.nx); deep += b.level - b.ground.data[Math.round((j / (r.nz - 1)) * (b.ground.nz - 1)) * b.ground.nx + Math.round((i / (r.nx - 1)) * (b.ground.nx - 1))]; n++; }
    deep = Math.max(0.15, deep / Math.max(n, 1));
    const fall = Math.min(0.35, ((cfg.friction * speed) ** 2 / Math.pow(deep, 4 / 3)) * Math.max(b.rect[2], b.rect[3]) * 1.2);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, c = at(i, j);
      if (r.body[c]) level[k] = b.level + fall * (r.pull[c] - 0.5);
      const side = Math.min(i, nx - 1 - i, j, nz - 1 - j);
      if (side > 4) continue;
      // (a strip along the edge belongs to the mouth it lies in front of)
      const ei = side === i ? 0 : side === nx - 1 - i ? nx - 1 : i, ej = side === i || side === nx - 1 - i ? j : side === j ? 0 : nz - 1, m = r.mouths[at(ei, ej)];
      if (m === 1) cfg.edges.set([b.level + fall / 2, ei === 0 ? speed : ei === nx - 1 ? -speed : 0, ei > 0 && ei < nx - 1 ? (ej === 0 ? speed : -speed) : 0, EDGE.in], k * 4);
      else if (m === 2 && side === 0) cfg.edges.set([b.level - fall / 2, 0, 0, EDGE.out], k * 4);
    }
    return cfg;
  }

  /** a stream that falls from one level to the next: it comes in and leaves where the land's own water crosses its edge, and swells when it runs more strongly */
  private streamIn(b: Basin, g: { nx: number; nz: number; dx: number }, level: Float32Array): FlowConfig {
    const cfg = this.config(b, g, level), { nx, nz } = g, { data, nx: gx, nz: gz } = b.ground, L = b.levels!, flow = b.flow!;
    Object.assign(cfg, { swells: true, friction: 0.042, foam: [0.95, 0.33, 1.02, 1.2], foamDecay: 0.52, wetDecay: 5 });
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const side = Math.min(i, nx - 1 - i, j, nz - 1 - j);
      if (side > 4) continue;
      const ei = side === i ? 0 : side === nx - 1 - i ? nx - 1 : i, ej = side === i || side === nx - 1 - i ? j : side === j ? 0 : nz - 1;
      const k = Math.round(((ej + 0.5) / nz) * (gz - 1)) * gx + Math.round(((ei + 0.5) / nx) * (gx - 1)), ix = ei === 0 ? 1 : ei === nx - 1 ? -1 : 0, iz = ix ? 0 : ej === 0 ? 1 : -1;
      if (!(L[k] > data[k] + 0.03)) continue;
      const into = flow[k * 2] * ix + flow[k * 2 + 1] * iz, v = clamp(into, 0.35, 1.6);
      if (into > 0.03) cfg.edges.set([L[k], ix * v, iz * v, EDGE.in], (j * nx + i) * 4);
      else if (into < -0.03 && side === 0) cfg.edges.set([L[k], 0, 0, EDGE.out], (j * nx + i) * 4);
    }
    return cfg;
  }

  /** a beach: waves roll in from the sea beyond one side, break as the bed rises, and run up the sand */
  private surfIn(b: Basin, g: { nx: number; nz: number; dx: number }, level: Float32Array, side: number): FlowConfig {
    const cfg = this.config(b, g, level), { nx, nz } = g;
    Object.assign(cfg, { seep: 0.012, soak: 0.005, friction: 0.022, foam: [1.1, 0.3, 1, 1.9], foamDecay: 0.34, wetDecay: 7, waves: [[0.2, 7.6, 0.05, 0], [0.09, 5.3, -0.11, 1.7], [0.045, 12.4, 0.02, 4]] });
    const n = side < 2 ? nz : nx;
    for (let q = 0; q < n; q++) cfg.edges.set([b.level, 0, 0, EDGE.sea], (side === 0 ? q * nx : side === 1 ? q * nx + nx - 1 : side === 2 ? q : (nz - 1) * nx + q) * 4);
    return cfg;
  }

  /** water at many levels: its surface, foam, flow and slope as pictures, carried on a little way under the dry land beside it */
  private chart(b: Basin) {
    const { nx, nz, data } = b.ground, L = b.levels!, n = nx * nz, [x0, z0, w, d] = b.rect, dx = w / (nx - 1), dz = d / (nz - 1);
    const a = new Uint16Array(n * 4), f = new Uint16Array(n * 4), sheet = carried(b as Filled);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, deep = L[k] > NO_WATER ? Math.max(0, L[k] - data[k]) : 0, vx = b.flow?.[k * 2] ?? 0, vz = b.flow?.[k * 2 + 1] ?? 0, v = Math.hypot(vx, vz);
      const l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), u = Math.max(0, j - 1), e = Math.min(nz - 1, j + 1), sx = (sheet[j * nx + r] - sheet[j * nx + l]) / ((r - l) * dx), sz = (sheet[e * nx + i] - sheet[u * nx + i]) / ((e - u) * dz);
      // white water where it shoots down a steep bed
      const foam = deep > 0.02 ? smoothstep(0.65, 1.5, v / Math.sqrt(G * Math.max(deep, 0.07))) * smoothstep(0.6, 2.2, v) * 0.85 + smoothstep(0.05, 0.3, Math.hypot(sx, sz)) * 0.4 * Math.min(v, 1) : 0;
      a.set([half(sheet[k]), half(deep), half(Math.min(foam, 1)), half(deep > 0.01 ? 1 : 0)], k * 4);
      f.set([half(deep > 0 ? vx : 0), half(deep > 0 ? vz : 0), half(clamp(deep > 0 ? sx : 0, -1, 1)), half(clamp(deep > 0 ? sz : 0, -1, 1))], k * 4);
    }
    this.maps.forEach((t) => t.dispose());
    this.maps = [a, f].map((v) => { const t = new THREE.DataTexture(v, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; });
    W.uSurfA.value = this.maps[0]; W.uSurfB.value = this.maps[1];
    W.uSurfRect.value.set(x0 - dx / 2, z0 - dz / 2, w + dx, d + dz);
    W.uSurfOn.value = 1;
    if (this.laid(b)) this.sheet.beyondRings(cellsOf(b as Filled, this.quality === 'high' ? 3.84 : 3.2));
  }
  /** whether its surface lies on the land's own points beyond the rings round the eye: in a large land with water at many levels */
  private laid(b: Basin) { return !!b.levels && !this.around && Math.max(b.rect[2], b.rect[3]) > 130; }

  /** the surface over the land, and its cut sides */
  private shape(b: Basin, large: boolean) {
    const [x0, z0, w, d] = b.rect, { data, nx, nz } = b.ground, box = { minX: x0, minZ: z0, maxX: x0 + w, maxZ: z0 + d }, high = this.quality === 'high';
    const ground = (x: number, z: number) => {
      const fx = clamp(((x - x0) / w) * (nx - 1), 0, nx - 1.001), fz = clamp(((z - z0) / d) * (nz - 1), 0, nz - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
      return (data[k] * (1 - u) + data[k + 1] * u) * (1 - v) + (data[k + nx] * (1 - u) + data[k + nx + 1] * u) * v;
    };
    W.uSurfFade.value = this.around && !b.levels ? 6 : 0;
    const laid = this.laid(b);
    if (this.around || large) this.sheet.spread(high ? 0.12 : 0.2, this.around ? 9 : laid ? (high ? 5 : 4) : 7, this.around ? null : box, high ? 48 : 40, laid);
    else this.sheet.fill(box, Math.max(high ? 0.14 : 0.2, Math.sqrt((w * d) / (high ? 90000 : 45000))), () => true);
    if (this.around) { this.sheet.wall([]); return; }
    const step = Math.max(0.2, Math.max(w, d) / 400), run = (sx: number, sz: number, ex: number, ez: number, ox: number, oz: number) => {
      const n = Math.round(Math.hypot(ex - sx, ez - sz) / step);
      return { nx: ox, nz: oz, points: Array.from({ length: n + 1 }, (_, i) => { const x = sx + ((ex - sx) * i) / n, z = sz + ((ez - sz) * i) / n; return { x, z, ground: ground(x, z) }; }) };
    };
    this.sheet.wall([run(box.minX, box.minZ, box.minX, box.maxZ, -1, 0), run(box.minX, box.maxZ, box.maxX, box.maxZ, 0, 1), run(box.maxX, box.maxZ, box.maxX, box.minZ, 1, 0), run(box.maxX, box.minZ, box.minX, box.minZ, 0, -1)]);
  }

  /* ---------------- how it looks and moves ---------------- */

  set(d: WaterDials) {
    const was = this.dials;
    this.dials = d;
    if (was.look.waves !== d.look.waves || was.waves !== d.waves) this.wind = -1;
    if (this.flow) this.flow.force = this.force;
    this.tune();
  }
  private tune() {
    const { look, clarity, see = 0 } = this.dials, c = cleared(look, clarity), [, , width, depth] = this.basin?.rect ?? [0, 0, 40, 40], thin = thinned(this.deepest, Math.max(width, depth)), clear = 1 - 0.8 * see, w = WAVES[look.waves];
    AIR.weAbsorb.value.set(...c.absorb).multiplyScalar(clear * thin);
    AIR.weScatter.value.setRGB(...c.scatter).multiplyScalar(clear * clear * thin);
    AIR.weCausGain.value = look.net;
    W.uShoal.value = w.shoal;
    this.sheet.look({ ...w.sheet, reflect: Math.min(w.sheet.reflect, Math.max(width, depth) * 0.4), shore: (this.flow && !this.basin?.river ? 0.1 : w.sheet.shore) * (look.lap ?? 1), turbulence: this.flow || this.basin?.levels ? 1.8 : w.sheet.turbulence });
  }

  /** what the materials in the water read: where it stands, and its map */
  air() {
    const b = this.basin, a = AIR;
    a.weBody.value = b ? (W.uSurfOn.value ? 2 : 1) : 0;
    if (!b) return;
    a.weWaterY.value = W.uSurfOn.value && !this.around ? MANY_LEVELS : b.level;
    // (the outer walls of the box stand beside the water, not in it)
    const [x, z, w, d] = b.rect, e = 0.02;
    if (this.around) a.weWaterBox.value.set(-1e6, -1e6, 1e6, 1e6); else a.weWaterBox.value.set(x + e, z + e, x + w - e, z + d - e);
    const r = W.uSurfRect.value;
    if (W.uSurfOn.value) { a.weWaterMap.value = W.uSurfA.value; a.weWaterFit.value.set(1 / r.z, 1 / r.w, -r.x / r.z, -r.y / r.w); }
  }

  /** how much brighter than in the air an eye sees once it is used to the light where it is: under water, the more the less of it comes down */
  dimmed(eye: THREE.Vector3) {
    const deep = this.basin ? this.depthOf(eye) : 0;
    if (deep <= 0) return 1;
    const a = AIR.weAbsorb.value, s = AIR.weScatter.value, left = (k: number, v: number) => Math.exp(-(k + v * 0.55) * deep * AIR.weFilter.value);
    return Math.min(2.4, 1.25 / (0.12 + 0.88 * (0.21 * left(a.x, s.r) + 0.72 * left(a.y, s.g) + 0.07 * left(a.z, s.b))));
  }

  /** something touches the surface at a point: `r` metres wide, pushing it down by `amp` (m) */
  touch(x: number, z: number, r: number, amp: number) { this.rings.drop(x, z, r, amp); if (amp > 0.05) this.flow?.poke(x, z, r * 1.6, -amp); }
  /** the water under something that floats, as it is drawn (null until it is known) */
  afloat(key: unknown, x: number, z: number, reach?: number): Afloat | null { return this.basin ? this.probe.ask(key, x, z, reach) : null; }

  update(f: WaterFrame) {
    const b = this.basin;
    if (!b) return;
    this.frame++;
    const { look, waves = 1 } = this.dials, w = WAVES[look.waves];
    // the waves follow the wind; a new sea is worked out when it has changed enough to show
    const wind = Math.min(w.most, Math.max(0.6, f.wind)), heading = Math.PI / 2 - f.heading;
    if (Math.abs(wind - this.wind) > 0.05 * this.wind || Math.abs(heading - this.heading) > 0.05) {
      this.wind = wind; this.heading = heading;
      this.ocean.set({ ...w.sea, wind, dir: heading, gain: w.sea.gain * waves, choppy: w.sea.choppy * Math.min(1, 0.4 + waves * 0.6) });
    }
    W.uWind.value.set(Math.sin(f.heading), Math.cos(f.heading), f.wind);
    if (W.uBoxOn.value) W.uBoxOn.value = f.free ? 2 : 1;
    W.uSun.value.copy(f.sun.color).multiplyScalar(f.sun.intensity);
    W.uAmbient.value.copy(f.hemi.color).multiplyScalar(f.hemi.intensity / Math.PI);
    // in the dark, warm salt water glows where it is stirred
    W.uGlow.value = look.waves === 'inland' ? 0 : smoothstep(0.75, 1, f.night) * 0.6;
    const [x0, z0, bw, bd] = b.rect, small = Math.max(bw, bd) <= 48 && !this.around, cx = small ? x0 + bw / 2 : f.eye.x, cz = small ? z0 + bd / 2 : f.eye.z;
    if (f.rain > 0.02) {
      const s = this.rings.size * 0.46;
      for (this.drops += f.rain * f.dt * 70; this.drops > 1; this.drops--) this.rings.drop(cx + (Math.random() - 0.5) * 2 * s, cz + (Math.random() - 0.5) * 2 * s, 0.07, 0.016);
    }
    compute(this.renderer, () => {
      this.ocean.update(f.time, f.dt);
      this.flow?.update(f.dt);
      this.rings.update(f.dt, cx, cz, small || f.eye.y - this.levelHere(f.eye) < 40);
      if (this.frame % (this.quality === 'high' ? 1 : 2) === 0 || this.frame < 3) this.caustics.update();
      this.probe.update();
    });
  }
  private levelHere(p: THREE.Vector3) { return this.probe.ask('eye', p.x, p.z)?.y ?? this.basin!.level; }

  /** how deep a point lies under the surface (negative above it, or where there is no water) */
  depthOf(p: THREE.Vector3): number {
    const b = this.basin;
    if (!b) return -1e3;
    const [x0, z0, w, d] = b.rect;
    if (!this.around && (p.x < x0 || p.z < z0 || p.x > x0 + w || p.z > z0 + d)) return -1e3;
    const a = this.probe.ask('eye', p.x, p.z);
    if (a) return a.y > a.bed + 0.01 ? a.y - p.y : -1e3;
    return b.levels ? -1e3 : b.level - p.y;
  }
  /** the height of the larger waves (m) */
  get waveHeight() { return this.ocean.stats.hs; }
  /** the level to mirror the world at, for an eye at a point: that of the water nearest to it, where it stands at several */
  mirrorAt(eye: THREE.Vector3): number | null {
    const b = this.basin!;
    if (!b.levels) return b.level;
    const [x0, z0, w, d] = b.rect, { data, nx, nz } = b.ground;
    for (let r = 0; r < 9; r += 1.5) for (let a = 0; a < (r ? 12 : 1); a++) {
      const i = Math.round(((eye.x + Math.cos(a * 0.5236) * r - x0) / w) * (nx - 1)), j = Math.round(((eye.z + Math.sin(a * 0.5236) * r - z0) / d) * (nz - 1)), k = j * nx + i;
      if (i >= 0 && j >= 0 && i < nx && j < nz && b.levels[k] > data[k] + 0.02) return b.levels[k];
    }
    return b.level;
  }
  /** below the surface, and in the water: for things that are drawn in their place among the water's own parts */
  sunk(p: THREE.Vector3) {
    const b = this.basin!, [x0, z0, w, d] = b.rect;
    if (!this.around && (p.x < x0 || p.z < z0 || p.x > x0 + w || p.z > z0 + d)) return false;
    if (!b.levels) return p.y < b.level;
    const { nx, nz } = b.ground, i = clamp(Math.round(((p.x - x0) / w) * (nx - 1)), 0, nx - 1), j = clamp(Math.round(((p.z - z0) / d) * (nz - 1)), 0, nz - 1);
    return p.y < b.levels[j * nx + i];
  }

  /** lets the water out of the land it was in */
  drain() {
    this.flow?.dispose(); this.flow = null;
    this.bed?.dispose(); this.bed = null;
    this.maps.forEach((t) => t.dispose()); this.maps = [];
    W.uSurfOn.value = 0; W.uSurfA.value = W.uSurfB.value = blank.black;
  }
  empty() { this.drain(); this.basin = null; this.plan = ''; AIR.weBody.value = 0; AIR.weRingBox.value.w = 0; }

  dispose() {
    this.empty();
    this.sheet.dispose(); this.foam.dispose(); this.ocean.dispose(); this.rings.dispose(); this.caustics.dispose(); this.probe.dispose();
    AIR.weCaus.value = AIR.weRings.value = null;
  }
}
