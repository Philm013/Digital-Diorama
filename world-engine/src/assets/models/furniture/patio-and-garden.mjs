/*
 * Furniture: garden furniture, pools, planters and what stands in a yard.
 * After the "Roomly" collection.
 */
import { ball, both, box, brass, cloth, cream, cushion, cylinder, disk, earth, flame, glass, group, halfPi, iron,
  lathe, metal, pieces, pillow, porcelain, random, ring, rod, shade, sheet, steps, stone, tau, texture, thicket, tone,
  tube, wood } from './kit.mjs';

const water = (color) => glass(color, 0.82, { roughness: 0.14, metalness: 0.08 });

function patioSofa(g, color) {
  const teak = wood('#b57c4b'), upright = wood('#b57c4b', true);
  const pad = cloth(color);

  // Slatted teak base & corner posts
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      box(g, upright, 0.068, sz < 0 ? 0.72 : 0.58, 0.068, sx * 1.1, (sz < 0 ? 0.72 : 0.58) / 2, sz * 0.44, 0.01);
    }
  box(g, teak, 2.24, 0.07, 0.88, 0, 0.28, 0, 0.012);
  // Side teak armrests & slatted back rail
  for (const s of [-1, 1]) {
    box(g, teak, 0.075, 0.048, 0.92, s * 1.1, 0.59, 0, 0.012);
    for (const y of [0.38, 0.48]) box(g, teak, 0.035, 0.045, 0.86, s * 1.1, y, 0, 0.006);
  }
  box(g, teak, 2.24, 0.055, 0.055, 0, 0.72, -0.44, 0.01);
  for (let i = -8; i <= 8; i++) box(g, upright, 0.048, 0.42, 0.024, i * 0.125, 0.5, -0.44, 0.005);
  // Thick outdoor seat & back cushions
  for (const s of [-1, 1]) {
    cushion(g, pad, 1.04, 0.18, 0.82, s * 0.53, 0.41, 0.04, 0.07, 0.02);
    cushion(g, pad, 1.0, 0.42, 0.2, s * 0.53, 0.64, -0.27, 0.075, 0.024).rotation.x = -0.15;
  }
  pillow(g, '#c96b45', -0.78, 0.66, -0.04, 0.4, 0.42, 0.16);
  pillow(g, '#f4ebd9', 0.76, 0.66, -0.04, 0.4, -0.44, -0.16, '#678c7d');
}

function adirondack(g, color) {
  const paint = wood(color), upright = wood(color, true);

  // Wide side frame runners + front/back legs
  for (const s of [-1, 1]) {
    const x = s * 0.31;
    rod(g, upright, [x, 0, 0.34], [x, 0.58, 0.32], 0.028);
    rod(g, paint, [x, 0.36, 0.34], [x, 0.16, -0.42], 0.032);
    rod(g, upright, [x, 0, -0.36], [x, 0.24, -0.34], 0.026);
    // Wide armrests
    box(g, paint, 0.145, 0.034, 0.76, x + s * 0.035, 0.58, -0.02, 0.012);
  }
  // Slatted tilted seat
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    box(g, paint, 0.58, 0.024, 0.095, 0, 0.39 - t * 0.15, 0.31 - t * 0.56, 0.005).rotation.x = 0.24;
  }
  // Five slats fanned out as a back
  const back = group(g, 0, 0.24, -0.22);
  back.rotation.x = -0.38;
  for (let i = -2; i <= 2; i++) {
    const slat = group(back);
    slat.rotation.z = -i * 0.085;
    box(slat, upright, 0.098, 0.74 - Math.abs(i) * 0.045, 0.024, i * 0.078, 0.38, 0, 0.008);
  }
}

function sunLounger(g, color) {
  const teak = wood('#b87f4d'), pad = cloth(color);

  // Frame + front legs + back rolling wheels
  for (const s of [-1, 1]) {
    box(g, teak, 0.052, 0.06, 1.98, s * 0.36, 0.28, 0, 0.01);
    box(g, teak, 0.052, 0.28, 0.052, s * 0.36, 0.14, 0.82, 0.01);
    box(g, teak, 0.052, 0.18, 0.052, s * 0.36, 0.19, -0.76, 0.01);
    cylinder(g, teak, 0.095, 0.038, s * 0.39, 0.095, -0.76).rotation.z = halfPi;
    cylinder(g, iron, 0.02, 0.046, s * 0.39, 0.095, -0.76).rotation.z = halfPi;
  }
  // Flat lower slats + hinged reclined backrest (tilts UP toward -Z!)
  for (let i = 0; i < 8; i++) box(g, teak, 0.68, 0.022, 0.12, 0, 0.31, -0.14 + i * 0.145, 0.004);
  const rest = group(g, 0, 0.31, -0.22);
  rest.rotation.x = 0.56;
  for (const s of [-1, 1]) box(rest, teak, 0.048, 0.048, 0.78, s * 0.34, 0, -0.39, 0.008);
  for (let i = 0; i < 5; i++) box(rest, teak, 0.64, 0.022, 0.12, 0, 0.012, -0.1 - i * 0.145, 0.004);
  // Backrest support strut
  for (const s of [-1, 1]) rod(g, teak, [s * 0.32, 0.29, -0.72], [s * 0.32, 0.56, -0.66], 0.016);
  // Cushioned lounge pad & hinged backrest pad + rolled headrest pillow
  cushion(g, pad, 0.72, 0.09, 1.24, 0, 0.365, 0.39, 0.04, 0.015);
  cushion(rest, pad, 0.72, 0.09, 0.76, 0, 0.06, -0.39, 0.04, 0.015);
  cylinder(rest, cloth('#d88c5e'), 0.066, 0.52, 0, 0.145, -0.64, 0.066, 20).rotation.z = halfPi;
}

