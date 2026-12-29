/**
 * CORALS, SPONGES, SEAWEEDS & REEF ROCK (CC0).
 *
 * What a reef, a kelp forest and a rocky shore are built from: branching, plating, massive and soft corals, sponges, giant
 * and bull kelp, the seaweeds below them, seagrass, and the rocks they all grow on. Corals grow the way the real ones do:
 * staghorn by branching toward the light, elkhorn as flat antlers, cabbage coral in whorls, sea fans as one flat net set
 * across the current.
 *
 * createAsset({ species, height, spread, density, colour, detail, seed })
 */
import * as THREE from 'three';
import type { ParamSpec } from '../../modules.ts';
import { Geo, V, TAU, LEAF, along, bentPath, blob, clamp, fbm3, frames, jitter, lathe, leaf, lerp, mixc, mulberry, noise3, rgb, shade, sheet, sideOf, spline, sstep, sweep, wobble, type RGB } from '../proc/kit.ts';
import { defaults, finish, makeCtx, type Ctx } from './common.ts';
import { SMALL_SEA, growSmall } from './small-sea.ts';

interface Species {
  label: string; height: [min: number, usual: number, max: number];
  /** the colours it comes in, the usual one first */
  colours: string[];
  build: (ctx: Ctx) => void;
  /** how rough its body and its sheets are */
  rough?: [body: number, sheets: number];
}
const S: Record<string, Species> = {};

export const params: Record<string, ParamSpec> = {
  species: { type: 'choice', default: 'staghorn-thicket', options: [], label: 'Species' },
  height: { type: 'range', default: 0.8, min: 0.05, max: 14, step: 0.01, unit: 'm', label: 'Height' },
  spread: { type: 'range', default: 1, min: 0.5, max: 2, step: 0.01, label: 'Width' },
  density: { type: 'range', default: 1, min: 0.4, max: 1.8, step: 0.01, label: 'Fullness' },
  colour: { type: 'color', default: '#b98a52', label: 'Colour' },
  detail: { type: 'choice', default: 'medium', options: ['low', 'medium', 'high'], label: 'Detail' },
  seed: { type: 'range', default: 4, min: 1, max: 999, step: 1, label: 'Variation' },
};
export function getSchema(cfg: { species?: string } = {}) {
  const sp = S[String(cfg.species)] ?? S['staghorn-thicket'];
  return {
    ...params, species: { ...params.species, options: Object.keys(S) }, height: { ...params.height, default: sp.height[1], min: sp.height[0], max: sp.height[2] },
    colour: { ...params.colour, default: sp.colours[0] },
  } as Record<string, ParamSpec>;
}
/** the colours each species comes in */
export const COLOURS: Record<string, string[]> = {};
export function createAsset(p: Record<string, unknown> = {}) {
  const name = S[String(p.species)] ? String(p.species) : 'staghorn-thicket', sp = S[name], P = defaults(params, { height: sp.height[1], colour: sp.colours[0], ...p, species: name });
  if (!/^#?[0-9a-f]{6}$/i.test(String(P.colour))) P.colour = sp.colours[0];
  const ctx = makeCtx(P);
  sp.build(ctx);
  const g = finish(ctx, `reef-${name}`, { barkRough: sp.rough?.[0] ?? 0.86, leafRough: sp.rough?.[1] ?? 0.7 });
  g.userData.species = name;
  return g;
}

/* ------------------------------------------------------------------ helpers */
const H = (c: Ctx) => Number(c.P.height), W = (c: Ctx) => Number(c.P.spread), N = (c: Ctx, n: number, low = 0.55) => Math.max(1, Math.round(n * Number(c.P.density) * lerp(low, 1, c.q)));
const COL = (c: Ctx) => rgb(String(c.P.colour));
const UP = V(0, 1, 0);
const flat = (a: number) => V(Math.cos(a), 0, Math.sin(a));
const PALE = rgb('#efe6cf');
/** a colour nearer to white, as growing tips are */
const pale = (c: RGB, k: number) => mixc(c, PALE, k);
const sides = (c: Ctx, n: number, least = 4) => Math.max(least, Math.round(n * lerp(0.55, 1, c.q)));

/** a ball of even triangles, each corner put where `place` says; its normals come from the result */
function ball(g: Geo, fine: number, place: (n: THREE.Vector3) => THREE.Vector3, colour: (n: THREE.Vector3, p: THREE.Vector3) => RGB) {
  const ico = new THREE.IcosahedronGeometry(1, fine), at = ico.attributes.position, ids = new Map<string, number>(), m = g.mark(), n = V(), index: number[] = [];
  for (let i = 0; i < at.count; i++) {
    n.fromBufferAttribute(at, i).normalize();
    const key = `${Math.round(n.x * 1e4)},${Math.round(n.y * 1e4)},${Math.round(n.z * 1e4)}`;
    let id = ids.get(key);
    if (id === undefined) { const q = n.clone(), p = place(q); ids.set(key, (id = g.v(p, q, colour(q, p)))); }
    index.push(id);
  }
  for (let t = 0; t < index.length; t += 3) if (index[t] !== index[t + 1] && index[t + 1] !== index[t + 2] && index[t] !== index[t + 2]) g.tri(index[t], index[t + 1], index[t + 2]);
  g.smooth(m.v, m.i);
  ico.dispose();
  return m;
}
/** the distance to the nearest of some points strewn through space (0 on one), and how far the second is beyond it */
function cells(x: number, y: number, z: number, seed: number): [number, number] {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let a = 9, b = 9;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
    const u = ix + i, v = iy + j, w = iz + k, d = Math.hypot(u + noise3(u, v, w, seed) - x, v + noise3(u, v, w, seed + 7) - y, w + noise3(u, v, w, seed + 13) - z);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return [a, b - a];
}
/** a tube open at its end: its outside, a rounded rim, and as much of the inside as can be seen */
function openTube(g: Geo, pts: THREE.Vector3[], r: (t: number) => number, o: { sides: number; wall: number; deep: number; paint: (t: number, a: number, p: THREE.Vector3) => RGB; inside: RGB; rim: RGB; radial?: (t: number, a: number) => number }) {
  sweep(g, pts, r, { sides: o.sides, color: o.paint, radial: o.radial, capEnd: false });
  const { N: across, B: by } = frames(pts), L = pts.length - 1, rows: number[][] = [], m = g.mark(), top = pts[L], down = V().subVectors(pts[L - 1], top).normalize(), R1 = r(1);
  const ring = (rad: number, drop: number, c: RGB) => {
    const row: number[] = [];
    for (let s = 0; s <= o.sides; s++) { const a = (s / o.sides) * TAU, k = rad * (o.radial ? lerp(1, o.radial(1, a), rad / R1) : 1); row.push(g.v(top.clone().addScaledVector(across[L], Math.cos(a) * k).addScaledVector(by[L], Math.sin(a) * k).addScaledVector(down, drop), UP, c)); }
    rows.push(row);
  };
  ring(R1, 0, o.rim); ring(R1 - o.wall * 0.5, -o.wall * 0.55, o.rim); ring(R1 - o.wall, 0.0, mixc(o.rim, o.inside, 0.5)); ring((R1 - o.wall) * 0.92, o.deep * 0.5, o.inside); ring((R1 - o.wall) * 0.6, o.deep, shade(o.inside, 0.4));
  for (let k = 0; k < rows.length - 1; k++) for (let s = 0; s < o.sides; s++) g.quad(rows[k][s], rows[k][s + 1], rows[k + 1][s + 1], rows[k + 1][s]);
  g.smooth(m.v, m.i);
}
/** the low mound of old skeleton a colony stands on, overgrown at its rim */
function mound(ctx: Ctx, r: number, h: number, c: RGB) {
  const s = ctx.seed, around = sides(ctx, 22, 10), rings = 5, m = ctx.bark.mark(), rows: number[][] = [], old = mixc(c, rgb('#a3927e'), 0.55), grown = CRUSTS[s % CRUSTS.length];
  for (let j = 0; j <= rings; j++) {
    const v = j / rings, row: number[] = [];
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * TAU, x = Math.cos(a), z = Math.sin(a), lump = noise3(x * 1.6 + 5, v * 2.4, z * 1.6, s), rr = r * v * (0.5 + 0.55 * noise3(x * 1.3, 3, z * 1.3, s) + 0.45 * noise3(x * 3.4, 7, z * 3.4, s));
      row.push(ctx.bark.v(V(x * rr, h * Math.pow(1 - v * v, 0.8) * (0.62 + 0.75 * lump) - 0.012 * v, z * rr), UP, shade(mixc(old, grown, sstep(0.4, 0.7, noise3(x * 2.6 * v, 1, z * 2.6 * v, s + 5)) * 0.75), 0.6 + 0.6 * noise3(x * 6 * v + 2, v * 3, z * 6 * v, s + 3))));
    }
    rows.push(row);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < around; i++) ctx.bark.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
  ctx.bark.smooth(m.v, m.i);
}
/** a finger of coral: a tube along a path, closed by a round head. `u` runs along it from 0 to 1. */
function finger(g: Geo, path: THREE.Vector3[], r: (u: number) => number, o: { sides: number; rings: number; paint: (u: number, a: number, p: THREE.Vector3) => RGB; radial?: (u: number, a: number) => number; blunt?: number; aspect?: number; up?: THREE.Vector3 }) {
  const total = path.reduce((s, p, i) => (i ? s + p.distanceTo(path[i - 1]) : 0), 0), cap = Math.min(0.5, (r(1) * (o.blunt ?? 1)) / total);
  const at = [...Array.from({ length: o.rings }, (_, i) => (i / (o.rings - 1)) * (1 - cap)), ...[0.45, 0.8, 1].map((k) => 1 - cap + cap * k)], u = (t: number) => at[Math.round(t * (at.length - 1))];
  sweep(g, at.map((t) => along(path, t).p), (t) => { const k = (u(t) - 1 + cap) / cap; return r(u(t)) * (k > 0 ? Math.sqrt(Math.max(0, 1 - k * k)) : 1); }, { sides: o.sides, aspect: o.aspect, up: o.up, color: (t, a, p) => o.paint(u(t), a, p), radial: o.radial && ((t, a) => o.radial!(u(t), a)), capEnd: false });
}
/** a plate with two faces that meet at its rim: `mid` is the middle of it, `half` half its thickness there (0 closes it). Its rows crowd toward the rim (v = 1). */
function slab(g: Geo, nu: number, nv: number, mid: (u: number, v: number) => THREE.Vector3, half: (u: number, v: number) => number, paint: (u: number, v: number, top: boolean) => RGB) {
  const V_ = (j: number) => 1 - Math.pow(1 - j / nv, 1.6), P = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => mid(i / nu, V_(j)))), at = (i: number, j: number) => P[clamp(i, 0, nu)][clamp(j, 0, nv)], n = V();
  for (const k of [1, -1]) {
    const m = g.mark(), id: number[][] = [];
    for (let i = 0; i <= nu; i++) {
      const row: number[] = [];
      for (let j = 0; j <= nv; j++) { const q = j || 1; n.crossVectors(V().subVectors(at(i + 1, q), at(i - 1, q)), V().subVectors(at(i, q + 1), at(i, q - 1))).normalize().multiplyScalar(k); row.push(g.v(P[i][j].clone().addScaledVector(n, half(i / nu, V_(j))), n, paint(i / nu, V_(j), k > 0))); }
      id.push(row);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = id[i][j], b = id[i + 1][j], c = id[i + 1][j + 1], d = id[i][j + 1]; if (k > 0) g.quad(a, b, c, d); else g.quad(a, d, c, b); }
    g.smooth(m.v, m.i);
  }
}
/** a pod: the float of a kelp, a swollen tip (8 triangles) */
function pod(g: Geo, at: THREE.Vector3, d: THREE.Vector3, r: number, len: number, c: RGB) {
  const a = sideOf(d), b = V().crossVectors(d, a), foot = g.v(at, d.clone().negate(), shade(c, 0.7)), mid = at.clone().addScaledVector(d, len * 0.45), ring = [a, b, a.clone().negate(), b.clone().negate()].map((n) => g.v(mid.clone().addScaledVector(n, r), n, c)), tip = g.v(at.clone().addScaledVector(d, len), d, shade(c, 1.15));
  for (let i = 0; i < 4; i++) { g.tri(ring[(i + 1) % 4], ring[i], foot); g.tri(ring[i], ring[(i + 1) % 4], tip); }
}
/** a colony of another species, small, on a surface that faces `up` */
function graft(ctx: Ctx, species: string, at: THREE.Vector3, up: THREE.Vector3, height: number, fine = 0.5) {
  const sp = S[species], sub: Ctx = { ...ctx, R: mulberry(Math.floor(ctx.R() * 1e9)), seed: 1 + Math.floor(ctx.R() * 900), bark: new Geo(), leaf: new Geo(), q: ctx.q * fine, P: { ...ctx.P, height, spread: 1, density: 0.8, colour: sp.colours[Math.floor(ctx.R() * sp.colours.length)] } };
  sp.build(sub);
  const m = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(UP, up).multiply(new THREE.Quaternion().setFromAxisAngle(UP, ctx.R() * TAU)), V(1, 1, 1));
  for (const [to, from] of [[ctx.bark, sub.bark], [ctx.leaf, sub.leaf]] as const) { const k = to.mark(); for (const a of ['p', 'n', 'c'] as const) for (const v of from[a]) to[a].push(v); for (const i of from.i) to.i.push(i + k.v); to.transformFrom(k, m); }
}

