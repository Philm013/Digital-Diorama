// Titan 6x6, an expedition truck to live in.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, blend, line } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#556159', accent: '#f0741f', trim: '#1d2329', metal: '#aab4bc', rubber: '#181b1f', glass: '#263a4b',
  interior: '#b08253', lamp: '#fff3d4', tail: '#ff2824', mud: '#6e4e32',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  curvature: {
    type: 'range', label: 'Body curvature', default: 30, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Crown of the cab and composite habitat roof.',
  },
  roofHeight: {
    type: 'range', label: 'Habitat height', default: 3.42, min: 3.15, max: 3.72, step: 0.02, unit: 'm',
    affects: 'geometry', describe: 'Overall height of the expedition living module.',
  },
  bodyWidth: {
    type: 'range', label: 'Body width', default: 2.38, min: 2.22, max: 2.54, step: 0.02, unit: 'm', affects: 'geometry',
    describe: '6x6 track width, cab and habitat width.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 4.65, min: 4.35, max: 5.1, step: 0.05, unit: 'm', affects: 'geometry',
    describe: 'Front-to-rear axle span and habitat length.',
  },
  rake: {
    type: 'range', label: 'Windshield rake', default: 18, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Forward-control windshield angle.',
  },
  lift: {
    type: 'range', label: 'Suspension lift', default: 0.08, min: 0, max: 0.24, step: 0.02, unit: 'm',
    affects: 'geometry', describe: 'Portal-axle ground clearance lift.',
  },
  aero: {
    type: 'choice', label: 'Body profile', default: 'Overland', options: ['Street', 'Trail', 'Overland'],
    affects: 'geometry', describe: 'Expedition configuration preset.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Beadlock',
    options: ['Beadlock', 'Five star', 'Split spoke', 'Turbine', 'Aero disc'], affects: 'geometry',
    describe: 'Rebuild the beadlock ring, alloy spokes and tire tread lugs.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 20, min: 18, max: 22, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Heavy-duty beadlock rim diameter.',
  },
  solarArray: {
    type: 'toggle', label: 'Solar panels', default: true, affects: 'geometry',
    describe: 'Roof-mounted off-grid solar panel array.',
  },
  awningOpen: {
    type: 'toggle', label: 'Patio awning', default: true, affects: 'geometry',
    describe: 'Extend the habitat side awning and support legs.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  frontAxle: { axis: 'x', range: [-10, 10], describe: 'Front articulation', motion: 'rotate' },
  rearAxle: { axis: 'x', range: [10, -10], describe: 'Rear tandem flex', motion: 'rotate' },
  habDoor: { axis: 'y', range: [0, 95], describe: 'Open habitat door', motion: 'rotate' }, ...rolling,
};
export const detach = ['door', 'rightDoor', 'steering', 'frontAxle', 'rearAxle', 'habDoor', 'habitat', 'awning'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, g, use, pin, block, cyl, rod, tube, profile, ring, patch, arch, glass, mark, plate, seat, steer, chassis,
    done,
  } = bench({ id: 'truck-6x6', COLORWAYS, params, rig }, user);
  const paint = C.paint, trim = C.trim, black = 856600, metal = C.metal, accent = C.accent, wood = C.interior;
  const c = (p.curvature ?? 35) / 100, Y = p.lift ?? 0;
  const B = 0.5 * p.bodyWidth, r = 0.54;
  const archR = r + 0.048;
  const wb = p.wheelbase;
  const xf = -wb / 2, xr = 0.18 * wb, xr2 = wb / 2;
  const axles = [xf, xr, xr2];
  const front = xf - 1.08;
  const aft = xr2 + 1.35;
  const sill = 0.68 + Y;
  const belt = 1.72 + Y;
  const H = p.roofHeight + Y;
  const rakeShift = 0.0032 * ((p.rake ?? 28) - 28);
  g.userData.footprint = { wheelbase: wb, width: 2 * B }; chassis(axles, B - 0.02, r, 'offroad', Y + 0.14);
  // Heavy ladder frame & skid plates
  block(aft - front - 0.6, 0.16, 1.28 * B, (aft + front) / 2, sill - 0.04, 0, trim);
  // Angled front aluminum skid plate
  profile(
    [
      [front - 0.04, sill + 0.08], [front + 0.26, sill - 0.18], [front + 0.68, sill - 0.18],
      [front + 0.68, sill - 0.09], [front + 0.28, sill - 0.09], [front + 0.02, sill + 0.14],
    ],
    1.36 * B,
    0,
    metal,
  );
  // Real framed window helper for expedition doors
  {
    // Massive 6x6 Expedition Camper Truck (hollow enterable habitat with real framed openings!)
    const cabEnd = front + 2.18, hab0 = cabEnd + 0.18, hab1 = aft - 0.12, habL = hab1 - hab0, habM = (hab0 + hab1) / 2;
    const habFloor = sill + 0.54, habTop = H, cabTop = Math.min(H - 0.22, sill + 2.26);
    const aTop = front + 0.26 + rakeShift;
    // Forward-control armored cab
    block(2.05, 0.18, 1.86 * B, front + 1.06, sill + 0.36, 0, trim);
    patch(
      line(18, -1, 1), line(8, 0, 1), (k, v) => [front + 0.08 * k ** 4, blend(sill + 0.14, belt, v), k * B * 0.92],
      paint,
    );
    block(0.08, 0.56, 1.22 * B, front + 0.01, belt - 0.48, 0, black);
    for (let i = 0; i < 5; i++) { block(0.09, 0.03, 1.16 * B, front - 0.01, belt - 0.68 + 0.1 * i, 0, metal); }
    for (const s of [-1, 1]) {
      cyl(0.12, 0.06, front - 0.01, belt - 0.42, s * B * 0.74, black, 'x', 14);
      cyl(0.09, 0.03, front - 0.03, belt - 0.42, s * B * 0.74, C.lamp, 'x', 14);
      // Heavy bull bar & shackles
      tube(
        [
          [front - 0.04, sill + 0.1, 0.72 * s], [front - 0.26, sill + 0.42, 0.72 * s],
          [front - 0.22, belt - 0.18, 0.68 * s],
        ],
        0.048,
        trim,
        8,
        10,
      );
      ring(0.065, 0.022, front - 0.2, sill + 0.06, 0.58 * s, accent, 'z', 10, 4);
      // Front cab corner pillar & lower side cheek
      block(0.32, belt - sill - 0.18, 0.1, front + 0.16, (belt + sill + 0.14) / 2, s * (B - 0.07), paint);
      rod([front + 0.05, belt, s * (B - 0.08)], [aTop + 0.02, cabTop - 0.06, s * (B - 0.11)], 0.052, paint, 6);
      // Cab doors with framed glass
      pin(1 === s ? 'door' : 'rightDoor', front + 0.28, sill + 0.9, s * (B - 0.04), '', { ratio: -1 });
      block(1.52, belt - sill - 0.36, 0.09, front + 1.04, (belt + sill + 0.36) / 2, s * (B - 0.05), paint);
      glass(
        [front + 0.28, belt, s * (B - 0.05)], [cabEnd - 0.14, belt, s * (B - 0.05)],
        [cabEnd - 0.14, cabTop - 0.08, s * (B - 0.1)], [aTop + 0.06, cabTop - 0.08, s * (B - 0.1)], 0.042, black,
      );
      block(0.18, 0.04, 0.03, cabEnd - 0.36, belt - 0.16, s * B, metal); use();
      seat(front + 1.18, sill + 0.52, s * B * 0.44, 0.58);
      for (const ax of axles) { arch(ax, r, s * (B + 0.02), archR - 0.004, 0.095, 0.26, trim); }
    }
    rod([front - 0.22, belt - 0.18, -0.72], [front - 0.22, belt - 0.18, 0.72], 0.048, trim, 8);
    rod([front - 0.26, sill + 0.42, -0.76], [front - 0.26, sill + 0.42, 0.76], 0.044, trim, 8);
    block(0.28, 0.26, 2.02 * B, front - 0.02, sill + 0.08, 0, trim);
    glass(
      [front + 0.04, belt, -(B - 0.08)], [front + 0.04, belt, B - 0.08], [aTop, cabTop - 0.08, B - 0.12],
      [aTop, cabTop - 0.08, -(B - 0.12)], 0.045, black,
    );
    block(0.14, cabTop - sill - 0.36, 1.86 * B, cabEnd - 0.08, (cabTop + sill + 0.36) / 2, 0, paint);
    patch(
      line(12, aTop - 0.02, cabEnd), line(14, -1, 1),
      (x, k) => [x, cabTop - 0.05 * k ** 6 + 0.02 * c * (1 - k * k), k * (B - 0.08)], paint,
    );
    // Overhead LED lightbar & snorkel
    block(0.09, 0.08, 1.65 * B, aTop + 0.08, cabTop + 0.06, 0, black);
    block(0.03, 0.05, 1.55 * B, aTop + 0.03, cabTop + 0.06, 0, C.lamp);
    tube(
      [
        [cabEnd - 0.12, belt, -0.96 * B], [cabEnd - 0.02, cabTop + 0.18, -(B + 0.04)],
        [cabEnd - 0.16, cabTop + 0.26, -(B + 0.02)],
      ],
      0.065,
      trim,
      8,
      10,
    );
    steer(front + 0.72, belt - 0.02, 0.44 * B); plate(front - 0.17, sill + 0.08, -1);
    // Hollow composite expedition habitat module (real framed door + window cutouts!)
    pin('habitat', hab0, habFloor, 0);
    const hw = 0.98 * B, w0 = habFloor + 0.82, w1 = habTop - 0.36;
    block(habL, 0.1, 2 * hw, habM, habFloor, 0, trim);
    block(habL - 0.12, 0.06, 1.92 * hw, habM, habFloor + 0.07, 0, wood);
    block(0.09, habTop - habFloor, 2 * hw, hab0 + 0.045, (habTop + habFloor) / 2, 0, paint);
    block(0.09, habTop - habFloor, 2 * hw, hab1 - 0.045, (habTop + habFloor) / 2, 0, paint);
    // Interior bed & galley counter
    block(1.75, 0.52, 1.84 * hw, hab1 - 0.98, habFloor + 0.34, 0, wood);
    block(1.68, 0.16, 1.76 * hw, hab1 - 0.98, habFloor + 0.66, 0, 15064786);
    block(1.4, 0.86, 0.58, hab0 + 1.1, habFloor + 0.5, 0.34 - hw, wood);
    block(1.42, 0.05, 0.62, hab0 + 1.1, habFloor + 0.95, 0.34 - hw, metal);
    // Panel-composed side walls with real voids for door & windows
    const dX0 = hab0 + 0.42, dX1 = dX0 + 0.82, dTop = habTop - 0.22;
    const winPanel = (x0, x1, s) => {
      const z = s * hw, len = x1 - x0, xm = (x0 + x1) / 2;
      block(len, w0 - habFloor, 0.08, xm, (habFloor + w0) / 2, z, paint);
      block(len, habTop - w1, 0.08, xm, (w1 + habTop) / 2, z, paint);
      for (const xx of [x0 + 0.08, x1 - 0.08]) { block(0.16, w1 - w0, 0.08, xx, (w0 + w1) / 2, z, paint); }
      glass([x0 + 0.15, w0, z], [x1 - 0.15, w0, z], [x1 - 0.15, w1, z], [x0 + 0.15, w1, z], 0.038, black);
      block(len, 0.14, 0.095, xm, habFloor + 0.36, z, accent);
    };
    // Right (+Z) wall with entry door + 2 windows
    block(dX0 - hab0, habTop - habFloor, 0.08, (hab0 + dX0) / 2, (habTop + habFloor) / 2, hw, paint);
    block(dX1 - dX0, habTop - dTop, 0.08, (dX0 + dX1) / 2, (dTop + habTop) / 2, hw, paint);
    const rMid = blend(dX1, hab1, 0.5);
    winPanel(dX1, rMid, 1); winPanel(rMid, hab1, 1);
    // Left (-Z) wall with 3 windows
    const lStep = habL / 3;
    for (let i = 0; i < 3; i++) {
      winPanel(hab0 + i * lStep, hab0 + (i + 1) * lStep, -1);
      // Hinged habitat entry door + fold-down steps
    }
    pin('habDoor', dX0, habFloor, hw, 'habitat', { ratio: -1 });
    ((x0, x1, y0, y1, wy0, wy1, z, col) => {
      block(x1 - x0, wy0 - y0, 0.07, (x0 + x1) / 2, (y0 + wy0) / 2, z, col);
      block(x1 - x0, y1 - wy1, 0.07, (x0 + x1) / 2, (wy1 + y1) / 2, z, col);
      for (const xx of [x0 + 0.07, x1 - 0.07]) { block(0.14, wy1 - wy0, 0.07, xx, (wy0 + wy1) / 2, z, col); }
      glass([x0 + 0.14, wy0, z], [x1 - 0.14, wy0, z], [x1 - 0.14, wy1, z], [x0 + 0.14, wy1, z], 0.028, black);
    })(dX0 + 0.01, dX1 - 0.01, habFloor + 0.01, dTop - 0.01, w0 + 0.04, dTop - 0.14, hw, paint);
    block(0.14, 0.04, 0.04, dX1 - 0.16, habFloor + 0.96, hw + 0.05, metal); use('habitat');
    for (let i = 0; i < 4; i++) {
      block(0.72, 0.05, 0.24, (dX0 + dX1) / 2, habFloor - 0.22 - 0.24 * i, hw + 0.22 + 0.16 * i, metal);
    }
    for (const sx of [dX0 + 0.05, dX1 - 0.05]) {
      rod([sx, habFloor - 0.06, hw + 0.06], [sx, habFloor - 0.98, hw + 0.76], 0.024, trim, 6);
      // Habitat roof + solar array & cargo boxes
    }
    patch(
      line(12, hab0, hab1), line(14, -1, 1), (x, k) => [x, habTop - 0.04 * k ** 6 + 0.02 * c * (1 - k * k), k * hw],
      paint,
    );
    if (p.solarArray) {
      for (let i = 0; i < 3; i++) {
        const sx = hab0 + 0.85 + 1.32 * i;
        block(1.12, 0.04, 1.48 * hw, sx, habTop + 0.06, 0, 1649994);
        for (const k of [-0.4, 0, 0.4]) { block(1.1, 0.045, 0.014, sx, habTop + 0.062, k * hw, metal); }
      }
    }
    // Deployable awning
    pin('awning', habM, habTop - 0.08, hw, 'habitat');
    cyl(0.065, 0.68 * habL, habM, habTop - 0.08, hw + 0.06, trim, 'x', 10);
    if (p.awningOpen) {
      block(0.66 * habL, 0.025, 1.65, habM, habTop - 0.22, hw + 0.88, 14867142, 0, 0, 0.14);
      for (const s of [-1, 1]) {
        rod(
          [habM + s * habL * 0.31, habTop - 0.32, hw + 1.66], [habM + s * habL * 0.31, 0.02, hw + 1.66], 0.024, metal,
          6,
        );
      }
    }
    use('habitat');
    // Twin rear-mounted spare tires & underbody fuel tank (opposite entry stairs)
    for (const s of [-1, 1]) {
      cyl(0.4752, 0.28, hab1 + 0.18, habFloor + 0.92, s * hw * 0.46, C.rubber, 'x', 20);
      cyl(0.46 * r, 0.08, hab1 + 0.31, habFloor + 0.92, s * hw * 0.46, metal, 'x', 12);
    }
    block(1.3, 0.46, 0.44, hab0 + 0.95, sill + 0.12, -(B - 0.22), metal);
    mark('6X6', hab1 + 0.02, habTop - 0.38, 0, 0.18, accent, PI / 2); use();
    block(0.22, 0.22, 2 * B, aft - 0.02, sill + 0.06, 0, trim);
    for (const s of [-1, 1]) { block(0.08, 0.16, 0.24, aft + 0.08, sill + 0.08, s * B * 0.78, C.tail); }
    plate(aft + 0.1, sill + 0.06, 1);
  }
  return done();
}

export default createAsset;