function patioTable(g, color) {
  const cedar = wood(color), legsMat = wood(shade(color, -0.07), true);

  // Slatted tabletop planks
  for (let i = -3; i <= 3; i++) {
    box(g, cedar, 1.94, 0.046, 0.128, 0, 0.747, i * 0.142, 0.009);
  }
  ring(g, iron, 0.036, 0.008, 0, 0.771, 0);
  // Sturdy A-frame trestle legs & center stretcher beam
  for (const s of [-1, 1]) {
    const x = s * 0.72;
    rod(g, legsMat, [x, 0, -0.42], [x, 0.73, -0.28], 0.038);
    rod(g, legsMat, [x, 0, 0.42], [x, 0.73, 0.28], 0.038);
    box(g, legsMat, 0.062, 0.062, 0.84, x, 0.7, 0, 0.01);
    box(g, legsMat, 0.052, 0.055, 0.74, x, 0.22, 0, 0.008);
  }
  box(g, legsMat, 1.48, 0.055, 0.065, 0, 0.22, 0, 0.008);
}

function umbrella(g, color) {
  const canvas = cloth(color), pole = wood('#a26c3f', true);

  // Heavy stone base + timber pole
  cylinder(g, stone('#7c7770'), 0.28, 0.085, 0, 0.042, 0, 0.31, 8);
  cylinder(g, iron, 0.048, 0.18, 0, 0.14, 0);
  cylinder(g, pole, 0.026, 2.38, 0, 1.24, 0);
  // Octagonal scalloped parasol canopy with wind vent & timber ribs
  const ribs = 8, radius = 1.18, y = 2.02;
  cylinder(g, canvas, 0.14, 0.4, 0, y + 0.22, 0, radius, ribs);
  // Wind vent cap + finial
  cylinder(g, cloth(shade(color, 0.04)), 0.02, 0.12, 0, y + 0.42, 0, 0.34, ribs);
  ball(g, pole, 0.036, 0.048, 0.036, 0, y + 0.48, 0);
  // Scalloped hanging valance flaps + radial struts underneath
  for (let i = 0; i < ribs; i++) {
    const a = ((i + 0.5) * tau) / ribs, b = (i * tau) / ribs;
    const flap = group(g, Math.cos(a) * radius * 0.92, y - 0.04, Math.sin(a) * radius * 0.92);
    flap.rotation.y = -a + halfPi;
    box(flap, cloth(shade(color, -0.02)), 0.88, 0.13, 0.016, 0, 0, 0, 0.008);
    rod(g, pole, [0, y - 0.12, 0], [Math.cos(b) * radius * 0.95, y + 0.03, Math.sin(b) * radius * 0.95], 0.012);
  }
}

function picnicTable(g, color) {
  const m = wood(color), dark = wood(shade(color, -0.07), true);

  // Tabletop planks
  for (let i = -2; i <= 2; i++) box(g, m, 1.84, 0.045, 0.148, 0, 0.738, i * 0.162, 0.009);
  // Dual integrated benches
  for (const s of [-1, 1]) {
    box(g, m, 1.84, 0.044, 0.14, 0, 0.44, s * 0.56, 0.008);
    box(g, m, 1.84, 0.044, 0.14, 0, 0.44, s * 0.72, 0.008);
  }
  // Crossed A-frame supports
  for (const s of [-1, 1]) {
    const x = s * 0.64;
    rod(g, dark, [x, 0, -0.58], [x, 0.72, 0.12], 0.038);
    rod(g, dark, [x, 0, 0.58], [x, 0.72, -0.12], 0.038);
    box(g, dark, 0.055, 0.062, 1.46, x, 0.4, 0, 0.008);
  }
}

function hammock(g, color) {
  const arcWood = wood('#a76f42');

  // Curved laminated timber arc stand & cross feet
  tube(g, arcWood, [[-1.38, 1.12, 0], [-1.05, 0.44, 0], [-0.5, 0.11, 0], [0, 0.07, 0], [0.5, 0.11, 0], [1.05, 0.44, 0], [1.38, 1.12, 0]],
    0.048);
  for (const s of [-1, 1]) {
    box(g, arcWood, 0.09, 0.065, 1.04, s * 0.64, 0.04, 0, 0.018);
    cylinder(g, metal(brass), 0.016, 0.08, s * 1.35, 1.1, 0);
  }
  // Wooden spreader bars + suspension cords
  for (const s of [-1, 1]) {
    cylinder(g, wood('#c58d58'), 0.019, 0.86, s * 0.98, 0.92, 0).rotation.x = halfPi;
    for (const z of [-0.38, 0, 0.38]) rod(g, cream, [s * 1.35, 1.1, 0], [s * 0.98, 0.92, z], 0.006);
  }
  // The bed hangs in a curve from bar to bar
  sheet(g, { ...cloth(color, '#f6ead3'), ...both, roughness: 0.94 }, steps(28, 10), steps(12, 4), (u, v) => {
    const a = u * 2 - 1, b = v * 2 - 1;
    return [a * 0.99, 0.5 + 0.42 * a * a - 0.08 * (1 - b * b) * (1 - a * a), -b * 0.44];
  });
  // Pillow at one end
  const pil = cushion(g, cloth('#fff7e8'), 0.34, 0.12, 0.52, -0.66, 0.74, 0, 0.05, 0.018);
  pil.rotation.z = -0.45;
}

