/*
 * Furniture: a desk, shelves and screens.
 * After the "Hearthline" collection; each piece comes in a few finishes.
 */
import { alloy, aluminium, ball, box, ceramic, cylinder, fabric, glass, group, halfPi, lampglow, matte, pieces, plane, ring,
  tau, texture, timber, tone } from './kit.mjs';

function desk(g, s) {
  const wm = timber(s.primary, 0.48);
  const legMat = s.metal ? alloy(s.metal) : wm;
  const fittings = alloy('brass');

  for (const sx of [-0.58, 0.58]) {
    for (const sz of [-0.24, 0.24]) {
      cylinder(g, legMat, 0.022, 0.66, sx, 0.33, sz, 0.015, 10).rotation.z = sx < 0 ? -0.05 : 0.05;
    }
    cylinder(g, legMat, 0.012, 0.48, sx, 0.24, 0, 0.012, 8).rotation.x = halfPi;
  }

  // Slim drawer apron
  box(g, wm, 1.32, 0.09, 0.58, 0, 0.68, 0, 0.014);

  for (const sx of [-0.33, 0.33]) {
    box(g, timber(s.secondary ?? s.primary, 0.46), 0.58, 0.068, 0.018, sx, 0.68, 0.292, 0.006);
    ball(g, fittings, 0.01, 0.01, 0.01, sx, 0.68, 0.308, 8, 8);
  }

  // Desktop slab
  box(g, wm, 1.38, 0.032, 0.64, 0, 0.734, 0, 0.012);
}

function studioChair(g, s) {
  const fab = fabric(s.primary, 0.88, 3);
  const baseMat = alloy(s.metal ?? 'black');

  // 5-star caster base
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * tau;
    box(g, baseMat, 0.28, 0.022, 0.028, Math.cos(a) * 0.14, 0.065, Math.sin(a) * 0.14, 0.006).rotation.y = -a;
    cylinder(g, matte('#1f2022', 0.6), 0.022, 0.026, Math.cos(a) * 0.27, 0.022, Math.sin(a) * 0.27, 0.022, 10).rotation.z = halfPi;
  }

  // Gas lift column
  cylinder(g, baseMat, 0.026, 0.36, 0, 0.24, 0, 0.03, 12);

  // Molded upholstered seat + back + curved arms
  box(g, fab, 0.5, 0.09, 0.48, 0, 0.46, 0.02, 0.038, 4);
  box(g, fab, 0.48, 0.42, 0.09, 0, 0.68, -0.2, 0.04, 4).rotation.x = -0.14;

  for (const sx of [-0.26, 0.26]) {
    box(g, fab, 0.06, 0.22, 0.34, sx, 0.56, -0.02, 0.025, 3);
  }
}

function etagere(g, s) {
  const wm = timber(s.primary, 0.52);
  const frame = s.metal ? alloy(s.metal) : wm;

  // 4 slender corner uprights
  for (const sx of [-0.43, 0.43]) {
    for (const sz of [-0.14, 0.14]) {
      box(g, frame, 0.028, 1.88, 0.028, sx, 0.94, sz);
    }
  }

  // 5 shelves
  const ys = [0.1, 0.52, 0.94, 1.36, 1.78];
  for (const y of ys) {
    box(g, wm, 0.9, 0.028, 0.32, 0, y, 0, 0.006);
  }

  // Rich curated books & decor on shelves
  const bookColors = ['#b85d43', '#4f6d5a', '#3a546b', '#d4a359', '#e5dccb', '#7c5c6b', '#c97b5d', '#5d6b73'];
  const addBookRow = (startX, y, count, seed) => {
    let x = startX;
    for (let i = 0; i < count; i++) {
      const bw = 0.028 + ((i * 17 + seed) % 3) * 0.01;
      const bh = 0.21 + ((i * 13 + seed) % 5) * 0.024;
      const col = bookColors[(i + seed) % bookColors.length];
      const bk = box(g, matte(col, 0.72), bw, bh, 0.21, x + bw / 2, y + 0.014 + bh / 2, 0, 0.004);
      if (i === count - 1 && seed % 2 === 0) {
        bk.rotation.z = 0.18;
        bk.position.x += 0.02;
      }
      x += bw + 0.006;
    }
  };

  addBookRow(-0.37, ys[1], 7, 1);
  addBookRow(0.05, ys[2], 6, 3);
  addBookRow(-0.36, ys[3], 5, 5);

  // Storage baskets on bottom shelf
  for (const bx of [-0.2, 0.2]) {
    box(g, fabric('#cbb28d', 0.92, 3), 0.32, 0.24, 0.25, bx, ys[0] + 0.135, 0, 0.02, 3);
  }

  // Ceramic vase & decorative arch on middle/upper shelves
  cylinder(g, ceramic('#ece4d6', 0.3), 0.045, 0.2, 0.24, ys[1] + 0.114, 0, 0.065, 16);
  ring(g, ceramic('#c97b5d', 0.45), 0.085, 0.022, -0.22, ys[2] + 0.014, 0, false, 20, Math.PI);

  // Tiny trailing pot on top-ish shelf
  cylinder(g, ceramic('#b86f4c', 0.6), 0.055, 0.09, 0.22, ys[3] + 0.06, 0, 0.042, 14);
  ball(g, matte('#557a4e', 0.65), 0.075, 0.075, 0.075, 0.22, ys[3] + 0.13, 0, 10, 8);
}

