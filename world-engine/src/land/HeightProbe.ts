import * as THREE from 'three';
import { heightTarget, renderHeights } from './topDown.ts';

/**
 * Reads the highest surface of a model back as a height grid, so animals can stand on a habitat that is one model.
 */
export interface HeightGrid { minX: number; minZ: number; width: number; depth: number; res: number; data: Float32Array; valid: Uint8Array }

export function sampleGrid(g: HeightGrid, x: number, z: number): number | null {
  const fx = ((x - g.minX) / g.width) * (g.res - 1), fz = ((z - g.minZ) / g.depth) * (g.res - 1);
  if (fx < 0 || fz < 0 || fx > g.res - 1 || fz > g.res - 1) return null;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const i1 = Math.min(g.res - 1, i + 1), j1 = Math.min(g.res - 1, j + 1);
  const idx = (a: number, b: number) => b * g.res + a;
  let sum = 0, wsum = 0;
  const taps: [number, number, number][] = [[i, j, (1 - u) * (1 - v)], [i1, j, u * (1 - v)], [i, j1, (1 - u) * v], [i1, j1, u * v]];
  for (const [a, b, w] of taps) { const k = idx(a, b); if (g.valid[k]) { sum += g.data[k] * w; wsum += w; } }
  return wsum > 0 ? sum / wsum : null;
}

export function probeHeights(renderer: THREE.WebGLRenderer, root: THREE.Object3D, filter: (m: THREE.Mesh) => boolean, res = 256): HeightGrid | null {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.visible && filter(m)) { meshes.push(m); box.expandByObject(m); }
  });
  if (!meshes.length || box.isEmpty()) return null;
  const minY = box.min.y - 0.5, range = Math.max(1, box.max.y - box.min.y + 1);
  const rt = heightTarget(res), prevTarget = renderer.getRenderTarget();
  renderHeights(renderer, meshes, { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, minY, range }, rt);
  const px = new Uint8Array(res * res * 4);
  renderer.setRenderTarget(rt);
  renderer.readRenderTargetPixels(rt, 0, 0, res, res, px);
  renderer.setRenderTarget(prevTarget);
  rt.dispose();
  const data = new Float32Array(res * res), valid = new Uint8Array(res * res);
  // readPixels rows start at the bottom of the image (= camera "bottom" = +maxZ); flip so row j grows with +Z from minZ
  for (let row = 0; row < res; row++) {
    const j = res - 1 - row;
    for (let i = 0; i < res; i++) {
      const k = (row * res + i) * 4;
      if (px[k + 3] < 128) continue;
      const h = px[k] / 255 + px[k + 1] / 65025 + px[k + 2] / 16581375;
      data[j * res + i] = minY + h * range;
      valid[j * res + i] = 1;
    }
  }
  return { minX: box.min.x, minZ: box.min.z, width: box.max.x - box.min.x, depth: box.max.z - box.min.z, res, data, valid };
}
