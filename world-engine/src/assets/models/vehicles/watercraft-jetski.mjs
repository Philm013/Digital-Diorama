// Jet ski.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, poser, night, PI, sin, cos, surface } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#06d9d2', accent: '#f93864', trim: '#132238', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#594e47', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  riderCapacity: {
    type: 'choice', label: 'Riders', default: 'Three-seat', options: ['Three-seat', 'One stand-up'],
    affects: 'geometry', describe: 'Hull beam and seat deck.',
  },
  length: {
    type: 'range', label: 'Hull length', default: 3.02, min: 2.4, max: 3.4, step: 0.02, unit: 'm', affects: 'geometry',
    describe: 'Bow rise, handlebar and jet placement.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  handlebars: { axis: 'y', range: [-36, 36], describe: 'Steer bars and jet', motion: 'rotate', driver: 'steer' },
  spray: { axis: 'x', range: [0, 1.4], describe: 'Jet spray', motion: 'slide', driver: 'trail' },
};
export const detach = ['handlebars', 'spray', 'saddle'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, pin, add, block, cyl, rod, tube, oval, loft, shell, done } = bench(
    { id: 'watercraft-jetski', COLORWAYS, params, rig }, user,
  );
  const solo = 'One stand-up' === p.riderCapacity;
  const L = p.length, a = L / 2, b = solo ? 0.467 : 0.602;
  const c = C.paint, ink = C.trim, stripe = C.accent, metal = C.metal, rubber = C.rubber;
  {
    // Develop the keel, chine, rub rail and gunwale from the same measured stations.
    const sections = [
      [0, 0.036, 0.173], [0.093, 0.446, 0.218], [0.237, 0.866, 0.09], [0.407, 0.994, 0.014], [0.618, 1, 0],
      [0.941, 0.881, 0], [1, 0.811, 0],
    ];
    const hull = (stations, color) => {
      loft(
        sections.map(([t, w, y]) => {
          const line = (s) => stations.map(([k, h]) => [t * L - a, 0.359 * h + y, s * k * w * b]);
          return [...line(1), ...line(-1).reverse()];
        }),
        color,
      );
    };
    loft(
      sections.map(([t, w, y]) => {
        const y0 = y + Math.max(0, 0.36 - t) * 0.81;
        return [
          [L * t - a, 0.161 * 0.359 + y, w * b * 0.948], [L * t - a, -0.114 + y0, 0.749 * w * b],
          [L * t - a, -0.244838 + y0, 0.057 * w * b], [L * t - a, -0.244838 + y0, -0.057 * w * b],
          [L * t - a, -0.114 + y0, -0.749 * w * b], [L * t - a, 0.161 * 0.359 + y, -w * b * 0.948],
        ];
      }),
      ink,
    );
    hull([[0.948, 0.161], [0.989, 0.599], [1, 0.862]], c); hull([[1, 0.666], [1.011, 0.822]], stripe);
    hull([[1, 0.862], [0.968, 1]], c);
    for (const s of [-1, 1]) {
      const side = sections.map(([t, w, y]) => [t * L - a, 0.32669 + y, s * w * b * 0.996]);
      tube(side, 0.024, rubber, 5, 17);
    }
  }
  shell(
    [
      [0.081 - a, 0.444, 0.622, 0.131], [0.569 * -a, 0.359 + 0.045, 0.946, 0.725 * b],
      [0.212 * -a, 0.359, 0.789, 0.711 * b], [0.047, 0.359, 0.534, 0.351 * b],
    ],
    c,
  );
  shell(
    [
      [0.713 * -a, 0.573, 0.762, 0.427 * b], [0.484 * -a, 0.564, 0.996, 0.561 * b],
      [0.31 * -a, 0.689, 0.941, 0.427 * b],
    ],
    ink,
  );
  pin('saddle', 0, 0.694, 0);
  if (!solo) {
    shell(
      [
        [-0.241, 0.359, 0.733, 0.21], [0.377, 0.359, 0.756, 0.294], [a - 0.437, 0.359, 0.787, 0.269],
        [a - 0.119, 0.359, 0.617, 0.216],
      ],
      stripe,
    );
    shell(
      [
        [-0.236, 0.708, 0.893, 0.14], [0.28, 0.697, 0.824, 0.228], [a - 0.431, 0.693, 0.923, 0.223],
        [a - 0.112, 0.536, 0.722, 0.211],
      ],
      rubber,
    );
    for (const s of [-1, 1]) {
      rod([a - 0.312, 0.738, 0.193 * s], [a - 0.133, 0.568, 0.219 * s], 0.029, metal);
      for (let i = 0; i < 9; i++) { block(0.068, 0.028, 0.129, 0.063 + 0.107 * i, 0.371, 0.385 * s, rubber); }
    }
  }
  pin('handlebars', -0.457, 0.991, 0); rod([-0.558, 0.754, 0], [-0.36, 1.047, 0], 0.061, ink);
  for (const s of [-1, 1]) {
    rod([-0.36, 1.047, 0], [-0.285, 1.113, 0.364 * s], 0.027, ink);
    block(0.091, 0.065, 0.126, -0.293, 1.109, 0.311 * s, stripe);
  }
  pin('nozzle', a, 0.056, 0, '', { drive: 'handlebars', ratio: -1 });
  cyl(0.111, 0.285, a + 0.085, 0.059, 0, rubber, 'x');
  pin('spray', a, 0, 0, 'nozzle');
  for (let i = 0; i < 26; i++) {
    const t = i / 26, u = 0.5;
    oval(
      u * (0.369 + 0.393 * t), u * (0.116 + 0.291 * t), 0.286 * u, a + u * (0.213 + 1.612 * t),
      u * (0.119 + 0.172 * sin(t * PI)), (i % 2 ? 1 : -1) * u * (0.296 + 0.772 * t) * sin(17 * i),
      i % 3 ? 14940927 : 9626606,
    );
  }
  for (const s of [-1, 1]) {
    const k = 0.563;
    for (let j = 0; j < 23; j++) {
      const t = j / 23;
      const x = a + (t - 0.38) * k * 4.662, z = s * (0.883 * b + t * t * k * 1.054);
      const h = 0.067 + 0.025 * sin(26 * j);
      add(
        surface([
          x - 0.447 * k, h, z, x + 0.278 * k, h + 0.058, z + t * s * 0.261 * k, x + 0.34 * k, h,
          k * s * 0.004 + z - 0.168 * s * k,
        ]),
        j % 3 ? 15858431 : 11922930,
      );
      oval(0.15 * k, 0.136 * k, 0.19 * k, x, h + 0.12 * k, z + 0.168 * s * k, 14808571);
    }
  }
  pin('mooring', 0, 0.359, 0);
  for (const s of [-1, 1]) {
    const x = 0.61, y = 0.44499999999999995, z = s * b * 0.781, k = 0.536;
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
    const size = 0.075;
    cyl(size, 2.929 * size, x + 0.053 * k, y - 0.346 * k, s * (b + 0.076 * k), rubber);
    cyl(1.033 * size, 0.518 * size, x + 0.053 * k, y - 0.301 * k, s * (b + 0.076 * k), metal);
  }
  return done();
}

export default createAsset;
