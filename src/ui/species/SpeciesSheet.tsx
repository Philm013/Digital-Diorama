import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import { Volume2, X } from 'lucide-react';
import type { AssetDef } from 'world-engine/assets/types';
import { CATALOG, getDef, homeOf } from 'world-engine/assets/catalog';
import { ROLE_META, dietText, feedsOn, partnersOf, roleOf } from 'world-engine/assets/foodweb';
import { BIOMES } from 'world-engine/biomes/templates';
import { audio, speak, stopSpeech } from '../../code/sound';
import { AssetThumb } from '../AssetThumb';
import { useBackLayer } from '../backStack';
import { Chip, Fact, statusColor } from '../common';
import { uiSound } from '../feedback';
import { registerOpenPanel, usePanelHost } from '../Modal';
import { useSheetDrag } from '../sheetDrag';
import { useLayout } from '../shell';
import { useSpeciesMedia } from './media';
import { Credit, SpeciesMore, SpeciesPhoto, StatusScale } from './SpeciesInfo';

const BIOME_BY = Object.fromEntries(BIOMES.map((b) => [b.id, b]));
const MOVES: Record<string, string> = { walk: 'walking', fly: 'flying', swim: 'swimming', slither: 'slithering', hop: 'hopping', crawl: 'crawling' };

/** who it eats and who eats it among the living things of its own habitats (not just one diorama) */
function wildLinks(d: AssetDef) {
  const near = CATALOG.filter((o) => o.id !== d.id && o.living !== false && !o.formOf && o.biomes.some((b) => homeOf(d).includes(b)));
  const by = (list: AssetDef[]) => list.sort((a, b) => a.name.localeCompare(b.name)).slice(0, 10);
  return {
    eats: by(near.filter((o) => feedsOn(d, o)?.kind === 'eats')),
    eatenBy: by(near.filter((o) => feedsOn(o, d)?.kind === 'eats')),
  };
}

/**
 * Docked bottom panel for inspecting a species from the Field Journal, on every screen: it slides up
 * over the journal (leaving the journal's title bar in view) and shrinks the species name into a
 * slim frosted line at the top while scrolling and reading.
 */
