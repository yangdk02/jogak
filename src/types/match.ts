import { Timestamp } from 'firebase/firestore';
import { DaifugoPile, dealDaifugo } from '../engines/daifugo';
import { dealDoudizhu, DoudizhuPile } from '../engines/doudizhu';
import { getTotalScore, YachtCategory, YachtScoreSheet } from '../engines/yacht';
import { AvatarId, Card, GameType, PlayerStats, RoomSeat, UserSettings } from './game';
import { AvatarStyle, sanitizeAvatarStyle } from './avatar';

export type MatchStatus = 'playing' | 'finished' | 'forfeited' | 'cancelled';

export type MatchEndReason = 'completed' | 'forfeit' | 'mutual_cancel' | 'solo_cancel';

export type CancelVote = 'pending' | 'accept' | 'reject';

export interface CancelProposal {
  proposedBy: string;
  reason: string;
  votes: Record<string, CancelVote>;
  status: 'pending' | 'accepted' | 'rejected';
  rejectedBy: string | null;
}

export interface StoredSeat {
  avatarStyle?: AvatarStyle;
  id: string;
  nickname: string;
  avatar: AvatarId;
  isBot: boolean;
  isHost: boolean;
  isReady: boolean;
}

export interface DaifugoRuntimeState {
  roundNumber: number;
  hands: Card[][];
  turnIndex: number;
  pile: DaifugoPile | null;
  passed: boolean[];
  finishOrder: number[];
  reversed: boolean;
  revolutionsByMe: number;
  lastAction: string[];
  phase: 'playing' | 'summary';
  classes: Record<string, string>;
}

export interface SerializedDaifugoState {
  roundNumber: number;
  hands: Record<string, Card[]>;
  turnIndex: number;
  pile: DaifugoPile | null;
  passed: boolean[];
  finishOrder: number[];
  reversed: boolean;
  revolutionsByMe: number;
  lastAction: string[];
  phase: 'playing' | 'summary';
  classes: Record<string, string>;
}

export interface DoudizhuRuntimeState {
  gameId: number;
  phase: 'bidding' | 'playing' | 'summary';
  hands: [Card[], Card[], Card[]];
  kitty: Card[];
  turnIndex: number;
  bids: (number | null)[];
  highBid: number;
  highBidder: number;
  bidCount: number;
  landlordIndex: number;
  multiplier: number;
  pile: DoudizhuPile | null;
  passStreak: number;
  lastAction: string[];
  bombsByMe: number;
  winnerIndex: number | null;
}

export interface SerializedDoudizhuState {
  gameId: number;
  phase: 'bidding' | 'playing' | 'summary';
  hands: Record<string, Card[]>;
  kitty: Card[];
  turnIndex: number;
  bids: (number | null)[];
  highBid: number;
  highBidder: number;
  bidCount: number;
  landlordIndex: number;
  multiplier: number;
  pile: DoudizhuPile | null;
  passStreak: number;
  lastAction: string[];
  bombsByMe: number;
  winnerIndex: number | null;
}

export interface SerializedYachtState {
  gameId: number;
  phase: 'playing' | 'summary';
  round: number;
  turnIndex: number;
  dice: number[];
  selectedToRoll: boolean[];
  rollsLeft: number;
  hasRolled: boolean;
  sheets: YachtScoreSheet[];
  lastPick: { playerIndex: number; category: YachtCategory } | null;
}

export type SerializedGameState =
  | SerializedDaifugoState
  | SerializedDoudizhuState
  | SerializedYachtState;

