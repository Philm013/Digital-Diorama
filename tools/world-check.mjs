// Large environments check (dev tool), in three parts that run side by side:
//   builder  works the world builder by hand: a mountain by a tap and its reach by its handle, undo and redo, a river and a
//            railway drawn on the map, the village moved by its pin, a building of the country's own, a place of work, a
//            building plot, every fix the review offers; then builds the land and looks for all of it in the studio
//   map      the studio's World map: where you are, going somewhere, the plan changed and the land laid out again around a
//            thing of one's own, with a copy of what was
//   ways     trains and cars: on their way in Explore, at their places in Build, a car told to go about, somebody standing
//            in its way, one taken away and brought back
// The 3D view is not drawn but for the screenshots. Exits non-zero when something fails.
//   node tools/world-check.mjs --out shots/world-check [--only phone|desktop] [--suite builder,map,ways]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => { if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? true : all[i + 1] ?? true]); return acc; }, []));
const PORT = Number(args.port ?? 5194);
const OUT = String(args.out ?? 'shots/world-check');
fs.mkdirSync(OUT, { recursive: true });
const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--clearScreen', 'false'], { stdio: ['ignore', 'pipe', 'pipe'] });
vite.stdout.on('data', (d) => { if (/reload/.test(String(d))) console.log('[vite]', String(d).trim().slice(0, 300)); });
async function up() { for (let k = 0; k < 120; k++) { try { if ((await fetch(`http://localhost:${PORT}/`)).ok) return; } catch { /* wait */ } await new Promise((r) => setTimeout(r, 700)); } throw new Error('vite did not start'); }
const PLAN = { place: 'vale', seed: 7, width: 256, depth: 256, land: 'valley', height: 34, rugged: 0.4, river: 2, lakes: 0.4, woods: 0.45, flowers: 0.5, rocks: 0.3, wildlife: 0.6, people: 3, farming: 0.6, rail: true, works: ['camp'], marks: [] };
const failed = [];

