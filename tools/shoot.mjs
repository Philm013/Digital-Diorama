// Screenshot app URLs with Playwright (dev tool).
//
//   node tools/shoot.mjs --out shots --paths "?harness=1&biome=desert,?harness=1&biome=taiga"
//   node tools/shoot.mjs --out shots --paths "#new=forest" --device phone --wait 6000
//
// Each path is loaded against a fresh Vite dev server; the page is captured --wait ms after
// window.__loaded. A harness page draws nothing until everything is built, many times faster
// without a graphics card, and its picture waits for the photographs in view.
// --device phone emulates an iPhone-sized touch screen.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { devServer } from './dev-server.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => { if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? true : all[i + 1] ?? true]); return acc; }, []));
const OUT = String(args.out ?? 'shots');
const WAIT = Number(args.wait ?? 2500);
fs.mkdirSync(OUT, { recursive: true });
const BASE = await devServer(args.port);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const phone = args.device === 'phone';
const ctx = await browser.newContext(phone
  ? { ...devices['iPhone 13'], deviceScaleFactor: Number(args.dpr ?? 2) }
  : { viewport: { width: Number(args.width ?? 1440), height: Number(args.height ?? 900) }, deviceScaleFactor: Number(args.dpr ?? 1) });
// --init "<js>" runs before every page script (e.g. to seed localStorage)
if (args.init) await ctx.addInitScript(`try { ${String(args.init)} } catch {}`);
const pg = await ctx.newPage();
pg.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)));
pg.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('PERF')) console.log('[console]', m.text().slice(0, 400)); });
const paths = String(args.paths ?? '/').split(/,(?=[!?#/])/); // (a path may hold commas of its own)
let i = 0;
for (const p0 of paths) {
  // a leading "!" means: don't wait for the 3D scene (e.g. the welcome screen)
  const quick = p0.startsWith('!');
  const p = quick ? p0.slice(1) : p0;
  const url = `${BASE}/${p.startsWith('?') || p.startsWith('#') ? p : p.replace(/^\//, '')}${/[?&]harness=1/.test(p) && !/[?&]still=/.test(p) ? '&still=1' : ''}`;
  const t0 = Date.now();
  await pg.goto('about:blank');
  await pg.goto(url, { waitUntil: 'load' });
  if (!quick) { try { await pg.waitForFunction('window.__loaded === true', null, { timeout: 240000 }); await pg.evaluate('window.__settled?.()'); } catch { console.log('no __loaded for', url); } }
  const loadMs = Date.now() - t0;
  await pg.waitForTimeout(WAIT);
  // --eval runs once per path after load ("|"-separated per path is allowed), then waits --after ms
  if (args.eval) {
    const evs = String(args.eval).split('|||');
    const ev = evs.length > 1 ? evs[i] : evs[0];
    if (ev) await pg.evaluate(ev);
    await pg.waitForTimeout(Number(args.after ?? 1200));
  }
  const name = String(args.names ? String(args.names).split(',')[i] : `s${String(i).padStart(2, '0')}`);
  const file = path.join(OUT, `${name}.png`);
  await pg.screenshot({ path: file });
  const stats = await pg.evaluate(() => { const e = (window).__engine; if (!e) return null; const info = e.renderer.info.render; return { tris: info.triangles, calls: info.calls, actors: e.actors?.size }; });
  console.log(file, `load ${loadMs} ms`, stats ? JSON.stringify(stats) : '');
  i++;
}
await browser.close();
process.exit(0);
