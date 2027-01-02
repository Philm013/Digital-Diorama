/*
 * SEA RIG — procedural, skinned sea life (other than fishes and crustaceans) for three.js, built on the sweep engine in
 * kit.mjs. Octopuses, cuttlefish and the nautilus; sea slugs and clams; jellyfish, the man o' war and comb jellies;
 * anemones and corals; sea stars, urchins and sea cucumbers; sponges; tube worms and moss animals; and the odd worms of
 * the sea floor. Each is laid out from a measured table (proportions from photographs, field guides and specimens, as
 * fractions of a reference length V), its skin, shell, ossicles, comb rows or lattice painted into one texture (jelly
 * bells, glass sponges and fins translucent, their opacity painted too), and skinned so it can move the way the animal
 * does: jellies pulse, anemones sway, arms curl, fan worms snap back into their tubes.
 *
 * QUICK START
 *   import { createAsset, createClips } from './sea-rig.mjs';
 *   const jelly = createAsset({ species: 'moon-jellyfish', mergeForProduction: true });
 *   scene.add(jelly);
 *   const mixer = new THREE.AnimationMixer(jelly);
 *   mixer.clipAction(createClips(jelly).find(c => c.name === 'idle')).play();
 *
 * PLANS    octopus (octopus, cuttlefish), nautilus, slug (blue dragon, sea hare), bivalve (giant clam, lamp shell),
 *          medusa (moon jelly, man o' war, sea walnut), polyp (anemones, the pulsing soft coral), coral (staghorn,
 *          brain and table corals), star (sea stars), urchin, cucumber, sponge (barrel, Venus' flower basket, glass
 *          rope sponge), tube (peacock worm, horseshoe worms, moss animal), worm (ribbon, acorn, priapulid, peanut and
 *          arrow worms, Xenoturbella).
 * SPECS    ~1,500-25,000 triangles at standard detail; a solid material carrying the painted skin (gloss in its alpha) and
 *          a translucent one for jelly, glass and fins (opacity in its alpha, zero where a lattice or crown is open).
 *          +Z forward, +Y up, the lowest point at y = 0 (the blue dragon and the man o' war float with their waterline
 *          there); exact bounds in asset.userData.dimensions.
 * RIG      bones as each plan needs them: chains down arms, tentacles and soft bodies; two rings of bones in sectors
 *          round a crown of tentacles (anemones, fan worms); bones round a jelly's rim; groups of urchin spines; one
 *          bone per xenia polyp, which closes it by shrinking.
 * CLIPS    idle (pulsing, swaying, curling, breathing), swim or walk for the movers (userData { gait, stride, speed,
 *          hipH }), alert (withdrawing, closing, curling up, spreading), peck (feeding, a grab, a strike); corals and
 *          the barrel and basket sponges have none. createClips(asset), setPose(asset, name, phase).
 * LICENSE  CC0 1.0 Universal — this module and all generated geometry.
 */
import * as THREE from 'three';
import {
  TAU, DEG, clamp, lerp, sstep, fract, V3, prof, fbm, worley, hexStr, Part, makePath, knotUs, loft, emit, ellipsoid, tube,
  sheet, Rig, mixW, bakeClip, applySample, COAT_RES, finish, measure, COLORWAY_KEYS, DETAIL, setPos, SIDES, bindModule,
  addRot, qDeg, degQ
} from './kit.mjs';

const BASE = {
  body: '#a85a3a', back: '#7a3a24', belly: '#e8c8a8', pattern: '#3a1e14', marking: '#f2e8d8', accent: '#d8783a', accent2: '#6a8ac8',
  flesh: '#d89a8a', tentacle: '#c8806a', tip: '#e8b0a0', jelly: '#c8d8e8', gonad: '#c86aa8', shell: '#e8dcc8', shell2: '#a8542a',
  eye: '#e0b040', pupil: '#060606', mouth: '#4a2018', sand: '#c8b89a',
};
const ZONE_ROLES = {
  body: 'body', back: 'body', belly: 'body', pattern: 'body', marking: 'body', accent: 'body', accent2: 'body', flesh: 'soft', tentacle: 'body', tip: 'body',
  jelly: 'body', gonad: 'body', shell: 'keratin', shell2: 'keratin', eye: 'eye', pupil: 'pupil', mouth: 'soft', sand: 'keratin',
};
const { zonesFor, colorwaysFor, normalize, withZones } = bindModule({ BASE, ZONE_ROLES, params: () => params });
const ZONE_LABELS = {
  body: 'Body', back: 'Back / upper side', belly: 'Underside', pattern: 'Dark markings', marking: 'Light markings', accent: 'Accent', accent2: 'Second accent',
  flesh: 'Soft flesh', tentacle: 'Tentacles', tip: 'Tentacle tips', jelly: 'Jelly / glass', gonad: 'Gonads / inner organs', shell: 'Shell', shell2: 'Shell bands',
  eye: 'Iris', pupil: 'Pupil', mouth: 'Mouth', sand: 'Sand / sediment',
};
const pal = (o) => ({ ...BASE, ...o });
const PI = Math.PI;
/** a seeded random stream */
const rngOf = (seed) => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ════════════════════════════════════════════════════════════════════════════
 *  SHARED PARTS
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * A chain of bones along a path (arms, tentacles, tails, stalks): n bones from the path's start, each the next's parent.
 * Returns their names and a weight function of the path parameter u.
 */
function chainBones(B, prefix, parent, curve, n, u0 = 0, u1 = 1) {
  const rig = B.rig, names = [];
  for (let i = 0; i < n; i++) {
    const ua = lerp(u0, u1, i / n), ub = lerp(u0, u1, (i + 1) / n), name = prefix + (i + 1);
    rig.add(name, i ? names[i - 1] : parent, curve.getPointAt(ua), curve.getPointAt(ub));
    names.push(name);
  }
  const spec = rig.spec(names, names.map((_, i) => lerp(u0, u1, i / n)), 0.4);
  return { names, W: (u) => (u < u0 ? rig.W2(parent, names[0], sstep(u0 - 0.05, u0, u)) : rig.chain(spec, u)) };
}

/** A tapering tube (arm, tentacle, stalk) along points, skinned to its own bone chain. Returns { curve, names }. */
function limb(B, name, parent, pts, r, o = {}) {
  const det = B.det, curve = makePath(pts);
  const ch = o.bones ? chainBones(B, name, parent, curve, o.bones) : null;
  const R = typeof r === 'function' ? r : (u) => r * (1 - (o.taper ?? 0.9) * u);
  const g = loft({ curve, seg: Math.round((o.seg ?? 16) * det), rad: 2 * Math.round((o.rad ?? 4) * det + 2), w: R, ht: (u) => R(u) * (o.flat ?? 1), hb: (u) => R(u) * (o.flat ?? 1), up: o.up ?? [0, 1, 0],
    cap0: o.cap0 ?? { type: 'round', len: 0.6, n: 2 }, cap1: o.cap1 ?? { type: 'round', len: 0.8, n: 2 }, bend: 0.5, bump: o.bump, nt: o.nt, nb: o.nb });
  g.scales = o.scales ?? null;
  emit(B.part(o.part ?? 'body', { group: o.group, film: o.film }), g, o.zone ?? ((u, a, P) => B.paint({ part: o.paintAs ?? name, u, a, P })), ch ? (u) => ch.W(u) : B.rig.W(parent));
  return { curve, names: ch ? ch.names : [], g };
}

/**
 * A surface of revolution about the vertical axis through c: profile(v, a) = [radius, height] for v from the axis (0)
 * out to the rim (1) at angle a round it, thickened (th); `radial(v, a)` scales the radius (frills, ridges, notches).
 * Bells, discs, domes, cups, barrels. Painted with B.paint({ part, v, a, face, P }).
 */
function revolve(B, part, c, profile, o) {
  const det = B.det;
  return sheet(part, {
    nu: Math.round((o.nu ?? 10) * det), nv: Math.round((o.nv ?? 40) * det),
    f: (v, w) => { const a = w * TAU, [r, y] = profile(v, a), k = o.radial ? o.radial(v, a) : 1; return V3(c.x + Math.cos(a) * r * k, c.y + y, c.z + Math.sin(a) * r * k); },
    th: o.th, zone: (v, w, face, P) => B.paint({ part: o.name, v, a: w * TAU, face, P }), skin: o.skin,
  });
}

/** An eye: a ball set into the skin, a pupil of the given shape ('round', 'slit' — octopus, 'w' — cuttlefish). */
function eyeBall(B, c, r, look, W, o = {}) {
  const det = B.det, bas = { u: V3(0, 1, 0) };
  const g = ellipsoid(c, r, r, r * (o.d ?? 0.85), look, [0, 1, 0], Math.round(6 * det + 3), 2 * Math.round(6 * det + 3));
  const side = new THREE.Vector3().crossVectors(bas.u, look).normalize(), up = new THREE.Vector3().crossVectors(look, side).normalize();
  emit(B.part('eyes', { group: 'head' }), g, (u, a, P) => {
    if (u < 0.6) return 'body';
    const d = P.clone().sub(c), x = d.dot(side) / r, y = d.dot(up) / r;
    const pupil = o.pupil === 'slit' ? Math.abs(y) < 0.12 && Math.abs(x) < 0.55 : o.pupil === 'w' ? Math.abs(y + 0.12 * Math.cos(x * 7)) < 0.14 && Math.abs(x) < 0.55 : Math.hypot(x, y) < 0.4;
    return pupil ? 'pupil' : 'eye';
  }, W);
}

/** Many small spikes over a surface: spines, papillae, tube feet, polyps (n of them, `len` × V long). */
function spikes(B, part, at, n, o) {
  const V = B.V, rnd = rngOf(o.seed ?? 3);
  for (let i = 0; i < n; i++) {
    const hit = at(rnd(), rnd(), i);
    if (!hit) continue;
    const d = (o.dir ? o.dir(hit) : hit.n).clone().normalize(), l = o.len * V * (o.vary ? 1 - o.vary + 2 * o.vary * rnd() : 1), r0 = o.r * V;
    const p0 = hit.p.clone().addScaledVector(hit.n, -r0 * 0.5);
    emit(part, tube([p0, p0.clone().addScaledVector(d, l * 0.5), p0.clone().addScaledVector(d, l)], (u) => r0 * (o.club ? (u > 0.75 ? 1.6 : 1) : 1 - (o.taper ?? 0.85) * u), o.seg ?? 2, o.rad ?? 4, { cap0: 'flat', cap1: o.club ? { type: 'round', len: 1, n: 2 } : 'point' }),
      (u, a, P) => B.paint({ part: o.name, u, P, i }), typeof o.skin === 'function' ? o.skin(hit, i) : o.skin);
  }
}

/* ════════════════════════════════════════════════════════════════════════════
 *  OCTOPUS PLAN: the octopus sits on the bottom, its mantle raised behind the head, eight sucker-lined arms spread
 *  around and curled at the tips, a web between their roots. The cuttlefish: a flattened mantle fringed all round by
 *  a rippling fin, a broad head with W-shaped pupils, eight arms held in a cone and two tentacles kept tucked away.
 * ════════════════════════════════════════════════════════════════════════════ */
function octopusBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  if (T.cuttle) return cuttleBuild(B, S, p, L);
  const y0 = T.armR * V, hr = T.head.r * V, hc = V3(0, y0 + T.head.y * V, T.head.z * V);
  rig.add('Root', null, V3(0, y0, 0));
  rig.add('Head', 'Root', hc.clone(), hc.clone().add(V3(0, 0, hr)));
  // head: a rounded mass over the arm crown, wrinkled and warty
  const head = ellipsoid(hc, hr, hr * 0.85, hr * 0.95, [0, 0, 1], [0, 1, 0], Math.round(10 * det), 2 * Math.round(8 * det + 3), (u, a) => 0.06 * (fbm(u * 9, Math.cos(a) * 3, Math.sin(a) * 3, 5, 2) - 0.5));
  emit(B.part('body'), head, (u, a, P) => B.paint({ part: 'head', u, a, P }), rig.W('Head'));
  // mantle: the big sac behind and above the head, lying back (its girth in head radii)
  rig.add('Mantle', 'Head', hc.clone().add(V3(0, hr * 0.4, -hr * 0.5)), V3(0, y0 + T.mantle.rise * V, -T.mantle.back * V));
  const mp = [hc.clone().add(V3(0, hr * 0.3, -hr * 0.2)), V3(0, y0 + T.mantle.rise * V * 0.75, -T.mantle.back * V * 0.45), V3(0, y0 + T.mantle.rise * V, -T.mantle.back * V)];
  const mprof = prof([[0, 0.9], [0.25, 1.25], [0.6, 1.45], [0.88, 1.15], [1, 0.5]]);
  const mg = loft({ pts: mp, seg: Math.round(16 * det), rad: 2 * Math.round(9 * det + 3), w: (u) => mprof(u) * hr * T.mantle.w, ht: (u) => mprof(u) * hr, hb: (u) => mprof(u) * hr * 0.95, up: [0, 1, 0], cap0: 'open', cap1: { type: 'round', len: 0.9, n: 3 }, bend: 0.6,
    bump: (u, a) => 0.08 * (fbm(u * 8, Math.cos(a) * 3, Math.sin(a) * 3, 9, 3) - 0.5) });
  emit(B.part('body'), mg, (u, a, P) => B.paint({ part: 'mantle', u, a, P }), (u) => rig.W2('Head', 'Mantle', sstep(0.1, 0.4, u)));
  // eyes on raised turrets either side of the head, the slit pupil level
  for (const [sd] of SIDES) {
    const c = hc.clone().add(V3(sd * hr * 0.78, hr * 0.55, hr * 0.35)), r = T.eye * V;
    emit(B.part('body'), ellipsoid(c, r * 1.5, r * 1.4, r * 1.5, [0, 0, 1], [0, 1, 0], 6, 10), (u, a, P) => B.paint({ part: 'head', u, a, P }), rig.W('Head'));
    eyeBall(B, c.clone().add(V3(sd * r * 0.9, r * 0.2, 0)), r, V3(sd, 0.3, 0.25).normalize(), rig.W('Head'), { pupil: 'slit' });
  }
  // the siphon (funnel) on the right side of the head
  emit(B.part('body'), tube([hc.clone().add(V3(-hr * 0.75, -hr * 0.25, -hr * 0.1)), hc.clone().add(V3(-hr * 1.15, -hr * 0.35, hr * 0.25))], (u) => hr * 0.22 * (1 - 0.3 * u), 4, 8, { cap1: 'open' }), (u, a, P) => B.paint({ part: 'head', u, a, P }), rig.W('Head'));
  // arms: spread over the bottom from the crown, curling at the tips
  const arms = [], n = 8, rnd = rngOf(7);
  for (let i = 0; i < n; i++) {
    const th = ((i + 0.5) / n) * TAU, dir = V3(Math.sin(th), 0, Math.cos(th));
    const len = T.armLen * V * (0.85 + 0.3 * rnd()), curl = (rnd() > 0.5 ? 1 : -1) * (0.8 + 0.8 * rnd());
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10, bend = curl * sstep(0.45, 1, t) * 1.6;
      const d = dir.clone().applyAxisAngle(V3(0, 1, 0), bend * t * 0.8 + 0.15 * Math.sin(t * 5 + i));
      const prev = pts.length ? pts[pts.length - 1] : V3(0, y0 * 1.05, 0).addScaledVector(dir, hr * 0.55);
      pts.push(k ? prev.clone().addScaledVector(d, len / 10).setY(Math.max(T.armR * V * (1 - 0.92 * t) * 0.9, prev.y - 0.15 * V * (k === 1 ? 1 : 0.2))) : prev);
    }
    const lm = limb(B, 'Arm' + (i + 1) + '_', 'Root', pts, (u) => T.armR * V * (1 - 0.92 * u) * (1 + 0.15 * sstep(0.05, 0, u)), { bones: 5, seg: 2.2 * T.suckers, rad: 5, flat: 0.8, part: 'arms', group: 'arms',
      zone: (u, a, P) => B.paint({ part: 'arm', u, a, P }),
      // two rows of suckers along the underside
      bump: (u, a) => (Math.sin(a) < -0.45 ? 0.16 * Math.max(0, Math.cos(u * T.suckers * TAU)) ** 2 * (1 - u * 0.6) : 0) });
    arms.push(lm.names);
  }
  // the web between neighbouring arms' roots
  L.arms = arms;
  for (let i = 0; i < n; i++) {
    const a0 = ((i + 0.5) / n) * TAU, a1 = ((i + 1.5) / n) * TAU;
    sheet(B.part('arms'), { nu: 4, nv: 3, f: (u, v) => { const th = lerp(a0, a1, u), r = hr * 0.5 + v * T.web * V; return V3(Math.sin(th) * r, y0 * (1.2 - 0.5 * v) - Math.sin(PI * u) * 0.03 * V * v, Math.cos(th) * r); }, th: 0.012 * V, zone: (u, v, face, P) => B.paint({ part: 'web', u, v, P }), skin: (u, v) => mixW(rig.W(arms[i][0]), rig.W(arms[(i + 1) % n][0]), u) });
  }
}

function cuttleBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, y0 = T.y0 * V;
  // mantle: a flattened shield from behind the head back to the rounded tail end
  const keys = T.mantle;
  const pts = keys.map(k => V3(0, y0 + (k[4] ?? 0) * V, (0.5 - k[0]) * V)), curve = makePath(pts), ku = knotUs(curve, pts.length);
  const sOf = prof(keys.map((k, i) => [ku[i], k[0]]));
  rig.add('Root', null, V3(0, y0, 0.1 * V));
  rig.add('Mantle', 'Root', V3(0, y0, 0.1 * V), V3(0, y0, -0.5 * V));
  rig.add('Head', 'Root', V3(0, y0, 0.45 * V), V3(0, y0, 0.65 * V));
  const g = loft({ curve, seg: Math.round(20 * det), rad: 2 * Math.round(11 * det + 3), w: prof(keys.map((k, i) => [ku[i], k[1] * V])), ht: prof(keys.map((k, i) => [ku[i], k[2] * V])), hb: prof(keys.map((k, i) => [ku[i], k[3] * V])), nt: 2.1, nb: 2.4, up: [0, 1, 0],
    cap0: { type: 'round', len: 0.5, n: 3 }, cap1: { type: 'round', len: 0.9, n: 3 }, bend: 0.4 });
  emit(B.part('body'), g, (u, a, P) => B.paint({ part: sOf(u) < 0.28 ? 'head' : 'mantle', s: sOf(u), a, P }), (u) => rig.W2('Head', 'Mantle', sstep(0.25, 0.34, sOf(u))));
  // the fin: a narrow frill along each side of the mantle, on a chain of bones down its length that sends the ripple back
  const W = prof(keys.map(k => [k[0], k[1]])), fs0 = T.fin.from, fs1 = 1.0;
  for (const [sd, X] of SIDES) {
    const n = 6, names = [];
    for (let i = 0; i < n; i++) { const s = lerp(fs0, fs1, (i + 0.5) / n), b = V3(sd * W(s) * V * 0.95, y0, (0.5 - s) * V); rig.add('Fin' + X + (i + 1), 'Mantle', b, b.clone().add(V3(sd * T.fin.w * V, 0, 0))); names.push('Fin' + X + (i + 1)); }
    sheet(B.part('fins', { film: true, group: 'fins' }), {
      nu: Math.round(30 * det), nv: 3,
      f: (u, v) => { const s = lerp(fs0, fs1, u), w = W(s) * V * 0.92, ww = T.fin.w * V * Math.sin(PI * clamp(u * 1.08 + 0.02, 0, 1)) ** 0.6; return V3(sd * (w + v * ww), y0 - 0.005 * V, (0.5 - s) * V); },
      th: 0.006 * V, zone: (u, v, face, P) => B.paint({ part: 'fin', u, v, P }),
      skin: (u, v) => { const k = clamp(u * n - 0.5, 0, n - 1), i = Math.floor(k), f = k - i; const w = mixW(rig.W(names[i]), rig.W(names[Math.min(n - 1, i + 1)]), f); return mixW(rig.W('Mantle'), w, sstep(0, 0.4, v)); },
    });
    L['fin' + X] = names;
  }
  // eyes: big, high on the sides of the head, the pupil a W
  for (const [sd] of SIDES) eyeBall(B, V3(sd * 0.14 * V, y0 + 0.06 * V, 0.36 * V), T.eye * V, V3(sd, 0.4, 0.15).normalize(), rig.W('Head'), { pupil: 'w' });
  // eight arms in a cone in front of the head, the dorsal pair a little raised; the two long tentacles lie hidden
  // between the ventral arms until they shoot out to seize prey (each on four bones, so the strike can stretch it)
  const arms = [], z0 = 0.52 * V, AL = T.armLen * V;
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU, b0 = V3(Math.cos(a) * 0.06 * V, y0 + Math.sin(a) * 0.05 * V, z0), up = i === 1 || i === 2 ? 0.1 : 0;
    const pts = [b0, b0.clone().add(V3(-Math.cos(a) * 0.006 * V, (-Math.sin(a) * 0.005 + up * 0.5) * V, AL * 0.5)), b0.clone().add(V3(-Math.cos(a) * 0.042 * V, (-Math.sin(a) * 0.036 + up) * V, AL))];
    arms.push(limb(B, 'Arm' + (i + 1) + '_', 'Head', pts, (u) => 0.04 * V * (1 - 0.85 * u), { bones: 2, seg: 10, rad: 4, part: 'arms', group: 'arms', zone: (u, aa, P) => B.paint({ part: 'arm', u, a: aa, P }) }).names);
  }
  const tents = [];
  for (const [sd, X] of SIDES) {
    const b0 = V3(sd * 0.022 * V, y0 - 0.035 * V, z0);
    const tl = limb(B, 'Tentacle' + X, 'Head', [b0, b0.clone().add(V3(sd * 0.008 * V, -0.012 * V, AL * 0.5)), b0.clone().add(V3(sd * 0.004 * V, -0.01 * V, AL * 0.92))], (u) => 0.012 * V * (1 + 0.6 * sstep(0.7, 0.85, u)), { bones: 4, seg: 16, rad: 4, part: 'arms', group: 'arms', zone: (u, aa, P) => B.paint({ part: 'tentacle', u, a: aa, P }) });
    tents.push(tl.names);
  }
  L.arms = arms; L.tentacles = tents;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  NAUTILUS PLAN: a coiled, chambered shell whose last whorl wraps the earlier ones (each turn three times as wide),
 *  white with brown flame stripes; the leathery hood over the opening, dozens of tentacles, pinhole eyes
 * ════════════════════════════════════════════════════════════════════════════ */
function nautilusBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  const c = V3(0, 0, 0), W3 = Math.log(T.grow) / TAU, turns = T.turns;
  rig.add('Root', null, c.clone());
  rig.add('Shell', 'Root', c.clone());
  // the spiral of the whorl's centre line, angle φ in the shell's plane (YZ): the aperture lies below the coil's centre
  // and a little forward, opening forward, the hood against the previous whorl above it
  const R0 = T.r * V, n = Math.round(160 * det), pts = [], rad = [];
  for (let i = 0; i <= n; i++) {
    const th = (i / n - 1) * turns * TAU, r = R0 * Math.exp(W3 * th), phi = th - PI / 2 + 0.25;
    pts.push(c.clone().add(V3(0, Math.sin(phi) * r, Math.cos(phi) * r)));
    rad.push(r);
  }
  const curve = makePath(pts), RR = prof(rad.map((r, i) => [i / n, r]));
  // the whorl's section reaches in to the coil's axis, so each whorl wraps the one before and hides it (an involute
  // shell, only a dimple left at the umbilicus): only the last whorl and a little more are built. Its width is three
  // quarters of its height.
  const g = loft({ curve, seg: Math.round(110 * det), rad: 2 * Math.round(11 * det + 3), w: (u) => RR(u) * 0.98, ht: (u) => RR(u) * 0.76, hb: (u) => RR(u) * 0.76, up: [1, 0, 0], nt: 2.3, cap0: { type: 'round', len: 0.5, n: 2 }, cap1: 'open', bend: 0.3, antifold: false });
  emit(B.part('shell', { group: 'shell', gloss: 0.45 }), g, (u, a, P) => B.paint({ part: 'shell', u, a, P, th: (u - 1) * turns * TAU }), rig.W('Shell'));
  // the soft parts fill the opening between the previous whorl and the outer lip (rd: outward from the coil's axis,
  // tg: forward out of the opening, X across)
  const ap = curve.getPointAt(1), tg = curve.getTangentAt(1), rd = ap.clone().sub(c).normalize(), ar = RR(1), X = V3(1, 0, 0);
  const at = (r, x, f) => ap.clone().addScaledVector(rd, r * ar).addScaledVector(X, x * ar).addScaledVector(tg, f * ar);
  rig.add('Body', 'Root', at(0.3, 0, 0), at(0.3, 0, 0.8));
  emit(B.part('body'), ellipsoid(at(0.32, 0, -0.1), ar * 0.7, ar * 0.62, ar * 0.45, tg, rd, 6, 12), (u, a, P) => B.paint({ part: 'flesh', u, a, P }), rig.W('Body'));
  // the hood: a thick leathery cap over the top of the opening, which closes it when the animal withdraws
  const hood = ellipsoid(at(-0.12, 0, 0.18), ar * 0.74, ar * 0.3, ar * 0.5, tg, rd, 7, 14, (u, a) => 0.07 * (fbm(u * 6, Math.cos(a) * 2, Math.sin(a) * 2, 3, 2) - 0.5));
  emit(B.part('body'), hood, (u, a, P) => B.paint({ part: 'hood', u, a, P }), rig.W('Body'));
  for (const [sd] of SIDES) eyeBall(B, at(0.18, sd * 0.66, 0.12), T.eye * V, X.clone().multiplyScalar(sd).addScaledVector(tg, 0.4).addScaledVector(rd, 0.1).normalize(), rig.W('Body'), { pupil: 'round' });
  // the tentacles, in groups round the mouth, reaching forward and down
  const groups = [];
  for (const [sd, Xn] of SIDES) for (let gI = 0; gI < 3; gI++) {
    const nm = 'Tentacles' + Xn + (gI + 1), base = at(0.25 + 0.22 * gI, sd * (0.12 + 0.2 * gI), 0.3);
    rig.add(nm, 'Body', base, base.clone().addScaledVector(tg, 0.2 * V));
    groups.push(nm);
    const rnd = rngOf(31 + gI * 7 + (sd > 0 ? 0 : 50));
    for (let k = 0; k < Math.round((T.cirri / 6) * Math.max(0.6, det)); k++) {
      const d = tg.clone().addScaledVector(X, sd * (0.15 + 0.45 * rnd())).addScaledVector(rd, 0.25 + 0.5 * rnd() * (0.4 + gI / 2)).normalize(), ln = (0.18 + 0.14 * rnd()) * V;
      const b = base.clone().addScaledVector(X, (rnd() - 0.5) * 0.15 * ar).addScaledVector(rd, (rnd() - 0.5) * 0.15 * ar);
      emit(B.part('arms', { group: 'arms' }), tube([b, b.clone().addScaledVector(d, ln * 0.55).addScaledVector(rd, 0.02 * V), b.clone().addScaledVector(d, ln).addScaledVector(rd, 0.05 * V * rnd())], (u) => 0.008 * V * (1 - 0.7 * u), 6, 4, { cap1: 'round' }), 'tentacle', (u) => mixW(rig.W('Body'), rig.W(nm), sstep(0, 0.4, u)));
    }
  }
  L.tentacleGroups = groups;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  SLUG PLAN: a muscular foot and body on a chain of bones. The blue dragon floats upside down at the surface, its
 *  blue foot uppermost, finger-like cerata fanned out in clusters; the sea hare is a bulky slug with ear-like
 *  rhinophores and two broad flaps (parapodia) folded up over its back.
 * ════════════════════════════════════════════════════════════════════════════ */
function slugBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, keys = T.body;
  const sb = softBody(B, S, keys, { bones: 4, nt: T.nt ?? 2, nb: T.nb ?? 3, seg: 26, bump: T.bumpy ? (s, a) => 0.05 * (fbm(s * 14, Math.cos(a) * 3, Math.sin(a) * 3, 3, 3) - 0.5) : null });
  const ch = sb.names, surf = sb.surf, ctr = (s) => sb.curve.getPointAt(sb.uOf(s)), boneAt = (s) => ch[Math.min(ch.length - 1, Math.floor(s * ch.length))];
  const Wf = prof(keys.map(k => [k[0], k[1] * V])), Ht = prof(keys.map(k => [k[0], k[2] * V]));
  // head appendages: rhinophores (and the sea hare's flat oral tentacles)
  for (const [sd, X] of SIDES) {
    if (T.rhino) {
      const R = T.rhino, b = surf(R.s, sd > 0 ? PI / 2 + 0.6 : PI / 2 - 0.6).p, d = V3(sd * R.out, 1, R.fwd).normalize();
      rig.add('Rhino' + X, ch[0], b, b.clone().addScaledVector(d, R.len * V));
      // (rolled like an ear: a tube with a slit down its front)
      emit(B.part('body'), tube([b, b.clone().addScaledVector(d, R.len * V * 0.55).add(V3(0, 0, -0.01 * V)), b.clone().addScaledVector(d, R.len * V)], (u) => R.r * V * (1 - 0.45 * u), 6, 7, { cap1: 'round' }), (u, a, P) => B.paint({ part: 'rhino', u, a, P }), rig.W('Rhino' + X));
    }
    if (T.oral) {
      const O = T.oral, b = surf(0.03, sd > 0 ? PI - 0.3 : 0.3).p;
      sheet(B.part('body'), { nu: 4, nv: 3, f: (u, v) => b.clone().add(V3(sd * (0.02 + u * O.len) * V, -u * 0.03 * V + (v - 0.5) * O.w * V * (1 - 0.5 * u), (0.02 * u - v * 0.02) * V)), th: 0.012 * V, zone: (u, v, face, P) => B.paint({ part: 'oral', u, v, P }), skin: rig.W(ch[0]) });
    }
  }
  // the sea hare's parapodia: two broad wavy flaps rising from the flanks and folding over the back, on bones of their own
  if (T.parapodia) {
    const Pp = T.parapodia, mid = (Pp.from + Pp.to) / 2, cm = ctr(mid);
    for (const [sd, X] of SIDES) {
      const nm = 'Parapodium' + X;
      rig.add(nm, boneAt(mid), cm.clone().add(V3(sd * Wf(mid) * 0.8, Ht(mid) * 0.5, 0)), cm.clone().add(V3(sd * Wf(mid) * 0.4, Ht(mid) * 1.6, 0)));
      sheet(B.part('body'), {
        nu: Math.round(16 * det), nv: 4,
        f: (u, v) => { const s = lerp(Pp.from, Pp.to, u), c = ctr(s), rise = Math.sin(PI * u) ** 0.8, x = Wf(s) * 0.85, h = Ht(s), wave = Math.sin(u * 18) * 0.02 * V * v; return V3(sd * (x * (1 - v * 0.75) + wave), c.y + h * 0.4 + v * (Pp.h * V * rise + h * 0.7), c.z); },
        th: 0.02 * V, zone: (u, v, face, P) => B.paint({ part: 'parapodium', u, v, face, P }), skin: (u, v) => mixW(sb.W(lerp(Pp.from, Pp.to, u)), rig.W(nm), sstep(0, 0.5, v)),
      });
    }
  }
  // the blue dragon's cerata: clusters of finger-like processes fanned out sideways
  if (T.cerata) {
    const Ce = T.cerata;
    Ce.groups.forEach(([s, n, len], gi) => {
      for (const [sd, X] of SIDES) {
        const nm = 'Cerata' + X + (gi + 1), b = ctr(s).add(V3(sd * Wf(s) * 0.9, 0, 0)), par = boneAt(s);
        rig.add(nm, par, b, b.clone().add(V3(sd * len * V, 0, 0)));
        for (let k = 0; k < n; k++) {
          const a = lerp(-0.9, 0.9, n > 1 ? k / (n - 1) : 0.5), d = V3(sd * Math.cos(a), 0.15 * Math.sin(k * 2.1), Math.sin(a) * 0.9 - 0.15).normalize();
          const ln = len * V * (0.6 + 0.4 * Math.cos(a * 0.9));
          emit(B.part('body'), tube([b, b.clone().addScaledVector(d, ln * 0.5), b.clone().addScaledVector(d, ln).add(V3(0, 0.002 * V, 0))], (u) => Ce.r * V * (1 - 0.6 * u), 6, 5, { cap1: 'round' }), (u, aa, P) => B.paint({ part: 'ceras', u, P }), (u) => mixW(rig.W(par), rig.W(nm), sstep(0, 0.3, u)));
        }
      }
    });
  }
  L.chain = ch;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  BIVALVE PLAN: two valves hinged together. The giant clam sits hinge-down, its heavy valves thrown into great wavy
 *  folds and gaping upward, the gape filled by the fleshy mantle, mottled blue, green and gold. The lamp shell (a
 *  brachiopod, not a clam): two unequal ribbed valves standing on a fleshy stalk.
 * ════════════════════════════════════════════════════════════════════════════ */
function bivalveBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  if (T.brachiopod) return brachiopodBuild(B, S, p, L);
  const Lh = 0.5 * V, H = T.h * V, folds = T.folds, gape = T.gape;
  // the folds run out from the umbo and stand out more toward the rim, both valves' the same way, so the rims zigzag
  // in step (on a closed shell they interlock)
  const rib = (u, a) => Math.cos(a * folds * 2) * u ** 1.3 * T.rib * H;
  rig.add('Root', null, V3(0, 0, 0));
  for (const [sd, X] of SIDES) {
    rig.add('Valve' + X, 'Root', V3(sd * 0.02 * V, 0.02 * V, 0), V3(sd * 0.2 * V, H, 0));
    sheet(B.part('shell', { group: 'shell', gloss: 0.8 }), {
      nu: Math.round(16 * det), nv: Math.round(56 * det),
      // u from the umbo at the hinge (beneath) out to the rim, v from one end of the valve to the other: a fan, bowed
      // out most half way to the rim
      f: (u, v) => {
        const a = v * PI, rr = Math.sqrt(u);
        const x = sd * (0.02 * V + u * gape * H + Math.sin(PI * Math.min(1, u * 1.1)) * Math.sin(a) ** 0.7 * T.bowl * H) + rib(u, a);
        return V3(x, Math.sin(a) * H * rr + 0.02 * V, -Math.cos(a) * Lh * rr);
      },
      th: (u) => (0.035 - 0.02 * u) * V,
      zone: (u, v, face, P) => B.paint({ part: 'valve', u, v, face: face * sd, P }),
      skin: rig.W('Valve' + X),
    });
  }
  // the mantle: thick, fleshy and wavy, filling the gape from rim to rim and bulging up over them
  rig.add('Mantle', 'Root', V3(0, H * 0.6, 0), V3(0, H * 1.1, 0));
  sheet(B.part('body'), {
    nu: Math.round(56 * det), nv: Math.round(10 * det),
    f: (u, v) => { const a = u * PI, w = 2 * v - 1; return V3(w * gape * H * 1.04 + rib(1, a), Math.sin(a) * H * 0.98 + 0.02 * V + (1 - w * w) * T.bulge * H - 0.03 * H * w * w, -Math.cos(a) * Lh * 0.97); },
    th: 0.02 * V, zone: (u, v, face, P) => B.paint({ part: 'mantle', u, v, P }), skin: (u, v) => mixW(rig.W('Root'), rig.W('Mantle'), Math.sin(PI * v) * Math.sin(PI * u)),
  });
  // the exhalant siphon: a low spout in the middle of the mantle
  const sp = V3(0, H * (1 + T.bulge) - 0.01 * V, -0.08 * V);
  emit(B.part('body'), tube([sp.clone().add(V3(0, -0.04 * V, 0)), sp.clone().add(V3(0, 0.02 * V, 0))], (u) => 0.03 * V * (1 - 0.25 * u), 3, 10, { cap1: 'open' }), (u, a, P) => B.paint({ part: 'siphon', u, P }), rig.W('Mantle'));
}

function brachiopodBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  const base = V3(0, 0, -0.3 * V), hinge = V3(0, 0.35 * V, -0.3 * V);
  rig.add('Root', null, base.clone());
  rig.add('Pedicle', 'Root', base.clone(), hinge.clone());
  rig.add('Shell', 'Pedicle', hinge.clone(), hinge.clone().add(V3(0, 0.5 * V, 0.6 * V)));
  rig.add('DorsalValve', 'Shell', hinge.clone(), hinge.clone().add(V3(0, 0.3 * V, 0.6 * V)));
  emit(B.part('body'), tube([base, base.clone().add(V3(0, 0.15 * V, 0.02 * V)), hinge.clone()], (u) => 0.07 * V * (1 + 0.3 * sstep(0.8, 1, u)), 6, 8), 'flesh', (u) => mixW(rig.W('Root'), rig.W('Pedicle'), u));
  // the valves: the ventral one larger, its beak curled over the hinge; radial ribs; a wavy front edge
  const valve = (sdy, nm, big) => sheet(B.part('shell', { group: 'shell', gloss: 0.7 }), {
    nu: Math.round(14 * det), nv: Math.round(40 * det),
    f: (u, v) => {
      const a = (v - 0.5) * PI * 1.1, r = (big ? 0.62 : 0.56) * V * Math.sqrt(u), rib = 0.012 * V * Math.cos(v * T.ribs * TAU) * u;
      const wave = Math.sin(a * 2) * 0.05 * V * u * u;
      return hinge.clone().add(V3(Math.sin(a) * r * 0.95, sdy * (0.02 * V + Math.sin(PI * Math.sqrt(u)) * (big ? 0.22 : 0.16) * V * Math.cos(a * 0.8) + rib) + (big ? -0.03 * V * u : 0.03 * V * u), Math.cos(a) * r + wave));
    },
    th: 0.012 * V, zone: (u, v, face, P) => B.paint({ part: 'valve', u, v, P }), skin: rig.W(nm),
  });
  valve(-1, 'Shell', true); valve(1, 'DorsalValve', false);
  // a glimpse of the lophophore's tentacles in the gape
  for (let k = 0; k < 12; k++) { const a = (k / 11 - 0.5) * 2, b = hinge.clone().add(V3(a * 0.2 * V, 0, 0.35 * V)); emit(B.part('body'), tube([b, b.clone().add(V3(a * 0.05 * V, 0.02 * V, 0.12 * V))], (u) => 0.01 * V * (1 - 0.5 * u), 2, 4, { cap1: 'round' }), 'tentacle', rig.W('Shell')); }
}

/* ════════════════════════════════════════════════════════════════════════════
 *  MEDUSA PLAN: translucent drifters. The moon jelly's saucer bell with its four horseshoe gonads, frilled oral arms and
 *  a fringe of fine tentacles, the rim on bones that pulse; the man o' war's gas float and crest over its polyps and
 *  trailing fishing tentacles; the sea walnut's egg-shaped body with two big lobes and eight glittering comb rows.
 * ════════════════════════════════════════════════════════════════════════════ */
function medusaBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  if (T.float) return manowarBuild(B, S, p, L);
  if (T.ctenophore) return ctenoBuild(B, S, p, L);
  const R = 0.5 * V, H = T.bellH * V, top = T.lift * V + H, c = V3(0, top - H, 0);
  rig.add('Root', null, V3(0, top - H * 0.4, 0));
  const nRim = 8, rims = [];
  for (let i = 0; i < nRim; i++) { const a = (i / nRim) * TAU, b = V3(Math.cos(a) * R * 0.55, top - H * 0.55, Math.sin(a) * R * 0.55); rig.add('Rim' + (i + 1), 'Root', b, V3(Math.cos(a) * R, top - H, Math.sin(a) * R)); rims.push('Rim' + (i + 1)); }
  const rimW = (a, k) => { const f = ((a / TAU) * nRim + nRim) % nRim, i = Math.floor(f), t = f - i; return mixW(rig.W('Root'), mixW(rig.W(rims[i]), rig.W(rims[(i + 1) % nRim]), t), k); };
  // the bell: a flattened dome, thick jelly in the middle thinning to the rim
  const prof0 = (v) => [R * Math.sin((PI / 2) * v) * (1 + 0.04 * Math.sin(v * PI)), H * (Math.cos((PI / 2) * v) ** 1.6) - H];
  revolve(B, B.part('bell', { film: true, group: 'bell' }), V3(0, top, 0), prof0, { name: 'bell', nu: 12, nv: 48, th: (v) => T.thick * V * (1 - 0.85 * v) + 0.002 * V, skin: (v, w) => rimW(w * TAU, sstep(0.35, 0.95, v)), radial: (v, a) => 1 - 0.035 * Math.max(0, Math.cos(a * 8)) ** 30 * v });
  // the four gonads: rings seen through the bell, here drawn as horseshoes just under its top
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * TAU + PI / 4, cc = V3(Math.cos(a0) * R * 0.28, top - H * 0.32, Math.sin(a0) * R * 0.28);
    const pts = []; for (let k = 0; k <= 10; k++) { const t = (k / 10) * PI * 1.5 + a0 + PI * 0.25; pts.push(cc.clone().add(V3(Math.cos(t) * R * 0.12, 0, Math.sin(t) * R * 0.12))); }
    emit(B.part('bell'), tube(pts, 0.018 * V, 10, 5), 'gonad', rig.W('Root'));
  }
  // oral arms: four frilled ribbons hanging from the centre
  const oral = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU, d = V3(Math.cos(a), 0, Math.sin(a)), b = V3(0, top - H * 0.75, 0).addScaledVector(d, 0.02 * V);
    const pts = [b, b.clone().addScaledVector(d, 0.05 * V).add(V3(0, -T.oral * V * 0.35, 0)), b.clone().addScaledVector(d, 0.04 * V).add(V3(0, -T.oral * V * 0.7, 0)), b.clone().addScaledVector(d, 0.07 * V).add(V3(0, -T.oral * V, 0))];
    oral.push(limb(B, 'Oral' + (i + 1) + '_', 'Root', pts, (u) => 0.035 * V * (1 - 0.6 * u), { bones: 3, seg: 22, rad: 6, flat: 0.35, part: 'bell', film: true, group: 'bell', up: [Math.cos(a + PI / 2), 0, Math.sin(a + PI / 2)],
      bump: (u, aa) => 0.35 * Math.max(0, Math.cos(aa)) ** 4 * Math.sin(u * 60) + 0.35 * Math.max(0, -Math.cos(aa)) ** 4 * Math.sin(u * 60 + 1), zone: (u, aa, P) => B.paint({ part: 'oral', u, a: aa, P }) }).names);
  }
  // marginal tentacles: a fringe of fine threads round the rim
  const nT = Math.round(T.fringe * det);
  for (let i = 0; i < nT; i++) {
    const a = (i / nT) * TAU, b = V3(Math.cos(a) * R * 0.98, top - H - 0.004 * V, Math.sin(a) * R * 0.98), ln = T.tent * V * (0.7 + 0.3 * Math.sin(i * 1.7));
    emit(B.part('bell'), tube([b, b.clone().add(V3(Math.cos(a) * 0.02 * V, -ln * 0.5, Math.sin(a) * 0.02 * V)), b.clone().add(V3(Math.cos(a) * 0.01 * V, -ln, Math.sin(a) * 0.01 * V))], (u) => 0.0035 * V * (1 - 0.6 * u), 4, 3), 'tentacle', rimW(a, 1));
  }
  L.rims = rims; L.oral = oral;
}

function manowarBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, y0 = T.float.y * V;
  rig.add('Root', null, V3(0, y0, 0));
  rig.add('Float', 'Root', V3(0, y0, 0), V3(0, y0 + 0.2 * V, 0));
  // the gas float: a long, lopsided, translucent balloon, blunt behind and tapering to a point that turns up in front,
  // blue below shading to violet at the crest
  const fp = makePath([V3(0, y0 + 0.1 * V, -0.5 * V), V3(0, y0 + 0.09 * V, -0.1 * V), V3(0, y0 + 0.12 * V, 0.28 * V), V3(0, y0 + 0.22 * V, 0.5 * V)]);
  const fw = prof([[0, 0.07], [0.12, 0.15], [0.45, 0.17], [0.8, 0.12], [1, 0.03]]);
  const fl = loft({ curve: fp, seg: Math.round(24 * det), rad: 2 * Math.round(10 * det + 3), w: (u) => fw(u) * V, ht: (u) => fw(u) * V * 1.05, hb: (u) => fw(u) * V * 0.85, up: [0, 1, 0], cap0: { type: 'round', len: 0.9, n: 3 }, cap1: { type: 'round', len: 0.6, n: 2 }, bend: 0.5 });
  emit(B.part('float', { film: true, group: 'float' }), fl, (u, a, P) => B.paint({ part: 'float', u, a, P }), rig.W('Float'));
  // the crest along its top, ruffled into folds, which the wind catches like a sail
  rig.add('Sail', 'Float', V3(0, y0 + 0.25 * V, 0), V3(0, y0 + 0.45 * V, 0));
  sheet(B.part('float'), {
    nu: Math.round(32 * det), nv: 4,
    f: (u, v) => { const z = lerp(-0.4, 0.36, u) * V, top = fp.getPointAt(lerp(0.1, 0.86, u)), h = Math.sin(PI * u) ** 0.6 * 0.17 * V; return V3(Math.sin(u * 30) * 0.018 * V * v, top.y + fw(lerp(0.1, 0.86, u)) * V * 0.9 + v * h, z); },
    th: 0.005 * V, zone: (u, v, face, P) => B.paint({ part: 'sail', u, v, P }), skin: (u, v) => mixW(rig.W('Float'), rig.W('Sail'), v),
  });
  // polyps hanging beneath, then the long beaded fishing tentacles trailing down and back
  const rnd = rngOf(13);
  for (let k = 0; k < Math.round(40 * det); k++) {
    const b = V3((rnd() - 0.5) * 0.25 * V, y0 + 0.02 * V, (rnd() - 0.6) * 0.6 * V), ln = (0.08 + 0.2 * rnd()) * V;
    emit(B.part('body'), tube([b, b.clone().add(V3((rnd() - 0.5) * 0.06 * V, -ln * 0.6, (rnd() - 0.5) * 0.06 * V)), b.clone().add(V3((rnd() - 0.5) * 0.1 * V, -ln, (rnd() - 0.5) * 0.08 * V))], (u) => 0.018 * V * (1 - 0.5 * u), 5, 5), (u, a, P) => B.paint({ part: 'polyp', u, P }), rig.W('Float'));
  }
  const tents = [];
  for (let k = 0; k < T.tentacles; k++) {
    const b = V3((rnd() - 0.5) * 0.18 * V, y0, (rnd() - 0.2) * 0.4 * V), ln = T.tentLen * V * (0.6 + 0.4 * rnd()), ph = rnd() * 6;
    const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(b.clone().add(V3(Math.sin(u * 4 + ph) * 0.06 * V * u, -u * ln * 0.8, -u * u * ln * 0.5 + Math.cos(u * 3 + ph) * 0.05 * V * u))); }
    tents.push(limb(B, 'Tentacle' + (k + 1) + '_', 'Float', pts, (u) => 0.01 * V * (1 - 0.4 * u), { bones: 4, seg: 40, rad: 3, part: 'body', bump: (u) => 0.5 * Math.max(0, Math.sin(u * 80)) ** 6, zone: (u, a, P) => B.paint({ part: 'tentacle', u, P }) }).names);
  }
  L.tentacles = tents;
}

function ctenoBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, y0 = T.lift * V, cy = y0 + 0.55 * V, bw = 0.24 * V, bh = 0.42 * V;
  // an upright egg of jelly, the mouth at the bottom between its two lobes, the aboral pole (the balance organ) on top
  rig.add('Root', null, V3(0, cy, 0));
  // (flattened side to side, the lobes on its broad faces)
  const body = ellipsoid(V3(0, cy, 0), bw * 0.85, bw, bh, [0, 1, 0], [0, 0, 1], Math.round(14 * det), 2 * Math.round(10 * det + 3));
  emit(B.part('body', { film: true, group: 'body' }), body, (u, a, P) => B.paint({ part: 'body', u, a, P }), rig.W('Root'));
  const R = (y) => Math.sqrt(Math.max(0, 1 - ((y - cy) / bh) ** 2));
  // eight comb rows from the top pole down the body, rows of beating plates that split the light into colours (four
  // reach down onto the lobes)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU, pts = [], end = i % 4 === 1 || i % 4 === 2 ? 0.62 : 0.48;
    for (let k = 0; k <= 12; k++) { const t = 0.06 + (k / 12) * end, ph = t * PI; pts.push(V3(Math.cos(a) * Math.sin(ph) * bw * 0.86, cy + Math.cos(ph) * bh * 1.005, Math.sin(a) * Math.sin(ph) * bw * 1.01)); }
    emit(B.part('body'), tube(pts, 0.007 * V, Math.round(30 * det), 4, { cap0: 'round', cap1: 'round' }), (u, aa, P) => B.paint({ part: 'comb', u, i, P }), rig.W('Root'));
  }
  // the two oral lobes: broad, clear flaps cupped round the lower half of the body either side, on bones that open them
  for (const [sd, X] of SIDES) {
    rig.add('Lobe' + X, 'Root', V3(sd * 0.04 * V, cy - bh * 0.85, 0), V3(sd * 0.3 * V, cy - bh * 0.2, 0));
    sheet(B.part('body'), {
      nu: Math.round(12 * det), nv: Math.round(8 * det),
      f: (u, v) => { const ph = lerp(-0.24, 0.24, u) * PI, y = cy - bh * (0.92 - 0.55 * v), r = (bw * R(y) * 1.05 + 0.008 * V) * (0.6 + 0.4 * Math.sin(PI * Math.min(1, v * 1.4) / 2)); return V3(sd * Math.cos(ph) * r, y, Math.sin(ph) * r * 0.9); },
      th: 0.012 * V, zone: (u, v, face, P) => B.paint({ part: 'lobe', u, v, P }), skin: (u, v) => mixW(rig.W('Root'), rig.W('Lobe' + X), sstep(0.1, 0.7, v)),
    });
  }
  L.lobes = ['LobeL', 'LobeR'];
}

/* ════════════════════════════════════════════════════════════════════════════
 *  POLYP PLAN: an anemone — a muscular column on its pedal disc, the oral disc on top with the mouth in its middle,
 *  and rings of tentacles round it (the bubble-tip anemone's swollen near their tips, the magnificent anemone's short
 *  fingers over a wide, wavy disc). The tentacles ride two rings of bones in sectors round the disc, so they sway
 *  with the water, curl in to the mouth to feed and draw in as the column shuts. The pulsing soft coral (Xenia):
 *  fleshy stalks, each crowned with polyps whose eight feathery tentacles open and close like hands.
 * ════════════════════════════════════════════════════════════════════════════ */
const NSECT = 8;
/** Weights for a tentacle at angle th round a crown, along it (u): its root on `root`, then the sector bones. */
function sectorW(rig, th, u, root = 'Disc') {
  const f = (((th / TAU) * NSECT) % NSECT + NSECT) % NSECT, i = Math.floor(f) % NSECT, t = f - Math.floor(f), j = (i + 1) % NSECT;
  const A = mixW(rig.W('TentA' + (i + 1)), rig.W('TentA' + (j + 1)), t), Bw = mixW(rig.W('TentB' + (i + 1)), rig.W('TentB' + (j + 1)), t);
  return mixW(mixW(rig.W(root), A, sstep(0, 0.3, u)), Bw, sstep(0.4, 0.95, u));
}
/** The two rings of sector bones over a crown of radius r centred at c, the tentacles `len` long. */
function sectorBones(rig, parent, c, r, len) {
  for (let k = 0; k < NSECT; k++) {
    const a = (k / NSECT) * TAU, d = V3(Math.cos(a), 0, Math.sin(a));
    rig.add('TentA' + (k + 1), parent, c.clone().addScaledVector(d, r * 0.55).add(V3(0, 0.05 * len, 0)));
    rig.add('TentB' + (k + 1), 'TentA' + (k + 1), c.clone().addScaledVector(d, r * 0.7 + 0.2 * len).add(V3(0, 0.5 * len, 0)));
  }
}

function polypBuild(B, S, p, L) {
  const T = S.T, V = S.V;
  if (T.xenia) return xeniaBuild(B, S, p, L);
  const rig = B.rig, det = B.det, R = T.disc * V, H = T.col * V, cR = T.colR * V, fR = T.foot * V, Tn = T.tent;
  rig.add('Root', null, V3(0, 0, 0));
  rig.add('Disc', 'Root', V3(0, H, 0), V3(0, H + 0.1 * V, 0));
  sectorBones(rig, 'Disc', V3(0, H, 0), R, Tn.len * V);
  // the oral disc: its height at radius rho and angle a (the magnificent anemone's margin waves up and down), the
  // mouth on a low cone in the middle
  const topY = (rho, a) => H * (1.03 + 0.05 * sstep(R, 0.2 * R, rho)) + (T.wavy ?? 0) * V * sstep(0.45 * R, R, rho) * Math.sin(a * 5 + 0.8 * Math.sin(a * 3))
    + 0.03 * V * sstep(0.14 * R, 0.04 * R, rho);
  const colR = prof([[0, fR], [0.1, cR * 1.04], [0.5, cR * 0.95], [0.85, cR], [1, (cR + R) / 2]]);
  // the body's profile: from the middle of the foot out and up the column, round the disc's margin and in to the mouth
  const shape = (v, a) => {
    if (v < 0.1) return [fR * v / 0.1, 0.003 * V];
    if (v < 0.6) { const t = (v - 0.1) / 0.5; return [colR(t), H * 0.96 * t + 0.003 * V]; }
    if (v < 0.68) { const q = ((v - 0.6) / 0.08) * PI / 2; return [lerp(colR(1), R, Math.sin(q)), lerp(H * 0.963, topY(R, a), 1 - Math.cos(q))]; }
    const rho = R * (1 - (v - 0.68) / 0.32);
    return [rho, topY(rho, a)];
  };
  revolve(B, B.part('body'), V3(0, 0, 0), shape, { name: 'column', nu: 30, nv: 56, th: 0.01 * V, skin: (v) => (v < 0.1 ? rig.W('Root') : rig.W2('Root', 'Disc', sstep(0.15, 0.62, v))) });
  const rnd = rngOf(S.seed * 7 + 3), n = Math.round(Tn.n * Math.max(0.5, det)), part = B.part('tentacles', { group: 'tentacles' });
  for (let i = 0; i < n; i++) {
    // spread over the disc in a sunflower pattern from the inner ring out to the margin, leaning out more the further
    // out they stand, the long ones drooping at their tips
    const f = Math.sqrt((i + 0.5) / n), rho = R * lerp(Tn.inner, 0.95, f), a = i * 2.39996 + (rnd() - 0.5) * 0.3, k = rho / R;
    const out = V3(Math.cos(a), 0, Math.sin(a)), base = V3(Math.cos(a) * rho, topY(rho, a) - 0.006 * V, Math.sin(a) * rho);
    const len = Tn.len * V * (0.8 + 0.4 * rnd()) * lerp(Tn.innerLen ?? 1, 1, k);
    const dir = out.clone().multiplyScalar(0.2 + 0.8 * k).add(V3(0, 1.2 - 0.6 * k, 0)).normalize();
    const droop = (Tn.droop ?? 0.3) * k, wob = V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(len * 0.15);
    const p1 = base.clone().addScaledVector(dir, len * 0.5).add(wob);
    const p2 = base.clone().addScaledVector(dir, len).addScaledVector(out, len * droop * 0.5).add(V3(0, -len * droop * 0.6, 0)).addScaledVector(wob, 1.6);
    const r0 = Tn.r * V * (0.85 + 0.3 * rnd());
    const rf = (u) => r0 * (Tn.bulb ? 0.8 - 0.1 * u : 1 - 0.2 * u) * (1 + (Tn.bulb ?? 0) * Math.exp(-(((u - 0.72) / 0.15) ** 2))) * (1 - (Tn.nipple ?? 0) * sstep(0.84, 1, u));
    const g = tube([base, p1, p2], rf, Math.max(3, Math.round(Tn.seg * det)), Tn.rad ?? 6, { cap0: 'flat', cap1: { type: 'round', len: 0.9, n: 2 } });
    emit(part, g, (u, aa, P) => B.paint({ part: 'tentacle', u, i, P }), (u) => sectorW(rig, a, u));
  }
  L.sectors = true;
}

function xeniaBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, X = T.xenia, rnd = rngOf(S.seed * 5 + 1);
  rig.add('Root', null, V3(0, 0, 0));
  // the mat the colony grows from
  revolve(B, B.part('body'), V3(0, 0, 0), (v) => [v * X.base * V, 0.004 * V + 0.04 * V * (1 - v * v)], { name: 'base', nu: 5, nv: 28, th: 0.01 * V, skin: rig.W('Root') });
  const body = B.part('body'), tpart = B.part('tentacles', { group: 'tentacles' }), fists = [], stalks = [], np = Math.max(4, Math.round(X.polyps * det));
  for (let s = 0; s < X.stalks; s++) {
    const a = (s / X.stalks) * TAU + rnd() * 0.7, d = V3(Math.cos(a), 0, Math.sin(a)), out = s ? 1 : 0;
    const b = d.clone().multiplyScalar(out * X.spread * V * (0.55 + 0.45 * rnd())), h = X.h * V * (0.7 + 0.45 * rnd()) * (s ? 1 : 1.15);
    const top = b.clone().addScaledVector(d, out * 0.25 * h).setY(h), mid = b.clone().addScaledVector(d, out * 0.08 * h).setY(h * 0.5);
    const st = 'Stalk' + (s + 1), cr = 'Crown' + (s + 1);
    rig.add(st, 'Root', b.clone(), mid);
    rig.add(cr, st, mid, top);
    stalks.push([st, cr]);
    const sr = X.stalkR * V * (0.85 + 0.3 * rnd());
    emit(body, tube([b.clone().setY(-0.01 * V), mid, top], (u) => sr * (1.15 - 0.3 * u), Math.round(8 * det), 10, { cap0: 'flat', cap1: 'flat' }), (u, aa, P) => B.paint({ part: 'stalk', u, P }), (u) => rig.W2(st, cr, sstep(0.3, 0.7, u)));
    // the capitulum: the stalk's rounded top, polyps over its upper side
    const capR = sr * 1.7, cap = top.clone().add(V3(0, capR * 0.25, 0));
    emit(body, ellipsoid(cap, capR, capR, capR * 0.6, [0, 1, 0], [0, 0, 1], 6, 14), (u, aa, P) => B.paint({ part: 'stalk', u: 1, P }), rig.W(cr));
    for (let k = 0; k < np; k++) {
      // spread over the crown's upper side (a Fibonacci spiral on a spherical cap)
      const zc = 1 - ((k + 0.5) / np) * (1 - Math.cos(1.3)), ph = k * 2.39996 + s * 1.3, rr = Math.sqrt(1 - zc * zc);
      const ax = V3(Math.cos(ph) * rr, zc, Math.sin(ph) * rr);
      const pb = cap.clone().add(V3(ax.x * capR * 0.9, ax.y * capR * 0.55, ax.z * capR * 0.9)), pt = pb.clone().addScaledVector(ax, X.polyp * V);
      emit(body, tube([pb, pt], X.polypR * V, 2, 6, { cap0: 'flat', cap1: 'flat' }), (u, aa, P) => B.paint({ part: 'polyp', u, P }), rig.W(cr));
      // its eight tentacles open out round the mouth; they close by drawing in toward the bone above it (the clips
      // scale it down, like a hand making a fist)
      const fist = 'Polyp' + (s + 1) + '_' + (k + 1), TL = X.tent * V;
      rig.add(fist, cr, pt.clone().addScaledVector(ax, TL * 0.45));
      fists.push(fist);
      const e1 = new THREE.Vector3().crossVectors(ax, Math.abs(ax.y) < 0.95 ? V3(0, 1, 0) : V3(1, 0, 0)).normalize(), e2 = new THREE.Vector3().crossVectors(ax, e1);
      for (let t = 0; t < 8; t++) {
        const ta = (t / 8) * TAU + k * 0.7, rd = e1.clone().multiplyScalar(Math.cos(ta)).addScaledVector(e2, Math.sin(ta));
        const q1 = pt.clone().addScaledVector(ax, TL * 0.3).addScaledVector(rd, TL * 0.32), q2 = pt.clone().addScaledVector(ax, TL * 0.42).addScaledVector(rd, TL * 0.8);
        const g = loft({ pts: [pt, q1, q2], seg: Math.max(2, Math.round(4 * det)), rad: 4, w: (u) => X.tentW * V * (1 - 0.55 * u), ht: (u) => X.tentW * V * 0.28 * (1 - 0.5 * u), up: ax, cap0: 'flat', cap1: 'point', bend: 0.3 });
        emit(tpart, g, (u, aa, P) => B.paint({ part: 'xtent', u, a: aa, P }), (u) => mixW(rig.W(cr), rig.W(fist), sstep(0.05, 0.8, u)));
      }
    }
  }
  L.fists = fists; L.stalks = stalks;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  CORAL PLAN: the stone skeleton a colony of polyps lays down. Staghorn: long cylindrical branches forking now and
 *  then, pale at their growing tips, studded with tubular corallites. Brain coral: a boulder-like dome over which
 *  ridges and valleys meander like the folds of a brain. Table coral: a short trunk under a wide, flat plate of fused
 *  branches, its top a lawn of short upright branchlets.
 * ════════════════════════════════════════════════════════════════════════════ */
function coralBuild(B, S, p, L) {
  B.rig.add('Root', null, V3(0, 0, 0));
  ({ branching: staghornBuild, brain: brainBuild, table: tableBuild })[S.T.form](B, S, p, L);
}
/** A direction turned by `ang` radians about a random axis square to it. */
function turned(d, ang, rnd) {
  let ax = new THREE.Vector3().crossVectors(d, V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5));
  if (ax.lengthSq() < 1e-8) ax = new THREE.Vector3().crossVectors(d, V3(1, 0, 0));
  return d.clone().applyAxisAngle(ax.normalize(), ang);
}
function staghornBuild(B, S, p, L) {
  const T = S.T, V = S.V, det = B.det, W = B.rig.W('Root'), rnd = rngOf(S.seed * 3 + 17), part = B.part('body');
  const seg = Math.max(3, Math.round(4 * det)), rad = Math.max(5, Math.round(7 * det));
  const rise = (d) => d.add(V3(0, T.rise, 0)).normalize();
  const grow = (p0, dir, len, r, depth) => {
    const p2 = p0.clone().addScaledVector(dir, len), p1 = p0.clone().addScaledVector(dir, len * 0.5).add(V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(len * 0.06));
    const tip = depth <= 0, r1 = r * 0.88;
    emit(part, tube([p0, p1, p2], (u) => lerp(r, r1, u) * (tip ? 1 - 0.3 * sstep(0.8, 1, u) : 1), seg, rad, { cap0: 'flat', cap1: { type: 'round', len: 1, n: 2 } }), (u, a, P) => B.paint({ part: 'branch', u, tip, P }), W);
    if (tip) return;
    // the leader grows on, bending a little and up; now and then a lateral branch leaves it at 40-80°
    grow(p2, rise(turned(dir, 0.12 + 0.12 * rnd(), rnd)), len * (0.8 + 0.25 * rnd()), r1, depth - 1);
    if (rnd() < T.fork) grow(p2, rise(turned(dir, 0.7 + 0.6 * rnd(), rnd)), len * (0.65 + 0.3 * rnd()), r1 * 0.9, depth - 1 - (rnd() < 0.4 ? 1 : 0));
  };
  for (let i = 0; i < T.trunks; i++) {
    const a = (i / T.trunks) * TAU + rnd() * 0.6, tilt = 0.35 + 0.35 * rnd(), d = V3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
    grow(V3(Math.cos(a) * 0.05 * V, -0.01 * V, Math.sin(a) * 0.05 * V), d, T.seg * V * (0.8 + 0.4 * rnd()), T.r * V, T.depth);
  }
}
function brainBuild(B, S, p, L) {
  const T = S.T, V = S.V, det = B.det, R = 0.5 * V, H = T.h * V, tMax = PI * 0.56, c0 = Math.cos(tMax);
  // a dome, lumpy as a boulder, its rim curling under; the meandering ridges and valleys are painted (see its painter)
  sheet(B.part('body'), {
    nu: Math.round(24 * det), nv: Math.round(72 * det),
    f: (u, v) => {
      const th = u * tMax, a = v * TAU, lump = 1 + 0.14 * (fbm(Math.cos(a) * 1.3 + 3, Math.sin(a) * 1.3, u * 1.6, 5, 2) - 0.5);
      const r = Math.sin(th) * R * lump, y = ((Math.cos(th) - c0) / (1 - c0)) * H * (0.92 + 0.08 * lump);
      return V3(Math.cos(a) * r, y, Math.sin(a) * r);
    },
    // (the painter gets the distance from the crown along the surface, `arc`)
    th: 0.02 * V, zone: (u, v, face, P) => B.paint({ part: 'dome', u, v, face, P, arc: u * tMax * R }), skin: B.rig.W('Root'),
  });
}
function tableBuild(B, S, p, L) {
  const T = S.T, V = S.V, det = B.det, W = B.rig.W('Root'), R = 0.5 * V, Hs = T.stalk * V, body = B.part('body');
  // the outline: lobed and uneven
  const edge = (a) => 1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7 + 2) + 0.1 * (fbm(Math.cos(a) * 2, Math.sin(a) * 2, 0, 9, 2) - 0.5);
  // the stalk: a short, thick trunk flaring into the table's underside
  emit(body, tube([V3(0, -0.01 * V, 0), V3(0.01 * V, Hs * 0.5, 0), V3(0, Hs, 0)], (u) => T.stalkR * V * (1 + 1.4 * sstep(0.55, 1, u) ** 2), Math.round(8 * det), 12, { cap0: 'flat', cap1: 'flat' }), (u, a, P) => B.paint({ part: 'stalk', u, P }), W);
  // the table: a plate of fused branches, dished a little and turned up toward its rim
  const top = (rho) => Hs + T.dish * V * (rho / R) ** 2;
  revolve(B, body, V3(0, 0, 0), (v) => [v * R, top(v * R)], { name: 'table', nu: 14, nv: 64, th: (v) => T.th * V * (1 - 0.6 * v), radial: (v, a) => edge(a), skin: W });
  // the upright branchlets that make its top a bristly lawn (a sunflower spread over the plate)
  const n = Math.round(T.branchlets * det);
  spikes(B, body, (r1, r2, i) => {
    const f = Math.sqrt((i + 0.5) / n), a = i * 2.39996, rho = f * R * 0.96 * edge(a);
    return { p: V3(Math.cos(a) * rho, top(rho) + T.th * V * 0.5 * (1 - 0.6 * f), Math.sin(a) * rho), n: V3((r1 - 0.5) * 0.4, 1, (r2 - 0.5) * 0.4).normalize() };
  }, n, { len: T.twig, r: T.twigR, vary: 0.4, taper: 0.45, name: 'twig', skin: W, seed: S.seed + 4, rad: 5 });
}

/* ════════════════════════════════════════════════════════════════════════════
 *  STAR PLAN: a central disc and radiating arms, flat beneath (where the tube feet walk in their grooves) and arched
 *  above, each arm on a chain of three bones; the upper side studded with spines (the ochre star's short white knobs
 *  in a net, the crown-of-thorns' long venomous spines). Arm 1 points forward.
 * ════════════════════════════════════════════════════════════════════════════ */
function starBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, n = T.arms, R = 0.5 * V, dR = T.disc * V, rnd = rngOf(S.seed * 11 + 2), body = B.part('body');
  const w0 = T.armW0 * V, w1 = T.armW1 * V, flat = T.flat, arch = T.arch, H = (flat + arch) * w0 * 1.25;
  rig.add('Root', null, V3(0, 0, 0));
  rig.add('Disc', 'Root', V3(0, 0.5 * H, 0), V3(0, H, 0));
  // the disc: a low cushion over the arms' roots, flat beneath
  const discTop = (rho) => flat * w0 + (H - flat * w0) * Math.max(0, 1 - (rho / dR) ** 2) ** 0.6;
  revolve(B, body, V3(0, 0, 0), (v) => (v < 0.72 ? [dR * Math.sin((v / 0.72) * PI / 2), discTop(dR * Math.sin((v / 0.72) * PI / 2))] : [dR * (1 - (v - 0.72) / 0.28), flat * w0 * (1 - sstep(0.72, 1, v)) + 0.002 * V]),
    { name: 'disc', nu: 14, nv: 8 * n, th: 0.01 * V, skin: rig.W('Disc') });
  const arms = [], armG = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, d = V3(Math.sin(a), 0, Math.cos(a)), len = R * (1 + (T.armVar ?? 0.05) * (rnd() - 0.5) * 2);
    const wf = (u) => lerp(w0, w1, u ** 0.85), hb = (u) => flat * wf(u);
    const curve = makePath([0, 0.5, 1].map(t => d.clone().multiplyScalar(len * t).setY(hb(t) + 0.002 * V))), ch = chainBones(B, 'Arm' + (i + 1) + '_', 'Disc', curve, 3, 0.25, 1);
    const g = loft({ curve, seg: Math.round(16 * det), rad: 2 * Math.round(7 * det + 2), w: wf, ht: (u) => arch * wf(u), hb, nt: 2.2, nb: 4, up: [0, 1, 0], cap0: 'open', cap1: { type: 'round', len: 0.7, n: 2 }, bend: 0.4 });
    emit(body, g, (u, aa, P) => B.paint({ part: 'arm', u, a: aa, P }), (u) => ch.W(u));
    arms.push(ch.names); armG.push({ g, ch, a });
  }
  // spines over the upper side of the arms and disc
  const Sp = T.spines, spart = B.part('spines', { group: 'spines' });
  if (Sp) {
    const per = Math.round((Sp.n * det) / n);
    armG.forEach(({ g, ch }, i) => spikes(B, spart, (r1, r2) => { const u = lerp(0.2, 0.96, r1), hit = g.at(u, PI / 2 + (r2 - 0.5) * 2 * Sp.spread); return { ...hit, u }; }, per,
      { len: Sp.len, r: Sp.r, club: Sp.club, vary: 0.35, taper: Sp.taper, name: 'spine', seed: S.seed + i * 13, skin: (hit) => ch.W(hit.u), rad: 4, dir: Sp.club ? null : (hit) => hit.n.clone().add(V3(0, 0.6, 0)) }));
    spikes(B, spart, (r1, r2) => { const rho = Math.sqrt(r1) * dR * 0.85, th = r2 * TAU, P = V3(Math.cos(th) * rho, discTop(rho), Math.sin(th) * rho); return { p: P, n: V3(Math.cos(th) * rho / dR, 1.2, Math.sin(th) * rho / dR).normalize() }; }, Math.round(Sp.disc * det),
      { len: Sp.len, r: Sp.r, club: Sp.club, vary: 0.35, taper: Sp.taper, name: 'spine', seed: S.seed + 77, skin: rig.W('Disc'), rad: 4 });
  }
  // tube feet in two rows along each arm's groove beneath
  if (T.feet && det >= 1) armG.forEach(({ g, ch }, i) => spikes(B, B.part('feet', { group: 'feet' }), (r1, r2, k) => { const u = lerp(0.22, 0.92, r1), hit = g.at(u, 1.5 * PI + (k % 2 ? 0.3 : -0.3)); return { p: hit.p.clone().add(V3(0, 0.012 * V, 0)), n: V3(0, -1, 0), u }; }, T.feet,
    { len: 0.03, r: 0.006, club: true, vary: 0.3, name: 'foot', seed: S.seed + i * 5, skin: (hit) => ch.W(hit.u), rad: 4 }));
  L.arms = arms; L.armAngles = armG.map(x => x.a);
}

