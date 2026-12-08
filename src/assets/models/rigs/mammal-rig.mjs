/*
 * MAMMAL RIG — procedural, skinned, swept-surface mammals for three.js
 * No loaders and no image files: coat patterns are painted into a texture as each animal is built.
 * Bodies are one continuous loft (rump > barrel > chest > neck) of superelliptic sections on transported frames;
 * skulls are lofted with a hinged jaw; limbs are swept through anatomical joints; ears, manes and palms are thickened
 * membranes. Every vertex is skinned to one skeleton driven by procedural gaits. Built on the sweep engine in kit.mjs.
 *
 * QUICK START
 *   import { createAsset, createClips } from './mammal-rig.mjs';
 *   const horse = createAsset({ species: 'horse', mergeForProduction: true });
 *   scene.add(horse);
 *   const mixer = new THREE.AnimationMixer(horse);
 *   mixer.clipAction(createClips(horse).find(c => c.name === 'gallop')).play();
 *
 * SPECIES  69 presets, each laid out from a measured reference animal: horse, zebra, donkey, onager, cow, deer, elk,
 *          muleDeer, fallowDeer, wolf, cat, lion, tiger, elephant, forestElephant, asianElephant, giraffe, bear,
 *          blackBear, pig, rabbit, hare, dog, fox, grayFox, hyena, stripedHyena, wildDog, cheetah, leopard, jaguar, lynx,
 *          cougar, polarBear, panda, raccoon, coati, badger, skunk, otter, hedgehog, squirrel, beaver, capybara, sheep,
 *          bighorn, goat, bison, buffalo, wildebeest, eland, gazelle, impala, grantsGazelle, blackbuck, dikdik, moose,
 *          reindeer, camel, llama, guanaco, rhino, blackRhino, hippo, boar, anteater, mouse, brownRat, blackRat.
 * SPECS    ~12,800-26,700 triangles at standard detail (draft ~0.5x, high ~1.9x); one material carrying the painted
 *          coat (+1 translucent for glass parts); merged = 1-2 draw calls. Real-world L x H x W (m): horse
 *          2.72 x 1.85 x 0.64, dairy cow 2.37 x 1.44 x 0.69, African elephant 5.77 x 3.02 x 1.91 (trunk and tail
 *          included), house mouse 0.12 x 0.04 x 0.05. +Z forward, +Y up, ground at y = 0; exact bounds in
 *          asset.userData.dimensions.
 * OPTIONS  species, size, age, body / leg / neck / head / muzzle proportions, ear / tail / horn / mane / hump / foot /
 *          stance styles, tusks, trunk, fangs, claws, quills, coat pattern, countershading, variation seed, detail,
 *          rig mode, pose, colourway, coat / coatGrain / shading; specOverride deep-merges changes onto the preset.
 * RIG      Root > Hips > Spine1 > Spine2 > Chest > Neck1 > Neck2 > Head > Jaw | EarL/R | Trunk1-5;
 *          Chest > Scapula > Arm > Forearm > Hand > Finger (L/R); Hips > Thigh > Shin > Foot > Toe (L/R);
 *          Hips > Tail1..n.
 * CLIPS    idle, walk, trot, gallop, graze, alert, roar, sit, and the walk's turning clips turnL/R, curlL/R, arcL/R.
 *          Gait clips (walk, trot, gallop) carry userData { loop, gait, stride, speed, hipH, fr, start, feet }: the
 *          distance a cycle covers and the pace it was timed for (model units), the hip height and the Froude number,
 *          so a player can run a clip at the rate that keeps its planted feet still (rate = ground speed x duration /
 *          stride), the phase to set off at and each leg's stance in the cycle. Other clips carry { loop }.
 *          asset.userData.legs describes the legs for placing the feet at run time. createClips(asset),
 *          setPose(asset, name, phase).
 * PARTS    animate: see `rig` (bone names); detach: horns, tusks, trunk, mane, tail, ears, eyes, eyelids, nose, teeth,
 *          spines, jaw, feet.
 * LICENSE  CC0 1.0 Universal — this module and all generated geometry.
 *
 * HOW IT IS BUILT
 *   Layout   Every quadruped is laid out from a measured reference animal (REF, see MEASURED LAYOUTS): the side and
 *            top outline of its body and neck at stations, its joints, and each leg's front and back edges and width
 *            down to the hoof or paw, in fractions of its shoulder height, read from conformation measurements,
 *            skeletons and photographs. Species tune their table with refLen, refDepth, refW, refNeck, foreBulkR and
 *            hindBulkR; hoofed, paw and sole legs share profiles measured on a horse, a lion and a bear (LEG), which
 *            each table thickens or thins joint by joint (`seg`: a cow's lean thigh, a lion's heavy forearm). Heads are
 *            measured too (HEAD, see MEASURED HEADS). The elephant has its own builder (elephantBuild, see ELEPHANT).
 *   Torso    A section shape per station (`st`) over the measured outline; humps fall steeply in front
 *            (withersFront) and slope back to the loin (withersBack), keeping their width up to a rounded top (humpTop,
 *            humpN); a shaggy cape (shag: bison) frays over the hump and down the forearms (maneSlant, maneRag,
 *            maneLegs). Shoulder blade, triceps and point of shoulder are sculpted into the chest wall, and `marks`
 *            adds the points of hip, flank hollow, ribs, girth groove, breast, withers and spine.
 *   Legs     Lofted through their measured side-view outlines and skinned by joint planes. Where the legs leave the
 *            body (blendLimbRoots) the body is the outer surface above the stifle and upper arm, and below it the leg
 *            flares into the body by the soft-union amount (fillet); normals are blended across the seams
 *            (blendSeamNormals) so each join shades as one surface.
 *   Feet     Hooves with a coronary band and a sloped toe wall (two claws on cloven feet, with dewclaws); paws a rounded
 *            slipper with the toes across its front, ending at the leg's contact point; pad feet (elephant, rhino,
 *            hippo) resting flat on their front edge.
 *   Heads    Lofted through a measured head (HEAD): the top of the head, the mouth line, the underside of the jaw and
 *            throat, the width and the level where it is widest, station by station from the back of the head to the
 *            nose, each half of a section with its own width and squareness. Behind the mouth corner the cheek covers
 *            the jaw; in front, the jaw fits inside the upper lips (lipDepth, lipInset) with a rounded chin (chinN) and
 *            can carry a dark lip line (lipZone). The neck's end is fitted inside the head where it meets it (`join`),
 *            so the poll and the throat are the head's own outline; muzzleLen lengthens the muzzle, not the skull.
 *            Eyes stay at the stop (eyeReach), can look forward (eyeFwd) and open almond-shaped between their lids.
 *   Ears and horns  Erect ears are spread round the skull so they never cross over the crown; hanging ears lie flat
 *            against the head; their margins roll in over the conch, which is furred (earInner) unless the species'
 *            ears are bare. Horn styles include the rhino's, a ram's curl wrapping the ear (curlR), ossicones,
 *            pronghorn and dagger horns; moose palms are cupped with tines round their edges.
 *   Hair     A horse's mane lies on its neck, falling to one side from the crest, with a forelock and a full tail; a
 *            lion's mane grows from behind the eyes round the face, neck and chest; tufted tails end in a brush.
 *   Gaits    Every foot follows a path (footTrack), planted and carried back at body speed in stance and swung forward
 *            in swing, and each leg is solved to reach it (solveLeg). Footfalls follow each family (GAIT_LIB,
 *            GAIT_TUNE): a lateral-sequence walk; a diagonal trot, or a pace for camels, llamas and giraffes; a
 *            transverse or rotary gallop; a half-bound for rabbits, squirrels and otters; an amble for elephants.
 *            Clips are timed by the Froude number from leg length. The girdles' drop is smoothed round the cycle
 *            (dropCurve), feet stay on their line and level (keepOnLine), and bakeClip adds keys wherever a joint turns
 *            fast. Lying down and sitting lower the body only as far as the folded legs allow (clearGround), and tails
 *            rest along the ground (tailOnGround).
 *   Coat     Painters are rasterised into one texture per asset (the coat atlas in kit.mjs): stripes, spots, rosettes,
 *            masks and patch edges are smooth curves, and fur is stroked along the body the way the hair lies (`fur`, its
 *            strength: none on the elephant, rhino and hippo); normals are smooth but crease-aware; eyes are glossy.
 */

import * as THREE from 'three';
import {
  TAU, DEG, clamp, lerp, sstep, bell, fract, V3, prof, mulberry, vnoise, fbm, worley, hexStr, Part, makePath,
  knotUs, loft, emit, ellipsoid, tube, sheet, basisFrom, surfaceToward, spike, Rig, normW, mixW, _e, bakeClip,
  applySample, COAT_RES, finish, measure, COLORWAY_KEYS, DETAIL, bindModule
} from './kit.mjs';

/* ════════════════════════════════════════════════════════════════════════════
 *  TETRAPOD BUILDER — +Z forward, +Y up, animal's left = +X, ground at y = 0.
 *  One continuous loft carries rump → barrel → chest → neck; the head, jaw,
 *  limbs and tail are separate sweeps rooted inside it.
 * ════════════════════════════════════════════════════════════════════════════ */

/** Torso + neck loft with profile keys; creates the axial skeleton. */
function tetraTorso(B, S, L) {
  const det = B.det, rig = B.rig, keys = L.keys;
  const curve = makePath(keys.map(k => k.c));
  const ku = knotUs(curve, keys.length);
  keys.forEach((k, i) => { k.u = ku[i]; });
  const humps = S.humps || [];
  const pW = prof(keys.map(k => [k.u, k.w])), pHT = prof(keys.map(k => [k.u, k.ht])), pHB = prof(keys.map(k => [k.u, k.hb]));
  const by = (n) => keys.find(k => k.n === n);
  const uTop = by('neckTop').u, uRoot = by('neckRoot').u;
  // The withers hump falls steeply in front (`withersFront`) and slopes gradually back to the loin (`withersBack`);
  // where it is a real hump (withers above ~0.2, or `humpTop` given) the section keeps its width up to a rounded,
  // flatter top (`humpTop`: width high on the side, `humpN`: superellipse exponent of the top) rather than narrowing
  // to a ridge.
  const wAmt = S.withers || 0, uW = by('chest').u - 0.02 + (S.withersAt ?? 0);
  const wFront = S.withersFront ?? 0.24, wBack = S.withersBack ?? 0.24;
  const withersBell = (u) => bell(u, uW, u < uW ? wBack : wFront);
  const humpK = S.humpTop !== undefined ? 1 : sstep(0.2, 0.3, wAmt);
  const humpW = (u) => humpK * withersBell(u);
  const ht = (u) => pHT(u) + humps.reduce((s, h) => s + h.h * L.H * bell(u, h.u * by('chest').u, h.w * by('chest').u), 0) + wAmt * L.D * withersBell(u);
  // Sections: broad back (nt > 2), keeled chest / rounded belly (nb < 2) so the barrel is not a tube.
  const ntB = S.nt || 2.15, nbB = S.nb || 1.85;
  const nt0 = prof([[0, ntB * 0.92], [by('haunch').u, ntB], [by('chest').u, ntB], [uRoot + 0.02, 2], [1, 2]]);
  const nt = humpK > 0 ? (u) => lerp(nt0(u), S.humpN ?? 2.5, humpW(u)) : nt0;
  const nb = prof([[0, 2.1], [by('haunch').u, S.quartersBox ?? 2.0], [by('barrel').u, nbB], [by('chest').u, nbB * 0.95], [uRoot + 0.02, 2], [1, 2]]);
  const seg = Math.round((32 + 10 * (S.neckLen || 0)) * det), rad = 2 * Math.round(9 * det + 3);
  // Hamstring / buttock mass: swells the lower-lateral rear quadrant so the rear outline bulges at the point of
  // buttock and turns under into the thigh. It is kept small: the hind leg's own outline carries most of the mass.
  const uH = by('haunch').u, hams = S.hams ?? 0.04;
  const hamBump = (u, a) => hams * (1 - sstep(uH * 0.35, uH * 1.25, u)) * bell(Math.sin(a), -0.28, 0.95) * (0.55 + 0.45 * Math.abs(Math.cos(a)));
  // The shoulder is sculpted into the chest wall: muscle over the shoulder blade, sloping back from the point of
  // shoulder to the withers, the triceps mass filling the angle above the elbow, and the point of shoulder itself. A
  // measured layout gives the landmarks from its foreleg joints (L.shoulderMarks); otherwise they are estimated from
  // the body. The bulge acts on the sides of the ribcage only.
  const SM = L.shoulderMarks, sz = L.zF - (S.shoulderBack ?? 0.07) * L.Lt, scT = SM ? SM.scT : [L.zF - 0.25 * L.Lt, L.H - 0.2 * L.D], scJ = SM ? SM.scJ : [sz, L.H - 0.6 * L.D];
  const elb = SM ? SM.elb : [sz - 0.075 * L.H, Math.max(0.05 * L.H, L.elbowY) + 0.03 * L.H], tri = [lerp(scJ[0], elb[0], 0.5) - 0.05 * L.D, lerp(scJ[1], elb[1], 0.45)];
  const shAmp = S.shoulder ?? 0.09, sideOf = (a) => Math.abs(Math.cos(a)) ** 1.4;
  const segD = (z, y, A, Bp) => { const dz = Bp[0] - A[0], dy = Bp[1] - A[1], t = clamp(((z - A[0]) * dz + (y - A[1]) * dy) / (dz * dz + dy * dy), 0, 1); return Math.hypot(z - A[0] - t * dz, y - A[1] - t * dy); };
  const shoulderBump = (u, x, y, a) => {
    if (u > uRoot + 0.04 || u < by('barrel').u - 0.05) return 0;
    const c = curve.getPointAt(clamp(u, 0, 1)), z = c.z, yy = c.y + y, D = L.D;
    const blade = Math.exp(-((segD(z, yy, scT, scJ) / (0.17 * D)) ** 2));
    const tr = Math.exp(-(((z - tri[0]) / (0.2 * D)) ** 2 + ((yy - tri[1]) / (0.2 * D)) ** 2));
    const pt = Math.exp(-(((z - scJ[0] - 0.05 * D) / (0.1 * D)) ** 2 + ((yy - scJ[1]) / (0.1 * D)) ** 2));
    return shAmp * (0.8 * blade + 1.0 * tr + 0.55 * pt) * sideOf(a);
  };
  // Surface anatomy: real bodies show their skeleton and muscles, the withers ridge and shoulder blades, the spring
  // of the ribs, the hollow behind the elbow, the forechest, the "hunger hollow" in the flank and the points of the
  // hips. Each mark is a soft bump at a station and a height round the section (sin a: 1 = top, -1 = belly); amounts
  // per family in `marks`.
  const mk = Object.fromEntries(Object.entries(S.marks || {}).map(([k, v]) => [k, v * (S.markGain ?? 1)])), uAt = (n0, n1, t) => lerp(by(n0).u, by(n1).u, t), gap = (n0, n1) => Math.abs(by(n1).u - by(n0).u);
  const marks = [
    { u: uAt('haunch', 'flank', 0.35), du: 0.45 * gap('haunch', 'flank'), s: 0.52, ds: 0.26, amp: mk.hooks ?? 0 },
    { u: uAt('flank', 'loin', 0.55), du: 0.6 * gap('flank', 'loin'), s: 0.3, ds: 0.36, amp: -(mk.fossa ?? 0) },
    { u: by('barrel').u, du: 0.5 * gap('loin', 'chest'), s: -0.05, ds: 0.55, amp: mk.ribs ?? 0 },
    { u: uAt('barrel', 'chest', 0.62), du: 0.28 * gap('barrel', 'chest'), s: -0.6, ds: 0.24, amp: -(mk.girth ?? 0) },
    { u: uAt('chest', 'neckRoot', 0.72), du: 0.38 * gap('chest', 'neckRoot'), s: -0.5, ds: 0.32, amp: mk.breast ?? 0 },
    // (no withers ridge on a hump)
    { u: by('chest').u - 0.01, du: 0.5 * gap('barrel', 'chest'), s: 1, ds: 0.12, amp: (mk.withers ?? 0) * (1 - humpK) },
    { u: by('chest').u, du: 0.4 * gap('barrel', 'chest'), s: 0.8, ds: 0.16, amp: mk.scapula ?? 0 },
    { u: (by('haunch').u + by('chest').u) / 2, du: 0.55 * gap('haunch', 'chest'), s: 1, ds: 0.08, amp: mk.spine ?? 0 },
  ].filter(m => m.amp);
  const markBump = (u, a) => {
    const sa = Math.sin(a); let f = 0;
    for (const m of marks) { const du = (u - m.u) / m.du, ds = (sa - m.s) / m.ds; if (du * du < 9 && ds * ds < 9) f += m.amp * Math.exp(-du * du - ds * ds); }
    return f;
  };
  // A shaggy cape (`shag`, bison): over the front mane the coat stands out in rough tufts, thickest over the hump and
  // shoulders (no extra triangles: the surface is displaced).
  const capeU = { barrel: by('barrel').u, chest: by('chest').u };
  const shagBump = S.shag && S.frontMane ? (u, a) => {
    const sa = Math.sin(a), e = capeEdgeU(S, capeU, sa);
    return S.shag * sstep(e - 0.04, e + 0.05, u) * (0.45 + 0.55 * Math.max(0, sa)) * (0.3 + 2 * (fbm(Math.cos(a) * 7 + u * 19, sa * 7, u * 15, 9) - 0.5));
  } : null;
  // (the underside of the quarters is drawn up between the thighs: the start of the groove that runs up to the tail)
  const notch = (u, a) => -0.14 * (1 - sstep(uH * 0.5, uH * 1.4, u)) * (Math.sin(a) < 0 ? Math.exp(-((Math.cos(a) / 0.3) ** 2)) : 0);
  const bump0 = shagBump ? (u, a, x, y) => hamBump(u, a) + shoulderBump(u, x, y, a) + markBump(u, a) + shagBump(u, a) + notch(u, a)
    : (u, a, x, y) => hamBump(u, a) + shoulderBump(u, x, y, a) + markBump(u, a) + notch(u, a);
  const bump = S.bumpFn ? (u, a, x, y) => bump0(u, a, x, y) + S.bumpFn(u, a, x, y) : bump0;
  // section shape (see MEASURED LAYOUTS): the side narrows toward the top / bottom by each station's `st` factors
  const stT0 = prof(keys.map(k => [k.u, (k.st || [1, 1])[0]])), stB = prof(keys.map(k => [k.u, (k.st || [1, 1])[1]]));
  const stT = humpK > 0 ? (u) => lerp(stT0(u), S.humpTop ?? 0.98, humpW(u)) : stT0;
  const sect = (u, a, x, y, h1, h2) => {
    const yn = Math.min(1, Math.abs(y) / Math.max(1e-9, y >= 0 ? h1 : h2));
    return [x * lerp(1, y >= 0 ? stT(u) : stB(u), sstep(0.04, 0.92, yn)), y];
  };
  // A measured body's stations are upright slices up to the chest, turning into the neck's own sections by the neck
  // root.
  const level = L.ref ? (u) => 1 - sstep(by('chest').u, uRoot, u) : null;
  const nR = Math.max(4, Math.round(7 * det));
  const g = loft({ curve, seg, rad, w: pW, ht, hb: pHB, nt, nb, cap0: { type: 'round', n: nR }, cap1: { type: 'round', len: 0.62, n: 3 }, bend: 0.85, bump, sect, level });
  L.tailRoot = rumpRings(g, S, L, uH);
  L.torso = g; L.torsoCurve = curve; L.uOf = Object.fromEntries(keys.map(k => [k.n, k.u]));
  // axial bones (dorsal bias so bending stretches the belly, not the back)
  const at = (u, bias = 0.25) => { const f = g.frame(u); return f.c.addScaledVector(f.up, bias * ht(u)); };
  const U = L.uOf;
  rig.add('Root', null, [0, 0, 0]);
  rig.add('Hips', 'Root', at(U.haunch));
  rig.add('Spine1', 'Hips', at(U.loin));
  rig.add('Spine2', 'Spine1', at(U.barrel));
  rig.add('Chest', 'Spine2', at(U.chest));
  rig.add('Neck1', 'Chest', at(U.neckRoot, 0.1));
  rig.add('Neck2', 'Neck1', at(lerp(U.neck1, U.neck2, 0.5), 0));
  rig.add('Head', 'Neck2', L.headJ);
  L.axial = rig.spec(['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head'], [0, U.loin, U.barrel, U.chest, U.neckRoot + 0.02, lerp(U.neck1, U.neck2, 0.5), uTop - 0.01], 0.32);
  L.torsoHt = ht; L.torsoW = pW; L.torsoHb = pHB;
  return g;
}

/**
 * The rump, behind the torso's last station. The croup rounds over to the root of the tail, and below the tail the rear
 * carries the two buttocks: they reach back to the point of buttock (the table's zB) a little below the middle of the
 * section, with the groove between them running down from the tail, and turn under into the thighs, whose tops the body
 * covers (blendLimbRoots). Where the thighs reach back behind the last station (a horse's), the lower half of the last
 * stretch of the body is drawn back over them, so the hamstrings run on from the buttocks without a step. The rings are
 * drawn in toward the tail root as a rounded cap's are toward its tip (scale cos φ), each standing back sin φ × (the tail
 * root's depth + the buttocks' bulge where the ring passes), so the rear leaves the flanks square to them, without a
 * crease. A table or a species may shape it with `rumpForm`: `round` (the least depth, × the section's mean half-depth:
 * a round rump stands further back than the point of buttock), `tail` (the tail root's height, × the section's height
 * above its middle), `root` (its depth, × the rump's), `seat` (the buttocks' height, × the section's depth below its
 * middle), `spread` (their distance apart, × the half-width) and `groove` (how much shallower the groove is, 0..1).
 * Replaces the loft's rounded cap; returns the tail root.
 */
function rumpRings(g, S, L, uH) {
  const m0 = g.main[0], R = g.R, n = m0 + 1;
  const bk = g.T[0].clone().negate(), up = g.Ups[0], sd = g.Sides[0];
  const ctrOf = (row) => row.reduce((s, p) => s.add(p), V3()).divideScalar(R);
  let C = ctrOf(g.rows[m0]);
  let ht = 0, hb = 0, w = 0;
  for (const p of g.rows[m0]) { const v = p.clone().sub(C), y = v.dot(up); ht = Math.max(ht, y); hb = Math.max(hb, -y); w = Math.max(w, Math.abs(v.dot(sd))); }
  // how far the back of the thigh stands behind the last station where the body's underside meets it
  const st = legStations(S, L, { ref: L.ref.hind, joints: refLimbJoints(S, L, false, 1).joints, side: 1, front: false });
  const yBot = C.y - hb;
  let zb = null;
  for (let i = 0; i < st.length - 1 && zb === null; i++) { const a = st[i], b = st[i + 1]; if (yBot <= a.c.y && yBot >= b.c.y) zb = lerp(a.c.z - a.b, b.c.z - b.b, (a.c.y - yBot) / Math.max(1e-9, a.c.y - b.c.y)); }
  const back = zb === null ? 0 : Math.max(0, (C.z - zb) * bk.dot(V3(0, 0, -1)));
  if (back > 0) for (let k = m0; k <= g.main[1] && g.us[k] < uH; k++) {
    const row = g.rows[k], c = ctrOf(row), f = back * (1 - sstep(0, uH, g.us[k])) ** 2;
    for (const p of row) p.addScaledVector(bk, f * sstep(-0.15 * hb, hb, c.y - p.y));
  }
  C = ctrOf(g.rows[m0]);
  const xy = g.rows[m0].map(p => { const v = p.clone().sub(C); return [v.dot(sd), v.dot(up), v.dot(bk)]; });
  const P = { ...L.ref.rumpForm, ...S.rumpForm }, T = S.tail, mid = (ht + hb) / 2;
  const yA = (P.tail ?? (T && T.match ? 0.05 : 0.6)) * ht;
  const dB = Math.max((P.round ?? 0.3) * mid, C.z - L.zB), dA = (P.root ?? 0.5) * dB;
  const xH = (P.spread ?? 0.5) * w, sx = 0.36 * w, yH = -(P.seat ?? 0.2) * hb, sy = 0.62 * mid, gr = P.groove ?? 0.6;
  const lobe = (X, Y) => {
    const gv = 1 - gr * Math.exp(-((X / (0.3 * w)) ** 2)) * sstep(yA, yA - 0.6 * mid, Y);
    return Math.exp(-(((Math.abs(X) - xH) / sx) ** 2) - ((Y - yH) / sy) ** 2) * gv;
  };
  const ring = (i, amp) => {
    const phi = (i / n) * Math.PI / 2, c = Math.cos(phi), s = Math.sin(phi);
    return xy.map(([x, y, z]) => { const X = x * c, Y = yA + (y - yA) * c; return [X, Y, z * c + s * (dA + amp * lobe(X, Y))]; });
  };
  // the buttocks' bulge that brings the deepest point of the rear to the point of buttock
  let lo = 0, hi = 3 * dB;
  for (let it = 0; it < 24; it++) {
    const amp = (lo + hi) / 2;
    let dm = 0; for (let i = 1; i < n; i++) for (const q of ring(i, amp)) dm = Math.max(dm, q[2]);
    if (dm > dB) hi = amp; else lo = amp;
  }
  for (let i = 1; i < n; i++) g.rows[m0 - i] = ring(i, lo).map(([X, Y, d]) => C.clone().addScaledVector(sd, X).addScaledVector(up, Y).addScaledVector(bk, d));
  g.tip0 = C.clone().addScaledVector(up, yA).addScaledVector(bk, dA);
  // (for the coat: a point of the rump by its height and side across the section, so the belly's colour stays on the
  // underside and a dorsal stripe on the croup)
  L.rumpAt = (Q) => { const v = Q.clone().sub(C), y = v.dot(up); return [clamp(y / (y >= 0 ? ht : hb), -1, 1), clamp(v.dot(sd) / w, -1, 1)]; };
  return g.tip0.clone();
}

/** Skin weights for torso vertices: axial chain blended with nearby limb roots so haunches follow thighs. */
function tetraTorsoSkin(B, L) {
  const rig = B.rig;
  return (u, a, P) => {
    let W = rig.chain(L.axial, u);
    for (const lm of L.limbs) {
      if (P.x * lm.side < 0) continue;
      const a0 = lm.joints[lm.inf[0]].p, a1 = lm.joints[lm.inf[1]].p;
      const d = V3().subVectors(a1, a0), t = clamp(V3().subVectors(P, a0).dot(d) / Math.max(1e-9, d.lengthSq()), 0, 1);
      const dist = P.distanceTo(a0.clone().addScaledVector(d, t));
      let f = (1 - sstep(lm.reach * 0.55, lm.reach * 1.25, dist)) * lm.pull * (1 - 0.6 * Math.max(0, Math.sin(a)));
      // The body wraps the upper thigh: below the hip joint it moves with the femur (fully by the stifle), so the
      // thigh inside never shows through as the leg swings.
      if (lm.pull > 0.5 && dist < lm.reach * 1.25) f = Math.max(f, (lm.front ? 0.8 : 0.9) * sstep(a0.y, lerp(a0.y, a1.y, 0.75), P.y) * (1 - sstep(lm.reach * 0.7, lm.reach * 1.25, dist)));
      if (f > 0.01) W = mixW(W, rig.W(lm.bones[lm.inf[2]]), f);
    }
    return W;
  };
}

/**
 * The head's measured outline (see MEASURED HEADS) as functions of the station s along its axis, in model units: top
 * (the dorsal outline), mid (the height where the head is widest), lip (the mouth line: the upper lip's edge in front
 * of the mouth corner, the jaw's hidden top behind it) and chin (the underside of the jaw and the throat), all heights
 * across the axis; W the half-width at `mid`, kT and kB the width of the section's top and bottom as fractions of it,
 * nT and nB the exponents of its upper and lower halves. `headW` and `headD` scale the whole head's width and depth,
 * `snoutW` and `snoutD` the muzzle's, coming in from the stop.
 */
function headFace(S, Lh) {
  const T = S.headRef, ws = S.headW ?? 1, ds = S.headD ?? 1, s0 = T.s0;
  const mz = (s) => sstep(s0 - 0.08, Math.min(1, s0 + 0.25), s);
  const kw = (s) => ws * lerp(1, S.snoutW ?? 1, mz(s)), kd = (s) => ds * lerp(1, S.snoutD ?? 1, mz(s));
  const col = (i) => prof(T.st.map(r => [r[0], r[i]]));
  const top = col(1), mid = col(2), chin = col(3), w = col(4), lip = prof(T.lip);
  return {
    s0, sEye: S.eyeS ?? T.eye, sC: S.mouthS ?? T.mouth, jawEnd: S.jawEnd ?? T.jawEnd ?? 0.96, ds,
    top: (s) => top(s) * kd(s) * Lh, mid: (s) => mid(s) * kd(s) * Lh, lip: (s) => lip(s) * kd(s) * Lh, chin: (s) => chin(s) * kd(s) * Lh,
    W: (s) => w(s) * kw(s) * Lh, kT: col(5), kB: col(6), nT: prof(T.n.map(r => [r[0], r[1]])), nB: prof(T.n.map(r => [r[0], r[2]])),
  };
}

/**
 * The face's relief: a fraction of the section's radius to add at station s and angle a of the head loft (its `bump`),
 * laid out round the eye (`hit`: where the left eye meets the plain skull) and mirrored to the right. `face` gives each
 * feature's height, × Q (the eye's radius, or 4.5% of the head's length for a small eye; at most 5% of it, so a big-eyed
 * cat's or mouse's face keeps soft relief): `brow` the arch of the orbit's
 * rim over the eye and `rim` its lower rim, `temple` the hollow behind the orbit (where the jaw muscle runs up to the
 * crown), `cheek` the cheekbone below and behind the eye (the zygomatic arch), carried forward `crest` head lengths in
 * front of the eye (a horse's facial crest), and `pit` the hollow in front of the eye (the preorbital gland of deer and
 * antelopes). Each is at least 3.5% of the head's length across, so the loft's stations can carry it; none of it rises over
 * the eye itself.
 */
function faceRelief(S, L, hit, eyeR) {
  const P = S.face || {}, Lh = L.Lh;
  if (!['brow', 'rim', 'temple', 'cheek', 'pit'].some(k => P[k])) return null;
  const Q = Math.max(eyeR, 0.045 * Lh), w = Math.max(0.5 * Q, 0.035 * Lh), crest = (P.crest ?? 0) * Lh, h = Math.min(Q, 0.05 * Lh);
  const sE = hit.s, phE = Math.atan2(Math.sin(hit.a), Math.abs(Math.cos(hit.a)));
  return (s, a, x, y) => {
    const r = Math.hypot(x, y);
    if (r < 1e-9) return 0;
    // (fore and aft of the eye, + toward the nose, and round the section, + up, both as distances over the skull)
    const ds = (s - sE) * Lh, dv = (Math.atan2(Math.sin(a), Math.abs(Math.cos(a))) - phE) * r;
    const rho = Math.hypot(ds, dv), up = dv / Math.max(rho, 1e-9), ring = Math.exp(-(((rho - 1.4 * Q) / w) ** 2));
    let d = 0;
    if (P.brow) d += P.brow * h * ring * sstep(-0.3, 0.35, up);
    if (P.rim) d += P.rim * h * ring * sstep(-0.2, -0.6, up);
    if (P.temple) d -= P.temple * h * Math.exp(-(((ds + 2.1 * Q) / (1.3 * Q)) ** 2) - (((dv - 0.5 * Q) / (1.1 * Q)) ** 2));
    if (P.cheek) {
      const along = sstep(-3.4 * Q, -1.8 * Q, ds) * (1 - sstep(Math.max(0.6 * Q, crest), Math.max(1.4 * Q, crest + Q), ds));
      d += P.cheek * h * along * Math.exp(-(((dv + 1.35 * Q + 0.12 * Math.min(0, ds)) / w) ** 2));
    }
    if (P.pit) d -= P.pit * h * Math.exp(-(((ds - 1.9 * Q) / (0.6 * Q)) ** 2) - (((dv + 0.25 * Q) / (0.55 * Q)) ** 2));
    // (none of it over the eye itself, which the lids frame)
    return d * sstep(0.95 * eyeR, 1.45 * eyeR, rho) / r;
  };
}

/**
 * Eyelids: a fold of skin round the eye, from under the skin of the face over the eyeball to the lids' margins, which
 * open an almond-shaped eye (`lidOpen`, its height × the eye's; the upper lid lower and fuller than the lower one, the
 * outer corner tilted up `canthalTilt` degrees on cats). The fold takes the face's coat and its margins are dark
 * (`lid`); `lidThk` is its thickness at the margin, × the eye's radius.
 */
function eyeLids(B, S, L, e, R, W) {
  const { c, dir: n, hit } = e, sq = S.eyeSquash || 1, N = B.det >= 0.9 ? 24 : 14;
  const up = L.hu.clone().addScaledVector(n, -L.hu.dot(n)).normalize(), fw = L.hd.clone().addScaledVector(n, -L.hd.dot(n)).addScaledVector(up, -L.hd.dot(up)).normalize();
  const open = (S.lidOpen ?? 0.74) * sq, A = 0.88 * R, T0 = (S.lidThk ?? 0.14) * R;
  const tilt = (S.canthalTilt ?? (S.pupil === 'slit' ? 10 : 0)) * DEG, ct = Math.cos(tilt), st = Math.sin(tilt);
  // (the eyeball's depth along its axis at an offset across it; the skin's, on the plane of the skull where the eye
  // meets it)
  const ball = (x, y) => R * Math.sqrt(Math.max(0, 1 - (x / R) ** 2 - (y / (R * sq)) ** 2));
  const hn = hit.n, nd = Math.max(0.3, n.dot(hn)), base = hit.p.clone().sub(c);
  const skin = (x, y) => (base.dot(hn) - x * fw.dot(hn) - y * up.dot(hn)) / nd;
  const at = (x, y, z) => c.clone().addScaledVector(fw, x).addScaledVector(up, y).addScaledVector(n, z);
  // rows from the skin to the margin and under it onto the eyeball: [share of the way out from the margin, height over
  // the eyeball × the lid's thickness]
  const steps = [[1, null], [0.45, 0.85], [0.08, 1], [0, 0.8], [-0.03, 0.15], [-0.05, -0.6]];
  const rows = steps.map(() => []);
  for (let j = 0; j < N; j++) {
    const t = (j / N) * TAU, sn = Math.sin(t);
    const x0 = Math.cos(t) * A, y0 = sn * R * open * (sn > 0 ? 0.92 : 1.05) * Math.pow(Math.abs(sn), 0.15) * Math.sign(sn);
    // (x0 < 0 is the outer corner, behind the eye)
    const xm = x0 * ct + y0 * st, ym = y0 * ct - x0 * st, rm = Math.hypot(xm, ym) || 1e-9, ux = xm / rm, uy = ym / rm;
    const T = T0 * (ym > 0 ? 1.35 : 0.85), rs = Math.max(rm * 1.25, 0.95 * R);
    steps.forEach(([k, h], i) => {
      const rr = rm + k * (rs - rm), x = ux * rr, y = uy * rr;
      rows[i].push(h === null ? at(x, y, skin(x, y) - 0.15 * R) : at(x, y, Math.max(ball(x, y) + h * T, i === 1 ? skin(x, y) + 0.3 * T : -Infinity)));
    });
  }
  const g = { rows, us: steps.map((_, i) => i / (steps.length - 1)), R: N, closed: false, tip0: null, tip1: null, main: [0, rows.length - 1] };
  emit(B.part('eyelids', { group: 'head' }), g, (u, aa, P) => u > 0.45 ? 'lid' : B.paint({ part: 'head', u: hit.s, a: hit.a, P, s0: L.headS.s0 }), W);
}

/**
 * A rhinarium, the bare pad on the end of the muzzle: a cushion facing forward and a little down, rounded at its edges,
 * cleft below by the philtrum, with comma-shaped nostrils running out and back across its lower sides. A cat's
 * (`feline`) narrows to an inverted triangle; a dog's or a bear's is broad, its top flat. `padW`, `padH` and `padD` scale
 * its width, height and depth; `padUp` is its centre above the end of the muzzle (`A`), × the muzzle's half-height `mt`.
 */
function rhinarium(B, S, L, A, mw, mt, W) {
  const hu = L.hu, feline = S.nose === 'feline';
  const w = mw * (feline ? 0.36 : 0.7) * (S.padW ?? 1), h = mt * (feline ? 0.34 : 0.5) * (S.padH ?? 1), d = mt * 0.32 * (S.padD ?? 1);
  const f = L.hd.clone().addScaledVector(hu, -0.15).normalize(), up = hu.clone().addScaledVector(f, -hu.dot(f)).normalize();
  const sd = new THREE.Vector3().crossVectors(up, f).normalize();
  const c = A.clone().addScaledVector(hu, mt * (S.padUp ?? (feline ? 0.3 : 0.2))).addScaledVector(f, -0.15 * d);
  // the outline narrows toward the bottom, to a point on a cat's, a little on a dog's; the philtrum notches it
  const narrow = feline ? 0.28 : 0.7;
  const sect = (u, a, x, y, ht, hb) => [x * lerp(narrow, 1, sstep(-1, 0.7, y / Math.max(1e-9, y >= 0 ? ht : hb))), y];
  const bump = (u, a) => -0.2 * Math.exp(-(((a - 1.5 * Math.PI) / 0.2) ** 2)) * sstep(0.3, 0.9, u);
  const g = loft({ pts: [c.clone().addScaledVector(f, -d), c.clone().addScaledVector(f, 0.3 * d)], seg: 4, rad: 2 * Math.round(8 * B.det + 4), w, ht: h, hb: h, nt: 2.8, nb: 2.2, up, sect, bump,
    cap0: 'flat', cap1: { type: 'round', len: 0.4, n: 3 }, bend: 0 });
  // (the nostrils: a round opening beside the cleft and a slit curving down and out round the side, thinning as it goes)
  const nostril = (P) => {
    const v = P.clone().sub(c), x = Math.abs(v.dot(sd)) / w, y = v.dot(up) / h;
    if (v.dot(f) < 0) return false;
    const x0 = feline ? 0.3 : 0.3, y0 = feline ? -0.32 : -0.1, r0 = feline ? 0.13 : 0.17;
    if (Math.hypot((x - x0) / 0.9, y - y0) < r0) return true;
    const t = (x - x0) / (feline ? 0.32 : 0.52);
    return t > 0 && t < 1 && Math.abs(y - (y0 + (feline ? 0.3 : -0.36) * t ** 1.3)) < r0 * 0.75 * (1 - t) + 0.02;
  };
  emit(B.part('nose', { group: 'head', coatK: 0.35 }), g, (u, a, P) => nostril(P) ? 'pupil' : 'nose', W);
}

/**
 * Lengthens (k > 1) or shortens the muzzle of a head loft: every row in front of the stop s0 moves along the axis by
 * (s − s0)(k − 1) head lengths (muzzleLen), so the braincase keeps its size and the loft keeps its stations (ears,
 * horns, eyes and the painter still find their places by s). `sOf(i)` is the station of row i.
 */
function stretchMuzzle(g, sOf, s0, k, axis, Lh) {
  if (Math.abs(k - 1) < 1e-6) return;
  const d = (s) => Math.max(0, s - s0) * (k - 1) * Lh;
  g.rows.forEach((row, i) => { const m = d(sOf(i)); if (m) for (const P of row) P.addScaledVector(axis, m); });
  g.C.forEach((c, i) => c.addScaledVector(axis, d(sOf(g.main[0] + i))));
  if (g.tip1) g.tip1.addScaledVector(axis, d(sOf(g.rows.length - 1)));
}

/** Head: the skull lofted through its measured outline (see MEASURED HEADS), a hinged jaw (a real mouth opening),
 *  eyes and lids, nose, teeth and ears. */
function tetraHead(B, S, L) {
  const det = B.det, rig = B.rig, Lh = L.Lh, hd = L.hd, hu = L.hu, O = L.headO, F = L.face, Hr = S.headRef;
  const { s0, sEye, sC, W, top, mid, lip, chin, kT, kB, nT, nB } = F;
  const sn = 1 - s0, kM = S.muzzleK ?? 1;
  // the section's halves about the level where the head is widest: up to the top of the head; down to the mouth line in
  // front of the mouth corner and, behind it, where the cheek and its masseter cover the jaw, to the jaw's underside
  const HT = (s) => Math.max(1e-4 * Lh, top(s) - mid(s)), HBl = (s) => Math.max(1e-4 * Lh, mid(s) - lip(s));
  const jDrop = (s) => Math.max(0.004 * Lh, lip(s) - chin(s));
  // the muzzle's half-width and half-height (the upper lips), near its end: sizes for the nose, pads and nostrils
  const mw = W(0.93), mt = Math.max(0.01 * Lh, (top(0.93) - lip(0.93)) / 2);
  const sJ0 = Math.max(0.04, Hr.tmj[0] - 0.1), sJ1 = F.jawEnd;
  const cover = (s) => 1 - sstep(sC - 0.05, sC + 0.03, s);
  // A camel's long upper lip overhangs the lower: the muzzle's underside drops in front of the jaw's tip (`lipOver`,
  // × muzzle height), and a cleft (`cleft`) splits it down the middle; the jaw keeps the plain lip line.
  const lipOver = (s) => (S.lipOver || 0) * mt * sstep(sJ1 - 0.1, Math.min(0.99, sJ1 + 0.06), s);
  const HB = (s) => HBl(s) + lipOver(s) + cover(s) * (jDrop(s) + 0.012 * Lh);
  const cleftBump = S.cleft ? (s, a) => -S.cleft * sstep(0.86, 1, s) * Math.exp(-((Math.cos(a) / 0.16) ** 2)) * sstep(0.2, 0.7, -Math.sin(a)) : null;
  const kOf = (s, up, yn) => lerp(1, up ? kT(s) : kB(s), sstep(0, 1, yn));
  const headSect = (s, a, x, y, h1, h2) => { const up = y >= 0; return [x * kOf(s, up, Math.min(1, Math.abs(y) / Math.max(1e-9, up ? h1 : h2))), y]; };
  const tip = O.clone().addScaledVector(hd, Lh);
  // (stations crowd round the eyes and toward the nose, where the face carries its detail)
  const dens = (s) => 1 + 1.1 * Math.exp(-(((s - sEye) / 0.12) ** 2)) + 1.3 * sstep(0.78, 1, s), cdf = [0];
  for (let i = 1; i <= 200; i++) cdf.push(cdf[i - 1] + dens((i - 0.5) / 200));
  const dist = (t) => { const v = t * cdf[200]; let i = 0; while (i < 199 && cdf[i + 1] < v) i++; return (i + (v - cdf[i]) / ((cdf[i + 1] - cdf[i]) || 1)) / 200; };
  const skull = (bump) => {
    const gg = loft({ pts: [O, tip], seg: Math.round(30 * det), rad: 2 * Math.round(11 * det + 3), dist, w: W, ht: HT, hb: HB, oy: mid, nt: nT, nb: nB, up: hu, bump, sect: headSect,
      cap0: { type: 'round', len: Hr.back ?? 0.6, n: 3 }, cap1: S.nose === 'disc' ? { type: 'flat' } : { type: 'round', len: S.noseCap ?? Hr.noseCap ?? 0.5, n: 3 }, bend: 0, antifold: false });
    stretchMuzzle(gg, (i) => gg.us[i], s0, kM, hd, Lh);
    return gg;
  };
  // the plain skull first, to find where the eyes meet it; the face's relief is then laid out round them (faceRelief)
  const g0 = skull(cleftBump);
  const tipS = tip.clone().addScaledVector(hd, sn * (kM - 1) * Lh);
  const headW = rig.W('Head');
  const paint = B.paint;
  const palate = (s, a) => s > s0 - 0.08 && s < 0.97 && Math.abs(a - 1.5 * Math.PI) < 0.55;
  // eyes: ray-cast a yaw/elevation direction from inside the head (half way between the top and the mouth line at the
  // eye's station) onto the lofted surface
  const eyeR = S.eye * Lh, yaw = (S.eyeYaw ?? 55) * DEG, el = (S.eyeEl ?? 18) * DEG;
  const eFr = g0.frame(sEye), eC = eFr.c.clone().addScaledVector(hu, (top(sEye) + lip(sEye)) / 2);
  // `eyeReach` limits how far in front of the eye station the eye may land, so a short-faced cat's eyes stay at the
  // stop; `eyeFwd` is how far the gaze turns from the surface toward `eyeAim` (degrees from straight ahead, `eyeYaw` if
  // not given; less for animals that look forward).
  const look = (yw, side) => hd.clone().multiplyScalar(Math.cos(yw) * Math.cos(el)).add(V3(side * Math.sin(yw) * Math.cos(el), 0, 0)).addScaledVector(hu, Math.sin(el)).normalize();
  const eyesOn = (gg) => [1, -1].map((side) => {
    const dir = look(yaw, side), aim = look((S.eyeAim ?? S.eyeYaw ?? 55) * DEG, side);
    const hit = surfaceToward(gg, eC, dir, Math.max(0.05, sEye - 0.3), Math.min(0.97, sEye + (S.eyeReach ?? 0.25)));
    return { c: hit.p.clone().addScaledVector(hit.n, -eyeR * (S.eyeInset ?? 0.58)), dir: hit.n.clone().lerp(aim, S.eyeFwd ?? 0.5).normalize(), side, hit };
  });
  L.eyes = eyesOn(g0);
  const relief = faceRelief(S, L, L.eyes[0].hit, eyeR);
  const g = relief ? skull((s, a, x, y) => (cleftBump ? cleftBump(s, a) : 0) + relief(s, a, x, y)) : g0;
  // (then set into the finished face: where the loft's vertices lie further apart than the eye is wide, the relief
  // round it spans the eye's place too)
  if (relief) L.eyes = eyesOn(g);
  // A cheetah's tear line (`tearMark`, its half-width × the head's length): a dark band from the front corner of each eye
  // down the side of the muzzle to the corner of the mouth, painted by distance from that line across the side of the
  // face (`n`, square to it), so it follows the curve of the muzzle; the left one, which the painter mirrors
  if (S.tearMark) {
    const e = L.eyes[0], fw = hd.clone().addScaledVector(e.dir, -hd.dot(e.dir)).normalize();
    const from = e.c.clone().addScaledVector(e.dir, 0.6 * eyeR).addScaledVector(fw, 0.75 * eyeR).addScaledVector(hu, -0.35 * eyeR);
    const yLip = O.clone().addScaledVector(hu, lip(sC)).dot(hu);
    let to = null;
    for (let i = 0; i <= 24; i++) { const q = g.at(sC, -0.5 * Math.PI * i / 24); if (!to || Math.abs(q.p.dot(hu) - yLip) < Math.abs(to.p.dot(hu) - yLip)) to = q; }
    const n = e.hit.n.clone().add(to.n), mirror = (v) => V3(Math.abs(v.x), v.y, v.z);
    L.tear = { from: mirror(from), to: mirror(to.p), n: mirror(n).normalize(), w: (S.tearMark === true ? 0.028 : S.tearMark) * Lh, depth: 0.1 * Lh };
  }
  L.head = g; L.headS = { s0, sEye, sC }; L.snoutTip = tipS;
  // A bovine's muzzle is bare from between its nostrils down to the lip (the planum, painted as the nose): `planum` is
  // how far it runs back past them and up over them, × the nostril's size.
  let planum = null;
  if (S.planum && S.nose === 'muzzle') {
    const A = g.tip1 || tipS, r = (S.nostril ?? 0.36) * Math.min(mw, mt), N = g.at(S.nostrilS ?? 0.975, S.nostrilA ?? 0.32).p.sub(A);
    const back = N.dot(hd) - S.planum * r, over = N.dot(hu) + 1.2 * S.planum * r;
    planum = (P) => { const v = P.clone().sub(A); return v.dot(hd) > back && v.dot(hu) < over; };
  }
  // (the face is painted on texels half the body's size, so its spots, stripes and masks stay sharp)
  emit(B.part('head', { group: 'head', coatK: 0.5 }), g, (s, a, P) => palate(s, a) ? 'mouth' : (S.nose === 'disc' && s >= 0.999) || (planum && planum(P)) ? 'nose' : paint({ part: 'head', u: s, a, P, s0 }), headW);
  // ── jaw: hinged at the temporomandibular joint, its top hidden inside the skull until it opens
  // Its widest part lies at the edge of the upper lips (`lipDepth` above the mouth line, × the section's lower half),
  // as wide as the muzzle there less the lip's thickness (`lipInset`), so the sides of the face run on down the lower jaw
  // to the chin; behind the mouth corner it is fitted inside the cheek. `chinN` rounds the lower jaw's underside (2: a
  // narrow U).
  const eps = S.lipDepth ?? 0.25, lipIn = S.lipInset ?? 0.06, jnB = S.chinN ?? 2.2;
  // the skull's half-width at height y below its section centre (as lofted: superellipse, then the section factors)
  const skullX = (s, y) => {
    const h = HB(s), n = nB(s), t = clamp(Math.abs(y) / Math.max(1e-9, h), 0, 1);
    return W(s) * Math.pow(Math.max(0, 1 - Math.pow(t, n)), 1 / n) * kOf(s, false, t);
  };
  const jc = (s) => -(1 - eps) * HBl(s);
  const jhT = (s) => 0.55 * (1 - eps) * HBl(s), jhB = (s) => eps * HBl(s) + jDrop(s);
  const jawSh = (t) => Math.pow(Math.max(0, 1 - Math.pow(t, jnB)), 1 / jnB);
  // behind the corner: the widest jaw that stays inside the cheek at every height of its lower half (with a margin)
  const jwIn = (s) => { let m = Infinity; for (let i = 0; i < 10; i++) { const t = i / 10; m = Math.min(m, skullX(s, jc(s) - t * jhB(s)) / Math.max(1e-6, jawSh(t))); } return 0.9 * m; };
  const jwOut = (s) => skullX(s, jc(s)) * (1 - lipIn);
  const jw = (s) => Math.max(1e-4, lerp(Math.min(jwIn(s), jwOut(s)), jwOut(s), sstep(sC - 0.06, sC + 0.02, s))) * (S.jawW || 1);
  const jpts = [];
  for (let i = 0; i <= 8; i++) { const s = lerp(sJ0, sJ1, i / 8); jpts.push(O.clone().addScaledVector(hd, s * Lh).addScaledVector(hu, mid(s) + jc(s))); }
  const jcurve = makePath(jpts);
  const sOf = (u) => lerp(sJ0, sJ1, u);
  const jg = loft({ curve: jcurve, seg: Math.round(12 * det), rad: 2 * Math.round(6 * det + 2), w: (u) => jw(sOf(u)), ht: (u) => jhT(sOf(u)), hb: (u) => jhB(sOf(u)),
    nt: 2, nb: jnB, up: hu, cap0: { type: 'round', len: 0.7, n: 2 }, cap1: { type: 'round', len: 0.5, n: 2 }, bend: 0.5 });
  stretchMuzzle(jg, (i) => sOf(jg.us[i]), s0, kM, hd, Lh);
  const tmj = O.clone().addScaledVector(hd, Hr.tmj[0] * Lh).addScaledVector(hu, Hr.tmj[1] * Lh * F.ds);
  rig.add('Jaw', 'Head', tmj, jg.tip1 || tipS);
  L.jaw = jg;
  // (the lining only inside the mouth, from just in front of the mouth corner: the front of the jaw is the lower lip,
  // coat-coloured; `lipZone` paints the lips' edge, a thin dark line where the lower lip meets the upper)
  emit(B.part('jaw', { group: 'head', coatK: 0.5 }), jg, (u, a, P) => {
    if (Math.abs(a - Math.PI / 2) < 0.5 && sOf(u) > sC + 0.02 && u < 0.88) return 'mouth';
    if (S.lipZone && Math.abs(Math.sin(a)) < 0.16 && sOf(u) > sC - 0.03) return S.lipZone;
    return paint({ part: 'jaw', u: sOf(u), a, P, s0 });
  }, rig.W('Jaw'));
  // ── whisker pads (mystacial pads): a cat's or a rodent's upper lip swells into a round pad either side of the cleft
  // under the nose, from below the nose down to the mouth line, so the end of the muzzle is broad and full; coloured as
  // the side of the muzzle below its middle (pale on a cat with pale cheeks)
  if (S.whiskerPads) {
    const sWp = s0 + 0.55 * sn, wpL = sn * Lh * 0.28 * kM;
    for (const side of [1, -1]) {
      const cWp = tipS.clone().addScaledVector(hd, -wpL * 0.75).addScaledVector(hu, mid(sWp) - 0.55 * mt).add(V3(side * mw * 0.42, 0, 0));
      const wpg = ellipsoid(cWp, mw * 0.46, mt * 0.5, wpL * 0.9, hd.clone().add(V3(side * 0.18, 0, 0)).normalize(), hu, 6, 10);
      emit(B.part('head', { group: 'head' }), wpg, (u, a, P) => paint({ part: 'head', u: sWp, a: side > 0 ? -0.3 : Math.PI + 0.3, P, s0 }), headW);
    }
  }
  // ── eyes: an iris round the pupil (horizontal bars on hoofed animals, slits on cats and foxes) and the dark corners of
  // the eye outside it, set between lids (eyeLids)
  for (const e of L.eyes) {
    const { c, dir } = e, sq = S.eyeSquash || 1, pupil = S.pupil || 'round';
    const eg = ellipsoid(c, eyeR, eyeR * sq, eyeR, dir, hu, Math.round(8 * det + 2), 2 * Math.round(6 * det + 2));
    const ax = basisFrom(dir, hu), iris = (S.irisR ?? 0.74) * eyeR, pr = (S.pupilR ?? 0.3) * eyeR;
    emit(B.part('eyes', { group: 'head', coatK: 0.2 }), eg, (u, a, P) => {
      const v = P.clone().sub(c), x = v.dot(ax.s), y = v.dot(ax.u) / sq, z = v.dot(dir);
      if (S.turret && z < 0.55 * eyeR) return paint({ part: 'lid', u, a, P });
      if (z < 0 || Math.hypot(x, y) > iris) return 'lid';
      if (pupil === 'slit') return Math.abs(x) < (S.slitW ?? 0.22) * pr && Math.abs(y) < 0.78 * iris ? 'pupil' : 'eye';
      if (pupil === 'bar') return (x / (1.55 * pr)) ** 2 + (y / (0.55 * pr)) ** 2 < 1 ? 'pupil' : 'eye';
      return Math.hypot(x, y) < pr ? 'pupil' : 'eye';
    }, headW);
    if (S.lids !== false) eyeLids(B, S, L, e, eyeR, headW);
  }
  // ── nose: a bare pad (rhinarium) on carnivores and rodents, nostrils in the muzzle of hoofed animals, a pig's disc
  if (S.nose === 'feline' || S.nose === 'pad') {
    rhinarium(B, S, L, g.tip1 || tipS, mw, mt, headW);
  } else if (S.nose === 'muzzle' || S.nose === 'disc') {
    // Nostrils: ovals sunk into the end of the muzzle (`nostril`, their height × the muzzle's half-size, or the disc's),
    // their tops leaning out 22°, each with the fold of its wing (`alae`, its thickness × the nostril's height) curving
    // round its top and outer side; a pig's open in the flat face of its disc, either side of its middle and a little
    // below it, their tops leaning in 15°; a camel's are closable slits (`nostrilSlit`, slanting down and out).
    const disc = S.nose === 'disc', nA = S.nostrilA ?? 0.32, dC = disc ? g.tip1 : null;
    const dW = disc ? g.at(1, 0).p.distanceTo(dC) : 0, dH = disc ? g.at(1, Math.PI / 2).p.distanceTo(g.at(1, 1.5 * Math.PI).p) / 2 : 0;
    for (const side of [1, -1]) {
      const { p, n } = disc ? { p: dC.clone().add(V3(side * 0.42 * dW, 0, 0)).addScaledVector(hu, -0.12 * dH), n: hd.clone() } : g.at(S.nostrilS ?? 0.975, side > 0 ? nA : Math.PI - nA);
      const r = (S.nostril ?? (disc ? 0.5 : 0.36)) * (disc ? Math.min(dW, dH) : Math.min(mw, mt)), vu = hu.clone().addScaledVector(n, -hu.dot(n)).normalize();
      if (S.nostrilSlit) { emit(B.part('nose', { group: 'head' }), ellipsoid(p.clone().addScaledVector(n, -r * 0.3), r * 0.2, r * 1.25, r * 0.4, n, vu.clone().applyAxisAngle(n, side * S.nostrilSlit * DEG), 4, 8), 'nose', headW); continue; }
      const ax = vu.clone().applyAxisAngle(n, -side * (disc ? -15 : 22) * DEG), out = new THREE.Vector3().crossVectors(ax, n).multiplyScalar(-side);
      // (its opening dark inside a rim of the nose's skin; the oval stands 0.13 r proud, its rim at 0.65 of its radii,
      // a pig's wide open at 0.9)
      const nc = p.clone().addScaledVector(n, -r * 0.42);
      emit(B.part('nose', { group: 'head', coatK: 0.35 }), ellipsoid(nc, r * 0.6, r * 1.05, r * 0.55, n, ax, 4, 8), (u, a, P) => {
        const v = P.clone().sub(nc);
        return (v.dot(out) / (0.6 * r)) ** 2 + (v.dot(ax) / (1.05 * r)) ** 2 < (disc ? 0.55 : 0.26) ? 'pupil' : 'nose';
      }, headW);
      const al = disc ? 0 : (S.alae ?? 0.2) * r;
      if (al > 0) {
        const arc = [];
        for (let i = 0; i <= 6; i++) { const t = lerp(-0.35, 1.45, i / 6) * Math.PI / 2; arc.push(p.clone().addScaledVector(ax, Math.cos(t) * r * 1.05).addScaledVector(out, Math.sin(t) * r * 0.62).addScaledVector(n, -0.25 * al)); }
        emit(B.part('head', { group: 'head' }), tube(arc, (u) => al * (0.35 + 0.65 * Math.sin(Math.PI * u)), 6, 6, { cap0: 'flat', cap1: 'flat' }), (u, a, P) => planum && planum(P) ? 'nose' : paint({ part: 'head', u: 0.97, a: side > 0 ? nA : Math.PI - nA, P, s0 }), headW);
      }
    }
  }
  // ── rodent / lagomorph incisors
  if (S.incisors > 0) for (const side of [1, -1]) {
    const b = g.at(0.985, 1.5 * Math.PI + side * 0.1).p, dn = hu.clone().multiplyScalar(-1).addScaledVector(hd, 0.1).normalize(), Li = S.incisors * Lh;
    // (`incisorW`: the width × length; a beaver's are broad chisels)
    const ig = loft({ pts: [b.clone().addScaledVector(dn, -Li * 0.3), b.clone().addScaledVector(dn, Li)], seg: 2, rad: 6, w: Li * (S.incisorW ?? 0.22), ht: Li * 0.12, hb: Li * 0.12, up: hd, cap0: 'flat', cap1: { type: 'round', len: 0.3, n: 2 }, bend: 0 });
    emit(B.part('teeth', { group: 'head' }), ig, 'teeth', headW);
  }
  // ── teeth (canines / fangs)
  if (S.fang > 0) {
    for (const side of [1, -1]) {
      const up = g.at(s0 + 0.66 * sn, 1.5 * Math.PI + side * 0.42);
      // (rooted inside the upper lip, so with the mouth closed the lips and the lower jaw cover the canines)
      up.p.x *= (1 - lipIn) * 0.8;
      const dn = hu.clone().multiplyScalar(-1).addScaledVector(hd, 0.12).normalize(), Lf = S.fang * Lh;
      const tg = tube([up.p.clone().addScaledVector(dn, -Lf * 0.25), up.p.clone().addScaledVector(dn, Lf * 0.5), up.p.clone().addScaledVector(dn, Lf).addScaledVector(hd, -Lf * 0.12)], (u) => Lf * 0.16 * (1 - u * 0.92), 5, 5, { cap1: 'point', cap0: 'flat' });
      emit(B.part('teeth', { group: 'head' }), tg, 'teeth', headW);
      const lo = jg.at(0.82, Math.PI / 2 + side * 0.5), Lb = Lf * 0.75;
      const lg = tube([lo.p.clone().addScaledVector(hu, -Lb * 0.3), lo.p.clone().addScaledVector(hu, Lb * 0.45), lo.p.clone().addScaledVector(hu, Lb).addScaledVector(hd, Lb * 0.08)], (u) => Lb * 0.16 * (1 - u * 0.92), 5, 5, { cap1: 'point', cap0: 'flat' });
      emit(B.part('teeth', { group: 'head' }), lg, 'teeth', rig.W('Jaw'));
    }
  }
  // A woolly cap over the crown and forehead (`woolCap`, its size; sheep), set into the skull with a curly surface in
  // the fleece colour.
  if (S.woolCap) {
    const sCap = Math.max(0.12, sEye * 0.62), topP = g.at(sCap, Math.PI / 2).p, k = S.woolCap;
    const ry = HT(sCap) * 0.5 * k, c = topP.clone().addScaledVector(hu, -ry * 0.78).addScaledVector(hd, -0.06 * Lh);
    emit(B.part('head', { group: 'head' }), ellipsoid(c, W(sCap) * 0.98 * k, ry, (sEye + 0.04) * Lh * 0.6 * k, hd, hu, Math.round(6 * det + 2), 2 * Math.round(6 * det + 2),
      (u, a) => 0.16 * (fbm(Math.cos(a) * 5 + u * 9, Math.sin(a) * 5, u * 7, 13) - 0.5) * 2 * Math.sin(Math.PI * u)), 'body', headW);
  }
  if (S.ear && S.ear.style !== 'none') tetraEars(B, S, L);
  return g;
}

const EAR_PROFILES = {
  pointed: [[0, 0.82], [0.25, 1], [0.62, 0.6], [1, 0.03]],
  prick: [[0, 0.95], [0.22, 1.0], [0.55, 0.65], [0.82, 0.35], [1, 0.04]],
  feline: [[0, 1.0], [0.18, 0.90], [0.45, 0.66], [0.72, 0.40], [0.92, 0.18], [1, 0.03]],
  round: [[0, 0.72], [0.35, 1], [0.72, 0.86], [0.93, 0.48], [1, 0.06]],
  long: [[0, 0.5], [0.25, 0.92], [0.6, 1], [0.86, 0.68], [1, 0.08]],
  floppy: [[0, 0.55], [0.25, 0.95], [0.55, 1.0], [0.82, 0.78], [1, 0.28]],
  hound: [[0, 0.45], [0.2, 0.88], [0.45, 1.0], [0.75, 0.95], [0.92, 0.68], [1, 0.22]],
  semiPrick: [[0, 0.90], [0.28, 1.0], [0.58, 0.72], [0.82, 0.42], [1, 0.05]],
  button: [[0, 0.78], [0.30, 1.0], [0.65, 0.78], [0.90, 0.42], [1, 0.10]],
  rose: [[0, 0.70], [0.35, 1.0], [0.70, 0.72], [1, 0.12]],
  bat: [[0, 0.88], [0.30, 1.05], [0.60, 0.96], [0.85, 0.74], [1, 0.22]],
  fan: [[0, 0.62], [0.28, 1], [0.72, 0.96], [0.94, 0.5], [1, 0.12]],
  tufted: [[0, 0.82], [0.25, 1], [0.62, 0.58], [1, 0.03]],
};
/**
 * Fan ear: a great fan hung from the side of the head just behind the eye and draped back over the neck and shoulder,
 * outside the body. The outline follows an African elephant's: the top edge level with the crown, the back edge curving
 * down to a lobe at the lower front. Sizes are fractions of the shoulder height: fanH (height), fanW (width), fanTop (how
 * much of it rises above the eye), fanGap (front edge behind the eye), fanClear (gap to the body).
 */
function tetraFanEar(B, S, L, side) {
  const E = S.ear, rig = B.rig, det = B.det, H = L.H;
  const eye = (L.eyes.find(e => e.side === side) || L.eyes[0]).c;
  const hgt = (E.fanH ?? 0.55) * H, wid = (E.fanW ?? 0.36) * H;
  const top = eye.y + (E.fanTop ?? 0.32) * hgt, zF = eye.z - (E.fanGap ?? 0.07) * H;
  let headX = 0;
  for (const row of L.head.rows) for (const q of row) if (Math.abs(q.z - zF) < 0.15 * L.Lh) headX = Math.max(headX, Math.abs(q.x));
  // Outline: how far back the back edge and the front edge lie at each height (fractions of the width). The top-back
  // corner is rounded and the back edge sweeps down and forward to the lobe; the front edge rounds over at the top,
  // bulges forward where the ear joins the temple, falls back below the attachment and curves forward again into the
  // lobe. The top margin is rolled outward and down (a curled rim), the back margin turns out a little, and two soft
  // folds run from the root toward the lower back edge. Every point stays outside the head and body.
  const backP = prof([[0, 0.5], [0.08, 0.82], [0.25, 1], [0.5, 0.97], [0.72, 0.78], [0.88, 0.45], [1, 0.12]]);
  const frontP = prof([[0, 0.16], [0.07, 0.04], [0.2, 0], [0.38, 0.03], [0.58, 0.12], [0.76, 0.17], [0.9, 0.13], [1, 0.06]]);
  const topY = prof([[0, 0], [0.5, 0.02], [0.8, 0.07], [1, 0.16]]);
  const clear = (E.fanClear ?? 0.03) * H;
  const f = (u, v) => {
    const curl = 1 - sstep(0, 0.16, v);
    const y = top - hgt * (v + topY(u) * (1 - v)) + 0.03 * wid * curl * curl * Math.sin(Math.PI * clamp(u * 1.2, 0, 1));
    const z = lerp(zF - wid * frontP(v), zF - wid * backP(v), u);
    const body = sideXAt(L, z, y), base = Math.max(headX * 0.9, body > 0 ? body + clear : 0);
    const belly = 0.06 * wid * Math.sin(Math.PI * u) * (1 - 0.6 * v);
    const rim = 0.11 * wid * curl * curl * sstep(0, 0.12, u) + 0.04 * wid * sstep(0.82, 1, u) * (1 - 0.5 * v);
    const folds = 0.032 * wid * Math.sin(TAU * (1.45 * u + 0.75 * v) - 0.6) * sstep(0.12, 0.45, u) * (1 - 0.35 * v);
    const x = Math.max(base + belly + rim + folds, body > 0 ? body + clear * 0.6 : 0, headX * 0.88);
    return V3(side * x, y, z);
  };
  const bone = side > 0 ? 'EarL' : 'EarR';
  rig.add(bone, 'Head', f(0, 0.04), f(0.15, 1));
  sheet(B.part('ears', { group: 'ears' }), { nu: Math.round(10 * det + 2), nv: Math.round(10 * det + 2), f,
    th: (u, v) => H * lerp(0.016, 0.006, u) * (1 + 0.6 * (1 - sstep(0, 0.12, v))),
    zone: (u, v, face) => face !== 0 && (face === 1) === (side > 0) ? 'skin' : B.paint({ part: 'ear', u: v, a: u * TAU, P: f(u, v) }),
    skin: (u) => u < 0.16 ? rig.W2('Head', bone, u / 0.16) : rig.W(bone) });
}

/**
 * An ear's pinna: its membrane given its thickness as one closed surface, the margins rolled round (the helix) rather than
 * cut square. `f(u, v)` is the membrane's middle (u from the root to the tip, v across it) and `th(u, v)` its thickness;
 * `zone(u, v, face)` paints each face (+1 the side its normal, along u × v, points to, -1 the other) and the rim (0), and
 * `skin(u)` weights it.
 */
function pinna(part, o) {
  const nu = Math.max(2, Math.round(o.nu)), nv = Math.max(2, Math.round(o.nv)), P = [];
  for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) P[i].push(o.f(i / nu, j / nv)); }
  const nrm = (i, j) => {
    const du = P[Math.min(i + 1, nu)][j].clone().sub(P[Math.max(i - 1, 0)][j]), dv = P[i][Math.min(j + 1, nv)].clone().sub(P[i][Math.max(j - 1, 0)]);
    const n = new THREE.Vector3().crossVectors(du, dv);
    return n.lengthSq() < 1e-24 ? V3(0, 1, 0) : n.normalize();
  };
  // each ring runs round the section: the margin at v = 0, the back face to v = 1, round that margin and back along the
  // front face (counter-clockwise about the ear's length, so the faces point outward)
  const rows = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, off = (j, k) => P[i][j].clone().addScaledVector(nrm(i, j), k * o.th(u, j / nv) / 2);
    const rim = (j, jIn) => { const t = o.th(u, j / nv) / 2, e = P[i][j].clone().sub(P[i][jIn]).normalize(), n = nrm(i, j);
      return [P[i][j].clone().addScaledVector(n, 0.6 * t).addScaledVector(e, 0.7 * t), P[i][j].clone().addScaledVector(n, -0.6 * t).addScaledVector(e, 0.7 * t)]; };
    const [r0f, r0b] = rim(0, 1), [r1f, r1b] = rim(nv, nv - 1), ring = [r0f, r0b];
    for (let j = 0; j <= nv; j++) ring.push(off(j, -1));
    ring.push(r1b, r1f);
    for (let j = nv; j >= 0; j--) ring.push(off(j, 1));
    rows.push(ring);
  }
  const R = rows[0].length, mid = (row) => row.reduce((m, q) => m.add(q), V3()).divideScalar(R);
  const g = { rows, us: rows.map((_, i) => i / nu), R, closed: false, tip0: mid(rows[0]), tip1: mid(rows[nu]), main: [0, nu] };
  const zoneAt = (u, a) => {
    const j = (a / TAU) * R;
    if (j >= 2 && j < 3 + nv) return o.zone(u, clamp((j - 2) / nv, 0, 1), -1);
    if (j >= 5 + nv) return o.zone(u, clamp(1 - (j - 5 - nv) / nv, 0, 1), 1);
    return o.zone(u, j < 2 ? 0 : 1, 0);
  };
  emit(part, g, (u, a) => zoneAt(u, a), (u) => o.skin(u));
}

/** Half-width of the head, jaw and neck at a height and a fore-aft position (for things that lie against them). */
function headSideX(L) {
  if (L.headSideX) return L.headSideX;
  const cell = 0.04 * L.Lh, m = new Map();
  const key = (y, z) => `${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (const g of [L.head, L.jaw, L.torso]) if (g) for (const row of g.rows) for (const q of row) { const k = key(q.y, q.z); if (Math.abs(q.x) > (m.get(k) || 0)) m.set(k, Math.abs(q.x)); }
  L.headSideX = (y, z) => {
    const cy = Math.floor(y / cell), cz = Math.floor(z / cell); let best = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) best = Math.max(best, m.get(`${cy + dy},${cz + dz}`) || 0);
    return best;
  };
  return L.headSideX;
}

/** Cupped, thickened ear membranes swept along a (possibly drooping or folded) axis. */
function tetraEars(B, S, L) {
  const E = S.ear, rig = B.rig, det = B.det, g = L.head, hd = L.hd, hu = L.hu;
  const Le = E.len * L.Lh, wMax = E.w * Le, wp = prof(EAR_PROFILES[E.style] || EAR_PROFILES.pointed);
  const isHanging = E.style === 'floppy' || E.style === 'hound' || (E.droop ?? 0) > 0.4 || E.hang !== undefined;
  for (const side of [1, -1]) {
    if (E.style === 'fan') { tetraFanEar(B, S, L, side); continue; }
    // The pinna rises from a narrow stalk buried 0.3 wMax inside the skull and flares to full width just
    // above the surface, so the root never floats off a curving skull (the sweep is lengthened to keep
    // the visible ear length unchanged).
    const inset = wMax * 0.3, LeT = Le + inset * 0.4;
    const rootF = (u) => lerp(0.42, 1, sstep(0, 0.24, u));
    const down = V3(side * 0.02, -0.99, 0.06).normalize();
    const face = hd.clone().applyAxisAngle(V3(0, 1, 0), side * (E.turn ?? 25) * DEG);
    const cup = E.cup ?? 0.35;
    const innerW = E.innerW ?? 0.55, innerLen = E.innerLen ?? 0.82;
    // offset > 0 moves the flap behind its root line (an elephant's ear hangs back from its front edge)
    const off = E.offset ?? 0, thick = E.thick ?? 1;
    // the ear for a root set `aR` radians round the skull from the crown: its root, axis path and flap surface
    const build = (aR, sprAdd = 0) => {
      const { p, n } = g.at(E.s ?? 0.2, Math.PI / 2 - side * aR);
      const base = p.clone().addScaledVector(n, -inset);
      let axis;
      if (isHanging) {
        // root direction: out to the side by `spread`, pitched down by `hang` (12.5° matches a hound's ear set)
        const hang = (E.hang ?? 12.5) * DEG, spr = (E.spread ?? 20) * DEG;
        axis = V3(side * Math.sin(spr) * Math.cos(hang), -Math.sin(hang), Math.cos(spr) * 0.08 * Math.cos(hang)).normalize();
      } else {
        const spr = (E.spread ?? 25) + sprAdd;
        axis = hu.clone().multiplyScalar(Math.cos(spr * DEG)).add(V3(side * Math.sin(spr * DEG), 0, 0)).normalize();
        axis.applyAxisAngle(V3(1, 0, 0), -(E.tilt ?? 15) * DEG);
      }
      const N = 12, cs = [base.clone()], dirs = [];
      for (let i = 0; i < N; i++) {
        const u = i / N;
        let d;
        if (E.style === 'semiPrick') {
          const breakU = E.breakU ?? 0.58;
          const tipDir = hd.clone().multiplyScalar(0.7).addScaledVector(hu, -0.45).add(V3(side * 0.1, 0, 0)).normalize();
          const tBreak = clamp((u - breakU) / (1 - breakU), 0, 1);
          d = axis.clone().lerp(tipDir, Math.pow(tBreak, 1.3)).normalize();
        } else if (E.style === 'button') {
          const foldDir = hd.clone().multiplyScalar(0.85).addScaledVector(hu, -0.5).add(V3(side * 0.08, 0, 0)).normalize();
          const tFold = clamp((u - 0.12) / 0.5, 0, 1);
          d = axis.clone().lerp(foldDir, Math.pow(tFold, 1.4)).normalize();
        } else if (E.style === 'rose') {
          const foldDir = hd.clone().multiplyScalar(-0.8).addScaledVector(hu, -0.3).add(V3(side * 0.35, 0, 0)).normalize();
          const tFold = clamp((u - 0.12) / 0.5, 0, 1);
          d = axis.clone().lerp(foldDir, Math.pow(tFold, 1.4)).normalize();
        } else if (isHanging) {
          const droopPower = E.style === 'hound' ? 0.7 : 0.9;
          const droopFactor = clamp((E.droop ?? 0.95) * Math.pow(u, droopPower), 0, 1);
          d = axis.clone().lerp(down, droopFactor).normalize();
        } else {
          d = axis.clone().lerp(down, clamp((E.droop || 0) * Math.pow(u + 0.08, 1.2), 0, 1)).normalize();
        }
        dirs.push(d);
        cs.push(cs[i].clone().addScaledVector(d, LeT / N));
      }
      dirs.push(dirs[N - 1]);
      const at = (u) => {
        const f = u * N, i = Math.min(N - 1, Math.floor(f)), t = f - i;
        return { c: cs[i].clone().lerp(cs[i + 1], t), d: dirs[i].clone().lerp(dirs[i + 1], t).normalize() };
      };
      const flap = (u, v) => {
        const { c, d } = at(u);
        const sUp = new THREE.Vector3().crossVectors(face, d).normalize();
        let s;
        if (isHanging) {
          // Pendant ear flap hangs against the cheek: width runs fore-aft in WORLD space (not along
          // the muzzle axis, which on a steeply angled head such as an elephant's points downward and
          // would turn the flap into a vertical fin); the normal faces laterally outward.
          let sHang = V3(0, 0, -side);
          sHang.addScaledVector(d, -sHang.dot(d)).normalize();
          const hangT = E.style === 'fan' ? 1 : clamp(0.45 + Math.pow(u, 0.5) * 1.2, 0, 1);
          s = sUp.clone().lerp(sHang, hangT).normalize();
        } else {
          s = sUp;
        }
        const fc = new THREE.Vector3().crossVectors(d, s).normalize();
        const w = wMax * wp(u) * rootF(u), x0 = 2 * v - 1, ax = Math.abs(x0);
        const cupU = lerp(cup, Math.max(cup, 0.95), 1 - sstep(0.04, 0.42, u)) * (isHanging ? 0.7 : 1);
        // the margins roll in over the conch (the helix), less toward the tip and on hanging ears
        const roll = (isHanging ? 0.4 : 1) * sstep(0.75, 1, ax) * (1 - 0.6 * sstep(0.55, 1, u)), x = x0 * (1 - 0.06 * roll);
        return c.addScaledVector(s, w * (x + off) * side).addScaledVector(fc, cupU * w * (x * x - 0.35) + 0.08 * w * roll);
      };
      return { p, n, base, axis, cs, at, flap, N };
    };
    let aR = E.a ?? 0.75, sprAdd = 0, ear = build(aR);
    // Big erect ears (coyotes, wolves, foxes) must not cross over the crown: the root moves out round the skull until
    // the inner edge, where the ear reaches its full width, clears the midline, and ears too big for the skull (a
    // fennec's) also spread outward.
    if (!isHanging && E.style !== 'rose' && E.style !== 'button') {
      const innerX = (e) => { let m = Infinity; for (const u of [0.1, 0.18, 0.26, 0.36]) for (const v of [0, 1]) m = Math.min(m, side * e.flap(u, v).x); return m; };
      for (let k = 0; k < 16 && innerX(ear) < 0.08 * wMax; k++) { if (aR < (E.a ?? 0.75) + 0.35) aR += 0.035; else if (sprAdd < 15) sprAdd += 2.5; else break; ear = build(aR, sprAdd); }
    }
    const { p, n, base, axis, cs, at, flap, N } = ear;
    const bone = side > 0 ? 'EarL' : 'EarR';
    rig.add(bone, 'Head', base, cs[N]);
    // ear-base mound (auricular muscles): hides the pinch where the pinna enters the skull
    if (E.mound !== false) {
      // Sunk mostly inside the skull, so it only fills the crease round the ear root.
      const mr = wMax * (E.moundR ?? 0.3), mc = p.clone().addScaledVector(n, -mr * 0.5).addScaledVector(axis, mr * 0.1);
      emit(B.part('head', { group: 'head' }), ellipsoid(mc, mr, mr * 0.7, mr * 1.05, hd, n, 5, 10), (uu, aa, P) => B.paint({ part: 'head', u: E.s ?? 0.2, a: Math.PI / 2, P, s0: L.headS.s0 }), rig.W2('Head', bone, 0.35));
    }
    const part = B.part('ears', { group: 'ears' });
    // A hanging ear lies against the side of the head; below its root it is kept outside the skull, cheek and neck.
    // It is pushed out row by row (the most any point of a row needs), spread over the neighbouring rows and smoothed
    // along the ear, so the flap lies flat and bends smoothly.
    let pushAt = null;
    if (isHanging) {
      const outside = headSideX(L), clear = 0.025 * L.Lh + 0.5 * wMax * 0.14, NU = 32, NV = 8, need = [];
      for (let i = 0; i <= NU; i++) {
        const u = i / NU, k = sstep(0.06, 0.22, u);
        let m = 0;
        for (let j = 0; j <= NV; j++) { const q = flap(u, j / NV), sx = outside(q.y, q.z); if (sx > 0) m = Math.max(m, (sx + clear - Math.abs(q.x)) * k); }
        need.push(m);
      }
      const R = 3, dil = need.map((_, i) => Math.max(...need.slice(Math.max(0, i - R), i + R + 1)));
      const sm = dil.map((_, i) => { let t = 0; for (let d = -R; d <= R; d++) t += dil[clamp(i + d, 0, NU)]; return t / (2 * R + 1); });
      pushAt = (u) => { const f = clamp(u, 0, 1) * NU, i = Math.min(NU - 1, Math.floor(f)); return lerp(sm[i], sm[i + 1], f - i) * sstep(0.02, 0.16, u); };
    }
    pinna(part, {
      nu: Math.round((E.style === 'long' || E.style === 'hound' ? 10 : 7) * det + 1),
      nv: Math.round(5 * det + 2),
      f: (u, v) => { const q = flap(u, v); if (pushAt) q.x += side * pushAt(u); return q; },
      // (thick at the root and along the rolled margins, thinning to the tip)
      th: (u, v) => Math.max(0.0008, thick * wMax * 0.12 * (0.4 + 0.6 * (1 - u)) * (0.75 + 0.6 * sstep(0.72, 1, Math.abs(2 * v - 1)))),
      // the inside of the conch: furred (`earInner`, the pale belly coat by default) or bare skin (pigs, mice, cats)
      zone: (u, v, face) => face !== 0 && (face > 0) === (side > 0) && Math.abs(2 * v - 1) < innerW && u < innerLen && u > 0.05 ? (S.earInner ?? 'belly') : B.paint({ part: 'ear', u, a: v * TAU, P: at(u).c }),
      skin: (u) => u < 0.18 ? rig.W2('Head', bone, u / 0.18) : rig.W(bone),
    });
    if (E.style === 'tufted') {
      const { c, d } = at(1);
      emit(B.part('ears', { group: 'ears' }), tube([c.clone().addScaledVector(d, -LeT * 0.05), c.clone().addScaledVector(d, LeT * 0.35)], (u) => wMax * 0.12 * (1 - u), 4, 4, { cap1: 'point' }), 'marking', rig.W(bone));
    }
  }
}

/** How far ahead of its joint a pad foot's front edge meets the ground (matches the pad loft in tetraFoot). */
const padReach = (j) => 1.2 * Math.max(j.w, j.d);
/**
 * Hoof proportions from the coronet radius r and the coronet height cy: ground half-length a / half-width b,
 * coronary band half-sizes, and how far ahead of the coronet the toe meets the ground (the toe wall slopes
 * forward at `wall` degrees from the ground). Cloven hooves are two claws of half-width b/2.
 */
function hoofDims(S, r, cy, wall = 52) {
  const a = 1.55 * r * (S.hoofLen ?? 1), b = 1.45 * r * (S.hoofW ?? 1), ac = r * 1.05, bc = r * 1.08;
  const toeH = cy + 0.22 * r;
  return { a, b, ac, bc, toeH, heelH: cy * 0.58, toe: ac + toeH / Math.tan(wall * DEG) };
}

/* ════════════════════════════════════════════════════════════════════════════
 *  LEG SURFACES — joint-plane skinning and where the torso surface lies (its rear, its half-width, how deep a point
 *  sits below it), for the measured legs (refLeg) and the limb-root blend (blendLimbRoots).
 * ════════════════════════════════════════════════════════════════════════════ */
/** The torso's rear surface (smallest z) at height y near lateral position x. */
function rearZAt(L, y, x) {
  let best = Infinity;
  const tol = 0.07 * L.Dr, band = 0.45 * L.hw;
  for (const row of L.torso.rows) for (const p of row) if (Math.abs(p.y - y) < tol && Math.abs(p.x - x) < band && p.z < best) best = p.z;
  return best === Infinity ? L.zB : best;
}
/**
 * Skin weights by joint planes: bone i owns the leg between the planes that bisect the joint angles at its
 * two ends (blended over `blend[i]` either side); the top of the thigh shares with the Hips so the quarters
 * stay attached as the leg swings.
 */
function planeSkin(rig, joints, bones, blend, hipsTo = null, rootBone = 'Hips') {
  const J = joints.map(j => j.clone()), n = bones.length, dirs = [];
  for (let i = 0; i < n; i++) dirs.push(J[i + 1].clone().sub(J[i]).normalize());
  const planes = [];
  for (let i = 1; i < n; i++) planes.push({ p: J[i], n: dirs[i - 1].clone().add(dirs[i]).normalize(), w: blend[i - 1] });
  const L0 = J[1].distanceTo(J[0]), d = V3();
  return (u, a, P) => {
    let c = 1;
    const out = [];
    let prev = 1;
    for (let i = 0; i < planes.length; i++) {
      const pl = planes[i];
      c = Math.min(c, sstep(-pl.w, pl.w, d.subVectors(P, pl.p).dot(pl.n)));
      if (prev - c > 1e-4) out.push([rig.i(bones[i]), prev - c]);
      prev = c;
    }
    if (prev > 1e-4) out.push([rig.i(bones[n - 1]), prev]);
    let W = normW(out);
    if (hipsTo) {
      const s = d.subVectors(P, J[0]).dot(dirs[0]) / Math.max(1e-6, L0);
      const leg = sstep(hipsTo[0], hipsTo[1], s);
      if (leg < 1) W = mixW(rig.W(rootBone), W, leg);
    }
    return W;
  };
}

/** Half-width of the torso surface near (z, y), from the loft's rings. */
function sideXAt(L, z, y) {
  let best = 0;
  const tz = 0.035 * L.Lt, ty = 0.07 * L.D, g = L.torso;
  for (let k = g.main[0]; k <= g.main[1]; k++) for (const p of g.rows[k]) if (Math.abs(p.z - z) < tz && Math.abs(p.y - y) < ty && Math.abs(p.x) > best) best = Math.abs(p.x);
  return best;
}

/**
 * Radial depth of a point below the torso surface: positive outside, with the outward radial direction. The point is
 * referred to the nearest station along the body's path (or the rounded rump cap behind it) and compared with the
 * lofted surface in its own direction round that section.
 */
function torsoDepth(L, P) {
  const g = L.torso, m0 = g.main[0], C = g.C;
  if (!g.ctr) g.ctr = g.rows.slice(m0, g.main[1] + 1).map(row => row.reduce((s, q) => s.add(q), V3()).divideScalar(row.length));
  let bk = 0, bt = 0, bd = Infinity, behind = 0;
  const ab = V3(), ap = V3();
  for (let k = 0; k < C.length - 1; k++) {
    ab.subVectors(C[k + 1], C[k]); ap.subVectors(P, C[k]);
    const t0 = ap.dot(ab) / Math.max(1e-12, ab.lengthSq()), t = clamp(t0, 0, 1);
    const d = ap.addScaledVector(ab, -t).length();
    if (d < bd) { bd = d; bk = k; bt = t; behind = k === 0 && t0 < 0 ? -t0 * ab.length() : 0; }
  }
  const u = lerp(g.us[m0 + bk], g.us[m0 + bk + 1], bt), f = g.frame(u);
  const ctr = g.ctr[bk].clone().lerp(g.ctr[Math.min(bk + 1, g.ctr.length - 1)], bt);
  const v = P.clone().sub(ctr);
  // (behind the first station: along the ray from its centre, to where it leaves the rounded end)
  if (behind > 0 && g.tip0) {
    const r = v.length(), dir = v.clone().divideScalar(Math.max(1e-12, r)), h = endHit(g, ctr, dir);
    if (h < Infinity) return { d: r - h, n: dir };
    v.addScaledVector(f.t, behind);
  }
  const a = Math.atan2(v.dot(f.up), v.dot(f.side));
  const rS = g.at(u, a).p.sub(ctr).length();
  const n = P.clone().sub(ctr).normalize();
  return { d: v.length() - rS, n };
}
/** Distance along a ray from a point inside a loft's first section to where it leaves the rounded end behind it. */
function endHit(g, O, dir) {
  if (!g.endTris) {
    const m0 = g.main[0], R = g.R, tris = [];
    for (let k = 0; k < m0; k++) for (let j = 0; j < R; j++) { const j1 = (j + 1) % R, A = g.rows[k][j], B = g.rows[k + 1][j], Cc = g.rows[k + 1][j1], D = g.rows[k][j1]; tris.push([A, B, Cc], [A, Cc, D]); }
    for (let j = 0; j < R; j++) tris.push([g.tip0, g.rows[0][j], g.rows[0][(j + 1) % R]]);
    g.endTris = tris;
  }
  let best = Infinity;
  const e1 = V3(), e2 = V3(), p = V3(), q = V3(), t = V3();
  for (const [A, B, Cc] of g.endTris) {
    e1.subVectors(B, A); e2.subVectors(Cc, A); p.crossVectors(dir, e2);
    const det = e1.dot(p); if (Math.abs(det) < 1e-14) continue;
    const inv = 1 / det; t.subVectors(O, A);
    const a = t.dot(p) * inv; if (a < -1e-7 || a > 1 + 1e-7) continue;
    q.crossVectors(t, e1);
    const b = dir.dot(q) * inv; if (b < -1e-7 || a + b > 1 + 1e-7) continue;
    const d = e2.dot(q) * inv; if (d > 1e-9 && d < best) best = d;
  }
  return best;
}

/**
 * Where the limbs leave the body. Body and legs are separate surfaces, so each leg's grid gets two steps before it is
 * emitted:
 *  - tuck: above the stifle (hind) and the upper arm (fore) the body is the outer surface, so leg points that stand out of
 *    it are pulled just inside (fading out toward the knee / elbow);
 *  - flare: below that, where the leg leaves the body, its surface swells outward by the soft-union amount
 *    k/4 · (1 − d/k)² (d: distance outside the body, k = `fillet` × height), so it runs into the body instead of meeting
 *    it at an angle. Displacements stay within k/4, so nothing folds into flaps.
 */
function blendLimbRoots(B, S, L) {
  const k = (S.fillet ?? (L.ref ? L.ref.fillet : null) ?? 0.1) * L.H, m = 0.004 * L.H, mIn = (L.ref ? 0.016 : 0.004) * L.H;
  if (!(k > 0)) return;
  for (const lm of L.limbs) {
    if (!lm.emitLeg || !lm.grid || !lm.us) continue;
    const g = lm.grid, rows = g.rows, R = g.R, ku = lm.us;
    // tuck from the mid-thigh to the stifle (hind), from the middle of the upper arm to the elbow (fore), or over a
    // limb's own range (`tuck`)
    const [uIn, uOut] = lm.tuck ?? (lm.front ? [ku[3], lerp(ku[3], ku[4], 0.8)] : [ku[2], lerp(ku[2], ku[3], 0.8)]);
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r], tuck = 1 - sstep(uIn, uOut, g.us[r]);
      const ctr = row.reduce((s, q) => s.add(q), V3()).divideScalar(R);
      // rows hanging well clear of the body are left alone (most of the leg)
      if (tuck <= 0) { let rad = 0; for (const q of row) rad = Math.max(rad, q.distanceTo(ctr)); if (torsoDepth(L, ctr).d > k + rad) continue; }
      // (fully tucked rows go well inside, so the body's flat facets never let them show through; rows where the leg
      // comes out stay just under the surface, so it emerges smoothly)
      const mt = lerp(m, mIn, tuck * tuck);
      for (let j = 0; j < R; j++) {
        const P = row[j], t = torsoDepth(L, P);
        if (tuck > 0 && t.d > -mt) { P.addScaledVector(t.n, -(t.d + mt) * tuck); continue; }
        // flare (after any partial tuck): along the leg's own outward direction
        const d = tuck > 0 ? torsoDepth(L, P).d : t.d;
        const f = (1 - tuck) * (k / 4) * (d >= 0 ? (1 - Math.min(1, d / k)) ** 2 : sstep(-k / 3, 0, d));
        if (f > 1e-6) P.addScaledVector(P.clone().sub(ctr).normalize(), f);
      }
    }
  }
}

const LIMB_BONES = { front: ['Scapula', 'Arm', 'Forearm', 'Hand', 'Finger'], hind: ['Thigh', 'Shin', 'Foot', 'Toe'] };
/** Lays out all four limbs (before torso emission so torso skin can follow limb roots). */
function tetraLimbLayout(B, S, L) {
  for (const front of [true, false]) for (const side of [1, -1]) {
    if (front && S.noForelimbs) continue;
    const lay = refLimbJoints(S, L, front, side), sfx = side > 0 ? 'L' : 'R';
    const names = (front ? LIMB_BONES.front : LIMB_BONES.hind).map(n => n + sfx);
    const nb = Math.min(names.length, lay.joints.length - 1);
    const bones = names.slice(0, nb);
    const rj = lay.joints[front ? 1 : 0], reach = Math.max(rj.w, rj.d * 0.7) * 2.4;
    L.limbs.push({ front, side, sfx, ...lay, bones, inf: front ? [1, 2, 1] : [0, 1, 0], reach, pull: lay.st === 'sprawl' || lay.st === 'arm' || lay.st === 'frog' ? 0.25 : 0.55 });
  }
}
function tetraLimbBones(B, L) {
  for (const lm of L.limbs) {
    const parent = lm.front ? 'Chest' : 'Hips';
    lm.bones.forEach((n, i) => B.rig.add(n, i === 0 ? parent : lm.bones[i - 1], lm.joints[i].p, lm.joints[i + 1].p));
  }
}
/** Leg sweeps through every joint with muscle bulges, then a swept foot. */
function tetraLimbs(B, S, L) {
  for (const lm of L.limbs) {
    const foot = lm.foot === 'hand' || lm.foot === 'talon' || lm.foot === 'flipper' ? lm.foot : ((lm.front ? S.foreFoot : S.hindFoot) || S.foot || lm.foot);
    lm.footType = foot;
    const nm = `leg-${lm.front ? 'front' : 'hind'}-${lm.side > 0 ? 'left' : 'right'}`;
    refLeg(B, S, L, lm, nm);
    tetraFoot(B, S, L, lm, foot, nm);
  }
  blendLimbRoots(B, S, L);
  for (const lm of L.limbs) if (lm.emitLeg) lm.emitLeg();
}

function tetraFoot(B, S, L, lm, foot, nm) {
  const rig = B.rig, det = B.det, J = lm.joints, n = J.length, H = L.H, bl = lm.bones, last = bl[bl.length - 1], prevB = bl[bl.length - 2];
  const W = rig.W(last), part = B.part(`foot-${nm.slice(4)}`, { group: 'feet' });
  const footPaint = (u, a, P) => B.paint({ part: 'foot', u, a, P, front: lm.front, side: lm.side });
  if (foot === 'hoof' || foot === 'cloven') {
    // A hoof: a coronary band over a toe wall that slopes forward to the ground (`hoofWall`), and heels; a cloven
    // foot is two claws.
    const C = J[n - 2].p, T = J[n - 1].p, r = J[n - 2].w * 1.05, cloven = foot === 'cloven';
    const hd = hoofDims(S, r, C.y, S.hoofWall ?? 52);
    const f = V3(T.x - C.x, 0, T.z - C.z); if (f.lengthSq() < 1e-12) f.set(0, 0, 1); f.normalize();
    const sd = V3(f.z, 0, -f.x), R = 2 * Math.round(6 * det + 3), NR = 5;
    for (const cl of cloven ? [-1, 1] : [0]) {
      // per claw: ground outline (bearing edge) and coronary band; angle a = π/2 is the toe
      const gap = cloven ? 0.06 * hd.b : 0, bw = cloven ? hd.b * 0.5 : hd.b, bwc = cloven ? hd.bc * 0.52 : hd.bc;
      const gC = T.clone().addScaledVector(f, -hd.a).addScaledVector(sd, cl * (bw + gap)), cC = C.clone().addScaledVector(sd, cl * bwc * 0.92);
      const ring = (ctr, hl, hw, yOf) => Array.from({ length: R }, (_, j) => {
        const a = (j / R) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        let x = hw * ca, z = hl * sa;
        if (cloven) {
          if (ca * cl < 0) x *= 0.58;                       // the flatter inner wall faces the cleft
          x *= 1 - 0.38 * Math.max(0, sa) ** 3;             // claws taper to a point at the toe
          z = hl * Math.sign(sa) * Math.abs(sa) ** 0.85;
        }
        return ctr.clone().addScaledVector(sd, x).addScaledVector(f, z).setY(yOf(sa));
      });
      const top = ring(cC, hd.ac, bwc, (sa) => lerp(hd.heelH, hd.toeH, (1 + sa) / 2));
      const bot = ring(gC, hd.a, bw, () => 0);
      // (points of the hoof wall, for poses that keep the feet above the ground)
      if (lm.surf) for (const P of [...top, ...bot]) lm.surf.push({ P: P.clone(), W });
      const rows = [];
      for (let k = 0; k < NR; k++) { const t = k / (NR - 1), fl = 1 + 0.05 * Math.sin(Math.PI * t * 0.9); rows.push(top.map((p, j) => { const q = p.clone().lerp(bot[j], t), c = (k === NR - 1 ? gC : cC.clone().lerp(gC, t)).clone().setY(q.y); return c.add(q.sub(c).multiplyScalar(fl)); })); }
      const capTop = cC.clone().setY(lerp(hd.heelH, hd.toeH, 0.5) + r * 0.25);
      emit(part, { rows, us: rows.map((_, k) => k / (NR - 1)), R, closed: false, tip0: capTop, tip1: gC.clone().setY(0), main: [0, NR - 1] }, 'hoof', W);
    }
    if (cloven && S.dewclaws !== false) for (const hx of [-1, 1]) {
      const fj = J[n - 3].p;
      emit(part, tube([fj.clone().add(V3(hx * r * 0.5, -r * 0.35, -r * 0.85)), fj.clone().add(V3(hx * r * 0.6, -r * 0.9, -r * 1.15))], (u) => r * 0.26 * (1 - u * 0.6), 3, 5, { cap1: 'point' }), 'hoof', W);
    }
    return;
  }
  if (foot === 'pad') {
    // (a vertical sweep, so the sole is flat on the ground)
    const c = J[n - 2].p, r = Math.max(J[n - 2].w, J[n - 2].d);
    const g = loft({ pts: [V3(c.x, c.y + r * 0.6, c.z + r * 0.05), V3(c.x, 0, c.z + r * 0.05)], seg: 4, rad: 2 * Math.round(7 * det + 2), up: [0, 0, 1],
      w: (u) => lerp(1.0, 1.16, u) * r, ht: (u) => lerp(1.0, 1.2, u) * r, hb: (u) => lerp(1.0, 1.08, u) * r, cap0: { type: 'round', len: 0.4, n: 2 }, cap1: 'flat', bend: 0, antifold: false });
    emit(part, g, footPaint, W);
    // (points of the pad, for poses that keep the feet above the ground)
    if (lm.surf) for (const row of g.rows) for (const P of row) lm.surf.push({ P: P.clone(), W });
    const nails = S.nails ?? 4;
    for (let i = 0; i < nails; i++) {
      const t = nails === 1 ? 0 : (i / (nails - 1) - 0.5) * 1.5, P = V3(c.x + Math.sin(t) * r * 1.08, r * 0.2, c.z + 0.05 * r + Math.cos(t) * r * 1.12);
      emit(part, ellipsoid(P, r * 0.22, r * 0.18, r * 0.12, V3(Math.sin(t), 0, Math.cos(t)), [0, 1, 0], 4, 8), 'hoof', W);
    }
    return;
  }
  if (foot === 'paw') {
    // A compact paw: a rounded slipper from just behind the paw joint (where the leg ends in it) forward over the toes,
    // its sole flat on the ground, higher over the joint and lower toward the toes, as wide as the spread toes; the
    // toes are rounded bulbs across its front (the middle two longest), with the claws (dogs, bears) in front of them.
    const P = J[n - 2].p, T = J[n - 1].p, r = J[n - 2].w;
    const fwd = V3(T.x - P.x, 0, T.z - P.z); if (fwd.lengthSq() < 1e-12) fwd.set(0, 0, 1); fwd.normalize();
    const lat = V3(fwd.z, 0, -fwd.x), len = Math.max(Math.hypot(T.x - P.x, T.z - P.z), r * 1.1);
    const pw = r * 1.1 * (S.pawW || 1), top = Math.max(P.y + r * 0.45, r * 1.15), toeH = r * 0.66, toes = S.toes ?? 4, tr = pw * (toes > 4 ? 0.3 : 0.36);
    // (the toes end at the leg's contact point, the tip the clips plant and roll the paw over, so nothing reaches past it)
    const reach = Math.max(len - tr * 1.2, r * 0.4);
    const a0 = P.clone().addScaledVector(fwd, -r * 0.3), a1 = P.clone().addScaledVector(fwd, reach - tr * 0.5);
    a0.y = top / 2; a1.y = toeH / 2;
    const half = (u) => lerp(a0.y, a1.y, sstep(0, 1, u));
    const padG = loft({ pts: [a0, a1], seg: 6, rad: 2 * Math.round(6 * det + 2), up: [0, 1, 0], w: (u) => pw * lerp(0.74, 1, sstep(0, 0.75, u)), ht: half, hb: half,
      nt: 2.3, nb: 3.6, cap0: { type: 'round', len: 0.45, n: 2 }, cap1: { type: 'round', len: 0.6, n: 3 }, bend: 0, antifold: false });
    // (the sole flat on the ground under the toes and the main pad, rising behind the joint, where the wrist is off the
    // ground, so the paw can roll onto its toes without its heel dipping below them)
    const P0 = P.clone().setY(0);
    for (const row of padG.rows) for (const q of row) q.y = Math.max(q.y, 0.35 * r * (1 - sstep(-0.3 * r, 0.25 * r, q.clone().sub(P0).dot(fwd))));
    const padW = (u) => rig.W2(prevB, last, sstep(0.2, 0.65, u));
    emit(part, padG, footPaint, padW);
    // (points of the paw, for poses that keep the feet above the ground)
    if (lm.surf) padG.rows.forEach((row, k) => { for (const Q of row) lm.surf.push({ P: Q.clone(), W: padW(padG.us[k]) }); });
    for (let i = 0; i < toes; i++) {
      const t = toes === 1 ? 0 : i / (toes - 1) - 0.5, at = Math.abs(t) * 2;
      const dir = fwd.clone().addScaledVector(lat, t * 0.35).normalize();
      const c = P.clone().addScaledVector(fwd, reach - tr * 0.35 * at * at).addScaledVector(lat, t * pw * 1.35); c.y = tr * 0.9;
      const toeG = ellipsoid(c, tr, tr * 0.88, tr * 1.25, dir, [0, 1, 0], 5, 8);
      emit(part, toeG, footPaint, W);
      if (lm.surf) for (const row of toeG.rows) for (const Q of row) lm.surf.push({ P: Q.clone(), W });
      if (S.claws) {
        const cl = S.claws * tr, cs = c.clone().addScaledVector(dir, tr * 1.05).add(V3(0, tr * 0.05, 0));
        emit(part, tube([cs, cs.clone().addScaledVector(dir, cl * 0.55).add(V3(0, -cl * 0.1, 0)), cs.clone().addScaledVector(dir, cl * 0.85).add(V3(0, -cl * 0.55, 0))], (u) => tr * 0.28 * (1 - u * 0.9), 4, 4, { cap1: 'point' }), 'hoof', W);
      }
    }
    return;
  }
  if (foot === 'sole') {
    const sole = true, hj = J[n - 3];
    const heel = hj.p, toe = J[n - 1].p, r = hj.w;
    const fwd = V3(toe.x - heel.x, 0, toe.z - heel.z).normalize();
    const pawW = r * (sole ? 1.12 : 1.1) * (S.pawW || 1), pawH = r * (sole ? 0.75 : 0.95), yMid = pawH * 0.55;
    const back = V3(heel.x, yMid + (sole ? 0 : 0.3 * r), heel.z).addScaledVector(fwd, -(sole ? 0.45 : 0.55) * r);
    const front = V3(toe.x, yMid * 0.9, toe.z);
    const len = back.distanceTo(front);
    front.addScaledVector(fwd, -0.22 * len);
    // The heel rises to the ankle, so the leg flows into the foot.
    const heelTop = Math.max(pawH * 0.75, heel.y - yMid + 0.35 * r);
    const g = loft({ pts: [back, front], seg: 8, rad: 2 * Math.round(6 * det + 2), up: [0, 1, 0],
      w: (u) => pawW * lerp(0.82, 1.0, sstep(0, 0.6, u)), ht: (u) => lerp(heelTop, pawH * 0.55, sstep(0, 0.75, u)), hb: () => yMid * 0.95, nt: 2.2, nb: 3.4,
      cap0: { type: 'round', len: 0.6, n: 2 }, cap1: { type: 'round', len: 0.55, n: 3 }, bend: 0, antifold: false });
    const soleW = sole ? (u) => rig.W2(prevB, last, sstep(0.5, 0.85, u)) : (u) => rig.W2(prevB, last, sstep(0, 0.35, u));
    emit(part, g, footPaint, soleW);
    if (lm.surf) g.rows.forEach((row, k) => { for (const P of row) lm.surf.push({ P: P.clone(), W: soleW(g.us[k]) }); });
    const toes = S.toes ?? (sole ? 5 : 4), tl = (S.toeLen ?? (sole ? 0.24 : 0.3)) * len;
    const yaw = Math.atan2(fwd.x, fwd.z), lat = V3(Math.cos(yaw), 0, -Math.sin(yaw));
    for (let i = 0; i < toes; i++) {
      const t = toes === 1 ? 0 : i / (toes - 1) - 0.5, spread = t * pawW * 1.5;
      const base = front.clone().addScaledVector(lat, spread).addScaledVector(fwd, -Math.abs(t) * 0.3 * len - 0.05 * len); base.y = yMid * 0.8;
      const tipP = base.clone().addScaledVector(fwd, tl * (1 - Math.abs(t) * 0.45)).addScaledVector(lat, spread * 0.15); tipP.y = yMid * 0.45;
      const tr = pawW * (toes > 4 ? 0.25 : 0.3);
      emit(part, loft({ pts: [base, tipP], seg: 3, rad: 8, w: tr, ht: tr * 0.85, hb: tr * 0.75, cap0: { type: 'round', len: 0.5, n: 2 }, cap1: { type: 'round', len: 0.9, n: 3 }, bend: 0, up: [0, 1, 0], antifold: false }), footPaint, W);
      if (S.claws) {
        const cl = S.claws * tr, cs = tipP.clone().addScaledVector(fwd, tr * 0.55).add(V3(0, tr * 0.15, 0));
        emit(part, tube([cs, cs.clone().addScaledVector(fwd, cl * 0.6).add(V3(0, -cl * 0.08, 0)), cs.clone().addScaledVector(fwd, cl).add(V3(0, -cl * 0.42, 0))], (u) => tr * 0.33 * (1 - u * 0.9), 4, 4, { cap1: 'point' }), 'hoof', W);
      }
    }
    return;
  }
  if (foot === 'flipper') {
    const root = J[n - 3].p, palm = J[n - 2].p, end = J[n - 1].p, ax = end.clone().sub(root), Lf = ax.length() * (S.flipperLen ?? 1.6) * (lm.front ? 1 : (S.hindFlipper ?? 0.6));
    const d = (lm.front ? V3(lm.side, -0.12, -0.42) : V3(lm.side * 0.55, -0.08, -0.85)).normalize(), fwdv = new THREE.Vector3().crossVectors(V3(0, 1, 0), d).multiplyScalar(lm.side).normalize(), chord = Lf * (S.flipperW ?? 0.32);
    sheet(part, { nu: Math.round(8 * det), nv: Math.round(4 * det),
      f: (u, v) => { const cw = chord * Math.sin(Math.PI * clamp(0.15 + u * 0.85, 0, 1)) ** 0.7 * (1 - 0.35 * u); const q = root.clone().addScaledVector(d, u * Lf).addScaledVector(fwdv, (v - 0.62) * cw); q.y = Math.max(q.y, chord * 0.12); return q; },
      th: (u, v) => chord * 0.16 * (1 - 0.75 * u) * (1 - 0.6 * (2 * v - 1) ** 2), zone: (u, v) => footPaint(u, v * TAU, palm), skin: (u) => u < 0.3 ? rig.W(prevB) : W });
    return;
  }
  // hands / talons: digits fan out from the palm (J[n-2]) toward J[n-1]
  const palm = J[n - 2].p, end = J[n - 1].p, d0 = end.clone().sub(palm), dl = d0.length() * ((lm.front ? S.foreDigitLen : null) ?? S.digitLen ?? 1);
  const d = d0.normalize(), r = J[n - 2].w;
  const digits = S.digits ?? (foot === 'talon' ? 3 : 5);
  for (let i = 0; i < digits; i++) {
    const t = digits === 1 ? 0 : i / (digits - 1) - 0.5, fan = t * (S.digitFan ?? 1.3);
    const dir = d.clone().applyAxisAngle(V3(0, 1, 0), fan);
    const len = dl * (1 - Math.abs(t) * 0.4);
    const a = palm.clone().addScaledVector(dir, r * 0.2), e = palm.clone().addScaledVector(dir, len);
    if (palm.y < 0.06 * H) e.y = Math.max(r * 0.25, e.y * 0.5);
    const m = a.clone().lerp(e, 0.5); m.y = Math.max(m.y, Math.min(a.y, e.y) + r * 0.25);
    const thick = r * (S.digitThk ?? 0.42);
    emit(part, tube([a, m, e], (u) => thick * (1 - u * 0.5) * (S.digitPads && u > 0.82 ? 1.5 : 1), 5, 6, { cap1: { type: 'round', len: 0.8, n: 2 } }), footPaint, W);
    if (S.claws) emit(part, tube([e, e.clone().addScaledVector(dir, thick * S.claws * 0.6).add(V3(0, thick * 0.2, 0)), e.clone().addScaledVector(dir, thick * S.claws * 1.2).add(V3(0, -thick * 0.5, 0))], (u) => thick * 0.42 * (1 - u * 0.9), 4, 4, { cap1: 'point' }), 'hoof', W);
  }
  if ((S.webbed === true || (S.webbed === 'hind' && !lm.front)) && digits > 1) {
    const tips = [], bases = [];
    for (let i = 0; i < digits; i++) {
      const t = i / (digits - 1) - 0.5, dir = d.clone().applyAxisAngle(V3(0, 1, 0), t * (S.digitFan ?? 1.3)), len = dl * (1 - Math.abs(t) * 0.4) * 0.92;
      const e = palm.clone().addScaledVector(dir, len); if (palm.y < 0.06 * H) e.y = Math.max(r * 0.25, e.y * 0.5);
      tips.push(e); bases.push(palm.clone().addScaledVector(dir, r * 0.3));
    }
    sheet(part, { nu: 3, nv: (digits - 1) * 3,
      f: (u, v) => { const x = v * (digits - 1), i = Math.min(digits - 2, Math.floor(x)), t = x - i, tip = tips[i].clone().lerp(tips[i + 1], t), b = bases[i].clone().lerp(bases[i + 1], t); const scallop = 1 - 0.28 * Math.sin(Math.PI * t) * u; return b.lerp(tip, u * scallop); },
      th: r * 0.08, zone: 'web', skin: W });
  }
  if (foot === 'talon' && S.hallux !== false) {
    const back = palm.clone().addScaledVector(d, -dl * 0.45); back.y = Math.max(r * 0.2, back.y * 0.4);
    emit(part, tube([palm, back], (u) => r * 0.36 * (1 - u * 0.5), 4, 6), footPaint, W);
  }
}

/** Tail: a tapered sweep rooted inside the rump, with a bone chain for sway. */
function tetraTail(B, S, L) {
  const T = S.tail;
  if (!T || T.style === 'none' || !(T.len > 0)) return;
  const rig = B.rig, det = B.det, H = L.H, len = T.len * H, uR = L.uOf.rump, fr = L.torso.frame(uR);
  const r0 = T.match ? T.match * Math.min(L.torsoW(uR), L.torsoHt(uR)) * (T.thkMul ?? 1) : T.thk * H;
  // (at the top of the rump's rear face, see rumpRings)
  const root = L.tailRoot ? L.tailRoot.clone() : fr.c.clone().addScaledVector(fr.up, L.torsoHt(uR) * (T.rootUp ?? (T.match ? 0.05 : 0.5))).addScaledVector(fr.t, -0.05 * L.Dr);
  const N = 14, pts = [root.clone().addScaledVector(fr.t, 0.35 * r0 + 0.04 * L.Dr)];
  let elev = (T.set ?? -20) * DEG;
  const dz = len / N;
  for (let i = 1; i <= N; i++) {
    const s = i / N;
    const e = elev + (T.curl ?? 0) * DEG * s + (T.tipCurl ?? 0) * DEG * sstep(0.55, 1, s) * 2.2;
    const prev = pts[i - 1];
    if (T.style === 'curly') {
      const turns = T.turns ?? 1.6, ra = len * 0.12, a = s * TAU * turns;
      pts.push(root.clone().add(V3(Math.sin(a) * ra, ra - Math.cos(a) * ra + s * len * 0.1, -0.15 * len - s * len * 0.12)));
    } else pts.push(prev.clone().add(V3((T.side || 0) * dz * s, Math.sin(e) * dz, -Math.cos(e) * dz)));
  }
  const curve = makePath(pts);
  const style = T.style, bush = T.bush ?? 0.8;
  const R = style === 'bushy' ? (u) => r0 * (0.7 + bush * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.95)), 0.7)) * (1 - 0.35 * u)
    : style === 'tuft' ? (u) => r0 * (1 - 0.72 * Math.pow(u, 0.9))
      : style === 'flat' ? (u) => r0 * (0.5 + 0.5 * Math.sin(Math.PI * clamp(u * 1.1, 0, 1)))
        : style === 'fluffy' ? (u) => r0 * (0.6 + 0.6 * Math.sin(Math.PI * u))
          : (u) => r0 * (1 - 0.82 * Math.pow(u, 0.9));
  const flat = style === 'flat' ? (T.flat ?? 3) : 1 / (T.aspect ?? 1);
  const g = loft({ curve, seg: Math.round(20 * det), rad: 2 * Math.round(5 * det + 2), w: (u) => R(u) * flat, ht: (u) => R(u) / Math.sqrt(flat), hb: (u) => R(u) / Math.sqrt(flat),
    bump: S.tailBump || (style === 'bushy' && det >= 1 ? (u, a) => 0.06 * Math.sin(a * 5 + u * 23) : null),
    cap0: { type: 'round', len: 0.5, n: 2 }, cap1: { type: 'round', len: style === 'thin' ? 0.9 : 0.7, n: 3 }, bend: 0.4 });
  const nb = T.bones ?? (len > 0.6 * H ? 6 : 4), names = [], us = [];
  for (let i = 0; i < nb; i++) { const u = i / nb; names.push('Tail' + (i + 1)); us.push(u); rig.add('Tail' + (i + 1), i ? 'Tail' + i : 'Hips', curve.getPointAt(u), curve.getPointAt(Math.min(1, (i + 1) / nb))); }
  const spec = rig.spec(names, us, 0.4);
  // (its widest radius: a tuft or bush, for poses that rest the tail on the ground)
  let rMax = 0; for (let k = 0; k <= 20; k++) rMax = Math.max(rMax, R(k / 20));
  L.tail = { grid: g, curve, bones: names, len, spec, r: rMax * Math.max(1, 1 / Math.sqrt(flat)) };
  emit(B.part('tail', { group: 'tail' }), g, (u, a, P) => B.paint({ part: 'tail', u, a, P }), (u) => u < 0.06 ? rig.W2('Hips', 'Tail1', u / 0.06) : rig.chain(spec, u));
  if (style === 'tuft') {
    // the tuft: a brush of long hairs round the last fifth of the tail and on past its tip (`tuft`: its thickness × the
    // tail's root radius), fullest a little past the tip and ending in a point; a lion's is dark, a cow's switch long
    const tk = T.tuft ?? 1.8, bl = r0 * tk * (T.tuftLen ?? 4.5), end = curve.getPointAt(1), d1 = curve.getTangentAt(1);
    const bp = [curve.getPointAt(0.8), curve.getPointAt(0.92), end.clone().addScaledVector(d1, bl * 0.45), end.clone().addScaledVector(d1, bl)];
    // (a switch hanging toward the ground stops well above it, so it never sweeps through the ground as the tail swings)
    const floorY = 0.07 * H;
    for (const q of bp) if (q.y < floorY) { q.z -= (floorY - q.y) * 0.3; q.y = floorY; }
    const bR = (u) => r0 * tk * 0.55 * Math.pow(Math.sin(Math.PI * clamp(0.08 + u * 0.82, 0, 1)), 0.7) * (1 - 0.25 * u);
    const bg = loft({ pts: bp, seg: Math.round(12 * det), rad: 2 * Math.round(5 * det + 2), w: bR, ht: bR, hb: bR,
      bump: det >= 0.9 ? (u, a) => 0.14 * Math.sin(a * 7 + u * 9) * sstep(0.2, 0.7, u) : null, cap0: { type: 'round', len: 0.5, n: 2 }, cap1: { type: 'point', len: 1.4 }, bend: 0.3 });
    emit(B.part('tail', { group: 'tail' }), bg, 'mane', (u, a, P) => rig.near(P, names.slice(-2), r0 * tk * 2));
    L.tail.r = Math.max(L.tail.r, r0 * tk * 0.55);
    L.tail.surf = [];
    for (let k = 0; k < bg.rows.length; k += 2) for (let j = 0; j < bg.R; j += 3) { const P = bg.rows[k][j]; L.tail.surf.push({ P: P.clone(), W: rig.near(P, names.slice(-2), r0 * tk * 2) }); }
    if (bg.tip1) L.tail.surf.push({ P: bg.tip1.clone(), W: rig.near(bg.tip1, names.slice(-2), r0 * tk * 2) });
  }
  if (style === 'hair') {
    const hl = (T.hair ?? 1.6) * len, hw = (T.hairW ?? 2.4) * r0, end = curve.getPointAt(1), d1 = curve.getTangentAt(1);
    const hp = [curve.getPointAt(0.05), curve.getPointAt(0.5), end.clone().addScaledVector(d1, hl * 0.08),
      end.clone().add(V3(0, -hl * 0.3, -hl * (T.hairBack ?? 0.2) * 0.8)), end.clone().add(V3(0, -hl * 0.62, -hl * (T.hairBack ?? 0.2))), end.clone().add(V3(0, -hl * 0.92, -hl * (T.hairBack ?? 0.2) * 0.85))];
    // (on a low-set tail the hair sweeps back along the ground rather than through it)
    const floorY = hw * 0.6 + 0.01 * H;
    for (const q of hp) if (q.y < floorY) { q.z -= (floorY - q.y) * 0.6; q.y = floorY; }
    // (the hair's thickness is what a lying animal's tail must keep off the ground)
    L.tail.r = Math.max(L.tail.r, hw * 0.6);
    // (a full fall of hair, as wide across as it is deep, spreading a little toward its end, in long strands)
    const hr = (u) => hw * 0.5 * (0.45 + 0.75 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.06)), 0.8));
    const hg = loft({ pts: hp, seg: Math.round(18 * det), rad: 2 * Math.round(6 * det + 2), up: [0, 0, -1],
      w: (u) => hr(u) * (0.85 + 0.25 * u), ht: hr, hb: hr,
      bump: det >= 0.9 ? (u, a) => (0.1 + 0.1 * u) * Math.sin(a * 9 + u * 7 + 1.7 * Math.sin(a * 3)) : null, cap0: { type: 'round', len: 0.6 }, cap1: { type: 'point', len: 1.1 }, bend: 0.3 });
    emit(B.part('tail', { group: 'tail' }), hg, 'mane', (u, a, P) => rig.near(P, names, hw * 2));
    // (points of the hair with their weights, for poses that rest the tail on the ground)
    L.tail.surf = [];
    for (let k = 0; k < hg.rows.length; k += 2) for (let j = 0; j < hg.R; j += 3) { const P = hg.rows[k][j]; L.tail.surf.push({ P: P.clone(), W: rig.near(P, names, hw * 2) }); }
  }
}

/** Horns, antlers, ossicones and tusks: tapered sweeps rooted on the skull surface. */
function tetraHorns(B, S, L) {
  const Hn = S.horns, rig = B.rig, det = B.det;
  if (!Hn || Hn.style === 'none' || !(Hn.len > 0)) return;
  const g = L.head, hd = L.hd, hu = L.hu, Lh = L.Lh, len = Hn.len * Lh, r0 = (Hn.thk ?? 0.07) * Lh;
  const part = B.part('horns', { group: 'horns' }), HW = rig.W('Head');
  const ridged = (k) => (u, a) => k * 0.07 * Math.max(0, Math.sin(u * (Hn.rings ?? 34) * Math.PI)) * (1 - u);
  const horn = (pts, r, zone = 'horn', bump = null, tipCap = 'point') => {
    const hg = loft({ pts, seg: Math.round(Math.max(6, pts.length * 3) * det), rad: 2 * Math.round(3 * det + 2), w: r, ht: r, hb: r, bump, cap0: { type: 'round', len: 0.3, n: 2 }, cap1: tipCap === 'point' ? { type: 'point', len: 0.8 } : { type: 'round', len: 0.9, n: 3 }, bend: 0.4 });
    emit(part, hg, typeof zone === 'function' ? zone : zone, HW);
    return hg;
  };
  const st = Hn.style;
  if (st === 'rhino' || st === 'unicorn') {
    const list = st === 'unicorn' ? [[0.42, 1, 0.9]] : [[0.9, 1, 1], ...(Hn.count === 1 ? [] : [[0.72, 0.45, 0.8]])];
    for (const [s, k, kr] of list) {
      const { p, n } = g.at(s, Math.PI / 2), base = p.addScaledVector(n, -r0 * kr * 0.4), L1 = len * k;
      const up = st === 'unicorn' ? n.clone().lerp(hd, 0.3).normalize() : n.clone().multiplyScalar(0.35).add(V3(0, 0.65, 0)).normalize(), back = V3(0, 0, -1);
      // (a rhino's horn sweeps back toward the forehead and tapers concavely, broad over the nose and slender at the
      // tip; its base is longer than it is wide)
      const pts = st === 'unicorn' ? [base, base.clone().addScaledVector(up, L1 * 0.5).addScaledVector(hd, L1 * 0.25), base.clone().addScaledVector(up, L1 * 0.8).addScaledVector(hd, L1 * 0.55)]
        : [base, base.clone().addScaledVector(up, L1 * 0.4).addScaledVector(back, L1 * 0.02), base.clone().addScaledVector(up, L1 * 0.75).addScaledVector(back, L1 * (Hn.curl ?? 0.3) * 0.45), base.clone().addScaledVector(up, L1).addScaledVector(back, L1 * (Hn.curl ?? 0.3))];
      if (st === 'unicorn') horn(pts, (u) => r0 * kr * (1.2 - u), 'horn', (u, a) => 0.12 * Math.sin(a * 2 - u * 30));
      else {
        const rr = (u) => r0 * kr * 1.5 * Math.max(0.06, Math.pow(1 - u, 1.25));
        const hg = loft({ pts, seg: Math.round(12 * det), rad: 2 * Math.round(5 * det + 2), w: (u) => rr(u) * 0.82, ht: (u) => rr(u) * (1.1 - 0.1 * u), hb: (u) => rr(u) * (1.1 - 0.1 * u), up: hd,
          cap0: { type: 'round', len: 0.3, n: 2 }, cap1: { type: 'round', len: 0.8, n: 2 }, bend: 0.4 });
        emit(part, hg, 'horn', HW);
      }
    }
    return;
  }
  for (const side of [1, -1]) {
    const a = Math.PI / 2 - side * (Hn.a ?? 0.55);
    const { p, n } = g.at(Hn.s ?? 0.24, a);
    const base = p.clone().addScaledVector(n, -r0 * 0.5);
    const out = V3(side, 0, 0), up = hu.clone(), back = hd.clone().multiplyScalar(-1), fwd = hd.clone();
    const P = (o, u, b, f = 0) => base.clone().addScaledVector(out, o * len).addScaledVector(up, u * len).addScaledVector(back, b * len).addScaledVector(fwd, f * len);
    const taper = (k = 1) => (u) => r0 * k * Math.max(0.04, 1 - Math.pow(u, 1.15));
    if (st === 'cattle') horn([P(0, 0, 0), P(0.4, 0.04, 0.02), P(0.74, 0.26, -0.04), P(0.84, 0.6, -0.1)], taper());
    else if (st === 'buffalo') {
      horn([P(-0.12, 0.05, 0.05), P(0.3, 0.02, 0.06), P(0.66, -0.14, 0.1), P(0.86, 0.14, 0.04), P(0.8, 0.42, -0.05)], (u) => r0 * (1.7 * (1 - sstep(0, 0.35, u)) + 1) * Math.max(0.05, 1 - u));
    } else if (st === 'ram') {
      // (the curl about as deep as the head, so its lowest turn stays above the jaw; `curlR` sets its radius)
      const turns = Hn.curl ?? 1.7, R0 = len * (Hn.curlR ?? 0.28), pts = [];
      // The curl is built in world axes (back over the crown, down behind the ear, forward past the cheek), so it
      // wraps the ear however the head is pitched.
      const upT = V3(0, 1, 0).applyAxisAngle(V3(0, 0, 1), -side * 0.32), bk = V3(0, 0, -1);
      for (let i = 0; i <= 18; i++) {
        const th = (i / 18) * turns * Math.PI, R = R0 * Math.exp(-0.17 * th);
        pts.push(base.clone().addScaledVector(upT, -R0 + R * Math.cos(th) + R0 * 0.0).addScaledVector(bk, R * Math.sin(th)).addScaledVector(out, (0.12 + 0.28 * i / 18) * len));
      }
      horn(pts, (u) => r0 * 1.45 * Math.max(0.12, 1 - 0.82 * u), 'horn', ridged(1.4));
    } else if (st === 'goat') horn([P(0.02, 0, 0), P(0.06, 0.45, 0.12), P(0.12, 0.75, 0.45), P(0.16, 0.82, 0.85)], taper(1.1), 'horn', ridged(1.2));
    else if (st === 'antelope') horn([P(0, 0, 0), P(0.06, 0.5, 0.32), P(0.1, 0.95, 0.62)], taper(0.85), 'horn', ridged(1));
    else if (st === 'lyre') horn([P(0, 0, 0), P(0.18, 0.35, 0.12), P(0.22, 0.65, 0.3), P(0.1, 0.92, 0.2)], taper(0.8), 'horn', ridged(1));
    else if (st === 'spiral') {
      const pts = [], ax = up.clone().multiplyScalar(0.75).add(back.clone().multiplyScalar(0.45)).add(out.clone().multiplyScalar(0.45)).normalize();
      const e1 = basisFrom(ax, out).u, e2 = new THREE.Vector3().crossVectors(ax, e1);
      for (let i = 0; i <= 20; i++) { const t = i / 20, a2 = t * TAU * (Hn.curl ?? 2.2) * side; pts.push(base.clone().addScaledVector(ax, t * len).addScaledVector(e1, (Math.cos(a2) - 1) * len * 0.09 * (1 - 0.4 * t)).addScaledVector(e2, Math.sin(a2) * len * 0.09 * (1 - 0.4 * t))); }
      horn(pts, taper(0.9));
    } else if (st === 'ossicones') {
      // (upright and leaning a little back, in world axes, so a head held face-down does not tip them over the eyes)
      const Wd = V3(0, 1, 0), Bk = V3(0, 0, -1), O3 = (o, y, z) => base.clone().addScaledVector(out, o * len).addScaledVector(Wd, y * len).addScaledVector(Bk, z * len);
      horn([O3(0, 0, 0), O3(0.05, 0.55, 0.1), O3(0.07, 0.95, 0.16)], (u) => r0 * (1 - 0.25 * u) + r0 * 0.35 * bell(u, 1, 0.3), (u, a2, Pp) => u > 0.8 ? 'mane' : B.paint({ part: 'head', u: 0.2, a: Math.PI / 2, P: Pp }), null, 'round');
    } else if (st === 'pronghorn') {
      // A pronghorn buck's horn: black, rising straight up over the eye, flattened side to side, with a
      // forward-pointing prong half way up and the tip hooked back and in. Built in world axes.
      const Wd = V3(0, 1, 0), Fw = V3(0, 0, 1), O3 = (o, y, z) => base.clone().addScaledVector(out, o * len).addScaledVector(Wd, y * len).addScaledVector(Fw, z * len);
      const main = [O3(0, 0, 0), O3(0.04, 0.4, 0.04), O3(0.06, 0.72, 0.02), O3(0.03, 0.92, -0.1), O3(-0.04, 0.98, -0.2)];
      const mg = loft({ pts: main, seg: Math.round(12 * det), rad: 2 * Math.round(3 * det + 2), w: (u) => r0 * 0.72 * Math.max(0.08, 1 - 0.85 * u), ht: (u) => r0 * (1.35 - 0.9 * sstep(0.3, 0.6, u)) * Math.max(0.1, 1 - 0.7 * u), hb: (u) => r0 * (1.35 - 0.9 * sstep(0.3, 0.6, u)) * Math.max(0.1, 1 - 0.7 * u),
        up: Fw, cap0: { type: 'round', len: 0.3, n: 2 }, cap1: { type: 'point', len: 0.8 }, bend: 0.4 });
      emit(part, mg, 'horn', HW);
      const pb = O3(0.04, 0.44, 0.08);
      horn([pb, O3(0.05, 0.5, 0.2), O3(0.05, 0.56, 0.3)], (q) => r0 * 0.5 * (1 - 0.85 * q));
    } else if (st === 'dagger') {
      // slender, smooth horns rising from the forehead and curving gently back (a mountain goat's)
      horn([P(0.01, 0, 0), P(0.03, 0.5, 0.12), P(0.05, 0.82, 0.32), P(0.06, 0.98, 0.56)], taper(0.95));
    } else if (st === 'whitetail') {
      // A white-tailed deer's main beam curves out and back, then sweeps forward over the brow, with a short brow
      // tine and tall tines rising straight up from the beam.
      const W = (o, y, z) => base.clone().addScaledVector(out, o * len).add(V3(0, y * len, z * len));
      const beam = [W(0, 0, 0), W(0.16, 0.2, -0.12), W(0.36, 0.38, -0.12), W(0.46, 0.5, 0.06), W(0.4, 0.56, 0.3), W(0.22, 0.57, 0.48)];
      horn(beam, (u) => r0 * (1 - 0.55 * u), 'horn', null, 'round');
      const bc = makePath(beam), n = Hn.tines ?? 4;
      for (let i = 0; i < n; i++) {
        const u = i === 0 ? 0.1 : 0.36 + (i - 1) * (0.5 / Math.max(1, n - 1)), b0 = bc.getPointAt(u);
        const tl = len * (i === 0 ? 0.2 : 0.46 - (i - 1) * 0.08), dir = V3(side * 0.06, 1, i === 0 ? 0.3 : 0.12).normalize();
        horn([b0, b0.clone().addScaledVector(dir, tl * 0.55).add(V3(0, 0, tl * 0.04)), b0.clone().addScaledVector(dir, tl)], (uu) => r0 * 0.55 * (1 - 0.88 * uu));
      }
    } else if (st === 'palmate') {
      // Moose antlers: a short, thick beam runs out from the skull to a broad palm that rises outward and back,
      // cupped upward like an open hand, with tines along its outer and back edges and a small brow tine forward.
      // Built in world axes, like the whitetail's (the head is pitched down).
      const Wd = V3(0, 1, 0), Bk = V3(0, 0, -1);
      const e0 = base.clone().addScaledVector(out, 0.2 * len).addScaledVector(Wd, 0.07 * len).addScaledVector(Bk, 0.03 * len);
      horn([base, base.clone().lerp(e0, 0.55).addScaledVector(Wd, 0.015 * len), e0], (u) => r0 * (1.15 - 0.3 * u), 'horn', null, 'round');
      const A = out.clone().multiplyScalar(0.84).addScaledVector(Wd, 0.44).addScaledVector(Bk, 0.3).normalize();
      const Bv = Bk.clone().multiplyScalar(0.84).addScaledVector(Wd, 0.54); Bv.addScaledVector(A, -Bv.dot(A)).normalize();
      const Nn = new THREE.Vector3().crossVectors(A, Bv).normalize(); if (Nn.y < 0) Nn.negate();
      const pal = 0.78 * len, cupK = Hn.cup ?? 0.16;
      const wid = (u) => len * (0.2 + 0.52 * sstep(0, 0.6, u));
      const palm = (u, v) => e0.clone().addScaledVector(A, u * pal).addScaledVector(Bv, (v - 0.32) * wid(u))
        .addScaledVector(Nn, cupK * len * (0.55 * (2 * v - 1) ** 2 + 0.4 * u * u) * sstep(0, 0.35, u));
      sheet(part, { nu: Math.round(7 * det), nv: Math.round(5 * det), f: palm, th: (u) => r0 * 0.7 * (1 - 0.4 * u), zone: 'horn', skin: HW });
      // tines: along the outer edge, then down the back edge; they point out of the edge and curl up out of the cup
      const nT = Hn.tines ?? 8;
      for (let i = 0; i < nT; i++) {
        const t = i / (nT - 1), outer = t < 0.62, uu = outer ? 1 : lerp(1, 0.42, (t - 0.62) / 0.38), vv = outer ? lerp(0.06, 1, t / 0.62) : 1;
        const b0 = palm(uu, vv), edge = (outer ? A.clone().addScaledVector(Bv, (vv - 0.5) * 0.5) : Bv.clone().addScaledVector(A, 0.25)).normalize();
        const dir = edge.addScaledVector(Nn, 0.55).normalize(), tl = len * (0.15 + 0.07 * Math.sin(Math.PI * t));
        horn([b0.clone().addScaledVector(dir, -tl * 0.15), b0.clone().addScaledVector(dir, tl)], (q) => r0 * 0.4 * (1 - 0.88 * q));
      }
      // brow tine: forward and up from the front edge of the palm
      const bf = palm(0.22, 0), bdir = Bk.clone().negate().addScaledVector(out, 0.35).addScaledVector(Wd, 0.6).normalize();
      horn([bf, bf.clone().addScaledVector(bdir, 0.14 * len), bf.clone().addScaledVector(bdir, 0.24 * len).addScaledVector(Wd, 0.04 * len)], (q) => r0 * 0.45 * (1 - 0.85 * q));
    } else if (st === 'antlers') {
      const beam = [P(0, 0, 0), P(0.16, 0.3, 0.2), P(0.3, 0.62, 0.22), P(0.34, 0.88, 0.06), P(0.3, 1.02, -0.12)];
      horn(beam, (u) => r0 * (1 - 0.6 * u), 'horn', null, 'round');
      const bc = makePath(beam);
      const tines = Hn.tines ?? 3;
      for (let i = 0; i < tines; i++) {
        const u = 0.12 + (i / Math.max(1, tines)) * 0.75, b0 = bc.getPointAt(u), tl = len * (i === 0 ? 0.3 : 0.38 - i * 0.03);
        const dir = (i === 0 ? fwd.clone().multiplyScalar(0.9).add(up.clone().multiplyScalar(0.45)) : up.clone().multiplyScalar(0.9).add(fwd.clone().multiplyScalar(0.35)).add(out.clone().multiplyScalar(0.12))).normalize();
        horn([b0, b0.clone().addScaledVector(dir, tl * 0.55).addScaledVector(up, tl * 0.08), b0.clone().addScaledVector(dir, tl)], (uu) => r0 * 0.62 * (1 - 0.9 * uu));
      }
    }
  }
}

function tetraTusks(B, S, L) {
  const T = S.tusks;
  if (!T || T.style === 'none' || !(T.len > 0)) return;
  const g = L.head, hd = L.hd, hu = L.hu, len = T.len * L.H, r0 = (T.thk ?? 0.12) * len, part = B.part('tusks', { group: 'horns' });
  for (const side of [1, -1]) {
    const { p, n } = g.at(T.s ?? 0.82, 1.5 * Math.PI + side * (T.a ?? 0.9));
    const base = p.clone().addScaledVector(n, -r0 * 0.8), out = V3(side * (T.spread ?? 0.25), 0, 0);
    const pts = T.style === 'boar'
      ? [base, base.clone().addScaledVector(n, len * 0.3).addScaledVector(hd, len * 0.1), base.clone().addScaledVector(hu, len * 0.55).addScaledVector(hd, len * 0.2).add(out.clone().multiplyScalar(len)), base.clone().addScaledVector(hu, len * 0.8).addScaledVector(hd, -len * 0.05).add(out.clone().multiplyScalar(len * 1.2))]
      : [base, base.clone().addScaledVector(hu, -len * 0.3).addScaledVector(hd, len * 0.2).add(out.clone().multiplyScalar(len * 0.6)), base.clone().addScaledVector(hu, -len * 0.45).addScaledVector(hd, len * 0.62).add(out.clone().multiplyScalar(len)), base.clone().addScaledVector(hu, -len * (0.3 - (T.curl ?? 0.35))).addScaledVector(hd, len * 0.92).add(out.clone().multiplyScalar(len * 0.9))];
    const tg = loft({ pts, seg: Math.round(10 * B.det), rad: 8, w: (u) => r0 * (1 - 0.75 * u), ht: (u) => r0 * (1 - 0.75 * u), hb: (u) => r0 * (1 - 0.75 * u), cap0: 'flat', cap1: { type: 'round', len: 1, n: 2 }, bend: 0.3 });
    emit(part, tg, 'teeth', B.rig.W(T.style === 'boar' ? 'Jaw' : 'Head'));
  }
}

/** Elephant trunk (or tapir proboscis): ridged sweep with its own bone chain. */
function tetraTrunk(B, S, L) {
  const T = S.trunk;
  if (!T || !(T.len > 0)) return;
  const rig = B.rig, g = L.head, hd = L.hd, hu = L.hu, len = T.len * L.H, r0 = (T.thk ?? 0.2) * L.Lh;
  const fr = g.frame(0.97), base = fr.c.clone().addScaledVector(hu, -0.15 * L.ch).addScaledVector(hd, -0.12 * L.Lh);
  const pts = [base];
  const down = V3(0, -1, 0.08).normalize();
  for (let i = 1; i <= 10; i++) {
    const s = i / 10, d = hd.clone().lerp(down, sstep(0, 0.35, s)).normalize();
    if (s > 0.75) d.lerp(hd, (s - 0.75) * (T.curl ?? 1.4)).normalize();
    const q = pts[i - 1].clone().addScaledVector(d, len / 10); q.y = Math.max(q.y, 0.06 * L.H + r0 * 0.5); pts.push(q);
  }
  const curve = makePath(pts), nb = 5, names = [], us = [];
  for (let i = 0; i < nb; i++) { names.push('Trunk' + (i + 1)); us.push(i / nb); rig.add('Trunk' + (i + 1), i ? 'Trunk' + i : 'Head', curve.getPointAt(i / nb), curve.getPointAt((i + 1) / nb)); }
  const spec = rig.spec(names, us, 0.4);
  const tg = loft({ curve, seg: Math.round(26 * B.det), rad: 2 * Math.round(5 * B.det + 3), w: (u) => r0 * (1 - 0.62 * u), ht: (u) => r0 * (1 - 0.62 * u), hb: (u) => r0 * (1 - 0.62 * u) * 0.92,
    bump: (u, a) => (T.ridges ?? 1) * 0.07 * Math.max(0, Math.sin(u * 70)) * (Math.sin(a) > -0.2 ? 1 : 0.3), cap0: { type: 'round', len: 0.5 }, cap1: { type: 'round', len: 0.45, n: 3 }, bend: 0.4 });
  emit(B.part('trunk', { group: 'head' }), tg, (u, a, P) => u > 0.97 ? 'nose' : B.paint({ part: 'trunk', u, a, P }), (u) => u < 0.08 ? rig.W2('Head', 'Trunk1', u / 0.08) : rig.chain(spec, u));
}

/** Manes: horse/zebra crests as hair sheets along the neck crest; lion ruff as a shaggy collar loft; beards. */
function tetraMane(B, S, L) {
  const M = S.mane;
  // A moose's bell: a flap of hair-covered skin hanging from the throat under the jaw (`bell`, its length × the head's).
  if (S.bell) {
    const th = L.head.at(0.28, -Math.PI / 2), bl = S.bell * L.Lh, bw = bl * 0.22;
    const pts = [th.p.clone().addScaledVector(th.n, -bw * 0.5), th.p.clone().add(V3(0, -bl * 0.5, -bl * 0.06)), th.p.clone().add(V3(0, -bl, -bl * 0.1))];
    emit(B.part('mane', { group: 'mane' }), tube(pts, (u) => bw * (1 - 0.55 * u), 6, 8, { cap1: { type: 'round', len: 0.9, n: 2 }, bump: (u, a) => 0.1 * Math.sin(a * 5 + u * 7) * u }), 'body', B.rig.W('Head'));
  }
  // (a beard is built even without a mane: goat, bison)
  if (!M || (M.style === 'none' && !M.beard)) return;
  const rig = B.rig, det = B.det, U = L.uOf, part = B.part('mane', { group: 'mane' });
  if (M.style === 'horse' || M.style === 'crest') {
    // (`back` carries a crest on along the spine toward the loin, like a boar's bristles)
    const u0 = lerp(lerp(U.chest, U.neckRoot, 0.45), U.loin, M.back || 0), u1 = lerp(U.neck2, U.neckTop, 0.85);
    const hgt = (M.h ?? 0.12) * L.H, skin = (u) => rig.chain(L.axial, lerp(u1, u0, u));
    // a striped coat carries its stripes up into the mane (zebras); other manes are one colour
    const zone = S.pattern === 'stripes' ? (u, v, face, P) => (P && v < 0.86 ? B.paint({ part: 'mane', u, a: 0, P }) : 'mane') : 'mane';
    if (M.style === 'horse') {
      // A horse's mane lies on the neck: from the crest, where it stands up a little, it falls down one side (the
      // right) `h` long, shorter toward the withers and the poll, its ends in uneven locks; thick at the crest.
      const lock = (u) => 0.82 + 0.18 * Math.abs(Math.sin(u * 31 + 2 * Math.sin(u * 7))) + 0.1 * (fbm(u * 11, 1.7, 0.3, 19) - 0.5);
      sheet(part, { nu: Math.round(28 * det), nv: Math.round(6 * det),
        f: (u, v) => {
          const uu = lerp(u1, u0, u), r = Math.max(1e-4, (L.torsoW(uu) + L.torsoHt(uu)) / 2);
          const env = Math.pow(Math.sin(Math.PI * clamp(0.04 + u * 0.98, 0, 1)), 0.35), reach = hgt * env * lock(u);
          const { p, n } = L.torso.at(uu, Math.PI / 2 + (M.fall ?? 1) * v * Math.min(2.2, reach / r));
          return p.addScaledVector(n, hgt * (0.06 + 0.22 * (1 - sstep(0, 0.45, v)) * env));
        },
        th: (u, v) => hgt * 0.2 * (1 - 0.65 * v), skin, zone });
    } else {
      // a short upright crest (zebras, donkeys, giraffes, boars)
      sheet(part, { nu: Math.round(22 * det), nv: 3,
        f: (u, v) => {
          const uu = lerp(u1, u0, u), { p, n } = L.torso.at(uu, Math.PI / 2), env = Math.pow(Math.sin(Math.PI * clamp(u * 1.08, 0, 1)), 0.45);
          return p.addScaledVector(n, -0.2 * hgt).addScaledVector(n, (0.15 + v * env) * hgt * (1 + 0.06 * Math.sin(u * 53) * v));
        },
        th: (u, v) => hgt * 0.24 * (1 - 0.6 * v), skin, zone });
    }
    if (M.forelock !== false && M.style === 'horse') {
      // the forelock: from the poll between the ears down over the forehead, narrowing to its tip between the eyes
      const g = L.head, sA = 0.04, sB = Math.max(sA + 0.1, L.headS.sEye - 0.02);
      sheet(part, { nu: 6, nv: 4,
        f: (u, v) => { const { p, n } = g.at(lerp(sA, sB, u), Math.PI / 2 + (v - 0.5) * lerp(0.9, 0.25, u)); return p.addScaledVector(n, hgt * (0.05 + 0.08 * (1 - u))); },
        th: (u) => hgt * 0.14 * (1 - 0.6 * u), zone: 'mane', skin: rig.W('Head') });
    }
  } else if (M.style === 'lion') {
    // A lion's mane grows from the head itself, just behind the eyes: it frames the face over the crown, round the
    // cheeks and under the throat (its front edge hugs the head there, so the face looks out of it), swells round the
    // neck and sweeps back over the shoulders and down the chest between the forelegs. `size` scales its spread.
    const F = L.face, sF = clamp(L.headS.sEye - 0.06, 0.2, 0.6), sz = M.size ?? 0.9, hd = L.hd, O = L.headO;
    const hW = F.W(sF) * 1.06, hT = (F.top(sF) - F.mid(sF)) * 1.06, hB = (F.mid(sF) - F.chin(sF)) * 1.1, hM = F.mid(sF);
    const R0 = Math.max(L.cw * 1.55, L.ch * 1.55, L.nT * 1.5) * sz;
    const pts = [O.clone().addScaledVector(hd, sF * L.Lh), O.clone().addScaledVector(hd, 0.12 * L.Lh), L.torso.frame(L.uOf.neck2).c,
      L.torso.frame(lerp(L.uOf.neck1, L.uOf.neckRoot, 0.5)).c, L.torso.frame(lerp(L.uOf.neckRoot, L.uOf.chest, 0.4)).c];
    const grow = (u) => sstep(0, 0.42, u), fade = (u) => 1 - 0.35 * sstep(0.7, 1, u);
    const mg = loft({ pts, seg: Math.round(18 * det), rad: 2 * Math.round(9 * det + 3), up: L.hu,
      w: (u) => lerp(hW, R0 * 0.95, grow(u)) * fade(u), ht: (u) => lerp(hT, R0 * 0.92, grow(u)) * fade(u), hb: (u) => lerp(hB, R0 * 1.3, grow(u)) * fade(u),
      oy: (u) => lerp(hM, -R0 * 0.15, grow(u)),
      // locks of hair: a ragged edge round the face, shaggy over the neck
      bump: (u, a) => (0.06 + 0.16 * grow(u)) * ((fbm(Math.cos(a) * 3 + u * 5, Math.sin(a) * 3, u * 4, 11) - 0.45) * 1.4 + 0.35 * Math.sin(a * 11 + u * 9)) + (u < 0.06 ? 0.05 * Math.sin(a * 13) : 0),
      cap0: 'open', cap1: { type: 'round', len: 0.5, n: 3 }, bend: 0.5 });
    // Streaks of hair, a tawny fringe round the face darkening toward the shoulders (`dark`).
    const dark = M.dark ?? 0.65;
    const maneZone = (u, a) => {
      const st = fbm(Math.cos(a) * 5.5 + 3, Math.sin(a) * 5.5, u * 1.3, 23) + 0.12 * (fbm(Math.cos(a) * 18, Math.sin(a) * 18, u * 4, 31) - 0.5);
      if (u < 0.08) return st > 0.5 ? 'mane' : 'body';
      return st > lerp(0.78, 0.48, sstep(0.25, 1, u) * dark) ? 'marking' : 'mane';
    };
    emit(part, mg, maneZone, (u, a, P) => u < 0.2 ? rig.W('Head') : rig.near(P, ['Head', 'Neck2', 'Neck1', 'Chest'], R0 * 1.2));
  }
  if (M.beard) {
    // chin beard (goat, bison): a tapered lock hanging from under the jaw (`beardW`: its width × its length; a
    // bison's is short and broad)
    const j = L.jaw.at(0.72, -Math.PI / 2), bl = M.beard * L.Lh, bw = bl * (M.beardW ?? 0.22);
    const pts = [j.p.clone().addScaledVector(j.n, -bw * 0.6), j.p.clone().add(V3(0, -bl * 0.45, -bl * 0.08)), j.p.clone().add(V3(0, -bl, -bl * 0.18))];
    emit(part, tube(pts, (u) => bw * (1 - 0.75 * u), 6, 8, { cap1: 'point', bump: (u, a) => 0.15 * Math.sin(a * 5 + u * 9) }), 'mane', rig.W('Jaw'));
  }
}

/** Udder with four teats under the rear belly (dairy cattle). */
function tetraUdder(B, S, L) {
  if (!(S.udder > 0)) return;
  const u = lerp(L.uOf.haunch, L.uOf.loin, 0.3), bot = L.torso.at(u, -Math.PI / 2).p, r = S.udder * L.H;
  const c = bot.clone().add(V3(0, -r * 0.35, 0)), part = B.part('udder', { group: 'body' }), W = B.rig.W('Hips');
  emit(part, ellipsoid(c, r * 0.95, r * 0.72, r * 1.15, [0, 0, 1], [0, 1, 0], Math.round(6 * B.det + 2), 2 * Math.round(5 * B.det + 2)), 'skin', W);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const t = c.clone().add(V3(sx * r * 0.42, -r * 0.5, sz * r * 0.5));
    emit(part, tube([t, t.clone().add(V3(0, -r * 0.45, 0))], r * 0.11, 3, 6, { cap1: { type: 'round', len: 0.6, n: 2 } }), 'skin', W);
  }
}

/** Quills / spines (hedgehog, porcupine): cones scattered over the dorsal half of the torso loft and crown. */
function tetraQuills(B, S, L) {
  const Q = S.quills;
  if (!Q) return;
  const rig = B.rig, part = B.part('spines', { group: 'spines' }), U = L.uOf, rnd = mulberry(S.seed ?? 3);
  const len = (Q.len ?? 0.32) * L.D, r = len * (Q.r ?? 0.09), n = Math.round((Q.count ?? 260) * B.det);
  for (let i = 0; i < n; i++) {
    const u = lerp(0.04, U.neckRoot + 0.04, Math.sqrt(rnd())), a = lerp(-0.25, Math.PI + 0.25, rnd());
    const { p, n: nn, t } = L.torso.at(u, a);
    const dir = nn.clone().addScaledVector(t, -(Q.lay ?? 0.85)).normalize();
    spike(part, p.clone().addScaledVector(nn, -len * 0.15), dir, len * lerp(0.7, 1.15, rnd()), r, rnd() > 0.55 ? 'marking' : 'pattern', rig.chain(L.axial, u), 4);
  }
}

/** Where a front mane / cape begins along the torso (u), at height sin(a) round the section. */
function capeEdgeU(S, U, sa) {
  return lerp(U.barrel, U.chest, S.frontMane || 0) - (S.maneSlant || 0) * (sa + 0.2) * (U.chest - U.barrel);
}

/* ════════════════════════════════════════════════════════════════════════════
 *  ELEPHANT — a builder of its own, laid out from an adult bush elephant bull (fractions of its shoulder height U,
 *  3 m) and checked against the species photo, side and front photographs and mounted skeletons:
 *   - body: one loft from the steep rump to the short neck, highest at the withers, the back dipping behind them and
 *     rising a little at the hips (0.9) before the rump falls to the tail; 1.1 long from the point of shoulder to the
 *     point of buttock; a deep chest, the belly line lowest (0.44) just behind the forelegs;
 *   - head and trunk: one loft, so the forehead slopes forward and down into the trunk (one dome, no saddle); the head
 *     carried low, its top level with the shoulders; a small low eye about half way between the ear and the trunk
 *     with the temporal hollow behind it; a pointed lower lip under the trunk; the trunk as wide as the face at its
 *     base, tapering steadily to a two-fingered tip about 0.1 above the ground, with ring folds;
 *   - ears: shells 0.58 tall and 0.43 wide shaped like the map of Africa, hung from a curved root line from above
 *     and behind the eye down to the corner of the mouth and laid back over the neck and shoulder outside the body
 *     (concave toward it), with a rolled top edge and a thickened rim; they fan about that root line;
 *   - legs: pillars (elbow 0.47, carpus 0.2; hip joint 0.7, stifle 0.4 with its fold bulging forward where the leg
 *     meets the belly, hock 0.16), lofted with their feet (round fore, 0.16 across; oval hind), which flare a little
 *     at the ground, with ring folds at the carpus, hock and ankle and broad flat pale toenails (4 fore, 3 hind);
 *   - tusks from skin sheaths beside the trunk base, curving down, forward and up; a tail with a flat black tuft;
 *     grey-brown skin with its creases and folds painted into the coat atlas.
 *  Body heights are remapped between the belly line and the withers and leg heights scale with the legs, so `legLen`
 *  lengthens the legs and keeps the body; `bodyLen`, `headSize`, `earSize` and `muzzleLen` (the trunk) scale their
 *  parts. Bone names, clip names and the clip solver are the tetrapod rig's.
 * ════════════════════════════════════════════════════════════════════════════ */
/** Scales and landmark maps of the elephant builder; also the fields the shared helpers read (painter, skins, clips). */
function eleLayout(S, p) {
  const ref = SPECIES.elephant, legK = Math.sqrt(p.legLen || 1), H = S.H, U = H / legK, D = S.depth * H, floor = H - D;
  const L = { elephant: true, H, U, D, limbs: [] };
  L.kLen = (S.len * H) / (ref.len * U);              // bodyLen
  L.hs = S.headLen / ref.headLen / legK;              // headSize (× 1.3 for calves)
  L.es = (S.ear.len || ref.ear.len) / ref.ear.len;    // earSize (× 1.15 for calves)
  L.ts = S.snout / ref.snout;                         // muzzleLen: the trunk (× 0.8 for calves)
  L.yb = (y) => floor + ((y - 0.425) / 0.575) * D;    // a height of the reference bull's body, between belly line and withers
  L.yl = (y) => (y / 0.425) * floor;                  // a height below its belly line (scales with the legs)
  L.zb = (z) => z * L.kLen * U;
  L.neckK = (S.neckLen / ref.neckLen - 1) * 0.05 * U;   // neckLen: the head a little further forward or back
  const A = V3(0, L.yb(0.8), L.zb(0.62) + L.neckK), R = U * L.hs;
  /** A point of the reference bull's head (z, y; x across), scaled by the head size about the poll. */
  L.hp = (z, y, x = 0) => V3(x * R, A.y + (y - 0.8) * R, A.z + (z - 0.62) * R);
  L.R = R;
  L.Lt = S.len * H; L.zF = L.zb(0.54); L.zB = L.zb(-0.56); L.yR = L.yb(0.73); L.Dr = L.yb(0.73) - L.yb(0.545); L.hw = 0.273 * U;
  L.elbowY = L.yl(0.47); L.nd = V3(0, 0.15, 1).normalize(); L.Lh = 0.4 * R; L.ch = 0.4 * R; L.cw = 0.3 * R;
  return L;
}

/** Torso and neck: one loft through the stations of the reference bull; creates the axial bones. */
function eleTorso(B, S, L) {
  const det = B.det, rig = B.rig, U = L.U;
  // (`arch` raises the back into a convex curve highest over the loin, an Asian elephant's, × U at its highest)
  const arch = S.arch || 0, ARCH = { rump: 0.2, haunch: 0.7, flank: 1, loin: 1, barrel: 0.8, chest: 0.35 };
  // station: name, z, top, bottom, half-width (× U), side narrowing toward the top and toward the belly
  const keys = [
    ['rump', -0.505, 0.665, 0.5, 0.17, 0.72, 0.8],
    ['haunch', -0.37, 0.935, 0.465, 0.236, 0.76, 0.86],
    ['flank', -0.21, 0.925, 0.448, 0.258, 0.66, 0.9],
    ['loin', -0.05, 0.912, 0.432, 0.272, 0.62, 0.92],
    ['barrel', 0.11, 0.952, 0.425, 0.276, 0.6, 0.92],
    ['chest', 0.27, 1.0, 0.435, 0.26, 0.56, 0.88],
    ['shoulder', 0.41, 0.988, 0.46, 0.232, 0.6, 0.86],
    ['neckRoot', 0.515, 0.945, 0.495, 0.2, 0.7, 0.84],
    ['neck1', 0.585, 0.91, 0.53, 0.178, 0.82, 0.86],
    ['neckTop', 0.655, 0.9, 0.55, 0.162, 0.9, 0.9],
  ].map(([n, z, top, bot, w, sT, sB]) => { const t = L.yb(top + arch * (ARCH[n] ?? 0)), b = L.yb(bot), c = lerp(b, t, 0.4); return { n, c: V3(0, c, L.zb(z) + (n === 'neckTop' ? 1 : n === 'neck1' ? 0.5 : 0) * L.neckK), ht: t - c, hb: c - b, w: w * U, sT, sB }; });
  const curve = makePath(keys.map(k => k.c)), ku = knotUs(curve, keys.length);
  keys.forEach((k, i) => { k.u = ku[i]; });
  const Uo = Object.fromEntries(keys.map(k => [k.n, k.u]));
  const pW = prof(keys.map(k => [k.u, k.w])), pHT = prof(keys.map(k => [k.u, k.ht])), pHB = prof(keys.map(k => [k.u, k.hb]));
  const stT = prof(keys.map(k => [k.u, k.sT])), stB = prof(keys.map(k => [k.u, k.sB]));
  // the side narrows over the back and under the belly: widest about 40 % of the way up, a rounded roof over the spine
  const sect = (u, a, x, y, h1, h2) => { const yn = Math.min(1, Math.abs(y) / Math.max(1e-9, y >= 0 ? h1 : h2)); return [x * lerp(1, y >= 0 ? stT(u) : stB(u), sstep(0.04, 0.92, yn)), y]; };
  // surface anatomy (radial factors): the spine along the back, the points of the hips, the shoulder blade and the
  // triceps over the elbow, the hollow of the flank in front of the thigh
  const G = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
  const uSc = lerp(Uo.chest, Uo.shoulder, 0.35), uEl = lerp(Uo.chest, Uo.shoulder, 0.75), uHo = lerp(Uo.haunch, Uo.flank, 0.8);
  const bump = (u, a) => {
    const sa = Math.sin(a), ca = Math.abs(Math.cos(a));
    let f = 0.014 * G(ca, 0, 0.09) * (sa > 0 ? 1 : 0) * sstep(Uo.rump, Uo.haunch, u) * (1 - sstep(Uo.shoulder, Uo.neckRoot, u));
    f += 0.03 * G(u, Uo.haunch, 0.045) * G(ca, 0.66, 0.15) * (sa > 0 ? 1 : 0);
    f += 0.026 * G(u, uSc, 0.06) * G(sa, 0.52, 0.28);
    f += 0.022 * G(u, uEl, 0.05) * G(sa, -0.42, 0.28);
    f -= 0.02 * G(u, uHo, 0.05) * G(sa, 0.02, 0.32);
    return f;
  };
  const g = loft({ curve, seg: Math.round(44 * det), rad: 2 * Math.round(13 * det + 3), w: pW, ht: pHT, hb: pHB, nt: 2.05, nb: 2.3,
    cap0: { type: 'round', len: 0.36, n: 4 }, cap1: { type: 'round', len: 0.6, n: 3 }, bend: 0.85, bump, sect });
  L.torso = g; L.torsoCurve = curve; L.uOf = { ...Uo, neck2: lerp(Uo.neck1, Uo.neckTop, 0.5) };
  L.torsoW = pW; L.torsoHt = pHT; L.torsoHb = pHB;
  const at = (u, bias = 0.25) => { const f = g.frame(u); return f.c.addScaledVector(f.up, bias * pHT(u)); };
  rig.add('Root', null, [0, 0, 0]);
  rig.add('Hips', 'Root', at(Uo.haunch));
  rig.add('Spine1', 'Hips', at(Uo.loin));
  rig.add('Spine2', 'Spine1', at(Uo.barrel));
  rig.add('Chest', 'Spine2', at(Uo.chest));
  rig.add('Neck1', 'Chest', at(Uo.neckRoot, 0.1));
  rig.add('Neck2', 'Neck1', at(L.uOf.neck2, 0));
  L.axial = rig.spec(['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head'], [0, Uo.loin, Uo.barrel, Uo.chest, Uo.neckRoot + 0.02, L.uOf.neck2, Uo.neckTop - 0.01], 0.32);
  return g;
}

/** Leg joints for the clip solver (graviportal: pillars, pad feet touching down at their front edge). */
function eleLimbLayout(B, S, L) {
  const U = L.U, z = L.zb;
  for (const front of [true, false]) for (const side of [1, -1]) {
    const x = side * (front ? 0.14 : 0.145) * U, J = (xx, y, zz, w, d) => ({ p: V3(xx, Math.max(0, y), zz), w: w * U, d: (d ?? w) * U });
    // fore: top of the shoulder blade, shoulder joint, elbow, carpus, pad joint, front edge of the sole
    // hind: hip joint, stifle, hock, pad joint, front edge of the sole
    const joints = front
      ? [J(x * 0.55, L.yb(0.9), z(0.31), 0.05, 0.07), J(x, L.yb(0.655), z(0.455), 0.085, 0.115), J(x, L.yl(0.47), z(0.35), 0.09, 0.11), J(x, L.yl(0.205), z(0.37), 0.078), J(x, L.yl(0.062), z(0.377), 0.079), J(x, 0, z(0.377) + 0.082 * U, 0.082)]
      : [J(x, L.yb(0.7), z(-0.36), 0.1, 0.165), J(x * 1.03, L.yl(0.4), z(-0.322), 0.095, 0.12), J(x, L.yl(0.16), z(-0.35), 0.076, 0.08), J(x, L.yl(0.06), z(-0.341), 0.068, 0.076), J(x, 0, z(-0.341) + 0.081 * U, 0.069)];
    const sfx = side > 0 ? 'L' : 'R', bones = (front ? LIMB_BONES.front : LIMB_BONES.hind).map(n => n + sfx);
    const rj = joints[front ? 1 : 0], reach = Math.max(rj.w, rj.d * 0.7) * 2.4;
    L.limbs.push({ front, side, sfx, st: 'graviportal', kind: 'graviportal', foot: 'pad', footType: 'pad', joints, bones, inf: front ? [1, 2, 1] : [0, 1, 0], reach, pull: 0.55 });
  }
}

/** A leg lofted with its foot through its side-view outline; ring folds, a flat sole, toenails. */
function eleLeg(B, S, L, lm) {
  const det = B.det, rig = B.rig, U = L.U, yb = L.yb, yl = L.yl, J = lm.joints.map(j => j.p), side = lm.side, x = J[1].x;
  // station: height, z (× U), front and back half-depths, half-width (× U)
  const st = lm.front ? [
    [yb(0.88), 0.33, 0.06, 0.065, 0.05], [yb(0.77), 0.395, 0.1, 0.11, 0.078], [yb(0.655), 0.43, 0.115, 0.13, 0.095], [yb(0.555), 0.39, 0.115, 0.135, 0.1],
    [yl(0.47), 0.355, 0.1, 0.135, 0.1], [yl(0.4), 0.36, 0.096, 0.105, 0.096], [yl(0.31), 0.365, 0.088, 0.093, 0.09], [yl(0.245), 0.368, 0.082, 0.085, 0.085],
    [yl(0.205), 0.37, 0.085, 0.085, 0.087], [yl(0.16), 0.372, 0.079, 0.079, 0.08], [yl(0.11), 0.374, 0.075, 0.075, 0.076], [yl(0.07), 0.376, 0.077, 0.077, 0.078],
    [yl(0.03), 0.377, 0.081, 0.081, 0.081], [0, 0.377, 0.082, 0.082, 0.082],
  ] : [
    [yb(0.82), -0.37, 0.1, 0.11, 0.065], [yb(0.7), -0.365, 0.17, 0.19, 0.108], [yb(0.57), -0.355, 0.165, 0.188, 0.112], [yl(0.415), -0.3, 0.13, 0.175, 0.104],
    [yl(0.34), -0.325, 0.102, 0.135, 0.094], [yl(0.27), -0.338, 0.091, 0.108, 0.087], [yl(0.205), -0.344, 0.083, 0.09, 0.082], [yl(0.16), -0.348, 0.08, 0.096, 0.081],
    [yl(0.115), -0.345, 0.075, 0.079, 0.072], [yl(0.07), -0.342, 0.077, 0.08, 0.07], [yl(0.03), -0.341, 0.08, 0.083, 0.07], [0, -0.341, 0.081, 0.083, 0.069],
  ];
  const pts = st.map((s, i) => V3(i === 0 ? x * 0.6 : x, s[0], L.zb(s[1])));
  const curve = makePath(pts), ku = knotUs(curve, pts.length);
  const pF = prof(st.map((s, i) => [ku[i], s[2] * U])), pB = prof(st.map((s, i) => [ku[i], s[3] * U])), pW = prof(st.map((s, i) => [ku[i], s[4] * U]));
  const yAt = prof(st.map((s, i) => [ku[i], s[0]]));
  // rows three times denser on the lower leg, so the ring folds there are real creases
  const uLow = ku[st.findIndex(s => s[0] <= yl(0.27))], NT = 240, cdf = [0];
  for (let i = 1; i <= NT; i++) cdf.push(cdf[i - 1] + ((i - 0.5) / NT >= uLow ? 3.2 : 1));
  const dist = (t) => { const c = t * cdf[NT]; let i = 1; while (i < NT && cdf[i] < c) i++; return (i - 1 + (c - cdf[i - 1]) / Math.max(1e-9, cdf[i] - cdf[i - 1])) / NT; };
  const rings = lm.front ? [0.045, 0.08, 0.115, 0.18, 0.215, 0.25] : [0.045, 0.08, 0.115, 0.135, 0.17, 0.205], sig = 0.0065 * U;
  const bump = (u) => { const y = yAt(u); let f = 0; for (const r of rings) { const d = (y - yl(r)) / sig; if (d * d < 9) f += Math.exp(-d * d); } return -0.04 * f; };
  const g = loft({ curve, seg: Math.round(40 * det), rad: 2 * Math.round(7 * det + 2), dist, w: pW, ht: pF, hb: pB, nt: 2.1, nb: 2.1, up: [0, 0, 1], bump,
    cap0: { type: 'round', len: 0.5, n: 3 }, cap1: 'flat', bend: 0.4, antifold: false });
  // the sole flat on the ground
  for (const q of g.rows[g.main[1]]) q.y = 0;
  if (g.tip1) g.tip1.y = 0;
  lm.grid = g; lm.us = ku;
  // only the top of the shoulder blade / ilium is tucked into the body; the elephant's thigh and upper arm are the
  // outline of the body there (tucked into the narrower rump they pinched)
  lm.tuck = lm.front ? [ku[1], ku[2]] : [ku[0], ku[1]];
  // skin by joint planes; the foot below a level plane at the pad joint, so it stays flat as the leg tilts
  const nb = lm.bones.length, sj = J.slice(0, nb).concat([J[nb - 1].clone().add(V3(0, -0.05 * U, 0))]);
  const h = lm.front ? J[1].y : J[0].y;
  const skin = planeSkin(rig, sj, lm.bones, lm.front ? [0.07 * h, 0.06 * h, 0.035 * h, 0.03 * h] : [0.1 * h, 0.05 * h, 0.03 * h], lm.front ? [-0.3, 0.45] : [-0.25, 0.5], lm.front ? 'Chest' : 'Hips');
  const nm = `leg-${lm.front ? 'front' : 'hind'}-${side > 0 ? 'left' : 'right'}`;
  lm.emitLeg = () => emit(B.part(nm, { group: 'legs' }), g, (u, a, P) => B.paint({ part: P.y < yl(0.1) ? 'foot' : 'leg', u, a, P, front: lm.front, side }), skin);
  // every point of its surface, with its skin weights, for poses that must keep a thick leg above the ground (lying down;
  // a point left out can sink into the ground between the points kept)
  lm.surf = [];
  for (let r = g.main[0]; r <= g.main[1]; r++) for (let j = 0; j < g.R; j++) lm.surf.push({ P: g.rows[r][j].clone(), W: skin(g.us[r], (j / g.R) * TAU, g.rows[r][j]) });
  // broad flat pale toenails round the front edge of the foot: four on the fore feet, three on the hind
  const part = B.part(`foot-${nm.slice(4)}`, { group: 'feet' }), W = rig.W(lm.bones[nb - 1]), yN = 0.025 * U;
  let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (yAt(m) > yN) lo = m; else hi = m; }
  for (const th of lm.front ? [-0.98, -0.33, 0.33, 0.98] : [-0.62, 0, 0.62]) {
    const { p, n } = g.at(lo, Math.PI / 2 - th), nn = V3(n.x, 0, n.z).normalize(), c = p.clone().addScaledVector(nn, -0.003 * U); c.y = yN;
    emit(part, ellipsoid(c, 0.03 * U, 0.023 * U, 0.011 * U, nn, [0, 1, 0], 3, 2 * Math.round(3 * det + 1)), 'hoof', W);
  }
  return g;
}

/** Head and trunk: one loft from the back of the skull over the brow, down the forehead and along the trunk. */
function eleHead(B, S, L) {
  const det = B.det, rig = B.rig, U = L.U, R = L.R, hp = L.hp;
  const head = [[0.6, 0.79], [0.7, 0.8], [0.81, 0.775], [0.905, 0.715], [0.965, 0.635]].map(([z, y]) => hp(z, y)), base = head[4];
  // the trunk hangs from its base (× muzzleLen about the base), its tip a little forward and clear of the ground
  const yMin = 0.06 * L.H;
  const trunk = [[1.0, 0.53], [1.012, 0.42], [1.016, 0.31], [1.012, 0.21], [1.02, 0.135], [1.042, 0.098]].map(([z, y]) => base.clone().lerp(hp(z, y), L.ts));
  for (const q of trunk) if (q.y < yMin) { q.z += (yMin - q.y) * 0.8; q.y = yMin; }
  const path = [...head, ...trunk], curve = makePath(path), ku = knotUs(curve, path.length), uB = ku[4];
  const tOf = (u) => clamp((u - uB) / (1 - uB), 0, 1);
  // head sections at the five head stations: half-width, forehead and underside half-heights (× head scale)
  const hk = [[0.158, 0.13, 0.2], [0.175, 0.178, 0.222], [0.168, 0.165, 0.2], [0.128, 0.117, 0.127], [0.085, 0.084, 0.085]].map(k => k.map(v => v * R));
  const hW = prof(hk.map((k, i) => [ku[i], k[0]])), hT = prof(hk.map((k, i) => [ku[i], k[1]])), hBt = prof(hk.map((k, i) => [ku[i], k[2]]));
  const rTip = 0.026 * R, tr = (t, r0) => lerp(r0, rTip, Math.pow(t, 0.9));
  const W = (u) => u <= uB ? hW(u) : tr(tOf(u), hk[4][0]) * lerp(1, 1.03, sstep(0, 0.1, tOf(u)));
  const HT = (u) => u <= uB ? hT(u) : tr(tOf(u), hk[4][1]);
  const HB = (u) => u <= uB ? hBt(u) : tr(tOf(u), hk[4][2]) * lerp(1, 0.9, sstep(0, 0.1, tOf(u)));
  const NT = prof([[ku[0], 2.2], [ku[1], 2.45], [ku[2], 2.5], [ku[3], 2.45], [uB, 2.05], [1, 2.0]]), NB = prof([[ku[0], 2.2], [ku[2], 2.2], [ku[3], 2.1], [uB, 2.0], [lerp(uB, 1, 0.1), 2.35], [1, 2.3]]);
  // rows: the head, then three a ring fold along the trunk (a crease row between two plain ones)
  const nR = det >= 0.9 ? 16 : 10, Kh = Math.max(8, Math.round(18 * det)), Kt = 3 * nR, K = Kh + Kt;
  const dist = (t) => { const k = t * K; return k <= Kh ? (k / Kh) * uB : uB + ((k - Kh) / Kt) * (1 - uB); };
  // the temporal hollow above and behind the eye; the trunk's ring folds, deeper over its top
  const uF = lerp(ku[2], ku[3], 0.12), dome = S.dome || 0;
  // (`dome`: two domes on the crown either side of a groove down the middle, an Asian elephant's)
  const bump = (u, a) => {
    const sa = Math.sin(a);
    if (u <= uB) {
      const e = Math.atan2(sa, Math.abs(Math.cos(a)));
      const twin = dome ? dome * Math.exp(-(((u - ku[1]) / 0.09) ** 2)) * (Math.exp(-(((e - 1.12) / 0.26) ** 2)) - 0.45 * Math.exp(-(((e - Math.PI / 2) / 0.12) ** 2))) : 0;
      return twin - 0.09 * Math.exp(-(((u - uF) / 0.035) ** 2) - ((e - 0.36) / 0.2) ** 2);
    }
    const t = tOf(u);
    return -0.07 * Math.pow(Math.abs(Math.cos(Math.PI * t * nR)), 12) * (0.45 + 0.55 * Math.max(0, sa)) * sstep(0.04, 0.12, t) * (1 - sstep(0.9, 0.97, t));
  };
  const g = loft({ curve, seg: K, dist, rad: 2 * Math.round(9 * det + 3), w: W, ht: HT, hb: HB, nt: NT, nb: NB, up: [0, 1, 0], bump,
    cap0: { type: 'round', len: 0.7, n: 3 }, cap1: 'flat', bend: 0.25, antifold: false });
  L.trunkTipRest = trunk[trunk.length - 1].clone();
  L.head = g; L.headO = head[0].clone(); L.hd = base.clone().sub(head[0]).normalize(); L.hu = V3(0, 1, 0); L.Lh = head[0].distanceTo(base);
  L.headS = { s0: 0.6, sEye: 0.5, uB, ku };
  rig.add('Head', 'Neck2', hp(0.61, 0.775));
  // trunk bones along the trunk, from its base
  const tcurve = makePath([base, ...trunk]), names = [], tus = [];
  for (let i = 0; i < 5; i++) { names.push('Trunk' + (i + 1)); tus.push(i / 5); rig.add('Trunk' + (i + 1), i ? 'Trunk' + i : 'Head', tcurve.getPointAt(i / 5), tcurve.getPointAt((i + 1) / 5)); }
  const spec = rig.spec(names, tus, 0.4), headW = rig.W('Head');
  const skin = (u) => { const w = sstep(uB - 0.04, uB + 0.06, u); return w <= 0 ? headW : mixW(headW, rig.chain(spec, tOf(u)), w); };
  // two parts sharing the row at the trunk base (the trunk can be hidden; finish blends their normals across it)
  const kb = g.main[0] + Kh, nr = g.rows.length;
  const sub = (k0, k1, tip0, tip1) => ({ rows: g.rows.slice(k0, k1 + 1), us: g.us.slice(k0, k1 + 1), R: g.R, closed: false, tip0, tip1, main: [0, k1 - k0] });
  const uE = lerp(ku[2], ku[3], 0.3);
  const mouth = (u, a) => u > lerp(ku[2], ku[3], 0.85) && u < uB - 0.01 && Math.abs(a - 1.5 * Math.PI) < 0.32;
  emit(B.part('head', { group: 'head' }), sub(0, kb, g.tip0, null), (u, a, P) => mouth(u, a) ? 'mouth' : B.paint({ part: 'head', u, a, P, s0: 0.6 }), skin);
  emit(B.part('trunk', { group: 'head' }), sub(kb, nr - 1, null, g.tip1), (u, a, P) => tOf(u) > 0.995 ? 'nose' : B.paint({ part: 'trunk', u: tOf(u), a, P, rings: nR * 2.5 }), skin);
  // the trunk's two fingers: lips of its tip, front and back
  const tipF = g.frame(1), tPart = B.part('trunk', { group: 'head' }), T5 = rig.W('Trunk5');
  for (const s of [1, -1]) {
    const c = tipF.c.clone().addScaledVector(tipF.up, s * HT(1) * 0.7).addScaledVector(tipF.t, -0.004 * R);
    emit(tPart, ellipsoid(c.addScaledVector(tipF.t, 0.012 * R), 0.011 * R, 0.008 * R, 0.017 * R, tipF.t, tipF.up, 3, 2 * Math.round(3 * det + 1)), (u, a, P) => B.paint({ part: 'trunk', u: 1, a, P }), T5);
  }
  // ── the jaw: short and deep, ending in the pointed lower lip under the trunk; hinged under the ear
  // (its top tucked inside the cheeks and the trunk base; the lip ends just behind and below the trunk)
  const jp = [hp(0.72, 0.64), hp(0.79, 0.6), hp(0.85, 0.574), hp(0.895, 0.552)];
  const jk = [[0.074, 0.03, 0.046], [0.066, 0.028, 0.044], [0.044, 0.02, 0.031], [0.016, 0.01, 0.012]].map(k => k.map(v => v * R));
  const jc = makePath(jp), jku = knotUs(jc, jp.length);
  const jg = loft({ curve: jc, seg: Math.round(12 * det), rad: 2 * Math.round(6 * det + 2), w: prof(jk.map((k, i) => [jku[i], k[0]])), ht: prof(jk.map((k, i) => [jku[i], k[1]])), hb: prof(jk.map((k, i) => [jku[i], k[2]])),
    nt: 1.9, nb: 2.2, up: [0, 1, 0], cap0: { type: 'round', len: 0.6, n: 2 }, cap1: { type: 'round', len: 1.1, n: 2 }, bend: 0.5 });
  rig.add('Jaw', 'Head', hp(0.72, 0.655), jp[3]);
  L.jaw = jg; L.lipRest = jp[3].clone();
  emit(B.part('jaw', { group: 'head' }), jg, (u, a, P) => Math.sin(a) > 0.85 && u > 0.3 && u < 0.78 ? 'mouth' : B.paint({ part: 'jaw', u, a, P, s0: 0.6 }), rig.W('Jaw'));
  // ── small eyes set low on the side of the head, with heavy lids
  const eyeR = 0.0118 * R * (S.eye / SPECIES.elephant.eye);
  L.eyes = [1, -1].map((side) => {
    const dir = V3(side * 0.93, -0.16, 0.33).normalize(), hit = surfaceToward(g, g.frame(uE).c, dir, ku[1], ku[3]);
    return { c: hit.p.clone().addScaledVector(hit.n, -eyeR * 0.45), dir: hit.n.clone().lerp(dir, 0.35).normalize(), side };
  });
  for (const { c, dir } of L.eyes) {
    emit(B.part('eyes', { group: 'head' }), ellipsoid(c, eyeR, eyeR * 0.85, eyeR, dir, V3(0, 1, 0), Math.round(6 * det + 2), 2 * Math.round(5 * det + 2)), (u) => u > 0.86 ? 'pupil' : 'eye', headW);
    if (det >= 0.9) {
      const bas = basisFrom(dir, V3(0, 1, 0)), ring = [];
      for (let i = 0; i < 14; i++) { const t = (i / 14) * TAU; ring.push(c.clone().addScaledVector(dir, eyeR * 0.2).addScaledVector(bas.s, Math.cos(t) * eyeR * 1.0).addScaledVector(bas.u, Math.sin(t) * eyeR * 0.85)); }
      emit(B.part('eyelids', { group: 'head' }), loft({ pts: ring, closed: true, seg: 14, rad: 5, w: eyeR * 0.24, ht: eyeR * 0.24, hb: eyeR * 0.24, up: dir }), 'lid', headW);
    }
  }
  return g;
}

/** Max |x| of the head, jaw and torso near (z, y): what an ear must lie outside of. */
function eleSideX(L) {
  const cell = 0.012 * L.U, m = new Map(), key = (y, z) => `${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (const g of [L.head, L.jaw, L.torso]) for (const row of g.rows) for (const q of row) { const k = key(q.y, q.z); if (Math.abs(q.x) > (m.get(k) || 0)) m.set(k, Math.abs(q.x)); }
  return (y, z) => { const cy = Math.floor(y / cell), cz = Math.floor(z / cell); let b = 0; for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) b = Math.max(b, m.get(`${cy + dy},${cz + dz}`) || 0); return b; };
}

/** Ears: an Africa-shaped shell hung from a curved root line on the side of the head and laid back over the neck and shoulder. */
function eleEars(B, S, L) {
  const det = B.det, rig = B.rig, U = L.U, E = L.es * U, sideX = eleSideX(L);
  // outline (z forward, y up; × ear size) from the top of the root: front edge (the top corner, down the root to its
  // bottom at the corner of the mouth), top edge, back edge (bulging high up, then sweeping down and forward), and the
  // free lower edge from the root to the pointed lobe
  const P = (a) => a.map(([z, y]) => V3(0, y, z));
  const cF = makePath(P([[-0.004, 0.1], [-0.008, 0.055], [0, 0], [0.006, -0.135], [0.01, -0.27]]));
  const cT = makePath(P([[-0.004, 0.1], [-0.11, 0.118], [-0.23, 0.112], [-0.33, 0.08]]));
  const cB = makePath(P([[-0.33, 0.08], [-0.385, 0.015], [-0.402, -0.07], [-0.377, -0.17], [-0.31, -0.27], [-0.2, -0.355], [-0.08, -0.4]]));
  const cL = makePath(P([[0.01, -0.27], [0.004, -0.33], [-0.03, -0.375], [-0.08, -0.4]]));
  const c00 = cF.getPointAt(0), c10 = cB.getPointAt(0), c01 = cF.getPointAt(1), c11 = cB.getPointAt(1);
  const coons = (u, v) => cT.getPointAt(u).multiplyScalar(1 - v).add(cL.getPointAt(u).multiplyScalar(v)).add(cF.getPointAt(v).multiplyScalar(1 - u)).add(cB.getPointAt(v).multiplyScalar(u))
    .sub(c00.clone().multiplyScalar((1 - u) * (1 - v))).sub(c10.clone().multiplyScalar(u * (1 - v))).sub(c01.clone().multiplyScalar((1 - u) * v)).sub(c11.clone().multiplyScalar(u * v));
  const nu = Math.round(16 * det) + 2, nv = Math.round(14 * det) + 2;
  L.earInfo = {};
  for (const side of [1, -1]) {
    const rt = L.hp(0.748, 0.872), rb = L.hp(0.772, 0.61);
    const RT = V3(side * sideX(rt.y, rt.z), rt.y, rt.z), RB = V3(side * sideX(rb.y, rb.z), rb.y, rb.z);
    // the outline laid out on the body: z, y from the outline; x outside the head, neck and shoulder, a little further
    // off toward the free back edge and the lobe, then smoothed so the shell bends evenly (concave toward the body)
    const grid = [], xs = [];
    for (let i = 0; i <= nu; i++) {
      grid.push([]); xs.push([]);
      for (let j = 0; j <= nv; j++) {
        const u = i / nu, v = j / nv, q = coons(u, v), y = RT.y + q.y * E, z = RT.z + q.z * E;
        grid[i].push(V3(0, y, z));
        xs[i].push(sideX(y, z) + U * (0.008 + 0.042 * sstep(0.04, 1, u) + 0.03 * sstep(0.45, 1, v)));
      }
    }
    const K = 3, sm = (a, i, j) => { let s = 0, n = 0; for (let di = -K; di <= K; di++) for (let dj = -K; dj <= K; dj++) { const ii = clamp(i + di, 0, nu), jj = clamp(j + dj, 0, nv); s += a[ii][jj]; n++; } return s / n; };
    const dil = xs.map((row, i) => row.map((_, j) => { let m = 0; for (let di = -K; di <= K; di++) for (let dj = -K; dj <= K; dj++) m = Math.max(m, xs[clamp(i + di, 0, nu)][clamp(j + dj, 0, nv)]); return m; }));
    const xsm = dil.map((row, i) => row.map((_, j) => sm(dil, i, j)));
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv, q = grid[i][j], curl = (1 - sstep(0, 0.14, v)) ** 2;
      // the top margin rolls outward and over; the back margin turns out a little; soft folds run down the ear
      const x = xsm[i][j] + E * (0.026 * curl * Math.pow(Math.sin(Math.PI * clamp(u * 1.08, 0, 1)), 0.6) + 0.02 * sstep(0.8, 1, u) * (1 - 0.5 * v) + 0.009 * Math.sin(TAU * (1.4 * u + 0.6 * v) - 0.5) * sstep(0.15, 0.45, u));
      q.x = side * x; q.y -= E * 0.012 * curl;
    }
    const bone = side > 0 ? 'EarL' : 'EarR', pivot = RT.clone().lerp(RB, 0.5);
    rig.add(bone, 'Head', pivot, grid[Math.round(nu * 0.6)][Math.round(nv * 0.45)]);
    // which face of the sheet looks toward the body (the pinker inner skin)
    const n0 = new THREE.Vector3().crossVectors(grid[nu][Math.round(nv / 2)].clone().sub(grid[0][Math.round(nv / 2)]), grid[Math.round(nu / 2)][nv].clone().sub(grid[Math.round(nu / 2)][0]));
    const inner = n0.x * side < 0 ? 1 : -1;
    sheet(B.part('ears', { group: 'ears' }), { nu, nv, f: (u, v) => grid[Math.round(u * nu)][Math.round(v * nv)].clone(),
      th: (u, v) => E * (0.009 + 0.018 * (1 - sstep(0, 0.14, u)) + 0.009 * Math.max(sstep(0.86, 1, u), sstep(0.88, 1, v), 1 - sstep(0, 0.1, v))),
      zone: (u, v, face) => face === inner && v > 0.13 && u > 0.1 ? 'skin' : B.paint({ part: 'ear', u, a: v * TAU, P: grid[Math.round(u * nu)][Math.round(v * nv)] }),
      skin: (u) => u < 0.14 ? rig.W2('Head', bone, u / 0.14) : rig.W(bone) });
    // what the clips need: the fan axis (the root line, upward) and points along the free edges to keep clear of the body
    const edge = [];
    for (const [u, v] of [[1, 0.1], [1, 0.3], [1, 0.5], [0.85, 0.8], [0.55, 0.95], [0.3, 1], [0.7, 0.05], [0.4, 0.02]]) edge.push(grid[Math.round(u * nu)][Math.round(v * nv)].clone());
    L.earInfo[bone] = { axis: RT.clone().sub(RB).normalize(), pivot, edge, side };
  }
}

/** Tusks from skin sheaths beside the trunk base, curving down, forward and up. */
function eleTusks(B, S, L) {
  const T = S.tusks;
  if (!T || T.style === 'none' || !(T.len > 0)) return;
  const det = B.det, U = L.U, len = T.len * U, r0 = (T.thk ?? 0.064) * len, part = B.part('tusks', { group: 'horns' }), W = B.rig.W('Head');
  // (`curve` is how far the tusk turns up by its tip: below 1, the straighter tusks of a forest elephant, which point
  // down and forward)
  const bendUp = T.curve ?? 1;
  for (const side of [1, -1]) {
    const I0 = L.hp(0.89, 0.65, 0.08 * side), E = L.hp(0.935, 0.6, 0.1 * side);
    const d0 = V3(side * 0.12, -0.9, 0.4).normalize(), d1 = V3(-side * 0.06, 0.5, 0.86).normalize(), N = 10, pts = [I0, E];
    let q = E.clone();
    for (let i = 1; i <= N; i++) { const t = (i - 0.5) / N; q = q.clone().addScaledVector(d0.clone().lerp(d1, bendUp * (sstep(0, 1, t) * 0.7 + t * 0.3)).normalize(), len / N); pts.push(q); }
    const c = makePath(pts), uE = knotUs(c, pts.length)[1];
    emit(part, loft({ curve: c, seg: Math.round(14 * det), rad: 2 * Math.round(4 * det + 2), w: (u) => r0 * (u < uE ? 1.05 : 1 - 0.42 * Math.pow((u - uE) / (1 - uE), 1.6)), ht: (u) => r0 * (u < uE ? 1.05 : 1 - 0.42 * Math.pow((u - uE) / (1 - uE), 1.6)), hb: (u) => r0 * (u < uE ? 1.05 : 1 - 0.42 * Math.pow((u - uE) / (1 - uE), 1.6)),
      cap0: 'flat', cap1: { type: 'round', len: 1.2, n: 3 }, bend: 0.3 }), 'teeth', W);
    // the sheath of skin the tusk leaves the face through, with its folds
    const sg = loft({ pts: [E.clone().addScaledVector(d0, -0.03 * U), E.clone().addScaledVector(d0, 0.042 * U)], seg: Math.round(5 * det + 1), rad: 2 * Math.round(5 * det + 2),
      w: (u) => r0 * lerp(1.6, 1.13, u), ht: (u) => r0 * lerp(1.6, 1.13, u), hb: (u) => r0 * lerp(1.6, 1.13, u), bump: (u) => -0.06 * Math.pow(Math.abs(Math.cos(Math.PI * u * 3)), 8), cap0: 'flat', cap1: 'open', bend: 0 });
    emit(part, sg, (u, a, P) => B.paint({ part: 'head', u: 0.9, a, P }), W);
  }
}

/** Tail: hangs close down the rump, its flat tuft of black bristles at the end. */
function eleTail(B, S, L) {
  const T = S.tail;
  if (!T || T.style === 'none' || !(T.len > 0)) return;
  if (T.style !== 'tuft') return tetraTail(B, S, L);
  const rig = B.rig, det = B.det, U = L.U, len = T.len * U, r0 = (T.thk ?? 0.017) * U;
  const y0 = L.yb(0.705), clearZ = (y) => rearZAt(L, y, 0) - r0 - 0.008 * U;
  const pts = [V3(0, y0 + 0.01 * U, rearZAt(L, y0, 0) + 0.02 * U)];
  for (let i = 1; i <= 8; i++) {
    const t = i / 8, y = y0 - t * len * 0.97, yMin = 0.05 * U, low = Math.max(0, yMin - y);
    pts.push(V3(0, Math.max(y, yMin), Math.min(rearZAt(L, y0, 0) - 0.02 * U - 0.035 * U * Math.sin(Math.PI * Math.min(1, t * 1.6)), y > L.yb(0.5) ? clearZ(y) : Infinity) - low));
  }
  const curve = makePath(pts);
  const g = loft({ curve, seg: Math.round(16 * det), rad: 2 * Math.round(4 * det + 2), w: (u) => r0 * (1 - 0.5 * u), ht: (u) => r0 * (1 - 0.5 * u), hb: (u) => r0 * (1 - 0.5 * u),
    cap0: { type: 'round', len: 0.5, n: 2 }, cap1: { type: 'round', len: 0.7, n: 2 }, bend: 0.4 });
  const nb = T.bones ?? 4, names = [], us = [];
  for (let i = 0; i < nb; i++) { names.push('Tail' + (i + 1)); us.push(i / nb); rig.add('Tail' + (i + 1), i ? 'Tail' + i : 'Hips', curve.getPointAt(i / nb), curve.getPointAt(Math.min(1, (i + 1) / nb))); }
  const spec = rig.spec(names, us, 0.4);
  L.tail = { grid: g, curve, bones: names, len, spec };
  emit(B.part('tail', { group: 'tail' }), g, (u, a, P) => B.paint({ part: 'tail', u, a, P }), (u) => u < 0.06 ? rig.W2('Hips', 'Tail1', u / 0.06) : rig.chain(spec, u));
  // the tuft: stiff black bristles in a flat fan either side of the tip
  const t0 = curve.getPointAt(0.84), t1 = curve.getPointAt(1).clone().add(V3(0, -0.07 * U, -0.004 * U));
  if (t1.y < 0.035 * U) { t1.z -= 0.035 * U - t1.y; t1.y = 0.035 * U; }
  const hg = loft({ pts: [t0, t0.clone().lerp(t1, 0.5), t1], seg: Math.round(8 * det), rad: 2 * Math.round(4 * det + 2), up: [0, 0, -1],
    w: (u) => U * (0.008 + 0.03 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.05))), ht: (u) => U * 0.007 * (1 - 0.5 * u), hb: (u) => U * 0.007 * (1 - 0.5 * u),
    bump: (u, a) => 0.25 * Math.max(0, Math.sin(a * 9 + u * 13)) * u, cap0: { type: 'round', len: 0.5, n: 2 }, cap1: { type: 'round', len: 0.4, n: 2 }, bend: 0.3 });
  emit(B.part('tail', { group: 'tail' }), hg, 'mane', (u, a, P) => rig.near(P, names.slice(-2), 0.06 * U));
}

/** Coat painter: the species' zones, then the folds of an elephant's skin (the fine net of creases between them is drawn
 *  by the coat atlas itself: `crease` in the species preset, see creaseTile). */
function elePainter(S, L) {
  const generic = makePainter(S, L), U = L.U, yFoot = L.yl(0.1), sd = (S.seed ?? 7) | 0, kn = 3 / U;
  // a fold: a narrow wavy band round a part (phase ph), broken where the noise is low
  const fold = (ph, width) => Math.abs(fract(ph) - 0.5) > 0.5 - width;
  return (q) => {
    const zone = generic(q);
    if (zone !== 'body') return zone;
    const { part, P } = q, u = q.u ?? 0, a = q.a ?? 0, n = vnoise(P.x * kn, P.y * kn, P.z * kn, sd + 3);
    switch (part) {
      case 'trunk':
        // ring folds round the trunk, deeper over its top
        return fold(u * (q.rings ?? 40) + 0.7 * (n - 0.5), 0.09) ? (Math.sin(a) > -0.3 ? 'pattern' : 'marking') : zone;
      case 'leg': case 'foot':
        // rings of folds round the legs, the feet a little darker with dust and mud
        if (fold(P.y / (0.028 * U) + 1.6 * (n - 0.5), 0.07) && vnoise(P.x * kn * 3, P.y * kn, P.z * kn * 3, sd + 5) > 0.38) return 'pattern';
        return P.y < yFoot ? 'belly' : zone;
      case 'torso': case 'neck':
        // long upright folds down the flanks behind the shoulder and in front of the thigh
        return Math.abs(Math.sin(a)) < 0.75 && fold(P.z / (0.06 * U) + 2.2 * (n - 0.5), 0.05) && vnoise(P.x * kn, P.y * kn * 0.4, P.z * kn * 2, sd + 7) > 0.56 ? 'marking' : zone;
      default: return zone;
    }
  };
}

/** Builds an elephant (torso, legs, head and trunk, ears, tusks, tail) into B; returns its layout. */
function elephantBuild(B, S, p) {
  const L = eleLayout(S, p);
  eleTorso(B, S, L);
  B.paint = elePainter(S, L);
  eleLimbLayout(B, S, L);
  tetraLimbBones(B, L);
  eleHead(B, S, L);
  if (S.ear && S.ear.style !== 'none') { if (S.ear.style === 'fan') eleEars(B, S, L); else tetraEars(B, S, L); }
  for (const lm of L.limbs) eleLeg(B, S, L, lm);
  // (the limb roots are blended into the body before either is emitted)
  blendLimbRoots(B, S, L);
  for (const lm of L.limbs) lm.emitLeg();
  emit(B.part('body', { group: 'body' }), L.torso, (u, a, P) => B.paint({ part: u > L.uOf.neckRoot ? 'neck' : 'torso', u, a, P }), tetraTorsoSkin(B, L));
  eleTail(B, S, L);
  eleTusks(B, S, L);
  return L;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  MEASURED LAYOUTS
 *  Each body plan is laid out from a measured reference animal (REF, below): the side and top outline of its body and
 *  neck at stations, its joints, and each leg's outline (front and back edges and width) down to the hoof or paw, all
 *  in fractions of its shoulder height U, read off side and front photographs, mounted skeletons and conformation
 *  measurements. The layout is handed to the shared machinery (the torso loft with its surface anatomy, head, ears,
 *  horns, mane and tail, hooves and paws, the coat painter, skinning and every clip), so a species changes its
 *  proportions, never its rig:
 *   - heights above the reference's chest floor (`belly`) stretch with the body's depth, heights below it with the legs,
 *     so `legLen` lengthens the legs and keeps the body (as for the elephant);
 *   - body stations spread along the body with `bodyLen`; the neck and each leg keep their own shape, anchored at the
 *     neck root and at the shoulder or hip joint, and the neck lengthens with `neckLen`;
 *   - body stations are [name, z, top, bottom, half-width, side narrowing toward the top, toward the bottom] (a body is
 *     near level, so its outline is read as heights); neck stations [name, z, y, depth above, depth below, half-width],
 *     square to the neck (a neck is steep);
 *   - joints are [x, y, z, half-width, half-depth]; a hoofed leg's toe is placed from its coronet by the hoof's own shape
 *     (hoofDims), a pad foot's at the front edge of its pad;
 *   - leg stations are [height, z, front half-depth, back half-depth, half-width] from the top of the shoulder blade or
 *     the ilium down to the coronet, paw joint or ankle, where the foot takes over (tetraFoot); a leg lies at its joints'
 *     lateral positions by height. `tuck` lists the stations whose surface the body covers (blendLimbRoots);
 *   - behind the last station the rump reaches back to the point of buttock, `zB` (`rumpForm` shapes it, see
 *     rumpRings).
 *  A species tunes its table with `refLen`, `refDepth`, `refW` (body length, depth and width), `refNeck` and
 *  `foreBulkR` / `hindBulkR` (leg thickness), or gives a table of its own.
 * ════════════════════════════════════════════════════════════════════════════ */
function refLayout(S, p) {
  const R = S.ref, legK = Math.sqrt(p.legLen || 1), H = S.H, U = H / legK, Rb = R.belly;
  const D = (1 - Rb) * U * (S.refDepth ?? 1), floor = H - D;
  const kLen = (p.bodyLen ?? 1) * (S.refLen ?? 1), kW = S.refW ?? 1, kN = (p.neckLen ?? 1) * (S.refNeck ?? 1);
  // a height of the reference: above its chest floor, between floor and withers; below it, a height on the legs
  const Y = (y) => (y >= Rb ? floor + ((y - Rb) / (1 - Rb)) * D : (y / Rb) * floor);
  const Z = (z) => z * kLen * U;
  const body = R.body.map(([n, z, top, bot, w, sT, sB]) => {
    const t = Y(top), b = Y(bot), c = lerp(b, t, R.cAt ?? 0.45);
    return { n, c: V3(0, c, Z(z)), ht: t - c, hb: c - b, w: w * U * kW, st: [sT ?? 0.95, sB ?? 0.9] };
  });
  // the neck keeps its shape, anchored at its root
  const [, z0, y0] = R.neck[0], root = V3(0, Y(y0), Z(z0));
  const neck = R.neck.map(([n, z, y, up, dn, w, sT, sB]) => ({ n, c: V3(0, root.y + (y - y0) * U * kN, root.z + (z - z0) * U * kN), ht: up * U, hb: dn * U, w: w * U * kW, st: [sT ?? 0.96, sB ?? 0.93] }));
  const nRoot = neck[0], nTop = neck[neck.length - 1], n1 = neck[1];
  const nd = nTop.c.clone().sub(nRoot.c).normalize(), nUp = V3(0, nd.z, -nd.y);
  const Ln = nTop.c.distanceTo(nRoot.c), nT = (n1.ht + n1.hb) / 2;
  const hA = S.headAng * DEG, hd = V3(0, -Math.sin(hA), Math.cos(hA)), hu = V3(0, Math.cos(hA), Math.sin(hA));
  const Lh = (S.headLen / legK) * U, face = headFace(S, Lh);
  // the head's half-depth and half-width where it is deepest and widest (sizes for the mane)
  let ch = 0, cw = 0;
  for (let i = 0; i <= 40; i++) { const s = i / 40; ch = Math.max(ch, (face.top(s) - face.chin(s)) / 2); cw = Math.max(cw, face.W(s)); }
  // The head hangs from the neck's end: its centre is the head's joint (the atlas), where the head's measured `join`
  // (a station and a height across its axis) lies. The neck's end is scaled down until it lies inside the head, its
  // rounded cap too, so the poll and the throat are the head's own outline and no collar stands round the skull.
  const [sJ, hJ] = S.headRef.join, headJ = nTop.c.clone();
  const headO = headJ.clone().addScaledVector(hd, -sJ * Lh).addScaledVector(hu, -hJ * Lh * face.ds);
  const inHead = (P) => {
    const v = P.clone().sub(headO), s = v.dot(hd) / Lh, h = v.dot(hu);
    if (s < 0.02 || s > 0.98) return false;
    const m = face.mid(s), dh = h >= m ? face.top(s) - m : m - face.chin(s);
    return (P.x / face.W(s)) ** 2 + ((h - m) / Math.max(1e-9, dh)) ** 2 <= 0.8;
  };
  for (let it = 0, k = 1; it < 24; it++) {
    const r = (nTop.ht + nTop.hb + 2 * nTop.w) / 4;
    let ok = inHead(nTop.c.clone().addScaledVector(nd, 0.62 * r));
    for (let j = 0; j < 16 && ok; j++) { const a = (j / 16) * TAU, sa = Math.sin(a); ok = inHead(nTop.c.clone().addScaledVector(nUp, sa * (sa > 0 ? nTop.ht : nTop.hb)).add(V3(Math.cos(a) * nTop.w, 0, 0))); }
    if (ok) break;
    k = 0.94; nTop.ht *= k; nTop.hb *= k; nTop.w *= k;
  }
  const fJ = R.fore.J, zF = Z(R.zF), zB = Z(R.zB), yR = Y(R.croup), keys = [...body, ...neck];
  const L = { ref: R, U, Y, Z, kLen, kW, H, D, Lt: zF - zB, hw: Math.max(...body.map(k => k.w)), zF, zB, yR, Dr: yR - Y(R.rumpBot),
    keys, nd, nUp, Ln, nT, hd, hu, Lh, ch, cw, face, headJ, headO, elbowY: Y(fJ[2][1]), limbs: [] };
  // landmarks of the shoulder sculpted into the chest wall (tetraTorso): the top of the shoulder blade, the point of
  // shoulder and the point of elbow
  const P2z = (j) => [Z(fJ[1][2]) + (j[2] - fJ[1][2]) * U, Y(j[1])];
  L.shoulderMarks = { scT: P2z(fJ[0]), scJ: P2z(fJ[1]), elb: [P2z(fJ[2])[0] - 0.045 * U, P2z(fJ[2])[1] + 0.03 * U] };
  return L;
}

/** A limb's joints from the reference table (left side = +x), as tetraLimbs and the clips use them. */
function refLimbJoints(S, L, front, side) {
  const leg = front ? L.ref.fore : L.ref.hind, U = L.U, A = leg.J[leg.anchor ?? (front ? 1 : 0)];
  const bulk = (front ? S.foreBulkR : S.hindBulkR) ?? 1;
  const P = (x, y, z) => V3(side * x * U * L.kW, L.Y(y), L.Z(A[2]) + (z - A[2]) * U);
  const kk = leg.prof ? leg.k ?? 1 : 1;
  const joints = leg.J.map(([x, y, z, w, d]) => ({ p: P(x, y, z), w: w * U * bulk * kk, d: (d ?? w) * U * bulk * kk }));
  // (the foot the species is built with, as tetraLimbs chooses it)
  const last = joints[joints.length - 1], foot = (front ? S.foreFoot : S.hindFoot) || S.foot || leg.foot;
  if (foot === 'hoof' || foot === 'cloven') {
    // the toe meets the ground where the hoof wall sloping down from the coronet reaches it
    const hd = hoofDims(S, last.w * 1.05, last.p.y, leg.wall ?? 52);
    joints.push({ p: V3(last.p.x, 0, last.p.z + hd.toe), w: last.w, d: last.w });
  } else if (foot === 'pad') joints.push({ p: V3(last.p.x, 0, last.p.z + padReach(last)), w: last.w, d: last.w });
  return { st: leg.st, foot, joints, ref: leg, kind: leg.st };
}

/** A measured leg's stations (centre, front and back half-depths, half-width) from the top of the limb down. */
function legStations(S, L, lm) {
  const leg = lm.ref, U = L.U, J = lm.joints, A = leg.J[leg.anchor ?? (lm.front ? 1 : 0)];
  const bulk = (lm.front ? S.foreBulkR : S.hindBulkR) ?? 1;
  // lateral position by height, between the joints
  const xs = J.map(j => [j.p.y, j.p.x]);
  const xAt = (y) => { for (let i = 0; i < xs.length - 1; i++) if (y <= xs[i][0] && y >= xs[i + 1][0]) return lerp(xs[i][1], xs[i + 1][1], (xs[i][0] - y) / Math.max(1e-9, xs[i][0] - xs[i + 1][0])); return y > xs[0][0] ? xs[0][1] : xs[xs.length - 1][1]; };
  // stations given outright ([height, z, front, back, width, x]), or along the joints by a shared profile ([segment, t, front,
  // back, width, z offset, fraction of the joints' lateral position]) scaled by the table's thickness `k` and, joint by
  // joint, by `seg` (a lean thigh, a muscular forearm), interpolated between the joints
  const segK = (i, t) => leg.seg ? lerp(leg.seg[i] ?? 1, leg.seg[i + 1] ?? 1, clamp(t, 0, 1)) : 1;
  const rows = leg.leg ? leg.leg.map(([y, z, f, b, w, x]) => ({ y, z, f, b, w, x }))
    : leg.prof.map(([i, t, f, b, w, dz = 0, xf = 1]) => { const a = leg.J[i], c = leg.J[i + 1], k = (leg.k ?? 1) * segK(i, t); return { y: lerp(a[1], c[1], t), z: lerp(a[2], c[2], t) + dz, f: f * k, b: b * k, w: w * k, xf }; });
  return rows.map(({ y, z, f, b, w, x, xf }) => { const yy = L.Y(y); return { c: V3(x !== undefined ? lm.side * x * U * L.kW : xAt(yy) * (xf ?? 1), yy, L.Z(A[2]) + (z - A[2]) * U), f: f * U * bulk, b: b * U * bulk, w: w * U * bulk }; });
}

/** A leg lofted through its measured outline (see MEASURED LAYOUTS); its foot is added by tetraFoot. */
function refLeg(B, S, L, lm, nm) {
  const det = B.det, rig = B.rig, leg = lm.ref, J = lm.joints;
  const st = legStations(S, L, lm);
  const pts = st.map(s => s.c), curve = makePath(pts), ku = knotUs(curve, pts.length);
  const pF = prof(st.map((s, i) => [ku[i], s.f])), pB = prof(st.map((s, i) => [ku[i], s.b])), pW = prof(st.map((s, i) => [ku[i], s.w]));
  const g = loft({ curve, seg: Math.round((16 + 2.4 * pts.length) * det), rad: 2 * Math.round(6 * det + 2), w: pW, ht: pF, hb: pB, nt: leg.nt ?? 2.1, nb: leg.nb ?? 2.1, up: [0, 0, 1],
    cap0: { type: 'round', len: 0.5, n: 3 }, cap1: { type: 'round', len: 0.45, n: 2 }, bend: 0.5 });
  lm.grid = g; lm.us = ku;
  if (leg.tuck) lm.tuck = [ku[leg.tuck[0]], ku[leg.tuck[1]]];
  const nb = lm.bones.length, sj = J.slice(0, nb + 1).map(j => j.p), h = L.Y(L.ref.hind.J[0][1]);
  const skin = lm.front ? planeSkin(rig, sj, lm.bones, leg.blend ? leg.blend.map(b => b * h) : [0.07 * h, 0.05 * h, 0.03 * h, 0.025 * h], [-0.3, 0.45], 'Chest')
    : planeSkin(rig, sj, lm.bones, leg.blend ? leg.blend.map(b => b * h) : [0.11 * h, 0.05 * h, 0.03 * h], leg.hipsTo ?? [-0.25, 0.5]);
  lm.emitLeg = () => emit(B.part(nm, { group: 'legs' }), g, (u, a, P) => B.paint({ part: 'leg', u, a, P, front: lm.front, side: lm.side }), skin);
  // every point of its surface with its skin weights, for poses that keep the legs above the ground (lying down; a point
  // left out can sink into the ground between the points kept)
  lm.surf = [];
  for (let r = 0; r < g.rows.length; r++) for (let j = 0; j < g.R; j++) lm.surf.push({ P: g.rows[r][j].clone(), W: skin(g.us[r], (j / g.R) * TAU, g.rows[r][j]) });
  return g;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  COAT PAINTER — maps (part, u, a, P) to a zone key. Patterns are evaluated in
 *  rest space scaled by body height, so stripes / spots scale with the animal.
 * ════════════════════════════════════════════════════════════════════════════ */
function makePainter(S, L) {
  const pat = S.pattern || 'none', seed = (S.seed ?? 7) | 0, H = L.H;
  const cs = clamp(S.countershade ?? 0.4, 0, 1);
  const k = 1 / (H * (S.patternScale ?? 1));
  const bellyLine = lerp(-1.1, -0.1, cs);
  const legPts = (S.points ?? 0) * L.elbowY, socks = (S.socks ?? 0) * L.elbowY;
  const U = L.uOf, eyeR = S.eye * L.Lh;
  const eyeNear = (P, f) => !!L.eyes && L.eyes.some(e => P.distanceTo(e.c) < f * eyeR);
  const capeEdge = (sa, x, y, z) => capeEdgeU(S, U, sa) + (S.maneRag || 0) * (fbm(x * 5, y * 5, z * 5, seed + 37) - 0.5);
  return (q) => {
    const { part, P } = q, u = q.u ?? 0, a = q.a ?? 0;
    // (the rump behind the last station is placed by its height and side across the section, see rumpRings)
    const [sa, ca] = part === 'torso' && u <= 0 && L.rumpAt ? L.rumpAt(P) : [Math.sin(a), Math.cos(a)];
    const x = P.x * k, y = P.y * k, z = P.z * k;
    if (part === 'lid') return 'lid';
    const torso = part === 'torso' || part === 'neck';
    const head = part === 'head' || part === 'jaw';
    const limb = part === 'leg' || part === 'foot';
    const s0 = q.s0 ?? 0.6;
    let zone = 'body';
    if (torso && sa < bellyLine) zone = 'belly';
    if (part === 'jaw' && cs >= 0.3 && sa < 0.25) zone = 'belly';
    // (pale lower cheeks bounded by a line that rises from the throat at the back of the head to the whisker pads;
    // `cheekFrom`: where it starts to rise)
    if (head && S.cheeks && part === 'head' && Math.abs(ca) > 0.2 && u < s0 + 0.2 && sa < lerp(-0.8, 0.02, sstep(S.cheekFrom ?? 0.18, s0 + 0.12, u))) zone = 'belly';
    if (head && S.muzzle && u > s0 + 0.45 * (1 - s0) * 0 + (S.muzzleS ?? 0.62) * (1 - s0) && (!S.muzzleLow || sa < 0.05)) zone = S.muzzle === 'dark' ? 'marking' : 'belly';
    if (head && S.faceZone) zone = S.faceZone;
    if (head && L.tear) {
      const { from, to, n, w, depth } = L.tear, d = to.clone().sub(from), q = V3(Math.abs(P.x), P.y, P.z);
      const e = q.sub(from.clone().addScaledVector(d, clamp(q.clone().sub(from).dot(d) / d.lengthSq(), 0, 1))), en = e.dot(n);
      if (Math.abs(en) < depth && e.addScaledVector(n, -en).length() < w) return 'marking';
    }
    if (part === 'ear') {
      if (S.earZone) zone = S.earZone;
      if (S.earTip && u > 1 - S.earTip) zone = 'marking';
    }
    if (limb) {
      if (S.legZone && P.y < L.elbowY * 1.02) zone = S.legZone; // lower legs only: the quarter mass stays coat-coloured
      if (P.y < socks) zone = 'belly';
      if (P.y < legPts) zone = 'marking';
    }
    if (part === 'tail' && S.tailTip && u > 1 - S.tailTip) return S.tailTipZone || 'marking';
    if (part === 'tail' && S.tailUnder && sa < -0.3) zone = 'belly';
    if (torso && S.dorsal && sa > 0.975 && u < U.neckRoot + 0.05) zone = 'marking';
    // (the saddle's edge is ragged)
    if (torso && S.saddle) {
      const nz = fbm(x * 6, y * 6, z * 6, seed + 21) - 0.5;
      if (sa > lerp(0.9, 0.35, S.saddle) + 0.35 * nz && u > U.haunch * 0.7 + 0.12 * nz && u < U.neckRoot + 0.06 * nz) zone = 'marking';
    }
    if (torso && S.rumpPatch && u < U.haunch + 0.05 && sa > -0.7 && Math.abs(ca) < 0.7) zone = 'belly';
    // (a bison's cape reaches further back over the hump than at the elbow, with a ragged edge (`maneSlant`,
    // `maneRag`), and its long hair runs down the forearms (`maneLegs`: above this fraction of the elbow height))
    if (torso && S.frontMane && u > capeEdge(sa, x, y, z) && sa < (S.maneTop ?? 2)) zone = 'mane';
    if (limb && S.maneLegs && q.front && P.y > S.maneLegs * L.elbowY + 0.15 * L.elbowY * (fbm(x * 7, y * 7, z * 7, seed + 41) - 0.5)) zone = 'mane';
    if (head && S.frontMane && S.maneHead !== false && part === 'head' && u < s0 + 0.1) zone = 'mane';
    // dense spines painted between the modelled quills: dark bands and cream tips streaked along the body
    // (the hind quarters are part of the leg lofts, so the upper legs carry spines too)
    if (S.spinyBack && ((torso && sa > -0.15 && u < U.neckRoot + 0.06) || (part === 'head' && u < 0.35 && sa > -0.15) || (limb && P.y > L.elbowY + 0.4 * L.D))) return vnoise(x * 44, y * 44, z * 14, seed + 5) > 0.52 ? 'marking' : 'pattern';
    if (torso && S.flankStripe && Math.abs(sa + 0.38) < 0.11 && u > U.haunch && u < U.chest) zone = 'marking';
    // (`throat`: a dark patch under the neck, from the head this fraction of the way down to the root of the neck)
    if (torso && S.throat && u > lerp(U.neckTop, U.neckRoot, S.throat) && sa < -0.35) zone = 'marking';
    // ── patterns
    switch (pat) {
      case 'stripes': { // plains zebra: stripe spacing, rump arcs, leg rings, belly line
        // Black and white bands of about equal width, ~10 cm apart on the barrel. Upright on the barrel,
        // square to the neck on the neck, sweeping into broad arcs round the thigh on the rump, rings on the
        // legs (finer toward the hooves); a dark line runs along the belly; the muzzle is dark.
        const f = S.stripeFreq ?? 12, warp = fbm(x * 1.6, y * 1.6, z * 1.6, seed) - 0.5;
        let ph;
        if (torso) {
          if (sa < -0.93 && u > U.haunch && u < U.chest + 0.04) return 'pattern';
          if (u > U.neckRoot - 0.02) ph = (P.x * L.nd.x + P.y * L.nd.y + P.z * L.nd.z) * k * f * 0.8 + warp * 0.7;
          else {
            const zr = (P.z - (L.zB + 0.12 * L.Lt)) * k, yr = (P.y - (L.yR - 0.75 * L.Dr)) * k;
            const arc = Math.hypot(zr * 1.05, yr) * f * 0.72, bar = z * f;
            ph = lerp(arc, bar, sstep(U.haunch - 0.02, U.loin + 0.06, u)) + warp * 0.9;
            if (sa < bellyLine && sa > -0.93) return Math.sin(TAU * ph) > 0.55 ? 'pattern' : 'body';
          }
        } else if (limb) {
          if (P.y < 0.07 * L.elbowY) return 'pattern';
          const t = clamp(P.y / L.elbowY, 0, 1.4);
          ph = y * f * lerp(2.1, 1.25, Math.min(1, t)) + warp * 0.35;
        } else if (head) {
          if (u > s0 + 0.5 * (1 - s0)) return 'marking';
          ph = u * 16 + (part === 'jaw' ? 0.35 : 0) + Math.abs(ca) * 1.2 + warp * 0.4;
        } else if (part === 'tail') { if (u > 0.8) return 'mane'; ph = u * 8; }
        else if (part === 'ear') return u > 0.72 ? 'pattern' : zone;
        else if (part === 'mane') ph = (P.x * L.nd.x + P.y * L.nd.y + P.z * L.nd.z) * k * f * 0.8 + warp * 0.7;
        if (ph === undefined) return zone;
        return Math.sin(TAU * ph) > (S.stripeGap ?? -0.04) ? 'pattern' : zone === 'belly' ? 'body' : zone;
      }
      case 'tiger': { // narrow, tapering, broken stripes; white cheeks and brows
        // Tigers carry 100+ narrow dark stripes: thick along the spine, tapering to points down the flank,
        // often forked or broken. White belly, inner legs, cheeks and a spot over each eye; ringed tail, black tip.
        if (zone === 'marking') return zone;
        const f = S.stripeFreq ?? 9.5;
        const n1 = fbm(x * 2.3, y * 2.3, z * 2.3, seed) - 0.5, n2 = fbm(x * 7, y * 7, z * 7, seed + 3);
        if (torso) {
          if (sa < -0.62) return zone;
          const along = u > U.neckRoot - 0.02 ? (P.x * L.nd.x + P.y * L.nd.y + P.z * L.nd.z) * k : z;
          // stripes waver down the flank, vary in spacing, split into pairs and break into pieces
          const n3 = fbm(x * 3.5 + 7, y * 3.5, z * 3.5, seed + 11);
          const ph = along * f * (0.85 + 0.3 * n3) + n1 * 2.3 + 0.3 * Math.sin(TAU * (y * 1.2 + n1)) - sa * 0.2;
          // (`stripeW` narrows or widens the stripes)
          const w = lerp(0.06, 0.3, sstep(-0.6, 0.95, sa)) * (0.45 + 1.1 * n2) * (S.stripeW ?? 1);
          const c = 0.5 + 0.5 * Math.cos(TAU * ph);
          const split = n3 > 0.55 && c > 1 - w * 0.35;
          if (c > 1 - w && !split && n2 > 0.27 && n3 > 0.2) return 'pattern';
          return zone;
        }
        if (limb) {
          if (P.y < 0.3 * L.elbowY) return zone;
          if (sa < -0.2 && Math.abs(ca) < 0.6) return 'belly';
          const ph = y * f * 1.25 + n1 * 1.2 + x * 0.6;
          return 0.5 + 0.5 * Math.cos(TAU * ph) > 1 - 0.22 * (0.6 + n2) * (S.stripeW ?? 1) && n2 > 0.32 ? 'pattern' : zone;
        }
        // (`bodyStripes`: stripes on the body and legs only, the face and tail plain, a striped hyena's)
        if (S.bodyStripes && (part === 'head' || part === 'tail')) return zone;
        if (part === 'head') {
          if (eyeNear(P, 2.2) && sa > 0.1) return 'belly';
          if (u > s0 - 0.05 && sa < 0.25) return 'belly';
          if (u < s0 && Math.abs(ca) > 0.4 && sa > -0.5 && Math.cos(TAU * (u * 10 + n1)) > 0.55) return 'pattern';
          if (u < s0 * 0.7 && sa > 0.55 && Math.cos(TAU * (Math.abs(ca) * 4 + n1)) > 0.5) return 'pattern';
          return zone;
        }
        if (part === 'tail') return u > 0.9 || Math.cos(TAU * u * 7) > 0.35 ? 'pattern' : zone;
        if (part === 'ear') return sa > 0 && u > 0.35 ? 'pattern' : zone;
        return zone;
      }
      case 'spots': case 'hyena': { // dense small solid spots (cheetah) / blotches (hyena)
        if (zone === 'marking' || (zone === 'belly' && sa < -0.75)) return zone;
        // (`spotTorso`: spots on the body and neck only, a fallow deer's dapples)
        if (S.spotTorso && !torso) return zone;
        const hy = pat === 'hyena';
        const f = (S.spotFreq ?? (hy ? 10 : 19)) * (head ? (hy ? 1.7 : 2.8) : 1), th = (S.spotSize ?? (hy ? 0.3 : 0.29)) * (head && !hy ? 0.8 : 1);
        if (torso || limb || part === 'tail' || (head && u < s0 + 0.3 * (1 - s0))) {
          if (part === 'tail' && !hy && u > 0.62) return u > 0.93 ? 'belly' : Math.cos(TAU * u * 10) > 0.25 ? 'pattern' : zone;
          if (limb && P.y < (hy ? 0.12 : 0.2) * L.elbowY) return zone;
          const sc = limb ? lerp(1.45, 1, clamp(P.y / L.elbowY, 0, 1)) : 1;
          const wx = hy ? (fbm(x * 4, y * 4, z * 4, seed + 9) - 0.5) * 0.5 : 0;
          const [f1] = worley((x + wx) * f * sc, y * f * sc, (z - wx) * f * sc, seed);
          if (f1 < th * (hy && torso && u > U.neckRoot ? 0.8 : 1)) return 'pattern';
        }
        return zone;
      }
      case 'rosettes': { // small rosettes (broken rings round a darker centre)
        // Body: rosettes ~6 cm across; head, legs, belly and tail base: solid spots; the tail ends in rings.
        if (zone === 'belly' && sa < -0.82) return zone;
        const f = S.spotFreq ?? 11.5, n = fbm(x * 9, y * 9, z * 9, seed + 1);
        if (torso && sa > -0.55) {
          const [f1] = worley(x * f, y * f, z * f, seed);
          if (f1 > 0.22 && f1 < 0.36 && n > 0.36) return 'pattern';
          if (S.rosetteDot && f1 < S.rosetteDot) return 'pattern';
          if (f1 < 0.2) return 'marking';
          return zone;
        }
        if (part === 'tail' && u > 0.7) return Math.cos(TAU * u * 9) > 0.3 || u > 0.95 ? 'pattern' : zone;
        if (torso || limb || (head && u < s0 + 0.3 * (1 - s0)) || part === 'tail') {
          if (limb && P.y < 0.12 * L.elbowY) return zone;
          const g = f * (head ? 2.4 : 1.6), [g1] = worley(x * g, y * g, z * g, seed + 2);
          if (g1 < 0.27) return 'pattern';
        }
        return zone;
      }
      case 'giraffe': { // fine reticulated network of pale lines between polygonal patches
        if (limb && P.y < 0.5 * L.elbowY) return 'belly';
        if (head && u > s0 + 0.1 * (1 - s0)) return 'belly';
        if (torso || limb || head) {
          const neck = torso && u > U.neckRoot;
          const f = (head ? 24 : neck ? 15 : 11) * (S.patchFreq ?? 1) * (limb ? 1.25 : 1);
          const w = (fbm(x * 2.5, y * 2.5, z * 2.5, seed + 5) - 0.5) * 0.4;
          const [f1, f2] = worley(x * f + w, y * f * (neck ? 0.75 : 1), z * f - w, seed);
          return f2 - f1 < (S.netWidth ?? 0.16) * (limb ? 1.3 : 1) ? 'belly' : 'pattern';
        }
        return zone;
      }
      case 'patches': { // Holstein: large ragged black patches, white legs, belly and blaze
        if (limb && P.y < 0.55 * L.elbowY) return 'body';
        if (torso && sa < -0.7) return 'body';
        if (part === 'tail') return u > 0.6 ? 'body' : zone;
        if (head && part === 'head') return u > s0 * 0.55 && Math.abs(ca) < 0.28 && sa > -0.2 ? 'body' : u > s0 + 0.35 * (1 - s0) ? zone : 'pattern';
        const w = (fbm(x * 3.5, y * 3.5, z * 3.5, seed + 4) - 0.5) * 0.55;
        if (fbm(x * 1.5 + w, y * 1.5, z * 1.5 - w, seed, 4) > 0.5) return 'pattern';
        return zone;
      }
      case 'chipmunk': { // five dark back stripes with pale bands, a dark eye stripe framed in pale
        if (torso && u > U.haunch - 0.02 && u < U.chest + 0.02) {
          const th = Math.abs(Math.atan2(ca, sa)), fade = sstep(U.haunch - 0.02, U.haunch + 0.06, u) * (1 - sstep(U.chest - 0.06, U.chest + 0.02, u));
          if (fade > 0.3) {
            if (th < 0.09) return 'marking';
            if (th > 0.42 && th < 0.52) return 'marking';
            if (th > 0.52 && th < 0.66) return 'belly';
            if (th > 0.66 && th < 0.76) return 'marking';
          }
          return zone;
        }
        if (part === 'head' && L.eyes && Math.abs(ca) > 0.35 && u < s0 + 0.25) {
          const e = L.eyes.reduce((m, ee) => (P.distanceTo(ee.c) < P.distanceTo(m.c) ? ee : m));
          const dy = (P.y - e.c.y) / eyeR;
          if (Math.abs(dy) < 0.42 && u < s0 + 0.1) return 'marking';
          if (Math.abs(dy) > 0.6 && Math.abs(dy) < 1.15) return 'belly';
        }
        return zone;
      }
      case 'panda': {
        if (limb) return 'pattern';
        if (part === 'ear') return 'pattern';
        if (torso) {
          // the black saddle runs over the shoulders and joins the forelegs, centred over the shoulder blade of a
          // measured layout
          const fz = (P.z - (L.shoulderMarks ? lerp(L.shoulderMarks.scT[0], L.shoulderMarks.scJ[0], 0.4) : L.zF - 0.3 * L.Lt)) / (0.25 * L.Lt);
          if (Math.abs(fz) < 0.55 - Math.max(0, sa) * 0.12 && u < U.neckRoot + 0.06) return 'pattern';
        }
        // eye patches: drooping teardrops, larger than the eye
        if (head && part === 'head' && L.eyes && L.eyes.some(e => { const dx = P.x - e.c.x, dy = P.y - e.c.y + eyeR * 0.9, dz = P.z - e.c.z; return Math.hypot(dx * 0.85, dy * 0.75, dz) < 3.1 * eyeR; })) return 'pattern';
        return zone === 'belly' ? 'body' : zone;
      }
      case 'raccoon': {
        if (head && part === 'head' && eyeNear(P, 2.9) && u < s0 + 0.3 * (1 - s0)) return 'pattern';
        if (head && part === 'head' && u > s0 + 0.3 * (1 - s0)) return 'belly';
        if (part === 'tail') return u > 0.94 || Math.sin(TAU * u * 5.5) > 0 ? 'pattern' : 'body';
        if (limb && P.y < 0.5 * L.elbowY) return 'pattern';
        return zone;
      }
      case 'skunk': { // striped skunk: a thin stripe up the face; a broad band from the crown splitting into two along the back
        if (head && part === 'head') return sa > 0.2 && (Math.abs(ca) < 0.12 || (u < 0.25 && Math.abs(ca) < 0.4)) && u < s0 + 0.45 * (1 - s0) ? 'pattern' : zone;
        if (torso) {
          if (u > U.chest) return sa > 0.55 ? 'pattern' : zone;
          // (the two stripes part behind the shoulders and run lower down the sides toward the tail)
          const t = clamp((U.chest - u) / Math.max(1e-6, U.chest - U.haunch), 0, 1), c = lerp(0.97, 0.58, t);
          return Math.abs(sa - c) < lerp(0.22, 0.13, t) && u > U.haunch * 0.6 ? 'pattern' : zone;
        }
        return zone;
      }
      case 'badger': {
        if (head) { const ac = Math.abs(ca); return part === 'head' && sa > -0.35 && ac > 0.14 && ac < 0.6 ? 'pattern' : 'belly'; }
        if (part === 'ear') return 'belly';
        if (limb) return 'pattern';
        return zone;
      }
      case 'anteater': {
        if (torso && Math.abs((P.z - L.zF + 0.25 * L.Lt) / L.Lt + (P.y - L.H * 0.6) / L.Lt * 0.9) < 0.05 && sa > -0.6) return 'pattern';
        if (torso && Math.abs((P.z - L.zF + 0.25 * L.Lt) / L.Lt + (P.y - L.H * 0.6) / L.Lt * 0.9) < 0.075 && sa > -0.6) return 'belly';
        // pale forelegs with a black band at the wrist
        if (limb && q.front) return P.y < 0.28 * L.elbowY && P.y > 0.12 * L.elbowY ? 'pattern' : P.y < L.elbowY * 1.05 ? 'belly' : zone;
        return zone;
      }
      case 'tabby': { // mackerel tabby: dorsal line, narrow ribs of stripes, ringed legs and tail, forehead M
        if (zone === 'belly') return zone;
        const n = fbm(x * 3, y * 3, z * 3, seed) - 0.5;
        if (torso) {
          if (sa > 0.94) return 'pattern';
          // (narrow stripes, widest along the back and thinning down the flank, wavering and broken here and there)
          const along = u > U.neckRoot - 0.02 ? (P.x * L.nd.x + P.y * L.nd.y + P.z * L.nd.z) * k : z, n2 = fbm(x * 9 + 4, y * 9, z * 9, seed + 7);
          return sa > -0.45 && n2 > 0.3 && Math.cos(TAU * (along * (S.stripeFreq ?? 15) + n * 1.6 - sa * 0.35)) > 0.62 - 0.12 * Math.max(0, sa) ? 'pattern' : zone;
        }
        if (part === 'tail') return u > 0.92 || Math.cos(TAU * u * 9) > 0.45 ? 'pattern' : zone;
        if (limb) return P.y > 0.2 * L.elbowY && Math.cos(TAU * (y * 14 + n)) > 0.62 && !(sa < -0.2 && Math.abs(ca) < 0.6) ? 'pattern' : zone;
        if (part === 'head') {
          if (u < s0 && sa > 0.5 && Math.cos(TAU * (Math.abs(ca) * 3.2 + u * 2)) > 0.55) return 'pattern';
          if (u < s0 && Math.abs(ca) > 0.6 && sa > -0.4 && Math.cos(TAU * (u * 7 + sa)) > 0.6) return 'pattern';
        }
        return zone;
      }
      default: return zone;
    }
  };
}

/* ════════════════════════════════════════════════════════════════════════════
 *  ZONES, PALETTES & SPECIES
 * ════════════════════════════════════════════════════════════════════════════ */
const BASE = {
  body: '#8a6a4a', belly: '#d9c7a8', marking: '#3a2a1e', pattern: '#22190f', mane: '#3b2a1f',
  skin: '#c98d82', lid: '#2a1d17', hoof: '#3a3230', horn: '#d8c9a6', eye: '#3e2716',
  pupil: '#0c0a09', nose: '#2b2321', mouth: '#6e3434', teeth: '#efe8d8', web: '#4a3c32',
};
const ZONE_ROLES = { body: 'body', belly: 'body', marking: 'body', pattern: 'body', mane: 'body', skin: 'soft', lid: 'soft', hoof: 'keratin', horn: 'keratin', eye: 'eye', pupil: 'pupil', nose: 'soft', mouth: 'soft', teeth: 'keratin', web: 'soft' };
// colour zones and parameter checks, bound to this rig's own zones and params
const { zonesFor, colorwaysFor, normalize, withZones } = bindModule({ BASE, ZONE_ROLES, params: () => params });
const ZONE_LABELS = { body: 'Coat', belly: 'Belly / light coat', marking: 'Markings', pattern: 'Pattern', mane: 'Mane / hair', skin: 'Inner ear / skin', lid: 'Eyelids', hoof: 'Hooves / claws', horn: 'Horns / antlers', eye: 'Iris', pupil: 'Pupil', nose: 'Nose', mouth: 'Mouth', teeth: 'Teeth / tusks', web: 'Webbing' };

function mergeDeep(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && typeof v !== 'function' && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? mergeDeep(a[k], v) : v;
  }
  return out;
}
const pal = (o) => ({ ...BASE, ...o });

/** Defaults shared by every tetrapod (overridden per family, then per species). */
const DEF = {
  H: 1, len: 1, depth: 0.45, rump: 1, withers: 0,
  neckLen: 0.35,
  headAng: 30, headLen: 0.3,
  eye: 0.05, eyeYaw: 52, eyeEl: 16, nose: 'pad', pupil: 'round', face: { brow: 0.6, rim: 0.2, temple: 0.3, cheek: 0.4 },
  ear: { style: 'pointed', len: 0.35, w: 0.5, s: 0.16, a: 0.62, spread: 22, tilt: 12, turn: 22, cup: 0.45 },
  stance: 'digitigrade', tail: { style: 'thin', len: 0.5, thk: 0.03, set: -30 },
  pattern: 'none', countershade: 0.4, palette: pal({}),
};
const UNGULATE = { stance: 'ungulate', marks: { hooks: 0.045, fossa: 0.04, ribs: 0.025, girth: 0.035, breast: 0.06, withers: 0.04 }, quartersBox: 2.2, nose: 'muzzle', pupil: 'bar', eyeYaw: 64, eyeEl: 14, foot: 'cloven', ear: { style: 'pointed', s: 0.08, a: 0.62, spread: 40, tilt: 4, turn: 30 },
  lipDepth: 0.3, face: { brow: 0.9, rim: 0.5, temple: 0.5, cheek: 0.6 } };
const CANID = { stance: 'digitigrade', marks: { hooks: 0.012, fossa: 0.025, ribs: 0.035, girth: 0.04, breast: 0.08, withers: 0.025, scapula: 0.025 }, quartersBox: 2.1, nose: 'pad', whiskerPads: false, claws: 0.9, toes: 4, fang: 0.07, eyeYaw: 34, eyeEl: 22,
  face: { brow: 0.8, temple: 0.6, cheek: 0.7 },
  // (eyes set high and forward at the stop, dark lips)
  lipZone: 'lid', lipInset: 0.1, eyeReach: 0.12,
  ear: { style: 'pointed', len: 0.36, w: 0.62, s: 0.2, a: 0.6, spread: 18, tilt: 10, turn: 18, cup: 0.5 }, tail: { style: 'bushy', len: 0.55, thk: 0.045, set: -55, curl: 15, bush: 0.7 } };
const FELID = { stance: 'digitigrade', marks: { hooks: 0.01, fossa: 0.02, ribs: 0.02, girth: 0.035, breast: 0.05, scapula: 0.07 }, quartersBox: 2.1, nose: 'feline', whiskerPads: true, pupil: 'slit', claws: 0.6, toes: 4, fang: 0.06, eyeYaw: 30, eyeAim: 20, eyeEl: 16, eyeFwd: 0.8,
  face: { brow: 0.7, temple: 0.5, cheek: 0.8 },
  // (eyes at the stop looking forward, whisker pads overhanging a small recessed chin, dark lips)
  eyeReach: 0.06, lipZone: 'lid', lipInset: 0.22, chinN: 2, cheekFrom: 0.3,
  ear: { style: 'feline', len: 0.26, w: 0.56, s: 0.26, a: 0.66, spread: 26, tilt: 6, turn: 12, cup: 0.55 }, tail: { style: 'thin', len: 0.85, thk: 0.035, set: -40, curl: 30, tipCurl: 12 } };
const URSID = { stance: 'plantigrade', marks: { girth: 0.025, breast: 0.04, scapula: 0.03 }, quartersBox: 2.1, nose: 'pad', claws: 1.1, toes: 5, eyeYaw: 32, eye: 0.04, lipZone: 'lid', lipInset: 0.1,
  face: { brow: 0.8, temple: 0.6, cheek: 0.6 },
  ear: { style: 'round', len: 0.2, w: 0.56, s: 0.24, a: 0.78, spread: 28, tilt: 4, turn: 12, cup: 0.5 }, tail: { style: 'thin', len: 0.1, thk: 0.06, set: -40 } };
const RODENT = { stance: 'digitigrade', nose: 'pad', incisors: 0.09, whiskerPads: true, claws: 0.6, toes: 4, eye: 0.11, eyeYaw: 70, crouch: 0.8, face: { brow: 0.3, rim: 0, temple: 0.1, cheek: 0.3 } };

/* ════════════════════════════════════════════════════════════════════════════
 *  REFERENCE ANIMALS  (see MEASURED LAYOUTS)
 *  Fractions of the reference's shoulder height U; z from the middle of the body, + forward; y up from the ground.
 *  body: [name, z, top, bottom, half-width, side narrowing toward the top, toward the bottom]
 *  neck: [name, z, y, depth above, depth below (square to the neck), half-width]
 *  J:    [x, y, z, half-width, half-depth]; leg: [height, z, front half-depth, back half-depth, half-width]
 * ════════════════════════════════════════════════════════════════════════════ */
/** Hoofed legs: the horse's measured outlines along its joints ([segment, t, front, back, half-width, z offset, share of the
 *  joints' lateral position]; segments: shoulder blade, upper arm, forearm, cannon, pastern / thigh, gaskin, cannon,
 *  pastern), scaled by each table's thickness `k`. */
const LEG = {
  foreHoof: [
    [0, 0.08, 0.05, 0.06, 0.04, 0, 0.78], [0, 0.53, 0.08, 0.1, 0.06, -0.02, 0.84], [1, 0.04, 0.12, 0.12, 0.075, -0.07, 0.78], [1, 0.6, 0.105, 0.105, 0.08, -0.04, 0.85],
    [2, 0.02, 0.065, 0.065, 0.07, 0.005, 0.92], [2, 0.25, 0.05, 0.048, 0.045], [2, 0.55, 0.042, 0.04, 0.04], [2, 0.85, 0.032, 0.03, 0.033],
    [3, 0, 0.036, 0.036, 0.036], [3, 0.24, 0.026, 0.03, 0.028], [3, 0.55, 0.023, 0.023, 0.018, -0.009], [3, 0.83, 0.022, 0.025, 0.018, -0.009],
    [4, 0, 0.028, 0.034, 0.025, -0.008], [4, 0.38, 0.02, 0.021, 0.02, -0.006], [4, 0.7, 0.02, 0.02, 0.021, -0.003], [4, 1, 0.024, 0.024, 0.026],
  ],
  hindHoof: [
    [0, -0.62, 0.08, 0.08, 0.06, 0.12, 0.6], [0, 0, 0.15, 0.15, 0.1, 0.01, 0.75], [0, 0.51, 0.165, 0.165, 0.1, -0.05, 0.75], [1, 0, 0.155, 0.155, 0.085, -0.115, 0.78],
    [1, 0.32, 0.115, 0.115, 0.062, -0.063, 0.88], [1, 0.61, 0.085, 0.085, 0.05, -0.042], [1, 0.85, 0.06, 0.065, 0.042, -0.024], [2, 0.02, 0.048, 0.055, 0.04, -0.015],
    [2, 0.22, 0.03, 0.04, 0.03, -0.005], [2, 0.5, 0.022, 0.03, 0.02, -0.005], [2, 0.81, 0.022, 0.029, 0.019, -0.003],
    [3, 0, 0.028, 0.036, 0.026], [3, 0.4, 0.02, 0.021, 0.02], [3, 0.71, 0.02, 0.02, 0.021, -0.003], [3, 1, 0.024, 0.024, 0.026],
  ],
};
/** Digitigrade legs from a lion's (segments: shoulder blade, upper arm, forearm, metacarpus / thigh, shin, metatarsus) and
 *  plantigrade legs from a brown bear's (down to the wrist / ankle, where the sole begins). */
Object.assign(LEG, {
  forePaw: [
    [0, 0.1, 0.05, 0.06, 0.04, 0, 0.78], [0, 0.55, 0.08, 0.1, 0.06, -0.02, 0.84], [1, 0.05, 0.11, 0.12, 0.075, -0.06, 0.8], [1, 0.6, 0.1, 0.11, 0.08, -0.04, 0.86],
    [2, 0.03, 0.07, 0.075, 0.07, 0, 0.92], [2, 0.2, 0.065, 0.06, 0.058], [2, 0.45, 0.055, 0.05, 0.05], [2, 0.75, 0.045, 0.04, 0.043], [2, 0.95, 0.04, 0.036, 0.04],
    [3, 0, 0.038, 0.035, 0.042], [3, 0.5, 0.034, 0.03, 0.045], [3, 1, 0.032, 0.028, 0.048],
  ],
  hindPaw: [
    [0, -0.6, 0.07, 0.07, 0.055, 0.1, 0.6], [0, 0, 0.14, 0.14, 0.095, 0, 0.75], [0, 0.5, 0.15, 0.15, 0.095, -0.05, 0.76], [1, 0, 0.13, 0.14, 0.08, -0.1, 0.8],
    [1, 0.3, 0.09, 0.1, 0.06, -0.06, 0.9], [1, 0.6, 0.065, 0.07, 0.048, -0.035], [1, 0.85, 0.045, 0.05, 0.04, -0.02],
    [2, 0, 0.04, 0.05, 0.036, -0.01], [2, 0.4, 0.03, 0.032, 0.032], [2, 0.8, 0.028, 0.028, 0.034], [2, 1, 0.028, 0.026, 0.038],
  ],
  foreSole: [
    [0, 0.1, 0.06, 0.07, 0.05, 0, 0.78], [0, 0.55, 0.09, 0.11, 0.07, -0.02, 0.84], [1, 0.05, 0.12, 0.13, 0.085, -0.06, 0.8], [1, 0.6, 0.11, 0.12, 0.09, -0.04, 0.86],
    [2, 0.03, 0.085, 0.09, 0.085, 0, 0.92], [2, 0.25, 0.08, 0.075, 0.075], [2, 0.5, 0.07, 0.065, 0.068], [2, 0.75, 0.062, 0.058, 0.062], [2, 1, 0.058, 0.055, 0.06],
  ],
  hindSole: [
    [0, -0.6, 0.08, 0.08, 0.06, 0.1, 0.6], [0, 0, 0.15, 0.15, 0.11, 0, 0.75], [0, 0.5, 0.15, 0.15, 0.11, -0.04, 0.78], [1, 0, 0.12, 0.13, 0.1, -0.06, 0.82],
    [1, 0.35, 0.09, 0.1, 0.085, -0.03], [1, 0.7, 0.07, 0.075, 0.07, -0.015], [1, 1, 0.06, 0.065, 0.062],
  ],
});
const pawFore = (J, k = 1, o = {}) => ({ st: 'digitigrade', foot: 'paw', tuck: [3, 4], J, prof: LEG.forePaw, k, ...o });
const pawHind = (J, k = 1, o = {}) => ({ st: 'digitigrade', foot: 'paw', tuck: [2, 3], J, prof: LEG.hindPaw, k, ...o });
const soleFore = (J, k = 1, o = {}) => ({ st: 'plantigrade', foot: 'sole', tuck: [3, 4], J, prof: LEG.foreSole, k, ...o });
const soleHind = (J, k = 1, o = {}) => ({ st: 'plantigrade', foot: 'sole', tuck: [2, 3], J, prof: LEG.hindSole, k, ...o });
const hoofFore = (J, k = 1, o = {}) => ({ st: 'ungulate', foot: 'hoof', wall: 52, tuck: [3, 4], J, prof: LEG.foreHoof, k, ...o });
const hoofHind = (J, k = 1, o = {}) => ({ st: 'ungulate', foot: 'hoof', wall: 54, tuck: [2, 3], J, prof: LEG.hindHoof, k, ...o });

const REF = {
  // A 1.60 m riding horse (conformation measurements): body 1.03 U from the point of shoulder to the point of buttock,
  // the chest 0.48 U deep (the girth at 0.52), the back dipping 7 cm behind high withers and rising to a rounded croup
  // level with them; a deep, muscular neck rising at about 30-45° (0.36 U deep where it leaves the chest, 0.15 at the
  // throatlatch) with the poll 1.17 U up; elbow at the girth line, knee 0.33, fetlock 0.155, coronet 0.06, pasterns
  // sloping at 55°; hip joint 0.78, stifle 0.55 well forward in the flank, hock 0.39 under the point of buttock. The
  // forearm is 0.11 U deep below the elbow, the knee flat and broad, the cannon a thin bone with the tendons behind it;
  // the gaskin 0.17 U deep, the hock 0.1 with its point standing out behind. Hooves about 0.17 U apart.
  equid: {
    belly: 0.515, len: 1.03, zF: 0.52, zB: -0.51, croup: 0.995, rumpBot: 0.62, fillet: 0.045,
    body: [
      ['rump', -0.42, 0.955, 0.62, 0.15, 0.86, 0.84],
      ['haunch', -0.3, 0.995, 0.585, 0.18, 0.94, 0.88],
      ['flank', -0.17, 0.975, 0.565, 0.182, 0.95, 0.8],
      ['loin', -0.04, 0.958, 0.515, 0.19, 0.95, 0.86],
      ['barrel', 0.11, 0.955, 0.5, 0.198, 0.9, 0.86],
      ['chest', 0.27, 1.0, 0.515, 0.172, 0.76, 0.72],
    ],
    neck: [
      ['neckRoot', 0.445, 0.818, 0.18, 0.18, 0.13, 0.88, 0.8],
      ['neck1', 0.55, 0.9, 0.135, 0.118, 0.098, 0.92, 0.88],
      ['neck2', 0.64, 0.99, 0.105, 0.09, 0.078],
      ['neckTop', 0.72, 1.07, 0.08, 0.068, 0.064],
    ],
    fore: hoofFore([[0.06, 0.95, 0.27, 0.03, 0.05], [0.115, 0.705, 0.475, 0.055, 0.07], [0.12, 0.556, 0.341, 0.058, 0.07], [0.097, 0.329, 0.354, 0.035], [0.09, 0.155, 0.36, 0.025, 0.03], [0.09, 0.062, 0.415, 0.027]]),
    hind: hoofHind([[0.1, 0.78, -0.36, 0.09, 0.12], [0.125, 0.55, -0.215, 0.055, 0.07], [0.098, 0.39, -0.425, 0.04, 0.05], [0.092, 0.158, -0.425, 0.025, 0.03], [0.092, 0.062, -0.365, 0.027]], 1, { seg: [1, 0.94, 1, 1, 1] }),
  },
  // A 1.42 m Holstein cow: body 1.16 U long and 0.24 U wide each side over the rumen, a straight topline from the withers
  // to the hip bones (level with them), the rump sloping a little to the pin bones; the belly hanging to 0.415, the
  // brisket below the elbows; a short thick neck carried forward at 25° with a dewlap below; short legs (knee 0.28,
  // fetlock 0.115) a little thicker than a horse's, upright pasterns and broad cloven hooves.
  bovine: {
    belly: 0.415, len: 1.16, zF: 0.58, zB: -0.58, croup: 1.0, rumpBot: 0.58, fillet: 0.045,
    body: [
      ['rump', -0.5, 0.96, 0.6, 0.125, 0.8, 0.8],
      ['haunch', -0.36, 1.0, 0.54, 0.19, 0.94, 0.86],
      ['flank', -0.2, 0.99, 0.47, 0.215, 0.95, 0.82],
      ['loin', -0.03, 0.98, 0.42, 0.24, 0.95, 0.9],
      ['barrel', 0.14, 0.98, 0.415, 0.235, 0.93, 0.88],
      ['chest', 0.3, 1.0, 0.44, 0.18, 0.72, 0.7],
    ],
    neck: [
      ['neckRoot', 0.5, 0.72, 0.21, 0.22, 0.15, 0.9, 0.8],
      ['neck1', 0.62, 0.765, 0.16, 0.18, 0.12],
      ['neck2', 0.72, 0.805, 0.13, 0.14, 0.1],
      ['neckTop', 0.8, 0.845, 0.1, 0.1, 0.085],
    ],
    fore: hoofFore([[0.06, 0.95, 0.3, 0.03, 0.05], [0.13, 0.65, 0.5, 0.06, 0.07], [0.13, 0.489, 0.379, 0.06, 0.07], [0.1, 0.282, 0.389, 0.035], [0.095, 0.115, 0.395, 0.025, 0.03], [0.095, 0.05, 0.43, 0.027]], 1.12),
    hind: hoofHind([[0.11, 0.72, -0.36, 0.09, 0.12], [0.135, 0.476, -0.24, 0.055, 0.07], [0.1, 0.298, -0.437, 0.04, 0.05], [0.095, 0.115, -0.42, 0.025, 0.03], [0.095, 0.05, -0.385, 0.027]], 1.12, { seg: [1, 0.66, 0.85, 1, 1] }),
  },
  // A 1.8 m bison bull (at the hump): the hump over the shoulders, the back falling to hips at 0.8 U and a small rump; a
  // vast deep chest (floor 0.42); the massive head carried low on a short, deep neck that runs down and forward from the
  // hump; heavy forelegs, lighter hind legs.
  bison: {
    belly: 0.42, len: 1.12, zF: 0.56, zB: -0.56, croup: 0.8, rumpBot: 0.5, fillet: 0.045,
    body: [
      ['rump', -0.48, 0.74, 0.52, 0.11, 0.84, 0.8],
      ['haunch', -0.35, 0.8, 0.48, 0.155, 0.92, 0.86],
      ['flank', -0.2, 0.83, 0.47, 0.18, 0.93, 0.84],
      ['loin', -0.04, 0.875, 0.45, 0.2, 0.93, 0.88],
      ['barrel', 0.12, 0.95, 0.43, 0.215, 0.92, 0.86],
      ['chest', 0.28, 1.0, 0.42, 0.205, 0.9, 0.72],
    ],
    neck: [
      ['neckRoot', 0.46, 0.7, 0.25, 0.22, 0.17, 0.94, 0.82],
      ['neck1', 0.57, 0.64, 0.2, 0.17, 0.15],
      ['neck2', 0.65, 0.6, 0.165, 0.145, 0.13],
      ['neckTop', 0.71, 0.575, 0.135, 0.12, 0.115],
    ],
    fore: hoofFore([[0.06, 0.93, 0.28, 0.03, 0.05], [0.13, 0.62, 0.48, 0.06, 0.07], [0.135, 0.455, 0.36, 0.065, 0.075], [0.1, 0.257, 0.369, 0.038], [0.095, 0.1, 0.375, 0.026, 0.03], [0.095, 0.045, 0.41, 0.028]], 1.25),
    hind: hoofHind([[0.1, 0.62, -0.36, 0.09, 0.11], [0.12, 0.417, -0.25, 0.055, 0.065], [0.095, 0.273, -0.428, 0.04, 0.05], [0.09, 0.1, -0.41, 0.025, 0.03], [0.09, 0.045, -0.38, 0.027]], 1.1, { seg: [1, 0.78, 0.9, 1, 1] }),
  },
  // A 0.95 m white-tailed deer: a short, deep-chested body (floor 0.54) tucked up at the flank, withers and croup level, a
  // slender neck rising at 50°; long slender legs (knee 0.355, fetlock 0.13) with small hooves.
  cervid: {
    belly: 0.54, len: 1.04, zF: 0.52, zB: -0.52, croup: 1.0, rumpBot: 0.64, fillet: 0.04,
    body: [
      ['rump', -0.44, 0.955, 0.66, 0.115, 0.84, 0.82],
      ['haunch', -0.31, 1.0, 0.6, 0.145, 0.94, 0.86],
      ['flank', -0.17, 0.975, 0.6, 0.15, 0.95, 0.78],
      ['loin', -0.03, 0.96, 0.56, 0.16, 0.95, 0.84],
      ['barrel', 0.12, 0.96, 0.54, 0.165, 0.9, 0.82],
      ['chest', 0.28, 1.0, 0.55, 0.135, 0.72, 0.66],
    ],
    neck: [
      ['neckRoot', 0.45, 0.83, 0.16, 0.15, 0.1, 0.88, 0.8],
      ['neck1', 0.55, 0.94, 0.11, 0.1, 0.075],
      ['neck2', 0.63, 1.04, 0.085, 0.08, 0.06],
      ['neckTop', 0.7, 1.13, 0.068, 0.062, 0.05],
    ],
    fore: hoofFore([[0.05, 0.95, 0.29, 0.025, 0.04], [0.1, 0.71, 0.47, 0.045, 0.06], [0.105, 0.567, 0.353, 0.05, 0.06], [0.085, 0.355, 0.369, 0.03], [0.08, 0.13, 0.372, 0.022, 0.026], [0.08, 0.05, 0.41, 0.024]], 0.82),
    hind: hoofHind([[0.09, 0.79, -0.36, 0.08, 0.1], [0.105, 0.585, -0.236, 0.05, 0.06], [0.085, 0.405, -0.442, 0.035, 0.045], [0.08, 0.13, -0.42, 0.022, 0.026], [0.08, 0.05, -0.38, 0.024]], 0.82, { seg: [1, 0.78, 0.92, 1, 1] }),
  },
  // A 1.9 m bull moose: a hump over very high shoulders, the back falling to a lower rump (0.9 U), a short deep body on
  // long legs (floor 0.6), a short thick neck carried forward at 25°.
  moose: {
    belly: 0.6, len: 1.0, zF: 0.5, zB: -0.5, croup: 0.9, rumpBot: 0.66, fillet: 0.04,
    body: [
      ['rump', -0.42, 0.85, 0.68, 0.11, 0.84, 0.82],
      ['haunch', -0.3, 0.9, 0.64, 0.14, 0.93, 0.85],
      ['flank', -0.16, 0.91, 0.62, 0.155, 0.95, 0.8],
      ['loin', -0.02, 0.93, 0.6, 0.165, 0.95, 0.85],
      ['barrel', 0.13, 0.97, 0.59, 0.17, 0.92, 0.84],
      ['chest', 0.28, 1.0, 0.6, 0.15, 0.84, 0.7],
    ],
    neck: [
      ['neckRoot', 0.44, 0.83, 0.16, 0.14, 0.11, 0.9, 0.8],
      ['neck1', 0.55, 0.88, 0.12, 0.11, 0.09],
      ['neck2', 0.63, 0.93, 0.1, 0.09, 0.075],
      ['neckTop', 0.7, 0.98, 0.085, 0.075, 0.065],
    ],
    fore: hoofFore([[0.05, 0.95, 0.29, 0.025, 0.04], [0.1, 0.74, 0.46, 0.045, 0.06], [0.105, 0.577, 0.354, 0.05, 0.06], [0.085, 0.344, 0.37, 0.03], [0.08, 0.13, 0.37, 0.022, 0.026], [0.08, 0.05, 0.41, 0.024]], 0.88),
    hind: hoofHind([[0.09, 0.76, -0.33, 0.08, 0.1], [0.105, 0.554, -0.2, 0.05, 0.06], [0.085, 0.366, -0.42, 0.035, 0.045], [0.08, 0.13, -0.4, 0.022, 0.026], [0.08, 0.05, -0.36, 0.024]], 0.88, { seg: [1, 0.78, 0.92, 1, 1] }),
  },
  // A 0.95 m bighorn ram: a stocky, deep body (floor 0.5) 1.15 U long, a thick neck rising at 40°, strong short legs.
  caprine: {
    belly: 0.5, len: 1.15, zF: 0.575, zB: -0.575, croup: 0.99, rumpBot: 0.6, fillet: 0.045,
    body: [
      ['rump', -0.49, 0.95, 0.62, 0.13, 0.84, 0.82],
      ['haunch', -0.35, 0.99, 0.56, 0.17, 0.94, 0.86],
      ['flank', -0.2, 0.975, 0.53, 0.18, 0.95, 0.82],
      ['loin', -0.04, 0.965, 0.5, 0.19, 0.95, 0.88],
      ['barrel', 0.13, 0.97, 0.49, 0.19, 0.92, 0.86],
      ['chest', 0.3, 1.0, 0.5, 0.155, 0.78, 0.7],
    ],
    neck: [
      ['neckRoot', 0.48, 0.8, 0.17, 0.16, 0.12, 0.9, 0.8],
      ['neck1', 0.58, 0.89, 0.12, 0.115, 0.09],
      ['neck2', 0.66, 0.97, 0.095, 0.09, 0.072],
      ['neckTop', 0.73, 1.04, 0.075, 0.07, 0.06],
    ],
    fore: hoofFore([[0.05, 0.95, 0.31, 0.025, 0.045], [0.11, 0.68, 0.5, 0.05, 0.065], [0.115, 0.508, 0.381, 0.055, 0.065], [0.09, 0.3, 0.39, 0.032], [0.085, 0.12, 0.39, 0.024, 0.028], [0.085, 0.05, 0.42, 0.026]], 1.0),
    hind: hoofHind([[0.1, 0.76, -0.38, 0.085, 0.11], [0.12, 0.539, -0.259, 0.05, 0.065], [0.09, 0.353, -0.46, 0.038, 0.048], [0.085, 0.12, -0.44, 0.024, 0.028], [0.085, 0.05, -0.405, 0.026]], 1.0, { seg: [1, 0.78, 0.92, 1, 1] }),
  },
  // A 1.85 m dromedary (at the withers; the hump is added by `humps`): a short, deep body (0.85 U long, floor 0.58) high on
  // long legs; the neck leaves low on the chest, runs forward and down and curves up to the head; the thigh hangs free
  // below the body with the stifle low (0.48); broad padded feet.
  camelid: {
    belly: 0.58, len: 0.85, zF: 0.42, zB: -0.43, croup: 0.93, rumpBot: 0.64, fillet: 0.035,
    body: [
      ['rump', -0.36, 0.88, 0.66, 0.1, 0.82, 0.8],
      ['haunch', -0.26, 0.93, 0.62, 0.125, 0.92, 0.84],
      ['flank', -0.14, 0.95, 0.6, 0.14, 0.94, 0.8],
      ['loin', -0.02, 0.97, 0.58, 0.15, 0.94, 0.84],
      ['barrel', 0.1, 0.98, 0.575, 0.15, 0.92, 0.84],
      ['chest', 0.23, 1.0, 0.58, 0.13, 0.78, 0.72],
    ],
    neck: [
      ['neckRoot', 0.4, 0.76, 0.14, 0.13, 0.085, 0.9, 0.82],
      ['neck1', 0.56, 0.7, 0.1, 0.095, 0.065],
      ['neck2', 0.71, 0.76, 0.08, 0.075, 0.052],
      ['neckTop', 0.8, 0.9, 0.066, 0.06, 0.045],
    ],
    fore: hoofFore([[0.05, 0.94, 0.22, 0.025, 0.04], [0.1, 0.72, 0.38, 0.045, 0.055], [0.11, 0.556, 0.274, 0.045, 0.055], [0.085, 0.311, 0.3, 0.03], [0.08, 0.1, 0.31, 0.022, 0.026], [0.08, 0.045, 0.36, 0.055, 0.06]], 0.82, { foot: 'pad' }),
    hind: hoofHind([[0.09, 0.72, -0.31, 0.075, 0.095], [0.105, 0.482, -0.199, 0.045, 0.055], [0.085, 0.309, -0.36, 0.033, 0.04], [0.08, 0.1, -0.35, 0.022, 0.026], [0.08, 0.045, -0.31, 0.055, 0.06]], 0.8, { foot: 'pad', tuck: [1, 2], seg: [1, 0.72, 0.88, 1, 1] }),
  },
  // A 1.15 m llama: a level body (floor 0.52) on medium legs, the long neck held nearly upright (70°).
  llama: {
    belly: 0.52, len: 1.0, zF: 0.5, zB: -0.5, croup: 0.98, rumpBot: 0.64, fillet: 0.04,
    body: [
      ['rump', -0.42, 0.93, 0.66, 0.11, 0.84, 0.8],
      ['haunch', -0.3, 0.98, 0.6, 0.14, 0.93, 0.84],
      ['flank', -0.16, 0.97, 0.57, 0.15, 0.95, 0.8],
      ['loin', -0.02, 0.965, 0.53, 0.16, 0.95, 0.84],
      ['barrel', 0.13, 0.97, 0.52, 0.16, 0.92, 0.84],
      ['chest', 0.28, 1.0, 0.54, 0.13, 0.78, 0.72],
    ],
    neck: [
      ['neckRoot', 0.44, 0.88, 0.13, 0.12, 0.085, 0.9, 0.82],
      ['neck1', 0.5, 1.06, 0.09, 0.09, 0.065],
      ['neck2', 0.545, 1.24, 0.075, 0.072, 0.055],
      ['neckTop', 0.58, 1.4, 0.065, 0.062, 0.048],
    ],
    fore: hoofFore([[0.05, 0.95, 0.27, 0.025, 0.04], [0.1, 0.72, 0.44, 0.045, 0.055], [0.105, 0.54, 0.333, 0.045, 0.055], [0.085, 0.305, 0.35, 0.03], [0.08, 0.11, 0.355, 0.022, 0.026], [0.08, 0.045, 0.39, 0.028]], 0.85),
    hind: hoofHind([[0.09, 0.76, -0.34, 0.075, 0.095], [0.105, 0.524, -0.217, 0.045, 0.055], [0.085, 0.329, -0.409, 0.033, 0.04], [0.08, 0.11, -0.4, 0.022, 0.026], [0.08, 0.045, -0.36, 0.028]], 0.85, { seg: [1, 0.75, 0.9, 1, 1] }),
  },
  // A 3 m giraffe (at the withers): a short body (0.62 U) sloping steeply from the withers to a croup at 0.8, its chest
  // floor 0.65 up; the neck rising at 60° from the shoulders, 0.21 U deep at its base; very long slender legs, the forelegs
  // longer (elbow 0.63), the hind stifle tucked to the belly at 0.52 and the hock at 0.33 (any higher and the leg IK
  // cannot reach a planted hoof down into a dip).
  giraffe: {
    belly: 0.6, len: 0.62, zF: 0.31, zB: -0.31, croup: 0.8, rumpBot: 0.62, fillet: 0.03,
    body: [
      ['rump', -0.26, 0.76, 0.62, 0.09, 0.8, 0.8],
      ['haunch', -0.18, 0.8, 0.6, 0.12, 0.9, 0.84],
      ['flank', -0.09, 0.85, 0.6, 0.14, 0.93, 0.8],
      ['loin', 0.0, 0.9, 0.6, 0.155, 0.94, 0.84],
      ['barrel', 0.09, 0.95, 0.595, 0.16, 0.92, 0.84],
      ['chest', 0.18, 1.0, 0.6, 0.14, 0.8, 0.72],
    ],
    neck: [
      ['neckRoot', 0.3, 0.9, 0.105, 0.1, 0.075, 0.9, 0.84],
      ['neck1', 0.41, 1.09, 0.075, 0.072, 0.056],
      ['neck2', 0.52, 1.28, 0.058, 0.056, 0.045],
      ['neckTop', 0.62, 1.46, 0.046, 0.044, 0.037],
    ],
    fore: hoofFore([[0.04, 0.96, 0.17, 0.02, 0.03], [0.08, 0.8, 0.28, 0.035, 0.045], [0.085, 0.634, 0.195, 0.035, 0.045], [0.065, 0.365, 0.215, 0.022], [0.06, 0.1, 0.215, 0.016, 0.019], [0.06, 0.035, 0.245, 0.018]], 0.62, { foot: 'cloven' }),
    hind: hoofHind([[0.075, 0.68, -0.21, 0.06, 0.075], [0.09, 0.52, -0.11, 0.038, 0.045], [0.07, 0.33, -0.3, 0.026, 0.032], [0.06, 0.1, -0.28, 0.016, 0.019], [0.06, 0.035, -0.25, 0.018]], 0.62, { foot: 'cloven', seg: [1, 0.72, 0.9, 1, 1] }),
  },
  // A 0.8 m pig: a long barrel (1.45 U) slung low (floor 0.38), broad shoulders and hams, no visible neck (the jowls run
  // into the shoulders), short stout legs.
  suid: {
    belly: 0.38, len: 1.45, zF: 0.72, zB: -0.72, croup: 1.0, rumpBot: 0.5, fillet: 0.045, rumpForm: { round: 0.62, tail: 0.55, root: 0.7 },
    body: [
      ['rump', -0.62, 0.94, 0.5, 0.15, 0.86, 0.84],
      ['haunch', -0.45, 1.0, 0.44, 0.2, 0.94, 0.88],
      ['flank', -0.25, 1.0, 0.4, 0.21, 0.95, 0.86],
      ['loin', -0.05, 1.0, 0.37, 0.215, 0.95, 0.9],
      ['barrel', 0.17, 0.99, 0.36, 0.21, 0.94, 0.88],
      ['chest', 0.38, 1.0, 0.38, 0.19, 0.86, 0.78],
    ],
    neck: [
      ['neckRoot', 0.55, 0.7, 0.26, 0.26, 0.17, 0.92, 0.84],
      ['neck1', 0.63, 0.7, 0.22, 0.22, 0.15],
      ['neck2', 0.69, 0.69, 0.19, 0.19, 0.13],
      ['neckTop', 0.74, 0.68, 0.16, 0.16, 0.115],
    ],
    fore: hoofFore([[0.07, 0.92, 0.4, 0.035, 0.06], [0.14, 0.62, 0.6, 0.06, 0.08], [0.15, 0.414, 0.481, 0.06, 0.07], [0.12, 0.213, 0.499, 0.035], [0.11, 0.09, 0.51, 0.025, 0.03], [0.11, 0.04, 0.55, 0.028]], 1.3, { foot: 'cloven' }),
    hind: hoofHind([[0.12, 0.7, -0.5, 0.09, 0.12], [0.14, 0.435, -0.379, 0.055, 0.07], [0.11, 0.243, -0.549, 0.04, 0.05], [0.105, 0.09, -0.53, 0.025, 0.03], [0.105, 0.04, -0.5, 0.028]], 1.3, { foot: 'cloven' }),
  },
  // A 0.85 m wild boar: massive forequarters under high withers, the back falling to a narrow, lower rump (0.88 U), a deep
  // chest (floor 0.42), the wedge-shaped head low on a short thick neck; longer legs than a pig's.
  boar: {
    belly: 0.42, len: 1.2, zF: 0.6, zB: -0.6, croup: 0.88, rumpBot: 0.52, fillet: 0.045,
    body: [
      ['rump', -0.52, 0.82, 0.54, 0.11, 0.84, 0.82],
      ['haunch', -0.38, 0.88, 0.5, 0.15, 0.92, 0.86],
      ['flank', -0.22, 0.9, 0.46, 0.17, 0.93, 0.84],
      ['loin', -0.05, 0.93, 0.43, 0.185, 0.93, 0.86],
      ['barrel', 0.13, 0.97, 0.42, 0.19, 0.9, 0.84],
      ['chest', 0.32, 1.0, 0.43, 0.17, 0.8, 0.74],
    ],
    neck: [
      ['neckRoot', 0.5, 0.72, 0.25, 0.24, 0.16, 0.92, 0.84],
      ['neck1', 0.6, 0.7, 0.21, 0.2, 0.14],
      ['neck2', 0.67, 0.67, 0.18, 0.17, 0.12],
      ['neckTop', 0.73, 0.64, 0.15, 0.14, 0.105],
    ],
    fore: hoofFore([[0.06, 0.94, 0.32, 0.03, 0.05], [0.12, 0.66, 0.52, 0.055, 0.07], [0.13, 0.445, 0.402, 0.055, 0.065], [0.1, 0.235, 0.42, 0.032], [0.095, 0.1, 0.425, 0.023, 0.027], [0.095, 0.045, 0.46, 0.025]], 1.05, { foot: 'cloven' }),
    hind: hoofHind([[0.1, 0.68, -0.42, 0.08, 0.1], [0.12, 0.45, -0.3, 0.05, 0.065], [0.095, 0.27, -0.477, 0.036, 0.046], [0.09, 0.1, -0.46, 0.023, 0.027], [0.09, 0.045, -0.425, 0.025]], 1.05, { foot: 'cloven', seg: [1, 0.85, 0.95, 1, 1] }),
  },
  // A 1.7 m white rhino: a long barrel (1.42 U) on short pillar legs (floor 0.42), the hump of the neck rising level with
  // the withers in front of them, the back dipping and the rump rounded; the long head hung low on a short thick neck;
  // three-toed padded feet.
  rhino: {
    belly: 0.42, len: 1.42, zF: 0.7, zB: -0.72, croup: 0.97, rumpBot: 0.55, fillet: 0.05,
    body: [
      ['rump', -0.62, 0.92, 0.55, 0.14, 0.86, 0.84],
      ['haunch', -0.47, 0.97, 0.49, 0.2, 0.94, 0.88],
      ['flank', -0.3, 0.96, 0.45, 0.235, 0.95, 0.86],
      ['loin', -0.1, 0.94, 0.42, 0.25, 0.95, 0.9],
      ['barrel', 0.12, 0.95, 0.41, 0.25, 0.93, 0.88],
      ['chest', 0.34, 1.0, 0.43, 0.21, 0.86, 0.76],
    ],
    neck: [
      ['neckRoot', 0.55, 0.72, 0.28, 0.25, 0.18, 0.92, 0.84],
      ['neck1', 0.66, 0.68, 0.24, 0.2, 0.16],
      ['neck2', 0.75, 0.62, 0.2, 0.17, 0.14],
      ['neckTop', 0.82, 0.57, 0.17, 0.15, 0.125],
    ],
    fore: { st: 'graviportal', foot: 'pad', tuck: [2, 3],
      J: [[0.07, 0.92, 0.36, 0.04, 0.06], [0.15, 0.62, 0.56, 0.07, 0.09], [0.16, 0.42, 0.44, 0.08, 0.09], [0.14, 0.16, 0.47, 0.065, 0.07], [0.14, 0.055, 0.48, 0.075, 0.08]],
      leg: [[0.9, 0.38, 0.06, 0.07, 0.05, 0.07], [0.75, 0.46, 0.1, 0.12, 0.08, 0.1], [0.62, 0.5, 0.12, 0.14, 0.095, 0.12], [0.52, 0.47, 0.12, 0.13, 0.1, 0.13], [0.42, 0.45, 0.1, 0.11, 0.095],
        [0.34, 0.455, 0.085, 0.09, 0.085], [0.26, 0.46, 0.075, 0.08, 0.078], [0.19, 0.465, 0.072, 0.075, 0.075], [0.16, 0.468, 0.075, 0.077, 0.077], [0.11, 0.472, 0.074, 0.076, 0.076], [0.075, 0.476, 0.078, 0.08, 0.08], [0.055, 0.48, 0.082, 0.083, 0.083]] },
    hind: { st: 'graviportal', foot: 'pad', tuck: [2, 3],
      J: [[0.13, 0.72, -0.48, 0.1, 0.13], [0.15, 0.45, -0.36, 0.08, 0.09], [0.13, 0.2, -0.5, 0.065, 0.07], [0.13, 0.055, -0.48, 0.072, 0.08]],
      leg: [[0.88, -0.46, 0.08, 0.08, 0.06, 0.08], [0.72, -0.48, 0.16, 0.17, 0.11, 0.1], [0.58, -0.45, 0.17, 0.17, 0.115, 0.11], [0.45, -0.42, 0.13, 0.15, 0.1, 0.13], [0.36, -0.45, 0.1, 0.11, 0.085],
        [0.27, -0.48, 0.08, 0.09, 0.075], [0.2, -0.495, 0.072, 0.08, 0.07], [0.14, -0.49, 0.068, 0.072, 0.068], [0.09, -0.485, 0.07, 0.073, 0.07], [0.055, -0.48, 0.074, 0.076, 0.073]] },
  },
  // A 1.5 m hippopotamus: a vast barrel 1.75 U long and 0.62 U wide slung low (floor 0.33) on very short, thick legs; the
  // huge head carried level on a short neck as thick as the body.
  hippo: {
    belly: 0.33, len: 1.75, zF: 0.86, zB: -0.88, croup: 1.0, rumpBot: 0.45, fillet: 0.05,
    body: [
      ['rump', -0.76, 0.93, 0.42, 0.18, 0.88, 0.86],
      ['haunch', -0.58, 1.0, 0.37, 0.27, 0.95, 0.9],
      ['flank', -0.36, 1.0, 0.34, 0.3, 0.96, 0.9],
      ['loin', -0.12, 0.99, 0.32, 0.31, 0.96, 0.92],
      ['barrel', 0.14, 0.99, 0.32, 0.31, 0.95, 0.92],
      ['chest', 0.42, 1.0, 0.34, 0.27, 0.9, 0.84],
    ],
    neck: [
      ['neckRoot', 0.68, 0.66, 0.32, 0.3, 0.22, 0.94, 0.88],
      ['neck1', 0.78, 0.66, 0.3, 0.27, 0.2],
      ['neck2', 0.86, 0.65, 0.27, 0.24, 0.185],
      ['neckTop', 0.93, 0.64, 0.24, 0.21, 0.17],
    ],
    fore: { st: 'graviportal', foot: 'pad', tuck: [2, 3],
      J: [[0.1, 0.9, 0.45, 0.05, 0.07], [0.2, 0.55, 0.7, 0.08, 0.1], [0.21, 0.36, 0.6, 0.08, 0.09], [0.19, 0.14, 0.62, 0.07, 0.075], [0.19, 0.05, 0.63, 0.07, 0.075]],
      leg: [[0.88, 0.48, 0.08, 0.09, 0.06, 0.12], [0.72, 0.6, 0.13, 0.15, 0.1, 0.15], [0.55, 0.65, 0.15, 0.17, 0.11, 0.17], [0.44, 0.62, 0.13, 0.14, 0.11, 0.19], [0.36, 0.6, 0.11, 0.11, 0.1],
        [0.28, 0.61, 0.09, 0.09, 0.09], [0.2, 0.615, 0.08, 0.08, 0.08], [0.14, 0.62, 0.075, 0.077, 0.077], [0.09, 0.625, 0.074, 0.076, 0.076], [0.05, 0.63, 0.076, 0.078, 0.078]] },
    hind: { st: 'graviportal', foot: 'pad', tuck: [2, 3],
      J: [[0.18, 0.7, -0.6, 0.1, 0.13], [0.2, 0.38, -0.48, 0.08, 0.09], [0.18, 0.16, -0.62, 0.065, 0.07], [0.18, 0.05, -0.6, 0.07, 0.075]],
      leg: [[0.86, -0.58, 0.09, 0.09, 0.07, 0.12], [0.7, -0.6, 0.18, 0.19, 0.12, 0.15], [0.55, -0.57, 0.19, 0.19, 0.13, 0.17], [0.42, -0.55, 0.15, 0.16, 0.12, 0.19], [0.32, -0.57, 0.11, 0.12, 0.095],
        [0.23, -0.6, 0.085, 0.09, 0.08], [0.16, -0.62, 0.075, 0.08, 0.072], [0.1, -0.61, 0.072, 0.075, 0.072], [0.05, -0.6, 0.074, 0.076, 0.074]] },
  },
  // A 1.15 m lion: a long body (1.16 U) with a deep chest (floor 0.48) tucked up at the flank, the shoulder blades high,
  // the back level to a rounded croup; a thick neck carried forward; massive forearms (0.14 U deep below the elbow) on
  // low elbows, a long forearm to a low wrist (0.17) and broad paws; the hock low (0.19) on a long, sloping metatarsus.
  felid: {
    belly: 0.48, len: 1.16, zF: 0.58, zB: -0.58, croup: 0.96, rumpBot: 0.6, fillet: 0.045,
    body: [
      ['rump', -0.5, 0.92, 0.62, 0.12, 0.84, 0.82],
      ['haunch', -0.37, 0.96, 0.57, 0.16, 0.93, 0.84],
      ['flank', -0.22, 0.94, 0.565, 0.155, 0.95, 0.78],
      ['loin', -0.06, 0.93, 0.525, 0.165, 0.95, 0.82],
      ['barrel', 0.12, 0.94, 0.485, 0.175, 0.92, 0.82],
      ['chest', 0.3, 1.0, 0.47, 0.155, 0.74, 0.68],
    ],
    neck: [
      ['neckRoot', 0.47, 0.78, 0.19, 0.18, 0.13, 0.9, 0.8],
      ['neck1', 0.58, 0.82, 0.15, 0.14, 0.11],
      ['neck2', 0.67, 0.85, 0.12, 0.11, 0.095],
      ['neckTop', 0.74, 0.87, 0.1, 0.09, 0.085],
    ],
    fore: pawFore([[0.06, 0.94, 0.28, 0.03, 0.05], [0.13, 0.68, 0.46, 0.06, 0.07], [0.14, 0.419, 0.337, 0.065, 0.07], [0.11, 0.168, 0.372, 0.042, 0.04], [0.105, 0.045, 0.43, 0.06, 0.04], [0.105, 0.012, 0.52, 0.03, 0.012]], 1, { seg: [1, 1, 1.12, 1.18, 1.15, 1] }),
    hind: pawHind([[0.11, 0.74, -0.38, 0.09, 0.11], [0.13, 0.423, -0.22, 0.055, 0.065], [0.1, 0.189, -0.446, 0.04, 0.045], [0.1, 0.045, -0.4, 0.055, 0.04], [0.1, 0.012, -0.31, 0.03, 0.012]], 1, { seg: [1, 1, 1.08, 1.1, 1] }),
  },
  // A 0.8 m cheetah: a short, very deep chest (floor 0.5) and a waist tucked up to 0.68, a slender back arching over the
  // loin; long thin legs and small, tight paws.
  cheetah: {
    belly: 0.5, len: 1.06, zF: 0.53, zB: -0.53, croup: 0.97, rumpBot: 0.64, fillet: 0.04,
    body: [
      ['rump', -0.46, 0.93, 0.66, 0.09, 0.84, 0.8],
      ['haunch', -0.34, 0.97, 0.62, 0.115, 0.93, 0.82],
      ['flank', -0.2, 0.97, 0.68, 0.1, 0.95, 0.72],
      ['loin', -0.05, 0.96, 0.62, 0.11, 0.95, 0.76],
      ['barrel', 0.11, 0.95, 0.53, 0.13, 0.9, 0.74],
      ['chest', 0.27, 1.0, 0.5, 0.115, 0.72, 0.62],
    ],
    neck: [
      ['neckRoot', 0.44, 0.8, 0.15, 0.14, 0.095, 0.9, 0.8],
      ['neck1', 0.54, 0.85, 0.11, 0.105, 0.075],
      ['neck2', 0.62, 0.89, 0.09, 0.085, 0.062],
      ['neckTop', 0.69, 0.92, 0.075, 0.07, 0.054],
    ],
    fore: pawFore([[0.05, 0.94, 0.26, 0.025, 0.045], [0.1, 0.69, 0.43, 0.05, 0.06], [0.105, 0.449, 0.308, 0.05, 0.055], [0.085, 0.174, 0.346, 0.034, 0.032], [0.08, 0.045, 0.4, 0.062, 0.032], [0.08, 0.012, 0.47, 0.026, 0.012]], 0.68),
    hind: pawHind([[0.085, 0.76, -0.36, 0.075, 0.09], [0.1, 0.469, -0.22, 0.045, 0.055], [0.08, 0.212, -0.438, 0.032, 0.036], [0.08, 0.045, -0.39, 0.058, 0.032], [0.08, 0.012, -0.31, 0.026, 0.012]], 0.72),
  },
  // A 0.8 m grey wolf: a narrow, deep chest (floor 0.53) tucked up at the flank, a level back, the neck carried at 35°;
  // long slim legs with the hock 0.22 up and compact paws.
  canid: {
    belly: 0.53, len: 1.1, zF: 0.55, zB: -0.55, croup: 0.97, rumpBot: 0.64, fillet: 0.04,
    body: [
      ['rump', -0.47, 0.93, 0.66, 0.1, 0.84, 0.82],
      ['haunch', -0.34, 0.97, 0.6, 0.13, 0.93, 0.84],
      ['flank', -0.2, 0.95, 0.64, 0.13, 0.95, 0.74],
      ['loin', -0.05, 0.94, 0.6, 0.14, 0.95, 0.8],
      ['barrel', 0.12, 0.95, 0.55, 0.15, 0.9, 0.76],
      ['chest', 0.29, 1.0, 0.53, 0.125, 0.72, 0.62],
    ],
    neck: [
      ['neckRoot', 0.46, 0.8, 0.17, 0.16, 0.11, 0.9, 0.8],
      ['neck1', 0.56, 0.88, 0.13, 0.12, 0.09],
      ['neck2', 0.64, 0.94, 0.105, 0.1, 0.076],
      ['neckTop', 0.71, 0.99, 0.085, 0.08, 0.064],
    ],
    fore: pawFore([[0.05, 0.94, 0.28, 0.025, 0.045], [0.1, 0.7, 0.46, 0.05, 0.06], [0.105, 0.462, 0.331, 0.05, 0.055], [0.085, 0.182, 0.362, 0.032, 0.03], [0.08, 0.05, 0.41, 0.066, 0.03], [0.08, 0.012, 0.49, 0.024, 0.012]], 0.8, { seg: [1, 1, 1.1, 1.12, 1.1, 1] }),
    hind: pawHind([[0.09, 0.76, -0.38, 0.075, 0.09], [0.11, 0.479, -0.229, 0.045, 0.055], [0.08, 0.217, -0.448, 0.032, 0.036], [0.08, 0.05, -0.41, 0.062, 0.03], [0.08, 0.012, -0.33, 0.024, 0.012]], 0.8, { seg: [1, 1, 1.05, 1.08, 1] }),
  },
  // A 0.58 m Labrador retriever: the wolf's frame with a level topline from the withers to the croup, a deep chest let
  // down to the elbows (floor 0.5) and only a little tuck-up at the flank, a thick neck.
  retriever: {
    belly: 0.5, len: 1.1, zF: 0.55, zB: -0.55, croup: 0.98, rumpBot: 0.63, fillet: 0.045,
    body: [
      ['rump', -0.47, 0.95, 0.64, 0.1, 0.84, 0.82],
      ['haunch', -0.34, 0.985, 0.58, 0.13, 0.93, 0.84],
      ['flank', -0.2, 0.98, 0.58, 0.135, 0.95, 0.78],
      ['loin', -0.05, 0.98, 0.55, 0.14, 0.95, 0.8],
      ['barrel', 0.12, 0.985, 0.51, 0.15, 0.92, 0.78],
      ['chest', 0.29, 1.0, 0.5, 0.13, 0.76, 0.66],
    ],
    neck: [
      ['neckRoot', 0.46, 0.8, 0.18, 0.17, 0.12, 0.9, 0.8],
      ['neck1', 0.56, 0.88, 0.14, 0.13, 0.1],
      ['neck2', 0.64, 0.94, 0.115, 0.11, 0.085],
      ['neckTop', 0.71, 0.99, 0.095, 0.09, 0.072],
    ],
    fore: pawFore([[0.05, 0.94, 0.28, 0.025, 0.045], [0.1, 0.7, 0.46, 0.05, 0.06], [0.105, 0.458, 0.33, 0.05, 0.055], [0.085, 0.179, 0.363, 0.032, 0.03], [0.08, 0.05, 0.41, 0.066, 0.03], [0.08, 0.012, 0.49, 0.024, 0.012]], 0.8, { seg: [1, 1, 1.1, 1.12, 1.1, 1] }),
    hind: pawHind([[0.09, 0.76, -0.38, 0.075, 0.09], [0.11, 0.469, -0.224, 0.045, 0.055], [0.08, 0.218, -0.448, 0.032, 0.036], [0.08, 0.05, -0.41, 0.062, 0.03], [0.08, 0.012, -0.33, 0.024, 0.012]], 0.8, { seg: [1, 1, 1.05, 1.08, 1] }),
  },
  // A 0.85 m spotted hyena: high, heavy shoulders and a back sloping to a low rump (0.82 U), a thick neck carried forward,
  // strong forelegs and lighter, shorter hind legs.
  hyena: {
    belly: 0.5, len: 1.1, zF: 0.55, zB: -0.55, croup: 0.82, rumpBot: 0.56, fillet: 0.04,
    body: [
      ['rump', -0.47, 0.78, 0.56, 0.11, 0.84, 0.82],
      ['haunch', -0.34, 0.82, 0.53, 0.14, 0.92, 0.84],
      ['flank', -0.2, 0.85, 0.57, 0.14, 0.94, 0.76],
      ['loin', -0.05, 0.89, 0.55, 0.15, 0.94, 0.8],
      ['barrel', 0.12, 0.95, 0.51, 0.16, 0.9, 0.78],
      ['chest', 0.29, 1.0, 0.5, 0.14, 0.78, 0.66],
    ],
    neck: [
      ['neckRoot', 0.46, 0.8, 0.18, 0.16, 0.12, 0.9, 0.8],
      ['neck1', 0.57, 0.85, 0.14, 0.13, 0.1],
      ['neck2', 0.65, 0.88, 0.115, 0.105, 0.085],
      ['neckTop', 0.72, 0.9, 0.095, 0.088, 0.072],
    ],
    fore: pawFore([[0.05, 0.94, 0.28, 0.025, 0.045], [0.11, 0.7, 0.46, 0.05, 0.06], [0.115, 0.458, 0.327, 0.05, 0.055], [0.09, 0.178, 0.359, 0.032, 0.03], [0.085, 0.05, 0.41, 0.07, 0.03], [0.085, 0.012, 0.49, 0.024, 0.012]], 0.85, { seg: [1, 1, 1.15, 1.15, 1.1, 1] }),
    hind: pawHind([[0.09, 0.62, -0.38, 0.075, 0.09], [0.11, 0.356, -0.259, 0.045, 0.055], [0.08, 0.181, -0.441, 0.032, 0.036], [0.08, 0.05, -0.41, 0.066, 0.03], [0.08, 0.012, -0.33, 0.024, 0.012]], 0.72),
  },
  // A 1.1 m brown bear: the hump of the shoulder muscles the highest point, the back falling to the rump (0.9 U), a broad
  // body slung low (floor 0.42) on thick legs; a short, deep neck carrying the big head forward and low; plantigrade, the
  // wrists and heels just above the ground and long soles forward of them.
  ursid: {
    belly: 0.42, len: 1.2, zF: 0.58, zB: -0.62, croup: 0.9, rumpBot: 0.5, fillet: 0.05, rumpForm: { round: 0.8, tail: 0.45, root: 0.72, groove: 0.45 },
    body: [
      ['rump', -0.52, 0.86, 0.5, 0.15, 0.86, 0.84],
      ['haunch', -0.38, 0.9, 0.45, 0.2, 0.94, 0.88],
      ['flank', -0.22, 0.9, 0.44, 0.21, 0.95, 0.86],
      ['loin', -0.06, 0.91, 0.42, 0.22, 0.95, 0.88],
      ['barrel', 0.12, 0.95, 0.42, 0.22, 0.93, 0.86],
      ['chest', 0.28, 1.0, 0.45, 0.19, 0.88, 0.76],
    ],
    neck: [
      ['neckRoot', 0.46, 0.75, 0.21, 0.2, 0.15, 0.92, 0.84],
      ['neck1', 0.57, 0.75, 0.165, 0.16, 0.13],
      ['neck2', 0.65, 0.74, 0.14, 0.135, 0.115],
      ['neckTop', 0.72, 0.73, 0.12, 0.115, 0.1],
    ],
    fore: soleFore([[0.07, 0.92, 0.28, 0.035, 0.05], [0.14, 0.64, 0.46, 0.07, 0.08], [0.15, 0.349, 0.318, 0.075, 0.08], [0.13, 0.085, 0.38, 0.06, 0.055], [0.13, 0.03, 0.46, 0.06, 0.03], [0.13, 0.012, 0.53, 0.045, 0.012]], 1, { seg: [1, 1, 1.12, 1.15, 1.1, 1] }),
    hind: soleHind([[0.12, 0.66, -0.42, 0.1, 0.12], [0.14, 0.323, -0.323, 0.07, 0.08], [0.12, 0.08, -0.44, 0.06, 0.06], [0.12, 0.03, -0.31, 0.06, 0.03], [0.12, 0.012, -0.23, 0.045, 0.012]], 1, { seg: [1, 1, 1.05, 1.1, 1] }),
  },
  // A 1.3 m polar bear: the hips higher than the shoulders (1.02 U), a long body and a long neck carrying a small head
  // forward; longer legs than a brown bear's.
  polar: {
    belly: 0.42, len: 1.25, zF: 0.6, zB: -0.65, croup: 1.02, rumpBot: 0.52, fillet: 0.05, rumpForm: { round: 0.75, tail: 0.45, root: 0.72, groove: 0.45 },
    body: [
      ['rump', -0.55, 0.97, 0.52, 0.14, 0.86, 0.84],
      ['haunch', -0.4, 1.02, 0.47, 0.19, 0.94, 0.88],
      ['flank', -0.24, 1.0, 0.45, 0.2, 0.95, 0.86],
      ['loin', -0.07, 0.98, 0.43, 0.21, 0.95, 0.88],
      ['barrel', 0.12, 0.98, 0.43, 0.21, 0.93, 0.86],
      ['chest', 0.29, 1.0, 0.45, 0.18, 0.86, 0.76],
    ],
    neck: [
      ['neckRoot', 0.47, 0.77, 0.19, 0.18, 0.13, 0.92, 0.84],
      ['neck1', 0.6, 0.8, 0.14, 0.14, 0.105],
      ['neck2', 0.71, 0.82, 0.115, 0.11, 0.088],
      ['neckTop', 0.8, 0.83, 0.095, 0.09, 0.075],
    ],
    fore: soleFore([[0.07, 0.92, 0.29, 0.035, 0.05], [0.14, 0.65, 0.47, 0.07, 0.08], [0.15, 0.358, 0.328, 0.075, 0.08], [0.13, 0.085, 0.39, 0.065, 0.055], [0.13, 0.03, 0.47, 0.065, 0.03], [0.13, 0.012, 0.55, 0.05, 0.012]], 0.95, { seg: [1, 1, 1.12, 1.15, 1.1, 1] }),
    hind: soleHind([[0.12, 0.74, -0.46, 0.1, 0.12], [0.14, 0.365, -0.353, 0.07, 0.08], [0.12, 0.08, -0.48, 0.065, 0.06], [0.12, 0.03, -0.34, 0.065, 0.03], [0.12, 0.012, -0.26, 0.05, 0.012]], 0.95, { seg: [1, 1, 1.05, 1.1, 1] }),
  },
  // A 0.3 m raccoon (at the shoulder): hunched, the hindquarters standing high (1.18 U) over longer hind legs, a deep
  // round body, a short neck; plantigrade feet with long, nimble toes.
  procyonid: {
    belly: 0.46, len: 1.35, zF: 0.66, zB: -0.68, croup: 1.18, rumpBot: 0.58, fillet: 0.05,
    body: [
      ['rump', -0.58, 1.08, 0.6, 0.14, 0.86, 0.84],
      ['haunch', -0.43, 1.18, 0.52, 0.19, 0.94, 0.86],
      ['flank', -0.26, 1.18, 0.5, 0.2, 0.95, 0.84],
      ['loin', -0.07, 1.12, 0.48, 0.2, 0.95, 0.86],
      ['barrel', 0.13, 1.05, 0.46, 0.19, 0.93, 0.84],
      ['chest', 0.32, 1.0, 0.46, 0.16, 0.84, 0.74],
    ],
    neck: [
      ['neckRoot', 0.5, 0.78, 0.18, 0.17, 0.13, 0.92, 0.84],
      ['neck1', 0.61, 0.8, 0.14, 0.13, 0.11],
      ['neck2', 0.69, 0.81, 0.12, 0.11, 0.095],
      ['neckTop', 0.76, 0.81, 0.1, 0.095, 0.085],
    ],
    fore: soleFore([[0.07, 0.94, 0.3, 0.035, 0.05], [0.14, 0.66, 0.48, 0.065, 0.075], [0.15, 0.381, 0.339, 0.07, 0.075], [0.13, 0.1, 0.4, 0.055, 0.05], [0.13, 0.035, 0.49, 0.055, 0.03], [0.13, 0.012, 0.56, 0.04, 0.012]], 0.9),
    hind: soleHind([[0.12, 0.82, -0.46, 0.1, 0.12], [0.14, 0.451, -0.32, 0.07, 0.08], [0.12, 0.1, -0.5, 0.06, 0.06], [0.12, 0.035, -0.34, 0.06, 0.03], [0.12, 0.012, -0.26, 0.045, 0.012]], 0.9),
  },
  // A 0.28 m badger: long, low and broad (0.6 U across), its belly 0.3 U off the ground, a wedge from the low, broad
  // hindquarters forward to the pointed head on a neck as thick as the body; short, very thick legs with long digging claws.
  mustelid: {
    belly: 0.3, len: 1.85, zF: 0.9, zB: -0.92, croup: 1.02, rumpBot: 0.4, fillet: 0.05,
    body: [
      ['rump', -0.8, 0.95, 0.4, 0.2, 0.86, 0.84],
      ['haunch', -0.6, 1.02, 0.34, 0.27, 0.94, 0.88],
      ['flank', -0.36, 1.03, 0.32, 0.29, 0.95, 0.88],
      ['loin', -0.1, 1.02, 0.3, 0.3, 0.95, 0.9],
      ['barrel', 0.18, 1.0, 0.3, 0.29, 0.93, 0.88],
      ['chest', 0.44, 1.0, 0.32, 0.24, 0.88, 0.8],
    ],
    neck: [
      ['neckRoot', 0.66, 0.74, 0.24, 0.24, 0.2, 0.92, 0.86],
      ['neck1', 0.78, 0.72, 0.2, 0.2, 0.17],
      ['neck2', 0.87, 0.7, 0.17, 0.17, 0.15],
      ['neckTop', 0.95, 0.68, 0.15, 0.15, 0.13],
    ],
    fore: soleFore([[0.1, 0.92, 0.44, 0.05, 0.07], [0.2, 0.6, 0.66, 0.08, 0.09], [0.22, 0.326, 0.542, 0.085, 0.09], [0.2, 0.09, 0.58, 0.07, 0.065], [0.2, 0.035, 0.7, 0.075, 0.035], [0.2, 0.012, 0.8, 0.055, 0.012]], 1.3),
    hind: soleHind([[0.17, 0.7, -0.66, 0.12, 0.14], [0.2, 0.356, -0.493, 0.085, 0.09], [0.18, 0.09, -0.7, 0.07, 0.07], [0.18, 0.035, -0.52, 0.07, 0.035], [0.18, 0.012, -0.42, 0.055, 0.012]], 1.3),
  },
  // A 0.3 m river otter: a long, supple body (2.1 U) arched over the loin, a thick neck as wide as the head, short legs
  // set wide, webbed plantigrade feet.
  otter: {
    belly: 0.42, len: 2.1, zF: 1.0, zB: -1.05, croup: 1.08, rumpBot: 0.5, fillet: 0.05,
    body: [
      ['rump', -0.92, 0.98, 0.5, 0.17, 0.86, 0.84],
      ['haunch', -0.7, 1.08, 0.44, 0.23, 0.94, 0.88],
      ['flank', -0.42, 1.1, 0.43, 0.25, 0.95, 0.88],
      ['loin', -0.12, 1.08, 0.42, 0.25, 0.95, 0.9],
      ['barrel', 0.2, 1.03, 0.42, 0.24, 0.93, 0.88],
      ['chest', 0.5, 1.0, 0.43, 0.21, 0.88, 0.8],
    ],
    neck: [
      ['neckRoot', 0.74, 0.74, 0.22, 0.22, 0.18, 0.92, 0.86],
      ['neck1', 0.9, 0.75, 0.19, 0.19, 0.16],
      ['neck2', 1.03, 0.75, 0.17, 0.17, 0.145],
      ['neckTop', 1.14, 0.74, 0.15, 0.15, 0.13],
    ],
    fore: soleFore([[0.1, 0.9, 0.5, 0.045, 0.065], [0.18, 0.6, 0.72, 0.07, 0.08], [0.2, 0.34, 0.595, 0.075, 0.08], [0.18, 0.1, 0.66, 0.06, 0.055], [0.18, 0.035, 0.77, 0.06, 0.03], [0.18, 0.012, 0.87, 0.045, 0.012]]),
    hind: soleHind([[0.16, 0.76, -0.72, 0.11, 0.13], [0.19, 0.419, -0.561, 0.08, 0.085], [0.17, 0.1, -0.76, 0.065, 0.065], [0.17, 0.035, -0.56, 0.065, 0.035], [0.17, 0.012, -0.44, 0.05, 0.012]]),
  },
  // A European rabbit at rest (U = its 0.15 m shoulder): hunched, the back rising from low shoulders to haunches 1.25 U
  // high, round hindquarters reaching the ground over the folded hind legs (only the long hind feet show, flat under
  // them), short straight forelegs, the head held up on a short thick neck. Also a squirrel on all fours (longer).
  leaper: {
    belly: 0.35, len: 1.95, zF: 0.95, zB: -1.0, croup: 1.25, rumpBot: 0.3, fillet: 0.04, rumpForm: { round: 0.85, tail: 0.6, root: 0.88, groove: 0.25 },
    body: [
      ['rump', -0.85, 1.0, 0.25, 0.32, 0.9, 0.9],
      ['haunch', -0.6, 1.25, 0.2, 0.42, 0.94, 0.9],
      ['flank', -0.3, 1.22, 0.3, 0.4, 0.95, 0.88],
      ['loin', -0.05, 1.13, 0.33, 0.36, 0.95, 0.88],
      ['barrel', 0.25, 1.05, 0.35, 0.33, 0.93, 0.86],
      ['chest', 0.55, 1.0, 0.36, 0.27, 0.86, 0.8],
    ],
    neck: [
      ['neckRoot', 0.8, 0.72, 0.25, 0.25, 0.2, 0.92, 0.86],
      ['neck1', 0.95, 0.8, 0.21, 0.2, 0.18],
      ['neck2', 1.06, 0.88, 0.19, 0.18, 0.165],
      ['neckTop', 1.15, 0.95, 0.17, 0.16, 0.15],
    ],
    fore: pawFore([[0.12, 0.92, 0.6, 0.06, 0.09], [0.2, 0.6, 0.8, 0.1, 0.12], [0.2, 0.42, 0.65, 0.1, 0.11], [0.17, 0.1, 0.72, 0.065, 0.06], [0.16, 0.04, 0.8, 0.1, 0.05], [0.16, 0.012, 0.92, 0.05, 0.012]], 1.6),
    hind: { st: 'digitigrade', foot: 'sole', tuck: [2, 3], blend: [0.3, 0.07, 0.04], hipsTo: [-0.4, 0.75],
      J: [[0.25, 0.85, -0.55, 0.15, 0.2], [0.33, 0.52, -0.12, 0.12, 0.15], [0.3, 0.1, -0.58, 0.065, 0.06], [0.3, 0.03, -0.26, 0.07, 0.03], [0.3, 0.012, -0.05, 0.05, 0.012]],
      leg: [[0.85, -0.55, 0.15, 0.15, 0.12, 0.2], [0.6, -0.386, 0.2, 0.2, 0.14, 0.25], [0.36, -0.383, 0.18, 0.18, 0.12, 0.28], [0.16, -0.497, 0.1, 0.1, 0.08, 0.29], [0.09, -0.56, 0.065, 0.065, 0.065, 0.3]] },
  },
  // A European rabbit at rest (U = its 0.15 m shoulder): egg-shaped, highest over the hips (1.32 U) and rounding down to a
  // rump almost on the ground, the back curving down to low shoulders and a low chest (floor 0.3) on short, thin forelegs;
  // the folded hind legs inside the haunch, only the long hind feet showing flat beneath it; the head held up.
  rabbit: {
    belly: 0.3, len: 1.6, zF: 0.75, zB: -0.85, croup: 1.32, rumpBot: 0.25, fillet: 0.04, rumpForm: { round: 0.85, tail: 0.5, root: 0.88, groove: 0.25 },
    body: [
      ['rump', -0.72, 0.95, 0.2, 0.3, 0.9, 0.9],
      ['haunch', -0.5, 1.32, 0.16, 0.42, 0.94, 0.9],
      ['flank', -0.22, 1.28, 0.26, 0.4, 0.95, 0.88],
      ['loin', 0.02, 1.15, 0.3, 0.36, 0.95, 0.88],
      ['barrel', 0.28, 1.0, 0.3, 0.32, 0.93, 0.86],
      ['chest', 0.52, 0.9, 0.3, 0.26, 0.86, 0.8],
    ],
    neck: [
      ['neckRoot', 0.72, 0.68, 0.24, 0.24, 0.2, 0.92, 0.86],
      ['neck1', 0.86, 0.78, 0.21, 0.2, 0.18],
      ['neck2', 0.97, 0.87, 0.19, 0.18, 0.165],
      ['neckTop', 1.06, 0.95, 0.17, 0.16, 0.15],
    ],
    fore: pawFore([[0.12, 0.82, 0.55, 0.06, 0.09], [0.19, 0.55, 0.72, 0.1, 0.12], [0.19, 0.38, 0.58, 0.1, 0.11], [0.16, 0.09, 0.64, 0.065, 0.06], [0.15, 0.035, 0.72, 0.1, 0.05], [0.15, 0.012, 0.84, 0.05, 0.012]], 1.45),
    hind: { st: 'digitigrade', foot: 'sole', tuck: [2, 3], blend: [0.3, 0.07, 0.04], hipsTo: [-0.4, 0.75],
      J: [[0.25, 0.9, -0.48, 0.15, 0.2], [0.33, 0.522, -0.07, 0.12, 0.15], [0.3, 0.1, -0.53, 0.065, 0.06], [0.3, 0.03, -0.21, 0.07, 0.03], [0.3, 0.012, 0.0, 0.05, 0.012]],
      leg: [[0.9, -0.48, 0.15, 0.15, 0.12, 0.2], [0.62, -0.345, 0.2, 0.2, 0.14, 0.25], [0.36, -0.315, 0.18, 0.18, 0.12, 0.28], [0.16, -0.454, 0.1, 0.1, 0.08, 0.29], [0.09, -0.51, 0.065, 0.065, 0.065, 0.3]] },
  },
  // A 0.52 m capybara: a heavy barrel (1.55 U) on short legs (floor 0.42), the rump a little higher than the shoulders,
  // a thick short neck under the big blunt head; hoof-like claws.
  capybara: {
    belly: 0.42, len: 1.55, zF: 0.77, zB: -0.78, croup: 1.05, rumpBot: 0.45, fillet: 0.045,
    body: [
      ['rump', -0.68, 0.98, 0.42, 0.2, 0.86, 0.84],
      ['haunch', -0.5, 1.05, 0.38, 0.27, 0.94, 0.88],
      ['flank', -0.28, 1.04, 0.4, 0.28, 0.95, 0.88],
      ['loin', -0.04, 1.01, 0.4, 0.28, 0.95, 0.88],
      ['barrel', 0.22, 0.99, 0.4, 0.27, 0.93, 0.86],
      ['chest', 0.46, 1.0, 0.42, 0.23, 0.86, 0.78],
    ],
    neck: [
      ['neckRoot', 0.68, 0.75, 0.24, 0.24, 0.18, 0.92, 0.86],
      ['neck1', 0.8, 0.79, 0.2, 0.2, 0.16],
      ['neck2', 0.9, 0.82, 0.18, 0.17, 0.145],
      ['neckTop', 0.98, 0.84, 0.16, 0.15, 0.13],
    ],
    fore: pawFore([[0.1, 0.92, 0.48, 0.05, 0.075], [0.18, 0.64, 0.68, 0.085, 0.1], [0.19, 0.405, 0.534, 0.085, 0.09], [0.16, 0.153, 0.574, 0.055, 0.05], [0.15, 0.045, 0.66, 0.08, 0.04], [0.15, 0.012, 0.76, 0.04, 0.012]], 1.15),
    hind: pawHind([[0.17, 0.78, -0.55, 0.13, 0.16], [0.2, 0.458, -0.396, 0.08, 0.095], [0.16, 0.179, -0.619, 0.055, 0.06], [0.15, 0.045, -0.48, 0.075, 0.04], [0.15, 0.012, -0.34, 0.04, 0.012]], 1.15),
  },
  // A 0.32 m beaver (at the shoulder): humped, the back rising to haunches 1.2 U high and rounding down to the tail, a low
  // broad body, a short thick neck; short plantigrade legs, the hind feet big and webbed.
  beaver: {
    belly: 0.38, len: 1.9, zF: 0.92, zB: -0.98, croup: 1.2, rumpBot: 0.35, fillet: 0.05,
    body: [
      ['rump', -0.85, 1.0, 0.32, 0.27, 0.88, 0.86],
      ['haunch', -0.6, 1.2, 0.28, 0.36, 0.94, 0.88],
      ['flank', -0.3, 1.22, 0.33, 0.37, 0.95, 0.88],
      ['loin', 0.0, 1.15, 0.36, 0.35, 0.95, 0.88],
      ['barrel', 0.3, 1.06, 0.38, 0.32, 0.93, 0.86],
      ['chest', 0.58, 1.0, 0.4, 0.26, 0.88, 0.8],
    ],
    neck: [
      ['neckRoot', 0.82, 0.72, 0.25, 0.25, 0.2, 0.92, 0.86],
      ['neck1', 0.95, 0.74, 0.21, 0.21, 0.18],
      ['neck2', 1.05, 0.75, 0.19, 0.19, 0.165],
      ['neckTop', 1.13, 0.75, 0.17, 0.17, 0.15],
    ],
    fore: soleFore([[0.12, 0.92, 0.6, 0.05, 0.075], [0.2, 0.62, 0.8, 0.08, 0.09], [0.22, 0.346, 0.647, 0.085, 0.09], [0.2, 0.1, 0.72, 0.06, 0.055], [0.2, 0.035, 0.82, 0.06, 0.03], [0.2, 0.012, 0.92, 0.045, 0.012]], 0.95),
    hind: soleHind([[0.22, 0.85, -0.6, 0.12, 0.14], [0.28, 0.439, -0.383, 0.085, 0.09], [0.25, 0.1, -0.7, 0.075, 0.065], [0.25, 0.035, -0.4, 0.085, 0.035], [0.25, 0.012, -0.2, 0.06, 0.012]], 1.1),
  },
  // A giant anteater: a deep, level body 1.5 U long, high at the shoulders; the neck tapering forward and down into
  // the long tubular head; strong forelegs walking on the knuckles of their curled claws.
  anteater: {
    belly: 0.42, len: 1.5, zF: 0.72, zB: -0.78, croup: 1.0, rumpBot: 0.45, fillet: 0.045,
    body: [
      ['rump', -0.68, 0.95, 0.45, 0.16, 0.86, 0.84],
      ['haunch', -0.5, 1.0, 0.42, 0.2, 0.94, 0.88],
      ['flank', -0.28, 1.0, 0.42, 0.21, 0.95, 0.86],
      ['loin', -0.05, 0.99, 0.42, 0.21, 0.95, 0.86],
      ['barrel', 0.2, 1.0, 0.42, 0.2, 0.93, 0.84],
      ['chest', 0.44, 1.0, 0.44, 0.17, 0.84, 0.76],
    ],
    neck: [
      ['neckRoot', 0.64, 0.75, 0.2, 0.2, 0.13, 0.92, 0.84],
      ['neck1', 0.8, 0.72, 0.15, 0.15, 0.1],
      ['neck2', 0.92, 0.68, 0.11, 0.11, 0.075],
      ['neckTop', 1.02, 0.64, 0.085, 0.085, 0.058],
    ],
    fore: soleFore([[0.08, 0.93, 0.42, 0.04, 0.06], [0.15, 0.63, 0.62, 0.065, 0.08], [0.16, 0.362, 0.488, 0.07, 0.075], [0.14, 0.1, 0.55, 0.05, 0.05], [0.14, 0.035, 0.63, 0.05, 0.03], [0.14, 0.012, 0.72, 0.04, 0.012]]),
    hind: soleHind([[0.14, 0.74, -0.55, 0.1, 0.12], [0.17, 0.368, -0.405, 0.065, 0.075], [0.14, 0.09, -0.6, 0.05, 0.05], [0.14, 0.035, -0.45, 0.05, 0.03], [0.14, 0.012, -0.36, 0.04, 0.012]], 0.9),
  },
};
// A house mouse and a hedgehog, each laid out from its own measurements (U = shoulder height).
// The mouse (U 2.4 cm): head and body 8 cm, the body pear-shaped, highest (3.2 cm, 1.34 U) over the hips and narrowing
// to the shoulders; no neck to speak of, the big head (2.4 cm) carried low straight off the chest; short forelegs
// under the chest, the long hind feet (1.8 cm) flat on the ground, the thighs inside the round haunches.
REF.mouse = {
  belly: 0.28, len: 2.2, zF: 1.0, zB: -1.15, croup: 1.32, rumpBot: 0.3, fillet: 0.05, rumpForm: { round: 0.85, tail: 0.3, root: 0.88, groove: 0.25 },
  body: [
    ['rump', -1.05, 1.0, 0.34, 0.48, 0.9, 0.9],
    ['haunch', -0.78, 1.32, 0.22, 0.66, 0.94, 0.9],
    ['flank', -0.4, 1.34, 0.22, 0.7, 0.95, 0.88],
    ['loin', -0.02, 1.22, 0.25, 0.66, 0.95, 0.88],
    ['barrel', 0.36, 1.05, 0.28, 0.58, 0.93, 0.86],
    ['chest', 0.74, 0.92, 0.28, 0.5, 0.9, 0.82],
  ],
  // (the neck no higher than the shoulders: the back runs on in one line from the haunches down over the head)
  neck: [['neckRoot', 0.86, 0.6, 0.33, 0.31, 0.46, 0.94, 0.9], ['neck1', 0.92, 0.61, 0.32, 0.3, 0.44], ['neck2', 0.97, 0.62, 0.31, 0.29, 0.42], ['neckTop', 1.01, 0.62, 0.3, 0.28, 0.4]],
  fore: soleFore([[0.15, 0.82, 0.58, 0.09, 0.11], [0.25, 0.52, 0.7, 0.14, 0.16], [0.26, 0.3, 0.62, 0.13, 0.14], [0.23, 0.1, 0.66, 0.09, 0.085], [0.22, 0.035, 0.72, 0.085, 0.045], [0.22, 0.012, 0.79, 0.05, 0.012]], 1.15),
  hind: soleHind([[0.33, 0.82, -0.75, 0.2, 0.24], [0.44, 0.46, -0.42, 0.14, 0.16], [0.4, 0.12, -0.88, 0.08, 0.08], [0.4, 0.035, -0.45, 0.085, 0.04], [0.4, 0.012, -0.12, 0.055, 0.012]], 1.0),
};
// The hedgehog (U 6 cm): a dome of spines 15 cm long and 12 cm (2 U) high over the loins, 13 cm across, its skirt coming
// down to 2 cm off the ground all round so the short legs hardly show; the furry face comes out low in front.
REF.hedgehog = {
  belly: 0.3, len: 2.5, zF: 1.0, zB: -1.2, croup: 1.75, rumpBot: 0.4, fillet: 0.06, rumpForm: { round: 0.85, tail: 0.3, root: 0.88, groove: 0.25 },
  body: [
    ['rump', -1.15, 1.2, 0.4, 0.75, 0.9, 0.92],
    ['haunch', -0.85, 1.75, 0.3, 1.0, 0.95, 0.9],
    ['flank', -0.45, 2.0, 0.28, 1.08, 0.96, 0.9],
    ['loin', -0.05, 2.0, 0.3, 1.08, 0.96, 0.9],
    ['barrel', 0.35, 1.8, 0.33, 1.0, 0.95, 0.88],
    ['chest', 0.72, 1.4, 0.38, 0.8, 0.9, 0.84],
  ],
  neck: [['neckRoot', 0.95, 0.78, 0.34, 0.3, 0.42, 0.94, 0.9], ['neck1', 1.05, 0.72, 0.3, 0.27, 0.37], ['neck2', 1.14, 0.68, 0.27, 0.25, 0.33], ['neckTop', 1.22, 0.65, 0.25, 0.23, 0.3]],
  fore: soleFore([[0.25, 0.85, 0.5, 0.12, 0.14], [0.36, 0.55, 0.58, 0.15, 0.16], [0.38, 0.32, 0.52, 0.14, 0.14], [0.37, 0.1, 0.56, 0.11, 0.1], [0.37, 0.035, 0.62, 0.1, 0.05], [0.37, 0.012, 0.68, 0.06, 0.012]], 1.2),
  hind: soleHind([[0.4, 0.8, -0.7, 0.2, 0.22], [0.48, 0.45, -0.55, 0.15, 0.16], [0.45, 0.12, -0.7, 0.11, 0.1], [0.45, 0.035, -0.5, 0.1, 0.05], [0.45, 0.012, -0.34, 0.06, 0.012]], 1.2),
};


/* ════════════════════════════════════════════════════════════════════════════
 *  MEASURED HEADS
 *  Every head is laid out from a measured reference head, as the elephant's is: read off side and top photographs and
 *  skulls, in fractions of the head's length along its axis, which runs from the middle of the back of the head (s = 0
 *  at its rearmost point, the poll or occiput) to the middle of the front of the nose (s = 1). Heights are across the
 *  axis, + toward the top of the head.
 *   st:    [s, top, mid, chin, half-width, top width ×, bottom width ×]: the top of the head; the height where it is
 *          widest (orbits, cheekbones, cheeks); the underside of the jaw and the throat; its half-width there; the width
 *          of the section's top (crown, forehead, bridge of the nose) and bottom (cheeks, jowls, lips) as fractions of it
 *   lip:   the mouth line [s, height] from the jaw's hinge to the front of the upper lip (the lower jaw fits up inside the
 *          upper lips in front of the mouth corner; behind it the cheek covers the jaw)
 *   n:     [s, upper, lower]: exponents of the section's upper and lower halves (2 an ellipse, more a squarer section)
 *   s0 the stop (where the muzzle begins), eye the eye's station, mouth the mouth corner's, tmj the jaw's hinge [s,
 *   height], jawEnd where the lower jaw ends, join where the neck's end meets the head [s, height] (the atlas, the head's
 *   joint), back the length of the rounded back of the skull (× its radius), noseCap the front's.
 *  A species uses its family's head (`headRef`) and scales it: `headLen` (× shoulder height), `headW` and `headD` (the
 *  whole head's width and depth), `snoutW` and `snoutD` (the muzzle's) and `snoutLen` (its length); `eyeS` moves the
 *  eyes to another station (the table's `eye`).
 * ════════════════════════════════════════════════════════════════════════════ */
const HEAD = {
  // A riding horse's (a 60 cm head; side photographs of a straight-profiled horse): a flat forehead 0.35 wide over the
  // eyes, the deep round jowls (0.6 deep at the throatlatch) narrowing under the face, the face tapering to 0.18 above the
  // nostrils and flaring a little at them; the mouth corner a bit's width behind the lips.
  equid: { s0: 0.45, eye: 0.3, mouth: 0.87, tmj: [0.3, 0.05], jawEnd: 0.985, join: [0.15, 0.08], back: 0.5,
    st: [[0, 0.26, 0.23, 0.19, 0.05, 1, 1], [0.05, 0.28, 0.19, 0.05, 0.1, 0.85, 1], [0.12, 0.28, 0.14, -0.13, 0.13, 0.82, 0.95], [0.21, 0.27, 0.12, -0.25, 0.155, 0.85, 0.9],
      [0.31, 0.25, 0.11, -0.32, 0.175, 0.9, 0.85], [0.43, 0.23, 0.07, -0.345, 0.155, 0.85, 0.85], [0.56, 0.205, 0.05, -0.315, 0.125, 0.85, 0.82], [0.68, 0.18, 0.035, -0.265, 0.1, 0.85, 0.84],
      [0.79, 0.16, 0.025, -0.22, 0.088, 0.9, 0.88], [0.88, 0.14, 0.015, -0.185, 0.095, 0.92, 0.95], [0.95, 0.11, 0.005, -0.165, 0.1, 0.9, 0.95], [1, 0.05, -0.02, -0.1, 0.08, 1, 1]],
    lip: [[0.3, 0.05], [0.6, -0.05], [0.87, -0.105], [0.95, -0.09], [1, -0.065]], n: [[0, 2, 2], [0.3, 2.8, 2.6], [0.6, 2.5, 2.4], [0.9, 2.2, 2.4], [1, 2, 2]] },
  // A Holstein cow's (a 50 cm head): the poll a broad straight ridge between the horns, a broad flat forehead (0.45 across
  // the orbits), the face narrowing to 0.28 and broadening again to a deep square muzzle 0.33 wide; a deep jaw.
  bovine: { s0: 0.48, eye: 0.31, mouth: 0.8, tmj: [0.33, 0.03], jawEnd: 0.98, join: [0.15, 0.09], back: 0.4,
    st: [[0, 0.24, 0.21, 0.17, 0.08, 1, 1], [0.05, 0.27, 0.18, 0.03, 0.17, 1, 1], [0.12, 0.27, 0.15, -0.12, 0.2, 1, 0.9], [0.22, 0.26, 0.13, -0.24, 0.215, 0.98, 0.8],
      [0.32, 0.245, 0.12, -0.3, 0.225, 0.95, 0.74], [0.45, 0.22, 0.08, -0.29, 0.17, 0.9, 0.78], [0.6, 0.19, 0.04, -0.26, 0.14, 0.88, 0.84], [0.74, 0.165, 0.02, -0.235, 0.145, 0.9, 0.92],
      [0.85, 0.145, 0, -0.215, 0.16, 0.92, 1], [0.94, 0.115, -0.01, -0.195, 0.165, 0.95, 1], [1, 0.05, -0.02, -0.13, 0.14, 1, 1]],
    lip: [[0.3, 0.02], [0.55, -0.07], [0.8, -0.12], [0.92, -0.12], [1, -0.095]], n: [[0, 2, 2], [0.2, 3, 2.6], [0.5, 2.6, 2.6], [0.8, 2.6, 2.8], [1, 2.2, 2.2]] },
  // A bison bull's: massive and deep, the forehead and poll under a thick mat of hair, the face short and broad, the head
  // carried low.
  bison: { s0: 0.5, eye: 0.36, mouth: 0.84, tmj: [0.36, 0], jawEnd: 0.98, join: [0.15, 0.1], back: 0.4,
    st: [[0, 0.24, 0.2, 0.15, 0.1, 1, 1], [0.05, 0.29, 0.17, 0, 0.2, 1, 1], [0.13, 0.31, 0.14, -0.14, 0.25, 1, 0.92], [0.25, 0.3, 0.12, -0.26, 0.26, 0.96, 0.8],
      [0.36, 0.28, 0.1, -0.3, 0.24, 0.92, 0.78], [0.5, 0.24, 0.06, -0.29, 0.18, 0.9, 0.82], [0.64, 0.2, 0.03, -0.26, 0.16, 0.9, 0.88], [0.78, 0.17, 0.01, -0.23, 0.16, 0.92, 0.95],
      [0.9, 0.14, -0.01, -0.21, 0.165, 0.95, 1], [1, 0.06, -0.02, -0.14, 0.14, 1, 1]],
    lip: [[0.32, 0], [0.6, -0.09], [0.84, -0.13], [0.95, -0.12], [1, -0.1]], n: [[0, 2, 2], [0.2, 2.8, 2.6], [0.6, 2.6, 2.6], [1, 2.3, 2.3]] },
  // A white-tailed deer's (30 cm): slender, the prominent orbits the widest part (0.41), a long muzzle tapering to 0.15.
  cervid: { s0: 0.42, eye: 0.27, mouth: 0.8, tmj: [0.3, 0.03], jawEnd: 0.98, join: [0.15, 0.08], back: 0.5,
    st: [[0, 0.22, 0.19, 0.15, 0.06, 1, 1], [0.06, 0.25, 0.15, 0, 0.14, 0.85, 1], [0.14, 0.25, 0.12, -0.14, 0.17, 0.85, 0.9], [0.26, 0.235, 0.12, -0.2, 0.205, 0.82, 0.75],
      [0.4, 0.2, 0.08, -0.2, 0.15, 0.85, 0.78], [0.55, 0.165, 0.04, -0.17, 0.11, 0.85, 0.82], [0.7, 0.135, 0.02, -0.14, 0.085, 0.88, 0.85], [0.84, 0.11, 0, -0.125, 0.075, 0.9, 0.9],
      [0.93, 0.085, -0.01, -0.115, 0.075, 0.9, 0.95], [1, 0.03, -0.02, -0.07, 0.055, 1, 1]],
    lip: [[0.3, 0.02], [0.6, -0.06], [0.8, -0.075], [0.93, -0.06], [1, -0.04]], n: [[0, 2, 2], [0.3, 2.3, 2.3], [0.7, 2.2, 2.3], [1, 2, 2]] },
  // A Thomson's gazelle's: finer still, a long narrow face with a straight profile.
  antelope: { s0: 0.44, eye: 0.27, mouth: 0.8, tmj: [0.3, 0.03], jawEnd: 0.98, join: [0.15, 0.08], back: 0.5,
    st: [[0, 0.21, 0.18, 0.14, 0.06, 1, 1], [0.06, 0.24, 0.14, -0.01, 0.13, 0.85, 1], [0.15, 0.24, 0.12, -0.14, 0.16, 0.85, 0.9], [0.27, 0.225, 0.11, -0.19, 0.19, 0.8, 0.75],
      [0.4, 0.19, 0.07, -0.19, 0.14, 0.82, 0.78], [0.55, 0.155, 0.04, -0.16, 0.1, 0.85, 0.82], [0.7, 0.125, 0.02, -0.135, 0.078, 0.88, 0.86], [0.84, 0.1, 0, -0.12, 0.068, 0.9, 0.9],
      [0.93, 0.08, -0.01, -0.11, 0.066, 0.9, 0.95], [1, 0.03, -0.02, -0.065, 0.05, 1, 1]],
    lip: [[0.3, 0.02], [0.6, -0.055], [0.8, -0.07], [0.93, -0.06], [1, -0.04]], n: [[0, 2, 2], [0.3, 2.3, 2.3], [0.7, 2.2, 2.3], [1, 2, 2]] },
  // A bull moose's (70 cm): long, the small eyes far back, the bridge of the nose high to the end (a Roman nose), the
  // broad, bulbous, overhanging upper lip.
  moose: { s0: 0.4, eye: 0.25, mouth: 0.78, tmj: [0.28, 0], jawEnd: 0.9, join: [0.14, 0.07], back: 0.5,
    st: [[0, 0.2, 0.17, 0.12, 0.06, 1, 1], [0.06, 0.23, 0.13, -0.02, 0.12, 0.85, 1], [0.15, 0.23, 0.1, -0.15, 0.14, 0.85, 0.9], [0.25, 0.225, 0.08, -0.2, 0.15, 0.85, 0.85],
      [0.4, 0.21, 0.04, -0.21, 0.12, 0.85, 0.85], [0.55, 0.2, 0.02, -0.2, 0.1, 0.85, 0.85], [0.7, 0.2, 0, -0.19, 0.105, 0.85, 0.9], [0.82, 0.19, -0.01, -0.19, 0.12, 0.85, 1],
      [0.92, 0.15, -0.02, -0.17, 0.125, 0.9, 1], [1, 0.06, -0.04, -0.13, 0.1, 1, 1]],
    lip: [[0.3, 0], [0.6, -0.08], [0.78, -0.12], [0.92, -0.13], [1, -0.11]], n: [[0, 2, 2], [0.3, 2.4, 2.4], [0.8, 2.4, 2.6], [1, 2.2, 2.2]] },
  // A domestic sheep's: the convex Roman nose high over a narrow muzzle, the eyes set on the sides.
  sheep: { s0: 0.44, eye: 0.28, mouth: 0.82, tmj: [0.3, 0.03], jawEnd: 0.98, join: [0.15, 0.08], back: 0.5,
    st: [[0, 0.22, 0.19, 0.15, 0.07, 1, 1], [0.06, 0.25, 0.15, 0, 0.14, 0.9, 1], [0.15, 0.25, 0.12, -0.15, 0.17, 0.9, 0.9], [0.28, 0.245, 0.1, -0.22, 0.18, 0.88, 0.78],
      [0.42, 0.23, 0.06, -0.22, 0.14, 0.85, 0.8], [0.56, 0.215, 0.03, -0.19, 0.11, 0.82, 0.82], [0.7, 0.19, 0.01, -0.16, 0.09, 0.85, 0.85], [0.83, 0.15, 0, -0.135, 0.085, 0.88, 0.9],
      [0.93, 0.1, -0.01, -0.12, 0.085, 0.9, 0.95], [1, 0.03, -0.02, -0.07, 0.06, 1, 1]],
    lip: [[0.3, 0.02], [0.6, -0.05], [0.82, -0.07], [0.93, -0.06], [1, -0.04]], n: [[0, 2, 2], [0.3, 2.4, 2.4], [0.7, 2.3, 2.3], [1, 2, 2]] },
  // A bighorn ram's: shorter and heavier, a deep jaw, the profile a little convex.
  ram: { s0: 0.44, eye: 0.28, mouth: 0.82, tmj: [0.3, 0.03], jawEnd: 0.98, join: [0.15, 0.09], back: 0.5,
    st: [[0, 0.23, 0.2, 0.16, 0.07, 1, 1], [0.06, 0.27, 0.16, 0, 0.16, 0.92, 1], [0.15, 0.27, 0.13, -0.15, 0.2, 0.9, 0.9], [0.28, 0.255, 0.11, -0.23, 0.2, 0.88, 0.8],
      [0.42, 0.23, 0.07, -0.23, 0.155, 0.86, 0.8], [0.56, 0.205, 0.04, -0.2, 0.12, 0.85, 0.84], [0.7, 0.18, 0.02, -0.17, 0.1, 0.86, 0.88], [0.83, 0.15, 0, -0.15, 0.095, 0.9, 0.92],
      [0.93, 0.11, -0.01, -0.135, 0.095, 0.92, 0.95], [1, 0.04, -0.02, -0.08, 0.07, 1, 1]],
    lip: [[0.3, 0.02], [0.6, -0.06], [0.82, -0.08], [0.93, -0.07], [1, -0.05]], n: [[0, 2, 2], [0.3, 2.5, 2.4], [0.7, 2.3, 2.3], [1, 2, 2]] },
  // A mountain goat's: long and narrow, a straight profile, small eyes.
  goat: { s0: 0.44, eye: 0.27, mouth: 0.82, tmj: [0.3, 0.03], jawEnd: 0.98, join: [0.15, 0.08], back: 0.5,
    st: [[0, 0.2, 0.17, 0.13, 0.06, 1, 1], [0.06, 0.24, 0.14, -0.02, 0.12, 0.88, 1], [0.15, 0.245, 0.11, -0.15, 0.15, 0.86, 0.9], [0.27, 0.235, 0.1, -0.2, 0.16, 0.84, 0.78],
      [0.42, 0.21, 0.06, -0.2, 0.125, 0.85, 0.8], [0.57, 0.18, 0.03, -0.17, 0.1, 0.86, 0.84], [0.72, 0.15, 0.01, -0.145, 0.085, 0.88, 0.88], [0.85, 0.125, 0, -0.13, 0.08, 0.9, 0.92],
      [0.94, 0.095, -0.01, -0.12, 0.078, 0.92, 0.95], [1, 0.035, -0.02, -0.07, 0.058, 1, 1]],
    lip: [[0.3, 0.02], [0.6, -0.06], [0.82, -0.075], [0.93, -0.065], [1, -0.045]], n: [[0, 2, 2], [0.3, 2.3, 2.3], [0.7, 2.2, 2.3], [1, 2, 2]] },
  // A giraffe's (55 cm): long and narrow, big prominent eyes, the median lump on the forehead, a long tapering muzzle.
  giraffe: { s0: 0.42, eye: 0.26, mouth: 0.82, tmj: [0.3, 0.02], jawEnd: 0.97, join: [0.15, 0.07], back: 0.5,
    st: [[0, 0.17, 0.15, 0.11, 0.06, 1, 1], [0.06, 0.2, 0.12, -0.02, 0.11, 0.85, 1], [0.15, 0.205, 0.1, -0.12, 0.13, 0.85, 0.9], [0.25, 0.2, 0.09, -0.16, 0.15, 0.85, 0.8],
      [0.38, 0.195, 0.06, -0.16, 0.115, 0.85, 0.82], [0.52, 0.17, 0.04, -0.15, 0.09, 0.85, 0.85], [0.68, 0.145, 0.02, -0.135, 0.075, 0.88, 0.88], [0.82, 0.12, 0, -0.12, 0.075, 0.9, 0.92],
      [0.92, 0.09, -0.01, -0.115, 0.075, 0.9, 0.95], [1, 0.03, -0.02, -0.07, 0.055, 1, 1]],
    lip: [[0.3, 0.01], [0.6, -0.06], [0.82, -0.08], [0.93, -0.07], [1, -0.05]], n: [[0, 2, 2], [0.3, 2.3, 2.3], [0.7, 2.2, 2.3], [1, 2, 2]] },
  // A dromedary's (52 cm): a domed forehead with heavy brows over large eyes, a long muzzle and thick lips, the upper one
  // split and hanging over the lower.
  camel: { s0: 0.42, eye: 0.27, mouth: 0.82, tmj: [0.3, 0.02], jawEnd: 0.88, join: [0.14, 0.07], back: 0.5,
    st: [[0, 0.18, 0.15, 0.1, 0.06, 1, 1], [0.06, 0.22, 0.12, -0.04, 0.13, 0.9, 1], [0.15, 0.24, 0.1, -0.13, 0.15, 0.9, 0.9], [0.27, 0.23, 0.09, -0.16, 0.16, 0.88, 0.8],
      [0.4, 0.2, 0.05, -0.16, 0.12, 0.85, 0.82], [0.55, 0.17, 0.02, -0.15, 0.1, 0.85, 0.85], [0.7, 0.15, 0, -0.15, 0.095, 0.88, 0.9], [0.83, 0.135, -0.01, -0.15, 0.1, 0.9, 0.95],
      [0.93, 0.105, -0.02, -0.15, 0.1, 0.92, 1], [1, 0.04, -0.04, -0.12, 0.08, 1, 1]],
    lip: [[0.3, 0], [0.6, -0.07], [0.8, -0.1], [0.93, -0.11], [1, -0.1]], n: [[0, 2, 2], [0.3, 2.3, 2.3], [0.7, 2.3, 2.5], [1, 2.2, 2.2]] },
  // A llama's: short and round, large eyes, a short narrow muzzle with a split lip.
  llama: { s0: 0.45, eye: 0.3, mouth: 0.84, tmj: [0.32, 0.02], jawEnd: 0.95, join: [0.15, 0.08], back: 0.5,
    st: [[0, 0.2, 0.17, 0.12, 0.07, 1, 1], [0.06, 0.25, 0.14, -0.03, 0.15, 0.9, 1], [0.16, 0.27, 0.12, -0.15, 0.18, 0.88, 0.9], [0.3, 0.26, 0.1, -0.2, 0.19, 0.85, 0.78],
      [0.45, 0.22, 0.06, -0.19, 0.14, 0.85, 0.82], [0.6, 0.18, 0.02, -0.17, 0.11, 0.86, 0.86], [0.75, 0.155, 0, -0.16, 0.1, 0.88, 0.92], [0.88, 0.13, -0.01, -0.155, 0.1, 0.9, 0.96],
      [0.96, 0.095, -0.02, -0.14, 0.095, 0.92, 1], [1, 0.04, -0.03, -0.1, 0.075, 1, 1]],
    lip: [[0.32, 0], [0.6, -0.07], [0.82, -0.1], [0.94, -0.1], [1, -0.08]], n: [[0, 2, 2], [0.3, 2.3, 2.3], [0.7, 2.2, 2.4], [1, 2.1, 2.1]] },
  // A pig's (38 cm): heavy jowls, small eyes, a straight profile running down into the round snout and its flat disc,
  // about a quarter of the head across.
  suid: { s0: 0.42, eye: 0.29, mouth: 0.6, tmj: [0.3, -0.04], jawEnd: 0.93, join: [0.13, 0.05], back: 0.5,
    st: [[0, 0.22, 0.16, 0.06, 0.11, 1, 1], [0.06, 0.27, 0.11, -0.1, 0.19, 0.95, 1], [0.15, 0.29, 0.07, -0.23, 0.23, 0.95, 1],
      [0.27, 0.27, 0.05, -0.26, 0.22, 0.9, 1], [0.39, 0.23, 0.03, -0.23, 0.18, 0.9, 0.96], [0.51, 0.19, 0.01, -0.18, 0.145, 0.92, 0.94],
      [0.63, 0.16, 0, -0.15, 0.13, 0.94, 0.95], [0.76, 0.145, 0, -0.135, 0.125, 0.96, 0.97], [0.88, 0.135, 0, -0.125, 0.125, 0.98, 0.98],
      [0.97, 0.13, 0, -0.12, 0.128, 1, 1], [1, 0.125, 0, -0.115, 0.126, 1, 1]],
    lip: [[0.3, -0.04], [0.5, -0.08], [0.7, -0.085], [0.85, -0.085], [1, -0.075]], n: [[0, 2, 2], [0.3, 2.4, 2.4], [0.6, 2.2, 2.2], [1, 2.2, 2.2]] },
  // A wild boar's (45 cm): a long wedge from the high crown and deep jowls down to the snout, small eyes high up.
  boar: { s0: 0.4, eye: 0.27, mouth: 0.58, tmj: [0.3, -0.03], jawEnd: 0.93, join: [0.14, 0.05], back: 0.5,
    st: [[0, 0.2, 0.15, 0.06, 0.1, 1, 1], [0.06, 0.25, 0.11, -0.1, 0.17, 0.95, 1], [0.15, 0.27, 0.07, -0.22, 0.19, 0.92, 1], [0.26, 0.25, 0.05, -0.24, 0.18, 0.88, 0.98],
      [0.38, 0.21, 0.02, -0.21, 0.15, 0.88, 0.94], [0.5, 0.17, 0, -0.165, 0.115, 0.9, 0.9], [0.62, 0.135, -0.01, -0.13, 0.09, 0.92, 0.92], [0.75, 0.11, -0.01, -0.105, 0.078, 0.95, 0.95],
      [0.88, 0.095, -0.01, -0.09, 0.075, 0.97, 0.97], [0.97, 0.09, -0.01, -0.085, 0.078, 1, 1], [1, 0.085, -0.01, -0.08, 0.077, 1, 1]],
    lip: [[0.3, 0], [0.5, -0.06], [0.7, -0.065], [0.85, -0.06], [1, -0.055]], n: [[0, 2, 2], [0.3, 2.4, 2.4], [0.6, 2.2, 2.2], [1, 2.2, 2.2]] },
  // A white rhino's (75 cm, carried low): the occiput raised high at the back, the forehead dipping to a saddle between
  // the horns, the small eyes low and far back, the front horn's base on the nose, the broad square lips.
  rhino: { s0: 0.4, eye: 0.3, mouth: 0.82, tmj: [0.3, -0.03], jawEnd: 0.98, join: [0.13, 0.06], back: 0.5,
    st: [[0, 0.2, 0.17, 0.12, 0.07, 1, 1], [0.05, 0.24, 0.13, -0.02, 0.14, 0.85, 1], [0.15, 0.22, 0.09, -0.14, 0.16, 0.85, 0.9], [0.3, 0.17, 0.05, -0.18, 0.15, 0.85, 0.85],
      [0.45, 0.14, 0.02, -0.18, 0.13, 0.85, 0.85], [0.6, 0.14, 0, -0.17, 0.125, 0.85, 0.88], [0.75, 0.15, -0.01, -0.16, 0.125, 0.85, 0.9], [0.86, 0.15, -0.02, -0.16, 0.13, 0.88, 0.95],
      [0.94, 0.12, -0.03, -0.15, 0.14, 0.95, 1], [1, 0.05, -0.04, -0.12, 0.13, 1, 1]],
    lip: [[0.3, -0.04], [0.6, -0.08], [0.85, -0.1], [0.95, -0.1], [1, -0.09]], n: [[0, 2, 2], [0.3, 2.4, 2.4], [0.8, 2.6, 2.8], [1, 2.4, 2.4]] },
  // A hippo's (75 cm): eyes and ears raised on top of a small braincase, the top of the head dipping in front of them and
  // swelling again over the nostrils; the vast boxy muzzle 0.7 across over the canines and as deep as the face, the jaw
  // deepest at its angle under the eye; the mouth corner far back under the eyes.
  hippo: { s0: 0.38, eye: 0.26, mouth: 0.5, tmj: [0.28, -0.06], jawEnd: 0.97, join: [0.13, 0.05], back: 0.5,
    st: [[0, 0.2, 0.14, 0.05, 0.12, 1, 1], [0.06, 0.26, 0.11, -0.12, 0.2, 0.95, 1], [0.15, 0.29, 0.07, -0.27, 0.26, 0.9, 1],
      [0.27, 0.27, 0.05, -0.32, 0.28, 0.85, 1], [0.4, 0.21, 0.03, -0.31, 0.26, 0.9, 1], [0.55, 0.2, 0.01, -0.31, 0.28, 0.92, 1.04],
      [0.7, 0.23, 0, -0.31, 0.34, 0.95, 1.05], [0.82, 0.24, 0, -0.3, 0.37, 0.95, 1.05], [0.92, 0.23, -0.01, -0.29, 0.37, 0.97, 1.03],
      [0.97, 0.2, -0.02, -0.27, 0.35, 0.98, 1.02], [1, 0.15, -0.02, -0.23, 0.32, 1, 1]],
    lip: [[0.28, -0.05], [0.5, -0.1], [0.75, -0.11], [0.9, -0.11], [1, -0.09]], n: [[0, 2, 2], [0.3, 2.4, 2.4], [0.6, 2.8, 2.8], [1, 2.6, 2.6]] },
  // A lion's (40 cm, without the mane; side photographs): a high crown, the zygomatic arches 0.7 across, forward-facing eyes
  // past the middle of the head, a long straight bridge to a broad square muzzle and a deep chin.
  lion: { s0: 0.6, eye: 0.55, mouth: 0.68, tmj: [0.35, -0.14], jawEnd: 0.95, join: [0.12, 0.05], back: 0.6, noseCap: 0.35,
    st: [[0, 0.3, 0.15, -0.05, 0.12, 1, 1], [0.08, 0.4, 0.13, -0.2, 0.24, 0.84, 1], [0.2, 0.45, 0.11, -0.3, 0.32, 0.8, 0.96],
      [0.33, 0.43, 0.1, -0.34, 0.35, 0.76, 0.92], [0.45, 0.38, 0.1, -0.34, 0.33, 0.72, 0.9], [0.55, 0.32, 0.09, -0.33, 0.27, 0.7, 0.92],
      [0.65, 0.27, 0.04, -0.33, 0.22, 0.72, 0.98], [0.75, 0.22, 0, -0.32, 0.205, 0.74, 1.04], [0.85, 0.17, -0.03, -0.3, 0.2, 0.74, 1.06],
      [0.94, 0.12, -0.04, -0.26, 0.185, 0.76, 1.06], [1, 0.06, -0.04, -0.17, 0.135, 0.82, 1.02]],
    lip: [[0.35, -0.12], [0.6, -0.2], [0.7, -0.21], [0.85, -0.2], [0.95, -0.17], [1, -0.12]], n: [[0, 2, 2], [0.3, 2.3, 2.3], [0.6, 2.4, 2.6], [1, 2.2, 2.2]] },
  // A cheetah's: small and round, a short muzzle, the eyes set high.
  cheetah: { s0: 0.63, eye: 0.56, mouth: 0.66, tmj: [0.36, -0.13], jawEnd: 0.95, join: [0.12, 0.05], back: 0.6, noseCap: 0.35,
    st: [[0, 0.3, 0.16, -0.04, 0.12, 1, 1], [0.08, 0.4, 0.14, -0.18, 0.25, 0.86, 1], [0.2, 0.44, 0.12, -0.27, 0.32, 0.8, 0.96],
      [0.33, 0.43, 0.12, -0.3, 0.34, 0.75, 0.9], [0.45, 0.39, 0.13, -0.3, 0.32, 0.7, 0.88], [0.56, 0.33, 0.12, -0.3, 0.27, 0.66, 0.9],
      [0.66, 0.26, 0.05, -0.3, 0.22, 0.68, 0.96], [0.77, 0.21, 0, -0.29, 0.2, 0.72, 1.02], [0.87, 0.17, -0.03, -0.27, 0.19, 0.72, 1.05],
      [0.95, 0.12, -0.04, -0.23, 0.17, 0.74, 1.04], [1, 0.06, -0.04, -0.15, 0.12, 0.8, 1.02]],
    lip: [[0.35, -0.12], [0.62, -0.19], [0.72, -0.2], [0.85, -0.19], [0.95, -0.16], [1, -0.11]], n: [[0, 2, 2], [0.3, 2.2, 2.3], [0.6, 2.3, 2.5], [1, 2.2, 2.2]] },
  // A domestic cat's (9 cm): round, 0.8 across the cheeks, big forward eyes well forward, a short muzzle.
  cat: { s0: 0.68, eye: 0.6, mouth: 0.7, tmj: [0.38, -0.14], jawEnd: 0.93, join: [0.12, 0.05], back: 0.7, noseCap: 0.3,
    st: [[0, 0.3, 0.16, -0.04, 0.12, 1, 1], [0.08, 0.41, 0.14, -0.18, 0.27, 0.86, 1], [0.2, 0.46, 0.12, -0.28, 0.36, 0.8, 0.98],
      [0.33, 0.46, 0.12, -0.32, 0.4, 0.75, 0.94], [0.46, 0.42, 0.13, -0.33, 0.39, 0.7, 0.9], [0.58, 0.36, 0.13, -0.33, 0.33, 0.66, 0.9],
      [0.68, 0.28, 0.05, -0.33, 0.25, 0.66, 0.96], [0.78, 0.22, 0, -0.31, 0.215, 0.7, 1.02], [0.88, 0.17, -0.03, -0.28, 0.2, 0.72, 1.05],
      [0.95, 0.12, -0.04, -0.24, 0.175, 0.74, 1.04], [1, 0.06, -0.04, -0.15, 0.12, 0.8, 1.02]],
    lip: [[0.35, -0.13], [0.66, -0.21], [0.75, -0.22], [0.87, -0.21], [0.95, -0.17], [1, -0.12]], n: [[0, 2, 2], [0.3, 2.2, 2.3], [0.6, 2.3, 2.5], [1, 2.2, 2.2]] },
  // A grey wolf's (28 cm; side photographs): the crown and the cheek ruff tall and broad behind the eyes (the head 0.7 deep
  // and 0.6 across there with its fur), a moderate stop, a long muzzle tapering to the nose; the mouth runs back under the eye.
  wolf: { s0: 0.44, eye: 0.37, mouth: 0.52, tmj: [0.3, -0.12], jawEnd: 0.95, join: [0.12, 0.05], back: 0.6, noseCap: 0.4,
    st: [[0, 0.28, 0.14, -0.04, 0.1, 1, 1], [0.08, 0.37, 0.12, -0.2, 0.22, 0.85, 1], [0.18, 0.41, 0.1, -0.29, 0.29, 0.8, 0.97],
      [0.28, 0.38, 0.1, -0.31, 0.3, 0.75, 0.92], [0.37, 0.31, 0.1, -0.31, 0.25, 0.72, 0.88], [0.45, 0.25, 0.06, -0.3, 0.18, 0.74, 0.88],
      [0.58, 0.185, 0.02, -0.29, 0.135, 0.78, 0.9], [0.7, 0.135, 0, -0.27, 0.11, 0.82, 0.92], [0.82, 0.095, -0.02, -0.235, 0.095, 0.85, 0.95],
      [0.92, 0.065, -0.03, -0.195, 0.08, 0.88, 0.95], [1, 0.03, -0.03, -0.11, 0.055, 1, 1]],
    lip: [[0.28, -0.12], [0.52, -0.25], [0.7, -0.19], [0.85, -0.14], [0.95, -0.1], [1, -0.06]], n: [[0, 2, 2], [0.3, 2.2, 2.3], [0.6, 2.2, 2.3], [1, 2, 2]] },
  // A Labrador's: a broad skull, a deep stop, a broad deep muzzle with hanging flews.
  dog: { s0: 0.46, eye: 0.4, mouth: 0.5, tmj: [0.3, -0.12], jawEnd: 0.93, join: [0.12, 0.05], back: 0.6, noseCap: 0.32,
    st: [[0, 0.28, 0.14, -0.05, 0.11, 1, 1], [0.08, 0.36, 0.12, -0.2, 0.22, 0.9, 1], [0.18, 0.4, 0.1, -0.28, 0.28, 0.88, 0.97],
      [0.29, 0.39, 0.09, -0.31, 0.29, 0.85, 0.92], [0.38, 0.35, 0.09, -0.31, 0.27, 0.8, 0.9], [0.46, 0.26, 0.04, -0.31, 0.2, 0.78, 0.94],
      [0.58, 0.22, 0.01, -0.31, 0.17, 0.8, 1], [0.7, 0.2, -0.01, -0.3, 0.16, 0.82, 1.02], [0.82, 0.18, -0.02, -0.28, 0.155, 0.84, 1.02],
      [0.92, 0.15, -0.03, -0.25, 0.145, 0.86, 1], [1, 0.07, -0.03, -0.15, 0.1, 1, 1]],
    lip: [[0.3, -0.12], [0.5, -0.25], [0.7, -0.22], [0.85, -0.18], [0.95, -0.15], [1, -0.1]], n: [[0, 2, 2], [0.3, 2.3, 2.3], [0.6, 2.4, 2.6], [1, 2.2, 2.2]] },
  // A spotted hyena's: massive, the jaw muscles making the head broad and deep, a short, deep, blunt muzzle.
  hyena: { s0: 0.52, eye: 0.43, mouth: 0.52, tmj: [0.32, -0.13], jawEnd: 0.95, join: [0.12, 0.05], back: 0.6, noseCap: 0.32,
    st: [[0, 0.3, 0.15, -0.06, 0.12, 1, 1], [0.08, 0.41, 0.13, -0.22, 0.26, 0.85, 1], [0.2, 0.45, 0.1, -0.33, 0.33, 0.8, 1],
      [0.32, 0.42, 0.09, -0.36, 0.34, 0.78, 0.96], [0.43, 0.35, 0.08, -0.35, 0.29, 0.76, 0.94], [0.53, 0.28, 0.04, -0.34, 0.22, 0.8, 0.96],
      [0.65, 0.23, 0.01, -0.32, 0.18, 0.85, 1], [0.77, 0.2, -0.01, -0.3, 0.165, 0.88, 1], [0.88, 0.17, -0.02, -0.27, 0.155, 0.9, 1],
      [0.96, 0.12, -0.03, -0.22, 0.13, 0.92, 1], [1, 0.06, -0.03, -0.14, 0.1, 1, 1]],
    lip: [[0.32, -0.13], [0.52, -0.26], [0.7, -0.22], [0.85, -0.19], [0.95, -0.16], [1, -0.11]], n: [[0, 2, 2], [0.3, 2.3, 2.3], [0.6, 2.4, 2.6], [1, 2.3, 2.3]] },
  // A brown bear's (42 cm with its fur): big, broad and round, 0.77 across the furred cheeks, the domed forehead held
  // broad and high to the eyes and dropping steeply to the muzzle there (a dished face), small eyes at the stop; the
  // muzzle blunt and nearly parallel-sided, 0.3 across, to a broad nose.
  bear: { s0: 0.52, eye: 0.45, mouth: 0.55, tmj: [0.33, -0.13], jawEnd: 0.95, join: [0.12, 0.05], back: 0.6, noseCap: 0.4,
    st: [[0, 0.3, 0.15, -0.06, 0.13, 1, 1], [0.08, 0.42, 0.13, -0.23, 0.27, 0.9, 1], [0.2, 0.47, 0.1, -0.32, 0.36, 0.88, 0.96],
      [0.32, 0.46, 0.09, -0.35, 0.385, 0.85, 0.92], [0.43, 0.41, 0.08, -0.34, 0.345, 0.82, 0.9], [0.5, 0.33, 0.05, -0.32, 0.26, 0.8, 0.9],
      [0.57, 0.25, 0.01, -0.3, 0.185, 0.82, 0.92], [0.66, 0.21, -0.01, -0.28, 0.16, 0.84, 0.94], [0.77, 0.18, -0.02, -0.255, 0.145, 0.86, 0.95],
      [0.88, 0.15, -0.03, -0.225, 0.135, 0.88, 0.95], [0.96, 0.11, -0.04, -0.18, 0.115, 0.9, 0.95], [1, 0.05, -0.04, -0.11, 0.08, 1, 1]],
    lip: [[0.32, -0.12], [0.55, -0.22], [0.7, -0.17], [0.85, -0.13], [0.95, -0.1], [1, -0.07]], n: [[0, 2, 2], [0.3, 2.3, 2.4], [0.6, 2.3, 2.4], [1, 2.1, 2.1]] },
  // A polar bear's: long and narrow, a lower crown, no stop, the bridge of the nose arched (a Roman nose), small eyes.
  polar: { s0: 0.54, eye: 0.47, mouth: 0.56, tmj: [0.33, -0.12], jawEnd: 0.95, join: [0.12, 0.04], back: 0.6, noseCap: 0.4,
    st: [[0, 0.25, 0.13, -0.05, 0.1, 1, 1], [0.08, 0.33, 0.11, -0.19, 0.2, 0.9, 1], [0.2, 0.36, 0.09, -0.27, 0.25, 0.86, 0.96],
      [0.32, 0.34, 0.08, -0.29, 0.255, 0.8, 0.92], [0.44, 0.3, 0.06, -0.28, 0.21, 0.78, 0.9], [0.55, 0.26, 0.03, -0.27, 0.17, 0.8, 0.92],
      [0.67, 0.23, 0.01, -0.25, 0.145, 0.82, 0.94], [0.79, 0.2, -0.01, -0.23, 0.13, 0.85, 0.95], [0.9, 0.16, -0.03, -0.2, 0.115, 0.88, 0.95],
      [1, 0.06, -0.04, -0.11, 0.075, 1, 1]],
    lip: [[0.32, -0.12], [0.55, -0.2], [0.7, -0.16], [0.85, -0.13], [0.95, -0.1], [1, -0.07]], n: [[0, 2, 2], [0.3, 2.2, 2.3], [0.6, 2.2, 2.3], [1, 2.1, 2.1]] },
  // A giant panda's: very broad and round (the jaw muscles of a bamboo eater), a short muzzle.
  panda: { s0: 0.62, eye: 0.53, mouth: 0.62, tmj: [0.36, -0.15], jawEnd: 0.94, join: [0.12, 0.05], back: 0.7, noseCap: 0.35,
    st: [[0, 0.32, 0.16, -0.06, 0.14, 1, 1], [0.08, 0.44, 0.14, -0.24, 0.32, 0.9, 1], [0.2, 0.5, 0.11, -0.35, 0.42, 0.86, 0.97],
      [0.33, 0.49, 0.1, -0.4, 0.46, 0.8, 0.94], [0.46, 0.44, 0.09, -0.4, 0.43, 0.75, 0.92], [0.57, 0.36, 0.06, -0.37, 0.33, 0.72, 0.92],
      [0.67, 0.27, 0.02, -0.33, 0.24, 0.75, 0.94], [0.78, 0.21, -0.01, -0.28, 0.19, 0.8, 0.95], [0.89, 0.16, -0.03, -0.23, 0.155, 0.85, 0.95],
      [0.96, 0.12, -0.04, -0.19, 0.13, 0.9, 0.95], [1, 0.06, -0.04, -0.12, 0.09, 1, 1]],
    lip: [[0.35, -0.15], [0.6, -0.26], [0.75, -0.2], [0.88, -0.16], [0.96, -0.13], [1, -0.09]], n: [[0, 2, 2], [0.3, 2.2, 2.3], [0.6, 2.2, 2.3], [1, 2.1, 2.1]] },
  // A raccoon's: broad cheeks, a short pointed muzzle.
  raccoon: { s0: 0.56, eye: 0.5, mouth: 0.56, tmj: [0.33, -0.12], jawEnd: 0.95, join: [0.12, 0.05], back: 0.6, noseCap: 0.4,
    st: [[0, 0.28, 0.14, -0.05, 0.12, 1, 1], [0.08, 0.38, 0.12, -0.19, 0.27, 0.88, 1], [0.2, 0.42, 0.1, -0.28, 0.36, 0.84, 0.96],
      [0.32, 0.4, 0.09, -0.3, 0.37, 0.78, 0.92], [0.43, 0.34, 0.09, -0.28, 0.3, 0.74, 0.9], [0.53, 0.26, 0.05, -0.25, 0.2, 0.76, 0.9],
      [0.64, 0.19, 0.01, -0.21, 0.14, 0.8, 0.92], [0.76, 0.14, -0.01, -0.17, 0.105, 0.84, 0.94], [0.88, 0.1, -0.02, -0.13, 0.08, 0.88, 0.95],
      [1, 0.04, -0.02, -0.07, 0.05, 1, 1]],
    lip: [[0.32, -0.12], [0.55, -0.19], [0.7, -0.14], [0.85, -0.1], [1, -0.05]], n: [[0, 2, 2], [0.3, 2.2, 2.3], [0.6, 2.2, 2.2], [1, 2, 2]] },
  // A European badger's: a long wedge, flat on top and broad behind, tapering to a pointed, mobile snout; tiny eyes.
  badger: { s0: 0.5, eye: 0.44, mouth: 0.55, tmj: [0.32, -0.1], jawEnd: 0.92, join: [0.12, 0.04], back: 0.6, noseCap: 0.4,
    st: [[0, 0.24, 0.13, -0.05, 0.12, 1, 1], [0.08, 0.31, 0.11, -0.17, 0.24, 0.9, 1], [0.2, 0.33, 0.08, -0.24, 0.28, 0.86, 0.96],
      [0.32, 0.31, 0.07, -0.25, 0.27, 0.82, 0.92], [0.44, 0.27, 0.05, -0.23, 0.22, 0.82, 0.9], [0.56, 0.22, 0.02, -0.2, 0.17, 0.84, 0.9],
      [0.68, 0.17, 0, -0.16, 0.13, 0.86, 0.92], [0.8, 0.13, -0.01, -0.12, 0.1, 0.88, 0.94], [0.92, 0.1, -0.01, -0.095, 0.08, 0.92, 0.95],
      [1, 0.055, -0.01, -0.06, 0.06, 1, 1]],
    lip: [[0.32, -0.1], [0.55, -0.15], [0.7, -0.11], [0.85, -0.08], [1, -0.05]], n: [[0, 2, 2], [0.3, 2.4, 2.3], [0.6, 2.2, 2.2], [1, 2.1, 2.1]] },
  // A river otter's: broad and flat, small eyes high on the head, a blunt muzzle with big whisker pads.
  otter: { s0: 0.56, eye: 0.48, mouth: 0.58, tmj: [0.33, -0.1], jawEnd: 0.93, join: [0.11, 0.04], back: 0.5, noseCap: 0.3,
    st: [[0, 0.22, 0.12, -0.04, 0.14, 1, 1], [0.08, 0.28, 0.1, -0.15, 0.27, 0.88, 1], [0.2, 0.3, 0.08, -0.21, 0.32, 0.84, 0.97],
      [0.33, 0.29, 0.08, -0.23, 0.32, 0.78, 0.94], [0.46, 0.26, 0.06, -0.23, 0.28, 0.76, 0.94], [0.6, 0.21, 0.02, -0.22, 0.25, 0.78, 0.98],
      [0.74, 0.18, -0.01, -0.21, 0.24, 0.8, 1], [0.86, 0.15, -0.02, -0.19, 0.22, 0.82, 1], [0.95, 0.11, -0.02, -0.15, 0.18, 0.86, 1],
      [1, 0.05, -0.02, -0.09, 0.12, 1, 1]],
    lip: [[0.33, -0.1], [0.56, -0.17], [0.72, -0.15], [0.86, -0.13], [0.95, -0.11], [1, -0.07]], n: [[0, 2, 2], [0.3, 2.4, 2.4], [0.6, 2.5, 2.6], [1, 2.3, 2.3]] },
  // A hedgehog's: a small round crown behind a long, pointed, mobile snout.
  hedgehog: { s0: 0.46, eye: 0.4, mouth: 0.62, tmj: [0.33, -0.1], jawEnd: 0.93, join: [0.12, 0.04], back: 0.6, noseCap: 0.4,
    st: [[0, 0.25, 0.13, -0.04, 0.14, 1, 1], [0.1, 0.33, 0.11, -0.17, 0.28, 0.9, 1], [0.24, 0.33, 0.08, -0.23, 0.3, 0.86, 0.96],
      [0.38, 0.27, 0.05, -0.21, 0.22, 0.84, 0.94], [0.52, 0.19, 0.02, -0.16, 0.14, 0.86, 0.94], [0.66, 0.135, -0.01, -0.12, 0.1, 0.88, 0.94],
      [0.8, 0.1, -0.02, -0.09, 0.075, 0.9, 0.95], [0.92, 0.075, -0.02, -0.07, 0.06, 0.95, 0.95], [1, 0.04, -0.02, -0.045, 0.045, 1, 1]],
    lip: [[0.33, -0.1], [0.6, -0.11], [0.8, -0.07], [0.95, -0.05], [1, -0.035]], n: [[0, 2, 2], [0.3, 2.2, 2.2], [1, 2, 2]] },
  // A red squirrel's: a round crown, big eyes high on the head, a short blunt muzzle.
  squirrel: { s0: 0.56, eye: 0.45, mouth: 0.74, tmj: [0.35, -0.12], jawEnd: 0.95, join: [0.12, 0.05], back: 0.6, noseCap: 0.4,
    st: [[0, 0.28, 0.15, -0.05, 0.12, 1, 1], [0.08, 0.38, 0.13, -0.18, 0.27, 0.9, 1], [0.2, 0.42, 0.11, -0.27, 0.33, 0.86, 0.96],
      [0.33, 0.41, 0.12, -0.3, 0.34, 0.8, 0.92], [0.46, 0.36, 0.11, -0.3, 0.3, 0.78, 0.92], [0.58, 0.29, 0.05, -0.27, 0.23, 0.8, 0.95],
      [0.7, 0.23, 0.01, -0.23, 0.18, 0.84, 0.97], [0.82, 0.18, -0.02, -0.19, 0.145, 0.88, 0.98], [0.92, 0.135, -0.03, -0.15, 0.12, 0.92, 1],
      [1, 0.06, -0.03, -0.085, 0.07, 1, 1]],
    lip: [[0.35, -0.12], [0.6, -0.17], [0.75, -0.14], [0.9, -0.11], [1, -0.07]], n: [[0, 2, 2], [0.3, 2.2, 2.3], [0.7, 2.2, 2.3], [1, 2.1, 2.1]] },
  // A house mouse's: a domed head, big eyes, a long pointed muzzle.
  mouse: { s0: 0.54, eye: 0.45, mouth: 0.74, tmj: [0.35, -0.1], jawEnd: 0.92, join: [0.12, 0.04], back: 0.6, noseCap: 0.45,
    st: [[0, 0.26, 0.14, -0.05, 0.11, 1, 1], [0.08, 0.35, 0.12, -0.17, 0.24, 0.9, 1], [0.2, 0.38, 0.1, -0.24, 0.29, 0.86, 0.96],
      [0.33, 0.36, 0.1, -0.25, 0.28, 0.82, 0.92], [0.46, 0.3, 0.07, -0.23, 0.22, 0.82, 0.92], [0.58, 0.22, 0.02, -0.19, 0.16, 0.85, 0.94],
      [0.7, 0.16, -0.01, -0.145, 0.12, 0.88, 0.95], [0.82, 0.115, -0.02, -0.11, 0.09, 0.9, 0.96], [0.92, 0.08, -0.02, -0.08, 0.068, 0.95, 0.98],
      [1, 0.035, -0.02, -0.045, 0.04, 1, 1]],
    lip: [[0.35, -0.1], [0.6, -0.14], [0.75, -0.11], [0.9, -0.075], [1, -0.04]], n: [[0, 2, 2], [0.3, 2.2, 2.2], [1, 2, 2]] },
  // A beaver's: big, blunt and round, deep cheeks, a short deep muzzle, small eyes and ears.
  beaver: { s0: 0.56, eye: 0.45, mouth: 0.72, tmj: [0.35, -0.13], jawEnd: 0.94, join: [0.12, 0.05], back: 0.6, noseCap: 0.35,
    st: [[0, 0.3, 0.16, -0.06, 0.14, 1, 1], [0.08, 0.39, 0.13, -0.2, 0.3, 0.92, 1], [0.2, 0.42, 0.1, -0.31, 0.36, 0.88, 0.98],
      [0.34, 0.4, 0.08, -0.35, 0.36, 0.84, 0.95], [0.48, 0.34, 0.05, -0.34, 0.31, 0.8, 0.95], [0.62, 0.28, 0.01, -0.3, 0.25, 0.82, 0.97],
      [0.75, 0.24, -0.01, -0.27, 0.22, 0.85, 1], [0.87, 0.2, -0.02, -0.24, 0.2, 0.88, 1], [0.95, 0.15, -0.03, -0.2, 0.17, 0.92, 1],
      [1, 0.07, -0.03, -0.13, 0.11, 1, 1]],
    lip: [[0.35, -0.12], [0.6, -0.2], [0.75, -0.18], [0.9, -0.16], [1, -0.11]], n: [[0, 2, 2], [0.3, 2.3, 2.4], [0.7, 2.4, 2.5], [1, 2.2, 2.2]] },
  // A capybara's: deep, blunt and square like a brick, the muzzle as deep as the face, the eyes high and far back, small ears.
  capybara: { s0: 0.45, eye: 0.33, mouth: 0.78, tmj: [0.33, -0.12], jawEnd: 0.95, join: [0.12, 0.05], back: 0.5, noseCap: 0.3,
    st: [[0, 0.25, 0.14, -0.06, 0.1, 1, 1], [0.07, 0.33, 0.12, -0.18, 0.2, 0.94, 1], [0.18, 0.36, 0.09, -0.3, 0.23, 0.92, 0.95],
      [0.3, 0.35, 0.07, -0.35, 0.22, 0.9, 0.9], [0.44, 0.33, 0.05, -0.36, 0.19, 0.9, 0.9], [0.58, 0.31, 0.03, -0.36, 0.175, 0.92, 0.95],
      [0.72, 0.3, 0.01, -0.36, 0.175, 0.94, 1], [0.85, 0.29, -0.01, -0.35, 0.18, 0.96, 1], [0.94, 0.25, -0.02, -0.31, 0.175, 0.97, 1],
      [1, 0.12, -0.03, -0.19, 0.135, 1, 1]],
    lip: [[0.33, -0.12], [0.6, -0.2], [0.78, -0.22], [0.92, -0.21], [1, -0.17]], n: [[0, 2, 2], [0.3, 2.8, 2.6], [0.7, 3.2, 3], [1, 2.4, 2.4]] },
  // A European rabbit's: round, the big eyes high on the sides halfway along it, a blunt deep muzzle with full cheek
  // pads, its bridge arching down to the nose.
  rabbit: { s0: 0.56, eye: 0.47, mouth: 0.78, tmj: [0.35, -0.13], jawEnd: 0.94, join: [0.12, 0.05], back: 0.6, noseCap: 0.35,
    st: [[0, 0.28, 0.14, -0.06, 0.12, 1, 1], [0.08, 0.37, 0.12, -0.2, 0.26, 0.9, 1], [0.2, 0.4, 0.09, -0.29, 0.3, 0.86, 0.96],
      [0.33, 0.39, 0.1, -0.32, 0.31, 0.8, 0.92], [0.46, 0.36, 0.08, -0.32, 0.28, 0.8, 0.94], [0.6, 0.31, 0.03, -0.3, 0.23, 0.82, 0.97],
      [0.73, 0.27, 0, -0.28, 0.205, 0.82, 1], [0.85, 0.23, -0.02, -0.25, 0.185, 0.84, 1.02], [0.94, 0.18, -0.03, -0.21, 0.165, 0.86, 1.02],
      [1, 0.11, -0.04, -0.15, 0.12, 0.92, 1]],
    lip: [[0.35, -0.12], [0.6, -0.17], [0.78, -0.17], [0.9, -0.16], [1, -0.12]], n: [[0, 2, 2], [0.3, 2.2, 2.3], [0.7, 2.3, 2.4], [1, 2.2, 2.2]] },
  // A giant anteater's: a short braincase running into a long tapering tube, the small mouth at its end.
  anteater: { s0: 0.25, eye: 0.2, mouth: 0.97, tmj: [0.2, -0.03], jawEnd: 0.99, join: [0.1, 0.03], back: 0.6, noseCap: 0.4,
    st: [[0, 0.12, 0.08, 0.02, 0.07, 1, 1], [0.05, 0.15, 0.06, -0.04, 0.11, 0.95, 1], [0.13, 0.15, 0.04, -0.07, 0.12, 0.92, 0.98], [0.22, 0.135, 0.03, -0.075, 0.11, 0.92, 0.96],
      [0.35, 0.11, 0.02, -0.07, 0.09, 0.93, 0.95], [0.5, 0.085, 0.01, -0.06, 0.07, 0.94, 0.95], [0.65, 0.065, 0, -0.05, 0.055, 0.95, 0.96], [0.8, 0.05, -0.005, -0.04, 0.043, 0.96, 0.97],
      [0.92, 0.04, -0.008, -0.035, 0.035, 0.98, 0.98], [1, 0.025, -0.008, -0.025, 0.025, 1, 1]],
    lip: [[0.2, -0.02], [0.5, -0.04], [0.8, -0.03], [0.97, -0.02], [1, -0.015]], n: [[0, 2, 2], [1, 2, 2]] },
};

const SPECIES_DEFS = {
  horse: { label: 'Horse', fur: 0.05, headRef: HEAD.equid, fam: UNGULATE, ref: REF.equid, withers: 0, marks: { hooks: 0.022, fossa: 0.03, ribs: 0.015, girth: 0.025, breast: 0.05, withers: 0.01 }, H: 1.6,
    neckLen: 0.5, headAng: 60, headLen: 0.4, eye: 0.046, eyeEl: 24, face: { crest: 0.22 },
    nostril: 0.34, nostrilA: 0.45, lipDepth: 0.32,
    foot: 'hoof', ear: { style: 'pointed', len: 0.26, w: 0.42, s: 0.07, a: 0.42, spread: 12, tilt: 6, turn: 30, cup: 0.6 },
    tail: { style: 'hair', len: 0.26, thk: 0.035, set: -50, hair: 2.7, hairW: 3.2 }, mane: { style: 'horse', h: 0.1 }, points: 0.45, countershade: 0.1,
    palette: pal({ body: '#7b4a2a', belly: '#9a6a46', marking: '#24170f', mane: '#1e1410', hoof: '#2e2724', nose: '#3a2d29', skin: '#3d302b' }) },
  zebra: { label: 'Plains Zebra', fur: 0.05, headRef: HEAD.equid, fam: UNGULATE, H: 1.33, rump: 0.99, withers: 0,
    neckLen: 0.46, headAng: 58, headLen: 0.39, eye: 0.042, face: { crest: 0.22 }, 
    foot: 'hoof', ear: { style: 'pointed', len: 0.33, w: 0.5, s: 0.07, a: 0.42, spread: 16, tilt: 4, turn: 30, cup: 0.6 },
    tail: { style: 'tuft', len: 0.36, thk: 0.022, set: -70, tuft: 2.2 }, mane: { style: 'crest', h: 0.09 }, pattern: 'stripes', countershade: 0.3,
    palette: pal({ body: '#f2efe6', belly: '#f6f3ec', marking: '#1b1a19', pattern: '#161515', mane: '#1a1918', hoof: '#2a2725', nose: '#1e1c1b', skin: '#3a3533' }),
    ref: REF.equid, refLen: 1.05, refDepth: 1.05, refW: 1.04, foreBulkR: 1.04, hindBulkR: 1.04, marks: { hooks: 0.02, fossa: 0.025, ribs: 0.015, girth: 0.025, breast: 0.05, withers: 0.01 }, },
  donkey: { label: 'Donkey', headRef: HEAD.equid, fam: UNGULATE, H: 1.2, rump: 1.0, withers: 0,
    neckLen: 0.44, headAng: 56, headLen: 0.45, eye: 0.04, face: { crest: 0.22 }, 
    foot: 'hoof', ear: { style: 'long', len: 0.55, w: 0.36, s: 0.07, a: 0.42, spread: 20, tilt: 6, turn: 30, cup: 0.6 },
    tail: { style: 'tuft', len: 0.42, thk: 0.02, set: -72, tuft: 2 }, mane: { style: 'crest', h: 0.07 }, muzzle: 'light', muzzleS: 0.55, dorsal: true, countershade: 0.45,
    palette: pal({ body: '#8b847c', belly: '#d9d3c8', marking: '#2a2622', mane: '#2a2622', hoof: '#33302d', nose: '#2b2826' }),
    ref: REF.equid, refNeck: 0.95, foreBulkR: 0.92, hindBulkR: 0.92, marks: { hooks: 0.03, fossa: 0.03, ribs: 0.02, girth: 0.025, breast: 0.04, withers: 0.005 }, },
  // An onager (Asiatic wild ass): a donkey's build on longer, slimmer legs, with shorter ears; sandy above, white
  // below and on the legs, a dark stripe down the back and a short dark mane.
  onager: { label: 'Onager', headRef: HEAD.equid, fam: UNGULATE, H: 1.22, rump: 1.0, withers: 0,
    neckLen: 0.44, headAng: 56, headLen: 0.42, eye: 0.042, face: { crest: 0.22 },
    foot: 'hoof', ear: { style: 'long', len: 0.42, w: 0.38, s: 0.07, a: 0.42, spread: 18, tilt: 6, turn: 30, cup: 0.6 },
    tail: { style: 'tuft', len: 0.36, thk: 0.02, set: -72, tuft: 2 }, mane: { style: 'crest', h: 0.07 }, muzzle: 'light', muzzleS: 0.6, dorsal: true, socks: 1, countershade: 0.7,
    palette: pal({ body: '#c09a6a', belly: '#f1ebe0', marking: '#4a3426', mane: '#3a2a20', hoof: '#33302d', nose: '#2b2826' }),
    ref: REF.equid, refLen: 1.04, refW: 0.92, refDepth: 0.95, foreBulkR: 0.88, hindBulkR: 0.9, marks: { hooks: 0.03, fossa: 0.03, ribs: 0.02, girth: 0.025, breast: 0.04, withers: 0.005 }, },
  cow: { label: 'Dairy Cow', fur: 0.05, headRef: HEAD.bovine, fam: UNGULATE, marks: { hooks: 0.11, fossa: 0.06, ribs: 0.02, girth: 0.03, breast: 0.05, withers: 0.025, spine: 0.03 }, H: 1.42, rump: 1.0, 
    neckLen: 0.3, headAng: 62, headLen: 0.36, eye: 0.05, eyeEl: 20,
    ear: { style: 'pointed', len: 0.3, w: 0.55, s: 0.12, a: 1.15, spread: 75, tilt: -10, turn: 40, cup: 0.4 }, horns: { style: 'cattle', len: 0.32, thk: 0.06, s: 0.04, a: 0.95 },
    tail: { style: 'tuft', len: 0.62, thk: 0.022, set: -84, tuft: 2.4 }, pattern: 'patches', countershade: 0.1, muzzle: 'light', muzzleS: 0.8, planum: 1.6, udder: 0.13,
    palette: pal({ body: '#f1ede4', belly: '#f4f0e8', pattern: '#1c1a19', marking: '#1c1a19', nose: '#d99a96', skin: '#d99a96', horn: '#e2d6b6', hoof: '#3b3330' }),
    ref: REF.bovine, withers: 0, },
  deer: { label: 'White-tailed Deer', headRef: HEAD.cervid, fam: UNGULATE, marks: { hooks: 0.06, fossa: 0.06, ribs: 0.03, girth: 0.04, breast: 0.06, withers: 0.04 }, hoofWall: 48, H: 1.0, rump: 1.02, neckLen: 0.48,
    headAng: 55, headLen: 0.31, eye: 0.06, face: { pit: 0.5 }, 
    ear: { style: 'pointed', len: 0.5, w: 0.56, s: 0.1, a: 0.85, spread: 45, tilt: 4, turn: 35, cup: 0.6 }, horns: { style: 'whitetail', len: 1.15, thk: 0.075, s: 0.09, a: 0.5, tines: 4 },
    tail: { style: 'flat', len: 0.2, thk: 0.035, set: -20, flat: 2 }, tailUnder: true, rumpPatch: true, countershade: 0.55, muzzle: 'dark', muzzleS: 0.9,
    palette: pal({ body: '#9a6b42', belly: '#efe7da', marking: '#2a1d14', nose: '#1d1715', horn: '#cbb48c' }),
    ref: REF.cervid, withers: 0, },
  // An elk (wapiti) bull: a big deer with long antlers, a long main beam swept back carrying six tines; a dark brown,
  // shaggy neck and legs, a tan body and a cream rump patch round a short tail.
  elk: { label: 'Elk', fur: 0.06, headRef: HEAD.cervid, fam: UNGULATE, gaitsLike: 'deer', marks: { hooks: 0.06, fossa: 0.06, ribs: 0.03, girth: 0.04, breast: 0.06, withers: 0.04 }, hoofWall: 48, H: 1.42, rump: 0.98, neckLen: 0.46,
    headAng: 42, headLen: 0.34, eye: 0.042, face: { pit: 0.9 },
    ear: { style: 'pointed', len: 0.42, w: 0.5, s: 0.1, a: 0.85, spread: 45, tilt: 4, turn: 35, cup: 0.6 }, horns: { style: 'antlers', len: 1.9, thk: 0.075, s: 0.1, a: 0.5, tines: 6 },
    tail: { style: 'flat', len: 0.08, thk: 0.03, set: -40 }, rumpPatch: true, frontMane: 0.6, legZone: 'mane', countershade: 0, grain: 1.4,
    palette: pal({ body: '#c09a6a', belly: '#e6d6b4', mane: '#4a3424', marking: '#2a1d14', horn: '#cbb48c', nose: '#1d1715' }),
    ref: REF.cervid, withers: 0, refDepth: 1.06, refW: 1.06, foreBulkR: 1.06, hindBulkR: 1.06, },
  // A mule deer buck: big, mule-like ears, a white rump patch round a short, white, black-tipped tail, a grey-brown coat
  // with a white throat and muzzle, and antlers whose tines fork.
  muleDeer: { label: 'Mule Deer', headRef: HEAD.cervid, fam: UNGULATE, gaitsLike: 'deer', marks: { hooks: 0.06, fossa: 0.06, ribs: 0.03, girth: 0.04, breast: 0.06, withers: 0.04 }, hoofWall: 48, H: 0.98, rump: 1.02, neckLen: 0.46,
    headAng: 55, headLen: 0.32, eye: 0.062, face: { pit: 0.8 },
    ear: { style: 'pointed', len: 0.74, w: 0.62, s: 0.1, a: 0.85, spread: 55, tilt: 4, turn: 35, cup: 0.6 }, horns: { style: 'whitetail', len: 1.1, thk: 0.075, s: 0.09, a: 0.5, tines: 4 },
    tail: { style: 'thin', len: 0.17, thk: 0.04, set: -60 }, tailTip: 0.3, tailTipZone: 'marking', rumpPatch: true, countershade: 0.45, muzzle: 'light', muzzleS: 0.75,
    palette: pal({ body: '#8c7b68', belly: '#ece6dc', marking: '#1d1715', nose: '#1d1715', horn: '#cbb48c' }),
    ref: REF.cervid, withers: 0, refW: 1.02, },
  // A fallow buck: a medium deer with broad palmate antlers; reddish fawn dappled with white spots, white below, a
  // white rump patch under a long tail.
  fallowDeer: { label: 'Fallow Deer', headRef: HEAD.cervid, fam: UNGULATE, gaitsLike: 'deer', marks: { hooks: 0.06, fossa: 0.06, ribs: 0.03, girth: 0.04, breast: 0.06, withers: 0.04 }, hoofWall: 48, H: 0.9, rump: 1.02, neckLen: 0.46,
    headAng: 55, headLen: 0.31, eye: 0.064, face: { pit: 0.6 },
    ear: { style: 'pointed', len: 0.5, w: 0.5, s: 0.1, a: 0.85, spread: 50, tilt: 4, turn: 35, cup: 0.6 }, horns: { style: 'palmate', len: 1.0, thk: 0.06, s: 0.1, a: 0.55, tines: 7, cup: 0.12 },
    tail: { style: 'flat', len: 0.24, thk: 0.035, set: -30, flat: 1.6 }, tailUnder: true, rumpPatch: true, pattern: 'spots', spotTorso: true, spotFreq: 12, spotSize: 0.22, countershade: 0.5,
    palette: pal({ body: '#9c6436', belly: '#efe6d6', pattern: '#f3ecdc', marking: '#1d1715', nose: '#1d1715', horn: '#cbb48c' }),
    ref: REF.cervid, withers: 0, },
  // A deep chest, thick ruff and full tail; a grizzled agouti coat with a dark saddle, tawny legs, pale lips and
  // cheeks under a dark nose, and a dark tail tip.
  wolf: { label: 'Gray Wolf', fur: 0.11, headRef: HEAD.wolf, fam: CANID, H: 0.8, rump: 0.97, neckLen: 0.32,
    headAng: 22, headLen: 0.35, eye: 0.044, saddle: 0.26, countershade: 0.6, muzzle: 'light', muzzleS: 0.45, muzzleLow: true, cheeks: true,
    tail: { style: 'bushy', len: 0.55, thk: 0.07, set: -62, curl: 12, bush: 0.85 }, tailTip: 0.12, tailTipZone: 'marking', legZone: 'mane', grain: 2.4,
    palette: pal({ body: '#8b8276', belly: '#e6dfd1', marking: '#57504a', mane: '#b09673', eye: '#b9892c', nose: '#1a1817' }),
    ref: REF.canid, withers: 0, refDepth: 1.06, refW: 1.14, foreBulkR: 1.08, hindBulkR: 1.05,
    },
  cat: { label: 'Domestic Cat', headRef: HEAD.cat, earInner: 'skin', fam: FELID, H: 0.25, rump: 1.04, neckLen: 0.3,
    // A brown mackerel tabby, eyes set into the face.
    headAng: 12, headLen: 0.34, eye: 0.124, eyeInset: 0.74, eyeYaw: 40,
    ear: { len: 0.36, w: 0.58 }, tail: { len: 1.15, thk: 0.034, set: -25, curl: 42, tipCurl: 25 }, pattern: 'tabby', countershade: 0.55, cheeks: true, grain: 1.6,
    palette: pal({ body: '#8f7b5e', belly: '#dccfb6', pattern: '#2e2419', marking: '#2e2419', eye: '#a9a83c', nose: '#c27c72', skin: '#d99a92' }),
    ref: REF.felid, withers: 0, refLen: 1.1, refDepth: 1.08, refW: 1.12, foreBulkR: 0.88, hindBulkR: 0.94, },
  // Big cats: heavy forelimbs, a broad, deep body and a broad head.
  lion: { label: 'Lion', headRef: HEAD.lion, fam: FELID, H: 1.15, rump: 0.98, neckLen: 0.3,
    headAng: 18, headLen: 0.36, eye: 0.052, pupil: 'round',
    ear: { style: 'round', len: 0.17, w: 0.6, s: 0.24, a: 0.8 }, tail: { style: 'tuft', len: 0.8, thk: 0.028, set: -60, curl: 20, tuft: 2.6 }, mane: { style: 'lion', size: 0.95 }, countershade: 0.45, cheeks: true, earTip: 0.4,
    palette: pal({ body: '#c09356', belly: '#e9d4ae', marking: '#3a2a1c', mane: '#6b4425', eye: '#b8862a', nose: '#6a3d35' }),
    ref: REF.felid, withers: 0, refW: 0.94,
    foreBulkR: 1.15, hindBulkR: 1.08, },
  tiger: { label: 'Bengal Tiger', headRef: HEAD.lion, fam: FELID, H: 1.0, rump: 1.0, neckLen: 0.28,
    headAng: 15, headLen: 0.355, eye: 0.052, pupil: 'round', ear: { style: 'round', len: 0.17, w: 0.6, s: 0.24, a: 0.82 },
    tail: { style: 'thin', len: 0.95, thk: 0.045, set: -45, curl: 25, tipCurl: 15 }, pattern: 'tiger', countershade: 0.55, cheeks: true, earZone: 'pattern',
    palette: pal({ body: '#d27a2c', belly: '#f3ead8', pattern: '#1b1310', marking: '#1b1310', eye: '#c8a034', nose: '#c07a72' }),
    ref: REF.felid, withers: 0, refLen: 1.2, refDepth: 1.1,
    foreBulkR: 1.2, hindBulkR: 1.12,
    },
  // Built by its own builder (see ELEPHANT); these numbers are its scales: len, the torso from the point of shoulder
  // to the point of buttock, depth, withers to belly line (× shoulder height); headLen, snout, eye, ear.len, tusks
  // and tail are the reference sizes the headSize, muzzleLen, earSize and tail sliders scale.
  elephant: { label: 'African Elephant', fur: 0, builder: 'elephant', fam: { stance: 'graviportal', nose: 'none' }, H: 3.0, len: 1.1, depth: 0.575, rump: 0.84,
    neckLen: 0.08, headLen: 0.4, snout: 0.5, eye: 0.021, nails: 4, countershade: 0, grain: 0, crease: { cell: 9, width: 0.07, dark: 0.78, zones: ['body', 'belly', 'skin', 'marking'] },
    ear: { style: 'fan', len: 1 }, trunk: { len: 1 }, tusks: { style: 'elephant', len: 0.45, thk: 0.07 },
    tail: { style: 'tuft', len: 0.37, thk: 0.017 }, gaits: { walk: 'walk', trot: 'amble', gallop: null }, pantograph: 1,
    palette: pal({ body: '#867f77', belly: '#776f68', marking: '#6c665f', pattern: '#57524c', mane: '#22201e', skin: '#8f7d77', hoof: '#d4cbba', teeth: '#efe6cf', nose: '#4b4542', lid: '#59524c', eye: '#3c2a1e', mouth: '#a27270' }) },
  // An African forest elephant: the bush elephant's builder at a smaller size, with rounder ears and slimmer,
  // straighter tusks.
  forestElephant: { label: 'African Forest Elephant', fur: 0, builder: 'elephant', gaitsLike: 'elephant', fam: { stance: 'graviportal', nose: 'none' }, H: 2.25, len: 1.1, depth: 0.575, rump: 0.86,
    neckLen: 0.08, headLen: 0.4, snout: 0.5, eye: 0.022, nails: 5, countershade: 0, grain: 0, crease: { cell: 9, width: 0.07, dark: 0.78, zones: ['body', 'belly', 'skin', 'marking'] },
    ear: { style: 'fan', len: 0.8 }, trunk: { len: 1 }, tusks: { style: 'elephant', len: 0.4, thk: 0.055, curve: 0.5 },
    tail: { style: 'tuft', len: 0.37, thk: 0.017 }, gaits: { walk: 'walk', trot: 'amble', gallop: null }, pantograph: 1,
    palette: pal({ body: '#6f6a64', belly: '#655f5a', marking: '#5c5751', pattern: '#4a4641', mane: '#22201e', skin: '#7a6c66', hoof: '#cfc6b5', teeth: '#efe6cf', nose: '#423d3a', lid: '#4c4642', eye: '#3c2a1e', mouth: '#a27270' }) },
  // An Asian elephant: the bush elephant's builder with a back that arches highest over the loin, a twin-domed crown,
  // small ears and short tusks; darker grey.
  asianElephant: { label: 'Asian Elephant', fur: 0, builder: 'elephant', gaitsLike: 'elephant', fam: { stance: 'graviportal', nose: 'none' }, H: 2.75, len: 1.1, depth: 0.575, rump: 0.86,
    arch: 0.07, dome: 0.12,
    neckLen: 0.08, headLen: 0.42, snout: 0.5, eye: 0.022, nails: 5, countershade: 0, grain: 0, crease: { cell: 9, width: 0.07, dark: 0.78, zones: ['body', 'belly', 'skin', 'marking'] },
    ear: { style: 'fan', len: 0.55 }, trunk: { len: 1 }, tusks: { style: 'elephant', len: 0.22, thk: 0.06 },
    tail: { style: 'tuft', len: 0.42, thk: 0.017 }, gaits: { walk: 'walk', trot: 'amble', gallop: null }, pantograph: 1,
    palette: pal({ body: '#5f5a56', belly: '#57524e', marking: '#4f4a46', pattern: '#403c39', mane: '#22201e', skin: '#8a7470', hoof: '#cfc6b5', teeth: '#efe6cf', nose: '#3c3735', lid: '#46413e', eye: '#3c2a1e', mouth: '#a27270' }) },
  giraffe: { label: 'Giraffe', headRef: HEAD.giraffe, fam: UNGULATE, H: 3.0, rump: 0.82, withers: 0,
    neckLen: 0.66, headAng: 60, headLen: 0.19, eye: 0.056, 
    ear: { style: 'pointed', len: 0.4, w: 0.42, s: 0.12, a: 1.05, spread: 70, tilt: -5, turn: 35 }, horns: { style: 'ossicones', len: 0.45, thk: 0.07, s: 0.1, a: 0.42 },
    tail: { style: 'tuft', len: 0.3, thk: 0.012, set: -80, tuft: 2.5 }, mane: { style: 'crest', h: 0.025 }, pattern: 'giraffe', countershade: 0,
    palette: pal({ body: '#e5cf9e', belly: '#efe0bd', pattern: '#9b5a2a', mane: '#6a3b1c', hoof: '#2e2724', horn: '#5a3a1f', nose: '#4a3a32' }),
    ref: REF.giraffe, refNeck: 1.08, },
  bear: { label: 'Brown Bear', fur: 0.12, headRef: HEAD.bear, earInner: 'body', fam: URSID, H: 1.1, rump: 0.97, withers: 0.08, neckLen: 0.26,
    headAng: 22, headLen: 0.4, countershade: 0.1, muzzle: 'light', muzzleS: 0.7,
    eye: 0.024,
    palette: pal({ body: '#6b4a2e', belly: '#5d3f27', marking: '#3a2818', hoof: '#2a2420', nose: '#161210' }),
    ref: REF.ursid, refLen: 1.1, humpTop: 0.95, withersFront: 0.2, withersBack: 0.4,
    },
  // An American black bear: smaller than a brown bear and without its shoulder hump, with a straighter face, a tan
  // muzzle and taller ears; glossy black.
  blackBear: { label: 'American Black Bear', fur: 0.1, headRef: HEAD.bear, earInner: 'body', fam: URSID, H: 0.92, rump: 1.0, withers: 0, neckLen: 0.28,
    headAng: 20, headLen: 0.38, snoutW: 0.9, eye: 0.028, countershade: 0, muzzle: 'light', muzzleS: 0.62,
    ear: { style: 'round', len: 0.24, w: 0.6, s: 0.2, a: 0.82 },
    palette: pal({ body: '#1d1a19', belly: '#9a7a58', marking: '#141211', hoof: '#2a2420', nose: '#161210' }),
    ref: REF.ursid, refW: 0.92, refDepth: 0.96, },
  pig: { label: 'Domestic Pig', fur: 0.03, headRef: HEAD.suid, earInner: 'skin', fam: UNGULATE, marks: { breast: 0.03 }, H: 0.8, rump: 1.02, neckLen: 0.06,
    headAng: 30, headLen: 0.44, snoutLen: 0.74, snoutW: 1.12, eye: 0.035, nose: 'disc', eyeYaw: 50,
    ear: { style: 'semiPrick', len: 0.42, w: 0.58, s: 0.2, a: 0.75, spread: 30, tilt: 8, turn: 10, cup: 0.18, breakU: 0.62 }, tail: { style: 'curly', len: 0.3, thk: 0.018, turns: 1.6 },
    countershade: 0, palette: pal({ body: '#eab3a4', belly: '#ebb8aa', skin: '#e39a8c', nose: '#d98b80', mouth: '#9c4c4a', hoof: '#a08070' }),
    ref: REF.suid, withers: 0, },
  // A compact body under a large head.
  rabbit: { label: 'Rabbit', headRef: HEAD.rabbit, earInner: 'skin', fam: RODENT, H: 0.15, rump: 1.2, neckLen: 0.18,
    headAng: 18, headLen: 0.62, padW: 0.5, padH: 0.7, padD: 0.7, eye: 0.1, eyeYaw: 75, crouch: 0.9, incisors: 0.07,
    ear: { style: 'long', len: 0.81, w: 0.32, s: 0.18, a: 0.5, spread: 14, tilt: 22, turn: 18, cup: 0.6 }, tail: { style: 'fluffy', len: 0.3, thk: 0.07, set: 40 },
    countershade: 0.5, tailTip: 1, tailTipZone: 'belly', palette: pal({ body: '#9a8068', belly: '#eee4d6', skin: '#dba59a', nose: '#c98b84', eye: '#2a1b12' }),
    ref: REF.rabbit, },
  // A European hare: longer and leaner than a rabbit, on long hind legs, with long black-tipped ears and amber eyes;
  // grizzled tawny brown and white below.
  hare: { label: 'European Hare', headRef: HEAD.rabbit, earInner: 'skin', fam: RODENT, gaitsLike: 'rabbit', H: 0.2, rump: 1.15, neckLen: 0.2,
    headAng: 18, headLen: 0.48, padW: 0.5, padH: 0.7, padD: 0.7, eye: 0.095, eyeYaw: 75, crouch: 0.85, incisors: 0.07,
    ear: { style: 'long', len: 1.12, w: 0.3, s: 0.18, a: 0.5, spread: 14, tilt: 22, turn: 18, cup: 0.6 }, earTip: 0.16, tail: { style: 'fluffy', len: 0.32, thk: 0.07, set: 40 },
    countershade: 0.5, grain: 1.6, palette: pal({ body: '#9a7a52', belly: '#eee4d6', marking: '#1a1614', skin: '#d8a090', nose: '#b07a70', eye: '#b8862a' }),
    ref: REF.rabbit, refLen: 1.15, refW: 0.78, refDepth: 0.88, },
  // A stocky retriever: deep, broad chest, thick legs and neck, broad skull and muzzle, thick "otter" tail; pale
  // yellow coat.
  dog: { label: 'Labrador Dog', headRef: HEAD.dog, fam: CANID, H: 0.58, rump: 0.98, neckLen: 0.3,
    headAng: 15, headLen: 0.42, eye: 0.045, padW: 0.7, padH: 0.7,
    lipDepth: 0.38, lipInset: 0.04,
    ear: { style: 'floppy', len: 0.46, w: 0.38, s: 0.22, a: 1.05, spread: 6, droop: 0.98, hang: 76, cup: 0.06, innerW: 0 }, tail: { style: 'thin', len: 0.55, thk: 0.085, set: -18, curl: -6 },
    countershade: 0.15, palette: pal({ body: '#e2c38c', belly: '#ecd4a8', nose: '#2a1d18', eye: '#5a3a1c' }),
    ref: REF.retriever, withers: 0, refDepth: 1.08, refW: 1.3, refLen: 0.95, foreBulkR: 1.3, hindBulkR: 1.25,
    },
  fox: { label: 'Red Fox', fur: 0.1, headRef: HEAD.wolf, fam: CANID, H: 0.4, rump: 1.0, neckLen: 0.3,
    headAng: 18, headLen: 0.36, eye: 0.064, pupil: 'slit', slitW: 0.3,
    ear: { len: 0.45, w: 0.58 }, tail: { style: 'bushy', len: 0.95, thk: 0.1, set: -35, curl: 10, bush: 1.0 }, points: 0.55, tailTip: 0.14, tailTipZone: 'belly', earTip: 0.0, earZone: 'marking', countershade: 0.6, cheeks: true, grain: 1.5,
    palette: pal({ body: '#c4561e', belly: '#efe6da', marking: '#231a16', eye: '#c08c2a', nose: '#181412' }),
    ref: REF.canid, withers: 0, refLen: 1.14, foreBulkR: 0.88, hindBulkR: 0.9, },
  // A gray fox: a compact, short-legged fox; grizzled silver-grey above, a rufous band along the lower flank and
  // rufous legs, a white throat and cheeks, and a black tail tip.
  grayFox: { label: 'Gray Fox', fur: 0.09, headRef: HEAD.wolf, fam: CANID, H: 0.36, rump: 1.0, neckLen: 0.3,
    headAng: 18, headLen: 0.33, eye: 0.075,
    ear: { len: 0.4, w: 0.6 }, tail: { style: 'bushy', len: 0.95, thk: 0.09, set: -35, curl: 10, bush: 0.9 }, tailTip: 0.14, tailTipZone: 'pattern', flankStripe: true, legZone: 'marking', countershade: 0.65, cheeks: true, grain: 1.8,
    palette: pal({ body: '#8f8a84', belly: '#efe8de', marking: '#a8714a', pattern: '#1a1614', eye: '#c08c2a', nose: '#181412' }),
    ref: REF.canid, withers: 0, refLen: 1.1, foreBulkR: 0.88, hindBulkR: 0.9, },
  hyena: { label: 'Spotted Hyena', fur: 0.08, headRef: HEAD.hyena, earInner: 'body', fam: CANID, H: 0.85, rump: 0.8, withers: 0, neckLen: 0.34,
    headAng: 20, headLen: 0.36, eye: 0.04, padW: 0.8, padH: 0.8,
    ear: { style: 'round', len: 0.27, w: 0.5 }, tail: { style: 'bushy', len: 0.38, thk: 0.035, set: -70, bush: 0.6 }, mane: { style: 'crest', h: 0.05 }, pattern: 'hyena', spotFreq: 13, spotSize: 0.34, countershade: 0.2, muzzle: 'dark', muzzleS: 0.4,
    palette: pal({ body: '#b49a6c', belly: '#c8b38a', pattern: '#3a2b1e', marking: '#2d241b', mane: '#3a2b1e', nose: '#151110' }),
    ref: REF.hyena,
    foreBulkR: 1.12, hindBulkR: 1.05, },
  // A striped hyena: a long mane along the back, big pointed ears, a black throat; grey-straw with black stripes across
  // the body and legs; the hindquarters lower than the shoulders.
  stripedHyena: { label: 'Striped Hyena', fur: 0.1, headRef: HEAD.hyena, earInner: 'body', fam: CANID, H: 0.72, rump: 0.84, withers: 0, neckLen: 0.34,
    headAng: 20, headLen: 0.34, eye: 0.042, padW: 0.8, padH: 0.8,
    ear: { style: 'pointed', len: 0.42, w: 0.55, s: 0.2, a: 0.6, spread: 20, tilt: 8 }, tail: { style: 'bushy', len: 0.5, thk: 0.05, set: -60, bush: 0.9 }, mane: { style: 'crest', h: 0.12, back: 0.95 }, pattern: 'tiger', stripeFreq: 8, stripeW: 0.45, bodyStripes: true, throat: 0.7, countershade: 0.2, muzzle: 'dark', muzzleS: 0.4,
    palette: pal({ body: '#999079', belly: '#b0a691', pattern: '#3a332b', marking: '#1e1a17', mane: '#4a443c', nose: '#151110' }),
    ref: REF.hyena, foreBulkR: 1.05, hindBulkR: 1.0, },
  // An African wild dog: a lean, long-legged dog with big round ears and a dark muzzle; a coat blotched black, tan and
  // cream, no two alike, and a white-tipped tail.
  wildDog: { label: 'African Wild Dog', fur: 0.05, headRef: HEAD.wolf, fam: CANID, H: 0.7, rump: 0.98, neckLen: 0.32,
    headAng: 20, headLen: 0.3, eye: 0.05,
    ear: { style: 'round', len: 0.48, w: 0.7, s: 0.2, a: 0.62, spread: 18, tilt: 6, cup: 0.6 }, tail: { style: 'bushy', len: 0.5, thk: 0.045, set: -55, curl: 10, bush: 0.6 }, tailTip: 0.3, tailTipZone: 'belly',
    pattern: 'patches', patternScale: 0.4, muzzle: 'dark', muzzleS: 0.4, countershade: 0,
    palette: pal({ body: '#a7824a', belly: '#efe6d4', pattern: '#1e1a16', marking: '#1a1614', nose: '#141110' }),
    ref: REF.canid, withers: 0, refW: 0.86, refDepth: 0.94, foreBulkR: 0.9, hindBulkR: 0.9, },
  cheetah: { label: 'Cheetah', fur: 0.06, headRef: HEAD.cheetah, fam: FELID, marks: { hooks: 0.04, fossa: 0.03, ribs: 0.04, girth: 0.05, breast: 0.05, scapula: 0.06, spine: 0.015 }, H: 0.8, rump: 0.98, neckLen: 0.3,
    headAng: 12, headLen: 0.24, eye: 0.072, pupil: 'round', claws: 0.4, ear: { style: 'round', len: 0.2, w: 0.6, s: 0.26, a: 0.85 },
    tail: { style: 'thin', len: 0.85, thk: 0.032, set: -55, curl: 30, tipCurl: 25 }, pattern: 'spots', spotSize: 0.38, tearMark: true, countershade: 0.55, cheeks: true,
    palette: pal({ body: '#d9a856', belly: '#f2e6cc', pattern: '#1d1712', marking: '#1d1712', eye: '#b8862a', nose: '#2a1f1a' }),
    ref: REF.cheetah, withers: 0, },
  leopard: { label: 'Leopard', headRef: HEAD.lion, fam: FELID, H: 0.65, rump: 1.0, neckLen: 0.3,
    headAng: 14, headLen: 0.37, eye: 0.058, pupil: 'round', ear: { style: 'round', len: 0.2, w: 0.6, s: 0.24, a: 0.8 },
    tail: { style: 'thin', len: 1.2, thk: 0.035, set: -40, curl: 30, tipCurl: 20 }, pattern: 'rosettes', spotFreq: 13.5, countershade: 0.55, cheeks: true,
    palette: pal({ body: '#d6a54e', belly: '#f2e5c8', pattern: '#1f1611', marking: '#a86a26', eye: '#b8a03a', nose: '#b07a6a' }),
    ref: REF.felid, withers: 0, refLen: 1.1, refDepth: 1.05, foreBulkR: 1.05, hindBulkR: 1.05,
    },
  // A 0.7 m jaguar: stockier than a leopard, with a broad, heavy head, a deep chest, short thick legs and a tail about
  // 0.6 m long; big rosettes with a black spot in the middle.
  jaguar: { label: 'Jaguar', headRef: HEAD.lion, fam: FELID, H: 0.7, rump: 1.0, neckLen: 0.27,
    headAng: 14, headLen: 0.41, headW: 1.1, eye: 0.054, pupil: 'round', ear: { style: 'round', len: 0.18, w: 0.62, s: 0.24, a: 0.8 },
    tail: { style: 'thin', len: 0.85, thk: 0.042, set: -40, curl: 25, tipCurl: 15 }, pattern: 'rosettes', spotFreq: 9, rosetteDot: 0.07, countershade: 0.55, cheeks: true,
    palette: pal({ body: '#d39643', belly: '#f2e2c4', pattern: '#1a120d', marking: '#b06c26', eye: '#b8a03a', nose: '#b07a6a' }),
    ref: REF.felid, withers: 0, refLen: 1.05, refDepth: 1.14, foreBulkR: 1.18, hindBulkR: 1.12,
    },
  lynx: { label: 'Eurasian Lynx', fur: 0.1, headRef: HEAD.cat, fam: FELID, H: 0.62, rump: 1.06, neckLen: 0.28,
    headAng: 14, headLen: 0.3, eye: 0.068, pawW: 1.25,
    ear: { style: 'tufted', len: 0.34, w: 0.48, s: 0.26, a: 0.66, spread: 20 }, tail: { style: 'thin', len: 0.18, thk: 0.04, set: -30 }, tailTip: 0.35, earTip: 0.25,
    pattern: 'spots', patternScale: 0.95, spotSize: 0.31, countershade: 0.6, cheeks: true, grain: 1.5,
    palette: pal({ body: '#b8936a', belly: '#efe4d2', pattern: '#6e5038', marking: '#1d1714', eye: '#b8a03a', nose: '#b07a6a' }),
    ref: REF.felid, withers: 0, refLen: 0.9, refDepth: 0.92, foreBulkR: 0.85, hindBulkR: 0.9, },
  // A cougar: a long, lithe cat with a small, round head, long hind legs and a long, heavy tail; plain tawny, pale
  // below, with pale cheeks and a dark tail tip.
  cougar: { label: 'Cougar', headRef: HEAD.cat, fam: FELID, H: 0.66, rump: 1.03, neckLen: 0.3,
    headAng: 14, headLen: 0.3, eye: 0.064, pupil: 'round', ear: { style: 'round', len: 0.26, w: 0.6, s: 0.24, a: 0.8 },
    tail: { style: 'thin', len: 1.15, thk: 0.045, set: -40, curl: 30, tipCurl: 20 }, tailTip: 0.14, tailTipZone: 'marking', countershade: 0.6, cheeks: true,
    palette: pal({ body: '#a98a68', belly: '#efe4d2', marking: '#2a201a', eye: '#b8a03a', nose: '#c08a7a' }),
    ref: REF.felid, withers: 0, refLen: 1.15, foreBulkR: 1.0, hindBulkR: 1.05, },
  // Heavy limbs and a heavy body.
  polarBear: { label: 'Polar Bear', fur: 0.1, headRef: HEAD.polar, earInner: 'body', fam: URSID, H: 1.3, rump: 1.02, neckLen: 0.38,
    headAng: 14, headLen: 0.32, eye: 0.025, pawW: 1.25, countershade: 0,
    ear: { len: 0.15 }, tail: { len: 0.08 }, palette: pal({ body: '#ece6d6', belly: '#e6dfcd', marking: '#d6ceb8', nose: '#121010', hoof: '#2a2420', skin: '#2a2420' }),
    ref: REF.polar, withers: 0, },
  panda: { label: 'Giant Panda', fur: 0.09, headRef: HEAD.panda, earInner: 'pattern', fam: URSID, H: 0.75, rump: 1.0, neckLen: 0.22,
    headAng: 16, headLen: 0.42, eye: 0.027, lipInset: 0.12,
    ear: { style: 'round', len: 0.22, w: 0.6, s: 0.2, a: 0.82 }, pattern: 'panda', countershade: 0,
    palette: pal({ body: '#f1ede4', belly: '#f1ede4', pattern: '#1b1a1a', marking: '#1b1a1a', nose: '#121010', skin: '#1b1a1a' }),
    ref: REF.ursid, withers: 0, refLen: 0.92, refDepth: 1.1, refW: 1.12,
    },
  // A hunched, stocky body and a grizzled coat.
  raccoon: { label: 'Raccoon', fur: 0.1, headRef: HEAD.raccoon, fam: { ...URSID, stance: 'plantigrade' }, H: 0.3, rump: 1.2, neckLen: 0.22, grain: 2.2,
    headAng: 15, headLen: 0.42, eye: 0.05, claws: 0.6,
    ear: { style: 'round', len: 0.26, w: 0.55, s: 0.22, a: 0.68, spread: 20 }, tail: { style: 'bushy', len: 0.85, thk: 0.085, set: -30, bush: 0.5 }, pattern: 'raccoon', countershade: 0.3, earTip: 0.0, earZone: 'belly',
    palette: pal({ body: '#8a847b', belly: '#cfc8bb', pattern: '#1e1c1a', marking: '#2b2825', nose: '#121010' }),
    ref: REF.procyonid, withers: 0, },
  // A white-nosed coati: a long, upturned, mobile snout tipped white, small ears and a long, faintly ringed tail held
  // up; brown, darker on the legs, with dark marks round the eyes.
  coati: { label: 'White-nosed Coati', fur: 0.06, headRef: HEAD.raccoon, fam: { ...URSID, stance: 'plantigrade' }, H: 0.28, rump: 1.12, neckLen: 0.26, grain: 1.8,
    headAng: 20, headLen: 0.48, snoutLen: 1.6, snoutW: 0.7, eye: 0.045, claws: 0.8,
    ear: { style: 'round', len: 0.18, w: 0.55, s: 0.22, a: 0.75 }, tail: { style: 'bushy', len: 1.9, thk: 0.08, set: 40, curl: -10, bush: 0.35 }, pattern: 'raccoon', countershade: 0.4,
    palette: pal({ body: '#7a5a3c', belly: '#ddd0bc', pattern: '#4a3424', marking: '#3a2a1e', nose: '#151110' }),
    ref: REF.procyonid, withers: 0, refLen: 1.18, refW: 0.82, },
  badger: { label: 'European Badger', fur: 0.11, headRef: HEAD.badger, earInner: 'body', fam: URSID, H: 0.28, grain: 1.8, rump: 1.0, neckLen: 0.3,
    headAng: 18, headLen: 0.5, eye: 0.04, claws: 1.4,
    ear: { style: 'round', len: 0.14, w: 0.6, s: 0.22, a: 0.95 }, tail: { style: 'bushy', len: 0.45, thk: 0.06, set: -20, bush: 0.4 }, pattern: 'badger', countershade: 0,
    palette: pal({ body: '#8f8a84', belly: '#ece8df', pattern: '#1a1918', marking: '#1a1918', nose: '#121010' }),
    ref: REF.mustelid, withers: 0, },
  // A striped skunk: small and stout on short legs, with a big bushy tail; black, with a thin white stripe up the face
  // and a broad white band from the crown that splits into two stripes along the back.
  skunk: { label: 'Striped Skunk', fur: 0.1, headRef: HEAD.badger, earInner: 'body', fam: URSID, gaitsLike: 'badger', H: 0.18, rump: 1.08, neckLen: 0.26, grain: 1.6,
    headAng: 15, headLen: 0.45, eye: 0.075, claws: 1.0,
    ear: { style: 'round', len: 0.14, w: 0.6, s: 0.22, a: 0.95 }, tail: { style: 'bushy', len: 1.4, thk: 0.12, set: 30, curl: -10, bush: 1.0 }, tailTip: 0.3, pattern: 'skunk', countershade: 0,
    palette: pal({ body: '#181615', belly: '#181615', marking: '#f2efe8', pattern: '#f2efe8', nose: '#121010' }),
    ref: REF.mustelid, withers: 0, refDepth: 1.1, },
  otter: { label: 'River Otter', fur: 0.06, headRef: HEAD.otter, earInner: 'body', fam: { stance: 'plantigrade', nose: 'pad', whiskerPads: true, claws: 0.3 }, H: 0.3, rump: 1.02, neckLen: 0.42,
    // A broad flat skull, a short blunt muzzle with big whisker pads, small eyes set high and tiny round ears.
    headAng: 8, headLen: 0.36, eye: 0.051, eyeEl: 36, eyeYaw: 48, webbed: true, toes: 5,
    ear: { style: 'round', len: 0.1, w: 0.6, s: 0.22, a: 1.08 }, tail: { style: 'thin', len: 1.35, match: 0.75, set: -15 }, countershade: 0.45, cheeks: true,
    palette: pal({ body: '#5e432c', belly: '#a68e72', nose: '#121010', web: '#3a2a1e' }),
    ref: REF.otter, withers: 0, refW: 0.93, refDepth: 0.95, },
  // A round body under a dense coat of short spines laid back (painted between the modelled quills).
  hedgehog: { label: 'Hedgehog', headRef: HEAD.hedgehog, earInner: 'skin', fam: { stance: 'plantigrade', nose: 'pad', claws: 0.5 }, H: 0.06, rump: 1.0, neckLen: 0.12,
    headAng: 12, headLen: 0.8, eye: 0.06, quills: { len: 0.26, count: 700, lay: 1.05 }, spinyBack: true,
    ear: { style: 'round', len: 0.2, w: 0.6, s: 0.25, a: 0.95 }, tail: { style: 'thin', len: 0.35, thk: 0.06, set: -30 }, countershade: 0.6,
    palette: pal({ body: '#7d6a55', belly: '#cbb59a', marking: '#c9b996', pattern: '#4f3e2d', nose: '#121010', skin: '#d4a090' }),
    // Laid out from its own measurements (REF.hedgehog): a dome of spines on short plantigrade legs, half hidden
    // under it, with the head carried low.
    ref: REF.hedgehog, },
  // A compact, crouched body low on short legs, and a tail as bushy as the body is deep, arching up behind the back.
  squirrel: { label: 'Red Squirrel', headRef: HEAD.squirrel, fam: RODENT, H: 0.095, rump: 1.12, neckLen: 0.18,
    headAng: 15, headLen: 0.5, eye: 0.12,
    ear: { style: 'tufted', len: 0.42, w: 0.45, s: 0.2, a: 0.55, spread: 15 }, tail: { style: 'bushy', len: 1.8, thk: 0.24, set: 62, curl: -8, tipCurl: -22, bush: 0.9 },
    countershade: 0.65, palette: pal({ body: '#b5561f', belly: '#f2e4cc', marking: '#7a3812', nose: '#3a2a22', eye: '#140e0b' }),
    ref: REF.leaper, refLen: 1.02, refW: 0.88, foreBulkR: 0.85, hindBulkR: 0.9, },
  beaver: { label: 'Beaver', fur: 0.08, headRef: HEAD.beaver, earInner: 'body', fam: { ...RODENT, stance: 'plantigrade', crouch: 0 }, H: 0.32, rump: 1.15, neckLen: 0.22,
    // A big, blunt, rounded head with a short deep muzzle and broad orange incisors.
    headAng: 15, headLen: 0.45, eye: 0.04, incisors: 0.1, incisorW: 0.42, webbed: 'hind', toes: 5,
    ear: { style: 'round', len: 0.12, w: 0.6, s: 0.22, a: 0.95 }, tail: { style: 'flat', len: 0.95, thk: 0.15, set: -12, flat: 3.4 }, countershade: 0.2,
    palette: pal({ body: '#6a4426', belly: '#7a5232', marking: '#2c2420', web: '#2c2420', nose: '#151110', teeth: '#d8862a' }),
    ref: REF.beaver, refW: 0.95, },
  capybara: { label: 'Capybara', headRef: HEAD.capybara, earInner: 'body', fam: { ...RODENT, crouch: 0.2, eye: 0.04 }, H: 0.52, rump: 1.06, neckLen: 0.2,
    headAng: 30, headLen: 0.48, eyeEl: 30, nose: 'muzzle', nostril: 0.18,
    ear: { style: 'round', len: 0.12, w: 0.6, s: 0.12, a: 0.75 }, tail: { style: 'none', len: 0 }, countershade: 0.1,
    palette: pal({ body: '#8a6440', belly: '#9a744e', nose: '#2a1d16', skin: '#5a4030' }),
    ref: REF.capybara, },
  sheep: { label: 'Sheep', headRef: HEAD.sheep, earInner: 'marking', fam: UNGULATE, H: 0.8, rump: 1.0, neckLen: 0.26,
    // A Roman nose and a wool cap on the forehead.
    headAng: 55, headLen: 0.34, eye: 0.061, wool: 0.06, woolCap: 1,
    ear: { style: 'pointed', len: 0.32, w: 0.42, s: 0.12, a: 1.2, spread: 80, tilt: -15, turn: 40 }, tail: { style: 'thin', len: 0.2, thk: 0.05, set: -80 },
    faceZone: 'marking', legZone: 'marking', countershade: 0, earZone: 'marking',
    palette: pal({ body: '#ece2cc', belly: '#e6dbc2', marking: '#2c2623', nose: '#1d1917', skin: '#2c2623' }),
    ref: REF.caprine, withers: 0, refDepth: 1.08, refW: 1.12, refLen: 0.95, },
  bighorn: { label: 'Bighorn Sheep', headRef: HEAD.ram, fam: UNGULATE, H: 1.0, rump: 1.0, neckLen: 0.3,
    headAng: 50, headLen: 0.3, eye: 0.062,
    ear: { style: 'pointed', len: 0.3, w: 0.45, s: 0.14, a: 1.05, spread: 60, tilt: 0 }, horns: { style: 'ram', len: 1.45, thk: 0.17, s: 0.1, a: 0.5, curl: 1.85 },
    tail: { style: 'thin', len: 0.12, thk: 0.035, set: -60 }, rumpPatch: true, muzzle: 'light', muzzleS: 0.85, countershade: 0.35,
    palette: pal({ body: '#7a5f45', belly: '#eee4d4', horn: '#bfa77e', nose: '#2b2320' }),
    ref: REF.caprine, withers: 0, refW: 0.92, refDepth: 0.96, },
  // A Rocky Mountain goat: a shaggy white coat over a high shoulder hump, short black dagger horns curving back, a beard,
  // black hooves, nose and eyes.
  goat: { label: 'Mountain Goat', fur: 0.1, headRef: HEAD.goat, fam: UNGULATE, marks: { hooks: 0.07, fossa: 0.05, ribs: 0.03, girth: 0.03, breast: 0.05, withers: 0.04, spine: 0.02 }, H: 1.05, rump: 1.02, neckLen: 0.34,
    headAng: 55, headLen: 0.3, eye: 0.055, wool: 0.045,
    ear: { style: 'pointed', len: 0.34, w: 0.42, s: 0.12, a: 0.85, spread: 40, tilt: 4, turn: 35 }, horns: { style: 'dagger', len: 0.6, thk: 0.06, s: 0.12, a: 0.32 },
    tail: { style: 'flat', len: 0.14, thk: 0.03, set: -60 }, mane: { style: 'none', beard: 0.6 }, countershade: 0,
    palette: pal({ body: '#f1eee6', belly: '#f4f1ea', marking: '#d8d2c4', mane: '#ece7dc', horn: '#161514', hoof: '#1d1b19', nose: '#1f1c1a', eye: '#2a2118' }),
    ref: REF.caprine, withers: 0.16, refW: 0.98, foreBulkR: 1.08, hindBulkR: 1.05,
    // (a rounded hump over the shoulders)
    humpTop: 0.96, withersFront: 0.22, withersBack: 0.36, },
  bison: { label: 'American Bison', fur: 0.12, headRef: HEAD.bison, earInner: 'body', fam: UNGULATE, marks: { hooks: 0.06, fossa: 0.03, breast: 0.04 }, H: 1.8, rump: 0.8, withers: 0,
    // A broad, rounded hump over the shoulders, falling steeply to the low-carried head and sloping gradually back to
    // the loin.
    withersFront: 0.15, withersBack: 0.36, humpTop: 1.0, humpN: 2.5, shag: 0.07, maneSlant: 0.9, maneRag: 0.08, maneLegs: 0.4,
    neckLen: 0.2, headAng: 66, headLen: 0.36, headW: 1.08, eye: 0.035, planum: 1.4,
    ear: { style: 'pointed', len: 0.2, w: 0.5, s: 0.16, a: 1.25, spread: 85, tilt: -10, turn: 40 }, horns: { style: 'cattle', len: 0.22, thk: 0.07, s: 0.1, a: 1.15 },
    tail: { style: 'tuft', len: 0.3, thk: 0.02, set: -70, tuft: 2.5 }, mane: { style: 'none', beard: 0.42, beardW: 0.4 }, frontMane: 0.35, countershade: 0,
    palette: pal({ body: '#5a3d26', belly: '#4f3420', mane: '#2e1f14', horn: '#1e1a17', nose: '#151210' }),
    ref: REF.bison, },
  // An African (Cape) buffalo bull: a massive, deep-bodied ox on short, thick legs; horns that meet in a heavy boss
  // over the forehead, sweep down and out, then hook up and in; big drooping ears; black.
  buffalo: { label: 'African Buffalo', fur: 0.03, headRef: HEAD.bovine, fam: UNGULATE, marks: { hooks: 0.08, fossa: 0.05, ribs: 0.02, girth: 0.03, breast: 0.05, withers: 0.03, spine: 0.02 }, H: 1.5, rump: 0.96, withers: 0,
    neckLen: 0.24, headAng: 68, headLen: 0.42, headW: 1.15, eye: 0.04, planum: 1.4,
    ear: { style: 'pointed', len: 0.36, w: 0.55, s: 0.14, a: 1.2, spread: 85, tilt: -18, turn: 40, cup: 0.4 }, horns: { style: 'buffalo', len: 1.2, thk: 0.15, s: 0.12, a: 0.85 },
    tail: { style: 'tuft', len: 0.55, thk: 0.022, set: -80, tuft: 2.4 }, countershade: 0,
    palette: pal({ body: '#302a27', belly: '#2b2523', marking: '#1a1615', horn: '#2a2522', hoof: '#1d1a18', nose: '#141110' }),
    ref: REF.bovine, refW: 1.1, refDepth: 1.06, foreBulkR: 1.12, hindBulkR: 1.08, },
  // A blue wildebeest: high, heavy forequarters sloping to slender hindquarters; a long face with a broad muzzle, a
  // black mane and beard, horns curving out, down and up; slate grey with a black face and a long black tail.
  wildebeest: { label: 'Blue Wildebeest', headRef: HEAD.bovine, fam: UNGULATE, H: 1.32, rump: 0.86, withers: 0.06,
    withersFront: 0.18, withersBack: 0.4, humpTop: 0.95,
    neckLen: 0.34, headAng: 64, headLen: 0.42, snoutW: 1.12, eye: 0.038,
    ear: { style: 'pointed', len: 0.3, w: 0.45, s: 0.12, a: 1.1, spread: 70, tilt: -8, turn: 35 }, horns: { style: 'buffalo', len: 0.8, thk: 0.08, s: 0.1, a: 1.05 },
    tail: { style: 'hair', len: 0.4, thk: 0.03, set: -55, hair: 1.5, hairW: 2.6 }, mane: { style: 'crest', h: 0.09, beard: 0.45 }, faceZone: 'marking', countershade: 0,
    palette: pal({ body: '#6e6a66', belly: '#625e5a', marking: '#1f1c1a', mane: '#141210', horn: '#2a2522', hoof: '#1d1a18', nose: '#141110' }),
    ref: REF.bovine, refW: 0.78, refDepth: 0.92, foreBulkR: 0.95, hindBulkR: 0.8, },
  // A common eland bull: the largest antelope, ox-like, with a dewlap at the throat, a hump over the shoulders and
  // straight, ridged horns swept back; tawny.
  eland: { label: 'Common Eland', headRef: HEAD.bovine, fam: UNGULATE, H: 1.6, rump: 0.95, withers: 0.08,
    withersFront: 0.18, withersBack: 0.4, humpTop: 0.95,
    neckLen: 0.32, headAng: 58, headLen: 0.34, snoutW: 0.92, eye: 0.042,
    ear: { style: 'pointed', len: 0.32, w: 0.45, s: 0.12, a: 1.0, spread: 60, tilt: 0, turn: 35 }, horns: { style: 'antelope', len: 1.25, thk: 0.09, s: 0.1, a: 0.3 },
    tail: { style: 'tuft', len: 0.42, thk: 0.02, set: -80, tuft: 2.2 }, bell: 0.55, countershade: 0.3,
    palette: pal({ body: '#b88a5a', belly: '#d6bc98', marking: '#3a2a1e', mane: '#3a2a1e', horn: '#2e2620', hoof: '#2a2420', nose: '#2a221e' }),
    ref: REF.bovine, refW: 0.88, foreBulkR: 0.9, hindBulkR: 0.9, },
  gazelle: { label: "Thomson's Gazelle", headRef: HEAD.antelope, fam: UNGULATE, marks: { hooks: 0.06, fossa: 0.06, ribs: 0.03, girth: 0.04, breast: 0.05, withers: 0.03 }, hoofWall: 48, H: 0.65, rump: 1.03, neckLen: 0.42,
    headAng: 50, headLen: 0.32, eye: 0.083, face: { pit: 0.9 },
    ear: { style: 'pointed', len: 0.45, w: 0.45, s: 0.12, a: 0.85, spread: 45 }, horns: { style: 'lyre', len: 0.95, thk: 0.06, s: 0.13, a: 0.32 },
    tail: { style: 'thin', len: 0.2, thk: 0.02, set: -40 }, tailTip: 0.5, flankStripe: true, rumpPatch: true, countershade: 0.6,
    palette: pal({ body: '#c58c4f', belly: '#f3ece0', marking: '#231a14', horn: '#3b302a', nose: '#1d1715' }),
    ref: REF.cervid, withers: 0, refW: 0.88, refDepth: 0.96, foreBulkR: 0.86, hindBulkR: 0.86, },
  // An impala ram: a slender antelope on long legs; glossy red-brown above over a paler flank and a white belly, white
  // under the tail and long lyre-shaped horns.
  impala: { label: 'Impala', headRef: HEAD.antelope, fam: UNGULATE, gaitsLike: 'gazelle', marks: { hooks: 0.06, fossa: 0.06, ribs: 0.03, girth: 0.04, breast: 0.05, withers: 0.03 }, hoofWall: 48, H: 0.86, rump: 1.03, neckLen: 0.44,
    headAng: 50, headLen: 0.31, eye: 0.075,
    ear: { style: 'pointed', len: 0.52, w: 0.45, s: 0.12, a: 0.85, spread: 45 }, horns: { style: 'lyre', len: 1.6, thk: 0.07, s: 0.13, a: 0.32 },
    tail: { style: 'flat', len: 0.38, thk: 0.03, set: -40, flat: 2 }, tailUnder: true, rumpPatch: true, countershade: 0.7,
    palette: pal({ body: '#b8703a', belly: '#f4ede2', marking: '#1f1712', horn: '#2e2620', nose: '#1d1715' }),
    ref: REF.cervid, withers: 0, refW: 0.9, refDepth: 0.98, foreBulkR: 0.9, hindBulkR: 0.9, },
  // A Grant's gazelle buck: larger and paler than a Thomson's, with longer, heavier lyre horns and a white rump patch
  // reaching up above the tail.
  grantsGazelle: { label: "Grant's Gazelle", headRef: HEAD.antelope, fam: UNGULATE, gaitsLike: 'gazelle', marks: { hooks: 0.06, fossa: 0.06, ribs: 0.03, girth: 0.04, breast: 0.05, withers: 0.03 }, hoofWall: 48, H: 0.85, rump: 1.03, neckLen: 0.44,
    headAng: 50, headLen: 0.32, eye: 0.071, face: { pit: 0.8 },
    ear: { style: 'pointed', len: 0.45, w: 0.45, s: 0.12, a: 0.85, spread: 45 }, horns: { style: 'lyre', len: 1.55, thk: 0.075, s: 0.13, a: 0.32 },
    tail: { style: 'thin', len: 0.26, thk: 0.02, set: -40 }, tailTip: 0.5, rumpPatch: true, countershade: 0.6,
    palette: pal({ body: '#cfa064', belly: '#f6f0e6', marking: '#2a1f17', horn: '#3b302a', nose: '#1d1715' }),
    ref: REF.cervid, withers: 0, refLen: 1.08, refW: 0.9, refDepth: 0.98, foreBulkR: 0.88, hindBulkR: 0.88, },
  // A blackbuck: a slim antelope with long, ringed corkscrew horns spreading in a V; the buck dark brown to black above,
  // white below, on the chin and round the muzzle.
  blackbuck: { label: 'Blackbuck', headRef: HEAD.antelope, fam: UNGULATE, gaitsLike: 'gazelle', marks: { hooks: 0.06, fossa: 0.06, ribs: 0.03, girth: 0.04, breast: 0.05, withers: 0.03 }, hoofWall: 48, H: 0.8, rump: 1.03, neckLen: 0.42,
    headAng: 50, headLen: 0.3, eye: 0.075, face: { pit: 1.2 },
    ear: { style: 'pointed', len: 0.45, w: 0.45, s: 0.12, a: 0.85, spread: 45 }, horns: { style: 'spiral', len: 1.9, thk: 0.065, s: 0.12, a: 0.35, curl: 2.5 },
    tail: { style: 'flat', len: 0.17, thk: 0.025, set: -40, flat: 2 }, tailUnder: true, rumpPatch: true, countershade: 0.7, muzzle: 'light', muzzleS: 0.8,
    palette: pal({ body: '#2a211c', belly: '#f3efe8', marking: '#1a1512', horn: '#2e2620', nose: '#1d1715' }),
    ref: REF.cervid, withers: 0, refW: 0.88, refDepth: 0.96, foreBulkR: 0.86, hindBulkR: 0.86, },
  // Kirk's dik-dik: a tiny antelope with a long, mobile snout, big eyes, short spike horns and a rump higher than its
  // shoulders; grizzled grey-brown, tawny on the legs, pale below.
  dikdik: { label: "Kirk's Dik-dik", headRef: HEAD.antelope, fam: UNGULATE, gaitsLike: 'gazelle', marks: { hooks: 0.06, fossa: 0.06, ribs: 0.03, girth: 0.04, breast: 0.05, withers: 0.03 }, hoofWall: 48, H: 0.4, rump: 1.1, neckLen: 0.22,
    headAng: 40, headLen: 0.3, snoutLen: 0.85, eye: 0.085, eyeS: 0.34, face: { pit: 1.2 },
    ear: { style: 'pointed', len: 0.5, w: 0.55, s: 0.12, a: 0.85, spread: 55 }, horns: { style: 'dagger', len: 0.35, thk: 0.08, s: 0.14, a: 0.3 },
    tail: { style: 'thin', len: 0.1, thk: 0.03, set: -50 }, countershade: 0.5, legZone: 'marking',
    palette: pal({ body: '#8a7a68', belly: '#e8dfd0', marking: '#a86e3e', horn: '#2e2620', nose: '#1d1715' }),
    ref: REF.cervid, withers: 0, refW: 0.95, refDepth: 1.08, },
  moose: { label: 'Moose', fur: 0.08, headRef: HEAD.moose, earInner: 'body', fam: UNGULATE, H: 1.9, rump: 0.92, withers: 0.12, neckLen: 0.28,
    headAng: 62, headLen: 0.36, eye: 0.035,
    ear: { style: 'pointed', len: 0.38, w: 0.48, s: 0.12, a: 1.0, spread: 60, tilt: 0 }, horns: { style: 'palmate', len: 0.95, thk: 0.07, s: 0.12, a: 0.65 },
    tail: { style: 'thin', len: 0.04, thk: 0.03, set: -60 }, socks: 0.75, bell: 0.45, countershade: 0,
    palette: pal({ body: '#3e2b1d', belly: '#a0896d', marking: '#2a1d14', horn: '#c7b086', nose: '#1d1612' }),
    ref: REF.moose,
    // (a rounded hump over the shoulders)
    humpTop: 0.95, withersFront: 0.18, withersBack: 0.42, },
  reindeer: { label: 'Reindeer', fur: 0.09, headRef: HEAD.cervid, fam: UNGULATE, H: 1.1, rump: 1.0, neckLen: 0.35,
    headAng: 55, headLen: 0.33, eye: 0.051, face: { pit: 0.4 }, pawW: 1.2,
    ear: { style: 'pointed', len: 0.3, w: 0.5, s: 0.12, a: 0.95, spread: 55 }, horns: { style: 'antlers', len: 1.3, thk: 0.05, s: 0.1, a: 0.42, tines: 5 },
    tail: { style: 'flat', len: 0.12, thk: 0.035, set: -40 }, frontMane: 0.7, maneTop: 0.25, maneHead: false, rumpPatch: true, countershade: 0.3, muzzle: 'dark', muzzleS: 0.6, grain: 1.6,
    palette: pal({ body: '#7a6a58', belly: '#e4dccb', mane: '#ece4d4', marking: '#3d3127', horn: '#d0bc96', nose: '#2b2320' }),
    ref: REF.cervid, withers: 0, refDepth: 1.12, refLen: 1.08, refW: 1.1, foreBulkR: 1.12, hindBulkR: 1.12, },
  camel: { label: 'Dromedary Camel', headRef: HEAD.camel, fam: { ...UNGULATE, foot: 'pad', nose: 'muzzle', pupil: 'round' }, marks: { hooks: 0.06, fossa: 0.04, girth: 0.03, breast: 0.08 }, H: 1.85, rump: 0.92, 
    humps: [{ u: 0.55, h: 0.2, w: 0.42 }],
    // A long, slender head: a domed forehead, heavy brows over large eyes, slit nostrils, and a thick split upper lip
    // hanging over the lower one.
    neckLen: 0.55, headAng: 22, headLen: 0.33, eye: 0.048, jawEnd: 0.86, lipOver: 0.32, cleft: 0.12, nostrilSlit: 28, nostril: 0.26, nostrilA: 0.5,
    ear: { style: 'round', len: 0.14, w: 0.5, s: 0.12, a: 0.8, spread: 40, innerW: 0.4 }, tail: { style: 'tuft', len: 0.3, thk: 0.018, set: -80, tuft: 1.6 }, countershade: 0.1,
    palette: pal({ body: '#c9a06b', belly: '#d6b585', mane: '#8a6438', hoof: '#5a4a3a', nose: '#4a3a30', skin: '#a88458' }),
    ref: REF.camelid, withers: 0, refLen: 1.1, refNeck: 1.05,
    // (a lean thigh hanging free of the body)
    hindBulkR: 0.8, },
  llama: { label: 'Llama', fur: 0.09, headRef: HEAD.llama, fam: UNGULATE, H: 1.15, rump: 1.0, neckLen: 0.62,
    headAng: 30, headLen: 0.3, eye: 0.06, wool: 0.05,
    ear: { style: 'long', len: 0.52, w: 0.38, s: 0.1, a: 0.5, spread: 18, tilt: 0, turn: 30, droop: 0.15 }, tail: { style: 'fluffy', len: 0.2, thk: 0.05, set: 30 },
    countershade: 0, palette: pal({ body: '#efe3cc', belly: '#efe3cc', marking: '#7a5a3a', nose: '#3a2b24' }),
    ref: REF.llama, withers: 0, },
  // A guanaco: the wild llama, slimmer and short-coated, with shorter ears; cinnamon brown above, white below, with a
  // grey-black face.
  guanaco: { label: 'Guanaco', fur: 0.05, headRef: HEAD.llama, fam: UNGULATE, gaitsLike: 'llama', H: 1.12, rump: 1.0, neckLen: 0.62,
    headAng: 30, headLen: 0.3, eye: 0.058,
    ear: { style: 'long', len: 0.42, w: 0.38, s: 0.1, a: 0.5, spread: 18, tilt: 0, turn: 30, droop: 0.1 }, tail: { style: 'fluffy', len: 0.2, thk: 0.045, set: 30 },
    countershade: 0.65, faceZone: 'marking',
    palette: pal({ body: '#b07848', belly: '#f2ebe0', marking: '#5a5250', nose: '#2a2220' }),
    ref: REF.llama, withers: 0, refW: 0.9, refDepth: 0.95, foreBulkR: 0.9, hindBulkR: 0.9, },
  rhino: { label: 'White Rhinoceros', fur: 0, headRef: HEAD.rhino, earInner: 'skin', fam: { stance: 'graviportal', nose: 'muzzle', pupil: 'round', nails: 3 }, H: 1.7, rump: 0.96, withers: 0,
    neckLen: 0.18, headAng: 55, headLen: 0.48, eye: 0.0235, eyeYaw: 80,
    ear: { style: 'pointed', len: 0.26, w: 0.42, s: 0.08, a: 0.55, spread: 30, tilt: 0, turn: 30, cup: 0.9 }, horns: { style: 'rhino', len: 0.75, thk: 0.09 },
    tail: { style: 'tuft', len: 0.3, thk: 0.03, set: -80, tuft: 1.6 }, countershade: 0,
    palette: pal({ body: '#8a847c', belly: '#827c74', horn: '#6a6058', hoof: '#57514b', skin: '#7a6e68', nose: '#4a4440' }),
    ref: REF.rhino, refLen: 1.05, },
  // A black rhinoceros: smaller than a white rhino, with a shorter head carried higher, rounder ears and a long front
  // horn; grey, like the white rhino.
  blackRhino: { label: 'Black Rhinoceros', fur: 0, headRef: HEAD.rhino, earInner: 'skin', fam: { stance: 'graviportal', nose: 'muzzle', pupil: 'round', nails: 3 }, gaitsLike: 'rhino', H: 1.55, rump: 0.98, withers: 0,
    neckLen: 0.2, headAng: 40, headLen: 0.4, eye: 0.025, eyeYaw: 80,
    ear: { style: 'round', len: 0.24, w: 0.5, s: 0.08, a: 0.55, spread: 30, tilt: 0, turn: 30, cup: 0.9 }, horns: { style: 'rhino', len: 0.7, thk: 0.085 },
    tail: { style: 'tuft', len: 0.36, thk: 0.03, set: -80, tuft: 1.6 }, countershade: 0,
    palette: pal({ body: '#6e6862', belly: '#68625c', horn: '#5a514a', hoof: '#4a443f', skin: '#6a605a', nose: '#3e3834' }),
    ref: REF.rhino, refLen: 1.05, refW: 0.92, },
  hippo: { label: 'Hippopotamus', fur: 0, headRef: HEAD.hippo, earInner: 'skin', fam: { stance: 'graviportal', nose: 'muzzle', pupil: 'round', nails: 4 }, marks: { breast: 0.03 }, H: 1.5, rump: 1.0, 
    neckLen: 0.12, headAng: 14, headLen: 0.52, jawW: 0.92, eye: 0.032, eyeYaw: 40, eyeEl: 58, turret: true, nostrilA: 1.1,
    ear: { style: 'round', len: 0.1, w: 0.6, s: 0.1, a: 0.6 }, tail: { style: 'flat', len: 0.27, thk: 0.04, set: -70, flat: 2 }, countershade: 0.25,
    palette: pal({ body: '#6e605e', belly: '#c49088', skin: '#c49088', nose: '#4a3e3c', mouth: '#c47a78' }),
    ref: REF.hippo, withers: 0, refW: 0.94, },
  boar: { label: 'Wild Boar', headRef: HEAD.boar, earInner: 'body', fam: UNGULATE, marks: { breast: 0.04 }, H: 0.85, rump: 0.86, withers: 0.07,
    // High, rounded shoulders under the bristle crest.
    withersFront: 0.2, withersBack: 0.4, humpTop: 0.95, humpN: 2.4, neckLen: 0.08,
    // a deep wedge of a head, slender legs a little stouter
    headAng: 35, headLen: 0.52, eye: 0.025, nose: 'disc', 
    ear: { style: 'pointed', len: 0.28, w: 0.55, s: 0.14, a: 0.75, spread: 35, tilt: 10 }, tusks: { style: 'boar', len: 0.08, thk: 0.15, s: 0.85, a: 0.95 },
    tail: { style: 'tuft', len: 0.3, thk: 0.012, set: -70, tuft: 2.2 }, mane: { style: 'crest', h: 0.06, back: 0.55 }, countershade: 0,
    palette: pal({ body: '#4a3a2e', belly: '#3e3026', mane: '#241c16', nose: '#3a2e28', hoof: '#1d1814' }),
    ref: REF.boar, refW: 0.95,
    },
  anteater: { label: 'Giant Anteater', fur: 0.11, headRef: HEAD.anteater, earInner: 'body', fam: { stance: 'plantigrade', nose: 'pad', claws: 2.2, toes: 4 }, H: 0.62, rump: 1.02, neckLen: 0.38,
    headAng: 25, headLen: 0.55, eye: 0.022,
    ear: { style: 'round', len: 0.1, w: 0.55, s: 0.12, a: 0.9 }, tail: { style: 'hair', len: 1.05, thk: 0.07, set: -8, hair: 0.75, hairW: 5.5, hairBack: 0.3 }, pattern: 'anteater', countershade: 0, grain: 2,
    palette: pal({ body: '#5e4e3e', belly: '#d9cfbd', pattern: '#121010', mane: '#4a3c30', nose: '#121010' }),
    ref: REF.anteater, refLen: 0.8, refW: 0.8,
    },
  // A low, rounded body on short legs.
  mouse: { label: 'House Mouse', fur: 0.05, headRef: HEAD.mouse, earInner: 'skin', fam: RODENT, H: 0.024, rump: 1.25, neckLen: 0.16,
    headAng: 10, headLen: 1.0, eye: 0.1,
    ear: { style: 'round', len: 0.6, w: 0.55, s: 0.22, a: 0.62, spread: 32, tilt: 8, cup: 0.35 }, tail: { style: 'thin', len: 3.2, thk: 0.012, set: -10, curl: 18 },
    countershade: 0.4, palette: pal({ body: '#8d8478', belly: '#c9c0b2', skin: '#e2a8a0', nose: '#e2a8a0', eye: '#0c0a09' }),
    // Laid out from its own measurements (REF.mouse): high, round haunches, forelegs short under the chest, long hind
    // feet flat on the ground.
    ref: REF.mouse, },
  // A brown (Norway) rat: a heavy-bodied rat with a blunt muzzle, small furry ears and a thick, scaly tail a little
  // shorter than its body; grey-brown above, paler grey below.
  brownRat: { label: 'Brown Rat', fur: 0.05, headRef: HEAD.mouse, earInner: 'skin', fam: RODENT, gaitsLike: 'mouse', H: 0.06, rump: 1.2, neckLen: 0.16,
    headAng: 10, headLen: 0.85, eye: 0.075,
    ear: { style: 'round', len: 0.42, w: 0.55, s: 0.22, a: 0.62, spread: 32, tilt: 8, cup: 0.35 }, tail: { style: 'thin', len: 2.6, thk: 0.02, set: -10, curl: 18 },
    countershade: 0.4, palette: pal({ body: '#6e6152', belly: '#b9b0a2', skin: '#d8a49a', nose: '#d8a49a', eye: '#0c0a09' }),
    ref: REF.mouse, refW: 1.05, },
  // A black (roof) rat: slimmer than a brown rat, with bigger, thinner ears, larger eyes and a tail longer than its
  // body; dark grey-black.
  blackRat: { label: 'Black Rat', fur: 0.05, headRef: HEAD.mouse, earInner: 'skin', fam: RODENT, gaitsLike: 'mouse', H: 0.045, rump: 1.2, neckLen: 0.16,
    headAng: 10, headLen: 0.82, eye: 0.09,
    ear: { style: 'round', len: 0.48, w: 0.55, s: 0.22, a: 0.62, spread: 32, tilt: 8, cup: 0.35 }, tail: { style: 'thin', len: 3.6, thk: 0.015, set: -10, curl: 18 },
    countershade: 0.3, palette: pal({ body: '#3e3834', belly: '#7a726a', skin: '#c8948c', nose: '#c8948c', eye: '#0c0a09' }),
    ref: REF.mouse, },
};
const SPECIES = Object.fromEntries(Object.entries(SPECIES_DEFS).map(([k, v]) => {
  const { fam, ...own } = v;
  return [k, mergeDeep(mergeDeep(DEF, fam || {}), own)];
}));
const SPECIES_KEYS = Object.keys(SPECIES);

/** Applies user proportions / style overrides to a species spec (true rebuilds, never uniform scaling). */
function specFor(base, p) {
  // `specOverride` deep-merges anatomy and palette changes onto the preset (e.g. a Bactrian camel's second hump), so
  // related species can share one rig.
  if (p.specOverride && typeof p.specOverride === 'object') base = mergeDeep(base, p.specOverride);
  const S = mergeDeep(base, {});
  S.ear = { ...base.ear }; S.tail = { ...base.tail };
  const juv = p.age === 'juvenile';
  S.H = base.H * p.size * (juv ? 0.55 : 1) * p.legLen ** 0.5;
  S.depth = base.depth / Math.sqrt(p.legLen);
  S.len = base.len * p.bodyLen / Math.sqrt(p.legLen);
  S.neckLen = base.neckLen * p.neckLen;
  S.headLen = base.headLen * p.headSize * (juv ? 1.3 : 1) * Math.sqrt(p.legLen);
  // (the elephant's trunk scales with `snout`; a measured head lengthens its muzzle by `muzzleK`)
  if (base.snout !== undefined) S.snout = clamp(base.snout * p.muzzleLen * (juv ? 0.8 : 1), 0.15, 0.85);
  S.muzzleK = (base.snoutLen ?? 1) * p.muzzleLen * (juv ? 0.8 : 1);
  S.eye = base.eye * (juv ? 1.25 : 1);
  S.ear.len = base.ear.len * p.earSize * (juv ? 1.15 : 1);
  if (p.earStyle !== 'species') S.ear.style = p.earStyle;
  S.tail.len = (base.tail.len || 0) * p.tailLen;
  if (p.tailStyle !== 'species') { S.tail.style = p.tailStyle; if (!S.tail.len) S.tail.len = 0.4; if (!S.tail.thk && !S.tail.match) S.tail.thk = 0.03; }
  if (p.coatPattern !== 'species') S.pattern = p.coatPattern;
  if (p.countershading >= 0) S.countershade = p.countershading;
  S.seed = p.seed;
  if (juv) { S.horns = S.horns ? { ...S.horns, len: S.horns.len * 0.3 } : S.horns; S.tusks = null; S.mane = S.mane && S.mane.style === 'lion' ? null : S.mane; }
  if (!p.showHorns) S.horns = null;
  if (!p.showTusks) S.tusks = null;
  if (S.wool) S.bumpFn = (u, a) => S.wool * (fbm(Math.cos(a) * 4 + u * 9, Math.sin(a) * 4, u * 7, 5) - 0.5) * 2;
  return S;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  EXPORTED METADATA
 * ════════════════════════════════════════════════════════════════════════════ */
export const COLORWAYS = colorwaysFor(BASE);
export const presets = COLORWAYS;
export const species = Object.fromEntries(SPECIES_KEYS.map(k => [k, SPECIES[k].label]));
export const POSES = ['stand', 'idle', 'walk', 'trot', 'gallop', 'graze', 'alert', 'roar', 'sit'];

export const params = withZones({
  species: { type: 'choice', default: 'horse', options: SPECIES_KEYS, label: 'Species', affects: 'geometry', describe: `Species preset (${SPECIES_KEYS.length} mammals).` },
  colorway: { type: 'choice', default: 'natural', options: COLORWAY_KEYS, label: 'Colourway', affects: 'colors', describe: 'Role-aware transform of the species palette.' },
  detail: { type: 'choice', default: 'standard', options: Object.keys(DETAIL), label: 'Detail', affects: 'geometry', describe: 'Loft resolution (draft / standard / high).' },
  rigMode: { type: 'choice', default: 'skinned', options: ['skinned', 'static'], label: 'Rig mode', affects: 'geometry', describe: 'Skinned meshes with a skeleton, or pose baked into static geometry.' },
  pose: { type: 'choice', default: 'stand', options: POSES, label: 'Pose', affects: 'geometry', describe: 'Rest pose or a frozen frame of a clip.' },
  posePhase: { type: 'range', default: 0.25, min: 0, max: 1, step: 0.01, label: 'Pose phase', affects: 'geometry', describe: 'Clip phase used for the frozen pose.' },
  size: { type: 'range', default: 1, min: 0.5, max: 1.6, step: 0.01, label: 'Size', affects: 'geometry', describe: 'Overall body scale (rebuilds every station).' },
  age: { type: 'choice', default: 'adult', options: ['adult', 'juvenile'], label: 'Age', affects: 'geometry', describe: 'Juveniles: smaller, bigger head, eyes and ears, no tusks / mane.' },
  bodyLen: { type: 'range', default: 1, min: 0.75, max: 1.35, step: 0.01, label: 'Body length', affects: 'geometry', describe: 'Torso length multiplier.' },
  legLen: { type: 'range', default: 1, min: 0.7, max: 1.4, step: 0.01, label: 'Leg length', affects: 'geometry', describe: 'Leg length vs body depth.' },
  neckLen: { type: 'range', default: 1, min: 0.5, max: 1.6, step: 0.01, label: 'Neck length', affects: 'geometry', describe: 'Neck length multiplier.' },
  headSize: { type: 'range', default: 1, min: 0.75, max: 1.35, step: 0.01, label: 'Head size', affects: 'geometry', describe: 'Skull length multiplier.' },
  muzzleLen: { type: 'range', default: 1, min: 0.6, max: 1.5, step: 0.01, label: 'Muzzle length', affects: 'geometry', describe: 'Snout fraction of the skull.' },
  earSize: { type: 'range', default: 1, min: 0.5, max: 1.8, step: 0.01, label: 'Ear size', affects: 'geometry', describe: 'Pinna length multiplier.' },
  earStyle: { type: 'choice', default: 'species', options: ['species', ...Object.keys(EAR_PROFILES)], label: 'Ear style', affects: 'geometry', describe: 'Ear outline / carriage override.' },
  tailLen: { type: 'range', default: 1, min: 0, max: 2, step: 0.01, label: 'Tail length', affects: 'geometry', describe: 'Tail length multiplier.' },
  tailStyle: { type: 'choice', default: 'species', options: ['species', 'thin', 'bushy', 'tuft', 'hair', 'flat', 'fluffy', 'curly', 'none'], label: 'Tail style', affects: 'geometry', describe: 'Tail style override.' },
  coatPattern: { type: 'choice', default: 'species', options: ['species', 'none', 'stripes', 'tiger', 'spots', 'hyena', 'rosettes', 'giraffe', 'patches', 'panda', 'raccoon', 'badger', 'skunk', 'tabby', 'anteater', 'chipmunk'], label: 'Coat pattern', affects: 'colors', describe: 'Coat pattern override.' },
  countershading: { type: 'range', default: -1, min: -1, max: 1, step: 0.01, label: 'Countershading', affects: 'colors', describe: '-1 keeps the species value; 0..1 sets how far the light belly climbs the flank.' },
  seed: { type: 'range', default: 7, min: 1, max: 999, step: 1, label: 'Variation seed', affects: 'colors', describe: 'Seed for spots, stripes and quills.' },
  showHorns: { type: 'toggle', default: true, label: 'Horns / antlers', affects: 'geometry', describe: 'Build horns, antlers and ossicones.' },
  showTusks: { type: 'toggle', default: true, label: 'Tusks', affects: 'geometry', describe: 'Build tusks.' },
  coat: { type: 'toggle', default: true, label: 'Painted coat', affects: 'colors', describe: 'Paint markings into a coat texture (crisp stripes, spots and patch edges); off: one colour per mesh face.' },
  coatGrain: { type: 'range', default: 0.06, min: 0, max: 0.25, step: 0.01, label: 'Coat grain', affects: 'colors', describe: 'Faint tonal variation in fur or feathers (painted coat only).' },
  shading: { type: 'choice', default: 'smooth', options: ['smooth', 'flat'], label: 'Shading', affects: 'geometry', describe: 'Smooth, rounded shading or flat low-poly facets.' },
  hide: { type: 'text', default: '', label: 'Hide parts', affects: 'geometry', describe: 'Comma list of detachable parts to omit (see `detach`).' },
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'One mesh per material (1-2 draw calls) instead of one selectable mesh per anatomical part.' },
}, ZONE_LABELS, BASE);

export const rig = {
  Hips: { axis: 'x', range: [-30, 20], describe: 'pelvis pitch (sit / rear)' },
  Spine1: { axis: 'x', range: [-15, 15] }, Spine2: { axis: 'x', range: [-15, 15] }, Chest: { axis: 'x', range: [-20, 15] },
  Neck1: { axis: 'x', range: [-30, 45], describe: 'neck raise / lower' }, Neck2: { axis: 'x', range: [-25, 35] },
  Head: { axis: 'x', range: [-35, 40], describe: 'nod' }, Jaw: { axis: 'x', range: [0, 35], describe: 'mouth open' },
  EarL: { axis: 'z', range: [-30, 30], describe: 'ear swivel' }, EarR: { axis: 'z', range: [-30, 30] },
  ScapulaL: { axis: 'x', range: [-25, 25] }, ArmL: { axis: 'x', range: [-50, 40] }, ForearmL: { axis: 'x', range: [0, 120] }, HandL: { axis: 'x', range: [-20, 90] },
  ThighL: { axis: 'x', range: [-60, 40] }, ShinL: { axis: 'x', range: [-20, 120] }, FootL: { axis: 'x', range: [-90, 30] },
  Tail1: { axis: 'y', range: [-30, 30], describe: 'tail swish' }, Trunk1: { axis: 'x', range: [-40, 60], describe: 'trunk curl' },
};
export const detach = ['horns', 'tusks', 'trunk', 'mane', 'tail', 'ears', 'eyes', 'eyelids', 'nose', 'teeth', 'spines', 'jaw', 'feet', 'udder'];
export const night = { eye: { color: '#9cff6a', intensity: 0.35, describe: 'tapetum eyeshine on the iris zone' } };

/* ════════════════════════════════════════════════════════════════════════════
 *  CLIPS & POSES
 *  Each foot follows a path — planted and carried back at body speed in stance, lifted and swung forward in swing,
 *  the hoof breaking over at push-off and flipping in the swing — and each leg is solved to reach it: hind legs as a
 *  pantograph (the cannon / rear pastern stays parallel to the thigh, as in real legs), forelegs swinging the shoulder
 *  blade with the forearm and keeping the knee straight in stance. Footfalls follow each family's real gaits (lateral
 *  walk; trot, or pace for camels and giraffes; transverse or rotary gallop; half-bound for rabbits, squirrels and
 *  mustelids; an amble for elephants), the body vaults over walking legs and bounces on running ones, and the spine
 *  flexes in gallops and bounds. Clips are timed by dynamic similarity (the Froude number, from hip height), and each
 *  gait clip records its stride so playback can match ground speed. Idle, graze, alert and roar keep the feet planted;
 *  sit is a sit for carnivores and rodents and lying down for hoofed animals and elephants.
 * ════════════════════════════════════════════════════════════════════════════ */
/* Footfall patterns: phase of each foot's touchdown in the cycle (LH = left hind …), duty = fraction of the
 * cycle a foot is on the ground (number, or { hind, front }), lambda = distance travelled per cycle in hip
 * heights, fr = Froude number v² / (g·h) the clip is timed for, lift = swing height (× hip height),
 * bob = body rise and fall (× hip height), spine = spine flexion in degrees (bounds and gallops), and the
 * hoof / paw motion: sink (fetlock giving under load), roll (breakover at push-off), toe (digit flexion in
 * swing), flexH / flexF (hock / knee flexion in swing), heel (plantigrade heel lift). */
const GAIT_LIB = {
  // lateral-sequence walk: left hind, left fore, right hind, right fore, a quarter cycle apart (timed as a relaxed,
  // grazing pace; faster walking plays it quicker)
  walk: { ph: { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 }, duty: 0.66, lambda: 1.3, fr: 0.14, lift: 0.075, bob: 0.012, run: false, sink: 6, roll: 22, toe: 45, flexH: 34, flexF: 52, heel: 30 },
  // camels, llamas and giraffes walk with the legs of one side almost together
  paceWalk: { ph: { LH: 0, LF: 0.12, RH: 0.5, RF: 0.62 }, duty: 0.64, lambda: 1.3, fr: 0.14, lift: 0.07, bob: 0.012, run: false, sink: 6, roll: 20, toe: 40, flexH: 32, flexF: 50, heel: 30 },
  // diagonal pairs together, a moment of suspension between them
  trot: { ph: { LH: 0, RF: 0, RH: 0.5, LF: 0.5 }, duty: 0.42, lambda: 2.15, fr: 1.0, lift: 0.15, bob: 0.028, run: true, sink: 12, roll: 28, toe: 65, flexH: 50, flexF: 88, heel: 38 },
  // the legs of one side together (camels, giraffes, llamas)
  pace: { ph: { LH: 0, LF: 0, RH: 0.5, RF: 0.5 }, duty: 0.45, lambda: 2.15, fr: 0.9, lift: 0.13, bob: 0.024, run: true, sink: 10, roll: 26, toe: 55, flexH: 45, flexF: 75, heel: 35 },
  // elephants never leave the ground: a fast lateral-sequence walk with shorter stance
  amble: { ph: { LH: 0, LF: 0.22, RH: 0.5, RF: 0.72 }, duty: 0.52, lambda: 1.8, fr: 0.55, lift: 0.07, bob: 0.014, run: false, sink: 3, roll: 14, toe: 20, flexH: 30, flexF: 45, heel: 20 },
  // transverse gallop (horses, cattle, rhinos): hinds then fores, the leading leg on the same side
  transverse: { ph: { LH: 0, RH: 0.12, LF: 0.42, RF: 0.54 }, duty: { hind: 0.3, front: 0.3 }, lambda: 3.0, fr: 4, lift: 0.2, bob: 0.045, run: true, spine: 3, sink: 16, roll: 32, toe: 80, flexH: 62, flexF: 100, heel: 40 },
  // rotary gallop (cats, dogs, deer, antelope): the lead changes side between hinds and fores; big spine flexion
  rotary: { ph: { LH: 0, RH: 0.1, RF: 0.44, LF: 0.54 }, duty: { hind: 0.28, front: 0.26 }, lambda: 3.3, fr: 4, lift: 0.22, bob: 0.05, run: true, spine: 10, sink: 14, roll: 30, toe: 70, flexH: 60, flexF: 95, heel: 40 },
  // half-bound (rabbits, squirrels, mice, otters): hind feet land together, fore feet one after the other
  bound: { ph: { LH: 0, RH: 0.03, LF: 0.5, RF: 0.6 }, duty: { hind: 0.3, front: 0.26 }, lambda: 3.0, fr: 3, lift: 0.2, bob: 0.06, run: true, spine: 16, sink: 0, roll: 30, toe: 40, flexH: 55, flexF: 70, heel: 45 },
  // a slow hop (rabbits and squirrels rarely walk): fore feet in turn, hind feet together
  hop: { ph: { LH: 0, RH: 0.02, LF: 0.45, RF: 0.62 }, duty: { hind: 0.52, front: 0.42 }, lambda: 1.25, hindO: -0.1, fr: 0.25, lift: 0.1, bob: 0.03, run: true, spine: 7, sink: 0, roll: 22, toe: 30, flexH: 40, flexF: 50, heel: 40 },
};
/** How each kind of foot rolls, sinks and flexes (multipliers on the gait's hoof values). */
const FOOT_MOTION = {
  hoof: { sink: 0, roll: 1, toe: 1 }, cloven: { sink: 0, roll: 1, toe: 0.9 },
  paw: { sink: 0, roll: 0.9, toe: 0.55 }, sole: { sink: 0, roll: 0.55, toe: 0.4 }, pad: { sink: 0, roll: 0.45, toe: 0.3 },
};
/** Gaits of each family: which footfall pattern each clip uses (null = no such clip). */
function gaitSetFor(S, p) {
  // (`gaitsLike`: the preset whose gaits and gait tuning a species shares, a rat a mouse's)
  const st = S.stance, sp = S.gaitsLike || p.species;
  if (S.gaits) return S.gaits;
  if (st === 'graviportal') return sp === 'rhino' ? { walk: 'walk', trot: 'trot', gallop: 'transverse' } : { walk: 'walk', trot: 'amble', gallop: null };
  if (sp === 'camel' || sp === 'llama' || sp === 'giraffe') return { walk: 'paceWalk', trot: 'pace', gallop: sp === 'giraffe' ? 'rotary' : 'transverse' };
  if (S.crouch >= 0.5 && st === 'digitigrade') return sp === 'mouse' ? { walk: 'walk', trot: 'trot', gallop: 'bound' } : { walk: 'hop', trot: 'hop', gallop: 'bound' };
  if (sp === 'hedgehog') return { walk: 'walk', trot: 'trot', gallop: null };
  if (sp === 'otter' || sp === 'beaver' || sp === 'badger') return { walk: 'walk', trot: 'trot', gallop: 'bound' };
  if (st === 'ungulate') return { walk: 'walk', trot: 'trot', gallop: ['deer', 'gazelle', 'reindeer', 'moose', 'goat', 'bighorn'].includes(sp) ? 'rotary' : 'transverse' };
  return { walk: 'walk', trot: 'trot', gallop: 'rotary' };
}
// (elephants walk with short steps and hardly bob: columnar legs can only follow standard strides by sinking the
// body)
const GAIT_TUNE = { cheetah: { gallop: { lambda: 3.8, spine: 15, bob: 0.04 } }, rabbit: { trot: { lambda: 2.2, fr: 0.7 }, gallop: { lambda: 2.6 } }, squirrel: { trot: { lambda: 2.2, fr: 0.7 } },
  // (walk duty 0.65 and an amble that never leaves the ground (duty 0.55); short, slow steps, since a pillar leg
  // cannot lengthen; each foot's stance centred under its girdle; the feet lifted ~0.06 of the height; the carpus
  // folding back in the swing)
  elephant: { walk: { lambda: 0.85, fr: 0.09, duty: 0.65, lift: 0.09, bob: 0.008, hindO: -0.12, frontO: 0.05, flexF: 55, flexH: 12, dropK: 4 }, trot: { lambda: 1.15, fr: 0.4, duty: 0.55, lift: 0.09, bob: 0.02, hindO: -0.1, frontO: 0.05, flexF: 62, flexH: 16, dropK: 5 } }, otter: { walk: { lift: 0.1 } } };
const RIGS = new WeakMap();

/* ── planar helpers in a bone's (z, y) plane: ψ = atan2(z, y); a rotation about +X by δ adds δ to ψ ── */
const v2 = (z, y) => ({ z, y });
const P2 = (v) => ({ z: v.z, y: v.y });
const add2 = (a, b) => v2(a.z + b.z, a.y + b.y), sub2 = (a, b) => v2(a.z - b.z, a.y - b.y), sc2 = (a, k) => v2(a.z * k, a.y * k);
const len2 = (a) => Math.hypot(a.z, a.y), psi2 = (a) => Math.atan2(a.z, a.y), unit2 = (p) => v2(Math.sin(p), Math.cos(p));
const rot2 = (a, d) => { const c = Math.cos(d), s = Math.sin(d); return v2(a.z * c + a.y * s, a.y * c - a.z * s); };
const cross2 = (a, b) => a.z * b.y - a.y * b.z;
const wrapA = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
/** Two-bone IK: the middle joint for root R and target T, bone lengths a and b, on side `side` of R→T. */
function ik2(R, T, a, b, side) {
  const d0 = sub2(T, R), L = Math.max(1e-9, len2(d0)), d = clamp(L, Math.abs(a - b) + 1e-6, a + b - 1e-6);
  const A = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), base = psi2(d0);
  const m1 = add2(R, sc2(unit2(base + A), a)), m2 = add2(R, sc2(unit2(base - A), a));
  return Math.sign(cross2(d0, sub2(m1, R))) === side ? m1 : m2;
}

/** World (model-space) matrices of bones for a sample, memoised per call. */
function fkOf(info, s) {
  const M = {};
  const get = (b) => {
    if (M[b]) return M[b];
    const v = s[b], r = !v ? null : Array.isArray(v) ? v : v.r, p = v && !Array.isArray(v) ? v.p : null, rest = info.rest[b];
    _e.set((r ? r[0] : 0) * DEG, (r ? r[1] : 0) * DEG, (r ? r[2] : 0) * DEG, 'YXZ');
    const local = new THREE.Matrix4().compose(V3(rest[0] + (p ? p[0] : 0), rest[1] + (p ? p[1] : 0), rest[2] + (p ? p[2] : 0)), new THREE.Quaternion().setFromEuler(_e), V3(1, 1, 1));
    const par = info.parent[b];
    M[b] = par ? get(par).clone().multiply(local) : local;
    return M[b];
  };
  return get;
}

/**
 * Keeps a foot on its line across the body. Legs are solved in their girdle's (z, y) plane, so a rolling pelvis, a turning
 * spine or a body swaying over its feet would carry planted feet sideways and tip them onto their edges: the leg abducts
 * at the hip (hind) or shoulder (fore) just enough to bring the foot back over its mark, and the foot is turned back
 * level about the direction of travel. Levelling the foot swings its contact point a little sideways, so the two are
 * solved in turn until they agree (three passes bring a planted hoof within a millimetre of its mark).
 */
function keepOnLine(info, lm, target, s) {
  const b = lm.bones, rb = lm.front ? b[1] : b[0], last = b[b.length - 1];
  if (!rb || !info.has[rb] || !info.has[last]) return;
  for (let pass = 0; pass < 3; pass++) {
    const fk = fkOf(info, s), par = info.parent[rb];
    const tipW = lm.tip.clone().sub(info.headV[last]).applyMatrix4(fk(last));
    const v = tipW.applyMatrix4(fk(rb).clone().invert());            // the foot in the abducting bone's own frame
    const X = target.clone().applyMatrix4(fk(par).clone().invert()).x - info.rest[rb][0];
    const rho = Math.hypot(v.x, v.y);
    if (rho < 1e-6) return;
    // x in the parent's frame for a turn φ about the bone's z axis (applied first in its YXZ euler): v.x cos φ − v.y sin φ;
    // v is in the bone's own frame, so φ is the bone's whole z turn, set rather than added
    const beta = Math.atan2(v.y, v.x), ac = Math.acos(clamp(X / rho, -1, 1));
    const p1 = wrapA(ac - beta), p2 = wrapA(-ac - beta), phi = Math.abs(p1) < Math.abs(p2) ? p1 : p2;
    if (!(Math.abs(phi) < 0.6)) return;
    const cur = s[rb], r = !cur ? [0, 0, 0] : Array.isArray(cur) ? cur : cur.r;
    if (pass && Math.abs(r[2] - phi / DEG) < 0.02) return;
    const nr = [r[0], r[1], phi / DEG];
    s[rb] = cur && !Array.isArray(cur) ? { ...cur, r: nr } : nr;
    const up = V3(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(fkOf(info, s)(last)));
    addRot(info, s, last, [0, 0, Math.atan2(up.x, up.y) / DEG]);
  }
}

/**
 * Turns a foot by `a` (radians) about the vertical, keeping the rest of the leg: a planted foot in a turning clip turns
 * with the ground under the body instead of grinding round on it.
 */
function yawFoot(info, lm, a, s) {
  const last = lm.bones[lm.bones.length - 1], par = info.parent[last];
  if (!info.has[last] || !par) return;
  const fk = fkOf(info, s), q = new THREE.Quaternion();
  const qw = new THREE.Quaternion().setFromRotationMatrix(fk(last)), qp = new THREE.Quaternion().setFromRotationMatrix(fk(par));
  q.setFromAxisAngle(V3(0, 1, 0), a).multiply(qw).premultiply(qp.invert());
  _e.setFromQuaternion(q, 'YXZ');
  const cur = s[last], nr = [_e.x / DEG, _e.y / DEG, _e.z / DEG];
  s[last] = cur && !Array.isArray(cur) ? { ...cur, r: nr } : nr;
}

/**
 * Solves one leg so its ground contact (hoof toe, toe tips or sole) reaches target T.c (model space), and adds
 * the bone rotations to sample s. T: { c, toe, heel, flex } in degrees — toe: the hoof / toes rotated backward
 * (flexion; negative = fetlock sinking under load), heel: plantigrade heel lift, flex: extra hock / knee flexion.
 * Hind legs work as a pantograph (the cannon / rear pastern keeps parallel to the thigh); forelegs swing the
 * shoulder blade with the forearm and keep the knee (carpus) straight unless flexed.
 */
function solveLeg(info, fk, lm, T, s, lateral = true) {
  const par = lm.front ? 'Chest' : 'Hips', M = fk(par), inv = M.clone().invert(), ph = info.headV[par];
  const up = V3(0, 1, 0).transformDirection(M), theta = Math.atan2(up.z, up.y);
  const J = lm.J.map(p => P2(p.clone().sub(ph))), n = J.length, tip = J[n - 1], b = lm.bones;
  const c = T.c ? P2(T.c.clone().applyMatrix4(inv)) : null;
  const toeA = (T.toe || 0) * DEG - theta, heelA = (T.heel || 0) * DEG - theta, flexA = (T.flex || 0) * DEG;
  const put = (name, d) => { if (!name || !info.has[name]) return; const v = s[name], arr = !v ? [0, 0, 0] : Array.isArray(v) ? v : v.r; const r = [arr[0] + d / DEG, arr[1], arr[2]]; s[name] = v && !Array.isArray(v) ? { ...v, r } : r; };
  const sole = lm.chain === 'sole';
  if (!lm.front) {
    const H0 = J[0], K0 = J[1], A0 = J[2], D0 = J[3];
    const lf = len2(sub2(K0, H0)), lt = len2(sub2(A0, K0)), lm3 = len2(sub2(D0, A0));
    const pf0 = psi2(sub2(K0, H0)), pt0 = psi2(sub2(A0, K0)), pm0 = psi2(sub2(D0, A0));
    if (sole) {
      const At = sub2(sub2(c, rot2(sub2(tip, D0), toeA)), rot2(sub2(D0, A0), heelA));
      const K = ik2(H0, At, lf, lt, lm.kneeSide), A = add2(K, sc2(unit2(psi2(sub2(At, K))), lt));
      const dF = wrapA(psi2(sub2(K, H0)) - pf0), dT = wrapA(psi2(sub2(A, K)) - pt0);
      put(b[0], dF); put(b[1], dT - dF); put(b[2], heelA - dT); put(b[3], toeA - heelA);
      if (lateral && T.c) { if (T.yaw) yawFoot(info, lm, T.yaw, s); keepOnLine(info, lm, T.c, s); }
      return Math.max(0, len2(sub2(At, H0)) - (lf + lt) * 0.995);
    }
    if (T.A) {
      // folded (lying): the hock rests where asked, the cannon lies at T.mt, the digit flexed T.toeRel past it
      const At = P2(T.A.clone().applyMatrix4(inv)), K = ik2(H0, At, lf, lt, lm.kneeSide), A = add2(K, sc2(unit2(psi2(sub2(At, K))), lt));
      const dF = wrapA(psi2(sub2(K, H0)) - pf0), dT = wrapA(psi2(sub2(A, K)) - pt0), dM = wrapA(T.mt * DEG - theta - pm0);
      put(b[0], dF); put(b[1], dT - dF); put(b[2], dM - dT); put(b[3], (T.toeRel || 0) * DEG);
      return 0;
    }
    const D = sub2(c, rot2(sub2(tip, D0), toeA));
    let pf = pf0, pm = pm0, K = K0, A = A0, At = A0;
    for (let it = 0; it < 8; it++) {
      pm = T.mt !== undefined ? T.mt * DEG - theta : pm0 + lm.kp * wrapA(pf - pf0) + flexA;
      At = sub2(D, sc2(unit2(pm), lm3));
      K = ik2(H0, At, lf, lt, lm.kneeSide);
      pf = psi2(sub2(K, H0));
      A = add2(K, sc2(unit2(psi2(sub2(At, K))), lt));
    }
    const dF = wrapA(pf - pf0), dT = wrapA(psi2(sub2(A, K)) - pt0), dM = wrapA(pm - pm0);
    put(b[0], dF); put(b[1], dT - dF); put(b[2], dM - dT); put(b[3], wrapA(toeA - dM));
    if (lateral && T.c) { if (T.yaw) yawFoot(info, lm, T.yaw, s); keepOnLine(info, lm, T.c, s); }
    return Math.max(0, len2(sub2(At, H0)) - (lf + lt) * 0.995);
  }
  // foreleg: shoulder blade (J0 → J1), humerus, radius, metacarpus, digit
  const S0 = J[0], Sh0 = J[1], E0 = J[2], C0 = J[3], D0 = J[4];
  const ls = len2(sub2(Sh0, S0)), lh = len2(sub2(E0, Sh0)), lr = len2(sub2(C0, E0)), lmc = len2(sub2(D0, C0));
  const ps0 = psi2(sub2(Sh0, S0)), ph0 = psi2(sub2(E0, Sh0)), pr0 = psi2(sub2(C0, E0)), pmc0 = psi2(sub2(D0, C0));
  if (T.C) {
    // folded (lying): the knee (carpus) rests where asked, the cannon folds back to T.mc, the digit flexed T.toeRel
    const Ct = P2(T.C.clone().applyMatrix4(inv)), dS = (T.scap || 0) * DEG, Sh = add2(S0, sc2(unit2(ps0 + dS), ls));
    const E = ik2(Sh, Ct, lh, lr, lm.elbowSide), dH = wrapA(psi2(sub2(E, Sh)) - ph0), dR = wrapA(psi2(sub2(Ct, E)) - pr0), dMC = wrapA(T.mc * DEG - theta - pmc0);
    put(b[0], dS); put(b[1], dH - dS); put(b[2], dR - dH); put(b[3], dMC - dR); put(b[4], (T.toeRel || 0) * DEG);
    return 0;
  }
  let target, Lv, beta, carp = 0;
  if (sole) { target = sub2(sub2(c, rot2(sub2(tip, D0), toeA)), rot2(sub2(D0, C0), heelA)); Lv = lr; beta = 0; }
  else {
    target = sub2(c, rot2(sub2(tip, D0), toeA));
    carp = wrapA(pmc0 - pr0) + flexA;
    const vf = add2(unit2(0), sc2(unit2(carp), lmc / lr));
    Lv = len2(vf) * lr; beta = psi2(vf);
  }
  // the shoulder blade swings with the forearm (kept within ±12°: a short forearm would otherwise wind it round),
  // turning about a point part way down the blade as it glides over the ribs, so the shoulder does not rise as it reaches
  const blade = (d) => clamp(lm.ks * d, -0.21, 0.21), pivot = add2(S0, sc2(sub2(Sh0, S0), 0.45));
  // (the blade is posed at the angle that placed the shoulder for the final elbow, so blade, arm and forearm agree
  // even where the iteration has not fully settled; the estimate is damped so that it settles)
  let dR = 0, Sh = Sh0, E = E0, pr = pr0, dS = 0;
  for (let it = 0; it < 10; it++) {
    dS = blade(dR);
    Sh = add2(pivot, rot2(sub2(Sh0, pivot), dS));
    E = ik2(Sh, target, lh, Lv, lm.elbowSide);
    pr = psi2(sub2(target, E)) - beta;
    dR = lerp(dR, wrapA(pr - pr0), it < 2 ? 1 : 0.6);
  }
  dR = wrapA(pr - pr0);
  const dH = wrapA(psi2(sub2(E, Sh)) - ph0);
  put(b[0], dS); put(b[1], dH - dS); put(b[2], dR - dH);
  if (info.has[b[0]]) { const top = sub2(add2(pivot, rot2(sub2(S0, pivot), dS)), S0), v = s[b[0]]; s[b[0]] = { r: Array.isArray(v) ? v : v.r, p: [0, top.y, top.z] }; }
  if (sole) { put(b[3], heelA - dR); put(b[4], toeA - heelA); }
  else { const dMC = wrapA(pr + carp - pmc0); put(b[3], dMC - dR); put(b[4], wrapA(toeA - dMC)); }
  if (lateral && T.c) { if (T.yaw) yawFoot(info, lm, T.yaw, s); keepOnLine(info, lm, T.c, s); }
  return Math.max(0, len2(sub2(target, Sh)) - (lh + Lv) * 0.995);
}

/**
 * Foot path through one cycle: planted and carried back at body speed in stance, lifted and swung forward. `down` says
 * whether it is planted, `x` where it is along its step (+0.5 at touchdown, −0.5 at lift-off), and `o` the step's centre.
 */
function footTrack(G, lm, u, h, fm) {
  const key = (lm.side > 0 ? 'L' : 'R') + (lm.front ? 'F' : 'H');
  const duty = typeof G.duty === 'number' ? G.duty : G.duty[lm.front ? 'front' : 'hind'];
  const ph = fract(u - G.ph[key] + 1);
  const S = G.lambda * h * duty, roll = G.roll * fm.roll, flex = lm.front ? G.flexF : G.flexH, o = S * (lm.front ? (G.frontO ?? -0.12) : (G.hindO ?? 0.04));
  if (ph < duty) {
    const s = ph / duty;
    return { down: true, x: 0.5 - s, o, duty, dz: o + S * (0.5 - s), dy: 0, toe: -G.sink * fm.sink * Math.sin(Math.PI * s) + roll * sstep(0.7, 1, s), heel: G.heel * sstep(0.55, 1, s), flex: 0, load: Math.sin(Math.PI * s) };
  }
  // The swing starts and ends moving back with the ground (swing-leg retraction), so the foot lifts off and sets down
  // nearly vertically rather than skidding forward at the body's speed just above the ground; the end slope is
  // capped, so runs overshoot at most ~7 %.
  const s = (ph - duty) / (1 - duty), m = -Math.min((1 - duty) / duty, 1.4) * (G.retract ?? 1);
  const e = 3 * s * s - 2 * s * s * s + m * (2 * s * s * s - 3 * s * s + s);
  const toe = (roll + (G.toe * fm.toe - roll) * sstep(0, 0.3, s)) * (1 - sstep(0.55, 0.95, s));
  // (lift: sin(π·s^0.8), so the foot rises crisply off the ground)
  return { down: false, x: -0.5 + e, o, duty, dz: o + S * (-0.5 + e), dy: G.lift * h * Math.sin(Math.PI * Math.pow(s, 0.8)), toe, heel: G.heel * (1 - sstep(0.35, 0.85, s)), flex: flex * Math.sin(Math.PI * s), load: 0 };
}

/** Adds rotations to a bone in a sample ([rx, ry, rz] degrees). */
function addRot(info, s, b, r) {
  if (!info.has[b]) return;
  const v = s[b], cur = !v ? [0, 0, 0] : Array.isArray(v) ? v : v.r, nr = [cur[0] + r[0], cur[1] + r[1], cur[2] + r[2]];
  s[b] = v && !Array.isArray(v) ? { ...v, r: nr } : nr;
}
const rootAt = (s, p, r = [0, 0, 0]) => { s.Root = { r, p }; };
/** Turns the whole spine so the chest rises by dy (pivot at the hips). */
const pitchFor = (info, dy) => -Math.atan2(dy, info.hipToShoulder) / DEG;

/** Plants every foot at its rest place (offset per leg by `move`), then solves the legs. */
function plantFeet(info, s, move = () => null) {
  const fk = fkOf(info, s);
  for (const lm of info.limbs) {
    if (!lm.chain) continue;
    const m = move(lm) || {};
    solveLeg(info, fk, lm, { c: lm.tip.clone().add(V3(0, m.dy || 0, m.dz || 0)), toe: m.toe || 0, heel: m.heel || 0, flex: m.flex || 0, mt: m.mt }, s);
  }
}
/**
 * Grazing posture: the neck swings down from its root (Neck1, with Neck2 following) until the poll is about a
 * head's length above the ground, then the head hangs nose-down so the muzzle meets the grass. Short-necked
 * animals that cannot reach also dip the forehand (the forelegs bend under the lowered chest).
 */
function reachGround(info, s, h, o = {}) {
  if (!info.snout || !info.has.Head) return 0;
  // The neck swings down nearly straight, a little arched behind the poll, about the base of the neck vertebrae: low
  // in the neck at about the height of the shoulder joint, not the Neck1 joint high in the chest. About Neck1 even a
  // straight neck could only put the poll a third of a metre ahead of the chest on a horse, while real grazers reach
  // well in front of their forefeet. The pivot is applied as a position offset on Neck1. (Options: `hang`, the head's
  // pitch nose-down; `target`, the poll's height; `max`, the most the neck swings down; `maxDip`, the most the
  // forehand dips. Returns the dip, in degrees.)
  const hang = o.hang ?? 72, target = o.target ?? info.headLen * 0.92 + 0.015 * info.H, MAX = o.max ?? 115, N2 = 0.12;
  const fore = info.limbs.find(l => l.front && l.J && l.J[1]), Pw = info.headV.Neck1, Cw = info.headV.Chest;
  const Qw = fore ? V3(0, Math.min(Pw.y, fore.J[1].y + 0.03 * info.H), Math.max(Pw.z, fore.J[1].z + 0.04 * info.H)) : Pw;
  const Py = Pw.y - Cw.y, Pz = Pw.z - Cw.z, Qy = Qw.y - Cw.y, Qz = Qw.z - Cw.z;
  const neckAt = (t, a) => {
    addRot(info, t, 'Neck1', [a, 0, 0]); addRot(info, t, 'Neck2', [a * N2, 0, 0]);
    const c = Math.cos(a * DEG), sn = Math.sin(a * DEG), dy = Py - Qy, dz = Pz - Qz, v = t.Neck1;
    t.Neck1 = { r: Array.isArray(v) ? v : v.r, p: [0, Qy + dy * c - dz * sn - Py, Qz + dy * sn + dz * c - Pz] };
  };
  const pollY = (t) => new THREE.Vector3().setFromMatrixPosition(fkOf(info, t)('Head')).y;
  const trial = (a, dip) => { const t = { ...s }; addRot(info, t, 'Hips', [dip, 0, 0]); neckAt(t, a); return t; };
  let dip = 0, a = MAX;
  if (pollY(trial(MAX, 0)) > target) dip = clamp((pollY(trial(MAX, 0)) - target) / Math.max(1e-6, info.hipToShoulder) / DEG, 0, o.maxDip ?? 9);
  if (pollY(trial(0, dip)) > target) {
    let lo = 0, hi = MAX;
    for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (pollY(trial(m, dip)) > target) lo = m; else hi = m; }
    a = hi;
  } else a = 0;
  addRot(info, s, 'Hips', [dip, 0, 0]); neckAt(s, a);
  // hang the head about 72° nose-down (grazing)
  const fk = fkOf(info, s), q = new THREE.Quaternion().setFromRotationMatrix(fk('Head'));
  const d = info.snout.clone().sub(info.headV.Head).applyQuaternion(q), now = Math.atan2(-d.y, Math.hypot(d.z, d.x)) / DEG;
  addRot(info, s, 'Head', [clamp(hang - now, -40, 60), 0, 0]);
  return dip;
}
const tailWave = (info, s, yaw, lift = 0, f = 1, u = 0, lag = 0.6) => info.tail.forEach((b, i) => addRot(info, s, b, [lift / info.tail.length, Math.sin(TAU * f * u - i * lag) * yaw / info.tail.length, 0]));
/**
 * A tail that a pose lowers to the ground lies along it instead of passing through it: each tail bone, from the root, is
 * pitched up just enough (bisection) that the joint at its end stays a tail's radius above the ground.
 */
function tailOnGround(info, s) {
  const n = info.tail.length;
  if (!n) return;
  const floor = info.tailR * 1.05, q = V3();
  const endY = (i, smp = s) => {
    const fk = fkOf(info, smp), b = info.tail[i];
    const end = i + 1 < n ? info.headV[info.tail[i + 1]] : info.tailTip || info.headV[b];
    return q.copy(end).sub(info.headV[b]).applyMatrix4(fk(b)).y;
  };
  // which way each bone's pitch raises the tail, decided once from the rest pose (deciding it per frame could flip it between
  // two keys, and the interpolation between them swung the tail through the ground)
  if (!info.tailUp) info.tailUp = info.tail.map((b, i) => { const r = {}; r[b] = [10, 0, 0]; const up = endY(i, r); r[b] = [-10, 0, 0]; return up >= endY(i, r) ? 1 : -1; });
  for (let i = 0; i < n; i++) {
    if (endY(i) >= floor) continue;
    const b = info.tail[i], base = s[b] ? (Array.isArray(s[b]) ? s[b].slice() : s[b].r.slice()) : [0, 0, 0];
    const set = (d) => { const r = [base[0] + d, base[1], base[2]]; if (s[b] && !Array.isArray(s[b])) s[b].r = r; else s[b] = r; };
    const sg = info.tailUp[i];
    let lo = 0, hi = 120;
    for (let k = 0; k < 10; k++) { const m = (lo + hi) / 2; set(sg * m); if (endY(i) < floor) lo = m; else hi = m; }
    set(sg * hi);
  }
  // a long-haired tail (horses): its hair hangs below the dock, so the whole tail is raised evenly until the hair clears
  const H = info.tailSurf;
  if (!H || !H.length) return;
  const hairLow = () => {
    const fk = fkOf(info, s);
    let low = Infinity;
    for (const { P, W } of H) { let y = 0; for (const [bi, w] of W) { const b = info.bones[bi]; y += w * q.copy(P).sub(info.headV[b]).applyMatrix4(fk(b)).y; } low = Math.min(low, y); }
    return low;
  };
  const hf = 0.02 * info.hipH;
  if (hairLow() >= hf) return;
  const base = info.tail.map(b => (s[b] ? (Array.isArray(s[b]) ? s[b].slice() : s[b].r.slice()) : [0, 0, 0]));
  const setAll = (d) => info.tail.forEach((b, i) => { const r = [base[i][0] + d / n, base[i][1], base[i][2]]; if (s[b] && !Array.isArray(s[b])) s[b].r = r; else s[b] = r; });
  const sg = info.tailUp[0];
  let lo = 0, hi = 150;
  for (let k = 0; k < 10; k++) { const m = (lo + hi) / 2; setAll(sg * m); if (hairLow() < hf) lo = m; else hi = m; }
  setAll(sg * hi);
}
const earsTo = (info, s, a) => { addRot(info, s, 'EarL', [0, 0, a]); addRot(info, s, 'EarR', [0, 0, -a]); };

/**
 * A step through gait `name` at phase u. With `turn` (+1 left, −1 right) the gait turns as it goes: the body turns
 * info.turnAngle a cycle about info.pivot (the point the animal turns round) while it goes `fwd` strides forward (0: on
 * the spot, 1: round an arc a stride long). Each planted foot stays where it is on the ground, so in the body's frame it
 * moves the opposite way to the body (round the pivot, back along the arc) and turns with the ground; the swing carries
 * it back. Everything else (footfalls, rise and fall, nodding) is the gait's own, so clips of one gait played in step blend
 * into any pace and any curve. The spine curves a little into the turn.
 */
function gaitSample(info, name, u, raw = false, turn = 0, fwd = 1) {
  const G = info.gaits[name], s = {}, h = info.hipH;
  // the body's turn from the foot's mid-stance to now, for a foot at x along its step (time runs from x = +0.5 to −0.5)
  const yawOf = (tr) => turn * info.turnAngle * tr.duty * tr.x;
  const target = (lm, tr) => {
    if (!turn) return lm.tip.clone().add(V3(0, tr.dy, tr.dz));
    const a = yawOf(tr), c = Math.cos(a), sn = Math.sin(a), P = info.pivot;
    // the pivot's way along its arc since mid-stance, in the body's frame then: forward and toward the inside of the turn
    const arc = -fwd * G.lambda * h * tr.duty * tr.x, d = Math.abs(a) < 1e-6 ? V3(0, 0, arc) : V3(arc / a * (Math.cos(a) - 1), 0, arc / a * Math.sin(a));
    const x = lm.tip.x - P.x - d.x, z = lm.tip.z + tr.o - P.z - d.z;
    return V3(P.x + x * c + z * sn, lm.tip.y + tr.dy, P.z - x * sn + z * c);
  };
  const fmOf = (lm) => FOOT_MOTION[lm.foot] || FOOT_MOTION.paw;
  // feet first (their loads drive the body's rise and fall)
  const tracks = info.limbs.map(lm => ({ lm, tr: lm.chain ? footTrack(G, lm, u, h, fmOf(lm)) : null }));
  const load = (front) => tracks.reduce((a, t) => a + (t.tr && t.lm.front === front ? t.tr.load : 0), 0);
  // walking vaults over each straight leg (body high at mid-stance); running legs act as springs (low at mid-stance)
  const lh = load(false), lf = load(true);
  const yH0 = G.run ? G.bob * h * (0.45 - Math.min(1, lh)) : G.bob * h * (lh - 0.75), yF0 = G.run ? G.bob * h * (0.45 - Math.min(1, lf)) : G.bob * h * (lf - 0.75);
  const swayX = G.run ? 0 : 0.008 * h * Math.sin(TAU * u - Math.PI / 2);
  // spine: flexed when the legs gather under the body, extended as they stretch out (gallops and bounds)
  let flexS = 0;
  if (G.spine) {
    const front = typeof G.duty === 'number' ? G.duty : G.duty.front, gather = fract((Math.max(G.ph.LF, G.ph.RF) + front + 1) / 2 + 0.02);
    flexS = G.spine * Math.cos(TAU * (u - gather));
  }
  const trunkAt = (t, yH, pitch) => {
    rootAt(t, [swayX, yH, 0]);
    addRot(info, t, 'Hips', [pitch, 0, G.run ? 0 : 1.5 * Math.sin(TAU * u)]);
    if (G.spine) { addRot(info, t, 'Spine1', [flexS * 0.55, 0, 0]); addRot(info, t, 'Spine2', [flexS * 0.45, 0, 0]); }
    else { addRot(info, t, 'Spine1', [0, 1.2 * Math.sin(TAU * u), 0]); addRot(info, t, 'Chest', [0, -1.2 * Math.sin(TAU * u), 0]); }
    if (turn) { addRot(info, t, 'Spine1', [0, turn * 3, 0]); addRot(info, t, 'Spine2', [0, turn * 3.5, 0]); addRot(info, t, 'Chest', [0, turn * 3.5, 0]); }
  };
  // the girdles drop where the planted legs could not otherwise reach (double support): the body vaults
  let dropH = 0, dropF = 0;
  // A smooth drop (see dropCurve); the raw one is only measured for it and for adaptStrides.
  const dc = raw ? null : dropCurve(info, name);
  if (dc) { dropH = dc.at(u, 'H'); dropF = dc.at(u, 'F'); }
  else for (let pass = 0; pass < 4; pass++) {
    const t = {}, yH = yH0 - dropH, yF = yF0 - dropF;
    trunkAt(t, yH, pitchFor(info, yF - yH));
    const fk = fkOf(info, t);
    let shortH = 0, shortF = 0;
    for (const { lm, tr } of tracks) if (tr && tr.load > 0) {
      const sh = solveLeg(info, fk, lm, { c: target(lm, tr), toe: tr.toe, heel: tr.heel * (lm.foot === 'sole' ? 1 : 0), flex: tr.flex }, {}, false);
      if (lm.front) shortF = Math.max(shortF, sh); else shortH = Math.max(shortH, sh);
    }
    if (shortH < 1e-4 * h && shortF < 1e-4 * h) break;
    dropH = Math.min(0.2 * h, dropH + shortH * 1.15); dropF = Math.min(0.2 * h, dropF + shortF * 1.15);
  }
  const yH = yH0 - dropH, yF = yF0 - dropF, pitch = pitchFor(info, yF - yH);
  s.__drop = Math.max(dropH, dropF) / h; s.__dropH = dropH; s.__dropF = dropF;
  trunkAt(s, yH, pitch);
  // keep the head steady (counter the body's pitch); walkers nod with each fore footfall
  const nod = G.run ? 0 : (info.nod ?? 3) * Math.cos(2 * TAU * (u - G.ph.LF - 0.08));
  const pumpN = G.spine ? -0.5 * flexS : 0;
  addRot(info, s, 'Neck1', [-(pitch + flexS) * 0.6 + nod + pumpN, 0, 0]); addRot(info, s, 'Head', [-(pitch + flexS) * 0.3 - nod * 0.4, 0, 0]);
  if (info.trunk.length) info.trunk.forEach((b, i) => addRot(info, s, b, [Math.sin(TAU * u * (G.run ? 2 : 1) - i * 0.7) * 5, 0, Math.sin(TAU * u - i * 0.5) * 4]));
  tailWave(info, s, G.run ? 8 : 16, G.spine ? 18 : G.run ? 8 : 0, 1, u);
  if (G.run) earsTo(info, s, -6);
  const fk = fkOf(info, s);
  for (const { lm, tr } of tracks) if (tr) solveLeg(info, fk, lm, { c: target(lm, tr), toe: tr.toe, heel: tr.heel * (lm.foot === 'sole' ? 1 : 0), flex: tr.flex, yaw: turn ? yawOf(tr) : 0 }, s);
  // (an elephant's ears move gently with its steps, and are kept clear of the body)
  if (info.elephant && !raw) { earFan(info, s, 'EarL', 6 + 4 * Math.sin(TAU * u * 2 + 0.6)); earFan(info, s, 'EarR', 6 + 4 * Math.sin(TAU * u * 2 + 2.2)); earGuard(info, s); }
  return s;
}

function sampleFor(info, name, u) {
  if (info.gaits[name]) { adaptStrides(info); return gaitSample(info, name, u); }
  if (info.elephant && ELE_CLIP_SPEC[name]) return eleSample(info, name, u);
  const s = {}, h = info.hipH, H = info.H;
  switch (name) {
    case 'idle': {
      // breathing, a slow weight shift over planted feet, looking about, ear flicks and a swishing tail
      const br = Math.sin(TAU * u);
      rootAt(s, [0.006 * h * Math.sin(TAU * u), -0.004 * h * (1 - Math.cos(TAU * u)) / 2, 0.005 * h * Math.sin(TAU * u + 1.1)]);
      addRot(info, s, 'Spine2', [br * 0.8, 0, 0]); addRot(info, s, 'Chest', [-br * 0.6, 0, 0]);
      addRot(info, s, 'Neck1', [Math.sin(TAU * u + 1) * 2, Math.sin(TAU * u) * 9, 0]); addRot(info, s, 'Head', [Math.sin(TAU * u * 2) * 1.5, Math.sin(TAU * u - 0.6) * 6, Math.sin(TAU * u) * 2]);
      earsTo(info, s, Math.pow(Math.max(0, Math.sin(TAU * u * 3)), 4) * 14);
      tailWave(info, s, 18, 0, 1, u);
      if (info.trunk.length) info.trunk.forEach((b, i) => addRot(info, s, b, [Math.sin(TAU * u - i * 0.7) * 6, 0, Math.sin(TAU * u * 0.5 - i) * 4]));
      plantFeet(info, s);
      break;
    }
    case 'graze': {
      // head down to the ground, one foreleg forward (hoofed animals), chewing; giraffes browse, elephants pluck with the trunk
      const nb = Math.sin(TAU * u) * 2;
      let dip = 0;
      if (info.browse) {
        addRot(info, s, 'Neck1', [-14, Math.sin(TAU * u) * 6, 0]); addRot(info, s, 'Neck2', [-8, 0, 0]); addRot(info, s, 'Head', [-22 + nb, 0, 0]);
        addRot(info, s, 'Jaw', [Math.max(0, Math.sin(TAU * u * 4)) * 8, 0, 0]);
      } else if (info.trunk.length) {
        const k = 0.5 - 0.5 * Math.cos(TAU * u);
        addRot(info, s, 'Neck1', [6, 0, 0]); addRot(info, s, 'Head', [4, 0, 0]);
        info.trunk.forEach((b, i) => addRot(info, s, b, [lerp(10, -38, k) * (i + 1) / info.trunk.length * 1.6, 0, 0]));
      } else if (!info.grazer) {
        // Carnivores, bears and rodents sniff and nibble at the ground rather than graze: the neck swings down less,
        // the head points down at about 50° and the nose works over the ground in front of the forefeet.
        const sh = Math.sin(TAU * u * 2) * 3;
        dip = reachGround(info, s, h, { hang: 50, target: info.headLen * 0.72 + 0.035 * info.H, max: 80, maxDip: 5 });
        addRot(info, s, 'Neck1', [nb * 0.6, Math.sin(TAU * u) * 9, 0]); addRot(info, s, 'Head', [sh, Math.sin(TAU * u + 0.8) * 6, 0]);
        addRot(info, s, 'Jaw', [Math.max(0, Math.sin(TAU * u * 3)) * 5, 0, 0]);
      } else {
        dip = reachGround(info, s, h);
        addRot(info, s, 'Neck1', [nb, Math.sin(TAU * u) * 5, 0]); addRot(info, s, 'Head', [-nb * 0.5, 0, 0]);
        addRot(info, s, 'Jaw', [Math.max(0, Math.sin(TAU * u * 4)) * 8, 0, 0]);
      }
      earsTo(info, s, -8); tailWave(info, s, 12, 0, 1, u);
      // (where the forehand has to dip (short necks: pigs, bears, bison), the forefeet step forward with it, so the
      // forelegs slant instead of folding at the elbow)
      const fwd = 0.2 * h * (dip / 9);
      plantFeet(info, s, (lm) => !lm.front ? null : { dz: fwd + (lm.side > 0 && info.hoofed ? 0.12 * h : 0) });
      break;
    }
    case 'alert': {
      // head high, ears pricked toward the sound, tail raised; deer and antelope lift a forefoot
      addRot(info, s, 'Neck1', [-14, 0, 0]); addRot(info, s, 'Neck2', [-6, 0, 0]); addRot(info, s, 'Head', [-8, Math.sin(TAU * u) * 10, 0]);
      earsTo(info, s, -14); tailWave(info, s, 3, 15, 1, u);
      if (info.trunk.length) info.trunk.forEach((b) => addRot(info, s, b, [-14, 0, 0]));
      rootAt(s, [0, 0.004 * h, -0.006 * h]);
      plantFeet(info, s, (lm) => lm.front && lm.side > 0 && info.footLift ? { dy: 0.1 * h, dz: 0.02 * h, toe: 55, flex: 70 } : null);
      break;
    }
    case 'roar': {
      const o = sstep(0, 0.3, u) * (1 - sstep(0.75, 1, u));
      rootAt(s, [0, -0.015 * h * o, -0.03 * h * o]);
      addRot(info, s, 'Neck1', [-12 * o, 0, 0]); addRot(info, s, 'Head', [-14 * o, 0, 0]); addRot(info, s, 'Jaw', [32 * o, 0, 0]); earsTo(info, s, -20 * o); addRot(info, s, 'Chest', [-4 * o, 0, 0]);
      if (info.trunk.length) info.trunk.forEach((b) => addRot(info, s, b, [-24 * o, 0, 0]));
      tailWave(info, s, 8, 10 * o, 2, u);
      plantFeet(info, s);
      break;
    }
    case 'sit': {
      const t = sstep(0, 0.65, u);
      if (info.lies) lieDown(info, s, t);
      else sitDown(info, s, t);
      break;
    }
    default: break;
  }
  return s;
}

/** Dogs, cats, bears and rodents sit on their haunches: rump down, hocks and feet flat, forelegs straight. */
function sitDown(info, s, t) {
  const h = info.hipH, up = info.sitUp;
  const pitch = (up ? 48 : info.hindHigh ? 26 : 34) * t;
  const drop = (up ? 0.62 : 0.6) * h * t;
  const pose = (lift) => {
    for (const k of Object.keys(s)) delete s[k];
    rootAt(s, [0, -drop + lift, -0.08 * h * t]);
    addRot(info, s, 'Hips', [-pitch, 0, 0]);
    addRot(info, s, 'Neck1', [pitch * 0.45, 0, 0]); addRot(info, s, 'Head', [pitch * 0.3, 0, 0]);
    tailWave(info, s, 3, -18 * t, 1, 0);
    const fk = fkOf(info, s);
    for (const lm of info.limbs) {
      if (!lm.chain) continue;
      if (!lm.front) {
        // the cannon / rear pastern lies flat along the ground under the hock (raised with the body by `lift`, so it rests
        // on its own skin rather than its bone)
        solveLeg(info, fk, lm, { c: lm.tip.clone().add(V3(0, lift, 0.05 * h * t)), toe: 0, heel: 0, mt: lm.chain === 'sole' ? undefined : lerp(lm.mtRest, 90, t) }, s);
      } else if (up) {
        // squirrels and rabbits sit up with the forepaws held to the chest
        addRot(info, s, lm.bones[1], [-40 * t, 0, 0]); addRot(info, s, lm.bones[2], [80 * t, 0, 0]); if (lm.bones[3]) addRot(info, s, lm.bones[3], [30 * t, 0, 0]);
      } else solveLeg(info, fk, lm, { c: lm.tip.clone(), toe: 0 }, s);
    }
  };
  // (the haunches settle only as far as the folded hind legs stay on top of the ground, and the tail lies along it)
  clearGround(info, s, pose, 'sit' + t.toFixed(5), 0.15 * h);
  tailOnGround(info, s);
}

/**
 * Poses `pose(lift)` with the least lift that keeps every leg's surface points (measured legs, their hooves and pads) a
 * hair above the ground. Bisection on every third point, then checked against all of them; remembered per pose.
 */
function clearGround(info, s, pose, key, maxLift) {
  if (!info.limbs.some(l => l.surf)) { pose(0); return; }
  const h = info.hipH, q = V3(), lowest = (step = 1) => {
    const fk = fkOf(info, s);
    let low = Infinity;
    for (const lm of info.limbs) { const S = lm.surf || []; for (let k = 0; k < S.length; k += step) {
      const { P, W } = S[k];
      let y = 0;
      for (const [bi, w] of W) { const b = info.bones[bi]; y += w * q.copy(P).sub(info.headV[b]).applyMatrix4(fk(b)).y; }
      low = Math.min(low, y);
    } }
    return low;
  };
  const margin = 0.002 * h, memo = info.clearMemo || (info.clearMemo = new Map());
  if (memo.has(key)) { pose(memo.get(key)); return; }
  pose(0);
  if (lowest() >= margin) { memo.set(key, 0); return; }
  let lo = 0, hi = maxLift;
  for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; pose(m); if (lowest(3) < margin) lo = m; else hi = m; }
  pose(hi);
  for (let i = 0; i < 6 && lowest() < margin; i++) { hi += 0.003 * h; pose(hi); }
  memo.set(key, hi);
}

/** Hoofed animals and elephants lie down instead (sternal recumbency): belly on the ground, the forelegs folded at
 *  the knee with the cannons tucked back underneath, the hind legs folded with the hock on the ground. */
function lieDown(info, s, t) {
  const h = info.hipH, drop = Math.max(0, info.bellyH - 0.03 * h) * t;
  const pose = (lift) => {
    for (const k of Object.keys(s)) delete s[k];
    rootAt(s, [0, -drop + lift, 0]);
    addRot(info, s, 'Hips', [1.5 * t, 0, 0]);
    addRot(info, s, 'Neck1', [-6 * t, 0, 0]); addRot(info, s, 'Head', [8 * t, 0, 0]);
    // an elephant lying down lifts its head and curls its trunk forward along the ground
    if (info.trunk.length) { addRot(info, s, 'Neck1', [-14 * t, 0, 0]); addRot(info, s, 'Head', [-10 * t, 0, 0]); info.trunk.forEach((b) => addRot(info, s, b, [-21 * t, 0, 0])); }
    tailWave(info, s, 2, -10 * t, 1, 0);
    const fk = fkOf(info, s);
    for (const lm of info.limbs) {
      if (!lm.chain) continue;
      const J = lm.J, rest = { c: lm.tip.clone() };
      if (lm.front) {
        if (lm.chain === 'sole') { solveLeg(info, fk, lm, rest, s); continue; }
        // the knee settles on the ground a forearm's reach ahead of where the elbow stood
        const lr = J[3].distanceTo(J[2]), C = V3(J[3].x, lerp(J[3].y, 0.05 * h + lift, t), lerp(J[3].z, J[2].z + 0.45 * lr, t));
        solveLeg(info, fk, lm, { C, mc: lerp(lm.mcRest, -84, t), toeRel: 70 * t, scap: -6 * t }, s);
      } else if (lm.chain === 'sole') solveLeg(info, fk, lm, rest, s);
      else {
        // the hock rests on the ground behind the hip, the cannon lies forward under the belly
        const A = V3(J[2].x, lerp(J[2].y, 0.06 * h + lift, t), lerp(J[2].z, J[0].z - 0.1 * h, t));
        solveLeg(info, fk, lm, { A, mt: lerp(lm.mtRest, 96, t), toeRel: 45 * t }, s);
      }
    }
  };
  // The body is lowered only as far as the folded legs' own surfaces (and hooves) stay above the ground, as for the
  // elephant.
  clearGround(info, s, pose, 'lie' + t.toFixed(5), drop + 0.15 * h);
  tailOnGround(info, s);
}

/* ── Elephant clips ──
 * An elephant's ears fan about their root lines (earFan) and never touch the body: earGuard fans an ear further out
 * whenever a pose would bring its free edge within a few centimetres of the shoulder or neck (a turned or lowered head
 * swings the ear behind it into the shoulder). Idle shifts the weight from side to side over planted feet while the
 * trunk swings and curls and the ears fan; graze reaches the trunk down to the grass in front of the forefeet, curls it
 * round a tuft and swings it up to the mouth; alert spreads the ears wide and lifts the head; roar is a trumpet, the
 * trunk raised up and forward, the ears spread and the mouth open; sit is lying down. */
const ELE_CLIP_SPEC = { idle: [6, 73, true], graze: [4.8, 61, true], alert: [3.2, 41, true], roar: [2.4, 49, false], sit: [2.4, 37, false] };
/** Sets an elephant's ear to `deg` degrees fanned out about its root line (in the head's frame). */
function earFan(info, s, bone, deg) {
  const E = info.ears && info.ears[bone];
  if (!E || !info.has[bone]) return;
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(E.axis, -E.side * deg * DEG), 'YXZ');
  s[bone] = [e.x / DEG, e.y / DEG, e.z / DEG];
  (s.__fan || (s.__fan = {}))[bone] = deg;
}
/** Fans each ear further out until its free edges clear the body (see the note above). */
function earGuard(info, s) {
  if (!info.ears) return;
  const clr = 0.014 * info.U;
  for (const [bone, E] of Object.entries(info.ears)) {
    if (!info.has[bone]) continue;
    let fan = (s.__fan && s.__fan[bone]) ?? 0;
    for (let it = 0; it < 8; it++) {
      const fk = fkOf(info, s), Me = fk(bone), inv = { Chest: fk('Chest').clone().invert(), Neck1: fk('Neck1').clone().invert() };
      let need = 0;
      for (const P of E.edge) {
        const W = P.clone().sub(info.headV[bone]).applyMatrix4(Me), ref = P.z < info.neckZ ? 'Chest' : 'Neck1';
        const R = W.applyMatrix4(inv[ref]).add(info.headV[ref]);
        const r = Math.max(0.05 * info.U, Math.hypot(P.x - E.pivot.x, P.z - E.pivot.z));
        need = Math.max(need, (clr - info.depthAt(R)) / r);
      }
      if (need <= 1e-3) break;
      fan += (need / DEG) * 1.15 + 0.5;
      earFan(info, s, bone, fan);
    }
  }
}
/** The trunk tip's place in a sample (model space). */
const trunkTip = (info, s) => info.trunkTip.clone().sub(info.headV.Trunk5).applyMatrix4(fkOf(info, s)('Trunk5'));
/** The elephant's own clips (gaits are the shared ones: see gaitSample). */
function eleSample(info, name, u) {
  const s = {}, h = info.hipH, n = info.trunk.length;
  const trunk = (f) => info.trunk.forEach((b, i) => addRot(info, s, b, f(i)));
  switch (name) {
    case 'idle': {
      // the weight shifts from side to side over planted feet (the body rocking a little), the head turns and nods,
      // the trunk swings and twice curls its tip up, the ears fan
      const w = Math.sin(TAU * u), curl = Math.max(0, Math.sin(TAU * u * 2 - 1)) ** 2;
      rootAt(s, [0.022 * h * w, -0.003 * h * (1 - Math.cos(2 * TAU * u)) / 2, 0.004 * h * Math.sin(TAU * u + 1)]);
      addRot(info, s, 'Hips', [0, 0, 1.2 * w]); addRot(info, s, 'Chest', [0, 0, -0.8 * w]);
      addRot(info, s, 'Neck1', [1.5 * Math.sin(TAU * u * 2), 4 * Math.sin(TAU * u - 0.5), 0]); addRot(info, s, 'Head', [1.5 * Math.sin(TAU * u * 2 + 1), 2 * Math.sin(TAU * u), 0]);
      trunk((i) => [(i < 2 ? 4 : 2) * Math.sin(TAU * u - i * 0.6) + curl * [0, 5, 16, 30, 38][i], 0, 7 * Math.sin(TAU * u - i * 0.7)]);
      earFan(info, s, 'EarL', 6 + 24 * Math.max(0, Math.sin(TAU * u * 3)) ** 2); earFan(info, s, 'EarR', 6 + 24 * Math.max(0, Math.sin(TAU * u * 3 - 0.6)) ** 2);
      tailWave(info, s, 16, 0, 2, u);
      plantFeet(info, s);
      break;
    }
    case 'graze': {
      // reach (the head dips and the trunk reaches the grass in front), grasp (the tip curls round a tuft), lift it to the
      // mouth (the trunk curls back under itself), chew, and reach again
      const reach = sstep(0, 0.2, u) * (1 - sstep(0.34, 0.52, u)) + sstep(0.86, 1, u);
      const grasp = sstep(0.22, 0.34, u) * (1 - sstep(0.7, 0.8, u)), mouth = sstep(0.34, 0.56, u) * (1 - sstep(0.72, 0.9, u));
      const dip = info.grazeDip * reach;
      addRot(info, s, 'Neck1', [3 + dip * 0.5 - 4 * mouth, 2 * Math.sin(TAU * u), 0]); addRot(info, s, 'Head', [3 + dip * 0.5 - 5 * mouth, 0, 0]);
      trunk((i) => [[-4, -3, -2, -2, -2][i] * reach + [0, 0, 6, 22, 34][i] * grasp * (1 - mouth) + info.mouthCurl[i] * mouth, 0, 2 * Math.sin(TAU * u - i * 0.6)]);
      addRot(info, s, 'Jaw', [mouth * (6 + 4 * Math.max(0, Math.sin(TAU * u * 6))), 0, 0]);
      earFan(info, s, 'EarL', 8 + 6 * Math.sin(TAU * u)); earFan(info, s, 'EarR', 8 + 6 * Math.sin(TAU * u + 1));
      tailWave(info, s, 12, 0, 1, u);
      plantFeet(info, s);
      break;
    }
    case 'alert': {
      // ears spread wide, the head raised, the trunk lifted forward with its tip curled up to test the air
      const k = sstep(0, 0.25, u) * (1 - sstep(0.85, 1, u)) * 0.3 + 0.7;
      addRot(info, s, 'Neck1', [-9 * k, 3 * Math.sin(TAU * u), 0]); addRot(info, s, 'Neck2', [-4 * k, 0, 0]); addRot(info, s, 'Head', [-9 * k, 4 * Math.sin(TAU * u + 0.5), 0]);
      trunk((i) => [[-12, -8, -4, 10, 20][i] * k + 3 * Math.sin(TAU * u * 2 - i * 0.5), 0, 3 * Math.sin(TAU * u - i)]);
      const fan = 50 + 5 * Math.sin(TAU * u * 2);
      earFan(info, s, 'EarL', fan); earFan(info, s, 'EarR', fan);
      tailWave(info, s, 5, 22, 1, u);
      rootAt(s, [0, 0.004 * h, -0.006 * h]);
      plantFeet(info, s);
      break;
    }
    case 'roar': {
      // a trumpet: the head thrown up, the trunk raised up and forward, the ears spread and the mouth open
      const o = sstep(0, 0.28, u) * (1 - sstep(0.78, 1, u));
      rootAt(s, [0, -0.01 * h * o, -0.025 * h * o]);
      addRot(info, s, 'Chest', [-3 * o, 0, 0]);
      addRot(info, s, 'Neck1', [-12 * o, 0, 0]); addRot(info, s, 'Head', [-14 * o, 0, 0]); addRot(info, s, 'Jaw', [24 * o, 0, 0]);
      trunk((i) => [[-36, -34, -30, -22, -12][i] * o + 3 * o * Math.sin(TAU * u * 3 - i), 0, 0]);
      earFan(info, s, 'EarL', 10 + 58 * o); earFan(info, s, 'EarR', 10 + 58 * o);
      tailWave(info, s, 10, 20 * o, 2, u);
      plantFeet(info, s);
      break;
    }
    case 'sit': {
      eleLieDown(info, s, sstep(0, 0.7, u));
      break;
    }
    default: break;
  }
  earGuard(info, s);
  return s;
}
/** Lying down (sternal): the body lowered onto the folded legs, the forelegs reaching forward along the ground, the hind
 *  legs stretched back with the soles turned up, the tail laid back, the head held up and the trunk laid forward on the
 *  ground. The legs are thick: points of their surface are posed through the skeleton, and the body is lowered only as
 *  far as none of them dips below the ground (the footholds move with the body, so the lowest lift is found by bisection). */
function eleLieDown(info, s, t) {
  const U = info.U, drop = Math.max(0, info.bellyH - 0.025 * U) * t;
  const pose = (lift) => {
    for (const k of Object.keys(s)) delete s[k];
    const dy = -drop + lift;
    rootAt(s, [0, dy, 0]);
    addRot(info, s, 'Neck1', [-6 * t, 0, 0]); addRot(info, s, 'Head', [-4 * t, 0, 0]);
    info.trunk.forEach((b, i) => addRot(info, s, b, [info.lieCurl[i] * t, 0, 0]));
    earFan(info, s, 'EarL', 6); earFan(info, s, 'EarR', 6);
    tailWave(info, s, 2, 75 * t, 1, 0);
    const fk = fkOf(info, s);
    for (const lm of info.limbs) {
      if (!lm.chain) continue;
      const J = lm.J;
      if (lm.front) {
        // the carpus a forearm's reach ahead of the lowered elbow, half way down to the ground
        const lr = J[3].distanceTo(J[2]), ey = J[2].y + dy, C = V3(J[3].x, lerp(J[3].y + dy, Math.max(0.1 * U, ey * 0.5), t), lerp(J[3].z, J[2].z + 0.85 * lr, t));
        solveLeg(info, fk, lm, { C, mc: lerp(lm.mcRest, 95, t), toeRel: 0, scap: -4 * t }, s);
      } else {
        const reach = J[1].distanceTo(J[0]) + J[2].distanceTo(J[1]), hy = J[0].y + dy;
        const A = V3(J[2].x, lerp(J[2].y + dy, Math.max(0.12 * U, hy - 0.45 * reach), t), lerp(J[2].z, J[0].z - 0.85 * reach, t));
        solveLeg(info, fk, lm, { A, mt: lerp(lm.mtRest, -92, t), toeRel: 0 }, s);
      }
    }
  };
  const q = V3(), lowest = (step = 1) => {
    const fk = fkOf(info, s);
    let low = Infinity;
    for (const lm of info.limbs) { const S = lm.surf || []; for (let k = 0; k < S.length; k += step) {
      const { P, W } = S[k];
      let y = 0;
      for (const [bi, w] of W) { const b = info.bones[bi]; y += w * q.copy(P).sub(info.headV[b]).applyMatrix4(fk(b)).y; }
      low = Math.min(low, y);
    } }
    return low;
  };
  // (the surface is sampled every other point round the leg: a small margin covers what lies between. A lift once
  // found is kept for that stage of lying down; the bisection reads every third surface point and the result is
  // checked against all of them)
  const margin = 0.0017 * U, memo = info.lieMemo || (info.lieMemo = new Map()), key = t.toFixed(5);
  if (memo.has(key)) { pose(memo.get(key)); return; }
  pose(0);
  if (lowest() >= margin) { memo.set(key, 0); return; }
  let lo = 0, hi = drop + 0.1 * U;
  for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; pose(m); if (lowest(3) < margin) lo = m; else hi = m; }
  pose(hi);
  for (let i = 0; i < 6 && lowest() < margin; i++) { hi += 0.002 * U; pose(hi); }
  memo.set(key, hi);
}
/** Once per asset: the head dip that lets the trunk reach the grass, the curl that brings its tip to the mouth, and the
 *  forward curl that keeps a lying elephant's trunk on the ground (solved through the skeleton, so every size works). */
function eleMotionSetup(info) {
  const U = info.U, rad = [0.085, 0.07, 0.055, 0.042, 0.032].map(r => r * U * info.headScale);
  const trunkLow = (s) => { const fk = fkOf(info, s); let m = trunkTip(info, s).y - 0.026 * U * info.headScale; info.trunk.forEach((b, i) => { m = Math.min(m, V3().applyMatrix4(fk(b)).y - rad[i]); }); return m; };
  const pose = (f) => { const s = {}; f(s); return s; };
  // graze: the dip (split between neck and head) that puts the tip just above the ground in front
  let lo = 0, hi = 40;
  for (let i = 0; i < 18; i++) {
    const d = (lo + hi) / 2, s = pose((s) => { addRot(info, s, 'Neck1', [3 + d * 0.5, 0, 0]); addRot(info, s, 'Head', [3 + d * 0.5, 0, 0]); info.trunk.forEach((b, j) => addRot(info, s, b, [[-4, -3, -2, -2, -2][j], 0, 0])); });
    if (trunkTip(info, s).y > (0.026 * info.headScale + 0.01) * U) lo = d; else hi = d;
  }
  info.grazeDip = hi;
  // to the mouth: the curl (a fixed shape, scaled) whose tip comes closest to the lower lip
  const shape = [2, 16, 32, 46, 52];
  let best = 1, bd = Infinity;
  for (let k = 0.6; k <= 2.2; k += 0.02) {
    const s = pose((s) => { addRot(info, s, 'Neck1', [-1, 0, 0]); addRot(info, s, 'Head', [-2, 0, 0]); info.trunk.forEach((b, j) => addRot(info, s, b, [shape[j] * k, 0, 0])); });
    const d = trunkTip(info, s).distanceTo(info.mouthP.clone().sub(info.headV.Jaw).applyMatrix4(fkOf(info, s)('Jaw')));
    if (d < bd) { bd = d; best = k; }
  }
  info.mouthCurl = shape.map(a => a * best);
  info.mouthMiss = bd;
  // lying down: the forward curl that keeps the trunk off the ground with the body lowered
  const lie = [-40, -28, -18, -10, -4];
  let k = 0;
  for (; k <= 2; k += 0.05) {
    const s = pose((s) => { rootAt(s, [0, -Math.max(0, info.bellyH - 0.025 * U), 0]); addRot(info, s, 'Neck1', [-6, 0, 0]); addRot(info, s, 'Head', [-4, 0, 0]); info.trunk.forEach((b, j) => addRot(info, s, b, [lie[j] * k, 0, 0])); });
    if (trunkLow(s) >= 0.005 * U) break;
  }
  info.lieCurl = lie.map(a => a * k);
}

const CLIP_SPEC = { idle: [3.2, 49, true], graze: [2.4, 37, true], alert: [2.2, 33, true], roar: [1.8, 37, false], sit: [1.6, 25, false] };

/**
 * Short-legged animals (hedgehogs, mice, otters) take shorter, quicker steps: each gait's stride is shortened until
 * the body need not sink more than 12 % of the leg length for the planted feet to reach the ground. Runs once.
 */
/**
 * The girdles' drop through a gait cycle, smoothed. Where planted legs cannot reach (double support) the hips and
 * shoulders sink; springing back the instant the straining foot lifts would make the body jump by the whole drop between
 * two frames (9 cm in a horse's walk, 26 cm in an elephant's). The needed drop is sampled round the cycle, then given an
 * upper envelope and blurred: never less than the legs need, so every planted foot still reaches, and the body eases
 * down and up.
 */
function dropCurve(info, name) {
  const G = info.gaits[name];
  if (G.drops) return G.drops;
  // (`dropK`, the smoothing window, wider for the elephant's heavy, slow body)
  const N = 48, K = G.dropK ?? 3, raw = { H: [], F: [] };
  for (let i = 0; i < N; i++) { const t = gaitSample(info, name, i / N, true); raw.H.push(t.__dropH); raw.F.push(t.__dropF); }
  const smooth = (a) => {
    const dil = a.map((_, i) => { let m = 0; for (let d = -K; d <= K; d++) m = Math.max(m, a[(i + d + N) % N]); return m; });
    return dil.map((_, i) => { let t = 0; for (let d = -K; d <= K; d++) t += dil[(i + d + N) % N]; return t / (2 * K + 1); });
  };
  const H = smooth(raw.H), F = smooth(raw.F);
  G.drops = { at: (u, k) => { const a = k === 'H' ? H : F, f = fract(u) * N, i = Math.floor(f) % N; return lerp(a[i], a[(i + 1) % N], f - Math.floor(f)); } };
  return G.drops;
}

function adaptStrides(info) {
  if (info.adapted) return;
  info.adapted = true;
  for (const name of Object.keys(info.gaits)) {
    for (let k = 0; k < 6; k++) {
      let worst = 0;
      for (let i = 0; i < 16; i++) worst = Math.max(worst, gaitSample(info, name, i / 16, true).__drop || 0);
      if (worst <= 0.12) break;
      info.gaits[name] = { ...info.gaits[name], lambda: info.gaits[name].lambda * 0.85 };
    }
  }
}

/**
 * Each leg's stance in a gait's cycle, in the order of the asset's userData.legs: the phases (time over duration) at which
 * its foot touches down and lifts off, as footTrack plants it.
 */
function stanceOf(info, G) {
  return info.limbs.filter(l => l.chain).map(lm => {
    const key = (lm.side > 0 ? 'L' : 'R') + (lm.front ? 'F' : 'H'), duty = typeof G.duty === 'number' ? G.duty : G.duty[lm.front ? 'front' : 'hind'];
    return [G.ph[key], fract(G.ph[key] + duty)];
  });
}

/**
 * Builds every clip for an asset made by createAsset (skinned mode). Gait clips carry { gait, stride, speed, hipH, start:
 * the phase to set off from standing at, feet: each leg's stance (stanceOf) }.
 */
export function createClips(asset) {
  const R = RIGS.get(asset); if (!R) return [];
  const info = R.info, h = info.hipH, out = [];
  adaptStrides(info);
  for (const name of ['walk', 'trot', 'gallop']) {
    const G = info.gaits[name]; if (!G) continue;
    // (41-65 keys a cycle: with fewer, interpolating the joints between keys sinks fast feet 1-2 cm into the ground
    // at touchdown, though every baked pose is exact)
    const v = Math.sqrt(G.fr * 9.81 * h), stride = G.lambda * h, dur = stride / v, frames = clamp(Math.round(dur * 64), 41, 65);
    const clip = bakeClip(info, name, dur, frames, (u) => sampleFor(info, name, u), true, true);
    clip.userData = { loop: true, gait: G.id, stride, speed: v, hipH: h, fr: G.fr, start: gaitStart(info, G), feet: stanceOf(info, G) };
    out.push(clip);
    if (name === 'walk') out.push(...turnClips(asset, info, dur, frames));
  }
  for (const [n, [d, f, loop]] of Object.entries(info.elephant ? ELE_CLIP_SPEC : CLIP_SPEC)) out.push(bakeClip(info, n, d, f, (u) => sampleFor(info, n, u), loop));
  return out;
}
/**
 * Where a gait sets off from standing: the phase at which its planted feet are nearest the places they stand at rest (in
 * a stance a foot strays from its place the further it is through its step, going straight or turning). Played from
 * there, the fade out of a standing clip into the gait barely moves them.
 */
function gaitStart(info, G) {
  const h = info.hipH, fm = FOOT_MOTION.paw;
  let best = 0, low = Infinity;
  for (let i = 0; i < 64; i++) {
    let cost = 0;
    for (const lm of info.limbs) if (lm.chain) { const tr = footTrack(G, lm, i / 64, h, fm); if (tr.down) cost += Math.abs(tr.x); }
    if (cost < low - 1e-9) { low = cost; best = i / 64; }
  }
  return best;
}
/**
 * The walk turning, timed like the walk so a player can blend them in step (see gaitSample): turnL / turnR turn on the
 * spot, curlL / curlR go half a stride while turning as far, arcL / arcR a whole stride. Neighbours differ little (the
 * walk and an arc only sideways, the turning clips only by half a stride along the body), so blending two of them keeps
 * the feet planted; blending clips whose legs are posed very differently (a walk and a turn on the spot) lets the feet
 * stray, since the joints blend, not the feet. They turn about the middle
 * of the animal's footprint, the point the app centres an animal on and so turns it round. Each foot's step across the
 * ground is kept to about 0.4 of the leg's height, so the furthest foot from the pivot sets the angle turned a cycle (a
 * horse about 45°). Each carries { turn: the angle turned a cycle, radians, positive to the left; stride: the way it goes
 * forward a cycle; feet: each leg's stance, as the walk's }.
 */
function turnClips(asset, info, dur, frames) {
  const G = info.gaits.walk, h = info.hipH;
  asset.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(asset, true).getCenter(V3()).applyMatrix4(asset.matrixWorld.clone().invert());
  info.pivot = V3(c.x, 0, c.z);
  const duty = typeof G.duty === 'number' ? G.duty : Math.max(G.duty.hind, G.duty.front);
  // (each leg's step: its distance from the pivot times the angle turned in its stance, against its own height at
  // the hip or shoulder, so short forelegs (a rabbit's) are not asked to reach across further than they can)
  const legs = info.limbs.filter(l => l.chain);
  info.turnAngle = clamp(Math.min(...legs.map(l => (0.4 * (l.front ? l.J[1].y : l.J[0].y)) / (Math.max(0.1 * h, Math.hypot(l.tip.x - c.x, l.tip.z - c.z)) * duty))), 0.3, 0.8);
  return [['turnL', 1, 0], ['turnR', -1, 0], ['curlL', 1, 0.5], ['curlR', -1, 0.5], ['arcL', 1, 1], ['arcR', -1, 1]].map(([n, dir, fwd]) => {
    const clip = bakeClip(info, n, dur, frames, (u) => gaitSample(info, 'walk', u, false, dir, fwd), true, true);
    clip.userData = { loop: true, turn: dir * info.turnAngle, stride: fwd * G.lambda * h, feet: stanceOf(info, G) };
    return clip;
  });
}
/** Poses a skinned asset at a clip phase (no mixer needed). */
export function setPose(asset, name = 'stand', phase = 0) {
  const R = RIGS.get(asset); if (!R) return;
  applySample(R.rig, name === 'stand' ? {} : sampleFor(R.info, name, clamp(phase, 0, 1)));
  asset.updateMatrixWorld(true);
}

/* ════════════════════════════════════════════════════════════════════════════
 *  ASSET
 * ════════════════════════════════════════════════════════════════════════════ */
/** What the clip solver needs to know about the skeleton and the species. */
function motionInfo(S, p, L, rig) {
  const P2r = (v) => ({ z: v.z, y: v.y });
  const limbs = L.limbs.map(lm => {
    const J = lm.joints.map(j => j.p.clone()), n = J.length, std = ['ungulate', 'digitigrade', 'plantigrade', 'graviportal'].includes(lm.st);
    const foot = lm.footType || lm.foot, chain = !std || n < 5 ? null : foot === 'sole' ? 'sole' : 'panto';
    const out = { front: lm.front, side: lm.side, bones: lm.bones, st: lm.st, foot, chain, J, tip: J[n - 1].clone(), surf: lm.surf || null };
    if (!chain) return out;
    const W = J.map(P2r), sub = (a, b) => ({ z: a.z - b.z, y: a.y - b.y }), cr = (a, b) => a.z * b.y - a.y * b.z;
    if (lm.front) {
      out.elbowSide = Math.sign(cr(sub(chain === 'sole' ? W[3] : W[4], W[1]), sub(W[2], W[1]))) || -1;
      out.mcRest = Math.atan2(W[4].z - W[3].z, W[4].y - W[3].y) / DEG;
      out.ks = lm.st === 'graviportal' || chain === 'sole' ? 0.25 : 0.45;
    } else {
      out.kneeSide = Math.sign(cr(sub(W[2], W[0]), sub(W[1], W[0]))) || 1;
      // (`pantograph`, how far the cannon follows the thigh; 1 tilts a pillar leg as one piece over its flat foot, so
      // the elephant's knee stays straight through the stance)
      out.kp = S.pantograph ?? (lm.st === 'graviportal' ? 0.4 : 0.9);
      out.mtRest = Math.atan2(W[3].z - W[2].z, W[3].y - W[2].y) / DEG;
    }
    return out;
  });
  const hind = limbs.filter(l => !l.front), gaits = {};
  // (in a crouched animal's bound the hind feet land well forward, under the chest, and push off below the hips, so
  // the folded haunch does not stretch into a long wedge at push-off)
  const crouched = S.stance === 'digitigrade' && (S.crouch || 0) >= 0.5;
  for (const [clip, id] of Object.entries(gaitSetFor(S, p))) if (id) gaits[clip] = { ...GAIT_LIB[id], ...(crouched && id === 'bound' ? { hindO: 0.3 } : {}), ...((GAIT_TUNE[S.gaitsLike || p.species] || {})[clip] || {}), id };
  let bellyH = Infinity;
  for (let k = L.torso.main[0]; k <= L.torso.main[1]; k++) if (L.torso.us[k] < L.uOf.neckRoot) for (const q of L.torso.rows[k]) bellyH = Math.min(bellyH, q.y);
  const hoofed = S.stance === 'ungulate', fore = limbs.filter(l => l.front && l.chain);
  // legs scale the stride: the hind legs' hip height, unless the forelegs are much shorter (mice, rabbits, squirrels)
  const hipJ = hind.length ? hind.reduce((a, l) => a + l.J[0].y, 0) / hind.length : S.H * 0.6;
  const shJ = fore.length ? fore.reduce((a, l) => a + l.J[1].y, 0) / fore.length : hipJ;
  return {
    limbs, gaits, hipH: Math.min(hipJ, 1.15 * shJ),
    parent: Object.fromEntries(rig.list.map(e => [e.name, e.parent ? e.parent.name : null])),
    headV: Object.fromEntries(rig.list.map(e => [e.name, e.head.clone()])),
    snout: L.snoutTip ? L.snoutTip.clone() : L.headO ? L.headO.clone().addScaledVector(L.hd, L.Lh) : null, headLen: L.Lh,
    bellyH: Number.isFinite(bellyH) ? bellyH : S.H * 0.5,
    hoofed, nod: hoofed ? 4 : 2, browse: p.species === 'giraffe', grazer: hoofed || S.stance === 'graviportal' || S.grazer === true,
    footLift: ['deer', 'gazelle', 'reindeer', 'moose', 'goat', 'bighorn'].includes(p.species),
    lies: hoofed || S.stance === 'graviportal', sitUp: S.stance === 'digitigrade' && (S.crouch || 0) >= 0.5,
  };
}
/**
 * The legs as the app places their feet at run time (src/engine/legIK.ts): each leg's bones from the girdle down, its
 * joints at rest (model space: the bones' heads, then the ground contact the clips plant), how the clips solve it
 * ('panto': the hind cannon follows the thigh by `kp`, the fore cannon stays in line with the forearm; 'sole': a flat
 * foot below an ankle or wrist), and `bend`, the side of the line from hip or shoulder to foot that the knee or elbow
 * bends to, as ik2 takes it.
 */
function legsOf(info) {
  return info.limbs.filter(l => l.chain).map(l => ({
    front: l.front, side: l.side, chain: l.chain, bones: l.bones, J: l.J.map(p => p.toArray()),
    bend: l.front ? l.elbowSide : l.kneeSide, kp: l.front ? 0 : l.kp,
  }));
}
export function createAsset(input = {}) {
  const p = normalize(input);
  const base = SPECIES[p.species] || SPECIES.horse;
  const S = specFor(base, p);
  const det = DETAIL[p.detail] ?? 1;
  const rigB = new Rig(), parts = [], byName = new Map();
  const coatOn = p.coat !== false;
  const B = { det, rig: rigB, parts, paint: null,
    part(name, opt = {}) { if (!byName.has(name)) { const pt = new Part(name, opt); pt.coat = coatOn && !pt.glass; byName.set(name, pt); parts.push(pt); } return byName.get(name); } };
  // (the elephant has its own builder, see ELEPHANT; every other quadruped is laid out from its measured reference
  // table, see MEASURED LAYOUTS)
  const L = S.builder === 'elephant' ? elephantBuild(B, S, p) : refLayout(S, p);
  if (!L.elephant) {
    tetraTorso(B, S, L);
    B.paint = makePainter(S, L);
    tetraLimbLayout(B, S, L);
    tetraLimbBones(B, L);
    tetraHead(B, S, L);
    // (the torso is emitted after the limbs, whose roots are blended into it first: blendLimbRoots)
    tetraLimbs(B, S, L);
    emit(B.part('body', { group: 'body' }), L.torso, (u, a, P) => B.paint({ part: u > L.uOf.neckRoot ? 'neck' : 'torso', u, a, P }), tetraTorsoSkin(B, L));
    tetraTail(B, S, L);
    tetraHorns(B, S, L);
    tetraTusks(B, S, L);
    tetraTrunk(B, S, L);
    tetraMane(B, S, L);
    tetraQuills(B, S, L);
    tetraUdder(B, S, L);
  }

  const hidden = new Set(String(p.hide || '').split(',').map(s => s.trim()).filter(Boolean));
  const keep = (pt) => !hidden.has(pt.name) && !hidden.has(pt.group) && !(hidden.has('feet') && pt.group === 'feet');
  const build = { rig: rigB, parts: parts.filter(keep) };
  const zones = zonesFor(p.colorway, p, S.palette);

  const info = {
    H: S.H, bones: rigB.list.map(e => e.name), has: Object.fromEntries(rigB.list.map(e => [e.name, true])),
    rest: Object.fromEntries(rigB.list.map(e => [e.name, (e.parent ? e.head.clone().sub(e.parent.head) : e.head.clone()).toArray()])),
    moving: ['Root'], scaled: [],
    tailTip: L.tail && L.tail.curve ? L.tail.curve.getPointAt(1) : null, tailSurf: L.tail && L.tail.surf ? L.tail.surf : null, tailR: L.tail && L.tail.r ? L.tail.r : 0.01 * S.H,
    tail: rigB.list.filter(e => /^Tail\d/.test(e.name)).map(e => e.name), trunk: rigB.list.filter(e => /^Trunk\d/.test(e.name)).map(e => e.name),
    longNeck: S.neckLen > 0.45, hindHigh: S.rump > 1.1,
    hipToShoulder: rigB.head('Chest').distanceTo(rigB.head('Hips')),
    ...motionInfo(S, p, L, rigB),
    // (the elephant's clips fan its ears about their root lines and keep them off the body)
    ...(L.elephant ? { elephant: true, ears: L.earInfo || {}, depthAt: (P) => torsoDepth(L, P).d, U: L.U, headScale: L.hs, trunkTip: L.trunkTipRest, mouthP: L.lipRest, neckZ: L.torso.frame(L.uOf.neckRoot).c.z } : {}),
  };
  if (info.elephant) eleMotionSetup(info);
  const pose = p.pose !== 'stand' ? sampleFor(info, p.pose, p.posePhase) : null;
  const coat = { res: COAT_RES[p.detail] ?? COAT_RES.standard, grain: p.coatGrain * (S.grain ?? 1), grainOf: (z) => ZONE_ROLES[z] === 'body', smooth: p.shading !== 'flat', crease: S.crease || null, fur: p.coatGrain > 0 ? S.fur ?? 0.07 : 0 };
  const { root, skeleton } = finish(build, { name: `mammal-${p.species}`, merge: p.mergeForProduction, skinned: p.rigMode === 'skinned', zones, pose, coat: coatOn || coat.smooth ? coat : null, seamRadius: 0.05 * S.H, seams: L.elephant ? [['head', 'trunk']] : [['head', 'body']] });
  let tris = 0; root.traverse(m => { if (m.isMesh) tris += m.geometry.attributes.position.count / 3; });
  root.userData = {
    species: p.species, label: S.label, params: p, dimensions: measure(root), triangles: tris, zones: Object.fromEntries(Object.entries(zones).map(([k, v]) => [k, hexStr(v)])),
    bones: info.bones, parts: build.parts.map(pt => pt.name), stance: S.stance, legs: legsOf(info),
  };
  RIGS.set(root, { rig: rigB, info, skeleton });
  return root;
}

export default createAsset;
