import { Suspense, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, Map as MapIcon, Play, Square, Undo2, Redo2, Compass, Hammer, Blocks, MoreHorizontal, Save, Download, Camera, Maximize, Volume2, VolumeX, Settings2, FileImage, BookOpen, Plus, Trophy, Sparkles, Swords, GraduationCap, type LucideIcon } from 'lucide-react';
import { clsx } from 'clsx';
import { Engine } from '../engine/Engine';
import type { DioramaDoc, Mode } from '../engine/types';
import { ScriptRuntime } from '../code/runtime';
import { Ambience, audio, playSound } from '../code/sound';
import { exportProject, saveProject, makeThumb, downloadDataUrl, fileSafe, saveSettings, type Settings } from '../storage/projects';
import { StudioContext, type StudioApi } from './store';
import { Box, IconBtn, Kicker, Segmented, Toggle } from './common';
import { Modal, PanelHost, closePanels } from './Modal';
import { isTypingTarget } from './hooks';
import { AppBar, TabBar, TopTabs, useLayout, type ShellTab } from './shell';
import { Viewport } from './Viewport';
import { LibraryPanel, InspectorPanel } from './BuildPanels';
import { ExploreLayer } from './ExplorePanels';
import { CodePanel } from './CodePanel';
import { WalkMode } from '../engine/WalkMode';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import { placeById } from 'world-engine/region/places';
import { BottomSheet } from './BottomSheet';
import { ContextBar } from './ContextBar';
import { Celebrations } from './game/Celebrate';
import { HealthChip, XpChip, QuestTracker, QuestLog, MobileQuestBar, MobileQuestDrawer, Popover, Stars, type QuestLearn } from './game/Hud';
import { Journal, journalSummary } from './game/Journal';
import { useGame, useProfile } from './game/useGame';
import { landOf } from '../biomes/region';
import { awardBadge } from '../game/progress';
import { flag } from '../game/ecology';
import { isUnlocked, showLocked } from '../game/unlocks';
import { LockedNotice } from './game/Locked';
import { haptic, uiSound, setUiSound } from './feedback';
import { Coach } from './learn/Coach';
import { LearnHub } from './learn/LearnHub';
import { FoodFightHost, isFoodFightArenaDoc } from './foodfight/FoodFightHost';
import { startLesson, useLearn } from '../learn/store';
import { LESSONS, LESSON_BY_ID, QUEST_LESSON, lessonOpen, nextLesson } from '../learn/lessons';
import { learnSignal } from '../learn/signals';

// the engine carries on a habitat's land (resizing, roaming) from its biome's recipe
Engine.recipeFor = (b) => BIOME_BY_ID[b]?.unsaved ?? BIOME_BY_ID[b]?.terrain;

const WorldPanel = lazy(() => import('./region/WorldPanel')), Replan = lazy(() => import('./region/Replan'));

export interface Toast { id: number; text: string; kind: 'info' | 'error' | 'success' }
/** a command of the More menu (`color`: its icon's tile in the phone panel) */
interface MenuAction { icon: LucideIcon; label: string; hint?: string; color: string; run: () => void }
type MenuEntry = MenuAction | 'sep';
/**
 * The studio's panels, one at a time: each pulls out over the diorama between the top bar and
 * the tab bar (both stay usable); on wide screens the health score is a popover and More a menu.
 * Opening one puts away the one before.
 */
export type PanelId = 'more' | 'map' | 'learn' | 'settings' | 'journal' | 'quests' | 'health' | 'web' | 'guide';

const MODES = [['explore', 'Explore', Compass], ['build', 'Build', Hammer], ['code', 'Code', Blocks]] as const;
/** the More menu's groups, in the order of its separators */
const MENU_GROUPS = ['Play & learn', 'Save & share', 'View & sound'];
const MODE_TABS: ShellTab<Mode>[] = MODES.map(([id, label, icon], k) => ({ id, label, icon, title: `${label} (${k + 1})` }));
const PHONE_TABS: ShellTab<Mode | 'journal'>[] = [...MODE_TABS, { id: 'journal', label: 'Journal', icon: BookOpen, title: 'Field journal (J)' }];

