import { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Dices, RotateCcw, X } from 'lucide-react';
import { BACKDROPS, BANDS, BAND_NAMES, resolveBackdrop, type Band } from '../engine/backdropPainter';
import type { BackdropOptions } from '../engine/types';
import { useEngine, useEngineVersion } from './store';
import { Btn, Slider, Toggle } from './common';
import { useBiomeThumb } from './thumbs';

/** drop unset fields, so a backdrop nobody changed saves no options at all */
function clean(o: BackdropOptions): BackdropOptions | undefined {
  const out: BackdropOptions = {};
  for (const [k, v] of Object.entries(o) as [keyof BackdropOptions, unknown][]) if (v !== undefined) (out as Record<string, unknown>)[k] = v;
  if (out.tint) {
    const t = Object.fromEntries(Object.entries(out.tint).filter(([, c]) => c));
    if (Object.keys(t).length) out.tint = t; else delete out.tint;
  }
  return Object.keys(out).length ? out : undefined;
}

function Postcard({ id, active, onPick }: { id: string; active: boolean; onPick: () => void }) {
  const url = useBiomeThumb(id, 192, 108);
  const b = BACKDROPS[id];
  return (
    <button type="button" onClick={onPick} aria-pressed={active} title={b.name}
      className={clsx('relative aspect-[16/9] overflow-hidden rounded-xl bg-black/5 ring-2 ring-offset-1 transition active:scale-[0.97]', active ? 'ring-leaf' : 'ring-transparent hover:ring-black/15')}>
      {url && <img src={url} alt="" className="h-full w-full object-cover" draggable={false} />}
      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/65 to-transparent px-1.5 pb-0.5 pt-3 text-left text-[10.5px] font-bold text-white">{b.emoji} {b.name}</span>
    </button>
  );
}

/** a colour well that commits once the student stops dragging, since every change repaints the backdrop */
function ColorWell({ value, label, onCommit }: { value: string; label: string; onCommit: (c: string) => void }) {
  const [v, setV] = useState(value);
  const timer = useRef(0);
  useEffect(() => setV(value), [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <input type="color" aria-label={label} title={label} value={v}
      onChange={(e) => { const c = e.target.value; setV(c); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => onCommit(c), 350); }}
      className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-black/10 bg-white p-0.5 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11" />
  );
}

export function BackdropControls() {
  const engine = useEngine();
  useEngineVersion();
  const env = engine.env;
  const o = env.backdropOpts ?? {};
  const base = BACKDROPS[env.backdrop] ?? BACKDROPS.meadow;
  const r = resolveBackdrop(env.backdrop, o);
  const set = (patch: Partial<BackdropOptions>) => engine.setEnv({ backdropOpts: clean({ ...o, ...patch }) });
  const [height, setHeight] = useState(r.height);
  const [clouds, setClouds] = useState(r.clouds);
  useEffect(() => setHeight(r.height), [r.height]);
  useEffect(() => setClouds(r.clouds), [r.clouds]);
  const sameWorld = Object.values(BACKDROPS).filter((b) => !!b.underwater === !!base.underwater);
  const shown = env.frame === 'shoebox' || env.frame === 'museum';
  const bandColor = (b: Band) => o.tint?.[b] ?? r.bands[b].find((l) => l.kind !== 'rays' && l.kind !== 'ground')?.color ?? r.bands[b][0]?.color ?? '#808080';
  return (
    <div className="space-y-3">
      {!shown && <p className="rounded-xl bg-amber-100/70 px-2.5 py-1.5 text-[12px] text-ink/70">The painted backdrop shows on the 📦 Shoebox and 🏛️ Museum frames.</p>}
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Backdrop scene">
        {Object.values(BACKDROPS).map((b) => (
          <Postcard key={b.id} id={b.id} active={b.id === env.backdrop}
            onPick={() => engine.setEnv({ backdrop: b.id, backdropOpts: clean({ life: o.life, depth: o.depth }) })} />
        ))}
      </div>
      <div>
        <div className="mb-1 text-[13px] font-semibold text-ink/80">Mix & match</div>
        <p className="mb-1.5 text-[12px] text-ink/55">Paint each part of the view from a different scene, or give it a new colour.</p>
        <div className="space-y-1.5">
          {BANDS.map((b) => (
            <div key={b} className="flex items-center gap-1.5">
              <span className="w-[68px] shrink-0 text-[12px] font-semibold text-ink/70">{BAND_NAMES[b]}</span>
              <select className="dd-input min-w-0 flex-1" aria-label={`${BAND_NAMES[b]}: scene`} value={o[b] ?? env.backdrop}
                onChange={(e) => set({ [b]: e.target.value === env.backdrop ? undefined : e.target.value })}>
                {sameWorld.map((p) => <option key={p.id} value={p.id}>{p.emoji} {p.name}</option>)}
                <option value="none">— nothing —</option>
              </select>
              <ColorWell value={bandColor(b)} label={`${BAND_NAMES[b]}: colour`} onCommit={(c) => set({ tint: { ...o.tint, [b]: c } })} />
              {o.tint?.[b]
                ? <button type="button" aria-label={`${BAND_NAMES[b]}: painted colours`} title="Back to the painted colours" onClick={() => set({ tint: { ...o.tint, [b]: undefined } })}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink/50 hover:bg-black/5"><X size={14} /></button>
                : <span className="w-7 shrink-0" />}
            </div>
          ))}
        </div>
      </div>
      <Slider label={base.underwater ? 'Reefs & kelp' : 'Hills & mountains'} value={height} min={0.4} max={1.6} step={0.05} format={(v) => `${Math.round(v * 100)}%`}
        onChange={setHeight} onCommit={(v) => set({ height: v === 1 ? undefined : v })} />
      {!base.underwater && <Slider label="Clouds" value={clouds} min={0} max={1} step={0.05} format={(v) => (v === 0 ? 'clear sky' : `${Math.round(v * 100)}%`)}
        onChange={setClouds} onCommit={(v) => set({ clouds: v === base.clouds ? undefined : v })} />}
      <Toggle label={base.underwater ? 'Fish & bubbles' : 'Birds, fireflies & sky glow'} checked={o.life !== false} onChange={(v) => set({ life: v ? undefined : false })}
        hint="Animals and effects that move across the painting" />
      <Toggle label="Depth as you turn" checked={o.depth !== false} onChange={(v) => set({ depth: v ? undefined : false })}
        hint="Far hills slide less than near trees when you turn the camera, like looking through a window" />
      <div className="flex gap-1.5">
        <Btn size="sm" className="flex-1" onClick={() => set({ seed: 1 + Math.floor(Math.random() * 9999) })}><Dices size={15} /> New brushstrokes</Btn>
        <Btn size="sm" className="flex-1" disabled={!env.backdropOpts} onClick={() => engine.setEnv({ backdropOpts: undefined })}><RotateCcw size={15} /> Reset</Btn>
      </div>
    </div>
  );
}
