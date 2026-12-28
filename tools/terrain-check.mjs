// Feet on the ground (dev tool): drives rigged mammals with the app's own Actor (src/engine/Actor.ts, which places their
// feet with world-engine/src/motion/legIK.ts) over flat ground, slopes and bumps, and measures what their feet do there.
//
//   node tools/terrain-check.mjs                                     six species, every case, every ground
//   node tools/terrain-check.mjs --only horse,bear --ground bumps     some species, one ground (or a list of them)
//   node tools/terrain-check.mjs --all                               every rigged mammal
//   node tools/terrain-check.mjs --cases start,pivot --log           some cases, and list each stance that slips
//   node tools/terrain-check.mjs --save t.json / --compare t.json
//
// Cases: `start` sets off from a stand, walks five lengths ahead and stops; `uturn` walks to a point five lengths
// behind it; `move` slides it three lengths at its full pace and stops at once, as a script's move does; `pivot` turns
// it 90° on the spot; `circle` walks it round a circle of radius 2 m; `rest` lies it down (or sits it) and gets it up
// again; `wander` lets it roam for half a minute.
// Grounds: `flat`; `slope`, 14° up ahead; `cross`, 14° up to its left; `bumps`, rolling ground up to 26 cm high and as
// steep as 28°; `hill`, a 1.6 m mound across its path.
// Each lower leg's lowest point is followed. `slip` is the worst distance a foot strays from where it touched down while
// it stays on the ground (its lowest point at touchdown, followed while within 2% of the hip height of the ground), with
// the mean over all stances; `deep` the furthest any lower leg goes into the ground; `high` the highest a foot stands
// off the ground while it is planted and the clips plant it too. All as shares of the hip height (%).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => { if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? true : all[i + 1] ?? true]); return acc; }, []));
const CASES = String(args.cases ?? 'start,uturn,move,pivot,circle,rest,wander').split(',');
const GROUNDS = {
  flat: () => 0,
  slope: (x, z) => 0.25 * z,
  cross: (x) => 0.25 * x,
  bumps: (x, z) => 0.18 * Math.sin(x * 1.3) * Math.cos(z * 1.1) + 0.08 * Math.sin(x * 3.1 + z * 2.3),
  hill: (x, z) => 1.6 * Math.exp(-(x * x + (z - 3) * (z - 3)) / 18),
};
const grounds = String(args.ground ?? Object.keys(GROUNDS).join(',')).split(',');
for (const g of grounds) if (!GROUNDS[g]) { console.error(`unknown ground ${g} (${Object.keys(GROUNDS).join(', ')})`); process.exit(1); }

