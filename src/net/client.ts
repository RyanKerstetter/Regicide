import type { DataConnection, Peer } from 'peerjs';
import type { Action } from '../game/types';
import { PROTOCOL_VERSION, type ClientMsg, type HostMsg } from './protocol';
import { createPeer, describePeerError, peerIdFor, randomToken } from './peer';
import { Session } from './session';
import { KEYS, readJson, removeKey, writeJson } from './storage';

interface SavedClient {
  code: string;
  token: string;
  name: string;
}

const PING_MS = 5000;
const HOST_SILENCE_MS = 30_000;
const MAX_RECONNECT_ATTEMPTS = 40;

export class ClientSession extends Session {
  readonly isHost = false;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private readonly token: string;
  private readonly name: string;
  private everWelcomed = false;
  private attempts = 0;
  private closed = false;
  private lastHeard = 0;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private openTimer: ReturnType<typeof setTimeout> | undefined;
  private pending: { resolve: () => void; reject: (e: Error) => void } | null = null;

  private constructor(code: string, name: string, token: string) {
    super();
    this.code = code;
    this.name = name;
    this.token = token;
  }

  static saved(): SavedClient | null {
    return readJson<SavedClient>('session', KEYS.client);
  }

  /** Join a room. Resolves once the host has welcomed us. */
  static join(code: string, name: string): Promise<ClientSession> {
    const saved = ClientSession.saved();
    const token = saved && saved.code === code ? saved.token : randomToken();
    const s = new ClientSession(code, name, token);
    return new Promise((resolve, reject) => {
      s.pending = { resolve: () => resolve(s), reject };
      s.connect();
    });
  }

  override act(action: Action) {
    this.send({ t: 'action', action });
  }

  override leave() {
    if (this.closed) return;
    this.send({ t: 'leave' });
    removeKey('session', KEYS.client);
    this.shutdown();
  }

  // ---------------------------------------------------------------------------

  private shutdown() {
    this.closed = true;
    clearInterval(this.pingTimer);
    clearTimeout(this.retryTimer);
    clearTimeout(this.openTimer);
    const peer = this.peer;
    setTimeout(() => peer?.destroy(), 300);
    this.setConn('offline');
    this.removeAllListeners();
  }

  private end(reason: string) {
    if (this.closed) return;
    removeKey('session', KEYS.client);
    if (this.pending) {
      this.pending.reject(new Error(reason));
      this.pending = null;
    } else {
      this.emit('ended', reason);
    }
    this.shutdown();
  }

  private ensurePeer(): Promise<Peer> {
    const existing = this.peer;
    if (existing && !existing.destroyed) {
      if (existing.open) return Promise.resolve(existing);
      if (existing.disconnected) existing.reconnect();
    }
    if (!existing || existing.destroyed) this.peer = this.makePeer();
    const peer = this.peer!;
    if (peer.open) return Promise.resolve(peer);
    return new Promise((resolve, reject) => {
      const onOpen = () => {
        cleanup();
        resolve(peer);
      };
      const onError = (err: { type?: string }) => {
        cleanup();
        reject(new Error(describePeerError(String(err?.type ?? 'unknown'))));
      };
      const cleanup = () => {
        peer.off('open', onOpen);
        peer.off('error', onError);
      };
      peer.on('open', onOpen);
      peer.on('error', onError);
    });
  }

  private makePeer(): Peer {
    const peer = createPeer();
    peer.on('error', (err) => {
      const type = String((err as { type?: string }).type ?? '');
      if (type === 'peer-unavailable') {
        // The host is not registered (wrong code, or the host is reloading).
        clearTimeout(this.openTimer);
        this.conn = null;
        this.retryOrFail(describePeerError(type), !this.everWelcomed);
      } else if (type === 'network' || type === 'server-error' || type === 'socket-error') {
        if (!this.everWelcomed && this.attempts >= 3) this.end(describePeerError(type));
      }
    });
    peer.on('disconnected', () => {
      if (!this.closed && !peer.destroyed) setTimeout(() => !peer.destroyed && peer.reconnect(), 1500);
    });
    return peer;
  }

