/*
 * A tapered mast with floodlights on a crossbar, and strings of pennants that run from it to posts at the edge of the
 * yard and flutter in the wind.
 *
 * MIT – procedural geometry, free for commercial use.
 */
import * as THREE from 'three';
import { addBox, addCylinder, addQuad, addTube, emit, kit, mix, pivot, shade, shiftKit, depot } from './kit.mjs';

const STYLES = { 'Many colours': null, 'Red, white and blue': ['#c8201a', '#f4f4f4', '#1d3a7a'], 'Orange and lime': ['#e6ff00', '#ff6a00'] };

function build(p, C) {
  const g = pivot(null, 'root');
  const K = kit(), KLm = kit();
  const H = p.poleHeight, rB = 0.11 + H * 0.006, rT = 0.07;
  // exposed concrete pier, base plate, 8 anchor bolts + nuts
  addCylinder(K.s, 0.45, 0.48, 0.6, 20, 0, 0.3, 0, 0, 0, 0, C.concrete);
  addCylinder(K.m, 0.3, 0.3, 0.035, 8, 0, 0.62, 0, 0, Math.PI / 8, 0, C.galv);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8, x = Math.cos(a) * 0.24, z = Math.sin(a) * 0.24; addCylinder(K.m, 0.016, 0.016, 0.14, 6, x, 0.67, z, 0, 0, 0, C.nut); addCylinder(K.m, 0.03, 0.03, 0.035, 6, x, 0.655, z, 0, 0, 0, C.nut); addCylinder(K.m, 0.03, 0.03, 0.025, 6, x, 0.72, z, 0, 0.3, 0, C.nut); }
  // octagonal tapered mast
  addCylinder(K.m, rT, rB, H - 0.64, 8, 0, 0.64 + (H - 0.64) / 2, 0, 0, Math.PI / 8, 0, C.galv);
  addBox(K.m, 0.12, 0.3, 0.02, 0, 1.2, rB * 0.96 + 0.006, C.hatch); for (const y of [1.08, 1.32]) addCylinder(K.m, 0.008, 0.008, 0.012, 6, 0, y, rB * 0.96 + 0.018, Math.PI / 2, 0, 0, C.nut);
  // crossbar + lamp heads that tilt together
  const n = p.lampCount, span = 0.55 * (n - 1) + 0.2;
  addCylinder(K.m, 0.04, 0.04, span + 0.3, 10, 0, H + 0.05, 0.15, 0, 0, Math.PI / 2, C.galv);
  addBox(K.m, 0.15, 0.2, 0.25, 0, H, 0.05, C.galv);
  for (let i = 0; i < n; i++) {
    const x = -span / 2 + 0.1 + i * 0.55;
    addBox(KLm.s, 0.46, 0.08, 0.36, x, -0.08, 0.15, C.housing);
    for (let f = 0; f < 6; f++) addBox(KLm.s, 0.44, 0.04, 0.012, x, -0.02, 0.0 + f * 0.06, shade(C.housing, 0.15));
    addBox(KLm.gw, 0.4, 0.012, 0.3, x, -0.126, 0.15, C.led);
    addBox(KLm.m, 0.04, 0.12, 0.04, x, 0.0, 0.0, C.galv);
  }
  const lamps = pivot(g, 'lamps', 0, H + 0.05, 0.15);
  lamps.rotation.x = -0.61;
  emit(lamps, KLm);
  addTube(K.s, [[0.05, H, 0.0], [0.08, H - 0.4, 0.1], [0.08, H * 0.6, rB]], 0.01, C.cable, 8, 4);
  // pennant strings: catenary cables with alternating triangular vinyl flags
  const pal = STYLES[p.pennantStyle]?.map((hex) => mix(C.p1, hex, 1)) ?? [C.p1, C.p2, C.p3, C.p4, C.p5, C.p6];
  let strings = 0;
  const yStart = Math.min(H * 0.55, H - 1.5);
  for (const [ang, len, ey] of [[p.pennantAngle, p.pennantLength, p.pennantEndHeight], [p.pennantAngle2, p.pennantLength2, p.pennantEndHeight2]]) {
    if (len < 0.5) continue;
    const a = ang * Math.PI / 180, dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const S = new THREE.Vector3(0, yStart, 0).addScaledVector(dir, 0.14), E = new THREE.Vector3(dir.x * len, ey, dir.z * len);
    const sag = p.pennantSag * len, at = (t) => S.clone().lerp(E, t).add(new THREE.Vector3(0, -4 * sag * t * (1 - t), 0));
    const k = kit();
    const pts = []; for (let i = 0; i <= 24; i++) pts.push(at(i / 24));
    addTube(k.m, pts, 0.006, C.cable, 48, 4);
    const count = Math.floor(S.distanceTo(E) / 0.42);
    for (let i = 1; i < count; i++) {
      const t0 = (i - 0.18) / count, t1 = (i + 0.18) / count, A = at(t0), B = at(t1), M = A.clone().lerp(B, 0.5);
      const tip = M.clone().add(new THREE.Vector3(0, -0.36, 0)).addScaledVector(new THREE.Vector3(-dir.z, 0, dir.x), ((i % 3) - 1) * 0.03);
      addQuad(k.s, A.toArray(), B.toArray(), tip.toArray(), tip.toArray(), pal[i % pal.length], 0.004);
      k.s[k.s.length - 1].size = 1; // (a row of them is seen from as far as its string is long)
    }
    addCylinder(K.m, 0.035, 0.035, 0.08, 8, S.x, S.y, S.z, 0, 0, 0, C.galv);
    if (p.anchorPosts && E.y > 0.6) { addCylinder(K.m, 0.05, 0.05, E.y + 0.12, 8, E.x, (E.y + 0.12) / 2, E.z, 0, 0, 0, C.galv); addCylinder(K.s, 0.14, 0.16, 0.12, 10, E.x, 0.06, E.z, 0, 0, 0, C.concrete); addCylinder(K.m, 0.07, 0.07, 0.05, 8, E.x, E.y + 0.1, E.z, 0, 0, 0, C.galv); }
    // (its own x runs along it: what hangs on it swings about that)
    const string = pivot(g, `string${++strings}`, S.x, S.y, S.z), way = new THREE.Matrix4();
    string.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), E.clone().sub(S).normalize());
    way.makeRotationFromQuaternion(string.quaternion).invert();
    shiftKit(k, S.x, S.y, S.z);
    for (const { g: part } of [...k.s, ...k.m]) part.applyMatrix4(way);
    emit(string, k);
  }
  emit(g, K);
  return g;
}

