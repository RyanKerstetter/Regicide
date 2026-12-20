import { Peer, type PeerOptions } from 'peerjs';

/**
 * Room codes are 4 consonants: easy to read aloud and type, and unlikely to spell words.
 * The host registers the PeerJS id `${PEER_PREFIX}${code}` so guests can find it.
 */
const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE_LENGTH = 4;
const PEER_PREFIX = 'overthrow-cardgame-v1-';

export function randomCode(): string {
  const buf = new Uint32Array(CODE_LENGTH);
  crypto.getRandomValues(buf);
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[buf[i] % CODE_ALPHABET.length];
  return out;
}

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE_LENGTH);
}

export function isValidCode(code: string): boolean {
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c));
}

export function peerIdFor(code: string): string {
  return PEER_PREFIX + code;
}

export function randomToken(): string {
  const buf = new Uint8Array(16);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * PeerJS options. By default the free public PeerJS cloud broker is used for matchmaking
 * (gameplay traffic goes peer-to-peer over WebRTC). You can point the game at your own
 * PeerServer and STUN/TURN servers with Vite env variables, see README.
 */
export function peerOptions(): PeerOptions {
  const env = import.meta.env;
  const opts: PeerOptions = { debug: 1 };
  if (env.VITE_PEER_HOST) {
    opts.host = env.VITE_PEER_HOST;
    if (env.VITE_PEER_PORT) opts.port = Number(env.VITE_PEER_PORT);
    if (env.VITE_PEER_PATH) opts.path = env.VITE_PEER_PATH;
    if (env.VITE_PEER_KEY) opts.key = env.VITE_PEER_KEY;
    opts.secure = env.VITE_PEER_SECURE ? env.VITE_PEER_SECURE === 'true' : location.protocol === 'https:';
  }
  if (env.VITE_ICE_SERVERS) {
    try {
      opts.config = { iceServers: JSON.parse(env.VITE_ICE_SERVERS) as RTCIceServer[] };
    } catch {
      console.warn('VITE_ICE_SERVERS is not valid JSON; using PeerJS defaults');
    }
  }
  return opts;
}

export function createPeer(id?: string): Peer {
  return id ? new Peer(id, peerOptions()) : new Peer(peerOptions());
}

/** Human readable text for PeerJS error types. */
export function describePeerError(type: string): string {
  switch (type) {
    case 'peer-unavailable':
      return 'That room could not be found. Check the code, or ask the host to keep their tab open.';
    case 'unavailable-id':
      return 'That room code is already in use.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Could not reach the matchmaking server. Check your internet connection and try again.';
    case 'browser-incompatible':
      return 'This browser does not support WebRTC, which online play needs.';
    case 'webrtc':
      return 'A direct connection to the other player could not be established.';
    default:
      return `Connection problem (${type}).`;
  }
}