/* ════════════════════════════════════════════════════════════════════════════
 *  URCHIN PLAN: the test, a flattened sphere of fused plates in ten bands; spines over it on ball joints (they move,
 *  in groups on twenty bones round the test above and below its rim); tube feet reaching out past them along the five
 *  pore bands; the five teeth of Aristotle's lantern in the mouth beneath.
 * ════════════════════════════════════════════════════════════════════════════ */
function urchinBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, R = T.test * V, Hh = R * T.flat, c = V3(0, Hh, 0), rnd = rngOf(S.seed * 17 + 5);
  rig.add('Root', null, c.clone());
  const groups = [];
  for (const lv of ['U', 'D']) for (let k = 0; k < 10; k++) {
    const a = ((k + 0.5) / 10) * TAU, nm = 'Spines' + lv + (k + 1);
    rig.add(nm, 'Root', c.clone(), c.clone().add(V3(Math.cos(a) * R, lv === 'U' ? Hh * 0.6 : -Hh * 0.6, Math.sin(a) * R)));
    groups.push(nm);
  }
  const groupW = (P) => {
    const f = (((Math.atan2(P.z - c.z, P.x - c.x) / TAU) * 10 - 0.5) % 10 + 10) % 10, i = Math.floor(f) % 10, t = f - Math.floor(f), lv = P.y > c.y ? 'U' : 'D';
    return mixW(rig.W('Spines' + lv + (i + 1)), rig.W('Spines' + lv + ((i + 1) % 10 + 1)), t);
  };
  // the test, its five pore bands (ambulacra) faintly raised
  const test = ellipsoid(c, R, R, Hh, [0, 1, 0], [0, 0, 1], Math.round(12 * det), 2 * Math.round(14 * det + 5), (u, a) => 0.025 * Math.cos(a * 5));
  emit(B.part('body'), test, (u, a, P) => B.paint({ part: 'test', u, a, P }), rig.W('Root'));
  const spart = B.part('spines', { group: 'spines' }), nS = Math.round(T.spineN * det);
  for (let i = 0; i < nS; i++) {
    // evenly over the test (a Fibonacci sphere), none round the mouth or on the apical disc at the top
    const z = 1 - (2 * (i + 0.5)) / nS, ph = i * 2.39996, rr = Math.sqrt(1 - z * z);
    if (z < -0.88 || z > 0.94) continue;
    const nrm = V3((Math.cos(ph) * rr) / R, z / Hh, (Math.sin(ph) * rr) / R).normalize(), P0 = c.clone().add(V3(Math.cos(ph) * rr * R, z * Hh, Math.sin(ph) * rr * R));
    // (the lower spines splay downward, to walk on, and are shorter)
    const dir = nrm.clone().add(V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.25)).add(V3(0, z < -0.3 ? -0.35 : 0, 0)).normalize();
    const len = T.spineLen * V * (0.75 + 0.4 * rnd()) * (z < -0.3 ? 0.75 : 1);
    const g = tube([P0.clone().addScaledVector(nrm, -0.004 * V), P0.clone().addScaledVector(dir, len * 0.5), P0.clone().addScaledVector(dir, len)], (u) => T.spineR * V * (1 - 0.85 * u), 2, 5, { cap0: 'flat', cap1: 'point' });
    const gw = groupW(P0);
    emit(spart, g, (u, a, P) => B.paint({ part: 'spine', u, i, P }), (u) => mixW(rig.W('Root'), gw, sstep(0, 0.5, u)));
  }
  // tube feet: long and slender with a sucker at the tip, reaching out between the spines from the pore bands
  const fpart = B.part('feet', { group: 'feet' }), nF = Math.round(T.feet * det);
  for (let i = 0; i < nF; i++) {
    const band = i % 5, ph = (band / 5) * TAU + (rnd() - 0.5) * 0.12, z = lerp(-0.75, 0.8, rnd()), rr = Math.sqrt(1 - z * z);
    const nrm = V3((Math.cos(ph) * rr) / R, z / Hh, (Math.sin(ph) * rr) / R).normalize(), P0 = c.clone().add(V3(Math.cos(ph) * rr * R, z * Hh, Math.sin(ph) * rr * R)), len = T.feetLen * V * (0.7 + 0.5 * rnd());
    const tipP = P0.clone().addScaledVector(nrm, len).add(V3(0, -len * 0.15, 0));
    emit(fpart, tube([P0, P0.clone().addScaledVector(nrm, len * 0.5), tipP], (u) => 0.004 * V * (u > 0.9 ? 1.7 : 1), 4, 4, { cap0: 'flat', cap1: { type: 'round', len: 0.4, n: 2 } }), (u, a, P) => B.paint({ part: 'foot', u, P }), (u) => mixW(rig.W('Root'), groupW(P0), sstep(0, 0.6, u)));
  }
  // Aristotle's lantern: five white teeth meeting in the mouth
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU, b = c.clone().add(V3(Math.cos(a) * R * 0.12, -Hh * 0.97, Math.sin(a) * R * 0.12));
    emit(B.part('body'), tube([b, b.clone().add(V3(-Math.cos(a) * R * 0.1, -0.02 * V, -Math.sin(a) * R * 0.1))], (u) => 0.012 * V * (1 - 0.7 * u), 2, 4, { cap0: 'flat', cap1: 'point' }), 'shell', rig.W('Root'));
  }
  L.groups = groups;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  SOFT BODIES: a body lofted along +Z from its front (s = 0, z = +V/2) to its rear (s = 1) through measured sections
 *  [s, half-width, top half-height, bottom half-height, centre height] (× V; the centre sits a bottom half-height up,
 *  on the ground, unless given), on a chain of bones from front to back. Sea cucumbers and worms; `path` gives a
 *  body its own course (the ribbon worm's coils), front first.
 * ════════════════════════════════════════════════════════════════════════════ */
function softBody(B, S, keys, o = {}) {
  const V = S.V, rig = B.rig, det = B.det, n = o.bones ?? 4;
  const curve = makePath(o.path ?? keys.map(k => V3(0, (k[4] ?? k[3]) * V, (0.5 - k[0]) * V)));
  const ku = o.path ? keys.map(k => k[0]) : knotUs(curve, keys.length);
  const sOf = prof(keys.map((k, i) => [ku[i], k[0]])), uOf = prof(keys.map((k, i) => [k[0], ku[i]]));
  if (!rig.has('Root')) rig.add('Root', null, curve.getPointAt(0.5));
  const names = [], ss = [];
  for (let i = 0; i < n; i++) {
    const nm = (o.prefix ?? 'Body') + (i + 1);
    rig.add(nm, i ? names[i - 1] : 'Root', curve.getPointAt(uOf(i / n)), curve.getPointAt(uOf((i + 1) / n)));
    names.push(nm); ss.push(i / n);
  }
  const spec = rig.spec(names, ss, 0.4), at = (k) => prof(keys.map((kk, i) => [ku[i], kk[k] * V]));
  const g = loft({ curve, seg: Math.round((o.seg ?? 26) * det), rad: 2 * Math.round((o.rad ?? 10) * det + 3), w: at(1), ht: at(2), hb: at(3), nt: o.nt ?? 2, nb: o.nb ?? 2.6, up: [0, 1, 0],
    cap0: o.cap0 ?? { type: 'round', len: 0.7, n: 3 }, cap1: o.cap1 ?? { type: 'round', len: 0.8, n: 3 }, bend: 0.5, bump: o.bump ? (u, a) => o.bump(sOf(u), a) : null });
  emit(B.part(o.part ?? 'body', { film: o.film, group: 'body' }), g, (u, a, P) => B.paint({ part: o.paintAs ?? 'body', s: sOf(u), a, P }), (u) => rig.chain(spec, sOf(u)));
  return { g, curve, names, spec, sOf, uOf, surf: (s, a) => g.at(uOf(s), a), W: (s) => rig.chain(spec, s) };
}

/* ════════════════════════════════════════════════════════════════════════════
 *  CUCUMBER PLAN: a long, soft, leathery body lying on its sole of tube feet, the mouth at the front ringed with
 *  feeding tentacles, each a short stalk ending in a flat, branched mop that dabs up sand.
 * ════════════════════════════════════════════════════════════════════════════ */
function cucumberBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, M = T.mouth;
  const sb = softBody(B, S, T.body, { bones: 5, nb: 3.4, nt: 2.1, seg: 30, bump: (s, a) => 0.03 * Math.max(0, Math.sin(a)) * Math.sin(s * 60 + Math.cos(a * 3) * 2) });
  // the tentacles round the mouth, which faces forward and down
  const head = sb.names[0], c0 = sb.curve.getPointAt(0).add(V3(0, -T.body[0][3] * V * 0.35, 0.03 * V));
  rig.add('Mouth', head, c0.clone(), c0.clone().add(V3(0, -0.02 * V, 0.06 * V)));
  const part = B.part('tentacles', { group: 'tentacles' });
  for (let k = 0; k < M.n; k++) {
    const a = (k / M.n) * TAU, rd = V3(Math.cos(a), Math.sin(a) * 0.8, 0), b = c0.clone().addScaledVector(rd, M.r * V);
    const tip = b.clone().addScaledVector(rd, M.len * V * 0.45).add(V3(0, -M.len * V * 0.35, M.len * V * 0.6)), ax = tip.clone().sub(b).normalize();
    emit(part, tube([b, tip], M.stalk * V, 3, 5, { cap0: 'flat', cap1: 'flat' }), (u, aa, P) => B.paint({ part: 'oral', u, P }), (u) => mixW(rig.W(head), rig.W('Mouth'), u));
    emit(part, ellipsoid(tip, M.mop * V, M.mop * V, M.mop * V * 0.4, ax, [0, 1, 0], 3, 10, (u, aa) => 0.3 * Math.max(0, Math.sin(aa * 5)) * Math.sin(PI * u)), (u, aa, P) => B.paint({ part: 'oral', u: 1, P }), rig.W('Mouth'));
  }
  L.chain = sb.names;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  SPONGE PLAN: animals without organs, a skeleton of spicules and fibres pumping water in through their walls and
 *  out of the big opening at the top. The barrel sponge: a thick-walled barrel with ridged, craggy sides. Venus'
 *  flower basket: a glass tube woven of square and diagonal struts with spiral ridges, a sieve plate on top and a tuft
 *  of glass rootlets in the mud. The glass rope sponge: an egg of sponge on a twisted rope of long glass spicules.
 * ════════════════════════════════════════════════════════════════════════════ */
function spongeBuild(B, S, p, L) {
  const T = S.T, V = S.V, det = B.det;
  B.rig.add('Root', null, V3(0, 0, 0));
  if (T.basket) return basketBuild(B, S, p, L);
  if (T.rope) return ropeSpongeBuild(B, S, p, L);
  // the profile runs from the middle of the base out and up the outside, over the lip and down the inside of the
  // cavity (the spongocoel) to its floor: [v, radius, height] × V
  const K = T.barrel, rOf = prof(K.map(k => [k[0], k[1] * V])), yOf = prof(K.map(k => [k[0], k[2] * V])), lipV = T.lipV;
  // the outer wall's ridges: irregular upright flanges from the base to the lip
  const ridge = (v, a) => 1 + T.ridges * sstep(0.1, 0.25, v) * sstep(lipV, lipV - 0.1, v) * Math.max(0, Math.sin(a * T.ridgeN + 2.2 * Math.sin(a * 3) + v * 4)) ** 2;
  revolve(B, B.part('body'), V3(0, 0, 0), (v, a) => [rOf(v), yOf(v) + T.lip * V * Math.sin(a * 4 + 1) * sstep(lipV - 0.1, lipV, v) * sstep(lipV + 0.1, lipV, v)],
    { name: 'barrel', nu: 40, nv: 80, th: 0.02 * V, radial: ridge, skin: B.rig.W('Root') });
}
function basketBuild(B, S, p, L) {
  const T = S.T, V = S.V, det = B.det, W = B.rig.W('Root'), K = T.basket, rnd = rngOf(S.seed + 21);
  const y0 = K.foot * V, Ht = V - y0, rOf = (u) => K.r * V * (1 + K.flare * u * u), bend = (u) => K.bend * V * Math.sin(u * PI * 0.5);
  const glass = B.part('glass', { film: true, group: 'glass' });
  // the lattice tube (the holes between its struts are painted clear)
  sheet(glass, { nu: Math.round(40 * det), nv: Math.round(36 * det), f: (u, v) => { const a = v * TAU, r = rOf(u); return V3(bend(u) + Math.cos(a) * r, y0 + u * Ht, Math.sin(a) * r); }, th: 0.006 * V, zone: (u, v, face, P) => B.paint({ part: 'lattice', u, v, face, P }), skin: W });
  // ridges spiralling round it both ways, standing out from the lattice
  for (let k = 0; k < K.ridges; k++) for (const dir of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 40; i++) { const u = 0.08 + (i / 40) * 0.86, a = (k / K.ridges) * TAU + dir * u * K.twist * TAU, r = rOf(u) * 1.04; pts.push(V3(bend(u) + Math.cos(a) * r, y0 + u * Ht, Math.sin(a) * r)); }
    emit(glass, tube(pts, 0.006 * V, Math.round(40 * det), 4), (u, a, P) => B.paint({ part: 'ridge', u, P }), W);
  }
  // the sieve plate closing its top, and the frilled rim round it
  const top = y0 + Ht, rT = rOf(1);
  revolve(B, glass, V3(bend(1), top, 0), (v) => [v * rT, -0.02 * V * v * v], { name: 'sieve', nu: 8, nv: 36, th: 0.005 * V, skin: W });
  emit(glass, tube(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return V3(bend(1) + Math.cos(a) * rT * 1.05, top + 0.012 * V * Math.sin(a * 9), Math.sin(a) * rT * 1.05); }), 0.008 * V, 40, 4), (u, a, P) => B.paint({ part: 'ridge', u, P }), W);
  // the root tuft: long glassy anchor spicules splaying down into the sediment
  for (let k = 0; k < Math.round(K.tuft * det); k++) {
    const a = rnd() * TAU, b = V3(bend(0) + Math.cos(a) * rOf(0) * 0.7, y0 + 0.02 * V, Math.sin(a) * rOf(0) * 0.7), sp = rOf(0) + K.spread * V * rnd();
    const e = V3(Math.cos(a) * sp, -0.02 * V, Math.sin(a) * sp);
    emit(glass, tube([b, b.clone().lerp(e, 0.5).add(V3(0, -0.01 * V, 0)), e], 0.0025 * V, 6, 3), (u, aa, P) => B.paint({ part: 'tuft', u, P }), W);
  }
}
function ropeSpongeBuild(B, S, p, L) {
  const T = S.T, V = S.V, det = B.det, rig = B.rig, K = T.rope, Hs = K.stalk * V, rnd = rngOf(S.seed + 23);
  // the stalk: a rope of long glass spicules twisted together, rising out of the mud; it sways on three bones
  const curve = makePath([V3(0, -0.03 * V, 0), V3(0.02 * V, Hs * 0.35, 0.01 * V), V3(0.01 * V, Hs * 0.7, -0.01 * V), V3(0, Hs, 0)]);
  const ch = chainBones(B, 'Stalk', 'Root', curve, 3), glass = B.part('glass', { film: true, group: 'glass' });
  for (let k = 0; k < K.strands; k++) {
    const pts = [];
    for (let i = 0; i <= 30; i++) { const u = i / 30, c = curve.getPointAt(u), a = (k / K.strands) * TAU + u * K.twist * TAU, r = K.r * V * (1 - 0.3 * u); pts.push(c.clone().add(V3(Math.cos(a) * r, 0, Math.sin(a) * r))); }
    emit(glass, tube(pts, K.strandR * V, Math.round(30 * det), 4), (u, a, P) => B.paint({ part: 'rope', u, P }), (u) => ch.W(u));
  }
  // zoanthid polyps that live on the stalk's upper part: short brown cylinders, each with a pale ring of tentacles
  for (let k = 0; k < Math.round(K.zoanthids * det); k++) {
    const u = lerp(0.55, 0.92, rnd()), c = curve.getPointAt(u), a = rnd() * TAU, d = V3(Math.cos(a), 0.25, Math.sin(a)).normalize(), b = c.clone().addScaledVector(d, K.r * V * 0.8);
    emit(B.part('body'), tube([b, b.clone().addScaledVector(d, 0.03 * V)], 0.012 * V, 2, 6, { cap0: 'flat', cap1: 'flat' }), (uu, aa, P) => B.paint({ part: 'zoanthid', u: uu, P }), ch.W(u));
  }
  // the body: an egg of sponge on top, the rope running up through it to a cone in its sieve-like top
  const top = curve.getPointAt(1), bR = K.bodyR * V, bH = K.bodyH * V, last = ch.names[ch.names.length - 1];
  rig.add('Sponge', last, top.clone(), top.clone().add(V3(0, bH, 0)));
  const rK = prof([[0, 0.1], [0.2, 0.55], [0.5, 0.9], [0.7, 1], [0.78, 0.92], [0.9, 0.4], [1, 0]]), yK = prof([[0, -0.05], [0.2, 0.2], [0.5, 0.6], [0.7, 0.92], [0.78, 1], [0.9, 0.95], [1, 1.02]]);
  revolve(B, B.part('body'), top.clone(), (v) => [rK(v) * bR, yK(v) * bH], { name: 'sponge', nu: 22, nv: 40, th: 0.01 * V, radial: (v, a) => 1 + 0.05 * Math.sin(a * 9 + v * 6) + 0.06 * (fbm(Math.cos(a) * 2, Math.sin(a) * 2, v * 4, 4, 3) - 0.5), skin: rig.W('Sponge') });
  L.chain = ch.names;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  TUBE PLAN: animals that live in tubes and feed with a crown of tentacles. The peacock worm: a leathery mud tube with
 *  a funnel of banded, feathery radioles in two lobes, which snaps back inside at a shadow. Horseshoe worms: a clump
 *  of tubes on a stone, each with a white horseshoe of tentacles. The moss animal: a bushy tuft of flat, forking
 *  branches, each two rows of tiny boxed zooids.
 * ════════════════════════════════════════════════════════════════════════════ */
function tubeBuild(B, S, p, L) {
  const T = S.T;
  if (T.phoronid) return phoronidBuild(B, S, p, L);
  if (T.bryozoan) return bryozoanBuild(B, S, p, L);
  const V = S.V, rig = B.rig, det = B.det, H = T.tubeH * V, r = T.tubeR * V, C = T.crown;
  const tp = [V3(0, -0.03 * V, 0), V3(0.012 * V, H * 0.5, 0.006 * V), V3(0.004 * V, H, 0)], top = tp[2];
  rig.add('Root', null, tp[0].clone());
  rig.add('Tube', 'Root', tp[0].clone(), top.clone());
  rig.add('Crown', 'Tube', top.clone(), top.clone().add(V3(0, 0.1 * V, 0)));
  // the tube: fine mud cemented with mucus, leathery and wrinkled, standing out of the sediment
  emit(B.part('tube'), tube(tp, (u) => r * (1 + 0.05 * Math.sin(u * 40) + 0.04 * u), Math.round(14 * det), 10, { cap0: 'flat', cap1: 'open' }), (u, a, P) => B.paint({ part: 'tube', u, P }), (u) => rig.W2('Root', 'Tube', u));
  // inside the opening, the worm's collar
  revolve(B, B.part('tube'), top.clone().add(V3(0, -0.01 * V, 0)), (v) => [v * r * 0.95, -0.004 * V * v], { name: 'collar', nu: 3, nv: 16, th: 0.004 * V, skin: rig.W('Crown') });
  // the crown: two semicircles of radioles making a funnel, on sector bones
  sectorBones(rig, 'Crown', top, r, C.len * V);
  const film = B.part('crown', { film: true, group: 'crown' }), n = Math.round(C.n * Math.max(0.6, det));
  for (let i = 0; i < n; i++) {
    // (the radioles' bases run round two half-circles, a gap at the front and back between the lobes)
    const f = (i + 0.5) / n, a = (f < 0.5 ? lerp(0.08, 0.92, f * 2) : lerp(1.08, 1.92, f * 2 - 1)) * PI;
    const out = V3(Math.cos(a), 0, Math.sin(a)), tng = V3(-Math.sin(a), 0, Math.cos(a)), base = top.clone().addScaledVector(out, r * 0.75).add(V3(0, 0.004 * V, 0));
    const len = C.len * V * (0.9 + 0.2 * Math.sin(i * 2.3)), dir = out.clone().multiplyScalar(Math.sin(C.spread)).add(V3(0, Math.cos(C.spread), 0));
    sheet(film, {
      nu: Math.round(10 * det), nv: 2,
      f: (u, v) => base.clone().addScaledVector(dir, len * u).addScaledVector(out, len * 0.18 * u * u).add(V3(0, -len * 0.06 * u * u, 0)).addScaledVector(tng, (v - 0.5) * C.w * V * Math.sin(PI * Math.min(1, u * 1.15 + 0.05)) ** 0.5),
      th: 0.003 * V, zone: (u, v, face, P) => B.paint({ part: 'radiole', u, v, P }), skin: (u) => sectorW(rig, a, u, 'Crown'),
    });
  }
  L.sectors = true;
}
function phoronidBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, K = T.phoronid, rnd = rngOf(S.seed + 31);
  rig.add('Root', null, V3(0, 0, 0));
  // the stone the clump grows on
  const stoneY = (rho) => 0.004 * V + 0.06 * V * Math.max(0, 1 - (rho / (0.5 * V)) ** 2) ** 1.5;
  revolve(B, B.part('body'), V3(0, 0, 0), (v) => [v * 0.5 * V, stoneY(v * 0.5 * V)], { name: 'stone', nu: 6, nv: 32, th: 0.01 * V, radial: (v, a) => 1 + 0.08 * Math.sin(a * 3 + 1), skin: rig.W('Root') });
  const worms = [], crown = B.part('crown', { group: 'crown' }), tubes = B.part('tube');
  for (let i = 0; i < K.n; i++) {
    // tubes rising from the stone, each crowned with a horseshoe of tentacles (on a bone at the tube's mouth, so the
    // crown sways and can be drawn down inside)
    const f = Math.sqrt((i + 0.5) / K.n), a = i * 2.39996, rho = f * 0.36 * V, b = V3(Math.cos(a) * rho, stoneY(rho), Math.sin(a) * rho);
    const h = K.h * V * (0.6 + 0.6 * rnd()), d = V3((rnd() - 0.5) * 0.4 + Math.cos(a) * 0.3 * f, 1, (rnd() - 0.5) * 0.4 + Math.sin(a) * 0.3 * f).normalize(), top = b.clone().addScaledVector(d, h);
    const nm = 'Worm' + (i + 1);
    rig.add(nm, 'Root', top.clone(), top.clone().addScaledVector(d, 0.05 * V));
    worms.push(nm);
    emit(tubes, tube([b.clone().addScaledVector(d, -0.01 * V), b.clone().addScaledVector(d, h * 0.5), top], K.r * V, 4, 6, { cap0: 'flat', cap1: 'flat' }), (u, aa, P) => B.paint({ part: 'tube', u, P }), rig.W('Root'));
    const e1 = new THREE.Vector3().crossVectors(d, V3(0, 0, 1)).normalize(), e2 = new THREE.Vector3().crossVectors(d, e1), nt = Math.round(K.tent * Math.max(0.6, det));
    for (let k = 0; k < nt; k++) {
      // the lophophore's ridge: a horseshoe whose two arms curl in at their ends
      const ang = lerp(-0.85, 0.85, k / (nt - 1)) * PI, rr = K.lr * V * (1 - 0.35 * Math.abs(Math.sin(ang / 2)) ** 3);
      const bp = top.clone().addScaledVector(e1, Math.cos(ang) * rr).addScaledVector(e2, Math.sin(ang) * rr * 0.75);
      const od = bp.clone().sub(top).normalize().multiplyScalar(0.45).add(d).normalize();
      emit(crown, tube([bp, bp.clone().addScaledVector(od, K.tl * V * 0.5), bp.clone().addScaledVector(od, K.tl * V).addScaledVector(d, -0.01 * V)], K.tr * V, 2, 3, { cap0: 'flat', cap1: 'round' }), (u, aa, P) => B.paint({ part: 'ptent', u, P }), rig.W(nm));
    }
  }
  L.worms = worms;
}
function bryozoanBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, K = T.bryozoan, rnd = rngOf(S.seed + 41), part = B.part('body');
  rig.add('Root', null, V3(0, 0, 0));
  const stems = [];
  for (let s = 0; s < K.stems; s++) {
    const a = (s / K.stems) * TAU + rnd(), tilt = 0.12 + 0.3 * rnd(), d = V3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
    const b = V3(Math.cos(a) * 0.02 * V, 0, Math.sin(a) * 0.02 * V), m = b.clone().addScaledVector(d, K.seg * V * 1.6), st = 'Stem' + (s + 1), tf = 'Tuft' + (s + 1);
    rig.add(st, 'Root', b.clone(), m.clone());
    rig.add(tf, st, m.clone(), m.clone().addScaledVector(d, K.seg * V * 2));
    stems.push([st, tf]);
    const y1 = m.y, y2 = m.y + K.seg * V * 2;
    const skin = (P) => mixW(rig.W(st), rig.W(tf), sstep(y1 * 0.8, y2, P.y));
    // branches fork in two again and again, each a flat ribbon two zooids wide, turning a little as they go
    const side = new THREE.Vector3().crossVectors(d, V3(0, 1, 0)).normalize();
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    const grow = (p0, dir, len, w, depth, roll) => {
      const p2 = p0.clone().addScaledVector(dir, len), p1 = p0.clone().lerp(p2, 0.5).add(V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(len * 0.12));
      const up = side.clone().applyAxisAngle(dir, roll), g = loft({ pts: [p0, p1, p2], seg: 3, rad: 4, w, ht: w * 0.35, up, cap0: 'flat', cap1: { type: 'round', len: 0.6, n: 2 }, bend: 0.3 });
      emit(part, g, (u, aa, P) => B.paint({ part: 'zooids', u, a: aa, P, tip: depth <= 0 }), (u, aa, P) => skin(P));
      if (depth <= 0) return;
      for (const sd of [-1, 1]) {
        const nd = dir.clone().applyAxisAngle(up, sd * (0.32 + 0.2 * rnd())).add(V3(0, 0.25, 0)).normalize();
        grow(p2, nd, len * (0.8 + 0.15 * rnd()), w * 0.94, depth - 1 - (rnd() < 0.15 ? 1 : 0), roll + (rnd() - 0.5) * 1.2);
      }
    };
    grow(b.clone().setY(-0.005 * V), d, K.seg * V, K.w * V, K.depth, rnd() * PI);
  }
  L.stems = stems;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  WORM PLAN: soft bodies of the sea floor (see SOFT BODIES), each with its own parts: the ribbon worm's coiled heap;
 *  the acorn worm's proboscis, collar and trunk with its genital wings; the priapulid's spiny introvert and its tail
 *  of vesicles; the peanut worm's slender introvert and crown of oral tentacles; the arrow worm's clear body, fins and
 *  grasping hooks; Xenoturbella's plain body ringed by a furrow.
 * ════════════════════════════════════════════════════════════════════════════ */
