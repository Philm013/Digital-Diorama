/*
 * Lettering for signs: capitals, figures and marks drawn as strokes with true curves, set at their own widths, and cut
 * out as flat bars of even weight.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { NOW } from '../kit.mjs';

// The middle line of each stroke, on capitals 10 high: M moves, L draws a line, C a curve (two handles and its end).
const O = 'M3.3 10C-1.1 10 -1.1 0 3.3 0C7.7 0 7.7 10 3.3 10', P = 'M0 0L0 10L3 10C6.4 10 6.4 4.5 3 4.5L0 4.5';
const GLYPHS = {
  A: 'M0 0L3.2 10L6.4 0M1.1 3.3L5.3 3.3', B: 'M3 5.3C5.9 5.3 5.9 10 3 10L0 10L0 0L3.2 0C6.7 0 6.7 5.3 3.2 5.3L0 5.3', C: 'M6 7.9C4.9 10.9 0 10.9 0 5C0 -0.9 4.9 -0.9 6 2.1',
  D: 'M0 0L0 10L2.4 10C7.6 10 7.6 0 2.4 0L0 0', E: 'M5 10L0 10L0 0L5 0M0 5.2L4.4 5.2', F: 'M5 10L0 10L0 0M0 5.1L4.3 5.1', G: 'M6 7.9C4.9 10.9 0 10.9 0 5C0 -0.9 6.1 -1.3 6.1 3.2L6.1 4.6L3.6 4.6',
  H: 'M0 0L0 10M5.7 0L5.7 10M0 5.2L5.7 5.2', I: 'M0 0L0 10', J: 'M3.9 10L3.9 2.9C3.9 -0.9 0.4 -0.9 0 2.2', K: 'M0 0L0 10M5.4 10L0 4M2 6.2L5.8 0', L: 'M0 10L0 0L4.7 0', M: 'M0 0L0 10L3.5 2.6L7 10L7 0',
  N: 'M0 0L0 10L5.7 0L5.7 10', O, P, Q: O + 'M3.9 2.8L6.5 -0.5', R: P + 'M2.9 4.5L5.7 0', S: 'M5.4 7.9C4.7 10.8 0.3 10.7 0.3 7.6C0.3 4.4 5.8 5.9 5.8 2.7C5.8 -0.8 0.5 -0.8 0 2.2', T: 'M0 10L6 10M3 10L3 0',
  U: 'M0 10L0 3.6C0 -1.2 5.7 -1.2 5.7 3.6L5.7 10', V: 'M0 10L3.1 0L6.2 10', W: 'M0 10L2.2 0L4.4 9.4L6.6 0L8.8 10', X: 'M0 0L5.9 10M0 10L5.9 0', Y: 'M0 10L3 4.7L6 10M3 4.7L3 0', Z: 'M0.2 10L5.6 10L0 0L5.8 0',
  0: 'M2.8 10C-0.95 10 -0.95 0 2.8 0C6.55 0 6.55 10 2.8 10', 1: 'M0 7.7L2.1 10L2.1 0', 2: 'M0.1 7.3C0.4 11 5.4 10.7 5.4 7.3C5.4 4.8 2.4 3.3 0 0L5.6 0', 3: 'M0.3 8C1 10.9 5.3 10.6 5.3 7.6C5.3 5.6 3.6 5.3 2.2 5.3C4 5.3 5.7 4.8 5.7 2.7C5.7 -0.8 0.5 -0.8 0 2.1',
  4: 'M4.3 0L4.3 10L0 3L5.9 3', 5: 'M5 10L0.7 10L0.4 5.3C2 6.9 5.7 6.6 5.7 3.2C5.7 -0.9 0.6 -0.9 0 1.9', 6: 'M4.6 10C1.8 8.4 0 6 0 3.1C0 -1 5.6 -1 5.6 3.1C5.6 7 0.9 7.1 0.1 3.7', 7: 'M0 10L5.6 10L1.8 0',
  8: 'M2.8 5.4C-0.5 5.4 -0.2 10 2.8 10C5.8 10 6.1 5.4 2.8 5.4C-0.95 5.4 -0.95 0 2.8 0C6.55 0 6.55 5.4 2.8 5.4', 9: 'M1 0C3.8 1.6 5.6 4 5.6 6.9C5.6 11 0 11 0 6.9C0 3 4.7 2.9 5.5 6.3',
  '&': 'M6.4 0L1.5 6.7C0.2 8.6 1.2 10 2.7 10C4.6 10 4.8 7.9 3.2 6.7L1.4 5.4C-0.9 3.6 0.1 0 2.8 0C4.8 0 6 1.8 6.2 4.2', '-': 'M0 4.8L2.8 4.8', '.': 'M0 0L0 0.5', ',': 'M0.5 0.6L0 -1.5', ':': 'M0 1.6L0 2.1M0 6.4L0 6.9', "'": 'M0 8L0 10',
  '!': 'M0 0L0 0.5M0 3L0 10', '?': 'M0 7.9C0.7 10.7 4.8 10.4 4.8 7.6C4.8 5.6 2.3 5.4 2.3 3.1M2.3 0L2.3 0.5', '/': 'M0 -0.8L3.8 10.8', '+': 'M0 4.6L5 4.6M2.5 2.1L2.5 7.1', '(': 'M2 11C-0.7 8 -0.7 2 2 -1', ')': 'M0 11C2.7 8 2.7 2 0 -1',
};
/** accents, over the middle of their letter (or under it) */
const MARKS = { '\u0300': 'M-1.1 13.2L0.5 11.8', '\u0301': 'M-0.5 11.8L1.1 13.2', '\u0302': 'M-1.5 11.8L0 13.2L1.5 11.8', '\u0303': 'M-1.7 12C-0.8 13.6 0.8 11.4 1.7 13', '\u0308': 'M-1.4 12.2L-1.4 12.7M1.4 12.2L1.4 12.7', '\u030a': 'M0 13.7C-1.4 13.7 -1.4 11.6 0 11.6C1.4 11.6 1.4 13.7 0 13.7', '\u0327': 'M0.2 0L0 -1.4L-1 -2' };
const SPACE = 4.6, GAP = 2.7, wide = new Map();

