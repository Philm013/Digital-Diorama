/*
 * VARIEGATED HOSTA — Hosta sieboldiana
 *
 * Licence: MIT.
 */
import { sin, cos, max, min, round, pow, abs, GOLDEN, vec, turned, place, through, plain, tube, mesh, cone, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  blade: '#356b44', bladeDark: '#265233', margin: '#e6ebc5', petiole: '#5b8756', scape: '#688f60', bell: '#c4b0eb', bellTip: '#ede6ff', soil: '#4f3e30',
  labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  halcyon: { blade: '#436e73', bladeDark: '#2f5257', margin: '#6d999e', petiole: '#537a7a', bell: '#b5a8e0' },
  gold: { blade: '#9cb53f', bladeDark: '#7a942b', margin: '#3d6932', petiole: '#7f9c3a', bell: '#e3d9f5' },
  patriot: { blade: '#224f2d', bladeDark: '#17381f', margin: '#f7f7ee', petiole: '#4c754b', bell: '#cbb8f0' },
};
export const params = settings(COLORWAYS, 'HOSTA', 61, {
  leafCount: { type: 'range', default: 22, min: 12, max: 30, step: 1, label: 'Rosette Leaves', affects: 'geometry', describe: 'Overlapping cordate leaves in the mound.' },
  radius: { type: 'range', default: 0.42, min: 0.26, max: 0.62, step: 0.02, label: 'Mound Radius (m)', affects: 'geometry', describe: 'Horizontal spread of the foliage dome.' },
  showScape: { type: 'toggle', default: true, label: 'Flower Scape', affects: 'geometry', describe: 'Include slender lavender bell flower stalk.' },
  blade: { type: 'color', default: BASE.blade, label: 'Inner Blade', affects: 'colors', describe: 'Center ribbed leaf zone.' },
  margin: { type: 'color', default: BASE.margin, label: 'Variegated Rim', affects: 'colors', describe: 'Contrasting outer leaf margin.' },
  bell: { type: 'color', default: BASE.bell, label: 'Scape Blossom', affects: 'colors', describe: 'Lavender bell flower color.' },
});
const SEASONS = {
  spring: { showScape: false, radius: 0.72, blade: '#4c8a4a', bladeDark: '#3a7040', margin: '#eef2c8' },
  autumn: { showScape: false, blade: '#c2a340', bladeDark: '#a88a34', margin: '#e4d8a4', petiole: '#a89858' },
  winter: { showScape: false, leafCount: 0.35, radius: 0.7, blade: '#8a7048', bladeDark: '#745c3a', margin: '#a89068', petiole: '#7e6a46' },
};
export const rig = {
  scape: { axis: 'z', range: [-10, 10], describe: 'Delicate sway of tall flower scape' },
  foliage: { axis: 'y', range: [-4, 4], describe: 'Subtle rotation of overlapping leaf dome' },
};
export const detach = ['scape', 'foliage', 'soil', 'label'];
export const night = { bell: { color: '#d4c4ff', intensity: 0.32, distance: 1.5, describe: 'Soft moonlit lilac glow on flower scape' } };

