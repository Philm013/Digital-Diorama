import { clsx } from 'clsx';
import {
  ArrowLeft,
  Bot,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Link2,
  Play,
  Settings2,
  Trash2,
  UserPlus,
  Wifi,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { dietText, ROLE_META, roleOf, type Role } from 'world-engine/assets/foodweb';
import { BIOMES, BIOME_BY_ID } from 'world-engine/biomes/templates';
import { getBiomeSpeciesPool, getFoodFightDef, getTotemCandidates } from '../../foodfight/deck';
import type { NetStatus, SessionRole } from '../../foodfight/session';
import {
  ROLE_TUNING,
  SEAT_THEMES,
  type BotSkill,
  type FoodFightConfig,
  type FoodFightState,
} from '../../foodfight/types';
import { AssetThumb } from '../AssetThumb';
import { haptic, uiSound } from '../feedback';
import { useLayout } from '../shell';
import { useHudZoom, zoomStyle } from './hudZoom';

type LobbyTab = 'solo' | 'hotseat' | 'host' | 'join';
type TotemTierFilter = 'all' | 'primary' | 'secondary' | 'tertiary';

const TABS: { id: LobbyTab; label: string; shortLabel: string; emoji: string }[] = [
  { id: 'solo', label: 'Solo vs AI', shortLabel: 'Solo', emoji: '🤖' },
  { id: 'hotseat', label: 'Pass & Play', shortLabel: '2–4P', emoji: '👥' },
  { id: 'host', label: 'Host Online', shortLabel: 'Host', emoji: '📡' },
  { id: 'join', label: 'Join Room', shortLabel: 'Join', emoji: '🔑' },
];

export interface FoodFightLobbyProps {
  open: boolean;
  onClose: () => void;
  state: FoodFightState;
  role: SessionRole;
  netStatus: NetStatus;
  netMessage: string;
  roomCode: string;
  clientSeatId: string | null;
  allowBiomeSwitch: boolean;
  hasCustomDiorama: boolean;
  defaultPlayerName: string;
  initialJoinCode?: string;
  onSwitchLocal: (preset: 'solo' | 'hotseat') => void;
  onOpenHost: () => void;
  onJoinRoom: (code: string, name: string) => void;
  onUpdateConfig: (patch: Partial<FoodFightConfig>) => void;
  onUpdateSeat: (seatId: string, patch: { totemId?: string; name?: string; botSkill?: BotSkill; control?: 'local' | 'ai' }) => void;
  onAddSeat: (control: 'local' | 'ai', skill?: BotSkill) => void;
  onRemoveSeat: (seatId: string) => void;
  onStartMatch: () => void;
}

/**
 * Pre-match HUD laid over the live 3D habitat:
 * - Top HUD Console: Mode selector + Live 3D Habitat switcher + Inline Rules toggle.
 * - Center Stage: Open, orbitable 3D Diorama updating live when switching habitats!
 * - Bottom HUD Console: Compact dark-glass Seat & Totem selectors (with inline 4-column Totem Grid) + Launch Rail.
 */
export function FoodFightLobby({
  open,
  onClose,
  state,
  role,
  netStatus,
  netMessage,
  roomCode,
  clientSeatId,
  allowBiomeSwitch,
  hasCustomDiorama,
  defaultPlayerName,
  initialJoinCode,
  onSwitchLocal,
  onOpenHost,
  onJoinRoom,
  onUpdateConfig,
  onUpdateSeat,
  onAddSeat,
  onRemoveSeat,
  onStartMatch,
}: FoodFightLobbyProps) {
  const { wide } = useLayout();
  const { zoom } = useHudZoom();
  const [tab, setTab] = useState<LobbyTab>(() => (initialJoinCode || role === 'client' ? 'join' : role === 'host' ? 'host' : 'solo'));
  const [joinCodeInput, setJoinCodeInput] = useState(() => initialJoinCode ?? '');
  const [joinNameInput, setJoinNameInput] = useState(() => defaultPlayerName || 'Ranger');
  const [copiedKind, setCopiedKind] = useState<'code' | 'link' | null>(null);
  const [pickerSeatId, setPickerSeatId] = useState<string | null>(null);
  const [tierFilter, setTierFilter] = useState<TotemTierFilter>('all');
  const [rulesOpen, setRulesOpen] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const pool = useMemo(
    () => getBiomeSpeciesPool(state.config.biomeId, { hasWater: state.hasWater }),
    [state.config.biomeId, state.hasWater],
  );
  const totemCandidates = useMemo(() => getTotemCandidates(pool, state.config.biomeId), [pool, state.config.biomeId]);
  const filteredCandidates = useMemo(() => {
    if (tierFilter === 'all') return totemCandidates;
    return totemCandidates.filter((c) => roleOf(c) === tierFilter);
  }, [totemCandidates, tierFilter]);

  if (!open) return null;

  const biome = BIOME_BY_ID[state.config.biomeId];
  const canEditSettings = role !== 'client';

  const selectTab = (next: LobbyTab) => {
    setTab(next);
    setPickerSeatId(null);
    uiSound('tab');
    haptic(6);
    if (next === 'solo') onSwitchLocal('solo');
    else if (next === 'hotseat') onSwitchLocal('hotseat');
    else if (next === 'host' && role !== 'host') onOpenHost();
  };

  const copyText = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      uiSound('pop');
      window.setTimeout(() => setCopiedKind((cur) => (cur === kind ? null : cur)), 2200);
    } catch { /* clipboard unavailable */ }
  };

  const inviteUrl = roomCode
    ? `${window.location.origin}${window.location.pathname}${window.location.search}#fight=${encodeURIComponent(roomCode)}`
    : '';

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between overflow-hidden">
      {/* ================ TOP PRE-MATCH HUD CONSOLE ================ */}
      <header className="dd-ff-hud pointer-events-auto shrink-0 pt-[max(env(safe-area-inset-top),4px)] text-white">
        <div style={zoomStyle(zoom)}>
          {/* Row A: Exit + 4 Mode Keys + Rules Toggle */}
          <div className="flex h-11 items-center gap-1.5 px-2 sm:px-3">
            <button
              type="button"
              aria-label="Exit Food Fight"
              onClick={onClose}
              className="dd-ff-focus grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20"
            >
              <ArrowLeft size={17} aria-hidden="true" />
            </button>

            <div
              role="tablist"
              aria-label="Food Fight play mode"
              className="grid min-w-0 flex-1 grid-cols-4 gap-1 rounded-xl bg-black/25 p-0.5 sm:max-w-lg"
            >
              {TABS.map((t, idx) => {
                const selected = tab === t.id;
                return (
                  <button
                    key={t.id}
                    ref={(el) => { tabRefs.current[idx] = el; }}
                    id={`ff-tab-${t.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls="ff-lobby-panel"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectTab(t.id)}
                    onKeyDown={(e) => {
                      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
                      e.preventDefault();
                      const nextIdx =
                        e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (idx + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length;
                      selectTab(TABS[nextIdx].id);
                      tabRefs.current[nextIdx]?.focus();
                    }}
                    className={clsx(
                      'dd-ff-focus flex h-7 min-w-0 items-center justify-center gap-1 rounded-lg px-1 font-display text-[11px] font-bold transition sm:text-xs',
                      selected ? 'bg-amber-300 text-ink shadow' : 'text-white/85 hover:bg-white/10',
                    )}
                  >
                    <span aria-hidden="true">{t.emoji}</span>
                    <span className="truncate">{wide ? t.label : t.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <span className="hidden flex-1 sm:block" />

            {canEditSettings && (
              <button
                type="button"
                aria-expanded={rulesOpen}
                onClick={() => {
                  uiSound('tick');
                  setRulesOpen((v) => !v);
                }}
                className={clsx(
                  'dd-ff-focus flex h-8 shrink-0 items-center gap-1 rounded-xl px-2.5 font-display text-[11px] font-bold transition',
                  rulesOpen ? 'bg-amber-300 text-ink shadow' : 'bg-white/12 text-amber-200 hover:bg-white/20',
                )}
              >
                <Settings2 size={14} aria-hidden="true" />
                <span>{state.config.maxRounds}r</span>
                <span className="hidden min-[420px]:inline">· {state.config.ruleset === 'expanded' ? 'Expanded' : 'Classic'}</span>
              </button>
            )}
          </div>

          {/* Row B: the habitats (choosing one loads it behind the lobby) */}
          {canEditSettings && allowBiomeSwitch && (
            <div className="dd-scroll-x flex items-center gap-1 overflow-x-auto border-t border-white/8 bg-black/20 px-2 py-1.5">
              {BIOMES.map((b) => {
                const active = state.config.biomeId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      uiSound('tick');
                      setPickerSeatId(null);
                      onUpdateConfig({ biomeId: b.id, fromCustomDiorama: false });
                    }}
                    className={clsx(
                      'dd-ff-focus flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 font-display text-[11px] font-bold transition',
                      active ? 'bg-white text-ink shadow ring-1 ring-amber-300' : 'bg-white/8 text-white/85 hover:bg-white/15',
                    )}
                  >
                    <span aria-hidden="true">{b.emoji}</span>
                    <span>{b.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {canEditSettings && !allowBiomeSwitch && hasCustomDiorama && (
            <div className="flex items-center justify-between gap-2 border-t border-white/8 bg-black/20 px-3 py-1 text-xs">
              <span className="font-display font-bold text-amber-200">{biome?.emoji} {biome?.name}</span>
              <div className="flex rounded-lg bg-white/10 p-0.5 font-display text-[11px] font-bold">
                {([
                  [false, '🌱 Standard'],
                  [true, '📦 My Diorama'],
                ] as const).map(([val, label]) => (
                  <button
                    key={String(val)}
                    type="button"
                    aria-pressed={state.config.fromCustomDiorama === val}
                    onClick={() => onUpdateConfig({ fromCustomDiorama: val })}
                    className={clsx(
                      'dd-ff-focus h-6 rounded-md px-2 transition',
                      state.config.fromCustomDiorama === val ? 'bg-amber-300 text-ink' : 'text-white/85',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* the rules, folded out inside the HUD */}
          {canEditSettings && rulesOpen && (
            <div className="dd-scroll-x flex items-center gap-2 overflow-x-auto border-t border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] font-bold">
              <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/10 p-0.5">
                {(['classic', 'expanded'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={state.config.ruleset === r}
                    onClick={() => onUpdateConfig({ ruleset: r })}
                    className={clsx(
                      'dd-ff-focus h-6.5 rounded-md px-2 font-display capitalize',
                      state.config.ruleset === r ? 'bg-amber-300 text-ink' : 'text-white/85',
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/10 p-0.5">
                {([
                  ['alternating', 'Turns'],
                  ['simultaneous', 'Secret'],
                ] as const).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={state.config.turnMode === m}
                    onClick={() => onUpdateConfig({ turnMode: m })}
                    className={clsx(
                      'dd-ff-focus h-6.5 rounded-md px-2 font-display',
                      state.config.turnMode === m ? 'bg-amber-300 text-ink' : 'text-white/85',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/10 p-0.5">
                {([6, 8, 12] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={state.config.maxRounds === n}
                    onClick={() => onUpdateConfig({ maxRounds: n })}
                    className={clsx(
                      'dd-ff-focus h-6.5 rounded-md px-2 font-display tabular-nums',
                      state.config.maxRounds === n ? 'bg-amber-300 text-ink' : 'text-white/85',
                    )}
                  >
                    {n}r
                  </button>
                ))}
              </div>

              <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/10 p-0.5">
                {([null, 25, 45] as const).map((sec) => (
                  <button
                    key={String(sec)}
                    type="button"
                    aria-pressed={state.config.turnTimerSec === sec}
                    onClick={() => onUpdateConfig({ turnTimerSec: sec })}
                    className={clsx(
                      'dd-ff-focus h-6.5 rounded-md px-2 font-display tabular-nums',
                      state.config.turnTimerSec === sec ? 'bg-amber-300 text-ink' : 'text-white/85',
                    )}
                  >
                    {sec === null ? 'No Clock' : `${sec}s`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Online Host Room Code HUD Bar */}
          {tab === 'host' && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/35 px-3 py-1.5 text-xs">
              <div className="flex items-center gap-2">
                <Wifi size={14} className="text-amber-300" aria-hidden="true" />
                <span className="font-display text-[11px] uppercase text-white/80">
                  {netStatus === 'ready' ? 'Room' : 'Opening…'}
                </span>
                <span className="font-display text-base font-bold tracking-widest text-amber-300">
                  {roomCode || '••••'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!roomCode}
                  onClick={() => void copyText(roomCode, 'code')}
                  className="dd-ff-focus flex h-7 items-center gap-1 rounded-lg bg-white/12 px-2.5 font-display text-[11px] font-bold text-white hover:bg-white/20 disabled:opacity-40"
                >
                  {copiedKind === 'code' ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                  {copiedKind === 'code' ? 'Copied' : 'Code'}
                </button>
                <button
                  type="button"
                  disabled={!roomCode}
                  onClick={() => void copyText(inviteUrl, 'link')}
                  className="dd-ff-focus flex h-7 items-center gap-1 rounded-lg bg-white/12 px-2.5 font-display text-[11px] font-bold text-white hover:bg-white/20 disabled:opacity-40"
                >
                  {copiedKind === 'link' ? <Check size={12} aria-hidden="true" /> : <Link2 size={12} aria-hidden="true" />}
                  {copiedKind === 'link' ? 'Copied' : 'Link'}
                </button>
              </div>
              {netMessage && (
                <p role="alert" className="w-full text-[11px] font-bold text-rose-300">⚠️ {netMessage}</p>
              )}
            </div>
          )}
        </div>
      </header>

      {/* ================ BOTTOM PRE-MATCH HUD DOCK ================ */}
      <section
        id="ff-lobby-panel"
        role="tabpanel"
        aria-labelledby={`ff-tab-${tab}`}
        className="dd-ff-hud pointer-events-auto mx-auto w-full max-w-[960px] rounded-t-[24px] px-2.5 pb-[max(env(safe-area-inset-bottom),8px)] pt-2.5 text-white sm:mb-2 sm:w-[min(96vw,920px)] sm:rounded-[24px]"
      >
        <div style={zoomStyle(zoom)}>
          {tab === 'join' && role !== 'client' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCodeInput.trim().length >= 4) onJoinRoom(joinCodeInput, joinNameInput);
              }}
              className="space-y-2"
            >
              <div className="grid grid-cols-[1fr_110px_auto] items-end gap-1.5">
                <div className="min-w-0">
                  <label htmlFor="ff-join-name" className="block font-display text-[10.5px] font-bold text-amber-200">
                    Your Name
                  </label>
                  <input
                    id="ff-join-name"
                    type="text"
                    size={1}
                    autoComplete="nickname"
                    maxLength={22}
                    value={joinNameInput}
                    onChange={(e) => setJoinNameInput(e.target.value)}
                    className="mt-0.5 h-9 w-full rounded-xl bg-white/12 px-2.5 font-display text-xs font-bold text-white outline-none ring-1 ring-white/20 focus:ring-amber-300"
                    required
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="ff-join-code" className="block font-display text-[10.5px] font-bold text-amber-200">
                    Room Code
                  </label>
                  <input
                    id="ff-join-code"
                    type="text"
                    size={1}
                    maxLength={8}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="K7M4"
                    className="mt-0.5 h-9 w-full rounded-xl bg-white/12 px-2.5 font-display text-sm font-bold uppercase tracking-widest text-white outline-none ring-1 ring-white/20 focus:ring-amber-300"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={joinCodeInput.trim().length < 4}
                  className="dd-ff-focus dd-3d h-9 rounded-xl bg-[#15803d] px-4 font-display text-xs font-bold text-white [--edge:#0f582a] disabled:opacity-40"
                >
                  Join
                </button>
              </div>
              {netMessage && (
                <p role="alert" className="text-xs font-bold text-rose-300">⚠️ {netMessage}</p>
              )}
            </form>
          ) : (
            <div className="space-y-2">
              {/* Compact Player & Totem HUD Bars */}
              <div className="grid max-h-[calc(42dvh/var(--hud-zoom,1))] grid-cols-1 gap-1.5 overflow-y-auto overscroll-contain pr-0.5 sm:grid-cols-2">
                {state.seats.map((seat, seatIdx) => {
                  const theme = SEAT_THEMES[seatIdx] ?? SEAT_THEMES[0];
                  const def = getFoodFightDef(seat.totemId);
                  const roleName: Role = def ? roleOf(def) : 'primary';
                  const roleMeta = ROLE_META[roleName];
                  const ptsPerPop = ROLE_TUNING[roleName].tierPoints;
                  const editableByMe = role === 'client' ? seat.id === clientSeatId : seat.control !== 'remote';
                  const isPickerOpen = pickerSeatId === seat.id && editableByMe;

                  const curIdx = Math.max(0, totemCandidates.findIndex((c) => c.id === seat.totemId));
                  const cycleTotem = (dir: -1 | 1) => {
                    if (!totemCandidates.length || !editableByMe) return;
                    uiSound('tick');
                    haptic(5);
                    const nextIdx = (curIdx + dir + totemCandidates.length) % totemCandidates.length;
                    onUpdateSeat(seat.id, { totemId: totemCandidates[nextIdx].id });
                  };

                  return (
                    <div
                      key={seat.id}
                      className="min-w-0 overflow-hidden rounded-2xl bg-white/[0.06] p-1.5 ring-1 ring-white/12"
                      style={{ boxShadow: `inset 3px 0 0 ${seat.color}` }}
                    >
                      {/* Single Compact HUD Row per Seat: Badge + Name + Controller + Totem Stepper */}
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="inline-flex h-7 shrink-0 items-center gap-0.5 rounded-lg px-1.5 font-display text-[10.5px] font-bold text-white"
                          style={{ backgroundColor: seat.color }}
                        >
                          <span aria-hidden="true">{theme.badgeEmoji}</span>
                          <span>P{seatIdx + 1}</span>
                        </span>

                        <label htmlFor={`ff-seat-name-${seat.id}`} className="sr-only">
                          Player {seatIdx + 1} name
                        </label>
                        <input
                          id={`ff-seat-name-${seat.id}`}
                          type="text"
                          size={1}
                          disabled={!editableByMe}
                          value={seat.name}
                          maxLength={20}
                          onChange={(e) => onUpdateSeat(seat.id, { name: e.target.value })}
                          className="h-7 w-0 min-w-[54px] flex-1 truncate rounded-lg bg-black/25 px-2 font-display text-xs font-bold text-white outline-none focus:ring-1 focus:ring-amber-300 disabled:bg-transparent"
                        />

                        {canEditSettings && seatIdx > 0 && seat.control !== 'remote' && (
                          <>
                            <label htmlFor={`ff-seat-ctrl-${seat.id}`} className="sr-only">
                              Player {seatIdx + 1} controller
                            </label>
                            <select
                              id={`ff-seat-ctrl-${seat.id}`}
                              value={seat.control === 'ai' ? `ai:${seat.botSkill ?? 'ranger'}` : 'local'}
                              onChange={(e) => {
                                const v = e.target.value;
                                if (v === 'local') {
                                  onUpdateSeat(seat.id, { control: 'local', name: theme.defaultName });
                                } else {
                                  const sk = v.split(':')[1] as BotSkill;
                                  onUpdateSeat(seat.id, {
                                    control: 'ai',
                                    botSkill: sk,
                                    name: `${sk[0].toUpperCase() + sk.slice(1)} Bot`,
                                  });
                                }
                              }}
                              className="dd-ff-focus h-7 shrink-0 rounded-lg bg-white/10 px-1 text-[10.5px] font-bold text-amber-200"
                            >
                              <option value="local" className="text-ink">👤 Human</option>
                              <option value="ai:sprout" className="text-ink">🌱 Sprout</option>
                              <option value="ai:ranger" className="text-ink">🧭 Ranger</option>
                              <option value="ai:apex" className="text-ink">🦁 Apex</option>
                            </select>
                          </>
                        )}

                        {canEditSettings && state.seats.length > 2 && seatIdx >= 2 && (
                          <button
                            type="button"
                            aria-label={`Remove ${seat.name}`}
                            onClick={() => onRemoveSeat(seat.id)}
                            className="dd-ff-focus grid h-7 w-7 shrink-0 place-items-center rounded-lg text-rose-300 hover:bg-white/10"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {/* Totem Medallion & Stepper Strip */}
                      <div className="mt-1.5 flex min-w-0 items-center gap-1 rounded-xl bg-black/30 p-1">
                        <button
                          type="button"
                          disabled={!editableByMe}
                          aria-label={`Previous totem for ${seat.name}`}
                          onClick={() => cycleTotem(-1)}
                          className="dd-ff-focus grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 text-amber-300 hover:bg-white/20 disabled:opacity-30"
                        >
                          <ChevronLeft size={16} aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          disabled={!editableByMe}
                          aria-expanded={isPickerOpen}
                          aria-label={`Select totem animal for ${seat.name}. Currently ${def?.name ?? seat.totemId}`}
                          onClick={() => {
                            if (!editableByMe) return;
                            uiSound('tick');
                            setPickerSeatId((cur) => (cur === seat.id ? null : seat.id));
                          }}
                          className="dd-ff-focus flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-0.5 text-left hover:bg-white/5"
                        >
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#fffdf8]">
                            <AssetThumb id={seat.totemId} emoji={def?.emoji ?? '🐾'} size={32} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1">
                              <span className="font-display text-xs font-bold leading-snug text-white">
                                {def?.name ?? seat.totemId}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded bg-white/12 px-1.5 py-0.5 font-display text-[10px] font-bold text-amber-200">
                                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: roleMeta.color }} aria-hidden="true" />
                                {ptsPerPop}pt/pop
                              </span>
                              {editableByMe && (
                                <ChevronDown
                                  size={13}
                                  aria-hidden="true"
                                  className={clsx('shrink-0 text-amber-300 transition-transform', isPickerOpen && 'rotate-180')}
                                />
                              )}
                            </span>
                            {def && (
                              <span className="mt-0.5 block text-[10.5px] font-semibold leading-snug text-white/85">
                                🍽️ Eats: {dietText(def, 3)}
                              </span>
                            )}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={!editableByMe}
                          aria-label={`Next totem for ${seat.name}`}
                          onClick={() => cycleTotem(1)}
                          className="dd-ff-focus grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 text-amber-300 hover:bg-white/20 disabled:opacity-30"
                        >
                          <ChevronRight size={16} aria-hidden="true" />
                        </button>
                      </div>

                      {/* the totem choices, folded out inside the HUD */}
                      {isPickerOpen && (
                        <div className="mt-1.5 rounded-xl bg-black/45 p-1.5 ring-1 ring-white/10">
                          <div className="mb-1.5 flex items-center justify-between gap-1">
                            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter totems">
                              {([
                                ['all', 'All'],
                                ['primary', '🐇 2pt'],
                                ['secondary', '🦊 3pt'],
                                ['tertiary', '🦁 4pt'],
                              ] as const).map(([id, label]) => (
                                <button
                                  key={id}
                                  type="button"
                                  aria-pressed={tierFilter === id}
                                  onClick={() => setTierFilter(id)}
                                  className={clsx(
                                    'dd-ff-focus h-6 rounded-full px-2 font-display text-[10px] font-bold transition',
                                    tierFilter === id ? 'bg-amber-300 text-ink' : 'bg-white/10 text-white/85',
                                  )}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => setPickerSeatId(null)}
                              className="dd-ff-focus h-6 rounded-md px-2 font-display text-[10px] font-bold text-amber-200 hover:bg-white/10"
                            >
                              Done
                            </button>
                          </div>

                          <div className="grid max-h-[calc(28dvh/var(--hud-zoom,1))] grid-cols-2 gap-1.5 overflow-y-auto overscroll-contain p-0.5 sm:grid-cols-3">
                            {filteredCandidates.map((cand) => {
                              const cRole = roleOf(cand);
                              const cMeta = ROLE_META[cRole];
                              const cPts = ROLE_TUNING[cRole].tierPoints;
                              const isChosen = seat.totemId === cand.id;
                              const otherOwner = state.seats.find((s) => s.id !== seat.id && s.totemId === cand.id);
                              return (
                                <button
                                  key={cand.id}
                                  type="button"
                                  aria-pressed={isChosen}
                                  onClick={() => {
                                    uiSound('pop');
                                    haptic(6);
                                    onUpdateSeat(seat.id, { totemId: cand.id });
                                    setPickerSeatId(null);
                                  }}
                                  style={{ ['--role' as string]: cMeta.color }}
                                  className={clsx(
                                    'dd-ff-hud-card dd-ff-focus flex min-w-0 items-center gap-2 rounded-xl p-1.5 text-left',
                                    isChosen && 'is-selected',
                                  )}
                                >
                                  <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#fffdf8]">
                                    <AssetThumb id={cand.id} emoji={cand.emoji} size={28} />
                                    {otherOwner && (
                                      <span
                                        aria-hidden="true"
                                        className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full text-[8.5px] text-white ring-1 ring-white"
                                        style={{ backgroundColor: otherOwner.color }}
                                      >
                                        {SEAT_THEMES.find((t) => t.id === otherOwner.id)?.badgeEmoji}
                                      </span>
                                    )}
                                  </span>

                                  <span className="min-w-0 flex-1">
                                    <span className="flex items-start justify-between gap-1">
                                      <span className="font-display text-[11px] font-bold leading-tight text-white">
                                        {cand.name}
                                      </span>
                                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-black/45 px-1 py-0.5 font-display text-[9px] font-bold text-amber-200 ring-1 ring-white/15">
                                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cMeta.color }} aria-hidden="true" />
                                        {cPts}pt
                                      </span>
                                    </span>
                                    <span className="mt-0.5 block text-[9.5px] font-semibold leading-tight text-white/85">
                                      🍽️ {dietText(cand, 2)}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Single-Row HUD Launch Rail */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1.5">
                  {canEditSettings && state.seats.length < 4 && tab === 'hotseat' && (
                    <button
                      type="button"
                      onClick={() => onAddSeat('local')}
                      className="dd-ff-focus flex h-9 items-center gap-1 rounded-xl bg-white/12 px-2.5 font-display text-xs font-bold text-white hover:bg-white/20"
                    >
                      <UserPlus size={14} aria-hidden="true" /> +Player
                    </button>
                  )}
                  {canEditSettings && state.seats.length < 4 && (
                    <button
                      type="button"
                      onClick={() => onAddSeat('ai', 'ranger')}
                      className="dd-ff-focus flex h-9 items-center gap-1 rounded-xl bg-white/12 px-2.5 font-display text-xs font-bold text-white hover:bg-white/20"
                    >
                      <Bot size={14} aria-hidden="true" /> +Bot
                    </button>
                  )}
                  {role === 'client' && (
                    <button
                      type="button"
                      onClick={() => onSwitchLocal('solo')}
                      className="dd-ff-focus flex h-9 items-center gap-1 rounded-xl bg-white/12 px-2.5 font-display text-xs font-bold text-white"
                    >
                      Leave Room
                    </button>
                  )}
                </div>

                {canEditSettings ? (
                  <button
                    type="button"
                    onClick={() => {
                      uiSound('pop');
                      haptic(12);
                      onStartMatch();
                    }}
                    className="dd-ff-focus dd-cta flex h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl px-5 font-display text-sm font-bold text-[#071f0e] sm:flex-none"
                  >
                    <Play size={16} fill="currentColor" aria-hidden="true" /> Start Food Fight!
                  </button>
                ) : (
                  <span className="flex h-9 flex-1 items-center justify-center rounded-xl bg-emerald-900/80 px-3 font-display text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/30 sm:flex-none">
                    Ready ✓ Waiting for host…
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
