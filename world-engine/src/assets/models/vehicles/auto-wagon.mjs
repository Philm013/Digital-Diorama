// Strada, an estate car.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, mix, blend, between, ease, bell, line, shade,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#2361c5', accent: '#3482ee', trim: '#10161f', metal: '#b3bfc9', rubber: '#11151a', glass: '#25354a',
  interior: '#303740', lamp: '#deffff', tail: '#ff2124',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  curvature: {
    type: 'range', label: 'Body curvature', default: 81, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Round the nose, shoulders, lower sill and rear haunches.',
  },
  roofHeight: {
    type: 'range', label: 'Roof height', default: 1.51, min: 1.36, max: 1.71, step: 0.01, unit: 'm',
    affects: 'geometry', describe: 'Height of the roof crown and the glass surround.',
  },
  bodyWidth: {
    type: 'range', label: 'Body width', default: 1.92, min: 1.8, max: 2.08, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Respace wheel tracks, fenders, seats and shoulder lines.',
  },
  wheelbase: {
    type: 'range', label: 'Wheelbase', default: 2.89, min: 2.67, max: 3.21, step: 0.01, unit: 'm', affects: 'geometry',
    describe: 'Distance between the axle centres. Rebuilds the passenger cell.',
  },
  rake: {
    type: 'range', label: 'Windshield rake', default: 44, min: 0, max: 100, step: 1, unit: '%', affects: 'geometry',
    describe: 'Move the upper A-pillar to tune the sweep of the windshield.',
  },
  wheels: {
    type: 'choice', label: 'Wheel design', default: 'Split spoke',
    options: ['Split spoke', 'Turbine', 'Five star', 'Aero disc'], affects: 'geometry',
    describe: 'Rebuild the wheel centres and spoke pattern.',
  },
  rimSize: {
    type: 'range', label: 'Rim diameter', default: 21, min: 17, max: 22, step: 1, unit: 'in', affects: 'geometry',
    describe: 'Diameter of the alloy rim.',
  },
  roofState: {
    type: 'choice', label: 'Roof', default: 'Panoramic', options: ['Panoramic', 'Hardtop'], affects: 'geometry',
    describe: 'Fit a painted roof, a continuous glass canopy or a removable top.',
  },
  aero: {
    type: 'choice', label: 'Aerodynamics', default: 'Street', options: ['Street', 'Sport', 'Track'],
    affects: 'geometry', describe: 'Diffuser, spoiler and side skirt profiles.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'y', range: [0, 72], describe: 'Open left door', motion: 'rotate' },
  rightDoor: { axis: 'y', range: [0, -72], describe: 'Open right door', motion: 'rotate' },
  rearDoor: { axis: 'y', range: [0, 68], describe: 'Open left rear door', motion: 'rotate' },
  rightRearDoor: { axis: 'y', range: [0, -68], describe: 'Open right rear door', motion: 'rotate' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  spoiler: { axis: 'y', range: [0, 0.137], describe: 'Raise rear spoiler', motion: 'slide' },
  hood: { axis: 'z', range: [0, -43], describe: 'Lift hood', motion: 'rotate' }, ...rolling,
};
export const detach = [
  'door', 'rightDoor', 'rearDoor', 'rightRearDoor', 'steering', 'spoiler', 'hood', 'roof', 'interior', 'diffuser',
];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, g, use, pin, block, cyl, rod, tube, profile, lens, patch, pod, rail, mark, plate, seat, steer, chassis, done,
  } = bench({ id: 'auto-wagon', COLORWAYS, params, rig }, user);
  const open = 'Open' === p.roofState, race = 'Track' === p.aero, sport = 'Street' !== p.aero;
  const paint = C.paint, trim = C.trim, black = (C.rubber, 461585), silver = C.metal;
  const H = p.roofHeight, B = 0.5 * p.bodyWidth, xf = -p.wheelbase / 2, xr = -xf;
  const front = xf - 1.016, aft = xr + 1.09;
  const c = p.curvature / 100;
  const start = xf + 0.138, end = aft - 0.129;
  const roofIn = start + 0.492 + 0.00485 * p.rake;
  const roofOut = end - 0.312;
  const belt = 0.843 * B;
  const d0 = xf + 0.392 + 0.062, d1 = xr - 0.392 - 0.054;
  const axleB = B - 0.039;
  g.userData.footprint = { wheelbase: p.wheelbase, width: 2 * B }; chassis([xf, xr], axleB, 0.361, 'alloy', -0.059);
  block(aft - front - 0.76, 0.071, 1.38 * B, (aft + front) / 2, 0.233, 0, trim);
  block(xr - xf - 0.55, 0.074, 1.654 * B, 0, 0.169 + 0.036, 0, black);
  const frontWeight = (x) => 1 - ease((x - front) / 0.562);
  const tailWeight = (x) => ease((x - (aft - 0.438)) / 0.438);
  const sideLift = (x) => bell(x - xf, 0.639) + bell(x - xr, 0.693);
  const width = (x) => B * (0.956 + (0.032 + 0.012 * c) * sideLift(x) - 0.057 * frontWeight(x) - 0.046 * tailWeight(x));
  const railY = (x) =>
    0.909 +
    (0.712 - 0.909) * (1 - ease((x - front) / (xf - front + 0.148))) +
    (0.025 + c * 0.046) * sideLift(x) +
    (1.02 - 0.909) * ease((x - 0.408) / (aft - 0.488)) +
    0.023 * c * Math.sin(3 * x) -
    0.025 * c * bell(x - front, 0.092);
  const wSide = (x, v) =>
    width(x) *
    (0.843 +
      0.173 * (1 - (1 - v) ** (2.45 + 3.04 * c)) -
      0.078 * v ** 3 -
      0.037 * bell(x, 0.899) * bell(v - 0.65 + 0.11 * x, 0.207) +
      0.011 * c * bell(v - 0.392, 0.083));
  const drop = (v) => blend(v, 0.5 - 0.5 * cos(v * PI), 0.64 + 0.36 * c);
  const sideY = (x, v) => railY(x) - (railY(x) - 0.169) * drop(v);
  function byHeight(x, h) {
    let l = 0, u = 1;
    for (let i = 0; i < 16; i++) { const v = (l + u) / 2; if (sideY(x, v) > h) { l = v; } else { u = v; } }
    return 0.5 * (l + u);
  }
  // Radius blends into the fascia instead of terminating in a flat bumper slab.
  function bow(x, y, z) {
    const f = Math.abs(z) / B;
    return (
      x +
      frontWeight(x) *
        ((0.101 + 0.184 * c) * f ** 4 +
          0.053 * f * f +
          0.035 * bell(y - 0.169, 0.157) +
          0.081 * bell(y - 0.712, 0.091) -
          0.014 * bell(y - 0.712 + 0.19, 0.114)) -
      tailWeight(x) * ((0.082 + 0.18 * c) * f ** 4 + 0.043 * f * f + 0.038 * bell(y - 0.169, 0.109))
    );
  }
  const side = (x, v, s, delta = 0) => {
    const z = s * wSide(x, v), y = sideY(x, v);
    return [bow(x, y, z), y, z + s * delta];
  };
  const atY = (x, y, s, out = 0) => side(x, byHeight(x, y), s, out);
  const deckY = (x, k) => {
    const valley = 0.059 * sideLift(x) + 0.016 * frontWeight(x);
    const crease = 0.023 * bell(Math.abs(k) - 0.739, 0.171);
    return railY(x) + (0.019 - valley * c) * (1 - k * k) ** 2 - c * crease * (1 - k ** 8);
  };
  const deck = (x, k) => { const z = k * width(x) * 0.843, y = deckY(x, k); return [bow(x, y, z), y, z]; };
  const longitudinal = (a, b, n = 18) => line(n, a, b);
  const cross = line(24, -1, 1);
  const leading = (x, k) => x - 0.145 * bell(x - start, 0.412) * (1 - k * k);
  const trailing = (x, k) => x + 0.062 * bell(x - end, 0.38) * (1 - k * k);
  pin('hood', start, railY(start), 0);
  patch(longitudinal(front, start, 24), cross, (x, k) => deck(leading(x, k), k), paint);
  for (const s of [-1, 1]) {
    const rib = (t, z) => {
      const x = blend(front + 0.222, start, t), k = s * (0.471 + 0.27 * t + z);
      const [u, y, v] = deck(leading(x, k), k);
      return [u, y + 0.0036, v];
    };
    rail((t) => rib(t, 0), 0, 1, 0.0028, shade(paint, 0.312), 27);
    if (race) {
      for (let j = 0; j < 5; j++) {
        const x = xf - 0.315 + 0.048 * j;
        patch(
          2, 8, (u, v) => { const [a, h, b] = deck(x + 0.028 * u, (0.49 + 0.172 * v) * s); return [a, h + 0.01, b]; },
          trim,
        );
      }
    }
  }
  use(); patch(longitudinal(end, aft), cross, (x, k) => deck(trailing(x, k), k), paint);
  const greenhouse = (x, k) => {
    const lead = x <= 0.113;
    const t = lead ? between(x, start, 0.113) : between(x, end, 0.113);
    const a = lead ? between(x, start, roofIn) : between(x, end, roofOut);
    const center = lead ? leading(x, k) : trailing(x, k);
    const rise = 1 - (1 - t) ** (lead ? 1.24 + 0.625 * c : 6.77 + 3 * c);
    const crown = H - (0.044 + 0.028 * c) * k * k - 0.035 * k ** 8;
    const h = deckY(center, k) + (crown - deckY(center, k)) * rise;
    const span = 0.843 * width(x) - (0.085 + 0.048 * c) * rise - 0.025 * a;
    return [center + (lead ? -0.038 : 0.028) * Math.sin(PI * a) * (1 - k * k), h, k * span];
  };
  const windowSide = (x, t, s) => {
    const q = mix(side(x, 0, s), greenhouse(x, s), t);
    q[2] += 0.026 * s * sin(Math.PI * t) * between((q[1] - railY(x) + 0.064) / 0.169);
    return q;
  };
  pin('interior', 0, 0.169, 0);
  for (const s of [-1, 1]) {
    const z = 0.397 * B * s;
    seat(-0.278, 0.376, z, 0.509); lens(0.129 - 0.278, 0.522, z, 0.123, 0.153, 0.262, C.interior);
    seat(0.846, 0.39, z, 0.556);
    rod([0.125 - 0.278, 0.363, z - 0.2 * s], [0.24 - 0.278, 0.81, z + 0.24 * s], 0.018, trim, 5);
  }
  block(0.358, 0.156, 1.854 * belt, -0.879, 0.764, 0, trim);
  block(0.267, 0.118, 0.408, -0.789, 0.909 - 0.059, 0.403, black);
  block(0.028, 0.125, 0.282, -0.715, 0.892, 0, black, -0.126);
  block(0.018, 0.087, 0.252, -0.702, 0.892, 0, 4355215, -0.126);
  block(0.81, 0.113, 0.207, -0.278 - 0.132, 0.349, 0, trim); steer(-0.552, 0.909 - 0.09, 0.397); use();
  patch(longitudinal(start, roofIn, 18), cross, greenhouse, C.glass, true);
  for (const [x, d] of [[start, 0.011], [roofIn, -0.002]]) { rail((k) => greenhouse(x + d, k), -1, 1, 0.012, trim, 28); }
  for (const s of [-1, 1]) {
    rail((k) => greenhouse(start + 0.064 + 0.037 * k, k * s), 0.073, 0.794, 0.008, black, 12);
    rail((x) => greenhouse(x, s), start, roofIn, 0.033, paint, 23);
  }
  pin('roof', 0.113, H, 0);
  if (!open) {
    const roof = 'Panoramic' === p.roofState ? 1055011 : paint;
    patch(longitudinal(roofIn, roofOut, 22), cross, greenhouse, roof);
    patch(longitudinal(roofOut, end, 18), cross, greenhouse, C.glass, true);
    for (const x of [roofOut, end]) { rail((k) => greenhouse(x, k), -1, 1, 0.018, trim, 26); }
    for (let j = 1; j < 8; j++) {
      rail((k) => greenhouse(blend(roofOut, end, j / 9), k), -0.948, 0.948, 0.00165, 11888953, 16);
    }
    for (const s of [-1, 1]) {
      rail((x) => greenhouse(x, s), roofIn, roofOut, 0.038, paint, 28);
      rail((x) => greenhouse(x, s), roofOut, end, 0.044, paint, 20);
      rail(
        (x) => { const v = greenhouse(x, 0.869 * s); v[1] += 0.047; return v; }, roofIn + 0.062, roofOut - 0.212, 0.023,
        silver,
      );
    }
  } else {
    patch(line(15, 0.258, end), cross, (x, k) => deck(x, k), paint);
    for (const s of [-1, 1]) {
      const z = 0.401 * s;
      tube(
        [
          [0.479 - 0.278, 0.909, z - 0.189], [0.469 - 0.278, 0.909 + 0.279, z - 0.148], [0.186, 1.226, z + 0.15],
          [0.174, 0.909, z + 0.191],
        ],
        0.035,
        silver,
        8,
        16,
      );
      lens(0.493, 0.926, z, 0.422, 0.108, 0.232, paint);
    }
  }
  use();
  // For each wheel solve the local panel parameter at the actual circular cut line.
  for (const s of [-1, 1]) {
    const skin = (a, b, n) => patch(line(n, a, b), 14, (x, v) => side(x, v, s), paint);
    skin(front, xf - 0.392, 17); skin(xr + 0.392, aft, 14);
    for (const x of [xf, xr]) {
      const rimEdge = (angle) => {
        const u = x - 0.392 * cos(angle), y = 0.361 + 0.392 * sin(angle);
        return atY(u, y, s);
      };
      const wheelRings = line(36, 0, PI);
      const columns = wheelRings.map((angle) => {
        const u = x - 0.392 * cos(angle);
        return [u, byHeight(u, 0.361 + 0.392 * sin(angle))];
      });
      patch(columns, 10, ([u, h], v) => side(u, h * v, s), paint);
      patch(
        wheelRings, 2, (angle, u) => { const [a, h, b] = rimEdge(angle); return [a, h, b - u * s * 0.291]; }, black,
      );
      patch(
        wheelRings,
        3,
        (angle, v) => {
          const radius = 0.392 + v * 0.015;
          return atY(x - radius * cos(angle), 0.361 + radius * sin(angle), s, 0.004 + 0.005 * sin(v * PI));
        },
        paint,
      );
      rail((a) => rimEdge(a), 0, PI, 0.006, trim, 39);
      for (const k of [-1, 1]) {
        const xx = x + 0.392 * k;
        patch(
          6, 1, (u, v) => { const [a, y, z] = atY(xx, blend(0.169, 0.361, u), s); return [a, y, z - 0.279 * s * v]; },
          black,
        );
      }
    }
    skin(xf + 0.392, d0, 3); skin(d1, xr - 0.392, 3);
    function leaf(a, b, left, right, second) {
      const key = second ? (s > 0 ? 'rearDoor' : 'rightRearDoor') : s > 0 ? 'door' : 'rightDoor';
      pin(key, a, 0.909, s * B * 0.919, '', { ratio: -1 }); skin(a, b, 27);
      for (const x of [a, b]) { rail((t) => side(x, t, s, 0.003), 0, 1, 0.004, black, 18); }
      if (!open) {
        const wnd = (x, t) => windowSide(x, t, s);
        patch(line(23, left, right), 6, wnd, C.glass, true); rail((x) => wnd(x, 0), left, right, 0.012, trim, 23);
        rail((x) => wnd(x, 0.982), left, right, 0.014, trim, 23);
        rail((t) => wnd(right, t), 0, 1, 0.029, trim, 8);
        if (second) { rail((t) => wnd(left, t), 0, 1, 0.024, trim, 8); }
      }
      const hx = b - 0.247;
      const handle = (v, t) => side(hx + 0.162 * v, 0.249 + 0.027 * t, s, 0.005);
      patch(9, 2, handle, trim); rail((t) => handle(t, 0.633), 0.069, 0.931, 0.0046, silver, 6);
      if (!second) {
        const m = d0 + 0.233;
        const y = railY(m) + 0.086;
        rod(side(m - 0.076, 0.069, s), [m + 0.016, y, s * (B + 0.031)], 0.023, trim, 9);
        pod(
          [
            [m - 0.054, y + 0.016, 0.008, 0.037], [m - 0.019, y + 0.014, 0.041, 0.078],
            [m + 0.036, y + 0.011, 0.054, 0.12], [m + 0.092, y + 0.018, 0.037, 0.102],
          ],
          trim,
          14,
          0.81,
          s * (B + 0.061),
        );
        lens(m + 0.092, y + 0.018, s * (B + 0.064), 0.006, 0.031, 0.083, silver);
        rail((t) => [m - 0.011, y + 0.016, s * (B + 0.047 + 0.113 * t)], 0, 1, 0.005, C.lamp, 6);
      }
      use();
    }
    const q = xr + 0.123;
    leaf(d0, 0.104, start, 0.104, false);
    leaf(0.104, d1, 0.104, q, true);
    if (!open) {
      const glassEnd = end - 0.127;
      patch(line(12, q, glassEnd), 5, (x, t) => windowSide(x, t, s), C.glass, true);
      patch(line(10, glassEnd, end), 6, (x, t) => windowSide(x, t, s), paint);
      rail((x) => side(x, 0, s), q, glassEnd, 0.017, trim, 14); rail((t) => windowSide(q, t, s), 0, 1, 0.013, trim, 8);
      rail((t) => windowSide(glassEnd, t, s), 0, 1, 0.044, paint, 9);
    }
    const run = line(27, xf + 0.392, xr - 0.392);
    patch(run, 6, (x, v) => side(x, 0.838 + 0.162 * v, s, 0.017), trim);
    rail((x) => side(x, 0.908, s, 0.019), run[0], run[run.length - 1], 0.015, paint, 28);
    if (sport) {
      rail((x) => side(x, 0.972, s, 0.048), xf + 0.392, xr - 0.394, 0.024, black, 25);
      if (race) {
        for (let i = 0; i < 4; i++) {
          const x = xf + 0.472 + 0.044 * i;
          rail((v) => side(x - 0.093 * v, v, s, 0.017), 0.258, 0.524, 0.012, trim, 9);
        }
      }
    }
  }
  // Surface-following light signatures, ducts and lower valance.
  const face = (x, k, v, out = 0) => {
    const z = wSide(x, v) * k, y = blend(deckY(x, k), 0.169, drop(v));
    return [bow(x, y, z) + Math.sign(x) * out, y, z];
  };
  const nosePt = (k, v, d = 0.005) => face(front, k, v, d), tailPt = (k, v, d = 0.005) => face(aft, k, v, d);
  for (const x of [front, aft]) { patch(line(48, -1, 1), 21, (k, v) => face(x, k, v), paint); }
  const tr = (t, s) => s * (0.327 + 0.667 * t);
  for (const s of [-1, 1]) {
    const light = (t, u) => nosePt(tr(t, s), 0.288 - 0.097 * t * t + u * (0.154 * sin(PI * t) ** 0.62 + 0.015), 0.011);
    patch(24, 6, light, black); rail((t) => light(t, 0.231), 0.024, 0.979, 0.009, C.lamp, 23);
    rail((t) => light(t, 0.741), 0.042, 0.84, 0.011, C.lamp, 19);
    for (let i = 0; i < 3; i++) {
      const k = 0.53 + 0.108 * i;
      rail((t) => light(k + 0.021 * t, t), 0.23, 0.79, 0.008, C.lamp, 4);
    }
    rail((t) => side(front + 0.294 * t, 0.143 - 0.036 * sin(PI * t), s, 0.005), 0, 1, 0.012, trim, 10);
    rail((t) => side(front + 0.258 * t, 0.145 - 0.036 * sin(PI * t), s, 0.008), 0, 0.94, 0.005, C.lamp, 10);
    const duct = (u, v) =>
      nosePt(
        s * blend(0.543 + 0.131 * (1 - v), 0.971 - 0.071 * (1 - v) ** 2, u),
        blend(0.564 - 0.088 * u, 0.884 - 0.06 * u, v), 0.012,
      );
    patch(16, 8, duct, black);
    for (let j = 0; j < 3; j++) { rail((u) => duct(u, 0.369 + 0.162 * j), 0.055, 0.953, 0.012, 3159360, 14); }
    rail((t) => duct(0.824, t), 0.123, 0.989, 0.014, paint, 9);
    rail((t) => tailPt(t * s, 0.337 - 0.137 * t ** 4, 0.011), 0, 1, 0.026, black, 24);
    rail((t) => tailPt(t * s, 0.337 - 0.137 * t ** 4, 0.038), 0, 1, 0.012, C.tail, 24);
    for (let k = 0; k < 3; k++) {
      rail((t) => tailPt(s * (0.617 + 0.103 * k + 0.035 * t), 0.223 + 0.131 * t, 0.019), 0, 1, 0.009, C.tail, 4);
    }
    cyl(0.059, 0.137, aft - 0.053, 0.268, 0.596 * s, silver, 'x', 20);
    cyl(0.047, 0.139, aft - 0.049, 0.268, 0.596 * s, black, 'x', 20);
  }
  rail((k) => nosePt(k, 0.342, 0.011), -0.364, 0.364, 0.031, trim, 23);
  rail((k) => nosePt(k, 0.314, 0.035), -0.364, 0.364, 0.01, silver, 26);
  patch(line(26, -1, 1), 5, (k, t) => nosePt(k * (0.324 + 0.105 * t), 0.341 + 0.254 * t, 0.01), black);
  for (let n = -8; n <= 8; n++) { rail((v) => nosePt(0.039 * n, 0.38 + 0.172 * v, 0.026), 0, 1, 0.012, trim, 4); }
  const intake = (k, t) => nosePt(k * (0.415 + 0.228 * t), blend(0.58 - 0.027 * k * k, 0.948, t), 0.012);
  patch(line(26, -1, 1), 6, intake, black);
  for (let j = -7; j <= 7; j++) { rail((t) => intake(j / 7.79, t), 0.173, 0.95, 0.006, 3159097, 6); }
  for (let i = -1; i <= 1; i++) {
    const x = front + 0.132, z = 0.029 * i;
    const v = deck(x, 0);
    block(0.059, 0.011, 0.015, v[0], v[1] + 0.006, z, trim, 0.193, -0.34);
  }
  pin('diffuser', aft, 0.169, 0);
  patch(line(40, -1, 1), 6, (k, t) => nosePt(k, 0.897 + 0.103 * t, 0.042 * t + 0.01), black);
  rail((k) => nosePt(k, 0.983, 0.044), -0.999, 0.999, race ? 0.034 : 0.019, trim, 38);
  patch(line(30, -1, 1), 8, (k, t) => tailPt(k, 0.679 + 0.321 * t, 0.016), trim);
  for (let j = -4; j <= 4; j++) { block(0.262, 0.085, 0.016, aft - 0.059, 0.193, 0.16 * j, black, 0.109); }
  use(); plate(aft + 0.012, 0.169 + 0.271, 1); mark('EV', aft + 0.009, 1.02 - 0.19, -0.45, 0.049, silver, PI / 2);
  pin('spoiler', aft - 0.102, 1.02, 0);
  const height = 1.02 + (race ? 0.204 : sport ? 0.064 : 0.027);
  for (const s of [-1, 1]) { block(0.08, 0.239, 0.033, aft - 0.181, height - 0.113, 0.527 * s, trim, -0.18); }
  patch(
    line(28, -1, 1),
    6,
    (k, u) => [
      aft - 0.218 + 0.201 * u - 0.103 * k ** 4, height - 0.022 * (1 - u) + 0.029 * k ** 4,
      k * B * (race ? 0.978 : 0.847),
    ],
    sport ? trim : paint,
  );
  rail(
    (k) => [aft - 0.016 - 0.103 * k ** 4, height + 0.029 * k ** 4, k * B * (race ? 0.978 : 0.847)], -1, 1, 0.013,
    sport ? trim : paint, 32,
  );
  if (race) {
    for (const s of [-1, 1]) {
      profile(
        [
          [aft - 0.345, height - 0.033], [aft - 0.1, height - 0.047], [aft - 0.056, height + 0.076],
          [aft - 0.36, height + 0.028],
        ],
        0.019,
        0.974 * B * s,
        trim,
      );
    }
  }
  return done();
}

export default createAsset;
