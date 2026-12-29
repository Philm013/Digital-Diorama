/*
 * MONSTERA DELICIOSA — Swiss Cheese Plant
 *
 * Licence: MIT.
 */
import * as THREE from 'three';
import { TAU, sin, cos, max, min, round, abs, GOLDEN, vec, through, plain, tube, lathe, rod, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  leaf: '#235c34', leafYoung: '#3e8547', midrib: '#5ea155', stem: '#376e39', root: '#7d6246', pot: '#b86342', potRim: '#c97450', soil: '#4a392b',
  labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  thai: { leaf: '#2d663f', leafYoung: '#d8e0b8', midrib: '#e6ebd0', pot: '#d9d2c5', potRim: '#e8e2d5' },
  jade: { leaf: '#1d6b52', leafYoung: '#3a9975', midrib: '#6ec49c', pot: '#4a5c58', potRim: '#5c706b' },
  deep: { leaf: '#183d26', leafYoung: '#2a5e39', midrib: '#497d50', pot: '#3b3734', potRim: '#4f4a46' },
};
export const params = settings(COLORWAYS, 'MONSTERA', 14, {
  leafCount: { type: 'range', default: 8, min: 4, max: 12, step: 1, label: 'Fenestrated Leaves', affects: 'geometry', describe: 'Number of broad split-leaf blades.' },
  height: { type: 'range', default: 0.98, min: 0.65, max: 1.35, step: 0.04, label: 'Height (m)', affects: 'geometry', describe: 'Overall plant height in meters.' },
  potted: { type: 'toggle', default: false, label: 'Terracotta Pot', affects: 'geometry', describe: 'Seat plant inside a hollow turned terracotta planter.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Mature Leaf', affects: 'colors', describe: 'Deep glossy green blade.' },
  leafYoung: { type: 'color', default: BASE.leafYoung, label: 'Young Leaf', affects: 'colors', describe: 'Fresh upper unfurled leaf.' },
  stem: { type: 'color', default: BASE.stem, label: 'Petiole', affects: 'colors', describe: 'Curving leaf stem color.' },
  pot: { type: 'color', default: BASE.pot, label: 'Planter', affects: 'colors', describe: 'Optional terracotta vessel color.' },
});
export const rig = { canopy: { axis: 'z', range: [-6, 6], describe: 'Slow heavy tropical sway on broad leaves' } };
export const detach = ['canopy', 'roots', 'pot', 'soil', 'label'];
export const night = { leafYoung: { color: '#78d99a', intensity: 0.3, distance: 1.8, describe: 'Cool conservatory night bounce light' } };

function makeMonsteraLeaf(size, mature) {
  // Heart-shaped outline with deep slits in its margin
  const s = size;
  const rightSide = mature // (four lobes, a slit after each)
    ? [[0, 0], [0.14, -0.1], [0.34, -0.08], [0.46, 0.06], [0.48, 0.19], [0.24, 0.25], [0.25, 0.29], [0.5, 0.29], [0.49, 0.43],
      [0.22, 0.46], [0.23, 0.5], [0.44, 0.54], [0.39, 0.67], [0.19, 0.66], [0.2, 0.7], [0.32, 0.78], [0.2, 0.9], [0, 1]]
    : [[0, 0], [0.16, -0.09], [0.36, -0.04], [0.46, 0.16], [0.44, 0.42], [0.24, 0.46], [0.25, 0.5], [0.39, 0.56], [0.26, 0.82], [0, 1]];
  const sh = new THREE.Shape();
  sh.moveTo(rightSide[0][0] * s, rightSide[0][1] * s);
  for (let i = 1; i < rightSide.length; i++) sh.lineTo(rightSide[i][0] * s, rightSide[i][1] * s);
  for (let i = rightSide.length - 2; i >= 1; i--) sh.lineTo(-rightSide[i][0] * s, rightSide[i][1] * s);
  sh.closePath();

  // Oval holes cut through the leaf
  if (mature) {
    const holes = [[0.12, 0.36, 0.036, 0.022], [-0.12, 0.36, 0.036, 0.022], [0.11, 0.58, 0.03, 0.019], [-0.11, 0.58, 0.03, 0.019]];
    for (const [hx, hy, rx, ry] of holes) {
      const hole = new THREE.Path();
      hole.absellipse(hx * s, hy * s, rx * s, ry * s, 0, TAU, true, 0);
      sh.holes.push(hole);
    }
  }

  const g = new THREE.ShapeGeometry(sh, plain() ? 3 : 6);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const u = max(0, min(1, y / s));
    const arch = sin(u * Math.PI * 0.65) * s * 0.09 - u * u * s * 0.24;
    const fold = abs(x) * 0.16;
    const ripple = sin(u * Math.PI * 4) * 0.004 * (abs(x) / (s * 0.4));
    pos.setXYZ(i, x, arch + fold + ripple, y);
  }
  return g;
}

