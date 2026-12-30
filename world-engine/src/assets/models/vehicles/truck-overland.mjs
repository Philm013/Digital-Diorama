// Nomad Rig, a pickup fitted out for the long way.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, blend, between, line, surface,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#c9a673', accent: '#f25c19', trim: '#1d2228', metal: '#b4bcc2', rubber: '#191c20', glass: '#26394b',
  interior: '#524438', lamp: '#fff2d8', tail: '#ff2824', mud: '#735133',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  curvature: {
    type: 'range', label: 'Body curvature', default: 44, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sculpt the power-dome hood, wide fenders and door skins.',
  },
  roofHeight: {
    type: 'range', label: 'Roof height', default: 1.96, min: 1.84, max: 2.14, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Cab roof height and bed rack alignment.',
  },
  bodyWidth: {
    type: 'range', label: 'Body width', default: 2.12, min: 1.98, max: 2.28, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Wide-body track, flares and cargo bed width.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 3.68, min: 3.44, max: 4.02, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Axle spacing and cargo bed length.',
  },
  rake: {
    type: 'range', label: 'Windshield rake', default: 38, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sweep of the cab windshield.',
  },
  lift: {
    type: 'range', label: 'Suspension lift', default: 0.1, min: 0, max: 0.26, step: 0.02, unit: 'm',
    affects: 'geometry', describe: 'Long-travel off-road suspension lift.',
  },
  aero: {
    type: 'choice', label: 'Body profile', default: 'Overland', options: ['Street', 'Trail', 'Overland'],
    affects: 'geometry', describe: 'Stance and deployed camp awning preset.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Beadlock',
    options: ['Beadlock', 'Five star', 'Split spoke', 'Turbine', 'Aero disc'], affects: 'geometry',
    describe: 'Rebuild the beadlock ring, alloy spokes and tire tread lugs.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 18, min: 17, max: 22, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Alloy rim diameter.',
  },
  bedRack: {
    type: 'choice', label: 'Bed setup', default: 'Rooftop tent', options: ['Rooftop tent', 'Gear rack', 'Open bed'],
    affects: 'geometry', describe: 'Tubular overland rack, traction boards, jerry cans and tent.',
  },
  tentOpen: {
    type: 'toggle', label: 'Pop wedge tent', default: true, affects: 'geometry',
    describe: 'Open the hardshell wedge rooftop tent and canvas walls.',
  },
  lightbar: {
    type: 'toggle', label: 'Roof LED bar', default: true, affects: 'geometry',
    describe: 'Forward-mounted cab roof LED lightbar.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  rearDoor: { axis: 'y', range: [0, 68], describe: 'Open left rear door', motion: 'rotate' },
  rightRearDoor: { axis: 'y', range: [0, -68], describe: 'Open right rear door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  frontAxle: { axis: 'x', range: [-12, 12], describe: 'Front articulation', motion: 'rotate' },
  rearAxle: { axis: 'x', range: [12, -12], describe: 'Rear articulation', motion: 'rotate' },
  tailgate: { axis: 'z', range: [0, -95], describe: 'Drop tailgate', motion: 'rotate' },
  tent: { axis: 'z', range: [0, 14], describe: 'Tilt tent lid', motion: 'rotate' },
  hood: { axis: 'z', range: [0, -42], describe: 'Lift hood', motion: 'rotate' }, ...rolling,
};
export const detach = [
  'door', 'rightDoor', 'rearDoor', 'rightRearDoor', 'steering', 'frontAxle', 'rearAxle', 'tailgate', 'tent', 'hood',
  'roof', 'bed', 'awning',
];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, g, use, pin, add, block, cyl, rod, profile, ring, quad, patch, arch, glass, mark, plate, splatter, seat,
    steer, chassis, done,
  } = bench({ id: 'truck-overland', COLORWAYS, params, rig }, user);
  const paint = C.paint, trim = C.trim, black = 856600, metal = C.metal, accent = C.accent;
  const c = (p.curvature ?? 35) / 100, Y = p.lift ?? 0;
  const B = 0.5 * p.bodyWidth, r = 0.445;
  const wb = p.wheelbase;
  const xf = -wb / 2, xr = wb / 2;
  const axles = [xf, xr];
  const front = xf - 0.98;
  const aft = xr + 1.18;
  const sill = 0.48 + Y;
  const belt = 1.32 + Y;
  const H = p.roofHeight + Y;
  const rakeShift = 0.0032 * ((p.rake ?? 28) - 28);
  g.userData.footprint = { wheelbase: wb, width: 2 * B }; chassis(axles, B - 0.02, r, 'offroad', Y + 0.04);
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
    const cowl = xf + 0.48, cabRear = cowl + 2.18, aTop = cowl + 0.48 + rakeShift;
    const d0 = xf + 0.493 + 0.06, split = blend(d0, cabRear - 0.06, 0.54);
    // Interior cab
    block(cabRear - cowl, 0.12, 1.76 * B, (cowl + cabRear) / 2, sill + 0.06, 0, black);
    for (const s of [-1, 1]) {
      seat(cowl + 0.74, sill + 0.2, s * B * 0.4, 0.54); seat(cabRear - 0.46, sill + 0.22, s * B * 0.4, 0.56);
    }
    block(0.4, 0.26, 1.72 * B, cowl + 0.14, belt - 0.16, 0, trim); steer(cowl + 0.48, belt - 0.02, 0.4 * B);
    // Muscular sculpted hood with power dome & vents
    pin('hood', cowl, belt, 0);
    patch(
      line(20, front, cowl),
      line(20, -1, 1),
      (x, k) => {
        const u = between(x, front, cowl), f = 1 - u;
        const w = B * (0.96 - 0.09 * f * f);
        const dome = (0.035 + 0.042 * c) * Math.exp(-((k / 0.48) ** 2)) * sin(PI * (0.1 + 0.8 * u));
        const y = belt - 0.12 * f * f + dome - 0.04 * k ** 6;
        return [x + 0.07 * f * k ** 4, y, k * w];
      },
      paint,
    );
    for (const s of [-1, 1]) { block(0.42, 0.022, 0.18, blend(front, cowl, 0.58), belt + 0.015, s * B * 0.32, black); }
    use();
    // Wide aggressive grille with 3 amber clearance markers & C-clamp LED DRLs
    patch(
      line(24, -1, 1), line(10, 0, 1),
      (k, v) => [front + 0.06 * k ** 4, blend(sill + 0.12, belt - 0.12, v), k * B * 0.9], paint,
    );
    block(0.09, 0.44, 1.28 * B, front + 0.01, belt - 0.38, 0, black);
    mark('NOMAD', front - 0.04, belt - 0.38, 0, 0.11, metal, -PI / 2);
    for (const i of [-1, 0, 1]) { block(0.04, 0.035, 0.09, front - 0.038, belt - 0.2, 0.24 * i, 16751872); }
    for (const s of [-1, 1]) {
      block(0.08, 0.34, 0.28, front + 0.01, belt - 0.36, s * B * 0.78, black);
      block(0.04, 0.04, 0.24, front - 0.03, belt - 0.22, s * B * 0.78, C.lamp);
      block(0.04, 0.04, 0.24, front - 0.03, belt - 0.5, s * B * 0.78, C.lamp);
      block(0.04, 0.32, 0.04, front - 0.03, belt - 0.36, s * (0.78 * B + 0.1), C.lamp);
      ring(0.055, 0.018, front - 0.13, sill + 0.06, s * B * 0.54, accent, 'z', 10, 4);
    }
    block(0.24, 0.22, 1.96 * B, front + 0.02, sill + 0.06, 0, trim); plate(front - 0.12, sill + 0.06, -1);
    const gZ = 0.88 * B, rZ = 0.79 * B;
    for (const s of [-1, 1]) {
      // Wide-body flared front fender
      const fPts = [[front + 0.08, sill], [front + 0.08, belt - 0.12], [d0, belt], [d0, sill], [xf + 0.493, sill]];
      for (let i = 0; i <= 16; i++) { fPts.push([xf + 0.493 * cos((i * PI) / 16), r + 0.493 * sin((i * PI) / 16)]); }
      fPts.push([xf - 0.493, sill]); profile(fPts, 0.16, s * (B - 0.08), paint, 0.018);
      arch(xf, r, s * (B + 0.01), 0.489, 0.095, 0.18, trim); arch(xr, r, s * (B + 0.01), 0.489, 0.095, 0.18, trim);
      // 4 crew cab doors
      const mkDoor = (x0, x1, isFront) => {
        const name = isFront ? (1 === s ? 'door' : 'rightDoor') : 1 === s ? 'rearDoor' : 'rightRearDoor';
        pin(name, x0, 0.7 * belt, s * (B - 0.04), '', { ratio: -1 });
        patch(
          line(12, x0 + 0.006, x1 - 0.006),
          line(10, 0, 1),
          (x, v) => [
            x, blend(sill + 0.04, belt, v),
            s * B * (0.93 + 0.04 * sin(PI * v) + 0.02 * c * sin(PI * between(x, x0, x1)) * sin(PI * v)),
          ],
          paint,
        );
        block(x1 - x0 - 0.02, 0.14, 0.04, (x0 + x1) / 2, sill + 0.1, s * (B - 0.01), trim);
        glass(
          [isFront ? cowl + 0.02 : x0 + 0.02, belt, s * gZ], [x1 - 0.02, belt, s * gZ], [x1 - 0.02, H - 0.08, s * rZ],
          [isFront ? aTop : x0 + 0.02, H - 0.08, s * rZ], 0.032, black,
        );
        block(0.16, 0.038, 0.028, x1 - 0.18, belt - 0.14, s * (B + 0.006), trim);
        if (isFront) {
          rod([x0 + 0.18, belt + 0.02, s * gZ], [x0 + 0.22, belt + 0.14, s * (B + 0.09)], 0.028, trim, 6);
          block(0.13, 0.2, 0.22, x0 + 0.24, belt + 0.16, s * (B + 0.12), trim);
        }
        use();
      };
      mkDoor(d0, split, true); mkDoor(split, cabRear - 0.06, false);
      rod([cowl, belt, s * gZ], [aTop, H - 0.06, s * rZ], 0.05, paint, 6);
      rod([cabRear - 0.06, belt, s * gZ], [cabRear - 0.08, H - 0.06, s * rZ], 0.065, paint, 6);
      rod([d0, sill - 0.04, s * (B + 0.04)], [cabRear - 0.08, sill - 0.04, s * (B + 0.04)], 0.038, trim, 8);
      splatter(d0, cabRear - 0.06, sill + 0.02, s * (B + 0.005), 0.22);
    }
    block(0.12, belt - sill, 1.82 * B, cabRear - 0.06, (belt + sill) / 2, 0, paint);
    glass([cowl, belt, -gZ], [cowl, belt, gZ], [aTop, H - 0.07, rZ], [aTop, H - 0.07, -rZ], 0.034, black);
    glass(
      [cabRear - 0.02, belt, gZ], [cabRear - 0.02, belt, -gZ], [cabRear - 0.08, H - 0.07, -rZ],
      [cabRear - 0.08, H - 0.07, rZ], 0.04, black, true,
    );
    pin('roof', 0, H, 0);
    patch(
      line(14, aTop - 0.02, cabRear), line(16, -1, 1),
      (x, k) => [x, H - 0.04 * k ** 6 + (0.014 + 0.022 * c) * (1 - k * k), k * (rZ + 0.03)], paint,
    );
    if (p.lightbar) {
      block(0.08, 0.07, 1.75 * rZ, aTop + 0.04, H + 0.05, 0, black);
      block(0.025, 0.045, 1.65 * rZ, aTop, H + 0.05, 0, C.lamp);
    }
    use();
    // Open cargo bed + overland rack + hardshell wedge rooftop tent + awning
    const b0 = cabRear + 0.06, bL = aft - b0, bM = (b0 + aft) / 2;
    pin('bed', b0, sill, 0); block(bL, 0.14, 1.66 * B, bM, sill + 0.2, 0, black);
    block(0.1, belt - sill - 0.2, 1.82 * B, b0 + 0.05, (belt + sill) / 2 + 0.08, 0, paint);
    for (let j = -5; j <= 5; j++) { block(bL - 0.08, 0.024, 0.035, bM, sill + 0.28, j * B * 0.13, 2764854); }
    for (const s of [-1, 1]) {
      const pts = [[b0, sill], [b0, belt], [aft, belt - 0.02], [aft, sill], [xr + 0.493, sill]];
      for (let i = 0; i <= 16; i++) { pts.push([xr + 0.493 * cos((i * PI) / 16), r + 0.493 * sin((i * PI) / 16)]); }
      pts.push([xr - 0.493, sill]); profile(pts, 0.16, s * (B - 0.08), paint, 0.014);
      block(bL, 0.04, 0.16, bM, belt + 0.01, s * (B - 0.08), trim);
      block(0.08, 0.34, 0.14, aft - 0.02, belt - 0.24, s * (B - 0.08), C.tail);
      splatter(b0, aft, sill + 0.02, s * (B + 0.004), 0.24);
    }
    if ('Open bed' !== p.bedRack) {
      const ry = H - 0.02, rw = 0.82 * B;
      for (const s of [-1, 1]) {
        rod([b0 + 0.1, ry, s * rw], [aft - 0.12, ry, s * rw], 0.032, trim, 8);
        for (const xx of [b0 + 0.14, bM, aft - 0.16]) {
          rod([xx, belt + 0.02, s * (B - 0.08)], [xx, ry, s * rw], 0.032, trim, 8);
          // Side-mounted recovery boards (left) & jerry cans (right)
        }
        if (1 === s) { block(0.96, 0.24, 0.045, bM, blend(belt, ry, 0.52), s * (B - 0.02), accent); } else {
          for (const jx of [bM - 0.22, bM + 0.22]) {
            block(0.34, 0.42, 0.15, jx, blend(belt, ry, 0.5), s * (B - 0.02), 11875362);
          }
        }
      }
      for (const xx of [b0 + 0.14, bM, aft - 0.16]) { rod([xx, ry, -rw], [xx, ry, rw], 0.028, trim, 8); }
      if ('Rooftop tent' === p.bedRack) {
        const tl = bL + 0.05, tw = 1.04 * rw;
        block(tl, 0.07, 2 * tw, bM, ry + 0.06, 0, trim); pin('tent', b0 + 0.08, ry + 0.1, 0, 'bed');
        const liftH = p.tentOpen ? 0.88 : 0;
        if (p.tentOpen) {
          // Canvas wedge walls
          for (const s of [-1, 1]) {
            add(
              surface([
                b0 + 0.1, ry + 0.1, s * tw * 0.94, aft - 0.06, ry + 0.1, s * tw * 0.94, aft - 0.06, ry + 0.1 + liftH,
                s * tw * 0.94,
              ]),
              6055e3,
            );
          }
          quad(
            [aft - 0.06, ry + 0.1, 0.94 * -tw], [aft - 0.06, ry + 0.1, 0.94 * tw],
            [aft - 0.06, ry + 0.1 + liftH, 0.94 * tw], [aft - 0.06, ry + 0.1 + liftH, 0.94 * -tw], 5133898,
          );
          // Tent window flap
          block(0.02, 0.38, 0.72, aft - 0.045, ry + 0.48, 0, 2896428);
        }
        // Hardshell wedge lid
        const ang = Math.atan2(liftH, tl);
        block(tl, 0.09, 2.02 * tw, bM, ry + 0.14 + 0.5 * liftH, 0, 2238769, ang);
        block(0.94 * tl, 0.025, 2.04 * tw, bM, ry + 0.11 + 0.5 * liftH, 0, accent, ang); use('bed');
      }
      // Side awning roller
      pin('awning', bM, ry + 0.02, 0.9 * B, 'bed'); cyl(0.055, bL - 0.1, bM, ry + 0.02, 0.9 * B, trim, 'x', 10);
      if ('Overland' === p.aero) {
        block(bL - 0.14, 0.022, 1.35, bM, ry - 0.1, 0.9 * B + 0.7, 14669763, 0, 0, 0.14);
        for (const s of [-1, 1]) {
          rod(
            [bM + s * (0.42 * bL), ry - 0.18, 0.9 * B + 1.34], [bM + s * (0.42 * bL), 0.02, 0.9 * B + 1.34], 0.02,
            metal, 6,
          );
        }
      }
      use('bed');
    }
    pin('tailgate', aft - 0.05, sill + 0.28, 0, 'bed');
    block(0.1, belt - sill - 0.26, 1.66 * B, aft - 0.05, (belt + sill) / 2 + 0.12, 0, paint);
    block(0.04, 0.06, 0.3, aft + 0.01, belt - 0.12, 0, trim);
    mark('4X4', aft + 0.014, belt - 0.3, -0.52 * B, 0.08, metal, PI / 2); use();
    block(0.2, 0.2, 1.96 * B, aft - 0.02, sill + 0.04, 0, trim); plate(aft + 0.09, sill + 0.05, 1);
  }
  return done();
}

export default createAsset;
