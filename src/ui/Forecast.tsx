import { clsx } from 'clsx';
import { Pause, Play, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { clamp, smoothstep } from 'world-engine/core/util';
import { BEAUFORT_NAMES, compass, Day, observe, SCENARIOS, type Forecast, type ForecastKey, type Observation, type Report, type Scenario } from 'world-engine/sky/forecast';
import { Btn, Slider, timeLabel, useTone } from './common';
import { useEngine, useEngineVersion } from './store';
import { haptic, uiSound } from './feedback';

/*
 * A day of weather over the diorama: a forecast to choose, the day as a chart to drag through, what a weather station
 * reads at that moment, and (while building) the station's readings to change, hour by hour.
 */

/** hours a minute, when a forecast sets the clock going */
const PACE = 2;
const KMH = 1.852;
const HEAT = '#e8743b', RAIN = '#3d85c6', SNOW = '#8fc4ea', STORM = '#8a5cd6';
/** the name of a forecast once somebody has changed it */
const mine = (s: Scenario) => `My ${s.name.toLowerCase()}`;
/** how close to the hour a reading counts as the one being changed */
const NEAR = 0.26;

/** the hour of the diorama's day, kept up with while the day runs by itself */
function useHour() {
  const engine = useEngine(), { daySpeed } = engine.env, [, tick] = useState(0);
  useEngineVersion();
  useEffect(() => {
    if (!daySpeed) return;
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [daySpeed]);
  return engine.env.time;
}

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
/** the colour of the sky at a moment, for the strip along the top of the chart */
function skyColour(r: Report) {
  const day = smoothstep(-9, 7, r.sunEl), gold = Math.exp(-(((r.sunEl - 1) / 5) ** 2));
  const clear = mix(mix([27, 41, 74], [126, 184, 226], day), [236, 158, 98], gold * 0.75);
  return `rgb(${mix(clear, [70 + 82 * day, 82 + 84 * day, 94 + 80 * day], smoothstep(25, 95, r.cloud)).map(Math.round).join(' ')})`;
}

const LEFT = 28, RIGHT = 10, STRIP = 15, PLOT = 32, WINDS = 24;

/** The day as a chart: daylight and cloud, temperature, rain and snow, and the wind; drag along it to move through the day. */
function DayChart({ day, hour, height, onSeek, onMove }: { day: Day; hour: number; height: number; onSeek: (h: number) => void; onMove?: (k: ForecastKey, h: number) => void }) {
  const box = useRef<HTMLDivElement>(null), drag = useRef<'seek' | number | null>(null), [w, setW] = useState(300);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, e.contentRect.width)));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const inner = w - LEFT - RIGHT, x = (h: number) => LEFT + (h / 24) * inner, bottom = height - WINDS;
  const chart = useMemo(() => {
    const at = Array.from({ length: 97 }, (_, i) => day.at(Math.min(23.999, i / 4)));
    const lo = Math.floor((Math.min(...at.map((r) => r.temp)) - 1) / 5) * 5, hi = Math.ceil((Math.max(...at.map((r) => r.temp)) + 1) / 5) * 5;
    const most = Math.max(4, ...at.map((r) => r.rain)), deep = Math.max(10, ...at.map((r) => r.snowDepth));
    const yT = (t: number) => bottom - ((t - lo) / (hi - lo)) * (bottom - PLOT), yR = (r: number) => bottom - Math.sqrt(r / most) * (bottom - PLOT) * 0.75, yS = (d: number) => bottom - (d / deep) * (bottom - PLOT) * 0.5;
    const line = (f: (r: Report) => number) => at.map((r, i) => `${i ? 'L' : 'M'}${x(i / 4).toFixed(1)} ${f(r).toFixed(1)}`).join('');
    const bar = inner / 96;
    return (
      <g>
        {at.slice(0, 96).map((r, i) => <rect key={i} x={x(i / 4)} y={STRIP} width={bar + 0.6} height={11} fill={skyColour(r)} />)}
        {[0, 6, 12, 18, 24].map((h) => <line key={h} x1={x(h)} x2={x(h)} y1={PLOT - 6} y2={bottom} stroke="currentColor" strokeOpacity={0.14} />)}
        {[lo, hi].map((t) => <g key={t}><line x1={LEFT} x2={w - RIGHT} y1={yT(t)} y2={yT(t)} stroke="currentColor" strokeOpacity={0.14} /><text x={LEFT - 4} y={yT(t) + 3.5} fontSize={10} fontWeight={600} fill={HEAT} textAnchor="end">{t}°</text></g>)}
        {lo < 0 && hi > 0 && <><line x1={LEFT} x2={w - RIGHT} y1={yT(0)} y2={yT(0)} stroke={SNOW} strokeDasharray="4 3" /><text x={LEFT - 4} y={yT(0) + 3.5} fontSize={10} fontWeight={600} fill={SNOW} textAnchor="end">0°</text></>}
        {at.some((r) => r.snowDepth > 0.4) && <path d={`${line((r) => yS(r.snowDepth))}L${x(24)} ${bottom}L${x(0)} ${bottom}Z`} fill={SNOW} fillOpacity={0.35} />}
        {at.slice(0, 96).map((r, i) => (r.rain < 0.05 ? null : <rect key={i} x={x(i / 4) + 0.4} y={yR(r.rain)} width={Math.max(1, bar - 0.8)} height={bottom - yR(r.rain)} fill={r.hail > 0.3 ? STORM : r.snowShare > 0.5 ? SNOW : RAIN} fillOpacity={0.75} />))}
        <path d={line((r) => yT(r.temp))} fill="none" stroke={HEAT} strokeWidth={2.2} strokeLinejoin="round" />
        {/* the wind, as arrows that point the way it blows and grow with its strength */}
        {Array.from({ length: 12 }, (_, i) => i * 2 + 1).map((h) => {
          const r = at[h * 4], s = 3.5 + Math.min(5.5, r.wind * 0.16);
          return <path key={h} transform={`translate(${x(h)} ${height - WINDS / 2 + 1}) rotate(${r.dir + 180})`} d={`M0 ${s}V${-s}M${-s * 0.5} ${-s * 0.35}L0 ${-s}L${s * 0.5} ${-s * 0.35}`} fill="none" stroke="currentColor" strokeOpacity={r.wind < 2.5 ? 0.3 : 0.75} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />;
        })}
      </g>
    );
  }, [day, w, height]); // eslint-disable-line react-hooks/exhaustive-deps
  const hourAt = (e: React.PointerEvent) => clamp(((e.clientX - box.current!.getBoundingClientRect().left - LEFT) / inner) * 24, 0, 23.99), tag = clamp(x(hour), LEFT + 17, w - RIGHT - 17);
  return (
    <div ref={box} data-tour="forecast-day">
      <svg width={w} height={height} className="block cursor-ew-resize touch-none select-none" role="slider" tabIndex={0} aria-label="Hour of the day" aria-valuemin={0} aria-valuemax={24} aria-valuenow={+hour.toFixed(2)} aria-valuetext={timeLabel(hour)}
        onKeyDown={(e) => { const s = e.shiftKey ? 1 : 0.25, to = e.key === 'ArrowLeft' ? hour - s : e.key === 'ArrowRight' ? hour + s : e.key === 'Home' ? 0 : e.key === 'End' ? 23.99 : null; if (to === null) return; onSeek(clamp(to, 0, 23.99)); e.preventDefault(); e.stopPropagation(); }}
        onPointerDown={(e) => { drag.current ??= 'seek'; e.currentTarget.setPointerCapture(e.pointerId); if (drag.current === 'seek') onSeek(hourAt(e)); }}
        onPointerMove={(e) => { const d = drag.current; if (d === 'seek') onSeek(hourAt(e)); else if (d !== null && onMove) { const k = day.keys[d], to = Math.round(hourAt(e) * 12) / 12; if (k && to > (day.keys[d - 1]?.h ?? -1) + 0.2 && to < (day.keys[d + 1]?.h ?? 25) - 0.2) onMove(k, to); } }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <rect width={w} height={height} fill="transparent" />
        {chart}
        {[0, 6, 12, 18, 24].map((h) => Math.abs(clamp(x(h), LEFT + 12, w - RIGHT - 12) - tag) > 31 && <text key={h} x={x(h)} y={10} fontSize={10} fill="currentColor" fillOpacity={0.6} textAnchor={h === 24 ? 'end' : h ? 'middle' : 'start'}>{h}:00</text>)}
        <line x1={x(hour)} x2={x(hour)} y1={13} y2={height} stroke="currentColor" strokeWidth={1.5} pointerEvents="none" />
        {onMove && day.keys.map((k, i) => (
          <g key={i} transform={`translate(${x(k.h)} ${STRIP + 5.5})`} data-key={i} onPointerDown={() => { drag.current = i; onSeek(Math.min(23.99, k.h)); }}>
            <rect x={-11} y={-11} width={22} height={22} fill="transparent" />
            <rect x={-4.5} y={-4.5} width={9} height={9} transform="rotate(45)" fill={Math.abs(k.h - hour) < NEAR ? '#ffd75e' : '#fff'} stroke="#2b2418" strokeWidth={1.5} />
          </g>
        ))}
        <g pointerEvents="none" transform={`translate(${tag} 0)`}>
          <rect x={-17} width={34} height={14} rx={4} fill="#2b2418" /><text y={10.5} fontSize={10.5} fontWeight={700} fill="#fff" textAnchor="middle">{timeLabel(hour)}</text>
        </g>
      </svg>
    </div>
  );
}

