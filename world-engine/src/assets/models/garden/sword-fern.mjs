/*
 * WOODLAND SWORD FERN — Polystichum munitum
 *
 * Licence: MIT.
 */
import { TAU, sin, cos, round, pow, GOLDEN, vec, through, plain, crowd, tube, mesh, ball, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  pinna: '#3b7334', pinnaTip: '#589444', pinnaDark: '#2a5425', rachis: '#4d6e32', crown: '#6e4e33', fiddlehead: '#7aa84d', soil: '#4d3c2e', labelWood: '#b89462',
  labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  emerald: { pinna: '#266b47', pinnaTip: '#3e9463', pinnaDark: '#194a31', fiddlehead: '#63b078' },
  autumn: { pinna: '#7a752e', pinnaTip: '#b58d35', pinnaDark: '#575220', rachis: '#6e522c', fiddlehead: '#c49a3f' },
  silver: { pinna: '#628578', pinnaTip: '#95b8ab', pinnaDark: '#446157', rachis: '#5e6b62', fiddlehead: '#a7c4b5' },
};
export const params = settings(COLORWAYS, 'FERN', 83, {
  frondCount: { type: 'range', default: 13, min: 7, max: 18, step: 1, label: 'Arching Fronds', affects: 'geometry', describe: 'Number of pinnate fronds in the fountain rosette.' },
  pinnaePairs: { type: 'range', default: 14, min: 9, max: 18, step: 1, label: 'Leaflet Pairs', affects: 'geometry', describe: 'Paired pinnae leaflets along each frond rachis.' },
  height: { type: 'range', default: 0.68, min: 0.4, max: 0.95, step: 0.04, label: 'Height (m)', affects: 'geometry', describe: 'Peak fountain height in meters.' },
  pinna: { type: 'color', default: BASE.pinna, label: 'Mid Leaflet', affects: 'colors', describe: 'Primary pinna leaflet green.' },
  pinnaTip: { type: 'color', default: BASE.pinnaTip, label: 'Fresh Tip', affects: 'colors', describe: 'Sunlit distal frond tips.' },
  fiddlehead: { type: 'color', default: BASE.fiddlehead, label: 'Fiddlehead', affects: 'colors', describe: 'Unfurling coiled young crosiers.' },
  crown: { type: 'color', default: BASE.crown, label: 'Root Crown', affects: 'colors', describe: 'Fibrous brown rhizome scales.' },
}, 'spring');
const SEASONS = {
  autumn: { pinnaTip: '#6f8a3c', rachis: '#6a6a34' },
  winter: { pinna: '#3a5f34', pinnaTip: '#5c7a44', pinnaDark: '#2c4a28', rachis: '#5c5a34' },
};
export const rig = {
  fronds: { axis: 'z', range: [-8, 8], describe: 'Soft undulating woodland breeze' },
  fiddleheads: { axis: 'y', range: [-12, 12], describe: 'Gentle unfurling twist on center crosiers' },
};
export const detach = ['fronds', 'fiddleheads', 'soil', 'label'];
export const night = { fiddlehead: { color: '#9cf0a8', intensity: 0.3, distance: 1.4, describe: 'Subtle mossy dew glow at the fern crown' } };

