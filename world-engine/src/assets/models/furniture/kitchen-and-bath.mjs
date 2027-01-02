/*
 * Furniture: kitchen units and appliances, bathroom fittings, screens and a printer.
 * After the "Roomly" collection.
 */
import { aluminium, ball, box, brass, cloth, cream, cylinder, disk, flame, glass, glow, group, halfPi, iron, lathe,
  metal, pieces, plain, plane, porcelain, ring, rod, shade, tau, texture, tone, tube, wood } from './kit.mjs';

const enamel = () => porcelain('#fcfaf3');

const chrome = () => metal('#9b9c99');

/** what is on a screen: a low sun over dark hills */
const sunset = texture('sunset', 480, 270, (c) => {
  const gradient = c.createLinearGradient(0, 0, 480, 270);
  gradient.addColorStop(0, '#edaf80');
  gradient.addColorStop(0.63, '#537788');
  gradient.addColorStop(1, '#374e56');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 480, 270);
  c.fillStyle = '#f6e1b2';
  c.beginPath();
  c.arc(126, 94, 43, 0, tau);
  c.fill();
  c.fillStyle = '#223f47';
  c.beginPath();
  c.moveTo(0, 260);
  c.quadraticCurveTo(230, 220, 480, 70);
  c.lineTo(480, 270);
  c.lineTo(0, 270);
  c.fill();
}, true);

/** five rows of keys */
function keys(parent, m, z) {
  if (plain() === 2) box(parent, m, 0.386, 0.008, 0.124, 0, 0.014, z);
  else for (let i = 0; i < 5; i++) for (let j = 0; j < 13; j++) box(parent, m, 0.026, 0.008, 0.02, 0.03 * (j - 6), 0.014, (i - 2) * 0.026 + z);
}

function faucet(g, h, z, x = 0, finish = chrome()) {
  cylinder(g, finish, 0.027, 0.167, x, h + 0.077, z);
  tube(g, finish, [[x, h + 0.142, z], [x, h + 0.28, z], [x, h + 0.324, z + 0.093], [x, h + 0.264, z + 0.16], [x, h + 0.209, z + 0.16]],
    0.014);
  rod(g, finish, [x - 0.061, h + 0.075, z], [x + 0.061, h + 0.075, z], 0.013);
}

function cabinet(g, kind, color) {
  const bath = kind === 'bathSink', top = kind === 'wallUnit';
  const w = bath ? 1.1 : 1.2, d = bath ? 0.6 : top ? 0.37 : 0.69, h = top ? 0.81 : 0.94;
  const body = group(g, 0, 0, top ? d / 2 : 0);
  if (!top) box(body, '#57534b', w - 0.1, 0.13, d - 0.096, 0, 0.066, -0.024, 0.01);
  box(body, shade(color, -0.091), w, top ? 0.805 : 0.78, d - 0.05, 0, top ? 0.41 : 0.502, -0.023, 0.01);
  for (const s of [-1, 1]) {
    const panel = group(body, s * w * 0.25, top ? 0.41 : 0.504, d * 0.5 - 0.03);
    const m = bath ? wood(color, true) : color;
    box(panel, m, w / 2 - 0.011, 0.756, 0.059, 0, 0, 0, 0.01);
    for (const side of [-1, 1]) {
      box(panel, m, w / 2 - 0.017, 0.056, 0.015, 0, side * 0.343, 0.035, 0.004);
      box(panel, m, 0.056, 0.652, 0.015, side * (w / 4 - 0.043), 0, 0.035, 0.004);
    }
    box(panel, metal(brass), 0.018, 0.173, 0.028, -s * (w * 0.25 - 0.054), top ? -0.187 : 0.149, 0.052, 0.006);
  }
  if (top) return;
  box(g, enamel(), w, 0.058, d + 0.009, 0, h - 0.029, 0, 0.014);
  if (kind === 'sink' || bath) {
    const bowl = bath ? enamel() : chrome();
    box(g, bowl, 0.69, 0.054, 0.406, 0, 0.94, 0.03, 0.027);
    box(g, bath ? '#d6d4d0' : '#727875', 0.622, 0.024, 0.347, 0, 0.962, 0.03, 0.012);
    cylinder(g, iron, 0.03, 0.013, 0, 0.973, 0.02);
    faucet(g, 0.93, -0.215);
  }
}

