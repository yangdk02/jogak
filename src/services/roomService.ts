import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import { createBotSeat, nowTimeLabel } from '../data/seed';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { maskChatProfanity, prepareChatText } from '../utils/chatFilter';
import { AvatarStyle, sanitizeAvatarStyle } from '../types/avatar';
import {
  AvatarId,
  BotSpeed,
  ChatMessage,
  GAME_META,
  GameRoom,
  GameType,
  UserProfile,
} from '../types/game';
import {
  hydrateSeats,
  hydrateSpectators,
  LobbyMessageDoc,
  RoomDoc,
  RoomMessageDoc,
  sanitizeSeat,
  StoredSeat,
  StoredSpectator,
} from '../types/match';

const MAX_SPECTATORS = 12;
const ROOM_LIST_LIMIT = 50;
const CHAT_MESSAGE_LIMIT = 60;
const ROOM_IDLE_LIMIT_MS = 2 * 60 * 60 * 1000;

function generateRoomId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `room_${Date.now()}_${rand}`;
}

function generateRoomCode(): string {
  return String(100 + Math.floor(Math.random() * 900));
}

function generateMessageId(): string {
  const inverted = String(Math.max(0, 9999999999999 - Date.now())).padStart(13, '0');
  const rand = Math.random().toString(36).slice(2, 7);
  return `msg_${inverted}_${rand}`;
}

function formatMessageTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return nowTimeLabel();
  const d = ts.toDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function uniqueIds(list: string[]): string[] {
  return Array.from(new Set(list));
}

function hasAvatarStyle(style?: AvatarStyle): style is AvatarStyle {
  return Boolean(style && Object.values(style).some(Boolean));
}

function makeHumanSeat(
  profile: Pick<UserProfile, 'id' | 'nickname' | 'avatar' | 'avatarStyle'>,
  isHost: boolean,
  isReady: boolean
): StoredSeat {
  return {
    id: profile.id,
    nickname: profile.nickname.trim().slice(0, 20) || '플레이어',
    avatar: profile.avatar,
    ...(hasAvatarStyle(profile.avatarStyle)
      ? { avatarStyle: sanitizeAvatarStyle(profile.avatarStyle) }
      : {}),
    isBot: false,
    isHost,
    isReady,
  };
}

function makeSpectator(
  profile: Pick<UserProfile, 'id' | 'nickname' | 'avatar'>
): StoredSpectator {
  return {
    id: profile.id,
    nickname: profile.nickname.trim().slice(0, 20) || '플레이어',
    avatar: profile.avatar,
  };
}

export function hydrateRoomDoc(data: RoomDoc, uid: string): GameRoom {
  return {
    id: data.roomId,
    code: data.code,
    title: data.title,
    game: data.game,
    ...(data.yutTeam ? { yutTeam: true } : {}),
    ...(data.game === 'blindauction'
      ? {
          startingDice: data.startingDice === 5 ? 5 : 4,
          useActionCards: data.useActionCards !== false,
        }
      : {}),
    maxPlayers: data.maxPlayers,
    status: data.status,
    hostId: data.hostId,
    botSpeed: data.botSpeed === 'fast' || data.botSpeed === 'slow' ? data.botSpeed : 'normal',
    allowSpectators: data.allowSpectators,
    isPrivate: data.isPrivate,
    passwordHash: data.passwordHash,
    activeMatchId: data.activeMatchId,
    participantIds: data.participantIds,
    spectatorIds: data.spectatorIds,
    seats: hydrateSeats(data.seats, uid),
    spectators: hydrateSpectators(data.spectators, uid),
  };
}

export async function hashRoomPassword(roomId: string, password: string): Promise<string> {
  const input = `${roomId}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic 64-hex digest if SubtleCrypto is unavailable (e.g. non-secure HTTP)
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (Math.imul(h1 ^ (h1 >>> 16), 2246822507) >>> 0).toString(16).padStart(8, '0');
  const part2 = (Math.imul(h2 ^ (h2 >>> 13), 3266489909) >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`.repeat(4);
}

