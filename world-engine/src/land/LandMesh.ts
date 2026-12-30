import * as THREE from 'three';
import type { Quality } from '../core/types.ts';

/** cells along the side of a block */
const BLOCK = 64;

interface Block { mesh: THREE.Mesh; details: (THREE.BufferGeometry | null)[]; i0: number; j0: number; i1: number; j1: number; box: THREE.Box3; sphere: THREE.Sphere; level: number }
/** the land a mesh shows: a grid of heights, and where the grid lies */
export interface LandGrid { nx: number; nz: number; width: number; depth: number; dx: number; dz: number; heights: Float32Array; heightAt(x: number, z: number): number }

/**
 * The surface of a land, drawn in square blocks that share one set of vertices: blocks out of view cost nothing, and
 * far ones are drawn with fewer triangles. A block's edge always keeps every vertex, so blocks of different detail meet
 * without a gap.
 */
export class LandMesh extends THREE.Group {
  readonly position3: THREE.BufferAttribute;
  readonly normal3: THREE.BufferAttribute;
  readonly shade3: THREE.BufferAttribute;
  private blocks: Block[] = [];
  private skirt: THREE.Mesh | null = null;

  constructor(private grid: LandGrid, readonly material: THREE.Material) {
    super();
    const n = grid.nx * grid.nz;
    this.position3 = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.normal3 = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.shade3 = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    for (let j0 = 0; j0 < grid.nz - 1; j0 += BLOCK) for (let i0 = 0; i0 < grid.nx - 1; i0 += BLOCK) {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      mesh.name = 'terrain-surface';
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.raycast = () => {};
      const b: Block = { mesh, details: [], i0, j0, i1: Math.min(grid.nx - 1, i0 + BLOCK), j1: Math.min(grid.nz - 1, j0 + BLOCK), box: new THREE.Box3(), sphere: new THREE.Sphere(), level: -1 };
      this.blocks.push(b);
      this.add(mesh);
      this.show(b, 0);
    }
  }

  private show(b: Block, level: number) {
    if (b.level === level) return;
    b.level = level;
    if (!b.details[level]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', this.position3);
      g.setAttribute('normal', this.normal3);
      g.setAttribute('color', this.shade3);
      g.setIndex(new THREE.BufferAttribute(blockIndex(this.grid.nx, b, level), 1));
      g.boundingBox = b.box;
      g.boundingSphere = b.sphere;
      b.details[level] = g;
    }
    b.mesh.geometry = b.details[level]!;
  }

