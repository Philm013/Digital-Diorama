/*
 * Furniture: kitchen units and appliances.
 * After the "Hearthline" collection; each piece comes in a few finishes.
 */
import { CABINETS, alloy, ball, box, ceramic, cylinder, glass, halfPi, lampglow, marble, matte, pieces, timber, tube } from './kit.mjs';

function baseCounter(g, s) {
  const w = 0.9;
  const cab = matte(s.primary, 0.52);
  const kick = matte('#2a2826', 0.8);
  const fittings = alloy(s.metal ?? 'brass');

  // Recessed toe kick
  box(g, kick, w - 0.02, 0.09, 0.52, 0, 0.045, -0.02);

  // Carcass
  box(g, cab, w, 0.77, 0.59, 0, 0.09 + 0.385, -0.005, 0.01);

  // Top marble countertop (overhangs slightly)
  box(g, marble(false), w + 0.004, 0.04, 0.63, 0, 0.88, 0.005, 0.008);

  // Subtle drawer + twin doors
  box(g, cab, w - 0.06, 0.14, 0.02, 0, 0.76, 0.295, 0.006);
  box(g, fittings, 0.12, 0.012, 0.02, 0, 0.76, 0.312, 0.004);

  for (const sx of [-1, 1]) {
    const dw = (w - 0.08) / 2;
    box(g, cab, dw, 0.54, 0.02, sx * (dw / 2 + 0.01), 0.39, 0.295, 0.006);
    box(g, matte(s.primary, 0.6), dw - 0.09, 0.44, 0.008, sx * (dw / 2 + 0.01), 0.39, 0.304);
    ball(g, fittings, 0.012, 0.012, 0.012, sx * 0.045, 0.59, 0.316, 8, 8);
  }
}

function sinkUnit(g, s) {
  const cab = matte(s.primary, 0.52);
  const porc = ceramic('#f7f5f0', 0.14);
  const fittings = alloy(s.metal ?? 'brass');
  box(g, matte('#2a2826', 0.8), 0.88, 0.09, 0.52, 0, 0.045, -0.02);

  // Lower carcass stops beneath the hollow porcelain basin
  box(g, cab, 0.9, 0.59, 0.59, 0, 0.385, -0.005, 0.01);
  // Flanking side & rear filler blocks around the sink cavity
  for (const sx of [-0.365, 0.365]) {
    box(g, cab, 0.17, 0.19, 0.59, sx, 0.77, -0.005);
  }
  box(g, cab, 0.56, 0.19, 0.14, 0, 0.77, -0.23);

  // Side marble strips around basin
  const m = marble(false);
  for (const sx of [-0.36, 0.36]) {
    box(g, m, 0.18, 0.04, 0.63, sx, 0.88, 0.005, 0.006);
  }
  box(g, m, 0.56, 0.04, 0.16, 0, 0.88, -0.23, 0.006);

  // Apron-front porcelain basin
  box(g, porc, 0.56, 0.22, 0.06, 0, 0.78, 0.285, 0.016);
  box(g, porc, 0.52, 0.03, 0.42, 0, 0.7, 0.06);
  for (const sx of [-0.26, 0.26]) {
    box(g, porc, 0.03, 0.2, 0.44, sx, 0.79, 0.06);
  }
  box(g, porc, 0.54, 0.2, 0.03, 0, 0.79, -0.15);
  cylinder(g, alloy('chrome'), 0.028, 0.01, 0, 0.718, 0.06, 0.028, 14);

  // Lower twin doors
  for (const sx of [-1, 1]) {
    box(g, cab, 0.4, 0.52, 0.02, sx * 0.21, 0.37, 0.295, 0.006);
    ball(g, fittings, 0.012, 0.012, 0.012, sx * 0.045, 0.56, 0.316, 8, 8);
  }

  // Tall gooseneck faucet
  tube(g, fittings, [[0, 0.9, -0.22], [0, 1.12, -0.22], [0, 1.24, -0.16], [0, 1.24, -0.05], [0, 1.14, -0.02]], 0.012, false, 22, 10);
  cylinder(g, fittings, 0.024, 0.03, 0, 0.915, -0.22, 0.026, 12);
  cylinder(g, fittings, 0.006, 0.07, 0.04, 0.95, -0.22, 0.006, 8).rotation.z = -0.7;

  // Soap bottle
  cylinder(g, ceramic('#b97e5d', 0.35), 0.028, 0.11, 0.32, 0.955, -0.18, 0.03, 14);
  cylinder(g, fittings, 0.006, 0.035, 0.32, 1.025, -0.18, 0.006, 8);
}

