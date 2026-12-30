/*
 * Furniture: music, games, exercise, pets and painting.
 * After the "Roomly" collection.
 */
import { ball, box, brass, cloth, cream, cushion, cylinder, disk, glass, glow, group, halfPi, iron, legs, metal,
  pieces, plane, porcelain, ring, rod, shade, tau, texture, tone, tube, wood } from './kit.mjs';

function easel(g, color) {
  const m = wood(color, true);

  rod(g, m, [-0.32, 0, 0.28], [0, 1.72, -0.04], 0.022);
  rod(g, m, [0.32, 0, 0.28], [0, 1.72, -0.04], 0.022);
  rod(g, m, [0, 0, -0.38], [0, 1.68, -0.04], 0.022);
  rod(g, m, [0, 0.38, 0.21], [0, 1.66, -0.04], 0.02);
  // Horizontal canvas shelf ledge
  box(g, wood(color), 0.74, 0.036, 0.1, 0, 0.78, 0.18, 0.008);
  // Painted canvas leaning on easel
  const art = texture('easel-painting', 384, 480, (c) => {
    c.fillStyle = '#f5e8cf';
    c.fillRect(0, 0, 384, 480);
    c.fillStyle = '#9ac0cc';
    c.fillRect(0, 0, 384, 210);
    c.fillStyle = '#e79e5e';
    c.beginPath();
    c.arc(260, 118, 52, 0, tau);
    c.fill();
    c.fillStyle = '#6e9468';
    c.beginPath();
    c.moveTo(0, 290);
    c.quadraticCurveTo(140, 180, 384, 250);
    c.lineTo(384, 480);
    c.lineTo(0, 480);
    c.fill();
    c.fillStyle = '#476a4b';
    c.beginPath();
    c.moveTo(0, 360);
    c.quadraticCurveTo(220, 260, 384, 340);
    c.lineTo(384, 480);
    c.lineTo(0, 480);
    c.fill();
  }, true);
  const canvas = group(g, 0, 1.18, 0.1);
  canvas.rotation.x = -0.19;
  box(canvas, '#f4ebd9', 0.64, 0.78, 0.032, 0, 0, 0);
  plane(canvas, tone('#ffffff', art), 0.62, 0.76, 0, 0, 0.018);
  // Brush cup & palette dots on ledge
  cylinder(g, porcelain('#f0e5d2'), 0.028, 0.078, 0.26, 0.835, 0.19);
  rod(g, '#b85e3c', [0.26, 0.83, 0.19], [0.29, 0.95, 0.21], 0.005);
  rod(g, '#4f7a68', [0.25, 0.83, 0.19], [0.23, 0.94, 0.18], 0.005);
}

function piano(g, color) {
  const cab = wood(color), upright = wood(color, true), gold = metal(brass);

  // Main upright body
  box(g, upright, 1.48, 1.22, 0.36, 0, 0.61, -0.14, 0.016);
  box(g, cab, 1.52, 0.055, 0.41, 0, 1.215, -0.13, 0.012);
  // Keybed shelf + curved front support columns
  box(g, cab, 1.48, 0.12, 0.34, 0, 0.72, 0.12, 0.014);
  for (const s of [-1, 1]) {
    box(g, upright, 0.075, 0.74, 0.28, s * 0.69, 0.37, 0.09, 0.014);
    cylinder(g, upright, 0.034, 0.66, s * 0.66, 0.34, 0.23, 0.026);
  }
  // White & black keys across keyboard
  box(g, '#fffbf2', 1.28, 0.036, 0.18, 0, 0.785, 0.175, 0.004);
  for (let i = 0; i < 26; i++) {
    if ([2, 6, 9, 13, 16, 20, 23].includes(i)) continue;
    box(g, '#232325', 0.022, 0.026, 0.11, -0.6 + i * 0.048, 0.808, 0.135, 0.003);
  }
  // Sheet music pages resting on music desk
  box(g, cab, 0.68, 0.024, 0.06, 0, 0.86, 0.06, 0.004);
  const page = group(g, 0, 0.99, 0.055);
  page.rotation.x = -0.16;
  box(page, '#fff9ec', 0.46, 0.28, 0.008);
  for (let y = -0.09; y <= 0.09; y += 0.045) box(page, '#645c53', 0.38, 0.005, 0.002, 0, y, 0.006);
  // Three brass pedals at bottom
  for (const x of [-0.1, 0, 0.1]) box(g, gold, 0.032, 0.022, 0.1, x, 0.065, 0.08, 0.008);
  // Small matching padded piano bench tucked slightly forward
  const bench = group(g, 0, 0, 0.54);
  legs(bench, upright, 0.68, 0.45, 0.3, 0.024, 0.015);
  box(bench, cab, 0.76, 0.07, 0.36, 0, 0.44, 0, 0.012);
  cushion(bench, cloth('#3a332e'), 0.74, 0.075, 0.35, 0, 0.495, 0, 0.035, 0.012);
}