/** the lines of a glyph, their curves in `n` steps */
function lines(path, n) {
  const out = []; let at;
  for (const [, op, rest] of path.matchAll(/([MLC])([^MLC]*)/g)) {
    const v = rest.trim().split(/\s+/).map(Number);
    if (op === 'M') out.push([(at = v)]); else if (op === 'L') out.at(-1).push((at = v));
    else { const [a, b, c, d, e, f] = v, [x, y] = at; for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t, k = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]; out.at(-1).push([x * k[0] + a * k[1] + c * k[2] + e * k[3], y * k[0] + b * k[1] + d * k[2] + f * k[3]]); } at = [e, f]; }
  }
  return out;
}
const reach = (ch) => { if (!wide.has(ch)) wide.set(ch, Math.max(...lines(GLYPHS[ch], 8).flat().map((p) => p[0]))); return wide.get(ch); };
/** the letters of a text with the accents each carries */
const letters = (text) => { const out = []; for (const ch of String(text || '').toUpperCase().normalize('NFD')) if (MARKS[ch]) out.at(-1)?.marks.push(ch); else if (GLYPHS[ch] || ch === ' ') out.push({ ch, marks: [] }); return out; };

/** how long a text is at a letter height of `size` */
export const textWidth = (text, size) => { const s = letters(text); return s.length ? ((s.reduce((w, { ch }) => w + (ch === ' ' ? SPACE : reach(ch) + GAP), 0) - GAP + 1.5) * size) / 10 : 0; };

/** Text on a wall that faces +z: `cx` its middle, `y` its foot, its back at z − thick / 2; `weight` the width of a stroke. It is one piece, so that its narrow letters are drawn from as far as its wide ones. */
export function addText(list, text, size, cx, y, z, c, thick = 0.03, weight = 0.15) {
  const k = size / 10, h = weight * 5, n = { medium: 5, low: 3, far: 3 }[NOW.detail] ?? 8, z0 = z - thick / 2, z1 = z + thick / 2, deep = NOW.detail === 'high' || NOW.detail === 'medium'; let x = cx - textWidth(text, size) / 2 + h * k;
  /** the two corners of a stroke's end at p, running on along d by `on`; one that ends on the foot or the head line is cut level with it */
  const end = (p, d, on, way) => [1, -1].map((s) => { const q = [p[0] - d[1] * h * s, p[1] + d[0] * h * s], line = Math.abs(d[1]) < 0.35 ? null : Math.abs(p[1]) < 1e-6 ? -h : Math.abs(p[1] - 10) < 1e-6 ? 10 + h : null, t = line === null ? on * way : (line - q[1]) / d[1]; return [q[0] + d[0] * t, q[1] + d[1] * t]; });
  const v = [], quad = (a, b, c2, d) => v.push(...a, ...b, ...c2, ...a, ...c2, ...d);
  for (const { ch, marks } of letters(text)) {
    if (ch === ' ') { x += SPACE * k; continue; }
    const P = ([a, b], d) => [x + a * k, y + (b * k * 10 + h * 10 * k) / (10 + 2 * h), d], mid = reach(ch) / 2;
    for (const line of [...lines(GLYPHS[ch], n), ...marks.flatMap((m) => lines(MARKS[m], 4).map((l) => l.map(([a, b]) => [a + mid, b])))]) {
      const dir = line.slice(1).map((q, i) => { const d = [q[0] - line[i][0], q[1] - line[i][1]], l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l]; }), last = dir.length - 1, bend = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
      // a stroke bends with a curve; at a corner two strokes meet, and each runs on to fill it
      const round = (p, a, b) => { const m = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...m), w = h / Math.cos(bend(a, b) / 2); return [1, -1].map((s) => [p[0] - (m[1] / l) * w * s, p[1] + (m[0] / l) * w * s]); }, fill = (a, b) => h * Math.min(1, Math.tan(Math.abs(bend(a, b)) / 2));
      const shut = last > 1 && Math.hypot(line[0][0] - line[last + 1][0], line[0][1] - line[last + 1][1]) < 1e-6, bent = (a, b) => Math.abs(bend(a, b)) < 0.75, whole = shut && bent(dir[last], dir[0]);
      let was = whole ? round(line[0], dir[last], dir[0]) : end(line[0], dir[0], shut ? fill(dir[last], dir[0]) : 0, -1), open = !whole;
      dir.forEach((d, i) => {
        const p = line[i + 1], to = i < last ? dir[i + 1] : shut ? dir[0] : null, on = to && bent(d, to), now = on ? round(p, d, to) : end(p, d, to ? fill(d, to) : 0, 1), [[a, b], [q, r]] = [was, now];
        quad(P(b, z1), P(r, z1), P(q, z1), P(a, z1)); if (deep) { quad(P(b, z0), P(r, z0), P(r, z1), P(b, z1)); quad(P(q, z0), P(a, z0), P(a, z1), P(q, z1)); if (open) quad(P(a, z0), P(b, z0), P(b, z1), P(a, z1)); if (!on) quad(P(r, z0), P(q, z0), P(q, z1), P(r, z1)); }
        was = on || !to ? now : end(p, to, fill(d, to), -1); open = !on;
      });
    }
    x += (reach(ch) + GAP) * k;
  }
  if (v.length) list.push({ g: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), c });
}
