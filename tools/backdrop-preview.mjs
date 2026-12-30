// Paints backdrops in Node (no browser) and saves them as PNGs: the whole strip at half size and one wall at full
// size, composed with the postcards' lighting. Seconds per scene, so it suits trying changes to the painter.
//
//   node tools/backdrop-preview.mjs --out shots/backdrops
//   node tools/backdrop-preview.mjs --ids mountains,desert --season winter --snow 0.85 --side -0.8 --width 2048
//
// --side is where the light comes from (−1 left .. 1 right); the live backdrop's shader also adds the sky, the
// moving things and the time of day, so look in the app as well.
import { createServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => { if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? true : all[i + 1] ?? true]); return acc; }, []));
const OUT = String(args.out ?? 'shots/backdrops');
const W = Number(args.width ?? 4096), H = W / 4, HORIZON = 0.62;
fs.mkdirSync(OUT, { recursive: true });

const crcTable = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const v of b) c = crcTable[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function png(file, w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0))]));
}

const vite = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false } });
try {
  const { BACKDROPS, BANDS } = await vite.ssrLoadModule('/world-engine/src/backdrop/backdrops.ts');
  const { newPlate, paintBand, paintClouds, composeStill } = await vite.ssrLoadModule('/world-engine/src/backdrop/backdropPainter.ts');
  const ids = args.ids ? String(args.ids).split(',') : Object.keys(BACKDROPS);
  for (const id of ids) {
    const st = BACKDROPS[id];
    if (!st) { console.log('no backdrop', id); continue; }
    const times = [];
    const plates = BANDS.map((b) => {
      const p = newPlate(W, H), t0 = performance.now();
      paintBand(p, st.bands[b], { horizon: HORIZON, seed: Number(args.seed ?? 7), haze: st.haze, season: args.season ?? 'summer', snow: Number(args.snow ?? 0) });
      times.push(`${b} ${Math.round(performance.now() - t0)} ms`);
      return p;
    });
    const clouds = newPlate(W, H);
    paintClouds(clouds, st.clouds, st.cloudKind, HORIZON, 9);
    const img = new Uint8ClampedArray(W * H * 4);
    composeStill(img, W, H, plates, st.underwater ? null : clouds, HORIZON, {
      top: st.underwater ? '#0d3a5a' : '#4a8fdb', horizon: st.underwater ? '#2f95b5' : '#cfe4f2', under: !!st.underwater, side: Number(args.side ?? 0.6),
    });
    const cw = Math.round(W / 3), x0 = cw, wall = new Uint8ClampedArray(cw * H * 4);
    for (let y = 0; y < H; y++) wall.set(img.subarray((y * W + x0) * 4, (y * W + x0 + cw) * 4), y * cw * 4);
    png(path.join(OUT, `${id}-wall.png`), cw, H, wall);
    const hw = W / 2, hh = H / 2, half = new Uint8ClampedArray(hw * hh * 4);
    for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) for (let k = 0; k < 4; k++) half[(y * hw + x) * 4 + k] = img[((y * 2) * W + x * 2) * 4 + k];
    png(path.join(OUT, `${id}-strip.png`), hw, hh, half);
    console.log(id.padEnd(11), times.join(', '));
  }
} finally {
  await vite.close();
}