function gasRange(g, s) {
  const bodyMat = matte(s.primary, 0.38, 0.35);
  const grate = matte('#232528', 0.68, 0.45);
  const fittings = alloy(s.metal ?? 'brass');

  // Feet
  for (const sx of [-0.38, 0.38]) {
    for (const sz of [-0.25, 0.25]) {
      cylinder(g, alloy('chrome'), 0.025, 0.06, sx, 0.03, sz, 0.022, 10);
    }
  }
  box(g, bodyMat, 0.89, 0.84, 0.62, 0, 0.48, 0, 0.015);

  // Cooktop dark tray
  box(g, grate, 0.86, 0.025, 0.56, 0, 0.905, -0.01);

  // 4 burners + cast-iron grates
  for (const bx of [-0.22, 0.22]) {
    for (const bz of [-0.14, 0.12]) {
      cylinder(g, alloy('black'), 0.075, 0.02, bx, 0.92, bz, 0.082, 18);
      cylinder(g, fittings, 0.045, 0.024, bx, 0.924, bz, 0.045, 16);
      box(g, grate, 0.24, 0.012, 0.014, bx, 0.935, bz);
      box(g, grate, 0.014, 0.012, 0.22, bx, 0.935, bz);
    }
  }

  // Low backguard
  box(g, bodyMat, 0.89, 0.09, 0.03, 0, 0.945, -0.295, 0.008);

  // Control panel & 5 brass knobs
  box(g, bodyMat, 0.86, 0.11, 0.03, 0, 0.81, 0.31, 0.008);
  for (let i = -2; i <= 2; i++) {
    cylinder(g, fittings, 0.022, 0.024, i * 0.14, 0.81, 0.332, 0.022, 12).rotation.x = halfPi;
  }

  // Oven door + warm dark glass window
  box(g, bodyMat, 0.82, 0.56, 0.03, 0, 0.43, 0.31, 0.012);
  box(g, lampglow('#2c241d', '#ff9f43', 0.18), 0.58, 0.32, 0.01, 0, 0.43, 0.322);
  box(g, glass('#20262b', 0.55), 0.6, 0.34, 0.008, 0, 0.43, 0.328);

  // Towel handle bar
  cylinder(g, fittings, 0.011, 0.68, 0, 0.65, 0.355, 0.011, 10).rotation.z = halfPi;
  for (const sx of [-0.31, 0.31]) {
    cylinder(g, fittings, 0.009, 0.04, sx, 0.65, 0.335, 0.009, 8).rotation.x = halfPi;
  }
}

function fridge(g, s) {
  const shell = matte(s.primary, 0.32, 0.25);
  const fittings = alloy(s.metal ?? 'chrome');
  box(g, shell, 0.86, 1.86, 0.68, 0, 0.93, 0, 0.035, 4);

  // Twin upper doors
  for (const sx of [-0.21, 0.21]) {
    box(g, shell, 0.405, 1.16, 0.035, sx, 1.26, 0.34, 0.0168);
    cylinder(g, fittings, 0.011, 0.46, sx + (sx < 0 ? 0.145 : -0.145), 1.24, 0.382, 0.011, 10);
  }

  // Bottom freezer drawer
  box(g, shell, 0.825, 0.6, 0.035, 0, 0.34, 0.34, 0.0168);
  cylinder(g, fittings, 0.011, 0.56, 0, 0.56, 0.382, 0.011, 10).rotation.z = halfPi;

  // Tiny metallic badge
  box(g, fittings, 0.09, 0.025, 0.008, -0.22, 1.72, 0.36, 0.00384);
}

function island(g, s) {
  const baseMat = matte(s.primary, 0.55);
  const topMat = s.variant === 1 ? marble(true) : timber(s.wood ?? '#b88c5d', 0.44);
  const fittings = alloy(s.metal ?? 'brass');
  box(g, matte('#2c2824', 0.8), 1.38, 0.08, 0.58, 0, 0.04, -0.06);
  box(g, baseMat, 1.46, 0.79, 0.64, 0, 0.475, -0.06, 0.016);

  // Decorative vertical shiplap panels on seating (+z) side
  for (let i = -3; i <= 3; i++) {
    box(g, matte(s.primary, 0.62), 0.18, 0.68, 0.014, i * 0.2, 0.47, 0.264);
  }

  // Cabinet doors on kitchen (-z) side
  for (let i = -1; i <= 1; i++) {
    box(g, baseMat, 0.44, 0.66, 0.02, i * 0.46, 0.47, -0.385, 0.006);
    cylinder(g, fittings, 0.007, 0.1, i * 0.46 + 0.15, 0.58, -0.405, 0.007, 8);
  }

  // Overhanging countertop (extra overhang on +z for bar stools)
  box(g, topMat, 1.66, 0.05, 0.86, 0, 0.895, 0.0, 0.014);
}

