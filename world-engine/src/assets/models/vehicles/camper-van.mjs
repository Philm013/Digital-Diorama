// Adventure van, a camper with a pop-up roof.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#fff5dc', accent: '#e36a20', trim: '#17232e', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#b37f4c', lamp: '#e7faff', tail: '#fa3226', mud: '#8b5e33',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  roofType: {
    type: 'choice', label: 'Roof', default: 'Canvas pop-top', options: ['Canvas pop-top', 'High shell'],
    affects: 'geometry', describe: 'Elevating fabric tent or moulded high roof.',
  },
  rearAccessories: {
    type: 'choice', label: 'Rear equipment', default: 'Ladder', options: ['Ladder', 'Spare tire', 'Bike rack'],
    affects: 'geometry', describe: 'Tailgate accessories.',
  },
  popHeight: {
    type: 'range', label: 'Pop-top height', default: 0.75, min: 0.08, max: 1.2, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Height of the forward canvas section.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  door: { axis: 'x', range: [0, 1.23], describe: 'Slide kitchen door', motion: 'slide' },
  popTop: { axis: 'z', range: [0, -12], describe: 'Raise pop-top', motion: 'rotate' }, ...rolling,
};
export const detach = ['door', 'popTop', 'interior', 'roof', 'rearRack'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, use, pin, block, cyl, rod, tube, profile, shell, arch, glass, plate, splatter, seat, steer, chassis, done,
  } = bench({ id: 'camper-van', COLORWAYS, params, rig }, user);
  const a = 2.964, b = 0.979, r = 0.374;
  const top = 'Canvas pop-top' === p.roofType ? 2.377 : 2.802;
  const paint = C.paint, dark = C.trim, accent = C.accent, edge = shade(accent, 0.56), black = shade(dark, 0.44);
  const head = 2.028;
  const xDoor = -0.5899999999999999, end = 0.5990000000000002;
  chassis([-1.9, 1.893], b, r, 'offroad', 0.02, false); block(5.475, 0.101, 1.656 * b, 0.043, 0.518, 0, dark);
  block(5.02, 0.069, 2 * b - 0.227, 0.101, 0.545 + 0.036, 0, C.interior);
  shell([[-a, 0.192, 1.213 - 0.063, 0.876], [-2.797, 0.134, 1.203, 0.954], [-1.669, 0.143, 1.191, b - 0.044]], accent);
  for (const s of [-1, 1]) {
    arch(-1.9, r, b * s, r + 0.035, 0.08, 0.128, dark); arch(1.893, r, b * s, 0.412, 0.08, 0.127, dark);
    profile(
      [
        [-2.836, 0.403], [-2.911, 0.965], [-1.912, 1.239], [xDoor, 1.298], [xDoor, 0.447], [-1.454, 0.447],
        [-1.456, 0.829], [-2.35, 0.829], [-2.35, 0.412],
      ],
      0.121,
      (b - 0.049) * s,
      accent,
    );
    const z = 0.938 * s;
    glass([-1.912, 1.213, z], [xDoor - 0.068, 1.213, z], [xDoor - 0.068, head, z], [-1.22, head, z], 0.058, dark);
    rod([-1.912, 1.213, z], [-1.22, head, z], 0.058, paint);
    rod([-1.22, head, z], [xDoor - 0.06, head, z], 0.064, paint);
    rod([-1.501, 1.213 + 0.066, z], [-1.597, 1.213 + 0.362, z + 0.211 * s], 0.027, C.trim);
    block(0.131, 0.249, 0.219, -1.595, 1.213 + 0.366, z + 0.216 * s, dark);
    block(0.033, 0.203, 0.182, 0.39 - 1.912, 1.213 + 0.366, z + 0.216 * s, C.metal);
    block(0.113, 0.168, 0.481, -2.93, 0.897, 0.613 * s, dark);
    block(0.122, 0.117, 0.408, -2.943, 0.897, 0.615 * s, C.lamp);
    block(0.126, 0.064, 0.117, -2.95, 1.213 - 0.341, 0.806 * s, 16752418);
    block(0.234, 0.163, 0.113, xDoor - 0.122, 1.213 - 0.142, 0.943 * s, accent);
    seat(0.992 - 1.912, 0.679, 0.504 * s, 0.574, C.interior);
  }
  shell(
    [
      [-2.924, 0.93, 1.038, 0.865, 0.031], [-2.733, 0.938, 1.121, b - 0.058, 0.047],
      [0.054 - 1.912, 1.143, 1.251, 0.958, 0.041],
    ],
    paint,
  );
  block(0.451, 0.34, 1.693 * b, 0.082 - 1.912, 1.02, 0, dark); steer(0.554 - 1.912, 1.213 - 0.029, 0.526);
  glass(
    [-1.912, 1.213, 0.055 - b], [-1.912, 1.213, b - 0.055], [-1.22, head, b - 0.055], [-1.22, head, 0.055 - b], 0.05,
    black,
  );
  for (const s of [-1, 1]) { rod([-1.926, 1.262, 0.126 * s], [-1.889, 1.213 + 0.181, 0.784 * s], 0.015, dark); }
  block(0.08, 0.476, 0.993 * b, -2.961, 0.756, 0, dark);
  for (let i = 0; i < 4; i++) { block(0.097, 0.026, 0.933 * b, -2.983, 1.213 - 0.639 + 0.114 * i, 0, C.metal); }
  block(0.171, 0.197, 1.948 * b, -2.911, 0.279, 0, dark); plate(-3.039, 0.312, -1);
  const bodyPanel = (x0, x1, s, offset = 0, window = true) => {
    const z = s * (b - 0.049 + offset), len = x1 - x0, mid = (x1 + x0) / 2;
    if (x0 <= 1.479 && x1 >= 2.307) {
      const edge = [[x0, 0.417], [x0, 1.301], [x1, 1.301], [x1, 0.417]];
      for (let i = 0; i <= 16; i++) { edge.push([1.893 + 0.42 * cos((PI * i) / 16), r + 0.42 * sin((PI * i) / 16)]); }
      profile(edge, 0.088, z, accent);
    } else { block(len, 1.301 - 0.417, 0.088, mid, 0.859, z, accent); }
    if (window) {
      for (const xx of [x0 + 0.071, x1 - 0.071]) {
        block(0.142, head - 1.301, 0.089, xx, (head + 1.301) / 2, z, paint);
      }
      glass([x0 + 0.123, 1.301, z], [x1 - 0.116, 1.301, z], [x1 - 0.116, head, z], [x0 + 0.123, head, z], 0.061, dark);
      rod([mid, 1.301, z], [mid, head, z], 0.019, dark);
    } else { block(len, head - 1.301, 0.089, mid, (head + 1.301) / 2, z, paint); }
    block(len, 0.048, 0.101, mid, 1.301 - 0.187, z, paint); block(len, 0.043, 0.107, mid, 1.301 - 0.399, z, edge);
    splatter(x0, x1, 0.483, z + 0.048 * s, 0.199);
  };
  for (const s of [-1, 1]) {
    const N = Math.ceil(1.588314304902619);
    if (s < 0) { bodyPanel(xDoor, end, s); }
    bodyPanel(end, 2.89, s, 0, true); block(2.344, 0.047, 0.049, end + 0.165, 1.254, 1.008 * s, C.metal);
    block(0.144, 0.031, 0.05, xDoor - 0.21, 1.144, s * b, dark);
  }
  pin('door', xDoor, 0.545, b, '', { ratio: 1 });
  bodyPanel(xDoor, end, 1, 0.082); block(0.057, 0.219, 0.116, xDoor + 0.141, 1.139, 1.031, dark); use();
  for (let i = 1; i <= 2; i++) { block(1.189, 0.15, 0.23, (end + xDoor) / 2, 0.195 * i, b + 0.13 * (2 - i), dark); }
  block(0.117, 1.301 - 0.545 + 0.441, 1.957 * b, 2.902, 0.923 - 0.22, 0, accent);
  for (const s of [-1, 1]) {
    block(0.135, 1.301 - 0.614, 0.112, 2.911, 0.9064999999999999, 0.842 * s, C.tail);
    block(0.156, head - 1.301, 0.193, 2.88, (head + 1.301) / 2, 0.869 * s, paint);
    glass(
      [2.899, 1.301, s * (b - 0.186)], [2.899, 1.301, 0.025 * s], [2.899, head, 0.025 * s],
      [2.899, head, s * (b - 0.186)], 0.047, dark, true,
    );
  }
  block(0.137, 0.192, 1.965 * b, 2.932, 0.348, 0, dark); plate(2.999, 0.348); pin('interior', 0, 0.545, 0);
  block(a - end, 0.803, 0.674, 1.7815, 0.545 + 0.46, 0.448 - b, C.interior);
  block(a - end, 0.067, 0.745, 1.7815, 1.436, 0.442 - b, C.metal);
  cyl(0.205, 0.033, 1.7815 + 0.185, 1.488, -0.608, dark);
  tube(
    [[1.7815 - 0.412, 1.408, -0.715], [1.7815 - 0.412, 1.754, -0.715], [1.5425, 0.545 + 1.146, -0.715]], 0.018, C.metal,
  );
  for (const u of [-1, 0, 1]) {
    block(0.357, 0.667, 0.036, 1.7815 + 0.399 * u, 0.545 + 0.468, 0.803 - b, shade(C.interior, 0.74));
  }
  block(2.226, 0.556, 0.667, 1.7815, 0.921, 0.47, C.interior); block(2.226, 0.166, 0.711, 1.7815, 1.252, 0.47, paint);
  pin('roof', 0, top, 0);
  shell(
    [
      [-1.284, 2.007, top - 0.105, 0.893], [-1.013, head - 0.014, top, 0.971], [2.817, head - 0.014, top, 0.965],
      [a, 2.015, top - 0.082, 0.941],
    ],
    paint,
  );
  if ('Canvas pop-top' === p.roofType) {
    pin('popTop', 2.834, top, 0, 'roof');
    const y = top + p.popHeight;
    profile([[-1.22, top], [2.877, top], [2.877, top + 0.09], [-1.207, y]], 1.648, 0, C.interior);
    profile([[-1.265, y], [2.897, top + 0.076], [2.879, top + 0.163], [-1.256, y + 0.086]], 1.771, 0, paint, 0.016);
    for (const s of [-1, 1]) {
      profile(
        [
          [-0.909, top + 0.059], [1.369 - 1.22, top + 0.059], [1.354 - 1.22, top + 0.564 * p.popHeight],
          [0.324 - 1.22, y - 0.119],
        ],
        0.021,
        0.829 * s,
        accent,
      );
      rod([0.677 - 1.22, top, 0.891 * s], [-1.078, y, 0.891 * s], 0.022, C.metal);
    }
  }
  pin('rearRack', a, 1.301, 0);
  if ('Ladder' === p.rearAccessories) {
    for (const x of [0.26, 0.784]) {
      tube([[a, 0.62, x], [3.152, 0.749, x], [3.135, top + 0.035, x], [2.879, top + 0.083, x]], 0.027, dark);
    }
    for (let u = 0.76; u < top; u += 0.273) { rod([3.15, u, 0.259], [3.15, u, 0.784], 0.025, dark); }
  } else if ('Bike rack' === p.rearAccessories) {
    for (const s of [-1, 1]) {
      rod([a, 1.661, 0.53 * s], [3.047, 0.937, 0.53 * s], 0.032, C.metal);
      rod([a, 0.937, 0.53 * s], [3.5, 0.937, 0.53 * s], 0.032, C.metal);
    }
    for (const x of [3.175, 3.457]) { rod([x, 0.938, -0.94], [x, 0.938, 0.94], 0.037, dark); }
  } else {
    cyl(r, 0.295, 3.139, 1.221, 0, C.rubber, 'x', 22); cyl(0.569 * r, 0.142, 3.255, 1.221, 0, C.metal, 'x', 20);
    cyl(0.433 * r, 0.146, 3.263, 1.221, 0, dark, 'x', 14);
  }
  return done();
}

export default createAsset;
