/*
 * Furniture: what stands on shelves and hangs on walls.
 * After the "Roomly" collection.
 */
import * as THREE from 'three';
import { ball, bookRow, bookStack, box, brass, cloth, cream, cylinder, disk, flame, group, halfPi, iron, lathe, mesh,
  metal, pieces, plain, porcelain, pothos, ring, rod, shade, tau, texture, tone, tube, wood } from './kit.mjs';

function mug(g, color) {
  const mat = porcelain(color);
  lathe(g, mat, [[0, 0], [0.046, 0], [0.053, 0.012], [0.058, 0.105], [0.051, 0.105], [0.05, 0.076]]);
  ring(g, mat, 0.054, 0.004, 0, 0.105, 0);
  ring(g, mat, 0.031, 0.009, 0.067, 0.059, 0, false);
  cylinder(g, '#47291c', 0.051, 0.005, 0, 0.087, 0);
}

function shelf(g, color) {
  box(g, wood(color), 1.48, 0.065, 0.28, 0, 0.037, 0.14, 0.012);
  for (const x of [-0.43, 0.43]) box(g, iron, 0.055, 0.22, 0.041, x, 0.127, 0.036);
  bookRow(group(g, -0.31, 0.07, 0.16), '#6a8c7d');
  bookStack(group(g, 0.165, 0.07, 0.14), '#ae603e');
  pothos(group(g, 0.51, 0.07, 0.131), '#d89b70');
}

function mirror(g, color, round) {
  const frame = metal(color);
  const silver = tone('#b7c9ca', null, { roughness: 0.13, metalness: 0.04 });
  if (round) {
    cylinder(g, frame, 0.43, 0.042, 0, 0.43, 0.026, 0.43, 64).rotation.x = halfPi;
    cylinder(g, silver, 0.411, 0.014, 0, 0.43, 0.048, 0.411, 64).rotation.x = halfPi;
    ring(g, frame, 0.416, 0.014, 0, 0.43, 0.054, false);
  } else {
    for (const inset of [0, 0.025]) {
      const s = new THREE.Shape();
      s.moveTo(-0.4 + inset, inset);
      s.lineTo(0.4 - inset, inset);
      s.lineTo(0.4 - inset, 1.32);
      s.absarc(0, 1.32, 0.4 - inset, 0, Math.PI, false);
      s.closePath();
      mesh(g, inset ? silver : frame, new THREE.ExtrudeGeometry(s, { depth: inset ? 0.01 : 0.047, bevelEnabled: false }), 0, 0,
        inset ? 0.052 : 0.006);
    }
  }
  for (let i = 0; i < 2; i++) {
    box(g, '#dce8e5', 0.033 + 0.032 * i, 0.465, 0.002, -0.11 + i * 0.089, round ? 0.51 : 1.14, round ? 0.056 : 0.063).rotation.z = -0.57;
  }
}

function speaker(g, color) {
  const cab = wood(color, true), face = '#2c2d30', gold = metal(brass);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      rod(g, iron, [sx * 0.16, 0, sz * 0.14], [sx * 0.13, 0.12, sz * 0.12], 0.014);
    }
  box(g, cab, 0.38, 0.86, 0.34, 0, 0.55, 0, 0.018);
  box(g, face, 0.32, 0.78, 0.02, 0, 0.55, 0.165, 0.01);
  // Tweeter + twin woofers with brass rings
  for (const [y, r] of [[0.81, 0.052], [0.59, 0.105], [0.34, 0.105]]) {
    cylinder(g, '#1e2022', r, 0.016, 0, y, 0.174).rotation.x = halfPi;
    ring(g, gold, r, 0.008, 0, y, 0.18, false);
    ball(g, '#4b4d50', r * 0.36, r * 0.36, r * 0.2, 0, y, 0.178, 14);
  }
}

