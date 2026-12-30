// Electric city bus.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, liveries, smooth, rolling, poser, night, PI, sin, cos, line } from './kit.mjs';

export const COLORWAYS = liveries({
  paint: '#ebf4f7', accent: '#06a8a3', trim: '#102738', metal: '#b7c3cc', rubber: '#151a20', glass: '#3d6b84',
  interior: '#427187', lamp: '#e7faff', tail: '#fa3226',
});
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  length: {
    type: 'range', label: 'Bus length', default: 10.4, min: 8.6, max: 12.6, step: 0.1, unit: 'm', affects: 'geometry',
    describe: 'Rebuild the floor, window panels, doors, axles and seating.',
  },
  route: {
    type: 'choice', label: 'Route', default: 'City', options: ['City', 'Airport', 'Express'], affects: 'geometry',
    describe: 'Destination boards and route identifier.',
  },
  roofPack: {
    type: 'toggle', label: 'Battery fairing', default: true, affects: 'geometry',
    describe: 'Enclose the roof battery and cooling vents.',
  },
  smoothShading: smooth(true),
});
export const rig = {
  door: { axis: 'x', range: [0, 0.64], describe: 'Open entry doors', motion: 'slide' },
  exit: { axis: 'x', range: [0, 0.69], describe: 'Open exit doors', motion: 'slide' },
  steering: { axis: 'y', range: [-32, 32], describe: 'Front wheel steering', motion: 'rotate', driver: 'steer' },
  ...rolling,
};
export const detach = ['door', 'exit', 'steering', 'roof', 'interior'];
export { night };
export const setPose = poser(rig);

