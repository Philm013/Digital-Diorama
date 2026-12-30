import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { roleOf } from 'world-engine/assets/foodweb';
import { newDocById } from '../../biomes/factory';
import { BIOME_BY_ID } from 'world-engine/biomes/templates';
import type { Engine } from '../../engine/Engine';
import type { RecapBeat } from '../../foodfight/pacing';
import { useFoodFightSession } from '../../foodfight/session';
import { FoodFightStage3D } from '../../foodfight/stage3d';
import { hasWater } from '../../game/ecology';
import { saveSettings, type Settings } from '../../storage/projects';
import { haptic, uiSound } from '../feedback';
import { FoodFightLobby } from './FoodFightLobby';
import { FoodFightOverlay } from './FoodFightOverlay';
import { FoodFightResults } from './FoodFightResults';

export function makeFoodFightArenaDoc(biomeId: string, quality: Settings['quality']) {
  const validBiome = BIOME_BY_ID[biomeId] ? biomeId : 'savanna';
  const doc = newDocById(validBiome, quality, {
    title: `${BIOME_BY_ID[validBiome]?.name ?? 'Habitat'} Food Fight`,
    model: false,
  });
  doc.id = `ff-arena-${validBiome}`;
  return doc;
}

export function isFoodFightArenaDoc(docId: string | undefined): boolean {
  return !!docId && docId.startsWith('ff-arena-');
}

export interface FoodFightHostProps {
  engine: Engine;
  settings: Settings;
  setSettings: (s: Settings) => void;
  playerName: string;
  allowBiomeSwitch: boolean;
  initialJoinCode?: string;
  onExitFoodFight: () => void;
}

