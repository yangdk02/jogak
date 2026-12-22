import { doc, onSnapshot, runTransaction, serverTimestamp, type FirestoreError } from 'firebase/firestore';
import {
  advanceBlind,
  chooseBlindBotAction,
  type BlindAction,
  type BlindHand,
  type BlindItemFace,
  type BlindState,
  type BlindToolId,
} from '../engines/blindauction';
import { db } from '../firebase';
import type { MatchDoc } from '../types/match';

export interface BlindRequestDoc {
  action: 'bid' | 'call' | 'useTool';
  bidItem: BlindItemFace | null;
  bidCount: number | null;
  toolId: BlindToolId | null;
  targetSeatId: string | null;
  dieIndex: number | null;
  revision: number;
}

const matchRef = (id: string) => doc(db, 'matches', id);
const handRef = (id: string, uid: string) => doc(db, 'matches', id, 'blindauctionHands', uid);
const requestRef = (id: string, uid: string) => doc(db, 'matches', id, 'blindauctionRequests', uid);

export function watchBlindHand(
  id: string,
  uid: string,
  receive: (hand: BlindHand | null) => void,
  onError: (error: FirestoreError) => void
) {
  return onSnapshot(
    handRef(id, uid),
    (snapshot) => receive((snapshot.data() as BlindHand | undefined) ?? null),
    onError
  );
}

export function watchBlindRequest(
  id: string,
  uid: string,
  receive: (request: BlindRequestDoc | null) => void,
  onError: (error: FirestoreError) => void
) {
  return onSnapshot(
    requestRef(id, uid),
    (snapshot) => receive((snapshot.data() as BlindRequestDoc | undefined) ?? null),
    onError
  );
}

function encodeBlindRequest(
  action: BlindAction,
  seats: MatchDoc['seats'],
  revision: number
): BlindRequestDoc | null {
  if (action.type === 'bid') {
    return {
      action: 'bid',
      bidItem: action.item,
      bidCount: action.count,
      toolId: null,
      targetSeatId: null,
      dieIndex: null,
      revision,
    };
  }
  if (action.type === 'call') {
    return {
      action: 'call',
      bidItem: null,
      bidCount: null,
      toolId: null,
      targetSeatId: null,
      dieIndex: null,
      revision,
    };
  }
  if (action.type === 'useTool') {
    const targetSeatId =
      action.targetIndex !== undefined ? (seats[action.targetIndex]?.id ?? null) : null;
    return {
      action: 'useTool',
      bidItem: null,
      bidCount: null,
      toolId: action.toolId,
      targetSeatId,
      dieIndex: action.dieIndex ?? null,
      revision,
    };
  }
  return null;
}

function decodeBlindRequest(
  req: BlindRequestDoc,
  seats: MatchDoc['seats']
): BlindAction | null {
  if (req.action === 'call') return { type: 'call' };
  if (req.action === 'bid' && req.bidItem !== null && req.bidCount !== null) {
    return { type: 'bid', item: req.bidItem, count: req.bidCount };
  }
  if (req.action === 'useTool' && req.toolId) {
    const targetIndex = req.targetSeatId
      ? seats.findIndex((s) => s.id === req.targetSeatId)
      : undefined;
    return {
      type: 'useTool',
      toolId: req.toolId,
      ...(targetIndex !== undefined && targetIndex >= 0 ? { targetIndex } : {}),
      ...(req.dieIndex !== null ? { dieIndex: req.dieIndex } : {}),
    };
  }
  return null;
}

