import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { Mountain, ArrowDown, Waves, Eraser, Sparkles, Map as MapIcon, Box, Dices, X, Wand2, Ruler, Paintbrush, Shapes } from 'lucide-react';
import { GROUND_INDEX, GROUND_TYPES } from 'world-engine/land/groundTypes';
import { groundFace, paletteFor } from 'world-engine/land/palette';
import { materialGround, materialOf } from 'world-engine/land/ownGround';
import { AREA_KINDS, GROUND_STYLES, STAMPS, STAMP_BY_ID, isSeaFloor, styleForBiome } from 'world-engine/land/landforms';
import type { LandTool } from 'world-engine/edit/host';
import type { AreaSelect } from 'world-engine/edit/LandEditor';
import { Engine } from '../engine/Engine';
import { DIORAMA_SIZES, MAX_DEPTH, MAX_WIDTH, MIN_SIZE } from 'world-engine/core/sizes';
import type { SculptTool, Terrain } from 'world-engine/land/Terrain';
import { isSeaBed, type TerrainRecipe } from 'world-engine/land/terrainGen';
import { WATER_LOOKS, lookOf, waterFor, type WaterKind, type WaterLook } from 'world-engine/water/looks';
import { BIOMES } from 'world-engine/biomes/templates';
import type { BiomeTemplate, OtherLand } from 'world-engine/biomes/types';
import { gardenOf } from 'world-engine/biomes/gardens';
import { plantKinds } from 'world-engine/edit/Gardener';
import { placeById } from 'world-engine/region/places';
import { useEngine, useEngineVersion, useHome } from './store';
import { Btn, Section, Segmented, Slider, Toggle } from './common';
import { haptic, uiSound } from './feedback';
import { learnSignal } from '../learn/signals';
import { areaFeature, areaKindUnlocked, habitatUnlocked, isUnlocked, showLocked, sizeUnlocked, stampFeature, stampUnlocked, type FeatureId } from '../game/unlocks';
import { useProfile } from './game/useGame';
import { LockBadge } from './game/Locked';
import { CATALOG, getDef } from 'world-engine/assets/catalog';
import type { AssetDef } from 'world-engine/assets/types';
import { AssetThumb } from './AssetThumb';
import { confetti } from './game/Celebrate';

const GroundPicker = lazy(() => import('./GroundPicker').then((m) => ({ default: m.GroundPicker })));

type Tab = 'sculpt' | 'landforms' | 'area' | 'paint' | 'plant';
const TABS: { id: Tab; label: string; emoji: string; needs?: FeatureId }[] = [
  { id: 'landforms', label: 'Landforms', emoji: '🏔️' },
  { id: 'area', label: 'Area', emoji: '⬚', needs: 'area' },
  { id: 'sculpt', label: 'Sculpt', emoji: '✋', needs: 'sculpt' },
  { id: 'paint', label: 'Paint', emoji: '🎨' },
  { id: 'plant', label: 'Plant', emoji: '🌱' },
];
const SCULPT: { tool: SculptTool; label: string; icon: React.ReactNode }[] = [
  { tool: 'raise', label: 'Raise', icon: <Mountain size={15} /> }, { tool: 'lower', label: 'Dig', icon: <ArrowDown size={15} /> },
  { tool: 'smooth', label: 'Smooth', icon: <Waves size={15} /> }, { tool: 'flatten', label: 'Flatten', icon: <Eraser size={15} /> },
  { tool: 'roughen', label: 'Rocky', icon: <Sparkles size={15} /> },
];
const tabOf = (t: LandTool | null): Tab | null => (t === 'stamp' ? 'landforms' : t === 'area' || t === 'paint' || t === 'plant' ? t : t ? 'sculpt' : null);
let lastTab: Tab = 'landforms';

/**
 * Which set of landforms, grounds and plants is on offer: those of dry land or those of the sea floor. It starts as
 * what the diorama's land is, and the student can pick the other set (a reef off an island, a hill above the sea).
 */
let side: { land: Terrain; sea: boolean } | null = null;
function useSea(): [boolean, (sea: boolean) => void] {
  const engine = useEngine(), t = engine.terrain!;
  if (side?.land !== t) side = { land: t, sea: isSeaFloor(t) };
  return [side.sea, (sea) => { side = { land: t, sea }; engine.changed(false); }];
}
function SeaSwitch() {
  const engine = useEngine(), [sea, setSea] = useSea(), open = isUnlocked('seafloor', useProfile());
  return (
    <div data-tour="land-sea">
      <Segmented size="sm" value={sea ? 'sea' : 'land'} options={[{ value: 'land', label: '⛰️ Land' }, { value: 'sea', label: <span data-tour={sea ? 'sea-on' : undefined} className="flex items-center justify-center gap-1">🌊 Sea floor {!open && <LockBadge />}</span> }]}
        onChange={(v) => {
          if (v === 'sea' && !open) { showLocked('seafloor'); return; }
          uiSound('tick');
          if (engine.brush.tool === 'stamp') engine.setLandTool(null);
          setSea(v === 'sea');
        }} />
    </div>
  );
}
const cardCls = (on: boolean) => clsx('relative flex flex-col items-center gap-0.5 rounded-xl px-1 pb-1.5 pt-1 text-[10.5px] font-bold leading-tight ring-1 transition', on ? 'bg-amber-100 ring-amber-400' : 'bg-white ring-black/10 hover:bg-black/[0.03]');

