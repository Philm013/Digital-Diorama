import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { ChevronLeft, ChevronRight, CircleCheckBig, Globe, House, Layers, LoaderCircle, Mountain, Redo2, RotateCcw, Sparkles, Trees, Type, Undo2 } from 'lucide-react';
import { PLACES, placeById, planFor } from 'world-engine/region/places';
import type { Region, RegionPlan } from 'world-engine/region/types';
import { habitatUnlocked } from '../../game/unlocks';
import { updateProfile } from '../../game/progress';
import type { Settings } from '../../storage/projects';
import { useBackLayer } from '../backStack';
import { Btn, IconBtn, Segmented } from '../common';
import { haptic, uiSound } from '../feedback';
import { LockedNotice } from '../game/Locked';
import { useProfile } from '../game/useGame';
import { QUALITY_OPTIONS } from '../home/Expeditions';
import { isTypingTarget } from '../hooks';
import { PanelHost } from '../Modal';
import { AppBar, TabBar, TopTabs, useLayout, type ShellTab } from '../shell';
import { CheckStep, LandStep, NatureStep, PeopleStep, PlaceStep, type StepProps } from './steps';
import { useLand, usePlan } from './usePlan';
import { WorldMap, type Tool } from './WorldMap';

type Step = 'place' | 'land' | 'nature' | 'people' | 'check';
const STEPS: ShellTab<Step>[] = [{ id: 'place', label: 'Place', icon: Globe }, { id: 'land', label: 'Land', icon: Mountain }, { id: 'nature', label: 'Nature', icon: Trees }, { id: 'people', label: 'People', icon: House }, { id: 'check', label: 'Check', icon: CircleCheckBig }];
const PANEL = { place: PlaceStep, land: LandStep, nature: NatureStep, people: PeopleStep };

/** the plan someone was working on when they left, to go on with */
const KEPT = 'dd.world-plan';
function keptPlan(): RegionPlan | null { try { const p = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as RegionPlan | null; return p && PLACES.some((q) => q.id === p.place) && Array.isArray(p.marks) ? p : null; } catch { return null; } }
function keepPlan(p: RegionPlan | null) { try { if (p) localStorage.setItem(KEPT, JSON.stringify(p)); else localStorage.removeItem(KEPT); } catch { /* it is only a convenience */ } }

/**
 * The world builder: a large environment is planned here in five steps, on a live map of the land as it will be, and then
 * opened as a diorama. Everything the steps offer changes the one plan; the map, the animals and the review follow from
 * it. What the map shows is the finished land, so what is built is exactly what was seen.
 */
