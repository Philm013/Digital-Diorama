/*
 * FISH RIG — procedural, skinned fishes for three.js, built on the sweep engine in kit.mjs
 * Every fish is laid out from a measured table: body sections at stations along its total length (from photographs,
 * field-guide drawings and published morphometrics), fins as fans of rays rooted on the body, each with its outline, ray
 * count and spines, the eye, mouth and gill cover where they sit on the real fish. The body is one loft from the snout
 * to the caudal peduncle with its scales and markings painted into one texture; fins are translucent painted membranes
 * (their rays and margins drawn in); eyes are set into the head. All of it is skinned to a spine chain, so the clips can
 * send a swimming wave down the body.
 *
 * QUICK START
 *   import { createAsset, createClips } from './fish-rig.mjs';
 *   const fish = createAsset({ species: 'clownfish', mergeForProduction: true });
 *   scene.add(fish);
 *   const mixer = new THREE.AnimationMixer(fish);
 *   mixer.clipAction(createClips(fish).find(c => c.name === 'swim')).play();
 *
 * PLANS    fish      a laterally compressed or fusiform body with median fins (dorsal, anal, caudal) and paired fins
 *                    (pectoral, pelvic): reef fishes, sharks, schooling and freshwater fishes.
 *          ray       a flat disc whose pectoral fins are wings, cephalic fins either side of a wide mouth, a short tail.
 *          seahorse  upright: a head bent forward on a ringed trunk, a curled prehensile tail, a dorsal fin that drives it.
 * SPECIES  clownfish, yellow-tang, lionfish, angelfish, neon-tetra, chromis, sardine, tuna, koi, brown-trout, arctic-char,
 *          great-white-shark, manta-ray, seahorse.
 * SPECS    ~5,000-14,000 triangles at standard detail; a solid material carrying the painted skin (gloss in its alpha) and
 *          a translucent one for the fins (their opacity in its alpha); merged = 1-2 draw calls. +Z forward, +Y up, the
 *          lowest point at y = 0; exact bounds in asset.userData.dimensions.
 * RIG      fish: Root > Head > Jaw, EyeL/R; Root > Spine1 > Spine2 > Spine3 > Spine4 > Tail; Root > PecL/R, PelvL/R.
 *          ray: Root > Head > CephL/R; Root > WingL1 > WingL2 > WingL3 (and R); Root > Tail1 > Tail2.
 *          seahorse: Root > Neck > Head > Jaw, EyeL/R, PecL/R; Root > Dorsal; Root > Tail1..Tail9.
 * CLIPS    idle (hovering on sculling fins and breathing; sharks and mantas keep swimming slowly), swim (a wave down the
 *          body at the species' own wavelength and amplitude, the manta's wingbeat, the seahorse's fluttering dorsal fin;
 *          userData { gait, stride, speed, hipH } so playback can match the speed through the water), alert (fins raised
 *          and spread, the body braced), peck (a feeding snap: the lunge, gape and suction, or the seahorse's head flick).
 *          createClips(asset), setPose(asset, name, phase).
 * SCHOOLS  schoolBody(species, size) gives a static fish (geometry + material) for instancing, and swimWave(material,
 *          length) bends every instance with a travelling wave in the vertex shader.
 * LICENSE  CC0 1.0 Universal — this module and all generated geometry.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  TAU, DEG, clamp, lerp, sstep, V3, prof, fbm, worley, hexStr, Part, makePath, knotUs, loft, emit, ellipsoid, tube, sheet,
  Rig, mixW, bakeClip, applySample, COAT_RES, finish, measure, COLORWAY_KEYS, DETAIL, SIDES, bindModule, addRot
} from './kit.mjs';

/* ════════════════════════════════════════════════════════════════════════════
 *  FISH RIG — +Z forward, +Y up, the fish's left = +X. Tables are fractions of the total length V (snout tip to the end
 *  of the tail fin; the manta's disc width; the seahorse's height); body stations run from the snout tip (s = 0) back.
 * ════════════════════════════════════════════════════════════════════════════ */

const BASE = {
  body: '#e07a2e', back: '#8a4a1e', belly: '#f4d6b0', pattern: '#161412', marking: '#f7f4ec', accent: '#3a9ae0', accent2: '#d83a2a',
  fin: '#e07a2e', finEdge: '#161412', ray: '#c0601e', eye: '#e8a040', pupil: '#050505', eyeRim: '#2a2522', mouth: '#4a2020', gill: '#b8582a', lip: '#d08a5a',
};
const ZONE_ROLES = {
  body: 'body', back: 'body', belly: 'body', pattern: 'body', marking: 'body', accent: 'body', accent2: 'body', fin: 'body', finEdge: 'body', ray: 'body',
  eye: 'eye', pupil: 'pupil', eyeRim: 'soft', mouth: 'soft', gill: 'soft', lip: 'soft',
};
// colour zones and parameter checks, bound to this rig's own zones and params
const { zonesFor, colorwaysFor, normalize, withZones } = bindModule({ BASE, ZONE_ROLES, params: () => params });
const ZONE_LABELS = {
  body: 'Body', back: 'Back', belly: 'Belly', pattern: 'Dark markings', marking: 'Light markings', accent: 'Accent', accent2: 'Second accent',
  fin: 'Fins', finEdge: 'Fin margins', ray: 'Fin rays', eye: 'Iris', pupil: 'Pupil', eyeRim: 'Eye ring', mouth: 'Mouth', gill: 'Gill cover', lip: 'Lips',
};
const pal = (o) => ({ ...BASE, ...o });
/** distance from s to the nearest of a row of marks (spots, bars) every `step` from `from` */
const rowDist = (s, from, step, n) => { const k = clamp(Math.round((s - from) / step), 0, n - 1); return Math.abs(s - (from + k * step)); };

/* ════════════════════════════════════════════════════════════════════════════
 *  SPECIES — body [s, half-width, top, bottom, rise] (the section's half-width, its height above and below the centre
 *  line, and how far the centre line sits above the axis, all × V); nt / nb the section's superellipse exponents (2 =
 *  ellipse, under 2 = keeled, over 2 = flat); eye { s, h (height as a share of the half-depth), r }; mouth { s (corner),
 *  h (gape line) }; op (the gill cover's edge); median fins { from, to, h: [[t, height]], rake: degrees back from
 *  vertical, rays, spines, incise }; caudal { len: [[t, length]] bottom to top, spread }; paired fins { at: [s, h], to:
 *  [s, h], dir: rest direction [out, up, forward], len, fan: [up, down] degrees, rays }. Motion: swim { amp (tail-tip
 *  half-beat × V), lambda (body wavelength × V), env (amplitude along the body), period (s at the species' size), stride
 *  (× V per beat), fins: 'row' (pectoral rowing, labriform) | 'tuck' }, idle { scull, breathe }.
 * ════════════════════════════════════════════════════════════════════════════ */
const CARANGIFORM = (s) => (0.02 - 0.08 * s + 0.16 * s * s) / 0.1; // tail-weighted, a little head recoil (Videler)
const THUNNIFORM = (s) => 0.12 + 0.88 * s ** 3.2; // a stiff body: the wave lives in the peduncle and tail
const SUBCARANGIFORM = (s) => 0.12 + 0.88 * s ** 1.8;

