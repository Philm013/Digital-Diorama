import Peer, { type DataConnection } from 'peerjs';
import { cloneState } from './engine';
import type { FoodFightState, TurnAction, TurnEvent } from './types';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BROKER_PREFIX = 'DD-FF-';

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/^DD-FF-/i, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function generateRoomCode(len = 4): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return out;
}

export function peerIdForRoom(code: string): string {
  return `${BROKER_PREFIX}${normalizeRoomCode(code)}`;
}

export function getOrCreateClientIdentity(): { clientId: string; secret: string } {
  const key = 'dd-ff-client-id';
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as { clientId?: string; secret?: string };
      if (parsed.clientId && parsed.secret) return { clientId: parsed.clientId, secret: parsed.secret };
    }
  } catch { /* ignore storage errors */ }
  const id = {
    clientId: 'c_' + Math.random().toString(36).slice(2, 10),
    secret: 's_' + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8),
  };
  try {
    sessionStorage.setItem(key, JSON.stringify(id));
  } catch { /* ignore */ }
  return id;
}

export type ClientToHostMsg =
  | { type: 'hello'; clientId: string; secret: string; name: string }
  | { type: 'lobby_select'; seatId: string; secret: string; totemId?: string; name?: string; ready?: boolean }
  | { type: 'action_intent'; seatId: string; secret: string; turnIndex: number; action: TurnAction }
  | { type: 'resync_req'; clientId: string; secret: string }
  | { type: 'ping'; t: number };

export type HostToClientMsg =
  | { type: 'welcome'; assignedSeatId: string; roomCode: string; state: FoodFightState; lockedSeatIds: string[] }
  | { type: 'room_full'; reason: string }
  | { type: 'state_sync'; state: FoodFightState; events?: TurnEvent[]; lockedSeatIds: string[] }
  | { type: 'lock_status'; turnIndex: number; lockedSeatIds: string[] }
  | { type: 'pong'; t: number };

/** Strips private secrets and unrevealed simultaneous actions before transmitting state over the wire. */
export function sanitizeStateForWire(state: FoodFightState, recipientSeatId?: string): { state: FoodFightState; lockedSeatIds: string[] } {
  const clean = cloneState(state);
  const lockedSeatIds: string[] = [];
  for (const s of clean.seats) {
    if (s.lockedAction) lockedSeatIds.push(s.id);
    delete s.clientSecret;
    if (s.id !== recipientSeatId) {
      s.lockedAction = null;
    }
  }
  return { state: clean, lockedSeatIds };
}

export interface HostPeerCallbacks {
  getState: () => FoodFightState;
  onClientJoin: (info: { clientId: string; secret: string; name: string; peerId: string }) => { seatId: string | null; reason?: string };
  onClientDisconnect: (seatId: string) => void;
  onLobbySelect: (seatId: string, patch: { totemId?: string; name?: string; ready?: boolean }) => void;
  onActionIntent: (seatId: string, turnIndex: number, action: TurnAction) => void;
  onStatus: (status: 'opening' | 'ready' | 'error', detail?: string) => void;
}

export class FoodFightHostPeer {
  roomCode: string;
  private peer: Peer | null = null;
  private connsBySeat = new Map<string, DataConnection>();
  private secretBySeat = new Map<string, string>();
  /** the seat each connection plays; seats are renumbered when the host removes one in the lobby */
  private seatByConn = new Map<DataConnection, string>();
  private cb: HostPeerCallbacks;
  private destroyed = false;
  private retries = 0;

  constructor(cb: HostPeerCallbacks, preferredCode?: string) {
    this.cb = cb;
    this.roomCode = preferredCode ? normalizeRoomCode(preferredCode) : generateRoomCode();
    this.openPeer();
  }

  private openPeer() {
    if (this.destroyed) return;
    this.cb.onStatus('opening', this.roomCode);
    const peer = new Peer(peerIdForRoom(this.roomCode));
    this.peer = peer;

    peer.on('open', () => {
      if (this.destroyed) return;
      this.cb.onStatus('ready', this.roomCode);
    });

    peer.on('connection', (conn) => {
      this.handleConnection(conn);
    });

    peer.on('error', (err: Error & { type?: string }) => {
      if (this.destroyed) return;
      if (err.type === 'unavailable-id' && this.retries < 6) {
        this.retries++;
        try { peer.destroy(); } catch { /* ignore */ }
        this.roomCode = generateRoomCode();
        this.openPeer();
        return;
      }
      this.cb.onStatus('error', err.message || 'Peer connection error');
    });
  }

  private bind(seatId: string, conn: DataConnection) {
    this.connsBySeat.set(seatId, conn);
    this.seatByConn.set(conn, seatId);
  }

