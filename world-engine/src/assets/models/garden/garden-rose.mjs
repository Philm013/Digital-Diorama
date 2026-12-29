/*
 * GARDEN ROSE BUSH — Rosa × hybrida
 *
 * Licence: MIT.
 */
import { TAU, sin, cos, max, round, pow, abs, GOLDEN, vec, upTo, turned, place, through, crowd, tube, surface, lathe, ball, cone, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  petalOuter: '#b81d38', petalMid: '#d92b4b', petalInner: '#8f1127', sepal: '#3e6630', hip: '#c2411c', cane: '#496934', thorn: '#7d4935', leaf: '#2f5928', leafYoung: '#4c7536',
  soil: '#564233', labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  blush: { petalOuter: '#f2b8c6', petalMid: '#e88ea6', petalInner: '#cf6382' },
  peach: { petalOuter: '#f7c59f', petalMid: '#f09a6c', petalInner: '#d46e42' },
  ivory: { petalOuter: '#f7f4eb', petalMid: '#efe9d8', petalInner: '#ded1b2' },
  gold: { petalOuter: '#f7d147', petalMid: '#ebaf1c', petalInner: '#c4830c' },
};
export const params = settings(COLORWAYS, 'ROSE', 55, {
  caneCount: { type: 'range', default: 5, min: 3, max: 7, step: 1, label: 'Rose Canes', affects: 'geometry', describe: 'Number of branching thorny rose stems.' },
  height: { type: 'range', default: 0.84, min: 0.52, max: 1.15, step: 0.04, label: 'Bush Height (m)', affects: 'geometry', describe: 'Peak height in meters.' },
  bloomOpen: { type: 'range', default: 0.8, min: 0.25, max: 1.0, step: 0.05, label: 'Bloom Openness', affects: 'geometry', describe: 'From cupped tea bud to full open rosette.' },
  petalOuter: { type: 'color', default: BASE.petalOuter, label: 'Outer Petal', affects: 'colors', describe: 'Reflexed outer guard petals.' },
  petalMid: { type: 'color', default: BASE.petalMid, label: 'Mid Petal', affects: 'colors', describe: 'Cupped middle whorl petals.' },
  petalInner: { type: 'color', default: BASE.petalInner, label: 'Heart Petal', affects: 'colors', describe: 'Deep velvety inner rose spiral.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Foliage', affects: 'colors', describe: 'Compound 5-leaflet rose leaves.' },
  cane: { type: 'color', default: BASE.cane, label: 'Cane', affects: 'colors', describe: 'Thorny woody stem color.' },
});
const SEASONS = {
  spring: { height: 0.9, leaf: '#4c7a34', leafYoung: '#8a5238' },
  autumn: { leaf: '#7d7a34', leafYoung: '#a0702c', bloomOpen: 0.8 },
  winter: { cane: '#5e5a3c' },
};
export const rig = { bush: { axis: 'z', range: [-8, 8], describe: 'Gentle breeze sway across canes and blooms together' } };
export const detach = ['blooms', 'foliage', 'soil', 'label'];
export const night = { petalMid: { color: '#ff85a2', intensity: 0.35, distance: 1.6, describe: 'Romantic evening blush glow over rosebuds' } };

function addLeaflet(parts, mtx, len, w, hex, name) {
  const g = surface(3, 2, (u, v) => {
    const hw = w * sin(pow(u, 0.72) * Math.PI);
    const z = u * len;
    const y = sin(u * Math.PI * 0.7) * len * 0.1 - u * u * len * 0.16 + abs(v) * w * 0.22;
    return [v * hw, y, z];
  });
  g.applyMatrix4(mtx);
  parts.push({ g, c: hex, n: name });
}

