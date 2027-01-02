import type { LandHost } from './host.ts';
import { getDef } from '../assets/catalog.ts';
import { BIOME_BY_ID } from '../biomes/templates.ts';
import { GARDENS, GARDEN_BY_ID, gardenFor } from '../biomes/gardens.ts';
import { areaField, boxOvalSd, rampOf, type AreaField, type AreaRect } from '../land/areaShape.ts';
import { GROUND_INDEX, GROUND_TYPES } from '../land/groundTypes.ts';
import { groundNamed, materialOf } from '../land/ownGround.ts';
import { findMaterials } from '../materials/find.mjs';
import {
  AREA_BY_ID, AREA_KINDS, GROUND_STYLES, STAMPS, STYLE_BY_ID, applyStamp, areaMask, autoPaint, depthOver, generateArea, repaintArea, type AreaKind,
} from '../land/landforms.ts';
import { MIN_HEIGHT, type Terrain } from '../land/Terrain.ts';
import { Noise2D, clamp, lerp, smoothstep } from '../core/math.ts';
import { plantable } from './Gardener.ts';

export type Point = [x: number, z: number];

/**
 * The part of the land that an edit is for, in metres from the middle of the land (x to the right, z to the front):
 * round a point, along a line through several (`radius` to each side), a box or an oval between two corners, or, with
 * nothing given, all of it. What reaches the edge of the land goes on over it.
 */
export interface Where {
  at?: Point;
  path?: Point[];
  radius?: number;
  box?: [x0: number, z0: number, x1: number, z1: number];
  oval?: [x0: number, z0: number, x1: number, z1: number];
}

/** One change of a land, told in words and numbers. Lengths and heights are in metres, turns in degrees. */
export type LandEdit =
  /** a landform (STAMPS) of a radius and a height */
  | { do: 'stamp'; form: string; at: Point; radius?: number; height?: number; turn?: number }
  /** a whole landscape (AREA_KINDS): `relief` is how high it gets, `rough` 0 … 1 how rugged; `style` paints it as another habitat is; `plants` grows what belongs there */
  | ({ do: 'area'; form: string; relief?: number; rough?: number; style?: string; plants?: 'none' | 'some' | 'lots'; seed?: number } & Where)
  | ({ do: 'raise' | 'lower' | 'roughen'; by?: number } & Where)
  /**
   * the height it is brought to, with slopes round it that one can walk up. Left out: the mean of what is there, and
   * along a path a way that goes up and down with the land and is level from side to side; water in it keeps its bed
   */
  | ({ do: 'flatten'; height?: number } & Where)
  /** `by`: how wide the bumps are that go */
  | ({ do: 'smooth'; by?: number } & Where)
  /** one kind of ground (GROUND_TYPES) or any material of the library by its id, or the kinds that suit the shape of the land as in a habitat (GROUND_STYLES; left out: this one) */
  | ({ do: 'paint'; ground?: string; style?: string } & Where)
  /** what grows `here`, a garden, another habitat's plants or one kind of plant; one kind at points without a radius: one at each */
  | ({ do: 'plant'; what?: string; thick?: number; size?: number; seed?: number } & Where)
  /** takes out what is planted, or one kind of it */
  | ({ do: 'clear'; what?: string } & Where)
  /** the water's level (null: the land is dry) */
  | { do: 'water'; level: number | null }
  /** puts the land under a sea */
  | { do: 'flood' };

/** What came of an edit: in words, and how many plants it was about. */
export interface EditReport { do: LandEdit['do']; said: string; plants?: number }

interface Spot {
  /** how far a point is from its outline: negative inside */
  sd(x: number, z: number): number;
  rect: AreaRect;
  /** half its width */
  half: number;
  points?: Point[];
  oval?: boolean;
  all?: boolean;
}

/** how far a place is off the line through some points, and how far along it the nearest of its points lies */
function near(points: Point[], x: number, z: number) {
  let off = Math.hypot(x - points[0][0], z - points[0][1]), along = 0;
  for (let i = 1, before = 0; i < points.length; i++) {
    const [ax, az] = points[i - 1], dx = points[i][0] - ax, dz = points[i][1] - az, long = Math.hypot(dx, dz), k = clamp(((x - ax) * dx + (z - az) * dz) / (long * long || 1), 0, 1);
    const d = Math.hypot(x - ax - dx * k, z - az - dz * k);
    if (d < off) { off = d; along = before + long * k; }
    before += long;
  }
  return { off, along };
}

