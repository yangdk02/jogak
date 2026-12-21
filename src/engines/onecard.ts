import { Card, Suit } from '../types/game';
import { createDeck, shuffle } from './cards';

export type OneCardSuit = 'S' | 'D' | 'H' | 'C';
export type OneCardFinishReason = 'empty' | 'last_standing' | 'deck_empty';

export const ONE_CARD_START_HAND = 7;
export const ONE_CARD_DANGER_LIMIT = 13;
export const ONE_CARD_BANKRUPT_LIMIT = 16;
export const ONE_CARD_SUITS: OneCardSuit[] = ['S', 'D', 'H', 'C'];

export const ONE_CARD_SUIT_SYMBOL: Record<OneCardSuit, string> = {
  S: '♠',
  D: '♦',
  H: '♥',
  C: '♣',
};

export const ONE_CARD_SUIT_NAME: Record<OneCardSuit, string> = {
  S: '스페이드',
  D: '다이아',
  H: '하트',
  C: '클로버',
};

export interface OneCardState {
  gameId: number;
  phase: 'playing' | 'summary';
  direction: 1 | -1;
  turnIndex: number;
  currentSuit: OneCardSuit;
  suitChangedBySeven: boolean;
  topCard: Card;
  deck: Card[];
  discardPile: Card[];
  attackStack: number;
  attackTier: number; // 0=none, 1=2, 2=A(D/H/C), 3=S_A, 4=BW Joker, 5=Color Joker
  lastAttackWasJoker: boolean;
  freePlayAfterJoker: boolean;
  pendingSuitSelect: boolean;
  pendingKFollowUp: boolean;
  hands: Card[][];
  saidOneCard: boolean[];
  oneCardWindowIndex: number | null;
  bankrupt: boolean[];
  lastAction: string[];
  winnerIndex: number | null;
  finishReason: OneCardFinishReason | null;
  oneCardCallsByMe: number;
}

export function isOneCardSpecialOrJoker(card: Card): boolean {
  if (card.suit === 'J') return true;
  return card.value === 1 || card.value === 2 || card.value === 3 || card.value === 7 || card.value >= 11;
}

export function getOneCardAttackTier(card: Card): number {
  if (card.suit === 'J') return card.value === 15 ? 5 : 4;
  if (card.suit === 'S' && card.value === 1) return 3;
  if (card.value === 1) return 2;
  if (card.value === 2) return 1;
  return 0;
}

export function getOneCardAttackAmount(card: Card): number {
  if (card.suit === 'J') return card.value === 15 ? 7 : 5;
  if (card.suit === 'S' && card.value === 1) return 5;
  if (card.value === 1) return 3;
  if (card.value === 2) return 2;
  return 0;
}

export function isOneCardDefense(card: Card): boolean {
  return card.suit !== 'J' && card.value === 3;
}

export function formatOneCardLabel(card: Card): string {
  if (card.suit === 'J') return card.value === 15 ? '컬러 조커' : '흑백 조커';
  const sym = ONE_CARD_SUIT_SYMBOL[card.suit as OneCardSuit] ?? '';
  return `${sym}${card.label}`;
}

export function sortOneCardHand(hand: Card[]): Card[] {
  const suitOrder: Record<Suit, number> = { S: 0, D: 1, H: 2, C: 3, J: 4 };
  return [...hand].sort((a, b) => {
    if (suitOrder[a.suit] !== suitOrder[b.suit]) return suitOrder[a.suit] - suitOrder[b.suit];
    return a.value - b.value;
  });
}