function bbqGrill(g, color) {
  const body = metal(color), steel = metal('#b8bab8'), shelf = wood('#c28955');

  // Cart legs, lower tray & wheels
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      cylinder(g, iron, 0.019, 0.78, sx * 0.32, 0.41, sz * 0.24);
    }
  for (const sz of [-1, 1]) {
    cylinder(g, iron, 0.082, 0.036, -0.35, 0.082, sz * 0.24).rotation.x = halfPi;
    cylinder(g, steel, 0.034, 0.042, -0.35, 0.082, sz * 0.24).rotation.x = halfPi;
  }
  box(g, iron, 0.64, 0.028, 0.48, 0, 0.22, 0, 0.008);
  // Firebox + hinged rounded dome lid
  box(g, body, 0.68, 0.22, 0.52, 0, 0.82, 0, 0.022);
  const dome = cylinder(g, body, 0.255, 0.68, 0, 0.93, 0, 0.255, 24);
  dome.rotation.z = halfPi;
  dome.scale.set(0.85, 1, 1);
  // Lid chrome handle, temperature dial & front control knobs
  rod(g, steel, [-0.22, 0.99, 0.3], [0.22, 0.99, 0.3], 0.014);
  for (const s of [-1, 1]) rod(g, steel, [s * 0.22, 0.99, 0.21], [s * 0.22, 0.99, 0.3], 0.011);
  cylinder(g, steel, 0.032, 0.018, 0, 1.07, 0.22).rotation.x = halfPi;
  cylinder(g, cream, 0.025, 0.02, 0, 1.07, 0.224).rotation.x = halfPi;
  for (let i = -1; i <= 1; i++) cylinder(g, steel, 0.026, 0.024, i * 0.16, 0.8, 0.275).rotation.x = halfPi;
  // Wooden side prep shelves
  for (const s of [-1, 1]) box(g, shelf, 0.24, 0.032, 0.46, s * 0.46, 0.86, 0, 0.008);
}

function firePit(g, color) {
  const rocks = [color, shade(color, -0.07), shade(color, 0.06), '#9f9688'].map((c) => stone(c, 'rock-pale'));
  // Ashes & embers
  cylinder(g, '#2e2b29', 0.44, 0.18, 0, 0.1, 0);
  disk(g, flame('#e85a26', 0.88), 0.32, 0.04, 0, 0.195, 0);
  // Three staggered rings of stones
  for (let row = 0; row < 3; row++) {
    const n = 14, y = 0.075 + row * 0.135;
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) * tau) / n;
      const block = group(g, Math.cos(a) * 0.46, y, Math.sin(a) * 0.46);
      block.rotation.y = -a + halfPi;
      box(block, rocks[(i + row * 3) % 4], 0.21, 0.13, 0.22, 0, 0, 0, 0.036);
    }
  }
  // Charred logs leaning on each other & the flames
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5 + 0.3;
    rod(g, '#4f3524', [Math.cos(a) * 0.28, 0.2, Math.sin(a) * 0.28], [Math.cos(a + 2.4) * 0.08, 0.4, Math.sin(a + 2.4) * 0.08], 0.04, 0.032,
      9);
  }
  ball(g, flame('#ff9836', 0.95), 0.12, 0.22, 0.12, 0, 0.36, 0, 12);
  ball(g, flame('#ffd860'), 0.07, 0.15, 0.07, 0.04, 0.39, 0.02, 10);
  ball(g, flame('#ff6e26', 0.9), 0.08, 0.16, 0.08, -0.06, 0.33, -0.03, 10);
}

function hotTub(g, color) {
  const cedar = wood(color, true), rim = wood(shade(color, 0.04)), band = metal('#727574');

  // Hollow stave-built cedar tub shell with submerged interior bench
  lathe(g, cedar, [[0, 0], [1.04, 0], [1.04, 0.92], [0.93, 0.92], [0.93, 0.46], [0.64, 0.46], [0.64, 0.14], [0, 0.14]], 0, 0, 0, 40);
  for (const y of [0.22, 0.68]) ring(g, band, 1.048, 0.016, 0, y, 0);
  ring(g, rim, 0.985, 0.062, 0, 0.92, 0);
  // Water & the froth of its jets
  disk(g, water('#54c4d4'), 0.935, 0.018, 0, 0.82, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14;
    ball(g, '#f2fcff', 0.06, 0.016, 0.06, Math.cos(a) * 0.72, 0.834, Math.sin(a) * 0.72, 10);
  }
  ball(g, '#f2fcff', 0.14, 0.014, 0.14, 0.18, 0.832, -0.14, 12);
  // Two-tier cedar entry steps on front (+Z)
  box(g, rim, 0.86, 0.24, 0.32, 0, 0.12, 1.18, 0.014);
  box(g, rim, 0.86, 0.48, 0.28, 0, 0.24, 0.96, 0.014);
}

