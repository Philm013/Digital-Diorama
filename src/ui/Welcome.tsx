import { clsx } from 'clsx';
import {
  BookOpen,
  Boxes,
  ChevronRight,
  GraduationCap,
  House,
  Map as MapIcon,
  Play,
  Settings2,
  Sparkles,
  Swords,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CATALOG } from '../assets/catalog';
import { BIOMES, BIOME_BY_ID } from '../biomes/templates';
import type { DioramaDoc } from '../engine/types';
import { AVATARS, BADGES, levelOf, updateProfile, type Profile } from '../game/progress';
import { habitatUnlocked } from '../game/unlocks';
import { LESSONS, LESSON_BY_ID, nextLesson } from '../learn/lessons';
import { startLesson, useLearn } from '../learn/store';
import {
  importProjectFile,
  listProjects,
  loadProject,
  saveSettings,
  type ProjectMeta,
  type Settings,
} from '../storage/projects';
import { useBackLayer } from './backStack';
import { Btn, IconBtn, Segmented, Toggle } from './common';
import { haptic, setUiSound, uiSound } from './feedback';
import { LevelRing, Stars, XpChip } from './game/Hud';
import { Journal } from './game/Journal';
import { LockedNotice } from './game/Locked';
import { useProfile } from './game/useGame';
import { ExpeditionPicker, KRAFT_EDGE, QUALITY_OPTIONS } from './home/Expeditions';
import { DioramaLibrary, ago } from './home/Library';
import { LearnHub } from './learn/LearnHub';
import { Modal, PanelHost, closePanels } from './Modal';
import { AppBar, TabBar, TopTabs, useLayout, type ShellTab } from './shell';
import { useBiomeThumb } from './thumbs';
import { Tray, TrayHeader } from './Tray';

const LIVING = CATALOG.filter((d) => d.living !== false && d.category !== 'habitats');

type TrayId = 'expeditions' | 'library' | 'journal' | 'learn';
type TabId = 'home' | TrayId;

const TABS: ShellTab<Exclude<TabId, 'learn'>>[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'expeditions', label: 'Expeditions', icon: MapIcon, title: 'Choose a habitat for a new diorama' },
  { id: 'library', label: 'My dioramas', icon: Boxes, title: 'Your saved dioramas' },
  { id: 'journal', label: 'Journal', icon: BookOpen, title: 'Field journal: species and badges' },
];

/** Live pixel height of `<main>` between the top AppBar and bottom TabBar (accounting for safe-area insets & browser bars). */
function useElementHeight(ref: React.RefObject<HTMLElement | null>) {
  const [h, setH] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setH(Math.round(el.getBoundingClientRect().height));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return h;
}

/**
 * Main Home Hub for Digital Diorama:
 * Sized dynamically to the exact live room (`areaH`) between AppBar and TabBar using `100dvh` +
 * synchronous `useLayoutEffect` fit stepping so the entire Home screen fits cleanly on one screen
 * without scrolling.
 */
