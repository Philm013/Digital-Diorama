/*
 * BUG RIG — procedural, skinned arthropods for three.js, built on the sweep engine in kit.mjs
 * Insects, spiders and scorpions, crabs, lobsters and shrimps, woodlice, centipedes and the horseshoe crab, each laid
 * out from a measured table (body proportions, leg segment lengths, where each foot rests, wing outlines and venation,
 * from field-guide drawings, photographs and published morphometrics, as fractions of the body length V). The body is
 * built in its true parts — head, thorax and abdomen; cephalothorax and abdomen; carapace and tail — as lofted,
 * segmented shells with their sutures, hairs and markings painted into one texture; legs are jointed tubes, one bone a
 * segment, resting where the feet stand; wings are thin membranes with painted veins (translucent where the real ones
 * are), butterfly wings opaque with their scale patterns above and below; compound eyes are faceted.
 *
 * QUICK START
 *   import { createAsset, createClips } from './bug-rig.mjs';
 *   const bee = createAsset({ species: 'honeybee', mergeForProduction: true });
 *   scene.add(bee);
 *   const mixer = new THREE.AnimationMixer(bee);
 *   mixer.clipAction(createClips(bee).find(c => c.name === 'flap')).play();
 *
 * PLANS    insect     head, thorax and abdomen; three pairs of legs; antennae (thread, club, elbow, comb, plume);
 *                     wings: wing cases over hidden flight wings (beetles), two clear pairs (bees, dragonflies), scaled
 *                     wings (butterflies, moths), leathery forewings (mantises, crickets).
 *          spider     cephalothorax and abdomen on a waist; eight legs, palps, fangs, eight eyes, spinnerets.
 *          scorpion   carapace and a seven-plated body, a five-jointed tail ending in the sting, pincered palps.
 *          crab       a wide carapace, claws and eight walking legs (a swimming crab's last pair are paddles), eyes on
 *                     stalks; a hermit crab's soft abdomen curls into a borrowed snail shell.
 *          lobster    a long carapace and a jointed tail ending in a fan, big claws, long antennae: lobsters, shrimps.
 *          isopod     a domed back of overlapping plates over seven pairs of short legs (it rolls into a ball).
 *          centipede  a chain of plated segments, a pair of legs to each, poison claws under the head.
 *          limulus    the horseshoe crab: a domed horseshoe shield, a spiny hind shield, a long tail spine.
 * SPECIES  monarch-butterfly, blue-morpho, atlas-moth, stag-beetle, ladybird, firefly, honeybee, bumblebee,
 *          arctic-bumblebee, dragonfly, praying-mantis, field-cricket, jumping-spider, tarantula, garden-spider,
 *          emperor-scorpion, giant-centipede, blue-crab, american-lobster, cleaner-shrimp, hermit-crab, horseshoe-crab,
 *          pill-bug.
 * SPECS    ~5,000-16,000 triangles at standard detail; a solid material carrying the painted cuticle (gloss in its alpha)
 *          and a translucent one for clear wings (their opacity in its alpha). +Z forward, +Y up, the animal's left = +X,
 *          feet on y = 0; exact bounds in asset.userData.dimensions.
 * RIG      Root > Body (thorax, cephalothorax, carapace) > Head > Antenna{L,R}{1-3}, mouthparts; Body > Abdomen1-n (or
 *          Tail1-n); Body > Coxa{side}{n} > Femur > Tibia > Tarsus for every leg; wings on Wing{F,H}{L,R}; claws on
 *          Claw{L,R}1-3 (crabs, lobsters, scorpions); the centipede's chain Seg1-n each with its pair of legs.
 * CLIPS    idle (antennae, palps and mouthparts busy, breathing; butterflies opening and closing their wings), walk
 *          (planted feet: the tripod gait of insects, alternating fours of spiders and crabs — a crab walks sideways —
 *          and the metachronal wave of centipedes and woodlice; userData { gait, stride, speed, hipH }), flap and glide
 *          (flying insects: the wings beating, legs tucked), trot (the cricket's hop), alert (threat displays: a
 *          mantis' spread wings, a scorpion's raised claws and sting, a tarantula rearing, a woodlouse rolling up, a
 *          hermit crab withdrawing into its shell), peck (feeding, a strike). createClips(asset), setPose(asset, name, phase).
 * LICENSE  CC0 1.0 Universal — this module and all generated geometry.
 */
import * as THREE from 'three';
import {
  TAU, DEG, clamp, lerp, sstep, fract, V3, prof, fbm, worley, hexStr, Part, makePath, knotUs, loft, emit, ellipsoid, tube,
  sheet, Rig, bakeClip, applySample, COAT_RES, finish, measure, COLORWAY_KEYS, DETAIL, smooth01, twoBone, frameRot,
  setWorld, setPos, SIDES, bindModule, fkOf, addRot
} from './kit.mjs';

/* ════════════════════════════════════════════════════════════════════════════
 *  BUG RIG — +Z forward, +Y up, the animal's left = +X, feet on y = 0. Tables are fractions of the body length V (the
 *  front of the head, or the carapace, to the tip of the abdomen or tail, without antennae, claws or tail spines).
 * ════════════════════════════════════════════════════════════════════════════ */

const BASE = {
  body: '#5a4a3a', back: '#3a3028', belly: '#8a7a62', pattern: '#141210', marking: '#e8e0cc', accent: '#c8602a', accent2: '#e8c040',
  leg: '#3a3028', joint: '#1e1a16', hair: '#b89a68', wing: '#d8d0c0', vein: '#2a2420', wingEdge: '#1a1612', under: '#a08a6a',
  eye: '#1a1816', lens: '#0a0a0a', claw: '#2a2018', shell: '#c8b08a',
};
const ZONE_ROLES = {
  body: 'body', back: 'body', belly: 'body', pattern: 'body', marking: 'body', accent: 'body', accent2: 'body', leg: 'body', joint: 'body',
  hair: 'body', wing: 'body', vein: 'body', wingEdge: 'body', under: 'body', eye: 'eye', lens: 'pupil', claw: 'keratin', shell: 'keratin',
};
const { zonesFor, colorwaysFor, normalize, withZones } = bindModule({ BASE, ZONE_ROLES, params: () => params });
const ZONE_LABELS = {
  body: 'Body', back: 'Back / plates', belly: 'Underside', pattern: 'Dark markings', marking: 'Light markings', accent: 'Accent', accent2: 'Second accent',
  leg: 'Legs', joint: 'Joints / sutures', hair: 'Hair', wing: 'Wings (upper side)', vein: 'Wing veins', wingEdge: 'Wing margins', under: 'Wings (underside)',
  eye: 'Eyes', lens: 'Eye lenses', claw: 'Claws / fangs', shell: 'Borrowed shell',
};
const pal = (o) => ({ ...BASE, ...o });
const PI = Math.PI;

/* ════════════════════════════════════════════════════════════════════════════
 *  SHARED PARTS
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * A body part (head, thorax, abdomen, carapace...) lofted along the body axis through stations [s, half-width, top,
 * bottom, rise] (× V; s from the front of the animal back, so z = (0.5 − s)·V; rise lifts the centre line above the
 * part's height y0). `rings` paints and pinches the joints between body segments at those s; `fuzz` roughens the
 * outline (hairy bees and tarantulas). Returns the loft with sOf(u) and uOf(s).
 */
function bodyPart(B, keys, o) {
  const V = B.V, det = B.det, y0 = (o.y0 ?? B.y0) * V;
  const ctr = (s, r) => V3(0, y0 + r * V, (0.5 - s) * V);
  const pts = keys.map(k => ctr(k[0], k[4] ?? 0)), curve = makePath(pts), ku = knotUs(curve, pts.length);
  const sOf = prof(keys.map((k, i) => [ku[i], k[0]])), uOf = prof(keys.map((k, i) => [k[0], ku[i]]));
  const W = prof(keys.map((k, i) => [ku[i], k[1] * V])), HT = prof(keys.map((k, i) => [ku[i], k[2] * V])), HB = prof(keys.map((k, i) => [ku[i], k[3] * V]));
  const rings = o.rings || [], pinch = o.pinch ?? 0.06, fz = o.fuzz ?? 0, fzf = (o.fuzzF ?? 60) / V;
  const bump = (u, a, x, y) => {
    let b = 0;
    if (rings.length) { const s = sOf(u); for (const r of rings) b -= pinch * Math.exp(-(((s - r) / (o.ringW ?? 0.012)) ** 2)) * (o.pinchTop ? Math.max(0, Math.sin(a)) : 1); }
    if (fz) { const p = ctr(sOf(u), 0).add(V3(x, y, 0)); b += fz * (fbm(p.x * fzf, p.y * fzf, p.z * fzf, 7, 2) - 0.5); }
    if (o.bump) b += o.bump(sOf(u), a);
    return b;
  };
  const g = loft({ curve, seg: Math.round((o.seg ?? 16) * det), rad: 2 * Math.round((o.rad ?? 10) * det + 3), w: W, ht: HT, hb: HB, nt: o.nt ?? 2, nb: o.nb ?? 2, up: [0, 1, 0],
    cap0: o.cap0 ?? { type: 'round', len: 0.8, n: 3 }, cap1: o.cap1 ?? { type: 'round', len: 0.8, n: 3 }, bend: 0.5, bump: rings.length || fz || o.bump ? bump : null, sect: o.sect, dist: o.dist });
  g.sOf = sOf; g.uOf = uOf; g.ctr = ctr; g.y0 = y0;
  g.scales = o.scales ?? null;
  const name = o.name;
  emit(B.part(o.part ?? 'body', { gloss: o.gloss }), g, (u, a, P) => {
    const s = sOf(u);
    // (the joints between plates: dark lines)
    if (rings.length && o.ringZone !== false) for (const r of rings) if (Math.abs(s - r) < (o.ringLine ?? 0.006)) return o.ringZone ?? 'joint';
    return B.paint({ part: name, s, a, P, up: Math.sin(a), lat: -Math.cos(a) });
  }, typeof o.skin === 'function' ? (u, a, P) => o.skin(sOf(u), a, P) : o.skin);
  return g;
}

/**
 * A jointed leg from the coxa's root C0 on the body to the tip of the foot F on the ground: coxa C0 → C1, femur C1 →
 * knee K, tibia K → ankle A, tarsus A → F (its last part curving down to the claws). The knee is solved so the segments
 * keep their lengths, bending up and out (pole). Each segment is its own tube on its own bone, overlapping at the joints
 * the way an arthropod's leg segments sit inside one another. r: [coxa, femur, tibia, tarsus] radii (× V).
 */
function leg(B, o) {
  const V = B.V, det = B.det, rig = B.rig, id = o.id, sd = o.side;
  const C0 = o.C0, C1 = o.C1, F = o.F, len = o.len, r = o.r.map(x => x * V);
  const tarDir = o.tarDir ? o.tarDir.clone().normalize() : F.clone().sub(C1).setY(0).normalize();
  // the ankle: back from the foot along the tarsus, which rises from the ground at o.tarRise degrees
  const tr = (o.tarRise ?? 25) * DEG, A = F.clone().addScaledVector(tarDir, -len[3] * V * Math.cos(tr)).add(V3(0, len[3] * V * Math.sin(tr), 0));
  const pole = o.pole ?? V3(sd * 0.4, 1, 0).normalize();
  const K = twoBone(C1, A, len[1] * V, len[2] * V, pole);
  const names = ['Coxa', 'Femur', 'Tibia', 'Tarsus'].map(n => n + id);
  rig.add(names[0], o.parent, C0, C1);
  rig.add(names[1], names[0], C1, K);
  rig.add(names[2], names[1], K, A);
  rig.add(names[3], names[2], A, F);
  const part = B.part('legs', { group: 'legs', gloss: o.gloss });
  const zone = (k) => (u, a, P) => B.paint({ part: 'leg', seg: k, u, a, P, leg: id, front: o.front, lat: -Math.cos(a) * sd });
  // (a centipede's forty-odd legs are drawn lighter)
  const seg = Math.max(3, Math.round((o.lite ? 3 : 6) * det)), rad = 2 * Math.round((o.lite ? 2 : 3) * det + (o.lite ? 1 : 2));
  const flat = o.flat ?? 1;
  const piece = (a, b, ra, rb, k, bend = 0, bulge = 0, cap1) => {
    const m = a.clone().lerp(b, 0.5).add(V3(0, bend * a.distanceTo(b), 0));
    const g = loft({ pts: [a, m, b], seg, rad, w: (u) => lerp(ra, rb, u) * (1 + bulge * Math.sin(PI * u)), ht: (u) => lerp(ra, rb, u) * (1 + bulge * Math.sin(PI * u)) * flat, hb: (u) => lerp(ra, rb, u) * (1 + bulge * Math.sin(PI * u)) * flat,
      up: [0, 1, 0], cap0: { type: 'round', len: 0.7, n: 2 }, cap1: cap1 ?? { type: 'round', len: 0.7, n: 2 }, bend: 0.3 });
    emit(part, g, zone(k), rig.W(names[k]));
    return g;
  };
  piece(C0, C1, r[0], r[0] * 0.85, 0, 0, 0.15);
  piece(C1, K, r[1] * 0.8, r[1] * 0.75, 1, 0.04, o.femurBulge ?? 0.35);
  piece(K, A, r[2], r[2] * 0.75, 2, -0.02, o.tibiaBulge ?? 0.1);
  // tarsus: two or three sub-segments, the last curving down to the claws
  const T1 = A.clone().lerp(F, 0.55).add(V3(0, len[3] * V * 0.05, 0));
  piece(A, T1, r[3], r[3] * 0.85, 3);
  piece(T1, F.clone().add(V3(0, r[3] * 0.5, 0)), r[3] * 0.85, r[3] * 0.5, 3, -0.08);
  // claws: a pair of small hooks at the tip
  if (o.claws !== false) for (const c of [-1, 1]) {
    const cdir = tarDir.clone().add(V3(0, 0, 0)).applyAxisAngle(V3(0, 1, 0), c * 0.35).normalize();
    emit(part, tube([F.clone().add(V3(0, r[3] * 0.6, 0)), F.clone().addScaledVector(cdir, r[3] * 2.2).add(V3(0, r[3] * 0.4, 0)), F.clone().addScaledVector(cdir, r[3] * 2.8)], (u) => r[3] * 0.32 * (1 - 0.8 * u), 3, 4, { cap1: 'point' }), 'claw', rig.W(names[3]));
  }
  // spines along the tibia (crickets, mantises, scorpions' legs, centipedes)
  if (o.spines) for (let i = 1; i <= o.spines; i++) {
    const t = i / (o.spines + 1), p = K.clone().lerp(A, t), d = A.clone().sub(K).normalize();
    const out = V3(0, -1, 0).addScaledVector(d, 0.6).add(V3(sd * 0.3, 0, 0)).normalize();
    emit(part, tube([p, p.clone().addScaledVector(out, r[2] * 2.2)], (u) => r[2] * 0.22 * (1 - u), 2, 4, { cap0: 'flat', cap1: 'point' }), 'joint', rig.W(names[2]));
  }
  return { id, side: sd, front: o.front, bones: names, J: [C1.clone(), K.clone(), A.clone(), F.clone()], la: len[1] * V, lb: len[2] * V, pole: pole.clone(), C0: C0.clone(), tarDir };
}

/**
 * An antenna from its socket P0 along dir, n segments (bones Antenna{X}1..3). Kinds: 'thread' (tapering), 'club'
 * (butterflies: a thickened tip), 'elbow' (bees, ants: a long scape, then the flagellum bent down), 'comb' (stag
 * beetles: elbowed, ending in a leafy club), 'plume' (moths: a feathery fan), 'whip' (crickets, lobsters: very long).
 */
function antenna(B, o) {
  const V = B.V, rig = B.rig, det = B.det, X = o.X, len = o.len * V, r0 = o.r * V, d = o.dir.clone().normalize();
  const up = V3(0, 1, 0), side = V3(o.side, 0, 0);
  const pts = [];
  if (o.kind === 'elbow' || o.kind === 'comb') {
    const scape = len * (o.scape ?? 0.38), e = o.P0.clone().addScaledVector(d, scape);
    const d2 = d.clone().addScaledVector(up, -0.55).addScaledVector(side, 0.25).normalize();
    pts.push(o.P0.clone(), o.P0.clone().lerp(e, 0.5), e, e.clone().addScaledVector(d2, (len - scape) * 0.5), e.clone().addScaledVector(d2, len - scape));
  } else {
    // a gentle curve: out along dir, arching (droop < 0 bends the tip down, > 0 up)
    const n = 6;
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(o.P0.clone().addScaledVector(d, len * t).addScaledVector(up, (o.droop ?? 0.12) * len * t * t).addScaledVector(side, (o.splay ?? 0) * len * t * t)); }
  }
  const curve = makePath(pts);
  const names = [1, 2, 3].map(i => 'Antenna' + X + i);
  rig.add(names[0], o.parent, curve.getPointAt(0), curve.getPointAt(0.33));
  rig.add(names[1], names[0], curve.getPointAt(0.33), curve.getPointAt(0.66));
  rig.add(names[2], names[1], curve.getPointAt(0.66), curve.getPointAt(1));
  const spec = rig.spec(names, [0, 0.33, 0.66], 0.3);
  const segs = o.segs ?? 10, part = B.part('antennae', { group: 'head' });
  const club = o.kind === 'club' ? (u) => 1 + 1.6 * sstep(0.78, 0.95, u) * (1 - sstep(0.97, 1, u)) : o.kind === 'comb' ? (u) => 1 + 1.2 * sstep(0.8, 0.86, u) : () => 1;
  const g = tube(pts, (u) => r0 * (1 - (o.taper ?? 0.55) * u) * club(u) * (1 + 0.12 * Math.max(0, Math.cos(u * segs * TAU))), Math.round((o.kind === 'whip' ? 26 : 16) * det), 2 * Math.round(2 * det + 1), { curve });
  emit(part, g, (u, a, P) => B.paint({ part: 'antenna', u, P }), (u) => rig.chain(spec, u));
  // a stag beetle's club: three or four leaves on the last segments; a moth's plume: a feathered fan
  if (o.kind === 'comb') for (let i = 0; i < 4; i++) {
    const t = 0.84 + i * 0.045, p = curve.getPointAt(Math.min(1, t)), tg = curve.getTangentAt(Math.min(1, t));
    const out = V3(o.side, 0, 0).addScaledVector(up, -0.3).normalize();
    sheet(part, { nu: 2, nv: 2, f: (u, v) => p.clone().addScaledVector(tg, (u - 0.5) * r0 * 1.2).addScaledVector(out, v * r0 * 3.2), th: r0 * 0.4, zone: 'joint', skin: rig.W(names[2]) });
  }
  if (o.kind === 'plume') {
    sheet(B.part('antennae'), { nu: Math.round(12 * det), nv: 2, f: (u, v) => { const p = curve.getPointAt(u), tg = curve.getTangentAt(u), out = new THREE.Vector3().crossVectors(tg, up).normalize().multiplyScalar(o.side < 0 ? -1 : 1); return p.addScaledVector(out, (v - 0.5) * 2 * len * 0.16 * Math.sin(PI * clamp(u * 1.1, 0, 1)) ** 0.7).addScaledVector(tg, -v * 0.0 * len); }, th: r0 * 0.3, zone: (u, v) => B.paint({ part: 'plume', u, v }), skin: (u) => rig.chain(spec, u) });
  }
  return names;
}

/** Hairs (setae) scattered over a loft: n thin tapering bristles, `len` (× V) long, standing out from the surface and
 *  leaning back along it (tarantulas, bumblebees). */
function setae(B, g, n, len, r, zone, skin, seed = 1, lean = 0.5) {
  const V = B.V, part = B.part('hair', { group: 'hair' });
  let a = seed * 9301 + 49297;
  const rnd = () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
  for (let i = 0; i < n; i++) {
    const u = 0.04 + 0.92 * rnd(), ang = rnd() * TAU, hit = g.at(u, ang), t = hit.t.clone().negate();
    const d = hit.n.clone().addScaledVector(t, lean).normalize(), l = len * V * (0.6 + 0.8 * rnd());
    const p0 = hit.p.clone().addScaledVector(hit.n, -0.002 * V);
    emit(part, tube([p0, p0.clone().addScaledVector(d, l * 0.55).addScaledVector(t, l * 0.1), p0.clone().addScaledVector(d, l).addScaledVector(t, l * 0.25)], (q) => r * V * (1 - 0.85 * q), 2, 3, { cap0: 'flat', cap1: 'point' }), zone, typeof skin === 'function' ? skin(g.sOf ? g.sOf(u) : u) : skin);
  }
}

/** A compound eye: a faceted dome set into the head (facets painted as a fine hexagonal net), or a simple ocellus. */
function compoundEye(B, c, r, look, W, o = {}) {
  const det = B.det;
  const g = ellipsoid(c, r * (o.w ?? 1), r * (o.h ?? 1), r * (o.d ?? 0.8), look, [0, 1, 0], Math.round(6 * det + 3), 2 * Math.round(7 * det + 3));
  if (o.facets !== false) g.scales = { kind: 'granular', cell: o.cell ?? 2.6, width: 0.16, dark: 0.7, light: 0.12 };
  emit(B.part('eyes', { group: 'head' }), g, (u, a, P) => (o.pupil && u > 0.8 ? 'lens' : B.paint({ part: 'eye', u, a, P })), W);
  return g;
}

/**
 * A wing: a membrane from its root along a measured outline: `lead(t)` and `trail(t)` give the leading and trailing
 * edges' offsets back (× V) at the distance t (0 root … 1 tip) out along the span, the span `span` × V. The wing lies in
 * the plane of `out` (span) and `back`, lifted by `dihedral` degrees, turned back by `sweep` degrees (folded); it is
 * painted by B.paint({ part: kind, t, c, face }), t along the span and c across the chord (0 leading edge … 1 trailing).
 */