export function dealOneCard(seatCount: number): {
  hands: Card[][];
  deck: Card[];
  discardPile: Card[];
  topCard: Card;
  currentSuit: OneCardSuit;
} {
  const count = Math.min(6, Math.max(2, seatCount));
  let pool = shuffle(createDeck(true));
  const hands: Card[][] = Array.from({ length: count }, () => []);
  for (let r = 0; r < ONE_CARD_START_HAND; r++) {
    for (let i = 0; i < count; i++) {
      const card = pool.pop();
      if (card) hands[i].push(card);
    }
  }
  // Pick a regular number card (4,5,6,8,9,10) as the first open discard card
  let openIdx = pool.findIndex((c) => !isOneCardSpecialOrJoker(c));
  if (openIdx < 0) {
    // Fallback shouldn't happen with 54 cards and <=6 players, reshuffle safety
    pool = shuffle(pool);
    openIdx = Math.max(0, pool.length - 1);
  }
  const [topCard] = pool.splice(openIdx, 1);
  const deck = shuffle(pool);
  const currentSuit: OneCardSuit =
    topCard.suit === 'J' ? 'S' : (topCard.suit as OneCardSuit);
  return {
    hands: hands.map(sortOneCardHand),
    deck,
    discardPile: [topCard],
    topCard,
    currentSuit,
  };
}

export function createInitialOneCardState(seatCount: number, gameId = 1): OneCardState {
  const count = Math.min(6, Math.max(2, seatCount));
  const dealt = dealOneCard(count);
  return {
    gameId,
    phase: 'playing',
    direction: 1,
    turnIndex: Math.floor(Math.random() * count),
    currentSuit: dealt.currentSuit,
    suitChangedBySeven: false,
    topCard: dealt.topCard,
    deck: dealt.deck,
    discardPile: dealt.discardPile,
    attackStack: 0,
    attackTier: 0,
    lastAttackWasJoker: false,
    freePlayAfterJoker: false,
    pendingSuitSelect: false,
    pendingKFollowUp: false,
    hands: dealt.hands,
    saidOneCard: Array.from({ length: count }, () => false),
    oneCardWindowIndex: null,
    bankrupt: Array.from({ length: count }, () => false),
    lastAction: Array.from({ length: count }, () => ''),
    winnerIndex: null,
    finishReason: null,
    oneCardCallsByMe: 0,
  };
}

export function countAlivePlayers(bankrupt: boolean[]): number {
  return bankrupt.filter((b) => !b).length;
}

export function nextAlivePlayer(
  from: number,
  direction: 1 | -1,
  bankrupt: boolean[],
  steps = 1
): number {
  const n = bankrupt.length;
  if (n === 0) return 0;
  let cur = from;
  for (let s = 0; s < steps; s++) {
    for (let i = 1; i <= n; i++) {
      const candidate = (cur + direction * i + n * 4) % n;
      if (!bankrupt[candidate]) {
        cur = candidate;
        break;
      }
    }
  }
  return cur;
}

export function validateOneCardPlay(card: Card, state: OneCardState): boolean {
  if (state.phase !== 'playing') return false;
  if (state.pendingSuitSelect) return false;

  // Attack chain / defense state
  if (state.attackStack > 0) {
    if (isOneCardDefense(card)) {
      // 3 defends only 2 (tier 1) and regular A (tier 2), matching current suit
      return state.attackTier <= 2 && card.suit === state.currentSuit;
    }
    const tier = getOneCardAttackTier(card);
    if (tier === 0) return false;
    if (card.suit === 'J') {
      // BW Joker chains 2, A, S_A; Color Joker chains 2, A, S_A, BW Joker; nothing defends Color Joker
      return card.value === 15 ? state.attackTier < 5 : state.attackTier < 4;
    }
    if (tier < state.attackTier) return false;
    return card.suit === state.currentSuit || card.value === state.topCard.value;
  }

  // K follow-up: must match current suit or K (or play Joker)
  if (state.pendingKFollowUp) {
    return card.suit === 'J' || card.suit === state.currentSuit || card.value === 13;
  }

  // After a Joker attack is resolved, next player can play any card
  if (state.freePlayAfterJoker) return true;

  // Normal state
  if (card.suit === 'J') return true;
  return card.suit === state.currentSuit || card.value === state.topCard.value;
}

export function getPlayableOneCardIds(hand: Card[], state: OneCardState): Set<string> {
  const ids = new Set<string>();
  for (const card of hand) {
    if (validateOneCardPlay(card, state)) ids.add(card.id);
  }
  return ids;
}

