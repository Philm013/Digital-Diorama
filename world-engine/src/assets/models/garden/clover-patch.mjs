/*
 * CLOVER & MOSS PATCH — Trifolium repens
 *
 * Licence: MIT.
 */
import { TAU, sin, cos, max, min, round, GOLDEN, vec, upTo, place, crowd, mesh, lathe, ball, cone, wire, label, settings, plant } from './kit.mjs';

const BASE = {
  leaf: '#3f8236', leafLight: '#5ca348', leafLucky: '#4cb54c', stem: '#5b8c42', bloom: '#f5f2e9', bloomBase: '#e8b7c4', moss: '#597d3b', stone: '#8f8b82',
  soil: '#544233', labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  crimson: { bloom: '#d94163', bloomBase: '#8f243e', leaf: '#387032', leafLight: '#4e8c40' },
  shamrock: { leaf: '#298a3e', leafLight: '#47b357', leafLucky: '#69d96e', bloom: '#faf7d4', bloomBase: '#d9cf82' },
  autumn: { leaf: '#6e7d32', leafLight: '#999e42', moss: '#7a7536', bloom: '#e8d4b5', bloomBase: '#b88a6a' },
};
export const params = settings(COLORWAYS, 'CLOVER', 7, {
  cloverCount: { type: 'range', default: 34, min: 16, max: 52, step: 2, label: 'Clover Sprigs', affects: 'geometry', describe: 'Number of trifoliate clover stems.' },
  bloomCount: { type: 'range', default: 6, min: 0, max: 12, step: 1, label: 'Clover Blossoms', affects: 'geometry', describe: 'Number of globular pom-pom clover flowers.' },
  luckyFourLeaf: { type: 'range', default: 2, min: 0, max: 5, step: 1, label: '4-Leaf Clovers', affects: 'geometry', describe: 'Hidden lucky 4-leaf clovers tucked in the patch.' },
  radius: { type: 'range', default: 0.42, min: 0.25, max: 0.65, step: 0.02, label: 'Patch Radius (m)', affects: 'geometry', describe: 'Radius of the mossy groundcover cushion.' },
  showSoil: { type: 'toggle', default: true, label: 'Moss Cushion', affects: 'geometry', describe: 'Show undulating mossy base & pebbles.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Clover Leaf', affects: 'colors', describe: 'Main trifoliate leaflet green.' },
  leafLucky: { type: 'color', default: BASE.leafLucky, label: '4-Leaf Tint', affects: 'colors', describe: 'Bright emerald tint on lucky clovers.' },
  bloom: { type: 'color', default: BASE.bloom, label: 'Blossom Top', affects: 'colors', describe: 'Upper pom-pom floret petals.' },
  moss: { type: 'color', default: BASE.moss, label: 'Moss Mound', affects: 'colors', describe: 'Soft cushion moss color.' },
});
const SEASONS = {
  spring: { bloomCount: 0.35, leaf: '#4a9440', leafLight: '#6cb457' },
  autumn: { bloomCount: 0.35, leaf: '#55783a', leafLight: '#74904a' },
  winter: { bloomCount: 0, cloverCount: 0.6, leaf: '#4d6a3a', leafLight: '#63793f' },
};
export const rig = {
  clovers: { axis: 'z', range: [-8, 8], describe: 'Soft ground-level breeze ripple' },
  blooms: { axis: 'x', range: [-10, 10], describe: 'Gentle nod on clover flower heads' },
};
export const detach = ['clovers', 'blooms', 'stones', 'soil', 'label'];
export const night = { bloom: { color: '#fff3d6', intensity: 0.3, distance: 1.3, describe: 'Warm meadow firefly shimmer over clover blossoms' } };

function makeCloverHead(leaflets, sz) {
  // Each leaflet is a crisp obcordate (notched heart) 4-triangle fan with subtle V-fold
  const verts = [];
  for (let k = 0; k < leaflets; k++) {
    const a = (k / leaflets) * TAU;
    const ca = cos(a), sa = sin(a);
    const rot = (x, y, z) => [x * ca - z * sa, y, x * sa + z * ca];
    const p0 = rot(0, 0.0, 0.001);
    const pL1 = rot(-sz * 0.56, sz * 0.12, sz * 0.52);
    const pL2 = rot(-sz * 0.36, sz * 0.06, sz * 0.96);
    const pN = rot(0, -sz * 0.04, sz * 0.78); // classic heart notch
    const pR2 = rot(sz * 0.36, sz * 0.06, sz * 0.96);
    const pR1 = rot(sz * 0.56, sz * 0.12, sz * 0.52);
    verts.push(...p0, ...pL1, ...pL2, ...p0, ...pL2, ...pN, ...p0, ...pN, ...pR2, ...p0, ...pR2, ...pR1);
  }
  return mesh(verts);
}

