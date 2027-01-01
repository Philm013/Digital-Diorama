import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Map as MapIcon, X, Crosshair, Volume2, Footprints, Earth, Tag, Network, BookOpen, Presentation, Clock, CloudSun, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Pause, Play, Video, Maximize2, Glasses, Smartphone, Move, Library, Swords } from 'lucide-react';
import { XRMode } from '../engine/XRMode';
import { useEngine, useEngineEvent, useEngineVersion, useHome } from './store';
import { Btn, Chip, Fact, Segmented, Slider, ToneContext, statusColor, timeLabel } from './common';
import { useBackLayer } from './backStack';
import { Modal } from './Modal';
import type { PanelId } from './Studio';
import { ROLE_META, LINK_META, dietText, partnersOf, roleOf } from 'world-engine/assets/foodweb';
import { PLANTED, dioramaWeb } from '../game/ecology';
import { FoodWebView } from './FoodWebView';
import { Guide } from './Guide';
import { getDef } from 'world-engine/assets/catalog';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import { speak, stopSpeech, audio } from '../code/sound';
import { ForecastControls } from './Forecast';
import type { Vector3 } from 'three';
import type { AssetDef } from 'world-engine/assets/types';
import type { PlantHit } from 'world-engine/cover/Planting';
import type { Actor } from '../engine/Actor';
import type { Engine } from '../engine/Engine';
import type { Weather } from '../engine/types';
import { AssetThumb } from './AssetThumb';
import { discover, isDiscovered, awardBadge } from '../game/progress';
import { flag } from '../game/ecology';
import { haptic, uiSound } from './feedback';
import { isUnlocked, showLocked, type FeatureId } from '../game/unlocks';
import { useProfile } from './game/useGame';
import { LockBadge } from './game/Locked';
import { landOf } from '../biomes/region';
import { learnSignal } from '../learn/signals';
import { useSpeciesMedia } from './species/media';
import { Credit, SpeciesMore, SpeciesPhoto, StatusScale } from './species/SpeciesInfo';

