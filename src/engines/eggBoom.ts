import type { Card, Suit } from '../types/game';

type Kind = 'single' | 'pair' | 'triple' | 'threeTwo' | 'straight' | 'pairs' | 'triples' | 'bomb' | 'flush' | 'jokers';
export interface EggPlay { kind: Kind; rank: number; power: number; size: number }
export type EggAction = { type: 'deal' | 'next' | 'pass' } | { type: 'play' | 'give' | 'return'; cards: number[] };
export interface EggHand { cards: number[]; offer: number | null; revision: number }
export interface EggState {
  phase: 'dealing' | 'give' | 'return' | 'playing' | 'roundEnd' | 'summary';
  round: number;
  levels: [number, number];
  level: number;
  turnIndex: number;
  counts: number[];
  order: number[];
  passed: number[];
  pile: { seat: number; cards: number[]; play: EggPlay } | null;
  exchanges: { from: number; to: number }[];
  exchangeIndex: number;
  lead: number;
  notice: 'exempt' | null;
  wonSide: number;
}

const seats = [0, 1, 2, 3];
const ranks = Array.from({ length: 13 }, (_, i) => i + 2);
const suits: Suit[] = ['S', 'H', 'D', 'C'];
const base = (id: number) => id % 54;
const rank = (id: number) => base(id) < 52 ? base(id) % 13 + 2 : base(id) - 37;
const suit = (id: number) => base(id) < 52 ? suits[Math.floor(base(id) / 13)] : 'J';
export const eggRankName = (r: number) => ['J', 'Q', 'K', 'A'][r - 11] ?? String(r);
export const eggWild = (id: number, level: number) => suit(id) === 'H' && rank(id) === level;
const strength = (r: number, level: number) => r === level ? 15 : r > 14 ? r + 1 : r;
export const eggCard = (id: number): Card => ({ id: String(id), suit: suit(id), value: rank(id) > 14 ? rank(id) - 1 : rank(id) === 14 ? 1 : rank(id), label: eggRankName(rank(id)) });
export const eggSide = (seat: number) => seat % 2;
const partner = (seat: number) => (seat + 2) % 4;

export const eggPlayName: Record<Kind, string> = {
  single: '한 장', pair: '두 장', triple: '세 장', threeTwo: '세 장 + 두 장', straight: '연속패',
  pairs: '연속 짝 세 묶음', triples: '연속 세 장 두 묶음', bomb: '폭탄', flush: '같은 무늬 연속패', jokers: '조커 네 장 폭탄',
};

interface Pattern { play: EggPlay; groups: [number, number][]; suit?: Suit }
const patternCache = new Map<number, Pattern[]>();

function patterns(level: number) {
  const cached = patternCache.get(level);
  if (cached) return cached;
  const result: Pattern[] = [];
  const add = (kind: Kind, high: number, groups: [number, number][], power = 0, requiredSuit?: Suit) => {
    const length = groups.reduce((sum, [, count]) => sum + count, 0);
    result.push({ play: { kind, rank: high, power, size: length }, groups, suit: requiredSuit });
  };
  for (const r of [...ranks, 15, 16]) {
    const high = strength(r, level);
    add('single', high, [[r, 1]]);
    add('pair', high, [[r, 2]]);
    if (r > 14) continue;
    add('triple', high, [[r, 3]]);
    for (const p of [...ranks, 15, 16]) if (p !== r) add('threeTwo', high, [[r, 3], [p, 2]]);
    for (let count = 4; count <= 10; count++) add('bomb', high, [[r, count]], count === 4 ? 1 : count === 5 ? 2 : count - 2);
  }
  for (const [kind, count, length] of [['straight', 1, 5], ['pairs', 2, 3], ['triples', 3, 2]] as const) {
    for (let high = length; high <= 14; high++) {
      const groups: [number, number][] = Array.from({ length }, (_, i) => [high - i === 1 ? 14 : high - i, count]);
      add(kind, high, groups);
      if (kind === 'straight') for (const s of suits) add('flush', high, groups, 3, s);
    }
  }
  add('jokers', 0, [[15, 2], [16, 2]], 9);
  result.sort((a, b) => b.play.power - a.play.power || b.play.rank - a.play.rank);
  patternCache.set(level, result);
  return result;
}

