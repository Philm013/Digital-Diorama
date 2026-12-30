// Bicycle: a road, mountain or city bike.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import * as THREE from 'three';
import { bench, settings, liveries, smooth, rolling, poser, night, PI, TAU, sin, cos, mix, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#e6451e', accent: '#22282e', trim: '#17232e', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#9f6540', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  style: {
    type: 'choice', label: 'Frame style', default: 'Road', options: ['Road', 'Mountain', 'City cruiser'],
    affects: 'geometry', describe: 'Frame, bars, wheels, fork and carrying equipment.',
  },
  frameSize: {
    type: 'range', label: 'Frame height', default: 0.55, min: 0.45, max: 0.66, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Seat tube and cockpit geometry.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  pedals: { axis: 'z', range: [0, 360], describe: 'Pedal drivetrain', motion: 'rotate', driver: 'roll', gain: 62 },
  fork: { axis: 'y', range: [-44, 44], describe: 'Steer fork', motion: 'rotate', driver: 'steer' },
  kickstand: { axis: 'z', range: [0, -60], describe: 'Retract kickstand', motion: 'rotate' }, ...rolling,
};
export const detach = ['pedals', 'fork', 'kickstand', 'stand', 'saddle'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, roll, add, block, cyl, rod, tube, ring, oval, shell, sprocket, disc, done } = bench(
    { id: 'bike-bicycle', COLORWAYS, params, rig }, user,
  );
  const mtb = 'Mountain' === p.style, city = 'City cruiser' === p.style, cruiser = 'Cruiser' === p.style;
  const paint = C.paint, metal = C.metal, trim = C.trim, black = shade(trim, 0.42), tire = C.rubber;
  const L = mtb ? 1.173 : city ? 1.107 : 1.013, rear = L / 2, front = -rear;
  const r = mtb ? 0.364 : 0.343;
  const R = r;
  const bikeWheel = (x, y, w) => roll(x, y, 0, y, (fixed) => {
    const wheelR = y, rr = y - 0.439 * w;
    ring(rr, 0.439 * w, x, y, 0, tire, 'z', 32, 6);
    const rim = rr - 0.434 * w;
    ring(rim, 0.012, x, y, 0, metal, 'z', 32, 5);
    cyl(0.022, 1.224 * w, x, y, 0, trim, 'z', 10);
    for (let j = 0; j < 24; j++) {
      const a = (TAU * j) / 24, s = j % 2 === 0 ? 1 : -1;
      const v = [x + 0.026 * cos(a - 0.336), y + 0.026 * sin(a - 0.336), s * 0.025];
      const u = [x + cos(a) * rim, y + sin(a) * rim, 0];
      rod(v, u, 0.0023, metal, 3);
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
    disc(x, y, -0.043, 0.081, fixed, trim);
  });
  const cx = 0.066, cy = 0.278;
  bikeWheel(rear, r, mtb ? 0.057 : 0.033); sprocket(rear, r, 0.065, 0.051);
  for (const s of [-1, 1]) {
    rod([cx, cy, 0.065 * s], [rear, r, 0.065 * s], 0.014, paint, 6);
    const u = cy + 0.094 * s, v = r + 0.051 * s, n = Math.round((rear - cx) / 0.027);
    const angle = Math.atan2(v - u, rear - cx);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      block(0.027, 0.011, 0.008, cx + (rear - cx) * t, u + (v - u) * t, 0.065 + 0.007, i % 2 ? metal : trim, angle);
      cyl(0.005, 0.015, cx + (rear - cx) * t, u + (v - u) * t, 0.074, trim, 'z', 4);
    }
  }
  pin('pedals', cx, cy, 0); sprocket(cx, cy, 0.065, 0.094);
  for (const s of [-1, 1]) {
    rod([cx, cy, 0.081 * s], [cx + 0.059 * s, cy - 0.143 * s, 0.081 * s], 0.014, trim);
    block(0.081, 0.023, 0.098, cx + 0.059 * s, cy - 0.143 * s, 0.138 * s, black);
  }
  use();
  const xBar = front + 0.111;
  pin('fork', xBar, 0.996, 0);
  bikeWheel(front, R, mtb ? 0.057 : 0.033);
  for (const s of [-1, 1]) {
    const a = [front, R, 0.058 * s], b = [xBar, 0.939, 0.058 * s], t = mtb ? 0.539 : 0.312;
    rod(a, mix(a, b, 0.824), 0.014155, mtb ? metal : paint, 8);
    rod(mix(a, b, t), b, 0.019, mtb ? trim : paint, 8);
    if (mtb) { cyl(0.019 * 1.19, 0.034, ...mix(a, b, 0.593), metal); }
  }
  use('fork'); rod([xBar, 0.996 - 0.068, -0.058], [xBar, 0.996 - 0.068, 0.058], 0.019, trim);
  rod([xBar, 0.897, 0], [xBar - 0.03, 1.013, 0], 0.019, trim);
  const bar = mtb ? 0.322 : city ? 0.283 : 0.211;
  for (const s of [-1, 1]) {
    const h = cruiser ? 0.066 : 0.021;
    if (!city && !mtb) {
      tube(
        [
          [xBar - 0.034, 0.996, 0], [xBar - 0.058, 0.996, bar * s], [xBar - 0.142, 0.996, bar * s],
          [xBar - 0.167, 0.868, bar * s], [xBar - 0.031, 0.84, bar * s],
        ],
        0.016,
        trim,
        7,
        14,
      );
    } else {
      rod([xBar - 0.03, 0.996, 0], [xBar + 0.061, 0.996 + h, s * bar], 0.014, metal);
      rod([xBar + 0.023, 0.996 + h, s * (bar - 0.116)], [xBar + 0.062, 0.996 + h, s * bar], 0.022, trim);
      rod([xBar - 0.051, 0.996 + h, s * bar], [xBar - 0.019, 0.996 + h, s * (bar - 0.136)], 0.008, metal);
      if (p.handGuards) { oval(0.118, 0.084, 0.21, xBar - 0.063, 1.03, (bar - 0.06) * s, paint, 1); }
    }
    tube(
      [[xBar, 0.996, s * bar * 0.632], [xBar - 0.145, 0.902, 0.089 * s], [xBar + 0.105, 0.776, 0.081 * s]], 0.006,
      black, 4, 9,
    );
  }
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
  const seatX = 0.168, seatY = p.frameSize + 0.295, H = [xBar, 0.996 - 0.193, 0];
  rod([cx, cy, 0], [seatX, seatY, 0], 0.021, paint, 8); rod([seatX, seatY, 0], [xBar, 0.885, 0], 0.023, paint, 8);
  rod([cx, cy, 0], H, 0.03, paint, 8); rod(H, [xBar, 0.996, 0], 0.026, paint);
  for (const s of [-1, 1]) { rod([seatX, seatY - 0.054, 0], [rear, r, 0.065 * s], 0.012, paint); }
  cyl(0.032, 0.126, cx, cy, 0, trim, 'z'); cyl(0.043, 0.161, -0.067, 0.518, 0, metal);
  cyl(0.024, 0.034, -0.067, 0.614, 0, black); pin('saddle', seatX, seatY, 0);
  rod([seatX, seatY, 0], [seatX + 0.019, seatY + 0.16, 0], 0.017, metal);
  shell(
    [
      [seatX - 0.092, seatY + 0.13, seatY + 0.166, 0.023, 0.013],
      [seatX + 0.048, seatY + 0.126, seatY + 0.179, 0.077, 0.019],
      [seatX + 0.124, seatY + 0.147, seatY + 0.196, 0.067, 0.021],
    ],
    city ? C.interior : trim,
  );
  use();
  if (!city && !mtb) {
    pin('stand', rear, 0, 0);
    for (const s of [-1, 1]) {
      rod([rear, r, 0.043 * s], [rear + 0.136, 0.014, 0.162 * s], 0.012, metal);
      block(0.282, 0.021, 0.041, rear + 0.119, 0.012, 0.161 * s, trim);
    }
  }
  if (mtb || city) {
    pin('kickstand', 0.099, cy - 0.029, 0.074); rod([0.099, cy - 0.029, 0.074], [0.158, 0.016, 0.266], 0.013, trim);
    block(0.102, 0.023, 0.047, 0.158, 0.015, 0.266, trim);
  }
  return done();
}

export default createAsset;
