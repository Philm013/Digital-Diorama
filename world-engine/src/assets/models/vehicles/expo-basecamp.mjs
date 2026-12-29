// Overland park: the terraces and trails of the showground.
// LICENSE  MIT. Copyright (c) 2026 Omni-Transit contributors.
import { bench, settings, poser, showNight, PI, TAU, sin, cos, shade } from './kit.mjs';

const BASE = {
  paint: '#f4f6f7', accent: '#ff570a', trim: '#223042', metal: '#b3c6d1', glass: '#8ad9fd', lamp: '#f3fbff',
  deck: '#b57644', earth: '#98613d',
};
export const COLORWAYS = {
  default: { ...BASE }, 'Alpine blue': { ...BASE, paint: '#ecf3fc', accent: '#2183f4', trim: '#1f344e' },
  'Silver circuit': { ...BASE, paint: '#98a9b1', accent: '#ffe52f', trim: '#19232a' },
};
export const presets = COLORWAYS;
export const params = settings(COLORWAYS, {
  width: {
    type: 'range', label: 'Deck width', default: 32, min: 28, max: 36, step: 1, unit: 'm', affects: 'geometry',
    describe: 'East-west span of the Overland Park pad.',
  },
  depth: {
    type: 'range', label: 'Deck depth', default: 44, min: 40, max: 48, step: 1, unit: 'm', affects: 'geometry',
    describe: 'North-south span of the SUV terrace and proving ground.',
  },
  rocks: {
    type: 'toggle', label: 'Rock obstacles', default: true, affects: 'geometry',
    describe: 'Include sandstone boulders and articulation mounds.',
  },
});
export const rig = {};
export const detach = ['foundation', 'terrace', 'trail'];
export { showNight as night };
export const setPose = poser(rig);

