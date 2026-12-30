/*
 * MOPHEAD HYDRANGEA — Hydrangea macrophylla
 *
 * Licence: MIT.
 */
import * as THREE from 'three';
import { TAU, sin, cos, max, round, pow, abs, GOLDEN, vec, upTo, place, through, crowd, skip, tube, surface, mesh, ball, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  sepal: '#5d8fe0', sepalLight: '#94baf5', sepalDeep: '#426ab8', eye: '#eef4ff', stem: '#5d7045', wood: '#78604a', leaf: '#3c6b32', leafDark: '#2c5224',
  soil: '#564334', labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  blush: { sepal: '#e388a8', sepalLight: '#f7bfd2', sepalDeep: '#bd5e80', eye: '#fff2f6' },
  antique: { sepal: '#e6ebd8', sepalLight: '#fafcf2', sepalDeep: '#b8c9a1', eye: '#f2e4b3' },
  violet: { sepal: '#8363c9', sepalLight: '#b399eb', sepalDeep: '#5c3f9e', eye: '#f2ebff' },
};
export const params = settings(COLORWAYS, 'HYDRANGEA', 91, {
  headCount: { type: 'range', default: 5, min: 2, max: 8, step: 1, label: 'Mophead Blooms', affects: 'geometry', describe: 'Number of globular corymb flower heads.' },
  floretsPerHead: { type: 'range', default: 26, min: 16, max: 36, step: 2, label: 'Florets / Head', affects: 'geometry', describe: '4-sepal florets packed on each dome.' },
  height: { type: 'range', default: 0.84, min: 0.55, max: 1.15, step: 0.04, label: 'Shrub Height (m)', affects: 'geometry', describe: 'Peak shrub height in meters.' },
  sepal: { type: 'color', default: BASE.sepal, label: 'Floret Mid', affects: 'colors', describe: 'Primary 4-sepal floret color.' },
  sepalLight: { type: 'color', default: BASE.sepalLight, label: 'Floret Light', affects: 'colors', describe: 'Sunlit upper floret highlight.' },
  sepalDeep: { type: 'color', default: BASE.sepalDeep, label: 'Floret Deep', affects: 'colors', describe: 'Shaded inner dome florets.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Broad Leaf', affects: 'colors', describe: 'Bold ovate foliage color.' },
});
const SEASONS = {
  spring: { height: 0.92, sepal: '#9cbd74', sepalLight: '#b9d58e', sepalDeep: '#7c9c58', eye: '#cfe0a4', leaf: '#568f3e', leafDark: '#417231' },
  autumn: { sepal: '#96798f', sepalLight: '#b59ba4', sepalDeep: '#775a75', eye: '#cbb39c', leaf: '#8c7c36', leafDark: '#73602c' },
  winter: { sepal: '#a4845b', sepalLight: '#bb9e77', sepalDeep: '#866844', eye: '#8c7050' },
};
export const rig = { bush: { axis: 'z', range: [-7, 7], describe: 'Unified garden breeze sway across branches and mopheads' } };
export const detach = ['blooms', 'foliage', 'soil', 'label'];
export const night = { sepalLight: { color: '#a8caff', intensity: 0.4, distance: 1.8, describe: 'Cool moonlit sheen over mophead domes' } };

function addBroadLeaf(parts, pos, yaw, pitch, len, w, hex, name) {
  const g = surface(4, 4, (u, v) => {
    const hw = w * sin(pow(u, 0.68) * Math.PI);
    const rib = sin(u * Math.PI * 5) * 0.0025 * (1 - abs(v));
    const arch = sin(u * Math.PI * 0.62) * len * 0.14 - u * u * len * 0.28;
    const fold = abs(v) * w * 0.2;
    return [v * hw, arch + fold + rib, u * len];
  });
  g.rotateX(-pitch);
  g.rotateY(yaw);
  g.translate(pos.x, pos.y, pos.z);
  parts.push({ g, c: hex, n: name });
}

