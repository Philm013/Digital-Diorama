/*
 * Furniture: tables, desks, chairs, cupboards and racks.
 * After the "Roomly" collection.
 */
import * as THREE from 'three';
import { ball, bookRow, bookStack, box, brass, cloth, cream, cushion, cylinder, disk, each, glass, group, halfPi,
  iron, lathe, legs, mesh, metal, pieces, plain, porcelain, pothos, ring, rod, shade, tau, tone, tube, wood } from './kit.mjs';

function coffeeTable(g, color) {
  const m = wood(color);

  disk(g, wood(shade(color, 0.045)), 0.63, 0.082, 0, 0.399, 0);
  disk(g, wood(shade(color, -0.048)), 0.544, 0.042, 0, 0.354, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3 + 0.02;
    const x = Math.sin(a), z = Math.cos(a);
    rod(g, m, [x * 0.438, 0.011, z * 0.438], [x * 0.347, 0.378, z * 0.347], 0.081, 0.115, 32);
  }
}

function glassTable(g, color) {
  const frame = wood(color), dark = wood(shade(color, -0.06), true);

  legs(g, dark, 1.26, 0.41, 0.66, 0.028, 0.02);
  // Top timber apron frame surrounding recessed glass
  for (const s of [-1, 1]) {
    box(g, frame, 1.38, 0.052, 0.055, 0, 0.404, s * 0.362, 0.012);
    box(g, frame, 0.055, 0.052, 0.78, s * 0.662, 0.404, 0, 0.012);
    box(g, dark, 1.24, 0.028, 0.036, 0, 0.15, s * 0.29, 0.006);
  }
  box(g, glass('#b8d2d0', 0.34, { roughness: 0.1, metalness: 0.08 }), 1.27, 0.014, 0.67, 0, 0.414, 0);
  // Lower slatted magazine shelf
  for (let i = -5; i <= 5; i++) {
    box(g, frame, 0.055, 0.016, 0.62, i * 0.108, 0.165, 0, 0.004);
  }
}

function sideboard(g, color) {
  const cabinet = wood(color), panels = wood(shade(color, -0.008), true);
  const dark = wood(shade(color, -0.16));

  legs(g, dark, 2.056, 0.19, 0.36, 0.047, 0.057);
  box(g, dark, 2.25, 0.54, 0.432, 0, 0.439, -0.01, 0.016);
  box(g, cabinet, 2.303, 0.071, 0.484, 0, 0.6945, 0, 0.014);
  box(g, cabinet, 2.29, 0.068, 0.474, 0, 0.175, 0, 0.014);
  for (const s of [-1, 1]) {
    box(g, cabinet, 0.055, 0.49, 0.478, s * 1.119, 0.435, 0, 0.01);
    box(g, dark, 0.67, 0.457, 0.045, s * 0.747, 0.433, 0.214, 0.005);
    for (let j = 0; j < 18; j++) {
      box(g, panels, 0.024, 0.438, 0.028, s * (0.44 + j * 0.0372), 0.434, 0.241, 0.004);
    }
    box(g, metal(brass), 0.014, 0.129, 0.028, s * 0.477, 0.443, 0.268, 0.006);
  }
  for (let j = 0; j < 3; j++) {
    box(g, cabinet, 0.818, 0.14, 0.041, 0, 0.281 + j * 0.15, 0.23, 0.008);
    box(g, '#684126', 0.16, 0.013, 0.019, 0, 0.31 + j * 0.15, 0.259, 0.004);
  }
}

function hallConsole(g, color) {
  const m = wood(color), dark = wood(shade(color, -0.08), true);

  legs(g, dark, 1.2, 0.78, 0.3, 0.026, 0.018);
  box(g, m, 1.32, 0.045, 0.38, 0, 0.797, 0, 0.012);
  box(g, dark, 1.22, 0.145, 0.33, 0, 0.7, -0.005, 0.008);
  for (const s of [-1, 1]) {
    box(g, m, 0.58, 0.122, 0.028, s * 0.3, 0.7, 0.165, 0.006);
    ball(g, metal(brass), 0.016, 0.016, 0.016, s * 0.3, 0.7, 0.19);
  }
  // Lower shelf of woven cane
  box(g, m, 1.22, 0.028, 0.31, 0, 0.21, 0, 0.006);
  box(g, { ...cloth('#dfc69c'), photo: 'wicker' }, 1.14, 0.014, 0.25, 0, 0.224, 0, 0.003);
}

