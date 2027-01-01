import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { ArrowRight, ChevronDown, ChevronUp, Crosshair, Plus, Skull, X } from 'lucide-react';
import { useEngine, useEngineVersion, useHome } from './store';
import { Box, Chip } from './common';
import { AssetThumb } from './AssetThumb';
import { useLayout } from './shell';
import { dioramaWeb, hasWater, inTheDark } from '../game/ecology';
import { FOOD_LABEL, LINK_META, ROLE_META, dietText, roleOf, foodSuggestions, isSourceId, partnersOf, removalImpact, type FoodWeb, type LinkKind, type Role, type WebEdge, type WebNode } from 'world-engine/assets/foodweb';
import type { AssetDef } from 'world-engine/assets/types';
import { getDef, homeOf } from 'world-engine/assets/catalog';
import { habitatUnlocked, isUnlocked } from '../game/unlocks';
import { notePlaced } from '../game/progress';
import { useProfile } from './game/useGame';
import { haptic, uiSound } from './feedback';
import { learnSignal } from '../learn/signals';

/** links that carry food up the web (not recycling) */
const FEEDING: LinkKind[] = ['eats', 'eggs', 'scavenges', 'parasite'];

/**
 * Token metrics in CSS pixels: the web is laid out at the width it is shown, so the SVG links and the tokens laid
 * over them share one coordinate system and nothing is scaled. `slot` is the width a token and its name need, `R`
 * its ring's radius, `line` the height of a line of tokens (ring and a two-line name) and `head` the room for a
 * row's name above it.
 */
const TOKEN = {
  compact: { slot: 80, R: 22, line: 96, head: 20 },
  wide: { slot: 104, R: 27, line: 110, head: 24 },
};

interface Pos { x: number; y: number }
interface Layout {
  pos: Map<string, Pos>;
  /** how far each name runs below its ring: links leave and arrive clear of it */
  label: Map<string, number>;
  /** each trophic row: its level and where its name goes */
  rows: { level: number; y: number }[];
  W: number; H: number;
  /** the sunlight band under the producers, the recycling band around the decomposers, and the producers' first line */
  sunY: number; recycle: { top: number; bottom: number } | null; producersY: number | null;
  R: number; compact: boolean;
}

/**
 * Rows by trophic level (top predators at the top, producers above the sunlight, decomposers and dead matter at the
 * bottom), each ordered to keep links short and uncrossed, and wrapped onto more lines when its organisms do not
 * fit side by side — so the web reads on a phone without scrolling sideways.
 */
function layout(web: FoodWeb, show: (e: WebEdge) => boolean, width: number, compact: boolean): Layout {
  const m = compact ? TOKEN.compact : TOKEN.wide;
  const byRow = new Map<number, WebNode[]>();
  for (const n of web.nodes) (byRow.get(n.level) ?? byRow.set(n.level, []).get(n.level)!).push(n);
  const rows = [...byRow.keys()].filter((l) => l >= 1).sort((a, b) => b - a);
  const hasRecycle = byRow.has(0);
  // order each row by the average position of its neighbours (a few sweeps up and down)
  const order = new Map<number, WebNode[]>();
  for (const [L, list] of byRow) order.set(L, [...list].sort((a, b) => (a.source ? -1 : 0) - (b.source ? -1 : 0) || roleRank(a.role) - roleRank(b.role) || a.name.localeCompare(b.name)));
  const idx = new Map<string, number>();
  const index = () => { for (const list of order.values()) list.forEach((n, i) => idx.set(n.id, (i + 0.5) / list.length)); };
  index();
  const neighbours = new Map<string, string[]>();
  for (const e of web.edges) {
    if (!show(e)) continue;
    (neighbours.get(e.from) ?? neighbours.set(e.from, []).get(e.from)!).push(e.to);
    (neighbours.get(e.to) ?? neighbours.set(e.to, []).get(e.to)!).push(e.from);
  }
  const sweep = [...rows, ...(hasRecycle ? [0] : [])];
  for (let pass = 0; pass < 6; pass++) {
    for (const L of pass % 2 ? [...sweep].reverse() : sweep) {
      const list = order.get(L)!;
      const bary = (n: WebNode) => { const nb = (neighbours.get(n.id) ?? []).map((id) => idx.get(id)!).filter((v) => v !== undefined); return nb.length ? nb.reduce((a, b) => a + b, 0) / nb.length : idx.get(n.id)!; };
      const keyed = list.map((n) => ({ n, k: bary(n) }));
      keyed.sort((a, b) => a.k - b.k);
      order.set(L, keyed.map((x) => x.n));
      index();
    }
  }
  const W = Math.max(m.slot * 2, Math.round(width));
  const perLine = Math.max(1, Math.floor((W - 12) / m.slot));
  // links between neighbours in the top row arc over it: leave room
  const top = rows[0];
  const topLinks = top !== undefined && web.edges.some((e) => show(e) && web.byId.get(e.from)?.level === top && web.byId.get(e.to)?.level === top);
  const pos = new Map<string, Pos>();
  // (a name wraps onto a second line once it is wider than its slot: about 6 px a letter)
  const label = new Map(web.nodes.map((n) => [n.id, 4 + (n.name.length * 6.1 > m.slot - 6 ? 2 : 1) * 12.5]));
  const rowsOut: Layout['rows'] = [];
  let y = 6 + (topLinks ? 34 : 0);
  let producersY: number | null = null;
  const place = (L: number) => {
    const list = order.get(L) ?? [];
    rowsOut.push({ level: L, y: y + m.head - 7 });
    y += m.head;
    // as many lines as needed, filled evenly (5 organisms on lines of 3 go 3 + 2, not 3 + 2 squeezed to one side)
    const lines = Math.max(1, Math.ceil(list.length / perLine));
    for (let k = 0, start = 0; k < lines; k++) {
      const count = Math.ceil((list.length - start) / (lines - k));
      const cy = y + m.R + 6;
      if (L === 1 && producersY === null) producersY = cy;
      const gap = Math.min(m.slot * 1.3, (W - 12) / Math.max(1, count));
      list.slice(start, start + count).forEach((n, i) => pos.set(n.id, { x: W / 2 + (i - (count - 1) / 2) * gap, y: cy }));
      start += count;
      y += m.line;
    }
  };
  rows.forEach(place);
  const sunY = y + 2;
  y += 34;
  let recycle: Layout['recycle'] = null;
  if (hasRecycle) {
    const t = y;
    place(0);
    recycle = { top: t - 4, bottom: y };
    y += 4;
  }
  return { pos, label, rows: rowsOut, W, H: y + 6, sunY, recycle, producersY, R: m.R, compact };
}
const roleRank = (r: Role) => ({ producer: 0, primary: 1, secondary: 2, tertiary: 3, decomposer: 4, abiotic: 5 }[r]);

