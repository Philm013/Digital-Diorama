// Class A motorhome.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#faf8ea', accent: '#286069', trim: '#17232e', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#c69356', lamp: '#e7faff', tail: '#fa3226', mud: '#917453',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  slideOuts: {
    type: 'choice', label: 'Slide-outs', default: 'Extended', options: ['Extended', 'Retracted'], affects: 'geometry',
    describe: 'Width of the lounge module.',
  },
  roofUnits: {
    type: 'choice', label: 'Roof equipment', default: 'AC & satellite', options: ['AC & satellite', 'Twin AC', 'None'],
    affects: 'geometry', describe: 'Ducted coolers and receiver domes.',
  },
  awningOpen: {
    type: 'toggle', label: 'Patio awning', default: true, affects: 'geometry',
    describe: 'Unroll fabric and deploy support legs.',
  },
  length: {
    type: 'range', label: 'Coach length', default: 9.6, min: 8.5, max: 12.2, step: 0.1, unit: 'm', affects: 'geometry',
    describe: 'Recomputes chassis, storage bays, glazing, furniture and roof spacing.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  door: { axis: 'y', range: [0, 78], describe: 'Open entry door', motion: 'rotate' },
  slide: { axis: 'z', range: [0, 0.66], describe: 'Move lounge', motion: 'slide' },
  awning: { axis: 'z', range: [0, 1.75], describe: 'Move awning roller', motion: 'slide' }, ...rolling,
};
export const detach = ['door', 'slide', 'awning', 'roof', 'interior'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, use, pin, block, cyl, rod, tube, oval, shell, arch, glass, plate, splatter, seat, steer, chassis, done,
  } = bench({ id: 'rv-motorhome', COLORWAYS, params, rig }, user);
  const a = p.length / 2, b = 1.233, r = 0.466;
  const xFront = 1.696 - a, xRear = a - 2.354;
  const paint = C.paint, dark = C.trim, accent = C.accent, edge = shade(accent, 0.56), black = shade(dark, 0.44);
  const head = 2.934;
  const xDoor = 2.183 - a, end = xDoor + 0.849;
  chassis([xFront, xRear], b, r, 'truck', 0.02, true); block(2 * a - 0.453, 0.101, 1.656 * b, 0.043, 0.859, 0, dark);
  block(2 * a - 0.908, 0.069, 2 * b - 0.227, 0.101, 0.922, 0, C.interior);
  const wind = 0.067 - a, corner = 0.183 - a;
  shell(
    [
      [-a, r - 0.182, 1.324 - 0.063, b - 0.103], [0.167 - a, r - 0.24, 1.314, b - 0.025],
      [wind + 0.243, r - 0.231, 1.302, 1.189],
    ],
    paint,
  );
  for (const s of [-1, 1]) {
    arch(xFront, r, b * s, 0.501, 0.08, 0.128, dark); arch(xRear, r, b * s, 0.504, 0.08, 0.127, dark);
    block(2.044, 0.515, 0.113, 1.125 - a, 1.103, s * (b - 0.063), paint);
    const z = (b - 0.041) * s;
    glass([wind, 1.324, z], [xDoor - 0.068, 1.324, z], [xDoor - 0.068, head, z], [corner, head, z], 0.058, dark);
    rod([wind, 1.324, z], [corner, head, z], 0.058, paint);
    rod([corner, head, z], [xDoor - 0.06, head, z], 0.064, paint);
    rod([wind + 0.411, 1.324 + 0.066, z], [wind + 0.315, 1.686, z + 0.211 * s], 0.027, C.trim);
    block(0.131, 0.339, 0.219, wind + 0.317, 1.69, z + 0.216 * s, dark);
    block(0.033, 0.312, 0.182, wind + 0.39, 1.69, z + 0.216 * s, C.metal);
    block(0.113, 0.168, 0.481, 0.034 - a, 1.008, s * (b - 0.366), dark);
    block(0.122, 0.117, 0.408, 0.021 - a, 1.008, s * (b - 0.364), C.lamp);
    block(0.126, 0.064, 0.117, 0.014 - a, 1.324 - 0.341, 1.06 * s, 16752418);
    block(0.234, 0.163, 0.113, xDoor - 0.122, 1.324 - 0.142, 1.197 * s, accent);
    seat(wind + 0.992, 1.02, 0.504 * s, 0.574, C.interior);
  }
  block(0.451, 0.34, 1.693 * b, wind + 0.082, 1.131, 0, dark); steer(wind + 0.554, 1.324 - 0.029, 0.526);
  glass(
    [wind, 1.324, 0.055 - b], [wind, 1.324, b - 0.055], [corner, head, b - 0.055], [corner, head, 0.055 - b], 0.05,
    black,
  );
  rod([wind, 1.324, 0], [corner, head, 0], 0.033, dark);
  for (const s of [-1, 1]) {
    rod([wind - 0.014, 1.373, 0.126 * s], [wind + 0.023, 1.324 + 0.181, 1.038 * s], 0.015, dark);
  }
  block(0.08, 0.476, 0.993 * b, 0.003 - a, 0.867, 0, dark);
  for (let i = 0; i < 4; i++) { block(0.097, 0.026, 0.933 * b, -a - 0.019, 0.685 + 0.114 * i, 0, C.metal); }
  block(0.171, 0.197, 1.948 * b, 0.053 - a, 0.371, 0, dark); plate(-a - 0.075, 0.404, -1);
  const bodyPanel = (x0, x1, s, offset = 0, window = true) => {
    const z = s * (b - 0.049 + offset), len = x1 - x0, mid = (x1 + x0) / 2;
    block(len, 1.809 - 0.924, 0.088, mid, 1.3665, z, paint);
    if (window) {
      for (const xx of [x0 + 0.071, x1 - 0.071]) { block(0.142, head - 1.809, 0.089, xx, 2.3715, z, paint); }
      glass([x0 + 0.123, 1.809, z], [x1 - 0.116, 1.809, z], [x1 - 0.116, head, z], [x0 + 0.123, head, z], 0.061, dark);
      rod([mid, 1.809, z], [mid, head, z], 0.019, dark);
    } else { block(len, head - 1.809, 0.089, mid, 2.3715, z, paint); }
    block(len, 0.226, 0.101, mid, 1.809 - 0.187, z, accent); block(len, 0.043, 0.107, mid, 1.41, z, edge);
  };
  for (const s of [-1, 1]) {
    const z = (b - 0.049) * s;
    const N = Math.ceil((a - end) / 2.181), step = (a - end) / N;
    if (s < 0) { bodyPanel(xDoor, end, s); }
    const off = 'Extended' === p.slideOuts ? 0.647 : 0;
    for (let j = 0; j < N; j++) {
      const start = end + j * step;
      if (s < 0 && 0 === j) {
        pin('slide', start, 0.886, z, '', { ratio: off ? 1 : -1 });
        const depth = 0.733;
        for (const x of [start + 0.049, start + step - 0.049]) {
          block(0.091, 2.048, depth, x, (0.886 + head) / 2, z - off + depth / 2, paint);
        }
        for (const y of [0.886, head]) { block(step, 0.093, depth, start + step / 2, y, z - off + depth / 2, paint); }
        bodyPanel(start, start + step, s, off); use();
      } else { bodyPanel(start, start + step, s); }
    }
    const spans = [[xFront + 0.551, xRear - 0.585], [xRear + 0.593, a - 0.019]];
    for (const [u, v] of spans) {
      const n = Math.ceil((v - u) / 1.14), stride = (v - u) / n;
      for (let k = 0; k < n; k++) {
        const x = u + (k + 0.5) * stride;
        block(stride - 0.015, 0.631, 0.099, x, 0.632, z, paint); block(stride, 0.14, 0.116, x, 0.443, z, accent);
        block(0.159, 0.035, 0.125, x, 0.829, z, C.metal);
      }
      splatter(u, v, 0.367, z + 0.054 * s, 0.284);
    }
  }
  pin('door', xDoor, 0.886, b, '', { ratio: -1 });
  {
    block(end - xDoor - 0.015, 0.691, 0.104, (xDoor + end) / 2, 1.261, 1.193, paint);
    const w = end - xDoor;
    for (const x of [xDoor + 0.053, end - 0.053]) { block(0.086, 2.015, 0.108, x, 1.909, b - 0.039, dark); }
    glass(
      [xDoor + 0.088, 1.62, b], [end - 0.088, 1.62, b], [end - 0.088, 2.833, b], [xDoor + 0.088, 2.833, b], 0.044, dark,
    );
    block(w, 0.092, 0.111, xDoor + 0.5 * w, 2.879, 1.191, paint);
    block(0.09, 0.179, 0.11, end - 0.152, 1.458, b, C.metal);
  }
  use();
  for (let i = 1; i <= 4; i++) {
    block(end - xDoor, 0.15, 0.23, (end + xDoor) / 2, 0.195 * i, b + 0.13 * (4 - i), dark);
  }
  block(0.117, 1.809 - 0.886 + 0.441, 1.957 * b, a - 0.062, 1.1275, 0, paint);
  for (const s of [-1, 1]) {
    block(0.135, 1.809 - 0.614, 0.112, a - 0.053, 1.1604999999999999, 1.096 * s, C.tail);
    block(0.156, head - 1.809, 0.193, a - 0.084, 2.3715, 1.123 * s, paint);
    glass(
      [a - 0.065, 1.809, s * (b - 0.186)], [a - 0.065, 1.809, 0.025 * s], [a - 0.065, head, 0.025 * s],
      [a - 0.065, head, s * (b - 0.186)], 0.047, dark, true,
    );
  }
  block(0.137, 0.192, 1.965 * b, a - 0.032, 0.44, 0, dark); plate(a + 0.035, 0.44); pin('interior', 0, 0.886, 0);
  const counter = (end + a) / 2;
  block(a - end, 0.803, 0.674, counter, 1.346, 0.448 - b, C.interior);
  block(a - end, 0.067, 0.745, counter, 0.886 + 0.891, 0.442 - b, C.metal);
  cyl(0.205, 0.033, counter + 0.185, 1.829, 0.371 - b, dark);
  tube(
    [[counter - 0.412, 1.749, 0.264 - b], [counter - 0.412, 2.095, 0.264 - b], [counter - 0.239, 2.032, 0.264 - b]],
    0.018, C.metal,
  );
  for (const u of [-1, 0, 1]) {
    block(0.357, 0.667, 0.036, counter + 0.399 * u, 1.354, 0.803 - b, shade(C.interior, 0.74));
  }
  block(a - end - 0.139, 0.556, 0.667, counter, 1.262, b - 0.509, C.interior);
  block(a - end - 0.139, 0.166, 0.711, counter, 1.593, b - 0.509, paint); pin('roof', 0, 3.295, 0);
  shell(
    [
      [corner - 0.064, head - 0.021, 3.19, 1.147], [corner + 0.207, head - 0.014, 3.295, 1.225],
      [a - 0.147, head - 0.014, 3.295, 1.219], [a, head - 0.013, 3.213, 1.195],
    ],
    paint,
  );
  if ('None' !== p.roofUnits) {
    for (const x of [0.596 * -a, 0.359 * a]) {
      shell(
        [[x - 0.456, 3.295, 3.487, 0.363], [x - 0.326, 3.295, 3.586, 0.429], [x + 0.452, 3.295, 3.527, 0.427]], paint,
      );
      cyl(0.289, 0.032, x, 3.533, 0, dark, 'y', 16);
      for (let j = -3; j <= 3; j++) { block(0.618, 0.017, 0.019, x, 3.562, 0.065 * j, C.metal); }
    }
    if ('AC & satellite' === p.roofUnits) {
      cyl(0.295, 0.116, -0.714, 3.358, 0.533, C.metal); oval(0.556, 0.464, 0.554, -0.714, 3.411, 0.533, paint, 1);
    }
  }
  const L = 0.492 * p.length, X = 0.223, span = p.awningOpen ? 1.787 : 0.04;
  pin('awning', X, head, b, '', { ratio: 0 }); cyl(0.09, L + 0.193, X, head, 1.262, dark, 'x');
  for (let j = 0; j < 18; j++) {
    const t = (j + 0.5) / 18;
    pin('fabric' + j, X, head - 0.231 * t, b + span * t, 'awning', {
      drive: 'awning', motion: 'slide', direction: [0, -0.129, 1], ratio: t * (p.awningOpen ? -1 : 1),
    });
    block(L, 0.028, 0.112, X, head - 0.231 * t, b + span * t, accent, 0, 0, 0.13);
    for (let i = -4; i <= 4; i++) {
      block(0.123, 0.031, 0.114, X + (L * i) / 9, head - 0.231 * t, b + span * t, paint, 0, 0, 0.13);
    }
  }
  pin('roller', X, head - 0.231, b + span, 'awning', {
    drive: 'awning', motion: 'slide', direction: [0, -0.129, 1], ratio: p.awningOpen ? -1 : 1,
  });
  cyl(0.073, L + 0.189, X, head - 0.231, b + span, C.metal, 'x');
  for (const s of [-1, 1]) {
    const x = X + s * L * 0.491;
    pin('awningLeg' + s, x, head - 0.231, b + span, 'roller', {
      axis: 'z', motion: 'rotate', drive: 'awning', ratio: s * (p.awningOpen ? -1 : 1) * 49,
    });
    rod(
      [x, head - 0.231, b + span], [x + (p.awningOpen ? 0 : -2.607 * s), p.awningOpen ? 0.02 : head - 0.352, b + span],
      0.038, C.metal,
    );
  }
  return done();
}

export default createAsset;
