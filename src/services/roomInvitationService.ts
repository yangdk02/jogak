import {
  collection, deleteDoc, doc, limit, onSnapshot, orderBy, query,
  serverTimestamp, setDoc, Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { GameRoom } from '../types/game';

const HEARTBEAT_MS = 30_000;
export const ONLINE_WINDOW_MS = 90_000;
export const INVITATION_WINDOW_MS = 5 * 60_000;

export interface RoomInvitation {
  id: string;
  roomId: string;
  roomTitle: string;
  senderName: string;
  createdAt: number;
}

export function trackOnlinePresence(uid: string) {
  const presence = doc(db, 'onlinePresence', uid);
  let pending = false;
  const renew = () => {
    if (pending || !navigator.onLine) return;
    pending = true;
    void setDoc(presence, { seenAt: serverTimestamp() })
      .catch((error) => console.warn('Failed to update online presence', error))
      .finally(() => { pending = false; });
  };
  renew();
  const timer = window.setInterval(renew, HEARTBEAT_MS);
  window.addEventListener('online', renew);
  window.addEventListener('focus', renew);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('online', renew);
    window.removeEventListener('focus', renew);
  };
}

export function clearOnlinePresence(uid: string) {
  return deleteDoc(doc(db, 'onlinePresence', uid));
}

export function subscribeFriendPresence(uid: string, onChange: (seenAt: number) => void) {
  return onSnapshot(doc(db, 'onlinePresence', uid), (snap) => {
    const seenAt = snap.data()?.seenAt;
    onChange(seenAt instanceof Timestamp ? seenAt.toMillis() : 0);
  }, () => onChange(0));
}

export function sendRoomInvitation(room: GameRoom, sender: { id: string; nickname: string }, recipientId: string) {
  const id = `${room.id}_${sender.id}`;
  return setDoc(doc(db, 'roomInvites', recipientId, 'inbox', id), {
    roomId: room.id,
    roomTitle: room.title,
    senderId: sender.id,
    senderName: sender.nickname,
    createdAt: serverTimestamp(),
  });
}

export function dismissRoomInvitation(uid: string, invitationId: string) {
  return deleteDoc(doc(db, 'roomInvites', uid, 'inbox', invitationId));
}

export function subscribeRoomInvitations(
  uid: string,
  onChange: (invitations: RoomInvitation[]) => void,
  onError: (error: unknown) => void,
) {
  return onSnapshot(query(
    collection(db, 'roomInvites', uid, 'inbox'),
    orderBy('createdAt', 'desc'),
    limit(20),
  ), (snap) => onChange(snap.docs.flatMap((entry) => {
    const data = entry.data();
    if (!(data.createdAt instanceof Timestamp)) return [];
    return [{
      id: entry.id, roomId: data.roomId, roomTitle: data.roomTitle,
      senderName: data.senderName, createdAt: data.createdAt.toMillis(),
    }];
  })), onError);
}