export function ExploreLayer({ wide, landscape, panel, webAt, onPanel, onClosePanel, onFoodFight }: {
  wide: boolean; landscape?: boolean; playing?: boolean;
  /** the studio's open panel (the food web, optionally opened on one organism, and the guide are two of them) */
  panel: PanelId | null; webAt: string | null; onPanel: (p: PanelId, at?: string) => void; onClosePanel: (p: PanelId) => void;
  onFoodFight?: () => void;
}) {
  const engine = useEngine(), home = useHome();
  useEngineVersion();
  useProfile();
  // (something planted goes by its kind, and by the one of them that was tapped)
  const [card, setCard] = useState<string | null>(null);
  const [plant, setPlant] = useState<PlantHit | null>(null);
  /** opens the card of something in the diorama: a placed object, or the planted thing of a kind that is nearest */
  const visit = (id: string, dur?: number) => {
    const near = id.startsWith(PLANTED) ? engine.garden.nearest(id.slice(PLANTED.length)) : null;
    if (near) { engine.select(null); engine.garden.pick(near); setPlant(near); engine.focusOn(engine.garden.spot(near), near.r, near.tall, dur); } else { engine.garden.pick(null); engine.select(id); engine.focusActor(id, dur); }
    setCard(id);
  };
  const [tour, setTour] = useState(false);
  const [pop, setPop] = useState<'time' | 'weather' | null>(null);
  // the time and weather popovers close when the view or anything else is tapped (the hotbar's own
  // buttons toggle them; the lesson card is left alone)
  const popRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pop) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || popRef.current?.contains(t) || t.closest?.('[data-tour="hotbar"], [data-coach]')) return;
      setPop(null);
    };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [pop]);
  useEngineEvent((e) => {
    if (e.type === 'tap') { setPlant(e.plant ?? null); setCard(e.plant ? PLANTED + e.plant.asset : e.id); }
    if (e.type === 'select' && e.id === null) setCard(null);
  });
  const walking = !!engine.walk?.active;
  const [xrSupport, setXrSupport] = useState({ ar: false, vr: false });
  const [xrOn, setXrOn] = useState(false);
  const [, bumpXr] = useState(0);
  const overlayRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!engine.xr) engine.xr = new XRMode(engine);
    engine.xr.onChange = () => { setXrOn(!!engine.xr?.active); bumpXr((x) => x + 1); };
    void XRMode.support().then(setXrSupport);
  }, [engine]);
  const startXr = (kind: 'ar' | 'vr') => {
    setXrOn(true); // the AR overlay must be visible before the session starts
    engine.select(null);
    requestAnimationFrame(() => {
      engine.xr!.start(kind, overlayRef.current).catch((err: Error) => { setXrOn(false); engine.toast(`Couldn’t start ${kind.toUpperCase()}: ${err.message}`, 'error'); });
    });
  };
  const walkIn = (eye: number) => { engine.walk?.enter(eye); document.dispatchEvent(new CustomEvent('dd-walk', { detail: eye })); };
  // out of the box and into an endless landscape of the same habitat
  const roam = () => { engine.select(null); engine.walk?.enter(1.6, { endless: true }); document.dispatchEvent(new CustomEvent('dd-walk', { detail: 1.6 })); };
  const xrOverlay = (
    <div ref={overlayRef} className={xrOn ? 'pointer-events-none fixed inset-0 z-[60] flex flex-col items-center justify-between p-4' : 'hidden'}>
      <div className="pointer-events-auto rounded-2xl bg-black/60 px-4 py-2 text-center font-display text-sm font-semibold text-white">
        {engine.xr?.kind === 'ar' && !engine.xr.placed ? 'Point your camera at a table or the floor, then tap to place the diorama' : 'Walk around your diorama to look at it from every side'}
      </div>
      <div className="pointer-events-auto flex gap-2">
        {engine.xr?.kind === 'ar' && engine.xr.placed && <Btn onClick={() => engine.xr?.replace()}><Move size={16} /> Move it</Btn>}
        <Btn variant="stop" onClick={() => engine.xr?.stop()}><X size={16} /> Exit</Btn>
      </div>
    </div>
  );
  const subject = subjectOf(engine, card, plant);
  const closeCard = useCallback(() => { setCard(null); engine.select(null); engine.garden.pick(null); }, [engine]);
  useBackLayer(!!subject && !walking && !tour, closeCard);
  // (after every hook: React needs the same hooks on every render, tour or not)
  if (tour) return <Tour landscape={!!landscape} onExit={() => setTour(false)} />;
  const tools: { key: string; icon: React.ReactNode; label: string; on?: boolean; fn: () => void; sep?: boolean; needs?: FeatureId }[] = [
    { key: 'labels', icon: <Tag size={20} />, label: 'Labels', on: engine.env.labels, fn: () => engine.setEnv({ labels: !engine.env.labels }, false) },
    { key: 'time', icon: <Clock size={20} />, label: timeLabel(engine.env.time), on: pop === 'time', fn: () => setPop(pop === 'time' ? null : 'time') },
    { key: 'weather', icon: <CloudSun size={20} />, label: 'Weather', on: pop === 'weather', fn: () => setPop(pop === 'weather' ? null : 'weather'), sep: true, needs: 'weather' },
    { key: 'web', icon: <Network size={20} />, label: 'Food web', fn: () => onPanel('web') },
    ...(onFoodFight ? [{ key: 'foodfight', icon: <Swords size={20} aria-hidden="true" />, label: 'Food Fight', fn: onFoodFight }] : []),
    { key: 'guide', icon: <BookOpen size={20} />, label: 'Guide', fn: () => onPanel('guide') },
    ...(landOf(engine.doc) ? [{ key: 'map', icon: <MapIcon size={20} />, label: 'Map', fn: () => onPanel('map') }] : []),
    // on phones the Journal is in the tab bar
    ...(wide || landscape ? [{ key: 'journal', icon: <Library size={20} />, label: 'Journal', fn: () => onPanel('journal') }] : []),
    { key: 'tour', icon: <Presentation size={20} />, label: 'Tour', fn: () => { audio(); engine.select(null); setTour(true); }, needs: 'tour' },
    { key: 'walk', icon: <Footprints size={20} />, label: 'Walk in', fn: () => walkIn(1.6) },
    ...(engine.terrain ? [{ key: 'roam', icon: <Earth size={20} />, label: 'Roam', fn: roam, needs: 'roam' as const }] : []),
    ...(xrSupport.ar ? [{ key: 'ar', icon: <Smartphone size={20} />, label: 'AR table', fn: () => startXr('ar'), needs: 'xr' as const }] : []),
    ...(xrSupport.vr ? [{ key: 'vr', icon: <Glasses size={20} />, label: 'VR', fn: () => startXr('vr'), needs: 'xr' as const }] : []),
    { key: 'home', icon: <Maximize2 size={20} />, label: 'Overview', fn: () => { engine.follow(null); engine.frameCamera(); learnSignal('overview'); } },
  ];
  return (
    <>
      {subject && !walking && (
        <InfoCard
          subject={subject}
          wide={wide}
          landscape={!!landscape}
          onVisit={(id) => { uiSound('tick'); haptic(6); visit(id, 0.7); }}
          onClose={closeCard}
          onWalk={walkIn}
          onWeb={() => onPanel('web', subject.id)}
        />
      )}
      {!walking && !subject && (
        <div className={clsx('pointer-events-none absolute inset-x-0 z-20 flex justify-center px-2', wide ? 'bottom-4' : 'bottom-2')}>
          <div className="dd-hotbar dd-scroll-x pointer-events-auto relative flex max-w-full items-center gap-1 overflow-x-auto rounded-[22px] p-1.5" data-tour="hotbar">
            {tools.map((t) => (
              <span key={t.key} className="flex shrink-0 items-center gap-1">
                <button onClick={() => { if (t.key !== 'time' && t.key !== 'weather') setPop(null); if (t.needs && !isUnlocked(t.needs)) { showLocked(t.needs); return; } uiSound('tick'); haptic(6); t.fn(); }}
                  className={clsx('dd-hotkey relative flex h-[54px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2 font-display text-[11px] font-semibold transition', t.on ? 'on' : 'text-white/85', t.needs && !isUnlocked(t.needs) && 'opacity-55')}
                  aria-label={t.needs && !isUnlocked(t.needs) ? `${t.label} (locked)` : undefined} data-tour={`explore-${t.key}`}>
                  {t.icon}<span className="whitespace-nowrap">{t.label}</span>
                  {t.needs && !isUnlocked(t.needs) && <LockBadge className="absolute right-1 top-1" />}
                </button>
                {t.sep && <span className="mx-0.5 h-8 w-px bg-white/15" />}
              </span>
            ))}
          </div>
          {pop && (
            <div ref={popRef} className="dd-hotbar dd-pop pointer-events-auto absolute bottom-[calc(100%+10px)] max-h-[calc(100dvh-160px)] w-[min(92vw,360px)] overflow-y-auto overscroll-contain rounded-3xl p-3.5 text-white short:bottom-[calc(100%+6px)] short:p-2.5" onMouseLeave={() => setPop(null)}>
              <ToneContext.Provider value="dark">
                {pop === 'time' && <div data-tour="time-pop"><TimePop /></div>}
                {pop === 'weather' && <div data-tour="weather-pop"><WeatherPop /></div>}
              </ToneContext.Provider>
            </div>
          )}
        </div>
      )}
      {xrOverlay}
      <Modal open={panel === 'web'} onClose={() => onClosePanel('web')} wide="xl" fill icon="🕸️" accent="#3d85c6" title="Food web" subtitle="Who eats whom in this diorama">
        <FoodWebView initial={webAt} onVisit={(id) => { onClosePanel('web'); visit(id); }} />
      </Modal>
      <Modal open={panel === 'guide'} onClose={() => onClosePanel('guide')} wide fill icon={home?.emoji ?? '📦'} accent={BIOME_BY_ID[engine.doc.biome]?.accent} title="Habitat guide" subtitle={home?.name ?? BIOME_BY_ID.blank.name}><Guide /></Modal>
    </>
  );
}

