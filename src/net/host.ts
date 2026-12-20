import type { DataConnection, Peer } from 'peerjs';
import { applyAction, createGame, MAX_PLAYERS, viewFor } from '../game/engine';
import { randomSeed } from '../game/rng';
import type { Action, GameState, StateFrame, ViewFrame } from '../game/types';
import {
  cleanName,
  PROTOCOL_VERSION,
  type ClientMsg,
  type HostMsg,
  type RoomInfo,
  type RoomStatus,
} from './protocol';
import { createPeer, describePeerError, peerIdFor, randomCode, randomToken } from './peer';
import { Session } from './session';
import { KEYS, readJson, removeKey, writeJson } from './storage';

interface HostPlayer {
  id: string;
  name: string;
  token: string;
  color: number;
  isHost: boolean;
  connected: boolean;
  lastSeen: number;
  conn: DataConnection | null;
}

export interface SavedHost {
  v: 1;
  code: string;
  offline: boolean;
  me: string;
  status: RoomStatus;
  players: { id: string; name: string; token: string; color: number; isHost: boolean }[];
  game: GameState | null;
  savedAt: number;
}

const LOBBY_GRACE_MS = 20_000;
const SILENCE_TIMEOUT_MS = 60_000;

export class HostSession extends Session {
  readonly isHost = true;
  private peer: Peer | null = null;
  private players: HostPlayer[] = [];
  private status: RoomStatus = 'lobby';
  private game: GameState | null = null;
  private readonly offline: boolean;
  private closed = false;
  private timer: ReturnType<typeof setInterval> | undefined;
  private connOwner = new Map<DataConnection, string>();
  private removalTimers = new Map<string, ReturnType<typeof setTimeout>>();

  private constructor(offline: boolean) {
    super();
    this.offline = offline;
  }

  /** Create an online lobby. Resolves once the room code is registered with the broker. */
  static async host(name: string): Promise<HostSession> {
    const s = new HostSession(false);
    s.addLocalPlayer(name);
    await s.openPeer(randomCode(), 'fresh');
    s.setConn('online');
    s.persist();
    s.startTimers();
    return s;
  }

  /** An offline solo session. Call start() after subscribing to its events. */
  static solo(name: string): HostSession {
    const s = new HostSession(true);
    s.addLocalPlayer(name);
    s.code = 'SOLO';
    s.setConn('offline');
    s.room = s.roomInfo();
    return s;
  }

  static saved(): SavedHost | null {
    const saved = readJson<SavedHost>('session', KEYS.host);
    if (!saved || saved.v !== 1) return null;
    return saved;
  }

  /** Restore a host session after a page reload. */
  static async resume(saved: SavedHost): Promise<HostSession> {
    const s = new HostSession(saved.offline);
    s.me = saved.me;
    s.status = saved.status;
    s.game = saved.game;
    s.players = saved.players.map((p) => ({
      ...p,
      connected: p.isHost,
      lastSeen: Date.now(),
      conn: null,
    }));
    if (saved.offline) {
      s.code = saved.code;
      s.setConn('offline');
    } else {
      await s.openPeer(saved.code, 'resume');
      s.setConn('online');
      s.startTimers();
      // Guests that were mid-lobby get a grace period to reconnect.
      for (const p of s.players) if (!p.isHost) s.scheduleLobbyRemoval(p.id);
    }
    s.room = s.roomInfo();
    if (s.game) {
      const f: ViewFrame = { view: viewFor(s.game, s.me), events: [], delay: 0 };
      s.lastFrame = f;
    }
    s.persist();
    return s;
  }

  // ---------------------------------------------------------------------------
  // Public controls
  // ---------------------------------------------------------------------------

  override act(action: Action) {
    this.handleAction(this.me, action);
  }

