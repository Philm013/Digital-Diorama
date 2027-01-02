/*
 * Furniture: plants, rugs and small things to set out.
 * After the "Hearthline" collection; each piece comes in a few finishes.
 */
import * as THREE from 'three';
import { alloy, ball, binding, box, ceramic, cylinder, fabric, flame, foliage, glass, group, halfPi, lathe, matte, mesh,
  pieces, random, ring, steps, tau, texture, timber, tone, tube } from './kit.mjs';

/** a broad leaf, a little cupped */
function leaf(g, w, l, color, x, y, z) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(w * 0.8, l * 0.2, w, l * 0.72, 0, l);
  shape.bezierCurveTo(-w, l * 0.72, -w * 0.8, l * 0.2, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, steps(10)), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.abs(pos.getX(i)) * 0.14 - (pos.getY(i) / l) ** 2 * 0.045);
  geo.computeVertexNormals();
  return mesh(g, foliage(color), geo, x, y, z);
}

function fiddleFig(g, s) {
  const potMat = ceramic(s.primary, 0.52);
  const soil = matte('#3a2c20', 0.95);
  const bark = timber('#6a4e36', 0.85);
  lathe(g, potMat, [[0.0, 0.0], [0.14, 0.0], [0.185, 0.22], [0.195, 0.34], [0.175, 0.35], [0.165, 0.3], [0.0, 0.3]], 0, 0, 0, 24);
  cylinder(g, soil, 0.166, 0.02, 0, 0.31, 0, 0.166, 20);

  // Branching trunk
  tube(g, bark, [[0, 0.3, 0], [0.02, 0.68, 0.01], [-0.02, 1.05, -0.01], [0.01, 1.32, 0.02]], 0.022, false, 16, 8);
  tube(g, bark, [[0.01, 0.78, 0.0], [0.1, 0.98, 0.06], [0.16, 1.18, 0.08]], 0.013, false, 10, 6);

  // 20 broad layered glossy leaves, a golden angle apart; every fifth on the side branch
  const greens = ['#3f633a', '#4c7344', '#58824e'];
  for (let i = 0; i < 20; i++) {
    const t = i / 19, aside = i % 5 === 0 && t > 0.3 ? 1 : 0;
    const one = leaf(g, 0.085 + (1 - t) * 0.03, 0.2 + (1 - t) * 0.06, greens[i % 3], 0.12 * aside, 0.66 + t * 0.68, 0.06 * aside);
    one.rotation.set(0.55 + (i % 3) * 0.22, i * 2.39996, 0);
  }
}

function monstera(g, s) {
  const basket = fabric(s.primary, 0.94, 4, 'basket');
  cylinder(g, basket, 0.175, 0.28, 0, 0.14, 0, 0.135, 20);
  ring(g, basket, 0.175, 0.016, 0, 0.28, 0, true, 24);
  cylinder(g, matte('#3a2c20', 0.95), 0.155, 0.02, 0, 0.26, 0, 0.155, 18);

  const greens = ['#2f5a3a', '#3d6e47', '#4b7e52'];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * tau + 0.3;
    const reach = 0.16 + (i % 3) * 0.07;
    const h = 0.5 + (i % 4) * 0.1;
    const ex = Math.cos(a) * reach;
    const ez = Math.sin(a) * reach;
    tube(g, foliage('#355e3c'), [[Math.cos(a) * 0.03, 0.25, Math.sin(a) * 0.03], [ex * 0.55, h * 0.78, ez * 0.55], [ex, h, ez]], 0.008,
      false, 10, 6);
    leaf(g, 0.1, 0.22, greens[i % 3], ex, h, ez).rotation.set(0.95, halfPi - a, 0);
  }
}