function wing(B, o) {
  const V = B.V, det = B.det, sd = o.side, part = B.part(o.part ?? 'wings', { group: 'wings', film: !!o.film, gloss: o.gloss });
  const lead = prof(o.lead), trail = prof(o.trail), span = o.span * V;
  const out = V3(sd, 0, 0).applyAxisAngle(V3(0, 0, 1), sd * (o.dihedral ?? 0) * DEG), back = V3(0, 0, -1);
  // (a wing folded back over the body at rest: span and chord turn together)
  if (o.sweep) { out.applyAxisAngle(V3(0, 1, 0), sd * o.sweep * DEG); back.applyAxisAngle(V3(0, 1, 0), sd * o.sweep * DEG); }
  const up = new THREE.Vector3().crossVectors(back, out).multiplyScalar(sd).normalize();
  const f = (t, c) => {
    const zl = lead(t) * V, zt = trail(t) * V, z = lerp(zl, zt, c);
    // a little camber across the chord and a droop toward the tip
    return o.root.clone().addScaledVector(out, t * span).addScaledVector(back, z).addScaledVector(up, (o.camber ?? 0.02) * V * Math.sin(PI * c) * (1 - t) - (o.droop ?? 0) * V * t * t);
  };
  sheet(part, {
    nu: Math.round((o.nu ?? 14) * det), nv: Math.round((o.nv ?? 8) * det), f,
    th: (t, c) => (o.th ?? 0.003) * V * (1 - 0.6 * t),
    zone: (t, c, face, P) => B.paint({ part: o.kind, t, c, face: face * sd, P, side: sd }),
    skin: o.skin,
  });
  return f;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  INSECT PLAN
 * ════════════════════════════════════════════════════════════════════════════ */
function insectBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  B.y0 = T.y0;
  // tagmata: thorax (the root of everything), head in front, abdomen behind (a chain, so it can curl and pump)
  const th0 = T.thorax[0][0], th1 = T.thorax[T.thorax.length - 1][0];
  const c = (s, rise = 0) => V3(0, (T.y0 + rise) * V, (0.5 - s) * V);
  rig.add('Root', null, c((th0 + th1) / 2));
  rig.add('Body', 'Root', c((th0 + th1) / 2));
  rig.add('Head', 'Body', c(th0 + 0.01), c(0));
  const ab0 = T.abdomen[0][0], ab1 = T.abdomen[T.abdomen.length - 1][0];
  const nA = T.abBones ?? 3, abNames = [];
  for (let i = 0; i < nA; i++) { const n = 'Abdomen' + (i + 1); rig.add(n, i ? abNames[i - 1] : 'Body', c(lerp(ab0, ab1, i / nA) + (i ? 0 : 0.005)), c(lerp(ab0, ab1, (i + 1) / nA))); abNames.push(n); }
  const abSpec = rig.spec(abNames, abNames.map((_, i) => lerp(ab0, ab1, i / nA)), 0.35);
  const WB = rig.W('Body'), WH = rig.W('Head');
  // (the thorax keeps the body bone; where the head or abdomen joins it the weights blend)
  bodyPart(B, T.thorax, { name: 'thorax', rings: T.thoraxRings, fuzz: T.fuzz?.thorax, fuzzF: T.fuzzF, nt: T.thoraxNt, gloss: T.gloss?.thorax, skin: WB, seg: 14, rad: 10 });
  const head = bodyPart(B, T.head, { name: 'head', fuzz: T.fuzz?.head, fuzzF: T.fuzzF, nt: T.headNt, nb: T.headNb, skin: WH, seg: 12, rad: 10, gloss: T.gloss?.head });
  if (T.neck) bodyPart(B, T.neck, { name: 'neck', skin: (s) => rig.W2('Body', 'Head', sstep(th0 + 0.02, th0 - 0.02, s)), seg: 8, rad: 8 });
  bodyPart(B, T.abdomen, { name: 'abdomen', rings: T.abRings, pinch: T.abPinch ?? 0.05, fuzz: T.fuzz?.abdomen, fuzzF: T.fuzzF, nt: T.abNt, nb: T.abNb, gloss: T.gloss?.abdomen, skin: (s) => rig.chain(abSpec, s), seg: T.abSeg ?? 22, rad: 11 });
  if (T.waist) bodyPart(B, T.waist, { name: 'waist', skin: (s) => rig.W2('Body', abNames[0], sstep(ab0 - 0.02, ab0 + 0.01, s)), seg: 6, rad: 8 });
  L.abNames = abNames; L.head = head;
  // eyes, ocelli, antennae and mouthparts on the head
  const E = T.eye, hs = (s, a) => head.at(head.uOf(s), a);
  for (const [sd, X] of SIDES) {
    const surf = hs(E.s, sd > 0 ? PI - (E.a ?? 0.35) : (E.a ?? 0.35));
    const look = surf.n.clone().add(V3(0, E.up ?? 0.15, E.fwd ?? 0.2)).normalize();
    compoundEye(B, surf.p.clone().addScaledVector(surf.n, -E.r * V * (E.inset ?? 0.35)), E.r * V, look, WH, { w: E.w, h: E.h, d: E.d, cell: E.cell });
  }
  const A = T.antenna;
  if (A) for (const [sd, X] of SIDES) {
    const base = hs(A.s, sd > 0 ? PI - A.a : A.a).p;
    antenna(B, { X, side: sd, parent: 'Head', P0: base, dir: V3(sd * A.dir[0], A.dir[1], A.dir[2]), len: A.len, r: A.r, kind: A.kind, droop: A.droop, splay: A.splay, scape: A.scape, taper: A.taper, segs: A.segs });
  }
  if (T.mouth) mouthparts(B, T, head, WH);
  // legs: three pairs on the thorax
  const legs = [];
  T.legs.forEach((lg, i) => {
    for (const [sd, X] of SIDES) {
      const C0 = c(lg.s, lg.y ?? -0.02).add(V3(sd * lg.x * V, 0, 0));
      const C1 = C0.clone().add(V3(sd * (lg.cx ?? 0.03) * V, -(lg.cy ?? 0.02) * V, (lg.cz ?? 0) * V));
      const F = V3(sd * lg.foot[0] * V, (lg.footY ?? 0) * V, lg.foot[1] * V);
      const lgd = leg(B, { id: X + (i + 1), side: sd, front: i === 0, parent: 'Body', C0, C1, F, len: lg.len, r: lg.r, spines: lg.spines, femurBulge: lg.bulge, tarRise: lg.tarRise, pole: lg.pole ? V3(sd * lg.pole[0], lg.pole[1], lg.pole[2]).normalize() : undefined, gloss: T.gloss?.legs });
      // a raised foot (a butterfly's folded foreleg, a mantis' raptorial leg) never steps
      if (lg.footY) lgd.raised = true;
      if (lg.raptor) lgd.raptor = true;
      // pollen loads packed into the baskets on a worker bee's hind legs
      if (lg.pollen) { const K = lgd.J[1], A2 = lgd.J[2]; emit(B.part('legs'), ellipsoid(K.clone().lerp(A2, 0.55).add(V3(sd * 0.02 * V, 0, 0)), 0.04 * V, 0.05 * V, 0.07 * V, A2.clone().sub(K).normalize(), [0, 1, 0], 5, 8, (u, a) => 0.1 * Math.sin(a * 5) * Math.sin(u * 9)), (u, a, P) => B.paint({ part: 'leg', pollen: true, P }), rig.W(lgd.bones[2])); }
      legs.push(lgd);
    }
  });
  L.legs = legs;
  // wings
  if (T.elytra) elytra(B, T, c);
  for (const W of T.wings || []) for (const [sd, X] of SIDES) {
    const name = 'Wing' + (W.hind ? 'H' : 'F') + X, root = c(W.s, W.y ?? 0.06).add(V3(sd * (W.x ?? 0.04) * V, 0, 0));
    rig.add(name, 'Body', root, root.clone().add(V3(sd * W.span * V, 0, 0)));
    (L.dihedral || (L.dihedral = {}))[name] = W.dihedral ?? 0;
    wing(B, { side: sd, root, span: W.span, lead: W.lead, trail: W.trail, dihedral: W.dihedral, sweep: W.sweep, camber: W.camber, droop: W.droop, th: W.th, kind: W.kind, film: W.film, gloss: W.gloss, nu: W.nu, nv: W.nv, skin: rig.W(name) });
    if (W.hidden) L.hiddenWings = [...(L.hiddenWings || []), name];
  }
  if (T.extras) T.extras(B, S, c, L);
}

/** Wing cases (beetles): two domed shells over the abdomen meeting at the midline, on bones that lift them for flight. */
function elytra(B, T, c) {
  const V = B.V, rig = B.rig, det = B.det, E = T.elytra;
  const W = prof(E.w), H = prof(E.h);
  for (const [sd, X] of SIDES) {
    const name = 'Elytron' + X, root = c(E.from, E.rise ?? 0).add(V3(sd * 0.02 * V, H(0) * V * 0.8, 0));
    rig.add(name, 'Body', root, c(E.to, 0).add(V3(sd * 0.05 * V, 0, 0)));
    sheet(B.part('elytra', { group: 'wings', gloss: E.gloss }), {
      nu: Math.round(18 * det), nv: Math.round(10 * det),
      // u along the body, v from the midline suture (top) round and down the side
      f: (u, v) => {
        const s = lerp(E.from, E.to, u), k = Math.sin(PI * clamp(u * 1.05, 0, 1)) ** 0.35 * (u < 0.1 ? 0.5 + 5 * u : 1), a = lerp(PI / 2, -(E.wrap ?? 0.35), v);
        const ww = W(u) * V * k, hh = H(u) * V * k;
        return c(s, E.rise ?? 0).add(V3(sd * (0.002 * V + Math.cos(a) * ww), Math.sin(a) * hh, 0));
      },
      th: (E.th ?? 0.012) * V,
      zone: (u, v, face, P) => B.paint({ part: 'elytra', u, v, face, P, side: sd }),
      skin: rig.W(name),
    });
  }
}

/** Mouthparts: a butterfly's coiled proboscis, a beetle's mandibles (huge in a stag beetle), a bee's jaws. */
function mouthparts(B, T, head, WH) {
  const V = B.V, rig = B.rig, M = T.mouth;
  const front = head.at(head.uOf(M.s ?? 0.02), -PI / 2).p;
  if (M.kind === 'proboscis') {
    // coiled like a watch spring under the head
    const pts = [];
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU * 1.6, rr = M.r * V * (1 - i / 30); pts.push(front.clone().add(V3(0, -rr * (1 - Math.cos(a)) * 0.9, rr * Math.sin(a)))); }
    emit(B.part('head'), tube(pts, (u) => 0.006 * V * (1 - 0.4 * u), 20, 5), 'joint', WH);
    return;
  }
  for (const [sd, X] of SIDES) {
    const base = front.clone().add(V3(sd * (M.x ?? 0.03) * V, (M.y ?? 0) * V, 0));
    const name = 'Mandible' + X;
    rig.add(name, 'Head', base, base.clone().add(V3(sd * 0.02 * V, 0, M.len * V)));
    const pts = (M.path || [[0, 0, 0], [0.4, 0.05, 0.5], [0.15, 0.12, 1]]).map(q => base.clone().add(V3(sd * q[0] * M.len * V, q[1] * M.len * V, q[2] * M.len * V)));
    emit(B.part('head'), tube(pts, (u) => M.r * V * (1 - 0.75 * u) * (M.tooth && Math.abs(u - M.tooth) < 0.06 ? 1.6 : 1), 12, 6, { cap1: 'point' }), (u, a, P) => B.paint({ part: 'mandible', u, P }), rig.W(name));
    if (M.tooth) { const tp = makePath(pts).getPointAt(M.tooth); emit(B.part('head'), tube([tp, tp.clone().add(V3(-sd * 0.25 * M.len * V, 0.1 * M.len * V, 0.05 * M.len * V))], (u) => M.r * V * 0.5 * (1 - u), 3, 5, { cap1: 'point' }), (u, a, P) => B.paint({ part: 'mandible', u: 0.6, P }), rig.W(name)); }
  }
}

/* ════════════════════════════════════════════════════════════════════════════
 *  SPIDER PLAN: cephalothorax and abdomen on a narrow waist; eight legs radiating from around the sternum; palps,
 *  fangs and eight eyes in front
 * ════════════════════════════════════════════════════════════════════════════ */
function spiderBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig;
  B.y0 = T.y0;
  const c = (s, rise = 0) => V3(0, (T.y0 + rise) * V, (0.5 - s) * V);
  const cs = T.ceph[T.ceph.length - 1][0], as0 = T.abdomen[0][0], as1 = T.abdomen[T.abdomen.length - 1][0];
  rig.add('Root', null, c(cs * 0.5));
  rig.add('Body', 'Root', c(cs * 0.5));
  rig.add('Abdomen1', 'Body', c(as0 + 0.02, T.abRise ?? 0.05), c(as1, T.abRise ?? 0.05));
  const ceph = bodyPart(B, T.ceph, { name: 'ceph', fuzz: T.fuzz, fuzzF: T.fuzzF, nt: T.cephNt ?? 2, nb: 2.6, skin: rig.W('Body'), seg: 14, rad: 11 });
  const abd = bodyPart(B, T.abdomen, { name: 'abdomen', fuzz: T.fuzz, fuzzF: T.fuzzF, skin: (s) => rig.W2('Body', 'Abdomen1', sstep(as0 - 0.01, as0 + 0.05, s)), seg: 16, rad: 12 });
  if (T.setae) { setae(B, abd, Math.round(T.setae.abdomen * B.det), T.setae.len, T.setae.r, 'hair', rig.W('Abdomen1'), 3); setae(B, ceph, Math.round(T.setae.ceph * B.det), T.setae.len * 0.6, T.setae.r, 'hair', rig.W('Body'), 5, 0.8); }
  // pedicel (the waist)
  emit(B.part('body'), tube([c(cs - 0.02, 0.0), c(as0 + 0.03, (T.abRise ?? 0.05) * 0.6)], 0.05 * V * (T.waist ?? 1), 3, 8), 'joint', (u) => rig.W2('Body', 'Abdomen1', u));
  // spinnerets under the abdomen's tip
  for (const [sd] of SIDES) { const b = c(as1 - 0.04, (T.abRise ?? 0.05) - 0.02).add(V3(sd * 0.025 * V, -T.abdomen.reduce((m, k) => Math.max(m, k[3]), 0) * V * 0.3, 0)); emit(B.part('body'), tube([b, b.clone().add(V3(sd * 0.005 * V, -0.01 * V, -0.035 * V))], 0.012 * V, 2, 6, { cap1: 'round' }), 'joint', rig.W('Abdomen1')); }
  // eyes: [s, angle round the carapace (π/2 top, 0 the right side), radius, kind] for one side, mirrored
  const at = (s, a) => ceph.at(ceph.uOf(s), a);
  for (const [s, a, r, kind] of T.eyes) for (const [sd] of SIDES) {
    const surf = at(s, sd > 0 ? PI - a : a), look = surf.n.clone().add(V3(0, 0, kind === 'main' ? 0.9 : 0.2)).normalize();
    compoundEye(B, surf.p.clone().addScaledVector(surf.n, -r * V * 0.3), r * V, look, rig.W('Body'), { facets: false, pupil: kind === 'main', d: kind === 'main' ? 0.75 : 0.9 });
  }
  // chelicerae: the bulging jaw bases at the front, with fangs folded under; palps either side
  for (const [sd, X] of SIDES) {
    const Ch = T.chelicera, b = at(0.03, sd > 0 ? PI - 1.05 : 1.05).p.add(V3(0, -Ch.r * V * 0.3, 0));
    rig.add('Chelicera' + X, 'Body', b, b.clone().add(V3(0, -Ch.len * V, Ch.len * V * 0.3)));
    const tip = b.clone().add(V3(sd * 0.01 * V, -Ch.len * V, Ch.len * V * 0.35));
    emit(B.part('body'), tube([b, b.clone().lerp(tip, 0.55).add(V3(0, 0, 0.012 * V)), tip], (u) => Ch.r * V * (1 - 0.35 * u), 6, 8), (u, a, P) => B.paint({ part: 'chelicera', u, P }), rig.W('Chelicera' + X));
    emit(B.part('body'), tube([tip, tip.clone().add(V3(-sd * 0.02 * V, -0.004 * V, -0.025 * V))], (u) => Ch.r * V * 0.3 * (1 - u), 3, 4, { cap1: 'point' }), 'claw', rig.W('Chelicera' + X));
  }
  const legs = [];
  T.legs.forEach((lg, i) => {
    for (const [sd, X] of SIDES) {
      const C0 = c(lg.s, -0.03).add(V3(sd * lg.x * V, 0, 0));
      const dirOut = V3(sd * Math.sin(lg.ang * DEG), 0, Math.cos(lg.ang * DEG));
      const C1 = C0.clone().addScaledVector(dirOut, (lg.coxa ?? 0.05) * V).add(V3(0, -0.01 * V, 0));
      const F = c(lg.s).setY(0).addScaledVector(dirOut, lg.reach * V);
      const lgd = leg(B, { id: X + (i + 1), side: sd, front: i === 0, parent: 'Body', C0, C1, F, len: lg.len, r: lg.r, tarRise: lg.tarRise ?? 20, femurBulge: 0.15, tibiaBulge: 0.05, pole: V3(sd * 0.35, 1, 0).normalize(), tarDir: dirOut });
      // (a tarantula's legs bristle with long hairs)
      if (T.setae) for (const [k, a0, b0] of [[1, 0, 1], [2, 1, 2], [3, 2, 3]]) {
        const pa = lgd.J[a0], pb = lgd.J[b0], dl = pb.clone().sub(pa), n = Math.round(T.setae.leg * B.det / 3);
        for (let h = 0; h < n; h++) {
          const t = (h + 0.5) / n, p0 = pa.clone().addScaledVector(dl, t), ang = h * 2.39996, out = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0);
          out.addScaledVector(dl.clone().normalize(), -out.dot(dl.clone().normalize())).normalize();
          const tip = p0.clone().addScaledVector(out, T.setae.len * V * 0.7).addScaledVector(dl.clone().normalize(), T.setae.len * V * 0.5);
          emit(B.part('hair', { group: 'hair' }), tube([p0, tip], (q) => T.setae.r * V * (1 - 0.85 * q), 1, 3, { cap0: 'flat', cap1: 'point' }), 'hair', rig.W(lgd.bones[k]));
        }
      }
      legs.push(lgd);
    }
  });
  // palps: short leg-like feelers in front (club-tipped in males)
  for (const [sd, X] of SIDES) {
    const Pp = T.palp, C0 = c(0.05, -0.04).add(V3(sd * 0.1 * V, 0, 0)), dir = V3(sd * 0.35, 0, 1).normalize();
    legs.push(Object.assign(leg(B, { id: 'P' + X, side: sd, parent: 'Body', C0, C1: C0.clone().addScaledVector(dir, 0.03 * V), F: c(0).setY(Pp.lift * V).addScaledVector(dir, Pp.reach * V), len: Pp.len, r: Pp.r, claws: false, tarRise: 10, femurBulge: 0.1, pole: V3(sd * 0.3, 1, 0.3).normalize(), tarDir: dir }), { palp: true }));
  }
  L.legs = legs;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  SCORPION PLAN: a low body of plates; the tail (metasoma) arched up over the back in five segments to the sting;
 *  pedipalps ending in heavy pincers
 * ════════════════════════════════════════════════════════════════════════════ */
function scorpionBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  B.y0 = T.y0;
  const c = (s, rise = 0) => V3(0, (T.y0 + rise) * V, (0.5 - s) * V);
  rig.add('Root', null, c(0.3));
  rig.add('Body', 'Root', c(0.3));
  const bs = T.body[T.body.length - 1][0];
  bodyPart(B, T.body, { name: 'body', rings: T.rings, pinch: 0.05, pinchTop: true, nt: 2.4, nb: 3, skin: rig.W('Body'), seg: 24, rad: 12, gloss: T.gloss });
  // the tail: five segments and the sting, arched up and forward over the back
  const tp = T.tail.path.map(q => c(bs, 0).add(V3(0, q[1] * V, -q[0] * V)));
  const curve = makePath(tp), n = 5, tailNames = [];
  for (let i = 0; i <= n; i++) { const name = i < n ? 'Tail' + (i + 1) : 'Telson'; rig.add(name, i ? tailNames[i - 1] : 'Body', curve.getPointAt(i / (n + 0.6))); tailNames.push(name); }
  const tr = prof(T.tail.r);
  const tg = loft({ curve, u1: n / (n + 0.6), seg: Math.round(40 * det), rad: 2 * Math.round(5 * det + 3), w: (u) => tr(u) * V, ht: (u) => tr(u) * V * 0.9, hb: (u) => tr(u) * V * 0.9, nt: 2.6, nb: 2.6, up: [0, 0, -1],
    bump: (u) => -0.12 * Math.exp(-(((fract(u * n + 0.5) - 0.5) / 0.08) ** 2)), cap0: 'flat', cap1: { type: 'round', len: 0.6, n: 2 }, bend: 0.4 });
  emit(B.part('body'), tg, (u, a, P) => (Math.abs(fract(u * n + 0.5) - 0.5) < 0.04 ? 'joint' : B.paint({ part: 'tail', u, a, P })), (u) => { const k = clamp(Math.floor(u * n + 0.08), 0, n - 1); return rig.W(tailNames[k]); });
  // the telson: a swollen venom bulb and the curved sting
  const tb = curve.getPointAt(n / (n + 0.6)), td = curve.getTangentAt(n / (n + 0.6));
  const bulbC = tb.clone().addScaledVector(td, T.tail.bulb * V);
  emit(B.part('body'), ellipsoid(bulbC, T.tail.bulb * V * 0.85, T.tail.bulb * V * 0.85, T.tail.bulb * V * 1.2, td, [0, 0, 1], 6, 10), (u, a, P) => B.paint({ part: 'telson', u, P }), rig.W('Telson'));
  const aculeus = [bulbC.clone().addScaledVector(td, T.tail.bulb * V), bulbC.clone().addScaledVector(td, T.tail.bulb * V * 1.9).add(V3(0, -T.tail.bulb * V * 0.5, 0)), bulbC.clone().addScaledVector(td, T.tail.bulb * V * 2.1).add(V3(0, -T.tail.bulb * V * 1.3, 0))];
  emit(B.part('body'), tube(aculeus, (u) => T.tail.bulb * V * 0.35 * (1 - u), 6, 6, { cap1: 'point' }), 'claw', rig.W('Telson'));
  L.tailNames = tailNames;
  // eyes: a median pair on top of the carapace, small lateral groups at its front corners
  for (const [sd] of SIDES) {
    compoundEye(B, c(0.08, (T.body[1][2]) * 0.98).add(V3(sd * 0.014 * V, 0, 0)), 0.011 * V, V3(sd * 0.5, 1, 0.2).normalize(), rig.W('Body'), { facets: false });
    for (let k = 0; k < 3; k++) compoundEye(B, c(0.015 + k * 0.012, T.body[0][2] * 0.6).add(V3(sd * (T.body[0][1] - 0.004) * V, 0, 0)), 0.005 * V, V3(sd, 0.3, 0.3).normalize(), rig.W('Body'), { facets: false });
  }
  // pedipalps with pincers
  const legs = [];
  for (const [sd, X] of SIDES) legs.push(pincer(B, { id: X, side: sd, parent: 'Body', C0: c(0.03, -0.02).add(V3(sd * 0.06 * V, 0, 0)), P: T.palp }));
  T.legs.forEach((lg, i) => {
    for (const [sd, X] of SIDES) {
      const C0 = c(lg.s, -0.04).add(V3(sd * lg.x * V, 0, 0)), dirOut = V3(sd * Math.sin(lg.ang * DEG), 0, Math.cos(lg.ang * DEG));
      const C1 = C0.clone().addScaledVector(dirOut, 0.04 * V).add(V3(0, -0.01 * V, 0)), F = c(lg.s).setY(0).addScaledVector(dirOut, lg.reach * V);
      legs.push(leg(B, { id: X + (i + 1), side: sd, parent: 'Body', C0, C1, F, len: lg.len, r: lg.r, tarRise: 25, femurBulge: 0.12, pole: V3(sd * 0.3, 1, 0).normalize(), tarDir: dirOut, spines: 2, gloss: T.gloss }));
    }
  });
  L.legs = legs.filter(l => !l.pincer); L.pincers = legs.filter(l => l.pincer);
}

/**
 * A pincered limb (scorpion palps, crab and lobster claws): arm segments from the body to the palm, the palm (hand)
 * with its fixed finger, and the movable finger (dactyl) on its own bone so the claw can open. P: { arm: [[x, y, z],
 * ...] the joints after C0 (× V, the left side; x mirrors), r: arm radii, palm: { len, w, h }, finger: { len, r },
 * open: rest gape (degrees), crusher: blunt molars }.
 */
