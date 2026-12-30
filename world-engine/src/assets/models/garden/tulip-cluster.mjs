/*
 * TULIP CLUSTER — Tulipa gesneriana
 *
 * Licence: MIT.
 */
import * as THREE from 'three';
import { TAU, sin, cos, pow, GOLDEN, vec, upTo, place, through, plain, tube, surface, lathe, rod, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  tepalOuter: '#e84a72', tepalInner: '#f7789a', tepalBase: '#ffe380', stamen: '#2e2329', pistil: '#b6cf6e', stem: '#5a8a52', leaf: '#4c7d4d', leafBack: '#3f6b43',
  soil: '#584535', labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  crimson: { tepalOuter: '#c91f2e', tepalInner: '#e33b49', tepalBase: '#f5c73d', stamen: '#1f1518' },
  sunny: { tepalOuter: '#f2be1a', tepalInner: '#ffde4f', tepalBase: '#d97b0c', stamen: '#5c3c14' },
  queen: { tepalOuter: '#421d47', tepalInner: '#632d6b', tepalBase: '#261029', stamen: '#d4b55b' },
  cream: { tepalOuter: '#f5f0e1', tepalInner: '#ffffff', tepalBase: '#f2e19b', stamen: '#d4b24c' },
};
export const params = settings(COLORWAYS, 'TULIP', 33, {
  stemCount: { type: 'range', default: 6, min: 1, max: 9, step: 1, label: 'Tulip Stems', affects: 'geometry', describe: 'Number of blooming tulips in the clump.' },
  height: { type: 'range', default: 0.46, min: 0.28, max: 0.65, step: 0.02, label: 'Height (m)', affects: 'geometry', describe: 'Peak tulip height in meters.' },
  bloomOpen: { type: 'range', default: 0.42, min: 0.1, max: 0.95, step: 0.05, label: 'Goblet Openness', affects: 'geometry', describe: 'From closed egg-cup to wide sunlit star.' },
  tepalOuter: { type: 'color', default: BASE.tepalOuter, label: 'Outer Tepal', affects: 'colors', describe: 'Outer 3 goblet petals.' },
  tepalInner: { type: 'color', default: BASE.tepalInner, label: 'Inner Tepal', affects: 'colors', describe: 'Inner 3 goblet petals.' },
  tepalBase: { type: 'color', default: BASE.tepalBase, label: 'Cup Base', affects: 'colors', describe: 'Warm basal flush at cup floor.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Blade Leaf', affects: 'colors', describe: 'Broad glaucous clasping leaf.' },
}, 'spring');
const SEASONS = {
  summer: { height: 0.9, stem: '#9a9a5c', leaf: '#8f8f4c', leafBack: '#a08c4c' },
  autumn: { height: 0.5, leaf: '#9a8450', leafBack: '#86703f' },
  winter: { height: 0.3, leaf: '#5a9050', leafBack: '#6fa25c' },
};
export const rig = {
  blooms: { axis: 'z', range: [-10, 10], describe: 'Graceful spring breeze sway' },
  foliage: { axis: 'x', range: [-4, 4], describe: 'Subtle clasping leaf rustle' },
};
export const detach = ['blooms', 'foliage', 'soil', 'label'];
export const night = { tepalInner: { color: '#ff9eb8', intensity: 0.35, distance: 1.4, describe: 'Soft lantern glow inside tulip goblets' } };

function addTulipLeaf(parts, origin, yaw, len, w, flare, hex, name) {
  const g = surface(7, 4, (u, v) => {
    const hw = w * sin(pow(u, 0.58) * Math.PI * 0.96) * (0.38 + 0.62 * (1 - u * 0.25));
    const y = u * len * (1 - u * 0.22);
    const z = u * u * len * flare + (1 - v * v) * -w * 0.28 * (1 - u * 0.5);
    return [v * hw, y, z + 0.006];
  });
  g.rotateY(yaw);
  g.translate(origin.x, origin.y, origin.z);
  parts.push({ g, c: hex, n: name });
}