export function queueBlindAction(
  id: string,
  uid: string,
  revision: number,
  action: BlindAction
) {
  const ref = requestRef(id, uid);
  return runTransaction(db, async (tx) => {
    const match = (await tx.get(matchRef(id))).data() as MatchDoc | undefined;
    if (
      !match ||
      match.game !== 'blindauction' ||
      match.status !== 'playing' ||
      match.revision !== revision ||
      match.cancelProposal?.status === 'pending'
    ) {
      return false;
    }
    const state = match.gameState as BlindState;
    if (state.phase !== 'bidding' || match.seats[state.turnIndex]?.id !== uid) return false;
    const payload = encodeBlindRequest(action, match.seats, revision);
    if (!payload) return false;
    const existing = (await tx.get(ref)).data() as BlindRequestDoc | undefined;
    if (existing?.revision === revision) return false;
    tx.set(ref, payload);
    return true;
  });
}

export function applyBlindAction(
  id: string,
  ownerId: string,
  controllerId: string,
  revision: number,
  mode: BlindAction | 'bot' | 'request'
) {
  const ref = matchRef(id);
  return runTransaction(db, async (tx) => {
    const match = (await tx.get(ref)).data() as MatchDoc | undefined;
    if (
      !match ||
      match.game !== 'blindauction' ||
      match.status !== 'playing' ||
      match.ownerId !== ownerId ||
      match.controllerId !== controllerId ||
      match.revision !== revision ||
      match.cancelProposal?.status === 'pending'
    ) {
      return false;
    }
    const state = match.gameState as BlindState;
    const seat = match.seats[state.turnIndex];
    if (!seat) return false;

    const pendingRef = mode === 'request' ? requestRef(id, seat.id) : null;
    const pending = pendingRef
      ? ((await tx.get(pendingRef)).data() as BlindRequestDoc | undefined)
      : undefined;

    if (mode === 'request' && (seat.isBot || seat.id === ownerId || pending?.revision !== revision)) {
      return false;
    }
    if (mode === 'bot' && (!seat.isBot || state.phase !== 'bidding')) return false;
    if (
      typeof mode !== 'string' &&
      mode.type !== 'roll' &&
      mode.type !== 'advance' &&
      (seat.isBot || seat.id !== ownerId)
    ) {
      return false;
    }

    const refs = match.seats.map((player) => handRef(id, player.id));
    const snaps = await Promise.all(refs.map((r) => tx.get(r)));
    const hands: BlindHand[] = snaps.map(
      (snap) =>
        (snap.data() as BlindHand | undefined) ?? {
          round: 0,
          dice: [],
          tools: [],
          peekedInfo: null,
          revision: 0,
        }
    );

    const action: BlindAction | null =
      mode === 'bot'
        ? chooseBlindBotAction(state, hands[state.turnIndex])
        : mode === 'request'
          ? pending
            ? decodeBlindRequest(pending, match.seats)
            : null
          : mode;

    const nextRevision = revision + 1;
    const next = action
      ? advanceBlind(
          state,
          hands,
          action,
          nextRevision,
          match.seats.map((s) => s.nickname)
        )
      : null;

    if (pendingRef) tx.delete(pendingRef);
    if (!next) return false;

    tx.update(ref, {
      gameState: next.state,
      revision: nextRevision,
      updatedAt: serverTimestamp(),
    });

    next.hands.forEach((hand, index) => {
      const prev = hands[index];
      const samePeek =
        (prev.peekedInfo?.targetIndex ?? -1) === (hand.peekedInfo?.targetIndex ?? -1) &&
        (prev.peekedInfo?.dieValue ?? 0) === (hand.peekedInfo?.dieValue ?? 0) &&
        (prev.peekedInfo?.round ?? -1) === (hand.peekedInfo?.round ?? -1);
      const sameDice =
        prev.dice.length === hand.dice.length && prev.dice.every((d, i) => d === hand.dice[i]);
      const sameTools =
        prev.tools.length === hand.tools.length && prev.tools.every((t, i) => t === hand.tools[i]);
      if (prev.round === hand.round && sameDice && sameTools && samePeek) return;
      tx.set(refs[index], {
        round: hand.round,
        dice: hand.dice,
        tools: hand.tools,
        peekedInfo: hand.peekedInfo ?? null,
        revision: nextRevision,
      });
    });

    return true;
  });
}
