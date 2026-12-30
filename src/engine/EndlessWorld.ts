import * as THREE from 'three';
import type { Engine } from './Engine';
import type { Terrain } from 'world-engine/land/Terrain';
import { Actor, type WorldQuery } from './Actor';
import { GROUND_INDEX as G, GROUND_TYPES, createGroundMaterial, createPaintTexture, groundScores, type PaintGrid } from 'world-engine/land/ground';
import { STYLE_BY_ID, isSeaFloor, styleForBiome, type GroundStyle } from 'world-engine/land/landforms';
import { CoverKit, Groundcover } from 'world-engine/cover/Groundcover';
import { waterMaterial } from 'world-engine/water/Water';
import { Planting, type NewPlant } from 'world-engine/cover/Planting';
import { Noise2D, clamp, disposeObject, lerp, rng, smoothstep, uid } from 'world-engine/core/util';
import { gardenOn, growGarden, type Bed } from 'world-engine/biomes/gardens';
import { boxOf } from 'world-engine/assets/sizes';
import { EdgeContinuation, carveRiver, fieldHeight, levelBeyond, mirrorInto } from 'world-engine/land/terrainGen';
import { buildModel } from 'world-engine/assets/builder';
import { CATALOG } from 'world-engine/assets/catalog';
import type { AssetDef } from 'world-engine/assets/types';

/**
 * The endless world around a diorama, for Explore → Roam. Terrain is streamed in square chunks
 * around the walker (finer close by, coarser far away), continuing the diorama's habitat: its
 * edges flow out into rolling land, with lakes, rivers and — further off — big mountains; a sea
 * floor goes on as the reef, the forest of kelp or the sand it is, and a river's valley down its river. Plants from the diorama grow
 * across it, its animals roam it, and grass, flowers and pebbles (or shells and tufts of weed)
 * carpet the ground near the walker. Nothing here is saved.
 */

const CHUNK = 32;
/** how far (m) past the diorama's edge its own habitat's land carries on, before the wider world takes over */
const NEAR = 28, BLEND = 90;
/** how far (m) past the diorama's edge its ground's pattern carries on */
const SKIRT = 7;

interface Profile { relief: number; scale: number; ridges: number; mountains: number; dunes: number; lakes: number }
const PROFILES: Record<string, Partial<Profile>> = {
  forest: { relief: 2.6, ridges: 1.6, mountains: 16, lakes: 0.35 },
  taiga: { relief: 3, ridges: 3, mountains: 22, lakes: 0.55 },
  grassland: { relief: 1.6, scale: 1 / 70, ridges: 0.6, mountains: 8, lakes: 0.25 },
  savanna: { relief: 1.3, scale: 1 / 70, ridges: 0.8, mountains: 9, lakes: 0.2 },
  rainforest: { relief: 4, ridges: 3, mountains: 20, lakes: 0.4 },
  desert: { relief: 1.2, dunes: 3.2, ridges: 1, mountains: 12, lakes: 0.03 },
  tundra: { relief: 1.6, ridges: 1.2, mountains: 10, lakes: 0.6 },
  wetland: { relief: 0.7, ridges: 0.2, mountains: 5, lakes: 0.9 },
  mountain: { relief: 5, ridges: 7, mountains: 34, lakes: 0.3 },
  garden: { relief: 1.2, ridges: 0.4, mountains: 6, lakes: 0.25 },
  shore: { relief: 1.6, ridges: 0.6, mountains: 8, lakes: 0.75 },
  headland: { relief: 2.4, ridges: 1.2, mountains: 10, lakes: 0.5 },
};
const BIOME_OF_STYLE: Record<string, string> = { meadow: 'grassland', beach: 'shore', arctic: 'tundra', badlands: 'desert', volcanic: 'mountain', heath: 'tundra' };
/** how many chunks away plants still grow: small ones, and the tall ones of a sea floor (those of the land grow as far as one can see) */
const LOW = 2, TALL_AT_SEA = 3;
/** a plant is tall from this height on (m) */
const TALL = 2.4;

interface Chunk {
  key: string; cx: number; cz: number; segs: number;
  mesh: THREE.Mesh; water: THREE.Mesh | null; cover: Groundcover | null;
  paint: Uint8Array; grid: PaintGrid;
  /** its heights, on a grid one vertex wider all round than its ground */
  heights: Float32Array;
}
interface Roamer { actor: Actor; home: THREE.Vector3 }

