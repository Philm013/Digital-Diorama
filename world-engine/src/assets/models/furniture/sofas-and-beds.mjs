/*
 * Furniture: sofas, armchairs, beds and cushions.
 * After the "Roomly" collection.
 */
import * as THREE from 'three';
import { ball, both, box, brass, cloth, cream, cushion, cylinder, group, legs, mesh, metal, pieces, pillow, random,
  rod, shade, sheet, steps, texture, tone, tube, wood } from './kit.mjs';

// the throw follows the back, seat and front of the couch; each row across it is a fold
function throwBlanket(g, offsetX = 0.812) {
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.79, -0.23), new THREE.Vector3(0.035, 0.615, -0.124), new THREE.Vector3(0,
    0.588, 0.055), new THREE.Vector3(-0.015, 0.586, 0.37), new THREE.Vector3(0, 0.557, 0.523), new THREE.Vector3(0.012, 0.472, 0.576),
    new THREE.Vector3(0.024, 0.23, 0.56), new THREE.Vector3(0.036, 0.118, 0.61)]);
  const rng = random(719), hem = [];
  const map = texture('throw', 256, 512, (c) => {
    c.fillStyle = '#fffbef';
    c.fillRect(0, 0, 256, 512);
    c.fillStyle = '#c79e75';
    for (const y of [467, 474, 491]) c.fillRect(0, 512 - y, 256, y === 474 ? 10 : 3);
    c.fillStyle = 'rgba(88,66,39,.11)';
    for (let i = 0; i < 256; i += 4) c.fillRect(i, 0, 2, 512);
  });
  sheet(g, tone('#fce9ce', map, both), steps(36, 20), steps(27, 14), (u, v) => {
    const p = path.getPoint(v), lift = 0.012 * Math.sin(39 * u + v * 3) + 0.017 * Math.sin(17 * u + 2 * v) + 0.015;
    const at = [offsetX + p.x + (u - 0.5) * (0.48 + 0.06 * Math.cos(v * 7)),
      p.y + lift * (v < 0.75 ? 1 : 0.25) + 0.032 * Math.sin(7 * u) * v ** 6, p.z + lift * (v < 0.28 || v > 0.55 ? 1 : 0.1)];
    if (v === 1) hem.push(at);
    return at;
  });
  for (const p of hem) rod(g, '#fff1db', p, [p[0] + rng() * 0.017, p[1] - 0.054 - rng() * 0.025, p[2] + 0.018], 0.005, 0.004, 5);
}

function sofa(g, color) {
  const seat = cloth(color), light = cloth(shade(color, 0.02)), base = cloth(shade(color, -0.04));

  legs(g, wood('#73472e'), 2.6, 0.19, 0.84, 0.062, 0.015);
  box(g, wood('#815330'), 2.67, 0.063, 0.93, 0, 0.167, 0, 0.022);
  box(g, base, 2.9, 0.233, 1.04, 0, 0.274, -0.01, 0.082);
  box(g, seat, 2.89, 0.76, 0.273, 0, 0.585, -0.405, 0.113).rotation.x = -0.033;
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.802;
    const back = group(g, x, 0.721, -0.25);
    back.rotation.x = -0.145 + i * 0.013;
    back.rotation.z = i * -0.012;
    cushion(back, seat, 0.793, 0.626, 0.264, 0, 0, 0, 0.108, 0.035);
    cushion(g, light, 0.79, 0.205, 0.82, x, 0.455, 0.133, 0.083, 0.022);
    tube(g, seat, [[x - 0.396, 0.458, 0.362], [x - 0.38, 0.458, 0.523], [x - 0.3, 0.459, 0.55], [x, 0.458, 0.566], [x + 0.3, 0.459, 0.55],
      [x + 0.38, 0.457, 0.523], [x + 0.396, 0.457, 0.362]], 0.0046);
  }
  for (const side of [-1, 1]) {
    cushion(g, seat, 0.261, 0.537, 1.053, side * 1.33, 0.476, -0.004, 0.112, 0.018);
  }
  pillow(g, '#faf0dc', -1.007, 0.755, 0.095, 0.531, 0.48, 0.18);
  pillow(g, '#c4673e', -0.68, 0.721, 0.16, 0.435, -0.12, -0.153);
  throwBlanket(g);
  pillow(g, '#fcf0d8', 0.988, 0.759, 0.09, 0.52, -0.55, -0.18, '#bc7551');
}

