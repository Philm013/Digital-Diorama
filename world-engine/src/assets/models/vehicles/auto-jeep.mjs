// Trail 4x4, an open off-roader.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, blend, line, shade, surface,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#82904d', accent: '#f09923', trim: '#17232e', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#ba9366', lamp: '#e7faff', tail: '#fa3226', mud: '#856140',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  doorState: {
    type: 'choice', label: 'Doors', default: 'Tube doors', options: ['Tube doors', 'Full metal', 'No doors'],
    affects: 'geometry', describe: 'Exposed trail bars or steel panels.',
  },
  roofState: {
    type: 'choice', label: 'Roof', default: 'Bare roll cage', options: ['Bare roll cage', 'Hardtop', 'Soft-top'],
    affects: 'geometry', describe: 'Removable cabin roof.',
  },
  trailArmor: {
    type: 'choice', label: 'Trail equipment', default: 'Steel winch', options: ['Steel winch', 'Snorkel'],
    affects: 'geometry', describe: 'Front winch drum or high air intake.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Beadlock',
    options: ['Beadlock', 'Five star', 'Split spoke', 'Turbine', 'Aero disc'], affects: 'geometry',
    describe: 'Rebuild the beadlock ring, alloy spokes and tire tread lugs.',
  },
  lift: {
    type: 'range', label: 'Suspension lift', default: 0.1, min: 0, max: 0.28, step: 0.02, unit: 'm',
    affects: 'geometry', describe: 'Spring travel and shock length above a stock axle.',
  },
  curvature: {
    type: 'range', label: 'Body curvature', default: 19, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sculpt the bonnet, roof arc, doors and fender blends.',
  },
  roofHeight: {
    type: 'range', label: 'Roof height', default: 1.934, min: 1.814, max: 2.134, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Rebuild headroom, roof crown and glass corners.',
  },
  bodyWidth: {
    type: 'range', label: 'Body width', default: 2.034, min: 1.914, max: 2.194, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Recompute track width, fenders, doors, roof and interior.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 2.513, min: 2.273, max: 2.853, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Reposition wheels and rebuild the passenger cell.',
  },
  rake: {
    type: 'range', label: 'Windshield rake', default: 6, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sweep the A-pillar, windshield crown and roof transition.',
  },
  aero: {
    type: 'choice', label: 'Body profile', default: 'Trail', options: ['Street', 'Trail', 'Overland'],
    affects: 'geometry', describe: 'Rebuild bumpers, rockers, diffuser and trim stance.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 19, min: 17, max: 22, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Rebuild tire sidewall, forged rim and brake scale.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  frontAxle: { axis: 'x', range: [-14, 14], describe: 'Front articulation', motion: 'rotate' },
  rearAxle: { axis: 'x', range: [14, -14], describe: 'Rear articulation', motion: 'rotate' },
  carrier: { axis: 'y', range: [0, -95], describe: 'Swing spare carrier', motion: 'rotate' },
  winch: { axis: 'z', range: [0, 360], describe: 'Wind cable', motion: 'rotate' }, ...rolling,
};
export const detach = [
  'door', 'rightDoor', 'steering', 'frontAxle', 'rearAxle', 'carrier', 'winch', 'roof', 'rollCage',
];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, g, use, pin, add, block, cyl, rod, tube, profile, ring, shell, samples, glass, mark, plate, splatter, seat,
    steer, chassis, done,
  } = bench({ id: 'auto-jeep', COLORWAYS, params, rig }, user);
  const trim = C.trim,
    paint = C.paint,
    black = shade(trim, 0.52),
    b = (p.bodyWidth ?? 2.034) / 2,
    r = 0.424,
    Y = p.lift;
  const wbDelta = (p.wheelbase ?? 2.513) - 2.513, xf = -1.36 - 0.5 * wbDelta, xr = 1.153 + 0.5 * wbDelta;
  const curv = (p.curvature ?? 19) / 100, rakeShift = 0.0028 * ((p.rake ?? 6) - 6), ws = b / 1.017;
  g.userData.footprint = { wheelbase: xr - xf, width: 2 * b }; chassis([xf, xr], b, r, 'offroad', Y);
  const roof = (p.roofHeight ?? 1.934) + Y, h = 1.25 + Y + 0.45 * ((p.roofHeight ?? 1.934) - 1.934), floor = 0.587 + Y;
  const fOff = 0.5 * -wbDelta, rOff = 0.5 * wbDelta;
  block(3.86 + wbDelta, 0.129, 1.61 * ws, -0.043, floor, 0, trim);
  shell(
    [
      [-1.919 + fOff, floor, h - 0.107, 0.722 * ws], [-1.686 + fOff, floor, h - 0.088, 0.781 * ws],
      [-0.743 + fOff, floor, h, 0.793 * ws],
    ],
    paint,
  );
  // A removable cowl and exposed hood hardware.
  const hoodCrown = 0.042 * curv;
  shell(
    [
      [-1.939 + fOff, h - 0.089, h - 0.034, 0.731 * ws, 0.02],
      [-1.621 + fOff, h - 0.083, h + 0.035 + hoodCrown, 0.755 * ws, 0.034],
      [-0.735 + fOff, h - 0.079, h + 0.046 + 0.4 * hoodCrown, 0.783 * ws, 0.038],
    ],
    paint,
  );
  if (p.smoothShading) {
    (
      // Indexed longitudinal patches. Shared edges are functions of the same stations;
      // vertices inside a patch carry curvature, while separate panels keep sharp borders.
      function (cols, rows, point, c, transparent = false) {
        const us = samples('number' === typeof cols ? line(cols) : cols);
        const vs = samples('number' === typeof rows ? line(rows) : rows);
        const pos = [], tri = [], ny = vs.length;
        for (let i = 0; i < us.length; i++) {
          for (let j = 0; j < ny; j++) {
            pos.push(...point(us[i], vs[j]));
            if (i && j) { const p = i * ny + j; tri.push(p - ny - 1, p - 1, p, p - ny - 1, p, p - ny); }
          }
        }
        const geo = surface(pos);
        geo.setIndex(tri); geo.computeVertexNormals(); add(geo, c, transparent);
      }
    )(
      line(18, 0, 1),
      line(14, -1, 1),
      (u, k) => {
        const x = blend(-1.93 + fOff, -0.74 + fOff, u);
        return [x, blend(h - 0.034, h + 0.046, u) + (0.01 + hoodCrown) * (1 - k * k) * sin(PI * u), 0.76 * k * ws];
      },
      paint,
    );
  }
  block(0.094, 0.476, 1.57 * ws, -1.925 + fOff, h - 0.31, 0, paint);
  for (let i = -3; i <= 3; i++) {
    block(0.044, 0.349, 0.079, -1.967 + fOff, h - 0.286, 0.133 * i * ws, black);
    block(0.032, 0.306, 0.016, -1.984 + fOff, h - 0.286, 0.133 * i * ws, trim);
  }
  const d0 = -0.441 + fOff, d1 = 0.61 + rOff;
  for (const s of [-1, 1]) {
    cyl(0.144, 0.061, -1.964 + fOff, h - 0.261, 0.634 * s * ws, black, 'x', 18);
    cyl(0.113, 0.062, -1.983 + fOff, h - 0.261, 0.634 * s * ws, C.lamp, 'x', 18);
    cyl(0.082, 0.047, -2 + fOff, h - 0.261, 0.634 * s * ws, 11781833, 'x', 14);
    block(0.093, 0.113, 0.031, -1.732 + fOff, h - 0.041, 0.788 * s * ws, trim);
    for (const x of [xf, xr]) {
      const pts = [
        [x - 0.599, floor - 0.113], [x - 0.387, floor + 0.276], [x + 0.379, floor + 0.276], [x + 0.587, floor - 0.113],
      ];
      profile(
        [...pts, ...pts .slice() .reverse() .map(([px, py]) => [px, py + 0.094])], 0.365 * ws, 0.883 * s * ws, trim,
      );
      block(0.074, 0.057, 0.11, x - 0.452, floor + 0.277, 1.012 * s * ws, C.accent);
    }
    block(1.207, 0.596, 0.109, 1.224 + rOff, h - 0.306, 0.741 * s * ws, paint);
    block(0.311, 0.606, 0.114, -0.599 + fOff, h - 0.307, 0.733 * s * ws, paint);
    block(1.589 + wbDelta, 0.129, 0.108, 0.072, floor + 0.08, 0.812 * s * ws, paint);
    rod([-0.779 + fOff, floor - 0.061, 0.919 * s * ws], [0.592 + rOff, floor - 0.061, 0.919 * s * ws], 0.046, trim, 8);
    seat(0.4 * fOff - 0.017, floor + 0.108, 0.391 * s * ws, 0.553);
    seat(0.927 + rOff, floor + 0.189, 0.364 * s * ws, 0.596);
    splatter(-0.655 + fOff, 0.594 + rOff, floor + 0.035, 0.87 * s * ws, 0.108);
    if ('No doors' !== p.doorState) {
      pin(1 === s ? 'door' : 'rightDoor', d0, floor, 0.811 * s * ws, '', { ratio: -1 });
      const full = 'Full metal' === p.doorState;
      if (full) {
        profile(
          [[d0 + 0.01, floor + 0.15], [d1, floor + 0.15], [d1, h + 0.014], [d0 + 0.01, h + 0.014]], 0.094,
          0.766 * s * ws, paint,
        );
        glass(
          [d0 - 0.01, h, 0.769 * s * ws], [d1 - 0.025, h, 0.769 * s * ws], [d1 - 0.025, roof - 0.062, 0.752 * s * ws],
          [d0 - 0.02 + rakeShift, roof - 0.062, 0.752 * s * ws], 0.033, trim,
        );
        block(0.24, 0.052, 0.044, d1 - 0.224, h - 0.109, 0.833 * s * ws, trim);
      } else {
        const dm = (d0 + d1) / 2;
        tube(
          [
            [d0 + 0.005, h - 0.03, 0.795 * s * ws], [d0 + 0.17, h - 0.042, 0.795 * s * ws],
            [dm, h - 0.19, 0.795 * s * ws], [d1 - 0.27, h - 0.187, 0.795 * s * ws], [d1, h - 0.081, 0.795 * s * ws],
          ],
          0.033,
          trim,
          8,
        );
        rod([d0 + 0.009, floor + 0.16, 0.793 * s * ws], [d1 - 0.001, h - 0.083, 0.793 * s * ws], 0.032, trim);
      }
      for (const y of [h - 0.05, floor + 0.203]) { block(0.173, 0.074, 0.029, d0 + 0.003, y, 0.841 * s * ws, C.metal); }
      use();
    }
    rod([-0.52 + fOff, h, 0.743 * s * ws], [-0.523 + fOff, h + 0.193, 0.985 * s * ws], 0.021, trim);
    block(0.085, 0.195, 0.165, -0.501 + fOff, h + 0.186, 0.991 * s * ws, trim);
    block(0.016, 0.159, 0.143, -0.452 + fOff, h + 0.186, 0.991 * s * ws, C.metal);
  }
  const wTop = -0.473 + fOff + rakeShift;
  glass(
    [-0.739 + fOff, h, -0.772 * ws], [-0.739 + fOff, h, 0.772 * ws], [wTop, roof - 0.047, 0.748 * ws],
    [wTop, roof - 0.047, -0.748 * ws], 0.06, paint,
  );
  block(0.322, 0.305, 1.39 * ws, -0.629 + fOff, h - 0.16, 0, trim); steer(-0.386 + fOff, h - 0.041, 0.383 * ws);
  pin('rollCage', -0.523 + fOff, h, 0);
  for (const s of [-1, 1]) {
    const z = 0.711 * s * ws;
    tube(
      [
        [wTop - 0.012, roof - 0.077, z], [0.029, roof - 0.067, z], [1.211 + rOff, roof - 0.067, z],
        [1.418 + rOff, roof - 0.134, z], [1.638 + rOff, h, z],
      ],
      0.057,
      trim,
      8,
      11,
    );
    rod([0.592 + rOff, floor, z], [0.592 + rOff, roof - 0.059, z], 0.057, trim, 8);
  }
  for (const x of [wTop + 0.07, 0.587 + rOff, 1.205 + rOff]) {
    rod([x, roof - 0.077, -0.733 * ws], [x, roof - 0.077, 0.733 * ws], 0.053, trim, 8);
  }
  pin('roof', wTop, roof, 0);
  if ('Bare roll cage' !== p.roofState) {
    const rc = 'Soft-top' === p.roofState ? C.interior : trim;
    profile(
      [
        [wTop - 0.05, roof - 0.093], [1.747 + rOff, roof - 0.091], [1.689 + rOff, roof + 0.026 + 0.02 * curv],
        [wTop - 0.03, roof + 0.041 + 0.02 * curv],
      ],
      1.585 * ws,
      0,
      rc,
      0.012,
    );
    for (const s of [-1, 1]) {
      glass(
        [0.586 + rOff, h, 0.767 * s * ws], [1.656 + rOff, h, 0.767 * s * ws],
        [1.648 + rOff, roof - 0.07, 0.767 * s * ws], [0.586 + rOff, roof - 0.07, 0.767 * s * ws], 0.063, rc,
      );
    }
    glass(
      [1.712 + rOff, h, 0.739 * ws], [1.712 + rOff, h, -0.739 * ws], [1.666 + rOff, roof - 0.063, -0.739 * ws],
      [1.666 + rOff, roof - 0.063, 0.739 * ws], 0.066, rc, true,
    );
  }
  if ('Overland' === p.aero) {
    for (const s of [-1, 1]) {
      rod([wTop + 0.05, roof + 0.14, 0.68 * s * ws], [1.32 + rOff, roof + 0.14, 0.68 * s * ws], 0.028, trim, 6);
    }
    for (let i = 0; i < 5; i++) {
      const rx = blend(wTop + 0.05, 1.32 + rOff, i / 4);
      rod([rx, roof + 0.14, -0.68 * ws], [rx, roof + 0.14, 0.68 * ws], 0.022, trim, 6);
    }
    block(0.09, 0.08, 1.22 * ws, wTop + 0.04, roof + 0.16, 0, black);
    block(0.03, 0.048, 1.14 * ws, wTop - 0.008, roof + 0.16, 0, C.lamp);
  }
  use(); block(0.146, 0.595, 1.532 * ws, 1.732 + rOff, h - 0.303, 0, paint);
  for (const s of [-1, 1]) { block(0.087, 0.182, 0.175, 1.812 + rOff, h - 0.233, 0.622 * s * ws, C.tail); }
  block(0.223, 0.192, 1.919 * ws, 1.809 + rOff, floor - 0.086, 0, trim); plate(1.943 + rOff, floor - 0.096);
  pin('carrier', 1.844 + rOff, h - 0.21, -0.664 * ws);
  block(0.102, 0.166, 1.051 * ws, 1.863 + rOff, h - 0.217, -0.181 * ws, trim);
  cyl(r, 0.245, 2.007 + rOff, h - 0.096, 0, C.rubber, 'x', 22);
  cyl(0.478 * r, 0.035, 2.128 + rOff, h - 0.096, 0, C.metal, 'x');
  cyl(0.351 * r, 0.045, 2.146 + rOff, h - 0.096, 0, trim, 'x');
  for (let i = 0; i < 24; i++) {
    block(
      0.268, 0.132, 0.046, 2.007 + rOff, h - 0.096 + r * sin((i * PI) / 12), r * cos((i * PI) / 12), trim, 0, 0,
      (-i * PI) / 12,
    );
  }
  use(); block(0.238, 0.204, 1.948 * ws, -1.985 + fOff, floor - 0.016, 0, trim);
  if ('Steel winch' === p.trailArmor) {
    for (const s of [-1, 1]) {
      block(0.169, 0.203, 0.085, -2.042 + fOff, floor + 0.14, 0.247 * s * ws, black);
      ring(0.067, 0.025, -2.132 + fOff, floor - 0.072, 0.616 * s * ws, C.accent, 'z', 9, 4);
    }
    pin('winch', -2.028 + fOff, floor + 0.166, 0); cyl(0.076, 0.412, -2.036 + fOff, floor + 0.161, 0, C.metal, 'z');
    for (let i = -7; i <= 7; i++) {
      ring(0.075, 0.011, -2.036 + fOff, floor + 0.161, 0.025 * i, shade(C.metal, 0.45), 'z', 10, 4);
    }
    block(0.029, 0.067, 0.09, -2.107 + fOff, floor + 0.155, 0.033, trim);
  } else {
    tube(
      [
        [-1.027 + fOff, h - 0.086, -0.732 * ws], [-0.808 + fOff, h + 0.03, -0.824 * ws],
        [wTop - 0.11, roof, -0.784 * ws], [wTop - 0.23, roof + 0.049, -0.748 * ws],
      ],
      0.066,
      trim,
      8,
      10,
    );
  }
  use(); plate(-2.117 + fOff, floor - 0.03, -1); mark('4X4', -1.046 + fOff, h - 0.132, 0.794 * ws, 0.089, C.metal);
  return done();
}

export default createAsset;
