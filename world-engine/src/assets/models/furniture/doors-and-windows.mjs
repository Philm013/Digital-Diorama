/*
 * Furniture: doors, windows, a staircase, fences and other parts of a house.
 * After the "Roomly" collection.
 */
import * as THREE from 'three';
import { ball, both, box, brass, cylinder, earth, flame, glass, gloss, halfPi, iron, mesh, metal, pieces, plain, plane, ring,
  rod, shade, sheet, sides, steps, stone, tau, tone, wood } from './kit.mjs';

// The front of the wall is z = 0; frames reach through its thickness.
const thickness = 0.16;

const pane = (g, w, h) => plane(g, glass('#d9ecf2', 0.3, both), w, h, 0, h / 2, -0.04);

/** what stands round an opening w by h: the lining in the wall and the moulding on its face */
function casing(g, m, w, h) {
  for (const sign of [-1, 1]) {
    box(g, m, 0.074, h + 0.018, 0.18, sign * (w / 2 - 0.035), h / 2, -0.073, 0.005);
    box(g, m, 0.089, h + 0.021, 0.058, sign * (w / 2 + 0.006), h / 2, 0.024, 0.006);
  }
  box(g, m, w, 0.071, 0.176, 0, h - 0.034, -0.076, 0.004);
  box(g, m, w + 0.104, 0.074, 0.057, 0, h + 0.011, 0.027, 0.006);
}

/** glass between bars: `lights` panes side by side, with cross bars at shares of the height */
function glazing(g, m, w, h, lights, bars) {
  pane(g, w, h);
  for (let i = 1; i < lights; i++) box(g, m, 0.065, h, 0.075, w * (i / lights - 0.5), h / 2, -0.034, 0.004);
  for (const at of bars) box(g, m, w, 0.053, 0.06, 0, h * at, -0.033, 0.003);
}

function windowSill(g, m, w) {
  box(g, m, w + 0.231, 0.064, 0.331, 0, -0.031, 0.014, 0.008);
  box(g, m, w + 0.088, 0.071, 0.038, 0, -0.096, 0.019, 0.006);
  box(g, m, w, 0.08, 0.172, 0, 0.039, -0.074, 0.004);
}

function curtain(g, side, sill, w, h) {
  sheet(g, tone('#fff3dc', null, both), steps(68, 44), plain() ? 6 : 22, (across, v) => {
    const u = across - 0.5, ripple = u * tau * 5.4 + v * v * 0.24;
    const x = side * (w * 0.5 + 0.038 * Math.sin(v * Math.PI) + 0.035) + u * (0.493 + 0.091 * (1 - v) + 0.046 * Math.cos(tau * v));
    const y = 0.047 - sill + (sill + h + 0.078) * v + 0.021 * Math.cos(ripple) * (1 - v) + 0.008 * Math.cos(33 * u);
    return [x, y, 0.141 + 0.055 * Math.sin(ripple) + 0.008 * Math.cos(u * 6) + (1 - v) * 0.021];
  });
  for (let j = -2; j <= 2; j++) ring(g, metal('#b7935d'), 0.033, 0.005, (w / 2 + 0.036) * side + j * 0.1, h + 0.131, 0.14, false).rotation.y = halfPi;
}

/** a piece of wall w by h around an opening, which `hole` draws */
function around(g, m, w, h, hole) {
  const wall = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([x, y]) => new THREE.Vector2(x, y))), cut = new THREE.Path();
  hole(cut);
  wall.holes.push(cut);
  mesh(g, m, new THREE.ExtrudeGeometry(wall, { depth: thickness + 0.008, bevelEnabled: false, curveSegments: sides(w / 2, 32) }), 0, 0, -thickness - 0.004);
}

