import { clamp, lerp, rng } from '../core/math.ts';
import type { WayDoc } from '../core/types.ts';

/** something on wheels that could go along a way: where it stands and which way it faces, how far it reaches before and behind its middle and to its side (m), how fast it goes (m/s) */
export interface Rider { id: string; x: number; z: number; turn: number; front: number; back: number; half: number; speed: number; /** it runs on rails */ rail?: boolean }
/** where it is now: its middle, the way it faces, how it tips along the slope (above 0: its front is up), its speed (below 0: backwards), and whether it has left the land for a while */
export interface Ride { x: number; y: number; z: number; turn: number; pitch: number; speed: number; away: boolean }
/** whether a round spot is free of anybody who walks there */
export type Clear = (x: number, z: number, r: number) => boolean;

/** how far from the middle of a road a car keeps: on its own side, with its wheels on the road (its mirrors may reach over the verge) */
export const laneOf = (width: number, half: number) => Math.max(0, Math.min(width * 0.3, width / 2 - half + 0.2));

/** whether a vehicle at a place stands on a way of its kind, which it would go along by itself */
export const onWay = (ways: readonly WayDoc[] | undefined, x: number, z: number, rail = false) => !!ways?.some((w) => (w.kind === 'rail') === rail && w.path.some((p) => Math.hypot(p[0] - x, p[1] - z) < (rail ? 1.1 : w.width / 2 + 0.4)));

/** how high a train's wheels stand over the bed of its railway */
export const RAIL_TOP = 0.367;

/** a way as something goes along it: by the metre, and straight on beyond its ends */
class Line {
  readonly length: number;
  /** whether it leads over the border of the land at its beginning and at its end */
  readonly open: [boolean, boolean];
  private s: Float64Array;
  /** how fast its bends may be taken (m/s), for each of its points */
  private calm: Float32Array;
  constructor(readonly way: WayDoc, width: number, depth: number, private readonly ground: (x: number, z: number) => number) {
    const P = way.path, n = P.length, rail = way.kind === 'rail';
    this.s = new Float64Array(n); this.calm = new Float32Array(n);
    for (let i = 1; i < n; i++) this.s[i] = this.s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    this.length = this.s[n - 1];
    const rim = (p: WayDoc['path'][number]) => Math.min(width / 2 - Math.abs(p[0]), depth / 2 - Math.abs(p[1])) < 4;
    this.open = [rim(P[0]), rim(P[n - 1])];
    for (let i = 0; i < n; i++) {
      const k = rail ? 9 : 4, a = P[Math.max(0, i - k)], b = P[i], c = P[Math.min(n - 1, i + k)], u = Math.atan2(b[0] - a[0], b[1] - a[1]), v = Math.atan2(c[0] - b[0], c[1] - b[1]);
      const bend = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) / Math.max(0.5, (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2);
      this.calm[i] = i < k || i > n - 1 - k ? 99 : Math.max(1.6, Math.sqrt((rail ? 1.5 : 1.8) / Math.max(1e-4, bend)));
    }
  }
  private height([x, z, y]: WayDoc['path'][number]) { return y ?? this.ground(x, z); }
  /** the last of its points at or before a place on it */
  private index(s: number) {
    const S = this.s, last = S.length - 2;
    let i = clamp(Math.floor((s / this.length) * (last + 1)), 0, last);
    while (i > 0 && S[i] > s) i--;
    while (i < last && S[i + 1] <= s) i++;
    return i;
  }
  /** a point of it, `aside` metres to the right of its direction; beyond its ends it goes straight on */
  at(s: number, aside = 0): [number, number, number] {
    const P = this.way.path, i = this.index(s), a = P[i], b = P[i + 1], l = this.s[i + 1] - this.s[i] || 1, t = (s - this.s[i]) / l, far = t < 0 || t > 1;
    // (its last points, which are laid to the border, can lie a hair apart)
    const [p, q] = far ? (s < 0 ? [P[0], P[Math.min(3, P.length - 1)]] : [P[Math.max(0, P.length - 4)], P[P.length - 1]]) : [a, b], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / d, uz = (q[1] - p[1]) / d;
    const on = far ? (s < 0 ? s : d + s - this.length) : t * l, along = far ? 0 : t;
    return [p[0] + ux * on - uz * aside, far ? this.height(s < 0 ? P[0] : P[P.length - 1]) : lerp(this.height(a), this.height(b), along), p[1] + uz * on + ux * aside];
  }
  /** how fast something may be at a place, so that it can slow down for the bends within `ahead` metres on */
  pace(s: number, dir: number, ahead: number, brake: number) {
    let v = 99;
    for (let d = 0; d <= ahead; d += 2) { const q = s + dir * d; if (q >= 0 && q <= this.length) v = Math.min(v, Math.sqrt(this.calm[this.index(q)] ** 2 + 2 * brake * d)); }
    return v;
  }
  /** the place on it nearest to a point: how far along, how far to the right of its direction, and which way it goes there */
  nearest(x: number, z: number) {
    const P = this.way.path;
    let best = { s: 0, aside: Infinity, turn: 0 }, least = Infinity;
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], [bx, bz] = P[i], l = this.s[i] - this.s[i - 1];
      if (l < 1e-4) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l, t = clamp((x - ax) * ux + (z - az) * uz, 0, l), d = Math.hypot(x - ax - ux * t, z - az - uz * t);
      if (d < least) { least = d; best = { s: this.s[i - 1] + t, aside: -(x - ax) * uz + (z - az) * ux, turn: Math.atan2(ux, uz) }; }
    }
    return { ...best, d: least };
  }
  /** where another one crosses it: how far along this one and along the other */
  crossed(other: Line): [number, number][] {
    const P = this.way.path, Q = other.way.path, out: [number, number][] = [];
    for (let i = 1; i < P.length; i++) for (let j = 1; j < Q.length; j++) {
      const [ax, az] = P[i - 1], [cx, cz] = Q[j - 1];
      if (Math.abs(ax - cx) > 4 || Math.abs(az - cz) > 4) continue;
      const rx = P[i][0] - ax, rz = P[i][1] - az, qx = Q[j][0] - cx, qz = Q[j][1] - cz, k = rx * qz - rz * qx;
      if (Math.abs(k) < 1e-9) continue;
      const t = ((cx - ax) * qz - (cz - az) * qx) / k, u = ((cx - ax) * rz - (cz - az) * rx) / k;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push([lerp(this.s[i - 1], this.s[i], t), lerp(other.s[j - 1], other.s[j], u)]);
    }
    return out;
  }
}

