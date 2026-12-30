import * as THREE from 'three';
import { NO_WATER, riverThrough, slopeFlow, type River } from '../water/flow.ts';
import { LandMesh } from './LandMesh.ts';
import { Noise2D, clamp, median, smoothstep } from '../core/util.ts';
import { b64ToBytes, bytesToB64, type TerrainDoc } from '../core/types.ts';
import type { TerrainGen } from './terrainGen.ts';
import { GROUND_TYPES, PaintMap, createGroundMaterial, dominantGround, type GroundType, type PaintGrid } from './ground.ts';

export { GROUND_TYPES, GROUND_INDEX, type GroundType } from './ground.ts';
export { NO_WATER };

export interface StrataStyle { id: string; name: string; soil: [string, string]; layers: string[]; bottom: string }
export const STRATA: Record<string, StrataStyle> = {
  loam: { id: 'loam', name: 'Loam & limestone', soil: ['#3a2a1b', '#5e4129'], layers: ['#806043', '#94744f', '#6f5d4a', '#a08f77', '#7d7468', '#8f8a7f'], bottom: '#3d342c' },
  desert: { id: 'desert', name: 'Sandstone', soil: ['#d8bb8a', '#c49a66'], layers: ['#c98a54', '#dba46a', '#b9764a', '#e3b47e', '#a8683f', '#cf9560'], bottom: '#7a4a2e' },
  polar: { id: 'polar', name: 'Snow & permafrost', soil: ['#f0f5f8', '#cfdce5'], layers: ['#8d9399', '#6f777e', '#9ca3a8', '#5f666c', '#7c848a'], bottom: '#3e4448' },
  peat: { id: 'peat', name: 'Peat & clay', soil: ['#2a2016', '#3b2e1e'], layers: ['#5f604f', '#757260', '#565345', '#6b6a5a', '#4d4b3f'], bottom: '#2c2a24' },
  laterite: { id: 'laterite', name: 'Red laterite', soil: ['#3a2a18', '#7a4325'], layers: ['#a55a31', '#b8784a', '#8c5233', '#c48a5a', '#7a4a32'], bottom: '#4a2c1e' },
  coral: { id: 'coral', name: 'Sand over coral limestone', soil: ['#e8dcbc', '#d3c194'], layers: ['#cbbd9c', '#b9ab8c', '#d6cbb0', '#a99c82', '#c4b594', '#b2a68c'], bottom: '#7d735e' },
  seabed: { id: 'seabed', name: 'Shell sand over slate', soil: ['#a59c82', '#827a66'], layers: ['#6d6f6c', '#5a5f61', '#7b7c76', '#4f5558', '#666a69'], bottom: '#33383a' },
  basalt: { id: 'basalt', name: 'Ooze over basalt', soil: ['#6b6153', '#4d453b'], layers: ['#3d3a38', '#4a4643', '#332f2e', '#565049', '#3f3b38'], bottom: '#211e1d' },
  granite: { id: 'granite', name: 'Granite', soil: ['#3e3527', '#5f5545'], layers: ['#8b8a86', '#9c9890', '#7b7a76', '#a7a39b', '#6c6b68'], bottom: '#45443f' },
};

const tmpB = new THREE.Color();

export type SculptTool = 'raise' | 'lower' | 'smooth' | 'flatten' | 'roughen';
/** inclusive rectangle of grid vertices */
export interface GridRect { i0: number; i1: number; j0: number; j1: number }
/** lowest and highest ground the tools may sculpt (m) */
export const MIN_HEIGHT = -12, MAX_HEIGHT = 30;
/** shading looks this far (m) around each vertex to find valleys and ridges */
const AO_NEAR = 0.5, AO_FAR = 1.8;
const DIRS8: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];

const WHITE = new THREE.Color('#ffffff');
const levelsToB64 = (levels: Float32Array) => { const q = new Int16Array(levels.length); for (let k = 0; k < q.length; k++) q[k] = levels[k] > NO_WATER ? Math.round(clamp(levels[k] * 100, -32000, 32000)) : -32768; return bytesToB64(new Uint8Array(q.buffer)); };
const levelsFromB64 = (b64: string, n: number) => { const b = b64ToBytes(b64), q = new Int16Array(b.buffer, b.byteOffset, Math.floor(b.byteLength / 2)), out = new Float32Array(n).fill(NO_WATER * 2); for (let k = 0; k < n && k < q.length; k++) if (q[k] !== -32768) out[k] = q[k] / 100; return out; };