export interface MatchDoc {
  botSpeed?: UserSettings['botSpeed'];
  matchId: string;
  ownerId: string;
  roomCode: string;
  roomTitle: string;
  game: GameType;
  maxPlayers: number;
  status: MatchStatus;
  endReason: MatchEndReason | null;
  controllerId: string;
  revision: number;
  seats: StoredSeat[];
  gameState: SerializedGameState;
  cancelProposal: CancelProposal | null;
  cancelAttempts: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserAccountDoc {
  avatarStyle?: AvatarStyle;
  cancelQuota?: { startedAt: Timestamp; used: number };
  uid: string;
  nickname: string;
  avatar: AvatarId;
  bio: string;
  activeMatchId: string | null;
  settings: UserSettings;
  stats: PlayerStats;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const MAX_WEEKLY_CANCEL_PROPOSALS = 2;
export const CANCEL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function remainingCancelProposals(quota: UserAccountDoc['cancelQuota'], now = Date.now()): number {
  if (!quota || now >= quota.startedAt.toMillis() + CANCEL_WINDOW_MS) return MAX_WEEKLY_CANCEL_PROPOSALS;
  return Math.max(0, MAX_WEEKLY_CANCEL_PROPOSALS - quota.used);
}

export const CANCEL_REASONS = [
  '급한 일이 생겼습니다',
  '게임 설정을 잘못 선택했습니다',
  '연결 상태가 불안정합니다',
];

export function sanitizeSeat(seat: RoomSeat): StoredSeat {
  return {
    id: seat.id,
    nickname: seat.nickname.trim().slice(0, 20) || '플레이어',
    avatar: seat.avatar,
    ...(seat.avatarStyle && Object.values(seat.avatarStyle).some(Boolean)
      ? { avatarStyle: sanitizeAvatarStyle(seat.avatarStyle) }
      : {}),
    isBot: Boolean(seat.isBot),
    isHost: Boolean(seat.isHost),
    isReady: Boolean(seat.isReady),
  };
}

export function hydrateSeats(seats: StoredSeat[], uid: string): RoomSeat[] {
  return seats.map((s) => ({
    ...s,
    avatarStyle: s.avatarStyle ? sanitizeAvatarStyle(s.avatarStyle) : undefined,
    isMe: !s.isBot && s.id === uid,
  }));
}

function cleanCard(c: Card): Card {
  return { id: c.id, suit: c.suit, value: c.value, label: c.label };
}

function cleanYachtSheet(sheet: YachtScoreSheet): YachtScoreSheet {
  const out: YachtScoreSheet = {};
  (Object.keys(sheet) as YachtCategory[]).forEach((k) => {
    const val = sheet[k];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[k] = Math.round(val);
    }
  });
  return out;
}

export function serializeDaifugo(state: DaifugoRuntimeState): SerializedDaifugoState {
  const handsMap: Record<string, Card[]> = {};
  state.hands.forEach((h, i) => {
    handsMap[String(i)] = h.map(cleanCard);
  });
  return {
    roundNumber: state.roundNumber,
    hands: handsMap,
    turnIndex: state.turnIndex,
    pile: state.pile
      ? {
          cards: state.pile.cards.map(cleanCard),
          count: state.pile.count,
          strength: state.pile.strength,
          baseValue: state.pile.baseValue,
          ownerIndex: state.pile.ownerIndex,
          ownerName: state.pile.ownerName.slice(0, 24),
        }
      : null,
    passed: [...state.passed],
    finishOrder: [...state.finishOrder],
    reversed: state.reversed,
    revolutionsByMe: state.revolutionsByMe,
    lastAction: state.lastAction.map((a) => a.slice(0, 40)),
    phase: state.phase,
    classes: { ...state.classes },
  };
}

export function deserializeDaifugo(raw: SerializedDaifugoState, seatCount: number): DaifugoRuntimeState {
  const hands: Card[][] = [];
  for (let i = 0; i < seatCount; i++) {
    hands.push((raw.hands?.[String(i)] ?? []).map(cleanCard));
  }
  return {
    roundNumber: raw.roundNumber,
    hands,
    turnIndex: raw.turnIndex,
    pile: raw.pile ? { ...raw.pile, cards: raw.pile.cards.map(cleanCard) } : null,
    passed: [...raw.passed],
    finishOrder: [...raw.finishOrder],
    reversed: Boolean(raw.reversed),
    revolutionsByMe: raw.revolutionsByMe ?? 0,
    lastAction: [...raw.lastAction],
    phase: raw.phase,
    classes: { ...(raw.classes ?? {}) },
  };
}

export function serializeDoudizhu(state: DoudizhuRuntimeState): SerializedDoudizhuState {
  return {
    gameId: state.gameId,
    phase: state.phase,
    hands: {
      '0': state.hands[0].map(cleanCard),
      '1': state.hands[1].map(cleanCard),
      '2': state.hands[2].map(cleanCard),
    },
    kitty: state.kitty.map(cleanCard),
    turnIndex: state.turnIndex,
    bids: [...state.bids],
    highBid: state.highBid,
    highBidder: state.highBidder,
    bidCount: state.bidCount,
    landlordIndex: state.landlordIndex,
    multiplier: state.multiplier,
    pile: state.pile
      ? {
          cards: state.pile.cards.map(cleanCard),
          eval: { ...state.pile.eval },
          ownerIndex: state.pile.ownerIndex,
          ownerName: state.pile.ownerName.slice(0, 24),
        }
      : null,
    passStreak: state.passStreak,
    lastAction: state.lastAction.map((a) => a.slice(0, 40)),
    bombsByMe: state.bombsByMe,
    winnerIndex: state.winnerIndex,
  };
}

export function deserializeDoudizhu(raw: SerializedDoudizhuState): DoudizhuRuntimeState {
  return {
    gameId: raw.gameId,
    phase: raw.phase,
    hands: [
      (raw.hands?.['0'] ?? []).map(cleanCard),
      (raw.hands?.['1'] ?? []).map(cleanCard),
      (raw.hands?.['2'] ?? []).map(cleanCard),
    ],
    kitty: (raw.kitty ?? []).map(cleanCard),
    turnIndex: raw.turnIndex,
    bids: [...raw.bids],
    highBid: raw.highBid,
    highBidder: raw.highBidder,
    bidCount: raw.bidCount,
    landlordIndex: raw.landlordIndex,
    multiplier: raw.multiplier,
    pile: raw.pile
      ? { ...raw.pile, cards: raw.pile.cards.map(cleanCard), eval: { ...raw.pile.eval } }
      : null,
    passStreak: raw.passStreak,
    lastAction: [...raw.lastAction],
    bombsByMe: raw.bombsByMe ?? 0,
    winnerIndex: raw.winnerIndex ?? null,
  };
}

export function sanitizeYachtState(state: SerializedYachtState): SerializedYachtState {
  return {
    gameId: state.gameId,
    phase: state.phase,
    round: Math.min(12, Math.max(1, Math.round(state.round))),
    turnIndex: state.turnIndex,
    dice: state.dice.slice(0, 5).map((d) => Math.min(6, Math.max(1, Math.round(d)))),
    selectedToRoll: state.selectedToRoll.slice(0, 5).map(Boolean),
    rollsLeft: Math.min(3, Math.max(0, Math.round(state.rollsLeft))),
    hasRolled: Boolean(state.hasRolled),
    sheets: state.sheets.map(cleanYachtSheet),
    lastPick: state.lastPick ? { playerIndex: state.lastPick.playerIndex, category: state.lastPick.category } : null,
  };
}

export function createInitialGameState(
  game: GameType,
  seatCount: number,
  options?: { roundNumber?: number; prevClasses?: Record<string, string>; gameId?: number }
): SerializedGameState {
  if (game === 'daifugo') {
    const hands = dealDaifugo(seatCount);
    let starter = 0;
    hands.forEach((h, idx) => {
      if (h.some((c) => c.suit === 'C' && c.value === 3)) starter = idx;
    });
    return serializeDaifugo({
      roundNumber: options?.roundNumber ?? 1,
      hands,
      turnIndex: starter,
      pile: null,
      passed: Array.from({ length: seatCount }, () => false),
      finishOrder: [],
      reversed: false,
      revolutionsByMe: 0,
      lastAction: Array.from({ length: seatCount }, () => ''),
      phase: 'playing',
      classes: options?.prevClasses ?? {},
    });
  }

  if (game === 'doudizhu') {
    const { hands, kitty } = dealDoudizhu();
    return serializeDoudizhu({
      gameId: options?.gameId ?? 1,
      phase: 'bidding',
      hands,
      kitty,
      turnIndex: Math.floor(Math.random() * 3),
      bids: [null, null, null],
      highBid: 0,
      highBidder: -1,
      bidCount: 0,
      landlordIndex: -1,
      multiplier: 1,
      pile: null,
      passStreak: 0,
      lastAction: ['', '', ''],
      bombsByMe: 0,
      winnerIndex: null,
    });
  }

  return sanitizeYachtState({
    gameId: options?.gameId ?? 1,
    phase: 'playing',
    round: 1,
    turnIndex: 0,
    dice: [1, 2, 3, 4, 5],
    selectedToRoll: [false, false, false, false, false],
    rollsLeft: 3,
    hasRolled: false,
    sheets: Array.from({ length: Math.min(6, Math.max(1, seatCount)) }, () => ({})),
    lastPick: null,
  });
}

export function describeMatchProgress(match: MatchDoc): string {
  if (match.game === 'daifugo') {
    const gs = match.gameState as SerializedDaifugoState;
    return `라운드 ${gs.roundNumber}`;
  }
  if (match.game === 'doudizhu') {
    const gs = match.gameState as SerializedDoudizhuState;
    return gs.phase === 'bidding' ? '지주 경매 중' : `배수 ×${gs.multiplier}`;
  }
  const gs = match.gameState as SerializedYachtState;
  return `라운드 ${gs.round} / 12`;
}

/**
 * Evaluates whether a bot opponent accepts a mutual cancel proposal.
 * Early-game proposals are always accepted; late-game proposals are declined
 * by a leading opponent to reflect Board Game Arena fairness rules.
 */
export function evaluateBotCancelVote(match: MatchDoc, botSeatIndex: number): 'accept' | 'reject' {
  const myIndex = match.seats.findIndex((s) => !s.isBot && s.id === match.ownerId);
  if (myIndex < 0) return 'accept';

  if (match.game === 'daifugo') {
    const gs = match.gameState as SerializedDaifugoState;
    const totalCards = Object.values(gs.hands).reduce((sum, h) => sum + h.length, 0);
    if (gs.roundNumber === 1 && gs.finishOrder.length === 0 && totalCards >= 46) return 'accept';
    const myCount = gs.hands[String(myIndex)]?.length ?? 0;
    const botCount = gs.hands[String(botSeatIndex)]?.length ?? 0;
    return myCount - botCount >= 3 ? 'reject' : 'accept';
  }

  if (match.game === 'doudizhu') {
    const gs = match.gameState as SerializedDoudizhuState;
    if (gs.phase === 'bidding') return 'accept';
    const totalCards = Object.values(gs.hands).reduce((sum, h) => sum + h.length, 0);
    if (totalCards >= 48) return 'accept';
    const myCount = gs.hands[String(myIndex)]?.length ?? 0;
    const botCount = gs.hands[String(botSeatIndex)]?.length ?? 0;
    const isTeammate =
      gs.landlordIndex >= 0 && myIndex !== gs.landlordIndex && botSeatIndex !== gs.landlordIndex;
    if (isTeammate) return 'accept';
    return myCount - botCount >= 3 ? 'reject' : 'accept';
  }

  const gs = match.gameState as SerializedYachtState;
  if (gs.round <= 2) return 'accept';
  const myScore = getTotalScore(gs.sheets[myIndex] ?? {});
  const botScore = getTotalScore(gs.sheets[botSeatIndex] ?? {});
  return botScore - myScore >= 25 ? 'reject' : 'accept';
}
