import assert from 'node:assert/strict';
import {
  advanceBlind,
  chooseBlindBotAction,
  countMatchingBlindDice,
  getMinimumLegalBlindBid,
  initialBlindState,
  isAllSameArtifactHand,
  isHigherBlindBid,
  validateBlindAction,
  type BlindHand,
  type BlindState,
} from './blindauction';

function makeSeededRng(seed: number) {
  let s = seed >>> 0;
  return (max: number) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s % max;
  };
}

function assertValidRuleShape(state: BlindState, hands: BlindHand[]) {
  const allowedStateKeys = [
    'phase',
    'round',
    'startingDice',
    'useActionCards',
    'diceCounts',
    'toolCounts',
    'turnIndex',
    'currentBid',
    'noJokerActive',
    'lockBidActive',
    'lockBidBy',
    'toolUsedThisRound',
    'lastToolNotice',
    'revealedHands',
    'lastRevealResult',
    'winnerIndex',
    'callSuccesses',
    'bluffSurvivals',
    'rollSeq',
  ];
  for (const key of Object.keys(state)) {
    assert.ok(allowedStateKeys.includes(key), `Unexpected gameState key: ${key}`);
  }
  assert.ok(['rolling', 'bidding', 'revealing', 'roundEnd', 'summary'].includes(state.phase));
  assert.ok(state.diceCounts.length >= 2 && state.diceCounts.length <= 5);
  assert.ok(state.diceCounts.every((c) => Number.isInteger(c) && c >= 0 && c <= 5));
  assert.ok(state.turnIndex >= 0 && state.turnIndex < state.diceCounts.length);

  const allowedHandKeys = ['round', 'dice', 'tools', 'peekedInfo', 'revision'];
  for (const hand of hands) {
    for (const key of Object.keys(hand)) {
      assert.ok(allowedHandKeys.includes(key), `Unexpected hand key: ${key}`);
    }
    assert.ok(hand.dice.length <= 5);
    assert.ok(hand.tools.length <= 2);
    assert.ok(hand.dice.every((d) => Number.isInteger(d) && d >= 1 && d <= 6));
  }
}

// 1. Counting rules (joker wild, noJoker, fake excluded, standalone cert)
assert.equal(countMatchingBlindDice([1, 5, 6, 4, 5], 4, false), 3);
assert.equal(countMatchingBlindDice([1, 5, 6, 4, 5], 4, true), 1);
assert.equal(countMatchingBlindDice([1, 4, 5, 5, 6], 5, false), 2);
assert.equal(countMatchingBlindDice([6, 6, 6, 6], 1, false), 0);

// 2. Bid comparison (same-count rule, no half-wild rule)
assert.equal(isHigherBlindBid({ item: 2, count: 3 }, { seatIndex: 0, item: 1, count: 3 }, 16), true);
assert.equal(isHigherBlindBid({ item: 1, count: 3 }, { seatIndex: 0, item: 2, count: 3 }, 16), false);
assert.equal(isHigherBlindBid({ item: 5, count: 2 }, { seatIndex: 0, item: 4, count: 4 }, 16), false);
assert.equal(isHigherBlindBid({ item: 1, count: 4 }, { seatIndex: 0, item: 5, count: 3 }, 16), true);
assert.deepEqual(getMinimumLegalBlindBid({ seatIndex: 0, item: 5, count: 3 }, 10), { item: 1, count: 4 });
assert.equal(getMinimumLegalBlindBid({ seatIndex: 0, item: 5, count: 4 }, 4), null);

// 3. First turn call rejected
const startState = initialBlindState(4, { startingDice: 4, useActionCards: true });
const emptyHands: BlindHand[] = Array.from({ length: 4 }, () => ({
  round: 0,
  dice: [],
  tools: [],
  peekedInfo: null,
  revision: 0,
}));
const rng = makeSeededRng(42);
const rolled = advanceBlind(startState, emptyHands, { type: 'roll' }, 1, undefined, rng);
assert.ok(rolled);
assertValidRuleShape(rolled.state, rolled.hands);
assert.equal(rolled.state.phase, 'bidding');
assert.equal(validateBlindAction(rolled.state, rolled.hands[0], { type: 'call' }), false);

// 4. All-same artifact recovery helper
assert.equal(isAllSameArtifactHand([3, 3, 3, 3]), true);
assert.equal(isAllSameArtifactHand([3, 3, 3]), true);
assert.equal(isAllSameArtifactHand([5, 5, 5, 5]), false);
assert.equal(isAllSameArtifactHand([6, 6, 6, 6]), false);
assert.equal(isAllSameArtifactHand([2, 2]), false);