  override start() {
    if (this.status === 'playing' && this.game && !this.game.result) return;
    // Drop anyone who is not currently connected before dealing.
    for (const p of [...this.players]) if (!p.connected && !p.isHost) this.dropPlayer(p.id);
    const seats = this.players.map((p) => ({ id: p.id, name: p.name }));
    const { state, frames } = createGame(seats, randomSeed());
    this.game = state;
    this.status = 'playing';
    this.broadcastRoom();
    this.broadcastFrames(frames, false);
    this.persist();
  }

  override backToLobby() {
    if (this.offline) return;
    this.status = 'lobby';
    this.game = null;
    this.lastFrame = null;
    for (const p of [...this.players]) if (!p.connected && !p.isHost) this.dropPlayer(p.id);
    this.broadcastRoom();
    this.persist();
  }

  override kick(playerId: string) {
    const p = this.players.find((x) => x.id === playerId);
    if (!p || p.isHost) return;
    if (this.status === 'playing' && this.game && !this.game.result && p.connected) return;
    if (p.conn) this.send(p.conn, { t: 'closed', reason: 'The host removed you from the room.' });
    setTimeout(() => p.conn?.close(), 200);
    this.dropPlayer(p.id);
    this.broadcastRoom();
    this.persist();
  }

  override leave() {
    if (this.closed) return;
    this.closed = true;
    for (const p of this.players) {
      if (p.conn) this.send(p.conn, { t: 'closed', reason: 'The host closed the room.' });
    }
    clearInterval(this.timer);
    for (const t of this.removalTimers.values()) clearTimeout(t);
    removeKey('session', KEYS.host);
    const peer = this.peer;
    // Give the goodbye messages a moment to flush.
    setTimeout(() => peer?.destroy(), 300);
    this.setConn('offline');
    this.removeAllListeners();
  }

  // ---------------------------------------------------------------------------
  // Peer handling
  // ---------------------------------------------------------------------------

  private openPeer(code: string, mode: 'fresh' | 'resume'): Promise<void> {
    return new Promise((resolve, reject) => {
      let attempts = 0;
      const attempt = (c: string) => {
        attempts++;
        const peer = createPeer(peerIdFor(c));
        const onOpen = () => {
          cleanup();
          this.peer = peer;
          this.code = c;
          this.bindPeer(peer);
          resolve();
        };
        const onError = (err: { type?: string }) => {
          cleanup();
          peer.destroy();
          const type = String(err?.type ?? 'unknown');
          if (type === 'unavailable-id') {
            if (mode === 'fresh' && attempts < 8) return attempt(randomCode());
            // After a reload the broker may still hold our old id for a few seconds.
            if (mode === 'resume' && attempts < 25) {
              setTimeout(() => attempt(c), 1200);
              return;
            }
          }
          reject(new Error(describePeerError(type)));
        };
        const cleanup = () => {
          peer.off('open', onOpen);
          peer.off('error', onError);
        };
        peer.on('open', onOpen);
        peer.on('error', onError);
      };
      attempt(code);
    });
  }

  private bindPeer(peer: Peer) {
    peer.on('connection', (conn) => this.onConnection(conn));
    peer.on('disconnected', () => {
      if (this.closed) return;
      // Lost the broker (not the players). Existing games keep working; reconnect so new joins work.
      setTimeout(() => {
        if (!this.closed && !peer.destroyed && peer.disconnected) peer.reconnect();
      }, 1500);
    });
    peer.on('error', (err) => {
      const type = String((err as { type?: string }).type ?? '');
      console.warn('[host] peer error', type, err);
      if (type === 'network' || type === 'server-error' || type === 'socket-error') {
        this.emit('notice', 'Lost contact with the matchmaking server. Players already here are fine.');
      }
    });
  }

  private onConnection(conn: DataConnection) {
    conn.on('data', (raw) => this.onMessage(conn, raw as ClientMsg));
    conn.on('close', () => this.onConnClosed(conn));
    conn.on('error', () => this.onConnClosed(conn));
  }

