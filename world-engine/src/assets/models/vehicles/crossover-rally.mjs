// Terra Cross, a crossover fitted out for rough tracks.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, mix, blend, between, ease, bell, line, shade,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#c95a32', accent: '#e8aa2e', trim: '#1d232a', metal: '#b2bcc4', rubber: '#191c20', glass: '#273b4e',
  interior: '#453e38', lamp: '#fff4d6', tail: '#ff2924', mud: '#7d5a3b',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  curvature: {
    type: 'range', label: 'Body curvature', default: 62, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sculpt the hood, shoulders, haunches and roof crown.',
  },
  roofHeight: {
    type: 'range', label: 'Roof height', default: 1.66, min: 1.54, max: 1.84, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Height of the roof crown and greenhouse glazing.',
  },
  bodyWidth: {
    type: 'range', label: 'Body width', default: 1.92, min: 1.8, max: 2.08, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Respace wheel tracks, fenders, doors and seating.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 2.74, min: 2.52, max: 3.04, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Distance between axle centres. Rebuilds the cabin span.',
  },
  rake: {
    type: 'range', label: 'Windshield rake', default: 48, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Sweep the A-pillar and windshield transition.',
  },
  lift: {
    type: 'range', label: 'Ride height', default: 0.08, min: 0, max: 0.22, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Air or coilover suspension lift above stock height.',
  },
  aero: {
    type: 'choice', label: 'Body profile', default: 'Trail', options: ['Street', 'Sport', 'Trail'], affects: 'geometry',
    describe: 'Stance, cladding, aero and trim preset.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Beadlock',
    options: ['Beadlock', 'Split spoke', 'Turbine', 'Five star', 'Aero disc'], affects: 'geometry',
    describe: 'Rebuild the wheel centres, spoke pattern and tire tread.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 18, min: 18, max: 22, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Diameter of the alloy rim.',
  },
  roofState: {
    type: 'choice', label: 'Roof', default: 'Panoramic', options: ['Panoramic', 'Hardtop', 'Sunroof open'],
    affects: 'geometry', describe: 'Continuous glass roof, painted panel or framed sunroof opening.',
  },
  roofGear: {
    type: 'choice', label: 'Roof gear', default: 'Expedition basket',
    options: ['Expedition basket', 'Crossbars', 'Rooftop tent', 'None'], affects: 'geometry',
    describe: 'Trail basket with traction boards, cargo case and LED bar.',
  },
  frontTrim: {
    type: 'choice', label: 'Front guard', default: 'Rally bar & lamps', options: ['Rally bar & lamps', 'Clean skid'],
    affects: 'geometry', describe: 'Tubular rally nudge bar with quad auxiliary LED lamps.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  rearDoor: { axis: 'y', range: [0, 68], describe: 'Open left rear door', motion: 'rotate' },
  rightRearDoor: { axis: 'y', range: [0, -68], describe: 'Open right rear door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  liftgate: { axis: 'z', range: [0, 94], describe: 'Lift hatch', motion: 'rotate' },
  hood: { axis: 'z', range: [0, -40], describe: 'Lift hood', motion: 'rotate' }, ...rolling,
};
export const detach = [
  'door', 'rightDoor', 'rearDoor', 'rightRearDoor', 'steering', 'liftgate', 'hood', 'roof', 'interior',
];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, g, use, pin, block, cyl, rod, ring, lens, patch, pod, rail, mark, plate, splatter, seat, steer, chassis, done,
  } = bench({ id: 'crossover-rally', COLORWAYS, params, rig }, user);
  const race = 'Track' === p.aero, sport = 'Sport' === p.aero || race;
  const paint = C.paint, trim = C.trim, black = 593171, silver = C.metal, accent = C.accent;
  const cladCol = trim;
  const Y = p.lift ?? 0;
  const H = p.roofHeight + Y, B = 0.5 * p.bodyWidth, xf = -p.wheelbase / 2, xr = -xf;
  const front = xf - 0.82;
  const aft = xr + 0.82;
  const c = p.curvature / 100;
  const sill = 0.28 + Y;
  const mid = 1.07 + Y;
  const nose = 0.89 + Y;
  const boot = 1.06 + Y;
  const start = xf + 0.16;
  const end = aft - 0.14;
  const roofIn = start + 0.52 + 0.0041 * p.rake;
  const roofOut = end - 0.36;
  const d0 = xf + 0.448 + 0.055, d1 = xr - 0.448 - 0.048, split = blend(d0, d1, 0.53);
  const axleB = B - 0.032;
  g.userData.footprint = { wheelbase: p.wheelbase, width: 2 * B }; chassis([xf, xr], axleB, 0.392, 'offroad', Y + 0);
  block(aft - front - 0.72, 0.088, 1.42 * B, (aft + front) / 2, sill + 0.055, 0, trim);
  block(xr - xf - 0.52, 0.08, 1.68 * B, 0, sill + 0.03, 0, black);
  const frontW = (x) => 1 - ease((x - front) / 0.54);
  const tailW = (x) => ease((x - (aft - 0.44)) / 0.44);
  const haunch = (x) => bell(x - xf, 0.62) + bell(x - xr, 0.66) * 1;
  const width = (x) => B * (0.958 + (0.024 + 0.018 * c) * haunch(x) - 0.052 * frontW(x) - 0.044 * tailW(x));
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
    const fRound = 0.095 + 0.165 * c;
    const rRound = 0.075 + 0.145 * c;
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
    const dome = 0.028 + 0.022 * c;
    const crease = 0.02 * bell(Math.abs(k) - 0.72, 0.15);
    return railY(x) + dome * (1 - k * k) ** 2 - c * crease * (1 - k ** 8);
  };
  const deck = (x, k) => { const z = k * width(x) * 0.868, y = deckY(x, k); return [bow(x, y, z), y, z]; };
  const cross = line(24, -1, 1);
  const leading = (x, k) => x - 0.125 * bell(x - start, 0.38) * (1 - k * k);
  const trailing = (x, k) => x + 0.072 * bell(x - end, 0.36) * (1 - k * k);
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
  // Anti-glare matte hood graphic
  patch(
    line(12, front + 0.26, start - 0.08), line(10, -0.38, 0.38),
    (x, k) => { const [u, y, v] = deck(leading(x, k), k); return [u, y + 0.005, v]; }, trim,
  );
  use();
  // Greenhouse curve: upright for Monolith, sloping coupe for Valkyrie, crisp for Kestrel/Terra
  const greenhouse = (x, k) => {
    const lead = x <= 0.05;
    const t = lead ? between(x, start, 0.05) : between(x, end, 0.05);
    const a = lead ? between(x, start, roofIn) : between(x, end, roofOut);
    const cx = lead ? leading(x, k) : trailing(x, k);
    const pLead = 1.35 + 0.58 * c;
    const pRear = 5.4 + 2.2 * c;
    const rise = 1 - (1 - t) ** (lead ? pLead : pRear);
    const crown = H - (0.032 + 0.028 * c) * k * k - 0.024 * k ** 8;
    const h = deckY(cx, k) + (crown - deckY(cx, k)) * rise;
    const tumble = 0.112 + 0.036 * c;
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
  // Windshield & A-pillars
  const pillarCol = paint;
  patch(line(18, start, roofIn), cross, greenhouse, C.glass, true);
  for (const [x, d] of [[start, 0.01], [roofIn, -0.002]]) { rail((k) => greenhouse(x + d, k), -1, 1, 0.014, trim, 24); }
  for (const s of [-1, 1]) {
    rail((k) => greenhouse(start + 0.06 + 0.035 * k, k * s), 0.08, 0.78, 0.008, black, 10);
    rail((x) => greenhouse(x, s), start, roofIn, 0.036, pillarCol, 20);
  }
  // Roof & Roof Gear
  pin('roof', 0.05, H, 0);
  const pano = 'Panoramic' === p.roofState, sunOpen = 'Sunroof open' === p.roofState;
  const roofCol = pano ? 1055011 : paint;
  if (sunOpen) {
    const s0 = blend(roofIn, roofOut, 0.18), s1 = blend(roofIn, roofOut, 0.58);
    patch(line(8, roofIn, s0), cross, greenhouse, roofCol); patch(line(10, s1, roofOut), cross, greenhouse, roofCol);
    for (const s of [-1, 1]) { patch(line(8, s0, s1), line(5, 0.62 * s, s), greenhouse, roofCol); }
    for (const xx of [s0, s1]) { rail((k) => greenhouse(xx, k), -0.62, 0.62, 0.015, trim, 12); }
    for (const s of [-1, 1]) { rail((x) => greenhouse(x, 0.62 * s), s0, s1, 0.015, trim, 10); }
  } else { patch(line(20, roofIn, roofOut), cross, greenhouse, roofCol); }
  for (const s of [-1, 1]) { rail((x) => greenhouse(x, s), roofIn, roofOut, 0.038, pillarCol, 22); }
  const gear = p.roofGear || 'None';
  if ('None' !== gear) {
    const rx0 = roofIn + 0.14, rx1 = roofOut - 0.12, rz = 0.66 * B;
    for (const s of [-1, 1]) {
      rail((x) => { const q = greenhouse(x, 0.84 * s); q[1] += 0.048; return q; }, rx0, rx1, 0.022, trim, 14);
      for (const xx of [rx0 + 0.08, rx1 - 0.08]) {
        const q = greenhouse(xx, 0.84 * s);
        rod(q, [q[0], q[1] + 0.052, q[2]], 0.02, trim, 6);
      }
    }
    const barY = H + 0.048;
    const bars = 'Expedition basket' === gear ? 4 : 2;
    for (let i = 0; i < bars; i++) {
      const bx = blend(rx0 + 0.16, rx1 - 0.16, 1 === bars ? 0.5 : i / (bars - 1));
      block(0.055, 0.032, 2.05 * rz, bx, barY, 0, trim);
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
  for (const s of [-1, 1]) { rail((x) => greenhouse(x, s), roofOut, end, 0.042, pillarCol, 16); }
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
    skin(front, xf - 0.448, 14); skin(xr + 0.448, aft, 12);
    for (const x of [xf, xr]) {
      const rimEdge = (ang) => atY(x - 0.448 * cos(ang), 0.392 + 0.448 * sin(ang), s);
      const rings = line(32, 0, PI);
      const cols = rings.map((ang) => {
        const u = x - 0.448 * cos(ang);
        return [u, byHeight(u, 0.392 + 0.448 * sin(ang))];
      });
      patch(cols, 10, ([u, hv], v) => side(u, hv * v, s), paint);
      patch(rings, 2, (ang, u) => { const [ax, ay, az] = rimEdge(ang); return [ax, ay, az - u * s * 0.31]; }, black);
      const flare = 0.072;
      patch(
        rings,
        3,
        (ang, v) => {
          const rad = 0.448 + v * flare;
          return atY(x - rad * cos(ang), 0.392 + rad * sin(ang), s, 0.008 + 0.016 * sin(v * PI) * 1.4);
        },
        cladCol,
      );
      rail((ang) => rimEdge(ang), 0, PI, 0.007, trim, 32);
      for (const k of [-1, 1]) {
        const xx = x + 0.448 * k;
        patch(
          5, 1,
          (u, v) => { const [ax, ay, az] = atY(xx, blend(sill, 0.392, u), s); return [ax, ay, az - 0.29 * s * v]; },
          black,
        );
      }
    }
    skin(xf + 0.448, d0, 3); skin(d1, xr - 0.448, 3);
    function leaf(x0, x1, w0, w1, second) {
      const key = second ? (s > 0 ? 'rearDoor' : 'rightRearDoor') : s > 0 ? 'door' : 'rightDoor';
      pin(key, x0, mid, s * B * 0.92, '', { ratio: -1 }); skin(x0, x1, 20);
      for (const xx of [x0, x1]) {
        rail((t) => side(xx, t, s, 0.003), 0, 1, 0.004, black, 14);
        // Lower body cladding & door blade
      }
      patch(line(14, x0, x1), 4, (x, v) => side(x, 0.72 + 0.28 * v, s, 0.012), cladCol);
      rail((x) => side(x, 0.74, s, 0.017), x0 + 0.08, x1 - 0.08, 0.012, accent, 10);
      const wnd = (x, t) => windowSide(x, t, s);
      patch(line(16, w0, w1), 6, wnd, C.glass, true); rail((x) => wnd(x, 0), w0, w1, 0.013, trim, 16);
      rail((x) => wnd(x, 0.985), w0, w1, 0.014, trim, 16); rail((t) => wnd(w1, t), 0, 1, 0.028, trim, 8);
      if (second) {
        rail((t) => wnd(w0, t), 0, 1, 0.024, trim, 8);
        // Flush handle
      }
      const hx = x1 - 0.22;
      patch(6, 2, (u, t) => side(hx + 0.15 * u, 0.22 + 0.026 * t, s, 0.005), trim);
      if (!second) {
        const mx = d0 + 0.21, my = railY(mx) + 0.09;
        rod(side(mx - 0.06, 0.06, s), [mx + 0.02, my, s * (B + 0.035)], 0.024, trim, 8);
        pod(
          [
            [mx - 0.055, my + 0.015, 0.01, 0.04], [mx - 0.015, my + 0.015, 0.046, 0.085],
            [mx + 0.04, my + 0.012, 0.06, 0.128], [mx + 0.095, my + 0.018, 0.042, 0.108],
          ],
          paint,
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
    patch(line(8, gEnd, end), 5, (x, t) => windowSide(x, t, s), pillarCol);
    rail((x) => side(x, 0, s), q, gEnd, 0.015, trim, 12); rail((t) => windowSide(q, t, s), 0, 1, 0.015, trim, 7);
    rail((t) => windowSide(gEnd, t, s), 0, 1, 0.036, pillarCol, 8);
    // Rocker sill & side step
    const run = line(18, xf + 0.448, xr - 0.448);
    patch(run, 4, (x, v) => side(x, 0.88 + 0.12 * v, s, 0.016), trim);
    rail((x) => side(x, 0.965, s, 0.038), xf + 0.448 + 0.08, xr - 0.448 - 0.08, 0.024, trim, 16);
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
  // Valkyrie GT & Terra Cross: sculpted grille + sharp swept LED blades
  const gW = 0.48;
  patch(line(22, -gW, gW), 6, (k, v) => nosePt(k * (0.86 + 0.18 * v), 0.34 + 0.34 * v, 0.012), black);
  for (let j = 0; j < 4; j++) {
    rail((k) => nosePt(k, 0.38 + 0.075 * j, 0.022), 0.88 * -gW, 0.88 * gW, 0.009, 3817544, 14);
  }
  for (const s of [-1, 1]) {
    const lt = (t, u) =>
      nosePt(s * (0.38 + 0.58 * t), 0.22 - 0.08 * t * t + u * (0.13 * sin(PI * t) ** 0.65 + 0.018), 0.012);
    patch(16, 5, lt, black); rail((t) => lt(t, 0.2), 0.04, 0.96, 0.01, C.lamp, 16);
    rail((t) => lt(t, 0.78), 0.18, 0.88, 0.007, C.lamp, 14);
    const duct = (u, v) => nosePt(s * blend(0.56, 0.92, u), blend(0.5, 0.78, v), 0.012);
    patch(10, 5, duct, black);
  }
  if ('Rally bar & lamps' === p.frontTrim) {
    const bx = front - 0.11, by = sill + 0.34;
    for (const s of [-1, 1]) {
      rod([front + 0.02, sill + 0.08, 0.46 * s], [bx, by, 0.46 * s], 0.032, trim, 8);
      ring(0.048, 0.016, front - 0.05, sill + 0.12, 0.58 * s, accent, 'z', 10, 4);
    }
    rod([bx, by, -0.54], [bx, by, 0.54], 0.034, trim, 8);
    for (let i = -1.5; i <= 1.5; i += 1) {
      cyl(0.078, 0.055, bx - 0.02, by + 0.095, 0.24 * i, black, 'x', 14);
      cyl(0.062, 0.02, bx - 0.046, by + 0.095, 0.24 * i, C.lamp, 'x', 14);
    }
  }
  // Rear fascia & full-width tail lightbar (attached to liftgate above bumper)
  patch(line(36, -1, 1), 7, (k, v) => tailPt(k, 0.66 + 0.34 * v, 0.012), cladCol);
  patch(line(18, -0.5, 0.5), 4, (k, v) => tailPt(k, 0.84 + 0.16 * v, 0.022), silver); use('liftgate');
  patch(line(36, -1, 1), 12, (k, v) => tailPt(k, 0.66 * v, 0), paint);
  rail((k) => tailPt(k, 0.24 - 0.06 * k ** 4, 0.012), -0.96, 0.96, 0.032, black, 32);
  rail((k) => tailPt(k, 0.24 - 0.06 * k ** 4, 0.032), -0.94, 0.94, 0.014, C.tail, 32);
  plate(aft + 0.018, blend(boot, sill, 0.48), 1); mark('AWD', aft + 0.014, boot - 0.16, -0.52, 0.052, silver, PI / 2);
  use();
  for (const s of [-1, 1]) {
    for (const dx of [0]) {
      cyl(0.048, 0.14, aft - 0.03, sill + 0.09, s * (0.58 * B + dx), silver, 'x', 14);
      cyl(0.036, 0.145, aft - 0.025, sill + 0.09, s * (0.58 * B + dx), black, 'x', 14);
    }
  }
  for (const s of [-1, 1]) { splatter(d0, d1, sill + 0.02, s * (B + 0.012), 0.22); }
  return done();
}

export default createAsset;