export class EndlessWorld {
  active = false;
  group = new THREE.Group();
  /** water level of the world (null: dry; the one it goes by, where its rivers stand at several), base ground level and its ground style */
  waterLevel: number | null = null;
  /** the height water stands at over a point outside the diorama */
  private beyond: ReturnType<typeof levelBeyond> = () => null;
  base = 0;
  style!: GroundStyle;
  biome = 'grassland';
  /** view radius in chunks */
  private radius = 5;
  private chunks = new Map<string, Chunk>();
  private building = new Set<string>();
  private centre = { cx: 1e9, cz: 1e9 };
  private profile!: Profile;
  private N = new Noise2D(1);
  private terrain!: Terrain;
  private near = 40;
  private waterMat: THREE.ShaderMaterial | null = null;
  private kit: CoverKit | null = null;
  /** the land lies under the sea, and so does all of its world */
  private sea = false;
  private plants: Planting | null = null;
  /** what grows, tall and low, and the chunks each of them is planted on */
  private beds: { tall: Bed[]; low: Bed[] } = { tall: [], low: [] };
  private sown = { tall: new Set<string>(), low: new Set<string>() };
  /** the chunks have changed since they were planted */
  private wild = true;
  private sowing = false;
  private sownAt = 0;
  private roamers: Roamer[] = [];
  private animalDefs: AssetDef[] = [];
  private spawnTimer = 0;
  private spawning = false;
  private runId = 0;
  /** the diorama's own land carried on outward (its generator, joined to its real edge) */
  private cont: EdgeContinuation | null = null;
  private field: ReturnType<typeof fieldHeight> | null = null;
  /** how wet the last worldHeight() point was: 1 in a lake or river, 0 on dry land */
  private lastWet = 0;

  constructor(private e: Engine) {
    this.group.name = 'endless-world';
  }

  /* ======================= the shape of the world ======================= */
  private inDiorama(x: number, z: number, pad = 0) {
    const t = this.terrain;
    return Math.abs(x) < t.width / 2 + pad && Math.abs(z) < t.depth / 2 + pad;
  }

  /** the endless landscape alone, without the diorama (sets lastWet) */
  worldHeight(x: number, z: number) {
    const P = this.profile, N = this.N;
    const s = P.scale;
    // warp the domain so hills, valleys and ranges wander instead of lining up on the noise grid
    const wx = x + 34 * N.fbm(x / 260 + 5.2, z / 260 - 1.3, 2), wz = z + 34 * N.fbm(x / 260 - 7.7, z / 260 + 9.1, 2);
    let h = this.base + P.relief * N.fbm(wx * s, wz * s, 5);
    // broad swells and basins
    h += P.relief * 1.2 * N.fbm(wx / 420 + 11, wz / 420 - 4, 2);
    const far = smoothstep(this.near, this.near + 160, Math.hypot(x, z));
    if (P.ridges) h += P.ridges * (N.ridged(wx * s * 0.7 + 17, wz * s * 0.7 - 9, 4) - 0.3) * (0.35 + 0.65 * far);
    if (P.mountains) {
      // ranges rise out of foothills: a ridged range mask times sharper peaks
      const range = smoothstep(0.35, 0.75, N.fbm(wx / 520 - 3.1, wz / 520 + 6.4, 2) * 0.5 + 0.5);
      const peaks = Math.pow(N.ridged(wx / 230 + 3.3, wz / 230 - 1.7, 5), 2.2);
      h += P.mountains * peaks * (0.35 + 0.65 * range) * far;
    }
    if (P.dunes) {
      const w = x * 0.12 + N.fbm(x * 0.02, z * 0.02, 2) * 3;
      const crest = Math.pow(0.5 + 0.5 * Math.sin(w + z * 0.04), 2.2);
      h += P.dunes * (crest * (0.7 + 0.3 * N.noise(x * 0.04, z * 0.06)) - 0.3);
    }
    const wl = this.waterLevel;
    let wet = 0;
    if (wl !== null && P.lakes > 0) {
      // lakes fill a few basins; streams wind between them
      const l = N.fbm(x / 130 + 40, z / 130 - 20, 3);
      const q = -0.5 + P.lakes * 0.38;
      const lake = smoothstep(q + 0.08, q - 0.05, l);
      if (lake > 0) h = lerp(h, wl - 0.3 - 1.8 * lake, lake);
      wet = lake;
      // (rivers come from the diorama's own creek, carried on across the land: see heightAt)
    }
    this.lastWet = wet;
    return h;
  }

  /** ground height anywhere: the diorama inside its box, its own land around it, the wider world beyond */
  heightAt = (x: number, z: number) => {
    const t = this.terrain, cont = this.cont!;
    const hw = t.width / 2, hd = t.depth / 2;
    if (x >= -hw && x <= hw && z >= -hd && z <= hd) return t.heightAt(x, z);
    if (this.sea || this.field!.bed) return cont.height(x, z); // (the shapes of the sea floor and its coasts are made to go on for ever)
    const d = cont.outside(x, z);
    const a = smoothstep(NEAR, NEAR + BLEND, d);
    let h = a < 1 ? cont.height(x, z) : 0;
    let wet = 0;
    if (a > 0) { h = lerp(h, this.worldHeight(x, z), a); wet = this.lastWet * a; }
    const wl = this.waterLevel, f = this.field!;
    if (wl !== null) {
      if (a < 1) wet = Math.max(wet, f.wet(x, z) * (1 - a));
      // the diorama's creek carries on across the land, at the water's level
      if (f.riverWidth > 0) {
        const before = h;
        h = carveRiver(h, x, z, f, wl, smoothstep(0, 8, d));
        if (h < before) wet = Math.max(wet, smoothstep(wl + 0.1, wl - 0.2, h));
      }
      // only lakes and rivers hold water: other hollows settle into dry flats just above it
      const floor = wl + 0.2 + 0.1 * this.N.noise(x * 0.3, z * 0.3);
      if (h < floor && wet < 1) h = lerp(floor, h, wet);
    }
    return h;
  };

