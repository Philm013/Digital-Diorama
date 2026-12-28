import * as THREE from 'three';
import { rng } from './util.ts';

/** One tiling noise picture for every shader of the engine, and the same numbers for code: four channels, coarse to fine. */
const NOISE_N = 128;
let noiseBytes: Uint8Array | null = null;
let noiseTex: THREE.DataTexture | null = null;

/** periodic value noise: smooth, and seamless when the texture repeats */
function periodicFbm(seed: number, periods: number[], weights: number[]): Float32Array {
  const out = new Float32Array(NOISE_N * NOISE_N);
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  periods.forEach((P, o) => {
    const R = rng(seed * 7919 + o * 104729 + 13);
    const lat = new Float32Array(P * P);
    for (let i = 0; i < lat.length; i++) lat[i] = R();
    for (let y = 0; y < NOISE_N; y++) {
      const fy = (y / NOISE_N) * P, iy = Math.floor(fy), ty = fade(fy - iy);
      const y0 = (iy % P) * P, y1 = ((iy + 1) % P) * P;
      for (let x = 0; x < NOISE_N; x++) {
        const fx = (x / NOISE_N) * P, ix = Math.floor(fx), tx = fade(fx - ix);
        const x0 = ix % P, x1 = (ix + 1) % P;
        const a = lat[y0 + x0], b = lat[y0 + x1], c = lat[y1 + x0], d = lat[y1 + x1];
        out[y * NOISE_N + x] += ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty) * weights[o];
      }
    }
  });
  // stretch to the full 0..1 range so every channel has the same contrast
  let lo = Infinity, hi = -Infinity;
  for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo || 1);
  return out;
}

function buildNoise() {
  if (noiseBytes) return noiseBytes;
  const ch = [
    periodicFbm(11, [4, 8, 16], [0.6, 0.28, 0.12]),
    periodicFbm(23, [4, 8, 16], [0.6, 0.28, 0.12]),
    periodicFbm(37, [8, 16, 32], [0.55, 0.3, 0.15]),
    periodicFbm(51, [32, 64, 128], [0.5, 0.3, 0.2]),
  ];
  const b = new Uint8Array(NOISE_N * NOISE_N * 4);
  for (let i = 0; i < NOISE_N * NOISE_N; i++) for (let c = 0; c < 4; c++) b[i * 4 + c] = Math.round(ch[c][i] * 255);
  noiseBytes = b;
  return b;
}

export function noiseTexture() {
  if (noiseTex) return noiseTex;
  const t = new THREE.DataTexture(buildNoise(), NOISE_N, NOISE_N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  noiseTex = t;
  return t;
}

/** bilinear, repeating sample of the noise texture (matches the GPU's LinearFilter + RepeatWrapping) */
export function sampleNoise(u: number, v: number, out: Float32Array | number[]) {
  const d = buildNoise();
  const x = u * NOISE_N - 0.5, y = v * NOISE_N - 0.5;
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const M = NOISE_N - 1;
  const x0 = ix & M, x1 = (ix + 1) & M, y0 = iy & M, y1 = (iy + 1) & M;
  const a = (y0 * NOISE_N + x0) * 4, b = (y0 * NOISE_N + x1) * 4, c = (y1 * NOISE_N + x0) * 4, e = (y1 * NOISE_N + x1) * 4;
  for (let k = 0; k < 4; k++) {
    const top = d[a + k] + (d[b + k] - d[a + k]) * fx, bot = d[c + k] + (d[e + k] - d[c + k]) * fx;
    out[k] = (top + (bot - top) * fy) / 255;
  }
  return out;
}
