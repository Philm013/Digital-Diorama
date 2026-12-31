import * as THREE from 'three';
import type { Standing } from '../land/seat.ts';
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

/** the ground of a land and the water on it */
interface Lie { groundAt(x: number, z: number): number; waterAt(x: number, z: number): number | null }

/**
 * The height that something which leads over water stands at (AssetDef.spans): that of the ground or the water under
 * its middle, or of the higher bank where one of its ends, `half` its length away, lies on that. Its legs reach 2.4 m
 * down, so it climbs no further than they can follow.
 */
export function spanLevel(spans: number, half: number, x: number, z: number, yaw: number, land: Lie): number {
  const w = land.waterAt(x, z), low = Math.max(land.groundAt(x, z), w === null ? -Infinity : w + spans), dx = Math.sin(yaw) * half * 0.96, dz = Math.cos(yaw) * half * 0.96;
  return spans ? Math.min(Math.max(low, land.groundAt(x + dx, z + dz), land.groundAt(x - dx, z - dz)), low + 2.2) : low;
}

/**
 * What something that leads over water asks of a new land laid round it (land/seat.ts): its ends on one level, and water or
 * lower ground between them; a jetty has one end ashore. `b`: its box; `one`: a number for it, another one for each.
 */
export function endsOf({ shore }: { shore?: boolean }, b: readonly number[], { x, z, yaw }: { x: number; z: number; yaw: number }, one: number): Standing[] {
  const near = b[5], far = b[2], r = (b[3] - b[0]) / 2, n = Math.max(2, Math.round((near - far) / (2 * r)));
  return Array.from({ length: n + 1 }, (_, i) => {
    const v = far + ((near - far) * i) / n, end = i === n || (i === 0 && !shore);
    return { x: x + Math.sin(yaw) * v, z: z + Math.cos(yaw) * v, r, one, ...(end ? {} : { over: true }) };
  });
}

/**
 * The turn with which something that leads over water does so best where its origin is at a place: straight across from
 * bank to bank, or from the `shore` out to where it is deep; of ways that are as good, the one nearest to `yaw`. `bad` is
 * how far it is from resting on level banks (m). Null where no way leads over water. `b`: its box.
 */
export function crossing({ spans = 0, shore }: { spans?: number; shore?: boolean }, b: readonly number[], x: number, z: number, land: Lie, yaw = 0): { yaw: number; bad: number } | null {
  const near = b[5] * 0.96, far = b[2] * 0.96, STEPS = 32, over = land.waterAt(x, z) !== null;
  /** how much land there is round the far end of a jetty, as far away as it is long: the least where it leads straight out */
  const ashore = (u: number, v: number) => { let n = 0; for (let k = 0; k < 24; k++) if (land.waterAt(u + (near - far) * Math.cos((k * Math.PI) / 12), v + (near - far) * Math.sin((k * Math.PI) / 12)) === null) n++; return n / 24; };
  let best: { yaw: number; bad: number } | null = null;
  // (every 7.5°; a bridge is the same from both of its ends)
  for (let i = 0; i < (shore ? 48 : 24); i++) {
    const turn = ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 24, t = yaw + turn, s = Math.sin(t), c = Math.cos(t), level = spanLevel(spans, near, x, z, t, land);
    const wet = (v: number) => land.waterAt(x + s * v, z + c * v), up = (v: number) => land.groundAt(x + s * v, z + c * v);
    // (it lies on a bank by 40 cm at least)
    const A = wet(near) ?? wet(near - 0.4), B = wet(far) ?? (shore ? null : wet(far + 0.4));
    // (one end in the water of a stream beside it is no way across)
    if (shore ? B === null : !over && (A !== null || B !== null)) continue;
    const foot = (v: number, w: number | null) => (w === null ? Math.abs(level - up(v)) : 6 + Math.max(0, w - up(v)));
    let bad = Math.abs(turn) * 0.05 + foot(near, A) + (shore ? Math.max(0, 1.5 - (B! - up(far))) + 8 * ashore(x + s * far, z + c * far) : foot(far, B)), under = 0;
    for (let k = 1; k < STEPS; k++) {
      const v = near + ((far - near) * k) / STEPS, water = wet(v) !== null;
      if (water) under++;
      // (not through a rock, and the shorter way across)
      bad += (Math.max(0, up(v) - level) * 12 + (water && !shore ? 4 : 0)) / STEPS;
    }
    if (under && (!best || bad < best.bad - 1e-6)) best = { yaw: t, bad };
  }
  return best;
}
