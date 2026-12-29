// Monolith EV, a large electric SUV.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, mix, blend, between, ease, bell, line, shade,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#d8d5cc', accent: '#e59d24', trim: '#141c24', metal: '#c4cdd4', rubber: '#13171c', glass: '#223347',
  interior: '#6f5a47', lamp: '#e6ffff', tail: '#ff2626',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  curvature: {
    type: 'range', label: 'Body curvature', default: 54, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sculpt the hood, shoulders, haunches and roof crown.',
  },
  roofHeight: {
    type: 'range', label: 'Roof height', default: 1.88, min: 1.76, max: 2.06, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Height of the roof crown and greenhouse glazing.',
  },
  bodyWidth: {
    type: 'range', label: 'Body width', default: 2.06, min: 1.94, max: 2.22, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Respace wheel tracks, fenders, doors and seating.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 3.08, min: 2.86, max: 3.38, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Distance between axle centres. Rebuilds the cabin span.',
  },
  rake: {
    type: 'range', label: 'Windshield rake', default: 36, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sweep the A-pillar and windshield transition.',
  },
  lift: {
    type: 'range', label: 'Ride height', default: 0.04, min: 0, max: 0.22, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Air or coilover suspension lift above stock height.',
  },
  aero: {
    type: 'choice', label: 'Body profile', default: 'Street', options: ['Street', 'Sport', 'Trail'],
    affects: 'geometry', describe: 'Stance, cladding, aero and trim preset.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Aero disc',
    options: ['Aero disc', 'Split spoke', 'Turbine', 'Five star', 'Beadlock'], affects: 'geometry',
    describe: 'Rebuild the wheel centres, spoke pattern and tire tread.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 21, min: 18, max: 22, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Diameter of the alloy rim.',
  },
  roofState: {
    type: 'choice', label: 'Roof', default: 'Panoramic', options: ['Panoramic', 'Hardtop', 'Sunroof open'],
    affects: 'geometry', describe: 'Continuous glass roof, painted panel or framed sunroof opening.',
  },
  roofGear: {
    type: 'choice', label: 'Roof gear', default: 'None',
    options: ['None', 'Crossbars', 'Aero cargo box', 'Rooftop tent'], affects: 'geometry',
    describe: 'Adventure roof equipment.',
  },
  frontTrim: {
    type: 'choice', label: 'Front bumper', default: 'Clean EV', options: ['Clean EV', 'Tow hooks & skid'],
    affects: 'geometry', describe: 'Recovery shackles and brushed skid plate.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  rearDoor: { axis: 'y', range: [0, 68], describe: 'Open left rear door', motion: 'rotate' },
  rightRearDoor: { axis: 'y', range: [0, -68], describe: 'Open right rear door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  liftgate: { axis: 'z', range: [0, 95], describe: 'Raise liftgate', motion: 'rotate' },
  thirdRow: { axis: 'z', range: [0, 92], describe: 'Fold third row', motion: 'rotate' },
  hood: { axis: 'z', range: [0, -42], describe: 'Open frunk', motion: 'rotate' }, ...rolling,
};
export const detach = [
  'door', 'rightDoor', 'rearDoor', 'rightRearDoor', 'steering', 'liftgate', 'thirdRow', 'hood', 'roof', 'interior',
];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, g, use, pin, block, rod, ring, lens, patch, pod, rail, mark, plate, seat, steer, chassis, done } =
    bench({ id: 'suv-luxury-ev', COLORWAYS, params, rig }, user);
  const rugged = 'Trail' === p.aero;
  const race = 'Track' === p.aero, sport = 'Sport' === p.aero || race;
  const paint = C.paint, trim = C.trim, black = 593171, silver = C.metal, accent = C.accent;
  const cladCol = trim;
  const Y = p.lift ?? 0;
  const H = p.roofHeight + Y, B = 0.5 * p.bodyWidth, xf = -p.wheelbase / 2, xr = -xf;
  const front = xf - 0.92;
  const aft = xr + 1.08;
  const c = p.curvature / 100;
  const archR = 0.425 + 0.038 + (rugged ? 0.018 : 0);
  const sill = 0.27 + Y;
  const mid = 1.19 + Y;
  const nose = 1.06 + Y;
  const boot = 1.18 + Y;
  const start = xf + 0.22;
  const end = aft - 0.12;
  const roofIn = start + 0.44 + 0.0041 * p.rake;
  const roofOut = end - 0.22;
  const d0 = xf + archR + 0.055, d1 = xr - archR - 0.048, split = blend(d0, d1, 0.53);
  const axleB = B - 0.032;
  g.userData.footprint = { wheelbase: p.wheelbase, width: 2 * B }; chassis([xf, xr], axleB, 0.425, 'alloy', Y + 0.04);
  block(aft - front - 0.72, 0.088, 1.42 * B, (aft + front) / 2, sill + 0.055, 0, trim);
  block(xr - xf - 0.52, 0.08, 1.68 * B, 0, sill + 0.03, 0, black);
  const frontW = (x) => 1 - ease((x - front) / 0.42);
  const tailW = (x) => ease((x - (aft - 0.36)) / 0.36);
  const haunch = (x) => bell(x - xf, 0.62) + bell(x - xr, 0.66) * 1;
  const width = (x) => B * (0.958 + (0.024 + 0.018 * c) * haunch(x) - 0.032 * frontW(x) - 0.028 * tailW(x));
  const railY = (x) =>
    mid +
    (nose - mid) * (1 - ease((x - front) / (xf - front + 0.18))) +
    (0.012 + c * 0.024) * haunch(x) +
    (boot - mid) * ease((x - 0.35) / (aft - 0.38)) -
    0.018 * c * bell(x - front, 0.09);
  const wSide = (x, v) =>
    width(x) *
    (0.868 +
      0.148 * (1 - (1 - v) ** (2.5 + 2.6 * c)) -
      0.068 * v ** 3 -
      0.028 * bell(x, 0.92) * bell(v - 0.62, 0.21) +
      0.012 * c * bell(v - 0.34, 0.09));
  const drop = (v) => blend(v, 0.5 - 0.5 * cos(v * PI), 0.58 + 0.42 * c);
  const sideY = (x, v) => railY(x) - (railY(x) - sill) * drop(v);
  function byHeight(x, h) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 16; i++) { const v = (lo + hi) / 2; if (sideY(x, v) > h) { lo = v; } else { hi = v; } }
    return 0.5 * (lo + hi);
  }
  function bow(x, y, z) {
    const f = Math.abs(z) / B;
    const fRound = 0.065 + 0.11 * c;
    const rRound = 0.055 + 0.09 * c;
    return (
      x +
      frontW(x) * (fRound * f ** 4 + 0.042 * f * f + 0.032 * bell(y - sill, 0.16) + 0.058 * bell(y - nose, 0.1)) -
      tailW(x) * (rRound * f ** 4 + 0.034 * f * f + 0.028 * bell(y - sill, 0.12))
    );
  }
  const side = (x, v, s, delta = 0) => {
    const z = s * wSide(x, v), y = sideY(x, v);
    return [bow(x, y, z), y, z + s * delta];
  };
  const atY = (x, y, s, out = 0) => side(x, byHeight(x, y), s, out);
  const deckY = (x, k) => {
    const dome = 0.018 + 0.022 * c;
    const crease = 0.014 * bell(Math.abs(k) - 0.72, 0.15);
    return railY(x) + dome * (1 - k * k) ** 2 - c * crease * (1 - k ** 8);
  };
  const deck = (x, k) => { const z = k * width(x) * 0.868, y = deckY(x, k); return [bow(x, y, z), y, z]; };
  const cross = line(24, -1, 1);
  const leading = (x, k) => x - 0.068 * bell(x - start, 0.38) * (1 - k * k);
  const trailing = (x, k) => x + 0.048 * bell(x - end, 0.36) * (1 - k * k);
  // Hood / Frunk
  pin('hood', start, railY(start), 0); patch(line(22, front, start), cross, (x, k) => deck(leading(x, k), k), paint);
  for (const s of [-1, 1]) {
    rail(
      (t) => {
        const x = blend(front + 0.2, start, t), k = s * (0.48 + 0.24 * t);
        const [u, y, v] = deck(leading(x, k), k);
        return [u, y + 0.0035, v];
      },
      0,
      1,
      0.0028,
      shade(paint, 0.38),
      20,
    );
    if (race) {
      for (let j = 0; j < 3; j++) {
        const x = xf - 0.22 + 0.055 * j;
        patch(
          2, 6, (u, v) => { const [a, y, z] = deck(x + 0.028 * u, (0.52 + 0.16 * v) * s); return [a, y + 0.008, z]; },
          trim,
        );
      }
    }
  }
  use();
  // Greenhouse curve: upright for Monolith, sloping coupe for Valkyrie, crisp for Kestrel/Terra
  const greenhouse = (x, k) => {
    const lead = x <= 0.18;
    const t = lead ? between(x, start, 0.18) : between(x, end, 0.18);
    const a = lead ? between(x, start, roofIn) : between(x, end, roofOut);
    const cx = lead ? leading(x, k) : trailing(x, k);
    const pLead = 2.1 + 0.7 * c;
    const pRear = 8.5 + 2.5 * c;
    const rise = 1 - (1 - t) ** (lead ? pLead : pRear);
    const crown = H - (0.032 + 0.028 * c) * k * k - 0.024 * k ** 8;
    const h = deckY(cx, k) + (crown - deckY(cx, k)) * rise;
    const tumble = 0.088 + 0.036 * c;
    const span = 0.868 * width(x) - tumble * rise - 0.018 * a;
    return [cx + (lead ? -0.03 : 0.022) * sin(PI * a) * (1 - k * k), h, k * span];
  };
  const windowSide = (x, t, s) => {
    const q = mix(side(x, 0, s), greenhouse(x, s), t);
    q[2] += 0.024 * s * sin(PI * t) * between((q[1] - railY(x) + 0.06) / 0.16);
    return q;
  };
  // Interior cabin (hollow & furnished)
  const driver = blend(d0, split, 0.52);
  pin('interior', 0, sill, 0);
  for (const s of [-1, 1]) {
    const z = 0.4 * B * s;
    seat(driver, sill + 0.28, z, 0.53); seat(blend(split, d1, 0.55) + 0.14, sill + 0.3, z, 0.57);
  }
  const dash = start + 0.18;
  block(0.38, 0.22, 1.66 * B, dash, mid - 0.15, 0, trim);
  block(0.03, 0.15, 0.46, dash + 0.19, mid + 0.01, 0.12, black, -0.1);
  block(0.02, 0.11, 0.42, dash + 0.205, mid + 0.01, 0.12, 3962518, -0.1);
  block(0.92, 0.18, 0.24, driver - 0.06, sill + 0.24, 0, trim); steer(driver - 0.34, mid - 0.05, 0.4 * B); use();
  pin('thirdRow', xr + 0.18, sill + 0.38, 0);
  for (const s of [-1, 1]) { seat(xr + 0.14, sill + 0.32, s * B * 0.38, 0.58); }
  use();
  // Windshield & A-pillars
  patch(line(18, start, roofIn), cross, greenhouse, C.glass, true);
  for (const [x, d] of [[start, 0.01], [roofIn, -0.002]]) { rail((k) => greenhouse(x + d, k), -1, 1, 0.014, trim, 24); }
  for (const s of [-1, 1]) {
    rail((k) => greenhouse(start + 0.06 + 0.035 * k, k * s), 0.08, 0.78, 0.008, black, 10);
    rail((x) => greenhouse(x, s), start, roofIn, 0.036, 1055011, 20);
  }
  // Roof & Roof Gear
  pin('roof', 0.18, H, 0);
  const sunOpen = 'Sunroof open' === p.roofState;
  const roofCol = 1055011;
  if (sunOpen) {
    const s0 = blend(roofIn, roofOut, 0.18), s1 = blend(roofIn, roofOut, 0.58);
    patch(line(8, roofIn, s0), cross, greenhouse, roofCol); patch(line(10, s1, roofOut), cross, greenhouse, roofCol);
    for (const s of [-1, 1]) { patch(line(8, s0, s1), line(5, 0.62 * s, s), greenhouse, roofCol); }
    for (const xx of [s0, s1]) { rail((k) => greenhouse(xx, k), -0.62, 0.62, 0.015, trim, 12); }
    for (const s of [-1, 1]) { rail((x) => greenhouse(x, 0.62 * s), s0, s1, 0.015, trim, 10); }
  } else { patch(line(20, roofIn, roofOut), cross, greenhouse, roofCol); }
  for (const s of [-1, 1]) { rail((x) => greenhouse(x, s), roofIn, roofOut, 0.038, 1055011, 22); }
  const gear = p.roofGear || 'None';
  if ('None' !== gear) {
    const rx0 = roofIn + 0.14, rx1 = roofOut - 0.12, rz = 0.66 * B;
    for (const s of [-1, 1]) {
      rail(
        (x) => { const q = greenhouse(x, 0.84 * s); q[1] += 0.048; return q; }, rx0, rx1, 0.022, rugged ? trim : silver,
        14,
      );
      for (const xx of [rx0 + 0.08, rx1 - 0.08]) {
        const q = greenhouse(xx, 0.84 * s);
        rod(q, [q[0], q[1] + 0.052, q[2]], 0.02, trim, 6);
      }
    }
    const barY = H + 0.048;
    const bars = 'Expedition basket' === gear ? 4 : 2;
    for (let i = 0; i < bars; i++) {
      const bx = blend(rx0 + 0.16, rx1 - 0.16, 1 === bars ? 0.5 : i / (bars - 1));
      block(0.055, 0.032, 2.05 * rz, bx, barY, 0, rugged ? trim : silver);
      for (const s of [-1, 1]) {
        const q = greenhouse(bx, 0.84 * s);
        rod(q, [bx, barY, s * rz * 0.96], 0.018, trim, 6);
      }
    }
    if ('Aero cargo box' === gear) {
      const bm = (rx0 + rx1) / 2, bl = Math.min(1.85, rx1 - rx0 + 0.25);
      pod(
        [
          [bm - 0.5 * bl, barY + 0.11, 0.05, 0.26], [bm - 0.34 * bl, barY + 0.2, 0.14, 0.38],
          [bm + 0.26 * bl, barY + 0.22, 0.16, 0.4], [bm + 0.5 * bl, barY + 0.12, 0.06, 0.3],
        ],
        trim,
        16,
        0.65,
      );
    } else if ('Expedition basket' === gear) {
      const bl = Math.max(1.1, rx1 - rx0 - 0.14), bm = (rx0 + rx1) / 2, bw = 0.92 * rz;
      for (const s of [-1, 1]) {
        rod([bm - bl / 2, barY + 0.14, s * bw], [bm + bl / 2, barY + 0.14, s * bw], 0.02, trim, 6);
        rod([bm - bl / 2, barY + 0.03, s * bw], [bm - bl / 2, barY + 0.14, s * bw], 0.018, trim, 6);
        rod([bm + bl / 2, barY + 0.03, s * bw], [bm + bl / 2, barY + 0.14, s * bw], 0.018, trim, 6);
      }
      for (const endX of [bm - bl / 2, bm + bl / 2]) {
        rod([endX, barY + 0.14, -bw], [endX, barY + 0.14, bw], 0.02, trim, 6);
        // Traction boards & rugged case inside basket
      }
      block(0.88, 0.045, 0.26, bm + 0.08, barY + 0.09, 0.42 * -bw, accent);
      block(0.62, 0.22, 0.44, bm - 0.18, barY + 0.16, 0.32 * bw, 2831162);
      block(0.06, 0.055, 1.75 * bw, bm - bl / 2 - 0.03, barY + 0.11, 0, black);
      block(0.02, 0.034, 1.65 * bw, bm - bl / 2 - 0.065, barY + 0.11, 0, C.lamp);
    } else if ('Rooftop tent' === gear) {
      const bm = (rx0 + rx1) / 2, tl = Math.min(1.95, rx1 - rx0 + 0.3), tw = 0.98 * rz;
      block(tl, 0.08, 2 * tw, bm, barY + 0.06, 0, trim);
      pod(
        [
          [bm - 0.5 * tl, barY + 0.19, 0.09, 0.94 * tw], [bm - 0.32 * tl, barY + 0.22, 0.12, tw],
          [bm + 0.36 * tl, barY + 0.22, 0.12, tw], [bm + 0.5 * tl, barY + 0.18, 0.08, 0.94 * tw],
        ],
        2501941,
        14,
        0.52,
      );
      block(0.92 * tl, 0.022, 2.02 * tw, bm, barY + 0.12, 0, accent);
    }
  }
  use();
  // Rear liftgate (real hinged opening including rear glass & upper deck)
  pin('liftgate', roofOut, H - 0.04, 0); patch(line(16, roofOut, end), cross, greenhouse, C.glass, true);
  for (const x of [roofOut, end]) { rail((k) => greenhouse(x, k), -1, 1, 0.018, trim, 22); }
  for (let j = 1; j < 8; j++) {
    rail((k) => greenhouse(blend(roofOut, end, j / 9), k), -0.93, 0.93, 0.0017, 11888953, 14);
  }
  for (const s of [-1, 1]) { rail((x) => greenhouse(x, s), roofOut, end, 0.042, 1055011, 16); }
  patch(line(10, end, aft), cross, (x, k) => deck(trailing(x, k), k), paint);
  // Roofline spoiler seated directly on the curved trailing edge of the roof
  patch(
    line(20, -0.98, 0.98),
    4,
    (k, u) => {
      const base = greenhouse(roofOut - 0.03, k);
      return [base[0] + 0.19 * u, base[1] + 0.012 - 0.018 * u, base[2]];
    },
    sport ? trim : roofCol,
  );
  const spMid = greenhouse(roofOut - 0.03, 0);
  block(0.026, 0.016, 0.72 * B, spMid[0] + 0.19 - 0.01, spMid[1] + 0.006 - 0.018, 0, C.tail); use();
  // Sculpted side panels with exact circular wheel-arch cutouts & rugged cladding
  for (const s of [-1, 1]) {
    const skin = (a, b, n) => patch(line(n, a, b), 14, (x, v) => side(x, v, s), paint);
    skin(front, xf - archR, 14); skin(xr + archR, aft, 12);
    for (const x of [xf, xr]) {
      const rimEdge = (ang) => atY(x - archR * cos(ang), 0.425 + archR * sin(ang), s);
      const rings = line(32, 0, PI);
      const cols = rings.map((ang) => {
        const u = x - archR * cos(ang);
        return [u, byHeight(u, 0.425 + archR * sin(ang))];
      });
      patch(cols, 10, ([u, hv], v) => side(u, hv * v, s), paint);
      patch(rings, 2, (ang, u) => { const [ax, ay, az] = rimEdge(ang); return [ax, ay, az - u * s * 0.31]; }, black);
      const flare = 0.042;
      patch(
        rings,
        3,
        (ang, v) => {
          const rad = archR + v * flare;
          return atY(x - rad * cos(ang), 0.425 + rad * sin(ang), s, 0.008 + 0.016 * sin(v * PI) * 1);
        },
        cladCol,
      );
      rail((ang) => rimEdge(ang), 0, PI, 0.007, trim, 32);
      for (const k of [-1, 1]) {
        const xx = x + k * archR;
        patch(
          5, 1,
          (u, v) => { const [ax, ay, az] = atY(xx, blend(sill, 0.425, u), s); return [ax, ay, az - 0.29 * s * v]; },
          black,
        );
      }
    }
    skin(xf + archR, d0, 3); skin(d1, xr - archR, 3);
    function leaf(x0, x1, w0, w1, second) {
      const key = second ? (s > 0 ? 'rearDoor' : 'rightRearDoor') : s > 0 ? 'door' : 'rightDoor';
      pin(key, x0, mid, s * B * 0.92, '', { ratio: -1 }); skin(x0, x1, 20);
      for (const xx of [x0, x1]) {
        rail((t) => side(xx, t, s, 0.003), 0, 1, 0.004, black, 14);
        // Lower body cladding & door blade
      }
      patch(line(14, x0, x1), 4, (x, v) => side(x, 0.84 + (1 - 0.84) * v, s, 0.012), cladCol);
      rail((x) => side(x, 0.81, s, 0.015), x0 + 0.04, x1 - 0.04, 0.011, silver, 12);
      const wnd = (x, t) => windowSide(x, t, s);
      patch(line(16, w0, w1), 6, wnd, C.glass, true); rail((x) => wnd(x, 0), w0, w1, 0.013, trim, 16);
      rail((x) => wnd(x, 0.985), w0, w1, 0.014, trim, 16); rail((t) => wnd(w1, t), 0, 1, 0.028, trim, 8);
      if (second) {
        rail((t) => wnd(w0, t), 0, 1, 0.024, trim, 8);
        // Flush handle
      }
      const hx = x1 - 0.22;
      patch(6, 2, (u, t) => side(hx + 0.15 * u, 0.22 + 0.026 * t, s, 0.005), silver);
      if (!second) {
        const mx = d0 + 0.21, my = railY(mx) + 0.09;
        rod(side(mx - 0.06, 0.06, s), [mx + 0.02, my, s * (B + 0.035)], 0.024, trim, 8);
        pod(
          [
            [mx - 0.055, my + 0.015, 0.01, 0.04], [mx - 0.015, my + 0.015, 0.046, 0.085],
            [mx + 0.04, my + 0.012, 0.06, 0.128], [mx + 0.095, my + 0.018, 0.042, 0.108],
          ],
          trim,
          12,
          0.8,
          s * (B + 0.068),
        );
        lens(mx + 0.095, my + 0.018, s * (B + 0.07), 0.006, 0.035, 0.088, silver);
        rail((t) => [mx - 0.01, my + 0.016, s * (B + 0.05 + 0.115 * t)], 0, 1, 0.005, C.lamp, 5);
      }
      use();
    }
    const q = xr + 0.18;
    leaf(d0, split, start, split, false); leaf(split, d1, split, q, true);
    // Rear quarter window & C/D pillar
    const gEnd = end - 0.18;
    patch(line(10, q, gEnd), 5, (x, t) => windowSide(x, t, s), C.glass, true);
    patch(line(8, gEnd, end), 5, (x, t) => windowSide(x, t, s), 1055011);
    rail((x) => side(x, 0, s), q, gEnd, 0.015, trim, 12); rail((t) => windowSide(q, t, s), 0, 1, 0.015, trim, 7);
    rail((t) => windowSide(gEnd, t, s), 0, 1, 0.036, 1055011, 8);
    // Rocker sill & side step
    const run = line(18, xf + archR, xr - archR);
    patch(run, 4, (x, v) => side(x, 0.88 + 0.12 * v, s, 0.016), trim);
    rail((x) => side(x, 0.965, s, 0.038), xf + archR + 0.08, xr - archR - 0.08, 0.024, rugged ? trim : silver, 16);
  }
  // Front & rear fascias
  const face = (x, k, v, out = 0) => {
    const z = wSide(x, v) * k, y = blend(deckY(x, k), sill, drop(v));
    return [bow(x, y, z) + Math.sign(x) * out, y, z];
  };
  const nosePt = (k, v, d = 0.006) => face(front, k, v, d), tailPt = (k, v, d = 0.006) => face(aft, k, v, d);
  patch(line(40, -1, 1), 18, (k, v) => face(front, k, v), paint);
  // Lower bumper cladding & skid plates
  patch(line(36, -1, 1), 6, (k, v) => nosePt(k, 0.72 + 0.28 * v, 0.014), cladCol);
  patch(line(20, -0.52, 0.52), 4, (k, v) => nosePt(k, 0.84 + 0.16 * v, 0.024), silver);
  // Distinct front lighting & grille per vehicle
  // Monolith EV: full-width glowing stadium lightbar + vertical oval projector pods
  rail((k) => nosePt(k, 0.24, 0.014), -0.94, 0.94, 0.032, black, 32);
  rail((k) => nosePt(k, 0.24, 0.032), -0.92, 0.92, 0.015, C.lamp, 32);
  for (const s of [-1, 1]) {
    const [lx, ly, lz] = nosePt(0.68 * s, 0.3, 0.024);
    lens(lx, ly, lz, 0.042, 0.125, 0.075, black); lens(lx - 0.014, ly, lz, 0.028, 0.098, 0.054, C.lamp);
    lens(lx - 0.02, ly + 0.032, lz, 0.018, 0.028, 0.028, 16777215);
    lens(lx - 0.02, ly - 0.032, lz, 0.018, 0.028, 0.028, 16777215);
  }
  if ('Tow hooks & skid' === p.frontTrim) {
    for (const s of [-1, 1]) {
      const q = nosePt(0.42 * s, 0.87, 0.05);
      ring(0.048, 0.016, q[0], q[1], q[2], accent, 'z', 10, 4);
    }
  }
  // Rear fascia & full-width tail lightbar (attached to liftgate above bumper)
  patch(line(36, -1, 1), 7, (k, v) => tailPt(k, 0.66 + 0.34 * v, 0.012), cladCol);
  patch(line(18, -0.5, 0.5), 4, (k, v) => tailPt(k, 0.84 + 0.16 * v, 0.022), silver); use('liftgate');
  patch(line(36, -1, 1), 12, (k, v) => tailPt(k, 0.66 * v, 0), paint);
  rail((k) => tailPt(k, 0.24 - 0.06 * k ** 4, 0.012), -0.96, 0.96, 0.032, black, 32);
  rail((k) => tailPt(k, 0.24 - 0.06 * k ** 4, 0.032), -0.94, 0.94, 0.014, C.tail, 32);
  plate(aft + 0.018, blend(boot, sill, 0.48), 1); mark('EV', aft + 0.014, boot - 0.16, -0.52, 0.052, silver, PI / 2);
  use();
  return done();
}

export default createAsset;