/** what the station reads: the sky in words, then the instruments */
function Reading({ r, before }: { r: Report; before: Report }) {
  const dark = useTone() === 'dark', falls = r.pres - before.pres, wind = Math.round(r.wind * KMH);
  const facts: [string, string, string][] = [
    ['🌡️', `${Math.round(r.temp)} °C`, `feels like ${Math.round(r.feels)} °C`],
    ['💨', `${wind} km/h${r.beaufort ? ` from ${compass(r.dir)}` : ''}`, BEAUFORT_NAMES[r.beaufort].toLowerCase()],
    ['⏲️', `${Math.round(r.pres)} hPa`, falls < -0.8 ? 'pressure falling' : falls > 0.8 ? 'pressure rising' : 'pressure steady'],
    ['💧', `${Math.round(r.rh)}%`, r.fog > 0.3 ? 'humidity: fog' : 'humidity'],
  ];
  return (
    <div className="grid grid-cols-2 gap-1.5" data-tour="forecast-reading">
      {facts.map(([icon, value, what]) => (
        <div key={icon} className={clsx('flex min-w-0 items-center gap-1.5 rounded-xl px-2 py-1', dark ? 'bg-white/[0.08]' : 'bg-black/[0.04]')}>
          <span aria-hidden className="text-[15px] leading-none">{icon}</span>
          <span className="min-w-0 leading-tight"><span className="block font-display text-[13px] font-bold tabular-nums">{value}</span><span className={clsx('block truncate text-[10.5px]', dark ? 'text-white/60' : 'text-ink/60')}>{what}</span></span>
        </div>
      ))}
    </div>
  );
}

