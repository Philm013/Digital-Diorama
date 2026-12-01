import { clsx } from 'clsx';
import { ChevronDown, ChevronRight, Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { getFoodFightDef } from '../../foodfight/deck';
import { beatDurationMs, buildRecapBeats, PACE_LABELS, pickChainEvents, type RecapBeat } from '../../foodfight/pacing';
import {
  SEAT_THEMES,
  type FoodFightState,
  type ScoreDeltaSummary,
  type TurnEvent,
  type TurnLogEntry,
  type TurnPace,
} from '../../foodfight/types';
import { WILDCARDS } from '../../foodfight/wildcards';
import { isTypingTarget } from '../hooks';
import { ChangeBadge, CornerBadge, DeltaStrip, signed, SpeciesPortrait, SpeciesTile, speciesName } from './HudTokens';

const PACES: TurnPace[] = ['step', 'normal', 'fast'];

const REPORT_ID = 'ff-turn-report';

/** the food web's reactions: the recap's badge for each, and the disc its icon sits on in the ticker and report */
const CHAIN_STYLE: Partial<
  Record<TurnEvent['kind'], { icon: string; badgeLabel: string; badgeClass: string; disc: string }>
> = {
  eat: {
    icon: '🍽️',
    badgeLabel: 'PREDATION',
    badgeClass: 'bg-rose-900 text-rose-100 ring-1 ring-rose-400/40',
    disc: '#9f1239',
  },
  starve: {
    icon: '🥀',
    badgeLabel: 'STARVING',
    badgeClass: 'bg-amber-900 text-amber-100 ring-1 ring-amber-400/40',
    disc: '#92400e',
  },
  boom: {
    icon: '💚',
    badgeLabel: 'THRIVING',
    badgeClass: 'bg-emerald-900 text-emerald-100 ring-1 ring-emerald-400/40',
    disc: '#047857',
  },
  extinct: {
    icon: '💀',
    badgeLabel: 'EXTINCT',
    badgeClass: 'bg-slate-800 text-slate-100 ring-1 ring-slate-400/40',
    disc: '#334155',
  },
  recycle: {
    icon: '♻️',
    badgeLabel: 'NUTRIENTS',
    badgeClass: 'bg-amber-900 text-amber-100 ring-1 ring-amber-400/40',
    disc: '#78350f',
  },
  symbiosis: {
    icon: '🤝',
    badgeLabel: 'SYMBIOSIS',
    badgeClass: 'bg-teal-900 text-teal-100 ring-1 ring-teal-400/40',
    disc: '#115e59',
  },
};

function seatInfo(state: FoodFightState, seatId?: string) {
  const idx = state.seats.findIndex((s) => s.id === seatId);
  const seat = idx >= 0 ? state.seats[idx] : undefined;
  const theme = SEAT_THEMES.find((t) => t.id === seatId) ?? SEAT_THEMES[Math.max(0, idx)];
  return { seat, badge: theme?.badgeEmoji ?? '⭐' };
}

const isMove = (ev: TurnEvent) => ev.kind === 'introduce' || ev.kind === 'boost' || ev.kind === 'power' || ev.kind === 'wildcard';

/** an engine message without its leading emoji, which the ticker and report show as the event's tile instead */
function plainMessage(message: string): string {
  return message.replace(/^(?:\p{Extended_Pictographic}|\uFE0F|\u200D)+\s*/u, '');
}

/** an event as one short line, the way a game's kill feed reads: who did what to whom */
function feedText(state: FoodFightState, ev: TurnEvent): string {
  const who = seatInfo(state, ev.seatId).seat?.name ?? 'A player';
  const sp = speciesName(ev.speciesId);
  switch (ev.kind) {
    case 'introduce':
      return `${who} introduced ${sp}`;
    case 'boost':
      return ev.speciesId ? `${who} boosted ${sp}` : plainMessage(ev.message);
    case 'power':
      return ev.power === 'keystone' ? `${who} crowned ${sp} keystone` : `${who} shielded ${sp}`;
    case 'eat':
      return `${sp} hunted ${speciesName(ev.preyId)}`;
    case 'starve':
      return `${sp} is starving`;
    case 'boom':
      return `${sp} is thriving`;
    case 'extinct':
      return `${sp} went extinct`;
    case 'recycle':
      return `${sp} recycled ${signed(ev.delta ?? 0)} soil nutrients`;
    case 'symbiosis':
      return `Symbiosis helps ${sp}`;
    default:
      return plainMessage(ev.message);
  }
}

/** the population change an event's line shows (a decomposer's delta counts nutrients, so it is in the words) */
function eventChange(ev: TurnEvent): number | null {
  if (!ev.delta || ev.kind === 'recycle') return null;
  return ev.delta;
}

/**
 * An event's tile: the species it changed (the prey, for a hunt), framed in the mover's colour for a move, with the
 * mover's badge (or the power) or the reaction's icon on its corner. A Wild Card shows its own emoji.
 */
function EventTile({ state, ev, size }: { state: FoodFightState; ev: TurnEvent; size: number }) {
  const { seat, badge } = seatInfo(state, ev.seatId);
  const small = size < 26;
  if (ev.kind === 'wildcard') {
    const wild = WILDCARDS.find((w) => w.id === ev.wildcardId);
    return (
      <span
        aria-hidden="true"
        className="relative grid shrink-0 place-items-center rounded-lg bg-gradient-to-b from-[#c2410c] to-[#9a3412] leading-none"
        style={{ width: size, height: size, fontSize: Math.round(size * 0.55), boxShadow: `0 0 0 2px ${seat?.color ?? '#fcd34d'}` }}
      >
        {wild?.emoji ?? '🎲'}
        {seat && (
          <span className={clsx('absolute', small ? '-bottom-1 -right-1' : '-bottom-1.5 -right-1.5')}>
            <CornerBadge bg={seat.color} small={small}>{badge}</CornerBadge>
          </span>
        )}
      </span>
    );
  }
  const id = ev.kind === 'eat' ? ev.preyId : ev.speciesId;
  if (!id) {
    return (
      <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-lg bg-white/10 text-xs" style={{ width: size, height: size }}>
        {badge}
      </span>
    );
  }
  const move = isMove(ev);
  const chain = CHAIN_STYLE[ev.kind];
  const corner = move
    ? seat && (
        <CornerBadge bg={seat.color} small={small}>
          {ev.kind === 'power' ? (ev.power === 'keystone' ? '🌟' : '🛡️') : badge}
        </CornerBadge>
      )
    : chain && <CornerBadge bg={chain.disc} small={small}>{chain.icon}</CornerBadge>;
  return <SpeciesTile id={id} size={size} ring={move ? seat?.color : undefined} faded={ev.kind === 'extinct'} corner={corner} />;
}

/** a seat's score change in its colour: its badge and the change (with its name on wider screens) */
function ScoreShift({ d }: { d: ScoreDeltaSummary }) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-0.5 font-display text-[10.5px] font-bold text-white tabular-nums"
      style={{ backgroundColor: d.color }}
    >
      <span aria-hidden="true">{d.badgeEmoji}</span>
      <span className="hidden sm:inline">{d.name}</span>
      <span>{signed(d.to - d.from)} pts</span>
    </span>
  );
}

