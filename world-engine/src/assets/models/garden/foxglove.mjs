/*
 * FOXGLOVE — Digitalis purpurea
 *
 * Licence: MIT.
 */
import { TAU, sin, cos, max, round, pow, abs, GOLDEN, vec, turned, place, through, plain, tube, surface, mesh, ball, cone, wire, mound, label, settings, plant } from './kit.mjs';

const BASE = {
  bell: '#c94b8c', bellRim: '#e687b6', throat: '#f7d7e6', spot: '#4e1435', bud: '#9e346b', sepal: '#547a3f', stem: '#5d8246', leaf: '#4a6e39',
  leafDark: '#38562b', soil: '#584535', labelWood: '#b89462', labelText: '#241c14',
};
export const COLORWAYS = {
  default: BASE,
  apricot: { bell: '#e8906b', bellRim: '#f7bfa1', throat: '#fff0e3', spot: '#7a2f1d', bud: '#c96f4d' },
  ivory: { bell: '#f0ece0', bellRim: '#ffffff', throat: '#f9f2cf', spot: '#6b4f35', bud: '#d6d4be' },
  plum: { bell: '#6d3580', bellRim: '#a366b8', throat: '#e9d4f0', spot: '#290d33', bud: '#4e235e' },
};
export const params = settings(COLORWAYS, 'FOXGLOVE', 29, {
  spireCount: { type: 'range', default: 2, min: 1, max: 3, step: 1, label: 'Flower Spires', affects: 'geometry', describe: 'Number of tall vertical racemes.' },
  bellCount: { type: 'range', default: 16, min: 8, max: 22, step: 1, label: 'Bells per Spire', affects: 'geometry', describe: 'Number of tubular blossoms along each spire.' },
  height: { type: 'range', default: 1.25, min: 0.75, max: 1.65, step: 0.05, label: 'Height (m)', affects: 'geometry', describe: 'Peak spire height in meters.' },
  bell: { type: 'color', default: BASE.bell, label: 'Bell Tube', affects: 'colors', describe: 'Outer tubular corolla color.' },
  bellRim: { type: 'color', default: BASE.bellRim, label: 'Bell Lip', affects: 'colors', describe: 'Flared lower lip highlight.' },
  throat: { type: 'color', default: BASE.throat, label: 'Inner Throat', affects: 'colors', describe: 'Pale hollow bell interior.' },
  spot: { type: 'color', default: BASE.spot, label: 'Throat Spots', affects: 'colors', describe: 'Pollinator-guide speckles inside lip.' },
  leaf: { type: 'color', default: BASE.leaf, label: 'Rosette Leaf', affects: 'colors', describe: 'Broad ovate basal leaf color.' },
});
const SEASONS = {
  spring: { spireCount: 0, leaf: '#56803f' },
  autumn: { height: 0.92, stem: '#8a7448', sepal: '#7d6238', bud: '#6e5534', leaf: '#6f7a3c', leafDark: '#5c6632' },
  winter: { spireCount: 0, leaf: '#526a3a', leafDark: '#41552f' },
};
export const rig = {
  spire: { axis: 'z', range: [-8, 8], describe: 'Tall raceme sway in woodland breeze' },
  foliage: { axis: 'y', range: [-5, 5], describe: 'Subtle rosette twist' },
};
export const detach = ['spire', 'foliage', 'soil', 'label'];
export const night = { throat: { color: '#ff9fd0', intensity: 0.45, distance: 1.8, describe: 'Soft fairy-lantern glow inside drooping bells' } };

function addOvateLeaf(parts, pos, yaw, pitch, len, maxW, hex, name) {
  const g = surface(6, 4, (u, v) => {
    const w = maxW * sin(pow(u, 0.68) * Math.PI) * (0.25 + 0.75 * sin(u * Math.PI * 0.85));
    const rib = cos(v * TAU) * 0.0035 * u * (1 - u);
    const fold = abs(v) * maxW * 0.22;
    const arch = sin(u * Math.PI * 0.65) * len * 0.18 - u * u * len * 0.28;
    return [v * w, arch + fold + rib, u * len];
  });
  g.rotateX(-pitch);
  g.rotateY(yaw);
  g.translate(pos.x, pos.y, pos.z);
  parts.push({ g, c: hex, n: name });
}

