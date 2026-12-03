import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { chooseBotAction } from './ai';
import { biomeHasWater, getBiomeSpeciesPool, getTotemCandidates } from './deck';
import {
  cloneState,
  createFoodFightState,
  previewAction,
  resolveTurn,
  startMatchFromLobby,
  type SeatSetupInput,
} from './engine';
import { FoodFightClientPeer, FoodFightHostPeer } from './net';
import { loadPace, savePace } from './pacing';
import {
  SEAT_THEMES,
  type ActionPreview,
  type BotSkill,
  type FoodFightConfig,
  type FoodFightState,
  type PlayerSeat,
  type TurnAction,
  type TurnEvent,
  type TurnPace,
} from './types';

export type SessionRole = 'local' | 'host' | 'client';
export type NetStatus = 'idle' | 'opening' | 'ready' | 'connecting' | 'connected' | 'disconnected' | 'error';

export interface FoodFightSessionOptions {
  initialBiomeId: string;
  initialRole?: SessionRole;
  joinCode?: string;
  playerName?: string;
  customSeedCounts?: Record<string, number>;
  hasWater?: boolean;
  onTurnResolved?: (state: FoodFightState, events: TurnEvent[]) => void;
}

export function useFoodFightSession(opts: FoodFightSessionOptions) {
  const customRef = useRef(opts.customSeedCounts);
  customRef.current = opts.customSeedCounts;
  const onTurnRef = useRef(opts.onTurnResolved);
  onTurnRef.current = opts.onTurnResolved;

  const [role, setRole] = useState<SessionRole>(() => opts.initialRole ?? (opts.joinCode ? 'client' : 'local'));
  const [netStatus, setNetStatus] = useState<NetStatus>('idle');
  const [netMessage, setNetMessage] = useState<string>('');
  const [roomCode, setRoomCode] = useState<string>(() => opts.joinCode ?? '');
  const [clientSeatId, setClientSeatId] = useState<string | null>(null);
  const [lockedSeatIds, setLockedSeatIds] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [pace, setPaceState] = useState<TurnPace>(() => loadPace());
  // The latest turnIndex whose Turn Recap has finished playing on this screen. Bots and the shot clock
  // wait for it, so every move is shown before the next one starts.
  const [recapDoneTurn, setRecapDoneTurn] = useState(0);

  const setPace = useCallback((p: TurnPace) => {
    setPaceState(p);
    savePace(p);
  }, []);

  const markRecapDone = useCallback((turnIndex: number) => {
    setRecapDoneTurn((cur) => Math.max(cur, turnIndex));
  }, []);

  const [state, setState] = useState<FoodFightState>(() =>
    createFoodFightState(
      {
        biomeId: opts.initialBiomeId,
        ruleset: 'expanded',
        turnMode: 'alternating',
        maxRounds: 8,
        turnTimerSec: null,
        fromCustomDiorama: !!opts.customSeedCounts && Object.keys(opts.customSeedCounts).length >= 2,
        seed: Math.floor(Math.random() * 0x7fffffff),
      },
      [
        { name: opts.playerName || 'Player 1', control: 'local' },
        { name: 'Ranger Bot', control: 'ai', botSkill: 'ranger' },
      ],
      { customSeedCounts: opts.customSeedCounts, hasWater: opts.hasWater },
    ),
  );

  const stateRef = useRef(state);
  stateRef.current = state;

  const hostRef = useRef<FoodFightHostPeer | null>(null);
  const clientRef = useRef<FoodFightClientPeer | null>(null);

  const cleanupNet = useCallback(() => {
    hostRef.current?.destroy();
    hostRef.current = null;
    clientRef.current?.destroy();
    clientRef.current = null;
  }, []);

  useEffect(() => () => cleanupNet(), [cleanupNet]);

  const commitAuthoritativeTurn = useCallback((actionsBySeat: Record<string, TurnAction>) => {
    const cur = stateRef.current;
    if (cur.phase !== 'playing') return;
    const { state: next, events } = resolveTurn(cur, actionsBySeat);
    stateRef.current = next;
    setState(next);
    setLockedSeatIds([]);
    hostRef.current?.broadcastState(events);
    onTurnRef.current?.(next, events);
  }, []);

  /** Checks whether all seats have locked actions in Simultaneous mode, resolving immediately if so. */
  const checkSimultaneousReady = useCallback(
    (candidate: FoodFightState) => {
      if (candidate.phase !== 'playing' || candidate.config.turnMode !== 'simultaneous') return;
      const allLocked = candidate.seats.every((s) => !!s.lockedAction);
      if (!allLocked) {
        const locked = candidate.seats.filter((s) => !!s.lockedAction).map((s) => s.id);
        setLockedSeatIds(locked);
        hostRef.current?.broadcastLockStatus(candidate.turnIndex, locked);
        return;
      }
      const actions: Record<string, TurnAction> = {};
      for (const s of candidate.seats) {
        actions[s.id] = s.lockedAction ?? { kind: 'pass' };
      }
      commitAuthoritativeTurn(actions);
    },
    [commitAuthoritativeTurn],
  );

  /** Starts a PeerJS Host room from the current lobby state. */
  const openHostRoom = useCallback(
    (preferredCode?: string) => {
      cleanupNet();
      setRole('host');
      setClientSeatId('p1');

      const host = new FoodFightHostPeer(
        {
          getState: () => stateRef.current,
          onStatus: (st, detail) => {
            setNetStatus(st);
            if (detail && st !== 'error') setRoomCode(detail);
            setNetMessage(st === 'error' ? detail ?? 'Host error' : '');
          },
          onClientJoin: ({ secret, name, peerId }) => {
            const cur = cloneState(stateRef.current);
            // Reconnect existing seat first.
            const existing = cur.seats.find((s) => s.clientSecret === secret);
            if (existing) {
              existing.connected = true;
              existing.peerId = peerId;
              // a bot that stood in while the player was away hands the seat back
              if (existing.control === 'ai') {
                existing.control = 'remote';
                existing.botSkill = undefined;
              }
              if (name.trim()) existing.name = name.trim().slice(0, 22);
              stateRef.current = cur;
              setState(cur);
              return { seatId: existing.id };
            }

            if (cur.phase !== 'lobby') {
              return { seatId: null, reason: 'Match is already underway!' };
            }

            // Fill an open remote placeholder, or replace an AI seat if room already has 4 seats, or append new seat.
            let seat = cur.seats.find((s) => s.control === 'remote' && !s.connected);
            if (!seat && cur.seats.length < 4) {
              const idx = cur.seats.length;
              const theme = SEAT_THEMES[idx];
              const pool = getBiomeSpeciesPool(cur.config.biomeId, { hasWater: cur.hasWater });
              const totems = getTotemCandidates(pool, cur.config.biomeId);
              const used = new Set(cur.seats.map((x) => x.totemId));
              const pick = totems.find((t) => !used.has(t.id)) ?? totems[0];
              const fresh: PlayerSeat = {
                id: theme.id,
                name: name.trim().slice(0, 22) || theme.defaultName,
                color: theme.color,
                edge: theme.edge,
                badge: theme.badge,
                control: 'remote',
                peerId,
                clientSecret: secret,
                totemId: pick?.id ?? cur.seats[0].totemId,
                score: 0,
                population: 0,
                peakPopulation: 0,
                wasIntroduced: false,
                wentExtinctOnce: false,
                powersLeft: cur.config.ruleset === 'expanded' ? { adapt: 1, surge: 1, keystone: 1 } : { adapt: 0, surge: 0, keystone: 0 },
                lockedAction: null,
                ready: true,
                connected: true,
              };
              cur.seats.push(fresh);
              seat = fresh;
            } else if (!seat) {
              const botSeat = cur.seats.find((s) => s.control === 'ai');
              if (botSeat) {
                botSeat.control = 'remote';
                botSeat.botSkill = undefined;
                botSeat.peerId = peerId;
                botSeat.clientSecret = secret;
                botSeat.name = name.trim().slice(0, 22) || botSeat.name;
                botSeat.connected = true;
                botSeat.ready = true;
                seat = botSeat;
              }
            } else {
              seat.peerId = peerId;
              seat.clientSecret = secret;
              seat.name = name.trim().slice(0, 22) || seat.name;
              seat.connected = true;
              seat.ready = true;
            }

            if (!seat) return { seatId: null, reason: 'All 4 player seats are full.' };
            stateRef.current = cur;
            setState(cur);
            return { seatId: seat.id };
          },
          onClientDisconnect: (seatId) => {
            const cur = cloneState(stateRef.current);
            const seat = cur.seats.find((s) => s.id === seatId);
            if (seat) {
              seat.connected = false;
              stateRef.current = cur;
              setState(cur);
              hostRef.current?.broadcastState();
            }
          },
          onLobbySelect: (seatId, patch) => {
            const cur = cloneState(stateRef.current);
            if (cur.phase !== 'lobby') return;
            const seat = cur.seats.find((s) => s.id === seatId);
            if (!seat) return;
            if (patch.totemId) seat.totemId = patch.totemId;
            if (patch.name !== undefined && patch.name.trim()) seat.name = patch.name.trim().slice(0, 22);
            if (patch.ready !== undefined) seat.ready = patch.ready;
            stateRef.current = cur;
            setState(cur);
            hostRef.current?.broadcastState();
          },
          onActionIntent: (seatId, turnIndex, action) => {
            const cur = cloneState(stateRef.current);
            if (cur.phase !== 'playing' || cur.turnIndex !== turnIndex) return;
            if (cur.config.turnMode === 'alternating') {
              const active = cur.seats[cur.activeSeatIndex];
              if (active?.id !== seatId) return;
              commitAuthoritativeTurn({ [seatId]: action });
            } else {
              const seat = cur.seats.find((s) => s.id === seatId);
              if (!seat) return;
              seat.lockedAction = action;
              stateRef.current = cur;
              setState(cur);
              checkSimultaneousReady(cur);
            }
          },
        },
        preferredCode,
      );

      // Ensure lobby starts cleanly for online play (Host p1 + 1 Apex/Ranger bot or waiting seat).
      setRoomCode(host.roomCode);
      hostRef.current = host;
    },
    [cleanupNet, commitAuthoritativeTurn, checkSimultaneousReady],
  );

  /** Connects as a remote PeerJS Client to an existing classroom room code. */
  const joinRoom = useCallback(
    (code: string, playerName: string) => {
      cleanupNet();
      setRole('client');
      setRoomCode(code.toUpperCase().trim());
      setNetMessage('');

      const client = new FoodFightClientPeer(code, playerName, {
        onStatus: (st, detail) => {
          setNetStatus(st);
          setNetMessage(st === 'error' || st === 'disconnected' ? detail ?? '' : '');
        },
        onWelcome: (seatId, normCode, nextState, locked) => {
          setClientSeatId(seatId);
          setRoomCode(normCode);
          stateRef.current = nextState;
          setState(nextState);
          setLockedSeatIds(locked);
        },
        onStateSync: (nextState, events, locked) => {
          stateRef.current = nextState;
          setState(nextState);
          setLockedSeatIds(locked);
          if (events?.length) onTurnRef.current?.(nextState, events);
        },
        onLockStatus: (_turnIdx, locked) => {
          setLockedSeatIds(locked);
        },
      });
      clientRef.current = client;
    },
    [cleanupNet],
  );

  const switchToLocalMode = useCallback(
    (preset: 'solo' | 'hotseat') => {
      cleanupNet();
      setRole('local');
      setNetStatus('idle');
      setNetMessage('');
      setRoomCode('');
      setClientSeatId(null);

      const curCfg = stateRef.current.config;
      const seats: SeatSetupInput[] =
        preset === 'solo'
          ? [
              { name: opts.playerName || 'Ranger', control: 'local' },
              { name: 'Ranger Bot', control: 'ai', botSkill: 'ranger' },
            ]
          : [
              { name: 'Player 1', control: 'local' },
              { name: 'Player 2', control: 'local' },
            ];

      const fresh = createFoodFightState(curCfg, seats, {
        customSeedCounts: customRef.current,
        hasWater: opts.hasWater,
      });
      stateRef.current = fresh;
      setState(fresh);
    },
    [cleanupNet, opts.playerName, opts.hasWater],
  );

  // Auto-join if `opts.joinCode` was passed from `#fight=XXXX`.
  const autoJoined = useRef(false);
  useEffect(() => {
    if (opts.joinCode && !autoJoined.current) {
      autoJoined.current = true;
      joinRoom(opts.joinCode, opts.playerName || 'Ranger');
    }
  }, [opts.joinCode, opts.playerName, joinRoom]);

  /** Mutates lobby configuration (Host or Local only). */
  const updateConfig = useCallback((patch: Partial<FoodFightConfig>) => {
    if (role === 'client') return;
    const cur = cloneState(stateRef.current);
    if (cur.phase !== 'lobby') return;
    const biomeChanged = patch.biomeId && patch.biomeId !== cur.config.biomeId;
    Object.assign(cur.config, patch);
    if (biomeChanged) {
      cur.config.fromCustomDiorama = false;
      cur.hasWater = biomeHasWater(cur.config.biomeId);
      const pool = getBiomeSpeciesPool(cur.config.biomeId, { hasWater: cur.hasWater });
      const totems = getTotemCandidates(pool, cur.config.biomeId);
      const used = new Set<string>();
      for (const s of cur.seats) {
        const pick = totems.find((t) => !used.has(t.id)) ?? totems[0];
        if (pick) {
          s.totemId = pick.id;
          used.add(pick.id);
        }
      }
    }
    stateRef.current = cur;
    setState(cur);
    hostRef.current?.broadcastState();
  }, [role]);

  /** Updates a seat's totem, name, or bot difficulty in the lobby. */
  const updateSeat = useCallback((seatId: string, patch: { totemId?: string; name?: string; botSkill?: BotSkill; control?: 'local' | 'ai' }) => {
    if (role === 'client') {
      if (seatId === clientSeatId) {
        clientRef.current?.sendLobbySelect({ totemId: patch.totemId, name: patch.name });
      }
      return;
    }
    const cur = cloneState(stateRef.current);
    const seat = cur.seats.find((s) => s.id === seatId);
    if (!seat) return;
    if (patch.totemId !== undefined) seat.totemId = patch.totemId;
    if (patch.name !== undefined) seat.name = patch.name.slice(0, 22);
    if (patch.botSkill !== undefined) seat.botSkill = patch.botSkill;
    if (patch.control !== undefined) {
      seat.control = patch.control;
      if (patch.control === 'ai' && !seat.botSkill) seat.botSkill = 'ranger';
    }
    stateRef.current = cur;
    setState(cur);
    hostRef.current?.broadcastState();
  }, [role, clientSeatId]);

  const addSeat = useCallback((control: 'local' | 'ai', botSkill: BotSkill = 'ranger') => {
    if (role === 'client') return;
    const cur = cloneState(stateRef.current);
    if (cur.phase !== 'lobby' || cur.seats.length >= 4) return;
    const theme = SEAT_THEMES[cur.seats.length];
    const pool = getBiomeSpeciesPool(cur.config.biomeId, { hasWater: cur.hasWater });
    const totems = getTotemCandidates(pool, cur.config.biomeId);
    const used = new Set(cur.seats.map((s) => s.totemId));
    const pick = totems.find((t) => !used.has(t.id)) ?? totems[0];
    cur.seats.push({
      id: theme.id,
      name: control === 'ai' ? `${botSkill[0].toUpperCase() + botSkill.slice(1)} Bot` : theme.defaultName,
      color: theme.color,
      edge: theme.edge,
      badge: theme.badge,
      control,
      botSkill: control === 'ai' ? botSkill : undefined,
      totemId: pick?.id ?? cur.seats[0].totemId,
      score: 0,
      population: 0,
      peakPopulation: 0,
      wasIntroduced: false,
      wentExtinctOnce: false,
      powersLeft: cur.config.ruleset === 'expanded' ? { adapt: 1, surge: 1, keystone: 1 } : { adapt: 0, surge: 0, keystone: 0 },
      lockedAction: null,
      ready: true,
      connected: true,
    });
    stateRef.current = cur;
    setState(cur);
    hostRef.current?.broadcastState();
  }, [role]);

  const removeSeat = useCallback((seatId: string) => {
    if (role === 'client') return;
    const cur = cloneState(stateRef.current);
    if (cur.phase !== 'lobby' || cur.seats.length <= 2) return;
    const idx = cur.seats.findIndex((s) => s.id === seatId);
    if (idx <= 0) return; // Keep p1 host/lead seat.
    cur.seats.splice(idx, 1);
    // Seats are numbered P1..P4 in order, each with its theme: the seats after the removed one move up.
    const renamed: [string, string][] = [];
    cur.seats.forEach((s, i) => {
      const th = SEAT_THEMES[i];
      if (s.id !== th.id) renamed.push([s.id, th.id]);
      s.id = th.id;
      s.color = th.color;
      s.edge = th.edge;
      s.badge = th.badge;
    });
    stateRef.current = cur;
    setState(cur);
    hostRef.current?.dropSeat(seatId);
    hostRef.current?.renameSeats(renamed);
    hostRef.current?.broadcastState();
  }, [role]);

  /** Launches the match from the lobby. */
  const startMatch = useCallback(() => {
    if (role === 'client') return;
    const cur = cloneState(stateRef.current);
    cur.config.seed = Math.floor(Math.random() * 0x7fffffff);
    const started = startMatchFromLobby(cur, customRef.current);
    stateRef.current = started;
    setState(started);
    setLockedSeatIds([]);
    setRecapDoneTurn(0);
    hostRef.current?.broadcastState(started.lastEvents);
    onTurnRef.current?.(started, started.lastEvents);
  }, [role]);

  /** Submits a player's turn action, the same way for local, host and remote client sessions. */
  const submitAction = useCallback(
    (seatId: string, action: TurnAction) => {
      const cur = stateRef.current;
      if (cur.phase !== 'playing') return;

      if (role === 'client') {
        if (seatId !== clientSeatId) return;
        clientRef.current?.sendActionIntent(cur.turnIndex, action);
        if (cur.config.turnMode === 'simultaneous') {
          setLockedSeatIds((prev) => (prev.includes(seatId) ? prev : [...prev, seatId]));
        }
        return;
      }

      if (cur.config.turnMode === 'alternating') {
        const active = cur.seats[cur.activeSeatIndex];
        if (active?.id !== seatId) return;
        commitAuthoritativeTurn({ [seatId]: action });
      } else {
        const next = cloneState(cur);
        const seat = next.seats.find((s) => s.id === seatId);
        if (!seat) return;
        seat.lockedAction = action;
        // Also lock in any AI seats automatically once at least one local/host seat acts (or via AI effect).
        stateRef.current = next;
        setState(next);
        checkSimultaneousReady(next);
      }
    },
    [role, clientSeatId, commitAuthoritativeTurn, checkSimultaneousReady],
  );

  /** Host fallback if a remote student disconnects on their turn: let AI take over that seat or play 1 turn. */
  const takeoverDisconnectedWithBot = useCallback((seatId: string) => {
    if (role === 'client') return;
    const cur = cloneState(stateRef.current);
    const seat = cur.seats.find((s) => s.id === seatId);
    if (!seat) return;
    seat.control = 'ai';
    seat.botSkill = 'ranger';
    seat.connected = true;
    stateRef.current = cur;
    setState(cur);
    hostRef.current?.broadcastState();
  }, [role]);

  /** Rematch with same seats & settings (new seed), or return to Lobby to change totems/biome. */
  const rematch = useCallback((toLobby = false) => {
    if (role === 'client') return;
    const cur = cloneState(stateRef.current);
    cur.config.seed = Math.floor(Math.random() * 0x7fffffff);
    if (toLobby) {
      cur.phase = 'lobby';
      cur.lastEvents = [];
      cur.turnLog = [];
      stateRef.current = cur;
      setState(cur);
      setLockedSeatIds([]);
      setRecapDoneTurn(0);
      hostRef.current?.broadcastState();
    } else {
      const restarted = startMatchFromLobby(cur, customRef.current);
      stateRef.current = restarted;
      setState(restarted);
      setLockedSeatIds([]);
      setRecapDoneTurn(0);
      hostRef.current?.broadcastState(restarted.lastEvents);
      onTurnRef.current?.(restarted, restarted.lastEvents);
    }
  }, [role]);

  const recapPending =
    (state.phase === 'playing' || state.phase === 'finished') &&
    state.turnIndex > 0 &&
    recapDoneTurn < state.turnIndex;

  // Automatic AI turn driver (Host or Local only). Waits for the previous turn's recap to finish.
  useEffect(() => {
    if (role === 'client' || state.phase !== 'playing' || recapPending) return;

    if (state.config.turnMode === 'alternating') {
      const active = state.seats[state.activeSeatIndex];
      if (!active || active.control !== 'ai') return;
      const timer = window.setTimeout(() => {
        const latest = stateRef.current;
        if (latest.phase !== 'playing') return;
        const curSeat = latest.seats[latest.activeSeatIndex];
        if (!curSeat || curSeat.id !== active.id || curSeat.control !== 'ai') return;
        const move = chooseBotAction(latest, curSeat.id, curSeat.botSkill ?? 'ranger');
        commitAuthoritativeTurn({ [curSeat.id]: move });
      }, pace === 'fast' ? 500 : 1100);
      return () => window.clearTimeout(timer);
    } else {
      // Simultaneous mode: lock in any AI seats that haven't locked an action for this round yet.
      const unlockedBots = state.seats.filter((s) => s.control === 'ai' && !s.lockedAction);
      if (!unlockedBots.length) return;
      const timer = window.setTimeout(() => {
        const latest = cloneState(stateRef.current);
        if (latest.phase !== 'playing' || latest.config.turnMode !== 'simultaneous') return;
        for (const bot of latest.seats) {
          if (bot.control === 'ai' && !bot.lockedAction) {
            bot.lockedAction = chooseBotAction(latest, bot.id, bot.botSkill ?? 'ranger');
          }
        }
        stateRef.current = latest;
        setState(latest);
        checkSimultaneousReady(latest);
      }, 350);
      return () => window.clearTimeout(timer);
    }
  }, [role, state.phase, state.turnIndex, state.activeSeatIndex, state.config.turnMode, state.seats, recapPending, pace, commitAuthoritativeTurn, checkSimultaneousReady]);

  // Optional turn shot-clock countdown (starts once the previous turn's recap has finished).
  useEffect(() => {
    const limit = state.config.turnTimerSec;
    if (state.phase !== 'playing' || !limit || recapPending) {
      setSecondsLeft(null);
      return;
    }
    setSecondsLeft(limit);
    const startedTurn = state.turnIndex;
    const iv = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(iv);
          if (role !== 'client' && stateRef.current.phase === 'playing' && stateRef.current.turnIndex === startedTurn) {
            const cur = stateRef.current;
            if (cur.config.turnMode === 'alternating') {
              const s = cur.seats[cur.activeSeatIndex];
              if (s) commitAuthoritativeTurn({ [s.id]: chooseBotAction(cur, s.id, 'sprout') });
            } else {
              const acts: Record<string, TurnAction> = {};
              for (const s of cur.seats) {
                acts[s.id] = s.lockedAction ?? chooseBotAction(cur, s.id, 'sprout');
              }
              commitAuthoritativeTurn(acts);
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [state.phase, state.turnIndex, state.config.turnTimerSec, role, recapPending, commitAuthoritativeTurn]);

  /** Which seat(s) this screen is allowed to control right now: a host plays its own seats as pass-and-play. */
  const controllableSeatIds = useMemo(() => {
    if (role === 'client') return clientSeatId ? [clientSeatId] : [];
    return state.seats.filter((s) => s.control === 'local').map((s) => s.id);
  }, [role, clientSeatId, state.seats]);

  const computePreview = useCallback(
    (seatId: string, action: TurnAction): ActionPreview => previewAction(stateRef.current, seatId, action),
    [],
  );

  return {
    state,
    role,
    netStatus,
    netMessage,
    roomCode,
    clientSeatId,
    lockedSeatIds,
    secondsLeft,
    controllableSeatIds,
    pace,
    setPace,
    recapPending,
    markRecapDone,
    openHostRoom,
    joinRoom,
    switchToLocalMode,
    updateConfig,
    updateSeat,
    addSeat,
    removeSeat,
    startMatch,
    submitAction,
    takeoverDisconnectedWithBot,
    rematch,
    computePreview,
  };
}
