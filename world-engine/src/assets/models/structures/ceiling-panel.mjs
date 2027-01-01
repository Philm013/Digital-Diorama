/*
 * Ceiling: ceilings that hang at a set height: beamed, coffered, tray, tongue-and-groove, suspended grid, acoustic
 * rafts, barrel vault and exposed services, with working light fittings.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import {
  addBlob, addCylinder, addExtrusion, addLathe, addRod, addTube, addWire, assemble, BASE, bindPart, box, COLORWAYS, core, EMIT,
  insetPoly, MAT, METAL, moved, openingPoly, prism, rectPoly, ring, shade, SMOOTH, span, zonesFor,
} from './kit.mjs';
export { COLORWAYS, pose } from './kit.mjs';

export const meta = {
  id: 'ceiling-panel',
  name: 'Ceiling',
  category: 'Interior',
  summary:
    'Ceilings that hang at a set height: beamed, coffered, tray, tongue-and-groove, suspended grid, acoustic rafts, barrel vault and exposed services, with working light fittings.',
};
export const VARIANTS = {
  'oak-beams': { label: 'Oak beams', params: { colorway: 'cottage' } },
  coffered: { label: 'Coffered', params: { type: 'coffered', colorway: 'limestone' } },
  tray: { label: 'Tray', params: { type: 'tray', colorway: 'coastal' } },
  boarded: { label: 'Tongue and groove', params: { type: 'boarded', colorway: 'nordic-timber' } },
  'office-grid': { label: 'Suspended grid', params: { type: 'grid', colorway: 'monochrome', width: 6 } },
  'acoustic-rafts': { label: 'Acoustic rafts', params: { type: 'rafts', colorway: 'coastal', width: 6 } },
  barrel: { label: 'Barrel vault', params: { type: 'barrel', colorway: 'heritage-brick' } },
  'open-services': { label: 'Exposed services', params: { type: 'services', colorway: 'industrial-loft', width: 6 } },
  groin: { label: 'Ribbed vault', params: { type: 'groin', colorway: 'limestone', width: 4, depth: 4, height: 3 } },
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
  type: {
    type: 'choice',
    default: 'beams',
    options: ['beams', 'coffered', 'tray', 'boarded', 'grid', 'rafts', 'barrel', 'groin', 'services'],
    label: 'Type',
    affects: 'geometry',
    describe: 'Type.',
  },
  lights: {
    type: 'choice',
    default: 'pendant',
    options: ['none', 'pendant', 'recessed', 'chandelier'],
    label: 'Lights',
    affects: 'geometry',
    describe: 'Lights.',
  },
  width: { type: 'range', default: 5, min: 1.5, max: 16, step: 0.25, label: 'Width (m)', affects: 'geometry', describe: 'Width (m).' },
  depth: { type: 'range', default: 4, min: 1.5, max: 16, step: 0.25, label: 'Depth (m)', affects: 'geometry', describe: 'Depth (m).' },
  height: {
    type: 'range',
    default: 2.7,
    min: 2.1,
    max: 6,
    step: 0.1,
    label: 'Ceiling Height (m)',
    affects: 'geometry',
    describe: 'Height of the ceiling plane above the origin.',
  },
  spacing: { type: 'range', default: 0.9, min: 0.4, max: 2, step: 0.1, label: 'Module (m)', affects: 'geometry', describe: 'Module (m).' },
  lining: {
    type: 'color',
    default: BASE.lining,
    label: 'Lining',
    affects: 'colors',
    describe: 'Lining colour. Leave unset to follow the colorway.',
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
  beam: {
    type: 'color',
    default: BASE.beam,
    label: 'Structure',
    affects: 'colors',
    describe: 'Structure colour. Leave unset to follow the colorway.',
  },
  clad: {
    type: 'color',
    default: BASE.clad,
    label: 'Cladding',
    affects: 'colors',
    describe: 'Cladding colour. Leave unset to follow the colorway.',
  },
  glow: {
    type: 'color',
    default: BASE.glow,
    label: 'Light',
    affects: 'colors',
    describe: 'Light colour. Leave unset to follow the colorway.',
  },
  fabric: {
    type: 'color',
    default: BASE.fabric,
    label: 'Fabric',
    affects: 'colors',
    describe: 'Fabric colour. Leave unset to follow the colorway.',
  },
  stone: {
    type: 'color',
    default: BASE.stone,
    label: 'Stone',
    affects: 'colors',
    describe: 'Stone colour. Leave unset to follow the colorway.',
  },
};
export const rig = {};
export const detach = ['ceiling', 'beams', 'services', 'lights'];
export const night = { fittings: { color: '#ffd9a0', intensity: 1.1, distance: 5, describe: 'Pendants, downlights and cove.' } };
const { resolve } = bindPart({ params: () => params, rig: () => rig });

export function createAsset(userParams = {}) {
  const p = resolve(userParams),
    C = zonesFor(p.colorway, userParams),
    root = new THREE.Group();
  root.name = meta.id;
  const W = p.width,
    D = p.depth,
    H = p.height,
    w2 = W / 2,
    d2 = D / 2,
    P = [],
    B = [],
    M = [],
    E = [],
    SM = [],
    nx = Math.max(1, Math.round(W / p.spacing)),
    nz = Math.max(1, Math.round(D / p.spacing)),
    a = W / nx,
    b = D / nz,
    t = p.type;
  const flat = c => span(P, -w2, w2, H, H + 0.03, -d2, d2, c);
  let ly = H;
  if (t === 'beams') {
    flat(C.lining);
    const cross = Math.abs(W) > 3;
    if (cross) span(B, -0.13, 0.13, H - 0.28, H, -d2, d2, C.beam);
    for (let j = 0; j <= nz * 1.6; j++) {
      const z = -d2 + 0.06 + ((D - 0.12) * j) / Math.floor(nz * 1.6);
      span(B, -w2, cross ? -0.13 : w2, H - 0.16, H, z - 0.055, z + 0.055, C.beam);
      if (cross) span(B, 0.13, w2, H - 0.16, H, z - 0.055, z + 0.055, C.beam);
    }
  }
  if (t === 'coffered') {
    flat(C.lining3);
    const o = [rectPoly(-w2, w2, -d2, d2)],
      hs = [];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        hs.push(rectPoly(-w2 + a * i + 0.09, -w2 + a * (i + 1) - 0.09, -d2 + b * j + 0.09, -d2 + b * (j + 1) - 0.09));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const h = hs[i * nz + j];
        core(B, [rectPoly(-w2 + a * i, -w2 + a * (i + 1), -d2 + b * j, -d2 + b * (j + 1))], [h], 0, 0.22, C.trim);
        ring(B, h, insetPoly(h, 0.05), 0.1, 0.22, C.lining);
        const q = insetPoly(h, 0.12);
        ring(B, q, insetPoly(q, 0.025), 0.2, 0.22, C.trim);
      }
    void o;
    moved(B, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, H, 0));
  }
  if (t === 'tray') {
    const e = Math.min(0.7, W / 5),
      q = rectPoly(-w2, w2, -d2, d2),
      h1 = insetPoly(q, e),
      h2 = insetPoly(h1, 0.18);
    ring(P, q, h1, 0, 0.03, C.lining);
    ring(P, h1, insetPoly(h1, -0.02), -0.15, 0.03, C.lining3);
    ring(P, h1, h2, -0.18, -0.15, C.lining);
    ring(P, h2, insetPoly(h2, -0.02), -0.3, -0.15, C.lining3);
    prism(P, h2, -0.33, -0.3, C.clad);
    ring(B, insetPoly(h1, -0.03), insetPoly(h1, 0.03), 0, 0.035, C.trim);
    ring(E, insetPoly(h1, 0.02), insetPoly(h1, 0.045), -0.15, -0.135, C.glow);
    const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, H, 0);
    [P, B, E].forEach(l => moved(l, m));
    ly = H + 0.3;
  }
  if (t === 'boarded') {
    const n = Math.round(D / 0.12);
    for (let i = 0; i < n; i++)
      span(
        P,
        -w2,
        w2,
        H,
        H + 0.02,
        -d2 + (D * i) / n + 0.003,
        -d2 + (D * (i + 1)) / n - 0.003,
        [C.beam, shade(C.beam, 0.93), shade(C.beam, 1.05)][(i * 7) % 3],
      );
    span(P, -w2, w2, H + 0.02, H + 0.035, -d2, d2, C.trim);
    for (const s of [-1, 1]) {
      span(B, -w2, w2, H - 0.07, H, Math.min(s * d2, s * (d2 - 0.03)), Math.max(s * d2, s * (d2 - 0.03)), C.lining);
      span(B, Math.min(s * w2, s * (w2 - 0.03)), Math.max(s * w2, s * (w2 - 0.03)), H - 0.07, H, -d2, d2, C.lining);
    }
  }
  if (t === 'grid') {
    const gx = Math.max(1, Math.round(W / 0.6)),
      gz = Math.max(1, Math.round(D / 0.6));
    for (let i = 0; i < gx; i++)
      for (let j = 0; j < gz; j++) {
        const x0 = -w2 + (W * i) / gx,
          z0 = -d2 + (D * j) / gz,
          x1 = x0 + W / gx,
          z1 = z0 + D / gz;
        if (p.lights !== 'none' && i % 3 === 1 && j % 3 === 1) {
          span(E, x0 + 0.02, x1 - 0.02, H + 0.004, H + 0.02, z0 + 0.02, z1 - 0.02, C.glow);
          for (let k = 1; k < 4; k++)
            span(
              M,
              x0 + 0.02,
              x1 - 0.02,
              H - 0.012,
              H + 0.004,
              z0 + ((z1 - z0) * k) / 4 - 0.004,
              z0 + ((z1 - z0) * k) / 4 + 0.004,
              C.lining,
            );
        } else if (i % 4 === 3 && j % 4 === 0) {
          for (let k = 0; k < 6; k++)
            M.push({
              g: box(W / gx - 0.05, 0.006, 0.07)
                .rotateX(0.5)
                .translate((x0 + x1) / 2, H + 0.01, z0 + ((z1 - z0) * (k + 0.5)) / 6),
              c: C.metal,
            });
        } else span(P, x0 + 0.008, x1 - 0.008, H + 0.004, H + 0.02, z0 + 0.008, z1 - 0.008, (i * 3 + j) % 5 ? C.lining : C.lining3);
      }
    for (let i = 0; i <= gx; i++) span(B, -w2 + (W * i) / gx - 0.012, -w2 + (W * i) / gx + 0.012, H - 0.004, H + 0.03, -d2, d2, C.lining2);
    for (let j = 0; j <= gz; j++) span(B, -w2, w2, H - 0.003, H + 0.029, -d2 + (D * j) / gz - 0.012, -d2 + (D * j) / gz + 0.012, C.lining2);
    for (const x of [-0.42, 0, 0.42]) for (const z of [-0.42, 0, 0.42]) addRod(M, [x * W, H + 0.02, z * D], [x * W, H + 0.62, z * D], C.metal, 0.004, 4); // the wires it hangs by
  }
  if (t === 'rafts') {
    span(P, -w2, w2, H + 0.5, H + 0.6, -d2, d2, C.stone);
    const n = Math.max(2, Math.round(W / 1.5)),
      m = Math.max(1, Math.round(D / 1.7));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const cx = -w2 + (W * (i + 0.5)) / n,
          cz = -d2 + (D * (j + 0.5)) / m,
          y = H + ((i + j) % 3) * 0.1,
          q = openingPoly((i + j) & 1 ? 'octagon' : 'circle', cx, (W / n) * 0.86, -cz - (W / n) * 0.43, -cz + (W / n) * 0.43),
          k = P.length;
        prism(P, q, 0, 0.05, (i + j) % 3 ? C.clad : C.fabric);
        moved(P, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, y, 0), k);
        for (const s of [-1, 1])
          addWire(M, [cx + ((s * W) / n) * 0.25, y + 0.05, cz], [cx + ((s * W) / n) * 0.25, H + 0.5, cz], C.metal, 0.004, 5);
      }
  }
  if (t === 'barrel') {
    const N = 18,
      rise = Math.min(W * 0.3, 1.4),
      pt = i => {
        const an = (Math.PI * i) / N;
        return [-w2 * Math.cos(an), H + rise * Math.sin(an)];
      },
      outer = [],
      inner = [];
    for (let i = 0; i <= N; i++) {
      inner.push(pt(i));
      outer.push([pt(i)[0] * 1.04, pt(i)[1] + 0.06]);
    }
    for (let i = 0; i < N; i++) addExtrusion(P, [inner[i], inner[i + 1], outer[i + 1], outer[i]], -d2, d2, i & 1 ? C.lining : C.lining2);
    const k = Math.max(1, Math.round(D / 1.4));
    for (let j = 0; j <= k; j++) {
      const z = THREE.MathUtils.clamp(-d2 + (D * j) / k, -d2 + 0.09, d2 - 0.09);
      for (let i = 0; i < N; i++)
        addExtrusion(
          B,
          [
            inner[i],
            inner[i + 1],
            [inner[i + 1][0] * 0.94, H + (inner[i + 1][1] - H) * 0.94],
            [inner[i][0] * 0.94, H + (inner[i][1] - H) * 0.94],
          ],
          z - 0.08,
          z + 0.08,
          C.trim,
        );
    }
    ly = H + rise;
  }
  if (t === 'groin') {
    const N = 10,
      rise = Math.min(W, D) * 0.42,
      h = (u, v) => {
        const f = q => Math.sqrt(Math.max(0, 1 - q * q));
        return Math.max(f(u), f(v));
      },
      V = [],
      pt = (i, j) => {
        const u = -1 + (2 * i) / (2 * N),
          v = -1 + (2 * j) / (2 * N);
        return [u * w2, H - rise + rise * h(u, v), v * d2];
      };
    for (let i = 0; i < 2 * N; i++)
      for (let j = 0; j < 2 * N; j++) {
        const A = pt(i, j),
          B2 = pt(i + 1, j),
          C2 = pt(i + 1, j + 1),
          D2 = pt(i, j + 1),
          same = i < N === j < N;
        const T2 = same
          ? [
              [A, B2, C2],
              [A, C2, D2],
            ]
          : [
              [A, B2, D2],
              [B2, C2, D2],
            ];
        for (const [x, y, z] of T2) {
          V.push(...x, ...y, ...z);
          V.push(...[x, z, y].flatMap(q => [q[0], q[1] + 0.05, q[2]]));
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V), 3));
    P.push({ g, c: C.lining });
    const rib = f =>
      addTube(
        SM,
        Array.from({ length: 21 }, (_, i) => {
          const [u, v] = f(-1 + i / 10);
          return [u * w2, H - rise + rise * h(u, v) - 0.03, v * d2];
        }),
        0.06,
        C.trim,
        40,
        6,
      );
    rib(s => [s, s]);
    rib(s => [s, -s]);
    for (const e of [-1, 1]) {
      const arch = (fx, fz) =>
        addTube(
          SM,
          Array.from({ length: 21 }, (_, i) => {
            const an = (Math.PI * i) / 20,
              q = -Math.cos(an);
            return [fx(q), H - rise + rise * Math.sin(an), fz(q)];
          }),
          0.07,
          C.trim,
          40,
          6,
        );
      arch(
        q => q * w2,
        () => e * d2,
      );
      arch(
        () => e * w2,
        q => q * d2,
      );
    }
    addLathe(
      SM,
      [
        [0, -0.14],
        [0.1, -0.1],
        [0.15, -0.02],
        [0.12, 0.04],
      ],
      12,
      0,
      H,
      0,
      C.trim,
    );
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        span(B, x * w2 - 0.16, x * w2 + 0.16, 0, H - rise, z * d2 - 0.16, z * d2 + 0.16, C.stone);
        span(B, x * w2 - 0.21, x * w2 + 0.21, H - rise - 0.14, H - rise + 0.02, z * d2 - 0.21, z * d2 + 0.21, C.trim);
        span(B, x * w2 - 0.21, x * w2 + 0.21, 0, 0.18, z * d2 - 0.21, z * d2 + 0.21, C.trim);
      }
    ly = H - 0.12;
  }
  if (t === 'services') {
    span(P, -w2, w2, H + 0.45, H + 0.6, -d2, d2, C.stone);
    for (let i = 0; i <= Math.round(W / 2); i++) {
      const x = THREE.MathUtils.clamp(-w2 + (W * i) / Math.round(W / 2), -w2 + 0.1, w2 - 0.1);
      span(B, x - 0.08, x + 0.08, H + 0.17, H + 0.185, -d2, d2, C.beam);
      span(B, x - 0.008, x + 0.008, H + 0.185, H + 0.45, -d2, d2, C.beam);
    }
    addCylinder(M, 0.2, 0.2, W, 20, 0, H - 0.06, -d2 * 0.35, C.metal, 0, 0, Math.PI / 2);
    for (let i = 0; i < W / 0.7; i++) {
      M.push({
        g: new THREE.TorusGeometry(0.203, 0.012, 6, 20).rotateY(Math.PI / 2).translate(-w2 + 0.35 + i * 0.7, H - 0.06, -d2 * 0.35),
        c: C.metal,
      });
    }
    for (let i = 0; i < Math.floor(W / 1.6); i++) {
      const x = -w2 + 0.9 + i * 1.6;
      span(M, x - 0.18, x + 0.18, H - 0.3, H - 0.22, -d2 * 0.35 - 0.1, -d2 * 0.35 + 0.1, C.lining2);
    }
    for (const [z, r, c] of [
      [d2 * 0.3, 0.035, C.fabric],
      [d2 * 0.42, 0.028, C.clad],
      [d2 * 0.55, 0.045, C.lining2],
    ])
      addWire(M, [-w2, H + 0.08, z], [w2, H + 0.08, z], c, r, 10);
    span(M, -w2, w2, H + 0.05, H + 0.06, d2 * 0.72, d2 * 0.72 + 0.3, C.metal);
    for (const z of [d2 * 0.72, d2 * 0.72 + 0.29]) span(M, -w2, w2, H + 0.06, H + 0.11, z, z + 0.01, C.metal);
  }
  if (p.lights !== 'none' && t !== 'grid') {
    const n = Math.max(1, Math.round(W / 2)),
      at = i => -w2 + (W * (i + 0.5)) / n;
    if (p.lights === 'pendant')
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? 0 : at(i),
          y = Math.min(H - 0.55, ly - 0.55);
        addRod(
          M,
          [x, y + 0.2, 0],
          [
            x,
            t === 'rafts' || t === 'services'
              ? H + 0.45
              : t === 'barrel'
                ? H + Math.min(W * 0.3, 1.4) * Math.sqrt(Math.max(0, 1 - (x / w2) ** 2))
                : t === 'groin'
                  ? H
                  : ly,
            0,
          ],
          C.metal,
          0.006,
          6,
        );
        addLathe(
          SM,
          [
            [0.03, 0.2],
            [0.05, 0.17],
            [0.17, 0.02],
            [0.17, 0],
            [0.155, 0],
            [0.04, 0.15],
            [0.01, 0.16],
          ],
          20,
          x,
          y,
          0,
          C.fabric,
        );
        addBlob(E, 0.055, 2, x, y + 0.045, 0, C.glow);
      }
    if (p.lights === 'recessed')
      for (let i = 0; i < n * 2; i++)
        for (const z of [-d2 * 0.5, d2 * 0.5]) {
          const x = -w2 + (W * (i + 0.5)) / (n * 2);
          addCylinder(M, 0.065, 0.065, 0.012, 16, x, ly - 0.004, z, C.metal);
          addCylinder(E, 0.045, 0.045, 0.012, 16, x, ly - 0.008, z, C.glow);
        }
    if (p.lights === 'chandelier') {
      const y = ly - 0.75;
      addRod(M, [0, y + 0.3, 0], [0, ly, 0], C.metal, 0.01);
      addLathe(
        M,
        [
          [0, 0],
          [0.04, 0.02],
          [0.05, 0.08],
          [0.02, 0.14],
          [0.035, 0.24],
          [0.01, 0.32],
        ],
        12,
        0,
        y,
        0,
        C.metal,
      );
      for (let i = 0; i < 8; i++) {
        const an = (i * Math.PI) / 4,
          cx = Math.cos(an),
          cz = Math.sin(an);
        addTube(
          M,
          [
            [0, y + 0.08, 0],
            [cx * 0.18, y, cz * 0.18],
            [cx * 0.36, y + 0.02, cz * 0.36],
            [cx * 0.42, y + 0.12, cz * 0.42],
          ],
          0.008,
          C.metal,
          14,
          6,
        );
        addCylinder(SM, 0.014, 0.014, 0.1, 8, cx * 0.42, y + 0.18, cz * 0.42, C.lining3);
        addBlob(E, 0.02, 1, cx * 0.42, y + 0.25, cz * 0.42, C.glow, 1, 1.7, 1);
      }
    }
  }
  assemble(
    root,
    [
      ['ceiling', P, MAT],
      ['beams', B, MAT],
      ['services', M, METAL],
      ['turned', SM, SMOOTH],
      ['lights', E, EMIT],
    ],
    p.mergeForProduction,
  );
  root.userData.part = meta.id;
  root.userData.params = { ...userParams };
  root.userData.footprint = { w: W, h: H, t: D };
  return root;
}