/**
 * A way over the land along a line: how high it is every `step` metres, which is as the land goes, with the bumps
 * taken out (about `even` metres wide) and from bank to bank over water; `over` has the places where it reaches water
 * and leaves it.
 */
function wayAlong(t: Terrain, points: Point[], even: number) {
  const parts = points.slice(1).map((to, i) => ({ from: points[i], to, long: Math.hypot(to[0] - points[i][0], to[1] - points[i][1]) })), whole = parts.reduce((sum, p) => sum + p.long, 0);
  const n = Math.max(2, Math.ceil(whole / 0.5) + 1), step = whole / (n - 1) || 1, at: Point[] = [], over: [Point, Point][] = [];
  for (let i = 0, k = 0, before = 0; i < n; i++) {
    while (k < parts.length - 1 && i * step > before + parts[k].long) before += parts[k++].long;
    const { from, to, long } = parts[k], f = long ? (i * step - before) / long : 0;
    at.push([lerp(from[0], to[0], f), lerp(from[1], to[1], f)]);
  }
  let ys = at.map(([x, z]) => t.heightAt(x, z));
  for (let i = 0; i < n; i++) {
    if (!t.isUnderwater(...at[i])) continue;
    let end = i;
    while (end < n && t.isUnderwater(...at[end])) end++;
    const a = Math.max(0, i - 1), b = Math.min(n - 1, end), [ya, yb] = [i ? ys[a] : ys[b], end < n ? ys[b] : ys[a]];
    for (let k = i; k < end; k++) ys[k] = lerp(ya, yb, (k - a) / (b - a || 1));
    over.push([at[a], at[b]]);
    i = end;
  }
  // (each pass spreads a point by 0.7 of a step)
  for (let pass = Math.round(2 * (even / step) ** 2); pass > 0; pass--) ys = ys.map((y, i) => (ys[Math.max(0, i - 1)] + 2 * y + ys[Math.min(n - 1, i + 1)]) / 4);
  return { ys, step, over };
}

function spotOf(t: Terrain, { at, path, radius = 4, box, oval }: Where): Spot {
  const points = path ?? (at && [at]), corners = box ?? oval, w = t.width / 2, d = t.depth / 2;
  if (points) {
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
    return { sd: (x, z) => near(points, x, z).off - radius, rect: { minX: Math.min(...xs) - radius, maxX: Math.max(...xs) + radius, minZ: Math.min(...zs) - radius, maxZ: Math.max(...zs) + radius }, half: radius, points };
  }
  if (!corners) return { sd: () => -1e3, rect: { minX: -w - 6, maxX: w + 6, minZ: -d - 6, maxZ: d + 6 }, half: Math.min(w, d), all: true };
  // (its edge is soft, so the edge of the land must lie well inside of what reaches that)
  const over = (v: number, end: number) => (Math.abs(v) > end - 0.5 ? Math.sign(v) * (Math.max(Math.abs(v), end) + Math.max(2, end * 0.3)) : v), [x0, z0, x1, z1] = corners;
  const rect = { minX: over(Math.min(x0, x1), w), maxX: over(Math.max(x0, x1), w), minZ: over(Math.min(z0, z1), d), maxZ: over(Math.max(z0, z1), d) };
  return { sd: (x, z) => boxOvalSd(!!oval, rect, x, z), rect, half: Math.min(Math.abs(x1 - x0), Math.abs(z1 - z0)) / 2, oval: !!oval };
}

/** a spot as the landform generators take it */
function fieldOf(t: Terrain, s: Spot): AreaField {
  let field: AreaField | null;
  if (!s.points) field = areaField(t, { kind: s.oval ? 'oval' : 'box', rect: s.rect });
  else {
    const ramp = rampOf(t), cover = new Uint8Array(t.nx * t.nz);
    for (let k = 0; k < cover.length; k++) cover[k] = 255 * clamp(0.5 - s.sd(t.xOf(k % t.nx), t.zOf(Math.floor(k / t.nx))) / ramp, 0, 1);
    field = areaField(t, { kind: 'free', rect: s.rect, cover });
  }
  if (!field) throw new Error('that part is not on the land');
  return field;
}

function each(t: Terrain, { rect }: Spot, margin: number, fn: (k: number, x: number, z: number) => void) {
  const g = t.rectFor(rect.minX - margin, rect.minZ - margin, rect.maxX + margin, rect.maxZ + margin);
  for (let j = g.j0; j <= g.j1; j++) for (let i = g.i0; i <= g.i1; i++) fn(j * t.nx + i, t.xOf(i), t.zOf(j));
}

