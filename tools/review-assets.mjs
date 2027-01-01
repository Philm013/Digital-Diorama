// Render catalog assets to PNG contact sheets with review.html (dev tool).
//
//   node tools/review-assets.mjs --query "cat=animals&group=Mammals" --out review/shots/mammals
//   node tools/review-assets.mjs --query "ids=mammal/lion,bird/owl&views=front,side" --out review/shots/check
//
// Options: --query <url query>  --out <dir>  --per <n>  --pages <a-b>  --port <n>
// Needs Playwright (npm i -D playwright, or a global install).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { devServer } from './dev-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => { if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? true : all[i + 1] ?? true]); return acc; }, []));
const OUT = String(args.out ?? 'review/shots');
const PER = Number(args.per ?? 12);
const QUERY = String(args.query ?? '');
fs.mkdirSync(OUT, { recursive: true });

const BASE = await devServer(args.port);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: Number(args.width ?? 1600), height: 900 } });
const pg = await ctx.newPage();
pg.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)));
pg.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 400)); });
const isIds = /(^|&)(ids|base)=/.test(QUERY);
let total = 1;
let [p0, p1] = String(args.pages ?? '').split('-').map((x) => (x === '' ? undefined : Number(x)));
for (let p = p0 ?? 0; p < (isIds ? 1 : total); p++) {
  const url = `${BASE}/review.html?${QUERY}&page=${p}&per=${PER}`;
  await pg.goto(url, { waitUntil: 'load' });
  await pg.waitForFunction('window.__REVIEW_DONE__ === true', null, { timeout: 600000 });
  total = Math.min(await pg.evaluate('window.__REVIEW_PAGES__'), p1 !== undefined ? p1 + 1 : Infinity);
  const file = path.join(OUT, `p${String(p).padStart(2, '0')}.png`);
  await pg.screenshot({ path: file, fullPage: true });
  const errs = await pg.evaluate('window.__REVIEW_ERRORS__');
  console.log(file, `(${p + 1}/${total})`, errs.length ? 'ERRORS: ' + errs.join(' | ') : 'ok');
}
await browser.close();
process.exit(0);
