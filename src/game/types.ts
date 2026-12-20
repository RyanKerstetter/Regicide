import type { CardId, Suit } from './cards';

export type Phase =
  | 'play' // step 1: current player plays a card / combo or yields
  | 'resolving' // transient, only seen in intermediate animation frames
  | 'discard' // step 4: current player must discard to absorb damage
  | 'jester' // a jester was played; its player chooses who goes next
  | 'won'
  | 'lost';

export interface PlayerState {
  id: string;
  name: string;
  hand: CardId[];
}

export interface EnemyState {
  card: CardId;
  damage: number;
  /** A jester has been played against this enemy: its immunity is cancelled. */
  jester: boolean;
}

export interface PlayRecord {
  playerId: string;
  cards: CardId[];
  attack: number;
  damage: number;
  /** Suit powers that activated for this play. */
  active: Suit[];
  /** Suit whose power was blocked by the enemy's immunity, if any. */
  blocked: Suit | null;
}

export interface GameResult {
  outcome: 'won' | 'lost';
  reason: string;
  defeated: number;
  /** Solo only: gold = no jesters used, silver = one, bronze = two. */
  tier?: 'gold' | 'silver' | 'bronze';
}

export interface GameState {
  version: 1;
  rngState: number;
  players: PlayerState[];
  maxHand: number;
  /** index 0 is the top of the tavern deck */
  tavern: CardId[];
  /** Royals still waiting in the castle; index 0 is next. */
  castle: CardId[];
  enemy: EnemyState | null;
  /** Cards played against the current enemy. */
  played: PlayRecord[];
  /** Last element is the top of the discard pile. */
  discard: CardId[];
  /** Enemies defeated so far, in order. */
  defeated: CardId[];
  current: number;
  phase: Phase;
  pendingDamage: number;
  /** Number of consecutive yields (reset whenever a card is played). */
  yieldStreak: number;
  solo: { jestersLeft: number } | null;
  turn: number;
  result: GameResult | null;
}

export type Action =
  | { type: 'play'; cards: CardId[] }
  | { type: 'yield' }
  | { type: 'discard'; cards: CardId[] }
  | { type: 'chooseNext'; playerId: string }
  | { type: 'soloJester' };

export type GameEvent =
  | { k: 'start'; players: number }
  | { k: 'deal'; counts: Record<string, number> }
  | { k: 'reveal'; card: CardId }
  | { k: 'turn'; p: string; again?: boolean }
  | { k: 'play'; p: string; cards: CardId[]; attack: number; blocked: Suit | null }
  | { k: 'heal'; n: number; requested: number }
  | { k: 'draw'; counts: Record<string, number>; total: number; requested: number }
  | { k: 'shield'; amount: number; total: number }
  | { k: 'damage'; amount: number; doubled: boolean; total: number; hp: number }
  | { k: 'defeat'; card: CardId; exact: boolean; p: string }
  | { k: 'yield'; p: string }
  | { k: 'attack'; p: string; amount: number; raw: number }
  | { k: 'discard'; p: string; cards: CardId[]; total: number }
  | { k: 'jester'; p: string; enemy: CardId }
  | { k: 'choose'; p: string; next: string }
  | { k: 'soloJester'; p: string; discarded: number; drawn: number; left: number }
  | { k: 'won'; tier?: 'gold' | 'silver' | 'bronze' }
  | { k: 'lost'; reason: string };

/** A snapshot of the full game state after some events, with a suggested pause. */
export interface StateFrame {
  state: GameState;
  events: GameEvent[];
  delay: number;
}

export interface EnemyView {
  card: CardId;
  hp: number;
  attack: number;
  damage: number;
  shield: number;
  immune: Suit | null;
  jester: boolean;
}

export interface SeatView {
  id: string;
  name: string;
  handCount: number;
}

/** What one player is allowed to see. */
export interface GameView {
  you: string | null;
  phase: Phase;
  current: string;
  players: SeatView[];
  hand: CardId[];
  maxHand: number;
  tavernCount: number;
  castleCount: number;
  enemy: EnemyView | null;
  played: PlayRecord[];
  discard: CardId[];
  defeated: CardId[];
  pendingDamage: number;
  canYield: boolean;
  solo: { jestersLeft: number } | null;
  turn: number;
  result: GameResult | null;
}

export interface ViewFrame {
  view: GameView;
  events: GameEvent[];
  delay: number;
}