function firewoodRack(g, color) {
  const frame = metal(color);
  // U-shaped matte iron firewood cradle
  for (const s of [-1, 1]) {
    tube(g, frame, [[-0.26, 0.64, s * 0.14], [-0.26, 0.08, s * 0.14], [0.26, 0.08, s * 0.14], [0.26, 0.64, s * 0.14]], 0.016);
    rod(g, frame, [-0.22, 0, s * 0.14], [-0.22, 0.08, s * 0.14], 0.015);
    rod(g, frame, [0.22, 0, s * 0.14], [0.22, 0.08, s * 0.14], 0.015);
  }
  for (const sx of [-1, 1]) rod(g, frame, [sx * 0.26, 0.63, -0.14], [sx * 0.26, 0.63, 0.14], 0.015);
  // Stacked firewood logs with bright split wood ends
  const bark = { ...wood('#6b472d'), photo: { id: 'oak-bark', turn: 90 } }, cut = '#ead4b0';
  const coords = [[-0.15, 0.16], [0, 0.16], [0.15, 0.16], [-0.12, 0.29], [0.03, 0.29], [0.16, 0.29], [-0.14, 0.42], [0.01, 0.42], [0.14,
    0.42], [-0.06, 0.54], [0.08, 0.54]];
  for (const [x, y] of coords) {
    cylinder(g, bark, 0.062, 0.37, x, y, 0, 0.06, 12).rotation.x = halfPi;
    cylinder(g, cut, 0.054, 0.376, x, y, 0, 0.054, 12).rotation.x = halfPi;
  }
}

function alarmClock(g, color) {
  const gold = metal(brass), body = porcelain(color);

  for (const s of [-1, 1]) {
    rod(g, gold, [s * 0.042, 0.005, 0], [s * 0.026, 0.035, 0], 0.008);
    const bell = group(g, s * 0.048, 0.148, 0);
    bell.rotation.z = -s * 0.55;
    ball(bell, gold, 0.028, 0.018, 0.028, 0, 0, 0, 14);
  }
  rod(g, gold, [0, 0.14, 0], [0, 0.17, 0], 0.004);
  ball(g, gold, 0.009, 0.009, 0.009, 0, 0.172, 0);
  cylinder(g, body, 0.064, 0.052, 0, 0.086, 0).rotation.x = halfPi;
  cylinder(g, cream, 0.054, 0.012, 0, 0.086, 0.025).rotation.x = halfPi;
  rod(g, iron, [0, 0.086, 0.033], [0.032, 0.105, 0.033], 0.003);
  rod(g, iron, [0, 0.086, 0.034], [-0.02, 0.108, 0.034], 0.004);
  ball(g, gold, 0.006, 0.006, 0.006, 0, 0.086, 0.035);
}

function towelRail(g, color) {
  for (const x of [-0.389, 0.389]) cylinder(g, iron, 0.023, 0.135, x, 0.73, 0.068).rotation.x = halfPi;
  rod(g, iron, [-0.434, 0.732, 0.125], [0.434, 0.732, 0.125], 0.017);
  for (const i of [-1, 1]) {
    box(g, cloth(i < 0 ? color : shade(color, 0.095)), 0.327, 0.759, 0.093, i * 0.175, 0.38, 0.126, 0.045);
    for (const y of [0.072, 0.093]) box(g, '#f5ecdb', 0.32, 0.008, 0.006, i * 0.175, y, 0.174);
  }
}

function wovenBasket(g, color) {
  const straw = (c) => tone(c, null, { photo: 'basket' });
  cylinder(g, straw(color), 0.24, 0.532, 0, 0.27, 0, 0.218);
  // Coils, four of them pale
  for (const [from, to, c] of [[0, 11, color], [11, 15, '#f3e6cb'], [15, 21, color]]) {
    if (plain()) lathe(g, straw(c), Array.from({ length: (to - from) * 2 + 1 }, (_, i) => [0.221 + 0.00067 * (from * 2 + i) + (i % 2) * 0.014,
      0.0065 + (from + i / 2) * 0.027]), 0, 0, 0, 48);
    else for (let i = from; i < to; i++) ring(g, straw(c), 0.22 + 0.00135 * i, 0.017, 0, 0.02 + i * 0.027, 0);
  }
  disk(g, shade(color, -0.052), 0.266, 0.049, 0, 0.58, 0);
  tube(g, color, [[-0.049, 0.601, 0], [0, 0.638, 0], [0.049, 0.601, 0]], 0.013);
}