/** a wall w by h with a round-headed opening and its moulding; gives the opening's radius and where its arch springs */
function arched(g, color, w, h) {
  const r = w / 2 - 0.06, spring = h - r - 0.06, trim = gloss(shade(color, 0.03));
  around(g, gloss(color), w + 0.02, h + 0.02, (s) => {
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, spring);
    s.absarc(0, spring, r, 0, Math.PI, false);
    s.closePath();
  });
  mesh(g, trim, new THREE.TorusGeometry(r + 0.03, 0.036, sides(0.036, 10), sides(r, 36), Math.PI), 0, spring, 0.022).scale.z = 0.6;
  for (const s of [-1, 1]) box(g, trim, 0.072, spring + 0.02, 0.054, s * (r + 0.03), spring / 2, 0.016, 0.006);
  return [r, spring];
}

function fireplace(g, color) {
  const body = stone(color, 'plaster-smooth'), oak = wood('#b57c4b'), brick = stone('#614135', 'brick-dark');

  // Raised hearth slab
  box(g, stone('#cfc6b8', 'rock-sandstone'), 1.56, 0.08, 0.56, 0, 0.04, 0, 0.016);
  // Plastered surround pillars & lintel around recessed brick firebox
  box(g, body, 1.44, 1.1, 0.2, 0, 0.63, -0.16, 0.014);
  for (const s of [-1, 1]) box(g, body, 0.34, 1.1, 0.44, s * 0.55, 0.63, -0.04, 0.014);
  box(g, body, 1.44, 0.34, 0.44, 0, 1.01, -0.04, 0.014);
  // Brick firebox, cast-iron grate, logs and a fire
  box(g, brick, 0.78, 0.74, 0.28, 0, 0.45, -0.05, 0.006);
  box(g, '#2e2420', 0.7, 0.68, 0.12, 0, 0.43, 0.02);
  for (let i = -2; i <= 2; i++) rod(g, iron, [i * 0.11, 0.14, 0.16], [i * 0.11, 0.26, 0.16], 0.01);
  rod(g, iron, [-0.26, 0.2, 0.16], [0.26, 0.2, 0.16], 0.012);
  for (const [x, rot] of [[-0.1, 0.2], [0.08, -0.25], [0, 0.05]]) {
    const log = cylinder(g, '#593b27', 0.048, 0.38, x, 0.18, 0.08, 0.044, 10);
    log.rotation.set(halfPi, rot, halfPi);
  }
  ball(g, flame('#ff9836', 1.5), 0.12, 0.22, 0.08, 0, 0.34, 0.08, 12);
  ball(g, flame('#ffd866', 1.8), 0.07, 0.15, 0.06, 0.04, 0.36, 0.09, 10);
  // Thick oak mantel shelf, its top at 1.24 m
  box(g, oak, 1.56, 0.095, 0.48, 0, 1.192, -0.02, 0.014);
}

function stairs(g, color) {
  const tread = wood(color), post = wood(shade(color, -0.07), true);
  const count = 11, w = 1.06, d = 2.38, h = 2.52;

  // Dual diagonal timber stringers
  for (const s of [-1, 1]) {
    rod(g, post, [s * (w / 2 - 0.05), 0.08, d / 2 - 0.1], [s * (w / 2 - 0.05), h - 0.06, -d / 2 + 0.1], 0.055);
  }
  // Thick chamfered oak treads
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    box(g, tread, w, 0.055, d / count + 0.04, 0, t * h, d / 2 - t * d, 0.01);
  }
  // Left & right handrails with newel posts & vertical balusters
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.02);
    box(g, post, 0.065, 0.94, 0.065, x, 0.52, d / 2 - 0.08, 0.01);
    box(g, post, 0.065, 0.94, 0.065, x, h + 0.34, -d / 2 + 0.08, 0.01);
    rod(g, tread, [x, 0.98, d / 2 - 0.08], [x, h + 0.8, -d / 2 + 0.08], 0.028);
    for (let i = 1; i < count; i++) {
      const t = i / count, y0 = t * h, z = d / 2 - t * d;
      rod(g, iron, [x, y0 + 0.02, z], [x, y0 + 0.86, z], 0.011);
    }
  }
}

