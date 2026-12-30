// Apex SXS, a side-by-side buggy.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, rolling, poser, night, PI, sin, mix, blend, between, line,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#0eb3cf', accent: '#ff5d1a', trim: '#171d24', metal: '#b8c2ca', rubber: '#16191d', glass: '#2d4a5e',
  interior: '#272d34', lamp: '#eaffff', tail: '#ff2424',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  curvature: {
    type: 'range', label: 'Body curvature', default: 72, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sculpt the composite hood and curved side doors.',
  },
  roofHeight: {
    type: 'range', label: 'Cage height', default: 1.78, min: 1.62, max: 1.96, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Height of the tubular roll cage.',
  },
  bodyWidth: {
    type: 'range', label: 'Track width', default: 1.84, min: 1.66, max: 2.04, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Long-travel suspension stance and body width.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 2.38, min: 2.16, max: 2.66, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Base axle spacing (extended automatically in 4-seat mode).',
  },
  lift: {
    type: 'range', label: 'Suspension lift', default: 0.08, min: 0, max: 0.22, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Long-travel coilover ride height.',
  },
  seating: {
    type: 'choice', label: 'Seating', default: 'Two-seat', options: ['Two-seat', 'Four-seat'], affects: 'geometry',
    describe: 'Compact 2-seat or stretched 4-seat trail frame.',
  },
  windshield: {
    type: 'choice', label: 'Windshield', default: 'Half visor', options: ['Half visor', 'Full glass', 'Open'],
    affects: 'geometry', describe: 'Polycarbonate trail wind deflector.',
  },
  roofPanel: {
    type: 'choice', label: 'Roof panel', default: 'Aluminum', options: ['Aluminum', 'Open cage'], affects: 'geometry',
    describe: 'Stamped aluminum roof with LED lightbar.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Beadlock', options: ['Beadlock', 'Five star', 'Split spoke'],
    affects: 'geometry', describe: 'Off-road rim design.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 16, min: 15, max: 19, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Rim diameter in inches.',
  },
  spareTire: {
    type: 'toggle', label: 'Rear spare', default: true, affects: 'geometry',
    describe: 'Bed-mounted full-size spare wheel.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  frontAxle: { axis: 'x', range: [-15, 15], describe: 'Front articulation', motion: 'rotate' },
  rearAxle: { axis: 'x', range: [15, -15], describe: 'Rear articulation', motion: 'rotate' },
  rearBed: { axis: 'z', range: [0, -38], describe: 'Tilt rear bed', motion: 'rotate' }, ...rolling,
};
export const detach = ['door', 'rightDoor', 'steering', 'frontAxle', 'rearAxle', 'rearBed', 'rollCage'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, g, use, pin, block, cyl, rod, tube, profile, patch, rail, glass, seat, steer, chassis, done } = bench(
    { id: 'offroad-utv', COLORWAYS, params, rig }, user,
  );
  const paint = C.paint, trim = C.trim, metal = C.metal, accent = C.accent;
  const c = (p.curvature ?? 68) / 100, Y = p.lift ?? 0;
  {
    const four = 'Four-seat' === p.seating;
    const wb = p.wheelbase + (four ? 0.68 : 0), xf = -wb / 2, xr = wb / 2;
    const B = 0.5 * p.bodyWidth, r = 0.405, H = p.roofHeight + Y;
    const front = xf - 0.52, aft = xr + 0.54, floor = 0.38 + Y, belt = 1.02 + Y;
    g.userData.footprint = { wheelbase: wb, width: 2 * B }; chassis([xf, xr], B, r, 'offroad', Y + 0.08);
    // Skid-plate tub & sculpted belly
    block(wb + 0.5, 0.08, 1.28 * B, 0, floor, 0, 856600);
    profile(
      [
        [front - 0.06, floor + 0.26], [front + 0.24, floor - 0.04], [front + 0.55, floor - 0.04],
        [front + 0.55, floor + 0.04], [front + 0.26, floor + 0.04], [front + 0.02, floor + 0.3],
      ],
      1.04 * B,
      0,
      metal,
    );
    // Long-travel exposed A-arms & bright coilover shocks
    for (const ax of [xf, xr]) {
      for (const s of [-1, 1]) {
        for (const dy of [-0.06, 0.1]) {
          rod([ax, floor + dy, s * B * 0.36], [ax, r + 0.6 * dy, s * (B - 0.2)], 0.028, trim, 6);
        }
        rod([ax - 0.04, r + 0.04, s * (B - 0.24)], [ax + 0.06, belt - 0.08, s * B * 0.44], 0.03, metal, 6);
        for (let j = 0; j < 7; j++) {
          const q = mix([ax - 0.04, r + 0.06, s * (B - 0.24)], [ax + 0.06, belt - 0.12, s * B * 0.44], j / 6);
          cyl(0.056, 0.016, q[0], q[1], q[2], accent, 'y', 8);
        }
      }
      // Sculpted curved composite nose & hood
    }
    const cowl = xf + 0.42;
    patch(
      line(18, front, cowl),
      line(18, -1, 1),
      (x, k) => {
        const u = between(x, front, cowl), f = 1 - u;
        const w = B * (0.68 - 0.22 * f * f);
        const y = belt - 0.28 * f * f + (0.03 + 0.05 * c) * (1 - k * k) * sin(PI * (0.15 + 0.8 * u)) - 0.08 * k ** 4;
        return [x + 0.08 * f * k * k, y, k * w];
      },
      paint,
    );
    // Aggressive LED blade headlamps & tubular front bumper
    for (const s of [-1, 1]) {
      block(0.06, 0.07, 0.24, front + 0.06, belt - 0.22, s * B * 0.38, 856600, 0, 0.28 * s);
      block(0.03, 0.032, 0.21, front + 0.03, belt - 0.22, s * B * 0.38, C.lamp, 0, 0.28 * s);
      // High-clearance curved fender flares
      for (const ax of [xf, xr]) {
        const fp = [
          [ax - 0.46, belt - 0.24], [ax - 0.26, belt + 0.02], [ax + 0.28, belt + 0.02], [ax + 0.48, belt - 0.24],
        ];
        profile([...fp, ...fp .slice() .reverse() .map(([px, py]) => [px, py + 0.055])], 0.26, s * (B - 0.22), trim);
      }
      // Sculpted side half-doors (rigged)
      const d0 = xf + 0.46, d1 = xr - 0.46;
      pin(1 === s ? 'door' : 'rightDoor', d0, floor + 0.3, s * B * 0.72, '', { ratio: -1 });
      patch(
        line(14, d0, d1),
        line(8, 0, 1),
        (x, v) => {
          const u = between(x, d0, d1);
          const y = blend(floor + 0.06, belt - 0.08 + 0.12 * u, v);
          const z = B * (0.68 + 0.12 * sin(PI * v) + 0.04 * c * sin(PI * u));
          return [x, y, s * z];
        },
        paint,
      );
      rail((u) => [blend(d0, d1, u), belt - 0.06 + 0.12 * u, s * B * 0.7], 0, 1, 0.02, trim, 12);
      block(0.18, 0.04, 0.025, d1 - 0.2, belt - 0.1, s * B * 0.78, accent); use();
      // Bolstered bucket seats + 4-point harnesses
      const rows = four ? [xf + 0.82, xr - 0.78] : [0.08];
      for (const sx of rows) {
        seat(sx, floor + 0.1, s * B * 0.34, 0.44, C.interior);
        for (const hz of [-0.1, 0.1]) {
          rod(
            [sx + 0.18, floor + 0.74, s * B * 0.34 + hz], [sx - 0.06, floor + 0.22, s * B * 0.34 + 0.6 * hz], 0.016,
            accent, 4,
          );
        }
      }
    }
    // Front tubular winch bumper
    tube(
      [
        [front + 0.04, floor + 0.16, -0.44], [front - 0.16, floor + 0.32, -0.36], [front - 0.16, floor + 0.32, 0.36],
        [front + 0.04, floor + 0.16, 0.44],
      ],
      0.032,
      trim,
      8,
      12,
    );
    // Dash & sporty steering wheel
    block(0.32, 0.22, 1.28 * B, cowl + 0.06, belt - 0.12, 0, 856600);
    block(0.02, 0.1, 0.22, cowl + 0.23, belt - 0.02, 0.34 * B, 2849428); steer(cowl + 0.34, belt - 0.02, 0.34 * B);
    // Swept tubular space-frame roll cage
    pin('rollCage', 0, H, 0);
    const aTop = cowl + 0.38, rTop = xr - 0.34, cZ = 0.66 * B;
    for (const s of [-1, 1]) {
      tube(
        [
          [cowl, belt - 0.04, s * B * 0.68], [aTop, H - 0.04, s * cZ], [rTop, H - 0.08, s * cZ],
          [xr + 0.26, belt + 0.02, s * B * 0.64],
        ],
        0.038,
        trim,
        8,
        18,
      );
      rod([0, floor + 0.1, s * B * 0.68], [0, H - 0.05, s * cZ], 0.034, trim, 6);
      if (four) { rod([xr - 0.52, floor + 0.1, s * B * 0.68], [xr - 0.52, H - 0.07, s * cZ], 0.034, trim, 6); }
    }
    for (const xx of [aTop, 0, rTop]) {
      rod([xx, H - 0.05, -cZ], [xx, H - 0.05, cZ], 0.032, trim, 6);
      // Windshield options
    }
    if ('Full glass' === p.windshield) {
      glass(
        [cowl, belt - 0.02, 0.66 * -B], [cowl, belt - 0.02, 0.66 * B], [aTop, H - 0.05, cZ], [aTop, H - 0.05, -cZ],
        0.022, trim,
      );
    } else if ('Half visor' === p.windshield) {
      const hm = mix([cowl, belt - 0.02, 0], [aTop, H - 0.05, 0], 0.45);
      glass(
        [cowl, belt - 0.02, 0.66 * -B], [cowl, belt - 0.02, 0.66 * B], [hm[0], hm[1], cZ], [hm[0], hm[1], -cZ], 0.02,
        trim,
      );
    }
    if ('Aluminum' === p.roofPanel) {
      patch(
        line(12, aTop - 0.04, rTop + 0.04), line(10, -1, 1),
        (x, k) => [x, H - 0.02 - 0.025 * k * k + 0.015 * c * (1 - k * k), k * (cZ + 0.04)], 856600,
      );
      block(0.06, 0.055, 1.75 * cZ, aTop - 0.02, H + 0.01, 0, 856600);
      block(0.02, 0.034, 1.65 * cZ, aTop - 0.05, H + 0.01, 0, C.lamp);
    }
    // Tall flexible whip flag
    tube([[xr + 0.22, belt + 0.05, -cZ], [xr + 0.32, H + 0.55, -cZ], [xr + 0.48, H + 1.1, -cZ]], 0.01, accent, 5, 10);
    block(0.24, 0.14, 0.012, xr + 0.56, H + 1.04, -cZ, accent); use();
    // Rear cargo bed, dual exhaust & angled spare tire
    pin('rearBed', xr - 0.28, belt - 0.18, 0); block(aft - xr + 0.32, 0.26, 1.2 * B, xr + 0.12, belt - 0.12, 0, 856600);
    for (const s of [-1, 1]) {
      block(0.05, 0.08, 0.24, aft - 0.02, belt - 0.06, s * B * 0.42, C.tail);
      cyl(0.042, 0.26, aft - 0.04, belt - 0.24, 0.24 * s, metal, 'x', 12);
    }
    if (p.spareTire) {
      cyl(0.88 * r, 0.24, xr + 0.18, belt + 0.26, 0, C.rubber, 'y', 20);
      cyl(0.46 * r, 0.08, xr + 0.18, belt + 0.36, 0, metal, 'y', 12);
    }
    use();
  }
  return done();
}

export default createAsset;