const FIELDS: { f: keyof Observation; label: string; min: number; max: number; step: number; show: (v: number) => string }[] = [
  { f: 'temp', label: 'Temperature', min: -30, max: 40, step: 0.5, show: (v) => `${v.toFixed(1)} °C` },
  { f: 'rh', label: 'Humidity', min: 15, max: 100, step: 1, show: (v) => `${Math.round(v)}%` },
  { f: 'pres', label: 'Air pressure', min: 950, max: 1050, step: 1, show: (v) => `${Math.round(v)} hPa` },
  { f: 'wind', label: 'Wind speed', min: 0, max: 70, step: 1, show: (v) => `${Math.round(v * KMH)} km/h` },
  { f: 'dir', label: 'Wind from', min: 0, max: 355, step: 5, show: compass },
  { f: 'cloud', label: 'Cloud cover', min: 0, max: 100, step: 1, show: (v) => `${Math.round(v)}%` },
  { f: 'rain', label: 'Rain or snow', min: 0, max: 40, step: 0.1, show: (v) => (v < 0.05 ? 'none' : `${v.toFixed(1)} mm an hour`) },
  { f: 'conv', label: 'Storm clouds', min: 0, max: 100, step: 1, show: (v) => (v < 20 ? 'none' : v < 50 ? 'showers' : v < 74 ? 'thunder' : v < 90 ? 'severe' : 'waterspout') },
];

