/*
 * Furniture: a bath, a basin, a shower and a ladder of towels.
 * After the "Hearthline" collection; each piece comes in a few finishes.
 */
import * as THREE from 'three';
import { alloy, ball, box, ceramic, cylinder, fabric, glass, group, halfPi, lathe, marble, matte, mesh, pieces,
  timber, tube } from './kit.mjs';

function bathtub(g, s) {
  const porc = ceramic(s.primary, 0.12);
  const fittings = alloy(s.metal ?? 'brass');

  // Sculpted hollow oval tub via LatheGeometry stretched on X
  const profile = [[0.0, 0.0], [0.32, 0.0], [0.35, 0.07], [0.39, 0.34], [0.41, 0.56], [0.395, 0.59], [0.355, 0.59], [0.34, 0.54], [0.31,
    0.2], [0.27, 0.09], [0.0, 0.08]];
  lathe(g, porc, profile, 0, 0, 0, 40).scale.set(1.92, 1.0, 0.94);

  // Subtle translucent spa water surface
  const water = mesh(g, glass('#b8dce0', 0.42), new THREE.CircleGeometry(0.32, 32), 0, 0.42);
  water.rotation.x = -halfPi;
  water.scale.set(1.86, 0.92, 1);

  // Floor-standing tub filler at back-right
  tube(g, fittings, [[0.52, 0.0, -0.44], [0.52, 0.72, -0.44], [0.52, 0.84, -0.36], [0.52, 0.82, -0.22], [0.52, 0.74, -0.2]], 0.015, false, 22,
    10);
  cylinder(g, fittings, 0.055, 0.025, 0.52, 0.012, -0.44, 0.06, 16);

  // Wooden bath caddy across tub + candle & rolled towel
  box(g, timber('#b4885a', 0.5), 0.2, 0.022, 0.82, -0.18, 0.6, 0, 0.008);
  cylinder(g, ceramic('#f5ead6', 0.5), 0.032, 0.075, -0.18, 0.648, -0.18, 0.032, 14);
  cylinder(g, fabric(s.secondary ?? '#e9e2d4', 0.94, 3), 0.045, 0.22, -0.18, 0.65, 0.16, 0.045, 14).rotation.x = halfPi;
}

function vesselSink(g, s) {
  const wm = timber(s.primary, 0.52);
  const fittings = alloy(s.metal ?? 'brass');
  const porc = ceramic('#f8f6f2', 0.12);

  // Legs
  for (const sx of [-0.39, 0.39]) {
    for (const sz of [-0.18, 0.18]) {
      cylinder(g, wm, 0.02, 0.16, sx, 0.08, sz, 0.016, 10);
    }
  }
  box(g, wm, 0.9, 0.66, 0.48, 0, 0.49, 0, 0.016);

  // Fluted drawer fronts
  for (const dy of [0.33, 0.63]) {
    box(g, wm, 0.84, 0.26, 0.02, 0, dy, 0.242, 0.006);
    box(g, fittings, 0.14, 0.012, 0.018, 0, dy + 0.05, 0.258, 0.004);
  }

  // Marble countertop
  box(g, marble(false), 0.93, 0.036, 0.51, 0, 0.842, 0, 0.008);

  // Oval vessel sink
  lathe(g, porc, [[0.0, 0.0], [0.14, 0.0], [0.2, 0.05], [0.22, 0.13], [0.2, 0.135], [0.18, 0.055], [0.12, 0.018], [0.0, 0.018]], 0, 0.86,
    0.03, 32).scale.set(1.25, 1, 0.85);

  // Faucet
  tube(g, fittings, [[0, 0.86, -0.17], [0, 1.04, -0.17], [0, 1.09, -0.11], [0, 1.06, -0.04]], 0.01, false, 16, 8);
}

function toilet(g, s) {
  const porc = ceramic(s.primary, 0.14);
  const chrome = alloy(s.metal ?? 'chrome');

  // Pedestal base
  box(g, porc, 0.28, 0.36, 0.44, 0, 0.18, 0.04, 0.08, 4);

  // Rounded bowl
  box(g, porc, 0.38, 0.18, 0.46, 0, 0.34, 0.08, 0.0864, 4);

  // Lid
  box(g, porc, 0.37, 0.035, 0.44, 0, 0.44, 0.08, 0.016);

  // Cistern tank
  box(g, porc, 0.4, 0.36, 0.18, 0, 0.59, -0.22, 0.03, 3);

  // Dual flush button
  cylinder(g, chrome, 0.026, 0.012, 0, 0.774, -0.22, 0.026, 14);
}

