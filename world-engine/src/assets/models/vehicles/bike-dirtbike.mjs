// Dirt bike.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, TAU, sin, cos, mix, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#ff5409', accent: '#fcfaf0', trim: '#17232e', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#3d3534', lamp: '#e7faff', tail: '#fa3226', mud: '#895f38',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  numberPlate: {
    type: 'choice', label: 'Front plate', default: 'Racing plate', options: ['Racing plate', 'Headlight'],
    affects: 'geometry', describe: 'Competition number board or a light.',
  },
  handGuards: {
    type: 'toggle', label: 'Brush guards', default: true, affects: 'geometry',
    describe: 'Protective shells around each grip.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 1.48, min: 1.38, max: 1.61, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Wheel spacing, suspension linkage and drive chain.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  fork: { axis: 'y', range: [-36, 36], describe: 'Turn fork', motion: 'rotate', driver: 'steer' },
  frontShock: { axis: 'y', range: [0, 0.14], describe: 'Compress forks', motion: 'slide' },
  rearShock: { axis: 'z', range: [0, 14], describe: 'Compress rear shock', motion: 'rotate' },
  spray: { axis: 'x', range: [0, 1.1], describe: 'Kick up dirt', motion: 'slide', driver: 'trail' }, ...rolling,
};
export const detach = ['fork', 'frontShock', 'rearShock', 'spray', 'saddle'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, roll, block, cyl, rod, tube, profile, ring, oval, shell, sprocket, disc, done } = bench(
    { id: 'bike-dirtbike', COLORWAYS, params, rig }, user,
  );
  const mtb = 'Mountain' === p.style, city = 'City cruiser' === p.style, cruiser = 'Cruiser' === p.style;
  const paint = C.paint, metal = C.metal, trim = C.trim, black = shade(trim, 0.42), tire = C.rubber;
  const L = p.wheelbase, rear = L / 2, front = -rear;
  const bikeWheel = (x, y, w) => roll(x, y, 0, y, (fixed) => {
    const wheelR = y, rr = y - 0.439 * w;
    ring(rr, 0.439 * w, x, y, 0, tire, 'z', 32, 10);
    const rim = rr - 0.434 * w;
    ring(rim, 0.022, x, y, 0, metal, 'z', 32, 5);
    cyl(0.045, 1.224 * w, x, y, 0, trim, 'z', 10);
    for (let j = 0; j < 24; j++) {
      const a = (TAU * j) / 24, s = j % 2 === 0 ? 1 : -1;
      const v = [x + 0.026 * cos(a - 0.336), y + 0.026 * sin(a - 0.336), s * 0.044];
      const u = [x + cos(a) * rim, y + sin(a) * rim, 0];
      rod(v, u, 0.004, metal, 3);
    }
    for (let i = 0; i < 32; i++) {
      const a = (i * PI) / 16;
      block(
        mtb ? 0.018 : 0.027, 0.136 * wheelR, 0.945 * w, x + 0.993 * wheelR * cos(a), y + 0.993 * wheelR * sin(a), 0,
        shade(tire, 1.247), a, 0, i % 2 ? 0.17 : -0.17,
      );
    }
    disc(x, y, 0.451 * -w, x < 0 ? 0.142 : 0.115, fixed);
  });
  const cx = 0.133, cy = 0.427;
  pin('rearShock', cx, cy, 0); bikeWheel(rear, 0.358, 0.121); sprocket(rear, 0.358, 0.121, 0.101);
  for (const s of [-1, 1]) {
    rod([cx, cy, 0.121 * s], [rear, 0.358, 0.121 * s], 0.037, metal, 6);
    const u = cy + 0.061 * s, v = 0.358 + 0.101 * s, n = Math.round((rear - cx) / 0.027);
    const angle = Math.atan2(v - u, rear - cx);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      block(0.027, 0.011, 0.008, cx + (rear - cx) * t, u + (v - u) * t, 0.128, i % 2 ? metal : trim, angle);
      cyl(0.005, 0.015, cx + (rear - cx) * t, u + (v - u) * t, 0.13, trim, 'z', 4);
    }
  }
  sprocket(cx, cy, 0.121, 0.061);
  use();
  const xBar = front + (cruiser ? 0.422 : 0.258);
  pin('fork', xBar, 1.229, 0);
  pin('frontShock', front, 0.391, 0, 'fork', { direction: [0.34, 1, 0] }); bikeWheel(front, 0.391, 0.097);
  for (const s of [-1, 1]) {
    const a = [front, 0.391, 0.109 * s], b = [xBar, 1.229 - 0.057, 0.109 * s], t = 0.539;
    rod(a, mix(a, b, 0.824), 0.026075, metal, 8);
    use('fork'); rod(mix(a, b, t), b, 0.035, 15051847, 8);
    cyl(0.04165, 0.034, ...mix(a, b, 0.593), metal);
    use('frontShock');
  }
  use('fork'); rod([xBar, 1.161, -0.109], [xBar, 1.161, 0.109], 0.035, trim);
  rod([xBar, 1.229 - 0.099, 0], [xBar - 0.03, 1.246, 0], 0.035, trim);
  for (const s of [-1, 1]) {
    const h = cruiser ? 0.066 : 0.021;
    rod([xBar - 0.03, 1.229, 0], [xBar + 0.061, 1.229 + h, 0.406 * s], 0.014, metal);
    rod([xBar + 0.023, 1.229 + h, s * (0.406 - 0.116)], [xBar + 0.062, 1.229 + h, 0.406 * s], 0.022, trim);
    rod([xBar - 0.051, 1.229 + h, 0.406 * s], [xBar - 0.019, 1.229 + h, 0.27 * s], 0.008, metal);
    if (p.handGuards) { oval(0.118, 0.084, 0.21, xBar - 0.063, 1.229 + 0.034, (0.406 - 0.06) * s, paint, 1); }
    tube(
      [[xBar, 1.229, 0.406 * s * 0.632], [xBar - 0.145, 1.135, 0.089 * s], [xBar + 0.105, 1.229 - 0.22, 0.081 * s]],
      0.006, black, 4, 9,
    );
  }
  const racing = 'Racing plate' === p.numberPlate;
  if (cruiser) {
    cyl(0.119, 0.204, xBar - 0.147, 0.89, 0, metal, 'x', 18); cyl(0.101, 0.021, xBar - 0.255, 0.89, 0, C.lamp, 'x', 18);
  } else {
    block(0.063, 0.232, 0.244, xBar - 0.147, 1.229 - 0.158, 0, racing ? C.accent : trim, -0.298);
    if (!racing) { block(0.049, 0.092, 0.198, xBar - 0.19, 1.229 - 0.168, 0, C.lamp, -0.291); }
  }
  profile(
    [
      [front - 0.28, 0.9410000000000001], [front - 0.22, 1.0010000000000001], [front + 0.125, 0.9770000000000001],
      [front + 0.239, 0.745], [front + 0.043, 0.79],
    ],
    0.154,
    0,
    paint,
  );
  if (city) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        rod([xBar - 0.289, 0.783, 0.139 * s], [xBar - 0.29 + 0.063 * i, 0.991, 0.144 * s], 0.005, C.interior);
        rod(
          [xBar - 0.292 + (0.262 * (s + 1)) / 2, 0.761, -0.143],
          [xBar - 0.292 + (0.262 * (s + 1)) / 2, 0.991, 0.071 * i - 0.143], 0.005, C.interior,
        );
        rod(
          [xBar - 0.292, 0.772 + 0.052 * i, 0.139 * s], [xBar - 0.029, 0.772 + 0.052 * i, 0.139 * s], 0.005, C.interior,
        );
      }
    }
    block(0.278, 0.023, 0.293, xBar - 0.169, 0.752, 0, C.interior);
  }
  use();
  {
    for (const s of [-1, 1]) {
      const z = 0.137 * s;
      tube(
        [[xBar, 1.229 - 0.184, 0], [-0.245, 0.427, z], [0.098, 0.237, z], [0.299, 0.526, z], [rear - 0.155, 0.949, z]],
        0.028, paint, 6, 12,
      );
      const top = 0.816;
      const suspension = [cruiser ? rear - 0.059 : 0.377, cruiser ? 0.382 : 0.441, z];
      const tip = [cruiser ? rear - 0.241 : 0.232, top, z];
      rod(suspension, tip, 0.027, metal);
      for (let k = 0; k < 7; k++) { cyl(0.047, 0.014, ...mix(suspension, tip, 0.273 + 0.089 * k), C.accent, 'y', 7); }
      if (1 === s || 'Dual chrome' === p.exhaust) {
        tube(
          [
            [-0.161, 0.539, 0.491 * z], [-0.24, 0.356, z], [-0.142, 0.222, 0.173 * s], [0.276, 0.253, 0.196 * s],
            [0.586, 0.734, 0.196 * s],
          ],
          0.033,
          trim,
          7,
          14,
        );
        rod([0.417, 0.586, 0.192 * s], [0.803, 0.846, 0.192 * s], 0.064, metal, 10);
        cyl(0.042, 0.038, 0.809, 0.849, 0.192 * s, trim, 'x');
      }
    }
    cyl(0.162, 0.327, 0.011, 0.399, 0, trim, 'z'); cyl(0.116, 0.363, 0.013, 0.403, 0, metal, 'z');
    cyl(0.079, 0.372, 0.013, 0.403, 0, shade(metal, 0.47), 'z');
    for (const s of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        block(0.151, 0.026, 0.297, s * (0.093 + 0.009 * k), 0.491 + 0.026 * k, 0, k % 2 ? metal : trim, 0.437 * -s);
      }
    }
    shell(
      [
        [-0.371, 0.748, 0.971, 0.097], [-0.192, 0.627, 0.915, 0.164], [0.227, 0.628, 0.828, 0.114],
        [rear + 0.104, 0.918, 1.013, 0.12, 0.034],
      ],
      paint,
    );
    for (const s of [-1, 1]) {
      profile([[0.163, 0.681], [0.466, 0.726], [0.611, 0.894], [0.166, 0.839]], 0.048, 0.118 * s, C.accent);
    }
    pin('spray', rear, 0.358, 0);
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      pin('grain' + i, rear, 0.358, 0, 'spray', {
        motion: 'slide', direction: [t, 0.73 * t, 0.28 * sin(i)], drive: 'spray',
      });
      oval(0.057, 0.048, 0.04, rear + 0.113 + 0.275 * t, 0.018 + 0.043 * t, 0.094 * sin(i), C.mud);
    }
    use(); pin('saddle', 0.121, 0.796, 0);
    const y = 0.893;
    shell(
      [
        [-0.079, y - 0.087, y + 0.026, 0.084, 0.027], [0.187, y - 0.11, y, 0.151, 0.036],
        [rear - 0.096, y + 0.044, y + 0.116, 0.123, 0.022],
      ],
      C.interior,
    );
  }
  if (mtb || city) {
    pin('kickstand', 0.166, cy - 0.029, 0.074); rod([0.166, cy - 0.029, 0.074], [0.225, 0.016, 0.266], 0.013, trim);
    block(0.102, 0.023, 0.047, 0.225, 0.015, 0.266, trim);
  }
  return done();
}

export default createAsset;