export function Welcome({
  settings,
  setSettings,
  onOpen,
  onStartFoodFight,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  onOpen: (doc: DioramaDoc) => void;
  onStartFoodFight?: (biomeId?: string, joinCode?: string) => void;
}) {
  const { wide, landscape, phone } = useLayout();
  const profile = useProfile();
  const [projects, setProjects] = useState<ProjectMeta[] | null>(null);
  const [tray, setTray] = useState<TrayId | null>(null);
  const [shownTray, setShownTray] = useState<TrayId>('expeditions');
  if (tray && tray !== shownTray) setShownTray(tray);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hostEl, setHostEl] = useState<HTMLElement | null>(null);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const areaH = useElementHeight(mainRef);

  const refresh = useCallback(async () => {
    setProjects(await listProjects());
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    setUiSound(settings.sound);
  }, [settings.sound]);
  const trayOnTop = useBackLayer(tray !== null, () => setTray(null));

  const updateSettings = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };

  const go = (id: TabId) => {
    closePanels();
    const next = id === 'home' || id === tray ? null : id;
    if (next !== tray) {
      uiSound(next && !tray ? 'open' : 'tab');
      haptic(6);
    }
    setTray(next);
  };

  const openProject = async (id: string) => {
    uiSound('pop');
    const d = await loadProject(id);
    if (d) onOpen(d);
  };

  const found = profile.discovered.filter((id) => LIVING.some((d) => d.id === id)).length;
  const explored = profile.biomesBuilt.length;
  const learn = useLearn();
  const lessonsDone = LESSONS.filter((l) => learn.done.includes(l.id)).length;

  const startFromHome = (id: string, step = 0) => {
    startLesson(id, step);
    const last = projects?.[0];
    if (last) void openProject(last.id);
    else setTray('expeditions');
  };

  const header = {
    expeditions: (
      <TrayHeader
        id="dd-tray-title"
        onClose={() => go('home')}
        icon="🧭"
        accent="#2fae4b"
        title="Choose your expedition"
        subtitle={`${BIOMES.filter((b) => habitatUnlocked(b.id, profile)).length} of ${BIOMES.length} habitats open${explored ? ` · ${explored} explored` : ''}`}
      />
    ),
    library: (
      <TrayHeader
        id="dd-tray-title"
        onClose={() => go('home')}
        icon="🗂️"
        accent="#3d85c6"
        title="My dioramas"
        subtitle={projects ? (projects.length === 1 ? '1 saved on this device' : `${projects.length} saved on this device`) : ' '}
        actions={
          <Btn size="sm" onClick={() => fileRef.current?.click()} title="Open a .diorama.json file">
            <Upload size={15} /> Open file
          </Btn>
        }
      />
    ),
    journal: (
      <TrayHeader
        id="dd-tray-title"
        onClose={() => go('home')}
        icon="📖"
        accent="#c98a00"
        title="Field journal"
        subtitle={`${found}/${LIVING.length} species · ${profile.badges.length}/${BADGES.length} badges`}
      />
    ),
    learn: (
      <TrayHeader
        id="dd-tray-title"
        onClose={() => go('home')}
        icon="🎓"
        accent="#c98a00"
        title="Learn & help"
        subtitle={`Ranger training · ${lessonsDone}/${LESSONS.length} lessons`}
      />
    ),
  }[shownTray];

  const content = {
    expeditions: (
      <ExpeditionPicker
        settings={settings}
        updateSettings={updateSettings}
        onStart={onOpen}
        active={tray === 'expeditions'}
        dense={landscape}
      />
    ),
    library: (
      <DioramaLibrary
        projects={projects}
        onOpenProject={(id) => void openProject(id)}
        onChanged={() => void refresh()}
        onNew={() => go('expeditions')}
        onImport={() => fileRef.current?.click()}
        error={error}
      />
    ),
    journal: (
      <div className="absolute inset-0 overflow-y-auto overscroll-contain px-3 pb-[var(--tray-pb)] pt-1 sm:px-5">
        <Journal />
      </div>
    ),
    learn: (
      <div className="absolute inset-0 overflow-y-auto overscroll-contain px-3 pb-[var(--tray-pb)] pt-1 sm:px-5">
        <div className="mx-auto max-w-4xl">
          <LearnHub
            onStart={startFromHome}
            tips={settings.tips}
            onTips={(v) => updateSettings({ ...settings, tips: v })}
            note={
              projects?.length
                ? `Lessons open in your latest diorama, “${projects[0].title}”.`
                : 'Lessons happen inside a diorama: start an expedition and your lesson begins there.'
            }
          />
        </div>
      </div>
    ),
  }[shownTray];

  return (
    <PanelHost value={hostEl}>
      <div className="flex h-full flex-col overflow-hidden bg-[#16211b]">
        <AppBar tall={wide}>
          <button
            type="button"
            onClick={() => go('home')}
            className="flex min-w-0 items-center gap-2 rounded-xl py-1 pl-1 pr-2 transition hover:bg-white/10"
            aria-label="Digital Diorama home"
          >
            <img
              src="./favicon.svg"
              alt=""
              className="h-9 w-9 shrink-0 rounded-[11px] bg-white/10 p-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)]"
            />
            {!landscape && (
              <span className={clsx('font-display font-bold text-white', wide ? 'text-xl' : 'text-[17px]')}>
                Digital Diorama
              </span>
            )}
          </button>
          {!phone && (
            <TopTabs
              tabs={TABS}
              active={tray === 'learn' ? null : tray ?? 'home'}
              onSelect={go}
              compact={landscape}
              width={136}
              compactWidth={104}
            />
          )}
          <div className="flex-1" />
          <XpChip profile={profile} compact={!wide} onClick={() => go('journal')} />
          <IconBtn label="Settings" onClick={() => setSettingsOpen(true)} className="text-white hover:bg-white/10">
            <Settings2 size={20} />
          </IconBtn>
        </AppBar>

        <main ref={mainRef} className="relative min-h-0 flex-1 overflow-hidden">
          <div className="absolute inset-0 overflow-hidden" inert={tray !== null}>
            <HomeCore
              projects={projects}
              profile={profile}
              wide={wide}
              landscape={landscape}
              areaH={areaH}
              foundCount={found}
              onTab={go}
              onContinue={(id) => void openProject(id)}
              onFoodFight={() => {
                uiSound('pop');
                haptic(8);
                onStartFoodFight?.('savanna');
              }}
            />
          </div>

          <Tray
            open={tray !== null}
            onClose={() => go('home')}
            isTop={trayOnTop}
            labelId="dd-tray-title"
            header={header}
            className={
              wide
                ? 'h-[min(86%,800px)] max-w-[1180px] [--tray-pb:max(env(safe-area-inset-bottom),20px)]'
                : landscape
                  ? 'top-1.5 [--tray-pb:max(env(safe-area-inset-bottom),12px)]'
                  : 'top-2.5 [--tray-pb:16px]'
            }
          >
            <div key={shownTray} className="dd-swap absolute inset-0">
              {content}
            </div>
          </Tray>
          <div ref={setHostEl} className="contents" />
        </main>

        {phone && <TabBar label="Main" tabs={TABS} active={tray === 'learn' ? null : tray ?? 'home'} onSelect={go} />}

        <input
          ref={fileRef}
          type="file"
          accept=".json,.diorama.json,application/json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              setError('');
              onOpen(await importProjectFile(f));
            } catch (err) {
              setError((err as Error).message);
              setTray('library');
            }
          }}
        />

        <LockedNotice />

        <Modal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          icon="⚙️"
          accent="#5a6b7d"
          title="Settings"
          subtitle="For everyone using this device"
        >
          <div className="space-y-4">
            <div>
              <div className="mb-1 text-[13px] font-semibold text-ink/70">Graphics quality</div>
              <Segmented value={settings.quality} onChange={(q) => updateSettings({ ...settings, quality: q })} options={QUALITY_OPTIONS} />
              <p className="mt-1 text-[11.5px] text-ink/50">
                Fast suits phones and Chromebooks; Detailed is for fast computers. Applies to dioramas you open next.
              </p>
            </div>
            <Toggle label="Sound effects" checked={settings.sound} onChange={(v) => updateSettings({ ...settings, sound: v })} />
            <div>
              <Toggle label="Tips and the guided start" checked={settings.tips} onChange={(v) => updateSettings({ ...settings, tips: v })} />
              <p className="mt-1 text-[11.5px] text-ink/50">
                A welcome with a guided start in new dioramas, and one-time tips in Build and Code. Every lesson stays under 🎓 Learn.
              </p>
            </div>
            <div>
              <Toggle
                label="Unlock everything (teacher mode)"
                checked={!!profile.unlockAll}
                onChange={(v) => updateProfile({ unlockAll: v })}
              />
              <p className="mt-1 text-[11.5px] text-ink/50">
                Normally habitats and tools open one step at a time as students complete expeditions (⭐⭐ on a diorama of their own). Switch
                this on to open every habitat, tool and example diorama on this device.
              </p>
            </div>
            <label className="block">
              <span className="text-[13px] font-semibold text-ink/70">
                Made by <span className="font-normal text-ink/45">(your name or team, shown on new dioramas)</span>
              </span>
              <input
                className="dd-input mt-1"
                value={settings.author || profile.name}
                placeholder="Your name or team"
                maxLength={40}
                onChange={(e) => {
                  updateSettings({ ...settings, author: e.target.value });
                  if (!profile.name) updateProfile({ name: e.target.value.slice(0, 24) });
                }}
              />
            </label>
            <p className="rounded-2xl bg-black/[0.03] p-3 text-[12px] leading-snug text-ink/60">
              Procedural three.js plants and animals · No accounts, no tracking — projects and progress stay on this device.
            </p>
          </div>
        </Modal>
      </div>
    </PanelHost>
  );
}