function pillar(g, color) {
  const shaft = stone(color, 'smooth-lime-plaster'), foot = stone(shade(color, -0.03), 'smooth-lime-plaster');
  box(g, foot, 0.42, 0.16, 0.42, 0, 0.08, 0, 0.012);
  box(g, shaft, 0.36, 0.1, 0.36, 0, 0.2, 0, 0.01);
  box(g, shaft, 0.3, 2.38, 0.3, 0, 1.44, 0, 0.014);
  box(g, shaft, 0.36, 0.09, 0.36, 0, 2.68, 0, 0.01);
  box(g, foot, 0.42, 0.12, 0.42, 0, 2.8, 0, 0.012);
}

/** capped square posts at the ends of a fence w long */
function endPosts(g, color, w) {
  for (const s of [-1, 1]) {
    box(g, wood(color, true), 0.11, 1.18, 0.11, s * (w / 2 - 0.05), 0.59, 0, 0.01);
    box(g, wood(shade(color, 0.03)), 0.14, 0.055, 0.14, s * (w / 2 - 0.05), 1.19, 0, 0.012);
  }
}

function picketFence(g, color) {
  const w = 1.86, paint = wood(color, true), rail = wood(color);
  endPosts(g, color, w);
  for (const y of [0.28, 0.88]) box(g, rail, w - 0.12, 0.065, 0.038, 0, y, -0.015, 0.006);
  for (let i = -5; i <= 5; i++) {
    box(g, paint, 0.115, 1.06, 0.026, i * 0.152, 0.57, 0.02, 0.008);
  }
}

function gardenWall(g, color) {
  const stones = [color, shade(color, -0.06), shade(color, 0.05), '#bdb5a6'].map((c) => stone(c, 'rock-pale'));

  // 4 staggered rustic stone masonry courses
  for (let row = 0; row < 4; row++) {
    const cols = row % 2 ? 5 : 6, bw = 1.8 / cols;
    for (let c = 0; c < cols; c++) {
      const x = -0.9 + (c + 0.5) * bw;
      box(g, stones[(row * 5 + c) % 4], bw - 0.016, 0.21, 0.3, x, 0.11 + row * 0.21, c % 2 ? 0.005 : -0.005, 0.032);
    }
  }
  // Wide flat limestone coping stones along top
  for (let i = -1; i <= 1; i++) {
    box(g, stone(shade(color, 0.09), 'rock-sandstone'), 0.6, 0.072, 0.35, i * 0.615, 0.92, 0, 0.016);
  }
}

function gardenGate(g, color) {
  const w = 1.24, paint = wood(color, true), rail = wood(color);
  endPosts(g, color, w);

  // Framed picket gate leaf with a diagonal brace and black iron strap hinges
  for (const y of [0.26, 0.92]) box(g, rail, w - 0.24, 0.065, 0.038, 0, y, -0.01, 0.006);
  rod(g, rail, [-(w / 2 - 0.16), 0.26, -0.01], [w / 2 - 0.16, 0.92, -0.01], 0.028);
  for (let i = -3; i <= 3; i++) {
    box(g, paint, 0.11, 1.04, 0.026, i * 0.138, 0.6, 0.02, 0.008);
  }
  for (const y of [0.32, 0.88]) box(g, iron, 0.24, 0.036, 0.018, -(w / 2 - 0.2), y, 0.036, 0.004);
  box(g, iron, 0.08, 0.08, 0.04, w / 2 - 0.18, 0.64, 0.042, 0.008);
}

function porchSteps(g, color) {
  const cedar = wood(color), side = wood(shade(color, -0.08));

  for (let i = 0; i < 3; i++) {
    const h = 0.18 + i * 0.18, z = 0.32 - i * 0.32;
    box(g, side, 1.48, h - 0.03, 0.31, 0, (h - 0.03) / 2, z, 0.008);
    box(g, cedar, 1.56, 0.042, 0.34, 0, h - 0.015, z + 0.01, 0.01);
  }
}