function rowName(L: number, top: number, compact: boolean, dark: boolean) {
  if (L === 1) return compact ? '🌱 Producers' : `🌱 Producers — make food from ${dark ? 'the chemicals of the vents' : 'sunlight'}`;
  if (L === 2) return compact ? '🐇 Plant-eaters' : '🐇 Primary consumers — eat producers';
  if (L === top) return compact ? '🦁 Top predators' : '🦁 Top predators — nothing here eats them';
  if (L === 3) return compact ? '🦊 Predators' : '🦊 Secondary consumers — eat plant-eaters';
  return compact ? '🦅 Hunters of hunters' : '🦅 Tertiary consumers — eat other predators';
}

/**
 * A link drawn from the food to the eater, curving around whichever way it has to go; one that leaves or arrives
 * from below a token does so under its name (`la`, `lb`: how far each name runs below its ring).
 */
function edgePath(a: Pos, b: Pos, R: number, la: number, lb: number) {
  if (Math.abs(a.y - b.y) < 1) {
    const lift = 26 + Math.min(40, Math.abs(a.x - b.x) * 0.16);
    return `M${a.x},${a.y - R} C${a.x},${a.y - R - lift} ${b.x},${b.y - R - lift} ${b.x},${b.y - R - 3}`;
  }
  const up = b.y < a.y;
  const ay = a.y + (up ? -R : R + la), by = b.y + (up ? R + lb + 2 : -R - 3);
  const my = (ay + by) / 2;
  return `M${a.x},${ay} C${a.x},${my} ${b.x},${my} ${b.x},${by}`;
}

type Mark = 'starve' | 'lose' | 'freed';
const MARK: Record<Mark, string> = { starve: '#e5484d', lose: '#f08c2e', freed: '#3d85c6' };

/**
 * The interactive food web of the diorama. It fills its panel: a strip of numbers and switches, the diagram, and the
 * details of whatever is picked (or the food chains and a key when nothing is) — docked under the diagram on
 * phones, beside it where there is room — so the lit-up links and what they mean are on screen together.
 */