/** `edit`: the day's readings can be changed */
export function ForecastControls({ edit = false }: { edit?: boolean }) {
  const engine = useEngine(), hour = useHour(), dark = useTone() === 'dark', { forecast, daySpeed } = engine.env, grabbed = useRef('');
  const day = useMemo(() => (forecast ? new Day(forecast) : null), [forecast]);
  const run = (s: Scenario | null) => {
    haptic(8);
    uiSound('tick');
    engine.setEnv(s ? { forecast: { name: s.name, place: s.place, keys: s.keys }, time: s.start, daySpeed: daySpeed || PACE } : { forecast: undefined, daySpeed: 0 });
  };
  const seek = (h: number) => engine.setEnv({ time: h, daySpeed: 0 }, false);
  /** writes the readings down again; a drag is one step to undo */
  const write = (what: string, keys: ForecastKey[], time: number) => {
    const f = forecast!, own = SCENARIOS.find((s) => s.name === f.name), next: Forecast = { ...f, name: own ? mine(own) : f.name, keys };
    engine.setEnv({ forecast: next, time, daySpeed: 0 }, grabbed.current !== what);
    grabbed.current = what;
  };
  const near = forecast?.keys.reduce<ForecastKey | null>((best, k) => (Math.abs(k.h - hour) < NEAR && (!best || Math.abs(k.h - hour) < Math.abs(best.h - hour)) ? k : best), null) ?? null;
  const setField = (f: keyof Observation, v: number) => {
    const { keys } = forecast!;
    if (near) return write(f, keys.map((k) => (k === near ? { ...k, [f]: v } : k)), Math.min(23.99, near.h));
    const h = Math.round(hour * 12) / 12;
    write(f, [...keys, { ...observe(keys, h), h, [f]: v }].sort((a, b) => a.h - b.h), h);
  };
  const r = day?.at(hour);
  return (
    <div data-tour="forecast" className="space-y-2 short:space-y-1.5">
      <div className={clsx('text-[13px] font-semibold', dark ? 'text-white/85' : 'text-ink/80')}>A day of weather</div>
      <div className="dd-scroll-x -mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5" role="radiogroup" aria-label="A day of weather">
        {[null, ...SCENARIOS].map((s) => {
          const on = s ? forecast?.name === s.name || forecast?.name === mine(s) : !forecast;
          return (
            <button key={s?.id ?? 'none'} type="button" role="radio" aria-checked={on} data-forecast={s?.id ?? 'none'} title={s?.note ?? 'The weather stays as you set it'} onClick={() => run(s)}
              className={clsx('flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2 font-display text-[12px] font-semibold transition active:scale-95 [@media(pointer:coarse)]:h-10',
                on ? 'bg-amber-300 text-ink' : dark ? 'bg-white/[0.08] text-white/80 hover:bg-white/15' : 'bg-white text-ink/75 ring-1 ring-black/10 hover:bg-black/[0.03]')}>
              <span aria-hidden className="text-[15px] leading-none">{s?.emoji ?? '⏸️'}</span>{s?.name ?? 'Off'}
            </button>
          );
        })}
      </div>
      {day && r && (
        <>
          <div className="flex items-center gap-2">
            <button type="button" aria-label={daySpeed ? 'Pause the day' : 'Let the day run'} title={daySpeed ? 'Pause the day' : 'Let the day run'} data-tour="forecast-play" onClick={() => { uiSound('tick'); engine.setEnv({ daySpeed: daySpeed ? 0 : PACE }, false); }}
              className={clsx('grid h-8 w-8 shrink-0 place-items-center rounded-xl [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10', dark ? 'bg-white/15 text-white' : 'bg-ink text-white')}>
              {daySpeed ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            </button>
            <div className="min-w-0 leading-tight"><div className="truncate font-display text-[13.5px] font-bold">{r.label}</div><div className={clsx('truncate text-[11px]', dark ? 'text-white/60' : 'text-ink/60')}>{forecast!.name}, {timeLabel(hour)}</div></div>
          </div>
          <DayChart day={day} hour={hour} height={edit ? 132 : 112} onSeek={seek} onMove={edit ? (k, h) => write('move', forecast!.keys.map((q) => (q === k ? { ...q, h } : q)), Math.min(23.99, h)) : undefined} />
          <Reading r={r} before={day.at(Math.max(0, hour - 3))} />
          {edit && (
            <details className="rounded-xl bg-black/[0.03] p-2" data-tour="forecast-edit" onPointerUp={() => { grabbed.current = ''; }} onKeyUp={() => { grabbed.current = ''; }}>
              <summary className="cursor-pointer font-display text-[13px] font-semibold text-ink/70">✏️ Change this day</summary>
              <p className="my-1.5 text-[11.5px] leading-snug text-ink/60">Move a slider to change the weather at {timeLabel(hour)}. The diamonds on the chart are the readings the day is made of; drag them to another hour.</p>
              <div className="space-y-2">{FIELDS.map((x) => <Slider key={x.f} label={x.label} value={+r[x.f].toFixed(2)} min={x.min} max={x.max} step={x.step} format={x.show} onChange={(v) => setField(x.f, v)} />)}</div>
              <Btn size="sm" className="mt-2" disabled={!near || forecast!.keys.length < 3} onClick={() => { grabbed.current = ''; write('remove', forecast!.keys.filter((k) => k !== near), hour); grabbed.current = ''; }}><Trash2 size={13} /> Remove the reading at {timeLabel(near?.h ?? hour)}</Btn>
            </details>
          )}
        </>
      )}
    </div>
  );
}