/* ================================ Viewport-Fitted Home Hub ================================ */

/**
 * 4 progressive density tiers (`0` = spacious -> `3` = ultra-compact).
 * `useLayoutEffect` measures `innerRef.offsetHeight` against `outerRef.clientHeight` (`areaH`)
 * before paint and steps down until the entire Home screen fits without scrolling.
 */
type DensityLevel = 0 | 1 | 2 | 3;
const MAX_DENSITY: DensityLevel = 3;

function HomeCore({
  projects,
  profile,
  wide,
  landscape,
  areaH,
  foundCount,
  onTab,
  onContinue,
  onFoodFight,
}: {
  projects: ProjectMeta[] | null;
  profile: Readonly<Profile>;
  wide: boolean;
  landscape: boolean;
  areaH: number;
  foundCount: number;
  onTab: (id: TabId) => void;
  onContinue: (id: string) => void;
  onFoodFight: () => void;
}) {
  const last = projects?.[0];
  const first = projects !== null && projects.length === 0;
  const openCount = BIOMES.filter((b) => habitatUnlocked(b.id, profile)).length;
  const meadow = useBiomeThumb('meadow', wide ? 1600 : 960, wide ? 420 : 320);

  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => {
    void document.fonts?.ready.then(() => setFontsReady(1));
  }, []);

  const fitKey = `${areaH}|${wide}|${landscape}|${first}|${last?.id ?? ''}|${projects === null}|${fontsReady}`;
  const [fit, setFit] = useState<{ key: string; level: DensityLevel }>({ key: fitKey, level: 0 });
  const level: DensityLevel = fit.key === fitKey ? fit.level : 0;

  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner || !areaH) return;
    if (inner.contains(document.activeElement) && document.activeElement?.tagName === 'INPUT') return;
    if (outer.scrollHeight > outer.clientHeight + 1 && level < MAX_DENSITY) {
      setFit({ key: fitKey, level: (level + 1) as DensityLevel });
    }
  }, [fitKey, level, areaH]);

  const twoCol = wide || landscape;
  const compact = level >= 1;
  const tight = level >= 2;
  const mini = level >= 3;

  const gapCls = mini ? 'gap-1.5' : tight ? 'gap-2' : compact ? 'gap-2.5' : 'gap-3';
  const padYCls = mini ? 'py-1.5' : tight ? 'py-2' : compact ? 'py-2.5' : wide ? 'py-6' : 'py-3';

  return (
    <div className="dd-title-sky relative h-full w-full overflow-hidden">
      {/* Gentle ambient clouds & meadow horizon */}
      {[
        [10, 4, 118, 44],
        [58, 9, 146, 52],
      ].map(([top, delay, w, dur], i) => (
        <span
          key={i}
          className="dd-cloud"
          style={{
            top: `${top * 0.5}%`,
            width: w,
            height: w * 0.32,
            animationDuration: `${dur * 2}s`,
            animationDelay: `-${delay * 7}s`,
          }}
        />
      ))}

      {meadow && (
        <div
          className="dd-thumb-in pointer-events-none absolute inset-x-0 bottom-0 h-[28%] min-h-[110px] bg-cover bg-bottom opacity-80"
          style={{
            backgroundImage: `url(${meadow})`,
            maskImage: 'linear-gradient(to bottom, transparent, black 45%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 45%)',
          }}
        />
      )}

      {/* Outer scroll container only activates as an accessibility fallback (e.g. 200% browser zoom beyond level 3) */}
      <div
        ref={outerRef}
        data-fit={level}
        className={clsx(
          'relative mx-auto flex h-full w-full flex-col overflow-x-hidden overflow-y-auto overscroll-contain px-3.5 sm:px-6',
          twoCol ? 'max-w-5xl' : 'max-w-lg',
        )}
      >
        <div
          ref={innerRef}
          className={clsx(
            'my-auto w-full',
            padYCls,
            twoCol
              ? clsx('grid grid-cols-2 items-center [&>*]:min-w-0', wide ? 'lg:grid-cols-[1.15fr_0.85fr] lg:gap-8' : '', gapCls)
              : clsx('flex flex-col [&>*]:min-w-0 [&>*]:shrink-0', gapCls),
          )}
        >
          {/* LEFT / TOP ZONE: Greeting + Hero Card + 2-Mode Launcher */}
          <div className={clsx('flex min-w-0 flex-col', gapCls)}>
            {first ? (
              <BrandHero wide={wide} compact={compact} tight={tight} />
            ) : (
              <Greeting name={profile.name} wide={wide} compact={compact} tight={tight} />
            )}

            {last ? (
              <ContinueCard
                p={last}
                stars={profile.projectStars[last.id] ?? 0}
                compact={compact}
                tight={tight}
                onOpen={() => onContinue(last.id)}
              />
            ) : first ? (
              <FirstExpeditionHero compact={compact} tight={tight} onStart={() => onTab('expeditions')} />
            ) : (
              <div className="h-[96px] animate-pulse rounded-[24px] bg-white/45" />
            )}

            {/* two mode tiles side by side, each an icon beside its text */}
            <div className={clsx('grid grid-cols-2', tight ? 'gap-2' : 'gap-2.5')}>
              <ModeCard
                onClick={() => onTab('expeditions')}
                icon={<MapIcon size={tight ? 18 : 20} aria-hidden="true" />}
                iconBg="bg-[#15803d] text-white"
                title={first ? 'Habitats' : 'New Expedition'}
                subtitle={`${openCount}/${BIOMES.length} open`}
                compact={compact}
              />
              <ModeCard
                onClick={onFoodFight}
                icon={<Swords size={tight ? 18 : 20} aria-hidden="true" />}
                iconBg="bg-[#b45309] text-white"
                title="Food Fight"
                subtitle="1–4P card game"
                compact={compact}
              />
            </div>
          </div>

          {/* RIGHT / BOTTOM ZONE: Consolidated Ranger Station + Guided Lessons */}
          <div className={clsx('flex min-w-0 flex-col', gapCls)}>
            <RangerStationCard
              profile={profile}
              openHabitats={openCount}
              foundSpecies={foundCount}
              compact={compact}
              tight={tight}
              mini={mini}
              onOpenExpeditions={() => onTab('expeditions')}
              onOpenJournal={() => onTab('journal')}
            />
            <TrainingCard compact={compact} tight={tight} onOpen={() => onTab('learn')} />
          </div>
        </div>
      </div>
    </div>
  );
}

