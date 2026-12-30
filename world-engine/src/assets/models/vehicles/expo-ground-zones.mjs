// Expo terrain: a tile of ground to show things on.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, poser, PI, sin, cos, mix, blend, shade, surface } from './kit.mjs';

const BASE = {
  paving: '#e3e7e7', joint: '#99a7ad', earth: '#af7a49', stone: '#82776a', grass: '#92b654', water: '#22b9d4',
  foam: '#adf5fc', asphalt: '#475263', edge: '#343c4b', band: '#f8f6ed',
};
export const COLORWAYS = {
  default: { ...BASE },
  'Volcanic coast': {
    ...BASE, paving: '#adb8c2', earth: '#755c4a', stone: '#56616c', grass: '#64876b', water: '#236d91',
  },
  'Summer dunes': {
    ...BASE, paving: '#f7eee0', earth: '#d4ab62', stone: '#ba9f84', grass: '#adb94c', water: '#15bab1',
  },
};
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  biome: {
    type: 'choice', label: 'Surface', default: 'Polished tile',
    options: ['Polished tile', 'Rutted quarry', 'Adventure trail', 'Meadow', 'Asphalt', 'Marina'], affects: 'geometry',
    describe: 'Material, surface topology and ground cover.',
  },
  outline: {
    type: 'choice', label: 'Outline', default: 'Rectangle',
    options: ['Rectangle', 'Promenade', 'West arc', 'East arc', 'Banks', 'Waterfront', 'Oval'], affects: 'geometry',
    describe: 'Terrain boundary within the specified footprint.',
  },
  width: {
    type: 'range', label: 'Width', default: 15, min: 3, max: 60, step: 0.1, unit: 'm', affects: 'geometry',
    describe: 'Overall span of the terrain.',
  },
  depth: {
    type: 'range', label: 'Depth', default: 9, min: 3, max: 40, step: 0.1, unit: 'm', affects: 'geometry',
    describe: 'Front to back extent of the terrain.',
  },
  relief: {
    type: 'range', label: 'Relief', default: 1, min: 0, max: 1.5, step: 0.05, unit: 'x', affects: 'geometry',
    describe: 'Amplitude of ruts, ripples and boulders.',
  },
  dressing: {
    type: 'toggle', label: 'Surface details', default: true, affects: 'geometry',
    describe: 'Install markers, stones or ripple highlights appropriate to this biome.',
  },
});
export const rig = {};
export const detach = ['surface', 'details'];
export const night = { foam: { color: '#6cc8ff', intensity: 0.19, distance: 2, describe: 'Blue-white ripple glints' } };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, pin, add, block, rod, oval, quad, done } = bench(
    { id: 'expo-ground-zones', COLORWAYS, params, rig }, user,
  );
  const W = p.width, D = p.depth, type = p.outline, sea = 'Marina' === p.biome, pit = 'Rutted quarry' === p.biome;
  const trail = 'Adventure trail' === p.biome,
    asphalt = 'Asphalt' === p.biome,
    grass = 'Meadow' === p.biome,
    tile = 'Polished tile' === p.biome;
  let seed = 97;
  const rand = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  const ovalAt = (t, power) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), power)), 1 / power);
  const rowCount = Math.ceil(D / (tile ? 1.297 : sea ? 0.574 : asphalt ? 0.277 : 0.484));
  const colCount = Math.ceil(W / (tile ? 1.284 : sea ? 0.927 : asphalt ? W : 0.644));
  const swath = (x, z) => Math.abs(z + 0.967 * sin(0.487 * x) + 0.277 * x);
  function point(u, v) {
    const [a, b] = ((v) => {
        let l = -1, r = 1;
        if ('Promenade' === type) {
          r = 1 - 0.551 * Math.max(0, (v - 0.582) / 0.418) ** 2 - 0.062 * Math.max(0, 1 - 6 * v); l = -r;
        } else if ('Oval' === type) {
          r = ovalAt(2 * v - 1, v < 0.5 ? 3.25 : 2.14); l = -r;
        } else if ('West arc' === type || 'East arc' === type) {
          l = ('East arc' === type ? 1.156 : 1.041) * v ** 2.47 - 1; r = 1 - 0.368 * v ** 6 - 0.026 * (1 - v);
          if ('East arc' === type) { [l, r] = [-r, -l]; }
        } else if ('Waterfront' === type) { r = ovalAt(1 - 0.629 * v, 3.25); l = -r; } else if ('Banks' === type) { l = 0.093 * (1 - v) ** 5 - 1; r = 1 - 0.111 * (1 - v) ** 5; }
        return [(l * W) / 2, (r * W) / 2];
      })(v),
      x = blend(a, b, u),
      z = D * (v - 0.5);
    const border = 0 === u || 1 === u || 0 === v || 1 === v;
    const noise = sin(4.114 * x + 7.131 * z) * cos(1.365 * x - 3.006 * z);
    const slope = trail ? Math.min(0.386, 0.141 * Math.max(0, swath(x, z) - 1.862)) : 0;
    const h = sea
      ? 0.049 * noise + 0.023 * sin(x + 4 * z)
      : pit
        ? 0.099 * noise + 0.047 * sin(3 * x + 2 * z)
        : trail
          ? 0.136 * noise + slope
          : grass
            ? 0.04 * noise
            : 0;
    return [x, border ? 0 : h * p.relief, z];
  }
  pin('surface');
  const stack = Array.from({ length: rowCount + 1 }, (_, j) =>
    Array.from({ length: colCount + 1 }, (_, i) => point(i / colCount, j / rowCount)),
  );
  const edge = tile ? C.joint : sea ? shade(C.water, 0.494) : asphalt ? C.edge : shade(C.earth, 0.592);
  const foot = (v) => [v[0], -0.402, v[2]];
  for (let j = 0; j < rowCount; j++) {
    const row = stack[j], next = stack[j + 1];
    for (const i of [0, colCount]) { quad(row[i], next[i], foot(next[i]), foot(row[i]), edge); }
    for (let i = 0; i < colCount; i++) {
      const a = row[i], b = row[i + 1], u = next[i + 1], v = next[i];
      if (!j) { quad(a, b, foot(b), foot(a), edge); }
      if (j === rowCount - 1) { quad(v, u, foot(u), foot(v), edge); }
      if (tile) {
        const center = mix(a, u, 0.5);
        const pane = [a, b, u, v].map((p) => { const q = mix(p, center, 0.014); q[1] += 0.009; return q; });
        quad(a, b, u, v, C.joint); quad(...pane, shade(C.paving, 0.945 + 0.073 * rand()));
      } else {
        const rough = sea ? 0.27 : grass ? 0.131 : pit || trail ? 0.222 : 0;
        const base = sea
          ? C.water
          : asphalt
            ? C.asphalt
            : grass || (trail && swath(a[0], a[2]) > 2.134 + 0.317 * rand())
              ? C.grass
              : C.earth;
        const hue = () => shade(base, (sea ? 0.758 + (0.265 * j) / rowCount : 1 - rough / 2) + rough * rand());
        add(surface([...a, ...b, ...u]), hue()); add(surface([...a, ...u, ...v]), hue());
      }
    }
  }
  if (p.dressing) {
    pin('details');
    if (pit || trail) {
      for (let j = 0; j < W * D * 1.247; j++) {
        const [x, y, z] = point(0.032 + 0.926 * rand(), 0.037 + 0.926 * rand());
        const k = rand() ** 3, r = (0.033 + 0.216 * k) * p.relief;
        oval(
          1.42 * r, 0.674 * r, 1.21 * r, x, y + 0.045, z,
          shade(rand() < 0.6 ? C.stone : C.earth, 0.547 + 0.546 * rand()),
        );
      }
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 29; j++) {
          const v = (j / 29) * 0.59 + 0.157;
          for (const s of [-1, 1]) {
            const [x, y, z] = point(0.189 + 0.276 * i + 0.047 * sin(6.8 * v) + 0.045 * s, v);
            block(0.363, 0.024, 0.078, x, y + 0.029, z, shade(C.earth, 0.653), 0, 0.316 * cos(6.8 * v));
          }
        }
      }
      for (let j = 0; j < 24; j++) {
        const [x, y, z] = point(trail ? 0.892 + 0.083 * rand() : 0.037 + 0.103 * rand(), 0.877 * rand() + 0.068);
        const r = (0.371 + 0.752 * rand()) * p.relief;
        oval(
          1.362 * r, 0.939 * r, 1.397 * r, x, y + 0.118, z, shade(trail ? C.stone : C.earth, 0.648 + 0.351 * rand()),
        );
      }
      if (pit) {
        for (let j = 0; j < 7; j++) {
          const [x, y, z] = point(0.184 + 0.11 * rand(), 0.464 + 0.063 * rand());
          oval(
            1.58, p.relief * (0.667 + 0.981 * rand()), 1.67, x, y + 0.16, z, shade(C.earth, 0.842 + 0.112 * rand()), 1,
          );
        }
      }
      if (trail) {
        // Split boulders under the two diagonally loaded corners of the trail vehicle.
        for (const [u, v, a, b, h] of [
          [-0.24, 0.128, 2.33, 1.54, 0.887], [-0.067, 0.123, 1.8, 1.334, 1.135], [-0.348, -0.084, 1.546, 1.16, 0.811],
        ]) {
          const x = W * u, z = D * v;
          oval(a, h * p.relief, b, x, 0, z, shade(C.stone, 0.927), 1);
          for (let i = 0; i < 8; i++) {
            const t = 2.399 * i, r = (0.219 + 0.446 * rand()) * p.relief;
            oval(
              1.26 * r, 0.766 * r, r, x + 0.517 * a * sin(t), 0.084, z + 0.571 * b * cos(t),
              shade(C.stone, 0.582 + 0.752 * rand()),
            );
          }
        }
        for (let j = 0; j < 9; j++) {
          const x = 0.282 * -W + 2.892 * rand(), z = 0.343 * D + 0.954 * rand();
          oval(1.237, 0.667 * rand() + 0.286, 1.049, x, 0.181, z, shade(C.stone, 0.75 + 0.554 * rand()));
        }
      }
      if (pit) {
        for (let j = 0; j < 35; j++) {
          const t = rand(), k = 0.32 + 0.487 * rand();
          oval(
            k, 0.664 * k, 0.893 * k, (0.316 + 0.066 * rand()) * W, 0.13, (0.254 + 0.143 * t) * D,
            shade(C.earth, 0.64 + 0.246 * rand()),
          );
        }
      }
    }
    if (grass || trail) {
      for (let j = 0; j < 132; j++) {
        const [x, y, z] = point(0.894 * rand() + 0.054, 0.872 * rand() + 0.059);
        if (!trail || swath(x, z) > 1.984) {
          for (const u of [-1, 0, 1]) {
            add(
              surface([x - 0.073, y, z, x + 0.073, y, z, x + 0.184 * u, y + 0.273 * rand(), z + 0.112 * rand()]),
              shade(C.grass, 0.381 + 0.971 * rand()),
            );
          }
        }
      }
      for (let i = 0; i < 11; i++) {
        const [x, y, z] = point(0.76 + 0.157 * rand(), 0.68 * rand() + 0.159);
        if (grass || swath(x, z) > 2.844) {
          for (let j = 0; j < 4; j++) {
            const t = 2.398 * j, sz = 0.237 + 0.55 * rand();
            oval(
              sz, 0.774 * sz, sz, x + 0.349 * sin(t), y + 0.163, z + 0.477 * cos(t),
              shade(C.grass, 0.447 + 0.43 * rand()),
            );
          }
        }
      }
    }
    if (sea) {
      for (let j = 0; j < W * D * 0.426; j++) {
        const [x, y, z] = point(0.948 * rand() + 0.023, 0.954 * rand() + 0.023);
        const r = 0.058 + 0.389 * rand();
        add(
          surface([x - r, 0.048, z, x + r, 0.048, z + 0.073, x + 0.231 * r, 0.064, z - 0.051]),
          shade(C.foam, 0.596 + 0.34 * rand()),
        );
      }
    }
    if (asphalt) {
      for (let i = 0; i < 20; i++) {
        const strip = (x, y) => [Math.sin(x) * W * 0.484, 0.015, Math.cos(x) * (D / 2 - y)];
        const a = ((i + 0.248) * PI) / 20, b = a + 0.077;
        quad(strip(a, 0.622), strip(b, 0.622), strip(b, 0.772), strip(a, 0.772), C.band);
      }
    }
    if (tile) {
      for (const k of [0, colCount]) {
        for (let j = 1; j < rowCount + 1; j++) {
          const a = stack[j - 1][k], b = stack[j][k];
          rod([a[0], 0.016, a[2]], [b[0], 0.016, b[2]], 0.043, C.edge, 5);
        }
      }
    }
  }
  return done();
}

export default createAsset;
