/*
 * WOODLAND BLUEBELL — Hyacinthoides non-scripta
 *
 * Licence: MIT.
 */
import { TAU, sin, cos, max, round, pow, abs, GOLDEN, vec, turned, place, through, plain, tube, surface, mesh, lathe, ball, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  bell: '#4f63d6', bellRim: '#7f92f2', throat: '#c9d3ff', stamen: '#f5ebb8', stem: '#4e7a48', leaf: '#3b6b38', leafGloss: '#508247', soil: '#4f3e30',
  labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  lilac: { bell: '#7e59cc', bellRim: '#ae8ef0', throat: '#e3d6ff' },
  blush: { bell: '#d97fa8', bellRim: '#f2b1ce', throat: '#fce3ee' },
  white: { bell: '#e8ece6', bellRim: '#ffffff', throat: '#f0f5d8', stamen: '#e8d474' },
};
export const params = settings(COLORWAYS, 'BLUEBELL', 77, {
  stemCount: { type: 'range', default: 5, min: 2, max: 9, step: 1, label: 'Arching Stems', affects: 'geometry', describe: 'Number of drooping raceme stems.' },
  bellsPerStem: { type: 'range', default: 6, min: 3, max: 9, step: 1, label: 'Bells per Stem', affects: 'geometry', describe: 'Number of hanging bell florets per stem.' },
  height: { type: 'range', default: 0.38, min: 0.24, max: 0.56, step: 0.02, label: 'Height (m)', affects: 'geometry', describe: 'Peak arching stem height in meters.' },
  bell: { type: 'color', default: BASE.bell, label: 'Bell Tube', affects: 'colors', describe: 'Cerulean-violet bell corolla.' },
  bellRim: { type: 'color', default: BASE.bellRim, label: 'Recurved Tips', affects: 'colors', describe: 'Curled petal tip highlight.' },
  stamen: { type: 'color', default: BASE.stamen, label: 'Anthers', affects: 'colors', describe: 'Cream pollen anthers inside bell.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Strap Leaf', affects: 'colors', describe: 'Arching glossy basal leaf.' },
}, 'spring');
const SEASONS = {
  summer: { leaf: '#6d8a3a', leafGloss: '#86984a' },
  autumn: { stemCount: 0.6, stem: '#a08c5c', leaf: '#93804a', leafGloss: '#a8945a' },
  winter: { stemCount: 0, leaf: '#4a8040', leafGloss: '#629a50' },
};
export const rig = {
  blooms: { axis: 'z', range: [-12, 12], describe: 'Gentle chime sway of arching racemes' },
  foliage: { axis: 'x', range: [-5, 5], describe: 'Subtle rustle of strap leaves' },
};
export const detach = ['blooms', 'foliage', 'soil', 'label'];
export const night = { bell: { color: '#8fa8ff', intensity: 0.45, distance: 1.5, describe: 'Cool moonlit woodland glow on hanging bells' } };

function addStrapLeaf(parts, yaw, len, w, arch, hex, name) {
  const g = surface(7, 2, (u, s) => {
    const half = w * sin(pow(u, 0.55) * Math.PI * 0.94) * (0.4 + 0.6 * (1 - u * 0.35));
    const z = u * len * 0.72 + u * u * len * 0.28;
    const y = sin(u * Math.PI * 0.72) * arch - u * u * arch * 0.65 + abs(s) * w * 0.2;
    return [s * half, y, z];
  });
  g.rotateY(yaw);
  g.translate(sin(yaw) * 0.012, 0.01, cos(yaw) * 0.012);
  parts.push({ g, c: hex, n: name });
}