function drawers(g, kind, color) {
  const tall = kind === 'wardrobe', wide = kind === 'dresser';
  const w = tall ? 1.56 : wide ? 1.42 : 0.6, h = tall ? 2.18 : wide ? 0.9 : 0.55, d = tall ? 0.64 : wide ? 0.52 : 0.47;
  const frame = wood(color, true);
  const rows = tall ? 1 : wide ? 3 : 2, cols = tall ? 3 : wide ? 2 : 1;
  const panel = wood(shade(color, 0.035), tall);
  legs(g, wood(shade(color, -0.092)), w - 0.133, 0.18, d - 0.145, 0.037, 0.027);
  box(g, wood(shade(color, -0.099)), w - 0.009, h - 0.165, d - 0.05, 0, h * 0.5 + 0.05, -0.024, 0.012);
  for (const s of [-1, 1]) box(g, frame, 0.04, h - 0.165, d, s * (w / 2 - 0.02), h * 0.5 + 0.057, 0, 0.009);
  for (const y of [h - 0.031, 0.145]) box(g, wood(color), w, 0.062, d, 0, y, 0, 0.01);
  const pw = (w - 0.085) / cols, ph = (h - 0.235) / rows;
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      const x = (c - (cols - 1) * 0.5) * pw, y = 0.174 + (r + 0.5) * ph;
      box(g, panel, pw - 0.012, ph - 0.014, 0.052, x, y, d / 2 - 0.026, 0.009);
      if (tall) box(g, metal('#544832'), 0.021, 0.365, 0.039, x + pw * (c === 0 ? 0.39 : -0.39), y, d / 2 + 0.016, 0.008);
      else ball(g, metal(brass), 0.026, 0.026, 0.024, x, y, d / 2 + 0.017);
    }
}

function vanityTable(g, color) {
  const m = wood(color), dark = wood(shade(color, -0.06), true);
  const gold = metal(brass);
  const silver = tone('#bdd0d0', null, { roughness: 0.12, metalness: 0.05 });

  legs(g, dark, 1.0, 0.72, 0.44, 0.024, 0.028);
  box(g, m, 1.12, 0.048, 0.52, 0, 0.736, 0, 0.014);
  box(g, dark, 1.02, 0.13, 0.46, 0, 0.65, -0.005, 0.01);
  for (const s of [-1, 1]) {
    box(g, m, 0.48, 0.105, 0.026, s * 0.25, 0.65, 0.225, 0.006);
    ball(g, gold, 0.016, 0.016, 0.016, s * 0.25, 0.65, 0.25);
  }
  // Arched tabletop mirror
  const mw = 0.48, mh = 0.54;
  for (const inset of [0, 0.018]) {
    const s = new THREE.Shape();
    s.moveTo(-mw / 2 + inset, inset);
    s.lineTo(mw / 2 - inset, inset);
    s.lineTo(mw / 2 - inset, mh - mw / 2);
    s.absarc(0, mh - mw / 2, mw / 2 - inset, 0, Math.PI, false);
    s.closePath();
    mesh(g, inset ? silver : gold, new THREE.ExtrudeGeometry(s, { depth: inset ? 0.008 : 0.026, bevelEnabled: false }), 0, 0.78,
      -0.16 + (inset ? 0.022 : 0));
  }
  box(g, m, 0.54, 0.034, 0.11, 0, 0.775, -0.145, 0.008);
  // Jars on a brass dish
  disk(g, gold, 0.09, 0.012, 0.34, 0.766, 0.03);
  cylinder(g, porcelain('#e8c7b8'), 0.028, 0.085, 0.32, 0.81, 0.02);
  ball(g, gold, 0.018, 0.018, 0.018, 0.32, 0.865, 0.02);
  cylinder(g, porcelain('#f6efe2'), 0.022, 0.062, 0.38, 0.8, 0.05);
}

