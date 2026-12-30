import * as THREE from 'three';
import { GROUND_TYPES, type GroundType } from '../land/ground.ts';
import type { Terrain } from '../land/Terrain.ts';
import type { Quality, Season } from '../core/types.ts';
import { sampleNoise } from '../core/noise.ts';
import { rng } from '../core/util.ts';
import { applyWind } from '../core/wind.ts';
import { weathered } from '../sky/surface.ts';
import { SEA_KINDS, SEA_RULES, isSoft, makeSeaCover, type SeaCover, type SeaKind } from './seabed.ts';

/**
 * A tuft of slender blades that bend over, one metre high, dark at the root and light at the tip (the grass of the user's
 * Water 3). `aSide` holds how far a point lies from the middle of its blade, and the blade's own number (0..1).
 */
function tuftGeometry(blades: number, steps: number, R: () => number) {
  const pos: number[] = [], nrm: number[] = [], col: number[] = [], side: number[] = [], idx: number[] = [];
  for (let b = 0; b < blades; b++) {
    const az = R() * 6.283, d = Math.sqrt(R()) * 0.3, bx = Math.cos(az) * d, bz = Math.sin(az) * d;
    const way = az + (R() - 0.5) * 1.6, h = 0.55 + R() * 0.45, lean = 0.6 * (0.35 + R() * 0.9), fx = Math.cos(way), fz = Math.sin(way), base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, w = 0.015 * (1 - t * t) + 0.0004, y = h * (t - lean * t * t * 0.35), o = lean * h * t * t, k = Math.pow(t, 0.8), v = 0.82 + (b % 5) * 0.07;
      for (const s of i === steps ? [0] : [-1, 1]) {
        pos.push(bx + fx * o - fz * w * s, y, bz + fz * o + fx * w * s);
        nrm.push(fx * -0.25, 0.92, fz * -0.25);
        col.push((0.146 + 0.854 * k) * v, (0.2 + 0.8 * k) * v, (0.167 + 0.833 * k) * v);
        side.push(-fz * w * s, fx * w * s, (b + 0.5) / blades);
      }
      if (i < steps) { const a = base + i * 2; if (i < steps - 1) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 1, a + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 3));
  g.setIndex(idx);
  return g;
}
/** blades too far away to be drawn as thin as they are grow wider, and fewer: so a meadow keeps its colour and does not flicker */
function slender(m: THREE.Material) {
  m.onBeforeCompile = (sh) => {
    // blades are lit like the ground beneath them: the up-facing normal counts on both faces
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSide;').replace('#include <begin_vertex>', `#include <begin_vertex>
{ float away = -(modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0)).z, high = length(instanceMatrix[1].xyz), px = away * 0.0011 / (0.03 * high);
  float keep = clamp(3.2 / max(px, 1.0), 0.34, 1.0);
  transformed.xz += aSide.xy * clamp(px - 1.0, 0.0, 6.0);
  transformed *= 1.0 - smoothstep(keep - 0.08, keep + 0.02, aSide.z) * step(keep, 0.999); }`);
  };
  m.customProgramCacheKey = () => 'grass';
}

function flowerGeometry() {
  const g1 = new THREE.CylinderGeometry(0.006, 0.008, 0.28, 3).translate(0, 0.14, 0);
  const head = new THREE.IcosahedronGeometry(0.045, 0).scale(1, 0.55, 1).translate(0, 0.29, 0);
  const cols = (g: THREE.BufferGeometry, c: number) => {
    const a = new Float32Array(g.attributes.position.count * 3).fill(c);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  // stem stays green via colour < 0: we encode stem as 0.0 and petals as 1.0, then tint per instance
  const stem = cols(g1.index ? g1.toNonIndexed() : g1, 0.0);
  const petals = cols(head.index ? head.toNonIndexed() : head, 1.0);
  const merged = new THREE.BufferGeometry();
  const p = new Float32Array([...stem.attributes.position.array, ...petals.attributes.position.array]);
  const c = new Float32Array([...stem.attributes.color.array, ...petals.attributes.color.array]);
  merged.setAttribute('position', new THREE.BufferAttribute(p, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(c, 3));
  merged.computeVertexNormals();
  return merged;
}

const SEASON_TINT: Record<Season, string> = { spring: '#b8e07a', summer: '#ffffff', autumn: '#e0b060', winter: '#c9c2a8' };

/** where groundcover can grow: the diorama's terrain, or a chunk of the endless world */
export interface CoverSource {
  heightAt(x: number, z: number): number;
  /** the kind of ground at a point; with `chance` (0..1) one of those that run into each other there */
  groundAt(x: number, z: number, chance?: number): GroundType;
  slopeAt(x: number, z: number): number;
  /** the height water stands at over a point (null: none) */
  levelAt(x: number, z: number): number | null;
}

/** makes each blade shrink away as it comes to the edge of what is drawn, some sooner than others */
function fades(m: THREE.Material, near: { eye: { value: THREE.Vector3 }; reach: { value: number } }) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    sh.uniforms.uNearEye = near.eye; sh.uniforms.uNearReach = near.reach;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uNearEye; uniform float uNearReach;').replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec2 at = instanceMatrix[3].xz; float edge = 0.55 + 0.45 * fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453); transformed *= 1.0 - smoothstep(edge - 0.12, edge, distance(at, uNearEye.xz) / uNearReach); }`);
  };
  m.customProgramCacheKey = () => key() + '|near';
}

