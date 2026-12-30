/*
 * ENGLISH LAVENDER — Lavandula angustifolia
 *
 * Licence: MIT.
 */
import { TAU, sin, cos, pow, GOLDEN, vec, upTo, place, through, crowd, tube, surface, cone, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  floret: '#7c56b8', floretTip: '#a582db', calyx: '#5b4d78', stem: '#6a8468', leaf: '#7d997d', leafDark: '#587059', wood: '#6e5a47', soil: '#685443',
  labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  hidcote: { floret: '#4e2d8c', floretTip: '#764cc2', calyx: '#3b295e', leaf: '#6f8b76', leafDark: '#4d6653' },
  rose: { floret: '#d67fa4', floretTip: '#f0b2cc', calyx: '#8f6378', leaf: '#829c82', leafDark: '#5e755e' },
  alba: { floret: '#edeae0', floretTip: '#ffffff', calyx: '#8f9982', leaf: '#87a189', leafDark: '#617a63' },
};
export const params = settings(COLORWAYS, 'LAVENDER', 108, {
  spikeCount: { type: 'range', default: 18, min: 6, max: 28, step: 1, label: 'Flower Spikes', affects: 'geometry', describe: 'Number of tall flowering lavender stalks.' },
  leafCount: { type: 'range', default: 44, min: 20, max: 64, step: 2, label: 'Foliage Blades', affects: 'geometry', describe: 'Silvery-sage linear leaves in the mound.' },
  height: { type: 'range', default: 0.6, min: 0.35, max: 0.85, step: 0.02, label: 'Height (m)', affects: 'geometry', describe: 'Peak spike height in meters.' },
  spread: { type: 'range', default: 0.3, min: 0.16, max: 0.5, step: 0.02, label: 'Bush Spread (m)', affects: 'geometry', describe: 'Outward fountain spread radius.' },
  floret: { type: 'color', default: BASE.floret, label: 'Floret', affects: 'colors', describe: 'Primary flower whorl color.' },
  floretTip: { type: 'color', default: BASE.floretTip, label: 'Floret Highlight', affects: 'colors', describe: 'Upper sunlit floret tips.' },
  calyx: { type: 'color', default: BASE.calyx, label: 'Calyx', affects: 'colors', describe: 'Dusky bract collar color.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Silver Leaf', affects: 'colors', describe: 'Outer silvery-sage leaves.' },
  stem: { type: 'color', default: BASE.stem, label: 'Stalk', affects: 'colors', describe: 'Flower stalk color.' },
});
const SEASONS = {
  spring: { spikeCount: 0, leaf: '#86a87e', leafDark: '#5f7f5c' },
  autumn: { spikeCount: 0.6, floret: '#877a90', floretTip: '#a297a4', calyx: '#6a6270', stem: '#8a8c70' },
  winter: { spikeCount: 0, leaf: '#8a9788', leafDark: '#687466' },
};
export const rig = {
  spikes: { axis: 'z', range: [-14, 14], describe: 'Provencal breeze sway across flower spikes' },
  foliage: { axis: 'x', range: [-4, 4], describe: 'Subtle sway of leafy base mound' },
};
export const detach = ['spikes', 'foliage', 'soil', 'label'];
export const night = { floret: { color: '#b08cff', intensity: 0.35, distance: 1.5, describe: 'Soft twilight violet sheen across spikes' } };

function makeRibbonBlade(len, w0, arch, yaw, pitch, origin) {
  const g = surface(4, 1, (u, s) => {
    const w = w0 * (1 - u * 0.88);
    const z = u * len;
    const y = sin(u * Math.PI * 0.65) * arch - u * u * arch * 0.9;
    return [s * w, y, z];
  });
  g.rotateX(-pitch);
  g.rotateY(yaw);
  g.translate(origin.x, origin.y, origin.z);
  return g;
}

export const createAsset = plant('english-lavender', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), spikes = part('spikes'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.032], [0.11, 0.026], [0.19, 0.012], [0.23, 0]);

  // Short gnarled woody crown twigs
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rng() * 0.4;
    wire(foliage, [0, 0.015, 0], [cos(a) * 0.055, 0.075 + rng() * 0.02, sin(a) * 0.055], C.wood, 0.008, 5, `wood_twig_${i + 1}`, 0.75);
  }

  // Silvery-sage radiating linear leaf mound
  for (let i = 0; i < p.leafCount; i++) {
    const a = i * GOLDEN + (rng() - 0.5) * 0.25;
    const t = i / p.leafCount;
    const r = 0.015 + Math.sqrt(t) * 0.065;
    const pitch = 1.18 - t * 0.88 + (rng() - 0.5) * 0.16;
    const len = (0.16 + rng() * 0.12) * (0.7 + p.height * 0.5);
    const blade = makeRibbonBlade(len, 0.0075, 0.032, a, pitch, vec(sin(a) * r, 0.025 + (1 - t) * 0.03, cos(a) * r));
    foliage.push({ g: blade, c: t < 0.4 ? C.leafDark : C.leaf, n: `leaf_${i + 1}` });
  }

  // Tall flower stalks with tiered verticillaster whorls
  for (let i = 0; i < p.spikeCount; i++) {
    const a = i * GOLDEN + (rng() - 0.5) * 0.25;
    const frac = Math.sqrt((i + 0.5) / p.spikeCount);
    const reach = frac * p.spread;
    const h = p.height * (0.74 + (1 - frac * 0.35) * 0.28 + (rng() - 0.5) * 0.1);
    const dx = cos(a), dz = sin(a);
    const curve = through(
      vec(dx * 0.03, 0.03, dz * 0.03),
      vec(dx * reach * 0.35, h * 0.38, dz * reach * 0.35),
      vec(dx * reach * 0.78, h * 0.74, dz * reach * 0.78),
      vec(dx * reach, h, dz * reach),
    );
    spikes.push({ g: tube(curve, 8, 4, 0.0036, 0.002), c: C.stem, n: `stalk_${i + 1}` });

    // Paired small opposite leaves mid-stalk
    const mp = curve.getPoint(0.32);
    for (let s = 0; s < 2; s++) {
      spikes.push({ g: makeRibbonBlade(0.055, 0.004, 0.01, a + s * Math.PI, 0.85, mp), c: C.leaf, n: `stalk_leaf_${i + 1}_${s}` });
    }

    // Tiered flower whorls along top 24% of stalk
    const tiers = 5;
    for (let t = 0; t < tiers; t++) {
      const u = 0.76 + (t / (tiers - 1)) * 0.23;
      const wp = curve.getPoint(u);
      const tan = curve.getTangent(u).normalize();
      const q = upTo(tan);
      const wm = place(wp, q);
      const taper = 1 - pow((t - 1.2) / tiers, 2) * 0.75;
      const [budsInWhorl, big] = crowd(t === tiers - 1 ? 3 : 5, 2);
      for (let b = 0; b < budsInWhorl; b++) {
        const ba = (b / budsInWhorl) * TAU + t * 0.65;
        const r = 0.0068 * taper;
        const bud = cone(0.0052 * taper * big, 0.017 * taper * big, 5);
        bud.rotateX(0.55);
        bud.rotateY(ba);
        bud.translate(sin(ba) * r, 0, cos(ba) * r);
        bud.applyMatrix4(wm);
        const col = t === 0 ? C.calyx : t >= tiers - 2 || b % 2 === 0 ? C.floretTip : C.floret;
        spikes.push({ g: bud, c: col, n: `floret_${i + 1}_${t}_${b}` });
      }
    }
  }

  if (p.showLabel) label(tag, p.labelText, 0.19, 0.15, C);
});
export default createAsset;