function spaTray(g, color) {
  const tray = porcelain(color), gold = metal(brass);
  box(g, tray, 0.3, 0.018, 0.19, 0, 0.01, 0, 0.009);
  // Pump bottle
  cylinder(g, porcelain('#799386'), 0.034, 0.118, -0.08, 0.078, -0.01);
  cylinder(g, gold, 0.012, 0.034, -0.08, 0.15, -0.01);
  rod(g, gold, [-0.08, 0.164, -0.01], [-0.045, 0.162, 0.025], 0.005);
  // Amber bottle + rolled hand towel + stone soap bar
  cylinder(g, porcelain('#a76335'), 0.026, 0.092, -0.005, 0.065, -0.025);
  cylinder(g, iron, 0.014, 0.018, -0.005, 0.118, -0.025);
  cylinder(g, cloth('#f5ebd9'), 0.034, 0.11, 0.085, 0.052, 0.01).rotation.x = halfPi;
  box(g, '#eed8be', 0.066, 0.022, 0.046, 0.01, 0.03, 0.048, 0.009);
}

function pinboard(g, color) {
  const frame = wood('#b37c4d'), cork = { ...cloth(color), photo: 'cork' };
  box(g, frame, 1.18, 0.84, 0.042, 0, 0.42, 0.022, 0.008);
  box(g, cork, 1.1, 0.76, 0.02, 0, 0.42, 0.036, 0.004);
  // Pinned cards & notes
  const notes = [[-0.32, 0.54, 0.26, 0.3, 0.05, '#fffaf0'], [-0.02, 0.58, 0.22, 0.22, -0.06, '#f6db96'], [0.26, 0.54, 0.28, 0.32, 0.04,
    '#e9f0e8'], [-0.28, 0.22, 0.2, 0.18, -0.08, '#f0b89e'], [0.02, 0.25, 0.24, 0.26, 0.03, '#fff9ee'], [0.32, 0.2, 0.18, 0.18, -0.05,
    '#b6cdd4']];
  for (const [x, y, w, h, rot, col] of notes) {
    const card = group(g, x, y, 0.05);
    card.rotation.z = rot;
    box(card, col, w, h, 0.005, 0, 0, 0);
    ball(card, metal(brass), 0.009, 0.009, 0.009, 0, h / 2 - 0.022, 0.006, 8);
  }
}

function globe(g, color) {
  const gold = metal(brass), base = wood('#8b5938');
  disk(g, base, 0.088, 0.026, 0, 0.014, 0);
  cylinder(g, gold, 0.012, 0.072, 0, 0.062, 0);
  const earthTex = texture(`globe-${color}`, 512, 256, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#e7d5b2';
    const blobs = [[110, 82, 58, 34], [148, 168, 32, 48], [268, 76, 52, 28], [285, 146, 42, 46], [385, 92, 74, 38], [418, 184, 34, 24]];
    for (const [x, y, rx, ry] of blobs) {
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0.2, 0, tau);
      c.fill();
    }
    c.strokeStyle = 'rgba(255,248,230,.3)';
    c.lineWidth = 2;
    for (let y = 32; y < 256; y += 32) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(512, y);
      c.stroke();
    }
    for (let x = 0; x < 512; x += 42) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 256);
      c.stroke();
    }
  }, true);
  const tilt = group(g, 0, 0.232, 0);
  tilt.rotation.z = -0.38;
  ball(tilt, tone('#ffffff', earthTex, { roughness: 0.55 }), 0.125, 0.125, 0.125, 0, 0, 0, 28, 20);
  // Brass meridian & axis
  ring(tilt, gold, 0.144, 0.007, 0, 0, 0, false, 36, Math.PI).rotation.z = -halfPi;
  cylinder(tilt, gold, 0.005, 0.29, 0, 0, 0);
}

function wallClock(g, color) {
  cylinder(g, wood(color), 0.285, 0.073, 0, 0.285, 0.036).rotation.x = halfPi;
  cylinder(g, cream, 0.267, 0.021, 0, 0.285, 0.073).rotation.x = halfPi;
  for (let i = 0; i < 12; i++) {
    const tick = group(g, 0, 0.285);
    tick.rotation.z = (i * tau) / 12;
    box(tick, iron, 0.014, 0.041, 0.01, 0, 0.224, 0.09);
  }
  rod(g, iron, [0, 0.285, 0.092], [0.155, 0.372, 0.092], 0.008);
  rod(g, iron, [0, 0.285, 0.094], [-0.092, 0.351, 0.094], 0.012);
  ball(g, brass, 0.021, 0.021, 0.021, 0, 0.285, 0.096);
}

