// Ridge Quad, an all-terrain vehicle.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, sin, mix, between, line } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#e04622', accent: '#f5b82e', trim: '#1a2026', metal: '#b8c0c6', rubber: '#171a1e', glass: '#2d4a5e',
  interior: '#2b2d32', lamp: '#fff7e0', tail: '#ff2424',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  curvature: {
    type: 'range', label: 'Fender curve', default: 68, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sculpt the swept mud-guard fenders and nose cowling.',
  },
  bodyWidth: {
    type: 'range', label: 'Track width', default: 1.24, min: 1.12, max: 1.38, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Width across the four knobby tires.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 1.32, min: 1.18, max: 1.48, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Distance between front and rear axles.',
  },
  lift: {
    type: 'range', label: 'Suspension lift', default: 0.04, min: 0, max: 0.16, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Ground clearance and coilover travel.',
  },
  cargo: {
    type: 'choice', label: 'Cargo setup', default: 'Expedition box',
    options: ['Expedition box', 'Utility racks', 'Sport stripped'], affects: 'geometry',
    describe: 'Tubular racks, rear dry-box and rolled bedroll.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Beadlock', options: ['Beadlock', 'Five star', 'Split spoke'],
    affects: 'geometry', describe: 'ATV rim pattern.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 14, min: 12, max: 16, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Rim diameter in inches.',
  },
  handGuards: {
    type: 'toggle', label: 'Hand guards', default: true, affects: 'geometry',
    describe: 'Brush guards around the handlebar grips.',
  },
  winch: {
    type: 'toggle', label: 'Front winch', default: true, affects: 'geometry',
    describe: 'Bumper-mounted recovery winch.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  handlebars: { axis: 'y', range: [-34, 34], describe: 'Steer handlebars', motion: 'rotate', driver: 'steer' },
  frontAxle: { axis: 'x', range: [-12, 12], describe: 'Front flex', motion: 'rotate' },
  rearAxle: { axis: 'x', range: [12, -12], describe: 'Rear flex', motion: 'rotate' }, ...rolling,
};
export const detach = ['handlebars', 'frontAxle', 'rearAxle', 'saddle', 'racks'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, g, use, pin, block, cyl, rod, tube, profile, oval, patch, pod, wheel, done } = bench(
    { id: 'offroad-atv', COLORWAYS, params, rig }, user,
  );
  const paint = C.paint, trim = C.trim, metal = C.metal, accent = C.accent;
  const c = (p.curvature ?? 68) / 100, Y = p.lift ?? 0;
  {
    const wb = p.wheelbase, xf = -wb / 2, xr = wb / 2;
    const B = 0.5 * p.bodyWidth, r = 0.31, floor = 0.32 + Y, bodyY = 0.76 + Y;
    const front = xf - 0.38, aft = xr + 0.36;
    g.userData.footprint = { wheelbase: wb, width: 2 * B };
    // Tubular steel frame, engine & skid plate
    block(wb + 0.22, 0.14, 0.72 * B, 0, floor + 0.06, 0, trim);
    block(0.56, 0.32, 0.68 * B, 0.02, floor + 0.26, 0, 3423042); cyl(0.13, 0.46, 0.06, floor + 0.24, 0, metal, 'z', 12);
    profile(
      [
        [front + 0.04, floor + 0.18], [front + 0.24, floor - 0.02], [aft - 0.22, floor - 0.02],
        [aft - 0.04, floor + 0.16], [aft - 0.08, floor + 0.2], [front + 0.08, floor + 0.22],
      ],
      0.68 * B,
      0,
      metal,
    );
    // Independent suspension & 4 wide knobby tires
    for (const [ax, isFront] of [[xf, true], [xr, false]]) {
      const axleName = isFront ? 'frontAxle' : 'rearAxle';
      pin(axleName, ax, r, 0); cyl(0.04, 1.4 * B, ax, r, 0, trim, 'z', 8);
      for (const s of [-1, 1]) {
        const wz = s * (B - 0.12);
        for (const dy of [-0.04, 0.08]) {
          rod([ax, floor + 0.08 + dy, s * B * 0.3], [ax, r + 0.6 * dy, wz], 0.022, trim, 6);
        }
        rod([ax, r + 0.04, s * (B - 0.22)], [ax, bodyY - 0.08, s * B * 0.34], 0.022, metal, 6);
        for (let j = 0; j < 5; j++) {
          const q = mix([ax, r + 0.06, s * (B - 0.22)], [ax, bodyY - 0.1, s * B * 0.34], j / 4);
          cyl(0.042, 0.014, q[0], q[1], q[2], accent, 'y', 7);
        }
        if (isFront) { pin(1 === s ? 'steerL' : 'steerR', ax, r, wz, axleName, { drive: 'handlebars', ratio: 1 }); }
        wheel(ax, r, wz, r, 0.24, 'offroad', s); use(axleName);
      }
      use();
    }
    // Sculpted continuous curved bodywork & swept fenders
    patch(
      line(22, front, aft),
      line(18, -1, 1),
      (x, k) => {
        const u = between(x, front, aft);
        const waist = 1 - 0.28 * Math.exp(-(((u - 0.52) / 0.18) ** 2));
        const w = 0.94 * B * waist * (0.76 + 0.24 * sin(PI * (0.08 + 0.84 * u)));
        const arch = Math.exp(-(((x - xf) / 0.34) ** 2)) + Math.exp(-(((x - xr) / 0.34) ** 2));
        const y =
          bodyY +
          0.14 * arch * (0.6 + 0.4 * c) -
          0.14 * k ** 4 * (1 - 0.3 * arch) +
          0.08 * Math.exp(-(((u - 0.32) / 0.14) ** 2)) * (1 - k * k);
        return [x, y, k * w];
      },
      paint,
    );
    // Floorboards / footwells
    for (const s of [-1, 1]) {
      block(wb - 0.48, 0.04, 0.22, 0, floor + 0.08, s * (B - 0.22), 856600);
      // Twin aggressive LED projector headlamps
      block(0.06, 0.09, 0.18, front + 0.06, bodyY - 0.04, 0.24 * s, 856600, 0, 0.22 * s);
      block(0.03, 0.045, 0.15, front + 0.03, bodyY - 0.04, 0.24 * s, C.lamp, 0, 0.22 * s);
      // Rear tail lamps
      block(0.04, 0.06, 0.14, aft - 0.02, bodyY + 0.04, 0.24 * s, C.tail);
    }
    // Sculpted fuel tank & contoured stepped saddle
    pin('saddle', 0.1, bodyY + 0.16, 0);
    pod(
      [[xf + 0.12, bodyY + 0.14, 0.1, 0.18], [xf + 0.42, bodyY + 0.2, 0.13, 0.22], [0.02, bodyY + 0.14, 0.09, 0.16]],
      paint, 14, 0.72,
    );
    pod(
      [[-0.08, bodyY + 0.16, 0.07, 0.13], [0.22, bodyY + 0.14, 0.08, 0.18], [xr + 0.08, bodyY + 0.18, 0.08, 0.16]],
      C.interior, 14, 0.68,
    );
    use();
    // Handlebars (steers front wheels)
    const hx = xf + 0.26, hy = bodyY + 0.42;
    pin('handlebars', hx, hy - 0.18, 0); rod([hx, bodyY + 0.06, 0], [hx + 0.04, hy, 0], 0.028, trim, 8);
    block(0.1, 0.06, 0.16, hx + 0.02, hy + 0.02, 0, 856600, -0.25);
    block(0.02, 0.04, 0.12, hx + 0.07, hy + 0.025, 0, 3967654, -0.25);
    for (const s of [-1, 1]) {
      rod([hx + 0.04, hy, 0], [hx + 0.12, hy + 0.04, 0.38 * s], 0.016, metal, 6);
      rod([hx + 0.09, hy + 0.03, 0.28 * s], [hx + 0.12, hy + 0.04, 0.38 * s], 0.024, 856600, 6);
      if (p.handGuards) { oval(0.11, 0.08, 0.18, hx + 0.04, hy + 0.04, 0.34 * s, paint, 1); }
    }
    use();
    // Front & rear tubular utility racks + optional expedition dry-box
    if ('Sport stripped' !== p.cargo) {
      pin('racks', 0, bodyY + 0.22, 0);
      for (const [rx, rl] of [[front + 0.24, 0.42], [aft - 0.22, 0.48]]) {
        const ry = bodyY + 0.22, rw = 0.72 * B;
        for (const s of [-1, 1]) { rod([rx - rl / 2, ry, s * rw], [rx + rl / 2, ry, s * rw], 0.018, trim, 6); }
        for (let i = 0; i < 3; i++) {
          rod([rx - rl / 2 + (i * rl) / 2, ry, -rw], [rx - rl / 2 + (i * rl) / 2, ry, rw], 0.016, trim, 6);
        }
      }
      if ('Expedition box' === p.cargo) {
        block(0.42, 0.26, 1.28 * B, aft - 0.22, bodyY + 0.36, 0, 2633784);
        block(0.44, 0.04, 1.3 * B, aft - 0.22, bodyY + 0.49, 0, accent);
        cyl(0.09, 1.05 * B, front + 0.24, bodyY + 0.31, 0, 5792594, 'z', 12);
      }
      use();
    }
    // Front bumper & winch
    tube(
      [
        [front + 0.04, floor + 0.16, -0.32], [front - 0.12, bodyY - 0.08, -0.28], [front - 0.12, bodyY - 0.08, 0.28],
        [front + 0.04, floor + 0.16, 0.32],
      ],
      0.026,
      trim,
      7,
      10,
    );
    if (p.winch) {
      cyl(0.045, 0.22, front - 0.06, floor + 0.22, 0, metal, 'z', 10);
      block(0.04, 0.06, 0.06, front - 0.12, floor + 0.22, 0, accent);
    }
    cyl(0.038, 0.28, aft - 0.08, floor + 0.26, -0.18, metal, 'x', 10);
  }
  return done();
}

export default createAsset;
