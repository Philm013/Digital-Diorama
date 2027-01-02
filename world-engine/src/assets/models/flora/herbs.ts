/**
 * WILDFLOWERS, GRASSES, FERNS, LICHENS & WATER PLANTS — Digital Diorama flora library (CC0).
 *
 * Patches and clumps of herbaceous plants at diorama scale: composite flowers
 * (coneflower, edelweiss), spikes (lupine, heather), umbels (milkweed), plumes
 * (goldenrod), grasses with seed heads, bracken, lichen and moss mats, cushion
 * plants, prickly pear, papyrus and lotus. More wild flowers and the garden's
 * plants are in models/garden/.
 *
 * createAsset({ species, height, spread, density, bloom, season, detail, seed })
 */
import * as THREE from 'three';
import type { ParamSpec } from '../../modules.ts';
import type { Photo } from '../../../materials/dress.mjs';
import { Geo, blob, bentPath, wobble, rot, spline, fbm3, noise3, type RGB } from '../proc/kit.ts';
import { type Ctx, type Season, makeCtx, finish, defaults, pick, rnd, blossom, bromeliad, V, TAU, clamp, lerp, sstep, rgb, mixc, shade, jitter, sweep, leaf, LEAF, along, sideOf } from './common.ts';

interface Herb { label: string; height: [number, number, number]; bloom?: string; build: (ctx: Ctx) => void }
const S: Record<string, Herb> = {};

export const params: Record<string, ParamSpec> = {
  species: { type: 'choice', default: 'coneflower', options: [], label: 'Species' },
  height: { type: 'range', default: 0.5, min: 0.02, max: 12, step: 0.01, unit: 'm', label: 'Height' },
  spread: { type: 'range', default: 1, min: 0.4, max: 2.5, step: 0.01, label: 'Patch size' },
  density: { type: 'range', default: 1, min: 0.3, max: 2, step: 0.01, label: 'Plants' },
  bloom: { type: 'color', default: '#f4f1e6', label: 'Flower colour' },
  season: { type: 'choice', default: 'summer', options: ['spring', 'summer', 'autumn', 'winter'], label: 'Season', describe: 'Set automatically from the diorama’s season.' },
  detail: { type: 'choice', default: 'medium', options: ['low', 'medium', 'high'], label: 'Detail' },
  seed: { type: 'range', default: 5, min: 1, max: 999, step: 1, label: 'Variation' },
};
export function getSchema(cfg: { species?: string } = {}) {
  const sp = S[String(cfg.species)] ?? S.coneflower;
  const out: Record<string, ParamSpec> = { ...params, species: { ...params.species, options: Object.keys(S) }, height: { ...params.height, default: sp.height[1], min: sp.height[0], max: sp.height[2] } };
  if (sp.bloom) out.bloom = { ...params.bloom, default: sp.bloom };
  else delete out.bloom;
  return out;
}
export function createAsset(p: Record<string, unknown> = {}) {
  const sp = S[String(p.species)] ?? S.coneflower;
  const P = defaults(params, { height: sp.height[1], bloom: sp.bloom ?? '#ffffff', ...p });
  if (!/^#?[0-9a-f]{6}$/i.test(String(P.bloom))) P.bloom = sp.bloom ?? '#ffffff';
  const ctx = makeCtx(P);
  sp.build(ctx);
  const g = finish(ctx, `herb-${P.species}`, { leafRough: 0.7, thin: true });
  g.userData.species = P.species;
  return g;
}

/* ---------------- helpers ---------------- */
const H_ = (ctx: Ctx) => Number(ctx.P.height);
const SP = (ctx: Ctx) => Number(ctx.P.spread);
const count = (ctx: Ctx, n: number) => Math.max(1, Math.round(n * Number(ctx.P.density) * lerp(0.55, 1, ctx.q)));
/** random spots in a disc, kept apart */
function spots(ctx: Ctx, n: number, r: number) {
  const R = ctx.R, out: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    let p = V();
    for (let k = 0; k < 12; k++) {
      const a = R() * TAU, d = i === 0 ? 0 : Math.sqrt(R()) * r;
      p = V(Math.cos(a) * d, 0, Math.sin(a) * d);
      if (out.every((q) => q.distanceTo(p) > r * 0.12)) break;
    }
    out.push(p);
  }
  return out;
}
/** a herbaceous stem: returns its points */
function stem(ctx: Ctx, base: THREE.Vector3, len: number, r: number, color: RGB, o: { lean?: number; nod?: number; dir?: THREE.Vector3 } = {}) {
  const R = ctx.R;
  const d = o.dir ?? wobble(V(0, 1, 0), o.lean ?? 0.15, R);
  const pts = bentPath(base, d, len, 6, { pull: V(0, -(o.nod ?? 0), 0), pullAmt: 1, gnarl: 0.04, R });
  sweep(ctx.bark, pts, (t) => r * (1 - t * 0.35), { sides: ctx.q < 0.6 ? 3 : 4, color: () => color, capEnd: true });
  return pts;
}
/** blades of grass / strap leaves from one point */
function blades(ctx: Ctx, base: THREE.Vector3, n: number, len: number, width: number, cols: RGB[], o: { spread?: number; curl?: number; tip?: RGB; shape?: (t: number) => number; up?: number } = {}) {
  const R = ctx.R;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, el = Math.PI / 2 - (o.spread ?? 0.5) * Math.sqrt(R());
    const d = V(Math.cos(a) * Math.cos(el), Math.sin(el) * (o.up ?? 1), Math.sin(a) * Math.cos(el)).normalize();
    const col = jitter(cols[Math.floor(R() * cols.length)], R, 0.1);
    leaf(ctx.leaf, base.clone().add(V((R() - 0.5) * 0.02, 0, (R() - 0.5) * 0.02)), d, V(-Math.sin(a), 0, Math.cos(a)), len * (0.6 + R() * 0.5), width, { shape: o.shape ?? LEAF.strap, segs: ctx.q < 0.6 ? 2 : 3, color: col, tip: o.tip, curl: (o.curl ?? 0.8) * (0.6 + R() * 0.8), fold: 0.25, bias: V(0, 1, 0), biasAmt: 0.45, flat: ctx.q < 0.6 });
  }
}
/** leaves along a stem (alternate) */
function stemLeaves(ctx: Ctx, pts: THREE.Vector3[], n: number, len: number, width: number, cols: RGB[], o: { from?: number; to?: number; shape?: keyof typeof LEAF | ((t: number) => number); droop?: number; opposite?: boolean } = {}) {
  const R = ctx.R;
  const shape = typeof o.shape === 'function' ? o.shape : LEAF[o.shape ?? 'lance'];
  for (let i = 0; i < n; i++) {
    const t = lerp(o.from ?? 0.1, o.to ?? 0.75, n === 1 ? 0.5 : i / (n - 1));
    const at = along(pts, t);
    for (const sg of o.opposite ? [0, Math.PI] : [0]) {
      const az = i * (o.opposite ? 1.5708 : 2.39996) + sg + R() * 0.3;
      const out = sideOf(at.d).applyAxisAngle(at.d, az);
      const d = out.clone().multiplyScalar(0.85).addScaledVector(at.d, 0.5).normalize();
      const L = len * (1 - t * 0.4);
      leaf(ctx.leaf, at.p, d, V().crossVectors(d, V(0, 1, 0)).normalize(), L, L * width, { shape, segs: ctx.q < 0.6 ? 2 : 3, color: jitter(cols[Math.floor(R() * cols.length)], R, 0.08), curl: o.droop ?? 0.5, fold: 0.25, bias: V(0, 1, 0), biasAmt: 0.5, flat: ctx.q < 0.6 });
    }
  }
}
/**
 * Cushions that have grown into one another: one skin over all of them, which goes into the ground round its edge.
 * Returns how high it is over a point.
 */