function mulberry(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const server = await createServer({ root: ROOT, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
const { CATALOG } = await server.ssrLoadModule('/world-engine/src/assets/catalog.ts');
const { buildModel } = await server.ssrLoadModule('/world-engine/src/assets/builder.ts');
const { Actor } = await server.ssrLoadModule('/src/engine/Actor.ts');
const rigged = CATALOG.filter((d) => d.id.startsWith('mammal/') && /mammal-rig/.test(String(d.path)));
const ids = args.all ? rigged.map((d) => d.id.slice(7)) : String(args.only ?? 'horse,lion,elephant,rabbit,giraffe,bear').split(',');

/** each lower leg's vertices (those whose strongest bone is the forearm, cannon or digit, low on the leg at rest) */
function lowerLegs(obj, hipH) {
  const LOW = { F: ['Forearm', 'Hand', 'Finger'], H: ['Shin', 'Foot', 'Toe'] }, out = [];
  for (const e of ['F', 'H']) for (const s of ['L', 'R']) {
    const want = new Set(LOW[e].map((n) => n + s)), verts = [];
    obj.traverse((m) => {
      if (!m.isSkinnedMesh) return;
      const pa = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, bones = m.skeleton.bones;
      for (let i = 0; i < pa.count; i += 2) {
        if (pa.getY(i) > 0.3 * hipH) continue;
        let best = -1, bw = -1;
        for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
        if (want.has(bones[best]?.name)) verts.push([m, i]);
      }
    });
    if (verts.length) out.push({ name: e + s, verts });
  }
  return out;
}

const v = new THREE.Vector3();
async function run(def, kase, groundAt) {
  Math.random = mulberry(12345);
  const model = await buildModel(def, {}, 'high', false, false);
  const a = new Actor({ id: 'a1', asset: def.id, name: def.id, params: {}, pos: [0, groundAt(0, 0), 0], rotY: 0, scale: 1, lift: 0, grounded: true }, def);
  a.setModel(model);
  const world = { groundAt, waterAt: () => null, bounds: { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }, time: 0, night: 0 };
  const ex = model.exhibitScale, hipH = model.clips.find((c) => c.name === 'walk').userData.hipH, hip = hipH * ex, L = model.length;
  const legs = lowerLegs(model.object, hipH), ik = a['feet']?.['legs'] ?? [];
  const ikOf = legs.map((lm) => ik.find((l) => (l.front ? 'F' : 'H') + (l.left ? 'L' : 'R') === lm.name));
  const res = { slip: 0, sum: 0, n: 0, deep: 0, high: 0, log: [] };
  const st = legs.map(() => null);
  const dt = 1 / 60, pace = (def.speed ?? 1) * Math.max(0.4, Math.sqrt(ex));
  let t = 0;
  const close = (k, end) => {
    const s = st[k];
    res.slip = Math.max(res.slip, s.worst); res.sum += s.worst; res.n++;
    if (args.log && s.worst > 0.05 * hip) res.log.push(`  ${def.id.slice(7)} ${kase} ${legs[k].name} t${s.t.toFixed(2)}-${end} slip ${(100 * s.worst / hip).toFixed(1)}% (${s.clip} → ${a.currentName})`);
    st[k] = null;
  };
  const measure = () => {
    a.root.updateMatrixWorld(true);
    legs.forEach((lm, k) => {
      let lo = null;
      for (const [m, i] of lm.verts) {
        m.getVertexPosition(i, v); m.localToWorld(v);
        const c = v.y - groundAt(v.x, v.z);
        if (!lo || c < lo.c) lo = { c, m, i, x: v.x, z: v.z };
      }
      res.deep = Math.min(res.deep, lo.c);
      const l = ikOf[k];
      if (l?.down && l.lift < 0.005 * hip && a.currentName !== 'sit') res.high = Math.max(res.high, lo.c);
      if (lo.c > 0.012 * hip) { if (st[k]) close(k, t.toFixed(2)); return; }
      if (!st[k]) { st[k] = { m: lo.m, i: lo.i, x: lo.x, z: lo.z, t, worst: 0, clip: a.currentName }; return; }
      const s = st[k];
      s.m.getVertexPosition(s.i, v); s.m.localToWorld(v);
      if (v.y - groundAt(v.x, v.z) < 0.02 * hip) s.worst = Math.max(s.worst, Math.hypot(v.x - s.x, v.z - s.z));
    });
  };
  const step = (fn, ambient = false) => { world.time = t; fn?.(); a.update(dt, t, world, ambient); measure(); t += dt; };
  a.scripted = true;
  for (let i = 0; i < 30; i++) step();
  if (kase === 'start' || kase === 'uturn') {
    const tx = kase === 'start' ? 0 : 0.3, tz = (kase === 'start' ? 5 : -5) * L;
    let left = 1;
    for (let i = 0; i < 60 * 25 && left > 0.03; i++) step(() => { left = a.steerTo(tx, tz, 0.55 * pace, dt); });
  } else if (kase === 'move') {
    let left = 3 * L;
    while (left > 0.01) step(() => { const d = Math.min(left, pace * dt); a.root.position.z += d; left -= d; });
  } else if (kase === 'pivot') {
    const from = a.root.rotation.y, total = -Math.PI / 2, dur = Math.max(0.15, Math.abs(total) / a.pivotRate);
    let k = 0;
    while (k < 1) step(() => { k = Math.min(1, k + dt / dur); a.root.rotation.y = from + total * k * k * (3 - 2 * k); });
  } else if (kase === 'circle') {
    const R = 2;
    let ang = 0;
    for (let i = 0; i < 60 * 8; i++) step(() => {
      ang += (pace / R) * dt;
      const p = a.root.position, nx = -R + Math.cos(ang) * R, nz = Math.sin(ang) * R;
      a.root.rotation.y = Math.atan2(nx - p.x, nz - p.z); p.x = nx; p.z = nz;
    });
  } else if (kase === 'rest') {
    const dur = a['actions'].get('sit')?.getClip().duration;
    if (!dur) throw new Error('no sit clip');
    a.play('sit', 0.4);
    for (let i = 0; i < 60 * (dur + 1.5); i++) step();
    a['getUp']();
    for (let i = 0; i < 60 * (dur + 0.2); i++) step();
    a.play(a.idleClip(), 0.3);
  } else if (kase === 'wander') {
    a.scripted = false;
    for (let i = 0; i < 60 * 30; i++) step(null, true);
  } else throw new Error(`unknown case ${kase}`);
  for (let i = 0; i < 90; i++) step();
  legs.forEach((lm, k) => { if (st[k]) close(k, 'end'); });
  if (res.log.length) console.log(res.log.join('\n'));
  const pct = (x) => +(100 * x / hip).toFixed(1);
  return { slip: pct(res.slip), mean: pct(res.sum / Math.max(1, res.n)), deep: pct(-res.deep), high: pct(res.high) };
}

const all = {};
const t0 = Date.now();
const random = Math.random;
for (const sp of ids) {
  const def = CATALOG.find((d) => d.id === 'mammal/' + sp);
  if (!def) { console.log(sp.padEnd(10), 'no such mammal'); process.exitCode = 1; continue; }
  // (built once first, so every case builds from the same cached prototype and draws the same random numbers)
  await buildModel(def, {}, 'high', false, false);
  all[sp] = {};
  for (const g of grounds) {
    const row = all[sp][g] = {};
    for (const c of CASES) {
      try { row[c] = await run(def, c, GROUNDS[g]); } catch (e) { row[c] = { error: String(e.stack || e).slice(0, 300) }; process.exitCode = 1; }
    }
    console.log(sp.padEnd(10), g.padEnd(6), Object.entries(row).map(([c, r]) => r.error ? `${c} ERROR ${r.error}` : `${c} ${r.slip}/${r.mean} ↓${r.deep} ↑${r.high}`).join('   '));
  }
}
Math.random = random;
await server.close();
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s; per case: worst slip / mean slip, ↓ deepest into the ground, ↑ highest planted foot, all % of hip height)`);
if (args.save) { fs.writeFileSync(String(args.save), JSON.stringify(all, null, 1)); console.log('saved', args.save); }
if (args.compare) {
  const base = JSON.parse(fs.readFileSync(String(args.compare), 'utf8'));
  let worse = 0;
  const bad = (o, n) => n > Math.max(o * 1.25, o + 1);
  for (const [sp, gs] of Object.entries(all)) for (const [g, row] of Object.entries(gs)) for (const [c, r] of Object.entries(row)) {
    const o = base[sp]?.[g]?.[c];
    if (!o || o.error || r.error) continue;
    for (const k of ['slip', 'mean', 'deep', 'high']) if (bad(o[k], r[k])) { worse++; console.log('WORSE', sp, g, c, k, `${o[k]}% → ${r[k]}%`); }
  }
  console.log(worse ? `${worse} measure(s) worse than ${args.compare}` : `nothing worse than ${args.compare}`);
  if (worse) process.exitCode = 1;
}
