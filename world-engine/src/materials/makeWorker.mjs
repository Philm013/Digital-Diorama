import { card, draw, settingsOf } from './make.mjs';

/** The worker that makes the pictures of generated materials (maker.mjs asks it), one after another, as each fills the processor. */
const paper = (data, w, h) => { const c = new OffscreenCanvas(w, h); c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0); return c; };
const webp = (canvas, quality) => canvas.convertToBlob({ type: 'image/webp', quality });
/** both pictures as files: each at the best quality that stays within its share (bytes), or `quick` */
async function files({ N, H, colour, maps }, quick) {
  const within = async (canvas, share) => { let blob; for (const q of quick ? [0.86] : [0.88, 0.82, 0.76, 0.7, 0.62, 0.54, 0.46]) { blob = await webp(canvas, q); if (blob.size <= share) break; } return blob; };
  return { colour: await within(paper(colour, N, N), N === 1024 ? 210 * 1024 : 80 * 1024), maps: await within(paper(maps, H * 3, H * 2), H === 512 ? 170 * 1024 : 60 * 1024) };
}
const squeezed = async (data) => data && new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

async function show(id, { N, H, colour, maps, parts, scale, info }, early) {
  const plain = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  const two = await Promise.all([createImageBitmap(new ImageData(colour, N, N), plain), createImageBitmap(new ImageData(maps, H * 3, H * 2), plain)]);
  postMessage({ id, early, pictures: { colour: two[0], maps: two[1], parts, scale, info } }, two);
}

const JOBS = {
  settings: ({ id, slug }) => postMessage({ id, got: settingsOf(slug) }),
  // (a lit tile is a colour picture like any other, made small)
  async card({ id, slug, order, turn, N }) {
    const { lit, info, N: M } = card(slug, order, turn), rgba = new Uint8ClampedArray(M * M * 4).fill(255);
    for (let i = 0; i < M * M; i++) { rgba[i * 4] = lit[i * 3]; rgba[i * 4 + 1] = lit[i * 3 + 1]; rgba[i * 4 + 2] = lit[i * 3 + 2]; }
    const small = new OffscreenCanvas(N, N), g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(paper(rgba, M, M), 0, 0, N, N);
    postMessage({ id, got: { picture: await webp(small, 0.8), info } });
  },
  async files({ id, slug, order, turn, N }) { const made = draw(slug, order, N, { turn }); postMessage({ id, got: { ...(await files(made)), info: made.info } }); },
  async draw({ id, slug, order, turn, N, keep }) {
    // (everything above 512 is settled at that size first, so a picture of it costs next to nothing)
    if (N > 512) await show(id, draw(slug, order, 512, { turn }), true);
    const made = draw(slug, order, N, { turn });
    await show(id, made);
    if (keep) postMessage({ id, kept: { ...(await files(made, true)), parts: await squeezed(made.parts), scale: made.scale, info: made.info } });
  },
};
self.onmessage = async ({ data }) => {
  try { await JOBS[data.job](data); } catch (e) { postMessage({ id: data.id, error: String(e?.message ?? e) }); }
  postMessage({ free: true });
};
