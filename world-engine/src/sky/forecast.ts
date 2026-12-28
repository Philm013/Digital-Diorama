import { clamp, smoothstep as smooth } from '../core/util.ts';
import type { Weather } from '../core/types.ts';

/**
 * A day of weather: observations at a few hours in, the weather at any moment out. What a forecaster would read off
 * the observations (dew point, fog, cloud base, whether it falls as rain or snow, thunder, hail) follows from them, and
 * snow and wet ground build up and go again over the day.
 */

export interface Observation {
  /** air temperature (°C), relative humidity (%), pressure at sea level (hPa) */
  temp: number; rh: number; pres: number;
  /** mean wind (knots) and the direction it blows from (degrees) */
  wind: number; dir: number;
  /** cloud cover (%), what falls (mm/h of water), and how high the clouds tower (%) */
  cloud: number; rain: number; conv: number;
}
/** an observation at an hour of the day */
export interface ForecastKey extends Observation { h: number }
/** where and when: latitude, day of the year, how active the aurora is (0..9) and the snow already lying (cm) */
export interface Place { lat: number; day: number; kp: number; snow: number }
/** a day of weather, as a document keeps it */
export interface Forecast { name: string; place: Place; keys: ForecastKey[] }
export interface Scenario extends Forecast { id: string; note: string; emoji: string; /** a telling hour to start at */ start: number }

/** the weather at one moment */
export interface Report extends Observation {
  hour: number;
  /** dew point and what it feels like (°C) */
  dew: number; feels: number;
  /** height of the cloud base and how far one can see (m) */
  cloudBase: number; visibility: number;
  /** 0..1: how thick the fog is, how much of what falls is snow, hail, thunder, a waterspout, and lights in the sky */
  fog: number; snowShare: number; hail: number; thunder: number; spout: number; aurora: number; rainbow: number;
  beaufort: number;
  /** significant height of the waves on open sea (m) */
  sea: number;
  /** snow lying (cm) and water on the ground (0..1) */
  snowDepth: number; wet: number;
  /** the sun's height and bearing (degrees) */
  sunEl: number; sunAz: number;
  label: string;
}

const FIELDS: (keyof Observation)[] = ['temp', 'rh', 'pres', 'wind', 'dir', 'cloud', 'rain', 'conv'];
type Row = [number, number, number, number, number, number, number, number, number];
const keys = (rows: Row[]): ForecastKey[] => rows.map(([h, temp, rh, pres, wind, dir, cloud, rain, conv]) => ({ h, temp, rh, pres, wind, dir, cloud, rain, conv }));

