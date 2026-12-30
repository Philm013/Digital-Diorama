// Hydraulic excavator, large or small.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, poser, night, PI, TAU, sin, cos, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#ffb20c', accent: '#ff7500', trim: '#17232e', metal: '#bbc0be', rubber: '#31363b', glass: '#3d6b84',
  interior: '#594e47', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  size: {
    type: 'choice', label: 'Machine size', default: 'Mining', options: ['Mining', 'Mini urban'], affects: 'geometry',
    describe: 'Changes track spacing, cab, counterweight, stick and boom pivot points.',
  },
  attachment: {
    type: 'choice', label: 'Attachment', default: 'Dirt bucket', options: ['Dirt bucket', 'Concrete breaker'],
    affects: 'geometry', describe: 'Hydraulic quick coupler tool.',
  },
  reach: {
    type: 'range', label: 'Stick length', default: 2.72, min: 2.15, max: 3.7, step: 0.05, unit: 'm',
    affects: 'geometry', describe: 'Distance between the upper pin and tool hinge.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  tracks: { axis: 'z', range: [0, 360], describe: 'Cycle track shoes', motion: 'rotate', driver: 'roll', gain: 122 },
  house: { axis: 'y', range: [0, 360], describe: 'Slew house', motion: 'rotate' },
  boom: { axis: 'z', range: [0, -26], describe: 'Lift boom', motion: 'rotate' },
  stick: { axis: 'z', range: [0, 32], describe: 'Reach forward', motion: 'rotate' },
  bucket: { axis: 'z', range: [0, 60], describe: 'Curl attachment', motion: 'rotate' },
  door: { axis: 'y', range: [0, -74], describe: 'Open operator door', motion: 'rotate' },
};
export const detach = ['tracks', 'house', 'boom', 'stick', 'bucket', 'door', 'cab'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, block, cyl, rod, tube, profile, shell, glass, mark, piston, hoses, tape, done } = bench(
    { id: 'construction-excavator', COLORWAYS, params, rig }, user,
  );
  const paint = C.paint, trim = C.trim, metal = (shade(trim, 0.414), C.metal);
  const mini = 'Mini urban' === p.size;
  const len = mini ? 1.974 : 3.385, r = mini ? 0.31 : 0.422, gauge = mini ? 0.683 : 1.102;
  (function (length, radius, trackGauge, width) {
    const centerY = radius + 0.052, r = radius;
    pin('tracks', 0, centerY, 0, '', { ratio: 0 }); block(length, 0.315, 1.87 * trackGauge, 0, r, 0, C.trim);
    const loop = 2 * length + TAU * r, N = Math.round(loop / 0.229), step = loop / N;
    for (const s of [-1, 1]) {
      const z = s * trackGauge;
      block(length, 0.542, 0.653 * width, 0, centerY, z, C.rubber);
      for (const side of [-1, 1]) {
        const x = (side * length) / 2;
        pin('sprocket' + s + ':' + side, x, centerY, z, 'tracks', { drive: 'tracks', ratio: -1 });
        cyl(r - 0.021, 0.875 * width, x, centerY, z, C.trim, 'z', 18);
        cyl(0.759 * r, 0.898 * width, x, centerY, z, 1 === side ? C.paint : shade(C.metal, 0.31), 'z', 16);
        cyl(0.539 * r, 0.913 * width, x, centerY, z, C.rubber, 'z', 14);
        cyl(0.29 * r, 0.964 * width, x, centerY, z, C.metal, 'z', 10);
        for (let j = 0; j < 9; j++) {
          cyl(
            0.027, 0.047, x + 0.42 * r * cos((TAU * j) / 9), centerY + 0.42 * r * sin((TAU * j) / 9),
            z + 0.45 * width * s, C.metal, 'z', 5,
          );
        }
      }
      use('tracks');
      for (let j = 0; j < 6; j++) {
        const x = 0.306 * -length + 0.1224 * length * j;
        cyl(0.383 * r, 0.836 * width, x, 0.576 * r, z, shade(C.metal, 0.19), 'z', 10);
        cyl(0.215 * r, 0.889 * width, x, 0.576 * r, z, C.trim, 'z', 8);
      }
      for (let j = 0; j < N; j++) {
        const start = j * step,
          k = start >= loop / 2 ? -1 : 1,
          u = start - (-1 === k ? loop / 2 : 0),
          ang = Math.max(u - length, 0) / r;
        const x = k * (Math.min(u, length) - length / 2 + r * sin(ang)), y = centerY + k * r * cos(ang);
        const a = -ang - (1 === k ? 0 : PI);
        pin('shoe' + s + ':' + j, x, y, z, 'tracks', {
          drive: 'tracks', motion: 'belt', belt: { start, length, radius: r, center: [0, 0, 0], offset: -a },
        });
        block(0.96 * step, 0.084, width, x, y, z, C.rubber, a);
        block(0.049, 0.061, 0.966 * width, x - 0.039 * sin(a), y + 0.039 * cos(a), z, shade(C.metal, 0.217), a);
      }
    }
    use();
  })(len, r, gauge, mini ? 0.359 : 0.582);
  const turn = 2 * r + 0.17, level = turn + 0.226;
  const cabX = mini ? -0.274 : -0.59, cabZ = mini ? 0.489 : 0.745;
  const top = level + 2.057, floor = level + 0.266;
  cyl(mini ? 0.66 : 1.008, 0.239, 0, turn, 0, trim, 'y', 24); pin('house', 0, turn, 0);
  const back = mini ? 1.207 : 2.086, wide = mini ? 0.875 : 1.299;
  shell(
    [
      [0.766 * -back, level - 0.136, level + 0.128, 0.941 * wide], [back - 0.32, level - 0.136, level + 0.147, wide],
      [back + 0.031, level - 0.079, level + 0.15, 0.85 * wide],
    ],
    trim,
  );
  shell(
    [
      [0.168, level + 0.102, level + 1.076, wide - 0.02], [back - 0.362, level + 0.095, level + 1.029, wide - 0.003],
      [back + 0.06, level + 0.108, level + 0.976, 0.808 * wide],
    ],
    paint,
  );
  block(1.15, 0.715, 0.664 * wide, -0.341, level + 0.5, 0.614 * -wide, paint);
  block(0.59 * back, 0.131, 1.21 * wide, 0.452 * back, level + 1.08, 0, trim);
  cyl(0.063, 0.87, 0.583 * back, level + 1.342, -0.495, trim, 'y', 10);
  rod([0.583 * back, level + 1.738, -0.495], [0.583 * back + 0.147, level + 1.857, -0.495], 0.061, trim);
  for (const s of [-1, 1]) {
    const z = s * wide;
    block(0.515 * back, 0.503, 0.034, 0.548 * back, level + 0.628, z, trim);
    for (let j = 0; j < 8; j++) {
      block(0.019, 0.31, 0.024, 0.397 * back + 0.044 * j, level + 0.603, z + 0.016 * s, shade(metal, 0.52), -0.246);
    }
    mark('EX', 0.712 * back, level + 0.642, z + 0.026 * s, 0.164, C.lamp, 1 === s ? 0 : PI);
    tape(0.574 * back, level + 0.212, z, 0.48 * back, 0.088, 6);
    tube(
      [
        [0.376 * back, level + 1.039, 0.741 * z], [0.376 * back, level + 1.429, 0.741 * z],
        [0.778 * back, level + 1.429, 0.741 * z], [0.778 * back, level + 1.021, 0.741 * z],
      ],
      0.022,
      trim,
      6,
      8,
    );
    block(0.042, 0.132, 0.213, back + 0.068, level + 0.871, 0.485 * s, C.tail);
  }
  pin('cab', cabX, floor, cabZ, 'house');
  const x1 = cabX - 0.78, x2 = cabX + 0.622, y1 = floor + 0.464, y2 = top - 0.145;
  const z1 = cabZ - 0.504, z2 = cabZ + 0.504;
  profile([[x1, floor - 0.193], [x2, floor - 0.189], [x2, y1], [x1 - 0.041, y1]], 1.008, cabZ, paint, 0.026);
  profile([[x1 + 0.024, y2], [x1 + 0.144, top + 0.038], [x2 + 0.089, top], [x2 + 0.117, y2]], 1.244, cabZ, paint, 0.02);
  block(0.524, 0.159, 0.559, cabX, floor + 0.443, cabZ, C.interior);
  block(0.147, 0.615, 0.569, cabX + 0.275, floor + 0.759, cabZ, C.interior);
  for (const s of [-1, 1]) {
    const z = cabZ + 0.504 * s;
    if (1 === s) { pin('door', x2, y1, z, 'cab'); }
    glass([x1, y1, z], [x2, y1, z], [x2, y2, z], [x1 + 0.186, y2, z], 0.064, trim);
    rod([x1, y1, z], [x1 + 0.186, y2, z], 0.056, trim); rod([x2, y1, z], [x2, y2, z], 0.065, trim);
    rod([cabX + 0.158, y1, z], [cabX + 0.158, y2, z], 0.029, trim);
    block(0.06, 0.119, 0.142, x1 + 0.059, y2 + 0.059, z, C.lamp);
    rod([cabX - 0.062, floor + 0.13, cabZ + 0.29 * s], [cabX - 0.219, floor + 0.752, cabZ + 0.29 * s], 0.023, trim);
    use('cab');
    tube(
      [
        [x1 + 0.396, floor - 0.043, z + 0.082 * s], [x1 + 0.403, y1 + 0.423, z + 0.082 * s],
        [x1 + 0.23, y1 + 0.468, z + 0.082 * s], [x1 + 0.192, floor - 0.041, z + 0.082 * s],
      ],
      0.024,
      metal,
      5,
      9,
    );
  }
  glass([x1, y1, z1], [x1, y1, z2], [x1 + 0.186, y2, z2], [x1 + 0.186, y2, z1], 0.073, trim);
  glass([x2, y1, z2], [x2, y1, z1], [x2, y2, z1], [x2, y2, z2], 0.07, trim, true);
  cyl(0.094, 0.069, cabX + 0.34, top + 0.047, cabZ + 0.181, trim);
  cyl(0.068, 0.126, cabX + 0.34, top + 0.139, cabZ + 0.181, 16737542); use('house');
  {
    const z = mini ? -0.39 : -0.379, bx = mini ? -0.434 : -0.811, by = level + 0.493;
    const elbow = mini ? -1.382 : -1.948, ey = mini ? 3.121 : 4.081;
    const wrist = mini ? -2.501 : -3.821, wy = mini ? 3.042 : 3.808;
    const reach = p.reach * (mini ? 0.753 : 1), tip = wrist - 0.854 * reach * 0.417, ty = wy - 0.955 * reach;
    const d = mini ? 0.266 : 0.403;
    pin('boom', bx, by, z, 'house');
    profile(
      [
        [bx + 0.235, by], [bx - 0.186, by - 0.151], [elbow - 0.194, ey - 0.496], [wrist - 0.061, wy - 0.221],
        [wrist - 0.161, wy + 0.135], [elbow - 0.184, ey + 0.246], [elbow + 0.282, ey + 0.157],
      ],
      d,
      z,
      paint,
      0.035,
    );
    hoses(
      [
        [bx + 0.256, by + 0.353, z], [elbow + 0.424, ey + 0.091, z], [elbow + 0.138, ey + 0.377, z],
        [elbow - 0.873, ey + 0.222, z], [wrist, wy + 0.216, z],
      ],
      3,
    );
    for (const s of [-1, 1]) {
      const dz = z + s * (d / 2 + 0.093);
      piston('main' + s, [bx - 0.42, by - 0.053, dz], [elbow + 0.427, ey - 0.609, dz], 'house', 'boom', 0.098);
      cyl(0.149, 0.12, bx, by, dz, trim, 'z');
      rod([elbow + 0.101, ey - 0.161, dz], [wrist + 0.21, wy - 0.023, dz], 0.027, trim);
      tape(elbow - 0.342, ey - 0.054, z + s * (d / 2 + 0.008), 0.597, 0.141, 4);
    }
    pin('stick', wrist, wy, z, 'boom');
    profile(
      [
        [wrist + 0.09, wy + 0.662], [wrist - 0.23, wy + 0.603], [wrist - 0.268, wy - 0.232], [tip - 0.159, ty - 0.083],
        [tip + 0.106, ty - 0.134], [wrist + 0.135, wy - 0.331],
      ],
      0.806 * d,
      z,
      paint,
      0.033,
    );
    piston('stick', [elbow + 0.083, ey + 0.263, z], [wrist - 0.038, wy + 0.581, z], 'boom', 'stick', 0.087);
    cyl(0.151, d + 0.23, wrist, wy, z, trim, 'z'); cyl(0.111, d + 0.262, wrist, wy, z, metal, 'z');
    hoses(
      [
        [wrist + 0.331, wy + 0.381, z - 0.068], [wrist - 0.323, wy + 0.653, z - 0.068],
        [wrist - 0.535, wy + 0.42, z - 0.068], [wrist - 0.536, wy - 0.449, z - 0.068],
        [tip - 0.171, ty + 0.256, z - 0.068],
      ],
      3,
    );
    pin('bucket', tip, ty, z, 'stick'); cyl(0.163, d + 0.139, tip, ty, z, trim, 'z');
    piston('curl', [wrist - 0.252, wy - 0.189, z], [tip - 0.527, ty + 0.189, z], 'stick', 'bucket', 0.074);
    profile(
      [[tip + 0.081, ty], [tip - 0.652, ty + 0.311], [tip - 0.766, ty - 0.104], [tip - 0.123, ty - 0.263]], d, z, trim,
      0.01,
    );
    if ('Dirt bucket' === p.attachment) {
      const w = mini ? 0.388 : 0.601;
      const pts = [
        [tip + 0.023, ty + 0.062], [tip - 0.789, ty - 0.063], [tip - 0.973, ty - 0.465], [tip - 0.938, ty - 0.842],
        [tip - 0.618, ty - 1.127], [tip + 0.596, ty - 1.186],
      ];
      for (const s of [-1, 1]) { profile(pts, 0.074, z + s * (w - 0.037), trim, 0.012); }
      for (let i = 1; i < pts.length; i++) {
        const [x, y] = pts[i - 1], [u, v] = pts[i];
        block(
          Math.hypot(x - u, y - v) + 0.049, 0.115, 2 * w, (u + x) / 2, (v + y) / 2, z, i < 2 ? paint : trim,
          Math.atan2(v - y, u - x),
        );
      }
      for (let i = -2; i <= 2; i++) {
        profile(
          [[tip + 0.439, ty - 1.109], [tip + 0.862, ty - 1.237], [tip + 0.465, ty - 1.27]], 0.114, z + i * w * 0.398,
          metal,
        );
      }
    } else {
      profile(
        [[tip + 0.134, ty], [tip - 0.328, ty - 0.118], [tip - 0.315, ty - 0.835], [tip + 0.106, ty - 0.873]], 0.532, z,
        C.accent,
      );
      cyl(0.071, 0.816, tip - 0.114, ty - 1.042, z, trim);
    }
  }
  return done();
}

export default createAsset;