export const createAsset = plant('clover-patch', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), stones = part('stones'), clovers = part('clovers'), blooms = part('blooms'), tag = part('label');
  const R = p.radius;
  const moundY = (x, z) => {
    const d = Math.hypot(x, z) / R;
    if (d >= 1) return 0;
    return (1 - d * d) * 0.048 + sin(x * 9) * cos(z * 9) * 0.006 * (1 - d);
  };

  if (p.showSoil) {
    // Organic undulating mossy cushion via LatheGeometry + soft perturbation
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      pts.push([t * R, (1 - t * t) * 0.048]);
    }
    const moss = lathe(pts, 20);
    const pos = moss.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      if (Math.hypot(x, z) < R * 0.96) pos.setY(i, moundY(x, z));
    }
    soil.push({ g: moss, c: C.moss, n: 'moss_cushion' });

    // 4 smooth nestled garden pebbles
    for (let s = 0; s < 4; s++) {
      const a = s * 1.65 + rng() * 0.5;
      const rr = R * (0.35 + rng() * 0.45);
      const sx = cos(a) * rr, sz = sin(a) * rr;
      const peb = ball(0.028 + rng() * 0.022, 1);
      peb.scale(1.2, 0.52, 0.95);
      peb.rotateY(rng() * Math.PI);
      peb.translate(sx, moundY(sx, sz) + 0.004, sz);
      stones.push({ g: peb, c: C.stone, n: `pebble_${s + 1}` });
    }
  }

  // Three-leaved (and lucky four-leaved) clover sprigs
  const cN = round(p.cloverCount);
  const luckyN = min(cN, round(p.luckyFourLeaf));
  for (let i = 0; i < cN; i++) {
    const a = i * GOLDEN + (rng() - 0.5) * 0.35;
    const rr = Math.sqrt((i + 0.5) / cN) * R * 0.88;
    const x = cos(a) * rr, z = sin(a) * rr;
    const y0 = p.showSoil ? moundY(x, z) : 0;
    const h = 0.045 + rng() * 0.065;
    const tx = x + (rng() - 0.5) * 0.035;
    const tz = z + (rng() - 0.5) * 0.035;
    wire(clovers, [x, y0, z], [tx, y0 + h, tz], C.stem, 0.0016, 4, `petiole_${i + 1}`, 0.8);

    const isLucky = i < luckyN;
    const sz = isLucky ? 0.026 : 0.019 + rng() * 0.011;
    const head = makeCloverHead(isLucky ? 4 : 3, sz);
    head.rotateX((rng() - 0.5) * 0.35);
    head.rotateZ((rng() - 0.5) * 0.35);
    head.rotateY(rng() * TAU);
    head.translate(tx, y0 + h, tz);
    const col = isLucky ? C.leafLucky : i % 3 === 0 ? C.leafLight : C.leaf;
    clovers.push({ g: head, c: col, n: isLucky ? `lucky_four_leaf_${i + 1}` : `clover_${i + 1}` });
  }

  // Globular pom-pom clover blossoms
  const bN = round(p.bloomCount);
  for (let i = 0; i < bN; i++) {
    const a = i * GOLDEN + 0.9;
    const rr = (0.18 + rng() * 0.58) * R;
    const x = cos(a) * rr, z = sin(a) * rr;
    const y0 = p.showSoil ? moundY(x, z) : 0;
    const h = 0.11 + rng() * 0.07;
    const tx = x + (rng() - 0.5) * 0.03;
    const tz = z + (rng() - 0.5) * 0.03;
    wire(blooms, [x, y0, z], [tx, y0 + h, tz], C.stem, 0.0022, 4, `bloom_stem_${i + 1}`, 0.8);

    // Radiating tiny floret cones forming a fluffy pom-pom
    const [fN, big] = crowd(14, 5);
    for (let k = 0; k < fN; k++) {
      const y = 1 - (k / (fN - 1)) * 1.45;
      const fr = Math.sqrt(max(0, 1 - y * y));
      const th = k * GOLDEN;
      const dir = vec(cos(th) * fr, y, sin(th) * fr).normalize();
      const bud = cone(0.0052 * big, 0.014 * big, 4);
      const q = upTo(dir);
      const pos = vec(tx, y0 + h, tz).addScaledVector(dir, 0.009);
      bud.applyMatrix4(place(pos, q));
      blooms.push({ g: bud, c: y < 0.05 ? C.bloomBase : C.bloom, n: `floret_${i + 1}_${k}` });
    }
  }

  if (p.showLabel) label(tag, p.labelText, R * 0.68, R * 0.55, C);
});
export default createAsset;