function vanityStool(g, color) {
  cylinder(g, metal(brass), 0.208, 0.055, 0, 0.028, 0);
  cylinder(g, cloth(color), 0.224, 0.34, 0, 0.225, 0, 0.216);
  disk(g, cloth(shade(color, 0.03)), 0.232, 0.12, 0, 0.41, 0);
}

function clothingRack(g, color) {
  const m = wood(color, true), rail = metal(brass);

  // A-frame oak sides + top rail + bottom shoe shelf
  for (const s of [-1, 1]) {
    rod(g, m, [s * 0.59, 0, 0.23], [s * 0.59, 1.66, 0], 0.024);
    rod(g, m, [s * 0.59, 0, -0.23], [s * 0.59, 1.66, 0], 0.024);
    box(g, m, 0.03, 0.036, 0.37, s * 0.59, 0.24, 0, 0.006);
  }
  rod(g, rail, [-0.61, 1.62, 0], [0.61, 1.62, 0], 0.017);
  box(g, wood(color), 1.18, 0.028, 0.34, 0, 0.258, 0, 0.007);
  // Hanging garments on hangers
  const items = [{ x: -0.38, h: 0.72, w: 0.065, col: '#efe6d5' }, { x: -0.25, h: 0.84, w: 0.075, col: '#7c9684' }, { x: -0.11, h: 0.76,
    w: 0.068, col: '#c87352' }, { x: 0.04, h: 0.9, w: 0.075, col: '#5c7282' }, { x: 0.19, h: 0.74, w: 0.066, col: '#dfc092' }, { x: 0.34,
    h: 0.8, w: 0.072, col: '#4a4d4c' }];
  for (const item of items) {
    cylinder(g, rail, 0.005, 0.08, item.x, 1.58, 0, 0.005, 6);
    rod(g, m, [item.x, 1.54, 0], [item.x, 1.46, -0.16], 0.008);
    rod(g, m, [item.x, 1.54, 0], [item.x, 1.46, 0.16], 0.008);
    box(g, cloth(item.col), item.w, item.h, 0.37, item.x, 1.48 - item.h / 2, 0, 0.028);
  }
  // Two neat pairs of shoes on lower shelf
  for (const [x, col] of [[-0.32, '#8b593c'], [-0.22, '#8b593c'], [0.22, '#ece5d8'], [0.32, '#ece5d8']]) {
    box(g, col, 0.075, 0.062, 0.21, x, 0.302, 0.01, 0.024);
  }
}

function toyChest(g, color) {
  const m = wood(color), creamWood = '#f5ede0';

  legs(g, wood('#b47c4c'), 0.74, 0.1, 0.36, 0.026, 0.015);
  box(g, m, 0.88, 0.38, 0.48, 0, 0.27, 0, 0.026);
  box(g, creamWood, 0.82, 0.26, 0.02, 0, 0.27, 0.238, 0.01);
  box(g, wood(shade(color, 0.04)), 0.9, 0.055, 0.5, 0, 0.485, 0, 0.018);
  // Finger notch on front
  box(g, '#523823', 0.14, 0.026, 0.022, 0, 0.44, 0.242, 0.01);
  // Wooden blocks stacked on the lid
  box(g, '#cf6a48', 0.08, 0.08, 0.08, -0.26, 0.55, 0.04, 0.012).rotation.y = 0.2;
  box(g, '#6a9685', 0.08, 0.08, 0.08, -0.16, 0.55, -0.02, 0.012).rotation.y = -0.18;
  box(g, '#e6b85c', 0.08, 0.08, 0.08, -0.21, 0.63, 0.01, 0.012).rotation.y = 0.35;
  // A plush bear beside them
  const fur = cloth('#b88557');
  ball(g, fur, 0.075, 0.085, 0.068, 0.22, 0.59, -0.02, 16);
  ball(g, fur, 0.062, 0.062, 0.06, 0.22, 0.71, -0.01, 16);
  ball(g, '#e8cfa9', 0.032, 0.026, 0.025, 0.22, 0.695, 0.044, 12);
  for (const s of [-1, 1]) {
    ball(g, fur, 0.024, 0.024, 0.018, 0.22 + s * 0.048, 0.76, -0.01, 10);
    ball(g, fur, 0.028, 0.028, 0.055, 0.22 + s * 0.048, 0.54, 0.045, 10);
    ball(g, fur, 0.024, 0.048, 0.024, 0.22 + s * 0.078, 0.61, 0, 10);
  }
}

