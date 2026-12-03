import { clsx } from 'clsx';
import {
  ArrowLeft,
  Bot,
  Box,
  HelpCircle,
  LayoutGrid,
  Maximize2,
  Network,
  Rows3,
  Settings2,
  Volume2,
  VolumeX,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { getFoodFightDef, isVirtualSpecies } from '../../foodfight/deck';
import { canTargetPower, getRelatedTrophicIds } from '../../foodfight/engine';
import { PACE_LABELS, type RecapBeat } from '../../foodfight/pacing';
import type { SessionRole } from '../../foodfight/session';
import {
  SEAT_THEMES,
  type ActionPreview,
  type FoodFightState,
  type PlayerSeat,
  type TurnAction,
  type TurnPace,
  type ViewMode,
} from '../../foodfight/types';
import { discover } from '../../game/progress';
import { AssetThumb } from '../AssetThumb';
import { Btn } from '../common';
import { haptic, uiSound } from '../feedback';
import { isTypingTarget } from '../hooks';
import { useLayout } from '../shell';
import {
  HudHandStrip,
  HudLogStrip,
  HudMovePreview,
  HudPowersStrip,
  HudTargetStrip,
  HudWebStrip,
  type TrayFilter,
} from './FoodFightPanels';
import { useHudZoom, zoomStyle } from './hudZoom';
import { TrophicArenaBoard } from './TrophicArenaBoard';
import { TurnRecap } from './TurnRecap';

type DockMode = 'hand' | 'web' | 'log';

/** the side rail's width at a phone's scale (a computer's zoom widens it) */
const RAIL_W = 316;

export interface FoodFightOverlayProps {
  state: FoodFightState;
  role: SessionRole;
  roomCode: string;
  controllableSeatIds: string[];
  lockedSeatIds: string[];
  secondsLeft: number | null;
  soundOn: boolean;
  pace: TurnPace;
  recapPending: boolean;
  inspectedSpeciesId: string | null;
  onInspectSpecies: (id: string | null) => void;
  onPaceChange: (p: TurnPace) => void;
  onPlayBeat: (beat: RecapBeat) => void;
  onRecapDone: (turnIndex: number) => void;
  onToggleSound: () => void;
  onComputePreview: (seatId: string, action: TurnAction) => ActionPreview;
  onSubmitAction: (seatId: string, action: TurnAction) => void;
  onFocusSpecies3D: (speciesId: string) => void;
  onOverview3D: () => void;
  onTakeoverDisconnected: (seatId: string) => void;
  onHudInsetChange: (bottomPx: number, rightPx: number) => void;
  onExit: () => void;
}

/**
 * Food Fight's match HUD over the living habitat:
 * - the top bar: the scores, the round, the view key and quick settings, and the turn recap (the live spotlight while
 *   a turn plays, then the last turn's ticker and its report);
 * - the habitat, framed in the room the HUD leaves (`engine.setViewInset`), with the web view over it on demand;
 * - the dock: the hand, the selected move's preview, the powers, the board's species, the turn log and a species'
 *   panel. An upright phone shows it along the bottom; a landscape screen (a phone held sideways, a tablet, a
 *   computer) as a rail on the right. A computer shows the whole HUD magnified (`useHudZoom`), so it reads like the
 *   phone's from a desk away.
 */
export function FoodFightOverlay({
  state,
  role,
  roomCode,
  controllableSeatIds,
  lockedSeatIds,
  secondsLeft,
  soundOn,
  pace,
  recapPending,
  inspectedSpeciesId,
  onInspectSpecies,
  onPaceChange,
  onPlayBeat,
  onRecapDone,
  onToggleSound,
  onComputePreview,
  onSubmitAction,
  onFocusSpecies3D,
  onOverview3D,
  onTakeoverDisconnected,
  onHudInsetChange,
  onExit,
}: FoodFightOverlayProps) {
  const { wide, landscape } = useLayout();
  const { zoom, height: viewH } = useHudZoom();
  // A landscape screen (a phone held sideways, a tablet, a computer) keeps the dock as a rail on the right, under the
  // top bar, so the habitat has the screen's full height; an upright phone keeps it along the bottom.
  const rail = landscape || wide;
  const [viewMode, setViewMode] = useState<ViewMode>('cinema3d');
  const [dockMode, setDockMode] = useState<DockMode>('hand');
  const [gridView, setGridView] = useState(false);
  const [powersView, setPowersView] = useState(false);
  const [gearOpen, setGearOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [trayFilter, setTrayFilter] = useState<TrayFilter>('all');
  const [hoverSpeciesId, setHoverSpeciesId] = useState<string | null>(null);
  const [recapFocusId, setRecapFocusId] = useState<string | null>(null);
  const [selectedAction, setSelectedAction] = useState<TurnAction | null>(null);
  const [surgeArmed, setSurgeArmed] = useState(false);
  const [targetingPower, setTargetingPower] = useState<'adapt' | 'keystone' | null>(null);
  const [replaySignal, setReplaySignal] = useState(0);
  const [handoffAckSeat, setHandoffAckSeat] = useState<string | null>(null);

  const dockRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  // the room the HUD takes, so the board and the side rail fit around it
  const [header, setHeader] = useState({ h: 82, bottom: 82 });
  const [dockSize, setDockSize] = useState({ w: 0, h: 0 });
  // under the HUD, over the habitat: where the Wild Card's glow plays
  const [fxHost, setFxHost] = useState<HTMLDivElement | null>(null);

  const activeSeat: PlayerSeat | undefined = useMemo(() => {
    if (state.config.turnMode === 'alternating') {
      return state.seats[state.activeSeatIndex] ?? state.seats[0];
    }
    const unlockedMine = state.seats.find(
      (s) => controllableSeatIds.includes(s.id) && !s.lockedAction && !lockedSeatIds.includes(s.id),
    );
    return unlockedMine ?? state.seats.find((s) => controllableSeatIds.includes(s.id)) ?? state.seats[0];
  }, [state.config.turnMode, state.seats, state.activeSeatIndex, controllableSeatIds, lockedSeatIds]);

  const isMyTurn = useMemo(() => {
    if (state.phase !== 'playing' || !activeSeat) return false;
    if (!controllableSeatIds.includes(activeSeat.id)) return false;
    if (state.config.turnMode === 'simultaneous') {
      return !activeSeat.lockedAction && !lockedSeatIds.includes(activeSeat.id);
    }
    return true;
  }, [state.phase, activeSeat, controllableSeatIds, state.config.turnMode, lockedSeatIds]);

  const canActNow = isMyTurn && !recapPending;

  const localHumanCount = state.seats.filter((s) => s.control === 'local').length;
  const needsSecretHandoff =
    !recapPending &&
    role !== 'client' &&
    state.config.turnMode === 'simultaneous' &&
    localHumanCount >= 2 &&
    isMyTurn &&
    activeSeat &&
    handoffAckSeat !== `${state.turnIndex}:${activeSeat.id}`;

  // Feed exact dock dimensions into Engine.setViewInset so the 3D habitat centers in the open window!
  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      setDockSize({ w: Math.round(r.width), h: Math.round(r.height) });
      if (rail) {
        onHudInsetChange(0, Math.round(r.width));
      } else {
        onHudInsetChange(Math.round(r.height), 0);
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rail, onHudInsetChange]);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      setHeader({ h: Math.round(r.height), bottom: Math.round(r.bottom) });
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setSelectedAction(null);
    setSurgeArmed(false);
    setTargetingPower(null);
    setPowersView(false);
  }, [state.turnIndex, activeSeat?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (targetingPower || selectedAction || inspectedSpeciesId || powersView || gearOpen || tipsOpen || reportOpen) {
          setTargetingPower(null);
          setSelectedAction(null);
          onInspectSpecies(null);
          setPowersView(false);
          setGearOpen(false);
          setTipsOpen(false);
          setReportOpen(false);
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'v') {
        setViewMode((cur) =>
          wide
            ? cur === 'cinema3d'
              ? 'hybrid'
              : cur === 'hybrid'
                ? 'board2d'
                : 'cinema3d'
            : cur === 'cinema3d'
              ? 'board2d'
              : 'cinema3d',
        );
        uiSound('tab');
      } else if (k === 'l') {
        onInspectSpecies(null);
        setDockMode((cur) => (cur === 'log' ? 'hand' : 'log'));
        uiSound('tab');
      } else if (k === 'w' && canActNow) {
        onInspectSpecies(null);
        setDockMode('hand');
        setSelectedAction({ kind: 'wildcard' });
        uiSound('tick');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [targetingPower, selectedAction, inspectedSpeciesId, powersView, gearOpen, tipsOpen, reportOpen, onInspectSpecies, canActNow, wide]);

  // a move is previewed once it is picked (a tap, a click or the keyboard), on every screen alike; hovering a card
  // only lights up its links on the web
  const preview: ActionPreview | null = useMemo(() => {
    if (!selectedAction || !activeSeat) return null;
    return onComputePreview(activeSeat.id, selectedAction);
  }, [selectedAction, activeSeat, onComputePreview]);

  const focusSpeciesId =
    inspectedSpeciesId ??
    hoverSpeciesId ??
    recapFocusId ??
    (selectedAction?.kind === 'card'
      ? selectedAction.speciesId
      : selectedAction?.kind === 'power'
        ? selectedAction.targetSpeciesId
        : null);

  const trophicLinks = useMemo(() => {
    if (!focusSpeciesId) return { predatorIds: [], preyIds: [] };
    return getRelatedTrophicIds(state, focusSpeciesId);
  }, [state, focusSpeciesId]);

  const commitTurnAction = (act: TurnAction) => {
    if (!canActNow || !activeSeat) return;
    if (act.kind === 'card' && !isVirtualSpecies(act.speciesId)) {
      const d = getFoodFightDef(act.speciesId);
      if (d) discover(d.id, d.name, d.emoji);
    }
    uiSound('place');
    haptic(12);
    onSubmitAction(activeSeat.id, act);
    setSelectedAction(null);
    setSurgeArmed(false);
    setTargetingPower(null);
    setPowersView(false);
    onInspectSpecies(null);
  };

  const inspectedSpecies = inspectedSpeciesId ? state.board[inspectedSpeciesId] ?? null : null;
  const activeSpeciesCount = Object.values(state.board).filter((s) => s.pop > 0).length;
  const remainingPowers = activeSeat
    ? activeSeat.powersLeft.adapt + activeSeat.powersLeft.surge + activeSeat.powersLeft.keystone
    : 0;

  const justPlayed = useMemo(() => {
    if (state.turnIndex <= 0 || !state.lastEvents.length) return { speciesId: null as string | null, wildcard: false };
    const lead = state.lastEvents.find(
      (e) => e.kind === 'wildcard' || e.kind === 'introduce' || e.kind === 'boost' || e.kind === 'power',
    );
    return {
      speciesId: lead?.speciesId ?? null,
      wildcard: lead?.kind === 'wildcard',
    };
  }, [state.turnIndex, state.lastEvents]);

  const waitingText = useMemo(() => {
    if (state.phase !== 'playing' || recapPending) return null;
    if (state.config.turnMode === 'simultaneous') {
      return isMyTurn ? null : 'Waiting for players…';
    }
    if (!activeSeat) return null;
    if (activeSeat.control === 'ai') return `${activeSeat.name} choosing…`;
    if (!controllableSeatIds.includes(activeSeat.id)) return `Waiting for ${activeSeat.name}…`;
    return null;
  }, [state.phase, state.config.turnMode, recapPending, isMyTurn, activeSeat, controllableSeatIds]);

  const liveAnnouncement = useMemo(() => {
    const eventText = state.lastEvents.slice(0, 2).map((e) => e.message).join(' ');
    const scoreText = state.seats.map((s) => `${s.name} ${s.score}`).join(', ');
    const turnOwner =
      state.phase === 'finished'
        ? 'Match finished.'
        : state.config.turnMode === 'simultaneous'
          ? `Round ${state.round} secret selection.`
          : `Round ${state.round}, ${activeSeat?.name ?? ''} turn.`;
    return `${turnOwner} ${eventText} Scores: ${scoreText}.`;
  }, [state.phase, state.round, state.config.turnMode, state.lastEvents, state.seats, activeSeat?.name]);

  // the selected move's preview: above the cards in the bottom dock, under them in the rail, so the cards stay put
  // and a second tap on the selected card plays it
  const previewBar = preview && selectedAction && canActNow && !inspectedSpecies && dockMode === 'hand' && (
    <HudMovePreview
      state={state}
      preview={preview}
      rail={rail}
      onCancel={() => setSelectedAction(null)}
      onPlay={() => commitTurnAction(selectedAction)}
    />
  );

  // The turn report floats under the top bar, clear of the rail and the dock, and scrolls its feed to fit. It sits in
  // the zoomed header, so its lengths are in the header's magnified pixels.
  const reportStyle: CSSProperties = {
    right: (8 + (rail ? dockSize.w : 0)) / zoom,
    maxHeight: Math.max(150, viewH - header.bottom - (rail ? 0 : dockSize.h) - 14) / zoom,
  };

  if (state.phase === 'finished' && !recapPending) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between overflow-hidden">
      <div ref={setFxHost} aria-hidden="true" className="pointer-events-none absolute inset-0" />
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* ================ ZONE 1: UNIFIED TOP HUD CONSOLE ================ */}
      <header ref={headerRef} className="dd-ff-hud pointer-events-auto relative z-30 shrink-0 pt-[max(env(safe-area-inset-top),4px)] text-white">
        <div style={zoomStyle(zoom)}>
          {/* Tier A: Scoreboard + Visor + Settings Key */}
          <div className="flex min-h-[44px] items-center gap-1.5 px-2 py-1 sm:px-3">
            <button
              type="button"
              aria-label="Exit Food Fight"
              onClick={onExit}
              className="dd-ff-focus grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20"
            >
              <ArrowLeft size={17} aria-hidden="true" />
            </button>

            {/* Player Score Capsules */}
            <div className="dd-scroll-x flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {state.seats.map((seat, idx) => {
                const def = getFoodFightDef(seat.totemId);
                const th = SEAT_THEMES[idx] ?? SEAT_THEMES[0];
                const isActiveTurn =
                  state.phase === 'playing' &&
                  (state.config.turnMode === 'alternating'
                    ? state.activeSeatIndex === idx
                    : !seat.lockedAction && !lockedSeatIds.includes(seat.id));
                const lockedIn =
                  state.config.turnMode === 'simultaneous' && (!!seat.lockedAction || lockedSeatIds.includes(seat.id));

                return (
                  <div key={seat.id} className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`${seat.name}: ${def?.name ?? ''} population ${seat.population}, score ${seat.score}`}
                      onClick={() => {
                        if (state.board[seat.totemId]) {
                          onInspectSpecies(seat.totemId);
                          onFocusSpecies3D(seat.totemId);
                        }
                      }}
                      className={clsx(
                        'dd-ff-focus flex h-8 shrink-0 items-center gap-1 rounded-xl px-2 font-display text-xs font-bold transition',
                        isActiveTurn ? 'bg-white text-ink shadow ring-2 ring-amber-300' : 'bg-white/10 text-white hover:bg-white/15',
                      )}
                    >
                      {wide ? (
                        <AssetThumb id={seat.totemId} emoji={def?.emoji ?? '🐾'} size={22} />
                      ) : (
                        <span aria-hidden="true">{def?.emoji ?? th.badgeEmoji}</span>
                      )}
                      {/* (phones name only the seat whose turn it is, so every score stays in view) */}
                      {(wide || isActiveTurn) && <span className="max-w-[72px] truncate whitespace-nowrap sm:max-w-[160px]">{seat.name}</span>}
                      {seat.control === 'ai' && wide && <Bot size={11} aria-hidden="true" className="opacity-70" />}
                      {lockedIn && <span className="rounded bg-emerald-700 px-1 text-[9px] text-white">✓</span>}
                      {wide && (
                        <span className={clsx('text-[11px] tabular-nums', isActiveTurn ? 'text-[#4a4035]' : 'text-white/80')}>
                          ×{seat.population}
                        </span>
                      )}
                      <span
                        className="rounded-md px-1.5 py-px text-[11px] font-bold text-white tabular-nums"
                        style={{ backgroundColor: seat.color }}
                      >
                        {seat.score}
                      </span>
                    </button>
                    {role === 'host' && seat.control === 'remote' && !seat.connected && (
                      <button
                        type="button"
                        aria-label={`Assign bot to disconnected player ${seat.name}`}
                        onClick={() => onTakeoverDisconnected(seat.id)}
                        className="dd-ff-focus h-7 rounded-lg bg-amber-300 px-1.5 font-display text-[10px] font-bold text-ink"
                      >
                        Bot
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Round + Clock + Room Pill */}
            <span className="shrink-0 rounded-xl bg-white/10 px-2 py-1 font-display text-[11px] font-bold tabular-nums text-amber-200 ring-1 ring-white/10">
              R{state.round}/{state.config.maxRounds}
              {secondsLeft !== null ? ` · ${secondsLeft}s` : ''}
              {roomCode && wide ? ` · ${roomCode}` : ''}
            </span>

            {/* 3D / 2D Web Visor Key */}
            <button
              type="button"
              aria-pressed={viewMode !== 'cinema3d'}
              aria-label="Toggle 2D food web visor over 3D habitat (V)"
              onClick={() => {
                setViewMode((cur) =>
                  wide
                    ? cur === 'cinema3d'
                      ? 'hybrid'
                      : cur === 'hybrid'
                        ? 'board2d'
                        : 'cinema3d'
                    : cur === 'cinema3d'
                      ? 'board2d'
                      : 'cinema3d',
                );
                uiSound('tab');
              }}
              className={clsx(
                'dd-ff-focus flex h-8 shrink-0 items-center gap-1 rounded-xl px-2 font-display text-[11px] font-bold transition',
                viewMode !== 'cinema3d' ? 'bg-amber-300 text-ink shadow' : 'bg-white/10 text-white hover:bg-white/20',
              )}
            >
              {viewMode === 'cinema3d' ? <Network size={14} aria-hidden="true" /> : <Box size={14} aria-hidden="true" />}
              <span className="hidden sm:inline">{viewMode === 'cinema3d' ? 'Visor' : viewMode === 'hybrid' ? 'Hybrid' : '3D'}</span>
            </button>

            {/* Inline HUD Gear Toggle */}
            <button
              type="button"
              aria-expanded={gearOpen}
              aria-label="Toggle HUD quick settings"
              onClick={() => {
                uiSound('tick');
                setGearOpen((v) => !v);
              }}
              className={clsx(
                'dd-ff-focus grid h-8 w-8 shrink-0 place-items-center rounded-xl transition',
                gearOpen ? 'bg-amber-300 text-ink shadow' : 'bg-white/10 text-white hover:bg-white/20',
              )}
            >
              <Settings2 size={16} aria-hidden="true" />
            </button>
          </div>

          {/* Inline 1-Row Gear Utility Strip */}
          {gearOpen && (
            <div className="dd-scroll-x flex items-center justify-between gap-1.5 overflow-x-auto border-t border-white/10 bg-black/35 px-2.5 py-1.5">
              <div role="group" aria-label="Recap speed" className="flex shrink-0 rounded-xl bg-white/10 p-0.5 font-display text-[11px] font-bold">
                {(['step', 'normal', 'fast'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={pace === p}
                    onClick={() => onPaceChange(p)}
                    className={clsx(
                      'dd-ff-focus h-7 rounded-lg px-2 transition',
                      pace === p ? 'bg-amber-300 text-ink' : 'text-white/90 hover:bg-white/10',
                    )}
                  >
                    {PACE_LABELS[p].emoji} {PACE_LABELS[p].label}
                  </button>
                ))}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {roomCode && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 font-display text-[11px] font-bold text-amber-200">
                    <Wifi size={12} aria-hidden="true" /> {roomCode}
                  </span>
                )}
                <button
                  type="button"
                  onClick={onToggleSound}
                  className="dd-ff-focus flex h-7 items-center gap-1 rounded-lg bg-white/10 px-2 font-display text-[11px] font-bold text-white hover:bg-white/20"
                >
                  {soundOn ? <Volume2 size={13} aria-hidden="true" /> : <VolumeX size={13} aria-hidden="true" />}
                  <span>{soundOn ? 'SFX' : 'Muted'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOverview3D();
                    setGearOpen(false);
                  }}
                  className="dd-ff-focus flex h-7 items-center gap-1 rounded-lg bg-white/10 px-2 font-display text-[11px] font-bold text-white hover:bg-white/20"
                >
                  <Maximize2 size={13} aria-hidden="true" /> Cam
                </button>
                <button
                  type="button"
                  aria-pressed={tipsOpen}
                  onClick={() => {
                    setTipsOpen((v) => !v);
                    setGearOpen(false);
                  }}
                  className={clsx(
                    'dd-ff-focus flex h-7 items-center gap-1 rounded-lg px-2 font-display text-[11px] font-bold',
                    tipsOpen ? 'bg-amber-300 text-ink' : 'bg-white/10 text-white hover:bg-white/20',
                  )}
                >
                  <HelpCircle size={13} aria-hidden="true" /> Guide
                </button>
              </div>
            </div>
          )}

          {/* Tier B: Live Round Spotlight & Persistent Last-Turn Digest */}
          <TurnRecap
            state={state}
            pace={pace}
            recapPending={recapPending}
            replaySignal={replaySignal}
            waitingText={waitingText}
            fxHost={fxHost}
            reportOpen={reportOpen}
            reportStyle={reportStyle}
            onReportOpenChange={setReportOpen}
            onPaceChange={onPaceChange}
            onBeat={onPlayBeat}
            onFocusSpecies={setRecapFocusId}
            onDone={onRecapDone}
            onOpenLog={() => {
              onInspectSpecies(null);
              setDockMode('log');
            }}
          />
        </div>
      </header>

      {/* ================ ZONE 2: TRANSLUCENT 2D VISOR & INLINE HUD GUIDE ================ */}
      <TrophicArenaBoard
        state={state}
        wide={wide}
        viewMode={viewMode}
        insets={{ top: header.h, bottom: rail ? 0 : dockSize.h, right: rail ? dockSize.w : 0 }}
        focusSpeciesId={focusSpeciesId}
        highlightPredatorIds={trophicLinks.predatorIds}
        highlightPreyIds={trophicLinks.preyIds}
        targetingPower={targetingPower}
        onHoverSpecies={setHoverSpeciesId}
        onSelectNode={(speciesId) => {
          if (targetingPower && canActNow) {
            // a species the power cannot go on is ignored, so a stray tap does not spend the turn
            if (canTargetPower(state, targetingPower, speciesId)) commitTurnAction({ kind: 'power', power: targetingPower, targetSpeciesId: speciesId });
            return;
          }
          onInspectSpecies(inspectedSpeciesId === speciesId ? null : speciesId);
          onFocusSpecies3D(speciesId);
        }}
      />

      {tipsOpen && (
        // the guide sits in the room the HUD leaves, left of the rail
        <div className="pointer-events-none my-auto flex justify-center px-3" style={rail ? { paddingRight: dockSize.w + 12 } : undefined}>
          <div className="pointer-events-auto w-full max-w-md" style={zoomStyle(zoom)}>
            <div className="dd-ff-hud rounded-3xl p-4 text-xs text-white">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-amber-300">📖 How Food Fight Works</span>
                <button
                  type="button"
                  aria-label="Close guide"
                  onClick={() => setTipsOpen(false)}
                  className="dd-ff-focus grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-white"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              <ul className="mt-2 space-y-1.5 leading-relaxed text-white/95">
                <li>🌱 <strong>Feed First:</strong> Totem animals start off-board. Play Plants &amp; Grazers first so your Totem has food when introduced!</li>
                <li>🃏 <strong>Tap Twice to Play:</strong> First tap previews every population &amp; score change; tap <strong>Play</strong> (or tap the card again) to commit.</li>
                <li>👆 <strong>Direct 3D Inspect:</strong> Tap any 3D plant or animal in the habitat to inspect its full food supply, predators, and boost/shield options.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ================ ZONE 3: UNIFIED TACTICAL HUD DOCK ================ */}
      <section
        ref={dockRef}
        aria-label="Tactical command HUD"
        className={clsx(
          'dd-ff-hud pointer-events-auto z-30 flex flex-col text-white',
          rail
            ? 'fixed bottom-0 right-0 rounded-tl-3xl pb-[max(env(safe-area-inset-bottom),6px)] pr-[env(safe-area-inset-right)]'
            : 'relative mx-auto w-full max-w-[1360px] rounded-t-[24px] pb-[max(env(safe-area-inset-bottom),6px)] sm:mb-2 sm:w-[min(98vw,1280px)] sm:rounded-[24px]',
        )}
        // the rail starts below the top HUD, however tall the recap makes it, and widens with the zoom
        style={rail ? { top: header.bottom, width: RAIL_W * zoom } : undefined}
      >
        <div className="flex min-h-0 flex-1 flex-col" style={zoomStyle(zoom)}>
          {/* dock tabs and the hand's filters, on one 36px row (it fits phones from 360px wide) */}
          <div className="flex h-9 shrink-0 items-center justify-between gap-1 border-b border-white/10 px-2">
            <div className="flex shrink-0 items-center gap-1">
              {([
                ['hand', '🃏', 'Cards'],
                ['web', '🕸️', String(activeSpeciesCount)],
                ['log', '📜', String(state.turnLog.length)],
              ] as const).map(([id, icon, countOrText]) => {
                const active = !inspectedSpecies && dockMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    aria-label={id === 'hand' ? 'Cards hand' : id === 'web' ? `Active food web (${activeSpeciesCount})` : `Round history (${state.turnLog.length})`}
                    onClick={() => {
                      onInspectSpecies(null);
                      setPowersView(false);
                      setDockMode(id);
                      uiSound('tab');
                    }}
                    className={clsx(
                      'dd-ff-focus flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 font-display text-[11px] font-bold transition',
                      active ? 'bg-amber-300 text-ink shadow' : 'bg-white/10 text-white/90 hover:bg-white/20',
                    )}
                  >
                    <span aria-hidden="true">{icon}</span>
                    <span>{id === 'hand' ? countOrText : <span className="tabular-nums">{countOrText}</span>}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex min-w-0 items-center gap-1">
              {!inspectedSpecies && dockMode === 'hand' && !powersView ? (
                <>
                  <div className="flex items-center rounded-lg bg-black/25 p-0.5" role="group" aria-label="Filter cards by role">
                    {([
                      ['all', 'All', 'All cards'],
                      ['plants', '🌱', 'Plants & decomposers'],
                      ['prey', '🐇', 'Grazers'],
                      ['hunters', '🦁', 'Predators'],
                    ] as const).map(([id, shortText, fullName]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={trayFilter === id}
                        aria-label={fullName}
                        onClick={() => {
                          setTrayFilter(id);
                          uiSound('tick');
                        }}
                        className={clsx(
                          'dd-ff-focus h-6 rounded-md px-1.5 font-display text-[10.5px] font-bold transition',
                          trayFilter === id ? 'bg-white text-ink shadow-sm' : 'text-white/85 hover:bg-white/10',
                        )}
                      >
                        {shortText}
                      </button>
                    ))}
                  </div>

                  {!rail && (
                    <button
                      type="button"
                      aria-pressed={gridView}
                      aria-label={gridView ? 'Switch to horizontal card strip' : 'Show all cards in 2-column grid'}
                      onClick={() => {
                        uiSound('tick');
                        setGridView((v) => !v);
                      }}
                      className={clsx(
                        'dd-ff-focus grid h-7 w-7 shrink-0 place-items-center rounded-lg transition sm:w-auto sm:flex sm:gap-1 sm:px-2 sm:font-display sm:text-[10.5px] sm:font-bold',
                        gridView ? 'bg-amber-300 text-ink' : 'bg-white/10 text-white/90 hover:bg-white/20',
                      )}
                    >
                      {gridView ? <Rows3 size={14} aria-hidden="true" /> : <LayoutGrid size={14} aria-hidden="true" />}
                      <span className="hidden sm:inline">{gridView ? 'Strip' : 'Grid'}</span>
                    </button>
                  )}

                  {state.config.ruleset === 'expanded' && activeSeat && remainingPowers > 0 && (
                    <button
                      type="button"
                      disabled={!canActNow}
                      aria-pressed={powersView || surgeArmed || !!targetingPower}
                      aria-label={`Ranger powers (${remainingPowers} left)`}
                      onClick={() => {
                        uiSound('tick');
                        setPowersView((v) => !v);
                      }}
                      className={clsx(
                        'dd-ff-focus flex h-7 shrink-0 items-center gap-0.5 rounded-lg px-1.5 font-display text-[10.5px] font-bold tabular-nums disabled:opacity-40 sm:px-2',
                        surgeArmed || targetingPower
                          ? 'bg-amber-300 text-ink'
                          : 'bg-sky-900/85 text-sky-100 ring-1 ring-sky-400/35',
                      )}
                    >
                      <Zap size={12} aria-hidden="true" />
                      <span>{remainingPowers}</span>
                    </button>
                  )}
                </>
              ) : (
                activeSeat && (
                  <span
                    className="flex h-6.5 shrink-0 items-center gap-1 rounded-lg px-2 font-display text-[10.5px] font-bold text-white"
                    style={{ backgroundColor: canActNow ? activeSeat.color : 'rgba(255,255,255,0.14)' }}
                  >
                    <span>{recapPending ? '🎬' : canActNow ? '👉' : '⏳'}</span>
                    <span>{recapPending ? 'Resolving' : activeSeat.name}</span>
                  </span>
                )
              )}
            </div>
          </div>

          {!rail && previewBar}

          {/* DOCK MAIN CONSOLE: in the rail, whichever panel is open fills the rail's height and scrolls inside it */}
          <div className={clsx(rail ? 'min-h-0 flex-1 *:h-full *:max-h-full' : 'min-h-[124px]')}>
            {inspectedSpecies ? (
              <HudTargetStrip
                species={inspectedSpecies}
                state={state}
                canActNow={canActNow}
                activeSeatPowers={activeSeat?.powersLeft ?? null}
                surgeArmed={surgeArmed}
                onBoost={commitTurnAction}
                onPower={(power, targetId) => commitTurnAction({ kind: 'power', power, targetSpeciesId: targetId })}
                onFocus3D={onFocusSpecies3D}
                onClose={() => onInspectSpecies(null)}
              />
            ) : dockMode === 'hand' && powersView && activeSeat ? (
              <HudPowersStrip
                state={state}
                activeSeat={activeSeat}
                surgeArmed={surgeArmed}
                targetingPower={targetingPower}
                onToggleSurge={() => {
                  setTargetingPower(null);
                  setSurgeArmed((v) => !v);
                }}
                onTogglePowerTarget={(p) => {
                  setSurgeArmed(false);
                  setTargetingPower(p);
                }}
                onCommitPower={(power, targetId) => commitTurnAction({ kind: 'power', power, targetSpeciesId: targetId })}
                onBack={() => setPowersView(false)}
              />
            ) : dockMode === 'hand' ? (
              <HudHandStrip
                state={state}
                canActNow={canActNow}
                verticalGrid={rail}
                gridView={gridView}
                trayFilter={trayFilter}
                selectedAction={selectedAction}
                onSelectAction={setSelectedAction}
                surgeArmed={surgeArmed}
                preyRelIds={trophicLinks.preyIds}
                predRelIds={trophicLinks.predatorIds}
                justPlayed={justPlayed}
                onHoverSpecies={setHoverSpeciesId}
                onCommitAction={commitTurnAction}
              />
            ) : dockMode === 'web' ? (
              <HudWebStrip
                state={state}
                focusSpeciesId={focusSpeciesId}
                preyRelIds={trophicLinks.preyIds}
                predRelIds={trophicLinks.predatorIds}
                onHoverSpecies={setHoverSpeciesId}
                onSelectSpecies={(id) => {
                  onInspectSpecies(id);
                  onFocusSpecies3D(id);
                }}
              />
            ) : (
              <HudLogStrip
                state={state}
                pace={pace}
                onPaceChange={onPaceChange}
                onReplayLast={() => setReplaySignal((n) => n + 1)}
              />
            )}
          </div>

          {rail && previewBar}
        </div>
      </section>

      {/* Secret Simultaneous Pass-and-Play Privacy Shield */}
      {needsSecretHandoff && activeSeat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ff-handoff-title"
          className="pointer-events-auto fixed inset-0 z-50 grid place-items-center bg-[#121c16]/95 p-4 text-center text-white"
        >
          <div className="dd-ff-hud max-w-xs space-y-3 rounded-3xl p-5" style={zoomStyle(zoom)}>
            <div className="font-display text-xs font-bold uppercase tracking-widest text-amber-300">
              Secret Simultaneous Pick
            </div>
            <h2 id="ff-handoff-title" className="font-display text-xl font-bold">
              Pass to {activeSeat.name}
            </h2>
            <p className="text-xs text-white/85">
              Other players look away while {activeSeat.name} locks in their secret move for Round {state.round}.
            </p>
            <Btn
              autoFocus
              variant="go"
              size="md"
              className="w-full"
              onClick={() => setHandoffAckSeat(`${state.turnIndex}:${activeSeat.id}`)}
            >
              I’m {activeSeat.name} — Show Hand
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}