const SPECIES = {
  clownfish: {
    label: 'Clownfish', plan: 'fish', length: 0.09,
    palette: pal({ body: '#f06a14', back: '#e05c10', belly: '#f68a3a', pattern: '#141210', marking: '#fbfaf5', fin: '#f2701c', finEdge: '#121110', ray: '#d85a10', eye: '#e88a2a', eyeRim: '#1a1512', lip: '#f08a4a', gill: '#d8601a', mouth: '#5a2a18' }),
    T: {
      body: [[0, 0.012, 0.016, 0.014, -0.006], [0.025, 0.035, 0.06, 0.045, -0.004], [0.06, 0.055, 0.1, 0.075, 0], [0.12, 0.07, 0.145, 0.115, 0.004], [0.2, 0.078, 0.175, 0.145, 0.006],
        [0.3, 0.08, 0.195, 0.158, 0.006], [0.4, 0.078, 0.198, 0.16, 0.005], [0.5, 0.07, 0.18, 0.145, 0.004], [0.6, 0.056, 0.14, 0.113, 0.002], [0.7, 0.04, 0.09, 0.074, 0], [0.77, 0.03, 0.064, 0.058, 0], [0.8, 0.026, 0.06, 0.054, 0]],
      nt: 2, nb: 2.1, snout: 1,
      eye: { s: 0.115, h: 0.42, r: 0.04 }, mouth: { s: 0.042, h: -0.1 }, op: 0.27, lips: true,
      dorsal: [{ from: 0.27, to: 0.5, h: [[0, 0.04], [0.15, 0.075], [0.6, 0.075], [1, 0.05]], rake: [[0, 25], [1, 38]], spines: 10, incise: 0.3 },
        { from: 0.5, to: 0.77, h: [[0, 0.06], [0.3, 0.115], [0.7, 0.105], [1, 0.035]], rake: [[0, 32], [1, 62]], rays: 15 }],
      anal: [{ from: 0.55, to: 0.76, h: [[0, 0.05], [0.4, 0.105], [0.8, 0.09], [1, 0.03]], rake: [[0, 35], [1, 62]], rays: 13, spines: 2 }],
      caudal: { len: [[0, 0.135], [0.25, 0.18], [0.5, 0.198], [0.75, 0.18], [1, 0.135]], spread: 42, rays: 17 },
      pectoral: { at: [0.29, 0], to: [0.305, -0.45], dir: [0.6, -0.05, -1], len: [[0, 0.12], [0.4, 0.15], [1, 0.09]], fan: [32, 34], rays: 16 },
      pelvic: { at: [0.32, -0.88], to: [0.37, -0.93], dir: [0.4, -0.75, -0.7], len: [[0, 0.12], [0.3, 0.125], [1, 0.06]], fan: [6, 34], rays: 6 },
      scales: { kind: 'granular', cell: 4.6, dark: 0.9, light: 0.05 },
      swim: { amp: 0.06, lambda: 0.95, env: CARANGIFORM, period: 0.42, stride: 0.42, fins: 'row' },
      idle: { scull: 'alternate', scullAmp: 32 },
      finAlpha: 0.92, gloss: 0.55,
    },
    paint: (o) => {
      const { part, s, h } = o;
      if (part === 'body') {
        // three white bars edged in thin black: behind the eye, mid-body bulging forward at mid-height, on the peduncle
        const bars = [[0.212 - 0.025 * h, 0.04], [0.505 - 0.075 * (1 - Math.abs(h)) ** 1.6, 0.033], [0.772 + 0.006 * h, 0.016]];
        for (const [c, w] of bars) { const d = Math.abs(s - c); if (d < w) return 'marking'; if (d < w + 0.0085) return 'pattern'; }
        return h < -0.55 + 0.12 * o.n(5) ? 'belly' : h > 0.7 ? 'back' : 'body';
      }
      if (part === 'pec') return o.ray > 0.8 ? 'ray' : 'fin';
      if (o.v > (part === 'caudal' ? 0.9 : 0.8)) return 'finEdge';
      if (part === 'dorsal' && Math.abs(o.s - 0.48) < 0.03 && o.v < 0.55) return 'marking';
      return o.ray > 0.8 ? 'ray' : 'fin';
    },
  },
  'yellow-tang': {
    label: 'Yellow tang', plan: 'fish', length: 0.15,
    palette: pal({ body: '#f2c80e', back: '#e8bc08', belly: '#f8dc40', pattern: '#2a2408', marking: '#fbfaf2', fin: '#f4ca12', finEdge: '#f6d63a', ray: '#e0b008', eye: '#1c1a14', eyeRim: '#f0c418', lip: '#e8c020', gill: '#e8b80c', mouth: '#4a3a10' }),
    T: {
      // a tall, very thin disc behind a protruding snout; the forehead rises steeply over it
      body: [[0, 0.01, 0.025, 0.025, -0.09], [0.04, 0.022, 0.0475, 0.0475, -0.0825], [0.08, 0.03, 0.0775, 0.0775, -0.0775], [0.12, 0.036, 0.13, 0.13, -0.05], [0.17, 0.042, 0.185, 0.185, -0.015],
        [0.22, 0.046, 0.22, 0.22, 0.005], [0.3, 0.05, 0.249, 0.249, 0.009], [0.4, 0.05, 0.259, 0.259, 0.009], [0.5, 0.046, 0.2325, 0.2325, 0.0125], [0.6, 0.036, 0.17, 0.17, 0.01],
        [0.7, 0.024, 0.085, 0.085, 0.005], [0.76, 0.017, 0.0435, 0.0435, 0.0015], [0.8, 0.015, 0.039, 0.039, 0]],
      nt: 1.65, nb: 1.75, snout: 0.8,
      eye: { s: 0.15, h: 0.58, r: 0.034 }, mouth: { s: 0.025, h: -0.05 }, op: 0.25, lips: true,
      dorsal: [{ from: 0.17, to: 0.77, h: [[0, 0.06], [0.1, 0.12], [0.4, 0.165], [0.75, 0.15], [1, 0.05]], rake: [[0, 18], [1, 58]], rays: 28, spines: 5, incise: 0.12 }],
      anal: [{ from: 0.38, to: 0.77, h: [[0, 0.06], [0.15, 0.13], [0.5, 0.16], [0.85, 0.12], [1, 0.04]], rake: [[0, 28], [1, 60]], rays: 22, spines: 3, incise: 0.1 }],
      caudal: { len: [[0, 0.155], [0.3, 0.122], [0.5, 0.115], [0.7, 0.122], [1, 0.155]], spread: 38, rays: 16 },
      pectoral: { at: [0.27, -0.05], to: [0.29, -0.34], dir: [0.55, 0.05, -1], len: [[0, 0.125], [0.3, 0.15], [1, 0.1]], fan: [28, 30], rays: 15 },
      pelvic: { at: [0.3, -0.9], to: [0.34, -0.94], dir: [0.3, -0.8, -0.6], len: [[0, 0.11], [0.4, 0.1], [1, 0.05]], fan: [6, 24], rays: 5 },
      scalpel: { s: 0.765, h: 0.02, len: 0.035 },
      scales: { kind: 'granular', cell: 3.4, dark: 0.94, light: 0.04 },
      swim: { amp: 0.05, lambda: 1.0, env: CARANGIFORM, period: 0.45, stride: 0.38, fins: 'row' },
      idle: { scull: 'alternate', scullAmp: 30 },
      finAlpha: 0.9, gloss: 0.6,
    },
    paint: (o) => {
      const { part, s, h } = o;
      if (part === 'body') {
        // the white sheath of the scalpel on the peduncle
        if (Math.hypot((s - 0.765) / 0.02, (h - 0.02) / 0.16) < 1) return 'marking';
        return h < -0.6 + 0.1 * o.n(4) ? 'belly' : h > 0.82 ? 'back' : 'body';
      }
      if (part === 'pec') return o.v > 0.85 ? 'finEdge' : 'fin';
      return o.ray > 0.82 ? 'ray' : 'fin';
    },
  },
  lionfish: {
    label: 'Red lionfish', plan: 'fish', length: 0.3,
    palette: pal({ body: '#f0e2cc', back: '#e8d6bc', belly: '#f6eee0', pattern: '#8a2a18', marking: '#f4e8d4', accent: '#b03a20', fin: '#e8d2b8', finEdge: '#6a2414', ray: '#a8341c', eye: '#c84a28', eyeRim: '#6a2010', lip: '#d8b8a0', gill: '#9a3a22', mouth: '#4a1a10' }),
    T: {
      body: [[0, 0.008, 0.012, 0.012, -0.006], [0.04, 0.04, 0.048, 0.042, 0], [0.1, 0.068, 0.092, 0.075, 0.008], [0.2, 0.08, 0.13, 0.108, 0.014], [0.32, 0.078, 0.148, 0.128, 0.014],
        [0.45, 0.07, 0.138, 0.118, 0.01], [0.58, 0.052, 0.108, 0.094, 0.005], [0.7, 0.035, 0.07, 0.06, 0], [0.8, 0.022, 0.045, 0.04, 0]],
      nt: 2, nb: 2, snout: 0.7,
      eye: { s: 0.1, h: 0.5, r: 0.034 }, mouth: { s: 0.065, h: -0.05 }, op: 0.3, lips: true, tentacles: { s: 0.095, len: 0.07 },
      dorsal: [{ from: 0.24, to: 0.6, h: [[0, 0.22], [0.15, 0.34], [0.5, 0.29], [0.85, 0.18], [1, 0.1]], rake: [[0, 12], [1, 34]], spines: 13, incise: 0.82, spineK: 2.4 },
        { from: 0.6, to: 0.79, h: [[0, 0.1], [0.4, 0.14], [1, 0.05]], rake: [[0, 40], [1, 62]], rays: 11 }],
      anal: [{ from: 0.6, to: 0.78, h: [[0, 0.08], [0.4, 0.13], [1, 0.04]], rake: [[0, 38], [1, 62]], rays: 8, spines: 3, incise: 0.2 }],
      caudal: { len: [[0, 0.12], [0.5, 0.17], [1, 0.12]], spread: 40, rays: 14 },
      // the great fans: long rays standing free of a membrane that reaches only part way along them
      pectoral: { at: [0.28, -0.02], to: [0.33, -0.62], dir: [0.95, 0.02, -1], len: [[0, 0.3], [0.3, 0.44], [0.7, 0.4], [1, 0.25]], fan: [62, 48], rays: 15, incise: 0.4 },
      pelvic: { at: [0.33, -0.9], to: [0.36, -0.92], dir: [0.35, -0.8, -0.55], len: [[0, 0.2], [0.3, 0.22], [1, 0.12]], fan: [8, 16], rays: 6 },
      scales: { kind: 'granular', cell: 3.2, dark: 0.93, light: 0.04 },
      swim: { amp: 0.045, lambda: 0.95, env: SUBCARANGIFORM, period: 0.75, stride: 0.32, fins: 'spread' },
      idle: { scull: 'sync', scullAmp: 10 },
      finAlpha: 0.32, gloss: 0.6,
    },
    paint: (o) => {
      const { part, s, h, v } = o;
      if (part === 'body') {
        if (h < -0.72 + 0.1 * o.n(4)) return 'belly';
        // maroon and cream bars of uneven width, narrower and slanted on the head
        const head = s < 0.32 ? 1 - s / 0.32 : 0, ph = s * (11 + 10 * head) + 0.45 * h * (0.4 + head) + 0.35 * o.n(3);
        return Math.cos(ph * TAU) > -0.05 ? 'pattern' : 'marking';
      }
      if (part === 'tentacle') return Math.cos(v * 4 * TAU) > 0 ? 'pattern' : 'marking';
      if (part === 'pec') {
        // banded rays; the membrane between them carries fainter bands
        const band = Math.cos((v * 5.5 + o.u * 0.8) * TAU) > -0.1;
        return o.ray > 0.6 ? (band ? 'accent' : 'marking') : band ? 'ray' : 'fin';
      }
      if (part === 'pelv') return o.ray > 0.6 ? 'marking' : (Math.cos(v * 6 * TAU) > 0.4 ? 'marking' : 'finEdge');
      if (part === 'dorsal' && o.spine) return o.ray > 0.55 ? (Math.cos(v * 5 * TAU) > 0 ? 'accent' : 'marking') : 'fin';
      // soft fins: clear membranes, rays spotted with rows of dark spots
      return o.ray > 0.65 && Math.cos(v * 7 * TAU + o.u * 3) > 0.35 ? 'pattern' : 'fin';
    },
  },
  angelfish: {
    label: 'Freshwater angelfish', plan: 'fish', length: 0.15,
    palette: pal({ body: '#d8dcd6', back: '#b8b49a', belly: '#eceee8', pattern: '#1e1c1a', marking: '#f4f4ee', fin: '#c8ccc6', finEdge: '#2a2a28', ray: '#9a9e98', eye: '#c42a24', eyeRim: '#e8e2c8', lip: '#c8c0ae', gill: '#b4b2a4', mouth: '#4a4038' }),
    T: {
      // a near-circular, knife-thin disc between towering swept-back dorsal and anal fins
      body: [[0, 0.006, 0.008, 0.008, 0.02], [0.04, 0.016, 0.04, 0.028, 0.02], [0.1, 0.026, 0.14, 0.1, 0.012], [0.18, 0.034, 0.24, 0.2, 0.002], [0.28, 0.038, 0.3, 0.28, 0],
        [0.38, 0.036, 0.29, 0.3, -0.01], [0.48, 0.032, 0.23, 0.25, -0.01], [0.58, 0.024, 0.13, 0.14, 0], [0.66, 0.017, 0.062, 0.062, 0], [0.72, 0.014, 0.046, 0.046, 0]],
      nt: 1.55, nb: 1.55, snout: 0.7,
      eye: { s: 0.1, h: 0.22, r: 0.036 }, mouth: { s: 0.02, h: -0.02 }, op: 0.21, lips: true,
      dorsal: [{ from: 0.2, to: 0.62, h: [[0, 0.05], [0.3, 0.22], [0.6, 0.4], [0.82, 0.48], [1, 0.12]], rake: [[0, 28], [1, 64]], rays: 26, spines: 11, incise: 0.08 }],
      anal: [{ from: 0.35, to: 0.64, h: [[0, 0.06], [0.3, 0.25], [0.7, 0.44], [0.86, 0.46], [1, 0.12]], rake: [[0, 30], [1, 64]], rays: 26, spines: 5, incise: 0.08 }],
      caudal: { len: [[0, 0.32], [0.1, 0.25], [0.5, 0.2], [0.9, 0.25], [1, 0.32]], spread: 30, rays: 18 },
      pectoral: { at: [0.23, -0.05], to: [0.245, -0.28], dir: [0.45, 0, -1], len: [[0, 0.09], [0.3, 0.11], [1, 0.07]], fan: [26, 26], rays: 12 },
      // the pelvic fins are long trailing threads
      pelvic: { at: [0.2, -0.92], to: [0.22, -0.94], dir: [0.12, -0.9, -0.42], len: [[0, 0.5], [0.4, 0.42], [1, 0.08]], fan: [2, 6], rays: 3, thread: true },
      scales: { kind: 'granular', cell: 3.6, dark: 0.92, light: 0.06 },
      swim: { amp: 0.045, lambda: 1.0, env: CARANGIFORM, period: 0.6, stride: 0.34, fins: 'row' },
      idle: { scull: 'alternate', scullAmp: 26 },
      finAlpha: 0.45, gloss: 0.5,
    },
    paint: (o) => {
      const { part, s, h } = o;
      // four dark bars: through the eye; from the dorsal fin's front down through the pelvic fins; across the middle
      // into the dorsal and anal fins; a faint one at the tail
      const bar = (ss, hh) => Math.abs(ss - (0.105 + 0.03 * hh)) < 0.018 || Math.abs(ss - (0.27 + 0.03 * hh)) < 0.024 || Math.abs(ss - (0.49 + 0.06 * hh)) < 0.03 || Math.abs(ss - 0.68) < 0.012;
      if (part === 'body') {
        if (bar(s, h)) return 'pattern';
        return h > 0.72 + 0.1 * o.n(4) ? 'back' : h < -0.6 ? 'belly' : 'body';
      }
      if (part === 'dorsal' || part === 'anal') {
        if (o.v > 0.94) return 'finEdge';
        const hh = part === 'dorsal' ? 1 + o.v * 1.4 : -1 - o.v * 1.4;
        if (bar(o.s + o.v * 0.12, hh)) return 'pattern';
        return o.ray > 0.8 ? 'ray' : 'fin';
      }
      if (part === 'caudal') return Math.cos(o.v * 5 * TAU) > 0.75 ? 'ray' : 'fin';
      if (part === 'pelv') return o.v > 0.75 ? 'marking' : 'fin';
      return 'fin';
    },
  },
  'neon-tetra': {
    label: 'Neon tetra', plan: 'fish', length: 0.035,
    palette: pal({ body: '#9aa8a0', back: '#6a6a4a', belly: '#e8ece8', accent: '#20d0f0', accent2: '#e8202a', fin: '#dce4e0', finEdge: '#e8ecea', ray: '#c8d0cc', eye: '#7aa8c8', eyeRim: '#3a3a36', lip: '#b8b0a0', gill: '#c0c8c4', mouth: '#4a4440' }),
    T: {
      body: [[0, 0.01, 0.015, 0.015, 0], [0.05, 0.04, 0.058, 0.05, 0.004], [0.15, 0.058, 0.098, 0.082, 0.008], [0.3, 0.064, 0.118, 0.1, 0.008], [0.45, 0.06, 0.118, 0.098, 0.005],
        [0.6, 0.046, 0.088, 0.074, 0], [0.72, 0.031, 0.056, 0.05, 0], [0.8, 0.023, 0.046, 0.04, 0]],
      nt: 2, nb: 2, snout: 0.8,
      eye: { s: 0.1, h: 0.18, r: 0.054 }, mouth: { s: 0.035, h: 0.05 }, op: 0.24,
      dorsal: [{ from: 0.42, to: 0.53, h: [[0, 0.06], [0.3, 0.12], [1, 0.045]], rake: [[0, 25], [1, 50]], rays: 9 }],
      adipose: { s: 0.7, len: 0.05, h: 0.025 },
      anal: [{ from: 0.56, to: 0.76, h: [[0, 0.06], [0.2, 0.08], [1, 0.03]], rake: [[0, 30], [1, 55]], rays: 20 }],
      caudal: { len: [[0, 0.2], [0.3, 0.13], [0.5, 0.085], [0.7, 0.13], [1, 0.2]], spread: 30, rays: 19 },
      pectoral: { at: [0.22, -0.2], to: [0.235, -0.5], dir: [0.45, -0.05, -1], len: [[0, 0.08], [0.4, 0.095], [1, 0.06]], fan: [22, 22], rays: 10 },
      pelvic: { at: [0.42, -0.9], to: [0.45, -0.92], dir: [0.3, -0.75, -0.6], len: [[0, 0.07], [1, 0.04]], fan: [6, 12], rays: 6 },
      scales: { kind: 'granular', cell: 3.4, dark: 0.95, light: 0.05 },
      swim: { amp: 0.08, lambda: 0.9, env: CARANGIFORM, period: 0.22, stride: 0.6, fins: 'tuck' },
      idle: { scull: 'alternate', scullAmp: 24 },
      finAlpha: 0.22, gloss: 0.45,
    },
    paint: (o) => {
      const { part, s, h } = o;
      if (part !== 'body') return o.ray > 0.85 ? 'ray' : part === 'adipose' ? 'back' : 'fin';
      // the iridescent blue line from behind the eye to the adipose fin; red on the lower rear flank under it
      const blueTop = 0.48 - 0.12 * sstep(0.55, 0.72, s), blueBot = 0.1 + 0.08 * sstep(0.5, 0.72, s);
      if (s > 0.13 && s < 0.73 && h < blueTop && h > blueBot) return 'accent';
      if (s > 0.42 && s < 0.79 && h <= blueBot && h > -0.72 + 0.25 * sstep(0.6, 0.79, s)) return 'accent2';
      if (h > blueTop - 0.02) return 'back';
      return h < -0.1 ? 'belly' : 'body';
    },
  },
  chromis: {
    label: 'Blue-green chromis', plan: 'fish', length: 0.08,
    palette: pal({ body: '#8cd8c8', back: '#5ab8c0', belly: '#c8ecdc', pattern: '#2a4a50', marking: '#d8f4ec', fin: '#a8e0d8', finEdge: '#d8f0ec', ray: '#7ac0bc', eye: '#3a4a4c', eyeRim: '#7ab8b8', lip: '#9cd0c4', gill: '#7cc8bc', mouth: '#2a3a3c' }),
    T: {
      // a small oval damselfish with a deeply forked tail; iridescent apple-green to blue
      body: [[0, 0.01, 0.014, 0.014, -0.004], [0.03, 0.032, 0.05, 0.04, -0.002], [0.08, 0.05, 0.1, 0.075, 0.002], [0.16, 0.062, 0.15, 0.115, 0.005], [0.28, 0.066, 0.18, 0.14, 0.006],
        [0.4, 0.062, 0.175, 0.138, 0.005], [0.52, 0.052, 0.14, 0.11, 0.002], [0.64, 0.036, 0.085, 0.07, 0], [0.72, 0.026, 0.052, 0.046, 0], [0.76, 0.022, 0.046, 0.04, 0]],
      nt: 1.9, nb: 2, snout: 0.9,
      eye: { s: 0.1, h: 0.4, r: 0.045 }, mouth: { s: 0.035, h: 0.05 }, op: 0.25, lips: true,
      dorsal: [{ from: 0.24, to: 0.66, h: [[0, 0.05], [0.25, 0.08], [0.6, 0.075], [0.85, 0.1], [1, 0.03]], rake: [[0, 25], [1, 60]], rays: 22, spines: 12, incise: 0.15 }],
      anal: [{ from: 0.5, to: 0.68, h: [[0, 0.05], [0.4, 0.1], [1, 0.03]], rake: [[0, 35], [1, 60]], rays: 12, spines: 2 }],
      caudal: { len: [[0, 0.26], [0.25, 0.15], [0.5, 0.08], [0.75, 0.15], [1, 0.26]], spread: 34, rays: 17 },
      pectoral: { at: [0.27, 0], to: [0.285, -0.42], dir: [0.55, -0.05, -1], len: [[0, 0.12], [0.4, 0.14], [1, 0.08]], fan: [28, 30], rays: 18 },
      pelvic: { at: [0.3, -0.9], to: [0.34, -0.93], dir: [0.35, -0.75, -0.7], len: [[0, 0.12], [1, 0.05]], fan: [6, 24], rays: 6 },
      scales: { kind: 'granular', cell: 4.4, dark: 0.9, light: 0.06 },
      swim: { amp: 0.06, lambda: 0.95, env: CARANGIFORM, period: 0.32, stride: 0.45, fins: 'row' },
      idle: { scull: 'alternate', scullAmp: 30 },
      finAlpha: 0.5, gloss: 0.45,
    },
    paint: (o) => {
      const { part, h } = o;
      if (part !== 'body') return o.ray > 0.85 ? 'ray' : o.v > 0.9 ? 'finEdge' : 'fin';
      return h > 0.55 + 0.1 * o.n(4) ? 'back' : h < -0.5 ? 'belly' : 'body';
    },
  },
  sardine: {
    label: 'European sardine', plan: 'fish', length: 0.2,
    palette: pal({ body: '#c8d4d8', back: '#3a6878', belly: '#f2f4f2', pattern: '#22343a', marking: '#e8ecea', fin: '#c0c8c4', finEdge: '#8a9894', ray: '#9aa6a2', eye: '#d8d8c8', eyeRim: '#4a5450', lip: '#b8c4c4', gill: '#d8c080', mouth: '#4a5456' }),
    T: {
      body: [[0, 0.006, 0.012, 0.012, -0.004], [0.04, 0.028, 0.034, 0.036, 0], [0.1, 0.048, 0.06, 0.066, 0.003], [0.2, 0.058, 0.08, 0.086, 0.003], [0.35, 0.06, 0.088, 0.09, 0.002],
        [0.5, 0.054, 0.08, 0.08, 0], [0.62, 0.042, 0.06, 0.058, 0], [0.72, 0.028, 0.04, 0.038, 0], [0.8, 0.02, 0.032, 0.03, 0]],
      nt: 2, nb: 1.55, snout: 0.6,
      eye: { s: 0.075, h: 0.22, r: 0.032 }, mouth: { s: 0.05, h: 0.12 }, op: 0.21,
      dorsal: [{ from: 0.4, to: 0.5, h: [[0, 0.07], [0.25, 0.1], [1, 0.03]], rake: [[0, 22], [1, 50]], rays: 16 }],
      anal: [{ from: 0.66, to: 0.76, h: [[0, 0.03], [0.3, 0.04], [1, 0.02]], rake: [[0, 40], [1, 60]], rays: 18 }],
      caudal: { len: [[0, 0.21], [0.25, 0.13], [0.5, 0.07], [0.75, 0.13], [1, 0.21]], spread: 32, rays: 19 },
      pectoral: { at: [0.2, -0.55], to: [0.215, -0.75], dir: [0.4, -0.2, -1], len: [[0, 0.1], [0.4, 0.09], [1, 0.05]], fan: [16, 16], rays: 16 },
      pelvic: { at: [0.5, -0.92], to: [0.52, -0.94], dir: [0.3, -0.7, -0.7], len: [[0, 0.07], [1, 0.04]], fan: [6, 10], rays: 8 },
      scales: { kind: 'granular', cell: 6.5, dark: 0.86, light: 0.08 },
      swim: { amp: 0.09, lambda: 0.9, env: CARANGIFORM, period: 0.3, stride: 0.65, fins: 'tuck' },
      idle: { scull: 'alternate', scullAmp: 20 },
      finAlpha: 0.5, gloss: 0.4,
    },
    paint: (o) => {
      const { part, s, h } = o;
      if (part !== 'body') return part === 'dorsal' ? (o.ray > 0.7 ? 'finEdge' : 'ray') : o.ray > 0.8 ? 'ray' : 'fin';
      // a row of dark spots along the upper flank
      if (s > 0.22 && s < 0.56 && Math.hypot(rowDist(s, 0.24, 0.06, 6) / 0.016, (h - 0.32) / 0.13) < 1) return 'pattern';
      if (h > 0.3 + 0.08 * o.n(6)) return 'back';
      if (s > 0.12 && s < 0.21 && h < 0.25 && h > -0.6) return 'gill';
      return h < -0.45 ? 'belly' : 'body';
    },
  },
  tuna: {
    label: 'Atlantic bluefin tuna', plan: 'fish', length: 2,
    palette: pal({ body: '#9ab0c0', back: '#1a2438', belly: '#eef0ee', pattern: '#2a3446', marking: '#dfe6ea', accent: '#f0c81e', fin: '#4a5a6a', finEdge: '#202a36', ray: '#3a4858', eye: '#cfc6a2', eyeRim: '#20262c', lip: '#6a7a88', gill: '#7a8a98', mouth: '#2a2e34' }),
    T: {
      body: [[0, 0.006, 0.006, 0.006, 0], [0.04, 0.04, 0.045, 0.04, 0], [0.1, 0.08, 0.09, 0.085, 0], [0.2, 0.105, 0.12, 0.115, 0], [0.3, 0.115, 0.13, 0.125, 0],
        [0.42, 0.11, 0.125, 0.12, 0], [0.55, 0.085, 0.095, 0.09, 0], [0.67, 0.05, 0.055, 0.052, 0], [0.76, 0.026, 0.024, 0.023, 0], [0.8, 0.022, 0.018, 0.018, 0]],
      nt: 2.1, nb: 2.1, snout: 0.6,
      eye: { s: 0.07, h: 0.25, r: 0.022 }, mouth: { s: 0.06, h: -0.05 }, op: 0.2,
      dorsal: [{ from: 0.27, to: 0.4, h: [[0, 0.08], [0.2, 0.1], [1, 0.015]], rake: [[0, 40], [1, 70]], spines: 14, incise: 0.15 },
        { from: 0.43, to: 0.5, h: [[0, 0.11], [0.3, 0.12], [1, 0.02]], rake: [[0, 48], [1, 70]], rays: 14 }],
      anal: [{ from: 0.5, to: 0.56, h: [[0, 0.1], [0.3, 0.11], [1, 0.02]], rake: [[0, 48], [1, 70]], rays: 13 }],
      finlets: { top: [0.57, 0.77, 9], bottom: [0.6, 0.77, 8], h: 0.022 },
      keels: { from: 0.7, to: 0.8, k: 0.35 },
      caudal: { len: [[0, 0.24], [0.15, 0.15], [0.5, 0.045], [0.85, 0.15], [1, 0.24]], spread: 56, rays: 20 },
      pectoral: { at: [0.23, 0.05], to: [0.24, -0.15], dir: [0.6, -0.1, -1], len: [[0, 0.17], [0.5, 0.11], [1, 0.05]], fan: [8, 20], rays: 12 },
      pelvic: { at: [0.26, -0.9], to: [0.28, -0.92], dir: [0.25, -0.6, -0.8], len: [[0, 0.06], [1, 0.03]], fan: [4, 8], rays: 5 },
      scales: null,
      swim: { amp: 0.06, lambda: 1.25, env: THUNNIFORM, period: 0.6, stride: 0.8, fins: 'tuck' },
      idle: { cruise: true },
      finAlpha: 0.95, gloss: 0.4, solidFins: true,
    },
    paint: (o) => {
      const { part, s, h } = o;
      if (part === 'finlet') return o.v > 0.75 ? 'finEdge' : 'accent';
      if (part !== 'body') return part === 'pec' || part === 'caudal' || (part === 'dorsal' && o.s < 0.42) ? 'back' : 'fin';
      if (h > 0.25 + 0.06 * o.n(4)) return 'back';
      // pale broken bars and dots low on the flank
      if (s > 0.35 && s < 0.72 && h < -0.05 && h > -0.7 && Math.abs(((s * 38) % 1) - 0.5) < 0.12 && o.n(40) > 0) return 'marking';
      return h < -0.35 ? 'belly' : 'body';
    },
  },
  koi: {
    label: 'Koi', plan: 'fish', length: 0.55,
    palette: pal({ body: '#f6f2ea', back: '#f0ece2', belly: '#faf8f2', pattern: '#141414', accent2: '#e2461a', fin: '#f4f0e8', finEdge: '#e8e2d6', ray: '#dcd4c6', eye: '#c8b080', eyeRim: '#3a3228', lip: '#e8b8a0', gill: '#ece4d4', mouth: '#5a3a30' }),
    T: {
      body: [[0, 0.012, 0.012, 0.015, -0.01], [0.05, 0.05, 0.06, 0.05, 0], [0.12, 0.085, 0.1, 0.08, 0.01], [0.25, 0.1, 0.14, 0.11, 0.015], [0.4, 0.095, 0.14, 0.115, 0.01],
        [0.55, 0.08, 0.11, 0.095, 0.005], [0.68, 0.055, 0.07, 0.06, 0], [0.8, 0.035, 0.05, 0.045, 0]],
      nt: 2.05, nb: 2.1, snout: 0.8,
      eye: { s: 0.09, h: 0.2, r: 0.022 }, mouth: { s: 0.03, h: -0.25 }, op: 0.21, lips: true, barbels: { s: 0.03, len: 0.04 },
      dorsal: [{ from: 0.35, to: 0.68, h: [[0, 0.06], [0.1, 0.12], [0.4, 0.085], [1, 0.04]], rake: [[0, 25], [1, 50]], rays: 20 }],
      anal: [{ from: 0.68, to: 0.76, h: [[0, 0.07], [0.3, 0.08], [1, 0.03]], rake: [[0, 35], [1, 55]], rays: 7 }],
      caudal: { len: [[0, 0.2], [0.3, 0.15], [0.5, 0.12], [0.7, 0.15], [1, 0.2]], spread: 34, rays: 19 },
      pectoral: { at: [0.2, -0.68], to: [0.22, -0.86], dir: [0.6, -0.3, -1], len: [[0, 0.14], [0.4, 0.15], [1, 0.08]], fan: [20, 22], rays: 16 },
      pelvic: { at: [0.42, -0.94], to: [0.45, -0.95], dir: [0.35, -0.7, -0.6], len: [[0, 0.1], [1, 0.05]], fan: [6, 14], rays: 9 },
      scales: { kind: 'granular', cell: 9, dark: 0.84, light: 0.08 },
      swim: { amp: 0.07, lambda: 0.95, env: SUBCARANGIFORM, period: 0.8, stride: 0.5, fins: 'tuck' },
      idle: { scull: 'alternate', scullAmp: 22 },
      finAlpha: 0.7, gloss: 0.5,
    },
    paint: (o) => {
      const { part, h, P } = o;
      if (part === 'pec') return o.ray > 0.7 && o.u < 0.4 ? 'pattern' : o.ray > 0.8 ? 'ray' : 'fin';
      if (part !== 'body') return o.ray > 0.8 ? 'ray' : 'fin';
      // Taisho sanke: red patches over the back and head, a few black ones, on white
      const r = fbm(P.x * 7 / 0.55, P.y * 7 / 0.55, P.z * 5 / 0.55, 11, 3);
      if (h > -0.35 && fbm(P.x * 9 / 0.55 + 4, P.y * 9 / 0.55, P.z * 9 / 0.55, 23, 3) > 0.66) return 'pattern';
      if (h > -0.2 + 0.2 * (r - 0.5) && r > 0.47) return 'accent2';
      return h < -0.6 ? 'belly' : 'body';
    },
  },
  'brown-trout': {
    label: 'Brown trout', plan: 'fish', length: 0.4,
    palette: pal({ body: '#b8a060', back: '#5a5430', belly: '#f0e6c4', pattern: '#1e1a14', marking: '#e8dcc0', accent2: '#c8301e', fin: '#9a8a58', finEdge: '#e8dcc0', ray: '#7a6a40', eye: '#c8a050', eyeRim: '#3a3020', lip: '#b8a070', gill: '#c8a868', mouth: '#4a3a28' }),
    T: {
      body: [[0, 0.01, 0.012, 0.012, 0], [0.05, 0.04, 0.045, 0.04, 0], [0.12, 0.06, 0.075, 0.07, 0.005], [0.25, 0.07, 0.1, 0.095, 0.005], [0.4, 0.07, 0.105, 0.1, 0.005],
        [0.55, 0.06, 0.09, 0.085, 0], [0.68, 0.045, 0.065, 0.06, 0], [0.8, 0.03, 0.045, 0.045, 0]],
      nt: 2, nb: 2.1, snout: 0.75,
      eye: { s: 0.08, h: 0.3, r: 0.024 }, mouth: { s: 0.08, h: -0.15 }, op: 0.2, lips: true,
      dorsal: [{ from: 0.4, to: 0.5, h: [[0, 0.08], [0.3, 0.1], [1, 0.03]], rake: [[0, 25], [1, 50]], rays: 13 }],
      adipose: { s: 0.7, len: 0.05, h: 0.028 },
      anal: [{ from: 0.64, to: 0.72, h: [[0, 0.075], [0.3, 0.08], [1, 0.03]], rake: [[0, 30], [1, 55]], rays: 10 }],
      caudal: { len: [[0, 0.18], [0.5, 0.15], [1, 0.18]], spread: 34, rays: 19 },
      pectoral: { at: [0.2, -0.6], to: [0.22, -0.82], dir: [0.55, -0.3, -1], len: [[0, 0.12], [0.4, 0.12], [1, 0.07]], fan: [18, 20], rays: 13 },
      pelvic: { at: [0.5, -0.94], to: [0.53, -0.95], dir: [0.35, -0.7, -0.6], len: [[0, 0.09], [1, 0.05]], fan: [6, 12], rays: 9 },
      scales: { kind: 'granular', cell: 3.2, dark: 0.92, light: 0.04 },
      swim: { amp: 0.08, lambda: 0.85, env: SUBCARANGIFORM, period: 0.45, stride: 0.6, fins: 'tuck' },
      idle: { scull: 'alternate', scullAmp: 16 },
      finAlpha: 0.8, gloss: 0.5,
    },
    paint: (o) => {
      const { part, s, h, P } = o;
      if (part === 'adipose') return o.v > 0.6 ? 'accent2' : 'back';
      if (part === 'dorsal') return worley(P.x / 0.012, P.y / 0.012, P.z / 0.012, 7)[0] < 0.3 ? 'pattern' : o.ray > 0.8 ? 'ray' : 'fin';
      if (part !== 'body') return o.u < 0.1 && (part === 'pelv' || part === 'anal') ? 'finEdge' : o.ray > 0.8 ? 'ray' : 'fin';
      // black spots on the back and upper flank, red ones with pale haloes along the lateral line
      const [f1] = worley(P.x / 0.016, P.y / 0.016, P.z / 0.016, 5);
      if (h > -0.1 && s > 0.08 && f1 < 0.28) return 'pattern';
      const [r1] = worley(P.x / 0.024 + 9, P.y / 0.024, P.z / 0.024, 13);
      if (Math.abs(h) < 0.25 && s > 0.2 && s < 0.75) { if (r1 < 0.2) return 'accent2'; if (r1 < 0.3) return 'marking'; }
      if (h > 0.4 + 0.1 * o.n(4)) return 'back';
      return h < -0.5 ? 'belly' : 'body';
    },
  },
  'arctic-char': {
    label: 'Arctic char', plan: 'fish', length: 0.45,
    palette: pal({ body: '#8a9a8e', back: '#3a4a42', belly: '#e8743a', pattern: '#1e2420', marking: '#f2d8c4', accent2: '#e05a2a', fin: '#d8643a', finEdge: '#f4f2ea', ray: '#b8502a', eye: '#c8b070', eyeRim: '#2a302c', lip: '#a8b0a4', gill: '#9aa49a', mouth: '#3a3430' }),
    T: {
      body: [[0, 0.01, 0.012, 0.012, 0], [0.05, 0.04, 0.045, 0.04, 0], [0.12, 0.06, 0.075, 0.072, 0.005], [0.25, 0.07, 0.1, 0.098, 0.005], [0.4, 0.07, 0.102, 0.1, 0.004],
        [0.55, 0.06, 0.088, 0.084, 0], [0.68, 0.045, 0.064, 0.06, 0], [0.8, 0.03, 0.045, 0.045, 0]],
      nt: 2, nb: 2.1, snout: 0.75,
      eye: { s: 0.08, h: 0.3, r: 0.024 }, mouth: { s: 0.08, h: -0.15 }, op: 0.2, lips: true,
      dorsal: [{ from: 0.4, to: 0.5, h: [[0, 0.08], [0.3, 0.1], [1, 0.03]], rake: [[0, 25], [1, 50]], rays: 12 }],
      adipose: { s: 0.7, len: 0.05, h: 0.028 },
      anal: [{ from: 0.64, to: 0.72, h: [[0, 0.075], [0.3, 0.08], [1, 0.03]], rake: [[0, 30], [1, 55]], rays: 9 }],
      caudal: { len: [[0, 0.18], [0.3, 0.15], [0.5, 0.135], [0.7, 0.15], [1, 0.18]], spread: 34, rays: 19 },
      pectoral: { at: [0.2, -0.6], to: [0.22, -0.82], dir: [0.55, -0.3, -1], len: [[0, 0.12], [0.4, 0.12], [1, 0.07]], fan: [18, 20], rays: 13 },
      pelvic: { at: [0.5, -0.94], to: [0.53, -0.95], dir: [0.35, -0.7, -0.6], len: [[0, 0.09], [1, 0.05]], fan: [6, 12], rays: 9 },
      scales: { kind: 'granular', cell: 2.8, dark: 0.94, light: 0.03 },
      swim: { amp: 0.08, lambda: 0.85, env: SUBCARANGIFORM, period: 0.45, stride: 0.6, fins: 'tuck' },
      idle: { scull: 'alternate', scullAmp: 16 },
      finAlpha: 0.85, gloss: 0.5,
    },
    paint: (o) => {
      const { part, h, P } = o;
      if (part === 'adipose' || part === 'dorsal' || part === 'caudal') return part === 'dorsal' && o.ray > 0.8 ? 'ray' : 'back';
      // white leading edges on the lower fins
      if (part !== 'body') return o.u < 0.12 ? 'finEdge' : o.ray > 0.85 ? 'ray' : 'fin';
      // pale pink-cream spots over a dark back; the spawning belly flushes orange-red
      if (h > -0.45 && worley(P.x / 0.016, P.y / 0.016, P.z / 0.016, 19)[0] < 0.24) return 'marking';
      if (h < -0.42 + 0.1 * o.n(5)) return 'belly';
      return h > 0.3 + 0.1 * o.n(4) ? 'back' : 'body';
    },
  },
  'great-white-shark': {
    label: 'Great white shark', plan: 'fish', length: 4.2, skin: null,
    palette: pal({ body: '#6a747c', back: '#5c666e', belly: '#f2f2ee', pattern: '#1a1d20', marking: '#e4e6e2', fin: '#5c666e', finEdge: '#1a1d20', ray: '#5c666e', eye: '#080a0c', pupil: '#020202', eyeRim: '#2a3036', lip: '#d8d4cc', gill: '#3a4046', mouth: '#5a3a3c' }),
    T: {
      // a heavy spindle, conical snout, five gill slits, a big triangular dorsal fin and a crescent tail
      body: [[0, 0.006, 0.006, 0.006, 0.006], [0.03, 0.034, 0.03, 0.028, 0.006], [0.08, 0.064, 0.058, 0.055, 0.004], [0.15, 0.088, 0.084, 0.08, 0], [0.25, 0.104, 0.1, 0.1, -0.003],
        [0.35, 0.11, 0.106, 0.105, -0.005], [0.45, 0.104, 0.1, 0.1, -0.005], [0.55, 0.085, 0.08, 0.08, -0.003], [0.65, 0.06, 0.055, 0.052, 0], [0.73, 0.04, 0.035, 0.033, 0.002], [0.79, 0.03, 0.026, 0.024, 0.004]],
      nt: 2.2, nb: 2.6, snout: 1.1,
      eye: { s: 0.072, h: 0.12, r: 0.011, round: true }, mouth: { s: 0.125, h: -0.62, ventral: true }, op: null, gills: { from: 0.185, step: 0.018, n: 5 },
      dorsal: [{ from: 0.36, to: 0.45, h: [[0, 0.135], [0.3, 0.11], [0.7, 0.05], [1, 0.008]], rake: [[0, 38], [1, 72]], rays: 12, stiff: true },
        { from: 0.72, to: 0.745, h: [[0, 0.026], [1, 0.006]], rake: [[0, 40], [1, 70]], rays: 4, stiff: true }],
      anal: [{ from: 0.735, to: 0.76, h: [[0, 0.022], [1, 0.005]], rake: [[0, 40], [1, 70]], rays: 4, stiff: true }],
      keels: { from: 0.72, to: 0.8, k: 0.45 },
      caudal: { len: [[0, 0.2], [0.2, 0.12], [0.5, 0.045], [0.8, 0.14], [1, 0.25]], spread: 48, rays: 16, stiff: true },
      pectoral: { at: [0.24, -0.35], to: [0.29, -0.62], dir: [0.85, -0.35, -0.5], len: [[0, 0.21], [0.5, 0.14], [1, 0.05]], fan: [8, 38], rays: 10, stiff: true },
      pelvic: { at: [0.56, -0.9], to: [0.59, -0.92], dir: [0.45, -0.55, -0.7], len: [[0, 0.06], [1, 0.02]], fan: [4, 10], rays: 5, stiff: true },
      scales: null,
      swim: { amp: 0.06, lambda: 1.2, env: THUNNIFORM, period: 1.6, stride: 0.75, fins: 'shark' },
      idle: { cruise: true },
      finAlpha: 1, gloss: 0.78, solidFins: true,
    },
    paint: (o) => {
      const { part, s, h } = o;
      if (part === 'body') {
        // the grey back meets the white belly along a ragged line low on the flank, sweeping up under the snout
        const line = -0.2 + 0.14 * o.n(4) + 0.05 * o.n(15, 3) + 0.45 * sstep(0.13, 0.03, s) + 0.12 * sstep(0.5, 0.75, s);
        return h > line ? 'back' : 'belly';
      }
      // black tips under the pectoral fins
      if (part === 'pec') return o.face < 0 && o.v > 0.8 ? 'pattern' : o.face < 0 && o.v > 0.4 ? 'belly' : 'back';
      if (part === 'pelv' || part === 'anal') return 'belly';
      return 'back';
    },
  },
  'manta-ray': {
    label: 'Giant manta ray', plan: 'ray', length: 4.5, skin: null,
    palette: pal({ body: '#22262a', back: '#1a1d20', belly: '#eef0ec', pattern: '#2e3236', marking: '#d8dcd8', accent: '#9aa0a2', fin: '#22262a', finEdge: '#3a3e42', eye: '#1a1c1e', eyeRim: '#30363a', mouth: '#4a4c4e', gill: '#c8ccc8', lip: '#e2e4e0' }),
    T: {
      // the disc's outline as the leading and trailing edges (z × V) against the distance from the midline (0 middle, 1
      // the wingtip): a disc about 0.42 times as long as it is wide, the tips swept back, the trailing edge concave
      disc: { lead: [[0, 0.2], [0.12, 0.2], [0.22, 0.17], [0.4, 0.085], [0.6, -0.015], [0.8, -0.11], [1, -0.2]],
        trail: [[0, -0.215], [0.1, -0.205], [0.2, -0.16], [0.4, -0.12], [0.6, -0.13], [0.8, -0.165], [1, -0.205]],
        thick: [[0, 0.075], [0.1, 0.068], [0.2, 0.045], [0.4, 0.02], [0.7, 0.009], [1, 0.003]] },
      ceph: { len: 0.085, w: 0.03 }, tail: 0.17, eye: { r: 0.009 },
      swim: { amp: 32, period: 3, stride: 0.5 },
      gloss: 0.7, solidFins: true,
    },
    paint: (o) => {
      const { part, x, z, top } = o, sx = Math.abs(x);
      if (!top) {
        // white below: five gill slits either side, a dark margin along the trailing edge, a few dark spots
        if (sx > 0.055 && sx < 0.1 && z > -0.04 && z < 0.07) { const k = (z + 0.04) / 0.0275; if (Math.abs(k - Math.round(k)) < 0.14) return 'gill'; }
        if (part === 'wing' && o.v > 0.88) return 'pattern';
        if (sx < 0.12 && z > -0.16 && z < 0.0 && o.n(14) > 0.3) return 'pattern';
        return 'belly';
      }
      // pale shoulder patches: triangles behind the head, their front edge straight across, their back edge oblique
      if (z < 0.13 && z > -0.04 + (sx - 0.08) * 0.55 && sx > 0.065 && sx < 0.3 && z < 0.13 - (sx - 0.065) * 0.05) return 'marking';
      return part === 'wing' ? 'fin' : 'body';
    },
  },
  seahorse: {
    label: 'Spotted seahorse', plan: 'seahorse', length: 0.12, skin: null,
    palette: pal({ body: '#d8a838', back: '#b8862a', belly: '#e8c260', pattern: '#5a3a14', marking: '#f2dc96', fin: '#ead6a0', finEdge: '#f0e2b8', ray: '#c8a868', eye: '#3a2a14', eyeRim: '#e0b850', mouth: '#4a3010', lip: '#c8962e', gill: '#c08c2a' }),
    T: {
      // height ≈ V when standing; head length 0.3 V with a snout a third of it; 11 trunk rings and ~36 tail rings
      head: 0.29, trunk: 0.34, tailLen: 0.78, depth: 0.13, width: 0.085, rings: 11, tailRings: 34,
      swim: { period: 1.4, stride: 0.06 },
      finAlpha: 0.32, gloss: 0.75,
    },
    paint: (o) => {
      const { part, P } = o;
      if (part === 'dorsal' || part === 'pec') return o.ray > 0.75 ? 'ray' : o.v > 0.9 ? 'finEdge' : 'fin';
      // fine dark speckles and pale flecks over the bony rings, the ring joints a shade darker
      const [f1] = worley(P.x / 0.0028, P.y / 0.0028, P.z / 0.0028, 31);
      if (f1 < 0.14) return 'pattern';
      if (o.ring !== undefined && o.ring < 0.07) return 'back';
      return o.n(11) > 0.24 ? 'marking' : 'body';
    },
  },
};