function succulents(g, s) {
  box(g, ceramic(s.primary, 0.42), 0.28, 0.055, 0.12, 0, 0.028, 0, 0.014);
  box(g, matte('#46382b', 0.95), 0.24, 0.012, 0.085, 0, 0.056);

  // Cactus left
  const spiny = { ...foliage('#4f7b52'), photo: { id: 'cactus-skin', scale: 0.3 } };
  cylinder(g, spiny, 0.026, 0.11, -0.08, 0.11, 0, 0.028, 10);
  ball(g, spiny, 0.026, 0.026, 0.026, -0.08, 0.165, 0, 10, 8);

  // Rosette center
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * tau;
    ball(g, foliage('#799c80'), 0.016, 0.009, 0.028, Math.cos(a) * 0.02, 0.075, Math.sin(a) * 0.02, 8, 6).rotation.y = -a;
  }

  // Round jade right
  ball(g, foliage('#5c8a5e'), 0.036, 0.036, 0.036, 0.08, 0.088, 0, 10, 8);
}

/** the pattern of a woven rug: diamonds, arches, stripes or a medallion */
const weave = (variant, primary, secondary, accent) => texture(`rug-${variant}-${primary}-${secondary}-${accent}`, 512, 360, (c) => {
  const rng = random(variant * 131 + 19), fill = (color, path) => { c.fillStyle = color; c.beginPath(); path(); c.fill(); };
  const frame = (color, width, x, y, w, h) => { c.strokeStyle = color; c.lineWidth = width; c.strokeRect(x, y, w, h); };
  c.fillStyle = primary;
  c.fillRect(0, 0, 512, 360);
  frame(secondary, 14, 18, 18, 476, 324);
  frame(accent, 3, 32, 32, 448, 296);
  if (variant === 0) {
    c.strokeStyle = secondary;
    c.lineWidth = 6;
    for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) {
      const x = 98.5 + col * 105, y = 115 + row * 130, w = 44.1, h = 54.6;
      c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w, y); c.lineTo(x, y + h); c.lineTo(x - w, y); c.closePath(); c.stroke();
      fill(accent, () => c.arc(x, y, 7, 0, tau));
    }
  } else if (variant === 1) {
    fill(secondary, () => { c.arc(190, 220, 100, Math.PI, 0); c.lineTo(290, 300); c.lineTo(90, 300); c.closePath(); });
    fill(accent, () => c.arc(340, 150, 74, 0, tau));
  } else if (variant === 2) {
    for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? accent : secondary; c.fillRect(58 + i * 58, 48, 22, 264); }
  } else {
    fill(secondary, () => c.ellipse(256, 180, 130, 88, 0, 0, tau));
    fill(accent, () => c.ellipse(256, 180, 62, 42, 0, 0, tau));
    fill(primary, () => c.arc(256, 180, 18, 0, tau));
  }
  for (let i = 0; i < 4500; i++) { c.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(40,32,24,0.06)'; c.fillRect(rng() * 512, rng() * 360, 4, 1.5); }
}, true);
/** rings of braided jute */
const braid = (base, rim) => texture(`jute-${base}-${rim}`, 512, 512, (c) => {
  c.fillStyle = base;
  c.fillRect(0, 0, 512, 512);
  for (let r = 8; r < 252; r += 8) {
    Object.assign(c, r % 32 ? { strokeStyle: 'rgba(110,82,48,0.22)', lineWidth: 2.5 } : { strokeStyle: rim, lineWidth: 5 });
    c.beginPath(); c.arc(256, 256, r, 0, tau); c.stroke();
  }
}, true);

function areaRug(g, s) {
  const pattern = weave(s.variant ?? 0, s.primary, s.secondary ?? '#5c5349', s.accent ?? '#c97b5d');
  box(g, tone('#ffffff', pattern, { roughness: 0.94, photo: 'carpet' }), 2.6, 0.014, 1.8, 0, 0.007);

  // Subtle fringe strips on short ends
  const fringeMat = fabric(s.primary, 0.96, 2);
  for (const sx of [-1.32, 1.32]) {
    box(g, fringeMat, 0.04, 0.008, 1.76, sx, 0.004);
  }
}