function plungePool(g, color) {
  const coping = stone('#e6dfd0', 'rock-sandstone'), chrome = metal('#b8bcbd');

  // Raised wall & the broad coping on it
  box(g, stone('#d2cab9', 'rock-sandstone'), 3.04, 0.36, 2.08, 0, 0.18, 0, 0.04);
  for (const s of [-1, 1]) {
    box(g, coping, 3.1, 0.065, 0.22, 0, 0.385, s * 0.96, 0.02);
    box(g, coping, 0.22, 0.065, 2.14, s * 1.44, 0.385, 0, 0.02);
  }
  // The tiles seen through the water
  const tiles = texture(`pool-${color}`, 512, 384, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 512, 384);
    c.strokeStyle = 'rgba(255,255,255,.22)';
    c.lineWidth = 2;
    for (let x = 0; x < 512; x += 32) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 384);
      c.stroke();
    }
    for (let y = 0; y < 384; y += 32) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(512, y);
      c.stroke();
    }
    c.strokeStyle = 'rgba(235,255,255,.32)';
    c.lineWidth = 6;
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      c.arc(40 + ((i * 97) % 440), 40 + ((i * 73) % 300), 24 + (i % 3) * 14, 0, Math.PI * 1.3);
      c.stroke();
    }
  }, true);
  box(g, tone('#ffffff', tiles, { roughness: 0.14, metalness: 0.06 }), 2.68, 0.04, 1.72, 0, 0.34, 0);
  // Chrome poolside entry ladder on back-right edge
  for (const x of [0.82, 1.18]) {
    tube(g, chrome, [[x, 0.34, -0.94], [x, 0.86, -0.94], [x, 0.92, -0.76], [x, 0.34, -0.72]], 0.018);
  }
  box(g, chrome, 0.36, 0.016, 0.07, 1.0, 0.44, -0.72, 0.005);
  // Pool ring & beach ball
  ring(g, porcelain('#e87858'), 0.28, 0.095, -0.52, 0.37, 0.14);
  ball(g, porcelain('#f4cb58'), 0.14, 0.14, 0.14, 0.34, 0.41, 0.32, 16);
}

function fountain(g, color) {
  const rock = stone(color, 'rock-sandstone'), pool = water('#6bc5d1');

  // Lower basin
  lathe(g, rock, [[0, 0], [0.56, 0], [0.62, 0.12], [0.62, 0.36], [0.54, 0.36], [0.52, 0.14], [0, 0.14]], 0, 0, 0, 32);
  ring(g, stone(shade(color, 0.04), 'rock-sandstone'), 0.58, 0.045, 0, 0.36, 0);
  disk(g, pool, 0.54, 0.02, 0, 0.3, 0);
  // Pedestal & upper bowl
  lathe(g, rock, [[0, 0.14], [0.18, 0.14], [0.13, 0.42], [0.11, 0.78], [0.36, 0.92], [0.38, 1.0], [0.32, 1.0], [0.28, 0.92], [0, 0.86]], 0,
    0, 0, 32);
  disk(g, pool, 0.32, 0.02, 0, 0.96, 0);
  // Finial & the water that runs from it
  lathe(g, rock, [[0, 0.92], [0.09, 0.92], [0.06, 1.15], [0.1, 1.24], [0.05, 1.34], [0, 1.38]], 0, 0, 0, 20);
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6, c = Math.cos(a), s = Math.sin(a);
    tube(g, pool, [[c * 0.04, 1.32, s * 0.04], [c * 0.16, 1.22, s * 0.16], [c * 0.25, 0.96, s * 0.25]], 0.012);
    tube(g, pool, [[c * 0.35, 0.96, s * 0.35], [c * 0.44, 0.74, s * 0.44], [c * 0.45, 0.3, s * 0.45]], 0.012);
  }
}