function addCompoundLeaf(parts, origin, yaw, pitch, sc, C, id) {
  const baseM = place(origin, turned(-pitch, yaw, 0, 'YXZ'));
  const p0 = vec(0, 0, 0).applyMatrix4(baseM);
  const p1 = vec(0, 0, 0.11 * sc).applyMatrix4(baseM);
  wire(parts, [p0.x, p0.y, p0.z], [p1.x, p1.y, p1.z], C.cane, 0.0022 * sc, 4, `rachis_${id}`, 0.75);

  const specs = [
    { z: 0.038, ry: 1.05, l: 0.042, w: 0.018 },
    { z: 0.038, ry: -1.05, l: 0.042, w: 0.018 },
    { z: 0.078, ry: 0.92, l: 0.052, w: 0.022 },
    { z: 0.078, ry: -0.92, l: 0.052, w: 0.022 },
    { z: 0.105, ry: 0.0, l: 0.062, w: 0.026 },
  ];
  specs.forEach((sp, k) => {
    const lm = baseM.clone().multiply(place(vec(0, 0, sp.z * sc), turned(0, sp.ry, 0)));
    addLeaflet(parts, lm, sp.l * sc, sp.w * sc, k === 4 ? C.leafYoung : C.leaf, `leaflet_${id}_${k}`);
  });
}

function addRoseBloom(parts, tip, tan, open, sc, C, id) {
  const q = upTo(tan);
  const hm = place(tip, q);

  // Swollen urn-shaped receptacle (hip) + 5 reflexed sepals
  const hip = lathe([[0.004 * sc, -0.022 * sc], [0.011 * sc, -0.012 * sc], [0.014 * sc, -0.002 * sc], [0.01 * sc, 0.002 * sc]], 8);
  hip.applyMatrix4(hm);
  parts.push({ g: hip, c: C.sepal, n: `hip_${id}` });

  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * TAU;
    const sep = cone(0.006 * sc, 0.036 * sc, 3);
    sep.scale(1, 1, 0.28);
    sep.rotateX(Math.PI * 0.65 + open * 0.35);
    sep.translate(0, -0.004 * sc, 0.016 * sc);
    sep.rotateY(a);
    sep.applyMatrix4(hm);
    parts.push({ g: sep, c: C.sepal, n: `sepal_${id}_${s}` });
  }

  // Spiral phyllotaxis of 18 sculpted cupped rose petals with curled-back upper lips
  const [petalN, big] = crowd(18, 8);
  for (let k = 0; k < petalN; k++) {
    const t = k / (petalN - 1); // 0 = tight center, 1 = outer guard petal
    const yaw = k * GOLDEN;
    const rBase = (0.003 + t * 0.014) * sc;
    const len = (0.024 + t * 0.032) * sc;
    const maxW = (0.016 + t * 0.024) * sc * big;
    const tilt = 1.38 - t * (0.55 + open * 0.58);
    const col = t < 0.34 ? C.petalInner : t < 0.72 ? C.petalMid : C.petalOuter;
    const g = surface(3, 3, (u, v) => {
      const w = maxW * sin(pow(u, 0.62) * Math.PI * 0.9) * (0.28 + 0.72 * u);
      const cup = (1 - v * v) * -0.012 * sc * (0.5 + 0.5 * u);
      const lipCurl = pow(max(0, u - 0.65) / 0.35, 2) * 0.012 * sc * (0.4 + t * open);
      const z0 = u * len;
      const y0 = cup - lipCurl;
      const ct = cos(tilt), st = sin(tilt);
      return [v * w, z0 * st + y0 * ct + (1 - t) * 0.006 * sc, rBase + z0 * ct - y0 * st];
    });
    g.rotateY(yaw);
    g.applyMatrix4(hm);
    parts.push({ g, c: col, n: `petal_${id}_${k}` });
  }
}

function addRoseBud(parts, tip, tan, sc, C, id) {
  const q = upTo(tan);
  const bm = place(tip, q);
  const bud = lathe([[0.003 * sc, 0], [0.013 * sc, 0.012 * sc], [0.014 * sc, 0.024 * sc], [0.007 * sc, 0.036 * sc], [0.0, 0.044 * sc]], 7);
  bud.applyMatrix4(bm);
  parts.push({ g: bud, c: C.petalMid, n: `bud_${id}` });
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU;
    const sep = cone(0.005 * sc, 0.032 * sc, 3);
    sep.scale(1, 1, 0.3);
    sep.rotateX(0.32);
    sep.translate(0, 0.012 * sc, 0.011 * sc);
    sep.rotateY(a);
    sep.applyMatrix4(bm);
    parts.push({ g: sep, c: C.sepal, n: `bud_sepal_${id}_${s}` });
  }
}