function addTulipGoblet(parts, tip, tan, open, sc, C, id) {
  const q = upTo(tan);
  const hm = place(tip, q);

  // Tri-lobed central pistil + 6 dark stamens (they show in a flower that is wide open)
  const pis = rod(0.0045 * sc, 0.0035 * sc, 0.026 * sc, 3);
  pis.translate(0, 0.013 * sc, 0);
  pis.applyMatrix4(hm);
  parts.push({ g: pis, c: C.pistil, n: `pistil_${id}` });

  for (let s = 0; s < 6 && (!plain() || open > 0.6); s++) {
    const a = (s / 6) * TAU;
    const p1 = vec(cos(a) * 0.004 * sc, 0.002 * sc, sin(a) * 0.004 * sc).applyMatrix4(hm);
    const p2 = vec(cos(a) * 0.01 * sc, 0.024 * sc, sin(a) * 0.01 * sc).applyMatrix4(hm);
    wire(parts, [p1.x, p1.y, p1.z], [p2.x, p2.y, p2.z], C.stamen, 0.0014 * sc, 4, `stamen_${id}_${s}`);
  }

  // 6 sculpted cupped goblet tepals (3 outer + 3 inner alternating)
  const h = 0.072 * sc;
  const maxW = 0.027 * sc;
  for (let k = 0; k < 6; k++) {
    const inner = k % 2 === 1;
    const yaw = (k / 6) * TAU;
    const belly = (inner ? 0.024 : 0.027) * sc;
    const spread = (0.012 + open * 0.044) * sc * (inner ? 0.88 : 1.04);
    const evalT = (u, v) => {
      const w = maxW * sin(pow(u, 0.62) * Math.PI * 0.96) * (0.24 + 0.76 * sin(u * Math.PI * 0.88));
      const r = 0.004 * sc + sin(u * Math.PI * 0.72) * belly + pow(u, 1.8) * spread;
      const cup = v * v * 0.011 * sc * (0.3 + 0.7 * sin(u * Math.PI));
      const y = u * h * (1 - open * 0.28 * u * u);
      return [v * w, y, r - cup];
    };
    const rot = hm.clone().multiply(new THREE.Matrix4().makeRotationY(yaw));
    const gBase = surface(2, 4, (u, v) => evalT(u * 0.22, v), 1);
    gBase.applyMatrix4(rot);
    parts.push({ g: gBase, c: C.tepalBase, n: `tepal_base_${id}_${k}` });
    const gBody = surface(5, 4, (u, v) => evalT(0.22 + u * 0.78, v));
    gBody.applyMatrix4(rot);
    parts.push({ g: gBody, c: inner ? C.tepalInner : C.tepalOuter, n: `tepal_${id}_${k}` });
  }
}

export const createAsset = plant('tulip-cluster', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), blooms = part('blooms'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.026], [0.1, 0.02], [0.17, 0.008], [0.2, 0]);

  for (let i = 0; i < p.stemCount; i++) {
    const a = i * GOLDEN + rng() * 0.3;
    const r0 = i === 0 ? 0.01 : 0.03 + (i / p.stemCount) * 0.06;
    const lean = i === 0 ? 0.02 : 0.06 + rng() * 0.09;
    const h = p.height * (0.76 + rng() * 0.28), flat = p.season === 'autumn' ? 1.6 : 1, standing = p.season === 'spring' || p.season === 'summer';
    const dx = cos(a), dz = sin(a);
    const base = vec(dx * r0, 0.01, dz * r0);
    const curve = through(
      base,
      vec(dx * (r0 + lean * 0.35), h * 0.42, dz * (r0 + lean * 0.35)),
      vec(dx * (r0 + lean * 0.75), h * 0.78, dz * (r0 + lean * 0.75)),
      vec(dx * (r0 + lean), h, dz * (r0 + lean)),
    );
    if (standing) blooms.push({ g: tube(curve, 9, 6, 0.0065, 0.0046), c: C.stem, n: `stem_${i + 1}` });

    // 2 broad clasping curved blade leaves per bulb
    addTulipLeaf(foliage, base, a + 0.3, h * (0.58 + rng() * 0.14), 0.034, (0.48 + rng() * 0.22) * flat, C.leaf, `leaf_${i + 1}_a`);
    addTulipLeaf(foliage, curve.getPoint(0.14), a + Math.PI + 0.25, h * (0.48 + rng() * 0.12), 0.026, (0.38 + rng() * 0.18) * flat, C.leafBack, `leaf_${i + 1}_b`);

    const tip = curve.getPoint(1);
    const tan = curve.getTangent(1).lerp(vec(0, 1, 0), 0.55).normalize();
    const open = p.bloomOpen * (0.85 + rng() * 0.3), sc = 0.88 + rng() * 0.26;
    if (p.season === 'spring') addTulipGoblet(blooms, tip, tan, open, sc, C, i + 1);
    // (a flower that is over leaves a seed pod, then the plant draws back into its bulb)
    else if (standing) blooms.push({ g: lathe([[0.004, 0], [0.009 * sc, 0.012 * sc], [0.008 * sc, 0.032 * sc], [0, 0.04 * sc]], 5).applyMatrix4(place(tip, upTo(tan))), c: C.pistil, n: `seed_pod_${i + 1}` });
  }

  if (p.showLabel) label(tag, p.labelText, 0.16, 0.13, C);
});
export default createAsset;