function pictureWindow(g, color, { sill }) {
  const w = 2.68, h = 1.7, rail = metal('#765335'), m = gloss(color);
  glazing(g, m, w, h, 3, [0.584]);
  windowSill(g, m, w);
  casing(g, m, w, h);
  rod(g, rail, [-w / 2 - 0.395, h + 0.142, 0.14], [w / 2 + 0.395, h + 0.142, 0.14], 0.021);
  for (const sign of [-1, 1]) {
    ball(g, rail, 0.041, 0.041, 0.041, sign * (w / 2 + 0.395), h + 0.142, 0.14);
    rod(g, rail, [sign * (w / 2 + 0.292), h + 0.142, -0.02], [sign * (w / 2 + 0.292), h + 0.142, 0.144], 0.016);
    curtain(g, sign, sill, w, h);
  }
}

function sashWindow(g, color) {
  const w = 1.32, h = 1.5, m = gloss(color);
  glazing(g, m, w, h, 2, [0.5]);
  windowSill(g, m, w);
  casing(g, m, w, h);
}

function bayWindow(g, color) {
  const w = 1.66, h = 2.23, m = gloss(color);
  glazing(g, m, w, h, 2, [0.31, 0.66]);
  windowSill(g, m, w);
  casing(g, m, w, h);
}

function archWindow(g, color) {
  const w = 1.44, h = 1.94, [r, spring] = arched(g, color, w, h), m = gloss(color);
  pane(g, w - 0.06, h - 0.06);
  // Vertical & horizontal mullions + radiating fanlight spokes
  box(g, m, 0.048, h - 0.08, 0.05, 0, h / 2, -0.04, 0.003);
  for (const y of [spring, spring * 0.5]) box(g, m, w - 0.08, 0.048, 0.05, 0, y, -0.04, 0.003);
  for (const a of [Math.PI * 0.25, Math.PI * 0.75]) {
    rod(g, m, [0, spring, -0.04], [Math.cos(a) * r, spring + Math.sin(a) * r, -0.04], 0.018);
  }
  box(g, m, w + 0.18, 0.062, 0.3, 0, -0.03, 0.012, 0.008);
}

function roundWindow(g, color) {
  const w = 1.06, r = w / 2 - 0.07, m = gloss(color);
  around(g, stone('#f5efe3', 'smooth-lime-plaster'), w + 0.02, w + 0.02, (s) => s.absarc(0, w / 2, r, 0, tau, false));
  pane(g, w - 0.06, w - 0.06);
  ring(g, m, r + 0.018, 0.044, 0, w / 2, 0.015, false).scale.z = 1.6;
  box(g, m, 0.04, r * 2, 0.048, 0, w / 2, -0.03, 0.004);
  box(g, m, r * 2, 0.04, 0.048, 0, w / 2, -0.03, 0.004);
}