function sectional(g, color) {
  const main = cloth(color), light = cloth(shade(color, 0.025)), base = cloth(shade(color, -0.045));
  const oak = wood('#7a4d30');

  // Low plinth & stubby legs along the L shape
  for (const [x, z] of [[-1.26, -0.88], [-1.26, -0.12], [0, -0.88], [0, -0.12], [1.26, -0.88], [1.26, 0.92], [0.44, 0.92]]) {
    cylinder(g, oak, 0.042, 0.12, x, 0.06, z, 0.034);
  }
  box(g, oak, 2.7, 0.055, 0.92, 0, 0.145, -0.5, 0.018);
  box(g, oak, 1.02, 0.055, 1.98, 0.84, 0.145, 0, 0.018);
  // Upholstered base decks
  box(g, base, 2.76, 0.22, 1.0, 0, 0.26, -0.5, 0.075);
  box(g, base, 1.06, 0.22, 2.04, 0.85, 0.26, 0, 0.075);
  // Back frame + side arms
  box(g, main, 2.76, 0.68, 0.24, 0, 0.56, -0.9, 0.095);
  cushion(g, main, 0.25, 0.52, 1.02, -1.26, 0.46, -0.5, 0.105, 0.018);
  cushion(g, main, 0.25, 0.52, 1.32, 1.26, 0.46, -0.35, 0.105, 0.018);
  // Seat cushions: 2 regular + 1 deep chaise cushion
  for (let i = 0; i < 2; i++) {
    const x = -0.76 + i * 0.79;
    cushion(g, light, 0.77, 0.21, 0.82, x, 0.445, -0.4, 0.085, 0.024);
    cushion(g, main, 0.76, 0.54, 0.24, x, 0.69, -0.74, 0.095, 0.032).rotation.x = -0.14;
  }
  cushion(g, light, 0.88, 0.21, 1.78, 0.79, 0.445, 0.1, 0.088, 0.026);
  cushion(g, main, 0.86, 0.54, 0.24, 0.79, 0.69, -0.74, 0.095, 0.032).rotation.x = -0.14;
  // Pillows
  pillow(g, '#faf0dc', -0.96, 0.71, -0.52, 0.47, 0.46, 0.16);
  pillow(g, '#c86f46', 0.99, 0.71, -0.52, 0.45, -0.52, -0.15);
  pillow(g, '#ede2cc', 0.45, 0.69, -0.56, 0.4, 0.18, 0.12, '#698377');
}

function loveseat(g, color) {
  const main = cloth(color), seat = cloth(shade(color, 0.03)), dark = cloth(shade(color, -0.05));
  legs(g, wood('#6f442a'), 1.5, 0.21, 0.72, 0.042, 0.05);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      cylinder(g, metal(brass), 0.033, 0.05, a * 0.75, 0.025, b * 0.36, 0.03);
    }
  box(g, dark, 1.74, 0.2, 0.88, 0, 0.29, -0.02, 0.082);
  // Fluted channel backrest
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.225;
    const curveZ = -0.35 + Math.pow(Math.abs(i) / 3, 2.2) * 0.12;
    const channel = cushion(g, main, 0.245, 0.64, 0.22, x, 0.59, curveZ, 0.088, 0.022);
    channel.rotation.x = -0.12;
    channel.rotation.y = -i * 0.08;
  }
  for (const s of [-1, 1]) {
    const arm = cushion(g, main, 0.22, 0.48, 0.86, s * 0.8, 0.47, 0.02, 0.095, 0.02);
    arm.rotation.z = -s * 0.06;
    cylinder(g, cloth('#f5ead8'), 0.095, 0.52, s * 0.6, 0.51, 0.04).rotation.x = Math.PI / 2;
  }
  cushion(g, seat, 1.44, 0.21, 0.76, 0, 0.44, 0.09, 0.092, 0.028);
  pillow(g, '#faf0dc', -0.45, 0.68, -0.1, 0.41, 0.34, 0.16);
  pillow(g, '#e4ba77', 0.46, 0.67, -0.08, 0.38, -0.32, -0.16);
}

