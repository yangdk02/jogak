/**
 * Payload-first security test suite for JOGAK Firestore rules.
 * Run against the Firestore Emulator with @firebase/rules-unit-testing when verifying locally.
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import fs from 'fs';
import { createInitialGameState } from './src/types/match';

const PROJECT_ID = 'jogak-rules-test';

const validSettings = {
  sfxEnabled: true,
  sfxVolume: 50,
  highlightPlayable: true,
  defaultSort: 'rank',
  botSpeed: 'normal',
  theme: 'sky',
};

const validStats = {
  daifugo: { games: 0, wins: 0, currentStreak: 0, bestStreak: 0, revolutions: 0 },
  doudizhu: { games: 0, landlordGames: 0, landlordWins: 0, farmerGames: 0, farmerWins: 0, bombsUsed: 0, rating: 1200 },
  yacht: { games: 0, wins: 0, bestScore: 0, totalScore: 0, yachtCount: 0 },
};

const makeUser = (uid: string) => ({
  uid,
  nickname: '하늘조각',
  avatar: 'cat',
  bio: '',
  activeMatchId: null,
  settings: validSettings,
  stats: validStats,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

const makeMatch = (matchId: string, ownerId: string) => ({
  matchId,
  ownerId,
  roomCode: '101',
  roomTitle: '테스트 방',
  game: 'yacht',
  maxPlayers: 1,
  status: 'playing',
  endReason: null,
  controllerId: 'tab-1',
  revision: 0,
  seats: [{ id: ownerId, nickname: '하늘조각', avatar: 'cat', isBot: false, isHost: true, isReady: true }],
  gameState: createInitialGameState('yacht', 1),
  cancelProposal: null,
  cancelAttempts: 0,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

let testEnv: RulesTestEnvironment;

export async function runDirtyDozenSuite() {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8') },
  });
  await testEnv.clearFirestore();

  const anon = testEnv.unauthenticatedContext().firestore();
  const unverified = testEnv.authenticatedContext('alice', { email: 'a@example.com', email_verified: false }).firestore();
  const alice = testEnv.authenticatedContext('alice', { email: 'a@example.com', email_verified: true }).firestore();
  const bob = testEnv.authenticatedContext('bob', { email: 'b@example.com', email_verified: true }).firestore();

  // Seed valid alice & bob
  await assertSucceeds(setDoc(doc(alice, 'users', 'alice'), makeUser('alice')));
  await assertSucceeds(setDoc(doc(bob, 'users', 'bob'), makeUser('bob')));

  // 1. Unauthenticated read
  await assertFails(getDoc(doc(anon, 'users', 'alice')));
  // 2. Unverified email write
  await assertFails(updateDoc(doc(unverified, 'users', 'alice'), { bio: 'x', updatedAt: serverTimestamp() }));
  // 3. Cross-user profile read
  await assertFails(getDoc(doc(bob, 'users', 'alice')));
  // 4. Identity spoofing on match creation
  await assertFails(setDoc(doc(bob, 'matches', 'm-spoof'), makeMatch('m-spoof', 'alice')));
  // 5. Shadow field injection
  await assertFails(setDoc(doc(alice, 'users', 'alice'), { ...makeUser('alice'), isAdmin: true }));
  // 6. Client-forged timestamp
  await assertFails(updateDoc(doc(alice, 'users', 'alice'), { bio: 'hi', updatedAt: new Date(0) }));

  // Start valid match atomically
  const startBatch = writeBatch(alice);
  startBatch.set(doc(alice, 'matches', 'm-1'), makeMatch('m-1', 'alice'));
  startBatch.update(doc(alice, 'users', 'alice'), { activeMatchId: 'm-1', updatedAt: serverTimestamp() });
  await assertSucceeds(startBatch.commit());

  // 7. Concurrent second match creation
  const secondBatch = writeBatch(alice);
  secondBatch.set(doc(alice, 'matches', 'm-2'), makeMatch('m-2', 'alice'));
  secondBatch.update(doc(alice, 'users', 'alice'), { activeMatchId: 'm-2', updatedAt: serverTimestamp() });
  await assertFails(secondBatch.commit());

  // 8. Lock bypass without concluding match
  await assertFails(updateDoc(doc(alice, 'users', 'alice'), { activeMatchId: null, updatedAt: serverTimestamp() }));

  const matchRef = doc(alice, 'matches', 'm-1');
  const nextTurn = { ...createInitialGameState('yacht', 1), rollsLeft: 2 };
  await assertFails(updateDoc(doc(bob, 'matches', 'm-1'), { controllerId: 'tab-2', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(matchRef, { controllerId: 'tab-2', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(matchRef, {
    gameState: nextTurn, revision: 1, updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(matchRef, {
    controllerId: 'tab-1', gameState: { ...nextTurn, rollsLeft: 1 }, revision: 2, updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(matchRef, {
    gameState: nextTurn, revision: 0, updatedAt: serverTimestamp(),
  }));

  // Conclude match atomically
  const endBatch = writeBatch(alice);
  endBatch.update(doc(alice, 'matches', 'm-1'), {
    status: 'forfeited',
    endReason: 'forfeit',
    updatedAt: serverTimestamp(),
  });
  endBatch.update(doc(alice, 'users', 'alice'), { activeMatchId: null, updatedAt: serverTimestamp() });
  await assertSucceeds(endBatch.commit());

  // 9. Terminal state mutation
  await assertFails(updateDoc(doc(alice, 'matches', 'm-1'), { status: 'playing', updatedAt: serverTimestamp() }));

  // 10. ID poisoning / oversized string
  await assertFails(updateDoc(doc(alice, 'users', 'alice'), { nickname: 'a'.repeat(50), updatedAt: serverTimestamp() }));

  // 11. Value poisoning on allowlisted key
  await assertFails(updateDoc(doc(alice, 'users', 'alice'), { avatar: 'hacker', updatedAt: serverTimestamp() }));

  // 12. Blanket list query scraping
  await assertFails(getDocs(collection(alice, 'users')));
  await assertFails(getDocs(collection(alice, 'matches')));
  await assertFails(getDocs(collection(alice, 'leaderboard')));
  await assertSucceeds(getDocs(query(collection(alice, 'leaderboard'), where('isPublic', '==', true))));

  await testEnv.cleanup();
}