export function FoodWebView({ onVisit, initial }: { onVisit: (actorId: string) => void; initial?: string | null }) {
  const engine = useEngine();
  const dark = inTheDark(engine);
  const version = useEngineVersion();
  const profile = useProfile();
  const { wide, landscape } = useLayout();
  const side = wide || landscape;
  const web = useMemo(() => dioramaWeb(engine), [engine, version]); // eslint-disable-line react-hooks/exhaustive-deps
  // scavenging and egg-raiding links are shown on request (or for the organism in focus): they would bury the main web
  const [extras, setExtras] = useState(false);
  const extraCount = web.edges.filter((e) => e.kind === 'scavenges' || e.kind === 'eggs').length;
  const species = web.nodes.filter((n) => n.def);
  const hungry = species.filter((n) => n.hungry);
  // the diagram is laid out for the width it has
  const box = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const sync = () => setBoxW(el.clientWidth);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [species.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const L = useMemo(() => (boxW ? layout(web, (e) => extras || (e.kind !== 'scavenges' && e.kind !== 'eggs'), boxW - 12, boxW < 640) : null), [web, extras, boxW]);
  const [sel, setSel] = useState<string | null>(() => (initial && web.byId.has(initial) ? initial : null));
  const [hover, setHover] = useState<string | null>(null);
  const [whatIf, setWhatIf] = useState(false);
  const [chain, setChain] = useState<number | null>(null);
  // phones: the dock under the diagram unfolds for the chains and the key, or for all about what is picked; folded, it
  // is one line (or the picked organism's short card), leaving the diagram the room
  const [dock, setDock] = useState(false);
  const focus = hover ?? sel;
  const node = sel ? web.byId.get(sel) ?? null : null;
  const impact = useMemo(() => (whatIf && sel && !isSourceId(sel) ? removalImpact(web, sel) : null), [whatIf, sel, web]);
  const marks = useMemo(() => {
    const m = new Map<string, Mark>();
    if (impact) { for (const id of impact.freed) m.set(id, 'freed'); for (const id of impact.lose) m.set(id, 'lose'); for (const id of impact.starve) m.set(id, 'starve'); }
    return m;
  }, [impact]);
  const chainIds = chain !== null ? web.chains[chain] ?? null : null;
  const lit = useMemo(() => {
    if (chainIds) return new Set(chainIds);
    if (!focus) return null;
    const s = new Set([focus]);
    for (const e of web.edges) if (e.from === focus || e.to === focus) { s.add(e.from); s.add(e.to); }
    return s;
  }, [focus, web, chainIds]);
  const edgeLit = (e: WebEdge) => {
    if (chainIds) { const i = chainIds.indexOf(e.from); return i >= 0 && chainIds[i + 1] === e.to; }
    return !!focus && (e.from === focus || e.to === focus);
  };
  /** scroll the diagram so an organism is in view */
  const reveal = (id: string) => {
    const p = L?.pos.get(id), el = box.current;
    if (!p || !el || !L) return;
    if (p.y - L.R - 24 < el.scrollTop || p.y + L.R + 34 > el.scrollTop + el.clientHeight) el.scrollTo({ top: Math.max(0, p.y - el.clientHeight / 2), behavior: 'smooth' });
  };
  const pick = (id: string, from: 'diagram' | 'list' = 'list') => {
    setChain(null); setWhatIf(false);
    const next = id === sel && from === 'diagram' ? null : id;
    setSel(next);
    // a tap on the web opens the short card (the web itself shows the links); a pick from a list keeps the long one
    setDock(!!next && from === 'list');
    // (once the dock has its new height)
    if (next) requestAnimationFrame(() => requestAnimationFrame(() => reveal(next)));
    uiSound('tick'); haptic(5);
    if (next && !isSourceId(next)) learnSignal('web-focus');
  };
  const clear = () => { setSel(null); setChain(null); setWhatIf(false); };
  // opened on one organism: bring it into view once the web is laid out
  const shownInitial = useRef(false);
  useEffect(() => { if (L && sel && !shownInitial.current) { shownInitial.current = true; reveal(sel); } }, [L]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = L?.rows[0]?.level ?? 1;

  if (!species.length) return <EmptyWeb />;
  const details = node
    ? <Details web={web} node={node} whatIf={whatIf} setWhatIf={(v) => { setWhatIf(v); if (v) setDock(true); }} impact={impact} onPick={(id) => pick(id)} onClose={clear} onVisit={onVisit} profileKey={profile.completed.length + (profile.unlockAll ? 1 : 0)}
      short={!side && !dock} onFold={side ? undefined : () => { setDock(!dock); uiSound('tick'); }} />
    : <Overview web={web} hungry={hungry} chain={chain} setChain={(i) => { setSel(null); setWhatIf(false); setChain(i === chain ? null : i); if (i !== chain && web.chains[i]) requestAnimationFrame(() => reveal(web.chains[i][web.chains[i].length - 1])); }} onPick={(id) => pick(id)} />;
  return (
    <div className={clsx('absolute inset-0 flex', side ? 'flex-row' : 'flex-col')} data-tour="foodweb">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* the numbers, and the switch for the links that would bury the main web */}
        <div className="dd-scroll-x flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-black/[0.06] px-3 py-2 text-[12px] sm:px-4">
          <Stat>{species.length} species</Stat>
          <Stat>{web.edges.filter((e) => FEEDING.includes(e.kind)).length} feeding links</Stat>
          <Stat>longest chain {web.maxChain}</Stat>
          {hungry.length > 0 && (
            <button type="button" onClick={() => pick(hungry[0].id)} className="shrink-0 rounded-full bg-red-50 px-2.5 py-1 font-bold text-red-700 ring-1 ring-red-200">⚠️ {hungry.length} hungry</button>
          )}
          {extraCount > 0 && (
            <button type="button" aria-pressed={extras} onClick={() => { setExtras(!extras); uiSound('tick'); }} className={clsx('shrink-0 rounded-full px-2.5 py-1 font-bold ring-1 transition', extras ? 'bg-[#7a6a8a] text-white ring-[#7a6a8a]' : 'bg-white text-ink/60 ring-black/10')}>
              {extras ? '✓ ' : ''}Scavenging & eggs ({extraCount})
            </button>
          )}
        </div>
        <div ref={box} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#f7f1e4]" data-tour="foodweb-diagram"
          onClick={(e) => { if (e.target === e.currentTarget) clear(); }}>
          {L && (
            <div className="relative mx-auto" style={{ width: L.W, height: L.H }}>
              <svg width={L.W} height={L.H} viewBox={`0 0 ${L.W} ${L.H}`} className="absolute inset-0 block select-none" onClick={clear}
                role="img" aria-label={`Food web: ${species.length} species, ${web.edges.length} links. Arrows point from the food to the eater.`}>
                <defs>
                  {(Object.keys(LINK_META) as LinkKind[]).map((k) => (
                    <marker key={k} id={`fw-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={LINK_META[k].color} /></marker>
                  ))}
                  <marker id="fw-hi" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#e0662f" /></marker>
                  <linearGradient id="fw-sun" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffe08a" stopOpacity="0" /><stop offset="1" stopColor="#ffd34d" stopOpacity=".5" /></linearGradient>
                </defs>
                {/* sunlight (in the deep sea, the heat of the vents) under the producers, and the recycling of dead matter back to them */}
                <rect x={0} y={L.sunY} width={L.W} height={26} fill="url(#fw-sun)" pointerEvents="none" />
                <text x={L.W / 2} y={L.sunY + 18} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#a7700c" pointerEvents="none">{dark ? '🌋 Hot vents' : '☀️ Sunlight'}{L.compact ? '' : dark ? ' — bacteria turn their chemicals into food' : ' — producers turn it into food'}</text>
                {L.recycle && (
                  <g pointerEvents="none">
                    <rect x={4} y={L.recycle.top} width={L.W - 8} height={L.recycle.bottom - L.recycle.top} rx={16} fill="#8a6a4a" fillOpacity=".08" />
                    {L.producersY !== null && (
                      <>
                        <path d={`M${L.W - 14},${L.recycle.top + 6} C${L.W - 2},${L.sunY} ${L.W - 2},${L.producersY + 30} ${L.W - 14},${L.producersY + 8}`} fill="none" stroke="#8a6a4a" strokeWidth={2} strokeDasharray="5 4" markerEnd="url(#fw-recycles)" opacity=".7" />
                        {!L.compact && <text x={L.W - 22} y={L.sunY - 6} textAnchor="end" fontSize="11" fontWeight="700" fill="#8a6a4a">♻ nutrients</text>}
                      </>
                    )}
                  </g>
                )}
                {L.rows.map((r) => (
                  <text key={r.level} x={10} y={r.y} fontSize={L.compact ? 11 : 12} fontWeight="700" fill={r.level === 0 ? '#8a6a4a' : '#8a7a62'} pointerEvents="none">
                    {r.level === 0 ? (L.compact ? '♻ Decomposers' : '♻ Decomposers — recycle everything that dies') : rowName(r.level, top, L.compact, dark)}
                  </text>
                ))}
                {web.edges.map((e, i) => {
                  const a = L.pos.get(e.from), b = L.pos.get(e.to);
                  if (!a || !b) return null;
                  const on = edgeLit(e);
                  if (!extras && !on && (e.kind === 'scavenges' || e.kind === 'eggs')) return null;
                  const dim = (lit && !on) || (marks.size > 0 && !on);
                  const meta = LINK_META[e.kind];
                  return <path key={i} d={edgePath(a, b, L.R, L.label.get(e.from) ?? 16, L.label.get(e.to) ?? 16)} fill="none" stroke={on ? '#e0662f' : meta.color} strokeOpacity={dim ? 0.1 : on ? 1 : 0.5} strokeWidth={on ? 2.6 : 1.4} strokeDasharray={meta.dash} markerEnd={`url(#${on ? 'fw-hi' : `fw-${e.kind}`})`} pointerEvents="none" />;
                })}
              </svg>
              {web.nodes.map((n) => {
                const p = L.pos.get(n.id);
                if (!p) return null;
                return (
                  <Token key={n.id} n={n} p={p} R={L.R} slot={L.compact ? TOKEN.compact.slot : TOKEN.wide.slot} selected={n.id === sel}
                    dim={!!lit && !lit.has(n.id) && !marks.has(n.id)} mark={marks.get(n.id)}
                    onPick={() => pick(n.id, 'diagram')} onHover={(on) => setHover(on ? n.id : null)} />
                );
              })}
            </div>
          )}
        </div>
      </div>
      {side ? (
        <aside className="w-[min(44%,360px)] shrink-0 overflow-y-auto overscroll-contain border-l border-black/[0.06] px-3 pb-[var(--tray-pb,14px)] pt-3">{details}</aside>
      ) : (
        <aside className={clsx('relative z-10 flex shrink-0 flex-col border-t border-black/10 bg-[#fbf8f1] shadow-[0_-10px_24px_-16px_rgba(0,0,0,.45)]', dock && 'max-h-[56%]')}>
          {node ? (
            <div className={clsx('min-h-0 overflow-y-auto overscroll-contain px-3 pb-[var(--tray-pb,14px)] pt-2.5', dock && 'flex-1')}>{details}</div>
          ) : (
            <>
              <button type="button" onClick={() => { setDock(!dock); uiSound('tick'); }} aria-expanded={dock}
                className="flex h-11 shrink-0 items-center gap-2 px-4 text-left font-display text-[13px] font-bold text-ink/75">
                <span className="min-w-0 flex-1 truncate">🔗 {web.chains.length ? `${web.chains.length} food chain${web.chains.length === 1 ? '' : 's'}` : 'Food chains'}{hungry.length ? ` · ⚠️ ${hungry.length} hungry` : ''} · Key</span>
                {dock ? <ChevronDown size={18} className="shrink-0 text-ink/45" /> : <ChevronUp size={18} className="shrink-0 text-ink/45" />}
              </button>
              {dock && <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[var(--tray-pb,14px)]">{details}</div>}
            </>
          )}
        </aside>
      )}
    </div>
  );
}

/** an organism on the web: its 3D portrait in a ring of its food-web colour, with its name under it */
function Token({ n, p, R, slot, selected, dim, mark, onPick, onHover }: {
  n: WebNode; p: Pos; R: number; slot: number; selected: boolean; dim: boolean; mark?: Mark; onPick: () => void; onHover: (on: boolean) => void;
}) {
  const c = ROLE_META[n.role].color;
  const ring = n.hungry ? '#e5484d' : c;
  const halo = selected ? '0 0 0 6px #fbf8f1, 0 0 0 8.5px #e0662f' : mark ? `0 0 0 5px ${MARK[mark]}55, 0 0 0 7px ${MARK[mark]}` : '';
  return (
    // (hover lights a mouse's way round the web; a tap's emulated mouse-enter would keep a token lit after its card closes)
    <button type="button" data-node={n.id} onClick={(e) => { e.stopPropagation(); onPick(); }}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') onHover(true); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') onHover(false); }}
      aria-label={`${n.name}${n.count > 1 ? `, ${n.count} of them` : ''}${n.hungry ? ', nothing to eat here' : ''}`} aria-pressed={selected}
      className={clsx('absolute flex flex-col items-center rounded-xl outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-amber-500', dim && 'opacity-25')}
      style={{ left: p.x - slot / 2, top: p.y - R - 3, width: slot }}>
      <span className="relative grid place-items-center rounded-full border-[2.5px]"
        style={{ width: R * 2, height: R * 2, background: n.source ? '#fffaf0' : '#fff', borderColor: ring, borderStyle: n.source || n.hungry ? 'dashed' : 'solid', boxShadow: `${halo ? `${halo}, ` : ''}0 3px 8px -4px rgba(40,28,10,.5)` }}>
        {n.def ? <AssetThumb id={n.def.id} emoji={n.emoji} size={R * 2 - 10} /> : <span style={{ fontSize: R - 2 }} className="leading-none">{n.emoji}</span>}
        {n.count > 1 && <span className="absolute -right-2 -top-1.5 rounded-full px-1 font-display text-[10px] font-bold leading-[15px] text-white shadow ring-2 ring-white" style={{ background: c }}>×{n.count}</span>}
        {n.hungry && <span className="absolute -left-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-[#e5484d] text-[10px] font-extrabold text-white shadow ring-2 ring-white">!</span>}
      </span>
      <span className={clsx('mt-1 line-clamp-2 max-w-full px-0.5 text-center text-[10.5px] font-bold leading-[1.15]', n.source ? 'italic text-[#8a7a62]' : 'text-[#3b3328]', selected && 'text-[#c24f1a]')}>{n.name}</span>
    </button>
  );
}

function Stat({ children }: { children: ReactNode }) { return <span className="shrink-0 rounded-full bg-black/[0.05] px-2.5 py-1 font-bold text-ink/65">{children}</span>; }

function EmptyWeb() {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-y-auto p-6 text-center" data-tour="foodweb">
      <div className="grid justify-items-center gap-2">
        <div className="text-5xl">🕸️</div>
        <div className="font-display text-lg font-bold">No food web yet</div>
        <p className="max-w-sm text-sm text-ink/60">Add plants (producers), animals that eat them, predators and decomposers in Build — then come back to see who eats whom.</p>
      </div>
    </div>
  );
}