function walkInShower(g, s) {
  const trayMat = ceramic('#ece7de', 0.25);
  const frame = alloy(s.metal ?? 'black');
  const pane = glass('#d8eaef', 0.26);

  // Low curb tray
  box(g, trayMat, 1.1, 0.07, 0.95, 0, 0.035, 0, 0.014);
  cylinder(g, frame, 0.04, 0.008, 0, 0.072, 0, 0.04, 14);

  // Back tiled panel
  box(g, matte(s.primary, 0.38), 1.08, 2.08, 0.04, 0, 1.1, -0.45);

  // Frameless glass side + partial front panel
  box(g, pane, 0.015, 2.06, 0.9, -0.53, 1.09);
  box(g, pane, 0.58, 2.06, 0.015, -0.24, 1.09, 0.45);

  // Slim matte black frame rails
  box(g, frame, 0.024, 2.08, 0.024, -0.53, 1.1, 0.45);
  box(g, frame, 0.024, 2.08, 0.024, 0.05, 1.1, 0.45);
  box(g, frame, 0.6, 0.024, 0.024, -0.24, 2.13, 0.45);

  // Rainfall showerhead + riser
  cylinder(g, frame, 0.012, 1.12, 0, 1.5, -0.4, 0.012, 10);
  cylinder(g, frame, 0.012, 0.36, 0, 2.04, -0.22, 0.012, 10).rotation.x = halfPi;
  cylinder(g, frame, 0.14, 0.018, 0, 2.01, -0.06, 0.14, 24);
  cylinder(g, frame, 0.045, 0.02, 0, 1.06, -0.42, 0.045, 16).rotation.x = halfPi;
  ball(g, frame, 0.018, 0.018, 0.018, 0.04, 1.06, -0.39, 10, 10);
}

function towelLadder(g, s) {
  const wm = timber(s.wood ?? '#9e744e', 0.55);
  const colors = [s.primary, s.secondary ?? '#d8cfc0', s.accent ?? '#9aa998'];
  const tilt = group(g, 0, 0, 0.11);
  tilt.rotation.x = -0.14;

  for (const sx of [-0.23, 0.23]) {
    cylinder(tilt, wm, 0.016, 1.58, sx, 0.79, 0, 0.016, 10);
  }
  for (let i = 0; i < 4; i++) {
    const ry = 0.36 + i * 0.32;
    cylinder(tilt, wm, 0.011, 0.46, 0, ry, 0, 0.011, 8).rotation.z = halfPi;
  }

  // 3 folded draped towels
  for (let i = 0; i < 3; i++) {
    const ry = 0.68 + i * 0.32;
    box(tilt, fabric(colors[i], 0.94, 3), 0.32 - i * 0.02, 0.24, 0.055, (i - 1) * 0.02, ry - 0.1, 0.015, 0.022, 3);
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  bathtub: { make: bathtub, finishes: {
    'Porcelain & Brass': { primary: '#f6f3ee', secondary: '#e8dfd0', metal: 'brass' },
    'Porcelain & Noir': { primary: '#f2f0ec', secondary: '#9aa998', metal: 'black' },
    'Warm Stone': { primary: '#dfd6c8', secondary: '#f4efe6', metal: 'bronze' },
  } },
  vesselSink: { make: vesselSink, finishes: {
    'Warm Oak': { primary: '#b4885a', metal: 'brass' },
    Walnut: { primary: '#6e4c32', metal: 'brass' },
    Sage: { primary: '#7f937e', metal: 'black' },
  } },
  toilet: { make: toilet, finishes: {
    'Gloss White': { primary: '#f6f4ef', metal: 'chrome' },
    'White & Brass': { primary: '#f5f2ec', metal: 'brass' },
    Alabaster: { primary: '#e4ddd2', metal: 'black' },
  } },
  walkInShower: { make: walkInShower, finishes: {
    'Warm Tile & Noir': { primary: '#dfd7ca', metal: 'black' },
    'Sage Tile & Brass': { primary: '#b9c6b7', metal: 'brass' },
    'White & Chrome': { primary: '#efede8', metal: 'chrome' },
  } },
  towelLadder: { make: towelLadder, finishes: {
    'Linen & Sage': { primary: '#f2ece1', secondary: '#d8cfc0', accent: '#9aa998', wood: '#9e744e' },
    'Clay & Cream': { primary: '#c9886d', secondary: '#f0e9dd', accent: '#d9c6aa', wood: '#6e4c32' },
  } },
});
