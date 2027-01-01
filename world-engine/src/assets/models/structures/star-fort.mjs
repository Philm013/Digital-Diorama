/*
 * A star fort, after the Castillo de San Marcos in St. Augustine: four bastions round a square court, sloping walls of
 * shell stone with a moulding round their top, a gun deck behind a parapet, vaulted rooms and a ramp in the court, a gate
 * with a portcullis that rolls aside, sentry turrets on the points and a bell tower. With its moat, a wall holds the far
 * side of the ditch and a bank of earth slopes away from it; y = 0 is then the floor of the ditch, otherwise the ground at
 * the foot of the walls. The gate faces +z. A turret or the bell tower also stands by itself.
 *
 * License: MIT. The plan of the fort and of its turrets: CC0.
 */
import * as THREE from 'three';
import { addBeam, addCylinder, addExtrusion, addLathe, addWire, as, assemble, bindPart, box, clipTo, core, facetFrame, hexOf, insetPoly, MAT, METAL, moved, NOW, openingPoly, place, prism, rectPoly, ring, rng, round, shade, skin, SMOOTH, span, top } from './kit.mjs';
export { pose } from './kit.mjs';

export const meta = { id: 'star-fort', name: 'Star fort', category: 'Castles', summary: 'A fort of shell stone with four bastions, a gun deck, vaulted rooms round a court, turrets, a bell tower and a dry moat.' };
export const VARIANTS = {
  fort: { label: 'Fort', params: {} },
  moated: { label: 'Fort with its moat', params: { moat: true } },
  turret: { label: 'Sentry turret', params: { type: 'turret' } },
  'bell-tower': { label: 'Bell tower', params: { type: 'bell tower' } },
};
const row = (stone, stone2, plaster, deck, wood, iron, grass, bronze) => ({ stone, stone2, plaster, deck, wood, iron, grass, bronze });
export const COLORWAYS = {
  'shell-stone': row('#d9cfb5', '#c3b595', '#efe8d6', '#c8bb9b', '#6c4d31', '#37373b', '#75824c', '#8a7a3f'),
  whitewashed: row('#f2eee2', '#e2dccb', '#fbf8ef', '#ded6c0', '#7a5836', '#3a3a3e', '#7d8a52', '#95853f'),
  weathered: row('#b9b3a2', '#a19b8a', '#cfcabb', '#a8a190', '#5a4530', '#2f2f33', '#6a7847', '#6f7f5f'),
  sunset: row('#e8c79a', '#cfa67a', '#f6dcb6', '#d8b489', '#7a4c2c', '#3d3630', '#7b7a44', '#8a7a3f'),
  'red-plaster': row('#b6584a', '#9f4a3e', '#e8ded0', '#c8bb9b', '#6c4d31', '#3a3a3e', '#75824c', '#8a7a3f'),
};
const BASE = COLORWAYS['shell-stone'], MADE = { stone: 'stone-lichen', stone2: 'plaster-rough', plaster: 'plaster-lime', deck: 'concrete-old', wood: 'wood-old', iron: 'metal-iron', grass: 'grass-meadow', bronze: 'metal-bronze' };
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
const metres = (value, min, max, label, describe, step = 0.1) => ({ type: 'range', default: value, min, max, step, unit: 'm', label, affects: 'geometry', describe });
const yes = (value, label, describe) => ({ type: 'toggle', default: value, label, affects: 'geometry', describe });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  type: { type: 'choice', default: 'fort', options: ['fort', 'turret', 'bell tower'], label: 'Type', affects: 'geometry', describe: 'The whole fort, or one of its turrets by itself.' },
  colorway: { type: 'choice', default: 'shell-stone', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Bare stone, or plastered and painted as the fort was at first.' },
  court: metres(30.5, 22, 42, 'Court', 'Length of each side of the court.', 0.5),
  wallHeight: metres(10, 6.5, 14, 'Wall height', 'From the ground to the gun deck.'),
  wallThickness: metres(4.3, 3, 6.4, 'Wall thickness', 'At the foot of the walls.'),
  slope: { type: 'range', default: 0.16, min: 0, max: 0.3, step: 0.01, label: 'Slope of the walls', affects: 'geometry', describe: 'How far the walls lean back with each metre they rise.' },
  bastions: metres(17, 11, 26, 'Bastions', 'How far the points stand out from the corners.', 0.5),
  parapet: metres(1.7, 0.9, 2.6, 'Parapet', 'Its height above the gun deck.'),
  rooms: { type: 'range', default: 5, min: 3, max: 7, step: 1, label: 'Rooms', affects: 'geometry', describe: 'Vaulted rooms along a side of the court.' },
  embrasures: yes(true, 'Embrasures', 'Openings in the parapet for the guns.'),
  turrets: yes(true, 'Turrets', 'Sentry turrets on three points and a bell tower on the fourth.'),
  ramp: yes(true, 'Ramp', 'From the court up to the gun deck.'),
  moat: yes(false, 'Moat', 'A ditch round the walls, with a bank of earth beyond it and a bridge to the gate.'),
  moatWidth: metres(12.8, 8, 20, 'Width of the moat', 'From the walls to its far side.', 0.2),
  water: yes(false, 'Water in the moat', 'Lets the tide into the ditch.'),
  drawbridge: yes(false, 'Drawbridge up', 'Closes the way over the moat.'),
  damage: { type: 'range', default: 0.12, min: 0, max: 1, step: 0.02, label: 'Damage', affects: 'geometry', describe: 'Broken parapet and the marks of cannonballs.' },
  seed: { type: 'range', default: 2, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Variation of the stones.' },
  stone: zone('stone', 'Stone'), plaster: zone('plaster', 'Plaster'), wood: zone('wood', 'Timber'), grass: zone('grass', 'Grass'),
};
const ALONE = ['mergeForProduction', 'type', 'colorway', 'damage', 'seed', 'stone', 'plaster', 'wood'], DITCH = ['moatWidth', 'water', 'drawbridge'];
export const getRelevantParams = (v = {}) => Object.keys(params).filter((k) => ((v.type ?? 'fort') === 'fort' ? v.moat || !DITCH.includes(k) : ALONE.includes(k)));
export const rig = {
  doorL: { axis: 'y', range: [0, -96], mode: 'rotate', describe: 'Left leaf of the gate' },
  doorR: { axis: 'y', range: [0, 96], mode: 'rotate', describe: 'Right leaf of the gate' },
  portcullis: { axis: 'x', range: [0, 4.7], mode: 'slide', describe: 'Iron grille that rolls aside into the wall' },
  bell: { axis: 'z', range: [-9, 9], driver: 'swing', gain: 0.6, describe: 'The bell swings in the wind' },
};
export const detach = ['doorL', 'doorR', 'portcullis', 'bell'];
export const night = {};
const { resolve, pivot } = bindPart({ params: () => params, rig: () => rig });

/** from a plan (x, z) to the ground: what is drawn in it is built up from y0 to y1, leaning by `lean` for each metre */
function lay(list, plan, y0, y1, c, { lean = [0, 0], how } = {}) {
  let poly = plan.map(([x, z]) => [x, -z]); if (poly.reduce((a, [x, y], i) => { const [u, v] = poly[(i + 1) % poly.length]; return a + x * v - u * y; }, 0) < 0) poly = poly.reverse();
  const T = [], up = typeof y1 === 'function' ? (x, y) => y1(x, -y) : y1; prism(T, poly, y0, up, c, 2, how);
  moved(T, new THREE.Matrix4().set(1, 0, lean[0], -lean[0] * y0, 0, 0, 1, 0, 0, -1, lean[1], -lean[1] * y0, 0, 0, 0, 1)); list.push(...T);
}
/** One flat face, its corners counter-clockwise as it is seen. `laid`: in blocks of the tones `c`; with photographs, and far away, those are in the picture. */
function face(list, pts, c, { laid, holes = [], seed = 1 } = {}) {
  const { m, poly } = facetFrame(pts), T = [], one = Array.isArray(c) ? c[0] : c, blocks = laid && !NOW.real && NOW.detail !== 'far';
  if (blocks) skin(T, 'ashlar', 1, 0, [poly], holes, c, 2.2, seed); if (blocks || holes.length) core(T, [poly], holes, -0.02, 0, blocks ? shade(c[1], 0.8) : one); else top(T, poly, 0, one);
  moved(T, m); list.push(...T);
}

/** the outline of an arch, `d` wider all round; its foot stays where it is */
const wider = (o, d) => insetPoly(o, -d, true);

/** a sentry turret or the bell tower on its floor (y = 0), its door towards +z: `r` from its middle to a side */
function turret(S, K, M, C, tall, { base = true, R }) {
  const r = tall ? 1.15 : 0.84, h = tall ? 4.6 : 2.25, w = 2 * r * Math.tan(Math.PI / 8), t = 0.17, tones = [C.stone, C.stone2];
  // a foot that grows out of the wall in mouldings
  const foot = [[0.02, -1.75], [r * 0.3, -1.6], [r * 0.42, -1.3], [r * 0.5, -1.25], [r * 0.62, -0.9], [r * 0.72, -0.85], [r * 0.9, -0.45], [r * 1.02, -0.4], [r * 1.12, -0.12], [r * 1.12, 0]];
  if (base) addLathe(S, foot, round(20), 0, 0, 0, C.stone);
  addCylinder(S, r * 1.12, r * 1.12, 0.1, round(20), 0, 0.02, 0, C.stone2);
  const door = tall ? [0.74, 1.95] : [0.6, 1.72], sill = 2.55;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, T = [], holes = [];
    if (i === 0) holes.push(openingPoly('roundArch', 0, door[0], 0, door[1]));
    else if (!tall) holes.push(rectPoly(-0.07, 0.07, 1.0, 1.55));
    if (tall && i % 2 === 0) holes.push(openingPoly('roundArch', 0, 0.72, sill, sill + 1.5));
    core(T, [rectPoly(-w / 2, w / 2, 0.02, h)], holes, r - t, r, C.stone);
    if (tall) span(T, -w / 2 - 0.03, w / 2 + 0.03, sill - 0.26, sill - 0.1, r - 0.05, r + 0.05, C.stone2);
    if (i === 0) ring(T, wider(holes[0], 0.15), holes[0], r - 0.01, r + 0.035, C.stone2, true);
    moved(T, place(0, 0, 0, a)); S.push(...T);
  }
  // cornice, dome and ball
  const y = h, q = r * 1.083;
  addLathe(S, [[q - 0.12, y - 0.06], [q + 0.02, y - 0.02], [q + 0.16, y + 0.12], [q + 0.16, y + 0.22], [q + 0.05, y + 0.25]], round(20), 0, 0, 0, C.stone2);
  const D = q + 0.05, rise = tall ? 1.3 : 0.95; addLathe(S, Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 0.5; return [Math.max(0.06, D * Math.cos(a) ** 0.85), y + 0.24 + rise * Math.sin(a)]; }), round(20), 0, 0, 0, C.stone);
  const yt = y + 0.22 + rise; addLathe(S, [[0.17, yt - 0.04], [0.12, yt + 0.06], [0.07, yt + 0.12], [0.1, yt + 0.2], [0.17, yt + 0.3], [0.17, yt + 0.4], [0.08, yt + 0.52], [0.004, yt + 0.56]], round(12), 0, 0, 0, C.stone2);
  if (!tall) return null;
  addWire(M, [0, yt + 0.5, 0], [0, yt + 1.45, 0], C.iron, 0.03, 6); addWire(M, [-0.28, yt + 1.15, 0], [0.28, yt + 1.15, 0], C.iron, 0.026, 6);
  addBeam(S, [-r + 0.05, sill + 1.62, 0], [r - 0.05, sill + 1.62, 0], 0.13, 0.15, C.wood);
  S.push({ g: new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.14, 8).rotateY(Math.PI / 8).translate(0, sill - 0.2, 0), c: C.deck });
  return sill + 1.56;
}
/** the bell under its beam */
function bellOf(C, merge) {
  const at = pivot('bell', [0, 0, 0]), B = [];
  addLathe(B, [[0.002, -0.06], [0.12, -0.07], [0.19, -0.13], [0.21, -0.24], [0.24, -0.42], [0.3, -0.58], [0.4, -0.7], [0.4, -0.74], [0.33, -0.73], [0.23, -0.5], [0.17, -0.2], [0.004, -0.14]], round(20), 0, 0, 0, C.bronze);
  addWire(B, [0, -0.12, 0], [0, -0.74, 0], C.iron, 0.02, 6); addCylinder(B, 0.06, 0.05, 0.12, 8, 0, -0.76, 0, C.iron); addWire(B, [-0.1, 0, 0], [0.1, 0, 0], C.bronze, 0.035, 8); addWire(B, [0, 0, 0], [0, -0.08, 0], C.bronze, 0.05, 8);
  return assemble(at, [['bell', B, METAL]], merge);
}

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = Object.fromEntries(Object.keys(BASE).map((k) => [k, as(hexOf(userParams[k]) ?? hexOf((COLORWAYS[p.colorway] ?? BASE)[k]), MADE[k])])), root = new THREE.Group(), S = [], K = [], M = [], R = rng(p.seed);
  root.name = meta.id;
  const layers = () => [['solid', S, MAT], ['round', K, SMOOTH], ['metal', M, METAL]];
  if (p.type !== 'fort') {
    const tall = p.type === 'bell tower', T = [], I = [], y = turret(T, K, I, C, tall, { base: false, R });
    // alone it stands on a square plinth
    for (const [a, y0, y1] of [[tall ? 1.75 : 1.35, -1.3, 0.22], [tall ? 1.55 : 1.18, 0.22, 0.44]]) span(S, -a, a, y0, y1, -a, a, y0 < 0 ? C.stone2 : C.stone);
    span(S, -0.5, 0.5, -1.3, 0.22, tall ? 1.75 : 1.35, tall ? 2.1 : 1.7, C.stone2); moved(T, place(0, 0.44, 0)); moved(I, place(0, 0.44, 0)); S.push(...T); M.push(...I);
    if (y !== null) { const b = bellOf(C, p.mergeForProduction); b.position.set(0, y + 0.44, 0); root.add(b); }
    return assemble(root, layers(), p.mergeForProduction);
  }

  const h = p.court / 2, c = h + p.wallThickness, H = p.wallHeight, G = p.moat ? 2.9 : 0, t = p.bastions / Math.SQRT2, flank = Math.min(6, t - 1.2), gorge = 8, tip = c + t, foot = -G - 1.3, tones = [C.stone, C.stone2, shade(C.stone, 1.04)];
  /** from a side's own plan (along it as seen from outside, and out from the middle) to the fort's: side 0 has the gate */
  const turn = (k, [x, o]) => [[x, o], [o, -x], [-x, -o], [-o, x]][k], sides = [0, 1, 2, 3];
  const plan = sides.flatMap((k) => [[-(c - gorge), c + flank], [-(c - gorge), c], [c - gorge, c], [c - gorge, c + flank], [tip, tip]].map((q) => turn(k, q)));
  const at = (y) => insetPoly(plan, -p.slope * y), up = (q, y) => [q[0], y, q[1]], next = (i, n) => (i + 1) % n;
  /** the faces between two outlines at two heights, as seen from outside (or from within) */
  const between = (A, y0, B, y1, c, how = {}, only = () => true) => A.forEach((_, i) => { const j = next(i, A.length); if (!only(i)) return; face(S, how.within ? [up(A[j], y0), up(A[i], y0), up(B[i], y1), up(B[j], y1)] : [up(A[i], y0), up(A[j], y0), up(B[j], y1), up(B[i], y1)], c, { ...how, seed: i + 3 }); });

  // --- the walls, with the gate's front standing out of the middle of the first side
  const T0 = at(foot), T1 = at(H), gate = { w: 4.4, h: 4.7, front: 8.6, top: 8.2 }, GATE = 1, lean = Math.hypot(1, p.slope);
  T0.forEach((_, i) => {
    const j = next(i, 20), pts = [up(T0[i], foot), up(T0[j], foot), up(T1[j], H), up(T1[i], H)], L = Math.hypot(T0[j][0] - T0[i][0], T0[j][1] - T0[i][1]);
    face(S, pts, tones, { laid: true, seed: i + 3, holes: i === GATE ? [rectPoly(L / 2 - gate.w / 2 - 0.5, L / 2 + gate.w / 2 + 0.5, -1, (gate.h + 0.6 - foot) * lean)] : [] });
  });
  // long and short stones up every corner that stands out
  const N = Math.round((H - foot) / 0.62), quoin = [C.stone2, shade(C.stone2, 1.06), shade(C.stone2, 0.95)];
  T0.forEach((P, i) => {
    const a = T0[(i + 19) % 20], b = T0[next(i, 20)], e1 = [a[0] - P[0], a[1] - P[1]], e2 = [b[0] - P[0], b[1] - P[1]], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2); if (e1[0] * e2[1] - e1[1] * e2[0] < 0) return;
    const u = e1.map((v) => v / l1), v = e2.map((q) => q / l2), n1 = [u[1], -u[0]], n2 = [-v[1], v[0]], sl = [(T1[i][0] - P[0]) / (H - foot), (T1[i][1] - P[1]) / (H - foot)], k = 0.025 / Math.max(0.3, Math.abs(Math.sin(Math.acos(Math.min(1, Math.max(-1, u[0] * v[0] + u[1] * v[1]))) / 2)));
    const bis = [-(u[0] + v[0]), -(u[1] + v[1])], bl = Math.hypot(...bis) || 1, corner = [P[0] + (bis[0] / bl) * k, P[1] + (bis[1] / bl) * k], on = (d, n, s, o) => [P[0] + d[0] * s + n[0] * o, P[1] + d[1] * s + n[1] * o];
    for (let j = 0; j < N; j++) { const y0 = foot + ((H - foot) * j) / N, y1 = foot + ((H - foot) * (j + 1)) / N - 0.02, long = j % 2 ? 1.25 : 0.7, short = j % 2 ? 0.7 : 1.25, q = [corner, on(v, n2, long, 0.025), on(v, n2, long, -0.05), on(u, n1, short, -0.05), on(u, n1, short, 0.025)].map(([x, z]) => [x + sl[0] * (y0 - foot), z + sl[1] * (y0 - foot)]);
      const inner = [P[0] + (u[0] + v[0]) * 0.3 + sl[0] * (y0 - foot), P[1] + (u[1] + v[1]) * 0.3 + sl[1] * (y0 - foot)]; lay(S, [q[0], q[1], q[2], inner], y0, y1, quoin[j % 3], { lean: sl }); lay(S, [q[0], inner, q[3], q[4]], y0, y1, quoin[j % 3], { lean: sl }); }
  });
  // a rounded moulding round their top
  const roll = [[0, -0.5], [0.12, -0.42], [0.3, -0.36], [0.38, -0.22], [0.38, -0.1], [0.3, 0.02], [0, 0.06]].map(([o, y]) => ({ y: H + y, ring: insetPoly(T1, o) }));
  roll.slice(1).forEach((b, i) => between(roll[i].ring, roll[i].y, b.ring, b.y, C.stone2));

  // --- the gun deck: a strip along every side of the court and the platforms of the bastions
  const q1 = c - p.slope * H, a1 = Math.abs(T1[2][0]), f1 = Math.abs(T1[3][1]), t1 = T1[4][0], deck = (q, k) => lay(S, q.map((v) => turn(k, v)), H - 0.3, H, C.deck, { how: { whole: true } });
  for (const k of sides) { deck([[-h, h], [h, h], [q1, q1], [-q1, q1]], k); deck([[a1, q1], [q1, q1], [t1, t1], [a1, f1]], k); deck([[q1, q1], [q1, a1], [f1, a1], [t1, t1]], k); lay(S, [[h, h - 0.4], [t1 - 0.6, t1 - 1], [t1 - 1, t1 - 0.6], [h - 0.4, h]].map((v) => turn(k, v)), H - 0.3, H - 0.008, C.deck, { how: { whole: true } }); }

  // --- the parapet: a low wall all round, blocks on it and between them the embrasures, wider outside than in
  const thick = 1.15, I1 = insetPoly(T1, -thick), sill = p.embrasures ? p.parapet * 0.42 : p.parapet - 0.02;
  T1.forEach((A, i) => {
    const B = T1[next(i, 20)], a = I1[i], b = I1[next(i, 20)], L = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [d[1], -d[0]], out = [-n[0], -n[1]];
    lay(S, [A, B, b, a], H - 0.02, H + sill, C.stone);
    const from = (s, o) => [A[0] + d[0] * s + out[0] * -o, A[1] + d[1] * s + out[1] * -o], of = (x, z) => (x - A[0]) * out[0] + (z - A[1]) * out[1], crown = (low) => (x, z) => H + (p.parapet - low) + 0.2 * (of(x, z) / thick), count = p.embrasures && L > 5.2 ? Math.max(1, Math.round(L / 4.7)) : 0;
    const e1 = (a[0] - A[0]) * d[0] + (a[1] - A[1]) * d[1], e2 = (b[0] - A[0]) * d[0] + (b[1] - A[1]) * d[1];
    for (let j = 0; j <= count; j++) {
      const s0 = j ? ((j - 0.5) * L) / count : 0, s1 = j < count ? ((j + 0.5) * L) / count : L, wide = 0.85, slim = 0.36, broken = R() < p.damage * 0.3, low = broken ? p.parapet * (0.2 + R() * 0.3) : 0;
      const outer = [j ? from(s0 + wide, 0) : A, j < count ? from(s1 - wide, 0) : B], inner = [j ? from(s0 + slim, thick) : a, j < count ? from(s1 - slim, thick) : b];
      if (p.embrasures && Math.min(s1 - s0, 99) > 0.6) lay(S, [outer[0], outer[1], inner[1], inner[0]], H + sill - 0.02, crown(low), shade(C.stone, 1 - 0.035 * ((i + j) % 3)));
    }
    if (!p.embrasures) lay(S, [A, B, b, a], H + sill - 0.02, crown(0), C.stone);
    void e1; void e2;
  });

  // --- the court: plastered walls with a row of vaulted rooms behind them, and windows above
  const bay = (p.court - 1.5) / p.rooms, arch = Math.min(2.3, bay - 1.2), way = { spring: 2.5 }, roomsOn = (k) => (k === 3 && p.ramp ? [] : Array.from({ length: p.rooms }, (_, i) => (i - (p.rooms - 1) / 2) * bay).filter((x) => k !== 0 || Math.abs(x) > gate.w / 2 + arch / 2 + 0.6));
  for (const k of sides) {
    // (drawn as seen from the court: the wall's face is z = 0 and the rooms lie behind it)
    const T = [], I = [], xs = roomsOn(k), holes = [], ah = way.spring + arch / 2;
    for (const x of xs) {
      const o = openingPoly('roundArch', x, arch, 0, ah), big = wider(o, 0.36), wy = ah + 1.15; holes.push(o);
      ring(T, big, o, -1.6, 0.07, C.stone, true); span(T, x - arch / 2 - 0.4, x + arch / 2 + 0.4, -0.05, 0.05, -1.6, 0.3, C.stone2);
      // at the back a door of planks under a barred light
      span(T, x - arch / 2 - 0.3, x + arch / 2 + 0.3, 0, ah + 0.3, -1.75, -1.55, C.plaster); const n = 6, dw = Math.min(1.5, arch - 0.5); for (let i = 0; i < n; i++) span(T, x - dw / 2 + (dw * i) / n + 0.006, x - dw / 2 + (dw * (i + 1)) / n - 0.006, 0.06, 2.2, -1.55, -1.49 + (i % 2) * 0.008, C.wood);
      for (const y of [0.5, 1.7]) span(T, x - dw / 2, x + dw / 2, y, y + 0.09, -1.5, -1.465, C.iron); span(T, x - dw / 2 - 0.12, x + dw / 2 + 0.12, 2.2, 2.36, -1.56, -1.44, C.wood); for (const s of [-1, 1]) span(T, x + s * (dw / 2 + 0.06) - 0.06, x + s * (dw / 2 + 0.06) + 0.06, 0, 2.2, -1.56, -1.44, C.wood);
      if (wy + 0.9 < H - 1) { const o2 = rectPoly(x - 0.5, x + 0.5, wy, wy + 0.85); holes.push(o2); span(T, x - 0.55, x + 0.55, wy - 0.05, wy + 0.9, -0.5, -0.4, 0x15130f); ring(T, rectPoly(x - 0.66, x + 0.66, wy - 0.16, wy + 1.01), o2, -0.4, 0.05, C.stone); for (let b = -2; b <= 2; b++) addCylinder(I, 0.02, 0.02, 0.85, 6, x + b * 0.18, wy + 0.425, -0.08, C.iron); }
    }
    if (k === 0) holes.push(openingPoly('roundArch', 0, gate.w, 0, gate.h));
    core(T, [rectPoly(-h, h, -0.4, H)], holes, -0.3, 0, C.plaster);
    // a moulding under the edge of the deck, and spouts for the rain
    span(T, -h, h, H - 0.34, H - 0.12, 0, 0.12, C.stone); for (const x of [-0.72, -0.26, 0.26, 0.72]) span(T, x * h - 0.14, x * h + 0.14, H - 0.55, H - 0.36, -0.1, 0.55, C.stone2);
    const m = [[0, h], [h, 0], [0, -h], [-h, 0]][k], in1 = place(m[0], 0, m[1], Math.PI + (k * Math.PI) / 2); moved(T, in1); moved(I, in1); S.push(...T); M.push(...I);
  }
  // paving, a lawn with a rope round it, and the well
  const lawn = p.court * 0.36; for (const [x0, x1, z0, z1] of [[-h, h, -h, -lawn], [-h, h, lawn, h], [-h, -lawn, -lawn, lawn], [lawn, h, -lawn, lawn]]) span(S, x0, x1, -0.4, 0.02, z0, z1, as(C.deck, 'paving-crazy'));
  span(S, -lawn, lawn, -0.4, 0.07, -lawn, lawn, C.grass);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const s = -lawn + (j * 2 * lawn) / 6, s1 = s + lawn / 3, [x, z] = turn(i, [s, lawn + 0.15]), [x1, z1] = turn(i, [s1, lawn + 0.15]), mid = [(x + x1) / 2, 0.52, (z + z1) / 2]; addCylinder(M, 0.035, 0.05, 0.86, 8, x, 0.43, z, C.iron); addWire(K, [x, 0.8, z], mid, 0x9c8a63, 0.018, 5); addWire(K, mid, [x1, 0.8, z1], 0x9c8a63, 0.018, 5); }
  const well = [h - 3.1, h - 3.1]; addLathe(S, [[0.72, -0.4], [0.72, 0.86], [1.12, 0.86], [1.12, 0.72], [1.02, 0.7], [1.02, 0.02]], round(20), well[0], 0, well[1], C.stone); addCylinder(K, 0.72, 0.72, 0.02, round(20), well[0], 0.3, well[1], 0x24343a);

  // --- the ramp up the left side of the court, on an arch
  if (p.ramp) {
    const x0 = -h, x1 = -h + 4.2, z0 = h - 1.2, z1 = -h + 3.4, y = (z) => H * Math.min(1, Math.max(0, (z0 - z) / (z0 - z1))), T = [], o = openingPoly('roundArch', -z1 - 3.4, 4.2, 0, Math.min(5, H * 0.52));
    // (its face towards the court is drawn along -z)
    core(T, [[[-z0, -0.3], [-z1, -0.3], [-z1, H], [-z0, 0.02]], [[-z1, -0.3], [h + 0.1, -0.3], [h + 0.1, H], [-z1, H]]], [o], -0.4, 0, C.stone); ring(T, wider(o, 0.35), o, -4.1, 0.06, C.stone2, true);
    moved(T, place(x1, 0, 0, Math.PI / 2)); S.push(...T);
    face(S, [[x0, 0.02, z0], [x1, 0.02, z0], [x1, H, z1], [x0, H, z1]], as(C.deck, 'paving-crazy')); lay(S, [[x0, z1], [x1, z1], [x1, -h], [x0, -h]], H - 0.3, H, C.deck, { how: { whole: true } });
    for (let i = 1; i < 26; i++) { const z = z0 + ((z1 - z0) * i) / 26; addBeam(S, [x0, y(z) + 0.02, z], [x1 - 0.4, y(z) + 0.02, z], 0.16, 0.05, C.stone2); }
    { const P = []; prism(P, [[-z0, -0.1], [-z1, H - 0.3], [-z1, H + 0.95], [-z0, 0.95]], -0.4, 0.02, C.stone2); moved(P, place(x1, 0, 0, Math.PI / 2)); S.push(...P); } lay(S, [[x1 - 0.4, z1], [x1, z1], [x1, -h], [x1 - 0.4, -h]], H - 0.3, H + 0.95, C.stone); span(S, x1 - 0.5, x1 + 0.1, -0.2, 1.25, z0, z0 + 0.6, C.stone2);
  }
  // a low wall along the edge of the deck over the court, open where the ramp comes up
  for (const k of sides) { const q = (a, b) => lay(S, [[a, h - 0.02], [b, h - 0.02], [b, h + 0.5], [a, h + 0.5]].map((v) => turn(k, v)), H - 0.02, H + 0.9, C.stone); if (!p.ramp || k < 2) q(-h - 0.5, h); else if (k === 2) q(-h - 0.5, h - 4.2); else q(-h + 3.4, h); }

  // --- the gate: a front of smooth stone with the arms of the king over the arch, a vaulted way through, two doors and a grille
  const zf = c + 0.35, way0 = openingPoly('roundArch', 0, gate.w, 0, gate.h), T = [], half = gate.front / 2;
  core(T, [rectPoly(-half, half, foot, gate.top)], [way0], zf - 1.6, zf, C.plaster); ring(T, wider(way0, 0.55), way0, zf - 0.02, zf + 0.12, C.stone, true); ring(T, wider(way0, 0.4), way0, h + 0.1, zf - 0.1, C.plaster, true);
  for (const s of [-1, 1]) { span(T, s * (half - 0.45) - 0.4, s * (half - 0.45) + 0.4, foot, gate.top - 0.02, zf - 0.02, zf + 0.16, C.stone); span(T, s * (half - 0.45) - 0.5, s * (half - 0.45) + 0.5, foot, 0.5, zf - 0.02, zf + 0.26, C.stone2); span(T, s * (half - 0.45) - 0.48, s * (half - 0.45) + 0.48, gate.top - 0.62, gate.top - 0.4, zf - 0.02, zf + 0.24, C.stone2); }
  for (const [y0, y1, o] of [[gate.top - 0.4, gate.top - 0.2, 0.2], [gate.top - 0.2, gate.top, 0.36], [gate.top, gate.top + 0.12, 0.46]]) span(T, -half - o * 0.5, half + o * 0.5, y0, y1, zf - 1.6, zf + o, C.stone);
  span(T, -gate.w / 2 - 0.5, gate.w / 2 + 0.5, foot, 0.02, h, zf + 0.3, as(C.deck, 'paving-setts'));
  const cy = gate.h + 1.65, shield = [[-0.62, 0.75], [-0.62, -0.1], [-0.42, -0.55], [0, -0.85], [0.42, -0.55], [0.62, -0.1], [0.62, 0.75]].reverse(); span(T, -1.15, 1.15, cy - 1.05, cy + 1.1, zf - 0.02, zf + 0.1, C.stone2); ring(T, rectPoly(-1.3, 1.3, cy - 1.2, cy + 1.25), rectPoly(-1.12, 1.12, cy - 1.02, cy + 1.07), zf, zf + 0.2, C.stone);
  addExtrusion(T, shield.map(([x, y]) => [x, y + cy]).reverse(), zf + 0.1, zf + 0.22, C.plaster); span(T, -0.03, 0.03, cy - 0.72, cy + 0.72, zf + 0.2, zf + 0.26, C.stone); span(T, -0.58, 0.58, cy + 0.05, cy + 0.11, zf + 0.2, zf + 0.26, C.stone); for (const x of [-0.3, 0, 0.3]) span(T, x - 0.07, x + 0.07, cy + 0.82, cy + 1.0, zf + 0.1, zf + 0.2, C.plaster);
  S.push(...T);
  const inside = insetPoly(way0, 0.03);
  for (const [key, s] of [['doorL', -1], ['doorR', 1]]) {
    const hx = s * (gate.w / 2 - 0.03), leaf = clipTo(inside, s < 0 ? rectPoly(-9, -0.006, 0, 99) : rectPoly(0.006, 9, 0, 99)).map(([x, y]) => [x - hx, Math.max(0.05, y)]), D = [], I = [], piv = pivot(key, [hx, 0, zf - 1.5]), xs = leaf.map((q) => q[0]), a = Math.min(...xs), b = Math.max(...xs), n = 9;
    prism(D, leaf, -0.05, 0.03, C.wood); for (let i = 0; i < n; i++) { const unit = rectPoly(a + ((b - a) * i) / n + 0.008, a + ((b - a) * (i + 1)) / n - 0.008, 0, 6), q = clipTo(leaf, unit); if (q) prism(D, q, 0.028, 0.07, C.wood, 2, { unit, seed: i / n }); }
    for (const y of [0.55, 1.5, 2.45]) { span(I, a + 0.04, b - 0.04, y, y + 0.1, 0.068, 0.084, C.iron); for (let i = 0; i < n; i++) I.push({ g: new THREE.SphereGeometry(0.036, 6, 4).translate(a + ((b - a) * (i + 0.5)) / n, y + 0.05, 0.088), c: C.iron }); }
    root.add(assemble(piv, [['wood', D, MAT], ['iron', I, METAL]], p.mergeForProduction));
  }
  { const at = pivot('portcullis', [0, 0, h + 0.55], { ...rig.portcullis, range: [0, gate.w + 0.2] }), D = [], I = [], e = gate.w / 2 - 0.06, y1 = (x) => gate.h - gate.w / 2 + Math.sqrt(Math.max(0, (gate.w / 2) ** 2 - x * x)) - 0.08, n = 12;
    for (let i = 0; i <= n; i++) { const x = -e + (2 * e * i) / n, y = Math.max(1.9, y1(x)); span(D, x - 0.06, x + 0.06, 0.12, y, -0.06, 0.06, C.wood); I.push({ g: new THREE.ConeGeometry(0.06, 0.16, 4).rotateX(Math.PI).translate(x, 0.08, 0), c: C.iron }); }
    for (let y = 0.35; y < gate.h - 0.3; y += 0.42) { const w = y < gate.h - gate.w / 2 ? e : Math.sqrt(Math.max(0, (gate.w / 2) ** 2 - (y - gate.h + gate.w / 2) ** 2)); if (w > 0.3) span(D, -w, w, y - 0.055, y + 0.055, -0.09, 0.09, C.wood); }
    root.add(assemble(at, [['wood', D, MAT], ['iron', I, METAL]], p.mergeForProduction)); }

  // --- turrets on the points, looking out over them; the bell tower stands on the left of the gate
  if (p.turrets) for (const k of sides) {
    const tall = k === 3, [x, z] = turn(k, [t1 - 1.15, t1 - 1.15]), A = [], I = [], y = turret(A, K, I, C, tall, { R }), way = place(x, H + 0.1, z, Math.atan2(-x, -z)); moved(A, way); moved(I, way); S.push(...A); M.push(...I);
    if (y !== null) { const b = bellOf(C, p.mergeForProduction); b.position.set(x, H + 0.1 + y, z); root.add(b); }
  }
  // the marks of cannonballs, which sank into the soft stone
  for (let i = 0, n = Math.round(p.damage * 30); i < n; i++) { const e = Math.floor(R() * 20), y = 1.6 + R() * (H - 3.4), A = at(y), a = A[e], b = A[next(e, 20)], s = 0.15 + R() * 0.7, r = 0.2 + R() * 0.26, dx = b[0] - a[0], dz = b[1] - a[1]; if (Math.hypot(dx, dz) < 5 || (e === GATE && Math.abs(s - 0.5) < 0.3)) continue; K.push({ g: new THREE.SphereGeometry(r, round(14), round(9)).scale(1, 0.9, 0.12).rotateX(-Math.atan(p.slope)).rotateY(Math.atan2(-dz, dx)).translate(a[0] + dx * s, y, a[1] + dz * s), c: shade(C.stone2, 0.62) }); }

  if (p.moat) moat();
  assemble(root, layers(), p.mergeForProduction);
  if (G) for (const o of root.children) o.position.y += G;
  return root;

  /** The ditch. Its far side runs along the faces of the bastions and rounds their points, with a straight piece before every wall. */
  function moat() {
    const slope = (tip - c - flank) / (tip - c + gorge), phi = Math.atan(Math.max(0.05, slope)), m = Math.tan(phi), b = (w) => tip * (1 - m) + w / Math.cos(phi), w0 = p.moatWidth, z0 = Math.max(m * 7 + b(w0), c + w0), turns = round(9);
    const star = (w) => sides.flatMap((k) => { const z = z0 + w - w0, x = (z - b(w)) / m; return [[-x, z], [x, z], ...Array.from({ length: turns + 1 }, (_, i) => { const a = -phi + ((Math.PI / 2 + 2 * phi) * i) / turns; return [tip + w * Math.sin(a), tip + w * Math.cos(a)]; })].map((q) => turn(k, q)); });
    const floor = -G, wall = 1.3, edge = star(w0), low = star(w0 - 0.35), walk = star(w0 + 7), back = star(w0 + 7.55), far = star(w0 + 29), gap = 2.4, open = (i) => i !== 0, grass = C.grass, land = as(C.grass, 'grass-meadow');
    between(low, floor - 1, edge, 0, tones, { laid: true, within: true }); between(edge, 0.02, star(w0 + 0.7), 0.02, C.stone2, { within: false }); 
    // the covered way, the wall behind it and the bank that slopes away from it; before the gate a road is cut through them
    const flat = (A, y0, B, y1, c, how) => between(B, y1, A, y0, c, how);
    flat(edge, 0, walk, 0, land); between(walk, 0, walk, wall, tones, { laid: true, within: true }, open); between(walk, wall, back, wall, C.stone2, {}, () => false);
    A0(back, wall, walk, wall, C.stone2); A0(far, floor - 0.25, back, wall, land);
    const cut = (A, y0, B, y1, c) => { for (const s of [-1, 1]) { const [o0, o1] = s < 0 ? [A[0], [-gap, A[0][1]]] : [[gap, A[1][1]], A[1]], [i0, i1] = s < 0 ? [B[0], [-gap, B[0][1]]] : [[gap, B[1][1]], B[1]]; face(S, [up(o0, y0), up(o1, y0), up(i1, y1), up(i0, y1)], c); } };
    cut(back, wall, walk, wall, C.stone2); cut(far, floor - 0.25, back, wall, land); for (const s of [-1, 1]) face(S, s < 0 ? [up([-gap, walk[0][1]], 0), up(walk[0], 0), up(walk[0], wall), up([-gap, walk[0][1]], wall)] : [up(walk[1], 0), up([gap, walk[0][1]], 0), up([gap, walk[0][1]], wall), up(walk[1], wall)], tones, { laid: true });
    const zi = walk[0][1], ze = far[0][1], road = as(C.deck, 'gravel'); face(S, [[-gap, floor - 0.02, ze], [gap, floor - 0.02, ze], [gap, 0.01, zi], [-gap, 0.01, zi]], road);
    for (const s of [-1, 1]) { const T = []; prism(T, [[-ze, floor - 0.4], [-zi, -0.4], [-zi, wall + 0.12], [-back[0][1], wall + 0.12], [-ze, floor + 0.12]], -0.2, 0.2, C.stone); moved(T, place(s * (gap + 0.12), 0, 0, Math.PI / 2)); S.push(...T); }
    if (p.water) { const W = star(w0 - 0.2); lay2(W, floor + 1.1); }
    // the bridge: a trestle of timber, and next to the gate a leaf that is drawn up
    const z1 = edge[0][1] + 0.3, leaf = 3.6, zg = zf + 0.3, zb = zg + leaf, w = 1.7, n = Math.max(2, Math.round((z1 - zb) / 3));
    const boards = (list, a, b, y) => { const k = Math.round((b - a) / 0.24); for (let i = 0; i < k; i++) span(list, -w, w, y - 0.07, y + (i % 2) * 0.008, a + ((b - a) * i) / k + 0.008, a + ((b - a) * (i + 1)) / k - 0.008, shade(C.wood, 0.92 + (i % 3) * 0.08)); };
    boards(S, zb, z1, 0.03); for (const s of [-1, -0.33, 0.33, 1]) span(S, s * (w - 0.2) - 0.11, s * (w - 0.2) + 0.11, -0.36, -0.05, zb, z1, C.wood);
    for (let i = 0; i <= n; i++) { const z = zb + ((z1 - 0.9 - zb) * i) / n; span(S, -w - 0.15, w + 0.15, -0.62, -0.36, z, z + 0.26, C.wood); for (const s of [-1, 1]) { addWire(S, [s * (w + 0.35), floor - 0.8, z + 0.13], [s * (w - 0.3), -0.5, z + 0.13], C.wood, 0.14, 8); addBeam(S, [s * (w + 0.1), floor + 0.5, z + 0.3], [-s * (w - 0.3), -0.75, z + 0.3], 0.14, 0.06, C.wood); } }
    for (const s of [-1, 1]) { const k = Math.round((z1 - zb) / 1.7); for (let i = 0; i <= k; i++) addBeam(S, [s * (w + 0.06), -0.35, zb + 0.08 + ((z1 - zb - 0.16) * i) / k], [s * (w + 0.06), 1.1, zb + 0.08 + ((z1 - zb - 0.16) * i) / k], 0.12, 0.12, C.wood); for (const y of [0.55, 1.05]) addBeam(S, [s * (w + 0.06), y, zb], [s * (w + 0.06), y, z1], 0.07, 0.12, C.wood); }
    const D = []; boards(D, 0.05, leaf - 0.02, 0.03); for (const s of [-1, 0, 1]) span(D, s * (w - 0.2) - 0.09, s * (w - 0.2) + 0.09, -0.26, -0.05, 0, leaf, C.wood); if (p.drawbridge) moved(D, new THREE.Matrix4().makeRotationX(-1.4)); moved(D, place(0, 0, zg)); S.push(...D);
    for (const s of [-1, 1]) addWire(M, [s * (w - 0.1), p.drawbridge ? leaf * 0.98 : 0.1, p.drawbridge ? zg + 0.62 : zg + leaf - 0.2], [s * (w - 0.1), 4.4, zf - 0.02], C.iron, 0.028, 6);

    function A0(A, y0, B, y1, c) { between(A, y0, B, y1, c, {}, open); }
    function lay2(A, y) { const o = T0.map((q) => q); for (const k of sides) { const L = A.slice(k * (turns + 3), (k + 1) * (turns + 3)), I = o.slice(k * 5, k * 5 + 5), mid = turn(k, [0, c - 1]), poly = [...L]; for (let i = 0; i < poly.length - 1; i++) face(S, [up(poly[i], y), up(poly[i + 1], y), up(mid, y)], 0x3d5b58); const e = A[((k + 1) * (turns + 3)) % A.length], next1 = turn((k + 1) % 4, [0, c - 1]); face(S, [up(poly.at(-1), y), up(e, y), up(next1, y)], 0x3d5b58); face(S, [up(poly.at(-1), y), up(next1, y), up(mid, y)], 0x3d5b58); void I; } }
    void grass;
  }
}
export default createAsset;
