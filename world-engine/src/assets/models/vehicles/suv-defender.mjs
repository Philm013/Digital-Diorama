// Bastion 110, an expedition off-roader.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, blend, between, line,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#667863', accent: '#e07b28', trim: '#1c2329', metal: '#b7c0c6', rubber: '#1a1d21', glass: '#263a4c',
  interior: '#7d5d3f', lamp: '#eefcff', tail: '#ff2824', mud: '#7a593a',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  curvature: {
    type: 'range', label: 'Body curvature', default: 36, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Round the clamshell hood, door skins and roof crown.',
  },
  roofHeight: {
    type: 'range', label: 'Roof height', default: 1.98, min: 1.86, max: 2.18, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Cabin headroom and safari roof height.',
  },
  bodyWidth: {
    type: 'range', label: 'Body width', default: 2.04, min: 1.92, max: 2.2, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Track width, flared arches and body shell.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 3.02, min: 2.78, max: 3.32, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Axle spacing and 4-door cabin length.',
  },
  rake: {
    type: 'range', label: 'Windshield rake', default: 26, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Upright or raked A-pillar angle.',
  },
  lift: {
    type: 'range', label: 'Suspension lift', default: 0.08, min: 0, max: 0.26, step: 0.02, unit: 'm',
    affects: 'geometry', describe: 'Off-road air/coil suspension lift.',
  },
  aero: {
    type: 'choice', label: 'Body profile', default: 'Overland', options: ['Street', 'Trail', 'Overland'],
    affects: 'geometry', describe: 'Expedition stance and trim preset.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Beadlock',
    options: ['Beadlock', 'Five star', 'Split spoke', 'Turbine', 'Aero disc'], affects: 'geometry',
    describe: 'Rebuild the beadlock ring, alloy spokes and tire tread lugs.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 19, min: 17, max: 22, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Alloy rim diameter.',
  },
  roofState: {
    type: 'choice', label: 'Roof', default: 'Contrast hardtop',
    options: ['Contrast hardtop', 'Body-color', 'Safari panoramic'], affects: 'geometry',
    describe: 'Painted, classic cream contrast or dark panoramic roof.',
  },
  overlandKit: {
    type: 'choice', label: 'Expedition kit', default: 'Full expedition',
    options: ['Full expedition', 'Roof rack only', 'Clean'], affects: 'geometry',
    describe: 'Roof rack, lightbar, side ladder, gear box and recovery boards.',
  },
  snorkel: {
    type: 'toggle', label: 'Raised snorkel', default: true, affects: 'geometry',
    describe: 'A-pillar mounted raised air intake.',
  },
  bullBar: {
    type: 'toggle', label: 'Steel bull bar', default: true, affects: 'geometry', describe: 'Tubular front brush guard.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  rearDoor: { axis: 'y', range: [0, 68], describe: 'Open left rear door', motion: 'rotate' },
  rightRearDoor: { axis: 'y', range: [0, -68], describe: 'Open right rear door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  frontAxle: { axis: 'x', range: [-13, 13], describe: 'Front articulation', motion: 'rotate' },
  rearAxle: { axis: 'x', range: [13, -13], describe: 'Rear articulation', motion: 'rotate' },
  tailgate: { axis: 'y', range: [0, -95], describe: 'Swing rear door', motion: 'rotate' },
  hood: { axis: 'z', range: [0, -42], describe: 'Lift hood', motion: 'rotate' },
  winch: { axis: 'z', range: [0, 360], describe: 'Wind winch', motion: 'rotate' }, ...rolling,
};
export const detach = [
  'door', 'rightDoor', 'rearDoor', 'rightRearDoor', 'steering', 'frontAxle', 'rearAxle', 'tailgate', 'hood', 'winch',
  'roof',
];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, g, use, pin, block, cyl, rod, tube, profile, ring, quad, patch, arch, glass, mark, plate, splatter, seat,
    steer, chassis, done,
  } = bench({ id: 'suv-defender', COLORWAYS, params, rig }, user);
  const paint = C.paint, trim = C.trim, black = 856600, metal = C.metal, accent = C.accent;
  const c = (p.curvature ?? 35) / 100, Y = p.lift ?? 0;
  const B = 0.5 * p.bodyWidth, r = 0.435;
  const wb = p.wheelbase;
  const xf = -wb / 2, xr = wb / 2;
  const axles = [xf, xr];
  const front = xf - 0.86;
  const aft = xr + 0.94;
  const sill = 0.46 + Y;
  const belt = 1.29 + Y;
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
    const cowl = xf + 0.32, aTop = cowl + 0.34 + rakeShift, rTop = aft - 0.18;
    const d0 = xf + 0.483 + 0.05, d1 = xr - 0.483 - 0.05, split = blend(d0, d1, 0.53);
    const roofCol =
      'Contrast hardtop' === p.roofState ? 15921126 : 'Safari panoramic' === p.roofState ? 1055011 : paint;
    // Floor & interior
    block(aft - front - 0.36, 0.1, 1.76 * B, (aft + front) / 2, sill + 0.06, 0, black);
    for (const s of [-1, 1]) {
      seat(blend(d0, split, 0.52), sill + 0.22, s * B * 0.4, 0.54);
      seat(blend(split, d1, 0.58), sill + 0.24, s * B * 0.4, 0.56);
    }
    block(0.38, 0.28, 1.72 * B, cowl + 0.14, belt - 0.18, 0, trim);
    block(0.03, 0.16, 0.38, cowl + 0.34, belt - 0.02, 0, black);
    block(0.02, 0.12, 0.34, cowl + 0.355, belt - 0.02, 0, 4160143); steer(cowl + 0.46, belt - 0.04, 0.4 * B);
    // Sculpted clamshell hood with checker-plate shoulder pads
    pin('hood', cowl, belt, 0);
    patch(
      line(20, front, cowl),
      line(20, -1, 1),
      (x, k) => {
        const u = between(x, front, cowl), f = 1 - u;
        const w = B * (0.95 - 0.08 * f * f);
        const y = belt - 0.08 * f * f + (0.022 + 0.038 * c) * (1 - k * k) * sin(PI * (0.12 + 0.8 * u)) - 0.045 * k ** 6;
        return [x + 0.06 * f * k ** 4, y, k * w];
      },
      paint,
    );
    for (const s of [-1, 1]) { block(0.56, 0.018, 0.24, blend(front, cowl, 0.68), belt + 0.004, s * B * 0.72, black); }
    use();
    // Front fascia, square-bezel circular halo LED headlights & grille
    patch(
      line(24, -1, 1),
      line(10, 0, 1),
      (k, v) => {
        const y = blend(sill + 0.12, belt - 0.08, v);
        const z = k * B * 0.88;
        return [front + 0.06 * k ** 4 + 0.02 * (1 - v) * (1 - v), y, z];
      },
      paint,
    );
    block(0.08, 0.36, 1.04 * B, front + 0.01, belt - 0.34, 0, black);
    for (let i = 0; i < 3; i++) { block(0.09, 0.035, 0.96 * B, front - 0.005, belt - 0.44 + 0.1 * i, 0, trim); }
    for (const s of [-1, 1]) {
      block(0.09, 0.28, 0.34, front + 0.02, belt - 0.3, s * B * 0.68, black);
      ring(0.095, 0.018, front - 0.025, belt - 0.3, s * B * 0.68, C.lamp, 'x', 20, 5);
      cyl(0.058, 0.03, front - 0.02, belt - 0.3, s * B * 0.68, 14413567, 'x', 14);
      block(0.04, 0.04, 0.08, front - 0.025, belt - 0.3, s * (0.68 * B + 0.14), 16753434);
    }
    // High-clearance front bumper + optional bull bar & winch
    block(0.22, 0.24, 1.92 * B, front + 0.02, sill + 0.08, 0, trim);
    block(0.24, 0.14, 1.12 * B, front - 0.01, sill + 0.05, 0, metal);
    for (const s of [-1, 1]) { ring(0.055, 0.018, front - 0.12, sill + 0.04, s * B * 0.52, accent, 'z', 10, 4); }
    if (p.bullBar) {
      for (const s of [-1, 1]) {
        tube(
          [
            [front - 0.04, sill + 0.12, 0.58 * s], [front - 0.18, sill + 0.36, 0.58 * s],
            [front - 0.16, belt - 0.18, 0.52 * s],
          ],
          0.038,
          trim,
          8,
          10,
        );
      }
      rod([front - 0.16, belt - 0.18, -0.56], [front - 0.16, belt - 0.18, 0.56], 0.038, trim, 8);
      rod([front - 0.18, sill + 0.38, -0.6], [front - 0.18, sill + 0.38, 0.6], 0.034, trim, 8);
    }
    pin('winch', front - 0.09, sill + 0.22, 0); cyl(0.065, 0.36, front - 0.09, sill + 0.22, 0, metal, 'z', 12);
    for (let i = -5; i <= 5; i++) { ring(0.068, 0.009, front - 0.09, sill + 0.22, 0.028 * i, 4475988, 'z', 10, 4); }
    use(); plate(front - 0.11, sill + 0.05, -1); mark('BASTION', front - 0.015, belt - 0.14, 0, 0.058, metal, -PI / 2);
    // Side panels, squared-arch flares, 4 framed doors, iconic floating C-pillar square
    const gZ = 0.86 * B, rZ = 0.8 * B;
    for (const s of [-1, 1]) {
      const fender = (cx, x0, x1, t0, t1) => {
        const pts = [[x0, sill], [x0, t0], [x1, t1], [x1, sill], [cx + 0.483, sill]];
        for (let i = 0; i <= 16; i++) { pts.push([cx + 0.483 * cos((i * PI) / 16), r + 0.483 * sin((i * PI) / 16)]); }
        pts.push([cx - 0.483, sill]); profile(pts, 0.14, s * (B - 0.09), paint, 0.015);
        arch(cx, r, s * (B - 0.01), 0.479, 0.078, 0.14, trim);
        arch(cx, r, s * (B - 0.12), 0.483 - 0.018, 0.025, 0.16, black);
      };
      fender(xf, front + 0.06, d0, belt - 0.08, belt); fender(xr, d1, aft - 0.06, belt, belt);
      // Side vents behind front arch
      block(0.12, 0.22, 0.025, xf + 0.483 + 0.01, belt - 0.2, s * (B - 0.01), black);
      const mkDoor = (x0, x1, isFront) => {
        const name = isFront ? (1 === s ? 'door' : 'rightDoor') : 1 === s ? 'rearDoor' : 'rightRearDoor';
        pin(name, x0, 0.7 * belt, s * (B - 0.05), '', { ratio: -1 });
        // Smooth slightly-crowned door skin
        patch(
          line(12, x0 + 0.006, x1 - 0.006),
          line(10, 0, 1),
          (x, v) => {
            const y = blend(sill + 0.04, belt, v);
            const z = B * (0.93 + 0.045 * sin(PI * v) + 0.02 * c * sin(PI * between(x, x0, x1)) * sin(PI * v));
            return [x, y, s * z];
          },
          paint,
        );
        block(x1 - x0 - 0.02, belt - sill - 0.08, 0.05, (x0 + x1) / 2, (sill + belt) / 2, s * (B - 0.09), trim);
        block(x1 - x0 - 0.02, 0.18, 0.04, (x0 + x1) / 2, sill + 0.11, s * (B - 0.02), trim);
        const bot0 = isFront ? cowl + 0.02 : x0 + 0.02, top0 = isFront ? aTop : x0 + 0.02, top1 = x1 - 0.02;
        glass(
          [bot0, belt, s * gZ], [x1 - 0.02, belt, s * gZ], [top1, H - 0.1, s * rZ], [top0, H - 0.1, s * rZ], 0.032,
          black,
        );
        block(0.16, 0.038, 0.028, x1 - 0.18, belt - 0.14, s * (B + 0.005), trim);
        if (isFront) {
          rod([x0 + 0.14, belt + 0.02, s * gZ], [x0 + 0.18, belt + 0.14, s * (B + 0.08)], 0.028, trim, 6);
          block(0.14, 0.2, 0.22, x0 + 0.2, belt + 0.16, s * (B + 0.11), trim);
          block(0.02, 0.16, 0.18, x0 + 0.27, belt + 0.16, s * (B + 0.11), metal);
        }
        use();
      };
      mkDoor(d0, split, true); mkDoor(split, d1, false);
      // Floating gloss-black pillars & signature body-color C-pillar square panel
      rod([cowl, belt, s * gZ], [aTop, H - 0.08, s * rZ], 0.048, black, 6);
      const q0 = d1, qMid = d1 + 0.36, q1 = aft - 0.14;
      quad([q0, belt, s * gZ], [qMid, belt, s * gZ], [qMid, H - 0.1, s * rZ], [q0, H - 0.1, s * rZ], paint);
      glass([qMid, belt, s * gZ], [q1, belt, s * gZ], [rTop, H - 0.1, s * rZ], [qMid, H - 0.1, s * rZ], 0.034, black);
      rod([q1, belt, s * gZ], [rTop, H - 0.08, s * rZ], 0.052, black, 6);
      // Rock slider / side step
      rod([d0 - 0.04, sill - 0.04, s * (B + 0.02)], [d1 + 0.04, sill - 0.04, s * (B + 0.02)], 0.036, trim, 8);
      if ('Full expedition' === p.overlandKit) {
        if (-1 === s) {
          // Side-mounted expedition gear box
          block(0.62, 0.42, 0.22, qMid + 0.24, belt + 0.32, s * (B + 0.02), 2502197);
          block(0.56, 0.03, 0.24, qMid + 0.24, belt + 0.32, s * (B + 0.02), accent);
        } else {
          // Side roof-access ladder
          for (const lx of [qMid + 0.1, qMid + 0.38]) {
            rod([lx, sill + 0.36, s * (B + 0.06)], [lx, H + 0.02, s * (rZ + 0.08)], 0.018, trim, 6);
          }
          for (let j = 0; j < 6; j++) {
            const ly = blend(sill + 0.44, H - 0.04, j / 5), lz = blend(B + 0.06, rZ + 0.08, j / 5);
            rod([qMid + 0.1, ly, s * lz], [qMid + 0.38, ly, s * lz], 0.014, metal, 5);
          }
        }
      }
      splatter(d0, d1, sill + 0.02, s * (B + 0.004), 0.18);
    }
    // Snorkel
    if (p.snorkel) {
      tube(
        [
          [cowl - 0.32, belt - 0.12, -(B - 0.02)], [cowl - 0.02, belt + 0.02, -(B + 0.05)],
          [aTop - 0.04, H + 0.04, -(rZ + 0.06)], [aTop - 0.18, H + 0.09, -(rZ + 0.04)],
        ],
        0.055,
        trim,
        8,
        12,
      );
      // Windshield
    }
    glass([cowl, belt, -gZ], [cowl, belt, gZ], [aTop, H - 0.09, rZ], [aTop, H - 0.09, -rZ], 0.036, black);
    // Rounded-shoulder roof + alpine safari windows + expedition rack
    pin('roof', 0, H, 0);
    patch(
      line(18, aTop - 0.02, rTop + 0.02),
      line(18, -1, 1),
      (x, k) => {
        const u = between(x, aTop, rTop), endDrop = 0.04 * (1 - sin(PI * (0.08 + 0.84 * u)));
        const y = H - 0.055 * k ** 6 + (0.012 + 0.024 * c) * (1 - k * k) - endDrop;
        return [x, y, k * (rZ + 0.03)];
      },
      roofCol,
    );
    // Alpine skylights along rear roof edge
    for (const s of [-1, 1]) {
      block(0.92, 0.025, 0.14, blend(d1, rTop, 0.48), H - 0.01, s * (rZ - 0.14), C.glass, 0, 0, 0.28 * s);
    }
    if ('Clean' !== p.overlandKit) {
      const rx0 = aTop + 0.12, rx1 = rTop - 0.1, ry = H + 0.11, rw = rZ - 0.06;
      for (const s of [-1, 1]) {
        rod([rx0, ry, s * rw], [rx1, ry, s * rw], 0.026, trim, 6);
        for (let i = 0; i < 4; i++) {
          const xx = blend(rx0 + 0.08, rx1 - 0.08, i / 3);
          rod([xx, H - 0.02, s * rw], [xx, ry, s * rw], 0.02, trim, 6);
        }
      }
      for (let i = 0; i < 7; i++) { const xx = blend(rx0, rx1, i / 6); block(0.04, 0.025, 2.02 * rw, xx, ry, 0, trim); }
      // Front LED lightbar
      block(0.08, 0.075, 1.85 * rw, rx0 - 0.04, ry + 0.02, 0, black);
      block(0.025, 0.046, 1.74 * rw, rx0 - 0.08, ry + 0.02, 0, C.lamp);
      if ('Full expedition' === p.overlandKit) {
        block(1.05, 0.045, 0.32, rx1 - 0.68, ry + 0.05, 0.45 * -rw, accent);
        block(0.78, 0.26, 0.54, rx0 + 0.62, ry + 0.16, 0.3 * rw, 2896956);
        block(0.48, 0.32, 0.2, rx1 - 0.42, ry + 0.18, 0.58 * rw, 12072740);
      }
    }
    use();
    // Rear side-swinging tailgate + full-size spare wheel
    block(0.18, 0.22, 1.92 * B, aft - 0.02, sill + 0.08, 0, trim);
    for (const s of [-1, 1]) {
      block(0.12, belt - sill - 0.12, 0.22, aft - 0.06, (belt + sill) / 2 + 0.04, s * (B - 0.14), paint);
      for (const ty of [belt - 0.22, belt - 0.42]) { block(0.06, 0.12, 0.14, aft + 0.01, ty, s * (B - 0.14), C.tail); }
    }
    pin('tailgate', aft - 0.04, 0.8 * belt, -(B - 0.28));
    block(0.1, belt - sill - 0.14, 1.36 * B, aft - 0.05, (belt + sill) / 2 + 0.04, 0, paint);
    glass(
      [aft - 0.05, belt, 0.68 * B], [aft - 0.05, belt, 0.68 * -B], [rTop, H - 0.1, 0.86 * -rZ],
      [rTop, H - 0.1, 0.86 * rZ], 0.038, black, true,
    );
    // Full-size spare tire
    cyl(0.4089, 0.26, aft + 0.15, belt - 0.02, 0.08, C.rubber, 'x', 22);
    cyl(0.2262, 0.06, aft + 0.27, belt - 0.02, 0.08, metal, 'x', 14);
    cyl(0.24 * r, 0.08, aft + 0.28, belt - 0.02, 0.08, trim, 'x', 10); plate(aft + 0.02, sill + 0.28, 1); use();
  }
  return done();
}

export default createAsset;