/** Build mode's land tools, for dry land and the sea floor alike: landform stamps, area generation, sculpt brushes, ground paint and planting */
export function LandTools() {
  const engine = useEngine();
  useEngineVersion();
  const profile = useProfile();
  const t = engine.terrain!;
  const brush = engine.brush;
  const open = (k: Tab) => { const n = TABS.find((x) => x.id === k)?.needs; return !n || isUnlocked(n, profile); };
  const [tab, setTabState] = useState<Tab>(() => { const k = tabOf(brush.tool) ?? lastTab; return open(k) ? k : 'landforms'; });
  useEffect(() => { const k = tabOf(brush.tool); if (k && k !== tab) setTabState(k); }, [brush.tool]); // eslint-disable-line react-hooks/exhaustive-deps
  // (the ground or the plant that was chosen on the other side, or for another land, may not be found here)
  const [sea] = useSea();
  useEffect(() => engine.land.turnTo(sea), [engine, t, sea]);
  const setTab = (k: Tab) => {
    const needs = TABS.find((x) => x.id === k)?.needs;
    if (needs && !isUnlocked(needs)) { showLocked(needs); return; }
    lastTab = k;
    setTabState(k);
    uiSound('tick');
    // Area, Paint and Plant have one tool each: switching to them picks it up straight away
    engine.setLandTool(k === 'area' || k === 'paint' || k === 'plant' ? k : null);
  };
  const arm = (tool: LandTool) => { engine.setLandTool(brush.tool === tool ? null : tool); haptic(6); uiSound('tick'); };
  return (
    <div className="space-y-3" data-tour="land-tools">
      <div className="grid grid-cols-5 gap-0.5 rounded-2xl bg-black/[0.05] p-1">
        {TABS.map((x) => (
          <button key={x.id} data-landtab={x.id} data-tour={`landtab-${x.id}`} aria-pressed={tab === x.id} onClick={() => setTab(x.id)} className={clsx('relative flex h-12 flex-col items-center justify-center rounded-xl font-display text-[11px] font-semibold leading-tight tracking-tight transition', tab === x.id ? 'bg-white text-ink shadow-sm' : 'text-ink/60 hover:text-ink', !open(x.id) && 'opacity-55')}>
            <span className="text-[17px] leading-none">{x.emoji}</span>{x.label}
            {!open(x.id) && <LockBadge className="absolute right-1 top-1" />}
          </button>
        ))}
      </div>
      {tab !== 'sculpt' && <SeaSwitch />}
      {tab === 'landforms' && <StampTools />}
      {tab === 'area' && <AreaTools />}
      {tab === 'sculpt' && (
        <>
          <div className="grid grid-cols-3 gap-1.5" data-tour="sculpt-tools">
            {SCULPT.map((x) => <Btn key={x.tool} size="sm" active={brush.tool === x.tool} onClick={() => arm(x.tool)} data-tour={`sculpt-${x.tool}`}>{x.icon}{x.label}</Btn>)}
          </div>
          <p className="text-[11px] text-ink/55">{tabOf(brush.tool) === 'sculpt' ? 'Press and hold on the land to keep working one spot, or drag to shape it. Tap the tool again to stop.' : 'Pick a brush, then press and drag on the land.'}</p>
          <Slider label="Brush size" value={brush.radius} min={0.5} max={Math.max(8, t.width / 5)} step={0.1} unit="m" onChange={(v) => { brush.radius = v; engine.changed(false); }} />
          <Slider label="Strength" value={brush.strength} min={0.01} max={0.2} step={0.005} format={(v) => `${Math.round(v * 500)}%`} onChange={(v) => { brush.strength = v; engine.changed(false); }} />
        </>
      )}
      {tab === 'paint' && <PaintTools />}
      {tab === 'plant' && <PlantTools />}
      <div className="flex gap-1.5">
        <Btn size="sm" className="flex-1" active={engine.topView} onClick={() => { engine.setTopView(!engine.topView); uiSound('tick'); }} title="Look straight down (T)">
          {engine.topView ? <Box size={15} /> : <MapIcon size={15} />}{engine.topView ? '3D view' : 'Top view'}
        </Btn>
        {brush.tool && <Btn size="sm" onClick={() => engine.setLandTool(null)} title="Put the tool away (Esc)"><X size={15} /> Done</Btn>}
      </div>
      <WaterTools />
      <Slider label={isSeaFloor(t) ? 'Seagrass & small life' : 'Grass'} value={engine.env.grass} min={0} max={1.5} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v, first) => engine.setEnv({ grass: v }, first)} />
    </div>
  );
}