function television(g, color) {
  const w = 1.4, h = w * 0.598;
  const t = 0.052;
  const m = metal(color);
  const screen = group(g, 0, h * 0.5 + 0.071, -0.043);

  box(screen, m, w, h, t, 0, 0, 0, t * 0.34);
  const face = texture('tv', 480, 270, (c) => {
    const gradient = c.createLinearGradient(0, 0, 480, 270);
    gradient.addColorStop(0, '#47464c');
    gradient.addColorStop(0.63, '#20212a');
    gradient.addColorStop(1, '#384048');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 480, 270);
  }, true);
  plane(screen, tone('#ffffff', face, { roughness: 0.3 }), w * 0.963, h * 0.904, 0, 0.009, t * 0.51);

  cylinder(g, m, 0.041, 0.213, 0, 0.104, -0.062);
  box(g, m, w * 0.48, 0.029, 0.234, 0, 0.016, -0.022, 0.013);
}

function fridge(g, color) {
  const body = porcelain(color);

  box(g, iron, 0.78, 0.071, 0.628, 0, 0.041, 0, 0.021);
  box(g, body, 0.855, 1.88, 0.65, 0, 1.01, -0.055, 0.083);
  box(g, '#37352d', 0.821, 1.784, 0.071, 0, 1, 0.271, 0.021);
  for (const [y, h, handle] of [[0.713, 1.297, 1.181], [1.67, 0.582, 1.492]]) {
    box(g, body, 0.859, h, 0.172, 0, y, 0.292, 0.081);
    box(g, chrome(), 0.247, 0.037, 0.068, -0.217, handle, 0.402, 0.018);
  }
  box(g, chrome(), 0.135, 0.046, 0.023, 0.223, 1.793, 0.382, 0.01);
}

function rangeOven(g, color) {
  const body = porcelain(color);

  box(g, iron, 0.802, 0.192, 0.605, 0, 0.1, 0);
  box(g, body, 0.88, 0.857, 0.69, 0, 0.49, 0, 0.036);
  box(g, iron, 0.816, 0.524, 0.052, 0, 0.441, 0.348, 0.025);
  box(g, porcelain('#47494d'), 0.688, 0.332, 0.022, 0, 0.411, 0.371, 0.009);
  box(g, chrome(), 0.753, 0.045, 0.087, 0, 0.649, 0.394, 0.021);
  box(g, iron, 0.834, 0.035, 0.645, 0, 0.922, 0, 0.016);
  for (let i = -2; i <= 2; i++) cylinder(g, iron, 0.049, 0.052, i * 0.163, 0.814, 0.372).rotation.x = halfPi;
  for (const x of [-0.194, 0.194])
    for (const z of [-0.156, 0.156]) {
      ring(g, '#95918e', 0.123, 0.006, x, 0.943, z);
      ring(g, '#95918e', 0.09, 0.004, x, 0.943, z);
    }
}

function kettle(g, color) {
  const body = porcelain(color);

  lathe(g, body, [[0, 0], [0.119, 0], [0.11, 0.087], [0.071, 0.191], [0.062, 0.196], [0, 0.196]]);
  cylinder(g, iron, 0.074, 0.025, 0, 0.196, 0);
  rod(g, body, [0.082, 0.071, 0], [0.154, 0.166, 0], 0.042, 0.022);
  tube(g, iron, [[-0.081, 0.121, 0], [-0.085, 0.265, 0], [0.046, 0.275, 0], [0.069, 0.176, 0]], 0.016);
}

function toaster(g, color) {
  const body = porcelain(color);

  box(g, iron, 0.327, 0.045, 0.209, 0, 0.025, 0, 0.021);
  box(g, body, 0.34, 0.201, 0.22, 0, 0.122, 0, 0.059);
  for (const s of [-1, 1]) box(g, iron, 0.244, 0.021, 0.04, 0, 0.218, s * 0.046, 0.01);
  box(g, iron, 0.031, 0.018, 0.063, 0.18, 0.113, 0);
}

function microwave(g, color) {
  const body = porcelain(color);

  box(g, body, 0.556, 0.318, 0.397, 0, 0.17, 0, 0.028);
  box(g, iron, 0.402, 0.256, 0.024, -0.054, 0.17, 0.204, 0.011);
  box(g, porcelain('#44484a'), 0.341, 0.186, 0.006, -0.058, 0.17, 0.218);
  for (const y of [0.111, 0.215]) cylinder(g, chrome(), 0.041, 0.048, 0.212, y, 0.217).rotation.x = halfPi;
}