/** a picture that gives light */
const screen = (picture, light, strength, roughness) => tone('#ffffff', picture, { emissive: light, emissiveIntensity: strength, roughness });
const desktopScreen = texture('laptop-screen', 256, 160, (c) => {
  const rect = (color, ...r) => { c.fillStyle = color; c.fillRect(...r); };
  rect('#f5f2ec', 0, 0, 256, 160);
  rect('#28343d', 0, 0, 48, 160);
  rect('#38a169', 10, 14, 28, 8);
  for (let y = 34; y < 120; y += 14) rect('#4a5a66', 10, y, 26, 6);
  rect('#ffffff', 62, 16, 180, 56);
  rect('#d89b6e', 72, 26, 72, 36);
  rect('#c8c2b8', 156, 28, 70, 8);
  rect('#c8c2b8', 156, 44, 52, 6);
  rect('#ffffff', 62, 84, 84, 60);
  rect('#ffffff', 158, 84, 84, 60);
  rect('#7c9a82', 72, 94, 64, 38);
  rect('#8fa4b5', 168, 94, 64, 38);
}, true);
const filmScene = texture('tv-screen', 512, 288, (c) => {
  const sky = c.createLinearGradient(0, 0, 0, 288), hills = (color, ...tops) => { c.fillStyle = color; c.beginPath(); for (const [x, y] of tops) c.lineTo(x, y); c.lineTo(512, 288); c.lineTo(0, 288); c.closePath(); c.fill(); };
  for (const [at, color] of [[0, '#3a5a78'], [0.45, '#d98f6c'], [0.62, '#f2c18d'], [1, '#263847']]) sky.addColorStop(at, color);
  c.fillStyle = sky;
  c.fillRect(0, 0, 512, 288);
  c.fillStyle = '#fff1cf';
  c.beginPath(); c.arc(340, 130, 34, 0, tau); c.fill();
  hills('#334d5e', [0, 210], [110, 138], [220, 195], [320, 152], [440, 196], [512, 160]);
  hills('#1f313d', [0, 248], [150, 190], [290, 242], [430, 204], [512, 236]);
}, true);

function laptop(g, s) {
  const alu = aluminium(s.primary, 0.28, 0.78);
  const keyMat = matte('#25272a', 0.65);

  // Base
  box(g, alu, 0.34, 0.012, 0.23, 0, 0.006, 0.02, 0.004);
  box(g, keyMat, 0.28, 0.003, 0.11, 0, 0.013, -0.01);
  box(g, matte('#9fa4aa', 0.35, 0.6), 0.1, 0.002, 0.065, 0, 0.0125, 0.085);

  // Tilted lid
  const lid = group(g, 0, 0.012, -0.092);
  lid.rotation.x = -0.22;
  box(lid, alu, 0.34, 0.22, 0.009, 0, 0.11, 0, 0.004);
  box(lid, keyMat, 0.324, 0.204, 0.003, 0, 0.11, 0.005);
  plane(lid, screen(desktopScreen, '#ffffff', 0.35, 0.18), 0.305, 0.186, 0, 0.11, 0.0075);
}