export class Terrain {
  width: number;
  depth: number;
  nx: number;
  nz: number;
  heights: Float32Array;
  paint: Uint8Array;
  /** the height its water stands at (null: it holds none); water that stands at several (`levels`) rises and falls with it */
  waterLevel: number | null;
  /** the level its water stood at last, which it returns to when it is let in again */
  stood: number;
  strata: StrataStyle;
  seed: number;
  /** what generated this land (when known), for carrying it on beyond the box */
  gen?: TerrainGen;
  /** thickness of the base below the lowest point */
  baseDepth = 3.2;
  group = new THREE.Group();
  surface: LandMesh;
  sides: THREE.Mesh;
  waterSides: THREE.Mesh;
  bottom: THREE.Mesh;
  /** the water's surface at every vertex, for land that holds water at several heights (null: it all stands at waterLevel) */
  levels: Float32Array | null;
  /** the way the water runs at every vertex (m/s along x and z); null where it stands still */
  flow: Float32Array | null = null;
  /** the river that crosses the land, where its water stands at one level */
  river: River | null = null;
  /** level, depth (negative on dry land) and flow of the water at every vertex, for the shaders */
  waterMap: THREE.DataTexture;
  /** the painted ground as its shader reads it */
  private paintMap: PaintMap;
  readonly paintGrid: PaintGrid;
  version = 0;
  private noise: Noise2D;
  private surfaceMat: THREE.MeshStandardMaterial;