export const SCENARIOS: Scenario[] = [
  {
    id: 'fair', name: 'Fair day', emoji: '🌤️', note: 'High pressure: a light breeze and small white clouds by noon', start: 10.5, place: { lat: 50, day: 172, kp: 2, snow: 0 },
    keys: keys([[0, 13, 82, 1024, 3, 60, 5, 0, 0], [7, 15, 74, 1025, 4, 70, 12, 0, 0], [12, 22, 52, 1025, 9, 120, 42, 0, 8], [16, 23, 50, 1024, 12, 135, 38, 0, 8], [20, 18, 64, 1024, 6, 110, 14, 0, 0], [24, 14, 80, 1025, 3, 70, 5, 0, 0]]),
  },
  {
    id: 'cold-front', name: 'Cold front', emoji: '🌦️', note: 'Warm air, a line of storms, then clearing showers and a rainbow', start: 17.4, place: { lat: 54, day: 190, kp: 2, snow: 0 },
    keys: keys([[0, 16, 84, 1012, 8, 190, 30, 0, 0], [6, 15, 86, 1010, 10, 185, 35, 0, 5], [11, 22, 62, 1007, 14, 195, 45, 0, 25], [14, 24, 66, 1003, 20, 205, 75, 0.5, 55], [15.5, 19, 90, 1001, 34, 225, 100, 22, 82], [16.7, 15, 88, 1004, 28, 275, 88, 9, 58], [17.8, 14, 78, 1007, 20, 295, 52, 2.5, 25], [20, 12, 72, 1011, 14, 305, 25, 0, 5], [24, 10, 80, 1015, 9, 310, 12, 0, 0]]),
  },
  {
    id: 'morning-fog', name: 'Morning fog', emoji: '🌫️', note: 'Fog at dawn that the sun burns off by noon', start: 7.2, place: { lat: 52, day: 130, kp: 2, snow: 0 },
    keys: keys([[0, 9, 95, 1021, 4, 210, 40, 0, 0], [4, 8, 99, 1021, 3, 215, 60, 0, 0], [8, 9, 99, 1022, 3, 220, 45, 0, 0], [10.5, 12, 88, 1022, 5, 220, 30, 0, 0], [13, 16, 66, 1022, 8, 225, 18, 0, 0], [18, 14, 80, 1021, 6, 215, 20, 0, 0], [21, 10, 96, 1021, 3, 210, 40, 0, 0], [24, 9, 99, 1021, 3, 210, 45, 0, 0]]),
  },
  {
    id: 'severe-storm', name: 'Severe storm', emoji: '⛈️', note: 'A hot day that breaks in hail and lightning', start: 17.4, place: { lat: 40, day: 165, kp: 2, snow: 0 },
    keys: keys([[0, 21, 80, 1008, 8, 160, 20, 0, 5], [10, 25, 68, 1006, 12, 170, 30, 0, 30], [14, 30, 58, 1002, 16, 175, 55, 0, 65], [16.2, 27, 74, 998, 24, 190, 84, 6, 88], [17.6, 21, 92, 996, 38, 230, 93, 24, 100], [19.3, 18, 90, 1001, 26, 270, 88, 12, 70], [21.5, 17, 82, 1006, 14, 290, 50, 0, 20], [24, 16, 78, 1009, 8, 300, 20, 0, 5]]),
  },
  {
    id: 'snowstorm', name: 'Snowstorm', emoji: '🌨️', note: 'Rain that turns to snow as the cold air arrives', start: 11.5, place: { lat: 44, day: 28, kp: 3, snow: 0 },
    keys: keys([[0, 4, 78, 1012, 12, 80, 70, 0, 0], [4, 3, 88, 1004, 20, 65, 95, 2, 0], [7, 1, 94, 996, 28, 50, 100, 4, 5], [11, -3, 94, 984, 38, 35, 100, 4.5, 10], [16, -6, 90, 980, 42, 15, 100, 4, 8], [20, -8, 80, 990, 30, 340, 85, 1.2, 0], [24, -10, 70, 1002, 18, 320, 35, 0, 0]]),
  },
  {
    id: 'polar-night', name: 'Polar night', emoji: '🌌', note: 'Midwinter in the far north: hours of twilight, snow, and the northern lights', start: 21.5, place: { lat: 69, day: 352, kp: 7, snow: 22 },
    keys: keys([[0, -16, 72, 1028, 4, 140, 8, 0, 0], [6, -18, 74, 1030, 3, 130, 5, 0, 0], [12, -14, 72, 1029, 6, 150, 30, 0, 0], [16, -13, 80, 1026, 9, 170, 60, 0.6, 0], [19, -15, 74, 1027, 5, 160, 18, 0, 0], [24, -17, 72, 1029, 3, 140, 6, 0, 0]]),
  },
];
export const scenarioById = (id: string) => SCENARIOS.find((s) => s.id === id);