export default function WorldBuilder({ settings, updateSettings, start, title: had, verb = 'Build it', onExit, onBuild, children }: {
  settings: Settings; updateSettings: (s: Settings) => void;
  /** what the plan starts from (left out: the one that was being worked on, or a river valley) */
  start?: RegionPlan;
  title?: string;
  /** what its big button says */
  verb?: string;
  onExit: () => void;
  onBuild: (region: Region, words: { title: string; author: string }) => void;
  /** what whoever opened it has to ask before the land is built */
  children?: ReactNode;
}) {
  const { wide, landscape, phone } = useLayout(), profile = useProfile();
  const first = useMemo(() => { const p = start ?? keptPlan(); return p && (start || habitatUnlocked(placeById(p.place).biome, profile)) ? p : planFor('vale', { seed: 1 + Math.floor(Math.random() * 9999) }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const { plan, change, undo, redo } = usePlan(first), { made, ready, busy, failed } = useLand(plan, phone ? 640 : 896);
  const [step, setStep] = useState<Step>('place'), [tool, setTool] = useState<Tool | null>(null), [picked, setPicked] = useState<number | null>(null), [names, setNames] = useState(true), [nature, setNature] = useState(false);
  const [ping, setPing] = useState<{ at: [number, number]; n: number } | null>(null), [title, setTitle] = useState(had ?? ''), [wanted, setWanted] = useState(false), [host, setHost] = useState<HTMLDivElement | null>(null), panel = useRef<HTMLDivElement>(null);
  useBackLayer(true, onExit);

  useEffect(() => { if (!start) keepPlan(plan); }, [plan, start]);
  // (a mark that an undo has taken away cannot be worked on)
  useEffect(() => { if (picked !== null && picked >= plan.marks.length) setPicked(null); }, [plan.marks.length, picked]);
  useEffect(() => { panel.current?.scrollTo({ top: 0 }); }, [step]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z', y = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y';
      if (z || y) { e.preventDefault(); (y || e.shiftKey ? redo : undo)?.(); } else if (e.key === 'Escape' && tool) setTool(null);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  // ---- building: the land on the map is the finished one; if it is still being drawn, it opens as soon as it is there
  useEffect(() => {
    if (!wanted) return;
    if (failed) { setWanted(false); return; }
    if (!ready || !made) return;
    setWanted(false);
    if (!start) keepPlan(null);
    onBuild(made.region, { title: title.trim() || placeById(plan.place).name, author: (settings.author || profile.name).trim() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, ready, made, failed]);
  const build = () => { uiSound('pop'); haptic(10); setWanted(true); };

  const go = (id: Step) => { setStep(id); setTool(null); setPicked(null); uiSound('tab'); haptic(6); };
  const show = (at: [number, number]) => setPing((p) => ({ at, n: (p?.n ?? 0) + 1 }));
  const props: StepProps = { plan, change, made, ready, tool, onTool: setTool, picked, onPick: setPicked, onShow: show, names, setNames, nature, setNature };
  const at = STEPS.findIndex((s) => s.id === step), Panel = step === 'check' ? null : PANEL[step], place = placeById(plan.place);
  const score = made?.review.score;

  const buildButton = (className: string) => (
    <button type="button" onClick={build} disabled={wanted} className={clsx('dd-cta flex items-center justify-center gap-2 rounded-2xl font-display font-bold text-white', className)}>
      {wanted ? <><LoaderCircle size={19} className="animate-spin" /> {busy ? `${busy.what}…` : 'One moment…'}</> : <><Sparkles size={19} /> {verb}</>}
    </button>
  );
  const map = (
    <WorldMap plan={plan} made={made} busy={busy} failed={failed} tool={tool} onTool={setTool} picked={picked} onPick={setPicked} change={change} names={names} nature={nature} ping={ping}>
      <div className="flex flex-col overflow-hidden rounded-2xl bg-[#16211b]/85 text-white shadow-lg">
        <IconBtn label={names ? 'Hide the names' : 'Show the names'} active={names} onClick={() => setNames(!names)} className={clsx('rounded-none', !names && 'hover:bg-white/15')}><Type size={17} /></IconBtn>
        <IconBtn label={nature ? 'Hide what grows where' : 'Show what grows where'} active={nature} onClick={() => setNature(!nature)} className={clsx('rounded-none', !nature && 'hover:bg-white/15')}><Layers size={17} /></IconBtn>
      </div>
    </WorldMap>
  );
  const side = (
    <div className="flex min-h-0 flex-1 flex-col bg-paper">
      <div ref={panel} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-4" data-panel-body>
        <div key={step} className="dd-swap">
          {Panel ? <Panel {...props} /> : (
            <CheckStep {...props}>
              <section className="space-y-2.5 rounded-2xl bg-black/[0.035] p-3">
                <label className="block"><span className="text-[13px] font-semibold text-ink/70">Name your world</span><input className="dd-input mt-1 h-11" value={title} placeholder={place.name} maxLength={40} enterKeyHint="done" onChange={(e) => setTitle(e.target.value)} /></label>
                <label className="block"><span className="text-[13px] font-semibold text-ink/70">Made by <span className="font-normal text-ink/45">(optional)</span></span>
                  <input className="dd-input mt-1 h-11" value={settings.author || profile.name} placeholder="Your name or team" maxLength={40} onChange={(e) => { updateSettings({ ...settings, author: e.target.value }); if (!profile.name) updateProfile({ name: e.target.value.slice(0, 24) }); }} /></label>
                <div><div className="mb-1 text-[13px] font-semibold text-ink/70">Graphics</div><Segmented size="sm" value={settings.quality} onChange={(quality) => updateSettings({ ...settings, quality })} options={QUALITY_OPTIONS} /></div>
              </section>
            </CheckStep>
          )}
        </div>
      </div>
      {!phone && (
        <div className="flex shrink-0 items-center gap-2 border-t border-black/[0.07] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-2.5 short:px-3 short:pb-2 short:pt-2">
          {at > 0 && <IconBtn label={`Back to ${STEPS[at - 1].label}`} onClick={() => go(STEPS[at - 1].id)} className="h-12 w-11 bg-black/[0.05] short:h-10"><ChevronLeft size={20} /></IconBtn>}
          {at < STEPS.length - 1 && <Btn size="lg" className="flex-1 short:h-10" onClick={() => go(STEPS[at + 1].id)}>{STEPS[at + 1].label} <ChevronRight size={18} /></Btn>}
          {buildButton('h-12 flex-1 text-[17px] short:h-10 short:text-[15px]')}
        </div>
      )}
    </div>
  );
  return (
    <PanelHost value={host}>
      <div className="dd-studio flex h-full flex-col overflow-hidden bg-[#16211b]" data-world-builder data-ready={ready || undefined}>
        <AppBar tall={wide}>
          <IconBtn label="Leave the world builder" onClick={() => { uiSound('tab'); onExit(); }} className="text-white hover:bg-white/10"><ChevronLeft size={22} /></IconBtn>
          <div className="min-w-0">
            <div className={clsx('truncate font-display font-bold leading-tight text-white', wide ? 'text-[19px]' : 'text-[16px]')}>{landscape ? '🌍' : 'World builder'}</div>
            {!landscape && <div className="truncate text-[11.5px] font-semibold text-white/60">{place.emoji} {place.name}{!phone && ` · ${plan.width} × ${plan.depth} m`}{score !== undefined && ready && ` · ${score}/100`}</div>}
          </div>
          {!phone && <TopTabs tabs={STEPS} active={step} onSelect={go} compact={landscape} width={112} compactWidth={80} />}
          <div className="flex-1" />
          {plan !== first && !start && !phone && <IconBtn label="Start over" onClick={() => { change(planFor('vale', { seed: 1 + Math.floor(Math.random() * 9999) })); go('place'); }} className="text-white hover:bg-white/10"><RotateCcw size={18} /></IconBtn>}
          <IconBtn label="Undo" disabled={!undo} onClick={undo} className="text-white hover:bg-white/10"><Undo2 size={20} /></IconBtn>
          <IconBtn label="Redo" disabled={!redo} onClick={redo} className="text-white hover:bg-white/10"><Redo2 size={20} /></IconBtn>
          {phone && buildButton('h-10 max-w-[46vw] shrink-0 px-3 text-[14.5px]')}
        </AppBar>
        <main className={clsx('relative flex min-h-0 flex-1', phone ? 'flex-col' : 'flex-row')}>
          <div className={clsx('relative min-h-0 min-w-0', phone ? clsx('shrink-0 transition-[height] duration-300', tool || picked !== null ? 'h-[62%]' : 'h-[47%]') : 'flex-1')}>{map}</div>
          {phone ? side : <aside className={clsx('flex min-h-0 flex-col shadow-[-18px_0_44px_-20px_rgba(0,0,0,.7)]', wide ? 'w-[404px] xl:w-[430px]' : 'w-[46%] max-w-[400px]')} aria-label={STEPS[at].label}>{side}</aside>}
          <div ref={setHost} className="contents" />
        </main>
        {phone && <TabBar label="Steps" tabs={STEPS} active={step} onSelect={go} />}
        <LockedNotice />
        {children}
      </div>
    </PanelHost>
  );
}