/**
 * The last turn in full, dropped down from the ticker over the habitat: a header with the scores it changed, every
 * move and reaction as a feed line (the tile, a short line, the change), and the population changes as one line of
 * tokens. It floats, so opening it never pushes the HUD around; its header and tokens stay put and the feed scrolls
 * when `style.maxHeight` leaves it little room.
 */
function TurnReport({
  state,
  entry,
  style,
  onClose,
  onOpenLog,
}: {
  state: FoodFightState;
  entry: TurnLogEntry;
  style?: CSSProperties;
  onClose: () => void;
  onOpenLog: () => void;
}) {
  const events = [...entry.actionEvents, ...entry.chainEvents];
  const shifts = entry.scoreDeltas.filter((d) => d.to !== d.from);
  return (
    <section
      id={REPORT_ID}
      aria-label={`Round ${entry.round}, turn ${entry.turnIndex} in detail`}
      className="dd-ff-pop pointer-events-auto absolute left-2 top-full z-10 mt-1.5 ml-auto flex max-w-[560px] flex-col overflow-hidden rounded-2xl bg-gradient-to-b from-[#17261d] to-[#0f1813] text-white shadow-2xl ring-1 ring-white/15"
      style={style}
    >
      <div className="flex shrink-0 items-center gap-1.5 border-b border-white/10 bg-black/30 py-1 pl-2.5 pr-1">
        <h2 className="shrink-0 font-display text-[11px] font-bold uppercase tracking-wider text-amber-300">
          Round {entry.round} · Turn {entry.turnIndex}
        </h2>
        <div className="dd-scroll-x flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {shifts.map((d) => (
            <ScoreShift key={d.seatId} d={d} />
          ))}
        </div>
        <button
          type="button"
          onClick={onOpenLog}
          aria-label={`Show all ${state.turnLog.length} turns`}
          className="dd-ff-focus flex h-7 shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2 font-display text-[11px] font-bold text-amber-200 hover:bg-white/20"
        >
          <span aria-hidden="true">📜</span>
          <span className="tabular-nums">{state.turnLog.length}</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close turn details"
          className="dd-ff-focus grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <ol className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-1.5">
        {events.map((ev, i) => {
          const move = isMove(ev);
          const seat = move ? seatInfo(state, ev.seatId).seat : undefined;
          const change = eventChange(ev);
          return (
            <li
              key={i}
              title={ev.message}
              className={clsx(
                'flex min-h-[32px] items-center gap-2 rounded-xl py-1 pl-2 pr-1',
                move ? 'bg-white/[0.1]' : 'bg-white/[0.04]',
              )}
              style={seat ? { boxShadow: `inset 3px 0 0 ${seat.color}` } : undefined}
            >
              <EventTile state={state} ev={ev} size={24} />
              <span className={clsx('min-w-0 flex-1 text-[12px] leading-snug', move ? 'font-bold' : 'font-semibold text-white/90')}>
                {feedText(state, ev)}
              </span>
              {change !== null && <ChangeBadge n={change} className="text-[12px]" />}
            </li>
          );
        })}
        {entry.chainEvents.length === 0 && (
          <li className="flex min-h-[32px] items-center gap-2 rounded-xl bg-white/[0.04] px-2 text-[12px] font-semibold text-white/75">
            <span aria-hidden="true">🌿</span> The food web held steady
          </li>
        )}
      </ol>

      {entry.popDeltas.length > 0 && (
        <div className="shrink-0 border-t border-white/10 bg-black/25 px-2 py-1.5">
          <DeltaStrip deltas={entry.popDeltas} label="Population changes" />
        </div>
      )}
    </section>
  );
}

