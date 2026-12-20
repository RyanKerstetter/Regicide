import { describe, expect, it } from 'vitest';
import { card, cardsValue, type CardId } from '../src/game/cards';
import { applyAction, canYield, createGame, previewPlay, SETUP, shieldOf, validatePlay, viewFor } from '../src/game/engine';
import { Rng } from '../src/game/rng';
import type { Action, GameState } from '../src/game/types';

const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));

function setup(n: number, seed = 1, first = 0): GameState {
  return createGame(players(n), seed, first).state;
}

function act(state: GameState, pid: string, action: Action): GameState {
  const res = applyAction(state, pid, action);
  if (!res.ok) throw new Error(res.error);
  return res.state;
}

/** Put a specific enemy in front of the players. */
function withEnemy(state: GameState, enemy: CardId, damage = 0): GameState {
  const s = structuredClone(state);
  const all = [s.enemy!.card, ...s.castle];
  s.castle = all.filter((c) => c !== enemy);
  s.enemy = { card: enemy, damage, jester: false };
  return s;
}

function giveHand(state: GameState, idx: number, hand: CardId[]): GameState {
  const s = structuredClone(state);
  // remove the cards from wherever they are, return the old hand to the tavern
  const strip = (arr: CardId[]) => arr.filter((c) => !hand.includes(c));
  s.tavern = strip(s.tavern);
  s.discard = strip(s.discard);
  s.players.forEach((p, i) => {
    p.hand = strip(p.hand);
    if (i === idx) {
      s.tavern.push(...p.hand);
      p.hand = [...hand];
    }
  });
  return s;
}

function allCards(s: GameState): CardId[] {
  return [
    ...s.tavern,
    ...s.castle,
    ...(s.enemy ? [s.enemy.card] : []),
    ...s.played.flatMap((p) => p.cards),
    ...s.discard,
    ...s.players.flatMap((p) => p.hand),
  ];
}

describe('validatePlay', () => {
  const ok = (cards: CardId[]) => expect(validatePlay(cards).ok).toBe(true);
  const bad = (cards: CardId[]) => expect(validatePlay(cards).ok).toBe(false);
  it('accepts singles', () => {
    ok(['7C']);
    ok(['KH']);
    ok(['X1']);
    ok(['AS']);
  });
  it('accepts an ace with exactly one other card', () => {
    ok(['AS', '9H']);
    ok(['AS', 'KH']);
    ok(['AS', 'AD']);
    bad(['AS', 'AD', 'AH']);
    bad(['AS', '2H', '2D']);
    bad(['AS', 'X1']);
  });
  it('accepts same-rank combos totalling 10 or less', () => {
    ok(['2S', '2H']);
    ok(['2S', '2H', '2D', '2C']);
    ok(['3S', '3H', '3D']);
    ok(['5S', '5H']);
    ok(['4S', '4H']);
    bad(['4S', '4H', '4D']);
    bad(['6S', '6H']);
    bad(['3S', '3H', '3D', '3C']);
    bad(['2S', '3H']);
    bad(['JS', 'JH']);
  });
  it('rejects jester combos and empty plays', () => {
    bad(['X1', '2H']);
    bad([]);
  });
});

describe('setup', () => {
  for (const n of [1, 2, 3, 4]) {
    it(`deals correctly for ${n} player(s)`, () => {
      const s = setup(n, 42);
      const { hand, jesters } = SETUP[n];
      expect(s.maxHand).toBe(hand);
      for (const p of s.players) expect(p.hand).toHaveLength(hand);
      expect(s.enemy!.card[0]).toBe('J');
      expect(s.castle.slice(0, 3).every((c) => c[0] === 'J')).toBe(true);
      expect(s.castle.slice(3, 7).every((c) => c[0] === 'Q')).toBe(true);
      expect(s.castle.slice(7).every((c) => c[0] === 'K')).toBe(true);
      const cards = allCards(s);
      expect(new Set(cards).size).toBe(cards.length);
      expect(cards.length).toBe(52 + jesters);
      expect(s.solo ? s.solo.jestersLeft : 0).toBe(n === 1 ? 2 : 0);
      expect(s.phase).toBe('play');
    });
  }
});

