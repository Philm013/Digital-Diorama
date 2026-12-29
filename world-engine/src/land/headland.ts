import { Noise2D, clamp, smoothstep } from '../core/math.ts';
import { GROUND_INDEX as G } from './groundTypes.ts';
import { boulders, type SeaPlan, type Spot } from './seafloor.ts';

/*
 * The headland of the weather coast: cliffs cut by coves on the side of the open sea, a beach that shelves away on the
 * sheltered side, ground levelled for a station, a cottage and a lighthouse, and the paths people have worn between
 * them. It is laid out in metres of its own, round a middle its shore lies 46 m from, with north at −z; a box looks at
 * it from the south, and behind the box it widens into the mainland.
 */
const SHORE = 46, CLIFF = 9, LOW = 3, DEEP = 7;
/** its own metres for one of a box's, which run from −20 to 20 and from −14 to 14, and how far south of its middle a box is centred */
const ACROSS = 2.7, ALONG = 3, SOUTH = 14;
/** levelled ground: where, and how far round (m) */
const SITES = [[2, -10, 7], [-13, 5, 5.5], [30, 5, 4.2]] as const;
const PATHS: [number, number][][] = [
  [[-34, 22], [-26, 15], [-17, 11], [-8, 5], [1, 1], [12, 3], [22, 8], [29, 9]], [[1, 1], [1, -6]], [[1, -6], [12, -12]], [[-8, 5], [-12, -8], [-10, -20]],
];

/** a place on the headland, in its own metres, as metres in a box of the plan's size */
export const onHeadland = (u: number, v: number, sx: number, sz: number): [number, number] => [(u / ACROSS) * sx, ((v - SOUTH) / ALONG) * sz];

/** how far out a point is (1 at the shore) and how much of a cliff the coast is there (0 a beach … 1) */
function coast(u: number, v: number) {
  const a = Math.atan2(v, u), k = smoothstep(-0.3, 0.5, Math.cos(a - 0.12));
  const r = SHORE * (1 + 0.1 * Math.sin(2 * a + 0.5) + 0.06 * Math.sin(3 * a + 2.1) + 0.035 * Math.sin(5 * a + 0.7) + (0.012 + 0.018 * k) * Math.sin(13 * a + 1) + 0.014 * k * Math.sin(23 * a));
  return { t: Math.hypot(u, v) / r, k };
}

/** the headland as a function of position: its height, how rocky it is, and where its paths run */
export function headland(p: Omit<SeaPlan, 'bed'>) {
  const N = new Noise2D(p.seed * 17 + 5), size = Math.sqrt(p.sx * p.sz), tall = clamp(0.35 + 0.32 * size, 0.5, 1.15), room = clamp(0.2 + 0.5 * size, 0.5, 1);
  const land = (x: number, z: number): Spot => {
    const own = (x / p.sx) * ACROSS, v = (z / p.sz) * ALONG + SOUTH, inland = Math.max(0, -18 - v);
    // to the north the shores run on, further and further apart
    const u = own / (1 + 0.014 * Math.max(0, inland - 12)), { t, k } = coast(u, inland ? -18 - 10 * (1 - Math.exp(-inland / 10)) : v);
    const crag = k * smoothstep(1.12, 0.98, t) * smoothstep(0.86, 0.95, t) * (N.ridged(x * 0.42, z * 0.42, 3) - 0.45) * 1.5;
    const stones = boulders(x, z, 2.7, p.seed * 11 + 1, 0.62) * (0.2 + 0.8 * k) * smoothstep(0.985, 1.02, t) * smoothstep(1.24, 1.12, t) * p.relief;
    let h: number;
    if (t <= 1) {
      const top = LOW + (CLIFF - LOW) * smoothstep(-0.35, 0.62, (own * 0.99 + v * 0.12) / SHORE), slope = 0.52 - 0.42 * k;
      const roll = (Math.sin(own * 0.11 + 1.3) * Math.cos(v * 0.13) + 0.5 * Math.sin(own * 0.23 + v * 0.19) + 0.25 * Math.sin(v * 0.41 - own * 0.33)) * 0.44 + 0.02 * Math.min(200, inland) * N.fbm(x * 0.022, z * 0.022, 3);
      h = top * smoothstep(1, 1 - slope, t) + roll * p.relief * smoothstep(1, 0.72, t);
    } else h = -DEEP * smoothstep(1, 1.55, t) * (0.65 + 0.35 * k) - 0.9 * k * smoothstep(1, 1.04, t) - 0.12 + 0.16 * N.fbm(x * 0.1, z * 0.1, 2) * smoothstep(1.05, 1.2, t);
    const rock = k * smoothstep(0.84, 0.92, t) * smoothstep(1.5, 1.3, t);
    return { h: (h + crag) * tall + stones, hard: Math.max(smoothstep(0.35, 0.65, rock), smoothstep(0.1, 0.25, stones)) };
  };
  // (the banks of a levelled site ease back into the slope over a few metres)
  const sites = SITES.map(([u, v, r]) => { const [x, z] = onHeadland(u, v, p.sx, p.sz); return { x, z, r: r * room, h: land(x, z).h }; });
  const paths = PATHS.map((line) => line.map(([u, v]) => onHeadland(u, v, p.sx, p.sz))), worn = 0.85 * Math.max(0.7, room);
  const onPath = (x: number, z: number) => paths.some((line) => line.some(([ax, az], i) => {
    if (!i) return false;
    const [bx, bz] = line[i - 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < worn + 0.25 * N.noise(x * 0.7, z * 0.7);
  }));
  return (x: number, z: number): Spot => {
    const s = land(x, z);
    let h = s.h;
    if (h > 0) for (const o of sites) h += (o.h - h) * smoothstep(o.r + 8 * room, o.r, Math.hypot(x - o.x, z - o.z));
    return { h: h + p.level, hard: s.hard, on: h > 1.1 * tall && s.hard < 0.5 && onPath(x, z) ? G.track : undefined };
  };
}