function cottageWindow(g, color) {
  const w = 1.38, h = 1.42, m = gloss('#fcf7ed'), shutter = wood(color, true);
  pane(g, w, h);
  box(g, m, 0.056, h, 0.064, 0, h / 2, -0.034, 0.004);
  box(g, m, w, 0.052, 0.06, 0, h * 0.52, -0.033, 0.003);
  for (const s of [-1, 1]) {
    box(g, m, 0.072, h + 0.02, 0.18, s * (w / 2 - 0.035), h / 2, -0.072, 0.005);
    box(g, m, 0.084, h + 0.02, 0.056, s * (w / 2 + 0.006), h / 2, 0.022, 0.006);
    // Flanking painted louvered shutters
    const sx = s * (w / 2 + 0.24);
    box(g, shutter, 0.34, h + 0.02, 0.036, sx, h / 2, 0.03, 0.008);
    for (let i = 0; i < 11; i++) {
      box(g, wood(shade(color, -0.05)), 0.26, 0.032, 0.028, sx, 0.14 + i * 0.114, 0.046, 0.003).rotation.x = 0.32;
    }
  }
  box(g, m, w, 0.07, 0.175, 0, h - 0.034, -0.075, 0.004);
  box(g, m, w + 0.1, 0.072, 0.056, 0, h + 0.01, 0.026, 0.006);
  box(g, m, w + 0.2, 0.062, 0.32, 0, -0.03, 0.015, 0.008);
  // Flower box under the sill
  box(g, wood('#a86f44'), w - 0.12, 0.2, 0.22, 0, -0.16, 0.14, 0.014);
  box(g, earth, w - 0.2, 0.04, 0.16, 0, -0.07, 0.14);
  const blooms = ['#df7457', '#edb94b', '#fff5de', '#9f7dc4'];
  for (let i = 0; i < 11; i++) {
    const fx = -(w / 2 - 0.18) + (i / 10) * (w - 0.36);
    ball(g, i % 2 ? '#4c7b3e' : '#649147', 0.08, 0.075, 0.08, fx, -0.01, 0.14 + ((i % 3) - 1) * 0.03, 8);
    ball(g, blooms[i % 4], 0.038, 0.038, 0.038, fx, 0.06, 0.16 + (i % 2) * 0.03, 8);
  }
}

/** a round handle on its plate; `pair` gives the leaf beside it one too */
function knob(g, x, pair = false) {
  box(g, metal(iron), 0.055, 0.159, 0.023, x, 1.061, 0.022, 0.013);
  for (const at of pair ? [x, -x] : [x]) ball(g, metal(brass), 0.044, 0.044, 0.044, at, 1.085, 0.054);
}

function panelDoor(g, color) {
  const w = 1.04, h = 2.25, m = wood(color, true);
  box(g, wood(shade(color, -0.055), true), w, h, 0.093, 0, h / 2, -0.079);
  for (const x of [-1, 1]) {
    for (const [y, height] of [[0.476, 0.685], [1.508, 1.205]]) {
      box(g, m, w * 0.37, height, 0.042, x * w * 0.218, y, -0.012, 0.021);
      box(g, wood(shade(color, -0.018), true), w * 0.311, height - 0.061, 0.021, x * w * 0.218, y, 0.007, 0.01);
    }
  }
  knob(g, w / 2 - 0.16);
  casing(g, m, w, h);
}

function frenchDoors(g, color) {
  const w = 1.62, h = 2.34, m = gloss(color);
  glazing(g, m, w, h, 2, [0.31, 0.66]);
  for (const s of [-1, 1]) box(g, m, 0.795, 0.41, 0.068, s * 0.407, 0.215, -0.054, 0.014);
  knob(g, 0.07, true);
  casing(g, m, w, h);
}

const doorway = (g, color) => casing(g, gloss(color), 1.28, 2.3);

function patioSlider(g, color) {
  const w = 2.38, h = 2.34, m = metal(color);
  pane(g, w, h);
  for (const s of [-1, 1]) {
    box(g, m, 0.072, h, 0.18, s * (w / 2 - 0.035), h / 2, -0.072, 0.005);
    box(g, m, 0.082, h + 0.02, 0.048, s * (w / 2 + 0.004), h / 2, 0.018, 0.005);
  }
  box(g, m, w, 0.072, 0.18, 0, h - 0.035, -0.072, 0.005);
  box(g, m, w + 0.08, 0.072, 0.048, 0, h + 0.006, 0.018, 0.005);
  box(g, m, w, 0.042, 0.18, 0, 0.021, -0.072, 0.004);
  // Sliding door stiles & sleek bar pulls
  for (const x of [-w / 6, w / 6]) box(g, m, 0.056, h - 0.08, 0.065, x, h / 2, -0.045, 0.004);
  box(g, m, 0.05, h - 0.08, 0.065, 0, h / 2, -0.01, 0.004);
  for (const s of [-1, 1]) box(g, metal('#c4c6c5'), 0.016, 0.34, 0.032, s * 0.072, 1.04, 0.025, 0.006);
}

