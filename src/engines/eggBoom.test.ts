import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceEgg, beatsEggPlay, eggExchangeChoices, eggMoves, evaluateEggPlay, initialEggState,
  shuffleEggDeck, type EggHand, type EggState } from './eggBoom';

const card = (rank: number, suit = 0, copy = 0) => rank - 2 + 13 * suit + 54 * copy;
const hand = (cards: number[]): EggHand => ({ cards, offer: null, revision: 0 });

test('two decks are dealt without duplicating card identifiers', () => {
  const next = advanceEgg(initialEggState(), [], { type: 'deal' }, shuffleEggDeck(), 2)!;
  assert.equal(new Set(next.hands.flatMap(({ cards }) => cards)).size, 108);
  assert.deepEqual(next.state.counts, [27, 27, 27, 27]);
  assert.equal(next.state.turnIndex, 2);
  assert.equal('hands' in next.state, false);
});

test('wilds match number and suit, joker pairs match color, and bombs follow the specified hierarchy', () => {
  const level = 7;
  const wild = card(level, 1);
  const flush = evaluateEggPlay([card(3), card(4), wild, card(6), card(7)], level)!;
  const eights = Array.from({ length: 8 }, (_, i) => card(8, i % 4, i >= 4 ? 1 : 0));
  const five = evaluateEggPlay(eights.slice(0, 5), level)!;
  const six = evaluateEggPlay(eights.slice(0, 6), level)!;
  const ten = evaluateEggPlay([...eights, wild, card(level, 1, 1)], level)!;
  const jokers = evaluateEggPlay([52, 53, 106, 107], level)!;
  assert.equal(flush.kind, 'flush');
  assert.equal(ten.size, 10);
  assert.ok(beatsEggPlay(flush, five) && beatsEggPlay(six, flush) && beatsEggPlay(jokers, ten));
  assert.equal(evaluateEggPlay([52, wild], level), null);
  assert.equal(evaluateEggPlay([52, 53], level), null);
  assert.equal(evaluateEggPlay([52, 106], level)?.kind, 'pair');
  const lowAce = [card(14), card(2, 1), card(3), card(4), card(5)];
  assert.equal(evaluateEggPlay(lowAce, level)?.rank, 5);
  assert.equal(evaluateEggPlay([card(12), card(13), card(14), card(2), card(3)], level), null);
  assert.ok(eggMoves([...eights, wild, card(level, 1, 1)], level, flush).some(({ play }) => play.size === 10));
});

test('passing returns the lead to the finished player’s partner', () => {
  const state: EggState = { ...initialEggState(), phase: 'playing' };
  const hands = [hand([card(3)]), hand([card(4)]), hand([card(5)]), hand([card(6)])];
  let step = advanceEgg(state, hands, { type: 'play', cards: [card(3)] })!;
  assert.deepEqual(step.state.order, [0]);
  for (let i = 0; i < 3; i++) step = advanceEgg(step.state, step.hands, { type: 'pass' })!;
  assert.equal(step.state.turnIndex, 2);
  assert.equal(step.state.pile, null);
});

test('first-place team gets one level for 1·4 and cannot clear A, while 1·3 clears A', () => {
  const state: EggState = { ...initialEggState(), phase: 'playing', levels: [14, 2], order: [0, 1], turnIndex: 3 };
  const result = advanceEgg(state, [hand([]), hand([]), hand([card(3)]), hand([card(4)])], { type: 'play', cards: [card(4)] })!;
  assert.deepEqual(result.state.order, [0, 1, 3, 2]);
  assert.equal(result.state.wonSide, 0);
  assert.equal(result.state.phase, 'roundEnd');
  const win = advanceEgg({ ...state, turnIndex: 2 }, [hand([]), hand([]), hand([card(4)]), hand([card(3)])], { type: 'play', cards: [card(4)] })!;
  assert.deepEqual(win.state.order, [0, 1, 2, 3]);
  assert.equal(win.state.phase, 'summary');
  const advanced = advanceEgg({ ...state, levels: [2, 2], turnIndex: 2 }, [hand([]), hand([]), hand([card(4)]), hand([card(3)])], { type: 'play', cards: [card(4)] })!;
  assert.deepEqual(advanced.state.levels, [4, 2]);
});

test('tribute stays private and returned cards restore four 27-card hands', () => {
  const last: EggState = { ...initialEggState(), phase: 'roundEnd', levels: [5, 2], order: [0, 2, 1, 3], wonSide: 0 };
  const deck = Array.from({ length: 108 }, (_, i) => i);
  // Keep the two color jokers in a winner's hand to exercise actual exchange.
  [deck[0], deck[53]] = [deck[53], deck[0]];
  [deck[1], deck[107]] = [deck[107], deck[1]];
  let step = advanceEgg(last, [], { type: 'next' }, deck)!;
  assert.equal(step.state.phase, 'give');
  assert.equal(step.state.level, 5);
  for (const phase of ['give', 'give', 'return', 'return'] as const) {
    const eligible = eggExchangeChoices(step.hands[step.state.turnIndex].cards, step.state.level, phase);
    step = advanceEgg(step.state, step.hands, { type: phase, cards: [eligible[0]] })!;
  }
  assert.equal(step.state.phase, 'playing');
  assert.deepEqual(step.state.counts, [27, 27, 27, 27]);
  assert.equal(new Set(step.hands.flatMap(({ cards }) => cards)).size, 108);
  const exempt = advanceEgg(last, [], { type: 'next' }, Array.from({ length: 108 }, (_, i) => i))!;
  assert.equal(exempt.state.notice, 'exempt');
  assert.equal(exempt.state.turnIndex, 0);
});

test('a complete match reaches the A-level finish through legal actions', () => {
  let seed = 17;
  const deck = () => {
    const cards = Array.from({ length: 108 }, (_, i) => i);
    for (let i = cards.length - 1; i > 0; i--) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  };
  let step = advanceEgg(initialEggState(), [], { type: 'deal' }, deck())!;
  for (let actions = 0; actions < 3000 && step.state.phase !== 'summary'; actions++) {
    const { state, hands } = step;
    const cards = hands[state.turnIndex].cards;
    if (state.phase === 'roundEnd') step = advanceEgg(state, hands, { type: 'next' }, deck())!;
    else if (state.phase === 'give' || state.phase === 'return') {
      step = advanceEgg(state, hands, { type: state.phase, cards: [eggExchangeChoices(cards, state.level, state.phase)[0]] })!;
    } else {
      const moves = eggMoves(cards, state.level, state.pile?.play);
      const move = moves.find((item) => item.cards.length === cards.length) ?? moves[0];
      step = advanceEgg(state, hands, move ? { type: 'play', cards: move.cards } : { type: 'pass' })!;
    }
    assert.ok(step);
  }
  assert.equal(step.state.phase, 'summary');
  assert.equal(step.state.levels[step.state.wonSide], 14);
});