function pergola(g, color) {
  const rng = random(409);

  const cedar = wood(color), post = wood(color, true), base = stone('#a8a196');
  const w = 2.9, d = 2.5, h = 2.48;
  // 4 timber posts on concrete footings + angled knee braces
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const px = sx * (w / 2 - 0.12), pz = sz * (d / 2 - 0.12);

      box(g, base, 0.2, 0.12, 0.2, px, 0.06, pz, 0.012);
      box(g, post, 0.13, h - 0.14, 0.13, px, h / 2, pz, 0.012);
      rod(g, cedar, [px, h - 0.56, pz], [px - sx * 0.44, h - 0.16, pz], 0.038);
      rod(g, cedar, [px, h - 0.56, pz], [px, h - 0.16, pz - sz * 0.44], 0.038);
    }
  // Primary perimeter carrier beams
  for (const sz of [-1, 1]) box(g, cedar, w + 0.18, 0.15, 0.09, 0, h - 0.13, sz * (d / 2 - 0.12), 0.01);
  for (const sx of [-1, 1]) box(g, cedar, 0.09, 0.15, d + 0.18, sx * (w / 2 - 0.12), h - 0.13, 0, 0.01);
  // Overhead shade rafters
  for (let i = -4; i <= 4; i++) {
    box(g, cedar, 0.055, 0.12, d + 0.22, i * 0.34, h - 0.02, 0, 0.008);
  }
  // A climber up the back left post and over the rafters
  const vineGreens = ['#4b7a3d', '#628e48', '#3c6833', '#7ea150'];
  const bx = -(w / 2 - 0.12), bz = -(d / 2 - 0.12);
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const a = t * tau * 2.5;
    ball(g, vineGreens[i % 4], 0.085, 0.07, 0.085, bx + Math.cos(a) * 0.12, 0.25 + t * (h - 0.3), bz + Math.sin(a) * 0.12, 9);
  }
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    ball(g, vineGreens[i % 4], 0.11, 0.08, 0.11, bx + t * 1.9 + (rng() - 0.5) * 0.2, h + 0.06 + (rng() - 0.5) * 0.08,
      bz + Math.sin(t * 5) * 0.45 + 0.2, 9);
  }
}

function parkBench(g, color) {
  const slat = wood(color), cast = metal(iron);

  // Scrolled cast-iron side legs & armrests
  for (const s of [-1, 1]) {
    const x = s * 0.68;
    rod(g, cast, [x, 0, 0.24], [x, 0.62, 0.24], 0.024);
    rod(g, cast, [x, 0, -0.24], [x, 0.44, -0.2], 0.024);
    rod(g, cast, [x, 0.44, -0.2], [x, 0.86, -0.3], 0.024);
    tube(g, cast, [[x, 0.62, 0.25], [x, 0.65, 0.02], [x, 0.62, -0.24]], 0.024);
    rod(g, cast, [x, 0.42, 0.24], [x, 0.41, -0.2], 0.022);
    ring(g, cast, 0.065, 0.012, x, 0.52, 0, false).rotation.y = halfPi;
  }
  // Contoured seat & backrest wooden slats
  for (let i = 0; i < 4; i++) box(g, slat, 1.56, 0.03, 0.085, 0, 0.44, 0.2 - i * 0.125, 0.007);
  for (let i = 0; i < 3; i++) box(g, slat, 1.56, 0.09, 0.028, 0, 0.58 + i * 0.115, -0.22 - i * 0.03, 0.007).rotation.x = -0.2;
}

function gardenBed(g, color) {
  const rng = random(409);

  const cedar = wood(color), post = wood(shade(color, -0.08), true);

  // Raised cedar garden box with corner posts & trim lip
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      box(g, post, 0.08, 0.54, 0.08, sx * 0.74, 0.27, sz * 0.35, 0.01);
    }
  for (let i = 0; i < 3; i++) {
    const y = 0.16 + i * 0.145;
    for (const sz of [-1, 1]) box(g, cedar, 1.52, 0.135, 0.042, 0, y, sz * 0.35, 0.007);
    for (const sx of [-1, 1]) box(g, cedar, 0.042, 0.135, 0.72, sx * 0.74, y, 0, 0.007);
  }
  box(g, earth, 1.44, 0.06, 0.66, 0, 0.48, 0, 0.008);
  // Herbs, lettuces & two tomato plants on stakes
  const greens = ['#4b7a3c', '#639445', '#3d6933', '#7ea34c'];
  for (let i = 0; i < 18; i++) {
    const x = -0.6 + (i % 9) * 0.15 + (rng() - 0.5) * 0.03;
    const z = (i < 9 ? -0.17 : 0.16) + (rng() - 0.5) * 0.04;
    const h = 0.07 + rng() * 0.07;
    for (let p = 0; p < 3; p++) {
      const a = (p * tau) / 3 + i;
      ball(g, greens[(i + p) % 4], 0.075, h, 0.048, x + Math.cos(a) * 0.035, 0.52 + h * 0.4, z + Math.sin(a) * 0.035, 8).rotation.y = a;
    }
  }
  for (const x of [-0.36, 0.3]) {
    rod(g, wood('#9e7448'), [x, 0.48, -0.02], [x, 0.98, -0.02], 0.012);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.39, r = 0.07 + (k % 2) * 0.04;
      ball(g, greens[k % 4], 0.085, 0.058, 0.072, x + Math.cos(a) * r, 0.58 + k * 0.055, Math.sin(a) * r, 9);
    }
    for (const [dx, dy, dz] of [[0.08, 0.72, 0.07], [-0.07, 0.82, 0.06], [0.04, 0.65, -0.07], [-0.05, 0.69, 0.08]]) {
      ball(g, '#d84936', 0.031, 0.029, 0.031, x + dx, dy, dz, 10);
    }
  }
}