function Legend() {
  const kinds: LinkKind[] = ['eats', 'scavenges', 'eggs', 'parasite', 'recycles'];
  return (
    <Box title="🔑 Key">
      <div className="flex flex-wrap gap-1">
        {(['producer', 'primary', 'secondary', 'tertiary', 'decomposer'] as Role[]).map((r) => <Chip key={r} color={ROLE_META[r].color}>{ROLE_META[r].emoji} {ROLE_META[r].label}</Chip>)}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11.5px] font-semibold text-ink/60">
        {kinds.map((k) => (
          <span key={k} className="flex min-w-0 items-center gap-1.5">
            <svg width="26" height="8" aria-hidden className="shrink-0"><line x1="1" y1="4" x2="25" y2="4" stroke={LINK_META[k].color} strokeWidth="2" strokeDasharray={LINK_META[k].dash} /></svg>
            <span className="truncate">{LINK_META[k].label}</span>
          </span>
        ))}
      </div>
      <p className="mt-2 text-[11.5px] leading-snug text-ink/50">Arrows point from the food to the eater. A dashed red ring: nothing to eat here.</p>
    </Box>
  );
}

/** when nothing is picked: the longest food chains, anything that needs food, and the key */
function Overview({ web, hungry, chain, setChain, onPick }: { web: FoodWeb; hungry: WebNode[]; chain: number | null; setChain: (i: number) => void; onPick: (id: string) => void }) {
  return (
    <div className="space-y-2.5">
      <p className="rounded-2xl bg-[#3d85c6]/[0.08] px-3 py-2 text-[12.5px] leading-snug text-ink/70 ring-1 ring-[#3d85c6]/15">
        👆 <b className="text-ink/85">Tap an organism</b> to light up what it eats and what eats it — then ask <i>“What if it disappeared?”</i>
      </p>
      <Box title="🔗 Food chains">
        <p className="mb-2 text-[12px] leading-snug text-ink/55">Each follows energy from a producer up to a predator. Tap one to trace it.</p>
        {web.chains.length === 0 && <p className="text-[12.5px] text-ink/60">No chains yet — add an animal that eats one of your plants.</p>}
        <div className="space-y-1.5">
          {web.chains.slice(0, 5).map((c, i) => (
            <button key={i} type="button" onClick={() => setChain(i)} aria-pressed={chain === i}
              className={clsx('flex w-full flex-wrap items-center gap-1 rounded-xl px-2 py-1.5 text-left text-[12px] font-semibold ring-1 transition', chain === i ? 'bg-amber-100 ring-amber-400' : 'bg-white ring-black/[0.06] hover:bg-black/[0.02]')}>
              {c.map((id, k) => {
                const n = web.byId.get(id);
                return (
                  <span key={id} className="flex items-center gap-1">
                    {k > 0 && <ArrowRight size={12} className="text-ink/35" />}
                    {n?.def ? <AssetThumb id={n.def.id} emoji={n.emoji} size={20} /> : <span>{n?.emoji}</span>}
                    <span className="max-w-[92px] truncate">{n?.name}</span>
                  </span>
                );
              })}
              <span className="ml-auto rounded-full bg-black/5 px-1.5 text-[10.5px] text-ink/50">{c.length} links</span>
            </button>
          ))}
        </div>
      </Box>
      {hungry.length > 0 && (
        <section className="rounded-2xl bg-red-50 p-3 ring-1 ring-red-200">
          <h3 className="font-display text-[12px] font-bold uppercase tracking-wider text-red-800">⚠️ Nothing to eat</h3>
          <p className="mb-2 mt-0.5 text-[12px] text-red-900/70">These animals can’t find their food here. Tap one to see what would feed it.</p>
          <div className="flex flex-wrap gap-1.5">
            {hungry.map((n) => <OrgChip key={n.id} n={n} onClick={() => onPick(n.id)} />)}
          </div>
        </section>
      )}
      <Legend />
    </div>
  );
}