function kitchenIsland(g, color) {
  const base = shade(color, -0.07), oak = wood('#c68e56'), gold = metal(brass);
  box(g, '#504c45', 1.66, 0.12, 0.68, 0, 0.06, -0.05, 0.01);
  box(g, base, 1.76, 0.76, 0.76, 0, 0.5, -0.05, 0.014);
  // Thick marble top with stool overhang on +Z side
  box(g, enamel(), 1.88, 0.062, 0.96, 0, 0.909, 0, 0.016);
  // Three shaker cabinet bays on front
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.56;
    box(g, color, 0.52, 0.18, 0.036, x, 0.75, 0.33, 0.008);
    box(g, gold, 0.14, 0.016, 0.026, x, 0.75, 0.36, 0.005);
    box(g, color, 0.52, 0.48, 0.036, x, 0.38, 0.33, 0.008);
    box(g, gold, 0.016, 0.14, 0.026, x + 0.19, 0.45, 0.36, 0.005);
  }
  // End oak slatted towel bar & towel
  rod(g, gold, [-0.92, 0.74, -0.26], [-0.92, 0.74, 0.16], 0.012);
  for (const z of [-0.26, 0.16]) rod(g, gold, [-0.88, 0.74, z], [-0.92, 0.74, z], 0.012);
  box(g, cloth('#efe5d3', '#9db3a5'), 0.04, 0.34, 0.26, -0.93, 0.57, -0.05, 0.016);
  // Back leg supports under overhang
  for (const s of [-1, 1]) box(g, oak, 0.068, 0.88, 0.068, s * 0.85, 0.44, 0.4, 0.012);
}

function rangeHood(g, color) {
  const steel = porcelain(color), gold = metal(brass);
  const root = group(g, 0, 0, 0.26);
  // Canopy, the steps above it & the chimney
  box(root, steel, 0.9, 0.11, 0.52, 0, 0.055, 0, 0.012);
  box(root, gold, 0.908, 0.028, 0.528, 0, 0.02, 0, 0.005);
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    box(root, steel, 0.9 - t * 0.52, 0.062, 0.52 - t * 0.24, 0, 0.13 + i * 0.048, -t * 0.11, 0.01);
  }
  box(root, steel, 0.38, 0.44, 0.28, 0, 0.62, -0.11, 0.01);
  box(root, gold, 0.39, 0.022, 0.29, 0, 0.83, -0.11, 0.005);
  // Grease filter & work light
  box(root, '#7c7e7e', 0.74, 0.014, 0.34, 0, 0.004, 0.02);
  box(root, glow('#fff4d4', 0.85), 0.62, 0.012, 0.055, 0, 0.004, -0.16);
}

function dishwasher(g, color) {
  const body = porcelain(color);

  box(g, iron, 0.6, 0.12, 0.58, 0, 0.06, -0.02);
  box(g, body, 0.66, 0.76, 0.66, 0, 0.5, -0.01, 0.016);
  box(g, enamel(), 0.66, 0.058, 0.69, 0, 0.911, 0, 0.014);
  // Control bar + recessed stainless door & pull handle
  box(g, iron, 0.62, 0.085, 0.026, 0, 0.82, 0.322, 0.008);
  box(g, glow('#88d8b0', 0.75), 0.07, 0.022, 0.008, 0.18, 0.82, 0.336);
  box(g, shade(color, -0.05), 0.61, 0.62, 0.024, 0, 0.45, 0.322, 0.01);
  box(g, chrome(), 0.44, 0.026, 0.052, 0, 0.71, 0.354, 0.011);
}

function espresso(g, color) {
  const body = porcelain(color);

  const steel = chrome(), gold = metal(brass);
  box(g, iron, 0.32, 0.038, 0.3, 0, 0.02, 0, 0.012);
  box(g, steel, 0.29, 0.014, 0.14, 0, 0.042, 0.07, 0.004);
  box(g, body, 0.31, 0.31, 0.19, 0, 0.195, -0.055, 0.026);
  box(g, body, 0.31, 0.11, 0.28, 0, 0.295, -0.008, 0.024);
  // Chrome group head + portafilter + wooden handle
  cylinder(g, steel, 0.048, 0.062, -0.02, 0.22, 0.085);
  rod(g, wood('#76462b'), [-0.02, 0.198, 0.12], [-0.02, 0.184, 0.235], 0.014, 0.017);
  // Pressure gauge & switches
  cylinder(g, gold, 0.028, 0.014, -0.08, 0.3, 0.135).rotation.x = halfPi;
  cylinder(g, cream, 0.023, 0.016, -0.08, 0.3, 0.137).rotation.x = halfPi;
  for (const x of [0.04, 0.09]) cylinder(g, steel, 0.012, 0.02, x, 0.3, 0.138).rotation.x = halfPi;
  // Steam wand
  tube(g, steel, [[0.1, 0.24, 0.07], [0.12, 0.17, 0.1], [0.13, 0.11, 0.09]], 0.006);
  // Little ceramic espresso cup on drip tray
  cylinder(g, porcelain('#faf1e0'), 0.032, 0.054, -0.02, 0.075, 0.085, 0.026);
  cylinder(g, '#4a2b1c', 0.028, 0.005, -0.02, 0.1, 0.085);
}

