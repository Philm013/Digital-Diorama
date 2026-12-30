import * as THREE from 'three';
import type { Quality, Season } from '../core/types.ts';
import { clamp, rng, smoothstep } from '../core/util.ts';
import { GROUND_INDEX } from '../land/groundTypes.ts';
import type { Terrain } from '../land/Terrain.ts';
import type { Conditions } from '../sky/conditions.ts';
import { Motes } from '../sky/Motes.ts';
import { type Cloud, Puffs } from '../sky/Puffs.ts';
import { Falls, findFalls } from '../water/Falls.ts';
import { Spray } from '../water/Spray.ts';

/** where smoke comes out: a chimney pot, or (`sunk`) the mouth of a hot spring on the bed of the sea; `size`: how wide it is next to a chimney pot */
export interface Outlet { x: number; y: number; z: number; size: number; sunk: boolean }

export interface Moment {
  dt: number; time: number;
  /** where the picture is seen from, how high over the ground that is, whether someone walks there or land is streamed all round, and whether the eye is in the water */
  eye: THREE.Vector3; ahead: THREE.Vector3; above: number; walking: boolean; around: boolean; under: boolean;
  now: Conditions; hour: number; season: Season; night: number; sunUp: number;
  /** the air (°C), where it is known */
  temp?: number;
  /** the water is a lake or a river, not the sea; how much of it comes down the streams (1: as much as the land gives) */
  inland: boolean; flow: number;
  /** fireflies live here */
  fireflies: boolean;
  /** the walls that keep smoke and mist in (x0, z0, x1, z1) */
  inside: THREE.Vector4;
  touch: (x: number, z: number, r: number, amp: number) => void;
  outlets: () => Outlet[];
}

/** ground that fireflies flash over, and that sheds pollen */
const MEADOW = new Set(['grass', 'meadow', 'forest', 'marsh', 'jungle', 'mud', 'heath'].map((id) => GROUND_INDEX[id]));
const COLD: Record<Season, number> = { winter: 1, autumn: 0.75, spring: 0.6, summer: 0.3 };
const HAZE = 64;
type P3 = [number, number, number];

/**
 * Whatever is small and flies: falling water with its spray and vapour, mist over a lake at dawn, smoke, bubbles, pollen,
 * fireflies and plankton. It belongs to the land it is told of, and finds the places for all of this by itself.
 */
export class Drift {
  /** (water mirrors the falls, and none of the rest) */
  readonly falls = new Falls();
  readonly group = new THREE.Group();
  private spray = new Spray();
  private puffs = new Puffs();
  private deep = new Puffs(true);
  private motes: Motes;
  private haze: Cloud | null = null;
  /** still water deep enough for fish, and ground for fireflies */
  private still: P3[] = [];
  private meadow: P3[] = [];
  private outlets: Outlet[] = [];
  private smoking = '';
  private look = 0;
  private rise = 2;
  private wasUnder: boolean | null = null;
  private at = new THREE.Vector3();
  private box = new THREE.Vector3();

  constructor(private quality: Quality) {
    this.motes = new Motes(quality === 'high' ? 2600 : quality === 'medium' ? 1600 : 700);
    this.group.name = 'drift';
    this.group.add(this.puffs.mesh, this.deep.mesh, this.motes.points, ...this.spray.parts);
  }

  /** the land there is from now on */
  land(t: Terrain | null) {
    this.falls.set(t ? findFalls(t) : []);
    this.still = []; this.meadow = []; this.haze = null;
    if (t) {
      const R = rng(t.nx * 7 + t.nz), { heights: h, flow, dx } = t, calm: P3[] = [], tries = 6000;
      let wet = 0;
      for (let n = 0; n < tries; n++) {
        const k = Math.floor(R() * h.length), l = t.levelOf(k), x = t.xOf(k % t.nx), z = t.zOf(Math.floor(k / t.nx));
        if (l !== null && l > h[k]) {
          if (flow && Math.hypot(flow[k * 2], flow[k * 2 + 1]) > 0.25) continue;
          wet++;
          if (l - h[k] > 0.12 && calm.length < HAZE) calm.push([x, l + 0.1, z]);
          if (l - h[k] > 0.6 && this.still.length < 200) this.still.push([x, l, z]);
        } else if (this.meadow.length < 260 && MEADOW.has(t.paint[k])) this.meadow.push([x, h[k] + 0.4 + R() ** 2 * 2.2, z]);
      }
      const area = (wet / tries) * h.length * dx * dx;
      // (a pond is too small to steam, or to hold fish that rise)
      if (area > 30) { const size = clamp(Math.sqrt(area) * 0.16, 0.9, 4.6); this.haze = { x: 0, y: 0, z: 0, from: calm, area: [size * 0.4, 0.4, size * 0.4], n: HAZE, size, alpha: 0.13, rise: 0.04, drift: 0.5, life: 8 }; } else this.still = [];
    }
    this.motes.fix(this.meadow);
    this.smoking = '?'; this.look = 0;
  }

  /** something falls or jumps into the water (`power` 0 … 1) */
  splash(x: number, y: number, z: number, power: number) {
    this.spray.splash(x, y, z, power);
    if (power > 0.25) this.spray.bubbles(x, y - 0.1, z, 14, 0.12 + power * 0.2, 0.7);
  }