function mat(ctx: Ctx, heaps: { x: number; z: number; r: number; h: number }[], colour: (p: THREE.Vector3, high: number) => RGB, o: { name: string; photo: Photo; cell: number; lumps: [size: number, height: number][] }) {
  const top = Math.max(...heaps.map((c) => c.h)), k = top * 0.2, cell = o.cell / ctx.q, geo = new Geo(), low = -0.07;
  const at = (x: number, z: number) => {
    let s = 0;
    for (const c of heaps) { const d = Math.hypot(x - c.x, z - c.z) / c.r; s += Math.exp(Math.max(-60, (d < 1 ? c.h * Math.sqrt(1 - d * d) : (1 - d) * c.h * 3) / k)); }
    let y = k * Math.log(s);
    for (const [size, height] of o.lumps) y += height * top * (noise3(x / size + 31, 7.3, z / size + 17, ctx.seed) - 0.6);
    return y;
  };
  const x0 = Math.min(...heaps.map((c) => c.x - c.r)) - cell, x1 = Math.max(...heaps.map((c) => c.x + c.r)) + cell, z0 = Math.min(...heaps.map((c) => c.z - c.r)) - cell, z1 = Math.max(...heaps.map((c) => c.z + c.r)) + cell;
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), ids = new Map<number, number>(), y: number[] = [], px: number[] = [], pz: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (i + (noise3(i * 1.7, j * 1.3, 3, ctx.seed) - 0.5) * 0.8) * cell, z = z0 + (j + (noise3(i * 1.3, j * 1.7, 9, ctx.seed) - 0.5) * 0.8) * cell;
    px.push(x); pz.push(z); y.push(at(x, z));
  }
  const n = V(), p = V(), e = cell * 0.4;
  const corner = (k_: number) => {
    let id = ids.get(k_);
    if (id === undefined) {
      const x = px[k_], z = pz[k_], h = Math.max(low, y[k_]);
      n.set(at(x - e, z) - at(x + e, z), 2 * e, at(x, z - e) - at(x, z + e)).normalize();
      ids.set(k_, (id = geo.v(p.set(x, h, z), n, colour(p, clamp(h / top, 0, 1)))));
    }
    return id;
  };
  const rim = new Map<string, [number, number]>();
  const face = (...of: [number, number, number]) => {
    const [a, b, c] = of.map(corner);
    geo.tri(a, b, c);
    for (const [s, t] of [[a, b], [b, c], [c, a]]) if (!rim.delete(`${t},${s}`)) rim.set(`${s},${t}`, [s, t]);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    if (Math.max(y[a], y[b], y[c], y[d]) < -0.02) continue;
    if (Math.abs(y[a] - y[d]) < Math.abs(y[b] - y[c])) { face(a, c, d); face(a, d, b); } else { face(a, c, b); face(b, c, d); }
  }
  // where the ground falls away under it, the edge hangs down over it
  const foot = new Map<number, number>(), dark = shade(colour(p.set(0, 0, 0), 0), 0.7);
  const under = (k_: number) => {
    let id = foot.get(k_);
    if (id === undefined) {
      p.fromArray(geo.p, k_ * 3); n.fromArray(geo.n, k_ * 3).setY(0.05).normalize();
      foot.set(k_, (id = geo.v(p.addScaledVector(n, -0.02).setY(-0.24), n, dark)));
    }
    return id;
  };
  for (const [s, t] of rim.values()) { geo.tri(s, under(s), under(t)); geo.tri(s, under(t), t); }
  ctx.mats.push({ geo, name: o.name, photo: o.photo });
  return at;
}
/** `n` little points that stand out from a mat and are part of its skin, so that its outline is as rough as its face */
function shoots(ctx: Ctx, heaps: { x: number; z: number; r: number }[], at: (x: number, z: number) => number, n: number, len: number, width: number, colour: (k: number) => RGB) {
  const R = ctx.R, { geo } = ctx.mats[ctx.mats.length - 1], e = 0.01;
  for (let i = 0; i < n; i++) {
    const c = heaps[Math.floor(R() * heaps.length)], a = R() * TAU, d = Math.sqrt(R()) * c.r, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = at(x, z), tint = colour(R());
    if (y < 0) continue;
    const up = V(at(x - e, z) - at(x + e, z), 2 * e, at(x, z - e) - at(x, z + e)).normalize(), dir = wobble(up, 0.6, R), s = sideOf(dir), t = V().crossVectors(dir, s), foot = V(x, y, z).addScaledVector(up, -len * 0.3);
    const ring = [0, 1, 2].map((k) => geo.v(foot.clone().addScaledVector(s, Math.cos(k * 2.0944) * width).addScaledVector(t, Math.sin(k * 2.0944) * width), up, shade(tint, 0.8))), tip = geo.v(foot.clone().addScaledVector(dir, len * (0.9 + R() * 0.7)), up, tint);
    for (let k = 0; k < 3; k++) geo.tri(ring[k], tip, ring[(k + 1) % 3]);
  }
}
/** a composite flower head: disc + ring of rays */
function composite(ctx: Ctx, at: THREE.Vector3, face: THREE.Vector3, o: { rays: number; rayLen: number; rayW: number; ray: RGB; disc: RGB; discR: number; droop?: number; cone?: number; rings?: number }) {
  const R = ctx.R;
  const n = face.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n);
  blob(ctx.bark, at.clone().addScaledVector(n, o.discR * (o.cone ? 0.35 : 0.1)), o.discR, o.discR * (o.cone ?? 0.32), o.discR, (nn) => mixc(o.disc, shade(o.disc, 0.6), sstep(0.2, 1, nn.y) * 0.5 + (noise3(nn.x * 9, nn.y * 9, nn.z * 9, 3) > 0.6 ? 0.25 : 0)), { w: 9, h: 5, rot: q, bump: o.cone ? (nn) => 0.08 * Math.max(0, Math.sin(nn.x * 30) * Math.sin(nn.z * 30)) : undefined });
  const e1 = sideOf(n), e2 = V().crossVectors(n, e1);
  const rings = o.rings ?? 1;
  for (let r = 0; r < rings; r++) for (let i = 0; i < o.rays; i++) {
    const a = (i / o.rays) * TAU + r * (Math.PI / o.rays) + (R() - 0.5) * 0.1;
    const out = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a));
    const d = out.clone().addScaledVector(n, -(o.droop ?? 0.05) + r * 0.25).normalize();
    leaf(ctx.leaf, at.clone().addScaledVector(out, o.discR * 0.75), d, V().crossVectors(out, n), o.rayLen * (1 - r * 0.15) * (0.9 + R() * 0.2), o.rayW, { shape: LEAF.ellipse, segs: 2, color: jitter(o.ray, R, 0.05), curl: (o.droop ?? 0.05) * 2, fold: 0.15, bias: n, biasAmt: 0.6, flat: true });
  }
}
const GREEN = ['#3f7a34', '#4a8a3a', '#56963f'].map(rgb);
function greens(ctx: Ctx, list0: (RGB | string)[] = GREEN, autumn?: string[], winter?: string[]): RGB[] {
  const list = list0.map((c) => (typeof c === 'string' ? rgb(c) : c));
  if (ctx.season === 'autumn' && autumn) return autumn.map(rgb);
  if (ctx.season === 'winter') return (winter ?? ['#8a7a58', '#7a6a4a']).map(rgb);
  if (ctx.season === 'spring') return list.map((c) => mixc(c, rgb('#9ccf5a'), 0.25));
  return list;
}
const blooming = (ctx: Ctx, ...when: Season[]) => when.includes(ctx.season);