/* ════════════════════════════════════════════════════════════════════════════
 *  FISH PLAN
 * ════════════════════════════════════════════════════════════════════════════ */

/** Station profiles of a body table: half-width, top, bottom and rise at s (× V). */
function profiles(T) {
  return { W: prof(T.body.map(k => [k[0], k[1]])), HT: prof(T.body.map(k => [k[0], k[2]])), HB: prof(T.body.map(k => [k[0], k[3]])), RISE: prof(T.body.map(k => [k[0], k[4] ?? 0])) };
}

/**
 * A fin: a fan of rays from base(u) out along dir(u) to the edge at len(u) (u along the base, v from the base to the
 * edge). Spiny fins are incised: the membrane between two spines reaches only part way up them (`incise`), so the spines
 * stand free; `ray(u)` is 1 on a ray and 0 half way between two.
 */
function finSheet(B, part, o) {
  const n = Math.max(1, o.rays), det = B.det, lite = det < 0.5;
  // (rays at both ends of the base and evenly between)
  const ray = (u) => (n > 1 ? Math.abs(Math.cos(Math.PI * u * (n - 1))) ** 1.5 : 1);
  const edge = (u) => 1 - (o.incise ?? 0) * (1 - ray(u)) ** 1.2 * (o.inciseFrom !== undefined && u > o.inciseFrom ? 0 : 1);
  sheet(part, {
    // (a school's light fish keeps only enough columns for the fin's outline: its rays are painted)
    nu: lite ? Math.max(4, Math.round(n * 0.35)) : Math.max(4, Math.round(n * (o.incise ? 4 : 2) * Math.max(0.6, det))), nv: Math.max(2, Math.round((o.nv ?? 4) * det)),
    f: (u, v) => { const b = o.base(u), L = o.len(u) * edge(u); return b.addScaledVector(o.dir(u, v), L * v); },
    th: (u, v) => o.th * (1 - 0.7 * v) * (0.6 + 0.4 * ray(u)),
    zone: (u, v, face, P) => B.paint({ part: o.name, u, v, face, P, ray: ray(u), spine: o.spineFrac !== undefined && u < o.spineFrac, s: o.sAt ? o.sAt(u) : undefined }),
    skin: o.skin,
  });
}

