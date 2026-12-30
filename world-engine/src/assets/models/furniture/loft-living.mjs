/*
 * Furniture: sofas, tables and a hearth for a living room.
 * After the "Hearthline" collection; each piece comes in a few finishes.
 */
import * as THREE from 'three';
import { WOODS, alloy, ball, box, cylinder, fabric, flame, halfPi, lathe, marble, matte, mesh, pieces, tau, timber } from './kit.mjs';

const pillow = (g, color, w, h, d, x, y, z) => box(g, fabric(color, 0.88, 2), w, h, d, x, y, z, Math.min(w, h, d) * 0.42, 4);

function cloudSofa(g, s) {
  const fab = fabric(s.primary, 0.9, 4);
  const legMat = timber(s.wood ?? '#8d6442', 0.55);
  const pillowA = s.secondary ?? '#c97b5d';
  const pillowB = s.accent ?? '#d9cbb6';

  // Tapered wood legs
  const legH = 0.13;
  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-0.34, 0.34]) {
      cylinder(g, legMat, 0.032, legH, sx, legH / 2, sz, 0.02, 12);
    }
  }
  // Center support leg
  cylinder(g, legMat, 0.024, legH, 0, legH / 2, 0, 0.018, 10);

  // Base deck
  box(g, fab, 2.16, 0.16, 0.88, 0, legH + 0.08, 0, 0.04, 3);

  // Back frame
  box(g, fab, 2.16, 0.58, 0.2, 0, legH + 0.4, -0.34, 0.06);

  // Rounded armrests
  for (const sx of [-0.99, 0.99]) {
    box(g, fab, 0.2, 0.42, 0.88, sx, legH + 0.32, 0, 0.07);
  }

  // 3 plump seat cushions
  const cw = 0.58;
  for (let i = -1; i <= 1; i++) {
    box(g, fab, cw, 0.17, 0.68, i * 0.59, legH + 0.23, 0.09, 0.06, 4);

    // Back cushion slightly reclined
    box(g, fab, cw - 0.01, 0.4, 0.19, i * 0.59, legH + 0.51, -0.2, 0.07, 4).rotation.x = -0.14;
  }

  // Throw pillows
  pillow(g, pillowA, 0.36, 0.34, 0.13, -0.74, legH + 0.46, -0.04).rotation.set(-0.18, 0.38, 0.12);
  pillow(g, pillowB, 0.32, 0.3, 0.12, 0.73, legH + 0.44, -0.03).rotation.set(-0.15, -0.42, -0.1);

  // Draped knit throw over right arm
  const throwMat = fabric(pillowA, 0.95, 5);
  box(g, throwMat, 0.24, 0.035, 0.46, 0.99, legH + 0.54, 0.08, 0.015);
  box(g, throwMat, 0.035, 0.3, 0.46, 1.1, legH + 0.39, 0.08, 0.015).rotation.z = -0.06;
}

function cornerSofa(g, s) {
  const fab = fabric(s.primary, 0.9, 4);
  const plinthMat = timber(s.wood ?? '#6e4c32', 0.55);

  // Main horizontal plinth (back along -z)
  box(g, plinthMat, 2.46, 0.08, 0.88, 0, 0.06, -0.36, 0.02, 3);
  // Chaise plinth on right (+x, extending +z)
  box(g, plinthMat, 0.92, 0.08, 0.78, 0.77, 0.06, 0.43, 0.02, 3);

  // Low feet
  for (const [x, z] of [[-1.12, -0.7], [1.12, -0.7], [-1.12, 0.0], [0.36, 0.74], [1.12, 0.74]]) {
    cylinder(g, alloy('black'), 0.03, 0.04, x, 0.02, z, 0.025, 10);
  }

  // Bases
  box(g, fab, 2.48, 0.16, 0.9, 0, 0.18, -0.36, 0.04, 3);
  box(g, fab, 0.94, 0.16, 0.78, 0.77, 0.18, 0.43, 0.04, 3);

  // Back & arms
  box(g, fab, 2.48, 0.54, 0.2, 0, 0.46, -0.71, 0.06);
  box(g, fab, 0.2, 0.4, 0.9, -1.14, 0.38, -0.36, 0.06);
  box(g, fab, 0.2, 0.4, 1.66, 1.14, 0.38, 0.02, 0.06);

  // Seat cushions
  box(g, fab, 0.68, 0.16, 0.68, -0.69, 0.34, -0.27, 0.06, 4);
  box(g, fab, 0.68, 0.16, 0.68, 0.0, 0.34, -0.27, 0.06, 4);
  box(g, fab, 0.7, 0.16, 1.42, 0.7, 0.34, 0.1, 0.06, 4);

  // Back cushions
  for (const bx of [-0.69, 0.0, 0.7]) {
    box(g, fab, 0.66, 0.38, 0.18, bx, 0.59, -0.56, 0.06, 4).rotation.x = -0.14;
  }

  // Pillows & bolster
  pillow(g, s.secondary ?? '#7d927b', 0.36, 0.32, 0.12, -0.88, 0.54, -0.4).rotation.set(-0.15, 0.45, 0.1);
  cylinder(g, fabric(s.accent ?? '#d4a36a', 0.88, 2), 0.09, 0.48, 0.95, 0.5, 0.25, 0.09, 16).rotation.x = halfPi;
}

