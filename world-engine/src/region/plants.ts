import { clamp } from '../core/math.ts';
import { bytesToB64 } from '../core/types.ts';
import type { PlantsDoc } from './types.ts';

/** one plant: where, which kind, how it is turned, how large it grows (1 as the library has it), how light its colour is */
export interface Plant { x: number; z: number; kind: number; turn: number; size: number; tone: number }

/** sizes run from 0.1 to 3 on a curve, in one byte */
const SMALL = 0.1, LARGE = 3;
const sizeByte = (s: number) => Math.round((Math.log(clamp(s, SMALL, LARGE) / SMALL) / Math.log(LARGE / SMALL)) * 255);
const byteSize = (b: number) => SMALL * Math.pow(LARGE / SMALL, b / 255);

/** eight bytes a plant: x and z over the land, its kind, its turn, its size and its tone */
export function packPlants(kinds: PlantsDoc['kinds'], plants: Plant[], width: number, depth: number): PlantsDoc {
  const b = new Uint8Array(plants.length * 8), v = new DataView(b.buffer);
  plants.forEach((p, i) => {
    v.setUint16(i * 8, Math.round(clamp(p.x / width + 0.5, 0, 1) * 65535), true); v.setUint16(i * 8 + 2, Math.round(clamp(p.z / depth + 0.5, 0, 1) * 65535), true);
    b[i * 8 + 4] = p.kind; b[i * 8 + 5] = Math.round((((p.turn / (Math.PI * 2)) % 1) + 1) * 256) & 255; b[i * 8 + 6] = sizeByte(p.size); b[i * 8 + 7] = Math.round(clamp(p.tone, 0, 1) * 255);
  });
  return { kinds, data: bytesToB64(b) };
}

/** plants that each name their own model, as a document */
export function plantsDoc(list: { asset: string; params?: Record<string, unknown>; x: number; z: number; turn: number; size: number; tone: number }[], width: number, depth: number): PlantsDoc {
  const kinds: PlantsDoc['kinds'] = [], at = new Map<string, number>(), plants: Plant[] = [];
  for (const { asset, params, ...p } of list) {
    const key = JSON.stringify([asset, params ?? null]);
    let kind = at.get(key);
    if (kind === undefined) { if (kinds.length > 254) continue; kind = kinds.length; at.set(key, kind); kinds.push(params ? { asset, params } : { asset }); }
    plants.push({ ...p, kind });
  }
  return packPlants(kinds, plants, width, depth);
}

export function unpackPlants(b: Uint8Array, width: number, depth: number): Plant[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out: Plant[] = [];
  for (let i = 0; i + 8 <= b.length; i += 8) out.push({ x: (v.getUint16(i, true) / 65535 - 0.5) * width, z: (v.getUint16(i + 2, true) / 65535 - 0.5) * depth, kind: b[i + 4], turn: (b[i + 5] / 256) * Math.PI * 2, size: byteSize(b[i + 6]), tone: b[i + 7] / 255 });
  return out;
}