  private handleConnection(conn: DataConnection) {
    conn.on('data', (raw) => {
      if (this.destroyed || !raw || typeof raw !== 'object') return;
      const msg = raw as ClientToHostMsg;

      if (msg.type === 'ping') {
        this.safeSend(conn, { type: 'pong', t: msg.t });
        return;
      }

      if (msg.type === 'hello' || msg.type === 'resync_req') {
        // Check if this secret already owns a seat (seamless refresh/reconnect).
        let existingSeatId: string | null = null;
        for (const [sId, sec] of this.secretBySeat.entries()) {
          if (sec === msg.secret) {
            existingSeatId = sId;
            break;
          }
        }
        if (!existingSeatId) {
          const state = this.cb.getState();
          const matchInState = state.seats.find((s) => s.clientSecret === msg.secret);
          if (matchInState) {
            existingSeatId = matchInState.id;
            this.secretBySeat.set(existingSeatId, msg.secret);
          }
        }

        if (existingSeatId) {
          this.bind(existingSeatId, conn);
          this.cb.onClientJoin({
            clientId: msg.clientId,
            secret: msg.secret,
            name: msg.type === 'hello' ? msg.name : 'Ranger',
            peerId: conn.peer,
          });
          const { state, lockedSeatIds } = sanitizeStateForWire(this.cb.getState(), existingSeatId);
          this.safeSend(conn, { type: 'welcome', assignedSeatId: existingSeatId, roomCode: this.roomCode, state, lockedSeatIds });
          this.broadcastState();
          return;
        }

        if (msg.type === 'resync_req') {
          this.safeSend(conn, { type: 'room_full', reason: 'Session expired — rejoin with room code.' });
          return;
        }

        const res = this.cb.onClientJoin({
          clientId: msg.clientId,
          secret: msg.secret,
          name: msg.name,
          peerId: conn.peer,
        });

        if (!res.seatId) {
          this.safeSend(conn, { type: 'room_full', reason: res.reason ?? 'Room is full or match already in progress.' });
          return;
        }

        this.secretBySeat.set(res.seatId, msg.secret);
        this.bind(res.seatId, conn);
        const { state, lockedSeatIds } = sanitizeStateForWire(this.cb.getState(), res.seatId);
        this.safeSend(conn, { type: 'welcome', assignedSeatId: res.seatId, roomCode: this.roomCode, state, lockedSeatIds });
        this.broadcastState();
        return;
      }

      // Authenticate seat secret for subsequent commands.
      const expected = this.secretBySeat.get(msg.seatId);
      if (!expected || expected !== msg.secret) return;

      if (msg.type === 'lobby_select') {
        this.cb.onLobbySelect(msg.seatId, { totemId: msg.totemId, name: msg.name, ready: msg.ready });
      } else if (msg.type === 'action_intent') {
        this.cb.onActionIntent(msg.seatId, msg.turnIndex, msg.action);
      }
    });

    const onClose = () => {
      const seatId = this.seatByConn.get(conn);
      this.seatByConn.delete(conn);
      if (this.destroyed || !seatId) return;
      if (this.connsBySeat.get(seatId) === conn) {
        this.connsBySeat.delete(seatId);
        this.cb.onClientDisconnect(seatId);
      }
    };
    conn.on('close', onClose);
    conn.on('error', onClose);
  }

  private safeSend(conn: DataConnection, msg: HostToClientMsg) {
    try {
      if (conn.open) conn.send(msg);
    } catch { /* ignore transient send errors */ }
  }

  broadcastState(events?: TurnEvent[]) {
    const raw = this.cb.getState();
    for (const [seatId, conn] of this.connsBySeat.entries()) {
      const { state, lockedSeatIds } = sanitizeStateForWire(raw, seatId);
      this.safeSend(conn, { type: 'state_sync', state, events, lockedSeatIds });
    }
  }

  broadcastLockStatus(turnIndex: number, lockedSeatIds: string[]) {
    for (const conn of this.connsBySeat.values()) {
      this.safeSend(conn, { type: 'lock_status', turnIndex, lockedSeatIds });
    }
  }

  /** The host removed a seat in the lobby: its player is told, and the connection is closed. */
  dropSeat(seatId: string) {
    const conn = this.connsBySeat.get(seatId);
    this.connsBySeat.delete(seatId);
    this.secretBySeat.delete(seatId);
    if (!conn) return;
    this.seatByConn.delete(conn);
    this.safeSend(conn, { type: 'room_full', reason: 'The host removed your seat.' });
    // (a moment's grace, so the message arrives before the channel closes)
    window.setTimeout(() => { try { conn.close(); } catch { /* ignore */ } }, 400);
  }

  /**
   * Seats were renumbered after a removal (`[old, new]` pairs, in order): every connection follows its player
   * to the new seat id and is welcomed again under it, so a client never acts for someone else's seat.
   */
  renameSeats(pairs: [string, string][]) {
    const moved = pairs.flatMap(([from, to]) => {
      const conn = this.connsBySeat.get(from);
      const secret = this.secretBySeat.get(from);
      this.connsBySeat.delete(from);
      this.secretBySeat.delete(from);
      return conn && secret ? [{ to, conn, secret }] : [];
    });
    for (const { to, conn, secret } of moved) {
      this.secretBySeat.set(to, secret);
      this.bind(to, conn);
      const { state, lockedSeatIds } = sanitizeStateForWire(this.cb.getState(), to);
      this.safeSend(conn, { type: 'welcome', assignedSeatId: to, roomCode: this.roomCode, state, lockedSeatIds });
    }
  }

