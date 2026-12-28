/*
 * Retaining Wall: walls that hold back ground: battered masonry, cantilever concrete, stepped gabions, timber crib,
 * sheet pile, soldier piles, boulders and planted terraces, with the soil they retain.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBlob, addCylinder, addExtrusion, addWire, assemble, BASE, bindPart, box, COLORWAYS, core, MAT, METAL, moved,
  rectPoly, rng, skin, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'wall-retaining',
  name: 'Retaining Wall',
  category: 'Site',
  summary:
    'Walls that hold back ground: battered masonry, cantilever concrete, stepped gabions, timber crib, sheet pile, soldier piles, boulders and planted terraces, with the soil they retain.',
};
export const VARIANTS = {
  'gravity-stone': { label: 'Battered stone', params: { colorway: 'cottage' } },
  'cantilever-concrete': {
    label: 'Board-marked concrete',
    params: { system: 'cantilever', colorway: 'monochrome', height: 2.4, guard: true },
  },
  'gabion-steps': { label: 'Stepped gabions', params: { system: 'gabion', height: 2, colorway: 'nordic-timber' } },
  'timber-crib': { label: 'Sleeper crib', params: { system: 'crib', height: 1.4, colorway: 'forest-cabin' } },
  'sheet-pile': { label: 'Sheet piling', params: { system: 'sheetPile', height: 2.6, width: 6, colorway: 'industrial-loft' } },
  'soldier-pile': { label: 'Soldier piles', params: { system: 'soldierPile', height: 2.6, width: 6, colorway: 'nordic-timber' } },
  'boulder-bank': { label: 'Boulder bank', params: { system: 'boulder', height: 1.6, colorway: 'limestone' } },
  'segmental-block': { label: 'Segmental block', params: { system: 'segmental', height: 1.6, colorway: 'desert-adobe' } },
  'planted-terrace': { label: 'Planted terraces', params: { system: 'terrace', height: 1.8, colorway: 'heritage-brick' } },
};
export const params = {
  mergeForProduction: {
    type: 'toggle',
    default: true,
    label: 'Merge for Production',
    affects: 'geometry',
    describe: 'On: one mesh per material. Off: named layers of individually selectable meshes.',
  },
  colorway: {
    type: 'choice',
    default: 'nordic-timber',
    options: Object.keys(COLORWAYS),
    label: 'Colorway',
    affects: 'colors',
    describe: 'Palette shared across the kit.',
  },
  system: {
    type: 'choice',
    default: 'gravity',
    options: ['gravity', 'cantilever', 'gabion', 'crib', 'sheetPile', 'soldierPile', 'boulder', 'segmental', 'terrace'],
    label: 'System',
    affects: 'geometry',
    describe: 'System.',
  },
  width: { type: 'range', default: 5, min: 2, max: 16, step: 0.5, label: 'Length (m)', affects: 'geometry', describe: 'Length (m).' },
  height: {
    type: 'range',
    default: 1.8,
    min: 0.6,
    max: 5,
    step: 0.1,
    label: 'Retained Height (m)',
    affects: 'geometry',
    describe: 'Retained Height (m).',
  },
  backfill: { type: 'toggle', default: true, label: 'Retained Soil', affects: 'geometry', describe: 'Retained Soil.' },
  guard: { type: 'toggle', default: false, label: 'Guard Rail', affects: 'geometry', describe: 'Guard Rail.' },
  seed: { type: 'range', default: 2, min: 1, max: 50, step: 1, label: 'Seed', affects: 'geometry', describe: 'Seed.' },
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
  },
  trim: {
    type: 'color',
    default: BASE.trim,
    label: 'Trim',
    affects: 'colors',
    describe: 'Trim colour. Leave unset to follow the colorway.',
  },
  metal: {
    type: 'color',
    default: BASE.metal,
    label: 'Metal',
    affects: 'colors',
    describe: 'Metal colour. Leave unset to follow the colorway.',
  },
  mortar: {
    type: 'color',
    default: BASE.mortar,
    label: 'Mortar',
    affects: 'colors',
    describe: 'Mortar colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
  leaf: {
    type: 'color',
    default: BASE.leaf,
    label: 'Foliage',
    affects: 'colors',
    describe: 'Foliage colour. Leave unset to follow the colorway.',
  },
  soil: {
    type: 'color',
    default: BASE.soil,
    label: 'Soil',
    affects: 'colors',
    describe: 'Soil colour. Leave unset to follow the colorway.',
  },
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
};
export const rig = {};
export const detach = ['wall', 'soil', 'rail', 'foliage'];
export const night = {};
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    H = p.height,
    w2 = W / 2,
    F = [],
    So = [],
    M = [],
    Lf = [],
    R = rng(p.seed),
    stone = [C.stone, C.stone2, C.stone3, C.trim],
    clad = [C.clad, C.clad2, C.clad3, C.trim],
    alongX = (list, prof, a, b, c) =>
      addExtrusion(
        list,
        prof.map(([z, y]) => [-z, y]),
        a,
        b,
        c,
        new THREE.Matrix4().makeRotationY(Math.PI / 2),
      ),
    y = p.system;
  let back = -0.4,
    lean = 0;
  const slopeSkin = (style, tone, foot, top, u = 1) => {
    const L = Math.hypot(H, foot - top),
      k = F.length;
    skin(F, style, 1, 0, [rectPoly(-w2, w2, 0, L)], [], tone, u, p.seed);
    moved(F, new THREE.Matrix4().makeRotationX(-Math.atan2(foot - top, H)).setPosition(0, 0, foot), k);
  };
  if (y === 'gravity') {
    alongX(
      F,
      [
        [0.3, 0],
        [0.02, H],
        [-0.3, H],
        [-0.5, 0],
      ],
      -w2,
      w2,
      C.mortar,
    );
    slopeSkin('rubble', stone, 0.3, 0.02, 1.15);
    let x = -w2 - 0.03;
    while (x < w2) {
      const l = Math.min(w2 + 0.03 - x, 0.45 + R() * 0.25);
      span(F, x, x + l - 0.008, H, H + 0.1, -0.34, 0.08, stone[Math.floor(R() * 3)]);
      x += l;
    }
    back = -0.3;
    for (let i = 0, k = Math.max(1, Math.round(W / 1.6)); i < k; i++)
      addCylinder(M, 0.035, 0.035, 0.2, 10, -w2 + (W * (i + 0.5)) / k, 0.35, 0.28, C.metal, Math.PI / 2);
  }
  if (y === 'cantilever') {
    span(F, -w2, w2, 0, H, -0.27, 0, C.clad);
    skin(F, 'boardFormed', 1, 0, [rectPoly(-w2, w2, 0, H)], [], clad, 1.2, p.seed);
    span(F, -w2, w2, 0, 0.3, -1.4, -0.27, C.clad2);
    span(F, -w2, w2, 0, 0.22, 0, 0.5, C.clad2);
    span(F, -w2 - 0.03, w2 + 0.03, H, H + 0.09, -0.33, 0.09, C.trim);
    back = -0.27;
    for (let i = 0, k = Math.max(1, Math.round(W / 1.5)); i < k; i++)
      addCylinder(M, 0.035, 0.035, 0.12, 10, -w2 + (W * (i + 0.5)) / k, 0.5, 0.03, C.metal, Math.PI / 2);
  }
  if (y === 'gabion') {
    const rows = Math.max(1, Math.round(H / 0.6)),
      rh = H / rows;
    for (let j = 0; j < rows; j++) {
      const z1 = -0.28 * j,
        d = 0.75,
        n = Math.max(1, Math.round(W / 1.2)),
        bw = W / n;
      for (let i = 0; i < n; i++) {
        const a = -w2 + bw * i,
          y0 = rh * j;
        span(F, a + 0.05, a + bw - 0.05, y0 + 0.05, y0 + rh - 0.05, z1 - d, z1 - 0.06, C.stone2);
        const nx = Math.round(bw / 0.15),
          ny = Math.round(rh / 0.14);
        for (let u = 0; u < nx; u++) {
          for (let v = 0; v < ny; v++)
            addBlob(
              F,
              0.085 + R() * 0.03,
              0,
              a + (bw * (u + 0.5)) / nx,
              y0 + (rh * (v + 0.5)) / ny,
              z1 - 0.08,
              stone[Math.floor(R() * 3)],
              1.1,
              0.85,
              0.9,
            );
          for (let v = 0; v < 3; v++)
            addBlob(F, 0.085, 0, a + (bw * (u + 0.5)) / nx, y0 + rh - 0.08, z1 - 0.15 - v * 0.15, stone[Math.floor(R() * 3)], 1.1, 0.8, 1);
        }
        for (let u = 0; u <= bw / 0.12; u++) {
          const x = Math.min(a + bw, a + u * 0.12);
          addWire(M, [x, y0, z1], [x, y0 + rh, z1], C.metal, 0.003, 4);
          addWire(M, [x, y0 + rh, z1], [x, y0 + rh, z1 - 0.5], C.metal, 0.003, 4);
        }
        for (let v = 0; v <= rh / 0.12; v++) addWire(M, [a, y0 + v * 0.12, z1], [a + bw, y0 + v * 0.12, z1], C.metal, 0.003, 4);
      }
    }
    back = -0.28 * (rows - 1) - 0.75;
  }
  if (y === 'crib') {
    const n = Math.max(2, Math.round(H / 0.22)),
      h = H / n;
    for (let j = 0; j < n; j++) {
      const z = -0.05 * j;
      span(F, -w2, w2, h * j + 0.004, h * (j + 1) - 0.004, z - 0.2, z, clad[j % 3]);
      if (j % 2) {
        const k = Math.max(2, Math.round(W / 1.4));
        for (let i = 0; i <= k; i++) {
          const x = THREE.MathUtils.clamp(-w2 + (W * i) / k, -w2 + 0.13, w2 - 0.13);
          span(F, x - 0.11, x + 0.11, h * j + 0.006, h * (j + 1) - 0.006, z - 1.1, z + 0.05, C.trim);
        }
      }
    }
    for (let i = 0; i < W; i++) addCylinder(M, 0.022, 0.022, 0.02, 8, -w2 + 0.5 + i, h * 0.5, 0.01, C.metal, Math.PI / 2);
    back = -0.05 * n - 0.15;
  }
  if (y === 'sheetPile') {
    const pitch = 0.6,
      n = Math.round(W / pitch),
      s = W / n,
      t = 0.018,
      dz = 0.14,
      one = [
        [0, 0],
        [0.18, 0],
        [0.3, 1],
        [0.7, 1],
        [0.82, 0],
        [1, 0],
      ];
    const pts = [];
    for (let i = 0; i < n; i++)
      one.forEach(([u, v], k) => {
        if (k || !i) pts.push([-w2 + s * (i + u), v * dz * (i & 1 ? 1 : 1)]);
      });
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      M.push({
        g: box(l + 0.004, H, t)
          .rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0]))
          .translate((a[0] + b[0]) / 2, H / 2, (a[1] + b[1]) / 2),
        c: i % 5 === 2 ? C.clad3 : C.clad,
      });
    }
    span(F, -w2 - 0.05, w2 + 0.05, H - 0.05, H + 0.3, -0.12, 0.26, C.stone);
    for (let i = 0; i < n; i += 2) {
      const x = -w2 + s * (i + 0.5);
      span(M, x - 0.12, x + 0.12, H * 0.6, H * 0.6 + 0.24, dz, dz + 0.04, C.metal);
      addCylinder(M, 0.05, 0.05, 0.1, 8, x, H * 0.6 + 0.12, dz + 0.08, C.metal, Math.PI / 2);
    }
    back = -0.03;
  }
  if (y === 'soldierPile') {
    const n = Math.max(1, Math.round(W / 1.8)),
      s = W / n;
    for (let i = 0; i <= n; i++) {
      const x = -w2 + s * i;
      span(M, x - 0.1, x + 0.1, 0, H + 0.15, 0.09, 0.105, C.metal);
      span(M, x - 0.1, x + 0.1, 0, H + 0.15, -0.105, -0.09, C.metal);
      span(M, x - 0.008, x + 0.008, 0, H + 0.15, -0.09, 0.09, C.metal);
    }
    const k = Math.round(H / 0.2);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < k; j++)
        span(
          F,
          -w2 + s * i + 0.012,
          -w2 + s * (i + 1) - 0.012,
          (H * j) / k + 0.004,
          (H * (j + 1)) / k - 0.004,
          -0.085,
          0.0 + R() * 0.02,
          [C.beam, C.trim, C.clad2][Math.floor(R() * 3)],
        );
    back = -0.1;
  }
  if (y === 'boulder') {
    const rows = Math.max(2, Math.round(H / 0.55));
    for (let j = 0; j < rows; j++) {
      let x = -w2 + (j & 1 ? -0.1 : 0.1);
      const h = H / rows;
      while (x < w2 - 0.1) {
        const w = 0.55 + R() * 0.45;
        addBlob(F, 0.5, 1, x + w / 2, h * (j + 0.45), -0.22 * j - 0.15 + R() * 0.08, stone[Math.floor(R() * 3)], w * 1.08, h * 1.25, 0.85);
        x += w * 0.94;
      }
    }
    lean = 1;
    back = -0.22 * (rows - 1) - 0.42;
    for (let i = 0; i < W * 2; i++)
      addBlob(
        Lf,
        0.09 + R() * 0.08,
        1,
        -w2 + R() * W,
        H * (0.3 + (0.7 * Math.round(R() * 2)) / 2),
        -0.22 * rows * 0.6 + 0.15 * R(),
        [C.leaf, C.leaf2, C.leaf3][i % 3],
        1.2,
        0.7,
        1,
      );
  }
  if (y === 'segmental') {
    const n = Math.max(2, Math.round(H / 0.2)),
      h = H / n;
    for (let j = 0; j < n; j++) {
      const z = -0.035 * j,
        bw = W / Math.round(W / 0.42);
      for (let i = 0; i <= Math.round(W / 0.42); i++) {
        const a = Math.max(-w2, -w2 + bw * (i - (j & 1 ? 0.5 : 0))),
          b = Math.min(w2, -w2 + bw * (i + 1 - (j & 1 ? 0.5 : 0)));
        if (b - a < 0.05) continue;
        const m = (a + b) / 2,
          e = (b - a) / 2;
        addExtrusion(
          F,
          [
            [a + 0.004, z - 0.3],
            [b - 0.004, z - 0.3],
            [b - 0.004, z - 0.05],
            [m + e * 0.4, z],
            [m - e * 0.4, z],
            [a + 0.004, z - 0.05],
          ]
            .map(([q, r]) => [q, -r])
            .reverse(),
          h * j + 0.003,
          h * (j + 1) - 0.003,
          clad[Math.floor(R() * 3)],
          new THREE.Matrix4().makeRotationX(-Math.PI / 2),
        );
      }
    }
    span(F, -w2 - 0.02, w2 + 0.02, H, H + 0.08, -0.035 * n - 0.33, -0.035 * n + 0.07, C.trim);
    back = -0.035 * n - 0.28;
  }
  if (y === 'terrace') {
    const n = 3,
      h = H / n,
      d = 0.75;
    for (let j = 0; j < n; j++) {
      const z = -d * j,
        o = [rectPoly(-w2, w2, 0, h * (j + 1))];
      core(F, o, [], z - 0.2, z - 0.03, C.mortar);
      skin(F, 'brickFlemish', 1, z - 0.03, [rectPoly(-w2, w2, h * j, h * (j + 1))], [], clad, 1, p.seed + j);
      span(F, -w2 - 0.03, w2 + 0.03, h * (j + 1), h * (j + 1) + 0.06, z - 0.25, z + 0.04, C.trim);
      if (j < n - 1) {
        span(So, -w2, w2, 0, h * (j + 1) - 0.04, z - d - 0.03, z - 0.2, C.soil);
        for (let i = 0; i < W * 4; i++) {
          const r = 0.1 + R() * 0.12;
          addBlob(
            Lf,
            r,
            1,
            -w2 + 0.15 + R() * (W - 0.3),
            h * (j + 1) + r * 0.5,
            z - 0.35 - R() * 0.25,
            [C.leaf, C.leaf2, C.leaf3][i % 3],
            1.1,
            0.95,
            1,
          );
        }
      }
    }
    back = -d * (n - 1) - 0.2;
  }
  if (p.backfill) {
    const e = back + 0.02;
    alongX(
      So,
      [
        [lean ? -0.35 : e, 0.02],
        [e, H - 0.05],
        [e - 1.4, H - 0.02],
        [e - 1.4, 0.02],
      ],
      -w2 + 0.01,
      w2 - 0.01,
      C.soil,
    );
    alongX(
      So,
      [
        [e, H - 0.06],
        [e, H - 0.005],
        [e - 1.42, H + 0.03],
        [e - 1.42, H - 0.06],
      ],
      -w2,
      w2,
      C.leaf,
    );
    for (let i = 0; i < W * 3; i++) {
      const x = -w2 + R() * W,
        z = e - 0.15 - R() * 1.1;
      Lf.push({
        g: new THREE.ConeGeometry(0.03 + R() * 0.02, 0.14 + R() * 0.1, 4).translate(x, H + 0.08, z),
        c: R() < 0.5 ? C.leaf2 : C.leaf3,
      });
    }
  }
  if (p.guard) {
    const z = Math.min(back + 0.13, -0.1),
      n = Math.max(1, Math.round(W / 1.5));
    for (let i = 0; i <= n; i++) {
      const x = THREE.MathUtils.clamp(-w2 + (W * i) / n, -w2 + 0.03, w2 - 0.03);
      addWire(M, [x, H, z], [x, H + 1.1, z], C.metal, 0.022);
    }
    for (const q of [0.3, 0.55, 0.8, 1.1]) addWire(M, [-w2, H + q, z], [w2, H + q, z], C.metal, q > 1 ? 0.024 : 0.01);
  }
  assemble(
    root,
    [
      ['wall', F, MAT],
      ['soil', So, MAT],
      ['foliage', Lf, MAT],
      ['rail', M, METAL],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: 0.5 };
  return root;
}
