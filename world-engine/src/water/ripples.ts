import * as THREE from 'three';
import { rng } from '../core/util.ts';

let tex: THREE.DataTexture | null = null;
const N = 256;

/**
 * A tiling picture of ripples: the slope of the water in red and green, its height in blue, and a foam pattern in alpha.
 * It is a sum of sine waves that each fit the tile a whole number of times, spread round every direction, so it can be
 * scrolled any way without showing a grain.
 */
export function rippleTexture() {
  if (tex) return tex;
  const R = rng(4711), sx = new Float32Array(N * N), sy = new Float32Array(N * N), h = new Float32Array(N * N);
  const cos = new Float32Array(N), sin = new Float32Array(N);
  for (let i = 0; i < N; i++) { cos[i] = Math.cos((i / N) * Math.PI * 2); sin[i] = Math.sin((i / N) * Math.PI * 2); }
  for (let w = 0; w < 46; w++) {
    const len = 3 + Math.pow(R(), 1.5) * 22, a = R() * Math.PI * 2, kx = Math.round(Math.cos(a) * len), ky = Math.round(Math.sin(a) * len), k = Math.hypot(kx, ky);
    if (k < 1) continue;
    const amp = Math.pow(k, -1.55), at = Math.floor(R() * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const q = (kx * x + ky * y + at + N * 64) & (N - 1), i = y * N + x;
      h[i] += amp * sin[q]; sx[i] += amp * kx * cos[q]; sy[i] += amp * ky * cos[q];
    }
  }
  const spread = (v: Float32Array) => { let s = 0; for (const x of v) s += x * x; return Math.sqrt(s / v.length); };
  const ks = 0.17 / Math.max(spread(sx), spread(sy)), kh = 0.2 / spread(h), b = new Uint8Array(N * N * 4), byte = (v: number) => Math.max(0, Math.min(255, Math.round((v * 0.5 + 0.5) * 255)));
  for (let i = 0; i < N * N; i++) {
    b[i * 4] = byte(sx[i] * ks); b[i * 4 + 1] = byte(sy[i] * ks); b[i * 4 + 2] = byte(h[i] * kh);
    // foam gathers in threads along the crests
    b[i * 4 + 3] = byte(1 - 5 * Math.abs(h[i] * kh) + h[i] * kh);
  }
  tex = new THREE.DataTexture(b, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