function pincer(B, o) {
  const V = B.V, rig = B.rig, det = B.det, sd = o.side, X = o.id, P = o.P;
  const J = [o.C0, ...P.arm.map(q => o.C0.clone().add(V3(sd * q[0] * V, q[1] * V, q[2] * V)))];
  const names = P.arm.map((_, i) => ['Arm', 'Wrist', 'Carpus', 'Hand'][Math.min(i, 3)] + X + (i > 3 ? i : ''));
  const part = B.part('claws', { group: 'claws', gloss: P.gloss });
  names.forEach((n, i) => {
    rig.add(n, i ? names[i - 1] : o.parent, J[i], J[i + 1]);
    if (i < names.length - 1) {
      const g = loft({ pts: [J[i], J[i].clone().lerp(J[i + 1], 0.5), J[i + 1]], seg: Math.round(6 * det), rad: 2 * Math.round(4 * det + 2), w: (u) => P.r[i] * V * (1 + 0.25 * Math.sin(PI * u)), ht: (u) => P.r[i] * V * (P.flat ?? 0.8) * (1 + 0.25 * Math.sin(PI * u)), hb: (u) => P.r[i] * V * (P.flat ?? 0.8) * (1 + 0.25 * Math.sin(PI * u)), up: [0, 1, 0],
        cap0: { type: 'round', len: 0.6, n: 2 }, cap1: { type: 'round', len: 0.6, n: 2 }, bend: 0.3 });
      emit(part, g, (u, a, Pp) => B.paint({ part: 'arm', seg: i, u, a, P: Pp, side: sd }), rig.W(n));
    }
  });
  // the hand: a swollen palm from the last joint, its fixed finger running on; the movable finger hinged on the outside
  const hand = names[names.length - 1], H0 = J[J.length - 1];
  const dir = P.palmDir ? V3(sd * P.palmDir[0], P.palmDir[1], P.palmDir[2]).normalize() : J[J.length - 1].clone().sub(J[J.length - 2]).normalize();
  const side = new THREE.Vector3().crossVectors(V3(0, 1, 0), dir).normalize();
  const palmEnd = H0.clone().addScaledVector(dir, P.palm.len * V);
  const pg = loft({ pts: [H0.clone().addScaledVector(dir, -0.02 * V), H0.clone().addScaledVector(dir, P.palm.len * V * 0.5), palmEnd], seg: Math.round(10 * det), rad: 2 * Math.round(6 * det + 2),
    w: prof([[0, P.palm.w * 0.6], [0.35, P.palm.w], [1, P.palm.w * 0.7]].map(k => [k[0], k[1] * V])), ht: prof([[0, P.palm.h * 0.6], [0.35, P.palm.h], [1, P.palm.h * 0.75]].map(k => [k[0], k[1] * V])), hb: prof([[0, P.palm.h * 0.6], [0.35, P.palm.h], [1, P.palm.h * 0.75]].map(k => [k[0], k[1] * V])),
    up: [0, 1, 0], nt: P.angular ? 1.35 : 2, nb: P.angular ? 1.35 : 2, cap0: { type: 'round', len: 0.6, n: 2 }, cap1: { type: 'round', len: 0.4, n: 2 }, bend: 0.3, bump: P.bumpy ? (u, a, x, y) => 0.05 * (fbm(x * 400 / V, y * 400 / V, u * 30, 3, 2) - 0.5) : null });
  emit(part, pg, (u, a, Pp) => B.paint({ part: 'palm', u, a, P: Pp, side: sd }), rig.W(hand));
  const fingerAt = (base, k, w0, nm) => {
    const pts = [base, base.clone().addScaledVector(dir, P.finger.len * V * 0.55).addScaledVector(side, -k * sd * P.finger.r * V * 0.4), base.clone().addScaledVector(dir, P.finger.len * V).addScaledVector(side, -k * sd * P.finger.r * V * 1.2)];
    emit(part, tube(pts, (u) => P.finger.r * V * w0 * (1 - 0.7 * u) * (P.crusher ? 1 + 0.3 * Math.max(0, Math.sin(u * 18)) : 1), Math.round(8 * det), 2 * Math.round(3 * det + 2), { cap1: 'point' }), (u, a, Pp) => B.paint({ part: 'finger', u, a, P: Pp, side: sd }), rig.W(nm));
  };
  fingerAt(palmEnd.clone().addScaledVector(side, sd * P.palm.w * V * 0.35).addScaledVector(dir, -0.01 * V), 1, 1, hand);
  const dBase = palmEnd.clone().addScaledVector(side, -sd * P.palm.w * V * 0.45).addScaledVector(dir, -0.015 * V);
  rig.add('Finger' + X, hand, dBase, dBase.clone().addScaledVector(dir, P.finger.len * V));
  fingerAt(dBase, -1, 0.95, 'Finger' + X);
  return { pincer: true, id: X, side: sd, bones: names, finger: 'Finger' + X, open: P.open ?? 0, dir, side3: side };
}

/* ════════════════════════════════════════════════════════════════════════════
 *  CRAB PLAN: a wide domed carapace, claws folded in front, four pairs of walking legs (a swimming crab's last pair are
 *  paddles), eyes on stalks. The hermit crab: a small crab body whose soft abdomen curls into a borrowed shell.
 * ════════════════════════════════════════════════════════════════════════════ */
function crabBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  B.y0 = T.y0;
  const c = (s, rise = 0) => V3(0, (T.y0 + rise) * V, (0.5 - s) * V);
  rig.add('Root', null, c(0.45));
  rig.add('Body', 'Root', c(0.45));
  const cara = bodyPart(B, T.carapace, { name: 'carapace', nt: T.nt ?? 1.7, nb: T.nb ?? 3.2, skin: rig.W('Body'), seg: 18, rad: 16, gloss: T.gloss, bump: T.bump, sect: T.sect, cap0: T.cap0 });
  // the blue crab's long lateral spines and the teeth along the front margin
  if (T.spines) for (const [sd] of SIDES) {
    const Sp = T.spines, base = cara.at(cara.uOf(Sp.s), sd > 0 ? PI : 0).p, d = V3(sd, Sp.up ?? 0.05, Sp.fwd ?? 0.1).normalize();
    emit(B.part('body'), tube([base.clone().addScaledVector(d, -0.04 * V), base.clone().addScaledVector(d, Sp.len * V)], (u) => Sp.r * V * (1 - u), 4, 6, { cap0: 'flat', cap1: 'point' }), 'pattern', rig.W('Body'));
    for (let k = 1; k <= (Sp.teeth ?? 0); k++) {
      const t = k / (Sp.teeth + 1), s = lerp(0.06, Sp.s - 0.03, t), q = cara.at(cara.uOf(s), sd > 0 ? PI - 0.15 : 0.15);
      const dd = q.n.clone().add(V3(0, 0, 0.6)).normalize();
      emit(B.part('body'), tube([q.p.clone().addScaledVector(dd, -0.01 * V), q.p.clone().addScaledVector(dd, 0.04 * V)], (u) => 0.018 * V * (1 - u), 2, 4, { cap0: 'flat', cap1: 'point' }), 'back', rig.W('Body'));
    }
  }
  // eyes on stalks in their sockets at the front
  for (const [sd, X] of SIDES) {
    const E = T.eyes, b = c(0.02, E.y).add(V3(sd * E.x * V, 0, 0)), tip = b.clone().add(V3(sd * E.out * V, E.len * V, E.fwd * V));
    rig.add('Eyestalk' + X, 'Body', b, tip);
    emit(B.part('body'), tube([b, b.clone().lerp(tip, 0.5), tip], E.r * V, 4, 6, { cap1: 'flat' }), 'body', rig.W('Eyestalk' + X));
    compoundEye(B, tip.clone(), E.r * V * 1.35, tip.clone().sub(b).normalize(), rig.W('Eyestalk' + X), { d: 1, cell: 2 });
  }
  // short antennae and the mouthparts' covering plates
  for (const [sd, X] of SIDES) antenna(B, { X, side: sd, parent: 'Body', P0: c(0.015, 0.0).add(V3(sd * 0.03 * V, 0, 0)), dir: V3(sd * 0.3, 0.2, 1), len: T.antenna ?? 0.12, r: 0.006, kind: 'thread', droop: 0.1, splay: 0.2 });
  sheet(B.part('body'), { nu: 3, nv: 3, f: (u, v) => c(0.04 + v * 0.14, -T.carapace[2][3] * 0.85).add(V3((u - 0.5) * 0.18 * V, 0, 0)), th: 0.01 * V, zone: 'belly', skin: rig.W('Body') });
  // the hermit crab's shell and the soft abdomen inside it
  if (T.shell) shellBuild(B, T, c);
  const legs = [];
  for (const [sd, X] of SIDES) { const P = sd > 0 ? T.claw : { ...T.claw, ...(T.clawR || {}) }; legs.push(pincer(B, { id: X, side: sd, parent: 'Body', C0: c(T.claw.s, -0.02).add(V3(sd * T.claw.x * V, 0, 0)), P })); }
  T.legs.forEach((lg, i) => {
    for (const [sd, X] of SIDES) {
      const C0 = c(lg.s, -0.04).add(V3(sd * lg.x * V, 0, 0)), dirOut = V3(sd * Math.sin(lg.ang * DEG), 0, Math.cos(lg.ang * DEG));
      const C1 = C0.clone().addScaledVector(dirOut, 0.05 * V).add(V3(0, -0.01 * V, 0)), F = c(lg.s).setY(0).addScaledVector(dirOut, lg.reach * V);
      const L1 = leg(B, { id: X + (i + 1), side: sd, parent: 'Body', C0, C1, F, len: lg.len, r: lg.r, flat: 0.62, tarRise: lg.tarRise ?? 35, femurBulge: 0.1, tibiaBulge: 0.08, pole: V3(sd * 0.5, 1, 0).normalize(), tarDir: dirOut, claws: false, gloss: T.gloss });
      if (lg.paddle) sheet(B.part('legs'), { nu: 3, nv: 3, f: (u, v) => L1.J[2].clone().lerp(L1.J[3], 0.15 + 0.85 * u).add(V3(0, (v - 0.5) * lg.paddle * V * Math.sin(PI * clamp(u * 1.1, 0, 1)), 0)), th: 0.008 * V, zone: (u, v, face, P) => B.paint({ part: 'leg', seg: 3, u, P }), skin: rig.W(L1.bones[3]) });
      legs.push(L1);
    }
  });
  L.legs = legs.filter(l => !l.pincer); L.pincers = legs.filter(l => l.pincer);
}

/**
 * A hermit crab's borrowed shell: a turbinate snail shell lying on its side behind the crab. Its whorls are a
 * logarithmic helicospiral, each turn W times as wide as the last and dropping down the axis in proportion, the tube
 * about as thick as its distance from the axis so the whorls press together along their sutures; the wide body whorl
 * ends in the aperture, facing forward, where the crab's soft abdomen goes in.
 */
function shellBuild(B, T, c) {
  const V = B.V, rig = B.rig, det = B.det, Sh = T.shell;
  // (on the root, so the crab can draw itself back into it)
  rig.add('Shell', 'Root', c(Sh.s, Sh.y), c(Sh.s + 0.4, Sh.y));
  const turns = Sh.turns ?? 4.5, W = Sh.grow ?? 1.85, k = Math.log(W) / TAU, alpha = Sh.tube ?? 0.8, drop = Sh.drop ?? 1.15;
  const n = Math.round(90 * det), R0 = Sh.r * V;
  // the coiling axis runs back and up from the aperture toward the apex
  const ax = V3(0, 0.35, -1).normalize(), e1 = V3(1, 0, 0), e2 = new THREE.Vector3().crossVectors(ax, e1).normalize();
  const mouth = c(Sh.s, Sh.y);
  const pts = [], rad = [];
  for (let i = 0; i <= n; i++) {
    const th = (i / n - 1) * turns * TAU, r = R0 * Math.exp(k * th);
    // (θ ≤ 0: the apex at -turns, the aperture at 0; the spire rises along the axis as the whorls shrink)
    pts.push(mouth.clone().addScaledVector(ax, (R0 - r) * drop).addScaledVector(e1, Math.cos(th) * r).addScaledVector(e2, Math.sin(th) * r));
    rad.push(r * alpha);
  }
  pts.reverse(); rad.reverse();
  const curve = makePath(pts), RR = prof(rad.map((r, i) => [i / n, r]));
  const g = loft({ curve, seg: Math.round(130 * det), rad: 2 * Math.round(8 * det + 3), w: RR, ht: RR, hb: RR, up: [0, 0, 1], cap0: { type: 'round', len: 0.8, n: 2 }, cap1: 'open', bend: 0.25, antifold: false,
    bump: (u, a) => 0.04 * Math.max(0, Math.cos(a * 9)) ** 3 * u + 0.03 * Math.max(0, Math.cos(u * 220)) ** 6 });
  emit(B.part('shell', { group: 'shell' }), g, (u, a, P) => B.paint({ part: 'shell', u, a, P }), rig.W('Shell'));
  // the lip round the aperture, a little flared
  const end = curve.getPointAt(1), tg = curve.getTangentAt(1), rr = RR(1);
  const lip = loft({ pts: [end.clone().addScaledVector(tg, -0.02 * V), end.clone().addScaledVector(tg, 0.01 * V)], seg: 2, rad: 2 * Math.round(8 * det + 3), w: (u) => rr * (1 + 0.12 * u), ht: (u) => rr * (1 + 0.12 * u), hb: (u) => rr * (1 + 0.12 * u), up: [0, 0, 1], cap0: 'open', cap1: 'open', bend: 0 });
  emit(B.part('shell'), lip, 'belly', rig.W('Shell'));
}

/* ════════════════════════════════════════════════════════════════════════════
 *  LOBSTER PLAN (lobsters, shrimps): a long carapace with its beak (rostrum), a tail of six overlapping rings ending in
 *  the tail fan, big claws (lobsters) or slender first legs (shrimps), long antennae
 * ════════════════════════════════════════════════════════════════════════════ */
function lobsterBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  B.y0 = T.y0;
  const c = (s, rise = 0) => V3(0, (T.y0 + rise) * V, (0.5 - s) * V);
  const cs = T.carapace[T.carapace.length - 1][0];
  rig.add('Root', null, c(cs * 0.6));
  rig.add('Body', 'Root', c(cs * 0.6));
  rig.add('Head', 'Body', c(0.12), c(0));
  bodyPart(B, T.carapace, { name: 'carapace', nt: T.nt ?? 2, nb: T.nb ?? 2.4, skin: (s) => rig.W2('Head', 'Body', sstep(0.08, 0.16, s)), seg: 18, rad: 12, gloss: T.gloss, bump: T.bump });
  // the tail: six segments on a chain, their overlapping rings painted and pinched, then the fan
  const tail = T.tail, n = 6, tailNames = [];
  for (let i = 0; i < n; i++) { const s = lerp(cs - 0.01, tail[tail.length - 1][0], i / n); const name = 'Tail' + (i + 1); rig.add(name, i ? tailNames[i - 1] : 'Body', c(s, T.tailRise ?? 0)); tailNames.push(name); }
  const s0 = tail[0][0], s1 = tail[tail.length - 1][0], rings = Array.from({ length: n - 1 }, (_, i) => lerp(s0, s1, (i + 1) / n));
  const tspec = rig.spec(tailNames, tailNames.map((_, i) => lerp(s0, s1, i / n)), 0.2);
  bodyPart(B, tail, { name: 'tail', rings, pinch: 0.08, pinchTop: true, ringW: 0.01, nt: 2.2, nb: 3, skin: (s) => rig.chain(tspec, s), seg: 30, rad: 12, gloss: T.gloss });
  // swimmerets under the tail
  for (let i = 0; i < 5; i++) for (const [sd] of SIDES) {
    const s = lerp(s0, s1, (i + 0.5) / n), b = c(s, -tail[0][3] * 0.7).add(V3(sd * 0.02 * V, 0, 0));
    emit(B.part('legs'), tube([b, b.clone().add(V3(sd * 0.005 * V, -0.05 * V, -0.01 * V))], 0.008 * V, 2, 4, { cap1: 'round' }), 'belly', rig.W(tailNames[Math.min(n - 1, i + 1)]));
  }
  // tail fan: the telson and two pairs of uropods
  const fan = T.fan, fb = c(s1 - 0.01, T.tailRise ?? 0);
  rig.add('Fan', tailNames[n - 1], fb, fb.clone().add(V3(0, 0, -fan.len * V)));
  for (const k of [-2, -1, 0, 1, 2]) {
    const a = k * (fan.spread ?? 22) * DEG, d = V3(Math.sin(a), -0.08, -Math.cos(a)).normalize(), w = (k === 0 ? fan.w : fan.w * 0.9) * V, ln = (k === 0 ? fan.len : fan.len * 0.95) * V;
    const side = V3(Math.cos(a), 0, Math.sin(a));
    sheet(B.part('body'), { nu: 4, nv: 3, f: (u, v) => fb.clone().addScaledVector(d, u * ln).addScaledVector(side, (v - 0.5) * w * (0.55 + 0.45 * Math.sin(PI * clamp(u * 0.9 + 0.1, 0, 1)))), th: 0.008 * V, zone: (u, v, face, P) => B.paint({ part: 'fan', u, v, k, P }), skin: rig.W('Fan') });
  }
  // the rostrum (beak) between the eyes, eyes on short stalks
  if (T.rostrum) { const R = T.rostrum, b = c(0.06, R.y); emit(B.part('body'), tube([b, b.clone().add(V3(0, R.rise * V, R.len * V))], (u) => R.r * V * (1 - 0.9 * u), 5, 6, { cap1: 'point' }), 'body', rig.W('Head')); }
  for (const [sd, X] of SIDES) {
    const E = T.eyes, b = c(0.04, E.y).add(V3(sd * E.x * V, 0, 0)), tip = b.clone().add(V3(sd * E.out * V, E.up * V, E.fwd * V));
    emit(B.part('body'), tube([b, tip], E.r * V * 0.7, 3, 6, { cap1: 'flat' }), 'body', rig.W('Head'));
    compoundEye(B, tip, E.r * V, tip.clone().sub(b).normalize(), rig.W('Head'), { d: 1, cell: 2.2 });
    // antennae: very long whips; antennules: a short forked pair inside them
    const A = T.antenna;
    antenna(B, { X, side: sd, parent: 'Head', P0: c(0.03, A.y).add(V3(sd * A.x * V, 0, 0)), dir: V3(sd * A.dir[0], A.dir[1], A.dir[2]), len: A.len, r: A.r, kind: 'whip', droop: A.droop, splay: A.splay, taper: 0.85, segs: 60 });
    for (const k of [-1, 1]) { const b2 = c(0.02, A.y + 0.02).add(V3(sd * 0.02 * V, 0, 0)); emit(B.part('antennae'), tube([b2, b2.clone().add(V3(sd * (0.03 + 0.02 * k) * V, 0.04 * V, (T.antennule ?? 0.18) * V))], (u) => 0.006 * V * (1 - 0.7 * u), 6, 4, { cap1: 'point' }), 'accent', rig.W('Head')); }
  }
  L.tailNames = tailNames;
  const legs = [];
  if (T.claw) for (const [sd, X] of SIDES) { const P = sd > 0 ? T.claw : { ...T.claw, ...(T.clawR || {}) }; legs.push(pincer(B, { id: X, side: sd, parent: 'Body', C0: c(T.claw.s, -0.03).add(V3(sd * T.claw.x * V, 0, 0)), P })); }
  T.legs.forEach((lg, i) => {
    for (const [sd, X] of SIDES) {
      const C0 = c(lg.s, -0.04).add(V3(sd * lg.x * V, 0, 0)), dirOut = V3(sd * Math.sin(lg.ang * DEG), 0, Math.cos(lg.ang * DEG));
      const C1 = C0.clone().addScaledVector(dirOut, 0.03 * V).add(V3(0, -0.01 * V, 0)), F = c(lg.s).setY(0).addScaledVector(dirOut, lg.reach * V);
      legs.push(leg(B, { id: X + (i + 1), side: sd, parent: 'Body', C0, C1, F, len: lg.len, r: lg.r, flat: 0.85, tarRise: lg.tarRise ?? 30, femurBulge: 0.08, tibiaBulge: 0.04, pole: V3(sd * 0.45, 1, 0).normalize(), tarDir: dirOut, claws: false, gloss: T.gloss }));
    }
  });
  L.legs = legs.filter(l => !l.pincer); L.pincers = legs.filter(l => l.pincer);
}

/* ════════════════════════════════════════════════════════════════════════════
 *  ISOPOD PLAN (the pill bug): a domed back of a head, seven overlapping plates and a short tail, on a chain that rolls
 *  it into a ball; seven pairs of short legs, short elbowed antennae
 * ════════════════════════════════════════════════════════════════════════════ */
function isopodBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig;
  B.y0 = T.y0;
  const c = (s, rise = 0) => V3(0, (T.y0 + rise) * V, (0.5 - s) * V);
  const n = T.plates.length - 1, names = [];
  rig.add('Root', null, c(0.5));
  // (the chain runs from the middle plate forward to the head and back to the tail, so it can curl both ways)
  const mid = Math.floor(n / 2);
  rig.add('Body', 'Root', c(T.plates[mid]));
  for (let i = mid - 1; i >= 0; i--) { const name = 'Seg' + (i + 1); rig.add(name, i === mid - 1 ? 'Body' : 'Seg' + (i + 2), c(T.plates[i + 1])); }
  for (let i = mid + 1; i <= n; i++) { const name = 'Seg' + (i + 1); rig.add(name, i === mid + 1 ? 'Body' : 'Seg' + i, c(T.plates[i - 1] + 0.001)); }
  for (let i = 0; i <= n; i++) names.push(i === mid ? 'Body' : 'Seg' + (i + 1));
  L.segNames = names; L.segMid = mid;
  const segOf = (s) => { let k = 0; while (k < n && s > T.plates[k + 1]) k++; return k; };
  const bspec = rig.spec(names, T.plates.slice(0, n + 1), 0.12);
  bodyPart(B, T.body, { name: 'body', rings: T.plates.slice(1, n), pinch: 0.07, pinchTop: true, ringW: 0.012, ringLine: 0.008, nt: 1.6, nb: 4, skin: (s) => rig.chain(bspec, s), seg: 60, rad: 16, gloss: T.gloss });
  // antennae: short and elbowed
  for (const [sd, X] of SIDES) antenna(B, { X, side: sd, parent: names[0], P0: c(0.02, -0.02).add(V3(sd * 0.1 * V, 0, 0)), dir: V3(sd * 0.6, 0.15, 1), len: 0.28, r: 0.015, kind: 'elbow', scape: 0.45 });
  // seven pairs of short legs, tucked under the plates
  const legs = [];
  for (let i = 0; i < 7; i++) {
    const s = lerp(0.18, 0.72, i / 6), bone = names[segOf(s)];
    for (const [sd, X] of SIDES) {
      const C0 = c(s, -0.1).add(V3(sd * 0.12 * V, 0, 0)), dirOut = V3(sd * 0.85, 0, lerp(0.45, -0.45, i / 6)).normalize();
      legs.push(leg(B, { id: X + (i + 1), side: sd, parent: bone, C0, C1: C0.clone().addScaledVector(dirOut, 0.03 * V), F: c(s).setY(0).addScaledVector(dirOut, 0.27 * V), len: [0.03, 0.09, 0.08, 0.07], r: [0.02, 0.016, 0.012, 0.008], tarRise: 30, pole: V3(sd * 0.3, 1, 0).normalize(), tarDir: dirOut, claws: false }));
    }
  }
  L.legs = legs;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  CENTIPEDE PLAN: a chain of flattened, plated segments, each with its pair of legs; the head's long antennae and the
 *  poison claws (forcipules) curled under it; the last pair of legs long and trailing
 * ════════════════════════════════════════════════════════════════════════════ */
function centipedeBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det, n = T.segments;
  B.y0 = T.y0;
  const c = (s, rise = 0) => V3(0, (T.y0 + rise) * V, (0.5 - s) * V);
  const sAt = (i) => lerp(T.head, 1, i / n);
  rig.add('Root', null, c(0.5));
  const names = [];
  // (the chain runs back from the head, so a wave can run down it)
  rig.add('Head', 'Root', c(T.head * 0.5), c(0));
  for (let i = 0; i < n; i++) { const name = 'Seg' + (i + 1); rig.add(name, i ? names[i - 1] : 'Root', c(sAt(i))); names.push(name); }
  const spec = rig.spec(['Head', ...names], [0, ...names.map((_, i) => sAt(i))], 0.2);
  const rings = names.slice(1).map((_, i) => sAt(i + 1));
  bodyPart(B, T.body, { name: 'body', rings, pinch: 0.12, ringW: 0.006, ringLine: 0.003, nt: 1.7, nb: 3, skin: (s) => rig.chain(spec, s), seg: n * 5, rad: 10, gloss: T.gloss });
  for (const [sd, X] of SIDES) {
    antenna(B, { X, side: sd, parent: 'Head', P0: c(0.004, 0.005).add(V3(sd * 0.008 * V, 0, 0)), dir: V3(sd * 0.45, 0.1, 1), len: T.antenna, r: 0.006, kind: 'thread', droop: 0.05, splay: 0.15, segs: 17, taper: 0.7 });
    // forcipules: the first legs turned into curved poison claws under the head
    const b = c(T.head * 0.8, -0.012).add(V3(sd * 0.012 * V, 0, 0));
    rig.add('Forcipule' + X, 'Head', b, b.clone().add(V3(0, 0, 0.02 * V)));
    emit(B.part('head'), tube([b, b.clone().add(V3(sd * 0.012 * V, -0.004 * V, 0.012 * V)), b.clone().add(V3(sd * 0.002 * V, -0.004 * V, 0.024 * V)), b.clone().add(V3(-sd * 0.008 * V, -0.002 * V, 0.03 * V))], (u) => 0.007 * V * (1 - 0.8 * u), 8, 5, { cap1: 'point' }), (u, a, P) => (u > 0.75 ? 'claw' : 'accent'), rig.W('Forcipule' + X));
  }
  const legs = [];
  for (let i = 0; i < n; i++) {
    const s = sAt(i) + 0.4 / n, last = i === n - 1;
    for (const [sd, X] of SIDES) {
      const C0 = c(s, -0.01).add(V3(sd * T.width * 0.8 * V, 0, 0)), ang = last ? 150 : lerp(70, 105, i / (n - 1)), dirOut = V3(sd * Math.sin(ang * DEG), 0, Math.cos(ang * DEG));
      const reach = last ? T.reach * 1.6 : T.reach;
      const lenK = last ? 1.9 : 1;
      legs.push(leg(B, { id: X + (i + 1), side: sd, parent: names[i], C0, C1: C0.clone().addScaledVector(dirOut, 0.006 * V), F: c(s).setY(last ? 0.004 * V : 0).addScaledVector(dirOut, reach * V), len: T.leg.map(x => x * lenK), r: T.legR, tarRise: last ? 5 : 22, femurBulge: 0.1, pole: V3(sd * 0.3, 1, 0).normalize(), tarDir: dirOut, claws: false, lite: true }));
    }
  }
  L.legs = legs; L.segNames = names;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  LIMULUS PLAN (the horseshoe crab): a domed horseshoe shield, a hinged spiny hind shield, a long tail spine; the
 *  legs out of sight beneath
 * ════════════════════════════════════════════════════════════════════════════ */
