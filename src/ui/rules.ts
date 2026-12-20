import { BACKGROUNDS } from '../packs/backgrounds';
import { CARD_PACKS } from '../packs/cardPacks';
import { h } from './dom';
import { suitIcon } from './icons';
import { openModal } from './modal';

export function openRules() {
  const suit = (s: 'H' | 'D' | 'C' | 'S', name: string, text: string) =>
    h('div', { class: `power power-${s}` }, suitIcon(s), h('div', null, h('b', null, name), h('p', null, text)));

  openModal(
    'How to play',
    h(
      'div',
      { class: 'rules' },
      h(
        'p',
        { class: 'lead' },
        'Work together to overthrow all twelve royals of the Court: four Jacks, then four Queens, then four Kings. Beat the last King and everyone wins. If anyone can’t survive a counterattack, everyone loses.',
      ),
      h('h3', null, 'Your turn'),
      h(
        'ol',
        { class: 'steps' },
        h('li', null, h('b', null, 'Attack. '), 'Play a card or a combo from your hand, or ', h('b', null, 'Pass'), '.'),
        h('li', null, h('b', null, 'Suit powers. '), 'Each suit in your attack triggers its power using the total attack value, unless the enemy is immune to that suit.'),
        h('li', null, h('b', null, 'Damage. '), 'Damage piles up on the enemy. When it reaches the enemy’s health the royal is defeated, and you take another turn against the next one.'),
        h('li', null, h('b', null, 'Counterattack. '), 'Otherwise the enemy strikes: discard cards whose values add up to at least its attack, minus any shields. If you can’t, the siege fails.'),
      ),
      h('h3', null, 'Suit powers'),
      h(
        'div',
        { class: 'powers' },
        suit('H', 'Hearts: Heal', 'Shuffle the discard pile and put that many cards on the bottom of the deck.'),
        suit('D', 'Diamonds: Draw', 'Draw that many cards between you, one at a time starting with you. Full hands are skipped.'),
        suit('C', 'Clubs: Double', 'Your attack deals double damage.'),
        suit('S', 'Spades: Shield', 'Reduce this enemy’s attack by that much for the rest of the fight.'),
      ),
      h('p', { class: 'note' }, 'Every royal is immune to the power of its own suit. Hearts always resolve before Diamonds.'),
      h('h3', null, 'Values & enemies'),
      h(
        'div',
        { class: 'rule-tables' },
        h(
          'table',
          null,
          h('thead', null, h('tr', null, h('th', null, 'Card'), h('th', null, 'Value'))),
          h(
            'tbody',
            null,
            h('tr', null, h('td', null, 'Ace'), h('td', null, '1')),
            h('tr', null, h('td', null, '2 to 10'), h('td', null, 'Face value')),
            h('tr', null, h('td', null, 'Jack / Queen / King'), h('td', null, '10 / 15 / 20')),
            h('tr', null, h('td', null, 'Joker'), h('td', null, '0')),
          ),
        ),
        h(
          'table',
          null,
          h('thead', null, h('tr', null, h('th', null, 'Enemy'), h('th', null, 'Health'), h('th', null, 'Attack'))),
          h(
            'tbody',
            null,
            h('tr', null, h('td', null, 'Jack'), h('td', null, '20'), h('td', null, '10')),
            h('tr', null, h('td', null, 'Queen'), h('td', null, '30'), h('td', null, '15')),
            h('tr', null, h('td', null, 'King'), h('td', null, '40'), h('td', null, '20')),
          ),
        ),
      ),
      h('h3', null, 'Combos'),
      h(
        'ul',
        null,
        h('li', null, h('b', null, 'Ace + any one card: '), 'add them together. Both suits trigger.'),
        h('li', null, h('b', null, '2 to 4 cards of the same rank '), 'totalling 10 or less, e.g. 5+5, 3+3+3 or 2+2+2+2.'),
      ),
      h('h3', null, 'Special rules'),
      h(
        'ul',
        null,
        h('li', null, h('b', null, 'Exact hit: '), 'deal exactly the enemy’s remaining health and it is captured, placed on top of the deck to fight for you.'),
        h('li', null, h('b', null, 'Joker: '), 'play it alone. It cancels the enemy’s immunity (Spades played earlier start counting; Clubs don’t retroactively double). There is no counterattack, and you choose who goes next.'),
        h('li', null, h('b', null, 'Passing: '), 'you can’t pass if every other player passed on their last turn, and you can’t pass in solo.'),
        h('li', null, h('b', null, 'Teamwork: '), 'don’t reveal the cards in your hand. Talking about hand sizes and plans is fine.'),
      ),
      h('h3', null, 'Players'),
      h(
        'table',
        { class: 'players-table' },
        h('thead', null, h('tr', null, h('th', null, 'Players'), h('th', null, 'Hand size'), h('th', null, 'Jokers'))),
        h(
          'tbody',
          null,
          h('tr', null, h('td', null, '1 (solo)'), h('td', null, '8'), h('td', null, '2 Joker powers')),
          h('tr', null, h('td', null, '2'), h('td', null, '7'), h('td', null, 'none')),
          h('tr', null, h('td', null, '3'), h('td', null, '6'), h('td', null, '1 in the deck')),
          h('tr', null, h('td', null, '4'), h('td', null, '5'), h('td', null, '2 in the deck')),
        ),
      ),
      h(
        'p',
        { class: 'note' },
        h('b', null, 'Solo: '),
        'at the start of your turn, or before you take damage, you may spend a Joker power to discard your hand and draw 8 new cards. Win using no Jokers for gold, one for silver, or two for bronze.',
      ),
    ),
    { wide: true },
  );
}

export function openCredits() {
  openModal(
    'Credits',
    h(
      'div',
      { class: 'rules credits' },
      h(
        'p',
        { class: 'lead' },
        'Overthrow is a fan-made, free browser card game played with a standard deck. Its rules follow the cooperative standard-deck design popularised by the game Regicide (Badgers From Mars). This project is not affiliated with or endorsed by them.',
      ),
      h('h3', null, 'Card art'),
      h('ul', null, CARD_PACKS.map((p) => h('li', null, h('b', null, p.name), `: ${p.credit} (${p.license})`, p.link ? [' · ', h('a', { href: p.link, target: '_blank', rel: 'noopener' }, 'source')] : null))),
      h('h3', null, 'Backgrounds'),
      h('ul', null, BACKGROUNDS.map((b) => h('li', null, h('b', null, b.name), `: ${b.credit} (${b.license})`, b.link ? [' · ', h('a', { href: b.link, target: '_blank', rel: 'noopener' }, 'source')] : null))),
      h('h3', null, 'Technology'),
      h('p', null, 'Built with TypeScript and Vite. Online play uses PeerJS (WebRTC); fonts are Cinzel and Inter (SIL Open Font License).'),
    ),
  );
}
