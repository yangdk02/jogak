import { doc, onSnapshot, runTransaction, serverTimestamp, type FirestoreError } from 'firebase/firestore';
import { advanceEgg, eggExchangeChoices, eggMoves, eggSide, randomEggIndex, shuffleEggDeck,
  type EggAction, type EggHand, type EggState } from '../engines/eggBoom';
import { db } from '../firebase';
import type { MatchDoc } from '../types/match';

export interface EggPrivateHand extends EggHand { round: number }
type Request = { revision: number; action: EggAction };
const matchRef = (id: string) => doc(db, 'matches', id);
const handRef = (id: string, uid: string) => doc(db, 'matches', id, 'eggHands', uid);
const requestRef = (id: string, uid: string) => doc(db, 'matches', id, 'eggRequests', uid);

export function watchEggHand(id: string, uid: string, receive: (hand: EggPrivateHand | null) => void, error: (error: FirestoreError) => void) {
  return onSnapshot(handRef(id, uid), (snapshot) => receive((snapshot.data() as EggPrivateHand | undefined) ?? null), error);
}

export function watchEggRequest(id: string, uid: string, receive: (request: Request | null) => void, error: (error: FirestoreError) => void) {
  return onSnapshot(requestRef(id, uid), (snapshot) => receive((snapshot.data() as Request | undefined) ?? null), error);
}

export function queueEggAction(id: string, uid: string, revision: number, action: EggAction) {
  const ref = requestRef(id, uid);
  return runTransaction(db, async (tx) => {
    const match = (await tx.get(matchRef(id))).data() as MatchDoc | undefined;
    if (!match || match.game !== 'eggboom' || match.status !== 'playing' || match.revision !== revision
        || match.cancelProposal?.status === 'pending' || match.seats[match.gameState.turnIndex]?.id !== uid) return false;
    const pending = (await tx.get(ref)).data() as Request | undefined;
    if (pending?.revision === revision) return false;
    tx.set(ref, { revision, action, createdAt: serverTimestamp() });
    return true;
  });
}

// The host is the sole writer of hands and of the public game state. The public
// revision serializes human, bot, and reconnect actions across browsers.
export function applyEggAction(id: string, ownerId: string, controllerId: string, revision: number,
  mode: EggAction | 'bot' | 'request') {
  const ref = matchRef(id);
  const deck = typeof mode !== 'string' && (mode.type === 'deal' || mode.type === 'next') ? shuffleEggDeck() : [];
  const first = deck.length ? randomEggIndex(4) : 0;
  return runTransaction(db, async (tx) => {
    const match = (await tx.get(ref)).data() as MatchDoc | undefined;
    if (!match || match.game !== 'eggboom' || match.status !== 'playing' || match.ownerId !== ownerId
        || match.controllerId !== controllerId || match.revision !== revision || match.cancelProposal?.status === 'pending') return false;
    const state = match.gameState as EggState;
    const seat = match.seats[state.turnIndex];
    if (!seat) return false;
    const pendingRef = mode === 'request' ? requestRef(id, seat.id) : null;
    const pending = pendingRef ? (await tx.get(pendingRef)).data() as Request | undefined : undefined;
    if (mode === 'request' && (seat.isBot || seat.id === ownerId || pending?.revision !== revision)) return false;
    if (mode === 'bot' && !seat.isBot) return false;
    if (typeof mode !== 'string' && mode.type !== 'deal' && mode.type !== 'next' && (seat.isBot || seat.id !== ownerId)) return false;

    const refs = match.seats.map((player) => handRef(id, player.id));
    const snapshots = await Promise.all(refs.map((hand) => tx.get(hand)));
    const hands = snapshots.map((snapshot) => (snapshot.data() as EggPrivateHand | undefined)
      ?? { cards: [], offer: null, revision: 0, round: 0 });
    let action = typeof mode !== 'string' ? mode : pending?.action;
    if (mode === 'bot') {
      const cards = hands[state.turnIndex].cards;
      if (state.phase === 'give' || state.phase === 'return') {
        const chosen = eggExchangeChoices(cards, state.level, state.phase)[0];
        if (chosen !== undefined) action = { type: state.phase, cards: [chosen] };
      } else if (state.phase === 'playing') {
        const allyLeading = state.pile && eggSide(state.pile.seat) === eggSide(state.turnIndex);
        const moves = eggMoves(cards, state.level, state.pile?.play);
        const chosen = moves.find((move) => move.cards.length === cards.length) ?? (!allyLeading ? moves[0] : undefined);
        action = chosen ? { type: 'play', cards: chosen.cards } : { type: 'pass' };
      }
    }
    const next = action ? advanceEgg(state, hands, action, deck, first) : null;
    if (pendingRef) tx.delete(pendingRef);
    if (!next) return false;
    tx.update(ref, { gameState: next.state, revision: revision + 1, updatedAt: serverTimestamp() });
    next.hands.forEach((hand, index) => {
      const previous = hands[index];
      if (next.state.round === previous.round && hand.offer === previous.offer
          && hand.cards.length === previous.cards.length && hand.cards.every((card, cardIndex) => card === previous.cards[cardIndex])) return;
      tx.set(refs[index], {
        cards: hand.cards,
        offer: hand.offer ?? null,
        revision: revision + 1,
        round: next.state.round,
      });
    });
    return true;
  });
}