export function SpeciesSheet({ def, onClose }: { def: AssetDef | null; onClose: () => void }) {
  const open = !!def;
  const { wide, landscape } = useLayout();
  const host = usePanelHost();
  const inPanelHost = !!host;
  const isTop = useBackLayer(open, onClose);
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastDef = useRef<AssetDef | null>(def);
  if (def) lastDef.current = def;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const [shown, setShown] = useState(open);
  const [scrollTop, setScrollTop] = useState(0);
  if (open && !shown) setShown(true);

  const drag = useSheetDrag(onClose, open);

  useEffect(() => {
    setScrollTop(0);
    scrollRef.current?.scrollTo({ top: 0 });
    return () => stopSpeech();
  }, [def?.id]);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const unregister = registerOpenPanel(() => closeRef.current());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTop()) {
        e.stopPropagation();
        closeRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => sheetRef.current?.focus({ preventScroll: true }), 40);
    return () => {
      unregister();
      window.removeEventListener('keydown', onKey);
      clearTimeout(t);
      stopSpeech();
      if (prevFocus && prevFocus !== document.body && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, [open, isTop]);

  const trapFocus = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !sheetRef.current) return;
    const nodes = [...sheetRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]):not([tabindex="-1"]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )].filter((el) => el.offsetParent !== null);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === sheetRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const activeDef = def ?? lastDef.current;
  const visible = open || shown;
  if (!visible || !activeDef) return null;

  const rm = ROLE_META[roleOf(activeDef)];
  const collapse = Math.max(0, Math.min(1, (scrollTop - 14) / 52));
  const isSlim = collapse > 0.55;
  const topBtnCls = isSlim
    ? 'bg-black/[0.06] text-ink/80 hover:bg-black/12'
    : 'bg-black/45 text-white backdrop-blur-sm hover:bg-black/60';

  const readSpecies = () => {
    audio();
    const speech = [
      activeDef.name,
      activeDef.info.scientific ? `Scientific name: ${activeDef.info.scientific}` : '',
      activeDef.info.fact ?? activeDef.info.blurb ?? '',
    ].filter(Boolean).join('. ');
    void speak(speech);
  };

  const targetContainer = inPanelHost ? host : document.body;

  return createPortal(
    <div
      className={clsx(
        inPanelHost ? 'absolute inset-0 z-[50]' : 'fixed inset-0 z-[70]',
        'flex items-end justify-center overflow-hidden',
        !open && 'pointer-events-none',
      )}
    >
      <div
        className={clsx('dd-tray-scrim absolute inset-0', open && 'is-on')}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={sheetRef}
        data-sheet
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-hidden={!open || undefined}
        tabIndex={-1}
        onKeyDown={trapFocus}
        className={clsx(
          'dd-tray relative mx-auto flex w-full flex-col overflow-hidden rounded-t-[26px] outline-none',
          !drag.dragging && 'dd-tray-anim',
          inPanelHost
            ? wide ? 'max-h-[min(76%,760px)] max-w-[760px]' : 'max-h-[calc(100%-14px)] max-w-[760px]'
            : 'max-h-[86dvh] max-w-[720px]',
        )}
        style={{
          ['--role' as string]: rm.color,
          transform: open ? `translate3d(0, ${drag.dy}px, 0)` : 'translate3d(0, calc(100% + 40px), 0)',
          visibility: visible ? 'visible' : 'hidden',
        }}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === 'transform' && !open) setShown(false);
        }}
      >
        {/* -------- Pinned Top Drag Handle & Shrinking Slim Identification Line -------- */}
        <div
          data-sheet-head
          className="absolute inset-x-0 top-0 z-20 cursor-grab touch-none select-none active:cursor-grabbing"
          {...drag.handlers}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 border-b border-black/10 bg-[#fbf8f1]/96 backdrop-blur-md"
            style={{ opacity: collapse }}
          >
            <div className="absolute inset-x-0 bottom-0 h-[2px]" style={{ backgroundColor: rm.color, opacity: 0.85 }} />
          </div>

          <div className="relative flex justify-center pb-0.5 pt-1.5" aria-hidden="true">
            <span
              className={clsx(
                'h-1 w-9 rounded-full transition-colors duration-150',
                isSlim ? 'bg-black/22' : 'bg-white/80 shadow-[0_1px_2px_rgba(0,0,0,0.45)]',
              )}
            />
          </div>

          <div className="relative flex h-[34px] items-center gap-2 pb-1 pl-[max(env(safe-area-inset-left),12px)] pr-[max(env(safe-area-inset-right),12px)]">
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => {
                uiSound('tick');
                scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={clsx(
                'flex min-w-0 flex-1 items-center gap-2 text-left outline-none',
                isSlim ? 'pointer-events-auto' : 'pointer-events-none',
              )}
              style={{ opacity: collapse, transform: `translateY(${(1 - collapse) * 5}px)` }}
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-white shadow-xs ring-1 ring-black/10">
                <AssetThumb id={activeDef.id} emoji={activeDef.emoji} size={22} />
              </span>
              <span className="truncate font-display text-[14px] font-bold leading-none text-ink">{activeDef.name}</span>
              <span className="hidden shrink-0 items-center gap-1 rounded-full bg-black/[0.06] px-1.5 py-0.5 text-[10.5px] font-bold text-ink/75 min-[360px]:inline-flex">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: rm.color }} />
                {rm.label}
              </span>
            </button>

            <div className="ml-auto flex shrink-0 items-center gap-1">
              {isSlim && (
                <button
                  type="button"
                  aria-label={`Read ${activeDef.name} aloud`}
                  onClick={() => { uiSound('tick'); readSpecies(); }}
                  className={clsx('grid h-7 w-7 place-items-center rounded-xl transition active:scale-95', topBtnCls)}
                >
                  <Volume2 size={15} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                aria-label="Close"
                onClick={() => { uiSound('tick'); onClose(); }}
                className={clsx('grid h-7 w-7 place-items-center rounded-xl transition active:scale-95', topBtnCls)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* -------- Scrollable Hero & Species Details -------- */}
        <div
          ref={scrollRef}
          data-panel-body
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          className={clsx(
            'min-h-0 flex-1 overflow-y-auto overscroll-contain',
            inPanelHost && !landscape && !wide ? 'pb-4' : 'pb-[max(env(safe-area-inset-bottom),16px)]',
          )}
        >
          <SpeciesBody
            def={activeDef}
            titleId={titleId}
            collapse={collapse}
            wide={wide}
            onRead={readSpecies}
          />
        </div>
      </div>
    </div>,
    targetContainer,
  );
}

