import { useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Search, Lock, X } from 'lucide-react';
import { CATALOG, CATEGORY_META, homeOf } from 'world-engine/assets/catalog';
import type { AssetDef } from 'world-engine/assets/types';
import { roleOf, ROLE_META } from 'world-engine/assets/foodweb';
import { BIOMES, BIOME_BY_ID } from 'world-engine/biomes/templates';
import { AVATARS, BADGES, levelOf, updateProfile, type Profile } from '../../game/progress';
import { AssetThumb } from '../AssetThumb';
import { Meter, TabStrip } from '../common';
import { uiSound } from '../feedback';
import { useLayout } from '../shell';
import { LevelRing } from './Hud';
import { useProfile } from './useGame';
import { SpeciesSheet } from '../species/SpeciesSheet';
import { loadSpeciesMedia } from '../species/media';

const LIVING = CATALOG.filter((d) => d.living !== false && d.category !== 'habitats');
/** "Savanna" for "African Savanna": a habitat's name short enough for a tile */
const SHORT_BIOME = Object.fromEntries(BIOMES.map((b) => [b.id, b.name.replace(/^(African|Tropical|Temperate|Prairie|Arctic|Boreal|Rocky|Coastal|Coral|Wetland|Backyard|Deep-Sea) /, '')]));

export interface RangerStat { value: number; of: number; label: string; onClick?: () => void }

/**
 * The ranger's card, on the home screen and at the top of the Field journal: avatar (tap to change), name, level
 * and XP, and three numbers. `size` steps it down for short screens (`mini` leaves the numbers out); `row` puts the
 * numbers beside the name, for wide or short panels.
 */
export function RangerCard({ stats, size = 'full', row }: { stats: RangerStat[]; size?: 'full' | 'compact' | 'tight' | 'mini'; row?: boolean }) {
  const p = useProfile();
  const L = levelOf(p.xp);
  const [pick, setPick] = useState(false);
  const compact = size !== 'full', tight = size === 'tight' || size === 'mini', mini = size === 'mini';
  const statTiles = !mini && (
    <div className={clsx('grid grid-cols-3 gap-1.5 text-center', row ? 'w-[min(46%,330px)] shrink-0' : tight ? 'mt-2' : 'mt-2.5')}>
      {stats.map((s) => {
        const Tag = s.onClick ? 'button' : 'div';
        return (
          <Tag key={s.label} {...(s.onClick ? { type: 'button' as const, onClick: s.onClick } : {})}
            className={clsx('min-w-0 rounded-xl bg-white/[0.08] px-1.5', s.onClick && 'transition hover:bg-white/[0.14]', tight ? 'py-1' : 'py-1.5')}>
            <div className={clsx('font-display font-bold tabular-nums', tight ? 'text-sm' : 'text-base')}>{s.value}<span className="text-xs opacity-60">/{s.of}</span></div>
            <div className="truncate text-[10px] font-bold uppercase tracking-wider text-amber-200">{s.label}</div>
          </Tag>
        );
      })}
    </div>
  );
  return (
    <div className={clsx('dd-card-dark rounded-[22px] text-white', tight ? 'p-2.5' : compact ? 'p-3' : 'p-3.5')}>
      <div className={clsx('flex items-center', row ? 'gap-3' : 'gap-2.5')}>
        <button type="button" aria-expanded={pick} aria-label="Choose your ranger avatar" onClick={() => setPick((v) => !v)}
          className={clsx('grid shrink-0 place-items-center bg-gradient-to-br from-amber-200 to-amber-400 shadow-[0_3px_0_#b77d12] transition active:translate-y-0.5', tight ? 'h-10 w-10 rounded-[14px] text-2xl' : 'h-11 w-11 rounded-[16px] text-[26px]')}>
          {p.avatar}
        </button>
        <div className="min-w-0 flex-1">
          <input value={p.name} onChange={(e) => updateProfile({ name: e.target.value.slice(0, 24) })} placeholder="Your ranger name" aria-label="Ranger name"
            className={clsx('w-full rounded-lg bg-transparent font-display font-bold outline-none placeholder:opacity-50 focus:bg-white/10', tight ? 'text-[15px] leading-tight' : 'text-base sm:text-lg')} />
          <div className="font-display text-xs font-bold text-amber-300">Level {L.level} · {L.rank}</div>
          <Meter value={L.frac} track="bg-white/12" thick={!tight} className={tight ? 'mt-1' : 'mt-1.5'} />
        </div>
        {row && statTiles}
        <LevelRing xp={p.xp} size={tight ? 36 : 42} stroke={4} />
      </div>
      {pick && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {AVATARS.map((a) => (
            <button key={a} type="button" onClick={() => { updateProfile({ avatar: a }); setPick(false); }}
              className={clsx('grid h-9 w-9 place-items-center rounded-xl text-xl transition hover:scale-110', a === p.avatar ? 'bg-amber-300/40 ring-2 ring-amber-300' : 'bg-white/10')}>{a}</button>
          ))}
        </div>
      )}
      {!row && statTiles}
    </div>
  );
}

