/*
 * BIRD OF PARADISE — Strelitzia reginae
 *
 * Licence: MIT.
 */
import { TAU, sin, cos, max, round, pow, abs, vec, turned, place, through, tube, surface, cone, rod, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  sepal: '#f26b16', sepalTip: '#ff9e24', arrow: '#234bb8', spathe: '#476b4c', spatheRim: '#a83d4c', petiole: '#4b7343', leaf: '#2f6138', leafLight: '#427a48',
  midrib: '#7da35d', soil: '#554233', labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  mandela: { sepal: '#f2c11d', sepalTip: '#ffe45e', arrow: '#2b55c4', spatheRim: '#b85b35' },
  nicolai: { sepal: '#f2f0e8', sepalTip: '#ffffff', arrow: '#2c3d6e', spathe: '#3d3345', spatheRim: '#694a63' },
  sunset: { sepal: '#e03e2d', sepalTip: '#ff8a3d', arrow: '#4a2b9c', spatheRim: '#d9534f' },
};
export const params = settings(COLORWAYS, 'STRELITZIA', 21, {
  leafCount: { type: 'range', default: 9, min: 5, max: 14, step: 1, label: 'Paddle Leaves', affects: 'geometry', describe: 'Number of tall architectural banana-like leaves.' },
  bloomCount: { type: 'range', default: 3, min: 1, max: 4, step: 1, label: 'Crane Blooms', affects: 'geometry', describe: 'Number of beak-spathe flower heads.' },
  height: { type: 'range', default: 1.22, min: 0.85, max: 1.65, step: 0.05, label: 'Height (m)', affects: 'geometry', describe: 'Peak clump height in meters.' },
  sepal: { type: 'color', default: BASE.sepal, label: 'Crest Sepal', affects: 'colors', describe: 'Upright fiery-orange crest petals.' },
  arrow: { type: 'color', default: BASE.arrow, label: 'Arrow Petal', affects: 'colors', describe: 'Cobalt-blue fused nectary arrow.' },
  spathe: { type: 'color', default: BASE.spathe, label: 'Beak Spathe', affects: 'colors', describe: 'Boat-shaped green bract sheath.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Paddle Leaf', affects: 'colors', describe: 'Leathery tropical leaf blade.' },
});
export const rig = {
  blooms: { axis: 'z', range: [-8, 8], describe: 'Architectural sway of crane flower stalks' },
  foliage: { axis: 'x', range: [-5, 5], describe: 'Slow tropical breeze on paddle leaves' },
};
export const detach = ['blooms', 'foliage', 'soil', 'label'];
export const night = { sepalTip: { color: '#ff9447', intensity: 0.45, distance: 2.0, describe: 'Warm exotic dusk glow on crest petals' } };

function addCraneFlower(parts, tip, yaw, sc, C, id) {
  const hm = place(tip, turned(0.12, yaw, 0, 'YXZ'), vec(sc, sc, sc));

  // Boat-shaped horizontal beak spathe (hollow open-top keel)
  const spatheLen = 0.21;
  const spathe = surface(7, 4, (u, v) => {
    const profile = sin(pow(u, 0.65) * Math.PI * 0.92) * (1 - u * 0.45);
    const w = 0.024 * profile * (0.25 + 0.75 * abs(v));
    const depth = -0.036 * profile * (1 - v * v);
    const z = u * spatheLen - 0.015;
    const y = depth + u * 0.022;
    return [v * w, y, z];
  });
  spathe.applyMatrix4(hm);
  parts.push({ g: spathe, c: C.spathe, n: `spathe_${id}` });

  // Crimson-rimmed upper lip strip along spathe opening
  const rim = rod(0.0028, 0.0035, spatheLen * 0.72, 4);
  rim.rotateX(Math.PI * 0.5 - 0.1);
  rim.translate(0.011, 0.006, spatheLen * 0.32);
  rim.applyMatrix4(hm);
  parts.push({ g: rim, c: C.spatheRim, n: `spathe_rim_${id}` });

  // 4 dramatic upright pointed fiery-orange crest sepals fanning from the beak
  const sepalSpecs = [
    { z: 0.03, rx: -0.28, rz: 0.08, len: 0.145, w: 0.022 },
    { z: 0.055, rx: -0.05, rz: -0.1, len: 0.165, w: 0.024 },
    { z: 0.082, rx: 0.22, rz: 0.12, len: 0.15, w: 0.021 },
    { z: 0.105, rx: 0.48, rz: -0.08, len: 0.125, w: 0.018 },
  ];
  sepalSpecs.forEach((sp, k) => {
    const evalS = (u, v) => {
      const hw = sp.w * sin(pow(u, 0.55) * Math.PI) * (1 - u * 0.28);
      const y = u * sp.len;
      const z = sin(u * Math.PI * 0.7) * 0.018 - u * u * 0.022;
      const cup = abs(v) * 0.006;
      return [v * hw, y, z + cup];
    };
    const sm = hm.clone().multiply(place(vec(0, 0.002, sp.z), turned(sp.rx, 0, sp.rz)));
    const g1 = surface(3, 2, (u, v) => evalS(u * 0.58, v), 1);
    g1.applyMatrix4(sm);
    parts.push({ g: g1, c: C.sepal, n: `sepal_${id}_${k}` });
    const g2 = surface(2, 2, (u, v) => evalS(0.58 + u * 0.42, v), 1);
    g2.applyMatrix4(sm);
    parts.push({ g: g2, c: C.sepalTip, n: `sepal_tip_${id}_${k}` });
  });

  // 2 vivid cobalt-blue arrow-shaped fused petals projecting forward
  for (let k = 0; k < 2; k++) {
    const arrow = cone(0.012, 0.115 - k * 0.018, 4);
    arrow.scale(0.45, 1, 1);
    arrow.rotateX(Math.PI * 0.36 + k * 0.18);
    arrow.translate(0, 0.035 + k * 0.012, 0.095 + k * 0.035);
    arrow.applyMatrix4(hm);
    parts.push({ g: arrow, c: C.arrow, n: `arrow_petal_${id}_${k}` });
  }
}

