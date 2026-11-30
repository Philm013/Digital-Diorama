import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { roleOf } from '../../assets/foodweb';
import { newDocById } from '../../biomes/factory';
import { BIOME_BY_ID } from '../../biomes/templates';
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

  useEffect(() => {
    const targetBiome = session.state.config.biomeId;
    if ((!allowBiomeSwitch && session.role !== 'client') || targetBiome === loadedBiomeRef.current) return;
    if (!BIOME_BY_ID[targetBiome]) return;

    loadedBiomeRef.current = targetBiome;
    let cancelled = false;
    void (async () => {
      if (stageRef.current) {
        await stageRef.current.detach();
        stageRef.current = null;
      }
      if (cancelled) return;
      const arenaDoc = makeFoodFightArenaDoc(targetBiome, settingsRef.current.quality);
      await engine.load(arenaDoc);
      if (cancelled) return;
      if (session.state.phase !== 'lobby') {
        const st = new FoodFightStage3D(engine, () => settingsRef.current.sound, handle3DTap);
        stageRef.current = st;
        st.attach(session.state);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session.state.config.biomeId, session.state.phase, session.role, allowBiomeSwitch, engine, handle3DTap]);

  useEffect(() => {
    if (session.state.phase === 'lobby') {
      setInspectedSpeciesId(null);
      engine.setViewInset(180, 0);
      if (stageRef.current) {
        const prev = stageRef.current;
        stageRef.current = null;
        void prev.detach();
      }
      return;
    }

    if (!stageRef.current) {
      const st = new FoodFightStage3D(engine, () => settingsRef.current.sound, handle3DTap);
      stageRef.current = st;
      st.attach(session.state);
    } else {
      void stageRef.current.syncState(session.state, []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.state.phase, engine]);

  useEffect(() => {
    return () => {
      engine.setViewInset(0, 0);
      if (stageRef.current) {
        void stageRef.current.detach();
        stageRef.current = null;
      }
    };
  }, [engine]);

  const handleExit = useCallback(async () => {
    engine.setViewInset(0, 0);
    if (stageRef.current) {
      const st = stageRef.current;
      stageRef.current = null;
      await st.detach();
    }
    onExitFoodFight();
  }, [engine, onExitFoodFight]);

  const toggleSound = useCallback(() => {
    const next = { ...settingsRef.current, sound: !settingsRef.current.sound };
    setSettings(next);
    saveSettings(next);
  }, [setSettings]);

  const latestStateRef = useRef(session.state);
  latestStateRef.current = session.state;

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