function armchair(g, s) {
  const fab = fabric(s.primary, 0.88, 3);
  const wm = timber(s.wood ?? '#8d623e', 0.5);
  const fittings = alloy(s.metal ?? 'brass');

  // Sculpted side frames (front/back legs + armrest)
  for (const sx of [-0.34, 0.34]) {
    cylinder(g, wm, 0.024, 0.56, sx, 0.28, 0.28, 0.017, 12).rotation.x = -0.06;
    cylinder(g, wm, 0.024, 0.56, sx, 0.28, -0.26, 0.017, 12).rotation.x = 0.14;
    box(g, wm, 0.065, 0.036, 0.68, sx, 0.56, 0.01, 0.016).rotation.x = 0.04;
    box(g, wm, 0.038, 0.045, 0.56, sx, 0.29, 0.01, 0.01);

    // Brass foot ferrules
    for (const fz of [0.295, -0.295]) {
      cylinder(g, fittings, 0.019, 0.045, sx, 0.022, fz, 0.017, 10);
    }
  }

  // Cross rails
  box(g, wm, 0.68, 0.045, 0.045, 0, 0.29, 0.24, 0.01);
  box(g, wm, 0.68, 0.045, 0.045, 0, 0.26, -0.22, 0.01);

  // Seat cushion (slightly tilted back for lounge comfort)
  box(g, fab, 0.62, 0.15, 0.62, 0, 0.37, 0.05, 0.055, 4).rotation.x = -0.08;

  // Backrest cushion
  box(g, fab, 0.62, 0.44, 0.15, 0, 0.58, -0.22, 0.055, 4).rotation.x = -0.26;

  // Lumbar pillow
  pillow(g, s.secondary ?? '#e9e0d1', 0.42, 0.2, 0.1, 0, 0.49, -0.1).rotation.x = -0.22;
}

function drumOttoman(g, s) {
  const fab = fabric(s.primary, 0.9, 3);
  const fittings = alloy(s.metal ?? 'brass');

  // Recessed brass ring base
  cylinder(g, fittings, 0.28, 0.07, 0, 0.035, 0, 0.29, 28);

  // Drum body
  cylinder(g, fab, 0.33, 0.29, 0, 0.21, 0, 0.33, 28);

  // Subtle vertical pleats
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * tau;
    cylinder(g, fab, 0.032, 0.28, Math.cos(a) * 0.315, 0.21, Math.sin(a) * 0.315, 0.032, 8);
  }

  // Soft crowned top cushion
  const top = mesh(g, fab, new THREE.SphereGeometry(0.335, 28, 12, 0, tau, 0, Math.PI * 0.5), 0, 0.34);
  top.scale.y = 0.24;

  // Center tuft button
  cylinder(g, fabric(s.secondary ?? s.primary, 0.85, 2), 0.025, 0.015, 0, 0.415, 0, 0.025, 12);
}

