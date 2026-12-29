// Transit pavilion, the showground's domed hall.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, poser, showNight, PI, TAU, sin, cos, shade, surface } from './kit.mjs';

const BASE = {
  paint: '#f4f6f7', accent: '#ff570a', trim: '#223042', metal: '#b3c6d1', glass: '#8ad9fd', lamp: '#f3fbff',
  deck: '#b57644', earth: '#98613d',
};
export const COLORWAYS = {
  default: { ...BASE }, 'Alpine blue': { ...BASE, paint: '#ecf3fc', accent: '#2183f4', trim: '#1f344e' },
  'Silver circuit': { ...BASE, paint: '#98a9b1', accent: '#ffe52f', trim: '#19232a' },
};
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  roofState: {
    type: 'choice', label: 'Glass canopy', default: 'Cutaway', options: ['Cutaway', 'Full dome', 'Hidden'],
    affects: 'geometry', describe: 'Show the opening section, enclose the hall or remove the roof.',
  },
  rise: {
    type: 'range', label: 'Roof rise', default: 13.4, min: 11, max: 16, step: 0.1, unit: 'm', affects: 'geometry',
    describe: 'Vertical radius of the triangulated vault.',
  },
  bays: {
    type: 'range', label: 'Bays', default: 32, min: 24, max: 44, step: 2, unit: '', affects: 'geometry',
    describe: 'Diagonal span count around the vault.',
  },
  signage: {
    type: 'toggle', label: 'Banners', default: true, affects: 'geometry', describe: 'Install the exhibition flags.',
  },
});
export const rig = { door: { axis: 'y', range: [0, 98], describe: 'Open glass entrance', motion: 'rotate' } };
export const detach = ['door', 'roof', 'quay', 'foundation', 'banners'];
export { showNight as night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, pin, add, block, cyl, rod, tube, quad, glass, done } = bench(
    { id: 'expo-pavilion', COLORWAYS, params, rig, signs: true }, user,
  );
  const metal = C.metal, navy = C.trim, white = C.paint, orange = C.accent;
  const wallHeight = p.rise;
  // Ring coordinates match the superelliptical terrain boundary, with a deeper northern quay.
  function footprint(t, inset, y) {
    const rear = cos(t) < 0, n = rear ? 3.25 : 2.14;
    const f = (1 - Math.abs(sin(t)) ** n) ** (1 / n);
    return [(26.752 - inset) * sin(t), y, (rear ? -1 : 1) * (17.205 - inset) * f];
  }
  pin('foundation');
  function band(in0, y0, in1, y1, c) {
    for (let i = 0; i < 112; i++) {
      const a = (i * TAU) / 112, b = ((i + 1) * TAU) / 112;
      quad(footprint(a, in0, y0), footprint(a, in1, y1), footprint(b, in1, y1), footprint(b, in0, y0), c);
    }
  }
  band(1.179, -1.583, 0.597, -1.562, navy); band(0.597, -1.562, 0.316, -1.391, navy);
  band(0.316, -1.391, 0.289, -0.95, navy); band(0.289, -0.95, 0.099, -0.884, metal);
  band(0.099, -0.884, 0, -0.736, white); band(0, -0.736, 0, -0.249, white); band(0, -0.249, 0.044, -0.171, white);
  band(0.044, -0.171, 0.628, -0.171, white); band(0.628, -0.171, 0.716, -0.449, metal);
  for (let j = 0; j < 112; j++) {
    const a = (j * TAU) / 112, b = ((j + 1) * TAU) / 112;
    add(surface([...footprint(a, 0.644, -0.492), 0, -0.492, 0, ...footprint(b, 0.644, -0.492)]), navy);
    add(surface([...footprint(a, 1.179, -1.583), 0, -1.583, 0, ...footprint(b, 1.179, -1.583)]), navy);
  }
  for (let j = 0; j < 112; j++) {
    const a = (j * TAU) / 112, b = ((j + 1) * TAU) / 112;
    const rim = (t) => footprint(t, 0.26, -1.084);
    rod(rim(a), rim(b), 0.047, j % 14 < 11 ? orange : navy, 5);
    if (j % 4 === 0) { const pt = footprint(a, 0, -0.581); cyl(0.043, 0.161, ...pt, metal, 'y', 7); }
    if (cos(a) > 0 && cos(b) > 0) {
      const cut = footprint(a, 0.72, -0.207);
      const cutNext = footprint(b, 0.72, -0.207);
      rod(cut, cutNext, 0.051, orange);
    }
  }
  // Approach roads with white dashes, offset edge paint and crossing lanes.
  function dash(x, z, yaw = 0) { block(1.213, 0.024, 0.091, x, -0.231, z, white, 0, yaw); }
  for (let j = -3; j <= 3; j++) { dash(1.928 * j, -2.596); }
  for (let j = -5; j <= 5; j++) {
    const a = 0.053 * j - 0.013, b = 0.053 * j + 0.013;
    const u = footprint(a, 1.225, -0.228), v = footprint(b, 1.225, -0.228);
    rod(u, v, 0.067, white, 4);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) { block(0.21, 0.036, 2.304, 6.504 * s + 0.382 * i * s, -0.214, -2.617, white); }
    for (const z of [-0.242, -5.12]) {
      block(15.798, 0.031, 0.064, 0, -0.219, z, orange); block(15.799, 0.031, 0.069, 0, -0.219, z + 0.156, white);
    }
    for (let j = 0; j < 5; j++) {
      const t = s * (0.363 + 0.214 * j);
      const a = footprint(t, 1.434, -0.222), b = footprint(t + 0.078 * s, 1.434, -0.222);
      rod(a, b, 0.075, white, 4);
    }
  }
  pin('quay');
  const post = (x, y, z, h, c) => {
    cyl(0.074, h, x, y + 0.5 * h, z, c, 'y', 8); cyl(0.081, 0.101, x, y + h - 0.089, z, white, 'y', 8);
    cyl(0.112, 0.053, x, y + 0.024, z, navy, 'y', 8);
  };
  block(50.488, 0.563, 0.297, 0, -0.066, -6.37, metal); block(50.512, 0.083, 0.385, 0, 0.228, -6.373, white);
  for (let i = -12; i <= 12; i++) {
    const x = 2.048 * i;
    block(0.377, 0.293, 0.415, x, 0.017, -6.414, navy);
    if (x < 5 || x > 13) {
      post(x, 0.21, -6.388, 0.677, navy);
      if (i < 2 || (i > 6 && i < 12)) {
        for (const y of [0.492, 0.826]) { rod([x, y, -6.388], [x + 2.048, y, -6.388], 0.039, metal, 5); }
      }
    }
  }
  // Timber fingers and their edge piles are recessed into the channel.
  for (let j = 0; j < 27; j++) { block(2.136, 0.169, 0.208, 10.563, 0.178, -6.683 - 0.218 * j, C.deck); }
  for (let j = 0; j < 17; j++) { block(0.214, 0.155, 1.741, 11.724 + 0.224 * j, 0.178, -7.459, C.deck); }
  for (const x of [9.587, 11.521, 15.242]) {
    for (let j = 0; j < (15.242 === x ? 2 : 4); j++) {
      const z = -6.814 - 1.763 * j;
      cyl(0.136, 1.092, x, 0.096, z, navy); cyl(0.149, 0.107, x, 0.665, z, white);
    }
  }
  // Loading dock and its distinct striped bump rails.
  block(4.973, 0.944, 1.108, -21.085, 0.572, -5.657, metal); block(5.057, 0.161, 1.212, -21.085, 1.058, -5.657, white);
  for (let i = 0; i < 11; i++) {
    block(0.207, 0.41, 0.097, 0.451 * i - 23.41, 0.796, -5.074, i % 2 ? orange : navy, -0.43);
  }
  for (let i = 0; i < 7; i++) {
    const x = 2.113 * i - 24.66;
    if (3 !== i && 4 !== i) {
      block(1.726, 0.427, 0.381, x, 0.215, -1.149, white);
      for (let j = 0; j < 4; j++) { block(0.187, 0.374, 0.39, x - 0.634 + 0.433 * j, 0.212, -1.147, orange, -0.444); }
    }
  }
  for (const [x, z] of [
    [-10.962, 8.335], [-11.226, 6.813], [-15.046, 11.144], [-18.957, -0.738], [-10.621, -1.009], [-24.376, 1.712],
  ]) {
    block(0.496, 0.061, 0.497, x, -0.163, z, navy); cyl(0.185, 0.588, x, 0.153, z, orange, 'y', 10, 0.036);
    cyl(0.126, 0.13, x, 0.178, z, white, 'y', 10, 0.086);
  }
  for (const s of [-1, 1]) {
    for (const i of [0, 1, 2, 3]) {
      const z = 1.55 + 2.07 * i;
      post(9.685 * s, -0.209, z, 0.744, navy);
      if (3 !== i) {
        tube([[9.685 * s, 0.385, z], [9.685 * s, 0.169, z + 1.035], [9.685 * s, 0.385, z + 2.07]], 0.021, orange, 4, 6);
      }
    }
  }
  // A small outdoor table on the campground overlook.
  const tx = 19.12;
  for (let j = -2; j <= 2; j++) { block(1.653, 0.074, 0.164, tx, 0.916, 0.168 * j - 0.374, C.deck); }
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) {
      rod([tx + 0.625 * s, 0.129, 0.645 * d - 0.374], [tx + 0.625 * s, 0.896, -0.374 - 0.241 * d], 0.074, metal, 4);
    }
    block(0.146, 0.096, 1.762, tx + 0.625 * s, 0.454, -0.374, navy);
    for (let j = 0; j < 2; j++) { block(1.833, 0.072, 0.138, tx, 0.549, (0.625 + 0.145 * j) * s - 0.374, C.deck); }
  }
  if (p.signage) {
    pin('banners');
    for (const [x, z, h, direction] of [
      [-8.2, -4.989, 5.313, 1], [8.183, -4.823, 5.313, -1], [-23.776, -0.582, 4.771, 1], [24.013, -0.517, 4.771, -1],
    ]) {
      cyl(0.068, h + 0.47, x, h / 2 - 0.195, z, metal, 'y', 8); cyl(0.218, 0.486, x, 0.122, z, navy, 'y', 10);
      block(1.569, 0.061, 0.068, x + 0.647 * direction, h, z, navy);
      const center = x + 0.732 * direction;
      block(1.296, 3.591, 0.038, center, h - 1.879, z, orange); block(1.299, 0.111, 0.049, center, h - 3.586, z, white);
      for (let i = -1; i <= 1; i++) { block(0.181, 0.702, 0.059, center + 0.287 * i, h - 0.961, z, white, -0.42); }
      for (let i = 0; i < 4; i++) { block(1.299, 0.041, 0.053, center, h - 3.41 + 0.102 * i, z, white); }
    }
  }
  if ('Hidden' !== p.roofState) {
    const partial = 'Cutaway' === p.roofState, N = 2 * Math.round(p.bays / 2);
    pin('roof');
    // Stagger the node rows to form a triangular space frame. Both panes sharing an edge
    // reference the same two points, including the perimeter of the retracted section.
    const skin = (i, j, front = false) => {
      const a = (i / N - 0.5) * (partial ? 2.858 : PI);
      const phi = partial ? ((0.786 - 0.368 * sin(a) ** 2) * j) / 3 : (j * PI) / 14;
      const t = front ? a : PI - a;
      const pt = footprint(t, 0.382, 0), k = cos(phi);
      return [pt[0] * k, wallHeight * sin(phi) - 0.144, pt[2] * k];
    };
    const panel = (a, b, c) =>
      add(surface([...a, ...b, ...c]), shade(C.glass, 0.922 + 0.148 * sin(27 * (a[0] + b[2] + c[1]))), true);
    for (const front of partial ? [false] : [false, true]) {
      const rows = partial ? 3 : 7;
      let prev = [];
      for (let j = 0; j <= rows; j++) {
        const row = Array.from({ length: N + 1 }, (_, i) =>
          skin(0 === i || i === N ? i : i + (j % 2 ? 0.5 : 0), j, front),
        );
        for (let i = 0; i <= N; i++) {
          const a = row[i], b = row[i + 1], u = prev[i], v = prev[i + 1];
          const entry = front && 1 === j && i === N / 2 - 1;
          if (i < N && !(j === rows && !partial)) {
            rod(a, b, 0 === j ? 0.119 : partial && j === rows ? 0.178 : 0.078, 0 === j ? navy : white, 7);
            if (partial && j === rows) {
              const drop = (q) => [1.015 * q[0], q[1] - 0.377, 1.02 * q[2]];
              rod(drop(a), drop(b), 0.077, metal); rod(a, drop(b), 0.038, white, 5); rod(a, drop(a), 0.045, metal, 5);
              if (i % 4 === 1) { cyl(0.21, 0.133, ...drop(a), navy, 'y', 10); }
              if (i % 4 === 1) { cyl(0.198, 0.081, drop(a)[0], drop(a)[1] - 0.1, drop(a)[2], C.lamp, 'y', 10); }
            }
          }
          if (0 !== j) {
            if (0 === i || i === N) { rod(u, a, 0.152, white, 8); } else { rod(u, a, i % 4 === 0 ? 0.096 : 0.054, metal, 5); }
            if (i !== N && !entry) {
              if (j % 2) {
                rod(v, a, 0.061, white, 6); panel(u, v, a);
                if (7 !== j || partial) { panel(v, b, a); }
              } else { rod(u, b, 0.063, white, 6); panel(u, v, b); panel(u, b, a); }
            }
          } else if (i % 4 === 0) {
            cyl(0.289, 0.757, a[0], 0.117, a[2], metal, 'y', 8); cyl(0.309, 0.153, a[0], 0.562, a[2], orange, 'y', 8);
          }
        }
        prev = row;
      }
    }
    if (!partial) {
      const [left, , z] = skin(N / 2 - 1, 0, true), [right] = skin(N / 2, 0, true);
      const x = (left + right) / 2, top = 2.227;
      block(right - left, 0.121, 0.735, x, -0.11, z, metal);
      for (const k of [x - 0.665, x + 0.665]) { block(0.097, 2.319, 0.128, k, 1.081, z, white); }
      block(1.443, 0.124, 0.201, x, top, z, white);
      const u = skin(N / 2 - 1, 0, true),
        v = skin(N / 2, 0, true),
        a = skin(N / 2 - 0.5, 1, true),
        b = skin(N / 2 + 0.5, 1, true);
      const upperLeft = [x - 0.665, top, z], upperRight = [x + 0.665, top, z];
      quad(u, [x - 0.665, -0.084, z], upperLeft, a, C.glass, true);
      quad(v, [x + 0.665, -0.084, z], upperRight, b, C.glass, true); quad(a, upperLeft, upperRight, b, C.glass, true);
      pin('door', x - 0.607, -0.063, z, 'roof', { ratio: -1 });
      glass(
        [x - 0.607, -0.063, z], [x + 0.607, -0.063, z], [x + 0.607, top - 0.083, z], [x - 0.607, top - 0.083, z], 0.031,
        navy,
      );
      block(0.074, 0.589, 0.124, x + 0.437, 0.971, z, orange);
    }
  }
  return done();
}

export default createAsset;
