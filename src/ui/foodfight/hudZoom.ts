import { useEffect, useState, type CSSProperties } from 'react';
import { useLayout } from '../shell';

// (a browser without CSS zoom, such as Firefox before 126, shows the HUD at its phone size)
const zoomWorks = typeof CSS !== 'undefined' && CSS.supports('zoom', '1.25');

/**
 * How much a computer's screen magnifies Food Fight's HUD. A phone shows the HUD at its own size. A laptop or a
 * monitor (anything the app lays out wide) is read from further away, so it shows the same HUD magnified with CSS
 * `zoom`: every panel keeps the width it was designed for on a phone and reads at about the size it does in the hand.
 * Taller windows magnify more, from 1.15 (a Chromebook's 650 px) to 1.4 (a 1080p monitor), in steps of 0.05 so a
 * window being resized does not re-lay the HUD at every pixel.
 *
 * Zoom an inner wrapper, never a positioned box: a zoomed element's own `top` and `right` are magnified too. Inside
 * the wrapper, lengths in viewport units are magnified as well, so a cap like `42dvh` is written
 * `calc(42dvh / var(--hud-zoom, 1))` (`zoomStyle` sets the variable). `height` is the window's inner height.
 */
export function useHudZoom(): { zoom: number; height: number } {
  const { wide } = useLayout();
  const [height, setHeight] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight));
  useEffect(() => {
    const sync = () => setHeight(window.innerHeight);
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);
  const zoom = wide && zoomWorks ? Math.round(Math.min(1.4, Math.max(1.15, height / 640)) * 20) / 20 : 1;
  return { zoom, height };
}

/** the style that zooms a HUD wrapper, with `--hud-zoom` for the viewport-unit caps inside it */
export function zoomStyle(zoom: number): CSSProperties | undefined {
  return zoom === 1 ? undefined : ({ zoom, '--hud-zoom': zoom } as CSSProperties);
}
