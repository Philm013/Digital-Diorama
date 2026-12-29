// Points on a rigged mammal, and where they are as it moves (a library of the dev tools gait-check, turn-check and
// terrain-check): its lower legs, whose lowest points are its feet, its tail and its body.
import * as THREE from 'three';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';

/** some points of a skinned mesh, placed in the world as the skeleton stands (far quicker than getVertexPosition) */
export class Points {
  /** those whose strongest bone passes `bone(name)` and that stand no higher than `below` at rest (every `every`th of them) */
  constructor(mesh, bone, { below = Infinity, every = 1, geometry = mesh.geometry } = {}) {
    const { position: P, skinIndex: S, skinWeight: W } = geometry.attributes, want = mesh.skeleton.bones.map((b) => bone(b.name)), at = [];
    for (let i = 0; i < P.count; i++) {
      if (P.getY(i) > below) continue;
      let best = 0, most = -1;
      for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w > most) { most = w; best = S.getComponent(i, k); } }
      if (want[best]) at.push(i);
    }
    const some = at.filter((_, i) => i % every === 0);
    this.mesh = mesh; this.n = some.length;
    this.p = Float32Array.from(some.flatMap((i) => [P.getX(i), P.getY(i), P.getZ(i)]));
    this.s = Uint16Array.from(some.flatMap((i) => [0, 1, 2, 3].map((k) => S.getComponent(i, k) * 16)));
    this.w = Float32Array.from(some.flatMap((i) => [0, 1, 2, 3].map((k) => W.getComponent(i, k))));
  }
  /** where point i is in the world (after `pose`) */
  at(i, out) {
    const M = this.mesh.skeleton.boneMatrices, { p, s, w } = this, x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    let X = 0, Y = 0, Z = 0;
    for (let k = i * 4; k < i * 4 + 4; k++) {
      const u = w[k], o = s[k];
      if (!u) continue;
      X += u * (M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12]);
      Y += u * (M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]);
      Z += u * (M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14]);
    }
    out.x = X; out.y = Y; out.z = Z;
    return out;
  }
  /** the point nearest to the ground under it (or deepest in it): its number i, its place and its height c above the ground */
  lowest(ground = null) {
    const v = { x: 0, y: 0, z: 0 }, lo = { i: -1, x: 0, y: 0, z: 0, c: Infinity };
    for (let i = 0; i < this.n; i++) {
      this.at(i, v);
      const c = ground ? v.y - ground(v.x, v.z) : v.y;
      if (c < lo.c) { lo.i = i; lo.c = c; lo.x = v.x; lo.y = v.y; lo.z = v.z; }
    }
    return lo;
  }
}

/** the one mesh of a mammal, below any object that holds it */
export function skinOf(object) { let skin = null; object.traverse((o) => { if (o.isSkinnedMesh) skin = o; }); return skin; }
/** its lower legs (from the forearm or the shin down): the only points that can meet the ground */
export function lowerLegs(object, legs, opts) {
  const skin = skinOf(object);
  return legs.map((l) => { const low = new Set(l.bones.slice(l.front ? 2 : 1)); return { name: (l.front ? 'F' : 'H') + (l.side > 0 ? 'L' : 'R'), points: new Points(skin, (n) => low.has(n), opts) }; });
}
/** brings the world matrices and the skeleton up to date with the bones */
export function pose(root, skin) { root.updateMatrixWorld(true); skin.skeleton.update(); }

/** the animals asked for with --only: whole names, or parts of names, in any case ("horse,lion"); several with commas, or with ; where a name has a comma */
export function named(all, only) {
  if (!only) return all;
  return [...new Set(String(only).split(String(only).includes(';') ? ';' : ',').flatMap((word) => {
    const w = word.trim().toLowerCase(), exact = all.filter((n) => n.toLowerCase() === w), hits = exact.length ? exact : all.filter((n) => n.toLowerCase().includes(w));
    if (!hits.length) { console.error(`no animal called ${word}`); process.exit(1); }
    return hits;
  }))];
}

/** does `work(item)` for a list of items on all processor cores, and hands each result to `done(item, result)` as it comes; `url` is the
 * script itself: every thread runs it up to this call, and only the first one goes on after it */
export async function onAllCores(url, items, work, done) {
  if (!isMainThread) {
    parentPort.on('message', async (item) => { if (item === null) process.exit(); // (ends this thread only)
      let result; try { result = await work(item); } catch (e) { result = { error: String(e.stack || e).slice(0, 400) }; } parentPort.postMessage([item, result]); });
    return new Promise(() => {});
  }
  const left = [...items];
  await Promise.all(Array.from({ length: Math.min(items.length, os.availableParallelism()) }, () => new Promise((end, fail) => {
    const w = new Worker(url, { argv: process.argv.slice(2), workerData });
    const next = () => w.postMessage(left.length ? left.shift() : null);
    w.on('message', ([item, result]) => { done(item, result); next(); });
    w.on('error', fail); w.on('exit', end); next();
  })));
}
export const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => { if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? true : all[i + 1] ?? true]); return acc; }, []));
export { THREE };
