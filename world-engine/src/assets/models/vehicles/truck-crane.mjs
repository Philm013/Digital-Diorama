// Crane truck.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#ffb10e', accent: '#e45317', trim: '#2a3540', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#594e47', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  outriggerState: {
    type: 'choice', label: 'Outriggers', default: 'Deployed', options: ['Deployed', 'Stowed'], affects: 'geometry',
    describe: 'Width and height of the hydraulic stabilisers.',
  },
  cargo: {
    type: 'choice', label: 'Cargo', default: 'Steel beams', options: ['Steel beams', 'Empty flatbed'],
    affects: 'geometry', describe: 'Load of tied-down structural sections.',
  },
  boomLength: {
    type: 'range', label: 'Boom reach', default: 4.25, min: 3.2, max: 6.6, step: 0.05, unit: 'm', affects: 'geometry',
    describe: 'Rebuild nested booms, sheaves, hose runs and jib endpoint.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  turret: { axis: 'y', range: [0, 360], describe: 'Rotate crane base', motion: 'rotate' },
  extension: { axis: 'x', range: [0, 1.8], describe: 'Telescope jib', motion: 'slide' },
  hook: { axis: 'y', range: [0, 2.3], describe: 'Pay out hook cable', motion: 'slide' }, ...rolling,
};
export const detach = ['door', 'rightDoor', 'steering', 'turret', 'extension', 'hook', 'boom', 'cargo'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, use, pin, block, cyl, rod, tube, profile, ring, shell, arch, glass, mark, plate, seat, steer, piston, hoses,
    tape, chassis, done,
  } = bench({ id: 'truck-crane', COLORWAYS, params, rig }, user);
  const L = 5.591, a = 3.9345, front = -a, rear = a, bay = -1.7515;
  const trim = C.trim, black = shade(trim, 0.49), paint = C.paint, light = C.lamp;
  const x0 = front + 1.118;
  const axles = [x0, rear - 2.588, 2.6375];
  chassis(axles, 1.113, 0.492, 'truck', 0.076, true);
  for (const s of [-1, 1]) {
    block(L + 1.52, 0.178, 0.121, 0.218, 0.715, 0.562 * s, trim);
    for (const x of axles) { arch(x, 0.492, 1.093 * s, 0.545, 0.071, 0.446, trim); }
    block(1.216, 0.522, 0.49, -0.8285, 0.587, 0.793 * s, C.metal);
    for (const u of [0.483, 1.335]) { block(0.07, 0.527, 0.51, bay + u, 0.587, 0.793 * s, trim); }
    for (let u = 0.175; u < L; u += 0.811) { block(0.183, 0.048, 0.042, bay + u, 0.896, 1.225 * s, 16748819); }
  }
  // Forward-control cab with a recessed step pan and split windscreen.
  block(1.918, 0.213, 2.103, -2.9135, 1.033, 0, trim); block(0.178, 0.926, 2.107, -1.9375, 1.442, 0, paint);
  block(0.178, 0.169, 2.107, -1.9375, 2.59, 0, paint);
  for (const s of [-1, 1]) { block(0.178, 0.611, 0.446, -1.9375, 2.208, 0.828 * s, paint); }
  shell([[front, 0.612, 1.798, 1.021], [-3.7715, 0.599, 1.872, 1.118], [front + 0.53, 0.595, 1.834, 1.101]], paint);
  for (const s of [-1, 1]) {
    block(0.257, 0.465, 0.347, -3.8305, 0.724, 0.902 * s, trim);
    block(0.069, 0.178, 0.299, -3.9905, 0.753, 0.905 * s, light);
    block(0.079, 0.066, 0.289, -3.9915, 0.612, 0.905 * s, 16748046);
    block(0.931, 0.119, 0.253, -2.4875, 0.944, 0.975 * s, paint); seat(-2.7675, 1.171, 0.574 * s, 0.586);
    pin(1 === s ? 'door' : 'rightDoor', -3.4955, 1.319, 1.062 * s, '', { ratio: -1 });
    profile(
      [[front + 0.397, 1.057], [front + 1.833, 1.057], [front + 1.833, 1.893], [-3.6145, 1.893]], 0.087, 1.049 * s,
      paint,
    );
    glass(
      [-3.6325, 1.876, 1.075 * s], [-2.1315, 1.88, 1.075 * s], [-2.1315, 2.676, 1.069 * s], [-3.5825, 2.676, 1.069 * s],
      0.055, trim,
    );
    block(0.234, 0.051, 0.051, -2.3945, 1.741, 1.103 * s, trim);
    block(0.093, 0.379, 0.181, -3.7415, 2.182, 1.309 * s, trim);
    block(0.105, 0.317, 0.141, -3.7205, 2.187, 1.311 * s, C.metal);
    for (const y of [1.939, 2.377]) { rod([-3.5915, y, 1.06 * s], [front + 0.184, y, 1.313 * s], 0.033, trim); }
    use(); block(0.123, 0.802, 0.148, -2.0025, 2.271, 1.031 * s, paint);
    for (const x of [-3.3525, front + 1.374]) { rod([x, 1.831, 1.093 * s], [x, 1.814, 1.093 * s], 0.026, C.metal); }
  }
  block(0.443, 0.255, 1.998, -3.5265, 1.695, 0, trim); steer(-3.1405, 1.849, 0.552);
  shell([[-3.7215, 2.654, 2.794, 1.016], [-3.4465, 2.648, 2.875, 1.119], [-1.8405, 2.659, 2.868, 1.119]], paint);
  glass(
    [-3.9015, 1.853, -1.056], [-3.9015, 1.853, 1.056], [-3.6365, 2.692, 1.024], [-3.6365, 2.692, -1.024], 0.064, trim,
  );
  glass(
    [-1.8425, 1.902, 0.607], [-1.8425, 1.902, -0.607], [-1.8425, 2.512, -0.607], [-1.8425, 2.512, 0.607], 0.034, trim,
    true,
  );
  for (const s of [-1, 1]) {
    rod([-3.9205, 1.916, 0.217 * s], [-3.8815, 1.986, 0.858 * s], 0.016, trim);
    rod([-3.8615, 1.838, 1.063 * s], [-3.6065, 2.709, 1.044 * s], 0.063, paint);
  }
  block(0.041, 0.831, 1.337, -3.9425, 1.198, 0, black);
  for (let i = 0; i < 8; i++) { block(0.061, 0.027, 1.288, -3.9535, 0.846 + 0.097 * i, 0, i > 5 ? C.metal : trim); }
  block(0.272, 0.23, 2.234, -3.9015, 0.489, 0, trim); block(0.174, 0.133, 2.003, front - 0.042, 0.341, 0, C.metal);
  mark('HEAVY DUTY', -3.9465, 1.691, 0, 0.064, C.metal, -PI / 2); plate(front - 0.124, 0.482, -1);
  block(5.678, 0.191, 2.418, 1.0915, 0.919, 0, trim); block(0.184, 0.19, 2.232, rear - 0.039, 0.602, 0, trim);
  plate(3.9935, 0.61);
  for (const s of [-1, 1]) { block(0.195, 0.118, 0.282, 3.9185, 0.604, 0.953 * s, C.tail); }
  {
    const cx = bay + 0.674, deploy = 'Deployed' === p.outriggerState;
    for (const s of [-1, 1]) {
      const dist = deploy ? 1.906 : 1.057;
      for (const x of [cx, 3.2695]) {
        block(0.326, 0.255, dist, x, 0.803, (s * dist) / 2, C.paint);
        cyl(0.115, 0.713, x, 0.748, s * dist, paint, 'y', 10);
        cyl(0.087, deploy ? 0.445 : 0.205, x, deploy ? 0.248 : 0.366, s * dist, C.metal);
        cyl(0.216, 0.087, x, deploy ? 0.047 : 0.237, s * dist, trim);
        tape(x, 0.773, s * (dist + 0.117), 0.214, 0.209, 3);
      }
      block(3.997, 0.307, 0.063, cx + 2.741, 1.193, 1.185 * s, paint);
      tape(cx + 2.741, 1.134, 1.224 * s, 3.861, 0.096, 9); cyl(0.073, 0.126, -2.1855, 2.94, 0.817 * s, 16743168);
    }
    if ('Steel beams' === p.cargo) {
      pin('cargo', cx + 0.87, 1.01, 0);
      for (let i = -2; i <= 2; i++) {
        for (const y of [1.183, 1.503]) {
          block(3.797, 0.315, 0.037, cx + 2.754, y, 0.381 * i, shade(C.metal, 0.379));
          for (const s of [-1, 1]) { block(3.797, 0.037, 0.321, cx + 2.754, y + 0.142 * s, 0.381 * i, C.metal); }
        }
      }
      for (const x of [cx + 1.273, cx + 3.912]) { block(0.094, 0.681, 1.909, x, 1.34, 0, C.accent); }
    }
    pin('turret', cx, 1.053, 0); cyl(0.547, 0.24, cx, 1.162, 0, trim, 'y', 20);
    cyl(0.463, 0.728, cx, 1.627, 0, paint, 'y', 14);
    const hinge = cx + 1.16, tip = hinge + p.boomLength, ty = 4.407;
    pin('boom', cx, 1.832, 0, 'turret');
    profile(
      [
        [cx - 0.236, 1.748], [cx + 0.275, 1.673], [hinge + 0.331, 4.421], [hinge + 0.043, 4.728],
        [hinge - 0.217, 4.606],
      ],
      0.511,
      0,
      paint,
      0.026,
    );
    cyl(0.26, 0.773, hinge, 4.444, 0, trim, 'z');
    for (const s of [-1, 1]) {
      piston('knuckle' + s, [cx + 0.622, 1.907, 0.191 * s], [hinge, 3.614, 0.191 * s], 'turret', 'boom', 0.102);
      cyl(0.168, 0.078, hinge, 4.444, 0.408 * s, C.metal, 'z');
    }
    hoses(
      [
        [cx - 0.151, 1.371, -0.093], [cx - 0.427, 1.944, -0.093], [hinge - 0.368, 4.539, -0.093],
        [hinge - 0.026, 4.853, -0.093], [hinge + 0.875, 4.73, -0.093],
      ],
      5,
    );
    block(0.65 * p.boomLength, 0.486, 0.458, hinge + 0.333 * p.boomLength, ty, 0, C.accent);
    block(0.166, 0.543, 0.539, hinge + 0.65 * p.boomLength, ty, 0, trim);
    for (const s of [-1, 1]) {
      tape(hinge + 0.846, ty, 0.235 * s, 0.94, 0.122, 6);
      rod([hinge + 0.313, ty + 0.29, 0.168 * s], [tip - 1.135, ty + 0.29, 0.168 * s], 0.035, C.metal);
    }
    cyl(0.23, 0.478, cx, 2.054, 0, trim, 'z');
    for (let i = -6; i <= 6; i++) { ring(0.245, 0.014, cx, 2.054, 0.034 * i, C.metal, 'z', 12, 4); }
    pin('extension', tip, ty, 0, 'boom'); block(3.333, 0.278, 0.264, tip - 1.656, ty, 0, C.metal);
    cyl(0.227, 0.339, tip, ty, 0, paint, 'z'); cyl(0.128, 0.382, tip, ty, 0, trim, 'z');
    for (let j = 0; j < 20; j++) {
      pin('line' + j, tip, ty, 0, 'extension', { drive: 'hook', ratio: j / 20 });
      for (const s of [-1, 1]) {
        rod(
          [tip + 0.084 * s, ty - 0.135 * j, 0.017 * s], [tip + 0.084 * s, ty - 0.135 * j - 0.166, 0.017 * s], 0.017,
          trim, 5,
        );
      }
    }
    pin('hook', tip, 1.715, 0, 'extension'); block(0.286, 0.327, 0.221, tip, 1.654, 0, paint);
    for (const s of [-1, 1]) { tape(tip, 1.695, 0.115 * s, 0.284, 0.133, 3); }
    tube(
      [[tip, 1.52, 0], [tip, 1.402, 0], [tip - 0.115, 1.293, 0], [tip, 1.162, 0], [tip + 0.111, 1.305, 0]], 0.048, trim,
      7, 13,
    );
  }
  return done();
}

export default createAsset;
