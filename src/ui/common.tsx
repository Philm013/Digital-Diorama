import { clsx } from 'clsx';
import { createContext, useContext, useRef, type ReactNode, type ButtonHTMLAttributes, type SyntheticEvent } from 'react';

/** what the controls are drawn on: the cream of the reading panels, or the HUD's dark glass (dark trays, popovers) */
export const ToneContext = createContext<'light' | 'dark'>('light');
export function useTone() {
  return useContext(ToneContext);
}

/** an hour of the day as a clock shows it */
export function timeLabel(h: number) {
  const m = Math.round(h * 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function Btn({ className, variant = 'soft', size = 'md', active, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'soft' | 'solid' | 'ghost' | 'danger' | 'go' | 'stop'; size?: 'sm' | 'md' | 'lg'; active?: boolean }) {
  return (
    <button
      {...rest}
      className={clsx(
        'inline-flex items-center justify-center gap-1.5 rounded-xl font-display font-semibold transition-all select-none disabled:opacity-40 disabled:pointer-events-none active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500',
        // (touch screens get finger-sized small buttons)
        size === 'sm' && 'h-8 px-2.5 text-[13px] [@media(pointer:coarse)]:h-10',
        size === 'md' && 'h-11 px-3.5 text-sm',
        size === 'lg' && 'h-12 px-5 text-base',
        variant === 'soft' && (active ? 'bg-amber-200/90 text-ink ring-1 ring-amber-400' : 'bg-white/85 text-ink ring-1 ring-black/10 hover:bg-white'),
        variant === 'solid' && 'dd-3d bg-leaf text-white [--edge:#275a24] hover:brightness-110',
        variant === 'ghost' && (active ? 'bg-black/10 text-current' : 'text-current hover:bg-black/5'),
        variant === 'danger' && 'bg-red-50 text-red-700 ring-1 ring-red-200 hover:bg-red-100',
        variant === 'go' && 'dd-3d bg-[#3bb34a] text-white [--edge:#23802f] hover:brightness-110',
        variant === 'stop' && 'dd-3d bg-[#e8453c] text-white [--edge:#a5241e] hover:brightness-110',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function IconBtn({ label, className, active, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={clsx('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all active:scale-95 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-500',
        active ? 'bg-amber-200 text-ink ring-1 ring-amber-400' : 'hover:bg-black/5', className)}
    >
      {children}
    </button>
  );
}

/**
 * Tells the first of the changes that a control makes in a row (a slider that is dragged, a line that is typed): it makes
 * the step to undo for all of them. `end` when it is let go; it says whether there was a change.
 */
export function useRow() {
  const going = useRef(false), was = (now: boolean) => { const before = going.current; going.current = now; return before; };
  return { first: () => !was(true), end: () => was(false) };
}

interface RangeProps { value: number; min: number; max: number; step?: number; onChange: (v: number, first: boolean) => void; onCommit?: (v: number) => void }
/** the bar of a slider: `onChange` learns whether a change is the first of a drag, `onCommit` hears of its end */
export function Range({ value, min, max, step = 0.01, onChange, onCommit, className }: RangeProps & { className?: string }) {
  const dark = useTone() === 'dark', row = useRow();
  const letGo = (e: SyntheticEvent<HTMLInputElement>) => { if (row.end()) onCommit?.(Number(e.currentTarget.value)); };
  return (
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value), row.first())}
      onPointerUp={letGo} onPointerCancel={letGo} onKeyUp={letGo} onBlur={letGo} className={clsx('dd-range', dark && 'dd-range-dark', className)} />
  );
}

export function Slider({ label, format, unit, ...bar }: RangeProps & { label: ReactNode; format?: (v: number) => string; unit?: string }) {
  const dark = useTone() === 'dark', { value } = bar;
  return (
    <label className="block">
      <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
        <span className={clsx('font-semibold', dark ? 'text-white/85' : 'text-ink/80')}>{label}</span>
        <span className={clsx('tabular-nums', dark ? 'text-white/60' : 'text-ink/60')}>{format ? format(value) : `${+value.toFixed(2)}${unit ? ' ' + unit : ''}`}</span>
      </div>
      <Range {...bar} className="w-full" />
    </label>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const dark = useTone() === 'dark';
  return (
    <label className="flex min-h-9 cursor-pointer items-center justify-between gap-3 py-1 text-[13px] [@media(pointer:coarse)]:min-h-11" title={hint}>
      <span className={clsx('font-semibold', dark ? 'text-white/85' : 'text-ink/80')}>{label}</span>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={clsx('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-leaf' : dark ? 'bg-white/20' : 'bg-black/20')}>
        <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
    </label>
  );
}

export function Segmented<T extends string>({ value, options, onChange, size = 'md' }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; size?: 'sm' | 'md' }) {
  const dark = useTone() === 'dark';
  return (
    <div className={clsx('flex flex-wrap gap-1 rounded-xl p-1', dark ? 'bg-black/30' : 'bg-black/5')}>
      {options.map((o) => (
        <button key={o.value} type="button" title={o.title} onClick={() => onChange(o.value)}
          aria-pressed={o.value === value}
          className={clsx('flex-1 whitespace-nowrap rounded-lg px-2 font-display font-semibold transition-all', size === 'sm' ? 'h-7 text-xs [@media(pointer:coarse)]:h-9' : 'h-8 text-[13px] [@media(pointer:coarse)]:h-10',
            o.value === value ? (dark ? 'bg-amber-300 text-ink shadow-sm' : 'bg-white text-ink shadow-sm') : dark ? 'text-white/75 hover:text-white' : 'text-ink/60 hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Section({ title, children, right, defaultOpen = true, tour }: { title: ReactNode; children: ReactNode; right?: ReactNode; defaultOpen?: boolean; tour?: string }) {
  return (
    <details open={defaultOpen} className="group border-b border-black/5 py-3 last:border-0" data-tour={tour}>
      <summary className="mb-2 flex cursor-pointer list-none items-center justify-between gap-2 font-display text-[13px] font-semibold uppercase tracking-wide text-ink/55">
        <span className="flex items-center gap-1.5"><span className="inline-block transition-transform group-open:rotate-90">▸</span>{title}</span>
        {right}
      </summary>
      <div className="space-y-3">{children}</div>
    </details>
  );
}

/**
 * Tabs that always fit their row: equal widths, an emoji or icon, the label (or `short` on narrow screens) and an
 * optional count. The panels' own sections (Journal, Learn & help, the guide) switch with these.
 */
export function TabStrip<T extends string>({ tabs, value, onChange, label, className }: {
  tabs: { id: T; label: string; short?: string; icon?: ReactNode; count?: ReactNode; tour?: string }[];
  value: T; onChange: (v: T) => void; label: string; className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={clsx('flex gap-1 rounded-2xl bg-black/[0.06] p-1', className)}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button key={t.id} type="button" role="tab" aria-selected={on} data-tour={t.tour} onClick={() => onChange(t.id)}
            className={clsx('flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-1.5 font-display text-[13.5px] font-semibold transition [@media(pointer:coarse)]:h-10',
              on ? 'bg-white text-ink shadow-sm' : 'text-ink/60 hover:text-ink')}>
            {/* (three or more tabs on a narrow phone: the words and counts get the room) */}
            {t.icon && <span className={clsx('shrink-0 text-[15px] leading-none', tabs.length > 2 && 'max-[429px]:hidden')} aria-hidden>{t.icon}</span>}
            {t.short ? <><span className="hidden truncate min-[430px]:inline">{t.label}</span><span className="truncate min-[430px]:hidden">{t.short}</span></> : <span className="truncate">{t.label}</span>}
            {t.count != null && <span className={clsx('shrink-0 rounded-full px-1.5 text-[11px] font-bold tabular-nums max-[429px]:px-1 max-[429px]:text-[10.5px]', on ? 'bg-black/[0.06] text-ink/60' : 'bg-black/[0.05] text-ink/45')}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** a small uppercase heading over a part of a panel */
export function Kicker({ children, className, color }: { children: ReactNode; className?: string; color?: string }) {
  return <div className={clsx('font-display text-[11px] font-bold uppercase tracking-[0.12em]', color ? undefined : 'text-ink/50', className)} style={color ? { color } : undefined}>{children}</div>;
}

/** a part of a panel: a soft card with a small heading (and something on its right) */
export function Box({ title, right, children, className }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx('rounded-2xl bg-black/[0.035] p-3', className)}>
      {(title || right) && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          {title && <h3 className="font-display text-[12px] font-bold uppercase tracking-wider text-ink/55">{title}</h3>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** a labelled value, for a row of facts */
export function Fact({ k, v, className }: { k: ReactNode; v: ReactNode; className?: string }) {
  return (
    <div className={clsx('min-w-0 rounded-xl bg-black/[0.035] px-2.5 py-1.5', className)}>
      <div className="text-[10px] font-bold uppercase tracking-wide text-ink/60">{k}</div>
      <div className="font-semibold text-ink/90 first-letter:uppercase">{v}</div>
    </div>
  );
}

/** a thin progress bar (`value` from 0 to 1); `thick` for a headline one */
export function Meter({ value, className, color, track = 'bg-black/[0.08]', thick }: { value: number; className?: string; color?: string; track?: string; thick?: boolean }) {
  return (
    <span className={clsx('block overflow-hidden rounded-full', thick ? 'h-2' : 'h-1.5', track, className)} aria-hidden>
      <span className={clsx('block h-full rounded-full transition-all duration-500', !color && 'bg-gradient-to-r from-[#ffe066] to-[#ffb020]')} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
    </span>
  );
}

export function Chip({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold', className)}
      style={color ? { background: color + '22', color, boxShadow: `inset 0 0 0 1px ${color}55` } : undefined}>
      {children}
    </span>
  );
}

export function statusColor(status?: string) {
  const s = (status ?? '').toLowerCase();
  if (s.includes('critically')) return '#c0392b';
  if (s.startsWith('endangered') || s.includes('endangered (')) return '#e0662f';
  if (s.includes('vulnerable')) return '#d99a1e';
  if (s.includes('near threatened')) return '#9fae2a';
  if (s.includes('least concern')) return '#3f9b3a';
  if (s.includes('domestic')) return '#6d7c93';
  return '#7d8a99';
}