export const createAsset = plant('sword-fern', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), fronds = part('fronds'), fiddleheads = part('fiddleheads'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.045], [0.12, 0.038], [0.22, 0.016], [0.27, 0]);

  // Fibrous brown rhizome crown dome
  const crown = ball(0.065, 1);
  crown.scale(1.1, 0.68, 1.1);
  crown.translate(0, 0.048, 0);
  soil.push({ g: crown, c: C.crown, n: 'rhizome_crown' });

  // Fountain rosette of arching pinnate fronds
  const fN = round(p.frondCount);
  const pPairs = round(p.pinnaePairs);
  const sc = p.height / 0.68;

  for (let i = 0; i < fN; i++) {
    const t = i / fN;
    const yaw = i * GOLDEN + (rng() - 0.5) * 0.2;
    const outer = t > 0.42;
    const reach = (outer ? 0.48 + rng() * 0.14 : 0.26 + rng() * 0.12) * sc;
    const peak = (outer ? 0.46 + rng() * 0.14 : 0.56 + rng() * 0.16) * sc;
    const endY = (outer ? 0.14 + rng() * 0.12 : 0.42 + rng() * 0.14) * sc;
    const dx = sin(yaw), dz = cos(yaw);
    const curve = through(
      vec(dx * 0.025, 0.045, dz * 0.025),
      vec(dx * reach * 0.28, peak * 0.78, dz * reach * 0.28),
      vec(dx * reach * 0.66, peak, dz * reach * 0.66),
      vec(dx * reach, endY, dz * reach),
    );
    fronds.push({ g: tube(curve, 10, 4, 0.0055 * sc, 0.0014 * sc), c: C.rachis, n: `rachis_${i + 1}` });

    // The leaflets of a frond in three bands of colour, each one mesh
    const dark = [], mid = [], light = [], up = vec(0, 1, 0), [pairs, big] = crowd(pPairs, 6);
    for (let k = 0; k < pairs; k++) {
      const u = 0.16 + (k / (pairs - 1)) * 0.81;
      const P = curve.getPoint(u);
      const T = curve.getTangent(u).normalize();
      const S = vec().crossVectors(T, up).normalize();
      const U = vec().crossVectors(S, T).normalize();
      // Longest a third of the way up
      const env = sin(pow((u - 0.14) / 0.86, 0.65) * Math.PI);
      const pLen = (0.018 + 0.072 * env) * sc;
      const pW = (0.007 + 0.011 * env) * sc * big * big;
      const band = u < 0.36 ? dark : u < 0.74 ? mid : light;
      for (const side of [-1, 1]) {
        const at = (s, t, u) => P.clone().addScaledVector(S, side * pLen * s).addScaledVector(T, t).addScaledVector(U, u * sc).toArray();
        const foot = at(0, 0, 0), front = at(0.35, pW + pLen * 0.066, 0.005), back = at(0.35, pW * -0.75 + pLen * 0.066, 0.005), rib = at(0.72, pLen * 0.1584, 0.002), tip = at(1, pLen * 0.253, -0.008);
        if (plain()) band.push(...foot, ...front, ...tip, ...foot, ...tip, ...back);
        else band.push(...foot, ...front, ...rib, ...foot, ...rib, ...back, ...front, ...tip, ...rib, ...rib, ...tip, ...back);
      }
    }
    fronds.push({ g: mesh(dark), c: C.pinnaDark, n: `frond_${i + 1}_base` }, { g: mesh(mid), c: C.pinna, n: `frond_${i + 1}_mid` }, { g: mesh(light), c: C.pinnaTip, n: `frond_${i + 1}_tip` });
  }

  // 3 coiled fiddleheads that unroll from the crown in spring
  for (let c = 0; c < 3 && p.season === 'spring'; c++) {
    const yaw = c * (TAU / 3) + 0.4;
    const pts = [];
    const h = (0.14 + c * 0.045) * sc;
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      if (t < 0.45) {
        const u = t / 0.45;
        pts.push(vec(0, 0.04 + u * h, u * 0.03 * sc));
      } else {
        const u = (t - 0.45) / 0.55;
        const ang = u * Math.PI * 2.6;
        const r = 0.026 * (1 - u * 0.72) * sc;
        pts.push(vec(0, 0.04 + h + sin(ang) * r, 0.03 * sc + (0.026 * sc - cos(ang) * r)));
      }
    }
    const spCurve = through(...pts);
    const g = tube(spCurve, 14, 5, 0.006 * sc, 0.0028 * sc);
    g.rotateY(yaw);
    fiddleheads.push({ g, c: C.fiddlehead, n: `fiddlehead_${c + 1}` });
  }

  if (p.showLabel) label(tag, p.labelText, 0.24, 0.2, C);
});
export default createAsset;
