import * as THREE from 'three';
import type { BuiltModel } from './builder.ts';

/** the ground a model stands on (its floors, its paving, the feet of its walls) as cells of a grid, in the frame of what holds the model */
export interface Footprint { x0: number; z0: number; nx: number; nz: number; on: Uint8Array }
const CELL = 0.3;
const known = new WeakMap<THREE.BufferGeometry, Footprint>();

const meshesOf = (root: THREE.Object3D) => { const list: THREE.Mesh[] = []; root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh); }); return list; };

/** works out, once for all copies of a model, which ground it covers */
export function footprintOf(m: BuiltModel): Footprint {
  m.object.updateWorldMatrix(true, true);
  const key = meshesOf(m.object)[0]?.geometry, had = key && known.get(key);
  if (had) return had;
  const f = footprintIn(m.object, m.object.parent ? m.object.parent.matrixWorld.clone().invert() : new THREE.Matrix4());
  if (key) known.set(key, f);
  return f;
}

/** which ground anything covers, in the frame that `back` brings the world into: one with the ground at y = 0 */
export function footprintIn(root: THREE.Object3D, back: THREE.Matrix4): Footprint {
  const at = new THREE.Matrix4(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], p = new THREE.Vector3();
  const spots = new Set<number>();
  let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
  for (const { geometry: g, matrixWorld } of meshesOf(root)) {
    at.multiplyMatrices(back, matrixWorld);
    const { position } = g.attributes, idx = g.index, n = idx ? idx.count : position.count;
    for (let t = 0; t < n; t += 3) {
      for (let q = 0; q < 3; q++) v[q].fromBufferAttribute(position, idx ? idx.getX(t + q) : t + q).applyMatrix4(at);
      const lo = Math.min(v[0].y, v[1].y, v[2].y), hi = Math.max(v[0].y, v[1].y, v[2].y);
      if (hi < 0.003 || lo > 0.4) continue;
      const long = Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])), steps = Math.max(1, Math.ceil((long / CELL) * 1.3));
      for (let a = 0; a <= steps; a++) for (let b = 0; b <= steps - a; b++) {
        p.set(0, 0, 0).addScaledVector(v[0], a / steps).addScaledVector(v[1], b / steps).addScaledVector(v[2], 1 - (a + b) / steps);
        if (p.y > 0.6 || p.y < -0.05) continue;
        const i = Math.floor(p.x / CELL), j = Math.floor(p.z / CELL);
        spots.add((i + 2048) * 4096 + j + 2048);
        if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j;
      }
    }
  }
  const nx = spots.size ? i1 - i0 + 1 : 0, nz = spots.size ? j1 - j0 + 1 : 0, on = new Uint8Array(nx * nz);
  for (const s of spots) on[((s % 4096) - 2048 - j0) * nx + Math.floor(s / 4096) - 2048 - i0] = 1;
  return { x0: i0 * CELL, z0: j0 * CELL, nx, nz, on };
}

/** whether a point of that frame lies on ground the model covers */
export function isCovered(f: Footprint, x: number, z: number): boolean {
  const i = Math.floor((x - f.x0) / CELL), j = Math.floor((z - f.z0) / CELL);
  return i >= 0 && j >= 0 && i < f.nx && j < f.nz && f.on[j * f.nx + i] === 1;
}

/**
 * The height that something which leads over water stands at (AssetDef.spans): that of the ground or the water under
 * its middle, or of the higher bank where one of its ends, `half` its length away, lies on that. Its legs reach 2.4 m
 * down, so it climbs no further than they can follow.
 */
export function spanLevel(spans: number, half: number, x: number, z: number, yaw: number, land: { groundAt(x: number, z: number): number; waterAt(x: number, z: number): number | null }): number {
  const w = land.waterAt(x, z), low = Math.max(land.groundAt(x, z), w === null ? -Infinity : w + spans), dx = Math.sin(yaw) * half * 0.96, dz = Math.cos(yaw) * half * 0.96;
  return spans ? Math.min(Math.max(low, land.groundAt(x + dx, z + dz), land.groundAt(x - dx, z - dz)), low + 2.2) : low;
}