/* =============================== wildflowers =============================== */
S.lupine = {
  label: 'Lupines', height: [0.4, 0.95, 1.5], bloom: '#6a4ac0',
  build: (ctx) => {
    const H = H_(ctx), R = ctx.R;
    const base = rgb(String(ctx.P.bloom));
    const palette = [base, rgb('#4a6ad0'), rgb('#d06aa8'), rgb('#f2eef2')];
    for (const b of spots(ctx, count(ctx, 5), 0.4 * SP(ctx))) {
      // palmate leaves on long stalks
      for (let k = 0; k < Math.round(lerp(3, 6, ctx.q)); k++) {
        const pts = stem(ctx, b, H * rnd(R, 0.25, 0.4), 0.004, rgb('#4f7a34'), { lean: 0.6 });
        const top = pts[pts.length - 1];
        for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; const d = V(Math.cos(a), 0.15, Math.sin(a)).normalize(); leaf(ctx.leaf, top, d, V(-Math.sin(a), 0, Math.cos(a)), 0.09, 0.022, { shape: LEAF.lance, segs: 2, color: jitter(greens(ctx)[0], R, 0.08), curl: 0.3, flat: true, bias: V(0, 1, 0) }); }
      }
      if (!blooming(ctx, 'spring', 'summer')) continue;
      const col = R() < 0.55 ? base : palette[Math.floor(R() * palette.length)];
      const pts = stem(ctx, b, H * rnd(R, 0.8, 1.1), 0.005, rgb('#4a7034'), { lean: 0.1 });
      // whorls of pea flowers, an upright petal over a keel, open below and in bud at the tip
      const whorls = Math.round(lerp(9, 17, ctx.q)), each = ctx.q < 0.6 ? 4 : 6;
      for (let i = 0; i < whorls; i++) for (let k = 0; k < each; k++) {
        const t = lerp(0.46, 0.99, Math.pow(i / (whorls - 1), 0.85)), at = along(pts, t), a = ((k + (i % 2) * 0.5) / each) * TAU + (R() - 0.5) * 0.3, out = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a));
        const s = lerp(0.036, 0.013, Math.pow((t - 0.46) / 0.53, 1.3)) * lerp(1.25, 1, ctx.q), fc = jitter(t > 0.93 ? mixc(col, rgb('#8fa05a'), 0.45) : col, R, 0.08), foot = at.p.clone().addScaledVector(out, 0.002);
        leaf(ctx.leaf, foot, out.clone().addScaledVector(at.d, 0.15).normalize(), side, s * 1.15, s * 0.8, { shape: LEAF.oval, segs: 1, flat: true, color: fc, curl: 0.4, bias: out, biasAmt: 0.6 });
        leaf(ctx.leaf, foot, out.clone().addScaledVector(at.d, 1.1).normalize(), side, s, s * 1.1, { shape: LEAF.oval, segs: 1, flat: true, color: mixc(fc, rgb('#f6f0f8'), 0.25), curl: -0.3, bias: out, biasAmt: 0.6 });
      }
    }
  },
};
S.coneflower = {
  label: 'Purple coneflowers', height: [0.4, 0.9, 1.4], bloom: '#c45a96',
  build: (ctx) => {
    const H = H_(ctx), R = ctx.R, ray = rgb(String(ctx.P.bloom));
    for (const b of spots(ctx, count(ctx, 6), 0.4 * SP(ctx))) {
      const pts = stem(ctx, b, H * rnd(R, 0.8, 1.1), 0.006, rgb('#4a6a34'), { lean: 0.15 });
      stemLeaves(ctx, pts, 4, 0.14, 0.32, greens(ctx), { from: 0.05, to: 0.55 });
      const winter = ctx.season === 'winter' || ctx.season === 'autumn';
      composite(ctx, pts[pts.length - 1], V((R() - 0.5) * 0.4, 1, (R() - 0.5) * 0.4), winter
        ? { rays: 0, rayLen: 0, rayW: 0, ray, disc: rgb('#3a2a1a'), discR: 0.03, cone: 0.9 }
        : { rays: Math.round(lerp(10, 15, ctx.q)), rayLen: 0.06, rayW: 0.016, ray, disc: rgb('#b8641e'), discR: 0.025, droop: 0.55, cone: 0.85 });
    }
  },
};
S.milkweed = {
  label: 'Common milkweed', height: [0.5, 1.1, 1.8], bloom: '#d98aa8',
  build: (ctx) => {
    const H = H_(ctx), R = ctx.R, pink = rgb(String(ctx.P.bloom));
    for (const b of spots(ctx, count(ctx, 4), 0.35 * SP(ctx))) {
      const pts = stem(ctx, b, H * rnd(R, 0.8, 1.1), 0.011, rgb('#5a7a44'), { lean: 0.08 });
      if (ctx.season !== 'winter') stemLeaves(ctx, pts, Math.round(lerp(4, 7, ctx.q)), 0.18, 0.48, greens(ctx, ['#4f7a4a', '#5a8650'], ['#b8a43a', '#a8943a']), { opposite: true, from: 0.15, to: 0.85, shape: 'oval', droop: 0.3 });
      const top = pts[pts.length - 1];
      if (blooming(ctx, 'summer')) {
        // umbels: domed balls of small pink flowers
        for (let u = 0; u < 3; u++) {
          const at = along(pts, 0.75 + u * 0.1).p.add(V((R() - 0.5) * 0.08, 0.02, (R() - 0.5) * 0.08));
          for (let k = 0; k < Math.round(lerp(10, 22, ctx.q)); k++) { const d = wobble(V(0, 1, 0), 1.3, R); blob(ctx.leaf, at.clone().addScaledVector(d, 0.04), 0.008, 0.008, 0.008, () => jitter(pink, R, 0.08), { w: 4, h: 3 }); }
        }
      } else if (ctx.season === 'autumn' || ctx.season === 'winter') {
        // warty pods splitting to release silky seeds
        for (let k = 0; k < 3; k++) {
          const at = along(pts, 0.6 + k * 0.12).p;
          const d = V((R() - 0.5), 0.8, (R() - 0.5)).normalize();
          const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d);
          blob(ctx.bark, at.clone().addScaledVector(d, 0.05), 0.018, 0.05, 0.018, () => rgb(ctx.season === 'winter' ? '#8a7a5a' : '#6a7a3a'), { w: 6, h: 5, rot: q });
          if (ctx.season === 'winter') blob(ctx.leaf, at.clone().addScaledVector(d, 0.1), 0.03, 0.03, 0.03, () => rgb('#f4f2ec'), { w: 6, h: 4, bump: (n) => 0.3 * Math.max(0, Math.sin(n.x * 20) * Math.sin(n.y * 20)) });
        }
      }
      void top;
    }
  },
};
S.goldenrod = {
  label: 'Goldenrod', height: [0.5, 1.1, 1.8], bloom: '#e8b81c',
  build: (ctx) => {
    const H = H_(ctx), R = ctx.R, gold = rgb(String(ctx.P.bloom));
    const head = ctx.season === 'autumn' || ctx.season === 'summer' ? (ctx.season === 'summer' ? mixc(gold, rgb('#8aa040'), 0.45) : gold) : ctx.season === 'winter' ? rgb('#b0a088') : rgb('#7a9a40');
    for (const b of spots(ctx, count(ctx, 7), 0.4 * SP(ctx))) {
      const pts = stem(ctx, b, H * rnd(R, 0.8, 1.1), 0.006, rgb(ctx.season === 'winter' ? '#7a6a4a' : '#5a7a3a'), { lean: 0.15, nod: 0.15 });
      if (ctx.season !== 'winter') stemLeaves(ctx, pts, Math.round(lerp(6, 10, ctx.q)), 0.1, 0.2, greens(ctx), { from: 0.1, to: 0.7 });
      // arching plume: side branches with florets along their upper side
      for (let k = 0; k < Math.round(lerp(4, 7, ctx.q)); k++) {
        const at = along(pts, 0.68 + k * 0.045);
        const out = V(Math.cos(k * 2.4), 0.2, Math.sin(k * 2.4)).normalize();
        const br = bentPath(at.p, out.clone().add(V(0, 0.6, 0)).normalize(), 0.12, 4, { pull: V(0, -0.8, 0), pullAmt: 1 });
        sweep(ctx.bark, br, () => 0.002, { sides: 3, color: () => rgb('#6a7a3a'), smooth: false });
        for (let m = 0; m < 6; m++) blob(ctx.leaf, along(br, 0.2 + m * 0.14).p.add(V(0, 0.008, 0)), 0.009, 0.007, 0.009, () => jitter(head, R, 0.08), { w: 4, h: 3 });
      }
    }
  },
};
S.edelweiss = {
  label: 'Edelweiss', height: [0.06, 0.15, 0.25], bloom: '#f4f2ea',
  build: (ctx) => {
    const H = H_(ctx), R = ctx.R, white = rgb(String(ctx.P.bloom)), wool = rgb('#a8b0a0');
    for (const b of spots(ctx, count(ctx, 5), 0.25 * SP(ctx))) {
      blades(ctx, b, 7, 0.06, 0.012, [wool, shade(wool, 0.9)], { spread: 1.2, curl: 0.4, shape: LEAF.lance });
      if (!blooming(ctx, 'summer', 'spring')) continue;
      const pts = stem(ctx, b, H * rnd(R, 0.75, 1.1), 0.0025, wool, { lean: 0.2 });
      const top = pts[pts.length - 1];
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + R() * 0.2, d = V(Math.cos(a), 0.15, Math.sin(a)).normalize(); leaf(ctx.leaf, top, d, V(-Math.sin(a), 0, Math.cos(a)), 0.024, 0.009, { shape: LEAF.lance, segs: 2, color: jitter(white, R, 0.03), curl: 0.05, flat: true, bias: V(0, 1, 0) }); }
      for (let k = 0; k < 5; k++) blob(ctx.leaf, top.clone().add(V((R() - 0.5) * 0.008, 0.003, (R() - 0.5) * 0.008)), 0.0035, 0.003, 0.0035, () => rgb('#e8d890'), { w: 4, h: 3 });
    }
  },
};

