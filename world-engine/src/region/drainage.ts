import { Noise2D, clamp, lerp, rng, smoothstep } from '../core/math.ts';
import { Grid, distances, runoff } from './grid.ts';
import { SPRINGS, awayFrom, curveThrough, freeGround, skirt, type Shape } from './shape.ts';
import type { AreaMark, Lake, River, RegionPlan } from './types.ts';

/** a vertex with no water over or near it */
export const DRY = -1000;

export interface Waters {
  /** the water's surface over every vertex that is wet or next to water (DRY elsewhere); null when all of it is sea */
  levels: Float32Array | null;
  /** the one level all water stands at, when it does */
  level: number | null;
  rivers: River[];
  lakes: Lake[];
  /** depth of water over each vertex (negative: how far the ground stands above the water, −50 where there is none) */
  deep: Float32Array;
  /** metres to the nearest fresh water, and to the sea */
  toFresh: Float32Array;
  toSea: Float32Array | null;
  /** the ground that drains through each vertex (m²) */
  area: Float32Array;
}

/** how wide and deep a river that drains `area` m² runs: width grows with the root of its flow, depth a little slower */
const widthOf = (area: number, least: number) => Math.max(least, 0.0125 * Math.sqrt(area));
const depthOf = (width: number) => 0.24 * Math.pow(width, 0.75);

