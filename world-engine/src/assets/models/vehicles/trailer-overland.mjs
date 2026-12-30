// Basecamp Pod, a camping trailer.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, blend, line } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#e6e1d5', accent: '#d95d24', trim: '#1d242b', metal: '#bcc5cc', rubber: '#181b1f', glass: '#2a4154',
  interior: '#b88450', lamp: '#fff0cc', tail: '#ff2824',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  curvature: {
    type: 'range', label: 'Shell curve', default: 76, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sweep of the teardrop nose and rear galley taper.',
  },
  length: {
    type: 'range', label: 'Cabin length', default: 3.1, min: 2.6, max: 3.6, step: 0.05, unit: 'm', affects: 'geometry',
    describe: 'Length of the teardrop sleeping shell.',
  },
  bodyWidth: {
    type: 'range', label: 'Cabin width', default: 1.56, min: 1.38, max: 1.78, step: 0.02, unit: 'm',
    affects: 'geometry', describe: 'Width of the insulated teardrop body.',
  },
  roofHeight: {
    type: 'range', label: 'Cabin height', default: 1.32, min: 1.16, max: 1.52, step: 0.02, unit: 'm',
    affects: 'geometry', describe: 'Interior headroom above the chassis deck.',
  },
  lift: {
    type: 'range', label: 'Suspension lift', default: 0.06, min: 0, max: 0.18, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Independent trailing-arm ride height.',
  },
  roofGear: {
    type: 'choice', label: 'Roof gear', default: 'Solar panel', options: ['Solar panel', 'Rooftop tent', 'Rack only'],
    affects: 'geometry', describe: 'Top-mounted off-grid solar or hardshell tent.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Beadlock',
    options: ['Beadlock', 'Five star', 'Split spoke', 'Turbine', 'Aero disc'], affects: 'geometry',
    describe: 'Rebuild the beadlock ring, alloy spokes and tire tread lugs.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 17, min: 15, max: 20, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Off-road rim diameter.',
  },
  awning: {
    type: 'toggle', label: 'Side awning', default: true, affects: 'geometry',
    describe: 'Deploy the canvas camp awning and poles.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 95], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -95], describe: 'Open right door', motion: 'rotate' },
  hatch: { axis: 'z', range: [0, 82], describe: 'Lift galley hatch', motion: 'rotate' }, ...rolling,
};
export const detach = ['door', 'rightDoor', 'hatch', 'interior', 'roofRack', 'awning'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, g, use, pin, block, cyl, rod, tube, profile, oval, patch, pod, rail, glass, plate, wheel, done } =
    bench({ id: 'trailer-overland', COLORWAYS, params, rig }, user);
  // Squared ellipses in successive planes provide tunable circular/rectilinear blends.
  // Off-road teardrop adventure trailer with smooth curved shell, real door cutouts & rear galley.
  const paint = C.paint, trim = C.trim, metal = C.metal, accent = C.accent, wood = C.interior;
  const L = p.length, a = L / 2, B = p.bodyWidth / 2, H = p.roofHeight, Y = p.lift ?? 0;
  const r = 0.385, floor = 0.46 + Y, top = floor + H, c = (p.curvature ?? 76) / 100;
  const ax = 0.12;
  g.userData.footprint = { wheelbase: 1.1, width: 2 * B };
  // Heavy-duty off-road chassis & A-frame tongue
  for (const s of [-1, 1]) {
    block(0.92 * L, 0.11, 0.09, 0, floor - 0.055, s * B * 0.62, trim);
    rod([0.25 - a, floor - 0.055, s * B * 0.62], [-a - 1.18, floor - 0.055, 0], 0.048, trim, 6);
    // Trailing arm suspension & coilover
    rod([-0.4, floor - 0.06, s * B * 0.68], [ax, r, s * (B + 0.11)], 0.042, trim, 6);
    rod([ax - 0.08, 0.425, s * (B + 0.02)], [0.16, floor + 0.02, s * (B - 0.08)], 0.03, metal, 6);
    for (let j = 0; j < 5; j++) { cyl(0.058, 0.018, ax - 0.02, 0.465 + 0.065 * j, s * (B - 0.03), accent, 'y', 7); }
    wheel(ax, r, s * (B + 0.16), r, 0.27, 'offroad', s);
    // Squared rugged fender with step plate
    const fp = [[ax - 0.56, floor - 0.04], [-0.26, r + 0.3542], [0.5, r + 0.3542], [0.68, floor - 0.04]];
    profile([...fp, ...fp .slice() .reverse() .map(([px, py]) => [px, py + 0.065])], 0.32, s * (B + 0.16), trim);
    // Stabilizer jack
    rod([a - 0.28, floor - 0.08, s * B * 0.72], [a - 0.28, 0.02, s * B * 0.78], 0.024, metal, 6);
    block(0.16, 0.025, 0.14, a - 0.28, 0.012, s * B * 0.78, trim);
  }
  // Articulating hitch coupler, jockey wheel, propane & tongue box
  block(0.28, 0.12, 0.14, -a - 1.22, floor - 0.04, 0, metal);
  cyl(0.04, 0.46, -a - 0.96, floor - 0.18, 0, metal, 'y', 8); cyl(0.085, 0.06, -a - 0.96, 0.085, 0, C.rubber, 'z', 12);
  block(0.52, 0.44, 1.25 * B, -a - 0.44, floor + 0.22, 0, 1448996);
  block(0.54, 0.035, 1.28 * B, -a - 0.44, floor + 0.45, 0, metal);
  cyl(0.16, 0.44, -a - 0.84, floor + 0.22, -0.22, 15265006, 'y', 16);
  cyl(0.11, 0.08, -a - 0.84, floor + 0.46, -0.22, metal, 'y', 12);
  cyl(0.16, 0.44, -a - 0.84, floor + 0.22, 0.22, accent, 'y', 16);
  // Teardrop profile function: rounded nose, flat-ish crown, graceful sweeping tail
  const profY = (u) => {
    const frontArc = Math.pow(Math.sin((Math.min(1, u / 0.28) * PI) / 2), 0.55 - 0.18 * c);
    const tailDrop = u > 0.62 ? 0.68 * Math.pow((u - 0.62) / 0.38, 1.55 + 0.45 * c) : 0;
    return floor + H * (frontArc - tailDrop);
  };
  const profX = (u) => L * u - a;
  // Interior floor, mattress, bulkhead & rear galley
  pin('interior', 0, floor, 0); block(L - 0.16, 0.06, 1.92 * B, 0, floor + 0.03, 0, wood);
  block(0.56 * L, 0.14, 1.82 * B, 0.34 * L - a, floor + 0.13, 0, 15130579);
  for (const s of [-1, 1]) {
    oval(0.32, 0.14, 0.42, 0.48 - a, floor + 0.24, s * B * 0.42, accent, 1);
    // Galley bulkhead & kitchen counter (visible when hatch opens)
  }
  const gx = a - 0.28 * L;
  block(0.05, 0.78 * H, 1.88 * B, gx, floor + 0.4 * H, 0, wood);
  block(0.24 * L, 0.52, 1.84 * B, a - 0.14 * L, floor + 0.29, 0, wood);
  block(0.25 * L, 0.04, 1.86 * B, a - 0.14 * L, floor + 0.56, 0, metal);
  for (const s of [-0.32, 0.02]) { cyl(0.09, 0.02, a - 0.14 * L, floor + 0.59, s, 1448996, 'y', 14); }
  block(0.28, 0.04, 0.34, a - 0.14 * L, floor + 0.575, 0.42, 1448996);
  tube(
    [[a - 0.2 * L, floor + 0.58, 0.52], [a - 0.2 * L, floor + 0.82, 0.52], [a - 0.13 * L, floor + 0.78, 0.46]], 0.014,
    metal, 6, 8,
  );
  use();
  // Continuous curved roof & front skin (up to galley hinge at u=0.68)
  patch(
    line(28, 0, 0.68), line(14, -1, 1),
    (u, k) => { const x = profX(u), y = profY(u) - 0.025 * c * k * k; return [x, y, k * B]; }, paint,
  );
  // Front lower nose cap
  patch(line(8, 0, 1), line(12, -1, 1), (v, k) => [0.06 * v * v - a, blend(floor, profY(0.02), v), k * B], metal);
  // Accent side stripe & aluminum edge trim
  for (const s of [-1, 1]) {
    rail((u) => [profX(u), profY(u) - 0.025 * c, s * B], 0, 0.68, 0.024, metal, 26);
    // Side wall with real rectangular framed door cutout (u from 0.24 to 0.52)
    const du0 = 0.24, du1 = 0.52, dy0 = floor + 0.08, dy1 = floor + 0.78 * H;
    const wall = (u0, u1, y0Fn, y1Fn, col) =>
      patch(line(12, u0, u1), line(4, 0, 1), (u, v) => [profX(u), blend(y0Fn(u), y1Fn(u), v), s * B], col);
    wall(0, du0, () => floor, (u) => profY(u) - 0.025 * c, paint);
    wall(du1, 1, () => floor, (u) => profY(u) - 0.025 * c, paint); wall(du0, du1, () => floor, () => dy0, paint);
    wall(du0, du1, () => dy1, (u) => profY(u) - 0.025 * c, paint);
    // Accent graphic band
    patch(line(16, 0.02, 0.96), 2, (u, v) => [profX(u), floor + 0.18 + 0.11 * v, s * (B + 0.006)], accent);
    // Hinged side door with real glazed window cutout
    const dx0 = profX(du0), dx1 = profX(du1), dw = dx1 - dx0, dh = dy1 - dy0;
    pin(1 === s ? 'door' : 'rightDoor', dx0, (dy0 + dy1) / 2, s * B, '', { ratio: -1 });
    const wy0 = dy0 + 0.48 * dh, wy1 = dy1 - 0.09;
    block(dw, wy0 - dy0, 0.045, (dx0 + dx1) / 2, (dy0 + wy0) / 2, s * B, paint);
    block(dw, dy1 - wy1, 0.045, (dx0 + dx1) / 2, (wy1 + dy1) / 2, s * B, paint);
    for (const xx of [dx0 + 0.06, dx1 - 0.06]) { block(0.12, wy1 - wy0, 0.045, xx, (wy0 + wy1) / 2, s * B, paint); }
    glass(
      [dx0 + 0.12, wy0, s * B], [dx1 - 0.12, wy0, s * B], [dx1 - 0.12, wy1, s * B], [dx0 + 0.12, wy1, s * B], 0.024,
      trim,
    );
    block(0.12, 0.035, 0.03, dx1 - 0.14, dy0 + 0.4 * dh, s * (B + 0.03), metal); use();
    // Tail lights
    block(0.06, 0.14, 0.14, a - 0.01, floor + 0.22, s * (B - 0.14), C.tail);
    block(0.06, 0.05, 0.14, a - 0.01, floor + 0.12, s * (B - 0.14), 16752410);
  }
  // Rear galley hatch (lifts upward around hinge)
  pin('hatch', profX(0.68), profY(0.68), 0);
  patch(line(14, 0.68, 1), line(12, -1, 1), (u, k) => [profX(u), profY(u) - 0.025 * c * k * k, k * B], paint);
  for (const s of [-1, 1]) { rail((u) => [profX(u), profY(u) - 0.025 * c, s * B], 0.68, 1, 0.024, metal, 12); }
  block(0.04, profY(1) - floor - 0.04, 1.96 * B, a, (profY(1) + floor) / 2, 0, paint);
  block(0.04, 0.04, 0.28, a + 0.02, floor + 0.28, 0, metal); plate(a + 0.025, floor + 0.16, 1); use();
  // Roof rack + solar panel / rooftop tent
  pin('roofRack', 0, top, 0);
  const rx0 = 0.26 * L - a, rx1 = 0.64 * L - a, ry = top + 0.06;
  for (const s of [-1, 1]) { rod([rx0, ry, s * B * 0.82], [rx1, ry, s * B * 0.82], 0.022, trim, 6); }
  for (const xx of [rx0 + 0.08, (rx0 + rx1) / 2, rx1 - 0.08]) {
    rod([xx, ry, 0.84 * -B], [xx, ry, 0.84 * B], 0.02, trim, 6);
  }
  if ('Solar panel' === p.roofGear) {
    block(rx1 - rx0 - 0.1, 0.03, 1.45 * B, (rx0 + rx1) / 2, ry + 0.03, 0, 1715530);
    for (let i = -2; i <= 2; i++) {
      block(rx1 - rx0 - 0.12, 0.034, 0.012, (rx0 + rx1) / 2, ry + 0.032, i * B * 0.28, metal);
    }
  } else if ('Rooftop tent' === p.roofGear) {
    const rm = (rx0 + rx1) / 2, rl = rx1 - rx0 + 0.25;
    block(rl, 0.06, 1.68 * B, rm, ry + 0.05, 0, trim);
    pod(
      [
        [rm - 0.5 * rl, ry + 0.16, 0.08, 0.8 * B], [rm, ry + 0.19, 0.11, 0.84 * B],
        [rm + 0.5 * rl, ry + 0.16, 0.08, 0.8 * B],
      ],
      2765370,
      12,
      0.55,
    );
    block(0.9 * rl, 0.02, 1.7 * B, rm, ry + 0.1, 0, accent);
  }
  use();
  if (p.awning) {
    pin('awning', 0, top - 0.04, B); cyl(0.05, 0.42 * L, 0.42 * L - a, top - 0.04, B + 0.06, trim, 'x', 10);
    block(0.4 * L, 0.02, 1.15, 0.42 * L - a, top - 0.16, B + 0.64, accent, 0, 0, 0.14);
    for (const s of [-1, 1]) {
      rod(
        [0.42 * L - a + s * L * 0.19, top - 0.24, B + 1.18], [0.42 * L - a + s * L * 0.19, 0.02, B + 1.18], 0.018,
        metal, 6,
      );
    }
    use();
  }
  return done();
}

export default createAsset;