  /** the height water stands at over a point, were its ground low enough (null: none) */
  private levelAt = (x: number, z: number) => (this.inDiorama(x, z) ? this.terrain.levelAt(x, z) : this.beyond(x, z));
  waterAt = (x: number, z: number): number | null => { const wl = this.levelAt(x, z); return wl !== null && this.heightAt(x, z) < wl ? wl : null; };

  /** the kind of ground at a point of the world (outside the diorama) */
  private groundFor(x: number, z: number, h: number, slope: number, N: Noise2D) {
    const t = this.terrain;
    const hw = t.width / 2, hd = t.depth / 2;
    const out = Math.hypot(x - clamp(x, -hw, hw), z - clamp(z, -hd, hd));
    const spot = this.field!.bed?.(x, z), wl = this.beyond(x, z, spot);
    // close to the box, its ground's own pattern carries on outward (mirrored, so nothing is
    // stretched), with a ragged edge
    if (out < SKIRT + N.fbm(x * 0.12, z * 0.12, 2) * SKIRT * 0.8) {
      const [mx, mz] = mirrorInto(x, z, hw, hd);
      const mh = t.heightAt(mx, mz), ml = t.levelAt(mx, mz);
      const dry = ml === null || mh > ml + 0.45;
      const g = t.paint[clamp(Math.round((mz + hd) / t.paintGrid.dz), 0, t.nz - 1) * t.nx + clamp(Math.round((mx + hw) / t.paintGrid.dx), 0, t.nx - 1)];
      const steep = g === G.rock || g === G.cliff;
      if ((dry || (wl !== null && h < wl)) && (!steep || slope > 0.6)) return g;
    }
    if (spot?.on !== undefined) return spot.on;
    const above = h - this.base, over = wl === null ? 99 : h - wl;
    return this.style.pick({
      x, z, h, above, rel: clamp(above / Math.max(4, this.profile.mountains * 0.6), 0, 1), slope,
      wet: this.waterLevel === null ? 99 : over < 0 ? over : (spot ? spot.shore ?? over * 8 : this.shoreDist(x, z, out)) * 0.2, over, hard: spot?.hard ?? 0,
      n1: N.fbm(x * 0.08, z * 0.08, 3), n2: N.noise(x * 0.3, z * 0.3),
    });
  }

  private shoreAt = (x: number, z: number) => { const { bed } = this.field!; return bed ? bed(x, z).shore ?? 99 : this.shoreDist(x, z, this.cont!.outside(x, z)); };
  /** roughly how many metres a point is from open water: the creek, a pond or a lake */
  private shoreDist(x: number, z: number, out: number) {
    const f = this.field!, P = this.profile;
    let m = 99;
    if (f.riverWidth > 0) m = Math.min(m, f.riverDist(x, z) - f.riverWidth / 2);
    m = Math.min(m, f.pondDist(x, z));
    if (P.lakes > 0 && out > NEAR + BLEND * 0.3) {
      const l = this.N.fbm(x / 130 + 40, z / 130 - 20, 3);
      m = Math.min(m, Math.max(0, l - (-0.5 + P.lakes * 0.38) - 0.03) * 170);
    }
    return Math.max(0, m);
  }

