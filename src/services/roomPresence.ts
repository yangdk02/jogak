import { doc, FieldPath, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

const HEARTBEAT_MS = 45_000;

export function trackRoomPresence(roomId: string, uid: string) {
  const room = doc(db, 'rooms', roomId);
  const field = new FieldPath('lastSeen', uid);
  let pending = false;
  const renew = () => {
    if (pending || !navigator.onLine) return;
    pending = true;
    void updateDoc(room, field, serverTimestamp())
      .catch((error: { code?: string }) => {
        if (error.code !== 'not-found' && error.code !== 'permission-denied') console.error(error);
      })
      .finally(() => { pending = false; });
  };

  renew();
  const timer = window.setInterval(renew, HEARTBEAT_MS);
  window.addEventListener('online', renew);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('online', renew);
  };
}
