import * as THREE from 'three';
import type { Terrain } from '../land/Terrain.ts';
import type { Quality, Season } from '../core/types.ts';
import { CoverKit, Groundcover, type CoverSource } from './Groundcover.ts';

/** the side of a patch (m) */
const PATCH = 14;

/**
 * Grass, flowers and pebbles for a land too large to cover all at once: patches of it follow whoever looks, a patch a
 * frame, and thin out toward the rim. The same spot always grows the same grass.
 */
export class GrassField {
  readonly group = new THREE.Group();
  private kit: CoverKit | null = null;
  private patches = new Map<string, Groundcover>();
  private terrain: Terrain | null = null;
  private source: CoverSource | null = null;
  private density = 0;
  private avoid?: (x: number, z: number) => boolean;
  /** how far from the middle it grows (m) */
  readonly reach: number;
  private near: { eye: { value: THREE.Vector3 }; reach: { value: number } };

  constructor(readonly quality: Quality) {
    this.reach = quality === 'high' ? 58 : quality === 'medium' ? 40 : 24;
    this.near = { eye: { value: new THREE.Vector3() }, reach: { value: this.reach } };
    this.group.name = 'grass-field';
  }

  build(terrain: Terrain, density: number, season: Season, avoid?: (x: number, z: number) => boolean) {
    this.clear();
    if (density <= 0) return;
    this.terrain = terrain; this.density = density; this.avoid = avoid;
    this.source = { heightAt: (x, z) => terrain.heightAt(x, z), groundAt: (x, z) => terrain.groundAt(x, z), slopeAt: (x, z) => terrain.slopeAt(x, z), levelAt: (x, z) => terrain.levelAt(x, z), waterLevel: terrain.waterLevel };
    this.kit = new CoverKit(this.quality, season, terrain.seed, this.near);
  }

  /** moves the field: `at` is its middle, or null where no grass could be made out anyway */
  update(at: THREE.Vector3 | null) {
    const { terrain: t, kit, reach } = this;
    this.group.visible = !!at;
    if (!t || !kit || !at) return;
    this.near.eye.value.copy(at);
    const ci = Math.floor(at.x / PATCH), cj = Math.floor(at.z / PATCH), n = Math.ceil(reach / PATCH), off = (i: number, j: number) => Math.hypot(Math.max(0, Math.abs((i + 0.5) * PATCH - at.x) - PATCH / 2), Math.max(0, Math.abs((j + 0.5) * PATCH - at.z) - PATCH / 2));
    for (const [key, p] of this.patches) { const [i, j] = key.split(',').map(Number); if (off(i, j) > reach + PATCH) { this.group.remove(p.group); p.clear(); this.patches.delete(key); } }
    let best = '', far = Infinity, bi = 0, bj = 0;
    for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
      const key = `${i},${j}`, d = off(i, j);
      if (d < reach && d < far && !this.patches.has(key)) { far = d; best = key; bi = i; bj = j; }
    }
    if (!best) return;
    const p = new Groundcover(), hw = t.width / 2 - 0.15, hd = t.depth / 2 - 0.15;
    const x0 = Math.max(-hw, bi * PATCH), x1 = Math.min(hw, (bi + 1) * PATCH), z0 = Math.max(-hd, bj * PATCH), z1 = Math.min(hd, (bj + 1) * PATCH);
    if (x1 > x0 && z1 > z0) p.buildPatch(this.source!, kit, x0, x1, z0, z1, this.density, (t.seed + bi * 7919 + bj * 104729) | 0, this.avoid);
    this.patches.set(best, p);
    this.group.add(p.group);
  }

  /** the ground under part of it moved */
  follow(terrain: Terrain, x0: number, x1: number, z0: number, z1: number) { for (const p of this.patches.values()) p.follow(terrain, x0, x1, z0, z1); }

  clear() {
    for (const p of this.patches.values()) { this.group.remove(p.group); p.clear(); }
    this.patches.clear();
    this.kit?.dispose();
    this.kit = null; this.terrain = null; this.source = null;
  }
}