/* =============================== grasses & sedges =============================== */
function tussock(ctx: Ctx, o: { blades: number; len: number; width: number; cols: RGB[]; tip?: RGB; heads: number; headLen: number; head: (ctx: Ctx, pts: THREE.Vector3[]) => void; stemCol: RGB; clumps?: number; spread?: number }) {
  const R = ctx.R, H = H_(ctx);
  for (const b of spots(ctx, Math.max(1, Math.round((o.clumps ?? 3) * Number(ctx.P.density) * SP(ctx))), (o.spread ?? 0.4) * SP(ctx))) {
    blades(ctx, b, Math.round(o.blades * lerp(0.5, 1, ctx.q)), o.len * H, o.width, o.cols, { spread: 0.75, curl: 1.1, tip: o.tip });
    for (let k = 0; k < Math.round(o.heads * lerp(0.6, 1, ctx.q)); k++) {
      const pts = stem(ctx, b.clone().add(V((R() - 0.5) * 0.06, 0, (R() - 0.5) * 0.06)), H * rnd(R, 0.85, 1.1), 0.0035, o.stemCol, { lean: 0.22, nod: 0.12 });
      o.head(ctx, pts);
    }
  }
}
S['prairie-grass'] = {
  label: 'Big bluestem grass', height: [0.8, 1.8, 2.6],
  build: (ctx) => {
    const R = ctx.R;
    const summer = ['#6a8a6a', '#7a9a72', '#5f8060'].map(rgb), autumn = ['#b0623a', '#c07a44', '#9a5232'].map(rgb), winter = ['#b8a07a', '#a8906a'].map(rgb);
    const cols = ctx.season === 'autumn' ? autumn : ctx.season === 'winter' ? winter : ctx.season === 'spring' ? ['#6f9a5a', '#7aa862'].map(rgb) : summer;
    tussock(ctx, {
      blades: 46, len: 0.55, width: 0.016, cols, heads: 8, headLen: 0.12, stemCol: mixc(cols[0], rgb('#8a5a6a'), 0.4), clumps: 3,
      head: (c, pts) => {
        // "turkey foot": three purple-bronze racemes spreading from the tip
        const top = pts[pts.length - 1];
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + R(), d = V(Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45).normalize(); leaf(c.leaf, top, d, sideOf(d), 0.08, 0.01, { shape: (t) => (Math.round(t * 8) % 2 ? 1 : 0.5) * (1 - t * 0.4), segs: 4, color: jitter(rgb('#7a4a5a'), R, 0.1), curl: 0.4, flat: true }); }
      },
    });
  },
};
S['red-oat-grass'] = {
  label: 'Red oat grass', height: [0.4, 0.9, 1.5],
  build: (ctx) => {
    const R = ctx.R;
    const wet = ['#8a9a4a', '#9aa652', '#7a8a40'].map(rgb), dry = ['#c9a45a', '#d6b46a', '#b8904a'].map(rgb);
    const cols = ctx.season === 'summer' || ctx.season === 'spring' ? wet : dry;
    tussock(ctx, {
      blades: 40, len: 0.6, width: 0.012, cols, tip: rgb('#c9a45a'), heads: 9, headLen: 0.08, stemCol: rgb('#a8803a'), clumps: 4,
      head: (c, pts) => {
        const top = pts[pts.length - 1];
        for (let i = 0; i < 4; i++) { const d = V((R() - 0.5) * 0.8, -0.6, (R() - 0.5) * 0.8).normalize(); leaf(c.leaf, top.clone().add(V(0, -i * 0.02, 0)), d, sideOf(d), 0.05, 0.012, { shape: LEAF.lance, segs: 2, color: jitter(rgb('#a8462a'), R, 0.12), curl: 0.2, flat: true }); }
      },
    });
  },
};
S['marram-grass'] = {
  label: 'Marram grass', height: [0.5, 0.9, 1.3],
  build: (ctx) => {
    tussock(ctx, {
      // stiff leaves, rolled up lengthways against the salt wind
      blades: 42, len: 0.95, width: 0.0085, cols: greens(ctx, ['#8da07a', '#a1b088', '#7d936c'], ['#c4b688', '#b5a777']), tip: rgb('#cdc196'), heads: 5, headLen: 0.15, stemCol: rgb('#b0ac7c'), clumps: 4, spread: 0.45,
      head: (c, pts) => {
        if (c.season === 'winter' || c.season === 'spring') return;
        // one dense, pale spike
        const top = pts[pts.length - 1], d = top.clone().sub(pts[pts.length - 2]).normalize(), side = sideOf(d), col = jitter(rgb('#d8cba0'), c.R, 0.08);
        for (const s of [side, V().crossVectors(d, side)]) leaf(c.leaf, top.clone().addScaledVector(d, -0.02), d, s, 0.15, 0.02, { shape: LEAF.lance, segs: 3, color: col });
      },
    });
  },
};
S['breathing-roots'] = {
  label: 'Black mangrove roots', height: [0.12, 0.26, 0.45],
  build: (ctx) => {
    const R = ctx.R, H = H_(ctx), bark = rgb('#6f6455'), tip = rgb('#a3967f'), r = 0.95 * SP(ctx);
    // the pegs come up in lines, along the roots that run out under the mud
    const lines = 5;
    for (let i = 0; i < count(ctx, 34); i++) {
      const a = (i % lines) / lines * TAU + 0.5, d = Math.sqrt((i + 1) / 34) * r, bend = Math.sin(d * 3 + i % lines) * 0.35;
      const at = V(Math.cos(a + bend) * d + (R() - 0.5) * 0.2, -0.06, Math.sin(a + bend) * d + (R() - 0.5) * 0.2), h = H * lerp(0.45, 1.15, R()), col = jitter(bark, R, 0.16);
      const pts = bentPath(at, wobble(V(0, 1, 0), 0.22, R), h + 0.06, 4, { gnarl: 0.05, R });
      sweep(ctx.bark, pts, (t) => 0.0135 * lerp(1, 0.55, t), { sides: ctx.q < 0.6 ? 4 : 6, color: (t) => mixc(shade(col, lerp(0.7, 1, t)), tip, sstep(0.75, 1, t) * 0.6), capEnd: true });
    }
    // and seedlings between them
    for (const at of spots(ctx, count(ctx, 4), r * 0.85)) {
      const h = H * lerp(1, 1.7, R()), pts = stem(ctx, at, h, 0.005, rgb('#7d8456'), { lean: 0.2 });
      for (let k = 1; k <= 3; k++) {
        const { p, d } = along(pts, 0.4 + k * 0.2), way = rot(sideOf(d), d, k * 1.57);
        for (const s of [1, -1]) leaf(ctx.leaf, p, way.clone().multiplyScalar(s).add(V(0, 0.5, 0)).normalize(), V().crossVectors(way, d).normalize(), 0.085, 0.034, { shape: LEAF.oval, segs: 3, color: jitter(rgb('#5f7d45'), R, 0.12) });
      }
    }
  },
};
S['cotton-grass'] = {
  label: 'Cotton grass', height: [0.2, 0.4, 0.7],
  build: (ctx) => {
    const R = ctx.R;
    tussock(ctx, {
      blades: 30, len: 0.55, width: 0.008, cols: greens(ctx, ['#6a8a4a', '#7a9a52'], ['#b8783a', '#a86a32']), heads: 10, headLen: 0.05, stemCol: rgb('#6a7a44'), clumps: 4,
      head: (c, pts) => {
        if (c.season === 'winter') return;
        // the "cotton" is a tuft of long silky hairs that hangs from the tip, to the side the wind blows it
        const top = pts[pts.length - 1], n = c.q < 0.6 ? 0 : Math.round(lerp(8, 26, c.q)), silk = rgb('#fbfaf6'), grey = rgb('#d6d2c4'), heart = top.clone().add(V(0.004, -0.012, 0.002)), k = n ? 0.8 : 1;
        blob(c.leaf, heart, 0.0185 * k, 0.026 * k, 0.0185 * k, (m) => mixc(silk, grey, m.y < -0.2 ? 0.55 : 0.1), { w: n ? 8 : 6, h: n ? 7 : 5, bump: (m) => 0.45 * (noise3(m.x * 3 + top.x * 90, m.y * 2, m.z * 3, 2) - 0.5) });
        for (let i = 0; i < n; i++) {
          const a = i * 2.39996, el = lerp(-0.1, -1.4, i / n), d = V(Math.cos(a) * Math.cos(el) + 0.12, Math.sin(el), Math.sin(a) * Math.cos(el) + 0.05).normalize();
          leaf(c.leaf, heart.clone().addScaledVector(d, 0.008), d, sideOf(d), rnd(R, 0.018, 0.028), 0.005, { shape: LEAF.lance, segs: 1, flat: true, color: silk, tip: grey, curl: 0.5, bias: d, biasAmt: 0.6 });
        }
      },
    });
  },
};
S.papyrus = {
  label: 'Papyrus', height: [1, 2.6, 4],
  build: (ctx) => {
    const H = H_(ctx), R = ctx.R;
    const culm = rgb('#4f8a3a'), ray = rgb('#6aa040');
    for (const b of spots(ctx, count(ctx, 18), 0.5 * SP(ctx))) {
      const d = wobble(V(0, 1, 0), 0.25, R);
      const pts = bentPath(b, d, H * rnd(R, 0.75, 1.05), 7, { pull: V(d.x, -0.15, d.z), pullAmt: 1 });
      // papyrus stems are triangular in section
      sweep(ctx.bark, pts, (t) => 0.018 * (1 - t * 0.5), { sides: 3, color: (t) => mixc(rgb('#8a6a3a'), culm, sstep(0, 0.12, t)), capEnd: true, smooth: false });
      const top = pts[pts.length - 1];
      const n = Math.round(lerp(28, 70, ctx.q));
      for (let i = 0; i < n; i++) {
        const rd = wobble(V(0, 1, 0), 1.35, R);
        const len = rnd(R, 0.22, 0.38);
        leaf(ctx.leaf, top, rd, sideOf(rd), len, 0.012, { shape: (t) => (1 - t * 0.6) * Math.min(1, t * 9), segs: 3, color: jitter(ray, R, 0.1), curl: 1.4, flat: true, bias: rd, biasAmt: 0.3 });
      }
    }
  },
};