function roomDivider(g, color) {
  const frame = wood(color, true), cane = { ...cloth('#e5cca1'), photo: 'wicker' };

  const panels = [{ x: -0.56, z: 0.06, rot: 0.34 }, { x: 0, z: -0.04, rot: -0.34 }, { x: 0.56, z: 0.06, rot: 0.34 }];
  for (const p of panels) {
    const panel = group(g, p.x, 0, p.z);
    panel.rotation.y = p.rot;
    // Outer oak frame
    for (const s of [-1, 1]) {
      box(panel, frame, 0.042, 1.84, 0.036, s * 0.275, 0.92, 0, 0.008);
    }
    for (const y of [0.12, 0.92, 1.81]) {
      box(panel, frame, 0.58, 0.044, 0.036, 0, y, 0, 0.008);
    }
    // Woven cane inner panels
    box(panel, cane, 0.51, 0.76, 0.016, 0, 0.52, 0, 0.004);
    box(panel, cane, 0.51, 0.84, 0.016, 0, 1.36, 0, 0.004);
  }
}

function coatRack(g, color) {
  const m = wood(color, true), gold = metal(brass);

  // Tripod angled base legs
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3 + 0.3;
    rod(g, m, [Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25], [0, 0.38, 0], 0.022, 0.026);
  }
  cylinder(g, m, 0.024, 1.62, 0, 1.0, 0, 0.031);
  ball(g, gold, 0.03, 0.03, 0.03, 0, 1.81, 0);
  // Brass hooks at two tiers
  for (let i = 0; i < 4; i++) {
    const a = i * halfPi + 0.35;
    const x = Math.cos(a), z = Math.sin(a);
    rod(g, gold, [x * 0.02, 1.56, z * 0.02], [x * 0.16, 1.66, z * 0.16], 0.009);
    ball(g, m, 0.019, 0.019, 0.019, x * 0.165, 1.665, z * 0.165);
    const b = a + 0.78;
    rod(g, gold, [Math.cos(b) * 0.02, 1.34, Math.sin(b) * 0.02], [Math.cos(b) * 0.13, 1.42, Math.sin(b) * 0.13], 0.008);
    ball(g, m, 0.016, 0.016, 0.016, Math.cos(b) * 0.135, 1.425, Math.sin(b) * 0.135);
  }
  // Draped scarf on one hook + woven sun hat on top hook
  const scarf = cloth('#c96842');
  tube(g, scarf, [[0.11, 1.63, 0.1], [0.16, 1.46, 0.13], [0.15, 1.18, 0.12], [0.17, 0.98, 0.14]], 0.028);
  const hat = group(g, -0.11, 1.72, -0.09), straw = { ...cloth('#e5cca0'), photo: 'basket' };
  hat.rotation.set(0.38, 0.4, 0.42);
  disk(hat, straw, 0.175, 0.016, 0, 0, 0);
  cylinder(hat, straw, 0.092, 0.09, 0, 0.048, 0, 0.105);
  cylinder(hat, '#5b4330', 0.104, 0.018, 0, 0.018, 0);
}

function cornerDesk(g, color) {
  const m = wood(color), dark = wood(shade(color, -0.07), true);

  // Main desk top + return wing top (L shape)
  box(g, m, 1.72, 0.062, 0.72, 0, 0.739, -0.32, 0.02);
  box(g, m, 0.64, 0.062, 0.7, 0.54, 0.739, 0.33, 0.02);
  // Matte black legs
  for (const [x, z] of [[-0.78, -0.61], [-0.78, -0.03], [0.78, -0.61], [0.28, 0.61], [0.78, 0.61]]) {
    cylinder(g, iron, 0.022, 0.71, x, 0.355, z, 0.019);
  }
  box(g, iron, 1.54, 0.04, 0.03, 0, 0.68, -0.58);
  // Side drawer pedestal on return
  box(g, dark, 0.44, 0.56, 0.54, 0.54, 0.37, 0.32, 0.014);
  for (let i = 0; i < 3; i++) {
    box(g, m, 0.4, 0.155, 0.026, 0.54, 0.19 + i * 0.175, 0.586, 0.008);
    box(g, iron, 0.12, 0.014, 0.02, 0.54, 0.21 + i * 0.175, 0.608, 0.005);
  }
}

