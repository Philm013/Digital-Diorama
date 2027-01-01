import { useMemo, useState, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { Check, ChevronDown, Crosshair, Dices, Lock, Map as MapIcon, Wand2 } from 'lucide-react';
import { getDef } from 'world-engine/assets/catalog';
import { b64ToBytes } from 'world-engine/core/types';
import type { Made } from 'world-engine/region/maker';
import { placePicture } from 'world-engine/region/pictures';
import { PLACES, placeById, planWithLand, planWithPlace, planWithSize, type Place } from 'world-engine/region/places';
import type { Aspect, Finding, Review } from 'world-engine/region/review';
import type { Landform, Mark, RegionPlan } from 'world-engine/region/types';
import { LANDFORMS, LAND_SIZES, MARKS, MEASURES, PEOPLE, RIVERS, heightsOf, inWords } from 'world-engine/region/words';
import { WORKS, hinders, type Works } from 'world-engine/region/works';
import { habitatUnlocked, showLocked } from '../../game/unlocks';
import { useProfile } from '../game/useGame';
import { AssetThumb } from '../AssetThumb';
import { Btn, Kicker, Meter, Segmented, Slider, Toggle } from '../common';
import { uiSound } from '../feedback';
import { markEmoji, markName, type Tool } from './WorldMap';
import type { ChangePlan } from './usePlan';

export interface StepProps {
  plan: RegionPlan; change: ChangePlan; made: Made | null; /** the land shown is that of the plan as it is now */ ready: boolean;
  tool: Tool | null; onTool: (t: Tool | null) => void; picked: number | null; onPick: (i: number | null) => void;
  onShow: (at: [number, number]) => void;
  names: boolean; setNames: (on: boolean) => void; nature: boolean; setNature: (on: boolean) => void;
}

const dice = () => 1 + Math.floor(Math.random() * 9999);
function Head({ title, children }: { title: string; children: ReactNode }) {
  return <div><h2 className="font-display text-[21px] font-bold leading-tight">{title}</h2><p className="mt-0.5 text-[13px] leading-snug text-ink/60">{children}</p></div>;
}
export function Group({ title, right, children }: { title: ReactNode; right?: ReactNode; children: ReactNode }) {
  return <section><div className="mb-1.5 flex items-center justify-between gap-2"><Kicker>{title}</Kicker>{right}</div>{children}</section>;
}
/** one of a few choices that exclude each other */
function Choice({ on, onClick, emoji, name, about, title }: { on: boolean; onClick: () => void; emoji?: ReactNode; name: ReactNode; about?: ReactNode; title?: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} title={title} onClick={() => { onClick(); uiSound('tick'); }}
      className={clsx('flex min-h-[52px] min-w-0 flex-col items-center justify-center rounded-xl px-1.5 py-1.5 text-center ring-1 transition', on ? 'bg-ink text-white ring-ink' : 'bg-white text-ink/80 ring-black/10 hover:bg-black/[0.03]')}>
      {emoji && <span className="text-[19px] leading-none">{emoji}</span>}
      <span className={clsx('font-display text-[13px] font-bold leading-tight', emoji && 'mt-1')}>{name}</span>
      {about && <span className={clsx('mt-0.5 text-[10.5px] font-semibold leading-tight', on ? 'text-white/70' : 'text-ink/50')}>{about}</span>}
    </button>
  );
}
/** the sliders of a step, in words rather than numbers */
function Measures({ plan, change, keys }: { plan: RegionPlan; change: ChangePlan; keys: (typeof MEASURES)[number]['key'][] }) {
  return (
    <div className="space-y-2.5">
      {keys.map((key) => {
        const m = MEASURES.find((q) => q.key === key)!, high = key === 'height', [low, top] = high ? heightsOf(plan) : [0, 1];
        return <Slider key={key} label={<span><span className="mr-1.5">{m.emoji}</span>{m.name}</span>} value={plan[key]} min={low} max={top} step={high ? (top > 20 ? 1 : 0.2) : 0.01} format={(v) => (high ? `${Math.round(v * 10) / 10} m` : inWords(m.words, v))} onChange={(v, first) => change({ [key]: v }, first)} />;
      })}
    </div>
  );
}
/** something a land can have, to switch on and off, with what came of it and a way to see where it is */
function SwitchCard({ emoji, name, on, barred, warn, onToggle, onShow, children }: { emoji: string; name: string; on: boolean; /** it cannot be had here */ barred?: boolean; warn?: boolean; onToggle: () => void; onShow?: () => void; children: ReactNode }) {
  return (
    <div className={clsx('flex items-center gap-2 rounded-2xl p-1.5 pr-2 ring-1 transition', on ? 'bg-[#ffd75e]/25 ring-[#e0a526]' : 'bg-white ring-black/10', barred && 'opacity-60')}>
      <button type="button" role="switch" aria-checked={on} aria-label={name} disabled={barred} onClick={() => { onToggle(); uiSound('tick'); }} className="flex min-w-0 flex-1 items-center gap-2.5 text-left disabled:cursor-not-allowed">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-black/[0.04] text-[22px]">{emoji}</span>
        <span className="min-w-0 flex-1"><span className="block truncate font-display text-[14px] font-bold leading-tight">{name}</span><span className={clsx('line-clamp-2 text-[11.5px] font-semibold leading-snug', warn ? 'text-[#a4560a]' : 'text-ink/55')}>{children}</span></span>
        <span className={clsx('grid h-6 w-6 shrink-0 place-items-center rounded-full ring-1', on ? 'bg-[#3bb34a] text-white ring-[#2c8a39]' : 'bg-white text-transparent ring-black/20')}><Check size={15} strokeWidth={3.2} /></span>
      </button>
      {on && onShow && <button type="button" title="Show it on the map" aria-label={`Show the ${name.toLowerCase()} on the map`} onClick={onShow} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-ink/60 hover:bg-black/5"><Crosshair size={17} /></button>}
    </div>
  );
}
/** the tools that put things on the map by hand, and what has been put there with them */
function MapTools({ kinds, plan, tool, onTool, picked, onPick, title = 'Put it on the map yourself', children }: { kinds: Mark['kind'][]; title?: string; children?: ReactNode } & Pick<StepProps, 'plan' | 'tool' | 'onTool' | 'picked' | 'onPick'>) {
  const placed = plan.marks.map((m, i) => ({ m, i })).filter(({ m }) => kinds.includes(m.kind));
  return (
    <Group title={title}>
      <div className={clsx('grid gap-1.5', kinds.length > 2 ? 'grid-cols-3' : 'grid-cols-2')}>
        {kinds.filter((k) => k !== 'landmark' && k !== 'site').map((kind) => {
          const on = tool?.kind === kind, { name, emoji, about } = MARKS[kind];
          return (
            <button key={kind} type="button" aria-pressed={on} title={about} onClick={() => { onTool(on ? null : { kind }); onPick(null); uiSound('tick'); }}
              className={clsx('flex h-[58px] flex-col items-center justify-center rounded-xl ring-1 transition', on ? 'bg-[#ffd75e] ring-[#c99a12]' : 'bg-white ring-black/10 hover:bg-black/[0.03]')}>
              <span className="text-[20px] leading-none">{emoji}</span><span className="mt-1 font-display text-[12.5px] font-bold leading-none">{name}</span>
            </button>
          );
        })}
        {children}
      </div>
      {placed.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1" aria-label="On the map">
          {placed.map(({ m, i }) => <button key={i} type="button" onClick={() => { onTool(null); onPick(i === picked ? null : i); uiSound('tick'); }} className={clsx('flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-bold ring-1 transition', i === picked ? 'bg-ink text-white ring-ink' : 'bg-white text-ink/75 ring-black/10')}><span>{markEmoji(m as Tool)}</span>{markName(m as Tool)}</button>)}
        </div>
      )}
    </Group>
  );
}