function braidedRug(g, s) {
  cylinder(g, tone('#ffffff', braid(s.primary, s.secondary ?? '#9b7b52'), { roughness: 0.95, photo: 'cloth-hessian' }), 0.9, 0.014, 0, 0.007, 0, 0.9, 40);
}

function stonewareVase(g, s) {
  const vMat = ceramic(s.primary, 0.42);
  lathe(g, vMat, [[0.0, 0.0], [0.06, 0.0], [0.095, 0.08], [0.09, 0.16], [0.042, 0.23], [0.048, 0.26], [0.036, 0.26], [0.032, 0.22], [0.0,
    0.22]], 0, 0, 0, 24);

  // Dried eucalyptus / pampas stems
  const stemMat = matte('#6f7e62', 0.8);
  const plumeMat = fabric(s.secondary ?? '#dfd2bc', 0.95, 2);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * tau + 0.4;
    const dx = Math.cos(a) * 0.06;
    const dz = Math.sin(a) * 0.06;
    tube(g, stemMat, [[0, 0.2, 0], [dx * 0.4, 0.3, dz * 0.4], [dx, 0.38 + (i % 2) * 0.05, dz]], 0.004, false, 8, 6);
    ball(g, plumeMat, 0.0182, 0.0468, 0.0182, dx, 0.39 + (i % 2) * 0.05, dz, 8, 8);
  }
}

function bookPile(g, s) {
  const colors = [s.primary, s.secondary ?? '#e8dfd0', s.accent ?? '#546e5d', '#3d5163'];
  let y = 0;
  for (let i = 0; i < 4; i++) {
    const w = 0.25 - i * 0.018;
    const d = 0.19 - i * 0.014;
    const h = 0.03;
    box(g, binding(colors[i], 0.7), w, h, d, (i % 2 === 0 ? -1 : 1) * 0.006, y + h / 2, 0, 0.004).rotation.y = (i - 1.5) * 0.08;
    y += h + 0.001;
  }
  // Tiny brass decorative sphere on top
  ball(g, alloy('brass'), 0.026, 0.026, 0.026, 0.02, y + 0.024, 0, 14, 12);
}

function pillarCandles(g, s) {
  cylinder(g, alloy(s.metal ?? 'brass'), 0.105, 0.012, 0, 0.006, 0, 0.095, 22);

  const wax = ceramic(s.primary, 0.58);
  for (const [x, z, r, h] of [[-0.04, 0.01, 0.028, 0.13], [0.038, -0.02, 0.025, 0.095], [0.01, 0.04, 0.022, 0.068]]) {
    cylinder(g, wax, r, h, x, 0.012 + h / 2, z, r, 16);
    mesh(g, flame('#ffe394', 1.9, '#ff9f2e'), new THREE.ConeGeometry(0.008, 0.026, 8), x, 0.012 + h + 0.016, z);
  }
}

function fruitBowl(g, s) {
  lathe(g, ceramic(s.primary, 0.35), [[0.0, 0.0], [0.07, 0.0], [0.055, 0.04], [0.13, 0.075], [0.14, 0.115], [0.125, 0.118], [0.11, 0.08],
    [0.0, 0.06]], 0, 0, 0, 24);

  const fruits = [[-0.045, 0.105, 0.02, 0.038, '#e38333'], [0.042, 0.102, 0.03, 0.036, '#e38333'], [0.0, 0.108, -0.04, 0.035, '#e8c845'],
    [0.05, 0.1, -0.03, 0.033, '#6d9b4e'], [-0.03, 0.135, -0.01, 0.034, '#c94c3e']];
  for (const [x, y, z, r, col] of fruits) {
    ball(g, matte(col, 0.42), r, r, r, x, y, z, 12, 10);
  }
}