function flowerPlanter(g, color) {
  const rng = random(409);

  box(g, porcelain(color), 1.14, 0.34, 0.42, 0, 0.17, 0, 0.024);
  box(g, shade(color, 0.04), 1.18, 0.05, 0.46, 0, 0.355, 0, 0.016);
  box(g, earth, 1.06, 0.04, 0.35, 0, 0.34, 0);
  // Leaves & flowers
  const greens = ['#4b7a3d', '#628e48', '#3c6833'];
  const blooms = ['#9d7cc4', '#eab949', '#df7658', '#fff8eb', '#e0899c'];
  for (let i = 0; i < 18; i++) {
    const x = -0.46 + (i / 17) * 0.92, z = (rng() - 0.5) * 0.22;
    ball(g, thicket(greens[i % 3], { id: 'boxwood-hedge', scale: 0.7 }), 0.09, 0.085, 0.09, x, 0.42 + rng() * 0.05, z, 9);
    for (let b = 0; b < 2; b++) {
      ball(g, blooms[(i + b) % 5], 0.038, 0.042, 0.038, x + (rng() - 0.5) * 0.08, 0.5 + rng() * 0.1, z + (rng() - 0.5) * 0.08, 8);
    }
  }
}

function gardenTree(g, color) {
  const bark = { ...wood('#6f4a30', true), photo: 'oak-bark' };
  const greens = [color, shade(color, 0.06), shade(color, -0.07), '#7ca24e'].map((c) => thicket(c, 'laurel-hedge'));

  // Flared root trunk + 3 main spreading canopy limbs
  cylinder(g, bark, 0.11, 1.38, 0, 0.68, 0, 0.19, 14);
  for (let i = 0; i < 4; i++) {
    const a = i * halfPi + 0.35;
    rod(g, bark, [0, 1.15, 0], [Math.cos(a) * 0.48, 1.72, Math.sin(a) * 0.48], 0.068, 0.036, 10);
  }
  const clusters = [[0, 2.16, 0, 0.62, 0.5], [-0.56, 1.86, 0.34, 0.46, 0.38], [0.56, 1.9, 0.3, 0.48, 0.4], [0.06, 1.92, -0.54, 0.5, 0.42],
    [-0.48, 1.76, -0.4, 0.44, 0.36], [0.48, 1.74, -0.38, 0.42, 0.34], [0, 1.76, 0.56, 0.44, 0.36], [-0.26, 2.38, -0.12, 0.42, 0.34], [0.28,
    2.36, 0.16, 0.4, 0.32], [-0.68, 2.08, -0.06, 0.36, 0.3], [0.66, 2.1, -0.04, 0.38, 0.31], [0, 2.52, 0.02, 0.34, 0.28], [-0.28, 1.98,
    0.56, 0.34, 0.28], [0.32, 2.02, -0.5, 0.36, 0.3]];
  clusters.forEach(([x, y, z, rx, ry], i) => {
    ball(g, greens[i % 4], rx, ry, rx * 0.94, x, y, z, 16);
  });
}

function cypressPine(g, color) {
  const bark = { ...wood('#6b462d', true), photo: 'cedar-bark' };
  const greens = [color, shade(color, 0.05), shade(color, -0.06)].map((c) => thicket(c));

  cylinder(g, bark, 0.072, 0.72, 0, 0.36, 0, 0.1, 12);
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const r = 0.46 * (1 - t * 0.66), y = 0.72 + i * 0.34;
    cylinder(g, greens[i % 3], r * 0.46, 0.48, 0, y, 0, r, 16);
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6 + i * 0.5;
      ball(g, greens[(i + j) % 3], r * 0.42, 0.16, r * 0.42, Math.cos(a) * r * 0.54, y - 0.12, Math.sin(a) * r * 0.54, 10);
    }
  }
  ball(g, greens[1], 0.13, 0.22, 0.13, 0, 2.48, 0, 12);
}

function hedge(g, color) {
  const rng = random(409);

  const greens = [color, shade(color, 0.05), shade(color, -0.06), '#6b9448'].map((c) => thicket(c));

  box(g, thicket(shade(color, -0.08)), 1.5, 0.94, 0.44, 0, 0.5, 0, 0.16);
  for (let i = 0; i < 34; i++) {
    const x = (rng() - 0.5) * 1.44;
    const y = 0.22 + rng() * 0.74;
    const z = (rng() - 0.5) * 0.36;
    const r = 0.12 + rng() * 0.07;
    ball(g, greens[i % 4], r, r * 0.88, r, x, y, z, 10);
  }
  // Blossoms
  for (let i = 0; i < 10; i++) {
    ball(g, '#fff6df', 0.022, 0.022, 0.022, (rng() - 0.5) * 1.38, 0.5 + rng() * 0.52, 0.25, 7);
  }
}

function steppingStones(g, color) {
  const tones = [color, shade(color, -0.05), shade(color, 0.04), '#c8bfb0'].map((c) => stone(c, 'rock-sandstone'));
  const stones = [[-0.74, -0.12, 0.25, 0.19, 0.2], [-0.42, 0.18, 0.22, 0.18, -0.3], [-0.16, -0.16, 0.27, 0.2, 0.12], [0.14, 0.14, 0.24,
    0.19, -0.18], [0.44, -0.14, 0.26, 0.2, 0.28], [0.74, 0.16, 0.22, 0.17, -0.15]];
  stones.forEach(([x, z, rx, rz, rot], i) => {
    const s = group(g, x, 0.018, z);
    s.rotation.y = rot;
    const slab = cylinder(s, tones[i % 4], rx, 0.034, 0, 0, 0, rx * 1.04, 7);
    slab.scale.z = rz / rx;
    // Tiny tufts of grass around edges
    for (const side of [-1, 1]) {
      ball(s, '#5e8b44', 0.036, 0.03, 0.036, side * rx * 0.88, 0.005, rz * 0.7, 8);
    }
  });
}