function coilPath(S) {
  // a tangled heap: loops round and over one another, wandering in radius, built front (the free head) first
  const V = S.V, rnd = rngOf(S.seed + 51), pts = [], n = 90, loops = S.T.coil;
  for (let i = 0; i <= n; i++) {
    const t = i / n, th = -t * loops * TAU + 0.6 * Math.sin(t * 17), r = V * (0.4 - 0.22 * t + 0.06 * Math.sin(t * 23 + 1) + 0.03 * (rnd() - 0.5));
    pts.push(V3(Math.cos(th) * r, V * (0.03 + 0.05 * Math.sin(t * PI) + 0.018 * Math.sin(t * 31)), Math.sin(th) * r));
  }
  // the head end lies out on the sand in front of the heap
  pts.unshift(pts[0].clone().add(V3(0.08 * V, -0.025 * V, 0.25 * V)), pts[0].clone().add(V3(0.05 * V, -0.015 * V, 0.12 * V)));
  return pts;
}
function wormBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  const sb = softBody(B, S, T.body, { bones: T.bones ?? 5, path: T.coil ? coilPath(S) : null, nt: T.nt, nb: T.nb, seg: T.seg ?? 32, rad: T.rad ?? 8, part: T.clear ? 'film' : 'body', film: !!T.clear, bump: T.bump });
  L.chain = sb.names;
  const head = sb.names[0], tail = sb.names[sb.names.length - 1];
  // the priapulid's introvert: rows of spines (scalids) round its front quarter
  if (T.scalids) {
    const Sc = T.scalids, n = Sc.rows * Sc.per;
    spikes(B, B.part('body'), (r1, r2, i) => { const s = lerp(0.03, Sc.to, ((i / Sc.rows) | 0) / Sc.per), hit = sb.surf(s, ((i % Sc.rows) + 0.5 * ((i / Sc.rows) | 0)) / Sc.rows * TAU); return { ...hit, s }; }, n,
      { len: Sc.len, r: Sc.r, taper: 0.9, name: 'scalid', seed: S.seed + 3, skin: (hit) => sb.W(hit.s), dir: (hit) => hit.n.clone().addScaledVector(hit.t, 0.8) });
  }
  // the priapulid's caudal appendage: a stalk hung with bunches of hollow vesicles
  if (T.caudal) {
    const C = T.caudal, b = sb.curve.getPointAt(1), cp = [b, b.clone().add(V3(0.01 * V, 0.005 * V, -C.len * V * 0.5)), b.clone().add(V3(-0.01 * V, 0, -C.len * V))];
    const cc = makePath(cp);
    rig.add('Caudal', tail, cp[0].clone(), cp[2].clone());
    const rnd = rngOf(S.seed + 61), part = B.part('body');
    emit(part, tube(cp, 0.012 * V, 6, 6), (u, a, P) => B.paint({ part: 'caudal', u, P }), rig.W('Caudal'));
    for (let k = 0; k < Math.round(C.n * det); k++) {
      const u = 0.05 + 0.95 * rnd(), q = cc.getPointAt(u), dd = V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), rr = C.r * V * (0.7 + 0.5 * rnd());
      emit(part, ellipsoid(q.clone().addScaledVector(dd, rr * 1.2), rr, rr, rr * 1.15, dd, [0, 1, 0], 3, 8), (uu, a, P) => B.paint({ part: 'vesicle', u: uu, P }), rig.W('Caudal'));
    }
  }
  // the peanut worm's oral tentacles: a frilled star round the mouth at the introvert's tip
  if (T.oral) {
    const O = T.oral, c0 = sb.curve.getPointAt(0), fwd = sb.curve.getTangentAt(0).negate(), e1 = V3(1, 0, 0), e2 = new THREE.Vector3().crossVectors(fwd, e1).normalize();
    for (let k = 0; k < O.n; k++) {
      const a = (k / O.n) * TAU, rd = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)), b = c0.clone().addScaledVector(fwd, O.at * V).addScaledVector(rd, O.r * V);
      const tip = b.clone().addScaledVector(rd, O.len * V).addScaledVector(fwd, O.len * V * 0.4);
      const g = loft({ pts: [b, b.clone().lerp(tip, 0.5).addScaledVector(fwd, O.len * V * 0.1), tip], seg: 3, rad: 4, w: (u) => O.w * V * (1 - 0.5 * u), ht: (u) => O.w * V * 0.3, up: fwd, cap0: 'flat', cap1: 'round', bend: 0.3, bump: (u, aa) => 0.3 * Math.max(0, Math.cos(aa)) * Math.sin(u * 12) });
      emit(B.part('body'), g, (u, aa, P) => B.paint({ part: 'oral', u, P }), rig.W(head));
    }
  }
  // the acorn worm's genital wings: thin folds along the flanks of the front of its trunk
  if (T.wings) {
    const Wg = T.wings;
    for (const [sd] of SIDES) sheet(B.part('body'), {
      nu: Math.round(14 * det), nv: 2,
      f: (u, v) => { const s = lerp(Wg.from, Wg.to, u), hit = sb.surf(s, sd > 0 ? PI - 0.25 : 0.25); return hit.p.clone().add(V3(sd * v * Wg.w * V * Math.sin(PI * u) ** 0.6, v * Wg.w * V * 0.5 * Math.sin(PI * u), 0)); },
      th: 0.006 * V, zone: (u, v, face, P) => B.paint({ part: 'wing', u, v, P }), skin: (u) => sb.W(lerp(Wg.from, Wg.to, u)),
    });
  }
  // the arrow worm: a pair of side fins and the tail fin (clear, with fine rays), the grasping hooks either side of the
  // head and two small eyes on top
  if (T.fins) {
    const film = B.part('film', { film: true, group: 'body' });
    const fin = (s0, s1, wd, nm) => { for (const [sd] of SIDES) sheet(film, { nu: Math.round(10 * det), nv: 2, f: (u, v) => { const s = lerp(s0, s1, u), hit = sb.surf(s, sd > 0 ? PI : 0); return hit.p.clone().add(V3(sd * v * wd * V * Math.sin(PI * u) ** 0.7, 0, 0)); }, th: 0.004 * V, zone: (u, v, face, P) => B.paint({ part: 'fin', u, v, P }), skin: (u) => sb.W(lerp(s0, s1, u)) }); };
    for (const [s0, s1, wd] of T.fins) fin(s0, s1, wd);
    // the tail fin: a spatula round the tail's end
    const tc = sb.curve.getPointAt(1);
    sheet(film, { nu: 6, nv: Math.round(12 * det), f: (u, v) => { const a = lerp(-0.6, 0.6, v) * PI; return tc.clone().add(V3(Math.sin(a) * T.tailFin * V * (0.3 + 0.7 * u), 0, -0.02 * V - Math.cos(a) * T.tailFin * V * u)); }, th: 0.004 * V, zone: (u, v, face, P) => B.paint({ part: 'fin', u, v, P }), skin: rig.W(tail) });
  }
  if (T.hooks) {
    const Hk = T.hooks, c0 = sb.curve.getPointAt(0.02);
    for (const [sd, X] of SIDES) {
      const nm = 'Hooks' + X, b0 = c0.clone().add(V3(sd * Hk.r * V, 0, 0));
      rig.add(nm, head, b0.clone(), b0.clone().add(V3(0, 0, Hk.len * V)));
      for (let k = 0; k < Hk.n; k++) {
        const y = (k / (Hk.n - 1) - 0.5) * Hk.r * V * 1.2, b = b0.clone().add(V3(0, y, -0.01 * V));
        const pts = [b, b.clone().add(V3(sd * Hk.len * V * 0.35, 0, Hk.len * V * 0.5)), b.clone().add(V3(-sd * Hk.len * V * 0.05, 0, Hk.len * V))];
        emit(B.part('body'), tube(pts, (u) => 0.0035 * V * (1 - 0.8 * u), 4, 4, { cap0: 'flat', cap1: 'point' }), (u, a, P) => B.paint({ part: 'hook', u, P }), rig.W(nm));
      }
    }
    for (const [sd] of SIDES) emit(B.part('eyes', { group: 'head' }), ellipsoid(c0.clone().add(V3(sd * Hk.r * V * 0.45, T.body[1][2] * V * 0.85, -0.04 * V)), 0.008 * V, 0.008 * V, 0.006 * V, [0, 1, 0], [0, 0, 1], 3, 6), 'pupil', rig.W(head));
  }
}

/* ════════════════════════════════════════════════════════════════════════════
 *  SPECIES — lengths in metres (V; what it measures is given with each), every other size a fraction of V.
 *  `move` names the gait clip (walk or swim) for animals that travel, `clips` the others they have beside idle;
 *  `still` marks those that never move (corals, most sponges); `surface` those that float with their waterline at
 *  y = 0 instead of resting on it.
 * ════════════════════════════════════════════════════════════════════════════ */
/** Painter helpers: a Worley net of lines `w` wide (cells `cell` × V across) and spots of radius r (in cells). */
const net = (o, cell, w, seed = 0) => { const k = cell * o.V, [f1, f2] = worley(o.P.x / k, o.P.y / k, o.P.z / k, seed); return f2 - f1 < w; };
const spot = (o, cell, r, seed = 0) => { const k = cell * o.V; return worley(o.P.x / k, o.P.y / k, o.P.z / k, seed)[0] < r; };