/** the observations at an hour, on a curve through the keys that never overshoots one */
export function observe(keys: ForecastKey[], h: number): Observation {
  const n = keys.length;
  if (!n) return { temp: 15, rh: 60, pres: 1013, wind: 5, dir: 220, cloud: 20, rain: 0, conv: 0 };
  let i = 0;
  while (i < n - 1 && keys[i + 1].h <= h) i++;
  const out = {} as Observation;
  if (h <= keys[0].h || i === n - 1) {
    const k = h <= keys[0].h ? keys[0] : keys[n - 1];
    for (const f of FIELDS) out[f] = k[f];
    return out;
  }
  const a = keys[i], b = keys[i + 1], dt = b.h - a.h, t = (h - a.h) / dt;
  // directions turn the short way round
  const at = (j: number, f: keyof Observation, ref: number) => (f === 'dir' ? ref + ((((keys[j].dir - ref) % 360) + 540) % 360) - 180 : keys[j][f]);
  const slope = (p: number, q: number) => (p * q <= 0 ? 0 : (2 * p * q) / (p + q));
  for (const f of FIELDS) {
    const ya = a[f], yb = at(i + 1, f, ya), d = (yb - ya) / dt;
    const before = i > 0 ? (ya - at(i - 1, f, ya)) / (a.h - keys[i - 1].h) : d, after = i < n - 2 ? (at(i + 2, f, yb) - yb) / (keys[i + 2].h - b.h) : d;
    const ma = slope(before, d) * dt, mb = slope(d, after) * dt, t2 = t * t, t3 = t2 * t;
    out[f] = (2 * t3 - 3 * t2 + 1) * ya + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * yb + (t3 - t2) * mb;
  }
  out.dir = ((out.dir % 360) + 360) % 360;
  out.rain = Math.max(0, out.rain); out.cloud = clamp(out.cloud, 0, 100); out.conv = clamp(out.conv, 0, 100);
  return out;
}

const D = Math.PI / 180;
/** the sun's height and bearing (degrees) at an hour of a day somewhere */
export function sunAt(h: number, place: { lat: number; day: number }) {
  const dec = -23.44 * D * Math.cos(((2 * Math.PI) / 365) * (place.day + 10)), H = (h - 12) * 15 * D, la = place.lat * D;
  const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H) * Math.cos(dec), Math.sin(dec) * Math.cos(la) - Math.cos(dec) * Math.cos(H) * Math.sin(la));
  return { el: el / D, az: (az / D + 360) % 360 };
}

export const dewPoint = (t: number, rh: number) => { const g = Math.log(clamp(rh, 1, 100) / 100) + (17.625 * t) / (243.04 + t); return (243.04 * g) / (17.625 - g); };
export const snowShare = (t: number) => 1 - smooth(-0.2, 2.4, t);
function feelsLike(t: number, rh: number, kt: number) {
  const v = kt * 1.852;
  if (t <= 10 && v > 4.8) return 13.12 + 0.6215 * t - 11.37 * v ** 0.16 + 0.3965 * t * v ** 0.16;
  const e = (rh / 100) * 6.105 * Math.exp((17.27 * t) / (237.7 + t));
  return t > 20 ? t + 0.33 * e - 0.7 * kt * 0.5144 - 4 : t;
}
const BEAUFORT = [1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64];
export const beaufort = (kt: number) => { const i = BEAUFORT.findIndex((b) => kt < b); return i < 0 ? 12 : i; };
export const BEAUFORT_NAMES = ['Calm', 'Light air', 'Light breeze', 'Gentle breeze', 'Moderate breeze', 'Fresh breeze', 'Strong breeze', 'Near gale', 'Gale', 'Strong gale', 'Storm', 'Violent storm', 'Hurricane'];

/** what follows from the observations at a moment */
export function reportOf(o: Observation, h: number, place: Place, snowDepth: number, wet: number): Report {
  const dew = dewPoint(o.temp, o.rh), spread = o.temp - dew, share = snowShare(o.temp), s = sunAt(h, place);
  const fog = smooth(1.7, 0.15, spread) * smooth(13, 4, o.wind) * smooth(4, 0.5, o.rain);
  // how strongly the air takes light away: clean air, fog, rain, snow and haze each add their share
  const sigma = 3.912 / 45000 + (fog * fog * 3.912) / 280 + (o.rain * (1 - share) * 3.912) / 42000 + (o.rain * share * 3.912) / 1900 + ((o.rh > 85 ? (o.rh - 85) / 15 : 0) * 3.912) / 16000;
  const clear = 1 - smooth(62, 96, o.cloud);
  const r: Report = {
    ...o, hour: h, dew, feels: feelsLike(o.temp, o.rh, o.wind), cloudBase: Math.max(60, 125 * spread), visibility: 3.912 / sigma, fog, snowShare: share,
    hail: smooth(74, 96, o.conv) * smooth(5, 18, o.rain) * smooth(4, 10, o.temp),
    thunder: smooth(48, 95, o.conv) * smooth(0.2, 3, o.rain + o.conv / 40),
    spout: smooth(88, 97, o.conv) * smooth(60, 85, o.cloud),
    rainbow: smooth(0.15, 1.6, o.rain) * (1 - share) * smooth(0.5, 5, s.el) * smooth(42, 30, s.el) * clear * (1 - fog),
    aurora: smooth(2, 8, place.kp) * smooth(44, 62, place.lat + place.kp * 1.6) * smooth(-7, -13, s.el),
    beaufort: beaufort(o.wind), sea: Math.min(9, 0.018 * Math.pow(o.wind * 0.5144, 2)), snowDepth, wet, sunEl: s.el, sunAz: s.az, label: '',
  };
  r.label = describe(r);
  return r;
}