export function createAsset(user) {
  const {
    p, C, use, pin, block, cyl, rod, tube, profile, lens, patch, pod, rail, arch, glass, mark, plate, seat, steer,
    chassis, done,
  } = bench({ id: 'transit-bus', COLORWAYS, params, rig }, user);
  const a = p.length / 2, b = 1.247, r = 0.448, front = 2.263 - a, rear = a - 2.281;
  const dark = C.trim, paint = C.paint, accent = C.accent;
  chassis([front, rear], b - 0.021, r, 'truck'); block(p.length - 0.43, 0.154, 1.915 * b, 0, 0.481, 0, dark);
  block(p.length - 0.811, 0.082, 2.273, 0, 0.586, 0, C.interior);
  const edge = b - 0.051;
  const left = 0.466 - a, right = a - 0.411;
  const mid = (front + rear) / 2 + 0.641;
  const cuts = [left, left + 1.255, mid - 0.697, mid + 0.697, right];
  const gate = (s, x1, x2, atFront) => {
    const m = (x1 + x2) / 2, z = s * (b - 0.015), base = atFront ? 'door' : 'exit';
    for (const sign of [-1, 1]) {
      const x = m + (x2 - x1) * sign * 0.25;
      pin(1 === sign ? base : base + 'Pair', x, 0.491, z, '', {
        drive: base, ratio: sign, direction: [1, 0, 0.09 * s * sign],
      });
      block(0.5 * (x2 - x1) - 0.024, 0.73, 0.072, x, 0.844, z, dark);
      const t = 0.25 * (x2 - x1) - 0.043;
      glass([x - t, 1.223, z], [x + t, 1.223, z], [x + t, 2.641, z], [x - t, 2.641, z], 0.034, dark);
      block(0.048, 1.018, 0.041, x - 0.116 * sign, 1.763, z - 0.054 * s, C.accent);
      block(0.5 * (x2 - x1) - 0.037, 0.083, 0.079, x, 0.675, z, accent);
    }
    use(); block(x2 - x1, 0.112, 0.296, m, 0.41, z - 0.12 * s, C.metal);
  };
  for (const s of [-1, 1]) {
    const z = s * edge;
    for (let j = 0; j < cuts.length - 1; j++) {
      const x1 = cuts[j], x2 = cuts[j + 1], w = x2 - x1;
      if ((0 === j || 2 === j) && s > 0) { gate(s, x1, x2, 0 === j); continue; }
      const pts = [[x1, 0.391], [x1, 1.31], [x2, 1.31], [x2, 0.391]];
      for (const axle of [front, rear]) {
        if (axle > x1 && axle < x2) {
          for (let i = 0; i <= 20; i++) {
            pts.push([axle + 0.482 * cos((PI * i) / 20), r + 0.482 * sin((PI * i) / 20)]);
          }
        }
      }
      profile(pts, 0.096, z, paint);
      const mid = (x1 + x2) / 2;
      block(w, 0.188, 0.101, mid, 1.208, z, accent); block(w, 0.041, 0.104, mid, 1.049, z, dark);
      const n = Math.ceil(w / 1.361);
      for (let k = 0; k < n; k++) {
        const x = x1 + (w * k) / n, y = x1 + (w * (k + 1)) / n;
        glass([x, 1.31, z], [y, 1.31, z], [y, 2.641, z], [x, 2.641, z], 0.042, dark);
        block(y - x, 0.027, 0.038, (x + y) / 2, 2.393, z, dark);
      }
    }
    for (const axle of [front, rear]) { arch(axle, r, z, r + 0.027, 0.079, 0.112, dark); }
    for (const x of [front - 0.59, rear + 0.75]) { block(0.122, 0.046, 0.055, x, 0.682, z + 0.067 * s, 16752930); }
    for (let k = 0; k < 7; k++) { block(0.659, 0.031, 0.043, a - 0.86, 0.553 + 0.066 * k, z + 0.041 * s, dark); }
    const mirror = [-a - 0.213, 2.203, 1.399 * s];
    tube([[0.201 - a, 2.706, 1.041 * s], [-a - 0.218, 2.689, 1.326 * s], mirror], 0.027, dark, 7);
    lens(...mirror, 0.077, 0.207, 0.128, dark);
  }
  for (const k of [-1, 1]) {
    const x = k < 0 ? left : right;
    const wall = (t, y) => [x + k * (0.419 * cos(t) - 0.059 * (y - 1.512) ** 2), y, edge * sin(t)];
    const g = (lo, hi, c, trans = false) => patch(line(32, -PI / 2, PI / 2), line(4, lo, hi), wall, c, trans);
    g(0.358, 1.158, paint); g(1.158, 2.641, C.glass, true); g(2.641, 2.908, dark);
    for (const y of [1.154, 2.641]) { rail((t) => wall(t, y), -PI / 2, PI / 2, 0.046, dark, 34); }
    rail((t) => wall(t, 0.41), -PI / 2, PI / 2, 0.083, accent, 34);
    for (const s of [-1, 1]) {
      rail((y) => wall(0.95 * s, y), 1.143, 2.641, 0.039, dark, 12);
      rail((t) => wall(t * s, 0.934), 0.452, 1.117, 0.096, dark, 12);
      rail(
        (t) => { const [x, y, z] = wall(t * s, 0.96); return [x + 0.091 * k, y, z]; }, 0.452, 1.117, 0.026,
        k < 0 ? C.lamp : C.tail, 12,
      );
    }
    plate(x + 0.388 * k, 0.685, k);
  }
  block(0.124, 0.338, 1.641, 0.11 - a, 2.75, 0, dark);
  mark(
    'City' === p.route ? '03 CITY' : 'Airport' === p.route ? '07 AIRPORT' : '42 EXPRESS', 0.035 - a, 2.753, 0, 0.153,
    16757582, -PI / 2,
  );
  pin('interior'); seat(1.15 - a, 0.779, -0.628, 0.612); steer(0.719 - a, 1.403, -0.638);
  block(0.397, 0.483, 0.918, 0.511 - a, 0.987, -0.656, dark);
  for (let x = front + 0.221; x < a - 0.487; x += 0.833) {
    for (const s of [-1, 1]) {
      if (!(s > 0 && Math.abs(x - mid) < 1.034)) {
        seat(x, 0.896, 0.785 * s, 0.642);
        rod([x + 0.155, 0.632, 0.476 * s], [x + 0.155, 2.677, 0.476 * s], 0.018, 16757028);
      }
    }
  }
  for (const s of [-1, 1]) { rod([left, 2.573, 0.471 * s], [right, 2.573, 0.471 * s], 0.018, 16757028); }
  use(); pin('roof', 0, 2.641, 0);
  pod(
    [
      [0.175 - a, 2.837, 0.174, 0.919], [left, 2.849, 0.199, b], [right, 2.849, 0.199, b],
      [a - 0.101, 2.833, 0.165, 0.95],
    ],
    paint,
    20,
    0.39,
  );
  for (const s of [-1, 1]) { block(right - left, 0.146, 0.088, 0, 2.695, 1.185 * s, dark); }
  if (p.roofPack) {
    pod(
      [
        [left + 0.618, 3.069, 0.067, 0.616], [left + 1.041, 3.127, 0.166, 0.906], [right - 0.87, 3.127, 0.166, 0.906],
        [right - 0.488, 3.07, 0.057, 0.761],
      ],
      C.metal,
      12,
      0.46,
    );
    for (const x of [-1.918, 0.02, 1.92]) {
      cyl(0.417, 0.062, x, 3.297, 0, dark, 'y', 24);
      for (let j = -3; j <= 3; j++) { block(0.613, 0.017, 0.024, x, 3.337, 0.093 * j, C.metal); }
    }
  }
  mark('OT', 0.214, 1.004, -1.256, 0.147, dark, PI);
  return done();
}

export default createAsset;