function drawFromDeckWithReshuffle(
  deckInput: Card[],
  discardInput: Card[],
  count: number
): { drawn: Card[]; deck: Card[]; discardPile: Card[]; exhausted: boolean; reshuffled: boolean } {
  let deck = [...deckInput];
  let discardPile = [...discardInput];
  const drawn: Card[] = [];
  let exhausted = false;
  let reshuffled = false;

  for (let i = 0; i < count; i++) {
    if (deck.length === 0) {
      if (discardPile.length <= 1) {
        exhausted = true;
        break;
      }
      const top = discardPile[discardPile.length - 1];
      const rest = discardPile.slice(0, -1);
      deck = shuffle(rest);
      discardPile = [top];
      reshuffled = true;
    }
    const card = deck.pop();
    if (!card) {
      exhausted = true;
      break;
    }
    drawn.push(card);
  }

  return { drawn, deck, discardPile, exhausted, reshuffled };
}

function pickLowestHandWinner(hands: Card[][], bankrupt: boolean[], startFrom: number): number {
  const n = hands.length;
  let bestIdx = 0;
  let bestCount = Number.POSITIVE_INFINITY;
  for (let offset = 0; offset < n; offset++) {
    const idx = (startFrom + offset) % n;
    if (bankrupt[idx]) continue;
    if (hands[idx].length < bestCount) {
      bestCount = hands[idx].length;
      bestIdx = idx;
    }
  }
  return bestIdx;
}

export interface OneCardTransitionResult {
  state: OneCardState;
  callout?: { text: string; tone: 'gold' | 'red' | 'sky' };
  soundEvent?: 'cardPlay' | 'cardSelect' | 'clear' | 'bomb' | 'win' | 'lose';
  log?: string;
}

