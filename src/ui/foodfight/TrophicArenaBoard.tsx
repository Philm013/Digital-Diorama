import { clsx } from 'clsx';
import { useMemo } from 'react';
import type { LinkKind, WebEdge, WebNode } from '../../assets/foodweb';
import { isVirtualSpecies } from '../../foodfight/deck';
import { buildBoardWeb } from '../../foodfight/engine';
import { SEAT_THEMES, type BoardSpecies, type FoodFightState, type PlayerSeat, type ViewMode } from '../../foodfight/types';
import { AssetThumb } from '../AssetThumb';
import { haptic, uiSound } from '../feedback';

const FEEDING_EDGES: LinkKind[] = ['eats', 'eggs', 'scavenges'];

interface NodePos {
  x: number;
  y: number;
}

export interface BoardLayout {
  W: number;
  H: number;
  pos: Map<string, NodePos>;
  rows: { level: number; y: number; label: string; shortLabel: string; nodes: WebNode[] }[];
  edges: WebEdge[];
}

export function computeBoardLayout(state: FoodFightState, compact: boolean): BoardLayout {
  const web = buildBoardWeb(state.board);
  const speciesNodes = web.nodes.filter((n) => !n.source && state.board[n.id]);

  const byRow = new Map<number, WebNode[]>();
  for (const n of speciesNodes) {
    const sp = state.board[n.id];
    const lvl = sp.role === 'decomposer' ? 0 : sp.role === 'producer' ? 1 : Math.max(2, Math.min(4, n.level));
    const list = byRow.get(lvl) ?? [];
    list.push(n);
    byRow.set(lvl, list);
  }

  const positiveRows = [...byRow.keys()].filter((l) => l >= 1).sort((a, b) => b - a);
  const allRows = byRow.has(0) ? [...positiveRows, 0] : positiveRows;

  const widest = Math.max(2, ...[...byRow.values()].map((l) => l.length));
  const nodeSpacing = compact ? 118 : 140;
  const W = Math.max(compact ? 380 : 640, widest * nodeSpacing + (compact ? 68 : 116));
  const ROW_GAP = compact ? 108 : 122;
  const topPad = compact ? 52 : 64;
  const H = Math.max(compact ? 228 : 284, topPad + Math.max(0, allRows.length - 1) * ROW_GAP + (compact ? 76 : 86));

  const rowY = new Map<number, number>();
  allRows.forEach((lvl, idx) => rowY.set(lvl, topPad + idx * ROW_GAP));

  const visibleEdges = web.edges.filter(
    (e) => (FEEDING_EDGES.includes(e.kind) || e.kind === 'recycles') && state.board[e.from] && state.board[e.to],
  );

  // Barycentric sweep to minimize crossed trophic lines.
  const order = new Map<number, WebNode[]>();
  for (const [lvl, list] of byRow.entries()) {
    order.set(lvl, [...list].sort((a, b) => a.name.localeCompare(b.name)));
  }
  const normIdx = new Map<string, number>();
  const syncIdx = () => {
    for (const list of order.values()) {
      list.forEach((n, i) => normIdx.set(n.id, (i + 0.5) / list.length));
    }
  };
  syncIdx();

  const neighbors = new Map<string, string[]>();
  for (const e of visibleEdges) {
    (neighbors.get(e.from) ?? neighbors.set(e.from, []).get(e.from)!).push(e.to);
    (neighbors.get(e.to) ?? neighbors.set(e.to, []).get(e.to)!).push(e.from);
  }

  for (let pass = 0; pass < 6; pass++) {
    const seq = pass % 2 === 0 ? allRows : [...allRows].reverse();
    for (const lvl of seq) {
      const list = order.get(lvl)!;
      const scored = list.map((n) => {
        const nb = (neighbors.get(n.id) ?? []).map((id) => normIdx.get(id)).filter((v): v is number => v !== undefined);
        const k = nb.length ? nb.reduce((s, v) => s + v, 0) / nb.length : (normIdx.get(n.id) ?? 0.5);
        return { n, k };
      });
      scored.sort((a, b) => a.k - b.k);
      order.set(lvl, scored.map((x) => x.n));
      syncIdx();
    }
  }

  const pos = new Map<string, NodePos>();
  for (const [lvl, list] of order.entries()) {
    const sidePad = compact ? 48 : 110;
    const gap = Math.min(nodeSpacing + 8, (W - sidePad) / Math.max(1, list.length));
    const y = rowY.get(lvl)!;
    list.forEach((n, i) => {
      pos.set(n.id, { x: W / 2 + (i - (list.length - 1) / 2) * gap, y });
    });
  }

  const topLvl = positiveRows[0] ?? 4;
  const rows = allRows.map((lvl) => ({
    level: lvl,
    y: rowY.get(lvl)!,
    nodes: order.get(lvl) ?? [],
    shortLabel: lvl === 0 ? '🍄 Fungi' : lvl === 1 ? '🌱 Plants' : lvl === 2 ? '🐇 Grazers' : lvl === topLvl && lvl >= 3 ? '🦁 Top' : '🦊 Hunters',
    label:
      lvl === 0
        ? 'Decomposers (Nutrient Recyclers)'
        : lvl === 1
          ? 'Producers (Sunlight & Plankton)'
          : lvl === 2
            ? 'Primary Consumers'
            : lvl === topLvl && lvl >= 3
              ? 'Top Predators'
              : 'Secondary Consumers',
  }));

  return { W, H, pos, rows, edges: visibleEdges };
}