function fishBuild(B, S, p, L) {
  const T = S.T, V = S.V, det = B.det, rig = B.rig;
  const { W, HT, HB, RISE } = profiles(T);
  const sEnd = T.body[T.body.length - 1][0];
  const zOf = (s) => (0.5 - s) * V, yOf = (s) => RISE(s) * V, ctr = (s) => V3(0, yOf(s), zOf(s));
  const topY = (s) => yOf(s) + HT(s) * V, botY = (s) => yOf(s) - HB(s) * V;
  // body loft, snout to peduncle (its side vector points to the fish's right: a = 0 right, π/2 top, π left)
  const pts = T.body.map(k => ctr(k[0])), curve = makePath(pts), ku = knotUs(curve, pts.length);
  const sOf = prof(T.body.map((k, i) => [ku[i], k[0]])), uOf = prof(T.body.map((k, i) => [k[0], ku[i]]));
  const expo = (e, d) => (typeof e === 'function' ? (u) => e(sOf(u)) : () => e ?? d);
  // relief: the gill cover's edge stands a little proud of the body behind it; lips; keels on the peduncle
  const M = T.mouth, opS = T.op;
  const bump = (u, a) => {
    const s = sOf(u), up = Math.sin(a), lat = Math.abs(Math.cos(a));
    let b = 0;
    if (opS && s < opS + 0.01 && s > opS - 0.05) b += 0.018 * sstep(opS - 0.05, opS - 0.005, s) * (1 - sstep(opS - 0.005, opS + 0.008, s)) * sstep(0.2, 0.7, lat);
    if (T.lips && M && s < M.s + 0.01) b += 0.05 * Math.exp(-(((up - M.h) / 0.22) ** 2)) * (1 - sstep(M.s - 0.01, M.s + 0.01, s));
    if (T.keels) b += T.keels.k * sstep(T.keels.from, T.keels.to - 0.02, s) * Math.exp(-((Math.abs(up) / 0.16) ** 2)) * lat;
    return b;
  };
  const g = loft({
    curve, seg: Math.round(44 * det), rad: 2 * Math.round(15 * det + 3), up: [0, 1, 0],
    w: (u) => W(sOf(u)) * V, ht: (u) => HT(sOf(u)) * V, hb: (u) => HB(sOf(u)) * V, nt: expo(T.nt, 2), nb: expo(T.nb, 2),
    cap0: { type: 'round', len: T.snout ?? 0.7, n: 4 }, cap1: { type: 'round', len: 0.35, n: 2 }, bend: 0.5, bump,
    dist: (t) => lerp(t, (1 - Math.cos(Math.PI * t)) / 2, 0.45),
  });
  g.scales = T.scales ? { kind: T.scales.kind, cell: T.scales.cell, width: T.scales.width ?? 0.1, dark: T.scales.dark ?? 0.88, light: T.scales.light ?? 0.06, stretch: T.scales.stretch, zones: T.scales.zones ?? null } : null;
  // skeleton: a chain down the body; the head turns at the back of the gill cover
  const SP = T.spine ?? [(opS ?? 0.27) + 0.01, 0.38, 0.47, 0.56, 0.64, 0.72];
  const sTail = sEnd - 0.012;
  rig.add('Root', null, ctr(SP[1]));
  rig.add('Head', 'Root', ctr(SP[0]), ctr(0));
  rig.add('Spine1', 'Root', ctr(SP[2]));
  rig.add('Spine2', 'Spine1', ctr(SP[3]));
  rig.add('Spine3', 'Spine2', ctr(SP[4]));
  rig.add('Spine4', 'Spine3', ctr(SP[5]));
  rig.add('Tail', 'Spine4', ctr(sTail), ctr(1));
  const spec = rig.spec(['Head', 'Root', 'Spine1', 'Spine2', 'Spine3', 'Spine4', 'Tail'], [0, SP[0], SP[2], SP[3], SP[4], SP[5], sTail], 0.45);
  const bodyW = (s) => rig.chain(spec, s);
  // the lower jaw: in front of the mouth's corner and below the gape it opens on the Jaw bone
  let skin = (u) => bodyW(sOf(u));
  if (M) {
    const hy = (s) => yOf(s) + M.h * (M.h >= 0 ? HT(s) : HB(s)) * V;
    rig.add('Jaw', 'Head', V3(0, hy(M.s + 0.01), zOf(M.s + 0.01)), V3(0, hy(0), zOf(0)));
    const WJ = rig.W('Jaw');
    skin = (u, a, P) => {
      const s = sOf(u), w0 = bodyW(s);
      if (s > M.s + 0.04) return w0;
      const h = (P.y - yOf(s)) / ((P.y >= yOf(s) ? HT(s) : HB(s)) * V);
      const k = sstep(M.h + 0.06, M.h - 0.12, h) * (1 - sstep(M.s - 0.015, M.s + 0.035, s));
      return k > 0.01 ? mixW(w0, WJ, k) : w0;
    };
  }
  // where a point sits on the section: its height as a share of the half-depth there
  const hOf = (s, P) => (P.y - yOf(s)) / Math.max(1e-6, (P.y >= yOf(s) ? HT(s) : HB(s)) * V);
  const paintBody = (s, a, P) => {
    const h = hOf(s, P);
    // the mouth: a dark gape line from the corner forward, lips either side of it
    if (M && s < M.s) {
      const gh = (P.y - (yOf(s) + M.h * (M.h >= 0 ? HT(s) : HB(s)) * V)) / Math.max(1e-6, (HT(s) + HB(s)) * V * 0.5);
      if (M.ventral) {
        if (Math.abs(gh) < 0.035 && s > M.s - 0.07) return 'mouth';
      } else {
        if (Math.abs(gh) < 0.035) return 'mouth';
        if (T.lips && Math.abs(gh) < 0.13) return 'lip';
      }
    }
    // the gill cover's edge: a fine dark line curving forward at top and bottom
    if (opS && s < opS + 0.004 && h > -0.85 && h < 0.75) { const e = opS - 0.035 * h * h; if (Math.abs(s - e) < 0.0045) return 'gill'; }
    // shark gill slits
    if (T.gills && h > -0.55 && h < 0.32 && s > T.gills.from - 0.005 && s < T.gills.from + T.gills.step * (T.gills.n - 0.5)) {
      const k = (s - T.gills.from) / T.gills.step;
      if (Math.abs(k - Math.round(k)) < 0.11 + 0.05 * (1 - Math.abs(h))) return 'pattern';
    }
    // nostrils: a pair of dark pits in front of the eye
    if (T.eye && Math.hypot((s - T.eye.s * 0.55) / 0.008, (h - T.eye.h * 0.9) / 0.08) < 1) return 'mouth';
    return B.paint({ part: 'body', s, a, P, h });
  };
  emit(B.part('body'), g, (u, a, P) => paintBody(sOf(u), a, P), skin);
  L.g = g; L.sOf = sOf; L.uOf = uOf; L.bodyW = bodyW; L.ctr = ctr; L.topY = topY; L.botY = botY;
  L.st = { head: SP[0], root: SP[1], spine: SP.slice(2), tail: sTail, end: sEnd };
  /** surface point and normal at station s, height h (−1 bottom … 1 top), side sd (+1 left) */
  const flank = (s, h, sd) => {
    const hh = clamp(h, -0.999, 0.999), n = h >= 0 ? expo(T.nt, 2)(uOf(s)) : expo(T.nb, 2)(uOf(s));
    const sa = Math.sign(hh) * Math.abs(hh) ** (n / 2), a = sd > 0 ? Math.PI - Math.asin(sa) : Math.asin(sa);
    return g.at(uOf(s), a);
  };
  L.flank = flank;

  const fins = T.solidFins ? B.part('fins', { group: 'fins' }) : B.part('fins', { group: 'fins', film: true });
  const finTh = (T.finTh ?? 0.004) * V;
  // median fins: dorsal(s) on the back, anal fin(s) on the belly, their rays raked back
  for (const [list, top, name] of [[T.dorsal, true, 'dorsal'], [T.anal, false, 'anal']]) for (const F of list || []) {
    const H = prof(F.h), rake = prof(F.rake), sg = top ? 1 : -1, n = (F.spines ?? 0) + (F.rays ?? 0);
    const sAt = (u) => lerp(F.from, F.to, u);
    finSheet(B, fins, {
      name, rays: n, incise: F.incise, inciseFrom: F.spines && F.rays ? F.spines / n : undefined, spineFrac: F.spines ? (F.rays ? F.spines / n : 1) : undefined, sAt,
      base: (u) => { const s = sAt(u); return V3(0, top ? topY(s) - 0.12 * HT(s) * V * 0.2 : botY(s) + 0.12 * HB(s) * V * 0.2, zOf(s)); },
      dir: (u, v) => { const r = (rake(u) + v * 10 * (F.stiff ? 0.3 : 1)) * DEG; return V3(0, sg * Math.cos(r), -Math.sin(r)); },
      len: (u) => H(u) * V, th: finTh * (F.stiff ? 2.5 : 1) * (F.spineK && F.spines ? 1.4 : 1), nv: 5,
      skin: (u) => bodyW(sAt(u)),
    });
  }
  // adipose fin: a small fleshy flap on the back between the dorsal and the tail
  if (T.adipose) {
    const A = T.adipose;
    sheet(B.part('body'), { nu: 4, nv: 2, f: (u, v) => { const s = A.s + (u - 0.5) * A.len; return V3(0, topY(s) - 0.02 * V + v * A.h * V * Math.sin(Math.PI * clamp(u * 0.9 + 0.1, 0, 1)) ** 0.6, zOf(s) - v * u * 0.01 * V); }, th: finTh * 1.6, zone: (u, v) => B.paint({ part: 'adipose', u, v, ray: 0 }), skin: () => bodyW(A.s) });
  }
  // finlets (tunas): a row of small yellow flags on the back and belly in front of the tail
  if (T.finlets) {
    const Fl = T.finlets;
    for (const [rng, top] of [[Fl.top, true], [Fl.bottom, false]]) for (let i = 0; i < rng[2]; i++) {
      const s0 = lerp(rng[0], rng[1], i / rng[2]), s1 = s0 + (rng[1] - rng[0]) / rng[2] * 0.8, sg = top ? 1 : -1;
      sheet(fins, { nu: 2, nv: 2, f: (u, v) => { const s = lerp(s0, s1, u); return V3(0, (top ? topY(s) : botY(s)) - sg * 0.002 * V + sg * v * Fl.h * V * (1 - u * 0.7), zOf(s) - v * Fl.h * V * 0.6); }, th: finTh, zone: (u, v) => B.paint({ part: 'finlet', u, v, ray: 0 }), skin: () => bodyW(s0) });
    }
  }
  // caudal fin: rays fanning back from the end of the peduncle, its outline from their lengths
  {
    const C = T.caudal, len = prof(C.len), sp = C.spread * DEG, z0 = zOf(sEnd) + 0.012 * V;
    const WT = rig.W('Tail');
    finSheet(B, fins, {
      name: 'caudal', rays: C.rays,
      base: (u) => V3(0, yOf(sEnd) + lerp(-HB(sEnd), HT(sEnd), u) * V * 0.9, z0),
      dir: (u, v) => { const t = lerp(-sp, sp, u) * (1 + 0.15 * v); return V3(0, Math.sin(t), -Math.cos(t)); },
      len: (u) => len(u) * V, th: finTh * (C.stiff ? 3 : 1), nv: 6,
      skin: (u, v) => (v < 0.15 ? mixW(bodyW(sEnd - 0.01), WT, 0.5 + v * 3.3) : WT),
    });
  }
  // paired fins: pectorals behind the gill cover, pelvics under the chest (or the belly)
  for (const [F, kind] of [[T.pectoral, 'pec'], [T.pelvic, 'pelv']]) {
    if (!F) continue;
    const lenP = prof(F.len);
    for (const [sd, X] of SIDES) {
      const A0 = flank(F.at[0], F.at[1], sd).p, A1 = flank(F.to[0], F.to[1], sd).p;
      const mid = A0.clone().lerp(A1, 0.5), bone = (kind === 'pec' ? 'Pec' : 'Pelv') + X;
      rig.add(bone, 'Root', mid, mid.clone().add(V3(sd * F.dir[0], F.dir[1], F.dir[2]).normalize().multiplyScalar(lenP(0.4) * V)));
      const WB = rig.W(bone), W0 = bodyW(F.at[0]);
      const d0 = V3(sd * F.dir[0], F.dir[1], F.dir[2]).normalize();
      // rays fan in the plane of the rest direction and the base line, the top ray turned up and back, the bottom one down
      const bl = A1.clone().sub(A0).normalize(), ax = new THREE.Vector3().crossVectors(d0, bl).normalize();
      const fan = [F.fan[0] * DEG, -F.fan[1] * DEG];
      if (F.thread) {
        // (angelfish: the pelvic fins are long trailing threads)
        for (let i = 0; i < F.rays; i++) {
          const k = F.rays > 1 ? i / (F.rays - 1) : 0.5, dir = d0.clone().applyAxisAngle(ax, lerp(fan[0], fan[1], k)), ln = lenP(k) * V;
          const pp = [mid.clone(), mid.clone().addScaledVector(dir, ln * 0.5).add(V3(0, 0, -0.03 * ln)), mid.clone().addScaledVector(dir, ln).add(V3(0, 0, -0.1 * ln))];
          emit(fins, tube(pp, (u) => finTh * (1.6 - u), Math.round(8 * det), 4, { cap1: 'point' }), (u) => B.paint({ part: kind, u: k, v: u, ray: 1 }), (u) => mixW(W0, WB, sstep(0, 0.12, u)));
        }
        continue;
      }
      finSheet(B, fins, {
        name: kind, rays: F.rays, incise: F.incise,
        base: (u) => A0.clone().lerp(A1, u),
        dir: (u, v) => d0.clone().applyAxisAngle(ax, lerp(fan[0], fan[1], u)).add(V3(0, 0, -0.08 * v)).normalize(),
        len: (u) => lenP(u) * V, th: finTh * (F.stiff ? 3 : 1), nv: 5,
        skin: (u, v) => mixW(W0, WB, sstep(0, 0.12, v)),
      });
    }
  }
  // eyes: set into the head, looking out and a little forward
  if (T.eye) {
    const E = T.eye, r = E.r * V;
    for (const [sd, X] of SIDES) {
      const hit = flank(E.s, E.h, sd), look = hit.n.clone().add(V3(0, 0, E.fwd ?? 0.12)).normalize();
      const c = hit.p.clone().addScaledVector(hit.n, -r * (E.inset ?? 0.5));
      rig.add('Eye' + X, 'Head', c, c.clone().addScaledVector(look, r));
      eyeBall(B, c, r, look, rig.W('Eye' + X), E);
    }
  }
  // lionfish: the banded tentacles over the eyes; koi: two pairs of barbels at the mouth
  if (T.tentacles) for (const [sd] of SIDES) {
    const Tn = T.tentacles, b = flank(Tn.s, 0.9, sd).p, n = V3(sd * 0.3, 1, 0.15).normalize();
    sheet(fins, { nu: 2, nv: 4, f: (u, v) => b.clone().add(V3(0, 0, (u - 0.5) * 0.012 * V * (1 - v))).addScaledVector(n, v * Tn.len * V).add(V3(sd * 0.01 * V * v * v, 0, -0.012 * V * v * v)), th: finTh, zone: (u, v) => B.paint({ part: 'tentacle', u, v, ray: 0 }), skin: rig.W('Head') });
  }
  if (T.barbels) for (const [sd] of SIDES) for (const k of [0, 1]) {
    const Bb = T.barbels, a = flank(Bb.s * (k ? 1 : 0.4), M ? M.h + 0.05 : 0, sd).p;
    const ln = Bb.len * V * (k ? 1 : 0.6), d = V3(sd * 0.5, -0.5, k ? -0.4 : 0.3).normalize();
    emit(B.part('body'), tube([a, a.clone().addScaledVector(d, ln * 0.5), a.clone().addScaledVector(d, ln).add(V3(0, -0.15 * ln, 0))], (u) => 0.0045 * V * (1 - 0.7 * u), 6, 5, { cap1: 'point' }), 'lip', rig.W(k ? 'Head' : 'Jaw'));
  }
  // tangs: the caudal spine ("scalpel") folded forward in its groove
  if (T.scalpel) for (const [sd] of SIDES) {
    const Sc = T.scalpel, b = flank(Sc.s, Sc.h, sd);
    sheet(B.part('body'), { nu: 3, nv: 2, f: (u, v) => b.p.clone().addScaledVector(b.n, 0.001 * V + v * 0.004 * V).add(V3(0, (u - 0.5) * 0.006 * V * (1 - v), (v - 0.3) * Sc.len * V)), th: 0.0015 * V, zone: 'marking', skin: bodyW(Sc.s) });
  }
}