function SpeciesBody({
  def,
  titleId,
  collapse,
  wide,
  onRead,
}: {
  def: AssetDef;
  titleId: string;
  collapse: number;
  wide: boolean;
  onRead: () => void;
}) {
  const media = useSpeciesMedia(def.id);
  const info = def.info;
  const rm = ROLE_META[roleOf(def)];
  const links = useMemo(() => wildLinks(def), [def]);
  const chain = [info.kingdom, info.phylum, info.class, info.order, info.family].filter(Boolean) as string[];
  const partners = partnersOf(def.id);
  const facts: [string, string][] = [];
  if (def.formOf) facts.push([info.status === 'Domesticated' ? 'A breed of' : 'A form of', getDef(def.formOf)?.name ?? '']);
  if (info.habitat) facts.push(['Lives in', info.habitat]);
  // (a breed or another form is found where its species is; an animal at home nowhere here has its own words for where)
  const habitats = (def.formOf ? homeOf(def) : def.biomes).filter((b) => BIOME_BY[b]);
  if (info.size) facts.push(['Real size', info.size]);
  if (def.loco in MOVES) facts.push(['Moves by', MOVES[def.loco]]);
  if (info.diet && info.diet !== 'none' && info.diet !== 'producer') facts.push(['Diet', info.diet]);

  return (
    <div data-tour="species-sheet" style={{ ['--role' as string]: rm.color }}>
      <SpeciesPhoto
        def={def}
        media={media}
        fallbackModel={false}
        className={clsx('shrink-0 border-b-[3px]', wide ? 'h-[192px]' : 'h-[158px]')}
        overlay={(photo) => (
          <>
            <div
              aria-hidden="true"
              className={clsx(
                'pointer-events-none absolute inset-0',
                photo
                  ? 'bg-gradient-to-t from-black/80 via-black/32 to-black/22'
                  : 'bg-gradient-to-t from-black/55 via-transparent to-black/18',
              )}
            />
            {!photo && (
              <span className="absolute bottom-2 left-2.5">
                <AssetThumb id={def.id} emoji={def.emoji} size={84} />
              </span>
            )}
            <div
              className={clsx(
                'absolute inset-x-0 bottom-0 pb-2.5 pr-3 text-white [text-shadow:0_1px_3px_rgba(0,0,0,.55)]',
                photo ? 'pl-[74px]' : 'pl-[102px]',
              )}
              style={{
                opacity: Math.max(0, 1 - collapse * 1.08),
                transform: `translateY(${-collapse * 10}px) scale(${1 - collapse * 0.08})`,
                transformOrigin: 'left bottom',
              }}
            >
              <h2 id={titleId} className="font-display text-[21px] font-bold leading-tight sm:text-[23px]">
                {def.name}
              </h2>
              {info.scientific && <div className="truncate text-[13.5px] italic text-white/90">{info.scientific}</div>}
            </div>
          </>
        )}
      />

      <div className="space-y-3 pl-[max(env(safe-area-inset-left),16px)] pr-[max(env(safe-area-inset-right),16px)] pt-2.5 text-sm">
        {media?.photo && <Credit c={media.photo} />}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            <Chip color={rm.color}>{rm.emoji} {rm.label}</Chip>
            {info.status && <Chip color={statusColor(info.status)}>{info.status}</Chip>}
          </div>
          <button
            type="button"
            onClick={() => { uiSound('tick'); onRead(); }}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-xl bg-black/[0.05] px-3 font-display text-[12px] font-semibold text-ink/85 transition hover:bg-black/10 active:scale-95"
          >
            <Volume2 size={14} aria-hidden="true" />
            <span>Read aloud</span>
          </button>
        </div>

        {(info.fact || info.blurb) && (
          <p className="rounded-2xl bg-amber-50 p-3 leading-relaxed text-ink/90 ring-1 ring-amber-200">
            💡 {info.fact ?? info.blurb}
          </p>
        )}

        {facts.length > 0 && (
          <div className="grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-4">
            {facts.map(([k, v]) => <Fact key={k} k={k} v={v} />)}
          </div>
        )}

        {def.living !== false && (
          <section className="space-y-1.5 rounded-2xl bg-black/[0.035] p-3 text-[13px]">
            <h3 className="font-display text-[12px] font-bold uppercase tracking-wider text-ink/65">🕸️ Food web in the wild</h3>
            {def.category === 'animals' && !!info.eats?.length && (
              <p className="text-ink/80">
                <b className="text-ink/90">🍽️ Eats:</b> {dietText(def, 8)}
              </p>
            )}
            {links.eats.length > 0 && <Names label={def.category === 'animals' ? 'Such as' : 'Feeds on'} list={links.eats} />}
            {links.eatenBy.length > 0 && <Names label={def.category === 'plants' ? '🐛 Eaten by' : '⚠️ Hunted by'} list={links.eatenBy} />}
            {roleOf(def) === 'decomposer' && (
              <p className="text-ink/80">
                <b className="text-ink/90">♻ Recycles:</b> dead plants and animals back into soil that plants can use.
              </p>
            )}
            {partners.map((p) => {
              const o = CATALOG.find((c) => c.id === p.other);
              return o ? (
                <p key={p.other} className="text-emerald-800">
                  <b>🤝 Partner — {o.emoji} {o.name}:</b> {p.how}
                </p>
              ) : null;
            })}
          </section>
        )}

        {habitats.length > 0 && (
          <section className="rounded-2xl bg-black/[0.035] p-3">
            <h3 className="mb-1.5 font-display text-[12px] font-bold uppercase tracking-wider text-ink/65">🧭 In these habitats</h3>
            <div className="flex flex-wrap gap-1">
              {habitats.map((b) => (
                <span key={b} className="rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold text-ink/80 ring-1 ring-black/10">
                  {BIOME_BY[b].emoji} {BIOME_BY[b].name}
                </span>
              ))}
            </div>
          </section>
        )}

        <StatusScale status={info.status} redlist={media?.redlist} iucn={media?.iucn} />
        <SpeciesMore media={media} name={def.name} />
        {chain.length > 1 && (
          <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold text-ink/65" aria-label="Classification">
            {chain.map((c, i) => (
              <span key={c + i} className="flex items-center gap-1">
                {i > 0 && <span className="text-ink/40">›</span>}
                <span className="rounded-md bg-black/5 px-1.5 py-0.5">{c}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Names({ label, list }: { label: ReactNode; list: AssetDef[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <b className="mr-0.5 text-ink/90">{label}:</b>
      {list.map((o) => (
        <span key={o.id} className="rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold text-ink/85 ring-1 ring-black/10">
          {o.emoji} {o.name}
        </span>
      ))}
    </div>
  );
}