/* ------------------------------------------------------------------ branching corals */
S['staghorn-thicket'] = {
  label: 'Staghorn thicket', height: [0.3, 0.8, 1.6], colours: ['#b98a52', '#7f8fc9', '#c6b48c', '#8f6fae', '#7a9a62', '#c77f8c'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), tip = pale(body, 0.85), dark = shade(body, 0.36), wide = h * 0.62 * W(ctx);
    // branches fork and turn up toward the light; the ends that still grow are pale
    const grow = (p: THREE.Vector3, d: THREE.Vector3, len: number, rad: number, depth: number) => {
      const last = depth >= (ctx.q > 0.5 ? 3 : 2) || (depth === 2 && R() < 0.35), segs = ctx.q > 0.6 ? (last ? 3 : 4) : 2, pts = bentPath(p, d, len, segs, { pull: UP, pullAmt: 0.6, gnarl: 0.15, R });
      sweep(ctx.bark, pts, (t) => rad * lerp(1, last ? 0.5 : 0.78, t), {
        sides: sides(ctx, depth > 1 ? 5 : 7), radial: (t, a) => 1 + (noise3(a * 2.2, t * len * 60, depth * 3 + p.x * 40, ctx.seed) - 0.5) * 0.34,
        color: (t, a, q) => mixc(shade(mixc(dark, body, sstep(0, h * 0.4, q.y)), 0.86 + 0.28 * noise3(a * 3, q.y * 70, q.x * 40, ctx.seed + 3)), tip, last ? sstep(0.42, 0.95, t) : 0),
      });
      if (last) return;
      const kids = depth === 0 ? 3 : R() < 0.5 ? 3 : 2, ph = R() * TAU;
      for (let i = 0; i < kids; i++) {
        const t = i === 0 ? 0.98 : 0.3 + R() * 0.55, at = along(pts, t), s = sideOf(at.d).applyAxisAngle(at.d, ph + (i / kids) * TAU + R() * 0.6), open = i === 0 ? 0.35 : 0.85 + R() * 0.3;
        grow(at.p, at.d.clone().multiplyScalar(Math.cos(open)).addScaledVector(s, Math.sin(open)).normalize(), len * (0.68 + R() * 0.16), rad * 0.76, depth + 1);
      }
    };
    mound(ctx, wide * 0.85, h * 0.09, shade(body, 0.6));
    for (let i = 0, n = N(ctx, 11, 0.6); i < n; i++) {
      const a = i * 2.39996 + R() * 0.5, out = Math.sqrt(i / n);
      grow(flat(a).multiplyScalar(wide * 0.62 * out), V(0, 1, 0).addScaledVector(flat(a), 0.12 + out * 1.05).normalize(), h * (0.36 + R() * 0.09), h * 0.034, 0);
    }
  },
};
S.elkhorn = {
  label: 'Elkhorn coral', height: [0.4, 1, 2], colours: ['#b9853f', '#a8743a', '#c79a5a'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), rim = pale(body, 0.88), dark = shade(body, 0.42), speck = (p: THREE.Vector3) => 0.8 + 0.4 * noise3(p.x * 26, p.y * 26, p.z * 26, ctx.seed);
    // an arm ends in broad flat antlers, held out level to the light and split into fingers; the edge that grows is white
    const palm = (p: THREE.Vector3, d: THREE.Vector3, len: number, w0: number, w1: number, fingers: number) => {
      const nv = Math.round(lerp(2, 8, ctx.q)), pts = bentPath(p, d, len, nv, { pull: V(0, 0.45, 0), pullAmt: 1 }), s = V().crossVectors(d, UP).normalize(), long = Array.from({ length: fingers }, () => 0.72 + R() * 0.28), bend = R() * 0.3;
      const cut = (u: number) => { const k = Math.min(fingers - 1e-3, u * fingers), i = Math.floor(k), f = Math.sin((k - i) * Math.PI); const next = long[clamp(i + (k - i > 0.5 ? 1 : -1), 0, fingers - 1)]; return lerp((long[i] + next) * 0.5, long[i], Math.pow(f, 0.6)) * (0.86 + 0.14 * Math.pow(f, 0.6)); };
      slab(ctx.bark, fingers * Math.round(lerp(2, 6, ctx.q)), nv, (u, v) => {
        const c = (u - 0.5) * 2, L = cut(u), at = along(pts, v * L), wide = lerp(w0, w1, sstep(0, 0.75, v)) * (1 + 0.24 * v * v);
        return at.p.addScaledVector(s, c * wide).add(V(0, c * c * w1 * (0.12 + bend * v), 0));
      }, (u, v) => w1 * 0.13 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.5) * 2, 6)), 0.5) * Math.pow(Math.max(0, 1 - v ** 9), 0.5) * lerp(1.5, 0.85, v), (u, v, top) => {
        const q = along(pts, v).p, edge = Math.max(sstep(0.9, 1, v), sstep(0.93, 1, Math.abs(u - 0.5) * 2) * sstep(0.4, 0.8, v) * 0.6) * 0.9;
        return mixc(shade(mixc(dark, body, sstep(-0.1, h * 0.45, q.y)), (top ? 1 : 0.84) * speck(V(q.x + u, q.y, q.z + v))), rim, edge * (top ? 1 : 0.7));
      });
    };
    mound(ctx, h * 0.34 * W(ctx), h * 0.12, shade(body, 0.55));
    for (let i = 0, n = N(ctx, 7, 0.55); i < n; i++) {
      const a = (i / n) * TAU + R() * 0.5, out = flat(a), low = i % 2, len = h * (low ? 0.36 : 0.52) * (0.9 + R() * 0.2), dir = V(0, low ? 0.62 : 1.5, 0).addScaledVector(out, W(ctx)).normalize(), arm = bentPath(out.clone().multiplyScalar(h * 0.06), dir, len, 5, { pull: out, pullAmt: 0.35, gnarl: 0.05, R }), end = along(arm, 0.96), r = h * 0.05;
      sweep(ctx.bark, arm, (t) => r * lerp(1.25, 0.95, t), { sides: sides(ctx, 9), up: UP, aspect: 0.72, color: (_t, _a, p) => shade(mixc(dark, body, sstep(0, h * 0.4, p.y)), speck(p)), capEnd: true });
      const kids = 2 + Math.round(R());
      for (let k = 0; k < kids; k++) { const turn = (k / (kids - 1) - 0.5) * 1.35 + (R() - 0.5) * 0.3, d = V(Math.cos(a + turn), 0.24 + R() * 0.3, Math.sin(a + turn)).normalize(); palm(end.p.clone().addScaledVector(d, -r), d, h * (0.34 + R() * 0.14), r * 1.05, h * (0.105 + R() * 0.045), 3 + Math.round(R() * 3)); }
      if (R() < 0.7) { const at = along(arm, 0.55), d = V(Math.cos(a + 0.9), 0.75, Math.sin(a + 0.9)).normalize(); palm(at.p, d, h * 0.3, r * 0.6, h * 0.085, 3); }
    }
  },
};
S.pillar = {
  label: 'Pillar coral', height: [0.5, 1.4, 3], colours: ['#a58a57', '#8c7a4c', '#b59d72'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), dark = shade(body, 0.45), fur = pale(body, 0.5);
    mound(ctx, h * 0.42 * W(ctx), h * 0.12, shade(body, 0.6));
    for (let i = 0, n = N(ctx, 11, 0.7); i < n; i++) {
      const a = i * 2.39996, d = h * 0.3 * W(ctx) * Math.sqrt(i / n), len = h * (i ? 0.34 + R() * 0.56 : 1) * (1 - 0.3 * (d / h)), r = h * (0.05 + R() * 0.022), ph = R() * 9, path = bentPath(flat(a).multiplyScalar(d), V((R() - 0.5) * 0.2, 1, (R() - 0.5) * 0.2).normalize(), len, 8, { gnarl: 0.03, R });
      // columns of soft polyps: a blunt head, swellings, and the fuzz as light and dark
      finger(ctx.bark, path, (u) => r * (1 + 0.15 * Math.sin(u * 8 + ph) + 0.08 * Math.sin(u * 21 + ph * 2)) * lerp(1.2, 1, u), {
        sides: sides(ctx, 14, 7), rings: Math.round(lerp(8, 20, ctx.q) * lerp(0.6, 1, len / h)), blunt: 1.1, radial: (u, b) => 1 + (noise3(Math.cos(b) * 5, u * len * 26, Math.sin(b) * 5 + i * 9, ctx.seed) - 0.5) * 0.26,
        paint: (u, b, q) => mixc(mixc(dark, body, sstep(0, h * 0.3, q.y)), fur, clamp((noise3(Math.cos(b) * 9, u * len * 60, Math.sin(b) * 9 + i * 5, ctx.seed + 3) - 0.42) * 2.4, 0, 0.8) + sstep(0.85, 1, u) * 0.2),
      });
    }
  },
};
S.finger = {
  label: 'Finger coral', height: [0.15, 0.45, 0.9], colours: ['#a99bb8', '#c9b27c', '#93a06a', '#b98c74'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), dark = shade(body, 0.4), tip = pale(body, 0.5), wide = h * 0.95 * W(ctx);
    mound(ctx, wide * 0.92, h * 0.34, shade(body, 0.45));
    for (let i = 0, n = N(ctx, 54, 0.45); i < n; i++) {
      const a = i * 2.39996, d = Math.sqrt((i + 0.4) / n), out = flat(a), at = out.clone().multiplyScalar(wide * 0.66 * d).add(V(0, h * 0.2 * (1 - d * d), 0)), dir = V(0, 1, 0).addScaledVector(out, d * 0.95).normalize(), len = h * (0.46 + R() * 0.3) * (1 - d * 0.32), r = h * (0.05 + R() * 0.018);
      const path = bentPath(at, dir, len, 5, { pull: UP, pullAmt: 0.25, gnarl: 0.09, R }), knob = (u: number) => r * lerp(0.82, 1.25, sstep(0.35, 0.85, u)), paint = (u: number, b: number, q: THREE.Vector3) => mixc(shade(mixc(dark, body, sstep(h * 0.05, h * 0.55, q.y)), 0.88 + 0.24 * noise3(b * 3, q.y * 60, q.x * 40, ctx.seed)), tip, sstep(0.7, 1, u) * 0.75);
      finger(ctx.bark, path, knob, { sides: sides(ctx, 8, 5), rings: ctx.q > 0.6 ? 5 : 3, paint, blunt: 0.9 });
      if (R() < 0.5 && ctx.q > 0.5) { const f = along(path, 0.5); finger(ctx.bark, bentPath(f.p, wobble(f.d, 0.9, R), len * 0.44, 3, { pull: UP, pullAmt: 0.4 }), (u) => knob(0.4 + u * 0.6) * 0.85, { sides: sides(ctx, 7, 5), rings: 3, paint, blunt: 0.9 }); }
    }
  },
};

