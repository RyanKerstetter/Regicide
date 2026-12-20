import { cardLabel, cardName, enemyStats, SUIT_NAME } from '../../game/cards';
import type { GameEvent, GameView } from '../../game/types';

export type Tone = 'info' | 'good' | 'bad' | 'big' | 'joker';

export interface Described {
  text: string;
  tone: Tone;
}

function nameOf(v: GameView, id: string): string {
  if (id === v.you) return 'You';
  return v.players.find((p) => p.id === id)?.name ?? 'Someone';
}

function list(cards: string[]): string {
  return cards.map(cardLabel).join(' + ');
}

/** Human readable description of a game event (for the log and the banner). */
export function describeEvent(e: GameEvent, v: GameView): Described | null {
  switch (e.k) {
    case 'start':
      return { text: e.players === 1 ? 'A solo siege begins.' : `The siege begins with ${e.players} players.`, tone: 'info' };
    case 'deal':
      return { text: `Hands dealt: ${v.maxHand} cards each.`, tone: 'info' };
    case 'reveal': {
      const s = enemyStats(e.card);
      return { text: `The ${cardName(e.card)} steps forward. ${s.hp} HP · ${s.attack} ATK`, tone: 'big' };
    }
    case 'turn':
      return null;
    case 'play': {
      const who = nameOf(v, e.p);
      const blocked = e.blocked ? ` (${SUIT_NAME[e.blocked]} blocked by immunity)` : '';
      return { text: `${who} played ${list(e.cards)}: ${e.attack} attack${blocked}`, tone: 'info' };
    }
    case 'heal':
      return e.n > 0
        ? { text: `♥ ${e.n} card${e.n === 1 ? '' : 's'} shuffled from the discard pile back into the deck.`, tone: 'good' }
        : { text: '♥ The discard pile is empty: nothing to heal.', tone: 'info' };
    case 'draw':
      return e.total > 0
        ? { text: `♦ ${e.total} card${e.total === 1 ? '' : 's'} drawn${drawDetail(e.counts, v)}.`, tone: 'good' }
        : { text: '♦ No cards could be drawn (hands full or deck empty).', tone: 'info' };
    case 'shield':
      return { text: `♠ Shield +${e.amount}: the enemy's attack is reduced by ${e.total} in total.`, tone: 'good' };
    case 'damage': {
      const left = Math.max(0, e.hp - e.total);
      return {
        text: `${e.amount} damage${e.doubled ? ' (♣ doubled)' : ''}${left > 0 ? `, ${left} HP left.` : '!'}`,
        tone: 'info',
      };
    }
    case 'defeat':
      return e.exact
        ? { text: `Exact hit! The ${cardName(e.card)} is captured and added to the top of the deck.`, tone: 'big' }
        : { text: `The ${cardName(e.card)} has fallen!`, tone: 'big' };
    case 'yield':
      return { text: `${nameOf(v, e.p)} passed.`, tone: 'info' };
    case 'attack':
      return e.amount > 0
        ? { text: `The enemy strikes ${e.p === v.you ? 'you' : nameOf(v, e.p)} for ${e.amount}!`, tone: 'bad' }
        : { text: `Shields hold! ${e.p === v.you ? 'You take' : `${nameOf(v, e.p)} takes`} no damage.`, tone: 'good' };
    case 'discard':
      return { text: `${nameOf(v, e.p)} discarded ${list(e.cards)} (${e.total}).`, tone: 'info' };
    case 'jester':
      return { text: `${nameOf(v, e.p)} played the Joker: the ${cardName(e.enemy)} loses its immunity!`, tone: 'joker' };
    case 'choose':
      return { text: `${nameOf(v, e.p)} chose ${e.next === v.you ? 'you' : nameOf(v, e.next)} to go next.`, tone: 'info' };
    case 'soloJester':
      return { text: `Joker used: hand refreshed with ${e.drawn} card${e.drawn === 1 ? '' : 's'}. ${e.left} left.`, tone: 'joker' };
    case 'won':
      return { text: 'The court has fallen. Victory!', tone: 'big' };
    case 'lost':
      return { text: e.reason, tone: 'bad' };
  }
}

function drawDetail(counts: Record<string, number>, v: GameView): string {
  const parts = Object.entries(counts).map(([id, n]) => `${nameOf(v, id)} ${n}`);
  return parts.length > 1 ? ` (${parts.join(', ')})` : parts.length === 1 && v.players.length > 1 ? ` by ${parts[0].replace(/ \d+$/, '')}` : '';
}
