/*
 * Green things about buildings, made of leaves: pot plants, vegetables, flowers, ferns, palms, climbers and grass. Every
 * leaf is folded along its midrib and seen from both sides.
 *
 * License: MIT.
 */
import * as THREE from 'three';
import { NOW, rng } from '../kit.mjs';

/** Random numbers of a plant's own: it takes one of those that are given to it, however many leaves it shows, so that what comes after it is the same at every quality. */
const row = (R) => rng(1 + Math.floor(R() * 1e6));
/** how many of its leaves a plant shows at each quality; where there are fewer they are larger, to cover as much */
const FULL = { high: 1, medium: 0.65, low: 0.35, far: 0.09 }, full = () => FULL[NOW.detail] ?? 1, many = (n) => Math.max(3, Math.round(n * full())), grown = () => Math.min(2.4, 1 / Math.sqrt(full()));
const UP = [0, 1, 0], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Leaves of one colour: one piece, however many there are. */
export class Leaves {
  constructor(c) { this.c = c % 0x1000000; this.p = []; this.n = []; this.i = []; }
  /**
   * A leaf from `at`: `yaw` the way it points, `pitch` how steeply it starts (radians above the level), `droop` how far
   * it has bent down by its tip; `wide` its width and `broad` where along it that is.
   */
  leaf(at, yaw, pitch, long, wide, droop = 0.5, broad = 0.42) {
    const flat = [Math.cos(yaw), 0, -Math.sin(yaw)], dir = (e) => [flat[0] * Math.cos(e), Math.sin(e), flat[2] * Math.cos(e)], side = [Math.sin(yaw), 0, Math.cos(yaw)];
    const mid = add(at, dir(pitch - droop * broad * 0.5), long * broad), tip = add(mid, dir(pitch - droop * (0.5 + broad * 0.5)), long * (1 - broad)), up = unit(cross(side, dir(pitch - droop * 0.5))).map((v) => -v), top = up[1] < 0 ? up.map((v) => -v) : up;
    const l = add(add(mid, side, wide / 2), top, wide * 0.14), r = add(add(mid, side, -wide / 2), top, wide * 0.14), o = this.p.length / 3, soft = (s) => unit(add(add(top, side, s * 0.35), UP, 0.5));
    for (const s of [1, -1]) for (const [q, m] of [[at, soft(0)], [l, soft(-1)], [mid, soft(0)], [r, soft(1)], [tip, soft(0)]]) { this.p.push(...q); this.n.push(...(s > 0 ? m : [-m[0], -m[1] * 0.4 + 0.3, -m[2]])); }
    const F = NOW.detail === 'high' && wide > 0.12 ? [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4] : [0, 3, 1, 1, 3, 4], out = cross(add(l, at, -1), add(mid, at, -1)), face = out[0] * top[0] + out[1] * top[1] + out[2] * top[2] < 0;
    for (let k = 0; k < F.length; k += 3) { const [a, b, c] = [F[k], F[k + 1], F[k + 2]]; this.i.push(...(face ? [o + a, o + b, o + c, o + 5 + a, o + 5 + c, o + 5 + b] : [o + a, o + c, o + b, o + 5 + a, o + 5 + b, o + 5 + c])); }
    return this;
  }
  into(list) {
    if (!this.i.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i);
    list.push({ g, c: this.c });
  }
}

const TAU = Math.PI * 2;
/**
 * A plant standing at (x, y, z), about `size` metres high. `R` gives numbers from 0 to 1, `greens` are the colours of
 * its leaves, `bloom` that of its flowers or fruit (none without it).
 */