/** the trains of one railway, which go as one: how far they are from where they stand, and where they are going */
interface Train { line: Line; top: number; cars: { rider: Rider; s: number; dir: 1 | -1 }[]; from: number; to: number; shift: number; v: number; dir: 1 | -1; wait: number; home: boolean; /** how far before it the track is free */ room: number }
interface Car { rider: Rider; line: Line; dir: 1 | -1; /** how far it has come in its direction */ u: number; aside: number; v: number; wait: number; held: number; /** how far before it the road is free of whoever walks there */ room: number }

/**
 * Trains and cars that go along the ways of a land by themselves. A train leaves the place where it stands, goes over the
 * border, comes back after a while, stops at its place again and leaves the other way. Cars keep to their side of a road
 * that crosses the land, slow down for its bends and for who walks there, keep their distance, and wait at a railway while
 * the train comes; past the border they come back at the other end. `at` tells where each of them is (world/Transit.ts draws
 * them there).
 */
export class Traffic {
  private lines: Line[];
  private crossings: { road: Line; rail: Line; s: number; on: number }[] = [];
  private trains: Train[] = [];
  private cars: Car[] = [];
  private rides = new Map<string, Ride>();
  private R = rng(7);
  private looked = 0;

  constructor(ways: readonly WayDoc[], width: number, depth: number, ground: (x: number, z: number) => number = () => 0) {
    this.lines = ways.filter((w) => w.path.length > 20).map((w) => new Line(w, width, depth, ground));
    for (const road of this.lines) if (road.way.kind === 'road') for (const rail of this.lines) if (rail.way.kind === 'rail') for (const [s, on] of road.crossed(rail)) this.crossings.push({ road, rail, s, on });
  }