/** a page on a phone or a desktop, whose 3D view is drawn only while `__draw` is set (drawing it in software takes seconds) */
async function open(layout, suite) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const phone = layout === 'phone', ctx = await browser.newContext(phone ? { ...devices['iPhone 13'], deviceScaleFactor: 1 } : { viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript((plan) => {
    if (!sessionStorage.getItem('dd-fresh')) {
      sessionStorage.setItem('dd-fresh', '1'); localStorage.clear();
      localStorage.setItem('dd-settings', JSON.stringify({ quality: 'low', author: '', sound: false, ambience: false, tips: false }));
      localStorage.setItem('dd.world-plan', JSON.stringify(plan));
    }
    let engine; window.__draw = false; window.__drawn = 0;
    Object.defineProperty(window, '__engine', { configurable: true, get: () => engine, set: (e) => {
      engine = e; const draw = e.renderer.render.bind(e.renderer);
      e.renderer.render = (scene, camera) => { if (scene !== e.scene) draw(scene, camera); else if (window.__draw) { draw(scene, camera); window.__drawn++; } };
    } });
  }, PLAN);
  const pg = await ctx.newPage(), errors = [];
  pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const name = `${layout} ${suite}`, check = (what, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', `${name}:`, what, ok ? '' : detail); if (!ok) failed.push(`${name}: ${what}`); };
  const shot = async (n, view = false) => {
    if (view) { await pg.evaluate(() => { window.__drawn = 0; window.__draw = true; }); await pg.waitForFunction(() => window.__drawn > 2, null, { timeout: 90000 }); await pg.evaluate(() => { window.__draw = false; }); }
    await pg.screenshot({ path: path.join(OUT, `${layout}-${suite}-${n}.png`) });
  };
  const ready = async (what) => { await pg.waitForTimeout(450); await pg.waitForSelector(`[data-world-${what}][data-ready]`, { timeout: 90000 }); };
  const studio = () => pg.waitForFunction(() => window.__loaded && !!window.__engine?.doc && !window.__engine.loading, null, { timeout: 120000 });
  const finish = async () => { check('no page errors', !errors.length, errors.slice(0, 4).join('\n')); await browser.close(); };
  return { pg, phone, check, shot, ready, studio, finish, wait: (ms) => pg.waitForTimeout(ms), url: (hash) => pg.goto(`http://localhost:${PORT}/${hash}`) };
}

const SUITES = {
  async builder(layout) {
    const { pg, check, shot, ready, studio, finish, wait, url } = await open(layout, 'builder');
    const plan = () => pg.evaluate(() => JSON.parse(localStorage.getItem('dd.world-plan'))), mark = async (kind) => (await plan()).marks.find((m) => m.kind === kind), now = () => ready('builder');
    const step = async (s) => { await pg.locator(`[data-tour="tab-${s}"]`).first().click(); await wait(350); }, button = (name) => pg.getByRole('button', { name });
    const done = () => button('Done').click({ timeout: 4000 }).catch(() => {});
    // a point of the land, from −1 to 1 across the smaller side of the map
    const spot = async (u, v) => { const b = await pg.locator('[data-map]').boundingBox(), r = (Math.min(b.width, b.height) / 2) * 0.86; return [b.x + b.width / 2 + u * r, b.y + b.height / 2 + v * r]; };
    const tap = async (u, v) => { await wait(350); await pg.mouse.click(...await spot(u, v)); await now(); };
    const drag = async (points) => { await pg.mouse.move(...points[0]); await pg.mouse.down(); for (const p of points.slice(1)) await pg.mouse.move(...p, { steps: 3 }); await pg.mouse.up(); await now(); };
    const stroke = async (points) => { await wait(350); await drag(await Promise.all(points.map(([u, v]) => spot(u, v)))); };
    await url('#world='); await now();

    await step('land'); await button('Mountain').first().click(); await tap(0.6, -0.55);
    const was = await mark('mountain'); check('a mountain by a tap', !!was); await shot('1-mountain');
    const grip = await button(/How far the mountain reaches/).boundingBox(); await drag([[grip.x + 16, grip.y + 16], [grip.x + 36, grip.y + 18]]);
    const wide = await mark('mountain'); check('its reach by the handle', Math.abs(wide.r - was.r) > 4, `${was.r} → ${wide.r}`);
    await button('Undo').click(); await now(); check('undo', (await mark('mountain')).r === was.r);
    await button('Redo').click(); await now(); check('redo', (await mark('mountain')).r === wide.r); await done();
    await button('River').last().click(); await stroke([[-0.95, -0.7], [-0.7, -0.5], [-0.45, -0.5], [-0.2, -0.3], [0, 0]]);
    check('a river drawn by hand', (await mark('river'))?.path.length > 2); await done();

    await step('people');
    const pin = await button(/Village: drag it/).boundingBox(); await drag([[pin.x + pin.width / 2, pin.y + 14], [pin.x + pin.width / 2 + 30, pin.y + 44]]);
    check('the village by its pin', !!await mark('village')); await done();
    await pg.locator('button[aria-expanded]', { hasText: 'Building' }).click(); await wait(300); await button(/castle|church|mill/i).last().click(); await tap(0.5, 0.75);
    check('a building of the country’s own', !!await mark('landmark')); await done();
    await button(/Building plot/).first().click(); await tap(-0.55, 0.6); check('a building plot', !!await mark('plot')); await done();
    await pg.getByRole('switch', { name: 'Quarry' }).click(); await now(); check('a place of work', (await plan()).works.includes('quarry'));
    const line = pg.getByRole('switch', { name: 'Railway' }); check('a railway from the start', await line.getAttribute('aria-checked') === 'true');
    await line.click(); await now(); check('the railway left out', (await plan()).rail === false);
    await button('Railway').last().click(); await stroke([[-0.96, 0.3], [-0.5, 0.32], [0, 0.3], [0.5, 0.34], [0.96, 0.3]]);
    check('a railway drawn by hand', (await plan()).rail === true && (await mark('rail'))?.path.length > 2, JSON.stringify(await mark('rail'))); await done(); await shot('2-people');

    await step('check');
    const findings = () => pg.locator('.bg-amber-50 > p').allInnerTexts(), score = async () => Number((await pg.locator('svg[role="img"]').first().getAttribute('aria-label')).match(/\d+/)[0]), first = await score(), todo = await findings();
    for (let n = 0; n < 10; n++) {
      const card = pg.locator('.bg-amber-50').filter({ has: pg.locator('button svg.lucide-wand-sparkles, button svg.lucide-wand-2') }).first();
      if (!(await card.count())) break;
      const before = JSON.stringify(await plan()), text = await card.locator('p').innerText(); await card.locator('button').first().click(); await now();
      check(`a fix changes the plan (${text.slice(0, 60)})`, JSON.stringify(await plan()) !== before);
    }
    check('the review ends well', await score() >= Math.max(90, first), `${first} → ${await score()}: ${todo.join(' | ')}`); await shot('3-check');

    const last = await plan(); await pg.getByPlaceholder('River valley').fill('Our valley'); await button(/Build it/).click(); await studio();
    const doc = await pg.evaluate(() => { const d = window.__engine.doc; return { title: d.title, plan: d.region.plan, ways: (d.base.ways ?? []).map((w) => w.kind), things: d.actors.length }; });
    check('it opens in the studio as it was planned', doc.title === 'Our valley' && JSON.stringify(doc.plan.marks) === JSON.stringify(last.marks) && doc.things > 60, JSON.stringify([doc.title, doc.things]));
    check('with its railway and its road', doc.ways.includes('rail') && doc.ways.includes('road'), doc.ways.join()); await shot('4-studio', true);
    await finish();
  },

  async map(layout) {
    const { pg, phone, check, shot, ready, studio, finish, wait, url } = await open(layout, 'map');
    const button = (name) => pg.getByRole('button', { name }), info = () => pg.evaluate(() => { const e = window.__engine, d = e.doc; return { id: d.id, woods: d.region.plan.woods, at: e.camera.position.toArray().map(Math.round).join() }; });
    await url('#world=vale&seed=3&size=192'); await ready('builder'); await button(/Build it/).first().click(); await studio(); await wait(1200);
    const first = await info(), own = await pg.evaluate(async () => { const e = window.__engine; return (await e.addActor('mammal/lion', e.camera.position.clone().set(3, e.groundAt(3, 5), 5))).id; });
    for (const b of await button(/^(Got it|Close|Skip|Not now|Maybe later)$/).all()) await b.click().catch(() => {});
    const openMap = async () => { if (phone) { await button('More').first().click(); await wait(400); await button('World map').first().click(); } else await pg.keyboard.press('m'); await ready('panel'); };
    await openMap(); await shot('1-map');
    check('where you are', await pg.getByRole('img', { name: 'You are here' }).count() === 1);
    const goals = pg.locator('[data-world-panel] button.rounded-full'); check('one’s own things are on it', (await goals.allInnerTexts()).some((g) => /lion/i.test(g)));
    await goals.first().click(); await wait(2600); check('a tap goes there', (await info()).at !== first.at); await shot('2-there', true);

    await openMap(); await button('Change the plan').click(); await ready('builder');
    await pg.locator('[data-tour="tab-nature"]').first().click(); await wait(300);
    const woods = pg.locator('input[type="range"]').first(); await woods.focus(); for (let i = 0; i < 6; i++) await pg.keyboard.press('ArrowRight'); await wait(400); await ready('builder');
    await button(/Build it again/).first().click(); await wait(900); await shot('3-again');
    await pg.evaluate(() => { window.__loaded = false; }); await button(/Build it again/).last().click(); await wait(1500); await studio(); await wait(1500);
    const last = await info(); check('the same diorama with other woods', last.id === first.id && last.woods !== first.woods, JSON.stringify([first, last]));
    check('one’s own thing stays', await pg.evaluate((id) => !!window.__engine.getActor(id), own));
    const titles = await pg.evaluate(() => new Promise((found) => { const r = indexedDB.open('digital-diorama'); r.onsuccess = () => { const names = [...r.result.objectStoreNames], t = r.result.transaction(names), all = []; let left = names.length; for (const n of names) { const q = t.objectStore(n).getAll(); q.onsuccess = () => { all.push(...q.result.map((v) => v?.title ?? v?.doc?.title)); if (!--left) found(all); }; } }; }));
    check('a copy of what was', titles.some((t) => /\(before\)/.test(t ?? '')), titles.join());

    await pg.keyboard.press('2'); await wait(900); if (phone) { await button(/🛠️ Edit/).click(); await wait(600); }
    const plan = pg.locator('[data-tour="plan-section"]'); await plan.scrollIntoViewIfNeeded(); await plan.getByRole('button', { name: 'World map' }).click(); await ready('panel'); check('the map opens from Build too', true);
    await finish();
  },

  async ways(layout) {
    const { pg, check, finish } = await open(layout, 'ways');
    await pg.goto(`http://localhost:${PORT}/?harness=1&still=1&labels=0&q=low&region=vale&seed=2&size=256`); await pg.waitForFunction('window.__loaded === true', null, { timeout: 120000 });
    const seen = await pg.evaluate(async () => {
      const e = window.__engine, out = [], ok = (v, what, ...more) => out.push([what, !!v, JSON.stringify(more)]), rest = (ms) => new Promise((f) => setTimeout(f, ms));
      const riders = () => [...e.actors.values()].filter((a) => a.doc.ambient && a.def.family === 'vehicle'), off = (a) => Math.hypot(a.root.position.x - a.doc.pos[0], a.root.position.z - a.doc.pos[2]);
      const go = (seconds) => { for (let t = 0; t < seconds; t += 0.05) e.goOn(0.05); }, places = () => JSON.stringify(riders().map((a) => [a.doc.pos, a.doc.rotY])), was = places(), { ways } = e.doc.base;
      ok(riders().length >= 3 && ways.length === 2, 'a train and cars have their ways', riders().length, ways?.length);
      e.goOn(0, false); go(20);
      ok(riders().every((a) => a.riding) && riders().filter((a) => off(a) > 15).length >= 2, 'they go along them in Explore', riders().map(off));
      ok(places() === was, 'their places stay as they are saved');
      e.setMode('build'); await rest(50); e.goOn(0.05, false);
      ok(riders().every((a) => !a.riding && off(a) < 0.01 && a.root.visible), 'each stands at its place in Build', riders().map(off));

      const road = ways.find((w) => w.kind === 'road').path, k = Math.floor(road.length * 0.35), [q, n] = [road[k], road[k + 3]], own = await e.addActor('vehicle/coupe', e.camera.position.clone().set(q[0], e.groundAt(q[0], q[1]), q[1]), { rotY: Math.atan2(n[0] - q[0], n[1] - q[1]) });
      await rest(200); e.setMode('explore'); e.goOn(0, false); go(6);
      ok(e.onWay(own) && !own.riding, 'a car put on the road stands there', e.onWay(own), own.riding);
      own.doc.ambient = true; go(8);
      const at = own.root.position, i = road.reduce((o, p, j) => (Math.hypot(p[0] - at.x, p[1] - at.z) < Math.hypot(road[o][0] - at.x, road[o][1] - at.z) ? j : o), 0), [a, b] = [road[Math.max(0, i - 1)], road[Math.min(road.length - 1, i + 1)]];
      const aside = ((at.x - road[i][0]) * (a[1] - b[1]) + (at.z - road[i][1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
      ok(own.riding && off(own) > 15 && aside > 0.3, 'told to go about, it drives on the right', own.riding, off(own), aside);
      const ahead = at.clone(); ahead.x += Math.sin(own.root.rotation.y) * 16; ahead.z += Math.cos(own.root.rotation.y) * 16;
      const { walk } = e, eye = e.camera.position.clone(); e.walk = { active: true }; e.camera.position.copy(ahead); go(7);
      const gap = at.distanceTo(ahead), stood = at.clone(); go(1); ok(gap > 2.4 && gap < 12 && stood.distanceTo(at) < 0.05, 'it waits for somebody on the road', gap, stood.distanceTo(at));
      e.walk = walk; e.camera.position.copy(eye); go(4); ok(stood.distanceTo(at) > 4, 'and drives on when the road is free', stood.distanceTo(at));
      const { id } = own; e.pushUndo(); e.removeActor(id); go(1); await e.undo(); await rest(300); go(3);
      const back = e.actors.get(id); ok(back?.riding && e.doc.base.ways?.length === 2 && riders().every((r) => r.riding), 'taken away and brought back, it drives on', back?.riding, e.doc.base.ways?.length);
      back.doc.pos = [q[0] + 30, e.groundAt(q[0] + 30, q[1]), q[1]]; go(1); ok(!back.riding && off(back) < 0.01, 'put beside the road it stays there', back.riding, off(back));
      return out;
    });
    for (const [what, ok, detail] of seen) check(what, ok, detail);
    await finish();
  },
};

const layouts = ['desktop', 'phone'].filter((l) => !args.only || args.only === l), suites = String(args.suite ?? 'builder,map,ways').split(',');
try {
  await up();
  for (const layout of layouts) await Promise.all(suites.filter((s) => s !== 'ways' || layout === layouts[0]).map((s) => SUITES[s](layout).catch((e) => { console.log('FAIL', `${layout} ${s}:`, String(e.message).slice(0, 600)); failed.push(`${layout} ${s}: ${String(e.message).split('\n')[0]}`); })));
  console.log(failed.length ? `${failed.length} check(s) failed` : 'all checks passed');
} finally {
  vite.kill('SIGKILL');
}
process.exit(failed.length ? 1 : 0);