export function addPlant(list, kind, x, y, z, size, R, greens, bloom) {
  R = row(R); const sets = greens.map((c) => new Leaves(c)), pick = () => sets[Math.floor(R() * sets.length)], at = [x, y, z], turn = R() * TAU;
  const few = full() < 0.5, stem = (h, r, c) => list.push({ g: new THREE.CylinderGeometry(r * 0.6, r, h, few ? 3 : 5, 1, few).translate(0, h / 2, 0).rotateY(turn).translate(x, y, z), c, keep: !!few });
  const bead = (r, px, py, pz, c, flat = 1) => list.push({ g: new THREE.IcosahedronGeometry(r, 0).scale(1, flat, 1).translate(px, py, pz), c });
  if (kind === 'rosette') for (let i = 0, n = many(13); i < n; i++) { const k = i / n; pick().leaf(at, turn + i * 2.4, 0.25 + 1.05 * k, size * (1.05 - 0.4 * k), size * 0.55, 0.7, 0.62); }
  else if (kind === 'grass') for (let i = many(12); i--;) pick().leaf([x + (R() - 0.5) * size * 0.3, y, z + (R() - 0.5) * size * 0.3], R() * TAU, 1.0 + R() * 0.45, size * (0.7 + R() * 0.45), size * 0.05, 0.9 + R() * 0.6, 0.35);
  else if (kind === 'fern' || kind === 'palm') {
    // fronds: a rib with leaflets down both sides
    const palm = kind === 'palm', n = many(palm ? 11 : 8), long = palm ? size * 0.42 : size, foot = palm ? [x, y + size * 0.72, z] : at;
    if (palm) { const g = new THREE.CylinderGeometry(size * 0.022, size * 0.035, size * 0.72, 8, 6).translate(0, size * 0.36, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = 1 + 0.14 * Math.sin(a.getY(i) * 40 / size); a.setX(i, a.getX(i) * k); a.setZ(i, a.getZ(i) * k); } list.push({ g: g.translate(x, y, z), c: 0x8a7350 }); }
    for (let i = 0; i < n; i++) {
      const yaw = turn + (i / n) * TAU + R() * 0.25, e0 = (palm ? 0.95 : 1.15) - (i % 3) * 0.28, bend = palm ? 1.9 : 1.5, parts = many(palm ? 9 : 7), set = pick(); let q = foot;
      for (let k = 0; k < parts; k++) {
        const t = k / parts, e = e0 - bend * t, step = long / parts, next = [q[0] + Math.cos(yaw) * Math.cos(e) * step, q[1] + Math.sin(e) * step, q[2] - Math.sin(yaw) * Math.cos(e) * step], w = long * (palm ? 0.36 : 0.26) * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) + 0.01;
        set.leaf(q, yaw, e, step * 1.3, size * 0.012, 0.1, 0.5);
        for (const s of [1, -1]) set.leaf(q, yaw + s * 1.05, e * 0.35 + 0.12, w, step * (palm ? 0.42 : 0.7), palm ? 0.9 : 0.5, 0.35);
        q = next;
      }
      set.leaf(q, yaw, e0 - bend, long * 0.16, long * 0.05, 0.3, 0.4);
    }
  } else if (kind === 'vine') {
    // tomatoes, beans: a stem on a cane with drooping leaves and fruit
    stem(size, 0.012, 0x6d7a3c);
    for (let i = 0, n = many(Math.max(8, size * 9)); i < n; i++) { const h = size * (0.08 + 0.92 * (i / n)), a = turn + i * 2.4, l = 0.24 * (1 - 0.45 * (i / n)) + 0.05, set = pick(), q = [x, y + h, z]; set.leaf(q, a, 0.55, l, l * 0.5, 1.3, 0.5); set.leaf([x + Math.cos(a) * l * 0.45, y + h + l * 0.16, z - Math.sin(a) * l * 0.45], a + 0.8, 0.2, l * 0.55, l * 0.3, 1, 0.5); set.leaf([x + Math.cos(a) * l * 0.45, y + h + l * 0.16, z - Math.sin(a) * l * 0.45], a - 0.8, 0.2, l * 0.55, l * 0.3, 1, 0.5); if (bloom && i % 3 === 1 && h > size * 0.2) for (let k = 0; k < 3; k++) bead(0.03, x + Math.cos(a + 1.2) * 0.07 + (R() - 0.5) * 0.05, y + h - 0.03 - k * 0.045, z - Math.sin(a + 1.2) * 0.07 + (R() - 0.5) * 0.05, bloom, 0.9); }
  } else {
    // a leafy bush, or flowers standing above their leaves
    const flower = kind === 'flower', n = many(flower ? 12 : 26), near = few ? 0.1 : 0.5, big = few ? 1.35 : 1; // (where there are few leaves one sees the stem they grow on)
    if (few && !flower) stem(size * 0.8, size * 0.022, 0x6b6a3c);
    for (let i = 0; i < n; i++) { const k = i / n, a = turn + i * 2.4, h = size * (flower ? 0.05 + 0.3 * k : 0.06 + 0.78 * k), out = size * 0.3 * (1 - k * 0.75), l = size * (0.4 - 0.16 * k) * (0.85 + R() * 0.3) * big; pick().leaf([x + Math.cos(a) * out * near, y + h, z - Math.sin(a) * out * near], a, 0.35 + 0.85 * k, l, l * 0.52, 0.9, 0.48); }
    if (bloom) for (let i = 0, m = flower ? 5 : 4; i < m; i++) {
      const a = turn + (i / m) * TAU + R(), out = size * (flower ? 0.16 : 0.3) * (0.5 + R() * 0.7), h = size * (flower ? 0.72 + R() * 0.28 : 0.55 + R() * 0.35), q = [x + Math.cos(a) * out, y + h, z - Math.sin(a) * out], petals = new Leaves(bloom), r = size * (flower ? 0.13 : 0.1);
      if (flower) sets[0].leaf([x, y + size * 0.1, z], a, Math.atan2(h - size * 0.1, out), Math.hypot(h - size * 0.1, out), size * 0.03, 0.02, 0.5);
      for (let k = 0; k < 6; k++) petals.leaf(q, (k / 6) * TAU, 0.45, r, r * 0.75, 0.6, 0.62);
      petals.into(list); bead(r * 0.24, q[0], q[1] + r * 0.12, q[2], 0xd9a52a, 0.7);
    }
  }
  for (const s of sets) s.into(list);
}