/** A fish eye: a lens-shaped ball, the iris round a big pupil, a thin dark rim, set a little into the head. */
function eyeBall(B, c, r, look, W, E) {
  const det = B.det;
  const eb = ellipsoid(c, r, r * (E.tall ?? 1), r * 0.72, look, [0, 1, 0], Math.round(6 * det + 2), 2 * Math.round(6 * det + 2));
  emit(B.part('eyes', { group: 'head' }), eb, (u, a, P) => {
    if (u < 0.55) return 'eyeRim';
    const d = P.clone().sub(c), ax = d.dot(look), rad = Math.sqrt(Math.max(0, d.lengthSq() - ax * ax)) / r;
    if (E.round) return rad < 0.82 ? 'pupil' : 'eyeRim';
    return rad < (E.pupil ?? 0.48) ? 'pupil' : rad < 0.86 ? 'eye' : 'eyeRim';
  }, W);
}

/* ════════════════════════════════════════════════════════════════════════════
 *  RAY PLAN (the manta): the whole disc is one thick sheet — the body thick in the middle, the pectoral fins (the wings)
 *  thinning to pointed tips — with the leading edge swept back and the trailing edge concave, a blunt head carrying
 *  the wide mouth between two cephalic fins, gill slits underneath, a short tail
 * ════════════════════════════════════════════════════════════════════════════ */
