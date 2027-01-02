import { pictureIn } from './files.mjs';
import { VERSION } from './made.mjs';

/**
 * Has the pictures of generated materials made, a few at a time in workers, and keeps them in the browser, so that a page
 * that shows them again has them at once. What is kept belongs to one version of the generators and is made anew with the next.
 */
const SHELF = 'world-engine-materials-', KEPT = 200, REST = 20000;
const workers = [], jobs = new Map();
let queue = [], last = 0, resting = 0;

function hire() {
  const w = { it: new Worker(new URL('./makeWorker.mjs', import.meta.url), { type: 'module' }), job: null };
  w.it.onmessage = ({ data }) => {
    if (data.free) { w.job = null; next(); return; }
    const job = jobs.get(data.id); if (!job) return;
    if (data.early) { job.early?.(data.pictures); return; }
    if (data.pictures) { job.done(data.pictures); if (!job.ask.keep) jobs.delete(data.id); return; }
    jobs.delete(data.id);
    if (data.kept) put(job.key, data.kept); else if (data.error !== undefined) job.fail(new Error(data.error)); else job.done(data.got);
  };
  // it could not start, or died: what it was at is lost
  w.it.onerror = (e) => {
    workers.splice(workers.indexOf(w), 1); w.it.terminate();
    const lost = [w.job, ...(workers.length ? [] : queue.splice(0))];
    for (const job of lost) if (job) { jobs.delete(job.ask.id); job.fail(new Error(e.message || 'The worker that makes materials stopped.')); }
    next();
  };
  workers.push(w);
}
function next() {
  clearTimeout(resting);
  // what nobody waits for any more is left out
  queue = queue.filter((j) => { if (!j.gone?.()) return true; jobs.delete(j.ask.id); j.fail(null); return false; });
  while (queue.length) {
    let w = workers.find((v) => !v.job);
    if (!w) { if (workers.length >= Math.max(1, Math.min(3, (navigator.hardwareConcurrency ?? 4) - 2))) return; hire(); w = workers.at(-1); }
    // (somebody waits for a list of settings or a small picture, while a surface shows its plain colour meanwhile)
    const at = Math.max(0, queue.findIndex((j) => j.ask.job !== 'draw')), [job] = queue.splice(at, 1);
    w.job = job; w.it.postMessage(job.ask);
  }
  // (each holds on to a good deal of memory)
  if (workers.every((v) => !v.job)) resting = setTimeout(() => { for (const v of workers.splice(0)) v.it.terminate(); }, REST);
}
const ask = (what, more) => new Promise((done, fail) => {
  const job = { ask: { ...what, id: ++last }, done, fail, ...more };
  jobs.set(job.ask.id, job); queue.push(job); next();
});

const shelf = async () => {
  if (!globalThis.caches) return null;
  const name = SHELF + VERSION;
  if (!shelf.tidy) { shelf.tidy = true; for (const k of await caches.keys()) if (k.startsWith(SHELF) && k !== name) caches.delete(k); }
  return caches.open(name);
};
const place = (key) => new URL(`./made/${encodeURIComponent(key)}`, location.href).href;
/** One file for each: how long its parts are and what is known of it, then the parts. */
async function put(key, { colour, maps, parts, scale, info }) {
  try {
    const all = await shelf(), rest = [colour, maps, parts, scale];
    const head = new TextEncoder().encode(JSON.stringify({ info, long: rest.map((p) => p?.size ?? p?.length ?? 0) }));
    await all.put(place(key), new Response(new Blob([new Uint32Array([head.length]), head, ...rest.filter(Boolean)])));
    const keys = await all.keys(); if (keys.length > KEPT) for (const k of keys.slice(0, keys.length - KEPT + 20)) await all.delete(k);
  } catch { /* a full disk, or a browser that keeps nothing: it is made again next time */ }
}
async function had(key) {
  try {
    const hit = await (await shelf())?.match(place(key)); if (!hit) return null;
    const blob = await hit.blob(), n = new Uint32Array(await blob.slice(0, 4).arrayBuffer())[0], { info, long } = JSON.parse(await blob.slice(4, 4 + n).text());
    let at = 4 + n; const [colour, maps, parts, scale] = long.map((l) => (l ? blob.slice(at, (at += l)) : null));
    const raw = async (b) => new Uint8Array(await new Response(b).arrayBuffer());
    return { info, colour: await pictureIn(colour), maps: await pictureIn(maps), parts: parts && await raw(parts.stream().pipeThrough(new DecompressionStream('deflate'))), scale: scale && await raw(scale) };
  } catch { return null; }
}
/**
 * The pictures of a generated material (make.mjs says in what form), `N` pixels across, its colour and maps as bitmaps.
 * `early` gets a smaller set while a large one is being made; `gone()` tells when nobody wants them any more, which ends in null.
 */
export async function picturesOf(slug, order, N, { turn = false, early, gone } = {}) {
  const key = `${slug}${turn ? '~' : ''}.${N}.${order ? JSON.stringify(order) : ''}`;
  return await had(key) ?? ask({ job: 'draw', slug, order, N, turn, keep: !!globalThis.caches }, { key, early, gone }).catch((e) => { if (e) throw e; return null; });
}
/** The same as WebP files, { colour, maps, info }, for a tool that ships them. */
export const filesOf = (slug, order, N, turn = false) => ask({ job: 'files', slug, order, N, turn });
/** A small lit picture of it as a list shows it, and what the library has to know: { picture, info }. */
export const cardOf = (slug, order, { N = 160, turn = false } = {}) => ask({ job: 'card', slug, order, N, turn });
/** What can be set on it (`settingsOf` in make.mjs). */
export const settingsFor = (slug) => ask({ job: 'settings', slug });