const SPECIES = {
  /* ── cephalopods ── */
  // (V: the body from the arm crown to the tip of the mantle; the arms spread about 0.7 m each)
  'giant-pacific-octopus': {
    label: 'Giant Pacific octopus', plan: 'octopus', length: 0.8, skin: ['toad-skin', 1.2], move: 'walk', clips: ['alert', 'peck'],
    T: { head: { r: 0.11, y: 0.08, z: 0.05 }, mantle: { rise: 0.2, back: 0.48, w: 1 }, eye: 0.02, armR: 0.05, armLen: 0.75, suckers: 24, web: 0.2, gloss: 0.5, gait: { lambda: 0.35, period: 3.2 } },
    palette: pal({ body: '#a14c34', back: '#7c3626', belly: '#e2b49c', pattern: '#5a241a', marking: '#ead2c0', flesh: '#d89a84', eye: '#c9a04c', pupil: '#0a0806' }),
    paint: (o) => {
      if (o.part === 'arm') {
        // two rows of suckers beneath, cream with pinker rims
        if (Math.sin(o.a) < -0.4) return Math.cos(o.u * 24 * TAU) > 0.3 ? 'belly' : 'flesh';
        return spot(o, 0.012, 0.22, 3) ? 'marking' : o.n(6, 1) > 0.12 ? 'back' : 'body';
      }
      if (o.part === 'web') return o.n(9) > 0.1 ? 'back' : 'body';
      // head and mantle: reddish brown, a net of darker grooves between the skin's folds and pale papillae
      if (net(o, 0.035, 0.07, 5)) return 'pattern';
      if (spot(o, 0.02, 0.2, 7)) return 'marking';
      return o.n(5, 2) > 0.12 ? 'back' : 'body';
    },
  },
  // (V: the mantle and head; the arms add a third)
  cuttlefish: {
    label: 'Common cuttlefish', plan: 'octopus', length: 0.19, move: 'swim', clips: ['alert', 'peck'],
    T: {
      cuttle: true, y0: 0.13, eye: 0.05, armLen: 0.36, fin: { from: 0.28, w: 0.075 }, gloss: 0.5, alpha: { accent: 0.85, marking: 0.92 },
      // [s, half-width, top half-height, bottom half-height] from the arm crown back to the mantle's rounded end
      mantle: [[0, 0.1, 0.075, 0.065], [0.08, 0.13, 0.095, 0.08], [0.16, 0.135, 0.1, 0.08], [0.22, 0.12, 0.085, 0.07], [0.28, 0.165, 0.1, 0.08], [0.45, 0.185, 0.11, 0.085], [0.65, 0.18, 0.105, 0.08], [0.85, 0.13, 0.08, 0.06], [1, 0.05, 0.04, 0.03]],
      gait: { lambda: 0.8, period: 1.2 },
    },
    palette: pal({ body: '#b08a64', back: '#7a5638', belly: '#ece2d2', pattern: '#2e2014', marking: '#f2ece0', accent: '#c8a878', eye: '#b8b870', tentacle: '#d8b8a0', flesh: '#e8d0c0' }),
    paint: (o) => {
      if (o.part === 'fin') return o.v < 0.25 ? 'marking' : 'accent';
      if (o.part === 'tentacle') return 'tentacle';
      if (o.part === 'arm') return Math.sin(o.a) < -0.3 ? 'belly' : Math.abs(Math.cos(o.a)) < 0.25 && o.u < 0.7 ? 'accent' : spot(o, 0.02, 0.2, 5) ? 'marking' : 'body';
      const up = Math.sin(o.a);
      if (up < -0.25) return 'belly';
      if (o.part === 'head') return spot(o, 0.03, 0.2, 2) ? 'marking' : up > 0.3 && o.n(8) > 0.15 ? 'back' : 'body';
      // the mantle's back: mottled, with fine wavy cross-bands (bold zebra stripes when a male displays), white
      // flecks, and a pale line along the fin's base
      if (Math.abs(Math.cos(o.a)) > 0.9 && up < 0.25) return 'marking';
      if (Math.sin(o.P.z / (0.014 * o.V) + 1.2 * Math.sin(o.P.x / (0.035 * o.V)) + o.n(6) * 3) > 0.45 && Math.abs(Math.cos(o.a)) < 0.8) return 'back';
      if (spot(o, 0.022, 0.16, 4)) return 'marking';
      return o.n(9, 1) > 0.25 ? 'pattern' : o.n(5, 2) > 0.1 ? 'back' : 'body';
    },
  },
  // (V: the shell's diameter)
  nautilus: {
    label: 'Chambered nautilus', plan: 'nautilus', length: 0.2, move: 'swim', clips: ['alert', 'peck'],
    T: { r: 0.317, grow: 3, turns: 1.05, cirri: 90, eye: 0.035, gloss: 0.8, gait: { lambda: 0.6, period: 1.6 } },
    palette: pal({ shell: '#f0e8d6', shell2: '#b5602e', pattern: '#2e2620', body: '#9a5a34', back: '#6e3c22', marking: '#eadcc4', tentacle: '#e8d6bc', flesh: '#d4a888', eye: '#3a3028' }),
    paint: (o) => {
      if (o.part === 'shell') {
        // flame stripes radiating from the umbilicus over the flanks, broadening toward the venter, on all but the
        // last quarter of the body whorl; the umbilicus darkened by its callus
        if (Math.cos(o.a) < -0.94 && o.th > -TAU) return 'pattern';
        const fade = sstep(-1.6, -2.6, o.th), wide = 0.5 + 0.5 * Math.cos(o.a);
        return Math.sin(o.th * 4.4 + 1.1 * Math.cos(o.a) + 0.5 * Math.sin(o.a * 2) + 1.2 * o.n(5)) > lerp(1.01, 0.55 - 0.45 * wide, fade) ? 'shell2' : 'shell';
      }
      if (o.part === 'hood') return spot(o, 0.05, 0.3, 3) ? 'marking' : o.n(6) > 0.1 ? 'back' : 'body';
      return 'flesh';
    },
  },
  /* ── sea slugs ── */
  // (V: head to tail; it floats upside down at the surface, its blue foot uppermost)
  'blue-dragon': {
    label: 'Blue dragon', plan: 'slug', length: 0.03, move: 'swim', clips: ['alert'], surface: true,
    T: {
      body: [[0, 0.06, 0.05, 0.05, -0.04], [0.08, 0.1, 0.07, 0.07, -0.05], [0.2, 0.11, 0.075, 0.075, -0.05], [0.35, 0.1, 0.07, 0.07, -0.05], [0.55, 0.075, 0.055, 0.055, -0.04], [0.75, 0.05, 0.04, 0.04, -0.03], [1, 0.012, 0.012, 0.012, -0.01]],
      nt: 2, nb: 2, rhino: { s: 0.06, len: 0.05, r: 0.012, out: 0.4, fwd: 0.3 }, gloss: 0.45,
      cerata: { r: 0.012, groups: [[0.18, 9, 0.22], [0.36, 7, 0.17], [0.52, 6, 0.13], [0.66, 4, 0.09]] },
      gait: { lambda: 0.5, period: 3 },
    },
    palette: pal({ body: '#2f6fbd', back: '#2f6fbd', belly: '#aebfd0', pattern: '#16285a', marking: '#e8eef8', accent: '#5c9ae0', tentacle: '#3a78c8', tip: '#1a2856' }),
    paint: (o) => {
      if (o.part === 'ceras') return o.u > 0.75 ? 'tip' : o.u < 0.25 ? 'pattern' : 'tentacle';
      if (o.part === 'rhino') return 'accent';
      // the foot (uppermost) blue with a dark stripe down its middle and a silver edge; the back (beneath) silvery
      const up = Math.sin(o.a);
      if (up < -0.3) return 'belly';
      if (up < 0.15) return 'marking';
      return Math.abs(Math.cos(o.a)) < 0.18 ? 'pattern' : 'body';
    },
  },
  // (V: head to tail, crawling)
  'sea-hare': {
    label: 'California sea hare', plan: 'slug', length: 0.3, skin: ['toad-skin', 0.8], move: 'walk', clips: ['alert', 'peck'],
    T: {
      body: [[0, 0.05, 0.05, 0.04], [0.06, 0.08, 0.07, 0.05], [0.15, 0.1, 0.08, 0.06], [0.3, 0.15, 0.13, 0.07], [0.5, 0.17, 0.16, 0.08], [0.7, 0.14, 0.13, 0.07], [0.88, 0.08, 0.07, 0.05], [1, 0.03, 0.03, 0.03]],
      nt: 2.2, nb: 3.2, bumpy: true, rhino: { s: 0.14, len: 0.1, r: 0.02, out: 0.35, fwd: -0.15 }, oral: { len: 0.09, w: 0.06 }, parapodia: { from: 0.28, to: 0.9, h: 0.1 }, gloss: 0.55,
      gait: { lambda: 0.15, period: 4 },
    },
    palette: pal({ body: '#7a4c3c', back: '#5e3a2e', belly: '#a3826c', pattern: '#3a2218', marking: '#d6c2aa', accent: '#8a5a68' }),
    paint: (o) => {
      // reddish to olive brown, finely spotted pale and netted darker; the flaps' edges dark
      if (o.part === 'parapodium' && o.v > 0.92) return 'pattern';
      if (spot(o, 0.02, 0.16, 6)) return 'marking';
      if (net(o, 0.06, 0.08, 2)) return 'pattern';
      if (o.part === 'body' && Math.sin(o.a) < -0.5) return 'belly';
      return o.n(6) > 0.1 ? 'back' : o.n(3, 1) > 0.15 ? 'accent' : 'body';
    },
  },
  /* ── clams and lamp shells ── */
  // (V: the shell's length)
  'giant-clam': {
    label: 'Giant clam', plan: 'bivalve', length: 0.85, clips: ['alert'],
    T: { h: 0.42, folds: 5, gape: 0.17, bowl: 0.3, rib: 0.12, bulge: 0.1, gloss: 0.5 },
    palette: pal({ shell: '#e6decb', shell2: '#cbbd9e', body: '#6e7244', back: '#4c5434', pattern: '#2e3a30', marking: '#4eb4c4', accent: '#c9a64e', mouth: '#2a2622', flesh: '#8a8a58' }),
    paint: (o) => {
      if (o.part === 'valve') return o.face < 0 ? 'shell' : Math.sin(o.u * 60 + o.n(6) * 3) > 0.6 ? 'shell2' : 'shell';
      if (o.part === 'siphon') return o.u > 0.85 ? 'mouth' : 'back';
      if (o.part === 'mantle') {
        // olive-brown and gold, scattered with iridescent blue-green rings
        if (spot(o, 0.025, 0.22, 3)) return 'marking';
        if (spot(o, 0.025, 0.32, 3)) return 'pattern';
        return o.n(7) > 0.12 ? 'accent' : o.n(4, 1) > 0 ? 'back' : 'body';
      }
      return 'flesh';
    },
  },
  // (V: the shell's width)
  'lamp-shell': {
    label: 'Lamp shell', plan: 'bivalve', length: 0.035, clips: ['alert'],
    T: { brachiopod: true, ribs: 22, gloss: 0.5 },
    palette: pal({ shell: '#c9825e', shell2: '#a4583c', flesh: '#d9bda4', tentacle: '#efe2d4' }),
    paint: (o) => (o.part === 'valve' ? (Math.cos(o.v * 22 * TAU) > 0.3 || Math.sin(o.u * 30) > 0.85 ? 'shell2' : 'shell') : 'flesh'),
  },
  /* ── jellies ── */
  // (V: the bell's diameter)
  'moon-jellyfish': {
    label: 'Moon jellyfish', plan: 'medusa', length: 0.28, move: 'swim', clips: ['alert', 'peck'],
    T: { bellH: 0.16, lift: 0.5, thick: 0.05, oral: 0.35, fringe: 120, tent: 0.12, gloss: 0.35, alpha: { jelly: 0.28, marking: 0.5, tip: 0.7, gonad: 0.9 }, gait: { lambda: 0.4, period: 2 } },
    palette: pal({ jelly: '#d6e4ee', body: '#d6e4ee', gonad: '#a868b4', marking: '#eef4fa', tentacle: '#e6ecf2', tip: '#c8d4e4' }),
    paint: (o) => {
      if (o.part === 'bell') {
        // clear jelly; the radial canals and the ring canal round the rim faintly white
        if (o.v > 0.97) return 'tip';
        if (o.v > 0.92 && o.v < 0.945) return 'marking';
        return o.v > 0.3 && Math.abs(fract(o.a / TAU * 16 + 0.5) - 0.5) < 0.03 ? 'marking' : 'jelly';
      }
      if (o.part === 'oral') return Math.abs(Math.cos(o.a)) > 0.85 ? 'marking' : 'jelly';
      return 'jelly';
    },
  },
  // (V: the float's length)
  'portuguese-man-o-war': {
    label: "Portuguese man o' war", plan: 'medusa', length: 0.25, move: 'swim', clips: ['alert', 'peck'], surface: true,
    T: { float: { y: 0 }, tentacles: 8, tentLen: 1.6, gloss: 0.35, ref: 1.8, alpha: { jelly: 0.55, accent: 0.75, accent2: 0.65 }, gait: { lambda: 0.3, period: 4 } },
    palette: pal({ jelly: '#9cc4ee', accent: '#d070c0', accent2: '#9a88e0', tentacle: '#3a4aa8', tip: '#2a3a8a', flesh: '#7a6ac8' }),
    paint: (o) => {
      // the float clear blue shading to violet on top, its crest edged pink; the polyps and fishing tentacles deep blue
      if (o.part === 'float') return Math.sin(o.a) > 0.55 || o.n(3) > 0.25 ? 'accent2' : 'jelly';
      if (o.part === 'sail') return o.v > 0.8 ? 'accent' : o.v > 0.4 ? 'accent2' : 'jelly';
      if (o.part === 'polyp') return o.u > 0.8 ? 'tentacle' : 'flesh';
      return o.u > 0.7 ? 'tip' : 'tentacle';
    },
  },
  // (V: the body's height)
  'sea-walnut': {
    label: 'Sea walnut', plan: 'medusa', length: 0.07, move: 'swim', clips: ['alert', 'peck'],
    T: { ctenophore: true, lift: 0.1, gloss: 0.35, alpha: { jelly: 0.16, tip: 0.1, marking: 0.35, accent: 0.9, accent2: 0.9, gonad: 0.35 }, gait: { lambda: 0.5, period: 2 } },
    palette: pal({ jelly: '#dde8ec', body: '#dde8ec', tip: '#e2ecf0', marking: '#f2f7f9', accent: '#50c8e6', accent2: '#e070cc', gonad: '#d8c89e' }),
    paint: (o) => {
      // clear; the comb rows' beating plates split the light into rainbow colours
      if (o.part === 'comb') { const k = Math.floor(o.u * 40) % 4; return k === 0 ? 'accent' : k === 2 ? 'accent2' : 'jelly'; }
      if (o.part === 'lobe') return o.v > 0.94 ? 'marking' : 'tip';
      // the gut and its canals faintly milky inside the clear body
      return o.u > 0.95 ? 'marking' : Math.abs(Math.cos(o.a)) < 0.12 && o.u > 0.25 && o.u < 0.8 ? 'gonad' : 'jelly';
    },
  },
  /* ── anemones and corals ── */
  // (V: the crown's span)
  'rose-anemone': {
    label: 'Bubble-tip anemone', plan: 'polyp', length: 0.18, clips: ['alert', 'peck'],
    T: { disc: 0.3, col: 0.22, colR: 0.17, foot: 0.2, gloss: 0.5, tent: { n: 90, len: 0.3, r: 0.024, bulb: 1.1, nipple: 0.6, inner: 0.3, droop: 0.35, seg: 10, rad: 6 } },
    palette: pal({ body: '#9c4a3a', flesh: '#c0485a', tentacle: '#d25262', tip: '#a8203c', marking: '#f4dce0', mouth: '#5a1626', pattern: '#8a2a3c' }),
    paint: (o) => {
      // rose tentacles, each with a white band below its swollen tip; the column red-brown, the disc rose with faint
      // lines running in to the mouth
      if (o.part === 'tentacle') return o.u > 0.9 ? 'tip' : o.u > 0.8 && o.u < 0.86 ? 'marking' : 'tentacle';
      if (o.v < 0.6) return o.v < 0.12 || o.n(6) > 0.2 ? 'pattern' : 'body';
      if (o.v > 0.96) return 'mouth';
      return Math.abs(fract(o.a / TAU * 24) - 0.5) > 0.44 ? 'pattern' : 'flesh';
    },
  },
  // (V: the oral disc's span)
  'magnificent-anemone': {
    label: 'Magnificent sea anemone', plan: 'polyp', length: 0.5, clips: ['alert', 'peck'],
    T: { disc: 0.42, col: 0.18, colR: 0.3, foot: 0.3, wavy: 0.05, gloss: 0.5, tent: { n: 180, len: 0.12, r: 0.018, inner: 0.25, innerLen: 0.6, droop: 0.15, seg: 4, rad: 6 } },
    palette: pal({ body: '#b0287a', flesh: '#9a925e', tentacle: '#b9ad6c', tip: '#e6dfa6', mouth: '#4c3a26', pattern: '#8a1f5e', marking: '#d8cf98' }),
    paint: (o) => {
      // finger-like tentacles, sand-green with pale tips, over a brilliant magenta column
      if (o.part === 'tentacle') return o.u > 0.82 ? 'tip' : 'tentacle';
      if (o.v < 0.7) return o.n(5) > 0.22 ? 'pattern' : 'body';
      if (o.v > 0.97) return 'mouth';
      return o.n(9) > 0.15 ? 'marking' : 'flesh';
    },
  },
  // (V: the colony's height)
  'pulsing-xenia': {
    label: 'Pulsing xenia', plan: 'polyp', length: 0.12, clips: ['alert'],
    T: { xenia: { base: 0.3, stalks: 5, spread: 0.18, h: 0.5, stalkR: 0.045, polyps: 9, polyp: 0.06, polypR: 0.018, tent: 0.12, tentW: 0.012 }, gloss: 0.75 },
    palette: pal({ body: '#ddd3c2', flesh: '#e6ddd0', tentacle: '#c9ccdc', tip: '#eff1f7', pattern: '#b4aa92', marking: '#f4f0ea' }),
    paint: (o) => {
      // pale stalks; the tentacles' pinnules paler along their edges
      if (o.part === 'xtent') return Math.abs(Math.cos(o.a)) > 0.7 || fract(o.u * 7) < 0.35 ? 'tip' : 'tentacle';
      if (o.part === 'polyp') return 'flesh';
      if (o.part === 'base') return 'pattern';
      return o.n(8) > 0.18 ? 'pattern' : 'body';
    },
  },
  // (V: the colony's span)
  'staghorn-coral': {
    label: 'Staghorn coral', plan: 'coral', length: 0.5, skin: ['star-coral', 0.4], still: true,
    T: { form: 'branching', trunks: 7, seg: 0.15, r: 0.026, depth: 5, fork: 0.6, rise: 0.25, gloss: 0.95 },
    palette: pal({ body: '#b38b55', back: '#8c6a3c', marking: '#e6d8b8', pattern: '#6e4e2c', tip: '#f2eadb' }),
    paint: (o) => {
      // golden brown, the growing tips pale; the radial corallites as pale-rimmed pores
      if (o.tip && o.u > 0.82) return 'tip';
      const k = 0.012 * o.V, [f1] = worley(o.P.x / k, o.P.y / k, o.P.z / k, 3);
      return f1 < 0.18 ? 'pattern' : f1 < 0.32 ? 'marking' : o.n(6) > 0.15 ? 'back' : 'body';
    },
  },
  // (V: the dome's span)
  'brain-coral': {
    label: 'Grooved brain coral', plan: 'coral', length: 0.45, skin: ['star-coral', 0.3], still: true,
    T: { form: 'brain', h: 0.5, gloss: 1, ref: 1 },
    palette: pal({ marking: '#e4cc66', body: '#cdab46', back: '#a88834', pattern: '#5a4420', belly: '#b8a070' }),
    paint: (o) => {
      // yellow ridges with a dark groove down each valley between them, about 1.5 cm apart, meandering over the dome:
      // a wave across the dome (laid out flat from its crown, so the spacing is even all over it) bent about by noise
      if (o.face > 0) return 'belly';
      const a = o.v * TAU, x = o.arc * Math.cos(a), z = o.arc * Math.sin(a);
      const c = Math.abs(Math.sin((x * 0.8 + z * 0.6) / (0.0105 * o.V) + 40 * o.n(3.5) + 14 * o.n(7, 1)));
      return c < 0.3 ? 'marking' : c < 0.62 ? 'body' : c > 0.88 ? 'pattern' : 'back';
    },
  },
  // (V: the table's span)
  'table-coral': {
    label: 'Table coral', plan: 'coral', length: 0.6, skin: ['star-coral', 0.4], still: true,
    T: { form: 'table', stalk: 0.22, stalkR: 0.06, th: 0.035, dish: 0.06, branchlets: 300, twig: 0.035, twigR: 0.008, gloss: 0.95 },
    palette: pal({ body: '#8b8a5a', back: '#6a6a42', belly: '#b8a882', tip: '#d9e1d2', marking: '#c4c49c', pattern: '#5a5a38' }),
    paint: (o) => {
      if (o.part === 'twig') return o.u > 0.7 ? 'tip' : 'body';
      if (o.part === 'stalk') return o.n(6) > 0.1 ? 'pattern' : 'belly';
      // olive above, finely flecked; paler beneath, its fused branches radiating to the rim
      if (o.face > 0) return Math.abs(fract(o.a / TAU * 60) - 0.5) > 0.4 ? 'marking' : 'belly';
      return o.face === 0 ? 'back' : o.n(14) > 0.15 ? 'back' : 'body';
    },
  },
  /* ── sea stars, urchins and sea cucumbers ── */
  // (V: the span from arm tip to arm tip)
  'ochre-sea-star': {
    label: 'Ochre sea star', plan: 'star', length: 0.25, skin: ['starfish-skin', 1], move: 'walk', clips: ['alert', 'peck'],
    T: { arms: 5, disc: 0.14, armW0: 0.085, armW1: 0.032, flat: 0.32, arch: 1.05, armVar: 0.05, spines: { n: 220, disc: 20, len: 0.016, r: 0.007, club: true, spread: 1.0 }, feet: 18, gloss: 0.85, gait: { lambda: 0.12, period: 4 } },
    palette: pal({ body: '#c56a2c', back: '#a4521f', belly: '#e0b070', pattern: '#8a3f18', marking: '#f2e6d6', flesh: '#e8c088' }),
    paint: (o) => {
      if (o.part === 'spine') return 'marking';
      if (o.part === 'foot') return 'flesh';
      if ((o.part === 'arm' && Math.sin(o.a) < -0.2) || (o.part === 'disc' && o.v > 0.72)) return 'belly';
      // orange, the white spines set in a net of pale ridges, the skin gills (papulae) dark between them
      if (net(o, 0.05, 0.06, 4)) return 'marking';
      return spot(o, 0.012, 0.2, 8) ? 'pattern' : o.n(8) > 0.15 ? 'back' : 'body';
    },
  },
  'crown-of-thorns-starfish': {
    label: 'Crown-of-thorns starfish', plan: 'star', length: 0.35, skin: ['starfish-skin', 1.2], move: 'walk', clips: ['alert', 'peck'],
    T: { arms: 15, disc: 0.26, armW0: 0.045, armW1: 0.012, flat: 0.3, arch: 1.1, armVar: 0.1, spines: { n: 320, disc: 60, len: 0.09, r: 0.009, taper: 0.9, club: false, spread: 1.2 }, gloss: 0.75, gait: { lambda: 0.12, period: 4 } },
    palette: pal({ body: '#6e5e86', back: '#54466a', belly: '#c8a68e', pattern: '#3a2c3e', accent: '#d24a36', marking: '#e0b47c', flesh: '#d8b898' }),
    paint: (o) => {
      // venomous spines, pale at the base and red-tipped, over a grey-violet body blotched red
      if (o.part === 'spine') return o.u > 0.62 ? 'accent' : o.u > 0.35 ? 'marking' : 'body';
      if ((o.part === 'arm' && Math.sin(o.a) < -0.2) || (o.part === 'disc' && o.v > 0.72)) return 'belly';
      return spot(o, 0.03, 0.25, 2) ? 'accent' : o.n(7) > 0.15 ? 'back' : o.n(4, 1) > 0.2 ? 'pattern' : 'body';
    },
  },
  // (V: the span over the spines)
  'purple-sea-urchin': {
    label: 'Purple sea urchin', plan: 'urchin', length: 0.1, move: 'walk', clips: ['alert', 'peck'],
    T: { test: 0.3, flat: 0.55, spineN: 260, spineLen: 0.2, spineR: 0.012, feet: 30, feetLen: 0.28, gloss: 0.5, gait: { lambda: 0.1, period: 4 } },
    palette: pal({ body: '#3c2648', pattern: '#2a1a34', marking: '#6c4a7c', accent: '#6a3c8c', tip: '#8a5aa8', flesh: '#b07ab4', shell: '#efe6dc' }),
    paint: (o) => {
      if (o.part === 'spine') return o.u > 0.7 ? 'tip' : 'accent';
      if (o.part === 'foot') return o.u > 0.9 ? 'pattern' : 'flesh';
      // the test dark violet, the tubercles the spines turn on paler
      return spot(o, 0.03, 0.22, 4) ? 'marking' : 'body';
    },
  },
  // (V: its length, stretched out)
  'sea-cucumber': {
    label: 'Black sea cucumber', plan: 'cucumber', length: 0.25, skin: ['toad-skin', 0.8], move: 'walk', clips: ['alert', 'peck'],
    T: {
      body: [[0, 0.06, 0.06, 0.04], [0.06, 0.1, 0.09, 0.05], [0.2, 0.12, 0.11, 0.055], [0.5, 0.13, 0.12, 0.06], [0.8, 0.12, 0.11, 0.055], [0.94, 0.09, 0.08, 0.05], [1, 0.05, 0.05, 0.035]],
      mouth: { n: 20, r: 0.04, len: 0.06, stalk: 0.006, mop: 0.015 }, gloss: 0.8, gait: { lambda: 0.08, period: 5 },
    },
    palette: pal({ body: '#1c1c1c', back: '#141414', belly: '#2e2a26', sand: '#c8b998', pattern: '#0a0a0a', flesh: '#3a3530', tentacle: '#3a3a38', marking: '#8a7e6a' }),
    paint: (o) => {
      if (o.part === 'oral') return 'tentacle';
      const up = Math.sin(o.a);
      if (up < -0.45) return 'belly';
      // black under a fine dusting of the sand it rolls in, which leaves round bare spots in a row along each side of
      // the back; the flanks only lightly dusted
      const k = fract(o.s * 7 + 0.25) - 0.5, c = Math.abs(Math.cos(o.a)) - 0.32;
      if (up > 0.15 && (k / 0.14) ** 2 + (c / 0.16) ** 2 < 1) return 'body';
      return o.n(30) + 0.25 * up - 0.1 > 0.05 ? 'sand' : o.n(12, 1) > 0.25 ? 'marking' : 'body';
    },
  },
  /* ── sponges ── */
  // (V: its height)
  'barrel-sponge': {
    label: 'Giant barrel sponge', plan: 'sponge', length: 0.7, skin: ['natural-sponge', 1.5], still: true,
    T: { barrel: [[0, 0, 0.01], [0.06, 0.3, 0], [0.12, 0.38, 0.04], [0.35, 0.42, 0.35], [0.58, 0.49, 0.74], [0.66, 0.5, 0.86], [0.7, 0.45, 0.9], [0.74, 0.39, 0.86], [0.85, 0.34, 0.5], [0.95, 0.26, 0.22], [1, 0, 0.2]], lipV: 0.7, ridges: 0.07, ridgeN: 20, lip: 0.025, gloss: 1 },
    palette: pal({ body: '#a65d48', back: '#8a4a38', belly: '#c98f72', pattern: '#5a2e24', marking: '#c87a5e' }),
    paint: (o) => {
      // reddish brown and craggy outside, its pores dark; the cavity paler, with the dark mouths of the outflow canals
      const k = 0.02 * o.V, [f1] = worley(o.P.x / k, o.P.y / k, o.P.z / k, 5);
      if (o.v > 0.72) return f1 < 0.2 ? 'pattern' : 'belly';
      return f1 < 0.12 ? 'pattern' : o.n(10) > 0.15 ? 'back' : o.n(4, 1) > 0.2 ? 'marking' : 'body';
    },
  },
  'venus-flower-basket': {
    label: "Venus' flower basket", plan: 'sponge', length: 0.22, still: true,
    T: { basket: { foot: 0.1, r: 0.11, flare: 0.45, bend: 0.06, ridges: 3, twist: 0.8, tuft: 40, spread: 0.12 }, gloss: 0.4, alpha: { shell: 0.92, marking: 0.85, tip: 0.8 } },
    palette: pal({ shell: '#efebdd', jelly: '#dfe6e0', marking: '#f6f4ec', tip: '#e6e0cc' }),
    paint: (o) => {
      if (o.part === 'lattice') {
        // a square grid of glass struts, every other cell crossed by diagonals; the holes between open
        const x = o.v * 22, y = o.u * 26, fx = fract(x), fy = fract(y), w = 0.09;
        if (fx < w || fx > 1 - w || fy < w || fy > 1 - w) return 'shell';
        if ((Math.floor(x) + Math.floor(y)) % 2 === 0 && (Math.abs(fx - fy) < w * 0.8 || Math.abs(fx + fy - 1) < w * 0.8)) return 'marking';
        return 'hole';
      }
      if (o.part === 'sieve') return Math.abs(fract(o.v * 6) - 0.5) > 0.4 || Math.abs(fract(o.a / TAU * 20) - 0.5) > 0.38 ? 'shell' : 'hole';
      return o.part === 'tuft' && o.u > 0.6 ? 'tip' : 'shell';
    },
  },
  'glass-rope-sponge': {
    label: 'Glass rope sponge', plan: 'sponge', length: 0.45, clips: [],
    T: { rope: { stalk: 0.62, strands: 9, twist: 1.4, r: 0.028, strandR: 0.01, zoanthids: 26, bodyR: 0.16, bodyH: 0.34 }, gloss: 0.95, alpha: { shell: 0.8 } },
    palette: pal({ body: '#c2bcae', shell: '#eef2f2', tip: '#d6d2c6', accent: '#a8703e', marking: '#8e8778' }),
    paint: (o) => {
      if (o.part === 'rope') return 'shell';
      if (o.part === 'zoanthid') return o.u > 0.85 ? 'marking' : 'accent';
      // pale grey, a fine mesh of spicule bundles over it
      return net(o, 0.04, 0.05, 3) ? 'marking' : o.n(10) > 0.15 ? 'tip' : 'body';
    },
  },
  /* ── tube-dwellers ── */
  // (V: the tube's height above the sand and the crown)
  'peacock-worm': {
    label: 'Peacock worm', plan: 'tube', length: 0.12, clips: ['alert', 'peck'],
    T: { tubeH: 0.65, tubeR: 0.05, crown: { n: 36, len: 0.38, w: 0.09, spread: 0.6 }, gloss: 0.95 },
    palette: pal({ body: '#8a7860', back: '#6c5c48', marking: '#f0e8dc', pattern: '#6a2e4e', accent: '#c8783a', mouth: '#3a2420' }),
    paint: (o) => {
      if (o.part === 'radiole') {
        // a banded stem with pinnules either side; the water shows between them
        const band = Math.floor(o.u * 9) % 3, z = band === 0 ? 'pattern' : band === 1 ? 'marking' : 'accent';
        if (Math.abs(o.v - 0.5) < 0.07) return z;
        return fract(o.u * 46) < 0.42 ? z : 'hole';
      }
      if (o.part === 'collar') return 'mouth';
      return o.n(12) > 0.12 ? 'back' : 'body';
    },
  },
  // (V: the span of the clump)
  'horseshoe-worm': {
    label: 'Horseshoe worm', plan: 'tube', length: 0.05, clips: ['alert'],
    T: { phoronid: { n: 14, h: 0.32, r: 0.022, tent: 24, lr: 0.05, tl: 0.1, tr: 0.005 }, gloss: 0.85 },
    palette: pal({ body: '#857f72', back: '#6a665c', shell: '#c8b89c', tentacle: '#f1ece2', tip: '#fbf8f2', pattern: '#5a564e' }),
    paint: (o) => {
      if (o.part === 'ptent') return o.u > 0.8 ? 'tip' : 'tentacle';
      if (o.part === 'tube') return o.n(30) > 0.15 ? 'sand' : 'shell';
      return o.n(9) > 0.1 ? 'back' : o.n(25, 1) > 0.2 ? 'pattern' : 'body';
    },
  },
  // (V: the tuft's height)
  'moss-animal': {
    label: 'Moss animal', plan: 'tube', length: 0.08, clips: [],
    T: { bryozoan: { stems: 4, seg: 0.17, w: 0.014, depth: 5 }, gloss: 0.85 },
    palette: pal({ body: '#7a3a3c', back: '#5c2a2e', marking: '#e8dcd0', pattern: '#4a2024', tip: '#a2585a' }),
    paint: (o) => {
      // two rows of boxed zooids along each flat branch, a few white brood chambers at the tips
      if (o.tip && o.u > 0.75) return spot(o, 0.02, 0.35, 2) ? 'marking' : 'tip';
      return fract(o.u * 8 + (Math.cos(o.a) > 0 ? 0.5 : 0)) < 0.12 ? 'pattern' : Math.abs(Math.sin(o.a)) > 0.7 ? 'back' : 'body';
    },
  },
  /* ── worms ── */
  // (V: the span of the heap; the worm itself is many metres long)
  'ribbon-worm': {
    label: 'Bootlace worm', plan: 'worm', length: 0.2, move: 'walk', clips: ['alert'],
    T: { coil: 4.5, body: [[0, 0.012, 0.007, 0.007], [0.01, 0.02, 0.011, 0.011], [0.03, 0.022, 0.012, 0.012], [0.97, 0.022, 0.012, 0.012], [1, 0.012, 0.008, 0.008]], bones: 8, seg: 220, rad: 5, nb: 2.2, gloss: 0.4, gait: { lambda: 0.08, period: 5 } },
    palette: pal({ body: '#3a2418', back: '#2a1810', belly: '#5a3e2c', marking: '#8a6c4c', pattern: '#1a0e08' }),
    paint: (o) => {
      // dark chocolate brown with faint paler lines along it; the head with its slits
      if (o.s < 0.012 && Math.abs(Math.cos(o.a)) > 0.9) return 'pattern';
      return Math.abs(Math.sin(o.a * 3)) < 0.12 ? 'marking' : Math.sin(o.a) < -0.4 ? 'belly' : 'body';
    },
  },
  // (V: its length)
  'acorn-worm': {
    label: 'Acorn worm', plan: 'worm', length: 0.2, move: 'walk', clips: ['alert', 'peck'],
    T: {
      body: [[0, 0.004, 0.004, 0.004], [0.015, 0.03, 0.03, 0.03], [0.045, 0.038, 0.038, 0.036], [0.075, 0.03, 0.03, 0.028], [0.09, 0.014, 0.014, 0.014], [0.1, 0.036, 0.034, 0.03], [0.14, 0.038, 0.036, 0.032], [0.155, 0.03, 0.03, 0.028], [0.2, 0.034, 0.032, 0.028], [0.42, 0.036, 0.03, 0.028], [0.55, 0.03, 0.03, 0.026], [0.7, 0.024, 0.022, 0.02], [1, 0.012, 0.01, 0.01]],
      wings: { from: 0.2, to: 0.46, w: 0.05 }, bones: 6, seg: 60, gloss: 0.5, gait: { lambda: 0.1, period: 4 },
      // (the hepatic sacs: bumps along the back behind the genital wings)
      bump: (s, a) => (s > 0.47 && s < 0.66 ? 0.12 * Math.max(0, Math.sin(a)) * Math.max(0, Math.sin(s * 120)) : 0),
    },
    palette: pal({ flesh: '#e8cf8e', accent: '#d87436', body: '#c79d62', back: '#a07a48', accent2: '#7a6838', marking: '#e8b47c', pattern: '#6a4a2a' }),
    paint: (o) => {
      if (o.part === 'wing') return 'marking';
      // the cream proboscis, the orange collar, the trunk with a row of gill pores down each side of its back, then the
      // olive hepatic region and the tail
      const s = o.s;
      if (s < 0.09) return 'flesh';
      if (s < 0.155) return Math.abs(fract(s * 60) - 0.5) < 0.1 ? 'pattern' : 'accent';
      if (s < 0.45 && Math.sin(o.a) > 0.6 && Math.abs(Math.cos(o.a)) > 0.15 && fract(s * 90) < 0.4) return 'pattern';
      if (s > 0.47 && s < 0.66) return Math.sin(o.a) > 0 ? 'accent2' : 'back';
      return o.n(9) > 0.15 ? 'back' : 'body';
    },
  },
  'priapulid-worm': {
    label: 'Priapulid worm', plan: 'worm', length: 0.1, move: 'walk', clips: ['alert', 'peck'],
    T: {
      body: [[0, 0.05, 0.05, 0.05], [0.04, 0.07, 0.07, 0.07], [0.22, 0.075, 0.075, 0.075], [0.25, 0.06, 0.06, 0.06], [0.3, 0.085, 0.085, 0.08], [0.7, 0.1, 0.1, 0.09], [0.92, 0.08, 0.08, 0.075], [1, 0.04, 0.04, 0.04]],
      bones: 5, seg: 70, rad: 10, gloss: 0.6, scalids: { rows: 25, per: 7, to: 0.22, len: 0.03, r: 0.006 }, caudal: { len: 0.45, n: 40, r: 0.025 }, gait: { lambda: 0.1, period: 4 },
      // (the trunk's rings)
      bump: (s, a) => (s > 0.28 ? 0.05 * Math.max(0, Math.cos(s * 130)) ** 6 : 0),
    },
    palette: pal({ body: '#d6a888', back: '#bf8f70', belly: '#e2bea2', pattern: '#6a4232', flesh: '#e4c8b4', marking: '#efd8c8' }),
    paint: (o) => {
      if (o.part === 'scalid') return 'pattern';
      if (o.part === 'vesicle') return 'flesh';
      if (o.part === 'caudal') return 'body';
      if (o.s < 0.24) return Math.abs(fract(o.a / TAU * 25) - 0.5) < 0.12 ? 'back' : 'marking';
      return fract(o.s * 41) < 0.18 ? 'back' : 'body';
    },
  },
  'peanut-worm': {
    label: 'Peanut worm', plan: 'worm', length: 0.18, move: 'walk', clips: ['alert', 'peck'],
    T: { body: [[0, 0.025, 0.025, 0.025], [0.05, 0.028, 0.028, 0.028], [0.22, 0.032, 0.032, 0.032], [0.3, 0.06, 0.06, 0.058], [0.4, 0.075, 0.075, 0.07], [0.8, 0.075, 0.075, 0.07], [0.95, 0.05, 0.05, 0.048], [1, 0.02, 0.02, 0.02]], bones: 5, seg: 40, oral: { n: 14, at: 0, r: 0.022, len: 0.035, w: 0.01 }, gloss: 0.4, gait: { lambda: 0.1, period: 4 } },
    palette: pal({ body: '#c4a49c', back: '#a8867e', marking: '#e2d0cc', pattern: '#8a6a64', flesh: '#e0b8b0', accent: '#9ab8c8' }),
    paint: (o) => {
      if (o.part === 'oral' || o.s < 0.28) return 'flesh';
      // the trunk: a grid of muscle bands, long ones crossed by rings, with a pearly sheen
      const lng = Math.abs(fract(o.a / TAU * 30) - 0.5) < 0.08, ring = fract(o.s * 60) < 0.12;
      return lng || ring ? 'pattern' : o.n(5) > 0.2 ? 'accent' : 'body';
    },
  },
  // (V: its length, about 6 mm)
  'arrow-worm': {
    label: 'Arrow worm', plan: 'worm', length: 0.006, move: 'swim', clips: ['alert', 'peck'],
    T: {
      clear: true, body: [[0, 0.04, 0.035, 0.035], [0.06, 0.06, 0.05, 0.05], [0.12, 0.05, 0.045, 0.045], [0.4, 0.06, 0.05, 0.05], [0.75, 0.05, 0.045, 0.045], [0.95, 0.025, 0.02, 0.02], [1, 0.01, 0.01, 0.01]],
      bones: 5, seg: 30, rad: 8, fins: [[0.62, 0.86, 0.07]], tailFin: 0.09, hooks: { n: 8, r: 0.045, len: 0.08 }, gloss: 0.35, alpha: { jelly: 0.3, gonad: 0.75, marking: 0.5 }, gait: { lambda: 1, period: 0.6 },
    },
    palette: pal({ jelly: '#e4ecef', body: '#e4ecef', gonad: '#d8c088', marking: '#f4f8f8', accent: '#c89a50' }),
    paint: (o) => {
      if (o.part === 'hook') return 'accent';
      if (o.part === 'fin') return fract(o.v * 18) < 0.3 ? 'marking' : 'jelly';
      // clear, the gut a pale line down its middle
      return o.s > 0.15 && o.s < 0.85 && Math.abs(Math.cos(o.a)) < 0.25 ? 'gonad' : 'jelly';
    },
  },
  xenoturbella: {
    label: 'Xenoturbella', plan: 'worm', length: 0.03, move: 'walk', clips: ['alert'],
    T: {
      body: [[0, 0.08, 0.06, 0.05], [0.1, 0.14, 0.09, 0.07], [0.4, 0.16, 0.1, 0.07], [0.45, 0.15, 0.09, 0.065], [0.5, 0.16, 0.1, 0.07], [0.85, 0.13, 0.08, 0.06], [1, 0.05, 0.04, 0.03]],
      nb: 3, bones: 4, seg: 30, gloss: 0.6, gait: { lambda: 0.1, period: 4 },
      // (the ring furrow round its middle and the furrow along each side)
      bump: (s, a) => -0.12 * Math.exp(-(((s - 0.45) / 0.02) ** 2)) - 0.06 * Math.exp(-(Math.sin(a) ** 2) / 0.01),
    },
    palette: pal({ body: '#e6d2a8', back: '#d8c094', belly: '#ecdcbc', pattern: '#b89a6a', flesh: '#e8c0a8' }),
    paint: (o) => (Math.abs(o.s - 0.45) < 0.015 || Math.abs(Math.sin(o.a)) < 0.06 ? 'pattern' : Math.sin(o.a) < -0.4 ? 'belly' : o.n(7) > 0.15 ? 'back' : 'body'),
  },
};

