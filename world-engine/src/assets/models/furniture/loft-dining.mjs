/*
 * Furniture: tables and chairs to eat at.
 * After the "Hearthline" collection; each piece comes in a few finishes.
 */
import { WOODS, alloy, box, cylinder, fabric, halfPi, lathe, marble, pieces, ring, timber, tube } from './kit.mjs';

function trestleTable(g, s) {
  const wm = timber(s.primary, 0.48);

  // Tapered splayed legs
  for (const sx of [-0.74, 0.74]) {
    for (const sz of [-0.33, 0.33]) {
      cylinder(g, wm, 0.038, 0.715, sx, 0.357, sz, 0.026, 12).rotation.z = sx < 0 ? -0.05 : 0.05;
    }
    box(g, wm, 0.05, 0.06, 0.68, sx, 0.24, 0, 0.01);
  }
  box(g, wm, 1.48, 0.055, 0.055, 0, 0.24, 0, 0.01);

  // Apron
  box(g, wm, 1.56, 0.07, 0.68, 0, 0.68, 0, 0.012);

  // Thick beveled plank top
  box(g, wm, 1.85, 0.048, 0.92, 0, 0.736, 0, 0.016);
}

function tulipTable(g, s) {
  const topMat = s.variant === 1 ? timber(s.primary, 0.46) : marble(s.variant === 2);
  const baseMat = s.variant === 1 ? timber(s.wood ?? '#6e4d33', 0.5) : alloy(s.metal ?? 'black');
  lathe(g, baseMat, [[0.0, 0.0], [0.32, 0.0], [0.31, 0.025], [0.14, 0.08], [0.065, 0.22], [0.055, 0.56], [0.12, 0.7], [0.0, 0.71]], 0, 0, 0,
    32);
  cylinder(g, topMat, 0.54, 0.04, 0, 0.73, 0, 0.53, 36);
}

function wishboneChair(g, s) {
  const wm = timber(s.wood ?? s.primary, 0.52);
  const seatMat = fabric(s.secondary ?? '#d8c39e', 0.92, 4);

  // Legs
  for (const sx of [-0.2, 0.2]) {
    cylinder(g, wm, 0.017, 0.46, sx, 0.23, 0.19, 0.013, 10).rotation.x = -0.04;
    cylinder(g, wm, 0.018, 0.74, sx * 0.96, 0.37, -0.19, 0.013, 10).rotation.x = 0.08;
  }

  // Stretchers
  for (const sz of [-0.17, 0.17]) {
    cylinder(g, wm, 0.01, 0.38, 0, 0.18, sz, 0.01, 8).rotation.z = halfPi;
  }

  // Woven cord seat
  box(g, seatMat, 0.45, 0.048, 0.43, 0, 0.46, 0.01, 0.018);

  // Curved steam-bent backrest rail
  tube(g, wm, [[-0.23, 0.68, 0.05], [-0.21, 0.76, -0.14], [0, 0.78, -0.22], [0.21, 0.76, -0.14], [0.23, 0.68, 0.05]], 0.018, false, 24, 10);

  // Y-spindle back
  cylinder(g, wm, 0.014, 0.18, 0, 0.55, -0.19, 0.018, 8).rotation.x = -0.06;
  for (const sx of [-1, 1]) {
    cylinder(g, wm, 0.012, 0.16, sx * 0.045, 0.7, -0.205, 0.013, 8).rotation.z = sx * -0.42;
  }
}

function barStool(g, s) {
  const legMat = s.metal ? alloy(s.metal) : timber(s.wood ?? '#6f4e34', 0.52);
  const seatMat = fabric(s.primary, 0.86, 3);
  const fittings = alloy('brass');

  for (const sx of [-0.15, 0.15]) {
    for (const sz of [-0.15, 0.15]) {
      const leg = cylinder(g, legMat, 0.014, 0.65, sx, 0.325, sz, 0.011, 10);
      leg.rotation.z = sx < 0 ? -0.06 : 0.06;
      leg.rotation.x = sz < 0 ? 0.06 : -0.06;
    }
  }

  // Footrest ring
  ring(g, fittings, 0.185, 0.009, 0, 0.24, 0, true, 28);

  // Upholstered seat
  cylinder(g, seatMat, 0.2, 0.075, 0, 0.67, 0, 0.185, 24);

  // Low curved backrest
  box(g, seatMat, 0.36, 0.2, 0.055, 0, 0.82, -0.17, 0.025, 3).rotation.x = -0.14;
  for (const sx of [-0.12, 0.12]) {
    cylinder(g, legMat, 0.01, 0.16, sx, 0.72, -0.165, 0.01, 8);
  }
}

function sideboard(g, s) {
  const wm = timber(s.primary, 0.5);
  const doorMat = timber(s.secondary ?? s.primary, 0.46);
  const fittings = alloy(s.metal ?? 'brass');

  const legH = 0.18;
  for (const sx of [-0.66, 0.66]) {
    for (const sz of [-0.15, 0.15]) {
      cylinder(g, wm, 0.022, legH, sx, legH / 2, sz, 0.015, 10);
    }
  }
  box(g, wm, 1.55, 0.6, 0.44, 0, legH + 0.3, 0, 0.022, 3);

  for (let i = 0; i < 4; i++) {
    const dx = -0.56 + i * 0.373;
    box(g, doorMat, 0.345, 0.52, 0.022, dx, legH + 0.3, 0.215, 0.008);
    box(g, wm, 0.25, 0.42, 0.008, dx, legH + 0.3, 0.226);
    const side = i % 2 === 0 ? 0.12 : -0.12;
    cylinder(g, fittings, 0.007, 0.08, dx + side, legH + 0.36, 0.24, 0.007, 8);
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  trestleTable: { make: trestleTable, finishes: WOODS },
  tulipTable: { make: tulipTable, finishes: {
    'Marble & Black': { primary: '#f0eee9', metal: 'black', variant: 0 },
    'Solid Oak': { primary: '#b88b5e', wood: '#9a714c', variant: 1 },
    'Stone & Brass': { primary: '#e4d8c6', metal: 'brass', variant: 2 },
  } },
  wishboneChair: { make: wishboneChair, finishes: {
    'Natural Oak': { primary: '#b88b5e', secondary: '#dac6a2', wood: '#b88b5e' },
    Walnut: { primary: '#6e4c32', secondary: '#d8c39e', wood: '#6e4c32' },
    Ebonized: { primary: '#2e2b29', secondary: '#d4be96', wood: '#2e2b29' },
  } },
  barStool: { make: barStool, finishes: {
    'Cognac Tan': { primary: '#b8764b', metal: 'black' },
    'Cream & Oak': { primary: '#ebe3d5', wood: '#9a714c' },
    'Sage & Black': { primary: '#839780', metal: 'black' },
  } },
  sideboard: { make: sideboard, finishes: WOODS },
});
