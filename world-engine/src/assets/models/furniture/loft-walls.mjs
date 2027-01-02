/*
 * Furniture: what hangs on a wall, a window, a door and parts of a room.
 * After the "Hearthline" collection; each piece comes in a few finishes.
 */
import * as THREE from 'three';
import { WOODS, alloy, ball, box, ceramic, cylinder, fabric, foliage, glass, halfPi, matte, mesh, mirrored, pieces,
  plane, sides, tau, texture, timber, tone } from './kit.mjs';

/** four prints: a sun over an arch, a coast, a leaf, and circles and blocks */
const print = (variant) => texture(`print-${variant}`, 384, 288, (c) => {
  const fill = (color, path) => { c.fillStyle = color; c.beginPath(); path(); c.fill(); }, disc = (color, x, y, r, from = 0, to = tau) => fill(color, () => c.arc(x, y, r, from, to));
  c.fillStyle = ['#f3ece0', '#ffffff', '#f0ede4', '#efe9dc'][variant];
  c.fillRect(0, 0, 384, 288);
  if (variant === 0) {
    disc('#e19a6b', 240, 100, 56);
    fill('#b96443', () => { c.arc(165, 195, 92, Math.PI, 0); c.lineTo(257, 268); c.lineTo(73, 268); c.closePath(); });
    c.fillStyle = '#2d3b36';
    c.fillRect(42, 232, 300, 6);
  } else if (variant === 1) {
    const sea = c.createLinearGradient(0, 0, 0, 288);
    for (const [at, color] of [[0, '#dbe6ec'], [0.54, '#f2e4d3'], [0.56, '#6e8f9e'], [0.8, '#3f5f6e'], [1, '#d6c3a8']]) sea.addColorStop(at, color);
    c.fillStyle = sea;
    c.fillRect(0, 0, 384, 288);
    disc('#faf3e6', 120, 104, 26);
  } else if (variant === 2) {
    c.translate(192, 160);
    c.rotate(-0.2);
    for (let i = -3; i <= 3; i++) fill('#607a60', () => c.ellipse(i * 18, -Math.abs(i) * 8 - 10, 16, 48 - Math.abs(i) * 5, i * 0.22, 0, tau));
    Object.assign(c, { strokeStyle: '#3b4f3d', lineWidth: 4 });
    c.beginPath(); c.moveTo(0, 95); c.quadraticCurveTo(-8, 10, 0, -68); c.stroke();
  } else {
    c.fillStyle = '#2e4459';
    c.fillRect(54, 48, 120, 192);
    disc('#d4a359', 246, 118, 68);
    disc('#c26d53', 246, 206, 52, Math.PI, 0);
    disc('#efe9dc', 114, 144, 34);
  }
}, true);
/** a clock at ten past ten */
const dial = texture('clock-dial', 256, 256, (c) => {
  const hand = (color, width, ...p) => { Object.assign(c, { strokeStyle: color, lineWidth: width }); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[2], p[3]); c.stroke(); };
  c.fillStyle = '#faf7f1';
  c.fillRect(0, 0, 256, 256);
  c.translate(128, 128);
  c.fillStyle = '#2b2621';
  for (let i = 0; i < 12; i++) { c.fillRect(-2, -108, i % 3 ? 2.5 : 5, i % 3 ? 11 : 18); c.rotate(tau / 12); }
  c.lineCap = 'round';
  hand('#231f1a', 6, 0, 10, -42, -38);
  hand('#231f1a', 4, 0, 12, 54, -46);
  hand('#c46b4b', 2, 0, 16, 14, 72);
  c.fillStyle = '#231f1a';
  c.beginPath(); c.arc(0, 0, 6, 0, tau); c.fill();
}, true);

function framedArt(g, s) {
  const frameMat = timber(s.wood ?? '#9a724c', 0.48);
  box(g, frameMat, 0.95, 0.72, 0.038, 0, 0.36, 0.019, 0.006);
  box(g, matte('#f7f3eb', 0.9), 0.88, 0.65, 0.006, 0, 0.36, 0.037);
  plane(g, tone('#ffffff', print(s.variant ?? 0), { roughness: 0.75 }), 0.76, 0.53, 0, 0.36, 0.041);
}

function printDuo(g, s) {
  const frameMat = timber(s.wood ?? '#b48c62', 0.5);
  const variants = [s.variant ?? 2, ((s.variant ?? 2) + 1) % 4];
  for (let i = 0; i < 2; i++) {
    const x = i === 0 ? -0.23 : 0.23;
    box(g, frameMat, 0.39, 0.54, 0.032, x, 0.27, 0.016, 0.005);
    box(g, matte('#f8f4ec', 0.9), 0.34, 0.49, 0.005, x, 0.27, 0.031);
    plane(g, tone('#ffffff', print(variants[i]), { roughness: 0.75 }), 0.28, 0.42, x, 0.27, 0.0345);
  }
}