  destroy() {
    this.destroyed = true;
    for (const conn of this.connsBySeat.values()) {
      try { conn.close(); } catch { /* ignore */ }
    }
    this.connsBySeat.clear();
    this.seatByConn.clear();
    try { this.peer?.destroy(); } catch { /* ignore */ }
    this.peer = null;
  }
}

export interface ClientPeerCallbacks {
  onWelcome: (seatId: string, roomCode: string, state: FoodFightState, lockedSeatIds: string[]) => void;
  onStateSync: (state: FoodFightState, events: TurnEvent[] | undefined, lockedSeatIds: string[]) => void;
  onLockStatus: (turnIndex: number, lockedSeatIds: string[]) => void;
  onStatus: (status: 'connecting' | 'connected' | 'disconnected' | 'error', detail?: string) => void;
}

export class FoodFightClientPeer {
  readonly roomCode: string;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private identity = getOrCreateClientIdentity();
  private playerName: string;
  private assignedSeatId: string | null = null;
  private cb: ClientPeerCallbacks;
  private pingTimer: number | null = null;
  private destroyed = false;
  /** the host turned this client away (a full room, or its seat removed): the closing channel says nothing more */
  private refused = false;

  constructor(roomCode: string, playerName: string, cb: ClientPeerCallbacks) {
    this.roomCode = normalizeRoomCode(roomCode);
    this.playerName = playerName.trim() || 'Ranger';
    this.cb = cb;
    this.connect();
  }

  private connect() {
    if (this.destroyed) return;
    this.cb.onStatus('connecting', this.roomCode);
    const peer = new Peer();
    this.peer = peer;

    peer.on('open', () => {
      if (this.destroyed) return;
      const conn = peer.connect(peerIdForRoom(this.roomCode), { reliable: true });
      this.conn = conn;

      conn.on('open', () => {
        if (this.destroyed) return;
        this.send({
          type: 'hello',
          clientId: this.identity.clientId,
          secret: this.identity.secret,
          name: this.playerName,
        });
        this.startHeartbeat();
      });

      conn.on('data', (raw) => {
        if (this.destroyed || !raw || typeof raw !== 'object') return;
        const msg = raw as HostToClientMsg;
        if (msg.type === 'welcome') {
          this.assignedSeatId = msg.assignedSeatId;
          this.cb.onStatus('connected', this.roomCode);
          this.cb.onWelcome(msg.assignedSeatId, msg.roomCode, msg.state, msg.lockedSeatIds);
        } else if (msg.type === 'room_full') {
          this.refused = true;
          this.assignedSeatId = null;
          this.cb.onStatus('error', msg.reason);
        } else if (msg.type === 'state_sync') {
          this.cb.onStateSync(msg.state, msg.events, msg.lockedSeatIds);
        } else if (msg.type === 'lock_status') {
          this.cb.onLockStatus(msg.turnIndex, msg.lockedSeatIds);
        }
      });

      conn.on('close', () => {
        if (!this.destroyed && !this.refused) this.cb.onStatus('disconnected', 'Host connection closed.');
      });

      conn.on('error', (err) => {
        if (!this.destroyed) this.cb.onStatus('error', err.message || 'Connection failed.');
      });
    });

    peer.on('error', (err: Error & { type?: string }) => {
      if (this.destroyed) return;
      const msg = err.type === 'peer-unavailable'
        ? `Room ${this.roomCode} not found. Check the 4-letter code and make sure the host lobby is open.`
        : err.message || 'Could not reach room.';
      this.cb.onStatus('error', msg);
    });
  }

  private startHeartbeat() {
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'ping', t: Date.now() });
    }, 5000);
  }

  private send(msg: ClientToHostMsg) {
    try {
      if (this.conn?.open) this.conn.send(msg);
    } catch { /* ignore */ }
  }

  sendLobbySelect(patch: { totemId?: string; name?: string; ready?: boolean }) {
    if (!this.assignedSeatId) return;
    this.send({
      type: 'lobby_select',
      seatId: this.assignedSeatId,
      secret: this.identity.secret,
      ...patch,
    });
  }

  sendActionIntent(turnIndex: number, action: TurnAction) {
    if (!this.assignedSeatId) return;
    this.send({
      type: 'action_intent',
      seatId: this.assignedSeatId,
      secret: this.identity.secret,
      turnIndex,
      action,
    });
  }

  requestResync() {
    this.send({
      type: 'resync_req',
      clientId: this.identity.clientId,
      secret: this.identity.secret,
    });
  }

  destroy() {
    this.destroyed = true;
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    try { this.conn?.close(); } catch { /* ignore */ }
    try { this.peer?.destroy(); } catch { /* ignore */ }
    this.conn = null;
    this.peer = null;
  }
}
