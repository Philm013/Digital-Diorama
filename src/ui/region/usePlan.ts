import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { RegionMaker, type Made } from 'world-engine/region/maker';
import type { RegionPlan } from 'world-engine/region/types';

interface Steps { past: RegionPlan[]; plan: RegionPlan; next: RegionPlan[] }
type Turn = { to: (p: RegionPlan) => RegionPlan; step: boolean } | 'undo' | 'redo';
function turn(s: Steps, t: Turn): Steps {
  if (t === 'undo') return s.past.length ? { past: s.past.slice(0, -1), plan: s.past[s.past.length - 1], next: [s.plan, ...s.next] } : s;
  if (t === 'redo') return s.next.length ? { past: [...s.past, s.plan], plan: s.next[0], next: s.next.slice(1) } : s;
  return { past: t.step ? [...s.past.slice(-60), s.plan] : s.past, plan: t.to(s.plan), next: [] };
}
/** changes the plan: some of its choices, or all of it; `step` false for the rest of a row of changes (a slider that is dragged), which is undone as one */
export type ChangePlan = (to: Partial<RegionPlan> | ((p: RegionPlan) => RegionPlan), step?: boolean) => void;

/** a plan that is being worked on, with the steps back and forth */
export function usePlan(initial: RegionPlan) {
  const [{ past, plan, next }, go] = useReducer(turn, { past: [], plan: initial, next: [] });
  const change = useCallback<ChangePlan>((to, step = true) => go({ to: typeof to === 'function' ? to : (p) => ({ ...p, ...to }), step }), []);
  return { plan, change, undo: past.length ? () => go('undo') : undefined, redo: next.length ? () => go('redo') : undefined };
}

/** a made land as components get it: its parts are not listed when somebody loops over them. React's development build lists
 *  what has changed in the props of every component, and would go through each pixel of the map. */
export const quiet = (made: Made): Made => Object.defineProperties({}, Object.fromEntries(Object.entries(made).map(([name, value]) => [name, { value }]))) as Made;

export interface Busy { what: string; share: number }
/** the land of a plan, made again a moment after the plan has last changed; the last one stays in view until the new one is there */
export function useLand(plan: RegionPlan, pixels: number) {
  const maker = useRef<RegionMaker | null>(null), first = useRef(true);
  const [land, setLand] = useState<{ made: Made; plan: RegionPlan } | null>(null), [busy, setBusy] = useState<Busy | null>(null), [failed, setFailed] = useState('');
  useEffect(() => { const m = (maker.current = new RegionMaker()); return () => { maker.current = null; m.dispose(); }; }, []);
  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      first.current = false;
      setFailed('');
      setBusy({ what: 'Starting', share: 0 });
      maker.current?.make(plan, (what, share) => { if (live) setBusy({ what, share }); }, pixels).then(
        (made) => { if (made) setLand({ made: quiet(made), plan }); if (live) setBusy(null); },
        (e: Error) => { if (live) { setBusy(null); setFailed(e.message); } },
      );
    }, first.current ? 0 : 320);
    return () => { live = false; window.clearTimeout(timer); };
  }, [plan, pixels]);
  return { made: land?.made ?? null, /** it shows the plan as it is now */ ready: land?.plan === plan, busy, failed };
}