/* ════════════════════════════════════════════════════════════════════════════
 *  CLIPS — samples are local rotations [x, y, z] (degrees; rest bones carry identity rotation), with positions (p)
 *  and scales (s) where a part draws in or stretches out. Jellies pulse, the rim snapping in and slowly relaxing;
 *  anemones' and fan worms' crowns sway with the surge, curl to the mouth to feed and draw in when alarmed; xenia's
 *  polyps open and close; octopus and sea star arms curl and reach; cuttlefish fins ripple; urchin spines row; worms and
 *  sea cucumbers crawl by waves of contraction running back along the body.
 * ════════════════════════════════════════════════════════════════════════════ */
/** Euler degrees (YXZ) of a rotation by deg about an axis. */
const rotE = (axis, deg) => qDeg(new THREE.Quaternion().setFromAxisAngle(axis.clone().normalize(), deg * DEG));
/** A rotation that raises (deg > 0) or lowers the outer end of a bone lying along the horizontal direction d. */
const liftE = (d, deg) => rotE(V3(-d.z, 0, d.x), deg);
/** Rotations applied in turn. */
const thenE = (...es) => { const q = new THREE.Quaternion(); for (const e of es) q.premultiply(degQ(e)); return qDeg(q); };
const setRot = (s, b, r) => { const v = s[b]; if (v && !Array.isArray(v)) v.r = r; else s[b] = r; };
const setScale = (s, b, k) => { const v = s[b]; if (!v) s[b] = { r: [0, 0, 0], s: k }; else if (Array.isArray(v)) s[b] = { r: v, s: k }; else v.s = k; };
/** A smooth 0 → 1 → 0 over [a, b] → [c, d]. */
const hold = (u, a, b, c, d) => sstep(a, b, u) * (1 - sstep(c, d, u));

function motionInfo(S, rig, L) {
  const has = Object.fromEntries(rig.list.map(e => [e.name, true]));
  return {
    V: S.V, S, T: S.T, plan: S.plan, L, has, bones: rig.list.map(e => e.name),
    rest: Object.fromEntries(rig.list.map(e => [e.name, (e.parent ? e.head.clone().sub(e.parent.head) : e.head.clone()).toArray()])),
    moving: ['Root'], scaled: [...(L.fists || []), ...(L.worms || []), ...(L.tentacleGroups || []), ...['Disc', 'Crown', 'Mouth', 'Mantle'].filter(b => has[b])],
  };
}

/** The crown's sectors sway with the surge one way and back, a ripple running round them; `close` (degrees) draws them in. */
function swaySectors(s, ph, amp, close = 0) {
  for (let k = 0; k < NSECT; k++) {
    const a = (k / NSECT) * TAU, d = V3(Math.cos(a), 0, Math.sin(a)), lean = 0.3 * Math.cos(a);
    s['TentA' + (k + 1)] = thenE(rotE(V3(0, 0, -1), 6 * amp * Math.sin(ph + lean)), liftE(d, 5 * amp * Math.sin(ph * 2 - a * 2) + close * 0.6));
    s['TentB' + (k + 1)] = thenE(rotE(V3(0, 0, -1), 9 * amp * Math.sin(ph - 0.6 + lean)), liftE(d, 7 * amp * Math.sin(ph * 2 - a * 2 - 0.8) + close));
  }
}
/** Feeding: the sectors facing forward curl in to the mouth and back. */
function feedSectors(s, k) {
  for (let i = 0; i < NSECT; i++) {
    const a = (i / NSECT) * TAU, d = V3(Math.cos(a), 0, Math.sin(a)), f = Math.max(0, d.z) * k;
    if (f > 0) { s['TentA' + (i + 1)] = thenE(s['TentA' + (i + 1)], liftE(d, 30 * f)); s['TentB' + (i + 1)] = thenE(s['TentB' + (i + 1)], liftE(d, 55 * f)); }
  }
}
/** A chain from front to back bent into world yaw/pitch angles (degrees) taken at each bone's station. */
function bendChain(s, names, yawAt, pitchAt = () => 0) {
  let py = 0, pp = 0;
  names.forEach((b, i) => { const t = (i + 0.5) / names.length, y = yawAt(t), p = pitchAt(t); addRot(s, b, [p - pp, y - py, 0]); py = y; pp = p; });
}
/** Peristalsis: waves of contraction run back along a front-to-back chain (each bone's offset from its parent). */
function peristalsis(s, names, ph, amp, V) {
  names.forEach((b, i) => { if (!i) return; const w = Math.sin(ph - i * 1.1); setPos(s, b, [0, amp * 0.3 * V * Math.max(0, w), amp * V * w]); });
}

function octopusSample(info, name, u) {
  const T = info.T, L = info.L, s = {}, ph = u * TAU, V = info.V;
  if (T.cuttle) return cuttleSample(info, name, u);
  const arms = L.arms, n = arms.length, dirOf = (i) => { const th = ((i + 0.5) / n) * TAU; return V3(Math.sin(th), 0, Math.cos(th)); };
  // breathing: the mantle swells as water is drawn in over the gills, and falls as it jets out of the siphon
  setRot(s, 'Mantle', [-3 * Math.sin(ph * 3), 0, 0]); setScale(s, 'Mantle', 1 + 0.035 * Math.sin(ph * 3));
  if (name === 'walk') {
    // the arms reach out in turn round the crown, plant and pull; the body glides and bobs
    s.Root = { r: [0, 0, 0], p: [0, 0.02 * V * Math.abs(Math.sin(ph)), 0] };
    arms.forEach((ch, i) => {
      const d = dirOf(i), sx = Math.sign(d.x) || 1, w = Math.sin(ph - i * 0.8), reach = Math.max(0, w);
      ch.forEach((b, k) => { const t = k / (ch.length - 1); s[b] = thenE([0, -sx * 9 * w * (0.4 + t) * (1 - 0.6 * Math.abs(d.z)), 0], liftE(d, (k ? 10 * t : 4) * reach - 3 * t * (1 - reach))); });
    });
    s.Head = [2 * Math.sin(ph * 2), 3 * Math.sin(ph), 0];
    return s;
  }
  if (name === 'alert') {
    // arms drawn up round the body, the mantle raised and swollen
    s.Root = { r: [0, 0, 0], p: [0, 0.04 * V, 0] };
    setRot(s, 'Mantle', [-12, 0, 0]); setScale(s, 'Mantle', 1.08);
    s.Head = [-6, 0, 0];
    arms.forEach((ch, i) => { const d = dirOf(i); ch.forEach((b, k) => { s[b] = thenE([0, 6 * (k / 4) * (i % 2 ? 1 : -1), 0], liftE(d, (k ? 14 : 8) + 2 * Math.sin(ph * 4 + i))); }); });
    return s;
  }
  if (name === 'peck') {
    // the two front arms reach out over the prey and curl it back to the mouth beneath
    const reach = hold(u, 0, 0.3, 0.45, 0.8), curl = hold(u, 0.35, 0.55, 0.85, 1);
    s.Head = [-8 * reach, 0, 0];
    arms.forEach((ch, i) => {
      const d = dirOf(i);
      ch.forEach((b, k) => { s[b] = d.z > 0.6 ? thenE([0, -Math.sign(d.x) * 10 * reach, 0], liftE(d, (k ? 0 : 25 * reach) - 18 * curl * (k / 4))) : liftE(d, 3 * reach * Math.sin(ph + i)); });
    });
    return s;
  }
  // idle: the arm tips curl and uncurl, the head turns a little
  s.Head = [1.5 * Math.sin(ph), 3 * Math.sin(ph * 2 + 1), 0];
  arms.forEach((ch, i) => { const d = dirOf(i); ch.forEach((b, k) => { const w = k / (ch.length - 1); s[b] = thenE([0, 8 * w * Math.sin(ph + i * 1.7 + k * 0.8), 0], liftE(d, (2 + 10 * w * w) * Math.sin(ph * 2 + i * 2.1 + k * 0.6))); }); });
  return s;
}

function cuttleSample(info, name, u) {
  const L = info.L, s = {}, ph = u * TAU, V = info.V, swim = name === 'swim', beats = swim ? 3 : 2;
  // the fins: waves of ripples running back along each side
  for (const [sd, X] of SIDES) (L['fin' + X] || []).forEach((b, i) => { s[b] = [0, 0, sd * (swim ? 18 : 12) * Math.sin(ph * beats * 2 - i * 0.95)]; });
  s.Root = { r: [2 * Math.sin(ph * beats), 0, 0], p: [0, 0.012 * V * Math.sin(ph * beats), 0] };
  // the arms gently waving, or bunched and pointed ahead while it swims
  L.arms.forEach((ch, i) => ch.forEach((b, k) => { s[b] = [(k ? 4 : 2) * Math.sin(ph * 2 + i * 0.8 + k), (k ? 4 : 2) * Math.cos(ph * 2 + i + k) * (swim ? 0.3 : 1), 0]; }));
  if (name === 'alert') {
    // the first pair of arms raised high, the rest spread: a warning
    L.arms.forEach((ch, i) => { const a = ((i + 0.5) / 8) * TAU, spread = rotE(V3(-Math.sin(a), Math.cos(a), 0), 18); ch.forEach((b, k) => { s[b] = i === 1 || i === 2 ? [k ? -25 : -15, 0, 0] : thenE(s[b], k ? [0, 0, 0] : spread); }); });
  }
  if (name === 'peck') {
    // the two tentacles shoot out (stretching on their bones) to seize the prey with their clubs, and pull it back
    // to the spread arms
    const out = hold(u, 0.3, 0.4, 0.5, 0.8), open = hold(u, 0.2, 0.35, 0.6, 0.9);
    for (const ch of L.tentacles) ch.forEach((b, k) => { if (k) setPos(s, b, [0, 0, 0.32 * V * out]); });
    L.arms.forEach((ch, i) => { const a = ((i + 0.5) / 8) * TAU; ch.forEach((b, k) => { if (!k) s[b] = thenE(s[b], rotE(V3(-Math.sin(a), Math.cos(a), 0), 22 * open)); }); });
  }
  return s;
}

function nautilusSample(info, name, u) {
  const L = info.L, s = {}, ph = u * TAU, V = info.V, swim = name === 'swim', k = swim ? 3 : 2, jet = Math.sin(ph * k);
  // jetting: the body pumps in and out of the shell's mouth, the shell rocking with each pulse
  s.Root = { r: [(swim ? 3 : 1.2) * jet, 0, 0], p: [0, 0.01 * V * jet, 0] };
  setPos(s, 'Body', [0, 0, 0.012 * V * jet]);
  L.tentacleGroups.forEach((g, i) => { s[g] = [8 * Math.sin(ph * k + i * 1.3) + (swim ? 12 : 0), 10 * Math.sin(ph * 2 + i * 2.1) * (g.includes('L') ? 1 : -1), 0]; });
  if (name === 'alert') {
    // it draws back into the shell, the hood closing the mouth, the tentacles pulled in
    const k2 = hold(u, 0, 0.15, 0.75, 1);
    setPos(s, 'Body', [0, 0, -0.05 * V * k2]);
    L.tentacleGroups.forEach((g) => setScale(s, g, 1 - 0.55 * k2));
  }
  if (name === 'peck') {
    // the tentacles reach forward and close on the food
    const reach = hold(u, 0, 0.3, 0.5, 0.9), grab = hold(u, 0.3, 0.45, 0.7, 1);
    L.tentacleGroups.forEach((g, i) => { s[g] = [-14 * reach + 18 * grab, (g.includes('L') ? -1 : 1) * 12 * grab, 0]; });
  }
  return s;
}

function slugSample(info, name, u) {
  const T = info.T, L = info.L, s = {}, ph = u * TAU, V = info.V, ch = L.chain;
  if (T.cerata) {
    // the blue dragon drifts: its fans of cerata rise and fall, curling in when touched
    const k = name === 'swim' ? 2 : 1;
    T.cerata.groups.forEach((_, gi) => { for (const [sd, X] of SIDES) s['Cerata' + X + (gi + 1)] = [6 * Math.sin(ph * k + gi), 8 * sd * Math.sin(ph * k + gi * 0.9 + 1), sd * (name === 'alert' ? 30 : 10 * Math.sin(ph * k + gi * 1.3))]; });
    bendChain(s, ch, (t) => 6 * Math.sin(ph * k - t * 4));
    return s;
  }
  const walk = name === 'walk';
  if (walk) { peristalsis(s, ch, ph, 0.025, V); bendChain(s, ch, (t) => 8 * (1 - t) * Math.sin(ph - t * 3)); }
  else bendChain(s, ch, (t) => (name === 'peck' ? 0 : 5 * (1 - t) * Math.sin(ph + 1)), (t) => (name === 'peck' ? 14 * (1 - t) * Math.max(0, Math.sin(ph * 3)) : 0));
  // the parapodia breathe, opening and closing over the back (flaring wide when it is alarmed, as it inks)
  const open = name === 'alert' ? 25 + 5 * Math.sin(ph * 4) : 6 + 6 * Math.sin(ph * (walk ? 2 : 1));
  for (const [sd, X] of SIDES) {
    if (info.has['Parapodium' + X]) s['Parapodium' + X] = [0, 0, -sd * open];
    if (info.has['Rhino' + X]) s['Rhino' + X] = [8 * Math.sin(ph * 2 + sd), 0, sd * (name === 'alert' ? -15 : 6 * Math.sin(ph * 3 + sd))];
  }
  return s;
}