function BrandHero({ wide, compact, tight }: { wide: boolean; compact: boolean; tight: boolean }) {
  return (
    <div className={clsx(wide ? 'text-left' : 'text-center')}>
      <h1
        className={clsx(
          'dd-logo font-display font-bold leading-[0.98] text-ink',
          wide ? 'text-5xl lg:text-6xl' : tight ? 'text-[26px]' : compact ? 'text-[31px]' : 'text-[36px]',
        )}
      >
        Digital Diorama
      </h1>
      {!tight && (
        <p className={clsx('font-semibold leading-snug text-ink/75', compact ? 'mt-1 text-xs' : 'mt-1.5 text-[13.5px] sm:text-base')}>
          Build living 3D habitats, code animal behaviors, and balance real food webs.
        </p>
      )}
    </div>
  );
}

function Greeting({ name, wide, compact, tight }: { name: string; wide: boolean; compact: boolean; tight: boolean }) {
  const h = new Date().getHours();
  const timeWord = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return (
    <div className={clsx('px-0.5', tight && 'flex items-baseline justify-between gap-2')}>
      <div className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#1d4e7a]/80">
        {timeWord}
      </div>
      <h1
        className={clsx(
          'font-display font-bold leading-tight text-ink',
          wide ? 'text-3xl lg:text-4xl' : tight ? 'text-[21px]' : compact ? 'text-[24px]' : 'text-[27px]',
        )}
        style={{ textShadow: '0 2px 0 rgba(255,255,255,.85)' }}
      >
        Hi, {name.trim() || 'Ranger'}!
      </h1>
    </div>
  );
}

