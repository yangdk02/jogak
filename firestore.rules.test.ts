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
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import fs from 'fs';
import { createInitialGameState } from './src/types/match';
import { createYutState, moveYut, throwYut } from './src/engines/yut';
import { initialEggState } from './src/engines/eggBoom';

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

  const newcomer = testEnv.authenticatedContext('newcomer', { email: 'new@example.com', email_verified: true }).firestore();
  const newAccount = doc(newcomer, 'users', 'newcomer');
  const newRanking = doc(newcomer, 'leaderboard', 'newcomer');
  const newStats = { ...validStats, onecard: { games: 0, wins: 0, bankrupted: 0, oneCardCalls: 0 } };
  await assertFails(setDoc(newAccount, { ...makeUser('newcomer'), nickname: '' }));
  const registerProfile = writeBatch(newcomer);
  registerProfile.set(newAccount, { ...makeUser('newcomer'), nickname: '새 닉네임', stats: newStats });
  registerProfile.set(newRanking, {
    uid: 'newcomer', nickname: '새 닉네임', avatar: 'cat',
    stats: newStats, isPublic: true, updatedAt: serverTimestamp(),
  });
  await assertSucceeds(registerProfile.commit());
  const doudizhuStart = writeBatch(newcomer);
  const doudizhu = makeMatch('doudizhu-quick', 'newcomer');
  doudizhuStart.set(doc(newcomer, 'matches', 'doudizhu-quick'), {
    ...doudizhu, game: 'doudizhu', maxPlayers: 3, seats: doudizhu.seats.slice(0, 3),
    gameState: createInitialGameState('doudizhu', 3, { doudizhuRounds: 3 }),
  });
  doudizhuStart.update(newAccount, { activeMatchId: 'doudizhu-quick', updatedAt: serverTimestamp() });
  await assertSucceeds(doudizhuStart.commit());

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

  // --- Multiplayer Extensions (Rooms, Chat, Turn Gating, Cancel Voting, Forfeit, Settlement) ---
  const charlie = testEnv.authenticatedContext('charlie', { email: 'c@example.com', email_verified: true }).firestore();
  await assertSucceeds(setDoc(doc(charlie, 'users', 'charlie'), makeUser('charlie')));

  // Blanket list queries on rooms and lobbyMessages must fail; scoped queries must succeed
  await assertFails(getDocs(collection(alice, 'rooms')));
  await assertSucceeds(getDocs(query(collection(alice, 'rooms'), where('isPublic', '==', true), limit(50))));
  await assertFails(getDocs(collection(alice, 'lobbyMessages')));
  await assertSucceeds(getDocs(query(collection(alice, 'lobbyMessages'), where('channel', '==', 'lobby'), limit(60))));

  // Lobby chat: valid send succeeds; spoofing senderId or isSystem fails; update/delete fail
  const lobbyMsgRef = doc(alice, 'lobbyMessages', 'msg_1');
  await assertSucceeds(setDoc(lobbyMsgRef, {
    channel: 'lobby', senderId: 'alice', senderName: '하늘조각', senderAvatar: 'cat',
    text: '안녕하세요', isSystem: false, createdAt: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(bob, 'lobbyMessages', 'msg_spoof'), {
    channel: 'lobby', senderId: 'alice', senderName: '사칭', senderAvatar: 'cat',
    text: 'spoof', isSystem: false, createdAt: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(bob, 'lobbyMessages', 'msg_sys'), {
    channel: 'lobby', senderId: 'bob', senderName: '안내', senderAvatar: 'cat',
    text: 'sys', isSystem: true, createdAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(lobbyMsgRef, { text: 'edited' }));
  await assertFails(deleteDoc(lobbyMsgRef));

  // Shared room creation & anti-griefing
  const aliceSeat = { id: 'alice', nickname: '하늘조각', avatar: 'cat', isBot: false, isHost: true, isReady: true };
  const bobSeat = { id: 'bob', nickname: '바다조각', avatar: 'dog', isBot: false, isHost: false, isReady: false };
  const botSeat = { id: 'bot-1', nickname: '봇1', avatar: 'fox', isBot: true, isHost: false, isReady: true };
  const roomRefAlice = doc(alice, 'rooms', 'room_mp1');
  const roomRefBob = doc(bob, 'rooms', 'room_mp1');
  const roomRefCharlie = doc(charlie, 'rooms', 'room_mp1');

  await assertSucceeds(setDoc(roomRefAlice, {
    roomId: 'room_mp1', code: '201', title: '친구 요트 방', game: 'yacht', maxPlayers: 3,
    status: 'waiting', hostId: 'alice', botSpeed: 'normal', allowSpectators: true,
    isPrivate: false, passwordHash: null, seats: [aliceSeat], participantIds: ['alice'],
    spectators: [], spectatorIds: [], activeMatchId: null, isPublic: true,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));

  const inviteRef = doc(alice, 'roomInvites', 'bob', 'inbox', 'room_mp1_alice');
  const invite = {
    roomId: 'room_mp1', roomTitle: '친구 요트 방', senderId: 'alice', senderName: '하늘조각',
    createdAt: serverTimestamp(),
  };
  await assertSucceeds(setDoc(doc(bob, 'onlinePresence', 'bob'), { seenAt: serverTimestamp() }));
  await assertFails(setDoc(doc(alice, 'onlinePresence', 'bob'), { seenAt: serverTimestamp() }));
  await assertFails(setDoc(inviteRef, invite));
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const seed = context.firestore();
    await setDoc(doc(seed, 'friendships', 'alice_bob'), { users: ['alice', 'bob'], status: 'accepted' });
    await updateDoc(doc(seed, 'onlinePresence', 'bob'), { seenAt: new Date(Date.now() - 120_000) });
  });
  await assertFails(setDoc(inviteRef, invite));
  await assertSucceeds(setDoc(doc(bob, 'onlinePresence', 'bob'), { seenAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(alice, 'onlinePresence', 'bob')));
  await assertFails(getDoc(doc(charlie, 'onlinePresence', 'bob')));
  await assertSucceeds(setDoc(inviteRef, invite));
  await assertFails(getDoc(inviteRef));
  await assertSucceeds(getDocs(collection(bob, 'roomInvites', 'bob', 'inbox')));
  await assertSucceeds(deleteDoc(doc(bob, 'roomInvites', 'bob', 'inbox', 'room_mp1_alice')));

  // Non-member cannot read or write room messages
  await assertFails(getDocs(query(collection(charlie, 'rooms', 'room_mp1', 'messages'), limit(60))));
  await assertFails(setDoc(doc(charlie, 'rooms', 'room_mp1', 'messages', 'm_out'), {
    senderId: 'charlie', senderName: '외부인', senderAvatar: 'bear', text: 'hi', isSystem: false, createdAt: serverTimestamp(),
  }));

  // Bob joins room atomically (self-only)
  await assertSucceeds(updateDoc(roomRefBob, {
    seats: [aliceSeat, bobSeat], participantIds: ['alice', 'bob'], updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(roomRefAlice, { 'lastSeen.alice': serverTimestamp() }));
  await assertSucceeds(updateDoc(roomRefBob, { 'lastSeen.bob': serverTimestamp() }));
  await assertFails(updateDoc(roomRefBob, { 'lastSeen.alice': serverTimestamp() }));
  await assertFails(updateDoc(roomRefCharlie, { 'lastSeen.charlie': serverTimestamp() }));
  // Bob cannot kick Alice, hijack hostId, add a bot, or delete the room
  await assertFails(updateDoc(roomRefBob, {
    seats: [bobSeat], participantIds: ['bob'], updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(roomRefBob, {
    hostId: 'bob', updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(roomRefBob, {
    seats: [aliceSeat, bobSeat, botSeat], updatedAt: serverTimestamp(),
  }));
  await assertFails(deleteDoc(roomRefBob));
  // Host Alice cannot delete room while Bob is still in it
  await assertFails(deleteDoc(roomRefAlice));

  // Member room chat succeeds; sender spoofing fails
  const chat = {
    senderId: 'bob', senderName: '바다조각', senderAvatar: 'dog', text: '비속어 테스트: 시.발',
    isSystem: false, createdAt: serverTimestamp(),
  };
  await assertFails(setDoc(doc(bob, 'rooms', 'room_mp1', 'messages', 'rm_profanity'), chat));
  await assertFails(setDoc(doc(bob, 'lobbyMessages', 'lobby_profanity'), { ...chat, channel: 'lobby', text: 'FUCK!' }));
  await assertSucceeds(setDoc(doc(bob, 'lobbyMessages', 'lobby_clean'), { ...chat, channel: 'lobby', text: '시발점 안내와 ** 표기' }));
  await assertSucceeds(setDoc(doc(bob, 'rooms', 'room_mp1', 'messages', 'rm_1'), {
    senderId: 'bob', senderName: '바다조각', senderAvatar: 'dog', text: '반가워요', isSystem: false, createdAt: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(bob, 'rooms', 'room_mp1', 'messages', 'rm_spoof'), {
    senderId: 'alice', senderName: '하늘조각', senderAvatar: 'cat', text: 'spoof', isSystem: false, createdAt: serverTimestamp(),
  }));
  await assertSucceeds(getDocs(query(collection(alice, 'rooms', 'room_mp1', 'messages'), limit(60))));

  // Bob cannot start match (only host can)
  const mpSeats = [aliceSeat, { ...bobSeat, isReady: true }];
  const mpInitialState = createInitialGameState('yacht', 2);
  const mpMatchPayload = {
    matchId: 'mp-1', ownerId: 'alice', roomCode: '201', roomTitle: '친구 요트 방',
    game: 'yacht', maxPlayers: 3, status: 'playing', endReason: null,
    controllerId: 'tab-a', botSpeed: 'normal', revision: 0, seats: mpSeats,
    gameState: mpInitialState, cancelProposal: null, cancelAttempts: 0,
    roomId: 'room_mp1', participantIds: ['alice', 'bob'],
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  await assertFails(updateDoc(roomRefBob, { status: 'playing', activeMatchId: 'mp-1', updatedAt: serverTimestamp() }));

  // Alice starts multiplayer match linked to room_mp1
  await assertSucceeds(updateDoc(roomRefBob, { seats: mpSeats, updatedAt: serverTimestamp() }));
  const mpStart = writeBatch(alice);
  mpStart.set(doc(alice, 'matches', 'mp-1'), mpMatchPayload);
  mpStart.update(aliceRef, { activeMatchId: 'mp-1', updatedAt: serverTimestamp() });
  mpStart.update(roomRefAlice, { status: 'playing', activeMatchId: 'mp-1', updatedAt: serverTimestamp() });
  await assertSucceeds(mpStart.commit());

  // A lobby visitor can remove idle rooms without accessing or modifying games.
  const idle = new Date(Date.now() - 121 * 60_000);
  const recent = new Date(Date.now() - 119 * 60_000);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const seed = context.firestore();
    const waiting = {
      status: 'waiting', isPublic: true, participantIds: ['alice'], spectatorIds: [],
      hostId: 'alice', activeMatchId: null, updatedAt: idle,
    };
    await setDoc(doc(seed, 'rooms', 'idle-waiting'), waiting);
    await setDoc(doc(seed, 'rooms', 'recent-waiting'), { ...waiting, updatedAt: recent });
    await setDoc(doc(seed, 'rooms', 'unlisted-waiting'), { ...waiting, isPublic: false });
    await setDoc(doc(seed, 'rooms', 'idle-playing'), { ...waiting, status: 'playing', activeMatchId: 'idle-match' });
    await setDoc(doc(seed, 'matches', 'idle-match'), {
      ...mpMatchPayload, matchId: 'idle-match', roomId: 'idle-playing', updatedAt: idle,
    });
    await updateDoc(doc(seed, 'rooms', 'room_mp1'), { updatedAt: idle });
  });
  await assertFails(deleteDoc(doc(anon, 'rooms', 'idle-waiting')));
  await assertFails(deleteDoc(doc(charlie, 'rooms', 'recent-waiting')));
  await assertFails(deleteDoc(doc(charlie, 'rooms', 'unlisted-waiting')));
  await assertFails(deleteDoc(roomRefCharlie));
  await assertFails(getDoc(doc(charlie, 'matches', 'idle-match')));
  await assertFails(deleteDoc(doc(charlie, 'matches', 'idle-match')));
  await assertSucceeds(deleteDoc(doc(charlie, 'rooms', 'idle-waiting')));
  await assertSucceeds(deleteDoc(doc(charlie, 'rooms', 'idle-playing')));
  const preservedMatch = await assertSucceeds(getDoc(doc(alice, 'matches', 'idle-match')));
  if (!preservedMatch.exists()) throw new Error('Idle room cleanup removed the saved match');

  // Bob binds activeMatchId; outsider Charlie cannot read match until joining as spectator
  await assertSucceeds(updateDoc(bobRef, { activeMatchId: 'mp-1', updatedAt: serverTimestamp() }));
  await assertFails(getDoc(doc(charlie, 'matches', 'mp-1')));
  await assertSucceeds(updateDoc(roomRefCharlie, {
    spectators: [{ id: 'charlie', nickname: '관전자', avatar: 'bear' }],
    spectatorIds: ['charlie'],
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(getDoc(doc(charlie, 'matches', 'mp-1')));

  // Turn gating: turnIndex is 0 (Alice), so Bob cannot write gameState yet
  const mpRefAlice = doc(alice, 'matches', 'mp-1');
  const mpRefBob = doc(bob, 'matches', 'mp-1');
  await assertFails(updateDoc(mpRefBob, {
    gameState: { ...mpInitialState, rollsLeft: 2 }, revision: 1, updatedAt: serverTimestamp(),
  }));
  // Alice hands turn to Bob (turnIndex: 1)
  const bobTurnState = { ...mpInitialState, turnIndex: 1, rollsLeft: 3 };
  await assertSucceeds(updateDoc(mpRefAlice, {
    gameState: bobTurnState, revision: 1, updatedAt: serverTimestamp(),
  }));
  // Now Bob can update gameState on his turn, but still cannot claim controllerId
  await assertFails(updateDoc(mpRefBob, { controllerId: 'tab-b', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(mpRefBob, {
    gameState: { ...bobTurnState, rollsLeft: 2 }, revision: 2, updatedAt: serverTimestamp(),
  }));

  // Cancel proposal: Alice proposes; Bob cannot withdraw or tamper Alice's vote, only cast own vote
  const mpProposal = { proposedBy: 'alice', reason: '잠시만', votes: { alice: 'accept', bob: 'pending' }, status: 'pending', rejectedBy: null };
  const proposeBatch = writeBatch(alice);
  const aliceQuota = (await getDoc(aliceRef)).data()!.cancelQuota;
  proposeBatch.update(aliceRef, { cancelQuota: { startedAt: aliceQuota.startedAt, used: aliceQuota.used + 1 }, updatedAt: serverTimestamp() });
  proposeBatch.update(mpRefAlice, { cancelProposal: mpProposal, cancelAttempts: 1, updatedAt: serverTimestamp() });
  await assertSucceeds(proposeBatch.commit());
  await assertFails(updateDoc(mpRefBob, { cancelProposal: null, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(mpRefBob, {
    cancelProposal: { ...mpProposal, votes: { alice: 'reject', bob: 'accept' } }, updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(mpRefBob, {
    cancelProposal: { ...mpProposal, votes: { alice: 'accept', bob: 'reject' }, status: 'rejected', rejectedBy: '바다조각' },
    updatedAt: serverTimestamp(),
  }));

  // Anti-frame forfeit: Bob cannot forfeit omitting forfeitedBy or naming Alice
  const badForfeit = writeBatch(bob);
  badForfeit.update(mpRefBob, { status: 'forfeited', endReason: 'forfeit', updatedAt: serverTimestamp() });
  badForfeit.update(bobRef, { activeMatchId: null, updatedAt: serverTimestamp() });
  await assertFails(badForfeit.commit());

  const frameForfeit = writeBatch(bob);
  frameForfeit.update(mpRefBob, { status: 'forfeited', endReason: 'forfeit', forfeitedBy: 'alice', updatedAt: serverTimestamp() });
  frameForfeit.update(bobRef, { activeMatchId: null, updatedAt: serverTimestamp() });
  await assertFails(frameForfeit.commit());

  // Alice concludes match with finished (summary) and resets room to waiting
  const summaryState = { ...bobTurnState, phase: 'summary' };
  const mpEnd = writeBatch(alice);
  mpEnd.update(mpRefAlice, {
    status: 'finished', endReason: 'completed', gameState: summaryState, revision: 3, updatedAt: serverTimestamp(),
  });
  mpEnd.update(roomRefAlice, {
    status: 'waiting', activeMatchId: null, seats: [aliceSeat, bobSeat], updatedAt: serverTimestamp(),
  });
  mpEnd.update(aliceRef, { activeMatchId: null, updatedAt: serverTimestamp() });
  mpEnd.set(doc(alice, 'users', 'alice', 'history', 'mp-1'), {
    ownerId: 'alice', matchId: 'mp-1', game: 'yacht', result: 'lose',
    summary: '요트 패배', detail: '2인 경기', playedAtLabel: '방금', createdAt: serverTimestamp(),
  });
  await assertSucceeds(mpEnd.commit());

  // Bob independently settles after match ended and claims +10 win bonus once
  const bobStatsBefore = (await getDoc(bobRef)).data()!.stats;
  const bobWalletBefore = (await getDoc(wallet)).data()!;
  const bobSettle = writeBatch(bob);
  bobSettle.update(bobRef, {
    activeMatchId: null,
    stats: { ...bobStatsBefore, yacht: { ...bobStatsBefore.yacht, games: bobStatsBefore.yacht.games + 1, wins: bobStatsBefore.yacht.wins + 1 } },
    updatedAt: serverTimestamp(),
  });
  bobSettle.set(doc(bob, 'users', 'bob', 'history', 'mp-1'), {
    ownerId: 'bob', matchId: 'mp-1', game: 'yacht', result: 'win',
    summary: '요트 승리', detail: '2인 경기', playedAtLabel: '방금', createdAt: serverTimestamp(),
  });
  bobSettle.set(wallet, {
    balance: bobWalletBefore.balance + 10,
    owned: bobWalletBefore.owned,
    entry: { kind: 'win', matchId: 'mp-1', recordId: 'mp-1' },
  });
  await assertSucceeds(bobSettle.commit());

  // Deleting history cannot replay the +10 win bonus
  await assertSucceeds(deleteDoc(doc(bob, 'users', 'bob', 'history', 'mp-1')));
  const replayBatch = writeBatch(bob);
  replayBatch.set(doc(bob, 'users', 'bob', 'history', 'mp-1'), {
    ownerId: 'bob', matchId: 'mp-1', game: 'yacht', result: 'win',
    summary: '요트 승리', detail: '2인 경기', playedAtLabel: '방금', createdAt: serverTimestamp(),
  });
  replayBatch.set(wallet, {
    balance: bobWalletBefore.balance + 20,
    owned: bobWalletBefore.owned,
    entry: { kind: 'win', matchId: 'mp-1', recordId: 'mp-1' },
  });
  await assertFails(replayBatch.commit());

  // The host must transfer the room before its remaining human can delete it.
  await assertSucceeds(updateDoc(roomRefCharlie, {
    hostId: 'alice', seats: [aliceSeat, bobSeat], participantIds: ['alice', 'bob'],
    spectators: [], spectatorIds: [], updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(roomRefBob, { botSpeed: 'slow', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(roomRefAlice, { botSpeed: 'slow', updatedAt: serverTimestamp() }));
  const promotedBob = { ...bobSeat, isHost: true, isReady: true };
  await assertSucceeds(updateDoc(roomRefAlice, {
    hostId: 'bob', seats: [promotedBob], participantIds: ['bob'], updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(roomRefAlice, { botSpeed: 'fast', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(roomRefBob, {
    seats: [promotedBob, botSeat], updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(roomRefBob, { botSpeed: 'fast', updatedAt: serverTimestamp() }));
  await assertSucceeds(deleteDoc(roomRefBob));

  // Cleanup can remove dummy rows while keeping real accounts and legacy aliases.
  const admin = testEnv.authenticatedContext('admin', { email: 'yangdk02@gmail.com', email_verified: true }).firestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const seed = context.firestore();
    const ranking = { nickname: '하늘조각', avatar: 'cat', stats: validStats, isPublic: true, updatedAt: serverTimestamp() };
    await setDoc(doc(seed, 'leaderboard', 'fixture-dummy'), { ...ranking, uid: 'fixture-dummy' });
    await setDoc(doc(seed, 'leaderboard', 'fixture-alias'), { ...ranking, uid: 'bob' });
  });
  await assertFails(getDoc(doc(admin, 'users', 'alice')));
  await assertSucceeds(getDoc(doc(admin, 'users', 'fixture-dummy')));
  await assertFails(deleteDoc(doc(admin, 'leaderboard', 'alice')));
  await assertFails(deleteDoc(doc(admin, 'leaderboard', 'fixture-alias')));
  await assertFails(deleteDoc(doc(bob, 'leaderboard', 'fixture-dummy')));
  await assertSucceeds(deleteDoc(doc(admin, 'leaderboard', 'fixture-dummy')));

  const yutMatchId = 'yut-turns';
  const yutState = createYutState(2);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'matches', yutMatchId), {
      ...makeMatch(yutMatchId, 'alice'), game: 'yut', maxPlayers: 2,
      seats: [aliceSeat, bobSeat], participantIds: ['alice', 'bob'], gameState: yutState,
    });
  });
  const afterThrow = throwYut(yutState, 2, 2);
  const throwUpdate = { gameState: afterThrow, revision: 1, updatedAt: serverTimestamp() };
  const yutAlice = doc(alice, 'matches', yutMatchId);
  const yutBob = doc(bob, 'matches', yutMatchId);
  await assertFails(updateDoc(yutBob, throwUpdate));
  await assertSucceeds(updateDoc(yutAlice, throwUpdate));
  await assertFails(updateDoc(yutAlice, { ...throwUpdate, gameState: moveYut(afterThrow, 2, 0, 0) }));
  const afterMove = moveYut(afterThrow, 2, 0, 0);
  await assertSucceeds(updateDoc(yutAlice, { gameState: afterMove, revision: 2, updatedAt: serverTimestamp() }));
  const nextThrow = { gameState: throwYut(afterMove, 2, 1), revision: 3, updatedAt: serverTimestamp() };
  await assertFails(updateDoc(yutAlice, nextThrow));
  await assertSucceeds(updateDoc(yutBob, nextThrow));

  const yutFourId = 'yut-four';
  const yutFour = {
    ...createYutState(4), remainingThrows: 0, pendingMoves: [1] as const,
    pieces: Array.from({ length: 16 }, (_, i) => {
      const node = [1, 2, 7, 12][Math.floor(i / 4)];
      return { node, prevNode: node - 1, trail: [node - 1, node] };
    }),
  };
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'matches', yutFourId), {
      ...makeMatch(yutFourId, 'alice'), game: 'yut', maxPlayers: 4,
      seats: [aliceSeat, bobSeat, botSeat, { ...botSeat, id: 'bot-4' }],
      participantIds: ['alice', 'bob'], gameState: yutFour,
    });
  });
  const afterCapture = moveYut({ ...yutFour, pendingMoves: [...yutFour.pendingMoves] }, 4, 0, 0);
  await assertSucceeds(updateDoc(doc(alice, 'matches', yutFourId), {
    gameState: afterCapture, revision: 1, updatedAt: serverTimestamp(),
  }));

  const eggId = 'egg-private-hand';
  const eggMatch = (client: typeof alice) => doc(client, 'matches', eggId);
  const eggHand = (client: typeof alice, uid: string) => doc(client, 'matches', eggId, 'eggHands', uid);
  const eggRequest = (client: typeof alice, uid: string) => doc(client, 'matches', eggId, 'eggRequests', uid);
  const egg = { ...initialEggState(), phase: 'playing', turnIndex: 1, counts: [27, 27, 27, 27] };
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const store = context.firestore();
    await setDoc(eggMatch(store), {
      ...makeMatch(eggId, 'alice'), game: 'eggboom', maxPlayers: 4, revision: 1,
      seats: [aliceSeat, bobSeat, botSeat, { ...botSeat, id: 'egg-bot-4' }],
      roomId: 'egg-spectator-room', participantIds: ['alice', 'bob'], gameState: egg,
    });
    await setDoc(doc(store, 'rooms', 'egg-spectator-room'), { spectatorIds: ['charlie'] });
    await setDoc(eggHand(store, 'alice'), { cards: [0], offer: null, round: 1, revision: 1 });
    await setDoc(eggHand(store, 'bob'), { cards: [1], offer: null, round: 1, revision: 1 });
  });
  await assertSucceeds(getDoc(eggHand(bob, 'bob')));
  await assertSucceeds(getDoc(eggHand(alice, 'bob')));
  await assertFails(getDoc(eggHand(bob, 'alice')));
  await assertSucceeds(getDoc(eggMatch(charlie)));
  await assertFails(getDoc(eggHand(charlie, 'alice')));
  await assertFails(getDocs(collection(bob, 'matches', eggId, 'eggHands')));
  await assertFails(updateDoc(eggHand(bob, 'bob'), { cards: [2] }));
  await assertFails(updateDoc(eggMatch(bob), { revision: 2, gameState: { ...egg, level: 14 }, updatedAt: serverTimestamp() }));
  const eggPlay = { action: { type: 'play', cards: [1] }, revision: 1, createdAt: serverTimestamp() };
  await assertFails(setDoc(eggRequest(alice, 'alice'), eggPlay));
  await assertFails(setDoc(eggRequest(bob, 'bob'), { ...eggPlay, revision: 0 }));
  await assertSucceeds(setDoc(eggRequest(bob, 'bob'), eggPlay));
  await assertFails(setDoc(eggRequest(bob, 'bob'), eggPlay));
  await assertSucceeds(deleteDoc(eggRequest(alice, 'bob')));

  await testEnv.cleanup();
}