const WATER_KINDS = Object.entries(WATER_LOOKS) as [WaterKind, WaterLook][];
const percent = (v: number) => `${Math.round(v * 100)}%`;
/** the water: whether there is any, how high it stands, what kind it is, and how it moves */
function WaterTools() {
  const engine = useEngine();
  useEngineVersion();
  const t = engine.terrain!, { env } = engine, level = t.waterLevel, sea = isSeaFloor(t), own = waterFor(engine.doc.biome), look = lookOf(env.water, own);
  const dial = (key: 'waves' | 'clarity' | 'flow' | 'bleach', label: string, value: number, max: number, hint: string) => (
    <div title={hint}><Slider label={label} value={value} min={0} max={max} step={0.05} format={percent} onChange={(v, first) => engine.setEnv({ [key]: v }, first)} /></div>
  );
  return (
    <div data-tour="water" className="space-y-2">
      <Toggle label="🌊 Water" checked={level !== null} onChange={(v) => engine.land.setWater(v ? t.stood : null)} />
      {level !== null && (
        <>
          <Slider label="Water level" value={level} min={-6} max={Math.max(sea ? 20 : 6, level)} step={0.05} unit="m"
            onChange={(v, first) => { if (first) engine.pushUndo(); engine.scenery.dragWater(v); engine.changed(false); }} onCommit={(v) => engine.land.setWater(v, false)} />
          <details className="group/w rounded-xl bg-black/[0.03] px-2.5 py-2" open={sea}>
            <summary className="cursor-pointer list-none text-[12.5px] font-semibold text-ink/70"><span className="mr-1 inline-block transition-transform group-open/w:rotate-90">▸</span>{look.emoji} {look.name}: waves, clearness{sea ? ', bleaching' : ', current'}</summary>
            <div className="mt-2 space-y-2.5">
              <label className="block text-[13px]"><span className="font-semibold text-ink/80">Kind of water</span>
                <select className="dd-input mt-1" data-act="water-kind" value={env.water ?? own} onChange={(e) => engine.setEnv({ water: e.target.value as WaterKind, clarity: undefined })}>
                  {WATER_KINDS.map(([id, w]) => <option key={id} value={id}>{w.emoji} {w.name}{id === own ? ' (this habitat)' : ''}</option>)}
                </select>
              </label>
              {dial('waves', 'Waves', env.waves ?? 1, 2, 'How high the wind builds the waves')}
              {dial('clarity', 'Clear', env.clarity ?? look.clarity, 1, 'How far you can see through it')}
              {!sea && dial('flow', 'Current', env.flow ?? 1, 2, 'How fast its rivers run')}
              {sea && dial('bleach', 'Bleaching', env.bleach ?? 0, 1, 'When the sea gets too warm, corals lose the algae that feed and colour them')}
            </div>
          </details>
        </>
      )}
    </div>
  );
}

