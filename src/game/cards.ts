export type Suit = 'S' | 'H' | 'D' | 'C';
export type Rank =
  | 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10'
  | 'J' | 'Q' | 'K'
  | 'X'; // X = Joker (played alone; cancels the enemy's immunity)

/** Card ids look like "AS", "10H", "QC", "X1" (jester). */
export type CardId = string;

export interface CardInfo {
  id: CardId;
  rank: Rank;
  suit: Suit | null;
  /** Attack value when played and value when discarded to absorb damage. */
  value: number;
  isJester: boolean;
  isRoyal: boolean;
  isAce: boolean;
}

export const SUITS: readonly Suit[] = ['S', 'H', 'D', 'C'];
export const NUMBER_RANKS: readonly Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
export const ROYAL_RANKS = ['J', 'Q', 'K'] as const;
export type RoyalRank = (typeof ROYAL_RANKS)[number];

export const SUIT_SYMBOL: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_NAME: Record<Suit, string> = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };
export const SUIT_POWER: Record<Suit, string> = {
  H: 'Heal',
  D: 'Draw',
  C: 'Double damage',
  S: 'Shield',
};

const RANK_NAME: Record<Rank, string> = {
  A: 'Ace', '2': 'Two', '3': 'Three', '4': 'Four', '5': 'Five', '6': 'Six', '7': 'Seven',
  '8': 'Eight', '9': 'Nine', '10': 'Ten', J: 'Jack', Q: 'Queen', K: 'King', X: 'Joker',
};

/** Enemy statistics for royals in the castle. */
export const ENEMY_STATS: Record<RoyalRank, { hp: number; attack: number }> = {
  J: { hp: 20, attack: 10 },
  Q: { hp: 30, attack: 15 },
  K: { hp: 40, attack: 20 },
};

export function rankValue(rank: Rank): number {
  switch (rank) {
    case 'A': return 1;
    case 'J': return 10;
    case 'Q': return 15;
    case 'K': return 20;
    case 'X': return 0;
    default: return Number(rank);
  }
}

const cache = new Map<CardId, CardInfo>();

export function card(id: CardId): CardInfo {
  const hit = cache.get(id);
  if (hit) return hit;
  let info: CardInfo;
  if (id.startsWith('X')) {
    info = { id, rank: 'X', suit: null, value: 0, isJester: true, isRoyal: false, isAce: false };
  } else {
    const suit = id.slice(-1) as Suit;
    const rank = id.slice(0, -1) as Rank;
    if (!SUITS.includes(suit) || !(rank in RANK_NAME) || rank === 'X') {
      throw new Error(`Unknown card id: ${id}`);
    }
    info = {
      id,
      rank,
      suit,
      value: rankValue(rank),
      isJester: false,
      isRoyal: rank === 'J' || rank === 'Q' || rank === 'K',
      isAce: rank === 'A',
    };
  }
  cache.set(id, info);
  return info;
}

export function isValidCardId(id: unknown): id is CardId {
  if (typeof id !== 'string') return false;
  try {
    card(id);
    return true;
  } catch {
    return false;
  }
}

export function enemyStats(id: CardId): { hp: number; attack: number } {
  const c = card(id);
  if (!c.isRoyal) throw new Error(`${id} is not a royal`);
  return ENEMY_STATS[c.rank as RoyalRank];
}

export function cardsValue(ids: readonly CardId[]): number {
  let total = 0;
  for (const id of ids) total += card(id).value;
  return total;
}

/** Short label such as "7♣", "A♦", "K♥" or "Jester". */
export function cardLabel(id: CardId): string {
  const c = card(id);
  if (c.isJester) return 'Joker';
  return `${c.rank}${SUIT_SYMBOL[c.suit!]}`;
}

/** Long name such as "Jack of Spades". */
export function cardName(id: CardId): string {
  const c = card(id);
  if (c.isJester) return 'the Joker';
  return `${RANK_NAME[c.rank]} of ${SUIT_NAME[c.suit!]}`;
}

export function isRedSuit(s: Suit | null): boolean {
  return s === 'H' || s === 'D';
}

export function numberCards(): CardId[] {
  const out: CardId[] = [];
  for (const s of SUITS) for (const r of NUMBER_RANKS) out.push(`${r}${s}`);
  return out;
}

export function royalCards(rank: RoyalRank): CardId[] {
  return SUITS.map((s) => `${rank}${s}`);
}

/** Sort a hand for display: by suit, then by value. */
export function sortHand(ids: readonly CardId[]): CardId[] {
  const suitOrder: Record<string, number> = { S: 0, H: 1, C: 2, D: 3 };
  return [...ids].sort((a, b) => {
    const ca = card(a);
    const cb = card(b);
    if (ca.isJester !== cb.isJester) return ca.isJester ? 1 : -1;
    const sa = ca.suit ? suitOrder[ca.suit] : 9;
    const sb = cb.suit ? suitOrder[cb.suit] : 9;
    if (sa !== sb) return sa - sb;
    return ca.value - cb.value || a.localeCompare(b);
  });
}
