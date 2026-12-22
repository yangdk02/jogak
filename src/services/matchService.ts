import { FirebaseError } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_SETTINGS, EMPTY_STATS } from '../data/seed';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AVATAR_ITEM_IDS, AVATAR_ITEM_PRICE, AVATAR_WIN_BONUS, AvatarItemId, AvatarStyle,
  AvatarWallet, readAvatarWallet, sanitizeAvatarStyle,
} from '../types/avatar';
import {
  AvatarId,
  BotSpeed,
  GAME_META,
  GameType,
  LeaderboardEntry,
  MatchRecord,
  PlayerStats,
  RoomSeat,
  UserProfile,
  UserSettings,
} from '../types/game';
import {
  CancelProposal,
  computeParticipantOutcome,
  createInitialGameState,
  isMatchParticipant,
  MatchDoc,
  MatchEndReason,
  MatchStatus,
  MatchStartOptions,
  MAX_WEEKLY_CANCEL_PROPOSALS,
  ParticipantOutcome,
  remainingCancelProposals,
  RoomDoc,
  sanitizeSeat,
  SerializedGameState,
  UserAccountDoc,
} from '../types/match';

const VALID_AVATARS: AvatarId[] = ['cat', 'dog', 'rabbit', 'bear', 'penguin', 'fox'];

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

