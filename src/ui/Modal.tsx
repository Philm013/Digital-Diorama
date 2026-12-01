import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import { useBackLayer } from './backStack';
import { useLayout } from './shell';
import { InTray, Tray, TrayHeader } from './Tray';

/**
 * Where a screen's panels go: an empty element covering the area between its top bar and its
 * tab bar (or the bottom of the screen when the tabs sit in the top bar).
 */
const Host = createContext<HTMLElement | null>(null);
export const PanelHost = Host.Provider;
export const usePanelHost = () => useContext(Host);

/** the open dialogs and panels, so a tab bar can close them all */
const live = new Set<() => void>();
/** Close every open dialog and panel: a tab or another mode was chosen. */
export function closePanels() { for (const close of [...live]) close(); }
/** Register a custom panel/sheet so switching tabs or modes closes it alongside Modal panels. */
export function registerOpenPanel(close: () => void): () => void {
  live.add(close);
  return () => { live.delete(close); };
}

/**
 * A panel that never leaves anyone stuck. On every screen it pulls out over the screen's content
 * (`PanelHost`) like the home screen's trays: the top bar (and on phones the tab bar) stays in view
 * and keeps working, so any tab or button leads on from it, and its title bar with ✕ is always on
 * screen. It is sized by the room between the bars, not by viewport units (which phone browsers
 * measure past their toolbars, pushing the top of a tall sheet — and its ✕ — off the screen). Wide
 * screens give a big panel most of that room at a width that stays easy to read, and fit a small
 * one to its contents.
 *
 * ✕, Escape (when it is on top), the phone's Back button, tapping outside and dragging it down by
 * its title bar all close it. A panel opened from inside another one stacks on top of it.
 */
export function Modal({ open, onClose, title, children, wide, closeOnCoach, label, icon, subtitle, accent, titleId, actions, fill, tone }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode;
  /** a big one: most of the room (`xl`: wider still on wide screens); the rest fit their contents */
  wide?: boolean | 'xl';
  /** close when a lesson card is tapped (the lesson has moved on to something this covers) */
  closeOnCoach?: boolean;
  /** the dialog's name for screen readers when the title is not plain text */
  label?: string;
  /** a picture beside the title, and a line under it */
  icon?: ReactNode; subtitle?: ReactNode; accent?: string;
  /** a fixed id for the title (otherwise one is made up) */
  titleId?: string;
  /** buttons in the title bar, before ✕ */
  actions?: ReactNode;
  /** the content fills the panel and lays out (and scrolls) itself: no padding, no scrolling of the panel's own */
  fill?: boolean;
  /** "dark": the game HUD's glass, for quests and scores */
  tone?: 'light' | 'dark';
}) {
  const { wide: roomy, landscape } = useLayout();
  const host = useContext(Host);
  const nested = useContext(InTray);
  const isTop = useBackLayer(open, onClose);
  const close = useRef(onClose);
  close.current = onClose;
  const autoId = useId();
  const tid = titleId ?? autoId;
  // what it showed, kept while it slides away
  const last = useRef({ title, children, icon, subtitle, actions });
  if (open) last.current = { title, children, icon, subtitle, actions };
  useEffect(() => {
    if (!open) return;
    const fn = () => close.current();
    live.add(fn);
    // (the lesson card sits above every dialog, so its taps never reach the backdrop; a click
    // rather than a press, so a key on the card's buttons counts too)
    const coach = (e: MouseEvent) => { if (closeOnCoach && (e.target as Element | null)?.closest?.('[data-coach]')) close.current(); };
    window.addEventListener('click', coach, true);
    return () => { live.delete(fn); window.removeEventListener('click', coach, true); };
  }, [open, closeOnCoach]);

  // (every screen provides a host; it is there by the time anything can open a panel)
  if (!host) return null;
  const s = last.current;
  const big = !!wide;
  const dark = tone === 'dark';
  return createPortal(
    <Tray open={open} onClose={onClose} isTop={isTop} labelId={tid} label={label} layer="z-[45]" tone={tone}
      className={clsx(
        roomy
          // a panel opened from inside another one leaves that one's title bar in view
          ? big ? clsx(wide === 'xl' ? 'max-w-[1280px]' : 'max-w-[1120px]', nested ? 'h-[min(82%,800px)]' : 'h-[min(90%,860px)]')
            : clsx('max-w-[600px]', nested ? 'max-h-[min(82%,720px)]' : 'max-h-[min(90%,760px)]')
          : clsx(big ? (nested ? 'top-5' : 'top-2') : nested ? 'max-h-[calc(100%-20px)]' : 'max-h-[calc(100%-8px)]', big ? 'max-w-[1180px]' : 'sm:max-w-xl'),
        // with the tabs in the top bar the panel reaches the bottom of the screen (and the home indicator)
        landscape || roomy ? '[--tray-pb:max(env(safe-area-inset-bottom),14px)]' : '[--tray-pb:16px]',
      )}
      header={<div className={clsx('border-b', dark ? 'border-white/10' : 'border-black/[0.06]')}><TrayHeader id={tid} icon={s.icon} accent={accent} title={s.title} subtitle={s.subtitle} actions={s.actions} onClose={onClose} /></div>}>
      <div data-panel-body className={fill ? 'relative flex min-h-0 flex-1 flex-col'
        : 'min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[var(--tray-pb)] pl-[max(env(safe-area-inset-left),16px)] pr-[max(env(safe-area-inset-right),16px)] pt-3 sm:pl-[max(env(safe-area-inset-left),20px)] sm:pr-[max(env(safe-area-inset-right),20px)]'}>{s.children}</div>
    </Tray>,
    host,
  );
}
