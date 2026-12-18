import { Card } from '../types/game';
import { cardStrength, createDeck, shuffle, strengthToLabel } from './cards';

export interface DaifugoPile {
  cards: Card[];
  count: number;
  strength: number;
  baseValue: number | null; // null when pure joker(s)
  ownerIndex: number;
  ownerName: string;
}

export interface DaifugoEval {
  count: number;
  strength: number;
  baseValue: number | null;
  label: string;
}

export function dealDaifugo(playerCount: number): Card[][] {
  const deck = shuffle(createDeck(true));
  const hands: Card[][] = Array.from({ length: playerCount }, () => []);
  deck.forEach((card, idx) => {
    hands[idx % playerCount].push(card);
  });
  return hands;
}

export function evaluateDaifugo(cards: Card[], reversed: boolean): DaifugoEval | null {
  if (cards.length === 0 || cards.length > 4) return null;
  const nonJokers = cards.filter((c) => c.suit !== 'J');
  if (nonJokers.length === 0) {
    return {
      count: cards.length,
      strength: 13,
      baseValue: null,
      label: cards.length === 2 ? '더블 조커' : '조커',
    };
  }
  const firstVal = nonJokers[0].value;
  if (!nonJokers.every((c) => c.value === firstVal)) return null;

  const strength = cardStrength(nonJokers[0], reversed, true);
  const rankLabel = strengthToLabel(strength, reversed);
  const kind =
    cards.length === 1
      ? ''
      : cards.length === 2
        ? ' 페어'
        : cards.length === 3
          ? ' 트리플'
          : ' 포카드';
  return {
    count: cards.length,
    strength,
    baseValue: firstVal,
    label: `${rankLabel}${kind}`,
  };
}

export function canPlayDaifugo(
  selected: Card[],
  pile: DaifugoPile | null,
  reversed: boolean
): boolean {
  const ev = evaluateDaifugo(selected, reversed);
  if (!ev) return false;
  if (!pile) return true;
  if (ev.count !== pile.count) return false;
  const pileStrength =
    pile.baseValue === null
      ? 13
      : cardStrength(
          { id: 'tmp', suit: 'S', value: pile.baseValue, label: '' },
          reversed,
          true
        );
  return ev.strength > pileStrength;
}

export function isEightCut(cards: Card[], reversed: boolean): boolean {
  const ev = evaluateDaifugo(cards, reversed);
  return Boolean(ev && ev.baseValue === 8);
}

export function isRevolution(cards: Card[], reversed: boolean): boolean {
  const ev = evaluateDaifugo(cards, reversed);
  return Boolean(ev && ev.count >= 4);
}

export function findAllValidDaifugoMoves(
  hand: Card[],
  pile: DaifugoPile | null,
  reversed: boolean
): Card[][] {
  const moves: Card[][] = [];
  const jokers = hand.filter((c) => c.suit === 'J');
  const groups = new Map<number, Card[]>();
  for (const c of hand) {
    if (c.suit !== 'J') {
      const list = groups.get(c.value) ?? [];
      list.push(c);
      groups.set(c.value, list);
    }
  }

  const targetCounts = pile ? [pile.count] : [1, 2, 3, 4];

  for (const count of targetCounts) {
    // Non-joker groups with 0..jokers.length wildcards
    for (const cards of groups.values()) {
      for (let useJ = 0; useJ <= Math.min(jokers.length, count - 1); useJ++) {
        const need = count - useJ;
        if (need >= 1 && cards.length >= need) {
          const combo = [...cards.slice(0, need), ...jokers.slice(0, useJ)];
          if (canPlayDaifugo(combo, pile, reversed)) {
            moves.push(combo);
          }
        }
      }
    }
    // Pure jokers
    if (count <= jokers.length) {
      const combo = jokers.slice(0, count);
      if (canPlayDaifugo(combo, pile, reversed)) {
        moves.push(combo);
      }
    }
  }

  // Sort weakest first, saving jokers when possible
  moves.sort((a, b) => {
    const ea = evaluateDaifugo(a, reversed)!;
    const eb = evaluateDaifugo(b, reversed)!;
    const ja = a.filter((c) => c.suit === 'J').length;
    const jb = b.filter((c) => c.suit === 'J').length;
    if (ja !== jb) return ja - jb;
    if (ea.strength !== eb.strength) return ea.strength - eb.strength;
    return b.length - a.length;
  });

  return moves;
}

export function getPlayableDaifugoCardIds(
  hand: Card[],
  pile: DaifugoPile | null,
  reversed: boolean
): Set<string> {
  if (!pile) return new Set(hand.map((c) => c.id));
  const playable = new Set<string>();
  const moves = findAllValidDaifugoMoves(hand, pile, reversed);
  const validValues = new Set<number>();
  let anyJoker = false;

  for (const move of moves) {
    for (const c of move) {
      if (c.suit === 'J') anyJoker = true;
      else validValues.add(c.value);
    }
  }

  for (const c of hand) {
    if (c.suit === 'J' ? anyJoker : validValues.has(c.value)) {
      playable.add(c.id);
    }
  }
  return playable;
}

export function chooseBotDaifugoPlay(
  hand: Card[],
  pile: DaifugoPile | null,
  reversed: boolean
): Card[] | null {
  const moves = findAllValidDaifugoMoves(hand, pile, reversed);
  if (moves.length === 0) return null;

  // When leading, prefer shedding natural pairs/triples without spending jokers
  if (!pile) {
    const natural = moves.filter((m) => m.every((c) => c.suit !== 'J'));
    const pool = natural.length > 0 ? natural : moves;
    // Prefer shedding 4-of-a-kind if hand is weak, otherwise lowest multi-card or single
    const multi = pool.filter((m) => m.length >= 2 && m.length <= 3);
    if (multi.length > 0) {
      const ev = evaluateDaifugo(multi[0], reversed)!;
      if (ev.strength <= 9 || hand.length <= 5) return multi[0];
    }
    return pool[0];
  }

  // Responding to pile: avoid blowing a single joker if we still have lots of cards and pile is weak
  const best = moves[0];
  const usesJoker = best.some((c) => c.suit === 'J');
  if (usesJoker && hand.length > 6 && pile.strength < 10) {
    return null;
  }
  return best;
}

export function getDaifugoClasses(totalPlayers: number): string[] {
  if (totalPlayers === 3) return ['대부호', '평민', '대빈민'];
  if (totalPlayers === 4) return ['대부호', '부호', '빈민', '대빈민'];
  if (totalPlayers === 5) return ['대부호', '부호', '평민', '빈민', '대빈민'];
  return ['대부호', '부호', '상민', '평민', '빈민', '대빈민'];
}