function addFoxgloveBell(parts, attachPos, yaw, droop, sc, C, id) {
  // Short arching pedicel
  const end = vec(attachPos.x + sin(yaw) * 0.032 * sc, attachPos.y - 0.012 * sc, attachPos.z + cos(yaw) * 0.032 * sc);
  wire(parts, [attachPos.x, attachPos.y, attachPos.z], [end.x, end.y, end.z], C.sepal, 0.0028 * sc, 4, `pedicel_${id}`);

  const q = turned(droop, yaw, 0, 'YXZ');
  const bm = place(end, q);

  // Green calyx collar
  const cal = cone(0.011 * sc, 0.016 * sc, 5);
  cal.rotateX(Math.PI);
  cal.translate(0, -0.002 * sc, 0);
  cal.applyMatrix4(bm);
  parts.push({ g: cal, c: C.sepal, n: `calyx_${id}` });

  // Hollow open-mouthed tubular bell built from exact ring quads with extended lower lip
  const rings = [
    { y: 0.0, rx: 0.007, rz: 0.007, lip: 0.0 },
    { y: -0.014, rx: 0.013, rz: 0.012, lip: 0.0 },
    { y: -0.032, rx: 0.019, rz: 0.016, lip: 0.002 },
    { y: -0.048, rx: 0.02, rz: 0.017, lip: 0.006 },
    { y: -0.06, rx: 0.024, rz: 0.022, lip: 0.015 },
  ];
  const segs = plain() ? 6 : 10;
  const ptAt = (ri, j, scaleR = 1) => {
    const r = rings[ri];
    const a = (j / segs) * TAU;
    const lower = max(0, sin(a)); // +Z side = extended landing lip
    return [cos(a) * r.rx * scaleR * sc, (r.y - lower * r.lip) * sc, sin(a) * r.rz * scaleR * sc + lower * r.lip * 0.35 * sc];
  };
  // Outer body (the first four rings) and flared rim (the last two)
  const buildBand = (over, scaleR, col, tag) => {
    const verts = [];
    for (let i = 1; i < over.length; i++) {
      for (let j = 0; j < segs; j++) {
        const jn = (j + 1) % segs;
        const a = ptAt(over[i - 1], j, scaleR), b = ptAt(over[i - 1], jn, scaleR), c = ptAt(over[i], jn, scaleR), d = ptAt(over[i], j, scaleR);
        verts.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    const g = mesh(verts);
    g.applyMatrix4(bm);
    parts.push({ g, c: col, n: `bell_${tag}_${id}` });
  };
  buildBand(plain() ? [0, 2, 3] : [0, 1, 2, 3], 1, C.bell, 'tube');
  buildBand([3, 4], 1, C.bellRim, 'lip');
  // Pale inner throat lining, slightly inset
  buildBand(plain() ? [3, 4] : [2, 3, 4], 0.88, C.throat, 'throat');

  // 4 signature dark pollinator-guide spots on the inner lower lip
  const spots = [[-0.006, -0.052, 0.015], [0.006, -0.052, 0.015], [0.0, -0.045, 0.013], [0.0, -0.059, 0.018]];
  spots.forEach((sp, k) => {
    const dot = ball(0.0028 * sc, 0);
    dot.scale(1, 1, 0.5);
    dot.translate(sp[0] * sc, sp[1] * sc, sp[2] * sc);
    dot.applyMatrix4(bm);
    parts.push({ g: dot, c: C.spot, n: `spot_${id}_${k}` });
  });
}

export const createAsset = plant('foxglove', { COLORWAYS, params, SEASONS }, (p, C, rng, part) => {
  const soil = part('soil'), foliage = part('foliage'), spire = part('spire'), tag = part('label');

  if (p.showSoil) mound(soil, C.soil, [0, 0.035], [0.14, 0.028], [0.24, 0.012], [0.28, 0]);

  // Lush basal rosette of broad ribbed ovate leaves
  const leafCount = 14;
  for (let i = 0; i < leafCount; i++) {
    const t = i / leafCount;
    const yaw = i * GOLDEN + (rng() - 0.5) * 0.2;
    const pitch = 0.18 + (1 - t) * 0.62;
    const len = 0.24 + t * 0.14 + rng() * 0.04;
    const w = 0.068 + t * 0.032;
    addOvateLeaf(foliage, vec(sin(yaw) * 0.03, 0.02 + (1 - t) * 0.03, cos(yaw) * 0.03), yaw, pitch, len, w, t < 0.45 ? C.leafDark : C.leaf, `rosette_leaf_${i + 1}`);
  }

  // Tall flowering spires
  const sCount = round(p.spireCount);
  for (let s = 0; s < sCount; s++) {
    const sa = s * (TAU / sCount) + 0.4;
    const lean = s === 0 ? 0.04 : 0.12 + rng() * 0.06;
    const h = p.height * (s === 0 ? 1.0 : 0.78 + rng() * 0.12);
    const dx = cos(sa), dz = sin(sa);
    const curve = through(
      vec(dx * 0.025, 0.01, dz * 0.025),
      vec(dx * lean * 0.35, h * 0.35, dz * lean * 0.35),
      vec(dx * lean * 0.75, h * 0.72, dz * lean * 0.75),
      vec(dx * lean, h, dz * lean),
    );
    spire.push({ g: tube(curve, 12, 6, 0.012, 0.004), c: C.stem, n: `stalk_${s + 1}` });

    // Diminishing stem leaves below the flower spike
    for (let l = 0; l < 5; l++) {
      const u = 0.14 + l * 0.08;
      const lp = curve.getPoint(u);
      addOvateLeaf(spire, lp, l * 2.3999 + sa, 0.55 + l * 0.08, 0.19 - l * 0.024, 0.048 - l * 0.006, C.leaf, `stem_leaf_${s + 1}_${l + 1}`);
    }

    // One-sided cascading spiral of drooping bells (foxgloves characteristically bias toward sunlight)
    const bCount = round(p.bellCount);
    for (let b = 0; b < bCount; b++) {
      const t = b / max(1, bCount - 1);
      const u = 0.46 + t * 0.44;
      const bp = curve.getPoint(u);
      const yaw = sa + sin(b * 1.35) * 1.05 + (rng() - 0.5) * 0.25;
      const sc = 1.08 - t * 0.42;
      const droop = -0.68 - t * 0.18 + (rng() - 0.5) * 0.12;
      if (p.season === 'autumn') spire.push({ g: cone(0.0085 * sc, 0.024 * sc, 5).translate(0, 0.012 * sc, 0).applyMatrix4(place(bp, turned(0.9, yaw, 0, 'YXZ'))), c: b % 3 ? C.sepal : C.bud, n: `seed_pod_${s + 1}_${b + 1}` });
      else addFoxgloveBell(spire, bp, yaw, droop, sc, C, `${s + 1}_${b + 1}`);
    }

    // Tight conical apical buds crowning the very tip
    for (let k = 0; k < 6; k++) {
      const u = 0.91 + (k / 5) * 0.085;
      const bp = curve.getPoint(u);
      const yaw = k * 2.3999 + sa;
      const sc = 0.9 - k * 0.11;
      const bud = cone(0.011 * sc, 0.028 * sc, 6);
      bud.rotateX(0.45);
      bud.rotateY(yaw);
      bud.translate(bp.x + sin(yaw) * 0.01 * sc, bp.y + 0.004, bp.z + cos(yaw) * 0.01 * sc);
      spire.push({ g: bud, c: k > 3 ? C.sepal : C.bud, n: `apex_bud_${s + 1}_${k + 1}` });
    }
  }

  if (p.showLabel) label(tag, p.labelText, 0.24, 0.18, C);
});
export default createAsset;