function FirstExpeditionHero({
  compact,
  tight,
  onStart,
}: {
  compact: boolean;
  tight: boolean;
  onStart: () => void;
}) {
  return (
    <div className={clsx('dd-card rounded-[22px]', tight ? 'space-y-2 p-2.5' : compact ? 'space-y-2.5 p-3' : 'space-y-3 p-3.5')}>
      {/* (the three steps say it on screen; the heading names them for screen readers) */}
      <h2 className="sr-only">How it works</h2>
      <div className="grid grid-cols-3 gap-1.5 text-center text-[11.5px] font-bold text-ink">
        <div className={clsx('rounded-xl bg-amber-50/90 px-1.5 ring-1 ring-amber-200/80', tight ? 'py-1' : 'py-1.5')}>
          <span className={tight ? 'mr-1 text-sm' : 'block text-lg'} aria-hidden="true">🗺️</span>
          <span className="font-display leading-tight">1. Habitat</span>
        </div>
        <div className={clsx('rounded-xl bg-emerald-50/90 px-1.5 ring-1 ring-emerald-200/80', tight ? 'py-1' : 'py-1.5')}>
          <span className={tight ? 'mr-1 text-sm' : 'block text-lg'} aria-hidden="true">🌱</span>
          <span className="font-display leading-tight">2. Species</span>
        </div>
        <div className={clsx('rounded-xl bg-sky-50/90 px-1.5 ring-1 ring-sky-200/80', tight ? 'py-1' : 'py-1.5')}>
          <span className={tight ? 'mr-1 text-sm' : 'block text-lg'} aria-hidden="true">⭐</span>
          <span className="font-display leading-tight">3. Food Web</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onStart}
        className={clsx(
          'dd-cta flex w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-[#071f0e]',
          tight ? 'h-10 text-sm' : 'h-11 text-[15px]',
        )}
      >
        <Sparkles size={18} aria-hidden="true" />
        <span>Start your first expedition</span>
      </button>
    </div>
  );
}