function guitar(g, color) {
  const top = wood(color), back = wood(shade(color, -0.14)), neck = wood('#6b4228', true);

  // Matte iron A-frame guitar stand
  for (const s of [-1, 1]) {
    rod(g, iron, [s * 0.21, 0, 0.14], [s * 0.09, 0.54, -0.04], 0.012);
    rod(g, iron, [s * 0.21, 0, -0.18], [s * 0.09, 0.54, -0.04], 0.012);
    rod(g, iron, [s * 0.18, 0.12, 0.08], [s * 0.18, 0.12, 0.22], 0.012);
  }
  rod(g, iron, [-0.09, 0.54, -0.04], [0.09, 0.54, -0.04], 0.012);
  // Guitar leaning gently back on stand
  const body = group(g, 0, 0.14, 0.11);
  body.rotation.x = -0.22;
  // Figure-eight acoustic body (lower + upper bout)
  cylinder(body, back, 0.19, 0.095, 0, 0.19, 0, 0.19, 32).rotation.x = halfPi;
  cylinder(body, back, 0.145, 0.095, 0, 0.42, 0, 0.145, 32).rotation.x = halfPi;
  box(body, back, 0.22, 0.22, 0.095, 0, 0.31, 0, 0.02);
  cylinder(body, top, 0.184, 0.014, 0, 0.19, 0.048, 0.184, 32).rotation.x = halfPi;
  cylinder(body, top, 0.14, 0.014, 0, 0.42, 0.048, 0.14, 32).rotation.x = halfPi;
  // Sound hole, rosette, bridge, fretboard & headstock
  cylinder(body, '#281a10', 0.052, 0.018, 0, 0.37, 0.052).rotation.x = halfPi;
  ring(body, '#e9d3ab', 0.058, 0.006, 0, 0.37, 0.058, false);
  box(body, '#3b2416', 0.14, 0.03, 0.016, 0, 0.2, 0.058, 0.004);
  box(body, neck, 0.052, 0.52, 0.026, 0, 0.68, 0.045, 0.006);
  box(body, '#382317', 0.048, 0.44, 0.012, 0, 0.64, 0.059);
  box(body, neck, 0.078, 0.14, 0.024, 0, 0.99, 0.042, 0.008);
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      cylinder(body, metal(brass), 0.007, 0.036, s * 0.048, 0.945 + j * 0.042, 0.042).rotation.z = halfPi;
    }
  for (let i = -2; i <= 2; i++) {
    rod(body, '#e9e2d2', [i * 0.007, 0.2, 0.068], [i * 0.006, 0.95, 0.068], 0.0016, 0.0016, 4);
  }
}