function lounge(g, color) {
  const main = cloth(color), frame = cloth(shade(color, -0.038)), seat = cloth(shade(color, 0.025));

  legs(g, wood('#784629'), 0.816, 0.26, 0.777, 0.057, 0.073);
  box(g, frame, 0.972, 0.213, 0.894, 0, 0.31, -0.045, 0.096);
  cushion(g, main, 0.965, 0.75, 0.32, 0, 0.623, -0.324, 0.155, 0.026).rotation.x = -0.18;
  for (const side of [-1, 1]) {
    const arm = group(g, side * 0.413, 0.49, 0.017);
    arm.rotation.x = 0.08;
    arm.rotation.z = side * -0.04;
    cushion(arm, main, 0.186, 0.397, 0.962, 0, 0, 0, 0.091, 0.02);
  }
  cushion(g, seat, 0.681, 0.2, 0.773, 0, 0.432, 0.088, 0.093, 0.025).rotation.x = -0.052;
  cushion(g, main, 0.719, 0.53, 0.229, 0, 0.745, -0.204, 0.087, 0.039).rotation.x = -0.22;
  pillow(g, '#fae8cc', -0.138, 0.717, 0.087, 0.409, 0.29, 0.23);
}

function rockingChair(g, color) {
  const m = wood(color), dark = wood(shade(color, -0.07), true);

  for (const s of [-1, 1]) {
    const x = s * 0.34;
    // Curved rocker runner
    tube(g, m, [[x, 0.095, -0.47], [x, 0.032, -0.24], [x, 0.019, 0], [x, 0.036, 0.25], [x, 0.105, 0.47]], 0.021);
    // Front & back legs + armrests
    rod(g, dark, [x, 0.04, 0.24], [x, 0.63, 0.3], 0.022);
    rod(g, dark, [x, 0.035, -0.2], [x, 0.95, -0.36], 0.023);
    tube(g, m, [[x, 0.63, 0.31], [x, 0.65, 0.04], [x, 0.62, -0.25]], 0.026);
    rod(g, dark, [x, 0.38, 0.27], [x, 0.33, -0.24], 0.02);
  }
  // Cross stretchers & slatted back
  rod(g, m, [-0.34, 0.37, 0.27], [0.34, 0.37, 0.27], 0.02);
  rod(g, m, [-0.34, 0.32, -0.24], [0.34, 0.32, -0.24], 0.02);
  rod(g, m, [-0.34, 0.93, -0.35], [0.34, 0.93, -0.35], 0.026);
  for (let i = -2; i <= 2; i++) {
    rod(g, m, [i * 0.12, 0.35, -0.25], [i * 0.125, 0.92, -0.35], 0.014);
  }
  // Cushions
  const linen = cloth('#f2e6d4');
  const seat = cushion(g, linen, 0.64, 0.13, 0.56, 0, 0.42, 0.03, 0.062, 0.018);
  seat.rotation.x = -0.1;
  const back = cushion(g, cloth('#e7d8c1'), 0.6, 0.48, 0.12, 0, 0.68, -0.21, 0.058, 0.02);
  back.rotation.x = -0.23;
}

function bed(g, color, single) {
  const w = single ? 1.14 : 1.96;
  const d = single ? 2.1 : 2.2;
  const frame = wood('#b47d50', true);

  legs(g, frame, w - 0.19, 0.23, d - 0.26, 0.045, 0.02);
  box(g, frame, w, 0.23, d, 0, 0.236, 0, 0.039);
  box(g, cloth(shade(color, -0.04)), w, 0.955, 0.158, 0, 0.605, -0.5 * d + 0.069, 0.065);
  box(g, cloth('#fffaf3'), w - 0.08, 0.21, d - 0.18, 0, 0.436, 0.078, 0.074);
  cushion(g, cloth(color), w + 0.021, 0.225, d * 0.754, 0, 0.537, d * 0.143, 0.103, 0.056);
  cushion(g, cloth(shade(color, 0.06)), w + 0.053, 0.086, 0.344, 0, 0.677, -d * 0.19, 0.042, 0.036);
  cushion(g, cloth('#f1dfca', '#c18e75'), w + 0.055, 0.068, 0.46, 0, 0.685, d * 0.32, 0.033, 0.016);
  for (const s of single ? [0] : [-1, 1]) {
    const x = s * 0.436;
    cushion(g, cloth('#fffaf4'), 0.84, 0.248, 0.49, x, 0.704, -0.68, 0.12, 0.058).rotation.x = 0.49;
    pillow(g, s > 0 ? '#d79b69' : '#7c9478', x, 0.76, -0.477, 0.397, -0.09 * s, 0.09 * s);
  }
}