  update(m: Moment) {
    const { dt, eye, now, hour, season } = m, wx = Math.sin(now.heading) * now.wind, wz = Math.cos(now.heading) * now.wind, falling = now.rain > 0.3 || now.snow > 0.3;
    this.falls.update(dt, m.flow, eye, this.spray, m.touch);

    // smoke: looked at now and then, as houses are set down and moved
    if ((this.look -= dt) <= 0) {
      this.look = 0.4;
      const all = m.outlets(), key = all.map((o) => `${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)}`).join('|') + (all.length > 12 ? `${Math.round(eye.x / 25)},${Math.round(eye.z / 25)}` : '');
      if (key !== this.smoking) { this.smoking = key; this.outlets = all; this.gather(eye); }
    }
    const { list } = this.falls, vapour = Falls.vapour(m.flow);
    list.forEach((_, i) => this.puffs.power(i, vapour));
    let i = list.length;
    // cold air lies on warm water in the small hours, until the sun is up or a wind gets up
    if (this.haze) this.puffs.power(i++, smoothstep(2.5, 4.5, hour) * (1 - smoothstep(6.8, 9, hour)) * (1 - smoothstep(2.5, 7, now.wind)) * (falling ? 0 : 1) * (m.inland ? 1 : 0) * (season === 'winter' ? 0.6 : 1));
    // a fire burns when it is cold, and to cook by in the evening
    const cold = m.temp === undefined ? COLD[season] : clamp((17 - m.temp) / 11, 0, 1), fire = clamp(cold + 0.35 * smoothstep(16.5, 18, hour) * (1 - smoothstep(21, 23, hour)), 0.3, 1);
    for (; i < this.hearths; i++) this.puffs.power(i, fire);
    for (let v = 0; v < 24; v++) this.deep.power(v, 1);
    this.puffs.update(wx, wz, m.inside);
    this.deep.update(Math.sin(now.heading) * 0.16, Math.cos(now.heading) * 0.16, m.inside);

    // fish rise to the flies on still water
    if (m.inland && this.still.length && season !== 'winter' && hour > 4 && hour < 22 && (this.rise -= dt) < 0) {
      this.rise = 1.5 + Math.random() * 5;
      for (let n = 0; n < 6; n++) {
        const [x, y, z] = this.still[Math.floor(Math.random() * this.still.length)];
        if (Math.hypot(x - eye.x, z - eye.z) > 45) continue;
        this.spray.splash(x, y, z, 0.3); m.touch(x, z, 0.4, 0.13);
        break;
      }
    }
    if (m.under !== this.wasUnder) { const dived = m.under && this.wasUnder === false; this.wasUnder = m.under; if (dived) { const p = this.at.copy(eye).addScaledVector(m.ahead, 0.9); this.spray.bubbles(p.x, p.y, p.z, 90, 1.1, 0.9); } }
    this.spray.update();
    this.adrift(m, wx, wz, falling);
  }

  private adrift(m: Moment, wx: number, wz: number, falling: boolean) {
    const { eye, dt, now, night, season } = m, box = this.box, green = this.meadow.length > 40;
    if (m.under) { this.motes.update(dt, 'plankton', 0.8, eye, box.set(11, 9, 11), 0.05, 0.03); return; }
    if (night > 0.35) {
      const out = m.fireflies && green && season === 'summer' && !falling && now.wind < 6 && (m.temp ?? 18) > 11;
      // (round someone who walks through land that goes on and on, or else over the meadows of this one)
      if (out && m.around) this.motes.update(dt, 'fireflies', 0.12, this.at.set(eye.x, eye.y + 0.4, eye.z), box.set(34, 4.5, 34), 0, 0);
      else this.motes.update(dt, out ? 'fireflies' : null, 1, eye, box, 0, 0, true);
      return;
    }
    const dusty = green && m.above < 9 && (season === 'spring' || season === 'summer') && !falling && now.wet < 0.4;
    this.motes.update(dt, dusty ? 'pollen' : null, clamp(m.sunUp * (1 - now.overcast), 0, 1), eye, box.set(20, 10, 20), wx * 0.05, wz * 0.05, false, m.inside);
  }

  /** the number of clouds that are vapour, haze and smoke of hearths */
  private hearths = 0;
  /** lays out every cloud there is: vapour, haze, and the smoke of the outlets nearest to the eye */
  private gather(eye: THREE.Vector3) {
    const k = this.quality === 'low' ? 0.5 : 1, thin = (c: Cloud): Cloud => ({ ...c, n: Math.max(6, Math.round(c.n * k)), alpha: k < 1 ? c.alpha * 1.4 : c.alpha });
    const near = this.outlets.slice().sort((a, b) => Math.hypot(a.x - eye.x, a.y - eye.y, a.z - eye.z) - Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z)), vapour = [...this.falls.clouds(), ...(this.haze ? [this.haze] : [])];
    const hearths = near.filter((o) => !o.sunk).slice(0, 24 - vapour.length).map(({ x, y, z, size }): Cloud => ({ x, y, z, n: 27, size: 0.53 * size, alpha: 0.85, rise: 1.3, drift: 0.42, life: 4.6, shade: 0.8, jet: true }));
    const vents = near.filter((o) => o.sunk).slice(0, 24).map(({ x, y, z, size }): Cloud => ({ x, y, z, n: 34, size: 0.46 * size, alpha: 1, rise: 0.9 * Math.sqrt(size), drift: 1, life: 5.5, shade: 0.14, jet: true }));
    this.puffs.set([...vapour, ...hearths].map(thin));
    this.deep.set(vents.map(thin));
    this.hearths = vapour.length + hearths.length;
  }

  dispose() { this.falls.dispose(); this.spray.dispose(); this.puffs.dispose(); this.deep.dispose(); this.motes.dispose(); }
}