function fileCabinet(g, color) {
  const body = porcelain(color), top = wood('#c8935c'), gold = metal(brass);

  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      cylinder(g, iron, 0.024, 0.03, sx * 0.18, 0.024, sz * 0.21).rotation.z = halfPi;
    }
  box(g, body, 0.48, 0.66, 0.56, 0, 0.375, 0, 0.016);
  box(g, top, 0.49, 0.034, 0.57, 0, 0.723, 0, 0.01);
  for (const [y, h] of [[0.18, 0.22], [0.4, 0.18], [0.59, 0.16]]) {
    box(g, shade(color, 0.04), 0.43, h - 0.015, 0.022, 0, y, 0.278, 0.006);
    box(g, gold, 0.12, 0.018, 0.02, 0, y + 0.02, 0.296, 0.005);
  }
}

function hutch(g, color) {
  const m = wood(color), frame = wood(color, true), inside = wood(shade(color, 0.1));

  legs(g, wood(shade(color, -0.1)), 1.24, 0.16, 0.38, 0.032, 0.02);
  // Base sideboard
  box(g, wood(shade(color, -0.06)), 1.36, 0.66, 0.46, 0, 0.48, -0.01, 0.012);
  box(g, m, 1.38, 0.052, 0.48, 0, 0.83, 0, 0.012);
  for (const s of [-1, 1]) {
    box(g, m, 0.64, 0.58, 0.032, s * 0.33, 0.48, 0.22, 0.008);
    box(g, metal(brass), 0.016, 0.12, 0.024, s * 0.06, 0.52, 0.246, 0.005);
  }
  // Upper glass display cabinet
  box(g, inside, 1.26, 1.18, 0.32, 0, 1.45, -0.05, 0.008);
  for (const s of [-1, 1]) box(g, frame, 0.048, 1.2, 0.38, s * 0.65, 1.45, -0.03, 0.008);
  box(g, m, 1.38, 0.058, 0.41, 0, 2.05, -0.02, 0.01);
  // Shelves with dishes
  for (let i = 0; i < 3; i++) {
    const y = 1.14 + i * 0.33;
    box(g, m, 1.24, 0.03, 0.34, 0, y, -0.04);
    for (const [x, r, glaze] of [[-0.38, 0.11, '#fff9ef'], [-0.1, 0.095, '#e8efe9']]) {
      if (plain()) disk(g, porcelain(glaze), r, 0.078, x, y + 0.054, -0.03);
      else for (let k = 0; k < 4; k++) disk(g, porcelain(glaze), r, 0.018, x, y + 0.024 + k * 0.02, -0.03);
    }
    lathe(g, porcelain('#f5e5cf'), [[0, 0], [0.05, 0], [0.085, 0.06], [0.085, 0.08], [0.072, 0.08], [0.05, 0.02]], 0.22, y + 0.016, -0.03,
      24);
    cylinder(g, porcelain('#d79472'), 0.042, 0.09, 0.45, y + 0.06, -0.03);
  }
  // Glass doors with wooden muntins
  for (const s of [-1, 1]) {
    const door = group(g, s * 0.315, 1.45, 0.155);
    box(door, glass('#cde0df', 0.24, { roughness: 0.1 }), 0.57, 1.1, 0.012);
    for (const dx of [-0.29, 0.29]) box(door, frame, 0.038, 1.16, 0.028, dx, 0, 0, 0.004);
    for (const dy of [-0.56, 0, 0.56]) box(door, m, 0.61, 0.036, 0.028, 0, dy, 0, 0.004);
    box(door, metal(brass), 0.014, 0.11, 0.022, -s * 0.23, -0.06, 0.022, 0.004);
  }
}