export function applyOneCardPlay(
  prev: OneCardState,
  playerIndex: number,
  cardId: string,
  playerName: string
): OneCardTransitionResult | null {
  if (prev.phase !== 'playing' || prev.turnIndex !== playerIndex || prev.bankrupt[playerIndex]) {
    return null;
  }
  const hand = prev.hands[playerIndex] ?? [];
  const cardIdx = hand.findIndex((c) => c.id === cardId);
  if (cardIdx < 0) return null;
  const card = hand[cardIdx];
  if (!validateOneCardPlay(card, prev)) return null;

  const nextHands = prev.hands.map((h, i) => (i === playerIndex ? h.filter((c) => c.id !== cardId) : h));
  const nextDiscard = [...prev.discardPile, card];
  const nextLastAction = prev.lastAction.map((a, i) => (i === playerIndex ? '' : a));
  const nextSaid = [...prev.saidOneCard];
  const myNewCount = nextHands[playerIndex].length;

  let nextWindow: number | null = null;
  if (myNewCount === 1) {
    nextSaid[playerIndex] = false;
    nextWindow = playerIndex;
  } else {
    nextSaid[playerIndex] = false;
  }

  const cardLabel = formatOneCardLabel(card);
  const baseState: OneCardState = {
    ...prev,
    hands: nextHands,
    discardPile: nextDiscard,
    topCard: card,
    freePlayAfterJoker: false,
    pendingKFollowUp: false,
    pendingSuitSelect: false,
    suitChangedBySeven: false,
    saidOneCard: nextSaid,
    oneCardWindowIndex: nextWindow,
    lastAction: nextLastAction,
  };

  // Last card immediate win (including attack/special cards)
  if (myNewCount === 0) {
    baseState.lastAction[playerIndex] = `${cardLabel} 마무리!`;
    return {
      state: {
        ...baseState,
        currentSuit: card.suit === 'J' ? prev.currentSuit : (card.suit as OneCardSuit),
        attackStack: 0,
        attackTier: 0,
        lastAttackWasJoker: false,
        phase: 'summary',
        winnerIndex: playerIndex,
        finishReason: 'empty',
        oneCardWindowIndex: null,
      },
      callout: { text: `${playerName} 승리!`, tone: 'gold' },
      soundEvent: 'win',
      log: `${playerName}님이 ${cardLabel} 카드로 먼저 손패를 비워 승리했습니다!`,
    };
  }

  // Defense with 3 during attack
  if (prev.attackStack > 0 && isOneCardDefense(card)) {
    const nextTurn = nextAlivePlayer(playerIndex, prev.direction, prev.bankrupt, 1);
    baseState.lastAction[playerIndex] = `${cardLabel} 방어!`;
    return {
      state: {
        ...baseState,
        currentSuit: card.suit as OneCardSuit,
        attackStack: 0,
        attackTier: 0,
        lastAttackWasJoker: false,
        turnIndex: nextTurn,
      },
      callout: { text: '3으로 공격 방어!', tone: 'sky' },
      soundEvent: 'clear',
      log: `${playerName}님이 ${cardLabel}로 누적 공격(+${prev.attackStack})을 방어했습니다.`,
    };
  }

  // Attack cards (2, A, S_A, BW Joker, Color Joker)
  const attackAmt = getOneCardAttackAmount(card);
  if (attackAmt > 0) {
    const total = prev.attackStack + attackAmt;
    const tier = getOneCardAttackTier(card);
    const nextTurn = nextAlivePlayer(playerIndex, prev.direction, prev.bankrupt, 1);
    baseState.lastAction[playerIndex] = `${cardLabel} (+${total})`;
    return {
      state: {
        ...baseState,
        currentSuit: card.suit === 'J' ? prev.currentSuit : (card.suit as OneCardSuit),
        attackStack: total,
        attackTier: tier,
        lastAttackWasJoker: card.suit === 'J',
        turnIndex: nextTurn,
      },
      callout: {
        text: card.suit === 'J' ? `${cardLabel}! +${total}장` : `공격! +${total}장`,
        tone: 'red',
      },
      soundEvent: card.suit === 'J' || tier >= 3 ? 'bomb' : 'cardPlay',
      log: `${playerName}님이 ${cardLabel} 공격을 냈습니다. (누적 +${total}장)`,
    };
  }

  const suit = card.suit as OneCardSuit;

  // 7: Suit change
  if (card.value === 7) {
    baseState.lastAction[playerIndex] = `${cardLabel} 문양 선택`;
    return {
      state: {
        ...baseState,
        currentSuit: suit,
        pendingSuitSelect: true,
        turnIndex: playerIndex,
      },
      callout: { text: '문양을 선택하세요!', tone: 'gold' },
      soundEvent: 'cardPlay',
      log: `${playerName}님이 ${cardLabel}을 냈습니다. 다음 문양을 고르는 중입니다.`,
    };
  }

  // J: Jump
  if (card.value === 11) {
    const skipped = nextAlivePlayer(playerIndex, prev.direction, prev.bankrupt, 1);
    const nextTurn = nextAlivePlayer(playerIndex, prev.direction, prev.bankrupt, 2);
    baseState.lastAction[playerIndex] = `${cardLabel} 점프!`;
    return {
      state: {
        ...baseState,
        currentSuit: suit,
        turnIndex: nextTurn,
      },
      callout: { text: '점프! 1턴 건너뛰기', tone: 'gold' },
      soundEvent: 'clear',
      log: `${playerName}님이 ${cardLabel} 점프를 사용해 다음 차례(${skipped + 1}번)를 건너뛰었습니다.`,
    };
  }

  // Q: Reverse (in 2 alive players, acts like J)
  if (card.value === 12) {
    const nextDir: 1 | -1 = prev.direction === 1 ? -1 : 1;
    const alive = countAlivePlayers(prev.bankrupt);
    const nextTurn = alive === 2 ? playerIndex : nextAlivePlayer(playerIndex, nextDir, prev.bankrupt, 1);
    baseState.lastAction[playerIndex] = alive === 2 ? `${cardLabel} 한 번 더!` : `${cardLabel} 리버스!`;
    return {
      state: {
        ...baseState,
        currentSuit: suit,
        direction: nextDir,
        turnIndex: nextTurn,
      },
      callout: { text: alive === 2 ? '리버스! 한 번 더' : '리버스! 방향 반전', tone: 'gold' },
      soundEvent: 'clear',
      log:
        alive === 2
          ? `${playerName}님이 ${cardLabel}를 내어 1턴을 더 얻었습니다.`
          : `${playerName}님이 ${cardLabel}를 내어 진행 방향이 반전되었습니다.`,
    };
  }

  // K: One more card
  if (card.value === 13) {
    baseState.lastAction[playerIndex] = `${cardLabel} 한 장 더!`;
    return {
      state: {
        ...baseState,
        currentSuit: suit,
        pendingKFollowUp: true,
        turnIndex: playerIndex,
      },
      callout: { text: 'K! 한 장 더 내기', tone: 'gold' },
      soundEvent: 'cardPlay',
      log: `${playerName}님이 ${cardLabel}를 내어 한 장 더 낼 수 있습니다.`,
    };
  }

  // Regular card (3 outside attack, 4,5,6,8,9,10)
  const nextTurn = nextAlivePlayer(playerIndex, prev.direction, prev.bankrupt, 1);
  baseState.lastAction[playerIndex] = cardLabel;
  return {
    state: {
      ...baseState,
      currentSuit: suit,
      turnIndex: nextTurn,
    },
    soundEvent: 'cardPlay',
  };
}