/** Finds where water gathers and runs on a land, and lets it cut its beds, fill its lakes and lay down its plains. */
export function drainLand(plan: RegionPlan, g: Grid, shape: Shape, wetness: number): Waters {
  const { h } = shape, { nx, nz, cell } = g, S = Math.min(plan.width, plan.depth), R = rng(plan.seed * 13 + 3), N = new Noise2D(plan.seed * 19 + 4);
  const marsh = plan.land === 'wetland', lakes: Lake[] = [], keep = new Uint8Array(g.n);
  if (marsh) return marshland(plan, g, shape, N);

  // hollows for lakes: the ones asked for on the map, and a few where the land is flat and low
  const dug: AreaMark[] = plan.marks.filter((m): m is AreaMark => m.kind === 'lake');
  const kept = freeGround(plan);
  dug.push(...lakeSites(plan, g, shape, R).filter((s) => kept.every((p) => Math.hypot(p.x - s.x, p.z - s.z) > p.r * 1.15 + s.r * 2.1) && dug.every((d) => Math.hypot(d.x - s.x, d.z - s.z) > (d.r + s.r) * 1.6)));
  for (const m of dug) {
    const around: number[] = [];
    g.each(m.x, m.z, m.r, (k) => { around.push(h[k]); });
    around.sort((a, b) => a - b);
    const level = Math.max(shape.sea ? 0.3 : -99, around[Math.floor(around.length * 0.3)] ?? 0), deep = m.h ?? clamp(m.r * 0.13, 0.9, 4.5);
    // longer along its valley than across it, with a shore of a few wide bays
    const gx = g.at(h, m.x + m.r, m.z) - g.at(h, m.x - m.r, m.z), gz = g.at(h, m.x, m.z + m.r) - g.at(h, m.x, m.z - m.r), l = Math.hypot(gx, gz) || 1, ax = -gz / l, az = gx / l;
    g.each(m.x, m.z, m.r * 2.1, (k, _d, x, z) => {
      const u = ((x - m.x) * ax + (z - m.z) * az) / 1.28, v = (-(x - m.x) * az + (z - m.z) * ax) / 0.82, q = (Math.hypot(u, v) / m.r) * (1 + 0.42 * N.fbm((u * 0.8 + v * 0.6) / (m.r * 1.1) + 3, (v * 0.8 - u * 0.6) / (m.r * 1.1), 3));
      if (q < 1) { h[k] = Math.min(h[k], level - deep * Math.pow(1 - q * q, 0.75)) - 0.02; keep[k] = 1; }
      else {
        // its shore: a bank just above the water, and slopes that come down to it gently
        const t = smoothstep(1.6, 1, q);
        h[k] = lerp(h[k], clamp(h[k], level + 0.22, level + 0.3 + (q - 1) * m.r * 0.3), t);
      }
    });
  }

  const inlets = [...(shape.course ? [shape.course[0]] : []), ...shape.others.map((way) => way[0])], away = (k: number) => inlets.every(([x, z]) => Math.hypot(g.x(k) - x, g.z(k) - z) > S * 0.12);
  const seaAt = shape.sea ? flooded(g, h, 0) : null;
  const edge = (k: number) => { const i = k % nx, j = (k / nx) | 0; return i === 0 || j === 0 || i === nx - 1 || j === nz - 1; };
  const outlet = (k: number) => (seaAt ? seaAt[k] === 1 : false) || (edge(k) && away(k));
  // (water runs round the ground that is kept free for building, as round a hill)
  const over = kept.length ? h.slice() : h, held: number[] = [];
  for (const p of kept) g.each(p.x, p.z, p.r * 1.15 + 1, (k) => { if (over[k] === h[k]) { over[k] += 100; held.push(k); } });
  const flow = runoff(g, over, outlet, { springs: shape.springs.map(([x, z, a]): [number, number] => [g.near(x, z), a]), luck: R });
  for (const k of held) flow.filled[k] = h[k];

  // hollows: keep the lakes; the soil that washes in has nearly filled the other large ones
  const seen = new Uint8Array(g.n), still = new Float32Array(g.n).fill(DRY);
  for (let k = 0; k < g.n; k++) {
    if (seen[k] || flow.filled[k] - h[k] < 0.04) continue;
    const cells: number[] = [k];
    let deep = 0, kept = 0, sx = 0, sz = 0;
    seen[k] = 1;
    for (let q = 0; q < cells.length; q++) {
      const c = cells[q], i = c % nx;
      deep = Math.max(deep, flow.filled[c] - h[c]); kept += keep[c]; sx += g.x(c); sz += g.z(c);
      for (const m of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (m >= 0 && m < g.n && !seen[m] && flow.filled[m] - h[m] >= 0.04) { seen[m] = 1; cells.push(m); }
    }
    const area = cells.length * cell * cell;
    if (kept > cells.length * 0.12 && deep > 0.4 && area > 30) {
      const x = sx / cells.length, z = sz / cells.length;
      let level = Infinity;
      for (const c of cells) level = Math.min(level, flow.filled[c]);
      lakes.push({ x, z, r: Math.sqrt(area / Math.PI), level, area });
      for (const c of cells) { keep[c] = 2; still[c] = level; }
    } else if (cells.length > 40 || deep > 0.5) for (const c of cells) h[c] = lerp(h[c], flow.filled[c], 0.75);
  }

  const rivers = findRivers(plan, g, h, flow, outlet, still, wetness, N);
  const levels = new Float32Array(g.n).fill(DRY);
  // the great river first, with its plain; then the brooks that cross that plain to reach it
  const beds = new Uint8Array(g.n), shores = shoresOf(g, still);
  for (const r of rivers) carve(plan, g, h, levels, keep, beds, shores, r);
  // lakes lie level, and their water reaches a little under their banks so that no gap shows
  for (let k = 0; k < g.n; k++) if (still[k] > DRY / 2) levels[k] = still[k];
  widen(g, h, levels, (k) => keep[k] === 2, 3);
  if (seaAt) {
    const wet = flooded(g, h, 0);
    for (let k = 0; k < g.n; k++) if (wet[k]) levels[k] = 0;
    widen(g, h, levels, (k) => wet[k] === 1, 3);
    seaAt.set(wet);
  }
  return finish(plan, g, h, levels, null, rivers, lakes, seaAt, flow.area);
}

function finish(plan: RegionPlan, g: Grid, h: Float32Array, levels: Float32Array | null, level: number | null, rivers: River[], lakes: Lake[], seaAt: Uint8Array | null, area: Float32Array): Waters {
  const deep = new Float32Array(g.n), at = (k: number) => (levels ? levels[k] : level ?? DRY);
  let any = false, fresh = false;
  for (let k = 0; k < g.n; k++) { const l = at(k); deep[k] = l > DRY / 2 ? l - h[k] : -50; if (deep[k] > 0) { any = true; if (!seaAt || !seaAt[k]) fresh = true; } }
  const far = plan.width + plan.depth, away = (on: (k: number) => boolean) => { const d = distances(on, g.nx, g.nz); for (let k = 0; k < d.length; k++) d[k] = Math.min(far, d[k] * g.cell); return d; };
  const toFresh = fresh ? away((k) => deep[k] > 0 && !(seaAt && seaAt[k])) : new Float32Array(g.n).fill(far);
  return { levels: any && levels ? levels : null, level: levels ? null : level, rivers, lakes, deep, toFresh, toSea: seaAt ? away((k) => seaAt[k] === 1) : null, area };
}

/** the ground below a level that water reaches from the edge of the map */
function flooded(g: Grid, h: Float32Array, level: number) {
  const { nx, nz } = g, wet = new Uint8Array(g.n), stack: number[] = [];
  const add = (k: number) => { if (!wet[k] && h[k] < level) { wet[k] = 1; stack.push(k); } };
  for (let i = 0; i < nx; i++) { add(i); add((nz - 1) * nx + i); }
  for (let j = 0; j < nz; j++) { add(j * nx); add(j * nx + nx - 1); }
  while (stack.length) { const k = stack.pop()!, i = k % nx; if (i > 0) add(k - 1); if (i < nx - 1) add(k + 1); if (k >= nx) add(k - nx); if (k < g.n - nx) add(k + nx); }
  return wet;
}

/** carries a water level some vertices out from the water it belongs to, under its banks (and not to lower ground behind them) */
function widen(g: Grid, h: Float32Array, levels: Float32Array, from: (k: number) => boolean, by: number) {
  const { nx } = g;
  let front: number[] = [];
  const mine = new Uint8Array(g.n);
  for (let k = 0; k < g.n; k++) if (from(k)) { mine[k] = 1; front.push(k); }
  for (let r = 0; r < by; r++) {
    const next: number[] = [];
    for (const k of front) { const i = k % nx; for (const m of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (m >= 0 && m < g.n && !mine[m] && h[m] >= levels[k]) { mine[m] = 1; if (levels[m] < DRY / 2) levels[m] = levels[k]; next.push(m); } }
    front = next;
  }
}

/** how high the land round the lakes (`still`: their levels) has to stay for them to keep their water, sloping down from their shores */
function shoresOf(g: Grid, still: Float32Array): Float32Array {
  const least = still.map((l) => (l > DRY / 2 ? l + 0.14 : DRY));
  let front: number[] = [];
  for (let k = 0; k < g.n; k++) if (still[k] > DRY / 2) front.push(k);
  for (let far = 0; far < 9; far += g.cell) {
    const next: number[] = [], fall = far < 1.5 ? 0 : 0.35 * g.cell;
    for (const k of front) { const i = k % g.nx; for (const m of [i > 0 ? k - 1 : -1, i < g.nx - 1 ? k + 1 : -1, k - g.nx, k + g.nx]) if (m >= 0 && m < g.n && least[m] < DRY / 2) { least[m] = least[k] - fall; next.push(m); } }
    front = next;
  }
  return least;
}

/** good places for lakes: flat, low ground, on the river in the mountains and well beside it elsewhere */
function lakeSites(plan: RegionPlan, g: Grid, shape: Shape, R: () => number): AreaMark[] {
  const { h, course, gathers } = shape, S = Math.min(plan.width, plan.depth), out: AreaMark[] = [], { land } = plan;
  const many = plan.lakes < 0.05 ? 0 : land === 'dunes' || land === 'canyon' ? 1 : Math.max(1, Math.round(plan.lakes * 3 * Math.sqrt(S / 256)));
  if (!many) return out;
  const river = course ? awayFrom(g, course) : null, big = plan.width * plan.depth * 0.3, sites: { x: number; z: number; r: number; s: number }[] = [], mid = land === 'dunes' ? 0.18 : 0.4;
  for (let q = 0; q < 420; q++) {
    const x = (R() - 0.5) * 2 * plan.width * mid, z = (R() - 0.5) * 2 * plan.depth * mid, r = S * (land === 'mountains' ? 0.05 + 0.06 * plan.lakes + 0.03 * R() : 0.032 + 0.03 * R() + 0.025 * plan.lakes);
    let least = Infinity, most = -Infinity, mean = 0, wet = 0;
    for (let a = 0; a < 16; a++) {
      const o = r * (a % 2 ? 1.25 : 0.7), px = x + Math.cos(a * 0.3927) * o, pz = z + Math.sin(a * 0.3927) * o, v = g.at(h, px, pz);
      least = Math.min(least, v); most = Math.max(most, v); mean += v / 16; wet = Math.max(wet, gathers(px, pz));
    }
    if (shape.sea && least < 1.2) continue;
    // (a lake right beside a river would only be a wide place in it; in the mountains the river runs through it)
    if (land !== 'mountains' && (wet > big || (river && river[g.near(x, z)] < r + S * 0.06))) continue;
    sites.push({ x, z, r, s: (most - least) * 1.5 + mean * 0.1 - (land === 'mountains' ? 3 * smoothstep(big * 0.1, big, wet) : 0) + R() * 0.5 });
  }
  sites.sort((a, b) => a.s - b.s);
  for (const { x, z, r } of sites) if (out.length < many && out.every((o) => Math.hypot(o.x - x, o.z - z) > S * 0.24)) out.push({ kind: 'lake', x, z, r });
  return out;
}

/** follows the water down every bed that gathers enough of it */
function findRivers(plan: RegionPlan, g: Grid, h: Float32Array, flow: ReturnType<typeof runoff>, outlet: (k: number) => boolean, still: Float32Array, wetness: number, N: Noise2D): River[] {
  const { cell } = g, S = Math.min(plan.width, plan.depth), kept = freeGround(plan), { to, area } = flow, enough = (plan.width * plan.depth * 0.055) / clamp(wetness, 0.15, 2);
  const kids = new Map<number, number[]>(), roots: { k: number; into: River | null }[] = [];
  for (let k = 0; k < g.n; k++) {
    if (area[k] < enough) continue;
    const t = to[k];
    if (t < 0 || outlet(k)) roots.push({ k, into: null });
    else if (kids.has(t)) kids.get(t)!.push(k); else kids.set(t, [k]);
  }
  roots.sort((a, b) => area[b.k] - area[a.k]);
  const rivers: River[] = [], inflow = plan.width * plan.depth * SPRINGS[plan.river] * 0.9;
  for (let q = 0; q < roots.length && rivers.length < 8; q++) {
    const { k: end, into } = roots[q], cells = [end], side: number[] = [];
    for (;;) {
      const up = kids.get(cells[cells.length - 1]);
      if (!up) break;
      up.sort((a, b) => area[b] - area[a]);
      side.push(...up.slice(1));
      cells.push(up[0]);
    }
    cells.reverse();
    if (cells.length * cell < S * (into ? 0.14 : 0.24)) continue;
    // a smooth line down the bed, swinging from side to side where the ground is flat
    let line = cells.filter((_, i) => i % Math.max(1, Math.round(3 / cell)) === 0 || i === cells.length - 1).map((k): [number, number] => [g.x(k), g.z(k)]);
    line = ironed(line, Math.round(8 + widthOf(area[end], 1) * 5), g, h);
    const size = (i: number, n: number) => area[cells[Math.min(cells.length - 1, Math.floor((i / Math.max(1, n - 1)) * cells.length))]];
    line = swing(g, h, line, (i) => widthOf(size(i, line.length), 1.3 * Math.max(1, cell / 0.6)), N, plan);
    line = skirt(line, kept, 1.5 + widthOf(area[end], 1.3) * 0.6, plan);
    line = curveThrough(line, Math.max(0.5, cell * 0.8));
    const main = area[end] >= inflow && inflow > 0, r: River = { path: [], area: area[end], dry: wetness < 0.3 && !main };
    let level = Infinity;
    line.forEach(([x, z], i) => {
      const a = size(i, line.length), w = widthOf(a, 1.3 * Math.max(1, cell / 0.6)) * (1 + 0.22 * N.noise(i * cell * 0.09, q * 7.3)), dep = depthOf(w), k = g.near(x, z);
      level = Math.min(level, still[k] > DRY / 2 ? still[k] : g.at(h, x, z) - 0.16 - 0.3 * dep);
      if (!into && outlet(end) && plan.land !== 'canyon' && (plan.land === 'coast' || plan.land === 'island')) level = Math.max(level, 0);
      r.path.push([x, z, w / 2, level, dep]);
    });
    const n = r.path.length, was = r.path.map((p) => p[3]), reach = Math.round(5 / cell);
    // even out its fall (the mean of a falling line still falls), and bring it down to the river it joins
    for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let o = -reach; o <= reach; o++) { s += was[clamp(i + o, 0, n - 1)]; c++; } r.path[i][3] = s / c; }
    if (into) {
      const [x, z] = r.path[n - 1], m = into.path.reduce((b, p) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? p : b), into.path[0]), last = Math.min(n, Math.round(16 / cell));
      for (let i = 0; i < n; i++) r.path[i][3] = Math.max(r.path[i][3], m[3]);
      for (let i = n - last; i < n; i++) r.path[i][3] = lerp(r.path[i][3], m[3], smoothstep(n - last, n - 1, i));
      for (let i = 1; i < n; i++) r.path[i][3] = Math.min(r.path[i][3], r.path[i - 1][3]);
      const far = Math.hypot(m[0] - x, m[1] - z), end = r.path[n - 1];
      for (let q = 1; q <= Math.ceil(far / 0.5); q++) { const t = Math.min(1, (q * 0.5) / far); r.path.push([lerp(x, m[0], t), lerp(z, m[1], t), end[2], m[3], end[4]]); }
    }
    rivers.push(r);
    side.sort((a, b) => area[b] - area[a]);
    for (const o of side.slice(0, 5)) roots.push({ k: o, into: r });
  }
  return rivers;
}