function addBluebellFloret(parts, pos, yaw, sc, C, id) {
  // Slender hanging pedicel
  const end = vec(pos.x + sin(yaw) * 0.018 * sc, pos.y - 0.022 * sc, pos.z + cos(yaw) * 0.018 * sc);
  wire(parts, [pos.x, pos.y, pos.z], [end.x, end.y, end.z], C.stem, 0.0014 * sc, 4, `pedicel_${id}`);

  const bm = place(end, turned(0.28, yaw, 0, 'YXZ'));
  // Hollow tubular bell (6-sided)
  const bell = lathe([[0.0025 * sc, 0.002 * sc], [0.0065 * sc, -0.006 * sc], [0.0085 * sc, -0.018 * sc], [0.0105 * sc, -0.026 * sc]].filter((_, i) => i !== 1 || !plain()), 6);
  bell.applyMatrix4(bm);
  parts.push({ g: bell, c: C.bell, n: `bell_tube_${id}` });

  // 6 flared, recurved pointed tepal tips
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const r0 = 0.0102 * sc, r1 = 0.0175 * sc, r2 = 0.02 * sc;
    const y0 = -0.0255 * sc, y1 = -0.031 * sc, y2 = -0.027 * sc;
    const da = Math.PI / 6;
    const pL = [cos(a - da) * r0, y0, sin(a - da) * r0];
    const pR = [cos(a + da) * r0, y0, sin(a + da) * r0];
    const pM = [cos(a) * r1, y1, sin(a) * r1];
    const pT = [cos(a) * r2, y2, sin(a) * r2];
    const tip = mesh(plain() ? [...pL, ...pR, ...pT] : [...pL, ...pR, ...pM, ...pL, ...pM, ...pT, ...pM, ...pR, ...pT]);
    tip.applyMatrix4(bm);
    parts.push({ g: tip, c: C.bellRim, n: `bell_tip_${id}_${k}` });
  }

  // Pale cream anther cluster peeking inside the hollow bell
  const anth = ball(0.0036 * sc, 0);
  anth.translate(0, -0.024 * sc, 0);
  anth.applyMatrix4(bm);
  parts.push({ g: anth, c: C.stamen, n: `stamen_${id}` });
}

export const createAsset = plant('bluebell', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), blooms = part('blooms'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.024], [0.09, 0.019], [0.16, 0.008], [0.19, 0]);

  // Fountain of glossy arching strap leaves
  const leafCount = 16;
  for (let i = 0; i < leafCount; i++) {
    const yaw = i * GOLDEN + (rng() - 0.5) * 0.3;
    // (after the flowers the leaves lie down and wither; new ones push through in winter)
    const len = (0.18 + rng() * 0.14) * (0.75 + p.height * 0.65) * ({ winter: 0.32, autumn: 0.6 }[p.season] ?? 1);
    const arch = (0.14 + rng() * 0.12) * ({ summer: 0.6, autumn: 0.25, winter: 0.4 }[p.season] ?? 1);
    addStrapLeaf(foliage, yaw, len, 0.012 + rng() * 0.005, arch, i % 3 === 0 ? C.leafGloss : C.leaf, `leaf_${i + 1}`);
  }

  // Graceful one-sided arching racemes
  for (let i = 0; i < p.stemCount; i++) {
    const a = i * GOLDEN + rng() * 0.35;
    const h = p.height * (0.76 + rng() * 0.28);
    const reach = 0.1 + rng() * 0.09;
    const dx = sin(a), dz = cos(a);
    const curve = through(
      vec(dx * 0.015, 0.01, dz * 0.015),
      vec(dx * reach * 0.25, h * 0.58, dz * reach * 0.25),
      vec(dx * reach * 0.72, h, dz * reach * 0.72),
      vec(dx * reach * 1.15, h - 0.035, dz * reach * 1.15),
      vec(dx * reach * 1.32, h - 0.085, dz * reach * 1.32),
    );
    blooms.push({ g: tube(curve, 11, 5, 0.0042, 0.0022), c: C.stem, n: `stem_${i + 1}` });

    const bN = round(p.bellsPerStem);
    for (let b = 0; b < bN; b++) {
      const t = b / max(1, bN - 1);
      const u = 0.52 + t * 0.46;
      const bp = curve.getPoint(u);
      const sc = 1.05 - t * 0.32;
      if (p.season !== 'spring') blooms.push({ g: ball(0.0062 * sc, 0).translate(bp.x, bp.y, bp.z), c: C.stem, n: `seed_pod_${i + 1}_${b + 1}` });
      else addBluebellFloret(blooms, bp, a + (b % 2 === 0 ? 0.35 : -0.35), sc, C, `${i + 1}_${b + 1}`);
    }
  }

  if (p.showLabel) label(tag, p.labelText, 0.15, 0.12, C);
});
export default createAsset;
