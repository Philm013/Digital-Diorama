import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as Press, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { Check, LoaderCircle, Minus, MoveHorizontal, Navigation2, Plus, Trash2, X } from 'lucide-react';
import { getDef } from 'world-engine/assets/catalog';
import { b64ToBytes } from 'world-engine/core/types';
import type { Made } from 'world-engine/region/maker';
import type { Mark, Region, RegionPlan } from 'world-engine/region/types';
import { MARKS, markAt, smoothLine } from 'world-engine/region/words';
import { worksById } from 'world-engine/region/works';
import { isTypingTarget } from '../hooks';
import { IconBtn, Slider, ToneContext } from '../common';
import { haptic, uiSound } from '../feedback';
import type { Busy, ChangePlan } from './usePlan';

/** what the next tap on the map puts there */
export interface Tool { kind: Mark['kind']; asset?: string }
type Point = [number, number];

const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
export const markName = (m: Tool) => (m.kind === 'landmark' ? getDef(m.asset ?? '')?.name : m.kind === 'site' ? worksById(m.asset ?? '')?.name : null) ?? MARKS[m.kind].name;
export const markEmoji = (m: Tool) => (m.kind === 'landmark' ? getDef(m.asset ?? '')?.emoji : m.kind === 'site' ? worksById(m.asset ?? '')?.emoji : null) ?? MARKS[m.kind].emoji;
const INK: Record<string, string> = { mountain: '#7a4f2c', hill: '#8d6a34', plateau: '#8d6a34', hollow: '#6d5a86', lake: '#1f6fb5', river: '#1f6fb5', wood: '#2c7a3a', clearing: '#b98a12', road: '#8a5a1f' };

/** a canvas that shows a picture of the land, redrawn when the picture changes */
function Sheet({ paint, of, style, className }: { paint: (pen: CanvasRenderingContext2D, sheet: HTMLCanvasElement) => void; of: unknown; style: React.CSSProperties; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const c = ref.current, pen = c?.getContext('2d'); if (c && pen) paint(pen, c); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [of]);
  return <canvas ref={ref} aria-hidden className={clsx('pointer-events-none absolute', className)} style={style} />;
}
/** the plant communities in their colours, one pixel for each point that was surveyed */
function tint({ zones }: Region, pen: CanvasRenderingContext2D, sheet: HTMLCanvasElement) {
  const { nx, nz, names } = zones, grid = b64ToBytes(zones.grid), shades = names.map((n) => parseInt(n.colour.slice(1), 16)), img = new ImageData(nx, nz);
  for (let k = 0; k < nx * nz; k++) { const c = shades[grid[k]]; if (c === undefined) continue; img.data.set([c >> 16, (c >> 8) & 255, c & 255, 185], k * 4); }
  sheet.width = nx; sheet.height = nz;
  pen.putImageData(img, 0, 0);
}

/**
 * The map the world builder works on. It shows the finished land of the plan, and lies under everything that is put on it
 * by hand: a tap with a tool places a mountain or a farm, a stroke draws a river or a road, pins are dragged to where they
 * should be. What the land has laid out by itself (its village, its places of work) has pins too: one that is dragged
 * stays where it is put. Wheel, pinch and the two buttons bring it closer; dragging moves it.
 *
 * In the studio it is the map of the land as it stands (`onGo`): there a tap goes to that spot, and it shows where one is.
 */
