import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AvatarId, FriendProfile, FriendshipItem } from '../types/game';
import { sanitizeAvatar, sanitizeNickname } from './matchService';

const ID_RE = /^[a-zA-Z0-9_-]{1,60}$/;

export function getFriendshipId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function subscribeFriendships(
  uid: string,
  onData: (items: FriendshipItem[]) => void,
  onError: (error: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'friendships'),
    where('users', 'array-contains', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: FriendshipItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          const users = Array.isArray(data.users) ? data.users.map(String) : [];
          if (users.length !== 2) return null;
          const rawProfiles = (data.profiles ?? {}) as Record<string, Partial<FriendProfile>>;
          const profiles: Record<string, FriendProfile> = {};
          users.forEach((u) => {
            profiles[u] = {
              nickname: sanitizeNickname(rawProfiles[u]?.nickname, '플레이어'),
              avatar: sanitizeAvatar(rawProfiles[u]?.avatar),
            };
          });
          return {
            id: d.id,
            users: [users[0], users[1]] as [string, string],
            requesterId: String(data.requesterId ?? ''),
            addresseeId: String(data.addresseeId ?? ''),
            status: data.status === 'accepted' ? 'accepted' : 'pending',
            profiles,
          } satisfies FriendshipItem;
        })
        .filter((x): x is FriendshipItem => x !== null);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'friendships');
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export type SendFriendResult = 'sent' | 'already_friends' | 'already_pending' | 'invalid';

export async function sendFriendRequest(
  me: { id: string; nickname: string; avatar: AvatarId },
  target: { id: string; nickname: string; avatar: AvatarId }
): Promise<SendFriendResult> {
  if (!ID_RE.test(me.id) || !ID_RE.test(target.id) || me.id === target.id) {
    return 'invalid';
  }
  const friendshipId = getFriendshipId(me.id, target.id);
  const ref = doc(db, 'friendships', friendshipId);
  const sortedUsers = me.id < target.id ? [me.id, target.id] : [target.id, me.id];

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) {
        const data = snap.data();
        if (data.status === 'accepted') return 'already_friends';
        return 'already_pending';
      }
      tx.set(ref, {
        users: sortedUsers,
        requesterId: me.id,
        addresseeId: target.id,
        status: 'pending',
        profiles: {
          [me.id]: {
            nickname: sanitizeNickname(me.nickname, '플레이어'),
            avatar: sanitizeAvatar(me.avatar),
          },
          [target.id]: {
            nickname: sanitizeNickname(target.nickname, '플레이어'),
            avatar: sanitizeAvatar(target.avatar),
          },
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return 'sent';
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `friendships/${friendshipId}`);
  }
}

export async function acceptFriendRequest(friendshipId: string): Promise<void> {
  const ref = doc(db, 'friendships', friendshipId);
  try {
    await updateDoc(ref, {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `friendships/${friendshipId}`);
  }
}

export async function removeOrDeclineFriendship(friendshipId: string): Promise<void> {
  const ref = doc(db, 'friendships', friendshipId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `friendships/${friendshipId}`);
  }
}