function limulusBuild(B, S, p, L) {
  const T = S.T, V = S.V, rig = B.rig, det = B.det;
  B.y0 = T.y0;
  const c = (s, rise = 0) => V3(0, (T.y0 + rise) * V, (0.5 - s) * V);
  rig.add('Root', null, c(0.3));
  rig.add('Body', 'Root', c(0.3));
  rig.add('Opisthosoma', 'Body', c(T.hinge), c(T.hinge + 0.3));
  rig.add('Telson', 'Opisthosoma', c(T.telson.s), c(T.telson.s + T.telson.len));
  // the prosoma: a horseshoe dome with a raised keel and two ridges carrying the eyes
  const pro = bodyPart(B, T.prosoma, { name: 'prosoma', nt: 2.2, nb: 6, skin: rig.W('Body'), seg: 18, rad: 22, gloss: T.gloss,
    bump: (s, a) => 0.08 * Math.exp(-(((a - PI / 2) / 0.08) ** 2)) + 0.05 * Math.exp(-(((Math.abs(a - PI / 2) - 0.55) / 0.08) ** 2)) * sstep(0.1, 0.25, s) });
  bodyPart(B, T.opisthosoma, { name: 'opisthosoma', nt: 2, nb: 5, skin: rig.W('Opisthosoma'), seg: 12, rad: 18, gloss: T.gloss,
    bump: (s, a) => 0.08 * Math.exp(-(((a - PI / 2) / 0.1) ** 2)) });
  // the spines along the hind shield's edges
  for (const [sd] of SIDES) for (let k = 0; k < 6; k++) {
    const s = lerp(T.hinge + 0.04, T.opisthosoma[T.opisthosoma.length - 1][0] - 0.04, k / 5), q = c(s, 0).add(V3(sd * lerp(T.opisthosoma[1][1], T.opisthosoma[T.opisthosoma.length - 2][1], k / 5) * V * 0.98, 0, 0));
    emit(B.part('body'), tube([q, q.clone().add(V3(sd * 0.03 * V, -0.005 * V, -0.01 * V))], (u) => 0.008 * V * (1 - u), 2, 4, { cap0: 'flat', cap1: 'point' }), 'back', rig.W('Opisthosoma'));
  }
  const tl = T.telson, tb = c(tl.s);
  emit(B.part('body'), tube([tb, tb.clone().add(V3(0, 0.01 * V, -tl.len * V * 0.5)), tb.clone().add(V3(0, -0.005 * V, -tl.len * V))], (u) => tl.r * V * (1 - 0.85 * u), Math.round(12 * det), 6, { cap1: 'point', nt: 2.6 }), 'back', rig.W('Telson'));
  // compound eyes on the ridges, a pair of tiny median eyes at the front of the keel
  for (const [sd] of SIDES) {
    const surf = pro.at(pro.uOf(0.22), sd > 0 ? PI / 2 + 0.62 : PI / 2 - 0.62);
    compoundEye(B, surf.p.clone().addScaledVector(surf.n, -0.004 * V), 0.022 * V, surf.n.clone().add(V3(sd * 0.4, 0, 0.1)).normalize(), rig.W('Body'), { w: 0.6, h: 0.8, d: 0.5, cell: 2 });
  }
  // legs: five pairs folded beneath the shield, their tips just showing
  const legs = [];
  for (let i = 0; i < 5; i++) {
    const s = lerp(0.12, 0.38, i / 4);
    for (const [sd, X] of SIDES) {
      const C0 = c(s, -0.06).add(V3(sd * 0.04 * V, 0, 0)), dirOut = V3(sd * 0.9, 0, lerp(0.4, -0.5, i / 4)).normalize();
      legs.push(leg(B, { id: X + (i + 1), side: sd, parent: 'Body', C0, C1: C0.clone().addScaledVector(dirOut, 0.02 * V), F: c(s).setY(0).addScaledVector(dirOut, 0.26 * V), len: [0.02, 0.1, 0.09, 0.08], r: [0.018, 0.014, 0.011, 0.008], tarRise: 30, pole: V3(sd * 0.3, 1, 0).normalize(), tarDir: dirOut, claws: false }));
    }
  }
  L.legs = legs;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  PAINT HELPERS
 * ════════════════════════════════════════════════════════════════════════════ */
/** distance in wing space from (t, c) to the vein segment [t0, c0, t1, c1] */
function veinD(t, c, v) {
  const [t0, c0, t1, c1] = v, dt = t1 - t0, dc = c1 - c0, l2 = dt * dt + dc * dc || 1e-9;
  const k = clamp(((t - t0) * dt + (c - c0) * dc) / l2, 0, 1);
  return Math.hypot(t - t0 - k * dt, c - c0 - k * dc);
}
const onVein = (t, c, list, w) => list.some(v => veinD(t, c, v) < w);
/** a reticulated net of cells `cell` metres across, lines w of a cell wide (dragonfly wings, scale nets) */
const net = (P, cell, w, seed) => { const [f1, f2] = worley(P.x / cell, P.y / cell, P.z / cell, seed); return f2 - f1 < w; };
const spotAt = (P, cell, r, seed) => worley(P.x / cell, P.y / cell, P.z / cell, seed)[0] < r;
/** radiating veins of a butterfly wing: a closed cell near the root and veins running out from it to the margin */
const lepVeins = (fore) => fore
  ? [[0.02, 0.02, 1, 0.02], [0.04, 0.3, 0.42, 0.18], [0.04, 0.62, 0.4, 0.62], [0.42, 0.18, 0.4, 0.62], [0.42, 0.18, 0.98, 0.1], [0.42, 0.2, 0.96, 0.24], [0.41, 0.3, 0.9, 0.4], [0.4, 0.44, 0.82, 0.58], [0.4, 0.62, 0.72, 0.78], [0.3, 0.75, 0.6, 0.95], [0.05, 0.85, 0.45, 1]]
  : [[0.02, 0.04, 0.9, 0.04], [0.04, 0.35, 0.36, 0.3], [0.04, 0.62, 0.34, 0.66], [0.36, 0.3, 0.34, 0.66], [0.36, 0.3, 0.95, 0.2], [0.36, 0.42, 0.95, 0.45], [0.35, 0.55, 0.9, 0.68], [0.34, 0.66, 0.8, 0.86], [0.2, 0.7, 0.5, 1], [0.05, 0.8, 0.25, 1]];
/** distance (in wing space) in from the wing's outer margin: the tip and the trailing edge toward it */
const marginD = (t, c, fore) => fore ? Math.min((1 - t) * 1.6, (1 - c) * (0.3 + 1.2 * t), c * 3 + (1 - t) * 0.6) : Math.min((1 - t) * 1.2, (1 - c) * (0.4 + t), c * 2 + (1 - t));

/* ════════════════════════════════════════════════════════════════════════════
 *  SPECIES — insect tables: y0 (the body's axis above the ground), head / thorax / abdomen stations [s, half-width,
 *  top, bottom, rise] (× V, s from the front of the head), eye { s, a (angle from the side up), r }, antenna { s, a,
 *  dir, len, r, kind }, legs [{ s, x (where the coxa leaves the body), foot: [out, z] (where the foot rests, × V; z
 *  from the middle of the animal's length forward), len: [coxa, femur, tibia, tarsus], r: radii }], wings [{ s, span,
 *  lead, trail, kind, ... }] and elytra { from, to, w, h }. Other plans follow the same pattern with their own parts.
 *  Motion: gait { lambda (stride × V), duty, lift (× V), period (s), pat }, and how the animal flies.
 * ════════════════════════════════════════════════════════════════════════════ */
const TRIPOD = { L1: 0, R2: 0.04, L3: 0.08, R1: 0.5, L2: 0.54, R3: 0.58 };
const TETRAPOD = { L1: 0, R2: 0.03, L3: 0.06, R4: 0.09, R1: 0.5, L2: 0.53, R3: 0.56, L4: 0.59 };
// a crab running sideways: the legs on each side move in alternating fours
const CRABWISE = { L1: 0, L3: 0.04, R2: 0.08, R4: 0.12, L2: 0.5, L4: 0.54, R1: 0.58, R3: 0.62 };

const BUTTERFLY_LEGS = (k = 1) => [
  // (brush-footed butterflies carry their small forelegs folded against the chest)
  { s: 0.16, x: 0.04, foot: [0.08, 0.36], footY: 0.12, len: [0.03, 0.08, 0.07, 0.04].map(x => x * k), r: [0.012, 0.01, 0.008, 0.006] },
  { s: 0.26, x: 0.05, foot: [0.3, 0.32], len: [0.04, 0.18, 0.2, 0.18].map(x => x * k), r: [0.014, 0.011, 0.008, 0.005] },
  { s: 0.34, x: 0.05, foot: [0.32, 0.02], len: [0.04, 0.2, 0.22, 0.2].map(x => x * k), r: [0.014, 0.011, 0.008, 0.005] },
];

// a bumblebee's build: a big furry thorax, a round abdomen, short wings and stout hind legs
const T_BUMBLEBEE = {
  y0: 0.2,
  head: [[0, 0.07, 0.07, 0.08, -0.03], [0.05, 0.12, 0.1, 0.1, -0.01], [0.11, 0.12, 0.1, 0.1, 0.0], [0.16, 0.07, 0.07, 0.07, 0.0]],
  thorax: [[0.15, 0.09, 0.09, 0.09, 0], [0.2, 0.17, 0.18, 0.16, 0.01], [0.33, 0.18, 0.19, 0.17, 0.01], [0.42, 0.13, 0.14, 0.12, 0], [0.46, 0.06, 0.06, 0.06, 0]],
  abdomen: [[0.45, 0.08, 0.08, 0.08, -0.01], [0.52, 0.19, 0.19, 0.17, -0.015], [0.68, 0.21, 0.2, 0.18, -0.025], [0.86, 0.16, 0.15, 0.13, -0.035], [1, 0.03, 0.03, 0.03, -0.04]],
  abRings: [0.54, 0.62, 0.7, 0.78, 0.87], abPinch: 0.02,
  eye: { s: 0.07, a: 0.22, r: 0.05, h: 1.4, w: 0.7, fwd: 0.15 }, antenna: { s: 0.03, a: 1.1, dir: [0.4, 0.55, 1], len: 0.36, r: 0.013, kind: 'elbow', scape: 0.38 },
  legs: [
    { s: 0.22, x: 0.07, foot: [0.3, 0.36], len: [0.05, 0.16, 0.14, 0.15], r: [0.03, 0.03, 0.026, 0.014] },
    { s: 0.31, x: 0.08, foot: [0.38, 0.06], len: [0.05, 0.19, 0.18, 0.16], r: [0.03, 0.03, 0.026, 0.014] },
    { s: 0.39, x: 0.08, foot: [0.36, -0.24], len: [0.05, 0.22, 0.24, 0.18], r: [0.03, 0.03, 0.038, 0.016] },
  ],
  wings: [
    { s: 0.24, y: 0.2, x: 0.07, span: 0.62, lead: [[0, 0], [0.4, -0.03], [0.8, 0.0], [1, 0.12]], trail: [[0, 0.07], [0.4, 0.2], [0.8, 0.24], [1, 0.14]], kind: 'fwing', film: true, sweep: 76, dihedral: 12, camber: 0.004, nu: 12, nv: 6 },
    { s: 0.3, y: 0.19, x: 0.07, span: 0.42, lead: [[0, 0.02], [0.5, 0.0], [1, 0.08]], trail: [[0, 0.07], [0.5, 0.16], [1, 0.12]], kind: 'hwing', hind: true, film: true, sweep: 72, dihedral: 8, camber: 0.003, nu: 10, nv: 5 },
  ],
  fuzz: { thorax: 0.16, head: 0.1, abdomen: 0.12 }, fuzzF: 80,
  gait: { lambda: 0.4, duty: 0.6, lift: 0.05, period: 0.35, pat: TRIPOD },
  flight: { beat: 22, amp: 50, fold: 70 },
};

// clear, smoky wings with dark veins closing the cells near the front edge
const bumbleWing = (o) => {
  const { t, c } = o, fore = o.part === 'fwing';
  const veins = fore ? [[0, 0.03, 0.75, 0.04], [0, 0.12, 0.62, 0.12], [0.62, 0.04, 0.62, 0.32], [0.42, 0.12, 0.45, 0.5], [0.52, 0.12, 0.55, 0.42], [0, 0.4, 0.55, 0.42], [0.3, 0.12, 0.3, 0.42]] : [[0, 0.03, 0.8, 0.04], [0, 0.35, 0.4, 0.3]];
  return onVein(t, c, veins, 0.014) || c < 0.012 ? 'vein' : 'wing';
};

const SPECIES = {
  'monarch-butterfly': {
    label: 'Monarch butterfly', plan: 'insect', length: 0.028, flyer: 'butterfly',
    palette: pal({ body: '#1c1a18', back: '#141210', belly: '#2a2622', pattern: '#121010', marking: '#f2efe4', accent: '#e8902a', leg: '#1a1816', joint: '#0c0b0a', wing: '#e3781c', vein: '#141210', wingEdge: '#141210', under: '#e8a048', eye: '#2a2a26', lens: '#060606' }),
    T: {
      y0: 0.2,
      head: [[0, 0.03, 0.035, 0.035, 0], [0.04, 0.07, 0.07, 0.065, 0], [0.1, 0.065, 0.065, 0.06, 0], [0.13, 0.04, 0.045, 0.04, 0]],
      thorax: [[0.12, 0.05, 0.055, 0.05, 0], [0.18, 0.08, 0.085, 0.08, 0.01], [0.3, 0.085, 0.09, 0.085, 0.01], [0.4, 0.06, 0.065, 0.06, 0], [0.43, 0.04, 0.045, 0.04, 0]],
      abdomen: [[0.42, 0.04, 0.045, 0.045, 0], [0.5, 0.06, 0.065, 0.065, -0.005], [0.7, 0.055, 0.06, 0.06, -0.015], [0.9, 0.035, 0.04, 0.04, -0.025], [1, 0.012, 0.015, 0.015, -0.03]],
      abRings: [0.5, 0.58, 0.66, 0.74, 0.82, 0.9],
      eye: { s: 0.065, a: 0.25, r: 0.05, up: 0.1 }, antenna: { s: 0.06, a: 1.2, dir: [0.35, 0.75, 1], len: 0.55, r: 0.008, kind: 'club', droop: -0.05 },
      mouth: { kind: 'proboscis', r: 0.04, s: 0.04 },
      legs: BUTTERFLY_LEGS(),
      wings: [
        { s: 0.2, y: 0.07, span: 1.65, lead: [[0, 0.02], [0.3, -0.06], [0.7, -0.07], [0.9, -0.02], [1, 0.12]], trail: [[0, 0.22], [0.3, 0.6], [0.6, 0.85], [0.85, 0.72], [1, 0.14]], kind: 'fwing', dihedral: 4, gloss: 0.9 },
        { s: 0.29, y: 0.06, span: 1.18, lead: [[0, 0.0], [0.4, -0.12], [0.8, -0.04], [1, 0.18]], trail: [[0, 0.3], [0.3, 0.72], [0.6, 0.86], [0.85, 0.7], [1, 0.26]], kind: 'hwing', hind: true, dihedral: 2, gloss: 0.9 },
      ],
      fuzz: { thorax: 0.06, head: 0.03 },
      gait: { lambda: 0.4, duty: 0.6, lift: 0.06, period: 0.5, pat: TRIPOD },
      flight: { beat: 9, amp: 62, rest: 'open' },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'fwing' || part === 'hwing') {
        const { t, c, face } = o, fore = part === 'fwing', top = face > 0, d = marginD(t, c, fore);
        if (d < 0.1) {
          // the black margin with two rows of small white spots
          const k = (t * 9 + c * 7) % 1;
          if ((Math.abs(d - 0.035) < 0.014 || Math.abs(d - 0.07) < 0.012) && Math.abs(k - 0.5) < 0.22) return 'marking';
          return 'wingEdge';
        }
        // the forewing's black apex with its pale patches
        if (fore && t > 0.78 && c < 0.48) return Math.hypot((t - 0.88) * 3, c - 0.3) < 0.1 || Math.hypot((t - 0.8) * 3, c - 0.2) < 0.08 ? (top ? 'accent' : 'marking') : 'wingEdge';
        if (onVein(t, c, lepVeins(fore), fore ? 0.018 : 0.022)) return 'vein';
        return top ? 'wing' : 'under';
      }
      if (part === 'thorax' || part === 'head') return o.n(30) > 0.3 ? 'marking' : 'body';
      if (part === 'abdomen') return o.up < -0.4 && o.n(20) > 0.2 ? 'marking' : 'body';
      if (part === 'antenna') return o.u > 0.85 ? 'joint' : 'body';
      return part === 'leg' ? 'leg' : 'body';
    },
  },
  'blue-morpho': {
    label: 'Blue morpho', plan: 'insect', length: 0.035, flyer: 'butterfly',
    palette: pal({ body: '#3a2e24', back: '#2a2018', belly: '#5a4a38', pattern: '#120f0c', marking: '#f2eee2', accent: '#1e78e0', accent2: '#e8b830', leg: '#2a2218', joint: '#1a1410', wing: '#2a8ff0', vein: '#1a5ab0', wingEdge: '#101014', under: '#7a5a3a', eye: '#3a3024', lens: '#080808' }),
    T: {
      y0: 0.2,
      head: [[0, 0.03, 0.035, 0.035, 0], [0.04, 0.07, 0.07, 0.065, 0], [0.1, 0.065, 0.065, 0.06, 0], [0.13, 0.04, 0.045, 0.04, 0]],
      thorax: [[0.12, 0.05, 0.055, 0.05, 0], [0.18, 0.085, 0.09, 0.085, 0.01], [0.3, 0.09, 0.095, 0.09, 0.01], [0.4, 0.06, 0.065, 0.06, 0], [0.43, 0.04, 0.045, 0.04, 0]],
      abdomen: [[0.42, 0.04, 0.045, 0.045, 0], [0.5, 0.06, 0.065, 0.065, -0.005], [0.7, 0.055, 0.06, 0.06, -0.015], [0.9, 0.035, 0.04, 0.04, -0.025], [1, 0.012, 0.015, 0.015, -0.03]],
      abRings: [0.5, 0.58, 0.66, 0.74, 0.82, 0.9],
      eye: { s: 0.065, a: 0.25, r: 0.05, up: 0.1 }, antenna: { s: 0.06, a: 1.2, dir: [0.35, 0.75, 1], len: 0.6, r: 0.008, kind: 'club', droop: -0.05 },
      mouth: { kind: 'proboscis', r: 0.04, s: 0.04 },
      legs: BUTTERFLY_LEGS(1.05),
      wings: [
        { s: 0.2, y: 0.07, span: 2.0, lead: [[0, 0.02], [0.3, -0.08], [0.7, -0.1], [0.9, -0.05], [1, 0.12]], trail: [[0, 0.25], [0.3, 0.75], [0.6, 1.0], [0.85, 0.85], [1, 0.16]], kind: 'fwing', dihedral: 4, gloss: 0.45 },
        { s: 0.29, y: 0.06, span: 1.45, lead: [[0, 0.0], [0.4, -0.14], [0.8, -0.04], [1, 0.2]], trail: [[0, 0.32], [0.3, 0.9], [0.6, 1.05], [0.85, 0.85], [1, 0.3]], kind: 'hwing', hind: true, dihedral: 2, gloss: 0.45 },
      ],
      fuzz: { thorax: 0.06, head: 0.03 },
      gait: { lambda: 0.4, duty: 0.6, lift: 0.06, period: 0.55, pat: TRIPOD },
      flight: { beat: 6, amp: 66, rest: 'closed' },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'fwing' || part === 'hwing') {
        const { t, c, face } = o, fore = part === 'fwing', top = face > 0, d = marginD(t, c, fore);
        if (top) {
          // iridescent blue, a black leading edge and a broad black margin with white spots at the forewing's tip
          if (d < (fore ? 0.16 : 0.1) || (fore && c < 0.1 + 0.1 * t)) return fore && t > 0.7 && Math.abs(d - 0.07) < 0.03 && Math.abs(((t + c) * 6) % 1 - 0.5) < 0.2 ? 'marking' : 'wingEdge';
          return onVein(t, c, lepVeins(fore), 0.012) ? 'vein' : 'wing';
        }
        // below: cryptic brown with a row of eyespots (yellow ring, black, a white pupil)
        const eyes = fore ? [[0.55, 0.62], [0.72, 0.48]] : [[0.45, 0.55], [0.62, 0.62], [0.78, 0.55]];
        for (const [et, ec] of eyes) { const r = Math.hypot((t - et) * 1.6, c - ec); if (r < 0.025) return 'marking'; if (r < 0.06) return 'pattern'; if (r < 0.085) return 'accent2'; }
        if (Math.abs(t - 0.35 - 0.1 * c) < 0.02) return 'pattern';
        return d < 0.05 ? 'pattern' : 'under';
      }
      if (part === 'antenna') return o.u > 0.85 ? 'accent2' : 'body';
      return part === 'leg' ? 'leg' : 'body';
    },
  },
  'atlas-moth': {
    label: 'Atlas moth', plan: 'insect', length: 0.05, flyer: 'butterfly',
    palette: pal({ body: '#b0602a', back: '#8a4420', belly: '#c88050', pattern: '#2a1810', marking: '#f2ead8', accent: '#e0a0a0', accent2: '#e8c060', leg: '#8a4a28', joint: '#5a3018', hair: '#d08a50', wing: '#a24a26', vein: '#6a2a14', wingEdge: '#e8c890', under: '#b8704a', eye: '#2a1a10', lens: '#080604' }),
    T: {
      y0: 0.18,
      head: [[0, 0.05, 0.045, 0.045, 0], [0.04, 0.08, 0.07, 0.065, 0], [0.09, 0.07, 0.06, 0.06, 0], [0.12, 0.05, 0.05, 0.05, 0]],
      thorax: [[0.11, 0.06, 0.06, 0.06, 0], [0.17, 0.11, 0.11, 0.1, 0.01], [0.3, 0.11, 0.11, 0.1, 0.01], [0.38, 0.08, 0.08, 0.08, 0], [0.41, 0.05, 0.05, 0.05, 0]],
      abdomen: [[0.4, 0.06, 0.06, 0.06, 0], [0.5, 0.1, 0.1, 0.1, -0.005], [0.7, 0.1, 0.1, 0.1, -0.015], [0.9, 0.06, 0.06, 0.06, -0.025], [1, 0.02, 0.02, 0.02, -0.03]],
      abRings: [0.48, 0.56, 0.64, 0.72, 0.8, 0.88], abPinch: 0.03,
      eye: { s: 0.06, a: 0.3, r: 0.04, up: 0.1 }, antenna: { s: 0.05, a: 1.15, dir: [0.5, 0.6, 1], len: 0.32, r: 0.012, kind: 'plume', droop: 0.05, splay: 0.2 },
      legs: BUTTERFLY_LEGS(0.8).map((l, i) => (i === 0 ? { ...l, foot: [0.2, 0.42], footY: 0, len: [0.03, 0.14, 0.14, 0.1] } : l)),
      wings: [
        { s: 0.18, y: 0.08, span: 2.4, lead: [[0, 0.02], [0.3, -0.04], [0.7, -0.02], [0.92, 0.1], [1, 0.32]], trail: [[0, 0.25], [0.3, 0.75], [0.6, 0.95], [0.85, 0.8], [1, 0.42]], kind: 'fwing', dihedral: 0, nu: 18, gloss: 1 },
        { s: 0.28, y: 0.07, span: 1.75, lead: [[0, 0.0], [0.4, -0.05], [0.8, 0.05], [1, 0.25]], trail: [[0, 0.3], [0.3, 0.85], [0.6, 1.0], [0.85, 0.85], [1, 0.4]], kind: 'hwing', hind: true, dihedral: 0, gloss: 1 },
      ],
      fuzz: { thorax: 0.12, head: 0.08, abdomen: 0.06 },
      gait: { lambda: 0.3, duty: 0.6, lift: 0.05, period: 0.7, pat: TRIPOD },
      flight: { beat: 4, amp: 48, rest: 'open' },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'fwing' || part === 'hwing') {
        const { t, c, face } = o, fore = part === 'fwing', d = marginD(t, c, fore), top = face > 0;
        // the forewing's hooked tip, coloured like a snake's head with an eye
        if (fore && t > 0.86 && c < 0.55) return Math.hypot((t - 0.93) * 2, c - 0.32) < 0.05 ? 'pattern' : 'accent2';
        // a pale, translucent-looking triangular window ringed in black
        const win = Math.max(Math.abs(t - (fore ? 0.5 : 0.45)) * 1.4, Math.abs(c - 0.48)) + (c - 0.48) * 0.5;
        if (win < 0.07) return 'marking';
        if (win < 0.09) return 'pattern';
        // lines across: a pale band and a dark one parallel to the outer margin, then the cream margin
        if (d < 0.06) return 'wingEdge';
        if (Math.abs(d - 0.12) < 0.012) return 'pattern';
        if (Math.abs(d - 0.15) < 0.018) return 'accent';
        if (Math.abs(t - 0.3 - 0.15 * c) < 0.015) return 'marking';
        return onVein(t, c, lepVeins(fore), 0.01) ? 'vein' : top ? 'wing' : 'under';
      }
      if (part === 'plume') return 'hair';
      if (part === 'abdomen') return Math.abs(o.up) < 0.5 && o.n(14) > 0.2 ? 'marking' : 'body';
      return part === 'leg' ? 'leg' : part === 'thorax' ? (o.up > 0.6 ? 'marking' : 'body') : 'body';
    },
  },
  'stag-beetle': {
    label: 'Stag beetle', plan: 'insect', length: 0.05, flyer: 'beetle',
    palette: pal({ body: '#2a1e18', back: '#5a3220', belly: '#1e1612', pattern: '#120c0a', marking: '#8a5a3a', accent: '#7a3a20', leg: '#1e1612', joint: '#0e0a08', wing: '#c8a888', vein: '#5a4030', eye: '#1a1210', lens: '#080605' }),
    T: {
      y0: 0.14,
      head: [[0, 0.13, 0.045, 0.035, 0.0], [0.05, 0.2, 0.07, 0.05, 0.005], [0.14, 0.2, 0.075, 0.05, 0.005], [0.19, 0.12, 0.06, 0.045, 0]],
      thorax: [[0.18, 0.12, 0.06, 0.05, 0], [0.23, 0.2, 0.095, 0.07, 0.005], [0.33, 0.21, 0.1, 0.07, 0.005], [0.38, 0.15, 0.08, 0.065, 0]],
      abdomen: [[0.39, 0.15, 0.08, 0.07, 0], [0.55, 0.19, 0.1, 0.08, 0], [0.8, 0.17, 0.09, 0.07, 0], [1, 0.05, 0.035, 0.03, 0]],
      headNt: 2.6, thoraxNt: 2.6,
      elytra: { from: 0.39, to: 1.0, w: [[0, 0.17], [0.3, 0.205], [0.75, 0.19], [1, 0.07]], h: [[0, 0.11], [0.4, 0.125], [0.8, 0.105], [1, 0.05]], wrap: 0.5, gloss: 0.38 },
      eye: { s: 0.1, a: 0.1, r: 0.03, up: 0.05, fwd: 0.4 }, antenna: { s: 0.05, a: 0.4, dir: [0.7, 0.15, 1], len: 0.32, r: 0.012, kind: 'comb', scape: 0.45 },
      mouth: { kind: 'mandible', s: 0.02, x: 0.07, y: 0.005, len: 0.38, r: 0.032, path: [[0, 0, 0], [0.32, 0.06, 0.45], [0.38, 0.12, 0.75], [0.16, 0.16, 1]], tooth: 0.55 },
      legs: [
        { s: 0.27, x: 0.08, foot: [0.42, 0.45], len: [0.06, 0.2, 0.2, 0.16], r: [0.03, 0.028, 0.022, 0.012], spines: 3 },
        { s: 0.42, x: 0.09, foot: [0.48, 0.1], len: [0.05, 0.2, 0.2, 0.16], r: [0.03, 0.026, 0.02, 0.012], spines: 2 },
        { s: 0.5, x: 0.09, foot: [0.44, -0.3], len: [0.05, 0.22, 0.22, 0.17], r: [0.03, 0.026, 0.02, 0.012], spines: 2 },
      ],
      wings: [{ s: 0.42, y: 0.08, span: 1.0, lead: [[0, 0], [0.5, -0.05], [1, 0.1]], trail: [[0, 0.3], [0.5, 0.55], [1, 0.25]], kind: 'hwing', hind: true, film: true, hidden: true }],
      gloss: { head: 0.42, thorax: 0.4, legs: 0.5 },
      gait: { lambda: 0.35, duty: 0.6, lift: 0.04, period: 0.7, pat: TRIPOD },
      flight: { beat: 12, amp: 55 },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'elytra') return o.v < 0.03 ? 'pattern' : o.v > 0.92 ? 'belly' : o.n(25) > 0.35 ? 'marking' : 'back';
      if (part === 'mandible') return o.u > 0.9 ? 'pattern' : 'accent';
      if (part === 'hwing') return onVein(o.t, o.c, [[0, 0.05, 0.9, 0.1], [0, 0.25, 0.7, 0.35]], 0.02) ? 'vein' : 'wing';
      return part === 'leg' ? 'leg' : part === 'abdomen' ? 'belly' : 'body';
    },
  },
  ladybird: {
    label: 'Seven-spot ladybird', plan: 'insect', length: 0.0075, flyer: 'beetle',
    palette: pal({ body: '#141414', back: '#d8261a', belly: '#1a1a1a', pattern: '#0e0e0e', marking: '#f4f0e6', leg: '#121212', joint: '#0a0a0a', wing: '#c8b8a8', vein: '#5a4a3a', eye: '#141414', lens: '#060606' }),
    T: {
      y0: 0.17,
      head: [[0, 0.12, 0.07, 0.06, -0.06], [0.06, 0.2, 0.11, 0.08, -0.05], [0.13, 0.22, 0.12, 0.08, -0.04]],
      thorax: [[0.1, 0.24, 0.14, 0.08, -0.03], [0.2, 0.33, 0.22, 0.1, -0.005], [0.3, 0.36, 0.26, 0.1, 0.005]],
      abdomen: [[0.3, 0.34, 0.2, 0.1, 0], [0.6, 0.38, 0.22, 0.11, 0], [0.95, 0.15, 0.1, 0.06, 0]],
      headNt: 2.4, thoraxNt: 2.2,
      elytra: { from: 0.28, to: 1.0, w: [[0, 0.36], [0.35, 0.405], [0.75, 0.37], [1, 0.08]], h: [[0, 0.3], [0.4, 0.42], [0.8, 0.3], [1, 0.06]], wrap: 0.45, th: 0.02, gloss: 0.28 },
      eye: { s: 0.06, a: 0.2, r: 0.045, up: 0.1, fwd: 0.3 }, antenna: { s: 0.04, a: 0.5, dir: [0.6, 0.2, 1], len: 0.16, r: 0.012, kind: 'club' },
      legs: [
        { s: 0.2, x: 0.12, foot: [0.38, 0.36], len: [0.04, 0.16, 0.15, 0.1], r: [0.025, 0.024, 0.02, 0.012] },
        { s: 0.3, x: 0.14, foot: [0.44, 0.08], len: [0.04, 0.17, 0.16, 0.1], r: [0.025, 0.024, 0.02, 0.012] },
        { s: 0.38, x: 0.15, foot: [0.42, -0.2], len: [0.04, 0.18, 0.17, 0.11], r: [0.025, 0.024, 0.02, 0.012] },
      ],
      wings: [{ s: 0.33, y: 0.12, span: 1.15, lead: [[0, 0], [0.5, -0.05], [1, 0.1]], trail: [[0, 0.35], [0.5, 0.65], [1, 0.3]], kind: 'hwing', hind: true, film: true, hidden: true }],
      gloss: { head: 0.35, thorax: 0.35, legs: 0.6 },
      gait: { lambda: 0.35, duty: 0.6, lift: 0.05, period: 0.35, pat: TRIPOD },
      flight: { beat: 14, amp: 60 },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'elytra') {
        // three black spots on each wing case and the seventh shared over the join at the front
        const { u, v } = o;
        if (u < 0.12 && v < 0.2) return 'pattern';
        for (const [su, sv, r] of [[0.28, 0.45, 0.11], [0.52, 0.2, 0.12], [0.62, 0.68, 0.11]]) if (Math.hypot((u - su) * 1.4, v - sv) < r) return 'pattern';
        return 'back';
      }
      // the black shield behind the head with a white patch at each front corner; white spots by the eyes
      if (part === 'thorax') return o.s < 0.22 && Math.abs(o.lat) > 0.55 && o.up > -0.2 ? 'marking' : 'body';
      if (part === 'head') return Math.abs(o.lat) > 0.3 && o.up > 0.3 && o.s < 0.07 ? 'marking' : 'body';
      if (part === 'hwing') return onVein(o.t, o.c, [[0, 0.05, 0.9, 0.1], [0, 0.25, 0.7, 0.35]], 0.02) ? 'vein' : 'wing';
      return part === 'leg' ? 'leg' : 'body';
    },
  },
  firefly: {
    label: 'Common eastern firefly', plan: 'insect', length: 0.014, flyer: 'beetle',
    palette: pal({ body: '#3a3630', back: '#3e3a32', belly: '#c8c49a', pattern: '#1a1816', marking: '#e8d880', accent: '#e06a6a', accent2: '#e6f08a', leg: '#2a2622', joint: '#141210', wing: '#c8c0a8', vein: '#4a4438', eye: '#1a1816', lens: '#060606' }),
    T: {
      y0: 0.12,
      head: [[0.02, 0.07, 0.05, 0.05, -0.02], [0.06, 0.12, 0.07, 0.06, -0.02], [0.12, 0.1, 0.06, 0.05, -0.015]],
      // the shield (pronotum) reaches forward over the head
      thorax: [[0, 0.12, 0.03, 0.02, 0.035], [0.06, 0.19, 0.07, 0.04, 0.03], [0.18, 0.22, 0.08, 0.05, 0.015], [0.26, 0.2, 0.075, 0.05, 0]],
      abdomen: [[0.26, 0.17, 0.06, 0.06, 0], [0.55, 0.19, 0.065, 0.06, 0], [0.85, 0.16, 0.06, 0.055, 0], [1, 0.08, 0.04, 0.035, 0]],
      abRings: [0.62, 0.7, 0.78, 0.86, 0.93], thoraxNt: 3, glow: 'accent2',
      elytra: { from: 0.25, to: 0.98, w: [[0, 0.2], [0.5, 0.21], [1, 0.11]], h: [[0, 0.08], [0.5, 0.085], [1, 0.05]], wrap: 0.4, th: 0.012, gloss: 0.7 },
      eye: { s: 0.06, a: 0.15, r: 0.05, up: 0.05, fwd: 0.4 }, antenna: { s: 0.04, a: 0.35, dir: [0.6, 0.1, 1], len: 0.4, r: 0.01, kind: 'thread', droop: -0.06, segs: 11 },
      legs: [
        { s: 0.18, x: 0.07, foot: [0.32, 0.4], len: [0.04, 0.15, 0.14, 0.12], r: [0.02, 0.018, 0.014, 0.009] },
        { s: 0.3, x: 0.08, foot: [0.38, 0.1], len: [0.04, 0.16, 0.15, 0.12], r: [0.02, 0.018, 0.014, 0.009] },
        { s: 0.38, x: 0.08, foot: [0.36, -0.18], len: [0.04, 0.17, 0.16, 0.13], r: [0.02, 0.018, 0.014, 0.009] },
      ],
      wings: [{ s: 0.3, y: 0.06, span: 0.75, lead: [[0, 0], [0.5, -0.04], [1, 0.1]], trail: [[0, 0.2], [0.5, 0.35], [1, 0.18]], kind: 'hwing', hind: true, film: true, hidden: true }],
      gait: { lambda: 0.35, duty: 0.6, lift: 0.04, period: 0.4, pat: TRIPOD },
      flight: { beat: 14, amp: 55 },
    },
    paint: (o) => {
      const { part } = o;
      // the shield: yellow edges, a rosy patch either side of a black centre
      if (part === 'thorax') { if (o.up < 0) return 'belly'; const x = Math.abs(o.lat); return x < 0.18 ? 'pattern' : x < 0.5 && o.s > 0.05 ? 'accent' : 'marking'; }
      if (part === 'elytra') return o.v > 0.82 || o.v < 0.04 ? 'marking' : 'back';
      // the lantern: the last segments underneath, pale yellow-green
      if (part === 'abdomen') return o.s > 0.7 && o.up < 0.2 ? 'accent2' : o.up < 0 ? 'belly' : 'body';
      if (part === 'hwing') return 'wing';
      return part === 'leg' ? 'leg' : 'body';
    },
  },
  honeybee: {
    label: 'Western honeybee', plan: 'insect', length: 0.013, flyer: 'bee',
    palette: pal({ body: '#2a2218', back: '#c88a3a', belly: '#3a2a1a', pattern: '#201810', marking: '#e8c890', accent: '#d8962e', accent2: '#e8a830', leg: '#2a2016', joint: '#141008', hair: '#c8a26a', wing: '#d8d4c8', vein: '#4a3a28', eye: '#2a2420', lens: '#0a0806' }),
    T: {
      y0: 0.2,
      head: [[0, 0.07, 0.06, 0.07, -0.02], [0.05, 0.13, 0.1, 0.1, 0], [0.12, 0.13, 0.1, 0.1, 0.01], [0.17, 0.07, 0.07, 0.07, 0.01]],
      thorax: [[0.16, 0.08, 0.08, 0.08, 0], [0.21, 0.14, 0.15, 0.13, 0.005], [0.33, 0.15, 0.16, 0.14, 0.005], [0.42, 0.11, 0.12, 0.1, 0], [0.46, 0.05, 0.05, 0.05, 0]],
      waist: [[0.44, 0.04, 0.04, 0.04, -0.01], [0.5, 0.035, 0.035, 0.035, -0.02]],
      abdomen: [[0.48, 0.07, 0.07, 0.07, -0.02], [0.55, 0.15, 0.15, 0.13, -0.025], [0.7, 0.16, 0.16, 0.14, -0.035], [0.85, 0.12, 0.12, 0.1, -0.045], [1, 0.02, 0.02, 0.02, -0.06]],
      abRings: [0.57, 0.65, 0.73, 0.81, 0.89], abPinch: 0.04,
      eye: { s: 0.07, a: 0.2, r: 0.06, h: 1.45, w: 0.75, up: 0.0, fwd: 0.15 }, antenna: { s: 0.03, a: 1.1, dir: [0.4, 0.55, 1], len: 0.42, r: 0.012, kind: 'elbow', scape: 0.36 },
      mouth: { kind: 'mandible', s: 0.0, x: 0.03, y: -0.02, len: 0.05, r: 0.012, path: [[0, 0, 0], [0.4, -0.3, 0.5], [0.1, -0.5, 1]] },
      legs: [
        { s: 0.22, x: 0.06, foot: [0.28, 0.38], len: [0.05, 0.16, 0.14, 0.16], r: [0.025, 0.024, 0.02, 0.012] },
        { s: 0.3, x: 0.07, foot: [0.36, 0.08], len: [0.05, 0.19, 0.18, 0.17], r: [0.025, 0.024, 0.02, 0.012] },
        { s: 0.38, x: 0.07, foot: [0.34, -0.25], len: [0.05, 0.22, 0.24, 0.2], r: [0.025, 0.026, 0.032, 0.014], pollen: true },
      ],
      wings: [
        { s: 0.24, y: 0.16, x: 0.06, span: 0.72, lead: [[0, 0], [0.4, -0.03], [0.8, 0.0], [1, 0.12]], trail: [[0, 0.07], [0.4, 0.2], [0.8, 0.24], [1, 0.14]], kind: 'fwing', film: true, sweep: 78, dihedral: 10, camber: 0.004, nu: 12, nv: 6 },
        { s: 0.3, y: 0.15, x: 0.06, span: 0.5, lead: [[0, 0.02], [0.5, 0.0], [1, 0.08]], trail: [[0, 0.07], [0.5, 0.16], [1, 0.12]], kind: 'hwing', hind: true, film: true, sweep: 74, dihedral: 6, camber: 0.003, nu: 10, nv: 5 },
      ],
      fuzz: { thorax: 0.1, head: 0.06, abdomen: 0.025 }, fuzzF: 90,
      gait: { lambda: 0.4, duty: 0.6, lift: 0.05, period: 0.3, pat: TRIPOD },
      flight: { beat: 24, amp: 50, fold: 72 },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'fwing' || part === 'hwing') {
        // clear wings with a few dark veins closing the cells near the front edge
        const { t, c } = o, fore = part === 'fwing';
        const veins = fore ? [[0, 0.03, 0.75, 0.04], [0, 0.12, 0.62, 0.12], [0.62, 0.04, 0.62, 0.32], [0.42, 0.12, 0.45, 0.5], [0.52, 0.12, 0.55, 0.42], [0, 0.4, 0.55, 0.42], [0.3, 0.12, 0.3, 0.42], [0, 0.6, 0.35, 0.62]] : [[0, 0.03, 0.8, 0.04], [0, 0.35, 0.4, 0.3], [0.4, 0.04, 0.4, 0.3]];
        return onVein(t, c, veins, 0.012) || c < 0.012 ? 'vein' : 'wing';
      }
      if (part === 'abdomen') {
        // amber bands at the front of each plate, dark brown behind them, a fringe of pale hair at each join
        const ring = [0.48, 0.57, 0.65, 0.73, 0.81, 0.89, 1.0];
        let k = 0; while (k < ring.length - 2 && o.s > ring[k + 1]) k++;
        const f = (o.s - ring[k]) / (ring[k + 1] - ring[k]);
        if (f < 0.18 && o.up > -0.3) return 'marking';
        return k < 3 && f < 0.6 ? 'accent' : 'pattern';
      }
      if (part === 'thorax') return 'hair';
      if (part === 'head') return o.s < 0.03 ? 'marking' : 'body';
      if (part === 'leg') return o.pollen ? 'accent2' : 'leg';
      return 'body';
    },
  },
  bumblebee: {
    label: 'Buff-tailed bumblebee', plan: 'insect', length: 0.02, flyer: 'bee',
    palette: pal({ body: '#161412', back: '#141210', belly: '#1c1a16', pattern: '#121010', marking: '#f2ece0', accent: '#e8c43a', leg: '#141210', joint: '#0a0908', hair: '#1a1816', wing: '#9a9080', vein: '#2a2420', eye: '#1a1816', lens: '#060606' }),
    T: T_BUMBLEBEE,
    paint: (o) => {
      const { part } = o;
      if (part === 'fwing' || part === 'hwing') return bumbleWing(o);
      // black, a yellow collar at the front of the thorax and a yellow band on the second plate, a white tail
      if (part === 'thorax') return o.s < 0.24 + 0.02 * o.n(20) ? 'accent' : 'body';
      if (part === 'abdomen') return o.s > 0.53 && o.s < 0.64 + 0.015 * o.n(20) ? 'accent' : o.s > 0.82 + 0.02 * o.n(20) ? 'marking' : 'body';
      return part === 'leg' ? 'leg' : 'body';
    },
  },
  // the Arctic bumblebee, one of the few bees that live above the Arctic Circle: the thorax black across the middle
  // with orange-yellow edges, the abdomen orange-yellow in front and rust behind with a black tip, and a longer,
  // denser coat than a temperate bee's that slows the loss of heat
  'arctic-bumblebee': {
    label: 'Arctic bumblebee', plan: 'insect', length: 0.018, flyer: 'bee',
    palette: pal({ body: '#161412', back: '#141210', belly: '#1c1a16', pattern: '#121010', accent: '#e0a63c', accent2: '#b4572a', leg: '#141210', joint: '#0a0908', hair: '#1a1816', wing: '#9a9080', vein: '#2a2420', eye: '#1a1816', lens: '#060606' }),
    T: { ...T_BUMBLEBEE, fuzz: { thorax: 0.2, head: 0.12, abdomen: 0.16 }, fuzzF: 70 },
    paint: (o) => {
      const { part } = o;
      if (part === 'fwing' || part === 'hwing') return bumbleWing(o);
      if (part === 'thorax') return o.s < 0.24 + 0.02 * o.n(20) || o.s > 0.38 + 0.02 * o.n(20) ? 'accent' : 'body';
      if (part === 'abdomen') return o.s > 0.9 + 0.015 * o.n(20) ? 'body' : o.s < 0.62 + 0.015 * o.n(20) ? 'accent' : 'accent2';
      return part === 'leg' ? 'leg' : 'body';
    },
  },
  dragonfly: {
    label: 'Common green darner', plan: 'insect', length: 0.075, flyer: 'dragonfly',
    palette: pal({ body: '#4a8a3a', back: '#2a3a2a', belly: '#8ab86a', pattern: '#1a2018', marking: '#e0e8c0', accent: '#3a8ad8', accent2: '#2a5a9a', leg: '#1a1a16', joint: '#0e0e0c', wing: '#e8ece8', vein: '#2a2a24', wingEdge: '#4a3a20', eye: '#4a8a8a', lens: '#203a3a' }),
    T: {
      y0: 0.08,
      head: [[0, 0.03, 0.03, 0.03, 0], [0.03, 0.065, 0.06, 0.05, 0.005], [0.07, 0.07, 0.06, 0.05, 0.005], [0.09, 0.04, 0.04, 0.04, 0]],
      thorax: [[0.08, 0.04, 0.04, 0.04, 0], [0.12, 0.065, 0.07, 0.065, 0.005], [0.2, 0.06, 0.07, 0.065, 0.01], [0.25, 0.04, 0.042, 0.04, 0.005]],
      abdomen: [[0.25, 0.03, 0.032, 0.032, 0.005], [0.29, 0.034, 0.034, 0.034, 0.004], [0.34, 0.02, 0.022, 0.022, 0.002], [0.7, 0.019, 0.021, 0.021, 0], [0.94, 0.022, 0.022, 0.02, -0.002], [1, 0.01, 0.012, 0.012, -0.004]],
      abRings: [0.31, 0.37, 0.44, 0.51, 0.58, 0.65, 0.72, 0.79, 0.86, 0.93], abPinch: 0.06, abSeg: 40, abBones: 4,
      eye: { s: 0.04, a: 0.7, r: 0.052, h: 1.05, w: 1, d: 0.9, up: 0.5, fwd: 0.1, inset: 0.15, cell: 2 }, antenna: { s: 0.02, a: 1.2, dir: [0.3, 0.6, 1], len: 0.05, r: 0.004, kind: 'thread' },
      legs: [
        { s: 0.11, x: 0.025, foot: [0.12, 0.38], len: [0.02, 0.07, 0.07, 0.04], r: [0.008, 0.007, 0.006, 0.004], spines: 3 },
        { s: 0.14, x: 0.03, foot: [0.16, 0.28], len: [0.02, 0.08, 0.08, 0.04], r: [0.008, 0.007, 0.006, 0.004], spines: 3 },
        { s: 0.17, x: 0.03, foot: [0.17, 0.16], len: [0.02, 0.1, 0.09, 0.05], r: [0.008, 0.007, 0.006, 0.004], spines: 3 },
      ],
      wings: [
        { s: 0.135, y: 0.06, x: 0.03, span: 0.66, lead: [[0, 0], [0.5, -0.02], [0.9, 0.0], [1, 0.05]], trail: [[0, 0.06], [0.2, 0.1], [0.6, 0.12], [0.9, 0.1], [1, 0.06]], kind: 'fwing', film: true, dihedral: 2, camber: 0.002, th: 0.0015, nu: 16, nv: 6 },
        { s: 0.19, y: 0.06, x: 0.03, span: 0.64, lead: [[0, 0], [0.5, -0.01], [0.9, 0.01], [1, 0.05]], trail: [[0, 0.16], [0.2, 0.18], [0.6, 0.14], [0.9, 0.11], [1, 0.06]], kind: 'hwing', hind: true, film: true, dihedral: 2, camber: 0.002, th: 0.0015, nu: 16, nv: 6 },
      ],
      gait: { lambda: 0.2, duty: 0.6, lift: 0.03, period: 0.5, pat: TRIPOD },
      flight: { beat: 18, amp: 34, glide: true },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'fwing' || part === 'hwing') {
        // a fine net of cells between strong long veins; the dark pterostigma near the tip of the front edge
        const { t, c } = o;
        if (t > 0.84 && t < 0.9 && c < 0.09) return 'wingEdge';
        if (c < 0.012 || onVein(t, c, [[0, 0.06, 1, 0.05], [0, 0.12, 0.95, 0.12], [0, 0.2, 0.9, 0.22], [0.48, 0, 0.48, 0.12]], 0.012)) return 'vein';
        return net(o.P, 0.0026, 0.06, 3) ? 'vein' : 'wing';
      }
      // a green thorax; the male's abdomen blue with a dark line down its back
      if (part === 'thorax') return o.up > 0.6 && o.s > 0.18 ? 'pattern' : 'body';
      if (part === 'abdomen') return o.s < 0.31 ? 'body' : o.up > 0.75 ? 'pattern' : o.up < -0.5 ? 'accent2' : 'accent';
      if (part === 'head') return o.s < 0.02 ? 'marking' : 'body';
      return part === 'leg' ? 'leg' : 'body';
    },
  },
  'praying-mantis': {
    label: 'European mantis', plan: 'insect', length: 0.07,
    palette: pal({ body: '#7ab040', back: '#6aa034', belly: '#a8c870', pattern: '#1a1a14', marking: '#f0f0e0', leg: '#7ab040', joint: '#5a8a2a', wing: '#78a83a', vein: '#5a8a2a', eye: '#a8c068', lens: '#2a3a1a' }),
    T: {
      y0: 0.09,
      head: [[0, 0.035, 0.025, 0.035, 0.17], [0.025, 0.07, 0.04, 0.03, 0.17], [0.055, 0.05, 0.035, 0.025, 0.16]],
      // the long, raised prothorax ("neck")
      neck: [[0.05, 0.025, 0.02, 0.02, 0.155], [0.09, 0.04, 0.03, 0.03, 0.13], [0.2, 0.024, 0.022, 0.022, 0.07], [0.33, 0.03, 0.025, 0.025, 0.015], [0.37, 0.04, 0.03, 0.03, 0.0]],
      thorax: [[0.35, 0.04, 0.035, 0.035, 0], [0.42, 0.05, 0.04, 0.04, 0], [0.5, 0.05, 0.04, 0.04, 0]],
      abdomen: [[0.49, 0.05, 0.04, 0.04, 0], [0.7, 0.07, 0.05, 0.05, -0.005], [0.9, 0.05, 0.04, 0.04, 0.0], [1, 0.015, 0.015, 0.015, 0.005]],
      abRings: [0.58, 0.66, 0.74, 0.82, 0.9],
      elytra: { from: 0.4, to: 0.97, w: [[0, 0.055], [0.5, 0.08], [1, 0.04]], h: [[0, 0.05], [0.5, 0.06], [1, 0.03]], wrap: 0.9, th: 0.006, gloss: 1 },
      eye: { s: 0.025, a: 0.0, r: 0.025, h: 1.2, up: 0.3, fwd: 0.2, inset: 0.2 }, antenna: { s: 0.015, a: 1.3, dir: [0.25, 0.4, 1], len: 0.32, r: 0.003, kind: 'thread', droop: -0.1 },
      legs: [
        // raptorial forelegs held folded up in front of the chest: femur forward, tibia folded back beneath it
        { s: 0.11, y: 0.11, x: 0.025, cx: 0.03, cy: 0.1, cz: 0.04, foot: [0.06, 0.46], footY: 0.08, len: [0.12, 0.17, 0.1, 0.05], r: [0.016, 0.018, 0.011, 0.006], spines: 5, raptor: true },
        { s: 0.42, x: 0.03, foot: [0.34, 0.08], len: [0.03, 0.26, 0.26, 0.14], r: [0.009, 0.008, 0.006, 0.004] },
        { s: 0.47, x: 0.03, foot: [0.3, -0.24], len: [0.03, 0.3, 0.32, 0.16], r: [0.009, 0.008, 0.006, 0.004] },
      ],
      gait: { lambda: 0.2, duty: 0.7, lift: 0.04, period: 0.9, pat: TRIPOD },
    },
    paint: (o) => {
      const { part } = o;
      // the diagnostic black-and-white eyespot on the inside of each front coxa
      if (part === 'leg' && o.seg === 0 && o.front && o.u > 0.2 && o.u < 0.4 && o.lat < -0.3) return Math.abs(o.u - 0.3) < 0.04 ? 'marking' : 'pattern';
      if (part === 'eye') return o.u > 0.82 ? 'lens' : 'eye';
      if (part === 'elytra') return o.v > 0.85 ? 'belly' : onVein(o.u, o.v, [[0, 0.25, 1, 0.3], [0, 0.55, 1, 0.5]], 0.02) ? 'vein' : 'wing';
      if (part === 'abdomen') return o.up < -0.3 ? 'belly' : 'body';
      return part === 'leg' ? 'leg' : 'body';
    },
  },
  'field-cricket': {
    label: 'Field cricket', plan: 'insect', length: 0.025, hopper: true,
    palette: pal({ body: '#161412', back: '#1e1a16', belly: '#2a241e', pattern: '#0c0b0a', marking: '#8a7a5a', leg: '#1a1714', joint: '#0c0a09', wing: '#2a241e', vein: '#0c0a08', eye: '#1c1a16', lens: '#060606' }),
    T: {
      y0: 0.13,
      head: [[0, 0.1, 0.1, 0.08, 0], [0.08, 0.16, 0.16, 0.12, 0.01], [0.18, 0.15, 0.15, 0.12, 0.01], [0.21, 0.12, 0.12, 0.1, 0]],
      thorax: [[0.2, 0.14, 0.13, 0.1, 0], [0.3, 0.18, 0.15, 0.11, 0], [0.38, 0.17, 0.14, 0.11, 0]],
      abdomen: [[0.38, 0.17, 0.12, 0.12, 0], [0.6, 0.18, 0.12, 0.12, 0], [0.85, 0.14, 0.1, 0.1, 0], [1, 0.06, 0.05, 0.05, 0]],
      headNt: 2.2, thoraxNt: 2.8,
      elytra: { from: 0.36, to: 0.9, w: [[0, 0.17], [0.5, 0.19], [1, 0.14]], h: [[0, 0.13], [0.5, 0.135], [1, 0.11]], wrap: 1.25, th: 0.01, gloss: 0.45 },
      eye: { s: 0.08, a: 0.35, r: 0.045, up: 0.1, fwd: 0.2 }, antenna: { s: 0.03, a: 0.55, dir: [0.35, 0.25, 1], len: 1.3, r: 0.008, kind: 'whip', droop: -0.25, splay: 0.4, taper: 0.8, segs: 40 },
      legs: [
        { s: 0.27, x: 0.08, foot: [0.32, 0.4], len: [0.04, 0.16, 0.14, 0.12], r: [0.03, 0.026, 0.02, 0.012], spines: 2 },
        { s: 0.34, x: 0.09, foot: [0.4, 0.08], len: [0.04, 0.18, 0.16, 0.13], r: [0.03, 0.026, 0.02, 0.012], spines: 2 },
        // the jumping legs: a heavy thigh folded high along the body, a long spined shin
        { s: 0.42, x: 0.1, foot: [0.34, -0.55], len: [0.04, 0.46, 0.44, 0.16], r: [0.035, 0.06, 0.022, 0.014], spines: 6, bulge: 0.55, tarRise: 20, pole: [0.25, 1, 0.2] },
      ],
      extras: (B, S, c, L) => {
        // cerci: two long feelers off the end of the abdomen
        const V = S.V;
        for (const [sd] of SIDES) emit(B.part('body'), tube([c(0.97, 0.0).add(V3(sd * 0.03 * V, 0.01 * V, 0)), c(1.12, 0.02).add(V3(sd * 0.09 * V, 0, 0)), c(1.3, 0.03).add(V3(sd * 0.14 * V, 0, 0))], (u) => 0.012 * V * (1 - 0.7 * u), 8, 5, { cap1: 'point' }), 'body', B.rig.W(L.abNames[L.abNames.length - 1]));
      },
      gloss: { head: 0.4, thorax: 0.4, abdomen: 0.5, legs: 0.5 },
      gait: { lambda: 0.35, duty: 0.62, lift: 0.04, period: 0.45, pat: TRIPOD },
      hop: { len: 6, h: 2.5 },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'elytra') return onVein(o.u, o.v, [[0, 0.3, 1, 0.3], [0, 0.6, 1, 0.65], [0.2, 0, 0.5, 0.6], [0.4, 0, 0.7, 0.6]], 0.015) ? 'vein' : o.v > 0.7 ? 'pattern' : 'wing';
      // the hind thigh's base is brown, with a herringbone of muscle bands
      if (part === 'leg' && o.seg === 1 && o.leg && o.leg.endsWith('3')) return o.u < 0.3 ? 'marking' : Math.abs(((o.u * 14) % 1) - 0.5) < 0.12 ? 'pattern' : 'leg';
      return part === 'leg' ? 'leg' : part === 'abdomen' ? 'belly' : 'body';
    },
  },
  'jumping-spider': {
    label: 'Regal jumping spider', plan: 'spider', length: 0.018,
    palette: pal({ body: '#141414', back: '#1a1a1a', belly: '#222020', pattern: '#0c0c0c', marking: '#f2efe8', accent: '#3aa890', accent2: '#e88a2a', leg: '#161616', joint: '#0a0a0a', hair: '#cfc8bc', eye: '#121212', lens: '#050505', claw: '#3a2a20' }),
    T: {
      y0: 0.2,
      ceph: [[0, 0.17, 0.12, 0.1, 0.03], [0.05, 0.25, 0.2, 0.12, 0.04], [0.25, 0.27, 0.22, 0.13, 0.045], [0.42, 0.2, 0.16, 0.1, 0.02], [0.46, 0.12, 0.1, 0.08, 0]],
      abdomen: [[0.47, 0.12, 0.1, 0.1, 0], [0.55, 0.24, 0.2, 0.18, 0], [0.75, 0.26, 0.21, 0.19, -0.005], [0.95, 0.14, 0.12, 0.1, -0.01], [1, 0.04, 0.04, 0.04, -0.01]],
      abRise: 0.02, cephNt: 2.6, fuzz: 0.06, fuzzF: 120,
      // big forward-facing principal eyes, smaller laterals beside them, a pair far back on the carapace
      eyes: [[0.008, 1.28, 0.085, 'main'], [0.03, 0.78, 0.042, 'side'], [0.16, 0.95, 0.018, 'side'], [0.28, 0.95, 0.036, 'side']],
      chelicera: { r: 0.06, len: 0.12 },
      legs: [
        { s: 0.12, x: 0.12, ang: 28, reach: 0.58, len: [0.08, 0.3, 0.3, 0.2], r: [0.06, 0.06, 0.05, 0.03] },
        { s: 0.2, x: 0.15, ang: 62, reach: 0.52, len: [0.07, 0.24, 0.24, 0.16], r: [0.05, 0.048, 0.04, 0.025] },
        { s: 0.28, x: 0.15, ang: 112, reach: 0.5, len: [0.07, 0.24, 0.24, 0.16], r: [0.05, 0.048, 0.04, 0.025] },
        { s: 0.36, x: 0.13, ang: 148, reach: 0.56, len: [0.07, 0.28, 0.28, 0.18], r: [0.05, 0.048, 0.04, 0.025] },
      ],
      palp: { len: [0.04, 0.1, 0.1, 0.08], r: [0.04, 0.04, 0.035, 0.035], reach: 0.24, lift: 0.18 },
      gait: { lambda: 0.45, duty: 0.6, lift: 0.07, period: 0.35, pat: TETRAPOD },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'abdomen') {
        // a white band across the front, three pairs of white spots behind it
        if (o.s < 0.55 && o.up > -0.3) return 'marking';
        if (o.up > 0.2) for (const [ss, lt] of [[0.68, 0.35], [0.8, 0.3], [0.9, 0.25]]) if (Math.hypot((o.s - ss) * 6, Math.abs(o.lat) - lt) < 0.12) return 'marking';
        return o.n(60) > 0.32 ? 'hair' : 'body';
      }
      if (part === 'ceph') return Math.abs(o.lat) > 0.75 && o.up < 0.2 && o.up > -0.4 ? 'marking' : o.n(70) > 0.36 ? 'hair' : 'body';
      // the iridescent green fangs
      if (part === 'chelicera') return 'accent';
      if (part === 'leg') return o.seg >= 2 && Math.abs(((o.u * 3) % 1) - 0.5) < 0.12 ? 'hair' : 'leg';
      return 'body';
    },
  },
  tarantula: {
    label: 'Desert blonde tarantula', plan: 'spider', length: 0.07,
    palette: pal({ body: '#c8a878', back: '#2a1e16', belly: '#1e1612', pattern: '#120e0c', marking: '#d8c098', accent: '#8a4a2a', leg: '#2a1e18', joint: '#141010', hair: '#c8a070', eye: '#1a1410', lens: '#060504', claw: '#0e0a08' }),
    T: {
      y0: 0.16,
      ceph: [[0, 0.14, 0.07, 0.06, 0], [0.08, 0.22, 0.11, 0.07, 0.005], [0.25, 0.24, 0.12, 0.07, 0.005], [0.4, 0.17, 0.09, 0.06, 0], [0.43, 0.1, 0.07, 0.05, 0]],
      abdomen: [[0.44, 0.1, 0.09, 0.08, 0], [0.52, 0.22, 0.2, 0.17, 0], [0.75, 0.25, 0.22, 0.19, -0.01], [0.95, 0.15, 0.13, 0.11, -0.02], [1, 0.05, 0.05, 0.05, -0.02]],
      abRise: 0.04, fuzz: 0.1, fuzzF: 110, waist: 0.8, setae: { abdomen: 320, ceph: 70, leg: 36, len: 0.06, r: 0.0035 },
      // eight small eyes clustered on a low mound at the front of the carapace
      eyes: [[0.07, 1.42, 0.016, 'side'], [0.075, 1.3, 0.012, 'side'], [0.09, 1.36, 0.01, 'side'], [0.095, 1.25, 0.009, 'side']],
      chelicera: { r: 0.065, len: 0.15 },
      legs: [
        { s: 0.1, x: 0.12, ang: 32, reach: 0.72, len: [0.08, 0.36, 0.38, 0.26], r: [0.055, 0.052, 0.046, 0.034] },
        { s: 0.18, x: 0.15, ang: 65, reach: 0.68, len: [0.08, 0.32, 0.34, 0.24], r: [0.055, 0.05, 0.044, 0.032] },
        { s: 0.26, x: 0.15, ang: 110, reach: 0.64, len: [0.08, 0.3, 0.32, 0.24], r: [0.055, 0.05, 0.044, 0.032] },
        { s: 0.34, x: 0.13, ang: 146, reach: 0.74, len: [0.08, 0.38, 0.4, 0.28], r: [0.055, 0.052, 0.046, 0.034] },
      ],
      palp: { len: [0.05, 0.16, 0.16, 0.12], r: [0.05, 0.05, 0.045, 0.04], reach: 0.42, lift: 0.0 },
      gait: { lambda: 0.4, duty: 0.65, lift: 0.06, period: 0.7, pat: TETRAPOD },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'ceph') return o.up > 0.3 && o.n(40) > -0.3 ? 'body' : 'marking';
      if (part === 'abdomen') return o.n(50) > 0.2 ? 'accent' : o.n(80, 2) > 0.3 ? 'hair' : 'back';
      if (part === 'leg') return o.n(60) > 0.25 || (o.seg === 2 && o.u < 0.15) ? 'hair' : 'leg';
      if (part === 'chelicera') return o.n(50) > 0.1 ? 'hair' : 'back';
      return 'back';
    },
  },
  'garden-spider': {
    label: 'Cross orbweaver', plan: 'spider', length: 0.015,
    palette: pal({ body: '#8a6a44', back: '#a07a4a', belly: '#4a3a28', pattern: '#3a2818', marking: '#f2ead6', accent: '#c8904a', leg: '#a8865a', joint: '#3a2818', hair: '#d8c098', eye: '#1a1410', lens: '#060504', claw: '#2a1a10' }),
    T: {
      y0: 0.2,
      ceph: [[0, 0.11, 0.09, 0.06, 0], [0.1, 0.19, 0.13, 0.08, 0.01], [0.28, 0.18, 0.12, 0.07, 0.01], [0.34, 0.1, 0.07, 0.05, 0]],
      abdomen: [[0.35, 0.14, 0.14, 0.1, 0.05], [0.45, 0.33, 0.33, 0.24, 0.08], [0.65, 0.37, 0.36, 0.29, 0.06], [0.88, 0.24, 0.24, 0.18, 0.02], [1, 0.06, 0.06, 0.05, 0]],
      abRise: 0.1, fuzz: 0.02,
      eyes: [[0.02, 1.3, 0.022, 'side'], [0.035, 1.05, 0.018, 'side'], [0.06, 1.25, 0.018, 'side'], [0.03, 0.85, 0.014, 'side']],
      chelicera: { r: 0.05, len: 0.1 },
      legs: [
        { s: 0.08, x: 0.1, ang: 30, reach: 0.82, len: [0.06, 0.4, 0.42, 0.36], r: [0.035, 0.03, 0.025, 0.016] },
        { s: 0.15, x: 0.13, ang: 62, reach: 0.76, len: [0.06, 0.36, 0.38, 0.32], r: [0.035, 0.03, 0.025, 0.016] },
        { s: 0.22, x: 0.13, ang: 110, reach: 0.55, len: [0.05, 0.26, 0.26, 0.2], r: [0.03, 0.026, 0.022, 0.014] },
        { s: 0.28, x: 0.11, ang: 150, reach: 0.7, len: [0.06, 0.34, 0.36, 0.3], r: [0.035, 0.03, 0.025, 0.016] },
      ],
      palp: { len: [0.03, 0.08, 0.08, 0.07], r: [0.03, 0.03, 0.026, 0.024], reach: 0.22, lift: 0.08 },
      gait: { lambda: 0.4, duty: 0.6, lift: 0.07, period: 0.5, pat: TETRAPOD },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'abdomen') {
        // the white cross of dots on the back, and the leaf-shaped band (folium) around it
        if (o.up > 0.3) {
          const x = o.lat * 0.5, z = o.s;
          if ((Math.abs(x) < 0.035 && z > 0.42 && z < 0.7) || (Math.abs(z - 0.52) < 0.025 && Math.abs(x) < 0.12)) return o.n(90) > -0.2 ? 'marking' : 'body';
          if (Math.abs(Math.abs(x) - (0.16 - 0.25 * (z - 0.45) ** 2)) < 0.03) return 'pattern';
        }
        return o.up < -0.2 ? 'belly' : o.n(20) > 0.15 ? 'accent' : 'back';
      }
      if (part === 'leg') return Math.abs(((o.u * 2.2 + o.seg * 0.37) % 1) - 0.5) < 0.15 ? 'joint' : 'leg';
      return part === 'ceph' ? (Math.abs(o.lat) < 0.2 && o.up > 0.5 ? 'pattern' : 'body') : 'body';
    },
  },
  'emperor-scorpion': {
    label: 'Emperor scorpion', plan: 'scorpion', length: 0.1,
    palette: pal({ body: '#161a1a', back: '#1a1e1e', belly: '#2a2a24', pattern: '#0c0e0e', marking: '#3a4a46', accent: '#2a3634', leg: '#1a1e1e', joint: '#0a0c0c', eye: '#3a3a30', lens: '#0a0a0a', claw: '#7a4a2a' }),
    T: {
      y0: 0.1, gloss: 0.4,
      body: [[0, 0.16, 0.055, 0.04, 0], [0.08, 0.22, 0.085, 0.05, 0.004], [0.3, 0.26, 0.1, 0.06, 0.006], [0.6, 0.28, 0.105, 0.06, 0.006], [0.85, 0.22, 0.09, 0.05, 0.004], [1, 0.12, 0.07, 0.05, 0]],
      rings: [0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.92],
      tail: { path: [[0, 0], [0.18, 0.12], [0.3, 0.36], [0.26, 0.62], [0.1, 0.76], [-0.1, 0.74]], r: [[0, 0.075], [0.6, 0.064], [1, 0.06]], bulb: 0.07 },
      palp: { arm: [[0.08, 0.02, 0.08], [0.2, 0.05, 0.22], [0.22, 0.04, 0.4]], r: [0.045, 0.05, 0.055], palm: { len: 0.24, w: 0.12, h: 0.07 }, palmDir: [-0.15, 0.05, 1], finger: { len: 0.2, r: 0.035 }, bumpy: true, open: 6, flat: 0.7, gloss: 0.5 },
      legs: [
        { s: 0.3, x: 0.08, ang: 52, reach: 0.55, len: [0.04, 0.18, 0.18, 0.14], r: [0.03, 0.028, 0.024, 0.016] },
        { s: 0.38, x: 0.09, ang: 78, reach: 0.58, len: [0.04, 0.19, 0.19, 0.15], r: [0.03, 0.028, 0.024, 0.016] },
        { s: 0.46, x: 0.09, ang: 104, reach: 0.6, len: [0.04, 0.2, 0.2, 0.16], r: [0.03, 0.028, 0.024, 0.016] },
        { s: 0.54, x: 0.08, ang: 128, reach: 0.62, len: [0.04, 0.22, 0.22, 0.17], r: [0.03, 0.028, 0.024, 0.016] },
      ],
      gait: { lambda: 0.35, duty: 0.65, lift: 0.05, period: 0.8, pat: TETRAPOD },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'telson') return o.u > 0.7 ? 'claw' : 'body';
      if (part === 'palm' || part === 'finger' || part === 'arm') return part === 'finger' && o.u > 0.75 ? 'claw' : o.n(120) > 0.25 ? 'marking' : 'body';
      if (part === 'body') return o.up < -0.2 ? 'belly' : o.n(40) > 0.3 ? 'accent' : 'back';
      return part === 'leg' ? (o.seg === 3 ? 'claw' : 'leg') : 'body';
    },
  },
  'giant-centipede': {
    label: 'Amazonian giant centipede', plan: 'centipede', length: 0.26,
    palette: pal({ body: '#6a1e14', back: '#7a2416', belly: '#c8963a', pattern: '#1a0c08', marking: '#e8b850', accent: '#8a2a18', leg: '#e0a838', joint: '#3a1a0c', eye: '#1a0c08', lens: '#060404', claw: '#1a0c08' }),
    T: {
      y0: 0.025, segments: 21, head: 0.045, width: 0.042, reach: 0.135, antenna: 0.2,
      body: [[0, 0.03, 0.012, 0.01, 0], [0.04, 0.04, 0.014, 0.011, 0], [0.5, 0.045, 0.016, 0.012, 0], [0.9, 0.036, 0.014, 0.011, 0], [1, 0.024, 0.01, 0.009, 0]],
      leg: [0.01, 0.05, 0.045, 0.04], legR: [0.007, 0.006, 0.0048, 0.0034],
      gloss: 0.4,
      gait: { lambda: 0.1, duty: 0.6, lift: 0.012, period: 0.6, wave: 0.11 },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'body') {
        // maroon plates, each with a black rear margin; yellowish underneath
        if (o.up < -0.3) return 'belly';
        if (o.s < 0.045) return 'accent';
        const k = fract((o.s - 0.045) / ((1 - 0.045) / 21));
        return k > 0.82 ? 'pattern' : 'back';
      }
      if (part === 'antenna') return 'marking';
      return part === 'leg' ? (o.seg === 3 && o.u > 0.7 ? 'claw' : 'leg') : 'body';
    },
  },
  'blue-crab': {
    label: 'Atlantic blue crab', plan: 'crab', length: 0.085, sideways: true,
    palette: pal({ body: '#5a6a4a', back: '#4e6248', belly: '#ecece4', pattern: '#b8402a', marking: '#f0f0ea', accent: '#2a6ad0', accent2: '#c83a2a', leg: '#3a7ac8', joint: '#e8e8e0', eye: '#1a1a18', lens: '#050505', claw: '#d84a2a' }),
    T: {
      // (the shell about twice as wide as long, widest at its lateral spines a third of the way back)
      y0: 0.24, gloss: 0.45, nt: 1.45, nb: 3.4, cap0: { type: 'round', len: 0.22, n: 2 },
      carapace: [[0, 0.42, 0.05, 0.03, 0], [0.05, 0.6, 0.1, 0.05, 0], [0.2, 0.78, 0.15, 0.07, 0], [0.33, 0.86, 0.17, 0.08, 0], [0.5, 0.72, 0.17, 0.08, 0], [0.7, 0.52, 0.15, 0.07, 0], [0.88, 0.34, 0.11, 0.06, 0], [1, 0.22, 0.05, 0.04, 0]],
      spines: { s: 0.33, len: 0.42, r: 0.055, fwd: 0.18, teeth: 8 },
      eyes: { x: 0.12, y: 0.03, out: 0.02, len: 0.06, fwd: 0.03, r: 0.022 },
      claw: { s: 0.1, x: 0.28, arm: [[0.22, 0.0, 0.14], [0.34, 0.04, 0.3], [0.24, 0.06, 0.44]], r: [0.06, 0.06, 0.065], palm: { len: 0.34, w: 0.09, h: 0.075 }, palmDir: [-0.8, 0.05, 0.6], finger: { len: 0.3, r: 0.04 }, open: 8, flat: 0.75, angular: true, gloss: 0.45 },
      legs: [
        { s: 0.28, x: 0.42, ang: 62, reach: 1.02, len: [0.08, 0.42, 0.34, 0.26], r: [0.06, 0.05, 0.04, 0.026] },
        { s: 0.42, x: 0.46, ang: 86, reach: 1.06, len: [0.08, 0.44, 0.36, 0.28], r: [0.06, 0.05, 0.04, 0.026] },
        { s: 0.56, x: 0.44, ang: 108, reach: 1.0, len: [0.08, 0.42, 0.34, 0.26], r: [0.06, 0.05, 0.04, 0.026] },
        // the swimming crab's last legs: flattened paddles
        { s: 0.7, x: 0.36, ang: 135, reach: 0.82, len: [0.08, 0.34, 0.26, 0.22], r: [0.06, 0.05, 0.04, 0.024], paddle: 0.16, tarRise: 15 },
      ],
      antenna: 0.14,
      gait: { lambda: 0.5, duty: 0.6, lift: 0.08, period: 0.5, pat: CRABWISE },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'carapace') return o.up < -0.1 ? 'belly' : o.n(10) > 0.25 ? 'body' : 'back';
      // the male's bright blue claws, white inside, the fingertips red
      if (part === 'palm') return o.up < -0.2 ? 'marking' : 'accent';
      if (part === 'finger') return o.u > 0.65 ? 'accent2' : 'accent';
      if (part === 'arm') return o.up < -0.2 ? 'marking' : 'accent';
      if (part === 'leg') return o.seg === 0 ? 'belly' : 'leg';
      return 'body';
    },
  },
  'american-lobster': {
    label: 'American lobster', plan: 'lobster', length: 0.35,
    palette: pal({ body: '#5a6a40', back: '#4a5a36', belly: '#d89a4a', pattern: '#2e3a26', marking: '#d8702e', accent: '#c84a24', leg: '#5a6a40', joint: '#c8742a', eye: '#1a1a16', lens: '#050505', claw: '#3e4c32' }),
    T: {
      y0: 0.09, gloss: 0.5,
      carapace: [[0, 0.04, 0.04, 0.035, 0.01], [0.05, 0.08, 0.08, 0.07, 0.005], [0.15, 0.11, 0.11, 0.095, 0], [0.3, 0.12, 0.12, 0.1, 0], [0.42, 0.11, 0.11, 0.09, 0]],
      tail: [[0.41, 0.1, 0.095, 0.07, 0], [0.55, 0.098, 0.09, 0.068, -0.005], [0.72, 0.085, 0.075, 0.06, -0.01], [0.86, 0.06, 0.055, 0.045, -0.015]],
      fan: { len: 0.14, w: 0.075, spread: 24 }, rostrum: { len: 0.09, r: 0.016, y: 0.03, rise: 0.01 },
      eyes: { x: 0.035, y: 0.04, out: 0.02, up: 0.02, fwd: 0.03, r: 0.018 },
      antenna: { x: 0.04, y: 0.01, dir: [0.35, 0.15, 1], len: 1.15, r: 0.012, droop: -0.1, splay: 0.6 }, antennule: 0.2,
      claw: { s: 0.1, x: 0.07, arm: [[0.1, 0.02, 0.08], [0.17, 0.05, 0.18], [0.17, 0.06, 0.3]], r: [0.04, 0.045, 0.05], palm: { len: 0.26, w: 0.1, h: 0.06 }, palmDir: [0.08, 0.04, 1], finger: { len: 0.17, r: 0.035 }, open: 6, flat: 0.7, gloss: 0.5 },
      // the crusher claw on the right: broader, with blunt molars
      clawR: { palm: { len: 0.28, w: 0.13, h: 0.075 }, finger: { len: 0.16, r: 0.045 }, crusher: true },
      legs: [
        { s: 0.16, x: 0.07, ang: 58, reach: 0.32, len: [0.03, 0.14, 0.12, 0.08], r: [0.02, 0.016, 0.013, 0.009] },
        { s: 0.22, x: 0.08, ang: 78, reach: 0.34, len: [0.03, 0.15, 0.13, 0.08], r: [0.02, 0.016, 0.013, 0.009] },
        { s: 0.28, x: 0.08, ang: 98, reach: 0.34, len: [0.03, 0.15, 0.13, 0.08], r: [0.02, 0.016, 0.013, 0.009] },
        { s: 0.34, x: 0.07, ang: 118, reach: 0.32, len: [0.03, 0.14, 0.12, 0.08], r: [0.02, 0.016, 0.013, 0.009] },
      ],
      gait: { lambda: 0.25, duty: 0.65, lift: 0.03, period: 0.9, pat: TETRAPOD },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'carapace' || part === 'tail') return o.up < -0.3 ? 'belly' : o.n(12) > 0.18 ? 'pattern' : 'back';
      if (part === 'palm' || part === 'arm') return o.n(90) > 0.32 ? 'marking' : o.up < -0.3 ? 'belly' : 'claw';
      if (part === 'finger') return o.u > 0.8 ? 'accent' : 'claw';
      if (part === 'fan') return o.v < 0.06 || o.v > 0.94 ? 'accent' : 'back';
      if (part === 'antenna') return 'accent';
      return part === 'leg' ? (o.u < 0.12 ? 'joint' : 'leg') : 'body';
    },
  },
  'cleaner-shrimp': {
    label: 'Pacific cleaner shrimp', plan: 'lobster', length: 0.05,
    palette: pal({ body: '#e8a02a', back: '#d8302a', belly: '#f0c060', pattern: '#a81a18', marking: '#fbf8f0', accent: '#f4f0e6', leg: '#e8c08a', joint: '#d8302a', eye: '#2a1a14', lens: '#050505', claw: '#e8c08a' }),
    T: {
      y0: 0.18, gloss: 0.4, nt: 1.8, nb: 1.8,
      // (a deep, narrow body, humped over the third tail segment)
      carapace: [[0, 0.03, 0.05, 0.05, 0.01], [0.08, 0.065, 0.12, 0.11, 0.005], [0.3, 0.075, 0.14, 0.12, 0.0], [0.4, 0.07, 0.135, 0.115, 0.005]],
      tail: [[0.39, 0.068, 0.13, 0.11, 0.006], [0.55, 0.062, 0.13, 0.11, 0.03], [0.75, 0.048, 0.09, 0.075, 0.01], [0.88, 0.03, 0.05, 0.045, -0.02]],
      fan: { len: 0.16, w: 0.06, spread: 26 }, rostrum: { len: 0.13, r: 0.012, y: 0.06, rise: 0.02 },
      eyes: { x: 0.04, y: 0.05, out: 0.03, up: 0.02, fwd: 0.03, r: 0.025 },
      antenna: { x: 0.04, y: 0.04, dir: [0.2, 0.4, 1], len: 1.3, r: 0.008, droop: 0.12, splay: 0.35 }, antennule: 0.3,
      // slender legs reaching down beneath the body, the first two pairs carrying tiny pincers
      legs: [
        { s: 0.12, x: 0.04, ang: 30, reach: 0.24, len: [0.03, 0.14, 0.12, 0.08], r: [0.012, 0.01, 0.008, 0.005] },
        { s: 0.18, x: 0.045, ang: 55, reach: 0.27, len: [0.03, 0.16, 0.14, 0.1], r: [0.012, 0.01, 0.008, 0.005] },
        { s: 0.24, x: 0.05, ang: 80, reach: 0.28, len: [0.03, 0.17, 0.15, 0.1], r: [0.012, 0.01, 0.008, 0.005] },
        { s: 0.3, x: 0.05, ang: 100, reach: 0.28, len: [0.03, 0.17, 0.15, 0.1], r: [0.012, 0.01, 0.008, 0.005] },
        { s: 0.36, x: 0.045, ang: 120, reach: 0.27, len: [0.03, 0.17, 0.15, 0.1], r: [0.012, 0.01, 0.008, 0.005] },
      ],
      gait: { lambda: 0.3, duty: 0.6, lift: 0.04, period: 0.45, pat: { L1: 0, R1: 0.5, L2: 0.5, R2: 0, L3: 0, R3: 0.5, L4: 0.5, R4: 0, L5: 0, R5: 0.5 } },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'carapace' || part === 'tail') {
        // a white line down the middle of the back between two broad red bands; yellow-orange flanks
        const x = Math.abs(o.lat);
        if (o.up > 0.6 && x < 0.12) return 'marking';
        if (o.up > 0.15) return o.n(30) > 0.35 ? 'pattern' : 'back';
        return o.up < -0.5 ? 'belly' : 'body';
      }
      if (part === 'fan') return Math.hypot((o.u - 0.7) * 2, o.v - 0.5) < 0.16 ? 'marking' : 'back';
      if (part === 'antenna') return 'accent';
      return part === 'leg' ? (Math.abs(((o.u * 3) % 1) - 0.5) < 0.15 ? 'joint' : 'leg') : 'body';
    },
  },
  'hermit-crab': {
    label: 'White-spotted hermit crab', plan: 'crab', length: 0.035,
    palette: pal({ body: '#c83a24', back: '#b8301e', belly: '#e8a080', pattern: '#2a1410', marking: '#f2ece0', accent: '#d8402a', leg: '#c8361e', joint: '#7a1a10', eye: '#1a1a18', lens: '#050505', claw: '#e8d8c0', shell: '#d8c8a8' }),
    T: {
      y0: 0.45, gloss: 0.6, nt: 2, nb: 2.4,
      carapace: [[0, 0.16, 0.12, 0.1, 0], [0.2, 0.3, 0.18, 0.14, 0], [0.6, 0.34, 0.2, 0.15, 0.02], [1, 0.3, 0.18, 0.15, 0.05]],
      eyes: { x: 0.08, y: 0.08, out: 0.04, len: 0.32, fwd: 0.08, r: 0.035 },
      claw: { s: 0.1, x: 0.2, arm: [[0.25, -0.05, 0.25], [0.35, 0.05, 0.45], [0.3, 0.05, 0.7]], r: [0.09, 0.1, 0.11], palm: { len: 0.45, w: 0.2, h: 0.13 }, palmDir: [-0.4, 0, 1], finger: { len: 0.35, r: 0.07 }, open: 6, flat: 0.8, bumpy: true },
      // (Dardanus: the left claw the larger)
      clawR: { palm: { len: 0.34, w: 0.15, h: 0.1 }, finger: { len: 0.28, r: 0.055 }, r: [0.07, 0.08, 0.085] },
      legs: [
        { s: 0.35, x: 0.22, ang: 55, reach: 1.15, len: [0.1, 0.55, 0.45, 0.4], r: [0.08, 0.08, 0.065, 0.045] },
        { s: 0.5, x: 0.22, ang: 80, reach: 1.15, len: [0.1, 0.55, 0.45, 0.4], r: [0.08, 0.08, 0.065, 0.045] },
      ],
      shell: { s: 0.95, y: 0.2, r: 0.95, turns: 4.5, grow: 1.9, tube: 0.82, drop: 1.2 }, antenna: 0.6,
      gait: { lambda: 0.4, duty: 0.6, lift: 0.08, period: 0.6, pat: { L1: 0, R2: 0, R1: 0.5, L2: 0.5 } },
    },
    paint: (o) => {
      const { part } = o;
      // red legs and claws scattered with black-ringed white spots
      if (part === 'leg' || part === 'arm' || part === 'palm') { const [f1] = worley(o.P.x / 0.004, o.P.y / 0.004, o.P.z / 0.004, 9); return f1 < 0.18 ? 'marking' : f1 < 0.24 ? 'pattern' : part === 'leg' ? 'leg' : 'accent'; }
      if (part === 'finger') return o.u > 0.7 ? 'claw' : 'accent';
      // the shell: cream with brown spiral bands following the whorls, and growth lines across them
      if (part === 'shell') return Math.abs(((o.a / TAU) * 5 + 0.1 * o.n(6)) % 1 - 0.5) < 0.1 ? 'pattern' : o.n(9) > 0.24 ? 'belly' : 'shell';
      if (part === 'carapace') return o.up < -0.2 ? 'belly' : 'body';
      return 'body';
    },
  },
  'horseshoe-crab': {
    label: 'Atlantic horseshoe crab', plan: 'limulus', length: 0.38,
    palette: pal({ body: '#6a5a3a', back: '#5a4a30', belly: '#a89068', pattern: '#2a2216', marking: '#8a7a54', leg: '#5a4a30', joint: '#3a3020', eye: '#1a1814', lens: '#050505', claw: '#2a2216' }),
    T: {
      y0: 0.035, gloss: 0.55,
      prosoma: [[0, 0.22, 0.03, 0.012, 0], [0.05, 0.34, 0.06, 0.016, 0], [0.15, 0.43, 0.1, 0.02, 0], [0.35, 0.48, 0.12, 0.02, 0], [0.5, 0.47, 0.11, 0.02, 0], [0.58, 0.42, 0.08, 0.02, 0]],
      opisthosoma: [[0.58, 0.28, 0.07, 0.02, 0], [0.7, 0.3, 0.08, 0.02, 0], [0.82, 0.22, 0.06, 0.02, 0], [0.88, 0.1, 0.04, 0.02, 0]],
      hinge: 0.58, telson: { s: 0.86, len: 0.78, r: 0.03 },
      gait: { lambda: 0.15, duty: 0.7, lift: 0.02, period: 1.2, wave: 0.12 },
    },
    paint: (o) => {
      const { part } = o;
      if (o.up < -0.3) return 'belly';
      if (part === 'prosoma' || part === 'opisthosoma') return o.n(8) > 0.25 ? 'marking' : o.n(30) > 0.32 ? 'pattern' : 'back';
      return part === 'leg' ? 'leg' : 'back';
    },
  },
  'pill-bug': {
    label: 'Common pill bug', plan: 'isopod', length: 0.014,
    palette: pal({ body: '#5a5a58', back: '#4e4e4c', belly: '#8a8478', pattern: '#2a2a28', marking: '#a8a090', leg: '#8a8478', joint: '#2a2a28', eye: '#121212', lens: '#050505' }),
    T: {
      y0: 0.12, gloss: 0.5,
      body: [[0, 0.18, 0.09, 0.05, -0.04], [0.06, 0.3, 0.19, 0.06, -0.02], [0.15, 0.36, 0.26, 0.06, 0], [0.5, 0.38, 0.29, 0.07, 0], [0.85, 0.34, 0.24, 0.06, 0], [0.95, 0.22, 0.14, 0.05, -0.02], [1, 0.1, 0.06, 0.04, -0.03]],
      plates: [0, 0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.92, 1.0],
      gait: { lambda: 0.3, duty: 0.6, lift: 0.04, period: 0.5, wave: 0.14 },
    },
    paint: (o) => {
      const { part } = o;
      if (part === 'body') return o.up < -0.2 ? 'belly' : spotAt(o.P, 0.0011, 0.2, 5) && Math.abs(o.lat) > 0.3 ? 'marking' : o.n(30) > 0.3 ? 'pattern' : 'back';
      return part === 'leg' ? 'leg' : 'body';
    },
  },
};