function mailbox(g, color) {
  const boxMat = porcelain(color), cedar = wood('#b37c4b', true);

  // Wooden planter base collar + cedar post + knee bracket
  box(g, wood('#c08955'), 0.36, 0.2, 0.36, 0, 0.1, 0, 0.016);
  box(g, earth, 0.3, 0.04, 0.3, 0, 0.19, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    ball(g, '#5a8844', 0.055, 0.045, 0.055, Math.cos(a) * 0.11, 0.22, Math.sin(a) * 0.11, 8);
  }
  box(g, cedar, 0.1, 1.06, 0.1, 0, 0.54, -0.04, 0.01);
  rod(g, cedar, [0, 0.74, -0.04], [0, 1.04, 0.16], 0.032);
  box(g, cedar, 0.14, 0.04, 0.44, 0, 1.04, 0.02, 0.008);
  // Vaulted mailbox body + red mail flag
  box(g, boxMat, 0.24, 0.14, 0.48, 0, 1.13, 0.02, 0.01);
  cylinder(g, boxMat, 0.12, 0.48, 0, 1.19, 0.02, 0.12, 20).rotation.x = halfPi;
  box(g, iron, 0.045, 0.026, 0.03, 0, 1.17, 0.27, 0.008);
  // Raised red flag on right side
  rod(g, '#d24c38', [0.13, 1.14, 0.06], [0.13, 1.29, 0.06], 0.008);
  box(g, '#d24c38', 0.012, 0.055, 0.072, 0.13, 1.27, 0.095, 0.004);
}

function doghouse(g, color) {
  const walls = wood(color), roof = wood('#6f4933'), trim = '#f6efe0';

  // Timber floor deck & walls
  box(g, wood('#a06d42'), 0.92, 0.07, 1.1, 0, 0.035, 0, 0.014);
  box(g, walls, 0.82, 0.62, 0.96, 0, 0.38, -0.02, 0.014);
  // Dark arched doorway
  box(g, '#2e2219', 0.34, 0.36, 0.05, 0, 0.25, 0.45, 0.01);
  cylinder(g, '#2e2219', 0.17, 0.05, 0, 0.43, 0.45).rotation.x = halfPi;
  // Cream corner trim + bone nameplate above door
  for (const s of [-1, 1]) box(g, trim, 0.046, 0.62, 0.046, s * 0.4, 0.38, 0.45, 0.008);
  box(g, trim, 0.18, 0.055, 0.024, 0, 0.66, 0.475, 0.012);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) ball(g, trim, 0.022, 0.022, 0.016, sx * 0.09, 0.66 + sy * 0.02, 0.478, 8);
  // Pitched shingled gable roof + ridge beam
  for (const s of [-1, 1]) {
    const slope = group(g, s * 0.28, 0.85, -0.02);
    slope.rotation.z = -s * 0.68;
    box(slope, roof, 0.68, 0.062, 1.14, 0, 0, 0, 0.014);
  }
  box(g, trim, 0.08, 0.07, 1.16, 0, 1.05, -0.02, 0.012);
  // Water bowl in front
  cylinder(g, metal('#a4a7a7'), 0.095, 0.058, 0.3, 0.03, 0.54, 0.11);
  cylinder(g, '#66bed0', 0.082, 0.008, 0.3, 0.055, 0.54);
}

function bicycle(g, color) {
  const frame = porcelain(color), tire = '#2f3133', chrome = metal('#b8bcbd'), leather = '#885332';

  // Front & rear spoked wheels
  for (const wx of [-0.52, 0.52]) {
    ring(g, tire, 0.31, 0.032, wx, 0.34, 0, false);
    ring(g, chrome, 0.275, 0.01, wx, 0.34, 0, false);
    cylinder(g, chrome, 0.022, 0.06, wx, 0.34, 0).rotation.x = halfPi;
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      rod(g, chrome, [wx, 0.34, 0], [wx + Math.cos(a) * 0.27, 0.34 + Math.sin(a) * 0.27, 0], 0.0035, 0.0035, 5);
    }
  }
  // Step-through cruiser tubular frame
  rod(g, frame, [-0.52, 0.34, 0], [-0.14, 0.74, 0], 0.016);
  rod(g, frame, [-0.52, 0.34, 0], [-0.06, 0.36, 0], 0.015);
  rod(g, frame, [-0.06, 0.36, 0], [-0.16, 0.8, 0], 0.018);
  rod(g, frame, [-0.06, 0.36, 0], [0.36, 0.76, 0], 0.018);
  rod(g, frame, [-0.14, 0.68, 0], [0.34, 0.72, 0], 0.014);
  rod(g, frame, [0.52, 0.34, 0], [0.32, 0.94, 0], 0.017);
  // Chainring, kickstand & brown leather saddle
  cylinder(g, chrome, 0.075, 0.016, -0.06, 0.36, 0.03).rotation.x = halfPi;
  rod(g, iron, [-0.06, 0.36, -0.02], [-0.16, 0, -0.18], 0.01);
  box(g, leather, 0.22, 0.052, 0.14, -0.19, 0.84, 0, 0.025);
  // Handlebars & a basket of flowers
  tube(g, chrome, [[0.22, 0.94, -0.24], [0.32, 0.98, -0.12], [0.32, 0.98, 0], [0.32, 0.98, 0.12], [0.22, 0.94, 0.24]], 0.012);
  box(g, { ...cloth('#cfa36f'), photo: 'basket' }, 0.24, 0.2, 0.32, 0.52, 0.81, 0, 0.026);
  for (const [z, col] of [[-0.08, '#e8b94c'], [0, '#df785a'], [0.08, '#fff5e0']]) {
    ball(g, '#5b8a44', 0.055, 0.05, 0.055, 0.52, 0.92, z, 8);
    ball(g, col, 0.036, 0.036, 0.036, 0.53, 0.97, z, 8);
  }
}