function placeSetting(g, s) {
  box(g, fabric(s.secondary ?? '#d8c7ab', 0.94, 3), 0.39, 0.004, 0.29, 0, 0.002, 0, 0.00192);
  cylinder(g, ceramic(s.primary, 0.16), 0.12, 0.016, -0.02, 0.012, 0.01, 0.095, 24);
  cylinder(g, ceramic('#faf8f3', 0.16), 0.08, 0.012, -0.02, 0.024, 0.01, 0.068, 20);

  // Napkin + cutlery
  box(g, fabric(s.accent ?? '#9aa996', 0.9, 2), 0.05, 0.008, 0.18, -0.16, 0.008, 0.01, 0.003);
  box(g, alloy('brass'), 0.01, 0.004, 0.15, -0.16, 0.014, 0.01);
  box(g, alloy('brass'), 0.01, 0.004, 0.16, 0.12, 0.008, 0.01);

  // Wine glass
  const glMat = glass('#e7f1f5', 0.38);
  cylinder(g, glMat, 0.026, 0.004, 0.14, 0.006, -0.09, 0.026, 14);
  cylinder(g, glMat, 0.003, 0.075, 0.14, 0.044, -0.09, 0.003, 8);
  ball(g, glMat, 0.032, 0.04, 0.032, 0.14, 0.11, -0.09, 14, 12);
}

function teaTray(g, s) {
  box(g, timber('#7c5638', 0.48), 0.34, 0.018, 0.24, 0, 0.009, 0, 0.00864);

  const potMat = ceramic(s.primary, 0.32);
  ball(g, potMat, 0.068, 0.0578, 0.068, -0.06, 0.072, -0.01, 18, 14);
  ball(g, timber('#9e744e', 0.5), 0.016, 0.016, 0.016, -0.06, 0.135, -0.01, 10, 8);
  tube(g, potMat, [[-0.11, 0.065, -0.01], [-0.145, 0.095, -0.01], [-0.155, 0.12, -0.01]], 0.01, false, 10, 8);

  // Two ceramic mugs
  const mugMat = ceramic(s.secondary ?? '#f2ece1', 0.26);
  for (const [mx, mz] of [[0.08, -0.04], [0.07, 0.055]]) {
    cylinder(g, mugMat, 0.032, 0.068, mx, 0.052, mz, 0.028, 14);
  }
}

function blanketBasket(g, s) {
  const woven = fabric(s.primary, 0.94, 4, 'basket');
  cylinder(g, woven, 0.22, 0.4, 0, 0.2, 0, 0.165, 22);
  ring(g, woven, 0.22, 0.016, 0, 0.4, 0, true, 24);

  // Loop handles
  for (const sx of [-1, 1]) {
    ring(g, woven, 0.048, 0.01, sx * 0.2, 0.4, 0, false, 14, Math.PI).rotation.y = halfPi;
  }

  // Rolled blanket peeking out
  cylinder(g, fabric(s.secondary ?? '#e7ded0', 0.94, 3), 0.075, 0.28, 0.02, 0.41, 0.02, 0.075, 14).rotation.z = 0.55;
}