export function createAsset(user) {
  const { p, C, pin, block, cyl, ring, oval, loft, done } = bench(
    { id: 'expo-basecamp', COLORWAYS, params, rig, signs: true }, user,
  );
  p.meshQuality;
  // Overland Park: modern SUV terrace + sculpted red-rock adventure proving ground.
  const w = 0.5 * p.width, d = 0.5 * p.depth, ink = C.trim, white = C.paint, accent = C.accent;
  const outline = (r, y) => {
    const path = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j <= 10; j++) {
        const q = (i * PI) / 2 + (j * PI) / 20;
        path.push([(0 === i || 3 === i ? w - 5.5 : 5.5 - w) + r * cos(q), y, (i < 2 ? d - 5.5 : 5.5 - d) + r * sin(q)]);
      }
    }
    return path;
  };
  pin('foundation'); loft([outline(4.9, -1.5), outline(5.4, -1.14), outline(5.4, -0.93)], ink);
  loft([outline(5.42, -0.93), outline(5.45, -0.85)], accent);
  loft([outline(5.47, -0.85), outline(5.5, -0.72), outline(5.5, -0.19), outline(5.36, -0.1)], white);
  loft([outline(5.2, -0.11), outline(5.2, -0.01)], 9411236);
  // North half: sleek polished SUV & Crossover terrace (z: -d+1 to -1.5)
  pin('terrace'); block(2 * w - 3.4, 0.12, 17.2, 0, 0.04, -11.2, 14476264);
  for (let i = -4; i <= 4; i++) { block(2 * w - 3.6, 0.126, 0.04, 0, 0.042, 1.9 * i - 11.2, 11056575); }
  for (let i = -6; i <= 6; i++) {
    block(0.04, 0.126, 17, 2.1 * i, 0.042, -11.2, 11056575);
    // 4 circular display pads for the 4 modern SUVs/crossovers
  }
  for (const [px, pz] of [[-7.2, -15.2], [7.2, -15.2], [-7.2, -6.8], [7.2, -6.8]]) {
    cyl(3.25, 0.18, px, 0.16, pz, ink, 'y', 48); cyl(3.2, 0.05, px, 0.27, pz, accent, 'y', 48);
    cyl(3.15, 0.1, px, 0.33, pz, white, 'y', 48); ring(2.96, 0.02, px, 0.385, pz, C.metal, 'y', 48, 4);
    ring(2.74, 0.012, px, 0.385, pz, C.lamp, 'y', 48, 4);
  }
  // Divider curb between terrace & proving ground
  block(2 * w - 3.2, 0.22, 0.42, 0, 0.1, -2.35, white); block(2 * w - 3.4, 0.06, 0.46, 0, 0.22, -2.35, accent);
  // South half: red-rock overland proving ground (z: -2 to +d-1)
  pin('trail'); block(2 * w - 3.4, 0.1, 21.2, 0, 0.03, 8.6, 12092502);
  // Sculpted sandstone & gravel terrain variation
  let seed = 42;
  const rand = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  for (let i = 0; i < 28; i++) {
    const tx = (rand() - 0.5) * (1.7 * w), tz = 18.5 * rand() - 0.5;
    oval(
      2.4 + 2.8 * rand(), 0.12 + 0.12 * rand(), 2.2 + 2.4 * rand(), tx, 0.06, tz, shade(12750688, 0.82 + 0.28 * rand()),
    );
  }
  // Rock-crawl articulation mound & perimeter boulders
  if (p.rocks) {
    for (const [rx, rz, sx, sy, sz] of [
      [-12.4, 1.2, 2.6, 1.2, 2.2], [-13, 6.5, 2.2, 1.5, 2.8], [-12.2, 15.2, 2.8, 1.3, 2.5], [12.6, 2, 2.4, 1.4, 2.6],
      [12.8, 11.4, 2.6, 1.1, 2.2], [11.5, 17.4, 2.9, 1.3, 2.3], [-5.6, 17.8, 2.2, 0.9, 1.9], [4.8, 18.2, 2.5, 1, 2],
    ]) {
      oval(sx, sy, sz, rx, 0.28, rz, shade(9203030, 0.8 + 0.32 * rand()), 1);
      oval(0.55 * sx, 0.6 * sy, 0.55 * sz, rx + 0.9, 0.18, rz + 0.6, shade(8021336, 0.8 + 0.25 * rand()), 0);
    }
    // Low rock ramp under the Bastion 110 / UTV display spot
    oval(3.2, 0.52, 2.4, -7.4, 0.08, 3.6, 10386786, 1); oval(2.4, 0.42, 1.8, -7.8, 0.12, 12, 9400922, 1);
  }
  // Basecamp campfire ring & timber benches
  const fx = -0.4, fz = 12.4;
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10;
    oval(0.32, 0.22, 0.28, fx + 0.62 * cos(a), 0.14, fz + 0.62 * sin(a), 6906974);
  }
  cyl(0.46, 0.08, fx, 0.1, fz, 2761246, 'y', 12); oval(0.38, 0.26, 0.38, fx, 0.18, fz, C.accent);
  for (const s of [-1, 1]) {
    block(1.5, 0.09, 0.36, fx, 0.42, fz + 1.45 * s, C.deck);
    for (const e of [-0.55, 0.55]) { block(0.12, 0.36, 0.28, fx + e, 0.22, fz + 1.45 * s, ink); }
  }
  // Perimeter bollards with warm wayfinding caps
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const bz = 4 * i - 14;
      cyl(0.09, 0.48, s * (w - 0.65), 0.22, bz, ink, 'y', 8); cyl(0.095, 0.1, s * (w - 0.65), 0.46, bz, C.lamp, 'y', 8);
    }
    // Two vertical exhibition banners
  }
  for (const [bx, bz, dir] of [[0.9 - w, -2.3, 1], [w - 0.9, -2.3, -1]]) {
    cyl(0.07, 4.9, bx, 2.4, bz, C.metal, 'y', 8); block(1.25, 3.1, 0.04, bx + 0.68 * dir, 3.2, bz, accent);
    block(1.26, 0.1, 0.048, bx + 0.68 * dir, 1.72, bz, white);
    for (let i = -1; i <= 1; i++) { block(0.16, 0.62, 0.052, bx + 0.68 * dir + 0.26 * i, 4, bz, white, -0.4); }
  }
  return done();
}

export default createAsset;
