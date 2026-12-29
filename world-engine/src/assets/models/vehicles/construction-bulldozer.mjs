// Crawler dozer.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, poser, night, PI, TAU, sin, cos, shade } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#ffb800', accent: '#f76308', trim: '#17232e', metal: '#b7c3cc', rubber: '#303336', glass: '#3d6b84',
  interior: '#594e47', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  bladeType: {
    type: 'choice', label: 'Blade', default: 'Wide U-blade', options: ['Wide U-blade', 'Straight blade'],
    affects: 'geometry', describe: 'Sweep and end plates of the mouldboard.',
  },
  cab: {
    type: 'choice', label: 'Cab', default: 'Enclosed glass', options: ['Enclosed glass', 'Open ROPS'],
    affects: 'geometry', describe: 'Glazing or open rollover frame.',
  },
  bladeWidth: {
    type: 'range', label: 'Blade width', default: 3.3, min: 2.95, max: 4.1, step: 0.05, unit: 'm', affects: 'geometry',
    describe: 'Width of the segmented cutting edge.',
  },
  smoothShading: smooth(false),
});
export const rig = {
  tracks: { axis: 'z', range: [0, 360], describe: 'Cycle track shoes', motion: 'rotate', driver: 'roll', gain: 122 },
  blade: { axis: 'z', range: [0, -14], describe: 'Raise blade', motion: 'rotate' },
  tilt: { axis: 'x', range: [0, 8], describe: 'Tilt cutting edge', motion: 'rotate' },
  ripper: { axis: 'z', range: [0, -18], describe: 'Lower rear ripper', motion: 'rotate' },
  door: { axis: 'y', range: [0, -75], describe: 'Open cab door', motion: 'rotate' },
};
export const detach = ['tracks', 'blade', 'tilt', 'ripper', 'door', 'cab'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, block, cyl, rod, tube, profile, loft, shell, glass, piston, hoses, tape, done } = bench(
    { id: 'construction-bulldozer', COLORWAYS, params, rig }, user,
  );
  const paint = C.paint, trim = C.trim, metal = (shade(trim, 0.414), C.metal);
  (function () {
    const r = 0.489;
    pin('tracks', 0, 0.541, 0, '', { ratio: 0 }); block(2.858, 0.315, 1.98407, 0, r, 0, C.trim);
    const loop = 5.716 + TAU * r, N = Math.round(loop / 0.229), step = loop / N;
    for (const s of [-1, 1]) {
      const z = 1.061 * s;
      block(2.858, 0.542, 0.380046, 0, 0.541, z, C.rubber);
      for (const side of [-1, 1]) {
        const x = (2.858 * side) / 2;
        pin('sprocket' + s + ':' + side, x, 0.541, z, 'tracks', { drive: 'tracks', ratio: -1 });
        cyl(r - 0.021, 0.50925, x, 0.541, z, C.trim, 'z', 18);
        cyl(0.759 * r, 0.522636, x, 0.541, z, 1 === side ? C.paint : shade(C.metal, 0.31), 'z', 16);
        cyl(0.539 * r, 0.531366, x, 0.541, z, C.rubber, 'z', 14);
        cyl(0.29 * r, 0.561048, x, 0.541, z, C.metal, 'z', 10);
        for (let j = 0; j < 9; j++) {
          cyl(
            0.027, 0.047, x + 0.42 * r * cos((TAU * j) / 9), 0.541 + 0.42 * r * sin((TAU * j) / 9),
            z + 0.45 * 0.582 * s, C.metal, 'z', 5,
          );
        }
      }
      use('tracks');
      for (let j = 0; j < 6; j++) {
        const x = 0.3498192 * j - 0.874548;
        cyl(0.383 * r, 0.836 * 0.582, x, 0.576 * r, z, shade(C.metal, 0.19), 'z', 10);
        cyl(0.215 * r, 0.517398, x, 0.576 * r, z, C.trim, 'z', 8);
      }
      for (let j = 0; j < N; j++) {
        const start = j * step,
          k = start >= loop / 2 ? -1 : 1,
          u = start - (-1 === k ? loop / 2 : 0),
          ang = Math.max(u - 2.858, 0) / r;
        const x = k * (Math.min(u, 2.858) - 1.429 + r * sin(ang)), y = 0.541 + k * r * cos(ang);
        const a = -ang - (1 === k ? 0 : PI);
        pin('shoe' + s + ':' + j, x, y, z, 'tracks', {
          drive: 'tracks', motion: 'belt', belt: { start, length: 2.858, radius: r, center: [0, 0, 0], offset: -a },
        });
        block(0.96 * step, 0.084, 0.582, x, y, z, C.rubber, a);
        block(0.049, 0.061, 0.966 * 0.582, x - 0.039 * sin(a), y + 0.039 * cos(a), z, shade(C.metal, 0.217), a);
      }
    }
    use();
  })();
  block(3.171, 0.612, 2.241, 0.035, 1.192, 0, trim);
  shell(
    [[-1.843, 1.097, 1.511 + 0.661, 0.961], [-1.729, 1.073, 1.511 + 0.838, 0.997], [1.392, 1.073, 2.453, 0.931]], paint,
  );
  block(0.094, 1.022, 1.653, -1.868, 1.511 + 0.136, 0, trim);
  for (let i = 0; i < 13; i++) { block(0.034, 0.016, 1.558, -1.925, 1.216 + 0.077 * i, 0, shade(metal, 0.359)); }
  for (const s of [-1, 1]) {
    block(3.763, 0.184, 0.649, 0.043, 1.21, 1.042 * s, paint); tape(0.061, 1.192, 1.373 * s, 2.847, 0.091, 13);
    block(0.775, 0.452, 0.075, -1.122, 1.511 + 0.428, 0.967 * s, trim);
    for (let i = 0; i < 8; i++) { block(0.021, 0.366, 0.045, 0.085 * i - 1.437, 1.94, 1.011 * s, C.metal, -0.145); }
    block(0.047, 0.141, 0.221, -1.927, 1.511 + 0.496, 0.612 * s, C.lamp);
    cyl(0.071, 1.033, -1.092, 2.806, 0.597 * s, trim);
    cyl(0.106, 0.603, -1.092, 1.511 + 1.129, 0.597 * s, shade(metal, 0.39));
  }
  pin('cab', 0.171, 1.777, 0, '');
  const x1 = -0.609, x2 = 0.793, y1 = 2.401, y2 = 3.506;
  const z1 = -0.794, z2 = 0.794, glazed = 'Enclosed glass' === p.cab;
  profile([[x1, 1.777 - 0.193], [x2, 1.777 - 0.189], [x2, y1], [-0.65, y1]], 1.588, 0, paint, 0.026);
  profile([[-0.585, y2], [x1 + 0.144, 3.651 + 0.038], [0.882, 3.651], [0.91, y2]], 1.824, 0, paint, 0.02);
  block(0.524, 0.159, 0.559, 0.171, 1.777 + 0.443, 0, C.interior);
  block(0.147, 0.615, 0.569, 0.171 + 0.275, 2.536, 0, C.interior);
  for (const s of [-1, 1]) {
    const z = 0 + 0.794 * s;
    if (1 === s) { pin('door', x2, y1, z, 'cab'); }
    if (glazed) { glass([x1, y1, z], [x2, y1, z], [x2, y2, z], [-0.423, y2, z], 0.064, trim); }
    rod([x1, y1, z], [-0.423, y2, z], 0.056, trim); rod([x2, y1, z], [x2, y2, z], 0.065, trim);
    rod([0.329, y1, z], [0.329, y2, z], 0.029, trim); block(0.06, 0.119, 0.142, -0.55, 3.565, z, C.lamp);
    rod([0.171 - 0.062, 1.907, 0 + 0.29 * s], [0.171 - 0.219, 2.529, 0 + 0.29 * s], 0.023, trim); use('cab');
    tube(
      [
        [x1 + 0.396, 1.734, z + 0.082 * s], [x1 + 0.403, 2.824, z + 0.082 * s], [-0.379, y1 + 0.468, z + 0.082 * s],
        [-0.417, 1.736, z + 0.082 * s],
      ],
      0.024,
      metal,
      5,
      9,
    );
  }
  if (glazed) {
    glass([x1, y1, z1], [x1, y1, z2], [-0.423, y2, z2], [-0.423, y2, z1], 0.073, trim);
    glass([x2, y1, z2], [x2, y1, z1], [x2, y2, z1], [x2, y2, z2], 0.07, trim, true);
  }
  cyl(0.094, 0.069, 0.511, 3.698, 0.181, trim); cyl(0.068, 0.126, 0.511, 3.79, 0.181, 16737542); use('');
  {
    const w = p.bladeWidth / 2, curved = 'Wide U-blade' === p.bladeType;
    pin('blade', 0.312, 0.686, 0);
    for (const s of [-1, 1]) {
      rod([0.304, 0.718, 1.33 * s], [-2.231, 0.598, s * (w - 0.135)], 0.136, paint, 6);
      piston('lift' + s, [-1.792, 2.017, 0.78 * s], [-2.347, 1.014, 0.78 * s], '', 'blade', 0.116);
      hoses(
        [
          [-1.469, 2.191, 0.615 * s], [-1.939, 1.511 + 0.713, 0.637 * s], [-2.145, 1.511 + 0.241, 0.644 * s],
          [-2.242, 1.234, 0.65 * s],
        ],
        2,
      );
    }
    pin('tilt', -2.187, 0.738, 0, 'blade');
    for (let j = 0; j < 8; j++) {
      const z = w * ((2 * j) / 8 - 1), dz = w / 4, u = z + dz;
      const bend = (z) => (curved ? -0.343 * (z / w) ** 4 : 0);
      const segment = (z) => [
        [-2.589 + bend(z), 0.059, z], [-2.309 + bend(z), 0.419, z], [-2.217 + bend(z), 0.942, z],
        [-2.355 + bend(z), 1.493, z], [-2.196 + bend(z), 1.502, z], [-2.075 + bend(z), 0.953, z],
        [-2.132 + bend(z), 0.369, z], [-2.372 + bend(z), 0.067, z],
      ];
      loft([segment(z), segment(u)], paint);
      rod([-2.59 + bend(z), 0.079, z], [-2.59 + bend(u), 0.079, u], 0.061, metal, 5);
      cyl(0.036, 0.075, -2.553 + bend(z), 0.143, z, trim, 'x', 6);
    }
    for (const s of [-1, 1]) {
      profile([[-2.968, 0.064], [-2.39, 0.046], [-2.129, 1.435], [-2.563, 1.48]], 0.065, w * s, paint);
    }
    use(); block(0.502, 0.599, 1.885, 1.604, 1.151, 0, trim); pin('ripper', 1.426, 0.946, 0);
    block(1.121, 0.224, 1.86, 1.986, 0.882, 0, paint);
    for (const n of [-1, 0, 1]) {
      profile(
        [[2.438, 1.41], [2.662, 1.391], [2.592, 0.428], [2.193, 0.123], [2.321, 0.522]], 0.109, 0.683 * n, trim, 0.029,
      );
      if (n) { piston('ripper' + n, [1.568, 1.804, 0.611 * n], [2.451, 0.837, 0.611 * n], '', 'ripper', 0.088); }
    }
  }
  return done();
}

export default createAsset;