export const createAsset = plant('garden-rose', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), blooms = part('blooms'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.036], [0.13, 0.028], [0.22, 0.012], [0.26, 0]);

  // buds in spring, roses in summer, the last of them among the hips in autumn, bare canes and a few hips in winter
  const cN = round(p.caneCount), { season } = p, bare = season === 'winter';
  const flower = (at, along, open, size, i, id) => {
    if (season === 'summer' || (season === 'autumn' && i % 3 === 0)) addRoseBloom(blooms, at, along, open, size, C, id);
    else if (season === 'spring') addRoseBud(blooms, at, along, 0.95, C, id);
    else if (!bare || i % 2) blooms.push({ g: ball(0.0135 * size, 1).applyMatrix4(place(at, upTo(along), vec(1, 1.25, 1))), c: C.hip, n: `rose_hip_${id}` });
  };
  for (let i = 0; i < cN; i++) {
    const a = (i / cN) * TAU + (rng() - 0.5) * 0.35;
    const h = p.height * (0.74 + rng() * 0.3);
    const reach = (i === 0 ? 0.09 : 0.19 + rng() * 0.14) * (p.height / 0.84);
    const dx = cos(a), dz = sin(a);
    const curve = through(
      vec(dx * 0.02, 0.01, dz * 0.02),
      vec(dx * reach * 0.32, h * 0.35, dz * reach * 0.32),
      vec(dx * reach * 0.72, h * 0.7, dz * reach * 0.72),
      vec(dx * reach, h, dz * reach),
    );
    foliage.push({ g: tube(curve, 10, 6, 0.0085, 0.0042), c: C.cane, n: `cane_${i + 1}` });

    // Down-curved thorns along the cane
    for (let th = 0; th < 4; th++) {
      const u = 0.18 + th * 0.17;
      const tp = curve.getPoint(u);
      const ta = a + th * 2.1;
      const thorn = cone(0.0038, 0.013, 4);
      thorn.rotateZ(-1.95);
      thorn.rotateY(ta);
      thorn.translate(tp.x + cos(ta) * 0.007, tp.y, tp.z - sin(ta) * 0.007);
      foliage.push({ g: thorn, c: C.thorn, n: `thorn_${i + 1}_${th}` });
    }

    // Compound 5-leaflet pinnate leaves
    for (let l = 0; l < 4 && !bare; l++) {
      const u = 0.22 + l * 0.18;
      const lp = curve.getPoint(u);
      addCompoundLeaf(foliage, lp, a + l * 2.1 + (rng() - 0.5) * 0.4, 0.25 + l * 0.08, 0.85 + rng() * 0.35, C, `${i + 1}_${l + 1}`);
    }

    // Terminal rose bloom
    const tip = curve.getPoint(1);
    const tan = curve.getTangent(1).lerp(vec(0, 1, 0), 0.45).normalize();
    flower(tip, tan, p.bloomOpen, 0.9 + rng() * 0.32, i, i + 1);

    // Side lateral shoot carrying a rosebud (or secondary bloom on tall canes)
    const bu = 0.56 + rng() * 0.12;
    const bp = curve.getPoint(bu);
    const ba = a + (i % 2 === 0 ? 1.15 : -1.15);
    const bEnd = vec(bp.x + cos(ba) * 0.14, bp.y + 0.16 + rng() * 0.05, bp.z + sin(ba) * 0.14);
    const bCurve = through(bp, bp.clone().lerp(bEnd, 0.5).add(vec(0, 0.04, 0)), bEnd);
    foliage.push({ g: tube(bCurve, 6, 5, 0.005, 0.003), c: C.cane, n: `lateral_${i + 1}` });
    if (!bare) addCompoundLeaf(foliage, bCurve.getPoint(0.45), ba + 0.5, 0.3, 0.72, C, `lat_${i + 1}`);
    const bTan = bCurve.getTangent(1).lerp(vec(0, 1, 0), 0.4).normalize();
    if (i % 2 === 0 && season === 'summer') addRoseBud(blooms, bEnd, bTan, 0.95, C, i + 1);
    else flower(bEnd, bTan, p.bloomOpen * 0.65, 0.72, i + 1, `sub_${i + 1}`);
  }

  if (p.showLabel) label(tag, p.labelText, 0.22, 0.18, C);
});
export default createAsset;