export function WorldMap({ plan, made, busy, failed, tool, onTool, picked, onPick, change, names, nature, ping, here, onGo, children }: {
  plan: RegionPlan; made: Made | null; busy: Busy | null; failed: string;
  tool: Tool | null; onTool: (t: Tool | null) => void;
  /** which of the plan's marks is being worked on */
  picked: number | null; onPick: (i: number | null) => void;
  change: ChangePlan;
  /** whether the buildings are named, and the plant communities shown in their colours */
  names: boolean; nature: boolean;
  /** a spot to point at; `n` goes up each time */
  ping: { at: Point; n: number } | null;
  /** where one stands in it, and which way one looks */
  here?: { x: number; z: number; turn: number };
  /** nothing is put on it: a tap asks to go there */
  onGo?: (at: Point, what?: Tool) => void;
  /** controls of the screen's own, in the upper right corner */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ w: 0, h: 0 }), [view, setView] = useState({ x: 0, z: 0, k: 1 });
  useLayoutEffect(() => {
    const el = box.current!, ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    setSize({ w: el.clientWidth, h: el.clientHeight });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- from the land to the screen and back. (Until a land of another shape is ready, its marks lie on the old one in proportion.)
  const { width: W, depth: D } = made?.region.plan ?? plan, kx = W / plan.width, kz = D / plan.depth, rim = size.w < 560 ? 12 : 30;
  const fit = Math.max(0.05, Math.min((size.w - rim * 2) / W, (size.h - rim * 2) / D)), s = fit * view.k;
  const px = (x: number, z: number): Point => [size.w / 2 + (x * kx - view.x) * s, size.h / 2 + (z * kz - view.z) * s];
  const land = (e: { clientX: number; clientY: number }): Point => { const r = box.current!.getBoundingClientRect(); return [(view.x + (e.clientX - r.left - size.w / 2) / s) / kx, (view.z + (e.clientY - r.top - size.h / 2) / s) / kz]; };
  const inside = ([x, z]: Point): Point => [clamp(x, -plan.width / 2 + 2, plan.width / 2 - 2), clamp(z, -plan.depth / 2 + 2, plan.depth / 2 - 2)];
  const look = (x: number, z: number, k: number) => { const t = fit * k, mx = Math.max(0, W / 2 - (size.w / 2 - rim) / t), mz = Math.max(0, D / 2 - (size.h / 2 - rim) / t); setView({ x: clamp(x, -mx, mx), z: clamp(z, -mz, mz), k }); };
  /** brings it closer (or less close) round a point of the screen */
  const zoom = (by: number, at?: { clientX: number; clientY: number }) => {
    const k = clamp(view.k * by, 1, 9), r = box.current!.getBoundingClientRect(), ax = at ? at.clientX - r.left - size.w / 2 : 0, ay = at ? at.clientY - r.top - size.h / 2 : 0;
    look(view.x + ax / s - ax / (fit * k), view.z + ay / s - ay / (fit * k), k);
  };
  const zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  useEffect(() => {
    const el = box.current!, wheel = (e: WheelEvent) => { e.preventDefault(); zoomNow.current(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), e); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  // a spot that is pointed at comes into view
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!ping) return;
    if (view.k > 1) look(ping.at[0], ping.at[1], view.k);
    setShown(ping.n);
    const t = window.setTimeout(() => setShown(0), 3200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ping]);

  // ---- changing what is on the map
  const { marks } = plan;
  const put = (i: number, m: Mark, step = true) => change((p) => ({ ...p, marks: p.marks.map((q, j) => (j === i ? m : q)) }), step);
  const drop = (i: number) => { change((p) => ({ ...p, marks: p.marks.filter((_, j) => j !== i) })); onPick(null); uiSound('trash'); };
  const add = (m: Mark) => {
    // (there is one village, one railway, and one of each place of work)
    const rest = marks.filter((q) => !(m.kind === q.kind && (m.kind === 'village' || m.kind === 'rail' || (m.kind === 'site' && m.asset === (q as typeof m).asset))));
    // (a river that is drawn is a river, where the plan has none so far)
    change({ marks: [...rest, m], ...(m.kind === 'river' && !plan.river ? { river: 2 } : {}), ...(m.kind === 'rail' ? { rail: true } : {}) });
    onPick(rest.length);
    onTool(null);
    uiSound('place'); haptic(8);
  };

  // ---- fingers on the map itself
  const fingers = useRef(new Map<number, { clientX: number; clientY: number }>());
  const act = useRef<{ how: 'tap' | 'pan' | 'pinch' | 'line' | 'area'; from: { clientX: number; clientY: number }; view: typeof view; span: number } | null>(null);
  const [line, setLine] = useState<Point[]>([]), [ghost, setGhost] = useState<{ at: Point; r: number } | null>(null);
  const drawing = tool ? MARKS[tool.kind].draw : null, usual = tool && drawing === 'area' ? (markAt(tool.kind, [[0, 0]], plan) as { r: number }).r : 0;
  const pair = () => { const [a, b] = [...fingers.current.values()]; return { mid: { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }, span: Math.max(20, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) }; };
  const down = (e: Press<HTMLDivElement>) => {
    if (e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    const from = { clientX: e.clientX, clientY: e.clientY };
    if (fingers.current.size === 2) { const p = pair(); act.current = { how: 'pinch', from: p.mid, view, span: p.span }; setLine([]); setGhost(null); return; }
    act.current = { how: drawing === 'line' ? 'line' : drawing === 'area' ? 'area' : 'tap', from, view, span: 0 };
    if (drawing === 'line') setLine([inside(land(e))]);
    if (drawing === 'area') setGhost({ at: inside(land(e)), r: usual });
  };
  const move = (e: Press<HTMLDivElement>) => {
    const a = act.current;
    if (!a) { if (e.pointerType === 'mouse' && drawing === 'area') setGhost({ at: inside(land(e)), r: usual }); return; }
    if (!fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    if (a.how === 'pinch' && fingers.current.size >= 2) {
      const { mid, span } = pair(), k = clamp((a.view.k * span) / a.span, 1, 9), r = box.current!.getBoundingClientRect(), was = fit * a.view.k, at = (p: typeof mid): Point => [p.clientX - r.left - size.w / 2, p.clientY - r.top - size.h / 2], f = at(a.from), t = at(mid);
      look(a.view.x + f[0] / was - t[0] / (fit * k), a.view.z + f[1] / was - t[1] / (fit * k), k);
      return;
    }
    const dx = e.clientX - a.from.clientX, dy = e.clientY - a.from.clientY, far = Math.hypot(dx, dy);
    if (a.how === 'line') { const p = inside(land(e)); setLine((l) => (l.length && Math.hypot(p[0] - l[l.length - 1][0], p[1] - l[l.length - 1][1]) * s < 5 ? l : [...l, p])); return; }
    if (a.how === 'area') { const [, low, high] = MARKS[tool!.kind].r!; setGhost((g) => (g && far > 12 ? { at: g.at, r: Math.round(clamp(far / s, low, high)) } : g)); return; }
    if (a.how === 'tap' && far > 7) a.how = 'pan';
    if (a.how === 'pan') look(a.view.x - dx / s, a.view.z - dy / s, view.k);
  };
  const up = (e: Press<HTMLDivElement>) => {
    fingers.current.delete(e.pointerId);
    const a = act.current;
    if (!a || fingers.current.size) { if (a?.how === 'pinch') act.current = fingers.current.size ? { ...a, how: 'pan', from: [...fingers.current.values()][0], view } : null; return; }
    act.current = null;
    if (a.how === 'line' && tool) {
      const path = smoothLine(line, 2.5), long = path.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
      setLine([]);
      if (path.length > 1 && long > 20) add(markAt(tool.kind, path, plan));
    } else if (a.how === 'area' && tool && ghost) { add({ ...markAt(tool.kind, [ghost.at], plan), r: ghost.r } as Mark); setGhost(null); } else if (a.how === 'tap') { if (tool) add(markAt(tool.kind, [inside(land(e))], plan, tool.asset)); else if (onGo) onGo(inside(land(e))); else onPick(null); }
  };
  const lose = (e: Press<HTMLDivElement>) => { fingers.current.delete(e.pointerId); if (!fingers.current.size) { act.current = null; setLine([]); setGhost(null); } };

  // ---- pins: a tap picks one, a drag moves it
  const held = useRef<{ key: string; from: Point; at: Point; moved: boolean } | null>(null), [moving, setMoving] = useState<{ key: string; at: Point } | null>(null);
  const grab = (key: string, start: Point, drag: ((at: Point) => void) | null, tap: () => void, keys?: (by: Point) => void, bound = inside) => ({
    onPointerDown: (e: Press<HTMLElement>) => { if (e.button > 0) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); held.current = { key, from: [e.clientX, e.clientY], at: start, moved: false }; },
    onPointerMove: (e: Press<HTMLElement>) => {
      const h = held.current;
      if (!h || h.key !== key || !drag) return;
      const dx = e.clientX - h.from[0], dy = e.clientY - h.from[1];
      if (!h.moved && Math.hypot(dx, dy) < 6) return;
      h.moved = true; h.at = bound([start[0] + dx / s / kx, start[1] + dy / s / kz]);
      setMoving({ key, at: h.at });
    },
    onPointerUp: (e: Press<HTMLElement>) => { e.stopPropagation(); const h = held.current; held.current = null; setMoving(null); if (!h || h.key !== key) return; if (h.moved) { drag?.(h.at); haptic(6); } else { uiSound('tick'); tap(); } },
    onPointerCancel: () => { held.current = null; setMoving(null); },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d && keys) { e.preventDefault(); e.stopPropagation(); keys([d[0] * (e.shiftKey ? 10 : 2), d[1] * (e.shiftKey ? 10 : 2)]); }
    },
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || picked === null || !marks[picked]) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); drop(picked); } else if (e.key === 'Escape') { e.stopPropagation(); onPick(null); }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });

  // ---- what the land has laid out by itself: its village and its places of work (a pin of one's own takes the place of each)
  const region = made?.region;
  const own = useMemo(() => {
    if (!region) return [];
    const list: { key: string; tool: Tool; at: Point }[] = [], on = plan.works ?? [];
    if (region.heart && plan.people > 1 && !marks.some((m) => m.kind === 'village')) list.push({ key: 'village', tool: { kind: 'village' }, at: region.heart });
    for (const q of region.sites) if (on.includes(q.id) && !marks.some((m) => m.kind === 'site' && m.asset === q.id)) list.push({ key: q.id, tool: { kind: 'site', asset: q.id }, at: [q.x, q.z] });
    return list;
  }, [region, plan.works, plan.people, marks]);

  // ---- names, as many as there is room for
  const where = (m: Mark): Point => ('path' in m ? m.path[Math.floor(m.path.length / 2)] : [m.x, m.z]);
  // the names there is room for: the pins' first, under the pin or over it, then the buildings'. None lies on another one, on a
  // pin or on the map's own furniture (its scale and its buttons); more of them fit as the map comes closer
  const { labels, sides } = useMemo(() => {
    const taken: [number, number, number, number][] = [[0, size.h - 46, 156, size.h], [size.w - 56, 0, size.w, 210]];
    const labels: { text: string; at: Point; key: number }[] = [], sides = new Map<string, 'under' | 'over'>();
    if (!region || !names) return { labels, sides };
    const fits = (text: string, x: number, y: number) => {
      const w = text.length * 2.9 + 6, r: [number, number, number, number] = [x - w, y, x + w, y + 18];
      if (r[0] < 4 || r[2] > size.w - 4 || r[1] < 4 || r[3] > size.h - 4 || taken.some((t) => t[0] < r[2] && t[2] > r[0] && t[1] < r[3] && t[3] > r[1])) return false;
      taken.push(r); return true;
    };
    const pins = [...marks.map((m, i) => ({ key: `m${i}`, at: where(m), name: 'path' in m ? '' : markName(m as Tool) })), ...own.map((o) => ({ key: o.key, at: o.at, name: markName(o.tool) }))].map((p) => ({ ...p, at: px(...p.at) }));
    for (const { at: [x, y] } of pins) taken.push([x - 20, y - 20, x + 20, y + 20]);
    for (const { key, name, at: [x, y] } of pins) { if (name && fits(name, x, y + 20)) sides.set(key, 'under'); else if (name && fits(name, x, y - 38)) sides.set(key, 'over'); }
    region.items.forEach((it, key) => {
      if (it.role !== 'landmark') return;
      const text = it.name ?? getDef(it.asset)?.name ?? '', [x, y] = px(it.x, it.z);
      if (fits(text, x, y + 3)) labels.push({ text, at: [x, y], key });
    });
    return { labels, sides };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, names, marks, own, size, view, s]);

  const at = (key: string, p: Point): Point => px(...(moving?.key === key ? moving.at : p));
  const [left, top] = [size.w / 2 + (-W / 2 - view.x) * s, size.h / 2 + (-D / 2 - view.z) * s], sheet = { left, top, width: W * s, height: D * s };
  const sketch = (pts: Point[]) => pts.map((p) => px(...p).map((v) => v.toFixed(1)).join(',')).join(' ');
  const bar = [10, 20, 50, 100, 200].find((m) => m * s > 54) ?? 200, current = picked !== null ? marks[picked] : undefined, edit = current ? MARKS[current.kind] : null;
  // how far an area reaches is pulled at its edge: the right one, or the left one where the right one lies off the map
  const area = current && 'r' in current ? current : null, side = area && area.x * kx + area.r > W / 2 - 4 && area.x * kx - area.r > -W / 2 + 4 ? -1 : 1;
  const rimOf = (a: typeof area): Point => (a ? [clamp(a.x + (side * a.r) / kx, -plan.width / 2, plan.width / 2), a.z] : [0, 0]);
  const reach = (a: NonNullable<typeof area>, at: Point) => { const [, low, high] = MARKS[a.kind].r!; return Math.round(clamp(a.r + side * (at[0] - rimOf(a)[0]) * kx, low, high)); };
  return (
    <div ref={box} data-map className={clsx('absolute inset-0 touch-none select-none overflow-hidden', tool ? 'cursor-crosshair' : view.k > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={lose} onPointerLeave={() => { if (!act.current) setGhost(null); }} role="application" aria-label={onGo ? 'Map of this world: tap where you want to go' : 'Map of your world'}>
      {/* ---- the sheet */}
      <div className="pointer-events-none absolute rounded-[6px] bg-[#e9dcc0] shadow-[0_0_0_7px_#f7eedb,0_0_0_8px_rgba(60,40,10,.35),0_26px_60px_-18px_rgba(0,0,0,.75)]" style={sheet} />
      {made?.map && <Sheet of={made} style={sheet} className="rounded-[2px]" paint={(pen, c) => { const m = made.map!; c.width = m.width; c.height = m.height; pen.putImageData(new ImageData(m.data, m.width, m.height), 0, 0); }} />}
      {region && nature && <Sheet of={region} style={{ ...sheet, imageRendering: 'pixelated' }} className="rounded-[2px] mix-blend-multiply" paint={(pen, c) => tint(region, pen, c)} />}
      {!made && !failed && <div className="pointer-events-none absolute grid place-items-center font-display text-[15px] font-semibold text-[#6b4a2c]/70" style={sheet}><span className="flex flex-col items-center gap-2"><LoaderCircle size={28} className="animate-spin" />Drawing your land…</span></div>}

      {/* ---- areas and lines put there by hand */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        {marks.map((m, i) => {
          const on = i === picked, ink = INK[m.kind] ?? '#3d2a00';
          if ('path' in m) return <g key={i}><polyline points={sketch(m.path)} fill="none" stroke="#fff" strokeWidth={on ? 7 : 5} strokeLinejoin="round" strokeLinecap="round" opacity={0.85} /><polyline points={sketch(m.path)} fill="none" stroke={ink} strokeWidth={on ? 3.5 : 2.5} strokeDasharray="7 6" strokeLinejoin="round" strokeLinecap="round" /></g>;
          if (!('r' in m)) return null;
          const [x, y] = at(`m${i}`, [m.x, m.z]), r = (moving?.key === 'size' && on ? reach(m, moving.at) : m.r) * s;
          return <g key={i}><circle cx={x} cy={y} r={r} fill={ink} fillOpacity={on ? 0.16 : 0.07} stroke="#fff" strokeWidth={on ? 4 : 3} opacity={0.9} /><circle cx={x} cy={y} r={r} fill="none" stroke={ink} strokeWidth={on ? 2 : 1.5} strokeDasharray="6 5" /></g>;
        })}
        {line.length > 1 && <><polyline points={sketch(line)} fill="none" stroke="#fff" strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" opacity={0.9} /><polyline points={sketch(line)} fill="none" stroke={INK[tool?.kind ?? 'river']} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" /></>}
        {ghost && tool && (() => { const [x, y] = px(...ghost.at); return <circle cx={x} cy={y} r={ghost.r * s} fill={INK[tool.kind]} fillOpacity={0.2} stroke="#fff" strokeWidth={3} strokeDasharray="8 6" />; })()}
      </svg>

      {labels.map(({ text, at: [x, y], key }) => (
        <span key={key} className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-[#fffaf0]/85 px-1.5 text-[11px] font-bold leading-[16px] text-[#3b2c17] shadow-[0_1px_2px_rgba(0,0,0,.3)]" style={{ left: x, top: y + 4 }}>{text}</span>
      ))}

      {/* ---- pins */}
      {own.map(({ key, tool: t, at: p }) => (
        <Pin key={key} xy={at(key, p)} emoji={markEmoji(t)} name={markName(t)} named={moving?.key === key ? 'under' : sides.get(key)} soft busy={!!tool}
          title={onGo ? `Go to: ${markName(t)}` : `${markName(t)}: drag it to where you want it`}
          {...(onGo ? grab(key, p, null, () => onGo(p, t)) : grab(key, p, (q) => add({ kind: t.kind, x: q[0], z: q[1], ...(t.asset ? { asset: t.asset } : {}) } as Mark), () => add({ kind: t.kind, x: p[0], z: p[1], ...(t.asset ? { asset: t.asset } : {}) } as Mark)))} />
      ))}
      {marks.map((m, i) => {
        const p = where(m), key = `m${i}`, on = i === picked;
        return (
          <Pin key={key} xy={at(key, p)} emoji={markEmoji(m as Tool)} name={markName(m as Tool)} named={on ? 'under' : sides.get(key)} on={on} busy={!!tool} title={markName(m as Tool)}
            {...grab(key, p, 'path' in m ? (q) => { const dx = q[0] - p[0], dz = q[1] - p[1]; put(i, { ...m, path: m.path.map(([x, z]) => inside([x + dx, z + dz])) }); onPick(i); } : (q) => { put(i, { ...m, x: q[0], z: q[1] }); onPick(i); }, () => onPick(on ? null : i),
              'path' in m ? undefined : ([dx, dz]) => { const [x, z] = inside([m.x + dx, m.z + dz]); put(i, { ...m, x, z }); })} />
        );
      })}
      {area && picked !== null && !tool && (() => {
        const start = rimOf(area), [x, y] = px(...(moving?.key === 'size' ? rimOf({ ...area, r: reach(area, moving.at) }) : start)), [, low, high] = MARKS[area.kind].r!;
        return (
          <button type="button" aria-label={`How far the ${MARKS[area.kind].name.toLowerCase()} reaches`} className="absolute z-[3] grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none place-items-center rounded-full bg-white text-[#3d2a00] shadow-[0_2px_8px_rgba(0,0,0,.45)]" style={{ left: x, top: y }}
            {...grab('size', start, (q) => put(picked, { ...area, r: reach(area, q) }), () => {}, ([dx]) => put(picked, { ...area, r: clamp(area.r + side * dx, low, high) }), (q) => q)}><MoveHorizontal size={16} /></button>
        );
      })()}
      {here && region && (() => {
        const [x, y] = px(clamp(here.x, -W / 2, W / 2), clamp(here.z, -D / 2, D / 2));
        return (
          <span className="pointer-events-none absolute z-[4] -translate-x-1/2 -translate-y-1/2" style={{ left: x, top: y }} role="img" aria-label="You are here">
            <span className="absolute -inset-2 rounded-full bg-[#2b7cff]/25" />
            <Navigation2 size={26} strokeWidth={2.4} className="relative fill-[#2b7cff] text-white drop-shadow-[0_2px_3px_rgba(0,0,0,.5)]" style={{ rotate: `${180 - (here.turn * 180) / Math.PI}deg` }} />
          </span>
        );
      })()}
      {ping && shown === ping.n && (() => { const [x, y] = px(ping.at[0] / kx, ping.at[1] / kz); return <span key={ping.n} className="pointer-events-none absolute z-[4]" style={{ left: x, top: y }}><span className="absolute -left-7 -top-7 h-14 w-14 animate-ping rounded-full border-4 border-[#ff5a36]" /><span className="absolute -left-3.5 -top-3.5 h-7 w-7 rounded-full border-4 border-[#ff5a36] bg-white/40 shadow-lg" /></span>; })()}

      {/* ---- what is going on, and the controls */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[5] flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col items-start gap-2">
          {tool && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-[#ffd75e] py-1.5 pl-3 pr-1.5 text-[13px] font-bold leading-tight text-[#3d2a00] shadow-lg" role="status" onPointerDown={(e) => e.stopPropagation()}>
              <span className="text-[18px]">{markEmoji(tool)}</span>
              <span>{drawing === 'line' ? `Draw the ${markName(tool).toLowerCase()} on the map` : drawing === 'area' ? `Tap where the ${markName(tool).toLowerCase()} should be` : `Tap where the ${markName(tool).toLowerCase()} should stand`}{drawing === 'area' && <span className="block text-[11px] font-semibold opacity-70">Pull outwards to make it larger</span>}</span>
              <IconBtn label="Put the tool away" className="!h-9 !w-9 hover:bg-black/10" onClick={() => onTool(null)}><X size={17} /></IconBtn>
            </div>
          )}
          {failed ? <div className="rounded-2xl bg-[#e8453c] px-3 py-2 text-[12.5px] font-bold text-white shadow-lg" role="alert">This land could not be made ({failed}). Change something and it is tried again.</div>
            : busy && made && (
              <div className="flex items-center gap-2 rounded-2xl bg-[#16211b]/85 px-3 py-2 text-[12.5px] font-semibold text-white shadow-lg" role="status">
                <LoaderCircle size={15} className="animate-spin text-[#ffd75e]" />{busy.what}…
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-[#ffd75e] transition-[width] duration-300" style={{ width: `${Math.round(busy.share * 100)}%` }} /></span>
              </div>
            )}
        </div>
        <div className="pointer-events-auto flex flex-col gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
          <div className="flex flex-col overflow-hidden rounded-2xl bg-[#16211b]/85 text-white shadow-lg">
            <IconBtn label="Closer" onClick={() => zoom(1.6)} className="rounded-none hover:bg-white/15"><Plus size={18} /></IconBtn>
            <IconBtn label="Less close" disabled={view.k <= 1.01} onClick={() => zoom(1 / 1.6)} className="rounded-none hover:bg-white/15"><Minus size={18} /></IconBtn>
          </div>
          {children}
        </div>
      </div>
      <div className={clsx('pointer-events-none absolute bottom-3 left-3 z-[2] items-end gap-3', current ? 'hidden sm:flex' : 'flex')} aria-hidden>
        <span className="rounded-lg bg-[#16211b]/70 px-2 py-1 text-[11px] font-bold text-white"><span className="mb-0.5 block h-1.5 border-x-2 border-b-2 border-white/90" style={{ width: bar * s }} />{bar} m</span>
        <span className="rounded-lg bg-[#16211b]/70 px-2 py-1 text-[11px] font-bold text-white">↑ North</span>
      </div>

      {/* ---- the mark that is picked */}
      {current && edit && picked !== null && !tool && (
        <ToneContext.Provider value="light">
          <div className="dd-swap absolute inset-x-3 bottom-3 z-[6] mx-auto max-w-[420px] rounded-3xl bg-[#fbf7ef] p-3 text-ink shadow-[0_18px_44px_-14px_rgba(0,0,0,.7)]" onPointerDown={(e) => e.stopPropagation()} role="group" aria-label={markName(current as Tool)}>
            <div className="flex items-center gap-2">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-[22px] ring-1 ring-black/10">{markEmoji(current as Tool)}</span>
              <div className="min-w-0 flex-1"><div className="truncate font-display text-[15px] font-bold leading-tight">{markName(current as Tool)}</div><div className="truncate text-[11.5px] font-semibold text-ink/55">{edit.draw === 'line' ? 'Drag its pin to move it, or draw it again' : 'Drag it to where you want it'}</div></div>
              <IconBtn label={`Take the ${markName(current as Tool).toLowerCase()} away`} onClick={() => drop(picked)} className="text-red-700 hover:bg-red-50"><Trash2 size={18} /></IconBtn>
              <IconBtn label="Done" onClick={() => onPick(null)} className="bg-[#3bb34a] text-white hover:bg-[#2fa03e]"><Check size={19} /></IconBtn>
            </div>
            {area && (
              <div className={clsx('mt-2 grid gap-x-4 gap-y-1', edit.h && 'grid-cols-2')}>
                <Slider label="Reach" value={area.r} min={edit.r![1]} max={edit.r![2]} step={1} unit="m" onChange={(r, first) => put(picked, { ...area, r }, first)} />
                {edit.h && <Slider label={edit.h.name} value={Math.round((area.h ?? edit.h.of(area.r)) * 10) / 10} min={edit.h.from} max={edit.h.to} step={edit.h.to > 20 ? 1 : 0.2} unit="m" onChange={(h, first) => put(picked, { ...area, h }, first)} />}
              </div>
            )}
          </div>
        </ToneContext.Provider>
      )}
    </div>
  );
}

function Pin({ xy: [x, y], emoji, name, named, on, soft, busy, title, ...rest }: { xy: Point; emoji: string; name: string; /** where its name stands, if it is shown */ named?: 'under' | 'over'; on?: boolean; /** laid out by the land itself */ soft?: boolean; /** a tool is in hand: pins are out of its way */ busy: boolean; title: string } & React.HTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" title={title} aria-label={title} {...rest} style={{ left: x, top: y }}
      className={clsx('absolute z-[2] -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400 active:cursor-grabbing', busy && 'pointer-events-none opacity-60', on && 'z-[3]')}>
      <span className={clsx('grid place-items-center rounded-full shadow-[0_2px_7px_rgba(0,0,0,.45)] transition-[width,height,font-size]', on ? 'h-11 w-11 bg-[#ffd75e] text-[23px] ring-[3px] ring-white' : soft ? 'h-8 w-8 bg-[#fffaf0]/90 text-[17px] ring-1 ring-black/20' : 'h-9 w-9 bg-white text-[19px] ring-2 ring-[#ffbf2e]')}>{emoji}</span>
      {named && <span className={clsx('absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#16211b]/85 px-1.5 text-[11px] font-bold leading-[17px] text-white', named === 'over' ? 'bottom-full mb-0.5' : 'top-full mt-0.5')}>{name}</span>}
    </button>
  );
}
