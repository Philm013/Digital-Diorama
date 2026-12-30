/*
 * Furniture: framed prints, a wall hanging and rugs.
 * After the "Roomly" collection.
 */
import { box, cloth, cylinder, each, halfPi, pieces, plane, random, rod, shade, speckle, tau, texture, tone, wood } from './kit.mjs';

function print(kind, color) {
  const map = texture(`art-${kind}-${color}`, 500, 620, (c) => {
    const rng = random(230);
    c.fillStyle = '#fff9eb';
    c.fillRect(0, 0, 500, 620);
    c.beginPath();
    c.rect(41, 42, 418, 536);
    c.clip();
    function circle(x, y, r, fill) {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fill();
    }
    if (kind === 'art') {
      c.fillStyle = '#f5e2c7';
      c.fillRect(0, 0, 500, 620);
      circle(316, 211, 91, color);
      const hills = ['#e4b17d', '#b06c48', '#d59062', '#436152', '#243f39'];
      hills.forEach((fill, i) => {
        c.fillStyle = fill;
        c.beginPath();
        c.moveTo(0, 620);
        let prev = 0;
        for (let x = 0; x <= 500; x += 3) {
          prev = 0.84 * prev + rng() * 3 - 1.5;
          const y = 267 + 58 * i + (48 + 7 * i) * Math.sin(x * 0.009 + 3.1 * i - 1.6) + Math.cos(x * 0.022 + i * 0.45) * 12 + prev;
          c.lineTo(x, y);
        }
        c.lineTo(500, 620);
        c.fill();
      });
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = '#574227';
        c.lineWidth = 3;
        const x = 95 + i * 28, y = 122 + 11 * Math.cos(i * 2);
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 8, y - 2, x + 13, y + 6);
        c.quadraticCurveTo(x + 17, y - 3, x + 26, y - 2);
        c.stroke();
      }
    } else if (kind === 'trio-0') {
      c.fillStyle = '#f3ebd8';
      c.fillRect(0, 0, 500, 620);
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(110, 120, 280, 420, [140, 140, 0, 0]);
      c.fill();
      circle(250, 250, 66, '#f2d9b4');
    } else if (kind === 'trio-1') {
      c.fillStyle = '#f7efe0';
      c.fillRect(0, 0, 500, 620);
      circle(250, 310, 165, '#dfb47c');
      c.fillStyle = color;
      c.beginPath();
      c.arc(250, 310, 165, 0, Math.PI);
      c.fill();
      c.fillStyle = '#33483b';
      c.fillRect(90, 298, 320, 20);
    } else if (kind === 'trio-2') {
      c.fillStyle = '#f3e8d4';
      c.fillRect(0, 0, 500, 620);
      c.strokeStyle = '#354b3c';
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(250, 540);
      c.bezierCurveTo(220, 380, 280, 240, 245, 95);
      c.stroke();
      for (let i = 0; i < 6; i++) {
        const y = 165 + i * 62, s = i % 2 ? 1 : -1;
        c.save();
        c.translate(250, y);
        c.rotate(s * 0.75);
        c.fillStyle = i % 3 === 0 ? color : '#476850';
        c.beginPath();
        c.ellipse(0, -48, 22, 52, 0, 0, tau);
        c.fill();
        c.restore();
      }
    } else {
      c.fillStyle = '#f5e8d2';
      c.fillRect(0, 0, 500, 620);
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(207, 109, 285, 570, [150, 150, 0, 0]);
      c.fill();
      circle(111, 434, 143, '#dda85e');
      circle(425, 591, 182, '#e2c19d');
      c.lineWidth = 6;
      c.strokeStyle = '#38452d';
      c.beginPath();
      c.moveTo(246, 590);
      c.bezierCurveTo(189, 378, 248, 234, 134, 100);
      c.stroke();
      for (const [x, y, a, l] of [[180, 192, -0.55, 59], [193, 234, 0.41, 47], [201, 266, -1.11, 64], [211, 313, 0.84, 68], [213, 370,
        -0.97, 79], [216, 432, 0.81, 85], [225, 482, -1.12, 73], [237, 543, 0.67, 69]]) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.fillStyle = '#344f3c';
        c.beginPath();
        c.ellipse(0, -l, l * 0.31, l + 3, 0, 0, tau);
        c.fill();
        c.restore();
      }
      for (let r = 16; r < 185; r += 16) {
        c.strokeStyle = '#fff3d6';
        c.lineWidth = 5;
        c.beginPath();
        c.arc(442, 581, r, 0, tau);
        c.stroke();
      }
    }
    speckle(c, 20);
  }, true);
  return tone('#ffffff', map);
}