type Cat = 'animals' | 'plants' | 'fungi';
const CATS: Cat[] = ['animals', 'plants', 'fungi'];

/**
 * The Field journal: the ranger's card, then the collection. Species are grouped as in the library, each group with
 * how much of it is found; found ones show their 3D portrait on a card edged in their food-web colour, the rest a
 * silhouette with a habitat to look in. Badges are the other tab. The tabs and filters stay at the top while the
 * collection scrolls under them; the journal scrolls itself, so it fills whatever panel or tray holds it.
 */
export function Journal({ initialTab = 'species' }: { initialTab?: 'species' | 'badges' }) {
  const p = useProfile();
  const { wide, landscape } = useLayout();
  // wide and short panels: the numbers beside the name, the tabs beside the filters
  const row = wide || landscape;
  const [tab, setTab] = useState<'species' | 'badges'>(initialTab);
  const [cat, setCat] = useState<Cat>('animals');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState<AssetDef | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // the photos and descriptions, ready by the time a card is opened
  useEffect(() => { void loadSpeciesMedia(); }, []);
  const found = useMemo(() => new Set(p.discovered), [p.discovered]);
  const s = q.trim().toLowerCase();
  const list = useMemo(() => LIVING.filter((d) => (s ? found.has(d.id) && (d.name + ' ' + (d.info.scientific ?? '')).toLowerCase().includes(s) : d.category === cat)), [cat, s, found]);
  const byGroup = useMemo(() => {
    const m = new Map<string, AssetDef[]>();
    for (const d of list) { if (!m.has(d.group)) m.set(d.group, []); m.get(d.group)!.push(d); }
    return [...m.entries()];
  }, [list]);
  const countIn = (c: Cat) => { const all = LIVING.filter((d) => d.category === c); return [all.filter((d) => found.has(d.id)).length, all.length] as const; };
  const foundAll = LIVING.filter((d) => found.has(d.id)).length;
  // switching what is shown starts it under the tabs, not where the last list was scrolled to
  const toTop = () => { const sc = scroller.current, b = bar.current; if (sc && b && sc.scrollTop > b.offsetTop) sc.scrollTop = b.offsetTop; };
  const pickTab = (t: 'species' | 'badges') => { setTab(t); uiSound('tick'); requestAnimationFrame(toTop); };
  const stats: RangerStat[] = [
    { value: foundAll, of: LIVING.length, label: 'Species', onClick: () => pickTab('species') },
    { value: p.badges.length, of: BADGES.length, label: 'Badges', onClick: () => pickTab('badges') },
    { value: p.biomesBuilt.length, of: BIOMES.length - 1, label: 'Habitats' },
  ];
  return (
    <div ref={scroller} className="absolute inset-0 overflow-y-auto overscroll-contain" data-tour="journal">
      <div className="mx-auto max-w-[1100px] px-3 pb-[var(--tray-pb,16px)] pt-2.5 sm:px-5">
        <RangerCard stats={stats} size="tight" row={row} />
        <div ref={bar} className={clsx('sticky top-0 z-10 -mx-3 mt-1 bg-[#fbf8f1]/95 px-3 pb-2 pt-2 backdrop-blur-md sm:-mx-5 sm:px-5', row ? 'flex items-center gap-2' : 'space-y-2')}>
          <TabStrip label="Field journal" value={tab} onChange={pickTab} className={row ? 'w-[min(40%,320px)] shrink-0' : undefined}
            tabs={[{ id: 'species', label: 'Species', icon: '📖', count: `${foundAll}/${LIVING.length}` }, { id: 'badges', label: 'Badges', icon: '🏅', count: `${p.badges.length}/${BADGES.length}` }]} />
          {tab === 'species' && (searching ? (
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <div className="relative min-w-0 flex-1">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
                <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your discoveries…" aria-label="Search your discoveries" className="dd-input h-11 pl-9" type="search" />
              </div>
              <button type="button" onClick={() => { setSearching(false); setQ(''); }} aria-label="Close the search" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-black/[0.05] text-ink/60 hover:bg-black/10"><X size={18} /></button>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              {CATS.map((c) => {
                const [a, b] = countIn(c);
                const on = cat === c;
                return (
                  <button key={c} type="button" aria-pressed={on} onClick={() => { setCat(c); uiSound('tick'); requestAnimationFrame(toTop); }}
                    className={clsx('flex h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-xl leading-tight transition sm:flex-row sm:gap-1.5', on ? 'dd-3d bg-ink text-white [--edge:#000]' : 'bg-white text-ink/75 ring-1 ring-black/10 hover:bg-black/[0.03]')}>
                    <span className="truncate font-display text-[13px] font-semibold">{CATEGORY_META[c].emoji} {CATEGORY_META[c].label}</span>
                    <span className={clsx('text-[10.5px] font-bold tabular-nums sm:text-[11.5px]', on ? 'text-white/65' : 'text-ink/45')}>{a}/{b}</span>
                  </button>
                );
              })}
              <button type="button" onClick={() => { setSearching(true); uiSound('tick'); }} aria-label="Search your discoveries" title="Search your discoveries"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-ink/65 ring-1 ring-black/10 hover:bg-black/[0.03]"><Search size={18} /></button>
            </div>
          ))}
        </div>
        {tab === 'badges' ? <Badges have={p.badges} /> : (
          <>
            {byGroup.map(([g, items]) => {
              const n = items.filter((d) => found.has(d.id)).length;
              return (
                <section key={g} className="mt-3 first:mt-1.5" aria-label={g}>
                  <div className="mb-1.5 flex items-center gap-2 px-0.5">
                    <h3 className="shrink-0 font-display text-[12px] font-bold uppercase tracking-wider text-ink/55">{g}</h3>
                    <Meter value={n / items.length} className="min-w-[40px] max-w-[160px] flex-1" />
                    <span className="shrink-0 text-[11.5px] font-bold tabular-nums text-ink/45">{n}/{items.length}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 min-[520px]:grid-cols-5 sm:grid-cols-6 sm:gap-2 md:grid-cols-7 lg:grid-cols-9">
                    {items.map((d) => <SpeciesTile key={d.id} d={d} got={found.has(d.id)} big={wide} onOpen={() => { uiSound('pop'); setOpen(d); }} />)}
                  </div>
                </section>
              );
            })}
            {byGroup.length === 0 && (
              <p className="py-8 text-center text-sm text-ink/55">{s ? `None of your discoveries match “${q.trim()}”.` : 'Nothing here yet.'} Tap living things in Explore to add them to your journal.</p>
            )}
          </>
        )}
      </div>
      {/* (a sheet of its own on top of the journal, with its own ✕: Back closes just the card) */}
      <SpeciesSheet def={open} onClose={() => setOpen(null)} />
    </div>
  );
}