function canopyBed(g, color) {
  const w = 1.98, d = 2.2, h = 2.16;
  const oak = wood('#b58255', true), rail = wood('#b58255');
  bed(g, color, false);
  // Four tall slender oak posts + top canopy rails
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      box(g, oak, 0.068, h, 0.068, sx * (w / 2 - 0.03), h / 2, sz * (d / 2 - 0.03), 0.012);
    }
  for (const s of [-1, 1]) {
    box(g, rail, w, 0.055, 0.055, 0, h - 0.028, s * (d / 2 - 0.03), 0.01);
    box(g, rail, 0.055, 0.055, d, s * (w / 2 - 0.03), h - 0.028, 0, 0.01);
  }
  // Sheer drapes at the corners, tied in the middle
  const sheer = tone('#fff9ef', null, { ...both, roughness: 0.95 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const geo = new THREE.CylinderGeometry(0.065, 0.105, h - 0.32, steps(16, 10), steps(10, 6), true);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i));
        const cinch = 1 - 0.38 * Math.exp(-Math.pow((y + 0.22) * 2.4, 2));
        const wave = 1 + 0.14 * Math.sin(a * 5);
        p.setXYZ(i, p.getX(i) * cinch * wave, y, p.getZ(i) * cinch * wave);
      }
      geo.computeVertexNormals();
      mesh(g, sheer, geo, sx * (w / 2 - 0.085), h / 2 + 0.06, sz * (d / 2 - 0.085));
    }
  // A cloth over the top that sags along the bed
  sheet(g, sheer, 1, steps(14, 6), (u, v) => [(u - 0.5) * (w - 0.14), h - 0.03 + 0.08 * Math.cos((v - 0.5) * Math.PI),
    (v - 0.5) * (d - 0.14)]);
}

function bunkBed(g, color) {
  const w = 1.14, d = 2.1, h = 1.84;
  const frame = wood(color, true), rail = wood(color);

  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      box(g, frame, 0.075, h, 0.075, sx * (w / 2 - 0.035), h / 2, sz * (d / 2 - 0.035), 0.014);
    }
  for (const [level, duvetColor] of [[0.26, '#87a39b'], [1.24, '#d99b6a']]) {
    box(g, rail, w, 0.14, d, 0, level, 0, 0.018);
    box(g, cloth('#fffaf2'), w - 0.12, 0.16, d - 0.16, 0, level + 0.14, 0, 0.05);
    cushion(g, cloth(duvetColor), w - 0.1, 0.14, d * 0.72, 0, level + 0.2, 0.14, 0.065, 0.028);
    cushion(g, cloth('#fffbf4'), 0.66, 0.16, 0.38, 0, level + 0.24, -0.7, 0.075, 0.035).rotation.x = 0.24;
    // Head & foot boards
    for (const sz of [-1, 1]) {
      box(g, rail, w - 0.08, 0.28, 0.036, 0, level + 0.28, sz * (d / 2 - 0.035), 0.008);
    }
  }
  // Upper safety guardrails (with ladder gap on front-right)
  box(g, rail, 0.034, 0.08, d - 0.12, -w / 2 + 0.035, 1.66, 0, 0.008);
  box(g, rail, 0.034, 0.08, d - 0.12, -w / 2 + 0.035, 1.5, 0, 0.008);
  box(g, rail, 0.034, 0.08, 1.32, w / 2 - 0.035, 1.66, -0.32, 0.008);
  box(g, rail, 0.034, 0.08, 1.32, w / 2 - 0.035, 1.5, -0.32, 0.008);
  // Ladder on right side near foot
  for (const z of [0.48, 0.88]) {
    box(g, frame, 0.038, 1.62, 0.055, w / 2 + 0.02, 0.81, z, 0.008);
  }
  for (let i = 0; i < 5; i++) {
    box(g, rail, 0.048, 0.032, 0.4, w / 2 + 0.02, 0.25 + i * 0.3, 0.68, 0.006);
  }
}

