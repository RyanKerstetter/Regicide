import type { Action, ViewFrame } from '../game/types';

export const PROTOCOL_VERSION = 1;

export type RoomStatus = 'lobby' | 'playing';

export interface RoomPlayer {
  id: string;
  name: string;
  /** Seat colour index (0-3). */
  color: number;
  connected: boolean;
  isHost: boolean;
}

export interface RoomInfo {
  code: string;
  hostId: string;
  status: RoomStatus;
  players: RoomPlayer[];
  /** True for a local, offline solo game (no lobby, no networking). */
  offline: boolean;
}

/** Messages a guest sends to the host. */
export type ClientMsg =
  | { t: 'hello'; v: number; name: string; token: string }
  | { t: 'action'; action: Action }
  | { t: 'leave' }
  | { t: 'ping' };

/** Messages the host sends to a guest. */
export type HostMsg =
  | { t: 'welcome'; you: string; room: RoomInfo }
  | { t: 'room'; room: RoomInfo }
  | { t: 'frames'; frames: ViewFrame[]; reset: boolean }
  | { t: 'reject'; reason: string }
  | { t: 'error'; message: string }
  | { t: 'closed'; reason: string }
  | { t: 'pong' };

export const MAX_NAME_LENGTH = 16;

export function cleanName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw : '';
  // eslint-disable-next-line no-control-regex
  const cleaned = s.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, MAX_NAME_LENGTH) || 'Player';
}