function upperCabinet(g, s) {
  const cab = matte(s.primary, 0.52);
  const fittings = alloy(s.metal ?? 'brass');
  box(g, cab, 0.9, 0.72, 0.33, 0, 0.36, 0.165, 0.01);

  for (const sx of [-1, 1]) {
    box(g, cab, 0.41, 0.66, 0.02, sx * 0.215, 0.36, 0.335, 0.006);
    ball(g, fittings, 0.012, 0.012, 0.012, sx * 0.05, 0.12, 0.355, 8, 8);
  }
}

function espressoMachine(g, s) {
  const body = matte(s.primary, 0.28, 0.35);
  const steel = alloy('chrome');
  box(g, steel, 0.24, 0.035, 0.26, 0, 0.0175, 0, 0.01);
  box(g, body, 0.22, 0.27, 0.16, 0, 0.17, -0.045, 0.02, 3);
  box(g, body, 0.22, 0.09, 0.22, 0, 0.265, -0.01, 0.02, 3);

  // Portafilter + handle
  cylinder(g, steel, 0.034, 0.032, 0, 0.2, 0.05, 0.028, 14);
  const handle = cylinder(g, matte('#2a2420', 0.5), 0.009, 0.1, 0.03, 0.2, 0.11, 0.012, 8);
  handle.rotation.x = halfPi;
  handle.rotation.z = -0.35;

  // Pressure gauge
  cylinder(g, ceramic('#faf7f0', 0.2), 0.022, 0.01, 0, 0.27, 0.102, 0.022, 14).rotation.x = halfPi;

  // Tiny espresso cup
  cylinder(g, ceramic('#f5f0e6', 0.2), 0.028, 0.048, 0, 0.06, 0.05, 0.022, 14);
}

function toaster(g, s) {
  const shell = matte(s.primary, 0.26, 0.25);
  const chrome = alloy('chrome');
  box(g, shell, 0.25, 0.165, 0.16, 0, 0.088, 0, 0.045, 4);
  box(g, chrome, 0.24, 0.018, 0.15, 0, 0.009, 0, 0.006);

  // Slots + peeking golden toast
  for (const sz of [-0.032, 0.032]) {
    box(g, matte('#1f1d1b', 0.9), 0.16, 0.012, 0.024, 0, 0.168, sz);
    box(g, matte('#d69e5c', 0.85), 0.12, 0.055, 0.016, 0, 0.18, sz, 0.006);
  }

  // Side lever
  box(g, chrome, 0.028, 0.016, 0.03, 0.132, 0.11, 0, 0.005);
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  baseCounter: { make: baseCounter, finishes: CABINETS },
  sinkUnit: { make: sinkUnit, finishes: CABINETS },
  gasRange: { make: gasRange, finishes: {
    'Matte Cream': { primary: '#ece6da', metal: 'brass' },
    'Matte Noir': { primary: '#2f3236', metal: 'brass' },
    Stainless: { primary: '#b9bec4', metal: 'chrome' },
    'Heritage Sage': { primary: '#6f8470', metal: 'brass' },
  } },
  fridge: { make: fridge, finishes: {
    'Almond Cream': { primary: '#ece5d8', metal: 'brass' },
    'Brushed Steel': { primary: '#c2c7cc', metal: 'chrome' },
    'Pastel Sage': { primary: '#a9bcb0', metal: 'chrome' },
    Graphite: { primary: '#34373b', metal: 'brass' },
  } },
  island: { make: island, finishes: {
    'Sage & Oak': { primary: '#7f937e', wood: '#b88c5d', metal: 'brass', variant: 0 },
    'Cream & Marble': { primary: '#ebe3d5', metal: 'brass', variant: 1 },
    'Slate & Oak': { primary: '#3c5063', wood: '#b88c5d', metal: 'brass', variant: 0 },
  } },
  upperCabinet: { make: upperCabinet, finishes: CABINETS },
  espressoMachine: { make: espressoMachine, finishes: {
    Cream: { primary: '#ece4d6' },
    Steel: { primary: '#c2c6cb' },
    Sage: { primary: '#889e89' },
    'Matte Black': { primary: '#2e3033' },
  } },
  toaster: { make: toaster, finishes: {
    Mint: { primary: '#a4bfb0' },
    Cream: { primary: '#f0e7d8' },
    Coral: { primary: '#d98a70' },
  } },
});