function arcade(g, color) {
  const paint = porcelain(color), dark = '#24262b';

  // Main cabinet chassis
  box(g, paint, 0.72, 1.02, 0.68, 0, 0.51, -0.02, 0.018);
  box(g, paint, 0.72, 0.78, 0.52, 0, 1.36, -0.1, 0.018);
  // Side trim stripes
  for (const s of [-1, 1]) {
    box(g, '#e4a749', 0.016, 1.64, 0.04, s * 0.362, 0.86, 0.24, 0.006);
  }
  // Control deck ledge with joystick & arcade buttons
  box(g, dark, 0.68, 0.11, 0.3, 0, 0.95, 0.24, 0.018);
  cylinder(g, '#c5c7c9', 0.009, 0.08, -0.16, 1.04, 0.25);
  ball(g, '#d84e3d', 0.026, 0.026, 0.026, -0.16, 1.09, 0.25, 14);
  for (const [x, z, col] of [[0.04, 0.23, '#e8b849'], [0.12, 0.26, '#56a686'], [0.2, 0.23, '#d85c48'], [0.12, 0.19, '#5e96c7']]) {
    cylinder(g, col, 0.022, 0.022, x, 1.01, z);
  }
  // The screen, with a game on it
  const game = texture('arcade-crt', 320, 256, (c) => {
    c.fillStyle = '#171c2d';
    c.fillRect(0, 0, 320, 256);
    c.fillStyle = '#f2d379';
    c.fillRect(24, 18, 86, 10);
    c.fillRect(228, 18, 68, 10);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = ['#e86850', '#60bf96', '#f0b84e'][i % 3];
      c.fillRect(42 + i * 40, 64 + (i % 2) * 22, 24, 18);
      c.fillRect(58 + i * 36, 114, 18, 14);
    }
    c.fillStyle = '#6ec8e8';
    c.fillRect(142, 206, 36, 14);
    c.fillRect(154, 194, 12, 12);
    c.fillStyle = '#ffffff';
    c.fillRect(158, 152, 6, 18);
  }, true);
  const crt = group(g, 0, 1.29, 0.14);
  crt.rotation.x = -0.28;
  box(crt, dark, 0.62, 0.48, 0.05, 0, 0, 0, 0.014);
  plane(crt, tone('#ffffff', game, { emissive: '#ffffff', emissiveIntensity: 0.6 }), 0.52, 0.39, 0, 0, 0.028);
  // Top illuminated marquee header
  box(g, dark, 0.68, 0.2, 0.16, 0, 1.65, 0.14, 0.012);
  box(g, glow('#ffd884', 0.75), 0.62, 0.14, 0.02, 0, 1.65, 0.216, 0.006);
  // Front coin door
  box(g, dark, 0.34, 0.38, 0.03, 0, 0.44, 0.325, 0.01);
  for (const s of [-1, 1]) box(g, glow('#e86842', 0.6), 0.045, 0.062, 0.01, s * 0.07, 0.48, 0.342);
}

function chessTable(g, color) {
  const m = wood(color), dark = wood(shade(color, -0.08), true);

  legs(g, dark, 0.72, 0.72, 0.72, 0.032, 0.025);
  box(g, m, 0.88, 0.065, 0.88, 0, 0.728, 0, 0.018);
  box(g, dark, 0.76, 0.1, 0.76, 0, 0.66, 0, 0.01);
  const board = texture('chessboard', 512, 512, (c) => {
    c.fillStyle = '#6b4228';
    c.fillRect(0, 0, 512, 512);
    const cell = 56;
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++) {
        c.fillStyle = (x + y) % 2 === 0 ? '#f6ebd5' : '#6f4a30';
        c.fillRect(32 + x * cell, 32 + y * cell, cell, cell);
      }
  }, true);
  plane(g, tone('#ffffff', board, { roughness: 0.5 }), 0.68, 0.68, 0, 0.762, 0).rotation.x = -halfPi;
  // Turned chess pieces along two opposite sides
  for (const [side, pieceCol] of [[-1, '#f8eed9'], [1, '#3d281b']]) {
    for (let i = 0; i < 6; i++) {
      const px = -0.22 + i * 0.088, pz = side * 0.22;
      const h = i === 2 || i === 3 ? 0.09 : 0.068;
      cylinder(g, pieceCol, 0.012, h, px, 0.762 + h / 2, pz, 0.02);
      ball(g, pieceCol, 0.015, 0.015, 0.015, px, 0.762 + h + 0.008, pz, 10);
    }
    for (let i = 0; i < 4; i++) {
      const px = -0.14 + i * 0.09, pz = side * 0.12;
      cylinder(g, pieceCol, 0.01, 0.048, px, 0.786, pz, 0.016);
      ball(g, pieceCol, 0.012, 0.012, 0.012, px, 0.815, pz, 8);
    }
  }
}