function guitar(g, s) {
  const standMat = alloy('black');

  // Simple A-frame stand
  for (const sx of [-0.12, 0.12]) {
    cylinder(g, standMat, 0.009, 0.42, sx, 0.2, -0.04, 0.009, 8).rotation.x = 0.24;
    cylinder(g, standMat, 0.008, 0.22, sx, 0.08, 0.05, 0.008, 8).rotation.x = halfPi;
  }

  // Guitar tilted slightly back
  const gt = group(g, 0, 0.08, 0.06);
  gt.rotation.x = -0.18;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.2, 0, 0.21, 0.22, 0.12, 0.28);
  shape.bezierCurveTo(0.18, 0.35, 0.16, 0.48, 0, 0.48);
  shape.bezierCurveTo(-0.16, 0.48, -0.18, 0.35, -0.12, 0.28);
  shape.bezierCurveTo(-0.21, 0.22, -0.2, 0, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.095, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006,
    bevelSegments: 2 });
  mesh(gt, timber(s.primary, 0.36), geo, 0, 0, -0.048);
  cylinder(gt, matte('#1c1510', 0.9), 0.048, 0.01, 0, 0.31, 0.052, 0.048, 18).rotation.x = halfPi;
  box(gt, timber('#3b2618', 0.5), 0.12, 0.025, 0.012, 0, 0.16, 0.055);
  box(gt, timber('#4a2f1d', 0.48), 0.046, 0.46, 0.024, 0, 0.69, 0.032, 0.006);
  box(gt, timber('#3b2618', 0.45), 0.072, 0.12, 0.018, 0, 0.96, 0.026, 0.006);
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  fiddleFig: { make: fiddleFig, finishes: {
    'Terracotta Pot': { primary: '#bf724e' },
    'Cream Stoneware': { primary: '#eae2d4' },
    'Charcoal Pot': { primary: '#434548' },
  } },
  monstera: { make: monstera, finishes: {
    Seagrass: { primary: '#c8ad82' },
    'Dark Weave': { primary: '#7e6346' },
    'Cotton Rope': { primary: '#e7dfd0' },
  } },
  succulents: { make: succulents, finishes: {
    Cream: { primary: '#ece4d6' },
    Terracotta: { primary: '#c17350' },
  } },
  areaRug: { make: areaRug, finishes: {
    'Ivory Diamond': { primary: '#ece4d5', secondary: '#595047', accent: '#c97b5d', variant: 0 },
    'Terracotta Arch': { primary: '#efe6d8', secondary: '#c47555', accent: '#d8a863', variant: 1 },
    'Sage Kilim': { primary: '#e6dfd0', secondary: '#768c74', accent: '#c98b63', variant: 2 },
    'Slate Medallion': { primary: '#e8e2d7', secondary: '#455b6e', accent: '#c98b5d', variant: 3 },
  } },
  braidedRug: { make: braidedRug, finishes: {
    'Natural Jute': { primary: '#cfb388', secondary: '#9b7b52' },
    'Bleached Oat': { primary: '#e7decb', secondary: '#b8a68a' },
    'Sage Rim': { primary: '#d3c2a4', secondary: '#6f8570' },
  } },
  stonewareVase: { make: stonewareVase, finishes: {
    'Raw Cream': { primary: '#ece3d3', secondary: '#d8c8ad' },
    Terracotta: { primary: '#c27250', secondary: '#e8dcc8' },
    'Muted Sage': { primary: '#8fa18c', secondary: '#e6dbc8' },
  } },
  bookPile: { make: bookPile, finishes: {
    'Warm Editorial': { primary: '#b96446', secondary: '#e8dfd0', accent: '#546e5d' },
    Coastal: { primary: '#4a647a', secondary: '#ece5d9', accent: '#c9a063' },
  } },
  pillarCandles: { make: pillarCandles, finishes: {
    'Ivory Wax': { primary: '#f5ecd9', metal: 'brass' },
    'Blush Wax': { primary: '#e2bfb0', metal: 'brass' },
    'Sage Wax': { primary: '#b7c4b2', metal: 'black' },
  } },
  fruitBowl: { make: fruitBowl, finishes: {
    Cream: { primary: '#f0e8da' },
    Charcoal: { primary: '#3e4043' },
  } },
  placeSetting: { make: placeSetting, finishes: {
    'Ivory & Sage': { primary: '#f4efe6', secondary: '#d8c7ab', accent: '#9aa996' },
    'Stone & Clay': { primary: '#e5dcd0', secondary: '#c7b497', accent: '#c47b5c' },
  } },
  teaTray: { make: teaTray, finishes: {
    'Sage Teapot': { primary: '#7e947d', secondary: '#f2ece1' },
    'Matte Black': { primary: '#343639', secondary: '#efe8db' },
    Terracotta: { primary: '#bf7251', secondary: '#f3ede3' },
  } },
  blanketBasket: { make: blanketBasket, finishes: {
    'Natural & Oat': { primary: '#c8ad82', secondary: '#e9e0d2' },
    'Natural & Clay': { primary: '#c4a678', secondary: '#c97f62' },
  } },
  guitar: { make: guitar, finishes: {
    'Honey Spruce': { primary: '#d49d5a' },
    'Amber Mahogany': { primary: '#9a542d' },
  } },
});
