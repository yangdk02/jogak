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

const avatarStyle = { background: 'spring', outfit: 'autumn', hat: null, prop: 'summer', effect: 'winter' };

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
  maxPlayers: 6,
  status: 'playing',
  endReason: null,
  controllerId: 'tab-1',
  revision: 0,
  seats: Array.from({ length: 6 }, (_, i) => ({
    id: i === 0 ? ownerId : `bot-${i}`,
    nickname: `플레이어 ${i + 1}`,
    avatar: 'cat',
    isBot: i !== 0,
    isHost: i === 0,
    isReady: true,
    ...(i === 0 ? { avatarStyle } : {}),
  })),
  gameState: createInitialGameState('yacht', 6),
  botSpeed: 'slow',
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
  const leaderboardRef = doc(alice, 'leaderboard', 'alice');
  await assertSucceeds(setDoc(leaderboardRef, {
    uid: 'alice', nickname: '하늘조각', avatar: 'cat', stats: validStats, isPublic: true, updatedAt: serverTimestamp(),
  }));
  const avatarBatch = writeBatch(alice);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', 'alice', 'avatarWallet', 'current'), {
      balance: 0, owned: ['spring_background', 'autumn_outfit', 'summer_prop', 'winter_effect'], entry: { kind: 'preview' },
    });
  });
  avatarBatch.update(doc(alice, 'users', 'alice'), { avatarStyle, updatedAt: serverTimestamp() });
  avatarBatch.update(leaderboardRef, { avatarStyle, updatedAt: serverTimestamp() });
  await assertSucceeds(avatarBatch.commit());
  await assertFails(updateDoc(leaderboardRef, { avatarStyle: { ...avatarStyle, hat: 'unlisted' }, updatedAt: serverTimestamp() }));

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
  const nextTurn = { ...createInitialGameState('yacht', 6), turnIndex: 5, rollsLeft: 2 };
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
  await assertSucceeds(updateDoc(doc(alice, 'users', 'alice'), {
    settings: { ...validSettings, theme: 'teal', botSpeed: 'slow' }, updatedAt: serverTimestamp(),
  }));

  const aliceRef = doc(alice, 'users', 'alice');
  const proposal = { proposedBy: 'alice', reason: '테스트', votes: { alice: 'accept' }, status: 'pending', rejectedBy: null };
  await assertFails(updateDoc(matchRef, { cancelProposal: proposal, cancelAttempts: 1, updatedAt: serverTimestamp() }));
  const sendProposal = (attempt: number, startedAt: unknown, used: number) => {
    const batch = writeBatch(alice);
    batch.update(aliceRef, { cancelQuota: { startedAt, used }, updatedAt: serverTimestamp() });
    batch.update(matchRef, { cancelProposal: proposal, cancelAttempts: attempt, updatedAt: serverTimestamp() });
    return batch.commit();
  };
  await assertSucceeds(sendProposal(1, serverTimestamp(), 1));
  await assertSucceeds(updateDoc(matchRef, { cancelProposal: null, updatedAt: serverTimestamp() }));
  const startedAt = (await getDoc(aliceRef)).data()!.cancelQuota.startedAt;
  await assertSucceeds(sendProposal(2, startedAt, 2));
  await assertSucceeds(updateDoc(matchRef, { cancelProposal: null, updatedAt: serverTimestamp() }));
  await assertFails(sendProposal(3, startedAt, 3));
  await assertFails(sendProposal(3, serverTimestamp(), 1));
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'users', 'alice'), {
      cancelQuota: { startedAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000), used: 2 },
    });
  });
  await assertSucceeds(sendProposal(3, serverTimestamp(), 1));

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

  const bobRef = doc(bob, 'users', 'bob');
  const wallet = doc(bob, 'users', 'bob', 'avatarWallet', 'current');
  const reward = async (number: number) => {
    const id = `reward-${number}`;
    const match = doc(bob, 'matches', id);
    const start = writeBatch(bob);
    start.set(match, { ...makeMatch(id, 'bob'), seats: makeMatch(id, 'bob').seats.map(({ avatarStyle, ...seat }) => seat) });
    start.update(bobRef, { activeMatchId: id, updatedAt: serverTimestamp() });
    await assertSucceeds(start.commit());
    const end = writeBatch(bob);
    end.update(match, {
      status: 'finished', endReason: 'completed',
      gameState: { ...createInitialGameState('yacht', 6), phase: 'summary' },
      updatedAt: serverTimestamp(),
    });
    end.update(bobRef, {
      activeMatchId: null,
      stats: { ...validStats, yacht: { ...validStats.yacht, games: number, wins: number } },
      updatedAt: serverTimestamp(),
    });
    end.set(doc(bob, 'users', 'bob', 'history', id), {
      ownerId: 'bob', matchId: id, game: 'yacht', result: 'win',
      summary: '요트 승리', detail: '6인 경기', playedAtLabel: '방금', createdAt: serverTimestamp(),
    });
    end.set(wallet, { balance: number * 10, owned: [], entry: { kind: 'win', matchId: id, recordId: id } });
    await assertSucceeds(end.commit());
  };
  await reward(1);
  const purchase = { balance: 0, owned: ['spring_hat'], entry: { kind: 'purchase', item: 'spring_hat' } };
  await assertFails(setDoc(wallet, purchase));
  await reward(2);
  await assertFails(setDoc(wallet, { balance: 30, owned: [], entry: { kind: 'win', matchId: 'reward-2', recordId: 'reward-2' } }));
  await assertSucceeds(setDoc(wallet, purchase));
  await assertFails(setDoc(wallet, purchase));
  await assertFails(updateDoc(bobRef, { avatarStyle: { ...avatarStyle, hat: 'spring' }, updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(bobRef, {
    avatarStyle: { background: null, outfit: null, hat: 'spring', prop: null, effect: null },
    updatedAt: serverTimestamp(),
  }));

  await testEnv.cleanup();
}
