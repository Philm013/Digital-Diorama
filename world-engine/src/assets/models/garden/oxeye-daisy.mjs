/*
 * OXEYE DAISY — Leucanthemum vulgare
 *
 * Licence: MIT.
 */
import * as THREE from 'three';
import { TAU, sin, cos, round, pow, abs, GOLDEN, vec, upTo, place, through, crowd, skip, tube, surface, lathe, ball, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  petal: '#f7f6f0', petalTip: '#ffffff', disc: '#e3a318', discCenter: '#b8760b', sepal: '#486e34', stem: '#4e7438', leaf: '#3c602c', soil: '#5b4837',
  labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  coneflower: { petal: '#d96ca8', petalTip: '#f09cc9', disc: '#b85a1c', discCenter: '#5d2b12', stem: '#4a6b39', leaf: '#3d5e2e' },
  chamomile: { petal: '#fbf8ec', petalTip: '#ffffff', disc: '#f2c12e', discCenter: '#d49514', stem: '#5d8442', leaf: '#4c7335' },
  blackeyed: { petal: '#f2a918', petalTip: '#ffd23f', disc: '#4a2a14', discCenter: '#261408', stem: '#4b6b32', leaf: '#3d5928' },
};
export const params = settings(COLORWAYS, 'DAISY', 42, {
  stemCount: { type: 'range', default: 7, min: 1, max: 11, step: 1, label: 'Flower Stems', affects: 'geometry', describe: 'Number of blooming daisy heads.' },
  petalCount: { type: 'range', default: 20, min: 12, max: 28, step: 1, label: 'Ray Petals', affects: 'geometry', describe: 'Number of radiating ray petals per head.' },
  height: { type: 'range', default: 0.48, min: 0.28, max: 0.75, step: 0.02, label: 'Height (m)', affects: 'geometry', describe: 'Peak clump height in meters.' },
  spread: { type: 'range', default: 0.23, min: 0.1, max: 0.42, step: 0.02, label: 'Clump Spread (m)', affects: 'geometry', describe: 'Outward leaning radius of stems.' },
  bloomOpen: { type: 'range', default: 0.85, min: 0.25, max: 1.0, step: 0.05, label: 'Petal Reflex', affects: 'geometry', describe: 'From cupped morning bud to flat/reflexed bloom.' },
  petal: { type: 'color', default: BASE.petal, label: 'Ray Petal', affects: 'colors', describe: 'Inner ray petal color.' },
  disc: { type: 'color', default: BASE.disc, label: 'Disc Outer', affects: 'colors', describe: 'Outer golden disc florets.' },
  discCenter: { type: 'color', default: BASE.discCenter, label: 'Disc Center', affects: 'colors', describe: 'Inner dome floret color.' },
  stem: { type: 'color', default: BASE.stem, label: 'Stem', affects: 'colors', describe: 'Stem color.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Leaf', affects: 'colors', describe: 'Spoon-shaped leaf color.' },
});
const SEASONS = {
  spring: { stemCount: 0.45, height: 0.8, bloomOpen: 0.7 },
  autumn: { petalCount: 0, stemCount: 0.75, disc: '#6d5434', discCenter: '#4a3822', sepal: '#7a6a42', stem: '#8c7c4c', leaf: '#5e6c36' },
  winter: { stemCount: 0, leaf: '#4c5e36' },
};
export const rig = {
  blooms: { axis: 'z', range: [-12, 12], describe: 'Breeze sway of daisy stems and heads' },
  foliage: { axis: 'x', range: [-5, 5], describe: 'Subtle rustle of basal leaves' },
};
export const detach = ['blooms', 'foliage', 'soil', 'label'];
export const night = { disc: { color: '#ffd97a', intensity: 0.35, distance: 1.3, describe: 'Warm golden evening shimmer on flower discs' } };

function addSpoonLeaf(parts, pos, yaw, pitch, len, width, hex, name) {
  const g = surface(5, 2, (u, v) => {
    const w = width * (0.18 + 0.82 * pow(sin(pow(u, 0.75) * Math.PI), 0.7)) * (0.45 + 0.55 * u);
    const tooth = 1 + 0.12 * sin(u * Math.PI * 5) * u;
    const x = v * w * tooth;
    const z = u * len;
    const y = sin(u * Math.PI * 0.7) * len * 0.14 - u * u * len * 0.22 + abs(v) * width * 0.24;
    return [x, y, z];
  });
  g.rotateX(-pitch);
  g.rotateY(yaw);
  g.translate(pos.x, pos.y, pos.z);
  parts.push({ g, c: hex, n: name });
}

