// High-speed train: its power car.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import {
  bench, settings, liveries, smooth, poser, night, PI, sin, cos, blend, between, ease, power, line, dome,
} from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#f4f7fc', accent: '#1754bc', trim: '#142941', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#4e6989', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  length: {
    type: 'range', label: 'Car length', default: 19, min: 17, max: 21.5, step: 0.25, unit: 'm', affects: 'geometry',
    describe: 'Length of the driving motor coach and number of passenger bays.',
  },
  noseLength: {
    type: 'range', label: 'Nose length', default: 5.65, min: 4.2, max: 7.8, step: 0.05, unit: 'm', affects: 'geometry',
    describe: 'Sweep of the continuous aerodynamic cab.',
  },
  service: {
    type: 'choice', label: 'Service', default: 'Intercity', options: ['Intercity', 'Regional'], affects: 'geometry',
    describe: 'Window pitch and seat layout.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'x', range: [0, 1.04], describe: 'Slide passenger door', motion: 'slide' },
  pantograph: { axis: 'z', range: [0, 44], describe: 'Raise pantograph', motion: 'rotate' },
  bogie: { axis: 'y', range: [-7, 7], describe: 'Turn bogies', motion: 'rotate' },
};
export const detach = ['door', 'pantograph', 'bogie', 'cab', 'rearBogie'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, use, pin, block, cyl, rod, lens, patch, rail, mark, done } = bench(
    { id: 'rail-high-speed', COLORWAYS, params, rig }, user,
  );
  const a = p.length / 2, tip = -a, rear = a, nose = tip + p.noseLength;
  const B = 1.532, blue = C.accent, white = C.paint, black = C.trim;
  const at = (x, t) => {
    const u = between(x, tip, nose);
    const run = 1 - (1 - u) ** 2.733;
    const cabin = ease((u - 0.185) / 0.823);
    const top = 1.416 + 0.407 * run + 2.018 * cabin;
    const floor = 0.53 + 0.624 * (1 - ease(5 * u));
    const b = B * (0.089 + 0.911 * dome((1 - u) ** 2.48));
    return [x, blend(floor, top, (1 + power(cos(t), 0.632)) / 2), b * power(sin(t), 0.632)];
  };
  const stations = [...line(10, -a, nose - 0.4).slice(0, -1), nose - 0.4, nose - 0.14, nose];
  pin('cab', tip, 1.28, 0);
  const winds = (t, u) => {
    const lo = 0.434 + 0.104 * Math.abs(t) ** 1.4, hi = 0.763 + 0.111 * t * t;
    return at(tip + p.noseLength * blend(lo, hi, u), 1.051 * t);
  };
  for (const s of [-1, 1]) {
    const face = (t, u) => winds(t * s, u);
    patch(16, 10, face, C.glass, true);
    for (const edge of [0, 1]) {
      rail((t) => face(t, edge), 0, 1, 0.049, black, 16);
      patch(16, 11, (t, u) => at(blend(face(t, edge)[0], edge ? nose : tip, u), 1.051 * t * s), white);
    }
    rail((t) => face(1, t), 0, 1, 0.036, black, 14); patch(stations, line(18, 1.051 * s, s * PI), at, white);
    rail((x) => at(x, 1.851 * s), tip, nose, 0.038, blue, 24);
    rail((x) => at(x, 2.212 * s), tip, nose, 0.107, blue, 24);
    rail((x) => at(x, 0.893 * s), tip + 0.757, tip + 1.699, 0.117, black, 16);
    for (let j = 0; j < 3; j++) { lens(...at(tip + 1.074 + 0.174 * j, 0.844 * s), 0.112, 0.106, 0.109, C.lamp); }
    for (const x of [nose - 1.016, nose - 0.311]) {
      const [u, y, z] = at(x, 1.421 * s);
      lens(u, y + 0.267, z, 0.317, 0.401, 0.024, black);
    }
  }
  lens(tip, 1.296, 0, 0.117, 0.127, 0.174, white); rail((u) => winds(0, u), 0, 1, 0.018, black, 12); use();
  const start = nose + 0.379, end = rear - 0.714, doorX = rear - 2.11;
  const belt = at(nose, 1.546)[1];
  const shelf = at(nose, 0.98)[1];
  const sidewall = (x0, x1, sign) => patch([x0, x1], line(24, 0, sign * PI), (x, t) => at(x, t), white);
  for (const s of [-1, 1]) {
    sidewall(nose, start, s); sidewall(end, rear, s);
    for (const [u, v] of [[0, 0.98], [1.546, PI]]) { patch([start, doorX], line(16, s * u, s * v), at, white); }
    const n = Math.round((doorX - start) / ('Intercity' === p.service ? 1.356 : 1.134));
    for (let i = 0; i < n; i++) {
      const x = blend(start, doorX, i / n), x1 = blend(start, doorX, (i + 1) / n);
      const z = s * B;
      patch([x, x1], line(7, 0.98 * s, 1.546 * s), at, C.glass, true);
      rail((t) => at(x, t), 0.98 * s, 1.546 * s, 0.066, black, 9);
      for (const u of [x + 0.351, x + 0.766]) {
        block(0.118, 0.843, 0.549, u, 2.037, 0.926 * s, C.interior, -0.172);
        block(0.163, 0.205, 0.446, u, 2.439, 0.926 * s, C.metal);
      }
      if (1 === i) { mark('EXPRESS', x + 0.211, belt - 0.242, z + 0.007 * s, 0.137, blue, s > 0 ? 0 : PI); }
    }
    for (const y of [0.98, 1.546]) { rail((x) => at(x, y * s), start, doorX, 0.049, black, 5); }
    for (const [y, r] of [[1.851, 0.038], [2.212, 0.106]]) { rail((x) => at(x, y * s), nose, doorX, r, blue, 7); rail((x) => at(x, y * s), end, rear, r, blue, 5); }
    for (const [lo, hi] of [[0, 0.896], [2.477, PI]]) { patch([doorX, end], line(11, s * lo, s * hi), at, white); }
    pin(s > 0 ? 'door' : 'platformDoor', doorX, belt, B * s, '', {
      drive: 'door', ratio: -1, direction: [1, 0, -0.132 * s],
    });
    patch([doorX, end], line(14, 0.896 * s, 2.477 * s), at, blue);
    lens((doorX + end) / 2, shelf - 0.502, s * B, 0.354, 0.46, 0.041, black); use();
  }
  block(rear - nose, 0.106, 2.773, (nose + rear) / 2, 1.256, 0, black);
  block(0.111, 2.716, 2.653, rear, 2.15, 0, white);
  for (let j = 0; j < 5; j++) { block(0.112, 2.89, 2.241, rear + 0.103 * j, 2.216, 0, j % 2 ? C.rubber : black); }
  block(rear - nose, 0.476, 2.069, (nose + rear) / 2, 0.781, 0, black);
  for (const [x, name, s] of [[tip + 3.718, 'bogie', 1], [rear - 2.938, 'rearBogie', -1]]) {
    pin(name, x, 0.318, 0, '', { drive: 'bogie', ratio: s });
    for (const u of [-1.036, 1.036]) {
      cyl(0.123, 1.899, x + u, 0.399, 0, black, 'z');
      for (const side of [-1, 1]) {
        cyl(0.398, 0.138, x + u, 0.398, 0.736 * side, 4409168, 'z', 26);
        cyl(0.26, 0.161, x + u, 0.398, 0.736 * side, C.metal, 'z', 18);
        cyl(0.217, 0.251, x + u, 0.603, 0.989 * side, black);
        for (let j = 0; j < 6; j++) { cyl(0.177, 0.019, x + u, 0.48 + 0.053 * j, 0.989 * side, C.metal, 'y', 8); }
      }
    }
    for (const side of [-1, 1]) { block(2.582, 0.248, 0.142, x, 0.373, 1.043 * side, black); }
  }
  use(); pin('pantograph', rear - 3.28, 3.869, 0);
  for (const s of [-1, 1]) {
    rod([rear - 3.28, 3.869, 0.36 * s], [rear - 1.924, 4.218, 0.36 * s], 0.039, black);
    rod([rear - 1.924, 4.218, 0.36 * s], [rear - 2.678, 4.637, 0.193 * s], 0.037, black);
  }
  rod([rear - 2.678, 4.637, -0.983], [rear - 2.678, 4.637, 0.983], 0.051, C.metal);
  return done();
}

export default createAsset;