/** geometries and materials for one season & quality, shared by every patch that uses them */
export class CoverKit {
  tuft: THREE.BufferGeometry;
  grassMat: THREE.MeshLambertMaterial;
  flowerGeo: THREE.BufferGeometry;
  flowerMat: THREE.MeshLambertMaterial;
  pebbleGeo: THREE.BufferGeometry;
  pebbleMat: THREE.MeshLambertMaterial;
  leafGeo: THREE.BufferGeometry;
  leafMat: THREE.MeshLambertMaterial;
  private seaCover = new Map<SeaKind, SeaCover>();
  /** `near`: for cover that is only drawn round a point, the point and how far it reaches (it shrinks away toward there) */
  constructor(public quality: Quality, public season: Season, private seed: number, private near?: { eye: { value: THREE.Vector3 }; reach: { value: number } }) {
    this.tuft = tuftGeometry(quality === 'low' ? 6 : 9, quality === 'high' ? 3 : 2, rng(seed));
    this.grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    slender(this.grassMat);
    applyWind(this.grassMat, 1, 2.2, true);
    this.flowerGeo = flowerGeometry();
    this.flowerMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    // stems: tint the instance colour toward green on vertices flagged 0
    this.flowerMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
          #ifdef USE_INSTANCING_COLOR
          float petal = color.r;
          vColor.rgb = mix(vec3(0.27, 0.45, 0.2), instanceColor.rgb, petal);
          #endif`);
    };
    this.flowerMat.customProgramCacheKey = () => 'flowerStem';
    applyWind(this.flowerMat, 0.32, 2, true);
    this.pebbleGeo = new THREE.IcosahedronGeometry(0.07, 0).scale(1, 0.55, 0.8);
    this.pebbleMat = new THREE.MeshLambertMaterial({ flatShading: true });
    this.leafGeo = new THREE.CircleGeometry(0.035, 5).scale(1, 0.6, 1).rotateX(-Math.PI / 2).translate(0, 0.012, 0);
    this.leafMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    if (near) for (const m of [this.grassMat, this.flowerMat, this.leafMat, this.pebbleMat]) fades(m, near);
    for (const m of [this.grassMat, this.flowerMat, this.leafMat]) weathered(m, 'blades');
    weathered(this.pebbleMat);
  }
  /** what grows and lies on the floor of the sea is made when some of it is needed */
  sea(kind: SeaKind) {
    let c = this.seaCover.get(kind);
    if (!c) {
      this.seaCover.set(kind, (c = makeSeaCover(kind, this.quality, this.seed)));
      for (const m of [c.material, c.soft]) if (m) { if (this.near) fades(m, this.near); weathered(m, kind === 'seagrass' || kind === 'algae' ? 'blades' : 'solid'); }
    }
    return c;
  }
  dispose() {
    for (const c of this.seaCover.values()) { for (const g of c.forms) g.dispose(); c.material.dispose(); c.soft?.dispose(); }
    for (const g of [this.tuft, this.flowerGeo, this.pebbleGeo, this.leafGeo]) g.dispose();
    for (const m of [this.grassMat, this.flowerMat, this.pebbleMat, this.leafMat]) m.dispose();
  }
}

const KINDS = ['grass', 'flowers', 'pebbles', 'litter'] as const;
const MAX_DENSITY = Object.fromEntries(KINDS.map((k) => [k, Math.max(...GROUND_TYPES.map((g) => g[k] ?? 0))])) as Record<typeof KINDS[number], number>;

export class Groundcover {
  group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private kit: CoverKit | null = null;
  private ownsKit = true;
  count = 0;
  constructor() { this.group.name = 'groundcover'; }

  build(terrain: Terrain, density: number, quality: Quality, season: Season, seed: number, avoid?: (x: number, z: number) => boolean) {
    this.clear();
    if (density <= 0) return;
    this.kit = new CoverKit(quality, season, seed);
    this.ownsKit = true;
    this.scatter(terrain, -terrain.width / 2 + 0.15, terrain.width / 2 - 0.15, -terrain.depth / 2 + 0.15, terrain.depth / 2 - 0.15, density, seed, avoid);
  }