function addDaisyHead(parts, headMtx, petalCount, open, sc, rng, C, idx) {
  const discR = 0.017 * sc;
  // Receptacle calyx cup
  const cupPts = [[0.003 * sc, -0.014 * sc], [0.012 * sc, -0.008 * sc], [discR * 1.05, -0.002 * sc], [discR * 0.96, 0.001 * sc]];
  const cup = lathe(cupPts, 10);
  cup.applyMatrix4(headMtx);
  parts.push({ g: cup, c: C.sepal, n: `calyx_${idx}` });

  // Outer golden disc dome
  const discPts = [[discR, 0.0], [discR * 0.88, 0.0055 * sc], [discR * 0.56, 0.009 * sc], [0.0, 0.0105 * sc]];
  const disc = lathe(discPts, 12);
  disc.applyMatrix4(headMtx);
  parts.push({ g: disc, c: C.disc, n: `disc_${idx}` });

  // Inner darker center button + Fibonacci floret pips
  const inner = ball(discR * 0.48, 1);
  inner.scale(1, 0.55, 1);
  inner.translate(0, 0.0075 * sc, 0);
  inner.applyMatrix4(headMtx);
  parts.push({ g: inner, c: C.discCenter, n: `disc_center_${idx}` });

  const [pipCount, large] = crowd(14, 5);
  for (let k = 0; k < pipCount; k++) {
    const t = (k + 0.5) / pipCount;
    const r = Math.sqrt(t) * discR * 0.85;
    const a = k * GOLDEN;
    const y = (1 - t * 0.72) * 0.0098 * sc;
    const pip = ball(0.0022 * sc * large, 0);
    pip.translate(cos(a) * r, y, sin(a) * r);
    pip.applyMatrix4(headMtx);
    parts.push({ g: pip, c: t < 0.4 ? C.discCenter : C.disc, n: `floret_${idx}_${k}` });
  }

  // Radiating ray petals (2 subtle staggered tiers)
  const pLen = 0.036 * sc;
  const pW = 0.0068 * sc;
  const [n, big] = crowd(petalCount, 8);
  for (let k = 0; k < n; k++) {
    const tier = k % 2;
    const yaw = (k / n) * TAU + (rng() - 0.5) * 0.06;
    const tilt = 0.72 - open * 0.88 + (tier ? 0.09 : -0.04) + (rng() - 0.5) * 0.08;
    const len = pLen * (0.9 + rng() * 0.2);
    const evalP = (u, v) => {
      const w = pW * big * big * sin(pow(u, 0.65) * Math.PI * 0.96) * (0.35 + 0.65 * sin(u * Math.PI));
      const x = v * w;
      const z = discR * 0.86 + u * len;
      const arch = sin(u * Math.PI * 0.8) * 0.004 * sc - u * u * 0.005 * sc * open;
      const cupV = v * v * 0.0022 * sc;
      const y = arch + cupV + u * len * sin(tilt);
      return [x, y, z * cos(tilt * 0.35)];
    };
    const rot = headMtx.clone().multiply(new THREE.Matrix4().makeRotationY(yaw));
    const g1 = surface(2, 2, (u, v) => evalP(u * 0.65, v), 1);
    g1.applyMatrix4(rot);
    parts.push({ g: g1, c: C.petal, n: `petal_${idx}_${k}` });
    const g2 = surface(2, 2, (u, v) => evalP(0.65 + u * 0.35, v), 1);
    g2.applyMatrix4(rot);
    parts.push({ g: g2, c: C.petalTip, n: `petal_tip_${idx}_${k}` });
  }
  skip(rng, (petalCount - n) * 3);
}

export const createAsset = plant('oxeye-daisy', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), blooms = part('blooms'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.025], [0.08, 0.02], [0.15, 0.01], [0.18, 0]);

  // Basal rosette of spoon-shaped leaves
  const basalCount = 14 + round(p.stemCount * 0.8);
  for (let i = 0; i < basalCount; i++) {
    const yaw = i * GOLDEN + (rng() - 0.5) * 0.25;
    const r = 0.01 + rng() * 0.03;
    const len = 0.11 + rng() * 0.08;
    const pitch = 0.22 + rng() * 0.55;
    addSpoonLeaf(foliage, vec(sin(yaw) * r, 0.014, cos(yaw) * r), yaw, pitch, len, 0.022, C.leaf, `basal_leaf_${i + 1}`);
  }

  // Stems & flower heads
  for (let i = 0; i < p.stemCount; i++) {
    const a = i * GOLDEN + rng() * 0.35;
    const ring = i === 0 ? 0.12 : 0.38 + (i / p.stemCount) * 0.62;
    const h = p.height * (0.66 + (1 - ring * 0.35) * 0.32 + rng() * 0.12);
    const reach = ring * p.spread;
    const dx = cos(a), dz = sin(a);
    const curve = through(
      vec(dx * 0.02, 0.01, dz * 0.02),
      vec(dx * reach * 0.38, h * 0.42, dz * reach * 0.38),
      vec(dx * reach * 0.78, h * 0.78, dz * reach * 0.78),
      vec(dx * reach, h, dz * reach),
    );
    blooms.push({ g: tube(curve, 9, 5, 0.0048, 0.0028), c: C.stem, n: `stem_${i + 1}` });

    // 2 alternate stem leaves
    for (let l = 0; l < 2; l++) {
      const t = 0.28 + l * 0.28 + rng() * 0.08;
      const lp = curve.getPoint(t);
      addSpoonLeaf(blooms, lp, a + l * Math.PI + (rng() - 0.5) * 0.7, 0.5 + l * 0.15, 0.075 - l * 0.015, 0.014, C.leaf, `stem_leaf_${i + 1}_${l + 1}`);
    }

    const tip = curve.getPoint(1);
    const tan = curve.getTangent(1).lerp(vec(0, 1, 0), 0.38).normalize();
    const q = upTo(tan);
    const headMtx = place(tip, q);
    addDaisyHead(blooms, headMtx, round(p.petalCount), p.bloomOpen, 0.85 + rng() * 0.32, rng, C, i + 1);
  }

  if (p.showLabel) label(tag, p.labelText, 0.15, 0.12, C);
});
export default createAsset;
