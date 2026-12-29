// Motorcycle: a sport bike or a cruiser.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, TAU, sin, cos, mix, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#eb3020', accent: '#f4f6f5', trim: '#17232e', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#262b36', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  style: {
    type: 'choice', label: 'Body style', default: 'Sport', options: ['Sport', 'Cruiser'], affects: 'geometry',
    describe: 'Aerodynamic full fairing or low frame and panniers.',
  },
  exhaust: {
    type: 'choice', label: 'Exhaust', default: 'Dual chrome', options: ['Dual chrome', 'Standard'], affects: 'geometry',
    describe: 'One or two swept exhaust pipes.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 1.44, min: 1.32, max: 1.72, step: 0.02, unit: 'm', affects: 'geometry',
    describe: 'Axle spacing, swingarm, chain and frame length.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  kickstand: { axis: 'z', range: [0, 65], describe: 'Fold stand', motion: 'rotate' },
  pegs: { axis: 'x', range: [0, -75], describe: 'Fold rider pegs', motion: 'rotate' },
  fork: { axis: 'y', range: [-30, 30], describe: 'Turn bars', motion: 'rotate', driver: 'steer' }, ...rolling,
};
export const detach = ['kickstand', 'pegs', 'fork', 'saddle'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, use, pin, roll, block, cyl, rod, tube, profile, ring, oval, shell, glass, mark, sprocket, disc, done,
  } = bench({ id: 'bike-motorcycle', COLORWAYS, params, rig }, user);
  const mtb = 'Mountain' === p.style, city = 'City cruiser' === p.style, cruiser = 'Cruiser' === p.style;
  const paint = C.paint, metal = C.metal, trim = C.trim, black = shade(trim, 0.42), tire = C.rubber;
  const L = p.wheelbase, rear = L / 2, front = -rear;
  const r = cruiser ? 0.343 : 0.319;
  const R = r;
  function bikeWheel(x, y, w) {
    const wheelR = y, rr = y - 0.439 * w;
    ring(rr, 0.439 * w, x, y, 0, tire, 'z', 32, 10);
    const rim = rr - 0.434 * w;
    ring(rim, 0.022, x, y, 0, trim, 'z', 32, 5);
    ring(rim - 0.009, 0.005, x, y, 0.019, C.accent, 'z', 32, 4); cyl(0.045, 1.224 * w, x, y, 0, trim, 'z', 10);
    const spoked = cruiser;
    for (let j = 0; j < (spoked ? 24 : 6); j++) {
      const a = (TAU * j) / (spoked ? 24 : 6), s = j % 2 === 0 ? 1 : -1;
      const v = [x + 0.026 * cos(a - 0.336), y + 0.026 * sin(a - 0.336), s * 0.044];
      const u = [x + cos(a) * rim, y + sin(a) * rim, 0];
      if (spoked) { rod(v, u, 0.004, metal, 3); } else { rod([v[0], v[1], 0], u, 0.019, trim, 5); }
    }
    if (mtb) {
      for (let i = 0; i < 32; i++) {
        const a = (i * PI) / 16;
        block(
          mtb ? 0.018 : 0.027, 0.136 * wheelR, 0.945 * w, x + 0.993 * wheelR * cos(a), y + 0.993 * wheelR * sin(a), 0,
          shade(tire, 1.247), a, 0, i % 2 ? 0.17 : -0.17,
        );
      }
    }
    disc(x, y, 0.451 * -w, x < 0 ? 0.142 : 0.115);
  }
  const cx = 0.133;
  bikeWheel(rear, r, 0.185); sprocket(rear, r, 0.121, 0.101);
  for (const s of [-1, 1]) {
    rod([cx, 0.328, 0.121 * s], [rear, r, 0.121 * s], 0.037, metal, 6);
    const u = 0.328 + 0.061 * s, v = r + 0.101 * s, n = Math.round((rear - cx) / 0.027);
    const angle = Math.atan2(v - u, rear - cx);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      block(0.027, 0.011, 0.008, cx + (rear - cx) * t, u + (v - u) * t, 0.128, i % 2 ? metal : trim, angle);
      cyl(0.005, 0.015, cx + (rear - cx) * t, u + (v - u) * t, 0.13, trim, 'z', 4);
    }
  }
  sprocket(cx, 0.328, 0.121, 0.061);
  use();
  const yBar = cruiser ? 1.081 : 0.993, xBar = front + (cruiser ? 0.422 : 0.258);
  pin('fork', xBar, yBar, 0);
  bikeWheel(front, R, 0.136);
  for (const s of [-1, 1]) {
    const a = [front, R, 0.109 * s], b = [xBar, yBar - 0.057, 0.109 * s], t = mtb ? 0.539 : 0.312;
    rod(a, mix(a, b, 0.824), 0.026075, metal, 8);
    rod(mix(a, b, t), b, 0.035, trim, 8);
    cyl(0.04165, 0.034, ...mix(a, b, 0.593), metal);
  }
  use('fork'); rod([xBar, yBar - 0.068, -0.109], [xBar, yBar - 0.068, 0.109], 0.035, trim);
  rod([xBar, yBar - 0.099, 0], [xBar - 0.03, yBar + 0.017, 0], 0.035, trim);
  for (const s of [-1, 1]) {
    const h = cruiser ? 0.066 : 0.021;
    rod([xBar - 0.03, yBar, 0], [xBar + 0.061, yBar + h, 0.406 * s], 0.014, metal);
    rod([xBar + 0.023, yBar + h, s * (0.406 - 0.116)], [xBar + 0.062, yBar + h, 0.406 * s], 0.022, trim);
    rod([xBar - 0.051, yBar + h, 0.406 * s], [xBar - 0.019, yBar + h, 0.27 * s], 0.008, metal);
    if (p.handGuards) { oval(0.118, 0.084, 0.21, xBar - 0.063, yBar + 0.034, (0.406 - 0.06) * s, paint, 1); }
    rod([xBar, yBar, 0.264 * s], [xBar - 0.098, yBar + 0.143, 0.339 * s], 0.014, trim);
    oval(0.056, 0.086, 0.164, xBar - 0.09, yBar + 0.138, 0.348 * s, trim, 1);
    tube(
      [
        [xBar, yBar, 0.406 * s * 0.632], [xBar - 0.145, yBar - 0.094, 0.089 * s],
        [xBar + 0.105, yBar - 0.22, 0.081 * s],
      ],
      0.006,
      black,
      4,
      9,
    );
  }
  const racing = 'Racing plate' === p.numberPlate;
  if (cruiser) {
    cyl(0.119, 0.204, xBar - 0.147, 0.89, 0, metal, 'x', 18); cyl(0.101, 0.021, xBar - 0.255, 0.89, 0, C.lamp, 'x', 18);
  } else {
    block(0.063, 0.139, 0.244, xBar - 0.147, yBar - 0.158, 0, racing ? C.accent : trim, -0.298);
    if (!racing) { block(0.049, 0.092, 0.198, xBar - 0.19, yBar - 0.168, 0, C.lamp, -0.291); }
  }
  profile(
    [
      [front - 0.28, 2 * R + 0.009], [front - 0.22, 2 * R + 0.068], [front + 0.125, 2 * R + 0.049],
      [front + 0.239, 2 * R - 0.037], [front + 0.043, 2 * R + 0.008],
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
        [[xBar, yBar - 0.184, 0], [-0.245, 0.427, z], [0.098, 0.237, z], [0.299, 0.526, z], [rear - 0.155, 0.711, z]],
        0.028, paint, 6, 12,
      );
      const top = 0.677;
      const suspension = [cruiser ? rear - 0.059 : 0.377, cruiser ? 0.382 : 0.441, z];
      const tip = [cruiser ? rear - 0.241 : 0.232, top, z];
      rod(suspension, tip, 0.027, metal);
      for (let k = 0; k < 7; k++) { cyl(0.047, 0.014, ...mix(suspension, tip, 0.273 + 0.089 * k), trim, 'y', 7); }
      pin(1 === s ? 'pegs' : 'leftPeg', 0.155, 0.318, z, '', { drive: 'pegs', ratio: s });
      rod([0.155, 0.318, z], [0.155, 0.318, 0.247 * s], 0.023, trim); use();
      if (1 === s || 'Dual chrome' === p.exhaust) {
        tube(
          [
            [-0.161, 0.539, 0.491 * z], [-0.24, 0.356, z], [-0.142, 0.222, 0.173 * s], [0.276, 0.253, 0.196 * s],
            [0.586, 0.324, 0.196 * s],
          ],
          0.033,
          metal,
          7,
          14,
        );
        rod([0.417, 0.269, 0.192 * s], [0.803, 0.396, 0.192 * s], 0.064, metal, 10);
        cyl(0.042, 0.038, 0.809, 0.398, 0.192 * s, trim, 'x');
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
        [-0.402, 0.675, 0.815, 0.113], [-0.242, 0.547, 0.947, 0.191], [-0.012, 0.629, 0.93, 0.185],
        [0.184, 0.644, 0.78, 0.132],
      ],
      paint,
    );
    if (cruiser) {
      for (const s of [-1, 1]) {
        profile(
          [[rear - 0.189, 0.328], [rear + 0.202, 0.417], [rear + 0.227, 0.61], [rear - 0.164, 0.649]], 0.177, 0.231 * s,
          C.interior, 0.024,
        );
      }
      ring(0.139, 0.021, -0.161, 0.482, 0.205, metal, 'z', 12);
    } else {
      for (const s of [-1, 1]) {
        profile(
          [
            [-0.638, 0.861], [-0.406, 0.834], [-0.364, 0.193], [0.129, 0.217], [0.261, 0.399], [0.146, 0.693],
            [-0.11, 0.731], [-0.336, 0.969],
          ],
          0.069,
          0.198 * s,
          paint,
          0.019,
        );
        profile([[-0.373, 0.606], [-0.052, 0.369], [0.133, 0.617]], 0.036, 0.237 * s, trim);
        profile([[-0.473, 0.754], [-0.216, 0.659], [0.106, 0.681], [-0.296, 0.793]], 0.035, 0.241 * s, C.accent);
      }
      glass(
        [-0.617, 0.918, -0.211], [-0.617, 0.918, 0.211], [-0.366, 1.127, 0.153], [-0.366, 1.127, -0.153], 0.013, trim,
      );
      shell(
        [[0.158, 0.594, 0.711, 0.109], [0.413, 0.616, 0.822, 0.174], [rear + 0.144, 0.788, 0.891, 0.107, 0.038]], paint,
      );
    }
    block(0.081, 0.053, 0.191, rear + 0.069, cruiser ? 0.665 : 0.824, 0, C.tail);
    block(0.023, 0.12, 0.187, rear + 0.154, 0.573, 0, 15920614);
    mark('OT', rear + 0.172, 0.573, 0, 0.058, trim, PI / 2); pin('saddle', 0.121, 0.796, 0);
    const y = cruiser ? 0.667 : 0.764;
    shell(
      [
        [-0.079, y - 0.087, y + 0.026, 0.084, 0.027], [0.187, y - 0.11, y, 0.151, 0.036],
        [rear - 0.096, y + 0.044, y + 0.116, 0.123, 0.022],
      ],
      C.interior,
    );
  }
  pin('kickstand', 0.166, 0.299, 0.074); rod([0.166, 0.299, 0.074], [0.225, 0.016, 0.266], 0.013, trim);
  block(0.102, 0.023, 0.047, 0.225, 0.015, 0.266, trim);
  return done();
}

export default createAsset;