  /* ======================= start / stop ======================= */
  start() {
    const e = this.e, t = e.terrain;
    if (!t || this.active) return;
    this.terrain = t;
    this.runId++;
    const biome = e.doc.biome, gen = e.terrainGen() ?? { recipe: { seed: t.seed, relief: 0.4, width: t.width, depth: t.depth }, norm: 0 };
    this.sea = isSeaFloor(t);
    const own = STYLE_BY_ID[gen.recipe.paint ?? ''];
    // the diorama's own land, carried on outward (its creek too, for hundreds of metres)
    const field = (this.field = fieldHeight(gen, 700));
    this.style = own && (this.sea ? own.sea : field.bed) ? own : styleForBiome(biome);
    this.biome = biome === 'blank' ? (this.sea ? 'reef' : 'grassland') : this.sea ? biome : (PROFILES[biome] ? biome : BIOME_OF_STYLE[this.style.id] ?? 'grassland');
    this.profile = { relief: 1.6, scale: 1 / 45, ridges: 0.8, mountains: 12, dunes: 0, lakes: 0.3, ...PROFILES[this.biome] } as Profile;
    this.N = new Noise2D(t.seed * 7 + 101);
    // settle the world at the height of the diorama's edges
    const edge: number[] = [];
    for (let i = 0; i < t.nx; i += 2) edge.push(t.h(i, 0), t.h(i, t.nz - 1));
    for (let j = 0; j < t.nz; j += 2) edge.push(t.h(0, j), t.h(t.nx - 1, j));
    edge.sort((a, b) => a - b);
    this.base = edge[Math.floor(edge.length / 2)] ?? 0;
    this.waterLevel = t.waterLevel ?? (this.profile.lakes > 0.05 && !field.bed ? this.base - 0.5 : null);
    this.beyond = t.levels ? levelBeyond(t, field.bed) : () => this.waterLevel;
    this.near = Math.max(t.width, t.depth) * 0.6 + NEAR;
    this.cont = new EdgeContinuation(t, field.height);
    this.radius = e.quality === 'high' ? 6 : e.quality === 'medium' ? 5 : 4;
    this.waterMat = e.water ? waterMaterial({ DEPTH_ATTR: 1 }, e.water.material.uniforms) : null;
    const snowy = e.scenery.snowy;
    this.kit = new CoverKit(e.quality, snowy ? 'winter' : e.env.season, t.seed + 5);
    this.active = true;
    this.centre = { cx: 1e9, cz: 1e9 };
    e.scene.add(this.group);
    this.beds = this.whatGrows();
    this.plants = new Planting(e.renderer, e.quality);
    this.plants.on({ width: 1e6, depth: 1e6, levelAt: this.levelAt, heightAt: this.drawnAt }, snowy ? 'winter' : e.env.season);
    this.group.add(this.plants.group);
    this.wild = true;
    this.prepareAnimals();
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.runId++;
    for (const c of this.chunks.values()) this.disposeChunk(c);
    this.chunks.clear();
    this.building.clear();
    this.plants?.dispose();
    this.plants = null;
    this.sown.tall.clear(); this.sown.low.clear();
    for (const r of this.roamers) this.dropRoamer(r);
    this.roamers = [];
    this.kit?.dispose();
    this.kit = null;
    this.waterMat?.dispose();
    this.waterMat = null;
    this.e.scene.remove(this.group);
    this.cont = null;
    this.field = null;
  }

  /** how far the walker can see (m), for fog */
  get viewDistance() { return (this.radius + 0.5) * CHUNK; }

  /* ======================= per frame ======================= */
  update(dt: number, pos: THREE.Vector3) {
    if (!this.active) return;
    const cx = Math.floor(pos.x / CHUNK), cz = Math.floor(pos.z / CHUNK);
    if (cx !== this.centre.cx || cz !== this.centre.cz) {
      const first = this.centre.cx === 1e9;
      this.centre = { cx, cz };
      this.refreshChunks(first);
    }
    // build what is missing, nearest first, within a few milliseconds a frame
    const t0 = performance.now();
    const budget = this.e.quality === 'low' ? 5 : 7;
    while (performance.now() - t0 < budget) {
      const job = this.nextJob();
      if (!job) break;
      job();
    }
    if (this.wild && !this.sowing && performance.now() - this.sownAt > 400) void this.plant(this.runId);
    this.plants?.update(this.e.camera);
    this.updateRoamers(dt, pos);
  }

