import { Card, CardSortMode, Suit } from '../types/game';

const SUITS: Suit[] = ['C', 'D', 'H', 'S'];
const SUIT_ORDER: Record<Suit, number> = { C: 0, D: 1, H: 2, S: 3, J: 4 };

export function valueToLabel(value: number): string {
  if (value === 1) return 'A';
  if (value === 11) return 'J';
  if (value === 12) return 'Q';
  if (value === 13) return 'K';
  if (value === 14) return '소조커';
  if (value === 15) return '대조커';
  return String(value);
}

export function createDeck(includeJokers = true): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let value = 1; value <= 13; value++) {
      deck.push({
        id: `${suit}-${value}`,
        suit,
        value,
        label: valueToLabel(value),
      });
    }
  }
  if (includeJokers) {
    deck.push({ id: 'J-14', suit: 'J', value: 14, label: '소조커' });
    deck.push({ id: 'J-15', suit: 'J', value: 15, label: '대조커' });
  }
  return deck;
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Climbing-game base strength:
 * 3=0, 4=1, ..., 10=7, J=8, Q=9, K=10, A=11, 2=12, SmallJoker=13, BigJoker=14.
 * When reversed (Daifugo revolution), 3..2 invert while Jokers remain strongest.
 */
export function cardStrength(card: Card, reversed = false, equalJokers = false): number {
  if (card.suit === 'J') {
    if (equalJokers) return 13;
    return card.value === 15 ? 14 : 13;
  }
  let base: number;
  if (card.value === 1) base = 11;
  else if (card.value === 2) base = 12;
  else base = card.value - 3; // 3 -> 0 ... 13 -> 10

  return reversed ? 12 - base : base;
}

export function sortHand(
  hand: Card[],
  mode: CardSortMode,
  reversed = false,
  equalJokers = false
): Card[] {
  const copy = [...hand];
  if (mode === 'rank') {
    return copy.sort((a, b) => {
      const diff = cardStrength(a, reversed, equalJokers) - cardStrength(b, reversed, equalJokers);
      if (diff !== 0) return diff;
      return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    });
  }

  // Group by count descending (4, 3, 2, 1), keeping jokers together cleanly
  const counts = new Map<number, number>();
  for (const c of copy) {
    const key = equalJokers && c.suit === 'J' ? 14 : c.value;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return copy.sort((a, b) => {
    const ka = equalJokers && a.suit === 'J' ? 14 : a.value;
    const kb = equalJokers && b.suit === 'J' ? 14 : b.value;
    const ca = counts.get(ka) ?? 1;
    const cb = counts.get(kb) ?? 1;
    if (ca !== cb) return cb - ca;
    const diff = cardStrength(a, reversed, equalJokers) - cardStrength(b, reversed, equalJokers);
    if (diff !== 0) return diff;
    return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
  });
}

export function strengthToLabel(strength: number, reversed = false): string {
  if (strength >= 14) return '대조커';
  if (strength === 13) return '조커';
  const base = reversed ? 12 - strength : strength;
  if (base === 11) return 'A';
  if (base === 12) return '2';
  return valueToLabel(base + 3);
}