function rayBuild(B, S, p, L) {
  const T = S.T, D = T.disc, V = S.V, det = B.det, rig = B.rig, half = 0.5 * V;
  const lead = prof(D.lead), trail = prof(D.trail), thick = prof(D.thick);
  const y0 = 0.05 * V;
  // across the span u (0 the right tip, 1 the left), denser over the body; v from the leading edge back
  const xOf = (u) => { const t = u * 2 - 1; return Math.sign(t) * Math.abs(t) ** 1.25 * half; };
  const XN = (x) => Math.abs(x) / half;
  const mid = (u, v) => {
    const x = xOf(u), X = XN(x);
    return V3(x, y0 - 0.035 * V * X * X + 0.012 * V * Math.sin(Math.PI * v) * (1 - X), lerp(lead(X), trail(X), v) * V);
  };
  rig.add('Root', null, V3(0, y0, 0));
  rig.add('Head', 'Root', V3(0, y0, 0.08 * V), V3(0, y0, lead(0) * V));
  const wingNames = {};
  for (const [sd, X] of SIDES) {
    const n = ['Wing' + X + '1', 'Wing' + X + '2', 'Wing' + X + '3'];
    rig.add(n[0], 'Root', V3(sd * 0.1 * V, y0, 0));
    rig.add(n[1], n[0], V3(sd * 0.22 * V, y0, 0));
    rig.add(n[2], n[1], V3(sd * 0.35 * V, y0, 0), V3(sd * half, y0, 0));
    wingNames[sd] = rig.spec(['Root', ...n], [0, 0.18, 0.42, 0.68], 0.45);
  }
  rig.add('Tail1', 'Root', V3(0, y0, trail(0) * V));
  rig.add('Tail2', 'Tail1', V3(0, y0, (trail(0) - 0.1) * V), V3(0, y0, (trail(0) - T.tail) * V));
  const WH = rig.W('Head');
  const skin = (u, v) => {
    const x = xOf(u), X = XN(x), w = rig.chain(wingNames[x >= 0 ? 1 : -1], X);
    // the head end of the body follows the Head bone
    return X < 0.2 && v < 0.35 ? mixW(w, WH, sstep(0.2, 0.08, X) * sstep(0.35, 0.1, v)) : w;
  };
  // a blunt head (the mouth is its front edge), a lens-shaped section everywhere else
  const th = (u, v) => {
    const X = XN(xOf(u)), blunt = 0.62 * (1 - sstep(0.1, 0.24, X));
    return thick(X) * V * (blunt + (1 - blunt) * Math.sin(Math.PI * clamp(v * 0.94 + 0.03, 0, 1)) ** 0.55);
  };
  sheet(B.part('body'), {
    nu: 2 * Math.round(22 * det), nv: Math.round(14 * det), f: mid, th,
    zone: (u, v, face, P) => {
      const x = xOf(u), X = XN(x), z = lerp(lead(X), trail(X), v);
      if (face === 0) return v < 0.02 && X < 0.17 ? 'mouth' : face === 0 && v > 0.5 ? 'pattern' : 'body';
      return B.paint({ part: X > 0.2 ? 'wing' : 'body', x: x / V, z, top: face > 0, v, P: P || V3(x, y0, z * V) });
    },
    skin,
  });
  // cephalic fins: flaps rolled into horns either side of the mouth (they unroll to funnel food in)
  for (const [sd, X] of SIDES) {
    const cb = V3(sd * 0.095 * V, y0 - 0.004 * V, (lead(0.19) - 0.01) * V);
    rig.add('Ceph' + X, 'Head', cb, cb.clone().add(V3(0, -0.01 * V, T.ceph.len * V)));
    sheet(B.part('body'), {
      nu: 6, nv: 5,
      f: (u, v) => { const t = v * Math.PI * 1.5; return cb.clone().add(V3(sd * (T.ceph.w * V * (1 - Math.cos(t)) * 0.5), -T.ceph.w * V * 0.5 * Math.sin(t) - 0.012 * V * u, u * T.ceph.len * V * (1 - 0.12 * v))); },
      th: 0.005 * V, zone: (u, v, face) => (v > 0.6 ? 'belly' : 'body'), skin: (u) => mixW(WH, rig.W('Ceph' + X), sstep(0, 0.25, u)),
    });
    // the eyes look out from the sides of the head, behind the cephalic fins
    const ec = V3(sd * 0.112 * V, y0 + 0.006 * V, (lead(0.22) - 0.035) * V), r = T.eye.r * V;
    rig.add('Eye' + X, 'Head', ec, ec.clone().add(V3(sd * r, 0, 0)));
    eyeBall(B, ec, r, V3(sd, 0.25, 0.25).normalize(), rig.W('Eye' + X), { round: true });
  }
  // the tail: a short whip behind a small dorsal fin
  const tz = trail(0) * V;
  emit(B.part('body'), tube([V3(0, y0, tz + 0.02 * V), V3(0, y0 - 0.004 * V, tz - 0.1 * V), V3(0, y0 - 0.01 * V, tz - T.tail * V)], (u) => 0.013 * V * (1 - 0.85 * u), Math.round(10 * det), 6, { cap1: 'point' }), 'body', (u) => (u < 0.3 ? rig.W('Tail1') : rig.W('Tail2')));
  sheet(B.part('body'), { nu: 3, nv: 2, f: (u, v) => V3(0, y0 + 0.028 * V + v * 0.03 * V * (1 - u), tz + 0.03 * V - u * 0.05 * V - v * 0.02 * V), th: 0.004 * V, zone: 'body', skin: rig.W('Tail1') });
  // pelvic fins: small lobes either side of the tail's root
  for (const [sd] of SIDES) sheet(B.part('body'), { nu: 3, nv: 2, f: (u, v) => V3(sd * (0.02 + 0.03 * v) * V, y0 - 0.012 * V, tz + (0.03 - 0.06 * u) * V - v * 0.01 * V), th: 0.006 * V, zone: 'belly', skin: rig.W('Tail1') });
  L.g = null;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  SEAHORSE PLAN: upright; the trunk and tail one ringed loft (seven-sided trunk, four-sided tail) curling forward at
 *  the bottom; the head bent forward on the neck with a tubular snout and a coronet
 * ════════════════════════════════════════════════════════════════════════════ */
function horseBuild(B, S, p, L) {
  const T = S.T, V = S.V, det = B.det, rig = B.rig;
  // centre line: from the top of the trunk (neck) down the gently bowed belly-forward trunk, then the tail curling
  // forward under it in a tightening spiral
  const D = T.depth * V, Wd = T.width * V, trunkL = T.trunk * V, tailL = T.tailLen * V;
  const neck = V3(0, 0.78 * V, -0.04 * V);
  const spine = [];
  for (let i = 0; i <= 12; i++) { const k = i / 12; spine.push(V3(0, neck.y - k * trunkL, neck.z + 0.05 * V * Math.sin(Math.PI * k) - 0.015 * V * k)); }
  // the tail: its heading turns ever faster toward the front and up, a tightening spiral
  let at0 = spine[spine.length - 1].clone();
  const steps = 36, da = tailL / steps;
  for (let i = 1; i <= steps; i++) { const th = 0.1 + 1.72 * Math.PI * (i / steps) ** 2.1; at0 = at0.clone().add(V3(0, -Math.cos(th) * da, Math.sin(th) * da)); spine.push(at0); }
  const curve = makePath(spine);
  const tTrunk = trunkL / (trunkL + tailL);
  const girth = prof([[0, 0.55], [0.06, 0.85], [0.2, 1], [tTrunk * 0.85, 0.9], [tTrunk, 0.62], [tTrunk + 0.12, 0.42], [0.75, 0.22], [1, 0.06]]);
  const sides = (u) => (u < tTrunk ? 7 : 4);
  // (rows enough for the rings: about four to each)
  const ringK = (u) => fract1(u * (u < tTrunk ? T.rings / tTrunk : T.tailRings / (1 - tTrunk)));
  const g = loft({
    curve, seg: Math.round(170 * det), rad: 2 * Math.round(10 * det + 4), up: [0, 0, 1],
    w: (u) => girth(u) * Wd * 0.5, ht: (u) => girth(u) * D * 0.5 * (u < tTrunk ? 1.15 : 1), hb: (u) => girth(u) * D * 0.5, nt: (u) => (u < tTrunk ? 2.2 : 3), nb: (u) => (u < tTrunk ? 2.4 : 3),
    // bony ridges: the trunk's seven, the tail's four, raised along the ring corners
    // a knob where each ring crosses a ridge
    bump: (u, a) => { const ridge = Math.max(0, Math.cos(a * sides(u))) ** 6; return ridge * (0.06 + 0.09 * Math.max(0, Math.cos(TAU * ringK(u))) ** 6); },
    cap0: { type: 'round', len: 0.5, n: 3 }, cap1: { type: 'round', len: 0.8, n: 2 }, bend: 0.5,
  });
  rig.add('Root', null, curve.getPointAt(0.18));
  const tailN = 9, tailNames = [];
  for (let i = 0; i < tailN; i++) {
    const u = lerp(tTrunk * 0.92, 0.96, i / tailN), name = 'Tail' + (i + 1);
    rig.add(name, i ? tailNames[i - 1] : 'Root', curve.getPointAt(u));
    tailNames.push(name);
  }
  const spec = rig.spec(['Root', ...tailNames], [0, ...tailNames.map((_, i) => lerp(tTrunk * 0.92, 0.96, i / tailN))], 0.45);
  const ringAt = (u) => { const f = ringK(u); return Math.abs(f - 0.5); };
  emit(B.part('body'), g, (u, a, P) => B.paint({ part: 'body', u, a, P, ring: ringAt(u) }), (u) => rig.chain(spec, u));
  // head: bent forward from the neck; the skull, then a tubular snout ending in a small upturned mouth
  const H = T.head * V, hb = neck.clone().add(V3(0, 0.01 * V, 0.02 * V));
  rig.add('Neck', 'Root', neck.clone().add(V3(0, -0.04 * V, 0)));
  rig.add('Head', 'Neck', hb, hb.clone().add(V3(0, -0.2 * H, H)));
  const hd = V3(0, -0.25, 1).normalize();
  const at = (k, up = 0) => hb.clone().addScaledVector(hd, k * H).add(V3(0, up * H, 0));
  // [k along the head from the occiput, half-width, top, bottom, rise] × head length: deepest over the gill cover, the
  // snout a slender tube 0.45 of the head long, flaring a little at the mouth
  const sk = [[0, 0.15, 0.2, 0.2, 0.0], [0.12, 0.19, 0.29, 0.26, 0.02], [0.3, 0.17, 0.24, 0.21, 0.0], [0.47, 0.085, 0.1, 0.095, -0.05], [0.72, 0.06, 0.066, 0.064, -0.065], [0.95, 0.066, 0.072, 0.068, -0.065], [1, 0.058, 0.06, 0.058, -0.065]];
  const hp = sk.map(k => at(k[0], k[4])), hc = makePath(hp), hku = knotUs(hc, hp.length);
  const hg = loft({ curve: hc, seg: Math.round(26 * det), rad: 2 * Math.round(9 * det + 3), up: [0, 1, 0], w: prof(sk.map((k, i) => [hku[i], k[1] * H])), ht: prof(sk.map((k, i) => [hku[i], k[2] * H])), hb: prof(sk.map((k, i) => [hku[i], k[3] * H])),
    cap0: { type: 'round', len: 0.8, n: 3 }, cap1: { type: 'flat' }, bend: 0.4, bump: (u, a) => 0.05 * Math.max(0, Math.cos(a * 4)) ** 8 * (u < 0.5 ? 1 : 0) });
  emit(B.part('head', { group: 'head' }), hg, (u, a, P) => (u > 0.97 ? 'mouth' : B.paint({ part: 'head', u, a, P })), rig.W('Head'));
  // coronet: a low crown of rounded knobs on top of the head (H. kuda's is small and smooth)
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * TAU, b = at(0.12, 0.3).add(V3(Math.cos(t) * 0.06 * H, 0, Math.sin(t) * 0.06 * H));
    emit(B.part('head'), tube([b.clone().add(V3(0, -0.05 * H, 0)), b.clone().add(V3(0, (i === 0 ? 0.09 : 0.06) * H, 0))], (u) => 0.04 * H * (1 - 0.4 * u), 2, 6, { cap1: { type: 'round', len: 1, n: 2 } }), (u, a, P) => B.paint({ part: 'head', u, a, P }), rig.W('Head'));
  }
  // eyes on bony sockets, turning independently
  for (const [sd, X] of SIDES) {
    const c = at(0.24, 0.06).add(V3(sd * 0.22 * H, 0, 0)), r = 0.085 * H, look = V3(sd, 0.15, 0.25).normalize();
    rig.add('Eye' + X, 'Head', c, c.clone().addScaledVector(look, r));
    eyeBall(B, c, r, look, rig.W('Eye' + X), { pupil: 0.42 });
    // pectoral fins: small fans behind the head
    const pb = neck.clone().add(V3(sd * 0.45 * Wd, -0.02 * V, -0.01 * V));
    rig.add('Pec' + X, 'Neck', pb, pb.clone().add(V3(sd * 0.05 * V, 0, -0.02 * V)));
    finSheet(B, B.part('fins', { film: true, group: 'fins' }), { name: 'pec', rays: 12, base: (u) => pb.clone().add(V3(0, (0.5 - u) * 0.024 * V, 0)), dir: (u) => V3(sd * 0.6, (0.5 - u) * 0.9, -0.8).normalize(), len: (u) => 0.032 * V * (0.6 + 0.4 * Math.sin(Math.PI * u)), th: 0.0005 * V, skin: rig.W('Pec' + X) });
  }
  // dorsal fin: on the back where the trunk meets the tail, the one that drives the seahorse
  const db = curve.getPointAt(tTrunk * 0.84), de = curve.getPointAt(tTrunk * 1.02);
  rig.add('Dorsal', 'Root', db.clone().lerp(de, 0.5).add(V3(0, 0, -0.03 * V)), db.clone().lerp(de, 0.5).add(V3(0, 0, -0.09 * V)));
  // (its rays rise up and back from a base along the back, the fin about as tall as the trunk is deep)
  finSheet(B, B.part('fins', { film: true, group: 'fins' }), { name: 'dorsal', rays: 17, base: (u) => db.clone().lerp(de, u).add(V3(0, 0, -0.045 * V)), dir: (u) => V3(0, 0.55 + 0.25 * (1 - u), -0.8).normalize(), len: (u) => 0.06 * V * (0.7 + 0.3 * Math.sin(Math.PI * u)), th: 0.0005 * V, skin: (u, v) => mixW(rig.chain(spec, tTrunk * 0.9), rig.W('Dorsal'), sstep(0, 0.3, v)) });
  L.g = g; L.tailNames = tailNames;
}
const fract1 = (x) => x - Math.floor(x);

