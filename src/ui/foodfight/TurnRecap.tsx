import { clsx } from 'clsx';
import { ChevronDown, ChevronRight, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getFoodFightDef, isVirtualSpecies } from '../../foodfight/deck';
import { beatDurationMs, buildRecapBeats, PACE_LABELS, pickChainEvents, type RecapBeat } from '../../foodfight/pacing';
import { SEAT_THEMES, type FoodFightState, type TurnEvent, type TurnLogEntry, type TurnPace } from '../../foodfight/types';
import { WILDCARDS } from '../../foodfight/wildcards';
import { AssetThumb } from '../AssetThumb';
import { isTypingTarget } from '../hooks';
import { VirtualProducerArt } from './TrophicArenaBoard';

const PACES: TurnPace[] = ['step', 'normal', 'fast'];

const CHAIN_STYLE: Partial<
  Record<TurnEvent['kind'], { icon: string; badgeLabel: string; badgeClass: string }>
> = {
  eat: {
    icon: '🍽️',
    badgeLabel: 'PREDATION',
    badgeClass: 'bg-rose-900 text-rose-100 ring-1 ring-rose-400/40',
  },
  starve: {
    icon: '🥀',
    badgeLabel: 'STARVING',
    badgeClass: 'bg-amber-900 text-amber-100 ring-1 ring-amber-400/40',
  },
  boom: {
    icon: '💚',
    badgeLabel: 'THRIVING',
    badgeClass: 'bg-emerald-900 text-emerald-100 ring-1 ring-emerald-400/40',
  },
  extinct: {
    icon: '💀',
    badgeLabel: 'EXTINCT',
    badgeClass: 'bg-slate-800 text-slate-100 ring-1 ring-slate-400/40',
  },
  recycle: {
    icon: '♻️',
    badgeLabel: 'NUTRIENTS',
    badgeClass: 'bg-amber-900 text-amber-100 ring-1 ring-amber-400/40',
  },
  symbiosis: {
    icon: '🤝',
    badgeLabel: 'SYMBIOSIS',
    badgeClass: 'bg-teal-900 text-teal-100 ring-1 ring-teal-400/40',
  },
};

function SpeciesPortrait({ id, size = 30 }: { id?: string; size?: number }) {
  if (!id) return null;
  if (isVirtualSpecies(id)) return <VirtualProducerArt id={id} size={size - 2} />;
  const def = getFoodFightDef(id);
  return <AssetThumb id={id} emoji={def?.emoji ?? '🐾'} size={size} />;
}

function seatInfo(state: FoodFightState, seatId?: string) {
  const idx = state.seats.findIndex((s) => s.id === seatId);
  const seat = idx >= 0 ? state.seats[idx] : undefined;
  const theme = SEAT_THEMES.find((t) => t.id === seatId) ?? SEAT_THEMES[Math.max(0, idx)];
  return { seat, badge: theme?.badgeEmoji ?? '⭐' };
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
  onPaceChange: (p: TurnPace) => void;
  onBeat: (beat: RecapBeat) => void;
  onFocusSpecies: (id: string | null) => void;
  onDone: (turnIndex: number) => void;
  onOpenLog: () => void;
}

/**
 * Live Round Action Spotlight & Persistent Last-Turn Digest:
 * - During `recapPending` (or manual Replay), displays a prominent translucent HUD Spotlight Banner
 *   at the top of the 3D arena showing visual species portraits, Predator -> Prey equations,
 *   exact before -> after population shifts, and score deltas in full while
 *   the 3D animals animate unobstructed below.
 * - Between turns, keeps the latest turn's action & reaction pills clearly visible in the Top HUD
 *   with a 1-tap `Details` breakdown drawer and `Replay` trigger.
 */