function crib(g, color) {
  const w = 1.34, d = 0.76, h = 0.98;
  const paint = color, oak = wood('#c9945d');

  legs(g, oak, w - 0.12, 0.24, d - 0.12, 0.028, 0.03);
  box(g, oak, w - 0.04, 0.065, d - 0.04, 0, 0.26, 0, 0.015);
  // Corner posts & rails
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      cylinder(g, paint, 0.025, h - 0.22, sx * (w / 2 - 0.03), 0.24 + (h - 0.22) / 2, sz * (d / 2 - 0.03));
      ball(g, paint, 0.028, 0.028, 0.028, sx * (w / 2 - 0.03), h + 0.01, sz * (d / 2 - 0.03));
    }
  for (const sz of [-1, 1]) {
    box(g, paint, w - 0.04, 0.048, 0.04, 0, h - 0.02, sz * (d / 2 - 0.03), 0.012);
    box(g, paint, w - 0.04, 0.048, 0.04, 0, 0.31, sz * (d / 2 - 0.03), 0.012);
    for (let i = -5; i <= 5; i++) {
      cylinder(g, paint, 0.01, h - 0.35, i * 0.108, 0.31 + (h - 0.35) / 2, sz * (d / 2 - 0.03), 0.01, 10);
    }
  }
  for (const sx of [-1, 1]) {
    box(g, paint, 0.04, 0.048, d - 0.04, sx * (w / 2 - 0.03), h - 0.02, 0, 0.012);
    box(g, paint, 0.04, 0.048, d - 0.04, sx * (w / 2 - 0.03), 0.31, 0, 0.012);
    for (let i = -2; i <= 2; i++) {
      cylinder(g, paint, 0.01, h - 0.35, sx * (w / 2 - 0.03), 0.31 + (h - 0.35) / 2, i * 0.12, 0.01, 10);
    }
  }
  // Mattress, blanket & small pillow
  box(g, cloth('#fffaf0'), w - 0.1, 0.14, d - 0.1, 0, 0.37, 0, 0.04);
  cushion(g, cloth('#9eb5a8'), 0.56, 0.065, d - 0.12, 0.26, 0.45, 0, 0.03, 0.012);
  cushion(g, cloth('#f5d8b8'), 0.26, 0.07, 0.34, -0.44, 0.46, 0, 0.032, 0.014);
  // Hanging mobile on curved brass arm
  const arm = metal(brass);
  tube(g, arm, [[-0.08, 0.96, -0.35], [-0.08, 1.32, -0.34], [-0.04, 1.44, -0.16], [0, 1.41, 0]], 0.011);
  cylinder(g, arm, 0.14, 0.012, 0, 1.31, 0);
  for (const [i, col] of ['#e6b668', '#9eb8ad', '#dd8e75', '#f5e7cf'].entries()) {
    const a = (i * Math.PI) / 2 + 0.4;
    const x = Math.cos(a) * 0.12, z = Math.sin(a) * 0.12;
    const len = 0.16 + (i % 2) * 0.06;
    rod(g, cream, [x, 1.31, z], [x, 1.31 - len, z], 0.0025, 0.0025, 5);
    ball(g, col, 0.034, 0.034, 0.034, x, 1.31 - len - 0.025, z, 12);
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  sofa: { color: '#7c997c', make: sofa }, loungeChair: { color: '#d58a47', make: lounge },
  bed: { color: '#d6c5ad', make: (g, color) => bed(g, color, false) },
  sectional: { color: '#8ea095', make: sectional }, loveseat: { color: '#c77c64', make: loveseat },
  rockingChair: { color: '#b87f4f', make: rockingChair },
  bedSingle: { color: '#91a6b0', make: (g, color) => bed(g, color, true) },
  pillow: { color: '#c7643a', make: (g, color) => pillow(g, color, 0, 0.244, 0, 0.47, 0, -0.04) },
  canopyBed: { color: '#e3d5be', make: canopyBed }, bunkBed: { color: '#c78f5c', make: bunkBed },
  crib: { color: '#f0e7d8', make: crib },
});
