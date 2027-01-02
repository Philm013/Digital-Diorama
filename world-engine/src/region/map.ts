import { clamp, lerp } from '../core/math.ts';
import { b64ToBytes, unpackLevels } from '../core/types.ts';
import { boxOf } from '../assets/sizes.ts';
import { GROUND_TYPES } from '../land/groundTypes.ts';
import { Grid } from './grid.ts';
import { unpackPlants } from './plants.ts';
import type { Region } from './types.ts';

const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const SHADES = GROUND_TYPES.map((t) => { const a = rgb(t.color), b = rgb(t.color2); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] as [number, number, number]; });
/** (the kinds of ground that only this land has come with a colour) */
const shadeOf = (kind: number, own: Region['terrain']['own']) => SHADES[kind] ?? (own?.[kind - 128] ? rgb(own[kind - 128][1]) : SHADES[0]);
/** a tree's crown from above: its colour on the map */
const CROWN: [RegExp, [number, number, number]][] = [[/spruce|fir|pine|cedar|redwood/, [38, 72, 52]], [/cherry/, [226, 160, 184]], [/maple/, [178, 96, 48]], [/aspen|larch/, [168, 172, 74]], [/birch/, [120, 152, 78]], [/jungle|broadleaf|mangrove|cypress/, [44, 92, 46]], [/palm|banana/, [92, 140, 62]], [/bamboo/, [142, 170, 72]], [/acacia|baobab|joshua|saguaro/, [122, 128, 62]], [/./, [66, 104, 50]]];

/** a read-only look at a packed terrain */
export function openLand(t: Region['terrain']) {
  const g = new Grid(t.nx, t.nz, t.width / (t.nx - 1)), q = new Int16Array(b64ToBytes(t.heights).buffer), h = Float32Array.from(q, (v) => v / 100), paint = b64ToBytes(t.paint), levels = t.levels ? unpackLevels(t.levels, t.nx * t.nz, -1000) : null;
  return { g, h, paint, level: (k: number) => (levels ? levels[k] : t.waterLevel ?? -1000) };
}

/** the colours vehicles and boats have on the map */
const PAINTS: [number, number, number][] = [[232, 234, 230], [96, 118, 146], [156, 66, 52], [66, 70, 74]];

