import { useEffect, useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { Layers, Type, Wand2 } from 'lucide-react';
import { getDef } from 'world-engine/assets/catalog';
import { boxOf } from 'world-engine/assets/sizes';
import { RegionMaker, type Made } from 'world-engine/region/maker';
import { worksById } from 'world-engine/region/works';
import { laidOut, regionNow } from 'world-engine/region/world';
import { landOf } from '../../biomes/region';
import { Btn, IconBtn } from '../common';
import { haptic, uiSound } from '../feedback';
import { useLayout } from '../shell';
import { useEngine } from '../store';
import { Group, ReviewSheet } from './steps';
import { quiet } from './usePlan';
import { WorldMap } from './WorldMap';

interface Goal { key: string; emoji: string; name: string; x: number; z: number; /** how wide it is (m) */ r: number }
const nothing = () => {};

/**
 * The map of a large environment in the studio: the land as it stands, with everything that was changed by hand, where
 * one is in it, and what the review says about it now. A tap on the map, on a name or on "Show me" goes there.
 */
export default function WorldPanel({ onGone, onPlan }: { /** it has gone somewhere: the panel is in the way now */ onGone: () => void; onPlan: () => void }) {
  const engine = useEngine(), { phone } = useLayout();
  const [made, setMade] = useState<Made | null>(null), [failed, setFailed] = useState(''), [names, setNames] = useState(true), [nature, setNature] = useState(false), [all, setAll] = useState(false);
  const doc = useMemo(() => engine.serialize(), [engine]), here = useMemo(() => engine.here, [engine]), base = landOf(doc)!, 
    // (what was put on the map by hand has its pins like the rest)
    plan = useMemo(() => ({ ...doc.region!.plan, marks: [], works: (doc.region!.sites ?? []).map((s) => s.id) }), [doc]);
  useEffect(() => {
    const maker = new RegionMaker();
    let live = true;
    maker.look(regionNow(doc.region!, base, doc.actors), phone ? 640 : 896).then((m) => { if (live && m) setMade(quiet(m)); }, (e: Error) => { if (live) setFailed(e.message); });
    return () => { live = false; maker.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc]);

  // ---- where one could go: the village and the places of work, what was placed by hand, the buildings by themselves, what marks the wild stretches
  const goals = useMemo(() => {
    const { region } = doc, list: Goal[] = [], seen = new Set<string>();
    if (region!.heart && region!.plan.people > 1) list.push({ key: 'village', emoji: '🏘️', name: ['', '', 'The hamlet', 'The village', 'The town'][region!.plan.people], x: region!.heart[0], z: region!.heart[1], r: 30 });
    for (const s of region!.sites ?? []) { const w = worksById(s.id); if (w) list.push({ key: s.id, emoji: w.emoji, name: w.name, x: s.x, z: s.z, r: Math.max(s.w, s.d) * 0.8 }); }
    const add = (a: (typeof doc.actors)[number]) => { const def = getDef(a.asset), box = boxOf(a.asset); if (!def || seen.has(a.name)) return; seen.add(a.name); list.push({ key: a.id, emoji: def.emoji, name: a.name, x: a.pos[0], z: a.pos[2], r: box ? (Math.max(box[3] - box[0], box[5] - box[2]) / 2) * a.scale : 3 }); };
    doc.actors.filter((a) => !laidOut(a)).forEach(add);
    doc.actors.filter((a) => a.label?.show && a.asset.startsWith('building/')).forEach(add);
    doc.actors.filter((a) => laidOut(a) && /^(tree|rock|thing|feature|weather)\//.test(a.asset) && a.name !== getDef(a.asset)?.name && !/ \d+$/.test(a.name)).forEach(add);
    return list;
  }, [doc]);
  const go = (x: number, z: number, r = 9) => { uiSound('pop'); haptic(6); engine.goTo(x, z, Math.min(44, Math.max(3, r))); onGone(); };

  const shown = all ? goals : goals.slice(0, phone ? 8 : 14);
  return (
    <div className={clsx('flex h-full min-h-0 gap-3', phone ? 'flex-col' : 'flex-row')} data-world-panel data-ready={made ? true : undefined}>
      <div className={clsx('relative shrink-0 overflow-hidden rounded-3xl bg-[#24352b]', phone ? 'h-[46vh]' : 'min-h-[300px] flex-1')}>
        <WorldMap plan={plan} made={made} busy={null} failed={failed} tool={null} onTool={nothing} picked={null} onPick={nothing} change={nothing} names={names} nature={nature} ping={null} here={here}
          onGo={([x, z], what) => { const s = what?.kind === 'village' ? goals.find((g) => g.key === 'village') : goals.find((g) => g.key === what?.asset); go(x, z, s?.r); }}>
          <div className="flex flex-col overflow-hidden rounded-2xl bg-[#16211b]/85 text-white shadow-lg">
            <IconBtn label={names ? 'Hide the names' : 'Show the names'} active={names} onClick={() => setNames(!names)} className={clsx('rounded-none', !names && 'hover:bg-white/15')}><Type size={17} /></IconBtn>
            <IconBtn label={nature ? 'Hide what grows where' : 'Show what grows where'} active={nature} onClick={() => setNature(!nature)} className={clsx('rounded-none', !nature && 'hover:bg-white/15')}><Layers size={17} /></IconBtn>
          </div>
        </WorldMap>
      </div>
      <div className={clsx('min-h-0 space-y-4', phone ? '' : 'w-[330px] shrink-0 overflow-y-auto overscroll-contain pr-1')}>
        <Group title="Go to" right={goals.length > shown.length || all ? <button type="button" onClick={() => setAll(!all)} className="text-[12px] font-bold text-ink/55 hover:text-ink">{all ? 'Fewer' : `All ${goals.length}`}</button> : undefined}>
          <div className="flex flex-wrap gap-1.5">
            {shown.map((g) => (
              <button key={g.key} type="button" onClick={() => go(g.x, g.z, g.r)} className="flex min-h-9 items-center gap-1.5 rounded-full bg-white py-1 pl-1.5 pr-3 text-[12.5px] font-bold text-ink/80 ring-1 ring-black/10 hover:bg-amber-50 hover:text-ink">
                <span className="text-[17px] leading-none">{g.emoji}</span>{g.name}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12px] font-semibold text-ink/55">A tap on the map goes there too.</p>
        </Group>
        {made ? <ReviewSheet review={made.review} onShow={([x, z]) => go(x, z, 14)} /> : !failed && <p className="text-[13px] font-semibold text-ink/60">Your land is being looked over…</p>}
        <div className="rounded-2xl bg-black/[0.035] p-3">
          <p className="text-[12.5px] font-semibold leading-snug text-ink/70">Another river, more woods, a harbour? Go back to the plan, change it on the map and have the land laid out again.</p>
          <Btn variant="go" className="mt-2 w-full" onClick={onPlan}><Wand2 size={16} /> Change the plan</Btn>
        </div>
      </div>
    </div>
  );
}