/* ------------------------------------------------------------------ plates and mounds */
S.cabbage = {
  label: 'Scroll coral', height: [0.25, 0.6, 1.3], colours: ['#c2ab4e', '#9aa655', '#b88a5c', '#8f86b4'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), rim = pale(body, 0.75), dark = shade(body, 0.34);
    mound(ctx, h * 0.62 * W(ctx), h * 0.14, shade(body, 0.55));
    // one thin plate winds outward like a paper scroll: steep and narrow in the middle, wide and almost level outside
    const whorl = (at: THREE.Vector3, r: number, high: number, turns: number) => {
      const ph = R() * TAU, folds = 6 + Math.round(R() * 3), nu = Math.round(turns * lerp(16, 40, ctx.q)), nv = Math.round(lerp(3, 7, ctx.q)), s = ctx.seed + Math.round(ph * 90);
      slab(ctx.leaf, nu, nv, (u, v) => {
        const a = u * turns * TAU + ph, end = Math.min(1, Math.min(u * 9, (1 - u) * 7)), open = lerp(0.34, 1, Math.pow(u, 0.75)), edge = noise3(Math.cos(a) * 1.7, u * turns * 2, Math.sin(a) * 1.7, s), reach = r * open * (0.78 + 0.42 * edge) * lerp(0.62, 1, Math.sqrt(end)), wave = v * v * (Math.sin(a * folds + u * 5) * 0.1 + Math.sin(a * folds * 1.7 + ph) * 0.035);
        const rho = r * open * 0.13 + reach * Math.pow(v, 0.9), tall = high * lerp(1, 0.4, Math.pow(u, 0.8)) * (0.82 + 0.36 * edge);
        return at.clone().add(V(Math.cos(a) * rho, tall * Math.pow(v, 1.35) + r * wave, Math.sin(a) * rho));
      }, (_u, v) => h * 0.0085 * Math.sqrt(Math.max(0, 1 - v ** 8)), (u, v, top) => {
        const ridge = Math.abs((((u * turns * 42 + noise3(u * 30, v * 4, 1, s) * 1.6) % 1) + 1) % 1 - 0.5) * 2;
        return mixc(shade(mixc(dark, body, sstep(0.02, 0.6, v)), (top ? 0.78 + 0.34 * ridge : 0.6)), rim, sstep(0.92, 1, v) * (top ? 0.8 : 0.5));
      });
    };
    whorl(V(0, 0, 0), h * 0.92 * W(ctx), h, 2.6);
    for (let i = 0, n = N(ctx, 3, 0.7); i < n; i++) { const a = (i / n) * TAU + R(), k = 0.42 + R() * 0.2; whorl(flat(a).multiplyScalar(h * 0.72 * W(ctx)), h * k * 1.05 * W(ctx), h * k * 1.2, 1.7); }
  },
  rough: [0.86, 0.8],
};
S['star-coral'] = {
  label: 'Great star coral', height: [0.3, 0.9, 2.2], colours: ['#8d8a4c', '#a4603c', '#5f8a78', '#8a7a9c'],
  build: (ctx) => {
    const h = H(ctx), body = COL(ctx), dark = shade(body, 0.3), cup = pale(body, 0.6), s = ctx.seed, w = h * 0.86 * W(ctx), f = 7.5;
    // a lobed mound set with polyps, each a dark eye in a pale raised cup
    ball(ctx.bark, Math.max(5, Math.round(34 * Math.pow(ctx.q, 1.2))), (n) => {
      const lobes = fbm3(n.x * 1.7 + s, n.y * 1.7, n.z * 1.7, 2, s), [d] = cells(n.x * f, n.y * f, n.z * f, s), k = 0.8 + lobes * 0.46 + 0.02 * sstep(0.5, 0.25, d) - 0.022 * sstep(0.2, 0.06, d);
      return V(n.x * w * k * (n.y < 0 ? 1 + n.y * 0.22 : 1), Math.max(-h * 0.08, (n.y * 0.62 + 0.38) * h * k), n.z * w * k * (n.y < 0 ? 1 + n.y * 0.22 : 1));
    }, (n) => { const [d, e] = cells(n.x * f, n.y * f, n.z * f, s), light = 0.55 + 0.45 * sstep(-0.35, 0.65, n.y); return shade(mixc(mixc(body, cup, sstep(0.46, 0.3, d) * 0.6), dark, Math.max(sstep(0.2, 0.08, d), sstep(0.16, 0, e) * 0.5)), light); });
  },
};
S.leather = {
  label: 'Toadstool leather coral', height: [0.15, 0.4, 0.8], colours: ['#b8935c', '#c9ae74', '#9a7f58', '#a89a52'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), foot = pale(body, 0.3), r = h * 0.8 * W(ctx), ph = R() * 9, folds = 6 + Math.round(R() * 2);
    lathe(ctx.bark, [[h * 0.34, -h * 0.03], [h * 0.24, h * 0.06], [h * 0.17, h * 0.26], [h * 0.19, h * 0.5], [h * 0.36, h * 0.66], [r * 0.74, h * 0.74]], V(), sides(ctx, 20, 8), (t, a) => shade(foot, 0.5 + 0.45 * t + 0.09 * Math.sin(a * 11 + t * 4)), (_t, a) => 1 + 0.06 * Math.sin(a * 5 + ph) + 0.03 * Math.sin(a * 13), false);
    // the cap folds like a hat's brim, and is covered with the open flowers of its polyps
    const cap = (a: number, v: number) => { const f = 0.8 * Math.sin(a * folds + ph) + 0.35 * Math.sin(a * (folds + 3) + ph * 2), rr = r * v * (1 + 0.1 * v * f); return V(Math.cos(a) * rr, h * (0.8 + 0.12 * Math.sin(v * 2.4) - 0.2 * v ** 5) + r * 0.2 * v ** 2.2 * f, Math.sin(a) * rr); };
    slab(ctx.leaf, Math.round(lerp(18, 66, ctx.q)), Math.round(lerp(3, 10, ctx.q)), (u, v) => cap(-u * TAU, v), (_u, v) => h * 0.028 * Math.sqrt(Math.max(0, 1 - v ** 6)), (u, v, top) => shade(body, (top ? 0.7 + 0.35 * v : 0.5) * (0.9 + 0.2 * noise3(u * 40, v * 9, 2, ctx.seed))));
    for (let i = 0, n = Math.round(900 * ctx.q * ctx.q * Number(ctx.P.density)); i < n; i++) {
      const a = i * 2.39996, v = Math.sqrt((i + 0.5) / n) * 0.97, at = cap(a, v), up = V().crossVectors(cap(a + 0.05, v).sub(at), cap(a, v + 0.03).sub(at)).normalize(), long = h * (0.034 + R() * 0.026) * lerp(2.6, 1, ctx.q), tint = jitter(pale(body, 0.55), R, 0.1);
      if (up.y < 0) up.negate();
      at.addScaledVector(up, h * 0.02);
      const e = sideOf(up).applyAxisAngle(up, i), f = V().crossVectors(up, e), foot = ctx.leaf.v(at, up, shade(tint, 0.6)), rim = Array.from({ length: 5 }, (_, k) => ctx.leaf.v(at.clone().addScaledVector(up, long).addScaledVector(e, Math.cos(k * 1.2566) * long * 0.52).addScaledVector(f, Math.sin(k * 1.2566) * long * 0.52), up, tint));
      for (let k = 0; k < 5; k++) ctx.leaf.tri(foot, rim[k], rim[(k + 1) % 5]);
    }
  },
  rough: [0.8, 0.78],
};