function galleryTrio(g, color) {
  const frame = wood('#ad7244');
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.53, w = 0.46, h = 0.62, y = 0.42 + (i === 1 ? 0.06 : -0.04);
    box(g, '#7c502e', w, h, 0.026, x, y, 0.016);
    box(g, '#fff2df', w - 0.036, h - 0.036, 0.014, x, y, 0.032);
    plane(g, print(`trio-${i}`, color), w - 0.04, h - 0.04, x, y, 0.04);
    for (const s of [-1, 1]) {
      box(g, frame, w + 0.01, 0.022, 0.05, x, y + s * (h / 2 - 0.008), 0.026, 0.003);
      box(g, frame, 0.022, h, 0.05, x + s * (w / 2 - 0.008), y, 0.026, 0.003);
    }
  }
}

function framed(g, kind, color) {
  const frame = wood('#ad7042');
  box(g, '#825532', 0.934, 1.15, 0.03, 0, 0.58, 0.018);
  box(g, '#ffeeda', 0.894, 1.113, 0.016, 0, 0.58, 0.037);
  plane(g, print(kind, color), 0.89, 1.109, 0, 0.58, 0.046);
  for (const s of [-1, 1]) {
    box(g, frame, 0.94, 0.027, 0.059, 0, 0.58 + s * 0.566, 0.031, 0.003);
    box(g, frame, 0.027, 1.11, 0.059, s * 0.456, 0.58, 0.031, 0.003);
  }
}

function macrame(g, color) {
  const dowel = wood('#b58250'), yarn = cloth(color), accent = cloth(shade(color, -0.11));
  // Hanging cord & wooden dowel
  rod(g, yarn, [-0.32, 0.88, 0.022], [0, 1.02, 0.022], 0.005);
  rod(g, yarn, [0.32, 0.88, 0.022], [0, 1.02, 0.022], 0.005);
  cylinder(g, dowel, 0.016, 0.78, 0, 0.88, 0.026).rotation.z = halfPi;
  // Woven upper textile body with subtle chevron taper
  box(g, yarn, 0.62, 0.48, 0.022, 0, 0.63, 0.026, 0.01);
  // Raised macrame chevron diamond knots
  for (const [y, w] of [[0.75, 0.44], [0.57, 0.32], [0.44, 0.18]]) {
    rod(g, accent, [-w / 2, y + 0.06, 0.042], [0, y - 0.07, 0.042], 0.012);
    rod(g, accent, [w / 2, y + 0.06, 0.042], [0, y - 0.07, 0.042], 0.012);
  }
  // Long draped fringe tassels tapering toward center V
  for (let i = -9; i <= 9; i++) {
    const x = i * 0.031;
    const len = 0.36 - Math.abs(i) * 0.02;
    rod(g, i % 3 === 0 ? accent : yarn, [x, 0.39, 0.026], [x, 0.39 - len, 0.028], 0.008, 0.006, 6);
  }
}

