import { useEffect, useState } from 'react';

export function useMedia(query: string) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const fn = () => setM(mq.matches);
    mq.addEventListener('change', fn);
    fn();
    return () => mq.removeEventListener('change', fn);
  }, [query]);
  return m;
}

export function isTypingTarget(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  // (a slider or a tick box that was just used does not keep the keys to itself)
  if (tag === 'INPUT') return !['range', 'checkbox', 'radio', 'button', 'color', 'file'].includes((el as HTMLInputElement).type);
  return tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable || !!el.closest?.('.blocklyWidgetDiv, .blocklyHtmlInput, .dd-code');
}
