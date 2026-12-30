// Utility helicopter.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, poser, night, PI, TAU, sin, cos, between, ease, line, dome,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#ed3b23', accent: '#f8f5e5', trim: '#111e2a', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#47535a', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  rotorSpan: {
    type: 'range', label: 'Rotor diameter', default: 10.4, min: 9.3, max: 11.5, step: 0.1, unit: 'm',
    affects: 'geometry', describe: 'Rebuild the swept main rotor blades.',
  },
  bladeCount: {
    type: 'choice', label: 'Blades', default: 'Four', options: ['Four', 'Three', 'Five'], affects: 'geometry',
    describe: 'Evenly spaced rotor and hub arms.',
  },
  skids: {
    type: 'toggle', label: 'Landing skids', default: true, affects: 'geometry',
    describe: 'Tubular landing gear and crossmembers.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  rotor: { axis: 'y', range: [0, 360], describe: 'Spin main rotor', motion: 'rotate', driver: 'rotor' },
  tailRotor: { axis: 'z', range: [0, 360], describe: 'Spin tail rotor', motion: 'rotate', driver: 'rotor' },
  door: { axis: 'x', range: [0, 1.08], describe: 'Slide cabin door', motion: 'slide' },
};
export const detach = ['rotor', 'tailRotor', 'door', 'tail', 'cockpit'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, block, cyl, rod, tube, profile, lens, patch, pod, rail, mark, done } = bench(
    { id: 'air-helicopter', COLORWAYS, params, rig }, user,
  );
  const paint = C.paint, dark = C.trim, marking = C.accent, metal = C.metal;
  const at = (x, t, d = 0) => {
    const [u, y, r, b] = ((x) => {
      const t = between(x, -3.52, -1.274), back = ease((x - 0.26) / 2.027), r = dome(1 - t);
      return [
        x, 1.681 - 0.194 * (1 - t) + 0.249 * back, 0.04 + 1.062 * r - 0.823 * back, 0.067 + 0.971 * r - 0.779 * back,
      ];
    })(x);
    return [u, y + (r + d) * cos(t), (b + d) * sin(t)];
  };
  pin('cockpit', -1.533, 1.41, 0);
  for (const s of [-1, 1]) {
    const surfaceAt = (lo, hi, u, v, c, glass = false) => patch(line(14, lo, hi), line(10, u * s, v * s), at, c, glass);
    surfaceAt(-3.52, -3.469, 0, PI, paint);
    for (const [x, y] of [[-3.469, -2.481], [-2.481, -1.61], [-1.61, -0.959], [-0.959, 0.148], [0.148, 0.827]]) {
      if (-0.959 === x && 1 === s) { pin('door', x, 1.502, 1.024 * s, 'cockpit', { direction: [1, 0.034, 0.145] }); }
      const front = x < -2;
      const start = front ? 0.12 : 0.652, end = front ? 2.271 : 1.769;
      surfaceAt(x, y, 0, start, paint); surfaceAt(x, y, start, end, C.glass, true); surfaceAt(x, y, end, PI, paint);
      for (const t of [start, end]) { rail((u) => at(u, t * s), x, y, 0.042, dark, 12); }
      for (const k of [x, y]) { rail((t) => at(k, s * t), start, end, 0.041, dark, 13); }
      if (!front) {
        block(0.147, 0.037, 0.052, x + 0.224, 1.298, 0.981 * s, dark);
        if (-0.959 === x) { rail((t) => at(x, t * s), 1.746, 2.74, 0.011, dark, 12); }
      }
      use('cockpit');
    }
    surfaceAt(0.827, 2.29, 0, PI, paint); rail((x) => at(x, 2.409 * s), -3.409, 2.29, 0.061, marking, 27);
    block(0.542, 0.163, 0.491, -1.859, 1.022, 0.311 * s, dark);
    block(0.156, 0.856, 0.522, -1.569, 1.416, 0.31 * s, C.interior, -0.18);
    rod([-2.211, 1.064, 0.349 * s], [-2.434, 1.641, 0.349 * s], 0.026, metal);
    lens(-3.22, 1.058, 0.254 * s, 0.143, 0.099, 0.123, C.lamp);
  }
  use(); lens(-0.165, 2.647, 0, 1.32, 0.507, 0.643, dark);
  for (const s of [-1, 1]) {
    cyl(0.268, 1.18, 0.329, 2.728, 0.375 * s, marking, 'x', 24);
    cyl(0.194, 1.218, 0.332, 2.728, 0.375 * s, dark, 'x', 20);
    cyl(0.226, 0.637, 1.02, 2.686, 0.333 * s, metal, 'x', 20, 0.159);
    cyl(0.182, 0.049, 1.322, 2.686, 0.333 * s, dark, 'x', 16);
    if (p.skids) {
      for (const x of [-1.734, 0.629]) { rod([x, 0.992, 0.582 * s], [x, 0.133, 1.117 * s], 0.069, dark, 8); }
      tube(
        [
          [-2.863, 0.393, 1.117 * s], [-2.436, 0.126, 1.117 * s], [-1.984, 0.093, 1.117 * s], [1.369, 0.093, 1.117 * s],
          [1.649, 0.176, 1.117 * s],
        ],
        0.086,
        dark,
        9,
        20,
      );
    }
  }
  pin('tail', 1.7, 1.897, 0);
  pod(
    [
      [1.259, 1.732, 0.469, 0.481], [2.178, 1.889, 0.324, 0.284], [5.124, 2.227, 0.177, 0.174],
      [6.392, 2.373, 0.153, 0.129],
    ],
    paint,
    18,
    1,
  );
  for (const s of [-1, 1]) {
    rod([1.693, 1.747, 0.351 * s], [6.253, 2.356, 0.132 * s], 0.032, marking);
    mark('EXPO', -0.147, 1.033, 0.852 * s, 0.179, marking, s < 0 ? PI : 0);
    patch(4, 5, (u, v) => [4.169 + 0.353 * u + 0.623 * v, 2.317 + 0.063 * u, 1.41 * s * u], marking);
  }
  profile([[5.487, 2.167], [6.062, 3.722], [6.511, 3.728], [6.296, 1.494], [6.051, 1.467]], 0.128, 0, paint, 0.047);
  cyl(0.049, 0.511, 6.113, 2.638, 0, dark, 'z'); pin('tailRotor', 6.113, 2.638, 0.272, 'tail');
  for (let j = 0; j < 5; j++) {
    const t = (j * TAU) / 5;
    block(0.802, 0.102, 0.039, 6.113 + 0.447 * cos(t), 2.638 + 0.447 * sin(t), 0.273, dark, t);
    block(0.135, 0.108, 0.042, 6.113 + 0.78 * cos(t), 2.638 + 0.78 * sin(t), 0.273, marking, t);
  }
  cyl(0.117, 0.123, 6.113, 2.638, 0.26, metal, 'z', 12); use(); cyl(0.107, 0.795, -0.539, 3.185, 0, metal);
  cyl(0.237, 0.164, -0.539, 3.407, 0, dark); pin('rotor', -0.539, 3.569, 0);
  const count = 'Three' === p.bladeCount ? 3 : 'Four' === p.bladeCount ? 4 : 5;
  for (let j = 0; j < count; j++) {
    const a = (TAU * j) / count;
    const blade = (t, v) => {
      const span = 0.5 * p.rotorSpan * t, sweep = -0.176 * t * t + 0.318 * v;
      return [
        span * cos(a) - 0.539 + sweep * sin(a), 3.541 + 0.096 * Math.sin(PI * t) + 0.061 * v,
        span * sin(a) - sweep * cos(a),
      ];
    };
    patch(line(11, 0.085, 0.946), 3, blade, dark); patch(line(2, 0.946, 1), 3, blade, marking);
    rod([-0.539, 3.571, 0], blade(0.157, 0.5), 0.076, metal, 9);
    rod([-0.539, 3.296, 0], blade(0.111, 0.25), 0.033, metal);
  }
  cyl(0.229, 0.134, -0.539, 3.652, 0, paint, 'y', 20);
  return done();
}

export default createAsset;
