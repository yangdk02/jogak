export type BlindItemFace = 1 | 2 | 3 | 4 | 5;
export type BlindDieFace = 1 | 2 | 3 | 4 | 5 | 6;
export type BlindToolId = 'peek' | 'reroll' | 'noJoker' | 'lockBid';
export type BlindPhase = 'rolling' | 'bidding' | 'revealing' | 'roundEnd' | 'summary';

export const BLIND_ITEM_FACES: readonly BlindItemFace[] = [1, 2, 3, 4, 5] as const;
export const BLIND_TOOL_IDS: readonly BlindToolId[] = ['peek', 'reroll', 'noJoker', 'lockBid'] as const;

export const BLIND_FACE_META: Record<BlindDieFace, { name: string; short: string; color: string }> = {
  1: { name: '도자기', short: '도자기', color: '#0284C7' },
  2: { name: '고서', short: '고서', color: '#92400E' },
  3: { name: '황금상', short: '황금상', color: '#D97706' },
  4: { name: '다이아', short: '다이아', color: '#0EA5E9' },
  5: { name: '감정서', short: '감정서', color: '#7C3AED' },
  6: { name: '위작', short: '위작', color: '#DC2626' },
};

export const BLIND_TOOL_META: Record<BlindToolId, { name: string; desc: string }> = {
  peek: { name: '돋보기', desc: '상대 1명의 주사위 중 무작위 1개를 나만 확인합니다.' },
  reroll: { name: '바꿔치기', desc: '내 주사위 중 원하는 1개를 다시 굴립니다.' },
  noJoker: { name: '조명 차단', desc: '이번 라운드 끝까지 감정서(조커)의 와일드 효과를 무효화합니다.' },
  lockBid: { name: '현장 봉인', desc: '다음 차례는 감정 요청을 할 수 없고 반드시 호가를 올려야 합니다.' },
};

export interface BlindBid {
  seatIndex: number;
  item: BlindItemFace;
  count: number;
}

export interface BlindRevealResult {
  callerIndex: number;
  bidderIndex: number;
  item: BlindItemFace;
  bidCount: number;
  actualCount: number;
  loserIndex: number;
  lostDice: number;
  fakeCount: number;
  recoveredSeats: number[];
  noJokerUsed: boolean;
}

export interface BlindPeekedInfo {
  targetIndex: number;
  dieValue: BlindDieFace;
  round: number;
}

export interface BlindHand {
  round: number;
  dice: BlindDieFace[];
  tools: BlindToolId[];
  peekedInfo: BlindPeekedInfo | null;
  revision: number;
}

export interface BlindState {
  phase: BlindPhase;
  round: number;
  startingDice: 4 | 5;
  useActionCards: boolean;
  diceCounts: number[];
  toolCounts: number[];
  turnIndex: number;
  currentBid: BlindBid | null;
  noJokerActive: boolean;
  lockBidActive: boolean;
  lockBidBy: number | null;
  toolUsedThisRound: boolean;
  lastToolNotice: string | null;
  revealedHands: Record<string, BlindDieFace[]> | null;
  lastRevealResult: BlindRevealResult | null;
  winnerIndex: number | null;
  callSuccesses: number[];
  bluffSurvivals: number[];
  rollSeq: number;
}

export type BlindAction =
  | { type: 'roll' }
  | { type: 'bid'; item: BlindItemFace; count: number }
  | { type: 'call' }
  | { type: 'useTool'; toolId: BlindToolId; targetIndex?: number; dieIndex?: number }
  | { type: 'advance' };

export const BLIND_REVEAL_DELAY_MS = 3500;

export function randomBlindInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function rollBlindDie(rng: (n: number) => number = randomBlindInt): BlindDieFace {
  return (rng(6) + 1) as BlindDieFace;
}

export function rollBlindDice(count: number, rng: (n: number) => number = randomBlindInt): BlindDieFace[] {
  return Array.from({ length: Math.max(0, count) }, () => rollBlindDie(rng));
}