/* =============================== ferns, mosses, lichens, cushions =============================== */
S.bracken = {
  label: 'Bracken fern', height: [0.4, 1, 1.8],
  build: (ctx) => {
    const H = H_(ctx), R = ctx.R, fine = ctx.q > 0.6;
    const col = ctx.season === 'autumn' ? ['#b8622a', '#c97a34', '#a85a2a'].map(rgb) : ctx.season === 'winter' ? ['#8a5a32', '#7a4a2a'].map(rgb) : ctx.season === 'spring' ? ['#7aa84a', '#8ab456'].map(rgb) : ['#3f7a32', '#4a8a3a', '#56963f'].map(rgb);
    for (const b of spots(ctx, count(ctx, 8), 0.5 * SP(ctx))) {
      const h = H * rnd(R, 0.7, 1.1), stipe = stem(ctx, b, h * 0.55, 0.006, rgb('#6a5a34'), { lean: 0.15 }), top = stipe[stipe.length - 1];
      // the blade bends over into a near-horizontal triangle: a midrib with pairs of side ribs, and leaflets along both sides of each
      const az = R() * TAU, dir = V(Math.cos(az), ctx.season === 'winter' ? -0.8 : 0.35, Math.sin(az)).normalize(), rib = bentPath(top, dir, h * 0.72, 7, { pull: V(0, -0.5, 0), pullAmt: 1 });
      sweep(ctx.bark, rib, (t) => 0.004 * (1 - t * 0.75), { sides: 3, color: () => rgb('#7c8a3c'), smooth: false });
      const pairs = Math.round(lerp(7, 13, ctx.q)), tint = col[Math.floor(R() * col.length)];
      for (let j = 0; j < pairs; j++) {
        const t = 1 - Math.pow(1 - j / pairs, 1.15) * 0.97, at = along(rib, t), side = V().crossVectors(at.d, V(0, 1, 0)).normalize(), long = h * 0.4 * (1 - t * 0.93) * rnd(R, 0.92, 1.08);
        for (const sg of [-1, 1]) {
          const out = at.d.clone().multiplyScalar(0.42).addScaledVector(side, sg).normalize(), c = jitter(tint, R, 0.09);
          if (!fine) { leaf(ctx.leaf, at.p, out, at.d, long, long * 0.34, { shape: (u) => (Math.round(u * 8) % 2 ? 1 : 0.5) * (1 - u * 0.85), segs: 5, flat: true, color: c, tip: shade(c, 1.15), curl: 0.35, bias: V(0, 1, 0), biasAmt: 0.6 }); continue; }
          const ray = bentPath(at.p, out, long, 3, { pull: V(0, -0.45, 0), pullAmt: 1 }), rows = Math.max(2, Math.round(lerp(4, 10, ctx.q) * (1 - t * 0.7)));
          leaf(ctx.leaf, at.p, out, at.d, long, 0.004, { shape: LEAF.strap, segs: 3, flat: true, color: shade(c, 0.8), curl: 0.35 });
          for (let k = 0; k < rows; k++) {
            const u = (k + 0.6) / (rows + 0.2), q = along(ray, u), len = long * 0.27 * (1 - u * 0.78);
            for (const s2 of [-1, 1]) {
              const d2 = q.d.clone().multiplyScalar(0.5).addScaledVector(at.d, s2).normalize();
              leaf(ctx.leaf, q.p, d2, q.d, len, Math.min(len * 0.5, (long / rows) * 0.9), { shape: LEAF.lance, segs: 1, flat: true, color: shade(c, 0.92 + R() * 0.16), curl: 0.2, bias: V(0, 1, 0), biasAmt: 0.55 });
            }
          }
          const end = along(ray, 0.97);
          leaf(ctx.leaf, end.p, end.d, at.d, long * 0.09, long * 0.03, { shape: LEAF.lance, segs: 1, flat: true, color: c, curl: 0, bias: V(0, 1, 0), biasAmt: 0.55 });
        }
      }
    }
    if (ctx.season === 'spring') for (const b of spots(ctx, 4, 0.4 * SP(ctx))) {
      // fiddleheads uncurling
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 10; k++) { const u = k / 10, r = 0.05 * (1 - u * 0.8), th = u * 4.5; pts.push(b.clone().add(V(Math.sin(th) * r, 0.2 * u + (1 - Math.cos(th)) * r, 0))); }
      sweep(ctx.bark, pts, (t) => 0.008 * (1 - t * 0.5), { sides: 4, color: () => rgb('#8aa04a') });
    }
  },
};
S['reindeer-lichen'] = {
  label: 'Reindeer lichen', height: [0.03, 0.08, 0.15],
  build: (ctx) => {
    const R = ctx.R, H = H_(ctx), pale = rgb('#d6d8c2'), green = rgb('#b4bf96'), deep = rgb('#6f735c');
    const heaps = spots(ctx, count(ctx, 24), 0.55 * SP(ctx)).map(({ x, z }) => ({ x, z, r: rnd(R, 0.07, 0.15) * (0.6 + (0.4 * H) / 0.08), h: H * rnd(R, 0.65, 1.15) }));
    // (heads like small sponges, on heads like larger ones)
    const at = mat(ctx, heaps, (p, high) => mixc(deep, mixc(pale, green, noise3(p.x * 14, 1, p.z * 14, ctx.seed)), sstep(0.05, 0.6, high + (noise3(p.x * 60, 5, p.z * 60, ctx.seed) - 0.5) * 0.5)), { name: 'lichen', photo: { id: 'reindeer-lichen', scale: 0.7, relief: 1.2 }, cell: 0.024, lumps: [[0.05, 0.45], [0.022, 0.5]] });
    shoots(ctx, heaps, at, count(ctx, Math.round(300 * ctx.q)), 0.016 * (0.5 + H / 0.16), 0.005, (k) => mixc(green, pale, k));
  },
};
S.moss = {
  label: 'Moss cushions', height: [0.02, 0.06, 0.12],
  build: (ctx) => {
    const R = ctx.R, H = H_(ctx), cols = greens(ctx, ['#5c7a2c', '#6d8c34', '#7f9a3a', '#4e6c28'], ['#5f762c', '#6c7430'], ['#4a662a', '#56702e']), bright = rgb('#a3b84a'), deep = rgb('#2f3f18');
    const heaps = spots(ctx, count(ctx, 14), 0.52 * SP(ctx)).map(({ x, z }) => ({ x, z, r: rnd(R, 0.1, 0.24), h: H * rnd(R, 0.6, 1.25) })), tone = heaps.map(() => cols[Math.floor(R() * cols.length)]);
    const at = mat(ctx, heaps, (p, high) => {
      let best = 0, near = Infinity;
      heaps.forEach((c, i) => { const d = Math.hypot(p.x - c.x, p.z - c.z) / c.r; if (d < near) { near = d; best = i; } });
      return mixc(deep, mixc(tone[best], bright, 0.5 * noise3(p.x * 22, 2, p.z * 22, ctx.seed) * high), sstep(-0.1, 0.55, high));
    }, { name: 'moss', photo: { id: 'moss', scale: 0.5, relief: 1.3 }, cell: 0.03, lumps: [[0.09, 0.22], [0.035, 0.16]] });
    shoots(ctx, heaps, at, count(ctx, Math.round(380 * ctx.q)), 0.014, 0.0045, (k) => mixc(tone[Math.floor(k * tone.length)], bright, 0.35));
    // some cushions carry spore capsules on thin red stalks
    if (ctx.season === 'winter' || ctx.q < 0.6) return;
    heaps.forEach((c, i) => {
      if (i % 3) return;
      for (let k = 0; k < Math.round(lerp(4, 9, ctx.q)); k++) {
        const a = R() * TAU, d = R() * c.r * 0.6, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, foot = V(x, at(x, z) - 0.005, z), lean = wobble(V(0, 1, 0), 0.25, R), long = rnd(R, 0.03, 0.05);
        sweep(ctx.bark, [0, 0.82, 0.9, 1].map((t) => foot.clone().addScaledVector(lean, t * long)), (t) => (t < 0.7 ? 0.0009 : t < 0.95 ? 0.0032 : 0.0012), { sides: 3, color: (t) => (t < 0.7 ? rgb('#a0522a') : rgb('#7a4a24')), smooth: false });
      }
    });
  },
};
S['purple-saxifrage'] = {
  label: 'Purple saxifrage', height: [0.02, 0.05, 0.1], bloom: '#a04ab8',
  build: (ctx) => {
    const R = ctx.R, H = H_(ctx), purple = rgb(String(ctx.P.bloom)), leafy = rgb('#4c6a30'), lite = rgb('#7c9450'), deep = rgb('#2a3820');
    const heaps = spots(ctx, count(ctx, 7), 0.26 * SP(ctx)).map(({ x, z }) => ({ x, z, r: rnd(R, 0.09, 0.17), h: H * rnd(R, 0.75, 1.1) }));
    const at = mat(ctx, heaps, (p, high) => mixc(deep, mixc(leafy, lite, noise3(p.x * 40, 3, p.z * 40, ctx.seed)), sstep(-0.1, 0.5, high)), { name: 'cushion', photo: { id: 'moss', scale: 0.35, relief: 1.5 }, cell: 0.024, lumps: [[0.05, 0.25], [0.02, 0.2]] });
    shoots(ctx, heaps, at, count(ctx, Math.round(180 * ctx.q)), 0.01, 0.005, (k) => mixc(leafy, lite, k));
    if (!blooming(ctx, 'spring', 'summer')) return;
    // it hides under its flowers
    for (const c of heaps) for (let k = 0; k < Math.round(lerp(10, 26, ctx.q)); k++) {
      const a = R() * TAU, d = Math.sqrt(R()) * c.r * 0.95, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = at(x, z);
      if (y > 0) blossom(ctx, V(x, y + 0.008, z), wobble(V(0, 1, 0), 0.4, R), rnd(R, 0.014, 0.019), jitter(purple, R, 0.08), rgb('#f2d8a0'));
    }
  },
};
S.heather = {
  label: 'Heather', height: [0.15, 0.4, 0.8], bloom: '#c46aa8',
  build: (ctx) => {
    const R = ctx.R, H = H_(ctx), pink = rgb(String(ctx.P.bloom));
    const dark = greens(ctx, ['#3f5a2e', '#4a6634'], ['#5a5a32', '#6a5a36'], ['#4a4a2e', '#5a4e34']);
    const wood = rgb('#5a3e2c'), faded = rgb('#9a7a62'), flowering = blooming(ctx, 'summer', 'autumn'), rings = Math.round(lerp(6, 15, ctx.q));
    // each clump is a sheaf of thin upright shoots, clothed in tiny scales below and in small bells above
    for (const b of spots(ctx, count(ctx, 8), 0.36 * SP(ctx))) for (let k = 0; k < Math.round(lerp(10, 25, ctx.q)); k++) {
      const a = R() * TAU, lean = Math.sqrt(R()), long = H * rnd(R, 0.72, 1.08) * (1 - lean * 0.22), foot = b.clone().add(V(Math.cos(a) * lean * 0.05, 0, Math.sin(a) * lean * 0.05));
      const pts = bentPath(foot, V(Math.cos(a) * lean * 0.75, 1, Math.sin(a) * lean * 0.75).normalize(), long, rings, { pull: V(0, 0.5, 0), pullAmt: 1, gnarl: 0.05, R });
      const green = jitter(dark[k % dark.length], R, 0.12), spike = rnd(R, 0.42, 0.6), petal = jitter(pink, R, 0.12), thick = 0.0062 * rnd(R, 0.75, 1.2) * Math.sqrt(H / 0.4) * lerp(1.35, 1, ctx.q);
      sweep(ctx.leaf, pts, (t) => (t < 0.16 ? 0.0024 : thick * (t > spike && flowering ? 1.35 : 1) * (Math.round(t * rings) % 2 ? 1 : 0.62) * (1 - Math.pow(t, 6) * 0.75)), {
        sides: 3, capEnd: true, color: (t) => (t < 0.14 ? wood : t < spike ? shade(green, Math.round(t * rings) % 2 ? 1.12 : 0.8) : flowering ? shade(petal, Math.round(t * rings) % 2 ? 1.12 : 0.74) : ctx.season === 'winter' ? faded : green),
      });
    }
  },
};

