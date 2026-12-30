import { useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Search, Copy, Trash2, Crosshair, Blocks, Hand, ArrowDown, Wand2, Sun, Moon, RotateCcw, RotateCw, PanelLeftClose, PanelRightClose, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { CATALOG, CATEGORY_META, getDef, homeOf } from 'world-engine/assets/catalog';
import type { AssetDef } from 'world-engine/assets/types';
import type { PlantHit } from 'world-engine/cover/Planting';
import { getSchema } from 'world-engine/assets/builder';
import type { ParamSpec } from 'world-engine/assets/modules';
import { roleOf, ROLE_META } from 'world-engine/assets/foodweb';
import { BackdropControls } from './BackdropPanel';
import { FeaturePicker, LandTools, ReadyLandsSection, SizeSection, readyLandNames } from './LandPanel';
import type { FrameStyle, Season, Weather } from '../engine/types';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import { STAMPS } from 'world-engine/land/landforms';
import { useEngine, useEngineVersion, useEngineEvent } from './store';
import { Btn, Chip, IconBtn, Section, Segmented, Slider, Toggle, statusColor, timeLabel } from './common';
import { ForecastControls } from './Forecast';
import { AssetThumb } from './AssetThumb';
import { useProfile } from './game/useGame';
import { notePlaced } from '../game/progress';
import { confetti } from './game/Celebrate';
import { haptic, uiSound } from './feedback';
import { habitatUnlocked, isUnlocked, showLocked, type FeatureId } from '../game/unlocks';
import { LockBadge } from './game/Locked';

// (the land itself is shaped in World & land: its landforms, rocks, water features and ready-made lands are there)
const CATS: readonly string[] = ['animals', 'plants', 'fungi', 'sky', 'finds', 'human', 'vehicles', 'furniture'];

/* =============================== Library (inventory) =============================== */
export function LibraryPanel({ compact, onAdded, onCollapse, onOpenLand }: { compact?: boolean; onAdded?: () => void; onCollapse?: () => void; onOpenLand?: () => void }) {
  const engine = useEngine();
  useEngineVersion();
  const profile = useProfile();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>(() => {
    let c = 'animals';
    try { c = localStorage.getItem('dd-lib-cat') || 'animals'; } catch { /* ignore */ }
    return CATS.includes(c) ? c : 'animals';
  });
  const [fits, setFits] = useState(true);
  const [heading, setHeading] = useState<string | null>(null);
  const shelves = usePressedInView(cat);
  useEffect(() => { try { localStorage.setItem('dd-lib-cat', cat); } catch { /* ignore */ } }, [cat]);
  const biome = engine.doc?.biome ?? 'blank';
  const inScene = useMemo(() => new Set([...engine.actorList, ...engine.planted].map((a) => a.def.id)), [engine, engine.version]); // eslint-disable-line react-hooks/exhaustive-deps
  // species of habitats further along the ranger path stay hidden until they are unlocked
  const everywhere = isUnlocked('lib-all', profile);
  // (habitat tiles take the place of the land, so they are offered in World & land; a search still finds rocks and water features)
  const allowed = useMemo(() => {
    const ok = (d: AssetDef) => !d.base && (everywhere || !homeOf(d).length || homeOf(d).some((b) => b === biome || habitatUnlocked(b, profile)));
    return ok;
  }, [everywhere, biome, profile]);
  const hidden = useMemo(() => CATALOG.filter((d) => !d.base && !allowed(d)).length, [allowed]);
  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    return CATALOG.filter((d) => {
      if (!allowed(d)) return false;
      if (s) return (d.name + ' ' + (d.info.scientific ?? '') + ' ' + d.group + ' ' + (d.info.class ?? '') + ' ' + (d.info.phylum ?? '') + ' ' + (d.words ?? '')).toLowerCase().includes(s);
      if (d.category !== cat) return false;
      if (fits && biome !== 'blank' && homeOf(d).length && !homeOf(d).includes(biome)) return false;
      return true;
    });
  }, [q, cat, fits, biome, allowed]);
  const groups = useMemo(() => {
    const m = new Map<string, AssetDef[]>();
    for (const d of items) { if (!m.has(d.group)) m.set(d.group, []); m.get(d.group)!.push(d); }
    return [...m.entries()];
  }, [items]);
  // a long shelf can be narrowed down to one of its headings
  const headings = !q && groups.length > 5 ? groups.map(([g]) => g) : [], only = heading && headings.includes(heading) ? heading : null;
  const counts = useMemo(() => Object.fromEntries(CATS.map((c) => [c, CATALOG.filter((d) => d.category === c && allowed(d) && (!fits || biome === 'blank' || !homeOf(d).length || homeOf(d).includes(biome))).length])), [fits, biome, allowed]);
  // landforms and habitat tiles are part of the land, not the inventory, so searching for one shows the way to it
  const landHits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 3) return { forms: [], tiles: [] };
    const hit = (n: string) => n.toLowerCase().includes(s);
    return { forms: STAMPS.filter((d) => hit(d.name)).map((d) => `${d.emoji} ${d.name}`), tiles: readyLandNames().filter(hit) };
  }, [q]);

  const add = async (d: AssetDef, e?: React.MouseEvent) => {
    uiSound('place');
    haptic(12);
    if (e) confetti(e.clientX, e.clientY, 18);
    const t = engine.controls.target;
    const a = await engine.place(d.id, engine.placing.near(d, t.clone()));
    if (a) {
      engine.select(a.id);
      engine.focusActor(a.id, 0.9);
      if (d.living !== false) notePlaced(d.id, d.name);
      onAdded?.();
    }
  };

  return (
    <div className="flex h-full flex-col" data-tour="inventory">
      <div className={clsx('border-b border-black/5', compact ? 'space-y-1.5 px-2.5 pb-1.5 pt-1' : 'space-y-2 p-3 pb-2')}>
        {!compact && (
          <SideHeader icon="🎒" accent="#7c5cff" title="Inventory" subtitle={`${CATALOG.length} plants, animals and more`}
            action={onCollapse && <IconBtn label="Hide inventory" onClick={onCollapse} className="h-9 w-9 text-ink/50"><PanelLeftClose size={18} /></IconBtn>} />
        )}
        <div className="flex gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search species & things…" className={clsx('dd-input pl-9 text-[15px]', compact ? 'h-10' : 'h-11')} data-tour="inv-search" />
          </div>
          {compact && !q && biome !== 'blank' && ['animals', 'plants', 'fungi'].includes(cat) && (
            <button onClick={() => setFits(!fits)} title={fits ? `Showing only species from the ${BIOME_BY_ID[biome]?.name ?? biome}` : 'Showing everything'} className={clsx('flex h-10 shrink-0 items-center gap-1 rounded-2xl px-3 font-display text-[13px] font-semibold transition', fits ? 'bg-emerald-600 text-white' : 'bg-black/[0.06] text-ink/60')}>
              {BIOME_BY_ID[biome]?.emoji ?? '📍'} {fits ? 'Here' : 'All'}
            </button>
          )}
        </div>
        {!q && (
          <div ref={shelves} className="dd-scroll-x -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {CATS.map((c) => (
              <button key={c} data-tour={`inv-cat-${c}`} aria-pressed={cat === c} onClick={() => { setCat(c); setHeading(null); uiSound('tick'); }} className={clsx('relative flex shrink-0 items-center gap-1.5 rounded-2xl px-3 font-display text-[13.5px] font-semibold transition', compact ? 'h-9' : 'h-10', cat === c ? 'dd-3d bg-ink text-white [--edge:#000]' : 'bg-white text-ink/75 ring-1 ring-black/10 hover:bg-black/5')}>
                <span className="text-base">{CATEGORY_META[c].emoji}</span>{CATEGORY_META[c].label}
                <span className={clsx('rounded-full px-1.5 text-[10.5px] tabular-nums', cat === c ? 'bg-white/20' : 'bg-black/5 text-ink/45')}>{counts[c]}</span>
              </button>
            ))}
          </div>
        )}
        {!compact && <Headings list={headings} value={only} onChange={setHeading} />}
        {!compact && !q && biome !== 'blank' && ['animals', 'plants', 'fungi'].includes(cat) && (
          <button onClick={() => setFits(!fits)} className={clsx('flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-[13px] font-semibold transition', fits ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : 'bg-black/[0.04] text-ink/60')}>
            <span className={clsx('grid h-5 w-5 place-items-center rounded-md text-[11px] text-white', fits ? 'bg-emerald-600' : 'bg-black/20')}>{fits ? '✓' : ''}</span>
            Only species that live in the {BIOME_BY_ID[biome]?.name ?? biome}
          </button>
        )}
      </div>
      <div className={clsx('min-h-0 flex-1 overflow-y-auto overscroll-contain', compact ? 'px-2.5 pb-3 pt-2' : 'p-3')} data-tour={q ? 'inv-grid-search' : `inv-grid-${cat}`}>
        {compact && headings.length > 0 && <div className="mb-2"><Headings list={headings} value={only} onChange={setHeading} /></div>}
        {(landHits.forms.length > 0 || landHits.tiles.length > 0) && (
          <div className="mb-3 space-y-1 rounded-2xl bg-sky-50 px-3 py-2 text-[12px] font-semibold text-sky-900 ring-1 ring-sky-200" data-tour="inv-land-hint">
            {landHits.forms.length > 0 && <p>{landHits.forms.join(', ')}: {engine.terrain ? 'a landform, stamped right onto the land from 🌍 World & land → Landforms.' : 'a landform, which needs sculptable land (this diorama is a habitat tile).'}</p>}
            {landHits.tiles.length > 0 && <p>{landHits.tiles.join(', ')}: a whole land to lay in place of this one, in 🌍 World & land → Ready-made lands.</p>}
            {onOpenLand && <button type="button" onClick={() => { uiSound('tick'); onOpenLand(); }} className="mt-0.5 rounded-xl bg-sky-600 px-3 py-1 font-display text-[12.5px] font-bold text-white active:scale-95">Go to World & land</button>}
          </div>
        )}
        {groups.length === 0 && !landHits.forms.length && !landHits.tiles.length && <div className="py-10 text-center text-sm text-ink/55">Nothing here — try turning off the habitat filter or searching.</div>}
        {hidden > 0 && (!fits || biome === 'blank' || !!q) && ['animals', 'plants', 'fungi'].includes(cat) && (
          <button type="button" onClick={() => showLocked('lib-all')} className="mb-3 flex w-full items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-left text-[12px] font-semibold text-amber-900 ring-1 ring-amber-200">
            <LockBadge /> {hidden} more species live in habitats you haven’t unlocked yet.
          </button>
        )}
        {groups.filter(([g]) => !only || g === only).map(([g, list]) => (
          <div key={g} className="mb-4">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-ink/45">{g} <span className="font-semibold text-ink/30">{list.length}</span></div>
            <div className={clsx('grid gap-2', compact ? 'grid-cols-3 min-[480px]:grid-cols-4' : 'grid-cols-3')}>
              {list.map((d) => {
                const role = d.living !== false ? ROLE_META[roleOf(d)] : null;
                const seen = profile.discovered.includes(d.id);
                return (
                  <button key={d.id} onClick={(e) => void add(d, e)} draggable
                    onDragStart={(e) => { e.dataTransfer.setData('text/x-dd-asset', d.id); e.dataTransfer.effectAllowed = 'copy'; }}
                    className="dd-tile dd-inv-card group relative flex flex-col items-center overflow-hidden rounded-2xl px-1 pb-2 pt-1 text-center"
                    style={{ ['--role' as string]: role?.color ?? '#9aa3ab', borderBottom: `4px solid ${role?.color ?? '#c9c2b4'}` }}
                    title={`${d.name}${d.info.scientific ? ` (${d.info.scientific})` : ''}${role ? ` — ${role.label}` : ''}`}>
                    <span className="dd-inv-glow pointer-events-none absolute inset-0" />
                    <AssetThumb id={d.id} emoji={d.emoji} size={compact ? 60 : 64} />
                    <span className="relative line-clamp-2 text-[11.5px] font-bold leading-tight text-ink/85">{d.name}</span>
                    {inScene.has(d.id) && <span className="absolute left-1 top-1 rounded-full bg-ink/75 px-1.5 text-[9.5px] font-bold text-white">IN</span>}
                    {d.living !== false && seen && <span className="absolute right-1 top-1 text-[11px]" title="In your field journal">📖</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <p className="pb-2 text-center text-[11px] text-ink/45">Tap to add near the middle of your view{compact ? '' : ' — or drag onto the diorama'}.</p>
      </div>
    </div>
  );
}

/** keeps the chosen button of a row that scrolls sideways in sight */
function usePressedInView(chosen: unknown) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { row.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [chosen]);
  return row;
}

/** the headings of a long shelf in one row, to see only what is under one of them */
function Headings({ list, value, onChange }: { list: string[]; value: string | null; onChange: (h: string | null) => void }) {
  const row = usePressedInView(value);
  if (!list.length) return null;
  return (
    <div ref={row} className="dd-scroll-x -mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5" data-tour="inv-headings">
      {[null, ...list].map((h) => (
        <button key={h ?? ''} aria-pressed={value === h} onClick={() => { onChange(h); uiSound('tick'); }}
          className={clsx('h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold transition', value === h ? 'bg-ink/80 text-white' : 'bg-black/[0.05] text-ink/65 hover:bg-black/10')}>{h ?? 'All'}</button>
      ))}
    </div>
  );
}

/* =============================== Inspector =============================== */
export function InspectorPanel({ onCollapse, compact }: { onCollapse?: () => void; compact?: boolean } = {}) {
  const engine = useEngine();
  useEngineVersion();
  const a = engine.getActor(engine.selectedId), plant = engine.garden.picked;
  if (!a && plant) return <PlantedInspector plant={plant} onCollapse={onCollapse} compact={compact} />;
  if (!a) return <DioramaPanel onCollapse={onCollapse} compact={compact} />;
  return <ActorInspector key={a.id} id={a.id} onCollapse={onCollapse} compact={compact} />;
}

/** one of the many things that are planted: what it is, and how to take it out or make it an object of its own */
function PlantedInspector({ plant, onCollapse, compact }: { plant: PlantHit; onCollapse?: () => void; compact?: boolean }) {
  const engine = useEngine(), { garden } = engine, def = getDef(plant.asset)!, rm = def.living !== false ? ROLE_META[roleOf(def)] : null, n = garden.count(def.id);
  const act = (sound: 'trash' | 'pop', what: Promise<unknown>) => { uiSound(sound); haptic(10); void what; };
  return (
    <div className="flex h-full flex-col" data-tour="planted-inspector">
      <div className={clsx(compact ? 'px-2.5 pb-1.5 pt-2' : 'px-3 pb-2 pt-3')} style={{ background: `linear-gradient(135deg, ${rm?.color ?? '#9aa3ab'}1f, transparent 70%)` }}>
        <div className="flex items-start gap-2.5">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-black/5"><AssetThumb id={def.id} emoji={def.emoji} size={50} /></div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-bold leading-tight">{def.name}</div>
            <div className="truncate text-xs italic text-ink/60">{def.info.scientific ?? def.group}</div>
            <div className="mt-1 flex flex-wrap gap-1">{rm && <Chip color={rm.color}>{rm.emoji} {rm.label}</Chip>}<Chip color="#4b5b6b">🌱 {n} planted here</Chip></div>
          </div>
          <IconBtn label="Deselect" onClick={() => { uiSound('tick'); garden.pick(null); }} className="h-8 w-8 rounded-xl bg-black/[0.05] text-ink/70 hover:bg-black/10"><X size={16} /></IconBtn>
          {onCollapse && <IconBtn label="Hide panel" onClick={onCollapse} className="h-8 w-8 text-ink/50"><PanelRightClose size={18} /></IconBtn>}
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-4 pt-3 text-sm">
        <div className="grid grid-cols-2 gap-1.5">
          <Btn variant="solid" className="col-span-2" data-act="lift" onClick={() => act('pop', garden.lift(plant))} title="Make it an object of its own: move it, label it, code it"><Hand size={15} /> Pick it up</Btn>
          <Btn onClick={() => engine.focusOn(garden.spot(plant), plant.r, plant.tall)}><Crosshair size={15} /> Focus</Btn>
          <Btn variant="danger" data-act="take-out" onClick={() => act('trash', garden.remove(plant))}><Trash2 size={15} /> Take out</Btn>
        </div>
        <p className="text-[12px] text-ink/60">It was planted with many others. Pick it up to move it, write a label for it or give it code.</p>
        {(def.info.fact || def.info.blurb) && <p className="leading-relaxed text-ink/85">💡 {def.info.fact ?? def.info.blurb}</p>}
        <Btn size="sm" className="w-full" onClick={() => { garden.choose({ what: def.id, erase: false }); engine.setLandTool('plant'); uiSound('tick'); }}>🌱 Plant more of it</Btn>
        {n > 1 && <Btn size="sm" className="w-full" onClick={() => { if (confirm(`Take out all ${n} of the planted ${def.name}? You can undo this.`)) act('trash', garden.remove(plant, true)); }}><Trash2 size={14} /> Take out all {n}</Btn>}
      </div>
    </div>
  );
}

function ActorInspector({ id, onCollapse, compact }: { id: string; onCollapse?: () => void; compact?: boolean }) {
  const engine = useEngine();
  useEngineVersion();
  const a = engine.getActor(id)!;
  const def = a.def;
  const [schema, setSchema] = useState<Record<string, ParamSpec> | null>(null);
  const [tab, setTab] = useState<'place' | 'label' | 'look' | 'about'>('place');
  const [slimName, setSlimName] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  // phones: a tab's content comes up under the pinned tabs (the name scrolls away), so it gets the room
  const revealTab = () => requestAnimationFrame(() => {
    const sc = scrollRef.current, h = heroRef.current?.offsetHeight ?? 0;
    if (sc && sc.scrollTop < h) sc.scrollTo({ top: h, behavior: 'smooth' });
  });
  const [, bump] = useState(0);
  useEffect(() => { let live = true; void getSchema(def).then((s) => { if (live) setSchema(s); }); return () => { live = false; }; }, [def]);
  useEngineEvent((e) => { if (e.type === 'actors') bump((x) => x + 1); });
  const role = roleOf(def);
  const rm = ROLE_META[role];
  const canFly = def.loco === 'fly' || def.loco === 'swim' || def.water === 'column';
  // (it stands or hangs on something)
  const perched = a.doc.grounded === false, ground = perched ? engine.groundAt(a.root.position.x, a.root.position.z) : 0;
  const setTransform = (fn: () => void) => { fn(); engine.commitTransform(a); engine.changed(); bump((x) => x + 1); };
  const deg = Math.round(((180 - (a.root.rotation.y * 180) / Math.PI) % 360 + 360) % 360);

  const heroBg = { background: `linear-gradient(135deg, ${rm.color}1f, transparent 70%)` };
  const placedActors = engine.actorList.filter((x) => !x.isClone);
  const curActorIdx = placedActors.findIndex((x) => x.id === id);
  const stepActor = (dir: -1 | 1) => {
    if (placedActors.length <= 1) return;
    const next = placedActors[(curActorIdx + dir + placedActors.length) % placedActors.length];
    uiSound('tick');
    haptic(6);
    engine.select(next.id);
    engine.focusActor(next.id, 0.65);
  };

  const stepButtons = placedActors.length > 1 && (
    <>
      <IconBtn label="Select previous object in diorama" onClick={() => stepActor(-1)} className="h-8 w-8 rounded-xl bg-black/[0.05] text-ink/70 hover:bg-black/10"><ChevronLeft size={17} /></IconBtn>
      <IconBtn label="Select next object in diorama" onClick={() => stepActor(1)} className="h-8 w-8 rounded-xl bg-black/[0.05] text-ink/70 hover:bg-black/10"><ChevronRight size={17} /></IconBtn>
    </>
  );
  const closeButtons = (
    <>
      <IconBtn label="Deselect object (World & land)" onClick={() => { uiSound('tick'); engine.select(null); }} className="h-8 w-8 rounded-xl bg-black/[0.05] text-ink/70 hover:bg-black/10"><X size={16} /></IconBtn>
      {onCollapse && <IconBtn label="Hide panel" onClick={onCollapse} className="h-9 w-9 text-ink/50"><PanelRightClose size={18} /></IconBtn>}
    </>
  );
  // the side panel gives the name its full width, with the buttons on a row of their own above it
  const nameRow = (
    <>
      {!compact && (
        <div className="-mt-1 mb-2 flex items-center gap-1">
          {stepButtons}
          {placedActors.length > 1 && <span className="px-1 text-[11.5px] font-semibold tabular-nums text-ink/45">{curActorIdx + 1} of {placedActors.length}</span>}
          <span className="flex-1" />
          {closeButtons}
        </div>
      )}
      <div className={clsx('flex gap-2.5', compact ? 'items-center' : 'items-start')}>
        <div className={clsx('grid shrink-0 place-items-center bg-white shadow-sm ring-1 ring-black/5', compact ? 'h-11 w-11 rounded-xl' : 'h-16 w-16 rounded-2xl')}><AssetThumb id={def.id} emoji={def.emoji} size={compact ? 40 : 58} /></div>
        <div className="min-w-0 flex-1">
          <input className={clsx('w-full rounded-lg bg-transparent px-1 font-display font-bold outline-none hover:bg-black/5 focus:bg-white', compact ? 'text-base leading-tight' : 'text-lg')} value={a.doc.name}
            onChange={(e) => { a.doc.name = e.target.value; engine.syncActorLabel(a); engine.changed(); bump((x) => x + 1); }} />
          {compact ? (
            <div className="flex min-w-0 items-center gap-1.5 px-1 text-[11.5px]">
              <span className="truncate italic text-ink/60">{def.info.scientific ?? def.name}</span>
              <span className="shrink-0 font-semibold" style={{ color: rm.color }}>· {rm.emoji} {rm.label}</span>
            </div>
          ) : (
            <>
              <div className="truncate px-1 text-xs italic text-ink/60">{def.info.scientific ?? def.name}</div>
              <div className="mt-1 flex flex-wrap gap-1 px-1">
                <Chip color={rm.color}>{rm.emoji} {rm.label}</Chip>
                {def.info.status && <Chip color={statusColor(def.info.status)}>{def.info.status}</Chip>}
              </div>
            </>
          )}
        </div>
        {compact && <div className="flex shrink-0 items-center gap-1">{stepButtons}{closeButtons}</div>}
      </div>
    </>
  );
  const tabRow = (
    <div className="flex gap-1 rounded-2xl bg-black/[0.05] p-1">
      {([['place', '📍 Place'], ['label', '🏷️ Label'], ['look', '🎨 Look'], ['about', 'ℹ️ Info']] as const).map(([t, l]) => (
        <button key={t} data-tour={`insp-${t}`} onClick={() => { setTab(t); uiSound('tick'); if (compact) revealTab(); }} className={clsx('flex-1 rounded-xl font-display text-[12.5px] font-semibold transition', compact ? 'h-8' : 'h-9', tab === t ? 'bg-white text-ink shadow-sm' : 'text-ink/60 hover:text-ink')}>{l}</button>
      ))}
    </div>
  );

  return (
    <div className="flex h-full flex-col" data-tour="inspector">
      {/* Full asset identity scrolls up into a slim single-line sticky bar right above the tabs */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const y = e.currentTarget.scrollTop;
          setSlimName((cur) => (cur ? y > 18 : y > 52));
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3"
      >
        <div ref={heroRef} className={clsx(compact ? 'px-2.5 pb-1.5 pt-2' : 'px-3 pb-2 pt-3')} style={heroBg}>{nameRow}</div>
        <div className={clsx('sticky top-0 z-10 border-b border-black/8 bg-[#fbf8f1]/96 backdrop-blur-md', compact ? 'px-2.5 py-1.5' : 'px-3 py-1.5')}>
          <div
            className={clsx(
              'flex items-center gap-1.5 overflow-hidden transition-[max-height,opacity,margin] duration-150',
              slimName ? 'mb-1.5 max-h-8 opacity-100' : 'pointer-events-none mb-0 max-h-0 opacity-0',
            )}
          >
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => {
                uiSound('tick');
                scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left outline-none"
            >
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-white shadow-xs ring-1 ring-black/10">
                <AssetThumb id={def.id} emoji={def.emoji} size={18} />
              </span>
              <span className="truncate font-display text-[13px] font-bold leading-none text-ink">{a.doc.name || def.name}</span>
              <span className="hidden shrink-0 items-center gap-1 rounded-full bg-black/[0.06] px-1.5 py-0.5 text-[10px] font-bold text-ink/75 min-[340px]:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: rm.color }} />
                {rm.label}
              </span>
            </button>
            <div className="flex shrink-0 items-center gap-0.5">
              {placedActors.length > 1 && (
                <>
                  <button
                    type="button"
                    tabIndex={slimName ? 0 : -1}
                    aria-label="Select previous object in diorama"
                    onClick={() => stepActor(-1)}
                    className="grid h-6 w-6 place-items-center rounded-lg bg-black/[0.05] text-ink/75 hover:bg-black/10"
                  >
                    <ChevronLeft size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    tabIndex={slimName ? 0 : -1}
                    aria-label="Select next object in diorama"
                    onClick={() => stepActor(1)}
                    className="grid h-6 w-6 place-items-center rounded-lg bg-black/[0.05] text-ink/75 hover:bg-black/10"
                  >
                    <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </>
              )}
              <button
                type="button"
                tabIndex={slimName ? 0 : -1}
                aria-label="Deselect object"
                onClick={() => { uiSound('tick'); engine.select(null); }}
                className="grid h-6 w-6 place-items-center rounded-lg bg-black/[0.05] text-ink/75 hover:bg-black/10"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
          {tabRow}
        </div>
        <div className="px-3 pt-3">
        {tab === 'place' && (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-[13px]"><span className="font-semibold text-ink/80">Turn</span><span className="tabular-nums text-ink/60">{deg}°</span></div>
              <div className="flex items-center gap-1.5">
                <Btn size="md" className="w-12" onClick={() => setTransform(() => { a.root.rotation.y += Math.PI / 4; })} title="Turn left 45°"><RotateCcw size={16} /></Btn>
                <input type="range" min={0} max={359} step={1} value={deg} onChange={(e) => setTransform(() => { a.root.rotation.y = Math.PI - (Number(e.target.value) * Math.PI) / 180; })} className="dd-range min-w-0 flex-1" />
                <Btn size="md" className="w-12" onClick={() => setTransform(() => { a.root.rotation.y -= Math.PI / 4; })} title="Turn right 45°"><RotateCw size={16} /></Btn>
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-[13px]"><span className="font-semibold text-ink/80">Size</span><span className="tabular-nums text-ink/60">{Math.round(a.root.scale.x * 100)}%</span></div>
              <div className="grid grid-cols-5 gap-1.5">
                {[0.5, 0.75, 1, 1.5, 2].map((v) => <Btn key={v} size="sm" active={Math.abs(a.root.scale.x - v) < 0.01} onClick={() => setTransform(() => { a.root.scale.setScalar(v); a.syncLabel(); a.updateRing(); })}>{v * 100}%</Btn>)}
              </div>
              <input type="range" min={0.25} max={4} step={0.05} value={a.root.scale.x} onChange={(e) => setTransform(() => { a.root.scale.setScalar(Number(e.target.value)); a.syncLabel(); a.updateRing(); })} className="dd-range mt-1 w-full" />
            </div>
            {(canFly || perched || def.category === 'furniture') && (
              <Slider label={perched || def.category === 'furniture' ? 'Height above the ground' : def.loco === 'fly' ? 'Flying height' : 'Swimming height'} value={perched ? a.root.position.y - ground : a.lift} min={0} max={perched ? Math.max(15, Math.ceil(a.root.position.y - ground)) : 12} step={0.05} unit="m"
                onChange={(v) => setTransform(() => { if (perched) a.root.position.y = ground + v; else { a.lift = v; a.doc.lift = v; a.followGround(engine.worldQuery); } a.syncLabel(); })} />
            )}
            {perched && <Btn size="sm" onClick={() => setTransform(() => engine.placing.drop(a))}><ArrowDown size={14} /> Put back on the ground</Btn>}
            {a.moves && <Toggle label="Moves around on its own" checked={a.roams} onChange={(v) => { a.doc.ambient = v; engine.changed(); bump((x) => x + 1); }} hint="Ambient life in Explore mode" />}
            {a.clipNames.length > 0 && (
              <div>
                <div className="mb-1.5 text-[13px] font-semibold text-ink/80">Animation</div>
                <div className="flex flex-wrap gap-1.5">
                  <Btn size="sm" active={!a.forcedClip} onClick={() => { a.forcedClip = null; bump((x) => x + 1); }}><Wand2 size={13} /> Auto</Btn>
                  {a.clipNames.map((c) => <Btn key={c} size="sm" active={a.forcedClip === c} onClick={() => { a.forcedClip = c; a.play(c, 0.2); bump((x) => x + 1); }}>{c}</Btn>)}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <Btn onClick={() => engine.focusActor(id)} title="Zoom the camera to it (F)"><Crosshair size={15} /> Focus</Btn>
              <Btn onClick={() => { void engine.duplicateActor(id); uiSound('pop'); }} title="Duplicate (D)"><Copy size={15} /> Copy</Btn>
              <Btn variant="danger" onClick={() => { engine.removeActor(id); uiSound('trash'); }} title="Delete"><Trash2 size={15} /> Delete</Btn>
              <Btn variant="solid" className="bg-[#7c5cff]" onClick={() => { engine.select(id); document.dispatchEvent(new CustomEvent('dd-mode', { detail: 'code' })); }}><Blocks size={15} /> Code it</Btn>
            </div>
          </div>
        )}
        {tab === 'label' && (
          <div className="space-y-3">
            <Toggle label="Show toothpick label" checked={a.doc.label?.show !== false} onChange={(v) => { a.doc.label = { ...(a.doc.label ?? {}), show: v }; engine.syncActorLabel(a); engine.changed(); bump((x) => x + 1); }} />
            {!engine.env.labels && <p className="-mt-1 text-[11px] text-ink/50">Labels are hidden — turn on “Labels” in Explore or press L.</p>}
            <label className="block text-[13px]"><span className="font-semibold text-ink/80">Label text</span>
              <input className="dd-input mt-1" data-tour="label-text" placeholder={`e.g. “Producer: makes food from sunlight” (default: ${a.doc.name})`} value={a.doc.label?.text ?? ''}
                onChange={(e) => { a.doc.label = { show: a.doc.label?.show !== false, text: e.target.value }; engine.syncActorLabel(a); engine.changed(); bump((x) => x + 1); }} />
            </label>
            <label className="block text-[13px]"><span className="font-semibold text-ink/80">My research notes</span>
              <textarea className="dd-input mt-1 h-32" data-tour="notes" placeholder="What did you learn about it? Shown in the field card and read aloud on the tour." value={a.doc.note ?? ''}
                onChange={(e) => { a.doc.note = e.target.value; engine.changed(false); bump((x) => x + 1); }} onBlur={() => engine.changed()} />
            </label>
          </div>
        )}
        {tab === 'look' && (!schema ? <div className="text-sm text-ink/50">Loading settings…</div> : <ParamControls def={def} schema={schema} values={a.doc.params} onCommit={(patch) => void engine.updateParams(id, patch)} />)}
        {tab === 'about' && (
          <div className="space-y-2 text-sm">
            {(def.info.fact || def.info.blurb) && <p className="leading-relaxed text-ink/85">💡 {def.info.fact ?? def.info.blurb}</p>}
            <div className="text-xs text-ink/55">{[def.info.kingdom, def.info.phylum, def.info.class, def.info.order, def.info.family].filter(Boolean).join(' › ')}</div>
            <div className="space-y-1 rounded-2xl bg-black/[0.03] p-3 text-xs text-ink/65">
              {a.model && <div>Displayed at <b>×{a.model.exhibitScale >= 1.05 ? a.model.exhibitScale.toFixed(a.model.exhibitScale < 10 ? 1 : 0) : '1'}</b> life size{a.model.exhibitScale >= 1.05 ? ' so you can see it' : ''}.</div>}
              {a.model && <div>{a.model.triangles.toLocaleString()} triangles · {a.model.skinned ? 'skinned rig with clips' : a.model.rig.length ? `${a.model.rig.length} animated joints` : 'static'}</div>}
              <div className="truncate">Source: <code className="text-[10px]">{def.path}</code></div>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

const ALWAYS_HIDE = new Set(['mergeForProduction', 'diorama', 'waterPatch', 'seaWater', 'chainEnds', 'flowOffset', 'detail', 'detailLevel', 'rigMode', 'pose', 'posePhase', 'hide', 'advancedColorOverrides', 'leafDetailLevel', 'needleDetailLevel', 'showGround', 'base', 'tank', '__animal']);

export function ParamControls({ def, schema, values, onCommit }: { def: AssetDef; schema: Record<string, ParamSpec>; values: Record<string, unknown>; onCommit: (patch: Record<string, unknown>) => void }) {
  const [local, setLocal] = useState<Record<string, unknown>>({});
  const hidden = new Set([...(def.hidden ?? []), ...ALWAYS_HIDE]);
  const entries = Object.entries(schema).filter(([k, s]) => !hidden.has(k) && s && s.type);
  const main = entries.filter(([, s]) => s.type !== 'color' && s.group !== 'Moving parts');
  const joints = entries.filter(([, s]) => s.group === 'Moving parts');
  const colors = entries.filter(([, s]) => s.type === 'color');
  const val = (k: string, s: ParamSpec) => (k in local ? local[k] : k in values ? values[k] : k in def.params ? def.params[k] : s.default);
  const set = (k: string, v: unknown, commit = true) => { setLocal((l) => ({ ...l, [k]: v })); if (commit) onCommit({ [k]: v }); };
  const label = (k: string, s: ParamSpec) => s.label ?? k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
  return (
    <div className="space-y-3">
      {main.map(([k, s]) => {
        const v = val(k, s);
        if (s.type === 'range') return <Slider key={k} label={label(k, s)} value={Number(v)} min={s.min ?? 0} max={s.max ?? 1} step={s.step ?? 0.01} unit={s.unit} onChange={(x) => set(k, x, false)} onCommit={(x) => set(k, x)} />;
        if (s.type === 'choice') return (
          <label key={k} className="block text-[13px]"><span className="font-semibold text-ink/80">{label(k, s)}</span>
            <select className="dd-input mt-1" value={String(v)} onChange={(e) => { const opt = s.options?.find((o) => String(o) === e.target.value); set(k, opt ?? e.target.value); }}>
              {(s.options ?? []).map((o) => <option key={String(o)} value={String(o)}>{String(o)}</option>)}
            </select>
          </label>
        );
        if (s.type === 'toggle') return <Toggle key={k} label={label(k, s)} checked={!!v} onChange={(x) => set(k, x)} hint={s.describe} />;
        if (s.type === 'text') return <label key={k} className="block text-[13px]"><span className="font-semibold text-ink/80">{label(k, s)}</span><input className="dd-input mt-1" defaultValue={String(v ?? '')} onBlur={(e) => set(k, e.target.value)} /></label>;
        return null;
      })}
      {joints.length > 0 && (
        <details className="rounded-xl bg-black/[0.03] p-2">
          <summary className="cursor-pointer text-[13px] font-semibold text-ink/70">🔧 Moving parts ({joints.length})</summary>
          <div className="mt-2 space-y-3">
            {joints.map(([k, s]) => <Slider key={k} label={label(k, s)} value={Number(val(k, s))} min={s.min ?? 0} max={s.max ?? 1} step={s.step ?? 1} unit={s.unit} onChange={(x) => set(k, x, false)} onCommit={(x) => set(k, x)} />)}
          </div>
        </details>
      )}
      {colors.length > 0 && (
        <details className="rounded-xl bg-black/[0.03] p-2">
          <summary className="cursor-pointer text-[13px] font-semibold text-ink/70">🎨 Colour zones ({colors.length})</summary>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {colors.map(([k, s]) => (
              <label key={k} className="flex items-center gap-2 text-[12px]">
                <input type="color" value={String(val(k, s) ?? '#888888').slice(0, 7)} onChange={(e) => set(k, e.target.value, false)} onBlur={(e) => set(k, e.target.value)} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0" />
                <span className="truncate text-ink/75">{label(k, s)}</span>
              </label>
            ))}
          </div>
          <Btn size="sm" className="mt-2" onClick={() => { const patch: Record<string, unknown> = {}; for (const [k] of colors) patch[k] = undefined; setLocal({}); onCommit(patch); }}>Reset colours</Btn>
        </details>
      )}
      {entries.length === 0 && <div className="text-sm text-ink/50">This model has no adjustable settings.</div>}
    </div>
  );
}

/** a side panel's title: an icon on its colour, the title, a line of detail and a button to put the panel away */
function SideHeader({ icon, accent, title, subtitle, action }: { icon: string; accent: string; title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-[21px] leading-none" style={{ background: `color-mix(in srgb, ${accent} 16%, white)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} 30%, transparent)` }}>{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="font-display text-lg font-bold leading-tight">{title}</div>
        <div className="truncate text-[12px] font-semibold text-ink/50">{subtitle}</div>
      </div>
      {action}
    </div>
  );
}

/* =============================== Diorama settings =============================== */
const WEATHERS: { value: Weather; label: string }[] = [{ value: 'clear', label: '☀️' }, { value: 'cloudy', label: '⛅' }, { value: 'rain', label: '🌧️' }, { value: 'storm', label: '⛈️' }, { value: 'snow', label: '❄️' }, { value: 'fog', label: '🌫️' }];
const SEASONS: { value: Season; label: string }[] = [{ value: 'spring', label: '🌱 Spring' }, { value: 'summer', label: '☀️ Summer' }, { value: 'autumn', label: '🍂 Autumn' }, { value: 'winter', label: '❄️ Winter' }];
const FRAMES: { value: FrameStyle; label: string }[] = [{ value: 'shoebox', label: '📦 Shoebox' }, { value: 'museum', label: '🏛️ Museum' }, { value: 'island', label: '🏝️ Floating' }];

const LOOKS: { value: 'drawn' | 'real'; label: string }[] = [{ value: 'drawn', label: '🎨 Drawn' }, { value: 'real', label: '📷 Realistic' }];

function LockedRow({ what, text }: { what: FeatureId; text: string }) {
  return <button type="button" onClick={() => showLocked(what)} className="flex h-10 w-full items-center gap-2 rounded-xl bg-black/[0.04] px-3 text-left text-[12px] font-semibold text-ink/55"><LockBadge /> {text}</button>;
}

export function EnvironmentControls() {
  const engine = useEngine();
  useEngineVersion();
  const profile = useProfile();
  const env = engine.env;
  return (
    <>
      <Slider label={<span className="flex items-center gap-1">{env.time > 6 && env.time < 19 ? <Sun size={14} /> : <Moon size={14} />} Time of day</span>} value={env.time} min={0} max={23.99} step={0.05} format={timeLabel} onChange={(v) => engine.setEnv({ time: v }, false)} onCommit={() => engine.changed()} />
      <Slider label="Day–night cycle speed" value={env.daySpeed} min={0} max={12} step={0.5} format={(v) => (v === 0 ? 'paused' : `${v} h / min`)} onChange={(v) => engine.setEnv({ daySpeed: v }, false)} />
      <div><div className="mb-1 text-[13px] font-semibold text-ink/80">Weather</div>{isUnlocked('weather', profile) ? <Segmented value={env.weather} onChange={(w) => engine.setEnv({ weather: w })} options={WEATHERS} /> : <LockedRow what="weather" text="Weather unlocks with your next completed expedition" />}</div>
      <div><div className="mb-1 text-[13px] font-semibold text-ink/80">Season</div>{isUnlocked('seasons', profile) ? <Segmented size="sm" value={env.season} onChange={(s) => engine.setEnv({ season: s })} options={SEASONS} /> : <LockedRow what="seasons" text="Seasons unlock later on your ranger path" />}</div>
      {/* (a forecast brings its own wind) */}
      {!env.forecast && <Slider label="Wind" value={env.wind} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => engine.setEnv({ wind: v }, false)} onCommit={() => engine.changed()} />}
      {isUnlocked('weather', profile) && <ForecastControls edit />}
      <Slider label="Mist" value={env.fog} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => engine.setEnv({ fog: v }, false)} onCommit={() => engine.changed()} />
    </>
  );
}

function DioramaPanel({ onCollapse, compact }: { onCollapse?: () => void; compact?: boolean }) {
  const engine = useEngine();
  useEngineVersion();
  const env = engine.env;
  const t = engine.terrain;
  const placed = engine.actorList.filter((x) => !x.isClone);
  return (
    <div className="flex h-full flex-col" data-tour="world-panel">
      {compact ? (
        <div className="flex items-baseline gap-2 border-b border-black/5 px-3 py-1.5">
          <div className="font-display text-[15px] font-bold">🌍 World & land</div>
          <div className="truncate text-[11.5px] text-ink/55">Tap an object or label to edit it</div>
        </div>
      ) : (
        <div className="border-b border-black/5 p-3">
          <SideHeader icon="🌍" accent="#3f7d3a" title="World & land" subtitle="Tap an object to edit it"
            action={onCollapse && <IconBtn label="Hide panel" onClick={onCollapse} className="h-9 w-9 text-ink/50"><PanelRightClose size={18} /></IconBtn>} />
        </div>
      )}
      {placed.length > 0 && (
        <div className="border-b border-black/5 bg-black/[0.02] px-3 py-2">
          <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-ink/55">
            <span>In this diorama ({placed.length})</span>
            <span className="font-normal normal-case text-ink/45">Tap to select</span>
          </div>
          <div className="dd-scroll-x flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {placed.map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => {
                  uiSound('tick');
                  haptic(6);
                  engine.select(x.id);
                  engine.focusActor(x.id, 0.7);
                }}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-xl bg-white px-2.5 font-display text-xs font-semibold text-ink shadow-sm ring-1 ring-black/8 transition active:scale-95"
              >
                <span aria-hidden="true">{x.def.emoji}</span>
                <span className="max-w-[116px] truncate">{x.name}</span>
                {x.doc.scripts ? <Blocks size={12} className="text-ink/45" aria-hidden="true" /> : null}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-3">
        {t && <Section title="Land tools" tour="land-section"><LandTools /></Section>}
        {t && <SizeSection />}
        {engine.base && <BaseTileSection />}
        <ReadyLandsSection />
        <Section title="Sky & weather"><EnvironmentControls /></Section>
        <Section title="Backdrop" tour="backdrop-section"><BackdropControls /></Section>
        <Section title="Display" tour="look-section">
          <div>
            <div className="mb-1 text-[13px] font-semibold text-ink/80">Look</div>
            <Segmented value={env.look ?? 'drawn'} onChange={(l) => engine.setEnv({ look: l === 'real' ? 'real' : undefined })} options={LOOKS} />
            <p className="mt-1 text-[12px] text-ink/55">{env.look ? 'Photographed ground, rocks, bark, leaves and walls.' : 'Plain painted colours, lighter on small devices.'}</p>
          </div>
          <div><div className="mb-1 text-[13px] font-semibold text-ink/80">Frame</div><Segmented size="sm" value={env.frame === 'open' ? 'island' : env.frame} onChange={(f) => engine.setEnv({ frame: f })} options={FRAMES} /></div>
          <Toggle label="Labels on toothpicks" checked={env.labels} onChange={(v) => engine.setEnv({ labels: v })} />
          <Toggle label="True sizes (no magnifying)" checked={env.trueScale} onChange={(v) => engine.setEnv({ trueScale: v })} />
        </Section>
      </div>
    </div>
  );
}

function BaseTileSection() {
  const engine = useEngine();
  const base = engine.base!;
  const [schema, setSchema] = useState<Record<string, ParamSpec> | null>(null);
  useEffect(() => { let live = true; void getSchema(base.def).then((x) => { if (live) setSchema(x); }); return () => { live = false; }; }, [base.def]);
  const params = engine.doc.base.kind === 'asset' ? engine.doc.base.params : {};
  return (
    <Section title={<span>{base.def.emoji} Habitat tile</span>}>
      <p className="text-[12px] text-ink/60">{base.def.info.blurb}</p>
      {!schema ? <div className="text-sm text-ink/50">Loading…</div> : <ParamControls def={base.def} schema={schema} values={params} onCommit={(patch) => void engine.rebuildBase(patch)} />}
      <FeaturePicker />
    </Section>
  );
}

export { getDef };
