/*
 * Railway track: rails on sleepers in a bed of stones, straight, or bent from the way it points where it begins to the way
 * it points where it ends, so that pieces laid end to end make one line. Boards carry a road across it, with a crossed sign
 * on either side. It runs along z; the ground it lies on is at y = 0 and the tops of its rails at y = 0.367.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { addBeam, addWire, as, assemble, BASE, bindPart, COLORWAYS, MAT, METAL, NOW, rng, shade, span, zonesFor } from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = { id: 'rail-track', name: 'Railway track', category: 'Crossings', summary: 'Rails on sleepers in a bed of stones, straight or bent, with boards where a road crosses.' };
export const VARIANTS = {
  straight: { label: 'Straight track', params: {} },
  bend: { label: 'Bend', params: { length: 20, from: -12, to: 12 } },
  crossing: { label: 'Level crossing', params: { crossing: 5 } },
};
const zone = (key, label) => ({ type: 'color', default: BASE[key], label, affects: 'colors', describe: `${label} colour. Leave unset to follow the colorway.` });
export const params = {
  mergeForProduction: { type: 'toggle', default: true, label: 'Merge for Production', affects: 'geometry', describe: 'On: one mesh per material. Off: named layers.' },
  colorway: { type: 'choice', default: 'cottage', options: Object.keys(COLORWAYS), label: 'Colorway', affects: 'colors', describe: 'Palette shared across the kit.' },
  length: { type: 'range', default: 12, min: 0.6, max: 40, step: 0.1, unit: 'm', label: 'Length', affects: 'geometry', describe: 'From one end to the other, straight across.' },
  from: { type: 'range', default: 0, min: -60, max: 60, step: 0.1, unit: '°', label: 'Begins towards', affects: 'geometry', describe: 'Which way it points where it begins: to the left is more, to the right is less than 0.' },
  to: { type: 'range', default: 0, min: -60, max: 60, step: 0.1, unit: '°', label: 'Ends towards', affects: 'geometry', describe: 'Which way it points where it ends.' },
  climb: { type: 'range', default: 0, min: -3, max: 3, step: 0.01, unit: 'm', label: 'Climb', affects: 'geometry', describe: 'How much higher its far end lies.' },
  sleepers: { type: 'choice', default: 'timber', options: ['timber', 'concrete'], label: 'Sleepers', affects: 'geometry', describe: 'What the rails lie on.' },
  bed: { type: 'toggle', default: true, label: 'Bed of stones', affects: 'geometry', describe: 'Off on the deck of a bridge.' },
  crossing: { type: 'range', default: 0, min: 0, max: 14, step: 0.1, unit: 'm', label: 'Level crossing', affects: 'geometry', describe: 'How wide a road crosses it on boards. 0: none does.' },
  crossAt: { type: 'range', default: 0, min: -20, max: 20, step: 0.1, unit: 'm', label: 'Crossing at', affects: 'geometry', describe: 'How far from its middle the road crosses.' },
  seed: { type: 'range', default: 3, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Variation of the pieces.' },
  beam: zone('beam', 'Sleepers'), metal: zone('metal', 'Posts'), painted: zone('painted', 'Signs'),
};
export const rig = {};
export const detach = [];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });
/** settings that do something now */
export function getRelevantParams(v) { return Object.keys(params).filter((k) => (k !== 'crossAt' || v.crossing > 0) && !(['metal', 'painted'].includes(k) && !(v.crossing > 0))); }

/** the rail as it is rolled: a foot, a web and a head; and as it is seen from far away */
const RAIL = [[-0.07, 0], [0.07, 0], [0.07, 0.012], [0.012, 0.03], [0.01, 0.1], [0.036, 0.115], [0.034, 0.15], [-0.034, 0.15], [-0.036, 0.115], [-0.01, 0.1], [-0.012, 0.03], [-0.07, 0.012]], PLAIN = [[-0.045, 0], [0.045, 0], [0.034, 0.15], [-0.034, 0.15]];
/** how far its rails are from its middle, and how high they begin */
const GAUGE = 0.7575, FOOT = 0.215;