function ovalTable(g, s) {
  const topMat = s.variant === 1 ? timber(s.primary, 0.42) : marble(s.variant === 2);
  const baseMat = timber(s.wood ?? '#9a714c', 0.55);

  // Two fluted cylindrical pedestal legs
  for (const sx of [-0.34, 0.34]) {
    cylinder(g, baseMat, 0.14, 0.355, sx, 0.1775, 0, 0.14, 20);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * tau;
      cylinder(g, baseMat, 0.02, 0.35, sx + Math.cos(a) * 0.142, 0.175, Math.sin(a) * 0.142, 0.02, 8);
    }
  }

  // Stretcher bar under top
  box(g, baseMat, 0.72, 0.035, 0.12, 0, 0.34);

  // Oval beveled slab
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, 0.62, 0.33, 0, tau, false, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.01, bevelSegments: 3,
    curveSegments: 36 });
  geo.rotateX(-halfPi);
  mesh(g, topMat, geo, 0, 0.358);
}

function accentTable(g, s) {
  const mat = s.variant === 1 ? marble(true) : timber(s.primary, 0.48);
  const profile = [[0.0, 0.0], [0.19, 0.0], [0.2, 0.04], [0.13, 0.12], [0.095, 0.24], [0.14, 0.38], [0.23, 0.47], [0.24, 0.49], [0.24,
    0.518], [0.22, 0.52], [0.0, 0.52]];
  lathe(g, mat, profile, 0, 0, 0, 32);
}

function mediaConsole(g, s) {
  const wm = timber(s.primary, 0.52);
  const dark = matte('#2a2623', 0.8);
  const fittings = alloy(s.metal ?? 'brass');

  // Tapered legs
  const legH = 0.15;
  for (const sx of [-0.74, 0, 0.74]) {
    for (const sz of [-0.14, 0.14]) {
      cylinder(g, wm, 0.024, legH, sx, legH / 2, sz, 0.016, 10);
      cylinder(g, fittings, 0.018, 0.03, sx, 0.015, sz, 0.016, 10);
    }
  }

  // Main outer cabinet
  const caseH = 0.37;
  box(g, wm, 1.74, caseH, 0.42, 0, legH + caseH / 2, 0, 0.025, 3);

  // Open center cavity (recessed dark insert + shelf + media box)
  box(g, dark, 0.54, 0.29, 0.04, 0, legH + caseH / 2, 0.195);
  box(g, wm, 0.54, 0.02, 0.06, 0, legH + caseH / 2, 0.19);
  box(g, matte('#35383c', 0.5, 0.4), 0.34, 0.065, 0.05, -0.04, legH + 0.09, 0.19, 0.008);

  // Fluted sliding doors on left & right
  for (const sx of [-0.57, 0.57]) {
    box(g, timber(s.secondary ?? s.primary, 0.48), 0.54, 0.31, 0.024, sx, legH + caseH / 2, 0.205, 0.008);
    for (let i = -5; i <= 5; i++) {
      box(g, wm, 0.018, 0.29, 0.012, sx + i * 0.044, legH + caseH / 2, 0.218);
    }
    cylinder(g, fittings, 0.008, 0.09, sx + (sx < 0 ? 0.2 : -0.2), legH + caseH / 2, 0.232, 0.008, 8);
  }
}