function connectorPath(a: NodePos, b: NodePos, r: number): { d: string; endX: number; endY: number } {
  if (Math.abs(a.y - b.y) < 2) {
    const lift = 30 + Math.min(36, Math.abs(a.x - b.x) * 0.16);
    const endX = b.x;
    const endY = b.y - r;
    return {
      d: `M${a.x},${a.y - r} C${a.x},${a.y - r - lift} ${b.x},${b.y - r - lift} ${endX},${endY}`,
      endX,
      endY,
    };
  }
  const goingUp = b.y < a.y;
  const startY = a.y + (goingUp ? -r : r);
  const endY = b.y + (goingUp ? r : -r);
  const midY = (startY + endY) / 2;
  return {
    d: `M${a.x},${startY} C${a.x},${midY} ${b.x},${midY} ${b.x},${endY}`,
    endX: b.x,
    endY,
  };
}

/** Crisp inline SVG artwork for Phytoplankton & Marine Algae virtual producer cards/nodes. */
export function VirtualProducerArt({ id, size = 38 }: { id: string; size?: number }) {
  if (id === 'ff:plankton') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <circle cx="24" cy="24" r="18" fill="#0ea5e9" fillOpacity="0.2" stroke="#38bdf8" strokeWidth="2" />
        <circle cx="17" cy="19" r="5" fill="#34d399" stroke="#065f46" strokeWidth="1.5" />
        <circle cx="30" cy="17" r="3.8" fill="#a3e635" stroke="#365314" strokeWidth="1.5" />
        <ellipse cx="26" cy="30" rx="6.5" ry="4" fill="#2dd4bf" stroke="#115e59" strokeWidth="1.5" />
        <circle cx="16" cy="31" r="2.5" fill="#fde047" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M16 40 C12 30, 20 22, 15 11 C21 17, 23 27, 20 40 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.5" />
      <path d="M25 40 C22 27, 31 19, 26 8 C33 16, 33 28, 29 40 Z" fill="#16a34a" stroke="#14532d" strokeWidth="1.5" />
      <path d="M33 40 C31 32, 38 25, 35 16 C40 22, 40 31, 36 40 Z" fill="#4ade80" stroke="#14532d" strokeWidth="1.5" />
    </svg>
  );
}

