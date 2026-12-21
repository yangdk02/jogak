const { setTimeout: wait } = require('node:timers/promises');
const { initializeApp } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { defineString } = require('firebase-functions/params');
const { onValueWritten } = require('firebase-functions/v2/database');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');

initializeApp();

const emulator = process.env.FUNCTIONS_EMULATOR === 'true';
const roomDatabase = emulator ? '(default)' : 'ai-studio-jogak-e8cfee60-f8a0-43ae-87d8-fffc8c07ca3b';
const presenceRegion = defineString('JOGAK_PRESENCE_REGION', { default: 'us-central1' });
const disconnectGraceMs = 8_000;

function isDisconnected(connections, cutoff) {
  const sessions = Object.values(connections ?? {});
  return sessions.length > 0 && sessions.every((session) => session.online === false && session.at <= cutoff);
}

async function reconcileWaitingRoom(roomId, presenceRef) {
  const firestore = getFirestore(roomDatabase);
  const roomRef = firestore.collection('rooms').doc(roomId);
  const missing = await firestore.runTransaction(async (transaction) => {
    const room = (await transaction.get(roomRef)).data();
    if (!room) return true;
    if (room.status !== 'waiting' || room.activeMatchId) return false;
    if (!Array.isArray(room.seats) || !Array.isArray(room.spectators)) return;

    const presence = (await presenceRef.get()).val() ?? {};
    const cutoff = Date.now() - disconnectGraceMs;
    const departed = new Set(
      [...room.seats.filter((seat) => !seat.isBot).map((seat) => seat.id), ...room.spectators.map((person) => person.id)]
        .filter((uid) => isDisconnected(presence[uid], cutoff))
    );
    if (departed.size === 0) return;

    const seats = room.seats.filter((seat) => seat.isBot || !departed.has(seat.id));
    const spectators = room.spectators.filter((person) => !departed.has(person.id));
    const participantIds = seats.filter((seat) => !seat.isBot).map((seat) => seat.id);
    const spectatorIds = spectators.map((person) => person.id);
    if (!participantIds.length && !spectatorIds.length) {
      transaction.delete(roomRef);
      return;
    }

    const members = [...participantIds, ...spectatorIds];
    const hostId = members.includes(room.hostId) ? room.hostId : members[0];
    transaction.update(roomRef, {
      hostId,
      seats: seats.map((seat) => {
        const isHost = !seat.isBot && seat.id === hostId;
        return { ...seat, isHost, isReady: isHost || seat.isReady };
      }),
      spectators,
      participantIds,
      spectatorIds,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  if (missing) await presenceRef.remove();
}

exports.onRoomConnectionChanged = onValueWritten({
  ref: '/roomConnections/{roomId}/{uid}/{connectionId}',
  region: presenceRegion,
  retry: true,
}, async (event) => {
  const connection = event.data.after.val();
  if (connection?.online !== false) return;
  const remainingGrace = connection.at + disconnectGraceMs - Date.now();
  if (remainingGrace > 0) await wait(remainingGrace);
  await reconcileWaitingRoom(event.params.roomId, event.data.after.ref.parent.parent);
});

exports.onRoomLifecycleChanged = onDocumentWritten({
  document: 'rooms/{roomId}',
  database: roomDatabase,
  retry: true,
}, async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || (after && !(before.status === 'playing' && after.status === 'waiting'))) return;

  const presenceRef = getDatabase().ref(`roomConnections/${event.params.roomId}`);
  if (!after) await presenceRef.remove();
  else await reconcileWaitingRoom(event.params.roomId, presenceRef);
});
