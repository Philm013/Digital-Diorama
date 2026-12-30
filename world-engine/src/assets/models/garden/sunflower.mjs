/*
 * GIANT SUNFLOWER — Helianthus annuus
 *
 * Licence: MIT.
 */
import * as THREE from 'three';
import { TAU, sin, cos, max, min, round, pow, abs, GOLDEN, vec, through, crowd, tube, surface, lathe, ball, cone, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  petal: '#f5b814', petalTip: '#ffd93b', petalBack: '#d98c0b', discDark: '#3b2313', discMid: '#5c381c', pollen: '#d99c18', bract: '#486e2e', stem: '#557d36',
  leaf: '#3f6b2b', leafVein: '#5c873e', soil: '#5a4636', labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  autumn: { petal: '#d95b16', petalTip: '#f59f20', petalBack: '#9e2e0b', discDark: '#2e160c', discMid: '#4f2612', pollen: '#e08b1b' },
  lemon: { petal: '#f2e863', petalTip: '#fff9a6', petalBack: '#d4c337', discDark: '#3d2a16', discMid: '#634624', pollen: '#e3cc4b' },
  velvet: { petal: '#8a1c28', petalTip: '#c43b3b', petalBack: '#590d16', discDark: '#240f12', discMid: '#3d191e', pollen: '#c97e24' },
};
export const params = settings(COLORWAYS, 'SUNFLOWER', 12, {
  height: { type: 'range', default: 1.65, min: 0.95, max: 2.3, step: 0.05, label: 'Height (m)', affects: 'geometry', describe: 'Full plant height in meters.' },
  headRadius: { type: 'range', default: 0.17, min: 0.11, max: 0.24, step: 0.01, label: 'Bloom Radius (m)', affects: 'geometry', describe: 'Outer petal radius of the flower head.' },
  petalCount: { type: 'range', default: 26, min: 16, max: 34, step: 2, label: 'Ray Petals', affects: 'geometry', describe: 'Total petals across 2 overlapping rings.' },
  leafCount: { type: 'range', default: 10, min: 5, max: 14, step: 1, label: 'Stalk Leaves', affects: 'geometry', describe: 'Broad heart-shaped leaves along the stalk.' },
  headTilt: { type: 'range', default: 42, min: 10, max: 70, step: 2, label: 'Sun Tilt (deg)', affects: 'geometry', describe: 'Forward nod angle of the flower face.' },
  petal: { type: 'color', default: BASE.petal, label: 'Petal Gold', affects: 'colors', describe: 'Main ray petal color.' },
  petalTip: { type: 'color', default: BASE.petalTip, label: 'Petal Tip', affects: 'colors', describe: 'Sunlit outer petal tip.' },
  discDark: { type: 'color', default: BASE.discDark, label: 'Seed Disc', affects: 'colors', describe: 'Deep brown center seed spiral.' },
  pollen: { type: 'color', default: BASE.pollen, label: 'Pollen Ring', affects: 'colors', describe: 'Golden floret ring around disc.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Leaf', affects: 'colors', describe: 'Broad cordate leaf color.' },
});
const SEASONS = {
  spring: { height: 0.3, leafCount: 0.6, leaf: '#528a38', stem: '#6d9a44' },
  autumn: { headTilt: -1, petal: '#b07c2a', petalTip: '#c0913c', petalBack: '#8c5f20', pollen: '#7c5a2c', bract: '#7c7440', stem: '#8c8050', leaf: '#86763a', leafVein: '#9a8a50' },
  winter: { headTilt: -1.4, petalCount: 0, leafCount: 0.4, height: 0.95, discMid: '#4a3524', pollen: '#5c452e', bract: '#6d5e42', stem: '#84765a', leaf: '#6e5c3e', leafVein: '#7d6c4e' },
};
export const rig = {
  flower_head: { axis: 'y', range: [-45, 45], describe: 'Heliotropic turn tracking the sun' },
  stalk: { axis: 'z', range: [-6, 6], describe: 'Gentle heavy-head breeze sway' },
};
export const detach = ['flower_head', 'stalk', 'soil', 'label'];
export const night = { pollen: { color: '#ffc94d', intensity: 0.45, distance: 2.2, describe: 'Warm golden lantern glow across the flower face' } };

function addHeartLeaf(parts, origin, yaw, pitch, petioleLen, len, maxW, C, idx) {
  const dx = sin(yaw), dz = cos(yaw);
  const tip = vec(origin.x + dx * petioleLen, origin.y + sin(pitch) * petioleLen * 0.5, origin.z + dz * petioleLen);
  wire(parts, [origin.x, origin.y, origin.z], [tip.x, tip.y, tip.z], C.leafVein, 0.0065, 5, `petiole_${idx}`, 0.7);

  const g = surface(6, 4, (u, v) => {
    // Cordate (heart-shaped) outline: broad basal lobes, tapering to acuminate point
    const lobe = u < 0.25 ? sin((u / 0.25) * Math.PI * 0.5) : 1;
    const taper = pow(max(0, 1 - pow(u, 1.35)), 0.78);
    const w = maxW * lobe * (0.28 + 0.72 * taper) * (u > 0.02 ? 1 : 0.35);
    const notch = (1 - min(1, u * 4)) * abs(v) * len * 0.12;
    const z = u * len - notch;
    const arch = sin(u * Math.PI * 0.6) * len * 0.12 - u * u * len * 0.34;
    const fold = abs(v) * maxW * 0.18;
    return [v * w, arch + fold, z];
  });
  g.rotateX(0.28 - pitch * 0.35);
  g.rotateY(yaw);
  g.translate(tip.x, tip.y, tip.z);
  parts.push({ g, c: C.leaf, n: `leaf_${idx}` });
}

