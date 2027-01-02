import { useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Camera, Search } from 'lucide-react';
import { MATERIALS } from 'world-engine/materials/library.mjs';
import { GROUPS, SAMPLES, findMaterials } from 'world-engine/materials/find.mjs';
import { fileOf } from 'world-engine/materials/files.mjs';
import { Btn } from './common';
import { uiSound } from './feedback';
import { Modal } from './Modal';
import { useEngine, useEngineVersion } from './store';

/** the kinds of material: first what land is made of and what is laid on it, then all others in the library's order */
const LAND = ['ground', 'plants', 'rock', 'water', 'paving', 'tile'], KINDS = [...LAND, ...Object.keys(GROUPS).filter((g) => !LAND.includes(g))];
/** so many pictures at a time: more come as one scrolls on */
const AT_A_TIME = 90;

/**
 * The whole library of materials by its pictures, to paint the land with any of them: the kinds in a row and the materials
 * of the one that is open or, of all kinds, those that words find. `onPick` gets the id.
 */
export function GroundPicker({ open, onClose, value, onPick }: { open: boolean; onClose: () => void; value?: string; onPick: (id: string) => void }) {
  return (
    <Modal open={open} onClose={onClose} closeOnCoach wide fill icon="🧱" accent="#b0793a" title="More grounds" subtitle={`Paint the land with any of ${MATERIALS.length.toLocaleString('en')} materials`}>
      <Shelf value={value} onPick={onPick} />
    </Modal>
  );
}

function Shelf({ value, onPick }: { value?: string; onPick: (id: string) => void }) {
  const engine = useEngine();
  useEngineVersion();
  const [kind, setKind] = useState(() => MATERIALS.find((m) => m.id === value)?.group ?? KINDS[0]), [words, setWords] = useState(''), [most, setMost] = useState(AT_A_TIME);
  const asked = words.trim(), list = useMemo(() => findMaterials(asked, asked ? {} : { group: kind }), [asked, kind]);
  const kinds = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null);
  useEffect(() => { kinds.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [kind, !asked]);
  useEffect(() => { setMost(AT_A_TIME); body.current?.scrollTo(0, 0); }, [kind, asked]);
  const edge = 'pl-[max(env(safe-area-inset-left),16px)] pr-[max(env(safe-area-inset-right),16px)]';
  return (
    <>
      <div className={clsx('space-y-2 border-b border-black/5 pb-2 pt-2.5 short:space-y-1.5 short:pt-1.5', edge)}>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
          <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Search: cobbles, lava, moss…" aria-label="Search the materials" className="dd-input h-11 pl-9 text-[15px] short:h-9" data-tour="ground-search" />
        </div>
        {!asked && (
          <div ref={kinds} className="dd-scroll-x -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Kinds of material">
            {KINDS.map((g) => (
              <button key={g} type="button" aria-pressed={kind === g} onClick={() => { setKind(g); uiSound('tick'); }}
                className={clsx('flex h-9 shrink-0 items-center gap-1.5 rounded-xl pl-1 pr-2.5 text-[12.5px] font-semibold transition', kind === g ? 'bg-ink text-white' : 'bg-black/[0.05] text-ink/70 hover:bg-black/10')}>
                <img src={fileOf(`${SAMPLES[g]}.thumb`)} alt="" loading="lazy" decoding="async" draggable={false} className="h-7 w-7 rounded-lg object-cover" />{GROUPS[g]}
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={body} className={clsx('min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[var(--tray-pb)] pt-2.5', edge)} onScroll={({ currentTarget: b }) => { if (most < list.length && b.scrollTop + b.clientHeight * 2 > b.scrollHeight) setMost(most + AT_A_TIME); }}>
        {engine.env.look !== 'real' && (
          <div className="mb-2.5 flex items-center gap-3 rounded-2xl bg-sky-50 px-3 py-2 text-[12.5px] font-semibold text-sky-900 ring-1 ring-sky-200">
            <span className="min-w-0 flex-1">This diorama is drawn, so a material shows as its colours.</span>
            <Btn size="sm" onClick={() => { engine.setEnv({ look: 'real' }); uiSound('pop'); }}><Camera size={14} /> Make it realistic</Btn>
          </div>
        )}
        <p role="status" className="mb-2 text-[12px] font-semibold text-ink/55">{!list.length ? 'Nothing is called that. Try another word.' : asked ? `${list.length} found` : `${GROUPS[kind]}: ${list.length}`}</p>
        <div className="grid grid-cols-3 gap-2 min-[480px]:grid-cols-4 sm:grid-cols-6 lg:grid-cols-8" data-tour="ground-materials">
          {list.slice(0, most).map((m) => (
            <button key={m.id} type="button" data-material={m.id} aria-pressed={value === m.id} title={m.name} onClick={() => onPick(m.id)}
              className={clsx('dd-tile flex flex-col gap-1 rounded-2xl p-1 ring-1', value === m.id ? 'bg-amber-100 ring-2 ring-amber-400' : 'bg-white ring-black/10')}>
              <img src={fileOf(`${m.id}.thumb`)} alt="" loading="lazy" decoding="async" draggable={false} className="aspect-square w-full rounded-xl object-cover" />
              <span className="line-clamp-2 min-h-[2.4em] px-0.5 text-center text-[11px] font-bold leading-[1.2] text-ink/80">{m.name}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