export const createAsset = plant('bird-of-paradise', { COLORWAYS, params }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), blooms = part('blooms'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.042], [0.15, 0.034], [0.26, 0.014], [0.3, 0]);

  // Fan-arranged long sturdy petioles & broad paddle leaves
  const lN = round(p.leafCount);
  const sc = p.height / 1.22;
  for (let i = 0; i < lN; i++) {
    const t = (i / max(1, lN - 1)) * 2 - 1;
    // Two slightly crossed distichous fans for a lush realistic clump
    const fanYaw = (i % 2 === 0 ? 0.25 : 1.35) + (rng() - 0.5) * 0.3;
    const splay = t * 0.62;
    const petH = (0.58 + (1 - abs(t) * 0.42) * 0.28 + rng() * 0.08) * sc;
    const reach = sin(splay) * petH * 0.68;
    const dx = cos(fanYaw), dz = sin(fanYaw);
    const curve = through(
      vec(dx * t * 0.04, 0.01, dz * t * 0.04),
      vec(dx * reach * 0.4, petH * 0.48, dz * reach * 0.4),
      vec(dx * reach, petH, dz * reach),
    );
    foliage.push({ g: tube(curve, 9, 6, 0.013 * sc, 0.0075 * sc), c: C.petiole, n: `petiole_${i + 1}` });

    const tip = curve.getPoint(1);
    const bLen = (0.38 + rng() * 0.14) * sc;
    const bW = (0.095 + rng() * 0.025) * sc;
    const blade = surface(7, 4, (u, v) => {
      const hw = bW * sin(pow(u, 0.55) * Math.PI * 0.96) * (0.28 + 0.72 * sin(u * Math.PI * 0.85));
      const arch = sin(u * Math.PI * 0.7) * bLen * 0.16 - u * u * bLen * 0.26;
      const vFold = abs(v) * bW * 0.22;
      const wave = sin(u * Math.PI * 6) * 0.003 * abs(v);
      return [v * hw, arch + vFold + wave, u * bLen];
    });
    const yaw = Math.atan2(dx * Math.sign(t || 1), dz * Math.sign(t || 1));
    blade.rotateX(-(0.62 - abs(t) * 0.38));
    blade.rotateY(yaw);
    blade.translate(tip.x, tip.y, tip.z);
    foliage.push({ g: blade, c: i % 3 === 0 ? C.leafLight : C.leaf, n: `paddle_leaf_${i + 1}` });
  }

  // Tall upright flower scapes with crane-head blossoms
  const bN = round(p.bloomCount);
  for (let i = 0; i < bN; i++) {
    const a = i * (TAU / bN) + 0.6;
    const h = p.height * (0.86 + rng() * 0.16);
    const reach = (0.1 + rng() * 0.12) * sc;
    const dx = cos(a), dz = sin(a);
    const curve = through(vec(dx * 0.025, 0.01, dz * 0.025), vec(dx * reach * 0.45, h * 0.52, dz * reach * 0.45), vec(dx * reach, h, dz * reach));
    blooms.push({ g: tube(curve, 10, 6, 0.011 * sc, 0.008 * sc), c: C.midrib, n: `scape_${i + 1}` });
    addCraneFlower(blooms, curve.getPoint(1), a + 0.45, sc * (0.92 + rng() * 0.18), C, i + 1);
  }

  if (p.showLabel) label(tag, p.labelText, 0.25, 0.2, C);
});
export default createAsset;