/** Leaves of a climber over an upright patch: x0 to x1, y0 to y1, standing out from z towards `side` (1 or -1). */
export function addClimber(list, x0, x1, y0, y1, z, side, R, greens, { count = 40, size = 0.12, bloom } = {}) {
  R = row(R); count = many(count); size *= grown();
  const sets = greens.map((c) => new Leaves(c)), flat = side > 0 ? -Math.PI / 2 : Math.PI / 2, petals = bloom ? new Leaves(bloom) : null;
  for (let i = 0; i < count; i++) {
    const h = R(), thin = 1 - 0.55 * h * h, x = (x0 + x1) / 2 + (R() - 0.5) * (x1 - x0) * thin, at = [x, y0 + (y1 - y0) * h, z + side * R() * size * 0.5], l = size * (0.75 + R() * 0.5);
    sets[Math.floor(R() * sets.length)].leaf(at, flat + (R() - 0.5) * 2.2, 0.1 - R() * 0.9, l, l * 0.85, 0.5, 0.4);
    if (petals && R() < 0.16) for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; petals.leaf([at[0], at[1], at[2] + side * size * 0.35], flat + Math.cos(a) * 1.1, Math.sin(a) * 1.1, size * 0.36, size * 0.26, 0.2, 0.6); }
  }
  for (const s of [...sets, petals]) s?.into(list);
}

/** Leaves standing out of a hedge or a mound: `spot(i)` gives a point and the way out of the surface there. */
export function addSprigs(list, count, spot, size, R, greens) {
  R = row(R); count = many(count); size *= grown();
  const sets = greens.map((c) => new Leaves(c));
  for (let i = 0; i < count; i++) { const [p, n] = spot(i), yaw = Math.atan2(-n[2], n[0]), set = sets[Math.floor(R() * sets.length)], e = Math.asin(Math.max(-1, Math.min(1, n[1]))); for (let k = 0; k < 3; k++) set.leaf(p, yaw + (k - 1) * 0.9 + (R() - 0.5) * 0.5, e * 0.7 + 0.35 * R(), size * (0.8 + R() * 0.5), size * 0.5, 0.7, 0.45); }
  for (const s of sets) s.into(list);
}