function matchPattern(hand: number[], pattern: Pattern, level: number) {
  const wild = hand.filter((id) => eggWild(id, level));
  const matching: number[] = [];
  for (const [r, amount] of pattern.groups) {
    const natural = hand.filter((id) => !eggWild(id, level) && rank(id) === r && (!pattern.suit || suit(id) === pattern.suit)).slice(0, amount);
    const deficit = amount - natural.length;
    if (deficit > wild.length || (deficit && r > 14)) return null;
    matching.push(...natural, ...wild.splice(0, deficit));
  }
  return matching;
}

export function evaluateEggPlay(cards: number[], level: number): EggPlay | null {
  if (!cards.length || new Set(cards).size !== cards.length || cards.some((id) => !Number.isInteger(id) || id < 0 || id >= 108)) return null;
  return patterns(level).find((pattern) => pattern.play.size === cards.length && matchPattern(cards, pattern, level))?.play ?? null;
}

export function beatsEggPlay(play: EggPlay, target?: EggPlay) {
  if (!target) return true;
  if (play.power !== target.power) return play.power > target.power;
  return play.kind === target.kind && play.rank > target.rank;
}

export function eggMoves(hand: number[], level: number, target?: EggPlay) {
  const seen = new Set<string>();
  const moves: { cards: number[]; play: EggPlay }[] = [];
  for (const candidate of patterns(level)) {
    if (!beatsEggPlay(candidate.play, target)) continue;
    const cards = matchPattern(hand, candidate, level);
    if (!cards) continue;
    const key = [...cards].sort((a,b) => a-b).join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    const play = evaluateEggPlay(cards, level);
    if (play && beatsEggPlay(play, target)) moves.push({ cards, play });
  }
  return moves.sort((a,b) => a.play.power - b.play.power || b.cards.length - a.cards.length || a.play.rank - b.play.rank);
}

export function eggSortedHand(cards: number[], level: number, grouped: boolean) {
  const sorted = [...cards].sort((a,b) => strength(rank(a),level) - strength(rank(b),level) || a - b);
  if (!grouped) return sorted;
  const remaining = new Set(sorted);
  const groups: number[] = [];
  const moves = eggMoves(sorted, level).filter(({ play }) => play.power > 0 || play.kind === 'straight');
  for (const { cards: move } of moves.reverse()) {
    if (move.every((id) => remaining.has(id))) {
      groups.push(...move);
      move.forEach((id) => remaining.delete(id));
    }
  }
  return [...groups, ...remaining];
}

export function initialEggState(): EggState {
  return { phase: 'dealing', round: 1, levels: [2, 2], level: 2, turnIndex: 0, counts: [0, 0, 0, 0],
    order: [], passed: [], pile: null, exchanges: [], exchangeIndex: 0, lead: 0, notice: null, wonSide: -1 };
}

export function randomEggIndex(upper: number) {
  const buffer = new Uint32Array(1);
  const ceiling = 2 ** 32 - (2 ** 32 % upper);
  do crypto.getRandomValues(buffer); while (buffer[0] >= ceiling);
  return buffer[0] % upper;
}