  private onMessage(conn: DataConnection, msg: ClientMsg) {
    if (!msg || typeof msg !== 'object' || this.closed) return;
    const pid = this.connOwner.get(conn);
    const player = pid ? this.players.find((p) => p.id === pid) : undefined;
    if (player) player.lastSeen = Date.now();
    switch (msg.t) {
      case 'hello':
        this.onHello(conn, msg);
        break;
      case 'ping':
        this.send(conn, { t: 'pong' });
        break;
      case 'action':
        if (player) this.handleAction(player.id, msg.action);
        break;
      case 'leave':
        if (player) this.onGuestLeft(player);
        break;
    }
  }

  private onHello(conn: DataConnection, msg: Extract<ClientMsg, { t: 'hello' }>) {
    if (msg.v !== PROTOCOL_VERSION) {
      this.reject(conn, 'The host is running a different version of the game. Both of you should refresh the page.');
      return;
    }
    const token = typeof msg.token === 'string' ? msg.token.slice(0, 64) : '';
    const name = cleanName(msg.name);
    let p = token ? this.players.find((x) => !x.isHost && x.token === token) : undefined;
    if (!p && this.status === 'playing') {
      // Let someone who lost their tab reclaim a disconnected seat by joining with the same name.
      p = this.players.find((x) => !x.isHost && !x.connected && x.name.toLowerCase() === name.toLowerCase());
      if (p) p.token = token;
    }
    if (!p) {
      if (this.status === 'playing') {
        this.reject(conn, 'This game has already started. Ask the host to return to the lobby.');
        return;
      }
      if (this.players.length >= MAX_PLAYERS) {
        this.reject(conn, 'This room is full (4 players).');
        return;
      }
      p = {
        id: 'p' + randomToken().slice(0, 10),
        name: this.uniqueName(name),
        token,
        color: this.freeColor(),
        isHost: false,
        connected: true,
        lastSeen: Date.now(),
        conn,
      };
      this.players.push(p);
    } else {
      if (p.conn && p.conn !== conn) {
        this.connOwner.delete(p.conn);
        try {
          p.conn.close();
        } catch {
          /* ignore */
        }
      }
      if (this.status === 'lobby' && name !== p.name) p.name = this.uniqueName(name, p.id);
      p.conn = conn;
      p.connected = true;
      p.lastSeen = Date.now();
      const t = this.removalTimers.get(p.id);
      if (t) clearTimeout(t);
      this.removalTimers.delete(p.id);
    }
    this.connOwner.set(conn, p.id);
    this.send(conn, { t: 'welcome', you: p.id, room: this.roomInfo() });
    if (this.game) {
      this.send(conn, { t: 'frames', frames: [{ view: viewFor(this.game, p.id), events: [], delay: 0 }], reset: true });
    }
    this.broadcastRoom();
    this.persist();
  }

  private reject(conn: DataConnection, reason: string) {
    this.send(conn, { t: 'reject', reason });
    setTimeout(() => conn.close(), 500);
  }

  private onConnClosed(conn: DataConnection) {
    const pid = this.connOwner.get(conn);
    this.connOwner.delete(conn);
    if (!pid || this.closed) return;
    const p = this.players.find((x) => x.id === pid);
    if (!p || p.conn !== conn) return;
    p.conn = null;
    p.connected = false;
    if (this.status === 'lobby') this.scheduleLobbyRemoval(p.id);
    this.broadcastRoom();
    this.persist();
  }

  private onGuestLeft(p: HostPlayer) {
    const conn = p.conn;
    if (conn) this.connOwner.delete(conn);
    p.conn = null;
    p.connected = false;
    if (this.status === 'lobby' || !this.game || this.game.result) this.dropPlayer(p.id);
    setTimeout(() => conn?.close(), 200);
    this.broadcastRoom();
    this.persist();
  }