describe('suit powers and damage', () => {
  it('clubs double damage; immunity blocks own suit', () => {
    let s = withEnemy(setup(2), 'JS');
    s = giveHand(s, 0, ['8C', '8S', '3D']);
    s = act(s, 'p0', { type: 'play', cards: ['8C'] });
    expect(s.enemy!.damage).toBe(16);
    // spade against the jack of spades: no shield
    s.current = 0;
    s.phase = 'play';
    s.pendingDamage = 0;
    s = act(s, 'p0', { type: 'play', cards: ['8S'] });
    expect(shieldOf(s)).toBe(0);
  });

  it('clubs are blocked against a club enemy', () => {
    let s = withEnemy(setup(2), 'JC');
    s = giveHand(s, 0, ['8C', '9H']);
    s = act(s, 'p0', { type: 'play', cards: ['8C'] });
    expect(s.enemy!.damage).toBe(8);
  });

  it('spades shield the counterattack and accumulate', () => {
    let s = withEnemy(setup(2), 'JH');
    s = giveHand(s, 0, ['6S', '2C', '3C']);
    s = act(s, 'p0', { type: 'play', cards: ['6S'] });
    expect(shieldOf(s)).toBe(6);
    expect(s.phase).toBe('discard');
    expect(s.pendingDamage).toBe(4);
  });

  it('jester cancels immunity and earlier spades start counting', () => {
    let s = withEnemy(setup(3), 'QS');
    s = giveHand(s, 0, ['7S', 'X1', '9H', '10D', '10C']);
    s = act(s, 'p0', { type: 'play', cards: ['7S'] });
    expect(shieldOf(s)).toBe(0);
    s = act(s, 'p0', { type: 'discard', cards: ['10D', '10C'] });
    // back to player 0 for the jester
    s.current = 0;
    s.phase = 'play';
    s = act(s, 'p0', { type: 'play', cards: ['X1'] });
    expect(s.phase).toBe('jester');
    expect(shieldOf(s)).toBe(7);
    s = act(s, 'p0', { type: 'chooseNext', playerId: 'p2' });
    expect(s.players[s.current].id).toBe('p2');
    expect(s.phase).toBe('play');
  });

  it('exact damage captures the enemy onto the tavern', () => {
    let s = withEnemy(setup(2), 'JH', 12);
    s = giveHand(s, 0, ['8D']);
    s = act(s, 'p0', { type: 'play', cards: ['8D'] });
    expect(s.tavern[0]).toBe('JH');
    expect(s.discard).toContain('8D');
    expect(s.defeated).toEqual(['JH']);
    expect(s.players[s.current].id).toBe('p0'); // same player goes again
    expect(s.phase).toBe('play');
  });

  it('overkill sends the enemy to the discard pile', () => {
    let s = withEnemy(setup(2), 'JH', 15);
    s = giveHand(s, 0, ['9S']);
    s = act(s, 'p0', { type: 'play', cards: ['9S'] });
    expect(s.discard).toContain('JH');
    expect(s.tavern).not.toContain('JH');
  });

  it('hearts heal from the discard pile to the bottom of the tavern', () => {
    let s = withEnemy(setup(2), 'JS');
    s = giveHand(s, 0, ['5H', '9D', '9C', '9S']);
    const tavern = s.tavern.length;
    s.discard = s.tavern.splice(0, 3);
    s = act(s, 'p0', { type: 'play', cards: ['5H'] });
    expect(s.discard).toHaveLength(0);
    expect(s.tavern).toHaveLength(tavern);
  });

  it('diamonds draw round-robin and skip full hands', () => {
    let s = withEnemy(setup(3), 'JC');
    s = giveHand(s, 0, ['4D']);
    s.players[1].hand = s.players[1].hand.slice(0, 6); // full
    s.tavern.push(...s.players[2].hand.splice(0, 2)); // p2 has 4
    s = act(s, 'p0', { type: 'play', cards: ['4D'] });
    // p0 had 0 after playing: draws 2 of 4 (p0, p2, p0, p2)
    expect(s.players[0].hand).toHaveLength(2);
    expect(s.players[1].hand).toHaveLength(6);
    expect(s.players[2].hand).toHaveLength(6);
  });

  it('ace companion combines value and both suit powers', () => {
    let s = withEnemy(setup(2), 'JS');
    s = giveHand(s, 0, ['AC', '8D']);
    const before = s.tavern.length;
    s = act(s, 'p0', { type: 'play', cards: ['AC', '8D'] });
    expect(s.enemy!.damage).toBe(18);
    expect(before - s.tavern.length).toBeGreaterThan(0);
  });
});