export const createAsset = plant('sunflower', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), stalk = part('stalk'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.045], [0.14, 0.036], [0.24, 0.014], [0.28, 0]);

  // Sturdy subtly curved vertical stalk nodding gently forward (+Z)
  const h = p.height;
  const curve = through(
    vec(0, 0.01, 0),
    vec((rng() - 0.5) * 0.04, h * 0.35, -0.02),
    vec((rng() - 0.5) * 0.04, h * 0.72, 0.01),
    vec(0, h * 0.92, 0.04),
    vec(0, h, 0.09),
  );
  stalk.push({ g: tube(curve, 14, 8, 0.024, 0.016), c: C.stem, n: 'main_stalk' });

  // Phyllotaxis spiral of broad heart-shaped leaves
  const lCount = round(p.leafCount);
  for (let i = 0; i < lCount; i++) {
    const t = i / max(1, lCount - 1);
    const u = 0.14 + t * 0.68;
    const lp = curve.getPoint(u);
    const yaw = i * GOLDEN + 0.5;
    const size = 1 - abs(t - 0.35) * 0.78;
    addHeartLeaf(stalk, lp, yaw, 0.55 - t * 0.25, 0.09 * size + 0.03, 0.26 * size + 0.06, 0.11 * size + 0.025, C, i + 1);
  }

  // (a young plant is all leaves)
  if (p.season !== 'spring') {
    // Flower head built in local space (centered at neck pivot) for clean rig rotation
    const neckPos = curve.getPoint(1), head = part('flower_head', { on: 'stalk', at: neckPos });
    const tiltRad = THREE.MathUtils.degToRad(90 - p.headTilt);
    const headLocal = new THREE.Matrix4().makeRotationX(tiltRad);
    const R = p.headRadius;
    const discR = R * 0.54;

    // Thick green receptacle backing
    const recPts = [[0.014, -0.055], [discR * 0.58, -0.042], [discR * 1.04, -0.018], [discR * 1.08, 0.0]];
    const rec = lathe(recPts, 16);
    rec.applyMatrix4(headLocal);
    head.push({ g: rec, c: C.bract, n: 'receptacle' });

    // Ring of pointed green involucre bracts around the back rim
    const bractN = 18;
    for (let k = 0; k < bractN; k++) {
      const a = (k / bractN) * TAU;
      const br = cone(R * 0.09, R * 0.32, 4);
      br.scale(1, 1, 0.3);
      br.rotateX(Math.PI * 0.62);
      br.translate(0, -0.016, discR * 1.02);
      br.rotateY(a);
      br.applyMatrix4(headLocal);
      head.push({ g: br, c: C.bract, n: `bract_${k + 1}` });
    }

    // Convex seed disc dome
    const discPts = [[discR, 0.0], [discR * 0.9, 0.014], [discR * 0.55, 0.025], [0.0, 0.03]];
    const disc = lathe(discPts, 18);
    disc.applyMatrix4(headLocal);
    head.push({ g: disc, c: C.discDark, n: 'seed_disc' });

    // Seeds and pollen on a golden-angle spiral
    const [pipN, big] = crowd(85, 30);
    for (let k = 0; k < pipN; k++) {
      const t = (k + 0.5) / pipN;
      const r = Math.sqrt(t) * discR * 0.94;
      const a = k * GOLDEN;
      const y = (1 - t * 0.85) * 0.029;
      const pip = ball(R * (t > 0.72 ? 0.038 : 0.032) * big, 0);
      pip.scale(1, 0.65, 1);
      pip.translate(cos(a) * r, y, sin(a) * r);
      pip.applyMatrix4(headLocal);
      const col = t > 0.74 ? C.pollen : t > 0.32 ? C.discMid : C.discDark;
      head.push({ g: pip, c: col, n: `seed_${k + 1}` });
    }

    // Two overlapping rings of sweeping pointed ray petals
    const pN = round(p.petalCount);
    const pLen = R * 0.58;
    const pW = R * 0.135;
    for (let k = 0; k < pN; k++) {
      const back = k % 2 === 1;
      const yaw = (k / pN) * TAU + (rng() - 0.5) * 0.04;
      const len = pLen * (back ? 1.06 : 0.94) * (0.94 + rng() * 0.12);
      const lift = back ? -0.1 : 0.08;
      const evalP = (u, v) => {
        const w = pW * sin(pow(u, 0.6) * Math.PI) * (0.28 + 0.72 * (1 - u * 0.35));
        const z = discR * 0.9 + u * len;
        const arch = sin(u * Math.PI * 0.75) * R * 0.08 - u * u * R * 0.06 + u * len * lift;
        const cup = abs(v) * pW * 0.24;
        return [v * w, arch + cup + (back ? -0.006 : 0.002), z];
      };
      const rot = headLocal.clone().multiply(new THREE.Matrix4().makeRotationY(yaw));
      const g1 = surface(3, 2, (u, v) => evalP(u * 0.62, v), 1);
      g1.applyMatrix4(rot);
      head.push({ g: g1, c: back ? C.petalBack : C.petal, n: `petal_${k + 1}` });
      const g2 = surface(2, 2, (u, v) => evalP(0.62 + u * 0.38, v), 1);
      g2.applyMatrix4(rot);
      head.push({ g: g2, c: back ? C.petal : C.petalTip, n: `petal_tip_${k + 1}` });
    }
  }

  if (p.showLabel) label(tag, p.labelText, 0.24, 0.2, C);
});
export default createAsset;
