import {
  card,
  cardName,
  cardsValue,
  enemyStats,
  isValidCardId,
  numberCards,
  royalCards,
  type CardId,
  type Suit,
} from './cards';
import { Rng } from './rng';
import type {
  Action,
  EnemyView,
  GameEvent,
  GameState,
  GameView,
  PlayerState,
  PlayRecord,
  StateFrame,
} from './types';

export const MIN_PLAYERS = 1;
export const MAX_PLAYERS = 4;

/** Max hand size and number of jesters shuffled into the tavern, by player count. */
export const SETUP: Record<number, { hand: number; jesters: number }> = {
  1: { hand: 8, jesters: 0 },
  2: { hand: 7, jesters: 0 },
  3: { hand: 6, jesters: 1 },
  4: { hand: 5, jesters: 2 },
};

export const SOLO_JESTERS = 2;

/** Order in which suit powers resolve (hearts must resolve before diamonds). */
const SUIT_ORDER: Suit[] = ['H', 'D', 'S', 'C'];

// ---------------------------------------------------------------------------
// Play validation
// ---------------------------------------------------------------------------

export type PlayCheck = { ok: true } | { ok: false; reason: string };

/**
 * Valid plays:
 *  - any single card (including a captured royal or a jester)
 *  - an Ace paired with exactly one other non-joker card
 *  - a combo of 2–4 number cards of the same rank (2–10) whose total is 10 or less
 */