function standMixer(g, color) {
  const body = porcelain(color);

  const steel = chrome();
  // Stand mixer base + curved neck + tilt head
  box(g, body, 0.3, 0.042, 0.22, 0, 0.024, 0, 0.018);
  cylinder(g, body, 0.055, 0.21, -0.085, 0.145, 0, 0.072);
  box(g, body, 0.28, 0.102, 0.13, 0.01, 0.285, 0, 0.046);
  box(g, steel, 0.27, 0.018, 0.134, 0.01, 0.285, 0, 0.006);
  cylinder(g, iron, 0.018, 0.024, -0.06, 0.285, 0.072).rotation.x = halfPi;
  // Mixing bowl + wire whisk
  lathe(g, steel, [[0, 0.042], [0.068, 0.042], [0.092, 0.09], [0.1, 0.175], [0.092, 0.175], [0.084, 0.095], [0.06, 0.052], [0, 0.052]],
    0.065, 0, 0, 32);
  rod(g, steel, [0.065, 0.24, 0], [0.065, 0.12, 0], 0.006);
  ring(g, steel, 0.036, 0.004, 0.065, 0.15, 0, false);
}

function pourOver(g, color) {
  const carafe = glass('#e8f1ef', 0.48, { roughness: 0.1 });
  box(g, wood('#b9824f'), 0.28, 0.018, 0.21, 0, 0.01, 0, 0.008);
  // Glass carafe with dark coffee inside + ceramic pour-over cone
  lathe(g, carafe, [[0, 0.02], [0.065, 0.02], [0.072, 0.065], [0.044, 0.14], [0.05, 0.165], [0.044, 0.165], [0.038, 0.14], [0.064, 0.065],
    [0.058, 0.026]], -0.045, 0, 0, 28);
  cylinder(g, '#3d2214', 0.06, 0.055, -0.045, 0.052, 0, 0.062);
  ring(g, carafe, 0.036, 0.006, -0.105, 0.095, 0, false);
  lathe(g, porcelain(color), [[0.032, 0.16], [0.062, 0.235], [0.055, 0.235], [0.026, 0.16]], -0.045, 0, 0, 28);
  // Small cream pitcher + cup
  lathe(g, porcelain(color), [[0, 0.02], [0.036, 0.02], [0.042, 0.07], [0.032, 0.11], [0.026, 0.11], [0.032, 0.065]], 0.075, 0, -0.02, 20);
  cylinder(g, porcelain('#fff9ee'), 0.028, 0.048, 0.075, 0.044, 0.055, 0.024);
}

function fruitBowl(g, color) {
  lathe(g, wood(color), [[0, 0], [0.078, 0], [0.145, 0.045], [0.162, 0.105], [0.146, 0.105], [0.128, 0.05], [0.07, 0.016], [0, 0.016]], 0,
    0, 0, 36);
  const fruits = [[-0.055, 0.095, 0.03, 0.044, '#e07b32'], [0.045, 0.098, 0.045, 0.043, '#c94938'], [0, 0.1, -0.048, 0.044, '#8ea848'],
    [-0.042, 0.138, -0.018, 0.04, '#ecc148'], [0.058, 0.125, -0.024, 0.042, '#dc6d34'], [0.004, 0.148, 0.028, 0.041, '#c64636']];
  for (const [x, y, z, r, col] of fruits) {
    ball(g, col, r, r * 0.94, r, x, y, z, 14);
    rod(g, '#523820', [x, y + r * 0.8, z], [x + 0.005, y + r * 1.15, z], 0.004, 0.003, 5);
  }
}