function bivalveSample(info, name, u) {
  const T = info.T, s = {}, ph = u * TAU;
  const close = name === 'alert' ? hold(u, 0, 0.12, 0.6, 1) : 0;
  if (T.brachiopod) {
    // the lamp shell gapes to feed and snaps shut, bending on its stalk
    s.DorsalValve = [-(3 + 2 * Math.sin(ph)) * (1 - close) + 4 * close, 0, 0];
    s.Pedicle = [2 * Math.sin(ph), 0, 3 * Math.cos(ph)];
    return s;
  }
  // the clam's mantle breathes in the gape; alarmed, it pulls in and the valves close on it
  for (const [sd, X] of SIDES) s['Valve' + X] = [0, 0, sd * (1.2 * Math.sin(ph) + 9 * close)];
  setScale(s, 'Mantle', 1 - 0.25 * close + 0.02 * Math.sin(ph * 2));
  setPos(s, 'Mantle', [0, -0.05 * info.V * close, 0]);
  return s;
}

function medusaSample(info, name, u) {
  const T = info.T, L = info.L, s = {}, ph = u * TAU, V = info.V;
  if (T.float) {
    // the man o' war rocks at the surface, its crest flexing in the wind; the fishing tentacles sway below and haul
    // their catch up to the feeding polyps
    s.Float = [3 * Math.sin(ph), 0, 5 * Math.sin(ph + 1)];
    s.Sail = [0, 0, 6 * Math.sin(ph * 2 + 0.5)];
    const pull = name === 'peck' ? hold(u, 0.15, 0.45, 0.7, 1) : name === 'alert' ? 0.8 : 0;
    L.tentacles.forEach((ch, i) => ch.forEach((b, k) => { s[b] = [(k ? 8 : 3) * Math.sin(ph + i * 1.9 + k * 0.7) - pull * 22, (k ? 6 : 2) * Math.sin(ph * 2 + i + k), (k ? 5 : 2) * Math.cos(ph + i * 0.7 + k)]; }));
    return s;
  }
  if (T.ctenophore) {
    // the comb jelly glides on its beating comb rows, its lobes flapping slowly (closing on prey)
    const k = name === 'swim' ? 2 : 1, shut = name === 'peck' ? hold(u, 0.2, 0.4, 0.6, 0.9) : name === 'alert' ? 0.7 : 0;
    for (const [sd, X] of SIDES) s['Lobe' + X] = [0, 0, sd * (10 * Math.sin(ph * k) - 25 * shut)];
    s.Root = { r: [3 * Math.sin(ph), 0, 2 * Math.cos(ph)], p: [0, 0.02 * V * Math.sin(ph * k), 0] };
    return s;
  }
  // the moon jelly's pulse: the rim snaps in (the first third of the beat) and slowly relaxes out again
  const pulses = name === 'alert' ? 4 : 2, str = name === 'idle' ? 0.6 : name === 'alert' ? 1.2 : 1;
  const beat = (x) => { const t = fract(x); return t < 0.3 ? sstep(0, 0.3, t) : 1 - sstep(0.3, 1, t); };
  const k = beat(u * pulses), lag = beat(u * pulses - 0.12);
  L.rims.forEach((b, i) => { const a = (i / L.rims.length) * TAU; s[b] = liftE(V3(Math.cos(a), 0, Math.sin(a)), -24 * str * k); });
  s.Root = { r: [0, 0, 0], p: [0, 0.05 * V * str * (lag - 0.5), 0] };
  const feed = name === 'peck' ? hold(u, 0.2, 0.5, 0.7, 1) : 0;
  L.oral.forEach((ch, i) => ch.forEach((b, j) => { const a = (i / 4) * TAU; s[b] = liftE(V3(Math.cos(a), 0, Math.sin(a)), (j + 1) * 5 * (lag - 0.5) * str + 25 * feed); }));
  return s;
}

function polypSample(info, name, u) {
  const T = info.T, L = info.L, s = {}, ph = u * TAU, V = info.V;
  if (T.xenia) {
    L.stalks.forEach(([st, cr], i) => { s[st] = [2.5 * Math.sin(ph + i), 0, 2.5 * Math.cos(ph + i * 1.7)]; s[cr] = [3 * Math.sin(ph + i + 0.8), 0, 3 * Math.cos(ph + i * 1.7 + 0.8)]; });
    // each polyp pulses: its tentacles clap shut and spring open every two seconds, the polyps out of step
    L.fists.forEach((b, i) => setScale(s, b, 1 - 0.65 * (name === 'alert' ? hold(u, 0, 0.15, 0.7, 1) : (0.5 - 0.5 * Math.cos(ph * 2 + (i % 5) * 1.2566)) ** 2)));
    return s;
  }
  const shut = name === 'alert' ? hold(u, 0, 0.12, 0.7, 1) : 0;
  swaySectors(s, ph, name === 'idle' ? 1 : 0.5, 50 * shut);
  if (shut) { setScale(s, 'Disc', 1 - 0.45 * shut); setPos(s, 'Disc', [0, -T.col * V * 0.45 * shut, 0]); }
  if (name === 'peck') feedSectors(s, hold(u, 0.1, 0.4, 0.6, 1));
  return s;
}

function starSample(info, name, u) {
  const L = info.L, s = {}, ph = u * TAU;
  const hump = name === 'peck' ? hold(u, 0.1, 0.35, 0.7, 1) : 0;
  L.arms.forEach((ch, i) => {
    const a = L.armAngles[i], d = V3(Math.sin(a), 0, Math.cos(a)), lead = Math.max(0, d.z);
    ch.forEach((b, k) => {
      const t = (k + 1) / ch.length;
      let lift = 0, yaw = 0;
      // idle: the arm tips curl up to taste the water and settle; walking, the leading arm's tip is raised and the
      // others ripple; alarmed, every arm curls up; feeding, it humps over the prey on its arm tips
      if (name === 'idle') { lift = 6 * t * Math.sin(ph + i * 1.9); yaw = 3 * t * Math.sin(ph * 2 + i); }
      else if (name === 'walk') { lift = t * (4 + 8 * lead) * (0.6 + 0.4 * Math.sin(ph - i * 1.25)); yaw = 4 * t * Math.sin(ph - i * 1.25); }
      else if (name === 'alert') lift = 14 * t + 2 * Math.sin(ph * 4 + i);
      else lift = (k ? -6 : -10) * hump;
      s[b] = thenE([0, yaw, 0], liftE(d, lift));
    });
  });
  if (hump) setPos(s, 'Disc', [0, 0.35 * info.depth * hump, 0]);
  return s;
}

function urchinSample(info, name, u) {
  const L = info.L, s = {}, ph = u * TAU;
  L.groups.forEach((b) => {
    const up = b[6] === 'U', k = parseInt(b.slice(7), 10) - 1, a = ((k + 0.5) / 10) * TAU, d = V3(Math.cos(a), 0, Math.sin(a)), tng = V3(-Math.sin(a), 0, Math.cos(a));
    // idle: the spines wave in slow ripples; walking, the lower ones row the test along like legs; alarmed, the upper
    // ones swing to point at the threat
    if (name === 'walk' && !up) s[b] = rotE(V3(1, 0, 0), 14 * Math.sin(ph - k * 0.63));
    else if (name === 'alert' && up) s[b] = rotE(new THREE.Vector3().crossVectors(d.clone().add(V3(0, 0.6, 0)), V3(0, 0, 1)), 16 * hold(u, 0, 0.2, 0.8, 1));
    else s[b] = rotE(tng, 6 * Math.sin(ph + k * 1.3 + (up ? 0 : 2)));
  });
  if (name === 'peck') s.Root = [10 * hold(u, 0.1, 0.35, 0.65, 1), 0, 0];
  return s;
}

function cucumberSample(info, name, u) {
  const L = info.L, s = {}, ph = u * TAU, V = info.V, ch = L.chain;
  if (name === 'walk') { peristalsis(s, ch, ph, 0.02, V); bendChain(s, ch, (t) => 6 * (1 - t) * Math.sin(ph - t * 3)); }
  else bendChain(s, ch, (t) => 3 * Math.sin(ph + t * 2));
  // the tentacles dab the sand and sweep it into the mouth; alarmed, they are pulled in and the body shortens
  const dab = name === 'peck' ? Math.max(0, Math.sin(ph * 3)) : name === 'idle' ? 0.6 * Math.max(0, Math.sin(ph * 2)) : 0;
  s.Mouth = [20 * dab, 4 * Math.sin(ph), 0];
  if (name === 'alert') {
    const k = hold(u, 0, 0.2, 0.7, 1);
    setScale(s, 'Mouth', 1 - 0.65 * k);
    ch.forEach((b, i) => { if (i) setPos(s, b, [0, 0.01 * V * k, 0.04 * V * k]); });
  }
  return s;
}

function spongeSample(info, name, u) {
  // the glass rope sponge sways on its stalk in the current
  const L = info.L, s = {}, ph = u * TAU;
  (L.chain || []).forEach((b, i) => { s[b] = [2 * Math.sin(ph + i * 0.7), 0, 2.5 * Math.cos(ph + i * 0.9)]; });
  return s;
}

function tubeSample(info, name, u) {
  const T = info.T, L = info.L, s = {}, ph = u * TAU, V = info.V;
  if (T.phoronid) {
    // each worm's crown sways; alarmed, they vanish into their tubes one after another and slowly come out again
    L.worms.forEach((b, i) => { s[b] = [5 * Math.sin(ph + i * 1.7), 0, 5 * Math.cos(ph + i * 2.3)]; if (name === 'alert') setScale(s, b, 1 - 0.94 * hold(u, 0.02 * (i % 5), 0.06 + 0.02 * (i % 5), 0.6, 0.95)); });
    return s;
  }
  if (T.bryozoan) {
    L.stems.forEach(([st, tf], i) => { s[st] = [3 * Math.sin(ph + i), 0, 3 * Math.cos(ph + i * 1.3)]; s[tf] = [5 * Math.sin(ph + i + 0.7), 0, 5 * Math.cos(ph + i * 1.3 + 0.7)]; });
    return s;
  }
  // the fan worm: the crown sways in the current; at a shadow it snaps back into the tube in a fraction of a second
  // and creeps out again; feeding, the radioles flick in together, sweeping food down to the mouth
  const shut = name === 'alert' ? hold(u, 0, 0.04, 0.55, 1) : 0;
  swaySectors(s, ph, 0.8, 40 * shut);
  s.Crown = [3 * Math.sin(ph), 0, 3 * Math.cos(ph)];
  if (shut) { setScale(s, 'Crown', 1 - 0.9 * shut); setPos(s, 'Crown', [0, -T.tubeH * V * 0.25 * shut, 0]); }
  if (name === 'peck') { const f = Math.max(0, Math.sin(ph * 2)) ** 2; for (let k = 0; k < NSECT; k++) { const a = (k / NSECT) * TAU; s['TentB' + (k + 1)] = thenE(s['TentB' + (k + 1)], liftE(V3(Math.cos(a), 0, Math.sin(a)), 25 * f)); } }
  return s;
}

function wormSample(info, name, u) {
  const T = info.T, L = info.L, s = {}, ph = u * TAU, V = info.V, ch = L.chain;
  if (T.coil) {
    // the ribbon worm's heap slowly writhes; its head end lifts and swings, searching (the next bone turns back, so
    // the rest of the heap stays put)
    ch.forEach((b, i) => { s[b] = [2 * Math.sin(ph + i * 1.1), 3 * Math.sin(ph * (name === 'walk' ? 2 : 1) + i * 0.8), 0]; });
    const look = name === 'alert' ? -25 : 12 * Math.sin(ph);
    addRot(s, ch[0], [-6 - 4 * Math.sin(ph * 2), look, 0]); addRot(s, ch[1], [6 + 4 * Math.sin(ph * 2), -look, 0]);
    return s;
  }
  if (T.hooks) {
    // the arrow worm darts by flicking its body up and down; it strikes with its hooks spread, snapping them shut
    const swim = name === 'swim' || name === 'alert';
    if (swim) bendChain(s, ch, () => 0, (t) => 12 * t * Math.sin(ph * (name === 'alert' ? 4 : 2) - t * 4));
    const open = name === 'peck' ? hold(u, 0.1, 0.3, 0.38, 0.45) : 0.15 + 0.1 * Math.sin(ph);
    if (name === 'peck') setPos(s, ch[0], [0, 0, 0.15 * V * hold(u, 0.3, 0.38, 0.6, 0.9)]);
    for (const [sd, X] of SIDES) s['Hooks' + X] = [0, sd * 50 * open, 0];
    return s;
  }
  // crawling: waves of contraction run back along the body, its front end searching side to side
  if (name === 'walk') { peristalsis(s, ch, ph, 0.03, V); bendChain(s, ch, (t) => 8 * (1 - t) * Math.sin(ph - t * 3)); }
  else if (name === 'alert') ch.forEach((b, i) => { if (i) setPos(s, b, [0, 0, 0.04 * V * hold(u, 0, 0.15, 0.7, 1)]); });
  else if (name === 'peck') {
    // the introvert or proboscis pushes out ahead, probing, and draws back
    const e = hold(u, 0.1, 0.35, 0.6, 0.95);
    setPos(s, ch[0], [0, 0, 0.12 * V * e]); setPos(s, ch[1], [0, 0, -0.12 * V * e]);
    addRot(s, ch[0], [12 * e * Math.sin(ph * 3), 0, 0]);
  } else bendChain(s, ch, (t) => 6 * (1 - t) ** 2 * Math.sin(ph), (t) => 4 * (1 - t) ** 2 * Math.sin(ph * 2 + 1));
  if (info.has.Caudal) s.Caudal = [4 * Math.sin(ph + 1), 6 * Math.sin(ph), 0];
  return s;
}

const SAMPLERS = { octopus: octopusSample, nautilus: nautilusSample, slug: slugSample, bivalve: bivalveSample, medusa: medusaSample, polyp: polypSample, star: starSample, urchin: urchinSample, cucumber: cucumberSample, sponge: spongeSample, tube: tubeSample, worm: wormSample };
function sampleFor(info, name, u) {
  const S = info.S;
  if (S.still || (name !== 'idle' && name !== S.move && !(S.clips || []).includes(name))) return {};
  return SAMPLERS[S.plan](info, name, u);
}
const CLIP_SPEC = { idle: [4, 81, true], alert: [3, 61, true], peck: [2.5, 51, false] };
function clipsFor(info) {
  const S = info.S, out = [];
  if (S.still) return out;
  out.push(bakeClip(info, 'idle', CLIP_SPEC.idle[0], CLIP_SPEC.idle[1], (u) => sampleFor(info, 'idle', u), true));
  if (S.move) {
    const G = info.gait, clip = bakeClip(info, S.move, G.dur, clamp(Math.round(G.dur * 30) + 1, 33, 81), (u) => sampleFor(info, S.move, u), true);
    clip.userData = { loop: true, gait: S.move, stride: G.stride, speed: G.speed, hipH: info.hipH };
    out.push(clip);
  }
  for (const n of S.clips || []) { const [d, f, loop] = CLIP_SPEC[n]; out.push(bakeClip(info, n, d, f, (u) => sampleFor(info, n, u), loop)); }
  return out;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  MODULE
 * ════════════════════════════════════════════════════════════════════════════ */
const PLANS = { octopus: octopusBuild, nautilus: nautilusBuild, slug: slugBuild, bivalve: bivalveBuild, medusa: medusaBuild, polyp: polypBuild, coral: coralBuild, star: starBuild, urchin: urchinBuild, cucumber: cucumberBuild, sponge: spongeBuild, tube: tubeBuild, worm: wormBuild };
const SPECIES_KEYS = Object.keys(SPECIES);
export const COLORWAYS = colorwaysFor(BASE);
export const presets = COLORWAYS;
export const species = Object.fromEntries(SPECIES_KEYS.map(k => [k, SPECIES[k].label]));
export const POSES = ['stand', 'idle', 'walk', 'swim', 'alert', 'peck'];

export const params = withZones({
  species: { type: 'choice', default: 'moon-jellyfish', options: SPECIES_KEYS, label: 'Species', affects: 'geometry', describe: `Species preset (${SPECIES_KEYS.length} molluscs, jellies, anemones, corals, echinoderms, sponges and worms).` },
  colorway: { type: 'choice', default: 'natural', options: COLORWAY_KEYS, label: 'Colourway', affects: 'colors', describe: 'Role-aware transform of the species palette.' },
  detail: { type: 'choice', default: 'standard', options: Object.keys(DETAIL), label: 'Detail', affects: 'geometry', describe: 'Loft resolution (draft / standard / high).' },
  rigMode: { type: 'choice', default: 'skinned', options: ['skinned', 'static'], label: 'Rig mode', affects: 'geometry', describe: 'Skinned meshes with a skeleton, or pose baked into static geometry.' },
  pose: { type: 'choice', default: 'stand', options: POSES, label: 'Pose', affects: 'geometry', describe: 'Rest pose or a frozen frame of a clip.' },
  posePhase: { type: 'range', default: 0.25, min: 0, max: 1, step: 0.01, label: 'Pose phase', affects: 'geometry', describe: 'Clip phase used for the frozen pose.' },
  size: { type: 'range', default: 1, min: 0.3, max: 1.6, step: 0.01, label: 'Size', affects: 'geometry', describe: 'Scale of the species\' typical adult size.' },
  seed: { type: 'range', default: 7, min: 1, max: 999, step: 1, label: 'Variation seed', affects: 'geometry', describe: 'Seed for branching, spines, tentacles and markings.' },
  coat: { type: 'toggle', default: true, label: 'Painted skin', affects: 'colors', describe: 'Paint markings, pores, canals and lattices into a texture; off: one colour per mesh face.' },
  coatGrain: { type: 'range', default: 0.05, min: 0, max: 0.25, step: 0.01, label: 'Skin grain', affects: 'colors', describe: 'Faint tonal variation (painted skin only).' },
  shading: { type: 'choice', default: 'smooth', options: ['smooth', 'flat'], label: 'Shading', affects: 'geometry', describe: 'Smooth, rounded shading or flat low-poly facets.' },
  hide: { type: 'text', default: '', label: 'Hide parts', affects: 'geometry', describe: 'Comma list of detachable parts to omit (see `detach`).' },
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'One mesh per material (1-2 draw calls) instead of one selectable mesh per part.' },
}, ZONE_LABELS, BASE);

export const rig = { Root: { axis: 'y', range: [-15, 15], describe: 'body turn' } };
export const detach = ['tentacles', 'arms', 'spines', 'feet', 'shell', 'crown', 'eyes', 'glass'];
export const night = {};

/** The gait with the species' size applied: stride (m per cycle), duration, speed. */
function gaitFor(S) {
  const g = S.T.gait;
  if (!g) return null;
  const dur = g.period * Math.sqrt(S.V / S.length), stride = g.lambda * S.V;
  return { dur, stride, speed: stride / dur };
}

const RIGS = new WeakMap();

export function createAsset(input = {}) {
  const p = normalize(input);
  const base = SPECIES[p.species] || SPECIES[SPECIES_KEYS[0]];
  const S = { ...base, V: base.length * p.size, seed: p.seed };
  const det = DETAIL[p.detail] ?? 1;
  const rigB = new Rig(), parts = [], byName = new Map();
  const coatOn = p.coat !== false;
  const paint = (o) => {
    const P = o.P || (o.P = V3());
    o.V = S.V;
    o.n = (f, k = 0) => fbm(P.x * f / S.V + k * 3.1, P.y * f / S.V, P.z * f / S.V, S.seed + k, 2) - 0.5;
    return S.paint(o) ?? 'body';
  };
  const B = { det, rig: rigB, parts, paint, V: S.V,
    part(name, opt = {}) { if (!byName.has(name)) { const pt = new Part(name, opt); pt.coat = coatOn && !pt.glass; byName.set(name, pt); parts.push(pt); } return byName.get(name); } };
  const L = {};
  PLANS[S.plan](B, S, p, L);
  // the lowest point at rest sits on y = 0 (a surface drifter keeps its waterline there instead)
  if (!S.surface) {
    let minY = Infinity;
    for (const pt of parts) for (let i = 1; i < pt.p.length; i += 3) minY = Math.min(minY, pt.p[i]);
    for (const pt of parts) for (let i = 1; i < pt.p.length; i += 3) pt.p[i] -= minY;
    for (const e of rigB.list) { e.head.y -= minY; if (e.tail) e.tail.y -= minY; if (!e.parent) e.bone.position.y -= minY; }
  }

  const hidden = new Set(String(p.hide || '').split(',').map(s => s.trim()).filter(Boolean));
  const build = { rig: rigB, parts: parts.filter(pt => !hidden.has(pt.name) && !hidden.has(pt.group)) };
  const zones = zonesFor(p.colorway, p, S.palette);
  const info = motionInfo(S, rigB, L);
  let maxY = 0; for (const pt of parts) for (let i = 1; i < pt.p.length; i += 3) maxY = Math.max(maxY, pt.p[i]);
  info.depth = Math.max(1e-3, maxY);
  info.hipH = Math.max(1e-3, maxY * 0.5);
  info.gait = gaitFor(S);
  const pose = p.pose !== 'stand' ? sampleFor(info, p.pose, p.posePhase) : null;
  // (a film part's texels carry their opacity: clear jelly and glass, opaque canals and struts, open holes)
  const T = S.T, alpha = (z) => (z === 'hole' ? 0 : T.alpha?.[z] ?? (z === 'jelly' ? 0.3 : 0.94));
  // (`gloss` scales the coat's roughness: 1 is matt as stone or sponge, lower is shinier, as wet skin)
  const coat = { res: COAT_RES[p.detail] ?? COAT_RES.standard, grain: p.coatGrain, grainOf: (z) => ZONE_ROLES[z] === 'body', smooth: p.shading !== 'flat', ref: S.V * (T.ref ?? 1.5), gloss: T.gloss ?? 0.55, alphaOf: alpha,
    // (its skin in the realistic look: the material and how large it is laid)
    wear: S.skin && { id: S.skin[0], scale: S.skin[1], still: true } };
  const { root, skeleton } = finish(build, { name: `sea-${p.species}`, merge: p.mergeForProduction, skinned: p.rigMode === 'skinned', zones, pose, coat: coatOn || coat.smooth ? coat : null });
  let tris = 0; root.traverse(m => { if (m.isMesh) tris += m.geometry.attributes.position.count / 3; });
  root.userData = {
    species: p.species, label: S.label, params: p, dimensions: measure(root), triangles: tris, zones: Object.fromEntries(Object.entries(zones).map(([k, v]) => [k, hexStr(v)])),
    bones: info.bones, parts: build.parts.map(pt => pt.name), plan: S.plan,
  };
  RIGS.set(root, { rig: rigB, info, skeleton });
  return root;
}

export function createClips(asset) {
  const R = RIGS.get(asset); if (!R) return [];
  return clipsFor(R.info);
}
/** Poses a skinned asset at a clip phase (no mixer needed). */
export function setPose(asset, name = 'stand', phase = 0) {
  const R = RIGS.get(asset); if (!R) return;
  applySample(R.rig, name === 'stand' ? {} : sampleFor(R.info, name, clamp(phase, 0, 1)));
  asset.updateMatrixWorld(true);
}
export default createAsset;