/** an organism as a chip: its portrait and name (`tint`: edged and washed in a colour) */
function OrgChip({ n, onClick, className, extra, tint }: { n: WebNode; onClick: () => void; className?: string; extra?: ReactNode; tint?: string }) {
  return (
    <button type="button" onClick={onClick} className={clsx('flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2.5 text-[12.5px] font-semibold', !tint && 'bg-white ring-1 ring-black/10 hover:bg-black/[0.03]', className)}
      style={tint ? { background: tint + '14', boxShadow: `inset 0 0 0 1.5px ${tint}`, color: tint } : undefined}>
      <span className="grid h-6 w-6 place-items-center rounded-full bg-black/[0.03]">{n.def ? <AssetThumb id={n.def.id} emoji={n.emoji} size={22} /> : <span className="text-[14px]">{n.emoji}</span>}</span>
      {n.name}{extra}
    </button>
  );
}

function Details({ web, node, whatIf, setWhatIf, impact, onPick, onClose, onVisit, profileKey, short, onFold }: {
  web: FoodWeb; node: WebNode; whatIf: boolean; setWhatIf: (v: boolean) => void; impact: ReturnType<typeof removalImpact> | null;
  onPick: (id: string) => void; onClose: () => void; onVisit: (actorId: string) => void; profileKey: number;
  /** just the card at the top (phones, folded dock); `onFold` unfolds it */
  short?: boolean; onFold?: () => void;
}) {
  const engine = useEngine();
  const food = web.food(node.id), eaters = web.eaters(node.id);
  const d = node.def;
  const rm = ROLE_META[node.role];
  const water = hasWater(engine) || !!engine.env.underwater;
  const home = useHome();
  const present = useMemo(() => web.nodes.filter((n) => n.def).map((n) => n.def!), [web]);
  const suggestions = useMemo(() => {
    if (!d || !node.hungry) return [];
    const allowed = (x: AssetDef) => isUnlocked('lib-all') || !homeOf(x).length || !!home?.lives(x) || homeOf(x).some((b) => habitatUnlocked(b));
    return foodSuggestions(d, home ? (x) => !x.formOf && home.lives(x) : 'blank', present, { water, allowed });
  }, [d, node.hungry, home, present, water, profileKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [adding, setAdding] = useState<string | null>(null);
  const add = async (x: AssetDef) => {
    setAdding(x.id);
    uiSound('place'); haptic(12);
    const spot = engine.findSpot(x, engine.controls.target.clone());
    const a = await engine.addActor(x.id, spot);
    if (a && x.living !== false) notePlaced(x.id, x.name);
    setAdding(null);
  };
  const tl = node.tl;
  const partners = d ? partnersOf(d.id).filter((p) => web.nodes.some((n) => n.def?.id === p.other)) : [];
  return (
    <div className="space-y-2.5">
      <div className="rounded-2xl bg-white p-3 ring-1 ring-black/[0.06]" style={{ boxShadow: `inset 4px 0 0 ${node.hungry ? '#e5484d' : rm.color}` }}>
        <div className="flex items-start gap-2.5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-black/[0.04]">{d ? <AssetThumb id={d.id} emoji={node.emoji} size={44} /> : <span className="text-3xl">{node.emoji}</span>}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[16px] font-bold leading-tight">{node.name}{node.count > 1 ? ` ×${node.count}` : ''}</div>
            <div className="mt-0.5 flex flex-wrap gap-1">
              <Chip color={node.source ? '#8a7a62' : rm.color}>{node.source ? 'Always here' : `${rm.emoji} ${rm.label}`}</Chip>
              {!node.source && !node.hungry && node.role !== 'producer' && node.role !== 'decomposer' && <Chip color="#5a6b7d" className="cursor-help"><span title="Trophic level: 1 for producers, one more for each step up the food chain">level {tl.toFixed(1)}</span></Chip>}
            </div>
          </div>
          {onFold && (
            <button type="button" onClick={onFold} aria-expanded={!short} aria-label={short ? 'More about it' : 'Less about it'} title={short ? 'More about it' : 'Less about it'}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-black/[0.05] text-ink/60 hover:bg-black/10">{short ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>
          )}
          <button type="button" onClick={onClose} aria-label="Back to the food chains" title="Back to the food chains" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-black/[0.05] text-ink/60 hover:bg-black/10"><X size={17} /></button>
        </div>
        <p className={clsx('mt-2 text-[12.5px] leading-snug text-ink/70', short && 'line-clamp-2')}>
          {node.source ? node.source.blurb
            : node.role === 'producer' ? (d?.category === 'animals' ? 'Bacteria inside it make its food from chemicals in the vent water — down here, in the dark, that is where the food chains start.' : 'Makes its own food from sunlight, water and air — the start of every food chain here.')
              : d ? <>In the wild it eats {dietText(d)}.{node.hungry ? '' : levelText(tl, node.role)}</> : null}
        </p>
        {!node.source && (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => onVisit(node.ids[0])} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-black/[0.05] font-display text-[13px] font-semibold text-ink/75 hover:bg-black/10"><Crosshair size={15} /> Show me</button>
            <button type="button" data-tour="web-whatif" aria-pressed={whatIf} onClick={() => { if (!whatIf) learnSignal('web-whatif'); setWhatIf(!whatIf); }} className={clsx('flex h-10 items-center justify-center gap-1.5 rounded-xl font-display text-[13px] font-semibold transition', whatIf ? 'bg-ink text-white' : 'bg-black/[0.05] text-ink/75 hover:bg-black/10')}><Skull size={15} /> What if…?</button>
          </div>
        )}
      </div>

      {!short && <>
      {whatIf && impact && (
        <Box title={`If the ${node.name.toLowerCase()} disappeared…`}>
          {impact.starve.length === 0 && impact.lose.length === 0 && impact.freed.length === 0 && <p className="text-[12.5px] text-ink/65">Nothing here depends on it directly — but every species plays a part.</p>}
          {impact.starve.length > 0 && <Effect color={MARK.starve} title="would have nothing left to eat" ids={impact.starve} web={web} onPick={onPick} />}
          {impact.lose.length > 0 && <Effect color={MARK.lose} title="would lose one of their foods" ids={impact.lose} web={web} onPick={onPick} />}
          {impact.freed.length > 0 && <Effect color={MARK.freed} title="would lose a predator — and might grow too many" ids={impact.freed} web={web} onPick={onPick} />}
        </Box>
      )}

      {node.hungry && d && (
        <section className="rounded-2xl bg-red-50 p-3 text-[12.5px] ring-1 ring-red-200">
          <h3 className="font-display text-[12px] font-bold uppercase tracking-wider text-red-800">Nothing to eat here</h3>
          <p className="mt-0.5 text-red-900/75">It needs {dietText(d)}{d.category === 'animals' && d.mass && d.mass > 5 ? ' — prey it is big enough to catch' : ''}.</p>
          {suggestions.length > 0 && (
            <>
              <div className="mt-2 text-[11.5px] font-bold uppercase tracking-wide text-red-900/60">Would feed it</div>
              <div className="mt-1 space-y-1.5">
                {suggestions.map((x) => (
                  <div key={x.id} className="flex items-center gap-2 rounded-xl bg-white px-2 py-1.5 ring-1 ring-red-100">
                    <AssetThumb id={x.id} emoji={x.emoji} size={30} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{x.name}</span><span className="block text-[11px] text-ink/50">{ROLE_META[roleOf(x)].label}</span></span>
                    <button type="button" disabled={adding === x.id} onClick={() => void add(x)} className="dd-3d flex h-9 items-center gap-1 rounded-xl bg-[#3bb34a] px-3 font-display text-[12.5px] font-bold text-white [--edge:#23802f] disabled:opacity-50"><Plus size={14} /> Add</button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {food.length > 0 && <Links title={node.role === 'decomposer' ? '♻ Breaks down' : '🍽️ Gets food from'} edges={food} side="from" web={web} onPick={onPick} />}
      {eaters.length > 0 && <Links title={node.source?.food === 'detritus' ? '♻ Recycled by' : '⚠️ Eaten by'} edges={eaters} side="to" web={web} onPick={onPick} />}
      {!node.source && node.role !== 'decomposer' && (
        <p className="rounded-2xl bg-black/[0.03] px-3 py-2 text-[12px] leading-snug text-ink/60">🍂 When it dies, or drops leaves and droppings, decomposers recycle it into nutrients for the plants.</p>
      )}
      {partners.length > 0 && (
        <section className="rounded-2xl bg-emerald-50 p-3 text-[12.5px] ring-1 ring-emerald-200">
          <h3 className="font-display text-[12px] font-bold uppercase tracking-wider text-emerald-800">🤝 Partners</h3>
          {partners.map((p) => <p key={p.other} className="mt-1 text-emerald-900/80"><b>{getDef(p.other)?.name}:</b> {p.how}</p>)}
        </section>
      )}
      </>}
    </div>
  );
}

function levelText(tl: number, role: Role) {
  if (role === 'decomposer') return ' It breaks down dead matter, returning nutrients to the soil.';
  if (tl < 2.3) return ' Here it is a plant-eater: one step above the producers.';
  if (tl < 2.8) return ' Here it eats both plants and animals (an omnivore).';
  if (tl < 3.5) return ' Here it mostly eats plant-eaters.';
  return ' Here it eats other predators too — near the top of the web.';
}

function Links({ title, edges, side, web, onPick }: { title: string; edges: WebEdge[]; side: 'from' | 'to'; web: FoodWeb; onPick: (id: string) => void }) {
  // main links as chips; scavenging and egg-raiding grouped on their own lines
  const groups: [LinkKind | 'main', WebEdge[]][] = [['main', edges.filter((e) => e.kind !== 'scavenges' && e.kind !== 'eggs')], ['eggs', edges.filter((e) => e.kind === 'eggs')], ['scavenges', edges.filter((e) => e.kind === 'scavenges')]];
  const label = (k: LinkKind | 'main') => (k === 'eggs' ? (side === 'from' ? 'Raids the eggs of' : 'Its eggs are raided by') : k === 'scavenges' ? (side === 'from' ? 'Eats the remains of' : 'Its remains feed') : '');
  return (
    <Box title={title}>
      <div className="space-y-2">
        {groups.filter(([, list]) => list.length).map(([k, list]) => (
          <div key={k}>
            {k !== 'main' && <div className="mb-1 text-[11px] font-bold uppercase tracking-wide" style={{ color: LINK_META[k].color }}>{label(k)}</div>}
            <div className="flex flex-wrap gap-1.5">
              {list.map((e) => {
                const n = web.byId.get(e[side])!;
                return (
                  <span key={e[side] + e.kind} title={e.food && FOOD_LABEL[e.food] ? `as ${FOOD_LABEL[e.food]}` : undefined}>
                    <OrgChip n={n} onClick={() => onPick(n.id)}
                      extra={e.kind === 'parasite' ? <span className="ml-1 rounded-full px-1.5 text-[10px] font-bold uppercase" style={{ background: LINK_META.parasite.color + '22', color: LINK_META.parasite.color }}>{side === 'from' ? 'host' : 'parasite'}</span> : undefined} />
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Box>
  );
}

function Effect({ color, title, ids, web, onPick }: { color: string; title: string; ids: string[]; web: FoodWeb; onPick: (id: string) => void }) {
  return (
    <div className="mt-1.5 first:mt-0">
      <div className="mb-1 flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color }}><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{ids.length === 1 ? 'This' : 'These'} {title}:</div>
      <div className="flex flex-wrap gap-1">
        {ids.map((id) => { const n = web.byId.get(id); return n ? <OrgChip key={id} n={n} tint={color} onClick={() => onPick(id)} /> : null; })}
      </div>
    </div>
  );
}