  private scheduleLobbyRemoval(id: string) {
    const prev = this.removalTimers.get(id);
    if (prev) clearTimeout(prev);
    this.removalTimers.set(
      id,
      setTimeout(() => {
        this.removalTimers.delete(id);
        const p = this.players.find((x) => x.id === id);
        if (p && !p.connected && this.status === 'lobby') {
          this.dropPlayer(id);
          this.broadcastRoom();
          this.persist();
        }
      }, LOBBY_GRACE_MS),
    );
  }

  private dropPlayer(id: string) {
    this.players = this.players.filter((p) => p.id !== id);
    const t = this.removalTimers.get(id);
    if (t) clearTimeout(t);
    this.removalTimers.delete(id);
  }

  private startTimers() {
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      const now = Date.now();
      for (const p of this.players) {
        if (!p.isHost && p.conn && now - p.lastSeen > SILENCE_TIMEOUT_MS) {
          const c = p.conn;
          this.onConnClosed(c);
          try {
            c.close();
          } catch {
            /* ignore */
          }
        }
      }
    }, 5000);
  }

  // ---------------------------------------------------------------------------
  // Game
  // ---------------------------------------------------------------------------

  private handleAction(pid: string, action: Action) {
    if (this.status !== 'playing' || !this.game) return;
    const res = applyAction(this.game, pid, action);
    if (!res.ok) {
      if (pid === this.me) this.emit('notice', res.error);
      else {
        const p = this.players.find((x) => x.id === pid);
        if (p?.conn) this.send(p.conn, { t: 'error', message: res.error });
      }
      return;
    }
    this.game = res.state;
    this.broadcastFrames(res.frames, false);
    this.persist();
  }

  private broadcastFrames(frames: StateFrame[], reset: boolean) {
    for (const p of this.players) {
      const vf: ViewFrame[] = frames.map((f) => ({
        view: viewFor(f.state, p.id),
        events: f.events,
        delay: f.delay,
      }));
      if (p.isHost) {
        this.lastFrame = vf[vf.length - 1] ?? null;
        this.emit('frames', vf, reset);
      } else if (p.conn && p.connected) {
        this.send(p.conn, { t: 'frames', frames: vf, reset });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Room
  // ---------------------------------------------------------------------------

  private addLocalPlayer(name: string) {
    const id = 'p' + randomToken().slice(0, 10);
    this.me = id;
    this.players.push({
      id,
      name: cleanName(name),
      token: randomToken(),
      color: 0,
      isHost: true,
      connected: true,
      lastSeen: Date.now(),
      conn: null,
    });
  }

  private roomInfo(): RoomInfo {
    return {
      code: this.code,
      hostId: this.me,
      status: this.status,
      offline: this.offline,
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        connected: p.connected,
        isHost: p.isHost,
      })),
    };
  }

  private broadcastRoom() {
    const room = this.roomInfo();
    this.room = room;
    for (const p of this.players) {
      if (!p.isHost && p.conn && p.connected) this.send(p.conn, { t: 'room', room });
    }
    this.emit('room', room);
  }

  private send(conn: DataConnection, msg: HostMsg) {
    try {
      if (conn.open) void conn.send(msg);
    } catch (err) {
      console.warn('[host] send failed', err);
    }
  }

  private uniqueName(name: string, selfId?: string): string {
    const taken = new Set(this.players.filter((p) => p.id !== selfId).map((p) => p.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; i < 10; i++) {
      const candidate = `${name.slice(0, 13)} ${i}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
    return name;
  }

  private freeColor(): number {
    for (let c = 0; c < MAX_PLAYERS; c++) if (!this.players.some((p) => p.color === c)) return c;
    return 0;
  }

  private persist() {
    if (this.closed) return;
    const saved: SavedHost = {
      v: 1,
      code: this.code,
      offline: this.offline,
      me: this.me,
      status: this.status,
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        token: p.token,
        color: p.color,
        isHost: p.isHost,
      })),
      game: this.game,
      savedAt: Date.now(),
    };
    writeJson('session', KEYS.host, saved);
  }
}
