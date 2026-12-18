import { Card } from '../types/game';
import { cardStrength, createDeck, shuffle, strengthToLabel } from './cards';

export type DoudizhuComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'triple1'
  | 'triple2'
  | 'straight'
  | 'pairStraight'
  | 'bomb'
  | 'rocket';

export interface DoudizhuEval {
  type: DoudizhuComboType;
  mainRank: number; // climbing strength (0=3 .. 12=2, 13=SJ, 14=BJ)
  count: number;
  label: string;
  isBomb: boolean;
}

export interface DoudizhuPile {
  cards: Card[];
  eval: DoudizhuEval;
  ownerIndex: number;
  ownerName: string;
}

export function dealDoudizhu(): { hands: [Card[], Card[], Card[]]; kitty: Card[] } {
  const deck = shuffle(createDeck(true));
  return {
    hands: [deck.slice(0, 17), deck.slice(17, 34), deck.slice(34, 51)],
    kitty: deck.slice(51, 54),
  };
}

function s(card: Card): number {
  return cardStrength(card, false, false);
}

export function evaluateDoudizhu(cards: Card[]): DoudizhuEval | null {
  const n = cards.length;
  if (n === 0) return null;

  const counts = new Map<number, number>();
  for (const c of cards) {
    const r = s(c);
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const entries = Array.from(counts.entries()).sort((a, b) => a[0] - b[0]);

  if (n === 1) {
    const r = entries[0][0];
    return { type: 'single', mainRank: r, count: 1, label: strengthToLabel(r), isBomb: false };
  }

  if (n === 2) {
    if (counts.has(13) && counts.has(14)) {
      return { type: 'rocket', mainRank: 99, count: 2, label: '로켓 폭탄!', isBomb: true };
    }
    if (entries.length === 1 && entries[0][1] === 2) {
      const r = entries[0][0];
      return { type: 'pair', mainRank: r, count: 2, label: `${strengthToLabel(r)} 페어`, isBomb: false };
    }
    return null;
  }

  if (n === 3) {
    if (entries.length === 1 && entries[0][1] === 3) {
      const r = entries[0][0];
      return { type: 'triple', mainRank: r, count: 3, label: `${strengthToLabel(r)} 트리플`, isBomb: false };
    }
    return null;
  }

  if (n === 4) {
    if (entries.length === 1 && entries[0][1] === 4) {
      const r = entries[0][0];
      return { type: 'bomb', mainRank: r, count: 4, label: `${strengthToLabel(r)} 폭탄!`, isBomb: true };
    }
    const triple = entries.find(([, cnt]) => cnt === 3);
    if (triple && entries.length === 2) {
      return {
        type: 'triple1',
        mainRank: triple[0],
        count: 4,
        label: `${strengthToLabel(triple[0])} 트리플+1`,
        isBomb: false,
      };
    }
    return null;
  }

  if (n === 5) {
    const triple = entries.find(([, cnt]) => cnt === 3);
    const pair = entries.find(([, cnt]) => cnt === 2);
    if (triple && pair && entries.length === 2) {
      return {
        type: 'triple2',
        mainRank: triple[0],
        count: 5,
        label: `${strengthToLabel(triple[0])} 풀하우스`,
        isBomb: false,
      };
    }
  }

  // Straight (5+ consecutive singles, <= A=11)
  if (n >= 5 && entries.length === n && entries[entries.length - 1][0] <= 11) {
    let ok = true;
    for (let i = 1; i < entries.length; i++) {
      if (entries[i][0] !== entries[i - 1][0] + 1) {
        ok = false;
        break;
      }
    }
    if (ok) {
      const high = entries[entries.length - 1][0];
      return {
        type: 'straight',
        mainRank: high,
        count: n,
        label: `${strengthToLabel(entries[0][0])}~${strengthToLabel(high)} 스트레이트`,
        isBomb: false,
      };
    }
  }

  // Consecutive pairs (3+ pairs, <= A=11)
  if (n >= 6 && n % 2 === 0 && entries.length === n / 2 && entries.every(([, cnt]) => cnt === 2)) {
    if (entries[entries.length - 1][0] <= 11) {
      let ok = true;
      for (let i = 1; i < entries.length; i++) {
        if (entries[i][0] !== entries[i - 1][0] + 1) {
          ok = false;
          break;
        }
      }
      if (ok) {
        const high = entries[entries.length - 1][0];
        return {
          type: 'pairStraight',
          mainRank: high,
          count: n,
          label: `${strengthToLabel(entries[0][0])}~${strengthToLabel(high)} 연페어`,
          isBomb: false,
        };
      }
    }
  }

  return null;
}

export function canBeatDoudizhu(ev: DoudizhuEval, pile: DoudizhuPile | null): boolean {
  if (!pile) return true;
  if (ev.type === 'rocket') return true;
  if (pile.eval.type === 'rocket') return false;
  if (ev.type === 'bomb') {
    if (pile.eval.type !== 'bomb') return true;
    return ev.mainRank > pile.eval.mainRank;
  }
  return ev.type === pile.eval.type && ev.count === pile.eval.count && ev.mainRank > pile.eval.mainRank;
}

function groupByStrength(hand: Card[]): Map<number, Card[]> {
  const map = new Map<number, Card[]>();
  for (const c of hand) {
    const r = s(c);
    const list = map.get(r) ?? [];
    list.push(c);
    map.set(r, list);
  }
  return map;
}

export function findAllValidDoudizhuMoves(hand: Card[], pile: DoudizhuPile | null): Card[][] {
  const groups = groupByStrength(hand);
  const ranks = Array.from(groups.keys()).sort((a, b) => a - b);
  const results: Card[][] = [];

  const pushIfBeats = (cards: Card[]) => {
    const ev = evaluateDoudizhu(cards);
    if (ev && canBeatDoudizhu(ev, pile)) {
      results.push(cards);
    }
  };

  const want = pile?.eval.type;

  // Singles
  if (!want || want === 'single') {
    for (const r of ranks) {
      pushIfBeats([groups.get(r)![0]]);
    }
  }
  // Pairs
  if (!want || want === 'pair') {
    for (const r of ranks) {
      const g = groups.get(r)!;
      if (g.length >= 2) pushIfBeats(g.slice(0, 2));
    }
  }
  // Triples
  if (!want || want === 'triple') {
    for (const r of ranks) {
      const g = groups.get(r)!;
      if (g.length >= 3) pushIfBeats(g.slice(0, 3));
    }
  }
  // Triple + 1
  if (!want || want === 'triple1') {
    for (const r of ranks) {
      const g = groups.get(r)!;
      if (g.length >= 3) {
        const kickerRank = ranks.find((kr) => kr !== r && (groups.get(kr)?.length ?? 0) === 1) ?? ranks.find((kr) => kr !== r);
        if (kickerRank !== undefined) {
          pushIfBeats([...g.slice(0, 3), groups.get(kickerRank)![0]]);
        }
      }
    }
  }
  // Triple + 2
  if (!want || want === 'triple2') {
    for (const r of ranks) {
      const g = groups.get(r)!;
      if (g.length >= 3) {
        const pairRank = ranks.find((pr) => pr !== r && (groups.get(pr)?.length ?? 0) === 2) ?? ranks.find((pr) => pr !== r && (groups.get(pr)?.length ?? 0) >= 2);
        if (pairRank !== undefined) {
          pushIfBeats([...g.slice(0, 3), ...groups.get(pairRank)!.slice(0, 2)]);
        }
      }
    }
  }
  // Straights
  if (!want || want === 'straight') {
    const seqRanks = ranks.filter((r) => r <= 11);
    const minLen = want === 'straight' && pile ? pile.eval.count : 5;
    const maxLen = want === 'straight' && pile ? pile.eval.count : Math.min(seqRanks.length, 12);
    for (let len = minLen; len <= maxLen; len++) {
      for (let start = 0; start <= 12 - len; start++) {
        let ok = true;
        const combo: Card[] = [];
        for (let k = 0; k < len; k++) {
          const g = groups.get(start + k);
          if (!g) {
            ok = false;
            break;
          }
          combo.push(g[0]);
        }
        if (ok) pushIfBeats(combo);
      }
    }
  }
  // Consecutive pairs
  if (!want || want === 'pairStraight') {
    const minPairs = want === 'pairStraight' && pile ? pile.eval.count / 2 : 3;
    const maxPairs = want === 'pairStraight' && pile ? pile.eval.count / 2 : 8;
    for (let len = minPairs; len <= maxPairs; len++) {
      for (let start = 0; start <= 12 - len; start++) {
        let ok = true;
        const combo: Card[] = [];
        for (let k = 0; k < len; k++) {
          const g = groups.get(start + k);
          if (!g || g.length < 2) {
            ok = false;
            break;
          }
          combo.push(g[0], g[1]);
        }
        if (ok) pushIfBeats(combo);
      }
    }
  }

  // Bombs
  for (const r of ranks) {
    const g = groups.get(r)!;
    if (g.length === 4) {
      pushIfBeats(g.slice(0, 4));
    }
  }
  // Rocket
  if (groups.has(13) && groups.has(14)) {
    pushIfBeats([groups.get(13)![0], groups.get(14)![0]]);
  }

  return results;
}

export function getPlayableDoudizhuCardIds(hand: Card[], pile: DoudizhuPile | null): Set<string> {
  if (!pile) return new Set(hand.map((c) => c.id));
  const moves = findAllValidDoudizhuMoves(hand, pile);
  const validRanks = new Set<number>();
  for (const m of moves) {
    for (const c of m) validRanks.add(s(c));
  }
  const set = new Set<string>();
  for (const c of hand) {
    if (validRanks.has(s(c))) set.add(c.id);
  }
  return set;
}

export function decideBotBid(hand: Card[], currentHighBid: number): number {
  let score = 0;
  const groups = groupByStrength(hand);
  if (groups.has(14)) score += 3;
  if (groups.has(13)) score += 2;
  score += (groups.get(12)?.length ?? 0) * 1.6;
  score += (groups.get(11)?.length ?? 0) * 0.7;
  for (const g of groups.values()) {
    if (g.length === 4) score += 4;
  }
  let target = 0;
  if (score >= 9) target = 3;
  else if (score >= 6.5) target = 2;
  else if (score >= 4.2) target = 1;
  return target > currentHighBid ? target : 0;
}

export function chooseBotDoudizhuPlay(
  hand: Card[],
  pile: DoudizhuPile | null,
  isTeammateLeading: boolean
): Card[] | null {
  const moves = findAllValidDoudizhuMoves(hand, pile);
  if (moves.length === 0) return null;

  // Don't crush a teammate's already strong play
  if (pile && isTeammateLeading && pile.eval.mainRank >= 9 && hand.length > 2) {
    return null;
  }

  const nonBombs = moves.filter((m) => !evaluateDoudizhu(m)?.isBomb);
  const bombs = moves.filter((m) => evaluateDoudizhu(m)?.isBomb);

  if (!pile) {
    // Prefer shedding multi-card combos first (straight / pairStraight / triple1 / triple2 / pair)
    const priority: DoudizhuComboType[] = ['straight', 'pairStraight', 'triple2', 'triple1', 'triple', 'pair', 'single'];
    for (const t of priority) {
      const candidates = nonBombs.filter((m) => evaluateDoudizhu(m)?.type === t);
      if (candidates.length > 0) {
        candidates.sort((a, b) => (evaluateDoudizhu(a)!.mainRank - evaluateDoudizhu(b)!.mainRank));
        const ev = evaluateDoudizhu(candidates[0])!;
        if (ev.mainRank <= 10 || nonBombs.length <= 2) return candidates[0];
      }
    }
    return nonBombs[0] ?? bombs[0];
  }

  if (nonBombs.length > 0) {
    nonBombs.sort((a, b) => evaluateDoudizhu(a)!.mainRank - evaluateDoudizhu(b)!.mainRank);
    if (isTeammateLeading && evaluateDoudizhu(nonBombs[0])!.mainRank >= 10) return null;
    return nonBombs[0];
  }

  // Use bomb only when contesting opponents meaningfully or near finishing
  if (bombs.length > 0 && !isTeammateLeading) {
    if (hand.length <= 7 || pile.eval.mainRank >= 10 || pile.eval.count >= 4) {
      return bombs[0];
    }
  }
  return null;
}