  /**
   * Tells it what stands there. Whatever stands on a way of its kind goes along it from now on; of the others `at` knows
   * nothing. Who is on the way already, and has the same place as before, goes on from where it is.
   */
  set(riders: readonly Rider[]) {
    const { trains, cars } = this, same = (a: Rider, b: Rider) => a.id === b.id && a.x === b.x && a.z === b.z && a.turn === b.turn;
    this.trains = []; this.cars = []; this.rides.clear();
    // (with nobody there it all begins again)
    if (!riders.length) { this.R = rng(7); this.looked = 0; }
    for (const r of riders) {
      let best: { line: Line; s: number; aside: number; dir: 1 | -1 } | null = null, least = Infinity;
      for (const line of this.lines) {
        const { way, open } = line;
        if ((way.kind === 'rail') !== !!r.rail || (!r.rail && !(open[0] && open[1]))) continue;
        const { s, aside, turn, d } = line.nearest(r.x, r.z), along = Math.cos(r.turn - turn);
        if (d > (r.rail ? 1 : way.width / 2 + 0.5) || Math.abs(along) < 0.7 || d >= least) continue;
        least = d; best = { line, s, aside, dir: along > 0 ? 1 : -1 };
      }
      if (!best) continue;
      const { line, s, aside, dir } = best;
      if (!r.rail) { const was = cars.find((o) => o.line === line && same(o.rider, r)); this.cars.push(was ? { ...was, rider: r } : { rider: r, line, dir, u: dir > 0 ? s : line.length - s, aside: aside * dir, v: 0, wait: 0, held: 0, room: 99 }); continue; }
      let t = this.trains.find((o) => o.line === line);
      if (!t) { t = { line, top: Infinity, cars: [], from: Infinity, to: -Infinity, shift: 0, v: 0, dir: this.R() < 0.5 ? 1 : -1, wait: 7, home: true, room: 99 }; this.trains.push(t); }
      t.cars.push({ rider: r, s, dir });
      t.top = Math.min(t.top, r.speed);
      t.from = Math.min(t.from, s - (dir > 0 ? r.back : r.front)); t.to = Math.max(t.to, s + (dir > 0 ? r.front : r.back));
    }
    for (const t of this.trains) {
      const was = trains.find((o) => o.line === t.line && o.cars.length === t.cars.length && o.cars.every((c, i) => same(c.rider, t.cars[i].rider)));
      if (was) Object.assign(t, { shift: was.shift, v: was.v, dir: was.dir, wait: was.wait, home: was.home, room: was.room });
    }
    this.tell();
  }

  /** whether anything goes along a way here */
  get busy() { return this.trains.length + this.cars.length > 0; }
  /** where something is, if it goes along a way */
  at(id: string): Readonly<Ride> | undefined { return this.rides.get(id); }
  get ids() { return this.rides.keys(); }

  /** a moment goes by */
  step(dt: number, clear: Clear = () => true) {
    dt = Math.min(dt, 0.25);
    const look = (this.looked += dt) > 0.2;
    if (look) this.looked = 0;
    for (const t of this.trains) this.run(t, dt, look ? clear : null);
    for (const c of this.cars) this.drive(c, dt, look ? clear : null);
    this.tell();
  }

  private run(t: Train, dt: number, clear: Clear | null) {
    const { line, dir } = t, gone = !t.home && line.open[dir > 0 ? 0 : 1];
    if (t.wait > 0) {
      if ((t.wait -= dt) > 0) return;
      // (it comes back as fast as it left)
      if (gone) t.v = t.top * 0.8;
    }
    const end = dir > 0 ? line.open[1] : line.open[0];
    // (where the line ends on the land it stops before its end)
    const out = t.home || line.way.passes, goal = out ? (dir > 0 ? (end ? line.length - t.from + 4 : line.length - t.to - 2) : end ? -t.to - 4 : 2 - t.from) : 0, left = (goal - t.shift) * dir;
    const nose = (dir > 0 ? t.to : t.from) + t.shift;
    let want = Math.min(t.top, line.pace(nose - dir * (t.to - t.from), dir, t.to - t.from + 40, 0.7), out && end ? Infinity : Math.sqrt(2 * 0.7 * Math.max(0, left)) + 0.05);
    if (clear) { t.room = 99; for (let d = 1; d < 30; d += 4) { const s = nose + dir * d; if (s < 0 || s > line.length) break; const [x, , z] = line.at(s); if (!clear(x, z, 2.1)) { t.room = d; break; } } }
    if (t.room < 99) want = Math.min(want, Math.sqrt(2 * 1.6 * Math.max(0, t.room - 4)));
    t.v += clamp(want - t.v, -2 * dt, 0.55 * dt);
    t.shift += dir * Math.min(t.v * dt, Math.max(0, left));
    if (left > 0.06) return;
    // it has arrived: away over the border, from where it comes back, or at its place, from where it goes on
    t.shift = goal; t.v = 0;
    if (out) { t.home = false; t.dir = -dir as 1 | -1; t.wait = 9 + this.R() * 14; } else { t.home = true; t.wait = 11 + this.R() * 5; }
  }