function archedMirror(g, s) {
  const fittings = alloy(s.metal ?? 'brass');

  const arch = (m, w, h, depth, y, z) => {
    const r = w / 2, shape = new THREE.Shape();
    shape.moveTo(-r, 0);
    shape.lineTo(r, 0);
    shape.lineTo(r, h - r);
    shape.absarc(0, h - r, r, 0, Math.PI, false);
    shape.lineTo(-r, 0);
    mesh(g, m, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: sides(r, 28) }), 0, y, z);
  };
  arch(fittings, 0.62, 0.96, 0.032, 0, 0);
  arch(mirrored(), 0.56, 0.91, 0.008, 0.025, 0.028);
}

function wallClock(g, s) {
  const rim = cylinder(g, s.metal ? alloy(s.metal) : timber(s.primary, 0.5), 0.19, 0.042, 0, 0.19, 0.021, 0.19, 32);
  rim.rotation.x = halfPi;
  mesh(g, tone('#ffffff', dial, { roughness: 0.55 }), new THREE.CircleGeometry(0.172, 32), 0, 0.19, 0.043);
}

function styledShelf(g, s) {
  const wm = timber(s.primary, 0.5);
  const fittings = alloy(s.metal ?? 'brass');
  box(g, wm, 0.92, 0.034, 0.2, 0, 0.04, 0.1, 0.006);

  for (const sx of [-0.32, 0.32]) {
    box(g, fittings, 0.018, 0.04, 0.14, sx, 0.015, 0.07);
  }

  // Pre-styled mini items on shelf
  box(g, matte('#4d6b58', 0.7), 0.028, 0.17, 0.13, -0.34, 0.142, 0.1, 0.003);
  box(g, matte('#c47555', 0.7), 0.032, 0.15, 0.13, -0.305, 0.132, 0.1, 0.003);
  cylinder(g, ceramic('#f0e8da', 0.3), 0.034, 0.14, 0.02, 0.127, 0.1, 0.044, 14);
  cylinder(g, ceramic('#b86f4c', 0.55), 0.048, 0.075, 0.32, 0.095, 0.11, 0.038, 12);
  ball(g, foliage('#557c4e'), 0.062, 0.062, 0.062, 0.32, 0.155, 0.11, 10, 8);
}

function curtains(g, s) {
  const fab = fabric(s.primary, 0.94, 4);
  const rodMat = alloy(s.metal ?? 'brass');

  // Rod & finials
  cylinder(g, rodMat, 0.012, 1.92, 0, 2.32, 0.09, 0.012, 12).rotation.z = halfPi;
  for (const sx of [-0.96, 0.96]) {
    ball(g, rodMat, 0.024, 0.024, 0.024, sx, 2.32, 0.09, 10, 10);
  }
  for (const sx of [-0.82, 0.82]) {
    cylinder(g, rodMat, 0.007, 0.09, sx, 2.32, 0.045, 0.007, 8).rotation.x = halfPi;
  }

  // Twin pleated curtain panels framing window
  for (const side of [-1, 1]) {
    const cx = side * 0.72;
    for (let i = 0; i < 6; i++) {
      const px = cx + (i - 2.5) * 0.068;
      cylinder(g, fab, 0.036, 2.28, px, 1.16, 0.085, 0.042, 10).scale.set(0.95, 1, i % 2 === 0 ? 1.15 : 0.75);
    }
  }
}

function paneWindow(g, s) {
  const frameMat = s.metal ? alloy(s.metal) : matte(s.primary, 0.45);
  const w = 1.5;
  const h = 1.72;

  // Outer frame
  box(g, frameMat, w, 0.06, 0.14, 0, h - 0.03, 0.07);
  box(g, matte('#f2ece2', 0.5), w + 0.08, 0.05, 0.19, 0, 0.025, 0.09, 0.008);
  for (const sx of [-w / 2 + 0.03, w / 2 - 0.03]) {
    box(g, frameMat, 0.06, h, 0.14, sx, h / 2, 0.07);
  }
  // Mullions
  box(g, frameMat, 0.035, h - 0.08, 0.06, 0, h / 2, 0.06);
  box(g, frameMat, w - 0.08, 0.035, 0.06, 0, h * 0.56, 0.06);

  plane(g, glass('#eef7fb', 0.25), w - 0.1, h - 0.1, 0, h / 2, 0.055);
}