export const createAsset = plant('monstera', { COLORWAYS, params }, (p, C, rng, part) => {
  const pot = part('pot'), soil = part('soil'), roots = part('roots'), canopy = part('canopy'), tag = part('label');
  const baseY = p.potted ? 0.24 : 0.01;

  if (p.potted) {
    // Hollow turned terracotta pot with real wall thickness & recessed interior
    const potPts = [[0.0, 0.0], [0.14, 0.0], [0.19, 0.22], [0.205, 0.225], [0.205, 0.275], [0.18, 0.275], [0.175, 0.23], [0.13, 0.02], [0.0, 0.02]];
    pot.push({ g: lathe(potPts, 18), c: C.pot, n: 'terracotta_pot' });
    const rim = new THREE.TorusGeometry(0.193, 0.012, 6, 18);
    rim.rotateX(Math.PI * 0.5);
    rim.translate(0, 0.272, 0);
    pot.push({ g: rim, c: C.potRim, n: 'pot_rim' });
    if (p.showSoil) {
      const disc = rod(0.176, 0.17, 0.025, 16);
      disc.translate(0, 0.235, 0);
      soil.push({ g: disc, c: C.soil, n: 'potting_soil' });
    }
  } else if (p.showSoil) mound(soil, C.soil, [0, 0.04], [0.14, 0.032], [0.24, 0.014], [0.28, 0]);

  // Thick central climbing stem
  const sc = p.height / 0.98;
  const mainH = 0.28 * sc;
  const mainCurve = through(vec(0, baseY, 0), vec(0.02, baseY + mainH * 0.5, -0.01), vec(-0.01, baseY + mainH, 0.02));
  canopy.push({ g: tube(mainCurve, 6, 7, 0.024 * sc, 0.018 * sc), c: C.stem, n: 'main_stem' });

  // Curving brown aerial roots anchoring down
  for (let r = 0; r < 3; r++) {
    const a = r * 2.1 + 0.5;
    const sp = mainCurve.getPoint(0.35 + r * 0.22);
    const rc = through(sp, vec(cos(a) * 0.09, baseY + 0.1, sin(a) * 0.09), vec(cos(a) * 0.13, baseY, sin(a) * 0.13));
    roots.push({ g: tube(rc, 7, 4, 0.0045, 0.003), c: C.root, n: `aerial_root_${r + 1}` });
  }

  // Sculptural arching petioles & fenestrated leaves
  const lN = round(p.leafCount);
  for (let i = 0; i < lN; i++) {
    const t = i / max(1, lN - 1);
    const yaw = i * GOLDEN + (rng() - 0.5) * 0.3;
    const origin = mainCurve.getPoint(0.15 + t * 0.82);
    const reach = (0.36 - t * 0.14 + rng() * 0.08) * sc;
    const topY = baseY + (0.38 + t * 0.44 + rng() * 0.08) * sc;
    const dx = sin(yaw), dz = cos(yaw);
    const curve = through(origin, vec(dx * reach * 0.35, origin.y + (topY - origin.y) * 0.55, dz * reach * 0.35), vec(dx * reach, topY, dz * reach));
    canopy.push({ g: tube(curve, 9, 6, 0.011 * sc, 0.006 * sc), c: C.stem, n: `petiole_${i + 1}` });

    const tip = curve.getPoint(1);
    const mature = t < 0.78;
    const lSize = (mature ? 0.34 + rng() * 0.08 : 0.24 + rng() * 0.05) * sc;
    const leafGeo = makeMonsteraLeaf(lSize, mature);
    const pitch = 0.42 - t * 0.22 + (rng() - 0.5) * 0.15;
    leafGeo.rotateX(pitch);
    leafGeo.rotateY(yaw);
    leafGeo.translate(tip.x, tip.y, tip.z);
    canopy.push({ g: leafGeo, c: mature ? C.leaf : C.leafYoung, n: `leaf_${i + 1}` });

    // Raised pale midrib spine
    const ribEnd = vec(0, -lSize * 0.12, lSize * 0.82)
      .applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))
      .add(tip);
    wire(canopy, [tip.x, tip.y + 0.003, tip.z], [ribEnd.x, ribEnd.y + 0.003, ribEnd.z], C.midrib, 0.0038 * sc, 4, `midrib_${i + 1}`, 0.65);
  }

  if (p.showLabel) label(tag, p.labelText, p.potted ? 0.09 : 0.22, p.potted ? 0.11 : 0.18, C, { y: baseY });
});
export default createAsset;