  private async connect() {
    if (this.closed) return;
    this.attempts++;
    this.setConn(this.everWelcomed ? 'reconnecting' : 'connecting');
    let peer: Peer;
    try {
      peer = await this.ensurePeer();
    } catch (err) {
      this.retryOrFail((err as Error).message, false);
      return;
    }
    if (this.closed) return;
    const conn = peer.connect(peerIdFor(this.code), { reliable: true, serialization: 'json' });
    this.conn = conn;
    clearTimeout(this.openTimer);
    this.openTimer = setTimeout(() => {
      if (this.conn === conn && !conn.open) {
        conn.close();
        this.conn = null;
        this.retryOrFail('Timed out connecting to the host.', false);
      }
    }, 15_000);
    conn.on('open', () => {
      clearTimeout(this.openTimer);
      this.lastHeard = Date.now();
      this.send({ t: 'hello', v: PROTOCOL_VERSION, name: this.name, token: this.token });
    });
    conn.on('data', (raw) => {
      if (this.conn === conn) this.onMessage(raw as HostMsg);
    });
    const onGone = () => {
      if (this.conn !== conn || this.closed) return;
      this.conn = null;
      clearTimeout(this.openTimer);
      this.retryOrFail('Lost connection to the host.', false);
    };
    conn.on('close', onGone);
    conn.on('error', onGone);
  }

  /** Retry with backoff. Before the first welcome we give up quickly when the room is missing. */
  private retryOrFail(reason: string, roomMissing: boolean) {
    if (this.closed) return;
    if (!this.everWelcomed && (roomMissing || this.attempts >= 3)) {
      this.end(reason);
      return;
    }
    if (this.attempts >= MAX_RECONNECT_ATTEMPTS) {
      this.end('Lost connection to the host.');
      return;
    }
    this.setConn('reconnecting');
    clearTimeout(this.retryTimer);
    const delay = Math.min(1000 + this.attempts * 700, 5000);
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }

  private onMessage(msg: HostMsg) {
    if (!msg || typeof msg !== 'object') return;
    this.lastHeard = Date.now();
    switch (msg.t) {
      case 'welcome': {
        this.me = msg.you;
        this.room = msg.room;
        this.everWelcomed = true;
        this.attempts = 0;
        writeJson('session', KEYS.client, { code: this.code, token: this.token, name: this.name } satisfies SavedClient);
        this.setConn('online');
        this.startPing();
        if (this.pending) {
          this.pending.resolve();
          this.pending = null;
        }
        this.emit('room', msg.room);
        break;
      }
      case 'room':
        this.room = msg.room;
        this.emit('room', msg.room);
        break;
      case 'frames':
        if (msg.frames.length) this.lastFrame = msg.frames[msg.frames.length - 1];
        this.emit('frames', msg.frames, msg.reset);
        break;
      case 'reject':
      case 'closed':
        this.end(msg.reason);
        break;
      case 'error':
        this.emit('notice', msg.message);
        break;
      case 'pong':
        break;
    }
  }

  private startPing() {
    clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (this.closed) return;
      const conn = this.conn;
      if (!conn) return;
      if (Date.now() - this.lastHeard > HOST_SILENCE_MS) {
        this.conn = null;
        try {
          conn.close();
        } catch {
          /* ignore */
        }
        this.retryOrFail('The host stopped responding.', false);
        return;
      }
      this.send({ t: 'ping' });
    }, PING_MS);
  }

  private send(msg: ClientMsg) {
    const conn = this.conn;
    if (!conn || !conn.open) return;
    try {
      void conn.send(msg);
    } catch (err) {
      console.warn('[client] send failed', err);
    }
  }
}