/* ------------------------------------------------------------------ 1: the country, its size */

export function PlaceStep({ plan, change }: StepProps) {
  const profile = useProfile(), open = PLACES.filter((p) => habitatUnlocked(p.biome, profile)), here = placeById(plan.place), wide = plan.depth < plan.width, long = Math.max(plan.width, plan.depth);
  const size = (s: number, w = wide) => change((p) => planWithSize(p, s, w ? Math.round((s * 0.625) / 8) * 8 : s));
  const surprise = () => { const others = open.filter((p) => p.id !== plan.place), p = others[Math.floor(Math.random() * others.length)] ?? here; uiSound('pop'); change((was) => ({ ...planWithPlace({ ...was, marks: [] }, p.id), seed: dice() })); };
  return (
    <div className="space-y-4">
      <Head title="Where in the world?">Every country has its own plants, animals and buildings. They belong together, the way they do in nature.</Head>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Country">
        {PLACES.map((p) => <PlaceTile key={p.id} place={p} on={p.id === plan.place} locked={!habitatUnlocked(p.biome, profile)} onClick={() => { if (!habitatUnlocked(p.biome, profile)) { showLocked({ habitat: p.biome }); return; } if (p.id !== plan.place) change((was) => planWithPlace(was, p.id)); uiSound('pop'); }} />)}
      </div>
      <Group title="How large">
        <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="How large">
          {LAND_SIZES.map((s) => <Choice key={s.size} on={s.size === long} onClick={() => size(s.size)} name={s.name} about={`${s.size} m`} title={s.about} />)}
        </div>
        <p className="mt-1.5 text-[12px] font-semibold text-ink/55">{LAND_SIZES.find((s) => s.size === long)?.about ?? `${plan.width} × ${plan.depth} m`}. {long >= 384 && 'Larger lands take longer to open and to draw.'}</p>
        <div className="mt-2"><Segmented size="sm" value={wide ? 'wide' : 'square'} onChange={(v) => size(long, v === 'wide')} options={[{ value: 'square', label: '⬜ Square' }, { value: 'wide', label: '▭ Wide' }]} /></div>
      </Group>
      <Group title="Another one like it">
        <div className="flex gap-2">
          <Btn className="flex-1" onClick={() => { change({ seed: dice() }); uiSound('pop'); }}><Dices size={18} /> Another land</Btn>
          <Btn className="flex-1" onClick={surprise}><Wand2 size={17} /> Surprise me</Btn>
        </div>
        <label className="mt-2 flex items-center justify-between gap-3 text-[12.5px] font-semibold text-ink/65">
          <span>Land number <span className="font-normal text-ink/50">(the same number gives the same land)</span></span>
          <input className="dd-input h-9 w-24 text-right font-bold tabular-nums" inputMode="numeric" value={plan.seed} onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, '').slice(0, 6) || '0', 10); change({ seed: n }); }} />
        </label>
      </Group>
    </div>
  );
}
function PlaceTile({ place: p, on, locked, onClick }: { place: Place; on: boolean; locked: boolean; onClick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} title={p.about} aria-label={`${p.name}, ${p.where}${locked ? ' (locked)' : ''}`}
      className={clsx('dd-tile-card group relative flex min-w-0 flex-col overflow-hidden rounded-2xl text-left', on && '!outline-[3px] !outline-[#ffb020]')}>
      <span className="relative block aspect-[16/9.5] w-full overflow-hidden bg-[#cfdcc4]">
        <img src={placePicture(p.id)} alt="" loading="lazy" decoding="async" className={clsx('h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]', locked && 'opacity-60 grayscale')} />
        {on && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-[#ffb020] text-white shadow"><Check size={15} strokeWidth={3.2} /></span>}
        {locked && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-[#ffd75e] text-[#3d2a00] shadow"><Lock size={12} strokeWidth={3} /></span>}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 px-2 py-1.5">
        <span className="text-[18px] leading-none">{p.emoji}</span>
        <span className="min-w-0"><span className="block truncate font-display text-[13.5px] font-bold leading-tight">{p.name}</span><span className="block truncate text-[11px] font-semibold text-ink/50 first-letter:uppercase">{p.where}</span></span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ 2: the land and its water */

export function LandStep(q: StepProps) {
  const { plan, change } = q, place = placeById(plan.place);
  return (
    <div className="space-y-4">
      <Head title="Shape the land">Rain and rivers carve what you choose here: slopes wear down, streams gather into rivers and fill the hollows.</Head>
      <Group title="Kind of land">
        <div className={clsx('grid gap-1.5', place.lands.length % 3 ? 'grid-cols-2' : 'grid-cols-3')} role="radiogroup" aria-label="Kind of land">
          {place.lands.map((id: Landform) => <Choice key={id} on={plan.land === id} onClick={() => { if (id !== plan.land) change((p) => planWithLand(p, id)); }} emoji={LANDFORMS[id].emoji} name={LANDFORMS[id].name} about={LANDFORMS[id].about} />)}
        </div>
      </Group>
      <Measures plan={plan} change={change} keys={['height', 'rugged']} />
      <Group title="Its river">
        <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Its river">{RIVERS.map((name, river) => <Choice key={name} on={plan.river === river} onClick={() => change({ river })} name={name} />)}</div>
      </Group>
      <Measures plan={plan} change={change} keys={['lakes']} />
      <MapTools {...q} kinds={['mountain', 'hill', 'plateau', 'hollow', 'lake', 'river']} />
    </div>
  );
}

/* ------------------------------------------------------------------ 3: plants and animals */

export function NatureStep(q: StepProps) {
  const { plan, change, made, nature, setNature, onShow } = q, region = made?.region;
  const grows = useMemo(() => {
    if (!region) return [];
    const n = new Map<number, number>(), grid = b64ToBytes(region.zones.grid);
    for (const k of grid) n.set(k, (n.get(k) ?? 0) + 1);
    return region.zones.names.map((z, i) => ({ ...z, share: (n.get(i) ?? 0) / grid.length })).filter((z) => z.share > 0.004).sort((a, b) => b.share - a.share);
  }, [region]);
  const lives = useMemo(() => {
    const by = new Map<string, { n: number; at: [number, number]; name?: string }>();
    for (const i of region?.items ?? []) if (i.role === 'animal') { const q2 = by.get(i.asset); if (q2) q2.n++; else by.set(i.asset, { n: 1, at: [i.x, i.z], name: i.name }); }
    return [...by].map(([id, v]) => ({ id, def: getDef(id), ...v })).filter((v) => v.def).sort((a, b) => b.n - a.n);
  }, [region]);
  return (
    <div className="space-y-4">
      <Head title="Bring it to life">Plants settle where the ground suits them: reeds by the water, pines on the heights. The animals come to where they find food and shelter.</Head>
      <Measures plan={plan} change={change} keys={['woods', 'flowers', 'rocks', 'wildlife']} />
      <MapTools {...q} kinds={['wood', 'clearing']} />
      {grows.length > 0 && (
        <Group title="What grows where">
          <Toggle label="Show it on the map" checked={nature} onChange={setNature} />
          <ul className="mt-1 space-y-1">
            {grows.map((z) => <li key={z.id} className="flex items-center gap-2 text-[12.5px] font-semibold text-ink/75"><span className="h-3.5 w-3.5 shrink-0 rounded-[5px] ring-1 ring-black/15" style={{ background: z.colour }} /><span className="min-w-0 flex-1 truncate">{z.name}</span><Meter value={z.share / grows[0].share} color={z.colour} className="w-16" /><span className="w-9 text-right tabular-nums text-ink/50">{z.share < 0.01 ? '<1' : Math.round(z.share * 100)}%</span></li>)}
          </ul>
        </Group>
      )}
      {lives.length > 0 && (
        <Group title={`Who lives here (${lives.length} kinds)`}>
          <div className="grid grid-cols-4 gap-1.5">
            {lives.map(({ id, def, n, at, name }) => (
              <button key={id} type="button" title={`${name ?? def!.name}: show one on the map`} onClick={() => { onShow(at); uiSound('tick'); }} className="relative flex min-w-0 flex-col items-center rounded-xl bg-white p-1 ring-1 ring-black/[0.07] transition hover:bg-black/[0.02]">
                <AssetThumb id={id} emoji={def!.emoji} size={46} />
                <span className="line-clamp-2 text-center text-[10.5px] font-bold leading-tight text-ink/70">{name ?? def!.name}</span>
                {n > 1 && <span className="absolute right-1 top-1 rounded-full bg-black/[0.06] px-1 text-[10px] font-bold tabular-nums text-ink/60">{n}</span>}
              </button>
            ))}
          </div>
        </Group>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ 4: the people */

export function PeopleStep(q: StepProps) {
  const { plan, change, made, ready, tool, onTool, onPick, onShow, names, setNames } = q, place = placeById(plan.place), [choosing, setChoosing] = useState(false), [more, setMore] = useState(false);
  const typical = place.works.map((id) => WORKS.find((w) => w.id === id)).filter((w): w is Works => !!w && !w.armed), others = WORKS.filter((w) => !w.armed && !place.works.includes(w.id));
  const buildings = useMemo(() => [...new Set([...place.heart, ...place.outposts, ...place.homes, ...place.farm].map((b) => b[0]))].map(getDef).filter((d) => !!d), [place]);
  const site = (w: Works) => plan.marks.some((m) => m.kind === 'site' && m.asset === w.id), on = (w: Works) => !!plan.works?.includes(w.id) || site(w);
  const toggle = (w: Works) => change((p) => (on(w) ? { ...p, works: (p.works ?? []).filter((id) => id !== w.id), marks: p.marks.filter((m) => !(m.kind === 'site' && m.asset === w.id)) } : { ...p, works: [...(p.works ?? []), w.id] }));
  const tile = (w: Works) => {
    const active = on(w), why = active ? null : hinders(w, plan), at = made?.region.sites.find((s) => s.id === w.id), none = active && ready && !at;
    return <SwitchCard key={w.id} emoji={w.emoji} name={w.name} on={active} barred={!!why} warn={none || !!why} onToggle={() => toggle(w)} onShow={at && (() => onShow([at.x, at.z]))}>{none ? 'No room was found for it on this land' : why ? `It ${why}` : w.about}</SwitchCard>;
  };
  // its railway, as the land turned out
  const rail = !!plan.rail || plan.marks.some((m) => m.kind === 'rail'), line = made?.region.roads.find((w) => w.kind === 'rail')?.path, station = made?.region.items.find((i) => i.asset === 'building/railway-station'), lost = rail && ready && !line;
  const along = station ? [station.x, station.z] as const : line?.[line.length >> 1];
  return (
    <div className="space-y-4">
      <Head title="Who lives here?">A village grows where there is water, level ground and a road. Its houses, fields and paths follow from there.</Head>
      <Group title="People">
        <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="People">{PEOPLE.map((name, people) => <Choice key={name} on={plan.people === people} onClick={() => change({ people })} name={<span className="text-[11.5px]">{name}</span>} emoji={['🌿', '🛖', '🏡', '🏘️', '🏙️'][people]} />)}</div>
      </Group>
      <Measures plan={plan} change={change} keys={['farming']} />
      {(place.rail || rail) && (
        <Group title="Getting there">
          <SwitchCard emoji={MARKS.rail.emoji} name={MARKS.rail.name} on={rail} warn={lost} onToggle={() => change((p) => ({ ...p, rail: !rail, marks: rail ? p.marks.filter((m) => m.kind !== 'rail') : p.marks }))} onShow={along && (() => onShow([along[0], along[1]]))}>
            {lost ? 'It found no way through this land: gentler land would help' : rail && ready ? (station ? 'With a station, where its trains stop' : 'Its trains go through without a stop') : 'Trains on wide bends, over bridges and crossings'}
          </SwitchCard>
        </Group>
      )}
      <Group title="Work and leisure">
        <div className="space-y-1.5">
          {typical.map(tile)}
          {more && others.map(tile)}
          {others.length > 0 && <button type="button" onClick={() => setMore(!more)} className="flex h-9 w-full items-center justify-center gap-1 rounded-xl text-[12.5px] font-bold text-ink/60 hover:bg-black/5"><ChevronDown size={16} className={clsx('transition-transform', more && 'rotate-180')} />{more ? 'Only what is at home here' : `${others.length} more, from other countries`}</button>}
        </div>
      </Group>
      <MapTools {...q} kinds={['village', 'farm', 'road', ...(place.rail ? ['rail' as const] : []), 'plot', 'landmark', 'site']}>
        <button type="button" aria-expanded={choosing} onClick={() => { setChoosing(!choosing); uiSound('tick'); }} className={clsx('flex h-[58px] flex-col items-center justify-center rounded-xl ring-1 transition', tool?.kind === 'landmark' ? 'bg-[#ffd75e] ring-[#c99a12]' : choosing ? 'bg-black/[0.06] ring-black/15' : 'bg-white ring-black/10 hover:bg-black/[0.03]')}>
          <span className="text-[20px] leading-none">{MARKS.landmark.emoji}</span><span className="mt-1 flex items-center gap-0.5 font-display text-[12.5px] font-bold leading-none">Building<ChevronDown size={13} className={clsx('transition-transform', choosing && 'rotate-180')} /></span>
        </button>
        {choosing && (
          <div className="col-span-3 rounded-2xl bg-black/[0.035] p-2">
            <p className="mb-1.5 text-[12px] font-semibold text-ink/60">Buildings of {place.where}. Choose one, then tap the map.</p>
            <div className="grid max-h-[300px] grid-cols-4 gap-1.5 overflow-y-auto overscroll-contain">
              {buildings.map((d) => (
                <button key={d.id} type="button" title={d.name} aria-pressed={tool?.asset === d.id} onClick={() => { onTool(tool?.asset === d.id ? null : { kind: 'landmark', asset: d.id }); onPick(null); uiSound('tick'); }} className={clsx('flex min-w-0 flex-col items-center rounded-xl p-1 ring-1 transition', tool?.asset === d.id ? 'bg-[#ffd75e] ring-[#c99a12]' : 'bg-white ring-black/[0.07] hover:bg-black/[0.02]')}>
                  <AssetThumb id={d.id} emoji={d.emoji} size={52} /><span className="line-clamp-2 text-center text-[10.5px] font-bold leading-tight text-ink/70">{d.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </MapTools>
      <Toggle label="Name the buildings on the map" checked={names} onChange={setNames} />
    </div>
  );
}

/* ------------------------------------------------------------------ 5: the review */

const ASPECTS: { id: Aspect; name: string; about: string }[] = [
  { id: 'realism', name: 'Realism', about: 'Land, water and roads behave the way they do in nature' },
  { id: 'accuracy', name: 'Accuracy', about: 'Everything belongs in this country' },
  { id: 'cohesion', name: 'Cohesion', about: 'It hangs together: ways lead to homes, homes lie near water' },
  { id: 'balance', name: 'Balance', about: 'No one thing takes over' },
  { id: 'variety', name: 'Variety', about: 'There is much to discover' },
];
const verdict = (n: number) => (n >= 97 ? 'This land could be real' : n >= 90 ? 'Very good, with little left to do' : n >= 75 ? 'Good, with some loose ends' : 'It needs some work');
const WEIGHT = ['', 'Runs well on most devices', 'Runs well on a computer or a new tablet', 'Needs a fast computer'];
const SHARES: { key: 'water' | 'woods' | 'open' | 'farmed' | 'rock' | 'built'; name: string; colour: string }[] = [
  { key: 'water', name: 'Water', colour: '#3f86d8' }, { key: 'woods', name: 'Woods', colour: '#2f7d3a' }, { key: 'open', name: 'Open land', colour: '#9cc25a' }, { key: 'farmed', name: 'Fields', colour: '#d8a33b' }, { key: 'rock', name: 'Rock', colour: '#8c8a86' }, { key: 'built', name: 'Built on', colour: '#b0573c' },
];

export function CheckStep({ made, ready, change, onShow, children }: StepProps & { children: ReactNode }) {
  const review = made?.review;
  return (
    <div className={clsx('space-y-4 transition-opacity', review && !ready && 'opacity-60')}>
      <Head title="Look it over">{review ? 'Your land is checked against what a real one of its kind is like. What could be better comes with a way to fix it.' : 'As soon as your land is drawn, it is looked over here.'}</Head>
      {review && <ReviewSheet review={review} busy={!ready} onShow={onShow} onFix={(f) => { change((p) => ({ ...p, ...f.fix!.plan })); uiSound('pop'); }} />}
      {children}
    </div>
  );
}
/** what the review says about a land: its score, what could be better (with a way to fix it, where the plan can still be changed), what is right, and what is in it */
export function ReviewSheet({ review, busy = false, onShow, onFix }: { review: Review; busy?: boolean; onShow: (at: [number, number]) => void; onFix?: (f: Finding) => void }) {
  const [all, setAll] = useState(false), { score, aspects, findings, counts, land, pyramid, weight } = review, todo = findings.filter((f) => !f.good), good = findings.filter((f) => f.good), total = pyramid[0] + pyramid[1] + pyramid[2];
  return (
    <>
      <div className="flex items-center gap-3.5 rounded-3xl bg-white p-3 ring-1 ring-black/[0.07]">
        <Ring value={score} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-[15px] font-bold leading-tight">{verdict(score)}</div>
          <div className="mt-1.5 space-y-1">{ASPECTS.map((a) => <div key={a.id} title={a.about} className="flex items-center gap-2 text-[11.5px] font-bold text-ink/65"><span className="w-[62px]">{a.name}</span><Meter value={aspects[a.id] / 100} color={aspects[a.id] >= 90 ? '#3bb34a' : aspects[a.id] >= 70 ? '#e0a526' : '#e0562f'} className="flex-1" /><span className="w-6 text-right tabular-nums">{aspects[a.id]}</span></div>)}</div>
        </div>
      </div>
      {todo.length > 0 && <Group title="What could be better"><div className="space-y-1.5">{todo.map((f, i) => <FindingCard key={i} f={f} busy={busy} onShow={onShow} onFix={onFix && (() => onFix(f))} />)}</div></Group>}
      {good.length > 0 && (
        <Group title="What is right" right={good.length > 3 ? <button type="button" onClick={() => setAll(!all)} className="text-[12px] font-bold text-ink/55 hover:text-ink">{all ? 'Fewer' : `All ${good.length}`}</button> : undefined}>
          <ul className="space-y-1">{(all ? good : good.slice(0, 3)).map((f, i) => <li key={i} className="flex gap-2 text-[12.5px] font-semibold leading-snug text-ink/70"><Check size={16} strokeWidth={3} className="mt-px shrink-0 text-[#3bb34a]" />{f.text}</li>)}</ul>
        </Group>
      )}
      <Group title="What is in it">
        <div className="flex h-4 overflow-hidden rounded-full ring-1 ring-black/10">{SHARES.map((s) => land[s.key] > 0.004 && <span key={s.key} title={`${s.name}: ${Math.round(land[s.key] * 100)}%`} style={{ width: `${land[s.key] * 100}%`, background: s.colour }} />)}</div>
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5">{SHARES.filter((s) => land[s.key] > 0.004).map((s) => <span key={s.key} className="flex items-center gap-1 text-[11.5px] font-semibold text-ink/65"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.colour }} />{s.name} {Math.round(land[s.key] * 100)}%</span>)}</div>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
          {([['🌱', counts.plants.toLocaleString('en-GB'), 'plants', counts.plantKinds], ['🐾', counts.animals, 'animals', counts.animalKinds], ['🏠', counts.buildings, 'buildings', counts.buildingKinds]] as const).map(([e, n, what, kinds]) => (
            <div key={what} className="rounded-xl bg-white px-1 py-1.5 ring-1 ring-black/[0.07]"><div className="font-display text-[16px] font-bold leading-tight tabular-nums">{e} {n}</div><div className="text-[11px] font-semibold text-ink/55">{what}, {kinds} {kinds === 1 ? 'kind' : 'kinds'}</div></div>
          ))}
        </div>
        {total > 0 && <p className="mt-2 text-[12.5px] font-semibold leading-snug text-ink/65">🕸️ {pyramid[0]} plant-eaters feed {pyramid[1]} hunters{pyramid[2] > 0 ? ` and ${pyramid[2]} at the top of the food chain` : ''}.</p>}
        <p className="mt-1 text-[12.5px] font-semibold text-ink/65">{['', '🟢', '🟡', '🟠'][weight]} {WEIGHT[weight]}</p>
      </Group>
    </>
  );
}
function FindingCard({ f, busy, onShow, onFix }: { f: Finding; busy: boolean; onShow: (at: [number, number]) => void; onFix?: () => void }) {
  return (
    <div className="rounded-2xl bg-amber-50 p-2.5 ring-1 ring-amber-200">
      <p className="text-[13px] font-semibold leading-snug text-ink/80">{f.text}</p>
      {((f.fix && onFix) || f.at) && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {f.fix && onFix && <Btn size="sm" variant="go" disabled={busy} onClick={onFix}><Wand2 size={14} /> {f.fix.label}</Btn>}
          {f.at && <Btn size="sm" onClick={() => onShow(f.at!)}><MapIcon size={14} /> Show me</Btn>}
        </div>
      )}
    </div>
  );
}
function Ring({ value }: { value: number }) {
  const r = 31, c = 2 * Math.PI * r;
  return (
    <svg width={82} height={82} viewBox="0 0 82 82" role="img" aria-label={`${value} out of 100`} className="shrink-0">
      <circle cx={41} cy={41} r={r} fill="none" stroke="rgba(0,0,0,.08)" strokeWidth={9} />
      <circle cx={41} cy={41} r={r} fill="none" stroke={value >= 90 ? '#3bb34a' : value >= 70 ? '#e0a526' : '#e0562f'} strokeWidth={9} strokeLinecap="round" strokeDasharray={`${(c * value) / 100} ${c}`} transform="rotate(-90 41 41)" className="transition-[stroke-dasharray] duration-700" />
      <text x={41} y={49} textAnchor="middle" className="fill-ink font-display text-[24px] font-bold">{value}</text>
    </svg>
  );
}