/* ------------------------------------------------------------------ fans, whips and soft trees */
S['sea-fan'] = {
  label: 'Sea fan', height: [0.3, 0.95, 1.8], colours: ['#8b5aa8', '#c9a23c', '#a8486a', '#7a6ec0'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), rib = shade(body, 0.5), lace = pale(body, 0.14), w = h * 0.6 * W(ctx), s = ctx.seed;
    const inside = (x: number, y: number) => { const u = x / w, v = (y - h * 0.52) / (h * 0.48), lobe = 1 + 0.09 * Math.sin(Math.atan2(v, u) * 5 + s) + 0.05 * Math.sin(Math.atan2(v, u) * 11 + s * 2); return u * u + v * v < lobe * lobe * (v < 0 ? 1 - 0.55 * v * v : 1); };
    const bow = (x: number, y: number) => V(x, y, Math.sin((x / w) * 1.4) * h * 0.05 + (noise3(x * 4 + 9, y * 4, 1, s) - 0.5) * h * 0.055);
    // the ribs grow as veins do: every spot of the fan pulls the nearest twig a step toward it, until all are reached
    const step = h * lerp(0.15, 0.05, Math.sqrt(ctx.q)), nodes: { x: number; y: number; up: number; n: number }[] = [{ x: 0, y: h * 0.06, up: -1, n: 0 }, { x: 0, y: h * 0.11, up: 0, n: 0 }];
    let left: [number, number][] = [];
    for (let y = h * 0.1; y < h * 1.1; y += step * 1.15) for (let x = -w * 1.15; x < w * 1.15; x += step * 1.15) { const px = x + (R() - 0.5) * step, py = y + (R() - 0.5) * step; if (inside(px, py)) left.push([px, py]); }
    for (let round = 0; round < 60 && left.length; round++) {
      const pull = new Map<number, [number, number]>();
      left = left.filter(([x, y]) => {
        let best = 1e9, at = 0;
        for (let i = 0; i < nodes.length; i++) { const d = (nodes[i].x - x) ** 2 + (nodes[i].y - y) ** 2; if (d < best) { best = d; at = i; } }
        if (best < (step * 0.9) ** 2) return false;
        const d = Math.sqrt(best), p = pull.get(at) ?? [0, 0]; p[0] += (x - nodes[at].x) / d; p[1] += (y - nodes[at].y) / d; pull.set(at, p);
        return true;
      });
      for (const [i, [x, y]] of pull) { const l = Math.hypot(x, y); if (l > 0.05) nodes.push({ x: nodes[i].x + (x / l) * step, y: nodes[i].y + (y / l) * step, up: i, n: 0 }); }
    }
    for (let i = nodes.length - 1; i > 0; i--) { nodes[i].n += 1; nodes[nodes[i].up].n += nodes[i].n; }
    const thick = (n: number) => h * (0.0022 + 0.0026 * Math.pow(n, 0.4));
    for (let i = 1; i < nodes.length; i++) { const n = nodes[i], u = nodes[n.up], r0 = thick(u.n), r1 = thick(n.n); sweep(ctx.bark, [bow(u.x, u.y), bow(n.x, n.y)], (t) => lerp(r0, r1, t), { sides: r0 > h * 0.009 && ctx.q > 0.5 ? 6 : 3, color: () => mixc(lace, rib, sstep(1, 30, n.n)), capEnd: n.n < 2 }); }
    // between the ribs a net, its meshes widening away from the foot
    const net = h * lerp(0.1, 0.026, Math.sqrt(ctx.q)), high = net * 0.86, line = h * lerp(0.012, 0.0042, Math.sqrt(ctx.q)), knot = new Map<string, THREE.Vector3>(), way = V(), side = V();
    const at = (i: number, j: number) => { const key = `${i},${j}`; let p = knot.get(key); if (!p) { const y = h * 0.1 + j * high + (noise3(i * 1.7, j * 1.7, 5, s) - 0.5) * net * 0.7, x = ((i + (j % 2) * 0.5) * net + (noise3(i * 1.7 + 40, j * 1.7, 5, s) - 0.5) * net * 0.8) * lerp(0.62, 1.12, y / h); knot.set(key, (p = V(x, y, inside(x, y) ? 1 : 0))); } return p; };
    const span = Math.ceil((w * 1.3) / (net * 0.62));
    for (let j = 0; j * high < h * 1.05; j++) for (let i = -span; i <= span; i++) {
      const a = at(i, j);
      if (!a.z) continue;
      for (const b of [at(i + (j % 2), j + 1), at(i + (j % 2) - 1, j + 1)]) {
        if (!b.z) continue;
        const p = bow(a.x, a.y), q = bow(b.x, b.y), c = shade(lace, 0.78 + 0.4 * noise3(a.x * 9, a.y * 9, 3, s)), m = ctx.leaf.mark();
        side.set(-(way.subVectors(q, p)).y, way.x, 0).normalize().multiplyScalar(line * 0.5);
        for (const v of [p.clone().sub(side), p.clone().add(side), q.clone().add(side), q.clone().sub(side)]) ctx.leaf.v(v, V(0.12 * Math.sin((v.x / w) * 1.4), 0.1, 1).normalize(), c);
        ctx.leaf.quad(m.v, m.v + 3, m.v + 2, m.v + 1);
      }
    }
    sweep(ctx.bark, [V(0, -h * 0.02, 0), bow(0, h * 0.07)], (t) => h * lerp(0.034, 0.018, t), { sides: 8, color: () => rib });
    mound(ctx, h * 0.13, h * 0.045, rib);
  },
  rough: [0.9, 0.9],
};
S['sea-whip'] = {
  label: 'Red sea whip', height: [0.3, 1, 2], colours: ['#c8452e', '#d9822b', '#b9355c', '#dcbf4a', '#8a4fa0'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), dark = shade(body, 0.45), dots = pale(body, 0.65);
    mound(ctx, h * 0.15, h * 0.05, dark);
    const rod = (p: THREE.Vector3, d: THREE.Vector3, len: number, r: number, depth: number) => {
      const pts = bentPath(p, d, len, Math.round(lerp(4, 16, ctx.q)), { pull: UP, pullAmt: 0.7, gnarl: 0.05, R });
      sweep(ctx.bark, pts, (t) => r * lerp(1, 0.55, t), { sides: sides(ctx, 6, 3), radial: (t, a) => 1 + (noise3(a * 3, t * len * 70, p.x * 50, ctx.seed) - 0.5) * 0.3, color: (t, a, q) => mixc(mixc(dark, body, sstep(0, h * 0.25, q.y)), dots, noise3(a * 4, t * len * 90, p.z * 50, ctx.seed + 5) > 0.66 ? 0.6 : 0) });
      if (depth > 1) return;
      for (let i = 0, n = depth ? 1 : 2 + Math.round(R()); i < n; i++) { const at = along(pts, 0.1 + R() * 0.4); rod(at.p, wobble(at.d, 0.75, R), len * (0.72 - depth * 0.1) * (0.8 + R() * 0.3), r * 0.86, depth + 1); }
    };
    for (let i = 0, n = N(ctx, 7, 0.7); i < n; i++) { const a = (i / n) * TAU + R(); rod(V(0, 0, 0), V(0, 1, 0).addScaledVector(flat(a), (0.25 + R() * 0.55) * W(ctx)).normalize(), h * (0.62 + R() * 0.38), h * 0.0085, 0); }
  },
};
S.carnation = {
  label: 'Carnation coral', height: [0.15, 0.45, 1], colours: ['#d2486e', '#e07a3c', '#a04fb0', '#e2a2b8', '#c93a34'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), stem = mixc(PALE, body, 0.22), bud = pale(body, 0.12);
    // a tree held up by water: a glassy trunk, and at the end of every twig a tuft of polyps
    const tuft = (at: THREE.Vector3, d: THREE.Vector3, r: number) => {
      const m = N(ctx, 9, 0.5);
      for (let k = 0; k < m; k++) { const n = wobble(d, 1.25, R), s = sideOf(n), c = jitter(bud, R, 0.16); for (const x of ctx.q > 0.6 ? [0, 1.57] : [0]) leaf(ctx.leaf, at, n, s.clone().applyAxisAngle(n, x), r * (0.8 + R() * 0.5), r * 0.7, { shape: LEAF.oval, segs: 2, color: shade(c, 0.62), tip: c, flat: true, bias: n, biasAmt: 0.7 }); }
    };
    const grow = (p: THREE.Vector3, d: THREE.Vector3, len: number, r: number, depth: number) => {
      const pts = bentPath(p, d, len, 4, { pull: UP, pullAmt: 0.2, gnarl: 0.1, R });
      sweep(ctx.bark, pts, (t) => r * lerp(1, 0.6, t), { sides: sides(ctx, 7), color: (t, a) => shade(stem, 0.7 + 0.25 * t + 0.08 * Math.sin(a * 5)) });
      if (depth === 2) { for (const t of [0.35, 0.7, 1]) { const at = along(pts, t); tuft(at.p, at.d, h * 0.062); } return; }
      for (let i = 0, n = ctx.q > 0.5 ? (depth ? 5 : 7) : depth ? 3 : 5, ph = R() * TAU; i < n; i++) { const at = along(pts, lerp(0.3, 1, (i + 0.5) / n)), s = sideOf(at.d).applyAxisAngle(at.d, ph + i * 2.4); grow(at.p, at.d.clone().multiplyScalar(0.5).add(s).normalize(), len * (depth ? 0.62 : 0.5) * (1.1 - 0.3 * (i / n)), r * 0.52, depth + 1); }
    };
    grow(V(0, -h * 0.02, 0), V(0.05, 1, 0.04).normalize(), h * 0.62, h * 0.075, 0);
  },
  rough: [0.45, 0.65],
};

