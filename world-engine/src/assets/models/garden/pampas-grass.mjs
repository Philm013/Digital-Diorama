/*
 * PAMPAS GRASS — Cortaderia selloana
 *
 * Licence: MIT.
 */
import { sin, cos, max, round, pow, GOLDEN, vec, upTo, place, through, crowd, tube, surface, cone, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  plume: '#efe7d3', plumeTip: '#fbf7ec', plumeShade: '#d6c8a9', culm: '#9ba368', blade: '#64854c', bladeDark: '#466335', bladeDry: '#b5a66d', soil: '#5e4b3a',
  labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  rose: { plume: '#e8b5be', plumeTip: '#f7dce1', plumeShade: '#c48794' },
  wheat: { plume: '#e0be70', plumeTip: '#f2dba0', plumeShade: '#b89246', blade: '#8a944d', bladeDry: '#ccb266' },
  silver: { plume: '#dde3e6', plumeTip: '#f5f8fa', plumeShade: '#aeb8bd', blade: '#5c7d70', bladeDark: '#3f5c51' },
};
export const params = settings(COLORWAYS, 'PAMPAS', 47, {
  plumeCount: { type: 'range', default: 6, min: 2, max: 9, step: 1, label: 'Feathery Plumes', affects: 'geometry', describe: 'Number of tall soaring plume panicles.' },
  bladeCount: { type: 'range', default: 56, min: 30, max: 80, step: 2, label: 'Grass Blades', affects: 'geometry', describe: 'Arching ribbon blades in the basal fountain.' },
  height: { type: 'range', default: 1.56, min: 1.0, max: 2.1, step: 0.05, label: 'Height (m)', affects: 'geometry', describe: 'Peak plume height in meters.' },
  plume: { type: 'color', default: BASE.plume, label: 'Plume Body', affects: 'colors', describe: 'Main silky feather panicle color.' },
  plumeTip: { type: 'color', default: BASE.plumeTip, label: 'Plume Highlight', affects: 'colors', describe: 'Sunlit upper plume tips.' },
  blade: { type: 'color', default: BASE.blade, label: 'Green Blade', affects: 'colors', describe: 'Fresh arching grass leaf.' },
  bladeDry: { type: 'color', default: BASE.bladeDry, label: 'Straw Blade', affects: 'colors', describe: 'Sun-cured golden outer blades.' },
});
const SEASONS = {
  spring: { plumeCount: 0, blade: '#6f9a50', bladeDark: '#4e7638', bladeDry: '#8fa45c' },
  winter: { plumeCount: 0.7, plume: '#ddd2ba', plumeTip: '#e9e2d0', plumeShade: '#bfae8c', blade: '#94905a', bladeDark: '#74754a', bladeDry: '#c0ae78' },
};
export const rig = {
  plumes: { axis: 'z', range: [-15, 15], describe: 'Sweeping prairie-wind sway on tall plumes' },
  blades: { axis: 'x', range: [-6, 6], describe: 'Soft rustle across basal fountain' },
};
export const detach = ['plumes', 'blades', 'soil', 'label'];
export const night = { plumeTip: { color: '#fff1cc', intensity: 0.4, distance: 2.2, describe: 'Silvery moonlight catching feathery plumes' } };

export const createAsset = plant('pampas-grass', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), blades = part('blades'), plumes = part('plumes'), tag = part('label');
  const sc = p.height / 1.56;

  if (p.showSoil) mound(soil, C.soil, [0, 0.05], [0.16, 0.04], [0.28, 0.016], [0.34, 0]);

  // Fountain tuft of gracefully arching ribbon grass blades
  const bN = round(p.bladeCount);
  for (let i = 0; i < bN; i++) {
    const t = i / bN;
    const yaw = i * GOLDEN + (rng() - 0.5) * 0.25;
    const r0 = (0.02 + Math.sqrt(t) * 0.11) * sc;
    const reach = (0.28 + t * 0.36 + rng() * 0.12) * sc;
    const peak = (0.85 - t * 0.32 + rng() * 0.18) * sc;
    const endY = (0.45 - t * 0.38 + rng() * 0.12) * sc;
    const w0 = (0.012 + rng() * 0.005) * sc;
    const g = surface(6, 1, (u, s) => {
      const w = w0 * (1 - u * 0.94);
      const z = r0 + u * reach;
      const y = 0.02 + sin(u * Math.PI * 0.68) * peak + u * u * (endY - peak * 0.65);
      return [s * w, max(0.01, y), z];
    });
    g.rotateY(yaw);
    const col = t > 0.78 ? C.bladeDry : t < 0.35 ? C.bladeDark : C.blade;
    blades.push({ g, c: col, n: `blade_${i + 1}` });
  }

  // Tall soaring culms topped with feathery layered plume panicles
  const pN = round(p.plumeCount);
  for (let i = 0; i < pN; i++) {
    const a = i * GOLDEN + 0.3;
    const frac = i === 0 ? 0.15 : 0.42 + (i / pN) * 0.58;
    const reach = frac * 0.32 * sc;
    const h = p.height * (0.78 + (1 - frac * 0.3) * 0.24 + (rng() - 0.5) * 0.08);
    const dx = cos(a), dz = sin(a);
    const curve = through(
      vec(dx * 0.04, 0.02, dz * 0.04),
      vec(dx * reach * 0.3, h * 0.42, dz * reach * 0.3),
      vec(dx * reach * 0.7, h * 0.76, dz * reach * 0.7),
      vec(dx * reach, h, dz * reach),
    );
    plumes.push({ g: tube(curve, 10, 5, 0.008 * sc, 0.003 * sc), c: C.culm, n: `culm_${i + 1}` });

    // Layered silky spikelet tufts spiraling along the top 28% of each culm
    const [tuftN, big] = crowd(28, 10);
    for (let k = 0; k < tuftN; k++) {
      const t = k / (tuftN - 1);
      const u = 0.7 + t * 0.29;
      const P = curve.getPoint(u);
      const tan = curve.getTangent(u).normalize();
      const q = upTo(tan);
      const env = sin(pow(t, 0.62) * Math.PI * 0.94);
      const tLen = (0.045 + 0.095 * env) * sc;
      const tRad = (0.012 + 0.022 * env) * sc;
      const yaw = k * GOLDEN;
      const tuft = cone(tRad * big, tLen * big, 5);
      tuft.scale(1, 1, 0.65);
      tuft.translate(0, tLen * 0.45, 0);
      tuft.rotateX(0.32 + (1 - t) * 0.28);
      tuft.rotateY(yaw);
      tuft.applyMatrix4(place(P, q));
      const col = t < 0.28 ? C.plumeShade : t > 0.68 ? C.plumeTip : C.plume;
      plumes.push({ g: tuft, c: col, n: `tuft_${i + 1}_${k}` });
    }
  }

  if (p.showLabel) label(tag, p.labelText, 0.3, 0.24, C);
});
export default createAsset;