function candles(g, color) {
  for (const [x, z, h] of [[-0.064, -0.041, 0.185], [0.051, -0.046, 0.15], [0, 0.063, 0.108]]) {
    cylinder(g, porcelain(color), 0.056, h, x, h / 2, z);
    cylinder(g, cream, 0.045, 0.004, x, h, z);
    ball(g, flame('#ffcc66'), 0.009, 0.024, 0.009, x, h + 0.022, z);
  }
}

function recordPlayer(g, color) {
  box(g, wood(color), 0.49, 0.092, 0.35, 0, 0.051, 0, 0.014);
  cylinder(g, '#232326', 0.154, 0.026, -0.052, 0.109, 0, 0.154, 48);
  cylinder(g, '#d39951', 0.043, 0.005, -0.052, 0.124, 0);
  cylinder(g, iron, 0.032, 0.059, 0.173, 0.11, -0.104);
  rod(g, metal('#dbd5bf'), [0.173, 0.142, -0.104], [0.186, 0.142, 0.095], 0.007);
  box(g, iron, 0.024, 0.02, 0.05, 0.183, 0.14, 0.115);
}

function ceramicLoop(g, color) {
  const clay = porcelain(color);
  box(g, wood('#8e5c3b'), 0.16, 0.036, 0.13, 0, 0.018, 0, 0.008);
  // Two loops that interlock
  tube(g, clay, [[-0.052, 0.036, -0.01], [-0.065, 0.17, -0.015], [0, 0.31, 0], [0.068, 0.19, 0.015], [0.05, 0.036, 0.01]], 0.024);
  ring(g, porcelain(shade(color, -0.05)), 0.064, 0.018, 0.012, 0.165, 0.012, false).rotation.y = 0.45;
}

function tableFrames(g, color) {
  const gold = metal(color), oak = wood('#b37c4c');
  const f1 = group(g, -0.072, 0.112, -0.005);
  f1.rotation.set(-0.18, 0.16, 0);
  box(f1, oak, 0.148, 0.21, 0.018, 0, 0, 0, 0.004);
  box(f1, '#fff8ea', 0.122, 0.182, 0.008, 0, 0, 0.008);
  box(f1, '#c8734d', 0.082, 0.105, 0.004, 0, 0.01, 0.012);
  const f2 = group(g, 0.085, 0.088, 0.022);
  f2.rotation.set(-0.18, -0.22, 0);
  box(f2, gold, 0.125, 0.165, 0.016, 0, 0, 0, 0.004);
  box(f2, '#fff8ea', 0.104, 0.142, 0.008, 0, 0, 0.007);
  box(f2, '#6c8d7d', 0.072, 0.085, 0.004, 0, 0.005, 0.011);
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  bookStack: { color: '#8c624b', make: bookStack }, speaker: { color: '#8d5b3a', make: speaker },
  firewoodRack: { color: '#3a3734', make: firewoodRack },
  mirror: { color: '#96623b', make: (g, color) => mirror(g, color, false) },
  alarmClock: { color: '#6e8c7e', make: alarmClock }, mug: { color: '#f7e9d1', make: mug },
  roundMirror: { color: '#c9a067', make: (g, color) => mirror(g, color, true) },
  towelRail: { color: '#94afae', make: towelRail }, wovenBasket: { color: '#c78e58', make: wovenBasket },
  spaTray: { color: '#e8dfd2', make: spaTray }, pinboard: { color: '#c89b6d', make: pinboard },
  globe: { color: '#6e969e', make: globe }, wallClock: { color: '#925838', make: wallClock },
  floatingShelf: { color: '#c68e5d', make: shelf }, candles: { color: '#f4d8a9', make: candles },
  recordPlayer: { color: '#af6a3b', make: recordPlayer }, bookRow: { color: '#73968a', make: bookRow },
  ceramicLoop: { color: '#eadcc6', make: ceramicLoop }, tableFrames: { color: '#b88854', make: tableFrames },
});