/* ════════════════════════════════════════════════════════════════════════════
 *  CLIPS — samples are local rotations [x, y, z] (degrees; rest bones carry identity rotation). Walking plants each
 *  foot: through its stance the foot's ankle is carried back along the ground at the body's speed while the femur and
 *  tibia are solved to reach it (two-bone IK), the tarsus keeping its rest angle on the ground; in the swing it lifts
 *  and comes forward. Legs step in the species' pattern: alternating tripods (insects), alternating fours (spiders,
 *  scorpions, crabs — which walk sideways), or a wave running down the body (centipedes, woodlice, horseshoe crabs).
 * ════════════════════════════════════════════════════════════════════════════ */
function motionInfo(S, rig, L) {
  const info = {
    V: S.V, S, plan: S.plan, L, bones: rig.list.map(e => e.name), has: Object.fromEntries(rig.list.map(e => [e.name, true])),
    rest: Object.fromEntries(rig.list.map(e => [e.name, (e.parent ? e.head.clone().sub(e.parent.head) : e.head.clone()).toArray()])),
    parent: Object.fromEntries(rig.list.map(e => [e.name, e.parent ? e.parent.name : null])),
    headV: Object.fromEntries(rig.list.map(e => [e.name, e.head.clone()])), moving: ['Root', 'Body'], scaled: [...(L.hiddenWings || [])],
    legs: (L.legs || []).filter(l => !l.palp), palps: (L.legs || []).filter(l => l.palp), pincers: L.pincers || [],
  };
  if (info.has.Shell) info.moving.push('Shell');
  info.hipH = Math.max(1e-4, S.T.y0 * S.V);
  return info;
}