function hearth(g, s) {
  const plaster = matte(s.primary, 0.82);
  const slate = matte('#2c2e31', 0.72);
  const hearthMat = s.variant === 1 ? marble(true) : matte('#d9d1c5', 0.55);

  // Hearth slab
  box(g, hearthMat, 1.38, 0.06, 0.44, 0, 0.03, 0.03, 0.012);

  // Side pilasters
  for (const sx of [-0.5, 0.5]) {
    box(g, plaster, 0.32, 0.98, 0.36, sx, 0.55, 0, 0.018);
  }

  // Upper frieze
  box(g, plaster, 1.32, 0.28, 0.36, 0, 0.9, 0, 0.016);

  // Mantel ledge
  box(g, s.secondary ? timber(s.secondary, 0.5) : plaster, 1.38, 0.08, 0.42, 0, 1.08, 0.02, 0.015);

  // Dark firebox back & sides
  box(g, slate, 0.7, 0.72, 0.06, 0, 0.42, -0.14);
  box(g, slate, 0.7, 0.05, 0.3, 0, 0.76, -0.02);
  box(g, slate, 0.7, 0.04, 0.3, 0, 0.08, -0.02);

  // Glowing ember bed
  box(g, flame('#ff6b2b', 1.1, '#ff5412'), 0.46, 0.03, 0.16, 0, 0.11, -0.02, 0.01);

  // Stacked birch/oak logs
  const logMat = timber('#5b3f2b', 0.85);
  cylinder(g, logMat, 0.04, 0.38, 0, 0.15, -0.01, 0.045, 10).rotation.z = halfPi + 0.08;
  const log2 = cylinder(g, logMat, 0.036, 0.34, 0.02, 0.2, -0.03, 0.04, 10);
  log2.rotation.z = halfPi - 0.14;
  log2.rotation.y = 0.25;

  // Layered flames
  const outer = flame('#ff9436', 1.6, '#ff6e1a');
  const inner = flame('#ffe28a', 2, '#ffbe42');
  for (const [x, size] of [[-0.11, 0.82], [0, 1.15], [0.11, 0.82]]) {
    mesh(g, outer, new THREE.ConeGeometry(0.065 * size, 0.24 * size, 10), x, 0.17 + 0.11 * size, -0.02);
    mesh(g, inner, new THREE.ConeGeometry(0.036 * size, 0.15 * size, 8), x, 0.17 + 0.075 * size, -0.02);
  }

  // Subtle brass grate bar
  cylinder(g, alloy('black'), 0.008, 0.56, 0, 0.18, 0.1, 0.008, 8).rotation.z = halfPi;
  for (const gx of [-0.22, 0, 0.22]) {
    ball(g, alloy('brass'), 0.014, 0.014, 0.014, gx, 0.2, 0.1, 8, 8);
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  cloudSofa: { make: cloudSofa, finishes: {
    'Oat Bouclé': { primary: '#e6ddd0', secondary: '#c97b5d', accent: '#9ba895', wood: '#8d6442' },
    'Sage Linen': { primary: '#8fa18b', secondary: '#e6dccb', accent: '#c99768', wood: '#7a5436' },
    Terracotta: { primary: '#b8684b', secondary: '#e8dfd0', accent: '#d8ad72', wood: '#5e4028' },
    'Slate Blue': { primary: '#5f7486', secondary: '#e5dac8', accent: '#c48664', wood: '#6e4c32' },
  } },
  cornerSofa: { make: cornerSofa, finishes: {
    'Warm Linen': { primary: '#dfd5c6', secondary: '#7f937e', accent: '#c98b5d', wood: '#6e4c32' },
    'Moss Velvet': { primary: '#627660', secondary: '#e7dcc9', accent: '#c98b5d', wood: '#5a3d27' },
    'Pebble Grey': { primary: '#6b6d70', secondary: '#d8a66b', accent: '#e5ded2', wood: '#8d6442' },
  } },
  armchair: { make: armchair, finishes: {
    'Burnt Sienna': { primary: '#c26e4e', secondary: '#efe6d8', wood: '#8d623e', metal: 'brass' },
    'Ivory Wool': { primary: '#ece4d7', secondary: '#8fa18b', wood: '#7b5536', metal: 'brass' },
    'Mustard Gold': { primary: '#cfa052', secondary: '#f2eadc', wood: '#5c3f28', metal: 'brass' },
    'Forest Green': { primary: '#49634e', secondary: '#e6dccb', wood: '#9a704a', metal: 'brass' },
  } },
  drumOttoman: { make: drumOttoman, finishes: {
    Sage: { primary: '#94a58f', metal: 'brass' },
    Cream: { primary: '#ebe3d5', metal: 'brass' },
    Clay: { primary: '#c67d62', metal: 'brass' },
  } },
  ovalTable: { make: ovalTable, finishes: {
    'Carrara & Oak': { primary: '#f0eee9', wood: '#9a714c', variant: 0 },
    'Solid Walnut': { primary: '#6e4c32', wood: '#5a3d27', variant: 1 },
    'Warm Stone': { primary: '#e3d7c6', wood: '#b88b5e', variant: 2 },
  } },
  accentTable: { make: accentTable, finishes: {
    Walnut: { primary: '#6f4d33', variant: 0 },
    Travertine: { primary: '#dfd3c0', variant: 1 },
    'Warm Oak': { primary: '#b88b5e', variant: 0 },
  } },
  mediaConsole: { make: mediaConsole, finishes: WOODS },
  hearth: { make: hearth, finishes: {
    'Limewash & Oak': { primary: '#ece4d7', secondary: '#a47952', variant: 0 },
    'Ivory Stone': { primary: '#f3efe8', variant: 1 },
    'Dark Slate': { primary: '#434549', secondary: '#8d6442', variant: 0 },
  } },
});