export function sanitizeNickname(raw: string | null | undefined, fallback = '하늘조각'): string {
  const cleaned = (raw ?? '').trim().slice(0, 12);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeBio(raw: string | null | undefined): string {
  return (raw ?? '').trim().slice(0, 60);
}

export function sanitizeAvatar(raw: string | null | undefined): AvatarId {
  return VALID_AVATARS.includes(raw as AvatarId) ? (raw as AvatarId) : 'cat';
}

export function normalizeBotSpeed(raw: unknown, fallback: BotSpeed = 'normal'): BotSpeed {
  return raw === 'fast' || raw === 'slow' || raw === 'normal' ? raw : fallback;
}

export function sanitizeSettings(raw?: Partial<UserSettings> | null): UserSettings {
  return {
    sfxEnabled: raw?.sfxEnabled ?? DEFAULT_SETTINGS.sfxEnabled,
    sfxVolume: clampInt(raw?.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume, 0, 100),
    highlightPlayable: raw?.highlightPlayable ?? DEFAULT_SETTINGS.highlightPlayable,
    defaultSort: raw?.defaultSort === 'count' ? 'count' : 'rank',
    theme: raw?.theme === 'teal' || raw?.theme === 'lavender' ? raw.theme : 'sky',
  };
}

export function sanitizeStats(raw?: Partial<PlayerStats> | null): PlayerStats {
  const d = raw?.daifugo ?? EMPTY_STATS.daifugo;
  const z = raw?.doudizhu ?? EMPTY_STATS.doudizhu;
  const y = raw?.yacht ?? EMPTY_STATS.yacht;
  const o = raw?.onecard ?? EMPTY_STATS.onecard;
  return {
    daifugo: {
      games: clampInt(d.games, 0, 1000000),
      wins: clampInt(d.wins, 0, 1000000),
      currentStreak: clampInt(d.currentStreak, 0, 1000000),
      bestStreak: clampInt(d.bestStreak, 0, 1000000),
      revolutions: clampInt(d.revolutions, 0, 1000000),
    },
    doudizhu: {
      games: clampInt(z.games, 0, 1000000),
      landlordGames: clampInt(z.landlordGames, 0, 1000000),
      landlordWins: clampInt(z.landlordWins, 0, 1000000),
      farmerGames: clampInt(z.farmerGames, 0, 1000000),
      farmerWins: clampInt(z.farmerWins, 0, 1000000),
      bombsUsed: clampInt(z.bombsUsed, 0, 1000000),
      rating: clampInt(z.rating, 800, 10000),
    },
    yacht: {
      games: clampInt(y.games, 0, 1000000),
      wins: clampInt(y.wins, 0, 1000000),
      bestScore: clampInt(y.bestScore, 0, 400),
      totalScore: clampInt(y.totalScore, 0, 400000000),
      yachtCount: clampInt(y.yachtCount, 0, 1000000),
    },
    onecard: {
      games: clampInt(o.games, 0, 1000000),
      wins: clampInt(o.wins, 0, 1000000),
      bankrupted: clampInt(o.bankrupted, 0, 1000000),
      oneCardCalls: clampInt(o.oneCardCalls, 0, 1000000),
    },
    ...(raw?.yut ? { yut: {
      games: clampInt(raw.yut.games, 0, 1000000),
      wins: clampInt(raw.yut.wins, 0, 1000000),
    } } : {}),
    ...(raw?.eggboom ? { eggboom: {
      games: clampInt(raw.eggboom.games, 0, 1000000),
      wins: clampInt(raw.eggboom.wins, 0, raw.eggboom.games),
    } } : {}),
    ...(raw?.blindauction ? { blindauction: {
      games: clampInt(raw.blindauction.games, 0, 1000000),
      wins: clampInt(raw.blindauction.wins, 0, clampInt(raw.blindauction.games, 0, 1000000)),
      successfulCalls: clampInt(raw.blindauction.successfulCalls, 0, 1000000),
      bluffSurvivals: clampInt(raw.blindauction.bluffSurvivals, 0, 1000000),
    } } : {}),
  };
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function loadUserAccount(uid: string): Promise<UserAccountDoc | null> {
  const userPath = `users/${uid}`;
  const lbPath = `leaderboard/${uid}`;
  const userRef = doc(db, 'users', uid);
  const lbRef = doc(db, 'leaderboard', uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!snap.exists()) return null;
  const data = snap.data() as UserAccountDoc;

  try {
    if ((await getDoc(lbRef)).exists()) return data;
    await runTransaction(db, async (tx) => {
      const entry = await tx.get(lbRef);
      if (entry.exists()) return;
      const current = await tx.get(userRef);
      if (!current.exists()) return;
      const account = current.data() as UserAccountDoc;
      tx.set(lbRef, {
        uid,
        nickname: sanitizeNickname(account.nickname),
        avatar: sanitizeAvatar(account.avatar),
        ...(account.avatarStyle ? { avatarStyle: sanitizeAvatarStyle(account.avatarStyle) } : {}),
        stats: sanitizeStats(account.stats),
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
  return data;
}

export async function updateUserProfile(
  uid: string,
  nickname: string,
  avatar: AvatarId,
  bio: string,
  avatarStyle: AvatarStyle,
  firstProfile = false,
): Promise<Pick<UserProfile, 'nickname' | 'avatar' | 'bio' | 'avatarStyle'>> {
  const profile = {
    nickname: sanitizeNickname(nickname, firstProfile ? '' : undefined),
    avatar: sanitizeAvatar(avatar),
    bio: sanitizeBio(bio),
    avatarStyle: sanitizeAvatarStyle(avatarStyle),
  };
  const userRef = doc(db, 'users', uid);
  const lbRef = doc(db, 'leaderboard', uid);

  try {
    return await runTransaction(db, async (tx) => {
      const account = await tx.get(userRef);
      if (firstProfile && account.exists()) {
        const existing = account.data() as UserAccountDoc;
        return {
          nickname: sanitizeNickname(existing.nickname),
          avatar: sanitizeAvatar(existing.avatar),
          bio: sanitizeBio(existing.bio),
          avatarStyle: sanitizeAvatarStyle(existing.avatarStyle),
        };
      }
      const rankingProfile = {
        nickname: profile.nickname,
        avatar: profile.avatar,
        avatarStyle: profile.avatarStyle,
        updatedAt: serverTimestamp(),
      };
      if (!account.exists()) {
        if (!firstProfile || !profile.nickname) throw new Error('A nickname is required to create a profile.');
        const stats = sanitizeStats(EMPTY_STATS);
        tx.set(userRef, {
          uid,
          nickname: profile.nickname,
          avatar: profile.avatar,
          bio: profile.bio,
          activeMatchId: null,
          settings: sanitizeSettings(DEFAULT_SETTINGS),
          stats,
          createdAt: serverTimestamp(),
          updatedAt: rankingProfile.updatedAt,
        });
        tx.set(lbRef, {
          uid,
          nickname: profile.nickname,
          avatar: profile.avatar,
          stats,
          isPublic: true,
          updatedAt: rankingProfile.updatedAt,
        });
        return { ...profile, avatarStyle: sanitizeAvatarStyle(undefined) };
      }
      const leaderboard = await tx.get(lbRef);
      tx.update(userRef, { ...profile, updatedAt: serverTimestamp() });
      if (leaderboard.exists()) tx.update(lbRef, rankingProfile);
      else tx.set(lbRef, {
        uid,
        ...rankingProfile,
        stats: sanitizeStats((account.data() as UserAccountDoc).stats),
        isPublic: true,
      });
      return profile;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserSettings(uid: string, settings: UserSettings): Promise<void> {
  const clean = sanitizeSettings(settings);
  try {
    await updateDoc(doc(db, 'users', uid), {
      settings: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function purchaseAvatarItem(uid: string, item: AvatarItemId): Promise<'purchased' | 'owned' | 'insufficient'> {
  if (!AVATAR_ITEM_IDS.includes(item)) throw new Error('Unknown avatar item');
  const walletRef = doc(db, 'users', uid, 'avatarWallet', 'current');
  return runTransaction(db, async (tx) => {
    const wallet = readAvatarWallet((await tx.get(walletRef)).data() as AvatarWallet | undefined);
    if (wallet.owned.includes(item)) return 'owned';
    if (wallet.balance < AVATAR_ITEM_PRICE) return 'insufficient';
    tx.set(walletRef, {
      balance: wallet.balance - AVATAR_ITEM_PRICE,
      owned: [...wallet.owned, item],
      entry: { kind: 'purchase', item },
    });
    return 'purchased';
  });
}

export type StartMatchResult =
  | { match: MatchDoc }
  | { lockedMatchId: string }
  | { error: 'room_not_found' | 'not_host' | 'room_not_waiting' | 'not_enough_players' | 'not_all_ready' };

export async function startMatchTransaction(params: {
  uid: string;
  roomId?: string;
  roomCode: string;
  roomTitle: string;
  game: GameType;
  maxPlayers: number;
  seats: RoomSeat[];
  initialGameState?: SerializedGameState;
  options?: MatchStartOptions;
  controllerId: string;
  botSpeed: BotSpeed;
  requireAllReady?: boolean;
}): Promise<StartMatchResult> {
  const { uid, roomId, roomCode, roomTitle, game, maxPlayers, seats, initialGameState, options, controllerId, requireAllReady = true } = params;
  const matchId = generateId('match');
  const userRef = doc(db, 'users', uid);
  const matchRef = doc(db, 'matches', matchId);
  const roomRef = roomId ? doc(db, 'rooms', roomId) : null;
  const cleanCode = roomCode.trim().slice(0, 12) || '100';
  const cleanTitle = roomTitle.trim().slice(0, 40) || '보드게임 방';
  const cleanMax = clampInt(maxPlayers, 1, 6);

  let opType: OperationType = OperationType.CREATE;
  let opPath = `matches/${matchId}`;

  try {
    return await runTransaction(db, async (tx) => {
      opType = OperationType.GET;
      opPath = `users/${uid}`;
      const userSnap = await tx.get(userRef);
      if (roomRef) {
        opPath = `rooms/${roomId}`;
      }
      const roomSnap = roomRef ? await tx.get(roomRef) : null;
      if (!userSnap.exists()) {
        throw new Error('User account document does not exist.');
      }
      const userData = userSnap.data() as UserAccountDoc;
      if (typeof userData.activeMatchId === 'string' && userData.activeMatchId.length > 0) {
        return { lockedMatchId: userData.activeMatchId };
      }

      let finalSeats = seats.slice(0, 6).map((s) =>
        sanitizeSeat({ ...s, avatar: sanitizeAvatar(s.avatar) })
      );
      let finalGame = game;
      let finalCode = cleanCode;
      let finalTitle = cleanTitle;
      let finalMax = cleanMax;
      let finalBotSpeed = normalizeBotSpeed(params.botSpeed, 'normal');
      let yutTeam = options?.yutTeam === true;
      let startingDice: 4 | 5 = options?.startingDice === 5 ? 5 : 4;
      let useActionCards = options?.useActionCards !== false;

      if (roomRef) {
        if (!roomSnap || !roomSnap.exists()) {
          return { error: 'room_not_found' };
        }
        const roomData = roomSnap.data() as RoomDoc;
        if (roomData.hostId !== uid) {
          return { error: 'not_host' };
        }
        if (roomData.status !== 'waiting' || (roomData.activeMatchId ?? null) !== null) {
          return { error: 'room_not_waiting' };
        }
        finalSeats = roomData.seats.slice(0, 6).map((s) =>
          sanitizeSeat({ ...s, avatar: sanitizeAvatar(s.avatar) })
        );
        finalGame = roomData.game;
        yutTeam = roomData.yutTeam === true;
        startingDice = roomData.startingDice === 5 ? 5 : 4;
        useActionCards = roomData.useActionCards !== false;
        finalCode = (roomData.code ?? '').trim().slice(0, 12) || cleanCode;
        finalTitle = (roomData.title ?? '').trim().slice(0, 40) || cleanTitle;
        finalMax = clampInt(roomData.maxPlayers, 1, 6);
        finalBotSpeed = normalizeBotSpeed(roomData.botSpeed, 'normal');
        const meta = GAME_META[finalGame];
        if (finalSeats.length < (yutTeam ? 4 : meta.minPlayers)) {
          return { error: 'not_enough_players' };
        }
        if (requireAllReady && !finalSeats.every((s) => s.isHost || s.isReady)) {
          return { error: 'not_all_ready' };
        }
      }

      const participantIds = Array.from(
        new Set(finalSeats.filter((s) => !s.isBot).map((s) => s.id))
      );
      if (finalGame === 'eggboom' && finalSeats.length !== 4) return { error: 'not_enough_players' };
      if (finalGame === 'blindauction' && (finalSeats.length < 2 || finalSeats.length > 5)) {
        return { error: 'not_enough_players' };
      }
      if (!participantIds.includes(uid)) {
        participantIds.unshift(uid);
      }

      const cleanOptions = options
        ? {
            ...options,
            ...(options.prevClasses
              ? {
                  prevClasses: Object.fromEntries(
                    Object.entries(options.prevClasses).slice(0, 6)
                  ),
                }
              : {}),
          }
        : undefined;

      const gameState =
        !roomRef && initialGameState
          ? initialGameState
          : createInitialGameState(finalGame, finalSeats.length, {
              ...cleanOptions,
              yutTeam,
              ...(finalGame === 'blindauction' ? { startingDice, useActionCards } : {}),
            });

      const cleanControllerId = /^[a-zA-Z0-9_-]{1,64}$/.test(controllerId)
        ? controllerId
        : `tab-${Date.now()}`;

      const payload: MatchDoc = {
        matchId,
        ownerId: uid,
        roomCode: finalCode,
        roomTitle: finalTitle,
        game: finalGame,
        maxPlayers: finalMax,
        status: 'playing',
        endReason: null,
        controllerId: cleanControllerId,
        botSpeed: finalBotSpeed,
        revision: 0,
        seats: finalSeats,
        gameState,
        cancelProposal: null,
        cancelAttempts: 0,
        ...(roomId ? { roomId } : {}),
        ...(roomId || participantIds.length > 1 ? { participantIds } : {}),
      };

      opType = OperationType.CREATE;
      opPath = `matches/${matchId}`;
      tx.set(matchRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(userRef, {
        activeMatchId: matchId,
        updatedAt: serverTimestamp(),
      });
      if (roomRef) {
        tx.update(roomRef, {
          status: 'playing',
          activeMatchId: matchId,
          updatedAt: serverTimestamp(),
        });
      }
      return { match: payload };
    });
  } catch (error) {
    handleFirestoreError(error, opType, opPath);
  }
}

export type BindGuestMatchResult =
  | { ok: true; match: MatchDoc }
  | { ok: false; reason: 'not_found' | 'not_playing' | 'not_participant' | 'locked'; lockedMatchId?: string };

export async function bindGuestActiveMatch(
  uid: string,
  matchId: string
): Promise<BindGuestMatchResult> {
  const userRef = doc(db, 'users', uid);
  const matchRef = doc(db, 'matches', matchId);
  try {
    return await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      const matchSnap = await tx.get(matchRef);
      if (!matchSnap.exists()) return { ok: false, reason: 'not_found' };
      const match = matchSnap.data() as MatchDoc;
      if (match.status !== 'playing') return { ok: false, reason: 'not_playing' };
      if (!isMatchParticipant(match, uid)) return { ok: false, reason: 'not_participant' };
      const userData = userSnap.data() as UserAccountDoc | undefined;
      if (!userData) return { ok: false, reason: 'not_found' };
      if (userData.activeMatchId === matchId) return { ok: true, match };
      if (userData.activeMatchId && userData.activeMatchId !== matchId) {
        return { ok: false, reason: 'locked', lockedMatchId: userData.activeMatchId };
      }
      tx.update(userRef, {
        activeMatchId: matchId,
        updatedAt: serverTimestamp(),
      });
      return { ok: true, match };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function saveMatchState(
  matchId: string,
  gameState: SerializedGameState,
  expectedRevision: number,
  uid: string,
  controllerId: string
): Promise<number | null> {
  const matchRef = doc(db, 'matches', matchId);
  try {
    return await runTransaction(db, async (tx) => {
      const snapshot = await tx.get(matchRef);
      const match = snapshot.data() as MatchDoc | undefined;
      if (!match || match.status !== 'playing' || match.revision !== expectedRevision) {
        return null;
      }
      const isOwner = match.ownerId === uid;
      if (isOwner && match.controllerId !== controllerId) return null;
      const turnSeat = match.seats[match.gameState.turnIndex];
      const isMyTurnHuman = Boolean(turnSeat && !turnSeat.isBot && turnSeat.id === uid);
      if (!isOwner && !isMyTurnHuman) return null;
      if (!isOwner && match.game !== 'yacht' && match.gameState.phase === 'summary') return null;

      const revision = clampInt(match.revision + 1, 0, 1000000);
      tx.update(matchRef, { gameState, revision, updatedAt: serverTimestamp() });
      return revision;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function claimMatchControl(matchId: string, controllerId: string): Promise<boolean> {
  const matchRef = doc(db, 'matches', matchId);
  try {
    return await runTransaction(db, async (tx) => {
      const snapshot = await tx.get(matchRef);
      const match = snapshot.data() as MatchDoc | undefined;
      if (!match || match.status !== 'playing') return false;
      if (match.controllerId !== controllerId) {
        tx.update(matchRef, { controllerId, updatedAt: serverTimestamp() });
      }
      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function updateMatchBotSpeed(
  matchId: string,
  uid: string,
  controllerId: string,
  botSpeed: BotSpeed
): Promise<boolean> {
  const cleanSpeed = normalizeBotSpeed(botSpeed, 'normal');
  const matchRef = doc(db, 'matches', matchId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(matchRef);
      if (!snap.exists()) return false;
      const match = snap.data() as MatchDoc;
      if (match.status !== 'playing' || match.ownerId !== uid) return false;
      if (match.controllerId !== controllerId) return false;
      const roomRef = match.roomId ? doc(db, 'rooms', match.roomId) : null;
      const roomSnap = roomRef ? await tx.get(roomRef) : null;
      if (roomRef && (!roomSnap?.exists() || roomSnap.data().hostId !== uid ||
          roomSnap.data().activeMatchId !== matchId)) return false;
      tx.update(matchRef, {
        botSpeed: cleanSpeed,
        updatedAt: serverTimestamp(),
      });
      if (roomRef) {
        tx.update(roomRef, {
          botSpeed: cleanSpeed,
          updatedAt: serverTimestamp(),
        });
      }
      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export class MatchControlLostError extends Error {}
export class CancelProposalLimitError extends Error {}

export async function updateCancelProposal(
  matchId: string,
  cancelProposal: CancelProposal | null,
  uid: string,
  controllerId: string,
  newProposal = false
): Promise<void> {
  const matchRef = doc(db, 'matches', matchId);
  try {
    await runTransaction(db, async (tx) => {
      const snapshot = await tx.get(matchRef);
      const match = snapshot.data() as MatchDoc | undefined;
      if (!match || match.status !== 'playing' || !isMatchParticipant(match, uid)) {
        throw new MatchControlLostError();
      }
      if (match.ownerId === uid && match.controllerId !== controllerId) {
        throw new MatchControlLostError();
      }
      if (newProposal) {
        if (match.cancelProposal?.status === 'pending') throw new MatchControlLostError();
        const userRef = doc(db, 'users', uid);
        const user = (await tx.get(userRef)).data() as UserAccountDoc | undefined;
        const quota = user?.cancelQuota;
        const remaining = remainingCancelProposals(quota);
        if (remaining === 0) throw new CancelProposalLimitError();
        const currentQuota = remaining < MAX_WEEKLY_CANCEL_PROPOSALS ? quota : undefined;
        tx.update(userRef, {
          cancelQuota: {
            startedAt: currentQuota?.startedAt ?? serverTimestamp(),
            used: (currentQuota?.used ?? 0) + 1,
          },
          updatedAt: serverTimestamp(),
        });
      } else {
        if (match.cancelProposal?.status !== 'pending') {
          throw new MatchControlLostError();
        }
        if (
          cancelProposal === null &&
          match.cancelProposal.proposedBy !== uid &&
          match.ownerId !== uid
        ) {
          throw new MatchControlLostError();
        }
      }
      tx.update(matchRef, {
        cancelProposal: cancelProposal
          ? {
              proposedBy: cancelProposal.proposedBy,
              reason: cancelProposal.reason.slice(0, 80),
              votes: { ...cancelProposal.votes },
              status: cancelProposal.status,
              rejectedBy: cancelProposal.rejectedBy ? cancelProposal.rejectedBy.slice(0, 24) : null,
            }
          : null,
        cancelAttempts: match.cancelAttempts + (newProposal ? 1 : 0),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof MatchControlLostError || error instanceof CancelProposalLimitError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function concludeMatchTransaction(params: {
  uid: string;
  matchId: string;
  status: Exclude<MatchStatus, 'playing'>;
  endReason: MatchEndReason;
  gameState?: SerializedGameState;
  cancelProposal?: CancelProposal | null;
  cancelAttempts?: number;
  revision?: number;
  forfeitedBy?: string;
  controllerId: string;
  nextStats?: PlayerStats;
  deriveStats?: (freshStats: PlayerStats) => PlayerStats;
  historyEntry?: {
    game: GameType;
    result: MatchRecord['result'];
    summary: string;
    detail: string;
    playedAtLabel: string;
  };
}): Promise<{ alreadyConcluded: boolean; recordId?: string; avatarPoints?: number; appliedStats?: PlayerStats }> {
  const {
    uid,
    matchId,
    status,
    endReason,
    gameState,
    cancelProposal,
    cancelAttempts,
    revision,
    forfeitedBy,
    controllerId,
    nextStats,
    deriveStats,
    historyEntry,
  } = params;

  const userRef = doc(db, 'users', uid);
  const matchRef = doc(db, 'matches', matchId);
  const lbRef = doc(db, 'leaderboard', uid);

  try {
    return await runTransaction(db, async (tx) => {
      const matchSnap = await tx.get(matchRef);
      const userSnap = await tx.get(userRef);
      if (!matchSnap.exists() || !userSnap.exists()) {
        return { alreadyConcluded: true };
      }
      const matchData = matchSnap.data() as MatchDoc;
      if (matchData.status !== 'playing') {
        return { alreadyConcluded: true };
      }
      const isOwner = matchData.ownerId === uid;
      if (!isMatchParticipant(matchData, uid)) {
        throw new MatchControlLostError();
      }
      if (isOwner && matchData.controllerId !== controllerId) {
        throw new MatchControlLostError();
      }
      const userData = userSnap.data() as UserAccountDoc;
      if (userData.activeMatchId !== matchId) {
        throw new MatchControlLostError();
      }

      const freshStats = sanitizeStats(userData.stats);
      const resolvedNextStats = deriveStats ? deriveStats(freshStats) : nextStats;
      const lbSnap = resolvedNextStats ? await tx.get(lbRef) : null;

      const roomRef = matchData.roomId ? doc(db, 'rooms', matchData.roomId) : null;
      const roomSnap = roomRef ? await tx.get(roomRef) : null;

      const walletRef = doc(userRef, 'avatarWallet', 'current');
      const earnsAvatarPoints =
        status === 'finished' && historyEntry?.result === 'win' && matchData.seats.length > 1;
      const recRef = doc(db, 'users', uid, 'history', matchId);
      const recSnap = historyEntry ? await tx.get(recRef) : null;
      const rewardWallet = earnsAvatarPoints && !recSnap?.exists()
        ? readAvatarWallet((await tx.get(walletRef)).data() as AvatarWallet | undefined)
        : null;

      const matchPatch: Record<string, unknown> = {
        status,
        endReason,
        updatedAt: serverTimestamp(),
      };
      if (gameState !== undefined) matchPatch.gameState = gameState;
      if (forfeitedBy !== undefined && status === 'forfeited') {
        matchPatch.forfeitedBy = forfeitedBy;
      }
      if (cancelProposal !== undefined) {
        matchPatch.cancelProposal = cancelProposal
          ? {
              proposedBy: cancelProposal.proposedBy,
              reason: cancelProposal.reason.slice(0, 80),
              votes: { ...cancelProposal.votes },
              status: cancelProposal.status,
              rejectedBy: cancelProposal.rejectedBy ? cancelProposal.rejectedBy.slice(0, 24) : null,
            }
          : null;
      }
      if (cancelAttempts !== undefined) {
        matchPatch.cancelAttempts = clampInt(
          Math.max(matchData.cancelAttempts, cancelAttempts),
          0,
          1000000
        );
      }
      if (revision !== undefined) {
        matchPatch.revision = clampInt(Math.max(matchData.revision, revision), 0, 1000000);
      }

      tx.update(matchRef, matchPatch);

      if (roomRef && roomSnap && roomSnap.exists()) {
        const roomData = roomSnap.data() as RoomDoc;
        if (roomData.status === 'playing' && roomData.activeMatchId === matchId) {
          tx.update(roomRef, {
            status: 'waiting',
            activeMatchId: null,
            seats: roomData.seats.map((s) =>
              s.isHost || s.isBot ? { ...s, isReady: true } : { ...s, isReady: false }
            ),
            updatedAt: serverTimestamp(),
          });
        }
      }

      const userPatch: Record<string, unknown> = {
        activeMatchId: null,
        updatedAt: serverTimestamp(),
      };
      let appliedStats: PlayerStats | undefined;
      if (resolvedNextStats) {
        const cleanStats = sanitizeStats(resolvedNextStats);
        appliedStats = cleanStats;
        userPatch.stats = cleanStats;
        if (lbSnap?.exists()) {
          tx.update(lbRef, {
            stats: cleanStats,
            updatedAt: serverTimestamp(),
          });
        }
      }
      tx.update(userRef, userPatch);

      let recordId: string | undefined;
      if (historyEntry && !recSnap?.exists()) {
        recordId = matchId;
        tx.set(recRef, {
          ownerId: uid,
          matchId,
          game: historyEntry.game,
          result: historyEntry.result,
          summary: historyEntry.summary.trim().slice(0, 80) || '경기 종료',
          detail: historyEntry.detail.trim().slice(0, 120),
          playedAtLabel: historyEntry.playedAtLabel.trim().slice(0, 32) || '방금',
          createdAt: serverTimestamp(),
        });
      }
      if (rewardWallet && recordId) {
        tx.set(walletRef, {
          ...rewardWallet,
          balance: rewardWallet.balance + AVATAR_WIN_BONUS,
          entry: { kind: 'win', matchId, recordId },
        });
      }

      return {
        alreadyConcluded: false,
        recordId,
        avatarPoints: rewardWallet && recordId ? AVATAR_WIN_BONUS : undefined,
        appliedStats,
      };
    });
  } catch (error) {
    if (error instanceof MatchControlLostError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function settleParticipantMatchTransaction(params: {
  uid: string;
  matchId: string;
  playedAtLabel: string;
  localCounts?: { revolutions?: number; bombs?: number };
}): Promise<{
  settled: boolean;
  record?: MatchRecord;
  outcome?: ParticipantOutcome;
  avatarPoints?: number;
}> {
  const { uid, matchId, playedAtLabel, localCounts } = params;
  const userRef = doc(db, 'users', uid);
  const matchRef = doc(db, 'matches', matchId);
  const lbRef = doc(db, 'leaderboard', uid);
  const recRef = doc(db, 'users', uid, 'history', matchId);
  const walletRef = doc(userRef, 'avatarWallet', 'current');

  try {
    return await runTransaction(db, async (tx) => {
      const matchSnap = await tx.get(matchRef);
      const userSnap = await tx.get(userRef);
      if (!matchSnap.exists() || !userSnap.exists()) return { settled: false };
      const match = matchSnap.data() as MatchDoc;
      if (match.status === 'playing') return { settled: false };
      if (!isMatchParticipant(match, uid)) return { settled: false };
      const userData = userSnap.data() as UserAccountDoc;
      if (userData.activeMatchId !== matchId) return { settled: false };

      const recSnap = await tx.get(recRef);
      const outcome = computeParticipantOutcome(match, uid, sanitizeStats(userData.stats), localCounts);
      const lbSnap = outcome.nextStats ? await tx.get(lbRef) : null;
      const rewardWallet = outcome.earnsAvatarWin && !recSnap.exists()
        ? readAvatarWallet((await tx.get(walletRef)).data() as AvatarWallet | undefined)
        : null;

      const userPatch: Record<string, unknown> = {
        activeMatchId: null,
        updatedAt: serverTimestamp(),
      };
      if (outcome.nextStats) {
        const cleanStats = sanitizeStats(outcome.nextStats);
        userPatch.stats = cleanStats;
        if (lbSnap?.exists()) {
          tx.update(lbRef, {
            stats: cleanStats,
            updatedAt: serverTimestamp(),
          });
        }
      }
      tx.update(userRef, userPatch);

      let record: MatchRecord | undefined;
      if (!recSnap.exists()) {
        const summary = outcome.summary.trim().slice(0, 80) || '경기 종료';
        const detail = outcome.detail.trim().slice(0, 120);
        const label = playedAtLabel.trim().slice(0, 32) || '방금';
        tx.set(recRef, {
          ownerId: uid,
          matchId,
          game: match.game,
          result: outcome.result,
          summary,
          detail,
          playedAtLabel: label,
          createdAt: serverTimestamp(),
        });
        record = {
          id: matchId,
          game: match.game,
          result: outcome.result,
          summary,
          detail,
          playedAt: label,
        };
      }

      if (rewardWallet && record) {
        tx.set(walletRef, {
          ...rewardWallet,
          balance: rewardWallet.balance + AVATAR_WIN_BONUS,
          entry: { kind: 'win', matchId, recordId: matchId },
        });
      }

      return {
        settled: true,
        record,
        outcome,
        avatarPoints: rewardWallet && record ? AVATAR_WIN_BONUS : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchUserHistory(uid: string): Promise<MatchRecord[]> {
  const path = `users/${uid}/history`;
  try {
    const q = query(collection(db, 'users', uid, 'history'), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const createdAt = data.createdAt as Timestamp | undefined;
        return {
          record: {
            id: d.id,
            game: data.game as GameType,
            result: data.result as MatchRecord['result'],
            summary: String(data.summary ?? ''),
            detail: String(data.detail ?? ''),
            playedAt: String(data.playedAtLabel ?? ''),
          },
          createdMs: typeof createdAt?.toMillis === 'function' ? createdAt.toMillis() : 0,
        };
      })
      .sort((a, b) => b.createdMs - a.createdMs || a.record.id.localeCompare(b.record.id))
      .map((item) => item.record);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(collection(db, 'leaderboard'), where('isPublic', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        nickname: sanitizeNickname(data.nickname),
        avatar: sanitizeAvatar(data.avatar),
        avatarStyle: sanitizeAvatarStyle(data.avatarStyle),
        stats: sanitizeStats(data.stats),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function resetUserStatsAndHistory(uid: string): Promise<void> {
  const cleanStats = sanitizeStats(EMPTY_STATS);
  try {
    const q = query(collection(db, 'users', uid, 'history'), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    const lbRef = doc(db, 'leaderboard', uid);
    const lbSnap = await getDoc(lbRef);
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    batch.update(doc(db, 'users', uid), {
      stats: cleanStats,
      updatedAt: serverTimestamp(),
    });
    if (lbSnap.exists()) {
      batch.update(lbRef, {
        stats: cleanStats,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

async function isMissingAccount(uid: string): Promise<boolean> {
  try {
    return !(await getDocFromServer(doc(db, 'users', uid))).exists();
  } catch (error) {
    // Administrators can check for a missing account without reading registered profiles.
    if (error instanceof FirebaseError && error.code === 'permission-denied') return false;
    throw error;
  }
}

export async function deleteDummyLeaderboardEntries(adminUid: string): Promise<number> {
  const publicEntries = query(collection(db, 'leaderboard'), where('isPublic', '==', true));
  const pageSize = 25;
  try {
    let deleted = 0;
    let page = await getDocs(query(publicEntries, limit(pageSize)));
    while (!page.empty) {
      const outcomes = await Promise.all(page.docs.map(async (entry) => {
        if (entry.id === adminUid || !(await isMissingAccount(entry.id))) return 0;
        const linkedUid = entry.data().uid;
        if (typeof linkedUid === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(linkedUid)
          && linkedUid !== entry.id && !(await isMissingAccount(linkedUid))) return 0;
        try {
          await deleteDoc(entry.ref);
          return 1;
        } catch (error) {
          // The delete rule also checks for accounts created while cleanup is running.
          if (error instanceof FirebaseError && error.code === 'permission-denied') return 0;
          throw error;
        }
      }));
      deleted += outcomes.reduce<number>((sum, outcome) => sum + outcome, 0);
      if (page.size < pageSize) break;
      page = await getDocs(query(publicEntries, startAfter(page.docs[page.size - 1]), limit(pageSize)));
    }
    return deleted;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'leaderboard');
  }
}