function TimePop() {
  const engine = useEngine();
  useEngineVersion();
  const env = engine.env;
  return (
    <div className="space-y-3 short:space-y-1.5">
      <Slider label="Time of day" value={env.time} min={0} max={23.99} step={0.05} format={timeLabel} onChange={(v) => engine.setEnv({ time: v }, false)} />
      <div className="grid grid-cols-4 gap-1.5">
        {([['🌅', 6.3, 'Sunrise'], ['☀️', 12, 'Midday'], ['🌇', 18.7, 'Sunset'], ['🌙', 22.5, 'Night']] as const).map(([e, h, name]) => (
          <button key={name} type="button" title={name} aria-label={name} onClick={() => engine.setEnv({ time: h }, false)}
            className="dd-hotkey grid h-9 place-items-center rounded-xl text-[17px] [@media(pointer:coarse)]:h-10">{e}</button>
        ))}
      </div>
      <Slider label="Day–night cycle" value={env.daySpeed} min={0} max={12} step={0.5} format={(v) => (v === 0 ? 'paused' : `${v} h/min`)} onChange={(v) => engine.setEnv({ daySpeed: v }, false)} />
    </div>
  );
}
function WeatherPop() {
  const engine = useEngine();
  useEngineVersion();
  const W: { value: Weather; label: string }[] = [{ value: 'clear', label: '☀️' }, { value: 'cloudy', label: '⛅' }, { value: 'rain', label: '🌧️' }, { value: 'storm', label: '⛈️' }, { value: 'snow', label: '❄️' }, { value: 'fog', label: '🌫️' }];
  return (
    <div className="space-y-3 short:space-y-1.5">
      <Segmented value={engine.env.weather} onChange={(w) => engine.setEnv({ weather: w }, false)} options={W} />
      {isUnlocked('seasons')
        ? <div data-tour="season-pick"><Segmented size="sm" value={engine.env.season} onChange={(s) => engine.setEnv({ season: s }, false)} options={[{ value: 'spring', label: '🌱' }, { value: 'summer', label: '☀️' }, { value: 'autumn', label: '🍂' }, { value: 'winter', label: '❄️' }]} /></div>
        : <button type="button" onClick={() => showLocked('seasons')} className="flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.08] font-display text-[13px] font-semibold text-white/65"><LockBadge /> Seasons unlock later on your ranger path</button>}
      {!engine.env.forecast && <Slider label="Wind" value={engine.env.wind} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => engine.setEnv({ wind: v }, false)} />}
      <ForecastControls />
    </div>
  );
}

/* ---------------- docked selected-asset bottom panel ---------------- */
function factText(d: AssetDef, note?: string) { return [note, d.info.fact ?? d.info.blurb].filter(Boolean).join(' '); }

/** what a field card is about: an object placed in the diorama, or one of the many things planted in it (`actor`: null) */
interface Subject { id: string; def: AssetDef; name: string; note?: string; at: Vector3; radius: number; height: number; grown: number; actor: Actor | null }
function subjectOf(e: Engine, id: string | null, plant: PlantHit | null): Subject | null {
  const a = e.getActor(id);
  if (a) return { id: a.id, def: a.def, name: a.name, note: a.doc.note, at: a.root.position.clone(), radius: a.radius, height: a.height, grown: a.model?.exhibitScale ?? 1, actor: a };
  const def = plant && id === PLANTED + plant.asset ? getDef(plant.asset) : null;
  return def && plant ? { id: id!, def, name: def.name, at: e.garden.spot(plant), radius: plant.r, height: plant.tall, grown: 1, actor: null } : null;
}

