// Full-size SUV.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, mix, blend, line, shade,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#2e5864', accent: '#dde2e5', trim: '#17232e', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#b7916c', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  sizeClass: {
    type: 'choice', label: 'Size class', default: 'Full-size extended', options: ['Full-size extended', 'Mid-size'],
    affects: 'geometry', describe: 'Changes base cabin length, third row spacing and rear overhang.',
  },
  accessories: {
    type: 'choice', label: 'Accessories', default: 'Roof crossbars',
    options: ['Roof crossbars', 'Running boards', 'Chrome grille'], affects: 'geometry',
    describe: 'Touring trim and luggage equipment.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Split spoke',
    options: ['Split spoke', 'Turbine', 'Five star', 'Aero disc', 'Beadlock'], affects: 'geometry',
    describe: 'Rebuild the forged rim, alloy blades, beadlock ring and brake clearance.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 19, min: 16, max: 22, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Rim diameter in inches. Rebuilds tire sidewalls, brake disks and spokes.',
  },
  curvature: {
    type: 'range', label: 'Body curvature', default: 43, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sculpt the bonnet, roof arc, doors and fender blends.',
  },
  roofHeight: {
    type: 'range', label: 'Roof height', default: 1.831, min: 1.711, max: 2.031, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Rebuild headroom, roof crown and glass corners.',
  },
  bodyWidth: {
    type: 'range', label: 'Body width', default: 2.01, min: 1.89, max: 2.17, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Recompute track width, fenders, doors, roof and interior.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 2.928, min: 2.688, max: 3.268, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Reposition wheels and rebuild the passenger cell.',
  },
  rake: {
    type: 'range', label: 'Windshield rake', default: 49, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sweep the A-pillar, windshield crown and roof transition.',
  },
  aero: {
    type: 'choice', label: 'Body profile', default: 'Street', options: ['Street', 'Sport', 'Trail'],
    affects: 'geometry', describe: 'Rebuild bumpers, rockers, diffuser and trim stance.',
  },
  roofState: {
    type: 'choice', label: 'Roof style', default: 'Painted roof',
    options: ['Painted roof', 'Panoramic', 'Sunroof open'], affects: 'geometry',
    describe: 'Rebuild a panoramic glass roof or a framed sunroof aperture.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  rearDoor: { axis: 'y', range: [0, 68], describe: 'Open left rear door', motion: 'rotate' },
  rightRearDoor: { axis: 'y', range: [0, -68], describe: 'Open right rear door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  liftgate: { axis: 'z', range: [0, 98], describe: 'Raise power liftgate', motion: 'rotate' },
  thirdRow: { axis: 'z', range: [0, 94], describe: 'Fold third row', motion: 'rotate' }, ...rolling,
};
export const detach = [
  'door', 'rightDoor', 'rearDoor', 'rightRearDoor', 'steering', 'liftgate', 'thirdRow', 'hood', 'roof',
];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, g, use, pin, block, cyl, rod, profile, oval, quad, loft, shell, patch, arch, glass, mark, plate, seat, steer,
    chassis, done,
  } = bench({ id: 'auto-suv', COLORWAYS, params, rig }, user);
  const large = 'Full-size extended' === p.sizeClass;
  const hot = 'Track' === p.aero || 'Sport' === p.aero || 'Sport-tuned' === p.trimLevel;
  const roofStyle = p.roofState ?? p.roofStyle;
  const sun = 'Sunroof open' === roofStyle;
  const bright = 'Chrome grille' === p.accessories;
  const [l0, b0, r, H0, h0, nose0, back0, frontGlass0, pillar0, ridge0, backGlass0] = [
    large ? 5.43 : 5.01, 1.005, 0.405, 1.831, 1.235, -1.539, large ? 1.63 : 1.39, -1.194, -0.519, large ? 2.136 : 1.94,
    large ? 2.51 : 2.302,
  ];
  const stockWheelbase = back0 - nose0;
  const delta = (p.wheelbase ?? stockWheelbase) - stockWheelbase;
  const l = l0 + delta, b = (p.bodyWidth ?? 2 * b0) / 2, H = p.roofHeight ?? H0;
  const nose = nose0 - 0.5 * delta, back = back0 + 0.5 * delta;
  const rakeDelta = 0.0032 * ((p.rake ?? 49) - 49);
  const frontGlass = frontGlass0 - 0.21 * delta - 0.78 * rakeDelta;
  const pillar = pillar0 + 0.16 * delta - rakeDelta;
  const ridge = ridge0 + 0.25 * delta - 0.35 * rakeDelta;
  const backGlass = backGlass0 + 0.43 * delta;
  const h = h0 + 0.64 * (H - H0);
  const paint = C.paint, trim = C.trim, dark = shade(trim, 0.55), a = l / 2;
  const glassW = b - 0.159, bottom = 0.63 * r, archR = r + 0.041, upper = H - 0.076;
  const curv = (p.curvature ?? 54) / 100;
  g.userData.footprint = { wheelbase: back - nose, width: 2 * b };
  const wheelStyle = p.wheels ? 'alloy' : 'Steel hubcaps' === p.wheelDesign ? 'hubcap' : 'alloy';
  chassis([nose, back], b, r, wheelStyle);
  // The chassis tub, fenders and four doors leave the greenhouse and wheel wells open.
  block(l - 0.41, 0.108, 1.5 * b, -0.009, bottom + 0.043, 0, trim);
  block(back - nose - 0.28, 0.09, 1.91 * b, (nose + back) / 2, bottom + 0.08, 0, dark); pin('hood', frontGlass, h, 0);
  const bonnet = [
    [0.009 - a, 1.066 - 0.111, 1.066, b * (0.75 + 0.05 * (1 - curv))], [0.107 - a, 0.924, 1.109, 0.902 * b],
    [0.305 - a, 1.066 - 0.126, 1.066 + 0.102, 0.984 * b], [nose - 0.155, h - 0.214, h - 0.029, b + 0.017],
    [frontGlass, h - 0.159, h + 0.025, b - 0.028],
  ];
  // Compound shoulder curves taper into the nose and rise above both wheel arches.
  const shoulder = ([x, y1, y2, w], i, s) => {
    const hump = sin((PI * i) / (bonnet.length - 1)) * (0.018 + 0.038 * curv);
    const dome = (0.008 + 0.042 * curv) * sin((PI * i) / (bonnet.length - 1));
    return [
      [x, y1, 0.94 * w * s], [x, y2 - 0.084, w * s], [x, y2 - 0.037, 0.963 * w * s], [x, y2 + hump, 0.857 * w * s],
      [x, y2 - 0.011 + 0.6 * dome, 0.621 * w * s], [x, y2 + dome, 0.354 * w * s],
    ];
  };
  loft(bonnet.map((station, i) => [...shoulder(station, i, 1), ...shoulder(station, i, -1).reverse()]), paint);
  if (p.smoothShading) {
    const bonnetSkin = (u, k) => {
      const x = blend(bonnet[0][0], bonnet[bonnet.length - 1][0], u);
      let i = 0;
      for (; i < bonnet.length - 2 && x > bonnet[i + 1][0];) { i++; }
      const r0 = bonnet[i], r1 = bonnet[i + 1], t = (x - r0[0]) / (r1[0] - r0[0]);
      const edge = blend(r0[2], r1[2], t), span = 0.96 * blend(r0[3], r1[3], t);
      const crown = (0.012 + 0.055 * curv) * (1 - k * k) * sin(PI * (0.12 + 0.76 * u)) + 0.008;
      return [x, edge + crown, span * k];
    };
    patch(line(24, 0, 1), line(18, -1, 1), bonnetSkin, paint);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < bonnet.length - 1; i++) {
      const u = bonnet[i], v = bonnet[i + 1];
      rod([u[0], u[2] - 0.01, s * u[3] * 0.62], [v[0], v[2] - 0.01, s * v[3] * 0.62], 0.0034, shade(paint, 0.412), 4);
    }
    if (hot) {
      for (let k = 0; k < 4; k++) {
        block(0.023, 0.017, 0.184, nose + 0.032 * k, h - 0.019 + 0.004 * k, 0.438 * s, trim, 0.119);
      }
    }
  }
  use();
  const f0 = nose + archR + 0.025, d2 = back - archR - 0.026, d1 = blend(f0, d2, 0.56);
  const t1 = d1 + 0.015, t2 = ridge - 0.65, split = d1;
  for (const s of [-1, 1]) {
    const bodyZ = (b - 0.082) * s;
    function fender(cx, first, last, top0, top1) {
      const pts = [
        [first, bottom], [first, top0], [cx - 0.13, h - 0.066], [last, top1], [last, bottom], [cx + archR, bottom],
      ];
      for (let i = 0; i <= 14; i++) { pts.push([cx + archR * cos((i * PI) / 14), r + archR * sin((i * PI) / 14)]); }
      pts.push([cx - archR, bottom]); profile(pts, 0.153, bodyZ, paint);
      arch(cx, r, s * (b - 0.011), archR - 0.003, 0.061, 0.075, trim);
      arch(cx, r, s * (b - 0.093), archR - 0.019, 0.02, 0.109, dark);
    }
    fender(nose, 0.279 - a, f0, 1.066 - 0.019, h - 0.068); fender(back, d2, a - 0.148, h - 0.034, 1.079);
    const glassZ = s * (b - 0.071), rz = s * glassW;
    const lowerZ = s * (b - 0.039);
    function carDoor(name, x0, x1, w0, w1, u0, u1, isFront) {
      pin(name, x0, 0.8 * h, lowerZ, '', { ratio: -1 });
      const x = x0 + 0.007, y = x1 - 0.007;
      if (p.smoothShading) {
        const crown = 0.008 + 0.034 * curv;
        patch(
          line(18, 0, 1),
          line(10, 0, 1),
          (u, v) => [
            blend(x, y, u), blend(bottom + 0.045, h - 0.078, v), s * (b - 0.002 + crown * sin(PI * u) * sin(PI * v)),
          ],
          paint,
        );
      }
      loft(
        [x, y].map((xx) => [
          [xx, bottom + 0.035, s * (b - 0.117)], [xx, bottom + 0.043, lowerZ], [xx, 0.606 * h, s * (b - 0.007)],
          [xx, h - 0.129, s * (b + 0.001)], [xx, h - 0.015, glassZ], [xx, h - 0.004, s * (b - 0.129)],
        ]),
        paint,
      );
      profile(
        [[x0 + 0.006, bottom + 0.08], [x1 - 0.006, bottom + 0.08], [x1 - 0.006, h - 0.069], [x0 + 0.006, h - 0.069]],
        0.037, s * (b - 0.135), trim,
      );
      rod(
        [x + 0.002, h - 0.126, s * (b + 0.002)], [y - 0.002, h - 0.126, s * (b + 0.002)], 0.006, shade(paint, 1.28), 4,
      );
      const pull = y - 0.164;
      block(0.161, 0.034, 0.022, pull, h - 0.154, s * (b + 0.008), bright ? C.metal : C.accent);
      block(0.114, 0.017, 0.013, pull, h - 0.174, s * b, trim);
      glass([w0, h, glassZ], [w1, h, glassZ], [u1, upper, rz], [u0, upper, rz], 0.023, dark);
      rod([w0, h - 0.019, glassZ], [w1, h - 0.019, glassZ], 0.014, bright ? C.metal : trim, 5);
      rod([w1, h, glassZ], [u1, upper, rz], 0.048, trim);
      if (isFront) {
        rod([w0 + 0.245, h - 0.023, glassZ], [w0 + 0.324, h + 0.081, s * (b + 0.056)], 0.031, trim);
        oval(0.172, 0.114, 0.241, w0 + 0.314, h + 0.104, s * (b + 0.091), hot ? trim : paint, 1);
        oval(0.04, 0.078, 0.184, w0 + 0.377, h + 0.099, s * (b + 0.086), C.metal);
      }
      use();
    }
    carDoor(
      1 === s ? 'door' : 'rightDoor', f0, split, frontGlass + 0.037, d1 - 0.016, pillar + 0.034, t1 - 0.018, true,
    );
    carDoor(1 === s ? 'rearDoor' : 'rightRearDoor', d1, d2, d1 + 0.027, back - 0.11, t1 + 0.036, t2, false);
    rod([frontGlass - 0.018, h - 0.012, glassZ], [pillar, upper + 0.027, rz], 0.057, paint, 6);
    const q0 = back - 0.11, q1 = t2;
    glass([q0, h, glassZ], [backGlass - 0.124, h, glassZ], [ridge - 0.045, upper, rz], [q1, upper, rz], 0.03, trim);
    quad(
      [backGlass - 0.18, h, glassZ], [backGlass, h, glassZ], [ridge + 0.008, upper + 0.028, rz],
      [ridge - 0.099, upper + 0.021, rz], paint,
    );
    rod([backGlass - 0.042, h - 0.026, glassZ], [ridge - 0.006, upper + 0.013, rz], 0.082, paint, 6);
    rod([pillar, upper + 0.007, rz], [ridge, upper + 0.007, rz], 0.038, paint);
    block(d2 - f0 + 0.09, 0.091, 0.133, (d2 + f0) / 2, bottom + 0.016, s * (b - 0.057), trim);
    if (hot) { block(d2 - f0, 0.031, 0.15, (d2 + f0) / 2, bottom - 0.018, s * (b - 0.044), shade(trim, 0.45)); }
    if ('Running boards' === p.accessories) { block(d2 - f0, 0.09, 0.23, 0.02, bottom - 0.018, s * b, C.metal); }
    seat(0.05, bottom + 0.14, 0.391 * s, 0.508);
    seat(0.876, bottom + 0.145, 0.396 * s, 0.56);
    cyl(0.057, 0.164, a - 0.025, bottom + 0.062, s * b * 0.624, C.metal, 'x', 12);
    cyl(0.043, 0.17, a - 0.021, bottom + 0.062, s * b * 0.624, dark, 'x', 12);
  }
  block(0.355, 0.199, 1.74 * b, frontGlass + 0.106, h - 0.132, 0, trim);
  block(0.149, 0.174, 0.337, frontGlass + 0.27, h - 0.047, 0, C.trim);
  block(0.019, 0.12, 0.3, frontGlass + 0.348, h - 0.047, 0, 1856359);
  block(0.725, 0.205, 0.207, -0.084, bottom + 0.161, 0, C.accent); steer(-0.457, h - 0.084, 0.429);
  glass(
    [frontGlass, h + 0.021, 0.071 - b], [frontGlass, h + 0.021, b - 0.071], [pillar, upper, glassW],
    [pillar, upper, -glassW], 0.033, dark,
  );
  for (const s of [-1, 1]) {
    rod([frontGlass + 0.008, h + 0.044, 0.116 * s], [frontGlass + 0.049, h + 0.062, 0.672 * s], 0.009, trim, 5);
  }
  pin('roof', 0, H, 0);
  if (sun) {
    for (const s of [-1, 1]) {
      block(ridge - pillar, 0.058, 0.16, (ridge + pillar) / 2, upper + 0.039, (glassW - 0.068) * s, paint);
    }
    block(0.26, 0.058, 2 * glassW, pillar + 0.13, upper + 0.039, 0, paint);
    block(0.34, 0.058, 2 * glassW, ridge - 0.17, upper + 0.039, 0, paint);
    if (ridge - pillar > 0.9) {
      const left = pillar + 0.26, right = ridge - 0.34, edge = glassW - 0.14;
      for (const xx of [left, right]) { rod([xx, H - 0.01, -edge], [xx, H - 0.01, edge], 0.016, trim, 6); }
      for (const side of [-1, 1]) {
        rod([left, H - 0.01, side * edge], [right, H - 0.01, side * edge], 0.016, trim, 6);
      }
    }
  } else if ('Panoramic' === roofStyle) {
    const roofCol = 1055011;
    shell(
      [
        [pillar - 0.017, upper - 0.007, H - 0.036, glassW, 0.017],
        [pillar + 0.165, upper - 0.002, H, glassW + 0.021, 0.027],
        [ridge - 0.138, upper - 0.002, H - 0.003, glassW + 0.022, 0.028],
        [ridge + 0.035, upper - 0.012, H - 0.041, glassW, 0.016],
      ],
      roofCol,
    );
    for (const side of [-1, 1]) {
      rod(
        [pillar + 0.04, H - 0.012, side * (glassW - 0.02)], [ridge - 0.04, H - 0.012, side * (glassW - 0.02)], 0.028,
        paint, 6,
      );
    }
  } else {
    const rCrown = 0.024 * curv;
    shell(
      [
        [pillar - 0.017, upper - 0.007, H - 0.036, glassW, 0.017],
        [pillar + 0.165, upper - 0.002, H + rCrown, glassW + 0.021, 0.027],
        [ridge - 0.138, upper - 0.002, H + rCrown - 0.003, glassW + 0.022, 0.028],
        [ridge + 0.035, upper - 0.012, H - 0.041, glassW, 0.016],
      ],
      hot ? trim : paint,
    );
  }
  if ('Roof crossbars' === p.accessories) {
    for (const s of [-1, 1]) {
      rod([pillar + 0.319, H + 0.026, 0.597 * s], [ridge - 0.169, H + 0.026, 0.597 * s], 0.034, trim);
      block(0.064, 0.053, 1.48, (ridge + pillar) / 2 + 0.445 * s, H + 0.065, 0, C.metal);
    }
  }
  use();
  pin('thirdRow', back + 0.121, 0.673, 0);
  for (const s of [-1, 1]) { seat(back + 0.074, 0.586, 0.41 * s, 0.69); }
  use();
  pin('liftgate', ridge, upper, 0);
  glass(
    [backGlass, h + 0.004, b - 0.07], [backGlass, h + 0.004, 0.07 - b], [ridge, upper, -glassW], [ridge, upper, glassW],
    0.044, trim, true,
  );
  block(0.203, 0.064, 1.609 * b, ridge + 0.086, upper + 0.051, 0, C.accent);
  block(0.039, 0.018, 0.782, ridge + 0.19, upper + 0.05, 0, C.tail);
  const lip = hot ? 0.035 : 0.018;
  shell(
    [
      [backGlass - 0.042, h - 0.155, h + 0.015, b - 0.086, 0.026],
      [a - 0.173, 1.126 - 0.17, 1.126 + lip, b - 0.012, 0.046], [a, 1.126 - 0.166, 1.126, b - 0.095, 0.04],
    ],
    paint,
  );
  use();
  shell(
    [
      [-a - 0.022, bottom + 0.038, 1.066 - 0.055, 0.822 * b, 0.051],
      [0.055 - a, bottom + 0.013, 1.038, 0.909 * b, 0.064], [0.181 - a, bottom, 1.07, 0.97 * b, 0.069],
      [0.322 - a, bottom, 1.087, b, 0.073],
    ],
    paint,
  );
  shell(
    [[a - 0.262, bottom, bottom + 0.208, b - 0.022, 0.032], [a, bottom + 0.029, bottom + 0.215, b - 0.061, 0.036]],
    trim,
  );
  use('liftgate');
  const tailBase = bottom + 0.218;
  shell(
    [
      [a - 0.257, tailBase, 1.126 - 0.128, b - 0.021, 0.04], [a - 0.137, tailBase, 1.037, b - 0.009, 0.06],
      [a, tailBase + 0.028, 1.126 - 0.126, b - 0.08, 0.05],
    ],
    paint,
  );
  block(0.037, 0.154262, 1.594, a - 0.004, 1.011, 0, trim); plate(a + 0.008, 0.825);
  mark('4X4', a + 0.019, 1.126 - 0.235, -0.62, 0.061, C.metal, PI / 2);
  for (const s of [-1, 1]) {
    use('liftgate'); block(0.052, 0.074, 0.497, a - 0.006, 1.019, 0.549 * s, C.tail);
    block(0.25, 0.055, 0.077, a - 0.128, 1.126 - 0.108, 0.833 * s, C.tail, 0, 0.306 * s);
    block(0.051, 0.026, 0.257, a - 0.004, 1.126 - 0.114, 0.486 * s, 16742738); use();
    if (!p.popUps) {
      const hi = 1.034;
      const lens = [
        [-a - 0.027, hi - 0.094, 0.483 * b], [-a - 0.031, hi - 0.061, 0.786 * b], [0.077 - a, hi - 0.012, 0.923 * b],
        [0.319 - a, hi + 0.079, 0.996 * b],
      ];
      const points = lens.map(([x, y, z]) => [x, y, s * z]);
      const band = points.map(([x, y, z], i) => [
        x + 0.011, y + (0 === i ? 0.061 : 1 === i ? 0.075 : 2 === i ? 0.071 : 0.057), z,
      ]);
      loft(
        points.map(([x, y, z], i) => [
          points[i], band[i], [x + 0.067, band[i][1] - 0.023, 0.924 * z], [x + 0.073, y - 0.034, 0.861 * z],
        ]),
        trim,
      );
      for (let i = 1; i < 4; i++) {
        const line = (t) => mix(points[t], band[t], 0.669);
        rod(line(i - 1), line(i), 0.012, C.lamp, 5);
      }
      for (let k = 0; k < 3; k++) {
        const t = 0.53 + 0.097 * k;
        cyl(0.013, 0.014, -a - 0.029, hi - 0.063 + 0.102 * (t - 0.63), s * b * t, C.lamp, 'x', 7);
      }
      block(0.039, 0.18, 0.064, -a - 0.027, hi - 0.155, 0.776 * s, C.lamp);
    }
    block(0.051, 0.149, 0.203, -a - 0.015, bottom + 0.135, 0.641 * s, dark);
    for (let k = 0; k < 3; k++) { block(0.05, 0.012, 0.189, -a - 0.029, bottom + 0.085 + 0.047 * k, 0.641 * s, trim); }
  }
  if (p.popUps) {
    pin('headlights', 0.513 - a, 1.181, 0);
    for (const s of [-1, 1]) {
      block(0.345, 0.1, 0.306, 0.326 - a, 1.122, 0.563 * s, paint, 0.272);
      block(0.017, 0.076, 0.244, 0.146 - a, 1.078, 0.563 * s, C.lamp, 0.21);
    }
    use();
  }
  const grilleH = 1.066 - bottom - 0.115;
  block(0.059, grilleH, 0.833, -a - 0.012, bottom + 0.059 + grilleH / 2, 0, dark);
  for (let k = 0; k < 6; k++) {
    block(0.065, 0.013, 0.796, -a - 0.023, bottom + 0.071 + (grilleH * k) / 6, 0, bright ? C.metal : trim);
  }
  for (const s of [-1, 1]) {
    rod([-a - 0.039, bottom + 0.091, 0.413 * s], [-a - 0.039, 1.002, 0.423 * s], 0.014, C.metal, 5);
  }
  block(0.206, 0.068, 1.816 * b, 0.038 - a, bottom + 0.006, 0, trim);
  if (hot) { block(0.22, 0.026, 1.895 * b, -a - 0.02, bottom - 0.017, 0, C.accent); }
  block(0.153, 0.114, 1.786 * b, a - 0.048, bottom + 0.061, 0, trim);
  cyl(0.062, 0.029, -a - 0.044, 0.918, 0, C.metal, 'x', 8); cyl(0.041, 0.032, -a - 0.049, 0.918, 0, trim, 'x', 8);
  if (!hot) { plate(-a - 0.048, bottom + 0.164, -1); }
  return done();
}

export default createAsset;