function knifeAndBoard(g, color) {
  const board = wood(color), bread = '#d99e5e';
  box(g, board, 0.34, 0.028, 0.24, 0.01, 0.014, 0.01, 0.008);
  // Loaf & slice
  ball(g, bread, 0.092, 0.058, 0.068, -0.03, 0.065, 0.015, 16);
  box(g, '#f3deb6', 0.018, 0.072, 0.095, 0.075, 0.062, 0.015, 0.008).rotation.z = -0.25;
  // Angled wooden knife block at back-right
  const kb = group(g, 0.11, 0.095, -0.075);
  kb.rotation.x = 0.32;
  box(kb, wood(shade(color, -0.1)), 0.095, 0.17, 0.072, 0, 0, 0, 0.008);
  for (const x of [-0.026, 0, 0.026]) {
    box(kb, iron, 0.016, 0.072, 0.022, x, 0.115, 0, 0.005);
  }
}

function dutchOvens(g, color) {
  const potMat = porcelain(color), gold = metal(brass), oak = wood('#c48e59');
  // Cast iron Dutch oven with side handles & lid knob
  cylinder(g, potMat, 0.112, 0.118, -0.09, 0.062, 0, 0.106);
  disk(g, potMat, 0.118, 0.024, -0.09, 0.13, 0);
  ball(g, gold, 0.018, 0.014, 0.018, -0.09, 0.155, 0);
  for (const s of [-1, 1]) ring(g, potMat, 0.024, 0.008, -0.09 + s * 0.115, 0.1, 0);
  // Small spice tray + 3 corked spice jars
  box(g, oak, 0.17, 0.024, 0.18, 0.12, 0.014, 0, 0.006);
  for (const [x, z, spice] of [[0.08, -0.03, '#b85a38'], [0.15, -0.03, '#728d52'], [0.115, 0.045, '#dfa443']]) {
    cylinder(g, spice, 0.024, 0.078, x, 0.064, z);
    cylinder(g, '#c59867', 0.019, 0.022, x, 0.114, z);
  }
}

function washer(g, color) {
  const body = porcelain(color);

  box(g, iron, 0.6, 0.05, 0.58, 0, 0.025, 0, 0.01);
  box(g, body, 0.68, 0.87, 0.66, 0, 0.48, 0, 0.028);
  // Top control fascia
  box(g, shade(color, -0.05), 0.65, 0.14, 0.03, 0, 0.82, 0.324, 0.01);
  box(g, iron, 0.18, 0.055, 0.016, 0.16, 0.82, 0.338, 0.006);
  cylinder(g, chrome(), 0.036, 0.032, -0.02, 0.82, 0.34).rotation.x = halfPi;
  box(g, shade(color, 0.02), 0.18, 0.082, 0.024, -0.21, 0.82, 0.332, 0.008);
  // Porthole door with chrome rim & dark drum glass
  const r = 0.2;
  cylinder(g, chrome(), r, 0.048, 0, 0.44, 0.332, r, 40).rotation.x = halfPi;
  cylinder(g, porcelain('#4a5860'), r - 0.034, 0.052, 0, 0.44, 0.336, r - 0.034, 40).rotation.x = halfPi;
  ring(g, chrome(), r - 0.015, 0.018, 0, 0.44, 0.354, false);
}

function clothesDryer(g, color) {
  const body = porcelain(color);

  box(g, iron, 0.6, 0.05, 0.58, 0, 0.025, 0, 0.01);
  box(g, body, 0.68, 0.87, 0.66, 0, 0.48, 0, 0.028);
  // Top control fascia
  box(g, shade(color, -0.05), 0.65, 0.14, 0.03, 0, 0.82, 0.324, 0.01);
  box(g, iron, 0.18, 0.055, 0.016, 0.16, 0.82, 0.338, 0.006);
  cylinder(g, chrome(), 0.036, 0.032, -0.02, 0.82, 0.34).rotation.x = halfPi;

  // Porthole door with chrome rim & dark drum glass
  const r = 0.22;
  cylinder(g, chrome(), r, 0.048, 0, 0.44, 0.332, r, 40).rotation.x = halfPi;
  cylinder(g, porcelain('#373b3e'), r - 0.034, 0.052, 0, 0.44, 0.336, r - 0.034, 40).rotation.x = halfPi;
  ring(g, chrome(), r - 0.015, 0.018, 0, 0.44, 0.354, false);
}

