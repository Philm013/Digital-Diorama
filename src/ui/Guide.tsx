import { useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { CheckCircle2, Circle } from 'lucide-react';
import { useEngine, useEngineVersion, useHome } from './store';
import { Box, Meter, TabStrip } from './common';
import { AssetThumb } from './AssetThumb';
import { uiSound } from './feedback';
import { useLayout } from './shell';
import { useBiomeThumb } from './thumbs';
import { KRAFT_EDGE } from './home/Expeditions';
import { Stars } from './game/Hud';
import { useProfile } from './game/useGame';
import { SpeciesSheet } from './species/SpeciesSheet';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import type { AssetDef } from 'world-engine/assets/types';
import { ROLE_META, roleOf, type Role } from 'world-engine/assets/foodweb';
import { kindsHere, quests, starsFor } from '../game/ecology';
import { speciesAt, type Home } from '../biomes/home';

type Tab = 'habitat' | 'species' | 'checklist';
const ROLES: Role[] = ['producer', 'primary', 'secondary', 'tertiary', 'decomposer'];
const ROLE_GROUP: Record<Role, string> = { producer: 'Producers', primary: 'Plant-eaters', secondary: 'Predators', tertiary: 'Top predators', decomposer: 'Decomposers', abiotic: 'Non-living' };

/**
 * The habitat guide: a field-guide page for the diorama's biome. A painted postcard of it heads three tabs — the
 * habitat itself (climate, where it is, adaptations, threats, words to know, questions to think about), who lives
 * there (its species from the library, with what is in this diorama and what is found), and the quest checklist,
 * which doubles as a rubric. It scrolls itself, so it fills the panel that holds it.
 */
export function Guide() {
  const engine = useEngine();
  useEngineVersion();
  const profile = useProfile();
  const { wide } = useLayout();
  const b = BIOME_BY_ID[engine.doc.biome] ?? BIOME_BY_ID.blank, home = useHome();
  const g = b.guide;
  const list = quests(engine);
  const done = list.filter((x) => x.done).length;
  const [tab, setTab] = useState<Tab>('habitat');
  const [open, setOpen] = useState<AssetDef | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const hero = useBiomeThumb(b.env.backdrop ?? 'meadow', wide ? 1100 : 720, wide ? 260 : 240, true);
  // the species of this habitat or country (the blank box: whatever lives in this diorama)
  const here = useMemo(() => kindsHere(engine), [engine, engine.version]); // eslint-disable-line react-hooks/exhaustive-deps
  const species = useMemo(() => speciesAt(home, here), [home, here]);
  const found = species.filter((d) => profile.discovered.includes(d.id)).length;
  const pick = (t: Tab) => {
    setTab(t);
    uiSound('tick');
    requestAnimationFrame(() => { const sc = scroller.current, br = bar.current; if (sc && br && sc.scrollTop > br.offsetTop) sc.scrollTop = br.offsetTop; });
  };
  return (
    <div ref={scroller} className="absolute inset-0 overflow-y-auto overscroll-contain" data-tour="guide">
      <div className="mx-auto max-w-[1100px] px-3 pb-[var(--tray-pb,16px)] pt-2.5 sm:px-5">
        {/* the habitat's painted postcard */}
        <div className="relative overflow-hidden rounded-3xl bg-[#e9dfcc]" style={{ ['--accent' as string]: b.accent }}>
          <div className="aspect-[16/6] max-h-[220px] min-h-[132px] w-full short:aspect-auto short:h-[104px] short:min-h-0 sm:aspect-[16/4.6] sm:short:aspect-auto">{hero ? <img src={hero} alt="" className="dd-thumb-in h-full w-full object-cover" draggable={false} /> : <div className="dd-thumb-ph h-full w-full" />}</div>
          <div className="absolute inset-x-0 bottom-0 h-2" style={{ background: KRAFT_EDGE }} />
          <div className="absolute inset-x-0 bottom-2 flex items-end gap-2.5 bg-gradient-to-t from-black/65 via-black/25 to-transparent px-3 pb-2.5 pt-14 short:pb-1.5 short:pt-8 sm:px-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/95 text-[28px] leading-none shadow-md short:h-10 short:w-10 short:text-[24px]">{(home ?? b).emoji}</span>
            <div className="min-w-0 flex-1 pb-0.5 text-white [text-shadow:0_1px_3px_rgba(0,0,0,.5)]">
              <div className="truncate font-display text-[21px] font-bold leading-tight sm:text-[24px]">{(home ?? b).name}</div>
              <div className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-white/90">{home?.about ?? b.tagline}</div>
            </div>
            <div className="hidden shrink-0 flex-col items-end gap-1 pb-0.5 font-display text-[12px] font-bold text-white min-[480px]:flex">
              {species.length > 0 && <span className="rounded-full bg-black/40 px-2 py-0.5 backdrop-blur-sm">📖 {found}/{species.length} found</span>}
              <span className="rounded-full bg-black/40 px-2 py-0.5 leading-none backdrop-blur-sm"><Stars n={starsFor(list)} size={11} /></span>
            </div>
          </div>
        </div>
        <div ref={bar} className="sticky top-0 z-10 -mx-3 mt-1 bg-[#fbf8f1]/95 px-3 pb-2 pt-2 backdrop-blur-md sm:-mx-5 sm:px-5">
          <TabStrip label="Habitat guide" value={tab} onChange={pick} tabs={[
            { id: 'habitat', label: 'The habitat', short: 'Habitat', icon: '🧭' },
            { id: 'species', label: 'Who lives here', short: 'Species', icon: '🐾', count: species.length ? `${found}/${species.length}` : undefined },
            { id: 'checklist', label: 'Checklist', short: 'Checklist', icon: '✅', count: `${done}/${list.length}` },
          ]} />
        </div>
        {tab === 'habitat' && <About b={b} g={g} home={home} wide={wide} />}
        {tab === 'species' && <WhoLivesHere species={species} here={here} found={profile.discovered} onOpen={(d) => { uiSound('pop'); setOpen(d); }} home={home} />}
        {tab === 'checklist' && <Checklist list={list} />}
      </div>
      {/* (a card of its own over the guide: Back closes just the card) */}
      <SpeciesSheet def={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function About({ b, g, home, wide }: { b: (typeof BIOME_BY_ID)[string]; g: (typeof BIOME_BY_ID)[string]['guide']; home: Home | null; wide: boolean }) {
  const left = (
    <>
      <p className="px-0.5 text-[15px] leading-relaxed text-ink/90 sm:text-base">{g.summary}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-2xl bg-sky-50 p-3 ring-1 ring-sky-100"><div className="font-display text-[11.5px] font-bold uppercase tracking-wider text-sky-700">🌡️ Climate</div><p className="mt-1 text-[13.5px] leading-snug text-ink/85">{g.climate}</p></div>
        <div className="rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-100"><div className="font-display text-[11.5px] font-bold uppercase tracking-wider text-emerald-700">🗺️ Where in the world</div><p className="mt-1 text-[13.5px] leading-snug text-ink/85">{home?.country && <><b>Here: {home.where}.</b> </>}{g.where}</p></div>
      </div>
      <Box title="🧬 Adaptations">
        <ul className="space-y-1.5">
          {g.adaptations.map((x) => <li key={x} className="flex gap-2 rounded-xl bg-white px-2.5 py-2 text-[13.5px] leading-snug text-ink/85 ring-1 ring-black/[0.05]"><span aria-hidden className="mt-0.5 h-2 w-2 shrink-0 rounded-full" style={{ background: b.accent }} />{x}</li>)}
        </ul>
      </Box>
      <Box title="⚠️ Threats">
        <ul className="flex flex-wrap gap-1.5">
          {g.threats.map((x) => <li key={x} className="rounded-xl bg-[#e5484d]/[0.08] px-2.5 py-1.5 text-[13px] font-semibold leading-snug text-[#9b2c2c] ring-1 ring-[#e5484d]/20">{x}</li>)}
        </ul>
      </Box>
    </>
  );
  const right = (
    <>
      <Box title="📖 Words to know">
        <dl className="grid gap-1.5 min-[480px]:grid-cols-2 lg:grid-cols-1">
          {g.vocab.map(([w, d]) => (
            <div key={w} className="rounded-xl bg-white px-2.5 py-2 ring-1 ring-black/[0.05]">
              <dt className="font-display text-[14px] font-bold" style={{ color: b.accent }}>{w}</dt>
              <dd className="mt-0.5 text-[12.5px] leading-snug text-ink/70">{d}</dd>
            </div>
          ))}
        </dl>
      </Box>
      <Box title="❓ Think about it">
        <ol className="space-y-1.5">
          {g.questions.map((x, i) => (
            <li key={x} className="flex gap-2.5 rounded-xl bg-white px-2.5 py-2 text-[13.5px] leading-snug text-ink/85 ring-1 ring-black/[0.05]">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-amber-100 font-display text-[12px] font-bold text-amber-800">{i + 1}</span>{x}
            </li>
          ))}
        </ol>
      </Box>
    </>
  );
  return wide
    ? <div className="mt-1.5 grid grid-cols-[1.25fr_1fr] gap-4"><div className="space-y-3">{left}</div><div className="space-y-3">{right}</div></div>
    : <div className="mt-1.5 space-y-3">{left}{right}</div>;
}

function WhoLivesHere({ species, here, found, onOpen, home }: { species: AssetDef[]; here: Set<string>; found: string[]; onOpen: (d: AssetDef) => void; home: Home | null }) {
  const inBox = species.filter((d) => here.has(d.id));
  const toFind = inBox.filter((d) => !found.includes(d.id)).length;
  if (!species.length) return <p className="py-8 text-center text-sm text-ink/55">Nothing lives here yet. Add plants and animals in Build, and they will show up here.</p>;
  return (
    <div className="mt-1.5 space-y-3">
      <p className="px-0.5 text-[13px] leading-snug text-ink/65">
        {!home ? 'The living things in this diorama.' : home.country ? `Species that live in ${home.where}.` : 'Species that live in this habitat in the wild.'}
        {' '}<b className="text-ink/80">{inBox.length}</b> {inBox.length === 1 ? 'is' : 'are'} in your diorama
        {toFind > 0 ? <> — <b className="text-[#c27c0e]">{toFind} still to discover</b>: tap {toFind === 1 ? 'it' : 'them'} in Explore.</> : '.'}
      </p>
      {ROLES.map((r) => {
        const items = species.filter((d) => roleOf(d) === r);
        if (!items.length) return null;
        const n = items.filter((d) => found.includes(d.id)).length;
        return (
          <section key={r} aria-label={ROLE_GROUP[r]}>
            <div className="mb-1.5 flex items-center gap-2 px-0.5">
              <h3 className="shrink-0 font-display text-[12px] font-bold uppercase tracking-wider" style={{ color: ROLE_META[r].color }}>{ROLE_META[r].emoji} {ROLE_GROUP[r]}</h3>
              <Meter value={n / items.length} color={ROLE_META[r].color} className="min-w-[40px] max-w-[160px] flex-1" />
              <span className="shrink-0 text-[11.5px] font-bold tabular-nums text-ink/45">{n}/{items.length}</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 min-[520px]:grid-cols-5 sm:grid-cols-6 sm:gap-2 lg:grid-cols-8">
              {items.map((d) => {
                const got = found.includes(d.id), inside = here.has(d.id);
                const tile = (
                  <>
                    {inside && <span className="absolute left-1 top-1 rounded-full bg-[#2fae4b] px-1.5 text-[9px] font-bold uppercase leading-[15px] text-white shadow" title="In your diorama">Here</span>}
                    <AssetThumb id={d.id} emoji={d.emoji} size={46} silhouette={!got} />
                    <span className={clsx('line-clamp-2 text-[11px] font-bold leading-tight', got ? 'text-ink/85' : 'text-ink/35')}>{got ? d.name : '???'}</span>
                  </>
                );
                return got ? (
                  <button key={d.id} type="button" onClick={() => onOpen(d)} title={d.name}
                    className="dd-tile relative flex min-w-0 flex-col items-center rounded-2xl bg-white px-1 pb-1.5 pt-1 text-center ring-1 ring-black/[0.06]" style={{ boxShadow: `inset 0 -3px 0 ${ROLE_META[r].color}` }}>{tile}</button>
                ) : (
                  <div key={d.id} className="relative flex min-w-0 flex-col items-center rounded-2xl bg-black/[0.045] px-1 pb-1.5 pt-1 text-center" title={inside ? 'In your diorama — tap it in Explore to discover it' : 'Not discovered yet'}>{tile}</div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Checklist({ list }: { list: ReturnType<typeof quests> }) {
  const done = list.filter((x) => x.done).length;
  const stars = starsFor(list);
  return (
    <div className="mt-1.5 space-y-2.5">
      <div className="dd-card-dark flex items-center gap-3 rounded-2xl p-3 text-white">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-300/15 text-2xl">✅</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><Stars n={stars} size={15} /><span className="font-display text-[13px] font-bold text-amber-200">{done} of {list.length} done</span></div>
          <Meter value={done / Math.max(1, list.length)} track="bg-white/10" thick className="mt-1.5" />
          <p className="mt-1 text-[11.5px] leading-snug text-white/60">The same quests as the quest bar — a ready-made rubric: 5 earn ⭐, 10 ⭐⭐, all of them ⭐⭐⭐.</p>
        </div>
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {list.map((x) => (
          <li key={x.id} className={clsx('flex gap-2.5 rounded-2xl px-3 py-2.5 ring-1', x.done ? 'bg-[#2fae4b]/[0.07] ring-[#2fae4b]/20' : 'bg-white ring-black/[0.06]')}>
            {x.done ? <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-leaf" /> : <Circle size={19} className="mt-0.5 shrink-0 text-ink/25" />}
            <div className="min-w-0 flex-1">
              <div className={clsx('font-display text-[14px] font-semibold leading-tight', x.done && 'text-ink/55')}>{x.emoji} {x.title}</div>
              {!x.done && <div className="mt-0.5 text-[12px] leading-snug text-ink/55">{x.hint}</div>}
              {!x.done && x.need > 1 && (
                <div className="mt-1.5 flex items-center gap-2"><Meter value={x.cur / x.need} className="flex-1" color="#8f7bff" /><span className="text-[11px] font-bold tabular-nums text-ink/45">{x.cur}/{x.need}</span></div>
              )}
            </div>
            <span className={clsx('h-fit shrink-0 rounded-full px-1.5 text-[10.5px] font-bold', x.done ? 'bg-[#2fae4b]/15 text-[#1f7f35]' : 'bg-amber-100 text-amber-800')}>+{x.xp}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