function treadmill(g, color) {
  const body = metal(color), accent = '#d9784a';

  // Running deck & belt
  box(g, body, 0.82, 0.11, 1.68, 0, 0.07, 0.04, 0.035);
  box(g, '#282a2c', 0.56, 0.018, 1.44, 0, 0.128, 0.1, 0.006);
  for (const s of [-1, 1]) box(g, accent, 0.024, 0.012, 1.38, s * 0.33, 0.13, 0.1);
  // Front motor hood
  box(g, body, 0.82, 0.16, 0.34, 0, 0.16, -0.66, 0.042);
  // Angled twin uprights & side handrails
  for (const s of [-1, 1]) {
    rod(g, body, [s * 0.38, 0.14, -0.64], [s * 0.38, 1.24, -0.46], 0.032);
    tube(g, '#2e3134', [[s * 0.38, 1.18, -0.46], [s * 0.38, 1.04, -0.04], [s * 0.38, 0.96, 0.16]], 0.024);
  }
  // Console with its displays
  const dash = group(g, 0, 1.28, -0.43);
  dash.rotation.x = 0.42;
  box(dash, body, 0.82, 0.09, 0.34, 0, 0, 0, 0.03);
  box(dash, '#1c2226', 0.46, 0.016, 0.2, 0, 0.048, -0.02, 0.006);
  box(dash, glow('#62d0a8', 0.85), 0.14, 0.006, 0.055, -0.1, 0.058, -0.02);
  box(dash, glow('#f2be5c', 0.8), 0.14, 0.006, 0.055, 0.1, 0.058, -0.02);
}

function yogaSet(g, color) {
  const mat = cloth(color);
  box(g, mat, 1.84, 0.016, 0.66, 0, 0.008, 0, 0.008);
  // One end still rolled
  cylinder(g, mat, 0.048, 0.66, -0.88, 0.048, 0).rotation.x = halfPi;
  // Cast-iron kettlebell + pair of pastel dumbbells beside the mat
  const kb = group(g, 0.62, 0, -0.16);
  ball(kb, iron, 0.082, 0.082, 0.082, 0, 0.078, 0, 18);
  ring(kb, iron, 0.054, 0.016, 0, 0.155, 0, false);
  for (const [x, z, rot] of [[0.52, 0.16, 0.35], [0.72, 0.18, -0.28]]) {
    const db = group(g, x, 0.038, z);
    db.rotation.y = rot;
    cylinder(db, '#d88560', 0.014, 0.12, 0, 0, 0).rotation.z = halfPi;
    for (const s of [-1, 1]) cylinder(db, '#d88560', 0.036, 0.042, s * 0.072, 0, 0, 0.036, 6).rotation.z = halfPi;
  }
}

function petBed(g, color) {
  const outer = cloth(color), cushionMat = cloth('#f6eddc');

  // Oval bolstered pet bed
  const bedGroup = group(g, -0.12, 0, 0);
  cylinder(bedGroup, outer, 0.34, 0.16, 0, 0.085, 0, 0.32, 32).scale.z = 0.82;
  ring(bedGroup, outer, 0.3, 0.082, 0, 0.15, 0).scale.y = 0.82;
  cushion(bedGroup, cushionMat, 0.46, 0.1, 0.38, 0, 0.09, 0, 0.05, 0.022);
  // Raised oak feeder stand with twin ceramic food & water bowls
  const stand = group(g, 0.32, 0, 0.1);
  box(stand, wood('#c08955'), 0.18, 0.085, 0.34, 0, 0.045, 0, 0.014);
  for (const [z, fill] of [[-0.085, '#774c2c'], [0.085, '#7ac1d0']]) {
    cylinder(stand, porcelain('#faf3e6'), 0.066, 0.052, 0, 0.09, z, 0.06);
    cylinder(stand, fill, 0.056, 0.008, 0, 0.105, z);
  }
}

