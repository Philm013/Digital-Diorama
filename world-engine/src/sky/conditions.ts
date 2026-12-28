import type { EnvDoc, Weather } from '../core/types.ts';
import { clamp, smoothstep as smooth } from '../core/util.ts';
import type { Report } from './forecast.ts';

/** What the air is doing, in the terms the sky, the light, the land and the effects are drawn from. */
export interface Conditions {
  /** cloud cover, and how far grey hides the sky and the sun (0..1) */
  cloud: number; overcast: number;
  /** what falls: rain and snow (mm/h of water) and hail (0..1) */
  rain: number; snow: number; hail: number;
  fog: number;
  /** how high the clouds tower, and how often lightning strikes (0..1) */
  deep: number; thunder: number;
  spout: number; rainbow: number; aurora: number;
  /** m/s, and the heading the wind blows toward (radians: 0 toward +z, π/2 toward +x) */
  wind: number; heading: number;
  /** what the weather has left on things (0..1) */
  wet: number; cover: number;
}
const CALM: Conditions = { cloud: 0.18, overcast: 0, rain: 0, snow: 0, hail: 0, fog: 0, deep: 0, thunder: 0, spout: 0, rainbow: 0, aurora: 0, wind: 0, heading: 1.27, wet: 0, cover: 0 };

/** the wind slider's full reach (m/s): a near gale */
export const FULL_WIND = 14;
const KINDS: Record<Weather, Partial<Conditions> & { gain?: number }> = {
  clear: {},
  cloudy: { cloud: 0.72, overcast: 0.55 },
  rain: { cloud: 1, overcast: 0.75, rain: 6, deep: 0.2, wet: 0.85, gain: 1.3 },
  storm: { cloud: 1, overcast: 0.9, rain: 20, deep: 0.9, thunder: 0.8, wet: 1, gain: 2.2 },
  snow: { cloud: 0.9, overcast: 0.6, snow: 3, cover: 0.55 },
  fog: { cloud: 0.6, overcast: 0.5, fog: 0.75, wet: 0.2 },
};

/** the conditions behind an environment's own weather setting */
export function conditionsOf(env: Pick<EnvDoc, 'weather' | 'wind' | 'season'>): Conditions {
  const { gain = 1, ...k } = KINDS[env.weather] ?? KINDS.clear;
  const c: Conditions = { ...CALM, ...k, wind: env.wind * gain * FULL_WIND };
  if (env.season === 'winter') c.cover = Math.max(c.cover, 0.85);
  return c;
}

/** the conditions a forecast gives at a moment */
export function conditionsFrom(r: Report): Conditions {
  const cloud = r.cloud / 100, heavy = clamp(Math.max(r.conv / 100, r.rain / 22), 0, 1);
  return {
    cloud, overcast: smooth(0.5, 0.95, cloud) * (0.55 + 0.38 * heavy) + 0.25 * r.fog * (1 - cloud),
    rain: r.rain * (1 - r.snowShare), snow: r.rain * r.snowShare, hail: r.hail, fog: r.fog,
    deep: r.conv / 100, thunder: r.thunder, spout: r.spout, rainbow: r.rainbow, aurora: r.aurora,
    // (a wind is named for where it comes from: a westerly, 270°, blows toward the east, +x)
    wind: r.wind * 0.5144, heading: (-r.dir * Math.PI) / 180,
    wet: r.wet, cover: clamp(1 - Math.exp(-r.snowDepth / 2.6), 0, 1),
  };
}

/** how quickly each thing follows (per second): a sky clears faster than the ground dries or snow settles */
const PACE: Partial<Record<keyof Conditions, [up: number, down: number]>> = { wet: [0.5, 0.16], cover: [0.22, 0.4], cloud: [0.9, 0.9], overcast: [1.1, 0.9], fog: [0.8, 0.8] };

/** moves the present conditions toward the ones wanted; true while something is still changing */
export function ease(now: Conditions, want: Conditions, dt: number) {
  let moving = false;
  for (const k of Object.keys(want) as (keyof Conditions)[]) {
    let d = want[k] - now[k];
    if (k === 'heading') d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) < 0.002) { now[k] = want[k]; continue; }
    const [up, down] = PACE[k] ?? [1.6, 1.6];
    now[k] += d * (1 - Math.exp(-dt * (d > 0 ? up : down)));
    moving = true;
  }
  return moving;
}