export function applyOneCardSuitSelect(
  prev: OneCardState,
  playerIndex: number,
  suit: OneCardSuit,
  playerName: string
): OneCardTransitionResult | null {
  if (prev.phase !== 'playing' || !prev.pendingSuitSelect || prev.turnIndex !== playerIndex) {
    return null;
  }
  const nextTurn = nextAlivePlayer(playerIndex, prev.direction, prev.bankrupt, 1);
  const nextLastAction = [...prev.lastAction];
  nextLastAction[playerIndex] = `→ ${ONE_CARD_SUIT_SYMBOL[suit]} 변경`;
  return {
    state: {
      ...prev,
      currentSuit: suit,
      suitChangedBySeven: true,
      pendingSuitSelect: false,
      turnIndex: nextTurn,
      lastAction: nextLastAction,
    },
    callout: { text: `${ONE_CARD_SUIT_SYMBOL[suit]} ${ONE_CARD_SUIT_NAME[suit]}!`, tone: 'gold' },
    soundEvent: 'clear',
    log: `${playerName}님이 문양을 ${ONE_CARD_SUIT_SYMBOL[suit]} ${ONE_CARD_SUIT_NAME[suit]}(으)로 변경했습니다.`,
  };
}

export function applyOneCardDraw(
  prev: OneCardState,
  playerIndex: number,
  playerName: string
): OneCardTransitionResult | null {
  if (prev.phase !== 'playing' || prev.turnIndex !== playerIndex || prev.pendingSuitSelect || prev.bankrupt[playerIndex]) {
    return null;
  }
  const drawCount = prev.attackStack > 0 ? prev.attackStack : 1;
  const wasAttack = prev.attackStack > 0;
  const wasJokerAttack = wasAttack && prev.lastAttackWasJoker;

  const { drawn, deck, discardPile, exhausted, reshuffled } = drawFromDeckWithReshuffle(
    prev.deck,
    prev.discardPile,
    drawCount
  );

  const nextHands = prev.hands.map((h, i) =>
    i === playerIndex ? sortOneCardHand([...h, ...drawn]) : h
  );
  const nextBankrupt = [...prev.bankrupt];
  const nextSaid = [...prev.saidOneCard];
  nextSaid[playerIndex] = false;
  const nextLastAction = prev.lastAction.map((a, i) => (i === playerIndex ? '' : a));

  let isNowBankrupt = false;
  if (nextHands[playerIndex].length >= ONE_CARD_BANKRUPT_LIMIT) {
    nextBankrupt[playerIndex] = true;
    isNowBankrupt = true;
    nextLastAction[playerIndex] = '파산!';
  } else {
    nextLastAction[playerIndex] = wasAttack ? `+${drawn.length}장 먹음` : '1장 뽑음';
  }

  const base: OneCardState = {
    ...prev,
    deck,
    discardPile,
    topCard: discardPile[discardPile.length - 1] ?? prev.topCard,
    hands: nextHands,
    bankrupt: nextBankrupt,
    saidOneCard: nextSaid,
    oneCardWindowIndex: null,
    attackStack: 0,
    attackTier: 0,
    lastAttackWasJoker: false,
    freePlayAfterJoker: wasJokerAttack,
    pendingKFollowUp: false,
    lastAction: nextLastAction,
  };

  if (isNowBankrupt && countAlivePlayers(nextBankrupt) === 1) {
    const winner = nextBankrupt.findIndex((b) => !b);
    return {
      state: {
        ...base,
        phase: 'summary',
        winnerIndex: winner >= 0 ? winner : 0,
        finishReason: 'last_standing',
      },
      callout: { text: `${playerName} 파산! 최후 1인 승리`, tone: 'red' },
      soundEvent: 'bomb',
      log: `${playerName}님이 ${nextHands[playerIndex].length}장으로 파산했습니다! 마지막 생존자가 승리했습니다.`,
    };
  }

  if (exhausted && drawn.length < drawCount) {
    const winner = pickLowestHandWinner(nextHands, nextBankrupt, playerIndex);
    return {
      state: {
        ...base,
        phase: 'summary',
        winnerIndex: winner,
        finishReason: 'deck_empty',
      },
      callout: { text: '카드 소진! 최저 장수 승리', tone: 'gold' },
      soundEvent: 'win',
      log: '더 이상 뽑을 카드가 없어 가장 적은 카드를 가진 플레이어가 승리했습니다.',
    };
  }

  const nextTurn = nextAlivePlayer(playerIndex, prev.direction, nextBankrupt, 1);
  const logs: string[] = [];
  if (reshuffled) logs.push('덱을 모두 뽑아 버림 더미를 다시 섞었습니다.');
  if (isNowBankrupt) logs.push(`${playerName}님이 16장 이상으로 파산했습니다.`);
  else if (wasAttack) {
    logs.push(
      `${playerName}님이 공격 ${drawn.length}장을 먹었습니다.${wasJokerAttack ? ' 다음 차례는 아무 카드나 낼 수 있습니다.' : ''}`
    );
  }

  return {
    state: {
      ...base,
      turnIndex: nextTurn,
    },
    callout: isNowBankrupt
      ? { text: `${playerName} 파산! (16장↑)`, tone: 'red' }
      : wasAttack
        ? {
            text: wasJokerAttack ? `+${drawn.length}장 · 다음 자유 제출!` : `+${drawn.length}장 먹음`,
            tone: 'red',
          }
        : undefined,
    soundEvent: isNowBankrupt ? 'bomb' : 'cardSelect',
    log: logs.join(' ') || undefined,
  };
}