  constructor(opts: { width: number; depth: number; nx: number; nz: number; heights?: Float32Array; paint?: Uint8Array; waterLevel?: number | null; levels?: Float32Array | null; strata?: string; seed?: number }) {
    this.width = opts.width;
    this.depth = opts.depth;
    this.nx = opts.nx;
    this.nz = opts.nz;
    this.heights = opts.heights ?? new Float32Array(this.nx * this.nz);
    this.paint = opts.paint ?? new Uint8Array(this.nx * this.nz);
    this.waterLevel = opts.waterLevel ?? null;
    this.levels = opts.levels ?? null;
    this.stood = this.waterLevel ?? (this.levels ? median(this.levels.filter((l) => l > NO_WATER)) : -0.2);
    this.strata = STRATA[opts.strata ?? 'loam'] ?? STRATA.loam;
    this.seed = opts.seed ?? 1;
    this.noise = new Noise2D(this.seed * 7 + 3);
    this.group.name = 'terrain';
    // unknown ground types (a file from a newer version) fall back to grass
    for (let k = 0; k < this.paint.length; k++) if (this.paint[k] >= GROUND_TYPES.length) this.paint[k] = 0;
    this.paintMap = new PaintMap(this.paint, this.nx, this.nz, this.dx, this.dz);
    this.paintGrid = this.paintMap.grid(-this.width / 2, -this.depth / 2, this.dx, this.dz);

    // --- surface ---
    const n = this.nx * this.nz;
    this.surfaceMat = createGroundMaterial({ paint: this.paintMap, x0: -this.width / 2, z0: -this.depth / 2, dx: this.dx, dz: this.dz });
    this.surface = new LandMesh(this, this.surfaceMat);
    this.surface.name = 'terrain-surface';
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.surface.position3.setXYZ(j * this.nx + i, this.xOf(i), 0, this.zOf(j));
    this.group.add(this.surface);

    // --- strata sides ---
    this.sides = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
    this.sides.name = 'terrain-sides';
    this.sides.receiveShadow = true;
    this.group.add(this.sides);
    // water cross-section: light at the surface, darker toward the bed (an aquarium-style cut-away)
    this.waterSides = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72, emissive: new THREE.Color('#0b3a52'), emissiveIntensity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    this.waterSides.name = 'terrain-water-sides';
    this.waterSides.renderOrder = 2;
    this.group.add(this.waterSides);
    this.bottom = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.depth).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: this.strata.bottom, roughness: 1 }));
    this.bottom.name = 'terrain-bottom';
    this.group.add(this.bottom);

    this.waterMap = new THREE.DataTexture(new Uint16Array(n * 4), this.nx, this.nz, THREE.RGBAFormat, THREE.HalfFloatType);
    this.waterMap.magFilter = THREE.LinearFilter;
    this.waterMap.minFilter = THREE.LinearFilter;
    this.waterMap.needsUpdate = true;
    this.readFlow();
    this.rebuild();
  }

  /* ---------- coordinates ---------- */
  get dx() { return this.width / (this.nx - 1); }
  get dz() { return this.depth / (this.nz - 1); }
  xOf(i: number) { return -this.width / 2 + i * this.dx; }
  zOf(j: number) { return -this.depth / 2 + j * this.dz; }
  inBounds(x: number, z: number, margin = 0) {
    return x >= -this.width / 2 + margin && x <= this.width / 2 - margin && z >= -this.depth / 2 + margin && z <= this.depth / 2 - margin;
  }
  h(i: number, j: number) {
    i = i < 0 ? 0 : i >= this.nx ? this.nx - 1 : i;
    j = j < 0 ? 0 : j >= this.nz ? this.nz - 1 : j;
    return this.heights[j * this.nx + i];
  }
  heightAt(x: number, z: number) {
    const fx = clamp((x + this.width / 2) / this.dx, 0, this.nx - 1.0001);
    const fz = clamp((z + this.depth / 2) / this.dz, 0, this.nz - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = this.h(i, j), b = this.h(i + 1, j), c = this.h(i, j + 1), d = this.h(i + 1, j + 1);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  normalAt(x: number, z: number, out = new THREE.Vector3()) {
    const e = this.dx;
    return out.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize();
  }
  slopeAt(x: number, z: number) { const n = this.normalAt(x, z); return Math.sqrt(1 - n.y * n.y) / Math.max(n.y, 0.05); }
  /** the kind of ground that shows at a point, as its shader has it; with `chance` (0..1) one of those that run into each other there */
  groundAt(x: number, z: number, chance?: number): GroundType {
    return GROUND_TYPES[dominantGround(this.paintGrid, x, z, chance)] ?? GROUND_TYPES[0];
  }
  /** there is water somewhere on this land */
  get hasWater() { return this.waterLevel !== null; }
  /** part of its ground lies under water */
  get wet() { return this.waterLevel !== null && (!!this.levels || this.minHeight() < this.waterLevel); }
  /** the height water would stand at over a point (null: no water near, or none in the whole land) */
  levelAt(x: number, z: number): number | null { return this.waterLevel === null || !this.levels ? this.waterLevel : this.standAt(x, z); }
  /** … whether or not it is let in now */
  standAt(x: number, z: number): number | null {
    if (!this.levels) return this.stood;
    const fx = clamp((x + this.width / 2) / this.dx, 0, this.nx - 1.0001), fz = clamp((z + this.depth / 2) / this.dz, 0, this.nz - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * this.nx + i, L = this.levels;
    let s = 0, w = 0;
    for (const [q, f] of [[k, (1 - u) * (1 - v)], [k + 1, u * (1 - v)], [k + this.nx, (1 - u) * v], [k + this.nx + 1, u * v]]) if (L[q] > NO_WATER) { s += L[q] * f; w += f; }
    return w > 0 ? s / w : null;
  }
  isUnderwater(x: number, z: number, margin = 0) {
    const wl = this.levelAt(x, z);
    return wl !== null && this.heightAt(x, z) < wl - margin;
  }
  /** metres from every vertex to the nearest one under water, whose own is 0 (a chamfer distance transform) */
  waterDistance(): Float32Array {
    const { nx, nz } = this, d = new Float32Array(nx * nz).fill(1e9), a = this.dx, b = Math.hypot(this.dx, this.dz);
    if (!this.hasWater) return d;
    for (let k = 0; k < d.length; k++) { const wl = this.levelOf(k); if (wl !== null && this.heights[k] < wl) d[k] = 0; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (i > 0) d[k] = Math.min(d[k], d[k - 1] + a);
      if (j > 0) d[k] = Math.min(d[k], d[k - nx] + a);
      if (i > 0 && j > 0) d[k] = Math.min(d[k], d[k - nx - 1] + b);
      if (i < nx - 1 && j > 0) d[k] = Math.min(d[k], d[k - nx + 1] + b);
    }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i;
      if (i < nx - 1) d[k] = Math.min(d[k], d[k + 1] + a);
      if (j < nz - 1) d[k] = Math.min(d[k], d[k + nx] + a);
      if (i < nx - 1 && j < nz - 1) d[k] = Math.min(d[k], d[k + nx + 1] + b);
      if (i > 0 && j < nz - 1) d[k] = Math.min(d[k], d[k + nx - 1] + b);
    }
    return d;
  }
  /** how far a point is from the water (m), worked out for the land as it is now */
  shore(): (x: number, z: number) => number {
    const d = this.waterDistance(), { nx, nz, dx, dz } = this;
    return (x, z) => d[clamp(Math.round((z + this.depth / 2) / dz), 0, nz - 1) * nx + clamp(Math.round((x + this.width / 2) / dx), 0, nx - 1)];
  }
  minHeight() { let m = Infinity; for (const v of this.heights) if (v < m) m = v; return m; }
  maxHeight() { let m = -Infinity; for (const v of this.heights) if (v > m) m = v; return m; }
  get bottomY() { return Math.min(this.minHeight(), this.waterLevel ?? 0) - this.baseDepth; }
  /** how high the land may be raised: large lands have room for mountains */
  get ceiling() { return Math.max(MAX_HEIGHT, Math.min(this.width, this.depth) * 0.4); }
  /** grid vertices covering a world-space box (clamped to the terrain) */
  rectFor(x0: number, z0: number, x1: number, z1: number): GridRect {
    return {
      i0: clamp(Math.floor((Math.min(x0, x1) + this.width / 2) / this.dx), 0, this.nx - 1),
      i1: clamp(Math.ceil((Math.max(x0, x1) + this.width / 2) / this.dx), 0, this.nx - 1),
      j0: clamp(Math.floor((Math.min(z0, z1) + this.depth / 2) / this.dz), 0, this.nz - 1),
      j1: clamp(Math.ceil((Math.max(z0, z1) + this.depth / 2) / this.dz), 0, this.nz - 1),
    };
  }

  /** the paint changed (`rect`: only there) */
  paintChanged(rect?: GridRect) { this.paintMap.update(rect); this.version++; }

  /* ---------- rebuild ---------- */
  /**
   * Refresh meshes and textures from the height/paint grids. With `rect` (from sculpt/paint)
   * only that part of the surface is recomputed, so brushes stay smooth on phones; the side
   * walls are rebuilt only when the edit reaches the edge or changes the base depth.
   */
  rebuild(rect?: GridRect | null) {
    if (!rect) {
      this.updateSurface();
      this.updateSides();
      this.updateWaterMap();
    } else {
      const { nx, nz } = this;
      // valley shading looks a little way around each vertex, so refresh a margin around the edit
      const m = 1 + Math.ceil(AO_FAR / Math.min(this.dx, this.dz));
      const r = { i0: Math.max(0, rect.i0 - m), i1: Math.min(nx - 1, rect.i1 + m), j0: Math.max(0, rect.j0 - m), j1: Math.min(nz - 1, rect.j1 + m) };
      this.updateSurface(r);
      if (rect.i0 <= 1 || rect.j0 <= 1 || rect.i1 >= nx - 2 || rect.j1 >= nz - 2 || this.bottomY !== this.sidesBottom) this.updateSides();
      this.updateWaterMap(r);
    }
    this.paintChanged(rect ?? undefined);
  }

  /** height sampled at a world offset from a grid vertex (bilinear, clamped) */
  private hOff(i: number, j: number, ox: number, oz: number) {
    return this.heightAt(this.xOf(i) + ox, this.zOf(j) + oz);
  }

  private updateSurface(rect?: GridRect) {
    const { position3: pos, normal3: nor, shade3: col } = this.surface;
    const { nx, nz, dx, dz } = this;
    const r = rect ?? { i0: 0, i1: nx - 1, j0: 0, j1: nz - 1 };
    const near = Math.max(AO_NEAR, dx), far = Math.max(AO_FAR, dx * 3);
    for (let j = r.j0; j <= r.j1; j++) {
      for (let i = r.i0; i <= r.i1; i++) {
        const k = j * nx + i;
        const y = this.heights[k];
        pos.setY(k, y);
        const hx = this.h(i - 1, j) - this.h(i + 1, j);
        const hz = this.h(i, j - 1) - this.h(i, j + 1);
        const nl = Math.hypot(hx, 2 * dx, hz * (dx / dz));
        nor.setXYZ(k, hx / nl, (2 * dx) / nl, (hz * (dx / dz)) / nl);
        // valleys and creases a little darker, ridges a little lighter: landforms read from above
        let s1 = 0, s2 = 0;
        for (const [ox, oz] of DIRS8) { s1 += this.hOff(i, j, ox * near, oz * near); s2 += this.hOff(i, j, ox * far, oz * far); }
        const cav = ((s1 / 8 - y) * 0.55 * AO_NEAR) / near + ((s2 / 8 - y) * 0.22 * AO_FAR) / far;
        const ao = cav > 0 ? 1 - 0.3 * Math.tanh(cav * 1.8) : 1 + 0.07 * Math.tanh(-cav * 2);
        col.setXYZ(k, ao, ao, ao);
      }
    }
    // upload only the touched rows
    for (const a of [pos, nor, col]) {
      a.clearUpdateRanges();
      if (rect) a.addUpdateRange(r.j0 * nx * 3, (r.j1 - r.j0 + 1) * nx * 3);
      a.needsUpdate = true;
    }
    this.surface.measure(r.i0, r.j0, r.i1, r.j1);
  }

  private strataColor(depthBelowSurface: number, y: number, s: number, out: THREE.Color) {
    const st = this.strata;
    const wob = this.noise.noise(s * 0.45, y * 0.3) * 0.18;
    if (depthBelowSurface < 0.22 + wob * 0.4) return out.set(st.soil[0]);
    if (depthBelowSurface < 0.95 + wob) {
      out.set(st.soil[0]).lerp(tmpB.set(st.soil[1]), smoothstep(0.2, 0.95, depthBelowSurface));
      return out;
    }
    // horizontal sedimentary layers below the soil
    const band = (y + 40 + wob * 1.5 + this.noise.noise(s * 0.08, 3.1) * 0.6) / 0.85;
    const li = Math.floor(band);
    const L = st.layers;
    out.set(L[((li % L.length) + L.length) % L.length]);
    const f = band - li;
    if (f < 0.12) out.lerp(tmpB.set(L[(((li - 1) % L.length) + L.length) % L.length]), (0.12 - f) * 3);
    // pebbles / fossils speckle
    const p = this.noise.noise(s * 3.3, y * 3.3);
    if (p > 0.72) out.multiplyScalar(0.82);
    return out;
  }

  private sidesBottom = NaN;
  private updateSides() {
    const { nx, nz } = this;
    const bottom = this.bottomY;
    this.sidesBottom = bottom;
    const ROWS = 22;
    const pos: number[] = [], col: number[] = [], nor: number[] = [], idx: number[] = [];
    const wpos: number[] = [], widx: number[] = [], wcol: number[] = [];
    const surfaceCol = new THREE.Color(1, 1, 1), deepCol = new THREE.Color(0.22, 0.26, 0.32), wc = new THREE.Color();
    const c = new THREE.Color();
    const edges: { pts: [number, number][]; n: [number, number, number] }[] = [];
    const front: [number, number][] = [], back: [number, number][] = [], left: [number, number][] = [], right: [number, number][] = [];
    for (let i = 0; i < nx; i++) { front.push([i, nz - 1]); back.push([nx - 1 - i, 0]); }
    for (let j = 0; j < nz; j++) { left.push([0, j]); right.push([nx - 1, nz - 1 - j]); }
    edges.push({ pts: front, n: [0, 0, 1] }, { pts: back, n: [0, 0, -1] }, { pts: left, n: [-1, 0, 0] }, { pts: right, n: [1, 0, 0] });
    for (const e of edges) {
      const base = pos.length / 3;
      e.pts.forEach(([i, j], si) => {
        const top = this.h(i, j);
        const x = this.xOf(i), z = this.zOf(j);
        const s = e.n[0] !== 0 ? z * 1.3 + x : x + z * 0.7;
        for (let r = 0; r <= ROWS; r++) {
          const f = r / ROWS;
          const tt = f * f; // denser rows near the surface
          const y = top + (bottom - top) * tt;
          pos.push(x, y, z);
          nor.push(e.n[0], e.n[1], e.n[2]);
          this.strataColor(top - y, y, s, c);
          col.push(c.r, c.g, c.b);
        }
        if (si > 0) {
          const a0 = base + (si - 1) * (ROWS + 1), b0 = base + si * (ROWS + 1);
          for (let r = 0; r < ROWS; r++) idx.push(a0 + r, a0 + r + 1, b0 + r, b0 + r, a0 + r + 1, b0 + r + 1);
        }
        // water cross-section above the bed
        if (this.hasWater) {
          const wb = wpos.length / 3;
          const off = 0.004;
          const wl = this.levelOf(j * nx + i) ?? top;
          const bed = Math.min(top, wl);
          wpos.push(x + e.n[0] * off, bed, z + e.n[2] * off, x + e.n[0] * off, wl, z + e.n[2] * off);
          wc.copy(surfaceCol).lerp(deepCol, Math.min(1, (wl - bed) / 3));
          wcol.push(wc.r, wc.g, wc.b, surfaceCol.r, surfaceCol.g, surfaceCol.b);
          if (si > 0) { const a = wb - 2; widx.push(a, a + 1, wb, wb, a + 1, wb + 1); }
        }
      });
    }
    const g = this.sides.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const wg = this.waterSides.geometry;
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3));
    wg.setAttribute('color', new THREE.Float32BufferAttribute(wcol, 3));
    wg.setIndex(widx);
    wg.computeVertexNormals();
    wg.computeBoundingSphere();
    this.showPanes();
    this.bottom.position.y = bottom;
  }

  /** the colour of the water where the sides cut through it */
  tintWater(scatter: string) {
    const m = this.waterSides.material as THREE.MeshLambertMaterial;
    m.color.set(scatter).lerp(WHITE, 0.32);
    m.emissive.set(scatter).multiplyScalar(0.35);
  }

  private open = false;
  private panes = true;
  /** more land lies all round: no cut sides, no base */
  inOpenLand(on: boolean) {
    this.open = on;
    this.sides.visible = this.bottom.visible = !on;
    this.showPanes();
    this.surface.hem(on);
  }
  /** whether the water shows as plain panes where the sides cut it (a body of water draws its own) */
  set waterPanes(on: boolean) { this.panes = on; this.showPanes(); }
  private showPanes() { this.waterSides.visible = this.panes && !this.open && this.hasWater; }

  /** the height water would stand at over a vertex (null: no water near) */
  levelOf(k: number): number | null { return this.levels && this.waterLevel !== null ? (this.levels[k] > NO_WATER ? this.levels[k] : null) : this.waterLevel; }

  /** works out which way the water runs (after an edit of the land is finished: it takes a few milliseconds) */
  readFlow() {
    const { levels, waterLevel: wl } = this;
    this.river = !levels && wl !== null ? riverThrough(this, wl) : null;
    this.flow = levels && wl !== null ? slopeFlow(this, levels) : this.river?.flow ?? null;
  }

  updateWaterMap(rect?: GridRect) {
    const data = this.waterMap.image.data as unknown as Uint16Array, half = THREE.DataUtils.toHalfFloat, { nx, nz, flow } = this;
    const r = rect ?? { i0: 0, i1: nx - 1, j0: 0, j1: nz - 1 };
    for (let j = r.j0; j <= r.j1; j++) for (let i = r.i0; i <= r.i1; i++) {
      const k = j * nx + i, wl = this.levelOf(k);
      data[k * 4] = half(wl ?? -1000);
      data[k * 4 + 1] = half(wl === null ? -50 : clamp(wl - this.heights[k], -50, 400));
      data[k * 4 + 2] = flow ? half(flow[k * 2]) : 0;
      data[k * 4 + 3] = flow ? half(flow[k * 2 + 1]) : 0;
    }
    this.waterMap.needsUpdate = true;
  }

  /** change the water level (`rebuild` false when the caller rebuilds the changed area itself) */
  setWaterLevel(v: number | null, rebuild = true) {
    if (v !== null) {
      const { levels } = this, up = v - this.stood;
      if (levels && up) for (let k = 0; k < levels.length; k++) if (levels[k] > NO_WATER) levels[k] += up;
      this.stood = v;
    }
    this.waterLevel = v;
    if (rebuild) { this.readFlow(); this.rebuild(); }
  }

  /* ---------- editing ---------- */
  sculpt(tool: SculptTool, x: number, z: number, radius: number, strength: number, flattenTo?: number): GridRect {
    const { nx, nz } = this;
    const i0 = Math.max(0, Math.floor((x - radius + this.width / 2) / this.dx));
    const i1 = Math.min(nx - 1, Math.ceil((x + radius + this.width / 2) / this.dx));
    const j0 = Math.max(0, Math.floor((z - radius + this.depth / 2) / this.dz));
    const j1 = Math.min(nz - 1, Math.ceil((z + radius + this.depth / 2) / this.dz));
    const src = tool === 'smooth' ? this.heights.slice() : this.heights, top = this.ceiling;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(this.xOf(i) - x, this.zOf(j) - z);
      if (d > radius) continue;
      const f = smoothstep(radius, radius * 0.15, d);
      const k = j * nx + i;
      let v = this.heights[k];
      switch (tool) {
        case 'raise': v += strength * f; break;
        case 'lower': v -= strength * f; break;
        case 'flatten': v += ((flattenTo ?? v) - v) * Math.min(1, strength * 4 * f); break;
        case 'roughen': v += this.noise.noise(this.xOf(i) * 1.7 + v, this.zOf(j) * 1.7) * strength * f * 1.5; break;
        case 'smooth': {
          let s = 0, c = 0;
          for (let oj = -1; oj <= 1; oj++) for (let oi = -1; oi <= 1; oi++) {
            const ii = i + oi, jj = j + oj;
            if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
            s += src[jj * nx + ii]; c++;
          }
          v += (s / c - v) * Math.min(1, strength * 6 * f);
          break;
        }
      }
      this.heights[k] = clamp(v, MIN_HEIGHT, top);
    }
    return { i0, i1, j0, j1 };
  }

  paintAt(typeIndex: number, x: number, z: number, radius: number): GridRect {
    const { nx, nz } = this;
    const i0 = Math.max(0, Math.floor((x - radius + this.width / 2) / this.dx));
    const i1 = Math.min(nx - 1, Math.ceil((x + radius + this.width / 2) / this.dx));
    const j0 = Math.max(0, Math.floor((z - radius + this.depth / 2) / this.dz));
    const j1 = Math.min(nz - 1, Math.ceil((z + radius + this.depth / 2) / this.dz));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(this.xOf(i) - x, this.zOf(j) - z);
      if (d > radius) continue;
      // ragged, organic rim
      const edge = d / radius;
      if (edge > 0.7 && this.noise.noise(this.xOf(i) * 2.1, this.zOf(j) * 2.1) * 0.5 + 0.5 < (edge - 0.7) * 3.3) continue;
      this.paint[j * nx + i] = typeIndex;
    }
    return { i0, i1, j0, j1 };
  }

  /** takes over the shape, the ground and the water of another land on the same grid (the caller rebuilds it) */
  copy(from: Pick<Terrain, 'heights' | 'paint' | 'levels' | 'waterLevel' | 'stood'>) {
    this.heights.set(from.heights);
    this.paint.set(from.paint);
    this.levels = from.levels && from.levels.slice();
    this.waterLevel = from.waterLevel;
    this.stood = from.stood;
  }

  /* ---------- persistence ---------- */
  toDoc(): TerrainDoc {
    const q = new Int16Array(this.heights.length);
    for (let k = 0; k < q.length; k++) q[k] = Math.round(clamp(this.heights[k] * 100, -32760, 32760));
    return {
      width: this.width, depth: this.depth, nx: this.nx, nz: this.nz,
      heights: bytesToB64(new Uint8Array(q.buffer)),
      paint: bytesToB64(this.paint),
      waterLevel: this.waterLevel, strata: this.strata.id, seed: this.seed,
      ...(this.levels ? { levels: levelsToB64(this.levels) } : {}),
      ...(this.gen ? { gen: this.gen } : {}),
    };
  }

  static fromDoc(d: TerrainDoc) {
    const hb = b64ToBytes(d.heights);
    const q = new Int16Array(hb.buffer, hb.byteOffset, Math.floor(hb.byteLength / 2));
    const heights = new Float32Array(d.nx * d.nz);
    for (let k = 0; k < heights.length && k < q.length; k++) heights[k] = q[k] / 100;
    const paint = b64ToBytes(d.paint);
    const t = new Terrain({ width: d.width, depth: d.depth, nx: d.nx, nz: d.nz, heights, paint: paint.length === d.nx * d.nz ? paint : undefined, waterLevel: d.waterLevel, levels: d.levels ? levelsFromB64(d.levels, d.nx * d.nz) : null, strata: d.strata, seed: d.seed });
    t.gen = d.gen;
    return t;
  }

  dispose() {
    this.surface.dispose();
    for (const m of [this.sides, this.waterSides, this.bottom]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    this.waterMap.dispose();
    this.paintMap.dispose();
  }
}