function addMophead(parts, center, radius, floretN, rng, C, id) {
  // Soft inner core to eliminate see-through gaps
  const core = ball(radius * 0.72, 1);
  core.scale(1, 0.85, 1);
  core.translate(center.x, center.y, center.z);
  parts.push({ g: core, c: C.sepalDeep, n: `corymb_core_${id}` });

  // Fibonacci dome of 4-sepal cruciform florets
  const [n, big] = crowd(floretN, 10);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const y = 1 - t * 1.38; // generous ~70% sphere dome
    const rr = Math.sqrt(max(0, 1 - y * y));
    const th = i * GOLDEN + rng() * 0.15;
    const dir = vec(cos(th) * rr, y, sin(th) * rr).normalize();
    const pos = center.clone().addScaledVector(dir, radius * (0.9 + rng() * 0.16));
    const q = upTo(dir);
    const spin = new THREE.Quaternion().setFromAxisAngle(vec(0, 1, 0), rng() * Math.PI);
    q.multiply(spin);
    const fm = place(pos, q);
    const col = y > 0.45 ? C.sepalLight : y > -0.05 ? C.sepal : C.sepalDeep;
    const sLen = radius * (0.28 + rng() * 0.06) * big;
    const sW = sLen * 0.56;

    // 4 diamond-rounded cupped sepals in a cross
    const verts = [];
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5;
      const ca = cos(a), sa = sin(a);
      const rot = (x, yy, z) => [x * ca - z * sa, yy, x * sa + z * ca];
      const p0 = rot(0, 0, 0.002);
      const pL = rot(-sW, 0.004, sLen * 0.55);
      const pR = rot(sW, 0.004, sLen * 0.55);
      const pT = rot(0, 0.007, sLen);
      verts.push(...p0, ...pL, ...pT, ...p0, ...pT, ...pR);
    }
    const fg = mesh(verts);
    fg.applyMatrix4(fm);
    parts.push({ g: fg, c: col, n: `floret_${id}_${i}` });

    const eye = ball(radius * 0.042, 0);
    eye.translate(0, 0.003, 0);
    eye.applyMatrix4(fm);
    parts.push({ g: eye, c: C.eye, n: `eye_${id}_${i}` });
  }
  skip(rng, (floretN - n) * 4);
}

export const createAsset = plant('hydrangea', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), blooms = part('blooms'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.04], [0.16, 0.032], [0.28, 0.014], [0.32, 0]);

  // Flowering woody stems + lush opposite leaf pairs
  const hN = round(p.headCount);
  const scale = p.height / 0.84;
  for (let i = 0; i < hN; i++) {
    const a = i === 0 ? 0.3 : ((i - 1) / max(1, hN - 1)) * TAU + (rng() - 0.5) * 0.35;
    const reach = (i === 0 ? 0.06 : 0.24 + rng() * 0.12) * scale;
    const h = p.height * (i === 0 ? 0.96 : 0.68 + rng() * 0.22);
    const dx = cos(a), dz = sin(a);
    const curve = through(
      vec(dx * 0.03, 0.01, dz * 0.03),
      vec(dx * reach * 0.38, h * 0.4, dz * reach * 0.38),
      vec(dx * reach * 0.78, h * 0.75, dz * reach * 0.78),
      vec(dx * reach, h, dz * reach),
    );
    foliage.push({ g: tube(curve, 8, 6, 0.011, 0.006), c: C.wood, n: `branch_${i + 1}` });

    // 3 opposite decussate leaf pairs per stem
    for (let l = 0; l < 3 && p.season !== 'winter'; l++) {
      const u = 0.28 + l * 0.22;
      const lp = curve.getPoint(u);
      const pairYaw = a + l * Math.PI * 0.5;
      const len = (0.19 - l * 0.025) * scale;
      const w = (0.078 - l * 0.01) * scale;
      addBroadLeaf(foliage, lp, pairYaw, 0.32, len, w, l === 0 ? C.leafDark : C.leaf, `leaf_${i + 1}_${l}_a`);
      addBroadLeaf(foliage, lp, pairYaw + Math.PI, 0.32, len, w, l === 0 ? C.leafDark : C.leaf, `leaf_${i + 1}_${l}_b`);
    }

    const tip = curve.getPoint(1);
    const r = (0.105 + rng() * 0.032) * scale * (p.season === 'spring' ? 0.7 : p.season === 'winter' ? 0.88 : 1);
    addMophead(blooms, tip.clone().add(vec(0, r * 0.35, 0)), r, round(p.floretsPerHead), rng, C, i + 1);
  }

  // Extra lower skirt leaves filling out the rounded shrub silhouette
  for (let i = 0; i < 10 && p.season !== 'winter'; i++) {
    const a = (i / 10) * TAU + rng() * 0.25;
    addBroadLeaf(foliage, vec(sin(a) * 0.14 * scale, 0.16 * scale + rng() * 0.08, cos(a) * 0.14 * scale), a, 0.18 + rng() * 0.2, 0.21 * scale, 0.085 * scale, i % 2 === 0 ? C.leafDark : C.leaf, `skirt_leaf_${i + 1}`);
  }

  if (p.showLabel) label(tag, p.labelText, 0.28, 0.22, C);
});
export default createAsset;