function ContinueCard({
  p,
  stars,
  compact,
  tight,
  onOpen,
}: {
  p: ProjectMeta;
  stars: number;
  compact: boolean;
  tight: boolean;
  onOpen: () => void;
}) {
  const b = BIOME_BY_ID[p.biome];
  return (
    <button
      type="button"
      onClick={onOpen}
      className={clsx(
        'dd-card dd-level-card group flex w-full items-center gap-3 overflow-hidden rounded-[22px] pr-3 text-left',
        tight ? 'p-2' : 'p-2.5',
      )}
      aria-label={`Continue ${p.title}`}
    >
      <div
        className={clsx(
          'relative aspect-[16/10] max-w-[188px] shrink-0 overflow-hidden rounded-[16px] bg-[#e9dfcc]',
          tight ? 'w-[32%]' : compact ? 'w-[35%]' : 'w-[38%]',
        )}
        style={{ ['--accent' as string]: b?.accent }}
      >
        {p.thumb ? (
          <img
            src={p.thumb}
            alt=""
            draggable={false}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="dd-thumb-ph grid h-full w-full place-items-center text-3xl">{b?.emoji ?? '📦'}</div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-[5px]" style={{ background: KRAFT_EDGE }} />
        <span className="absolute left-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-[8px] bg-white/95 text-[14px] leading-none shadow">
          {b?.emoji ?? '📦'}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="font-display text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f7f35]">
          Continue Diorama
        </div>
        <div className={clsx('font-display font-bold leading-snug text-ink', tight ? 'text-[15px]' : 'text-base sm:text-lg')}>
          {p.title}
        </div>
        <div className="text-[11.5px] font-semibold text-ink/60">
          {b?.name ?? 'Diorama'} · {ago(p.updated)}
        </div>
        <div className={clsx('flex items-center justify-between gap-2', tight ? 'mt-1' : 'mt-1.5')}>
          <Stars n={stars} size={13} />
          <span
            className={clsx(
              'grid shrink-0 place-items-center rounded-full bg-[#15803d] text-white shadow-[0_3px_0_#0f582a] transition-transform group-active:translate-y-0.5',
              tight ? 'h-8 w-8' : 'h-9 w-9',
            )}
          >
            <Play size={16} fill="currentColor" className="ml-0.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  );
}

function ModeCard({
  onClick,
  icon,
  iconBg,
  title,
  subtitle,
  compact,
}: {
  onClick: () => void;
  icon: ReactNode;
  iconBg: string;
  title: string;
  subtitle: string;
  compact: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        'dd-3d flex min-w-0 items-center gap-2.5 rounded-[20px] bg-white/95 text-left text-ink [--edge:rgba(0,0,0,.15)]',
        compact ? 'p-2' : 'p-2.5 sm:p-3',
      )}
    >
      <span
        className={clsx(
          'grid shrink-0 place-items-center rounded-[13px] shadow-sm',
          compact ? 'h-9 w-9' : 'h-10 w-10',
          iconBg,
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[13.5px] font-bold leading-tight text-ink sm:text-[15px]">
          {title}
        </span>
        <span className="mt-0.5 block text-[11.5px] font-semibold leading-tight text-ink/65">
          {subtitle}
        </span>
      </span>
    </button>
  );
}

function RangerStationCard({
  profile,
  openHabitats,
  foundSpecies,
  compact,
  tight,
  mini,
  onOpenExpeditions,
  onOpenJournal,
}: {
  profile: Readonly<Profile>;
  openHabitats: number;
  foundSpecies: number;
  compact: boolean;
  tight: boolean;
  mini: boolean;
  onOpenExpeditions: () => void;
  onOpenJournal: () => void;
}) {
  const L = levelOf(profile.xp);
  const [pick, setPick] = useState(false);

  return (
    <div className={clsx('dd-card-dark rounded-[22px] text-white', tight ? 'p-2.5' : compact ? 'p-3' : 'p-3.5')}>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-expanded={pick}
          aria-label="Choose your ranger avatar"
          onClick={() => setPick((v) => !v)}
          className={clsx(
            'grid shrink-0 place-items-center bg-gradient-to-br from-amber-200 to-amber-400 shadow-[0_3px_0_#b77d12] transition active:translate-y-0.5',
            tight ? 'h-10 w-10 rounded-[14px] text-2xl' : 'h-11 w-11 rounded-[16px] text-[26px]',
          )}
        >
          {profile.avatar}
        </button>

        <div className="min-w-0 flex-1">
          <input
            value={profile.name}
            onChange={(e) => updateProfile({ name: e.target.value.slice(0, 24) })}
            placeholder="Your ranger name"
            className={clsx(
              'w-full rounded-lg bg-transparent font-display font-bold outline-none placeholder:opacity-50 focus:bg-white/10',
              tight ? 'text-[15px] leading-tight' : 'text-base sm:text-lg',
            )}
            aria-label="Ranger name"
          />
          <div className="font-display text-xs font-bold text-amber-300">
            Level {L.level} · {L.rank}
          </div>
          <div className={clsx('overflow-hidden rounded-full bg-white/12', tight ? 'mt-1 h-1.5' : 'mt-1.5 h-2')}>
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#ffe066] to-[#ffb020] transition-all duration-700"
              style={{ width: `${L.frac * 100}%` }}
            />
          </div>
        </div>

        <LevelRing xp={profile.xp} size={tight ? 36 : 42} stroke={4} />
      </div>

      {pick && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => {
                updateProfile({ avatar: a });
                setPick(false);
              }}
              className={clsx(
                'grid h-9 w-9 place-items-center rounded-xl text-xl transition hover:scale-110',
                a === profile.avatar ? 'bg-amber-300/40 ring-2 ring-amber-300' : 'bg-white/10',
              )}
            >
              {a}
            </button>
          ))}
        </div>
      )}

      {!mini && (
        <div className={clsx('grid grid-cols-3 gap-1.5 text-center', tight ? 'mt-2' : 'mt-2.5')}>
          <button
            type="button"
            onClick={onOpenExpeditions}
            className={clsx('rounded-xl bg-white/[0.08] px-1.5 transition hover:bg-white/[0.14]', tight ? 'py-1' : 'py-1.5')}
          >
            <div className={clsx('font-display font-bold tabular-nums', tight ? 'text-sm' : 'text-base')}>
              {openHabitats}
              <span className="text-xs opacity-60">/{BIOMES.length}</span>
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Habitats</div>
          </button>

          <button
            type="button"
            onClick={onOpenJournal}
            className={clsx('rounded-xl bg-white/[0.08] px-1.5 transition hover:bg-white/[0.14]', tight ? 'py-1' : 'py-1.5')}
          >
            <div className={clsx('font-display font-bold tabular-nums', tight ? 'text-sm' : 'text-base')}>
              {foundSpecies}
              <span className="text-xs opacity-60">/{LIVING.length}</span>
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Species</div>
          </button>

          <button
            type="button"
            onClick={onOpenJournal}
            className={clsx('rounded-xl bg-white/[0.08] px-1.5 transition hover:bg-white/[0.14]', tight ? 'py-1' : 'py-1.5')}
          >
            <div className={clsx('font-display font-bold tabular-nums', tight ? 'text-sm' : 'text-base')}>
              {profile.badges.length}
              <span className="text-xs opacity-60">/{BADGES.length}</span>
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Badges</div>
          </button>
        </div>
      )}
    </div>
  );
}