// 5. Fake >= 2 extra penalty + noJoker tool + lockBid tool
{
  const s = initialBlindState(2, { startingDice: 4, useActionCards: true });
  const hands: BlindHand[] = [
    { round: 1, dice: [4, 4, 4, 4], tools: ['noJoker', 'lockBid'], peekedInfo: null, revision: 1 },
    { round: 1, dice: [6, 6, 1, 5], tools: ['peek', 'reroll'], peekedInfo: null, revision: 1 },
  ];
  const bidding: BlindState = { ...s, phase: 'bidding', rollSeq: 1 };

  // Seat 0 uses lockBid
  const locked = advanceBlind(bidding, hands, { type: 'useTool', toolId: 'lockBid' }, 2, ['A', 'B'], rng);
  assert.ok(locked);
  assert.equal(locked.state.lockBidActive, true);
  assert.equal(locked.state.lockBidBy, 0);
  assert.equal(locked.state.toolUsedThisRound, true);
  assert.equal(locked.state.turnIndex, 0);

  // Seat 0 bids 5 diamonds (actual count = 4 diamonds + 1 cert = 5 -> bid succeeds!)
  const bid = advanceBlind(locked.state, locked.hands, { type: 'bid', item: 4, count: 5 }, 3, ['A', 'B'], rng);
  assert.ok(bid);
  assert.equal(bid.state.turnIndex, 1);
  // lockBid stays active across seat 0's own bid so seat 1 CANNOT call
  assert.equal(bid.state.lockBidActive, true);
  assert.equal(bid.state.lockBidBy, 0);
  assert.equal(validateBlindAction(bid.state, bid.hands[1], { type: 'call' }), false);

  // Seat 1 is forced to raise; after seat 1 bids, lockBid clears
  const raised = advanceBlind(bid.state, bid.hands, { type: 'bid', item: 5, count: 5 }, 4, ['A', 'B'], rng);
  assert.ok(raised);
  assert.equal(raised.state.lockBidActive, false);
  assert.equal(raised.state.lockBidBy, null);
  assert.equal(validateBlindAction(raised.state, raised.hands[0], { type: 'call' }), true);

  // Verify fake >= 2 penalty directly
  const preCall: BlindState = {
    ...bidding,
    currentBid: { seatIndex: 0, item: 4, count: 5 },
    turnIndex: 1,
    lockBidActive: false,
    lockBidBy: null,
  };
  const called = advanceBlind(preCall, hands, { type: 'call' }, 4, ['A', 'B'], rng);
  assert.ok(called);
  assert.equal(called.state.lastRevealResult?.actualCount, 5);
  assert.equal(called.state.lastRevealResult?.loserIndex, 1);
  assert.equal(called.state.lastRevealResult?.fakeCount, 2);
  assert.equal(called.state.lastRevealResult?.lostDice, 2);
  assert.deepEqual(called.state.lastRevealResult?.recoveredSeats, [0]);

  const advanced = advanceBlind(called.state, called.hands, { type: 'advance' }, 5, ['A', 'B'], rng);
  assert.ok(advanced);
  assert.deepEqual(advanced.state.diceCounts, [4, 2]);
  assert.equal(advanced.state.round, 2);
  assert.equal(advanced.state.turnIndex, 1);
  assert.equal(advanced.state.bluffSurvivals[0], 1);
}

// 6. Full 4-player bot simulation (100 games -> zero illegal moves, zero loops, valid rule shapes)
for (let game = 0; game < 100; game++) {
  const simRng = makeSeededRng(1000 + game);
  let state = initialBlindState(2 + (game % 4), {
    startingDice: game % 2 === 0 ? 4 : 5,
    useActionCards: game % 3 !== 0,
  });
  let hands: BlindHand[] = Array.from({ length: state.diceCounts.length }, () => ({
    round: 0,
    dice: [],
    tools: [],
    peekedInfo: null,
    revision: 0,
  }));
  let rev = 1;
  let steps = 0;

  while (state.phase !== 'summary') {
    assert.ok(steps < 400, `Simulation game ${game} exceeded step cap`);
    steps += 1;
    let action;
    if (state.phase === 'rolling') action = { type: 'roll' as const };
    else if (state.phase === 'revealing' || state.phase === 'roundEnd') action = { type: 'advance' as const };
    else action = chooseBlindBotAction(state, hands[state.turnIndex], simRng);

    const next = advanceBlind(state, hands, action, rev, undefined, simRng);
    assert.ok(next, `Illegal bot action in game ${game}: ${JSON.stringify(action)}`);
    assertValidRuleShape(next.state, next.hands);
    state = next.state;
    hands = next.hands;
    rev += 1;
  }

  assert.notEqual(state.winnerIndex, null);
  assert.equal(state.diceCounts.filter((c) => c > 0).length, 1);
}

console.log('blindauction.test.ts: all checks & 100 simulations passed.');
