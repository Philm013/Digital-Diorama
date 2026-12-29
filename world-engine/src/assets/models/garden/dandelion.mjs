/*
 * DANDELION (Bloom & Seed Clock) — Taraxacum officinale
 *
 * Licence: MIT.
 */
import * as THREE from 'three';
import { TAU, sin, cos, max, abs, GOLDEN, vec, upTo, place, through, plain, crowd, tube, ball, cone, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  petal: '#f5c418', petalInner: '#e09b0d', sepal: '#517a34', stem: '#6b8f42', stemBase: '#8f6a52', leaf: '#456e2d', seedCore: '#a8946e', achene: '#6e583b',
  pappus: '#f7f7f2', soil: '#5a4736', labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  sunset: { petal: '#f2931d', petalInner: '#c95e0c', pappus: '#fff0dc', leaf: '#4d6b2e' },
  spring: { petal: '#ffe03b', petalInner: '#f0b810', stem: '#7ca34b', leaf: '#588738' },
  frost: { petal: '#f2e89d', petalInner: '#d4c368', pappus: '#e8f2ff', leaf: '#4f6e59', stem: '#65826d' },
};
export const params = settings(COLORWAYS, 'DANDELION', 64, {
  bloomCount: { type: 'range', default: 3, min: 0, max: 6, step: 1, label: 'Golden Blooms', affects: 'geometry', describe: 'Number of bright yellow ray-petal flower heads.' },
  clockCount: { type: 'range', default: 2, min: 0, max: 5, step: 1, label: 'Seed Clocks', affects: 'geometry', describe: 'Number of spherical gossamer puffball seed heads.' },
  height: { type: 'range', default: 0.34, min: 0.18, max: 0.48, step: 0.02, label: 'Height (m)', affects: 'geometry', describe: 'Peak stalk height in meters.' },
  petal: { type: 'color', default: BASE.petal, label: 'Outer Petal', affects: 'colors', describe: 'Bright yellow outer floret color.' },
  petalInner: { type: 'color', default: BASE.petalInner, label: 'Inner Floret', affects: 'colors', describe: 'Deeper amber center florets.' },
  pappus: { type: 'color', default: BASE.pappus, label: 'Seed Puff', affects: 'colors', describe: 'Translucent parachute pappus color.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Toothed Leaf', affects: 'colors', describe: 'Jagged rosette leaf color.' },
});
const SEASONS = {
  spring: { bloomCount: 1.67, clockCount: 0.5 },
  autumn: { bloomCount: 0.34, clockCount: 0.5, leaf: '#5c6e30' },
  winter: { bloomCount: 0, clockCount: 0, leaf: '#5a6234' },
};
export const rig = {
  blooms: { axis: 'z', range: [-14, 14], describe: 'Breeze sway on golden blooms' },
  clocks: { axis: 'x', range: [-16, 16], describe: 'Delicate sway on seed-head clocks' },
  foliage: { axis: 'y', range: [-4, 4], describe: 'Subtle rosette rustle' },
};
export const detach = ['blooms', 'clocks', 'foliage', 'soil', 'label'];
export const night = { pappus: { color: '#fff6d1', intensity: 0.45, distance: 1.4, describe: 'Dreamy moonlit halo around dandelion seed clocks' } };

function addLionToothLeaf(parts, yaw, pitch, len, hex, name) {
  // Backward-pointing runcinate ("dent-de-lion") lobes
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  const teeth = [
    [0.006, 0.12],
    [0.024, 0.17],
    [0.009, 0.28],
    [0.032, 0.34],
    [0.011, 0.46],
    [0.036, 0.54],
    [0.012, 0.67],
    [0.028, 0.77],
    [0.014, 0.87],
  ];
  for (const [x, u] of teeth) sh.lineTo(x, u * len);
  sh.lineTo(0, len);
  for (let i = teeth.length - 1; i >= 0; i--) sh.lineTo(-teeth[i][0], teeth[i][1] * len);
  sh.closePath();
  const g = new THREE.ShapeGeometry(sh, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), u = y / len;
    const arch = sin(u * Math.PI * 0.65) * len * 0.14 - u * u * len * 0.22;
    pos.setXYZ(i, x, arch + abs(x) * 0.28, y);
  }
  g.rotateX(-pitch);
  g.rotateY(yaw);
  g.translate(0, 0.015, 0);
  parts.push({ g, c: hex, n: name });
}