function addVariegatedLeaf(parts, tip, yaw, pitch, len, maxW, innerHex, marginHex, idx) {
  const uSegs = plain() ? 4 : 6;
  const vStops = plain() ? [-1, -0.7, 0, 0.7, 1] : [-1, -0.7, -0.35, 0, 0.35, 0.7, 1];
  const evalPt = (u, v) => {
    const lobe = u < 0.22 ? sin((u / 0.22) * Math.PI * 0.5) : 1;
    const taper = pow(max(0, 1 - pow(u, 1.3)), 0.72);
    const w = maxW * lobe * (0.18 + 0.82 * taper);
    const notch = (1 - min(1, u * 4.2)) * abs(v) * len * 0.11;
    const rib = cos(v * Math.PI * 3) * 0.0045 * sin(u * Math.PI);
    const cup = v * v * maxW * 0.28 * (0.3 + 0.7 * sin(u * Math.PI * 0.85));
    const arch = sin(u * Math.PI * 0.62) * len * 0.18 - u * u * len * 0.36;
    return [v * w, arch + cup + rib, u * len - notch];
  };
  const grid = [];
  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    grid.push(vStops.map((v) => evalPt(u, v)));
  }
  const innerVerts = [], marginVerts = [];
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vStops.length - 1; j++) {
      const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j + 1], d = grid[i + 1][j];
      const isMargin = j === 0 || j === vStops.length - 2 || i === uSegs - 1;
      const dst = isMargin ? marginVerts : innerVerts;
      dst.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const m = place(tip, turned(pitch, yaw, 0, 'YXZ'));
  const gIn = mesh(innerVerts);
  gIn.applyMatrix4(m);
  parts.push({ g: gIn, c: innerHex, n: `leaf_inner_${idx}` });

  const gOut = mesh(marginVerts);
  gOut.applyMatrix4(m);
  parts.push({ g: gOut, c: marginHex, n: `leaf_margin_${idx}` });
}

export const createAsset = plant('hosta', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), scape = part('scape'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.032], [0.14, 0.025], [0.24, 0.01], [0.28, 0]);

  // Symmetrical phyllotaxis dome of overlapping ribbed cordate leaves
  const lN = round(p.leafCount);
  const sc = p.radius / 0.42;
  for (let i = 0; i < lN; i++) {
    const t = i / max(1, lN - 1); // 0 = upright inner, 1 = low outer skirt
    const yaw = i * GOLDEN + (rng() - 0.5) * 0.14;
    const petR = (0.04 + t * 0.18) * sc;
    const petY = (0.31 - t * 0.15 + rng() * 0.025) * sc * (p.season === 'winter' ? 0.22 : 1);
    const dx = sin(yaw), dz = cos(yaw);
    const tip = vec(dx * petR, petY, dz * petR);
    wire(foliage, [dx * 0.015, 0.015, dz * 0.015], [tip.x, tip.y, tip.z], C.petiole, 0.0055 * sc, 4, `petiole_${i + 1}`, 0.75);

    const len = (0.16 + t * 0.13 + rng() * 0.02) * sc;
    const w = (0.075 + t * 0.045) * sc;
    const pitch = -0.38 + t * 0.62;
    addVariegatedLeaf(foliage, tip, yaw, pitch, len, w, t > 0.65 ? C.bladeDark : C.blade, C.margin, i + 1);
  }

  // Optional slender arching lavender bell flower scape
  if (p.showScape) {
    const sh = 0.66 * sc;
    const curve = through(vec(0, 0.02, 0), vec(0.02, sh * 0.45, 0.01), vec(0.06, sh * 0.82, 0.03), vec(0.1, sh, 0.05));
    scape.push({ g: tube(curve, 10, 5, 0.005 * sc, 0.0025 * sc), c: C.scape, n: 'flower_scape' });
    for (let b = 0; b < 8; b++) {
      const u = 0.62 + (b / 7) * 0.35;
      const bp = curve.getPoint(u);
      const yaw = b * 2.3999;
      const bsc = (1 - (b / 8) * 0.38) * sc;
      const end = vec(bp.x + sin(yaw) * 0.02 * bsc, bp.y - 0.012 * bsc, bp.z + cos(yaw) * 0.02 * bsc);
      wire(scape, [bp.x, bp.y, bp.z], [end.x, end.y, end.z], C.scape, 0.0016 * sc, 3, `pedicel_${b + 1}`, 0.75);
      const bell = cone(0.014 * bsc, 0.034 * bsc, 6, true);
      bell.rotateX(0.55);
      bell.rotateY(yaw);
      bell.translate(end.x + sin(yaw) * 0.01 * bsc, end.y - 0.014 * bsc, end.z + cos(yaw) * 0.01 * bsc);
      scape.push({ g: bell, c: b > 5 ? C.bellTip : C.bell, n: `bell_${b + 1}` });
    }
  }

  if (p.showLabel) label(tag, p.labelText, 0.24 * sc, 0.22 * sc, C);
});
export default createAsset;