/* ------------------------------------------------------------------ sponges */
S['tube-sponge'] = {
  label: 'Yellow tube sponge', height: [0.2, 0.75, 1.8], colours: ['#e0b52e', '#8e6bb0', '#c96a34', '#c9b58c'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), dark = shade(body, 0.45), s = ctx.seed;
    mound(ctx, h * 0.3 * W(ctx), h * 0.12, shade(body, 0.75));
    for (let i = 0, n = N(ctx, 7, 0.8); i < n; i++) {
      const a = (i / n) * TAU + R() * 0.6, d = i ? h * (0.07 + R() * 0.07) * W(ctx) : 0, len = h * (i ? 0.42 + R() * 0.5 : 1), r = h * (0.062 + R() * 0.02), pts = bentPath(flat(a).multiplyScalar(d), V(0, 1, 0).addScaledVector(flat(a), i ? 0.12 + R() * 0.2 : 0.02).normalize(), len, Math.round(lerp(6, 12, ctx.q)), { gnarl: 0.035, R }), ph = R() * 9;
      openTube(ctx.bark, pts, (t) => r * (0.78 + 0.34 * Math.sin(t * 2.6) + 0.07 * Math.sin(t * 11 + ph)), {
        sides: sides(ctx, 14, 8), wall: r * 0.34, deep: r * 3.2, inside: shade(body, 0.3), rim: pale(body, 0.1), radial: (t, b) => 1 + (noise3(Math.cos(b) * 2.6, t * len * 14, Math.sin(b) * 2.6 + i * 7, s) - 0.5) * 0.4 + (noise3(Math.cos(b) * 7, t * len * 42, Math.sin(b) * 7 + i * 7, s + 4) - 0.5) * 0.12,
        paint: (t, b, q) => mixc(dark, shade(body, 0.78 + 0.5 * noise3(Math.cos(b) * 5, t * len * 34, Math.sin(b) * 5 + i * 3, s + 2)), sstep(-0.02, h * 0.3, q.y)),
      });
    }
  },
  rough: [0.92, 0.9],
};
S['vase-sponge'] = {
  label: 'Azure vase sponge', height: [0.15, 0.4, 0.9], colours: ['#a88fd0', '#d592b4', '#7f9fd8', '#c7a66a'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), body = COL(ctx), glow = pale(body, 0.5), dark = shade(body, 0.4), s = ctx.seed;
    for (let i = 0, n = N(ctx, 2.4, 1); i < n; i++) {
      const k = i ? 0.55 + R() * 0.25 : 1, a = R() * TAU, at = i ? flat(a).multiplyScalar(h * 0.36 * W(ctx)) : V(), len = h * k, r = h * 0.3 * k * W(ctx), pts = bentPath(at, V((R() - 0.5) * 0.25, 1, (R() - 0.5) * 0.25).normalize(), len, Math.round(lerp(7, 14, ctx.q)), { gnarl: 0.02, R });
      // winding ridges run up and down its wall; their crests shine
      const ridge = (t: number, b: number) => { const w = noise3(Math.cos(b) * 2.1, t * 2.4, Math.sin(b) * 2.1 + i * 4, s) * 2.4 + (b / TAU) * 15; return Math.abs(((w % 1) + 1) % 1 - 0.5) * 2; };
      openTube(ctx.bark, pts, (t) => r * lerp(0.42, 1, Math.pow(t, 0.75)), { sides: sides(ctx, 34, 12), wall: r * 0.16, deep: len * 0.6, inside: shade(body, 0.38), rim: mixc(body, glow, 0.6), radial: (t, b) => 0.86 + 0.25 * ridge(t, b) * sstep(0.02, 0.2, t) + (noise3(Math.cos(b) * 9, t * 14, Math.sin(b) * 9 + i, s) - 0.5) * 0.07, paint: (t, b, q) => mixc(mixc(dark, body, sstep(0, h * 0.25, q.y)), glow, sstep(0.45, 1, ridge(t, b)) * 0.85) });
    }
  },
  rough: [0.7, 0.7],
};

