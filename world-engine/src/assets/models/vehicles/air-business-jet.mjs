// Business jet.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, poser, night, PI, sin, cos, blend, between, ease, line, dome,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#f5fcff', accent: '#e58f28', trim: '#182e4b', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#b68e56', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  span: {
    type: 'range', label: 'Wingspan', default: 12.2, min: 10.6, max: 14.1, step: 0.1, unit: 'm', affects: 'geometry',
    describe: 'Distance between the wing tips.',
  },
  length: {
    type: 'range', label: 'Fuselage length', default: 13.2, min: 11.8, max: 14.6, step: 0.1, unit: 'm',
    affects: 'geometry', describe: 'Respace the cabin windows, empennage and engines.',
  },
  winglets: {
    type: 'toggle', label: 'Winglets', default: true, affects: 'geometry', describe: 'Swept composite winglets.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  gear: { axis: 'z', range: [0, -75], describe: 'Retract landing gear', motion: 'rotate', driver: 'gear' },
  fans: { axis: 'x', range: [0, 360], describe: 'Spin turbofans', motion: 'rotate', driver: 'rotor' },
  flaps: { axis: 'z', range: [0, -32], describe: 'Lower flaps', motion: 'rotate' },
};
export const detach = ['gear', 'fans', 'flaps', 'tail', 'engines'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, block, cyl, rod, profile, ring, lens, patch, pod, rail, mark, done } = bench(
    { id: 'air-business-jet', COLORWAYS, params, rig }, user,
  );
  const a = 0.5 * p.length, wing = 0.5 * p.span, tip = -a, aft = a;
  const paint = C.paint, trim = C.trim, accent = C.accent, silver = C.metal, dark = C.rubber;
  const head = tip + 2.843, tail = a - 3.277;
  // Elliptical fuselage loft with a rising, narrowing tail cone.
  const crossSection = (x) => {
    const t = between(x, tip, head), f = dome((1 - t) ** 1.73), g = ease((x - tail) / (aft - tail));
    return [x, 1.825 + 0.169 * t + 0.54 * g, 0.031 + 0.859 * f - 0.721 * g, 0.048 + 0.843 * f - 0.731 * g];
  };
  const point = (x, t, d = 0.005) => {
    const [u, y, r, b] = crossSection(x);
    return [u, y + (r + d) * cos(t), (b + d) * sin(t)];
  };
  const sections = [...line(21, tip, head).slice(0, -1), head, tail, ...line(14, tail, aft).slice(1)].map(crossSection);
  pod(sections, paint, 32, 1);
  for (const s of [-1, 1]) {
    // Three swept cockpit lites and an evenly spaced cabin window run.
    for (let j = 0; j < 3; j++) {
      const startRoll = 0.43 * j + 0.045;
      const cockpit = (u, v) => {
        const t = startRoll + 0.425 * u;
        return point(tip + 1.193 + 1.257 * t + 0.487 * v, s * (t + 0.006) * (0.974 - 0.134 * v), 0.024);
      };
      patch(6, 6, cockpit, C.glass, true);
      patch(6, 6, (u, v) => { const [x, y, z] = cockpit(u, v); return [x, y - 0.013, 0.987 * z]; }, trim);
      for (const t of [0, 1]) {
        rail((u) => cockpit(u, t), 0, 1, 0.021, trim, 8); rail((u) => cockpit(t, u), 0, 1, 0.019, trim, 8);
      }
    }
    const n = Math.floor((tail - head - 0.92) / 0.762);
    for (let j = 0; j < n; j++) {
      const x = head + 0.666 + 0.774 * j;
      lens(x, 2.271, 0.826 * s, 0.156, 0.238, 0.095, trim);
      lens(x, 2.274, 0.855 * s, 0.115, 0.193, 0.086, C.glass, true);
    }
    for (const [t, r, c] of [[1.64, 0.059, trim], [1.749, 0.039, accent]]) {
      rail(
        (x) => point(x, s * (t - 0.19 * ease((x - tail + 1.372) / 2.224)), 0.009), tip + 0.837, aft - 0.491, r, c, 48,
      );
    }
    // Low swept wing, root fairing, aileron cut and position lamp.
    const wingPt = (u, v, face = 1) => {
      const w = blend(2.751, 0.577, u), x = 2.981 * u - 1.21 + w * v;
      return [
        x, 1.354 + 0.426 * u + face * (0.025 + 0.111 * (1 - u)) * Math.sin(PI * v) ** 0.591, s * blend(0.512, wing, u),
      ];
    };
    for (const dir of [-1, 1]) { patch(8, 12, (u, v) => wingPt(u, v, dir), paint); }
    rail((t) => wingPt(t, 0.798), 0.14, 0.96, 0.015, silver, 21); rail((t) => wingPt(t, 0), 0, 1, 0.026, silver, 20);
    if (p.winglets) {
      patch(
        6, 6, (u, v) => [1.771 + 0.482 * u + v * (0.576 - 0.287 * u), 1.78 + 0.766 * u, s * (wing + 0.191 * u)], trim,
      );
      rod([2.253, 2.547, s * (wing + 0.191)], [2.532, 2.547, s * (wing + 0.191)], 0.041, accent);
    }
    lens(1.846, 1.798, s * wing, 0.159, 0.067, 0.092, s > 0 ? C.tail : 1366420);
    pin(1 === s ? 'flaps' : 'portFlap', 1.257, 1.474, s, '', { drive: 'flaps' });
    patch(
      line(7, 0.149, 0.719), 5,
      (u, t) => { const [x, y, z] = wingPt(u, 0.989); return [x + 0.296 * t, y - 0.016 * t, z]; }, silver,
    );
    use();
  }
  pin('engines', tail, 0, 0);
  for (const s of [-1, 1]) {
    const x = tail - 0.037, z = 1.294 * s, y = 2.524;
    block(1.289, 0.153, 0.761, x, y - 0.257, 0.967 * s, silver, 0, 0.25 * s);
    pod(
      [
        [x - 0.87, y, 0.411, 0.411], [x - 0.82, y, 0.478, 0.478], [x - 0.432, y, 0.49, 0.49],
        [x + 0.431, y, 0.438, 0.438], [x + 0.942, y, 0.323, 0.323],
      ],
      trim,
      24,
      1,
      z,
    );
    ring(0.434, 0.042, x - 0.862, y, z, silver, 'x', 24, 6); cyl(0.398, 0.036, x - 0.882, y, z, dark, 'x', 28);
    cyl(0.263, 0.193, x + 0.94, y, z, silver, 'x', 18); cyl(0.222, 0.072, x + 1.019, y, z, dark, 'x', 18);
    pin(1 === s ? 'fans' : 'portFan', x - 0.901, y, z, 'engines', { drive: 'fans' });
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      block(0.034, 0.282, 0.033, x - 0.917, y + 0.223 * cos(a), z + 0.223 * sin(a), silver, 0, 0, a + 0.314);
    }
    lens(x - 0.948, y, z, 0.113, 0.095, 0.095, silver); use('engines');
  }
  pin('tail', aft - 2.452, 2.431, 0);
  profile(
    [[aft - 2.99, 2.463], [aft - 0.859, 4.998], [aft - 0.171, 4.989], [aft - 0.153, 2.467]], 0.163, 0, trim, 0.058,
  );
  profile([[aft - 1.481, 4.153], [aft - 0.148, 4.153], [aft - 0.156, 4.438], [aft - 1.249, 4.438]], 0.175, 0, accent);
  for (const s of [-1, 1]) {
    patch(
      5,
      6,
      (u, v) => [
        aft - 1.517 + 1.564 * u + v * (1.488 - 0.873 * u), 4.728 + 0.093 * u + 0.041 * sin(PI * v), 2.267 * s * u,
      ],
      paint,
    );
    mark('OT', aft - 0.744, 3.487, 0.09 * s, 0.378, paint, s > 0 ? 0 : PI);
  }
  lens(aft - 0.252, 5.055, 0, 0.096, 0.07, 0.062, C.tail);
  for (const [x, z, name] of [[tip + 2.38, 0, 'gear'], [0.426, -1.326, 'portGear'], [0.426, 1.326, 'starboardGear']]) {
    pin(name, x, 1.199, z, '', { drive: 'gear' }); rod([x, 1.281, z], [x, 0.244, z], 0.066, silver, 10);
    rod([x + 0.439, 1.278, z], [x, 0.437, z], 0.034, trim); cyl(0.079, 0.494, x, 0.24, z, silver, 'z', 10);
    for (const s of [-1, 1]) {
      ring(0.181, 0.066, x, 0.248, z + 0.148 * s, dark, 'z', 22, 8);
      cyl(0.147, 0.158, x, 0.248, z + 0.148 * s, silver, 'z', 16);
      cyl(0.071, 0.166, x, 0.248, z + 0.148 * s, trim, 'z', 12);
    }
  }
  return done();
}

export default createAsset;