  /** the heights changed inside a part of the grid: measure the blocks it touches again */
  measure(i0: number, j0: number, i1: number, j1: number) {
    const { nx, heights, dx, dz, width, depth } = this.grid;
    for (const b of this.blocks) {
      if (b.i1 < i0 || b.i0 > i1 || b.j1 < j0 || b.j0 > j1) continue;
      let lo = Infinity, hi = -Infinity;
      for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) { const h = heights[j * nx + i]; if (h < lo) lo = h; if (h > hi) hi = h; }
      b.box.min.set(b.i0 * dx - width / 2, lo, b.j0 * dz - depth / 2);
      b.box.max.set(b.i1 * dx - width / 2, hi, b.j1 * dz - depth / 2);
      b.box.getBoundingSphere(b.sphere);
    }
  }

  /** choose each block's detail for an eye: a cell never shows much larger than a dozen pixels because of it */
  view(eye: THREE.Vector3, quality: Quality) {
    if (this.blocks.length < 9) return;
    const near = Math.max(this.grid.dx, this.grid.dz) * (quality === 'high' ? 170 : quality === 'medium' ? 95 : 45);
    for (const b of this.blocks) {
      const d = b.box.distanceToPoint(eye);
      let level = 0;
      while (level < 3 && d > near * (1 << level)) level++;
      this.show(b, level);
    }
  }

  /** a hem that hangs from the land's outer edge, for when more land lies around it: it hides the seam between the two */
  hem(on: boolean) {
    if (this.skirt) { this.remove(this.skirt); this.skirt.geometry.dispose(); this.skirt = null; }
    if (!on) return;
    const { nx, nz } = this.grid, rim: number[] = [], idx: number[] = [];
    for (let i = 0; i < nx; i++) rim.push(i);
    for (let j = 1; j < nz; j++) rim.push(j * nx + nx - 1);
    for (let i = nx - 2; i >= 0; i--) rim.push((nz - 1) * nx + i);
    for (let j = nz - 2; j >= 0; j--) rim.push(j * nx);
    const n = rim.length, g = new THREE.BufferGeometry(), copy = (from: THREE.BufferAttribute, drop: number) => {
      const a = new Float32Array(n * 6);
      rim.forEach((k, r) => { for (const o of [0, 3]) { a[r * 6 + o] = from.getX(k); a[r * 6 + o + 1] = from.getY(k) - (o ? drop : 0); a[r * 6 + o + 2] = from.getZ(k); } });
      return new THREE.BufferAttribute(a, 3);
    };
    for (let r = 0; r < n - 1; r++) { const a = r * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    g.setAttribute('position', copy(this.position3, 1.2)); g.setAttribute('normal', copy(this.normal3, 0)); g.setAttribute('color', copy(this.shade3, 0));
    g.setIndex(idx);
    this.skirt = new THREE.Mesh(g, this.material);
    this.skirt.receiveShadow = true;
    this.skirt.raycast = () => {};
    this.add(this.skirt);
  }

  /** finds where a ray meets the ground by walking along it over the heights (every triangle would be far slower) */
  override raycast(raycaster: THREE.Raycaster, hits: THREE.Intersection[]) {
    const { grid } = this, ray = raycaster.ray.clone().applyMatrix4(this.matrixWorld.clone().invert());
    const all = this.blocks.reduce((box, b) => box.union(b.box), new THREE.Box3()).expandByScalar(0.01), p = new THREE.Vector3();
    if (!all.containsPoint(ray.origin)) { if (!ray.intersectBox(all, p)) return; } else p.copy(ray.origin);
    const step = Math.min(grid.dx, grid.dz) * 0.6, d = ray.direction, far = p.distanceTo(ray.origin) + all.getSize(new THREE.Vector3()).length();
    let t = p.distanceTo(ray.origin), before = ray.at(t, p).y - grid.heightAt(p.x, p.z);
    if (before < 0 && all.containsPoint(ray.origin)) return;
    for (; t < far; t += step) {
      ray.at(t + step, p);
      if (Math.abs(p.x) > grid.width / 2 || Math.abs(p.z) > grid.depth / 2) { if (t > step * 4 && before < 0) return; before = 1; continue; }
      const above = p.y - grid.heightAt(p.x, p.z);
      if (above <= 0 && before >= 0) {
        let a = t, b = t + step;
        for (let k = 0; k < 14; k++) { const m = (a + b) / 2; ray.at(m, p); if (p.y > grid.heightAt(p.x, p.z)) a = m; else b = m; }
        ray.at(b, p);
        // (a ray that comes in through a cut side of the land meets the wall, not the ground)
        if (Math.abs(p.y - grid.heightAt(p.x, p.z)) > step * 2) return;
        const point = p.clone().applyMatrix4(this.matrixWorld), distance = point.distanceTo(raycaster.ray.origin);
        if (distance < raycaster.near || distance > raycaster.far) return;
        const e = grid.dx, normal = new THREE.Vector3(grid.heightAt(p.x - e, p.z) - grid.heightAt(p.x + e, p.z), 2 * e, grid.heightAt(p.x, p.z - e) - grid.heightAt(p.x, p.z + e)).normalize();
        hits.push({ distance, point, object: this.blocks[0].mesh, face: { a: 0, b: 0, c: 0, normal, materialIndex: 0 } as THREE.Face });
        return;
      }
      before = above;
      if (d.y >= 0 && p.y > all.max.y) return;
    }
  }

  dispose() { for (const b of this.blocks) for (const g of b.details) g?.dispose(); this.skirt?.geometry.dispose(); this.material.dispose(); }
}

/** the triangles of a block: two to a cell, or a fan round the middle of each group of 2, 4 or 8 cells */
function blockIndex(nx: number, b: { i0: number; j0: number; i1: number; j1: number }, level: number) {
  const idx: number[] = [], at = (i: number, j: number) => j * nx + i;
  if (level === 0) {
    for (let j = b.j0; j < b.j1; j++) for (let i = b.i0; i < b.i1; i++) {
      const p = at(i, j), q = p + 1, r = p + nx, s = r + 1;
      if ((i + j) & 1) idx.push(p, r, q, q, r, s); else idx.push(p, r, s, p, s, q);
    }
    return new Uint32Array(idx);
  }
  const c = 1 << level;
  for (let j = b.j0; j < b.j1; j += c) for (let i = b.i0; i < b.i1; i += c) {
    const i1 = Math.min(b.i1, i + c), j1 = Math.min(b.j1, j + c), ring: number[] = [];
    // once round the group, taking every vertex along the block's own edge
    const side = (from: [number, number], to: [number, number], fine: boolean) => {
      const n = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])), step = fine ? 1 : n;
      for (let k = 0; k < n; k += step) ring.push(at(from[0] + Math.sign(to[0] - from[0]) * k, from[1] + Math.sign(to[1] - from[1]) * k));
    };
    side([i, j], [i, j1], i === b.i0);
    side([i, j1], [i1, j1], j1 === b.j1);
    side([i1, j1], [i1, j], i1 === b.i1);
    side([i1, j], [i, j], j === b.j0);
    const mid = at((i + i1) >> 1, (j + j1) >> 1);
    for (let k = 0; k < ring.length; k++) { const p = ring[k], q = ring[(k + 1) % ring.length]; if (p !== mid && q !== mid) idx.push(mid, p, q); }
  }
  return new Uint32Array(idx);
}
