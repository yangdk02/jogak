import { Timestamp } from 'firebase/firestore';
import { createYutState, yutFinishedCount, yutSide, type YutState } from '../engines/yut';
import { eggRankName, eggSide, initialEggState, type EggState } from '../engines/eggBoom';
import { aliveBlindSeats, initialBlindState, type BlindState } from '../engines/blindauction';
import { DaifugoPile, dealDaifugo, getDaifugoClasses } from '../engines/daifugo';
import { dealDoudizhu, DoudizhuPile } from '../engines/doudizhu';
import {
  createInitialOneCardState,
  OneCardFinishReason,
  OneCardState,
  OneCardSuit,
} from '../engines/onecard';
import { ALL_CATEGORIES, getTotalScore, YachtCategory, YachtScoreSheet } from '../engines/yacht';
import {
  AvatarId,
  BotSpeed,
  Card,
  GAME_META,
  GameType,
  MatchRecord,
  PlayerStats,
  RoomSeat,
  RoomStatus,
  Spectator,
  UserSettings,
} from './game';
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

export interface StoredSpectator {
  id: string;
  nickname: string;
  avatar: AvatarId;
}

export interface RoomDoc {
  yutTeam?: boolean;
  startingDice?: 4 | 5;
  useActionCards?: boolean;
  roomId: string;
  code: string;
  title: string;
  game: GameType;
  maxPlayers: number;
  status: RoomStatus;
  hostId: string;
  botSpeed: BotSpeed;
  allowSpectators: boolean;
  isPrivate: boolean;
  passwordHash: string | null;
  seats: StoredSeat[];
  participantIds: string[];
  spectators: StoredSpectator[];
  spectatorIds: string[];
  activeMatchId: string | null;
  isPublic: true;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RoomMessageDoc {
  senderId: string;
  senderName: string;
  senderAvatar: AvatarId | null;
  text: string;
  isSystem: boolean;
  createdAt?: Timestamp | null;
}

export interface LobbyMessageDoc extends RoomMessageDoc {
  channel: 'lobby';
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
  scores?: number[];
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
  scores?: number[];
}

export const DOUDIZHU_ROUND_LIMITS = [3, 6, 9, 12] as const;
export type DoudizhuRoundLimit = (typeof DOUDIZHU_ROUND_LIMITS)[number];

export interface DoudizhuSeries {
  round: number;
  limit: DoudizhuRoundLimit;
  wins: number[];
  landlordGames: number[];
  landlordWins: number[];
}

export interface MatchStartOptions {
  yutTeam?: boolean;
  startingDice?: 4 | 5;
  useActionCards?: boolean;
  roundNumber?: number;
  prevClasses?: Record<string, string>;
  gameId?: number;
  doudizhuRounds?: DoudizhuRoundLimit;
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
  series?: DoudizhuSeries;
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
  series?: DoudizhuSeries;
}

export function daifugoTarget(seats: number): number {
  return seats * 3;
}

export function addDaifugoRound(scores: number[], finishOrder: number[]): number[] {
  const nextScores = [...scores];
  finishOrder.forEach((seat, rank) => { nextScores[seat] += scores.length - rank; });
  return nextScores;
}

export function addDoudizhuRound(series: DoudizhuSeries, landlord: number, winner: number): DoudizhuSeries {
  const landlordWon = winner === landlord;
  return {
    ...series,
    wins: series.wins.map((wins, i) => wins + Number((i === landlord) === landlordWon)),
    landlordGames: series.landlordGames.map((games, i) => games + Number(i === landlord)),
    landlordWins: series.landlordWins.map((wins, i) => wins + Number(i === landlord && landlordWon)),
  };
}

export function isBetweenCardRounds(
  state: SerializedDaifugoState | DaifugoRuntimeState | SerializedDoudizhuState | DoudizhuRuntimeState
): boolean {
  if (state.phase !== 'summary') return false;
  if ('roundNumber' in state) return !!state.scores && Math.max(...state.scores) < daifugoTarget(state.scores.length);
  return !!state.series && state.series.round < state.series.limit;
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

export interface SerializedOneCardState {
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
  attackTier: number;
  lastAttackWasJoker: boolean;
  freePlayAfterJoker: boolean;
  pendingSuitSelect: boolean;
  pendingKFollowUp: boolean;
  hands: Record<string, Card[]>;
  saidOneCard: boolean[];
  oneCardWindowIndex: number | null;
  bankrupt: boolean[];
  lastAction: string[];
  winnerIndex: number | null;
  finishReason: OneCardFinishReason | null;
  oneCardCallsByMe: number;
}

export type SerializedGameState =
  | SerializedDaifugoState
  | SerializedDoudizhuState
  | SerializedYachtState
  | SerializedOneCardState
  | YutState
  | EggState
  | BlindState;

export interface MatchDoc {
  botSpeed?: BotSpeed;
  roomId?: string;
  participantIds?: string[];
  forfeitedBy?: string | null;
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

export function isMultiplayerMatch(match: Pick<MatchDoc, 'seats' | 'participantIds'>): boolean {
  if (match.participantIds && match.participantIds.length > 1) return true;
  return match.seats.filter((s) => !s.isBot).length > 1;
}

export function isSoloOrBotOnlyMatch(match: Pick<MatchDoc, 'seats' | 'participantIds'>): boolean {
  return !isMultiplayerMatch(match);
}

export function isMatchParticipant(
  match: Pick<MatchDoc, 'ownerId' | 'seats' | 'participantIds'>,
  uid: string
): boolean {
  if (match.ownerId === uid) return true;
  if (match.participantIds?.includes(uid)) return true;
  return match.seats.some((s) => !s.isBot && s.id === uid);
}

export function hydrateSpectators(spectators: StoredSpectator[], uid: string): Spectator[] {
  return spectators.map((s) => ({
    ...s,
    isMe: s.id === uid,
  }));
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
  if (!quota || typeof quota.startedAt?.toMillis !== 'function') return MAX_WEEKLY_CANCEL_PROPOSALS;
  if (now >= quota.startedAt.toMillis() + CANCEL_WINDOW_MS) return MAX_WEEKLY_CANCEL_PROPOSALS;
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

function clampNum(val: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function cleanYachtSheet(sheet: YachtScoreSheet | null | undefined): YachtScoreSheet {
  const out: YachtScoreSheet = {};
  if (!sheet || typeof sheet !== 'object') return out;
  (Object.keys(sheet) as YachtCategory[]).forEach((k) => {
    if (!ALL_CATEGORIES.includes(k)) return;
    const val = sheet[k];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[k] = clampNum(val, 0, 50);
    }
  });
  return out;
}

export function serializeDaifugo(state: DaifugoRuntimeState): SerializedDaifugoState {
  const handsMap: Record<string, Card[]> = {};
  const seatCount = Math.max(1, state.hands.length);
  state.hands.forEach((h, i) => {
    handsMap[String(i)] = Array.isArray(h) ? h.map(cleanCard) : [];
  });
  return {
    roundNumber: clampNum(state.roundNumber, 1, 1000),
    hands: handsMap,
    turnIndex: clampNum(state.turnIndex, 0, seatCount - 1),
    pile: state.pile
      ? {
          cards: state.pile.cards.map(cleanCard),
          count: state.pile.count,
          strength: state.pile.strength,
          baseValue: state.pile.baseValue,
          ownerIndex: clampNum(state.pile.ownerIndex, 0, seatCount - 1),
          ownerName: String(state.pile.ownerName ?? '').slice(0, 24),
        }
      : null,
    passed: Array.from({ length: seatCount }, (_, i) => Boolean(state.passed?.[i])),
    finishOrder: Array.isArray(state.finishOrder) ? [...state.finishOrder] : [],
    reversed: Boolean(state.reversed),
    revolutionsByMe: clampNum(state.revolutionsByMe, 0, 50),
    lastAction: Array.from({ length: seatCount }, (_, i) => String(state.lastAction?.[i] ?? '').slice(0, 40)),
    phase: state.phase === 'summary' ? 'summary' : 'playing',
    classes: { ...(state.classes ?? {}) },
    ...(state.scores ? { scores: [...state.scores] } : {}),
  };
}

export function deserializeDaifugo(raw: SerializedDaifugoState, seatCount: number): DaifugoRuntimeState {
  const count = Math.max(1, seatCount);
  const hands: Card[][] = [];
  for (let i = 0; i < count; i++) {
    hands.push((raw.hands?.[String(i)] ?? []).map(cleanCard));
  }
  return {
    roundNumber: clampNum(raw.roundNumber ?? 1, 1, 1000),
    hands,
    turnIndex: clampNum(raw.turnIndex ?? 0, 0, count - 1),
    pile: raw.pile ? { ...raw.pile, cards: (raw.pile.cards ?? []).map(cleanCard) } : null,
    passed: Array.from({ length: count }, (_, i) => Boolean(raw.passed?.[i])),
    finishOrder: Array.isArray(raw.finishOrder) ? [...raw.finishOrder] : [],
    reversed: Boolean(raw.reversed),
    revolutionsByMe: clampNum(raw.revolutionsByMe ?? 0, 0, 50),
    lastAction: Array.from({ length: count }, (_, i) => String(raw.lastAction?.[i] ?? '')),
    phase: raw.phase === 'summary' ? 'summary' : 'playing',
    classes: { ...(raw.classes ?? {}) },
    ...(raw.scores ? { scores: [...raw.scores] } : {}),
  };
}

function normalizeBid(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return clampNum(v, 0, 3);
}

export function serializeDoudizhu(state: DoudizhuRuntimeState): SerializedDoudizhuState {
  return {
    gameId: clampNum(state.gameId, 0, 10000),
    phase: state.phase === 'playing' || state.phase === 'summary' ? state.phase : 'bidding',
    hands: {
      '0': (state.hands?.[0] ?? []).map(cleanCard),
      '1': (state.hands?.[1] ?? []).map(cleanCard),
      '2': (state.hands?.[2] ?? []).map(cleanCard),
    },
    kitty: (state.kitty ?? []).map(cleanCard),
    turnIndex: clampNum(state.turnIndex, 0, 2),
    bids: [0, 1, 2].map((i) => normalizeBid(state.bids?.[i])),
    highBid: clampNum(state.highBid, 0, 3),
    highBidder: clampNum(state.highBidder, -1, 2),
    bidCount: clampNum(state.bidCount, 0, 3),
    landlordIndex: clampNum(state.landlordIndex, -1, 2),
    multiplier: clampNum(state.multiplier, 1, 1048576),
    pile:
      state.pile && state.pile.eval
        ? {
            cards: (state.pile.cards ?? []).map(cleanCard),
            eval: { ...state.pile.eval },
            ownerIndex: clampNum(state.pile.ownerIndex, 0, 2),
            ownerName: String(state.pile.ownerName ?? '').slice(0, 24),
          }
        : null,
    passStreak: clampNum(state.passStreak, 0, 3),
    lastAction: [0, 1, 2].map((i) => String(state.lastAction?.[i] ?? '').slice(0, 40)),
    bombsByMe: clampNum(state.bombsByMe, 0, 20),
    winnerIndex:
      typeof state.winnerIndex === 'number' && Number.isFinite(state.winnerIndex)
        ? clampNum(state.winnerIndex, 0, 2)
        : null,
    ...(state.series ? { series: state.series } : {}),
  };
}

export function deserializeDoudizhu(raw: SerializedDoudizhuState): DoudizhuRuntimeState {
  return {
    gameId: clampNum(raw.gameId ?? 1, 0, 10000),
    phase: raw.phase === 'playing' || raw.phase === 'summary' ? raw.phase : 'bidding',
    hands: [
      (raw.hands?.['0'] ?? []).map(cleanCard),
      (raw.hands?.['1'] ?? []).map(cleanCard),
      (raw.hands?.['2'] ?? []).map(cleanCard),
    ],
    kitty: (raw.kitty ?? []).map(cleanCard),
    turnIndex: clampNum(raw.turnIndex ?? 0, 0, 2),
    bids: [0, 1, 2].map((i) => normalizeBid(raw.bids?.[i])),
    highBid: clampNum(raw.highBid ?? 0, 0, 3),
    highBidder: clampNum(raw.highBidder ?? -1, -1, 2),
    bidCount: clampNum(raw.bidCount ?? 0, 0, 3),
    landlordIndex: clampNum(raw.landlordIndex ?? -1, -1, 2),
    multiplier: clampNum(raw.multiplier ?? 1, 1, 1048576),
    pile:
      raw.pile && raw.pile.eval
        ? { ...raw.pile, cards: (raw.pile.cards ?? []).map(cleanCard), eval: { ...raw.pile.eval } }
        : null,
    passStreak: clampNum(raw.passStreak ?? 0, 0, 3),
    lastAction: [0, 1, 2].map((i) => String(raw.lastAction?.[i] ?? '')),
    bombsByMe: clampNum(raw.bombsByMe ?? 0, 0, 20),
    winnerIndex:
      typeof raw.winnerIndex === 'number' && Number.isFinite(raw.winnerIndex)
        ? clampNum(raw.winnerIndex, 0, 2)
        : null,
    ...(raw.series ? { series: raw.series } : {}),
  };
}

export function sanitizeYachtState(state: SerializedYachtState, seatCount?: number): SerializedYachtState {
  const rawSheets = Array.isArray(state.sheets) ? state.sheets : [];
  const targetLen = clampNum(seatCount ?? (rawSheets.length || 1), 1, 6);
  const sheets = Array.from({ length: targetLen }, (_, i) => cleanYachtSheet(rawSheets[i]));
  const rawDice = Array.isArray(state.dice) ? state.dice : [];
  const dice = Array.from({ length: 5 }, (_, i) => clampNum(rawDice[i] ?? 1, 1, 6));
  const rawSel = Array.isArray(state.selectedToRoll) ? state.selectedToRoll : [];
  const selectedToRoll = Array.from({ length: 5 }, (_, i) => Boolean(rawSel[i]));
  const validLastPick =
    state.lastPick && ALL_CATEGORIES.includes(state.lastPick.category)
      ? {
          playerIndex: clampNum(state.lastPick.playerIndex, 0, targetLen - 1),
          category: state.lastPick.category,
        }
      : null;
  return {
    gameId: clampNum(state.gameId ?? 1, 0, 10000),
    phase: state.phase === 'summary' ? 'summary' : 'playing',
    round: clampNum(state.round ?? 1, 1, 12),
    turnIndex: clampNum(state.turnIndex ?? 0, 0, targetLen - 1),
    dice,
    selectedToRoll,
    rollsLeft: clampNum(state.rollsLeft ?? 3, 0, 3),
    hasRolled: Boolean(state.hasRolled),
    sheets,
    lastPick: validLastPick,
  };
}

function normalizeOneCardSuit(raw: unknown): OneCardSuit {
  return raw === 'D' || raw === 'H' || raw === 'C' || raw === 'S' ? raw : 'S';
}

function normalizeOneCardFinishReason(raw: unknown): OneCardFinishReason | null {
  return raw === 'empty' || raw === 'last_standing' || raw === 'deck_empty' ? raw : null;
}

export function serializeOneCard(state: OneCardState): SerializedOneCardState {
  const seatCount = Math.min(6, Math.max(2, state.hands.length));
  const handsMap: Record<string, Card[]> = {};
  for (let i = 0; i < seatCount; i++) {
    handsMap[String(i)] = Array.isArray(state.hands[i]) ? state.hands[i].map(cleanCard) : [];
  }
  const deck = Array.isArray(state.deck) ? state.deck.slice(0, 54).map(cleanCard) : [];
  const discardPile = Array.isArray(state.discardPile) ? state.discardPile.slice(0, 54).map(cleanCard) : [];
  const topCard = state.topCard ? cleanCard(state.topCard) : (discardPile[discardPile.length - 1] ?? { id: 'S-4', suit: 'S', value: 4, label: '4' });
  return {
    gameId: clampNum(state.gameId, 0, 10000),
    phase: state.phase === 'summary' ? 'summary' : 'playing',
    direction: state.direction === -1 ? -1 : 1,
    turnIndex: clampNum(state.turnIndex, 0, seatCount - 1),
    currentSuit: normalizeOneCardSuit(state.currentSuit),
    suitChangedBySeven: Boolean(state.suitChangedBySeven),
    topCard,
    deck,
    discardPile,
    attackStack: clampNum(state.attackStack, 0, 54),
    attackTier: clampNum(state.attackTier, 0, 5),
    lastAttackWasJoker: Boolean(state.lastAttackWasJoker),
    freePlayAfterJoker: Boolean(state.freePlayAfterJoker),
    pendingSuitSelect: Boolean(state.pendingSuitSelect),
    pendingKFollowUp: Boolean(state.pendingKFollowUp),
    hands: handsMap,
    saidOneCard: Array.from({ length: seatCount }, (_, i) => Boolean(state.saidOneCard?.[i])),
    oneCardWindowIndex:
      typeof state.oneCardWindowIndex === 'number' && Number.isFinite(state.oneCardWindowIndex)
        ? clampNum(state.oneCardWindowIndex, 0, seatCount - 1)
        : null,
    bankrupt: Array.from({ length: seatCount }, (_, i) => Boolean(state.bankrupt?.[i])),
    lastAction: Array.from({ length: seatCount }, (_, i) => String(state.lastAction?.[i] ?? '').slice(0, 40)),
    winnerIndex:
      typeof state.winnerIndex === 'number' && Number.isFinite(state.winnerIndex)
        ? clampNum(state.winnerIndex, 0, seatCount - 1)
        : null,
    finishReason: normalizeOneCardFinishReason(state.finishReason),
    oneCardCallsByMe: clampNum(state.oneCardCallsByMe, 0, 50),
  };
}

export function deserializeOneCard(raw: SerializedOneCardState, seatCount: number): OneCardState {
  const count = Math.min(6, Math.max(2, seatCount));
  const hands: Card[][] = [];
  for (let i = 0; i < count; i++) {
    hands.push((raw.hands?.[String(i)] ?? []).map(cleanCard));
  }
  const deck = Array.isArray(raw.deck) ? raw.deck.map(cleanCard) : [];
  const discardPile = Array.isArray(raw.discardPile) ? raw.discardPile.map(cleanCard) : [];
  const topCard = raw.topCard ? cleanCard(raw.topCard) : (discardPile[discardPile.length - 1] ?? { id: 'S-4', suit: 'S', value: 4, label: '4' });
  return {
    gameId: clampNum(raw.gameId ?? 1, 0, 10000),
    phase: raw.phase === 'summary' ? 'summary' : 'playing',
    direction: raw.direction === -1 ? -1 : 1,
    turnIndex: clampNum(raw.turnIndex ?? 0, 0, count - 1),
    currentSuit: normalizeOneCardSuit(raw.currentSuit),
    suitChangedBySeven: Boolean(raw.suitChangedBySeven),
    topCard,
    deck,
    discardPile,
    attackStack: clampNum(raw.attackStack ?? 0, 0, 54),
    attackTier: clampNum(raw.attackTier ?? 0, 0, 5),
    lastAttackWasJoker: Boolean(raw.lastAttackWasJoker),
    freePlayAfterJoker: Boolean(raw.freePlayAfterJoker),
    pendingSuitSelect: Boolean(raw.pendingSuitSelect),
    pendingKFollowUp: Boolean(raw.pendingKFollowUp),
    hands,
    saidOneCard: Array.from({ length: count }, (_, i) => Boolean(raw.saidOneCard?.[i])),
    oneCardWindowIndex:
      typeof raw.oneCardWindowIndex === 'number' && Number.isFinite(raw.oneCardWindowIndex)
        ? clampNum(raw.oneCardWindowIndex, 0, count - 1)
        : null,
    bankrupt: Array.from({ length: count }, (_, i) => Boolean(raw.bankrupt?.[i])),
    lastAction: Array.from({ length: count }, (_, i) => String(raw.lastAction?.[i] ?? '')),
    winnerIndex:
      typeof raw.winnerIndex === 'number' && Number.isFinite(raw.winnerIndex)
        ? clampNum(raw.winnerIndex, 0, count - 1)
        : null,
    finishReason: normalizeOneCardFinishReason(raw.finishReason),
    oneCardCallsByMe: clampNum(raw.oneCardCallsByMe ?? 0, 0, 50),
  };
}

export function createInitialGameState(
  game: GameType,
  seatCount: number,
  options?: MatchStartOptions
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
      scores: Array.from({ length: seatCount }, () => 0),
    });
  }

  if (game === 'doudizhu') {
    const { hands, kitty } = dealDoudizhu();
    const limit = options?.doudizhuRounds ?? 3;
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
      series: { round: 1, limit, wins: [0, 0, 0], landlordGames: [0, 0, 0], landlordWins: [0, 0, 0] },
    });
  }

  if (game === 'onecard') {
    return serializeOneCard(createInitialOneCardState(seatCount, options?.gameId ?? 1));
  }
  if (game === 'yut') return createYutState(seatCount, options?.yutTeam);
  if (game === 'eggboom') return initialEggState();
  if (game === 'blindauction') {
    return initialBlindState(seatCount, {
      startingDice: options?.startingDice === 5 ? 5 : 4,
      useActionCards: options?.useActionCards !== false,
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
  if (match.game === 'eggboom') {
    const state = match.gameState as EggState;
    return `${state.round}판 · ${eggRankName(state.level)}급 · 2:2 팀전`;
  }
  if (match.game === 'blindauction') {
    const state = match.gameState as BlindState;
    return `${state.round}라운드 · 생존 ${aliveBlindSeats(state).length}명`;
  }
  if (match.game === 'yut') {
    const state = match.gameState as YutState;
    return `${state.team ? '2:2 팀전' : '개인전'} · 완주 ${yutFinishedCount(state, yutSide(state.turnIndex, state.team))} / 4`;
  }
  if (match.game === 'daifugo') {
    const gs = match.gameState as SerializedDaifugoState;
    return gs.scores ? `${gs.roundNumber}판 · 목표 ${daifugoTarget(match.seats.length)}점` : `${gs.roundNumber}판`;
  }
  if (match.game === 'doudizhu') {
    const gs = match.gameState as SerializedDoudizhuState;
    const phase = gs.phase === 'bidding' ? '지주 정하는 중' : `배수 ×${gs.multiplier}`;
    return gs.series ? `${gs.series.round} / ${gs.series.limit}판 · ${phase}` : phase;
  }
  if (match.game === 'onecard') {
    const gs = match.gameState as SerializedOneCardState;
    return gs.attackStack > 0 ? `공격 누적 +${gs.attackStack}장` : `남은 덱 ${gs.deck.length}장`;
  }
  const gs = match.gameState as SerializedYachtState;
  return `라운드 ${gs.round} / 12`;
}

export interface ParticipantOutcome {
  nextStats?: PlayerStats;
  result: MatchRecord['result'];
  summary: string;
  detail: string;
  toastMsg: string;
  sound: 'win' | 'lose' | 'clear';
  earnsAvatarWin: boolean;
}

export function computeParticipantOutcome(
  match: MatchDoc,
  uid: string,
  prevStats: PlayerStats,
  localCounts?: { revolutions?: number; bombs?: number; oneCardCalls?: number }
): ParticipantOutcome {
  const myIdx = match.seats.findIndex((s) => !s.isBot && s.id === uid);

  if (match.status === 'cancelled') {
    const isSoloOrBot = match.endReason === 'solo_cancel' || isSoloOrBotOnlyMatch(match);
    return {
      result: 'cancelled',
      summary: isSoloOrBot ? '경기 취소 (무효)' : '합의 취소 (무효)',
      detail: isSoloOrBot ? '전적 미반영' : '참가자 전원 동의 · 전적 미반영',
      toastMsg: isSoloOrBot
        ? '경기가 무효 처리되었습니다.'
        : '참가자 전원 동의로 경기가 무효 처리되었습니다.',
      sound: 'clear',
      earnsAvatarWin: false,
    };
  }

  if (match.game === 'eggboom') {
    const state = match.gameState as EggState;
    const forfeited = match.status === 'forfeited';
    const quitter = match.seats.findIndex((seat) => seat.id === (match.forfeitedBy ?? match.ownerId));
    const side = eggSide(myIdx);
    const won = myIdx >= 0 && (forfeited ? eggSide(quitter) !== side : state.wonSide === side);
    const stats = prevStats.eggboom ?? { games: 0, wins: 0 };
    return {
      nextStats: { ...prevStats, eggboom: { games: stats.games + 1, wins: stats.wins + Number(won) } },
      result: forfeited && quitter === myIdx ? 'forfeit' : won ? 'win' : 'lose',
      summary: won ? (forfeited ? '기권승' : '팀 승리') : '팀 패배',
      detail: `${state.round}판 · ${eggRankName(state.levels[side] ?? 2)}급`,
      toastMsg: won ? '에그 붐 승리!' : '에그 붐이 끝났습니다.',
      sound: won ? 'win' : 'lose', earnsAvatarWin: won && !forfeited,
    };
  }
  if (match.game === 'blindauction') {
    const state = match.gameState as BlindState;
    const forfeited = match.status === 'forfeited';
    const quitterId = match.forfeitedBy ?? match.ownerId;
    const quitterName = match.seats.find((s) => s.id === quitterId)?.nickname ?? '상대';
    const won = myIdx >= 0 && (forfeited ? quitterId !== uid : state.winnerIndex === myIdx);
    const myCalls = myIdx >= 0 ? (state.callSuccesses?.[myIdx] ?? 0) : 0;
    const myBluffs = myIdx >= 0 ? (state.bluffSurvivals?.[myIdx] ?? 0) : 0;
    const prev = prevStats.blindauction ?? { games: 0, wins: 0, successfulCalls: 0, bluffSurvivals: 0 };
    return {
      nextStats: {
        ...prevStats,
        blindauction: {
          games: prev.games + 1,
          wins: prev.wins + Number(won),
          successfulCalls: prev.successfulCalls + myCalls,
          bluffSurvivals: prev.bluffSurvivals + myBluffs,
        },
      },
      result: forfeited && quitterId === uid ? 'forfeit' : won ? 'win' : 'lose',
      summary: won ? (forfeited ? '기권승' : '최후 생존 승리') : (forfeited && quitterId === uid ? '기권 패배' : '탈락'),
      detail: forfeited
        ? `${quitterName}님 기권 · ${state.round}라운드`
        : `${state.round}라운드 · 감정 적발 ${myCalls}회 · 블러프 ${myBluffs}회`,
      toastMsg: won ? '블라인드 옥션 최종 우승!' : forfeited && quitterId === uid ? '경기를 기권했습니다.' : '블라인드 옥션이 끝났습니다.',
      sound: won ? 'win' : 'lose',
      earnsAvatarWin: won && !forfeited && isMultiplayerMatch(match),
    };
  }
  if (match.game === 'yut') {
    const state = match.gameState as YutState;
    const side = yutSide(myIdx, state.team);
    const forfeited = match.status === 'forfeited';
    const quitter = match.seats.findIndex((seat) => seat.id === (match.forfeitedBy ?? match.ownerId));
    const lostByForfeit = forfeited && yutSide(quitter, state.team) === side;
    const won = myIdx >= 0 && (forfeited ? !lostByForfeit : state.winnerSide === side);
    const stats = prevStats.yut ?? { games: 0, wins: 0 };
    return {
      nextStats: { ...prevStats, yut: { games: stats.games + 1, wins: stats.wins + Number(won) } },
      result: forfeited && quitter === myIdx ? 'forfeit' : won ? 'win' : 'lose',
      summary: won ? (forfeited ? '기권승' : '승리') : (lostByForfeit ? '기권 패배' : '패배'),
      detail: `${state.team ? '2:2 팀전' : `${match.seats.length}인 개인전`} · 완주 ${yutFinishedCount(state, side)} / 4`,
      toastMsg: won ? '윷놀이 승리!' : '윷놀이가 끝났습니다.',
      sound: won ? 'win' : 'lose',
      earnsAvatarWin: won && !forfeited,
    };
  }

  if (match.status === 'forfeited') {
    const forfeiterId = match.forfeitedBy ?? match.ownerId;
    const forfeiterIdx = match.seats.findIndex((s) => s.id === forfeiterId);
    const forfeiterName = match.seats[forfeiterIdx]?.nickname ?? '상대';

    if (forfeiterId === uid) {
      if (match.game === 'daifugo') {
        return {
          nextStats: {
            ...prevStats,
            daifugo: {
              ...prevStats.daifugo,
              games: prevStats.daifugo.games + 1,
              currentStreak: 0,
            },
          },
          result: 'forfeit',
          summary: '기권 패배',
          detail: `${match.seats.length}인 경기 기권 · 연승 초기화`,
          toastMsg: '경기를 기권했습니다. 패배가 전적에 반영되었습니다.',
          sound: 'lose',
          earnsAvatarWin: false,
        };
      }
      if (match.game === 'doudizhu') {
        const gs = match.gameState as SerializedDoudizhuState;
        const isLandlord = gs.landlordIndex >= 0 && gs.landlordIndex === myIdx;
        const mult = Math.max(1, gs.multiplier || 1);
        const base = Math.min(80, 14 + mult * 6);
        const delta = -Math.round(base * 0.75);
        return {
          nextStats: {
            ...prevStats,
            doudizhu: {
              ...prevStats.doudizhu,
              games: prevStats.doudizhu.games + 1,
              landlordGames: prevStats.doudizhu.landlordGames + (isLandlord ? 1 : 0),
              farmerGames: prevStats.doudizhu.farmerGames + (!isLandlord ? 1 : 0),
              rating: Math.max(800, prevStats.doudizhu.rating + delta),
            },
          },
          result: 'forfeit',
          summary: '기권 패배',
          detail: `배수 ×${mult} · 실력 점수 ${delta}`,
          toastMsg: '경기를 기권했습니다. 패배가 전적에 반영되었습니다.',
          sound: 'lose',
          earnsAvatarWin: false,
        };
      }
      if (match.game === 'onecard') {
        const oc = prevStats.onecard ?? { games: 0, wins: 0, bankrupted: 0, oneCardCalls: 0 };
        return {
          nextStats: {
            ...prevStats,
            onecard: {
              ...oc,
              games: oc.games + 1,
            },
          },
          result: 'forfeit',
          summary: '기권 패배',
          detail: `${match.seats.length}인 경기 기권`,
          toastMsg: '경기를 기권했습니다. 패배가 전적에 반영되었습니다.',
          sound: 'lose',
          earnsAvatarWin: false,
        };
      }
      return {
        nextStats: {
          ...prevStats,
          yacht: {
            ...prevStats.yacht,
            games: prevStats.yacht.games + 1,
          },
        },
        result: 'forfeit',
        summary: '기권 패배',
        detail:
          match.seats.length === 1
            ? '솔로 경기 기권 · 최고점 미반영'
            : `${match.seats.length}인 경기 기권`,
        toastMsg: '경기를 기권했습니다. 패배가 전적에 반영되었습니다.',
        sound: 'lose',
        earnsAvatarWin: false,
      };
    }

    // Opponent or teammate forfeited
    if (match.game === 'daifugo') {
      const nextStreak = prevStats.daifugo.currentStreak + 1;
      return {
        nextStats: {
          ...prevStats,
          daifugo: {
            ...prevStats.daifugo,
            games: prevStats.daifugo.games + 1,
            wins: prevStats.daifugo.wins + 1,
            currentStreak: nextStreak,
            bestStreak: Math.max(prevStats.daifugo.bestStreak, nextStreak),
          },
        },
        result: 'win',
        summary: '기권승',
        detail: `${forfeiterName}님 기권 · ${match.seats.length}인 경기`,
        toastMsg: `${forfeiterName}님이 기권하여 승리했습니다.`,
        sound: 'win',
        earnsAvatarWin: false,
      };
    }
    if (match.game === 'doudizhu') {
      const gs = match.gameState as SerializedDoudizhuState;
      const myIsLandlord = gs.landlordIndex >= 0 && gs.landlordIndex === myIdx;
      const forfeiterIsLandlord = gs.landlordIndex >= 0 && gs.landlordIndex === forfeiterIdx;
      if (gs.landlordIndex < 0 || (!myIsLandlord && !forfeiterIsLandlord)) {
        return {
          result: 'cancelled',
          summary: '기권 무효',
          detail: `${forfeiterName}님 기권 · 전적 미반영`,
          toastMsg: `${forfeiterName}님이 기권하여 경기가 무효 처리되었습니다.`,
          sound: 'clear',
          earnsAvatarWin: false,
        };
      }
      const mult = Math.max(1, gs.multiplier || 1);
      const base = Math.min(80, 14 + mult * 6);
      return {
        nextStats: {
          ...prevStats,
          doudizhu: {
            ...prevStats.doudizhu,
            games: prevStats.doudizhu.games + 1,
            landlordGames: prevStats.doudizhu.landlordGames + (myIsLandlord ? 1 : 0),
            landlordWins: prevStats.doudizhu.landlordWins + (myIsLandlord ? 1 : 0),
            farmerGames: prevStats.doudizhu.farmerGames + (!myIsLandlord ? 1 : 0),
            farmerWins: prevStats.doudizhu.farmerWins + (!myIsLandlord ? 1 : 0),
            rating: Math.max(800, prevStats.doudizhu.rating + base),
          },
        },
        result: 'win',
        summary: '기권승',
        detail: `${forfeiterName}님 기권 · 실력 점수 +${base}`,
        toastMsg: `${forfeiterName}님이 기권하여 승리했습니다. 실력 점수 +${base}`,
        sound: 'win',
        earnsAvatarWin: false,
      };
    }
    if (match.game === 'onecard') {
      const oc = prevStats.onecard ?? { games: 0, wins: 0, bankrupted: 0, oneCardCalls: 0 };
      return {
        nextStats: {
          ...prevStats,
          onecard: {
            ...oc,
            games: oc.games + 1,
            wins: oc.wins + 1,
          },
        },
        result: 'win',
        summary: '기권승',
        detail: `${forfeiterName}님 기권 · ${match.seats.length}인 경기`,
        toastMsg: `${forfeiterName}님이 기권하여 승리했습니다.`,
        sound: 'win',
        earnsAvatarWin: false,
      };
    }
    return {
      nextStats: {
        ...prevStats,
        yacht: {
          ...prevStats.yacht,
          games: prevStats.yacht.games + 1,
          wins: prevStats.yacht.wins + 1,
        },
      },
      result: 'win',
      summary: '기권승',
      detail: `${forfeiterName}님 기권 · ${match.seats.length}인 경기`,
      toastMsg: `${forfeiterName}님이 기권하여 승리했습니다.`,
      sound: 'win',
      earnsAvatarWin: false,
    };
  }

  // Normal finished match
  if (match.game === 'daifugo') {
    const gs = match.gameState as SerializedDaifugoState;
    const rawPos = gs.finishOrder.indexOf(myIdx);
    const rank = rawPos >= 0 ? rawPos + 1 : match.seats.length;
    const won = rank === 1;
    const labels = getDaifugoClasses(match.seats.length);
    const className = labels[rank - 1] ?? '평민';
    const rev = localCounts?.revolutions ?? 0;
    const d = prevStats.daifugo;
    const nextStreak = won ? d.currentStreak + 1 : 0;
    return {
      nextStats: {
        ...prevStats,
        daifugo: {
          games: d.games + 1,
          wins: d.wins + (won ? 1 : 0),
          currentStreak: nextStreak,
          bestStreak: Math.max(d.bestStreak, nextStreak),
          revolutions: d.revolutions + rev,
        },
      },
      result: won ? 'win' : 'lose',
      summary: `${className} (${rank}위 / ${match.seats.length}인)`,
      detail: `${gs.roundNumber}판 · 혁명 ${rev}회`,
      toastMsg: won
        ? '대부호 달성! 전적이 계정에 저장되었습니다.'
        : `${className} (${rank}위) 기록 저장됨.`,
      sound: won ? 'win' : 'lose',
      earnsAvatarWin: won && match.seats.length > 1,
    };
  }

  if (match.game === 'doudizhu') {
    const gs = match.gameState as SerializedDoudizhuState;
    if (gs.series) {
      const { limit, wins, landlordGames, landlordWins } = gs.series;
      const myWins = wins[myIdx] ?? 0;
      const maxWins = Math.max(...wins);
      const drawn = myWins === maxWins && wins.filter((count) => count === maxWins).length > 1;
      const won = myWins === maxWins && !drawn;
      const summary = `${myWins}승 / ${limit}판 · ${drawn ? '공동 1위' : won ? '승리' : '패배'}`;
      const landlordCount = landlordGames[myIdx] ?? 0;
      const landlordWinCount = landlordWins[myIdx] ?? 0;
      const ratingDelta = drawn ? 0 : won ? 20 : -15;
      const z = prevStats.doudizhu;
      const bombs = localCounts?.bombs ?? 0;
      return {
        nextStats: {
          ...prevStats,
          doudizhu: {
            games: z.games + limit,
            landlordGames: z.landlordGames + landlordCount,
            landlordWins: z.landlordWins + landlordWinCount,
            farmerGames: z.farmerGames + (limit - landlordCount),
            farmerWins: z.farmerWins + (myWins - landlordWinCount),
            bombsUsed: z.bombsUsed + bombs,
            rating: Math.max(800, z.rating + ratingDelta),
          },
        },
        result: drawn ? 'draw' : won ? 'win' : 'lose',
        summary,
        detail: `폭탄 ${bombs}회 · 실력 점수 ${ratingDelta > 0 ? '+' : ''}${ratingDelta}`,
        toastMsg: `${GAME_META.doudizhu.name} ${summary}`,
        sound: drawn ? 'clear' : won ? 'win' : 'lose',
        earnsAvatarWin: won,
      };
    }
    const landlordWon = gs.winnerIndex !== null && gs.winnerIndex === gs.landlordIndex;
    const myRole = myIdx === gs.landlordIndex ? 'landlord' : 'farmer';
    const won = myRole === 'landlord' ? landlordWon : !landlordWon;
    const mult = Math.max(1, gs.multiplier || 1);
    const base = Math.min(80, 14 + mult * 6);
    const ratingDelta = won ? base : -Math.round(base * 0.75);
    const bombs = localCounts?.bombs ?? 0;
    const z = prevStats.doudizhu;
    const roleKr = myRole === 'landlord' ? '지주' : '소작농';
    const deltaStr = ratingDelta >= 0 ? `+${ratingDelta}` : `${ratingDelta}`;
    return {
      nextStats: {
        ...prevStats,
        doudizhu: {
          games: z.games + 1,
          landlordGames: z.landlordGames + (myRole === 'landlord' ? 1 : 0),
          landlordWins: z.landlordWins + (myRole === 'landlord' && won ? 1 : 0),
          farmerGames: z.farmerGames + (myRole === 'farmer' ? 1 : 0),
          farmerWins: z.farmerWins + (myRole === 'farmer' && won ? 1 : 0),
          bombsUsed: z.bombsUsed + bombs,
          rating: Math.max(800, z.rating + ratingDelta),
        },
      },
      result: won ? 'win' : 'lose',
      summary: `${roleKr} ${won ? '승리' : '패배'}`,
      detail: `배수 ×${mult} · 폭탄 ${bombs}회 · 실력 점수 ${deltaStr}`,
      toastMsg: `${roleKr} ${won ? '승리' : '패배'}! 실력 점수 ${deltaStr}`,
      sound: won ? 'win' : 'lose',
      earnsAvatarWin: won && match.seats.length > 1,
    };
  }

  if (match.game === 'onecard') {
    const gs = match.gameState as SerializedOneCardState;
    const won = gs.winnerIndex !== null && gs.winnerIndex === myIdx;
    const isBankrupt = myIdx >= 0 ? Boolean(gs.bankrupt[myIdx]) : false;
    const oc = prevStats.onecard ?? { games: 0, wins: 0, bankrupted: 0, oneCardCalls: 0 };
    const reasonLabel =
      gs.finishReason === 'last_standing'
        ? '최후 1인 생존'
        : gs.finishReason === 'deck_empty'
          ? '카드 소진 판정'
          : '손패 0장';
    return {
      nextStats: {
        ...prevStats,
        onecard: {
          games: oc.games + 1,
          wins: oc.wins + (won ? 1 : 0),
          bankrupted: oc.bankrupted + (isBankrupt ? 1 : 0),
          oneCardCalls: oc.oneCardCalls + (localCounts?.oneCardCalls ?? 0),
        },
      },
      result: won ? 'win' : 'lose',
      summary: won ? '승리' : isBankrupt ? '파산 패배' : '패배',
      detail: `${match.seats.length}인 경기 · ${reasonLabel}`,
      toastMsg: won
        ? '원카드 승리! 전적이 계정에 저장되었습니다.'
        : isBankrupt
          ? '파산했습니다. 전적이 계정에 저장되었습니다.'
          : '원카드 종료! 전적이 계정에 저장되었습니다.',
      sound: won ? 'win' : 'lose',
      earnsAvatarWin: won && match.seats.length > 1,
    };
  }

  const gs = match.gameState as SerializedYachtState;
  const totals = gs.sheets.map((s) => getTotalScore(s));
  const maxTotal = totals.length > 0 ? Math.max(...totals) : 0;
  const winners = totals.filter((t) => t === maxTotal).length;
  const myScore = myIdx >= 0 ? totals[myIdx] ?? 0 : 0;
  const isSolo = match.seats.length === 1;
  const isDraw = !isSolo && myScore === maxTotal && winners > 1;
  const won = isSolo || (myScore === maxTotal && !isDraw);
  const yachtHits = myIdx >= 0 && gs.sheets[myIdx]?.yacht === 50 ? 1 : 0;
  const y = prevStats.yacht;
  return {
    nextStats: {
      ...prevStats,
      yacht: {
        games: y.games + 1,
        wins: y.wins + (won ? 1 : 0),
        bestScore: Math.max(y.bestScore, myScore),
        totalScore: y.totalScore + myScore,
        yachtCount: y.yachtCount + yachtHits,
      },
    },
    result: isDraw ? 'draw' : won ? 'win' : 'lose',
    summary: `${myScore}점 (${isSolo ? '솔로' : won ? '승리' : isDraw ? '무승부' : '패배'})`,
    detail: yachtHits > 0 ? '요트 50점 달성!' : `${match.seats.length}인 경기`,
    toastMsg: `요트 ${myScore}점 기록이 계정에 저장되었습니다.`,
    sound: won ? 'win' : 'lose',
    earnsAvatarWin: won && !isSolo && match.seats.length > 1,
  };
}
