// Ground contact through every mammal clip (dev tool): how far feet sink into the ground and how far planted feet slip.
//
//   node tools/gait-check.mjs                         every animal, every clip; prints a table
//   node tools/gait-check.mjs --only horse,lion        some animals (whole names or parts of them)
//   node tools/gait-check.mjs --save base.json         keep the numbers…
//   node tools/gait-check.mjs --compare base.json      …and list what got worse since (exits non-zero if anything did)
//
// For each clip the asset is posed at 160 phases (between the keys too, where interpolation can dip a fast foot) and each
// leg's lowest skinned point is followed: `depth` is the deepest any foot goes below y = 0 (cm), `lift` the highest a
// planted foot floats above it at mid-stance; `slip` follows whatever point the foot stands on as it rolls from its heel
// to its toes, and adds up how far those points stray from where the ground carries them (back at the clip's speed): along
// the walk (`slipZ`) and sideways (`slipX`), the worst stance of the cycle, in cm; `body` is how far anything else (trunk,
// tail, chin) goes below the ground.
import fs from 'node:fs';
import { createAsset, createClips, species as SPECIES } from '../world-engine/src/assets/models/rigs/mammal-rig.mjs';
import { Points, THREE, args, lowerLegs, named, onAllCores, pose, skinOf } from './mammal-legs.mjs';

const N = Number(args.n ?? 160);
const CLIPS = String(args.clips ?? 'walk,trot,gallop,idle,graze,alert,roar,sit,lie,rear').split(',');
const cm = (x) => +(100 * x).toFixed(2);

function measure(sp) {
  const root = createAsset({ species: sp, detail: 'Low' }), skin = skinOf(root), H = root.userData.dimensions.height;
  const mixer = new THREE.AnimationMixer(root), limbs = lowerLegs(root, root.userData.legs, { below: 0.3 * H }), v = new THREE.Vector3(), res = {};
  const onLegs = new Set(root.userData.legs.flatMap((l) => l.bones)), rest = new Points(skin, (n) => !onLegs.has(n), { geometry: skin.geometry.far });
  for (const clip of createClips(root)) {
    if (!CLIPS.includes(clip.name)) continue;
    mixer.stopAllAction();
    mixer.clipAction(clip).reset().play();
    const speed = clip.userData.speed ?? 0, loop = clip.userData.loop, dur = clip.duration, ground = 0.002 * H;
    // every point of every lower leg at every phase
    const track = limbs.map((l) => ({ path: new Float32Array(N * l.points.n * 3), low: [] }));
    let body = Infinity;
    for (let s = 0; s < N; s++) {
      mixer.setTime((s / N) * dur); pose(root, skin);
      if (s % 4 === 0) body = Math.min(body, rest.lowest().y);
      limbs.forEach(({ points }, k) => {
        const { path, low } = track[k];
        let best = -1, y = Infinity;
        for (let i = 0, o = s * points.n * 3; i < points.n; i++, o += 3) { points.at(i, v); path[o] = v.x; path[o + 1] = v.y; path[o + 2] = v.z; if (v.y < y) { y = v.y; best = i; } }
        low.push({ i: best, y });
      });
    }
    let depth = Infinity, lift = 0, slipZ = 0, slipX = 0;
    limbs.forEach(({ points }, k) => {
      const { path, low } = track[k], at = (s, i, e) => path[(s * points.n + i) * 3 + e];
      for (const p of low) depth = Math.min(depth, p.y);
      // stance runs (cyclic for looping clips): the lowest point within `ground` of the ground
      const on = low.map((p) => p.y < ground);
      if (on.every(Boolean) && speed === 0) {
        // never lifts: a standing clip; the planted point must stay put
        const i = low[0].i;
        for (let s = 0; s < N; s++) { slipZ = Math.max(slipZ, Math.abs(at(s, i, 2) - at(0, i, 2))); slipX = Math.max(slipX, Math.abs(at(s, i, 0) - at(0, i, 0))); }
        return;
      }
      for (let s = 0; s < N; s++) {
        if (!on[s] || (on[(s - 1 + N) % N] && (loop || s > 0))) continue;
        // touchdown at s: from phase to phase, follow the point it stands on
        let len = 0, z = 0, x = 0;
        while (len < N && on[(s + len) % N] && (loop || s + len < N)) len++;
        lift = Math.max(lift, low[(s + Math.floor(len / 2)) % N].y);
        for (let e = 1; e < len; e++) {
          const p = (s + e - 1) % N, q = (s + e) % N, i = low[p].i;
          z += at(q, i, 2) - at(p, i, 2) + (speed * dur) / N;
          x += at(q, i, 0) - at(p, i, 0);
          slipZ = Math.max(slipZ, Math.abs(z)); slipX = Math.max(slipX, Math.abs(x));
        }
      }
    });
    res[clip.name] = { depth: cm(Math.min(0, depth)), lift: cm(lift), slipZ: cm(slipZ), slipX: cm(slipX), body: cm(Math.min(0, body)) };
  }
  return { H: +H.toFixed(3), clips: res };
}

const all = {}, t0 = Date.now(), ids = named(Object.keys(SPECIES), args.only);
await onAllCores(new URL(import.meta.url), ids, measure, (sp, r) => {
  all[sp] = r;
  if (r.error) { console.log(sp.padEnd(24), 'ERROR', r.error); process.exitCode = 1; return; }
  console.log(sp.padEnd(24), Object.entries(r.clips).map(([c, m]) => `${c}:${m.depth}/${m.slipZ}/${m.slipX}${m.body < -0.5 ? ` body ${m.body}` : ''}`).join('  '));
});
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s; per clip: depth / slip along / slip sideways, cm)`);
if (args.save) { fs.writeFileSync(String(args.save), JSON.stringify(all, null, 1)); console.log('saved', args.save); }
if (args.compare) {
  const base = JSON.parse(fs.readFileSync(String(args.compare), 'utf8'));
  let worse = 0;
  for (const [sp, r] of Object.entries(all)) {
    const b = base[sp]; if (!b || b.error || r.error) continue;
    for (const [c, m] of Object.entries(r.clips)) {
      const o = b.clips[c]; if (!o) continue;
      // tolerances: a millimetre of depth, half a centimetre for the body, a centimetre of slip (or 25 % more)
      const bad = [], more = (k) => m[k] > Math.max(o[k] * 1.25, o[k] + 1);
      if (m.depth < o.depth - 0.1) bad.push(`depth ${o.depth}→${m.depth}`);
      if (m.body < o.body - 0.5) bad.push(`body ${o.body}→${m.body}`);
      // (lying down, sitting and rearing fold the legs: only their depth counts)
      if (!['sit', 'lie', 'rear'].includes(c)) for (const k of ['slipZ', 'slipX']) if (more(k)) bad.push(`${k} ${o[k]}→${m[k]}`);
      if (bad.length) { worse++; console.log('WORSE', sp, c, bad.join(', ')); }
    }
  }
  console.log(worse ? `${worse} clip(s) worse than ${args.compare}` : `nothing worse than ${args.compare}`);
  if (worse) process.exitCode = 1;
}
