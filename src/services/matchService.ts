import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_SETTINGS, EMPTY_STATS } from '../data/seed';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AvatarId,
  GameType,
  LeaderboardEntry,
  MatchRecord,
  PlayerStats,
  RoomSeat,
  UserSettings,
} from '../types/game';
import {
  CancelProposal,
  MatchDoc,
  MatchEndReason,
  MatchStatus,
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

export function sanitizeSettings(raw?: Partial<UserSettings> | null): UserSettings {
  return {
    sfxEnabled: raw?.sfxEnabled ?? DEFAULT_SETTINGS.sfxEnabled,
    sfxVolume: clampInt(raw?.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume, 0, 100),
    highlightPlayable: raw?.highlightPlayable ?? DEFAULT_SETTINGS.highlightPlayable,
    defaultSort: raw?.defaultSort === 'count' ? 'count' : 'rank',
    botSpeed: raw?.botSpeed === 'fast' || raw?.botSpeed === 'slow' ? raw.botSpeed : 'normal',
    theme: raw?.theme === 'teal' || raw?.theme === 'lavender' ? raw.theme : 'sky',
  };
}

export function sanitizeStats(raw?: Partial<PlayerStats> | null): PlayerStats {
  const d = raw?.daifugo ?? EMPTY_STATS.daifugo;
  const z = raw?.doudizhu ?? EMPTY_STATS.doudizhu;
  const y = raw?.yacht ?? EMPTY_STATS.yacht;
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
  };
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function generateHistoryRecordId(): string {
  const inverted = String(Math.max(0, 9999999999999 - Date.now())).padStart(13, '0');
  const rand = Math.random().toString(36).slice(2, 7);
  return `rec_${inverted}_${rand}`;
}

export async function ensureUserAccount(user: User): Promise<UserAccountDoc> {
  const userPath = `users/${user.uid}`;
  const lbPath = `leaderboard/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const lbRef = doc(db, 'leaderboard', user.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const data = snap.data() as UserAccountDoc;
    try {
      const lbSnap = await getDoc(lbRef);
      if (!lbSnap.exists()) {
        const batch = writeBatch(db);
        batch.set(lbRef, {
          uid: user.uid,
          nickname: sanitizeNickname(data.nickname),
          avatar: sanitizeAvatar(data.avatar),
          stats: sanitizeStats(data.stats),
          isPublic: true,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, lbPath);
    }
    return data;
  }

  const initialNickname = sanitizeNickname(user.displayName, '하늘조각');
  const initialStats = sanitizeStats(EMPTY_STATS);
  const initialSettings = sanitizeSettings(DEFAULT_SETTINGS);

  try {
    const batch = writeBatch(db);
    batch.set(userRef, {
      uid: user.uid,
      nickname: initialNickname,
      avatar: 'cat',
      bio: '',
      activeMatchId: null,
      settings: initialSettings,
      stats: initialStats,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(lbRef, {
      uid: user.uid,
      nickname: initialNickname,
      avatar: 'cat',
      stats: initialStats,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return {
    uid: user.uid,
    nickname: initialNickname,
    avatar: 'cat',
    bio: '',
    activeMatchId: null,
    settings: initialSettings,
    stats: initialStats,
  };
}

export async function updateUserProfile(
  uid: string,
  nickname: string,
  avatar: AvatarId,
  bio: string
): Promise<void> {
  const cleanNick = sanitizeNickname(nickname);
  const cleanAvatar = sanitizeAvatar(avatar);
  const cleanBio = sanitizeBio(bio);
  const userRef = doc(db, 'users', uid);
  const lbRef = doc(db, 'leaderboard', uid);

  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      nickname: cleanNick,
      avatar: cleanAvatar,
      bio: cleanBio,
      updatedAt: serverTimestamp(),
    });
    batch.update(lbRef, {
      nickname: cleanNick,
      avatar: cleanAvatar,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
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

export async function startMatchTransaction(params: {
  uid: string;
  roomCode: string;
  roomTitle: string;
  game: GameType;
  maxPlayers: number;
  seats: RoomSeat[];
  initialGameState: SerializedGameState;
  controllerId: string;
}): Promise<{ match: MatchDoc } | { lockedMatchId: string }> {
  const { uid, roomCode, roomTitle, game, maxPlayers, seats, initialGameState, controllerId } = params;
  const matchId = generateId('match');
  const userRef = doc(db, 'users', uid);
  const matchRef = doc(db, 'matches', matchId);
  const cleanSeats = seats.slice(0, 6).map(sanitizeSeat);
  const cleanCode = roomCode.trim().slice(0, 12) || '100';
  const cleanTitle = roomTitle.trim().slice(0, 40) || '보드게임 방';
  const cleanMax = clampInt(maxPlayers, 1, 6);

  try {
    return await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('User account document does not exist.');
      }
      const userData = userSnap.data() as UserAccountDoc;
      if (userData.activeMatchId) {
        return { lockedMatchId: userData.activeMatchId };
      }

      const payload: MatchDoc = {
        matchId,
        ownerId: uid,
        roomCode: cleanCode,
        roomTitle: cleanTitle,
        game,
        maxPlayers: cleanMax,
        status: 'playing',
        endReason: null,
        controllerId,
        revision: 0,
        seats: cleanSeats,
        gameState: initialGameState,
        cancelProposal: null,
        cancelAttempts: 0,
      };

      tx.set(matchRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(userRef, {
        activeMatchId: matchId,
        updatedAt: serverTimestamp(),
      });
      return { match: payload };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `matches/${matchId}`);
  }
}

export async function saveMatchState(
  matchId: string,
  gameState: SerializedGameState,
  expectedRevision: number,
  controllerId: string
): Promise<number | null> {
  const matchRef = doc(db, 'matches', matchId);
  try {
    return await runTransaction(db, async (tx) => {
      const snapshot = await tx.get(matchRef);
      const match = snapshot.data() as MatchDoc | undefined;
      if (
        !match || match.status !== 'playing' ||
        match.controllerId !== controllerId || match.revision !== expectedRevision
      ) return null;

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

export class MatchControlLostError extends Error {}

export async function updateCancelProposal(
  matchId: string,
  cancelProposal: CancelProposal | null,
  cancelAttempts: number,
  controllerId: string
): Promise<void> {
  const matchRef = doc(db, 'matches', matchId);
  try {
    await runTransaction(db, async (tx) => {
      const snapshot = await tx.get(matchRef);
      const match = snapshot.data() as MatchDoc | undefined;
      if (!match || match.status !== 'playing' || match.controllerId !== controllerId) {
        throw new MatchControlLostError();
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
        cancelAttempts: clampInt(cancelAttempts, 0, 5),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof MatchControlLostError) throw error;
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
  controllerId: string;
  nextStats?: PlayerStats;
  historyEntry?: {
    game: GameType;
    result: MatchRecord['result'];
    summary: string;
    detail: string;
    playedAtLabel: string;
  };
}): Promise<{ alreadyConcluded: boolean; recordId?: string }> {
  const {
    uid,
    matchId,
    status,
    endReason,
    gameState,
    cancelProposal,
    cancelAttempts,
    revision,
    controllerId,
    nextStats,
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
      if (matchData.controllerId !== controllerId || userSnap.data().activeMatchId !== matchId) {
        throw new MatchControlLostError();
      }

      const matchPatch: Record<string, unknown> = {
        status,
        endReason,
        controllerId,
        updatedAt: serverTimestamp(),
      };
      if (gameState !== undefined) matchPatch.gameState = gameState;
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
          5
        );
      }
      if (revision !== undefined) {
        matchPatch.revision = clampInt(Math.max(matchData.revision, revision), 0, 1000000);
      }

      tx.update(matchRef, matchPatch);

      const userPatch: Record<string, unknown> = {
        activeMatchId: null,
        updatedAt: serverTimestamp(),
      };
      if (nextStats) {
        const cleanStats = sanitizeStats(nextStats);
        userPatch.stats = cleanStats;
        tx.update(lbRef, {
          stats: cleanStats,
          updatedAt: serverTimestamp(),
        });
      }
      tx.update(userRef, userPatch);

      let recordId: string | undefined;
      if (historyEntry) {
        recordId = generateHistoryRecordId();
        const recRef = doc(db, 'users', uid, 'history', recordId);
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

      return { alreadyConcluded: false, recordId };
    });
  } catch (error) {
    if (error instanceof MatchControlLostError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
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
        return {
          id: d.id,
          game: data.game as GameType,
          result: data.result as MatchRecord['result'],
          summary: String(data.summary ?? ''),
          detail: String(data.detail ?? ''),
          playedAt: String(data.playedAtLabel ?? ''),
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id));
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
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    batch.update(doc(db, 'users', uid), {
      stats: cleanStats,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', uid), {
      stats: cleanStats,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}