/* ------------------------------------------------------------------ kelps, seaweeds and seagrass */
const KELP = ['#8f6d20', '#a5812b', '#7a661f', '#b48f38'].map(rgb);
/** the claw that holds a kelp to its rock */
function holdfast(ctx: Ctx, r: number, c: RGB) {
  const { R } = ctx;
  blob(ctx.bark, V(0, r * 0.32, 0), r * 0.36, r * 0.42, r * 0.36, () => shade(c, 0.7), { w: 7, h: 5 });
  for (let i = 0, n = N(ctx, 26, 0.4); i < n; i++) {
    const a = i * 2.39996, d = r * (0.6 + R() * 0.55), out = flat(a), side = V(-out.z, 0, out.x).multiplyScalar((R() - 0.5) * r * 0.5);
    sweep(ctx.bark, spline([V(0, r * (0.35 + R() * 0.3), 0), out.clone().multiplyScalar(d * 0.55).add(V(0, r * 0.26, 0)), out.clone().multiplyScalar(d).add(side).add(V(0, -r * 0.12, 0))], 5), (t) => r * 0.075 * (1 - t * 0.55), { sides: 4, color: (t) => shade(c, 0.55 + 0.4 * t) });
  }
}
/** a long thin blade with wrinkled edges: from where, which way, across what; `sag` bends it down, `wave` is how deep its edge folds */
function blade(ctx: Ctx, at: THREE.Vector3, d: THREE.Vector3, side: THREE.Vector3, len: number, wide: number, c: RGB, o: { sag?: number; wave?: number; segs?: number; across?: number; tip?: RGB; shape?: (t: number) => number; spine?: number } = {}) {
  const { R } = ctx, segs = o.segs ?? Math.round(lerp(4, 9, ctx.q)), across = o.across ?? (ctx.q > 0.6 ? 2 : 1), ph = R() * 9, up = V().crossVectors(side, d).normalize(), pts = bentPath(at, d, len, segs, { pull: V(0, -1, 0), pullAmt: o.sag ?? 0.4 }), shape = o.shape ?? ((t: number) => Math.min(1, t * 5) * (1 - 0.75 * t ** 3)), wave = o.wave ?? 0.3;
  sheet(ctx.leaf, segs, across, (u, v) => { const k = Math.round(u * segs), s = (v - 0.5) * 2, w = wide * 0.5 * shape(u); return pts[k].clone().addScaledVector(side, s * w).addScaledVector(up, Math.abs(s) * w * wave * Math.sin(u * len * 17 + ph + s * 1.4) - (o.spine ?? 0) * (1 - Math.abs(s)) * w); }, (u, v) => mixc(shade(c, 0.8 + 0.28 * Math.abs(v - 0.5) * 2), o.tip ?? shade(c, 1.15), u * u));
}
S['giant-kelp'] = {
  label: 'Giant kelp', height: [2, 8, 14], colours: ['#a5812b', '#8a7424', '#b48f38'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), tone = COL(ctx), stipe = shade(tone, 0.62), float = pale(tone, 0.3), flow = V(1, 0, 0.28).normalize(), across = V(-flow.z, 0, flow.x);
    holdfast(ctx, 0.24 + h * 0.016, stipe);
    for (let s = 0, n = N(ctx, 9, 0.5); s < n; s++) {
      const a = (s / n) * TAU + R(), reach = h * (s ? 0.45 + 0.55 * Math.sqrt(R()) : 1), foot = flat(a).multiplyScalar(0.07), lean = flat(a).multiplyScalar(0.06 * W(ctx)).addScaledVector(flow, 0.05), ctrl = [foot.clone().setY(0.1)];
      // the stems rise on their floats, and what is too long for the water streams along under its surface
      for (let k = 1; k <= 5; k++) ctrl.push(foot.clone().addScaledVector(lean, reach * (k / 5) * 1.5).add(V((R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3)).setY(0.1 + (reach - 0.1) * (k / 5)));
      const surface = reach > h * 0.78, trail = surface ? h * (0.16 + R() * 0.18) : 0;
      if (surface) for (const k of [0.4, 1]) ctrl.push(ctrl[5].clone().addScaledVector(flow, trail * k).addScaledVector(across, (R() - 0.5) * trail * 0.8).add(V(0, 0.03, 0)));
      const long = reach + trail, pts = spline(ctrl, Math.round(lerp(12, 30, ctx.q)));
      sweep(ctx.bark, pts, (t) => 0.014 * lerp(1.15, 0.6, t), { sides: 4, color: () => stipe, capEnd: true });
      const gap = lerp(0.62, 0.23, ctx.q) / Number(ctx.P.density), wide = lerp(1.7, 1, ctx.q);
      for (let d = 0.5, k = 0; d < long; d += gap * (0.8 + R() * 0.4), k++) {
        const t = d / long, at = along(pts, t), lies = Math.abs(at.d.y) < 0.6, spin = k * 2.4 + s, out = lies ? across.clone().multiplyScalar(k % 2 ? 1 : -1) : flat(spin), dir = out.clone().multiplyScalar(0.75).addScaledVector(flow, 0.55).add(V(0, lies ? -0.05 : 0.34, 0)).normalize();
        const base = at.p.clone().addScaledVector(dir, 0.03), c = jitter(mixc(KELP[Math.floor(R() * KELP.length)], tone, 0.5), R, 0.13), len = (0.5 + R() * 0.4) * lerp(0.65, 1, Math.min(1, d / 2)) * (t > 0.96 ? 0.5 : 1), side = V().crossVectors(dir, UP).normalize();
        if (ctx.q > 0.5) pod(ctx.leaf, base, dir, 0.019, 0.075, float);
        blade(ctx, base.addScaledVector(dir, 0.06), dir, side.applyAxisAngle(dir, (R() - 0.5) * 1.3), len, (0.115 + R() * 0.045) * wide, c, { sag: lies ? 0.1 : 0.6, wave: 0.36, segs: Math.round(lerp(3, 6, ctx.q)), across: ctx.q > 0.7 ? 2 : 1, tip: mixc(shade(c, 1.35), rgb('#c9a548'), 0.35) });
      }
    }
  },
  rough: [0.6, 0.62],
};
S['bull-kelp'] = {
  label: 'Bull kelp', height: [2, 7, 14], colours: ['#8a6d2a', '#76662a'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), tone = COL(ctx), stipe = shade(tone, 0.75), flow = V(1, 0, 0.35).normalize(), across = V(-flow.z, 0, flow.x);
    holdfast(ctx, 0.2, stipe);
    const pts = spline([V(0, 0.1, 0), V(0.05, h * 0.3, 0.1), V(0.16, h * 0.66, 0.02), V(0.28, h * 0.955, 0.08)], Math.round(lerp(12, 26, ctx.q))), top = pts[pts.length - 1];
    // one bare stem, swelling into the float that holds a mane of ribbons up in the light
    sweep(ctx.bark, pts, (t) => 0.011 + 0.02 * sstep(0.7, 1, t), { sides: sides(ctx, 8), color: (t) => shade(stipe, 0.8 + 0.3 * t), capEnd: false });
    blob(ctx.bark, top.clone().add(V(0.01, 0.055, 0)), 0.068, 0.085, 0.068, (n) => shade(pale(tone, 0.2), 0.85 + 0.2 * n.y), { w: sides(ctx, 12, 7), h: sides(ctx, 8, 5) });
    for (let i = 0, n = N(ctx, 32, 0.55); i < n; i++) {
      const s = i % 2 ? 1 : -1, d = flow.clone().addScaledVector(across, s * (0.15 + R() * 0.75)).add(V(0, 0.25 + R() * 0.35, 0)).normalize(), c = jitter(mixc(KELP[i % KELP.length], tone, 0.5), R, 0.12);
      blade(ctx, top.clone().add(V(0, 0.12, 0)).addScaledVector(across, s * 0.03), d, V().crossVectors(d, UP).normalize(), h * (0.2 + R() * 0.2) * W(ctx) + 0.5, 0.09 + R() * 0.05, c, { sag: 0.5 + R() * 0.6, wave: 0.24, segs: Math.round(lerp(6, 14, ctx.q)), across: ctx.q > 0.9 ? 2 : 1 });
    }
  },
  rough: [0.55, 0.6],
};
S['sugar-kelp'] = {
  label: 'Sugar kelp', height: [0.3, 0.8, 1.6], colours: ['#b0842f', '#94762f', '#c0953c'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), tone = COL(ctx), stipe = shade(tone, 0.55), flow = V(1, 0, 0.3).normalize();
    holdfast(ctx, 0.12 * Math.sqrt(h), stipe);
    for (let i = 0, n = N(ctx, 11, 0.6); i < n; i++) {
      const a = i * 2.39996 + R() * 0.6, out = flat(a).multiplyScalar(0.55 * W(ctx)).addScaledVector(flow, 0.55), d = V(0, 1.1 + R() * 0.7, 0).add(out).normalize(), st = bentPath(flat(a).multiplyScalar(0.03), V(0, 1, 0).addScaledVector(out, 0.35).normalize(), h * (0.18 + R() * 0.14), 4, { R, gnarl: 0.05 }), top = st[st.length - 1];
      sweep(ctx.bark, st, () => 0.008, { sides: 5, color: () => stipe });
      const len = h * (1 + R() * 0.7), wide = h * (0.2 + R() * 0.07), side = V().crossVectors(d, UP).normalize(), segs = Math.round(lerp(8, 22, ctx.q)), pts = bentPath(top, d, len, segs, { pull: V(0, -1, 0).addScaledVector(flow, 0.35), pullAmt: 1.35 }), ph = R() * 9, c = jitter(tone, R, 0.12), up = V().crossVectors(side, d).normalize();
      // a broad belt: puckered down both sides of its middle, frilled along its edges
      sheet(ctx.leaf, segs, ctx.q > 0.6 ? 6 : 4, (u, v) => { const k = Math.round(u * segs), s = (v - 0.5) * 2, w = wide * 0.5 * Math.min(1, 0.12 + u * 5) * (1 - 0.8 * u ** 4), pucker = Math.sin(u * len * 34 + ph) * 0.09 * Math.sin(Math.abs(s) * Math.PI), frill = Math.abs(s) ** 3 * 0.42 * Math.sin(u * len * 24 + ph + (s > 0 ? 1.7 : 0)); return pts[k].clone().addScaledVector(side, s * w).addScaledVector(up, w * (pucker + frill)); }, (u, v) => { const s = Math.abs(v - 0.5) * 2; return mixc(shade(c, 0.72 + 0.34 * s + 0.16 * Math.sin(u * len * 34 + ph) * (1 - s)), shade(c, 1.3), u * u * 0.7); });
    }
  },
  rough: [0.6, 0.66],
};
S.rockweed = {
  label: 'Bladder wrack', height: [0.1, 0.32, 0.7], colours: ['#7f762c', '#6d6427', '#978434'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), tone = COL(ctx), ripe = rgb('#b8a23c');
    // flat fronds that fork again and again, with a pair of air bladders by the rib and swollen yellow ends
    const fork = (p: THREE.Vector3, d: THREE.Vector3, side: THREE.Vector3, len: number, w: number, depth: number, c: RGB) => {
      const pts = bentPath(p, d, len, 2, { pull: V(0, -1, 0), pullAmt: 0.22 }), end = pts[2], dir = V().subVectors(end, pts[1]).normalize(), last = depth === 0;
      sheet(ctx.leaf, 2, 2, (u, v) => pts[Math.round(u * 2)].clone().addScaledVector(side, (v - 0.5) * w * (last ? lerp(1, 0.8, u) : lerp(0.86, 1.2, u))), (u, v) => shade(c, (Math.abs(v - 0.5) < 0.1 ? 0.58 : 1) * (0.66 + 0.11 * (4 - depth) + u * 0.1)));
      if (last) { pod(ctx.bark, end.clone().addScaledVector(dir, -w * 0.15), dir, w * 0.44, w * 1.7, mixc(c, ripe, 0.55)); return; }
      if (depth < 3 && R() < 0.6 && ctx.q > 0.5) for (const s of [-1, 1]) pod(ctx.bark, pts[1].clone().addScaledVector(side, s * w * 0.3), dir, w * 0.26, w * 0.7, shade(c, 1.15));
      for (const s of [-1, 1]) { const turn = 0.36 + R() * 0.24, nd = dir.clone().addScaledVector(side, s * turn).normalize(); fork(end, nd, side.clone().addScaledVector(dir, -s * turn).normalize().applyAxisAngle(nd, (R() - 0.5) * 0.8), len * (0.78 + R() * 0.14), w * 0.88, depth - 1, c); }
    };
    mound(ctx, h * 0.22, h * 0.06, shade(tone, 0.55));
    for (let i = 0, n = N(ctx, 12, 0.55); i < n; i++) { const a = i * 2.39996, d = V(0, 1, 0).addScaledVector(flat(a), (0.2 + R() * 1.05) * W(ctx)).normalize(); fork(flat(a).multiplyScalar(h * 0.06), d, V().crossVectors(d, flat(a + 0.5)).normalize(), h * 0.31, h * 0.078, 3, jitter(tone, R, 0.16)); }
  },
  rough: [0.6, 0.6],
};
S['sea-lettuce'] = {
  label: 'Sea lettuce', height: [0.06, 0.2, 0.4], colours: ['#7cb63a', '#92c44a', '#5f9e36'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), tone = COL(ctx);
    // thin leaves with far more rim than their middle has room for, so that the rim lies in ruffles
    for (let i = 0, n = N(ctx, 13, 0.55); i < n; i++) {
      const k = i / n, a = i * 2.39996, out = flat(a), side = V(-out.z, 0, out.x), stand = lerp(1.25, 0.42, k) + (R() - 0.5) * 0.2, d = V(Math.cos(a) * Math.cos(stand), Math.sin(stand), Math.sin(a) * Math.cos(stand)), up = V().crossVectors(side, d), len = h * lerp(1.05, 0.85, k) * (0.85 + R() * 0.3), span = 0.85 + R() * 0.45, ph = R() * 9, c = jitter(tone, R, 0.14), s0 = ctx.seed + i * 7;
      sheet(ctx.leaf, Math.round(lerp(8, 22, ctx.q)), Math.round(lerp(3, 7, ctx.q)), (u, v) => {
        const s = (u - 0.5) * 2 * span, reach = len * v * (0.86 + 0.3 * noise3(s * 2.5, 1, i, s0)), ruffle = v * v * len * (0.15 * Math.sin(s * 8 + ph) + 0.06 * Math.sin(s * 17 + ph * 2));
        return V(0, 0.002, 0).addScaledVector(d, reach * Math.cos(s)).addScaledVector(side, reach * Math.sin(s) * W(ctx)).addScaledVector(up, ruffle - len * 0.12 * v * v);
      }, (u, v) => shade(c, 0.5 + 0.62 * v + 0.1 * Math.sin((u - 0.5) * span * 18 + ph) * v));
    }
  },
  rough: [0.7, 0.55],
};
S['red-seaweed'] = {
  label: 'Red seaweed', height: [0.08, 0.28, 0.6], colours: ['#8e2438', '#b04a5c', '#6e2440', '#c06a52'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), tone = COL(ctx);
    const frond = (p: THREE.Vector3, d: THREE.Vector3, side: THREE.Vector3, len: number, w: number, depth: number, c: RGB) => {
      leaf(ctx.leaf, p, d, side, len, w, { shape: (t) => 0.55 + 0.45 * Math.sin(Math.PI * t), segs: 3, color: shade(c, 0.62), tip: shade(c, depth ? 1 : 1.35), curl: 0.3, fold: 0.3, flat: ctx.q < 0.9 });
      if (!depth) return;
      for (let k = 0, n = Math.round(lerp(4, 8, ctx.q)); k < n; k++) { const t = 0.22 + (k / n) * 0.74, s = k % 2 ? 1 : -1; frond(p.clone().addScaledVector(d, len * t), d.clone().addScaledVector(side, s * (0.85 - t * 0.35)).normalize(), side.clone().addScaledVector(d, -s * 0.5).normalize(), len * (0.5 - 0.28 * t) * (0.85 + R() * 0.3), w * 0.62, depth - 1, c); }
    };
    mound(ctx, h * 0.18, h * 0.06, shade(tone, 0.6));
    for (let i = 0, n = N(ctx, 11, 0.6); i < n; i++) { const a = (i / n) * TAU + R(), d = V(0, 1, 0).addScaledVector(flat(a), (0.2 + R() * 0.75) * W(ctx)).normalize(); frond(flat(a).multiplyScalar(h * 0.04), d, V().crossVectors(d, flat(a + 0.6)).normalize(), h * (0.75 + R() * 0.35), h * 0.045, ctx.q > 0.6 ? 2 : 1, jitter(tone, R, 0.18)); }
  },
  rough: [0.6, 0.5],
};
S.seagrass = {
  label: 'Seagrass', height: [0.15, 0.5, 1.2], colours: ['#5f9a3a', '#77a83f', '#4c8034'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), tone = COL(ctx), old = rgb('#8a7a42');
    // shoots of a few long straps each, green at the heart; the oldest ends turn brown and carry a pale fur
    for (let i = 0, n = N(ctx, 46, 0.5); i < n; i++) {
      const a = i * 2.39996, at = flat(a).multiplyScalar(0.95 * W(ctx) * Math.sqrt((i + 0.3) / n) * (0.85 + R() * 0.3));
      for (let k = 0, m = ctx.q > 0.6 ? 5 : 3; k < m; k++) {
        const b = a + k * 1.3 + R(), out = flat(b), d = V(0, 1, 0).addScaledVector(out, 0.06 + R() * 0.22).normalize(), c = jitter(tone, R, 0.14);
        leaf(ctx.leaf, at.clone().addScaledVector(out, 0.012), d, V(-out.z, 0, out.x), h * (0.55 + R() * 0.5), 0.013 + R() * 0.005, { shape: LEAF.strap, segs: Math.round(lerp(3, 6, ctx.q)), color: shade(c, 0.62), tip: R() < 0.35 ? old : shade(c, 1.35), curl: 0.25 + R() * 0.7, flat: true, twist: (R() - 0.5) * 1.2, bias: UP, biasAmt: 0.45 });
      }
    }
  },
};