/** Solves a leg in sample s so its ankle reaches A; the tarsus keeps its rest (world) angle, flat on the ground. */
function solveLeg(info, s, lg, A, qTar) {
  let fk = fkOf(info, s);
  const C1 = fk(lg.bones[1]).p, qPar = fk(lg.bones[0]).q;
  const pole = lg.pole.clone().applyQuaternion(qPar);
  const K = twoBone(C1, A, lg.la, lg.lb, pole);
  const a0u = lg.J[1].clone().sub(lg.J[0]), a0l = lg.J[2].clone().sub(lg.J[1]), n0 = a0u.clone().cross(a0l);
  const a1u = K.clone().sub(C1), a1l = A.clone().sub(K), n1 = a1u.clone().cross(a1l);
  setWorld(info, s, fk, lg.bones[1], frameRot(a0u, n0, a1u, n1));
  fk = fkOf(info, s);
  setWorld(info, s, fk, lg.bones[2], frameRot(a0l, n0, a1l, n1));
  fk = fkOf(info, s);
  setWorld(info, s, fk, lg.bones[3], qTar || new THREE.Quaternion());
}
/** every walking leg back on its rest foothold (after the body has moved) */
function standLegs(info, s, skip = () => false) {
  for (const lg of info.legs) if (!lg.raised && !skip(lg)) solveLeg(info, s, lg, lg.J[2].clone());
}
/** a leg folded up against the body (flight, a curled woodlouse): femur raised, tibia folded under it */
function tuckLeg(s, lg, k = 1) {
  addRot(s, lg.bones[1], [0, 0, lg.side * 45 * k]);
  addRot(s, lg.bones[2], [0, 0, -lg.side * 70 * k]);
  addRot(s, lg.bones[3], [0, 0, -lg.side * 30 * k]);
}
/** hidden flight wings (beetles) stay folded away, scaled to nothing, until the beetle flies */
function hideWings(info, s, show = 0) {
  for (const b of info.scaled) { const v = s[b]; const k = Math.max(0.001, show); if (!v) s[b] = { r: [0, 0, 0], s: k }; else if (Array.isArray(v)) s[b] = { r: v, s: k }; else v.s = k; }
}
const each = (info, pre, fn) => { for (const [sd, X] of SIDES) for (let i = 1; i <= 3; i++) { const b = pre + X + i; if (info.has[b]) fn(b, sd, i); } };
/** antennae sweeping and searching */
function antennae(info, s, ph, k = 1) {
  each(info, 'Antenna', (b, sd, i) => addRot(s, b, i === 1 ? [k * 9 * Math.sin(ph * 2 + sd), sd * k * 12 * Math.sin(ph + (sd > 0 ? 0 : 1.3)), 0] : [k * 6 * Math.sin(ph * 3 + i + sd), sd * k * 5 * Math.sin(ph * 2 + i), 0]));
}