export function computeTurnFx(state: FoodFightState) {
  const boonIds = new Set<string>();
  const hitIds = new Set<string>();
  const activeEatingPairs = new Set<string>();

  for (const ev of state.lastEvents) {
    if ((ev.kind === 'introduce' || ev.kind === 'boost' || ev.kind === 'boom' || ev.kind === 'power') && ev.speciesId) {
      boonIds.add(ev.speciesId);
    }
    if ((ev.kind === 'starve' || ev.kind === 'eat') && (ev.preyId || ev.speciesId)) {
      hitIds.add(ev.preyId ?? ev.speciesId!);
    }
    if (ev.kind === 'eat' && ev.preyId && ev.speciesId) {
      activeEatingPairs.add(`${ev.preyId}->${ev.speciesId}`);
      boonIds.add(ev.speciesId);
    }
  }
  return { boonIds, hitIds, activeEatingPairs };
}

export interface TrophicArenaBoardProps {
  state: FoodFightState;
  wide: boolean;
  viewMode: ViewMode;
  focusSpeciesId: string | null;
  highlightPredatorIds: string[];
  highlightPreyIds: string[];
  targetingPower: 'adapt' | 'keystone' | null;
  onHoverSpecies: (id: string | null) => void;
  onSelectNode: (id: string) => void;
}

/**
 * Full interactive SVG Trophic Web rendered inside the center Viewport when `viewMode === 'board2d'`
 * or on wide screens in `hybrid` mode. Uses 100% of the Viewport's own flex box!
 */