/* ------------------------------------------------------------------ rocks */
const CRUSTS = ['#c48a96', '#a66a78', '#8f8a4e', '#6f7a44', '#b8a07a', '#9a6f52', '#7d6a86', '#c9b98f'].map(rgb), SAND = rgb('#d9caa2');
interface Spot { p: THREE.Vector3; n: THREE.Vector3 }
/**
 * Limestone the sea has worked on: hollowed at its foot, pitted, and overgrown. `grown` is how much lives on it (0 bare …
 * 1 every hand's breadth), `under` how far its foot is cut back.
 */
function reefRock(ctx: Ctx, at: THREE.Vector3, r: THREE.Vector3, stone: RGB, o: { grown: number; under: number; fine: number; seed: number; life?: number; crusts?: RGB[] }) {
  const { R } = ctx, s = o.seed, crusts = o.crusts ?? CRUSTS, spots: Spot[] = [], place = (n: THREE.Vector3) => {
    const big = fbm3(n.x * 1.5 + s, n.y * 1.5, n.z * 1.5, 3, s), [c, e] = cells(n.x * 2.6 + 9, n.y * 2.6, n.z * 2.6, s + 4), pit = sstep(0.34, 0.12, c) * 0.11, step = sstep(0.0, 0.14, e) * 0.05, cut = n.y < 0.15 ? 1 - o.under * sstep(0.15, -0.55, n.y) : 1, k = (0.74 + big * 0.5 + step - pit + (noise3(n.x * 11, n.y * 11, n.z * 11, s) - 0.5) * 0.035);
    // (its top is worn flat)
    return V(at.x + n.x * r.x * k * cut, at.y + (n.y > 0 ? Math.pow(n.y, 0.8) : n.y) * r.y * k, at.z + n.z * r.z * k * cut);
  };
  ball(ctx.bark, Math.max(4, Math.round(17 * Math.pow(ctx.q, 1.1) * o.fine)), place, (n) => {
    const a = fbm3(n.x * 3.2 + 4, n.y * 3.2, n.z * 3.2, 3, s + 9), b = noise3(n.x * 5.5, n.y * 5.5 + 3, n.z * 5.5, s + 21), [c] = cells(n.x * 2.6 + 9, n.y * 2.6, n.z * 2.6, s + 4), tint = crusts[Math.floor(b * crusts.length * 0.999)];
    let col = mixc(shade(stone, 0.7 + a * 0.6), tint, o.grown * sstep(0.4, 0.62, a) * 0.85);
    col = shade(col, lerp(0.42, 1, sstep(-0.5, 0.35, n.y)) * lerp(0.4, 1, sstep(0.1, 0.32, c)));
    return mixc(col, SAND, sstep(0.86, 0.98, n.y) * 0.4 * (o.life ?? 1));
  });
  // small colonies find a hold on its shoulders and its top
  for (let i = 0, n = Math.round(o.grown * 52 * Math.pow(ctx.q, 1.5) * Number(ctx.P.density) * (o.life ?? 1)); i < n; i++) {
    const n0 = V((R() - 0.5) * 2, R() * 1.35 - 0.35, (R() - 0.5) * 2).normalize(), p = place(n0), u = place(n0.clone().add(V(0.05, 0.02, 0)).normalize()).sub(p), v = place(n0.clone().add(V(0, 0.02, 0.05)).normalize()).sub(p), nn = V().crossVectors(u, v).normalize();
    if (nn.dot(n0) < 0) nn.negate();
    if (spots.every((q) => q.p.distanceTo(p) > 0.07)) spots.push({ p, n: nn.lerp(UP, 0.3).normalize() });
  }
  return spots;
}
/** the colours of small corals, sponges and weeds on a reef rock */
const LIFE = ['#b97a7e', '#8f6fa8', '#c79a45', '#c0714f', '#5c9488', '#b8a57f', '#8a9850', '#a04f47', '#7486b0', '#d8c9a2', '#8c6f52', '#a08a5a'].map(rgb), WEEDS = ['#7a6a2c', '#94803a', '#5f7a34', '#8a3a44', '#a8545e', '#6f8f3a'].map(rgb);
function settle(ctx: Ctx, spots: Spot[], size: number, weeds: number) {
  const { R } = ctx;
  for (const { p, n } of spots) {
    const weed = R() < weeds, forms = weed ? SMALL_SEA.algae : SMALL_SEA.corals, tint = weed ? WEEDS : LIFE;
    growSmall(weed ? ctx.leaf : ctx.bark, forms[Math.floor(R() * forms.length)], R, ctx.q * 0.35, p.clone().addScaledVector(n, -0.012), n, size * (0.55 + R() * R() * 1.5), jitter(tint[Math.floor(R() * tint.length)], R, 0.14));
  }
}
/** larger colonies of other species: `tops` on what faces up, `flanks` on what faces sideways, each `high` metres or so */
function adorn(ctx: Ctx, spots: Spot[], tops: string[], flanks: string[], high: number, many: number) {
  const { R } = ctx, taken: Spot[] = [];
  for (let i = 0, tries = 0; i < Math.round(many * Number(ctx.P.density)) && tries < 80; tries++) {
    const s = spots[Math.floor(R() * spots.length)], up = s.n.y > 0.72;
    if (!s || taken.some((q) => q.p.distanceTo(s.p) < high * 0.8) || (!up && s.n.y < -0.1)) continue;
    const from = up ? tops : flanks;
    graft(ctx, from[i % from.length], s.p.clone().addScaledVector(s.n, -high * 0.05), s.n.clone().lerp(UP, up ? 0.7 : 0.35).normalize(), high * (0.75 + R() * 0.55), 0.3);
    taken.push(s); i++;
  }
  return spots.filter((s) => taken.every((q) => q.p.distanceTo(s.p) > high * 0.28));
}
S.bommie = {
  label: 'Coral bommie', height: [0.5, 1.6, 4], colours: ['#8a7a64', '#7c7468', '#94806c'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), stone = COL(ctx), w = h * 0.62 * W(ctx), spots = reefRock(ctx, V(0, h * 0.42, 0), V(w, h * 0.5, w * (0.8 + R() * 0.25)), stone, { grown: 1, under: 0.4, fine: 1.35, seed: ctx.seed });
    for (let i = 0; i < 2; i++) { const a = R() * TAU, k = 0.34 + R() * 0.18; spots.push(...reefRock(ctx, flat(a).multiplyScalar(w * 0.86).setY(h * k * 0.26), V(w * k * 1.2, h * k * 0.74, w * k), stone, { grown: 1, under: 0.05, fine: 0.75, seed: ctx.seed + 31 * (i + 1), life: 0.4 })); }
    settle(ctx, adorn(ctx, spots, ['cabbage', 'staghorn-thicket', 'elkhorn', 'leather'], ['sea-fan', 'tube-sponge', 'sea-whip', 'sea-fan', 'carnation'], 0.14 + h * 0.2, 7 * ctx.q), 0.5 + h * 0.22, 0.16);
  },
};
S['reef-ledge'] = {
  label: 'Reef overhang', height: [0.6, 1.5, 3.5], colours: ['#857662', '#7c7468', '#94806c'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), stone = COL(ctx), w = h * 1.05 * W(ctx), rock = (x: number, y: number, z: number, rx: number, ry: number, rz: number, under: number, fine: number, k: number, life = 1) => reefRock(ctx, V(x, y, z), V(rx, ry, rz), stone, { grown: 1, under, fine, seed: ctx.seed + k * 13, life });
    // a roof on two feet: the shade below is where morays, squirrelfish and lobsters spend the day
    const spots = [...rock(-w * 0.6, 0, 0, w * 0.38, h * 0.72, w * 0.42, 0, 0.85, 1, 0.4), ...rock(w * 0.62, 0, -w * 0.06, w * 0.34, h * 0.7, w * 0.38, 0, 0.85, 2, 0.4), ...rock(0, h * 0.7, 0, w * 1.08, h * 0.32, w * 0.62, 0.15, 1.4, 3), ...rock(w * 0.1, 0, -w * 0.44, w * 0.5, h * 0.72, w * 0.2, 0, 0.6, 4, 0.15)];
    settle(ctx, adorn(ctx, spots, ['staghorn-thicket', 'cabbage', 'leather', 'finger'], ['sea-whip', 'tube-sponge', 'sea-fan'], 0.14 + h * 0.18, 6 * ctx.q), 0.5 + h * 0.22, 0.16);
    // what needs no sun hangs from the roof
    for (let i = 0, n = N(ctx, 5, 0); i < n; i++) graft(ctx, 'carnation', V((i / n - 0.4) * w * 0.9, h * 0.6, w * (0.12 + R() * 0.22)), V((R() - 0.5) * 0.6, -1, 0.35).normalize(), h * (0.12 + R() * 0.08), 0.3);
  },
};
S['kelp-rock'] = {
  label: 'Seaweed boulders', height: [0.3, 0.9, 2.5], colours: ['#6d675c', '#5a5a58', '#7a6f60'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), stone = COL(ctx), n = 4, crusts = ['#a45f70', '#8a4f60', '#6f6a3e', '#59623a', '#7d705c'].map(rgb), spots: Spot[] = [];
    for (let i = 0; i < n; i++) { const k = i ? 0.3 + R() * 0.36 : 1, a = (i / n) * TAU + R(), d = i ? h * (0.72 + R() * 0.3) * W(ctx) : 0, r = h * 0.78 * k * W(ctx); spots.push(...reefRock(ctx, flat(a).multiplyScalar(d).setY(h * k * 0.24), V(r, h * k * 0.76, r * (0.75 + R() * 0.3)), stone, { grown: 0.85, under: 0.08, fine: i ? 0.65 : 1.05, seed: ctx.seed + i * 17, life: i ? 0.4 : 0.9, crusts })); }
    settle(ctx, spots, 0.8 + h * 0.3, 0.86);
  },
};
S['vent-chimney'] = {
  label: 'Black smoker', height: [0.6, 2.6, 7], colours: ['#4a4038', '#3a3633', '#5c4a3a'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), stone = COL(ctx), rust = rgb('#9a5a2c'), white = rgb('#cfc6b4'), sulphur = rgb('#c9a83c'), soot = rgb('#1d1b1b'), s = ctx.seed;
    const around = sides(ctx, 40, 16), rings = Math.round(lerp(6, 14, ctx.q)), wide = h * 0.52 * W(ctx), m0 = ctx.bark.mark(), rows: number[][] = [];
    for (let j = 0; j <= rings; j++) {
      const v = j / rings, row: number[] = [];
      for (let i = 0; i <= around; i++) { const a = (i / around) * TAU, x = Math.cos(a) * v, z = Math.sin(a) * v, k = fbm3(x * 3.2 + 4, 1, z * 3.2, 4, s), f = fbm3(x * 5, 6, z * 5, 3, s + 2); row.push(ctx.bark.v(V(x * wide * (0.7 + 0.6 * noise3(Math.cos(a) * 2, 2, Math.sin(a) * 2, s)), h * 0.26 * Math.pow(1 - v, 1.25) * (0.35 + 1.3 * k) + h * 0.05 * (k - 0.4) * (1 - v) - 0.03 * v, z * wide * (0.7 + 0.6 * noise3(Math.cos(a) * 2, 2, Math.sin(a) * 2, s))), UP, mixc(shade(stone, 0.4 + k * 0.9), mixc(shade(rust, 0.75), sulphur, sstep(0.66, 0.78, f) * 0.6), sstep(0.5, 0.68, f) * 0.6))); }
      rows.push(row);
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < around; i++) ctx.bark.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
    ctx.bark.smooth(m0.v, m0.i);
    // pieces of older chimneys lie round it
    for (let i = 0, n = N(ctx, 14, 0.5); i < n; i++) { const a = i * 2.39996 + R(), d = wide * (0.4 + R() * 0.7), r = h * (0.02 + R() * 0.035), at = flat(a).multiplyScalar(d).add(V(0, r * 0.5, 0)); blob(ctx.bark, at, r * (1 + R()), r, r * (1 + R() * 0.6), (n0) => mixc(shade(stone, 0.5 + 0.5 * R()), rust, sstep(0.4, 0.7, noise3(n0.x * 2 + i, n0.y * 2, n0.z * 2, s)) * 0.7), { w: 7, h: 5, bump: (n0) => (noise3(n0.x * 2 + i * 3, n0.y * 2, n0.z * 2, s) - 0.5) * 0.9 }); }
    // chimneys of what the hot water leaves as it meets the cold: ragged, ringed with ledges, black at their mouths
    for (let i = 0, n = N(ctx, 8, 0.7); i < n; i++) {
      const a = i * 2.39996 + R(), d = i ? h * (0.08 + R() * 0.2) * W(ctx) : 0, len = h * (i ? 0.26 + R() * 0.5 : 1), r = h * (i ? 0.026 + R() * 0.022 : 0.062), pts = bentPath(flat(a).multiplyScalar(d), V((R() - 0.5) * 0.16, 1, (R() - 0.5) * 0.16).normalize(), len, Math.round(lerp(12, 30, ctx.q)), { gnarl: 0.05, R }), ph = R() * 9;
      openTube(ctx.bark, pts, (t) => r * lerp(1.7, 0.72, Math.pow(t, 0.6)) * (1 + 0.6 * Math.max(0, Math.sin(t * 13 + ph)) ** 8 + 0.32 * Math.max(0, Math.sin(t * 29 + ph * 2)) ** 5), {
        sides: sides(ctx, 13, 7), wall: r * 0.2, deep: r * 2.6, inside: soot, rim: shade(stone, 0.5), radial: (t, b) => 0.72 + 0.62 * fbm3(Math.cos(b) * 1.8, t * len * 4.5, Math.sin(b) * 1.8 + i * 9, 3, s),
        paint: (t, b, q) => { const k = fbm3(Math.cos(b) * 2.4, q.y * 3.2, Math.sin(b) * 2.4 + i * 5, 3, s + 6); return mixc(mixc(mixc(shade(stone, 0.55 + k * 0.9), rust, sstep(0.52, 0.66, k) * 0.75), white, sstep(0.62, 0.74, noise3(Math.cos(b) * 3, q.y * 5, Math.sin(b) * 3 + i, s + 8)) * 0.6), mixc(soot, sulphur, 0.12), sstep(0.86, 1, t)); },
      });
    }
  },
  rough: [0.95, 0.9],
};
S['tube-worms'] = {
  label: 'Giant tube worms', height: [0.4, 1.2, 2.4], colours: ['#b8262a', '#c23a34'],
  build: (ctx) => {
    const { R } = ctx, h = H(ctx), plume = COL(ctx), shell = rgb('#e6e0d2'), old = rgb('#b3a68e');
    mound(ctx, h * 0.34 * W(ctx), h * 0.1, rgb('#54483e'));
    for (let i = 0, n = N(ctx, 34, 0.55); i < n; i++) {
      const a = i * 2.39996, d = Math.sqrt(i / n), out = flat(a), len = h * (0.5 + R() * 0.42) * (1 - d * 0.28), r = h * 0.0165 * (0.85 + R() * 0.3), pts = bentPath(out.clone().multiplyScalar(h * 0.17 * d * W(ctx)), V(0, 1, 0).addScaledVector(out, d * 0.6 + R() * 0.12).normalize(), len, Math.round(lerp(5, 10, ctx.q)), { pull: UP, pullAmt: 0.35, gnarl: 0.09, R });
      sweep(ctx.bark, pts, (t) => r * lerp(0.7, 1.12, t), { sides: sides(ctx, 7), color: (t) => shade(mixc(old, shell, sstep(0, 0.4, t)), 0.78 + 0.24 * (Math.sin(t * len * 60) > 0.6 ? 0.4 : 1)), capEnd: true });
      const top = along(pts, 1), c = jitter(plume, R, 0.12), s = sideOf(top.d).applyAxisAngle(top.d, R() * TAU), size = h * 0.17 * (0.75 + R() * 0.5), core = top.p.clone().addScaledVector(top.d, -r);
      // the red plume: a stout stem with fine gills standing off it on both sides, open or half drawn in
      const open = 0.12 + R() * 0.3, m = ctx.q > 0.6 ? 12 : 6;
      finger(ctx.bark, [core, core.clone().addScaledVector(top.d, size * 0.8)], () => r * 0.5, { sides: 5, rings: 2, paint: () => shade(c, 0.75) });
      for (let j = 0; j < m; j++) { const b = (j / m) * TAU, o = s.clone().applyAxisAngle(top.d, b), d = top.d.clone().addScaledVector(o, open * (0.55 + 0.45 * Math.abs(Math.cos(b)))).normalize(); leaf(ctx.leaf, core.clone().addScaledVector(o, r * 0.35), d, V().crossVectors(d, o).normalize(), size * (0.8 + R() * 0.25), size * 0.19, { shape: (t) => Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.72)), segs: 3, color: shade(c, 0.5), tip: shade(c, 1.3), curl: -0.2, fold: 0.3, flat: ctx.q < 0.9, bias: o, biasAmt: 0.4 }); }
    }
  },
  rough: [0.6, 0.55],
};

params.species.options = Object.keys(S);
for (const [k, v] of Object.entries(S)) COLOURS[k] = v.colours;
