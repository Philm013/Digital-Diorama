// Planted feet through turns (dev tool): how far a mammal's feet slide while it turns on the spot and walks round
// curves, played the way the app plays it (Actor: the walk, and the walk blended in step with its turning clip).
//
//   node tools/turn-check.mjs                          every species; prints a table
//   node tools/turn-check.mjs --only horse,lion         some species
//   node tools/turn-check.mjs --save t.json / --compare t.json
//
// Each species is built at its real size and centred on its footprint (as the app's builder does), then driven for a
// few seconds per case, turning about its centre at rate ω while walking at speed v: `pivot` turns on the spot at the
// app's pivot rate, `tight` walks round a circle of half its length, `wide` round one of twice its length, `straight`
// walks straight; `arc` and `curl` follow the curves the turning clips are made for. Each foot's lowest point at touchdown is followed in the world while it stays down; `slip` is the
// worst distance it strays from where it touched down, as a share of the hip height (%), and in cm. Column `walk` plays
// only the walk at the speed its feet need (ground speed plus the sweep of the turn), as a rig without turning clips
// would; `blend` is what the app plays (the walk, its arcs and its turns blended in step, see world-engine/src/motion/turnBlend.ts).
import * as THREE from 'three';
import { createAsset, createClips, species as SPECIES } from '../world-engine/src/assets/models/rigs/mammal-rig.mjs';
import fs from 'node:fs';
import { turnWeights } from '../world-engine/src/motion/turnBlend.ts';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => { if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? true : all[i + 1] ?? true]); return acc; }, []));
const ids = args.only ? String(args.only).split(',') : Object.keys(SPECIES);
const v = new THREE.Vector3();

function limbsOf(asset, H) {
  const out = [];
  for (const side of ['left', 'right']) for (const end of ['front', 'hind']) {
    const verts = [];
    for (const n of [`leg-${end}-${side}`, `foot-${end}-${side}`]) {
      const m = asset.getObjectByName(n); if (!m) continue;
      const pa = m.geometry.attributes.position;
      for (let i = 0; i < pa.count; i += 2) if (pa.getY(i) < 0.15 * H) verts.push([m, i]);
    }
    if (verts.length) out.push(verts);
  }
  return out;
}