function footPhase(G, lg, info) {
  if (G.pat) return G.pat[lg.id] ?? 0;
  // a wave of steps from the head back, the two sides half a cycle apart
  const k = parseInt(lg.id.slice(1), 10) - 1;
  return fract(k * (G.wave ?? 0.12) + (lg.side > 0 ? 0 : 0.5));
}

function walkSample(info, u, G) {
  const V = info.V, s = {}, S = info.S, dir = S.sideways ? V3(1, 0, 0) : V3(0, 0, 1), d = G.lambda * V * G.duty;
  setPos(s, 'Root', [0, 0.008 * V * Math.cos(4 * PI * u), 0]);
  if (info.has.Body && !S.sideways) addRot(s, 'Body', [0, 2 * Math.sin(TAU * u), 0]);
  if (info.L.segNames && S.plan === 'centipede') {
    // the body snakes a little as the wave of legs runs down it
    info.L.segNames.forEach((b, i) => addRot(s, b, [0, 3.5 * Math.sin(TAU * u - i * 0.5), 0]));
  }
  hideWings(info, s);
  for (const lg of info.legs) {
    if (lg.raised) continue;
    const tau = fract(u - footPhase(G, lg, info));
    let off, lift = 0;
    if (tau < G.duty) off = d * (0.5 - tau / G.duty);
    else { const sg = (tau - G.duty) / (1 - G.duty), e = smooth01(Math.min(1, sg / 0.9)); off = d * (-0.5 + e); lift = G.lift * V * Math.sin(PI * sg); }
    solveLeg(info, s, lg, lg.J[2].clone().addScaledVector(dir, off).add(V3(0, lift, 0)));
  }
  antennae(info, s, TAU * u, 0.5);
  return s;
}

/** wing poses: flap (roll about the body's axis, + lifts the left wing), unfold (bees' wings swing out from over the
 *  abdomen), pitch (feathering) */