  /** chunks wanted around the walker and the detail each needs */
  private wanted() {
    const out: { key: string; cx: number; cz: number; segs: number; ring: number }[] = [];
    const R = this.radius, { cx, cz } = this.centre;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const ring = Math.max(Math.abs(dx), Math.abs(dz));
      if (Math.hypot(dx, dz) > R + 0.5) continue;
      const segs = ring <= 1 ? 32 : ring <= 3 ? 16 : 8;
      out.push({ key: `${cx + dx},${cz + dz}`, cx: cx + dx, cz: cz + dz, segs, ring });
    }
    return out.sort((a, b) => a.ring - b.ring);
  }

  private queue: { key: string; cx: number; cz: number; segs: number; ring: number }[] = [];
  private refreshChunks(first: boolean) {
    const want = this.wanted();
    const keep = new Set(want.map((w) => w.key));
    for (const [k, c] of this.chunks) if (!keep.has(k)) { this.disposeChunk(c); this.chunks.delete(k); }
    this.wild = true;
    this.queue = want.filter((w) => { const c = this.chunks.get(w.key); return !c || c.segs !== w.segs || (!c.cover && w.ring <= 1) || (c.cover && w.ring > 1); });
    // the ground under the walker's feet is built straight away
    if (first) for (const w of this.queue.filter((q) => q.ring === 0)) this.buildChunk(w);
  }

  private nextJob(): (() => void) | null {
    while (this.queue.length) {
      const w = this.queue.shift()!;
      const c = this.chunks.get(w.key);
      if (c && c.segs === w.segs) {
        // only its groundcover changes
        if (w.ring <= 1 && !c.cover) return () => this.coverChunk(c);
        if (w.ring > 1 && c.cover) return () => { this.group.remove(c.cover!.group); c.cover!.clear(); c.cover = null; };
        continue;
      }
      return () => this.buildChunk(w);
    }
    return null;
  }

  /* ======================= chunks ======================= */
  private buildChunk(w: { key: string; cx: number; cz: number; segs: number; ring: number }) {
    const t = this.terrain;
    const segs = w.segs, n = segs + 1, step = CHUNK / segs;
    const x0 = w.cx * CHUNK, z0 = w.cz * CHUNK;
    // heights on a grid one vertex wider all round (for normals and the paint border)
    const P = n + 2;
    const H = new Float32Array(P * P);
    for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) H[j * P + i] = this.heightAt(x0 + (i - 1) * step, z0 + (j - 1) * step);
    const hw = t.width / 2 - 1e-3, hd = t.depth / 2 - 1e-3;
    const inside = (x: number, z: number) => Math.abs(x) < hw && Math.abs(z) < hd;
    const N = this.N;
    // ground types, one texel per vertex plus a border so edges match the next chunk
    const paint = new Uint8Array(P * P);
    for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) {
      const x = x0 + (i - 1) * step, z = z0 + (j - 1) * step;
      const hx = (H[j * P + Math.min(P - 1, i + 1)] - H[j * P + Math.max(0, i - 1)]) / (2 * step);
      const hz = (H[Math.min(P - 1, j + 1) * P + i] - H[Math.max(0, j - 1) * P + i]) / (2 * step);
      paint[j * P + i] = this.groundFor(x, z, H[j * P + i], Math.hypot(hx, hz), N);
    }
    const skirt = n * 4;
    const pos = new Float32Array((n * n + skirt) * 3), nor = new Float32Array((n * n + skirt) * 3), col = new Float32Array((n * n + skirt) * 3);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, g = (j + 1) * P + (i + 1);
      const x = x0 + i * step, z = z0 + j * step;
      let y = H[g];
      if (inside(x, z)) y -= 0.08; // tucked under the diorama's own surface
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      const hx = H[g - 1] - H[g + 1], hz = H[g - P] - H[g + P];
      const l = Math.hypot(hx, 2 * step, hz);
      nor[k * 3] = hx / l; nor[k * 3 + 1] = (2 * step) / l; nor[k * 3 + 2] = hz / l;
      const cav = (H[g - 1] + H[g + 1] + H[g - P] + H[g + P]) / 4 - H[g];
      const ao = cav > 0 ? 1 - 0.3 * Math.tanh(cav * 1.8) : 1 + 0.07 * Math.tanh(-cav * 2);
      col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = ao;
    }
    // skirts hang down from every edge so neighbours of a different detail never show a gap
    const drop = step * 1.5 + 0.6;
    const edges: number[][] = [[], [], [], []];
    for (let q = 0; q < n; q++) { edges[0].push(q); edges[1].push((n - 1) * n + q); edges[2].push(q * n); edges[3].push(q * n + n - 1); }
    let sv = n * n;
    const idx: number[] = [];
    for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      // the diorama draws its own ground: leave a hole under it
      if (inside(pos[a * 3], pos[a * 3 + 2]) && inside(pos[d * 3], pos[d * 3 + 2]) && inside(pos[b * 3], pos[b * 3 + 2]) && inside(pos[c * 3], pos[c * 3 + 2])) continue;
      idx.push(a, c, b, b, c, d);
    }
    for (let e = 0; e < 4; e++) {
      const list = edges[e], start = sv;
      for (const k of list) {
        pos[sv * 3] = pos[k * 3]; pos[sv * 3 + 1] = pos[k * 3 + 1] - drop; pos[sv * 3 + 2] = pos[k * 3 + 2];
        nor[sv * 3] = nor[k * 3]; nor[sv * 3 + 1] = nor[k * 3 + 1]; nor[sv * 3 + 2] = nor[k * 3 + 2];
        col[sv * 3] = col[sv * 3 + 1] = col[sv * 3 + 2] = 0.8;
        sv++;
      }
      for (let q = 0; q < list.length - 1; q++) {
        const a = list[q], b = list[q + 1], a2 = start + q, b2 = start + q + 1;
        idx.push(a, b, a2, b, b2, a2, a, a2, b, b, a2, b2); // both windings: seen from either side
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const tex = createPaintTexture(paint, P, P);
    const mat = createGroundMaterial({ paint: tex, x0: x0 - step, z0: z0 - step, dx: step, dz: step, nx: P, nz: P, overlay: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = w.ring <= 2;
    mesh.name = 'endless-chunk';
    const water = this.buildWater(x0, z0, segs, step, H, P);
    const old = this.chunks.get(w.key);
    const chunk: Chunk = {
      key: w.key, cx: w.cx, cz: w.cz, segs, mesh, water, cover: null, paint,
      grid: { paint, nx: P, nz: P, x0: x0 - step, z0: z0 - step, dx: step, dz: step }, heights: H,
    };
    if (old) this.disposeChunk(old);
    this.chunks.set(w.key, chunk);
    if (old) this.plants?.follow(x0, x0 + CHUNK, z0, z0 + CHUNK); // (its plants stand on the finer or coarser ground)
    this.group.add(mesh);
    if (water) this.group.add(water);
    if (w.ring <= 1) this.coverChunk(chunk);
    this.wild = true;
  }

  /** water over the cells of a chunk that dip below the water level (not over the diorama: it has its own) */
  private buildWater(x0: number, z0: number, segs: number, step: number, H: Float32Array, P: number) {
    if (this.waterLevel === null || !this.waterMat || this.e.scenery.deepWater) return null;
    const t = this.terrain, hw = t.width / 2, hd = t.depth / 2;
    const pos: number[] = [], dep: number[] = [], idx: number[] = [], n = segs + 1, L = Array.from({ length: n * n }, (_, k) => this.beyond(x0 + (k % n) * step, z0 + Math.floor(k / n) * step));
    const quad = (ax: number, az: number, bx: number, bz: number) => {
      if (bx - ax < 1e-4 || bz - az < 1e-4) return;
      // (a corner on dry land, away from the river, takes the height the water has at the others)
      const v = pos.length / 3, at = [[ax, az], [bx, az], [ax, bz], [bx, bz]], own = at.map(([x, z]) => this.beyond(x, z)), some = own.filter((l) => l !== null);
      if (!some.length) return;
      const mean = some.reduce((a, l) => a + l, 0) / some.length;
      at.forEach(([x, z], q) => { const wl = own[q] ?? mean; pos.push(x, wl, z); dep.push(wl - this.heightAt(x, z)); });
      idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    };
    const low = (h: number, l: number | null) => l !== null && h < l + 0.02;
    for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) {
      const g = (j + 1) * P + (i + 1), k = j * n + i;
      if (!low(H[g], L[k]) && !low(H[g + 1], L[k + 1]) && !low(H[g + P], L[k + n]) && !low(H[g + P + 1], L[k + n + 1])) continue;
      const ax = x0 + i * step, az = z0 + j * step, bx = ax + step, bz = az + step;
      // cut the diorama's box out of the cell: up to four strips around it
      if (bx <= -hw || ax >= hw || bz <= -hd || az >= hd) { quad(ax, az, bx, bz); continue; }
      quad(ax, az, Math.min(bx, -hw), bz);
      quad(Math.max(ax, hw), az, bx, bz);
      const mx0 = Math.max(ax, -hw), mx1 = Math.min(bx, hw);
      quad(mx0, az, mx1, Math.min(bz, -hd));
      quad(mx0, Math.max(az, hd), mx1, bz);
    }
    if (!pos.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, this.waterMat);
    m.renderOrder = 1;
    m.name = 'endless-water';
    return m;
  }

  /** grass, flowers and pebbles on a chunk near the walker */
  private coverChunk(c: Chunk) {
    if (!this.kit || c.cover) return;
    const t = this.terrain;
    const x0 = c.cx * CHUNK, z0 = c.cz * CHUNK;
    const cover = new Groundcover();
    cover.buildPatch({
      heightAt: this.heightAt,
      groundAt: (x, z) => {
        if (this.inDiorama(x, z)) return GROUND_TYPES[G.salt];
        return GROUND_TYPES[dominant(c.grid, x, z)] ?? GROUND_TYPES[0];
      },
      slopeAt: (x, z) => { const e = 0.5; return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); },
      levelAt: this.levelAt,
    }, this.kit, x0, x0 + CHUNK, z0, z0 + CHUNK, this.e.env.grass * 0.75, t.seed + c.cx * 7919 + c.cz * 104729);
    c.cover = cover;
    this.group.add(cover.group);
  }

  private disposeChunk(c: Chunk) {
    this.group.remove(c.mesh);
    c.mesh.geometry.dispose();
    const mat = c.mesh.material as THREE.MeshStandardMaterial;
    (mat.userData.ground?.uPaint.value as THREE.Texture | undefined)?.dispose();
    mat.dispose();
    if (c.water) { this.group.remove(c.water); c.water.geometry.dispose(); }
    if (c.cover) { this.group.remove(c.cover.group); c.cover.clear(); }
  }

  /* ======================= plants ======================= */
  /** the height of the ground as it is drawn: coarser, far from the walker, than the land it stands for */
  private drawnAt = (x: number, z: number) => {
    const c = this.chunks.get(`${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`);
    if (!c) return this.heightAt(x, z);
    const { segs, heights: h } = c, P = segs + 3, u = ((x - c.cx * CHUNK) / CHUNK) * segs, v = ((z - c.cz * CHUNK) / CHUNK) * segs, i = Math.min(segs - 1, Math.floor(u)), j = Math.min(segs - 1, Math.floor(v));
    // (a cell is two triangles, which meet along the line from its near left to its far right corner)
    const a = u - i, b = v - j, k = (j + 1) * P + i + 1;
    return a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + P] - h[k]) * b : h[k + P + 1] + (h[k + P] - h[k + P + 1]) * (1 - a) + (h[k + 1] - h[k + P + 1]) * (1 - b);
  };
  private slopeOf = (x: number, z: number) => { const e = 0.6; return Math.hypot(this.drawnAt(x + e, z) - this.drawnAt(x - e, z), this.drawnAt(x, z + e) - this.drawnAt(x, z - e)) / (2 * e); };

  /**
   * What grows out here. On a sea floor and its coasts it is the garden of its kind; on land the diorama's own plants and
   * stones, as thick as they stand in it, or its habitat's if there are too few to make a landscape.
   */
  private whatGrows(): { tall: Bed[]; low: Bed[] } {
    const { e, terrain: t } = this, garden = gardenOn(this.biome, this.style.id);
    let { beds } = garden;
    if (!this.sea && !this.field!.bed) {
      const counts = new Map<string, { def: AssetDef; n: number }>();
      const count = (def: AssetDef, n: number) => { if (!def.water && ['plants', 'fungi', 'land'].includes(def.category) && ['flora', 'garden', 'deciduous', 'rock', 'plant'].includes(def.family)) counts.set(def.id, { def, n: n + (counts.get(def.id)?.n ?? 0) }); };
      for (const a of e.actorList) if (!a.isClone) count(a.def, 1);
      for (const p of e.planted) count(p.def, p.n);
      const { on } = beds.find((b) => !b.on.rock) ?? { on: {} }, area = Math.max(200, t.width * t.depth) / 100;
      if ([...counts.values()].filter((c) => c.def.category === 'plants').length >= 3) {
        beds = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 14).map(({ def, n }) => ({ asset: def.id, n: Math.min(3, n / area), on: def.category === 'land' ? { ...on, rock: 1, scree: 1, gravel: 1 } : on, deep: [-99, -0.15], steep: [0, 0.65], s: [0.75, 1.25], clump: 0.5 }));
      }
    }
    const tall = (b: Bed) => { const box = boxOf(b.asset); return !!b.reach || (!!box && box[4] > TALL); };
    // (one colour of each kind will do for a slow device)
    if (e.quality === 'low') beds = beds.map((b) => ({ ...b, colours: undefined }));
    return { tall: beds.filter(tall), low: beds.filter((b) => !tall(b)) };
  }

  /** plants the chunks the walker has come near to and clears those left behind */
  private async plant(run: number) {
    const plants = this.plants, { centre, chunks, sown, terrain: t } = this;
    if (!plants) return;
    this.wild = false; this.sowing = true;
    const ring = (key: string) => { const [x, z] = key.split(',').map(Number); return Math.max(Math.abs(x - centre.cx), Math.abs(z - centre.cz)); };
    const reach = { tall: this.sea ? TALL_AT_SEA : this.radius, low: LOW }, add: NewPlant[] = [], isTall = new Set(this.beds.tall.map((b) => b.asset));
    const land = {
      width: 1e6, depth: 1e6, levelAt: this.levelAt, heightAt: this.drawnAt, slopeAt: this.slopeOf, shore: () => this.shoreAt,
      groundAt: (x: number, z: number) => { const c = chunks.get(`${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`); return GROUND_TYPES[c ? dominant(c.grid, x, z) : 0]; },
    };
    for (const what of ['tall', 'low'] as const) {
      // (what was planted stays a little longer than it takes to plant it, for a walker who turns back)
      for (const key of [...sown[what]]) if (!chunks.has(key) || ring(key) > reach[what] + 1) sown[what].delete(key);
      if (!this.beds[what].length) continue;
      for (const [key, c] of chunks) {
        if (sown[what].has(key) || ring(key) > reach[what]) continue;
        sown[what].add(key);
        const minX = c.cx * CHUNK, minZ = c.cz * CHUNK, seed = Math.abs((c.cx * 73856093) ^ (c.cz * 19349663) ^ (t.seed * 83492791)) % 1e6;
        add.push(...growGarden(land, this.beds[what], { seed: seed + (what === 'tall' ? 0 : 7), pattern: t.seed, rect: { minX, maxX: minX + CHUNK, minZ, maxZ: minZ + CHUNK }, within: (x, z) => (this.inDiorama(x, z, 1.5) ? 0 : 1) }));
      }
    }
    const gone = new Set<number>();
    plants.plants.forEach((p, i) => { if (!sown[isTall.has(plants.kinds[p.kind].asset) ? 'tall' : 'low'].has(`${Math.floor(p.x / CHUNK)},${Math.floor(p.z / CHUNK)}`)) gone.add(i); });
    if (add.length || gone.size) await plants.change(add, gone);
    if (run === this.runId) { this.sowing = false; this.sownAt = performance.now(); }
  }

  /* ======================= animals ======================= */
  private prepareAnimals() {
    const e = this.e;
    const seen = new Map<string, AssetDef>();
    for (const a of e.actorList) {
      const d = a.def;
      if (a.isClone || d.category !== 'animals' || d.loco === 'sessile' || d.loco === 'scenery' || d.family === 'water' || d.family === 'aquarium') continue;
      if ((d.loco === 'swim' || d.water) && this.waterLevel === null) continue;
      seen.set(d.id, d);
    }
    let defs = [...seen.values()];
    if (defs.length < 2) {
      const pool = CATALOG.filter((d) => d.category === 'animals' && d.biomes.includes(this.biome) && (this.sea ? d.loco === 'swim' && (d.realLength ?? 1) > 0.05 : (d.family === 'mammal' || d.family === 'bird') && d.loco !== 'swim'));
      const R = rng(this.terrain.seed * 5 + 3);
      while (defs.length < 3 && pool.length) defs.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
    }
    this.animalDefs = defs;
    this.spawnTimer = 1;
  }

  private get roamTarget() { return this.animalDefs.length ? (this.e.quality === 'high' ? 12 : this.e.quality === 'medium' ? 8 : 5) : 0; }

  private worldQuery(home: THREE.Vector3): WorldQuery {
    return {
      ...this.e.worldQuery, groundAt: this.heightAt, waterAt: this.waterAt,
      bounds: { minX: home.x - 60, maxX: home.x + 60, minZ: home.z - 60, maxZ: home.z + 60 },
    };
  }

  private updateRoamers(dt: number, pos: THREE.Vector3) {
    for (const r of [...this.roamers]) {
      if (r.actor.root.position.distanceTo(pos) > 120) { this.dropRoamer(r); this.roamers.splice(this.roamers.indexOf(r), 1); continue; }
      r.actor.update(dt, this.e.time, this.worldQuery(r.home), true);
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && !this.spawning && this.roamers.length < this.roamTarget) {
      this.spawnTimer = 1.5;
      void this.spawnRoamer(pos.clone(), this.runId);
    }
  }

  private async spawnRoamer(near: THREE.Vector3, run: number) {
    const defs = this.animalDefs;
    if (!defs.length) return;
    this.spawning = true;
    try {
      const R = Math.random;
      const def = defs[Math.floor(R() * defs.length)];
      const swims = def.loco === 'swim' || !!def.water;
      let spot: THREE.Vector3 | null = null;
      for (let k = 0; k < 24 && !spot; k++) {
        const a = R() * Math.PI * 2, d = 22 + R() * 55;
        const x = near.x + Math.cos(a) * d, z = near.z + Math.sin(a) * d;
        if (this.inDiorama(x, z, 2)) continue;
        const wet = this.waterAt(x, z) !== null;
        if (wet !== swims) continue;
        spot = new THREE.Vector3(x, this.heightAt(x, z), z);
      }
      if (!spot) return;
      const model = await buildModel(def, {}, this.e.quality, this.e.env.trueScale);
      if (run !== this.runId || !this.active) return;
      const deep = Math.max(0, (this.levelAt(spot.x, spot.z) ?? spot.y) - spot.y - 1.5), lift = def.loco === 'fly' ? 3 + R() * 5 : def.loco === 'swim' ? Math.min(deep, 0.6 + R() * 5) : 0;
      const actor = new Actor({ id: uid('roam'), asset: def.id, name: def.name, params: {}, pos: [spot.x, spot.y, spot.z], rotY: R() * Math.PI * 2, scale: 1, lift, grounded: true }, def);
      actor.setModel(model);
      model.setNight?.(this.e.skyState.night);
      this.group.add(actor.root);
      actor.followGround(this.worldQuery(spot));
      actor.setHome();
      this.roamers.push({ actor, home: spot });
    } catch (err) {
      console.warn('endless: could not add an animal', err);
    } finally {
      this.spawning = false;
    }
  }

  private dropRoamer(r: Roamer) {
    r.actor.dispose();
    this.group.remove(r.actor.root);
    disposeObject(r.actor.root, false);
  }

  /** nights light up fireflies and glowing fungi out here too */
  setNight(v: number) { for (const r of this.roamers) r.actor.model?.setNight?.(v); }
}

const _types = [0, 0, 0, 0], _scores = [0, 0, 0, 0];
function dominant(g: PaintGrid, x: number, z: number) {
  const n = groundScores(g, x, z, _types, _scores);
  let best = 0;
  for (let k = 1; k < n; k++) if (_scores[k] > _scores[best]) best = k;
  return _types[best];
}
