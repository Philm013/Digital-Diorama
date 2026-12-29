// Leisure pontoon.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, poser, night, TAU, sin, cos } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#f8f8f0', accent: '#1f86b1', trim: '#113a54', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#c58f5a', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  canopyState: {
    type: 'choice', label: 'Bimini', default: 'Deployed', options: ['Deployed', 'Folded'], affects: 'geometry',
    describe: 'Folding shade frame.',
  },
  seating: {
    type: 'choice', label: 'Seating', default: 'Lounge', options: ['Lounge', 'Benches'], affects: 'geometry',
    describe: 'L-shaped aft seating or straight benches.',
  },
  length: {
    type: 'range', label: 'Deck length', default: 6.1, min: 5.3, max: 8.3, step: 0.1, unit: 'm', affects: 'geometry',
    describe: 'Tube length, rail sections and decking.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  gate: { axis: 'y', range: [0, 88], describe: 'Open entry gates', motion: 'rotate' },
  outboard: { axis: 'y', range: [-40, 40], describe: 'Steer motor', motion: 'rotate' },
};
export const detach = ['gate', 'outboard', 'canopy'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, block, cyl, rod, tube, profile, ring, loft, shell, done } = bench(
    { id: 'watercraft-pontoon', COLORWAYS, params, rig }, user,
  );
  const L = p.length, a = L / 2, b = 1.214;
  const c = C.paint, ink = C.trim, stripe = C.accent, metal = C.metal, rubber = C.rubber, plank = C.interior;
  function motor(x, z, w) {
    shell(
      [
        [x - 0.319, 0.494 - 0.152, 1.048, 0.774 * w], [x - 0.173, 0.351, 1.121, w], [x + 0.214, 0.351, 1.07, w],
        [x + 0.324, 0.403, 0.942, 0.819 * w],
      ],
      ink,
      z,
    );
    block(0.529, 0.093, 2 * w + 0.009, x, 0.494 + 0.301, z, stripe);
    profile(
      [[x - 0.209, 0.393], [x + 0.182, 0.494 - 0.151], [x + 0.189, -0.413], [x + 0.066, -0.616], [x - 0.043, -0.311]],
      1.336 * w, z, rubber,
    );
    cyl(0.099, 0.443, x + 0.063, -0.328, z, metal, 'x');
    for (let j = 0; j < 3; j++) {
      const a = (TAU * j) / 3;
      block(0.069, 0.222, 0.083, x + 0.314, 0.102 * cos(a) - 0.327, z + 0.102 * sin(a), metal, 0, 0.298, a);
    }
  }
  {
    for (const s of [-1, 1]) {
      const z = s * (b - 0.33);
      const sections = [[0, 0.163], [0.239, 0.309], [0.419, 0.359], [L - 0.865, 0.359], [L - 0.113, 0.371], [L, 0.162]];
      loft(
        sections.map(([k, r]) =>
          Array.from({ length: 14 }, (_, j) => [
            -a + k, 0.04 + 0.293 * Math.max(0, 0.681 - k) + r * sin((TAU * j) / 14), z + r * cos((TAU * j) / 14),
          ]),
        ),
        metal,
      );
      for (let i = 1; i < L; i += 1.104) { ring(0.366, 0.019, -a + i, 0.042, z, ink, 'x', 14, 4); }
    }
    block(L, 0.171, 2 * b, 0, 0.418, 0, metal);
    for (let j = -9; j <= 9; j++) { block(L - 0.091, 0.054, 0.118, 0, 0.517, 0.124 * j, plank); }
    for (const s of [-1, 1]) {
      const z = 1.148 * s;
      const section = (x, y) => {
        block(y - x, 0.544, 0.032, (x + y) / 2, 0.855, z, ink);
        block(y - x, 0.093, 0.039, (x + y) / 2, 0.494 + 0.32, z, stripe);
        for (const h of [0.583, 1.093, 1.331]) { rod([x, h, z], [y, h, z], 0.028, metal); }
        const n = Math.ceil((y - x) / 0.842);
        for (let i = 0; i <= n; i++) {
          rod([x + ((y - x) * i) / n, 0.494, z], [x + ((y - x) * i) / n, 0.494 + 0.838, z], 0.026, metal);
        }
      };
      section(0.131 - a, -0.73); section(0.165, a - 0.052);
      pin(1 === s ? 'gate' : 'otherGate', -0.691, 0.494, z, '', { drive: 'gate', ratio: -s }); section(-0.691, 0.112);
      use();
      for (const x of [0.633 * -a, 0.536 * a]) {
        block(0.272 * L, 0.415, 0.503, x, 0.749, 0.843 * s, c); block(0.275 * L, 0.463, 0.105, x, 1.018, 1.043 * s, c);
        block(0.272 * L, 0.039, 0.511, x, 0.773, 0.842 * s, stripe);
      }
    }
    if ('Lounge' === p.seating) {
      block(0.513, 0.483, 2.01, a - 0.438, 0.494 + 0.299, 0, c); block(0.127, 0.667, 1.998, a - 0.251, 0.865, 0, c);
    }
    for (const x of [0.139 - a, a - 0.056]) {
      for (const h of [0.721, 0.494 + 0.838]) { rod([x, h, 1.15], [x, h, -1.15], 0.032, metal); }
    }
    block(0.443, 0.854, 0.596, -0.879, 0.494 + 0.418, -0.333, c);
    ring(0.168, 0.019, -0.628, 0.494 + 0.783, -0.34, ink, 'x', 18); pin('canopy', 0.199, 0.494, 0);
    const high = 'Deployed' === p.canopyState, h = 0.494 + (high ? 2.241 : 0.987), u = high ? 1.103 : 0.212;
    for (const s of [-1, 1]) {
      for (const x of [0.712 - u, 0.712, 0.712 + u]) {
        rod([0.853, 0.733, 1.139 * s], [x, h - 0.145, 1.142 * s], 0.027, metal);
      }
    }
    loft(
      [0.712 - u, 0.712, 0.712 + u].map((x) => [
        [x, h - 0.219, -b], [x, h - 0.06, 0], [x, h - 0.219, b], [x, h - 0.109, b], [x, h + 0.047, 0],
        [x, h - 0.109, -b],
      ]),
      stripe,
    );
    pin('outboard', a + 0.322, 0.494, 0); motor(a + 0.331, 0, 0.339); use();
  }
  pin('mooring', 0, 0.494, 0);
  for (const s of [-1, 1]) {
    const x = 0.423 * -a, y = 0.58, z = s * b * 0.871, k = 1;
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
    const size = 0.145;
    cyl(size, 2.929 * size, x + 0.053 * k, y - 0.346 * k, s * (b + 0.076 * k), rubber);
    cyl(1.033 * size, 0.518 * size, x + 0.053 * k, y - 0.301 * k, s * (b + 0.076 * k), metal);
  }
  return done();
}

export default createAsset;