export function beatFocusSpecies(beat: RecapBeat | undefined): string | null {
  if (!beat || beat.kind === 'score') return null;
  if (beat.event.kind === 'eat') return beat.event.preyId ?? beat.event.speciesId ?? null;
  return beat.event.speciesId ?? null;
}

function nextUpLabel(state: FoodFightState, entry: TurnLogEntry): string {
  if (state.phase === 'finished') return '🏁 Final round complete!';
  if (state.config.turnMode === 'simultaneous') return `👉 Next: Round ${state.round} secret selection`;
  const next = state.seats[state.activeSeatIndex];
  const prefix = entry.round !== state.round ? `Round ${entry.round} complete · ` : '';
  return `${prefix}👉 Next turn: ${next?.name ?? ''}`;
}

function beatSpeechText(state: FoodFightState, entry: TurnLogEntry, beat: RecapBeat): string {
  if (beat.kind !== 'score') return beat.event.message;
  const gains = entry.scoreDeltas
    .map((d) => `${d.name} ${d.to} points${d.to !== d.from ? ` (${d.to > d.from ? '+' : ''}${d.to - d.from})` : ''}`)
    .join(', ');
  return `${gains}. ${nextUpLabel(state, entry)}`;
}

export interface TurnRecapProps {
  state: FoodFightState;
  pace: TurnPace;
  recapPending: boolean;
  replaySignal?: number;
  waitingText: string | null;
  /** where a Wild Card's glow plays: over the habitat and under the HUD (the HUD's blur would trap it) */
  fxHost: HTMLElement | null;
  /** the turn report is open; the overlay owns this so it can close the report from the keyboard */
  reportOpen: boolean;
  /** the report's right edge and height, so it clears the side rail and the dock */
  reportStyle?: CSSProperties;
  onReportOpenChange: (open: boolean) => void;
  onPaceChange: (p: TurnPace) => void;
  onBeat: (beat: RecapBeat) => void;
  onFocusSpecies: (id: string | null) => void;
  onDone: (turnIndex: number) => void;
  onOpenLog: () => void;
}