function run(sp) {
  const asset = createAsset({ species: sp, rigMode: 'skinned', mergeForProduction: false, detail: 'standard' });
  const clips = createClips(asset), H = asset.userData.dimensions.height;
  const walkC = clips.find(c => c.name === 'walk'), tL = clips.find(c => c.name === 'turnL');
  if (!walkC) return null;
  asset.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(asset, true), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const L = Math.max(size.x, size.z), hipH = walkC.userData.hipH, stride = walkC.userData.stride, vWalk = walkC.userData.speed, dur = walkC.duration;
  // (Actor.pivotRate: with turning clips, a little quicker than the relaxed walk's cadence; without, √(g / length))
  const pivot = tL ? (1.3 * Math.abs(tL.userData.turn)) / tL.duration : Math.min(6, Math.max(0.6, 0.6 * Math.sqrt(9.81 / L)));
  const root = new THREE.Group(), wrap = new THREE.Group();
  wrap.position.set(-c.x, 0, -c.z); wrap.add(asset); root.add(wrap);
  const limbs = limbsOf(asset, H);
  const cases = { pivot: [0, pivot], tight: [vWalk * 0.6, (vWalk * 0.6) / (0.5 * L)], wide: [vWalk, vWalk / (2 * L)], straight: [vWalk, 0] };
  // (and two curves between: round an arc a stride long for the turning clips' angle, and half as fast)
  if (tL) { const tw = vWalk * Math.abs(tL.userData.turn) / stride; cases.arc = [vWalk, tw]; cases.curl = [vWalk / 2, tw]; }
  const out = {};
  for (const [name, [spd, w]] of Object.entries(cases)) {
    out[name] = {};
    for (const mode of ['walk', 'blend']) {
      if (mode === 'blend' && !tL) continue;
      const mixer = new THREE.AnimationMixer(asset), walk = mixer.clipAction(walkC).play();
      const side = w >= 0 ? 'L' : 'R', clip = (n) => clips.find(k => k.name === n + side);
      const layers = tL ? ['turn', 'curl', 'arc'].map(n => [n, mixer.clipAction(clip(n)).play()]) : [];
      if (mode === 'walk') {
        for (const [, l] of layers) l.weight = 0;
        walk.timeScale = Math.min(2.5, Math.max(0.1, (Math.hypot(spd, w * 0.3 * L) * dur) / stride));
      } else {
        const W = turnWeights(spd / stride, Math.abs(w) / Math.abs(tL.userData.turn));
        walk.timeScale = W.rate * dur; walk.weight = W.walk;
        for (const [n, l] of layers) { l.timeScale = W.rate * dur; l.weight = W[n]; }
      }
      root.position.set(0, 0, 0); root.rotation.set(0, 0, 0);
      const dt = 1 / 120, T = Math.max(3, 3 * dur / Math.max(0.1, walk.timeScale));
      const st = limbs.map(() => null);
      let worst = 0;
      for (let t = 0; t < T; t += dt) {
        root.rotation.y += w * dt;
        root.position.x += Math.sin(root.rotation.y) * spd * dt; root.position.z += Math.cos(root.rotation.y) * spd * dt;
        mixer.update(dt); root.updateMatrixWorld(true);
        limbs.forEach((verts, k) => {
          let lo = null;
          for (const [m, i] of verts) { m.getVertexPosition(i, v); m.localToWorld(v); if (!lo || v.y < lo.y) lo = { y: v.y, m, i }; }
          const down = lo.y < 0.012 * H;
          if (!down) { st[k] = null; return; }
          if (!st[k]) { const p = lo.m.localToWorld(lo.m.getVertexPosition(lo.i, new THREE.Vector3())); st[k] = { m: lo.m, i: lo.i, p, t }; return; }
          const s = st[k], q = s.m.localToWorld(s.m.getVertexPosition(s.i, new THREE.Vector3()));
          if (t > dur && q.y < 0.02 * H) worst = Math.max(worst, Math.hypot(q.x - s.p.x, q.z - s.p.z));
        });
      }
      out[name][mode] = { pct: +(100 * worst / hipH).toFixed(1), cm: +(100 * worst).toFixed(1) };
    }
  }
  return out;
}

const all = {};
const t0 = Date.now();
for (const sp of ids) {
  try { all[sp] = run(sp); } catch (e) { all[sp] = { error: String(e.stack || e).slice(0, 300) }; process.exitCode = 1; }
  const r = all[sp];
  if (!r) continue;
  if (r.error) { console.log(sp.padEnd(10), 'ERROR', r.error); continue; }
  console.log(sp.padEnd(10), Object.entries(r).map(([k, m]) => `${k} ${m.walk.pct}%${m.blend ? ` → ${m.blend.pct}%` : ''}`).join('   '));
}
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s; worst slip of a planted foot as a share of hip height: walk only → walk blended with its turn)`);
if (args.save) { fs.writeFileSync(String(args.save), JSON.stringify(all, null, 1)); console.log('saved', args.save); }
if (args.compare) {
  const base = JSON.parse(fs.readFileSync(String(args.compare), 'utf8'));
  let worse = 0;
  for (const [sp, r] of Object.entries(all)) {
    const b = base[sp]; if (!b || b.error || !r || r.error) continue;
    for (const [k, m] of Object.entries(r)) {
      const o = b[k]?.blend, n = m.blend; if (!o || !n) continue;
      if (n.pct > Math.max(o.pct * 1.25, o.pct + 1)) { worse++; console.log('WORSE', sp, k, `${o.pct}% → ${n.pct}%`); }
    }
  }
  console.log(worse ? `${worse} case(s) worse than ${args.compare}` : `nothing worse than ${args.compare}`);
  if (worse) process.exitCode = 1;
}