export const createAsset = plant('dandelion', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), blooms = part('blooms'), clocks = part('clocks'), tag = part('label'),
    down = part('down', { clear: true });

  if (p.showSoil) mound(soil, C.soil, [0, 0.022], [0.09, 0.016], [0.15, 0.006], [0.17, 0]);

  // Flat spreading rosette of jagged lion-tooth leaves
  const leafCount = 13;
  for (let i = 0; i < leafCount; i++) {
    const t = i / leafCount;
    const yaw = i * GOLDEN + (rng() - 0.5) * 0.2;
    const pitch = 0.08 + (1 - t) * 0.36;
    const len = 0.12 + t * 0.08 + rng() * 0.025;
    addLionToothLeaf(foliage, yaw, pitch, len, C.leaf, `leaf_${i + 1}`);
  }

  // Golden multi-ring dandelion blooms
  for (let i = 0; i < p.bloomCount; i++) {
    const a = i * GOLDEN + 0.3;
    const h = p.height * (0.58 + rng() * 0.28);
    const reach = 0.06 + rng() * 0.08;
    const dx = cos(a), dz = sin(a);
    const curve = through(vec(dx * 0.01, 0.012, dz * 0.01), vec(dx * reach * 0.45, h * 0.5, dz * reach * 0.45), vec(dx * reach, h, dz * reach));
    blooms.push({ g: tube(curve, 8, 5, 0.0046, 0.0032), c: C.stem, n: `bloom_stem_${i + 1}` });
    const tip = curve.getPoint(1);
    const tan = curve.getTangent(1).lerp(vec(0, 1, 0), 0.5).normalize();
    const q = upTo(tan);
    const hm = place(tip, q);

    // Reflexed green involucre bracts
    const cup = cone(0.014, 0.016, 8);
    cup.rotateX(Math.PI);
    cup.translate(0, -0.004, 0);
    cup.applyMatrix4(hm);
    blooms.push({ g: cup, c: C.sepal, n: `bloom_cup_${i + 1}` });

    // 4 concentric dense tiers of ray-floret blades
    const tiers = [
      { n: 18, len: 0.032, tilt: 0.18, y: 0.001, col: C.petal },
      { n: 15, len: 0.026, tilt: 0.45, y: 0.004, col: C.petal },
      { n: 12, len: 0.019, tilt: 0.78, y: 0.007, col: C.petalInner },
      { n: 8, len: 0.012, tilt: 1.12, y: 0.01, col: C.petalInner },
    ];
    tiers.forEach((tr, ti) => {
      const [n, big] = crowd(tr.n, 5);
      for (let k = 0; k < n; k++) {
        const ya = (k / n) * TAU + ti * 0.25;
        const pGeo = new THREE.PlaneGeometry(0.0042 * big * big, tr.len, 1, plain() ? 1 : 2);
        pGeo.translate(0, tr.len * 0.5, 0);
        pGeo.rotateX(Math.PI * 0.5 - tr.tilt);
        pGeo.rotateY(ya);
        pGeo.translate(0, tr.y, 0);
        pGeo.applyMatrix4(hm);
        blooms.push({ g: pGeo, c: tr.col, n: `ray_${i + 1}_${ti}_${k}` });
      }
    });
  }

  // Gossamer spherical seed-head "clocks"
  for (let i = 0; i < p.clockCount; i++) {
    const a = i * GOLDEN + 1.85;
    const h = p.height * (0.78 + rng() * 0.26);
    const reach = 0.05 + rng() * 0.09;
    const dx = cos(a), dz = sin(a);
    const curve = through(vec(dx * 0.01, 0.012, dz * 0.01), vec(dx * reach * 0.5, h * 0.55, dz * reach * 0.5), vec(dx * reach, h, dz * reach));
    clocks.push({ g: tube(curve, 8, 5, 0.0042, 0.0028), c: C.stemBase, n: `clock_stem_${i + 1}` });
    const tip = curve.getPoint(1);
    const core = ball(0.0075, 1);
    core.translate(tip.x, tip.y, tip.z);
    clocks.push({ g: core, c: C.seedCore, n: `clock_core_${i + 1}` });

    // Fibonacci sphere of radial parachute stalks + delicate translucent pappus umbrellas
    const [seedN, big] = crowd(34, 10);
    const radius = 0.036 + rng() * 0.008;
    for (let s = 0; s < seedN; s++) {
      const y = 1 - (s / (seedN - 1)) * 1.82; // leave tiny opening at stem base
      const rr = Math.sqrt(max(0, 1 - y * y));
      const th = s * GOLDEN;
      const dir = vec(cos(th) * rr, y, sin(th) * rr).normalize();
      const p1 = tip.clone().addScaledVector(dir, 0.006);
      const p2 = tip.clone().addScaledVector(dir, radius);
      if (!plain()) wire(clocks, [p1.x, p1.y, p1.z], [p2.x, p2.y, p2.z], C.achene, 0.00055, 3, `stalk_${i + 1}_${s}`);
      const umb = cone(0.0095 * big, 0.0055 * big, 5, true);
      umb.rotateX(Math.PI);
      const q = upTo(dir);
      umb.applyMatrix4(place(p2, q));
      down.push({ g: umb, c: C.pappus, n: `pappus_${i + 1}_${s}` });
    }
  }

  if (p.showLabel) label(tag, p.labelText, 0.14, 0.11, C);
});
export default createAsset;