function berber() {
  return texture('berber', 1152, 852, (c) => {
    c.fillStyle = '#fffefa';
    c.fillRect(0, 0, 1152, 852);
    const thread = '#927359';
    c.strokeStyle = thread;
    c.lineJoin = 'round';
    for (let side = 0; side < 2; side++) {
      c.save();
      if (side) {
        c.translate(1152, 0);
        c.scale(-1, 1);
      }
      c.fillStyle = '#bba68d';
      for (const x of [18, 30, 100, 110]) c.fillRect(x, 0, x === 30 ? 6 : 3, 852);
      c.fillStyle = thread;
      c.lineWidth = 4;
      for (let n = 0; n < 12; n++) {
        const y = 71 * n + 35;
        c.beginPath();
        c.moveTo(67, y - 32);
        c.lineTo(89, y);
        c.lineTo(67, y + 32);
        c.lineTo(45, y);
        c.closePath();
        c.stroke();
        c.fillRect(62, y - 5, 10, 10);
      }
      c.restore();
    }
    c.save();
    c.beginPath();
    c.rect(126, 0, 900, 852);
    c.clip();
    for (let i = -2; i < 5; i++) {
      for (let j = -1; j < 4; j++) {
        const x = 576 + i * 300, y = j * 284 + 142;
        c.lineWidth = 4.5;
        c.strokeStyle = '#cfbca5';
        c.beginPath();
        c.moveTo(x - 150, y);
        c.lineTo(x, y - 142);
        c.lineTo(x + 150, y);
        c.lineTo(x, y + 142);
        c.closePath();
        c.stroke();
        c.lineWidth = 4;
        c.strokeStyle = '#ac957e';
        c.beginPath();
        c.moveTo(x - 13, y);
        c.lineTo(x + 13, y);
        c.moveTo(x, y - 13);
        c.lineTo(x, y + 13);
        c.stroke();
      }
    }
    c.restore();
    c.fillStyle = 'rgba(116,89,45,.065)';
    for (let y = 0; y < 852; y += 4) c.fillRect(0, y, 1152, 2);
    speckle(c, 58);
  }, true);
}

function persian(color) {
  return texture(`persian-${color}`, 1024, 736, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 1024, 736);
    // Cream & navy triple borders
    c.strokeStyle = '#f2e4cc';
    c.lineWidth = 46;
    c.strokeRect(52, 52, 920, 632);
    c.strokeStyle = '#2f4552';
    c.lineWidth = 14;
    c.strokeRect(52, 52, 920, 632);
    c.strokeStyle = '#dfa85b';
    c.lineWidth = 6;
    c.strokeRect(98, 98, 828, 540);
    // Border motifs
    c.fillStyle = '#c46c48';
    for (let x = 90; x < 940; x += 48) {
      c.fillRect(x, 42, 16, 16);
      c.fillRect(x, 678, 16, 16);
    }
    for (let y = 90; y < 650; y += 48) {
      c.fillRect(42, y, 16, 16);
      c.fillRect(966, y, 16, 16);
    }
    // Central layered diamond medallion
    const diamond = (rx, ry, fill) => {
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(512, 368 - ry);
      c.lineTo(512 + rx, 368);
      c.lineTo(512, 368 + ry);
      c.lineTo(512 - rx, 368);
      c.closePath();
      c.fill();
    };
    diamond(260, 180, '#2e4552');
    diamond(218, 148, '#f3e5cb');
    diamond(150, 102, '#dfa559');
    diamond(84, 56, color);
    diamond(36, 24, '#f8efe0');
    // Corner spandrels
    for (const [cx, cy] of [[110, 110], [914, 110], [110, 626], [914, 626]]) {
      c.fillStyle = '#2f4552';
      c.beginPath();
      c.arc(cx, cy, 56, 0, tau);
      c.fill();
      c.fillStyle = '#e2ae64';
      c.beginPath();
      c.arc(cx, cy, 26, 0, tau);
      c.fill();
    }
    c.fillStyle = 'rgba(60,35,20,.08)';
    for (let y = 0; y < 736; y += 4) c.fillRect(0, y, 1024, 2);
    speckle(c, 42);
  }, true);
}