function InfoCard({
  subject,
  wide,
  landscape,
  onVisit,
  onClose,
  onWalk,
  onWeb,
}: {
  subject: Subject;
  wide: boolean;
  landscape: boolean;
  onVisit: (id: string) => void;
  onClose: () => void;
  onWalk: (eye: number) => void;
  onWeb: () => void;
}) {
  const engine = useEngine();
  const version = useEngineVersion();
  const titleId = useId();
  const { id, def: d, name, note, actor } = subject;
  const web = useMemo(() => dioramaWeb(engine), [engine, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const wnode = web.nodes.find((n) => n.ids.includes(id));
  const role = wnode?.role ?? (d.category === 'plants' ? 'producer' : 'abiotic');
  const rm = ROLE_META[role];
  const info = d.info;
  const chain = [info.kingdom, info.phylum, info.class, info.order, info.family].filter(Boolean) as string[];
  const ex = subject.grown;
  const [following, setFollowing] = useState(false);

  // Measure parent viewport height for responsive bottom-sheet snaps (Peek / Comfort / Expanded)
  const cardRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [parentH, setParentH] = useState(600);
  const [snapIdx, setSnapIdx] = useState<0 | 1 | 2>(1);
  const [dragH, setDragH] = useState<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const dragRef = useRef<{
    y0: number;
    h0: number;
    lastY: number;
    lastT: number;
    v: number;
    moved: boolean;
    onButton: boolean;
  } | null>(null);

  useEffect(() => {
    const p = cardRef.current?.parentElement;
    if (!p) return;
    const sync = () => setParentH(Math.max(240, p.clientHeight));
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(p);
    return () => ro.disconnect();
  }, []);

  const snaps = useMemo<[number, number, number]>(() => {
    const peek = 50;
    const comfort =
      landscape && !wide
        ? Math.max(172, Math.min(parentH - 40, Math.round(parentH * 0.58)))
        : wide
          ? Math.max(268, Math.min(430, Math.round(parentH * 0.48)))
          : Math.max(242, Math.min(parentH - 64, Math.round(parentH * 0.50)));
    const expanded = Math.max(comfort + 44, Math.min(parentH - 10, Math.round(parentH * 0.86)));
    return [peek, comfort, expanded];
  }, [parentH, wide, landscape]);

  const panelH = dragH ?? snaps[snapIdx];

  // Reading the panel discovers the species (XP the first time); switching actors resets scroll cleanly
  const [discoveredNow, setDiscoveredNow] = useState<string | null>(null);
  useEffect(() => {
    setFollowing(false);
    setScrollTop(0);
    scrollRef.current?.scrollTo({ top: 0 });
    setSnapIdx((cur) => (cur === 0 ? 1 : cur));
    if (d.living !== false && !isDiscovered(d.id)) {
      setDiscoveredNow(id);
    } else {
      setDiscoveredNow(null);
    }
    if (d.living !== false) discover(d.id, d.name, d.emoji);
  }, [id, d]);

  const isNew = discoveredNow === id;

  useEffect(() => () => { engine.follow(null); stopSpeech(); }, [engine, id]);

  // Optically frame the 3D scene in the visible viewport above the docked bottom panel
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const apply = () => {
      const maxInset = Math.round(parentH * (wide ? 0.55 : 0.62));
      engine.setViewInset(Math.min(el.offsetHeight + 8, maxInset), 0);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    const p = subject.at.clone();
    p.y += subject.height * 0.5;
    engine.centerOn(p);
    return () => { ro.disconnect(); engine.setViewInset(0, 0); };
  }, [engine, id, parentH, wide]); // eslint-disable-line react-hooks/exhaustive-deps

  // everything there is to visit: the objects, then each kind of planted thing
  const stops = useMemo(
    () => [...engine.actorList.filter((a) => !a.isClone && a.root.visible && a.def.category !== 'sky' && a.def.category !== 'habitats').map((a) => a.id), ...engine.planted.map((p) => PLANTED + p.def.id)],
    [engine, version], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const step = (dir: -1 | 1) => { if (stops.length > 1) onVisit(stops[(stops.indexOf(id) + dir + stops.length) % stops.length]); };
  const focus = (dur?: number, done?: () => void) => engine.focusOn(actor ? actor.root.position : subject.at, subject.radius, subject.height, dur, done);

  const readAloud = () => {
    audio();
    void speak(`${name}. ${info.scientific ? 'Scientific name: ' + info.scientific + '.' : ''} ${factText(d, note)}`);
  };

  // Drag handle pointer gestures (resize between Peek / Comfort / Expanded, or fling below Peek to dismiss)
  const onHandleDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, select, textarea, a')) return;
    const onButton = !!t.closest('button');
    if (!onButton) e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      y0: e.clientY,
      h0: panelH,
      lastY: e.clientY,
      lastT: performance.now(),
      v: 0,
      moved: false,
      onButton,
    };
  };
  const onHandleMove = (e: React.PointerEvent<HTMLElement>) => {
    const s = dragRef.current;
    if (!s) return;
    const dy = s.y0 - e.clientY; // + = dragging upward
    if (!s.moved && Math.abs(dy) > (s.onButton ? 10 : 4)) {
      s.moved = true;
      if (s.onButton) {
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      }
    }
    if (!s.moved) return;
    const now = performance.now();
    s.v = (s.lastY - e.clientY) / Math.max(1, now - s.lastT); // px/ms, + = up, - = down
    s.lastY = e.clientY;
    s.lastT = now;
    setDragH(Math.max(28, Math.min(snaps[2] * 1.02, s.h0 + dy)));
  };
  const onHandleUp = () => {
    const s = dragRef.current;
    dragRef.current = null;
    if (!s) return;
    if (!s.moved) {
      if (!s.onButton) {
        setDragH(null);
        setSnapIdx((cur) => (cur === 0 ? 1 : cur === 1 ? 2 : 1));
        uiSound('tick');
      }
      return;
    }
    const cur = dragH ?? panelH;
    setDragH(null);
    // Dragged down past peek or flung swiftly downward from peek/comfort -> close panel
    if (cur < snaps[0] - 12 || (s.v < -0.65 && cur <= snaps[1] + 12 && snapIdx <= 1)) {
      haptic(8);
      onClose();
      return;
    }
    let best: 0 | 1 | 2 = 1;
    if (Math.abs(s.v) > 0.45) {
      if (s.v > 0) best = cur < snaps[1] - 12 ? 1 : 2;
      else best = cur > snaps[1] + 12 ? 1 : 0;
    } else {
      let bestDist = Infinity;
      ([0, 1, 2] as const).forEach((i) => {
        const dist = Math.abs(snaps[i] - cur);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      });
    }
    setSnapIdx(best);
    haptic(6);
  };

  const eatsList = wnode ? web.food(wnode.id).map((e) => ({ n: web.byId.get(e.from)!, kind: e.kind })) : [];
  const eatenBy = wnode ? web.eaters(wnode.id).map((e) => ({ n: web.byId.get(e.to)!, kind: e.kind })) : [];
  const partners = partnersOf(d.id).filter((p) => web.nodes.some((n) => n.def?.id === p.other));
  const media = useSpeciesMedia(d.living !== false ? d.id : undefined);
  const tall = d.living !== false && media !== null && (media === undefined || !!media.photo);

  // Smooth 0 -> 1 scroll progress driving the shrinking name bar (1 immediately in Peek snap)
  const collapse = snapIdx === 0 ? 1 : Math.max(0, Math.min(1, (scrollTop - 14) / 52));
  const isSlim = collapse > 0.55;
  const topBtnCls = isSlim
    ? 'bg-black/[0.06] text-ink/80 hover:bg-black/12'
    : 'bg-black/45 text-white backdrop-blur-sm hover:bg-black/60';

  return (
    <section
      ref={cardRef}
      aria-labelledby={titleId}
      data-tour="species-card"
      className={clsx(
        'dd-asset-sheet pointer-events-auto absolute bottom-0 z-30 flex flex-col overflow-hidden rounded-t-[24px]',
        dragH === null && 'dd-asset-sheet-snap',
        wide ? 'inset-x-0 mx-auto w-full max-w-[680px]' : 'inset-x-0 w-full',
      )}
      style={{ height: panelH, ['--role' as string]: rm.color }}
    >
      {/* -------- Pinned Top Handle & Shrinking Slim Identification Line -------- */}
      <div
        className="absolute inset-x-0 top-0 z-20 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onHandleDown}
        onPointerMove={onHandleMove}
        onPointerUp={onHandleUp}
        onPointerCancel={onHandleUp}
      >
        {/* Frosted slim bar backdrop that materializes smoothly on scroll */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border-b border-black/10 bg-[#fbf8f1]/96 backdrop-blur-md"
          style={{ opacity: collapse }}
        >
          <div className="absolute inset-x-0 bottom-0 h-[2px]" style={{ backgroundColor: rm.color, opacity: 0.85 }} />
        </div>

        {/* Tactile drag grip indicator */}
        <div className="relative flex justify-center pb-0.5 pt-1.5" aria-hidden="true">
          <span
            className={clsx(
              'h-1 w-9 rounded-full transition-colors duration-150',
              isSlim ? 'bg-black/22' : 'bg-white/80 shadow-[0_1px_2px_rgba(0,0,0,0.45)]',
            )}
          />
        </div>

        {/* Single-line identity + controls strip */}
        <div className="relative flex h-[34px] items-center gap-2 px-3 pb-1">
          {/* Shrunk slim asset identity (hidden at scrollTop=0 over hero; glides in as hero scrolls away) */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => {
              uiSound('tick');
              if (snapIdx === 0) setSnapIdx(1);
              else scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={clsx(
              'flex min-w-0 flex-1 items-center gap-2 text-left outline-none',
              isSlim ? 'pointer-events-auto' : 'pointer-events-none',
            )}
            style={{ opacity: collapse, transform: `translateY(${(1 - collapse) * 5}px)` }}
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-white shadow-xs ring-1 ring-black/10">
              <AssetThumb id={d.id} emoji={d.emoji} size={22} />
            </span>
            <span className="truncate font-display text-[14px] font-bold leading-none text-ink">{name}</span>
            <span className="hidden shrink-0 items-center gap-1 rounded-full bg-black/[0.06] px-1.5 py-0.5 text-[10.5px] font-bold text-ink/75 min-[360px]:inline-flex">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: rm.color }} />
              {rm.label}
            </span>
          </button>

          {/* Always-reachable compact top-right controls */}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {isSlim && (
              <>
                <button
                  type="button"
                  aria-label={`Read ${name} aloud`}
                  onClick={() => { uiSound('tick'); readAloud(); }}
                  className={clsx('grid h-7 w-7 place-items-center rounded-xl transition active:scale-95', topBtnCls)}
                >
                  <Volume2 size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Focus camera on ${name}`}
                  onClick={() => { uiSound('tick'); focus(); }}
                  className={clsx('grid h-7 w-7 place-items-center rounded-xl transition active:scale-95', topBtnCls)}
                >
                  <Crosshair size={15} aria-hidden="true" />
                </button>
              </>
            )}
            {!isSlim && stops.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous organism in diorama"
                  onClick={() => step(-1)}
                  className={clsx('grid h-7 w-7 place-items-center rounded-xl transition active:scale-95', topBtnCls)}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next organism in diorama"
                  onClick={() => step(1)}
                  className={clsx('grid h-7 w-7 place-items-center rounded-xl transition active:scale-95', topBtnCls)}
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </>
            )}
            <button
              type="button"
              aria-label={snapIdx === 2 ? 'Compact panel size' : 'Expand panel for reading'}
              onClick={() => {
                uiSound('tick');
                setSnapIdx((cur) => (cur === 2 ? 1 : cur === 0 ? 1 : 2));
              }}
              className={clsx('grid h-7 w-7 place-items-center rounded-xl transition active:scale-95', topBtnCls)}
            >
              {snapIdx === 2 ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
            </button>
            <button
              type="button"
              aria-label="Close panel"
              onClick={() => { uiSound('tick'); onClose(); }}
              className={clsx('grid h-7 w-7 place-items-center rounded-xl transition active:scale-95', topBtnCls)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* -------- Scrollable Hero & Reading Body -------- */}
      <div
        ref={scrollRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className={clsx(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain',
          (wide || landscape) && 'pb-[max(env(safe-area-inset-bottom),8px)]',
          snapIdx === 0 && dragH === null && 'invisible pointer-events-none',
        )}
      >
        {tall ? (
          <SpeciesPhoto
            def={d}
            media={media}
            fallbackModel={false}
            className={clsx('shrink-0 border-b-[3px]', wide ? 'h-[164px]' : landscape ? 'h-[124px]' : 'h-[142px]')}
            overlay={(photo) => (
              <>
                <div
                  aria-hidden="true"
                  className={clsx(
                    'pointer-events-none absolute inset-0',
                    photo
                      ? 'bg-gradient-to-t from-black/80 via-black/32 to-black/22'
                      : 'bg-gradient-to-t from-black/55 via-transparent to-black/18',
                  )}
                />
                {!photo && (
                  <span className="absolute bottom-2 left-2.5">
                    <AssetThumb id={d.id} emoji={d.emoji} size={80} />
                  </span>
                )}
                <div
                  className={clsx(
                    'absolute inset-x-0 bottom-0 pb-2.5 pr-3 text-white [text-shadow:0_1px_3px_rgba(0,0,0,.55)]',
                    photo ? 'pl-[74px]' : 'pl-[98px]',
                  )}
                  style={{
                    opacity: Math.max(0, 1 - collapse * 1.08),
                    transform: `translateY(${-collapse * 10}px) scale(${1 - collapse * 0.08})`,
                    transformOrigin: 'left bottom',
                  }}
                >
                  {isNew && (
                    <span className="dd-ribbon mb-1 inline-block rounded-full px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider [text-shadow:none]">
                      ✨ New discovery +15 XP
                    </span>
                  )}
                  <h2 id={titleId} className="font-display text-[20px] font-bold leading-tight sm:text-[22px]">
                    {name}
                  </h2>
                  {info.scientific && <div className="truncate text-[13px] italic text-white/90">{info.scientific}</div>}
                </div>
              </>
            )}
          />
        ) : (
          <div
            className="dd-species-hero relative isolate border-b-[3px] px-3.5 pb-3 pt-8 text-white"
            style={{ borderColor: rm.color }}
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-black/55 via-black/20 to-black/18" />
            <div
              className="flex items-center gap-3"
              style={{
                opacity: Math.max(0, 1 - collapse * 1.08),
                transform: `translateY(${-collapse * 8}px) scale(${1 - collapse * 0.07})`,
                transformOrigin: 'left bottom',
              }}
            >
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/90 shadow-sm ring-2 ring-white/70">
                <AssetThumb id={d.id} emoji={d.emoji} size={50} />
              </span>
              <div className="min-w-0 flex-1 [text-shadow:0_1px_3px_rgba(0,0,0,.5)]">
                {isNew && (
                  <span className="dd-ribbon mb-1 inline-block rounded-full px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider [text-shadow:none]">
                    ✨ New discovery +15 XP
                  </span>
                )}
                <h2 id={titleId} className="font-display text-[20px] font-bold leading-tight sm:text-[22px]">
                  {name}
                </h2>
                {info.scientific && <div className="truncate text-[13px] italic text-white/90">{info.scientific}</div>}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2.5 px-3.5 pb-4 pt-2.5 text-sm sm:px-4">
          {media?.photo && <Credit c={media.photo} />}

          {/* chips and quick actions (they scroll away, so reading gets the full height) */}
          <div className="flex flex-wrap items-center gap-1">
            <Chip color={rm.color}>{rm.emoji} {rm.label}</Chip>
            {info.diet && info.diet !== 'none' && info.diet !== 'producer' && <Chip color="#4b5b6b">diet: {info.diet}</Chip>}
            {info.status && <Chip color={statusColor(info.status)}>{info.status}</Chip>}
          </div>

          <div className={clsx('grid gap-1.5', actor ? 'grid-cols-4' : 'grid-cols-3')} role="group" aria-label="Organism camera and audio actions">
            <CardBtn icon={<Crosshair size={15} aria-hidden="true" />} label="Focus" onClick={() => focus()} />
            <CardBtn icon={<Volume2 size={15} aria-hidden="true" />} label="Read" onClick={readAloud} />
            {actor && (
              <CardBtn
                icon={<Video size={15} aria-hidden="true" />}
                label={following ? 'Stop' : 'Follow'}
                on={following}
                onClick={() => {
                  if (following) {
                    engine.follow(null);
                    setFollowing(false);
                  } else {
                    focus(0.8, () => engine.follow(id));
                    setFollowing(true);
                  }
                }}
              />
            )}
            <CardBtn
              icon={<Footprints size={15} aria-hidden="true" />}
              label="Eye level"
              onClick={() => onWalk(Math.max(0.03, Math.min(1.6, subject.height * 0.9)))}
            />
          </div>

          {(info.fact || info.blurb) && <p className="leading-relaxed text-ink/90">💡 {info.fact ?? info.blurb}</p>}
          {note && (
            <div className="rounded-2xl bg-amber-50 p-3 text-ink/90 ring-1 ring-amber-200">
              <div className="mb-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-800">My notes</div>
              {note}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-4">
            {info.habitat && <Fact k="Lives in" v={info.habitat} />}
            {info.size && <Fact k="Real size" v={info.size} />}
            {!actor && <Fact k="Planted here" v={String(engine.garden.count(d.id))} />}
            {ex >= 1.05 && <Fact k="Shown at" v={`×${ex < 10 ? ex.toFixed(1) : Math.round(ex)} life size`} />}
            {d.loco !== 'sessile' && d.loco !== 'scenery' && (
              <Fact
                k="Moves by"
                v={{ walk: 'walking', fly: 'flying', swim: 'swimming', slither: 'slithering', hop: 'hopping', crawl: 'crawling', drive: d.water ? 'boat' : 'being driven' }[d.loco] ?? d.loco}
              />
            )}
          </div>

          {d.living !== false && (
            <div className="space-y-1.5 rounded-2xl bg-black/[0.035] p-3 text-[12.5px]">
              {d.category === 'animals' && d.info.eats?.length ? (
                <div className="text-ink/80">
                  <b className="text-ink/90">Diet:</b> {dietText(d)}
                </div>
              ) : null}
              {wnode?.hungry && (
                <div className="rounded-xl bg-red-50 px-2.5 py-1.5 font-semibold text-red-800 ring-1 ring-red-200">
                  ⚠️ Nothing it can eat is here yet.
                </div>
              )}
              {eatsList.length > 0 && <FoodRow label={wnode?.role === 'decomposer' ? '♻ Breaks down:' : '🍽️ Eats here:'} items={eatsList} />}
              {eatenBy.length > 0 && <FoodRow label={wnode?.source ? '♻ Recycled by:' : '⚠️ Eaten by:'} items={eatenBy} />}
              {partners.map((p) => (
                <div key={p.other} className="text-emerald-800">
                  <b>🤝 Partner — {getDef(p.other)?.name}:</b> {p.how}
                </div>
              ))}
              <button
                type="button"
                onClick={onWeb}
                className="mt-0.5 flex items-center gap-1 font-display text-[12.5px] font-bold text-[#2563eb] hover:underline"
              >
                🕸️ See it in the food web →
              </button>
            </div>
          )}

          {d.living !== false && <StatusScale status={info.status} redlist={media?.redlist} iucn={media?.iucn} />}
          <SpeciesMore media={media} name={d.name} />
          {chain.length > 1 && (
            <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold text-ink/65" aria-label="Classification">
              {chain.map((c, i) => (
                <span key={c + i} className="flex items-center gap-1">
                  {i > 0 && <span className="text-ink/40">›</span>}
                  <span className="rounded-md bg-black/5 px-1.5 py-0.5">{c}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
function CardBtn({ icon, label, onClick, on }: { icon: React.ReactNode; label: string; onClick: () => void; on?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => { uiSound('tick'); onClick(); }}
      className={clsx(
        'flex h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 font-display text-[11.5px] font-semibold leading-none transition active:scale-95 sm:h-[38px] sm:flex-row sm:gap-1.5 sm:px-2 sm:text-[12px]',
        on ? 'bg-amber-200 text-ink ring-1 ring-amber-400' : 'bg-black/[0.05] text-ink/85 hover:bg-black/[0.09]',
      )}
    >
      {icon}
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}
function FoodRow({ label, items }: { label: string; items: { n: { id: string; name: string; emoji: string; count: number }; kind: keyof typeof LINK_META }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <b className="mr-1">{label}</b>
      {items.slice(0, 8).map(({ n, kind }) => (
        <span key={n.id + kind} className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-semibold ring-1 ring-black/10">
          {n.emoji} {n.name}{n.count > 1 ? ` ×${n.count}` : ''}
          {kind !== 'eats' && kind !== 'recycles' && <span className="text-[10px] font-bold uppercase" style={{ color: LINK_META[kind].color }}>{kind === 'eggs' ? 'eggs' : kind === 'scavenges' ? 'remains' : 'host'}</span>}
        </span>
      ))}
      {items.length > 8 && <span className="text-ink/50">+{items.length - 8} more</span>}
    </div>
  );
}

/* ---------------- guided tour ---------------- */
function tourStops(engine: Engine) {
  const actors = engine.actorList.filter((a) => !a.isClone && a.root.visible && a.def.category !== 'sky' && a.def.category !== 'habitats');
  // up the food web: producers, plant-eaters, predators by trophic level, then decomposers
  const web = dioramaWeb(engine);
  const tlOf = new Map<string, number>();
  for (const n of web.nodes) for (const id of n.ids) tlOf.set(id, n.role === 'decomposer' ? 9 : n.tl);
  const order = (a: Actor) => tlOf.get(a.id) ?? 10;
  const withNotes = actors.filter((a) => (a.doc.note ?? '').trim());
  const pool = withNotes.length >= 3 ? withNotes : actors.filter((a) => a.def.living !== false);
  // one stop per species keeps the tour moving
  const seen = new Set<string>();
  return pool.sort((a, b) => order(a) - order(b)).filter((a) => { if (seen.has(a.def.id)) return false; seen.add(a.def.id); return true; }).slice(0, 24);
}
/**
 * The guided tour, docked along the bottom in the HUD's dark glass (like a Food Fight dock): who is at this stop,
 * its fact or the student's notes, read aloud, and the controls. The view keeps each stop centred above the dock.
 */
function Tour({ onExit, landscape }: { onExit: () => void; landscape: boolean }) {
  const engine = useEngine();
  const stops = useMemo(() => tourStops(engine), [engine]);
  const [i, setI] = useState(-1);
  const [auto, setAuto] = useState(true);
  const [narrate, setNarrate] = useState(true);
  const timer = useRef(0);
  const dock = useRef<HTMLDivElement>(null);
  const b = BIOME_BY_ID[engine.doc.biome];
  const stop = i >= 0 ? stops[i] : null;
  const text = stop ? `${stop.name}. ${factText(stop.def, stop.doc.note)}` : `${engine.doc.title}${engine.doc.author ? ', by ' + engine.doc.author : ''}. ${engine.doc.description || b?.guide.summary || ''}`;
  const role = stop ? ROLE_META[roleOf(stop.def)] : null;
  // frame the view in the room above the dock
  useEffect(() => {
    const el = dock.current;
    if (!el) return;
    const apply = () => engine.setViewInset(el.offsetHeight + 12, 0);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => { ro.disconnect(); engine.setViewInset(0, 0); };
  }, [engine]);
  useEffect(() => {
    if (i < 0) { engine.select(null); engine.frameCamera(); }
    else if (stop) { engine.select(stop.id); engine.focusActor(stop.id, 1.4); }
    stopSpeech();
    let cancelled = false;
    const advance = () => { if (!cancelled && auto) setI((x) => (x + 1 < stops.length ? x + 1 : x)); };
    clearTimeout(timer.current);
    if (narrate) void speak(text).then(() => { if (!cancelled) timer.current = window.setTimeout(advance, 1500); });
    else if (auto) timer.current = window.setTimeout(advance, 6500);
    return () => { cancelled = true; clearTimeout(timer.current); };
  }, [i, auto, narrate]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { stopSpeech(); engine.select(null); }, [engine]);
  // reaching the last stop completes the tour quest and badge
  useEffect(() => {
    if (stops.length && i === stops.length - 1) {
      if (flag(engine, 'tour')) engine.changed();
      awardBadge('tour-guide');
      learnSignal('tour-end');
    }
  }, [i, stops.length, engine]);
  const btn = 'dd-ff-focus flex h-10 shrink-0 items-center gap-1.5 rounded-xl font-display text-[13px] font-bold transition disabled:opacity-35';
  const pad = 'px-2.5 sm:px-3';
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-end sm:px-3 sm:pb-3">
      <div ref={dock} data-tour="tour-panel"
        className={clsx('dd-ff-hud dd-pop pointer-events-auto mx-auto w-full max-w-[760px] overflow-hidden rounded-t-[24px] text-white sm:rounded-[24px]', landscape ? 'pb-[max(env(safe-area-inset-bottom),8px)]' : 'pb-2.5')}>
        {/* one segment per stop: how far the tour has come */}
        <div className="flex gap-0.5 px-3 pt-2.5" aria-hidden>
          {[-1, ...stops.map((_, k) => k)].map((k) => <span key={k} className={clsx('h-1 flex-1 rounded-full transition-colors duration-500', k <= i ? 'bg-amber-300' : 'bg-white/15')} />)}
        </div>
        <div className="flex items-start gap-3 px-3 pt-2.5">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#fffdf8] shadow-inner" style={role ? { boxShadow: `0 0 0 2.5px ${role.color}` } : undefined}>
            {stop ? <AssetThumb id={stop.def.id} emoji={stop.def.emoji} size={50} /> : <span className="text-[32px] leading-none">{b?.emoji ?? '📦'}</span>}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[11px] font-bold uppercase tracking-[0.12em] text-amber-300">
              {i < 0 ? 'Welcome to' : `Stop ${i + 1} of ${stops.length}`}{role ? <span className="text-white/55"> · {role.emoji} {role.label}</span> : null}
            </div>
            <div className="truncate font-display text-[20px] font-bold leading-tight sm:text-[22px]">{stop ? stop.name : engine.doc.title}</div>
            <p className={clsx('mt-0.5 text-[13.5px] leading-snug text-white/85', landscape ? 'line-clamp-2' : 'line-clamp-3 sm:line-clamp-4')}>{stop ? factText(stop.def, stop.doc.note) : (engine.doc.description || b?.guide.summary)}</p>
          </div>
          <button type="button" onClick={onExit} data-tour="tour-end" aria-label="End tour" title="End tour"
            className="dd-ff-focus grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20"><X size={18} /></button>
        </div>
        <div className="dd-scroll-x mt-2.5 flex items-center gap-1.5 overflow-x-auto px-3">
          <button type="button" className={clsx(btn, pad, 'bg-white/10 hover:bg-white/20')} disabled={i < 0} onClick={() => setI(i - 1)}><ChevronLeft size={16} /> Back</button>
          <button type="button" className={clsx(btn, 'dd-3d bg-[#2fae4b] px-4 [--edge:#1f7f35]')} disabled={i >= stops.length - 1} onClick={() => setI(i + 1)}>Next <ChevronRight size={16} /></button>
          <button type="button" aria-pressed={auto} className={clsx(btn, pad, auto ? 'bg-amber-300 text-ink' : 'bg-white/10 hover:bg-white/20')} onClick={() => setAuto(!auto)}>{auto ? <Pause size={14} /> : <Play size={14} />} Auto</button>
          <button type="button" aria-pressed={narrate} className={clsx(btn, pad, narrate ? 'bg-amber-300 text-ink' : 'bg-white/10 hover:bg-white/20')} onClick={() => { setNarrate(!narrate); stopSpeech(); }}><Volume2 size={14} /> Narrate</button>
        </div>
      </div>
    </div>
  );
}
