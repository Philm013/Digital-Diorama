import * as THREE from 'three';
import type { Quality } from '../core/types.ts';
import { clamp } from '../core/util.ts';
import type { Conditions } from './conditions.ts';
import { Heavens } from './Heavens.ts';
import { Precipitation, Splashes } from './Precipitation.ts';
import type { SkyState } from './Sky.ts';

/** the space weather falls in: a diorama's box, or (without one) the air around the camera */
export interface WeatherArea { minX: number; maxX: number; minZ: number; maxZ: number; bottom: number; top: number }
export interface WeatherView {
  dt: number;
  eye: THREE.Vector3;
  area: WeatherArea | null;
  /** the ground under the eye (m), for weather that travels with the camera */
  ground: number;
  /** the sky can be seen (no painted backdrop in front of it) */
  open: boolean;
  /** how much larger than a small diorama the world is */
  scale: number;
  /** open sea lies around the world */
  sea: boolean;
  /** jump to the weather instead of letting it gather */
  snap: boolean;
}

/** What falls, flashes and floats: rain, snow and hail, and everything in the sky above them. */
export class WeatherFX {
  group = new THREE.Group();
  heavens: Heavens;
  /** thunder, with how far away it struck (m) */
  onThunder?: (distance: number) => void;
  private rain: Precipitation;
  private snow: Precipitation;
  private hail: Precipitation;
  private splashes: Splashes;
  private vel = new THREE.Vector3();
  private centre = new THREE.Vector3();
  private box = new THREE.Vector3();

  constructor(quality: Quality) {
    this.group.name = 'weather';
    const q = quality === 'high' ? 1 : quality === 'medium' ? 0.6 : 0.35;
    this.rain = new Precipitation(Math.round(8000 * q), { width: 0.012, length: 0.62, alpha: 0.42, seed: 11 });
    this.snow = new Precipitation(Math.round(10000 * q), { width: 0.075, length: 0, alpha: 0.92, flutter: 0.35, flake: true, seed: 12 });
    this.hail = new Precipitation(Math.round(1400 * q), { width: 0.05, length: 0, alpha: 0.95, flake: true, seed: 13 });
    this.splashes = new Splashes(Math.round(700 * q));
    this.heavens = new Heavens(quality);
    this.heavens.lightning.onStrike = (d) => this.onThunder?.(d);
    this.group.add(this.rain.mesh, this.snow.mesh, this.hail.mesh, this.splashes.mesh, this.heavens.group);
  }

  get flash() { return this.heavens.lightning.flash; }
  set calm(v: boolean) { this.heavens.lightning.calm = v; }

  update(now: Conditions, sky: SkyState, v: WeatherView) {
    const a = v.area;
    if (a) {
      this.box.set(a.maxX - a.minX, Math.max(4, a.top - a.bottom), a.maxZ - a.minZ);
      this.centre.set((a.minX + a.maxX) / 2, (a.top + a.bottom) / 2, (a.minZ + a.maxZ) / 2);
    } else {
      // close about someone on the ground, so the air is full of it; wide for an eye high above
      const wide = v.eye.y - v.ground > 14 ? 84 : v.eye.y - v.ground > 5 ? 50 : 28;
      this.box.set(wide, wide * 0.55, wide);
      this.centre.set(v.eye.x, Math.max(v.eye.y, v.ground + wide * 0.2), v.eye.z);
    }
    // a small box needs fewer drops to look as wet as a wide one
    const share = a ? clamp((this.box.x * this.box.z) / 5000, 0.2, 1) : 1, sx = Math.sin(now.heading) * now.wind, sz = Math.cos(now.heading) * now.wind;
    const heavy = (mm: number) => clamp(Math.pow(mm / 22, 0.55), 0, 1);
    this.rain.update(v.dt, heavy(now.rain) * share, this.vel.set(sx * 0.3, -(10 + 6 * heavy(now.rain)), sz * 0.3), this.centre, this.box, !a);
    this.snow.update(v.dt, clamp(Math.pow(now.snow / 5, 0.6), 0, 1) * share, this.vel.set(sx * 0.28, -(0.9 + now.wind * 0.05), sz * 0.28), this.centre, this.box, !a);
    this.hail.update(v.dt, now.hail * share, this.vel.set(sx * 0.2, -17, sz * 0.2), this.centre, this.box, !a);
    this.splashes.update(heavy(now.rain) * share, this.centre, this.box);
    this.heavens.group.visible = true;
    this.heavens.update(v.dt, now, sky, { eye: v.eye, open: v.open, scale: v.scale, ground: v.ground, sea: v.sea, snap: v.snap });
  }

  dispose() { for (const p of [this.rain, this.snow, this.hail, this.splashes, this.heavens]) p.dispose(); }
}
