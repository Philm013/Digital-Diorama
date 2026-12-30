import { clsx } from 'clsx';
import { ArrowLeft, RotateCcw, Settings2, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { roleOf } from 'world-engine/assets/foodweb';
import { audio, playSound } from '../../code/sound';
import { getFoodFightDef } from '../../foodfight/deck';
import { rankSeats } from '../../foodfight/engine';
import { SEAT_THEMES, type FoodFightState } from '../../foodfight/types';
import { recordFoodFightMatch } from '../../game/progress';
import { AssetThumb } from '../AssetThumb';
import { confetti } from '../game/Celebrate';
import { useLayout } from '../shell';
import { useHudZoom, zoomStyle } from './hudZoom';

/** the standings rail's width at a phone's scale (a computer's zoom widens it) */
const RAIL_W = 332;

export interface FoodFightResultsProps {
  open: boolean;
  state: FoodFightState;
  controllableSeatIds: string[];
  canControlMatch: boolean;
  onHudInsetChange?: (bottomPx: number, rightPx: number) => void;
  onRematch: () => void;
  onChangeSetup: () => void;
  onExit: () => void;
}

/**
 * The match's end over the living habitat: a one-row champion banner at the top, and the standings, a score trend
 * and Exit / Setup / Play Again in the dock, along the bottom on an upright phone and as a rail on the right on a
 * landscape screen, magnified on a computer like the match HUD.
 */
export function FoodFightResults({
  open,
  state,
  controllableSeatIds,
  canControlMatch,
  onHudInsetChange,
  onRematch,
  onChangeSetup,
  onExit,
}: FoodFightResultsProps) {
  const { wide, landscape } = useLayout();
  const { zoom } = useHudZoom();
  const rail = landscape || wide;
  const ranked = rankSeats(state);
  const winner = ranked[0];
  // each match starts with a fresh seed, so seed and turn name the match whose end was recorded
  const recordedRef = useRef('');
  const dockRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  // the rail starts below the banner
  const [bannerBottom, setBannerBottom] = useState(54);

  useEffect(() => {
    const matchKey = `${state.config.seed}:${state.turnIndex}`;
    if (!open || state.phase !== 'finished' || recordedRef.current === matchKey) return;
    recordedRef.current = matchKey;

    confetti(window.innerWidth / 2, window.innerHeight * 0.28, 160);
    audio();
    playSound('yay');

    const mySeat = state.seats.find((s) => controllableSeatIds.includes(s.id)) ?? state.seats[0];
    if (mySeat) {
      const won = winner?.id === mySeat.id;
      const totemDef = getFoodFightDef(mySeat.totemId);
      const isApexTotem = totemDef ? roleOf(totemDef) === 'tertiary' : false;
      recordFoodFightMatch({
        biomeId: state.config.biomeId,
        won,
        isApexTotem,
        cameBackFromExtinction: mySeat.wentExtinctOnce && mySeat.population > 0,
      });
    }
  }, [open, state.phase, state.turnIndex, state.seats, state.config.biomeId, state.config.seed, controllableSeatIds, winner]);

  useEffect(() => {
    const el = dockRef.current;
    if (!open || !el || !onHudInsetChange) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      if (rail) onHudInsetChange(0, Math.round(r.width));
      else onHudInsetChange(Math.round(r.height), 0);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, rail, onHudInsetChange]);

  useEffect(() => {
    const el = headerRef.current;
    if (!open || !el) return;
    const sync = () => setBannerBottom(Math.round(el.getBoundingClientRect().bottom));
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  if (!open || !winner) return null;

  const winnerDef = getFoodFightDef(winner.totemId);
  const winnerTheme = SEAT_THEMES.find((t) => t.id === winner.id);
  const maxHistScore = Math.max(10, ...state.history.flatMap((h) => Object.values(h.scores)));

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between overflow-hidden">
      {/* ================ SLIM SINGLE-ROW TOP CHAMPION BANNER ================ */}
      <header ref={headerRef} className="dd-ff-hud pointer-events-auto shrink-0 pt-[max(env(safe-area-inset-top),4px)] text-white">
        <div className="mx-auto flex max-w-[960px] items-center justify-between gap-2 px-3 py-1.5" style={zoomStyle(zoom)}>
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#fffdf8] ring-2 ring-amber-300">
              <AssetThumb id={winner.totemId} emoji={winnerDef?.emoji ?? '🏆'} size={32} />
            </span>

            <div className="min-w-0">
              <div className="flex items-center gap-1 font-display text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Trophy size={11} aria-hidden="true" />
                <span>{winnerTheme?.badgeEmoji} Champion</span>
                {winner.wentExtinctOnce && winner.population > 0 && (
                  <span className="rounded bg-emerald-800 px-1 text-[9px] text-white">🌱 Comeback</span>
                )}
              </div>
              <h2 className="font-display text-sm font-bold leading-tight sm:text-base">
                {winner.name} · {winnerDef?.name}
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-baseline gap-1 rounded-xl bg-amber-300 px-2.5 py-1 text-ink shadow">
            <span className="font-display text-lg font-bold leading-none tabular-nums">{winner.score}</span>
            <span className="font-display text-[10px] font-bold uppercase">pts</span>
          </div>
        </div>
      </header>

      {/* ================ COMPACT ALIGNED SCOREBOARD & REMATCH DOCK ================ */}
      <section
        ref={dockRef}
        aria-label="Final standings and rematch controls"
        className={clsx(
          'dd-ff-hud pointer-events-auto flex flex-col text-white',
          rail
            ? 'fixed bottom-0 right-0 rounded-tl-3xl pb-[max(env(safe-area-inset-bottom),8px)] pr-[env(safe-area-inset-right)]'
            : 'mx-auto w-full max-w-[760px] rounded-t-[22px] pb-[max(env(safe-area-inset-bottom),8px)] sm:mb-2 sm:w-[min(96vw,720px)] sm:rounded-[22px]',
        )}
        style={rail ? { top: bannerBottom, width: RAIL_W * zoom } : undefined}
      >
        <div className="flex flex-1 flex-col gap-2 px-2.5 pt-2" style={zoomStyle(zoom)}>
          {/* the standings, one table row per player */}
          <div className="max-h-[calc(38dvh/var(--hud-zoom,1))] overflow-y-auto overscroll-contain rounded-xl bg-black/25 ring-1 ring-white/10">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">Final player standings and score breakdown</caption>
              <thead>
                <tr className="border-b border-white/10 font-display text-[10px] font-bold uppercase tracking-wider text-white/70">
                  <th scope="col" className="py-1.5 pl-2 pr-1">#</th>
                  <th scope="col" className="px-1 py-1.5">Ranger &amp; Totem</th>
                  <th scope="col" className="px-1 py-1.5 text-right">Pop</th>
                  <th scope="col" className="px-1 py-1.5 text-right">Totem+Web</th>
                  <th scope="col" className="py-1.5 pl-1 pr-2.5 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {ranked.map((seat, idx) => {
                  const def = getFoodFightDef(seat.totemId);
                  const bd = state.scoreBreakdowns[seat.id] ?? {
                    totemPoints: 0,
                    preySupportBonus: 0,
                    keystoneBonus: 0,
                    total: seat.score,
                  };
                  const webPlusKeystone = bd.preySupportBonus + bd.keystoneBonus;
                  const theme = SEAT_THEMES.find((t) => t.id === seat.id);
                  return (
                    <tr key={seat.id} className={idx === 0 ? 'bg-amber-300/[0.08]' : undefined}>
                      <td className="py-1.5 pl-2 pr-1 align-middle">
                        <span
                          className="inline-flex h-6 items-center gap-0.5 rounded-md px-1.5 font-display text-[10.5px] font-bold text-white tabular-nums"
                          style={{ backgroundColor: seat.color }}
                        >
                          #{idx + 1}
                          <span aria-hidden="true">{theme?.badgeEmoji}</span>
                        </span>
                      </td>
                      <th scope="row" className="px-1 py-1.5 align-middle font-normal">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#fffdf8]">
                            <AssetThumb id={seat.totemId} emoji={def?.emoji ?? '🐾'} size={22} />
                          </span>
                          <div className="min-w-0 leading-tight">
                            <div className="font-display text-xs font-bold text-white">{seat.name}</div>
                            <div className="text-[10px] font-semibold text-white/75">{def?.name}</div>
                          </div>
                        </div>
                      </th>
                      <td className="px-1 py-1.5 text-right align-middle font-display text-xs font-bold tabular-nums text-white/90">
                        ×{seat.population}
                      </td>
                      <td className="px-1 py-1.5 text-right align-middle font-display text-[11px] font-semibold tabular-nums text-emerald-200">
                        {bd.totemPoints}+{webPlusKeystone}
                      </td>
                      <td className="py-1.5 pl-1 pr-2.5 text-right align-middle font-display text-base font-bold tabular-nums text-amber-300">
                        {bd.total}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Compact Inline Score Trend Sparkline */}
          {state.history.length > 1 && (
            <div className="flex items-center gap-2 rounded-xl bg-black/20 px-2.5 py-1 ring-1 ring-white/8">
              <span className="shrink-0 font-display text-[9.5px] font-bold uppercase tracking-wider text-white/70">
                Trend
              </span>
              <svg
                viewBox="0 0 320 26"
                className="h-5 min-w-0 flex-1"
                role="img"
                aria-label="Score progression across rounds"
              >
                {state.seats.map((seat) => {
                  const pts = state.history
                    .map((snap, i) => {
                      const x = 4 + (i / Math.max(1, state.history.length - 1)) * 312;
                      const y = 23 - ((snap.scores[seat.id] ?? 0) / maxHistScore) * 19;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <polyline
                      key={seat.id}
                      fill="none"
                      stroke={seat.color}
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={pts}
                    />
                  );
                })}
              </svg>
            </div>
          )}

          {/* the actions, at the foot of the rail */}
          <div className="mt-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onExit}
              className="dd-ff-focus flex h-9 shrink-0 items-center gap-1 rounded-xl bg-white/12 px-3 font-display text-xs font-bold text-white hover:bg-white/20"
            >
              <ArrowLeft size={14} aria-hidden="true" /> Exit
            </button>

            {canControlMatch ? (
              <>
                <button
                  type="button"
                  onClick={onChangeSetup}
                  className="dd-ff-focus flex h-9 shrink-0 items-center gap-1 rounded-xl bg-white/12 px-3 font-display text-xs font-bold text-white hover:bg-white/20"
                >
                  <Settings2 size={14} aria-hidden="true" /> Setup
                </button>
                <button
                  type="button"
                  onClick={onRematch}
                  className="dd-ff-focus dd-cta flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 font-display text-xs font-bold text-[#071f0e] sm:text-sm"
                >
                  <RotateCcw size={14} aria-hidden="true" /> Play Again
                </button>
              </>
            ) : (
              <span className="flex-1 text-right font-display text-xs font-bold text-amber-200">
                Waiting for host…
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