export function Studio({ doc, settings, setSettings, initialFoodFight, onReopen, onExit }: {
  doc: DioramaDoc;
  settings: Settings;
  setSettings: (s: Settings) => void;
  initialFoodFight?: { allowBiomeSwitch: boolean; joinCode?: string } | null;
  /** opens a diorama in place of this one: its land laid out again */
  onReopen: (doc: DioramaDoc) => void;
  onExit: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [api, setApi] = useState<StudioApi | null>(null);
  const [mode, setModeState] = useState<Mode>('explore');
  const [playing, setPlaying] = useState(false);
  const [foodFight, setFoodFight] = useState<{ allowBiomeSwitch: boolean; joinCode?: string } | null>(initialFoodFight ?? null);
  const foodFightRef = useRef(foodFight);
  foodFightRef.current = foodFight;
  const arenaOnly = isFoodFightArenaDoc(doc.id);
  const [loading, setLoading] = useState<{ done: number; total: number; label: string } | null>({ done: 0, total: 1, label: 'Opening the box…' });
  // the studio's own diorama has loaded once: later loads (a Food Fight arena, a diorama put back) keep the match's UI
  const [booted, setBooted] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  /** the open panel (Learn & help is Ranger training's lessons and the reference) */
  const [panel, setPanel] = useState<PanelId | null>(null);
  /** the food web opened on one organism */
  const [webAt, setWebAt] = useState<string | null>(null);
  const openPanel = useCallback((p: PanelId, at?: string) => { if (p === 'web') setWebAt(at ?? null); setPanel(p); }, []);
  /** (only if it is still the open one: a panel handing over to another closes itself as the next opens) */
  const closePanel = useCallback((p: PanelId) => setPanel((cur) => (cur === p ? null : cur)), []);
  const togglePanel = useCallback((p: PanelId) => setPanel((cur) => (cur === p ? null : p)), []);
  /** the plan of a large environment is being changed: the world builder lies over the studio */
  const [replanning, setReplanning] = useState(false);
  const closeMore = useCallback(() => setPanel((cur) => (cur === 'more' ? null : cur)), []);
  const [hostEl, setHostEl] = useState<HTMLElement | null>(null);
  const [title, setTitle] = useState(doc.title);
  const [, force] = useState(0);
  const [libOpen, setLibOpen] = useState(true);
  const [inspOpen, setInspOpen] = useState(true);
  // phones on their side (landscape): the build/code panel moves beside the viewer and the mode tabs into the top bar
  const { wide, landscape, phone } = useLayout();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  useEffect(() => { setUiSound(settings.sound); }, [settings.sound]);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3200);
  }, []);

  /* ---------- engine lifecycle ---------- */
  useEffect(() => {
    const host = hostRef.current!;
    const engine = new Engine(host, settings.quality);
    const runtime = new ScriptRuntime(engine);
    const ambience = new Ambience();
    engine.walk = new WalkMode(engine);
    engine.autosave = (d) => { if (!isFoodFightArenaDoc(d.id) && !foodFightRef.current) void saveProject(d); };
    const studio: StudioApi = { engine, runtime, ambience, settings, setSettings };
    (window as unknown as { __engine: Engine }).__engine = engine;
    (window as unknown as { __runtime: ScriptRuntime }).__runtime = runtime;
    const off = engine.on((e) => {
      if (e.type === 'loading') setLoading({ done: e.done, total: e.total, label: e.label });
      if (e.type === 'loaded') { setLoading(null); setBooted(true); (window as unknown as { __loaded: boolean }).__loaded = true; }
      if (e.type === 'toast') toast(e.text, e.kind);
      if (e.type === 'thunder' && settingsRef.current.sound) playSound('thunder');
    });
    runtime.onState = () => {
      setPlaying(runtime.running);
      if (runtime.running && (engine.actorList.some((a) => a.doc.scripts) || engine.doc.worldScripts)) awardBadge('coder');
    };
    runtime.onError = (who, msg) => toast(`⚠️ ${who}: ${msg}`, 'error');
    engine.onTick.add((dt) => {
      const env = engine.env;
      ambience.biome = engine.doc?.biome ?? 'forest';
      ambience.night = engine.skyState.night;
      ambience.wind = env.wind;
      ambience.rain = env.weather === 'rain' ? 0.7 : env.weather === 'storm' ? 1 : 0;
      ambience.underwater = !!env.underwater || !!engine.walk?.underwater;
      ambience.water = engine.terrain?.waterLevel != null;
      ambience.update(dt);
    });
    setApi(studio);
    void engine.load(doc).then(() => {
      if (!arenaOnly && !foodFightRef.current) void saveProject(engine.serialize());
    });
    return () => {
      off();
      runtime.stop();
      ambience.stop();
      engine.walk?.exit();
      const final = engine.doc && !isFoodFightArenaDoc(engine.doc.id) && !foodFightRef.current ? engine.serialize() : null;
      if (final) void saveProject(final);
      engine.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const engine = api?.engine;
  const runtime = api?.runtime;
  const version = useSyncExternalStore(engine?.subscribe ?? noopSub, engine?.getVersion ?? zero);
  const game = useGame(engine, version, !!engine && !loading && !foodFight && !arenaOnly);
  const profile = useProfile();

  const setMode = useCallback((m: Mode) => {
    if (!engine) return;
    // coding opens further along the ranger path
    if (m === 'code' && !isUnlocked('code')) { showLocked('code'); return; }
    if (engine.walk?.active) engine.walk.exit();
    engine.setMode(m);
    setModeState(m);
    // another mode leaves any panel (and anything opened from one)
    closePanels();
    setPanel(null);
    uiSound('tab');
    haptic(6);
    // panels change the viewport shape: re-frame once the layout has settled
    setTimeout(() => { engine.resize(); if (!engine.selectedId) engine.frameCamera(); }, 60);
  }, [engine]);

  const togglePlay = useCallback(() => {
    if (!runtime) return;
    audio();
    haptic(12);
    if (runtime.running) runtime.stop();
    else runtime.start(true);
    setPlaying(runtime.running);
  }, [runtime]);

  const saveNow = useCallback(async () => {
    if (!engine) return;
    const d = engine.serialize();
    const thumb = await makeThumb(engine.screenshot());
    const ok = await saveProject(d, thumb);
    toast(ok ? 'Saved on this device ✓' : 'Could not save — try downloading a copy', ok ? 'success' : 'error');
  }, [engine, toast]);

  const exiting = useRef(false);
  const exit = useCallback(async () => {
    if (exiting.current) return;
    exiting.current = true;
    if (engine?.doc && !isFoodFightArenaDoc(engine.doc.id) && !foodFightRef.current) {
      runtime?.stop();
      try {
        const d = engine.serialize();
        const thumb = await makeThumb(engine.screenshot());
        await saveProject(d, thumb);
      } catch (err) { console.error(err); }
    }
    onExit();
  }, [engine, runtime, onExit]);
  // the phone's Back button (see App) asks to leave
  useEffect(() => {
    const fn = () => void exit();
    document.addEventListener('dd-exit', fn);
    return () => document.removeEventListener('dd-exit', fn);
  }, [exit]);

  // the inspector's "Code" button asks to switch modes
  useEffect(() => {
    const fn = (e: Event) => setMode((e as CustomEvent<Mode>).detail);
    document.addEventListener('dd-mode', fn);
    return () => document.removeEventListener('dd-mode', fn);
  }, [setMode]);
  // and the land's own panel for its map or its plan
  useEffect(() => {
    const fn = (e: Event) => { if ((e as CustomEvent<'map' | 'plan'>).detail === 'map') setPanel('map'); else setReplanning(true); };
    document.addEventListener('dd-land', fn);
    return () => document.removeEventListener('dd-land', fn);
  }, []);
  // walking in counts towards quests and badges
  useEffect(() => {
    const fn = (e: Event) => {
      if (!engine) return;
      const eye = (e as CustomEvent<number>).detail;
      if (flag(engine, 'walk')) engine.changed();
      if (eye <= 0.05) awardBadge('tiny-explorer');
    };
    document.addEventListener('dd-walk', fn);
    return () => document.removeEventListener('dd-walk', fn);
  }, [engine]);

  /* ---------- keyboard ---------- */
  useEffect(() => {
    if (!engine || !runtime) return;
    const down = (e: KeyboardEvent) => {
      if (foodFightRef.current) return;
      if (runtime.running) runtime.key(e.key === ' ' ? ' ' : e.key, true);
      if (isTypingTarget(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      // (not while walking: the land under your feet would change)
      if (mod && e.key.toLowerCase() === 'z' && !engine.walk?.active) { e.preventDefault(); if (!e.shiftKey) learnSignal('undo'); void (e.shiftKey ? engine.redo() : engine.undo()); return; }
      if (mod && e.key.toLowerCase() === 'y' && !engine.walk?.active) { e.preventDefault(); void engine.redo(); return; }
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); void saveNow(); return; }
      if (engine.walk?.active) { if (e.key === 'Escape') { engine.walk.exit(); force((x) => x + 1); } return; }
      if (!mod && !runtime.running && ['1', '2', '3'].includes(e.key)) { setMode(MODES[Number(e.key) - 1][0]); return; }
      const sel = engine.selectedId;
      const plant = engine.garden.picked;
      if ((e.key === 'Delete' || e.key === 'Backspace') && (sel || plant) && mode === 'build' && !runtime.running) { e.preventDefault(); if (sel) engine.removeActor(sel); else void engine.garden.remove(plant!); uiSound('trash'); }
      else if (e.key.toLowerCase() === 'd' && sel && mode === 'build' && !runtime.running) void engine.duplicateActor(sel);
      else if (e.key.toLowerCase() === 'f' && sel) engine.focusActor(sel);
      else if (e.key.toLowerCase() === 'r' && mode === 'build' && engine.brush.tool === 'stamp') { engine.land.stamp.angle += (e.shiftKey ? -1 : 1) * Math.PI / 8; engine.changed(false); }
      else if ((e.key.toLowerCase() === 'r' || e.key === '+' || e.key === '=' || e.key === '-') && sel && mode === 'build' && !runtime.running) {
        // R / Shift+R turn by 45°, + and − resize the selected object
        const a = engine.getActor(sel);
        if (a) {
          engine.pushUndo();
          if (e.key.toLowerCase() === 'r') a.root.rotation.y += (e.shiftKey ? 1 : -1) * Math.PI / 4;
          else { a.root.scale.setScalar(Math.min(4, Math.max(0.25, a.root.scale.x * (e.key === '-' ? 1 / 1.15 : 1.15)))); a.syncLabel(); a.updateRing(); }
          engine.commitTransform(a); engine.changed(); uiSound('tick');
        }
      }
      else if (e.key === 'Escape') { if (runtime.running) runtime.stop(); else if (engine.brush.tool) engine.setLandTool(null); else { engine.select(null); engine.garden.pick(null); } }
      else if (e.key.toLowerCase() === 't' && !mod && mode === 'build' && engine.terrain) engine.setTopView(!engine.topView);
      else if ((e.key === '[' || e.key === ']') && mode === 'build' && engine.brush.tool) {
        // [ and ] size the brush or the landform
        const k = e.key === ']' ? 1.15 : 1 / 1.15;
        if (engine.brush.tool === 'stamp') engine.land.stamp.radius = Math.min(40, Math.max(0.8, +(engine.land.stamp.radius * k).toFixed(1)));
        else if (engine.brush.tool === 'area') engine.land.area.brush = Math.min(30, Math.max(0.5, +(engine.land.area.brush * k).toFixed(1)));
        else engine.brush.radius = Math.min(20, Math.max(0.5, +(engine.brush.radius * k).toFixed(1)));
        engine.changed(false);
      }
      else if (e.key.toLowerCase() === 'l' && !mod) engine.setEnv({ labels: !engine.env.labels }, false);
      else if (e.key.toLowerCase() === 'o' && !mod) { engine.frameCamera(); learnSignal('overview'); }
      else if (e.key.toLowerCase() === 'h' && !mod) togglePanel('learn');
      else if (e.key.toLowerCase() === 'j' && !mod) togglePanel('journal');
      else if (e.key.toLowerCase() === 'm' && !mod && landOf(engine.doc)) togglePanel('map');
      else if (e.key.toLowerCase() === 'q' && !mod && mode !== 'code') togglePanel('quests');
    };
    const up = (e: KeyboardEvent) => runtime.key(e.key === ' ' ? ' ' : e.key, false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [engine, runtime, mode, saveNow, setMode, togglePanel]);

  const biome = BIOME_BY_ID[engine?.doc?.biome ?? doc.biome];
  // (a large environment goes by the name of its country)
  const { name, emoji } = doc.region ? placeById(doc.region.plan.place) : biome ?? { name: 'your diorama', emoji: '📦' };
  // dialogs are drawn at the top of the page, outside the studio: they find the habitat's colour on the root
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', biome?.accent ?? '#3f7d3a');
    return () => { root.style.removeProperty('--accent'); };
  }, [biome?.accent]);
  const ctx = useMemo(() => api, [api]);
  const codeLocked = !isUnlocked('code', profile);
  // (Play runs scripts: until coding is unlocked it only shows for dioramas that came with some)
  const hasScripts = !!engine && (!!engine.doc?.worldScripts || engine.actorList.some((a) => !!a.doc.scripts));
  const modeTabs = useMemo(() => MODE_TABS.map((t) => (t.id === 'code' ? { ...t, locked: codeLocked } : t)), [codeLocked]);
  const phoneTabs = useMemo(() => PHONE_TABS.map((t) => (t.id === 'code' ? { ...t, locked: codeLocked } : t)), [codeLocked]);
  const [sheetIdx, setSheetIdx] = useState(1);
  const phonePanel = !wide && !foodFight && (mode === 'build' || mode === 'code');
  const selected = engine?.getActor(engine.selectedId);
  const showContext = !!ctx && !foodFight && mode === 'build' && !playing && !!selected && !selected.isClone && !engine?.walk?.active;
  // roaming the endless world (or inside Food Fight): nothing but the view and its own controls
  const immersive = (!!engine?.walk?.active && !!engine.walk.endless) || !!foodFight;
  const startFoodFightInStudio = useCallback(() => {
    if (!engine) return;
    runtime?.stop();
    if (engine.walk?.active) engine.walk.exit();
    closePanels();
    setPanel(null);
    uiSound('open');
    haptic(8);
    setFoodFight({ allowBiomeSwitch: false });
  }, [engine, runtime]);
  const goCode = useCallback(() => { if (engine && selected) { engine.select(selected.id); setMode('code'); } }, [engine, selected, setMode]);
  const learn = useLearn();
  const lessonOn = !!learn.active && !loading;
  /** a quest's "Show me how": the lesson that teaches it, when it is open on the ranger path */
  const learnable = useCallback((questId: string): QuestLearn => {
    const l = LESSON_BY_ID[QUEST_LESSON[questId] ?? ''];
    if (!l || !lessonOpen(l, profile) || learn.active?.id === l.id) return undefined;
    return () => { uiSound('pop'); closePanel('quests'); startLesson(l.id); };
  }, [profile, learn.active, closePanel]);
  const lessonsDone = LESSONS.filter((l) => learn.done.includes(l.id)).length;
  const menuItems: MenuEntry[] = !engine ? [] : [
    { icon: Swords, label: 'Food Fight', color: '#b45309', run: startFoodFightInStudio },
    { icon: GraduationCap, label: 'Learn & help', hint: 'H', color: '#c98a00', run: () => openPanel('learn') },
    { icon: BookOpen, label: 'Field journal', hint: 'J', color: '#3d85c6', run: () => openPanel('journal') },
    ...(landOf(engine.doc) ? [{ icon: MapIcon, label: 'World map', hint: 'M', color: '#2f8f83', run: () => openPanel('map') }] : []),
    { icon: Trophy, label: 'Quests', hint: 'Q', color: '#e0a800', run: () => openPanel('quests') },
    'sep',
    { icon: Save, label: 'Save now', hint: 'Ctrl+S', color: '#2fae4b', run: () => void saveNow() },
    { icon: Download, label: 'Download project file', color: '#2f8f83', run: () => exportProject(engine.serialize()) },
    { icon: FileImage, label: 'Save a picture', color: '#7c5cff', run: () => downloadDataUrl(`${fileSafe(engine.doc.title)}.png`, engine.screenshot()) },
    'sep',
    { icon: Camera, label: 'Reset camera', hint: 'O', color: '#5a6b7d', run: () => { engine.frameCamera(); learnSignal('overview'); } },
    ...(document.fullscreenEnabled ? [{ icon: Maximize, label: document.fullscreenElement ? 'Exit full screen' : 'Full screen', color: '#5a6b7d', run: () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => {}); } }] : []),
    { icon: api?.ambience.enabled ? VolumeX : Volume2, label: api?.ambience.enabled ? 'Turn off nature sounds' : 'Play nature sounds', color: '#3f7d3a', run: () => { audio(); if (api?.ambience.enabled) api.ambience.stop(); else api?.ambience.start(); force((x) => x + 1); } },
    { icon: Settings2, label: 'Settings', color: '#5a6b7d', run: () => openPanel('settings') },
  ];
  // the phone panel's groups: what comes between the separators
  const menuGroups = menuItems.reduce<MenuAction[][]>((g, it) => { if (it === 'sep') g.push([]); else g[g.length - 1].push(it); return g; }, [[]]);

  return (
    // panels (and dialogs opened from them) pull out over the body, between the top bar and the tab bar
    <PanelHost value={hostEl}>
    <div className="dd-studio flex h-full flex-col" style={{ ['--accent' as string]: biome?.accent ?? '#3f7d3a', ['--dd-safe-top' as string]: immersive ? 'env(safe-area-inset-top)' : '0px' }}>
      {/* ---------------- top bar ---------------- */}
      <AppBar tall={wide} hidden={immersive}>
        <IconBtn label="Back to all dioramas" onClick={() => void exit()} className="text-white hover:bg-white/10" data-tour="back"><ArrowLeft size={21} /></IconBtn>
        <div className={clsx('flex min-w-0 items-center gap-2', phone && 'flex-1')}>
          <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-2xl text-2xl sm:grid [@media(max-height:540px)]:!hidden" style={{ background: 'color-mix(in srgb, var(--accent) 45%, transparent)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.15)' }}>{emoji}</span>
          <div className={clsx('min-w-0 overflow-hidden', phone && 'flex-1')}>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => { if (engine && title.trim() && title !== engine.doc.title) { engine.doc.title = title.trim(); engine.frame.setTitle(engine.doc.title, engine.doc.author ? `by ${engine.doc.author}` : ''); engine.changed(); } }}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
              className={clsx('block min-w-0 truncate rounded-lg bg-transparent px-1.5 font-display text-[15px] font-semibold leading-tight text-white outline-none hover:bg-white/10 focus:bg-white/15 sm:text-lg', phone ? 'w-full' : landscape ? 'w-[19vw]' : 'w-[30vw] max-w-[240px]')}
              aria-label="Diorama title"
              data-tour="title"
            />
            <button onClick={() => togglePanel('quests')} aria-expanded={panel === 'quests'} className="flex max-w-full items-center gap-1 overflow-hidden whitespace-nowrap px-1.5 text-[11px] font-bold text-white/55 hover:text-white/85" title="Quests (Q)" data-tour="quests-link">
              <Stars n={game.stars} size={10} /> <span className="min-w-0 truncate tabular-nums">{game.done}/{game.quests.length || 16} quests</span>
            </button>
          </div>
        </div>
        {!phone && <TopTabs tabs={modeTabs} active={mode} onSelect={setMode} compact={landscape} tour="modes" />}
        {!phone && <div className="flex-1" />}
        {engine && mode === 'build' && wide && <UndoRedo engine={engine} />}
        {engine && !loading && <HealthChip game={game} compact={!wide} sheet={!wide} open={panel === 'health'} onOpen={(v) => (v ? openPanel('health') : closePanel('health'))} />}
        {/* on phones the level is shown in the Journal instead, leaving room for the title */}
        {!phone && <XpChip profile={profile} compact={!wide} onClick={() => openPanel('journal')} />}
        <LearnButton active={panel === 'learn'} onClick={() => { if (panel !== 'learn') uiSound('open'); togglePanel('learn'); }} labelled={wide} />
        {(!codeLocked || playing || hasScripts) && <button onClick={togglePlay} data-tour="play" className={clsx('dd-3d flex h-11 min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-2xl px-3.5 font-display text-[15px] font-bold text-white', playing ? 'bg-[#e8453c] [--edge:#a5241e]' : 'bg-[#3bb34a] [--edge:#23802f]')} title={playing ? 'Stop and reset (Esc)' : 'Run all code'}>
          {playing ? <Square size={16} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          <span className="hidden sm:inline">{playing ? 'Stop' : 'Play'}</span>
        </button>}
        <div className="relative">
          <IconBtn label="More" onClick={() => togglePanel('more')} className="text-white hover:bg-white/10" aria-expanded={panel === 'more'} data-tour="more" data-popover-anchor><MoreHorizontal size={21} /></IconBtn>
          {/* wide screens: a menu under ⋯, put away by Escape or a click anywhere else */}
          <Popover open={panel === 'more' && wide && !!engine} onClose={closeMore} className="w-64">
            <div className="dd-glass rounded-3xl p-2 text-sm text-white">
              {menuItems.map((it, i) => it === 'sep' ? <div key={i} className="my-1 h-px bg-white/10" /> : <MenuItem key={it.label} icon={<it.icon size={16} />} label={it.label} hint={it.hint} onClick={() => { closePanel('more'); it.run(); }} />)}
            </div>
          </Popover>
        </div>
      </AppBar>

      {/* phones: the quest bar under the top bar, in Build and Explore (it makes way for the lesson card while a lesson runs) */}
      {!wide && !immersive && !loading && !foodFight && mode !== 'code' && !engine?.walk?.active && !lessonOn && (
        <MobileQuestBar
          game={game}
          open={panel === 'quests'}
          onToggle={() => {
            uiSound('tick');
            haptic(5);
            if (panel !== 'quests') closePanels();
            togglePanel('quests');
          }}
          learnable={learnable}
        />
      )}

      {/* ---------------- body ---------------- */}
      <div className={clsx('relative flex min-h-0 flex-1', phonePanel && !landscape && 'flex-col')}>
          {ctx && !foodFight && (
            <StudioContext.Provider value={ctx}>
              {wide && mode === 'build' && libOpen && <aside className="dd-side z-20 w-[340px] shrink-0 overflow-hidden border-r border-black/10"><LibraryPanel onCollapse={() => setLibOpen(false)} onOpenLand={() => { ctx.engine.select(null); setInspOpen(true); }} /></aside>}
              {wide && mode === 'code' && <aside className="dd-side z-20 w-[56%] min-w-[460px] max-w-[980px] shrink-0 overflow-hidden border-r border-black/10"><CodePanel /></aside>}
            </StudioContext.Provider>
          )}
        <div className={clsx('relative min-w-0 flex-1', phonePanel && 'min-h-[96px]')} data-tour="viewport">
          <div ref={hostRef} className="absolute inset-0 overflow-hidden bg-[#d8cfc2]" />
          {ctx && (
            <StudioContext.Provider value={ctx}>
              <Viewport mode={foodFight ? 'explore' : mode} playing={playing} toast={toast} />
              {!foodFight && mode === 'explore' && <ExploreLayer wide={wide} landscape={landscape} playing={playing} panel={panel} webAt={webAt} onPanel={openPanel} onClosePanel={closePanel} onFoodFight={startFoodFightInStudio} />}
              {foodFight && booted && engine && (
                <FoodFightHost
                  engine={engine}
                  settings={settings}
                  setSettings={setSettings}
                  playerName={settings.author || profile.name || 'Ranger'}
                  allowBiomeSwitch={foodFight.allowBiomeSwitch}
                  initialJoinCode={foodFight.joinCode}
                  onExitFoodFight={() => {
                    if (arenaOnly) {
                      onExit();
                    } else {
                      setFoodFight(null);
                    }
                  }}
                />
              )}
              {wide && !loading && !foodFight && mode !== 'code' && !engine?.walk?.active && (
                <div className="pointer-events-none absolute left-3 top-3 z-20">
                  <QuestTracker game={game} compact={mode === 'build'} onOpen={() => openPanel('quests')} learnable={learnable} />
                </div>
              )}
              {wide && !foodFight && mode === 'build' && !libOpen && (
                <button onClick={() => setLibOpen(true)} data-tour="open-inventory" className="dd-3d absolute bottom-5 left-4 z-20 flex h-14 items-center gap-2 rounded-2xl bg-[#7c5cff] px-5 font-display text-base font-bold text-white [--edge:#4b33b8]"><Plus size={20} /> Add things</button>
              )}
              {wide && !foodFight && mode === 'build' && !inspOpen && (
                <button onClick={() => setInspOpen(true)} data-tour="open-inspector" className="dd-3d absolute bottom-5 right-4 z-20 flex h-12 items-center gap-2 rounded-2xl bg-white px-4 font-display text-sm font-bold text-ink [--edge:rgba(0,0,0,.2)]"><Settings2 size={18} /> {selected ? 'Edit' : 'Diorama'}</button>
              )}
              {showContext && wide && <ContextBar onCode={goCode} />}
            </StudioContext.Provider>
          )}
          {loading && <LoadingScreen name={name} emoji={emoji} tips={biome?.guide.adaptations} loading={loading} />}
        </div>
        {ctx && !foodFight && wide && mode === 'build' && inspOpen && (
          <StudioContext.Provider value={ctx}>
            <aside className="dd-side z-20 w-[330px] shrink-0 overflow-hidden border-l border-black/10"><InspectorPanel onCollapse={() => setInspOpen(false)} /></aside>
          </StudioContext.Provider>
        )}
        {ctx && phonePanel && (
          <StudioContext.Provider value={ctx}>
            <MobileSheet mode={mode} index={sheetIdx} setIndex={setSheetIdx} side={landscape} showActions={showContext} onCode={goCode} />
          </StudioContext.Provider>
        )}
        {!wide && !foodFight && (
          <MobileQuestDrawer
            open={panel === 'quests'}
            onClose={() => closePanel('quests')}
            game={game}
            learnable={learnable}
          />
        )}
        {/* where panels go on phones and tablets: they pull out over the diorama like the home
            screen's trays, leaving the top bar and the tab bar in place (any tab leaves them) */}
        <div ref={setHostEl} className="contents" />
      </div>

      {/* ---------------- phone tab bar ---------------- */}
      {phone && !immersive && (
        <TabBar label="Modes" tour="modes" tabs={phoneTabs} active={panel === 'journal' ? 'journal' : mode} onSelect={(id) => {
          // the Journal tab opens the journal (in place of any other panel) and, tapped again, puts it away
          if (id === 'journal') { uiSound(panel === 'journal' ? 'tab' : 'open'); haptic(6); closePanels(); setPanel(panel === 'journal' ? null : 'journal'); return; }
          if (id === 'code' && codeLocked) { showLocked('code'); return; }
          // any other tab leaves whatever panel is open, for that mode
          closePanels();
          setPanel(null);
          if (id === mode) return;
          setMode(id);
          if (id !== 'explore') setSheetIdx(1);
        }} />
      )}

      <Celebrations sound={settings.sound} quietDiscoveries={!!foodFight} onLearn={(id) => startLesson(id)} />
      <LockedNotice />
      {ctx && !foodFight && !arenaOnly && (
        <StudioContext.Provider value={ctx}>
          <Coach mode={mode} setMode={setMode} game={game} wide={wide} ready={!loading} tips={settings.tips} sound={settings.sound}
            model={doc.kind === 'model'} biome={{ name: biome ? name : 'diorama', emoji }} onOpenHub={() => openPanel('learn')} />
        </StudioContext.Provider>
      )}

      {/* ---------------- toasts ---------------- */}
      {/* (phones and tablets: over the top bar, since a panel's title bar and its ✕ sit right under it) */}
      <div className={clsx('pointer-events-none fixed left-1/2 z-50 flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2', wide ? 'top-[calc(72px+env(safe-area-inset-top))]' : 'top-[calc(6px+env(safe-area-inset-top))]')}>
        {toasts.map((t) => (
          <div key={t.id} className={clsx('dd-toast rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-lg', t.kind === 'error' ? 'bg-red-600 text-white' : t.kind === 'success' ? 'bg-leaf text-white' : 'dd-glass text-white')}>{t.text}</div>
        ))}
      </div>

      {/* ---------------- panels ---------------- */}
      {/* phones and tablets: the More menu is a panel of big buttons (wide screens: a menu under ⋯) */}
      <Modal open={panel === 'more' && !wide && !!engine} onClose={() => closePanel('more')} icon="🧰" accent="#5a6b7d" title="More" subtitle="Play, save and share, view">
        <div className="space-y-3 pb-1">
          {menuGroups.map((g, k) => (
            <section key={k} aria-label={MENU_GROUPS[k]}>
              <Kicker className="mb-1.5 px-0.5">{MENU_GROUPS[k]}</Kicker>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {g.map((it) => (
                  <button key={it.label} type="button" onClick={() => { uiSound('tick'); closePanel('more'); it.run(); }}
                    className="dd-3d flex min-h-[58px] min-w-0 items-center gap-2.5 rounded-2xl bg-white p-2 pr-2.5 text-left [--edge:rgba(0,0,0,.12)]">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] text-white shadow-sm" style={{ background: it.color }}><it.icon size={19} /></span>
                    <span className="min-w-0 font-display text-[13.5px] font-bold leading-tight text-ink">{it.label}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </Modal>
      <Modal open={panel === 'map' && !!engine && !!landOf(engine.doc)} onClose={() => closePanel('map')} wide fill icon="🗺️" accent="#2f8f83" title="World map" subtitle={`${emoji} ${name}, as it stands now`}>
        {ctx && <StudioContext.Provider value={ctx}><Suspense fallback={null}><WorldPanel onGone={() => closePanel('map')} onPlan={() => { closePanel('map'); setReplanning(true); }} /></Suspense></StudioContext.Provider>}
      </Modal>
      <Modal open={panel === 'learn'} onClose={() => closePanel('learn')} wide fill icon="🎓" accent="#c98a00" title="Learn & help" subtitle={`Ranger training · ${lessonsDone}/${LESSONS.length} lessons`}>
        <LearnHub onStart={(id, step) => { closePanel('learn'); startLesson(id, step); }} tips={settings.tips} onTips={(v) => { const s = { ...settings, tips: v }; setSettings(s); saveSettings(s); }} />
      </Modal>
      {/* phones: the Journal is a tab, so its panel keeps the Journal tab lit (tap Explore, Build or Code to go back) */}
      <Modal open={panel === 'journal'} onClose={() => closePanel('journal')} wide fill titleId="dd-journal-title" icon="📖" accent="#c98a00" title="Field journal" subtitle={journalSummary(profile)}>
        <Journal />
      </Modal>
      <Modal open={panel === 'quests' && wide} onClose={() => closePanel('quests')} wide tone="dark" icon="🏆" accent="#e0a800" title="Quests" subtitle={`This diorama · ${game.done} of ${game.quests.length || 16} done`}>
        <QuestLog game={game} learnable={learnable} />
      </Modal>
      <Modal open={panel === 'settings'} onClose={() => closePanel('settings')} icon="⚙️" accent="#5a6b7d" title="Settings" subtitle="This device and this diorama">
        {engine && (
          <div className="space-y-3 pb-1">
            <Box title="📱 This device">
              <div className="space-y-2">
                <div>
                  <div className="mb-1 text-[13px] font-semibold text-ink/80">Graphics quality</div>
                  <Segmented value={settings.quality} onChange={(q) => { const s = { ...settings, quality: q }; setSettings(s); saveSettings(s); engine.setQuality(q); toast('Reopen the diorama to rebuild models at the new quality.'); }}
                    options={[{ value: 'low', label: 'Fast' }, { value: 'medium', label: 'Balanced' }, { value: 'high', label: 'Detailed' }]} />
                </div>
                <Toggle label="Sound effects" checked={settings.sound} onChange={(v) => { const s = { ...settings, sound: v }; setSettings(s); saveSettings(s); }} />
                <Toggle label="Tips and the guided start" checked={settings.tips} onChange={(v) => { const s = { ...settings, tips: v }; setSettings(s); saveSettings(s); }} />
              </div>
            </Box>
            <Box title={`${emoji} This diorama`}>
              <div className="space-y-2.5">
                <Toggle label="Show true sizes (no magnifying of small creatures)" checked={engine.env.trueScale} onChange={(v) => engine.setEnv({ trueScale: v })} />
                <label className="block">
                  <span className="text-[13px] font-semibold text-ink/80">Made by</span>
                  <input className="dd-input mt-1" defaultValue={engine.doc.author} onBlur={(e) => { engine.doc.author = e.target.value; engine.frame.setTitle(engine.doc.title, e.target.value ? `by ${e.target.value}` : ''); engine.changed(); }} />
                </label>
                <label className="block">
                  <span className="text-[13px] font-semibold text-ink/80">About this diorama</span>
                  <textarea className="dd-input mt-1 h-24" defaultValue={engine.doc.description} onBlur={(e) => { engine.doc.description = e.target.value; engine.changed(); }} />
                </label>
              </div>
            </Box>
          </div>
        )}
      </Modal>
      {ctx && replanning && (
        <StudioContext.Provider value={ctx}>
          <Suspense fallback={null}><Replan settings={settings} updateSettings={(s) => { setSettings(s); saveSettings(s); }} onExit={() => setReplanning(false)} onReopen={onReopen} /></Suspense>
        </StudioContext.Provider>
      )}
    </div>
    </PanelHost>
  );
}

const noopSub = () => () => {};
const zero = () => 0;

/** subscribes to the engine so the buttons enable as soon as there is something to undo */
function UndoRedo({ engine, light }: { engine: Engine; light?: boolean }) {
  useSyncExternalStore(engine.subscribe, engine.getVersion);
  const cls = light ? 'h-10 w-10 shrink-0 rounded-2xl bg-black/[0.05] text-ink/70 disabled:opacity-35' : 'text-white hover:bg-white/10';
  return (
    <>
      <IconBtn label="Undo (Ctrl+Z)" disabled={!engine.canUndo} onClick={() => { learnSignal('undo'); void engine.undo(); }} className={cls} data-tour="undo"><Undo2 size={light ? 18 : 19} /></IconBtn>
      <IconBtn label="Redo (Ctrl+Shift+Z)" disabled={!engine.canRedo} onClick={() => void engine.redo()} className={cls}><Redo2 size={light ? 18 : 19} /></IconBtn>
    </>
  );
}

function MenuItem({ icon, label, hint, onClick }: { icon: React.ReactNode; label: string; hint?: string; onClick: () => void }) {
  return (
    <button onClick={() => { uiSound('tick'); onClick(); }} className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left font-semibold text-white/90 hover:bg-white/10">
      <span className="text-white/60">{icon}</span><span className="flex-1">{label}</span>{hint && <kbd className="rounded-md bg-white/10 px-1.5 text-[11px] text-white/50">{hint}</kbd>}
    </button>
  );
}

function LoadingScreen({ name, emoji, tips = ['Every habitat has producers, consumers and decomposers.'], loading }: { name: string; emoji: string; tips?: string[]; loading: { done: number; total: number; label: string } }) {
  const pct = Math.round((loading.done / Math.max(1, loading.total)) * 100);
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-[radial-gradient(120%_100%_at_50%_0%,#2f4a39,#141d18)]">
      <div className="w-[min(88vw,420px)] text-center text-white">
        <div className="dd-bob mx-auto mb-4 grid h-24 w-24 place-items-center rounded-[30px] bg-white/10 text-6xl shadow-[inset_0_1px_0_rgba(255,255,255,.15)]">{emoji}</div>
        <div className="font-display text-2xl font-bold">Building {name}…</div>
        <div className="mt-1 h-5 text-sm text-white/70">{loading.label}</div>
        <div className="mx-auto mt-4 h-4 overflow-hidden rounded-full bg-black/30 p-0.5 shadow-[inset_0_2px_4px_rgba(0,0,0,.4)]">
          <div className="h-full rounded-full bg-gradient-to-r from-[#ffe066] to-[#ffb020] shadow-[0_0_12px_rgba(255,190,40,.6)] transition-all duration-300" style={{ width: `${Math.max(6, pct)}%` }} />
        </div>
        <div className="mt-1 font-display text-xs font-bold text-white/50">{pct}%</div>
        <div className="mx-auto mt-5 max-w-sm rounded-2xl bg-white/[0.07] p-3 text-left text-[13px] leading-snug text-white/85 ring-1 ring-white/10">
          <div className="mb-0.5 flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-amber-300"><Sparkles size={13} /> Field fact</div>
          {tips[Math.floor(loading.done / 3) % tips.length]}
        </div>
      </div>
    </div>
  );
}

/**
 * Build/Code panel on phones: under a smaller 3D viewer in portrait (drag the grip to resize),
 * beside it in landscape. Edit shows the selected object's quick actions as a toolbar row.
 */
function MobileSheet({ mode, index, setIndex, side, showActions, onCode }: { mode: Mode; index: number; setIndex: (i: number) => void; side: boolean; showActions: boolean; onCode: () => void }) {
  const api = useContextSafe();
  // arriving with something selected (e.g. from Explore) opens its editor
  const [tab, setTab] = useState<'library' | 'inspector'>(() => (api?.engine.getActor(api.engine.selectedId) ? 'inspector' : 'library'));
  const engineSel = useRef<string | null>(api?.engine.selectedId ?? null);
  // selecting — or tapping again — something in the scene flips to the editor
  useEffect(() => {
    if (!api) return;
    const off = api.engine.on((e) => {
      if ((e.type === 'tap' && (e.id || e.plant)) || (e.type === 'select' && e.id && e.id !== engineSel.current)) { setTab('inspector'); if (index === 0) setIndex(1); }
      if (e.type === 'select') engineSel.current = e.id;
    });
    return () => { off(); };
  }, [api, index, setIndex]);
  // portrait sizes: the header only (peek), most of the screen (default) and nearly all of it —
  // a strip of the 3D view always stays visible above
  const snaps = mode === 'code' ? [60, 0.66, 0.84] : [68, 0.62, 0.82];
  return (
    <BottomSheet snaps={snaps} index={side ? 1 : index} onIndex={setIndex} layout={side ? 'side' : 'split'} className={side ? 'w-[min(430px,52%)]' : undefined}
      header={mode === 'build' ? (
        <div className="flex items-center gap-1 px-2.5 pb-1.5">
          {([['library', '➕ Add things'], ['inspector', '🛠️ Edit']] as const).map(([t, l]) => (
            <button key={t} data-tour={t === 'library' ? 'sheet-add' : 'sheet-edit'} aria-pressed={tab === t} onClick={() => { setTab(t); if (index === 0) setIndex(1); uiSound('tab'); }} className={clsx('h-10 min-w-0 flex-1 rounded-2xl font-display text-[14.5px] font-semibold transition', tab === t ? 'bg-ink text-white shadow' : 'bg-black/[0.05] text-ink/70')}>{l}</button>
          ))}
          {api && <UndoRedo engine={api.engine} light />}
        </div>
      ) : <div className="px-4 pb-1.5 font-display text-sm font-semibold text-ink/60">🧩 Code{side ? '' : ' — drag the bar up for more room'}</div>}>
      {mode === 'code' ? <CodePanel compact /> : tab === 'library' ? (
        // stay in the inventory after adding, so several things can be placed in a row
        <LibraryPanel compact onAdded={() => setTab('library')} onOpenLand={() => { api?.engine.select(null); setTab('inspector'); }} />
      ) : (
        <div className="flex h-full flex-col">
          {showActions && <ContextBar inline onCode={onCode} />}
          <div className="min-h-0 flex-1"><InspectorPanel compact /></div>
        </div>
      )}
    </BottomSheet>
  );
}
function useContextSafe() { return useContext(StudioContext); }

/** the top bar's way into Ranger training: a dot when there is a lesson to take or carry on with */
function LearnButton({ active, onClick, labelled }: { active: boolean; onClick: () => void; labelled: boolean }) {
  const learn = useLearn();
  const profile = useProfile();
  const running = !!learn.active;
  const dot = !running && (!!learn.paused || !!nextLesson(learn.done, undefined, profile));
  return (
    <button type="button" onClick={onClick} data-tour="learn" aria-label="Learn and help (H)" title={learn.paused && !running ? 'Carry on with your lesson (H)' : 'Learn & help (H)'}
      className={clsx('relative flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl font-display text-[14px] font-semibold text-white transition', labelled ? 'px-3' : 'w-11', active || running ? 'bg-amber-300/20 text-amber-100 ring-1 ring-amber-300/40' : 'dd-hudchip')}>
      <GraduationCap size={20} className={running ? 'text-amber-300' : undefined} />
      {labelled && <span>Learn</span>}
      {dot && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#ffbf2e] shadow-[0_0_0_2px_#1a261f]" aria-hidden />}
    </button>
  );
}