/** the id somebody meant, or an error that says which there are */
function known<T extends { id: string }>(list: readonly T[], id: string | undefined, what: string): T {
  const found = list.find((v) => v.id === id);
  if (!found) throw new Error(`there is no ${what} "${id}": there are ${list.map((v) => v.id).join(', ')}`);
  return found;
}

const m = (v: number) => `${+v.toFixed(2)} m`;

/** Checks one edit against the land and returns what carries it out. */
function plan(host: LandHost, t: Terrain, e: LandEdit, index: number): () => { said: string; plants?: number; wait?: Promise<unknown> } {
  const place = ('at' in e && e.at) || ('path' in e && e.path?.[0]) || [0, 0], seed = ('seed' in e && e.seed) || (Math.abs(Math.floor(place[0] * 13.7 + place[1] * 7.1)) % 9973) + index * 31 + 1;
  const { heights } = t, set = (k: number, y: number) => { heights[k] = clamp(y, MIN_HEIGHT, t.ceiling); };
  switch (e.do) {
    case 'stamp': {
      const form = known(STAMPS, e.form, 'landform'), usual = host.land.defaultsFor(form.id), radius = e.radius ?? usual.radius, height = clamp(e.height ?? usual.height, 0.1, form.maxHeight), [x, z] = e.at;
      if (!t.inBounds(x, z)) throw new Error(`[${x}, ${z}] is not on the land, which is ${m(t.width)} by ${m(t.depth)} round its middle`);
      return () => {
        applyStamp(t, { id: form.id, x, z, radius, height, angle: ((e.turn ?? 0) * Math.PI) / 180, paint: true, style: host.land.styleFor('biome'), seed });
        return { said: `${form.name} at ${x}, ${z}: radius ${m(radius)}, height ${m(height)}` };
      };
    }
    case 'area': {
      const def = known(AREA_KINDS, e.form, 'landscape'), kind = def.id as AreaKind;
      if (e.style !== undefined) known(GROUND_STYLES, e.style, 'style of ground');
      return () => {
        const field = fieldOf(t, spotOf(t, e)), feather = Math.min(2.5, field.depth), style = host.land.styleFor(e.style ?? 'auto', kind), height = e.relief ?? def.relief(field.depth * 2, depthOver(t));
        generateArea(t, { kind, field, feather, height, rough: e.rough ?? 0.5, style, seed, paint: true, keepGround: !e.style && !!AREA_BY_ID[kind].keep });
        if (e.plants && e.plants !== 'none') t.paintChanged(); // (they go by the ground)
        const grown = e.plants && e.plants !== 'none' ? host.garden.fill(gardenFor(style.id), { seed: seed * 977 + 3, amount: e.plants === 'lots' ? 1.25 : 0.5, rect: field.rect, within: areaMask({ field, feather, seed }) }) : undefined;
        return { said: `${def.name}, up to ${m(height)} of relief`, wait: grown };
      };
    }
    case 'raise': case 'lower': return () => {
      const s = spotOf(t, e), by = Math.abs(e.by ?? 1) * (e.do === 'raise' ? 1 : -1), soft = s.points ? s.half * 0.85 : Math.min(s.half * 0.85, 4);
      each(t, s, 0, (k, x, z) => set(k, heights[k] + by * smoothstep(0, -soft, s.sd(x, z))));
      return { said: `${e.do === 'raise' ? 'raised' : 'lowered'} by ${m(Math.abs(by))}` };
    };
    case 'roughen': return () => {
      const s = spotOf(t, e), by = e.by ?? 0.4, soft = Math.min(s.half * 0.85, 4), N = new Noise2D(seed * 13 + 5);
      each(t, s, 0, (k, x, z) => set(k, heights[k] + N.fbm(x * 0.8, z * 0.8, 3) * by * smoothstep(0, -soft, s.sd(x, z))));
      return { said: `roughened by about ${m(by)}` };
    };
    case 'flatten': return () => {
      const s = spotOf(t, e);
      let sum = 0, n = 0, off = 0;
      if (e.path && e.path.length > 1 && e.height === undefined) {
        const { path } = e, { ys, step, over } = wayAlong(t, path, 1 + s.half), last = ys.length - 1, bed = (k: number) => (t.levelOf(k) ?? -Infinity) > heights[k];
        const level = (x: number, z: number) => { const f = near(path, x, z).along / step, i = Math.min(last - 1, Math.floor(f)); return lerp(ys[i], ys[i + 1], f - i); };
        each(t, s, 1, (k, x, z) => { if (s.sd(x, z) < 1 && !bed(k)) off = Math.max(off, Math.abs(heights[k] - level(x, z))); });
        const slope = clamp(1.6 * off, 1, 12), steep = Math.max(...ys.map((y, i) => Math.abs(ys[Math.min(last, i + 1)] - y) / step));
        each(t, s, slope, (k, x, z) => { if (!bed(k)) set(k, lerp(heights[k], level(x, z), smoothstep(slope, 0, s.sd(x, z)))); });
        const crossed = over.map(([a, b]) => `between ${a.map((v) => +v.toFixed(1)).join(', ')} and ${b.map((v) => +v.toFixed(1)).join(', ')}`);
        return { said: `a way level from side to side, from ${m(ys[0])} to ${m(ys[last])}, at its steepest ${Math.round(steep * 100)} %${crossed.length ? `. It crosses water ${crossed.join(' and ')}, which stays as it is: a bridge belongs there` : ''}` };
      }
      each(t, s, 0, (k, x, z) => { if (s.sd(x, z) <= 0) { sum += heights[k]; n++; } });
      if (!n) throw new Error('that part is not on the land');
      const y = e.height ?? sum / n;
      each(t, s, 1, (k, x, z) => { if (s.sd(x, z) < 1) off = Math.max(off, Math.abs(heights[k] - y)); });
      const slope = clamp(1.6 * off, 1, 12);
      each(t, s, slope, (k, x, z) => set(k, lerp(heights[k], y, smoothstep(slope, 0, s.sd(x, z)))));
      return { said: `level at ${m(y)}, sloping over ${m(slope)} round it` };
    };
    case 'smooth': return () => {
      const s = spotOf(t, e), by = e.by ?? 1, soft = Math.min(s.half * 0.5, 2), { nx } = t, at: number[] = [], share: number[] = [], was = heights.slice();
      each(t, s, 0, (k, x, z) => { const w = smoothstep(0, -soft, s.sd(x, z)); if (w > 0) { at.push(k); share.push(w); } });
      // (so many passes over the nearest points spread each of them that wide)
      for (let pass = clamp(Math.round(1.5 * (by / t.dx) ** 2), 1, 80); pass; pass--) {
        was.set(heights);
        at.forEach((k, i) => {
          const x = k % nx, z = (k - x) / nx;
          let sum = 0, n = 0;
          for (let v = Math.max(0, z - 1); v <= Math.min(t.nz - 1, z + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(nx - 1, x + 1); u++) { sum += was[v * nx + u]; n++; }
          heights[k] = lerp(was[k], sum / n, share[i]);
        });
      }
      return { said: `smoothed bumps up to ${m(by)} wide` };
    };
    case 'paint': {
      if (e.ground !== undefined) {
        const ground = groundNamed(e.ground);
        if (!ground) {
          const near = findMaterials(e.ground, { limit: 6 }).map((m) => m.id);
          throw new Error(`there is no kind of ground and no material "${e.ground}": the kinds are ${GROUND_TYPES.filter((g) => !materialOf(g.id)).map((g) => g.id).join(', ')}; any material of the library can be ground too${near.length ? `, such as ${near.join(', ')}` : ''}`);
        }
        return () => {
          const s = spotOf(t, e), N = new Noise2D(seed * 7 + 3), ragged = Math.min(0.6, s.half * 0.2);
          each(t, s, 1, (k, x, z) => { if (s.sd(x, z) + N.noise(x * 2.1, z * 2.1) * ragged < 0) t.paint[k] = GROUND_INDEX[ground.id]; });
          return { said: `painted ${ground.name.toLowerCase()}` };
        };
      }
      if (e.style !== undefined) known(GROUND_STYLES, e.style, 'style of ground');
      return () => {
        const s = spotOf(t, e), style = e.style ? STYLE_BY_ID[e.style] : host.land.styleFor('biome');
        if (s.all) autoPaint(t, style, t.seed);
        else { const field = fieldOf(t, s); repaintArea(t, style, { field, feather: Math.min(2.5, field.depth), seed }); }
        return { said: `painted by its shape, as ${style.name.toLowerCase()}` };
      };
    }
    case 'plant': {
      const { what = 'here', thick, size } = e, kind = what.includes('/') ? getDef(what) : undefined;
      if (what.includes('/') ? !kind || !plantable(kind) : what !== 'here' && !GARDEN_BY_ID[what] && !BIOME_BY_ID[what]) {
        throw new Error(kind ? `${kind.name} does not grow in the ground: put it into the world as a thing of its own` : `nothing to plant is called "${what}": there is here (what lives in this habitat), one of ${[...GARDENS.map((g) => g.id), ...Object.keys(BIOME_BY_ID).filter((id) => id !== 'blank')].filter((id, i, all) => all.indexOf(id) === i).join(', ')}, or the library id of a plant or rock`);
      }
      return () => {
        const s = spotOf(t, e), soft = Math.min(s.half * 0.4, 1.5), { garden } = host;
        if (kind && s.points && e.radius === undefined) {
          const { n, wait, left } = garden.setAt(what, s.points, { size, seed });
          return { said: `planted ${n}${left.length ? ` of ${s.points.length}. At ${left[0].join(', ')}: ${garden.why({ x: left[0][0], z: left[0][1] }, what)}` : ''}`, plants: n, wait };
        }
        const { n, wait } = garden.sowIn(what, { thick, size, seed, rect: s.rect, within: (x, z) => smoothstep(0, -soft, s.sd(x, z)) });
        const mid = s.points?.[0] ?? [clamp((s.rect.minX + s.rect.maxX) / 2, -t.width / 2, t.width / 2), clamp((s.rect.minZ + s.rect.maxZ) / 2, -t.depth / 2, t.depth / 2)];
        return { said: n ? `planted ${n}` : `nothing planted. ${garden.why({ x: mid[0], z: mid[1] }, what)}`, plants: n, wait };
      };
    }
    case 'clear': {
      if (e.what !== undefined && !getDef(e.what)) throw new Error(`no kind of plant is called "${e.what}"`);
      return () => {
        const s = spotOf(t, e), { n, wait } = host.garden.clearIn((x, z) => s.sd(x, z) < 0, e.what);
        return { said: `took out ${n}`, plants: n, wait };
      };
    }
    case 'water': return () => {
      t.setWaterLevel(e.level, false);
      return { said: e.level === null ? 'dry' : `water at ${m(e.level)}` };
    };
    case 'flood': return () => {
      host.land.sink();
      return { said: `under a sea, whose level is ${m(t.waterLevel!)}` };
    };
    default: throw new Error(`there is no such edit: there are stamp, area, raise, lower, flatten, smooth, roughen, paint, plant, clear, water and flood`);
  }
}

/**
 * Carries out a list of edits in their order, as one step that can be undone: a landscape told as data, by a program,
 * a lesson or an AI. All of them are checked before the first is done. Resolves, once what was planted shows, to what
 * came of each; everything else is done before the first wait.
 */
export async function shapeLand(host: LandHost, edits: readonly LandEdit[]): Promise<EditReport[]> {
  const t = host.terrain;
  if (!t) throw new Error('This world has no land that can be shaped.');
  const steps = edits.map((e, i) => {
    try { return plan(host, t, e, i); } catch (err) { throw new Error(`Edit ${i + 1} (${e.do}): ${(err as Error).message}.`); }
  });
  if (!steps.length) return [];
  host.pushUndo();
  const level = t.waterLevel, waits: unknown[] = [];
  let painted = false;
  const reports = steps.map((step, i): EditReport => {
    try {
      // (what is planted goes by the ground that the edits before it painted)
      if (edits[i].do !== 'plant') painted ||= edits[i].do !== 'clear';
      else if (painted) { t.paintChanged(); painted = false; }
      const { wait, ...report } = step();
      waits.push(wait);
      return { do: edits[i].do, ...report };
    } catch (err) { return { do: edits[i].do, said: `not done: ${(err as Error).message}` }; }
  });
  if (edits.every((e) => e.do === 'plant' || e.do === 'clear')) { host.scenery.moved(); host.changed(); }
  else host.land.edited(null, level !== t.waterLevel || edits.some((e) => e.do === 'water' || e.do === 'flood'));
  const [one] = edits, brush = one.do === 'clear' ? 'plant' : one.do === 'flood' ? 'water' : one.do;
  host.emit(edits.length > 1 ? { type: 'land', tool: 'edits' } : { type: 'land', tool: brush, detail: 'form' in one ? one.form : undefined });
  await Promise.all(waits);
  return reports;
}