/** a line with its corners rounded off, its ends kept; over a land, it stays off the slopes beside its valley */
function ironed(line: [number, number][], times: number, g?: Grid, h?: Float32Array) {
  const floor = g && h ? line.map((p) => g.at(h, p[0], p[1])) : null;
  for (let t = 0; t < times; t++) line = line.map((p, i): [number, number] => {
    if (i === 0 || i === line.length - 1) return p;
    const x = (line[i - 1][0] + 2 * p[0] + line[i + 1][0]) / 4, z = (line[i - 1][1] + 2 * p[1] + line[i + 1][1]) / 4;
    const climb = floor ? g!.at(h!, x, z) - floor[i] : 0, stay = climb > 0.9 ? 0.85 : climb > 0.4 ? 0.4 : 0;
    return [lerp(x, p[0], stay), lerp(z, p[1], stay)];
  });
  return line;
}

/** meanders: a river on flat ground swings, about eleven widths from bend to bend, as far as its valley lets it */
function swing(g: Grid, h: Float32Array, line: [number, number][], width: (i: number) => number, N: Noise2D, plan: RegionPlan): [number, number][] {
  if (line.length < 5) return line;
  let phase = N.noise(line[0][0], line[0][1]) * 3;
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = cum[cum.length - 1], least = plan.land === 'canyon' ? 0.4 : 1;
  const out = line.map((p, i): [number, number] => {
    const w = width(i), a = line[Math.max(0, i - 2)], b = line[Math.min(line.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    if (i > 0) phase += ((cum[i] - cum[i - 1]) / Math.max(9, w * 11)) * Math.PI * 2 * (1 + 0.45 * N.noise(cum[i] / 60, 3.3));
    // the valley's own sides say how far it may go
    let room = 0;
    for (const s of [6, 12, 20]) { const o = Math.max(g.at(h, p[0] + nx * s, p[1] + nz * s), g.at(h, p[0] - nx * s, p[1] - nz * s)) - g.at(h, p[0], p[1]); if (o < 1.3 + s * 0.03) room = s; else break; }
    const ends = smoothstep(0, 18, Math.min(cum[i], total - cum[i])), far = Math.min(w * 2.6 * least, room) * ends * (0.75 + 0.5 * N.noise(cum[i] / 45, 9.1));
    const s = far * (Math.sin(phase) + 0.18 * Math.sin(phase * 2 + 1));
    return [clamp(p[0] + nx * s, -g.width / 2, g.width / 2), clamp(p[1] + nz * s, -g.depth / 2, g.depth / 2)];
  });
  return ironed(out, 2);
}

/** cuts a river's bed, shapes its banks and lays down the flat ground beside it; it leaves the beds of larger rivers alone */
function carve(plan: RegionPlan, g: Grid, h: Float32Array, levels: Float32Array, keep: Uint8Array, beds: Uint8Array, shores: Float32Array, r: River) {
  // (a larger river may have laid its plain where this one runs: its water keeps below the ground it crosses now)
  const n = r.path.length, foot = r.path[n - 1][3];
  let run = Infinity;
  for (const p of r.path) { const k = g.near(p[0], p[1]); if (!beds[k] && keep[k] !== 2) run = Math.min(run, Math.max(foot, h[k] - 0.14 - 0.25 * p[4])); p[3] = Math.min(p[3], run); }
  const soft = { valley: 1, hills: 0.8, plains: 1, wetland: 1, coast: 0.7, island: 0.4, mountains: 0.55, dunes: 0.6, canyon: 0.32 }[plan.land];
  const near = new Float32Array(g.n).fill(Infinity), at = new Int32Array(g.n), touched: number[] = [];
  r.path.forEach(([x, z, hw], i) => {
    if (i % 2 && i < r.path.length - 1) return;
    g.each(x, z, hw + 3 + hw * 7 * soft + 4, (k, d) => { const q = d - hw; if (q < near[k]) { if (near[k] === Infinity) touched.push(k); near[k] = q; at[k] = i; } });
  });
  const steep = plan.land === 'canyon' ? 1.6 : plan.land === 'mountains' ? 0.85 : 0.5;
  for (const k of touched) {
    if (beds[k]) continue;
    const [, , hw, lvl, dep] = r.path[at[k]], q = near[k], lake = keep[k] === 2;
    if (q < 0) {
      beds[k] = 1;
      const t = clamp(1 + q / hw, 0, 1), bed = lvl - (r.dry ? 0.25 : 1) * dep * Math.pow(1 - t * t, 0.6);
      h[k] = lake ? Math.min(h[k], bed) : bed;
    } else if (!lake) {
      // the plain it floods, then the bank: no steeper than its soil can stand, and never lower than the water
      const plain = 2 + hw * 7 * soft, t = smoothstep(plain, 0, q), flat = lvl + 0.28 + 0.1 * dep + q * 0.03, was = h[k];
      if (h[k] > flat) h[k] = lerp(h[k], flat, t * soft * 0.94);
      h[k] = Math.min(h[k], lvl + 0.16 + q * steep + Math.max(0, q - 4) * steep);
      h[k] = Math.max(h[k], lvl + (r.dry ? 0 : 0.14 * smoothstep(0, 0.6, q)), Math.min(was, shores[k]));
    }
    if (!r.dry && q < g.cell * 2.6 && !lake && (q < 0 || levels[k] < DRY / 2)) levels[k] = lvl;
  }
}

/** a marsh: water stands at one level all over it, in pools and channels between low islands */
function marshland(plan: RegionPlan, g: Grid, shape: Shape, N: Noise2D): Waters {
  const { h, course, others } = shape, sorted = Float32Array.from(h).sort(), level = sorted[Math.floor(sorted.length * lerp(0.3, 0.58, plan.lakes))], S = Math.min(plan.width, plan.depth), rivers: River[] = [];
  for (let k = 0; k < g.n; k++) {
    // islands stand up from the water with a short bank; pools shelve
    const v = h[k] - level + 0.35 * N.fbm(g.x(k) / (S * 0.05), g.z(k) / (S * 0.05), 3);
    h[k] = v > 0 ? 0.12 + v * 0.85 : Math.max(-1.6, v * 1.1);
  }
  for (const m of plan.marks) if (m.kind === 'lake') g.each(m.x, m.z, m.r, (k, d) => { h[k] = Math.min(h[k], -(m.h ?? 1.8) * Math.pow(1 - (d / m.r) ** 2, 0.7)); });
  for (const p of freeGround(plan)) { const out = p.r * 1.3 + 6; g.each(p.x, p.z, out, (k, d) => { h[k] = lerp(h[k], 0.7, smoothstep(out, p.r * 1.15, d)); }); }
  for (const way of course ? [course, ...others] : others) {
    const w = [0, 4, 9, 18][plan.river] * Math.sqrt(S / 256) * (way === course ? 1 : 0.55), dep = depthOf(w) + 0.5, line = curveThrough(skirt(swing(g, new Float32Array(g.n), way.filter((_, i) => i % 2 === 0 || i === way.length - 1), () => w, N, plan), freeGround(plan), w / 2 + 3, plan), 1);
    const r: River = { path: line.map(([x, z]) => [x, z, w / 2, 0, dep]), area: 1e6, dry: false };
    for (const [x, z] of line) g.each(x, z, w / 2 + 2, (k, d) => { const t = clamp(d / (w / 2), 0, 1); h[k] = Math.min(h[k], d < w / 2 ? -dep * Math.pow(1 - t * t, 0.6) - 0.1 : 0.2 + (d - w / 2) * 0.4); });
    rivers.push(r);
  }
  const deep: Lake[] = plan.marks.filter((m): m is AreaMark => m.kind === 'lake').map((m) => ({ x: m.x, z: m.z, r: m.r, level: 0, area: Math.PI * m.r * m.r }));
  return finish(plan, g, h, null, 0, rivers, deep, null, new Float32Array(g.n).fill(g.cell * g.cell));
}
