// Container barge.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, poser, night, PI, sin, cos, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#24495a', accent: '#c14927', trim: '#25313a', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#b36c36', lamp: '#e7faff', tail: '#fa3226', container: '#e45327',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  cargoLoad: {
    type: 'choice', label: 'Load', default: 'Containers', options: ['Containers', 'Empty', 'Gravel'],
    affects: 'geometry', describe: 'Container stacks, loose aggregate or an open work deck.',
  },
  length: {
    type: 'range', label: 'Hull length', default: 13.6, min: 12.8, max: 26, step: 0.4, unit: 'm', affects: 'geometry',
    describe: 'Rebuilds hull, hold spacing, rub rails and cargo count.',
  },
  smoothShading: smooth(false),
});
export const rig = { cargo: { axis: 'x', range: [0, 0.25], describe: 'Shift load', motion: 'slide' } };
export const detach = ['cargo', 'mooring'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, block, cyl, rod, tube, ring, oval, loft, mark, done } = bench(
    { id: 'watercraft-barge', COLORWAYS, params, rig }, user,
  );
  const L = p.length, a = L / 2, b = 2.735;
  const c = C.paint, ink = C.trim, stripe = C.accent, metal = C.metal, rubber = C.rubber;
  {
    // Develop the keel, chine, rub rail and gunwale from the same measured stations.
    const sections = [[0, 0.909, 0.113], [0.028, 1, 0], [0.956, 1, 0], [1, 0.907, 0.037]];
    const hull = (stations, color) => {
      loft(
        sections.map(([t, w, y]) => {
          const line = (s) => stations.map(([k, h]) => [t * L - a, 0.923 * h + y, s * k * w * b]);
          return [...line(1), ...line(-1).reverse()];
        }),
        color,
      );
    };
    hull([[0.844, -0.821], [0.893, -0.274], [0.948, 0.161]], stripe);
    hull([[0.948, 0.161], [0.989, 0.599], [1, 0.862]], c); hull([[1, 0.666], [1.011, 0.822]], stripe);
    hull([[1, 0.862], [0.968, 1]], shade(c, 1.153));
  }
  block(L - 0.431, 0.082, 2 * b - 0.256, 0, 0.909, 0, shade(c, 1.55));
  for (const s of [-1, 1]) {
    const z = 2.694 * s;
    block(L - 0.273, 0.167, 0.126, 0, 0.923 + 0.041, z, ink);
    for (let k = 0; k < Math.floor(L); k++) {
      block(0.083, 0.607, 0.123, 0.613 - a + k, 0.473, z, ink);
      const v = 0.26 + 0.216 * (1 + cos(13 * k));
      block(0.463, 0.035, 0.043, 0.893 - a + k, v, z + 0.046 * s, 9524805, 0.064 * sin(k));
    }
  }
  pin('cargo', 0, 0.923, 0);
  if ('Containers' === p.cargoLoad) {
    const n = Math.floor((L - 0.363) / 6.117), w = 2.436, len = 6.058;
    for (let i = 0; i < n; i++) {
      for (const s of [-1, 1]) {
        const x = 6.119 * (i - (n - 1) / 2), z = 1.237 * s, y = 2.253;
        const col = [C.container, 3770294, 15053908, 2525060, 12995125, 15330537][(2 * i + (1 === s ? 0 : 1)) % 6];
        block(len - 0.04, 2.548, w - 0.048, x, y, z, col);
        for (let j = 0; j < 21; j++) {
          const v = x - len / 2 + 0.16 + 0.283 * j;
          for (const u of [-1, 1]) { block(0.112, 2.459, 0.057, v, y, z + u * (w / 2 - 0.024), shade(col, 1.075)); }
          block(0.109, 0.043, w - 0.118, v, y + 1.272, z, col);
        }
        for (const k of [-1, 1]) {
          for (const u of [-1, 1]) {
            block(0.092, 2.591, 0.09, x + k * (len / 2 - 0.041), y, z + u * (w / 2 - 0.041), col);
            block(len, 0.081, 0.101, x, y + 1.249 * k, z + u * (w / 2 - 0.044), shade(col, 0.85));
            for (const t of [0.198, 0.857]) { block(0.051, 2.275, 0.034, x + (k * len) / 2, y, z + u * t, metal); }
          }
          block(0.06, 0.07, w, x + (k * len) / 2, y - 1.151, z, shade(col, 0.629));
        }
        block(0.514, 0.276, 0.037, x + 2.231, y + 0.956, z + s * (w / 2 + 0.006), 15592163);
        mark('OT', x + 2.231, y + 0.957, z + s * (w / 2 + 0.038), 0.149, ink, s > 0 ? 0 : PI);
      }
    }
  } else if ('Gravel' === p.cargoLoad) {
    for (let j = 0; j < 3 * L; j++) {
      oval(
        2 + 0.493 * sin(j), 2.417 + sin(0.75 * j), 2.812, 1.415 - a + (j * (L - 2.831)) / (3 * L), 1.532,
        1.094 * sin(2.313 * j), shade(metal, 0.231 + 0.178 * cos(7 * j)), 1,
      );
    }
  }
  use();
  pin('mooring', 0, 0.923, 0);
  for (const s of [-1, 1]) {
    const x = 0.146 - a, y = 1.077, z = s * b * 0.943, k = 1;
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
    for (let i = 0; i < 5; i++) {
      const dx = x + 0.891 + (i * (L - 2.067)) / 4;
      ring(0.231, 0.087, dx, 0.601, s * (b + 0.102), rubber, 'z', 16, 6);
      rod([dx, 0.923 + 0.058, b * s * 0.934], [dx, 0.871, (b + 0.183) * s], 0.022, 12759703);
    }
  }
  return done();
}

export default createAsset;