export function createAsset(userParams = {}) {
  const p = resolve(userParams), C = zonesFor(p.colorway, userParams), root = new THREE.Group(), S = [], M = [], R = rng(p.seed), L = p.length, hl = L / 2, DEG = Math.PI / 180, a = p.from * DEG, b = p.to * DEG, fine = NOW.detail === 'high' || NOW.detail === 'medium', drop = p.bed ? 0 : 0.06;
  root.name = meta.id;
  // ---- the line it follows: a curve from one end to the other, which leaves and arrives the way it is told to
  const at = (t) => {
    const u = 1 - t, c0 = 3 * u * u * t, c1 = 3 * u * t * t, k = L / 3, p1 = [Math.sin(a) * k, -hl + Math.cos(a) * k], p2 = [-Math.sin(b) * k, hl - Math.cos(b) * k], d0 = 3 * u * u, d1 = 6 * u * t, d2 = 3 * t * t;
    const dx = d0 * p1[0] + d1 * (p2[0] - p1[0]) - d2 * p2[0], dz = d0 * (p1[1] + hl) + d1 * (p2[1] - p1[1]) + d2 * (hl - p2[1]);
    return [c0 * p1[0] + c1 * p2[0], -u * u * u * hl + c0 * p1[1] + c1 * p2[1] + t * t * t * hl, Math.atan2(dx, dz)];
  };
  const straight = !a && !b, N = straight ? 1 : 48, run = [0], line = Array.from({ length: N + 1 }, (_, i) => at(i / N));
  for (let i = 1; i <= N; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const long = run[N], half = long / 2, steps = straight ? 1 : Math.max(2, Math.ceil(long / (fine ? 1.3 : 2.6)));
  /** a point `s` metres along it */
  const point = (s) => { let i = 1; const v = s + half; while (i < N && run[i] < v) i++; const t = (v - run[i - 1]) / (run[i] - run[i - 1]), q = line[i - 1], r = line[i]; return [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t, q[2] + (r[2] - q[2]) * t]; };
  /** bends what was built straight along z */
  const bent = (list) => {
    for (const { g } of list) {
      const pos = g.attributes.position, nor = g.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        const s = pos.getZ(i), x = pos.getX(i), [px, pz, h] = straight ? [0, s, 0] : point(s), co = Math.cos(h), si = Math.sin(h);
        pos.setXYZ(i, px + x * co, pos.getY(i) - drop + p.climb * (s / long), pz - x * si);
        if (nor) { const nx = nor.getX(i), nz = nor.getZ(i); nor.setXYZ(i, nx * co + nz * si, nor.getY(i), nz * co - nx * si); }
      }
    }
  };
  const drawn = (list, outline, c, x = 0, y = 0, z0 = -half, z1 = half) => list.push({ g: new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u + x, v + y))), { depth: z1 - z0, steps, bevelEnabled: false }).translate(0, 0, z0), c });

  if (p.bed) drawn(S, [[-1.95, -0.25], [1.95, -0.25], [1.38, 0.1], [-1.38, 0.1]], as(0x8e8a80, 'gravel-grey'));
  const cross = p.crossing > 0 ? [p.crossAt - p.crossing / 2, p.crossAt + p.crossing / 2] : null, n = Math.max(2, Math.round(long / 0.65)), step = long / n, timber = p.sleepers === 'timber', wood = as(userParams.beam ?? 0x5a4636, 'wood-old'), cast = as(0xa9a69c, 'concrete');
  for (let i = 0; i < n; i++) {
    const z = -half + (i + 0.5) * step;
    if (cross && z > cross[0] + 0.2 && z < cross[1] - 0.2) continue;
    if (timber) span(S, -1.28, 1.28, 0.06, 0.2, z - 0.125, z + 0.125, shade(wood, 0.88 + R() * 0.24));
    else { span(S, -1.25, 1.25, 0.06, 0.16, z - 0.14, z + 0.14, shade(cast, 0.94 + R() * 0.1)); for (const s of [-1, 1]) span(S, s * GAUGE - 0.34, s * GAUGE + 0.34, 0.16, 0.2, z - 0.12, z + 0.12, cast); }
    if (fine) for (const s of [-1, 1]) for (const q of [-1, 1]) span(M, s * GAUGE + q * 0.09 - 0.035, s * GAUGE + q * 0.09 + 0.035, 0.2, 0.245, z - 0.06, z + 0.06, as(0x4d3f36, 'metal-rust'));
  }
  for (const s of [-1, 1]) {
    drawn(M, fine ? RAIL : PLAIN, as(0x7a5a45, 'metal-rust'), s * GAUGE, FOOT);
    drawn(M, [[-0.026, 0], [0.026, 0], [0.026, 0.003], [-0.026, 0.003]], as(0xc9cdce, 'metal-steel'), s * GAUGE, FOOT + 0.149);
  }
  if (cross) {
    // boards between the rails and outside them, as high as the rails are; the flanges of the wheels run in the gaps
    const board = as(0x6b5a48, 'wood-old'), plank = (x0, x1) => { const m = Math.max(1, Math.round((x1 - x0) / 0.24)); for (let i = 0; i < m; i++) span(S, x0 + ((x1 - x0) * i) / m + 0.006, x0 + ((x1 - x0) * (i + 1)) / m - 0.006, 0.12, 0.362 - R() * 0.004, cross[0], cross[1], shade(board, 0.86 + R() * 0.28)); };
    plank(-GAUGE + 0.1, GAUGE - 0.1); plank(GAUGE + 0.045, 2.15); plank(-2.15, -GAUGE - 0.045);
    // a crossed sign beside the road on either side
    for (const s of [-1, 1]) {
      const x = s * 3.3, z = s > 0 ? cross[1] + 0.9 : cross[0] - 0.9, white = as(0xf4f1e8, 'painted'), red = as(userParams.painted ?? 0xb3261e, 'painted');
      addWire(M, [x, -0.5, z], [x, 2.75, z], as(userParams.metal ?? 0x8d9194, 'metal-painted'), 0.045, 10);
      for (const o of [-1, 1]) {
        const d = [0, 0.28, 0.5 * o], l = Math.hypot(d[1], d[2]), q = (k) => [x + s * (0.06 + 0.012 * (o + 1)), 2.5 + (d[1] / l) * k, z + (d[2] / l) * k];
        addBeam(S, q(-0.34), q(0.34), 0.02, 0.15, white);
        for (const e of [-1, 1]) addBeam(S, q(e * 0.34), q(e * 0.6), 0.02, 0.15, red);
      }
    }
  }
  bent(S); bent(M);
  assemble(root, [['track', S, MAT], ['rails', M, METAL]], p.mergeForProduction);
  return root;
}
export default createAsset;