export function applyCallOneCard(
  prev: OneCardState,
  playerIndex: number,
  playerName: string,
  isLocalHuman: boolean
): OneCardTransitionResult | null {
  if (
    prev.phase !== 'playing' ||
    prev.bankrupt[playerIndex] ||
    (prev.hands[playerIndex]?.length ?? 0) !== 1 ||
    prev.saidOneCard[playerIndex]
  ) {
    return null;
  }
  const nextSaid = [...prev.saidOneCard];
  nextSaid[playerIndex] = true;
  const nextLastAction = [...prev.lastAction];
  nextLastAction[playerIndex] = '원카드!';
  return {
    state: {
      ...prev,
      saidOneCard: nextSaid,
      oneCardWindowIndex: prev.oneCardWindowIndex === playerIndex ? null : prev.oneCardWindowIndex,
      oneCardCallsByMe: prev.oneCardCallsByMe + (isLocalHuman ? 1 : 0),
      lastAction: nextLastAction,
    },
    callout: { text: `${playerName}: 원카드!`, tone: 'gold' },
    soundEvent: 'clear',
    log: `${playerName}님이 원카드를 외쳤습니다!`,
  };
}

export function applyCatchOneCard(
  prev: OneCardState,
  catcherName: string,
  targetIndex: number,
  targetName: string
): OneCardTransitionResult | null {
  if (
    prev.phase !== 'playing' ||
    prev.oneCardWindowIndex !== targetIndex ||
    prev.bankrupt[targetIndex] ||
    (prev.hands[targetIndex]?.length ?? 0) !== 1 ||
    prev.saidOneCard[targetIndex]
  ) {
    return null;
  }
  const { drawn, deck, discardPile, exhausted } = drawFromDeckWithReshuffle(
    prev.deck,
    prev.discardPile,
    1
  );
  const nextHands = prev.hands.map((h, i) =>
    i === targetIndex ? sortOneCardHand([...h, ...drawn]) : h
  );
  const nextLastAction = [...prev.lastAction];
  nextLastAction[targetIndex] = '잡힘 +1장!';
  const nextState: OneCardState = {
    ...prev,
    deck,
    discardPile,
    hands: nextHands,
    oneCardWindowIndex: null,
    lastAction: nextLastAction,
  };
  if (exhausted && drawn.length === 0) {
    const winner = pickLowestHandWinner(nextHands, prev.bankrupt, targetIndex);
    return {
      state: { ...nextState, phase: 'summary', winnerIndex: winner, finishReason: 'deck_empty' },
      callout: { text: '카드 소진! 최저 장수 승리', tone: 'gold' },
      soundEvent: 'win',
      log: '더 이상 뽑을 카드가 없어 가장 적은 카드를 가진 플레이어가 승리했습니다.',
    };
  }
  return {
    state: nextState,
    callout: { text: `원카드 잡기! ${targetName} +1장`, tone: 'red' },
    soundEvent: 'bomb',
    log: `${catcherName}님이 원카드를 외치지 못한 ${targetName}님을 잡아 벌칙 1장을 먹였습니다!`,
  };
}

