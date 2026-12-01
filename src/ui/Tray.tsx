import { createContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { X } from 'lucide-react';
import { IconBtn, ToneContext, useTone } from './common';
import { useSheetDrag } from './sheetDrag';

/** inside a tray: a dialog opened from here stacks on top of it as a panel of its own */
export const InTray = createContext(false);

/**
 * A tray that pulls out from the bottom of its parent — on phones it slides out from behind the
 * bottom tab bar — to browse and pick from without leaving the screen. Drag it down by its
 * header (or fling it) to put it away; tap the dimmed backdrop or press Escape to close.
 * The parent decides how tall it is (`className`: `top-…` for a fixed height, or a `max-h-…` to
 * fit its contents), and keeps Back wired up (`useBackLayer`). `tone` "dark" is the game HUD's
 * glass (quests, scores); the default is the cream of the reading panels.
 */
export function Tray({ open, onClose, header, children, className, labelId, label, isTop, layer = 'z-30', tone = 'light' }: {
  open: boolean; onClose: () => void; header: ReactNode; children: ReactNode; className?: string; labelId?: string;
  /** its name for screen readers, when there is no title element to point at */
  label?: string;
  /** whether this tray is the top-most layer (Escape belongs to whatever is on top) */
  isTop?: () => boolean;
  /** how high it stacks over the screen it pulls out over */
  layer?: string;
  tone?: 'light' | 'dark';
}) {
  const panel = useRef<HTMLDivElement>(null);
  // keep the content mounted while the tray slides away
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  const close = useRef(onClose);
  close.current = onClose;
  const top = useRef(isTop);
  top.current = isTop;
  const drag = useSheetDrag(onClose, open);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && (top.current?.() ?? true)) close.current(); };
    window.addEventListener('keydown', key);
    // move focus into the tray (for keyboards and screen readers) once it starts to slide in
    const t = window.setTimeout(() => panel.current?.focus({ preventScroll: true }), 40);
    return () => {
      window.removeEventListener('keydown', key);
      clearTimeout(t);
      if (prev && prev !== document.body && document.contains(prev) && panel.current?.contains(document.activeElement)) prev.focus({ preventScroll: true });
    };
  }, [open]);
  const visible = open || shown;
  const dark = tone === 'dark';
  return (
    <div className={clsx('absolute inset-0 overflow-hidden', layer, !open && 'pointer-events-none')}>
      <div className={clsx('dd-tray-scrim absolute inset-0', open && 'is-on')} onClick={onClose} aria-hidden />
      <div
        ref={panel}
        data-sheet
        role="dialog"
        aria-labelledby={label ? undefined : labelId}
        aria-label={label}
        aria-hidden={!open || undefined}
        tabIndex={-1}
        className={clsx('dd-tray absolute inset-x-0 bottom-0 mx-auto flex w-full flex-col overflow-hidden outline-none', dark && 'dd-tray-dark text-white', !drag.dragging && 'dd-tray-anim', className)}
        style={{ transform: open ? `translate3d(0, ${drag.dy}px, 0)` : 'translate3d(0, calc(100% + 40px), 0)', visibility: visible ? 'visible' : 'hidden' }}
        onTransitionEnd={(e) => { if (e.target === e.currentTarget && e.propertyName === 'transform' && !open) setShown(false); }}
      >
        <ToneContext.Provider value={tone}>
          {/* (the grip and the title bar are the handle; `data-sheet-head` keeps lesson cards off it) */}
          <div data-sheet-head className="shrink-0 cursor-grab touch-none select-none active:cursor-grabbing" {...drag.handlers}>
            <div className="flex justify-center pb-1.5 pt-2 short:pb-1 short:pt-1.5"><span className={clsx('h-1.5 w-10 rounded-full', dark ? 'bg-white/25' : 'bg-black/20')} /></div>
            {visible && header}
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col"><InTray.Provider value>{visible && children}</InTray.Provider></div>
        </ToneContext.Provider>
      </div>
    </div>
  );
}

/**
 * Title row of a tray: an icon, a title and a line of detail, actions, and a close button. Short screens (phones
 * held sideways) put the detail beside the title on one line, so the tray keeps its room for what it shows.
 */
export function TrayHeader({ id, icon, title, subtitle, actions, onClose, accent = '#3f7d3a' }: {
  id?: string; icon?: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; onClose: () => void; accent?: string;
}) {
  const dark = useTone() === 'dark';
  return (
    // (phones held sideways: clear of the notch)
    <div className="flex items-center gap-2.5 pb-2.5 pl-[max(env(safe-area-inset-left),14px)] pr-[max(env(safe-area-inset-right),14px)] short:pb-1.5 sm:pl-[max(env(safe-area-inset-left),20px)] sm:pr-[max(env(safe-area-inset-right),20px)]">
      {icon && (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-[22px] leading-none short:h-8 short:w-8 short:rounded-xl short:text-[18px]"
          style={{ background: `color-mix(in srgb, ${accent} ${dark ? 30 : 16}%, ${dark ? '#1d2b23' : 'white'})`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} ${dark ? 45 : 30}%, transparent)` }}>{icon}</span>
      )}
      <div className="min-w-0 flex-1 short:flex short:items-baseline short:gap-2">
        <h2 id={id} className="truncate font-display text-[19px] font-bold leading-tight short:shrink-0 short:text-[17px] sm:text-[21px] sm:short:text-[17px]">{title}</h2>
        {subtitle && <div className={clsx('truncate text-[12px] font-semibold', dark ? 'text-white/55' : 'text-ink/50')}>{subtitle}</div>}
      </div>
      {actions}
      <IconBtn label="Close" onClick={onClose} className={clsx('short:h-9 short:w-9', dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-black/[0.05] hover:bg-black/10')}><X size={19} /></IconBtn>
    </div>
  );
}
