import { clsx } from 'clsx';
import {
  ArrowLeft,
  Crosshair,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { ROLE_META, type Role } from '../../assets/foodweb';
import { getFoodFightDef, isVirtualSpecies } from '../../foodfight/deck';
import { getRelatedTrophicIds } from '../../foodfight/engine';
import { PACE_LABELS } from '../../foodfight/pacing';
import {
  SEAT_THEMES,
  type BoardSpecies,
  type FoodFightState,
  type PlayerSeat,
  type TurnAction,
  type TurnPace,
} from '../../foodfight/types';
import { AssetThumb } from '../AssetThumb';
import { haptic, uiSound } from '../feedback';
import {
  computeBoardLayout,
  computeTurnFx,
  SpeciesRingNode,
  VirtualProducerArt,
} from './TrophicArenaBoard';

export type TrayFilter = 'all' | 'plants' | 'prey' | 'hunters';

const ROLE_SHORT: Record<Role, string> = {
  producer: 'Plant',
  primary: 'Grazer',
  secondary: 'Hunter',
  tertiary: 'Apex',
  decomposer: 'Fungi',
  abiotic: 'Abiotic',
};

/**
 * High-Density Target Species Inspector inside the HUD Dock:
 * - Row 1: `grid-cols-[auto_1fr_auto]` pinning Ring on left, Identity in center, Zoom/Close on right (never wraps buttons onto an orphan row).
 * - Row 2: `grid-cols-2` side-by-side Food Supply & Predation Risk even on mobile (zero half-empty full-width boxes).
 * - Row 3: Equal-width tactical action buttons (`Boost`, `Shield`, `Keystone`) when actionable.
 */
export function HudTargetStrip({
  species,
  state,
  canActNow,
  activeSeatPowers,
  surgeArmed,
  onBoost,
  onPower,
  onFocus3D,
  onClose,
}: {
  species: BoardSpecies;
  state: FoodFightState;
  canActNow: boolean;
  activeSeatPowers: { adapt: number; surge: number; keystone: number } | null;
  surgeArmed: boolean;
  onBoost: (action: TurnAction) => void;
  onPower: (power: 'adapt' | 'keystone', targetId: string) => void;
  onFocus3D: (id: string) => void;
  onClose: () => void;
}) {
  const cardInTray = state.tray.find((c) => c.speciesId === species.id);
  const rel = getRelatedTrophicIds(state, species.id);
  const owners = state.seats.filter((s) => s.totemId === species.id);
  const owner = owners[0];

  const foodPct = Math.round(species.foodRatio * 100);
  const threatPct = Math.round(species.threatRatio * 100);
  const boostAmt = cardInTray ? (surgeArmed ? Math.ceil(cardInTray.boostPop * 1.5) : cardInTray.boostPop) : 0;
  const diff = state.turnIndex > 0 ? species.pop - species.prevPop : 0;

  const canBoost = !!(canActNow && cardInTray && species.pop < cardInTray.carryingCap);
  const canShield = !!(
    canActNow &&
    state.config.ruleset === 'expanded' &&
    activeSeatPowers &&
    activeSeatPowers.adapt > 0 &&
    species.shieldTurns <= 0
  );
  const canKeystone = !!(
    canActNow &&
    state.config.ruleset === 'expanded' &&
    activeSeatPowers &&
    activeSeatPowers.keystone > 0 &&
    !species.keystoneOwner &&
    !owner
  );

  return (
    <div
      role="region"
      aria-label={`${species.name} target inspector`}
      className="max-h-[42dvh] space-y-1.5 overflow-y-auto overscroll-contain px-2.5 py-2 text-white"
    >
      {/* Row 1: Fixed 3-part grid — Ring | Identity & Badges | Zoom + Close */}
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <SpeciesRingNode
          species={species}
          compact
          hideLabel
          owners={owners}
          animState={null}
          isFocused
          relationHighlight={null}
          targetingPower={null}
          onHover={() => {}}
          onSelect={() => {}}
        />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="font-display text-sm font-bold leading-tight text-white">{species.name}</h3>
            <span className="rounded bg-white/12 px-1.5 py-0.5 font-display text-[10.5px] font-bold text-amber-200 tabular-nums">
              {species.pop}/{cardInTray?.carryingCap ?? 12}
              {diff !== 0 ? ` (${diff > 0 ? `+${diff}` : diff})` : ''}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-black/45 px-1.5 py-0.5 font-display text-[10px] font-bold text-white ring-1 ring-white/15">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ROLE_META[species.role].color }} aria-hidden="true" />
              {ROLE_SHORT[species.role]}
            </span>
          </div>

          {(owner || species.shieldTurns > 0 || species.keystoneTurns > 0 || species.mutualistActive) && (
            <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] font-bold">
              {owner && (
                <span className="rounded-full px-2 py-0.2 text-white" style={{ backgroundColor: owner.color }}>
                  ⭐ {owner.name}
                </span>
              )}
              {species.shieldTurns > 0 && (
                <span className="rounded-full bg-sky-800 px-2 py-0.2 text-white">
                  🛡️ {Math.ceil(species.shieldTurns)}r
                </span>
              )}
              {species.keystoneTurns > 0 && (
                <span className="rounded-full bg-amber-300 px-2 py-0.2 text-ink">
                  🌟 {Math.ceil(species.keystoneTurns)}r
                </span>
              )}
              {species.mutualistActive && (
                <span className="rounded-full bg-teal-900 px-2 py-0.2 text-teal-100">🤝 Symbiosis</span>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label={`Zoom 3D camera to ${species.name}`}
            onClick={() => {
              uiSound('tick');
              onFocus3D(species.id);
            }}
            className="dd-ff-focus grid h-8 w-8 place-items-center rounded-xl bg-white/12 text-white hover:bg-white/20"
          >
            <Crosshair size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Close inspector"
            onClick={onClose}
            className="dd-ff-focus grid h-8 w-8 place-items-center rounded-xl bg-white/12 text-white hover:bg-white/20"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Row 2: Always 2-Column Side-by-Side Food & Risk (Zero Half-Empty Boxes!) */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="min-w-0 rounded-xl bg-emerald-950/60 px-2 py-1.5 text-[11px] ring-1 ring-emerald-400/25">
          <div className="font-display text-[10.5px] font-bold text-emerald-200">
            {species.role === 'producer'
              ? `☀️ Energy ${foodPct}%`
              : species.role === 'decomposer'
                ? `♻️ Matter ${foodPct}%`
                : `🍽️ Food ${foodPct}%`}
          </div>
          {rel.preyIds.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1">
              {rel.preyIds.map((id) => {
                const d = getFoodFightDef(id);
                const pop = state.board[id]?.pop ?? 0;
                return (
                  <span
                    key={id}
                    className={clsx(
                      'inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 text-[10px] font-semibold',
                      pop > 0 ? 'bg-emerald-900 text-emerald-100' : 'bg-white/10 text-white/75',
                    )}
                  >
                    <span aria-hidden="true">{d?.emoji}</span>
                    <span>{d?.name ?? id}</span>
                    <span className="tabular-nums">{pop > 0 ? `×${pop}` : '(0)'}</span>
                  </span>
                );
              })}
            </div>
          ) : (
            <div className="mt-0.5 text-[10px] text-emerald-100/80">
              {species.role === 'producer' ? 'Sunlight & soil' : 'Organic remains'}
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-xl bg-rose-950/55 px-2 py-1.5 text-[11px] ring-1 ring-rose-400/25">
          <div className="font-display text-[10.5px] font-bold text-rose-200">
            {!species.hasPredators ? '🛡️ Safe (0% risk)' : `🦁 Risk ${threatPct}%`}
          </div>
          {rel.predatorIds.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1">
              {rel.predatorIds.map((id) => {
                const d = getFoodFightDef(id);
                const pop = state.board[id]?.pop ?? 0;
                return (
                  <span
                    key={id}
                    className={clsx(
                      'inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 text-[10px] font-semibold',
                      pop > 0 ? 'bg-rose-900 text-rose-100' : 'bg-white/10 text-white/75',
                    )}
                  >
                    <span aria-hidden="true">{d?.emoji}</span>
                    <span>{d?.name ?? id}</span>
                    <span className="tabular-nums">{pop > 0 ? `×${pop}` : '(0)'}</span>
                  </span>
                );
              })}
            </div>
          ) : (
            <div className="mt-0.5 text-[10px] text-rose-100/80">Top of food chain</div>
          )}
        </div>
      </div>

      {/* Row 3: Equal-Width Action Bar (Only when playable actions exist!) */}
      {(canBoost || canShield || canKeystone) && (
        <div className="flex items-center gap-1.5 pt-0.5">
          {canBoost && (
            <button
              type="button"
              onClick={() => {
                haptic(10);
                onBoost({ kind: 'card', speciesId: species.id, surge: surgeArmed });
                onClose();
              }}
              className="dd-ff-focus dd-3d flex h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-[#15803d] px-2.5 font-display text-xs font-bold text-white [--edge:#0f582a]"
            >
              <Plus size={14} aria-hidden="true" />
              <span>Boost +{boostAmt}</span>
            </button>
          )}

          {canShield && (
            <button
              type="button"
              onClick={() => {
                haptic(8);
                onPower('adapt', species.id);
                onClose();
              }}
              className="dd-ff-focus flex h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-sky-700 px-2.5 font-display text-xs font-bold text-white"
            >
              <Shield size={13} aria-hidden="true" />
              <span>Shield</span>
            </button>
          )}

          {canKeystone && (
            <button
              type="button"
              onClick={() => {
                haptic(8);
                onPower('keystone', species.id);
                onClose();
              }}
              className="dd-ff-focus flex h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-amber-300 px-2.5 font-display text-xs font-bold text-ink"
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>Keystone</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Playable Species Hand Strip & Horizontal-Tile Multi-Column Grid:
 * - Strip Mode: Compact `128px` cards with side-by-side Portrait + Role/Pop header, Name, and inline Food-Status + Diet box.
 * - Grid Mode: Sleek horizontal 2-column deck tiles (`[38px Portrait] + [Name + Action Pill + Diet]`) using 100% of column width with zero dead air!
 */
export function HudHandStrip({
  state,
  canActNow,
  verticalGrid,
  gridView,
  trayFilter,
  selectedAction,
  onSelectAction,
  surgeArmed,
  preyRelIds,
  predRelIds,
  justPlayed,
  onHoverSpecies,
  onCommitAction,
}: {
  state: FoodFightState;
  canActNow: boolean;
  verticalGrid?: boolean;
  gridView?: boolean;
  trayFilter: TrayFilter;
  selectedAction: TurnAction | null;
  onSelectAction: (a: TurnAction | null) => void;
  surgeArmed: boolean;
  preyRelIds: string[];
  predRelIds: string[];
  justPlayed: { speciesId: string | null; wildcard: boolean };
  onHoverSpecies: (id: string | null) => void;
  onCommitAction: (a: TurnAction) => void;
}) {
  const [focusIdx, setFocusIdx] = useState(0);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const filteredTray = useMemo(() => {
    if (trayFilter === 'all') return state.tray;
    if (trayFilter === 'plants') return state.tray.filter((c) => c.role === 'producer' || c.role === 'decomposer');
    if (trayFilter === 'prey') return state.tray.filter((c) => c.role === 'primary');
    return state.tray.filter((c) => c.role === 'secondary' || c.role === 'tertiary');
  }, [state.tray, trayFilter]);

  const hasWildTile = trayFilter === 'all';
  const totalToolbarItems = filteredTray.length + (hasWildTile ? 1 : 0);
  const safeFocusIdx = focusIdx < totalToolbarItems ? focusIdx : 0;
  const isGridLayout = !!(verticalGrid || gridView);

  const moveToolbarFocus = (idx: number, key: string) => {
    if (totalToolbarItems <= 0) return;
    let next = idx;
    if (key === 'Home') next = 0;
    else if (key === 'End') next = totalToolbarItems - 1;
    else if (key === 'ArrowRight' || key === 'ArrowDown') next = (idx + 1) % totalToolbarItems;
    else if (key === 'ArrowLeft' || key === 'ArrowUp') next = (idx - 1 + totalToolbarItems) % totalToolbarItems;
    else return;
    setFocusIdx(next);
    itemRefs.current[next]?.focus();
  };

  return (
    <div
      role="toolbar"
      aria-label="Playable species hand and Wild Card"
      className={clsx(
        isGridLayout
          ? verticalGrid
            ? 'grid h-full content-start grid-cols-1 gap-1.5 overflow-y-auto overscroll-contain p-2'
            : 'grid max-h-[38dvh] grid-cols-2 gap-1.5 overflow-y-auto overscroll-contain p-2 sm:grid-cols-3 lg:grid-cols-4'
          : 'dd-scroll-x dd-ff-snap-x mx-auto flex max-w-[1340px] items-stretch gap-1.5 overflow-x-auto px-2.5 pb-2 pt-2',
      )}
    >
      {filteredTray.map((card, cardIdx) => {
        const onBoard = state.board[card.speciesId];
        const roleMeta = ROLE_META[card.role];
        const isTotemFor = state.seats.find((s) => s.totemId === card.speciesId);
        const totemBadge = isTotemFor ? SEAT_THEMES.find((t) => t.id === isTotemFor.id)?.badgeEmoji ?? '⭐' : null;
        const isSelected = selectedAction?.kind === 'card' && selectedAction.speciesId === card.speciesId;
        const isJustPlayed = justPlayed.speciesId === card.speciesId;
        const isPreyRel = preyRelIds.includes(card.speciesId);
        const isPredRel = predRelIds.includes(card.speciesId);

        const rel = getRelatedTrophicIds(state, card.speciesId);
        const needsFood = card.role !== 'producer' && card.role !== 'decomposer';
        const hasFoodReady = !needsFood || rel.preyIds.some((id) => (state.board[id]?.pop ?? 0) > 0);

        const actionObj: TurnAction = { kind: 'card', speciesId: card.speciesId, surge: surgeArmed };
        const boostAmt = surgeArmed
          ? Math.ceil((onBoard ? card.boostPop : card.introducePop) * 1.5)
          : onBoard
            ? card.boostPop
            : card.introducePop;

        return (
          <button
            key={card.speciesId}
            ref={(el) => { itemRefs.current[cardIdx] = el; }}
            type="button"
            tabIndex={safeFocusIdx === cardIdx ? 0 : -1}
            aria-disabled={!canActNow}
            aria-pressed={isSelected}
            aria-label={`${card.name} (${roleMeta.label}): ${onBoard ? `Active pop ${onBoard.pop} of ${card.carryingCap}, boost +${boostAmt}` : `Introduce +${boostAmt}, cap ${card.carryingCap}`}. ${card.dietSummary}`}
            onMouseEnter={() => onHoverSpecies(card.speciesId)}
            onMouseLeave={() => onHoverSpecies(null)}
            onFocus={() => {
              setFocusIdx(cardIdx);
              onHoverSpecies(card.speciesId);
            }}
            onBlur={() => onHoverSpecies(null)}
            onKeyDown={(e) => {
              if (
                e.key === 'ArrowRight' ||
                e.key === 'ArrowLeft' ||
                e.key === 'ArrowUp' ||
                e.key === 'ArrowDown' ||
                e.key === 'Home' ||
                e.key === 'End'
              ) {
                e.preventDefault();
                moveToolbarFocus(cardIdx, e.key);
              }
            }}
            onClick={() => {
              if (!canActNow) return;
              if (!isSelected) {
                uiSound('tick');
                haptic(5);
                onSelectAction(actionObj);
              } else {
                onCommitAction(actionObj);
              }
            }}
            style={{ ['--role' as string]: roleMeta.color }}
            className={clsx(
              'dd-ff-hud-card dd-ff-snap-card dd-ff-focus text-left',
              isGridLayout
                ? 'flex min-w-0 items-center gap-2 rounded-xl p-1.5'
                : 'flex w-[128px] shrink-0 flex-col justify-between gap-1 rounded-2xl p-1.5 sm:w-[138px]',
              isSelected && 'is-selected',
              isJustPlayed && !isSelected && 'ring-2 ring-amber-300',
              !canActNow && 'opacity-60',
              isPreyRel && 'ring-2 ring-emerald-400',
              isPredRel && 'ring-2 ring-rose-400',
            )}
          >
            {isGridLayout ? (
              /* ---- GRID / SIDE-RAIL MODE: Sleek Horizontal Card Tile (Zero Dead Space!) ---- */
              <>
                <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#fffdf8] shadow-inner">
                  {isVirtualSpecies(card.speciesId) ? (
                    <VirtualProducerArt id={card.speciesId} size={30} />
                  ) : (
                    <AssetThumb id={card.speciesId} emoji={card.emoji} size={34} />
                  )}
                  {isTotemFor && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full text-[9px] text-white ring-1 ring-white"
                      style={{ backgroundColor: isTotemFor.color }}
                    >
                      {totemBadge}
                    </span>
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-1">
                    <span className="font-display text-[11px] font-bold leading-tight text-white">
                      {card.name}
                    </span>
                    <span
                      className={clsx(
                        'shrink-0 rounded px-1 py-0.5 font-display text-[9.5px] font-bold leading-none tabular-nums',
                        onBoard ? 'bg-emerald-800 text-white' : 'bg-amber-300 text-ink',
                      )}
                    >
                      +{boostAmt}{onBoard ? ` · ${onBoard.pop}/${card.carryingCap}` : ''}
                    </span>
                  </span>

                  <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[9.5px] font-semibold leading-tight text-white/85">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: roleMeta.color }} aria-hidden="true" />
                    {needsFood && (
                      <span className={hasFoodReady ? 'font-bold text-emerald-300' : 'font-bold text-amber-200'}>
                        {hasFoodReady ? '✓' : '⚠️'}
                      </span>
                    )}
                    <span>{card.dietSummary}</span>
                  </span>
                </span>
              </>
            ) : (
              /* ---- STRIP MODE: Tight 3-Zone Card (Portrait+Stats | Name | Inline Diet) ---- */
              <>
                <span className="flex w-full items-center gap-1.5">
                  <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#fffdf8] shadow-inner">
                    {isVirtualSpecies(card.speciesId) ? (
                      <VirtualProducerArt id={card.speciesId} size={28} />
                    ) : (
                      <AssetThumb id={card.speciesId} emoji={card.emoji} size={32} />
                    )}
                    {isTotemFor && (
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full text-[9px] text-white ring-1 ring-white"
                        style={{ backgroundColor: isTotemFor.color }}
                      >
                        {totemBadge}
                      </span>
                    )}
                  </span>

                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 font-display text-[9.5px] font-bold text-white/90">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: roleMeta.color }} aria-hidden="true" />
                        {ROLE_SHORT[card.role]}
                      </span>
                      {(isPreyRel || isPredRel) && (
                        <span
                          className={clsx(
                            'rounded px-1 text-[8.5px] font-bold',
                            isPreyRel ? 'bg-emerald-800 text-white' : 'bg-rose-800 text-white',
                          )}
                        >
                          {isPreyRel ? 'Food' : 'Risk'}
                        </span>
                      )}
                    </span>

                    <span className="flex items-center gap-1">
                      <span
                        className={clsx(
                          'rounded px-1 py-0.5 font-display text-[10px] font-bold leading-none tabular-nums',
                          onBoard ? 'bg-emerald-800 text-white' : 'bg-amber-300 text-ink',
                        )}
                      >
                        {onBoard ? `+${boostAmt}` : `New +${boostAmt}`}
                      </span>
                      <span className="font-display text-[9.5px] font-bold text-white/85 tabular-nums">
                        {onBoard ? `${onBoard.pop}/${card.carryingCap}` : `/${card.carryingCap}`}
                      </span>
                    </span>
                  </span>
                </span>

                <span className="block w-full font-display text-[11.5px] font-bold leading-tight text-white">
                  {card.name}
                </span>

                <span className="block w-full rounded-lg bg-black/35 px-1.5 py-1 text-[9.5px] font-semibold leading-tight text-white/90">
                  {needsFood && (
                    <span className={clsx('mr-1 font-bold', hasFoodReady ? 'text-emerald-300' : 'text-amber-200')}>
                      {hasFoodReady ? '✓' : '⚠️'}
                    </span>
                  )}
                  <span>{card.dietSummary}</span>
                </span>
              </>
            )}
          </button>
        );
      })}

      {/* Wild Card Tile */}
      {hasWildTile && (
        <button
          ref={(el) => { itemRefs.current[filteredTray.length] = el; }}
          type="button"
          tabIndex={safeFocusIdx === filteredTray.length ? 0 : -1}
          aria-disabled={!canActNow}
          aria-pressed={selectedAction?.kind === 'wildcard'}
          aria-label="Play Wild Card (W): trigger a random weather or habitat event"
          onFocus={() => setFocusIdx(filteredTray.length)}
          onKeyDown={(e) => {
            if (
              e.key === 'ArrowRight' ||
              e.key === 'ArrowLeft' ||
              e.key === 'ArrowUp' ||
              e.key === 'ArrowDown' ||
              e.key === 'Home' ||
              e.key === 'End'
            ) {
              e.preventDefault();
              moveToolbarFocus(filteredTray.length, e.key);
            }
          }}
          onClick={() => {
            if (!canActNow) return;
            if (selectedAction?.kind !== 'wildcard') {
              uiSound('tick');
              haptic(5);
              onSelectAction({ kind: 'wildcard' });
            } else {
              onCommitAction({ kind: 'wildcard' });
            }
          }}
          className={clsx(
            'dd-ff-wildcard dd-ff-snap-card dd-ff-focus text-left',
            isGridLayout
              ? 'flex min-w-0 items-center gap-2 rounded-xl p-1.5'
              : 'flex w-[128px] shrink-0 flex-col justify-between gap-1 rounded-2xl p-2 sm:w-[138px]',
            selectedAction?.kind === 'wildcard' && 'is-selected',
            justPlayed.wildcard && selectedAction?.kind !== 'wildcard' && 'ring-2 ring-amber-300',
            !canActNow && 'opacity-60',
          )}
        >
          {isGridLayout ? (
            <>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-black/25 text-xl" aria-hidden="true">
                🎲
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-1">
                  <span className="font-display text-[11px] font-bold text-white">Wild Card</span>
                  <span className="rounded bg-black/35 px-1 py-0.5 font-display text-[9px] font-bold text-amber-200">Shock</span>
                </span>
                <span className="mt-0.5 block text-[9.5px] font-semibold leading-tight text-white/90">
                  Weather, bloom, or migration
                </span>
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-black/25 text-xl" aria-hidden="true">
                  🎲
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-[9.5px] font-bold uppercase text-amber-200">Event</span>
                  <span className="block font-display text-xs font-bold leading-tight text-white">Wild Card</span>
                </span>
              </span>
              <span className="rounded-lg bg-black/30 px-1.5 py-1 text-[9.5px] font-semibold leading-tight text-white/95">
                Rainstorm, bloom, drought, or migration!
              </span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

/**
 * Compact 3-Column Tactical Powers View inside the HUD Dock:
 * Always places Surge, Shield, and Keystone side-by-side in 3 equal columns even on mobile!
 */
export function HudPowersStrip({
  state,
  activeSeat,
  surgeArmed,
  targetingPower,
  onToggleSurge,
  onTogglePowerTarget,
  onCommitPower,
  onBack,
}: {
  state: FoodFightState;
  activeSeat: PlayerSeat;
  surgeArmed: boolean;
  targetingPower: 'adapt' | 'keystone' | null;
  onToggleSurge: () => void;
  onTogglePowerTarget: (p: 'adapt' | 'keystone' | null) => void;
  onCommitPower: (power: 'adapt' | 'keystone', targetId: string) => void;
  onBack: () => void;
}) {
  const boardTargets = useMemo(() => {
    if (!targetingPower) return [];
    return Object.values(state.board).filter((sp) => {
      if (sp.pop <= 0) return false;
      if (targetingPower === 'adapt') return sp.shieldTurns <= 0;
      const isTotem = state.seats.some((s) => s.totemId === sp.id);
      return !isTotem && !sp.keystoneOwner;
    });
  }, [state.board, state.seats, targetingPower]);

  return (
    <div className="max-h-[38dvh] space-y-1.5 overflow-y-auto overscroll-contain px-2.5 py-2 text-white">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[11px] font-bold uppercase tracking-wider text-amber-300">
          ⚡ Ranger Powers ({activeSeat.name})
        </span>
        <button
          type="button"
          onClick={onBack}
          className="dd-ff-focus flex h-7 items-center gap-1 rounded-lg bg-white/12 px-2 font-display text-[11px] font-bold text-white hover:bg-white/20"
        >
          <ArrowLeft size={13} aria-hidden="true" /> Cards
        </button>
      </div>

      {/* 3 Equal Columns Even on Mobile — Zero Full-Width Vertical Bloat! */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          aria-pressed={surgeArmed}
          disabled={activeSeat.powersLeft.surge <= 0}
          onClick={() => {
            uiSound('tick');
            onToggleSurge();
            onBack();
          }}
          className={clsx(
            'dd-ff-focus flex min-w-0 flex-col justify-between gap-1 rounded-xl p-2 text-left transition disabled:opacity-35',
            surgeArmed ? 'bg-amber-300 text-ink shadow' : 'bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15',
          )}
        >
          <span className="font-display text-[11px] font-bold leading-tight">
            ⚡ Surge ({activeSeat.powersLeft.surge})
          </span>
          <span className={clsx('text-[10px] leading-tight', surgeArmed ? 'text-ink/85' : 'text-white/85')}>
            Next card ×1.5 pop
          </span>
        </button>

        <button
          type="button"
          aria-pressed={targetingPower === 'adapt'}
          disabled={activeSeat.powersLeft.adapt <= 0 || Object.keys(state.board).length === 0}
          onClick={() => {
            uiSound('tick');
            onTogglePowerTarget(targetingPower === 'adapt' ? null : 'adapt');
          }}
          className={clsx(
            'dd-ff-focus flex min-w-0 flex-col justify-between gap-1 rounded-xl p-2 text-left transition disabled:opacity-35',
            targetingPower === 'adapt' ? 'bg-sky-300 text-ink shadow' : 'bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15',
          )}
        >
          <span className="font-display text-[11px] font-bold leading-tight">
            🛡️ Shield ({activeSeat.powersLeft.adapt})
          </span>
          <span className={clsx('text-[10px] leading-tight', targetingPower === 'adapt' ? 'text-ink/85' : 'text-white/85')}>
            +1 pop, ½ loss (2r)
          </span>
        </button>

        <button
          type="button"
          aria-pressed={targetingPower === 'keystone'}
          disabled={activeSeat.powersLeft.keystone <= 0 || Object.keys(state.board).length === 0}
          onClick={() => {
            uiSound('tick');
            onTogglePowerTarget(targetingPower === 'keystone' ? null : 'keystone');
          }}
          className={clsx(
            'dd-ff-focus flex min-w-0 flex-col justify-between gap-1 rounded-xl p-2 text-left transition disabled:opacity-35',
            targetingPower === 'keystone' ? 'bg-emerald-300 text-ink shadow' : 'bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15',
          )}
        >
          <span className="font-display text-[11px] font-bold leading-tight">
            🌟 Keystone ({activeSeat.powersLeft.keystone})
          </span>
          <span className={clsx('text-[10px] leading-tight', targetingPower === 'keystone' ? 'text-ink/85' : 'text-white/85')}>
            +2 pts/link (3r)
          </span>
        </button>
      </div>

      {targetingPower && (
        <div className="rounded-xl bg-black/35 p-2 ring-1 ring-white/10">
          <div className="mb-1 font-display text-[11px] font-bold text-amber-200">
            {targetingPower === 'adapt' ? 'Tap species to Shield:' : 'Tap non-totem species for Keystone:'}
          </div>
          {boardTargets.length === 0 ? (
            <p className="text-[11px] text-white/80">No eligible species on the board right now.</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {boardTargets.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    onCommitPower(targetingPower, sp.id);
                    onBack();
                  }}
                  className="dd-ff-focus flex items-center gap-1 rounded-lg bg-amber-300 px-2.5 py-1 font-display text-[11px] font-bold text-ink shadow"
                >
                  <span>{sp.emoji}</span>
                  <span>{sp.name}</span>
                  <span className="tabular-nums">×{sp.pop}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 2-Column Mobile Trophic Web Inspector (`🕸️ Web` mode):
 * Places 2 species side-by-side per row on phones (`grid-cols-2`) so rows never sit 55% empty!
 */
export function HudWebStrip({
  state,
  focusSpeciesId,
  preyRelIds,
  predRelIds,
  onHoverSpecies,
  onSelectSpecies,
}: {
  state: FoodFightState;
  focusSpeciesId: string | null;
  preyRelIds: string[];
  predRelIds: string[];
  onHoverSpecies: (id: string | null) => void;
  onSelectSpecies: (id: string) => void;
}) {
  const layout = useMemo(() => computeBoardLayout(state, true), [state]);
  const turnFx = useMemo(() => computeTurnFx(state), [state]);
  const predSet = useMemo(() => new Set(predRelIds), [predRelIds]);
  const preySet = useMemo(() => new Set(preyRelIds), [preyRelIds]);

  const totemOwnersBySpecies = useMemo(() => {
    const map = new Map<string, PlayerSeat[]>();
    for (const s of state.seats) {
      const list = map.get(s.totemId) ?? [];
      list.push(s);
      map.set(s.totemId, list);
    }
    return map;
  }, [state.seats]);

  if (layout.rows.length === 0) {
    return (
      <div className="grid min-h-[108px] place-items-center px-4 py-3 text-center font-display text-xs font-bold text-amber-200">
        Habitat empty — play a Producer card from Cards to start the food chain!
      </div>
    );
  }

  return (
    <div className="max-h-[38dvh] space-y-1.5 overflow-y-auto overscroll-contain px-2.5 py-2 text-white">
      {state.config.ruleset === 'expanded' && (
        <div className="flex items-center justify-between rounded-xl bg-emerald-950/60 px-2.5 py-1 text-[11px] ring-1 ring-emerald-400/25">
          <span className="font-display font-bold text-emerald-200">♻️ Habitat Nutrients</span>
          <span className="font-display font-bold tabular-nums text-white">{state.nutrientPool}%</span>
        </div>
      )}

      {layout.rows.map((r) => (
        <div key={r.level} className="rounded-xl bg-white/[0.05] p-1.5 ring-1 ring-white/10">
          <div className="mb-1 px-0.5 font-display text-[10px] font-bold uppercase tracking-wider text-amber-200">
            {r.shortLabel}
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
            {r.nodes.map((n) => {
              const sp = state.board[n.id];
              if (!sp) return null;
              const diff = state.turnIndex > 0 ? sp.pop - sp.prevPop : 0;
              const foodPct = Math.round(sp.foodRatio * 100);
              const threatPct = Math.round(sp.threatRatio * 100);
              return (
                <div
                  key={`${sp.id}-${state.turnIndex}`}
                  className="flex min-w-0 items-center gap-1.5 rounded-lg bg-black/30 p-1 ring-1 ring-white/10 transition hover:bg-white/10"
                >
                  <SpeciesRingNode
                    species={sp}
                    compact
                    hideLabel
                    owners={totemOwnersBySpecies.get(sp.id) ?? []}
                    animState={turnFx.boonIds.has(sp.id) ? 'boon' : turnFx.hitIds.has(sp.id) ? 'hit' : null}
                    isFocused={focusSpeciesId === sp.id}
                    relationHighlight={predSet.has(sp.id) ? 'predator' : preySet.has(sp.id) ? 'prey' : null}
                    targetingPower={null}
                    onHover={onHoverSpecies}
                    onSelect={onSelectSpecies}
                  />
                  <button
                    type="button"
                    onClick={() => onSelectSpecies(sp.id)}
                    className="dd-ff-focus min-w-0 flex-1 rounded py-0.5 text-left"
                  >
                    <span className="block font-display text-[11px] font-bold leading-tight text-white">
                      {sp.name}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[9.5px] font-bold tabular-nums">
                      <span className="text-amber-200">
                        ×{sp.pop}{diff !== 0 ? `(${diff > 0 ? `+${diff}` : diff})` : ''}
                      </span>
                      <span className="text-emerald-300">🍽️{foodPct}%</span>
                      <span className="text-rose-300">{!sp.hasPredators ? '🛡️' : `🦁${threatPct}%`}</span>
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Compact Chronological Round History (`📜 Rounds` mode).
 */
export function HudLogStrip({
  state,
  pace,
  onPaceChange,
  onReplayLast,
}: {
  state: FoodFightState;
  pace: TurnPace;
  onPaceChange: (p: TurnPace) => void;
  onReplayLast: () => void;
}) {
  const entries = useMemo(() => [...state.turnLog].reverse(), [state.turnLog]);

  return (
    <div className="flex max-h-[38dvh] min-h-[144px] flex-col gap-1.5 px-2.5 py-2 text-white">
      <div className="flex items-center justify-between gap-2">
        <div role="group" aria-label="Recap speed" className="flex items-center gap-0.5 rounded-xl bg-white/10 p-0.5">
          {(['step', 'normal', 'fast'] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={pace === p}
              onClick={() => onPaceChange(p)}
              className={clsx(
                'dd-ff-focus flex h-6.5 items-center gap-1 rounded-lg px-2 font-display text-[10.5px] font-bold transition',
                pace === p ? 'bg-amber-300 text-ink' : 'text-white/85 hover:bg-white/10',
              )}
            >
              <span aria-hidden="true">{PACE_LABELS[p].emoji}</span>
              <span>{PACE_LABELS[p].label}</span>
            </button>
          ))}
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={onReplayLast}
            className="dd-ff-focus flex h-6.5 items-center gap-1 rounded-lg bg-white/12 px-2.5 font-display text-[10.5px] font-bold text-amber-200 hover:bg-white/20"
          >
            <RotateCcw size={12} aria-hidden="true" />
            <span>Replay</span>
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl bg-black/30 p-2 ring-1 ring-white/10">
        {entries.length === 0 ? (
          <p className="py-5 text-center text-xs font-semibold text-white/80">
            No turns played yet — select a card to start Round 1!
          </p>
        ) : (
          <ol className="space-y-1.5 text-[11.5px]">
            {entries.map((t) => (
              <li key={t.turnIndex} className="rounded-lg bg-white/[0.05] px-2 py-1.5 ring-1 ring-white/8">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="rounded bg-amber-300 px-1.5 py-0.2 font-display text-[10px] font-bold text-ink">
                    R{t.round}·T{t.turnIndex}
                  </span>
                  <div className="flex flex-wrap gap-1 text-[10px] font-bold tabular-nums">
                    {t.scoreDeltas.map((s) => {
                      const diff = s.to - s.from;
                      return (
                        <span key={s.seatId} className="rounded bg-white/10 px-1.5 py-0.2">
                          {s.badgeEmoji} {s.to}{diff !== 0 ? `(${diff > 0 ? `+${diff}` : diff})` : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-1 font-semibold leading-snug text-white">
                  {t.actionEvents.map((a) => `🃏 ${a.message}`).join(' · ')}
                </div>

                {t.chainEvents.length > 0 && (
                  <div className="mt-0.5 text-[11px] leading-snug text-white/85">
                    {t.chainEvents.map((c) => c.message).join(' · ')}
                  </div>
                )}

                {t.popDeltas.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-bold tabular-nums">
                    {t.popDeltas.map((pd) => {
                      const diff = pd.to - pd.from;
                      return (
                        <span
                          key={pd.id}
                          className={clsx(
                            'rounded px-1.5 py-0.2',
                            diff > 0 ? 'bg-emerald-950 text-emerald-200' : 'bg-rose-950 text-rose-200',
                          )}
                        >
                          {pd.emoji} {pd.name} {pd.from}→{pd.to}
                        </span>
                      );
                    })}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