function catTree(g, color) {
  const plush = cloth(color), sisal = cloth('#d4b483'), oak = wood('#b88250');

  // Heavy base plate
  box(g, plush, 0.66, 0.06, 0.66, 0, 0.03, 0, 0.022);
  // Sisal scratching posts
  cylinder(g, sisal, 0.046, 0.58, -0.18, 0.32, -0.16);
  cylinder(g, sisal, 0.046, 0.92, 0.18, 0.49, 0.14);
  cylinder(g, sisal, 0.046, 0.56, -0.12, 1.18, -0.08);
  // House on the lower left
  box(g, oak, 0.42, 0.38, 0.42, -0.1, 0.56, -0.1, 0.026);
  box(g, plush, 0.44, 0.038, 0.44, -0.1, 0.76, -0.1, 0.018);
  cylinder(g, '#3d2d22', 0.11, 0.04, -0.1, 0.54, 0.11).rotation.x = halfPi;
  // Mid lounge platform on right
  disk(g, plush, 0.22, 0.055, 0.18, 0.96, 0.14);
  // Top lookout perch basket with raised lip
  disk(g, plush, 0.24, 0.055, -0.12, 1.46, -0.08);
  ring(g, plush, 0.22, 0.045, -0.12, 1.5, -0.08);
  // Dangling string & pom-pom ball
  rod(g, cream, [0.18, 0.94, 0.26], [0.18, 0.72, 0.26], 0.004);
  ball(g, '#d8825c', 0.036, 0.036, 0.036, 0.18, 0.7, 0.26, 12);
}

function aquarium(g, color) {
  const oak = wood(color), dark = wood(shade(color, -0.1), true);
  const water = glass('#6bc4d6', 0.38, { roughness: 0.12 });

  // Cabinet stand below
  box(g, dark, 1.06, 0.74, 0.45, 0, 0.37, 0, 0.014);
  for (const s of [-1, 1]) {
    box(g, oak, 0.49, 0.66, 0.028, s * 0.255, 0.37, 0.222, 0.008);
    box(g, metal(brass), 0.016, 0.12, 0.022, s * 0.06, 0.42, 0.246, 0.005);
  }
  // Tank frame + sandy bottom + water volume + top hood light
  box(g, iron, 1.08, 0.03, 0.46, 0, 0.755, 0, 0.006);
  box(g, '#e4cfab', 1.0, 0.065, 0.38, 0, 0.795, 0, 0.01);
  box(g, water, 1.0, 0.44, 0.38, 0, 1.03, 0);
  box(g, glass('#92d4de', 0.26, { roughness: 0.08 }), 1.04, 0.5, 0.42, 0, 1.02, 0);
  box(g, iron, 1.08, 0.055, 0.46, 0, 1.295, 0, 0.01);
  box(g, glow('#e8faff', 0.9), 0.88, 0.016, 0.16, 0, 1.262, 0);
  // Stones, water plants & fish
  ball(g, '#8d877d', 0.08, 0.055, 0.065, -0.28, 0.84, -0.04, 12);
  ball(g, '#79746c', 0.06, 0.042, 0.05, 0.26, 0.835, 0.04, 12);
  for (const [x, z, h] of [[-0.34, -0.06, 0.34], [-0.22, 0.06, 0.26], [0.32, -0.05, 0.32], [0.2, -0.08, 0.24]]) {
    tube(g, '#4f8a4c', [[x, 0.82, z], [x + 0.02, 0.82 + h * 0.5, z], [x - 0.015, 0.82 + h, z + 0.01]], 0.012);
  }
  for (const [x, y, z, col] of [[-0.14, 1.06, 0.04, '#eb7b38'], [0.08, 1.12, -0.04, '#eb7b38'], [0.16, 0.98, 0.06, '#e8c448'], [-0.04, 0.95,
    -0.05, '#5998d6']]) {
    ball(g, col, 0.036, 0.019, 0.012, x, y, z, 10);
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  easel: { color: '#b8824e', make: easel }, piano: { color: '#6c4530', make: piano },
  guitar: { color: '#cf9358', make: guitar }, arcade: { color: '#435e78', make: arcade },
  chessTable: { color: '#96613e', make: chessTable }, treadmill: { color: '#474c4f', make: treadmill },
  yogaSet: { color: '#7a9e8b', make: yogaSet }, petBed: { color: '#c79f78', make: petBed },
  catTree: { color: '#d6c3a8', make: catTree }, aquarium: { color: '#b98656', make: aquarium },
});