const archway = (g, color) => arched(g, color, 1.36, 2.32);

function barnDoor(g, color) {
  const w = 1.18, h = 2.3;
  const planks = wood(color, true), brace = wood(shade(color, -0.05)), rail = metal(iron);
  // Doorway surround trim inside opening
  for (const s of [-1, 1]) box(g, '#f5eee0', 0.075, h, 0.17, s * (w / 2 - 0.035), h / 2, -0.076, 0.004);
  box(g, '#f5eee0', w, 0.072, 0.17, 0, h - 0.035, -0.076, 0.004);
  // Rustic X-braced timber slab mounted just proud of wall face
  box(g, planks, w + 0.06, h - 0.06, 0.052, 0, (h - 0.06) / 2 + 0.02, 0.046, 0.008);
  for (const s of [-1, 1]) {
    box(g, brace, 0.11, h - 0.06, 0.024, s * (w / 2 - 0.025), (h - 0.06) / 2 + 0.02, 0.076, 0.004);
  }
  for (const y of [0.1, 1.12, h - 0.1]) box(g, brace, w + 0.04, 0.11, 0.024, 0, y, 0.076, 0.004);
  rod(g, brace, [-w / 2 + 0.08, 0.16, 0.076], [w / 2 - 0.08, 1.06, 0.076], 0.038);
  rod(g, brace, [w / 2 - 0.08, 0.16, 0.076], [-w / 2 + 0.08, 1.06, 0.076], 0.038);
  // Wide overhead black iron barn-door sliding track & roller wheels
  box(g, rail, w + 0.78, 0.048, 0.024, 0.28, h + 0.08, 0.052, 0.004);
  for (const s of [-1, 1]) {
    box(g, rail, 0.042, 0.24, 0.018, s * (w * 0.34), h - 0.04, 0.078, 0.004);
    cylinder(g, rail, 0.052, 0.026, s * (w * 0.34), h + 0.08, 0.076).rotation.x = halfPi;
  }
  box(g, rail, 0.028, 0.28, 0.048, -w / 2 + 0.15, 1.04, 0.1, 0.008);
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  fireplace: { color: '#efe5d6', make: fireplace }, stairs: { color: '#c58c56', make: stairs },
  pillar: { color: '#efe8da', make: pillar }, picketFence: { color: '#f3ecde', make: picketFence },
  gardenWall: { color: '#ada598', make: gardenWall }, gardenGate: { color: '#f3ecde', make: gardenGate },
  porchSteps: { color: '#b47b4a', make: porchSteps }, pictureWindow: { color: '#fffaf1', make: pictureWindow, own: { sill: { type: 'range', default: 0.85, min: 0.2, max: 1.4, step: 0.05, label: 'Sill height', affects: 'geometry',
    describe: 'How high the window sits, for curtains that reach the floor (m).' } } },
  sashWindow: { color: '#fcf7ed', make: sashWindow }, bayWindow: { color: '#443f39', make: bayWindow },
  archWindow: { color: '#f7f1e3', make: archWindow }, roundWindow: { color: '#504b44', make: roundWindow },
  cottageWindow: { color: '#698577', make: cottageWindow }, panelDoor: { color: '#b57848', make: panelDoor },
  frenchDoors: { color: '#fbf2e1', make: frenchDoors }, doorway: { color: '#f5eee0', make: doorway },
  patioSlider: { color: '#3d3c39', make: patioSlider }, archway: { color: '#f2e8d8', make: archway },
  barnDoor: { color: '#ad7244', make: barnDoor },
});
