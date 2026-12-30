// Alpine conifer, a tree for the showground.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import * as THREE from 'three';
import { bench, settings, poser, TAU, sin, cos, shade, surface } from './kit.mjs';

const BASE = { bark: '#785333', foliage: '#347b4f', crown: '#79a94a', shadow: '#1f5844' };
export const COLORWAYS = {
  default: { ...BASE }, Spruce: { ...BASE, foliage: '#306857', crown: '#568a65' },
  Larch: { ...BASE, foliage: '#719537', crown: '#a8bb40', shadow: '#477132' },
};
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  height: {
    type: 'range', label: 'Height', default: 4.3, min: 1.2, max: 7.4, step: 0.1, unit: 'm', affects: 'geometry',
    describe: 'Rebuilds the crown, trunk and branch lengths.',
  },
  tiers: {
    type: 'range', label: 'Branches', default: 4, min: 3, max: 6, step: 1, unit: '', affects: 'geometry',
    describe: 'Whorls of branches.',
  },
  girth: {
    type: 'range', label: 'Canopy width', default: 2.46, min: 0.61, max: 4, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Width of the lowest whorl.',
  },
});
export const rig = {};
export const detach = ['crown'];
export const night = {};
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, pin, add, cyl, done } = bench({ id: 'expo-evergreen', COLORWAYS, params, rig }, user);
  const h = p.height, r = p.girth / 2;
  cyl(0.058 * r, 0.833 * h, 0, 0.4165 * h, 0, C.bark, 'y', 8, 0.086 * r);
  cyl(0.151 * r, 0.181 * h, 0, 0.0905 * h, 0, shade(C.bark, 0.61), 'y', 7, 0.106 * r); pin('crown', 0, h / 2, 0);
  for (let j = 0; j < p.tiers; j++) {
    const t = j / (p.tiers - 1), count = 8 + (j % 2), phase = 1.616 * j;
    const radius = r * (1 - 0.567 * t), lo = h * (0.146 + 0.54 * t), high = Math.min(h, lo + h * (0.286 + 0.039 * t));
    const mid = lo + 0.596 * (high - lo);
    const tip = [0, high, 0];
    const col = new THREE.Color(C.foliage).lerp(new THREE.Color(C.crown), 0.797 * t).getHex();
    const pts = Array.from({ length: count }, (_, i) => {
      const u = (TAU * i) / count + phase, k = radius * (0.954 + 0.106 * cos(3 * u));
      return [[k * cos(u), lo + 0.032 * h * cos(5 * u), k * sin(u)], [k * cos(u) * 0.382, mid, k * sin(u) * 0.382]];
    });
    for (let i = 0; i < count; i++) {
      const [a, b] = pts[i], [d, e] = pts[(i + 1) % count];
      add(surface([...a, ...d, ...b, ...b, ...d, ...e, ...e, ...tip, ...b]), shade(col, 0.87 + 0.127 * sin(7 * i)));
      add(surface([...a, 0, lo + 0.035 * h, 0, ...d]), C.shadow);
    }
  }
  return done();
}

export default createAsset;
