import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Welcome } from './Welcome';
import { Studio } from './Studio';
import { makeFoodFightArenaDoc } from './foodfight/FoodFightHost';
import { loadSettings, loadProject, saveSettings, type Settings } from '../storage/projects';
import type { DioramaDoc } from '../engine/types';
import { newDocById } from '../biomes/factory';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import { DIORAMA_SIZES } from 'world-engine/core/sizes';
import { PLACES, planFor } from 'world-engine/region/places';
import type { RegionPlan } from 'world-engine/region/types';
import { regionDoc } from '../biomes/region';
import { layerOf, useBackLayer } from './backStack';

const WorldBuilder = lazy(() => import('./region/WorldBuilder'));

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [doc, setDoc] = useState<DioramaDoc | null>(null);
  const [studioKey, setStudioKey] = useState(0);
  /** the world builder is open (with this plan, or the one that was last worked on there) */
  const [building, setBuilding] = useState<{ plan?: RegionPlan } | null>(null);
  const [fightBoot, setFightBoot] = useState<{ allowBiomeSwitch: boolean; joinCode?: string } | null>(null);
  // A diorama opened from the home screen gets its own history entry (#open=<id>): the phone's
  // Back button returns home, and reloading the page reopens it. Deep links keep their address.
  const [fromHome, setFromHome] = useState(false);
  const adopt = useRef(false);

  // deep links: #new=savanna, #open=<project id>, or #fight=<ROOM_CODE_OR_BIOME>
  useEffect(() => {
    const h = new URLSearchParams(location.hash.slice(1));
    const f = h.get('fight');
    if (f) {
      const isBiome = !!BIOME_BY_ID[f];
      setFightBoot({
        allowBiomeSwitch: true,
        joinCode: !isBiome && f !== '1' ? f.toUpperCase().trim() : undefined,
      });
      setDoc(makeFoodFightArenaDoc(isBiome ? f : 'savanna', settings.quality));
      return;
    }
    const n = h.get('new');
    if (n && BIOME_BY_ID[n]) {
      // #new=forest&size=large starts a diorama; &model=1 opens the finished example instead
      const sz = DIORAMA_SIZES.find((x) => x.id === h.get('size'));
      setDoc(newDocById(n, (h.get('q') as Settings['quality']) || settings.quality, { author: settings.author, model: h.get('model') === '1', size: sz ? { width: sz.w, depth: sz.d } : undefined }));
    }
    // #world=alps&seed=7&size=384 opens the world builder there
    const w = h.get('world');
    if (w !== null) setBuilding(PLACES.some((p) => p.id === w) ? { plan: planFor(w, { ...(h.get('size') ? { width: Number(h.get('size')), depth: Number(h.get('size')) } : {}), ...(h.get('seed') ? { seed: Number(h.get('seed')) } : {}) }) } : {});
    const o = h.get('open');
    if (o) void loadProject(o).then((d) => {
      if (!d) return;
      // reloaded while a diorama opened from the home screen was showing: Back still goes home
      if (layerOf(history.state)) { adopt.current = true; setFromHome(true); }
      setDoc(d);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useBackLayer(!!doc && fromHome, () => document.dispatchEvent(new CustomEvent('dd-exit')), {
    url: doc ? `#open=${encodeURIComponent(doc.id)}` : undefined,
    adopt: () => { const a = adopt.current; adopt.current = false; return a; },
  });

  if (doc) {
    return <Studio key={studioKey} doc={doc} settings={settings} setSettings={setSettings} initialFoodFight={fightBoot} onReopen={(d) => { setStudioKey((k) => k + 1); setDoc(d); }} onExit={() => {
      setDoc(null);
      setFightBoot(null);
      // from the home screen, closing the layer steps history back to it; a deep link just drops its hash
      if (fromHome) setFromHome(false);
      else history.replaceState(null, '', location.pathname + location.search);
    }} />;
  }
  if (building) {
    return (
      <Suspense fallback={<div className="h-full bg-[#16211b]" />}>
        <WorldBuilder settings={settings} updateSettings={(s) => { setSettings(s); saveSettings(s); }} start={building.plan} onExit={() => setBuilding(null)}
          onBuild={(region, words) => { setBuilding(null); setStudioKey((k) => k + 1); setFightBoot(null); setFromHome(true); setDoc(regionDoc(region, { ...words, quality: settings.quality })); }} />
      </Suspense>
    );
  }
  return (
    <Welcome
      onBuildWorld={() => setBuilding({})}
      settings={settings}
      setSettings={setSettings}
      onOpen={(d) => { setStudioKey((k) => k + 1); setFightBoot(null); setFromHome(true); setDoc(d); }}
      onStartFoodFight={(biomeId = 'savanna', joinCode) => {
        setStudioKey((k) => k + 1);
        setFromHome(true);
        setFightBoot({ allowBiomeSwitch: true, joinCode });
        setDoc(makeFoodFightArenaDoc(biomeId, settings.quality));
      }}
    />
  );
}