function StampTools() {
  const engine = useEngine();
  useEngineVersion();
  const st = engine.land.stamp;
  const d = STAMP_BY_ID[st.id];
  const armed = engine.brush.tool === 'stamp';
  const digs = d.digs || ['canyon', 'valley', 'lake', 'crater'].includes(d.id);
  const t = engine.terrain!, [sea] = useSea();
  useProfile();
  const pick = (id: string) => {
    if (!stampUnlocked(id)) { showLocked(stampFeature(id)!); return; }
    if (armed && st.id === id) { engine.setLandTool(null); return; }
    engine.land.chooseStamp(id);
    engine.setLandTool('stamp');
    haptic(6); uiSound('tick');
  };
  return (
    <>
      {sea && <NeedsSea />}
      <div className="grid grid-cols-4 gap-1.5">
        {STAMPS.filter((s) => !!s.sea === sea).map((s) => (
          <button key={s.id} data-stamp={s.id} data-tour={`stamp-${s.id}`} onClick={() => pick(s.id)} title={s.hint} className={clsx(cardCls(armed && st.id === s.id), !stampUnlocked(s.id) && 'opacity-50 grayscale')}>
            <span className="text-[22px] leading-none">{s.emoji}</span>
            <span className="truncate">{s.name}</span>
            {!stampUnlocked(s.id) && <LockBadge className="absolute right-0.5 top-0.5" />}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-ink/60">{armed ? <><b>{d.emoji} {d.name}:</b> {d.hint}. Tap the land to place it, or press and drag to size it{d.aspect ? ' and point it' : ''}.</> : 'Pick a landform, then tap the land to stamp it. A see-through preview shows the new shape first.'}</p>
      {armed && (
        <>
          <Slider label="Size" value={st.radius} min={1} max={Math.max(12, Math.min(t.width, t.depth) * 0.55)} step={0.1} unit="m" onChange={(v) => { st.radius = v; engine.changed(false); }} />
          <Slider label={digs ? 'Depth' : 'Height'} value={st.height} min={0.2} max={d.maxHeight} step={0.1} unit="m" onChange={(v) => { st.height = v; engine.changed(false); }} />
          {d.aspect && <Slider label="Direction" value={Math.round(((st.angle * 180) / Math.PI + 360) % 360)} min={0} max={359} step={1} format={(v) => `${v}°`} onChange={(v) => { st.angle = (v * Math.PI) / 180; engine.changed(false); }} />}
          <Toggle label="Paint the ground to match" checked={st.paint} onChange={(v) => { st.paint = v; engine.changed(false); }} hint="Rocky cliffs, snowy peaks, sandy shores…" />
        </>
      )}
      <FeaturePicker sea={sea} />
    </>
  );
}

/** on dry land, the way to a sea over it */
function NeedsSea() {
  const engine = useEngine(), t = engine.terrain!;
  if (isSeaFloor(t)) return null;
  const flood = () => { engine.land.flood(); uiSound('place'); haptic(12); };
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-sky-50 px-3 py-2 text-[12px] text-sky-950 ring-1 ring-sky-200">
      <span className="flex-1">These belong under the sea, and this land is dry.</span>
      <Btn size="sm" data-act="flood" data-tour="flood" onClick={flood}>🌊 Flood it</Btn>
    </div>
  );
}

/**
 * Rocks and outcrops, and the water features of the land (a geyser, hot-spring terraces, an iceberg), are placed from
 * the land's tools (a search in the inventory finds them too). Each is an object like a plant or an animal: tap it in
 * the diorama to move, turn or size it.
 */
export function FeaturePicker({ sea = false }: { sea?: boolean }) {
  const engine = useEngine();
  const sets = useMemo(() => {
    const rocks = CATALOG.filter((d) => d.category === 'land'), wet = rocks.filter((d) => d.water === 'bed'), dry = rocks.filter((d) => d.water !== 'bed');
    return sea ? [{ title: '🪨 Rocks of the sea floor', defs: [...wet, ...dry] }] : [{ title: '🪨 Rocks & outcrops', defs: dry }, { title: '💧 Water features', defs: CATALOG.filter((d) => d.category === 'water') }];
  }, [sea]);
  const place = async (d: AssetDef, e: React.MouseEvent) => {
    uiSound('place');
    haptic(12);
    confetti(e.clientX, e.clientY, 14);
    await engine.addActor(d.id, engine.findSpot(d, engine.controls.target.clone()));
  };
  return (
    <div data-tour="feature-picker" className="space-y-2">
      {sets.map(({ title, defs }) => (
        <div key={title}>
          <div className="mb-1 text-[13px] font-semibold text-ink/80">{title}</div>
          <div className="grid grid-cols-5 gap-1.5">
            {defs.map((d) => (
              <button key={d.id} data-feature={d.id} onClick={(e) => void place(d, e)} title={d.name} draggable
                onDragStart={(e) => { e.dataTransfer.setData('text/x-dd-asset', d.id); e.dataTransfer.effectAllowed = 'copy'; }}
                className="flex flex-col items-center rounded-xl bg-white px-0.5 pb-1 pt-0.5 text-center ring-1 ring-black/10 transition hover:bg-black/[0.03] active:scale-95">
                <AssetThumb id={d.id} emoji={d.emoji} size={44} />
                <span className="line-clamp-2 text-[10px] font-bold leading-tight text-ink/80">{d.name}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="text-[11px] text-ink/55">Tap to add one near the middle of your view, or drag it onto the land. Tap it in the diorama to move or size it.</p>
    </div>
  );
}

/** Planting: the mixes of whole habitats, single kinds, and what is planted already */
function PlantTools() {
  const engine = useEngine();
  const version = useEngineVersion();
  const profile = useProfile(), home = useHome(), t = engine.terrain!, [sea] = useSea(), { biome } = engine.doc, { garden } = engine, b = garden.brush, armed = engine.brush.tool === 'plant';
  const mixes = useMemo(() => [
    ...garden.gardens(sea), ...(sea || home?.country ? [] : BIOMES.filter((x) => x.terrain && !isSeaBed(x.terrain) && x.id !== biome && x.id !== 'blank' && habitatUnlocked(x.id, profile)).map((x) => ({ ...gardenOf(x.id), name: x.name, emoji: x.emoji }))),
  ], [garden, sea, home, biome, profile, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const kinds = useMemo(() => plantKinds(home?.lives ?? 'blank', sea).filter((d) => isUnlocked('lib-all', profile) || !d.biomes.length || home?.lives(d) || d.biomes.some((x) => habitatUnlocked(x, profile))), [home, sea, profile]);
  const [q, setQ] = useState('');
  const planted = engine.planted.sort((x, y) => y.n - x.n), total = planted.reduce((n, p) => n + p.n, 0);
  const set = (patch: Partial<typeof b>) => { garden.choose(patch); if (!armed) engine.setLandTool('plant'); };
  const find = q.trim().toLowerCase(), offered = (b.erase ? planted.map((p) => p.def) : kinds).filter((d) => !find || `${d.name} ${d.group}`.toLowerCase().includes(find));
  const one = b.what.includes('/') ? getDef(b.what) : null;
  return (
    <div className="space-y-3" data-tour="plant-tools">
      {sea && <NeedsSea />}
      <Segmented size="sm" value={b.erase ? 'out' : 'in'} onChange={(v) => { set({ erase: v === 'out', what: v === 'out' ? mixes[0].id : b.what }); uiSound('tick'); }}
        options={[{ value: 'in', label: '🌱 Plant', title: 'Drag on the land to plant' }, { value: 'out', label: '✂️ Take out', title: 'Drag over plants to take them out' }]} />
      <div className="grid grid-cols-3 gap-1.5" data-tour="plant-mixes">
        {(b.erase ? [{ id: mixes[0].id, name: 'Everything', emoji: '🌿' }] : mixes).map((m) => (
          <button key={m.id} data-mix={m.id} aria-pressed={b.what === m.id} onClick={() => { set({ what: m.id }); uiSound('tick'); }} className={cardCls(armed && b.what === m.id)}>
            <span className="text-[20px] leading-none">{m.emoji}</span><span className="line-clamp-2 text-center">{m.name}</span>
          </button>
        ))}
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between gap-2 text-[13px] font-semibold text-ink/80">
          <span>{b.erase ? 'Or one kind of what is planted' : 'Or one kind'}</span>
          {(b.erase ? planted.length : kinds.length) > 20 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find…" aria-label="Find a plant" className="dd-input h-8 w-28 text-[12.5px]" />}
        </div>
        <div className="grid max-h-60 grid-cols-5 gap-1.5 overflow-y-auto overscroll-contain p-0.5" data-tour="plant-kinds">
          {offered.map((d) => (
            <button key={d.id} data-plant={d.id} aria-pressed={b.what === d.id} onClick={() => { set({ what: d.id }); haptic(6); uiSound('tick'); }} title={d.name}
              className={clsx('flex flex-col items-center rounded-xl px-0.5 pb-1 pt-0.5 text-center ring-1 transition active:scale-95', armed && b.what === d.id ? 'bg-amber-100 ring-amber-400' : 'bg-white ring-black/10 hover:bg-black/[0.03]')}>
              <AssetThumb id={d.id} emoji={d.emoji} size={44} />
              <span className="line-clamp-2 text-[10px] font-bold leading-tight text-ink/80">{d.name}</span>
            </button>
          ))}
          {!offered.length && <p className="col-span-5 py-3 text-center text-[12px] text-ink/50">{b.erase && !find ? 'Nothing is planted yet.' : 'Nothing by that name.'}</p>}
        </div>
      </div>
      <p className="text-[11px] text-ink/60">{b.erase ? 'Drag over plants to take them out.' : one ? <><b>{one.emoji} {one.name}:</b> tap to plant one, or drag to plant many. It grows only where it can live.</> : 'Drag on the land: everything grows where it can live. What needs rock keeps to the rock, what needs shallow water keeps to the shallows.'}</p>
      <Slider label="Brush size" value={engine.brush.radius} min={0.5} max={Math.max(8, t.width / 5)} step={0.1} unit="m" onChange={(v) => { engine.brush.radius = v; engine.changed(false); }} />
      {!b.erase && (
        <>
          <Slider label="How thick" value={b.thick} min={0.2} max={2.5} step={0.05} format={percent} onChange={(v) => { b.thick = v; engine.changed(false); }} />
          <Slider label="Plant size" value={b.size} min={0.5} max={2} step={0.05} format={percent} onChange={(v) => { b.size = v; engine.changed(false); }} />
        </>
      )}
      {total > 0 && (
        <details className="group/p rounded-xl bg-black/[0.03] px-2.5 py-2">
          <summary className="cursor-pointer list-none text-[12.5px] font-semibold text-ink/70"><span className="mr-1 inline-block transition-transform group-open/p:rotate-90">▸</span>Planted: {total} of {planted.length} {planted.length === 1 ? 'kind' : 'kinds'}</summary>
          <div className="mt-2 space-y-1">
            {planted.map(({ def, n }) => (
              <button key={def.id} type="button" data-planted={def.id} title={`Show me a ${def.name}`} className="flex w-full items-center gap-2 rounded-lg bg-white px-2 py-1 text-left text-[12px] font-semibold ring-1 ring-black/5 hover:bg-black/[0.03]"
                onClick={() => { const hit = garden.nearest(def.id); if (!hit) return; uiSound('tick'); engine.setLandTool(null); engine.garden.pick(hit); engine.focusOn(garden.spot(hit), hit.r, hit.tall, 0.8); }}>
                <span>{def.emoji}</span><span className="min-w-0 flex-1 truncate">{def.name}</span><span className="tabular-nums text-ink/50">{n}</span>
              </button>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

interface ReadyLand { id: string; biome: BiomeTemplate; name: string; emoji: string; recipe: TerrainRecipe; env?: OtherLand['env'] }
/** the lands there are to lay: every habitat's own, and the others it offers (those of one name once) */
const LANDS: ReadyLand[] = BIOMES.flatMap((b) => (b.terrain ? [{ id: b.id, biome: b, name: b.name, emoji: b.emoji, recipe: b.terrain }, ...(b.lands ?? []).map((l) => ({ id: `${b.id}/${l.id}`, biome: b, name: l.name, emoji: l.emoji, recipe: l.terrain, env: l.env }))] : []))
  .filter((l, i, all) => l.biome.id !== 'blank' && all.findIndex((x) => x.name === l.name) === i);
/** the habitat tiles that have a land of their own to take their place; dioramas built on one keep it */
const TILE_LAND: Record<string, string> = { 'habitat/coral-reef': 'reef', 'habitat/kelp-forest': 'kelp', 'habitat/tide-pool': 'shore' };

/** for the inventory's search */
export const readyLandNames = () => [...LANDS, ...CATALOG.filter((d) => d.base && !TILE_LAND[d.id])].map((l) => `${l.emoji} ${l.name}`);

/**
 * Ready-made lands: a whole new land in place of this one — a reef, a drop-off, a kelp forest or a desert, to go on
 * shaping with the land's tools — and the habitat tiles (a cave, a frozen lake…), which are one finished piece. They
 * open on the ranger path.
 */
export function ReadyLandsSection() {
  const engine = useEngine();
  useEngineVersion();
  const profile = useProfile(), open = isUnlocked('tiles', profile), [grown, setGrown] = useState(true), [laid, setLaid] = useState<ReadyLand | null>(null), [busy, setBusy] = useState(false);
  const current = engine.doc?.base.kind === 'asset' ? engine.doc.base.asset : null, tiles = useMemo(() => CATALOG.filter((d) => d.base && !TILE_LAND[d.id]), []);
  const lay = async (l: ReadyLand, again = false) => {
    if (busy) return;
    const goes = current ? 'the habitat tile' : 'the shape, the ground, the water and the plants of this land';
    if (!again && !confirm(`Lay “${l.name}” here? It takes the place of ${goes}. Everything you placed yourself stays.${current ? '' : ' You can undo this.'}`)) return;
    setBusy(true);
    haptic(14);
    try { await engine.land.wholeLand(l.biome, { terrain: again ? { ...l.recipe, seed: 1 + Math.floor(Math.random() * 9999) } : l.recipe, env: l.env }, grown); setLaid(l); uiSound('place'); } finally { setBusy(false); }
  };
  const swap = async (d: AssetDef) => {
    if (d.id === current || !confirm(`Replace the whole land of this diorama with the “${d.name}” habitat tile? Its shape can’t be changed with the land tools. Everything you placed yourself stays.`)) return;
    engine.doc.base = { kind: 'asset', asset: d.id, params: { ...d.params } };
    engine.doc.env.underwater = false;
    await engine.load(engine.serialize());
    engine.changed();
  };
  const own = LANDS.find((l) => l.id === (TILE_LAND[current ?? ''] ?? engine.doc.biome)) ?? LANDS[0];
  const sea = engine.terrain ? isSeaFloor(engine.terrain) : isSeaBed(own.recipe), groups = [{ title: '🌊 Under the sea', list: LANDS.filter((l) => isSeaBed(l.recipe)) }, { title: '⛰️ On dry land', list: LANDS.filter((l) => !isSeaBed(l.recipe)) }];
  return (
    <Section title={<span className="flex items-center gap-1.5">🗺️ Ready-made lands {!open && <LockBadge />}</span>} tour="tiles-section" defaultOpen={!!current}>
      {current && <Btn variant="solid" className="w-full" disabled={busy} data-act="shape" onClick={() => void lay(own)}><Mountain size={14} /> Turn it into {isSeaBed(own.recipe) ? 'a sea floor' : 'land'} you can shape</Btn>}
      {!open ? (
        <button type="button" onClick={() => showLocked('tiles')} className="flex w-full items-center gap-2 rounded-xl bg-black/[0.04] px-3 py-2 text-left text-[12px] font-semibold text-ink/55">
          <LockBadge /> Lay a whole new land — a reef, a drop-off, a desert, a cave — opens later on your ranger path
        </button>
      ) : (
        <div className="space-y-3">
          <p className="text-[12px] text-ink/60">Lay a whole new land in place of this one, then go on shaping it. The guide and the inventory follow the new habitat.</p>
          <Toggle label="With its plants growing" checked={grown} onChange={setGrown} />
          {busy && <p role="status" className="animate-pulse text-[12px] font-bold text-emerald-700">🌱 Laying the land{grown ? ' and growing its plants' : ''}…</p>}
          {laid && !current && <Btn className="w-full" disabled={busy} data-act="another" onClick={() => void lay(laid, true)}><Dices size={15} /> Another {laid.name}</Btn>}
          {(sea ? groups : [...groups].reverse()).map((g) => (
            <div key={g.title}>
              <div className="mb-1 text-[13px] font-semibold text-ink/80">{g.title}</div>
              <div className="grid grid-cols-4 gap-1.5">
                {g.list.map((l) => {
                  const ok = habitatUnlocked(l.biome.id, profile);
                  return (
                    <button key={l.id} data-land={l.id} disabled={busy} onClick={() => { if (ok) void lay(l); else showLocked({ habitat: l.biome.id }); }} title={l.id === l.biome.id ? l.biome.tagline : `${l.name} (${l.biome.name})`} className={clsx(cardCls(laid?.id === l.id), !ok && 'opacity-50 grayscale')}>
                      <span className="text-[22px] leading-none">{l.emoji}</span><span className="line-clamp-2 text-center">{l.name}</span>
                      {!ok && <LockBadge className="absolute right-0.5 top-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div>
            <div className="mb-1 text-[13px] font-semibold text-ink/80">🧩 Habitat tiles</div>
            <p className="mb-1.5 text-[11px] text-ink/55">Finished pieces with settings of their own; the land tools don’t work on them.</p>
            <div className="grid grid-cols-3 gap-1.5">
              {tiles.map((d) => (
                <button key={d.id} data-tile={d.id} onClick={() => void swap(d)} aria-pressed={d.id === current} title={d.info.blurb ?? d.name}
                  className={clsx('flex flex-col items-center rounded-xl px-0.5 pb-1.5 pt-0.5 text-center ring-1 transition active:scale-95', d.id === current ? 'bg-amber-100 ring-amber-400' : 'bg-white ring-black/10 hover:bg-black/[0.03]')}>
                  <AssetThumb id={d.id} emoji={d.emoji} size={52} />
                  <span className="line-clamp-2 text-[10.5px] font-bold leading-tight text-ink/80">{d.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Section>
  );
}

/** how dragging on the land selects an area */
const SELECT_TOOLS: { value: AreaSelect; label: React.ReactNode; title: string }[] = [
  { value: 'box', label: '▭ Box', title: 'Drag a box across the land' },
  { value: 'oval', label: '⬭ Oval', title: 'Drag an oval across the land' },
  { value: 'lasso', label: '➰ Lasso', title: 'Draw a loop around the land you want' },
  { value: 'brush', label: '🖌 Brush', title: 'Paint over the land you want' },
];
const HOW_TO: Record<AreaSelect, string> = {
  box: 'Drag across the land to select a box',
  oval: 'Drag across the land to select an oval',
  lasso: 'Draw a loop around the land you want',
  brush: 'Paint over the land you want',
};

function AreaTools() {
  const engine = useEngine();
  useEngineVersion();
  const L = engine.land;
  const a = L.area;
  const size = L.areaSize;
  const t = engine.terrain!, [sea] = useSea(), kinds = AREA_KINDS.filter((k) => !!k.sea === sea);
  const [busy, setBusy] = useState(false);
  const kind = AREA_KINDS.find((k) => k.id === a.kind)!;
  const set = (patch: Partial<typeof a>) => { Object.assign(a, patch); L.syncArea(); engine.changed(false); };
  const run = async (again: boolean) => {
    if (busy) return;
    setBusy(true);
    haptic(12);
    try { await L.generate(again); uiSound('place'); } finally { setBusy(false); }
  };
  const biomeStyle = styleForBiome(engine.doc.biome);
  const armed = engine.brush.tool === 'area';
  // (the other side's kinds are out of sight: begin with the first of this side's)
  useEffect(() => { if (!kinds.some((k) => k.id === a.kind)) set({ kind: kinds[0].id, style: 'auto' }); }, [sea]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {sea && <NeedsSea />}
      {!armed ? (
        <Btn variant="solid" className="w-full" onClick={() => { engine.setLandTool('area'); uiSound('tick'); }}>⬚ Select an area</Btn>
      ) : (
        <>
          <div>
            <div className="mb-1 text-[13px] font-semibold text-ink/80">Select with</div>
            <div data-select-tools><Segmented size="sm" value={a.select} onChange={(v) => { L.setSelectTool(v); uiSound('tick'); }} options={SELECT_TOOLS} /></div>
          </div>
          {a.select === 'brush' && (
            <div className="space-y-2 rounded-2xl bg-black/[0.03] p-2.5 ring-1 ring-black/5">
              <Segmented size="sm" value={a.erase ? 'erase' : 'add'} onChange={(v) => { set({ erase: v === 'erase' }); uiSound('tick'); }}
                options={[{ value: 'add', label: '✚ Add land', title: 'Paint to add land to the area' }, { value: 'erase', label: '⌫ Take away', title: 'Paint to take land out of the area (or hold Alt)' }]} />
              <Slider label="Brush size" value={a.brush} min={0.5} max={Math.max(6, Math.min(t.width, t.depth) / 4)} step={0.1} unit="m" onChange={(v) => set({ brush: v })} />
            </div>
          )}
          {!size ? (
            <div className="rounded-2xl bg-amber-50 p-3 text-[12.5px] text-ink/80 ring-1 ring-amber-200">
              <b>{HOW_TO[a.select]}</b>{engine.topView ? '' : ' — the Top view makes this easy'}. Then choose what grows there.
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-[12.5px] ring-1 ring-amber-200">
              <span className="flex-1"><b>Selected:</b> {size.free ? `${Math.max(1, Math.round(size.m2))} m²` : `${size.w.toFixed(1)} × ${size.d.toFixed(1)} m`}</span>
              <button className="rounded-lg px-2 py-1 font-semibold text-ink/60 hover:bg-black/5" onClick={() => { L.clearArea(); uiSound('tick'); }}><X size={14} className="inline" /> Clear</button>
            </div>
          )}
        </>
      )}
      <div className="grid grid-cols-4 gap-1.5" data-tour="area-kinds">
        {kinds.map((k) => (
          <button key={k.id} data-area={k.id} onClick={() => { if (!areaKindUnlocked(k.id)) { showLocked(areaFeature(k.id)!); return; } set({ kind: k.id }); uiSound('tick'); }} title={k.hint} className={clsx(cardCls(a.kind === k.id), !areaKindUnlocked(k.id) && 'opacity-50 grayscale')}>
            <span className="text-[22px] leading-none">{k.emoji}</span><span className="truncate">{k.name}</span>
            {!areaKindUnlocked(k.id) && <LockBadge className="absolute right-0.5 top-0.5" />}
          </button>
        ))}
      </div>
      <p className="-mt-1 text-[11px] text-ink/55">{kind.emoji} {kind.hint}{kind.water ? ' (adds water)' : ''}.</p>
      <label className="block text-[13px]"><span className="font-semibold text-ink/80">Ground</span>
        <select className="dd-input mt-1" value={a.style} onChange={(e) => set({ style: e.target.value })}>
          <option value="auto">✨ Suits the landform</option>
          <option value="biome">{biomeStyle.emoji} This habitat ({biomeStyle.name})</option>
          {([['On land', false], ['On the sea floor', true]] as const).map(([label, wet]) => (
            <optgroup key={label} label={label}>{GROUND_STYLES.filter((s) => !!s.sea === wet).map((s) => <option key={s.id} value={s.id}>{s.emoji} {s.name}</option>)}</optgroup>
          ))}
        </select>
      </label>
      <Slider label="Height" value={a.relief} min={0.25} max={2.5} step={0.05} format={(v) => (size ? `${L.areaRelief().toFixed(1)} m` : `×${v.toFixed(2)}`)} onChange={(v) => set({ relief: v })} />
      <Slider label="Rugged" value={a.rough} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ rough: v })} />
      <Slider label="Soft edge" value={a.feather} min={0.5} max={8} step={0.1} unit="m" onChange={(v) => set({ feather: v })} />
      <div className="flex items-center gap-3">
        <span className="text-[13px] font-semibold text-ink/80">Plants</span>
        <div className="flex-1"><Segmented size="sm" value={a.plants} onChange={(v) => set({ plants: v })} options={[{ value: 'none', label: 'None' }, { value: 'some', label: 'Some' }, { value: 'lots', label: 'Lots' }]} /></div>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Btn variant="solid" data-act="generate" data-tour="area-generate" disabled={!size || busy} onClick={() => void run(false)}><Wand2 size={15} /> {busy ? 'Growing…' : 'Generate'}</Btn>
        <Btn data-act="retry" disabled={!L.canRetry || busy} onClick={() => void run(true)} title="Replace the last result with a different one"><Dices size={15} /> Try another</Btn>
      </div>
      <Btn size="sm" className="w-full" disabled={!size} onClick={() => { L.repaintArea(); uiSound('tick'); }}><Paintbrush size={14} /> Repaint the ground only</Btn>
    </>
  );
}

function PaintTools() {
  const engine = useEngine();
  useEngineVersion();
  const { brush, env } = engine, t = engine.terrain!, [sea] = useSea(), [more, setMore] = useState<boolean>();
  const choose = (i: number) => { brush.ground = i; if (brush.tool !== 'paint') engine.setLandTool('paint'); engine.changed(false); uiSound('tick'); learnSignal('paint-ground'); };
  const style = styleForBiome(engine.doc.biome);
  return (
    <>
      <div className="grid grid-cols-4 gap-1.5" data-tour="paint-tools">
        <button onClick={() => choose(-1)} title={`Picks the ground from the shape of the land (${style.name} style): rock on cliffs, sand or mud by water…`}
          className={clsx('flex flex-col items-center gap-0.5 rounded-xl p-1.5 text-[10.5px] font-bold ring-1', brush.ground < 0 ? 'bg-amber-100 ring-amber-400' : 'bg-white ring-black/10')}>
          <span className="grid h-8 w-full place-items-center rounded-lg bg-gradient-to-br from-emerald-400 via-amber-300 to-slate-400 text-[15px]">✨</span>
          <span className="truncate">Auto</span>
        </button>
        {paletteFor(t, sea, brush.ground).map((i) => ({ i, ...GROUND_TYPES[i] })).map(({ i, ...g }) => (
          <button key={g.id} onClick={() => choose(i)} title={g.name}
            className={clsx('flex min-w-0 flex-col items-center gap-0.5 rounded-xl p-1.5 text-[10.5px] font-bold ring-1', brush.ground === i ? 'bg-amber-100 ring-amber-400' : 'bg-white ring-black/10')}>
            <span className="h-8 w-full rounded-lg" style={groundFace(g, env.season, env.look === 'real')} />
            <span className="w-full truncate text-center">{g.name}</span>
          </button>
        ))}
      </div>
      <Btn size="sm" className="w-full" data-tour="more-grounds" onClick={() => { setMore(true); uiSound('open'); }}><Shapes size={14} /> More grounds…</Btn>
      {more !== undefined && (
        <Suspense fallback={null}>
          <GroundPicker open={more} onClose={() => setMore(false)} value={materialOf(GROUND_TYPES[brush.ground]?.id ?? '')}
            onPick={(id) => { const g = materialGround(id); if (g) { choose(GROUND_INDEX[g.id]); setMore(false); } }} />
        </Suspense>
      )}
      <p className="text-[11px] text-ink/55">Drag on the land to paint. Different grounds blend into each other at their edges.</p>
      <Slider label="Brush size" value={brush.radius} min={0.5} max={Math.max(8, t.width / 5)} step={0.1} unit="m" onChange={(v) => { brush.radius = v; engine.changed(false); }} />
      <Btn size="sm" className="w-full" onClick={() => { if (confirm(`Repaint the whole diorama to match the shape of the land (${style.name} style)? You can undo this.`)) { engine.land.autoPaintAll('biome'); uiSound('place'); } }}>
        ✨ Auto-paint the whole diorama
      </Btn>
    </>
  );
}

const SIZES = DIORAMA_SIZES;

/** what a large environment has in place of a size and ready-made lands: its map, and the plan it was made from */
export function PlanSection() {
  const engine = useEngine(), t = engine.terrain!, place = placeById(engine.doc.region!.plan.place);
  const ask = (detail: 'map' | 'plan') => { uiSound('tick'); document.dispatchEvent(new CustomEvent('dd-land', { detail })); };
  return (
    <Section title="The whole land" tour="plan-section">
      <p className="text-[12.5px] text-ink/70">{place.emoji} <b>{place.name}</b>, {t.width} × {t.depth} m, from the world builder. Its size, its form and its places of work are in its plan.</p>
      <div className="flex gap-1.5">
        <Btn size="sm" className="flex-1" onClick={() => ask('map')} title="The world map (M)"><MapIcon size={15} /> World map</Btn>
        <Btn size="sm" className="flex-1" onClick={() => ask('plan')}><Wand2 size={15} /> Change the plan</Btn>
      </div>
    </Section>
  );
}

/** change the diorama's width and depth */
export function SizeSection() {
  const engine = useEngine();
  useEngineVersion();
  const profile = useProfile();
  const custom = isUnlocked('size-custom', profile);
  const t = engine.terrain!;
  const [w, setW] = useState(t.width), [d, setD] = useState(t.depth);
  useEffect(() => { setW(t.width); setD(t.depth); }, [t]);
  const changed = Math.abs(w - t.width) > 0.01 || Math.abs(d - t.depth) > 0.01;
  const apply = () => {
    const lost = engine.actorsOutside(w, d).length;
    if (lost && !confirm(`${lost} thing${lost === 1 ? ' is' : 's are'} outside the new size and will be removed. Continue? (You can undo.)`)) return;
    engine.resizeTerrain(w, d);
    uiSound('place');
    haptic(14);
  };
  const cell = Engine.cellFor(w, d);
  return (
    <Section title={<span className="flex items-center gap-1.5"><Ruler size={14} /> Diorama size</span>} defaultOpen={false}>
      <div className="text-[12.5px] text-ink/70">Now <b>{t.width} × {t.depth} m</b>. Growing adds land around the edges; shrinking trims them.</div>
      <div className="grid grid-cols-4 gap-1.5">
        {SIZES.map((s) => {
          const ok = sizeUnlocked(s.id, profile);
          return (
            <Btn key={s.id} size="sm" active={w === s.w && d === s.d} className={clsx('relative', !ok && 'opacity-55')} title={`${s.w} × ${s.d} m`}
              onClick={() => { if (!ok) { showLocked(s.id === 'huge' ? 'size-huge' : 'size-large'); return; } setW(s.w); setD(s.d); }}>
              {s.label}{!ok && <LockBadge className="absolute -right-1 -top-1" />}
            </Btn>
          );
        })}
      </div>
      {custom ? (
        <>
          <Slider label="Width" value={w} min={MIN_SIZE} max={MAX_WIDTH} step={2} unit="m" onChange={setW} />
          <Slider label="Depth" value={d} min={MIN_SIZE} max={MAX_DEPTH} step={2} unit="m" onChange={setD} />
        </>
      ) : <button type="button" onClick={() => showLocked('size-custom')} className="flex w-full items-center gap-2 rounded-xl bg-black/[0.04] px-3 py-2 text-left text-[12px] font-semibold text-ink/55"><LockBadge /> Any width and depth unlocks later on your ranger path</button>}
      {changed && <p className="text-[12px] text-ink/60">New land around the edges continues this habitat — its hills, ground and streams carry on.</p>}
      {changed && cell > 0.26 && <p className="text-[11px] text-ink/50">Big dioramas use a slightly coarser grid ({Math.round(cell * 100)} cm) to stay smooth.</p>}
      <Btn variant="solid" className="w-full" disabled={!changed} onClick={apply}><Ruler size={15} /> Make it {w} × {d} m</Btn>
    </Section>
  );
}