function TrainingCard({
  compact,
  tight,
  onOpen,
}: {
  compact: boolean;
  tight: boolean;
  onOpen: () => void;
}) {
  const learn = useLearn();
  const profile = useProfile();
  const done = LESSONS.filter((l) => learn.done.includes(l.id)).length;
  const resume = learn.active ?? learn.paused;
  const resumeLesson = resume ? LESSON_BY_ID[resume.id] : null;
  const next = resumeLesson ?? nextLesson(learn.done, undefined, profile);

  return (
    <button
      type="button"
      onClick={() => {
        uiSound('open');
        onOpen();
      }}
      className={clsx(
        'dd-card-dark flex w-full min-w-0 items-center gap-2.5 rounded-[20px] pr-3 text-left text-white transition hover:brightness-105 active:scale-[0.99]',
        tight ? 'p-2' : compact ? 'p-2.5' : 'p-3',
      )}
      aria-label="Ranger training: lessons and help"
    >
      <span
        className={clsx(
          'grid shrink-0 place-items-center bg-gradient-to-b from-[#ffe680] to-[#ffbf2e] text-[#3d2a00] shadow-[0_3px_0_#c98a00]',
          tight ? 'h-9 w-9 rounded-[12px]' : 'h-10 w-10 rounded-[13px]',
        )}
      >
        <GraduationCap size={tight ? 19 : 21} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-[10.5px] font-bold uppercase tracking-[0.1em] text-amber-300">
          Ranger training · {done}/{LESSONS.length} lessons
        </span>
        <span className={clsx('block font-display font-bold leading-snug text-white', tight ? 'text-[13px]' : 'text-sm')}>
          {next
            ? `${resumeLesson ? 'Continue' : done ? 'Next' : 'Start'}: ${next.emoji} ${next.title}`
            : '🎉 Every open lesson completed!'}
        </span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-white/60" aria-hidden="true" />
    </button>
  );
}