function wingPose(info, s, b, sd, roll, unfold = 0, pitch = 0) {
  const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), sd * roll * DEG).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -sd * unfold * DEG)).multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), pitch * DEG));
  const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  addRot(s, b, [e.x / DEG, e.y / DEG, e.z / DEG]);
}
function wings(info, fn) { for (const [sd, X] of SIDES) for (const h of ['F', 'H']) { const b = 'Wing' + h + X; if (info.has[b]) fn(b, sd, h === 'H'); } }

function insectSample(info, name, u) {
  const S = info.S, T = S.T, V = info.V, s = {}, ph = TAU * u, Fl = T.flight || {};
  const flyer = S.flyer, fold = Fl.fold ?? 0;
  if (name === 'flap' || name === 'glide') {
    const glide = name === 'glide', beat = Fl.beat ?? 10, n = glide ? 1 : beat;
    // the body pitched a little nose-up, legs tucked (a dragonfly holds them forward in a basket), the abdomen trailing
    addRot(s, 'Root', [-8 + (glide ? 0 : 2 * Math.sin(n * ph)), 0, 0]);
    setPos(s, 'Root', [0, (flyer === 'butterfly' && !glide ? 0.06 * V * Math.sin(n * ph + 1) : 0), 0]);
    for (const lg of info.legs) tuckLeg(s, lg, flyer === 'dragonfly' ? 0.4 : 0.8);
    wings(info, (b, sd, hind) => {
      const lag = hind ? (flyer === 'dragonfly' ? PI * 0.55 : 0.25) : 0;
      if (glide) wingPose(info, s, b, sd, flyer === 'butterfly' ? 18 : 4, fold, 0);
      else wingPose(info, s, b, sd, (Fl.amp ?? 50) * Math.sin(n * ph - lag) + (flyer === 'butterfly' ? 15 : 5), fold, 25 * Math.cos(n * ph - lag));
    });
    if (info.has.ElytronL) for (const [sd, X] of SIDES) addRot(s, 'Elytron' + X, [-25, 0, sd * 70]);
    hideWings(info, s, flyer === 'beetle' ? 1 : 0);
    antennae(info, s, ph, 0.3);
    return s;
  }
  hideWings(info, s);
  // standing clips: the legs stay on their footholds whatever the body does
  if (name === 'idle') {
    antennae(info, s, ph);
    info.L.abNames?.forEach((b, i) => addRot(s, b, [1.5 * Math.sin(4 * ph + i * 0.6), 0, 0]));
    each(info, 'Mandible', (b, sd) => addRot(s, b, [0, sd * 6 * Math.max(0, Math.sin(3 * ph)), 0]));
    if (flyer === 'butterfly') {
      // a resting butterfly fans its wings: a monarch basks open and closes them now and then; a morpho rests closed
      // and flashes the blue
      const open = Fl.rest === 'closed' ? 1 - Math.exp(-(((u - 0.55) / 0.12) ** 2)) : 0.5 - 0.5 * Math.cos(ph);
      // (closed, the wings stand upright back to back: each turns up by 90° less its own rest dihedral)
      wings(info, (b, sd) => { const up = 89 - (info.L.dihedral?.[b] ?? 0); wingPose(info, s, b, sd, Fl.rest === 'closed' ? (up - 4) * open + 4 : up * open ** 1.6, 0, 0); });
    }
    if (S.label.includes('mantis')) { addRot(s, 'Root', [0, 3 * Math.sin(ph), 2.5 * Math.sin(ph + 0.6)]); addRot(s, 'Head', [0, 22 * Math.sin(ph * 0.5 + 0.4) * sstep(0.2, 0.35, u) * (1 - sstep(0.75, 0.9, u)), 0]); }
    else addRot(s, 'Head', [2 * Math.sin(2 * ph), 4 * Math.sin(ph), 0]);
    standLegs(info, s);
    return s;
  }
  if (name === 'alert') {
    // antennae up and forward, the body raised on its legs; a mantis rears and spreads its wings, forelegs held wide
    antennae(info, s, ph * 3, 0.4);
    each(info, 'Antenna', (b, sd, i) => i === 1 && addRot(s, b, [-25, sd * 10, 0]));
    setPos(s, 'Root', [0, 0.05 * V, 0]);
    if (S.label.includes('mantis')) {
      addRot(s, 'Root', [-18, 0, 0]);
      if (info.has.ElytronL) for (const [sd, X] of SIDES) addRot(s, 'Elytron' + X, [-35, 0, sd * 55]);
      for (const lg of info.legs) if (lg.raptor) { addRot(s, lg.bones[0], [-30, lg.side * 25, 0]); addRot(s, lg.bones[2], [0, 0, lg.side * 40]); }
    }
    if (flyer === 'butterfly') wings(info, (b, sd) => wingPose(info, s, b, sd, 6 * Math.sin(6 * ph), 0, 0));
    each(info, 'Mandible', (b, sd) => addRot(s, b, [-8, sd * 18, 0]));
    if (info.has.Head) addRot(s, 'Head', [-10, 0, 0]);
    standLegs(info, s, (lg) => lg.raptor);
    return s;
  }
  if (name === 'peck') {
    // feeding: the head dips, the jaws work (a mantis' strike: the raptorial legs shoot out and snap back)
    const k = Math.sin(PI * u) ** 2;
    addRot(s, 'Head', [16 * k, 0, 0]);
    addRot(s, 'Root', [6 * k, 0, 0]);
    each(info, 'Mandible', (b, sd) => addRot(s, b, [0, sd * 16 * Math.max(0, Math.sin(8 * ph)), 0]));
    if (S.label.includes('mantis')) { const st = sstep(0.25, 0.32, u) * (1 - sstep(0.4, 0.6, u)); for (const lg of info.legs) if (lg.raptor) { addRot(s, lg.bones[1], [-55 * st, 0, 0]); addRot(s, lg.bones[2], [0, 0, -lg.side * 80 * st]); } }
    antennae(info, s, ph * 2, 0.5);
    standLegs(info, s, (lg) => lg.raptor);
    return s;
  }
  if (name === 'trot' && T.hop) {
    // the cricket's hop: hind legs kick, the body arcs through the air, the other legs fold until it lands
    const air = sstep(0.12, 0.2, u) * (1 - sstep(0.78, 0.88, u)), arc = Math.sin(PI * clamp((u - 0.15) / 0.7, 0, 1));
    setPos(s, 'Root', [0, T.hop.h * V * 0.2 * arc, 0]);
    addRot(s, 'Root', [-10 * air + 6 * sstep(0.7, 0.85, u) * (1 - sstep(0.9, 1, u)), 0, 0]);
    for (const lg of info.legs) {
      if (lg.id.endsWith('3')) { const kick = sstep(0.05, 0.16, u) * (1 - sstep(0.3, 0.7, u)); addRot(s, lg.bones[2], [0, 0, lg.side * 70 * kick]); }
      else tuckLeg(s, lg, 0.5 * air);
    }
    if (air < 0.02) standLegs(info, s);
    antennae(info, s, ph, 0.6);
    return s;
  }
  return s;
}

function spiderSample(info, name, u) {
  const S = info.S, V = info.V, s = {}, ph = TAU * u;
  const palps = (k) => { for (const p of info.palps) addRot(s, p.bones[1], [k * 10 * Math.sin(3 * ph + p.side), 0, 0]); };
  if (name === 'idle') {
    palps(1);
    addRot(s, 'Abdomen1', [2 * Math.sin(2 * ph), 0, 0]);
    // a jumping spider turns its whole front to look
    if (S.label.includes('jumping')) addRot(s, 'Body', [0, 14 * Math.sin(ph) * sstep(0.1, 0.3, Math.abs(Math.sin(ph))), 0]);
    standLegs(info, s);
    return s;
  }
  if (name === 'alert') {
    // threat display: the front legs raised high (a tarantula rears up, fangs out)
    const big = S.label.includes('tarantula');
    addRot(s, 'Root', [big ? -24 : -10, 0, 0]);
    setPos(s, 'Root', [0, (big ? 0.12 : 0.05) * V, 0]);
    for (const lg of info.legs) if (lg.id.endsWith('1') || (big && lg.id.endsWith('2'))) { addRot(s, lg.bones[0], [-40, lg.side * 10, 0]); addRot(s, lg.bones[1], [0, 0, lg.side * (30 + 6 * Math.sin(4 * ph))]); }
    for (const [sd, X] of SIDES) if (info.has['Chelicera' + X]) addRot(s, 'Chelicera' + X, [-20, 0, 0]);
    palps(2);
    standLegs(info, s, (lg) => lg.id.endsWith('1') || (big && lg.id.endsWith('2')));
    return s;
  }
  if (name === 'peck') {
    // a pounce: crouch, spring forward, the fangs closing
    const crouch = sstep(0, 0.25, u) * (1 - sstep(0.3, 0.35, u)), jump = Math.sin(PI * clamp((u - 0.3) / 0.4, 0, 1));
    setPos(s, 'Root', [0, -0.04 * V * crouch + 0.1 * V * jump, 0.4 * V * jump]);
    for (const [sd, X] of SIDES) if (info.has['Chelicera' + X]) addRot(s, 'Chelicera' + X, [10 * jump, 0, 0]);
    if (jump < 0.05) standLegs(info, s); else for (const lg of info.legs) addRot(s, lg.bones[1], [0, 0, lg.side * 20 * jump]);
    palps(1);
    return s;
  }
  return s;
}

/** claws: open (degrees the finger swings) and raised (the arm lifted) */
function claws(info, s, open, raise = 0, k = 1) {
  for (const p of info.pincers) {
    addRot(s, p.finger, [0, -p.side * (p.open + open * k), 0]);
    if (raise) { addRot(s, p.bones[0], [-raise, p.side * raise * 0.3, 0]); addRot(s, p.bones[1], [0, 0, p.side * raise * 0.4]); }
  }
}

function crustSample(info, name, u) {
  const S = info.S, T = S.T, V = info.V, s = {}, ph = TAU * u, tails = info.L.tailNames || [];
  const eyes = (k) => { for (const [sd, X] of SIDES) if (info.has['Eyestalk' + X]) addRot(s, 'Eyestalk' + X, [k * 10 * Math.sin(2 * ph + sd), sd * 6 * Math.sin(ph), 0]); };
  if (name === 'idle') {
    antennae(info, s, ph, S.plan === 'lobster' ? 1.4 : 0.8);
    eyes(1);
    // claws picking at food and carrying it to the mouth, one then the other
    for (const p of info.pincers) {
      const k = Math.max(0, Math.sin(ph + (p.side > 0 ? 0 : PI))) ** 2;
      addRot(s, p.bones[0], [-12 * k, -p.side * 8 * k, 0]);
      addRot(s, p.finger, [0, -p.side * (p.open + 14 * Math.max(0, Math.sin(4 * ph))), 0]);
    }
    tails.forEach((b, i) => addRot(s, b, [1.5 * Math.sin(2 * ph - i * 0.5), 0, 0]));
    if (info.has.Shell) addRot(s, 'Shell', [1.5 * Math.sin(ph), 0, 1.5 * Math.sin(ph + 1)]);
    standLegs(info, s);
    return s;
  }
  if (name === 'alert') {
    // threat display: the claws raised and spread wide open, the body up on its legs (a hermit crab withdraws into its
    // shell, its big claw closing the door)
    if (info.has.Shell) {
      const k = sstep(0, 0.3, u);
      setPos(s, 'Body', [0, -0.15 * V * k, -0.7 * V * k]);
      claws(info, s, -4, 0);
      for (const lg of info.legs) tuckLeg(s, lg, k);
      return s;
    }
    setPos(s, 'Root', [0, 0.08 * V, 0]);
    addRot(s, 'Root', [-8, 0, 0]);
    claws(info, s, 32, 45);
    eyes(0.5);
    antennae(info, s, ph * 2, 0.6);
    standLegs(info, s);
    return s;
  }
  if (name === 'peck') {
    // a snap of the claws (a lobster's crusher, a crab's quick pinch)
    const k = Math.sin(PI * u);
    claws(info, s, 26 * sstep(0, 0.4, u) * (1 - sstep(0.5, 0.6, u)), 20 * k);
    eyes(1);
    standLegs(info, s);
    return s;
  }
  return s;
}

function scorpionSample(info, name, u) {
  const V = info.V, s = {}, ph = TAU * u, tails = info.L.tailNames;
  if (name === 'idle') {
    tails.forEach((b, i) => addRot(s, b, [1.5 * Math.sin(ph + i * 0.4), 2 * Math.sin(ph * 2 + i * 0.3), 0]));
    claws(info, s, 6 * Math.max(0, Math.sin(2 * ph)), 0);
    standLegs(info, s);
    return s;
  }
  if (name === 'alert') {
    // claws raised and open, the tail cocked forward over the back
    setPos(s, 'Root', [0, 0.05 * V, 0]);
    claws(info, s, 22, 25);
    tails.forEach((b, i) => addRot(s, b, [-6 - 2 * i + 2 * Math.sin(6 * ph), 0, 0]));
    standLegs(info, s);
    return s;
  }
  if (name === 'peck') {
    // the sting: the tail whips forward and down, then recoils
    const k = sstep(0.2, 0.32, u) * (1 - sstep(0.45, 0.8, u));
    tails.forEach((b, i) => addRot(s, b, [-14 * k * (i > 1 ? 1.4 : 0.6), 0, 0]));
    claws(info, s, 20 * Math.sin(PI * u), 10 * Math.sin(PI * u));
    standLegs(info, s);
    return s;
  }
  return s;
}

function isopodSample(info, name, u) {
  const s = {}, ph = TAU * u, names = info.L.segNames, mid = info.L.segMid;
  if (name === 'alert') {
    // rolling up into a ball: each plate turns under the one before, the legs folded in
    const k = sstep(0, 0.35, u);
    names.forEach((b, i) => { if (i !== mid) addRot(s, b, [i < mid ? -38 * k : 36 * k, 0, 0]); });
    setPos(s, 'Root', [0, info.V * 0.12 * k, 0]);
    for (const lg of info.legs) tuckLeg(s, lg, k);
    return s;
  }
  antennae(info, s, ph, name === 'peck' ? 0.4 : 1);
  if (name === 'peck') addRot(s, names[0], [10 * Math.sin(PI * u), 0, 0]);
  standLegs(info, s);
  return s;
}

function centipedeSample(info, name, u) {
  const V = info.V, s = {}, ph = TAU * u, names = info.L.segNames;
  antennae(info, s, ph, name === 'alert' ? 1.5 : 1);
  if (name === 'alert' || name === 'peck') {
    // the front raised, the poison claws spread (a strike for peck)
    const k = name === 'peck' ? Math.sin(PI * u) : 1;
    addRot(s, 'Head', [-12 * k, 0, 0]);
    names.slice(0, 4).forEach((b, i) => addRot(s, b, [-(4 - i) * 3 * k, 0, 0]));
    for (const [sd, X] of SIDES) addRot(s, 'Forcipule' + X, [0, sd * 25 * k, 0]);
    standLegs(info, s, (lg) => parseInt(lg.id.slice(1), 10) <= 3);
    return s;
  }
  names.forEach((b, i) => addRot(s, b, [0, 1.2 * Math.sin(ph - i * 0.4), 0]));
  standLegs(info, s);
  return s;
}

function limulusSample(info, name, u) {
  const s = {}, ph = TAU * u;
  if (name === 'alert') { addRot(s, 'Telson', [-25, 0, 0]); addRot(s, 'Opisthosoma', [-6, 0, 0]); }
  else if (name === 'peck') addRot(s, 'Opisthosoma', [6 * Math.sin(PI * u), 0, 0]);
  else addRot(s, 'Telson', [3 * Math.sin(ph), 8 * Math.sin(ph), 0]);
  standLegs(info, s);
  return s;
}

const SAMPLERS = { insect: insectSample, spider: spiderSample, scorpion: scorpionSample, crab: crustSample, lobster: crustSample, isopod: isopodSample, centipede: centipedeSample, limulus: limulusSample };
function sampleFor(info, name, u) {
  if (name === 'walk' || (name === 'trot' && !info.S.T.hop)) return walkSample(info, u, info.gait);
  return SAMPLERS[info.plan](info, name, u);
}
const CLIP_SPEC = { idle: [4, 81, true], alert: [3, 61, true], peck: [1.2, 37, false] };
function clipsFor(info) {
  const S = info.S, T = S.T, G = info.gait, out = [];
  const walk = bakeClip(info, 'walk', G.dur, clamp(Math.round(G.dur * 80), 41, 81), (u) => sampleFor(info, 'walk', u), true, true);
  walk.userData = { loop: true, gait: 'walk', stride: G.stride, speed: G.speed, hipH: info.hipH };
  out.push(walk);
  if (T.hop) {
    const H = T.hop, stride = H.len * info.V, dur = 0.42 * Math.sqrt(info.V / 0.025);
    const hop = bakeClip(info, 'trot', dur, 49, (u) => insectSample(info, 'trot', u), true);
    hop.userData = { loop: true, gait: 'hop', stride, speed: stride / dur, hipH: info.hipH };
    out.push(hop);
  }
  for (const [n, [d, f, loop]] of Object.entries(CLIP_SPEC)) out.push(bakeClip(info, n, d, f, (u) => sampleFor(info, n, u), loop));
  if (S.flyer) {
    // flight: wingbeats are fast (a bee's 200+ a second is drawn as a blur of a few dozen); butterflies' are slow
    // enough to see. The clip loops one beat cycle a whole number of times.
    const Fl = T.flight, dur = S.flyer === 'butterfly' ? 1 : 0.5, beats = Math.max(1, Math.round((Fl.beat ?? 10) * dur));
    T.flight = { ...Fl, beat: beats / dur };
    const frames = clamp(beats * 8 + 1, 33, 241);
    out.push(bakeClip(info, 'flap', dur, frames, (u) => insectSample(info, 'flap', u), true));
    if (S.flyer === 'butterfly' || S.flyer === 'dragonfly') out.push(bakeClip(info, 'glide', 2, 9, (u) => insectSample(info, 'glide', u), true));
    T.flight = Fl;
  }
  return out;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  MODULE
 * ════════════════════════════════════════════════════════════════════════════ */
const PLANS = { insect: insectBuild, spider: spiderBuild, scorpion: scorpionBuild, crab: crabBuild, lobster: lobsterBuild, isopod: isopodBuild, centipede: centipedeBuild, limulus: limulusBuild };
const SPECIES_KEYS = Object.keys(SPECIES);
export const COLORWAYS = colorwaysFor(BASE);
export const presets = COLORWAYS;
export const species = Object.fromEntries(SPECIES_KEYS.map(k => [k, SPECIES[k].label]));
export const POSES = ['stand', 'idle', 'walk', 'flap', 'glide', 'alert', 'peck'];

export const params = withZones({
  species: { type: 'choice', default: 'honeybee', options: SPECIES_KEYS, label: 'Species', affects: 'geometry', describe: `Species preset (${SPECIES_KEYS.length} insects, spiders, crustaceans and relatives).` },
  colorway: { type: 'choice', default: 'natural', options: COLORWAY_KEYS, label: 'Colourway', affects: 'colors', describe: 'Role-aware transform of the species palette.' },
  detail: { type: 'choice', default: 'standard', options: Object.keys(DETAIL), label: 'Detail', affects: 'geometry', describe: 'Loft resolution (draft / standard / high).' },
  rigMode: { type: 'choice', default: 'skinned', options: ['skinned', 'static'], label: 'Rig mode', affects: 'geometry', describe: 'Skinned meshes with a skeleton, or pose baked into static geometry.' },
  pose: { type: 'choice', default: 'stand', options: POSES, label: 'Pose', affects: 'geometry', describe: 'Rest pose or a frozen frame of a clip.' },
  posePhase: { type: 'range', default: 0.25, min: 0, max: 1, step: 0.01, label: 'Pose phase', affects: 'geometry', describe: 'Clip phase used for the frozen pose.' },
  size: { type: 'range', default: 1, min: 0.3, max: 1.6, step: 0.01, label: 'Size', affects: 'geometry', describe: 'Scale of the species\' typical adult length.' },
  seed: { type: 'range', default: 7, min: 1, max: 999, step: 1, label: 'Variation seed', affects: 'colors', describe: 'Seed for spots, mottling and hair.' },
  coat: { type: 'toggle', default: true, label: 'Painted cuticle', affects: 'colors', describe: 'Paint markings, sutures, veins and hair into a texture; off: one colour per mesh face.' },
  coatGrain: { type: 'range', default: 0.05, min: 0, max: 0.25, step: 0.01, label: 'Cuticle grain', affects: 'colors', describe: 'Faint tonal variation (painted cuticle only).' },
  shading: { type: 'choice', default: 'smooth', options: ['smooth', 'flat'], label: 'Shading', affects: 'geometry', describe: 'Smooth, rounded shading or flat low-poly facets.' },
  hide: { type: 'text', default: '', label: 'Hide parts', affects: 'geometry', describe: 'Comma list of detachable parts to omit (see `detach`).' },
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'One mesh per material (1-2 draw calls) instead of one selectable mesh per anatomical part.' },
}, ZONE_LABELS, BASE);

export const rig = {
  Body: { axis: 'y', range: [-15, 15], describe: 'body turn' }, Head: { axis: 'y', range: [-25, 25], describe: 'head turn' },
  AntennaL1: { axis: 'y', range: [-30, 30], describe: 'antenna sweep' }, WingFL: { axis: 'z', range: [-60, 80], describe: 'wing' },
};
export const detach = ['legs', 'antennae', 'wings', 'elytra', 'eyes', 'claws', 'shell'];
export const night = {};

/** The gait with the species' size applied: stride (m per cycle), duration, speed. */
function gaitFor(S, info) {
  const G = { ...S.T.gait }, V = S.V, k = Math.sqrt(S.V / S.length);
  G.dur = G.period * k;
  G.stride = G.lambda * V;
  G.speed = G.stride / G.dur;
  return G;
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
    o.n = (f, k = 0) => fbm(P.x * f / S.V + k * 3.1, P.y * f / S.V, P.z * f / S.V, S.seed + k, 2) - 0.5;
    return S.paint(o) ?? 'body';
  };
  const B = { det, rig: rigB, parts, paint, V: S.V, y0: S.T.y0,
    part(name, opt = {}) { if (!byName.has(name)) { const pt = new Part(name, opt); pt.coat = coatOn && !pt.glass; byName.set(name, pt); parts.push(pt); } return byName.get(name); } };
  const L = {};
  PLANS[S.plan](B, S, p, L);

  const hidden = new Set(String(p.hide || '').split(',').map(s => s.trim()).filter(Boolean));
  const build = { rig: rigB, parts: parts.filter(pt => !hidden.has(pt.name) && !hidden.has(pt.group)) };
  const zones = zonesFor(p.colorway, p, S.palette);
  const info = motionInfo(S, rigB, L);
  info.gait = gaitFor(S, info);
  // (a beetle's flight wings are folded away in every pose but flight)
  const pose = p.pose !== 'stand' ? sampleFor(info, p.pose, p.posePhase) : info.scaled.length ? (() => { const s0 = {}; hideWings(info, s0); return s0; })() : null;
  const alpha = (z) => (z === 'wing' ? S.T.wingAlpha ?? 0.16 : z === 'vein' || z === 'wingEdge' ? 0.92 : 0.96);
  const coat = { res: COAT_RES[p.detail] ?? COAT_RES.standard, grain: p.coatGrain, grainOf: (z) => ZONE_ROLES[z] === 'body', smooth: p.shading !== 'flat', ref: S.V * 1.6, gloss: S.T.gloss && typeof S.T.gloss === 'number' ? S.T.gloss : 0.6, alphaOf: alpha, fur: S.T.fuzz ? 0.18 : 0,
    // (a firefly's lantern is painted into a glow map too, so it alone lights up when the app turns on its glow)
    emissiveOf: S.T.glow ? (z) => (z === S.T.glow ? 1 : 0) : undefined };
  const { root, skeleton } = finish(build, { name: `bug-${p.species}`, merge: p.mergeForProduction, skinned: p.rigMode === 'skinned', zones, pose, coat: coatOn || coat.smooth ? coat : null });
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
  const s = name === 'stand' ? {} : sampleFor(R.info, name, clamp(phase, 0, 1));
  if (name === 'stand') hideWings(R.info, s);
  applySample(R.rig, s);
  asset.updateMatrixWorld(true);
}
export default createAsset;
