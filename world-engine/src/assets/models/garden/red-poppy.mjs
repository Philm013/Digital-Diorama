/*
 * RED CORN POPPY — Papaver rhoeas
 *
 * Licence: MIT.
 */
import * as THREE from 'three';
import { TAU, sin, cos, max, min, round, pow, abs, GOLDEN, vec, upTo, place, through, crowd, tube, surface, lathe, ball, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  petal: '#d92b2b', petalEdge: '#ef4436', blotch: '#241418', capsule: '#6f8d4e', stamen: '#2c2226', pollen: '#c7b36a', stem: '#4b6f38', leaf: '#3f6330',
  sepal: '#5b7c3e', soil: '#5a4636', labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  california: { petal: '#f07b18', petalEdge: '#ffb129', blotch: '#b84308', capsule: '#7d8f44', stamen: '#d98a12', pollen: '#ffe270', stem: '#547a52', leaf: '#4b7350' },
  shirley: { petal: '#f29eb0', petalEdge: '#fde4e9', blotch: '#fff3f5', capsule: '#7b995b', stamen: '#e0c96e', pollen: '#fff0a8', stem: '#567a42', leaf: '#496e38' },
  moonlight: { petal: '#f3efe6', petalEdge: '#ffffff', blotch: '#3b3342', capsule: '#6f8566', stamen: '#463f4f', pollen: '#e5d89b', stem: '#4d6b53', leaf: '#3f5c47' },
};
export const params = settings(COLORWAYS, 'POPPY', 17, {
  stemCount: { type: 'range', default: 5, min: 1, max: 9, step: 1, label: 'Blooming Stems', affects: 'geometry', describe: 'Number of flowering poppy stems.' },
  budCount: { type: 'range', default: 3, min: 0, max: 5, step: 1, label: 'Nodding Buds', affects: 'geometry', describe: 'Number of drooping unopened buds.' },
  height: { type: 'range', default: 0.56, min: 0.35, max: 0.85, step: 0.02, label: 'Height (m)', affects: 'geometry', describe: 'Peak stem height in meters.' },
  spread: { type: 'range', default: 0.24, min: 0.1, max: 0.45, step: 0.02, label: 'Clump Spread (m)', affects: 'geometry', describe: 'Horizontal leaning radius of stems.' },
  bloomOpen: { type: 'range', default: 0.82, min: 0.25, max: 1.0, step: 0.05, label: 'Bloom Openness', affects: 'geometry', describe: 'How widely the 4 crinkled petals unfurl.' },
  petal: { type: 'color', default: BASE.petal, label: 'Petal', affects: 'colors', describe: 'Main petal blade color.' },
  petalEdge: { type: 'color', default: BASE.petalEdge, label: 'Petal Rim', affects: 'colors', describe: 'Outer crinkled petal margin color.' },
  blotch: { type: 'color', default: BASE.blotch, label: 'Basal Blotch', affects: 'colors', describe: 'Dark velvety spot at petal base.' },
  capsule: { type: 'color', default: BASE.capsule, label: 'Seed Capsule', affects: 'colors', describe: 'Central ribbed poppy ovary.' },
  stem: { type: 'color', default: BASE.stem, label: 'Stem', affects: 'colors', describe: 'Slender arching stem color.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Foliage', affects: 'colors', describe: 'Lobed basal leaf color.' },
});
const SEASONS = {
  spring: { stemCount: 0.2, budCount: 1.34, height: 0.8 },
  autumn: { bloomOpen: 0, budCount: 0, capsule: '#ab976a', stem: '#9a8a5a', leaf: '#857645' },
  winter: { bloomOpen: 0, budCount: 0, stemCount: 0.4, height: 0.85, capsule: '#8c7d5e', stem: '#857858', leaf: '#5c7040' },
};
export const rig = {
  blooms: { axis: 'z', range: [-10, 10], describe: 'Gentle breeze sway on flowering stems' },
  buds: { axis: 'x', range: [-12, 12], describe: 'Nodding sway on unopened buds' },
  foliage: { axis: 'y', range: [-6, 6], describe: 'Subtle twist on basal leaf rosette' },
};
export const detach = ['blooms', 'buds', 'foliage', 'soil', 'label'];
export const night = { pollen: { color: '#ff9466', intensity: 0.35, distance: 1.4, describe: 'Soft warm dusk glow over poppy cups' } };