export function drawInitialBlindTools(useActionCards: boolean, rng: (n: number) => number = randomBlindInt): BlindToolId[] {
  if (!useActionCards) return [];
  const pool: BlindToolId[] = [...BLIND_TOOL_IDS];
  const picked: BlindToolId[] = [];
  for (let i = 0; i < 2; i++) {
    const idx = rng(pool.length);
    picked.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return picked;
}

export function initialBlindState(
  seatCount: number,
  options?: { startingDice?: 4 | 5; useActionCards?: boolean }
): BlindState {
  const count = Math.min(5, Math.max(2, seatCount));
  const startingDice: 4 | 5 = options?.startingDice === 5 ? 5 : 4;
  const useActionCards = options?.useActionCards !== false;
  return {
    phase: 'rolling',
    round: 1,
    startingDice,
    useActionCards,
    diceCounts: Array.from({ length: count }, () => startingDice),
    toolCounts: Array.from({ length: count }, () => (useActionCards ? 2 : 0)),
    turnIndex: 0,
    currentBid: null,
    noJokerActive: false,
    lockBidActive: false,
    lockBidBy: null,
    toolUsedThisRound: false,
    lastToolNotice: null,
    revealedHands: null,
    lastRevealResult: null,
    winnerIndex: null,
    callSuccesses: Array.from({ length: count }, () => 0),
    bluffSurvivals: Array.from({ length: count }, () => 0),
    rollSeq: 0,
  };
}

export function totalBlindDice(state: Pick<BlindState, 'diceCounts'>): number {
  return state.diceCounts.reduce((sum, count) => sum + Math.max(0, count), 0);
}

export function aliveBlindSeats(state: Pick<BlindState, 'diceCounts'>): number[] {
  const alive: number[] = [];
  state.diceCounts.forEach((count, index) => {
    if (count > 0) alive.push(index);
  });
  return alive;
}

export function nextAliveBlindSeat(diceCounts: number[], fromIndex: number): number {
  const len = diceCounts.length;
  for (let step = 1; step <= len; step++) {
    const idx = (fromIndex + step) % len;
    if (diceCounts[idx] > 0) return idx;
  }
  return fromIndex;
}

export function isHigherBlindBid(
  candidate: { item: BlindItemFace; count: number },
  current: BlindBid | null,
  maxDice: number
): boolean {
  if (!Number.isInteger(candidate.count) || candidate.count < 1 || candidate.count > Math.max(1, maxDice)) {
    return false;
  }
  if (!BLIND_ITEM_FACES.includes(candidate.item)) return false;
  if (!current) return true;
  return candidate.count > current.count || (candidate.count === current.count && candidate.item > current.item);
}

export function getMinimumLegalBlindBid(
  current: BlindBid | null,
  maxDice: number
): { item: BlindItemFace; count: number } | null {
  if (maxDice < 1) return null;
  if (!current) return { item: 1, count: 1 };
  if (current.item < 5) return { item: (current.item + 1) as BlindItemFace, count: current.count };
  if (current.count < maxDice) return { item: 1, count: current.count + 1 };
  return null;
}

export function canBlindCall(state: BlindState): boolean {
  if (state.phase !== 'bidding' || !state.currentBid) return false;
  if (!state.lockBidActive) return true;
  // Deadlock safety: allow calling if no strictly higher legal bid exists.
  return getMinimumLegalBlindBid(state.currentBid, totalBlindDice(state)) === null;
}

export function countMatchingBlindDice(
  allDice: number[],
  item: BlindItemFace,
  noJokerActive: boolean
): number {
  let count = 0;
  for (const die of allDice) {
    if (die === 6) continue;
    if (item === 5) {
      if (die === 5) count += 1;
    } else if (die === item || (!noJokerActive && die === 5)) {
      count += 1;
    }
  }
  return count;
}

export function isAllSameArtifactHand(dice: BlindDieFace[]): boolean {
  if (dice.length < 3) return false;
  const first = dice[0];
  if (first < 1 || first > 4) return false;
  return dice.every((die) => die === first);
}

export function isBlindDieMatch(
  die: number,
  item: BlindItemFace,
  noJokerActive: boolean
): boolean {
  if (die === 6) return false;
  if (item === 5) return die === 5;
  return die === item || (!noJokerActive && die === 5);
}

export function validateBlindAction(
  state: BlindState,
  hand: BlindHand | undefined,
  action: BlindAction
): boolean {
  if (action.type === 'roll') {
    return state.phase === 'rolling';
  }
  if (action.type === 'advance') {
    return state.phase === 'revealing' || state.phase === 'roundEnd';
  }
  if (state.phase !== 'bidding') return false;
  if (state.diceCounts[state.turnIndex] <= 0) return false;
  if (action.type === 'bid') {
    return isHigherBlindBid({ item: action.item, count: action.count }, state.currentBid, totalBlindDice(state));
  }
  if (action.type === 'call') {
    return canBlindCall(state);
  }
  if (action.type === 'useTool') {
    if (!state.useActionCards || state.toolUsedThisRound || !hand) return false;
    if (!BLIND_TOOL_IDS.includes(action.toolId) || !hand.tools.includes(action.toolId)) return false;
    if (action.toolId === 'peek') {
      const target = action.targetIndex;
      return (
        typeof target === 'number' &&
        Number.isInteger(target) &&
        target >= 0 &&
        target < state.diceCounts.length &&
        target !== state.turnIndex &&
        state.diceCounts[target] > 0
      );
    }
    if (action.toolId === 'reroll') {
      const dieIdx = action.dieIndex;
      return (
        typeof dieIdx === 'number' &&
        Number.isInteger(dieIdx) &&
        dieIdx >= 0 &&
        dieIdx < hand.dice.length
      );
    }
    if (action.toolId === 'noJoker') {
      return !state.noJokerActive;
    }
    if (action.toolId === 'lockBid') {
      return !state.lockBidActive && getMinimumLegalBlindBid(state.currentBid, totalBlindDice(state)) !== null;
    }
  }
  return false;
}

export interface BlindAdvanceResult {
  state: BlindState;
  hands: BlindHand[];
}

export function advanceBlind(
  state: BlindState,
  currentHands: BlindHand[],
  action: BlindAction,
  nextRevision: number,
  seatNames?: string[],
  rng: (n: number) => number = randomBlindInt
): BlindAdvanceResult | null {
  const actorHand = currentHands[state.turnIndex];
  if (!validateBlindAction(state, actorHand, action)) return null;

  const hands: BlindHand[] = currentHands.map((h) => ({
    round: h.round,
    dice: [...h.dice],
    tools: [...h.tools],
    peekedInfo: h.peekedInfo ? { ...h.peekedInfo } : null,
    revision: h.revision,
  }));

  if (action.type === 'roll') {
    const dealtHands = hands.map((h, idx) => {
      const count = state.diceCounts[idx] ?? 0;
      const tools = state.round === 1 && h.round === 0
        ? drawInitialBlindTools(state.useActionCards, rng)
        : h.tools;
      return {
        round: state.round,
        dice: rollBlindDice(count, rng),
        tools,
        peekedInfo: null,
        revision: nextRevision,
      };
    });
    return {
      state: {
        ...state,
        phase: 'bidding',
        toolCounts: dealtHands.map((h) => h.tools.length),
        currentBid: null,
        noJokerActive: false,
        lockBidActive: false,
        lockBidBy: null,
        toolUsedThisRound: false,
        lastToolNotice: null,
        revealedHands: null,
        lastRevealResult: null,
        rollSeq: state.rollSeq + 1,
      },
      hands: dealtHands,
    };
  }

  if (action.type === 'useTool') {
    const idx = state.turnIndex;
    const hand = hands[idx];
    const toolPos = hand.tools.indexOf(action.toolId);
    if (toolPos < 0) return null;
    hand.tools.splice(toolPos, 1);
    hand.revision = nextRevision;

    let nextNoJoker = state.noJokerActive;
    let nextLockBid = state.lockBidActive;
    let nextLockBidBy = state.lockBidBy;
    const actorName = seatNames?.[idx] ?? `플레이어 ${idx + 1}`;
    let notice = `${actorName} · ${BLIND_TOOL_META[action.toolId].name} 사용`;

    if (action.toolId === 'peek' && action.targetIndex !== undefined) {
      const targetHand = hands[action.targetIndex];
      if (!targetHand || targetHand.dice.length === 0) return null;
      const dieValue = targetHand.dice[rng(targetHand.dice.length)];
      hand.peekedInfo = {
        targetIndex: action.targetIndex,
        dieValue,
        round: state.round,
      };
      const targetName = seatNames?.[action.targetIndex] ?? `플레이어 ${action.targetIndex + 1}`;
      notice = `${actorName} · ${targetName} 돋보기 확인`;
    } else if (action.toolId === 'reroll' && action.dieIndex !== undefined) {
      hand.dice[action.dieIndex] = rollBlindDie(rng);
      notice = `${actorName} · 주사위 바꿔치기`;
    } else if (action.toolId === 'noJoker') {
      nextNoJoker = true;
      notice = `${actorName} · 조명 차단 (조커 무효)`;
    } else if (action.toolId === 'lockBid') {
      nextLockBid = true;
      nextLockBidBy = idx;
      notice = `${actorName} · 현장 봉인 (감정 요청 불가)`;
    }

    const nextToolCounts = [...state.toolCounts];
    nextToolCounts[idx] = hand.tools.length;

    return {
      state: {
        ...state,
        toolCounts: nextToolCounts,
        noJokerActive: nextNoJoker,
        lockBidActive: nextLockBid,
        lockBidBy: nextLockBidBy,
        toolUsedThisRound: true,
        lastToolNotice: notice.slice(0, 48),
      },
      hands,
    };
  }

  if (action.type === 'bid') {
    const nextTurn = nextAliveBlindSeat(state.diceCounts, state.turnIndex);
    const keepLock = state.lockBidActive && state.lockBidBy === state.turnIndex;
    return {
      state: {
        ...state,
        turnIndex: nextTurn,
        currentBid: {
          seatIndex: state.turnIndex,
          item: action.item,
          count: action.count,
        },
        lockBidActive: keepLock,
        lockBidBy: keepLock ? state.lockBidBy : null,
      },
      hands,
    };
  }

  if (action.type === 'call') {
    const bid = state.currentBid!;
    const callerIndex = state.turnIndex;
    const bidderIndex = bid.seatIndex;
    const allDice: number[] = [];
    const revealedHands: Record<string, BlindDieFace[]> = {};

    hands.forEach((h, idx) => {
      if (state.diceCounts[idx] > 0) {
        revealedHands[String(idx)] = [...h.dice];
        allDice.push(...h.dice);
      } else {
        revealedHands[String(idx)] = [];
      }
    });

    const actualCount = countMatchingBlindDice(allDice, bid.item, state.noJokerActive);
    const bidSuccess = actualCount >= bid.count;
    const loserIndex = bidSuccess ? callerIndex : bidderIndex;
    const loserDice = hands[loserIndex]?.dice ?? [];
    const fakeCount = loserDice.filter((d) => d === 6).length;
    const lostDice = fakeCount >= 2 ? 2 : 1;

    const callSuccesses = [...state.callSuccesses];
    const bluffSurvivals = [...state.bluffSurvivals];
    if (bidSuccess) {
      bluffSurvivals[bidderIndex] = (bluffSurvivals[bidderIndex] ?? 0) + 1;
    } else {
      callSuccesses[callerIndex] = (callSuccesses[callerIndex] ?? 0) + 1;
    }

    const recoveredSeats: number[] = [];
    hands.forEach((h, idx) => {
      if (state.diceCounts[idx] > 0 && isAllSameArtifactHand(h.dice)) {
        recoveredSeats.push(idx);
      }
    });

    return {
      state: {
        ...state,
        phase: 'revealing',
        lockBidActive: false,
        lockBidBy: null,
        revealedHands,
        lastRevealResult: {
          callerIndex,
          bidderIndex,
          item: bid.item,
          bidCount: bid.count,
          actualCount,
          loserIndex,
          lostDice,
          fakeCount,
          recoveredSeats,
          noJokerUsed: state.noJokerActive,
        },
        callSuccesses,
        bluffSurvivals,
      },
      hands,
    };
  }

  // action.type === 'advance' (after revealing 3.5s)
  const reveal = state.lastRevealResult;
  if (!reveal) return null;

  const nextDiceCounts = [...state.diceCounts];
  // Apply loss first
  nextDiceCounts[reveal.loserIndex] = Math.max(0, nextDiceCounts[reveal.loserIndex] - reveal.lostDice);
  // Apply triple/quad all-same artifact recovery (+1 up to startingDice, only if still alive)
  for (const recIdx of reveal.recoveredSeats) {
    if (nextDiceCounts[recIdx] > 0 && nextDiceCounts[recIdx] < state.startingDice) {
      nextDiceCounts[recIdx] = Math.min(state.startingDice, nextDiceCounts[recIdx] + 1);
    }
  }

  const alive = nextDiceCounts
    .map((count, idx) => (count > 0 ? idx : -1))
    .filter((idx) => idx >= 0);

  if (alive.length <= 1) {
    return {
      state: {
        ...state,
        phase: 'summary',
        diceCounts: nextDiceCounts,
        winnerIndex: alive[0] ?? reveal.bidderIndex,
        turnIndex: alive[0] ?? reveal.bidderIndex,
        lockBidActive: false,
        lockBidBy: null,
        toolUsedThisRound: false,
      },
      hands,
    };
  }

  const nextRound = state.round + 1;
  const nextStarter =
    nextDiceCounts[reveal.loserIndex] > 0
      ? reveal.loserIndex
      : nextAliveBlindSeat(nextDiceCounts, reveal.loserIndex);

  const dealtHands = hands.map((h, idx) => ({
    round: nextRound,
    dice: rollBlindDice(nextDiceCounts[idx], rng),
    tools: h.tools,
    peekedInfo: null,
    revision: nextRevision,
  }));

  return {
    state: {
      ...state,
      phase: 'bidding',
      round: nextRound,
      diceCounts: nextDiceCounts,
      toolCounts: dealtHands.map((h) => h.tools.length),
      turnIndex: nextStarter,
      currentBid: null,
      noJokerActive: false,
      lockBidActive: false,
      lockBidBy: null,
      toolUsedThisRound: false,
      lastToolNotice: null,
      revealedHands: null,
      lastRevealResult: null,
      rollSeq: state.rollSeq + 1,
    },
    hands: dealtHands,
  };
}

export function chooseBlindBotAction(
  state: BlindState,
  hand: BlindHand,
  rng: (n: number) => number = randomBlindInt
): BlindAction {
  const maxDice = totalBlindDice(state);
  const myIndex = state.turnIndex;
  const ownDice = hand.dice;

  // Helper: expected total count for a given item face
  const expectedFor = (item: BlindItemFace): number => {
    const ownMatches = countMatchingBlindDice(ownDice, item, state.noJokerActive);
    const peekBonus =
      hand.peekedInfo &&
      hand.peekedInfo.round === state.round &&
      hand.peekedInfo.targetIndex !== myIndex &&
      isBlindDieMatch(hand.peekedInfo.dieValue, item, state.noJokerActive)
        ? 1
        : 0;
    const knownUnknownCount =
      hand.peekedInfo && hand.peekedInfo.round === state.round && hand.peekedInfo.targetIndex !== myIndex ? 1 : 0;
    const unknownDice = Math.max(0, maxDice - ownDice.length - knownUnknownCount);
    const prob = item === 5 || state.noJokerActive ? 1 / 6 : 2 / 6;
    return ownMatches + peekBonus + unknownDice * prob;
  };

  // Consider using a tool once per round before bidding/calling
  if (state.useActionCards && !state.toolUsedThisRound && hand.tools.length > 0) {
    const fakeIndices = ownDice
      .map((die, idx) => (die === 6 ? idx : -1))
      .filter((idx) => idx >= 0);

    if (fakeIndices.length >= 2 && hand.tools.includes('reroll')) {
      const action: BlindAction = { type: 'useTool', toolId: 'reroll', dieIndex: fakeIndices[0] };
      if (validateBlindAction(state, hand, action)) return action;
    }

    if (state.currentBid && hand.tools.includes('peek')) {
      const exp = expectedFor(state.currentBid.item);
      if (Math.abs(state.currentBid.count - exp) <= 1.2) {
        const targets = aliveBlindSeats(state).filter((idx) => idx !== myIndex);
        if (targets.length > 0) {
          const targetIndex = targets.includes(state.currentBid.seatIndex)
            ? state.currentBid.seatIndex
            : targets[rng(targets.length)];
          const action: BlindAction = { type: 'useTool', toolId: 'peek', targetIndex };
          if (validateBlindAction(state, hand, action)) return action;
        }
      }
    }

    if (state.currentBid && state.currentBid.item !== 5 && !state.noJokerActive && hand.tools.includes('noJoker')) {
      const myWilds = ownDice.filter((d) => d === 5).length;
      if (myWilds === 0 && state.currentBid.count >= expectedFor(state.currentBid.item) - 0.3) {
        const action: BlindAction = { type: 'useTool', toolId: 'noJoker' };
        if (validateBlindAction(state, hand, action)) return action;
      }
    }
  }

  // Decide whether to call
  if (state.currentBid && canBlindCall(state)) {
    const exp = expectedFor(state.currentBid.item);
    if (state.currentBid.count > exp + 1.2 || state.currentBid.count > maxDice * 0.65) {
      return { type: 'call' };
    }
  }

  // Pick best artifact item based on own hand + wilds
  const bestItem = BLIND_ITEM_FACES.reduce<BlindItemFace>((best, item) => {
    const score = countMatchingBlindDice(ownDice, item, state.noJokerActive);
    const bestScore = countMatchingBlindDice(ownDice, best, state.noJokerActive);
    if (score > bestScore) return item;
    if (score === bestScore && item < best) return item;
    return best;
  }, 1);

  if (!state.currentBid) {
    const initialCount = Math.max(1, Math.min(maxDice, Math.max(1, Math.floor(expectedFor(bestItem) - 0.3))));
    const firstBid: BlindAction = { type: 'bid', item: bestItem, count: initialCount };
    if (validateBlindAction(state, hand, firstBid)) return firstBid;
    return { type: 'bid', item: 1, count: 1 };
  }

  // Try raising with our best item at minimal count
  const candidates: { item: BlindItemFace; count: number }[] = [
    { item: bestItem, count: state.currentBid.count },
    { item: bestItem, count: state.currentBid.count + 1 },
    { item: state.currentBid.item, count: state.currentBid.count + 1 },
  ];

  for (const cand of candidates) {
    if (isHigherBlindBid(cand, state.currentBid, maxDice)) {
      const exp = expectedFor(cand.item);
      if (cand.count <= exp + 1.15 || !canBlindCall(state)) {
        return { type: 'bid', item: cand.item, count: cand.count };
      }
    }
  }

  if (canBlindCall(state)) {
    return { type: 'call' };
  }

  const fallback = getMinimumLegalBlindBid(state.currentBid, maxDice);
  if (fallback) return { type: 'bid', item: fallback.item, count: fallback.count };
  return { type: 'call' };
}
