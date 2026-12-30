// Harbor tug.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, poser, night, PI, sin, cos, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#f6f4e6', accent: '#ef491f', trim: '#12364c', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#9a6646', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  weathering: {
    type: 'choice', label: 'Weathering', default: 'Fresh paint', options: ['Fresh paint', 'Rust & algae'],
    affects: 'geometry', describe: 'Waterline staining and edge wear.',
  },
  mast: {
    type: 'choice', label: 'Radar mast', default: 'Standing', options: ['Standing', 'Folded'], affects: 'geometry',
    describe: 'Standing antenna tower or low bridge clearance.',
  },
  beam: {
    type: 'range', label: 'Beam', default: 3.8, min: 3.35, max: 4.7, step: 0.05, unit: 'm', affects: 'geometry',
    describe: 'Hull width, bollards and push-knee position.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  radar: { axis: 'y', range: [0, 360], describe: 'Rotate radar', motion: 'rotate', driver: 'spin' },
  winch: { axis: 'z', range: [0, 360], describe: 'Wind towing drum', motion: 'rotate' },
  smoke: { axis: 'y', range: [0, 2], describe: 'Diesel plume', motion: 'slide', driver: 'trail' },
  door: { axis: 'y', range: [0, -85], describe: 'Open wheelhouse', motion: 'rotate' },
};
export const detach = ['radar', 'winch', 'smoke', 'door', 'mast', 'mooring'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, block, cyl, rod, tube, profile, ring, oval, loft, glass, mark, done } = bench(
    { id: 'watercraft-tugboat', COLORWAYS, params, rig }, user,
  );
  const L = 7.82, a = L / 2, b = p.beam / 2;
  const c = C.paint, ink = C.trim, stripe = C.accent, metal = C.metal, rubber = C.rubber;
  {
    // Develop the keel, chine, rub rail and gunwale from the same measured stations.
    const sections = [
      [0, 0.678, 0.388], [0.1, 0.849, 0.281], [0.246, 0.967, 0.125], [0.391, 1, 0], [0.861, 1, 0], [1, 0.831, 0.037],
    ];
    const hull = (stations, color) => {
      loft(
        sections.map(([t, w, y]) => {
          const line = (s) => stations.map(([k, h]) => [t * L - a, 0.991 * h + y, s * k * w * b]);
          return [...line(1), ...line(-1).reverse()];
        }),
        color,
      );
    };
    hull([[0.844, -0.821], [0.893, -0.274], [0.948, 0.161]], stripe);
    hull([[0.948, 0.161], [0.989, 0.599], [1, 0.862]], ink); hull([[1, 0.666], [1.011, 0.822]], rubber);
    hull([[1, 0.862], [0.968, 1]], rubber);
  }
  {
    for (const s of [-1, 1]) {
      const z = s * b;
      // Deep steel knees and replaceable rubber strips on the pushing face.
      block(0.371, 2.039, 0.689, -4.016, 1.063, 0.953 * s, ink);
      for (let j = 0; j < 8; j++) { block(0.292, 0.223, 0.542, -a - 0.262, 0.217 + 0.237 * j, 0.953 * s, rubber); }
      block(0.087, 0.137, 0.568, -4.323, 1.9, 0.953 * s, stripe);
      for (let j = 0; j < 9; j++) {
        const x = 0.579 * j - 2.009;
        rod([x, 0.991, 0.911 * z], [x, 1.569, 0.917 * z], 0.032, metal);
        if ('Rust & algae' === p.weathering) {
          block(0.294, 0.023, 0.052, x, 0.155, 0.96 * z, 6123845);
          profile([[x, 0.793], [x + 0.28, 0.637], [x + 0.141, 0.179]], 0.041, z, 9126185);
        }
      }
      for (const y of [1.353, 1.563]) { rod([-2.037, y, 0.916 * z], [2.677, y, 0.916 * z], 0.023, metal); }
    }
    const low = 1.115, upper = low + 2.761, sill = low + 1.611;
    block(3.699, 0.171, 1.518 * b, -0.497, low, 0, c); block(3.442, 0.113, 1.609 * b, -0.489, upper, 0, c);
    for (const s of [-1, 1]) {
      const z = 0.573 * b * s;
      block(1.776, 1.568, 0.097, -1.285, low + 0.819, z, c); block(0.443, 1.572, 0.097, 0.782, low + 0.819, z, c);
      block(3.16, 0.208, 0.11, -0.573, low + 0.233, z, stripe);
      for (let j = 0; j < 2; j++) {
        const a = 0.826 * j - 2.141;
        glass([a, sill, z], [a + 0.829, sill, z], [a + 0.829, upper, z], [a, upper, z], 0.072, c);
      }
      for (const x of [-1.077, -0.302, 0.559]) { rod([x, sill, z], [x, upper, z], 0.067, c); }
      if (1 === s) { pin('door', 0.504, low, z); }
      block(0.899, 1.524, 0.104, 0.067, low + 0.817, z, c); block(0.909, 0.124, 0.096, 0.069, sill, z, c);
      glass([-0.379, sill, z], [0.502, sill, z], [0.502, upper, z], [-0.379, upper, z], 0.081, c);
      block(0.17, 0.041, 0.141, -0.246, low + 1.014, z, ink); use();
      glass([0.506, sill, z], [1.032, sill, z], [1.032, upper, z], [0.506, upper, z], 0.074, c);
      const stack = 1.44;
      for (const [y, h, r, col] of [
        [2.021, 1.807, 0.316, stripe], [3.074, 0.326, 0.342, ink], [3.344, 0.261, 0.342, c], [3.678, 0.473, 0.351, ink],
      ]) { cyl(r, h, stack, y, 0.828 * s, col, 'y', 14); }
      ring(0.318, 0.044, stack, 3.915, 0.828 * s, metal, 'y', 12);
    }
    for (const [x, d] of [[-2.158, -0.232], [1.032, 0.134]]) {
      block(0.116, 1.615, 1.182 * b, x, low + 0.807, 0, c);
      for (let j = 0; j < 3; j++) {
        const z = 0.574 * b * ((2 * j) / 3 - 1), w = (1.148 * b) / 3;
        glass([x, sill, z], [x, sill, z + w], [x + d, upper, z + w], [x + d, upper, z], 0.068, c, x > 0);
      }
    }
    block(3.617, 0.139, 1.491 * b, -0.61, upper + 0.147, 0, stripe);
    mark('OT', -2.232, low + 0.981, 0, 0.327, ink, -PI / 2); pin('mast', -0.121, upper, 0);
    const mast = 'Standing' === p.mast, h = upper + (mast ? 1.874 : 0.637);
    for (const s of [-1, 1]) {
      rod([-0.141, upper + 0.208, 0.453 * s], [-0.141, h, 0], 0.038, metal);
      cyl(0.077, 0.102, -0.433, upper + 0.269, 0.999 * s, C.lamp);
      if (mast) { rod([-0.141, h, 0], [0.743, upper + 0.212, 0.729 * s], 0.013, rubber, 4); }
    }
    cyl(0.059, h - upper, -0.141, (h + upper) / 2, 0, stripe); block(0.094, 0.096, 1.883, -0.141, h - 0.284, 0, c);
    pin('radar', -0.141, h, 0, 'mast'); block(0.196, 0.134, 1.325, -0.141, h, 0, metal);
    block(0.198, 0.072, 0.275, -0.141, h + 0.086, 0.5, stripe); pin('winch', 2.725, 1.452, 0);
    cyl(0.26, 1.102, 2.725, 1.458, 0, metal, 'z');
    for (let j = -7; j < 8; j++) { ring(0.277, 0.031, 2.725, 1.458, 0.064 * j, shade(rubber, 2.15), 'z', 12, 4); }
    for (const s of [-1, 1]) { cyl(0.394, 0.09, 2.725, 1.458, 0.563 * s, stripe, 'z'); }
    pin('smoke', 1.44, 3.937, 0);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        oval(
          0.326 + 0.072 * j, 0.357, 0.349, 1.43 + 0.187 * j, 3.979 + 0.272 * j, 0.828 * s,
          shade(rubber, 2.2 + 1.54 * j),
        );
      }
    }
    use();
  }
  pin('mooring', 0, 0.991, 0);
  for (const s of [-1, 1]) {
    const x = -1.65393, y = 1.1280000000000001, z = s * b * 0.871, k = 1;
    for (const v of [-1, 1]) { cyl(0.028 * k, 0.091 * k, x + 0.097 * k * v, y, z, metal); }
    rod([x - 0.188 * k, y + 0.047 * k, z], [x + 0.188 * k, y + 0.047 * k, z], 0.023 * k, metal);
    const rope = [
      [x - 0.147 * k, y + 0.062 * k, z], [x + 0.051 * k, y + 0.104 * k, z + 0.067 * s * k],
      [x + 0.146 * k, y + 0.073 * k, z], [x + 0.007 * k, y + 0.065 * k, s * (b + 0.091 * k)],
      [x + 0.042 * k, y - 0.189 * k, s * (b + 0.168 * k)],
    ];
    for (const t of [-1, 1]) {
      tube(
        rope.map(([u, v, w], i) => [u + 0.009 * k * t * cos(7 * i), v + 0.009 * k * t * sin(7 * i), w]), 0.014 * k,
        15259555, 5, 13,
      );
    }
    for (let i = 0; i < 3; i++) {
      const dx = 1.933 * i - 1.674;
      ring(0.231, 0.087, dx, 0.601, s * (b + 0.102), rubber, 'z', 16, 6);
      rod([dx, 1.049, b * s * 0.934], [dx, 0.871, (b + 0.183) * s], 0.022, 12759703);
    }
  }
  return done();
}

export default createAsset;
