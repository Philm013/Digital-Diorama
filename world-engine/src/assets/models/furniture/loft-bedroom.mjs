/*
 * Furniture: beds, drawers and a wardrobe.
 * After the "Hearthline" collection; each piece comes in a few finishes.
 */
import { WOODS, alloy, ball, box, cylinder, fabric, halfPi, pieces, rattan, texture, timber, tone } from './kit.mjs';

function queenBed(g, s) {
  const wm = timber(s.wood ?? '#9a714c', 0.55);
  const headFab = fabric(s.primary, 0.9, 4);
  const duvetFab = fabric(s.secondary ?? '#f2ede4', 0.92, 4);
  const throwFab = fabric(s.accent ?? '#c47b5c', 0.94, 5);
  const sheetFab = fabric('#faf7f2', 0.86, 3);

  // Legs
  for (const sx of [-0.76, 0.76]) {
    for (const sz of [-0.94, 0.94]) {
      cylinder(g, wm, 0.036, 0.16, sx, 0.08, sz, 0.026, 12);
    }
  }

  // Platform frame
  box(g, wm, 1.7, 0.16, 2.08, 0, 0.24, 0.02, 0.03, 3);

  // Channel-tufted headboard
  box(g, headFab, 1.74, 0.98, 0.11, 0, 0.69, -1.01, 0.05);
  for (let i = -3; i <= 3; i++) {
    box(g, headFab, 0.22, 0.9, 0.06, i * 0.23, 0.7, -0.96, 0.0288, 3);
  }

  // Mattress
  box(g, sheetFab, 1.6, 0.24, 1.98, 0, 0.42, 0.03, 0.05, 4);

  // Duvet covering lower 72%
  box(g, duvetFab, 1.65, 0.18, 1.46, 0, 0.49, 0.3, 0.07, 4);

  // Folded top sheet cuff
  box(g, sheetFab, 1.66, 0.07, 0.24, 0, 0.56, -0.36, 0.03, 3);

  // Knit throw blanket draped across foot
  box(g, throwFab, 1.68, 0.07, 0.44, 0, 0.56, 0.68, 0.03, 3);

  // 4 layered pillows
  for (const sx of [-0.4, 0.4]) {
    box(g, sheetFab, 0.64, 0.34, 0.16, sx, 0.67, -0.78, 0.07, 4).rotation.x = -0.22;
    box(g, duvetFab, 0.5, 0.26, 0.14, sx, 0.62, -0.63, 0.06, 4).rotation.x = -0.28;
  }

  // Small accent pillow in center
  box(g, throwFab, 0.38, 0.22, 0.12, 0, 0.6, -0.52, 0.05).rotation.x = -0.24;
}

const stripes = (base, stripe) => texture(`stripes-${base}-${stripe}`, 256, 256, (c) => {
  c.fillStyle = base;
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = stripe;
  for (let x = 0; x < 256; x += 32) c.fillRect(x, 0, 12, 256);
});

function spindleBed(g, s) {
  const wm = timber(s.wood ?? '#b68c60', 0.54);
  const linen = fabric('#faf7f1', 0.88, 3);
  const striped = tone('#ffffff', stripes(s.primary, s.secondary ?? '#f4efe6'), { roughness: 0.9, repeat: [2, 2] });

  // 4 corner posts
  for (const sx of [-0.48, 0.48]) {
    cylinder(g, wm, 0.028, 0.92, sx, 0.46, -0.96, 0.028, 12);
    cylinder(g, wm, 0.028, 0.62, sx, 0.31, 0.96, 0.028, 12);
  }

  // Head & foot rails + spindles
  box(g, wm, 1.02, 0.05, 0.045, 0, 0.89, -0.96, 0.015);
  box(g, wm, 1.02, 0.045, 0.045, 0, 0.59, 0.96, 0.015);
  for (let i = -4; i <= 4; i++) {
    cylinder(g, wm, 0.011, 0.54, i * 0.095, 0.6, -0.96, 0.011, 8);
    cylinder(g, wm, 0.01, 0.26, i * 0.095, 0.45, 0.96, 0.01, 8);
  }

  // Side rails
  box(g, wm, 1.0, 0.14, 1.94, 0, 0.27, 0, 0.02, 3);

  // Mattress & striped duvet
  box(g, linen, 0.94, 0.2, 1.88, 0, 0.43, 0, 0.05);
  box(g, striped, 0.98, 0.15, 1.38, 0, 0.48, 0.24, 0.06);

  // Pillows
  box(g, linen, 0.62, 0.28, 0.15, 0, 0.63, -0.74, 0.06).rotation.x = -0.22;
  box(g, fabric(s.accent ?? '#d49a6a', 0.9, 2), 0.38, 0.22, 0.12, 0.1, 0.59, -0.58, 0.05).rotation.set(-0.24, -0.15, 0);
}