function soakingTub(g, color) {
  const m = porcelain(color);

  const tub = lathe(g, m, [[0, 0.022], [0.61, 0.022], [0.652, 0.066], [0.895, 0.554], [0.921, 0.642], [0.901, 0.667], [0.812, 0.668], [0.78,
    0.633], [0.566, 0.199], [0.511, 0.136], [0, 0.128]], 0, 0, 0, 72);
  tub.scale.z = 0.482;
  cylinder(g, chrome(), 0.042, 0.03, 0.306, 0.133, 0);
  faucet(g, 0.652, -0.41);
}

function glassShower(g, color) {
  box(g, enamel(), 1, 0.121, 1, 0, 0.061, 0, 0.02);
  box(g, '#c4ccc8', 0.98, 2.04, 0.044, 0, 1.123, -0.461);
  const pane = glass('#8ac2c6', 0.22);
  for (const s of [-1, 1]) {
    box(g, pane, 0.02, 2, 0.967, s * 0.472, 1.124, 0);
    for (const t of [-1, 1]) box(g, metal(color), 0.032, 2.055, 0.032, 0.469 * s, 1.134, 0.469 * t);
    box(g, metal(color), 0.031, 0.039, 0.951, s * 0.469, 2.14, 0);
    box(g, metal(color), 0.951, 0.039, 0.031, 0, 2.14, s * 0.469);
  }
  box(g, pane, 0.926, 2.02, 0.02, 0, 1.131, 0.471);
  box(g, metal(color), 0.025, 0.42, 0.024, 0.351, 1.12, 0.514);
  tube(g, metal(color), [[0, 0.957, -0.422], [0, 1.937, -0.408], [0, 2.037, -0.156]], 0.022);
  disk(g, metal(color), 0.156, 0.037, 0, 2.009, -0.146);
  box(g, metal(color), 0.273, 0.063, 0.076, 0, 1, -0.395, 0.021);
}

function toilet(g, color) {
  const m = porcelain(color);

  lathe(g, m, [[0, 0], [0.156, 0], [0.144, 0.208], [0.207, 0.322], [0.21, 0.404], [0, 0.404]], 0, 0, 0.079).scale.z = 1.37;
  box(g, m, 0.412, 0.441, 0.218, 0, 0.605, -0.263, 0.047);
  box(g, m, 0.424, 0.061, 0.225, 0, 0.842, -0.26, 0.027);
  box(g, m, 0.237, 0.423, 0.364, 0, 0.224, -0.125, 0.035);
  cylinder(g, chrome(), 0.039, 0.015, 0, 0.873, -0.259);
  disk(g, '#aaa7a1', 0.21, 0.028, 0, 0.42, 0.091).scale.z = 1.389;
  disk(g, m, 0.213, 0.035, 0, 0.448, 0.091).scale.z = 1.383;
}

function doubleVanity(g, color) {
  const oak = wood(color), frame = wood(color, true), gold = metal(brass);
  box(g, '#524d45', 1.54, 0.12, 0.48, 0, 0.06, -0.02, 0.01);
  box(g, wood(shade(color, -0.08)), 1.62, 0.76, 0.54, 0, 0.5, -0.01, 0.012);
  box(g, enamel(), 1.64, 0.058, 0.58, 0, 0.91, 0, 0.014);
  // Center stack of 3 drawers + twin cabinet doors on left/right
  for (let j = 0; j < 3; j++) {
    box(g, oak, 0.42, 0.22, 0.034, 0, 0.25 + j * 0.24, 0.268, 0.008);
    box(g, gold, 0.12, 0.016, 0.024, 0, 0.26 + j * 0.24, 0.295, 0.005);
  }
  for (const s of [-1, 1]) {
    box(g, frame, 0.54, 0.7, 0.034, s * 0.51, 0.49, 0.268, 0.008);
    box(g, gold, 0.016, 0.14, 0.024, s * 0.3, 0.56, 0.295, 0.005);
    // Basin & brass faucet
    box(g, enamel(), 0.5, 0.048, 0.34, s * 0.46, 0.945, 0.03, 0.024);
    box(g, '#d8d6d0', 0.44, 0.022, 0.28, s * 0.46, 0.964, 0.03, 0.012);
    faucet(g, 0.93, -0.18, s * 0.46, gold);
  }
}

