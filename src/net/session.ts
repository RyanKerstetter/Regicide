import type { Action, ViewFrame } from '../game/types';
import { Emitter } from './emitter';
import type { RoomInfo } from './protocol';

export type ConnState = 'connecting' | 'online' | 'reconnecting' | 'offline';

export type SessionEvents = {
  room: [RoomInfo];
  frames: [ViewFrame[], boolean];
  conn: [ConnState];
  /** Short, transient message for a toast (e.g. a rejected move). */
  notice: [string];
  /** The session is over (kicked, room closed, host gone...). */
  ended: [string];
};

/** What the UI talks to, whether this browser is the host or a guest. */
export abstract class Session extends Emitter<SessionEvents> {
  abstract readonly isHost: boolean;
  me = '';
  code = '';
  room: RoomInfo | null = null;
  lastFrame: ViewFrame | null = null;
  connState: ConnState = 'connecting';

  abstract act(action: Action): void;
  abstract leave(): void;

  // Host-only controls; guests ignore them.
  start(): void {}
  backToLobby(): void {}
  kick(_playerId: string): void {}

  protected setConn(s: ConnState) {
    if (this.connState === s) return;
    this.connState = s;
    this.emit('conn', s);
  }

  inviteUrl(): string {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('room', this.code);
    return url.toString();
  }
}
