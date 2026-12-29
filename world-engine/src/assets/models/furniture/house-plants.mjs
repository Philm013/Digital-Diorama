/*
 * Furniture: plants in pots and a vase of branches.
 * After the "Roomly" collection.
 */
import { ball, blade, cylinder, each, earth, group, lathe, pieces, plain, porcelain, pot, pothos, random, ring, rod,
  shade, tau, tube } from './kit.mjs';

const greens = ['#4c7739', '#577f35', '#81a446', '#345e30', '#739044', '#3d7234'];

function vase(g, color) {
  const mat = porcelain(color);
  lathe(g, mat, [[0, 0], [0.068, 0], [0.097, 0.032], [0.109, 0.1], [0.096, 0.153], [0.05, 0.192], [0.043, 0.208], [0.043, 0.238], [0.031,
    0.238], [0.031, 0.15]]);
  cylinder(g, '#4a3621', 0.032, 0.005, 0, 0.2, 0);

  const rng = random(24);
  for (let i = 0; i < 8; i++) {
    const h = 0.36 + rng() * 0.18, a = i * 2.39, r = 0.11 + 0.09 * rng();
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    rod(g, '#657347', [0, 0.22, 0], [x, h, z], 0.0034, 0.002, 6);
    for (let j = 0; j < 7; j++) {
      const k = 0.32 + j * 0.115, s = (j % 2 === 0 ? 1 : -1) * 0.028;
      const leaf = ball(g, ['#537544', '#93a566', '#648354', '#87a063'][(j + i) % 4], 0.019, 0.039, 0.005, x * k + Math.sin(a) * s,
        0.242 + (h - 0.22) * k, z * k - Math.cos(a) * s, 9);
      leaf.rotation.set(0.26 + rng(), a + 0.8, s * 27, 'YXZ');
    }
  }
}

function arecaPalm(g, color) {
  const rng = random(135);

  pot(g, 0.275, 0.47, color, true);
  for (let i = 0; i < 21; i++) {
    const a = i * 2.39;
    const x = Math.cos(a), z = Math.sin(a);
    const k = i / 20;
    const h = 0.75 + k * 1.1;
    const reach = 0.73 - k * 0.47 + rng() * 0.12;
    const stem = [x * reach * 0.42, h * 0.68 + 0.08, z * reach * 0.42];
    const tip = [x * reach, h + rng() * 0.11 - 0.12, z * reach];
    rod(g, '#60803e', [x * 0.078, 0.38, z * 0.078], stem, 0.014, 0.009, 7);
    blade(g, greens[(i + 1) % 6], stem, tip, 0.115 + 0.043 * rng(), 0.24 - k * 0.15, rng() * 1.55 - 0.79);
  }
}

function fiddleLeaf(g, color) {
  const rng = random(135);

  pot(g, 0.243, 0.37, color);
  ring(g, shade(color, -0.024), 0.227, 0.021, 0, 0.319, 0);
  for (let n = 0; n < 3; n++) {
    const a = n * 2.1;
    const x = 0.14 * Math.cos(a), z = 0.14 * Math.sin(a);
    const h = n === 0 ? 1.11 : 0.71 + n * 0.1;
    rod(g, '#62462a', [x * 0.42, 0.27, z * 0.42], [x, h, z], 0.016, 0.006);
    for (let i = 0; i < 8; i++) {
      const b = a + 2.38 * i;
      const k = i / 7;
      const y = 0.4 + (h - 0.4) * k;
      const reach = 0.27 + rng() * 0.12 - k * 0.09;
      blade(g, greens[[0, 1, 5, 3, 0, 5, 4, 1][i]], [x * (0.5 + k / 2), y, z * (0.5 + k / 2)], [x + Math.cos(b) * reach,
        y + k * 0.21 - 0.065, z + Math.sin(b) * reach], 0.09 + 0.028 * rng(), 0.11, rng() - 0.5);
    }
  }
}

function snakePlant(g, color) {
  const rng = random(135);

  pot(g, 0.195, 0.28, color, true);
  for (let i = 0; i < 17; i++) {
    const x = Math.cos(i * 2.4), z = Math.sin(i * 2.4), k = i / 17;
    const offset = 0.1 + k * 0.21;
    blade(g, greens[i % 6], [x * 0.12 * k, 0.17, z * 0.12 * k], [x * offset, 0.93 - k * 0.31 + rng() * 0.07, z * offset], 0.048, 0.03,
      0.62 - rng(), true);
  }
}

function cactus(g, color) {
  pot(g, 0.11, 0.147, color);
  for (const [i, x, h] of [[0, -0.035, 0.23], [1, 0.045, 0.135], [2, 0.04, 0.09]]) {
    const bud = group(g, x, 0.13, i === 1 ? -0.026 : 0.031);
    bud.rotation.z = x * -6;
    ball(bud, '#5c8548', 0.05, h * 0.58, 0.05, 0, h * 0.42, 0);
    for (let j = 0; j < 11; j++) {
      const n = group(bud);
      n.rotation.y = (j * tau) / 11;
      ball(n, '#719751', 0.014, h * 0.5, 0.018, 0.04, h * 0.4, 0, 10);
    }
  }
}

function oliveTree(g, color) {
  const rng = random(135);

  pot(g, 0.31, 0.5, color);
  tube(g, '#69452f', [[0, 0.43, 0], [0.04, 1.08, -0.04], [-0.025, 1.66, -0.04], [0, 2.11, 0.02]], 0.025);
  for (let j = 0; j < 14; j++) {
    const a = 2.39 * j, k = j / 14;
    const x = Math.cos(a), z = Math.sin(a), r = 0.42 + 0.15 * rng() - k * k * 0.31;
    const h = 1.26 + 0.87 * k;
    const end = [x * r, h, z * r];
    rod(g, earth, [0, h - 0.5, -0.025], end, 0.014, 0.006, 7);
    for (let i = 0; i < 6; i++) {
      const b = a + 2.39 * i, t = 0.47 + i / 10;
      const limb = [end[0] * t + 0.15 * Math.cos(b), h - 0.23 + i * 0.065, end[2] * t + 0.15 * Math.sin(b)];
      rod(g, earth, [end[0] * t, h - 0.5 * (1 - t), end[2] * t], limb, 0.004, 0.002, 5);
      for (let n = 0; n < 5; n += each(1, 2)) {
        const p = ball(g, greens[(n + i) % 6], 0.031, 0.092, 0.015, limb[0] + rng() * 0.13 - 0.065, limb[1] + rng() * 0.11,
          limb[2] + rng() * 0.13 - 0.065, ...(plain() ? [5, 3] : [7]));
        p.rotation.set(rng() - 0.5, b + n, rng() * 2 - 1);
      }
    }
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  arecaPalm: { color: '#e9ddc5', make: arecaPalm }, vase: { color: '#f3e7d2', make: vase },
  fiddleLeaf: { color: '#b86746', make: fiddleLeaf }, goldenPothos: { color: '#e3bf98', make: pothos },
  snakePlant: { color: '#ece4d2', make: snakePlant }, cactus: { color: '#bf6944', make: cactus },
  oliveTree: { color: '#d2bda0', make: oliveTree },
});
