// Utility pickup.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, blend, line } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#cea16b', accent: '#414b48', trim: '#17232e', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#795e44', lamp: '#e7faff', tail: '#fa3226', mud: '#735032',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  cabStyle: {
    type: 'choice', label: 'Cab', default: 'Crew cab', options: ['Crew cab', 'Single cab'], affects: 'geometry',
    describe: 'Number of doors and frame length.',
  },
  bedStyle: {
    type: 'choice', label: 'Cargo bed', default: 'Short bed', options: ['Short bed', 'Long bed', 'Dually'],
    affects: 'geometry', describe: 'Bed length, fender extensions and rear axle layout.',
  },
  bedAccessory: {
    type: 'choice', label: 'Bed accessory', default: 'Camper shell', options: ['Camper shell', 'Open bed', 'Toolbox'],
    affects: 'geometry', describe: 'Equipment installed in the cargo bed.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Beadlock',
    options: ['Beadlock', 'Five star', 'Split spoke', 'Turbine', 'Aero disc'], affects: 'geometry',
    describe: 'Rebuild the beadlock ring, alloy spokes and tire tread lugs.',
  },
  lift: {
    type: 'range', label: 'Suspension lift', default: 0.04, min: 0, max: 0.18, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Chassis height relative to the live axles.',
  },
  curvature: {
    type: 'range', label: 'Body curvature', default: 29, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sculpt the bonnet, roof arc, doors and fender blends.',
  },
  roofHeight: {
    type: 'range', label: 'Roof height', default: 1.862, min: 1.742, max: 2.062, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Rebuild headroom, roof crown and glass corners.',
  },
  bodyWidth: {
    type: 'range', label: 'Body width', default: 2, min: 1.88, max: 2.16, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Recompute track width, fenders, doors, roof and interior.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 3.587, min: 3.347, max: 3.927, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Reposition wheels and rebuild the passenger cell.',
  },
  rake: {
    type: 'range', label: 'Windshield rake', default: 37, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sweep the A-pillar, windshield crown and roof transition.',
  },
  aero: {
    type: 'choice', label: 'Body profile', default: 'Work', options: ['Street', 'Sport', 'Work'], affects: 'geometry',
    describe: 'Rebuild bumpers, rockers, diffuser and trim stance.',
  },
  roofState: {
    type: 'choice', label: 'Roof style', default: 'Painted roof',
    options: ['Painted roof', 'Panoramic', 'Sunroof open'], affects: 'geometry',
    describe: 'Rebuild a panoramic glass roof or a framed sunroof aperture.',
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
  rearDoor: { axis: 'y', range: [0, 68], describe: 'Open left rear door', motion: 'rotate' },
  rightRearDoor: { axis: 'y', range: [0, -68], describe: 'Open right rear door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  tailgate: { axis: 'z', range: [0, -95], describe: 'Drop tailgate', motion: 'rotate' },
  mirrors: { axis: 'y', range: [0, 84], describe: 'Fold mirrors', motion: 'rotate' }, ...rolling,
};
export const detach = [
  'door', 'rightDoor', 'rearDoor', 'rightRearDoor', 'steering', 'tailgate', 'mirrors', 'bed', 'roof',
];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, g, use, pin, block, rod, profile, shell, patch, arch, glass, mark, plate, splatter, seat, steer, chassis,
    done,
  } = bench({ id: 'truck-pickup', COLORWAYS, params, rig }, user);
  const crew = 'Crew cab' === p.cabStyle, dually = 'Dually' === p.bedStyle;
  const cab = crew ? 2.31 : 1.439, bed = 'Short bed' === p.bedStyle ? 1.777 : 2.388;
  const delta = (p.wheelbase ?? 3.587) - 3.587;
  const cabLen = cab + 0.42 * delta, bedLen = bed + 0.58 * delta;
  const a = (cabLen + bedLen + 1.676) / 2, f = 1.641 - a, rear = f + cabLen, front = 1.088 - a, ax = a - 1.146;
  const rakeShift = 0.0028 * ((p.rake ?? 37) - 37), curv = (p.curvature ?? 29) / 100;
  const dark = C.trim,
    b = (p.bodyWidth ?? 2) / 2,
    r = 0.402,
    paint = C.paint,
    top = (p.roofHeight ?? 1.862) + p.lift,
    h = 1.234 + p.lift + 0.55 * ((p.roofHeight ?? 1.862) - 1.862),
    low = 0.464 + p.lift;
  g.userData.footprint = { wheelbase: ax - front, width: 2 * b }; chassis([front, ax], b, r, 'offroad', p.lift, dually);
  shell(
    [
      [-a, low + 0.012, h - 0.251, 0.887 * b], [0.081 - a, low, h - 0.175, 0.959 * b],
      [front - 0.525, low, h - 0.103, 0.911 * b], [f, low, h - 0.015, 0.743 * b],
    ],
    paint,
  );
  shell(
    [
      [0.065 - a, h - 0.284, h - 0.122, 0.859 * b], [0.367 - a, h - 0.237, h - 0.059, 0.979 * b],
      [f, h - 0.154, h + 0.028, 0.973 * b],
    ],
    paint,
  );
  block(0.071, 0.476, 1.227 * b, -a, h - 0.452, 0, dark);
  for (let i = 0; i < 5; i++) { block(0.062, 0.032, 1.28 * b, -a - 0.017, h - 0.662 + 0.094 * i, 0, C.metal); }
  block(0.202, 0.155, 1.984 * b, 0.03 - a, low - 0.029, 0, dark); plate(-a - 0.078, low - 0.013, -1);
  block(cabLen, 0.132, 1.779 * b, (rear + f) / 2, low + 0.03, 0, dark);
  for (const s of [-1, 1]) {
    const z = 0.944 * s * b;
    block(0.126, 0.186, 0.298 * b, 0.017 - a, h - 0.32, 0.778 * s * b, dark);
    for (const y of [-0.286, -0.344]) { block(0.135, 0.046, 0.293 * b, 0.009 - a, h + y, 0.778 * s * b, C.lamp); }
    block(0.112, 0.032, 0.299 * b, 0.013 - a, h - 0.409, 0.778 * s * b, 16750614);
    arch(front, r, 1.002 * s * b, r + 0.029, 0.092, 0.171, dark);
    const dz = (dually ? 1.159 : 1.006) * s * b;
    arch(ax, r, dz, r + 0.026, 0.085, dually ? 0.419 : 0.136, dark);
    const door = (x0, x1, first) => {
      const name = first ? (1 === s ? 'door' : 'rightDoor') : 1 === s ? 'rearDoor' : 'rightRearDoor';
      pin(name, x0, low, z, '', { ratio: -1 });
      if (p.smoothShading) {
        patch(
          line(18, 0, 1),
          line(10, 0, 1),
          (u, v) => [
            blend(x0 + 0.009, x1 - 0.009, u), blend(low + 0.052, h - 0.049, v),
            s * (0.992 * b + (0.034 * curv + 0.006) * sin(PI * u) * sin(PI * v)),
          ],
          paint,
        );
      }
      profile(
        [[x0 + 0.007, low + 0.031], [x1 - 0.007, low + 0.031], [x1 - 0.007, h], [x0 + 0.007, h]], 0.097 * b, z, paint,
      );
      block(x1 - x0 - 0.031, 0.058, 0.018 * b, (x1 + x0) / 2, low + 0.154, z + 0.051 * s * b, C.accent);
      glass(
        [x0 + 0.047, h, z], [x1 - 0.039, h, z], [x1 - 0.038, top - 0.076, 0.83 * s * b],
        [x0 + (first ? 0.556 - rakeShift : 0.049), top - 0.076, 0.83 * s * b], 0.043, dark,
      );
      block(0.204, 0.039, 0.027 * b, x1 - 0.198, h - 0.136, 0.996 * s * b, C.metal);
      splatter(x0 + 0.011, x1 - 0.011, low + 0.076, 0.998 * s * b);
      if (first) {
        pin(1 === s ? 'mirrors' : 'otherMirror', x0 + 0.421, h + 0.04, z, name, { drive: 'mirrors', ratio: s });
        rod([x0 + 0.416, h - 0.028, z], [x0 + 0.469, h + 0.114, z + 0.17 * s * b], 0.035, dark);
        block(0.114, 0.184, 0.221 * b, x0 + 0.471, h + 0.127, z + 0.173 * s * b, dark);
        block(0.019, 0.155, 0.175 * b, x0 + 0.525, h + 0.127, z + 0.173 * s * b, C.metal);
      }
      use();
    };
    const splitX = crew ? f + 0.55 * cabLen : rear - 0.044;
    door(f + 0.011, splitX, true);
    if (crew) { door(splitX + 0.002, rear - 0.044, false); }
    seat(f + 0.839, low + 0.147, 0.439 * s * b, 0.576);
    if (crew) { seat(rear - 0.42, low + 0.146, 0.421 * s * b, 0.691); }
    block(cabLen, 0.092, 0.145 * b, (rear + f) / 2, low + 0.032, 0.96 * s * b, dark);
    rod([f, h, 0.965 * s * b], [f + 0.561 - rakeShift, top - 0.055, 0.825 * s * b], 0.057, paint);
    rod([rear - 0.056, h, 0.965 * s * b], [rear - 0.056, top - 0.055, 0.825 * s * b], 0.079, paint);
  }
  block(0.13, 0.729, 1.854 * b, rear - 0.061, low + 0.368, 0, paint);
  block(0.455, 0.281, 1.669 * b, f + 0.146, h - 0.152, 0, dark); steer(f + 0.517, h + 0.017, 0.402);
  glass(
    [f, h, -0.935 * b], [f, h, 0.935 * b], [f + 0.558 - rakeShift, top - 0.062, 0.829 * b],
    [f + 0.558 - rakeShift, top - 0.062, -0.829 * b], 0.032, dark,
  );
  glass(
    [rear, h, 0.902 * b], [rear, h, -0.902 * b], [rear - 0.047, top - 0.062, -0.819 * b],
    [rear - 0.047, top - 0.062, 0.819 * b], 0.047, dark, true,
  );
  pin('roof', f + 0.551, top, 0);
  const rCrown = 0.028 * curv;
  const roofCol = 'Panoramic' === p.roofState ? 1055011 : paint;
  shell(
    [
      [f + 0.53 - rakeShift, top - 0.094, top - 0.023, 0.848 * b, 0.026],
      [f + 0.769 - 0.7 * rakeShift, top - 0.087, top + rCrown, 0.873 * b, 0.031],
      [rear, top - 0.088, top - 0.023, 0.888 * b, 0.025],
    ],
    roofCol,
  );
  if (p.smoothShading) {
    patch(
      line(20, 0, 1),
      line(14, -1, 1),
      (u, k) => {
        const x = blend(0.065 - a, f, u);
        const crown = (0.01 + 0.048 * curv) * (1 - k * k) * sin(PI * (0.1 + 0.8 * u));
        return [x, blend(h - 0.122, h + 0.028, u) + crown, k * b * 0.94];
      },
      paint,
    );
  }
  block(0.058, 0.059, 0.439 * b, rear, top - 0.063, 0, C.tail); use(); pin('bed', rear + 0.037, low, 0);
  const L = a - rear - 0.059, mid = a - L / 2;
  block(L, 0.174, 1.649 * b, mid, low + 0.217, 0, dark);
  block(0.111, 0.486, 1.839 * b, rear + 0.11, h - 0.279, 0, paint);
  for (let j = -6; j <= 6; j++) { block(L, 0.026, 0.036 * b, mid, low + 0.311, 0.12 * j * b, C.accent); }
  for (const s of [-1, 1]) {
    const pts = [[rear + 0.06, low], [rear + 0.06, h], [a, h - 0.032], [a, low]];
    for (let i = 0; i <= 14; i++) {
      pts.push([ax + (r + 0.025) * cos((PI * i) / 14), r + (r + 0.025) * sin((PI * i) / 14)]);
    }
    profile(pts, 0.176, 0.91 * s * b, paint); block(L, 0.039, 0.16 * b, mid, h, 0.907 * s * b, dark);
    block(0.102, 0.334, 0.157 * b, a - 0.027, h - 0.249, 0.909 * s * b, C.tail);
    block(0.108, 0.059, 0.159 * b, a - 0.029, h - 0.311, 0.909 * s * b, C.lamp);
  }
  if ('Camper shell' === p.bedAccessory) {
    shell(
      [
        [rear + 0.059, top - 0.169, top - 0.036, 0.878 * b], [rear + 0.349, top - 0.14, top, 0.909 * b],
        [a, top - 0.148, top - 0.058, 0.891 * b, 0.041],
      ],
      paint,
    );
    for (const s of [-1, 1]) {
      glass(
        [rear + 0.112, h, 0.903 * s * b], [a - 0.016, h, 0.903 * s * b], [a - 0.112, top - 0.121, 0.839 * s * b],
        [rear + 0.098, top - 0.121, 0.839 * s * b], 0.083, paint,
      );
    }
    glass(
      [a, h, 0.888 * b], [a, h, -0.888 * b], [a - 0.061, top - 0.133, -0.841 * b], [a - 0.061, top - 0.133, 0.841 * b],
      0.044, dark, true,
    );
  } else if ('Toolbox' === p.bedAccessory) {
    block(0.53, 0.484, 1.634 * b, rear + 0.363, h - 0.119, 0, C.metal);
    block(0.56, 0.061, 1.958 * b, rear + 0.364, h + 0.139, 0, C.metal);
  }
  if ('Sport' === p.aero) {
    block(0.22, 0.05, 2.02 * b, -a - 0.01, low - 0.08, 0, C.accent);
    for (const s of [-1, 1]) {
      rod([rear + 0.08, h + 0.04, 0.88 * s * b], [rear + 0.62, top - 0.08, 0.78 * s * b], 0.038, dark, 8);
    }
  } else if ('Work' === p.aero) {
    for (const s of [-1, 1]) {
      rod([-a - 0.12, low + 0.02, 0.55 * s * b], [-a - 0.12, h - 0.24, 0.55 * s * b], 0.036, dark, 8);
    }
    rod([-a - 0.12, h - 0.24, -0.6 * b], [-a - 0.12, h - 0.24, 0.6 * b], 0.036, dark, 8);
  }
  pin('tailgate', a - 0.058, low + 0.31, 0, 'bed'); block(0.117, 0.484, 1.639 * b, a - 0.051, h - 0.228, 0, paint);
  block(0.05, 0.072, 0.286, a + 0.014, h - 0.095, 0, dark);
  mark('4X4', a + 0.016, h - 0.285, -0.536 * b, 0.086, C.metal, PI / 2); use();
  block(0.18, 0.19, 1.99 * b, a - 0.019, low + 0.036, 0, C.metal); plate(a + 0.071, low + 0.047);
  return done();
}

export default createAsset;