export function TrophicArenaBoard({
  state,
  wide,
  viewMode,
  focusSpeciesId,
  highlightPredatorIds,
  highlightPreyIds,
  targetingPower,
  onHoverSpecies,
  onSelectNode,
}: TrophicArenaBoardProps) {
  const compactGraph = !wide;
  const layout = useMemo(() => computeBoardLayout(state, compactGraph), [state, compactGraph]);
  const speciesList = Object.values(state.board).filter((s) => s.pop > 0);

  const totemOwnersBySpecies = useMemo(() => {
    const map = new Map<string, PlayerSeat[]>();
    for (const s of state.seats) {
      const list = map.get(s.totemId) ?? [];
      list.push(s);
      map.set(s.totemId, list);
    }
    return map;
  }, [state.seats]);

  const turnFx = useMemo(() => computeTurnFx(state), [state]);
  const predSet = useMemo(() => new Set(highlightPredatorIds), [highlightPredatorIds]);
  const preySet = useMemo(() => new Set(highlightPreyIds), [highlightPreyIds]);

  // Only render the full node-link visor when explicitly toggled (`board2d` or wide `hybrid`).
  if (viewMode === 'cinema3d' || (!wide && viewMode === 'hybrid')) return null;

  const nodeR = compactGraph ? 31 : 39;

  return (
    <div
      className={clsx(
        'absolute inset-0 z-10 flex flex-col items-center justify-center overflow-hidden px-2 pb-[218px] pt-[92px]',
        viewMode === 'board2d' ? 'dd-ff-board-visor pointer-events-auto' : 'pointer-events-none',
      )}
    >
      <div
        tabIndex={0}
        className={clsx(
          'dd-ff-focus relative max-h-full w-full max-w-4xl overflow-auto overscroll-contain rounded-3xl p-2 sm:p-3',
          viewMode === 'hybrid' ? 'dd-ff-board-hybrid pointer-events-none' : 'bg-[#121e17]/75 shadow-2xl ring-1 ring-white/15 pointer-events-auto',
        )}
      >
        {targetingPower && (
          <div className="pointer-events-auto mx-auto mb-2 max-w-md rounded-2xl bg-amber-300 px-3.5 py-1.5 text-center font-display text-xs font-bold text-ink shadow">
            {targetingPower === 'adapt'
              ? '🛡️ Tap an active species on the web to grant a 2-round Adaptation Shield (+1 pop)'
              : '🌟 Tap a non-totem species on the web to crown it a Keystone Species'}
          </div>
        )}

        {speciesList.length === 0 ? (
          <div className="pointer-events-auto mx-auto my-8 max-w-sm rounded-2xl bg-[#1b2a22]/90 p-5 text-center text-white shadow-lg ring-1 ring-white/15">
            <p className="font-display text-base font-bold">The habitat is empty!</p>
            <p className="mt-1 text-xs text-white/85">Play a Producer card from the deck to spark new life.</p>
          </div>
        ) : (
          <div className="relative mx-auto" style={{ width: '100%', minWidth: compactGraph ? 320 : Math.min(540, layout.W * 0.76) }}>
            <svg
              viewBox={`0 0 ${layout.W} ${layout.H}`}
              className="block h-auto w-full select-none"
              role="img"
              aria-label={`Active habitat food web with ${speciesList.length} species and ${layout.edges.length} feeding links`}
            >
              <title>Active Food Fight Trophic Web</title>
              {layout.rows.map((r) => (
                <g key={r.level}>
                  <line
                    x1={18}
                    x2={layout.W - 18}
                    y1={r.y}
                    y2={r.y}
                    stroke="rgba(255,255,255,0.16)"
                    strokeDasharray="4 6"
                  />
                  <text
                    x={18}
                    y={r.y - (compactGraph ? 32 : 42)}
                    fontSize={compactGraph ? '10' : '11'}
                    fontWeight="700"
                    fill="#f3f7f4"
                  >
                    {compactGraph ? r.shortLabel : r.label}
                  </text>
                </g>
              ))}

              {layout.edges.map((e, idx) => {
                const a = layout.pos.get(e.from);
                const b = layout.pos.get(e.to);
                if (!a || !b) return null;
                const { d, endX, endY } = connectorPath(a, b, nodeR);
                const isPreyLink = focusSpeciesId === e.to && preySet.has(e.from);
                const isPredLink = focusSpeciesId === e.from && predSet.has(e.to);
                const isEatingThisTurn = turnFx.activeEatingPairs.has(`${e.from}->${e.to}`);
                const highlighted = isPreyLink || isPredLink || isEatingThisTurn;
                const strokeColor = isPreyLink
                  ? '#4ade80'
                  : isPredLink
                    ? '#f87171'
                    : isEatingThisTurn
                      ? '#fde047'
                      : '#fffdf8';

                return (
                  <g key={`${e.from}->${e.to}-${idx}`} opacity={focusSpeciesId && !highlighted ? 0.35 : 0.96}>
                    <path d={d} fill="none" stroke="rgba(15,23,18,0.62)" strokeWidth={highlighted ? 6 : 4.2} strokeLinecap="round" />
                    <path
                      d={d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={highlighted ? 3.2 : 2.1}
                      strokeDasharray={e.kind === 'recycles' ? '5 4' : undefined}
                      strokeLinecap="round"
                    />
                    {(highlighted || e.kind === 'eats') && (
                      <path
                        d={d}
                        fill="none"
                        stroke={isEatingThisTurn ? '#fbbf24' : '#86efac'}
                        strokeWidth={isEatingThisTurn ? 3.5 : 2}
                        strokeOpacity={highlighted ? 0.95 : 0.45}
                        className="dd-ff-energy-pulse"
                      />
                    )}
                    <circle cx={endX} cy={endY} r={highlighted ? 4.6 : 3.4} fill={strokeColor} stroke="#142019" strokeWidth="1.4" />
                  </g>
                );
              })}
            </svg>

            {speciesList.map((sp) => {
              const p = layout.pos.get(sp.id);
              if (!p) return null;
              const owners = totemOwnersBySpecies.get(sp.id) ?? [];

              return (
                <div
                  key={sp.id}
                  style={{
                    left: `${(p.x / layout.W) * 100}%`,
                    top: `${(p.y / layout.H) * 100}%`,
                  }}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
                >
                  <SpeciesRingNode
                    key={`${sp.id}-${state.turnIndex}`}
                    species={sp}
                    compact={compactGraph}
                    owners={owners}
                    animState={turnFx.boonIds.has(sp.id) ? 'boon' : turnFx.hitIds.has(sp.id) ? 'hit' : null}
                    isFocused={focusSpeciesId === sp.id}
                    relationHighlight={predSet.has(sp.id) ? 'predator' : preySet.has(sp.id) ? 'prey' : null}
                    targetingPower={targetingPower}
                    onHover={onHoverSpecies}
                    onSelect={onSelectNode}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Circular species token framed by dual semicircular status gauges:
 * - Top 180° arc: tan "NO PRED" when unthreatened, or red "PRED" / "GRAZE" pressure fill.
 * - Bottom 180° arc: green "FOOD" / "HEALTH" sufficiency fill.
 * - 12 o'clock integer population count + persistent last-turn +/- delta badge.
 */
export function SpeciesRingNode({
  species,
  compact,
  hideLabel,
  owners,
  animState,
  isFocused,
  relationHighlight,
  targetingPower,
  onHover,
  onSelect,
}: {
  species: BoardSpecies;
  compact?: boolean;
  hideLabel?: boolean;
  owners: PlayerSeat[];
  animState: 'boon' | 'hit' | null;
  isFocused: boolean;
  relationHighlight: 'predator' | 'prey' | null;
  targetingPower: 'adapt' | 'keystone' | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const box = compact ? 58 : 82;
  const cx = box / 2;
  const R = compact ? 22.5 : 32;
  const innerR = compact ? 19 : 27.5;
  const strokeW = compact ? 5.2 : 7.2;
  const halfCirc = Math.PI * R;

  const threatPct = Math.round(species.threatRatio * 100);
  const foodPct = Math.round(species.foodRatio * 100);
  const threatLen = (species.threatRatio * halfCirc).toFixed(1);
  const foodLen = (species.foodRatio * halfCirc).toFixed(1);

  const topLabel = !species.hasPredators
    ? 'NO PRED'
    : species.role === 'producer'
      ? `GRAZE ${threatPct}%`
      : `PRED ${threatPct}%`;
  const bottomLabel = species.role === 'producer' ? `HLTH ${foodPct}%` : `FOOD ${foodPct}%`;
  const delta = species.pop - species.prevPop;
  const owner = owners[0];
  const ownerTheme = owner ? SEAT_THEMES.find((t) => t.id === owner.id) : undefined;

  const ariaSummary = `${species.name}: population ${species.pop}${delta !== 0 ? ` (${delta > 0 ? '+' : ''}${delta} this turn)` : ''}. ${
    owner ? `${owner.name} totem. ` : ''
  }${!species.hasPredators ? 'No active predators' : `${species.role === 'producer' ? 'Grazing' : 'Predation'} pressure ${threatPct}%`}, ${
    species.role === 'producer' ? 'Health' : 'Food supply'
  } ${foodPct}%. Tap to inspect or boost.`;

  const inner = (
    <>
      {delta !== 0 && (
        <span
          aria-hidden="true"
          className={clsx(
            'dd-ff-float-up pointer-events-none absolute -left-1 -top-1 z-20 rounded-full px-1.5 py-0.5 font-display text-[10px] font-bold leading-none shadow-md ring-1 ring-white/50',
            delta > 0 ? 'bg-emerald-800 text-white' : 'bg-rose-700 text-white',
          )}
        >
          {delta > 0 ? `+${delta}` : delta}
        </span>
      )}

      <div className="relative" style={{ width: box, height: box }}>
        <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} aria-hidden="true" focusable="false" className="drop-shadow-[0_3px_6px_rgba(0,0,0,0.3)]">
          {owner && (
            <circle cx={cx} cy={cx} r={cx - 1.8} fill="none" stroke={owner.color} strokeWidth="2.4" strokeDasharray="4 3" />
          )}

          <circle cx={cx} cy={cx} r={innerR} fill="#fffdf8" />

          {/* TOP SEMICIRCLE */}
          {!species.hasPredators ? (
            <path d={`M ${cx - R} ${cx} A ${R} ${R} 0 0 1 ${cx + R} ${cx}`} fill="none" stroke="#c8964e" strokeWidth={strokeW} />
          ) : (
            <>
              <path d={`M ${cx - R} ${cx} A ${R} ${R} 0 0 1 ${cx + R} ${cx}`} fill="none" stroke="#5c1919" strokeWidth={strokeW} />
              <path
                d={`M ${cx - R} ${cx} A ${R} ${R} 0 0 1 ${cx + R} ${cx}`}
                fill="none"
                stroke="#ef4444"
                strokeWidth={strokeW}
                strokeDasharray={`${threatLen} ${halfCirc + 4}`}
                className="dd-ff-gauge-arc"
              />
            </>
          )}

          {/* BOTTOM SEMICIRCLE */}
          <path d={`M ${cx - R} ${cx} A ${R} ${R} 0 0 0 ${cx + R} ${cx}`} fill="none" stroke="#184728" strokeWidth={strokeW} />
          <path
            d={`M ${cx - R} ${cx} A ${R} ${R} 0 0 0 ${cx + R} ${cx}`}
            fill="none"
            stroke="#22c55e"
            strokeWidth={strokeW}
            strokeDasharray={`${foodLen} ${halfCirc + 4}`}
            className="dd-ff-gauge-arc"
          />
        </svg>

        <span className="pointer-events-none absolute inset-0 grid place-items-center">
          {isVirtualSpecies(species.id) ? (
            <VirtualProducerArt id={species.id} size={compact ? 25 : 35} />
          ) : (
            <AssetThumb id={species.id} emoji={species.emoji} size={compact ? 27 : 37} />
          )}
        </span>

        <span className="pointer-events-none absolute -top-1.5 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-[#231f1a] px-1.5 py-0.5 font-display text-[10px] font-bold leading-none text-white shadow ring-1 ring-white/30">
          {ownerTheme && <span aria-hidden="true">{ownerTheme.badgeEmoji}</span>}
          <span className="tabular-nums">{species.pop}</span>
        </span>

        {(species.shieldTurns > 0 || species.keystoneTurns > 0 || species.mutualistActive) && (
          <span className="pointer-events-none absolute -right-1 top-0.5 flex flex-col gap-0.5 text-[9.5px]" aria-hidden="true">
            {species.shieldTurns > 0 && <span className="rounded-full bg-blue-700 px-0.5 text-white shadow">🛡️</span>}
            {species.keystoneTurns > 0 && <span className="rounded-full bg-amber-500 px-0.5 text-ink shadow">🌟</span>}
            {species.mutualistActive && <span className="rounded-full bg-emerald-700 px-0.5 text-white shadow">🤝</span>}
          </span>
        )}
      </div>

      {!hideLabel && (
        <span className="pointer-events-none -mt-1 flex flex-col items-center rounded-xl bg-[#18241d]/95 px-2 py-0.5 text-center shadow ring-1 ring-white/20">
          <span className={clsx('font-display font-bold leading-tight text-white', compact ? 'max-w-[96px] text-[10px]' : 'max-w-[114px] text-[11px]')}>
            {species.name}
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-[9.5px] font-bold leading-tight">
            <span className={!species.hasPredators ? 'text-amber-200' : 'text-rose-300'}>{topLabel}</span>
            <span className="text-white/50">·</span>
            <span className="text-emerald-300">{bottomLabel}</span>
          </span>
        </span>
      )}
    </>
  );

  // When rendered inside another interactive row button (`hideLabel`), avoid nested `<button>`.
  if (hideLabel) {
    return (
      <span
        className={clsx(
          'relative flex shrink-0 flex-col items-center',
          animState === 'boon' && 'dd-ff-node-boon',
          animState === 'hit' && 'dd-ff-node-hit',
        )}
      >
        {inner}
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-label={ariaSummary}
      onMouseEnter={() => onHover(species.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(species.id)}
      onBlur={() => onHover(null)}
      onClick={() => {
        uiSound('tick');
        haptic(6);
        onSelect(species.id);
      }}
      className={clsx(
        'dd-ff-focus group relative flex shrink-0 flex-col items-center rounded-2xl p-0.5 transition-transform active:scale-95',
        animState === 'boon' && 'dd-ff-node-boon',
        animState === 'hit' && 'dd-ff-node-hit',
        isFocused && 'scale-105',
        targetingPower && 'ring-2 ring-amber-300',
        relationHighlight === 'prey' && 'ring-2 ring-emerald-400',
        relationHighlight === 'predator' && 'ring-2 ring-rose-400',
      )}
    >
      {inner}
    </button>
  );
}