/* ════════════════════════════════════════════════════════════════════════════
 *  CLIPS — samples are local rotations [x, y, z] (degrees; rest bones carry identity rotation, so these are world axes
 *  at rest). The swimming wave: the centre line x(σ) = A·env(σ)·sin(φ − 2πσ/λ); each bone takes the heading of its
 *  stretch of the body, less its parent's.
 * ════════════════════════════════════════════════════════════════════════════ */
function motionInfo(S, rig, L) {
  const info = {
    V: S.V, S, plan: S.plan, L, bones: rig.list.map(e => e.name), has: Object.fromEntries(rig.list.map(e => [e.name, true])),
    rest: Object.fromEntries(rig.list.map(e => [e.name, (e.parent ? e.head.clone().sub(e.parent.head) : e.head.clone()).toArray()])),
    parent: Object.fromEntries(rig.list.map(e => [e.name, e.parent ? e.parent.name : null])),
    headV: Object.fromEntries(rig.list.map(e => [e.name, e.head.clone()])), moving: ['Root'], scaled: [],
  };
  // how far (degrees) each paired fin can fold back from its rest spread before it lies against the body
  const T = S.T, back = (F) => (F ? Math.atan2(F.dir[0], -F.dir[2]) / DEG - 5 : 0);
  info.flush = { pec: back(T.pectoral), pelv: back(T.pelvic) };
  return info;
}

/** body wave into sample smp: amplitude A (× V) at the tail tip, wavelength lam (× V), phase ph, envelope env */
function bodyWave(info, smp, ph, A, lam, env) {
  const st = info.L.st, k = TAU / lam;
  const x = (s) => A * env(s) * Math.sin(ph - k * s);
  const yaw = (a, b) => -Math.atan2(x(b) - x(a), b - a) / DEG;
  const segs = [['Root', st.root, st.spine[0]], ['Spine1', st.spine[0], st.spine[1]], ['Spine2', st.spine[1], st.spine[2]], ['Spine3', st.spine[2], st.spine[3]], ['Spine4', st.spine[3], st.tail], ['Tail', st.tail, 1]];
  let prev = 0;
  for (const [b, a, c] of segs) { const y = yaw(a, c); addRot(smp, b, [0, y - prev, 0]); prev = y; }
  const rootYaw = yaw(st.root, st.spine[0]);
  addRot(smp, 'Head', [0, yaw(0, st.head) - rootYaw, 0]);
  // the body's centre sways across the line of travel
  addPos(smp, 'Root', [x(st.root) * info.V, 0, 0]);
}
/** adds an offset to bone b's position in sample s */
const addPos = (s, b, d) => { const v = s[b]; if (!v) s[b] = { r: [0, 0, 0], p: d.slice() }; else if (Array.isArray(v)) s[b] = { r: v, p: d.slice() }; else if (!v.p) v.p = d.slice(); else { v.p[0] += d[0]; v.p[1] += d[1]; v.p[2] += d[2]; } };

/**
 * Paired fin poses: yaw folds a fin back toward the body (+ for the left one, never past lying flush against it: see
 * info.flush), roll lifts it. `pec` may be a function of the side.
 */
function pairedFins(info, smp, o) {
  const fl = info.flush || { pec: 30, pelv: 20 };
  for (const [sd, X] of SIDES) {
    const pec = typeof o.pec === 'function' ? o.pec(sd) : o.pec ?? 0, roll = typeof o.pecRoll === 'function' ? o.pecRoll(sd) : o.pecRoll ?? 0;
    if (info.has['Pec' + X]) addRot(smp, 'Pec' + X, [o.pecPitch ?? 0, sd * clamp(pec, -70, fl.pec), sd * roll]);
    if (info.has['Pelv' + X]) addRot(smp, 'Pelv' + X, [0, sd * clamp(o.pelv ?? 0, -40, fl.pelv), sd * (o.pelvRoll ?? 0)]);
  }
}

function fishSample(info, name, u) {
  const S = info.S, T = S.T, Sw = T.swim, Id = T.idle || {}, s = {};
  const ph = TAU * u, cruise = !!Id.cruise;
  const breathe = (n, k = 1) => { const b = 0.5 - 0.5 * Math.cos(n * ph); if (info.has.Jaw) addRot(s, 'Jaw', [k * (cruise ? 4 + 2 * b : 6 * b), 0, 0]); };
  if (name === 'swim') {
    bodyWave(info, s, ph, Sw.amp, Sw.lambda, Sw.env);
    if (Sw.fins === 'row') {
      // labriform: the pectorals row (forward and out, then back flat against the body), the tail helps
      pairedFins(info, s, { pec: (sd) => 4 - 38 * Math.sin(ph + (sd > 0 ? 0 : 0.15)), pecRoll: (sd) => 12 * Math.cos(ph + (sd > 0 ? 0 : 0.15)), pelv: 90 });
    } else if (Sw.fins === 'spread') pairedFins(info, s, { pec: 8 + 6 * Math.sin(ph), pelv: 10 });
    else if (Sw.fins === 'shark') pairedFins(info, s, { pecRoll: 2 * Math.sin(ph) });
    else pairedFins(info, s, { pec: 90, pelv: 90 });
    breathe(2, 0.6);
    return s;
  }
  if (name === 'idle') {
    // 4 s: hovering on sculling pectorals (sharks and tunas keep cruising), breathing five times, eyes glancing
    if (cruise) { bodyWave(info, s, 2 * ph, Sw.amp * 0.55, Sw.lambda, Sw.env); pairedFins(info, s, { pecRoll: 3 * Math.sin(ph) }); breathe(5, 0.5); }
    else {
      bodyWave(info, s, 2 * ph, Sw.amp * 0.12, Sw.lambda, Sw.env);
      const A = Id.scullAmp ?? 25, sync = Id.scull === 'sync';
      // the pectorals scull about a slightly spread position, alternately (or together, slowly, for the lionfish's fans)
      const pec = (sd) => -6 + A * Math.sin(sync ? 2 * ph : 8 * ph + (sd > 0 ? 0 : Math.PI));
      pairedFins(info, s, { pec, pecRoll: (sd) => (sync ? 4 * Math.sin(4 * ph) : 8 * Math.cos(8 * ph + (sd > 0 ? 0 : Math.PI))), pelv: 6 * Math.sin(4 * ph) });
      breathe(5);
      addRot(s, 'Root', [1.5 * Math.sin(ph), 0, 1.2 * Math.sin(2 * ph)]);
      addPos(s, 'Root', [0, 0.01 * info.V * Math.sin(ph), 0]);
    }
    for (const [sd, X] of SIDES) if (info.has['Eye' + X]) addRot(s, 'Eye' + X, [0, 10 * sstep(0.3, 0.36, u) * (1 - sstep(0.6, 0.66, u)) * (sd > 0 ? 1 : 0.6), 0]);
    return s;
  }
  if (name === 'alert') {
    // braced: fins spread wide, a quick trembling scull, the body held a little curved
    bodyWave(info, s, 0.6, Sw.amp * 0.4, Sw.lambda * 1.5, Sw.env);
    pairedFins(info, s, { pec: cruise ? 0 : -18 + 6 * Math.sin(12 * ph), pecRoll: cruise ? 0 : 10, pelv: -10 });
    breathe(6, 1.2);
    return s;
  }
  if (name === 'peck') {
    // a feeding snap: a lunge, the jaw dropping and the mouth sucking in, then back
    const k = Math.sin(Math.PI * clamp(u / 0.7, 0, 1)) ** 2, open = sstep(0.15, 0.32, u) * (1 - sstep(0.4, 0.6, u));
    if (info.has.Jaw) addRot(s, 'Jaw', [(cruise ? 32 : 24) * open, 0, 0]);
    addRot(s, 'Root', [cruise ? -6 * open : 8 * k, 0, 0]);
    addPos(s, 'Root', [0, 0, 0.12 * info.V * k]);
    addRot(s, 'Head', [cruise ? -10 * open : 0, 0, 0]);
    bodyWave(info, s, ph * 2, Sw.amp * 0.3 * k, Sw.lambda, Sw.env);
    pairedFins(info, s, { pec: cruise ? 0 : -25 * k });
    return s;
  }
  return s;
}