describe('yielding, discarding and losing', () => {
  it('cannot yield when every other player yielded; never in solo', () => {
    let s = withEnemy(setup(3), 'JH');
    s.players.forEach((_p, i) => (s = giveHand(s, i, i === 0 ? ['10S', '10C'] : i === 1 ? ['10D', '9S'] : ['9C', '9D'])));
    s = act(s, 'p0', { type: 'yield' });
    s = act(s, 'p0', { type: 'discard', cards: ['10S'] });
    s = act(s, 'p1', { type: 'yield' });
    s = act(s, 'p1', { type: 'discard', cards: ['10D'] });
    expect(canYield(s)).toBe(false);
    expect(applyAction(s, 'p2', { type: 'yield' }).ok).toBe(false);
    expect(canYield(setup(1))).toBe(false);
  });

  it('discarding must cover the damage', () => {
    let s = withEnemy(setup(2), 'KH');
    s = giveHand(s, 0, ['2S', '10C', '10D', '5S']);
    s = act(s, 'p0', { type: 'play', cards: ['2S'] });
    expect(s.pendingDamage).toBe(18);
    expect(applyAction(s, 'p0', { type: 'discard', cards: ['10C'] }).ok).toBe(false);
    s = act(s, 'p0', { type: 'discard', cards: ['10C', '10D'] });
    expect(s.players[s.current].id).toBe('p1');
  });

  it('loses when the hand cannot absorb the hit', () => {
    let s = withEnemy(setup(2), 'KH');
    s = giveHand(s, 0, ['2S', '3C']);
    s = act(s, 'p0', { type: 'play', cards: ['2S'] });
    expect(s.phase).toBe('lost');
    expect(s.result?.outcome).toBe('lost');
  });

  it('solo jester refills the hand and can save the player', () => {
    let s = withEnemy(setup(1), 'KH');
    s = giveHand(s, 0, ['2S', '3C']);
    s = act(s, 'p0', { type: 'play', cards: ['2S'] });
    expect(s.phase).toBe('discard');
    s = act(s, 'p0', { type: 'soloJester' });
    expect(s.players[0].hand).toHaveLength(8);
    expect(s.solo!.jestersLeft).toBe(1);
  });
});

describe('views', () => {
  it('hide other hands and the deck order', () => {
    const s = setup(3);
    const v = viewFor(s, 'p1');
    expect(v.hand).toEqual(s.players[1].hand);
    expect(v.players.map((p) => p.handCount)).toEqual([6, 6, 6]);
    expect(JSON.stringify(v)).not.toContain(s.players[0].hand.join('","'));
    expect((v as unknown as Record<string, unknown>).tavern).toBeUndefined();
  });

  it('previews damage, lethal and exact kills', () => {
    let s = withEnemy(setup(2), 'JH', 12);
    s = giveHand(s, 0, ['4C', '8D']);
    const v = viewFor(s, 'p0');
    const p1 = previewPlay(v, ['4C']);
    expect(p1.damage).toBe(8);
    expect(p1.exact).toBe(true);
    const p2 = previewPlay(v, ['8D']);
    expect(p2.lethal).toBe(true);
  });
});