export function chooseBotSuit(hand: Card[]): OneCardSuit {
  const counts: Record<OneCardSuit, number> = { S: 0, D: 0, H: 0, C: 0 };
  for (const c of hand) {
    if (c.suit !== 'J') counts[c.suit as OneCardSuit] += 1;
  }
  let best: OneCardSuit = 'S';
  let max = -1;
  for (const s of ONE_CARD_SUITS) {
    if (counts[s] > max) {
      max = counts[s];
      best = s;
    }
  }
  return best;
}

export function chooseBotOneCardMove(
  state: OneCardState,
  botIndex: number
): { type: 'play'; cardId: string } | { type: 'suit'; suit: OneCardSuit } | { type: 'draw' } {
  const hand = state.hands[botIndex] ?? [];
  if (state.pendingSuitSelect) {
    return { type: 'suit', suit: chooseBotSuit(hand) };
  }
  const valid = hand.filter((c) => validateOneCardPlay(c, state));
  if (valid.length === 0) return { type: 'draw' };

  // Check if any opponent is low on cards (<= 2)
  const opponentDanger = state.hands.some(
    (h, idx) => idx !== botIndex && !state.bankrupt[idx] && h.length <= 2
  );

  // If defending against an attack stack: prefer 3 defense or lowest attack tier
  if (state.attackStack > 0) {
    const defense = valid.find(isOneCardDefense);
    if (defense && !opponentDanger) return { type: 'play', cardId: defense.id };
    const sortedAttacks = [...valid].sort((a, b) => getOneCardAttackTier(a) - getOneCardAttackTier(b));
    return { type: 'play', cardId: sortedAttacks[0].id };
  }

  // Always play winning card if 1 card left
  if (hand.length === 1) return { type: 'play', cardId: valid[0].id };

  // Prioritize: normal cards matching suit/rank -> J/Q/K/7 -> attack cards (sooner if opponent danger) -> Jokers last
  const scoreCard = (c: Card): number => {
    const tier = getOneCardAttackTier(c);
    if (c.suit === 'J') return opponentDanger ? 8 : 1;
    if (tier >= 3) return opponentDanger ? 9 : 2;
    if (tier >= 1) return opponentDanger ? 10 : 4;
    if (c.value === 11 || c.value === 12 || c.value === 13) return 7;
    if (c.value === 7) return 6;
    if (c.value === 3) return 5; // keep 3 for defense when possible
    return 8;
  };

  const ranked = [...valid].sort((a, b) => scoreCard(b) - scoreCard(a));
  return { type: 'play', cardId: ranked[0].id };
}