function raySample(info, name, u) {
  const S = info.S, T = S.T, s = {}, ph = TAU * u;
  const beat = (A, phase, twist) => {
    for (const [sd, X] of SIDES) for (let i = 1; i <= 3; i++) {
      // a wave out along the wing: each joint lags the one inside it, the outer wing twisting nose-down on the downstroke
      const a = A * (i === 1 ? 0.45 : i === 2 ? 0.55 : 0.6) * Math.sin(phase - i * 0.55);
      addRot(s, 'Wing' + X + i, [twist * (i - 1) * Math.cos(phase - i * 0.55), 0, sd * a]);
    }
  };
  if (name === 'swim') { beat(T.swim.amp, ph, 6); addRot(s, 'Root', [3 * Math.cos(ph), 0, 0]); addPos(s, 'Root', [0, -0.012 * info.V * Math.sin(ph), 0]); addRot(s, 'Tail1', [0, 4 * Math.sin(ph), 0]); }
  else if (name === 'idle') { beat(T.swim.amp * 0.45, ph, 4); addRot(s, 'Root', [1.5 * Math.cos(ph), 2 * Math.sin(ph), 0]); addPos(s, 'Root', [0, -0.006 * info.V * Math.sin(ph), 0]); addRot(s, 'Tail1', [0, 6 * Math.sin(ph), 0]); for (const [sd, X] of SIDES) addRot(s, 'Ceph' + X, [0, sd * 6 * Math.sin(2 * ph), 0]); }
  else if (name === 'alert') { beat(T.swim.amp * 0.9, ph * 2, 8); addRot(s, 'Root', [-6, 0, 0]); }
  else if (name === 'peck') {
    // filter feeding: the cephalic fins unroll and funnel water into the open mouth while the manta glides
    const k = Math.sin(Math.PI * u) ** 2;
    for (const [sd, X] of SIDES) addRot(s, 'Ceph' + X, [-25 * k, sd * -20 * k, sd * 30 * k]);
    beat(T.swim.amp * 0.25, ph, 2);
  }
  return s;
}

function horseSample(info, name, u) {
  const s = {}, ph = TAU * u, tails = info.L.tailNames;
  const flutter = (n, A) => { addRot(s, 'Dorsal', [0, A * Math.sin(n * ph), 0]); for (const [sd, X] of SIDES) addRot(s, 'Pec' + X, [0, sd * A * 0.8 * Math.sin(n * ph + (sd > 0 ? 0 : 1)), 0]); };
  // (+ uncurls the tail, − grips tighter)
  const curl = (k) => tails.forEach((t, i) => addRot(s, t, [k * (0.4 + i * 0.12), 0, 0]));
  if (name === 'idle') {
    flutter(16, 14); curl(2 * Math.sin(ph));
    addRot(s, 'Neck', [3 * Math.sin(2 * ph), 0, 0]); addRot(s, 'Head', [2 * Math.sin(2 * ph + 1), 0, 0]);
    // each eye turns on its own
    addRot(s, 'EyeL', [0, 14 * Math.sin(ph), 4 * Math.sin(3 * ph)]); addRot(s, 'EyeR', [0, -12 * Math.sin(2 * ph + 1), 5 * Math.cos(ph)]);
    addRot(s, 'Root', [2 * Math.sin(ph), 3 * Math.sin(ph), 0]); addPos(s, 'Root', [0, 0.008 * info.V * Math.sin(ph), 0]);
  } else if (name === 'swim') {
    // upright, pushed along by the dorsal fin's fast ripple, the tail half uncurled and trailing
    flutter(24, 20); curl(14 + 3 * Math.sin(2 * ph));
    addRot(s, 'Root', [-12 + 2 * Math.sin(2 * ph), 0, 0]); addPos(s, 'Root', [0, 0.01 * info.V * Math.sin(2 * ph), 0]);
  } else if (name === 'alert') { flutter(30, 10); curl(-6); addRot(s, 'Neck', [-8, 0, 0]); addRot(s, 'EyeL', [0, 18, 0]); addRot(s, 'EyeR', [0, -18, 0]); }
  else if (name === 'peck') {
    // the snick: the head flicks up to bring the snout under the prey, faster than the eye can follow
    const k = sstep(0.3, 0.38, u) * (1 - sstep(0.5, 0.85, u));
    addRot(s, 'Head', [-28 * k, 0, 0]); addRot(s, 'Neck', [-6 * k, 0, 0]); flutter(16, 8);
  }
  return s;
}

const CLIPS = { idle: [4, 97, true], alert: [3, 73, true], peck: [1.2, 37, false] };
function clipsFor(info) {
  const S = info.S, T = S.T, out = [];
  const sample = S.plan === 'ray' ? raySample : S.plan === 'seahorse' ? horseSample : fishSample;
  const scaleT = Math.sqrt(S.V / S.length);
  const dur = T.swim.period * scaleT, stride = T.swim.stride * S.V * (S.plan === 'ray' ? 1 : 1);
  const swim = bakeClip(info, 'swim', dur, S.plan === 'ray' ? 49 : 41, (u) => sample(info, 'swim', u), true);
  swim.userData = { loop: true, gait: 'swim', stride, speed: stride / dur, hipH: info.depth };
  out.push(swim);
  for (const [n, [d, f, loop]] of Object.entries(CLIPS)) out.push(bakeClip(info, n, d * (n === 'idle' && S.plan === 'ray' ? 1.5 : 1), f, (u) => sample(info, n, u), loop));
  return out;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  MODULE
 * ════════════════════════════════════════════════════════════════════════════ */
const PLANS = { fish: fishBuild, ray: rayBuild, seahorse: horseBuild };
const SPECIES_KEYS = Object.keys(SPECIES);
export const COLORWAYS = colorwaysFor(BASE);
export const presets = COLORWAYS;
export const species = Object.fromEntries(SPECIES_KEYS.map(k => [k, SPECIES[k].label]));
export const POSES = ['stand', 'idle', 'swim', 'alert', 'peck'];

export const params = withZones({
  species: { type: 'choice', default: 'clownfish', options: SPECIES_KEYS, label: 'Species', affects: 'geometry', describe: `Species preset (${SPECIES_KEYS.length} fishes).` },
  colorway: { type: 'choice', default: 'natural', options: COLORWAY_KEYS, label: 'Colourway', affects: 'colors', describe: 'Role-aware transform of the species palette.' },
  detail: { type: 'choice', default: 'standard', options: Object.keys(DETAIL), label: 'Detail', affects: 'geometry', describe: 'Loft resolution (draft / standard / high).' },
  rigMode: { type: 'choice', default: 'skinned', options: ['skinned', 'static'], label: 'Rig mode', affects: 'geometry', describe: 'Skinned meshes with a skeleton, or pose baked into static geometry.' },
  pose: { type: 'choice', default: 'stand', options: POSES, label: 'Pose', affects: 'geometry', describe: 'Rest pose or a frozen frame of a clip.' },
  posePhase: { type: 'range', default: 0.25, min: 0, max: 1, step: 0.01, label: 'Pose phase', affects: 'geometry', describe: 'Clip phase used for the frozen pose.' },
  size: { type: 'range', default: 1, min: 0.3, max: 1.6, step: 0.01, label: 'Size', affects: 'geometry', describe: 'Scale of the species\' typical adult length.' },
  seed: { type: 'range', default: 7, min: 1, max: 999, step: 1, label: 'Variation seed', affects: 'colors', describe: 'Seed for spots, patches and mottling.' },
  coat: { type: 'toggle', default: true, label: 'Painted skin', affects: 'colors', describe: 'Paint markings, scales and fin rays into a texture; off: one colour per mesh face.' },
  coatGrain: { type: 'range', default: 0.04, min: 0, max: 0.25, step: 0.01, label: 'Skin grain', affects: 'colors', describe: 'Faint tonal variation in the skin (painted skin only).' },
  shading: { type: 'choice', default: 'smooth', options: ['smooth', 'flat'], label: 'Shading', affects: 'geometry', describe: 'Smooth, rounded shading or flat low-poly facets.' },
  hide: { type: 'text', default: '', label: 'Hide parts', affects: 'geometry', describe: 'Comma list of detachable parts to omit (see `detach`).' },
  mergeForProduction: { type: 'toggle', default: false, label: 'Merge for Production', affects: 'geometry', describe: 'One mesh per material (1-2 draw calls) instead of one selectable mesh per anatomical part.' },
}, ZONE_LABELS, BASE);

export const rig = {
  Spine2: { axis: 'y', range: [-15, 15], describe: 'body bend' }, Tail: { axis: 'y', range: [-30, 30], describe: 'tail fin sweep' },
  Head: { axis: 'y', range: [-10, 10], describe: 'head turn' }, Jaw: { axis: 'x', range: [0, 30], describe: 'mouth open' },
  PecL: { axis: 'y', range: [-40, 50], describe: 'pectoral fin' },
};
export const detach = ['fins', 'eyes', 'head', 'wings'];
export const night = {};

const RIGS = new WeakMap();

export function createAsset(input = {}) {
  const p = normalize(input);
  const base = SPECIES[p.species] || SPECIES[SPECIES_KEYS[0]];
  const S = { ...base, V: base.length * p.size, seed: p.seed };
  // (`detailK`, a detail factor below draft, builds the light fish of schools)
  const det = p.detailK ?? DETAIL[p.detail] ?? 1;
  const rigB = new Rig(), parts = [], byName = new Map();
  const coatOn = p.coat !== false;
  const paint = (o) => {
    // (fin faces are coloured without a point: their painter gets the fin's root)
    const P = o.P || (o.P = V3());
    o.n = (f, k = 0) => fbm(P.x * f / S.V + k * 3.1, P.y * f / S.V, P.z * f / S.V, S.seed + k, 2) - 0.5;
    return S.paint(o) ?? 'body';
  };
  const B = { det, rig: rigB, parts, paint,
    part(name, opt = {}) { if (!byName.has(name)) { const pt = new Part(name, opt); pt.coat = coatOn && !pt.glass; byName.set(name, pt); parts.push(pt); } return byName.get(name); } };
  const L = {};
  PLANS[S.plan](B, S, p, L);
  // the lowest point at rest sits on y = 0
  let minY = Infinity;
  for (const pt of parts) for (let i = 1; i < pt.p.length; i += 3) minY = Math.min(minY, pt.p[i]);
  for (const pt of parts) for (let i = 1; i < pt.p.length; i += 3) pt.p[i] -= minY;
  for (const e of rigB.list) { e.head.y -= minY; if (e.tail) e.tail.y -= minY; if (!e.parent) e.bone.position.y -= minY; }

  const hidden = new Set(String(p.hide || '').split(',').map(s => s.trim()).filter(Boolean));
  const build = { rig: rigB, parts: parts.filter(pt => !hidden.has(pt.name) && !hidden.has(pt.group)) };
  const zones = zonesFor(p.colorway, p, S.palette);
  const info = motionInfo(S, rigB, L);
  let maxY = 0; for (const pt of parts) for (let i = 1; i < pt.p.length; i += 3) maxY = Math.max(maxY, pt.p[i]);
  info.depth = Math.max(1e-3, maxY);
  const pose = p.pose !== 'stand' ? sampleFor(info, p.pose, p.posePhase) : null;
  const T = S.T, alpha = (z) => (z === 'fin' ? T.finAlpha ?? 0.7 : z === 'ray' ? Math.min(1, (T.finAlpha ?? 0.7) + 0.3) : 0.96);
  const coat = { res: COAT_RES[p.detail] ?? COAT_RES.standard, grain: p.coatGrain, grainOf: (z) => ZONE_ROLES[z] === 'body', smooth: p.shading !== 'flat', ref: S.V * 1.1, gloss: T.gloss ?? 0.55, alphaOf: alpha,
    // (the scales it wears in the realistic look: as large as it is long, and none on a shark, a ray, a seahorse or the small fish of schools)
    wear: S.skin === null || p.detailK ? null : { id: 'silver-fish-scales', scale: clamp(S.length * 1.6, 0.1, 3) } };
  const { root, skeleton } = finish(build, { name: `fish-${p.species}`, merge: p.mergeForProduction, skinned: p.rigMode === 'skinned', zones, pose, coat: coatOn || coat.smooth ? coat : null });
  let tris = 0; root.traverse(m => { if (m.isMesh) tris += m.geometry.attributes.position.count / 3; });
  root.userData = {
    species: p.species, label: S.label, params: p, dimensions: measure(root), triangles: tris, zones: Object.fromEntries(Object.entries(zones).map(([k, v]) => [k, hexStr(v)])),
    bones: info.bones, parts: build.parts.map(pt => pt.name), plan: S.plan,
  };
  RIGS.set(root, { rig: rigB, info, skeleton });
  return root;
}

const SAMPLERS = { fish: fishSample, ray: raySample, seahorse: horseSample };
function sampleFor(info, name, u) {
  return SAMPLERS[info.plan](info, name, u);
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

/**
 * A static fish for schools: the species at rest, `length` metres long (its typical length if omitted), as one geometry
 * (body and fins together) and its painted material, facing +Z with its centre on the origin.
 */
export function schoolBody(speciesKey, length = 0) {
  const S = SPECIES[speciesKey] || SPECIES[SPECIES_KEYS[0]], size = length > 0 ? clamp(length / S.length, 0.3, 1.6) : 1;
  const asset = createAsset({ species: speciesKey, size, detail: 'draft', detailK: 0.32, rigMode: 'static', mergeForProduction: true });
  const meshes = []; asset.traverse(m => { if (m.isMesh) meshes.push(m); });
  const geos = meshes.map(m => { const g = m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) g.deleteAttribute(k); return g; });
  const geometry = mergeGeometries(geos, false);
  geos.forEach(g => g.dispose());
  geometry.computeBoundingBox();
  const c = geometry.boundingBox.getCenter(V3());
  geometry.translate(-c.x, -c.y, -c.z);
  geometry.computeBoundingSphere();
  const solid = meshes.find(m => m.name === 'solid') || meshes[0];
  const material = solid.material.clone();
  material.side = THREE.DoubleSide;
  return { geometry, material, length: S.length * size };
}

/**
 * Bends every instance of a school with a travelling wave (vertex shader): the body swings more toward the tail, each
 * fish on its own phase (from its instance number). Returns the uniforms; set uniforms.uTime.value each frame.
 */
export function swimWave(material, length, o = {}) {
  const uniforms = { uTime: { value: 0 }, uLen: { value: length }, uAmp: { value: o.amp ?? 0.08 }, uFreq: { value: o.freq ?? 8 } };
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(material, sh, r);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'uniform float uTime, uLen, uAmp, uFreq;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    {
      float k = clamp(0.5 - transformed.z / uLen, 0.0, 1.0);
      float env = (0.02 - 0.08 * k + 0.16 * k * k) / 0.1;
      #ifdef USE_INSTANCING
        float ph = float(gl_InstanceID) * 2.39996;
      #else
        float ph = 0.0;
      #endif
      transformed.x += uAmp * uLen * env * sin(uTime * uFreq + ph - k * 6.2832 / 0.95);
    }`);
  };
  const key = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : () => '';
  material.customProgramCacheKey = () => key() + '|swim-wave';
  return uniforms;
}

export default createAsset;