function bookcase(g, color) {
  const m = wood(color);
  for (const s of [-1, 1]) box(g, wood(color, true), 0.063, 2.04, 0.38, s * 0.619, 1.02, 0, 0.01);
  box(g, wood(shade(color, -0.046)), 1.21, 1.914, 0.04, 0, 1.054, -0.162);
  for (let i = 0; i < 6; i++) {
    const y = 0.116 + i * 0.379;
    box(g, m, 1.232, 0.052, 0.38, 0, y, 0, 0.008);
    if (i === 5) break;
    const s = i % 2 ? -1 : 1;
    bookRow(group(g, s * -0.361, y + 0.028, 0.046), i % 2 === 0 ? '#794e31' : '#754131');
    if (i === 2 || i === 0) bookRow(group(g, 0.012, y + 0.028, 0.03), '#baa274');
    if (i === 3) {
      const ivy = group(g, -0.344, y + 0.028, 0.047);
      ivy.scale.setScalar(0.73);
      pothos(ivy, '#eee4cd');
    } else bookStack(group(g, 0.352 * s, y + 0.028, 0.04), '#a95531');
  }
}

function pouf(g, color) {
  const m = cloth(color), seams = 48 / each(2, 4);
  ball(g, m, 0.393, 0.213, 0.393, 0, 0.214, 0, 44);
  for (let i = 0; i < seams; i++) {
    const seam = group(g);
    seam.rotation.y = (i / seams) * tau;
    tube(seam, m, [[0.026, 0.421, 0], [0.23, 0.386, 0], [0.372, 0.284, 0], [0.392, 0.201, 0], [0.317, 0.082, 0], [0.131, 0.022, 0]],
      0.016 * each(1.3, 1.7));
  }
  disk(g, m, 0.053, 0.021, 0, 0.423, 0);
}

function sideTable(g, color) {
  const m = wood(color), base = wood(shade(color, -0.026), true);

  const r = 0.32, h = 0.57;
  disk(g, m, r, 0.063, 0, h - 0.0315, 0);
  cylinder(g, base, r * 0.278, h - 0.1, 0, (h - 0.028) / 2, 0, r * 0.487);
  disk(g, base, r * 0.566, 0.066, 0, 0.034, 0);
}

function oakBench(g, color) {
  const m = wood(color), base = wood(shade(color, -0.026), true);

  const w = 1.36, d = 0.44, h = 0.46;
  legs(g, base, w - 0.232, h - 0.05, d - 0.106, 0.054, 0.042);
  box(g, m, w, 0.074, d, 0, h - 0.037, 0, 0.03);
  for (const s of [-1, 1]) box(g, base, w - 0.227, 0.083, 0.047, 0, h - 0.101, s * (d * 0.5 - 0.105), 0.008);
}

function diningTable(g, color) {
  const m = wood(color), base = wood(shade(color, -0.026), true);

  const w = 1.85, d = 0.93, h = 0.78;
  legs(g, base, w - 0.232, h - 0.05, d - 0.106, 0.054, 0.042);
  box(g, m, w, 0.074, d, 0, h - 0.037, 0, 0.03);
  for (const s of [-1, 1]) box(g, base, w - 0.227, 0.083, 0.047, 0, h - 0.101, s * (d * 0.5 - 0.105), 0.008);
}

function diningChair(g, color) {
  const m = wood(color);
  legs(g, m, 0.417, 0.466, 0.431, 0.027, 0.04);
  disk(g, m, 0.245, 0.059, 0, 0.452, 0);
  for (let i = -2; i <= 2; i++) rod(g, m, [i * 0.084, 0.47, -0.164 + i * i * 0.012], [i * 0.103, 0.824, -0.25 + i * i * 0.015], 0.016);
  tube(g, m, [[-0.245, 0.808, -0.091], [-0.196, 0.823, -0.21], [0, 0.83, -0.25], [0.196, 0.823, -0.21], [0.245, 0.808, -0.091]], 0.036);
  disk(g, cloth(cream), 0.212, 0.037, 0, 0.496, 0);
}