function clawfootTub(g, color) {
  const m = porcelain(color);

  const gold = metal(brass);
  const tub = lathe(g, m, [[0, 0.12], [0.58, 0.12], [0.65, 0.17], [0.86, 0.58], [0.9, 0.68], [0.85, 0.71], [0.78, 0.68], [0.74, 0.63],
    [0.55, 0.24], [0.5, 0.2], [0, 0.19]], 0, 0, 0, 64);
  tub.scale.z = 0.465;
  // Four brass claw feet
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      rod(g, gold, [sx * 0.52, 0.025, sz * 0.26], [sx * 0.46, 0.17, sz * 0.22], 0.032, 0.026);
      ball(g, gold, 0.042, 0.028, 0.042, sx * 0.53, 0.026, sz * 0.27);
    }
  // Standing brass bath faucet tucked neatly beside head of tub
  cylinder(g, gold, 0.022, 0.84, -0.78, 0.42, -0.26);
  disk(g, gold, 0.065, 0.022, -0.78, 0.011, -0.26);
  tube(g, gold, [[-0.78, 0.82, -0.26], [-0.78, 0.92, -0.26], [-0.7, 0.93, -0.16], [-0.64, 0.84, -0.1]], 0.015);
  rod(g, gold, [-0.84, 0.76, -0.26], [-0.72, 0.76, -0.26], 0.012);
  // Wooden bath caddy across tub with candle & rolled towel
  box(g, wood('#c58c55'), 0.26, 0.026, 0.82, 0.08, 0.705, 0, 0.008);
  cylinder(g, porcelain('#f6ead5'), 0.038, 0.072, 0.06, 0.754, -0.16);
  ball(g, flame('#ffcc66'), 0.008, 0.018, 0.008, 0.06, 0.804, -0.16);
  cylinder(g, cloth('#8fa89f'), 0.052, 0.19, 0.09, 0.765, 0.16).rotation.z = halfPi;
}

function mirrorCabinet(g, color) {
  const oak = wood(color);
  box(g, oak, 0.78, 0.84, 0.16, 0, 0.42, 0.08, 0.012);
  // Lower open shelf recess + two apothecary bottles
  box(g, wood(shade(color, -0.1)), 0.72, 0.18, 0.13, 0, 0.11, 0.095, 0.004);
  box(g, oak, 0.78, 0.028, 0.16, 0, 0.21, 0.08, 0.005);
  cylinder(g, '#8d5330', 0.028, 0.11, -0.2, 0.08, 0.11);
  cylinder(g, '#7b998a', 0.024, 0.09, -0.12, 0.07, 0.11);
  cylinder(g, porcelain('#f6efe2'), 0.03, 0.07, 0.18, 0.06, 0.11);
  // Upper mirrored door
  box(g, oak, 0.74, 0.58, 0.024, 0, 0.52, 0.165, 0.008);
  box(g, tone('#bdd0d0', null, { roughness: 0.12, metalness: 0.06 }), 0.69, 0.53, 0.01, 0, 0.52, 0.178, 0.004);
  box(g, '#dce8e6', 0.045, 0.36, 0.002, -0.12, 0.54, 0.184).rotation.z = -0.52;
}

function laptop(g, color) {
  const w = 0.425, h = w * 0.598;
  const t = 0.014;
  const m = aluminium(color);
  const screen = group(g, 0, h * 0.5 + 0.021, -0.128);
  screen.rotation.x = -0.184;
  box(screen, m, w, h, t, 0, 0, 0, t * 0.34);
  plane(screen, tone('#ffffff', sunset, { emissive: '#ffffff', emissiveIntensity: 0.3 }), w * 0.963, h * 0.904, 0, 0.009, t * 0.51);

  const k = group(g, 0, 0.011, 0.019);
  box(k, m, 0.427, 0.024, 0.284, 0, 0, 0, 0.011);
  box(k, '#b8babe', 0.142, 0.003, 0.071, 0, 0.013, 0.087);
  keys(k, iron, -0.05);
}

function desktopPC(g, color) {
  const w = 0.697, h = w * 0.598;
  const t = 0.036;
  const m = metal(color);
  const screen = group(g, 0, h * 0.5 + 0.146, -0.043);

  box(screen, m, w, h, t, 0, 0, 0, t * 0.34);
  plane(screen, tone('#ffffff', sunset, { emissive: '#ffffff', emissiveIntensity: 0.3 }), w * 0.963, h * 0.904, 0, 0.009, t * 0.51);

  cylinder(g, m, 0.033, 0.213, 0, 0.104, -0.062);
  box(g, m, w * 0.48, 0.029, 0.234, 0, 0.016, -0.022, 0.013);

  const k = group(g, 0, 0.011, 0.161);
  box(k, m, 0.427, 0.024, 0.147, 0, 0, 0, 0.011);
  keys(k, cream, 0);
}