/** a species in the collection: its portrait once found, a silhouette and where to look until then */
function SpeciesTile({ d, got, big, onOpen }: { d: AssetDef; got: boolean; big?: boolean; onOpen: () => void }) {
  const rm = ROLE_META[roleOf(d)];
  const where = homeOf(d).map((b) => BIOME_BY_ID[b]).filter(Boolean);
  const hint = where.length ? `${where[0].emoji} ${SHORT_BIOME[where[0].id]}` : '🌍 Anywhere';
  if (!got) {
    return (
      <div className="relative flex min-w-0 flex-col items-center rounded-2xl bg-black/[0.045] px-1 pb-1.5 pt-1 text-center" title={`Not discovered yet — look in: ${where.map((b) => `${b.emoji} ${b.name}`).join(', ') || 'any habitat'}`}>
        <AssetThumb id={d.id} emoji={d.emoji} size={big ? 56 : 46} silhouette />
        <span className="font-display text-[11px] font-bold leading-tight text-ink/30" aria-hidden>???</span>
        <span className="mt-0.5 max-w-full truncate text-[9.5px] font-semibold leading-tight text-ink/40">{hint}</span>
        <span className="sr-only">Not discovered yet. Look in {where.map((b) => b.name).join(', ') || 'any habitat'}.</span>
      </div>
    );
  }
  return (
    <button type="button" onClick={onOpen} title={`${d.name} — ${rm.label}`}
      className="dd-tile relative flex min-w-0 flex-col items-center rounded-2xl bg-white px-1 pb-1.5 pt-1 text-center shadow-[0_1px_0_rgba(0,0,0,.04),0_4px_10px_-6px_rgba(70,48,20,.35)] ring-1 ring-black/[0.06]"
      style={{ boxShadow: `inset 0 -3px 0 ${rm.color}` }}>
      <AssetThumb id={d.id} emoji={d.emoji} size={big ? 56 : 46} />
      <span className="line-clamp-2 text-[11px] font-bold leading-tight text-ink/85">{d.name}</span>
    </button>
  );
}