function birdbath(g, color) {
  lathe(g, stone(color, 'rock-sandstone'), [[0, 0], [0.22, 0], [0.2, 0.07], [0.12, 0.15], [0.085, 0.42], [0.095, 0.74], [0.14, 0.8], [0.3, 0.88], [0.31, 0.94],
    [0.27, 0.94], [0.24, 0.88], [0, 0.86]], 0, 0, 0, 32);
  disk(g, water('#6ec7d4'), 0.255, 0.016, 0, 0.91, 0);
  // Two birds on the rim
  for (const [x, z, rot, col] of [[0.26, 0.08, -2.4, '#6b98b8'], [-0.22, -0.16, 0.6, '#d97a54']]) {
    const bird = group(g, x, 0.96, z);
    bird.rotation.y = rot;
    ball(bird, col, 0.038, 0.03, 0.05, 0, 0, 0, 12);
    ball(bird, col, 0.024, 0.024, 0.024, 0, 0.028, 0.038, 10);
    rod(bird, '#e2a840', [0, 0.026, 0.055], [0, 0.022, 0.082], 0.007, 0.002, 6);
  }
}

function swingChair(g, color) {
  const stand = metal(iron), wicker = wood(color), pad = cloth('#f4ebd9');

  // Ring on the ground & the curved arm
  ring(g, stand, 0.48, 0.026, 0, 0.026, 0);
  rod(g, stand, [-0.48, 0.026, 0], [0.48, 0.026, 0], 0.02);
  tube(g, stand, [[0, 0.03, -0.47], [0, 0.55, -0.52], [0, 1.38, -0.48], [0, 1.88, -0.2], [0, 1.93, 0.06]], 0.028);
  // Steel suspension chain
  rod(g, metal('#9d9f9f'), [0, 1.91, 0.06], [0, 1.66, 0.06], 0.012);
  // Woven wicker egg cocoon shell
  const egg = group(g, 0, 1.06, 0.06);
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.26;
    tube(egg, wicker, [[0, 0.58, 0], [Math.sin(a) * 0.46, 0.28, -Math.cos(a) * 0.36], [Math.sin(a) * 0.48, -0.26, -Math.cos(a) * 0.38], [0,
      -0.52, 0.02]], 0.018);
  }
  ring(egg, wicker, 0.46, 0.024, 0, 0.02, 0.12, false).scale.y = 1.24;
  // Cushions
  cushion(egg, pad, 0.66, 0.16, 0.58, 0, -0.34, 0.02, 0.08, 0.028);
  cushion(egg, pad, 0.64, 0.52, 0.18, 0, 0.02, -0.24, 0.085, 0.028).rotation.x = -0.14;
  pillow(egg, '#cf6f4a', -0.14, -0.06, -0.02, 0.34, 0.34, 0.18);
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  patioSofa: { color: '#ebe2cf', make: patioSofa }, adirondack: { color: '#6d8d81', make: adirondack },
  sunLounger: { color: '#e6d8c0', make: sunLounger }, patioTable: { color: '#b57b4a', make: patioTable },
  umbrella: { color: '#e8dcc4', make: umbrella }, picnicTable: { color: '#b87d4b', make: picnicTable },
  hammock: { color: '#d4875e', make: hammock }, bbqGrill: { color: '#3a3d3f', make: bbqGrill },
  firePit: { color: '#8d867b', make: firePit }, hotTub: { color: '#b27446', make: hotTub },
  plungePool: { color: '#62b6c8', make: plungePool }, fountain: { color: '#c8c0b2', make: fountain },
  pergola: { color: '#ad7446', make: pergola }, parkBench: { color: '#a66f44', make: parkBench },
  gardenBed: { color: '#b67d4c', make: gardenBed }, flowerPlanter: { color: '#c57754', make: flowerPlanter },
  gardenTree: { color: '#5c8a47', make: gardenTree }, cypressPine: { color: '#487344', make: cypressPine },
  hedge: { color: '#507b42', make: hedge }, steppingStones: { color: '#b8b0a3', make: steppingStones },
  mailbox: { color: '#537366', make: mailbox }, doghouse: { color: '#be8455', make: doghouse },
  bicycle: { color: '#79a89a', make: bicycle }, birdbath: { color: '#cbc3b4', make: birdbath },
  swingChair: { color: '#c79764', make: swingChair },
});
