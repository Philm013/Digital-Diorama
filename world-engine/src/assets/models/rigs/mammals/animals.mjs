import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ─────────────────────────────────────────────────────────────────────
   MAMMALS: one engine, ten body plans, 171 animals.
   Every plan has the same bone names, so a pose or a gait made for one
   works on all of them. Lengths in a plan are shares of the animal's
   shoulder height (h, in metres). Angles are in degrees.
   The animal faces +Z; its left side (_L) is +X.

   To add a species: go to SPECIES, copy the line of the nearest animal and change what differs.
   A line can set: h (shoulder height), body, chest, waist, rump, croup, neck, nk, head, muzzle, legs, limb,
   feet, tail, tailFur, ear, eye, horns, humps, coat, pelt, marks, hair, relief, gaits. The rest comes from the body plan.
   Then give it a row in assets/data-mammals.ts, which puts it in the library.

   This file grows the animals and moves them. mammal-rig.mjs, next to its folder, makes them into models for the
   engine: one skin on one skeleton, with clips.
   ───────────────────────────────────────────────────────────────────── */
export const PLANS = {
  // body: shoulder joint to hip joint · chest, waist, rump: [depth, width] · croup: height over the hips
  // neck: [length, angle up, arch] · head: [length, angle down] · tail: [length, thickness, angle at base, at tip]
  light:   { label: 'Light hoofed',  h: 1.60, foot: 'hoof',    body: .75, chest: [.47, .27], waist: [.41, .29], rump: [.45, .32], croup: 1.00, arch: -.01, neck: [.60, 44, .02], head: [.40, 50], tail: [.55, .10, -35, -88] },
  heavy:   { label: 'Heavy hoofed',  h: 1.40, foot: 'hoof',    body: .92, chest: [.57, .38], waist: [.56, .44], rump: [.50, .42], croup: 1.00, arch: 0,    neck: [.42, 14, 0],   head: [.37, 48], tail: [.72, .06, -75, -90] },
  dog:     { label: 'Dogs and kin',  h: .80,  foot: 'paw',     body: .84, chest: [.46, .25], waist: [.33, .21], rump: [.36, .25], croup: .97,  arch: 0,    neck: [.36, 36, 0],   head: [.36, 14], tail: [.56, .14, -50, -78] },
  cat:     { label: 'Cats and kin',  h: .95,  foot: 'paw',     body: 1.0, chest: [.43, .26], waist: [.35, .24], rump: [.40, .27], croup: 1.00, arch: 0,    neck: [.30, 26, 0],   head: [.36, 10], tail: [.88, .12, -62, -15] },
  bear:    { label: 'Bears and kin', h: 1.05, foot: 'flat',    body: .86, chest: [.60, .46], waist: [.57, .48], rump: [.56, .48], croup: .98,  arch: .02,  neck: [.34, 10, 0],   head: [.38, 10], tail: [.08, .2, -60, -80] },
  giant:   { label: 'Giants',        h: 3.10, foot: 'pillar',  body: .66, chest: [.52, .38], waist: [.56, .46], rump: [.50, .40], croup: .94,  arch: .05,  neck: [.17, 20, 0],   head: [.30, 62], tail: [.42, .12, -70, -88], trunk: [.70, -84, -78] },
  small:   { label: 'Small mammals', h: .17,  foot: 'small',   body: 1.25, chest: [.62, .42], waist: [.72, .55], rump: [.86, .62], croup: 1.20, arch: .08, neck: [.26, 28, 0],   head: [.56, 14], tail: [.22, .25, 20, 40] },
  hopper:  { label: 'Hoppers',       h: 1.00, foot: 'hop',     body: .40, chest: [.25, .23], waist: [.30, .27], rump: [.38, .34], croup: .66,  arch: .03,  neck: [.26, 62, 0],   head: [.23, 18], tail: [.95, .3, -48, -2] },
  primate: { label: 'Primates',      h: .80,  foot: 'knuckle', body: .58, chest: [.36, .44], waist: [.32, .38], rump: [.32, .38], croup: .72,  arch: .02,  neck: [.13, 40, 0],   head: [.30, 4],  tail: [.02, .1, -60, -80] },
  odd:     { label: 'Oddities',      h: .62,  foot: 'flat',    body: .95, chest: [.50, .32], waist: [.46, .34], rump: [.50, .36], croup: .98,  arch: .02,  neck: [.30, -5, 0],   head: [.72, 28], tail: [1.15, .2, -35, -28] },
};

/* How each kind of foot stands. f: front leg, b: hind leg.
   Heights of wrist and knuckle are shares of the elbow's height; those of knee, hock
   and knuckle shares of the hip's; then how far each lies ahead of the joint above. */
export const LEGS = {
  hoof:    { f: [.56, .24, -.075, -.045, -.055, .005],         b: [.73, .475, .175, .11, -.135, -.105, -.045] },
  paw:     { f: [.32, .09, -.07, -.05, -.005, .085],           b: [.63, .32, .065, .12, -.13, -.085, .005] },
  flat:    { f: [.22, .08, -.06, -.02, .07, .17],              b: [.57, .13, .05, .12, -.06, .10, .21] },
  pillar:  { f: [.42, .12, -.05, -.015, -.01, .05],            b: [.57, .19, .06, .04, -.05, -.02, .045] },
  small:   { f: [.24, .08, -.16, -.03, .06, .15],              b: [.50, .11, .035, .26, -.12, .20, .36] },
  hop:     { arm: true,                                        b: [.60, .17, .06, .20, -.17, .10, .24] },
  knuckle: { e: .47, f: [.20, .075, -.05, -.01, .015, -.035],  b: [.55, .12, .05, .16, -.04, .10, .20] },
  hand:    { e: .50, f: [.15, .05, -.06, -.02, .04, .13],      b: [.56, .12, .04, .15, -.06, .09, .20] },
};

// what clothes the bones: neck half depth at base and top, then its width against that; the kind of head; leg thickness, upper and lower
const BUILD = {
  // pelt: what it wears in the realistic look (PELTS in mammal-rig.mjs): short, fur, long, soft, wool, hide or skin
  // ear: l length, w its half width against that, dir where it points, open where it faces (flap, an elephant's: l its height, w its width against that, spread how far it stands out) · narrow: sets the front legs closer together · tailFur: radius along the tail · claw: l length, w thickness, in toes
  light:   { skull: 'horse',    nk: [.190, .085, .46, .66], limb: [.94, .84],   pelt: 'short', coat: ['#8a5a34', '#a87a50'], hoof: {}, ear: { kind: 'horse', l: .105, w: .28, dir: [.20, .95, .12], open: [.55, 0, .85] }, tailFur: [.030, .040, .046, .046, .040, .028, .006] },
  heavy:   { skull: 'cow',      nk: [.210, .145, .56, .72], limb: [1.10, 1.02], pelt: 'short', coat: ['#7a4a2c', '#b08a66'], hoof: { cloven: true }, ear: { kind: 'leaf', l: .140, w: .34, dir: [.95, .10, -.20], open: [.1, -.35, .9] }, tailFur: [.030, .019, .014, .012, .014, .032, .008] },
  dog:     { skull: 'dog',      nk: [.135, .105, .80, .92], limb: [1, 1],       pelt: 'fur', coat: ['#8b8378', '#d8cfc0'], ear: { kind: 'dog', l: .135, w: .40, dir: [.30, .95, -.02], open: [.35, .05, .93] }, tailFur: [.034, .046, .056, .058, .050, .034, .008], claw: { l: 1.1 } },
  cat:     { skull: 'cat',      whiskers: .34, muzzle: .86, nk: [.152, .124, .88, .98], limb: [1.1, 1.12],  pelt: 'fur', coat: ['#c08c4e', '#efe0c4'], ear: { kind: 'cat', l: .105, w: .48, dir: [.36, .93, -.02], open: [.30, .05, .95] }, tailFur: [.032, .028, .026, .025, .024, .022, .012], eye: { iris: '#c9a23a' } },
  bear:    { skull: 'bear',     nk: [.225, .170, .86, .96], limb: [1, 1],       pelt: 'fur', coat: ['#5b3d26', '#7a5636'], ear: { kind: 'round', l: .100, w: .50, dir: [.50, .86, 0], open: [.25, 0, .97] }, tailFur: [.050, .052, .050, .045, .038, .028, .012], claw: { l: 2.3, w: .30 } },
  giant:   { skull: 'elephant', narrow: .86, nk: [.190, .118, .85, .95], limb: [1, 1],       gait: { fold: 50, lift: .045, stride: .84, drop: .004, bob: .004 }, pelt: 'hide', coat: ['#8d8781', '#a19a92'], ear: { kind: 'flap', l: .43, w: .83, in: '#93867e' }, tailFur: [.036, .028, .021, .016, .012, .016, .006], nails: '#b8a894', horns: { kind: 'tusk', name: 'Tusk', l: .34, r: .068, at: [.72, -.22, .20], color: ['#e6dcc6', '#f3ecdc'], taper: 1.2 } },
  small:   { skull: 'rabbit',   nk: [.230, .180, .88, .92], limb: [1, 1],       pelt: 'soft', coat: ['#9a7f60', '#e9dfcf'], ear: { kind: 'long', l: .60, w: .17, dir: [.18, .92, -.34], open: [.55, 0, .83] }, tailFur: [.08, .12, .14, .14, .12, .08, .03], claw: { l: .9 } },
  hopper:  { skull: 'roo',      nk: [.105, .062, .86, .92], limb: [1, 1],       pelt: 'fur', coat: ['#a9714a', '#e4cdb2'], ear: { kind: 'long', l: .135, w: .26, dir: [.34, .93, -.05], open: [.60, 0, .80] }, tailFur: [.105, .090, .074, .058, .043, .030, .012], claw: { l: 1.5, w: .38 } },
  primate: { skull: 'ape',      nk: [.130, .110, 1, 1],     limb: [1, 1],       pelt: 'long', coat: ['#2c2624', '#4a3f39'], ear: { kind: 'round', l: .075, w: .50, dir: [.86, .40, -.25], open: [.45, 0, .89] }, eye: { iris: '#5a3418', white: '#3a2a20' } },
  odd:     { skull: 'anteater', nk: [.150, .075, .84, .92], limb: [.8, .8],     pelt: 'fur', coat: ['#6d6257', '#8f8272'], ear: { kind: 'round', l: .055, w: .48, dir: [.60, .78, -.10], open: [.40, 0, .92] }, tailFur: [.055, .085, .110, .120, .110, .080, .020], tailFlat: .45, claw: { l: 2.4, w: .40 } },
};
for (const k in PLANS) Object.assign(PLANS[k], { ...BUILD[k], ...PLANS[k] });

/* ─────────────────────────── SPECIES ───────────────────────────
   Each line changes only what differs from its body plan. To add an animal, copy the line of the nearest one. */
const MANE = (len, c, o = {}) => ({ z: 'body', t: [.96, 2.12], up: [.45, 1.1], x: .035, len, w: .022, lift: .30, droop: 1.1, dens: 9000, max: 700, dir: 'side', col: c, ...o });
const TAILHAIR = (len, c, o = {}) => ({ z: 'tail', t: [.02, .72], len, w: .020, lift: .10, droop: .5, dens: 5200, max: 420, col: c, ...o });
const CREST = (len, c, o = {}) => ({ z: 'body', t: [.96, 2.12], up: [.6, 1.1], x: .022, len, w: .022, lift: .92, droop: .05, dens: 12000, max: 520, dir: 'out', col: c, mess: .10, ...o });
const FLUFF = (len, o = {}) => ({ z: ['body', 'shoulder', 'upperarm', 'haunch', 'thigh', 'hump'], len, w: len * .34, lift: .22, droop: .15, dens: 2600, max: 5200, ...o });
const BRUSH = (len, o = {}) => ({ z: 'tail', len, w: len * .24, lift: .34, droop: .05, dens: 9000, max: 1500, ...o });
const BEARD = (len, c, o = {}) => ({ z: 'jaw', t: [.60, 1], up: [-1.1, -.1], len, w: .020, lift: .04, droop: 1.1, dens: 26000, max: 90, dir: 'down', col: c, soft: .02, ...o });
const SKIRT = (len, c, o = {}) => ({ z: ['body', 'shoulder', 'haunch', 'upperarm', 'thigh'], t: [-1, 2.0], up: [-1.1, .30], len, w: .036, lift: .08, droop: 1.6, dens: 3000, max: 1500, dir: 'down', col: c, ...o });
const FEATHER = (len, c) => ({ z: ['foreleg', 'hindleg'], t: [.25, 1.55], len, w: .018, lift: .18, droop: .9, dens: 9000, max: 700, col: c });
const LEAF = (l, w, dir, o = {}) => ({ kind: 'leaf', l, w, dir, open: [.35, .1, .93], ...o });
const CLOVEN = { cloven: true };
export const SPECIES = {
  light: {
    'Horse': { coat: ['#7c4a28', '#8a5a36'], marks: [['legs', '#1c1512', .30, .05], ['muzzle', '#4a2e20', .86, .10], ['blaze', '#efe8dc', .035, .18, .86], ['tail', '#1a1310']], hair: [MANE(.17, '#1a1310'), { z: 'head', t: [.02, .20], up: [.3, 1.1], x: .03, len: .14, w: .02, lift: .15, droop: .3, dens: 60000, max: 60, dir: 'fwd', col: '#1a1310' }, TAILHAIR(.24, '#1a1310')] },
    'Plains zebra': { h: 1.3, mesh: .72, body: .78, neck: [.52, 40, .02], nk: [.185, .10, .50, .66], coat: ['#f1ece2', '#f4f0e8'], marks: [['stripes', '#191614', 7.2, .52, .10], ['muzzle', '#191614', .84, .05]], tail: [.50, .1, -60, -88], tailFur: [.026, .018, .015, .014, .020, .034, .008], hair: [CREST(.075, null, { root: .95 })], ear: { l: .115, w: .30 } },
    'Palomino horse': { coat: ['#c8984f', '#dcb87c'], marks: [['blaze', '#f4eee2', .05, .15, .9], ['muzzle', '#8a6a52', .90, .08], ['legs', '#f1e9da', .22, .03, 'hind']], hair: [MANE(.20, '#f0e4cb'), { z: 'head', t: [.02, .20], up: [.3, 1.1], x: .03, len: .16, w: .02, lift: .15, droop: .3, dens: 60000, max: 60, dir: 'fwd', col: '#f0e4cb' }, TAILHAIR(.26, '#efe2c6')], tailFur: [.030, .040, .046, .046, .040, .028, .006] },
    'Draft horse': { h: 1.78, body: .76, chest: [.53, .35], waist: [.48, .37], rump: [.51, .42], neck: [.52, 48, .06], nk: [.225, .115, .56, .70], head: [.41, 54], limb: [1.18, 1.22], muscle: 1.1, hoof: { size: 1.35, color: '#5a4c40' }, coat: ['#4e3020', '#5e3c28'], marks: [['legs', '#f1ece2', .34, .03], ['blaze', '#f4efe6', .075, .12, 1]], hair: [MANE(.17, '#18110e'), TAILHAIR(.22, '#18110e'), FEATHER(.085, '#efe9dd')] },
    'Shetland pony': { h: 1.02, body: .84, chest: [.56, .38], waist: [.56, .43], rump: [.54, .42], neck: [.44, 38, .05], nk: [.225, .115, .58, .72], head: [.42, 46], limb: [1.0, .98], coat: ['#f0ebe1', null], marks: [['patches', '#5b3522', 2.0, .55, .02, 9], ['head', '#5b3522', -.05], ['blaze', '#f4efe6', .055, -.30, .95]], hair: [MANE(.24, '#3a2418', { max: 900 }), { z: 'head', t: [.02, .24], up: [.2, 1.1], x: .06, len: .26, w: .024, lift: .12, droop: 1.1, dens: 60000, max: 90, dir: 'fwd', col: '#3a2418' }, TAILHAIR(.30, '#3a2418'), FLUFF(.03)] },
    'Donkey': { h: 1.12, body: .80, chest: [.50, .30], waist: [.50, .35], rump: [.46, .33], neck: [.48, 34, 0], nk: [.165, .100, .50, .66], head: [.45, 50], limb: [.92, .86], coat: ['#8b8178', '#ddd4c8', -.1, -.6], marks: [['muzzle', '#e9e2d8', .74, .06], ['eyes', '#ded6ca', .08, .02], ['dorsal', '#2e2723', .016], ['band', '#3a322d', .845, .875, .008], ['tail', '#3a322d', .7, .1]], ear: { l: .22, w: .22, dir: [.34, .93, .02], open: [.6, 0, .8], tip: '#2e2723', in: '#d8cabd' }, hair: [CREST(.055, '#2e2723'), { z: 'tail', t: [.72, 1], len: .10, w: .02, lift: .2, dens: 30000, max: 90, col: '#2e2723' }], tail: [.46, .1, -70, -88], tailFur: [.024, .016, .013, .012, .015, .024, .008] },
    'Onager': { h: 1.20, body: .76, chest: [.49, .30], waist: [.47, .33], rump: [.45, .32], neck: [.48, 38, .01], nk: [.180, .100, .50, .66], head: [.42, 50], limb: [.90, .80], coat: ['#bd8a56', '#f3ead8', .15, -.35], marks: [['inner', '#f3ead8'], ['legs', '#e9dcc4', .46, .12], ['muzzle', '#f3ece0', .74, .06], ['eyes', '#ecdfc8', .07, .02], ['dorsal', '#f0e4cc', .034], ['dorsal', '#3a281c', .020], ['tail', '#3a281c', .66, .1]], ear: { l: .165, w: .24, dir: [.28, .95, .02], open: [.6, 0, .8], tip: '#3a281c', in: '#efe6d8' }, hair: [CREST(.060, '#3a281c'), { z: 'tail', t: [.66, 1], len: .13, w: .02, lift: .15, dens: 30000, max: 110, col: '#2a1d14' }], tail: [.46, .1, -68, -88], tailFur: [.024, .016, .013, .012, .015, .024, .008] },
    'Przewalski horse': { h: 1.30, body: .78, chest: [.51, .32], waist: [.48, .36], neck: [.48, 38, .03], nk: [.205, .110, .54, .68], head: [.44, 50], coat: ['#b7874f', '#e7d5b2', .0, -.6], marks: [['legs', '#2a1d15', .34, .07], ['muzzle', '#efe4cf', .74, .06], ['dorsal', '#2a1d15', .014], ['tail', '#2a1d15', .3, .1]], hair: [CREST(.085, '#2a1d15'), TAILHAIR(.20, '#2a1d15', { t: [.25, .8] })] },
    'Red deer': { h: 1.22, skull: 'deer', body: .80, neck: [.48, 46, .02], nk: [.170, .084, .54, .72], head: [.33, 34], chest: [.44, .24], waist: [.36, .23], rump: [.40, .27], limb: [.80, .74], coat: ['#8a5531', '#b08a66'], marks: [['rump', '#d9b98a', .15], ['muzzle', '#3a2a22', .90, .06]], hoof: CLOVEN, ear: LEAF(.150, .26, [.80, .58, -.12]), tail: [.11, .1, -60, -85], tailFur: [.03, .034, .034, .03, .026, .018, .006], horns: { kind: 'stag', l: .52, r: .058, at: [.12, .14, .07], color: ['#5a4432', '#d2bd98'] }, hair: [{ z: 'body', t: [1.0, 1.9], up: [-1.1, .1], len: .055, w: .016, lift: .25, droop: .5, dens: 5000, max: 900 }] },
    'Elk': { h: 1.42, skull: 'deer', body: .80, neck: [.46, 44, .02], nk: [.185, .092, .54, .72], head: [.32, 34], chest: [.46, .26], waist: [.39, .25], rump: [.42, .28], limb: [.84, .76], coat: ['#b18b63', '#8a6a4a'], marks: [['neck', '#4a3121', .98, 2.4, .18], ['head', '#4a3121', -.05], ['legs', '#4a3121', .50, .12], ['rump', '#ead9b0', .20], ['tail', '#ead9b0']], hoof: CLOVEN, ear: LEAF(.140, .26, [.80, .58, -.12]), tail: [.09, .1, -60, -85], tailFur: [.03, .034, .034, .03, .026, .018, .006], horns: { kind: 'stag', l: .68, r: .048, at: [.12, .14, .07], color: ['#5a4432', '#d9c6a0'] }, hair: [{ z: 'body', t: [1.0, 1.9], up: [-1.1, .1], len: .085, w: .022, lift: .22, droop: .6, dens: 5000, max: 1000 }] },
    'White-tailed deer': { h: .95, skull: 'deer', body: .82, neck: [.46, 46, .02], nk: [.145, .078, .56, .72], head: [.33, 30], chest: [.42, .24], waist: [.36, .23], rump: [.40, .26], limb: [.76, .70], coat: ['#a06a3f', '#f3ece0', -.15, -.6], marks: [['eyes', '#efe4d2', .075, .02], ['muzzle', '#f1e8da', .80, .04], ['muzzle', '#1f1714', .94, .02], ['throat', '#f3ece0', 1.75, 2.2, -.1], ['inner', '#f1e8da']], hoof: CLOVEN, ear: LEAF(.175, .25, [.78, .60, -.12], { in: '#efe4d6' }), tail: [.26, .1, -50, -75], tailFur: [.028, .040, .046, .046, .040, .028, .010], horns: { kind: 'buck', l: .40, r: .058, at: [.12, .14, .06], color: ['#6a5340', '#dccaa8'] }, hair: [BRUSH(.05, { dens: 6000, max: 220 })] },
    'Mule deer': { h: 1.0, skull: 'deer', body: .82, neck: [.45, 46, .02], nk: [.150, .080, .56, .72], head: [.32, 30], chest: [.43, .25], waist: [.38, .24], rump: [.41, .27], limb: [.78, .72], coat: ['#8f755a', '#dccdb4', -.25, -.7], marks: [['cap', '#4a382a'], ['muzzle', '#e9e0d0', .62, .08], ['muzzle', '#1f1714', .94, .02], ['eyes', '#e0d4c0', .065, .02], ['throat', '#f1eadc', 1.80, 2.2, -.1], ['rump', '#f3ece0', .17], ['tail', '#f3ece0'], ['tail', '#17110e', .78, .04], ['inner', '#efe6d8']], hoof: CLOVEN, ear: LEAF(.235, .24, [.84, .52, -.12], { in: '#e6dccb' }), tail: [.17, .1, -62, -86], tailFur: [.018, .016, .016, .018, .022, .022, .008], horns: { kind: 'buck', l: .44, r: .052, at: [.12, .14, .06], color: ['#6a5340', '#dccaa8'] }, hair: [FLUFF(.022)] },
    'Fallow deer': { h: .90, skull: 'deer', body: .82, neck: [.44, 44, .02], nk: [.150, .080, .56, .72], head: [.32, 30], chest: [.43, .25], waist: [.38, .24], rump: [.41, .27], limb: [.76, .70], coat: ['#b2713a', '#efe3cf', -.15, -.6], marks: [['backspots', '#f6eedd', 13, .27, .60], ['dorsal', '#2e1f16', .013, -.2, 1.2], ['rump', '#f3ece0', .15]], mesh: .8, hoof: CLOVEN, ear: LEAF(.150, .26, [.80, .58, -.12]), tail: [.22, .1, -60, -84], tailFur: [.024, .028, .028, .026, .022, .016, .006], horns: { kind: 'stag', l: .46, r: .055, at: [.12, .14, .06], color: ['#6a5340', '#d8c6a4'], flat: 1.5 } },
    'Reindeer': { h: 1.10, skull: 'deer', body: .84, neck: [.46, 22, 0], nk: [.180, .110, .62, .78], head: [.36, 26], chest: [.50, .30], waist: [.46, .31], rump: [.44, .30], limb: [.86, .86], pelt: 'fur', coat: ['#6b5545', '#a5937d'], marks: [['neck', '#cbbda8', 1.05, 2.0, .15], ['muzzle', '#8a7867', .80, .08], ['rump', '#efe8dc', .14], ['legs', '#3f322a', .55, .15]], hoof: { cloven: true, size: 1.35 }, ear: LEAF(.115, .30, [.82, .55, -.12]), tail: [.13, .1, -60, -80], tailFur: [.03, .034, .034, .03, .026, .018, .006], horns: { kind: 'caribou', l: .64, r: .042, at: [.10, .14, .06], color: ['#5e4938', '#cdb996'] }, hair: [{ z: 'body', t: [1.0, 1.95], up: [-1.1, .1], len: .11, w: .026, lift: .15, droop: .9, dens: 5000, max: 700 }, FLUFF(.03)] },
    'Moose': { h: 1.95, skull: 'moose', body: .66, chest: [.42, .27], waist: [.36, .27], rump: [.35, .26], croup: .92, neck: [.30, 22, 0], nk: [.180, .110, .60, .76], head: [.38, 34], limb: [.72, .66], humps: [[.88, .045, .12, .08]], pelt: 'fur', coat: ['#3d2b20', '#54402f'], marks: [['legs', '#a59580', .52, .08], ['muzzle', '#6a5442', .72, .1]], hoof: { cloven: true, size: 1.1 }, ear: LEAF(.115, .28, [.72, .66, -.12]), tail: [.06, .1, -60, -80], tailFur: [.03, .034, .034, .03, .026, .018, .006], horns: { kind: 'moose', l: .46, r: .070, at: [.12, .10, .10], color: ['#6b543f', '#d3bd97'] }, hair: [BEARD(.13, '#2c1f17', { t: [.20, .62], max: 60 }), { z: ['hump', 'body'], t: [.7, 1.7], up: [.3, 1.1], len: .05, w: .018, lift: .3, dens: 5000, max: 700 }] },
    'Giraffe': { h: 2.90, skull: 'deer', body: .42, croup: .84, chest: [.38, .23], waist: [.32, .23], rump: [.34, .23], neck: [.74, 62, 0], nk: [.150, .060, .52, .76], head: [.22, 30], limb: [.64, .56], mesh: .8, coat: ['#8f5127', null], marks: [['net', '#f0e1bf', 6.0, .15], ['legs', '#efe2c4', .42, .10], ['muzzle', '#c89d6a', .66, .1], ['inner', '#efe2c4']], hoof: { cloven: true, color: '#4a3a2e' }, ear: LEAF(.070, .28, [.90, .36, -.15]), horns: { kind: 'spike', name: 'Ossicone', l: .060, r: .15, blunt: .92, knob: 1.25, at: [.14, .15, .06], color: ['#a9743a', '#241812'] }, tail: [.42, .1, -78, -90], tailFur: [.014, .009, .007, .006, .007, .016, .004], gaits: ['pace', 'gallop', 'gallop'], hair: [CREST(.032, '#8a4a1e', { max: 700, w: .012 }), { z: 'tail', t: [.78, 1], len: .10, w: .010, lift: .1, dens: 60000, max: 70, col: '#1a1210' }] },
    'Okapi': { h: 1.50, skull: 'deer', body: .62, croup: .90, chest: [.44, .27], waist: [.40, .27], rump: [.40, .28], neck: [.46, 44, 0], nk: [.165, .080, .54, .72], head: [.31, 34], limb: [.78, .70], mesh: .75, coat: ['#43241a', '#38201a'], marks: [['legs', '#efe7da', .40, .04], ['legstripes', '#f1eadf', 11, .42], ['head', '#cbb9a4', .10, .08], ['muzzle', '#2a1c17', .76, .08]], hoof: CLOVEN, ear: LEAF(.150, .36, [.80, .58, -.15], { in: '#3a2620' }), horns: { kind: 'spike', name: 'Ossicone', l: .07, r: .16, blunt: .5, at: [.16, .15, .06], color: ['#4a2a1e', '#d9cbb4'] }, tail: [.30, .1, -76, -88], tailFur: [.018, .012, .010, .009, .010, .018, .005], gaits: ['pace'] },
    'Dromedary camel': { h: 1.85, skull: 'camel', body: .62, chest: [.43, .25], waist: [.33, .25], rump: [.34, .25], croup: .96, neck: [.66, 34, -.17], nk: [.125, .070, .62, .78], head: [.27, 12], limb: [.80, .82], humps: [[.50, .20, .19, .095]], pelt: 'fur', coat: ['#bf9763', '#d6bb90'], marks: [['muzzle', '#a88558', .78, .1]], hoof: { cloven: true, size: 1.35, color: '#7a6448' }, ear: LEAF(.060, .38, [.55, .80, -.15]), tail: [.30, .1, -72, -88], tailFur: [.018, .013, .011, .010, .012, .018, .005], gaits: ['pace', 'pace', 'gallop'], eye: { size: 1.15 }, hair: [{ z: 'hump', up: [.1, 1.1], len: .05, w: .02, lift: .4, droop: .1, dens: 6000, max: 400, col: '#a8804c' }, { z: 'body', t: [1.05, 2.1], up: [-1.1, -.35], len: .06, w: .018, lift: .1, droop: .9, dens: 7000, max: 300, col: '#a07845' }] },
    'Bactrian camel': { h: 1.80, skull: 'camel', body: .70, chest: [.47, .30], waist: [.38, .30], rump: [.38, .29], croup: .96, neck: [.62, 32, -.18], nk: [.140, .080, .64, .80], head: [.28, 12], limb: [.86, .86], humps: [[.22, .19, .15, .10], [.78, .19, .15, .10]], pelt: 'long', coat: ['#8b5f39', '#9c7148'], hoof: { cloven: true, size: 1.35, color: '#6a543c' }, ear: LEAF(.060, .38, [.55, .80, -.15]), tail: [.28, .1, -72, -88], tailFur: [.018, .013, .011, .010, .012, .018, .005], gaits: ['pace', 'pace', 'gallop'], eye: { size: 1.15 }, hair: [FLUFF(.035), { z: 'hump', up: [0, 1.1], len: .08, w: .025, lift: .35, droop: .5, dens: 6000, max: 500, col: '#5c3a20' }, { z: 'body', t: [1.0, 2.15], up: [-1.1, -.2], len: .13, w: .026, lift: .1, droop: 1.0, dens: 6000, max: 420, col: '#5c3a20' }, { z: ['upperarm', 'foreleg'], t: [-1.4, -.2], len: .09, w: .024, lift: .15, droop: .8, dens: 6000, max: 320, col: '#5c3a20' }] },
    'Llama': { h: 1.15, skull: 'llama', body: .68, chest: [.48, .32], waist: [.46, .35], rump: [.44, .34], neck: [.60, 66, .02], nk: [.150, .074, .84, .96], head: [.265, 12], limb: [.92, .84], relief: ['wool', .012, 14], pelt: 'wool', coat: ['#efe6d6', null], marks: [['patches', '#7a4a2c', 1.7, .46, .03, 6], ['legs', '#efe6d6', .62, .05], ['head', '#efe6d6', -.05]], hoof: { cloven: true, size: .85 }, ear: { kind: 'horse', l: .115, w: .24, dir: [.24, .96, .02], open: [.55, 0, .85] }, tail: [.20, .1, 20, -60], tailFur: [.035, .055, .062, .058, .048, .032, .012], hair: [FLUFF(.045, { dens: 2400, max: 3600 }), { z: 'body', t: [1.0, 2.1], len: .045, w: .018, lift: .3, droop: .4, dens: 5200, max: 1400 }] },
    'Guanaco': { h: 1.10, skull: 'llama', body: .68, chest: [.46, .30], waist: [.43, .31], rump: [.42, .31], neck: [.62, 64, .02], nk: [.140, .070, .82, .94], head: [.265, 12], limb: [.84, .74], pelt: 'fur', coat: ['#b57a43', '#f6f0e6', -.05, -.45], marks: [['throat', '#f6f0e6', .95, 2.1, -.15], ['inner', '#f6f0e6'], ['legs', '#e2c39a', .30, .15], ['head', '#7d756d', .02, .08], ['chin', '#e9e2d6', .3]], hoof: { cloven: true, size: .85 }, ear: { kind: 'horse', l: .105, w: .25, dir: [.24, .96, .02], open: [.55, 0, .85], in: '#cfc6ba' }, tail: [.20, .1, -24, -64], tailFur: [.03, .044, .050, .046, .036, .024, .008], hair: [FLUFF(.030, { dens: 3000, max: 3600 }), { z: 'body', t: [1.0, 2.0], len: .035, w: .016, lift: .25, droop: .4, dens: 4200, max: 900 }] },
    'Alpaca': { h: .90, skull: 'alpaca', muzzle: .84, body: .70, chest: [.56, .42], waist: [.56, .46], rump: [.54, .45], neck: [.60, 74, .02], nk: [.180, .076, .92, 1.0], head: [.30, 8], limb: [1.15, .92], relief: ['wool', .020, 17, 'toes|jaw|udder'], pelt: 'wool', coat: ['#b07c4a', '#b98a5a'], hoof: { cloven: true, size: .8 }, eye: { size: 1.2 }, ear: { kind: 'horse', l: .120, w: .24, dir: [.34, .93, .02], open: [.55, 0, .85] }, tail: [.18, .1, 0, -60], tailFur: [.05, .07, .075, .07, .06, .04, .015], hair: [{ z: 'head', t: [.0, .30], up: [.35, 1.1], len: .060, w: .034, lift: .75, droop: .25, dens: 26000, max: 150, dir: 'fwd', root: .86 }, FLUFF(.028, { w: .018, lift: .34, dens: 5200, max: 5200, vary: .10 })] },
    'Goat': { h: .74, skull: 'goat', body: .82, chest: [.52, .32], waist: [.55, .40], rump: [.46, .33], neck: [.38, 44, 0], nk: [.150, .092, .62, .78], head: [.35, 34], limb: [.92, .86], coat: ['#f0ebe0', null], marks: [['fore', '#8a5530', .78, .04], ['blaze', '#f0ebe0', .06, .1, 1]], hoof: CLOVEN, udder: .8, eye: { iris: '#c9a04a', slit: [.62, .20] }, ear: LEAF(.17, .24, [.92, -.05, -.10], { in: '#e2b7a4' }), horns: { kind: 'goat', l: .34, r: .085, at: [.10, .15, .055], rings: 9, color: ['#6a5a48', '#3a3028'] }, tail: [.16, .1, 35, 60], tailFur: [.026, .036, .040, .036, .030, .020, .008], hair: [BEARD(.12, '#cdbfa8', { w: .012, max: 70 }), FLUFF(.028)] },
    'Mountain goat': { h: 1.0, skull: 'goat', body: .82, chest: [.58, .36], waist: [.56, .40], rump: [.48, .35], neck: [.32, 34, 0], nk: [.200, .120, .66, .80], head: [.35, 32], limb: [1.1, 1.0], humps: [[.90, .055, .13, .09]], pelt: 'long', coat: ['#f1ede3', null], hoof: { cloven: true, size: 1.1, color: '#1d1a18' }, eye: { iris: '#8a5a24', slit: [.62, .20] }, ear: LEAF(.12, .28, [.80, .55, -.12], { in: '#e6ddd0' }), horns: { kind: 'goat', l: .26, r: .085, at: [.10, .15, .045], rings: 5, taper: 1.2, color: ['#1f1b19', '#0f0d0c'] }, tail: [.11, .1, -40, -70], tailFur: [.03, .040, .042, .038, .030, .020, .008], hair: [SKIRT(.14, '#efe9dc', { max: 1300 }), FLUFF(.085, { up: [-.2, 1.1], dens: 2600, max: 3200 }), BEARD(.15, '#ebe4d6', { w: .016, max: 90 }), { z: ['foreleg', 'hindleg'], t: [-2, .1], len: .11, w: .03, lift: .1, droop: 1.0, dens: 3200, max: 420, col: '#efe9dc' }, { z: 'body', t: [.7, 1.7], up: [.5, 1.1], len: .11, w: .026, lift: .7, droop: .2, dens: 6000, max: 420, dir: 'back', col: '#f1ede3' }] },
    'Alpine ibex': { h: .92, skull: 'goat', body: .82, chest: [.54, .34], waist: [.52, .37], rump: [.47, .34], neck: [.32, 40, 0], nk: [.165, .100, .64, .80], head: [.33, 30], limb: [1.0, .98], coat: ['#7d6650', '#cfc0a8'], marks: [['legs', '#3a2c22', .45, .10], ['dorsal', '#4a392c', .02]], hoof: CLOVEN, eye: { iris: '#c08a3a', slit: [.62, .20] }, ear: LEAF(.115, .30, [.85, .45, -.12]), horns: { kind: 'ibex', l: .72, r: .070, at: [.12, .15, .055], rings: 15, taper: 1.3, color: ['#5a4a3a', '#3a2f26'] }, tail: [.12, .1, 20, 40], tailFur: [.024, .032, .034, .030, .024, .016, .006], hair: [BEARD(.09, '#4a392c'), FLUFF(.03)] },
    'Suffolk sheep': { h: .74, skull: 'goat', muzzle: .92, body: .86, chest: [.60, .46], waist: [.62, .52], rump: [.60, .50], neck: [.30, 38, 0], nk: [.185, .100, .88, .95], head: [.40, 32], limb: [.90, .84], legs: .92, relief: ['wool', .024, 15], pelt: 'wool', coat: ['#ece3d1', '#e2d6c0'], marks: [['head', '#1d1a19', .02, .04], ['legs', '#1d1a19', .44, .03], ['ears', '#1d1a19']], hoof: CLOVEN, eye: { iris: '#b98f3e', slit: [.62, .20] }, ear: LEAF(.17, .24, [.95, -.12, -.10], { in: '#3a3230' }), tail: [.12, .1, -60, -85], tailFur: [.04, .05, .052, .046, .04, .028, .01], hair: [] },
    'Bighorn sheep': { h: 1.0, skull: 'goat', body: .84, chest: [.52, .34], waist: [.50, .36], rump: [.48, .34], neck: [.32, 40, 0], nk: [.180, .115, .66, .82], head: [.34, 28], limb: [.95, .90], coat: ['#8a6647', '#cdb99c'], marks: [['muzzle', '#efe7da', .76, .05], ['rump', '#f3ece0', .19], ['inner', '#efe7da']], hoof: CLOVEN, eye: { iris: '#c39a4a', slit: [.62, .20] }, ear: LEAF(.10, .32, [.92, .20, -.15]), horns: { kind: 'ram', l: .66, r: .095, at: [.14, .15, .065], rings: 20, turns: .82, taper: 1.1, color: ['#8a7458', '#5e4c39'] }, tail: [.11, .1, -50, -80], tailFur: [.024, .028, .028, .024, .02, .014, .006] },
    'Thomson gazelle': { h: .64, skull: 'deer', body: .82, chest: [.40, .23], waist: [.33, .22], rump: [.37, .25], neck: [.42, 50, .02], nk: [.130, .072, .54, .72], head: [.32, 28], limb: [.70, .64], mesh: .8, coat: ['#c18a4e', '#f8f3ea', -.12, -.32], marks: [['flank', '#1f1814', .615, .035, .0, .95], ['cheekline', '#3a2618', .02, .030, .42, .92], ['eyes', '#f3eadb', .062, .015], ['rump', '#f8f3ea', .13], ['tail', '#1a1412'], ['inner', '#f8f3ea']], hoof: CLOVEN, ear: LEAF(.165, .22, [.62, .76, -.12]), horns: { kind: 'lyre', l: .44, r: .058, at: [.14, .15, .05], rings: 13, color: ['#3a2f28', '#17120f'] }, tail: [.24, .1, -55, -80], tailFur: [.014, .016, .018, .018, .016, .012, .005] },
    'Grant gazelle': { h: .86, skull: 'deer', body: .82, chest: [.42, .25], waist: [.36, .24], rump: [.39, .27], neck: [.42, 50, .02], nk: [.135, .074, .54, .72], head: [.31, 28], limb: [.72, .66], mesh: .85, coat: ['#c99a62', '#f8f3ea', -.15, -.38], marks: [['flank', '#a8733f', .60, .030, .0, .95], ['cheekline', '#7a4a2a', .02, .028, .42, .92], ['eyes', '#f3eadb', .062, .015], ['rump', '#f8f3ea', .19], ['tail', '#f8f3ea'], ['tail', '#1a1412', .55], ['inner', '#f8f3ea']], hoof: CLOVEN, ear: LEAF(.165, .22, [.62, .76, -.12]), horns: { kind: 'lyre', l: .68, r: .052, at: [.14, .15, .05], rings: 18, color: ['#3a2f28', '#17120f'] }, tail: [.24, .1, -55, -80], tailFur: [.014, .016, .018, .018, .016, .012, .005] },
    'Blackbuck': { h: .80, skull: 'deer', body: .82, chest: [.40, .23], waist: [.33, .22], rump: [.37, .25], neck: [.42, 50, .02], nk: [.135, .074, .54, .72], head: [.31, 28], limb: [.70, .64], mesh: .85, coat: ['#33261f', '#f8f3ea', -.20, -.42], marks: [['inner', '#f8f3ea'], ['eyes', '#f8f3ea', .080, .015], ['chin', '#f8f3ea', .25], ['rump', '#f8f3ea', .10]], hoof: CLOVEN, ear: LEAF(.155, .22, [.62, .76, -.12], { in: '#efe6da' }), horns: { kind: 'kudu', l: .72, r: .044, at: [.14, .15, .05], turns: 3.6, coil: .034, color: ['#4a3d32', '#1f1814'] }, tail: [.20, .1, -58, -82], tailFur: [.014, .016, .018, .018, .016, .012, .005] },
    'Kirk dik-dik': { h: .38, skull: 'deer', body: .86, croup: 1.08, chest: [.44, .26], waist: [.42, .28], rump: [.46, .30], neck: [.34, 42, 0], nk: [.150, .092, .58, .74], head: [.42, 24], limb: [.68, .60], coat: ['#a08a6c', '#efe6d6', -.2, -.6], marks: [['grizzle', '#5e4e3c', .2, 60], ['legs', '#bd8a55', .62, .12], ['muzzle', '#b07a48', .55, .10], ['eyes', '#f3eadb', .085, .02], ['inner', '#efe6d6']], hoof: CLOVEN, eye: { size: 1.35 }, ear: LEAF(.21, .30, [.66, .72, -.12], { in: '#efe6da' }), horns: { kind: 'spike', l: .17, r: .10, at: [.14, .15, .05], rings: 5, color: ['#3a2f28', '#17120f'] }, tail: [.07, .1, -50, -80], tailFur: [.024, .026, .026, .024, .02, .014, .006], hair: [{ z: 'head', t: [-9, .34], up: [.3, 1.1], x: .06, len: .075, w: .02, lift: .8, dens: 26000, max: 90, dir: 'back', col: '#7a5a3c' }] },
    'Impala': { h: .90, skull: 'deer', body: .82, chest: [.41, .23], waist: [.35, .22], rump: [.39, .26], neck: [.46, 50, .02], nk: [.135, .074, .54, .72], head: [.31, 30], limb: [.72, .66], coat: ['#a9622f', '#f3e9d8', -.35, -.75], marks: [['flank', '#cf9a66', .60, .055, -.1, 1.1], ['eyes', '#f0e2cc', .055, .015], ['muzzle', '#f0e2cc', .84, .05], ['lines', '#1f1612', .10, [2.95], -.6, -.05]], hoof: CLOVEN, ear: LEAF(.165, .22, [.66, .72, -.12], { tip: '#1f1612' }), horns: { kind: 'lyre', l: .62, r: .044, at: [.14, .15, .05], rings: 15, color: ['#3a2f28', '#17120f'] }, tail: [.26, .1, -62, -84], tailFur: [.016, .018, .020, .020, .018, .013, .005] },
    'Gemsbok': { h: 1.20, skull: 'deer', body: .80, chest: [.48, .29], waist: [.45, .31], rump: [.43, .30], neck: [.44, 38, .02], nk: [.185, .095, .56, .72], head: [.36, 40], limb: [.84, .76], mesh: .85, coat: ['#a2968a', '#f1ebe1', -.25, -.6], marks: [['flank', '#171311', .565, .030, -.1, 1.1], ['legs', '#f1ebe1', .52, .03], ['muzzle', '#f3eee6', .74, .04], ['cheekline', '#171311', .055, .035, .15, .74], ['blaze', '#171311', .06, .32, .66], ['muzzle', '#a2968a', .97, .02], ['tail', '#171311', .2, .1]], hoof: CLOVEN, ear: LEAF(.145, .30, [.82, .52, -.12], { tip: '#171311' }), horns: { kind: 'oryx', l: .78, r: .030, at: [.16, .15, .05], rings: 14, taper: 1.2, color: ['#3a332d', '#15110f'] }, tail: [.52, .1, -72, -88], tailFur: [.020, .022, .028, .032, .030, .020, .006], hair: [TAILHAIR(.12, '#171311')] },
    'Greater kudu': { h: 1.40, skull: 'deer', body: .76, chest: [.45, .25], waist: [.42, .27], rump: [.40, .27], neck: [.46, 44, 0], nk: [.175, .085, .54, .72], head: [.32, 36], limb: [.76, .70], humps: [[.92, .02, .08, .05]], mesh: .85, coat: ['#8b7560', '#a08b74'], marks: [['stripes', '#e9dfd0', 6.4, .09, .04, .58, .98], ['chevron', '#efe7da'], ['muzzle', '#efe7da', .90, .05]], hoof: CLOVEN, ear: LEAF(.175, .38, [.82, .52, -.15], { in: '#d9b7a4' }), horns: { kind: 'kudu', l: .78, r: .040, at: [.14, .15, .055], turns: 2.1, color: ['#4a3d32', '#1f1814'] }, tail: [.34, .1, -68, -86], tailFur: [.018, .020, .022, .022, .020, .014, .005], hair: [{ z: 'body', t: [1.0, 2.1], up: [-1.1, -.6], x: .03, len: .09, w: .016, lift: .1, droop: .9, dens: 14000, max: 260, col: '#3a2d24' }, { z: 'body', t: [.7, 2.0], up: [.7, 1.1], x: .02, len: .05, w: .014, lift: .8, dens: 12000, max: 260, dir: 'out', col: '#4a3a2e' }] },
    'Common eland': { h: 1.60, skull: 'deer', body: .82, chest: [.54, .36], waist: [.53, .39], rump: [.47, .35], neck: [.40, 30, 0], nk: [.200, .115, .56, .72], head: [.31, 36], limb: [.94, .84], humps: [[.90, .045, .13, .08]], dewlap: .9, mesh: .9, coat: ['#bf9765', '#d6b98c'], marks: [['stripes', '#d9c5a2', 5.0, .06, .03, .62, .98], ['dorsal', '#4a3324', .016, .6, 2.1], ['chevron', '#8a5a34'], ['muzzle', '#5a4030', .90, .05], ['tail', '#1f1713', .78]], hoof: CLOVEN, ear: LEAF(.135, .30, [.88, .42, -.15], { in: '#d9bfa0' }), horns: { kind: 'oryx', l: .40, r: .062, at: [.14, .15, .055], rings: 6, color: ['#4a3d32', '#1f1814'] }, tail: [.46, .1, -72, -88], tailFur: [.020, .018, .016, .015, .018, .026, .006], hair: [TAILHAIR(.10, '#1f1713', { t: [.74, 1] }), { z: 'dewlap', t: [.3, .8], len: .10, w: .02, lift: .6, droop: .9, dens: 9000, max: 70, dir: 'down', col: '#4a3324' }, { z: 'head', t: [-9, .4], up: [.3, 1.1], x: .035, len: .05, w: .016, lift: .5, dens: 26000, max: 70, col: '#6a4328' }] },
    'Blue wildebeest': { h: 1.36, skull: 'horse', body: .70, croup: .90, chest: [.50, .30], waist: [.42, .29], rump: [.38, .28], neck: [.36, 26, 0], nk: [.200, .110, .52, .66], head: [.44, 58], limb: [.80, .74], mesh: .85, coat: ['#6d6965', '#5b5753'], marks: [['stripes', '#35312e', 7, .28, .06, .60, 2], ['head', '#1c1918', .24, .10], ['legs', '#8a6d52', .60, .08]], hoof: CLOVEN, ear: LEAF(.13, .24, [.92, .02, -.18]), horns: { kind: 'gnu', l: .30, r: .105, at: [.12, .13, .08], color: ['#2f2a27', '#141110'] }, tail: [.55, .1, -66, -88], tailFur: [.022, .022, .030, .036, .034, .024, .006], hair: [CREST(.10, '#1c1918', { lift: .5, droop: .6, dir: 'side' }), { z: ['body'], t: [1.1, 2.12], up: [-1.1, -.55], len: .15, w: .02, lift: .1, droop: 1.0, dens: 12000, max: 420, col: '#1c1918', dir: 'down' }, BEARD(.12, '#1c1918', { t: [.35, .8] }), TAILHAIR(.16, '#1c1918')] },
    'Pronghorn': { h: .92, skull: 'deer', body: .84, chest: [.46, .27], waist: [.41, .27], rump: [.42, .29], neck: [.40, 46, 0], nk: [.150, .088, .58, .74], head: [.34, 30], limb: [.74, .68], coat: ['#b9804a', '#f6efe3', -.05, -.4], marks: [['rump', '#f8f3ea', .20], ['throat', '#f6efe3', 1.30, 1.48, .1], ['throat', '#f6efe3', 1.72, 1.90, .1], ['muzzle', '#2c211b', .62, .10], ['chin', '#f6efe3', .35]], hoof: CLOVEN, eye: { size: 1.2 }, ear: LEAF(.145, .26, [.52, .84, -.10]), horns: { kind: 'prong', l: .28, r: .105, flat: .6, at: [.34, .15, .085], color: ['#2a2320', '#110e0d'] }, tail: [.12, .1, -40, -70], tailFur: [.026, .034, .036, .032, .026, .018, .006] },
  },
  heavy: {
    'Holstein cow': { udder: 1.15, coat: ['#f2eee6', null], marks: [['patches', '#1b1918', 2.3, .50, .02, 4], ['legs', '#f2eee6', .34, .05], ['head', '#1b1918', .02], ['blaze', '#f2eee6', .07, .12, .82], ['muzzle', '#cfa79a', .90, .04]], horns: { kind: 'cow', l: .17, r: .11, at: [.08, .12, .13], color: ['#cbbfa6', '#4a4038'] }, tailFur: [.030, .018, .013, .012, .016, .036, .010] },
    'Angus bull': { h: 1.45, muscle: 1.12, chest: [.60, .42], waist: [.58, .46], rump: [.54, .46], neck: [.40, 18, .03], nk: [.250, .165, .66, .80], limb: [1.15, 1.06], ear: { in: '#3a322f' }, coat: ['#1d1a1a', null], marks: [['muzzle', '#2c2828', .88, .04]], tailFur: [.030, .018, .013, .012, .016, .036, .010] },
    'Highland cattle': { h: 1.22, chest: [.62, .42], waist: [.62, .48], rump: [.56, .46], neck: [.38, 14, 0], nk: [.230, .165, .66, .80], limb: [1.1, 1.0], pelt: 'long', coat: ['#a45f2a', '#b06c34'], marks: [['muzzle', '#d9a88c', .92, .03]], horns: { kind: 'long', l: .52, r: .062, at: [.06, .12, .14], color: ['#d8c8a8', '#3a2f28'] }, tailFur: [.030, .024, .022, .024, .034, .050, .014], hair: [FLUFF(.15, { w: .036, droop: 1.0, lift: .12, dens: 1500, max: 2600 }), { z: 'body', t: [1.0, 2.15], len: .16, w: .036, lift: .15, droop: .9, dens: 2600, max: 900 }, { z: 'head', t: [.0, .34], up: [.1, 1.1], len: .22, w: .034, lift: .16, droop: .35, dens: 16000, max: 190, dir: 'fwd' }, { z: ['foreleg', 'hindleg'], t: [-2, .3], len: .10, w: .03, lift: .12, droop: .8, dens: 3000, max: 500 }] },
    'Brahman': { h: 1.50, body: .86, chest: [.54, .34], waist: [.52, .38], rump: [.47, .38], neck: [.42, 22, 0], nk: [.200, .135, .58, .74], head: [.38, 44], limb: [1.0, .95], humps: [[.94, .12, .16, .085]], dewlap: 1.0, coat: ['#c9c3b8', '#d9d4ca'], marks: [['fore', '#a39c92', .85, .15], ['muzzle', '#2a2625', .86, .05], ['eyes', '#4a4442', .06, .03]], horns: { kind: 'cow', l: .15, r: .14, at: [.08, .12, .12], color: ['#5a5048', '#2a2522'] }, ear: LEAF(.235, .24, [.62, -.66, .02], { in: '#d3ada0' }) },
    'Texas longhorn': { h: 1.40, body: .90, chest: [.54, .34], waist: [.52, .38], rump: [.46, .37], limb: [1.0, .95], coat: ['#f0e9dc', null], marks: [['patches', '#8e4322', 2.1, .56, .02, 7], ['head', '#8e4322', -.05], ['blaze', '#f0e9dc', .06, .15, .95], ['legs', '#f0e9dc', .36, .05], ['muzzle', '#c99c8c', .92, .03]], horns: { kind: 'long', l: .86, r: .046, at: [.06, .12, .14], color: ['#e2d6bd', '#4a3c30'] } },
    'Water buffalo': { h: 1.42, chest: [.60, .42], waist: [.60, .48], rump: [.52, .44], neck: [.40, 8, 0], nk: [.215, .150, .62, .76], head: [.40, 38], limb: [1.15, 1.06], pelt: 'hide', coat: ['#3f3c3c', '#4d4847'], marks: [['muzzle', '#292626', .84, .06], ['legs', '#5a5452', .25, .08], ['throat', '#6b6461', 1.2, 1.4, .0]], horns: { kind: 'water', l: .62, r: .090, flat: 1.5, rings: 16, at: [.06, .12, .13], color: ['#38332f', '#1c1917'] }, ear: LEAF(.150, .32, [.92, -.22, .05]) },
    'Cape buffalo': { h: 1.52, muscle: 1.1, chest: [.62, .42], waist: [.60, .47], rump: [.53, .44], neck: [.36, 12, 0], nk: [.235, .160, .66, .80], head: [.38, 44], limb: [1.15, 1.08], coat: ['#2b2523', '#352e2b'], marks: [['muzzle', '#171312', .86, .05]], horns: { kind: 'cape', l: .46, r: .150, flat: 1.3, at: [.08, .16, .075], taper: 1.1, color: ['#4a4440', '#23201e'] }, ear: LEAF(.165, .36, [.86, -.42, .02], { in: '#5a4a44' }) },
    'American bison': { h: 1.70, ear: { in: '#3a2a22' }, body: .74, chest: [.66, .38], waist: [.50, .34], rump: [.42, .32], croup: .80, neck: [.26, -12, 0], nk: [.26, .19, .62, .80], head: [.36, 58], humps: [[.86, .09, .16, .11], [.66, .03, .15, .10]], pelt: 'long', coat: ['#5b3d27', '#3a271b'], marks: [['fore', '#38241a', .62, .12], ['head', '#241712', -.1]], horns: { kind: 'bison', l: .17, r: .13, at: [.10, .10, .17], color: ['#2e2723', '#171311'] }, tail: [.34, .1, -70, -88], tailFur: [.024, .015, .012, .012, .02, .03, .008], hair: [FLUFF(.075, { t: [.60, 2.2], dens: 3000, col: null }), { z: ['head'], t: [.0, .45], up: [-.2, 1.1], len: .10, w: .03, lift: .3, droop: .5, dens: 9000, max: 420, col: '#1f1410' }, { z: ['jaw'], t: [.30, .95], up: [-1.1, .1], len: .13, w: .03, lift: .1, droop: 1.0, dens: 12000, max: 220, dir: 'down', col: '#1f1410' }, { z: ['foreleg', 'upperarm'], t: [-1.3, -.1], len: .10, w: .03, lift: .15, droop: .6, dens: 6000, max: 500, col: '#2a1a13' }] },
    'Yak': { h: 1.50, ear: { in: '#3a2c26' }, body: .84, chest: [.64, .40], waist: [.60, .44], rump: [.52, .42], croup: .92, neck: [.32, -2, 0], nk: [.230, .165, .64, .80], head: [.36, 46], humps: [[.90, .07, .16, .10]], limb: [1.05, 1.0], pelt: 'long', coat: ['#2f2420', '#241b18'], marks: [['muzzle', '#b9aa98', .88, .05]], horns: { kind: 'cow', l: .42, r: .062, at: [.07, .12, .14], color: ['#8a7f70', '#2f2925'] }, tail: [.62, .1, -66, -88], tailFur: [.036, .050, .062, .066, .060, .044, .012], hair: [SKIRT(.36, '#221916'), FLUFF(.08, { t: [-1, 3], up: [.1, 1.1], dens: 2200, max: 2200 }), { z: ['foreleg', 'hindleg'], t: [-2, -.2], len: .16, w: .034, lift: .1, droop: 1.0, dens: 3000, max: 420, col: '#221916' }, TAILHAIR(.18, '#1c1513', { max: 500 })] },
    'Musk ox': { h: 1.28, ear: { in: '#4a3a2e' }, body: .80, chest: [.66, .44], waist: [.64, .50], rump: [.58, .48], croup: .92, neck: [.26, -4, 0], nk: [.245, .185, .72, .86], head: [.40, 50], humps: [[.92, .05, .16, .11]], limb: [1.05, .92], pelt: 'long', coat: ['#40302500'.slice(0, 7), '#33261d'], marks: [['legs', '#cdbfa6', .50, .05], ['saddle', '#8f7c62', .25, .62, .75, .2], ['muzzle', '#d6c9b2', .78, .06]], horns: { kind: 'cape', l: .34, r: .165, flat: 1.4, at: [.08, .16, .075], color: ['#c2b498', '#3a302a'] }, tail: [.06, .1, -70, -80], hair: [SKIRT(.40, '#2c2019', { max: 1900, dens: 3800 }), FLUFF(.11, { up: [.1, 1.1], dens: 1900, max: 1900 }), { z: 'body', t: [1.0, 2.2], up: [-1.1, .4], len: .24, w: .036, lift: .08, droop: 1.4, dens: 5000, max: 700, dir: 'down', col: '#2c2019' }] },
    'Domestic pig': { h: .76, skull: 'pig', body: 1.08, chest: [.66, .46], waist: [.70, .54], rump: [.65, .48], croup: 1.03, arch: .03, neck: [.24, 2, 0], nk: [.255, .200, .92, .98], head: [.50, 28], muzzle: .88, legs: .80, limb: [1.25, 1.18], coat: ['#e2a896', '#ecbcac'], hoof: { cloven: true, color: '#8a6a5a', size: .9 }, ear: LEAF(.200, .40, [.62, .62, .48], { in: '#d98f80', bend: 34 }), snout: '#dd9484', eye: { iris: '#6a4a34' }, tail: [.34, .1, 30, 400], tailFur: [.022, .017, .014, .012, .010, .008, .004], hair: [] },
    'Spotted pig': { h: .78, skull: 'pig', body: 1.06, chest: [.68, .48], waist: [.72, .56], rump: [.66, .50], croup: 1.03, arch: .04, neck: [.24, 0, 0], nk: [.260, .205, .92, .98], head: [.50, 30], muzzle: .88, legs: .80, limb: [1.25, 1.18], coat: ['#ecc2b0', null], marks: [['patches', '#2a2322', 4.2, .30, .02, 5]], hoof: { cloven: true, color: '#6a5248', size: .9 }, ear: LEAF(.250, .42, [.62, .30, .72], { in: '#d98f80', bend: 46 }), snout: '#dd9484', tail: [.34, .1, 30, 400], tailFur: [.022, .017, .014, .012, .010, .008, .004], hair: [] },
    'Wild boar': { h: .86, skull: 'pig', body: .86, chest: [.68, .38], waist: [.58, .38], rump: [.52, .36], croup: .88, neck: [.24, -4, 0], nk: [.265, .205, .74, .86], head: [.56, 30], limb: [.86, .78], pelt: 'long', coat: ['#4a3c31', '#5c4c3e'], marks: [['legs', '#241c18', .55, .10], ['muzzle', '#6a5a4c', .62, .08]], hoof: { cloven: true, size: .85 }, ear: LEAF(.150, .40, [.52, .82, .10]), snout: '#4a3a34', horns: { kind: 'boar', name: 'Tusk', l: .085, r: .14, at: [.76, -.10, .10], jaw: true, color: ['#e9dfc8', '#f3ecdc'] }, tail: [.32, .1, -62, -84], tailFur: [.016, .010, .008, .007, .009, .018, .005], hair: [FLUFF(.055, { dens: 3600, max: 4200 }), CREST(.10, '#2a211c', { t: [.30, 2.1], z: ['body'], lift: .55, dir: undefined, dens: 9000, max: 620 }), { z: ['head', 'jaw'], t: [.05, .5], len: .045, w: .016, lift: .25, dens: 7000, max: 300 }] },
    'Warthog': { h: .70, skull: 'pig', muzzle: 1.12, body: .92, chest: [.60, .38], waist: [.56, .40], rump: [.50, .36], croup: .96, neck: [.26, 2, 0], nk: [.220, .180, .80, .92], head: [.60, 34], limb: [.80, .72], pelt: 'hide', coat: ['#7b6857', '#8a7664'], hoof: { cloven: true, size: .85 }, ear: LEAF(.140, .42, [.74, .66, .05]), snout: '#6a574a', relief: ['wrinkle', .0035, .8], horns: [{ kind: 'boar', name: 'Tusk', l: .27, r: .075, at: [.78, -.05, .11], color: ['#e2d6bc', '#f3ecdc'] }, { kind: 'boar', name: 'Lower tusk', l: .12, r: .10, at: [.74, -.11, .11], jaw: true, color: ['#e2d6bc', '#f3ecdc'] }], tail: [.52, .1, -40, 10], tailFur: [.016, .010, .008, .007, .008, .016, .005], hair: [CREST(.21, '#4a3322', { t: [.55, 2.1], lift: .30, droop: .5, dir: 'side', max: 620 }), { z: 'tail', t: [.80, 1], len: .08, w: .012, lift: .2, dens: 40000, max: 50, col: '#3a2a1e' }] },
    'Malayan tapir': { h: 1.0, skull: 'moose', muzzle: .72, body: .92, chest: [.62, .42], waist: [.62, .46], rump: [.60, .46], croup: 1.05, arch: .03, neck: [.32, 14, .03], nk: [.225, .160, .74, .88], head: [.44, 36], limb: [1.0, 1.0], trunk: [.12, -46, -78], trunkFat: .46, coat: ['#211f20', null], marks: [['band', '#e9e4da', -.6, .66, .03], ['legs', '#211f20', 9]], hoof: { cloven: true, size: .9 }, ear: { kind: 'round', l: .115, w: .42, dir: [.46, .88, -.05], open: [.5, 0, .86], in: '#3a3434', tip: '#e9e4da' }, tail: [.08, .1, -60, -80] },
  },
  dog: {
    'Grey wolf': { coat: ['#7d756a', '#d9cfbd'], marks: [['saddle', '#3d3833', -.2, 1.5, .35, .25], ['legs', '#cbbda6', .40, .08], ['chin', '#e8e0d0', .42], ['tail', '#2a2623', .84], ['ears', '#6b5c4a'], ['grizzle', '#2f2b28', .35, 46]], ear: { kind: 'dog', l: .105, w: .44, dir: [.34, .94, -.02], open: [.35, .05, .93], in: '#b9a68c' }, eye: { iris: '#c8922e' }, fangs: .075, hair: [FLUFF(.045), { z: 'body', t: [.92, 2.1], len: .085, w: .026, lift: .28, droop: .3, dens: 4200, max: 1300 }, BRUSH(.075)] },
    'Red fox': { h: .38, body: .92, chest: [.40, .24], waist: [.30, .20], rump: [.33, .23], neck: [.32, 34, 0], nk: [.125, .105, .84, .96], head: [.40, 12], coat: ['#c5622a', '#efe6da', -.05, -.6], marks: [['legs', '#1d1613', .30, .05], ['chin', '#f4efe6', .30], ['tail', '#f4efe6', .86, .03], ['ears', '#241a16'], ['throat', '#f4efe6', .95, 2.2, -.1]], ear: { kind: 'dog', l: .22, w: .42, dir: [.36, .93, -.02], open: [.35, .05, .93], in: '#e4d6c4' }, eye: { iris: '#b5822a', slit: [.16, .5] }, tail: [1.0, .1, -38, -30], tailFur: [.045, .085, .115, .125, .115, .085, .025], fangs: .07, hair: [FLUFF(.045), BRUSH(.11, { dens: 5200 }), { z: 'body', t: [.95, 2.1], len: .06, w: .02, lift: .3, dens: 4500, max: 900 }] },
    'Grey fox': { h: .36, body: .94, chest: [.42, .25], waist: [.34, .22], rump: [.36, .24], neck: [.32, 32, 0], nk: [.132, .112, .84, .96], head: [.40, 12], coat: ['#8d8a84', '#efe8dc', -.1, -.6], marks: [['legs', '#b9743e', .60, .10], ['throat', '#b9743e', .85, 2.1, .15], ['grizzle', '#45423f', .24, 50], ['throat', '#f4efe6', 1.0, 2.2, -.35], ['chin', '#f4efe6', .3], ['muzzle', '#2a2624', .88, .04], ['ears', '#9a6238'], ['dorsal', '#2f2c2a', .03, -.2, 1.0], ['tail', '#6f6b66'], ['tail', '#1c1917', .82, .04]], ear: { kind: 'dog', l: .19, w: .44, dir: [.36, .93, -.02], open: [.35, .05, .93], in: '#e4d6c4' }, eye: { iris: '#8a5a20', slit: [.24, .5] }, tail: [1.0, .1, -38, -30], tailFur: [.045, .080, .105, .112, .105, .080, .025], fangs: .07, hair: [FLUFF(.045), BRUSH(.10, { dens: 5200 }), { z: 'body', t: [.95, 2.1], len: .055, w: .02, lift: .3, dens: 4500, max: 900 }] },
    'Arctic fox': { h: .28, body: .94, chest: [.48, .34], waist: [.44, .34], rump: [.44, .34], neck: [.28, 30, 0], nk: [.170, .150, .92, 1.0], head: [.44, 10], muzzle: .78, coat: ['#f1f1ee', '#ffffff'], ear: { kind: 'round', l: .15, w: .44, dir: [.48, .88, 0], open: [.35, .05, .93], in: '#d9d4cc' }, eye: { iris: '#8a5a20', size: 1.15 }, tail: [1.05, .1, -36, -26], tailFur: [.06, .11, .14, .15, .14, .10, .04], hair: [FLUFF(.10, { dens: 1900 }), BRUSH(.15, { dens: 3600 }), { z: ['head', 'jaw'], t: [.05, .5], len: .05, w: .02, lift: .3, dens: 5000, max: 420 }] },
    'Fennec fox': { h: .20, body: .92, chest: [.42, .30], waist: [.38, .28], rump: [.40, .30], neck: [.28, 36, 0], nk: [.140, .125, .92, 1.0], head: [.48, 10], muzzle: .74, limb: [.86, .82], coat: ['#d9b27a', '#f6eedf'], marks: [['chin', '#f9f4ea', .3], ['tail', '#3a2a1e', .90, .03], ['legs', '#f1e4cd', .4, .1]], ear: { kind: 'dog', l: .56, w: .30, dir: [.50, .86, -.02], open: [.45, .05, .89], in: '#f0dcc8' }, eye: { iris: '#2a1a10', size: 1.45 }, tail: [1.05, .1, -40, -24], tailFur: [.05, .085, .11, .12, .11, .08, .03], hair: [FLUFF(.07), BRUSH(.11, { dens: 5000 })] },
    'Coyote': { h: .58, body: .86, chest: [.42, .23], waist: [.31, .20], rump: [.34, .23], limb: [.88, .84], muzzle: 1.06, coat: ['#8d7a62', '#ddd0b8'], marks: [['saddle', '#5a4d40', -.2, 1.5, .4, .25], ['legs', '#b58a5c', .55, .12], ['chin', '#eee4d2', .42], ['tail', '#26211e', .86], ['ears', '#a4794e'], ['grizzle', '#3a322b', .30, 50]], ear: { kind: 'dog', l: .150, w: .40, dir: [.34, .94, -.02], open: [.35, .05, .93], in: '#cdb99c' }, eye: { iris: '#c39a3a' }, hair: [FLUFF(.045), { z: 'body', t: [.92, 2.1], len: .07, w: .024, lift: .28, droop: .3, dens: 4200, max: 1100 }, BRUSH(.08)] },
    'Golden jackal': { h: .45, body: .84, chest: [.42, .23], waist: [.32, .20], rump: [.34, .22], limb: [.86, .80], coat: ['#b08a55', '#e6d6b4'], marks: [['saddle', '#7a6040', -.2, 1.4, .45, .25], ['tail', '#2a211b', .84], ['chin', '#efe4cc', .4]], ear: { kind: 'dog', l: .175, w: .38, dir: [.34, .94, -.02], open: [.35, .05, .93], in: '#d9c4a4' }, eye: { iris: '#b98a30' }, hair: [FLUFF(.035), BRUSH(.07)] },
    'Dingo': { h: .56, body: .86, chest: [.45, .25], waist: [.35, .22], rump: [.37, .25], limb: [.95, .90], coat: ['#c07f42', '#ecd8b8'], marks: [['legs', '#f1e6d2', .14, .04], ['tail', '#f1e6d2', .90, .03], ['chin', '#f1e6d2', .5]], ear: { kind: 'dog', l: .135, w: .42, dir: [.34, .94, -.02], open: [.35, .05, .93] }, eye: { iris: '#a8702a' }, tail: [.62, .1, -34, -20], tailFur: [.032, .040, .046, .046, .040, .028, .010], hair: [BRUSH(.05)] },
    'African wild dog': { h: .70, body: .82, chest: [.42, .22], waist: [.32, .19], rump: [.35, .22], neck: [.36, 38, 0], nk: [.125, .100, .82, .94], head: [.36, 12], muzzle: .9, limb: [.84, .78], mesh: .75, pelt: 'short', coat: ['#b98443', null], marks: [['patches', '#1c1816', 4.6, .54, .02, 3], ['patches', '#f1e9da', 4.0, .30, .02, 12], ['head', '#b98443', -.1], ['muzzle', '#1c1816', .58, .06], ['blaze', '#1c1816', .02, .05, .6], ['tail', '#f4eee2', .55, .05]], ear: { kind: 'round', l: .165, w: .46, dir: [.52, .85, -.02], open: [.35, .05, .93], in: '#3a2c24' }, eye: { iris: '#8a5a20' }, tail: [.55, .1, -46, -50], tailFur: [.022, .024, .032, .044, .048, .036, .010], hair: [{ z: 'tail', t: [.35, 1], len: .08, w: .02, lift: .3, dens: 9000, max: 420 }] },
    'Maned wolf': { h: .88, body: .66, chest: [.35, .20], waist: [.28, .17], rump: [.30, .20], neck: [.34, 48, 0], nk: [.110, .082, .82, .94], head: [.31, 14], muzzle: 1.05, limb: [.68, .60], coat: ['#c0622a', '#d98a4c'], marks: [['legs', '#1a1514', .72, .06], ['throat', '#f1e6d4', 1.7, 2.1, -.2], ['chin', '#f1e6d4', .55], ['muzzle', '#2a1c16', .86, .06], ['tail', '#f1e6d4', .55, .1]], ear: { kind: 'dog', l: .185, w: .40, dir: [.42, .90, -.02], open: [.40, .05, .91], in: '#f1e2cf' }, eye: { iris: '#a8702a' }, tail: [.42, .1, -54, -66], tailFur: [.024, .034, .044, .048, .044, .030, .010], hair: [CREST(.085, '#1a1514', { lift: .5, max: 420 }), BRUSH(.06), FLUFF(.03)] },
    'Spotted hyena': { h: .86, body: .78, croup: .84, chest: [.50, .30], waist: [.43, .28], rump: [.37, .26], neck: [.42, 34, 0], nk: [.185, .135, .80, .94], head: [.40, 12], muzzle: .88, limb: [1.05, .95], mesh: .8, coat: ['#a98f69', '#b9a37e'], marks: [['spots', '#3a2a20', 11, .27, .06, .25], ['muzzle', '#2a2220', .62, .08], ['legs', '#4a3a30', .20, .06], ['neck', '#a98f69', 1.3, 2.05]], ear: { kind: 'round', l: .110, w: .50, dir: [.52, .85, -.02], open: [.35, .05, .93], in: '#6a5648' }, fangs: .08, tail: [.38, .1, -62, -78], tailFur: [.022, .018, .018, .026, .034, .030, .010], marksHair: 1, hair: [CREST(.065, null, { t: [.4, 2.1], lift: .5, dir: 'back', max: 520 }), { z: 'tail', t: [.5, 1], len: .08, w: .02, lift: .25, dens: 9000, max: 180, col: '#1f1815' }, FLUFF(.025)] },
    'Striped hyena': { h: .72, body: .80, croup: .86, chest: [.48, .28], waist: [.41, .26], rump: [.36, .25], neck: [.42, 36, 0], nk: [.175, .125, .80, .94], head: [.38, 12], muzzle: .92, limb: [.98, .88], mesh: .75, coat: ['#a39378', '#b8aa90'], marks: [['stripes', '#2f261f', 6.2, .15, .12, .30, .92], ['legstripes', '#2f261f', 10, .24], ['throat', '#1f1814', 1.15, 2.2, -.05], ['muzzle', '#2a211d', .60, .10]], ear: { kind: 'dog', l: .155, w: .42, dir: [.42, .90, -.02], open: [.35, .05, .93], in: '#8a7a66' }, fangs: .075, tail: [.46, .1, -60, -76], tailFur: [.03, .045, .06, .066, .06, .045, .014], hair: [CREST(.15, null, { t: [.05, 2.12], lift: .55, dir: 'back', max: 900, tip: '#2a211b' }), BRUSH(.13, { dens: 5200, max: 800, tip: '#2a211b' }), FLUFF(.035)] },
    'Labrador': { h: .57, body: .84, chest: [.50, .30], waist: [.43, .28], rump: [.41, .29], croup: .98, neck: [.32, 42, 0], nk: [.155, .120, .88, .98], head: [.45, 14], muzzle: .88, limb: [1.1, 1.08], pelt: 'short', coat: ['#cfa565', '#e3c48c'], ear: { kind: 'flop', l: .165, w: .36, dir: [.62, -.78, .14], open: [-.85, .1, .35], in: '#cf9d84' }, tail: [.62, .1, -34, -16], tailFur: [.034, .038, .036, .032, .027, .020, .008] },
    'German shepherd': { h: .62, body: .90, croup: .92, chest: [.47, .27], waist: [.37, .24], rump: [.37, .26], neck: [.34, 40, 0], head: [.40, 12], coat: ['#b07d44', '#d0a870'], marks: [['saddle', '#1e1917', -.3, 1.25, -.05, .2], ['muzzle', '#1e1917', .56, .08], ['tail', '#2a211c', .0, .3], ['ears', '#2a211c'], ['chin', '#8a6236', .5]], ear: { kind: 'dog', l: .150, w: .40, dir: [.26, .96, -.02], open: [.30, .05, .95] }, eye: { iris: '#6a3f1a' }, tail: [.66, .1, -62, -44], hair: [FLUFF(.032), { z: 'body', t: [.95, 2.1], len: .055, w: .02, lift: .26, dens: 4200, max: 900 }, BRUSH(.06)] },
    'Siberian husky': { h: .57, body: .82, chest: [.47, .29], waist: [.39, .26], rump: [.39, .27], neck: [.32, 42, 0], nk: [.155, .125, .90, 1.0], head: [.38, 12], muzzle: .92, coat: ['#4a4d53', '#f4f2ec', .25, -.15], marks: [['legs', '#f4f2ec', .72, .06], ['face', '#f4f2ec', .40, .05, .30], ['blaze', '#4a4d53', .035, .1, .62], ['throat', '#f4f2ec', .9, 2.2, .1], ['tail', '#f4f2ec', .8, .1]], ear: { kind: 'dog', l: .115, w: .44, dir: [.24, .97, -.02], open: [.30, .05, .95], in: '#e6d9cc' }, eye: { iris: '#6fb4e0', slit: [.30, .30] }, tail: [.62, .1, 55, 175], tailFur: [.040, .055, .062, .064, .058, .040, .014], hair: [FLUFF(.045), { z: 'body', t: [.95, 2.1], len: .07, w: .024, lift: .3, dens: 4200, max: 1000 }, BRUSH(.08)] },
    'Border collie': { h: .53, body: .88, chest: [.47, .28], waist: [.39, .26], rump: [.39, .27], neck: [.32, 38, 0], nk: [.150, .118, .88, .98], head: [.39, 12], coat: ['#1c1a1b', null], marks: [['legs', '#f3f0e8', .42, .04], ['neck', '#f3f0e8', 1.12, 1.75, .06], ['throat', '#f3f0e8', .8, 2.2, .0], ['blaze', '#f3f0e8', .04, .05, 1], ['muzzle', '#f3f0e8', .78, .05], ['tail', '#f3f0e8', .82, .05]], ear: { kind: 'dog', l: .140, w: .42, dir: [.52, .85, -.02], open: [.35, .05, .93], bend: 78 }, eye: { iris: '#6a3f1a' }, tail: [.66, .1, -58, -26], hair: [FLUFF(.065), { z: 'body', t: [.9, 2.1], len: .095, w: .026, lift: .26, droop: .5, dens: 4200, max: 1200 }, { z: ['upperarm', 'foreleg', 'thigh'], t: [-2, 0], up: [-1, .3], len: .06, w: .02, lift: .1, droop: .8, dens: 4000, max: 400 }, BRUSH(.10)] },
    'Greyhound': { h: .72, body: .80, chest: [.50, .22], waist: [.27, .17], rump: [.35, .22], arch: .055, neck: [.40, 52, .03], nk: [.105, .078, .80, .95], head: [.35, 16], muzzle: 1.14, limb: [.90, .78], muscle: 1.15, pelt: 'short', coat: ['#8d8b8c', '#aaa7a6'], marks: [['throat', '#efece6', .8, 1.4, -.2], ['legs', '#efece6', .06, .02]], ear: { kind: 'dog', l: .095, w: .34, dir: [.62, .30, -.72], open: [.7, .4, .5], bend: 40 }, tail: [.66, .1, -66, -30], tailFur: [.018, .014, .011, .009, .007, .006, .003], hair: [] },
    'Dachshund': { h: .24, body: 1.62, chest: [.66, .48], waist: [.56, .45], rump: [.58, .46], croup: 1.0, neck: [.46, 44, 0], nk: [.215, .175, .90, 1.0], head: [.80, 12], limb: [1.35, 1.35], feet: 1.1, legs: .82, pelt: 'short', coat: ['#7a3f20', '#8f5430'], ear: { kind: 'flop', l: .36, w: .34, dir: [.52, -.84, .10], open: [-.85, .1, .35], in: '#a8705a' }, tail: [1.0, .1, -14, 6], tailFur: [.055, .045, .037, .030, .023, .016, .006], hair: [] },
    'Pembroke corgi': { h: .29, body: 1.20, chest: [.64, .46], waist: [.58, .46], rump: [.58, .47], croup: 1.02, neck: [.40, 46, 0], nk: [.220, .185, .92, 1.0], head: [.70, 10], muzzle: .76, limb: [1.3, 1.25], legs: .74, coat: ['#c47d3c', '#f6f1e7', -.1, -.5], marks: [['legs', '#f6f1e7', .75, .06], ['throat', '#f6f1e7', .8, 2.2, .1], ['blaze', '#f6f1e7', .04, .1, 1], ['muzzle', '#f6f1e7', .70, .05]], ear: { kind: 'dog', l: .30, w: .40, dir: [.36, .93, -.02], open: [.35, .05, .93], in: '#e9cdb6' }, tail: [.10, .1, 10, 30], tailFur: [.08, .10, .10, .09, .07, .05, .02], hair: [FLUFF(.07), { z: 'body', t: [.95, 2.1], len: .10, w: .03, lift: .28, dens: 2600, max: 700 }, BRUSH(.08, { dens: 3000 })] },
    'Bulldog': { h: .38, body: .84, chest: [.66, .62], waist: [.50, .47], rump: [.48, .45], croup: 1.0, neck: [.24, 34, 0], nk: [.255, .180, 1.0, 1.06], head: [.60, 2], muzzle: .52, limb: [1.45, 1.35], legs: .86, stance: 1.35, pelt: 'short', coat: ['#f1e9dc', null], marks: [['patches', '#b9783e', 2.2, .50, .02, 6], ['eyes', '#b9783e', .16, .03], ['muzzle', '#f1e9dc', .70, .05]], ear: { kind: 'flop', l: .15, w: .42, dir: [.86, -.10, .30], open: [-.3, -.9, .3], in: '#cf9d84' }, eye: { size: 1.1 }, tail: [.09, .1, -20, -30], tailFur: [.05, .05, .045, .04, .03, .02, .008], hair: [] },
    'Dalmatian': { h: .58, body: .82, chest: [.48, .26], waist: [.37, .23], rump: [.38, .26], neck: [.35, 46, .02], nk: [.130, .100, .84, .96], head: [.38, 14], limb: [.98, .92], mesh: .78, pelt: 'short', coat: ['#f5f2ec', null], marks: [['spots', '#1b1919', 9.5, .26, .06, .12], ['ears', '#1b1919']], ear: { kind: 'flop', l: .155, w: .34, dir: [.62, -.78, .12], open: [-.85, .1, .35], in: '#3a3434', tip: '#1b1919' }, earAll: 1, tail: [.62, .1, -44, -12], tailFur: [.026, .022, .018, .015, .012, .009, .004], hair: [] },
    'Beagle': { h: .38, body: .88, chest: [.52, .32], waist: [.45, .30], rump: [.44, .31], neck: [.34, 42, 0], nk: [.150, .120, .88, .98], head: [.50, 12], muzzle: .92, limb: [1.12, 1.08], pelt: 'short', coat: ['#f5f1e8', null], marks: [['saddle', '#231d1b', -.05, .92, -.15, .15], ['neck', '#a4622f', 1.0, 2.1, .06], ['head', '#a4622f', -.1], ['blaze', '#f5f1e8', .04, .2, 1], ['muzzle', '#f5f1e8', .66, .05], ['throat', '#f5f1e8', .8, 1.7, -.1], ['haunchless', '#a4622f']].filter((m) => m[0] !== 'haunchless'), ear: { kind: 'flop', l: .25, w: .36, dir: [.50, -.85, .12], open: [-.85, .1, .35], in: '#c98f74' }, tail: [.62, .1, 30, 68], tailFur: [.032, .034, .032, .028, .024, .018, .008], hair: [] },
    'Poodle': { h: .52, body: .80, chest: [.50, .32], waist: [.44, .30], rump: [.44, .32], neck: [.36, 56, .02], nk: [.160, .120, .92, 1.0], head: [.40, 14], muzzle: 1.06, limb: [1.35, 1.35], relief: ['wool', .016, 24, 'toes|jaw|udder'], pelt: 'wool', coat: ['#f1ece2', '#f6f2ea'], ear: { kind: 'flop', l: .24, w: .42, dir: [.50, -.85, .06], open: [-.85, .1, .35], thick: .16 }, tail: [.36, .1, 60, 78], tailFur: [.016, .016, .018, .040, .066, .058, .020], hair: [{ z: 'head', t: [.05, .42], up: [.1, 1.1], len: .075, w: .03, lift: .8, droop: .1, dens: 12000, max: 260, dir: 'out' }] },
    'Chihuahua': { h: .20, body: .86, chest: [.46, .34], waist: [.40, .30], rump: [.42, .32], neck: [.36, 52, 0], nk: [.135, .115, .92, 1.0], head: [.62, 8], muzzle: .66, limb: [.92, .86], pelt: 'short', coat: ['#c79660', '#f1e2c8'], marks: [['muzzle', '#f1e2c8', .74, .06]], ear: { kind: 'dog', l: .34, w: .42, dir: [.55, .83, -.02], open: [.45, .05, .89], in: '#e6b9a4' }, eye: { size: 1.5, iris: '#2a1a10' }, tail: [.72, .1, 24, 66], tailFur: [.030, .032, .030, .026, .022, .016, .006], hair: [] },
    'Xoloitzcuintli': { h: .50, body: .82, chest: [.46, .25], waist: [.34, .21], rump: [.37, .25], neck: [.38, 50, .02], nk: [.118, .090, .84, .96], head: [.40, 12], muzzle: 1.04, limb: [.92, .82], pelt: 'short', coat: ['#3d3a3b', '#4d4746'], ear: { kind: 'dog', l: .200, w: .40, dir: [.36, .93, -.02], open: [.38, .05, .92], in: '#6a5652' }, eye: { iris: '#8a5a24' }, tail: [.72, .1, -48, -8], tailFur: [.022, .017, .013, .011, .009, .007, .003], hair: [{ z: 'head', t: [.06, .24], up: [.4, 1.1], x: .035, len: .055, w: .012, lift: .8, droop: .1, dens: 60000, max: 90, dir: 'out', col: '#1a1716' }] },
  },
  cat: {
    'Lion': { h: 1.08, muscle: 1.15, pelt: 'short', coat: ['#bd9058', '#e6d3ae'], marks: [['chin', '#efe6d2', .60], ['ears', '#4a3524'], ['tail', '#2f1f16', .84, .02]], ear: { kind: 'round', l: .085, w: .55, dir: [.62, .78, -.05], open: [.35, 0, .94], in: '#e8d8bc' }, tailFur: [.030, .020, .016, .015, .015, .034, .010], fangs: .085, hair: [{ z: 'body', t: [.94, 2.2], len: .20, w: .034, lift: .30, droop: .55, dens: 4200, max: 1500, col: '#6b4020', vary: .28 }, { z: 'body', t: [1.62, 2.2], len: .19, w: .034, lift: .62, droop: .35, dens: 5200, max: 700, col: '#a4692f', vary: .25 }, { z: ['jaw', 'head'], t: [.10, .46], up: [-1.1, .2], len: .16, w: .03, lift: .35, droop: .9, dens: 9000, max: 420, col: '#8a5528' }, { z: 'tail', t: [.80, 1], len: .07, w: .02, lift: .3, dens: 30000, max: 120, col: '#2a1b13' }] },
    'Tiger': { h: .98, mesh: .7, muscle: 1.12, body: 1.02, pelt: 'short', coat: ['#d07a2c', '#f3ebdc', -.10, -.55], marks: [['inner', '#f1e6d2'], ['chin', '#f7f2e8', .55], ['eyes', '#f7f2e8', .075, .02, .0, .05], ['tiger', '#1a1310', 7.5, .33], ['ears', '#1a1310']], ear: { kind: 'round', l: .085, w: .55, dir: [.62, .78, -.05], open: [.35, 0, .94], in: '#efe4d2' }, tailFur: [.034, .030, .028, .027, .026, .024, .014], fangs: .09, eye: { iris: '#c7a03a' }, hair: [{ z: ['jaw', 'head'], t: [.12, .46], up: [-1.1, .1], len: .06, w: .02, lift: .3, droop: .4, dens: 9000, max: 260 }] },
    'Lioness': { h: 1.0, pelt: 'short', coat: ['#c2965c', '#ead9b8'], marks: [['chin', '#efe6d2', .60], ['ears', '#4a3524'], ['tail', '#2f1f16', .84, .02]], ear: { kind: 'round', l: .092, w: .55, dir: [.62, .78, -.05], open: [.35, 0, .94], in: '#e8d8bc' }, tailFur: [.030, .020, .016, .015, .015, .030, .010], fangs: .085, hair: [{ z: 'tail', t: [.80, 1], len: .06, w: .018, lift: .3, dens: 30000, max: 90, col: '#2a1b13' }] },
    'White tiger': { h: .98, mesh: .7, muscle: 1.12, body: 1.02, pelt: 'short', coat: ['#ece8df', '#f8f6f0', -.10, -.55], marks: [['tiger', '#2c2624', 7.5, .33], ['ears', '#2c2624']], ear: { kind: 'round', l: .085, w: .55, dir: [.62, .78, -.05], open: [.35, 0, .94], in: '#f1ece2' }, tailFur: [.034, .030, .028, .027, .026, .024, .014], nose: '#c98d84', fangs: .09, eye: { iris: '#8fc1de' }, hair: [{ z: ['jaw', 'head'], t: [.12, .46], up: [-1.1, .1], len: .06, w: .02, lift: .3, droop: .4, dens: 9000, max: 260 }] },
    'Leopard': { h: .68, mesh: .66, pelt: 'short', coat: ['#cf9a4e', '#f1e6d0'], marks: [['chin', '#f5efe2', .55], ['rosettes', '#1c1410', 9.5], ['ears', '#241a14']], ear: { kind: 'round', l: .095, w: .52, dir: [.55, .83, -.05], open: [.35, 0, .94], in: '#e8d8bc' }, tail: [1.15, .1, -58, -8], fangs: .085, eye: { iris: '#bfae4a' } },
    'Black panther': { h: .68, mesh: .75, pelt: 'short', coat: ['#1d1a1b', '#252122'], marks: [['rosettes', '#0f0d0e', 9.5]], ear: { kind: 'round', l: .095, w: .52, dir: [.55, .83, -.05], open: [.35, 0, .94], in: '#3a3334' }, tail: [1.15, .1, -58, -8], fangs: .085, whiskerColor: '#8a8486', eye: { iris: '#c2c04a' } },
    'Jaguar': { h: .70, mesh: .66, muscle: 1.15, body: .98, chest: [.47, .31], waist: [.41, .29], rump: [.43, .31], head: [.40, 10], nk: [.170, .142, .92, 1.0], limb: [1.25, 1.2], pelt: 'short', coat: ['#c98f3f', '#f1e6d0'], marks: [['chin', '#f5efe2', .55], ['rosettes', '#1c1410', 7.0, .43, .16], ['ears', '#241a14']], ear: { kind: 'round', l: .090, w: .52, dir: [.60, .80, -.05], open: [.35, 0, .94], in: '#e8d8bc' }, tail: [.78, .1, -60, -20], fangs: .095, eye: { iris: '#b99a3a' } },
    'Cheetah': { h: .80, mesh: .66, body: .94, chest: [.42, .22], waist: [.28, .18], rump: [.34, .22], arch: .02, neck: [.32, 34, 0], nk: [.118, .090, .84, .96], head: [.27, 10], muzzle: .78, limb: [.86, .82], pelt: 'short', coat: ['#d6a55c', '#f6eedd'], marks: [['spots', '#1f1713', 17, .30, .06, .12], ['chin', '#f6eedd', .5], ['tear', '#1f1713'], ['rings', '#1f1713', 6, .45, .55]], ear: { kind: 'round', l: .075, w: .55, dir: [.66, .74, -.05], open: [.35, 0, .94], in: '#efe2cc' }, claw: { l: .9 }, tail: [.92, .1, -56, -14], tailFur: [.026, .024, .023, .023, .024, .026, .016], fangs: .07, eye: { iris: '#b8802a' } },
    'Snow leopard': { h: .60, mesh: .68, body: 1.05, chest: [.46, .30], waist: [.42, .30], rump: [.45, .32], head: [.36, 10], muzzle: .76, limb: [1.15, 1.2], feet: 1.15, coat: ['#b9b4aa', '#f3f0e8'], marks: [['chin', '#f6f4ee', .5], ['rosettes', '#33302e', 7.6, .42, .15], ['ears', '#4a4643']], ear: { kind: 'round', l: .070, w: .58, dir: [.66, .74, -.05], open: [.35, 0, .94], in: '#e4dfd6' }, tail: [1.45, .1, -52, -6], tailFur: [.045, .056, .062, .064, .062, .056, .030], fangs: .08, eye: { iris: '#a9b49a' }, hair: [FLUFF(.045, { dens: 3000 }), BRUSH(.05, { dens: 6000 })] },
    'Cougar': { h: .70, body: 1.02, head: [.32, 10], muzzle: .80, pelt: 'short', coat: ['#b98a5c', '#efe2cc'], marks: [['muzzle', '#f3ebdc', .74, .05], ['tail', '#3a2a20', .88, .04], ['ears', '#4a382c']], ear: { kind: 'round', l: .090, w: .50, dir: [.52, .85, -.05], open: [.35, 0, .94], in: '#e8d8c4' }, tail: [1.05, .1, -58, -12], tailFur: [.034, .031, .030, .030, .031, .031, .018], fangs: .08, eye: { iris: '#a8b070' } },
    'Eurasian lynx': { h: .62, body: .88, croup: 1.05, chest: [.42, .28], waist: [.36, .26], rump: [.41, .29], head: [.33, 8], muzzle: .72, limb: [1.0, 1.05], feet: 1.35, mesh: .78, coat: ['#b08c64', '#f1e8d8'], marks: [['spots', '#4a3628', 15, .24, .07, .35], ['chin', '#f6f0e4', .45], ['tail', '#1f1815', .60, .05], ['eyes', '#f1e8d8', .085, .02]], ear: { kind: 'cat', l: .150, w: .42, dir: [.42, .90, -.02], open: [.32, .05, .94], tip: '#1f1815', tuft: [.42, 1, '#1f1815'], in: '#e8dcc8' }, tail: [.20, .1, -30, -40], tailFur: [.045, .052, .054, .052, .046, .036, .016], fangs: .075, eye: { iris: '#b99a4a' }, hair: [FLUFF(.040, { dens: 3000 }), { z: ['jaw', 'head'], t: [.10, .42], up: [-1.1, .1], len: .10, w: .022, lift: .32, droop: .7, dens: 9000, max: 320 }] },
    'Serval': { h: .58, body: .80, chest: [.38, .22], waist: [.30, .20], rump: [.35, .23], neck: [.36, 42, 0], nk: [.115, .092, .86, .98], head: [.29, 10], muzzle: .84, limb: [.86, .82], mesh: .7, coat: ['#d0a05a', '#f6eedd'], marks: [['spots', '#1f1713', 13, .32, .06, .1], ['chin', '#f6eedd', .5], ['ears', '#1f1713'], ['rings', '#1f1713', 6, .5]], ear: { kind: 'cat', l: .185, w: .42, dir: [.34, .94, -.02], open: [.32, .05, .94], in: '#efe2cc', bend: 2 }, tail: [.50, .1, -58, -50], fangs: .07, eye: { iris: '#c0a04a' } },
    'Caracal': { h: .48, body: .92, head: [.34, 10], muzzle: .78, chest: [.42, .27], waist: [.36, .26], rump: [.41, .29], coat: ['#b8733f', '#f0e2cd'], marks: [['chin', '#f6efe2', .5], ['eyes', '#f3e8d6', .070, .015], ['ears', '#1c1614'], ['tear', '#2a1c15']], ear: { kind: 'cat', l: .185, w: .36, dir: [.36, .93, -.02], open: [.32, .05, .94], tuft: [.40, 1, '#1c1614'], in: '#e8d6c2' }, tail: [.58, .1, -60, -50], tailFur: [.032, .029, .027, .025, .023, .020, .010], fangs: .075, eye: { iris: '#a9a04a' } },
    'House cat, tabby': { h: .25, body: 1.0, chest: [.44, .30], waist: [.43, .33], rump: [.45, .33], neck: [.26, 36, 0], nk: [.158, .132, .95, 1.02], head: [.41, 8], muzzle: .66, limb: [1.0, 1.0], mesh: .74, coat: ['#8f7d68', '#d6c8b0'], marks: [['tiger', '#33291f', 8.5, .34], ['chin', '#efe6d6', .6]], ear: { l: .165, w: .46, dir: [.38, .92, -.02], in: '#d9b4a4' }, nose: '#b3766a', tail: [1.12, .1, -48, 14], tailFur: [.036, .034, .033, .032, .031, .029, .016], fangs: .05, eye: { iris: '#8fae4a', slit: [.16, .52], size: 1.12 }, hair: [FLUFF(.030, { dens: 4200, max: 4200 })] },
    'House cat, ginger': { h: .25, body: 1.0, chest: [.44, .30], waist: [.43, .33], rump: [.45, .33], neck: [.26, 36, 0], nk: [.158, .132, .95, 1.02], head: [.41, 8], muzzle: .66, limb: [1.0, 1.0], mesh: .74, coat: ['#d98d45', '#f3e2c8'], marks: [['tiger', '#b0622a', 8, .40], ['chin', '#f8f1e6', .55], ['legs', '#f8f1e6', .14, .03], ['throat', '#f8f1e6', .8, 1.6, -.2]], ear: { l: .165, w: .46, dir: [.38, .92, -.02], in: '#e6bba8' }, nose: '#d38c80', tail: [1.12, .1, 30, 60], tailFur: [.036, .034, .033, .032, .031, .029, .016], fangs: .05, eye: { iris: '#c9a23a', slit: [.16, .52], size: 1.12 }, hair: [FLUFF(.030, { dens: 4200, max: 4200 })] },
    'Siamese cat': { h: .26, body: .98, chest: [.39, .25], waist: [.35, .25], rump: [.38, .27], neck: [.30, 40, 0], nk: [.125, .102, .92, 1.0], head: [.38, 10], muzzle: .78, limb: [.86, .86], pelt: 'soft', coat: ['#e6d9c4', '#f1e8da'], marks: [['legs', '#4a372c', .42, .14], ['muzzle', '#4a372c', .56, .10], ['ears', '#3a2a22'], ['tail', '#4a372c', -.1, .2]], ear: { l: .195, w: .48, dir: [.46, .89, -.02], in: '#a47c6c' }, nose: '#3a2a22', tail: [1.2, .1, -50, 10], tailFur: [.026, .023, .021, .020, .018, .015, .007], fangs: .05, eye: { iris: '#5aa6dc', slit: [.18, .50], size: 1.12 }, hair: [] },
    'Persian cat': { h: .24, body: .92, chest: [.50, .38], waist: [.50, .40], rump: [.52, .40], neck: [.20, 30, 0], nk: [.200, .175, 1.0, 1.04], head: [.44, 4], muzzle: .42, limb: [1.2, 1.15], legs: .84, pelt: 'long', coat: ['#ddd9d2', '#f1eee8'], ear: { l: .115, w: .50, dir: [.56, .82, -.02], in: '#e2c0b4' }, nose: '#c98d84', tail: [.92, .1, -36, -4], tailFur: [.06, .085, .095, .10, .095, .075, .03], eye: { iris: '#d0892a', slit: [.22, .46], size: 1.3 }, hair: [FLUFF(.115, { dens: 2000, max: 4200, droop: .4 }), BRUSH(.12, { dens: 4200 }), { z: ['jaw', 'head'], t: [.10, .45], len: .07, w: .024, lift: .35, droop: .4, dens: 6000, max: 420 }] },
    'Meerkat': { h: .15, skull: 'dog', muzzle: .72, body: 1.25, chest: [.46, .32], waist: [.48, .36], rump: [.50, .36], croup: 1.04, neck: [.36, 28, 0], nk: [.175, .160, .95, 1.0], head: [.56, 8], legs: .86, whiskers: 0, rear: 78, coat: ['#b59a72', '#e8dcc2'], marks: [['eyes', '#2a201a', .072, .015], ['muzzle', '#6a5644', .86, .06], ['tail', '#2a201a', .82, .04], ['stripes', '#8a6e4e', 9, .22, .03, .55, 1.0]], ear: { kind: 'round', l: .085, w: .50, dir: [.95, .25, -.1], open: [.6, 0, .8], in: '#3a2c22' }, claw: { l: 1.8 }, tail: [1.45, .1, -34, -22], tailFur: [.055, .042, .034, .028, .024, .019, .008], hair: [FLUFF(.055, { dens: 2600 })] },
    'Common genet': { h: .19, skull: 'dog', muzzle: .80, body: 1.55, chest: [.48, .30], waist: [.44, .32], rump: [.48, .32], neck: [.44, 22, 0], nk: [.165, .140, .92, 1.0], head: [.56, 10], legs: .80, mesh: .7, coat: ['#b3a184', '#e2d6bf'], marks: [['spots', '#2a211c', 9.5, .34, .06, .08], ['dorsal', '#2a211c', .035], ['rings', '#2a211c', 8, .55], ['muzzle', '#2a211c', .70, .05], ['chin', '#efe6d4', .75]], ear: { kind: 'round', l: .20, w: .44, dir: [.50, .86, -.02], open: [.4, 0, .9], in: '#d2a994' }, eye: { iris: '#a8702a', slit: [.18, .5], size: 1.2 }, tail: [2.15, .1, -30, -14], tailFur: [.065, .080, .085, .082, .074, .058, .025], hair: [FLUFF(.045), BRUSH(.06, { dens: 6000 })] },
  },
  bear: {
    'Brown bear': { ear: { in: '#4a3122' }, humps: [[.96, .05, .13, .11]], coat: ['#6a472c', '#54371f'], marks: [['muzzle', '#a37c55', .62, .10], ['legs', '#3a2517', .42, .14]], hair: [FLUFF(.075, { dens: 3000, max: 5200 }), { z: 'body', t: [.9, 2.1], len: .10, w: .034, lift: .32, dens: 3600, max: 1200 }], claw: { l: 2.6, w: .32, color: '#8a7a64' }, fangs: .06 },
    'Giant panda': { h: .80, chest: [.62, .52], waist: [.62, .56], rump: [.60, .54], head: [.50, 6], muzzle: .66, nk: [.24, .185, .92, 1.0], ear: { in: '#1c1a1a' }, coat: ['#f1eee6', null], marks: [['band', '#1c1a1a', .74, 1.10, .03], ['legs', '#1c1a1a', .52, .03], ['ears', '#1c1a1a'], ['eyes', '#1c1a1a', .080, .012, -.02, -.015, 1.1]], hair: [FLUFF(.045, { dens: 3400 })], tail: [.12, .1, -60, -80] },
    'Raccoon': { h: .28, body: .92, foot: 'flat', legs: .84, muzzle: .86, whiskers: .3, chest: [.50, .36], waist: [.54, .44], rump: [.56, .44], croup: 1.05, arch: .05, head: [.46, 14], nk: [.19, .165, .9, 1.0], coat: ['#7c766d', '#a69f93'], marks: [['muzzle', '#e9e4da', .62, .05], ['eyes', '#e9e4da', .165, .02, -.02, .02], ['eyes', '#1d1b1a', .092, .015, -.02, -.02, 1.6], ['tail', '#8a837a'], ['rings', '#262322', 5.5, .5], ['legs', '#3a3633', .16, .05]], ear: { kind: 'round', l: .14, w: .46, dir: [.45, .88, 0], open: [.3, 0, .95], in: '#d6cfc4', tip: '#efeae0' }, tail: [.85, .1, -45, -25], tailFur: [.05, .08, .095, .10, .095, .08, .035], hair: [FLUFF(.07, { dens: 2400 }), BRUSH(.07, { dens: 5000 })] },
    'Polar bear': { h: 1.35, body: .92, chest: [.56, .42], waist: [.56, .46], rump: [.58, .47], croup: 1.03, neck: [.42, 10, 0], nk: [.200, .145, .84, .94], head: [.35, 8], muzzle: 1.02, limb: [1.05, 1.08], feet: 1.15, coat: ['#efe8d6', '#f6f1e4'], ear: { l: .065, in: '#8a8076' }, claw: { l: 1.4, w: .30, color: '#2a2522' }, fangs: .06, hair: [FLUFF(.050, { dens: 3200, max: 4800 })] },
    'American black bear': { h: .86, coat: ['#1f1b1a', '#282322'], marks: [['muzzle', '#a37a52', .60, .06]], ear: { l: .115, in: '#4a3c34' }, fangs: .06, hair: [FLUFF(.060, { dens: 3000, max: 4600 })] },
    'Sun bear': { h: .64, body: .80, neck: [.30, 14, 0], nk: [.200, .150, .90, 1.0], head: [.42, 8], muzzle: .72, limb: [1.0, 1.02], coat: ['#1c1817', '#221d1c'], marks: [['face', '#c09468', .50, .05, .30], ['throat', '#d99a45', .92, 1.35, -.30]], ear: { l: .065, in: '#3a2c24' }, claw: { l: 3.0, w: .30, color: '#c2b49a' }, fangs: .07, hair: [FLUFF(.025, { dens: 4200, max: 3600 })] },
    'Sloth bear': { h: .76, neck: [.30, 6, 0], head: [.44, 10], muzzle: 1.08, pelt: 'long', coat: ['#1e1918', '#221d1b'], marks: [['muzzle', '#b0a08c', .54, .06], ['throat', '#e6dcc6', 1.0, 1.35, -.30]], ear: { l: .125, in: '#3a302a', tuft: [.5, 7] }, claw: { l: 3.4, w: .30, color: '#cfc2a8' }, hair: [FLUFF(.16, { w: .036, droop: .8, lift: .2, dens: 1700, max: 3200 }), { z: 'body', t: [.8, 2.1], len: .20, w: .036, lift: .3, droop: .7, dens: 2600, max: 900 }] },
    'Red panda': { h: .27, body: 1.10, chest: [.50, .36], waist: [.52, .42], rump: [.54, .42], croup: 1.04, arch: .03, legs: .84, neck: [.24, 24, 0], nk: [.200, .170, .96, 1.02], head: [.50, 6], muzzle: .56, whiskers: .3, coat: ['#a8451f', '#1d1614', .05, -.45], marks: [['legs', '#1d1614', .80, .08], ['head', '#b0502a', -.1], ['eyes', '#f3ebdf', .10, .02, -.03, .10], ['muzzle', '#f6f0e6', .66, .04], ['cheekline', '#f3ebdf', -.06, .055, .28, .62], ['rings', '#d98d55', 6, .45]], ear: { kind: 'cat', l: .20, w: .50, dir: [.60, .80, -.02], open: [.35, 0, .94], in: '#f3ebdf', tuft: [.25, 7, '#f3ebdf'] }, claw: { l: 1.5 }, tail: [1.45, .1, -40, -18], tailFur: [.07, .10, .115, .12, .115, .10, .045], hair: [FLUFF(.085, { dens: 2200 }), BRUSH(.085, { dens: 4600 })] },
    'Ring-tailed coati': { h: .30, skull: 'dog', body: 1.0, chest: [.46, .30], waist: [.46, .34], rump: [.50, .34], croup: 1.06, neck: [.30, 22, 0], nk: [.160, .130, .90, 1.0], head: [.56, 16], muzzle: 1.12, coat: ['#8a5c3a', '#c79a6a'], marks: [['muzzle', '#e6d8c2', .82, .05], ['eyes', '#efe4d2', .070, .02, .0, .04], ['rings', '#3a281c', 7, .5], ['legs', '#3a281c', .35, .1]], ear: { kind: 'round', l: .10, w: .48, dir: [.75, .62, -.05], open: [.4, 0, .9], in: '#efe4d2' }, claw: { l: 2.0 }, tail: [1.5, .1, 48, 82], tailFur: [.045, .05, .05, .046, .04, .03, .012], hair: [FLUFF(.045)] },
    'White-nosed coati': { h: .30, skull: 'dog', body: 1.0, chest: [.46, .30], waist: [.46, .34], rump: [.50, .34], croup: 1.06, neck: [.30, 22, 0], nk: [.160, .130, .90, 1.0], head: [.56, 16], muzzle: 1.12, coat: ['#5c4030', '#9a7450'], marks: [['fore', '#8a6a4c', .78, .15], ['muzzle', '#f1ebe0', .76, .06], ['eyes', '#f1ebe0', .070, .02, .0, .045], ['eyes', '#f1ebe0', .050, .02, .0, -.075], ['eyes', '#3a281c', .045, .015], ['rings', '#3a281c', 8, .4], ['legs', '#2a1d15', .35, .1]], ear: { kind: 'round', l: .10, w: .48, dir: [.75, .62, -.05], open: [.4, 0, .9], in: '#f1ebe0' }, claw: { l: 2.0 }, tail: [1.5, .1, 48, 82], tailFur: [.045, .05, .05, .046, .04, .03, .012], hair: [FLUFF(.045)] },
    'European badger': { h: .29, body: 1.18, chest: [.60, .48], waist: [.66, .58], rump: [.62, .52], croup: 1.0, arch: .03, legs: .74, neck: [.26, 8, 0], nk: [.230, .185, .94, 1.0], head: [.56, 12], muzzle: .92, whiskers: .28, coat: ['#8f8a82', '#1f1b1a', .0, -.35], marks: [['legs', '#1f1b1a', 1.2, .05], ['head', '#f3efe6', -.1], ['badger', '#1b1817'], ['ears', '#1f1b1a'], ['throat', '#1f1b1a', .8, 1.7, -.1], ['tail', '#d9d2c4']], ear: { kind: 'round', l: .085, w: .50, dir: [.60, .78, -.05], open: [.4, 0, .9], in: '#1f1b1a', tip: '#f3efe6' }, claw: { l: 2.6 }, tail: [.38, .1, -30, -34], tailFur: [.06, .075, .078, .07, .058, .04, .015], hair: [FLUFF(.090, { dens: 2100, droop: .3 }), BRUSH(.08, { dens: 3600, max: 420 })] },
    'Honey badger': { h: .27, body: 1.22, chest: [.58, .46], waist: [.58, .52], rump: [.56, .48], legs: .74, neck: [.32, 4, 0], nk: [.225, .185, .96, 1.0], head: [.54, 10], muzzle: .72, coat: ['#1c1918', null], marks: [['silver', '#cfc8bb']], ear: { kind: 'round', l: .035, w: .5, dir: [.9, .3, 0], open: [.4, 0, .9], in: '#1c1918' }, claw: { l: 3.2, w: .32, color: '#8a7c68' }, tail: [.55, .1, 10, 30], tailFur: [.05, .055, .055, .05, .042, .03, .012], fangs: .06, hair: [FLUFF(.050, { dens: 2800 }), BRUSH(.06, { dens: 4200, max: 320 })] },
    'Wolverine': { h: .42, body: .98, chest: [.56, .40], waist: [.58, .46], rump: [.58, .44], croup: 1.06, arch: .05, legs: .86, neck: [.28, 8, 0], nk: [.210, .175, .92, 1.0], head: [.44, 10], muzzle: .84, limb: [1.0, 1.05], feet: 1.2, coat: ['#33241c', '#261b16'], marks: [['flankband', '#a57e52'], ['face', '#4a382c', .36, .1, .3], ['legs', '#1c1513', .5, .1]], ear: { kind: 'round', l: .075, w: .52, dir: [.55, .83, 0], open: [.35, 0, .94], in: '#6a5442' }, claw: { l: 2.4, color: '#c9bda4' }, tail: [.52, .1, -42, -58], tailFur: [.05, .075, .085, .085, .075, .055, .02], fangs: .07, hair: [FLUFF(.095, { dens: 2100, droop: .4 }), BRUSH(.13, { dens: 3200, max: 520, droop: .4 })] },
    'Striped skunk': { h: .19, body: 1.25, chest: [.54, .42], waist: [.62, .54], rump: [.66, .54], croup: 1.10, arch: .06, legs: .74, neck: [.26, 10, 0], nk: [.200, .165, .94, 1.0], head: [.52, 14], muzzle: .84, coat: ['#1a1717', null], marks: [['lines', '#f4f1ea', .20, [.62], -.3, 1.75], ['blaze', '#f4f1ea', .030, .0, .8], ['neck', '#f4f1ea', 1.75, 2.15, .06]], ear: { kind: 'round', l: .065, w: .50, dir: [.75, .62, -.05], open: [.4, 0, .9], in: '#2a2424' }, claw: { l: 2.2 }, tail: [1.35, .1, 42, 74], tailFur: [.06, .10, .125, .135, .125, .095, .04], hair: [FLUFF(.080, { dens: 2300 }), BRUSH(.20, { dens: 3200, droop: .5 })] },
    'River otter': { h: .25, body: 1.75, chest: [.60, .50], waist: [.60, .54], rump: [.60, .50], croup: 1.0, arch: .04, legs: .64, neck: [.46, 16, 0], nk: [.245, .215, .98, 1.04], head: [.58, 6], muzzle: .60, whiskers: .34, pelt: 'soft', coat: ['#5c4232', '#b09a80'], marks: [['chin', '#c9b69c', .2], ['throat', '#b8a48a', 1.0, 2.2, -.1]], ear: { kind: 'round', l: .055, w: .50, dir: [.85, .40, -.05], open: [.4, 0, .9], in: '#4a362a' }, feet: 1.15, claw: { l: .7 }, tail: [1.75, .1, -24, -14], tailFur: [.155, .125, .098, .075, .055, .036, .012], hair: [FLUFF(.028, { dens: 4200, max: 3800 })] },
    'Stoat': { h: .075, body: 2.30, chest: [.62, .52], waist: [.60, .54], rump: [.64, .54], croup: 1.06, arch: .12, legs: .86, neck: [.80, 28, 0], nk: [.245, .210, .96, 1.02], head: [.80, 10], muzzle: .62, whiskers: .3, pelt: 'soft', coat: ['#8f5c35', '#f6f1e6', -.05, -.25], marks: [['chin', '#f6f1e6', .1], ['throat', '#f6f1e6', .9, 2.2, .0], ['tail', '#1a1615', .66, .04]], ear: { kind: 'round', l: .15, w: .54, dir: [.75, .62, -.05], open: [.4, 0, .9], in: '#d9b49c' }, claw: { l: .8 }, tail: [1.45, .1, -30, -8], tailFur: [.075, .072, .070, .070, .078, .070, .025], hair: [FLUFF(.045, { dens: 3000 }), BRUSH(.09, { dens: 4200, max: 420 })] },
    'Ferret': { h: .095, body: 2.15, chest: [.64, .54], waist: [.62, .56], rump: [.66, .56], croup: 1.06, arch: .12, legs: .84, neck: [.72, 26, 0], nk: [.245, .210, .96, 1.02], head: [.78, 10], muzzle: .66, whiskers: .3, pelt: 'soft', coat: ['#c9b08a', '#8a6e52'], marks: [['legs', '#3a2a22', 1.0, .1], ['head', '#efe6d6', -.1], ['eyes', '#4a362a', .10, .03], ['tail', '#3a2a22', .1, .2], ['muzzle', '#efe6d6', .80, .04]], ear: { kind: 'round', l: .15, w: .54, dir: [.75, .62, -.05], open: [.4, 0, .9], in: '#efe0cc', tip: '#efe6d6' }, nose: '#c98d84', claw: { l: .9 }, tail: [1.25, .1, -30, -10], tailFur: [.075, .080, .082, .080, .072, .055, .02], hair: [FLUFF(.060, { dens: 2800 }), BRUSH(.08, { dens: 4200, max: 420 })] },
    'Pine marten': { h: .17, body: 1.55, chest: [.50, .36], waist: [.48, .38], rump: [.54, .40], croup: 1.10, arch: .08, neck: [.48, 26, 0], nk: [.180, .150, .94, 1.0], head: [.60, 10], muzzle: .76, whiskers: .3, pelt: 'soft', coat: ['#6a4227', '#7f5636'], marks: [['throat', '#e9c77e', .95, 2.1, -.05], ['chin', '#e9c77e', .15], ['legs', '#3a241a', .55, .12]], ear: { kind: 'round', l: .16, w: .54, dir: [.60, .78, -.05], open: [.4, 0, .9], in: '#e2cda8' }, feet: 1.15, claw: { l: 1.0 }, tail: [1.45, .1, -34, -18], tailFur: [.06, .085, .10, .105, .10, .08, .03], hair: [FLUFF(.055, { dens: 2800 }), BRUSH(.10, { dens: 4600 })] },
  },
  giant: {
    'African elephant': { h: 3.2, relief: ['wrinkle'], coat: ['#87817b', '#958e87'], marks: [['low', '#766a5e', .12, .10]] },
    'African forest elephant': { h: 2.35, arch: .07, relief: ['wrinkle'], coat: ['#79706a', '#867b73'], marks: [['low', '#6a5a4c', .12, .10], ['ears', '#857468']], ear: { l: .37, w: .88, in: '#98857a' }, horns: { kind: 'tusk', name: 'Tusk', l: .38, r: .048, at: [.72, -.22, .18], color: ['#d8c39c', '#ead6b4'], taper: 1.2, tilt: [24, 0, 0] } },
    'White rhino': { h: 1.75, skull: 'rhino', trunk: null, body: .92, chest: [.60, .42], waist: [.62, .50], rump: [.54, .44], croup: .98, arch: -.01, neck: [.30, -4, 0], nk: [.25, .18, .74, .84], head: [.56, 34], limb: [1.0, .92], relief: ['wrinkle', .0036], coat: ['#8e8a86', '#9a9590'], ear: { kind: 'long', l: .13, w: .34, dir: [.40, .90, -.10], open: [.5, 0, .86], in: '#8b7f78' }, horns: [{ kind: 'nose', l: .40, r: .150, at: [.84, .10, 0], color: ['#6b6259', '#4a433d'], name: 'Front horn' }, { kind: 'nose', l: .18, r: .28, at: [.62, .12, 0], color: ['#6b6259', '#4a433d'], name: 'Rear horn' }], nails: '#a89c8c', nailCount: 3, tail: [.34, .1, -75, -88] },
    'Asian elephant': { h: 2.70, arch: .085, croup: .90, head: [.33, 60], relief: ['wrinkle'], coat: ['#77706b', '#857d77'], marks: [['muzzle', '#8d7d76', .60, .25], ['ears', '#8f7f78']], ear: { l: .285, w: .74, spread: [58, 34], in: '#a08a81' }, horns: { kind: 'tusk', name: 'Tusk', l: .22, r: .075, at: [.72, -.22, .20], color: ['#e6dcc6', '#f3ecdc'], taper: 1.2 }, nails: '#c9b8a2' },
    'Elephant calf': { h: 1.0, body: .60, chest: [.54, .42], waist: [.58, .48], rump: [.52, .44], head: [.38, 60], trunk: [.52, -80, -62], limb: [1.08, 1.05], relief: ['wrinkle', .0040], coat: ['#85786f', '#8f827a'], horns: null, ear: { l: .42, w: .80 }, eye: { size: 1.25 }, hair: [{ z: ['head', 'body'], t: [-.2, 1.6], up: [.5, 1.1], len: .035, w: .004, lift: .7, droop: 0, dens: 900, max: 420, col: '#5a4438' }] },
    'Woolly mammoth': { h: 3.10, croup: .82, arch: .03, chest: [.55, .40], waist: [.56, .46], rump: [.48, .40], head: [.36, 62], humps: [[.90, .06, .17, .13]], pelt: 'long', coat: ['#5a3a24', '#432a1b'], ear: { l: .150, w: .72, spread: [50, 16], in: '#5a4436' }, horns: { kind: 'mammoth', name: 'Tusk', l: .56, r: .062, at: [.74, -.22, .20], color: ['#dccfb4', '#f1e8d4'], taper: 1.0 }, nails: '#9a8a76', hair: [SKIRT(.30, '#3f2819', { max: 2000, dens: 4200, w: .030 }), FLUFF(.10, { up: [.0, 1.1], dens: 1900, max: 2400 }), { z: ['foreleg', 'hindleg'], t: [-2, .2], len: .13, w: .028, lift: .1, droop: .9, dens: 3200, max: 900, col: '#3f2819' }, { z: 'head', t: [-.1, .5], len: .12, w: .026, lift: .35, droop: .5, dens: 5200, max: 620, col: '#4a2f1e' }, { z: 'trunk', t: [.0, .75], len: .05, w: .014, lift: .2, droop: .5, dens: 5200, max: 420 }, { z: 'body', t: [1.0, 2.2], up: [-1.1, .3], len: .24, w: .032, lift: .1, droop: 1.2, dens: 5000, max: 420, dir: 'down', col: '#3f2819' }] },
    'Black rhino': { h: 1.60, skull: 'rhino', muzzle: .84, trunk: null, body: .84, chest: [.58, .40], waist: [.58, .46], rump: [.52, .42], croup: .98, neck: [.34, 6, 0], nk: [.225, .160, .74, .86], head: [.46, 24], limb: [.95, .86], relief: ['wrinkle', .0036], coat: ['#6d635c', '#776c65'], ear: { kind: 'long', l: .125, w: .38, dir: [.44, .88, -.10], open: [.5, 0, .86], in: '#6a5c54' }, horns: [{ kind: 'nose', l: .31, r: .155, at: [.80, .10, 0], color: ['#5a524a', '#3a342f'], name: 'Front horn' }, { kind: 'nose', l: .20, r: .22, at: [.56, .12, 0], color: ['#5a524a', '#3a342f'], name: 'Rear horn' }], nails: '#9a8e7e', nailCount: 3, tail: [.34, .1, -75, -88] },
    'Indian rhino': { h: 1.75, skull: 'rhino', trunk: null, body: .92, chest: [.60, .44], waist: [.62, .52], rump: [.56, .47], croup: 1.0, neck: [.26, 2, 0], nk: [.245, .185, .82, .92], head: [.48, 26], limb: [1.05, .96], relief: ['folds'], coat: ['#7f766f', '#8d8079'], ear: { kind: 'long', l: .125, w: .36, dir: [.42, .89, -.10], open: [.5, 0, .86], in: '#8b7770' }, horns: [{ kind: 'nose', l: .19, r: .26, at: [.80, .10, 0], color: ['#4a423b', '#2e2925'], name: 'Horn' }], nails: '#a0917f', nailCount: 3, tail: [.34, .1, -75, -88] },
    'Pygmy hippo': { h: .78, skull: 'hippo', muzzle: .80, trunk: null, body: 1.0, chest: [.64, .48], waist: [.68, .56], rump: [.64, .50], croup: 1.02, arch: .03, neck: [.24, 8, 0], nk: [.240, .195, .92, 1.0], head: [.50, 16], limb: [.95, .88], legs: .84, pelt: 'skin', coat: ['#3f3a3b', '#8a7274'], marks: [['muzzle', '#6a5a5a', .74, .15]], ear: { kind: 'round', l: .07, w: .48, dir: [.55, .82, 0], open: [.3, 0, .95], in: '#8a6a66' }, horns: null, nails: '#8a7a70', tail: [.20, .1, -70, -85], tailFur: [.045, .035, .026, .02, .016, .014, .006] },
    'Hippopotamus': { h: 1.52, skull: 'hippo', trunk: null, body: 1.10, chest: [.72, .58], waist: [.76, .66], rump: [.68, .56], croup: .96, arch: .02, neck: [.22, 2, 0], nk: [.27, .22, .92, 1.0], head: [.62, 14], limb: [1.1, 1.02], legs: .66, pelt: 'skin', coat: ['#6f5f5e', '#b98f86'], marks: [['muzzle', '#a67c74', .70, .2]], ear: { kind: 'round', l: .06, w: .48, dir: [.55, .82, 0], open: [.3, 0, .95], in: '#c79a90' }, horns: null, nails: '#9a8478', tail: [.20, .1, -70, -85], tailFur: [.045, .035, .026, .02, .016, .014, .006] },
  },
  small: {
    'Rabbit': { body: 1.02, legs: .82, chest: [.62, .46], waist: [.74, .58], rump: [.84, .64], croup: 1.14, muzzle: .72, head: [.58, 12], whiskers: .34, coat: ['#9a7b58', '#efe6d8'], marks: [['tail', '#f6f1e8', .35, .1], ['eyes', '#e6d8c2', .075, .02]], hair: [FLUFF(.10, { dens: 1900 }), BRUSH(.12, { dens: 2600, max: 160 })] },
    'Eastern cottontail': { h: .16, body: 1.02, legs: .88, chest: [.60, .44], waist: [.70, .54], rump: [.82, .62], croup: 1.16, muzzle: .74, head: [.56, 12], whiskers: .34, coat: ['#8f7755', '#f1e9dc'], marks: [['grizzle', '#3f3226', .3, 52], ['neck', '#9a7048', 1.1, 1.9, .2], ['legs', '#b08a62', .25, .1], ['tail', '#faf7f2', .2, .1], ['eyes', '#e9dcc6', .080, .02]], ear: { l: .46, w: .18, tip: '#3a2e24' }, hair: [FLUFF(.085, { dens: 2100 }), BRUSH(.15, { dens: 2800, max: 200 })] },
    'Lop rabbit': { body: 1.0, legs: .78, chest: [.64, .50], waist: [.76, .62], rump: [.84, .66], croup: 1.12, muzzle: .66, head: [.62, 12], whiskers: .34, coat: ['#8d8f94', '#f2efe9'], marks: [['blaze', '#f2efe9', .05, .2, 1], ['muzzle', '#f2efe9', .72, .05], ['tail', '#f6f1e8', .35, .1], ['legs', '#f2efe9', .3, .06]], ear: { kind: 'flop', l: .66, w: .20, dir: [.62, -.78, .06], open: [-.8, .1, .45], in: '#d3a898' }, hair: [FLUFF(.10, { dens: 1900 }), BRUSH(.12, { dens: 2600, max: 160 })] },
    'Brown hare': { h: .30, body: 1.02, legs: 1.05, chest: [.50, .32], waist: [.50, .36], rump: [.60, .42], croup: 1.14, arch: .06, neck: [.30, 34, 0], nk: [.165, .125, .88, .94], head: [.44, 14], muzzle: .80, limb: [.78, .78], whiskers: .34, coat: ['#a37c4e', '#efe6d6', -.15, -.6], marks: [['grizzle', '#4a3828', .4, 46], ['tail', '#f6f1e8', .3, .1], ['eyes', '#ead9bd', .070, .02]], ear: { l: .52, w: .15, dir: [.20, .92, -.34], tip: '#1f1713' }, eye: { iris: '#b8842e' }, hair: [FLUFF(.055, { dens: 2600 }), BRUSH(.07, { dens: 3600, max: 160 })] },
    'House mouse': { h: .038, skull: 'rodent', body: 1.10, chest: [.58, .46], waist: [.66, .56], rump: [.74, .60], croup: 1.12, arch: .10, legs: .62, head: [.72, 14], muzzle: .84, whiskers: .46, coat: ['#8c7c6c', '#cbbfb0'], marks: [['tail', '#c9a294'], ['legs', '#d3a898', .10, .04]], ear: { kind: 'round', l: .34, w: .52, dir: [.66, .74, -.1], open: [.5, 0, .86], in: '#dcae9e' }, nose: '#d39a8c', eye: { size: 1.1 }, tail: [2.35, .1, -22, 4], tailFur: [.050, .036, .029, .023, .018, .013, .006], hair: [FLUFF(.075, { dens: 1900 })] },
    'Brown rat': { h: .075, skull: 'rodent', body: 1.45, chest: [.60, .46], waist: [.66, .56], rump: [.72, .58], croup: 1.08, arch: .06, head: [.66, 12], foot: 'small', legs: .60, whiskers: .36, coat: ['#75624f', '#cfc3b2'], ear: { kind: 'round', l: .22, w: .50, dir: [.70, .70, -.1], open: [.5, 0, .86], in: '#d9a898' }, nose: '#c98d80', tail: [2.1, .1, -25, 2], tailFur: [.060, .046, .038, .030, .022, .015, .006], marks: [['tail', '#b98f80'], ['legs', '#cfa092', .10, .04]], hair: [FLUFF(.08, { dens: 1900 })] },
    'Black rat': { h: .062, skull: 'rodent', body: 1.40, chest: [.54, .42], waist: [.60, .50], rump: [.66, .52], croup: 1.08, arch: .07, head: [.64, 12], muzzle: 1.06, foot: 'small', legs: .64, whiskers: .42, coat: ['#2b2827', '#6b645e'], ear: { kind: 'round', l: .30, w: .50, dir: [.70, .70, -.1], open: [.5, 0, .86], in: '#8a6a62' }, nose: '#6a4a46', eye: { size: 1.1 }, tail: [2.6, .1, -24, 3], tailFur: [.052, .040, .033, .026, .019, .013, .006], marks: [['tail', '#4a3f3c'], ['legs', '#8a6f68', .10, .04]], hair: [FLUFF(.075, { dens: 1900 })] },
    'Golden hamster': { h: .055, skull: 'rodent', body: .82, chest: [.70, .62], waist: [.82, .76], rump: [.82, .74], croup: 1.10, arch: .10, legs: .56, neck: [.18, 16, 0], nk: [.300, .255, 1.0, 1.04], head: [.68, 10], muzzle: .56, whiskers: .4, coat: ['#d79a55', '#f8f1e6', -.05, -.35], marks: [['chin', '#f8f1e6', .1], ['cheekline', '#4a3020', -.03, .03, .20, .42], ['legs', '#f3ddd0', .3, .1]], ear: { kind: 'round', l: .24, w: .52, dir: [.66, .74, -.1], open: [.5, 0, .86], in: '#b98d7e' }, nose: '#d9a094', eye: { size: 1.35 }, tail: [.08, .1, -10, 0], tailFur: [.05, .05, .045, .04, .03, .02, .01], hair: [FLUFF(.10, { dens: 1900 })] },
    'Guinea pig': { h: .11, skull: 'capy', body: 1.15, chest: [.74, .62], waist: [.80, .72], rump: [.78, .66], croup: 1.04, arch: .06, legs: .50, neck: [.18, 10, 0], nk: [.320, .270, .98, 1.02], head: [.66, 10], muzzle: .64, whiskers: .3, coat: ['#f3eee4', null], marks: [['patches', '#b56c34', 2.4, .46, .02, 3], ['patches', '#231c19', 2.1, .30, .02, 14], ['blaze', '#f3eee4', .07, .2, 1]], ear: LEAF(.20, .42, [.86, .18, -.10], { in: '#d3a294' }), eye: { size: 1.25 }, tail: [.02, .1, 0, 0], hair: [FLUFF(.10, { dens: 1900 })] },
    'Grey squirrel': { h: .10, skull: 'rodent', body: 1.15, chest: [.56, .42], waist: [.62, .50], rump: [.76, .58], croup: 1.18, arch: .08, legs: .84, neck: [.28, 34, 0], nk: [.200, .165, .94, 1.0], head: [.60, 14], muzzle: .66, whiskers: .4, coat: ['#8a857c', '#f3efe6', -.1, -.5], marks: [['legs', '#a5764a', .5, .15], ['eyes', '#efe6d6', .080, .02], ['chin', '#f3efe6', .3], ['grizzle', '#5a5148', .3, 40]], ear: { kind: 'round', l: .20, w: .42, dir: [.40, .91, -.05], open: [.5, 0, .86], in: '#d8c4ac' }, eye: { size: 1.2 }, tail: [2.0, .1, 62, 152], tailFur: [.08, .15, .19, .21, .22, .20, .10], tailFlat: 1.25, hair: [FLUFF(.075, { dens: 2200 }), BRUSH(.16, { dens: 2600, lift: .5, tip: '#e9e4da' })] },
    'Red squirrel': { h: .09, skull: 'rodent', body: 1.12, chest: [.54, .40], waist: [.60, .48], rump: [.74, .56], croup: 1.18, arch: .08, legs: .86, neck: [.28, 34, 0], nk: [.195, .160, .94, 1.0], head: [.60, 14], muzzle: .64, whiskers: .4, coat: ['#b5521f', '#f6f0e4', -.1, -.4], marks: [['chin', '#f6f0e4', .3], ['eyes', '#f3e4cf', .075, .02]], ear: { kind: 'round', l: .22, w: .38, dir: [.34, .94, -.05], open: [.5, 0, .86], in: '#e2b48c', tuft: [.50, 5] }, eye: { size: 1.05 }, tail: [2.0, .1, 62, 156], tailFur: [.08, .14, .18, .20, .20, .18, .09], tailFlat: 1.2, hair: [FLUFF(.075, { dens: 2200 }), BRUSH(.17, { dens: 2600, lift: .5 })] },
    'Eastern chipmunk': { h: .055, skull: 'rodent', body: 1.15, chest: [.56, .44], waist: [.62, .52], rump: [.74, .58], croup: 1.14, arch: .08, legs: .70, neck: [.26, 28, 0], nk: [.205, .175, .96, 1.0], head: [.64, 14], muzzle: .66, whiskers: .4, mesh: .72, coat: ['#a8652f', '#f6efe2', -.15, -.5], marks: [['lines', '#1f1713', .045, [.0, .36, .92], -.1, 1.15], ['lines', '#f6efe2', .10, [.64], -.1, 1.15], ['cheekline', '#1f1713', .062, .018, .18, .80], ['cheekline', '#f6efe2', .015, .026, .2, .8], ['cheekline', '#7a4522', -.035, .020, .2, .74]], ear: { kind: 'round', l: .20, w: .46, dir: [.50, .86, -.05], open: [.5, 0, .86], in: '#d3b08c' }, eye: { size: 1.15 }, tail: [1.35, .1, 26, 48], tailFur: [.05, .085, .10, .105, .10, .08, .03], hair: [FLUFF(.050, { dens: 2800 }), BRUSH(.09, { dens: 4200 })] },
    'Prairie dog': { h: .14, skull: 'rodent', body: 1.05, chest: [.60, .50], waist: [.68, .60], rump: [.72, .60], croup: 1.06, arch: .06, legs: .62, neck: [.26, 24, 0], nk: [.250, .215, .98, 1.02], head: [.58, 10], muzzle: .56, whiskers: .3, rear: 74, coat: ['#b88f5e', '#e6d4b4'], marks: [['tail', '#2a201a', .72, .05]], ear: { kind: 'round', l: .06, w: .55, dir: [.80, .55, -.1], open: [.5, 0, .86] }, claw: { l: 1.6 }, tail: [.55, .1, -20, -12], tailFur: [.05, .065, .070, .068, .062, .048, .02], hair: [FLUFF(.065, { dens: 2500 }), BRUSH(.06, { dens: 4200, max: 420 })] },
    'Groundhog': { h: .18, skull: 'rodent', body: 1.15, chest: [.66, .58], waist: [.74, .68], rump: [.76, .66], croup: 1.02, arch: .06, legs: .60, neck: [.24, 16, 0], nk: [.275, .235, .98, 1.02], head: [.60, 10], muzzle: .60, whiskers: .3, rear: 68, coat: ['#6d5843', '#9a7350'], marks: [['grizzle', '#cdbfa8', .35, 40], ['muzzle', '#cbbba4', .72, .06], ['legs', '#2f241d', .7, .1]], ear: { kind: 'round', l: .09, w: .55, dir: [.76, .62, -.1], open: [.5, 0, .86] }, claw: { l: 1.7 }, tail: [.70, .1, -26, -20], tailFur: [.06, .080, .088, .086, .076, .055, .02], hair: [FLUFF(.095, { dens: 2000 }), BRUSH(.09, { dens: 3200, max: 460 })] },
    'Beaver': { h: .32, skull: 'rodent', body: 1.05, chest: [.68, .60], waist: [.80, .74], rump: [.82, .72], croup: 1.06, arch: .08, legs: .58, neck: [.20, 12, 0], nk: [.300, .255, .98, 1.02], head: [.56, 10], muzzle: .62, whiskers: .28, feet: 1.2, coat: ['#5e3d26', '#7a5638'], marks: [['tail', '#2e2826', .10, .06], ['legs', '#3a2a20', .28, .06]], ear: { kind: 'round', l: .08, w: .55, dir: [.80, .55, -.1], open: [.5, 0, .86], in: '#4a3428' }, claw: { l: 1.3 }, tail: [1.0, .1, -22, -10], tailFur: [.060, .050, .042, .040, .038, .034, .016], tailFlat: 4.2, hair: [FLUFF(.075, { dens: 2300 })] },
    'Capybara': { h: .56, skull: 'capy', body: .98, chest: [.62, .46], waist: [.68, .54], rump: [.70, .54], croup: 1.06, arch: .04, legs: .80, neck: [.28, 22, 0], nk: [.235, .185, .84, .94], head: [.50, 10], muzzle: .84, limb: [.86, .82], coat: ['#8d6238', '#a5794c'], marks: [['muzzle', '#4a372a', .66, .08], ['legs', '#5a4230', .25, .08]], ear: { kind: 'round', l: .075, w: .48, dir: [.62, .76, -.10], open: [.6, 0, .8], in: '#4a372a' }, claw: { l: .9, w: .5 }, tail: [.02, .1, 0, 0], hair: [FLUFF(.055, { dens: 2300, droop: .3 })] },
    'Crested porcupine': { h: .30, skull: 'capy', body: .98, chest: [.62, .48], waist: [.68, .56], rump: [.68, .56], croup: 1.04, arch: .08, legs: .72, neck: [.24, 14, 0], nk: [.240, .200, .92, 1.0], head: [.54, 16], muzzle: .66, whiskers: .34, coat: ['#2a2321', '#1f1a18'], ear: { kind: 'round', l: .08, w: .52, dir: [.80, .55, -.1], open: [.5, 0, .86], in: '#5a4a42' }, claw: { l: 1.4 }, tail: [.10, .1, -20, -20], hair: [{ z: ['body', 'haunch', 'thigh'], t: [-.4, .80], up: [-.05, 1.1], len: .74, w: .018, lift: .34, droop: .05, dens: 1200, max: 900, col: '#efe7d6', tip: '#241c18', mess: .16, round: .7, dir: 'back', root: .35 }, { z: 'body', t: [.80, 2.1], up: [.30, 1.1], len: .46, w: .010, lift: .52, droop: .18, dens: 2600, max: 420, col: '#d9cfbd', dir: 'back', mess: .14 }, FLUFF(.06, { dens: 1800, max: 1600 })] },
    'Chinchilla': { h: .12, skull: 'rodent', body: .85, chest: [.66, .54], waist: [.78, .68], rump: [.86, .70], croup: 1.14, arch: .10, legs: .66, neck: [.20, 26, 0], nk: [.265, .225, .98, 1.02], head: [.60, 12], muzzle: .58, whiskers: .7, coat: ['#9aa0a8', '#f1f0ee'], ear: { kind: 'round', l: .34, w: .46, dir: [.52, .84, -.12], open: [.5, 0, .86], in: '#c9a69c' }, eye: { size: 1.35 }, tail: [1.05, .1, 34, 64], tailFur: [.05, .08, .095, .10, .10, .085, .04], hair: [FLUFF(.10, { dens: 2000 }), BRUSH(.12, { dens: 3200 })] },
    'Hedgehog': { h: .12, skull: 'rodent', muzzle: .92, body: 1.05, chest: [.66, .60], waist: [.76, .74], rump: [.72, .66], croup: 1.0, arch: .10, legs: .7, neck: [.18, 10, 0], nk: [.27, .20, 1, 1], head: [.56, 22], coat: ['#8a7359', '#cbb596'], ear: { kind: 'round', l: .15, w: .46, dir: [.6, .8, 0], open: [.4, 0, .92] }, tail: [.05, .1, -20, -20], hair: [{ z: ['body', 'shoulder', 'haunch', 'thigh'], t: [-.4, 1.72], up: [-.25, 1.1], len: .19, w: .024, lift: .72, droop: 0, dens: 2600, max: 3000, col: '#5a4632', tip: '#efe2c4', mess: .35, round: .7, dir: 'back' }] },
  },
  hopper: {
    'Red kangaroo': { coat: ['#a5623a', '#e2cbb0'], marks: [['muzzle', '#4a3630', .80, .10], ['legs', '#6a4a38', .10, .04], ['chin', '#efe4d4', .35]], hair: [FLUFF(.028, { dens: 5200, max: 4200 })] },
    'Grey kangaroo': { coat: ['#8a7b6b', '#d9cfc0'], marks: [['muzzle', '#4a403a', .80, .10], ['legs', '#4a403a', .10, .04], ['tail', '#3a322d', .72, .15]], hair: [FLUFF(.032, { dens: 4600, max: 4200 })] },
    'Red-necked wallaby': { h: .58, body: .42, head: [.27, 16], neck: [.24, 58, 0], nk: [.110, .074, .88, .94], coat: ['#857a6e', '#e6ddd0'], marks: [['neck', '#a5633f', .75, 1.55, .15], ['muzzle', '#2a221f', .74, .10], ['cheekline', '#efe6d8', -.045, .020, .5, .92], ['legs', '#2a221f', .08, .04], ['ears', '#3a2f2a']], ear: { l: .160, w: .27 }, tail: [.98, .1, -48, -2], tailFur: [.085, .072, .060, .048, .037, .026, .010], hair: [FLUFF(.045, { dens: 3600, max: 3800 })] },
    'Quokka': { h: .30, body: .46, chest: [.36, .34], waist: [.46, .42], rump: [.52, .46], croup: .76, neck: [.18, 48, 0], nk: [.150, .125, .96, 1.0], head: [.38, 8], muzzle: .66, coat: ['#8a6848', '#c4a684'], marks: [['muzzle', '#6a4c36', .76, .08]], ear: { kind: 'round', l: .125, w: .48, dir: [.52, .85, -.05], open: [.5, 0, .86], in: '#c4a08c' }, eye: { size: 1.25 }, arms: 1.1, tail: [.92, .1, -36, 0], tailFur: [.072, .055, .043, .034, .027, .020, .009], hair: [FLUFF(.075, { dens: 2600, max: 3600 })] },
    'Tree kangaroo': { h: .62, body: .46, chest: [.30, .28], waist: [.34, .31], rump: [.38, .34], croup: .74, neck: [.20, 48, 0], nk: [.115, .090, .92, .98], head: [.27, 12], muzzle: .80, arms: 1.5, limb: [1.1, 1.05], coat: ['#8f4a26', '#e2b36a', .0, -.4], marks: [['legs', '#e0b060', .5, .12], ['lines', '#e2b36a', .06, [.30], -.2, 1.0], ['head', '#a8653a', -.1], ['rings', '#e2b36a', 5, .4]], ear: { kind: 'round', l: .075, w: .52, dir: [.60, .78, -.05], open: [.5, 0, .86] }, claw: { l: 2.4, w: .36 }, tail: [1.25, .1, -56, -6], tailFur: [.052, .050, .048, .046, .042, .034, .014], hair: [FLUFF(.050, { dens: 3200, max: 3800 }), BRUSH(.05, { dens: 5200 })] },
    'Kangaroo rat': { h: .07, skull: 'rodent', body: .55, chest: [.42, .42], waist: [.58, .54], rump: [.64, .58], croup: .86, neck: [.14, 36, 0], nk: [.220, .205, 1, 1], head: [.62, 12], muzzle: .66, whiskers: .5, arms: .5, coat: ['#c08d56', '#f8f3ea', -.1, -.4], marks: [['eyes', '#f3e6d2', .085, .02], ['tail', '#3a2a20', .0, .3]], ear: { kind: 'round', l: .16, w: .52, dir: [.62, .76, -.1], open: [.5, 0, .86] }, eye: { size: 1.45 }, limb: [.85, .75], tail: [2.0, .1, -40, 6], tailFur: [.035, .023, .020, .019, .026, .050, .020], hair: [FLUFF(.07, { dens: 2200 }), { z: 'tail', t: [.62, 1], len: .13, w: .03, lift: .35, dens: 9000, max: 200 }] },
    'Jerboa': { h: .085, skull: 'rodent', body: .55, chest: [.40, .40], waist: [.56, .52], rump: [.62, .56], croup: .86, neck: [.16, 40, 0], nk: [.20, .19, 1, 1], head: [.56, 14], coat: ['#c9a06a', '#f4ede0'], arms: .5, muzzle: .74, whiskers: .5, ear: { kind: 'long', l: .52, w: .22, dir: [.42, .90, -.1], open: [.55, 0, .83], in: '#d8ab9a' }, eye: { size: 1.35 }, limb: [.8, .7], tail: [2.0, .1, -42, 10], tailFur: [.035, .022, .018, .016, .020, .050, .020], marks: [['tail', '#1f1a18', .78, .03], ['tail', '#f6f1e8', .90, .02]], hair: [FLUFF(.07, { dens: 2200 }), { z: 'tail', t: [.74, 1], len: .12, w: .03, lift: .35, dens: 9000, max: 160 }] },
  },
  primate: {
    'Chimpanzee': { coat: ['#262120', '#2f2927'], marks: [['face', '#8a6650', .56, .05, .30], ['ears', '#9a7460']], hair: [{ z: 'head', t: [.12, .46], up: [-.25, 1.1], len: .050, w: .015, lift: .24, droop: .3, dens: 12000, max: 420 }, FLUFF(.055, { dens: 3200, max: 4200 }), { z: ['foreleg', 'hindleg'], t: [-2, .0], len: .06, w: .018, lift: .15, droop: .4, dens: 5200, max: 1500 }] },
    'Western gorilla': { h: 1.12, body: .56, chest: [.44, .60], waist: [.42, .56], rump: [.36, .46], croup: .70, neck: [.12, 34, 0], nk: [.190, .165, 1.0, 1.0], head: [.34, 2], limb: [1.35, 1.25], muscle: 1.15, crest: 1, coat: ['#211e1e', '#262222'], marks: [['saddle', '#8f8d8b', -.2, .72, .15, .25], ['face', '#2c2626', .52, .04, .28]], ear: { l: .045, in: '#2c2626' }, nose: '#1d1919', eye: { iris: '#5a3418', size: .95 }, hair: [{ z: 'head', t: [.12, .46], up: [-.25, 1.1], len: .038, w: .013, lift: .22, droop: .2, dens: 12000, max: 460 }, FLUFF(.045, { dens: 3400, max: 4200 }), { z: ['foreleg', 'upperarm'], t: [-2.4, -.2], len: .085, w: .020, lift: .15, droop: .6, dens: 5200, max: 1100 }] },
    'Bornean orangutan': { h: .92, body: .54, chest: [.40, .50], waist: [.42, .50], rump: [.34, .42], croup: .66, neck: [.10, 34, 0], nk: [.165, .145, 1, 1], head: [.35, 4], limb: [1.0, 1.0], elbow: .50, coat: ['#a34e1f', '#8a4019'], marks: [['face', '#5a4438', .52, .04, .25]], ear: { l: .035, in: '#5a4438' }, eye: { iris: '#4a2a14' }, hair: [FLUFF(.10, { dens: 2200, droop: .9, max: 3200 }), SKIRT(.24, '#93441a', { w: .020, dens: 4200, max: 1100 }), { z: ['foreleg', 'upperarm'], t: [-3, -.1], len: .22, w: .020, lift: .1, droop: 1.3, dens: 5200, max: 1100 }, { z: 'jaw', t: [.45, .82], up: [-1.1, .0], len: .10, w: .014, lift: .1, droop: .9, dens: 14000, max: 160 }, { z: 'head', t: [.1, .5], up: [.0, 1.1], len: .07, w: .016, lift: .25, droop: .5, dens: 9000, max: 260 }] },
    'Olive baboon': { h: .66, skull: 'baboon', foot: 'hand', body: .72, chest: [.42, .32], waist: [.36, .30], rump: [.37, .30], croup: .92, elbow: .54, neck: [.20, 30, 0], nk: [.155, .130, .92, 1.0], head: [.36, 14], limb: [.78, .78], coat: ['#7d6f4d', '#93855f'], marks: [['grizzle', '#4a4230', .45, 46], ['muzzle', '#2f2724', .56, .05], ['face', '#4a3d34', .50, .04, .16], ['rump', '#c98d80', .10, -.06]], ear: { l: .055, in: '#4a3d34' }, fangs: .10, tail: [.86, .1, 38, -82], tailFur: [.030, .026, .024, .023, .022, .022, .012], hair: [FLUFF(.045, { dens: 3200 }), { z: ['body', 'shoulder'], t: [.55, 2.15], len: .10, w: .024, lift: .26, droop: .5, dens: 4200, max: 1200 }] },
    'Mandrill': { h: .62, skull: 'baboon', foot: 'hand', body: .72, chest: [.46, .38], waist: [.40, .34], rump: [.40, .34], croup: .90, elbow: .53, neck: [.18, 28, 0], nk: [.175, .150, .96, 1.0], head: [.42, 14], muzzle: 1.05, limb: [.92, .92], coat: ['#5a5236', '#9a8d6a'], marks: [['mandrill', '#4f86c6'], ['blaze', '#c3281f', .042, .60, 1.05], ['muzzle', '#c3281f', .93, .04], ['rump', '#b85a78', .13, -.06]], ear: { l: .055, in: '#c9a294' }, fangs: .12, nose: '#c3281f', tail: [.08, .1, 40, 40], tailFur: [.03, .03, .028, .025, .02, .015, .006], hair: [FLUFF(.050, { dens: 3000 }), { z: ['body', 'shoulder'], t: [.6, 2.15], len: .11, w: .024, lift: .3, droop: .4, dens: 4200, max: 1100 }, { z: 'jaw', t: [.45, .80], up: [-1.1, -.1], len: .10, w: .016, lift: .1, droop: .8, dens: 16000, max: 130, col: '#d9a23a' }, { z: 'head', t: [.06, .32], up: [.2, 1.1], len: .085, w: .018, lift: .6, dens: 9000, max: 220 }] },
    'Rhesus macaque': { h: .46, skull: 'monkey', foot: 'hand', body: .78, chest: [.40, .32], waist: [.38, .33], rump: [.40, .33], croup: .98, elbow: .54, neck: [.18, 34, 0], nk: [.145, .125, .96, 1.0], head: [.36, 6], limb: [.80, .80], coat: ['#9c7f58', '#cfc0a4'], marks: [['face', '#d9a08c', .50, .04, .20], ['rump', '#d98d80', .09, -.06], ['hind', '#a8743e', .30, .2]], ear: { l: .070, in: '#d9a890' }, tail: [.50, .1, -20, -60], tailFur: [.026, .026, .025, .024, .022, .019, .009], hair: [{ z: 'head', t: [.10, .44], up: [-.25, 1.1], len: .050, w: .015, lift: .24, droop: .3, dens: 12000, max: 420 }, FLUFF(.050, { dens: 3000 })] },
    'White-faced capuchin': { h: .30, skull: 'monkey', foot: 'hand', body: .86, chest: [.38, .30], waist: [.37, .32], rump: [.39, .32], croup: 1.02, elbow: .54, neck: [.18, 36, 0], nk: [.140, .120, .96, 1.0], head: [.36, 6], limb: [.76, .76], coat: ['#201c1b', '#262120'], marks: [['fore', '#efe4cf', .92, .05], ['legs', '#201c1b', .74, .06], ['throat', '#efe4cf', .75, 2.3, .1], ['head', '#efe4cf', -.1], ['cap', '#201c1b'], ['face', '#e2b7a0', .50, .04, .18]], ear: { l: .070, in: '#e2b7a0' }, tail: [1.30, .1, 32, -96], tailFur: [.032, .033, .033, .032, .030, .027, .014], hair: [FLUFF(.045, { dens: 3200 }), BRUSH(.03, { dens: 7000 })] },
    'Guereza colobus': { h: .50, skull: 'monkey', foot: 'hand', body: .82, chest: [.40, .32], waist: [.40, .35], rump: [.42, .35], croup: 1.04, elbow: .54, neck: [.18, 34, 0], nk: [.150, .130, .96, 1.0], head: [.33, 6], limb: [.78, .78], coat: ['#1a1818', '#1a1818'], marks: [['face', '#3a3536', .54, .04, .16], ['cheekring', '#f4f1ea'], ['tail', '#f4f1ea', .45, .08]], ear: { l: .045, in: '#3a3536' }, tail: [1.55, .1, -30, -86], tailFur: [.030, .030, .034, .055, .085, .085, .030], hair: [FLUFF(.045, { dens: 3000 }), { z: ['body', 'haunch', 'shoulder'], t: [-.4, 1.0], up: [.05, .55], len: .32, w: .024, lift: .08, droop: 1.3, dens: 3800, max: 700, col: '#f4f1ea', dir: 'down' }, { z: 'tail', t: [.5, 1], len: .16, w: .024, lift: .25, droop: .5, dens: 6000, max: 420 }] },
    'Common marmoset': { h: .15, skull: 'monkey', muzzle: .80, foot: 'hand', body: .92, chest: [.42, .34], waist: [.42, .36], rump: [.46, .37], croup: 1.06, neck: [.18, 34, 0], nk: [.165, .145, .98, 1.0], head: [.40, 6], limb: [.80, .80], coat: ['#8f867a', '#a59c8f'], marks: [['stripes', '#4a433c', 9, .32, .06, .45, 1.2], ['head', '#4a3a30', -.1], ['face', '#d9bba4', .50, .04, .18], ['blaze', '#f4f0e8', .05, .50, .68], ['tail', '#d9d3c8'], ['rings', '#4a433c', 11, .5]], ear: { kind: 'round', l: .10, w: .52, dir: [.90, .30, -.2], tuft: [1.5, 13, '#f6f3ec'], in: '#f6f3ec' }, claw: { l: .8 }, tail: [1.75, .1, -46, -70], tailFur: [.045, .055, .060, .060, .055, .045, .02], hair: [FLUFF(.065, { dens: 2600 }), BRUSH(.05, { dens: 6000 })] },
    'Ring-tailed lemur': { h: .40, skull: 'dog', foot: 'hand', muzzle: .78, body: .84, chest: [.36, .30], waist: [.33, .30], rump: [.38, .32], croup: 1.08, neck: [.20, 34, 0], head: [.30, 8], coat: ['#8f8a84', '#efece6'], marks: [['head', '#efece6', -.1], ['eyes', '#1b1919', .085, .015], ['muzzle', '#1b1919', .80, .05], ['tail', '#efece6'], ['rings', '#1b1919', 7, .5]], ear: { kind: 'round', l: .14, w: .40, dir: [.6, .8, 0], open: [.35, 0, .94], in: '#efece6' }, eye: { iris: '#d08a1e', size: 1.3 }, tail: [1.55, .1, 40, 100], tailFur: [.03, .045, .055, .058, .055, .05, .025], hair: [FLUFF(.05), BRUSH(.05, { dens: 7000 })] },
  },
  odd: {
    'Giant anteater': { pelt: 'long', coat: ['#6a6055', '#463c34'], marks: [['legs', '#d9cfbd', .40, .06, 'front'], ['throat', '#1d1815', .8, 1.6, .2], ['sash', '#efe6d6', .115], ['sash', '#1a1614', .080], ['tail', '#4a4038']], hair: [FLUFF(.05, { dens: 2400 }), { z: 'tail', len: .30, w: .03, lift: .12, droop: .9, dens: 3600, max: 900 }] },
    'Nine-banded armadillo': { h: .22, body: 1.12, chest: [.66, .56], waist: [.74, .66], rump: [.74, .62], croup: 1.0, arch: .10, legs: .85, limb: [.62, .62], neck: [.20, 0, 0], nk: [.20, .13, .95, 1], head: [.56, 26], muzzle: .84, relief: ['bands', .020, 9, .20, .72], pelt: 'skin', coat: ['#8d7f70', '#c9b39c', -.35, -.75], ear: { kind: 'long', l: .26, w: .30, dir: [.35, .92, -.2], open: [.6, 0, .8], in: '#b08d7e' }, tail: [1.15, .1, -40, -10], tailFur: [.13, .10, .075, .055, .04, .028, .010], tailFlat: 1, marks: [['rings', '#6f6255', 9, .45]] },
    'Tamandua': { h: .32, body: 1.0, chest: [.46, .32], waist: [.46, .36], rump: [.48, .36], croup: 1.02, neck: [.28, 4, 0], nk: [.150, .095, .90, .98], head: [.50, 26], limb: [.95, .95], coat: ['#d9bf8c', '#cdb27e'], marks: [['vest', '#231c19'], ['tail', '#c9a294', .55, .08]], ear: { l: .115, w: .46, dir: [.75, .62, -.10], in: '#e2cba4' }, eye: { size: 1.3 }, claw: { l: 3.0, w: .44 }, tail: [1.35, .1, -46, -8], tailFur: [.055, .046, .038, .031, .025, .019, .008], tailFlat: 1, hair: [FLUFF(.040, { dens: 3400 })] },
    'Ground pangolin': { h: .30, body: 1.05, chest: [.56, .46], waist: [.64, .56], rump: [.64, .54], croup: 1.06, arch: .12, legs: .74, neck: [.24, -8, 0], nk: [.180, .110, .94, 1.0], head: [.42, 28], muzzle: .80, limb: [.95, 1.0], coat: ['#8a6a48', '#c9ab86', -.35, -.7], ear: { l: .03 }, claw: { l: 2.8, w: .42 }, tail: [1.35, .1, -26, -10], tailFur: [.175, .165, .150, .130, .105, .075, .025], tailFlat: 1.5, hair: [{ z: ['body', 'shoulder', 'upperarm', 'haunch', 'thigh', 'hump'], up: [-.25, 1.1], len: .135, w: .125, lift: .10, droop: .15, dens: 900, max: 1100, flat: .16, mess: .06, vary: .14, round: .55, root: .70, tip: '#c9a878' }, { z: 'tail', len: .135, w: .125, lift: .10, droop: 0, dens: 900, max: 460, flat: .16, mess: .05, vary: .14, round: .55, root: .70, tip: '#c9a878' }, { z: 'head', t: [-.1, .50], up: [-.1, 1.1], len: .06, w: .055, lift: .10, dens: 3600, max: 120, flat: .16, mess: .06, round: .55, root: .70, tip: '#c9a878' }] },
    'Aardvark': { h: .60, skull: 'aardvark', body: .95, chest: [.52, .34], waist: [.60, .44], rump: [.62, .46], croup: 1.10, arch: .08, neck: [.26, 6, 0], nk: [.190, .105, .84, .94], head: [.56, 26], limb: [.84, .86], pelt: 'skin', coat: ['#a58a76', '#b89a86'], marks: [['legs', '#5a4436', .40, .15]], ear: { kind: 'long', l: .30, w: .22, dir: [.30, .92, -.22], open: [.6, 0, .8], in: '#c9a090' }, snout: '#b89484', claw: { l: 1.9, w: .52, color: '#5a4a40' }, tail: [.95, .1, -40, -16], tailFur: [.130, .100, .076, .056, .040, .026, .010], tailFlat: 1, hair: [FLUFF(.035, { dens: 1500, max: 1600, w: .006 })] },
    'Koala': { h: .38, skull: 'koala', foot: 'hand', legs: .82, body: .78, chest: [.56, .46], waist: [.60, .52], rump: [.60, .50], croup: 1.0, elbow: .46, arch: .06, neck: [.16, 26, 0], nk: [.220, .195, 1.0, 1.04], head: [.50, 0], limb: [1.15, 1.15], pelt: 'soft', coat: ['#8d9095', '#efece6'], marks: [['chin', '#efece6', .3], ['throat', '#f3f0ea', .8, 2.2, -.1], ['rump', '#e6e2da', .22, -.1]], ear: { kind: 'round', l: .21, w: .52, dir: [.88, .46, -.05], open: [.30, 0, .95], in: '#efe9e2', tuft: [.32, 13, '#f1eee8'] }, nose: '#1c1a1c', eye: { iris: '#8a5a24', size: 1.1 }, claw: { l: 1.8, w: .4 }, tail: [.02, .1, 0, 0], hair: [FLUFF(.070, { dens: 2700 })] },
    'Common wombat': { h: .36, skull: 'bear', muzzle: .58, body: 1.02, chest: [.68, .56], waist: [.74, .66], rump: [.74, .64], croup: 1.02, arch: .04, legs: .66, neck: [.20, 10, 0], nk: [.270, .225, .98, 1.04], head: [.52, 8], limb: [1.0, 1.05], coat: ['#6a5342', '#7d6450'], ear: { kind: 'round', l: .105, w: .44, dir: [.55, .83, -.05], open: [.35, 0, .94], in: '#8a6e5c' }, noseSize: 1.4, claw: { l: 2.0, w: .38 }, tail: [.04, .1, -30, -30], hair: [FLUFF(.055, { dens: 3000 })] },
    'Three-toed sloth': { h: .42, skull: 'monkey', muzzle: .72, foot: 'hand', body: .92, chest: [.46, .36], waist: [.50, .42], rump: [.46, .36], croup: .82, elbow: .50, neck: [.26, 26, 0], nk: [.140, .120, .96, 1.0], head: [.30, 4], limb: [1.0, 1.0], toeCount: 3, pelt: 'long', coat: ['#8a7c68', '#a59680'], marks: [['face', '#d9cbb4', .46, .05, .26], ['tear', '#3a2e26'], ['eyes', '#3a2e26', .075, .02, -.03, -.01, 1.5], ['grizzle', '#5f6a48', .4, 14]], ear: null, eye: { size: .95 }, claw: { l: 5.2, w: .46, color: '#cfc2a4' }, tail: [.05, .1, -60, -60], hair: [FLUFF(.13, { w: .028, droop: .9, dens: 1900, max: 3200, lift: .16 }), { z: ['foreleg', 'hindleg'], t: [-2.4, -.1], len: .12, w: .024, lift: .1, droop: .9, dens: 3800, max: 1000 }] },
    'Virginia opossum': { h: .22, skull: 'dog', muzzle: 1.0, body: 1.15, chest: [.54, .42], waist: [.60, .50], rump: [.60, .48], croup: 1.04, arch: .05, legs: .72, neck: [.26, 16, 0], nk: [.200, .165, .94, 1.0], head: [.64, 12], whiskers: .3, coat: ['#8f8a84', '#b9b3aa'], marks: [['head', '#f3efe8', -.02, .06], ['eyes', '#4a4442', .055, .02], ['legs', '#2a2523', .8, .1], ['ears', '#2a2523'], ['tail', '#d9b8a6', .12, .05]], ear: { kind: 'round', l: .165, w: .50, dir: [.64, .76, -.05], open: [.4, 0, .9], in: '#2a2523', tip: '#e9d6c8' }, earMark: 1, nose: '#d99a90', fangs: .05, claw: { l: 1.2 }, tail: [1.55, .1, -30, -4], tailFur: [.075, .052, .042, .034, .026, .018, .007], tailFlat: 1, hair: [FLUFF(.10, { dens: 2000, tip: '#e2ddd4' })] },
    'Tasmanian devil': { h: .30, skull: 'dog', muzzle: .76, body: .96, chest: [.56, .44], waist: [.54, .46], rump: [.52, .42], croup: .96, legs: .82, neck: [.26, 14, 0], nk: [.220, .190, .96, 1.02], head: [.58, 8], whiskers: .3, coat: ['#1c1918', '#211d1c'], marks: [['throat', '#f4f1ea', .90, 1.20, .05], ['rumpspot', '#f4f1ea']], ear: { kind: 'round', l: .155, w: .52, dir: [.70, .70, -.05], open: [.4, 0, .9], in: '#d98d80' }, fangs: .085, claw: { l: 1.4 }, tail: [.80, .1, -34, -18], tailFur: [.070, .078, .074, .064, .050, .034, .012], tailFlat: 1, hair: [FLUFF(.050, { dens: 3000 }), BRUSH(.05, { dens: 5000, max: 420 })] },
    'Short-beaked echidna': { h: .20, body: .92, chest: [.70, .66], waist: [.80, .78], rump: [.74, .68], croup: .98, arch: .12, legs: .56, neck: [.14, -4, 0], nk: [.260, .160, 1, 1], head: [.56, 22], muzzle: .86, coat: ['#3a2d24', '#54402f'], ear: null, eye: { size: 1.4 }, claw: { l: 2.8, w: .40, color: '#4a3c30' }, tail: [.03, .1, -30, -30], hair: [{ z: ['body', 'shoulder', 'haunch', 'thigh'], t: [-.4, 1.8], up: [-.20, 1.1], len: .24, w: .034, lift: .66, droop: 0, dens: 1500, max: 1700, col: '#efe0b8', tip: '#3a2a1e', mess: .30, round: .7, dir: 'back', root: .55 }, FLUFF(.10, { dens: 2200, max: 2000 })] },
  },
};
// one species as a full plan: its own numbers over those of its body
export function specOf(plan, name) {
  const P = PLANS[plan], o = (SPECIES[plan] || {})[name] || {}, s = { ...P, ...o };
  for (const k of ['ear', 'eye', 'hoof', 'claw']) if (o[k] && P[k]) s[k] = { ...P[k], ...o[k] };
  return s;
}
// the shape sliders, on top of any species
export function tune(s0, p) {
  const s = { ...s0 }, by = (a, ...f) => a.map((x, i) => x * (f[i] ?? 1)), y = p.young || 0, who = p.individual || 0;
  // a young one: small, with a big head, short face, big eyes and long thin legs, and no horns yet
  const hoofed = s.foot === 'hoof', baby = { size: 1 - .52 * y, headSize: 1 + .30 * y, muzzleLength: 1 - .26 * y, legLength: 1 + (hoofed ? .16 : -.04) * y, legThickness: 1 + (hoofed ? -.06 : .10) * y, neckLength: 1 - .16 * y, bodyLength: 1 - .08 * y, girth: 1 - (hoofed ? .10 : -.04) * y, earSize: 1 + .16 * y, hornSize: Math.max(0, 1 - 1.6 * y), tailLength: 1 - .24 * y, hairLength: 1 - .25 * y, footSize: 1 + .10 * y };
  // one of a kind: every number is another animal of the same species, with its own build and its own markings
  const own = (k, i, a) => who ? 1 + (hash(who, i, 41) - .5) * 2 * a : 1, odd = { size: .07, bodyLength: .045, girth: .08, legLength: .05, legThickness: .06, neckLength: .06, neckThickness: .06, headSize: .045, muzzleLength: .06, earSize: .09, tailLength: .09, hornSize: .16, hairLength: .14 };
  const m = (k) => (p[k] ?? 1) * (baby[k] ?? 1) * (odd[k] ? own(k, Object.keys(odd).indexOf(k) + 1, odd[k]) : 1);
  if (who) { s.seed = who * 7.31; const c = col(s.coat[0]), f = own('tone', 30, .16), warm = (hash(who, 31, 41) - .5) * .05; s.coat = ['#' + c.offsetHSL(warm * .4, 0, 0).multiplyScalar(f).getHexString(), ...s.coat.slice(1)]; }
  if (y) { s.eye = { ...(s.eye || {}), size: ((s.eye || {}).size || 1) * (1 + .38 * y) }; if (s.hair) s.hair = s.hair.filter((r) => !(y > .5 && r.len > .13 && r.z !== 'tail')); s.humps = (s.humps || []).map((q) => [q[0], q[1] * (1 - .7 * y), q[2], q[3]]); s.udder = 0; s.dewlap = 0; }
  s.h *= m('size'); s.body *= m('bodyLength');
  const g = m('girth'), d = mix(1, g, .55); for (const k of ['chest', 'waist', 'rump']) s[k] = by(s[k], d, g);
  if (g !== 1 && !LEGS[s.foot].arm && !s.elbow && !LEGS[s.foot].e) s.legs = (s.legs || 1) * (1 - .93 * s0.chest[0]) / Math.max(.05, 1 - .93 * s.chest[0]);
  s.legs = (s.legs || 1) * m('legLength'); s.limb = (s.limb || [1, 1]).map((x) => x * m('legThickness')); s.muscle = (s.muscle || 1) * mix(1, m('legThickness'), .5);
  s.neck = by(s.neck, m('neckLength')); s.neck[1] += p.neckAngle || 0; s.nk = by(s.nk, m('neckThickness'), m('neckThickness'));
  s.head = by(s.head, m('headSize')); s.muzzle = (s.muzzle || 1) * m('muzzleLength');
  s.tail = by(s.tail, m('tailLength')); if (s.ear) s.ear = { ...s.ear, l: s.ear.l * m('earSize') };
  s.feet = (s.feet || 1) * m('footSize'); if (s.hoof) s.hoof = { ...s.hoof, size: (s.hoof.size || 1) * m('footSize') };
  if (m('hornSize') < .06) s.horns = null; else if (s.horns) s.horns = [].concat(s.horns).map((H) => ({ ...H, l: H.l * m('hornSize') }));
  if (m('hairLength') < .06) s.hair = null; else if (s.hair) s.hair = s.hair.map((r) => ({ ...r, len: r.len * m('hairLength') }));
  if (p.ownCoat) {
    s.coat = [p.mainColor || '#a87a50', p.bellyColor || '#e8dcc8']; const k = p.markColor || '#2a1f1a';
    const extra = { Stripes: [['stripes', k, 7, .5, .1]], Tiger: [['tiger', k, 7.5, .33]], Spots: [['spots', k, 15, .3]], Rosettes: [['rosettes', k, 9]], Patches: [['patches', k, 2.4, .48]], Net: [['net', p.bellyColor || '#e8dcc8', 7, .1]], Saddle: [['saddle', k, -.2, 1.4, .1]], Belt: [['band', k, .35, .75]], Points: [['legs', k, .34], ['muzzle', k, .7], ['ears', k], ['tail', k, .4, .2]] }[p.pattern];
    s.marks = extra || (p.pattern === 'As the species' ? s.marks : []); if (extra && /Stripes|Tiger|Rosettes|Net|Spots/.test(p.pattern)) s.mesh = Math.min(s.mesh || 1, .72);
    if (s.hair) s.hair = s.hair.map((r) => ({ ...r, col: null, tip: null }));
  }
  return s;
}

const DEG = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t;

/* ── Where every joint stands, worked out from the plan ── */
export function layout(s) {
  const J = {}, L = LEGS[s.foot];
  const [cd, cw] = s.chest, [wd] = s.waist, [rd, rw] = s.rump, zc = s.body / 2;
  let a = 0;
  for (let i = 0; i < 4; i++) a = Math.atan2((1 - cd / 2 * Math.cos(a)) - (s.croup - rd / 2 * Math.cos(a)), s.body);
  const c = Math.cos(a), n = Math.sin(a);
  const C = [1 - cd / 2 * c, zc], R = [s.croup - rd / 2 * c, -zc];
  const e0 = L.arm ? (s.croup - .38 * rd) : (s.elbow || L.e || (1 - .93 * cd)), up = e0 * ((s.legs || 1) - 1);
  C[0] += up; R[0] += up; // longer legs lift the whole trunk
  // a point t along the trunk and u toward the back from a point of its middle line
  const at = (o, t, u, x = 0) => V(x, o[0] + t * n + u * c, o[1] + t * c - u * n);
  const mid = (q) => { const k = s.arch * 4 * q * (1 - q); return [mix(R[0], C[0], q) + k * c, mix(R[1], C[1], q) - k * n]; };
  J.hips = at(R, .02, .20 * rd);
  J.spine1 = at(mid(.27), 0, .20 * wd);
  J.spine2 = at(mid(.53), 0, .22 * wd);
  J.chest = at(mid(.78), 0, .24 * cd);
  J.neck1 = at(C, .05, .18 * cd);
  const [nl, na, nb] = s.neck, nd = V(0, Math.sin(na * DEG), Math.cos(na * DEG)), np = V(0, nd.z, -nd.y);
  J.neck2 = J.neck1.clone().addScaledVector(nd, nl * .34).addScaledVector(np, nl * nb * .8);
  J.neck3 = J.neck1.clone().addScaledVector(nd, nl * .69).addScaledVector(np, nl * nb);
  J.head = J.neck1.clone().addScaledVector(nd, nl);
  const [hl, hp] = s.head, hz = V(0, -Math.sin(hp * DEG), Math.cos(hp * DEG)), hy = V(0, hz.z, -hz.y);
  const inHead = (x, y, z) => J.head.clone().addScaledVector(hz, z * hl).addScaledVector(hy, y * hl).add(V(x * hl, 0, 0));
  J.nose = inHead(0, -.04, 1); J.jaw = inHead(0, -.12, .20); J.chin = inHead(0, -.17, .86);
  J.ear_L = inHead(.13, .15, .08); J.earTip_L = inHead(.20, .42, .02);
  if (s.ear && s.ear.kind === 'flap') { J.ear_L = J.head.clone().add(V(.30 * hl, -.19 * hl, -.03 * hl)); J.earTip_L = J.ear_L.clone().add(V(.45, -.15, -.55).multiplyScalar(s.ear.l)); }
  // tail
  J.tail1 = at(R, -(.16 * rd + .05), .30 * rd);
  const [tl, , t0, t1] = s.tail;
  for (let i = 1; i <= 6; i++) { // (where it would reach the ground it lies along it)
    const g = mix(t0, t1, (i - .5) / 6) * DEG, from = J['tail' + i], up = clamp((curve(s.tailFur || [.02, .01])(i / 6) + .004 - from.y) / (tl / 6), -1, 1), y = Math.max(Math.sin(g), up);
    J['tail' + (i + 1)] = from.clone().add(V(0, y, -Math.sign(Math.cos(g)) * Math.sqrt(1 - y * y)).multiplyScalar(tl / 6));
  }
  // an elephant's trunk
  if (s.trunk) {
    J.trunk1 = inHead(0, -.02, .92);
    const [ul, u0, u1] = s.trunk;
    for (let i = 1; i <= 5; i++) { const g = mix(u0, u1, (i - .5) / 5) * DEG; J['trunk' + (i + 1)] = J['trunk' + i].clone().add(V(0, Math.sin(g), Math.cos(g)).multiplyScalar(ul / 5)); }
  }
  // front leg
  J.blade_L = at(C, -.13, .38 * cd, cw * .20);
  J.shoulder_L = at(C, .03, -.12 * cd, cw * .37 * (s.narrow || 1));
  const S = J.shoulder_L, w = (s.stance || 1) * (s.narrow || 1);
  if (L.arm) {
    const q = (s.arms || 1) * .42;
    J.elbow_L = S.clone().add(V(cw * .10, -.40, -.10).multiply(V(1, q, q)));
    J.wrist_L = J.elbow_L.clone().add(V(0, -.16 * q, .36 * q));
    J.knuckle_L = J.wrist_L.clone().add(V(-.01, -.12 * q, .13 * q));
    J.finger_L = J.knuckle_L.clone().add(V(-.01, -.16 * q, .05 * q));
  } else {
    const e = e0 * (s.legs || 1), k = e / .55, f = L.f;
    J.elbow_L = V(cw * .40 * (s.narrow || 1), e, S.z + f[2] * k);
    J.wrist_L = V(cw * .37 * w, e * f[0], S.z + f[3] * k);
    J.knuckle_L = V(cw * .37 * w, e * f[1], S.z + f[4] * k);
    J.finger_L = V(cw * .38 * w, 0, S.z + f[5] * k);
  }
  // hind leg
  J.hip_L = at(R, 0, .12 * rd, rw * .27);
  const H = J.hip_L, b = L.b, k = H.y / .80;
  J.knee_L = V(rw * .40, H.y * b[0], H.z + b[3] * k);
  J.hock_L = V(rw * .33 * w, H.y * b[1], H.z + b[4] * k);
  J.ball_L = V(rw * .34 * w, H.y * b[2], H.z + b[5] * k);
  J.toe_L = V(rw * .35 * w, 0, H.z + b[6] * k);
  for (const key of Object.keys(J)) {
    J[key].multiplyScalar(s.h);
    if (key.endsWith('_L')) J[key.slice(0, -1) + 'R'] = J[key].clone().multiply(V(-1, 1, 1));
  }
  // helpers for the flesh, in metres: a place on the trunk, one near the shoulders, one on the head
  const hide = (k, f) => Object.defineProperty(J, k, { value: f, enumerable: false });
  const trunkAt = (q, u = 0, x = 0) => at(mid(q), 0, u, x).multiplyScalar(s.h);
  trunkAt.chest = (t, u, x = 0) => at(C, t, u, x).multiplyScalar(s.h);
  hide('frame', trunkAt); hide('hl', hl * s.h);
  { const m = s.muzzle || 1, raw = J.inHeadRaw; void raw; if (m !== 1) for (const k of ['nose', 'chin']) J[k].sub(J.head).multiplyScalar(mix(.45, 1, m) / 1).add(J.head); }
  const reach = (z) => z > .45 ? .45 + (z - .45) * (s.muzzle || 1) : z; // a longer or shorter muzzle, the skull as it is
  hide('inHead', (x, y, z) => J.head.clone().addScaledVector(hz, reach(z) * hl * s.h).addScaledVector(hy, y * hl * s.h).add(V(x * hl * s.h, 0, 0)));
  hide('hz', hz); hide('hy', hy); hide('reach', reach);
  hide('dips', [J.nose, ...[].concat(s.horns || []).filter((H) => H.kind === 'tusk' || H.kind === 'mammoth').flatMap((H) => HORNS[H.kind].slice(1).map(([, y, z]) => J.inHead(0, H.at[1], H.at[0]).add(V(0, y - H.r, z).multiplyScalar(H.l * s.h))))].map((p) => p.clone().sub(J.head)));
  // what the body rests on when it sits or lies: a ball for each stretch of the trunk, and one for the haunches
  hide('rests', [['Hips', .05, rd / 2], ['Spine1', .30, wd / 2], ['Spine2', .56, mix(wd, cd, .62) / 2], ['Chest', .80, cd / 2], ['Chest', .98, .43 * cd]].map(([b, q, r]) => [b, trunkAt(q, mix(rd, cd, q) / 2 - r).sub(J[b.toLowerCase()]), r * s.h]).concat([['Hips', J.hip_L.clone().setX(0).sub(J.hips), .38 * rd * s.h], ['Hips', trunkAt(-.17 * rd / s.body, .02).sub(J.hips), .30 * rd * s.h]]));
  return J;
}

/* ─────────────────────────── FLESH ───────────────────────────
   Rounded pieces, each hung on the bones, melt into one closed skin.
   Legs: [place, half depth, half width]. Place 3.35 is 35% down the third bone of the limb
   (front: 2 upper arm, 3 forearm, 4 hand, 5 fingers; hind: 1 thigh, 2 shin, 3 foot, 4 toes). */
const LEG_FLESH = {
  hoof: {
    f: [[2.8, .085, .052], [3.1, .074, .052], [3.35, .060, .046], [3.72, .041, .036], [3.92, .041, .039], [4.02, .043, .040], [4.14, .036, .032], [4.35, .028, .024], [4.7, .027, .023], [4.94, .033, .029], [5.06, .034, .030], [5.35, .027, .026], [5.62, .033, .032]],
    b: [[1.85, .098, .062], [2.1, .090, .058], [2.35, .070, .049], [2.68, .048, .035], [2.9, .042, .032], [3.02, .046, .036], [3.18, .040, .031], [3.4, .032, .026], [3.75, .030, .025], [3.95, .036, .031], [4.06, .037, .032], [4.35, .029, .028], [4.62, .035, .034]] },
  paw: {
    f: [[2.8, .062, .042], [3.08, .056, .042], [3.35, .046, .037], [3.7, .036, .030], [3.95, .036, .033], [4.1, .036, .034], [4.5, .033, .035], [4.95, .034, .043]],
    b: [[1.85, .082, .052], [2.08, .072, .048], [2.4, .048, .036], [2.75, .031, .026], [2.97, .031, .027], [3.1, .030, .027], [3.5, .027, .027], [3.95, .031, .040]],
    toes: { f: [4, .021, .030], b: [4, .020, .028] } },
  flat: {
    f: [[2.8, .108, .088], [3.1, .100, .086], [3.5, .086, .078], [3.85, .076, .075], [4.0, .070, .076], [4.5, .056, .082], [4.95, .042, .086]],
    b: [[1.85, .125, .092], [2.1, .112, .086], [2.5, .086, .075], [2.85, .070, .066], [3.0, .062, .062], [3.5, .048, .066], [3.95, .040, .076]],
    toes: { f: [5, .023, .035], b: [5, .021, .032] } },
  pillar: {
    f: [[2.8, .118, .098], [3.1, .106, .094], [3.5, .091, .084], [3.95, .088, .084], [4.5, .088, .087], [5.0, .094, .094], [5.6, .100, .100]],
    b: [[1.85, .125, .100], [2.1, .112, .094], [2.5, .092, .082], [2.9, .084, .080], [3.4, .086, .084], [3.95, .090, .088], [4.6, .096, .094]] },
  small: {
    f: [[2.8, .085, .068], [3.1, .074, .062], [3.5, .056, .050], [3.9, .044, .042], [4.4, .038, .044], [4.95, .034, .048]],
    b: [[1.85, .15, .105], [2.1, .120, .085], [2.5, .075, .058], [2.9, .050, .044], [3.05, .046, .044], [3.5, .042, .050], [3.95, .036, .054]],
    toes: { f: [4, .019, .025], b: [4, .021, .028] } },
  hop: {
    f: [[2.1, .052, .044], [2.6, .042, .036], [3.0, .034, .030], [3.5, .028, .025], [3.95, .022, .022], [4.5, .022, .026], [4.95, .020, .026]],
    b: [[1.85, .090, .062], [2.1, .076, .055], [2.4, .054, .042], [2.8, .036, .031], [3.0, .034, .030], [3.5, .030, .034], [3.95, .032, .040]],
    toes: { f: [4, .010, .014], b: [2, .024, .040] } },
  knuckle: {
    f: [[2.1, .078, .070], [2.6, .064, .058], [3.0, .056, .052], [3.25, .056, .052], [3.6, .046, .042], [3.95, .038, .036], [4.5, .036, .044], [4.95, .034, .046]],
    b: [[1.85, .080, .072], [2.1, .068, .062], [2.35, .062, .056], [2.8, .042, .040], [3.0, .040, .038], [3.5, .034, .044], [3.95, .030, .050]],
    toes: { f: [4, .019, .026], b: [5, .016, .023] } },
};
LEG_FLESH.hand = { ...LEG_FLESH.knuckle, toes: { f: [5, .014, .021], b: [5, .015, .021] } };

/* Heads, in head lengths, from the back of the skull (z 0) to the nose (z 1); y is up from the middle line.
   skull, jaw: pieces [z, y, to z, y, half depth, to, half width, to, sideways, softness] */
const HEADS = {
  horse: { skull: [[.06, .01, .32, .02, .130, .150, .135, .165], [.32, .02, .66, .0, .150, .115, .150, .105], [.60, .0, .92, -.035, .118, .100, .100, .098], [.17, -.09, .36, -.10, .150, .145, .095, .095]], jaw: [[.36, -.12, .86, -.095, .105, .072, .080, .066]],
    eye: [.35, .075, .032, 76], ear: [.02, .13, .075], lip: [.72, -.085, -.10], nostril: [.94, .0, .036, 52] },
  deer: { skull: [[.08, .0, .36, .01, .140, .145, .130, .150], [.34, .01, .68, -.01, .130, .092, .128, .082], [.64, -.01, .93, -.045, .094, .072, .080, .070], [.18, -.07, .42, -.09, .125, .090, .095, .075]], jaw: [[.40, -.10, .88, -.10, .072, .045, .066, .050]],
    eye: [.38, .055, .042, 72], ear: [.09, .09, .115], lip: [.66, -.075, -.09], nostril: [.96, -.015, .024, 48] },
  cow: { skull: [[.05, .0, .38, .01, .140, .155, .170, .205], [.36, .0, .70, -.01, .150, .125, .185, .128], [.66, -.02, .91, -.05, .125, .125, .125, .150], [.18, -.10, .44, -.11, .160, .130, .120, .100]], jaw: [[.42, -.13, .87, -.12, .100, .078, .100, .104]],
    eye: [.38, .055, .034, 70], ear: [.10, .04, .17], lip: [.62, -.105, -.14], nostril: [.97, -.01, .034, 44] },
  goat: { skull: [[.06, .0, .36, .02, .150, .155, .140, .158], [.34, .03, .68, .01, .135, .112, .128, .092], [.62, .0, .91, -.045, .110, .082, .090, .078], [.18, -.08, .44, -.10, .130, .092, .100, .080]], jaw: [[.42, -.115, .87, -.105, .074, .050, .072, .058]],
    eye: [.38, .070, .036, 74], ear: [.10, .06, .13], lip: [.66, -.085, -.10], nostril: [.95, -.015, .022, 40] },
  pig: { skull: [[.06, .0, .36, -.01, .210, .190, .180, .180], [.34, -.01, .70, -.03, .180, .140, .165, .128], [.66, -.03, .95, -.03, .140, .124, .128, .120], [.10, -.11, .46, -.12, .165, .120, .150, .110]], jaw: [[.44, -.12, .84, -.12, .090, .050, .090, .055]],
    eye: [.42, .085, .021, 64], ear: [.10, .15, .12], lip: [.55, -.105, -.115], disc: .128 },
  dog: { skull: [[.10, .01, .38, .03, .175, .170, .185, .195], [.36, .01, .56, -.01, .150, .115, .150, .100], [.54, -.015, .92, -.035, .110, .086, .096, .080], [.22, -.05, .38, -.05, .110, .090, .070, .060, .120]], jaw: [[.24, -.09, .50, -.11, .090, .065, .110, .076], [.48, -.11, .87, -.105, .064, .042, .070, .055]],
    eye: [.47, .070, .032, 44], ear: [.14, .16, .12], lip: [.52, -.085, -.095], pad: [.005, .052] },
  cat: { skull: [[.14, .02, .46, .035, .225, .215, .225, .230], [.44, .01, .72, -.01, .190, .145, .195, .148], [.68, -.03, .90, -.055, .128, .102, .136, .112], [.32, -.07, .48, -.08, .140, .120, .085, .075, .140], [.80, -.085, .90, -.085, .070, .062, .062, .056, .055, .02]], jaw: [[.28, -.13, .56, -.155, .110, .080, .140, .110], [.54, -.155, .82, -.165, .075, .056, .086, .066]],
    eye: [.61, .062, .040, 32], ear: [.22, .19, .155], lip: [.70, -.125, -.125], pad: [-.010, .046] },
  bear: { skull: [[.10, .02, .40, .04, .200, .195, .210, .215], [.38, .01, .60, -.015, .170, .125, .170, .118], [.56, -.02, .91, -.04, .122, .100, .110, .092], [.22, -.06, .40, -.06, .140, .115, .085, .070, .130]], jaw: [[.22, -.10, .50, -.125, .110, .080, .125, .090], [.48, -.125, .86, -.125, .074, .050, .080, .062]],
    eye: [.53, .075, .021, 40], ear: [.14, .18, .165], lip: [.54, -.10, -.108], pad: [.0, .054] },
  rodent: { skull: [[.10, .0, .46, .02, .215, .205, .195, .185], [.46, .0, .76, -.03, .175, .122, .160, .106], [.72, -.035, .94, -.05, .118, .072, .102, .066], [.52, -.075, .66, -.075, .105, .085, .070, .055, .080]], jaw: [[.28, -.12, .56, -.135, .100, .070, .110, .080], [.54, -.135, .82, -.125, .062, .040, .060, .040]],
    eye: [.52, .065, .046, 66], ear: [.16, .15, .14], lip: [.64, -.095, -.10], pad: [-.040, .030] },
  rabbit: { skull: [[.10, .02, .48, .035, .205, .200, .165, .165], [.46, .01, .74, -.02, .180, .146, .146, .122], [.70, -.03, .91, -.045, .140, .110, .116, .096], [.50, -.08, .66, -.08, .105, .090, .065, .055, .075]], jaw: [[.26, -.12, .56, -.135, .100, .075, .100, .080], [.54, -.135, .84, -.125, .068, .048, .070, .055]],
    eye: [.46, .055, .054, 80], ear: [.10, .17, .070], lip: [.76, -.105, -.11], pad: [-.030, .028] },
  elephant: { skull: [[.02, .02, .36, .04, .400, .350, .330, .330], [.34, .0, .70, -.02, .330, .250, .310, .240], [.66, -.02, 1.0, -.02, .240, .190, .225, .180], [.45, -.12, .75, -.12, .220, .150, .130, .100, .170]], jaw: [[.40, -.26, .66, -.36, .190, .120, .180, .100], [.64, -.36, .88, -.37, .110, .060, .095, .050]],
    eye: [.46, .0, .026, 68], ear: [.24, -.06, .30] },
  rhino: { skull: [[.03, .02, .36, .0, .165, .160, .150, .165], [.34, .0, .66, -.03, .150, .130, .150, .120], [.62, -.03, .92, -.07, .130, .115, .118, .120]], jaw: [[.12, -.11, .48, -.15, .130, .090, .115, .100], [.46, -.15, .84, -.15, .085, .065, .095, .090]],
    eye: [.46, .02, .021, 74], ear: [.02, .13, .11], lip: [.60, -.12, -.15], nostril: [.93, -.02, .030, 58] },
  camel: { skull: [[.08, .02, .36, .03, .150, .150, .130, .150], [.34, .03, .68, -.01, .135, .100, .125, .085], [.64, -.015, .92, -.05, .100, .092, .085, .085], [.16, -.07, .42, -.09, .125, .090, .095, .075]], jaw: [[.40, -.10, .90, -.125, .072, .060, .066, .064]],
    eye: [.36, .09, .031, 70], ear: [.08, .13, .11], lip: [.64, -.085, -.11], nostril: [.95, .02, .024, 46] },
  koala: { skull: [[.16, .06, .44, .08, .300, .300, .330, .345], [.42, .02, .62, -.01, .260, .200, .290, .215], [.56, -.06, .74, -.09, .170, .135, .175, .150], [.34, -.08, .52, -.11, .160, .140, .100, .090, .190]], jaw: [[.30, -.17, .54, -.20, .130, .105, .190, .150], [.52, -.20, .70, -.205, .090, .068, .115, .092]],
    eye: [.60, .085, .027, 34], ear: [.26, .26, .25], lip: [.56, -.165, -.172], lipEnd: .70, pad: [.045, .098, .66, 1.18] },
  alpaca: { skull: [[.08, .035, .34, .05, .185, .185, .190, .205], [.32, .035, .62, -.005, .155, .112, .170, .112], [.58, -.015, .90, -.045, .112, .100, .104, .102], [.16, -.06, .44, -.08, .150, .120, .165, .125]], jaw: [[.38, -.105, .88, -.125, .086, .068, .090, .078]],
    eye: [.40, .075, .040, 62], ear: [.10, .16, .135], lip: [.62, -.09, -.11], nostril: [.94, .01, .024, 40] },
  llama: { skull: [[.08, .02, .36, .04, .165, .165, .155, .175], [.34, .03, .68, -.01, .145, .106, .145, .098], [.64, -.015, .92, -.045, .106, .096, .094, .094], [.16, -.07, .44, -.085, .135, .105, .130, .100]], jaw: [[.40, -.105, .90, -.125, .078, .062, .076, .070]],
    eye: [.38, .08, .036, 66], ear: [.08, .14, .125], lip: [.62, -.088, -.11], nostril: [.95, .015, .024, 44] },
  moose: { skull: [[.06, .0, .34, .0, .125, .135, .125, .145], [.32, .0, .66, -.01, .125, .110, .120, .090], [.62, -.01, .92, -.05, .115, .122, .095, .108], [.16, -.07, .40, -.09, .120, .090, .090, .075]], jaw: [[.38, -.11, .82, -.135, .070, .050, .066, .056]],
    eye: [.32, .06, .030, 74], ear: [.08, .08, .115], lip: [.68, -.10, -.13], nostril: [.95, -.03, .036, 58] },
  hippo: { skull: [[.04, .02, .34, .03, .190, .180, .200, .190], [.32, .0, .64, -.02, .170, .170, .180, .195], [.62, -.02, .87, -.03, .180, .185, .200, .250]], jaw: [[.10, -.15, .46, -.19, .170, .130, .180, .180], [.44, -.20, .85, -.19, .125, .125, .180, .235]],
    eye: [.34, .15, .028, 58], ear: [.04, .15, .13], lip: [.42, -.12, -.125], nostril: [.90, .06, .030, 24] },
  roo: { skull: [[.08, .0, .38, .015, .175, .170, .155, .160], [.36, .01, .70, -.015, .155, .112, .142, .096], [.66, -.015, .93, -.040, .112, .090, .096, .088], [.18, -.07, .42, -.09, .130, .090, .100, .080]], jaw: [[.40, -.115, .87, -.11, .076, .048, .070, .058]],
    eye: [.42, .055, .042, 68], ear: [.08, .14, .09], lip: [.66, -.085, -.095], pad: [.0, .050] },
  ape: { skull: [[.18, .16, .48, .16, .330, .300, .310, .280], [.48, .02, .64, .0, .210, .175, .225, .195], [.58, -.10, .82, -.13, .175, .140, .180, .158], [.66, .150, .71, .150, .048, .044, .190, .180, 0, .03]], jaw: [[.40, -.16, .62, -.23, .170, .110, .185, .150], [.60, -.23, .80, -.235, .100, .078, .140, .122]],
    eye: [.45, .080, .034, 6, .088], ear: [.38, .08, .28], lip: [.66, -.17, -.18], lipEnd: .78, nostril: [.90, -.045, .024, 16] },
  monkey: { skull: [[.16, .13, .48, .14, .310, .285, .290, .270], [.46, .02, .62, .0, .200, .165, .205, .175], [.56, -.08, .74, -.10, .150, .118, .150, .125], [.62, .135, .67, .135, .040, .036, .165, .155, 0, .03]], jaw: [[.36, -.13, .58, -.18, .150, .100, .165, .130], [.56, -.18, .73, -.185, .088, .066, .118, .098]],
    eye: [.42, .070, .036, 8, .092], ear: [.34, .06, .27], lip: [.60, -.13, -.14], lipEnd: .71, nostril: [.84, -.045, .018, 14] },
  baboon: { skull: [[.12, .10, .40, .12, .250, .235, .225, .220], [.40, .02, .60, .0, .185, .150, .170, .125], [.56, -.03, .93, -.045, .135, .115, .108, .104], [.50, .130, .55, .130, .042, .038, .155, .145, 0, .03]], jaw: [[.26, -.11, .52, -.15, .130, .095, .145, .105], [.50, -.15, .88, -.150, .085, .062, .094, .082]],
    eye: [.34, .085, .034, 10, .088], ear: [.26, .05, .22], lip: [.60, -.10, -.115], nostril: [.97, -.005, .024, 18] },
  aardvark: { skull: [[.04, .0, .28, .0, .115, .105, .105, .095], [.26, .0, .62, -.02, .100, .076, .088, .066], [.60, -.02, .95, -.045, .076, .060, .064, .060]], jaw: [[.10, -.05, .60, -.07, .065, .040, .060, .045], [.58, -.07, .90, -.085, .038, .028, .042, .034]],
    eye: [.34, .030, .018, 70], ear: [.05, .08, .06], disc: .066 },
  capy: { skull: [[.06, .0, .40, .02, .190, .190, .165, .170], [.38, .01, .74, -.01, .180, .165, .160, .138], [.70, -.02, .92, -.03, .160, .142, .134, .124], [.18, -.08, .44, -.10, .140, .120, .100, .090]], jaw: [[.40, -.12, .80, -.135, .095, .070, .095, .078]],
    eye: [.38, .100, .026, 74], ear: [.08, .14, .12], lip: [.72, -.11, -.12], nostril: [.97, .03, .022, 34] },
  anteater: { skull: [[.02, .0, .22, .0, .080, .072, .072, .066], [.20, .0, .60, -.012, .068, .046, .060, .042], [.58, -.012, .985, -.045, .046, .026, .042, .026]], jaw: [[.06, -.035, .55, -.040, .045, .026, .045, .030], [.53, -.040, .96, -.058, .025, .016, .028, .018]],
    eye: [.27, .016, .013, 70], ear: [.06, .05, .07], pad: [-.045, .022] },
};

class Flesh {
  constructor() { this.s = []; this.g = []; this.meta = []; this.claws = []; this.runs = []; }
  // k: how softly it melts into what is there already · op -1 carves
  group(k, zone, chain, op = 1) { this.g.push({ k: Math.max(k, 1e-6), zone, chain, op }); return this; }
  // from a to b: half depth, half width and place along the chain of bones, at each end
  seg(a, b, ra, rb, wa, wb, ua = 0, ub = ua, ta = 0, tb = 1) {
    const d = b.clone().sub(a), l2 = d.lengthSq();
    const len = Math.sqrt(l2), m = len > 1e-7 ? clamp((rb - ra) / len, -.94, .94) : 0; // slope: a true cone between two balls, so no rings show
    this.s.push(a.x, a.y, a.z, d.x, d.y, d.z, l2 > 1e-14 ? 1 / l2 : 0, ra, rb - ra, ra / wa, rb / wb - ra / wa, len > 1e-7 && Math.abs(m) > .015 ? m / Math.sqrt(1 - m * m) / len : 0);
    this.meta.push({ g: this.g.length - 1, ua, ub, ta, tb });
    this.runs.push([this.g.length - 1, [{ p: a, r: ra, w: wa, u: ua, t: ta }, { p: b, r: rb, w: wb, u: ub, t: tb }]]);
    return this;
  }
  // one run of pieces through points { p, r, w, u, t }, smoothed between them
  tube(pts, cuts = 2) {
    const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), out = [];
    pts.forEach((b, i) => {
      if (i === pts.length - 1) return out.push(b);
      const a = pts[i - 1] || b, c = pts[i + 1], d = pts[i + 2] || c;
      for (let n = 0; n < cuts; n++) { const t = n / cuts, f = (k) => cr(a[k], b[k], c[k], d[k], t); out.push({ p: b.straight ? b.p.clone().lerp(c.p, t) : V(cr(a.p.x, b.p.x, c.p.x, d.p.x, t), cr(a.p.y, b.p.y, c.p.y, d.p.y, t), cr(a.p.z, b.p.z, c.p.z, d.p.z, t)), r: f('r'), w: f('w'), u: mix(b.u, c.u, t), t: mix(b.t || 0, c.t || 0, t) }); }
    });
    const had = this.runs.length; for (let i = 1; i < out.length; i++) { const a = out[i - 1], b = out[i]; this.seg(a.p, b.p, a.r, b.r, a.w, b.w, a.u, b.u, a.t, b.t); }
    this.runs.length = had; this.runs.push([this.g.length - 1, pts]);
    return this;
  }
}
const AXIS = ['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Neck3', 'Head'];
const FORE = ['Chest', 'Shoulder', 'UpperArm', 'Forearm', 'Hand', 'Fingers'], HIND = ['Hips', 'Thigh', 'Shin', 'Foot', 'Toes'];
const limbU = (g) => { const j = Math.floor(g), t = g - j, b = .3; return j + (t < b ? -.5 * (1 - t / b) : t > 1 - b ? .5 * (1 - (1 - t) / b) : 0); };

function fleshOut(s, J) {
  const F = new Flesh(), h = s.h, fr = J.frame, [cd, cw] = s.chest, [wd, ww] = s.waist, [rd, rw] = s.rump, both = [['_L', 1], ['_R', -1]];
  const R2 = rd / 2, W2 = wd / 2, C2 = cd / 2, mus = s.muscle || 1;
  // trunk and neck
  const uq = (q) => q < .05 ? 0 : q < .27 ? (q - .05) / .44 : q < .53 ? .5 + (q - .27) / .26 : q < .78 ? 1.5 + (q - .53) / .25 : 2.5 + (q - .78) / .28;
  const back = rd / s.body, sec = [[-.30 * back, .52 * R2, .50 * rw / 2], [-.15 * back, .85 * R2, .85 * rw / 2], [.05, R2, .98 * rw / 2], [.30, W2, ww / 2], [.56, mix(W2, C2, .62), Math.max(cw, ww) / 2], [.80, C2, cw / 2], [.98, .86 * C2, .80 * cw / 2]]
    .map(([q, r, w]) => ({ p: fr(q, mix(R2, C2, clamp(q, 0, 1)) - r - (q < 0 ? .10 * rd * (-q / (.30 * back)) : 0)), r: r * h, w: w * h, u: uq(q), t: q }));
  const [n0, n1, m0, m1] = s.nk;
  // a neck thicker than the head hangs below and behind it, clear of the eyes, so that it never swallows the face
  const face = HEADS[s.skull], brow = (J.reach(face.eye[0]) - face.eye[2] * 1.4 - .05) * J.hl;
  [['neck1', 0, 3.5], ['neck2', .40, 4.5], ['neck3', .74, 5.5], ['head', 1, 6.5]].forEach(([j, t, u]) => { const r = mix(n0, n1, t) * h; sec.push({ p: J[j].clone().addScaledVector(J.hy, -Math.max(0, r - face.skull[0][4] * J.hl * .92) * t * t).addScaledVector(J.hz, -Math.max(0, r - brow) * t * t), r, w: r * mix(m0, m1, t), u, t: 1.1 + t }); });
  F.group(.03 * h, 'body', AXIS).tube(sec, 3);
  for (const [q, up, r, w] of s.humps || []) { const top = mix(R2, C2, q); F.group(.09 * h, 'hump', AXIS).seg(fr(q, top - r * .8), fr(q, top + up - r * .62), r * h, r * .62 * h, w * h, w * .5 * h, uq(q), uq(q), q, q); }
  // shoulder, upper arm, haunch
  for (const [k, sg] of both) {
    const x = (p) => V(p.x * sg, p.y, p.z), arm = LEGS[s.foot].arm, fore = FORE.map((n, i) => i ? n + k : n), hind = HIND.map((n, i) => i ? n + k : n);
    const S = J['shoulder' + k], E = J['elbow' + k], H = J['hip' + k], N = J['knee' + k];
    F.group(.05 * h, 'shoulder', fore).seg(x(fr.chest(-.12, .20 * cd, cw * .29)), S.clone(), .22 * cd * h, .20 * cd * h, .17 * cw * h * mus, .17 * cw * h * mus, 1, 1.35);
    if (!arm) F.group(.04 * h, 'upperarm', fore).seg(S.clone().lerp(E, .1), E.clone(), .20 * cd * h, .15 * cd * h * mus, .17 * cw * h * mus, .15 * cw * h * mus, 1.8, 2.3);
    F.group(.06 * h, 'haunch', hind).seg(x(fr(.06, .22 * rd, rw * .23)), H.clone(), .27 * rd * h, .32 * rd * h, .22 * rw * h, .25 * rw * h, 0, .5);
    F.group(.06 * h, 'thigh', hind).seg(H.clone().add(V(0, 0, -.02 * h)), H.clone().lerp(N, .88).add(V(0, 0, -.015 * h)), .36 * rd * h, .175 * rd * h, .25 * rw * h * mus, .175 * rw * h * mus, .8, 1.3);
    F.group(.06 * h, 'thigh', hind).seg(x(fr(-.17 * back, .02, rw * .20)), H.clone().lerp(N, .62).add(V(0, 0, -.26 * rd * h)), .20 * rd * h, .13 * rd * h, .19 * rw * h, .15 * rw * h, .4, 1.1);
    if (s.udder) { const u = s.udder; F.group(.05 * h, 'udder', ['Hips', 'Spine1']).seg(x(fr(.16, -R2 - .010, .045)), x(fr(.05, -R2 + .005, .050)), .085 * u * h, .095 * u * h, .070 * u * h, .075 * u * h, 0, .3); for (const q of [.17, .06]) F.group(.012 * h, 'udder', ['Hips', 'Spine1']).seg(x(fr(q, -R2 - .070 * u, .052 * u)), x(fr(q, -R2 - .125 * u, .058 * u)), .014 * u * h, .011 * u * h, .014 * u * h, .011 * u * h, 0, 0); }
    F.group(.05 * h, 'body', ['Hips', 'Tail1']).seg(J.tail1.clone().add(V(0, -.02 * h, .06 * h)), J.tail1.clone().lerp(J.tail2, .12), (s.tailFur ? s.tailFur[0] : .03) * 1.25 * h, (s.tailFur ? s.tailFur[0] : .02) * 1.02 * h, (s.tailFur ? s.tailFur[0] : .03) * 1.25 * h * (s.tailFlat || 1), (s.tailFur ? s.tailFur[0] : .02) * 1.02 * h * (s.tailFlat || 1), 0, .5);
    // legs, joint by joint
    const table = LEG_FLESH[s.foot], [upT, loT] = s.limb || [1, 1];
    for (const [side, names, joints] of [['f', fore, ['blade', 'blade', 'shoulder', 'elbow', 'wrist', 'knuckle', 'finger']], ['b', hind, ['hip', 'hip', 'knee', 'hock', 'ball', 'toe']]]) {
      const at = (g) => { const j = Math.floor(g); return J[joints[j] + k].clone().lerp(J[joints[j + 1] + k], g - j); }, low = side === 'f' ? 4 : 3;
      const pts = table[side].map(([g, r, w]) => { const f = mix(upT, loT, clamp(g - low + 1.1, 0, 1)) * h; return { p: at(g), r: r * f, w: w * f, u: limbU(g), t: g - low, straight: true }; });
      F.group(.035 * h, side === 'f' ? 'foreleg' : 'hindleg', names).tube(pts, 1);
      if (side === 'b') { // the point of the hock, or the heel
        const A = J['hock' + k], flat = s.foot === 'flat' || s.foot === 'small' || s.foot === 'knuckle' || s.foot === 'hand', b = (flat ? .040 : .020) * loT * h;
        if (s.foot !== 'pillar') F.group(.03 * h, 'hindleg', names).seg(A.clone().add(V(0, (flat ? -.02 : .035) * h * loT, (flat ? -.02 : -.036) * h * loT)), A.clone().add(V(0, -.02 * h, -.004 * h)), b, b, b * .85, b * .9, 3, 3, 0, 0);
      }
      const toe = (table.toes || {})[side];
      if (toe) {
        const [n0, r0, gap] = toe, n = s.toeCount || n0, K = J[(side === 'f' ? 'knuckle' : 'ball') + k], T = J[(side === 'f' ? 'finger' : 'toe') + k], r = r0 * loT * (s.feet || 1) * h, wide = gap * loT * (s.feet || 1) * h, u = side === 'f' ? 5 : 4;
        for (let i = 0; i < n; i++) {
          const c = i - (n - 1) / 2, ox = c * wide, back = Math.abs(c) * wide * .42;
          const a = V(K.x + ox * .72, arm && side === 'f' ? K.y : Math.max(K.y * .9, r), K.z), b = V(T.x + ox * 1.05, arm && side === 'f' ? T.y : r * .92, T.z - Math.sign(T.z - K.z) * (r + back));
          F.group(r * .7, 'toes', names).seg(a, a.clone().lerp(b, .5).add(V(0, r * .35, 0)), r * .95, r * 1.05, r * .86, r * .9, u - .5, u, 0, .5); F.claws.push({ p: b.clone(), r, bone: names[u] });
          F.seg(a.clone().lerp(b, .5).add(V(0, r * .35, 0)), b, r * 1.05, r * .92, r * .9, r * .84, u, u, .5, 1);
        }
      }
    }
  }
  // loose skin under the throat
  if (s.dewlap) { const d = s.dewlap; F.group(.05 * h, 'dewlap', AXIS).seg(J.neck3.clone().add(V(0, -n1 * h * .9, -.02 * h)), fr.chest(.10, -.34 * cd), .05 * h * d, .11 * h * d, .018 * h, .030 * h, 5.3, 3.1); }
  // toenails of a pillar foot
  if (s.nails) { F.nails = []; for (const [k] of both) for (const [bone, a, b] of [['Fingers', 'knuckle', 'finger'], ['Toes', 'ball', 'toe']]) { const f = (s.limb || [1, 1])[1] * h, c = J[a + k].clone().lerp(J[b + k], .6), R = .100 * f * (bone === 'Toes' ? .94 : 1), n = s.nailCount || 4; for (let i = 0; i < n; i++) { const g = (i - (n - 1) / 2) * (n > 3 ? .52 : .72), d = V(Math.sin(g), 0, Math.cos(g)); F.nails.push([V(c.x, .030 * f, c.z).addScaledVector(d, R * .99), .024 * f * (n > 3 ? 1 : 1.35), bone + k, d.toArray()]); } } }
  // an elephant's trunk
  if (s.trunk) {
    const r = [.205, .185, .150, .118, .092, .074, .066].map((x) => x * J.hl * (s.trunkFat || 1)), pts = [{ p: J.inHead(0, .01, .66), r: r[0], w: r[0], u: 0, t: 0 }];
    for (let i = 1; i <= 6; i++) pts.push({ p: J['trunk' + i].clone(), r: r[i], w: r[i] * .96, u: Math.min(5, i - .5), t: i / 6 });
    F.group(.03 * h, 'trunk', ['Head', 'Trunk1', 'Trunk2', 'Trunk3', 'Trunk4', 'Trunk5']).tube(pts, 3);
  }
  // the head
  const head = HEADS[s.skull], hl = J.hl;
  for (const [part, chain, zone] of [['skull', ['Head'], 'head'], ['jaw', ['Head', 'Jaw'], 'jaw']])
    for (const [z0, y0, z1, y1, r0, r1, w0, w1, x0 = 0, k = .055] of head[part])
      for (const sg of x0 ? [1, -1] : [1]) F.group(k * hl, zone, chain).seg(J.inHead(x0 * sg, y0, z0), J.inHead(x0 * sg, y1, z1), r0 * hl, r1 * hl, w0 * hl, w1 * hl, part === 'jaw' ? clamp((z0 - .15) * 4, 0, 1) : 0, part === 'jaw' ? 1 : 0, z0, z1);
  return F;
}

/* Turns the pieces into a mesh. Only the left half is worked out; the right is its mirror image.
   spots: balls of space (head, paws) that get a finer mesh. slim: { y, v }, a finer mesh of cells v for all that is lower than y.
   relief: wool or wrinkles laid on top.
   What stands in here runs a hundred thousand times for one animal, so it keeps to plain numbers and fixed arrays,
   and to small functions: a browser gets up to speed much sooner on those. */
const ZONES = ['body', 'hump', 'shoulder', 'upperarm', 'haunch', 'thigh', 'udder', 'foreleg', 'hindleg', 'toes', 'dewlap', 'trunk', 'head', 'jaw', 'tail'];
const EDGES = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7]); // the 12 edges of a cell, by their corners
function growSkin(h, names, F, v0, spots, relief, slim = null) {
  const N = F.meta.length, S = new Float64Array(F.s), floor = .006 * h, G = Int32Array.from(F.meta, (m) => m.g), K = Float64Array.from(F.g, (g) => g.k), OP = Int8Array.from(F.g, (g) => g.op), ZN = Uint8Array.from(F.g, (g) => ZONES.indexOf(g.zone)), JAW = ZONES.indexOf('jaw');
  const UT = Float64Array.from(F.meta.flatMap((m) => [m.ua, m.ub, m.ta, m.tb])), gD = new Float64Array(F.g.length), gI = new Int32Array(F.g.length), gH = new Float64Array(F.g.length), wB = new Int32Array(64), wW = new Float64Array(64);
  const id = Object.fromEntries(names.map((n, i) => [n, i])), other = Int32Array.from(names, (n) => id[n.endsWith('_L') ? n.slice(0, -1) + 'R' : n.endsWith('_R') ? n.slice(0, -1) + 'L' : n]), chains = F.g.map((g) => Int32Array.from(g.chain, (n) => id[n]));
  let hh = 0;
  const dist = (i, x, y, z) => {
    const o = i * 12, px = x - S[o], py = y - S[o + 1], pz = z - S[o + 2], dx = S[o + 3], dy = S[o + 4], dz = S[o + 5], f = S[o + 11];
    let t = (px * dx + py * dy + pz * dz) * S[o + 6];
    if (f) { const s = S[o + 9] + S[o + 10] * (t < 0 ? 0 : t > 1 ? 1 : t), a = (px - dx * t) * s, b = py - dy * t, c = pz - dz * t; t += Math.sqrt(a * a + b * b + c * c) * f; }
    t = t < 0 ? 0 : t > 1 ? 1 : t; hh = t;
    const s = S[o + 9] + S[o + 10] * t, a = (px - dx * t) * s, b = py - dy * t, c = pz - dz * t, q = b * b + c * c, m = Math.sqrt(a * a + q);
    return m > 1e-9 ? (m - S[o + 7] - S[o + 8] * t) * m / Math.sqrt(a * a * s * s + q) : -(S[o + 7] + S[o + 8] * t) / Math.max(1, s);
  };
  const join = (d, e, g) => {
    const k = K[g];
    if (OP[g] > 0) { const w = k - Math.abs(d - e), m = d < e ? d : e; return w > 0 ? m - w * w / (4 * k) : m; }
    const b = -e, w = k - Math.abs(d - b), m = d > b ? d : b; return w > 0 ? m + w * w / (4 * k) : m;
  };
  const ground = (d, y) => { if (y > floor * 4 && d > -floor) return d; const w = floor - Math.abs(d + y), m = d > -y ? d : -y; return w > 0 ? m + w * w / (4 * floor) : m; };
  const field = (list, x, y, z, many = list.length) => {
    let d = 1e3, e = 1e3, g = -1;
    for (let n = 0; n < many; n++) { const i = list[n], gi = G[i]; if (gi !== g) { if (g >= 0) d = join(d, e, g); g = gi; e = 1e3; } const t = dist(i, x, y, z); if (t < e) e = t; }
    if (g >= 0) d = join(d, e, g);
    return ground(d, y);
  };
  const all = Array.from({ length: N }, (_, i) => i), chunks = []; let total = 0;

  // one box of space at a time, with cells of size v; wanted(x, y, z, r): whether anything within r of that place belongs to this box
  let v = v0, wanted = null, i0 = 0, j0 = 0, k0 = 0, NX = 0, NY = 0, NZ = 0, NXY = 0, D = null, C = null, active = [], P = [], L = [], Q = [];
  // the field is worked out only near the skin: blocks are halved until they are 2 cells wide, each with just the pieces that can matter in it;
  // further off all that counts is which side of the skin a place is on
  const T = new Float64Array(N), E = new Float64Array(F.g.length), own = new Int32Array(N);
  const visit = (a, b, c, size, list) => {
    if (a >= NX || b >= NY || c >= NZ) return;
    const r = (size - 1) / 2, x = (i0 + a + r) * v, y = (j0 + b + r) * v, z = (k0 + c + r) * v, wide = r * 1.733 * v, reach = (wide + v) * 1.6, slack = 3 * wide;
    if (!wanted(x, y, z, wide + 2 * v)) return;
    let d = 1e3, e = 1e3, g = -1;
    for (let n = 0; n < list.length; n++) { const i = list[n], gi = G[i]; if (gi !== g) { if (g >= 0) { d = join(d, e, g); E[g] = e; } g = gi; e = 1e3; } const t = T[i] = dist(i, x, y, z); if (t < e) e = t; }
    if (g >= 0) { d = join(d, e, g); E[g] = e; }
    const low = ground(d, y); if (low > reach) return;
    const ie = Math.min(NX, a + size), je = Math.min(NY, b + size), ke = Math.min(NZ, c + size);
    if (low < -reach) { for (let k = c; k < ke; k++) for (let j = b; j < je; j++) for (let i = a, o = a + NX * j + NXY * k; i < ie; i++) D[o++] = -1.8 * v; return; }
    if (size > 2) { // a piece much further off than another of its group, or a group much further off than the rest, has no say in here
      const near = [], s = size / 2;
      for (let n = 0; n < list.length; n++) { const i = list[n], gi = G[i]; if (T[i] < E[gi] + slack && E[gi] < d + 2 * K[gi] + slack) near.push(i); }
      for (let n = 0; n < 8; n++) visit(a + (n & 1) * s, b + (n >> 1 & 1) * s, c + (n >> 2) * s, s, near); return;
    }
    let m = 0; for (let n = 0; n < list.length; n++) { const i = list[n], gi = G[i]; if (T[i] < E[gi] + slack && E[gi] < d + K[gi] + slack) own[m++] = i; }
    active.push([a, b, c, ie, je, ke, list]);
    for (let k = c; k < ke; k++) for (let j = b; j < je; j++) for (let i = a, o = a + NX * j + NXY * k; i < ie; i++) D[o++] = field(own, (i0 + i) * v, (j0 + j) * v, (k0 + k) * v, m);
  };
  // one point in every cell that the skin runs through, drawn onto it along the slope there
  const c = new Float64Array(8);
  const point = (i, j, k, q, list) => {
    const r = q + NXY; c[0] = D[q]; c[1] = D[q + 1]; c[2] = D[q + NX]; c[3] = D[q + NX + 1]; c[4] = D[r]; c[5] = D[r + 1]; c[6] = D[r + NX]; c[7] = D[r + NX + 1];
    let x = 0, y = 0, z = 0, n = 0;
    for (let e = 0; e < 24; e += 2) { const a = EDGES[e], b = EDGES[e + 1]; if ((c[a] < 0) === (c[b] < 0)) continue; const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    x /= n; y /= n; z /= n; const X = 1 - x, Y = 1 - y, Z = 1 - z;
    const gx = ((c[1] - c[0]) * Y + (c[3] - c[2]) * y) * Z + ((c[5] - c[4]) * Y + (c[7] - c[6]) * y) * z, gy = ((c[2] - c[0]) * X + (c[3] - c[1]) * x) * Z + ((c[6] - c[4]) * X + (c[7] - c[5]) * x) * z, gz = ((c[4] - c[0]) * X + (c[5] - c[1]) * x) * Y + ((c[6] - c[2]) * X + (c[7] - c[3]) * x) * y;
    const at = ((c[0] * X + c[1] * x) * Y + (c[2] * X + c[3] * x) * y) * Z + ((c[4] * X + c[5] * x) * Y + (c[6] * X + c[7] * x) * y) * z, g2 = gx * gx + gy * gy + gz * gz || 1, t = at / g2, gl = Math.sqrt(g2);
    C[q] = L.length; P.push(Math.max(0, (i0 + i + x - gx * t) * v), (j0 + j + y - gy * t) * v, (k0 + k + z - gz * t) * v, gx / gl, gy / gl, gz / gl); L.push(list);
  };
  const points = (B) => {
    const i1 = Math.min(B[3], NX - 1), j1 = Math.min(B[4], NY - 1), k1 = Math.min(B[5], NZ - 1), list = B[6];
    for (let k = B[2]; k < k1; k++) for (let j = B[1]; j < j1; j++) for (let i = B[0], q = i + NX * j + NXY * k; i < i1; i++, q++) {
      const s = D[q] < 0, r = q + NXY; if ((D[q + 1] < 0) !== s || (D[q + NX] < 0) !== s || (D[q + NX + 1] < 0) !== s || (D[r] < 0) !== s || (D[r + 1] < 0) !== s || (D[r + NX] < 0) !== s || (D[r + NX + 1] < 0) !== s) point(i, j, k, q, list);
    }
  };
  // four neighbouring points make a face; -1 - n stands for the mirror image of point n, and point 0 for none
  const quad = (a, b, c, d, flip, twice) => {
    if (!a || !b || !c || !d || a === -1 || b === -1 || d === -1) return;
    const A = (a < 0 ? -1 - a : a) * 6, B = (b < 0 ? -1 - b : b) * 6, E = c * 6, H = (d < 0 ? -1 - d : d) * 6; if (!wanted((P[A] + P[B] + P[E] + P[H]) / 4, (P[A + 1] + P[B + 1] + P[E + 1] + P[H + 1]) / 4, (P[A + 2] + P[B + 2] + P[E + 2] + P[H + 2]) / 4, 0)) return;
    if (flip) { Q.push(d, c, b, a); if (twice) Q.push(-1 - a, -1 - b, -1 - c, -1 - d); } else { Q.push(a, b, c, d); if (twice) Q.push(-1 - d, -1 - c, -1 - b, -1 - a); }
  };
  const faces = (B) => {
    const i1 = Math.min(B[3], NX - 1), j1 = Math.min(B[4], NY - 1), k1 = Math.min(B[5], NZ - 1);
    for (let k = Math.max(1, B[2]); k < k1; k++) for (let j = Math.max(1, B[1]); j < j1; j++) for (let i = B[0], q = i + NX * j + NXY * k; i < i1; i++, q++) {
      const a = D[q] < 0;
      if (a !== (D[q + 1] < 0)) quad(C[q - NX - NXY], C[q - NXY], C[q], C[q - NX], !a, true);
      if (!i && i0) continue;
      if (a !== (D[q + NX] < 0)) { if (i) quad(C[q - 1 - NXY], C[q - 1], C[q], C[q - NXY], !a, true); else quad(-1 - C[q - NXY], -1 - C[q], C[q], C[q - NXY], !a, false); }
      if (a !== (D[q + NXY] < 0)) { if (i) quad(C[q - 1 - NX], C[q - NX], C[q], C[q - 1], !a, true); else quad(-1 - C[q - NX], C[q - NX], C[q], -1 - C[q], !a, false); }
    }
  };
  // which bones a point follows and what it is part of: every piece near it pulls, the nearest the most
  let many = 0, zn = 0, tn = 0; const pull = (b, w) => { for (let e = 0; e < many; e++) if (wB[e] === b) { wW[e] += w; return; } wB[many] = b; wW[many++] = w; };
  const hang = (list, x, y, z, si, sw, s, s2) => {
    let near = 0, g = -1, d0 = 1e3, best = 0;
    for (let m = 0; m < list.length; m++) { const i = list[m], gi = G[i]; if (gi !== g) { g = gi; gD[near] = 1e3; near++; } const t = dist(i, x, y, z); if (t < gD[near - 1]) { gD[near - 1] = t; gI[near - 1] = i; gH[near - 1] = hh; } }
    for (let m = 0; m < near; m++) if (OP[G[gI[m]]] > 0 && gD[m] < d0) { d0 = gD[m]; best = m; }
    const u = gI[best] * 4; zn = ZN[G[gI[best]]]; tn = UT[u + 2] + (UT[u + 3] - UT[u + 2]) * gH[best];
    for (let m = 0; m < near; m++) if (ZN[G[gI[m]]] === JAW) { gD[m] -= .5 * K[G[gI[m]]]; if (gD[m] < d0) d0 = gD[m]; } // the chin goes with the jaw
    many = 0;
    for (let m = 0; m < near; m++) {
      const i = gI[m], gi = G[i], far = (gD[m] - d0) / Math.max(.5 * K[gi], .005 * h); if (OP[gi] < 0 || far > 3.9) continue;
      const w = Math.exp(-far), ch = chains[gi], u = Math.min(ch.length - 1, Math.max(0, UT[i * 4] + (UT[i * 4 + 1] - UT[i * 4]) * gH[m])), a = Math.floor(u), f = u - a; pull(ch[a], w * (1 - f)); if (f > 0) pull(ch[a + 1], w * f);
    }
    let sum = 0; // the four that pull hardest, for the point and for its mirror image
    for (let e = 0; e < 4 && e < many; e++) { let b = e; for (let m = e + 1; m < many; m++) if (wW[m] > wW[b]) b = m; const w = wW[b], k = wB[b]; wW[b] = wW[e]; wB[b] = wB[e]; wW[e] = w; si[s + e] = k; si[s2 + e] = other[k]; sw[s + e] = sw[s2 + e] = w; sum += w; }
    for (let e = 0; e < 4; e++) sw[s + e] = sw[s2 + e] /= sum;
  };
  const place = (n, M, from, list, o) => {
    let x = P[from], y = P[from + 1], z = P[from + 2]; const nx = P[from + 3], ny = P[from + 4], nz = P[from + 5], p = n * 3, p2 = (n + M) * 3;
    hang(list, x, y, z, o.si, o.sw, n * 4, (n + M) * 4); o.zone[n] = o.zone[n + M] = zn; o.along[n] = o.along[n + M] = tn;
    if (relief) { const a = relief(x, y, z, ZONES[zn]); x = Math.max(0, x + nx * a); y += ny * a; z += nz * a; }
    o.pos[p] = x; o.pos[p2] = -x; o.pos[p + 1] = o.pos[p2 + 1] = y; o.pos[p + 2] = o.pos[p2 + 2] = z;
    if (!relief) { o.nor[p] = nx; o.nor[p2] = -nx; o.nor[p + 1] = o.nor[p2 + 1] = ny; o.nor[p + 2] = o.nor[p2 + 2] = nz; }
  };
  const apart = (pos, a, b) => (pos[a * 3] - pos[b * 3]) ** 2 + (pos[a * 3 + 1] - pos[b * 3 + 1]) ** 2 + (pos[a * 3 + 2] - pos[b * 3 + 2]) ** 2;
  const face = (o, w, a, b, c, d) => { // two triangles, split along the shorter way across; wool and wrinkles take their slopes from here
    if (relief) { const p = o.pos, n = o.nor, A = a * 3, B = b * 3, E = c * 3, H = d * 3, ux = p[E] - p[A], uy = p[E + 1] - p[A + 1], uz = p[E + 2] - p[A + 2], vx = p[H] - p[B], vy = p[H + 1] - p[B + 1], vz = p[H + 2] - p[B + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; n[A] += nx; n[A + 1] += ny; n[A + 2] += nz; n[B] += nx; n[B + 1] += ny; n[B + 2] += nz; n[E] += nx; n[E + 1] += ny; n[E + 2] += nz; n[H] += nx; n[H + 1] += ny; n[H + 2] += nz; }
    const I = o.idx; a += total; b += total; c += total; d += total;
    if (apart(o.pos, a - total, c - total) <= apart(o.pos, b - total, d - total)) { I[w] = a; I[w + 1] = b; I[w + 2] = c; I[w + 3] = a; I[w + 4] = c; I[w + 5] = d; } else { I[w] = b; I[w + 1] = c; I[w + 2] = d; I[w + 3] = b; I[w + 4] = d; I[w + 5] = a; }
  };
  const region = (min, max, size, want) => {
    v = size; wanted = want; i0 = Math.max(0, Math.floor(min.x / v) - 1); j0 = Math.floor(min.y / v) - 1; k0 = Math.floor(min.z / v) - 1;
    NX = Math.ceil(max.x / v) + 2 - i0; NY = Math.ceil(max.y / v) + 2 - j0; NZ = Math.ceil(max.z / v) + 2 - k0; NXY = NX * NY;
    D = new Float32Array(NXY * NZ).fill(1.8 * v); C = new Int32Array(NXY * NZ); active = []; P = [.5, .5, .5, .5, .5, .5]; L = [all]; Q = [];
    for (let k = 0; k < NZ; k += 32) for (let j = 0; j < NY; j += 32) for (let i = 0; i < NX; i += 32) visit(i, j, k, 32, all);
    active.forEach(points); active.forEach(faces);
    // only the points in use, left and right
    const no = new Int32Array(L.length).fill(-1), order = []; for (let n = 0; n < Q.length; n++) { const i = Q[n] < 0 ? -1 - Q[n] : Q[n]; if (no[i] < 0) { no[i] = order.length; order.push(i); } }
    const M = order.length, o = { pos: new Float32Array(M * 6), nor: new Float32Array(M * 6), si: new Uint16Array(M * 8), sw: new Float32Array(M * 8), zone: new Uint8Array(M * 2), along: new Float32Array(M * 2), idx: new Uint32Array(Q.length / 4 * 6) }, at = (i) => (i < 0 ? no[-1 - i] + M : no[i]);
    for (let n = 0; n < M; n++) place(n, M, order[n] * 6, L[order[n]], o);
    for (let q = 0, w = 0; q < Q.length; q += 4, w += 6) face(o, w, at(Q[q]), at(Q[q + 1]), at(Q[q + 2]), at(Q[q + 3]));
    if (relief) for (let n = 0; n < M * 6; n += 3) { const N = o.nor, l = Math.sqrt(N[n] ** 2 + N[n + 1] ** 2 + N[n + 2] ** 2) || 1; N[n] /= l; N[n + 1] /= l; N[n + 2] /= l; }
    chunks.push(o); total += M * 2;
  };

  const min = V(1e3, 1e3, 1e3), max = V(-1e3, -1e3, -1e3);
  F.meta.forEach((m, i) => { if (OP[m.g] < 0) return; const o = i * 12, a = V(S[o], S[o + 1], S[o + 2]), b = a.clone().add(V(S[o + 3], S[o + 4], S[o + 5])), ra = S[o + 7], rb = ra + S[o + 8], wa = ra / S[o + 9], wb = rb / (S[o + 9] + S[o + 10]); for (const [p, q, w] of [[a, ra, wa], [b, rb, wb]]) { min.min(V(p.x - w, p.y - q, p.z - q)); max.max(V(p.x + w, p.y + q, p.z + q)); } });
  min.y = Math.max(min.y, -.01 * h);
  const pad = .02 * h; min.subScalar(pad); max.addScalar(pad);
  const away = (b, x, y, z) => Math.sqrt((x - b.p.x) ** 2 + (y - b.p.y) ** 2 + (z - b.p.z) ** 2);
  const free = (x, y, z, r, size) => { for (const b of spots) if (away(b, x, y, z) + r < b.r - size * 1.6) return false; return true; };
  region(min, max, v0, (x, y, z, r) => !(slim && y + r < slim.y - v0 * 1.6) && free(x, y, z, r, v0));
  if (slim) region(min, V(max.x, slim.y + v0, max.z), slim.v, (x, y, z, r) => y - r < slim.y && free(x, y, z, r, slim.v));
  for (const b of spots) region(b.p.clone().subScalar(b.r + v0), b.p.clone().addScalar(b.r + v0), v0 * (b.fine || .5), (x, y, z, r) => away(b, x, y, z) - r < b.r);

  const whole = (k) => { const a = new chunks[0][k].constructor(chunks.reduce((n, c) => n + c[k].length, 0)); let o = 0; for (const c of chunks) { a.set(c[k], o); o += c[k].length; } return a; };
  const pos = whole('pos'), nor = whole('nor'), info = { zone: whole('zone'), t: whole('along') }, geo = new THREE.BufferGeometry();
  for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['skinIndex', whole('si'), 4], ['skinWeight', whole('sw'), 4]]) geo.setAttribute(k, new THREE.BufferAttribute(a, n)); geo.setIndex(new THREE.BufferAttribute(whole('idx'), 1));
  const color = (paint) => { // the coat is painted once the eyes have their place
    const c = new Float32Array(pos.length), one = new THREE.Color(), p = V(), n = V(), at = { zone: '', t: 0 };
    for (let i = 0; i < total; i++) { const o = i * 3; at.zone = ZONES[info.zone[i]]; at.t = info.t[i]; paint(one, p.set(pos[o], pos[o + 1], pos[o + 2]), n.set(nor[o], nor[o + 1], nor[o + 2]), at); c[o] = one.r; c[o + 1] = one.g; c[o + 2] = one.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  };
  // from a place inside the body straight out along dir: where it leaves the skin
  const nearby = (p, r) => all.filter((i) => dist(i, p.x, p.y, p.z) < r);
  const out = (p, dir, list = all) => { const q = p.clone(); for (let i = 0; i < 400; i++) { const d = field(list, q.x, q.y, q.z); if (d > -.02 * v0) break; q.addScaledVector(dir, Math.max(-d * .8, .06 * v0)); } return q; };
  const who = (p, list = all) => { let best = 1e3, z = ''; for (const i of list) if (OP[G[i]] > 0) { const d = dist(i, p.x, p.y, p.z); if (d < best) { best = d; z = F.g[G[i]].zone; } } return z; };
  return { geo, info, out, who, color, nearby };
}

/* ───────────────────────── PARTS IT WEARS ─────────────────────── */
const col = (c) => new THREE.Color(c);
function tint(geo, f) { // colours a shape point by point
  const p = geo.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) f(p.getX(i), p.getY(i), p.getZ(i), i).toArray(a, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}
const plain = (geo) => { const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); return g; };

function eyeShape(r, iris, white, slit) {
  const globe = ball(r, 26, 22); globe.rotateX(Math.PI / 2);
  const I = col(iris), dark = I.clone().multiplyScalar(.35), W = col(white);
  tint(globe, (x, y, z) => { const a = Math.acos(clamp(z / r, -1, 1)); return a < .72 ? I.clone().lerp(dark, ease(.45, .72, a)) : W; });
  const [px, py] = slit, pupil = ball(r, 18, 12); pupil.scale(px, py, .16); pupil.translate(0, 0, r * .875);
  tint(pupil, () => col('#050404'));
  return mergeGeometries([plain(globe), plain(pupil)]);
}

// an ear: stands along +Y, opens toward +Z. base, peak, tip: its outline · cup: how far it curls, at the foot and the tip
const EARS = {
  horse: { base: .50, peak: .36, tip: 1.15, cup: [85, 35], bend: 10 }, leaf: { base: .30, peak: .46, tip: .85, cup: [78, 26], bend: 8 },
  cat:   { base: 1.0, peak: .04, tip: 1.05, cup: [62, 22], bend: 4 },  dog:  { base: .82, peak: .22, tip: .95, cup: [66, 24], bend: 6 },
  round: { base: .72, peak: .46, tip: .50, cup: [52, 26], bend: 6 },   long: { base: .34, peak: .50, tip: .72, cup: [92, 46], bend: 0 },
  flop:  { base: .55, peak: .60, tip: .55, cup: [30, 14], bend: 0 },   flap: { base: .40, peak: .55, tip: .50, cup: [14, 8], bend: 14 },
};
const earWide = (k, t) => t < k.peak ? mix(k.base, 1, Math.sin(Math.PI / 2 * t / k.peak)) : Math.pow(Math.max(0, Math.cos(Math.PI / 2 * (t - k.peak) / (1 - k.peak))), k.tip); // its half width at t of its length, against the widest
function earShape(e, L, outside, inside, tipCol) {
  const k = EARS[e.kind], n = seg(16, 5), m = seg(10, 4) & ~1, W = e.w * L, bend = (e.bend ?? k.bend) * DEG, th = L * (e.thick || .045), P = [[], []], Cc = [[], []];
  const c = V(), step = L / n;
  for (let i = 0; i <= n; i++) {
    const t = i / n, be = bend * t; if (i) c.add(V(0, Math.cos(be) * step, Math.sin(be) * step));
    const w = W * earWide(k, t) + L * .002;
    const a = mix(k.cup[0], k.cup[1], t) * DEG, rho = w / Math.sin(Math.min(a, Math.PI / 2)), N = V(0, -Math.sin(be), Math.cos(be));
    for (let j = 0; j <= m; j++) {
      const u = j / m * 2 - 1, wave = e.kind === 'flap' ? .05 * L * Math.sin(u * 7 + t * 5) * t * Math.min(1, w / W) : 0, q = c.clone().add(V(rho * Math.sin(u * a), 0, 0)).addScaledVector(N, -rho * (Math.cos(u * a) - Math.cos(a)) + wave);
      if (e.kind === 'flap') q.y += -.10 * L * t * u * u * Math.min(1, w / W), q.add(V(0, 0, 0));
      P[0].push(q); P[1].push(q.clone().addScaledVector(N, -th * (1 - Math.pow(Math.abs(u), 3)) * (1 - Math.pow(t, 4))));
      Cc[0].push(inside.clone().lerp(outside, ease(.62, 1, Math.max(Math.abs(u), t)) * .85).multiplyScalar(mix(.62, 1, ease(0, .4, t)))); Cc[1].push(tipCol ? outside.clone().lerp(tipCol, ease(.62, .8, t)) : outside.clone());
    }
  }
  const pos = [], cs = [], idx = [], S = (n + 1) * (m + 1);
  P.forEach((q, s) => q.forEach((v, i) => { v.toArray(pos, pos.length); Cc[s][i].toArray(cs, cs.length); }));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; idx.push(a, b, d, a, d, c, S + a, S + d, S + b, S + a, S + c, S + d); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (e.tuft) { // hair at the tip, or all round the rim: [length, how many, colour]
    const [tl, some, tc] = e.tuft, tn = some === 1 ? 7 : some * 6, tight = some === 1 ? .16 : 1, cc = tc ? col(tc) : outside, W = [];
    for (let i = 0; i < tn; i++) { const f = i / (tn - 1) * 2 - 1, r = Math.round(n * (1 - Math.abs(f) * .62 * tight)), jx = hash(i, 5, 1) - .5, jz = hash(i, 9, 2) - .5, q = P[1][Math.min(n, r) * (m + 1) + (Math.abs(f) < .04 ? m / 2 : f < 0 ? 0 : m)], d = V(f * 1.1 * (tight < 1 ? .25 : 1) + jx * .5, 1 - Math.abs(f) * .5 * tight, .08 + jz * .8).normalize(), z = tl * L * (.7 + .5 * hash(i, 3, 7)); W.push(pipe([q.clone().addScaledVector(d, -z * .15), q.clone().addScaledVector(d, z * .5), q.clone().addScaledVector(d, z)], (t) => L * .028 * (1 + .5 * tl) * (1 - t * .9), { cuts: 3, sides: 4, color: () => cc })); }
    g = mergeGeometries([g, ...W]);
  }
  return g;
}
/* An elephant's ear is a fan: it hangs on the side of the head along a line, from beside the crown down to the jaw, swings out and curves back along the neck.
   RIM: its outline from the top of that line round to the foot, as shares of its width and height · hinge(t): the line itself · spread: how far it stands out, at the head and at the rim */
const RIM = [[0, 0], [.12, .05], [.34, .09], [.60, .07], [.84, -.03], [.98, -.19], [1, -.36], [.89, -.56], [.68, -.75], [.46, -.88], [.29, -.84], [.13, -.66], [0, -.50]];
function fanShape(e, L, side, hinge, outside, inside) {
  const n = seg(14, 5), m = seg(40, 12), W = e.w * L, th = L * (e.thick || .02), curve = new THREE.CatmullRomCurve3(RIM.map(([x, y]) => V(x, y, 0)), false, 'centripetal'), [a0, a1] = (e.spread || [66, 20]).map((a) => a * DEG), k = a1 - a0, P = [[], []], C = [[], []], top = hinge(0);
  for (let j = 0; j <= m; j++) {
    const t = j / m, r = curve.getPoint(t), o = hinge(t);
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = a0 + k * u, away = W * r.x * (Math.cos(a0) - Math.cos(a)) / k, back = W * r.x * (Math.sin(a) - Math.sin(a0)) / k; // it leaves the head at one angle and turns to the other on its way out
      const belly = L * (.05 * Math.sin(Math.PI * u) + .016 * u * u * Math.sin(t * 27) - .10 * u ** 4 * Math.max(0, 1 - t / .42)), nx = Math.cos(a), nz = Math.sin(a), q = V(o.x + side * (away + nx * belly), mix(o.y, top.y + r.y * L, u), o.z - back + nz * belly), thin = th * .5 * (1 - u ** 6);
      P[0].push(q.clone().add(V(side * nx * thin, 0, nz * thin))); P[1].push(q.add(V(-side * nx * thin, 0, -nz * thin)));
      C[0].push(inside.clone().lerp(outside, ease(.70, 1, u) * .8).multiplyScalar(mix(.72, 1, ease(0, .30, u)) * mix(1, .80, ease(.88, 1, u)))); C[1].push(outside.clone().multiplyScalar(mix(1, .80, ease(.88, 1, u))));
    }
  }
  const pos = [], cs = [], idx = [], S = (m + 1) * (n + 1); P.forEach((q, s) => q.forEach((v, i) => { v.toArray(pos, pos.length); C[s][i].toArray(cs, cs.length); }));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; for (const [x, y, z, s] of [[a, b, d, 0], [a, d, c, 0], [a, d, b, S], [a, c, d, S]]) side < 0 ? idx.push(x + s, y + s, z + s) : idx.push(x + s, z + s, y + s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* What lies under such an ear: points of the skin that it can touch, and the ear itself as a chart, how far round its hinge it stands at each height and
   distance from it. With those the pose can swing it out until nothing pokes through. o: the hinge, sg: which side */
function earBed(ear, o, sg, L, skin, info) {
  const N = 20, E = ear.attributes.position.array, S = E.length / 6, Y = new Float32Array(S), R = new Float32Array(S), A = new Float32Array(S), turn = new Float32Array(N * N), hold = new Float32Array(N * N); let y0 = 9, y1 = -9, far = 0;
  for (let i = 0; i < S; i++) { const k = (S + i) * 3, x = (E[k] - o.x) * sg, z = o.z - E[k + 2]; Y[i] = E[k + 1] - o.y; R[i] = Math.hypot(x, z); A[i] = Math.atan2(x, z); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); far = Math.max(far, R[i]); }
  const rim = .26 * L, soft = 2 * (.045 * L) ** 2; y0 -= rim; y1 += rim; far += rim;
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    const y = y0 + (y1 - y0) * a / (N - 1), r = far * b / (N - 1); let near = 9e9, sum = 0, w = 0; for (let i = 0; i < S; i++) near = Math.min(near, (Y[i] - y) ** 2 + (R[i] - r) ** 2);
    for (let i = 0; i < S; i++) { const q = Math.exp((near - (Y[i] - y) ** 2 - (R[i] - r) ** 2) / soft); sum += q * A[i]; w += q; } turn[a * N + b] = sum / w; hold[a * N + b] = 1 - clamp((Math.sqrt(near) - .03 * L) / (.24 * L), 0, 1); // beyond the rim its hold fades away
  }
  const P = skin.attributes.position.array, SI = skin.attributes.skinIndex.array, SW = skin.attributes.skinWeight.array, cell = .095 * L, seen = new Set(), pts = [], bones = [];
  for (let i = 0; i < info.zone.length; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (!/body|hump|shoulder|upperarm|foreleg|dewlap/.test(ZONES[info.zone[i]]) || x * sg < 0 || (x - o.x) ** 2 + (y - o.y + .35 * L) ** 2 + (z - o.z + .40 * L) ** 2 > (1.25 * L) ** 2) continue;
    const key = Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell); if (seen.has(key)) continue; seen.add(key);
    pts.push(x, y, z); for (let e = 0; e < 4; e++) { const w = SW[i * 4 + e], b = SI[i * 4 + e]; if (w && !bones.includes(b)) bones.push(b); pts.push(w ? bones.indexOf(b) : 0, w); }
  }
  return { N, y0, y1, far, turn, hold, bones, pts: Float32Array.from(pts), sg, gap: .022 * L };
}
// turns +Y to dir and +Z as near as it can to open
function facing(dir, open) {
  const y = V(...dir).normalize(), x = y.clone().cross(V(...open)).normalize(), z = x.clone().cross(y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

// rings of points joined into a skin; caps close the ends
function rings(list, color, caps = true) {
  const n = list[0].length, pos = [], cs = [], idx = [];
  list.forEach((r, i) => r.forEach((p) => { p.toArray(pos, pos.length); if (color) color(i / (list.length - 1), p).toArray(cs, cs.length); }));
  for (let i = 0; i < list.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
  if (caps) for (const e of [0, list.length - 1]) {
    const c = V(); list[e].forEach((p) => c.add(p)); c.divideScalar(n); const o = pos.length / 3; c.toArray(pos, pos.length); if (color) color(e ? 1 : 0, c).toArray(cs, cs.length);
    for (let j = 0; j < n; j++) { const a = e * n + j, b = e * n + (j + 1) % n; e ? idx.push(o, b, a) : idx.push(o, a, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// a tube along a curve; r(t) its radius, flat its width against its height
function pipe(points, r, { cuts = seg(24, 6), sides = seg(10, 4), flat = 1, color = null, side = null } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'), list = []; let up = side ? side.clone() : null;
  for (let i = 0; i <= cuts; i++) {
    const t = i / cuts, c = curve.getPoint(t), d = curve.getTangent(t);
    if (!up) up = Math.abs(d.y) > .9 ? V(0, 0, 1) : V(0, 1, 0);
    const x = up.clone().cross(d).normalize(); up = d.clone().cross(x).normalize();
    const q = r(t); list.push(Array.from({ length: sides }, (_, j) => { const a = j / sides * TAU; return c.clone().addScaledVector(x, Math.cos(a) * q * flat).addScaledVector(up, -Math.sin(a) * q); }));
  }
  return rings(list, color);
}
const curve = (v) => (t) => { const x = clamp(t, 0, 1) * (v.length - 1), i = Math.min(Math.floor(x), v.length - 2); return mix(v[i], v[i + 1], ease(0, 1, x - i) * .5 + (x - i) * .5); };

// a hoof: from the ring where the hair ends  down to the ground; cloven makes two
function hoofShape(C, T, r0, w0, r1, w1, cloven, color) {
  const one = (dx, w, wt) => {
    const list = [], last = seg(5, 2), round = seg(18, 8);
    for (let i = 0; i <= last; i++) {
      const t = i / last, c = V(mix(C.x, T.x, t) + dx * mix(.75, 1, t), mix(C.y, 0, t), mix(C.z, T.z - r1 * .42, t)), r = mix(r0, r1, Math.pow(t, .9)), ww = mix(wt, w, t);
      list.push(Array.from({ length: round }, (_, j) => { const a = j / round * TAU, f = Math.cos(a), pinch = cloven ? 1 - .42 * Math.max(0, f) ** 2 : 1; return V(c.x + Math.sin(a) * ww * pinch, Math.max(0, c.y + (i === last ? 0 : f * r * .30 * (1 - t))), c.z + f * r * (f < 0 ? .86 : 1)); }));
    }
    return rings(list, (t) => color.clone().multiplyScalar(mix(1.12, .82, t)));
  };
  return cloven ? mergeGeometries([one(w1 * .50, w1 * .47, w0 * .55), one(-w1 * .50, w1 * .47, w0 * .55)]) : one(0, w1, w0);
}

/* Horns: a path from the skull outward (x), upward (y) and forward (z), in horn lengths. */
const HORNS = {
  cow: [[0, 0, 0], [.30, .06, .02], [.62, .16, .14], [.82, .42, .26], [.86, .72, .24]],
  long: [[0, 0, 0], [.35, .02, .04], [.65, .04, .12], [.88, .20, .12], [1.0, .42, .04]],
  bison: [[0, 0, 0], [.40, .02, 0], [.72, .25, .02], [.74, .62, .02], [.58, .88, 0]],
  cape: [[-.12, .06, .05], [.16, .03, .04], [.50, -.20, -.02], [.84, -.10, .02], [.88, .24, .06], [.70, .46, .02]],
  water: [[0, 0, 0], [.35, .04, -.10], [.70, .14, -.32], [.85, .38, -.55], [.72, .62, -.70]],
  gnu: [[0, 0, 0], [.30, -.05, .02], [.62, -.03, .06], [.80, .22, .08], [.72, .52, .02], [.56, .62, -.04]],
  ibex: [[0, 0, 0], [.04, .35, -.02], [.09, .68, -.18], [.14, .88, -.48], [.18, .86, -.80], [.20, .70, -1.0]],
  goat: [[0, 0, 0], [.06, .30, -.10], [.14, .52, -.32], [.24, .62, -.58], [.34, .60, -.80]],
  oryx: [[0, 0, 0], [.04, .33, -.16], [.07, .66, -.34], [.10, 1.0, -.54]],
  lyre: [[0, 0, 0], [.10, .28, -.12], [.27, .54, -.26], [.33, .80, -.28], [.23, 1.02, -.18]],
  spike: [[0, 0, 0], [.05, .5, -.06], [.08, 1, -.10]],
  prong: [[0, 0, 0], [.06, .35, 0], [.10, .70, -.02], [.05, .95, -.18]],
  stag: [[0, 0, 0], [.16, .22, -.18], [.36, .50, -.28], [.44, .80, -.16], [.36, 1.0, .04]],
  buck: [[0, 0, 0], [.20, .20, -.14], [.46, .42, -.10], [.56, .62, .18], [.42, .72, .46]],
  caribou: [[0, 0, 0], [.14, .20, -.32], [.28, .52, -.50], [.36, .88, -.34], [.34, 1.1, .02]],
  moose: [[0, 0, 0], [.22, .02, .02], [.44, .10, 0], [.64, .25, -.07], [.86, .44, -.16]],
  tusk: [[0, 0, 0], [.12, -.26, .30], [.17, -.38, .66], [.10, -.30, 1.0]],
  boar: [[0, 0, 0], [.42, .10, .20], [.62, .50, .16], [.48, .90, -.02]],
  mammoth: [[0, 0, 0], [.20, -.40, .26], [.44, -.72, .72], [.52, -.62, 1.22], [.36, -.26, 1.50], [.12, .04, 1.44]],
  nose: [[0, 0, 0], [0, .36, .12], [0, .70, .10], [0, 1.0, -.04]],
};
// where tines leave the beam, which way, how long
const TINES = {
  stag: [[.05, [.05, .20, .95], .30], [.26, [.10, .40, .88], .24], [.52, [.15, .62, .74], .27], [.76, [.45, .85, -.10], .24], [.80, [-.1, .80, .55], .22]],
  buck: [[.10, [-.1, .95, .25], .16], [.36, [0, 1, -.05], .34], [.58, [-.05, 1, .05], .32], [.78, [-.1, .98, .1], .22]],
  caribou: [[.04, [-.18, .10, .95], .40], [.12, [.12, .40, .90], .30], [.60, [.1, .3, -.95], .14], [.82, [.2, .80, .50], .24], [.92, [0, .55, .85], .24]],
  prong: [[.48, [0, .45, .9], .24]],
  moose: [[.13, [.10, .25, .95], .34], [.25, [.25, .30, .90], .30]],
};
function hornShape(H, L, side) {
  const kind = H.kind, r = H.r * L, c0 = col((H.color || ['#4a3c30', '#1d1713'])[0]), c1 = col((H.color || ['#4a3c30', '#1d1713'])[1]), m = (p) => V(p[0] * side * L, p[1] * L, p[2] * L);
  let pts = HORNS[kind];
  if (kind === 'ram') pts = Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = (24 + 360 * (H.turns || 1) * t) * DEG, q = mix(.27, .17, t); return [.02 + .34 * Math.pow(t, 1.15), -.11 + q * Math.sin(a), -.24 + q * Math.cos(a)]; });
  if (kind === 'kudu') pts = Array.from({ length: 25 }, (_, i) => { const t = i / 24, a = -TAU * (H.turns || 2.2) * t, q = (H.coil ?? .10) * Math.sin(Math.PI * Math.min(1, t * 1.15)) + .01; return [.40 * t + q * Math.cos(a), .86 * t + q * .35 * Math.sin(a), -.36 * t + q * Math.sin(a)]; });
  const geos = [], rings_ = H.rings || 0, blunt = H.blunt || 0;
  const taper = (t) => r * mix(1, blunt || .10, Math.pow(t, H.taper || .95)) * (rings_ && t < .82 ? 1 + .07 * Math.sin(t * rings_ * TAU) : 1);
  geos.push(pipe(pts.map(m), blunt ? (t) => taper(t) * (t > .97 ? .7 : 1) : taper, { cuts: seg(Math.max(20, rings_ * 5, pts.length * 3), 8), sides: seg(10, 5), flat: H.flat || 1, color: (t) => c0.clone().lerp(c1, ease(.25, 1, t)) }));
  const curve = new THREE.CatmullRomCurve3(pts.map(m), false, 'centripetal');
  for (const [t, d, l] of TINES[kind] || []) {
    const a = curve.getPoint(t), v = V(d[0] * side, d[1], d[2]).normalize(), q = taper(t) * .82, b = a.clone().addScaledVector(v, l * L * .55), e = a.clone().addScaledVector(v, l * L).add(V(0, l * L * .22, 0));
    geos.push(pipe([a, b, e], (u) => q * mix(1, .16, u), { cuts: seg(8, 2), sides: seg(8, 4), color: (u) => c0.clone().lerp(c1, .3 + .7 * u) }));
  }
  if (kind === 'moose') { // the broad palm with its points
    const o = m([.72, .30, -.10]), ax = V(.72 * side, .62, -.30).normalize(), across = V(.12 * side, .30, .95).normalize(), nn = ax.clone().cross(across).normalize(), g = new THREE.SphereGeometry(1, 20, 14);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(ax.clone().multiplyScalar(.34 * L), across.clone().multiplyScalar(.27 * L), nn.clone().multiplyScalar(.030 * L)).setPosition(o)); if (nn.dot(ax.clone().cross(across)) * side < 0 || side < 0) g.computeVertexNormals();
    g.deleteAttribute('uv'); geos.push(tint(g, () => c0.clone().lerp(c1, .4)));
    for (let i = 0; i < 8; i++) { const a = mix(-1.35, 1.45, i / 7), d = ax.clone().multiplyScalar(Math.cos(a)).addScaledVector(across, -Math.sin(a)).normalize(), b = o.clone().addScaledVector(ax, Math.cos(a) * .30 * L).addScaledVector(across, -Math.sin(a) * .235 * L); geos.push(pipe([b, b.clone().addScaledVector(d, .10 * L), b.clone().addScaledVector(d, .19 * L).add(V(0, .035 * L, 0))], (u) => .030 * L * mix(1, .2, u), { cuts: seg(6, 2), sides: seg(7, 3), color: () => c1 })); }
  }
  if (H.knob) { const e = curve.getPoint(1), g = ball(r * H.knob, 12, 10); g.translate(e.x, e.y, e.z); g.deleteAttribute('uv'); geos.push(tint(g, () => c1)); }
  return mergeGeometries(geos.map((g) => { if (g.index) return g; g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g; }));
}

/* Hair: locks that grow out of the skin and bend with it. A rule says where and how:
   z: zones · t: from, to along the zone (trunk 0 to 1, neck 1.1 to 2.1) · up: from, to (1 the back, -1 the belly) · x: only this near the middle
   len, w: length and width · lift: 0 lies flat, 1 stands · droop: how it hangs · dens: locks per square shoulder height · dir: which way
   eyes: balls { p, r } that no lock may cross. A lock that would reach the ground is shorter: it ends above it. */
function growHair(sources, rules, s, J, coat, many = 1, eyes = []) {
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const h = s.h, na = s.neck[1] * DEG, nd = V(0, Math.sin(na), Math.cos(na)), np = V(0, nd.z, -nd.y), c = new THREE.Color(), p = V(), n = V(), d = V(), f = { zone: '', t: 0 };
  let pos = new Float32Array(60000), nor = new Float32Array(60000), cs = new Float32Array(60000), si = new Uint16Array(80000), sw = new Float32Array(80000), idx = new Uint32Array(60000), nv = 0, ni = 0;
  const room = (a, need) => { if (need <= a.length) return a; const b = new a.constructor(Math.max(need, a.length * 2)); b.set(a); return b; };
  // a lock from p along d: three points round it at each joint, one at its tip
  const lock = (R, m, src, v, L, wd, tip, cr, cg, cb) => {
    const base = nv, SI = src.geo.attributes.skinIndex.array, SW = src.geo.attributes.skinWeight.array, droop = (R.droop ?? .25) / m;
    { let vx = d.x, vy = d.y, vz = d.z, y = 0, low = 0; for (let e = 0; e < m; e++) { y += vy / m; low = Math.max(low, -y); vy -= droop; const l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l; } const room = p.y - h * (.012 + .05 * ((base * .618) % 1)); if (low * L > room) { if (room < L * low * .2) return; L = room / low; } }
    const round = R.round ?? .35, root = R.root ?? .74, flat = R.flat || 1, lie = R.flat ? wd * .02 : -wd * .4;
    let x = p.x + n.x * lie, y = p.y + n.y * lie, z = p.z + n.z * lie, dx = d.x, dy = d.y, dz = d.z;
    for (let e = 0; e <= m; e++) {
      const t = e / m; let ax = dy * n.z - dz * n.y, ay = dz * n.x - dx * n.z, az = dx * n.y - dy * n.x, l = ax * ax + ay * ay + az * az; if (l < 1e-6) { ax = 1; ay = az = 0; l = 1; } l = Math.sqrt(l); ax /= l; ay /= l; az /= l;
      let bx = ay * dz - az * dy, by = az * dx - ax * dz, bz = ax * dy - ay * dx; l = Math.sqrt(bx * bx + by * by + bz * bz) || 1; bx /= l; by /= l; bz /= l;
      const rr = e < m ? wd * .5 * (1 - Math.pow(t, 1.4)) : 0, k = root + (1.08 - root) * t; let r = cr * k, g = cg * k, b = cb * k; if (tip) { const q = ease(.45, 1, t); r += (tip.r - r) * q; g += (tip.g - g) * q; b += (tip.b - b) * q; }
      for (let i = 0; i < (e < m ? 3 : 1); i++) {
        const co = i === 0 ? 0 : i === 1 ? -.8660254 : .8660254, sn = (i === 0 ? 1 : -.5) * flat, ux = ax * co + bx * sn, uy = ay * co + by * sn, uz = az * co + bz * sn, o = nv * 3, w = nv * 4;
        pos[o] = x + ux * rr; pos[o + 1] = y + uy * rr; pos[o + 2] = z + uz * rr;
        const qx = n.x * (1 - round) + ux * round, qy = n.y * (1 - round) + uy * round, qz = n.z * (1 - round) + uz * round, q = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1; nor[o] = qx / q; nor[o + 1] = qy / q; nor[o + 2] = qz / q;
        cs[o] = r; cs[o + 1] = g; cs[o + 2] = b; for (let u = 0; u < 4; u++) { si[w + u] = SI[v * 4 + u]; sw[w + u] = SW[v * 4 + u]; } nv++;
      }
      x += dx * L / m; y += dy * L / m; z += dz * L / m; dy -= droop; l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l;
    }
    for (let e = 0; e < m; e++) for (let g = 0; g < 3; g++) { const A = base + e * 3 + g, B = base + e * 3 + (g + 1) % 3; idx[ni++] = A; idx[ni++] = B; if (e < m - 1) { idx[ni++] = B + 3; idx[ni++] = A; idx[ni++] = B + 3; idx[ni++] = A + 3; } else idx[ni++] = base + m * 3; }
  };
  const blind = (L) => { for (const e of eyes) { const x = e.p.x - p.x, y = e.p.y - p.y, z = e.p.z - p.z, t = clamp((x * d.x + y * d.y + z * d.z) / L, 0, 1) * L; if ((x - d.x * t) ** 2 + (y - d.y * t) ** 2 + (z - d.z * t) ** 2 < e.r * e.r) return true; } return false; };
  for (const R of rules) {
    const zones = [].concat(R.z), [t0, t1] = R.t || [-9, 9], [u0, u1] = R.up || [-1.1, 1.1], soft = R.soft ?? .06, here = ZONES.map((z) => zones.includes(z)), cum = [], tri = []; let W = 0;
    sources.forEach((src, from) => { // the triangles it may grow from, by their size
      const P = src.geo.attributes.position.array, N = src.geo.attributes.normal.array, I = src.geo.index.array, zone = src.info.zone, at = src.info.t;
      for (let i = 0; i < I.length; i += 3) {
        const v = I[i], t = at[v]; if (!here[zone[v]] || t < t0 - soft || t > t1 + soft || (R.x && Math.abs(P[v * 3]) > R.x * h)) continue;
        const up = zone[v] === 0 && t > 1.05 ? N[v * 3 + 1] * np.y + N[v * 3 + 2] * np.z : N[v * 3 + 1]; if (up < u0 || up > u1) continue;
        const A = v * 3, B = I[i + 1] * 3, C = I[i + 2] * 3, ax = P[B] - P[A], ay = P[B + 1] - P[A + 1], az = P[B + 2] - P[A + 2], bx = P[C] - P[A], by = P[C + 1] - P[A + 1], bz = P[C + 2] - P[A + 2];
        const fade = Math.min(1, (t - t0 + soft) / (soft || 1e-6), (t1 + soft - t) / (soft || 1e-6)); W += Math.sqrt((ay * bz - az * by) ** 2 + (az * bx - ax * bz) ** 2 + (ax * by - ay * bx) ** 2) / 2 * Math.max(.05, fade); cum.push(W); tri.push(i * 2 + from);
      }
    });
    if (!W) continue;
    const count = Math.min(R.max || 3200, Math.round(W / (h * h) * R.dens * many)), m = R.len > .12 ? 3 : R.len > .05 ? 2 : 1, over = R.col ? col(R.col) : null, tip = R.tip ? col(R.tip) : null, vary = R.vary ?? .16, mess = R.mess ?? .22, nw = nv + count * (m * 3 + 1);
    pos = room(pos, nw * 3); nor = room(nor, nw * 3); cs = room(cs, nw * 3); si = room(si, nw * 4); sw = room(sw, nw * 4); idx = room(idx, ni + count * (m * 18 - 9));
    for (let k = 0; k < count; k++) {
      const w = rnd() * W; let lo = 0, hi = cum.length - 1; while (lo < hi) { const e = (lo + hi) >> 1; if (cum[e] < w) lo = e + 1; else hi = e; }
      const src = sources[tri[lo] & 1], i = tri[lo] >> 1, I = src.geo.index.array, P = src.geo.attributes.position.array, N = src.geo.attributes.normal.array, v = I[i]; f.zone = ZONES[src.info.zone[v]]; f.t = src.info.t[v];
      let r1 = rnd(), r2 = rnd(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
      const A = v * 3, B = I[i + 1] * 3, C = I[i + 2] * 3, r0 = 1 - r1 - r2; p.set(P[A] * r0 + P[B] * r1 + P[C] * r2, P[A + 1] * r0 + P[B + 1] * r1 + P[C + 1] * r2, P[A + 2] * r0 + P[B + 2] * r1 + P[C + 2] * r2); n.set(N[A] * r0 + N[B] * r1 + N[C] * r2, N[A + 1] * r0 + N[B + 1] * r1 + N[C + 1] * r2, N[A + 2] * r0 + N[B + 2] * r1 + N[C + 2] * r2).normalize();
      // which way it lies: along the tail, back over the head, down the legs and the neck, back and down on the body
      const neck = f.zone === 'body' && f.t > 1.05, side = Math.sign(p.x || rnd() - .5);
      if (R.dir === 'side') d.set(side * (R.one ? Math.sign(R.one) * side : 1), -.55, 0).addScaledVector(nd, neck ? -.25 : 0);
      else if (R.dir === 'down') d.set(n.x * .25, -1, n.z * .1); else if (R.dir === 'fwd') d.set(0, -.35, 1); else if (R.dir === 'back') d.set(0, 0, -1); else if (R.dir === 'out') d.copy(n);
      else if (f.zone === 'tail') { const j = 1 + Math.min(5, Math.floor(f.t * 6)); d.copy(J['tail' + (j + 1)]).sub(J['tail' + j]).normalize(); } else if (f.zone === 'head' || f.zone === 'jaw') d.copy(J.hz).negate(); else if (f.zone === 'foreleg' || f.zone === 'hindleg' || f.zone === 'toes') d.set(0, -1, -.15); else if (neck) d.copy(nd).negate(); else d.set(0, -.35, -1);
      const lift = (R.lift ?? .3) * mix(.7, 1.3, rnd()); d.addScaledVector(n, R.dir === 'side' && !neck ? 0 : -n.dot(d) * (1 - lift)).normalize().multiplyScalar(1 - lift).addScaledVector(n, lift); d.x += (rnd() - .5) * mess; d.y += (rnd() - .5) * mess; d.z += (rnd() - .5) * mess; d.normalize();
      const L = R.len * h * mix(.65, 1.2, rnd()) * (R.shape ? R.shape(f.t) : 1), wd = (R.w || R.len * .16) * level.wide * h * mix(.75, 1.25, rnd()), tone = mix(1 - vary, 1 + vary, rnd());
      if (blind(L)) continue;
      if (over) c.copy(over); else coat(c, p, n, f);
      lock(R, m, src, v, L, wd, tip, c.r * tone, c.g * tone, c.b * tone);
    }
  }
  if (!ni) return null;
  const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', pos, 3], ['normal', nor, 3], ['color', cs, 3], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, nv * w), w)); g.setIndex(new THREE.BufferAttribute(idx.slice(0, ni), 1));
  return g;
}

// the soles stand on the ground: whatever the rounded flesh leaves under them, or takes below it, is evened out up to the knuckles
function stand(geo, info, J, arm) {
  const P = geo.attributes.position, zones = ['foreleg', 'hindleg', 'toes'].map((z) => ZONES.indexOf(z)), mid = (J.shoulder_L.z + J.hip_L.z) / 2, low = [9, 9, 9, 9], feet = [];
  for (let i = 0; i < P.count; i++) {
    const front = !arm && P.getZ(i) > mid, top = J[front ? 'knuckle_L' : 'ball_L'].y, y = P.getY(i), k = (front ? 2 : 0) + (P.getX(i) > 0 ? 1 : 0);
    if (y < top && zones.includes(info.zone[i])) { feet.push([i, k, top]); low[k] = Math.min(low[k], y); }
  }
  for (const [i, k, top] of feet) P.setY(i, (P.getY(i) - low[k]) / (top - low[k]) * top);
}

/* Everything the animal wears, each a part with a name, hung on a bone (or, without one, on the whole skeleton).
   Shapes are in the animal's own space as it stands at rest. */
/* Levels of detail (Far is a shape of its own: see sketch). skin: the size of the cells the skin is worked out in, against Normal's · hair, wide: how many
   locks, and how much broader each of the fewer is · parts: how finely eyes, ears, lips, claws and horns are drawn.
   Where a leg is thinner than such a cell, everything below the belly gets finer ones (see slim). */
const LEVELS = {
  Low:    { skin: 2.5, hair: .10, wide: 2.1, parts: .45 },
  Light:  { skin: 1.9, hair: .24, wide: 1.45, parts: .65 },
  Fast:   { skin: 1.4, hair: .55, wide: 1, parts: 1 },
  Normal: { skin: 1, hair: 1, wide: 1, parts: 1 },
  Fine:   { skin: .72, hair: 1.5, wide: 1, parts: 1 },
};
let level = LEVELS.Normal;
const seg = (n, least = 3) => Math.max(least, Math.round(n * level.parts));
const ball = (r, across, down) => new THREE.SphereGeometry(r, seg(across, 5), seg(down, 3));
export function dress(s, J, names, detail) {
  level = LEVELS[detail] || LEVELS.Normal;
  const h = s.h, hl = J.hl, parts = [], head = HEADS[s.skull], both = [['_L', 1], ['_R', -1]];
  const span = (s.body + s.chest[0] * .5 + s.rump[0] * .4 + s.neck[0] * .7 + s.head[0] * .7) * h, v = span / 135 * level.skin * ((s.hair || []).some((r) => Array.isArray(r.z) && r.len > .035) ? 1.2 : 1.08); // under a thick coat a coarser skin will do
  const spots = [{ p: J.inHead(0, -.03, .50), r: hl * .68 }];
  if (LEG_FLESH[s.foot].toes) for (const [a, b] of [['knuckle_L', 'finger_L'], ['ball_L', 'toe_L']]) spots.push({ p: J[a].clone().lerp(J[b], .55), r: J[a].distanceTo(J[b]) * .75 + .05 * h });
  const cell = v * (s.mesh || 1), arm = LEGS[s.foot].arm, thin = Math.min(...[LEG_FLESH[s.foot].f, LEG_FLESH[s.foot].b].flatMap((q) => (q || []).map((p) => Math.min(p[1], p[2])))) * 2 * (s.limb || [1, 1])[1] * h;
  const slim = level.parts < 1 && thin < cell * 1.9 ? { y: arm ? J.shoulder_L.y : .9 * Math.min(J.elbow_L.y, J.knee_L.y), v: Math.max(thin / 1.9, cell * .4) } : null;
  const F = fleshOut(s, J), { geo, info, out: outAll, who: whoAll, color, nearby } = growSkin(h, names, F, cell, spots, s.relief ? RELIEF[s.relief[0]](s, J, ...s.relief.slice(1)) : null, slim), hairy = [{ geo, info }];
  if (!s.hoof) stand(geo, info, J, arm);
  const about = nearby(J.inHead(0, 0, .5), hl * .75), out = (p, d) => outAll(p, d, about), who = (p) => whoAll(p, about); // only what is near the head matters to it
  const headDir = (x, y, z) => V(x, 0, 0).addScaledVector(J.hy, y).addScaledVector(J.hz, z).normalize();
  const [ez, ey, er0, yaw, ex = 0] = head.eye, er = er0 * 1.32, gaze = (sg) => headDir(Math.sin(yaw * DEG) * sg, .06, Math.cos(yaw * DEG)), socket = (sg) => out(J.inHead(ex * sg, ey, ez), gaze(sg));
  const coat = coatOf(s, J, socket(1)); color(coat);
  parts.push({ name: 'Skin', geo, mat: 'coat' });
  const at = (p, n, zone, t = .5) => { const c = new THREE.Color(); coat(c, p, n, { zone, t }); return c; };
  const add = (name, bone, geo, mat, pos = V(), q = null, extra = {}) => parts.push({ name, bone, geo, mat, pos, q, ...extra });

  // eyes, set into the skin, with lids that can close
  const eye = { iris: '#3b2413', white: '#15100d', slit: [.42, .42], size: 1, open: 1, ...(s.eye || {}) }, R = er * hl * eye.size;
  for (const [k, sg] of both) {
    const g = gaze(sg), e = socket(sg), c = e.clone().addScaledVector(g, -R * .70);
    const q = facing([J.hy.x, J.hy.y * .6 + .4, J.hy.z * .6], g.toArray());
    { const z = g.clone(), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }
    add('Eye' + k, 'Head', eyeShape(R, eye.iris, eye.white, eye.slit), 'eye', c, q);
    const glint = ball(R * .13, 10, 8); glint.translate(-R * .32 * sg, R * .42, R * .80); add('Glint' + k, 'Head', glint, 'glint', c, q);
    const lid = at(e, g, 'lid');
    for (const [nm, sgn, r0] of [['Upper lid', 1, 1.12], ['Lower lid', -1, 1.09]]) { const cap = new THREE.SphereGeometry(R * r0, seg(22, 7), seg(9, 3), 0, TAU, 0, Math.PI / 2); if (sgn < 0) cap.rotateX(Math.PI); add(nm + k, 'Head', tint(cap, () => lid), 'coat', c, q, { lid: sgn * eye.open }); }
  }
  // nose and nostrils
  const noseCol = col(s.nose || '#1b1716');
  if (head.pad) {
    const [py, pr, pw = 1, ph = .74] = head.pad, r = pr * hl * (s.noseSize || 1), tip = out(J.inHead(0, py, .8), J.hz), g = ball(r, 20, 14);
    g.scale(pw, ph, .62); const q = facing(J.hy.toArray(), J.hz.toArray());
    const holes = [1, -1].map((sg) => { const n = ball(r * .26, 10, 8); n.scale(1, .8, .5); n.translate(.45 * pw * r * sg, -.12 / .74 * ph * r, .53 * r); return tint(plain(n), () => col('#070505')); });
    add('Nose', 'Head', mergeGeometries([tint(plain(g), () => noseCol), ...holes]), 'wet', tip.clone().addScaledVector(J.hz, -r * .18), q);
  }
  if (head.disc) {
    const r = head.disc * hl, tip = out(J.inHead(0, -.03, .8), J.hz), g = new THREE.CylinderGeometry(r * .97, r * 1.02, r * .42, seg(28, 10), 2); g.rotateX(Math.PI / 2); g.scale(1.06, .90, 1);
    const c = col(s.snout || s.coat[0]).lerp(col('#b06a5c'), .35), holes = [1, -1].map((sg) => { const n = ball(r * .24, 12, 10); n.scale(.72, 1.1, .4); n.translate(.36 * r * sg, 0, .20 * r); return tint(plain(n), () => col('#2a1210')); });
    add('Snout', 'Head', mergeGeometries([tint(plain(g), () => c), ...holes]), 'wet', tip.clone().addScaledVector(J.hz, -r * .10), facing(J.hy.toArray(), J.hz.toArray()));
  }
  if (head.nostril) for (const [k, sg] of both) {
    const [nz, ny, nr, na] = head.nostril, g = headDir(Math.sin(na * DEG) * sg, .12, Math.cos(na * DEG)), e = out(J.inHead(0, ny, nz - .12), g), n = ball(nr * hl, 14, 10); n.scale(.62, 1, .30);
    const z = g, x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
    add('Nostril' + k, 'Head', tint(n, () => col('#0b0706')), 'wet', e.clone().addScaledVector(g, -nr * hl * .10), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)));
  }
  // the line of the mouth
  if (head.lip) {
    // it runs where the skin of the jaw meets that of the skull
    const [z0, y0, y1] = head.lip, zF = head.lipEnd || .84, left = [];
    const seam = (o, side) => { let a = .15, b = Math.PI * .80; const at = (e) => out(o, side.clone().multiplyScalar(Math.sin(e)).addScaledVector(J.hy, Math.cos(e)).normalize()); for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (who(at(m)) === 'jaw') b = m; else a = m; } return at((a + b) / 2); };
    for (let i = 0; i <= 7; i++) { const t = i / 7; left.push(seam(J.inHead(0, mix(y0, y1, t) + .02, mix(z0, zF, t)), V(1, 0, 0))); }
    for (let i = 1; i <= 5; i++) { const a = (1 - i / 5) * Math.PI / 2; left.push(seam(J.inHead(0, y1 + .02, zF), headDir(Math.sin(a), 0, Math.cos(a)))); }
    left[left.length - 1].x = 0;
    const line = [...left, ...left.slice(0, -1).reverse().map((p) => V(-p.x, p.y, p.z))], n = left.length;
    const lipCol = s.lips || '#1f1512', thin = (t) => hl * .0080 * Math.min(1, .25 + 6 * Math.min(t, 1 - t)), lipGeo = pipe(line, thin, { cuts: seg(54, 12), sides: seg(6, 3), color: () => col(lipCol) });
    add('Upper lip', 'Head', lipGeo, 'wet'); add('Lower lip', 'Jaw', lipGeo, 'wet');
    // inside: palate, floor and tongue, seen when the jaw opens
    for (const [nm, bone, sg] of [['Palate', 'Head', 1], ['Mouth floor', 'Jaw', -1]]) {
      const pos = [], cs = [], idx = []; left.forEach((p, i) => { const r = V(-p.x, p.y, p.z), m = V(0, p.y, p.z).addScaledVector(J.hy, sg * hl * .035 * Math.min(1, p.x / (hl * .05))); for (const [e, k] of [[p, .8], [m, .45], [r, .8]]) { e.toArray(pos, pos.length); col('#8e3b3b').multiplyScalar(k).toArray(cs, cs.length); } if (i) { const a = i * 3; for (const [x, y] of [[0, 1], [1, 2]]) { const q = [a - 3 + x, a - 3 + y, a + y, a - 3 + x, a + y, a + x]; idx.push(...(sg > 0 ? q.reverse() : q)); } } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals(); add(nm, bone, g, 'mouth');
    }
    { const A = left[1], B = left[n - 3], w = Math.min(A.x, B.x) * .62, g = pipe([V(0, A.y, A.z).addScaledVector(J.hy, -hl * .03), V(0, (A.y + B.y) / 2, (A.z + B.z) / 2).addScaledVector(J.hy, -hl * .012), V(0, B.y, B.z).addScaledVector(J.hy, -hl * .02)], (t) => hl * .022 * Math.sqrt(Math.max(.02, 1 - Math.pow(Math.max(0, t - .55) / .45, 2))), { cuts: seg(14, 4), sides: seg(12, 5), flat: w / (hl * .022), color: () => col('#c46a6a') }); add('Tongue', 'Jaw', g, 'wet'); }
    if (s.fangs) { // teeth: the four long ones, and the small ones between
      const tooth = (p, L, r, bone, sg) => { const g = new THREE.ConeGeometry(r, L, seg(8, 4)); g.translate(0, L / 2, 0); g.deleteAttribute('uv'); add('Tooth', bone, tint(g, () => col('#efe6d0')), 'horn', p.clone().multiply(V(.74, 1, 1)).addScaledVector(J.hz, -.012 * hl).addScaledVector(J.hy, sg * .004 * hl), facing(J.hy.clone().multiplyScalar(-sg).addScaledVector(J.hz, .10).toArray(), J.hz.toArray())); };
      for (const sg of [1, -1]) { const at = (i) => left[i].clone().multiply(V(sg, 1, 1)); tooth(at(n - 4), s.fangs * hl, s.fangs * hl * .22, 'Head', 1); tooth(at(n - 3), s.fangs * .85 * hl, s.fangs * hl * .20, 'Jaw', -1); for (const i of [2, 3, 4, 5, 6]) { tooth(at(i), .040 * hl, .018 * hl, 'Head', 1); tooth(at(i).addScaledVector(J.hz, .03 * hl), .036 * hl, .017 * hl, 'Jaw', -1); } }
    }
    // cut the skin along that line, so that the jaw can open
    const P = geo.attributes.position.array, I = geo.index.array, many = info.zone.length, extra = [], HB = names.indexOf('Head'), JB = names.indexOf('Jaw'), zc = (J.reach(z0) + .02) * hl, HZ = ZONES.indexOf('head'), JZ = ZONES.indexOf('jaw');
    const inner = new Uint8Array(many), only = (i, b) => { geo.attributes.skinIndex.array.set([b, 0, 0, 0], i * 4); geo.attributes.skinWeight.array.set([1, 0, 0, 0], i * 4); };
    for (let i = 0; i < many; i++) { const z = info.zone[i]; if ((z !== JZ && z !== HZ) || (P[i * 3 + 1] - J.head.y) * J.hz.y + (P[i * 3 + 2] - J.head.z) * J.hz.z < zc) continue; inner[i] = z === JZ ? 2 : 1; only(i, z === JZ ? JB : HB); }
    const twin = new Map();
    for (let i = 0; i < I.length; i += 3) { const a = inner[I[i]], b = inner[I[i + 1]], c = inner[I[i + 2]]; if ((a | b | c) !== 3) continue; const jaws = (a === 2) + (b === 2) + (c === 2) > 1 ? 2 : 1; for (let e = 0; e < 3; e++) { const v = I[i + e], k = inner[v]; if (k && k !== jaws) { if (!twin.has(v * 4 + jaws)) { twin.set(v * 4 + jaws, many + extra.length); extra.push([v, jaws === 2 ? JB : HB]); } I[i + e] = twin.get(v * 4 + jaws); } } }
    if (extra.length) { // the points along the cut stand twice, once for each lip
      const longer = (a, n) => { const b = new a.constructor(a.length + extra.length * n); b.set(a); extra.forEach(([v], i) => { for (let e = 0; e < n; e++) b[a.length + i * n + e] = a[v * n + e]; }); return b; };
      for (const nm of ['position', 'normal', 'color', 'skinIndex', 'skinWeight']) { const n = geo.attributes[nm].itemSize; geo.setAttribute(nm, new THREE.BufferAttribute(longer(geo.attributes[nm].array, n), n)); }
      info.zone = longer(info.zone, 1); info.t = longer(info.t, 1); extra.forEach(([, b], i) => only(many + i, b));
    }
  }
  // horns, antlers and tusks
  for (const H of [].concat(s.horns || [])) {
    const [z, y, x] = H.at || [.10, .12, .07];
    for (const [k, sg] of x ? both : [['', 1]]) {
      const bone = H.jaw ? 'Jaw' : 'Head', o = J.inHead(x * .3 * sg, y * .3, z), root = out(o, J.inHead(x * sg, y, z).sub(o).normalize()), L = H.l * h, g = hornShape(H, L, sg);
      add((H.name || 'Horn') + k, bone, g, 'horn', root.clone().add(root.clone().sub(o).normalize().multiplyScalar(-H.r * L * .7)), H.tilt ? new THREE.Quaternion().setFromEuler(new THREE.Euler(H.tilt[0] * DEG, (H.tilt[1] || 0) * DEG * sg, (H.tilt[2] || 0) * DEG * sg)) : null);
    }
  }
  // whiskers
  if (s.whiskers && level.parts > .4) { const W = []; for (const sg of [1, -1]) for (let i = 0; i < 5; i++) { const o = out(J.inHead(0, -.05 - .018 * (i % 3), .80 + .03 * i), V(sg, 0, 0)), d = V(sg, 0, 0).addScaledVector(J.hy, .30 - i * .16).addScaledVector(J.hz, -.35 + .12 * (i % 2)).normalize(), L = s.whiskers * hl * (1 - .08 * i); W.push(pipe([o, o.clone().addScaledVector(d, L * .5), o.clone().addScaledVector(d, L).add(V(0, -L * .16, 0))], (t) => hl * .0042 * (1 - t * .9), { cuts: 6, sides: 4, color: () => col(s.whiskerColor || '#e9e4da') })); } add('Whiskers', 'Head', mergeGeometries(W), 'coat'); }
  // ears
  if (s.ear && s.ear.kind === 'flap') for (const [k, sg] of both) {
    const e = s.ear, L = e.l * h, len = Math.min(.5 * L, .80 * hl), y0 = J.head.y - .19 * hl + len * .5, hinge = (t) => outAll(V(0, y0 - len * t, J.head.z + hl * mix(-.05, .0, t)), V(sg, 0, 0)).add(V(-sg * .03 * hl, 0, 0));
    const g = fanShape(e, L, sg, hinge, at(hinge(.5), V(0, 1, 0), 'ear', .5), col(e.in || '#c99a86')); add('Ear' + k + ' shell', 'Ear' + k, g, 'coat', V(), null, { bed: earBed(g, J['ear' + k], sg, L, geo, info) });
  } else if (s.ear) { // two wide ears share one head: they move apart, and then grow narrower, before they would cross
    const e = { ...s.ear }, L = e.l * h, dir1 = V(...e.dir).normalize(), flat = Math.abs(V(1, 0, 0).applyQuaternion(facing(e.dir, e.open)).x), rootOf = (k, apart) => { const b = J['ear' + k].clone(); b.x += Math.sign(b.x) * apart; const o = J.head.clone().lerp(b, .6).setX(b.x * .5); return out(o, b.sub(o).normalize()); };
    const room = (x) => { let r = 9; for (let t = .15; t < .75; t += .1) r = Math.min(r, (x + dir1.x * L * (t - .07) - .012 * hl) / (flat * L * earWide(EARS[e.kind], t))); return r; };
    let apart = 0; while (apart < .09 * hl && room(rootOf('_L', apart).x) < e.w) apart += .015 * hl; e.w = clamp(room(rootOf('_L', apart).x), e.w * .55, e.w);
    for (const [k, sg] of both) {
    const dir = dir1.clone().multiply(V(sg, 1, 1)), root = rootOf(k, apart);
    const outer = at(root, V(0, 1, 0), 'ear', .5), g = earShape(e, L, outer, col(e.in || '#c99a86'), e.tip ? col(e.tip) : null);
    add('Ear' + k + ' shell', 'Ear' + k, g, 'coat', root.clone().addScaledVector(dir, -L * (e.kind === 'flap' ? .20 : .07)), facing(dir.toArray(), [e.open[0] * sg, e.open[1], e.open[2]]));
    }
  }
  // hooves
  if (s.hoof) for (const [k] of both) for (const [bone, a, b, t0, r0, w0] of [['Fingers', 'knuckle', 'finger', .58, .034, .032], ['Toes', 'ball', 'toe', .58, .035, .033]]) {
    const f = (s.limb || [1, 1])[1] * h, C = J[a + k].clone().lerp(J[b + k], t0), T = J[b + k], big = (s.hoof.size || 1);
    add('Hoof ' + (bone === 'Fingers' ? 'front' : 'hind') + k, bone + k, hoofShape(C, T, r0 * f * 1.06, w0 * f * 1.08, .047 * f * big, .042 * f * big, s.hoof.cloven, col(s.hoof.color || '#2b2522')), 'horn');
  }
  // toenails and claws
  for (const c of F.claws) {
    const cl = s.claw; if (!cl) break;
    const r = c.r * (cl.w || .34), L = c.r * cl.l, root = c.p.clone().add(V(0, c.r * .10, c.r * .60)), g = new THREE.ConeGeometry(r, L, seg(8, 4), seg(3, 1)); g.translate(0, L / 2, 0);
    { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / L; p.setZ(i, p.getZ(i) - t * t * L * .28); } g.computeVertexNormals(); }
    // it points down, a long one only as far as its tip rests on the ground
    let a = .58; const under = () => [0, .3, .6, .8, 1].some((t) => root.y - t * L * Math.sin(a) - (t * t * L * .28 + r * (1 - t)) * Math.cos(a) < 0); while (a > -.6 && under()) a -= .03;
    add('Claw', c.bone, tint(g, () => col(cl.color || '#2a211c')), 'horn', root, facing([0, -Math.sin(a), Math.cos(a)], [0, Math.cos(a), Math.sin(a)]));
  }
  // tail
  if (s.tail[0] > .03 && s.tailFur) {
    const pts = [1, 2, 3, 4, 5, 6, 7].map((i) => J['tail' + i]), prof = curve(s.tailFur), cuts = seg(30, 12), sides = seg(12, 5), g = pipe(pts, (t) => prof(t) * h, { cuts, sides, flat: s.tailFlat || 1, color: (t, p) => at(p, V(0, 1, 0), 'tail', t) });
    const ch = ['Hips', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6'].map((n) => names.indexOf(n)), n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const t = i < (cuts + 1) * sides ? Math.floor(i / sides) / cuts : i === (cuts + 1) * sides ? 0 : 1, u = clamp(.5 + t * 6, 0, 6), a = Math.min(5, Math.floor(u)), f = u - a; si[i * 4] = ch[a]; si[i * 4 + 1] = ch[a + 1]; sw[i * 4] = 1 - f; sw[i * 4 + 1] = f; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    parts.push({ name: 'Tail', geo: g, mat: 'coat' });
    hairy.push({ geo: g, info: { zone: new Uint8Array(n).fill(ZONES.indexOf('tail')), t: Float32Array.from({ length: n }, (_, i) => i < (cuts + 1) * sides ? Math.floor(i / sides) / cuts : i === (cuts + 1) * sides ? 0 : 1) } });
  }
  // hair
  if (s.hair && s.hair.length) { const g = growHair(hairy, s.hair, s, J, coat, level.hair, both.map(([, sg]) => ({ p: socket(sg).addScaledVector(gaze(sg), -R * .1), r: R * 1.12 }))); if (g) parts.push({ name: 'Hair', geo: g, mat: 'hair' }); }
  if (F.nails && s.nails) for (const [p, r, bone, g3] of F.nails) { const g = ball(r, 14, 10); g.scale(.92, 1, .40); g.deleteAttribute('uv'); add('Toenail', bone, tint(g, () => col(s.nails)), 'horn', p, facing([0, 1, -.15], g3)); }
  // claws, nails and teeth: one part for each bone
  const few = [], bags = new Map();
  for (const q of parts) {
    if (!/^(Claw|Toenail|Tooth)$/.test(q.name)) { few.push(q); continue; }
    const k = q.name + q.bone; if (!bags.has(k)) { const b = { ...q, name: { Claw: 'Claws', Toenail: 'Toenails', Tooth: 'Teeth' }[q.name], geos: [] }; bags.set(k, b); few.push(b); }
    const g = plain(q.geo.clone()); g.applyMatrix4(new THREE.Matrix4().compose(q.pos, q.q || new THREE.Quaternion(), V(1, 1, 1))); bags.get(k).geos.push(g);
  }
  for (const b of bags.values()) { b.geo = mergeGeometries(b.geos); b.pos = V(); b.q = null; delete b.geos; }
  return few;
}

/* ── From afar: the animal as a few simple tubes on the same bones, about a thousand triangles in all, without eyes, claws or mouth.
   A point takes the mean of the coat round it, and long hair just makes it rounder, in the colour of the hair. ── */
export function sketch(s, J, names) {
  level = { parts: .15 };
  const h = s.h, hl = J.hl, head = HEADS[s.skull], F = fleshOut(s, J), both = [['_L', 1], ['_R', -1]], coat = coatOf(s, J, J.inHead(.16, head.eye[1], head.eye[0])), relief = s.relief ? RELIEF[s.relief[0]](s, J, ...s.relief.slice(1)) : null;
  const pos = [], nor = [], cs = [], si = [], sw = [], idx = [], parts = [], one = V(), side = V(), up = V(), c = new THREE.Color(), sum = new THREE.Color(), na = s.neck[1] * DEG, np = V(0, Math.cos(na), -Math.sin(na));
  const fur = (s.hair || []).filter((R) => R.len > .012).map((R) => ({ ...R, zones: [].concat(R.z), t: R.t || [-9, 9], up: R.up || [-1.1, 1.1], side: R.dir === 'side', out: R.len * h * (R.dir === 'out' ? .8 : R.dir === 'side' ? .12 : .2 + .5 * (R.lift ?? .3)), over: R.col ? col(R.col) : null }));
  const put = (p, n, zone, t, chain, u, r, own) => {
    if (own) c.copy(own);
    else { // the mean of the places round it, so that stripes and patches come out in their right shares
      const at = { zone, t }, wide = Math.max(r, .10 * h) * .9; sum.setRGB(0, 0, 0); side.set(-n.z, 0, n.x); if (side.lengthSq() < .01) side.set(1, 0, 0); side.normalize(); up.crossVectors(n, side);
      for (let e = 0; e < 14; e++) { const a = e * 2.39996, far = wide * Math.sqrt((e + .5) / 14); coat(c, one.copy(p).addScaledVector(side, Math.cos(a) * far).addScaledVector(up, Math.sin(a) * far), n, at); sum.add(c); } c.copy(sum).multiplyScalar(1 / 14);
      if (relief) p.addScaledVector(n, relief(p.x, p.y, p.z, zone));
      let far = 0; for (const R of fur) {
        const up = zone === 'body' && t > 1.05 ? n.dot(np) : n.y; if (!R.zones.includes(zone) || t < R.t[0] - .04 || t > R.t[1] + .04 || up < R.up[0] || up > R.up[1] || (R.x && Math.abs(p.x) > R.x * h + (R.side ? R.len * h * .8 : .002))) continue;
        far = Math.max(far, R.out); if (R.over) c.lerp(R.over, .85);
      }
      p.addScaledVector(n, far);
    }
    pos.push(p.x, Math.max(0, p.y), p.z); nor.push(n.x, n.y, n.z); cs.push(c.r, c.g, c.b);
    const q = clamp(u, 0, chain.length - 1), a = Math.min(Math.floor(q), chain.length - 1), b = Math.min(a + 1, chain.length - 1); si.push(chain[a], chain[b], 0, 0); sw.push(1 - (q - a), q - a, 0, 0);
    return pos.length / 3 - 1;
  };
  // one run of points { p, r, w, u, t } as a tube with pointed ends
  const tube = (pts, sides, zone, bones, own = null) => {
    const chain = bones.map((n) => names.indexOf(n)), n = pts.length, d = pts.map((q, i) => { const v = pts[Math.min(i + 1, n - 1)].p.clone().sub(pts[Math.max(i - 1, 0)].p); return v.lengthSq() > 1e-12 ? v.normalize() : V(0, 0, 1); });
    const list = pts.map((q, i) => { const X = V(1, 0, 0).addScaledVector(d[i], -d[i].x); if (X.lengthSq() < .01) X.set(0, 0, 1).addScaledVector(d[i], -d[i].z); X.normalize(); const U = d[i].clone().cross(X); return Array.from({ length: sides }, (_, j) => { const a = j / sides * TAU + Math.PI / 2, x = Math.cos(a), y = Math.sin(a); return put(q.p.clone().addScaledVector(X, x * q.w).addScaledVector(U, y * q.r), V().addScaledVector(X, x * q.r).addScaledVector(U, y * q.w).normalize(), zone, q.t, chain, q.u, q.r, own); }); });
    for (let i = 1; i < n; i++) for (let j = 0; j < sides; j++) { const a = list[i - 1], b = list[i], k = (j + 1) % sides; idx.push(a[j], a[k], b[k], a[j], b[k], b[j]); }
    for (const [i, way] of [[0, -1], [n - 1, 1]]) { const q = pts[i], tip = put(q.p.clone().addScaledVector(d[i], way * Math.min(q.r, q.w) * .8), d[i].clone().multiplyScalar(way), zone, q.t, chain, q.u, q.r, own), a = list[i]; for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; way > 0 ? idx.push(a[j], a[k], tip) : idx.push(a[k], a[j], tip); } }
  };
  const SIDES = { body: 8, head: 6, foreleg: 5, hindleg: 5, jaw: 5 };
  // (the trunk gets a point between every two, so that a band across it keeps its place)
  const between = (pts) => pts.flatMap((b, i) => i ? [Object.fromEntries(['r', 'w', 'u', 't'].map((k) => [k, (pts[i - 1][k] + b[k]) / 2]).concat([['p', pts[i - 1].p.clone().lerp(b.p, .5)]])), b] : [b]);
  for (const [g, pts] of F.runs) { const { zone, chain, op } = F.g[g]; if (op > 0 && zone !== 'toes' && zone !== 'udder') tube(zone === 'body' && pts.length > 2 ? between(pts) : pts, SIDES[zone] || 6, zone, chain); }
  // paws, and hooves
  const table = LEG_FLESH[s.foot], f = (s.limb || [1, 1])[1] * h;
  for (const [k] of both) for (const [side, bone, a, b, t0] of [['f', 'Fingers' + k, J['knuckle' + k], J['finger' + k]], ['b', 'Toes' + k, J['ball' + k], J['toe' + k]]]) {
    const toe = (table.toes || {})[side];
    if (toe) { const hand = LEGS[s.foot].arm && side === 'f', n = s.toeCount || toe[0], r = toe[1] * f * (s.feet || 1), w = Math.max(r, toe[2] * f * (s.feet || 1) * n / 2); tube([{ p: a.clone().setY(hand ? a.y : Math.max(r, a.y * .8)), r, w: w * .8, u: 0, t: 0 }, { p: V(b.x, hand ? b.y : Math.max(r * .8, b.y), b.z - Math.sign(b.z - a.z) * r), r: r * .8, w, u: 0, t: 1 }], 5, 'toes', [bone]); }
    if (s.hoof) { const big = s.hoof.size || 1; tube([{ p: a.clone().lerp(b, .58), r: .036 * f, w: .034 * f, u: 0, t: 0 }, { p: V(b.x, .012 * f, b.z), r: .046 * f * big, w: .042 * f * big, u: 0, t: 1 }], 5, 'toes', [bone], col(s.hoof.color || '#2b2522')); }
  }
  if (s.tail[0] > .03 && s.tailFur) { const prof = curve(s.tailFur); tube([1, 2, 3, 4, 5, 6, 7].map((i) => { const t = (i - 1) / 6, r = prof(t) * h; return { p: J['tail' + i], r, w: r * (s.tailFlat || 1), u: .5 + t * 6, t }; }), 5, 'tail', ['Hips', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6']); }
  // ears: a leaf of five points, or an elephant's fan; inside and outside
  if (s.ear) for (const [k, sg] of both) {
    const e = s.ear, L = e.l * h, W = e.w * L, joint = J['ear' + k], outer = new THREE.Color(), inner = col(e.in || '#c99a86'), pts = [], tri = [], bone = names.indexOf('Ear' + k); coat(outer, joint, V(0, 1, 0), { zone: 'ear', t: .5 });
    if (e.kind === 'flap') {
      const len = Math.min(.5 * L, .80 * hl), top = V(sg * .30 * hl, J.head.y - .19 * hl + len * .5, J.head.z - .05 * hl), [a0, a1] = (e.spread || [66, 20]).map((a) => a * DEG), wide = (Math.cos(a0) - Math.cos(a1)) / (a1 - a0), back = (Math.sin(a1) - Math.sin(a0)) / (a1 - a0);
      for (const i of [0, 2, 4, 6, 7, 8, 9, 11, 12]) { const [x, y] = RIM[i]; pts.push(V(top.x + sg * W * x * wide, top.y + y * L, top.z - W * x * back)); } pts.push(pts.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / pts.length)); for (let i = 0; i < 9; i++) sg > 0 ? tri.push([9, (i + 1) % 9, i]) : tri.push([9, i, (i + 1) % 9]);
    } else {
      const m = EARS[e.kind], dir = V(...e.dir).multiply(V(sg, 1, 1)).normalize(), q = facing(dir.toArray(), [e.open[0] * sg, e.open[1], e.open[2]]);
      for (const [x, y] of [[-m.base, 0], [-1, m.peak], [0, 1], [1, m.peak], [m.base, 0]]) pts.push(V(x * W, y * L, 0).applyQuaternion(q).add(joint)); tri.push([0, 4, 3], [0, 3, 1], [1, 3, 2]);
    }
    const n = pts[tri[0][1]].clone().sub(pts[tri[0][0]]).cross(pts[tri[0][2]].clone().sub(pts[tri[0][0]])).normalize();
    for (const way of [1, -1]) { const at = pts.map((p) => put(p.clone(), n.clone().multiplyScalar(way), 'ear', .5, [bone], 0, 0, way > 0 ? inner : outer)); for (const [a, b, d] of tri) way > 0 ? idx.push(at[a], at[b], at[d]) : idx.push(at[a], at[d], at[b]); }
  }
  const geo = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', cs, 3], ['skinWeight', sw, 4]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setIndex(idx);
  parts.push({ name: 'Skin', geo, mat: 'coat' });
  for (const H of [].concat(s.horns || [])) {
    const [z, y, x] = H.at || [.10, .12, .07];
    for (const [, sg] of x ? both : [['', 1]]) parts.push({ name: 'Horn', bone: H.jaw ? 'Jaw' : 'Head', geo: hornShape(H, H.l * h, sg), mat: 'horn', pos: J.inHead(x * sg, y, z), q: H.tilt ? new THREE.Quaternion().setFromEuler(new THREE.Euler(H.tilt[0] * DEG, (H.tilt[1] || 0) * DEG * sg, (H.tilt[2] || 0) * DEG * sg)) : null });
  }
  return parts;
}

/* ─────────────────────────── COATS ───────────────────────────
   coat: [back, belly]. marks: laid over it one after another, each [kind, colour, how].
   Sizes are shares of shoulder height; on the face they are shares of the head's length. */
const hash = (x, y, z) => { let k = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); k = Math.imul(k ^ (k >>> 13), 1103515245); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
let SEED = 0; // shifts every scatter, so that no two animals need have the same markings
function noise(x, y, z) {
  x += SEED; const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - a), v = f(y - b), w = f(z - c), g = (i, j) => mix(hash(a, b + i, c + j), hash(a + 1, b + i, c + j), u);
  return mix(mix(g(0, 0), g(1, 0), v), mix(g(0, 1), g(1, 1), v), w);
}
const fbm = (x, y, z) => noise(x, y, z) * .6 + noise(x * 2.1 + 5, y * 2.1, z * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 9, z * 4.3) * .12;
function cells(x, y, z) { // distance to the nearest and the next of a scatter of points
  x += SEED; const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let d1 = 9, d2 = 9, id = 0;
  for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (let k = c - 1; k <= c + 1; k++) {
    const d = (i + .15 + .7 * hash(i, j, k) - x) ** 2 + (j + .15 + .7 * hash(i + 71, j, k) - y) ** 2 + (k + .15 + .7 * hash(i, j + 37, k) - z) ** 2;
    if (d < d1) { d2 = d1; d1 = d; id = hash(i, j, k + 113); } else if (d < d2) d2 = d;
  }
  return [Math.sqrt(d1), Math.sqrt(d2), id];
}
const gate = (v, a, b, s) => Math.min(ease(a - s, a + s, v), 1 - ease(b - s, b + s, v));
const MARKS = {
  all: () => 1,
  under: (o, lo = .05, hi = -.65) => o.zone === 'tail' || o.zone === 'ear' || o.zone === 'toes' ? 0 : ease(lo, hi, o.up + (o.leg ? .25 : 0)),
  legs: (o, y = .3, soft = .04, which = 'all') => o.leg && (which === 'all' || (which === 'front') === o.front) ? 1 - ease(y - soft, y + soft, o.y + .02 * (o.n(20) - .5)) : 0,
  inner: (o) => o.leg || /shoulder|upperarm|thigh/.test(o.zone) ? ease(.1, -.6, o.nx) : 0,
  muzzle: (o, z = .72, soft = .08) => o.head ? ease(z - soft, z + soft, o.hz - Math.abs(o.hy) * .1) : 0,
  chin: (o, z = .45, soft = .06) => o.head ? ease(-.02, -.10, o.hy) * ease(z - soft, z + soft, o.hz) : 0,
  eyes: (o, r = .09, soft = .03, dz = 0, dy = 0, long = 1) => o.head ? 1 - ease(r - soft, r + soft, Math.hypot((o.hz - o.ez - dz) / long, o.hy - o.ey - dy, (Math.abs(o.hx) - o.ex) * .8)) : 0,
  blaze: (o, w = .05, z0 = .1, z1 = 1, soft = .015) => o.head && o.hup > 0 ? (1 - ease(w - soft, w + soft, Math.abs(o.hx))) * gate(o.hz, z0, z1, .05) : 0,
  chevron: (o, w = .022, z = .10) => o.head && o.hup > 0 ? gate(o.hz + Math.abs(o.hx) * .9, o.ez + z - w, o.ez + z + w, .010) * (1 - ease(.10, .13, Math.abs(o.hx))) : 0, // a pale V between the eyes
  cheekline: (o, y = 0, w = .04, z0 = .1, z1 = .9) => o.head ? gate(o.hy + (o.hz - .5) * .1, y - w, y + w, .02) * gate(o.hz, z0, z1, .06) * ease(.03, .06, Math.abs(o.hx)) : 0,
  face: (o, z = .5, soft = .06, r = .3, top = .25) => o.head ? ease(top + .05, top - .05, o.hy) * ease(z - soft, z + soft, o.hz + (.14 - Math.abs(o.hy - .02)) * .3) * (1 - ease(r - .04, r + .04, Math.abs(o.hx))) : 0,
  head: (o, z = -.05, soft = .1) => o.zone === 'ear' ? 1 : o.head ? ease(z - soft, z + soft, o.hz) : 0,
  ears: (o) => o.zone === 'ear' ? 1 : 0,
  tail: (o, t = 0, soft = .05) => o.zone === 'tail' ? ease(t - soft, t + soft + 1e-4, o.t) : 0,
  rings: (o, n = 6, share = .5, t0 = 0) => o.zone === 'tail' && o.t > t0 ? ease(-.1, .15, Math.sin(o.t * n * TAU) + (share - .5) * 2) : 0,
  tear: (o) => o.head ? gate(o.hz, o.ez - .01, o.ez + .26, .03) * (1 - ease(.012, .026, Math.abs(o.hy - o.ey + (o.hz - o.ez) * .55 + .02))) * ease(.03, .05, Math.abs(o.hx)) : 0,
  dorsal: (o, w = .02, q0 = -.3, q1 = 2.2) => o.body && o.up > .1 && o.along > q0 && o.along < q1 ? 1 - ease(w * .7, w * 1.3, Math.abs(o.x)) : 0,
  stripes: (o, k = 7, share = .5, warp = .10, y0 = 0, y1 = 9) => { const f = o.run * k + warp * k * (fbm(o.x * 3.1, o.y * 3.1, o.z * 3.1) - .5) * 1.4, w = Math.sin(f * TAU) + .5 * (o.n(9) - .5); return ease(-.14, .14, w + (share - .5) * 2) * gate(o.y, y0, y1, .05); },
  tiger: (o, k = 8, share = .32) => { const f = o.run * k + 1.5 * (fbm(o.x * 4, o.y * 2.4, o.z * 5) - .5) + .10 * k * Math.abs(o.x) * (o.head ? 0 : 1), a = Math.sin(f * TAU), fade = .5 * (noise(o.x * 9, o.y * 5, o.z * 16) - .45) + (o.head ? -.1 : .35 * ease(-.1, .7, o.up) - .12); return ease(-.10, .16, a + (share - .5) * 2 + fade) * (o.zone === 'toes' ? 0 : o.head ? ease(o.ez + .10, o.ez - .06, o.hz) * ease(-.16, -.06, o.hy) : 1); },
  legstripes: (o, k = 9, share = .5) => (o.leg || /thigh|haunch/.test(o.zone) || (o.body && o.q < .12)) && !o.head ? MARKS.stripes(o, k, share, .06) * (o.front && !o.leg ? 0 : 1) : 0,
  backspots: (o, k = 12, r = .24, y = .62) => o.head || o.leg || o.zone === 'tail' ? 0 : MARKS.spots(o, k, r, .06) * ease(y - .05, y + .05, o.y) * (o.body && o.along > 1.2 ? 0 : 1),
  spots: (o, k = 16, r = .30, soft = .07, min = 0) => { const [d, , id] = cells(o.x * k, o.y * k, o.z * k); return id < min ? 0 : 1 - ease(r - soft, r + soft, d + .16 * (o.n(k * 2.2) - .5)); },
  rosettes: (o, k = 9, r = .40, w = .15) => { const [d] = cells(o.x * k, o.y * k, o.z * k), small = o.head || o.leg || o.zone === 'tail' || o.y < .48; if (small) return MARKS.spots(o, k * 2.1, .33, .08); return gate(d + .10 * (o.n(k * 3) - .5), r - w, r + w * .6, .05) * ease(.28, .42, o.n(k * 2.6)); },
  patches: (o, k = 2.6, share = .45, soft = .02, seed = 0) => ease(1 - share - soft, 1 - share + soft, (fbm(o.x * k + seed, o.y * k + seed * 1.7, o.z * k - seed) - .5) * 1.7 + .5),
  net: (o, k = 7, w = .10) => { const [a, b] = cells(o.x * k, o.y * k, o.z * k); return 1 - ease(w * .6, w * 1.4, b - a); },
  saddle: (o, q0 = -.1, q1 = 1.0, up = .1, soft = .25) => (o.body || /shoulder|haunch|thigh/.test(o.zone) ? ease(up - soft, up + soft, o.up + .2 * (o.n(6) - .5)) : 0) * gate(o.along, q0, q1, .08),
  band: (o, q0 = .7, q1 = 1.1, soft = .03) => o.head ? 0 : o.leg ? (o.front && q1 - q0 > .2 && q1 > .8 && q0 < 1 ? 1 : 0) : gate(o.q + .03 * (o.n(6) - .5), q0, q1, soft),
  hind: (o, q = .45, soft = .05) => o.head ? 0 : o.zone === 'tail' || (o.leg && !o.front) ? 1 : 1 - ease(q - soft, q + soft, o.q + .04 * (o.n(6) - .5)),
  fore: (o, q = .75, soft = .06) => o.head || (o.leg && o.front) ? 1 : o.zone === 'tail' || o.leg ? 0 : ease(q - soft, q + soft, o.q + .04 * (o.n(6) - .5)),
  neck: (o, t0 = 1.05, t1 = 2.3, soft = .06) => o.head ? (t1 > 2.05 ? 1 - ease(t1 - 2.05, t1 - 1.95, o.hz) : 0) : o.body ? gate(o.along, t0, t1, soft) : 0,
  throat: (o, t0 = .95, t1 = 2.2, up = -.25) => o.body ? gate(o.along, t0, t1, .08) * ease(up + .15, up - .15, o.up) : 0,
  cap: (o) => o.head ? ease(.20, .30, o.hy) * ease(.55, .42, o.hz) : 0,
  cheekring: (o) => o.head ? ease(.16, .20, Math.abs(o.hx)) * gate(o.hz, .42, .72, .05) * ease(.16, .06, o.hy) : 0,
  mandrill: (o) => o.head ? gate(o.hz, .56, .92, .03) * ease(.040, .060, Math.abs(o.hx)) * ease(-.09, -.05, o.hy) * (.62 + .38 * Math.sin(Math.abs(o.hx) * 160)) : 0,
  sash: (o, w = .07) => o.head || o.leg || o.zone === 'tail' ? 0 : (1 - ease(w - .012, w + .012, Math.abs(o.y - (.50 + (1.02 - o.q) * .74)))) * gate(o.q, .40, 1.20, .03),
  vest: (o) => o.head || o.zone === 'tail' ? 0 : o.leg || /upperarm/.test(o.zone) ? (o.front && o.y > .52 ? 1 : 0) : gate(o.along, -.05, 1.12, .05) * (o.q > .72 && o.up > .3 ? ease(.10, .05, Math.abs(o.q - .92)) : 1) * (/thigh|haunch/.test(o.zone) ? 0 : 1),
  rumpspot: (o) => o.head ? 0 : 1 - ease(.05, .07, Math.hypot(o.q - .06, (o.y - o.tailY - .02) * 1.4, (Math.abs(o.x) - .08) * .8)),
  badger: (o) => o.head ? gate(Math.abs(o.hx) * .9 + Math.max(0, .06 - o.hy) * .8, .070, .155, .015) * gate(o.hz, -.15, o.ez + .34, .05) * (o.hy > -.10 ? 1 : 0) : 0,
  silver: (o) => o.zone === 'tail' ? .7 * ease(.25, .0, o.t) : o.leg ? 0 : o.head ? ease(.125, .150, o.hy) * ease(.62, .50, o.hz) : ease(.32, .42, o.up),
  flankband: (o) => o.leg || o.head ? 0 : o.zone === 'tail' ? .6 * ease(.4, .1, o.t) : gate(o.up, .10, .62, .12) * ease(1.0, .72, o.q),
  flank: (o, y = .62, w = .035, q0 = .05, q1 = .95) => o.leg || o.head || o.zone === 'tail' ? 0 : gate(o.y - (o.q - .5) * .04, y - w, y + w, .012) * gate(o.q, q0, q1, .05) * ease(.2, .5, Math.abs(o.nx)),
  lines: (o, w = .014, xs = [.06], q0 = -.2, q1 = 1.9) => { if (!o.body || o.up < -.1) return 0; const a = Math.atan2(Math.abs(o.x), Math.max(.001, o.over())); let m = 0; for (const x of xs) m = Math.max(m, 1 - ease(w * .7, w * 1.3, Math.abs(a - x))); return m * gate(o.along, q0, q1, .06); },
  rump: (o, r = .17, dy = 0) => o.head || (o.zone === 'tail' && o.t > .12) ? 0 : 1 - ease(r - .02, r + .02, Math.hypot(o.x * .9, o.y - o.tailY - dy, Math.max(0, o.z - o.tailZ) * 1.5)),
  grizzle: (o, amount = .5, k = 40) => amount * ease(.4, .75, o.n(k)),
  low: (o, y = .4, soft = .1) => 1 - ease(y - soft, y + soft, o.y),
  high: (o, y = .8, soft = .1) => o.head ? 0 : ease(y - soft, y + soft, o.y),
};
function coatOf(s, J, eyeAt = J.head) {
  const h = s.h, hl = J.hl, head = HEADS[s.skull], base = col(s.coat[0]), marks = [...(s.coat[1] ? [['under', s.coat[1], s.coat[2], s.coat[3]]] : []), ...(s.marks || [])].map(([k, c, ...a]) => [MARKS[k], col(c), a]);
  const na = s.neck[1] * DEG, nd = V(0, Math.sin(na), Math.cos(na)), np = V(0, nd.z, -nd.y), z0 = J.frame(0).z, z1 = J.frame(1).z, n0 = J.neck1, mid = (z0 + z1) / 2, rim = s.rim ? col(s.rim) : null, hv = V();
  const elbow = J.elbow_L.y / h, hip = J.hip_L.y / h, tl = J.tail1, eye0 = { x: Math.abs(eyeAt.x) / hl, y: eyeAt.clone().sub(J.head).dot(J.hy) / hl, z: eyeAt.clone().sub(J.head).dot(J.hz) / hl };
  const o = { n: (k) => noise(o.x * k + 31, o.y * k + 17, o.z * k + 53), over: () => o.y - J.frame(clamp(o.q, 0, 1)).y / h }; // what a mark can go by, filled in for each point in turn
  return (c, p, n, info) => {
    const zone = info.zone, x = p.x / h, y = p.y / h, z = p.z / h, body = zone === 'body' || zone === 'hump', headZ = zone === 'head' || zone === 'jaw' || zone === 'lid', leg = zone === 'foreleg' || zone === 'hindleg' || zone === 'toes', side = Math.sign(p.x) || 1;
    if (zone === 'lid' && rim) return c.copy(rim);
    SEED = s.seed || 0;
    if (zone === 'udder') return c.set(s.udderColor || '#dba898');
    const onNeck = zone === 'body' ? ease(.98, 1.25, info.t) : 0;
    o.zone = zone; o.x = x; o.y = y; o.z = z; o.body = body; o.leg = leg; o.head = headZ; o.t = info.t; o.front = p.z > mid; o.nx = n.x * side; o.up = mix(n.y, n.dot(np), onNeck); o.q = (p.z - z0) / (z1 - z0); o.along = body ? info.t : o.q;
    hv.copy(p).sub(J.head); o.hz = hv.dot(J.hz) / hl; o.hy = hv.dot(J.hy) / hl; o.hx = p.x / hl; o.hup = n.dot(J.hy); o.ez = eye0.z; o.ey = eye0.y; o.ex = eye0.x; o.tailY = tl.y / h; o.tailZ = tl.z / h;
    // stripes run across the trunk and the neck, and turn to go round the legs
    const hq = ease(.38, -.02, o.q) * ease(hip * 1.12, hip * .72, y), fq = ease(elbow * 1.12, elbow * .82, y) * ease(.55, .75, o.q), w = headZ || zone === 'tail' ? 0 : Math.max(hq, fq, leg ? 1 : 0);
    const along = mix(z, (z1 / h) + hv.copy(p).sub(n0).dot(nd) / h, onNeck);
    o.run = zone === 'tail' ? info.t * s.tail[0] * 1.2 : headZ ? (Math.abs(o.hx) * 2.6 + o.hz * .8) * s.head[0] : mix(along, -y * 1.25 + (o.front ? 1.0 : .42), w);
    c.copy(base); for (let i = 0; i < marks.length; i++) { const [f, k, a] = marks[i], m = f(o, a[0], a[1], a[2], a[3], a[4], a[5]); if (m > 0) c.lerp(k, m < 1 ? m : 1); }
    if (zone === 'lid') c.multiplyScalar(.5);
    SEED = 0;
  };
}
// relief on the skin itself: wool, wrinkles, plates
const RELIEF = {
  wool: (s, J, a = .014, k = 15, bare = 'leg|toes|jaw|head|udder') => {
    const none = Object.fromEntries(ZONES.map((z) => [z, new RegExp(bare).test(z)])), e = HEADS[s.skull].eye, A = J.inHead(0, e[1], e[0] + .02), B = J.nose.clone().sub(A), l2 = B.lengthSq();
    return (x, y, z, zone) => { if (none[zone]) return 0; // and it thins out toward the face, which stays bare from the eyes to the nose
      const dy = y - A.y, dz = z - A.z, t = clamp((dy * B.y + dz * B.z) / l2, 0, 1), f = ease(.20, .36, Math.sqrt(x * x + (dy - B.y * t) ** 2 + (dz - B.z * t) ** 2) / J.hl); if (!f) return 0;
      const [d] = cells(x / s.h * k, y / s.h * k, z / s.h * k); return a * s.h * f * (zone === 'foreleg' || zone === 'hindleg' ? .5 : 1) * (1 - Math.min(1, d * 1.15) ** 2); };
  },
  wrinkle: (s, J, a = .0032, k = 1) => (x, y, z) => { const f = k / s.h, r = 1 - Math.abs(2 * noise(x * 7 * f, y * 26 * f, z * 9 * f) - 1), t = 1 - Math.abs(2 * noise(x * 20 * f + 9, y * 13 * f, z * 22 * f) - 1); return -a * s.h * (r ** 4 + .7 * t ** 4); },
  bands: (s, J, a = .012, n = 9, q0 = .22, q1 = .72) => { const z0 = J.frame(0).z, z1 = J.frame(1).z; return (x, y, z, zone) => { if (/leg|toes|jaw|head/.test(zone) || y < s.h * .42) return 0; const q = (z - z0) / (z1 - z0); if (q > q0 && q < q1) { const t = ((q - q0) / (q1 - q0) * n) % 1; return a * s.h * (.25 + .75 * t * (1 - Math.pow(t, 9))); } const [d] = cells(x / s.h * 26, y / s.h * 26, z / s.h * 26); return a * s.h * (.9 - .5 * ease(.35, .6, d)); }; },
  folds: (s, J, a = .020, qs = [.16, .80, 1.02]) => { const z0 = J.frame(0).z, z1 = J.frame(1).z; return (x, y, z, zone) => { if (/toes|jaw|head/.test(zone)) return 0; const q = (z - z0) / (z1 - z0) + .10 * (y / s.h - .6); let d = 0; for (const f of qs) d -= Math.exp(-(((q - f) / .022) ** 2)); d += .7 * Math.exp(-(((y / s.h - .40) / .02) ** 2)) * (/leg/.test(zone) ? -1 : 0); const [c] = cells(x / s.h * 24, y / s.h * 24, z / s.h * 24); return a * s.h * d + (q < .22 || q > .74 ? .0045 * s.h * (1 - ease(.18, .5, c)) : 0); }; },
  lumps: (s, J, a = .006, k = 20) => (x, y, z) => { const [d] = cells(x / s.h * k, y / s.h * k, z / s.h * k); return a * s.h * (1 - ease(.2, .55, d)); },
};
/* ── The bones: name, parent, the joint it turns on, the point it reaches to ── */
export function boneList(s) {
  const b = [
    ['Hips', 'Root', 'hips', 'spine1'], ['Spine1', 'Hips', 'spine1', 'spine2'], ['Spine2', 'Spine1', 'spine2', 'chest'], ['Chest', 'Spine2', 'chest', 'neck1'],
    ['Neck1', 'Chest', 'neck1', 'neck2'], ['Neck2', 'Neck1', 'neck2', 'neck3'], ['Neck3', 'Neck2', 'neck3', 'head'], ['Head', 'Neck3', 'head', 'nose'], ['Jaw', 'Head', 'jaw', 'chin'],
  ];
  for (const k of ['_L', '_R']) b.push(
    ['Ear' + k, 'Head', 'ear' + k, 'earTip' + k],
    ['Shoulder' + k, 'Chest', 'blade' + k, 'shoulder' + k], ['UpperArm' + k, 'Shoulder' + k, 'shoulder' + k, 'elbow' + k], ['Forearm' + k, 'UpperArm' + k, 'elbow' + k, 'wrist' + k],
    ['Hand' + k, 'Forearm' + k, 'wrist' + k, 'knuckle' + k], ['Fingers' + k, 'Hand' + k, 'knuckle' + k, 'finger' + k],
    ['Thigh' + k, 'Hips', 'hip' + k, 'knee' + k], ['Shin' + k, 'Thigh' + k, 'knee' + k, 'hock' + k], ['Foot' + k, 'Shin' + k, 'hock' + k, 'ball' + k], ['Toes' + k, 'Foot' + k, 'ball' + k, 'toe' + k],
  );
  for (let i = 1; i <= 6; i++) b.push(['Tail' + i, i > 1 ? 'Tail' + (i - 1) : 'Hips', 'tail' + i, 'tail' + (i + 1)]);
  if (s.trunk) for (let i = 1; i <= 5; i++) b.push(['Trunk' + i, i > 1 ? 'Trunk' + (i - 1) : 'Head', 'trunk' + i, 'trunk' + (i + 1)]);
  return b;
}

/* ─────────────────────────── MOVEMENT ───────────────────────────
   The feet are placed first; each leg then bends to reach its foot.
   So any gait or pose fits any length of leg, neck or back.
   What moves is a rig: { s, J, bones, above, rest, lids, beds } (see mammal-rig.mjs): the species, its joints, the bones
   by name, the bone each hangs on, where they stand at rest, the eyelids and an elephant's ears; and its soles (solesOf),
   over which its feet roll as it goes.
   off: when each foot lands (left front, right front, left hind, right hind), as a share of the cycle.
   duty: the share of the cycle a foot is on the ground · stride, lift: in leg lengths.          */
const GAITS = {
  walk:    { off: [.25, .75, 0, .5],  duty: .64, stride: 1.00, lift: .11, period: .95, bob: .008, roll: 2.5, yaw: 3.5, nod: 2.5, drop: .025, fold: 42 },
  pace:    { off: [.12, .62, 0, .5],  duty: .62, stride: 1.05, lift: .10, period: .95, bob: .010, roll: 3,   yaw: 2.5, nod: 3,   drop: .02,  fold: 42 },
  primate: { off: [.75, .25, 0, .5],  duty: .64, stride: 1.05, lift: .12, period: .95, bob: .010, roll: 3,   yaw: 5,   nod: 1,   drop: .03,  fold: 30 },
  trot:    { off: [.5, 0, 0, .5],     duty: .44, stride: 1.55, lift: .17, period: .66, bob: .020, roll: 1.2, yaw: 2,   nod: 1,   drop: .035, fold: 62 },
  amble:   { off: [.25, .75, 0, .5],  duty: .52, stride: 1.15, lift: .11, period: .70, bob: .010, roll: 3,   yaw: 3,   nod: 2,   drop: .02,  fold: 40 },
  gallop:  { off: [.38, .52, 0, .13], duty: .27, stride: 2.60, lift: .24, period: .50, bob: .035, roll: .5,  yaw: 0,   nod: 2,   drop: .05,  fold: 78, pitch: 4, flex: 9 },
  bound:   { off: [.46, .52, 0, .03], duty: .32, stride: 2.00, lift: .22, period: .55, bob: .070, roll: 0,   yaw: 0,   nod: 2,   drop: .03,  fold: 50, pitch: 7, flex: 24 },
  hop:     { off: [0, 0, 0, 0],       duty: .34, stride: 2.10, lift: .30, period: .62, bob: .090, roll: 0,   yaw: 0,   nod: 3,   drop: .02,  fold: 30, pitch: 5, flex: 6, lean: 16 },
};
export const ACTIONS = ['Stand', 'Walk', 'Trot', 'Gallop', 'Graze', 'Sit', 'Lie down', 'Rear up'];
const GAIT_OF = { // what each body does for Walk, Trot and Gallop
  hoof: ['walk', 'trot', 'gallop'], paw: ['walk', 'trot', 'gallop'], flat: ['walk', 'trot', 'gallop'], pillar: ['walk', 'amble', 'amble'],
  small: ['walk', 'trot', 'bound'], hop: ['hop', 'hop', 'hop'], knuckle: ['primate', 'primate', 'gallop'], hand: ['primate', 'trot', 'gallop'],
};
/** the gait an animal has for Walk, Trot or Gallop: its numbers, how long a cycle lasts (s) and how far one goes (m) */
export function gaitOf(r, act) {
  const { s, J } = r, slot = ACTIONS.slice(1, 4).indexOf(act); if (slot < 0) return null;
  const kind = (s.gaits || [])[slot] || GAIT_OF[s.foot][slot], g = { ...GAITS[kind], ...(s.gait || {}) }, fast = GAIT_OF[s.foot][0] === kind && slot > 0 ? 1 + slot * .3 : 1;
  return { ...g, kind, lasts: g.period * Math.sqrt(s.h) / fast, goes: g.stride * J.hip_L.y * (s.reach || 1) };
}
const X = V(1, 0, 0), Y = V(0, 1, 0), TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const qx = (a) => new THREE.Quaternion().setFromAxisAngle(X, a);
const pitchOf = (v) => Math.atan2(-v.y, v.z); // how far a direction points down, from straight ahead

// place and turn of a bone in the animal's own space
function absOf(r, name) {
  if (name === 'Root') return { p: V(), q: new THREE.Quaternion() };
  const o = r.bones[name], up = absOf(r, r.above[name]);
  return { p: o.position.clone().applyQuaternion(up.q).add(up.p), q: up.q.multiply(o.quaternion) };
}

const LIMB = {
  f: { up: 'Shoulder', bones: ['UpperArm', 'Forearm', 'Hand', 'Fingers'], joints: ['shoulder', 'elbow', 'wrist', 'knuckle', 'finger'] },
  b: { up: 'Hips', bones: ['Thigh', 'Shin', 'Foot', 'Toes'], joints: ['hip', 'knee', 'hock', 'ball', 'toe'] },
};
// how a foot is turned: up or down by a, then round its upright by yaw
const footTurn = (a, yaw = 0) => (yaw ? new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(qx(a)) : qx(a));
// where the tip of a foot lies when its wrist or hock is at w and the foot is turned by psi, the toes by tau; and back
function tipFrom(r, limb, k, w, psi, tau, yaw = 0, way = 1) {
  const j = LIMB[limb].joints.map((n) => r.J[n + k]);
  return w.clone().addScaledVector(j[3].clone().sub(j[2]).applyQuaternion(footTurn(psi, yaw)), way).addScaledVector(j[4].clone().sub(j[3]).applyQuaternion(footTurn(tau, yaw)), way);
}
function solveLeg(r, limb, k, foot) {
  const L = LIMB[limb], j = L.joints.map((n) => r.J[n + k]), B = L.bones.map((n) => r.bones[n + k]);
  const up = absOf(r, limb === 'f' ? L.up + k : L.up), qT = footTurn(foot.tau, foot.yaw), qM = footTurn(foot.psi, foot.yaw);
  const w = tipFrom(r, limb, k, foot.p, foot.psi, foot.tau, foot.yaw, -1);
  const top = B[0].position.clone().applyQuaternion(up.q).add(up.p), d = w.sub(top);
  const a = j[1].clone().sub(j[0]), b = j[2].clone().sub(j[1]), u = a.clone().add(b), la = a.length(), lb = b.length(), D0 = u.length();
  const n = a.clone().cross(b); if (n.lengthSq() < 1e-12) n.copy(X); n.normalize();
  const fold = Math.abs(la - lb) * 1.05 + 1e-5; // folded as far as it goes, the foot slides ahead rather than through the floor
  if (d.length() < fold) { const y = clamp(d.y, -fold * .96, fold * .96); d.z = Math.sqrt(Math.max(1e-10, fold * fold - y * y - Math.min(d.x * d.x, fold * fold * .05))); d.y = y; }
  const D = clamp(d.length(), fold, (la + lb) * .9995);
  const ang = (p, q, o) => Math.acos(clamp((p * p + q * q - o * o) / (2 * p * q), -1, 1));
  const swing = new THREE.Quaternion().setFromUnitVectors(u.normalize(), d.normalize());
  const turn = (t) => swing.clone().multiply(new THREE.Quaternion().setFromAxisAngle(n, t));
  const qU = turn(ang(la, D0, lb) - ang(la, D, lb)), qL = turn(ang(lb, D, la) - ang(lb, D0, la));
  B[0].quaternion.copy(up.q.invert().multiply(qU));
  B[1].quaternion.copy(qU.clone().invert().multiply(qL));
  B[2].quaternion.copy(qL.clone().invert().multiply(qM));
  B[3].quaternion.copy(qM.clone().invert().multiply(qT));
}
// bends the neck until the nose is at height y with the face pointing down by face; answers how much is missing
function headTo(r, y, face, turn = true) {
  const J = r.J, n1 = absOf(r, 'Neck1'), base = pitchOf(V(0, 0, 1).applyQuaternion(n1.q));
  const seg = [[J.neck2.clone().sub(J.neck1), .45], [J.neck3.clone().sub(J.neck2), .30], [J.head.clone().sub(J.neck3), .25]], hv = J.nose.clone().sub(J.head);
  const f = face * DEG - pitchOf(hv), yOf = (a) => { let q = base, h = n1.p.y; for (const [v, w] of seg) { q += a * w; h += v.y * Math.cos(q) - v.z * Math.sin(q); } return h + hv.y * Math.cos(f) - hv.z * Math.sin(f); };
  let lo = -.6, hi = Math.max(.2, 1.45 - base - pitchOf(J.head.clone().sub(J.neck1)));
  const short = yOf(hi) - y;
  if (short < 0) for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (yOf(m) > y) lo = m; else hi = m; }
  if (turn) { ['Neck1', 'Neck2', 'Neck3'].forEach((nm, i) => { r.bones[nm].rotation.x += hi * seg[i][1]; }); r.bones.Head.rotation.x += f - base - hi; }
  return Math.max(0, short);
}

/* ── Feet on the ground. A foot is two stiff pieces, the toes and what is behind them, and skin that bends between them. ── */
/** what each foot can stand on, seen from the side. points: the points of the skin that are the lowest however it is turned, each [y, z from the
 *  tip of the toes, y, z from the ball, how far it follows the toes and not the foot behind them]; arm: the ball from the tip, [y, z].
 *  skin: { position, skinIndex, skinWeight }; names: its bones in their order */
export function solesOf(r, { position: P, skinIndex: S, skinWeight: W }, names) {
  const out = {}, turns = []; for (let a = -40; a <= 70; a += 10) for (let b = -10; b <= 50; b += 10) turns.push([a * DEG, b * DEG]);
  for (const limb of LEGS[r.s.foot].arm ? ['b'] : ['f', 'b']) for (const k of ['_L', '_R']) {
    const [, , , ball, tip] = LIMB[limb].joints.map((n) => r.J[n + k]), [, , foot, toes] = LIMB[limb].bones.map((n) => names.indexOf(n + k)), all = [], sole = { arm: [ball.y - tip.y, ball.z - tip.z], points: [] };
    for (let i = 0; i < P.count; i++) {
      if (P.getY(i) > .6 * ball.y) continue;
      let a = 0, b = 0; for (let e = 0; e < 4; e++) { const n = S.getComponent(i, e); if (n === toes) a += W.getComponent(i, e); else if (n === foot) b += W.getComponent(i, e); }
      if (a + b > .5) all.push([P.getY(i) - tip.y, P.getZ(i) - tip.z, P.getY(i) - ball.y, P.getZ(i) - ball.z, a / (a + b)]);
    }
    const lowest = new Set(); sole.points = all; if (all.length) for (const [psi, tau] of turns) lowest.add(standsOn(sole, psi, tau)[2]);
    sole.points = [...lowest].map((i) => all[i]); out[limb + k] = sole;
  }
  return out;
}
/** how much room there is under the belly at rest */
export function roomOf({ position: P, skinIndex: S, skinWeight: W }, names) {
  const body = names.map((n) => /^(Hips|Spine|Chest)/.test(n)); let low = Infinity;
  for (let i = 0; i < P.count; i++) if (P.getY(i) < low && W.getX(i) > .6 && body[S.getX(i)]) low = P.getY(i);
  return low;
}
/** what a foot stands on when it is turned by psi and its toes by tau: how high and how far ahead of the tip of the toes that point is, and which it is */
function standsOn({ arm, points }, psi, tau, one = -1) {
  const cp = Math.cos(psi), sp = Math.sin(psi), ct = Math.cos(tau), st = Math.sin(tau), ay = arm[0] * ct - arm[1] * st, az = arm[0] * st + arm[1] * ct;
  let y = 9, z = 0, at = -1;
  for (let i = one < 0 ? 0 : one; i < (one < 0 ? points.length : one + 1); i++) {
    const [ty, tz, by, bz, w] = points[i], v = w * (ty * ct - tz * st) + (1 - w) * (ay + by * cp - bz * sp);
    if (v < y) { y = v; at = i; z = w * (ty * st + tz * ct) + (1 - w) * (az + by * sp + bz * cp); }
  }
  return at < 0 ? [0, 0, -1] : [y, z, at];
}
/** a foot in a gait, a share u of the time it stands (down) or swings through: how far ahead it is of where it stands at rest (z), how high its
 *  sole is, how far the toes (tau) and the foot (psi) are turned, how much it bears (load) and how far the leg leans */
function stepOf(r, g, front, down, u) {
  const { s, J } = r, A = g.goes * g.duty / 2, high = J[(front ? 'shoulder' : 'hip') + '_L'].y, sole = !/hoof|paw|pillar/.test(s.foot); let z, tau, fl = 0, load, lift = 0;
  if (down) { z = A * (1 - 2 * u); load = Math.sin(Math.PI * u); tau = 42 * ease(.70, 1, u) - (s.foot === 'hoof' ? 3 : 0) * load; }
  else {
    const v = Math.max(-2 * A * (1 - g.duty) / g.duty, -2.2 * A), u2 = u * u, u3 = u2 * u;
    z = (2 * u3 - 3 * u2 + 1) * -A + (u3 - 2 * u2 + u) * v + (3 * u2 - 2 * u3) * A + (u3 - u2) * v;
    fl = Math.sin(Math.PI * Math.pow(u, .8)); lift = g.lift * J.hip_L.y * Math.pow(fl, 1.3); load = -.6 * Math.sin(Math.PI * u);
    tau = 42 * (1 - ease(0, .75, u)) + g.fold * .7 * fl;
  }
  const lean = -Math.atan2(z, high);
  // (a foot that stands on its heel keeps it down until it pushes off)
  return { z, lift, load, lean, tau: tau * DEG, psi: (sole && lean < 0 ? (front ? .25 : 0) : 1) * lean * (front ? 1 : 1.25) + g.fold * (front ? 1 : .55) * fl * DEG };
}
const ROLLS = 32;
/** how far the tip of the toes moves over the ground as a foot rolls from its heel or its pad over the front of its toes: whatever touches the ground stays put */
function rollOf(r, g, foot) {
  const key = g.kind + g.goes + foot, had = (r.rolls ??= {})[key]; if (had) return had;
  const sole = r.soles[foot], front = foot[0] === 'f', way = [0]; let on = null, z = 0;
  for (let i = 0; i <= ROLLS; i++) {
    const { psi, tau } = stepOf(r, g, front, true, i / ROLLS);
    if (on) { z = on.z - standsOn(sole, psi, tau, on.at)[1]; way[i] = z; }
    const [, ahead, at] = standsOn(sole, psi, tau); on = { at, z: z + ahead };
  }
  const middle = way[ROLLS / 2]; return (r.rolls[key] = way.map((v) => v - middle));
}

const GAPE = { dog: 33, cat: 36, bear: 32, baboon: 36, ape: 27, monkey: 27, hippo: 50, pig: 22, rodent: 22, camel: 18, elephant: 20 }; // how far a mouth opens, in degrees
/* Puts the whole animal in place for a moment t.
   c: action, and the hand controls (headTurn, headNod, neckRaise, mouth, ears, sleepy, tailLift, tailSwing, bend, crouch,
      trunk: how far an elephant's is thrown up);
      loop: a time in seconds after which everything comes round again: whatever sways, chews or blinks does so a whole number
      of times in it (without one each keeps its own time and never quite repeats);
      turn: { angle, goes, x, z }: a gait that turns by angle in each cycle (radians, to the left) about the place x, z while it goes so far
      forward, its feet staying where they are on the ground. */
export function pose(r, t, c) {
  const g = gaitOf(r, c.action), sink = g && sinkOf(r, g, c), feet = place(r, t, c);
  if (g) { const e = ((t / g.lasts) % 1 + 1) % 1 * SINKS, i = Math.floor(e) % SINKS; r.bones.Hips.position.y -= mix(sink[i], sink[(i + 1) % SINKS], e - Math.floor(e)); }
  finish(r, t, c, feet);
}
const SINKS = 36;
/** how far the body sinks through a gait so that every leg that bears it reaches the ground, with no jolt */
function sinkOf(r, g, c) {
  const { action, turn } = c, key = action + (turn ? [turn.angle, turn.goes] : ''), had = (r.sinks ??= {})[key]; if (had) return had;
  const need = Array.from({ length: SINKS }, (_, i) => Math.max(0, ...place(r, i / SINKS * g.lasts, { action, turn, loop: g.lasts }).filter((f) => f.down).map((f) => shortOf(r, f))));
  const round = (a, how) => a.map((_, i) => how([-2, -1, 0, 1, 2].map((e) => a[(i + e + SINKS) % SINKS]))); // (the most of what is near, then the mean of that: never less than is needed)
  return (r.sinks[key] = round(round(need, (n) => Math.max(...n)), (n) => (n[0] + 2 * n[1] + 2 * n[2] + 2 * n[3] + n[4]) / 8));
}
/** by how much a leg is too short to reach where its foot is wanted, if the body cannot but sink */
function shortOf(r, { limb, k, p, psi, tau, yaw }) {
  const L = LIMB[limb], [a, b, c] = L.joints.map((n) => r.J[n + k]), up = absOf(r, limb === 'f' ? L.up + k : L.up), long = (a.distanceTo(b) + b.distanceTo(c)) * .999;
  const d = tipFrom(r, limb, k, p, psi, tau, yaw, -1).sub(r.bones[L.bones[0] + k].position.clone().applyQuaternion(up.q).add(up.p));
  return -d.y - Math.sqrt(long * long - Math.min(d.x * d.x + d.z * d.z, long * long * .8));
}
// the body, neck, head and tail; answers where the feet are wanted
function place(r, t, c) {
  const { s, J, bones: B } = r, r_ = r, h = s.h, act = c.action || 'Stand', arm = LEGS[s.foot].arm, beat = beatOf(t, c.loop);
  for (const nm in r.rest) { B[nm].quaternion.identity(); B[nm].position.copy(r.rest[nm]); }
  const rot = turner(B);
  const body = B.Hips.position, sides = ['_L', '_R'], fan = s.ear && s.ear.kind === 'flap';
  const feet = [['f', '_L'], ['f', '_R'], ['b', '_L'], ['b', '_R']].map(([limb, k]) => ({ limb, k, p: J[(limb === 'f' ? 'finger' : 'toe') + k].clone(), psi: 0, tau: 0, yaw: 0 }));
  const spine = (x, y = 0, z = 0) => ['Spine1', 'Spine2', 'Chest'].forEach((n) => rot(n, x / 3, y / 3, z / 3));
  const neck = (x, y = 0) => { rot('Neck1', x * .4, y * .25); rot('Neck2', x * .3, y * .25); rot('Neck3', x * .3, y * .25); };
  const tail = (x, y) => { for (let i = 1; i <= 6; i++) rot('Tail' + i, x(i), y(i)); };
  // the trunk so tilted that hip and shoulder joints come to these heights; keeps the shoulders at depth z
  const seat = (hipY, shY, z, round = 0) => {
    let th = 0;
    for (let n = 0; n < 4; n++) { // whichever end would sink into the floor is raised, and it settles down again
      for (const b of ['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Neck3']) B[b].quaternion.identity();
      const v = J.shoulder_L.clone().sub(J.hip_L); v.x = 0;
      th = Math.asin(clamp((shY - hipY) / v.length(), -1, .97)) - Math.atan2(v.y, v.z);
      const q = qx(-th), sh = V(0, hipY, 0).add(v.applyQuaternion(q));
      body.copy(V(0, hipY, z - sh.z)).sub(J.hip_L.clone().sub(J.hips).setX(0).applyQuaternion(q));
      rot('Hips', -th / DEG - round); spine(round * 1.6); neck(-round * .3);
      const low = (which) => J.rests.reduce((m, [b, p, r]) => { if (!which.test(b)) return m; const o = absOf(r_, b); return Math.min(m, p.clone().applyQuaternion(o.q).add(o.p).y - r); }, 9), a = low(/Hips|Spine1/), b = low(/Spine2|Chest/);
      if (a > -.004 * h && b > -.004 * h) break; hipY -= Math.min(0, a); shY -= Math.min(0, b);
    }
    return th / DEG;
  };
  // short arms that reach for the floor, when the chest is low
  const onHands = () => { for (const f of feet) if (f.limb === 'f') { const a = absOf(r, 'Shoulder' + f.k), o = B['UpperArm' + f.k].position.clone().applyQuaternion(a.q).add(a.p), len = J['elbow' + f.k].distanceTo(J['shoulder' + f.k]) + J['wrist' + f.k].distanceTo(J['elbow' + f.k]); f.use = true; f.psi = 40 * DEG; f.tau = -50 * DEG; const w = V(o.x * .95, Math.max(.05 * h, o.y - len * .93), o.z + len * .30); f.p = tipFrom(r, 'f', f.k, w, f.psi, f.tau); f.p.y = Math.max(f.p.y, .012 * h); } };
  const g = gaitOf(r, act), turn = c.turn;
  let idle = 1;
  if (g) {
    idle = 0;
    const kind = g.kind, ph = ((t / g.lasts) % 1 + 1) % 1;
    feet.forEach((f, i) => {
      const front = i < 2, q = (ph - g.off[i] + 1) % 1, down = q < g.duty, u = down ? q / g.duty : (q - g.duty) / (1 - g.duty), { z, lift, load, lean, psi, tau } = stepOf(r, g, front, down, u);
      f.psi = psi; f.tau = tau; f.p.y += lift; f.down = down;
      const sole = r.soles?.[f.limb + f.k];
      if (sole?.points.length) { // the sole at its height, rolled over what it stands on (and in the air, back to how it lands)
        const way = rollOf(r, g, f.limb + f.k), e = down ? u * ROLLS : 0, n = Math.min(Math.floor(e), ROLLS - 1);
        f.p.y -= standsOn(sole, psi, tau)[0]; f.p.z += down ? mix(way[n], way[n + 1], e - n) : mix(way[ROLLS], way[0], ease(0, 1, u));
      }
      if (turn) { // the ground turns back under it as the body goes round
        const x = z / g.goes, a = turn.angle * x, go = -turn.goes * x, still = Math.abs(a) < 1e-6, u = f.p.x - turn.x - (still ? 0 : go / a * (Math.cos(a) - 1)), v = f.p.z - turn.z - (still ? go : go / a * Math.sin(a));
        f.p.x = turn.x + u * Math.cos(a) + v * Math.sin(a); f.p.z = turn.z - u * Math.sin(a) + v * Math.cos(a); f.yaw = a;
      } else f.p.z += z;
      if (front) { rot('Shoulder' + f.k, lean / DEG * .32); B['Shoulder' + f.k].position.y += load * (s.blade || .012) * h; }
    });
    const w1 = (p) => Math.cos(TAU * (ph - p)), w2 = (p) => Math.cos(2 * TAU * (ph - p)), one = g.flex !== undefined;
    // (an animal whose belly nearly brushes the ground arches and bounces only as far as it has room for)
    const arch = (g.flex || 0) * (s.supple || 1), calm = one && r.room ? clamp(1.5 * r.room / (h * (g.bob + g.drop) + Math.sin((arch / 2 + (g.pitch || 0)) * DEG) * (J.shoulder_L.z - J.hip_L.z) / 2), .3, 1) : 1;
    body.y += h * (-g.drop * calm + g.bob * calm * (kind === 'hop' ? -w1(.17) : one ? w1(.9) : w2(.1)));
    const bend = arch * calm * w1(.92), tip = (g.pitch || 0) * calm, yh = -g.yaw * w1(0), yc = -g.yaw * w1(g.off[0]);
    rot('Hips', -bend / 2 - tip * w1(.05) + (g.lean || 0), yh, g.roll * w1(.2));
    spine(bend, yc - yh + (turn ? Math.sign(turn.angle) * 10 : 0), -g.roll * 1.6 * w1(.2));
    neck(-bend * .35 + tip * .6 * w1(.05) - (g.lean || 0) * .6 + g.nod * (one ? w1(.4) : w2(.0)), -yc); rot('Head', -g.nod * .6 * (one ? w1(.4) : w2(0)) - (g.lean || 0) * .4);
    const lift = one ? 10 : 4;
    tail((i) => (i < 3 ? lift : 0) + (one ? 5 * w1(.3 + i * .07) : 1.5 * w2(i * .06)) + (kind === 'hop' ? (i === 1 ? -4 + 9 * w1(.62) : i < 3 ? -16 : -8) : 0), (i) => (one ? 1 : 3.2) * w1(.25 + i * .09));
    if (arm) sides.forEach((k) => { rot('UpperArm' + k, 14 + 8 * w1(.2)); rot('Forearm' + k, -24 - 8 * w1(.3)); rot('Hand' + k, 20); });
    for (let i = 1; i <= 5; i++) rot('Trunk' + i, 2.5 * w2(i * .07), 2 * w1(i * .1));
  } else if (act === 'Graze' && s.trunk && s.trunk[0] > .4) { // an elephant stays on its feet: the trunk plucks from the ground and carries it to the mouth
    const u = (t * whole(.17 * Math.sqrt(3 / h), c.loop)) % 1, up = ease(.36, .56, u) * (1 - ease(.80, .99, u)), low = 1 - up, pluck = low * Math.sin(TAU * 3 * clamp(u / .36, 0, 1)) * (u < .36 ? 1 : 0), eat = ease(.55, .62, u) * (1 - ease(.92, 1, u)) + (u < .12 ? 1 - ease(.04, .12, u) : 0), side = 14 * beat(.043) * low;
    neck(5 + 3 * low); rot('Head', 5 * low - 5 * up); rot('Jaw', 13 * ease(.46, .56, u) * (1 - ease(.60, .70, u)) + 4 * eat * (.5 + .5 * beat(.9)));
    [[2, -7], [-4, 36], [-5, 68], [-10, 82], [-38, 56]].forEach(([a, b], i) => rot('Trunk' + (i + 1), mix(a, b, up) + (i > 2 ? 16 * pluck : 0), side * .35));
    idle = .55;
  } else if (act === 'Graze') {
    const face = clamp(s.head[1] + 28, 45, 82);
    let low = headTo(r, .02 * h, face, false);
    if (low > 0) { low = Math.min(low * 1.05, (arm ? .66 : .47) * h); const lean = low / J.shoulder_L.distanceTo(J.hip_L) / DEG * .92; rot('Hips', lean); rot('Tail1', arm ? -lean * .92 : -lean * .4); const hoofed = s.foot === 'hoof'; feet[0].p.z += low * (hoofed ? .5 : .62); feet[1].p.z += low * (hoofed ? -.15 : .45); feet[0].p.x *= 1.25; feet[1].p.x *= 1.25; }
    const chew = Math.max(0, beat(.35)) * beat(1.8);
    headTo(r, .02 * h + .012 * h * (1 + chew), face); rot('Head', 1.5 * chew); rot('Jaw', 3 + 3 * chew); neck(0, 7 * beat(.11)); if (arm) onHands();
    idle = .4;
  } else if (act === 'Sit' && s.foot !== 'pillar') {
    const z = J.shoulder_L.z - .06 * h, th = seat(s.rump[0] * h * .40, J.shoulder_L.y * (arm ? .92 : .97), z, arm ? 0 : 7);
    neck(th * .55); rot('Head', th * .42);
    const hz = absOf(r, 'Hips'), hip = B.Thigh_L.position.clone().applyQuaternion(hz.q).add(hz.p);
    for (const f of feet) if (f.limb === 'b') {
      const flat = 6 * DEG - pitchOf(J['ball' + f.k].clone().sub(J['hock' + f.k])), w = V(J['hock' + f.k].x * 1.45, .045 * h, hip.z + .02 * h);
      f.psi = flat; f.p = tipFrom(r, 'b', f.k, w, flat, 0); f.p.y = Math.max(f.p.y, 0);
    }
    tail((i) => -(i === 1 ? th * .35 : 0) + (i < 3 ? -4 : 5), (i) => 7 * beat(.25, i * .06));
  } else if (act === 'Lie down' || act === 'Sit') {
    const under = (1 - s.chest[0]) * h, seatY = J.hip_L.y - (s.croup - s.rump[0]) * h * .97, bed = J.shoulder_L.y - under * .985;
    const th = arm ? seat(s.rump[0] * h * .60, bed + .10 * h, J.shoulder_L.z, 0) : seat(seatY, bed, J.shoulder_L.z, 3);
    neck(-8 + th * .5); rot('Head', 6 + th * .5);
    const hz = absOf(r, 'Hips');
    for (const f of feet) {
      const front = f.limb === 'f', up = front ? absOf(r, 'Shoulder' + f.k) : hz, o = B[(front ? 'UpperArm' : 'Thigh') + f.k].position.clone().applyQuaternion(up.q).add(up.p);
      const m = front ? J['knuckle' + f.k].clone().sub(J['wrist' + f.k]) : J['ball' + f.k].clone().sub(J['hock' + f.k]);
      if (arm && front) { onHands(); continue; }
      const tuck = front && s.foot === 'hoof', fore = J['elbow' + f.k].distanceTo(J['wrist' + f.k]);
      let ahead = fore * .72; // the forearm slides ahead until the elbow lies on the floor and not in it
      if (front && !tuck) { const la = J['elbow' + f.k].distanceTo(J['shoulder' + f.k]), dy = o.y - .05 * h, far = Math.sqrt(Math.max(0, ((la + fore) * .985) ** 2 - dy * dy)), from = Math.min(ahead, far); for (let n = 0; n <= 10; n++) { ahead = mix(from, far, n / 10); const D = Math.hypot(dy, ahead); if (o.y - la * Math.sin(Math.atan2(dy, ahead) + Math.acos(clamp((la * la + D * D - fore * fore) / (2 * la * D), -1, 1))) > .075 * h) break; } }
      const w = front ? V(o.x * 1.05, tuck ? .06 * h : .05 * h, o.z + (tuck ? .10 * h : ahead)) : V(o.x * 1.6 + .02 * h, .05 * h, o.z + .03 * h);
      f.psi = (tuck ? 176 * DEG : 5 * DEG) - pitchOf(m); f.tau = tuck ? 158 * DEG : 0; f.p = tipFrom(r, f.limb, f.k, w, f.psi, f.tau); if (!tuck) f.p.y = Math.max(f.p.y, .004 * h);
    }
    tail((i) => arm ? (i === 1 ? th * .9 : 0) : -(i === 1 ? th * .5 : 0) + (i < 4 ? 6 : 0), (i) => (arm ? 2 : i < 4 ? 9 : 14) + 4 * beat(.2, i * .05));
  } else if (act === 'Rear up') {
    const up = s.rear || { hoof: 44, paw: 50, flat: 66, pillar: 34, small: 52, hop: 18, knuckle: 52, hand: 55 }[s.foot], sway = 2 * beat(.3), v = J.shoulder_L.distanceTo(J.hip_L);
    rot('Hips', -up * .72 + sway); spine(-up * .28); body.y -= .05 * h; body.z -= v * .30 * Math.cos(up * DEG);
    for (const f of feet) if (f.limb === 'b') f.p.x *= 1.15;
    neck(up * .5); rot('Head', up * .42);
    if (!arm) for (const f of feet) if (f.limb === 'f') {
      const a = absOf(r, 'Shoulder' + f.k), o = B['UpperArm' + f.k].position.clone().applyQuaternion(a.q).add(a.p), e = J.elbow_L.y, hoof = s.foot === 'hoof' ? 1 : .55, d = beat(.5, f.k === '_L' ? 0 : .3) * .02 * h;
      f.psi = (hoof === 1 ? 70 : 25) * DEG; f.tau = f.psi + 15 * DEG; f.p = tipFrom(r, 'f', f.k, V(o.x, o.y - e * .30 + d, o.z + e * .42), f.psi, f.tau);
    }
    tail((i) => i === 1 ? up * .4 : 0, (i) => 3 * beat(.4, i * .08));
  }
  if (idle) { // small signs of life
    const a = idle * (act === 'Stand' ? 1 : .6);
    if (act === 'Stand') { body.y += .003 * h * beat(.28); body.x += .006 * h * beat(.07); }
    neck(1.2 * a * beat(.28, .1), 9 * a * beat(.061) * beat(.023, .2)); rot('Head', a * 1.5 * beat(.13), 10 * a * beat(.061, .03) * beat(.023, .2));
    if (act === 'Stand' || act === 'Graze') tail((i) => 0, (i) => 5 * a * beat(.33, -i * .07) * (1 + .4 * beat(.09)));
    for (let i = 1; i <= 5; i++) rot('Trunk' + i, 3 * a * beat(.17, -i * .08), 4 * a * beat(.11, -i * .1));
    if (!fan) sides.forEach((k, i) => rot('Ear' + k, 0, 0, 6 * a * Math.pow(Math.max(0, beat(.21, i * .37)), 12)));
  }
  if (fan) sides.forEach((k, i) => rot('Ear' + k, 0, (i ? 1 : -1) * (5 + 9 * Math.max(0, beat(.055)) * beat(.42 / Math.sqrt(h), i * .04))));
  // hand controls, on top of whatever it is doing
  const { headTurn = 0, headNod = 0, neckRaise = 0, mouth = 0, ears = 0, tailLift = 0, tailSwing = 0, bend = 0, crouch = 0 } = c;
  neck(-neckRaise, headTurn * .7); rot('Head', headNod + neckRaise * .6, headTurn * .3); rot('Jaw', mouth * (GAPE[s.skull] || 15));
  sides.forEach((k, i) => fan ? rot('Ear' + k, 0, (i ? -1 : 1) * ears * (ears < 0 ? 48 : 22)) : rot('Ear' + k, -ears * 45, 0, (i ? 1 : -1) * Math.max(0, ears) * 18));
  tail((i) => tailLift * (i < 4 ? .27 : .06), (i) => tailSwing / 6); spine(0, bend); neck(0, -bend * .3);
  body.y -= crouch * .45 * J.elbow_L.y * (arm ? .4 : 1);
  if (c.trunk) [-26, -30, -34, -30, -16].forEach((x, i) => rot('Trunk' + (i + 1), x * c.trunk));
  return feet;
}
// nothing goes through the floor, and the legs reach their feet
function finish(r, t, c, feet) {
  const { s, J, bones: B } = r, h = s.h, arm = LEGS[s.foot].arm;
  // nor do the nose and the tusks, however far the head is bent
  for (const p of J.dips) { const hd = absOf(r, 'Head'), v = p.clone().applyQuaternion(hd.q), L = v.length(), y = .02 * h; if (hd.p.y + v.y < y) B.Head.rotation.x -= Math.asin(clamp((y - hd.p.y) / L, -1, 1)) - Math.asin(clamp(v.y / L, -1, 1)); }
  // tail and trunk never go through the floor: each bone in turn is raised until it clears it
  const clear = (name, key, n, sg, fat, parent) => {
    let up = absOf(r, name + 1), own = 0; const base = pitchOf(V(0, 0, 1).applyQuaternion(absOf(r, parent).q));
    for (let i = 1; i <= n; i++) {
      const o = B[name + i], v = J[key + (i + 1)].clone().sub(J[key + i]), f = fat(i / n) * h * .92 + .004 * h; own += o.rotation.x;
      const at = (a) => up.p.y + v.y * Math.cos(a) - v.z * Math.sin(a), a0 = base + own;
      if (at(a0) < f) { let lo = 0, hi = 1.9; for (let e = 0; e < 12; e++) { const m = (lo + hi) / 2; if (at(a0 + m * sg) < f) lo = m; else hi = m; } o.rotation.x += hi * sg; own += hi * sg; if (i < n) B[name + (i + 1)].rotation.x -= hi * sg * .72; }
      if (i < n) up = absOf(r, name + (i + 1));
    }
  };
  if (s.tail[0] > .03) clear('Tail', 'tail', 6, 1, curve(s.tailFur || [.02, .01]), 'Hips');
  if (s.trunk) clear('Trunk', 'trunk', 5, -1, () => .03, 'Head');
  for (const f of feet) if (f.use || !(arm && f.limb === 'f')) solveLeg(r, f.limb, f.k, f);
  // an elephant's ears ride over its neck and shoulders, whatever those do
  for (const [nm, bed, on, at0] of r.beds || []) {
    const hd = absOf(r, 'Head'), o = B[nm].position.clone().applyQuaternion(hd.q).add(hd.p), inv = hd.q.clone().invert(), { N, y0, y1, far, turn, hold, pts, sg, gap } = bed, now = -sg * B[nm].rotation.y;
    const M = on.map((b, i) => { const a = absOf(r, b), q = inv.clone().multiply(a.q); return new THREE.Matrix4().compose(a.p.sub(o).applyQuaternion(inv).sub(at0[i].clone().applyQuaternion(q)), q, V(1, 1, 1)).elements; });
    let need = -9;
    for (let i = 0; i < pts.length; i += 11) {
      const X0 = pts[i], Y0 = pts[i + 1], Z0 = pts[i + 2]; let x = 0, y = 0, z = 0;
      for (let e = i + 3; e < i + 11; e += 2) { const w = pts[e + 1]; if (!w) continue; const m = M[pts[e]]; x += w * (m[0] * X0 + m[4] * Y0 + m[8] * Z0 + m[12]); y += w * (m[1] * X0 + m[5] * Y0 + m[9] * Z0 + m[13]); z += w * (m[2] * X0 + m[6] * Y0 + m[10] * Z0 + m[14]); }
      const d = Math.hypot(x, z), a = (y - y0) / (y1 - y0) * (N - 1), b = d / far * (N - 1); if (a <= 0 || a >= N - 1 || b >= N - 1 || b < .16 * N) continue;
      const i0 = Math.floor(a), j0 = Math.floor(b), u = a - i0, v = b - j0, c = i0 * N + j0, look = (T) => mix(mix(T[c], T[c + 1], v), mix(T[c + N], T[c + N + 1], v), u), at = Math.atan2(sg * x, -z);
      const h0 = look(hold) * ease(.16, .34, d / far) * (1 - ease(1.75, 2.1, at)); if (h0 > 0) need = Math.max(need, at + gap / d - look(turn) - 1.6 * (1 - h0)); // not what lies close to the hinge, inside the head, or in front of the ear
    }
    B[nm].rotation.y = -sg * Math.min(Math.max(now, 1.25), (now + need + Math.sqrt((now - need) ** 2 + .006)) / 2);
  }
  // eyelids: a blink now and then, or as sleepy as the control says
  const wink = (t * whole(BLINKS, c.loop)) % 1; lidsAt(r, Math.max(c.sleepy || 0, wink < .03 ? Math.sin(wink / .03 * Math.PI) : 0));
}
export const BLINKS = .23; // how often it blinks, a second; each lasts 3% of the time between two
const LID = [[-58, 6], [54, 8]]; // how far the upper and the lower lid are turned when open and when shut, in degrees
/** the eyelids, shut by so much: what each lid's bone turns by (a lid is modelled open, about its own eye) */
export function lidsAt(r, shut) { for (const [o, q, sgn] of r.lids || []) { const [a, b] = LID[sgn > 0 ? 0 : 1]; o.quaternion.copy(q).multiply(qx((mix(a, b, shut) - a) * DEG)).multiply(q.clone().invert()); } }
export const lidOpen = (sgn) => qx(LID[sgn > 0 ? 0 : 1][0] * DEG);
const wave = (t, p = 0) => Math.sin((t + p) * TAU);
// a rate a second, or the nearest that comes round a whole number of times in a loop
const whole = (f, loop) => (loop ? (Math.round(f * loop) || (f * loop > .3 ? 1 : 0)) / loop : f);
const beatOf = (t, loop) => (f, p = 0) => wave(t * whole(f, loop), p);
const turner = (B) => (nm, x = 0, y = 0, z = 0) => { const o = B[nm]; if (o) { o.rotation.x += x * DEG; o.rotation.y += y * DEG; o.rotation.z += z * DEG; } };

/* From one pose to another (each { t, c }): front, back: how far the forequarters and the hindquarters have come, 0 to 1. A hoofed animal
   kneels before its haunches go down, so the two ends go each in their own time, and the trunk is laid between them. */
export function between(r, from, to, front, back) {
  const { J, bones: B } = r, mid = (front + back) / 2, names = Object.keys(r.rest);
  const ends = () => { const a = absOf(r, 'Hips'), b = absOf(r, 'Chest'); return [J.hip_L.clone().sub(J.hips).setX(0).applyQuaternion(a.q).add(a.p), J.shoulder_L.clone().sub(J.chest).setX(0).applyQuaternion(b.q).add(b.p)]; };
  const take = ({ t, c }) => { const feet = place(r, t, c); return { feet: feet.map((f) => ({ ...f, w: tipFrom(r, f.limb, f.k, f.p, f.psi, f.tau, 0, -1) })), at: names.map((n) => [B[n].quaternion.clone(), B[n].position.clone()]), ends: ends() }; };
  const a = take(from), b = take(to), share = (n) => (/^(Neck|Head|Jaw|Trunk|Ear|Shoulder)/.test(n) ? front : /^Tail/.test(n) ? back : mid);
  names.forEach((n, i) => { const k = share(n); B[n].quaternion.slerpQuaternions(a.at[i][0], b.at[i][0], k); B[n].position.lerpVectors(a.at[i][1], b.at[i][1], k); });
  const [hip, shoulder] = ends(), want = [a.ends[0].lerp(b.ends[0], back), a.ends[1].lerp(b.ends[1], front)];
  B.Hips.quaternion.premultiply(qx(pitchOf(want[1].clone().sub(want[0])) - pitchOf(shoulder.sub(hip)))); B.Hips.position.add(want[0].sub(ends()[0]));
  const feet = a.feet.map((f, i) => {
    const g = b.feet[i], k = f.limb === 'f' ? front : back, psi = mix(f.psi, g.psi, k), tau = mix(f.tau, g.tau, k), p = tipFrom(r, f.limb, f.k, f.w.clone().lerp(g.w, k), psi, tau);
    p.y = Math.max(p.y, mix(f.p.y, g.p.y, k)); return { ...f, p, psi, tau, use: f.use || g.use };
  });
  finish(r, mix(from.t, to.t, mid), { ...to.c, sleepy: mix(from.c.sleepy || 0, to.c.sleepy || 0, mid) }, feet);
}