/** Draws a region from above, as a relief map lit from the upper left: `size` pixels across, RGBA. */
export function drawMap(region: Region, size: number): { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> } {
  const { terrain: t, plants, items, roads } = region, { g, h, paint, level } = openLand(t), scale = size / Math.max(t.width, t.depth), W = Math.round(t.width * scale), H = Math.round(t.depth * scale), out = new Uint8ClampedArray(W * H * 4), shade = new Float32Array(W * H);
  const px = 1 / scale, e = Math.max(g.cell, px);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + 0.5) * px - t.width / 2, z = (j + 0.5) * px - t.depth / 2, k = g.near(x, z), y = g.at(h, x, z), nx = (g.at(h, x - e, z) - g.at(h, x + e, z)) / (2 * e), nz = (g.at(h, x, z - e) - g.at(h, x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
    // light from the upper left, a little from above, so that both sides of a hill can be read
    const lit = clamp(0.62 + 0.62 * ((-0.62 * nx + 0.62 - 0.5 * nz) / l) - 0.32, 0.34, 1.32), w = level(k) - y, at = (j * W + i) * 4;
    shade[j * W + i] = lit;
    let c = shadeOf(paint[k], t.own);
    // (the floor shows through shallow water)
    if (w > 0.02) { const q = clamp(w / 4, 0, 1), see = 0.34 * Math.exp(-w / 3.2), r = Math.sqrt(q); c = [lerp(lerp(104, 30, r), c[0], see), lerp(lerp(164, 86, r), c[1], see), lerp(lerp(186, 128, r), c[2], see)]; const a = 0.92 + 0.08 * lit; out[at] = c[0] * a; out[at + 1] = c[1] * a; out[at + 2] = c[2] * a; }
    else { out[at] = c[0] * lit; out[at + 1] = c[1] * lit; out[at + 2] = c[2] * lit; }
    out[at + 3] = 255;
  }
  const dot = (x: number, z: number, r: number, c: [number, number, number], a: number, light = true) => {
    const cx = (x + t.width / 2) * scale, cz = (z + t.depth / 2) * scale, R = Math.max(0.6, r * scale);
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(H - 1, Math.ceil(cz + R)); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(W - 1, Math.ceil(cx + R)); i++) {
      const dx = (i + 0.5 - cx) / R, dz = (j + 0.5 - cz) / R, d = dx * dx + dz * dz;
      if (d > 1) continue;
      const k = (j * W + i) * 4, m = a * (1 - d * d * 0.5), s = light ? 1.12 - 0.34 * (dx * 0.7 + dz * 0.7) - 0.16 : 1;
      for (let q = 0; q < 3; q++) out[k + q] = lerp(out[k + q], c[q] * s, m);
    }
  };
  // ---- roads, then everything that stands on the land
  for (const r of roads) if (r.kind !== 'rail') for (const [x, z] of r.path) dot(x, z, r.width / 2, r.kind === 'path' ? [172, 148, 112] : [196, 172, 134], r.kind === 'path' ? 0.55 : 0.8, false);
  const look = (asset: string): { tree: boolean; r: number; c: [number, number, number] } => { const box = boxOf(asset); return { tree: asset.startsWith('tree/'), r: box ? Math.max(box[3] - box[0], box[5] - box[2]) / 2 : 0.5, c: asset.startsWith('rock/') ? [140, 136, 128] : asset === 'feature/iceberg' ? [232, 240, 244] : asset.startsWith('part/') ? [74, 84, 46] : CROWN.find(([re]) => re.test(asset))![1] }; }, kinds = plants.kinds.map((k) => look(k.asset));
  for (const p of unpackPlants(b64ToBytes(plants.data), t.width, t.depth)) {
    const k = kinds[p.kind];
    if (!k || (!k.tree && k.r < 1)) continue;
    dot(p.x, p.z, k.r * p.size * (k.tree ? 0.8 : 0.6), k.c, k.tree ? 0.9 : 0.55);
  }
  // (a railway as maps show one: a dark line, light between its marks)
  for (const r of roads) if (r.kind === 'rail') { for (const [x, z] of r.path) dot(x, z, Math.max(1.7, 1.3 / scale), [66, 62, 60], 0.95, false); r.path.forEach(([x, z], i) => { if (i % 10 < 5) dot(x, z, Math.max(0.9, 0.7 / scale), [240, 235, 222], 0.95, false); }); }
  for (const it of items) {
    if (it.role === 'track') continue;
    if (it.role === 'animal') { dot(it.x, it.z, 1.6 / Math.max(0.6, scale), [250, 246, 236], 0.95, false); dot(it.x, it.z, 1.1 / Math.max(0.6, scale), [196, 74, 42], 1, false); continue; }
    // (a lone tree or a group of rocks looks like any other)
    if (/^(tree|rock|feature)\//.test(it.asset)) { const { tree, r, c } = look(it.asset); dot(it.x, it.z, r * (it.scale ?? 1) * (tree ? 0.8 : 0.7), c, 0.95); continue; }
    const span = it.params as { width?: number; length?: number } | undefined, box = it.role === 'bridge' ? [-(span?.width ?? 3) / 2, 0, -(span?.length ?? 6) / 2, (span?.width ?? 3) / 2, 1, (span?.length ?? 6) / 2] : boxOf(it.asset) ?? [-0.5, 0, -0.5, 0.5, 1, 0.5], co = Math.cos(it.rotY), si = Math.sin(it.rotY), c: [number, number, number] = it.role === 'bridge' ? [150, 118, 84] : it.role === 'landmark' ? [214, 92, 62] : it.role === 'farm' ? [158, 66, 48] : it.role === 'home' ? [206, 120, 84] : it.role === 'vehicle' ? PAINTS[Math.abs(Math.round(it.x * 7 + it.z * 3)) % PAINTS.length] : [150, 130, 104];
    const w = (box[3] - box[0]) / 2, d = (box[5] - box[2]) / 2, mx = it.x + ((box[0] + box[3]) / 2) * co + ((box[2] + box[5]) / 2) * si, mz = it.z - ((box[0] + box[3]) / 2) * si + ((box[2] + box[5]) / 2) * co, r = Math.hypot(w, d);
    for (let j = Math.max(0, Math.floor((mz - r + t.depth / 2) * scale)); j <= Math.min(H - 1, Math.ceil((mz + r + t.depth / 2) * scale)); j++) for (let i = Math.max(0, Math.floor((mx - r + t.width / 2) * scale)); i <= Math.min(W - 1, Math.ceil((mx + r + t.width / 2) * scale)); i++) {
      const x = (i + 0.5) * px - t.width / 2 - mx, z = (j + 0.5) * px - t.depth / 2 - mz, u = x * co - z * si, q = x * si + z * co;
      if (Math.abs(u) > w || Math.abs(q) > d) continue;
      // two slopes of a roof, the one that faces the light brighter
      const k = (j * W + i) * 4, s = (u * co * -1 + u * si) > 0 ? 1.1 : 0.82, rim = Math.min(w - Math.abs(u), d - Math.abs(q)) < px * 0.9 ? 0.6 : 1;
      for (let n = 0; n < 3; n++) out[k + n] = c[n] * s * rim;
    }
  }
  return { width: W, height: H, data: out };
}