function officePrinter(g, color) {
  const body = porcelain(color);
  box(g, body, 0.46, 0.16, 0.34, 0, 0.08, 0, 0.022);
  box(g, iron, 0.42, 0.035, 0.14, 0, 0.14, 0.11, 0.008);
  box(g, glow('#88c8b0', 0.7), 0.06, 0.016, 0.008, 0.14, 0.145, 0.178);
  // Angled rear paper input tray with crisp paper stack
  const tray = group(g, 0, 0.17, -0.1);
  tray.rotation.x = -0.32;
  box(tray, '#787b7d', 0.26, 0.11, 0.02, 0, 0, -0.01, 0.005);
  box(tray, '#fffcf5', 0.22, 0.12, 0.014, 0, 0.015, 0.008);
  // Front output tray with printed page
  box(g, '#787b7d', 0.28, 0.016, 0.12, 0, 0.03, 0.2, 0.004);
  box(g, '#fffcf5', 0.21, 0.004, 0.15, 0, 0.042, 0.21);
}

function gameConsole(g, color) {
  const body = metal(color);
  box(g, body, 0.36, 0.068, 0.24, 0, 0.036, -0.02, 0.014);
  box(g, '#f5f2eb', 0.364, 0.018, 0.244, 0, 0.066, -0.02, 0.008);
  box(g, glow('#6ac5e8', 0.9), 0.14, 0.008, 0.008, -0.06, 0.042, 0.103);
  // Two ergonomic wireless controllers in front
  for (const [x, rot, padCol] of [[-0.1, 0.16, '#f4efe6'], [0.11, -0.2, '#45484c']]) {
    const pad = group(g, x, 0.024, 0.12);
    pad.rotation.y = rot;
    box(pad, padCol, 0.13, 0.028, 0.072, 0, 0, 0, 0.014);
    for (const s of [-1, 1]) {
      rod(pad, padCol, [s * 0.05, 0, 0], [s * 0.065, -0.005, 0.048], 0.018, 0.016);
      cylinder(pad, iron, 0.011, 0.012, s * 0.026, 0.018, 0.005);
    }
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  television: { color: '#2f3335', make: television }, fridge: { color: '#98b7af', make: fridge },
  kitchenSink: { color: '#839788', make: (g, color) => cabinet(g, 'sink', color) },
  rangeOven: { color: '#efebe2', make: rangeOven },
  kitchenCounter: { color: '#839788', make: (g, color) => cabinet(g, 'counter', color) },
  wallCabinet: { color: '#d9c5a5', make: (g, color) => cabinet(g, 'wallUnit', color) },
  kettle: { color: '#cf6947', make: kettle }, toaster: { color: '#edb554', make: toaster },
  microwave: { color: '#ebe4d6', make: microwave }, kitchenIsland: { color: '#798e82', make: kitchenIsland },
  rangeHood: { color: '#d9d5cc', make: rangeHood }, dishwasher: { color: '#d8d8d4', make: dishwasher },
  espresso: { color: '#b85c42', make: espresso }, standMixer: { color: '#87a89c', make: standMixer },
  pourOver: { color: '#e9dcc6', make: pourOver }, fruitBowl: { color: '#c88c56', make: fruitBowl },
  knifeAndBoard: { color: '#a66e43', make: knifeAndBoard }, dutchOvens: { color: '#c8603c', make: dutchOvens },
  washer: { color: '#f0ece4', make: washer }, clothesDryer: { color: '#e6e1d7', make: clothesDryer },
  soakingTub: { color: '#fffaf0', make: soakingTub },
  vanitySink: { color: '#be875d', make: (g, color) => cabinet(g, 'bathSink', color) },
  glassShower: { color: '#49504e', make: glassShower }, toilet: { color: '#f7f4ee', make: toilet },
  doubleVanity: { color: '#b88255', make: doubleVanity }, clawfootTub: { color: '#f5efe2', make: clawfootTub },
  mirrorCabinet: { color: '#c79665', make: mirrorCabinet }, laptop: { color: '#979e9f', make: laptop },
  desktopPC: { color: '#dad4ca', make: desktopPC }, officePrinter: { color: '#e5e0d6', make: officePrinter },
  gameConsole: { color: '#3a3d40', make: gameConsole },
});