  /** fill a patch of ground using a shared kit (the endless world's chunks) */
  buildPatch(src: CoverSource, kit: CoverKit, x0: number, x1: number, z0: number, z1: number, density: number, seed: number, avoid?: (x: number, z: number) => boolean) {
    this.clear();
    if (density <= 0) return;
    this.kit = kit;
    this.ownsKit = false;
    this.scatter(src, x0, x1, z0, z1, density, seed, avoid);
  }

  private scatter(src: CoverSource, x0: number, x1: number, z0: number, z1: number, density: number, seed: number, avoid?: (x: number, z: number) => boolean) {
    const kit = this.kit!;
    const { quality, season } = kit;
    const R = rng(seed * 17 + 5);
    const k = density * (quality === 'high' ? 1 : quality === 'medium' ? 0.6 : 0.32), drift = new Float32Array(4);
    const pts: Record<string, number[]> = { grass: [], flowers: [], pebbles: [], litter: [] };
    const cols: Record<string, THREE.Color[]> = { grass: [], flowers: [], pebbles: [], litter: [] };
    const tint = new THREE.Color(SEASON_TINT[season]);
    const flowerPalette = ['#f7f3e8', '#ffd84a', '#c88ae0', '#ff8fb1', '#e8505b', '#7fb2ff', '#ffb347'].map((c) => new THREE.Color(c));
    const litterPalette = (season === 'autumn' ? ['#c7652b', '#d99a2b', '#a8432a', '#8a5a2b'] : ['#7a5a32', '#8b6a3a', '#6b4f2a', '#9a7a42']).map((c) => new THREE.Color(c));
    const grey = new THREE.Color('#8a8580');
    const cell = 0.5;
    const area = cell * cell;
    for (let z = z0; z < z1; z += cell) {
      for (let x = x0; x < x1; x += cell) {
        for (const kind of KINDS) {
          // candidates at the highest density any ground allows; each keeps its chance on the ground it lands on
          let n = MAX_DENSITY[kind] * area * k * (kind === 'pebbles' ? 0.6 : kind === 'grass' ? 3.4 : 1);
          while (n > 0) {
            const chance = Math.min(1, n);
            n -= 1;
            if (R() >= chance) continue;
            const px = x + R() * cell, pz = z + R() * cell;
            if (px > x1 || pz > z1) continue;
            const gt = src.groundAt(px, pz, R());
            const dens = gt[kind] ?? 0;
            if (!dens || R() * MAX_DENSITY[kind] > dens) continue;
            const h = src.heightAt(px, pz), wl = src.levelAt(px, pz);
            if (wl !== null && !(gt.sea && kind === 'pebbles') && h < wl + (kind === 'pebbles' ? -0.6 : 0.03)) continue;
            if (kind !== 'pebbles' && src.slopeAt(px, pz) > 1.3) continue;
            if (avoid && kind !== 'pebbles' && avoid(px, pz)) continue;
            let size = 0.7 + R() * 0.6;
            if (kind === 'grass') {
              // it stands high in some places and low in others, where it also lets the ground show
              sampleNoise(px * 0.05, pz * 0.05, drift);
              const lush = Math.min(1, Math.max(0, (drift[2] - 0.28) * 2.2));
              if (R() > 0.35 + 0.65 * lush) continue;
              size = (gt.tall ?? 0.36) * (0.5 + 0.5 * lush + 0.45 * R());
            }
            pts[kind].push(px, h - (kind === 'grass' ? 0.02 : 0), pz, R() * Math.PI * 2, size);
            if (kind === 'grass') {
              const base = new THREE.Color(gt.grassColor ?? '#8f9d52');
              base.offsetHSL((R() - 0.5) * 0.035, (R() - 0.5) * 0.12, (R() - 0.5) * 0.08);
              if (gt.id !== 'dry') base.multiply(tint);
              cols.grass.push(base);
            } else if (kind === 'flowers') cols.flowers.push(flowerPalette[Math.floor(R() * flowerPalette.length)]);
            else if (kind === 'pebbles') { const c = new THREE.Color(gt.color2).lerp(grey, 0.6); c.offsetHSL(0, 0, (R() - 0.5) * 0.15); cols.pebbles.push(c); }
            else cols.litter.push(litterPalette[Math.floor(R() * litterPalette.length)]);
          }
        }
      }
    }
    this.add(kit.tuft, kit.grassMat, pts.grass, cols.grass, false);
    if (season !== 'winter') this.add(kit.flowerGeo, kit.flowerMat, pts.flowers, cols.flowers, false);
    this.add(kit.pebbleGeo, kit.pebbleMat, pts.pebbles, cols.pebbles, true);
    this.add(kit.leafGeo, kit.leafMat, pts.litter, cols.litter, false);
    this.scatterSea(src, x0, x1, z0, z1, k, seed, avoid);
  }