/* =============================== desert & tropical =============================== */
S['prickly-pear'] = {
  label: 'Prickly pear cactus', height: [0.4, 1.1, 2], bloom: '#f2d22a',
  build: (ctx) => {
    const R = ctx.R, H = H_(ctx), flower = rgb(String(ctx.P.bloom));
    const pad = rgb('#6a9a5a'), padDark = rgb('#4f7a46'), areole = rgb('#d8c89a');
    const padSize = 0.18 * (H / 1.1);
    const tips: { p: THREE.Vector3; d: THREE.Vector3; q: THREE.Quaternion }[] = [];
    const addPad = (at: THREE.Vector3, d: THREE.Vector3, level: number) => {
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), R() * TAU));
      const s = padSize * (1 - level * 0.12) * rnd(R, 0.85, 1.1);
      const c = at.clone().addScaledVector(d, s * 0.95);
      blob(ctx.bark, c, s * 0.72, s, s * 0.16, (n, p) => {
        const dots = Math.sin(p.x * 140) * Math.sin(p.y * 140) * Math.sin(p.z * 140);
        return dots > 0.75 ? areole : mixc(padDark, pad, n.y * 0.4 + 0.6);
      }, { w: 10, h: 7, rot: q });
      const top = c.clone().addScaledVector(d, s * 0.9);
      tips.push({ p: top, d, q });
      if (level < 2) {
        const k = pick(R, [1, 3]);
        for (let i = 0; i < k; i++) {
          const nd = wobble(d.clone().add(V(0, 0.3, 0)).normalize(), 0.75, R);
          if (nd.y < 0.1) nd.y = 0.3;
          addPad(top.clone().addScaledVector(nd, -s * 0.15), nd.normalize(), level + 1);
        }
      }
    };
    for (let i = 0; i < pick(R, [2, 3]); i++) addPad(V((R() - 0.5) * 0.2, 0, (R() - 0.5) * 0.2), wobble(V(0, 1, 0), 0.5, R), 0);
    for (const t of tips) {
      if (blooming(ctx, 'spring') && R() < 0.7) blossom(ctx, t.p, t.d, 0.045, jitter(flower, R, 0.05), rgb('#c8a02a'));
      else if (blooming(ctx, 'summer', 'autumn') && R() < 0.75) for (let k = 0; k < 3; k++) blob(ctx.bark, t.p.clone().add(V((k - 1) * 0.04, 0.03, 0)), 0.022, 0.035, 0.022, () => rgb('#a82a5a'), { w: 6, h: 5 });
    }
  },
};
S.bromeliad = {
  label: 'Bromeliad', height: [0.2, 0.45, 0.8], bloom: '#d8342a',
  build: (ctx) => {
    const H = H_(ctx);
    for (const b of spots(ctx, Math.max(1, Math.round(2 * Number(ctx.P.density))), 0.25 * SP(ctx))) bromeliad(ctx, b, H * 0.9, String(ctx.P.bloom));
  },
};
S.heliconia = {
  label: 'Heliconia (lobster claw)', height: [1, 2, 3.5], bloom: '#d8302a',
  build: (ctx) => {
    const H = H_(ctx), R = ctx.R, red = rgb(String(ctx.P.bloom)), yellow = rgb('#f2c21e');
    const lg = rgb('#3f7a34');
    for (const b of spots(ctx, Math.max(1, Math.round(2 * Number(ctx.P.density))), 0.3 * SP(ctx))) {
      for (let i = 0; i < Math.round(lerp(4, 7, ctx.q)); i++) {
        const pts = stem(ctx, b, H * rnd(R, 0.55, 0.8), 0.012, rgb('#4f7a3a'), { lean: 0.25 });
        const top = pts[pts.length - 1], d = along(pts, 1).d;
        leaf(ctx.leaf, top, d.clone().add(V(0, 0.4, 0)).normalize(), sideOf(d), H * 0.45, H * 0.12, { shape: LEAF.oval, segs: 6, color: jitter(lg, R, 0.08), curl: 0.7, fold: 0.2, bias: V(0, 1, 0), biasAmt: 0.4 });
      }
      // hanging inflorescence: alternating boat-shaped red bracts tipped with yellow
      const st = stem(ctx, b, H * 0.6, 0.01, rgb('#7a2a2a'), { lean: 0.35, nod: 0.9 });
      const top = st[st.length - 1];
      for (let k = 0; k < 8; k++) {
        const at = top.clone().add(V(0, -k * 0.06, 0));
        const sg = k % 2 ? 1 : -1, d = V(sg * 0.8, 0.35, 0.2).normalize();
        leaf(ctx.leaf, at, d, V(0, 0, 1), 0.11 - k * 0.006, 0.035, { shape: LEAF.lance, segs: 3, color: red, tip: yellow, curl: -0.4, fold: 0.6, bias: d });
      }
    }
  },
};
S.lotus = {
  label: 'Sacred lotus', height: [0.3, 0.8, 1.5], bloom: '#f2a6c4',
  build: (ctx) => {
    const R = ctx.R, H = H_(ctx), pink = rgb(String(ctx.P.bloom));
    const pad = rgb('#4a8a42'), padLite = rgb('#7aaa5a');
    for (const b of spots(ctx, count(ctx, 9), 0.9 * SP(ctx))) {
      const raised = R() < 0.55;
      const h = raised ? H * rnd(R, 0.3, 0.75) : 0.02;
      const top = b.clone().add(V((R() - 0.5) * 0.1, h, (R() - 0.5) * 0.1));
      sweep(ctx.bark, [b.clone().add(V(0, -0.6, 0)), b.clone().lerp(top, 0.5), top], () => 0.009, { sides: 4, color: () => rgb('#5a7a3a'), smooth: false });
      // round, slightly cupped pads that shed water (no notch, unlike water lilies)
      const r = rnd(R, 0.16, 0.3);
      const segs = ctx.q < 0.6 ? 10 : 16;
      const c = ctx.leaf.v(top.clone().add(V(0, -0.01, 0)), V(0, 1, 0), padLite);
      const ring: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        ring.push(ctx.leaf.v(top.clone().add(V(Math.cos(a) * r, (raised ? 0.05 : 0.01) + Math.sin(a * 5 + b.x) * 0.012, Math.sin(a) * r)), V(0, 1, 0), jitter(pad, R, 0.04)));
      }
      for (let i = 0; i < segs; i++) ctx.leaf.tri(c, ring[i + 1], ring[i]);
    }
    if (!blooming(ctx, 'summer', 'autumn')) return;
    for (const b of spots(ctx, Math.max(1, Math.round(3 * Number(ctx.P.density))), 0.6 * SP(ctx))) {
      const top = b.clone().add(V(0, H * rnd(R, 0.85, 1.05), 0));
      sweep(ctx.bark, [b.clone().add(V(0, -0.6, 0)), top], () => 0.008, { sides: 4, color: () => rgb('#5a7a3a'), smooth: false });
      if (ctx.season === 'autumn') { blob(ctx.bark, top.clone().add(V(0, 0.03, 0)), 0.05, 0.035, 0.05, () => rgb('#6a5a3a')); continue; }
      for (let ringI = 0; ringI < 2; ringI++) for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + ringI * 0.4;
        const d = V(Math.cos(a) * (0.55 + ringI * 0.35), 1 - ringI * 0.35, Math.sin(a) * (0.55 + ringI * 0.35)).normalize();
        leaf(ctx.leaf, top, d, V(-Math.sin(a), 0, Math.cos(a)), 0.15 - ringI * 0.015, 0.09, { shape: LEAF.oval, segs: 3, color: mixc(rgb('#fbf2f4'), pink, 0.4 + ringI * 0.4), tip: pink, curl: -0.4, fold: 0.25, bias: d });
      }
      blob(ctx.bark, top.clone().add(V(0, 0.035, 0)), 0.025, 0.02, 0.025, () => rgb('#e8d24a'), { w: 8, h: 4 });
    }
  },
};

// unused helpers kept for future species
void [fbm3, spline, clamp, rnd];