export function validatePlay(cards: readonly CardId[]): PlayCheck {
  if (cards.length === 0) return { ok: false, reason: 'Select a card to play.' };
  if (new Set(cards).size !== cards.length) return { ok: false, reason: 'Duplicate cards.' };
  const infos = cards.map(card);
  if (infos.some((c) => c.isJester)) {
    return cards.length === 1 ? { ok: true } : { ok: false, reason: 'The Joker must be played alone.' };
  }
  if (cards.length === 1) return { ok: true };

  const aces = infos.filter((c) => c.isAce).length;
  if (cards.length === 2 && aces >= 1) return { ok: true };
  if (aces > 0) {
    return { ok: false, reason: 'An Ace pairs with exactly one other card.' };
  }

  const rank = infos[0].rank;
  if (infos.some((c) => c.rank !== rank)) {
    return { ok: false, reason: 'Combos must be cards of the same rank.' };
  }
  if (infos[0].isRoyal) return { ok: false, reason: 'Royals cannot be combined.' };
  if (cards.length > 4) return { ok: false, reason: 'Combos are at most 4 cards.' };
  const total = cardsValue(cards);
  if (total > 10) return { ok: false, reason: `Combos must total 10 or less (this is ${total}).` };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Derived values
// ---------------------------------------------------------------------------

export function immunityOf(state: Pick<GameState, 'enemy'>): Suit | null {
  const e = state.enemy;
  if (!e || e.jester) return null;
  return card(e.card).suit;
}

/** Total spade shield against the current enemy. Spades played before a Jester count once it is played. */
export function shieldOf(state: Pick<GameState, 'enemy' | 'played'>): number {
  if (!state.enemy) return 0;
  if (immunityOf(state) === 'S') return 0;
  let total = 0;
  for (const p of state.played) {
    if (p.cards.some((c) => card(c).suit === 'S')) total += p.attack;
  }
  return total;
}

export function canYield(state: Pick<GameState, 'players' | 'yieldStreak'>): boolean {
  const n = state.players.length;
  if (n <= 1) return false; // you cannot yield in solo play
  return state.yieldStreak < n - 1;
}

export function enemyView(state: GameState): EnemyView | null {
  const e = state.enemy;
  if (!e) return null;
  const stats = enemyStats(e.card);
  return {
    card: e.card,
    hp: stats.hp,
    attack: stats.attack,
    damage: e.damage,
    shield: shieldOf(state),
    immune: immunityOf(state),
    jester: e.jester,
  };
}

// ---------------------------------------------------------------------------
// Frame recorder: snapshots the state after each sub-step for client animation
// ---------------------------------------------------------------------------

class Recorder {
  frames: StateFrame[] = [];
  constructor(private state: GameState) {}
  push(events: GameEvent[], delay: number) {
    this.frames.push({ state: clone(this.state), events, delay });
  }
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export function createGame(
  players: { id: string; name: string }[],
  seed: number,
  firstPlayer?: number,
): { state: GameState; frames: StateFrame[] } {
  const n = players.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error(`Need 1-4 players, got ${n}`);
  const rng = new Rng(seed);
  const setup = SETUP[n];

  // Castle: Jacks on top, then Queens, then Kings; each group shuffled separately.
  const castle = [
    ...rng.shuffle(royalCards('J')),
    ...rng.shuffle(royalCards('Q')),
    ...rng.shuffle(royalCards('K')),
  ];
  const tavern = numberCards();
  for (let i = 1; i <= setup.jesters; i++) tavern.push(`X${i}`);
  rng.shuffle(tavern);

  const state: GameState = {
    version: 1,
    rngState: 0,
    players: players.map((p) => ({ id: p.id, name: p.name, hand: [] })),
    maxHand: setup.hand,
    tavern,
    castle,
    enemy: null,
    played: [],
    discard: [],
    defeated: [],
    current: firstPlayer ?? rng.int(n),
    phase: 'resolving',
    pendingDamage: 0,
    yieldStreak: 0,
    solo: n === 1 ? { jestersLeft: SOLO_JESTERS } : null,
    turn: 1,
    result: null,
  };
  const rec = new Recorder(state);
  rec.push([{ k: 'start', players: n }], 350);

  const first = state.castle.shift()!;
  state.enemy = { card: first, damage: 0, jester: false };
  rec.push([{ k: 'reveal', card: first }], 650);

  // Deal one at a time, round robin, up to the max hand size.
  const counts: Record<string, number> = {};
  let dealt = true;
  while (dealt && state.tavern.length > 0) {
    dealt = false;
    for (const p of state.players) {
      if (p.hand.length < state.maxHand && state.tavern.length > 0) {
        p.hand.push(state.tavern.shift()!);
        counts[p.id] = (counts[p.id] ?? 0) + 1;
        dealt = true;
      }
    }
  }
  rec.push([{ k: 'deal', counts }], 900);

  beginTurn(state, rec, state.current);
  state.rngState = rng.state;
  for (const f of rec.frames) f.state.rngState = rng.state;
  return { state, frames: rec.frames };
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type ActionResult =
  | { ok: true; state: GameState; frames: StateFrame[] }
  | { ok: false; error: string };

const fail = (error: string): ActionResult => ({ ok: false, error });

export function applyAction(prev: GameState, playerId: string, action: Action): ActionResult {
  if (prev.result) return fail('The game is over.');
  const pIdx = prev.players.findIndex((p) => p.id === playerId);
  if (pIdx < 0) return fail('You are not seated in this game.');
  if (!action || typeof action !== 'object') return fail('Bad action.');

  const state = clone(prev);
  const rng = new Rng(state.rngState);
  const rec = new Recorder(state);
  const isCurrent = pIdx === state.current;
  const player = state.players[pIdx];

  let error: string | null = null;
  switch (action.type) {
    case 'play':
      if (!isCurrent || state.phase !== 'play') return fail('It is not your turn to play.');
      error = doPlay(state, rng, rec, player, action.cards);
      break;
    case 'yield':
      if (!isCurrent || state.phase !== 'play') return fail('It is not your turn.');
      if (!canYield(state)) {
        return fail(
          state.players.length === 1
            ? 'You cannot pass in a solo game.'
            : 'You cannot pass: every other player passed on their last turn.',
        );
      }
      state.yieldStreak++;
      state.phase = 'resolving';
      rec.push([{ k: 'yield', p: player.id }], 550);
      enemyAttacks(state, rec);
      break;
    case 'discard':
      if (!isCurrent || state.phase !== 'discard') return fail('You do not need to discard now.');
      error = doDiscard(state, rec, player, action.cards);
      break;
    case 'chooseNext': {
      if (!isCurrent || state.phase !== 'jester') return fail('You cannot choose the next player now.');
      const next = state.players.findIndex((p) => p.id === action.playerId);
      if (next < 0) return fail('Unknown player.');
      rec.push([{ k: 'choose', p: player.id, next: action.playerId }], 300);
      beginTurn(state, rec, next);
      break;
    }
    case 'soloJester':
      error = doSoloJester(state, rec, player, isCurrent);
      break;
    default:
      return fail('Unknown action.');
  }
  if (error) return fail(error);
  state.rngState = rng.state;
  for (const f of rec.frames) f.state.rngState = rng.state;
  return { ok: true, state, frames: rec.frames };
}

function ownsAll(player: PlayerState, cards: unknown): cards is CardId[] {
  if (!Array.isArray(cards) || cards.length === 0) return false;
  if (new Set(cards).size !== cards.length) return false;
  return cards.every((c) => isValidCardId(c) && player.hand.includes(c));
}

function removeFromHand(player: PlayerState, cards: readonly CardId[]) {
  player.hand = player.hand.filter((c) => !cards.includes(c));
}

function doPlay(state: GameState, rng: Rng, rec: Recorder, player: PlayerState, cards: CardId[]): string | null {
  if (!ownsAll(player, cards)) return 'You do not hold those cards.';
  const check = validatePlay(cards);
  if (!check.ok) return check.reason;
  const enemy = state.enemy;
  if (!enemy) return 'There is no enemy to attack.';

  removeFromHand(player, cards);
  state.yieldStreak = 0;
  state.phase = 'resolving';

  if (card(cards[0]).isJester) {
    enemy.jester = true;
    state.played.push({ playerId: player.id, cards, attack: 0, damage: 0, active: [], blocked: null });
    state.phase = 'jester';
    rec.push([{ k: 'jester', p: player.id, enemy: enemy.card }], 900);
    return null;
  }

  const attack = cardsValue(cards);
  const suits = SUIT_ORDER.filter((s) => cards.some((c) => card(c).suit === s));
  const immune = immunityOf(state);
  const active = suits.filter((s) => s !== immune);
  const blocked = immune && suits.includes(immune) ? immune : null;
  const record: PlayRecord = { playerId: player.id, cards, attack, damage: 0, active, blocked };
  state.played.push(record);
  rec.push([{ k: 'play', p: player.id, cards, attack, blocked }], 650);

  if (active.includes('H')) {
    const n = heal(state, rng, attack);
    rec.push([{ k: 'heal', n, requested: attack }], n > 0 ? 750 : 450);
  }
  if (active.includes('D')) {
    const counts = drawAround(state, attack);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    rec.push([{ k: 'draw', counts, total, requested: attack }], total > 0 ? 750 : 450);
  }
  if (active.includes('S')) {
    rec.push([{ k: 'shield', amount: attack, total: shieldOf(state) }], 500);
  }

  const doubled = active.includes('C');
  const damage = doubled ? attack * 2 : attack;
  record.damage = damage;
  enemy.damage += damage;
  const { hp } = enemyStats(enemy.card);
  rec.push([{ k: 'damage', amount: damage, doubled, total: enemy.damage, hp }], 700);

  if (enemy.damage >= hp) {
    defeatEnemy(state, rec, player, enemy.damage === hp);
  } else {
    enemyAttacks(state, rec);
  }
  return null;
}

/** Hearts: shuffle the discard pile and move up to n cards to the bottom of the tavern. */
function heal(state: GameState, rng: Rng, n: number): number {
  rng.shuffle(state.discard);
  const k = Math.min(n, state.discard.length);
  const moved = state.discard.splice(0, k);
  state.tavern.push(...moved);
  return k;
}

/** Diamonds: starting with the current player, draw one card each in turn, skipping full hands. */
function drawAround(state: GameState, n: number): Record<string, number> {
  const counts: Record<string, number> = {};
  const N = state.players.length;
  let drawn = 0;
  let idle = 0;
  let i = state.current;
  while (drawn < n && state.tavern.length > 0 && idle < N) {
    const p = state.players[i];
    if (p.hand.length < state.maxHand) {
      p.hand.push(state.tavern.shift()!);
      counts[p.id] = (counts[p.id] ?? 0) + 1;
      drawn++;
      idle = 0;
    } else {
      idle++;
    }
    i = (i + 1) % N;
  }
  return counts;
}

function defeatEnemy(state: GameState, rec: Recorder, player: PlayerState, exact: boolean) {
  const enemy = state.enemy!;
  if (exact) state.tavern.unshift(enemy.card);
  else state.discard.push(enemy.card);
  for (const p of state.played) state.discard.push(...p.cards);
  state.played = [];
  state.defeated.push(enemy.card);
  state.enemy = null;
  state.yieldStreak = 0;
  rec.push([{ k: 'defeat', card: enemy.card, exact, p: player.id }], 1100);

  if (state.castle.length === 0) {
    win(state, rec);
    return;
  }
  const next = state.castle.shift()!;
  state.enemy = { card: next, damage: 0, jester: false };
  rec.push([{ k: 'reveal', card: next }], 750);
  // The player who defeated the enemy starts a fresh turn against the next one.
  beginTurn(state, rec, state.current, true);
}

/** Step 4: the enemy attacks the current player. */
function enemyAttacks(state: GameState, rec: Recorder) {
  const enemy = state.enemy!;
  const raw = enemyStats(enemy.card).attack;
  const amount = Math.max(0, raw - shieldOf(state));
  const p = state.players[state.current];
  if (amount === 0) {
    rec.push([{ k: 'attack', p: p.id, amount: 0, raw }], 650);
    beginTurn(state, rec, (state.current + 1) % state.players.length);
    return;
  }
  state.pendingDamage = amount;
  state.phase = 'discard';
  const handValue = cardsValue(p.hand);
  const jesterLeft = !!state.solo && state.solo.jestersLeft > 0;
  if (handValue < amount && !jesterLeft) {
    rec.push([{ k: 'attack', p: p.id, amount, raw }], 800);
    lose(state, rec, `${p.name} could not survive ${amount} damage (hand worth ${handValue}).`);
    return;
  }
  rec.push([{ k: 'attack', p: p.id, amount, raw }], 500);
}

function doDiscard(state: GameState, rec: Recorder, player: PlayerState, cards: CardId[]): string | null {
  if (!ownsAll(player, cards)) return 'You do not hold those cards.';
  const total = cardsValue(cards);
  if (total < state.pendingDamage) {
    return `Those cards are worth ${total}; you need at least ${state.pendingDamage}.`;
  }
  removeFromHand(player, cards);
  state.discard.push(...cards);
  state.pendingDamage = 0;
  state.phase = 'resolving';
  rec.push([{ k: 'discard', p: player.id, cards, total }], 650);
  beginTurn(state, rec, (state.current + 1) % state.players.length);
  return null;
}

function doSoloJester(state: GameState, rec: Recorder, player: PlayerState, isCurrent: boolean): string | null {
  if (!state.solo) return 'Joker powers are only used in solo games.';
  if (state.solo.jestersLeft <= 0) return 'You have no Jokers left.';
  if (!isCurrent || (state.phase !== 'play' && state.phase !== 'discard')) {
    return 'You can only use a Joker at the start of your turn or before taking damage.';
  }
  const discarded = player.hand.splice(0);
  state.discard.push(...discarded);
  let drawn = 0;
  while (player.hand.length < state.maxHand && state.tavern.length > 0) {
    player.hand.push(state.tavern.shift()!);
    drawn++;
  }
  state.solo.jestersLeft--;
  rec.push(
    [{ k: 'soloJester', p: player.id, discarded: discarded.length, drawn, left: state.solo.jestersLeft }],
    900,
  );
  if (state.phase === 'discard') {
    const value = cardsValue(player.hand);
    if (value < state.pendingDamage && state.solo.jestersLeft === 0) {
      lose(state, rec, `${player.name} could not survive ${state.pendingDamage} damage (hand worth ${value}).`);
    }
  } else if (player.hand.length === 0 && state.solo.jestersLeft === 0) {
    lose(state, rec, `${player.name} has no cards left to play.`);
  }
  return null;
}

function beginTurn(state: GameState, rec: Recorder, idx: number, again = false) {
  state.current = idx;
  state.phase = 'play';
  state.pendingDamage = 0;
  state.turn++;
  const p = state.players[idx];
  rec.push([{ k: 'turn', p: p.id, again }], 250);
  const canAct =
    p.hand.length > 0 || canYield(state) || (!!state.solo && state.solo.jestersLeft > 0);
  if (!canAct) lose(state, rec, `${p.name} has no cards to play and cannot pass.`);
}

function lose(state: GameState, rec: Recorder, reason: string) {
  state.phase = 'lost';
  state.result = { outcome: 'lost', reason, defeated: state.defeated.length };
  rec.push([{ k: 'lost', reason }], 400);
}

function win(state: GameState, rec: Recorder) {
  state.phase = 'won';
  let tier: 'gold' | 'silver' | 'bronze' | undefined;
  if (state.solo) {
    const used = SOLO_JESTERS - state.solo.jestersLeft;
    tier = used === 0 ? 'gold' : used === 1 ? 'silver' : 'bronze';
  }
  state.result = {
    outcome: 'won',
    reason: 'Every royal in the castle has been overthrown.',
    defeated: state.defeated.length,
    tier,
  };
  rec.push([{ k: 'won', tier }], 400);
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

export function viewFor(state: GameState, playerId: string | null): GameView {
  const me = state.players.find((p) => p.id === playerId) ?? null;
  return {
    you: me ? me.id : null,
    phase: state.phase,
    current: state.players[state.current].id,
    players: state.players.map((p) => ({ id: p.id, name: p.name, handCount: p.hand.length })),
    hand: me ? [...me.hand] : [],
    maxHand: state.maxHand,
    tavernCount: state.tavern.length,
    castleCount: state.castle.length,
    enemy: enemyView(state),
    played: state.played.map((p) => ({ ...p, cards: [...p.cards], active: [...p.active] })),
    discard: [...state.discard],
    defeated: [...state.defeated],
    pendingDamage: state.pendingDamage,
    canYield: canYield(state),
    solo: state.solo ? { ...state.solo } : null,
    turn: state.turn,
    result: state.result ? { ...state.result } : null,
  };
}

// ---------------------------------------------------------------------------
// Client-side preview of a play (for UI hints)
// ---------------------------------------------------------------------------

export interface PlayPreview {
  valid: boolean;
  reason?: string;
  jester: boolean;
  attack: number;
  damage: number;
  active: Suit[];
  blocked: Suit | null;
  heal: number;
  draw: number;
  shieldGain: number;
  lethal: boolean;
  exact: boolean;
  /** Damage the enemy would deal back after this play (0 if lethal). */
  incoming: number;
  /** Value of the player's hand after the play (excluding any diamond draws). */
  handAfter: number;
}

export function previewPlay(view: GameView, cards: readonly CardId[]): PlayPreview {
  const base: PlayPreview = {
    valid: false,
    jester: false,
    attack: 0,
    damage: 0,
    active: [],
    blocked: null,
    heal: 0,
    draw: 0,
    shieldGain: 0,
    lethal: false,
    exact: false,
    incoming: 0,
    handAfter: cardsValue(view.hand.filter((c) => !cards.includes(c))),
  };
  const check = validatePlay(cards);
  if (!check.ok) return { ...base, reason: check.reason };
  const e = view.enemy;
  if (!e) return { ...base, reason: 'No enemy.' };
  if (card(cards[0]).isJester) return { ...base, valid: true, jester: true };

  const attack = cardsValue(cards);
  const suits = SUIT_ORDER.filter((s) => cards.some((c) => card(c).suit === s));
  const active = suits.filter((s) => s !== e.immune);
  const blocked = e.immune && suits.includes(e.immune) ? e.immune : null;
  const damage = active.includes('C') ? attack * 2 : attack;
  const total = e.damage + damage;
  const lethal = total >= e.hp;
  const shieldGain = active.includes('S') ? attack : 0;

  let draw = 0;
  if (active.includes('D')) {
    let capacity = 0;
    for (const s of view.players) {
      const count = s.id === view.you ? view.hand.length - cards.length : s.handCount;
      capacity += Math.max(0, view.maxHand - count);
    }
    draw = Math.min(attack, view.tavernCount + (active.includes('H') ? Math.min(attack, view.discard.length) : 0), capacity);
  }
  return {
    ...base,
    valid: true,
    attack,
    damage,
    active,
    blocked,
    heal: active.includes('H') ? Math.min(attack, view.discard.length) : 0,
    draw,
    shieldGain,
    lethal,
    exact: total === e.hp,
    incoming: lethal ? 0 : Math.max(0, e.attack - e.shield - shieldGain),
  };
}

export function describeEnemy(id: CardId): string {
  return cardName(id);
}