  /** what grows and lies under water, on the kinds of sea floor that are here */
  private scatterSea(src: CoverSource, x0: number, x1: number, z0: number, z1: number, k: number, seed: number, avoid?: (x: number, z: number) => boolean) {
    const kit = this.kit!, here = new Set<GroundType>(), R = rng(seed * 23 + 11), cell = 0.5, drift = new Float32Array(4);
    for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) here.add(src.groundAt(x, z));
    for (const kind of SEA_KINDS) {
      const most = Math.max(0, ...[...here].map((g) => g[kind] ?? 0)), rule = SEA_RULES[kind];
      if (!most) continue;
      const { forms, material, soft } = kit.sea(kind), pts: number[][] = forms.map(() => []), cols: THREE.Color[][] = forms.map(() => []), palette = rule.colours.map((c) => new THREE.Color(c));
      for (let z = z0; z < z1; z += cell) for (let x = x0; x < x1; x += cell) for (let n = most * cell * cell * k; n > 0; n -= 1) {
        if (R() >= Math.min(1, n)) continue;
        const px = x + R() * cell, pz = z + R() * cell, keep = R(), pick = R(), size = R();
        if (px > x1 || pz > z1) continue;
        const dens = src.groundAt(px, pz, R())[kind] ?? 0;
        if (!dens || keep * most > dens) continue;
        const h = src.heightAt(px, pz), wl = src.levelAt(px, pz);
        if (wl === null ? !rule.dry : h > wl + rule.above) continue;
        // in drifts: many together here, few there, and each drift mostly of one form and near in colour
        sampleNoise(px * 0.045 + 0.2, pz * 0.045 + 0.7, drift);
        if (rule.drift && drift[2] < rule.drift * 0.6 && R() < rule.drift) continue;
        if (src.slopeAt(px, pz) > rule.steep || avoid?.(px, pz)) continue;
        const e = 0.18, form = Math.floor((drift[0] * 2.7 + pick * 0.55) * forms.length) % forms.length, tint = palette[Math.floor((drift[1] * 2.3 + R() * 0.4) * palette.length) % palette.length].clone();
        pts[form].push(px, h - 0.004, pz, R() * Math.PI * 2, rule.size[0] + (rule.size[1] - rule.size[0]) * size * size, (src.heightAt(px - e, pz) - src.heightAt(px + e, pz)) / (e * 2) * rule.lean, (src.heightAt(px, pz - e) - src.heightAt(px, pz + e)) / (e * 2) * rule.lean);
        cols[form].push(tint.offsetHSL((R() - 0.5) * 0.04, (R() - 0.5) * 0.12, (R() - 0.5) * 0.09));
      }
      forms.forEach((g, i) => this.add(g, isSoft(kind, i) && soft ? soft : material, pts[i], cols[i], !!rule.shadow, 7));
    }
  }

  /** `each`: how many numbers a point has: x, y, z, its turn and its size, and for what leans with the ground the way it leans (x, z) */
  private add(geo: THREE.BufferGeometry, mat: THREE.Material, pts: number[], cols: THREE.Color[], castShadow: boolean, each = 5) {
    const n = pts.length / each;
    if (!n) return;
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), lean = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const o = i * each;
      p.set(pts[o], pts[o + 1], pts[o + 2]);
      q.setFromAxisAngle(up, pts[o + 3]);
      if (each > 5) q.premultiply(lean.setFromUnitVectors(up, way.set(pts[o + 5], 1, pts[o + 6]).normalize()));
      s.setScalar(pts[o + 4]);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, cols[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    this.group.add(mesh);
    this.meshes.push(mesh);
    this.count += n;
  }

  /** keep blades, flowers, pebbles and leaves on the ground inside an area that was just sculpted */
  follow(terrain: Terrain, x0: number, x1: number, z0: number, z1: number) {
    for (const mesh of this.meshes) {
      const attr = mesh.instanceMatrix, a = attr.array as Float32Array;
      let lo = -1, hi = -1;
      for (let i = 0; i < mesh.count; i++) {
        const o = i * 16, x = a[o + 12], z = a[o + 14];
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        a[o + 13] = terrain.heightAt(x, z);
        if (lo < 0) lo = i;
        hi = i;
      }
      if (lo < 0) continue;
      attr.clearUpdateRanges();
      attr.addUpdateRange(lo * 16, (hi - lo + 1) * 16); // instances were laid out row by row, so this span is small
      attr.needsUpdate = true;
    }
  }

  clear() {
    for (const m of this.meshes) { this.group.remove(m); m.dispose(); }
    this.meshes = [];
    this.count = 0;
    if (this.kit && this.ownsKit) this.kit.dispose();
    this.kit = null;
  }
}