function barStool(g, color) {
  const m = wood(color), base = wood(shade(color, -0.026), true);

  disk(g, m, 0.203, 0.072, 0, 0.644, 0);
  legs(g, base, 0.315, 0.64, 0.315, 0.028, 0.067);
  ring(g, metal(brass), 0.187, 0.015, 0, 0.221, 0);
}

function bistroTable(g, color) {
  const m = wood(color), base = wood(shade(color, -0.026), true);

  const r = 0.58, h = 0.77;
  disk(g, m, r, 0.063, 0, h - 0.0315, 0);
  cylinder(g, base, r * 0.278, h - 0.1, 0, (h - 0.028) / 2, 0, r * 0.487);
  disk(g, base, r * 0.566, 0.066, 0, 0.034, 0);
}

function writingDesk(g, color) {
  const m = wood(color), base = wood(shade(color, -0.026), true);

  legs(g, iron, 1.487, 0.73, 0.61, 0.027, 0.04);
  box(g, m, 1.62, 0.07, 0.75, 0, 0.735, 0, 0.026);
  box(g, base, 0.49, 0.193, 0.684, 0.447, 0.619, -0.02, 0.02);
  box(g, m, 0.454, 0.164, 0.044, 0.447, 0.611, 0.328, 0.012);
  box(g, iron, 0.14, 0.015, 0.028, 0.447, 0.627, 0.359, 0.007);
  box(g, base, 1.34, 0.17, 0.043, 0, 0.607, -0.31);
}

function officeChair(g, color) {
  const frame = metal('#555555');
  for (let i = 0; i < 5; i++) {
    const foot = group(g);
    foot.rotation.y = (i * tau) / 5;
    rod(foot, frame, [0, 0.142, 0], [0.29, 0.081, 0], 0.028);
    cylinder(foot, iron, 0.044, 0.049, 0.29, 0.044, 0).rotation.z = halfPi;
  }
  cylinder(g, frame, 0.046, 0.34, 0, 0.282, 0);
  cushion(g, cloth(color), 0.556, 0.142, 0.524, 0, 0.485, 0, 0.072, 0.015);
  cushion(g, cloth(color), 0.507, 0.547, 0.143, 0, 0.77, -0.222, 0.069, 0.021).rotation.x = -0.126;
  for (const s of [-1, 1])
    tube(g, frame, [[s * 0.194, 0.422, 0.005], [s * 0.295, 0.455, 0], [s * 0.295, 0.684, 0.014], [s * 0.27, 0.695, -0.204]], 0.02);
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  coffeeTable: { color: '#cd935e', make: coffeeTable }, sideboard: { color: '#c78c55', make: sideboard },
  sideTable: { color: '#a66840', make: sideTable }, pouf: { color: '#d6b189', make: pouf },
  bookcase: { color: '#bb8352', make: bookcase }, glassTable: { color: '#8b5c3c', make: glassTable },
  coatRack: { color: '#a66e43', make: coatRack }, hallConsole: { color: '#c8925a', make: hallConsole },
  roomDivider: { color: '#c79765', make: roomDivider },
  nightstand: { color: '#b67c4e', make: (g, color) => drawers(g, 'nightstand', color) },
  dresser: { color: '#dac1a0', make: (g, color) => drawers(g, 'dresser', color) },
  wardrobe: { color: '#c89464', make: (g, color) => drawers(g, 'wardrobe', color) },
  oakBench: { color: '#d5ab72', make: oakBench }, vanityTable: { color: '#d9b58e', make: vanityTable },
  vanityStool: { color: '#efe6d8', make: vanityStool }, clothingRack: { color: '#bf8a59', make: clothingRack },
  toyChest: { color: '#d89b6a', make: toyChest }, diningTable: { color: '#c58a55', make: diningTable },
  diningChair: { color: '#ac7044', make: diningChair }, barStool: { color: '#b27b4a', make: barStool },
  bistroTable: { color: '#dfc095', make: bistroTable }, hutch: { color: '#c99765', make: hutch },
  writingDesk: { color: '#c38c53', make: writingDesk }, officeChair: { color: '#657d75', make: officeChair },
  cornerDesk: { color: '#bc8650', make: cornerDesk }, fileCabinet: { color: '#6b7e75', make: fileCabinet },
});