export function TurnRecap({
  state,
  pace,
  recapPending,
  replaySignal,
  waitingText,
  fxHost,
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
  const [digestExpanded, setDigestExpanded] = useState(false);
  const startedTurnRef = useRef(-1);
  const firedRef = useRef('');

  useEffect(() => {
    if (state.turnIndex === 0) {
      startedTurnRef.current = -1;
      setRun(null);
      setDigestExpanded(false);
    }
  }, [state.turnIndex]);

  useEffect(() => {
    if (!recapPending) return;
    if (!latest || latest.turnIndex !== state.turnIndex) {
      onDone(state.turnIndex);
      return;
    }
    if (startedTurnRef.current === latest.turnIndex) return;
    startedTurnRef.current = latest.turnIndex;
    setDigestExpanded(false);
    setRun({ entry: latest, nonce: Date.now() });
    setBeatIdx(0);
    setPaused(false);
  }, [recapPending, latest, state.turnIndex, onDone]);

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
    setDigestExpanded(false);
    setRun({ entry: latest, nonce: Date.now() });
    setBeatIdx(0);
    setPaused(false);
  }, [latest]);

  useEffect(() => {
    if (replaySignal && latest) {
      setDigestExpanded(false);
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
                <div className="space-y-1">
                  {entry.popDeltas.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 text-[10.5px] font-bold">
                      {entry.popDeltas.map((pd) => {
                        const diff = pd.to - pd.from;
                        return (
                          <span
                            key={pd.id}
                            className={clsx(
                              'inline-flex items-center gap-1 rounded px-1.5 py-0.5 tabular-nums',
                              diff > 0
                                ? 'bg-emerald-950/90 text-emerald-200 ring-1 ring-emerald-400/30'
                                : 'bg-rose-950/90 text-rose-200 ring-1 ring-rose-400/30',
                            )}
                          >
                            <span aria-hidden="true">{pd.emoji}</span>
                            <span>{pd.name}</span>
                            <span>
                              {pd.from}→{pd.to} ({diff > 0 ? `+${diff}` : diff})
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold">
                    <div className="flex flex-wrap items-center gap-1">
                      {entry.scoreDeltas.map((d) => {
                        const diff = d.to - d.from;
                        return (
                          <span key={d.seatId} className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 tabular-nums">
                            <span aria-hidden="true">{d.badgeEmoji}</span>
                            <span>{d.name}</span>
                            <span className="text-amber-200">{d.to}</span>
                            {diff !== 0 && (
                              <span className={diff > 0 ? 'text-emerald-300' : 'text-rose-300'}>
                                ({diff > 0 ? `+${diff}` : diff})
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                    <span className="font-display text-[11px] font-bold text-amber-300">{nextUpLabel(state, entry)}</span>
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

  /* ---------------- MODE B: PERSISTENT LAST-TURN LIVE DIGEST (Between Turns) ---------------- */
  const topReactions = latest ? pickChainEvents(latest.chainEvents, 4) : [];
  const scoreShifts = latest ? latest.scoreDeltas.filter((d) => d.to !== d.from) : [];

  return (
    <div
      role="region"
      aria-label="Live round activity feed"
      className="pointer-events-auto border-t border-white/10 bg-black/30 text-white"
    >
      {/* Always-Visible Last-Turn Digest Row */}
      <div className="flex min-h-[36px] items-center gap-1.5 px-2 py-1 sm:px-3">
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

        {/* the latest turn's events as chips */}
        <div className="dd-scroll-x flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
          {!latest ? (
            <span className="text-[11.5px] font-semibold text-white/85">
              🌱 Play Plants &amp; Grazers first so your Totem Animal has food when introduced!
            </span>
          ) : (
            <>
              {latest.actionEvents.map((a, idx) => {
                const { seat, badge } = seatInfo(state, a.seatId);
                return (
                  <button
                    key={`act-${idx}`}
                    type="button"
                    onClick={() => setDigestExpanded((v) => !v)}
                    className="dd-ff-focus inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-semibold text-white ring-1 ring-white/15 hover:bg-white/20"
                  >
                    {seat && (
                      <span
                        className="rounded px-1 py-px font-display text-[9.5px] font-bold text-white"
                        style={{ backgroundColor: seat.color }}
                      >
                        {badge} {seat.name}
                      </span>
                    )}
                    <span>{a.message}</span>
                  </button>
                );
              })}

              {topReactions.map((c, idx) => {
                const isBoon = c.kind === 'boom' || c.kind === 'symbiosis' || c.kind === 'recycle';
                return (
                  <button
                    key={`chn-${idx}`}
                    type="button"
                    onClick={() => setDigestExpanded((v) => !v)}
                    className={clsx(
                      'dd-ff-focus inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                      isBoon
                        ? 'bg-emerald-950/90 text-emerald-200 ring-1 ring-emerald-400/30'
                        : 'bg-rose-950/90 text-rose-200 ring-1 ring-rose-400/30',
                    )}
                  >
                    <span>{c.message}</span>
                  </button>
                );
              })}

              {scoreShifts.map((s) => {
                const diff = s.to - s.from;
                return (
                  <span
                    key={`scr-${s.seatId}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-950/90 px-2 py-0.5 font-display text-[10.5px] font-bold text-amber-200 ring-1 ring-amber-400/30 tabular-nums"
                  >
                    <span aria-hidden="true">{s.badgeEmoji}</span>
                    <span>{s.name}</span>
                    <span>{diff > 0 ? `+${diff}` : diff} pts</span>
                  </span>
                );
              })}
            </>
          )}
        </div>

        {/* Right Controls: Expand Full Turn Breakdown + Replay */}
        {latest && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-expanded={digestExpanded}
              onClick={() => setDigestExpanded((v) => !v)}
              className={clsx(
                'dd-ff-focus flex h-7 items-center gap-1 rounded-lg px-2 font-display text-[10.5px] font-bold transition',
                digestExpanded ? 'bg-amber-300 text-ink shadow' : 'bg-white/12 text-white hover:bg-white/20',
              )}
            >
              <span>Details</span>
              <ChevronDown size={12} aria-hidden="true" className={clsx('transition-transform', digestExpanded && 'rotate-180')} />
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

      {/* the latest turn in full, on demand */}
      {digestExpanded && latest && (
        <div className="max-h-[42dvh] overflow-y-auto overscroll-contain border-t border-white/10 bg-[#101b15]/96 px-3 py-2.5 text-xs">
          <div className="mx-auto max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                Round {latest.round} · Turn {latest.turnIndex} Complete Breakdown
              </span>
              <button
                type="button"
                onClick={() => {
                  setDigestExpanded(false);
                  onOpenLog();
                }}
                className="dd-ff-focus rounded-lg bg-white/12 px-2.5 py-1 font-display text-[11px] font-bold text-amber-200 hover:bg-white/20"
              >
                📜 View All {state.turnLog.length} Turns
              </button>
            </div>

            <div className="space-y-1">
              {latest.actionEvents.map((a, i) => (
                <div key={i} className="rounded-xl bg-white/[0.07] px-2.5 py-1.5 font-semibold text-white">
                  🃏 {a.message}
                </div>
              ))}
              {latest.chainEvents.length === 0 ? (
                <div className="rounded-xl bg-white/[0.04] px-2.5 py-1.5 text-white/80">
                  🌿 Food web remained stable this turn.
                </div>
              ) : (
                latest.chainEvents.map((c, i) => (
                  <div key={i} className="rounded-xl bg-white/[0.05] px-2.5 py-1.5 text-white/95">
                    ↳ {c.message}
                  </div>
                ))
              )}
            </div>

            {latest.popDeltas.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="font-display text-[10.5px] font-bold uppercase text-white/75">Pop Changes:</span>
                {latest.popDeltas.map((pd) => {
                  const diff = pd.to - pd.from;
                  return (
                    <span
                      key={pd.id}
                      className={clsx(
                        'rounded-lg px-2 py-0.5 font-display text-[11px] font-bold tabular-nums',
                        diff > 0 ? 'bg-emerald-900 text-emerald-100' : 'bg-rose-900 text-rose-100',
                      )}
                    >
                      {pd.emoji} {pd.name}: {pd.from} → {pd.to} ({diff > 0 ? `+${diff}` : diff})
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