export function shuffleEggDeck() {
  const deck = Array.from({ length: 108 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomEggIndex(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function clockwise(from: number, condition: (seat: number) => boolean) {
  for (let i = 1; i <= 4; i++) if (condition((from + i) % 4)) return (from + i) % 4;
  return from;
}

export function eggExchangeChoices(hand: number[], level: number, phase: 'give' | 'return') {
  if (phase === 'return') {
    const low = hand.filter((id) => rank(id) <= 10);
    if (low.length) return low;
    const lowest = Math.min(...hand.map((id) => strength(rank(id), level)));
    return hand.filter((id) => strength(rank(id), level) === lowest);
  }
  const eligible = hand.filter((id) => !eggWild(id, level));
  const highest = Math.max(...eligible.map((id) => strength(rank(id), level)));
  return eligible.filter((id) => strength(rank(id), level) === highest);
}

export function advanceEgg(state: EggState, previous: EggHand[], action: EggAction, deck: number[] = [], first = 0) {
  const next = structuredClone(state);
  let hands = previous.map((hand) => ({ ...hand, cards: [...hand.cards] }));
  const done = () => ({ state: { ...next, counts: hands.map((hand) => hand.cards.length) }, hands });
  const actor = state.turnIndex;
  if ((state.phase === 'dealing' && action.type === 'deal') || (state.phase === 'roundEnd' && action.type === 'next')) {
    if (deck.length !== 108 || new Set(deck).size !== 108) return null;
    hands = seats.map((seat) => ({ cards: deck.slice(seat * 27, seat * 27 + 27), offer: null, revision: 0 }));
    const winner = state.order[0];
    const double = state.order[1] === partner(winner);
    const givers = winner === undefined ? [] : double ? state.order.slice(2) : state.order.slice(3);
    const exempt = givers.flatMap((seat) => hands[seat].cards).filter((id) => rank(id) === 16).length === 2;
    const lead = winner ?? first;
    Object.assign(next, {
      phase: givers.length && !exempt ? 'give' : 'playing', round: state.round + Number(action.type === 'next'),
      level: winner === undefined ? 2 : state.levels[eggSide(winner)], order: [], passed: [], pile: null, wonSide: -1,
      exchanges: givers.map((from, i) => ({ from, to: i === 0 ? lead : partner(lead) })),
      exchangeIndex: 0, notice: exempt ? 'exempt' : null, lead, turnIndex: givers.length && !exempt ? givers[0] : lead,
    });
    if (exempt) next.exchanges = [];
    return done();
  }
  if ((state.phase === 'give' && action.type === 'give') || (state.phase === 'return' && action.type === 'return')) {
    const [card] = action.cards;
    if (action.cards.length !== 1 || !eggExchangeChoices(hands[actor].cards, state.level, state.phase).includes(card)) return null;
    hands[actor].cards = hands[actor].cards.filter((id) => id !== card);
    next.exchangeIndex++;
    if (action.type === 'give') {
      hands[actor].offer = card;
      if (next.exchangeIndex < next.exchanges.length) next.turnIndex = next.exchanges[next.exchangeIndex].from;
      else {
        next.exchanges.sort((a,b) => strength(rank(hands[b.from].offer!), state.level) - strength(rank(hands[a.from].offer!), state.level)
          || (a.from - state.lead + 4) % 4 - (b.from - state.lead + 4) % 4);
        next.exchanges.forEach((entry, i) => {
          entry.to = i === 0 ? state.lead : partner(state.lead);
          hands[entry.to].cards.push(hands[entry.from].offer!);
          hands[entry.from].offer = null;
        });
        next.phase = 'return';
        next.exchangeIndex = 0;
        next.turnIndex = next.exchanges[0].to;
        next.lead = next.exchanges[0].from;
      }
    } else {
      hands[state.exchanges[state.exchangeIndex].from].cards.push(card);
      if (next.exchangeIndex < next.exchanges.length) next.turnIndex = next.exchanges[next.exchangeIndex].to;
      else {
        next.phase = 'playing';
        next.turnIndex = next.lead;
        next.exchangeIndex = 0;
        next.exchanges = [];
      }
    }
    return done();
  }
  if (state.phase !== 'playing') return null;
  if (action.type === 'pass' && state.pile) {
    next.passed.push(actor);
    const leader = state.pile.seat;
    const eligible = (seat: number) => !next.order.includes(seat) && !next.passed.includes(seat) && seat !== leader;
    if (seats.some(eligible)) next.turnIndex = clockwise(actor, eligible);
    else {
      next.pile = null;
      next.passed = [];
      next.turnIndex = !next.order.includes(leader) ? leader : !next.order.includes(partner(leader))
        ? partner(leader) : clockwise(leader, (seat) => !next.order.includes(seat));
    }
    return done();
  }
  if (action.type !== 'play' || !action.cards.every((id) => hands[actor].cards.includes(id))) return null;
  const play = evaluateEggPlay(action.cards, state.level);
  if (!play || !beatsEggPlay(play, state.pile?.play)) return null;
  hands[actor].cards = hands[actor].cards.filter((id) => !action.cards.includes(id));
  next.pile = { seat: actor, cards: action.cards, play };
  next.passed = [];
  if (!hands[actor].cards.length) {
    next.order.push(actor);
    if (next.order.includes(partner(actor)) || next.order.length === 3) {
      next.order.push(...seats.filter((seat) => !next.order.includes(seat)));
      const winner = next.order[0];
      const side = eggSide(winner);
      const gain = 4 - next.order.indexOf(partner(winner));
      next.wonSide = side;
      next.phase = state.levels[side] === 14 && gain >= 2 ? 'summary' : 'roundEnd';
      next.levels[side] = Math.min(14, state.levels[side] + gain);
      return done();
    }
  }
  next.turnIndex = clockwise(actor, (seat) => !next.order.includes(seat));
  return done();
}
