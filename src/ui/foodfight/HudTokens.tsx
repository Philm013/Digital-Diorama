import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { ROLE_META, roleOf } from 'world-engine/assets/foodweb';
import { getFoodFightDef, isVirtualSpecies } from '../../foodfight/deck';
import type { SpeciesPopDelta } from '../../foodfight/types';
import { AssetThumb } from '../AssetThumb';
import { VirtualProducerArt } from './TrophicArenaBoard';

/**
 * The match HUD's game pieces: a species as a framed tile, a population change as a token, and a change as a
 * badge. The turn report, the recap, the move preview and the turn log all show changes with them, so a busy turn
 * reads the same everywhere and lays out on one line instead of wrapping into rows of text.
 */

/** `+3`, `−3` (a true minus, as wide as the plus) or `0` */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
}

export function speciesName(id: string | undefined): string {
  if (!id) return '';
  return getFoodFightDef(id)?.name ?? id;
}

export function SpeciesPortrait({ id, size = 30 }: { id: string; size?: number }) {
  if (isVirtualSpecies(id)) return <VirtualProducerArt id={id} size={size - 2} />;
  return <AssetThumb id={id} emoji={getFoodFightDef(id)?.emoji ?? '🐾'} size={size} />;
}

/** an emoji on a coloured disc, for a tile's corner */
export function CornerBadge({ children, bg, small }: { children: ReactNode; bg: string; small?: boolean }) {
  return (
    <span
      className={clsx(
        'grid place-items-center rounded-full leading-none text-white shadow ring-1 ring-black/40',
        small ? 'h-3.5 w-3.5 text-[8px]' : 'h-4 w-4 text-[9px]',
      )}
      style={{ backgroundColor: bg }}
    >
      {children}
    </span>
  );
}

/**
 * A species as a game piece: its portrait on the cream tile of the hand's cards, framed in the colour of its
 * food-web role (or `ring`, a seat's colour for the species a player moved), with `corner` pinned to the corner.
 */
export function SpeciesTile({
  id,
  size,
  ring,
  faded,
  corner,
}: {
  id: string;
  size: number;
  ring?: string;
  faded?: boolean;
  corner?: ReactNode;
}) {
  const def = getFoodFightDef(id);
  const frame = ring ?? (def ? ROLE_META[roleOf(def)].color : '#fffdf8');
  return (
    <span
      aria-hidden="true"
      className="relative grid shrink-0 place-items-center rounded-lg bg-[#fffdf8]"
      style={{ width: size, height: size, boxShadow: `0 0 0 2px ${frame}` }}
    >
      <span className={clsx('grid place-items-center', faded && 'opacity-45 grayscale')}>
        <SpeciesPortrait id={id} size={size - 4} />
      </span>
      {corner && <span className="absolute -bottom-1.5 -right-1.5">{corner}</span>}
    </span>
  );
}

/** a change as a solid badge: green when it grows, red when it shrinks */
export function ChangeBadge({ n, className }: { n: number; className?: string }) {
  return (
    <span
      className={clsx(
        'shrink-0 rounded-md px-1.5 py-px font-display font-bold tabular-nums text-white',
        n > 0 ? 'bg-emerald-700' : n < 0 ? 'bg-rose-700' : 'bg-white/15',
        className,
      )}
    >
      {signed(n)}
    </span>
  );
}

/**
 * One species' population change: its tile, its name (grasses look alike as portraits), the population it ends at
 * and the change, or NEW when it arrives and a skull when it is gone.
 */
export function DeltaToken({ d }: { d: SpeciesPopDelta }) {
  const diff = d.to - d.from;
  const gone = d.to <= 0;
  return (
    <li
      title={`${d.name}: ${d.from} → ${d.to}`}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-black/35 py-1 pl-1.5 pr-2 ring-1 ring-white/10"
    >
      <span className="sr-only">{`${d.name}, ${d.from} to ${d.to}.`}</span>
      <SpeciesTile id={d.id} size={24} faded={gone} />
      <span aria-hidden="true" className="flex min-w-0 flex-col leading-none">
        <span className="max-w-[74px] truncate text-[10px] font-semibold text-white/80">{d.name}</span>
        <span className="mt-0.5 flex items-baseline gap-1 font-display font-bold tabular-nums">
          <span className={clsx('text-[13px]', gone ? 'text-white/60' : 'text-white')}>{gone ? '💀' : d.to}</span>
          <span className={clsx('text-[10.5px]', d.from === 0 ? 'text-amber-200' : diff > 0 ? 'text-emerald-300' : 'text-rose-300')}>
            {d.from === 0 ? 'NEW' : signed(diff)}
          </span>
        </span>
      </span>
    </li>
  );
}

/**
 * Population changes on a single line of tokens that scrolls sideways and fades at its right edge, so a turn that
 * touches a dozen species takes no more room than one that touches two. `empty` holds the line's place when
 * nothing changed.
 */
export function DeltaStrip({
  deltas,
  label,
  empty,
  className,
}: {
  deltas: SpeciesPopDelta[];
  label: string;
  empty?: ReactNode;
  className?: string;
}) {
  if (!deltas.length) {
    if (!empty) return null;
    return <div className={clsx('flex h-9 items-center text-[11px] font-semibold text-white/65', className)}>{empty}</div>;
  }
  return (
    <ul aria-label={label} className={clsx('dd-scroll-x dd-ff-fade-x flex items-center gap-1 overflow-x-auto', className)}>
      {deltas.map((d) => (
        <DeltaToken key={d.id} d={d} />
      ))}
      <li aria-hidden="true" className="w-4 shrink-0" />
    </ul>
  );
}
