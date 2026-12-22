import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { moveYut, throwYut, type YutAction, type YutState } from '../engines/yut';
import { db } from '../firebase';
import type { MatchDoc } from '../types/match';

export async function submitYutAction(matchId: string, uid: string, controllerId: string, revision: number, action: YutAction) {
  const ref = doc(db, 'matches', matchId);
  // Draw once so Firestore transaction retries keep the same result.
  const pattern = action.action === 'throw' ? crypto.getRandomValues(new Uint8Array(1))[0] & 15 : 0;
  return runTransaction(db, async (tx) => {
    const match = (await tx.get(ref)).data() as MatchDoc | undefined;
    if (!match || match.game !== 'yut' || match.status !== 'playing' || match.revision !== revision
        || match.cancelProposal?.status === 'pending') return false;
    const state = match.gameState as YutState;
    const seat = match.seats[state.turnIndex];
    if ((seat?.isBot ? match.ownerId : seat?.id) !== uid
        || (match.ownerId === uid && match.controllerId !== controllerId)) return false;

    const next = action.action === 'throw'
      ? throwYut(state, match.seats.length, pattern)
      : moveYut(state, match.seats.length, action.pieceId, action.moveIndex);
    tx.update(ref, { gameState: next, revision: revision + 1, updatedAt: serverTimestamp() });
    return true;
  });
}