function addPoppyPetal(parts, headMtx, yaw, open, scale, phase, isInner, C, idx) {
  const len = (isInner ? 0.052 : 0.058) * scale;
  const maxW = (isInner ? 0.046 : 0.054) * scale;
  const tilt = 1.08 - open * 0.82 + (isInner ? 0.14 : 0);
  const evalPt = (u, v) => {
    const w = maxW * pow(sin(pow(u, 0.62) * Math.PI * 0.86), 0.72) * (0.18 + 0.82 * u);
    const x = v * w;
    const cup = v * v * 0.018 * scale * (0.35 + 0.65 * u);
    const ruffle = sin(v * Math.PI * 2.5 + phase) * 0.0045 * scale * u * u;
    const arch = sin(u * Math.PI * 0.78) * 0.022 * scale * (1.2 - open * 0.45);
    const zLocal = u * len;
    const yLocal = arch + cup + ruffle;
    const ct = cos(tilt), st = sin(tilt);
    return [x, yLocal * ct + zLocal * st, zLocal * ct - yLocal * st];
  };
  const bands = [
    { u0: 0.0, u1: 0.28, seg: 2, col: C.blotch, tag: 'blotch' },
    { u0: 0.28, u1: 0.78, seg: 3, col: C.petal, tag: 'petal' },
    { u0: 0.78, u1: 1.0, seg: 2, col: C.petalEdge, tag: 'rim' },
  ];
  const localMtx = new THREE.Matrix4().makeRotationY(yaw);
  const finalMtx = headMtx.clone().multiply(localMtx);
  for (const b of bands) {
    const g = surface(b.seg, 5, (u, v) => evalPt(b.u0 + (b.u1 - b.u0) * u, v), 1);
    g.applyMatrix4(finalMtx);
    parts.push({ g, c: b.col, n: `petal_${idx}_${b.tag}` });
  }
}

function addPoppyLeaf(parts, basePos, yaw, pitch, len, C, name) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.lineTo(0.008, len * 0.14);
  sh.lineTo(0.028, len * 0.22);
  sh.lineTo(0.011, len * 0.3);
  sh.lineTo(0.036, len * 0.44);
  sh.lineTo(0.013, len * 0.52);
  sh.lineTo(0.03, len * 0.68);
  sh.lineTo(0.01, len * 0.77);
  sh.lineTo(0.017, len * 0.9);
  sh.lineTo(0, len);
  sh.lineTo(-0.017, len * 0.9);
  sh.lineTo(-0.01, len * 0.77);
  sh.lineTo(-0.03, len * 0.68);
  sh.lineTo(-0.013, len * 0.52);
  sh.lineTo(-0.036, len * 0.44);
  sh.lineTo(-0.011, len * 0.3);
  sh.lineTo(-0.028, len * 0.22);
  sh.lineTo(-0.008, len * 0.14);
  sh.closePath();
  const geo = new THREE.ShapeGeometry(sh, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const u = max(0, min(1, y / len));
    const droop = -u * u * len * 0.36;
    const fold = abs(x) * 0.32;
    pos.setXYZ(i, x, droop + fold, y);
  }
  geo.rotateX(-pitch);
  geo.rotateY(yaw);
  geo.translate(basePos.x, basePos.y, basePos.z);
  parts.push({ g: geo, c: C.leaf, n: name });
}