function flatTV(g, s) {
  const bezelMat = matte(s.primary, 0.38, 0.55);

  // Twin slim V-feet
  for (const sx of [-0.4, 0.4]) {
    box(g, bezelMat, 0.025, 0.02, 0.22, sx, 0.01, 0, 0.005);
    box(g, bezelMat, 0.025, 0.08, 0.03, sx, 0.05, 0, 0.005);
  }

  // Ultra-thin panel
  box(g, bezelMat, 1.22, 0.69, 0.028, 0, 0.415, 0, 0.008);

  plane(g, screen(filmScene, '#ffdcb8', 0.28, 0.14), 1.17, 0.64, 0, 0.415, 0.0155);
}

function turntable(g, s) {
  const wm = timber(s.primary, 0.45);
  const chrome = alloy('chrome');

  // Plinth
  box(g, wm, 0.42, 0.06, 0.34, 0, 0.04, 0, 0.01);
  for (const sx of [-0.17, 0.17]) {
    for (const sz of [-0.13, 0.13]) {
      cylinder(g, alloy('black'), 0.016, 0.012, sx, 0.006, sz, 0.016, 10);
    }
  }

  // Spinning vinyl platter
  const platter = group(g, -0.04, 0.078, 0.01);
  cylinder(platter, matte('#17181a', 0.25, 0.2), 0.135, 0.012, 0, 0, 0, 0.135, 28);
  cylinder(platter, matte(s.secondary ?? '#c96b4b', 0.6), 0.044, 0.014, 0, 0, 0, 0.044, 18);
  cylinder(platter, chrome, 0.004, 0.024, 0, 0, 0, 0.004, 8);

  // Tonearm
  cylinder(g, chrome, 0.02, 0.03, 0.15, 0.085, -0.1, 0.022, 12);
  const arm = cylinder(g, chrome, 0.004, 0.22, 0.11, 0.098, 0.0, 0.004, 8);
  arm.rotation.x = halfPi;
  arm.rotation.z = 0.36;

  // Propped-open tinted acrylic dust cover
  box(g, glass('#dce4ea', 0.28), 0.41, 0.006, 0.33, 0, 0.17, -0.2).rotation.x = 0.72;

  // Small power LED
  ball(g, lampglow('#7dffb3', '#10b981', 1.2), 0.005, 0.005, 0.005, 0.16, 0.072, 0.13, 8, 8);
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  desk: { make: desk, finishes: {
    'Warm Oak': { primary: '#b88b5e' },
    'Walnut & Black': { primary: '#6e4c32', metal: 'black' },
    'Pale Birch': { primary: '#d8c2a0' },
  } },
  studioChair: { make: studioChair, finishes: {
    'Sage & Black': { primary: '#889b85', metal: 'black' },
    'Oat & Brass': { primary: '#e5dccd', metal: 'brass' },
    Cognac: { primary: '#b57249', metal: 'black' },
    Charcoal: { primary: '#484b4f', metal: 'chrome' },
  } },
  etagere: { make: etagere, finishes: {
    'Oak & Black': { primary: '#b88b5e', metal: 'black' },
    'Walnut & Brass': { primary: '#6e4c32', metal: 'brass' },
    'All Oak': { primary: '#c29768' },
  } },
  laptop: { make: laptop, finishes: {
    Silver: { primary: '#cfd4d9' },
    'Space Grey': { primary: '#5f646b' },
    Starlight: { primary: '#dfd3c0' },
  } },
  flatTV: { make: flatTV, finishes: {
    'Matte Black': { primary: '#26282b' },
    'Oak Frame': { primary: '#9e744e' },
  } },
  turntable: { make: turntable, finishes: {
    Walnut: { primary: '#6e4c32', secondary: '#c96b4b' },
    Oak: { primary: '#b88b5e', secondary: '#5e8370' },
  } },
});