export async function createRoom(params: {
  yutTeam?: boolean;
  startingDice?: 4 | 5;
  useActionCards?: boolean;
  profile: UserProfile;
  game: GameType;
  title: string;
  maxPlayers: number;
  password: string;
  allowSpectators: boolean;
  fillBots: boolean;
  botSpeed: BotSpeed;
}): Promise<GameRoom> {
  const { profile, game, title, maxPlayers, password, allowSpectators, fillBots, botSpeed } = params;
  const meta = GAME_META[game];
  const yutTeam = game === 'yut' && params.yutTeam === true;
  const startingDice: 4 | 5 = params.startingDice === 5 ? 5 : 4;
  const useActionCards = params.useActionCards !== false;
  const cleanMax = yutTeam ? 4 : Math.min(meta.maxPlayers, Math.max(meta.minPlayers, Math.round(maxPlayers)));
  const cleanTitle = title.trim().slice(0, 32) || `${profile.nickname}의 ${meta.name} 방`;
  const roomId = generateRoomId();
  const code = generateRoomCode();
  const trimmedPassword = password.trim().slice(0, 12);
  const isPrivate = trimmedPassword.length > 0;
  const passwordHash = isPrivate ? await hashRoomPassword(roomId, trimmedPassword) : null;

  const seats: StoredSeat[] = [makeHumanSeat(profile, true, true)];
  if (fillBots) {
    for (let i = 1; i < cleanMax; i++) {
      seats.push(sanitizeSeat(createBotSeat(seats.map((s) => s.nickname), i)));
    }
  }

  const roomDoc: RoomDoc = {
    roomId,
    code,
    title: cleanTitle,
    game,
    ...(yutTeam ? { yutTeam: true } : {}),
    ...(game === 'blindauction' ? { startingDice, useActionCards } : {}),
    maxPlayers: cleanMax,
    status: 'waiting',
    hostId: profile.id,
    botSpeed,
    allowSpectators,
    isPrivate,
    passwordHash,
    seats,
    participantIds: [profile.id],
    spectators: [],
    spectatorIds: [],
    activeMatchId: null,
    isPublic: true,
  };

  try {
    await setDoc(doc(db, 'rooms', roomId), {
      ...roomDoc,
      lastSeen: { [profile.id]: serverTimestamp() },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}`);
  }

  return hydrateRoomDoc(roomDoc, profile.id);
}

export async function fetchRoomOnce(roomId: string, uid: string): Promise<GameRoom | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(roomId)) return null;
  try {
    const snap = await getDoc(doc(db, 'rooms', roomId));
    if (!snap.exists()) return null;
    return hydrateRoomDoc(snap.data() as RoomDoc, uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `rooms/${roomId}`);
  }
}

export type JoinRoomResult =
  | { ok: true; room: GameRoom; asSpectator: boolean; alreadyMember: boolean }
  | {
      ok: false;
      reason:
        | 'not_found'
        | 'wrong_password'
        | 'full'
        | 'already_playing'
        | 'spectators_disabled'
        | 'spectators_full';
    };

export async function joinRoom(params: {
  roomId: string;
  profile: UserProfile;
  asSpectator: boolean;
  password?: string;
}): Promise<JoinRoomResult> {
  const { roomId, profile, asSpectator, password } = params;
  const roomRef = doc(db, 'rooms', roomId);
  const candidateHash =
    password && password.trim().length > 0
      ? await hashRoomPassword(roomId, password.trim())
      : null;

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return { ok: false, reason: 'not_found' };
      const data = snap.data() as RoomDoc;

      const existingSeat = data.seats.find((s) => !s.isBot && s.id === profile.id);
      if (existingSeat) {
        return {
          ok: true,
          room: hydrateRoomDoc(data, profile.id),
          asSpectator: false,
          alreadyMember: true,
        };
      }
      const existingSpec = data.spectators.find((s) => s.id === profile.id);
      if (existingSpec) {
        return {
          ok: true,
          room: hydrateRoomDoc(data, profile.id),
          asSpectator: true,
          alreadyMember: true,
        };
      }

      if (data.isPrivate && data.passwordHash && candidateHash !== data.passwordHash) {
        return { ok: false, reason: 'wrong_password' };
      }

      const mustSpectate =
        asSpectator || data.status === 'playing' || data.seats.length >= data.maxPlayers;

      if (mustSpectate) {
        if (!data.allowSpectators) {
          return {
            ok: false,
            reason:
              data.status === 'playing'
                ? 'already_playing'
                : !asSpectator && data.seats.length >= data.maxPlayers
                  ? 'full'
                  : 'spectators_disabled',
          };
        }
        if (data.spectators.length >= MAX_SPECTATORS) {
          return { ok: false, reason: 'spectators_full' };
        }
        const nextSpectators = [...data.spectators, makeSpectator(profile)];
        const nextSpectatorIds = uniqueIds([...data.spectatorIds, profile.id]);
        tx.update(roomRef, {
          spectators: nextSpectators,
          spectatorIds: nextSpectatorIds,
          updatedAt: serverTimestamp(),
        });
        return {
          ok: true,
          room: hydrateRoomDoc(
            { ...data, spectators: nextSpectators, spectatorIds: nextSpectatorIds },
            profile.id
          ),
          asSpectator: true,
          alreadyMember: false,
        };
      }

      const nextSeats = [...data.seats, makeHumanSeat(profile, false, false)];
      const nextParticipantIds = uniqueIds([...data.participantIds, profile.id]);
      tx.update(roomRef, {
        seats: nextSeats,
        participantIds: nextParticipantIds,
        updatedAt: serverTimestamp(),
      });
      return {
        ok: true,
        room: hydrateRoomDoc(
          { ...data, seats: nextSeats, participantIds: nextParticipantIds },
          profile.id
        ),
        asSpectator: false,
        alreadyMember: false,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function leaveRoom(roomId: string, uid: string, nickname?: string): Promise<{ deleted: boolean }> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return { deleted: true };
      const data = snap.data() as RoomDoc;
      if (isEmptyWaitingRoom(data)) {
        tx.delete(roomRef);
        return { deleted: true };
      }

      const isSeated = data.seats.some((s) => !s.isBot && s.id === uid);
      const isSpec = data.spectators.some((s) => s.id === uid);
      if (!isSeated && !isSpec) return { deleted: false };

      if (data.status === 'playing' && (isSeated || data.hostId === uid)) {
        // Seated players keep their seat during an active match (BGA-style)
        return { deleted: false };
      }

      const leaveMessage = nickname ? {
        senderId: uid,
        senderName: '안내',
        senderAvatar: null,
        text: prepareChatText(`${nickname}님이 방을 나갔습니다.`),
        isSystem: true,
        createdAt: serverTimestamp(),
      } : null;

      if (data.status === 'playing' && isSpec) {
        const nextSpectators = data.spectators.filter((s) => s.id !== uid);
        const nextSpectatorIds = nextSpectators.map((s) => s.id);
        tx.update(roomRef, {
          spectators: nextSpectators,
          spectatorIds: nextSpectatorIds,
          updatedAt: serverTimestamp(),
        });
        if (leaveMessage) tx.set(doc(roomRef, 'messages', generateMessageId()), leaveMessage);
        return { deleted: false };
      }

      const nextSeats = data.seats.filter((s) => s.isBot || s.id !== uid);
      const nextSpectators = data.spectators.filter((s) => s.id !== uid);
      const nextParticipantIds = uniqueIds(nextSeats.filter((s) => !s.isBot).map((s) => s.id));
      const nextSpectatorIds = uniqueIds(nextSpectators.map((s) => s.id));

      if (nextParticipantIds.length === 0 && nextSpectatorIds.length === 0) {
        tx.delete(roomRef);
        return { deleted: true };
      }

      let nextHostId = data.hostId;
      let normalizedSeats = nextSeats;
      if (data.hostId === uid) {
        nextHostId = nextParticipantIds[0] ?? nextSpectatorIds[0];
        normalizedSeats = nextSeats.map((s) =>
          s.id === nextHostId
            ? { ...s, isHost: true, isReady: true }
            : s.isHost
              ? { ...s, isHost: false }
              : s
        );
      }

      tx.update(roomRef, {
        hostId: nextHostId,
        seats: normalizedSeats,
        participantIds: nextParticipantIds,
        spectators: nextSpectators,
        spectatorIds: nextSpectatorIds,
        updatedAt: serverTimestamp(),
      });
      if (leaveMessage) tx.set(doc(roomRef, 'messages', generateMessageId()), leaveMessage);
      return { deleted: false };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

function isEmptyWaitingRoom(room: RoomDoc): boolean {
  return room.status === 'waiting' && room.participantIds?.length === 0
    && room.spectatorIds?.length === 0 && !room.seats.some((seat) => !seat.isBot)
    && room.spectators.length === 0;
}

export async function toggleReadyInRoom(roomId: string, uid: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as RoomDoc;
      if (data.status !== 'waiting') return;
      const idx = data.seats.findIndex((s) => !s.isBot && s.id === uid && !s.isHost);
      if (idx < 0) return;
      const nextSeats = data.seats.map((s, i) => (i === idx ? { ...s, isReady: !s.isReady } : s));
      tx.update(roomRef, {
        seats: nextSeats,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function toggleSpectatorInRoom(roomId: string, profile: UserProfile): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as RoomDoc;
      if (data.status !== 'waiting') return;

      const isSpec = data.spectators.some((s) => s.id === profile.id);
      if (isSpec) {
        if (data.seats.length >= data.maxPlayers) return;
        const nextSpectators = data.spectators.filter((s) => s.id !== profile.id);
        const becomeHost = data.hostId === profile.id;
        const nextSeats = [
          ...data.seats.map((s) => (becomeHost && s.isHost ? { ...s, isHost: false } : s)),
          makeHumanSeat(profile, becomeHost, becomeHost),
        ];
        tx.update(roomRef, {
          seats: nextSeats,
          participantIds: uniqueIds(nextSeats.filter((s) => !s.isBot).map((s) => s.id)),
          spectators: nextSpectators,
          spectatorIds: uniqueIds(nextSpectators.map((s) => s.id)),
          updatedAt: serverTimestamp(),
        });
        return;
      }

      if (!data.allowSpectators || data.spectators.length >= MAX_SPECTATORS) return;
      const wasSeated = data.seats.some((s) => !s.isBot && s.id === profile.id);
      if (!wasSeated) return;

      const remainingSeats = data.seats.filter((s) => s.isBot || s.id !== profile.id);
      const nextParticipantIds = uniqueIds(remainingSeats.filter((s) => !s.isBot).map((s) => s.id));
      const nextSpectators = [...data.spectators, makeSpectator(profile)];
      const nextSpectatorIds = uniqueIds(nextSpectators.map((s) => s.id));

      let nextHostId = data.hostId;
      let normalizedSeats = remainingSeats;
      if (data.hostId === profile.id && nextParticipantIds.length > 0) {
        nextHostId = nextParticipantIds[0];
        normalizedSeats = remainingSeats.map((s) =>
          s.id === nextHostId ? { ...s, isHost: true, isReady: true } : s
        );
      }

      tx.update(roomRef, {
        hostId: nextHostId,
        seats: normalizedSeats,
        participantIds: nextParticipantIds,
        spectators: nextSpectators,
        spectatorIds: nextSpectatorIds,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function addBotToRoom(roomId: string, hostUid: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as RoomDoc;
      if (data.status !== 'waiting' || data.hostId !== hostUid) return;
      if (data.seats.length >= data.maxPlayers) return;
      const bot = sanitizeSeat(createBotSeat(data.seats.map((s) => s.nickname), data.seats.length));
      tx.update(roomRef, {
        seats: [...data.seats, bot],
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function removeBotFromRoom(
  roomId: string,
  hostUid: string,
  seatId: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as RoomDoc;
      if (data.status !== 'waiting' || data.hostId !== hostUid) return;
      const nextSeats = data.seats.filter((s) => !(s.isBot && s.id === seatId));
      if (nextSeats.length === data.seats.length) return;
      tx.update(roomRef, {
        seats: nextSeats,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateRoomBotSpeed(
  roomId: string,
  hostUid: string,
  botSpeed: BotSpeed
): Promise<boolean> {
  const cleanSpeed: BotSpeed = botSpeed === 'fast' || botSpeed === 'slow' ? botSpeed : 'normal';
  const roomRef = doc(db, 'rooms', roomId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return false;
      const data = snap.data() as RoomDoc;
      if (data.status !== 'waiting' || data.hostId !== hostUid) return false;
      tx.update(roomRef, {
        botSpeed: cleanSpeed,
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function syncProfileInRoom(
  roomId: string,
  profile: Pick<UserProfile, 'id' | 'nickname' | 'avatar' | 'avatarStyle'>
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as RoomDoc;
      if (data.status !== 'waiting') return;
      let changed = false;
      const nextSeats = data.seats.map((s) => {
        if (s.isBot || s.id !== profile.id) return s;
        changed = true;
        return makeHumanSeat(profile, s.isHost, s.isReady);
      });
      const nextSpectators = data.spectators.map((sp) => {
        if (sp.id !== profile.id) return sp;
        changed = true;
        return makeSpectator(profile);
      });
      if (!changed) return;
      tx.update(roomRef, {
        seats: nextSeats,
        spectators: nextSpectators,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    // Non-critical profile cosmetic sync inside waiting room
    console.warn('Failed to sync profile in room:', error);
  }
}

function isStalePublicRoom(room: RoomDoc, cutoff: number): boolean {
  return room.isPublic && (room.status === 'waiting' || room.status === 'playing')
    && room.updatedAt instanceof Timestamp && room.updatedAt.toMillis() <= cutoff;
}

async function removeStalePublicRoom(roomId: string, cutoff: number): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  await runTransaction(db, async (tx) => {
    const current = await tx.get(roomRef);
    if (!current.exists() || !isStalePublicRoom(current.data() as RoomDoc, cutoff)) return;
    // A lobby visitor cannot read other players' matches. The delete rule checks
    // the linked match's activity at commit time without exposing its contents.
    tx.delete(roomRef);
  });
}

export function subscribeRooms(
  uid: string,
  onData: (rooms: GameRoom[]) => void,
  onError: (error: unknown) => void,
  cleanupInLobby: boolean,
): Unsubscribe {
  const q = query(collection(db, 'rooms'), where('isPublic', '==', true), limit(ROOM_LIST_LIMIT));
  const attempted = new Set<string>();
  return onSnapshot(
    q,
    { includeMetadataChanges: cleanupInLobby },
    (snap) => {
      const cutoff = Date.now() - ROOM_IDLE_LIMIT_MS;
      const list = snap.docs
        .flatMap((d) => {
          const data = d.data() as RoomDoc;
          if (isEmptyWaitingRoom(data)) {
            if (!snap.metadata.fromCache) void leaveRoom(d.id, uid).catch(onError);
            return [];
          }
          if (cleanupInLobby && !snap.metadata.fromCache && !d.metadata.hasPendingWrites
              && isStalePublicRoom(data, cutoff) && !attempted.has(d.id)) {
            attempted.add(d.id);
            void removeStalePublicRoom(d.id, cutoff).catch((error: { code?: string }) => {
              // A recent match turn or a concurrent room change can reject cleanup.
              if (error.code !== 'permission-denied' && error.code !== 'not-found') {
                console.warn('Could not clean up an idle room', error);
              }
            });
          }
          return [{
            room: hydrateRoomDoc(data, uid),
            createdMs: data.createdAt?.toMillis() ?? 0,
          }];
        })
        .sort((a, b) => b.createdMs - a.createdMs)
        .map((item) => item.room);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'rooms');
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeRoom(
  roomId: string,
  uid: string,
  onData: (room: GameRoom | null, fromServer: boolean) => void,
  onError: (error: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'rooms', roomId),
    { includeMetadataChanges: true },
    (snap) => {
      const fromServer = !snap.metadata.fromCache && !snap.metadata.hasPendingWrites;
      if (!snap.exists()) {
        if (fromServer) onData(null, true);
        return;
      }
      onData(hydrateRoomDoc(snap.data() as RoomDoc, uid), fromServer);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `rooms/${roomId}`);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

function mapMessageSnap(
  id: string,
  channel: string,
  data: RoomMessageDoc,
  uid: string
): { msg: ChatMessage; sortKey: number } {
  return {
    msg: {
      id,
      channel,
      senderId: data.isSystem ? 'system' : data.senderId,
      senderName: data.isSystem ? '안내' : data.senderName,
      senderAvatar: data.senderAvatar ?? undefined,
      text: maskChatProfanity(data.text),
      timestamp: formatMessageTime(data.createdAt),
      isSystem: Boolean(data.isSystem),
      isMe: !data.isSystem && data.senderId === uid,
    },
    sortKey: data.createdAt?.toMillis() ?? Date.now(),
  };
}

export function subscribeLobbyMessages(
  uid: string,
  onData: (messages: ChatMessage[]) => void,
  onError: (error: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'lobbyMessages'),
    where('channel', '==', 'lobby'),
    limit(CHAT_MESSAGE_LIMIT)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs
        .map((d) => mapMessageSnap(d.id, 'lobby', d.data() as LobbyMessageDoc, uid))
        .sort((a, b) => a.sortKey - b.sortKey || b.msg.id.localeCompare(a.msg.id))
        .map((item) => item.msg);
      onData(mapped);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'lobbyMessages');
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function sendLobbyMessage(params: {
  uid: string;
  senderName: string;
  senderAvatar: AvatarId;
  text: string;
}): Promise<void> {
  const cleanText = prepareChatText(params.text);
  if (!cleanText) return;
  const msgId = generateMessageId();
  try {
    await setDoc(doc(db, 'lobbyMessages', msgId), {
      channel: 'lobby',
      senderId: params.uid,
      senderName: params.senderName.trim().slice(0, 20) || '플레이어',
      senderAvatar: params.senderAvatar,
      text: cleanText,
      isSystem: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `lobbyMessages/${msgId}`);
  }
}

export function subscribeRoomMessages(
  roomId: string,
  uid: string,
  onData: (messages: ChatMessage[]) => void,
  onError: (error: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'rooms', roomId, 'messages'),
    limit(CHAT_MESSAGE_LIMIT)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs
        .map((d) => mapMessageSnap(d.id, roomId, d.data() as RoomMessageDoc, uid))
        .sort((a, b) => a.sortKey - b.sortKey || b.msg.id.localeCompare(a.msg.id))
        .map((item) => item.msg);
      onData(mapped);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `rooms/${roomId}/messages`);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function sendRoomMessage(params: {
  roomId: string;
  uid: string;
  senderName: string;
  senderAvatar: AvatarId | null;
  text: string;
  isSystem?: boolean;
}): Promise<void> {
  const cleanText = prepareChatText(params.text);
  if (!cleanText) return;
  const msgId = generateMessageId();
  const isSystem = Boolean(params.isSystem);
  try {
    await setDoc(doc(db, 'rooms', params.roomId, 'messages', msgId), {
      senderId: params.uid,
      senderName: isSystem ? '안내' : params.senderName.trim().slice(0, 20) || '플레이어',
      senderAvatar: isSystem ? null : params.senderAvatar,
      text: cleanText,
      isSystem,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${params.roomId}/messages/${msgId}`);
  }
}

export function parseInviteRoomIdFromUrl(url: Location = window.location): string | null {
  const fromQuery = new URLSearchParams(url.search).get('room')?.trim() ?? '';
  if (/^[a-zA-Z0-9_-]{1,128}$/.test(fromQuery)) return fromQuery;
  const pathMatch = url.pathname.match(/^\/room\/([a-zA-Z0-9_-]{1,128})\/?$/);
  return pathMatch ? pathMatch[1] : null;
}

export function isLocalhostOrigin(url: Location = window.location): boolean {
  return url.hostname === 'localhost' || url.hostname === '127.0.0.1';
}