function nightstand(g, s) {
  const wm = timber(s.primary, 0.52);
  const fittings = alloy(s.metal ?? 'brass');

  const legH = 0.16;
  for (const sx of [-0.19, 0.19]) {
    for (const sz of [-0.15, 0.15]) {
      cylinder(g, wm, 0.02, legH, sx, legH / 2, sz, 0.014, 10);
    }
  }
  box(g, wm, 0.5, 0.39, 0.42, 0, legH + 0.195, 0, 0.022, 3);

  for (let i = 0; i < 2; i++) {
    const dy = legH + 0.105 + i * 0.175;
    box(g, timber(s.secondary ?? s.primary, 0.48), 0.44, 0.15, 0.022, 0, dy, 0.205, 0.008);
    ball(g, fittings, 0.016, 0.016, 0.016, 0, dy, 0.226, 10, 10);
  }
}

function dresser(g, s) {
  const wm = timber(s.primary, 0.52);
  const frontMat = timber(s.secondary ?? s.primary, 0.46);
  const fittings = alloy(s.metal ?? 'brass');

  // Solid recessed plinth
  box(g, wm, 1.32, 0.09, 0.38, 0, 0.045, 0, 0.012);

  // Case
  box(g, wm, 1.42, 0.73, 0.46, 0, 0.09 + 0.365, 0, 0.022, 3);

  // 3 rows × 2 cols drawers
  for (let r = 0; r < 3; r++) {
    for (const c of [-1, 1]) {
      const dy = 0.22 + r * 0.22;
      const dx = c * 0.335;
      box(g, frontMat, 0.63, 0.19, 0.022, dx, dy, 0.225, 0.008);
      box(g, fittings, 0.11, 0.014, 0.02, dx, dy + 0.02, 0.242, 0.005);
    }
  }
}

function wardrobe(g, s) {
  const wm = timber(s.primary, 0.54);
  const cane = s.variant === 1 ? timber(s.secondary ?? '#dfd6c7', 0.65) : rattan();
  const fittings = alloy(s.metal ?? 'brass');
  box(g, wm, 1.06, 0.1, 0.52, 0, 0.05, 0, 0.012);
  box(g, wm, 1.12, 1.96, 0.58, 0, 1.08, 0, 0.022, 3);
  box(g, wm, 1.17, 0.06, 0.62, 0, 2.09, 0, 0.012);

  // Twin inset cane doors
  for (const sx of [-0.265, 0.265]) {
    box(g, wm, 0.5, 1.84, 0.028, sx, 1.08, 0.285, 0.008);
    box(g, cane, 0.39, 1.66, 0.012, sx, 1.08, 0.298);
    cylinder(g, fittings, 0.009, 0.24, sx + (sx < 0 ? 0.19 : -0.19), 1.08, 0.318, 0.009, 10);
  }
}

function endBench(g, s) {
  const fab = fabric(s.primary, 0.9, 3);
  const wm = timber(s.wood ?? '#8d6442', 0.52);

  for (const sx of [-0.48, 0.48]) {
    for (const sz of [-0.14, 0.14]) {
      cylinder(g, wm, 0.022, 0.34, sx, 0.17, sz, 0.015, 10).rotation.z = sx < 0 ? -0.08 : 0.08;
    }
    cylinder(g, wm, 0.014, 0.28, sx, 0.14, 0, 0.014, 8).rotation.x = halfPi;
  }
  cylinder(g, wm, 0.014, 0.96, 0, 0.14, 0, 0.014, 8).rotation.z = halfPi;
  box(g, fab, 1.18, 0.14, 0.42, 0, 0.39, 0, 0.05, 4);

  // Subtle tuft buttons
  for (const bx of [-0.32, 0, 0.32]) {
    cylinder(g, fabric(s.secondary ?? s.primary, 0.85, 2), 0.014, 0.01, bx, 0.46, 0, 0.014, 10);
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  queenBed: { make: queenBed, finishes: {
    'Oat & Terracotta': { primary: '#dfd5c5', secondary: '#f2ece2', accent: '#c47b5c', wood: '#9a714c' },
    'Sage & Cream': { primary: '#8fa08b', secondary: '#f4efe6', accent: '#d2a266', wood: '#8d6442' },
    'Slate & Linen': { primary: '#68798a', secondary: '#ece6dc', accent: '#b97a63', wood: '#6e4c32' },
  } },
  spindleBed: { make: spindleBed, finishes: {
    'Coastal Stripe': { primary: '#7c95a8', secondary: '#f4efe6', accent: '#d49a6a', wood: '#b68c60' },
    'Sage Stripe': { primary: '#8fa38b', secondary: '#f5f0e7', accent: '#c97b5d', wood: '#9a714c' },
    'Clay Stripe': { primary: '#c88c77', secondary: '#f5efe6', accent: '#7f937e', wood: '#d4be9b' },
  } },
  nightstand: { make: nightstand, finishes: WOODS },
  dresser: { make: dresser, finishes: WOODS },
  wardrobe: { make: wardrobe, finishes: {
    'Oak & Cane': { primary: '#b88b5e', metal: 'brass', variant: 0 },
    'Walnut & Cane': { primary: '#6e4c32', metal: 'brass', variant: 0 },
    'Cream Panel': { primary: '#e6ddd0', secondary: '#d8cebe', metal: 'brass', variant: 1 },
  } },
  endBench: { make: endBench, finishes: {
    'Cream Bouclé': { primary: '#eae2d4', wood: '#8d6442' },
    Terracotta: { primary: '#c47b5c', wood: '#6e4c32' },
    Sage: { primary: '#8fa18b', wood: '#9a714c' },
  } },
});