function Badges({ have }: { have: string[] }) {
  const got = BADGES.filter((b) => have.includes(b.id)).length;
  return (
    <div className="mt-1.5 space-y-2.5">
      <div className="flex items-center gap-2 px-0.5">
        <span className="font-display text-[13px] font-bold text-ink/70">{got} of {BADGES.length} earned</span>
        <Meter value={got / BADGES.length} className="max-w-[200px] flex-1" />
      </div>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 lg:grid-cols-5">
        {BADGES.map((b) => {
          const on = have.includes(b.id);
          return (
            <div key={b.id} className={clsx('flex min-w-0 flex-col items-center rounded-2xl px-1.5 pb-2.5 pt-2.5 text-center', on ? 'bg-white shadow-sm ring-1 ring-black/5' : 'bg-black/[0.04]')}>
              <div className={clsx('dd-medal-badge grid h-12 w-12 place-items-center rounded-full text-2xl sm:h-14 sm:w-14 sm:text-[28px]', !on && 'opacity-40 grayscale')} style={{ ['--b' as string]: b.color }}>{on ? b.emoji : <Lock size={19} className="text-white/85" />}</div>
              <div className={clsx('mt-2 font-display text-[12.5px] font-semibold leading-tight', !on && 'text-ink/55')}>{b.name}</div>
              <div className="mt-0.5 text-[11px] leading-snug text-ink/55">{b.how}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** "12/306 species · 3/16 badges" */
export function journalSummary(p: Readonly<Profile>) {
  const found = p.discovered.filter((id) => LIVING.some((d) => d.id === id)).length;
  return `${found}/${LIVING.length} species · ${p.badges.length}/${BADGES.length} badges`;
}