/**
 * The turn as it plays out and once it has:
 * - While a turn resolves (`recapPending`, or Replay) a spotlight banner plays it beat by beat at the top of the
 *   arena: the species' portraits, who ate whom, population and score changes, while the 3D animals act it out.
 * - Between turns a ticker keeps the last turn in the top bar as event chips (a tile and its change; the words too
 *   on wider screens). Tapping it, or Details, opens the turn report; Replay plays the turn again.
 */
export function TurnRecap({
  state,
  pace,
  recapPending,
  replaySignal,
  waitingText,
  fxHost,
  reportOpen,
  reportStyle,
  onReportOpenChange,
  onPaceChange,
  onBeat,
  onFocusSpecies,
  onDone,
  onOpenLog,
}: TurnRecapProps) {
  const latest = state.turnLog.length ? state.turnLog[state.turnLog.length - 1] : undefined;
  const [run, setRun] = useState<{ entry: TurnLogEntry; nonce: number } | null>(null);
  const [beatIdx, setBeatIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const startedTurnRef = useRef(-1);
  const firedRef = useRef('');

  useEffect(() => {
    if (state.turnIndex === 0) {
      startedTurnRef.current = -1;
      setRun(null);
      onReportOpenChange(false);
    }
  }, [state.turnIndex, onReportOpenChange]);

  useEffect(() => {
    if (!recapPending) return;
    if (!latest || latest.turnIndex !== state.turnIndex) {
      onDone(state.turnIndex);
      return;
    }
    if (startedTurnRef.current === latest.turnIndex) return;
    startedTurnRef.current = latest.turnIndex;
    onReportOpenChange(false);
    setRun({ entry: latest, nonce: Date.now() });
    setBeatIdx(0);
    setPaused(false);
  }, [recapPending, latest, state.turnIndex, onDone, onReportOpenChange]);

  const beats = useMemo(() => (run ? buildRecapBeats(run.entry) : []), [run]);
  const beat = beats[beatIdx];

  const finish = useCallback(() => {
    if (!run) return;
    const ti = run.entry.turnIndex;
    setRun(null);
    onFocusSpecies(null);
    onDone(ti);
  }, [run, onFocusSpecies, onDone]);

  const advance = useCallback(() => {
    if (beatIdx < beats.length - 1) setBeatIdx((i) => i + 1);
    else finish();
  }, [beatIdx, beats.length, finish]);

  const skip = useCallback(() => {
    for (const b of beats.slice(beatIdx + 1)) {
      if (b.kind !== 'score' && b.event.envPatch) onBeat(b);
    }
    finish();
  }, [beats, beatIdx, onBeat, finish]);

  const replay = useCallback(() => {
    if (!latest) return;
    onReportOpenChange(false);
    setRun({ entry: latest, nonce: Date.now() });
    setBeatIdx(0);
    setPaused(false);
  }, [latest, onReportOpenChange]);

  useEffect(() => {
    if (replaySignal && latest) {
      onReportOpenChange(false);
      setRun({ entry: latest, nonce: Date.now() });
      setBeatIdx(0);
      setPaused(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replaySignal]);

  useEffect(() => {
    if (!run || !beat) return;
    const key = `${run.nonce}:${beatIdx}`;
    if (firedRef.current === key) return;
    firedRef.current = key;
    onBeat(beat);
    onFocusSpecies(beatFocusSpecies(beat));
  }, [run, beat, beatIdx, onBeat, onFocusSpecies]);

  useEffect(() => {
    if (!run || !beat || pace === 'step' || paused) return;
    const t = window.setTimeout(advance, beatDurationMs(beat, pace));
    return () => window.clearTimeout(t);
  }, [run, beat, pace, paused, advance]);

  useEffect(() => {
    if (!run) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'n') {
        e.preventDefault();
        advance();
      } else if (k === 'p' && pace !== 'step') {
        e.preventDefault();
        setPaused((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run, advance, pace]);

  const cyclePace = () => {
    const idx = PACES.indexOf(pace);
    onPaceChange(PACES[(idx + 1) % PACES.length]);
  };

  /* ---------------- MODE A: LIVE TURN SPOTLIGHT BANNER (Active Turn Resolution) ---------------- */
  if (run && beat) {
    const entry = run.entry;
    const isLast = beatIdx === beats.length - 1;
    const ev = beat.kind === 'score' ? null : beat.event;
    const wild = ev?.kind === 'wildcard' ? WILDCARDS.find((w) => w.id === ev.wildcardId) : undefined;
    const actor = seatInfo(state, ev?.seatId);
    const chainStyle = ev && beat.kind === 'chain' ? CHAIN_STYLE[ev.kind] : undefined;

    const primarySpeciesDef = ev?.speciesId ? getFoodFightDef(ev.speciesId) : undefined;
    const preySpeciesDef = ev?.preyId ? getFoodFightDef(ev.preyId) : undefined;
    const targetPopDelta = entry.popDeltas.find(
      (p) => p.id === (ev?.kind === 'eat' ? ev.preyId : ev?.speciesId),
    );

    const vignette =
      ev?.kind === 'wildcard'
        ? ev.wildcardId?.includes('rain') || ev.wildcardId?.includes('storm')
          ? 'inset 0 0 90px rgba(56, 189, 248, 0.45)'
          : ev.wildcardId?.includes('fire') || ev.wildcardId?.includes('drought')
            ? 'inset 0 0 90px rgba(249, 115, 22, 0.45)'
            : 'inset 0 0 90px rgba(74, 222, 128, 0.4)'
        : null;

    return (
      <>
        {vignette && fxHost && createPortal(
          <div
            key={`vig-${run.nonce}-${beatIdx}`}
            aria-hidden="true"
            className="dd-ff-vignette pointer-events-none absolute inset-0"
            style={{ boxShadow: vignette }}
          />,
          fxHost,
        )}

        <div className="pointer-events-none border-t border-white/10 bg-black/25 px-2 py-1.5 sm:px-3">
          <div
            role="region"
            aria-label="Live round event spotlight"
            className={clsx(
              'pointer-events-auto mx-auto w-full max-w-2xl overflow-hidden rounded-2xl text-white shadow-xl ring-1 ring-white/15',
              ev?.kind === 'wildcard'
                ? 'bg-gradient-to-r from-[#7c2d12]/95 via-[#9a3412]/94 to-[#7c2d12]/95'
                : ev?.kind === 'power'
                  ? 'bg-gradient-to-r from-[#0c4a6e]/95 via-[#075985]/94 to-[#0c4a6e]/95'
                  : 'bg-[#121f18]/94',
            )}
          >
            <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {beatSpeechText(state, entry, beat)}
            </p>

            {/* Segmented Step Progress Bar */}
            <div className="flex h-1 w-full gap-0.5 bg-black/45" aria-hidden="true">
              {beats.map((b, i) => (
                <span key={i} className="relative flex-1 overflow-hidden bg-white/15">
                  {i < beatIdx && <span className="absolute inset-0 bg-amber-300" />}
                  {i === beatIdx && (
                    <span
                      key={`${run.nonce}-${i}-${pace}-${paused}`}
                      className={clsx('absolute inset-0 bg-amber-300', pace !== 'step' && !paused ? 'dd-ff-beat-bar' : '')}
                      style={{ ['--beat-ms' as string]: `${beatDurationMs(b, pace)}ms` }}
                    />
                  )}
                </span>
              ))}
            </div>

            {/* one row: the step and its kind on the left, the playback keys on the right */}
            <div className="flex items-center justify-between gap-1.5 border-b border-white/10 px-2.5 py-1">
              <div className="flex min-w-0 items-center gap-1">
                <span className="shrink-0 rounded bg-white/12 px-1.5 py-0.5 font-display text-[10px] font-bold text-amber-200 tabular-nums">
                  R{entry.round} · {beatIdx + 1}/{beats.length}
                </span>
                <span
                  className={clsx(
                    'truncate rounded px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide',
                    beat.kind === 'action'
                      ? 'bg-amber-300 text-ink'
                      : beat.kind === 'score'
                        ? 'bg-emerald-800 text-white'
                        : chainStyle?.badgeClass ?? 'bg-white/15 text-white',
                  )}
                >
                  {beat.kind === 'action'
                    ? ev?.kind === 'wildcard'
                      ? '🎲 Wild'
                      : ev?.kind === 'power'
                        ? '⚡ Power'
                        : '🃏 Move'
                    : beat.kind === 'score'
                      ? '📊 Summary'
                      : `${chainStyle?.icon ?? '🌿'} ${chainStyle?.badgeLabel ?? 'Web'}`}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={cyclePace}
                  aria-label={`Recap speed: ${PACE_LABELS[pace].label}. Tap to change speed.`}
                  className="dd-ff-focus flex h-6.5 items-center gap-0.5 rounded-lg bg-white/12 px-1.5 font-display text-[10px] font-bold text-white hover:bg-white/20"
                >
                  <span aria-hidden="true">{PACE_LABELS[pace].emoji}</span>
                  <span className="hidden min-[400px]:inline">{PACE_LABELS[pace].label}</span>
                </button>

                {pace !== 'step' && (
                  <button
                    type="button"
                    onClick={() => setPaused((v) => !v)}
                    aria-label={paused ? 'Resume live recap (P)' : 'Pause live recap (P)'}
                    aria-pressed={paused}
                    className="dd-ff-focus grid h-6.5 w-6.5 place-items-center rounded-lg bg-white/12 text-white hover:bg-white/20"
                  >
                    {paused ? <Play size={11} aria-hidden="true" /> : <Pause size={11} aria-hidden="true" />}
                  </button>
                )}

                <button
                  type="button"
                  onClick={skip}
                  aria-label="Skip remaining steps"
                  className="dd-ff-focus grid h-6.5 w-6.5 place-items-center rounded-lg bg-white/12 text-white hover:bg-white/20"
                >
                  <SkipForward size={12} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={advance}
                  aria-label={isLast ? 'Finish recap (N)' : 'Next step (N)'}
                  className={clsx(
                    'dd-ff-focus flex h-6.5 items-center gap-0.5 rounded-lg px-2 font-display text-[10.5px] font-bold',
                    pace === 'step' || paused ? 'bg-amber-300 text-ink shadow' : 'bg-white/15 text-white hover:bg-white/25',
                  )}
                >
                  <span>{isLast ? 'Done' : 'Next'}</span>
                  <ChevronRight size={12} aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* the beat itself */}
            <div key={`${run.nonce}-${beatIdx}`} className="dd-ff-beat-in px-2.5 py-1.5">
              {beat.kind === 'score' ? (
                <div className="space-y-1.5">
                  <DeltaStrip deltas={entry.popDeltas} label="Population changes this turn" />
                  <div className="flex items-center gap-1.5">
                    <div className="dd-scroll-x flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
                      {entry.scoreDeltas.map((d) => {
                        const diff = d.to - d.from;
                        return (
                          <span
                            key={d.seatId}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 py-0.5 pl-1.5 pr-1 font-display text-[11px] font-bold tabular-nums"
                            style={{ boxShadow: `inset 0 0 0 1.5px ${d.color}` }}
                          >
                            <span aria-hidden="true">{d.badgeEmoji}</span>
                            <span className="hidden sm:inline">{d.name}</span>
                            <span className="text-amber-200">{d.to}</span>
                            {diff !== 0 && <ChangeBadge n={diff} className="text-[10px]" />}
                          </span>
                        );
                      })}
                    </div>
                    <span className="max-w-[55%] shrink-0 truncate font-display text-[11px] font-bold text-amber-300">
                      {nextUpLabel(state, entry)}
                    </span>
                  </div>
                </div>
              ) : ev?.kind === 'eat' && ev.speciesId && ev.preyId ? (
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-1.5 py-0.5 font-display">
                    <span className="grid h-6 w-6 place-items-center rounded bg-[#fffdf8]">
                      <SpeciesPortrait id={ev.speciesId} size={20} />
                    </span>
                    <span>{primarySpeciesDef?.name ?? ev.speciesId}</span>
                  </span>

                  <span className="rounded-full bg-rose-800 px-1.5 py-0.5 font-display text-[10px] text-white">
                    🍽️ ate
                  </span>

                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-1.5 py-0.5 font-display">
                    <span className="grid h-6 w-6 place-items-center rounded bg-[#fffdf8]">
                      <SpeciesPortrait id={ev.preyId} size={20} />
                    </span>
                    <span>{preySpeciesDef?.name ?? ev.preyId}</span>
                  </span>

                  {targetPopDelta && (
                    <span className="rounded bg-rose-950 px-1.5 py-0.5 font-display text-[11px] text-rose-200 ring-1 ring-rose-400/40 tabular-nums">
                      {targetPopDelta.from}→{targetPopDelta.to} ({ev.delta ?? targetPopDelta.to - targetPopDelta.from})
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#fffdf8] text-base shadow ring-1 ring-white/30"
                    style={actor.seat ? { boxShadow: `0 0 0 2px ${actor.seat.color}` } : undefined}
                  >
                    {ev?.kind === 'wildcard' ? (
                      <span aria-hidden="true">{wild?.emoji ?? '🎲'}</span>
                    ) : ev?.speciesId ? (
                      <SpeciesPortrait id={ev.speciesId} size={28} />
                    ) : (
                      <span aria-hidden="true">{chainStyle?.icon ?? '🌿'}</span>
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      {actor.seat && beat.kind === 'action' && (
                        <span
                          className="rounded px-1.5 py-px font-display text-[10px] font-bold text-white"
                          style={{ backgroundColor: actor.seat.color }}
                        >
                          {actor.badge} {actor.seat.name}
                        </span>
                      )}

                      {ev?.delta !== undefined && ev.delta !== 0 && (
                        <span
                          className={clsx(
                            'rounded px-1.5 py-px font-display text-[10.5px] font-bold tabular-nums',
                            ev.delta > 0 ? 'bg-emerald-800 text-white' : 'bg-rose-800 text-white',
                          )}
                        >
                          {ev.delta > 0 ? `+${ev.delta}` : ev.delta}
                        </span>
                      )}

                      {targetPopDelta && (
                        <span className="rounded bg-white/12 px-1.5 py-px font-display text-[10px] font-bold text-white tabular-nums">
                          {targetPopDelta.from}→{targetPopDelta.to}
                        </span>
                      )}

                      <span className="text-xs font-semibold leading-snug text-white">
                        {wild ? `${wild.name}: ${ev?.message}` : ev?.message}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  /* ---------------- MODE B: THE LAST TURN'S TICKER AND REPORT (between turns) ---------------- */
  const tickerEvents = latest ? [...latest.actionEvents, ...pickChainEvents(latest.chainEvents, 4)] : [];
  const scoreShifts = latest ? latest.scoreDeltas.filter((d) => d.to !== d.from) : [];
  const tickerSummary = [
    ...tickerEvents.map((e) => e.message),
    ...scoreShifts.map((d) => `${d.name} ${signed(d.to - d.from)} points.`),
  ].join(' ');

  return (
    <div role="region" aria-label="Last turn" className="pointer-events-auto relative border-t border-white/10 bg-black/30 text-white">
      <div className="flex min-h-[38px] items-center gap-1.5 px-2 py-0.5 sm:px-3">
        {waitingText ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sky-950/90 px-2.5 py-0.5 font-display text-[10.5px] font-bold text-sky-200 ring-1 ring-sky-400/30">
            <span className="dd-coach-wait" aria-hidden="true"><i /><i /><i /></span>
            <span>{waitingText}</span>
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-900/90 px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider text-emerald-200 ring-1 ring-emerald-400/30">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            {latest ? `R${latest.round}·T${latest.turnIndex}` : 'Ready'}
          </span>
        )}

        {!latest ? (
          <span className="min-w-0 flex-1 text-[11.5px] font-semibold leading-tight text-white/85">
            🌱 Play Plants &amp; Grazers first so your Totem Animal has food when introduced!
          </span>
        ) : (
          <div className="dd-scroll-x dd-ff-fade-x min-w-0 flex-1 overflow-x-auto">
            <button
              type="button"
              aria-expanded={reportOpen}
              aria-controls={REPORT_ID}
              aria-label={`Last turn: ${tickerSummary} Show details.`}
              onClick={() => onReportOpenChange(!reportOpen)}
              className="dd-ff-focus flex w-max items-center gap-1 rounded-full py-1 pr-5 text-left focus-visible:[outline-offset:-3px]"
            >
              {tickerEvents.map((ev, i) => {
                const change = eventChange(ev);
                return (
                  <span
                    key={i}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 py-0.5 pl-0.5 pr-1.5 ring-1 ring-white/10"
                  >
                    <EventTile state={state} ev={ev} size={22} />
                    <span className="hidden max-w-[240px] truncate text-[11px] font-semibold sm:inline">{feedText(state, ev)}</span>
                    {change !== null && <ChangeBadge n={change} className="text-[10.5px]" />}
                  </span>
                );
              })}
              {scoreShifts.map((d) => (
                <ScoreShift key={d.seatId} d={d} />
              ))}
            </button>
          </div>
        )}

        {latest && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-expanded={reportOpen}
              aria-controls={REPORT_ID}
              onClick={() => onReportOpenChange(!reportOpen)}
              className={clsx(
                'dd-ff-focus flex h-7 items-center gap-1 rounded-lg px-2 font-display text-[10.5px] font-bold transition',
                reportOpen ? 'bg-amber-300 text-ink shadow' : 'bg-white/12 text-white hover:bg-white/20',
              )}
            >
              <span>Details</span>
              <ChevronDown size={12} aria-hidden="true" className={clsx('transition-transform', reportOpen && 'rotate-180')} />
            </button>

            <button
              type="button"
              onClick={replay}
              aria-label="Replay last turn step by step"
              className="dd-ff-focus flex h-7 items-center gap-1 rounded-lg bg-white/12 px-2 font-display text-[10.5px] font-bold text-amber-200 hover:bg-white/20"
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span className="hidden sm:inline">Replay</span>
            </button>
          </div>
        )}
      </div>

      {reportOpen && latest && (
        <TurnReport
          state={state}
          entry={latest}
          style={reportStyle}
          onClose={() => onReportOpenChange(false)}
          onOpenLog={() => {
            onReportOpenChange(false);
            onOpenLog();
          }}
        />
      )}
    </div>
  );
}
