// Mobility terminal: a runway, a helipad and a railway.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, poser, showNight, PI, sin, cos } from './kit.mjs';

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
  markings: {
    type: 'toggle', label: 'Runway markings', default: true, affects: 'geometry',
    describe: 'Painted landing guides, lane stripes and stand numbers.',
  },
  apron: {
    type: 'range', label: 'Apron width', default: 48, min: 46, max: 52, step: 1, unit: 'm', affects: 'geometry',
    describe: 'Width across the terminal and platform.',
  },
});
export const rig = {};
export const detach = ['rail', 'helipad', 'runway'];
export { showNight as night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, pin, block, cyl, ring, loft, done } = bench(
    { id: 'expo-terminal', COLORWAYS, params, rig, signs: true }, user,
  );
  p.meshQuality;
  // Rounded satellite apron and the passenger crossing into the main hall.
  const w = 0.5 * p.apron, ink = C.trim, white = C.paint, accent = C.accent;
  const outline = (r, y) => {
    const path = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j <= 12; j++) {
        const q = (i * PI) / 2 + (j * PI) / 24;
        path.push([(0 === i || 3 === i ? w - 6 : 6 - w) + r * cos(q), y, (i < 2 ? 8.46 : -8.46) + r * sin(q)]);
      }
    }
    return path;
  };
  loft([outline(5.34, -1.506), outline(5.88, -1.141), outline(5.88, -0.937)], ink);
  loft([outline(5.89, -0.934), outline(5.92, -0.857)], accent);
  loft([outline(5.94, -0.855), outline(6, -0.73), outline(6, -0.195), outline(5.838, -0.103)], white);
  loft([outline(5.66, -0.111), outline(5.66, -0.019)], 6583174);
  block(2 * w - 6.4, 0.083, 7.79, 0, 0.01, 8.886, 13424091);
  for (let i = -2; i <= 2; i++) { block(2 * w - 6.5, 0.087, 0.035, 0, 0.013, 8.886 + 1.576 * i, 10267320); }
  for (let x = 0; x < 19; x++) { block(0.034, 0.021, 7.697, 2.211 * x - 19.899, 0.054, 8.881, 10267320); }
  pin('rail'); block(23.989, 0.183, 3.206, -9.449, 0.062, -10.898, 7304571);
  for (let i = 0; i < 37; i++) { block(0.211, 0.1, 2.743, 0.643 * i - 21.051, 0.172, -10.898, 5852741); }
  for (const s of [-1, 1]) { block(23.57, 0.145, 0.094, -9.449, 0.27, 0.736 * s - 10.898, C.metal); }
  block(22.156, 0.508, 1.452, -9.387, 0.216, -8.395, C.metal);
  block(22.163, 0.036, 0.094, -9.387, 0.477, -8.971, 16764216); pin('helipad');
  cyl(6.096, 0.09, 10.852, 0.026, -1.435, 4805732, 'y', 56);
  if (p.markings) {
    ring(5.762, 0.089, 10.852, 0.049, -1.435, white, 'y', 56, 5);
    ring(5.336, 0.043, 10.852, 0.067, -1.435, 16763174, 'y', 56, 5);
    for (const s of [-1, 1]) { block(0.691, 0.047, 5.425, 10.852 + 1.41 * s, 0.061, -1.435, white); }
    block(2.971, 0.046, 0.691, 10.852, 0.062, -1.435, white);
    for (let j = 0; j < 12; j++) {
      cyl(0.122, 0.079, 10.852 + 6.084 * cos((j * PI) / 6), 0.095, 6.084 * sin((j * PI) / 6) - 1.435, C.lamp);
    }
  }
  pin('runway');
  if (p.markings) {
    for (const s of [-1, 1]) {
      block(17.863, 0.047, 0.115, -10.433, 0, 5.689 * s - 1.34, white);
      block(0.137, 0.043, 10.751, 8.83 * s - 10.433, 0, -1.34, white);
      block(16.841, 0.048, 0.099, 11.099, 0, 2.21 * s - 10.202, white);
      for (let j = 0; j < 5; j++) { block(0.998, 0.053, 0.155, s * (5.348 + 0.681 * j) - 10.433, 0.006, -1.34, white); }
    }
    for (let j = 0; j < 12; j++) { block(0.48, 0.049, 0.666, 3.949 + 1.277 * j, 0, -7.17, white); }
    block(16.474, 0.053, 0.077, -10.433, 0.008, -1.34, 16758285);
  }
  for (let i = 0; i < 6; i++) {
    const x = 6.591 * (i - 2.5), z = 0.958 - 0.297 * Math.abs(i - 2.5) + 8.304;
    cyl(3.131, 0.183, x, 0.146, z, ink, 'y', 56); cyl(3.089, 0.047, x, 0.259, z, accent, 'y', 56);
    cyl(3.057, 0.119, x, 0.328, z, white, 'y', 56); ring(2.911, 0.021, x, 0.389, z, C.metal, 'y', 56, 4);
    ring(2.693, 0.011, x, 0.389, z, accent, 'y', 56, 4);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = (w - 0.572) * s, z = 2.078 * i - 7.216;
      cyl(0.093, 0.42, x, 0.205, z, ink, 'y', 8); cyl(0.098, 0.151, x, 0.427, z, accent, 'y', 8);
    }
  }
  return done();
}

export default createAsset;