export const createAsset = plant('red-poppy', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), blooms = part('blooms'), buds = part('buds'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.028], [0.07, 0.024], [0.13, 0.014], [0.17, 0]);

  // Basal lobed leaf rosette
  const leafCount = 9 + round(p.stemCount * 0.7);
  for (let i = 0; i < leafCount; i++) {
    const yaw = (i / leafCount) * TAU + (rng() - 0.5) * 0.35;
    const pitch = 0.25 + rng() * 0.45;
    const len = (0.14 + rng() * 0.09) * (0.75 + p.height * 0.45);
    const r0 = 0.015 + rng() * 0.025;
    addPoppyLeaf(foliage, vec(sin(yaw) * r0, 0.022, cos(yaw) * r0), yaw, pitch + 0.08, len, C, `basal_leaf_${i + 1}`);
  }

  // Flowering stems & blooms
  for (let i = 0; i < p.stemCount; i++) {
    const a = i * GOLDEN + rng() * 0.4;
    const h = p.height * (0.72 + rng() * 0.32);
    const reach = (i === 0 && p.stemCount > 2 ? 0.25 : 0.5 + rng() * 0.55) * p.spread;
    const bx = cos(a) * 0.025, bz = sin(a) * 0.025;
    const mx = cos(a) * reach * 0.55 + (rng() - 0.5) * 0.04;
    const mz = sin(a) * reach * 0.55 + (rng() - 0.5) * 0.04;
    const tx = cos(a) * reach, tz = sin(a) * reach;
    const curve = through(vec(bx, 0.01, bz), vec(mx * 0.6, h * 0.38, mz * 0.6), vec(mx, h * 0.72, mz), vec(tx, h, tz));
    blooms.push({ g: tube(curve, 10, 6, 0.0055, 0.0032), c: C.stem, n: `stem_${i + 1}` });

    // Small stem leaf
    const lp = curve.getPoint(0.36 + rng() * 0.14);
    addPoppyLeaf(blooms, lp, a + (rng() - 0.5) * 1.4, 0.55, 0.09 + rng() * 0.04, C, `stem_leaf_${i + 1}`);

    // Orient flower head slightly outward/upward
    const tip = curve.getPoint(1);
    const tan = curve.getTangent(1).lerp(vec(0, 1, 0), 0.55).normalize();
    const q = upTo(tan);
    const headMtx = place(tip, q);
    const sc = 0.85 + rng() * 0.32;

    // 4 broad overlapping crinkled petals (2 outer, 2 inner); without them the seed capsule is ripe
    const baseYaw = rng() * Math.PI, ripe = p.bloomOpen <= 0, size = ripe ? sc * 1.7 : sc;
    for (let k = 0; k < 4 && !ripe; k++) {
      addPoppyPetal(blooms, headMtx, baseYaw + k * Math.PI * 0.5, p.bloomOpen, sc, rng() * 6.28, k % 2 === 1, C, `${i + 1}_${k + 1}`);
    }

    // Ribbed seed capsule
    const cap = lathe([[0.002, -0.002], [0.0075 * size, 0.004 * size], [0.0095 * size, 0.012 * size], [0.0085 * size, 0.018 * size], [0.0115 * size, 0.02 * size], [0, 0.022 * size]], 8);
    cap.applyMatrix4(headMtx);
    blooms.push({ g: cap, c: C.capsule, n: `capsule_${i + 1}` });

    // Stamen ring & golden pollen anthers
    const [stCount, big] = crowd(12, 5);
    for (let s = 0; s < stCount && !ripe; s++) {
      const sa = (s / stCount) * TAU;
      const rIn = 0.008 * sc, rOut = 0.017 * sc;
      const p1 = vec(cos(sa) * rIn, 0.004 * sc, sin(sa) * rIn).applyMatrix4(headMtx);
      const p2 = vec(cos(sa) * rOut, 0.016 * sc, sin(sa) * rOut).applyMatrix4(headMtx);
      wire(blooms, [p1.x, p1.y, p1.z], [p2.x, p2.y, p2.z], C.stamen, 0.001 * big, 4, `stamen_${i + 1}_${s}`, 0.8);
      const anth = ball(0.0024 * sc * big, 0);
      anth.translate(p2.x, p2.y, p2.z);
      blooms.push({ g: anth, c: C.pollen, n: `anther_${i + 1}_${s}` });
    }
  }

  // Nodding unopened buds
  for (let b = 0; b < p.budCount; b++) {
    const a = b * GOLDEN + 1.1 + rng() * 0.5;
    const h = p.height * (0.52 + rng() * 0.28);
    const reach = (0.45 + rng() * 0.55) * p.spread;
    const dirX = cos(a), dirZ = sin(a);
    const curve = through(
      vec(dirX * 0.02, 0.01, dirZ * 0.02),
      vec(dirX * reach * 0.45, h * 0.58, dirZ * reach * 0.45),
      vec(dirX * reach * 0.85, h, dirZ * reach * 0.85),
      vec(dirX * (reach + 0.03), h - 0.015, dirZ * (reach + 0.03)),
      vec(dirX * (reach + 0.042), h - 0.055, dirZ * (reach + 0.042)),
    );
    buds.push({ g: tube(curve, 11, 5, 0.0046, 0.0028), c: C.stem, n: `bud_stem_${b + 1}` });
    const tip = curve.getPoint(1);
    const tan = curve.getTangent(1).normalize();
    const q = upTo(tan);
    const bm = place(tip, q);
    const budPts = [[0.002, 0], [0.012, 0.009], [0.014, 0.02], [0.008, 0.03], [0.0, 0.035]];
    const budGeo = lathe(budPts, 8);
    budGeo.applyMatrix4(bm);
    buds.push({ g: budGeo, c: C.sepal, n: `bud_sepal_${b + 1}` });
    // Tiny peeking petal crease at tip
    const peek = ball(0.005, 0);
    peek.scale(0.8, 1.3, 0.8);
    peek.translate(0, 0.031, 0);
    peek.applyMatrix4(bm);
    buds.push({ g: peek, c: C.petal, n: `bud_peek_${b + 1}` });
  }

  if (p.showLabel) label(tag, p.labelText, 0.14, 0.12, C);
});
export default createAsset;