export const { params, rig, COLORWAYS, createAsset, setPose, jointsOf, getRelevantParams } = depot({
  name: 'Floodlight pole',
  zones: {
    galv: '#8c9094', concrete: '#bcb7ab', nut: '#8a9096', housing: '#2a2c30', led: '#fffbe8', cable: '#555a60', p1: '#ff5a1f', p2: '#ffd400', p3: '#1f8fe0', p4: '#2fb04a',
    p5: '#e0262a', p6: '#f4f4f4', hatch: '#808589',
  },
  colorways: {
    'Midnight': { galv: '#3a3d42', housing: '#141416', concrete: '#6a6b6e', p1: '#c0261e', p2: '#2b2c30', p3: '#c0261e', p4: '#5c6168', p5: '#c0261e', p6: '#2b2c30' },
    'Route 66': { p1: '#6cc6c0', p2: '#f2ead2', p3: '#9c3328', p4: '#6cc6c0', p5: '#f2ead2', p6: '#9c3328' },
    'Fleet': { p1: '#f2b705', p2: '#ff6a00', p3: '#f4f4f0', p4: '#f2b705', p5: '#ff6a00', p6: '#2c2a28' },
  },
  colours: { housing: 'Lamps' },
  settings: {
    poleHeight: { type: 'range', default: 10, min: 6, max: 12, step: 0.5, label: 'Height', affects: 'geometry', describe: 'How high its lamps hang.', unit: 'm' },
    lampCount: { type: 'range', default: 4, min: 2, max: 4, step: 1, label: 'Lamps', affects: 'geometry', describe: 'How many lamps it has.' },
    pennantStyle: { type: 'choice', default: 'Many colours', options: ['Many colours', 'Red, white and blue', 'Orange and lime'], label: 'Pennants', affects: 'colors', describe: 'Their colours.' },
    pennantAngle: { type: 'range', default: 165, min: 0, max: 360, step: 1, label: 'First string towards', affects: 'geometry', describe: 'Which way the first string runs (0: to its front).', unit: '°' },
    pennantLength: { type: 'range', default: 11.4, min: 0, max: 20, step: 0.1, label: 'First string', affects: 'geometry', describe: 'How far the first string reaches (0: there is none).', unit: 'm' },
    pennantEndHeight: { type: 'range', default: 3.6, min: 0.5, max: 10, step: 0.1, label: 'First string ends at', affects: 'geometry', describe: 'How high the far end of the first string is.', unit: 'm' },
    pennantAngle2: { type: 'range', default: 90, min: 0, max: 360, step: 1, label: 'Second string towards', affects: 'geometry', describe: 'Which way the second string runs.', unit: '°' },
    pennantLength2: { type: 'range', default: 9, min: 0, max: 20, step: 0.1, label: 'Second string', affects: 'geometry', describe: 'How far the second string reaches (0: there is none).', unit: 'm' },
    pennantEndHeight2: { type: 'range', default: 2.5, min: 0.5, max: 10, step: 0.1, label: 'Second string ends at', affects: 'geometry', describe: 'How high the far end of the second string is.', unit: 'm' },
    pennantSag: { type: 'range', default: 0.08, min: 0.01, max: 0.15, step: 0.01, label: 'Slack', affects: 'geometry', describe: 'How much the strings hang through, as a share of their length.' },
    anchorPosts: { type: 'toggle', default: true, label: 'Posts at their ends', affects: 'geometry', describe: 'Each string ends at a post; without them it can end at a house or a fence.' },
  },
  rig: {
    lamps: { axis: 'x', range: [-25, 25], describe: 'Its lamps look farther out (less) or to its foot (more).' },
    pennants: { axis: 'x', range: [-14, 14], driver: 'swing', gain: 3, nodes: ['string1', 'string2'], describe: 'Its pennants flutter in the wind.' },
  },
  build,
});