function shakerDoor(g, s) {
  const trim = matte('#f2ece2', 0.55);
  const slabMat = s.variant === 1 ? timber(s.primary, 0.5) : matte(s.primary, 0.5);
  const fittings = alloy(s.metal ?? 'brass');

  // Casing
  box(g, trim, 1.02, 0.07, 0.12, 0, 2.145, 0.06);
  for (const sx of [-0.46, 0.46]) {
    box(g, trim, 0.07, 2.12, 0.12, sx, 1.06, 0.06);
  }

  // Door slab + 2 shaker panels
  box(g, slabMat, 0.84, 2.1, 0.045, 0, 1.05, 0.055);
  box(g, slabMat, 0.58, 0.94, 0.018, 0, 1.48, 0.078, 0.005);
  box(g, slabMat, 0.58, 0.68, 0.018, 0, 0.5, 0.078, 0.005);

  // Lever handle
  cylinder(g, fittings, 0.028, 0.01, 0.32, 0.98, 0.085, 0.028, 14).rotation.x = halfPi;
  box(g, fittings, 0.11, 0.018, 0.022, 0.28, 0.98, 0.11, 0.006);
}

function slattedDivider(g, s) {
  const wm = timber(s.primary, 0.52);
  box(g, wm, 1.2, 0.05, 0.12, 0, 0.025, 0, 0.01);
  box(g, wm, 1.2, 0.05, 0.12, 0, 2.175, 0, 0.01);

  const count = 13;
  for (let i = 0; i < count; i++) {
    const x = -0.54 + (i / (count - 1)) * 1.08;
    box(g, wm, 0.036, 2.12, 0.08, x, 1.1, 0, 0.006);
  }
}

function flutedPillar(g, s) {
  const mat = s.variant === 1 ? timber(s.primary, 0.52) : { ...matte(s.primary, 0.72), photo: 'smooth-lime-plaster' };
  box(g, mat, 0.34, 0.12, 0.34, 0, 0.06, 0, 0.012);
  box(g, mat, 0.36, 0.12, 0.36, 0, 2.8, 0, 0.012);
  cylinder(g, mat, 0.125, 2.62, 0, 1.43, 0, 0.135, 20);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * tau;
    cylinder(g, mat, 0.018, 2.58, Math.cos(a) * 0.128, 1.43, Math.sin(a) * 0.128, 0.018, 8);
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  framedArt: { make: framedArt, finishes: {
    'Sun & Arch': { primary: '#b96443', wood: '#9a724c', variant: 0 },
    'Coastal Horizon': { primary: '#6e8f9e', wood: '#b48c62', variant: 1 },
    Botanical: { primary: '#607a60', wood: '#9a724c', variant: 2 },
    Bauhaus: { primary: '#2e4459', wood: '#383432', variant: 3 },
  } },
  printDuo: { make: printDuo, finishes: {
    'Botanical & Geo': { primary: '#607a60', wood: '#b48c62', variant: 2 },
    'Arch & Coast': { primary: '#c97b5d', wood: '#6e4c32', variant: 0 },
  } },
  archedMirror: { make: archedMirror, finishes: {
    'Brushed Brass': { primary: '#cfa55b', metal: 'brass' },
    'Matte Black': { primary: '#2b2d30', metal: 'black' },
  } },
  wallClock: { make: wallClock, finishes: {
    Brass: { primary: '#cfa55b', metal: 'brass' },
    Black: { primary: '#2b2d30', metal: 'black' },
    Oak: { primary: '#b88b5e' },
  } },
  styledShelf: { make: styledShelf, finishes: WOODS },
  curtains: { make: curtains, finishes: {
    'Sheer Ivory': { primary: '#f3ede2', metal: 'brass' },
    'Warm Oat': { primary: '#ded2bf', metal: 'brass' },
    'Soft Sage': { primary: '#b9c5b4', metal: 'black' },
  } },
  paneWindow: { make: paneWindow, finishes: {
    'Steel Black': { primary: '#2c2f33', metal: 'black' },
    'Crisp White': { primary: '#f4f0e8' },
    Bronze: { primary: '#6f5540', metal: 'bronze' },
  } },
  shakerDoor: { make: shakerDoor, finishes: {
    'Warm White': { primary: '#f0eae0', metal: 'brass', variant: 0 },
    'Natural Oak': { primary: '#b68a5d', metal: 'black', variant: 1 },
    'Muted Sage': { primary: '#889a86', metal: 'brass', variant: 0 },
  } },
  slattedDivider: { make: slattedDivider, finishes: WOODS },
  flutedPillar: { make: flutedPillar, finishes: {
    'Warm Plaster': { primary: '#efe8dc', variant: 0 },
    'Fluted Oak': { primary: '#b88b5e', variant: 1 },
  } },
});