function runner(color) {
  return texture(`runner-${color}`, 1024, 340, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 1024, 340);
    // End stripe bands + woven center chevrons
    for (const side of [0, 1]) {
      const base = side ? 912 : 42;
      c.fillStyle = '#f5ebd9';
      c.fillRect(base, 0, 32, 340);
      c.fillStyle = '#c8784e';
      c.fillRect(base + 42, 0, 14, 340);
      c.fillStyle = '#f5ebd9';
      c.fillRect(base + 64, 0, 8, 340);
    }
    c.strokeStyle = 'rgba(255,248,232,.42)';
    c.lineWidth = 4;
    for (let x = 140; x < 884; x += 62) {
      c.beginPath();
      c.moveTo(x, 40);
      c.lineTo(x + 28, 170);
      c.lineTo(x, 300);
      c.stroke();
    }
    c.fillStyle = 'rgba(50,40,30,.07)';
    for (let y = 0; y < 340; y += 4) c.fillRect(0, y, 1024, 2);
    speckle(c, 46);
  }, true);
}

function juteRug(g, color) {
  const weave = texture('braided', 768, 768, (c) => {
    const rng = random(517);
    c.fillStyle = '#fff7d6';
    c.fillRect(0, 0, 768, 768);
    for (let r = 3; r < 386; r += 5) {
      c.strokeStyle = r % 50 < 9 ? '#b49066' : '#ceba92';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(384, 384, r, 0, tau);
      c.stroke();
      c.strokeStyle = `rgba(80,52,30,${rng() * 0.15})`;
      c.setLineDash([2, 2]);
      c.lineWidth = 5;
      c.stroke();
      c.setLineDash([]);
    }
    speckle(c, 40);
  }, true);
  cylinder(g, tone(color, weave, { photo: 'cloth-hessian' }), 1.035, 0.02, 0, 0.011, 0, 1.035, 84);
}

function bathMat(g, color) {
  box(g, cloth(color), 0.96, 0.022, 0.64, 0, 0.011, 0, 0.011);
  for (let i = -5; i <= 5; i++) {
    box(g, cloth(shade(color, i % 2 ? 0.025 : -0.015)), 0.9, 0.014, 0.036, 0, 0.022, i * 0.053, 0.007);
  }
}

/** a rug w by d with a picture woven into it and a fringe along both ends */
function fringedRug(g, color, picture, w, d) {
  box(g, color, w, 0.02, d, 0, 0.011, 0, 0.01);
  plane(g, tone('#ffffff', picture, { photo: 'carpet' }), w - 0.006, d - 0.006, 0, 0.022, 0).rotation.x = -halfPi;
  const rng = random(214), count = Math.floor(d / 0.028), step = each(2, 4);
  for (const s of [-1, 1]) {
    for (let i = 0; i < count; i += step) {
      box(g, '#f3ead9', 0.065 + rng() * 0.03, 0.01, 0.015 * step, s * (w / 2 + 0.022), 0.008, (i + (step - count) / 2) * 0.028);
    }
  }
}

function berberRug(g, color) {
  box(g, color, 3.65, 0.022, 2.72, 0, 0.012, 0, 0.011);
  plane(g, tone(color, berber(), { photo: 'cloth-fleece' }), 3.643, 2.712, 0, 0.024, 0).rotation.x = -halfPi;
  const rng = random(122), step = each(2, 4);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 108; i += step) {
      box(g, color, 0.076 + rng() * 0.04, 0.012, 0.017 * step, s * 1.85, 0.009, (i + (step - 1) / 2) * 0.025 - 1.335).rotation.y =
        rng() * 0.19 - 0.095;
    }
  }
}

export const { createAsset, getSchema, params, PIECES } = pieces({
  sunsetPrint: { color: '#dd7842', make: (g, color) => framed(g, 'art', color) },
  berberRug: { color: '#f5ead5', make: berberRug }, bathMat: { color: '#e6ddcc', make: bathMat },
  abstractPrint: { color: '#cd6b3a', make: (g, color) => framed(g, 'abstract', color) },
  galleryTrio: { color: '#62806e', make: galleryTrio }, macrame: { color: '#efe4cf', make: macrame },
  medallionRug: { color: '#a6513c', make: (g, color) => fringedRug(g, color, persian(color), 3.2, 2.3) },
  hallRunner: { color: '#7d9283', make: (g, color) => fringedRug(g, color, runner(color), 2.85, 0.92) },
  juteRug: { color: '#d9b783', make: juteRug },
});