export function FoodFightHost({
  engine,
  settings,
  setSettings,
  playerName,
  allowBiomeSwitch,
  initialJoinCode,
  onExitFoodFight,
}: FoodFightHostProps) {
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [inspectedSpeciesId, setInspectedSpeciesId] = useState<string | null>(null);

  const initialCustomCounts = useMemo(() => {
    if (allowBiomeSwitch) return undefined;
    const counts: Record<string, number> = {};
    for (const a of engine.actorList) {
      if (a.isClone) continue;
      if (a.def.living === false && a.def.category !== 'fungi') continue;
      if (a.def.category === 'habitats' || roleOf(a.def) === 'abiotic') continue;
      counts[a.def.id] = (counts[a.def.id] ?? 0) + 1;
    }
    return Object.keys(counts).length >= 2 ? counts : undefined;
  }, [engine, allowBiomeSwitch]);

  const initialWater = useMemo(() => hasWater(engine), [engine]);
  const stageRef = useRef<FoodFightStage3D | null>(null);
  const loadedBiomeRef = useRef<string>(engine.doc?.biome ?? 'savanna');
  // arena habitats load one after another, and the stage waits while one is loading
  const arenaJob = useRef<Promise<void>>(Promise.resolve());
  const arenaLoads = useRef(0);

  const handle3DTap = useCallback((speciesId: string) => {
    uiSound('tick');
    haptic(6);
    setInspectedSpeciesId((cur) => (cur === speciesId ? null : speciesId));
  }, []);

  const session = useFoodFightSession({
    initialBiomeId: engine.doc?.biome ?? 'savanna',
    joinCode: initialJoinCode,
    playerName,
    customSeedCounts: initialCustomCounts,
    hasWater: initialWater,
    onTurnResolved: (nextState, events) => {
      void stageRef.current?.syncState(nextState, events);
    },
  });

  const latestStateRef = useRef(session.state);
  latestStateRef.current = session.state;

  const syncRef = useRef<() => void>(() => {});
  /** Runs loads (a habitat, or the diorama put back) one after another; the stage catches up with the match after each. */
  const queue = useCallback((job: () => Promise<void>) => {
    arenaLoads.current++;
    arenaJob.current = arenaJob.current.then(job).catch((e) => console.error(e)).finally(() => {
      arenaLoads.current--;
      if (!engine.disposed) syncRef.current();
    });
  }, [engine]);

  /** Puts the stage in step with the match: off in the lobby, on (and synced) while playing and at the end. */
  const syncStage = useCallback(() => {
    if (arenaLoads.current > 0) return;
    const st = latestStateRef.current;
    if (st.phase === 'lobby') {
      const prev = stageRef.current;
      stageRef.current = null;
      if (prev) queue(() => prev.detach());
      return;
    }
    if (!stageRef.current) {
      const stage = new FoodFightStage3D(engine, () => settingsRef.current.sound, handle3DTap);
      stageRef.current = stage;
      stage.attach(st);
    } else {
      void stageRef.current.syncState(st, []);
    }
  }, [engine, handle3DTap, queue]);
  syncRef.current = syncStage;

  // In an arena (and as a client) the stage shows the match's habitat: a different one is loaded in its place.
  useEffect(() => {
    const target = session.state.config.biomeId;
    if ((!allowBiomeSwitch && session.role !== 'client') || target === loadedBiomeRef.current || !BIOME_BY_ID[target]) return;
    loadedBiomeRef.current = target;
    queue(async () => {
      // (a habitat chosen while this one waited its turn replaces it)
      if (loadedBiomeRef.current !== target || engine.disposed) return;
      const prev = stageRef.current;
      stageRef.current = null;
      if (prev) await prev.detach(false);
      await engine.load(makeFoodFightArenaDoc(target, settingsRef.current.quality));
    });
  }, [session.state.config.biomeId, session.role, allowBiomeSwitch, engine, queue]);

  useEffect(() => {
    if (session.state.phase === 'lobby') {
      setInspectedSpeciesId(null);
      engine.setViewInset(180, 0);
    }
    syncStage();
  }, [session.state.phase, engine, syncStage]);

  useEffect(() => () => {
    const st = stageRef.current;
    stageRef.current = null;
    // (React cleans up the studio before this: when the studio is closing, its engine is already disposed)
    if (engine.disposed) {
      void st?.detach(false);
      return;
    }
    engine.setViewInset(0, 0);
    void st?.detach();
  }, [engine]);

  const handleExit = useCallback(async () => {
    engine.setViewInset(0, 0);
    await arenaJob.current;
    const st = stageRef.current;
    stageRef.current = null;
    // leaving an arena leaves the studio too, so there is no diorama to put back
    if (st) await st.detach(!allowBiomeSwitch);
    onExitFoodFight();
  }, [engine, allowBiomeSwitch, onExitFoodFight]);

  const toggleSound = useCallback(() => {
    const next = { ...settingsRef.current, sound: !settingsRef.current.sound };
    setSettings(next);
    saveSettings(next);
  }, [setSettings]);

  const handleHudInset = useCallback((bottomPx: number, rightPx: number) => {
    if (stageRef.current) {
      stageRef.current.setHudInset(bottomPx, rightPx);
    } else {
      engine.setViewInset(bottomPx, rightPx);
    }
  }, [engine]);

  const handleFocusSpecies = useCallback((speciesId: string) => {
    stageRef.current?.focusSpecies(speciesId);
  }, []);

  const handleOverview = useCallback(() => {
    stageRef.current?.overviewCamera();
  }, []);

  const handlePlayBeat = useCallback((beat: RecapBeat) => {
    stageRef.current?.playBeat(latestStateRef.current, beat);
  }, []);

  return (
    <>
      <FoodFightLobby
        open={session.state.phase === 'lobby'}
        onClose={() => void handleExit()}
        state={session.state}
        role={session.role}
        netStatus={session.netStatus}
        netMessage={session.netMessage}
        roomCode={session.roomCode}
        clientSeatId={session.clientSeatId}
        allowBiomeSwitch={allowBiomeSwitch}
        hasCustomDiorama={!!initialCustomCounts}
        defaultPlayerName={playerName}
        initialJoinCode={initialJoinCode}
        onSwitchLocal={session.switchToLocalMode}
        onOpenHost={session.openHostRoom}
        onJoinRoom={session.joinRoom}
        onUpdateConfig={session.updateConfig}
        onUpdateSeat={session.updateSeat}
        onAddSeat={session.addSeat}
        onRemoveSeat={session.removeSeat}
        onStartMatch={session.startMatch}
      />

      {session.state.phase !== 'lobby' && (
        <FoodFightOverlay
          state={session.state}
          role={session.role}
          roomCode={session.roomCode}
          controllableSeatIds={session.controllableSeatIds}
          lockedSeatIds={session.lockedSeatIds}
          secondsLeft={session.secondsLeft}
          soundOn={settings.sound}
          pace={session.pace}
          recapPending={session.recapPending}
          inspectedSpeciesId={inspectedSpeciesId}
          onInspectSpecies={setInspectedSpeciesId}
          onPaceChange={session.setPace}
          onPlayBeat={handlePlayBeat}
          onRecapDone={session.markRecapDone}
          onToggleSound={toggleSound}
          onComputePreview={session.computePreview}
          onSubmitAction={session.submitAction}
          onFocusSpecies3D={handleFocusSpecies}
          onOverview3D={handleOverview}
          onTakeoverDisconnected={session.takeoverDisconnectedWithBot}
          onHudInsetChange={handleHudInset}
          onExit={() => void handleExit()}
        />
      )}

      <FoodFightResults
        open={session.state.phase === 'finished' && !session.recapPending}
        state={session.state}
        controllableSeatIds={session.controllableSeatIds}
        canControlMatch={session.role !== 'client'}
        onHudInsetChange={handleHudInset}
        onRematch={() => session.rematch(false)}
        onChangeSetup={() => session.rematch(true)}
        onExit={() => void handleExit()}
      />
    </>
  );
}