  private drive(c: Car, dt: number, clear: Clear | null) {
    const { line, rider, dir } = c, L = line.length, queue = this.cars.filter((o) => o !== c && o.line === line && o.dir === dir && o.wait <= 0);
    if (c.wait > 0) {
      // another one comes in where it left, once the road is free there
      if ((c.wait -= dt) > 0) return;
      if (queue.some((o) => o.u - o.rider.back < 9)) { c.wait = 1; return; }
      c.u = -rider.front - 3; c.v = rider.speed * 0.8; c.aside = (line.way.left ? -1 : 1) * laneOf(line.way.width, rider.half);
    }
    const nose = c.u + rider.front, s = (u: number) => (dir > 0 ? u : L - u);
    let want = Math.min(rider.speed, line.pace(s(c.u), dir, 24, 1.4));
    const stop = (room: number) => { want = Math.min(want, room <= 0 ? 0 : Math.sqrt(2 * 1.8 * room)); };
    for (const o of queue) { const gap = o.u - o.rider.back - nose; if (o.u > c.u && gap < 40) stop(gap - 2.2 - Math.min(o.v, c.v) * 0.5); }
    for (const x of this.crossings) {
      if (x.road !== line) continue;
      const at = dir > 0 ? x.s : L - x.s, room = at - 4.4 - nose;
      if (room < -1.2 || room > 30) continue;
      const comes = this.trains.some((t) => { if (t.line !== x.rail) return false; const a = t.from + t.shift, b = t.to + t.shift, d = x.on > b ? x.on - b : x.on < a ? x.on - a : 0; return Math.abs(d) < 4 || (t.wait < 5 && d * t.dir > 0 && Math.abs(d) < Math.max(14, 9 * (t.wait > 0 && !t.home ? t.top * 0.8 : t.v))); });
      // (nor does it drive on if it could not clear the rails)
      const full = queue.some((o) => o.u > c.u && o.v < 1.5 && o.u - o.rider.back < at + 4.4 + rider.front + rider.back);
      if (comes || full) stop(room);
    }
    if (clear) { c.room = 99; for (let d = 1; d < 5 + c.v * c.v / 4; d += 2) { const q = s(nose + d); if (q < 0 || q > L) break; const [x, , z] = line.at(q, c.aside * dir); if (!clear(x, z, rider.half + 0.35)) { c.room = d; break; } } }
    // for whoever stands on the road it waits a good while, then goes on at a crawl
    if (c.room > 90) c.held = Math.max(0, c.held - dt * 3); else if (c.v > 0.1 || (c.held += dt) < 12) stop(c.room - 2); else want = Math.min(want, 0.5);
    c.v = Math.max(0, c.v + clamp(want - c.v, -3.2 * dt, 1.3 * dt));
    c.u += c.v * dt;
    const own = (line.way.left ? -1 : 1) * laneOf(line.way.width, rider.half);
    c.aside += clamp(own - c.aside, -0.12 * c.v * dt, 0.12 * c.v * dt);
    if (c.u - rider.back > L + 3) c.wait = 3 + this.R() * 16;
  }

  /** puts down where everything is */
  private tell() {
    const put = (r: Rider, line: Line, s: number, dir: number, aside: number, speed: number, lift: number, away: boolean) => {
      // it stands on its wheels, which are some way in from its ends
      const f = r.front * 0.66, b = r.back * 0.66, p = line.at(s + dir * f, aside * dir), q = line.at(s - dir * b, aside * dir), k = b / (f + b), flat = Math.hypot(p[0] - q[0], p[2] - q[2]) || 1;
      this.rides.set(r.id, { x: lerp(q[0], p[0], k), y: lerp(q[1], p[1], k) + lift, z: lerp(q[2], p[2], k), turn: Math.atan2(p[0] - q[0], p[2] - q[2]), pitch: Math.atan2(p[1] - q[1], flat), speed, away });
    };
    for (const t of this.trains) for (const c of t.cars) put(c.rider, t.line, c.s + t.shift, c.dir, 0, t.v * t.dir * c.dir, RAIL_TOP, !t.home && t.wait > 0 && t.line.open[t.dir > 0 ? 0 : 1]);
    for (const c of this.cars) put(c.rider, c.line, c.dir > 0 ? (c.wait > 0 ? -60 : c.u) : c.line.length - (c.wait > 0 ? -60 : c.u), c.dir, c.aside, c.v, 0, c.wait > 0);
  }
}