/** Plays complete random games and checks invariants after every action. */
describe('random games', () => {
  function legalPlays(hand: CardId[]): CardId[][] {
    const plays: CardId[][] = hand.map((c) => [c]);
    for (let i = 0; i < hand.length; i++) {
      for (let j = i + 1; j < hand.length; j++) {
        if (validatePlay([hand[i], hand[j]]).ok) plays.push([hand[i], hand[j]]);
      }
    }
    for (const r of ['2', '3', '4', '5']) {
      const same = hand.filter((c) => card(c).rank === r);
      for (let k = 3; k <= same.length; k++) if (validatePlay(same.slice(0, k)).ok) plays.push(same.slice(0, k));
    }
    return plays;
  }

  function chooseAction(s: GameState, rng: Rng): { pid: string; action: Action } {
    const p = s.players[s.current];
    if (s.phase === 'jester') return { pid: p.id, action: { type: 'chooseNext', playerId: s.players[rng.int(s.players.length)].id } };
    if (s.solo && s.solo.jestersLeft > 0 && rng.next() < 0.08) return { pid: p.id, action: { type: 'soloJester' } };
    if (s.phase === 'discard') {
      const sorted = [...p.hand].sort((a, b) => card(b).value - card(a).value);
      const pick: CardId[] = [];
      for (const c of sorted) {
        if (cardsValue(pick) >= s.pendingDamage) break;
        pick.push(c);
      }
      if (cardsValue(pick) < s.pendingDamage) return { pid: p.id, action: { type: 'soloJester' } };
      return { pid: p.id, action: { type: 'discard', cards: pick } };
    }
    const plays = legalPlays(p.hand);
    if (!plays.length) return { pid: p.id, action: canYield(s) ? { type: 'yield' } : { type: 'soloJester' } };
    if (canYield(s) && rng.next() < 0.1) return { pid: p.id, action: { type: 'yield' } };
    // Prefer the strongest play most of the time so games progress further.
    plays.sort((a, b) => cardsValue(b) - cardsValue(a));
    const choice = rng.next() < 0.6 ? plays[0] : plays[rng.int(plays.length)];
    return { pid: p.id, action: { type: 'play', cards: choice } };
  }

  for (const n of [1, 2, 3, 4]) {
    it(`completes 400 random ${n}-player games with all invariants intact`, () => {
      let wins = 0;
      let maxDefeated = 0;
      for (let seed = 1; seed <= 400; seed++) {
        const rng = new Rng(seed * 7919);
        let s = setup(n, seed, seed % n);
        const expected = 52 + SETUP[n].jesters;
        for (let step = 0; step < 2000 && !s.result; step++) {
          const { pid, action } = chooseAction(s, rng);
          const res = applyAction(s, pid, action);
          if (!res.ok) throw new Error(`seed ${seed} step ${step}: ${res.error} (${JSON.stringify(action)})`);
          s = res.state;
          const cards = allCards(s);
          expect(cards.length).toBe(expected);
          expect(new Set(cards).size).toBe(expected);
          for (const pl of s.players) expect(pl.hand.length).toBeLessThanOrEqual(s.maxHand);
          expect(res.frames.length).toBeGreaterThan(0);
          for (const f of res.frames) expect(f.state.rngState).toBe(s.rngState);
        }
        expect(s.result).not.toBeNull();
        if (s.result!.outcome === 'won') wins++;
        maxDefeated = Math.max(maxDefeated, s.defeated.length);
      }
      expect(maxDefeated).toBeGreaterThan(3);
      // Random play rarely wins; just make sure outcomes are sane.
      expect(wins).toBeGreaterThanOrEqual(0);
    });
  }
});
