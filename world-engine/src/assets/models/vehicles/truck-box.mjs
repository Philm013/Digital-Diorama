// Box truck.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#f2f4f2', accent: '#f57613', trim: '#17232e', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#5c707c', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  boxLength: {
    type: 'choice', label: 'Box length', default: '15 ft city', options: ['15 ft city', '26 ft moving'],
    affects: 'geometry', describe: 'Changes chassis, panel count and axle spacing.',
  },
  rearAccess: {
    type: 'choice', label: 'Rear access', default: 'Hydraulic liftgate',
    options: ['Hydraulic liftgate', 'Pull-out ramp'], affects: 'geometry', describe: 'Type of loading equipment.',
  },
  boxHeight: {
    type: 'range', label: 'Box height', default: 2.38, min: 2.2, max: 2.95, step: 0.05, unit: 'm', affects: 'geometry',
    describe: 'Wall height and number of shutter slats.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  shutter: { axis: 'y', range: [0, 2.1], describe: 'Roll up door', motion: 'slide' },
  liftgate: { axis: 'z', range: [0, -90], describe: 'Unfold liftgate', motion: 'rotate' },
  lift: { axis: 'y', range: [0, -0.96], describe: 'Lower platform', motion: 'slide' },
  ramp: { axis: 'x', range: [0, 2.25], describe: 'Extend loading ramp', motion: 'slide' }, ...rolling,
};
export const detach = ['door', 'rightDoor', 'steering', 'shutter', 'liftgate', 'lift', 'ramp', 'cargoBox'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, block, rod, profile, shell, arch, glass, mark, plate, seat, steer, tape, chassis, done } =
    bench({ id: 'truck-box', COLORWAYS, params, rig }, user);
  const long = '26 ft moving' === p.boxLength;
  const L = long ? 7.9248 : 4.572, a = (L + 2.278) / 2, front = -a, rear = a, bay = front + 2.183;
  const trim = C.trim, black = shade(trim, 0.49), paint = C.paint, light = C.lamp;
  const x0 = front + 1.118;
  const axles = long ? [x0, rear - 2.588, rear - 1.297] : [x0, rear - 1.587];
  chassis(axles, 1.113, 0.421, 'truck', 0.076, true);
  for (const s of [-1, 1]) {
    block(L + 1.52, 0.178, 0.121, 0.218, 0.715, 0.562 * s, trim);
    for (const x of axles) { arch(x, 0.421, 1.093 * s, 0.474, 0.071, 0.446, trim); }
    block(1.216, 0.522, 0.49, bay + 0.923, 0.587, 0.793 * s, C.metal);
    for (const u of [0.483, 1.335]) { block(0.07, 0.527, 0.51, bay + u, 0.587, 0.793 * s, trim); }
    for (let u = 0.175; u < L; u += 0.811) { block(0.183, 0.048, 0.042, bay + u, 0.896, 1.225 * s, 16748819); }
  }
  // Forward-control cab with a recessed step pan and split windscreen.
  block(1.918, 0.213, 2.103, front + 1.021, 1.033, 0, trim); block(0.178, 0.926, 2.107, bay - 0.186, 1.442, 0, paint);
  block(0.178, 0.169, 2.107, bay - 0.186, 2.59, 0, paint);
  for (const s of [-1, 1]) { block(0.178, 0.611, 0.446, bay - 0.186, 2.208, 0.828 * s, paint); }
  shell(
    [[front, 0.612, 1.798, 1.021], [front + 0.163, 0.599, 1.872, 1.118], [front + 0.53, 0.595, 1.834, 1.101]], paint,
  );
  for (const s of [-1, 1]) {
    block(0.257, 0.465, 0.347, front + 0.104, 0.724, 0.902 * s, trim);
    block(0.069, 0.178, 0.299, front - 0.056, 0.753, 0.905 * s, light);
    block(0.079, 0.066, 0.289, front - 0.057, 0.612, 0.905 * s, 16748046);
    block(0.931, 0.119, 0.253, front + 1.447, 0.944, 0.975 * s, paint); seat(front + 1.167, 1.171, 0.574 * s, 0.586);
    pin(1 === s ? 'door' : 'rightDoor', front + 0.439, 1.319, 1.062 * s, '', { ratio: -1 });
    profile(
      [[front + 0.397, 1.057], [front + 1.833, 1.057], [front + 1.833, 1.893], [front + 0.32, 1.893]], 0.087, 1.049 * s,
      paint,
    );
    glass(
      [front + 0.302, 1.876, 1.075 * s], [front + 1.803, 1.88, 1.075 * s], [front + 1.803, 2.676, 1.069 * s],
      [front + 0.352, 2.676, 1.069 * s], 0.055, trim,
    );
    block(0.234, 0.051, 0.051, front + 1.54, 1.741, 1.103 * s, trim);
    block(0.093, 0.379, 0.181, front + 0.193, 2.182, 1.309 * s, trim);
    block(0.105, 0.317, 0.141, front + 0.214, 2.187, 1.311 * s, C.metal);
    for (const y of [1.939, 2.377]) { rod([front + 0.343, y, 1.06 * s], [front + 0.184, y, 1.313 * s], 0.033, trim); }
    use(); block(0.123, 0.802, 0.148, front + 1.932, 2.271, 1.031 * s, paint);
    for (const x of [front + 0.582, front + 1.374]) {
      rod([x, 1.831, 1.093 * s], [x, 1.814, 1.093 * s], 0.026, C.metal);
    }
  }
  block(0.443, 0.255, 1.998, front + 0.408, 1.695, 0, trim); steer(front + 0.794, 1.849, 0.552);
  shell(
    [[front + 0.213, 2.654, 2.794, 1.016], [front + 0.488, 2.648, 2.875, 1.119], [bay - 0.089, 2.659, 2.868, 1.119]],
    paint,
  );
  glass(
    [front + 0.033, 1.853, -1.056], [front + 0.033, 1.853, 1.056], [front + 0.298, 2.692, 1.024],
    [front + 0.298, 2.692, -1.024], 0.064, trim,
  );
  glass(
    [bay - 0.091, 1.902, 0.607], [bay - 0.091, 1.902, -0.607], [bay - 0.091, 2.512, -0.607],
    [bay - 0.091, 2.512, 0.607], 0.034, trim, true,
  );
  for (const s of [-1, 1]) {
    rod([front + 0.014, 1.916, 0.217 * s], [front + 0.053, 1.986, 0.858 * s], 0.016, trim);
    rod([front + 0.073, 1.838, 1.063 * s], [front + 0.328, 2.709, 1.044 * s], 0.063, paint);
  }
  block(0.041, 0.831, 1.337, front - 0.008, 1.198, 0, black);
  for (let i = 0; i < 8; i++) {
    block(0.061, 0.027, 1.288, front - 0.019, 0.846 + 0.097 * i, 0, i > 5 ? C.metal : trim);
  }
  block(0.272, 0.23, 2.234, front + 0.033, 0.489, 0, trim);
  block(0.174, 0.133, 2.003, front - 0.042, 0.341, 0, C.metal);
  mark('HEAVY DUTY', front - 0.012, 1.691, 0, 0.064, C.metal, -PI / 2); plate(front - 0.124, 0.482, -1);
  block(L + 0.087, 0.191, 2.418, (bay + rear) / 2, 0.919, 0, trim);
  block(0.184, 0.19, 2.232, rear - 0.039, 0.602, 0, trim); plate(rear + 0.059, 0.61);
  for (const s of [-1, 1]) { block(0.195, 0.118, 0.282, rear - 0.016, 0.604, 0.953 * s, C.tail); }
  {
    const h = p.boxHeight, y = 1.019 + h;
    profile(
      [[front + 0.409, 2.862], [front + 0.692, 2.973], [bay - 0.128, y - 0.042], [bay - 0.128, 2.852]], 2.05, 0, paint,
    );
    pin('cargoBox', bay, 1, 0); block(0.105, h, 2.407, bay + 0.038, 1.02 + h / 2, 0, paint);
    block(L, 0.081, 2.418, (bay + rear) / 2, y, 0, paint);
    for (const s of [-1, 1]) {
      const z = 1.174 * s;
      block(L, h, 0.066, (bay + rear) / 2, 1.02 + h / 2, z, paint);
      block(L, 0.365, 0.069, (bay + rear) / 2, 1.631, z, C.accent);
      for (const q of [1.042, 1.351, y - 0.024]) { block(L, 0.059, 0.095, (bay + rear) / 2, q, z, C.metal); }
      for (let j = 0; j <= Math.ceil(L / 0.563); j++) {
        block(0.047, h, 0.103, bay + (j * L) / Math.ceil(L / 0.563), 1.02 + h / 2, z, C.metal);
      }
      tape((bay + rear) / 2, 0.958, 1.217 * s, L, 0.075, 14);
    }
    pin('shutter', rear, 1.037, 0, 'cargoBox', { ratio: 0 });
    const n = Math.ceil(h / 0.147);
    for (let i = 0; i < n; i++) {
      const t = 1.019 + (h * (i + 0.5)) / n;
      pin('slat' + i, rear, t, 0, 'shutter', {
        drive: 'shutter', motion: 'shutter', clearance: y - 0.042 - t, ratio: h / 2.1,
      });
      block(0.058, h / n - 0.003, 2.287, rear - 0.022, t, 0, C.metal);
      block(0.061, 0.008, 2.297, rear - 0.022, t - (h / n) * 0.47, 0, trim);
    }
    use();
    if ('Hydraulic liftgate' === p.rearAccess) {
      pin('lift', rear, 1.016, 0);
      for (const s of [-1, 1]) { block(0.167, 0.631, 0.125, rear + 0.052, 0.761, 1.153 * s, C.metal); }
      pin('liftgate', rear + 0.134, 1.029, 0, 'lift'); block(0.114, 1.239, 2.211, rear + 0.132, 1.644, 0, trim);
      for (let j = -3; j <= 3; j++) { block(0.071, 1.17, 0.054, rear + 0.215, 1.641, 0.327 * j, C.metal); }
    } else {
      pin('ramp', rear, 0.844, 0); block(2.347, 0.082, 0.973, rear - 1.123, 0.844, 0, C.metal);
      for (const s of [-1, 1]) { block(2.347, 0.163, 0.054, rear - 1.123, 0.85, 0.455 * s, trim); }
    }
  }
  return done();
}

export default createAsset;
