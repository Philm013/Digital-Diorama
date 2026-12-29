// Offshore racer.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, poser, night, PI, TAU, sin, cos, surface } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#f7fbfd', accent: '#ee344c', trim: '#0a3356', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#283e4e', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  canopy: {
    type: 'choice', label: 'Cockpit', default: 'Enclosed', options: ['Enclosed', 'Open top'], affects: 'geometry',
    describe: 'Wrapped glass canopy or open deck.',
  },
  engineArray: {
    type: 'choice', label: 'Power', default: 'Twin outboards', options: ['Twin outboards', 'Quad outboards'],
    affects: 'geometry', describe: 'Transom spacing and engine count.',
  },
  length: {
    type: 'range', label: 'Hull length', default: 7.8, min: 6.5, max: 9.7, step: 0.1, unit: 'm', affects: 'geometry',
    describe: 'V-hull chines, glass and cockpit location.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  throttle: { axis: 'z', range: [0, 45], describe: 'Advance throttles', motion: 'rotate' },
  motors: { axis: 'z', range: [0, 64], describe: 'Trim engines', motion: 'rotate' },
  wake: { axis: 'x', range: [0, 2], describe: 'White-water wake', motion: 'slide', driver: 'trail' },
};
export const detach = ['throttle', 'motors', 'wake', 'cockpit'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, pin, add, block, cyl, rod, tube, profile, oval, quad, loft, shell, glass, done } = bench(
    { id: 'watercraft-racing-boat', COLORWAYS, params, rig }, user,
  );
  const L = p.length, a = L / 2, b = 1.113;
  const c = C.paint, ink = C.trim, stripe = C.accent, metal = C.metal, rubber = C.rubber, plank = C.interior;
  {
    // Develop the keel, chine, rub rail and gunwale from the same measured stations.
    const sections = [
      [0, 0.036, 0.306], [0.093, 0.446, 0.218], [0.237, 0.866, 0.09], [0.407, 0.994, 0.014], [0.618, 1, 0],
      [0.941, 0.881, 0], [1, 0.811, 0],
    ];
    const hull = (stations, color) => {
      loft(
        sections.map(([t, w, y]) => {
          const line = (s) => stations.map(([k, h]) => [t * L - a, 0.692 * h + y, s * k * w * b]);
          return [...line(1), ...line(-1).reverse()];
        }),
        color,
      );
    };
    loft(
      sections.map(([t, w, y]) => {
        const y0 = y + Math.max(0, 0.36 - t) * 1.49;
        return [
          [L * t - a, 0.111412 + y, w * b * 0.948], [L * t - a, -0.114 + y0, 0.749 * w * b],
          [L * t - a, -0.471944 + y0, 0.057 * w * b], [L * t - a, -0.471944 + y0, -0.057 * w * b],
          [L * t - a, -0.114 + y0, -0.749 * w * b], [L * t - a, 0.111412 + y, -w * b * 0.948],
        ];
      }),
      ink,
    );
    hull([[0.948, 0.161], [0.989, 0.599], [1, 0.862]], c); hull([[1, 0.666], [1.011, 0.822]], stripe);
    hull([[1, 0.862], [0.968, 1]], c);
    for (const s of [-1, 1]) {
      const side = sections.map(([t, w, y]) => [t * L - a, 0.62972 + y, s * w * b * 0.996]);
      tube(side, 0.031, rubber, 5, 17);
    }
  }
  function motor(x, z, w) {
    shell(
      [
        [x - 0.319, 0.692 - 0.152, 1.475 - 0.073, 0.774 * w], [x - 0.173, 0.692 - 0.143, 1.475, w],
        [x + 0.214, 0.692 - 0.143, 1.475 - 0.051, w], [x + 0.324, 0.601, 1.296, 0.819 * w],
      ],
      ink,
      z,
    );
    block(0.529, 0.093, 2 * w + 0.009, x, 0.692 + 0.301, z, stripe);
    profile(
      [[x - 0.209, 0.591], [x + 0.182, 0.692 - 0.151], [x + 0.189, -0.413], [x + 0.066, -0.616], [x - 0.043, -0.311]],
      1.336 * w, z, rubber,
    );
    cyl(0.099, 0.443, x + 0.063, -0.328, z, metal, 'x');
    for (let j = 0; j < 3; j++) {
      const a = (TAU * j) / 3;
      block(0.069, 0.222, 0.083, x + 0.314, 0.102 * cos(a) - 0.327, z + 0.102 * sin(a), metal, 0, 0.298, a);
    }
  }
  {
    shell(
      [
        [0.2 - a, 0.721, 1.044, 0.126], [0.357 * -a, 0.692, 1.089, 0.785 * b], [-0.142, 0.692, 1.005, 0.926 * b],
        [a, 0.692, 0.692 + 0.184, 0.796 * b],
      ],
      c,
    );
    for (const s of [-1, 1]) {
      quad(
        [0.279 - a, 0.692 + 0.354, 0.109 * s], [0.35 - a, 1.057, 0.052 * s], [0.371 * -a, 0.692 + 0.408, 0.388 * s],
        [0.384 * -a, 0.692 + 0.41, 0.662 * s], stripe,
      );
      for (let i = 0; i < 4; i++) {
        block(0.097, 0.034, 0.425, a - 0.606 - 0.158 * i, 0.692 + 0.204 + 0.007 * i, 0.523 * s, ink);
      }
      block(0.441, 0.392, 0.439, 0.558, 1.089, 0.436 * s, plank);
    }
    pin('cockpit', 0, 0.692, 0);
    const v = 'Enclosed' === p.canopy;
    const profile = [[-1.284, 0.411, 0.661], [-0.179, 0.888, 0.758], [0.831, 0.93, 0.762], [1.728, 0.347, 0.792]];
    for (let j = 0; j < (v ? 3 : 1); j++) {
      const [x, y, w] = profile[j], [u, h, z] = profile[j + 1];
      const p0 = [x, y + 0.692, 0.75 * -w],
        p1 = [x, y + 0.692, 0.75 * w],
        p2 = [u, h + 0.692, 0.75 * z],
        p3 = [u, h + 0.692, 0.75 * -z];
      glass(p0, p1, p2, p3, 0.046, ink, 2 === j);
      for (const s of [-1, 1]) {
        glass(
          [x, 1.001, s * w], [u, 1.015, s * z], [u, h + 0.692, s * z * 0.75], [x, y + 0.692, s * w * 0.75], 0.032, ink,
        );
      }
    }
    pin('throttle', -0.21, 1.109, 0, 'cockpit');
    for (const s of [-1, 1]) { rod([-0.21, 1.109, 0.053 * s], [-0.281, 1.379, 0.053 * s], 0.035, rubber); }
    pin('motors', a + 0.065, 0.692, 0);
    const engines = 'Twin outboards' === p.engineArray ? 2 : 4;
    for (let i = 0; i < engines; i++) {
      motor(a + 0.335, (i - (engines - 1) / 2) * (2 === engines ? 0.764 : 0.479), 2 === engines ? 0.309 : 0.225);
    }
  }
  pin('wake', a, 0, 0, '');
  for (let i = 0; i < 64; i++) {
    const t = i / 64, u = 1;
    oval(
      u * (0.369 + 0.393 * t), u * (0.116 + 0.291 * t), 0.286 * u, a + u * (0.213 + 1.612 * t),
      u * (0.119 + 0.172 * sin(t * PI)), (i % 2 ? 1 : -1) * u * (0.296 + 0.772 * t) * sin(17 * i),
      i % 3 ? 14940927 : 9626606,
    );
  }
  for (const s of [-1, 1]) {
    const k = 1;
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
  pin('mooring', 0, 0.692, 0);
  for (const s of [-1, 1]) {
    const x = 1.348, y = 0.9809999999999999, z = s * b * 0.871, k = 1;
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
    const size = 0.082;
    cyl(size, 2.929 * size, x + 0.053 * k, y - 0.346 * k, s * (b + 0.076 * k), rubber);
    cyl(1.033 * size, 0.518 * size, x + 0.053 * k, y - 0.301 * k, s * (b + 0.076 * k), metal);
  }
  return done();
}

export default createAsset;