function describe(w: Report): string {
  const out: string[] = [];
  if (w.thunder > 0.15) out.push(w.hail > 0.3 ? 'Thunderstorm with hail' : 'Thunderstorm');
  if (w.rain >= 0.15) {
    const level = w.rain < 1.5 ? 'light' : w.rain < 7 ? 'moderate' : 'heavy';
    const kind = w.snowShare > 0.75 ? (w.beaufort >= 7 && w.rain > 1.5 ? 'blizzard' : 'snow') : w.snowShare > 0.25 ? 'sleet' : 'rain';
    out.push(kind === 'blizzard' ? kind : `${level} ${kind}`);
  } else if (w.fog > 0.5) out.push('fog');
  else if (w.fog > 0.15) out.push('mist');
  if (!out.length) out.push(w.cloud < 12 ? 'Clear' : w.cloud < 40 ? 'Mostly clear' : w.cloud < 70 ? 'Partly cloudy' : w.cloud < 90 ? 'Mostly cloudy' : 'Overcast');
  if (w.beaufort >= 8 && !out.includes('blizzard')) out.push('gale');
  const s = out.slice(0, 3).join(', ');
  return s[0].toUpperCase() + s.slice(1);
}

const STEPS = 288;
/** A day worked out ahead: the snow and the wet ground at every step, so any hour can be shown in any order. */
export class Day {
  private snow = new Float32Array(STEPS + 1);
  private wet = new Float32Array(STEPS + 1);
  readonly keys: ForecastKey[];
  constructor(readonly forecast: Forecast) {
    this.keys = [...forecast.keys].sort((a, b) => a.h - b.h);
    const dt = 24 / STEPS, place = forecast.place;
    let depth = place.snow, water = 0;
    for (let i = 0; i <= STEPS; i++) {
      const h = i * dt, o = observe(this.keys, h), share = snowShare(o.temp), el = sunAt(h, place).el;
      this.snow[i] = depth; this.wet[i] = water;
      const melt = Math.max(0, o.temp) * 0.18 + o.rain * (1 - share) * 0.12 + (o.temp > -2 ? Math.max(0, el) * 0.004 * (1 - o.cloud / 100) : 0);
      depth = Math.max(0, depth + (o.rain * share - melt) * dt);
      water = clamp(water + (o.rain * (1 - share) * 1.6 + (depth > 0.1 && o.temp > 0 ? 0.6 : 0) - water * (0.25 + o.wind * 0.03) * (1.15 - o.rh / 100) * 2.4) * dt, 0, 1);
    }
  }
  at(hour: number): Report {
    const h = ((hour % 24) + 24) % 24, f = (h / 24) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)), t = f - i;
    return reportOf(observe(this.keys, h), h, this.forecast.place, this.snow[i] + (this.snow[i + 1] - this.snow[i]) * t, this.wet[i] + (this.wet[i + 1] - this.wet[i]) * t);
  }
}

/** the everyday word for a moment's weather */
export function kindOf(r: Report): Weather {
  if (r.thunder > 0.15) return 'storm';
  if (r.rain >= 0.15) return r.snowShare > 0.5 ? 'snow' : 'rain';
  if (r.fog > 0.3) return 'fog';
  return r.cloud > 62 ? 'cloudy' : 'clear';
}

export const compass = (d: number) => ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(d / 22.5) % 16];
