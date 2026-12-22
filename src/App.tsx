import { OverflowText } from './components/OverflowText';
import { GameNamedText } from './components/GameName';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { BotSpeedSelect } from './components/BotSpeedSelect';
import { ChatSidebar } from './components/ChatSidebar';
import { DaifugoGame } from './components/games/DaifugoGame';
import { DoudizhuGame } from './components/games/DoudizhuGame';
import { OneCardGame } from './components/games/OneCardGame';
import { YutGame } from './components/games/YutGame';
import { EggBoomGame } from './components/games/EggBoomGame';
import type { EggAction, EggState } from './engines/eggBoom';
import { useEggHost } from './hooks/useEggHost';
import { applyEggAction, queueEggAction } from './services/eggBoomService';
import { BlindAuctionGame } from './components/games/BlindAuctionGame';
import type { BlindAction, BlindState } from './engines/blindauction';
import { useBlindAuctionHost } from './hooks/useBlindAuctionHost';
import { applyBlindAction, queueBlindAction } from './services/blindauctionService';
import type { YutAction, YutState } from './engines/yut';
import { submitYutAction } from './services/yutService';
import { prepareChatText } from './utils/chatFilter';
import { YachtGame } from './components/games/YachtGame';
import { LeaderboardView } from './components/LeaderboardView';
import { LobbyView } from './components/LobbyView';
import { MatchResultPopup, type MatchResult } from './components/MatchResultPopup';
import {
  CreateRoomModal,
  GameExitModal,
  LeaveGameModal,
  PasswordModal,
  ProfileModal,
  RulesModal,
  DoudizhuRoundsModal,
  SettingsModal,
  UserInspectModal,
} from './components/Modals';
import {
  GameIcon,
  MonaEmoji,
  PixelAvatar,
  PixelCloud,
  PixelIcon,
  PixelLogo,
  PixelSparkle,
} from './components/PixelArt';
import { WaitingRoomView } from './components/WaitingRoomView';
import {
  createBotSeat,
  DEFAULT_SETTINGS,
  EMPTY_STATS,
  nowTimeLabel,
} from './data/seed';
import { auth, db, googleProvider, handleFirestoreError, isQuotaError, OperationType } from './firebase';
import {
  AVATAR_ITEM_PRICE, AvatarItemId, AvatarStyle, AvatarWallet, EMPTY_AVATAR_WALLET, readAvatarWallet, sanitizeAvatarStyle,
} from './types/avatar';
import {
  bindGuestActiveMatch,
  claimMatchControl,
  CancelProposalLimitError,
  MatchControlLostError,
  concludeMatchTransaction,
  loadUserAccount,
  fetchLeaderboard,
  fetchUserHistory,
  purchaseAvatarItem,
  resetUserStatsAndHistory,
  sanitizeAvatar,
  sanitizeBio,
  sanitizeNickname,
  sanitizeSettings,
  sanitizeStats,
  saveMatchState,
  settleParticipantMatchTransaction,
  startMatchTransaction,
  updateCancelProposal,
  updateMatchBotSpeed,
  updateUserProfile,
  updateUserSettings,
} from './services/matchService';
import {
  acceptFriendRequest,
  getFriendshipId,
  removeOrDeclineFriendship,
  sendFriendRequest,
  subscribeFriendships,
} from './services/friendService';
import {
  addBotToRoom,
  createRoom,
  fetchRoomOnce,
  joinRoom,
  leaveRoom,
  parseInviteRoomIdFromUrl,
  removeBotFromRoom,
  sendLobbyMessage,
  sendRoomMessage,
  subscribeLobbyMessages,
  subscribeRoom,
  subscribeRoomMessages,
  subscribeRooms,
  syncProfileInRoom,
  toggleReadyInRoom,
  toggleSpectatorInRoom,
  updateRoomBotSpeed,
} from './services/roomService';
import { trackRoomPresence } from './services/roomPresence';
import {
  clearOnlinePresence, dismissRoomInvitation, INVITATION_WINDOW_MS, ONLINE_WINDOW_MS,
  sendRoomInvitation, subscribeFriendPresence, subscribeRoomInvitations, trackOnlinePresence,
  type RoomInvitation,
} from './services/roomInvitationService';
import { InviteFriendsModal, RoomInvitationPopups } from './components/RoomInvitations';
import {
  AvatarId,
  BotSpeed,
  ChatMessage,
  FriendshipItem,
  GAME_META,
  GameRoom,
  GameType,
  LeaderboardEntry,
  MainTab,
  MatchRecord,
  OnlineUser,
  PlayerStats,
  RoomSeat,
  UserProfile,
  UserSettings,
  YachtResultPayload,
} from './types/game';
import {
  CancelProposal,
  CancelVote,
  describeMatchProgress,
  computeParticipantOutcome,
  hydrateSeats,
  isMatchParticipant,
  isMultiplayerMatch,
  isSoloOrBotOnlyMatch,
  CANCEL_WINDOW_MS,
  remainingCancelProposals,
  MatchDoc,
  MatchStartOptions,
  SerializedDaifugoState,
  SerializedDoudizhuState,
  SerializedGameState,
  SerializedOneCardState,
  SerializedYachtState,
  UserAccountDoc,
} from './types/match';
import { sound } from './utils/sound';

interface MatchLaunchParams {
  roomId?: string;
  roomCode: string;
  roomTitle: string;
  game: GameType;
  maxPlayers: number;
  seats: RoomSeat[];
  botSpeed?: BotSpeed;
  requireAllReady?: boolean;
  options?: MatchStartOptions;
}

function createTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const PENDING_INVITE_STORAGE_KEY = 'jogak_pending_invite_room';

function readInitialInviteRoomId(): string | null {
  const fromUrl = parseInviteRoomIdFromUrl();
  try {
    if (fromUrl) {
      window.sessionStorage.setItem(PENDING_INVITE_STORAGE_KEY, fromUrl);
      return fromUrl;
    }
    const saved = window.sessionStorage.getItem(PENDING_INVITE_STORAGE_KEY);
    return saved && /^[a-zA-Z0-9_-]{1,128}$/.test(saved) ? saved : null;
  } catch {
    return fromUrl;
  }
}

const GUEST_PROFILE: UserProfile = {
  id: 'guest',
  nickname: '하늘조각',
  avatar: 'cat',
  bio: '',
  stats: EMPTY_STATS,
};

export default function App() {
  const tabIdRef = useRef<string>(createTabId());

  // Firebase Auth & Account state
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [accountReady, setAccountReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  // Account-backed profile, settings, history, leaderboard
  const [profile, setProfile] = useState<UserProfile>(GUEST_PROFILE);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<MatchRecord[]>([]);
  const [remoteLeaderboard, setRemoteLeaderboard] = useState<LeaderboardEntry[]>([]);

  // Active persisted match (single-game lock per account)
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchDoc | null>(null);
  const [viewedMatchId, setViewedMatchId] = useState<string | null>(null);
  const [peekedMatchId, setPeekedMatchId] = useState<string | null>(null);
  const viewingActiveMatch = viewedMatchId !== null && viewedMatchId === activeMatchId;
  const [completedView, setCompletedView] = useState<{ match: MatchDoc; seats: RoomSeat[] } | null>(null);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [remoteSyncState, setRemoteSyncState] = useState<SerializedGameState | null>(null);
  const [remoteSyncKey, setRemoteSyncKey] = useState(0);
  const [awaitingSharedMove, setAwaitingSharedMove] = useState<{ matchId: string; revision: number } | null>(null);
  const [roomChatSubscriptionKey, setRoomChatSubscriptionKey] = useState(0);
  const [dismissedRejectFor, setDismissedRejectFor] = useState<number>(-1);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [cancelQuota, setCancelQuota] = useState<UserAccountDoc['cancelQuota']>();
  const [quotaClock, setQuotaClock] = useState(Date.now);
  const [exitBusy, setExitBusy] = useState(false);
  const [startingMatch, setStartingMatch] = useState(false);
  const [doudizhuStart, setDoudizhuStart] = useState<MatchLaunchParams | null>(null);

  // Real-time Firestore rooms, chat, and invite deep-link state
  const [rooms, setRooms] = useState<GameRoom[]>([]);
  const [activeRoomDoc, setActiveRoomDoc] = useState<GameRoom | null>(null);
  const [lobbyMessages, setLobbyMessages] = useState<ChatMessage[]>([]);
  const [roomMessages, setRoomMessages] = useState<ChatMessage[]>([]);
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>([]);
  const [spectatedMatch, setSpectatedMatch] = useState<MatchDoc | null>(null);
  const [spectatedSyncKey, setSpectatedSyncKey] = useState(0);
  const [pendingInviteRoomId, setPendingInviteRoomId] = useState<string | null>(readInitialInviteRoomId);
  const [activeTab, setActiveTab] = useState<MainTab>('lobby');
  const [selectedGame, setSelectedGame] = useState<GameType | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);

  // OS window state
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // Modals
  const [createRoomGame, setCreateRoomGame] = useState<GameType | null | undefined>(undefined);
  const [passwordTarget, setPasswordTarget] = useState<{ room: GameRoom; asSpectator: boolean } | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSetupRequired, setProfileSetupRequired] = useState(false);
  const [avatarWallet, setAvatarWallet] = useState(EMPTY_AVATAR_WALLET);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rulesGame, setRulesGame] = useState<GameType | null>(null);
  const [friendships, setFriendships] = useState<FriendshipItem[]>([]);
  const [friendBusyId, setFriendBusyId] = useState<string | null>(null);
  const [invitePickerOpen, setInvitePickerOpen] = useState(false);
  const [friendPresence, setFriendPresence] = useState<Record<string, number>>({});
  const [incomingInvitations, setIncomingInvitations] = useState<RoomInvitation[]>([]);
  const [invitationClock, setInvitationClock] = useState(Date.now);
  const [invitationBusy, setInvitationBusy] = useState(false);
  const [invitationNotice, setInvitationNotice] = useState<string | null>(null);
  const [inspectedUser, setInspectedUser] = useState<{
    id?: string;
    nickname: string;
    avatar: AvatarId;
    avatarStyle?: AvatarStyle;
    stats: PlayerStats;
    isMe?: boolean;
  } | null>(null);

  // Toast & internal refs
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const settingsRef = useRef(DEFAULT_SETTINGS);
  const savedSettingsRef = useRef(DEFAULT_SETTINGS);
  const pendingSettingsRef = useRef<UserSettings | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ matchId: string; state: SerializedGameState } | null>(null);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);
  const activeMatchRef = useRef<MatchDoc | null>(null);
  const activeMatchIdRef = useRef<string | null>(null);
  const viewedMatchIdRef = useRef<string | null>(null);
  const completedViewRef = useRef<{ match: MatchDoc; seats: RoomSeat[] } | null>(null);
  const announcedMatchIdRef = useRef<string | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const sharedChatRoomIdRef = useRef<string | null>(null);
  const stopRoomChatRef = useRef<{ roomId: string; unsubscribe: () => void } | null>(null);
  const profileRef = useRef<UserProfile>(profile);
  const claimedMatchRef = useRef<string | null>(null);
  const localRevisionRef = useRef<number>(0);
  const pendingAckRevRef = useRef<number>(-1);
  const concludingMatchIdRef = useRef<string | null>(null);
  const settledMatchIdsRef = useRef<Set<string>>(new Set());
  const settlingMatchIdsRef = useRef<Set<string>>(new Set());
  const localStatCountsRef = useRef<{ matchId: string | null; revolutions: number; bombs: number; oneCardCalls: number }>({
    matchId: null,
    revolutions: 0,
    bombs: 0,
    oneCardCalls: 0,
  });
  const lastAutoJoinedMatchRef = useRef<string | null>(null);
  const joiningInviteRef = useRef<boolean>(false);
  const receivedInitialAccountRef = useRef(false);
  const startingMatchRef = useRef<boolean>(false);

  activeMatchRef.current = activeMatch;
  activeMatchIdRef.current = activeMatchId;
  viewedMatchIdRef.current = viewedMatchId;
  completedViewRef.current = completedView;
  activeRoomIdRef.current = activeRoomId;
  profileRef.current = profile;

  const announceMatchResult = useCallback((matchId: string, result: MatchRecord['result']) => {
    if (result !== 'win' && result !== 'lose') return;
    if (announcedMatchIdRef.current === matchId) return;
    announcedMatchIdRef.current = matchId;
    setMatchResult(result);
    sound.playMatchResult(result);
  }, []);

  const dismissMatchResult = useCallback(() => setMatchResult(null), []);

  const showToast = useCallback((text: string, durationMs = 2600) => {
    setToast(text);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), durationMs);
  }, []);

  const surfaceAsyncError = useCallback(
    (err: unknown) => {
      if (isQuotaError(err)) {
        showToast('오늘의 데이터베이스 사용량 한도에 도달했습니다.');
      }
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    },
    [showToast]
  );

  const showMatchActionError = useCallback((error: unknown, message: string) => {
    if (error instanceof MatchControlLostError) {
      showToast('다른 창에서 게임을 이어받았거나 경기가 종료되었습니다.');
    } else if (isQuotaError(error)) {
      showToast('오늘의 데이터베이스 사용량 한도에 도달했습니다.');
    } else {
      showToast(message);
    }
  }, [showToast]);

  const handleRealtimeSubError = useCallback(
    (err: unknown, fallbackMsg: string) => {
      if (isQuotaError(err)) {
        showToast('오늘의 데이터베이스 사용량 한도에 도달했습니다.');
      } else {
        console.error(fallbackMsg, err);
        showToast(fallbackMsg);
      }
    },
    [showToast]
  );

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // 1. Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        pendingSaveRef.current = null;
        claimedMatchRef.current = null;
        concludingMatchIdRef.current = null;
        receivedInitialAccountRef.current = false;
        localRevisionRef.current = 0;
        pendingAckRevRef.current = -1;
        settledMatchIdsRef.current.clear();
        settlingMatchIdsRef.current.clear();
        localStatCountsRef.current = { matchId: null, revolutions: 0, bombs: 0, oneCardCalls: 0 };
        lastAutoJoinedMatchRef.current = null;
        joiningInviteRef.current = false;
        setFbUser(null);
        setAccountReady(false);
        setProfile(GUEST_PROFILE);
        setSettings(DEFAULT_SETTINGS);
        settingsRef.current = DEFAULT_SETTINGS;
        savedSettingsRef.current = DEFAULT_SETTINGS;
        pendingSettingsRef.current = null;
        setCancelQuota(undefined);
        setHistory([]);
        setRemoteLeaderboard([]);
        setFriendships([]);
        setFriendBusyId(null);
        setRooms([]);
        setActiveRoomDoc(null);
        setLobbyMessages([]);
        setRoomMessages([]);
        setLocalMessages([]);
        setSpectatedMatch(null);
        setSpectatedSyncKey(0);
        setActiveMatchId(null);
        setActiveMatch(null);
        setViewedMatchId(null);
        setCompletedView(null);
        setActiveRoomId(null);
        setExitModalOpen(false);
        setLeaveModalOpen(false);
        setProfileOpen(false);
        setProfileSetupRequired(false);
        setAuthReady(true);
        return;
      }
      setFbUser(user);
      setAuthError(null);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // 2. Account initialization & live user doc listener
  const uid = fbUser?.uid ?? null;
  const isAdmin = Boolean(
    fbUser?.emailVerified && fbUser.email?.toLowerCase() === 'yangdk02@gmail.com'
  );
  useEffect(() => {
    if (!uid) {
      setAvatarWallet(EMPTY_AVATAR_WALLET);
      return;
    }
    return onSnapshot(
      doc(db, 'users', uid, 'avatarWallet', 'current'),
      (snapshot) => setAvatarWallet(readAvatarWallet(snapshot.data() as AvatarWallet | undefined)),
      () => showToast('아바타 보유 아이템과 포인트를 불러오지 못했습니다.')
    );
  }, [uid, showToast]);

  useEffect(() => {
    if (!authReady || !uid || !fbUser) return;
    let cancelled = false;
    let unsubUser: (() => void) | null = null;

    (async () => {
      try {
        const account = await loadUserAccount(uid);
        if (cancelled) return;
        setProfileSetupRequired(account === null);

        const userPath = `users/${uid}`;
        unsubUser = onSnapshot(
          doc(db, 'users', uid),
          { includeMetadataChanges: true },
          (snap) => {
            if (!snap.exists() || (!receivedInitialAccountRef.current
                && (snap.metadata.hasPendingWrites || (account === null && snap.metadata.fromCache)))) return;
            const data = snap.data() as UserAccountDoc;
            const cleanSettings = sanitizeSettings(data.settings);
            setProfile({
              id: uid,
              nickname: sanitizeNickname(data.nickname),
              avatar: sanitizeAvatar(data.avatar),
              avatarStyle: sanitizeAvatarStyle(data.avatarStyle),
              bio: sanitizeBio(data.bio),
              stats: sanitizeStats(data.stats),
            });
            if (!snap.metadata.hasPendingWrites) {
              savedSettingsRef.current = cleanSettings;
              if (!pendingSettingsRef.current) {
                settingsRef.current = cleanSettings;
                setSettings(cleanSettings);
                sound.configure(cleanSettings.sfxEnabled, cleanSettings.sfxVolume);
              }
              setCancelQuota(data.cancelQuota);
              setQuotaClock(Date.now());
            }
            const matchId = data.activeMatchId ?? null;
            setActiveMatchId(matchId);
            if (!receivedInitialAccountRef.current) {
              receivedInitialAccountRef.current = true;
              setViewedMatchId(matchId);
              setProfileSetupRequired(false);
              setAccountReady(true);
              void Promise.all([fetchUserHistory(uid), fetchLeaderboard()]).then(([hist, lb]) => {
                if (cancelled) return;
                setHistory(hist);
                setRemoteLeaderboard(lb);
              }).catch((error) => {
                if (!cancelled) surfaceAsyncError(error);
              });
            }
          },
          (error) => {
            try {
              handleFirestoreError(error, OperationType.GET, userPath);
            } catch (wrapped) {
              surfaceAsyncError(wrapped);
            }
          }
        );
      } catch (err) {
        if (!cancelled) surfaceAsyncError(err);
      }
    })();

    return () => {
      cancelled = true;
      if (unsubUser) unsubUser();
    };
  }, [authReady, uid, fbUser, surfaceAsyncError]);

  const quotaResetAt =
    typeof cancelQuota?.startedAt?.toMillis === 'function'
      ? cancelQuota.startedAt.toMillis()
      : undefined;
  useEffect(() => {
    if (quotaResetAt === undefined) return;
    const delay = quotaResetAt + CANCEL_WINDOW_MS - Date.now();
    if (delay <= 0) return;
    const timer = window.setTimeout(() => setQuotaClock(Date.now()), delay + 50);
    return () => window.clearTimeout(timer);
  }, [quotaResetAt]);
  const cancelProposalsLeft = remainingCancelProposals(cancelQuota, quotaClock);

  // Refresh leaderboard when entering ranking tab
  useEffect(() => {
    if (!accountReady || !uid || activeTab !== 'ranking') return;
    fetchLeaderboard()
      .then(setRemoteLeaderboard)
      .catch((err) => {
        if (isQuotaError(err)) showToast('데이터베이스 사용량 한도에 도달했습니다.');
      });
  }, [accountReady, uid, activeTab, showToast]);

  // 3. Flush pending debounced match state save
  const cancelPendingSave = useCallback(() => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingSaveRef.current = null;
  }, []);

  const flushPendingSave = useCallback(async (): Promise<boolean> => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    while (inFlightSaveRef.current) {
      if (!(await inFlightSaveRef.current)) return false;
    }
    const pending = pendingSaveRef.current;
    pendingSaveRef.current = null;
    if (!uid || !pending || concludingMatchIdRef.current === pending.matchId) return true;
    const current = activeMatchRef.current;
    if (!current || current.matchId !== pending.matchId || current.status !== 'playing') return true;
    const isOwner = current.ownerId === uid;
    if (isOwner && current.controllerId !== tabIdRef.current) return true;
    if (!isOwner && !isMatchParticipant(current, uid)) return true;

    const shared = isMultiplayerMatch(current);
    const expectedRevision = shared ? current.revision : Math.max(localRevisionRef.current, current.revision);
    if (shared) setAwaitingSharedMove({ matchId: pending.matchId, revision: expectedRevision + 1 });
    pendingAckRevRef.current = expectedRevision + 1;
    inFlightSaveRef.current = saveMatchState(pending.matchId, pending.state, expectedRevision, uid, tabIdRef.current)
      .then((revision) => {
        if (activeMatchRef.current?.matchId !== pending.matchId) {
          pendingAckRevRef.current = -1;
          return true;
        }
        if (revision === null) {
          if (shared) setAwaitingSharedMove(null);
          pendingAckRevRef.current = -1;
          cancelPendingSave();
          const latest = activeMatchRef.current;
          if (latest && latest.matchId === pending.matchId) {
            localRevisionRef.current = latest.revision;
            setRemoteSyncState(latest.gameState);
            setRemoteSyncKey((k) => k + 1);
          }
        } else {
          localRevisionRef.current = Math.max(localRevisionRef.current, revision);
          if (pendingAckRevRef.current <= revision) pendingAckRevRef.current = -1;
        }
        return true;
      })
      .catch((error) => {
        if (shared) setAwaitingSharedMove(null);
        pendingAckRevRef.current = -1;
        const latest = activeMatchRef.current;
        const stillAllowed = latest?.ownerId === uid ? latest.controllerId === tabIdRef.current : true;
        if (
          latest?.matchId !== pending.matchId || latest.status !== 'playing' ||
          !stillAllowed || concludingMatchIdRef.current === pending.matchId
        ) return true;
        if (shared) {
          setRemoteSyncState(latest.gameState);
          setRemoteSyncKey((key) => key + 1);
        } else {
          pendingSaveRef.current ??= pending;
        }
        showMatchActionError(error, '게임을 저장하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.');
        return false;
      })
      .finally(() => {
        inFlightSaveRef.current = null;
      });
    return inFlightSaveRef.current;
  }, [uid, cancelPendingSave, showMatchActionError]);

  // Flush on tab hide / warn on unload only if an unsaved move is still pending
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingSave();
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingSaveRef.current || inFlightSaveRef.current) {
        void flushPendingSave();
        e.preventDefault();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [flushPendingSave]);

  // 4. Live active match listener
  useEffect(() => {
    if (!accountReady || !uid || !activeMatchId) {
      cancelPendingSave();
      claimedMatchRef.current = null;
      localRevisionRef.current = 0;
      pendingAckRevRef.current = -1;
      setActiveMatch(null);
      setExitModalOpen(false);
      setLeaveModalOpen(false);
      setRemoteSyncState(null);
      return;
    }

    const matchPath = `matches/${activeMatchId}`;
    const unsub = onSnapshot(
      doc(db, 'matches', activeMatchId),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.metadata.hasPendingWrites) return;
        if (!snap.exists()) {
          setActiveMatch(null);
          return;
        }
        const data = snap.data() as MatchDoc;
        const shared = isMultiplayerMatch(data);
        if (shared && snap.metadata.fromCache) return;
        const previous = activeMatchRef.current;
        activeMatchRef.current = data;
        setActiveMatch(data);
        if (data.roomId && activeRoomIdRef.current !== data.roomId) {
          setActiveRoomId(data.roomId);
        }
        if (data.status !== 'playing') {
          cancelPendingSave();
          pendingAckRevRef.current = -1;
          if (data.status === 'finished') {
            setRemoteSyncState(data.gameState);
            setRemoteSyncKey((k) => k + 1);
            if (previous?.matchId === data.matchId || viewedMatchIdRef.current === data.matchId) {
              setCompletedView({ match: data, seats: hydrateSeats(data.seats, uid) });
            }
            if (
              !snap.metadata.fromCache && data.endReason === 'completed' &&
              previous?.matchId === data.matchId && previous.status === 'playing' &&
              data.seats.some((seat) => !seat.isBot && seat.id === uid)
            ) {
              const { result } = computeParticipantOutcome(data, uid, profileRef.current.stats);
              announceMatchResult(data.matchId, result);
            }
          } else {
            setCompletedView(null);
          }
          setExitModalOpen(false);
          setLeaveModalOpen(false);
          return;
        }

        const isOwner = data.ownerId === uid;
        if (isOwner && claimedMatchRef.current !== activeMatchId) {
          localRevisionRef.current = data.revision;
          setRemoteSyncState(null);
          setDismissedRejectFor(-1);
          return;
        }
        if (!isOwner && claimedMatchRef.current !== activeMatchId) {
          claimedMatchRef.current = activeMatchId;
          localRevisionRef.current = data.revision;
          setDismissedRejectFor(-1);
          if (previous?.matchId === data.matchId) {
            setRemoteSyncState(data.gameState);
            setRemoteSyncKey((k) => k + 1);
          }
          return;
        }

        const controllerChanged = previous?.matchId === data.matchId && previous.controllerId !== data.controllerId;
        if (isOwner && data.controllerId !== tabIdRef.current) {
          cancelPendingSave();
        }
        const ackThreshold = Math.max(localRevisionRef.current, pendingAckRevRef.current);
        // A confirmed shared move can have the same revision as a pending local write.
        const syncRevision = shared ? previous?.revision ?? -1 : ackThreshold;
        if ((isOwner && controllerChanged) || data.revision > syncRevision) {
          setRemoteSyncState(data.gameState);
          setRemoteSyncKey((k) => k + 1);
        }
        localRevisionRef.current = Math.max(localRevisionRef.current, data.revision);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, matchPath);
        } catch (wrapped) {
          surfaceAsyncError(wrapped);
        }
      }
    );

    return unsub;
  }, [accountReady, uid, activeMatchId, cancelPendingSave, surfaceAsyncError, announceMatchResult]);

  // 5. Claim controlling tab outside onSnapshot on initial open/resume (owner only)
  const currentMatchId = activeMatch?.matchId ?? null;
  const currentMatchOwner = activeMatch?.ownerId ?? null;
  const currentMatchStatus = activeMatch?.status ?? null;
  const currentMatchController = activeMatch?.controllerId ?? null;

  useEffect(() => {
    if (!uid || !currentMatchId || currentMatchStatus !== 'playing' || !viewingActiveMatch) return;
    if (claimedMatchRef.current === currentMatchId) return;
    claimedMatchRef.current = currentMatchId;
    if (currentMatchOwner === uid && currentMatchController !== tabIdRef.current) {
      claimMatchControl(currentMatchId, tabIdRef.current).catch((err) => {
        if (activeMatchRef.current?.matchId !== currentMatchId || activeMatchRef.current.status !== 'playing') return;
        showMatchActionError(err, '게임을 이어받지 못했습니다. 다시 시도해 주세요.');
      });
    }
  }, [uid, currentMatchId, currentMatchOwner, currentMatchStatus, currentMatchController, viewingActiveMatch, showMatchActionError]);

  // 5b. Settle own stats/history/activeMatchId when another participant concludes the match (or after refresh)
  useEffect(() => {
    if (!accountReady || !uid || !activeMatch || !activeMatchId) return;
    if (activeMatch.matchId !== activeMatchId || activeMatch.status === 'playing') return;
    const matchId = activeMatch.matchId;
    if (
      concludingMatchIdRef.current === matchId ||
      settledMatchIdsRef.current.has(matchId) ||
      settlingMatchIdsRef.current.has(matchId)
    ) {
      return;
    }
    settlingMatchIdsRef.current.add(matchId);
    const counts =
      localStatCountsRef.current.matchId === matchId
        ? {
            revolutions: localStatCountsRef.current.revolutions,
            bombs: localStatCountsRef.current.bombs,
            oneCardCalls: localStatCountsRef.current.oneCardCalls,
          }
        : undefined;
    const playedAtLabel = `오늘 ${nowTimeLabel()}`;
    void settleParticipantMatchTransaction({
      uid,
      matchId,
      playedAtLabel,
      localCounts: counts,
    })
      .then((res) => {
        settledMatchIdsRef.current.add(matchId);
        if (res.record) {
          const rec = res.record;
          setHistory((prev) => (prev.some((r) => r.id === rec.id) ? prev : [rec, ...prev]));
        }
        if (res.settled && res.outcome) {
          if (activeMatch.endReason !== 'completed' || res.outcome.result === 'draw') {
            sound.play(res.outcome.result === 'draw' ? 'clear' : res.outcome.sound);
          }
          showToast(
            res.avatarPoints
              ? `${res.outcome.toastMsg} 승리 보너스 +${res.avatarPoints}점`
              : res.outcome.toastMsg
          );
          setExitModalOpen(false);
          setLeaveModalOpen(false);
        }
      })
      .catch((err) => {
        handleRealtimeSubError(err, '경기 결과를 정산하지 못했습니다. 새로고침 후 다시 시도해 주세요.');
      })
      .finally(() => {
        settlingMatchIdsRef.current.delete(matchId);
      });
  }, [accountReady, uid, activeMatch, activeMatchId, showToast, handleRealtimeSubError]);

  const isMatchOwner = Boolean(activeMatch && uid && activeMatch.ownerId === uid);
  const isOwnerControlling = Boolean(
    isMatchOwner && activeMatch && activeMatch.controllerId === tabIdRef.current
  );
  const isControlledElsewhere = Boolean(
    activeMatch &&
      isMatchOwner &&
      activeMatch.status === 'playing' &&
      viewingActiveMatch &&
      activeMatch.controllerId !== tabIdRef.current
  );
  const canManageMatch = Boolean(
    activeMatch &&
      uid &&
      isMatchParticipant(activeMatch, uid) &&
      (!isMatchOwner || activeMatch.controllerId === tabIdRef.current)
  );
  const showEggError = useCallback((error: unknown, step?: string) => {
    console.error('Egg Boom error:', step ?? 'unknown', error);
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
    const msg = error instanceof Error ? error.message.slice(0, 80) : String(error ?? '').slice(0, 80);
    const tag = [step, code].filter(Boolean).join(':');
    const detail = tag ? ` [${tag}]${msg ? ` ${msg}` : ''}` : msg ? ` (${msg})` : '';
    if (error instanceof MatchControlLostError || isQuotaError(error)) {
      showMatchActionError(error, '에그 붐 경기 상태를 저장하지 못했습니다.');
    } else {
      showToast(`에그 붐 경기 상태를 저장하지 못했습니다.${detail}`, 5500);
    }
  }, [showMatchActionError, showToast]);
  useEggHost(isOwnerControlling ? activeMatch : null, tabIdRef.current, showEggError);
  const showBlindError = useCallback((error: unknown, step?: string) => {
    console.error('Blind Auction error:', step ?? 'unknown', error);
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
    const msg = error instanceof Error ? error.message.slice(0, 80) : String(error ?? '').slice(0, 80);
    const tag = [step, code].filter(Boolean).join(':');
    const detail = tag ? ` [${tag}]${msg ? ` ${msg}` : ''}` : msg ? ` (${msg})` : '';
    if (error instanceof MatchControlLostError || isQuotaError(error)) {
      showMatchActionError(error, '블라인드 옥션 경기 상태를 저장하지 못했습니다.');
    } else {
      showToast(`블라인드 옥션 경기 상태를 저장하지 못했습니다.${detail}`, 5500);
    }
  }, [showMatchActionError, showToast]);
  useBlindAuctionHost(isOwnerControlling ? activeMatch : null, tabIdRef.current, showBlindError);

  const handleTakeControl = useCallback(async () => {
    if (!activeMatch || !uid || activeMatch.ownerId !== uid || activeMatch.status !== 'playing') return;
    sound.play('click');
    try {
      if (await claimMatchControl(activeMatch.matchId, tabIdRef.current)) {
        showToast('이 창에서 게임을 이어받았습니다.');
      }
    } catch (err) {
      showMatchActionError(err, '게임을 이어받지 못했습니다. 다시 시도해 주세요.');
    }
  }, [activeMatch, uid, showToast, showMatchActionError]);

  // Chat helper (writes to Firestore when inside a shared room, else local-only for quick-play)
  const appendSystemMessage = useCallback(
    (channel: string, text: string) => {
      const targetRoomId = sharedChatRoomIdRef.current;
      if (
        uid &&
        targetRoomId &&
        (channel === targetRoomId || channel === activeMatchRef.current?.matchId)
      ) {
        void sendRoomMessage({
          roomId: targetRoomId,
          uid,
          senderName: '안내',
          senderAvatar: null,
          text,
          isSystem: true,
        }).catch(() => undefined);
        return;
      }
      setLocalMessages((prev) => [
        ...prev.slice(-80),
        {
          id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          channel,
          senderId: 'system',
          senderName: '안내',
          text,
          timestamp: nowTimeLabel(),
          isSystem: true,
        },
      ]);
    },
    [uid]
  );

  // 6. Save live game state callback from Daifugo/Doudizhu/Yacht
  const handleGameStateChange = useCallback(
    (nextState: SerializedGameState, urgent: boolean) => {
      const current = activeMatchRef.current;
      if (!uid || !current || current.status !== 'playing') return;
      const isOwner = current.ownerId === uid;
      if (isOwner && current.controllerId !== tabIdRef.current) return;
      if (!isOwner && !isMatchParticipant(current, uid)) return;
      if (concludingMatchIdRef.current === current.matchId) return;

      pendingSaveRef.current = { matchId: current.matchId, state: nextState };
      const myIdx = current.seats.findIndex((s) => !s.isBot && s.id === uid);
      const isNowMyTurn = myIdx >= 0 && nextState.turnIndex === myIdx;

      if (urgent || isNowMyTurn || isMultiplayerMatch(current)) {
        void flushPendingSave();
      } else {
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
          void flushPendingSave();
        }, 1000);
      }
    },
    [uid, flushPendingSave]
  );

  // 7. Friendships subscription
  useEffect(() => {
    if (!accountReady || !uid) {
      setFriendships([]);
      return;
    }
    return subscribeFriendships(uid, setFriendships, (err) =>
      handleRealtimeSubError(err, '친구 목록을 불러오지 못했습니다.')
    );
  }, [accountReady, uid, handleRealtimeSubError]);

  // Auth actions
  const handleSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      sound.play('join');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      console.error('Google sign-in failed:', code, err);
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('로그인 창이 닫혔습니다. 다시 시도해 주세요.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('브라우저에서 팝업이 차단되었습니다. 팝업을 허용해 주세요.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(`현재 주소(${window.location.hostname})가 Firebase 승인된 도메인에 등록되어 있지 않습니다.`);
      } else if (code === 'auth/cancelled-popup-request') {
        setAuthError('이전 로그인 요청이 취소되었습니다. 다시 시도해 주세요.');
      } else {
        setAuthError(`Google 로그인에 실패했습니다.${code ? ` (${code})` : ''}`);
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const leaveSharedRoom = useCallback(async (roomId: string) => {
    if (!uid) return false;
    const chatSubscription = stopRoomChatRef.current;
    const isChatOpen = chatSubscription?.roomId === roomId;
    if (isChatOpen) chatSubscription.unsubscribe();
    try {
      await leaveRoom(roomId, uid, profileRef.current.nickname);
      return true;
    } catch (err) {
      if (isChatOpen) setRoomChatSubscriptionKey((key) => key + 1);
      showMatchActionError(err, '방에서 나가지 못했습니다. 다시 시도해 주세요.');
      return false;
    }
  }, [uid, showMatchActionError]);

  const handleSignOut = useCallback(async () => {
    if (!(await flushPendingSave())) return;
    const roomId = activeRoomIdRef.current;
    if (roomId && !(await leaveSharedRoom(roomId))) return;
    if (uid && navigator.onLine) await clearOnlinePresence(uid).catch(() => undefined);
    setProfileOpen(false);
    await signOut(auth);
    showToast('로그아웃되었습니다.');
  }, [flushPendingSave, leaveSharedRoom, showToast, uid]);

  // Keep the selected settings visible until Firestore acknowledges the write.
  const handleSettingsChange = useCallback(
    (next: UserSettings | ((prev: UserSettings) => UserSettings)) => {
      if (!uid) return;
      const resolved = sanitizeSettings(typeof next === 'function' ? next(settingsRef.current) : next);
      settingsRef.current = resolved;
      pendingSettingsRef.current = resolved;
      setSettings(resolved);
      sound.configure(resolved.sfxEnabled, resolved.sfxVolume);
      void updateUserSettings(uid, resolved).then(() => {
        if (pendingSettingsRef.current !== resolved) return;
        savedSettingsRef.current = resolved;
        pendingSettingsRef.current = null;
      }).catch((err) => {
        if (pendingSettingsRef.current !== resolved) return;
        pendingSettingsRef.current = null;
        const lastSaved = savedSettingsRef.current;
        settingsRef.current = lastSaved;
        setSettings(lastSaved);
        sound.configure(lastSaved.sfxEnabled, lastSaved.sfxVolume);
        showMatchActionError(err, '환경 설정을 저장하지 못했습니다. 다시 시도해 주세요.');
      });
    },
    [uid, showMatchActionError]
  );

  // Derived rooms & views
  const activeRoom = useMemo(() => {
    if (!activeRoomId) return null;
    if (activeRoomDoc && activeRoomDoc.id === activeRoomId) return activeRoomDoc;
    return rooms.find((r) => r.id === activeRoomId) ?? null;
  }, [activeRoomId, activeRoomDoc, rooms]);

  const isInPersistedMatch = Boolean(
    viewingActiveMatch && activeMatch?.matchId === activeMatchId && activeMatch.status === 'playing'
  );
  const storedSeats = activeMatch?.seats;
  const persistedSeats = useMemo(
    () => storedSeats && uid
      ? hydrateSeats(storedSeats, uid).map((seat) =>
          seat.isMe ? { ...seat, nickname: profile.nickname, avatar: profile.avatar, avatarStyle: profile.avatarStyle } : seat
        )
      : [],
    [storedSeats, uid, profile.nickname, profile.avatar, profile.avatarStyle]
  );

  const displayedRoom: GameRoom | null = useMemo(() => {
    if (isInPersistedMatch && activeMatch) {
      return {
        id: activeMatch.matchId,
        code: activeMatch.roomCode,
        title: activeMatch.roomTitle,
        game: activeMatch.game,
        botSpeed: activeMatch.botSpeed,
        maxPlayers: activeMatch.maxPlayers,
        status: 'playing',
        hostId: activeMatch.ownerId,
        allowSpectators: activeRoom?.allowSpectators ?? false,
        seats: persistedSeats,
        spectators: activeRoom && activeMatch.roomId && activeRoom.id === activeMatch.roomId ? activeRoom.spectators : [],
      };
    }
    if (completedView) {
      return {
        id: completedView.match.matchId,
        code: completedView.match.roomCode,
        title: completedView.match.roomTitle,
        game: completedView.match.game,
        botSpeed: completedView.match.botSpeed,
        maxPlayers: completedView.match.maxPlayers,
        status: 'playing',
        hostId: completedView.match.ownerId,
        allowSpectators: activeRoom?.allowSpectators ?? false,
        seats: completedView.seats,
        spectators: activeRoom && completedView.match.roomId && activeRoom.id === completedView.match.roomId ? activeRoom.spectators : [],
      };
    }
    return peekedMatchId && activeMatch?.matchId === peekedMatchId && activeRoom?.id === activeMatch.roomId ? null : activeRoom;
  }, [isInPersistedMatch, activeMatch, persistedSeats, completedView, activeRoom, peekedMatchId]);
  const activeBotSpeed: BotSpeed = activeMatch?.botSpeed ?? displayedRoom?.botSpeed ?? 'normal';

  const isSpectator = useMemo(() => {
    if (isInPersistedMatch) return !persistedSeats.some((s) => s.isMe);
    if (completedView) return !completedView.seats.some((s) => s.isMe);
    return Boolean(activeRoom && activeRoom.spectators.some((s) => s.isMe));
  }, [isInPersistedMatch, persistedSeats, completedView, activeRoom]);

  const isSignedInReady = authReady && Boolean(fbUser) && accountReady;
  let screenTitle: string | null = null;
  if (isSignedInReady && !minimized) {
    if (displayedRoom) {
      const gameName = GAME_META[displayedRoom.game].name;
      if (displayedRoom.status === 'waiting') screenTitle = `${gameName} 대기실`;
      else screenTitle = isSpectator ? `${gameName} 관전` : gameName;
    } else if (activeTab === 'games') {
      screenTitle = selectedGame ? `${GAME_META[selectedGame].name} 방 목록` : '게임 목록';
    } else {
      screenTitle = activeTab === 'ranking' ? '랭킹' : '로비';
    }
  }
  const browserTitle = screenTitle ? `${screenTitle} · 조각` : '조각';
  useEffect(() => {
    document.title = browserTitle;
  }, [browserTitle]);

  const sharedChatRoomId = useMemo(() => {
    if (!activeRoom || !displayedRoom) return null;
    if (isInPersistedMatch) return activeMatch?.roomId === activeRoom.id ? activeRoom.id : null;
    if (completedView) return completedView.match.roomId === activeRoom.id ? activeRoom.id : null;
    if (activeRoomId) return activeRoom.id;
    return null;
  }, [activeRoom, displayedRoom, isInPersistedMatch, activeMatch?.roomId, completedView, activeRoomId]);
  sharedChatRoomIdRef.current = sharedChatRoomId;

  const invitationRoom = activeRoom && sharedChatRoomId === activeRoom.id && !completedView
    && (activeRoom.status === 'waiting' || activeRoom.allowSpectators) ? activeRoom : null;
  useEffect(() => {
    if (!invitationRoom) setInvitePickerOpen(false);
  }, [invitationRoom?.id]);
  const invitationFriends = useMemo(() => friendships.flatMap((friendship) => {
    if (!uid || friendship.status !== 'accepted') return [];
    const id = friendship.users.find((userId) => userId !== uid);
    return id && friendship.profiles[id] ? [{ id, ...friendship.profiles[id] }] : [];
  }), [friendships, uid]);

  useEffect(() => {
    if (!accountReady || !uid) return;
    return trackOnlinePresence(uid);
  }, [accountReady, uid]);

  useEffect(() => {
    if (!accountReady || !uid) {
      setIncomingInvitations([]);
      setInvitePickerOpen(false);
      setInvitationNotice(null);
      return;
    }
    return subscribeRoomInvitations(uid, (invitations) => {
      setIncomingInvitations(invitations);
      setInvitationClock(Date.now());
    }, (error) => handleRealtimeSubError(error, '초대를 불러오지 못했습니다.'));
  }, [accountReady, uid, handleRealtimeSubError]);

  useEffect(() => {
    if (!invitePickerOpen) return;
    const subscriptions = invitationFriends.map(({ id }) => subscribeFriendPresence(id, (seenAt) => {
      setFriendPresence((previous) => ({ ...previous, [id]: seenAt }));
      setInvitationClock(Date.now());
    }));
    return () => subscriptions.forEach((unsubscribe) => unsubscribe());
  }, [invitePickerOpen, invitationFriends]);

  useEffect(() => {
    if (!invitePickerOpen && incomingInvitations.length === 0) return;
    const timer = window.setInterval(() => setInvitationClock(Date.now()), 4000);
    return () => window.clearInterval(timer);
  }, [invitePickerOpen, incomingInvitations.length]);

  useEffect(() => {
    if (!invitationNotice) return;
    const timer = window.setTimeout(() => setInvitationNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [invitationNotice]);

  const incomingInvitation = incomingInvitations.find((invitation) => (
    invitationClock - invitation.createdAt < INVITATION_WINDOW_MS
  ));

  const cleanupInLobby = activeTab === 'lobby' && !displayedRoom && !minimized;

  // 8. Real-time Firestore room list, active room, spectated match & chat subscriptions
  useEffect(() => {
    if (!accountReady || !uid) {
      setRooms([]);
      return;
    }
    return subscribeRooms(
      uid,
      setRooms,
      (err) => handleRealtimeSubError(err, '열린 방 목록을 불러오지 못했습니다.'),
      cleanupInLobby,
    );
  }, [accountReady, uid, handleRealtimeSubError, cleanupInLobby]);

  useEffect(() => {
    if (!accountReady || !uid || !activeRoomId || activeRoom?.status !== 'waiting') return;
    return trackRoomPresence(activeRoomId, uid);
  }, [accountReady, uid, activeRoomId, activeRoom?.status]);

  useEffect(() => {
    if (!accountReady || !uid || !activeRoomId) {
      setActiveRoomDoc(null);
      return;
    }
    return subscribeRoom(
      activeRoomId,
      uid,
      (room, fromServer) => {
        const isMember = room?.seats.some((seat) => seat.isMe) || room?.spectators.some((person) => person.isMe);
        if (fromServer && !room) {
          if (stopRoomChatRef.current?.roomId === activeRoomId) stopRoomChatRef.current.unsubscribe();
          setRooms((current) => current.filter((item) => item.id !== activeRoomId));
        }
        if (fromServer && !isMember && !activeMatchIdRef.current && !completedViewRef.current) {
          if (stopRoomChatRef.current?.roomId === activeRoomId) stopRoomChatRef.current.unsubscribe();
          setActiveRoomDoc(null);
          setActiveRoomId(null);
          setSpectatedMatch(null);
          if (!room) showToast('방이 종료되었습니다.');
          return;
        }
        setActiveRoomDoc(room);
      },
      (err) => handleRealtimeSubError(err, '방 정보를 동기화하지 못했습니다.')
    );
  }, [accountReady, uid, activeRoomId, handleRealtimeSubError, showToast]);

  // Auto-join guest seated player when host starts a match in the active waiting room
  const activeRoomStatus = activeRoom?.status ?? null;
  const activeRoomMatchId = activeRoom?.activeMatchId ?? null;
  const isSeatedInActiveRoom = Boolean(
    uid && activeRoom && activeRoom.seats.some((s) => !s.isBot && s.id === uid)
  );
  useEffect(() => {
    if (!accountReady || !uid || activeRoomStatus !== 'playing' || !activeRoomMatchId) return;
    if (!isSeatedInActiveRoom) return;
    if (activeMatchId === activeRoomMatchId) return;
    if (lastAutoJoinedMatchRef.current === activeRoomMatchId) return;

    lastAutoJoinedMatchRef.current = activeRoomMatchId;
    void bindGuestActiveMatch(uid, activeRoomMatchId)
      .then((res) => {
        if (!res.ok) {
          if (res.reason === 'locked') {
            lastAutoJoinedMatchRef.current = null;
            if (activeMatchRef.current?.status === 'playing') {
              showToast('이미 진행 중인 다른 경기가 있습니다.');
            }
          }
          return;
        }
        sound.play('join');
        claimedMatchRef.current = res.match.matchId;
        localRevisionRef.current = res.match.revision;
        pendingAckRevRef.current = -1;
        concludingMatchIdRef.current = null;
        localStatCountsRef.current = { matchId: res.match.matchId, revolutions: 0, bombs: 0, oneCardCalls: 0 };
        setCompletedView(null);
        setRemoteSyncState(null);
        setDismissedRejectFor(-1);
        setActiveMatch(res.match);
        setActiveMatchId(res.match.matchId);
        setViewedMatchId(res.match.matchId);
      })
      .catch((err) => {
        lastAutoJoinedMatchRef.current = null;
        handleRealtimeSubError(err, '경기에 자동으로 입장하지 못했습니다.');
      });
  }, [
    accountReady,
    uid,
    activeRoomStatus,
    activeRoomMatchId,
    isSeatedInActiveRoom,
    activeMatchId,
    showToast,
    handleRealtimeSubError,
  ]);

  // Subscribe to live match while spectating a room
  useEffect(() => {
    if (
      !accountReady ||
      !uid ||
      isInPersistedMatch ||
      !isSpectator ||
      activeRoomStatus !== 'playing' ||
      !activeRoomMatchId
    ) {
      setSpectatedMatch(null);
      return;
    }
    const matchPath = `matches/${activeRoomMatchId}`;
    return onSnapshot(
      doc(db, 'matches', activeRoomMatchId),
      (snap) => {
        if (!snap.exists()) {
          setSpectatedMatch(null);
          return;
        }
        setSpectatedMatch(snap.data() as MatchDoc);
        setSpectatedSyncKey((k) => k + 1);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, matchPath);
        } catch (wrapped) {
          handleRealtimeSubError(wrapped, '관전 화면을 불러오지 못했습니다.');
        }
      }
    );
  }, [accountReady, uid, isInPersistedMatch, isSpectator, activeRoomStatus, activeRoomMatchId, handleRealtimeSubError]);

  // Lobby & room chat subscriptions
  useEffect(() => {
    if (!accountReady || !uid || sharedChatRoomId) return;
    return subscribeLobbyMessages(uid, setLobbyMessages, (err) =>
      handleRealtimeSubError(err, '전체 채팅을 불러오지 못했습니다.')
    );
  }, [accountReady, uid, sharedChatRoomId, handleRealtimeSubError]);

  useEffect(() => {
    if (!accountReady || !uid || !sharedChatRoomId) {
      setRoomMessages([]);
      return;
    }
    const unsubscribe = subscribeRoomMessages(sharedChatRoomId, uid, setRoomMessages, (err) =>
      handleRealtimeSubError(err, '방 채팅을 불러오지 못했습니다.')
    );
    stopRoomChatRef.current = { roomId: sharedChatRoomId, unsubscribe };
    return () => {
      unsubscribe();
      if (stopRoomChatRef.current?.unsubscribe === unsubscribe) stopRoomChatRef.current = null;
    };
  }, [accountReady, uid, sharedChatRoomId, handleRealtimeSubError, roomChatSubscriptionKey]);

  const hasActiveLock = Boolean(activeMatchId);
  const currentChannel = sharedChatRoomId ?? (displayedRoom ? displayedRoom.id : 'lobby');
  const channelMessages = useMemo(() => {
    if (sharedChatRoomId) return roomMessages;
    if (displayedRoom) return localMessages.filter((m) => m.channel === displayedRoom.id);
    return lobbyMessages;
  }, [sharedChatRoomId, roomMessages, displayedRoom, localMessages, lobbyMessages]);

  const onlineUsers: OnlineUser[] = useMemo(() => {
    const lbMap = new Map<string, LeaderboardEntry>();
    for (const entry of remoteLeaderboard) lbMap.set(entry.id, entry);
    const seen = new Map<string, OnlineUser>();
    for (const room of rooms) {
      const loc = `#${room.code} ${room.status === 'playing' ? '게임중' : '대기중'}`;
      for (const seat of room.seats) {
        if (seat.isBot || seat.id === uid || seen.has(seat.id)) continue;
        const lb = lbMap.get(seat.id);
        seen.set(seat.id, {
          id: seat.id,
          nickname: seat.nickname,
          avatar: seat.avatar,
          avatarStyle: seat.avatarStyle ?? lb?.avatarStyle,
          location: loc,
          stats: lb?.stats ?? EMPTY_STATS,
        });
      }
      for (const sp of room.spectators) {
        if (sp.id === uid || seen.has(sp.id)) continue;
        const lb = lbMap.get(sp.id);
        seen.set(sp.id, {
          id: sp.id,
          nickname: sp.nickname,
          avatar: sp.avatar,
          avatarStyle: lb?.avatarStyle,
          location: `#${room.code} 관전`,
          stats: lb?.stats ?? EMPTY_STATS,
        });
      }
    }
    return Array.from(seen.values());
  }, [rooms, remoteLeaderboard, uid]);

  const leaderboardEntries: LeaderboardEntry[] = useMemo(() => {
    const map = new Map<string, LeaderboardEntry>();
    for (const entry of remoteLeaderboard) {
      map.set(entry.id, { ...entry, isMe: entry.id === profile.id });
    }
    if (uid) {
      map.set(profile.id, {
        id: profile.id,
        nickname: profile.nickname,
        avatar: profile.avatar,
        avatarStyle: profile.avatarStyle,
        isMe: true,
        stats: profile.stats,
      });
    }
    return Array.from(map.values());
  }, [remoteLeaderboard, profile, uid]);

  const handleSendMessage = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean || !uid) return;
      sound.play('chat');
      if (sharedChatRoomId) {
        void sendRoomMessage({
          roomId: sharedChatRoomId,
          uid,
          senderName: profileRef.current.nickname,
          senderAvatar: profileRef.current.avatar,
          text: clean,
        }).catch((err) => showMatchActionError(err, '메시지를 전송하지 못했습니다.'));
        return;
      }
      if (displayedRoom) {
        setLocalMessages((prev) => [
          ...prev.slice(-80),
          {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            channel: currentChannel,
            senderId: profileRef.current.id,
            senderName: profileRef.current.nickname,
            senderAvatar: profileRef.current.avatar,
            text: prepareChatText(clean),
            timestamp: nowTimeLabel(),
            isMe: true,
          },
        ]);
        return;
      }
      void sendLobbyMessage({
        uid,
        senderName: profileRef.current.nickname,
        senderAvatar: profileRef.current.avatar,
        text: clean,
      }).catch((err) => showMatchActionError(err, '메시지를 전송하지 못했습니다.'));
    },
    [uid, sharedChatRoomId, displayedRoom, currentChannel, showMatchActionError]
  );

  // Launch a persisted, locked Firestore match atomically
  const launchPersistedMatch = useCallback(
    async (params: MatchLaunchParams) => {
      if (!uid || startingMatchRef.current) return false;
      if (activeMatchId) {
        showToast('진행 중인 게임을 종료한 뒤에 새 게임을 시작할 수 있습니다.');
        return false;
      }
      if (params.game === 'doudizhu' && !params.options?.doudizhuRounds) {
        setDoudizhuStart(params);
        return true;
      }
      startingMatchRef.current = true;
      setStartingMatch(true);
      try {
        const normalizedSeats = params.seats.map((s) =>
          s.isMe
            ? {
                ...s,
                id: uid,
                nickname: profileRef.current.nickname,
                avatar: profileRef.current.avatar,
                avatarStyle: profileRef.current.avatarStyle,
                isBot: false,
              }
            : s
        );
        const res = await startMatchTransaction({
          uid,
          roomId: params.roomId,
          roomCode: params.roomCode,
          roomTitle: params.roomTitle,
          game: params.game,
          maxPlayers: params.maxPlayers,
          seats: normalizedSeats,
          options: params.options,
          controllerId: tabIdRef.current,
          botSpeed: params.botSpeed ?? 'normal',
          requireAllReady: params.requireAllReady ?? true,
        });
        if ('lockedMatchId' in res) {
          setCompletedView(null);
          setActiveMatchId(res.lockedMatchId);
          setViewedMatchId(res.lockedMatchId);
          showToast('이미 진행 중인 게임이 있어 해당 경기로 이동했습니다.');
          return false;
        }
        if ('error' in res) {
          const msgMap: Record<typeof res.error, string> = {
            room_not_found: '방을 찾을 수 없습니다.',
            not_host: '방장만 게임을 시작할 수 있습니다.',
            room_not_waiting: '이미 진행 중인 게임이 있습니다.',
            not_enough_players: '시작에 필요한 인원이 부족합니다.',
            not_all_ready: '모든 참여자가 준비 완료 상태여야 합니다.',
          };
          showToast(msgMap[res.error]);
          return false;
        }
        sound.play('join');
        claimedMatchRef.current = res.match.matchId;
        localRevisionRef.current = 0;
        pendingAckRevRef.current = -1;
        concludingMatchIdRef.current = null;
        localStatCountsRef.current = { matchId: res.match.matchId, revolutions: 0, bombs: 0, oneCardCalls: 0 };
        setCompletedView(null);
        setActiveRoomId(params.roomId ?? null);
        setRemoteSyncState(null);
        setDismissedRejectFor(-1);
        setActiveMatch(res.match);
        setActiveMatchId(res.match.matchId);
        setViewedMatchId(res.match.matchId);
        const startText = `${GAME_META[params.game].name} 경기가 시작되었습니다.`;
        if (params.roomId) {
          void sendRoomMessage({
            roomId: params.roomId,
            uid,
            senderName: '안내',
            senderAvatar: null,
            text: startText,
            isSystem: true,
          }).catch(() => undefined);
        } else {
          appendSystemMessage(res.match.matchId, startText);
        }
        return true;
      } catch (err) {
        if (isQuotaError(err)) {
          surfaceAsyncError(err);
        } else {
          console.error('Failed to start match:', err);
          let detail = '';
          if (err instanceof Error) {
            try {
              const parsed = JSON.parse(err.message) as { error?: string; operationType?: string; path?: string };
              const op = [parsed?.operationType, parsed?.path].filter(Boolean).join(' ');
              if (parsed?.error) detail = op ? ` [${op}] ${parsed.error}` : ` (${parsed.error})`;
            } catch {
              if (err.message) detail = ` (${err.message.slice(0, 80)})`;
            }
          }
          if (isQuotaError(err)) {
            showToast('오늘의 데이터베이스 사용량 한도에 도달했습니다.', 5500);
          } else {
            showToast(`게임을 시작하지 못했습니다.${detail}`, 5500);
          }
        }
        return false;
      } finally {
        startingMatchRef.current = false;
        setStartingMatch(false);
      }
    },
    [uid, activeMatchId, appendSystemMessage, showToast, showMatchActionError, surfaceAsyncError]
  );

  // Room Management (shared Firestore waiting rooms & spectator mode)
  const enterRoomInternal = useCallback(
    async (room: GameRoom, asSpectator: boolean, password?: string): Promise<boolean> => {
      if (!uid) return true;
      if (activeMatchId) {
        showToast('진행 중인 게임을 먼저 종료해 주세요.');
        return true;
      }
      try {
        const res = await joinRoom({
          roomId: room.id,
          profile: profileRef.current,
          asSpectator,
          password,
        });
        if (!res.ok) {
          if (res.reason === 'wrong_password') return false;
          const msgMap: Record<Exclude<typeof res.reason, 'wrong_password'>, string> = {
            not_found: '존재하지 않거나 이미 종료된 방입니다.',
            full: '방 인원이 가득 찼습니다.',
            already_playing: '이미 게임이 진행 중인 방입니다.',
            spectators_disabled: '관전이 허용되지 않은 방입니다.',
            spectators_full: '관전석이 가득 찼습니다.',
          };
          showToast(msgMap[res.reason]);
          return true;
        }
        sound.play('join');
        setCompletedView(null);
        const previousRoom = activeRoomIdRef.current;
        if (previousRoom && previousRoom !== res.room.id) void leaveSharedRoom(previousRoom);
        setActiveRoomDoc(res.room);
        setActiveRoomId(res.room.id);
        if (!res.alreadyMember) {
          void sendRoomMessage({
            roomId: res.room.id,
            uid,
            senderName: '안내',
            senderAvatar: null,
            text: res.asSpectator
              ? `${profileRef.current.nickname}님이 관전자로 입장했습니다.`
              : `${profileRef.current.nickname}님이 방에 입장했습니다.`,
            isSystem: true,
          }).catch(() => undefined);
          if (!asSpectator && res.asSpectator) {
            showToast('자리가 없거나 게임 중이어서 관전자로 입장했습니다.');
          }
        }
        return true;
      } catch (err) {
        showMatchActionError(err, '방에 입장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return true;
      }
    },
    [uid, activeMatchId, leaveSharedRoom, showToast, showMatchActionError]
  );

  // Auto-join invited room after sign-in & account initialization
  useEffect(() => {
    if (!accountReady || !uid || !pendingInviteRoomId || joiningInviteRef.current) return;
    const targetId = pendingInviteRoomId;
    joiningInviteRef.current = true;
    setPendingInviteRoomId(null);
    try {
      window.sessionStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
      if (parseInviteRoomIdFromUrl()) {
        window.history.replaceState(null, '', '/');
      }
    } catch {
      // Ignore history/sessionStorage restrictions
    }

    if (activeMatchId) {
      showToast('진행 중인 게임을 종료한 뒤에 초대된 방에 입장할 수 있습니다.');
      joiningInviteRef.current = false;
      return;
    }

    void fetchRoomOnce(targetId, uid)
      .then((room) => {
        if (!room) {
          showToast('존재하지 않거나 이미 종료된 방입니다.');
          return;
        }
        const alreadyMember =
          Boolean(room.participantIds?.includes(uid)) ||
          Boolean(room.spectatorIds?.includes(uid)) ||
          room.seats.some((s) => s.isMe) ||
          room.spectators.some((s) => s.isMe);
        if (alreadyMember) {
          const previousRoom = activeRoomIdRef.current;
          if (previousRoom && previousRoom !== room.id) void leaveSharedRoom(previousRoom);
          setCompletedView(null);
          setActiveRoomDoc(room);
          setActiveRoomId(room.id);
          return;
        }
        const mustSpectate = room.status === 'playing' || room.seats.length >= room.maxPlayers;
        if (room.isPrivate) {
          setPasswordTarget({ room, asSpectator: mustSpectate });
          return;
        }
        void enterRoomInternal(room, mustSpectate);
      })
      .catch((err) => {
        handleRealtimeSubError(err, '초대된 방 정보를 불러오지 못했습니다.');
      })
      .finally(() => {
        joiningInviteRef.current = false;
      });
  }, [accountReady, uid, pendingInviteRoomId, activeMatchId, enterRoomInternal, leaveSharedRoom, showToast, handleRealtimeSubError]);

  const handleJoinRoom = useCallback(
    (room: GameRoom, asSpectator: boolean) => {
      if (activeMatchId) {
        showToast('진행 중인 게임을 먼저 종료해 주세요.');
        return;
      }
      const alreadyMember =
        room.seats.some((s) => s.isMe) || room.spectators.some((s) => s.isMe);
      if (!alreadyMember && (room.isPrivate || room.password)) {
        setPasswordTarget({ room, asSpectator });
        return;
      }
      void enterRoomInternal(room, asSpectator);
    },
    [activeMatchId, enterRoomInternal, showToast]
  );

  const handleCreateRoom = useCallback(
    async (opts: {
      game: GameType;
      title: string;
      maxPlayers: number;
      password: string;
      allowSpectators: boolean;
      fillBots: boolean;
      botSpeed: BotSpeed;
      yutTeam?: boolean;
      startingDice?: 4 | 5;
      useActionCards?: boolean;
    }) => {
      if (!uid) return;
      if (activeMatchId) {
        showToast('진행 중인 게임을 먼저 종료해 주세요.');
        setCreateRoomGame(undefined);
        return;
      }
      setCreateRoomGame(undefined);
      try {
        const created = await createRoom({
          profile: profileRef.current,
          ...opts,
        });
        sound.play('join');
        setCompletedView(null);
        const previousRoom = activeRoomIdRef.current;
        if (previousRoom) void leaveSharedRoom(previousRoom);
        setActiveRoomDoc(created);
        setActiveRoomId(created.id);
        void sendRoomMessage({
          roomId: created.id,
          uid,
          senderName: '안내',
          senderAvatar: null,
          text: `${profileRef.current.nickname}님이 방을 만들었습니다.`,
          isSystem: true,
        }).catch(() => undefined);
        showToast(`#${created.code} 방을 만들었습니다.`);
      } catch (err) {
        showMatchActionError(err, '방을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.');
      }
    },
    [uid, activeMatchId, leaveSharedRoom, showToast, showMatchActionError]
  );

  const handleQuickPlay = useCallback(
    (game: GameType, solo = false) => {
      if (activeMatchId) {
        showToast('진행 중인 게임을 먼저 종료해 주세요.');
        return;
      }
      const meta = GAME_META[game];
      const maxPlayers = solo && game === 'yacht' ? 1 : meta.defaultPlayers;
      const code = String(100 + Math.floor(Math.random() * 900));
      const seats: RoomSeat[] = [
        {
          id: profile.id,
          nickname: profile.nickname,
          avatar: profile.avatar,
          avatarStyle: profile.avatarStyle,
          isBot: false,
          isHost: true,
          isReady: true,
          isMe: true,
        },
      ];
      for (let i = 1; i < maxPlayers; i++) {
        seats.push(createBotSeat(seats.map((s) => s.nickname), i));
      }
      void launchPersistedMatch({
        roomCode: code,
        roomTitle: solo ? `${profile.nickname}의 요트 솔로 도전` : `${meta.name} 빠른 대전`,
        game,
        maxPlayers,
        seats,
        botSpeed: 'normal',
      });
    },
    [activeMatchId, profile, launchPersistedMatch, showToast]
  );

  const handleLeaveOrExit = useCallback(async () => {
    sound.play('click');
    if (isInPersistedMatch) {
      setLeaveModalOpen(true);
      return;
    }
    const roomId = activeRoomIdRef.current ?? completedView?.match.roomId;
    if (roomId && !(await leaveSharedRoom(roomId))) return;
    setCompletedView(null);
    setActiveRoomId(null);
    setActiveRoomDoc(null);
    setSpectatedMatch(null);
    setMobileChatOpen(false);
    setActiveTab('lobby');
  }, [isInPersistedMatch, completedView, leaveSharedRoom]);

  const handleAddBot = useCallback(() => {
    if (!uid || !activeRoom || activeRoom.seats.length >= activeRoom.maxPlayers) return;
    sound.play('click');
    void addBotToRoom(activeRoom.id, uid).catch((err) =>
      showMatchActionError(err, '봇을 추가하지 못했습니다.')
    );
  }, [uid, activeRoom, showMatchActionError]);

  const handleRemoveBot = useCallback(
    (seatId: string) => {
      if (!uid || !activeRoom) return;
      sound.play('click');
      void removeBotFromRoom(activeRoom.id, uid, seatId).catch((err) =>
        showMatchActionError(err, '봇을 내보내지 못했습니다.')
      );
    },
    [uid, activeRoom, showMatchActionError]
  );

  const handleToggleReady = useCallback(() => {
    if (!uid || !activeRoom) return;
    sound.play('click');
    void toggleReadyInRoom(activeRoom.id, uid).catch((err) =>
      showMatchActionError(err, '준비 상태를 변경하지 못했습니다.')
    );
  }, [uid, activeRoom, showMatchActionError]);

  const handleToggleSpectator = useCallback(() => {
    if (!uid || !activeRoom) return;
    sound.play('click');
    void toggleSpectatorInRoom(activeRoom.id, profileRef.current).catch((err) =>
      showMatchActionError(err, '좌석을 변경하지 못했습니다.')
    );
  }, [uid, activeRoom, showMatchActionError]);

  const handleChangeRoomBotSpeed = useCallback(
    (speed: BotSpeed) => {
      if (!uid || !activeRoom || activeRoom.hostId !== uid) return;
      sound.play('click');
      void updateRoomBotSpeed(activeRoom.id, uid, speed).catch((err) =>
        showMatchActionError(err, '봇 속도를 변경하지 못했습니다.')
      );
    },
    [uid, activeRoom, showMatchActionError]
  );

  const handleChangeMatchBotSpeed = useCallback(
    (speed: BotSpeed) => {
      if (!uid || !activeMatch || activeMatch.status !== 'playing') return;
      if (activeMatch.ownerId !== uid) return;
      if (activeMatch.roomId && activeRoom?.hostId !== uid) return;
      sound.play('click');
      void updateMatchBotSpeed(activeMatch.matchId, uid, tabIdRef.current, speed).catch((err) =>
        showMatchActionError(err, '봇 속도를 변경하지 못했습니다.')
      );
    },
    [uid, activeMatch, activeRoom?.hostId, showMatchActionError]
  );

  const handleStartGame = useCallback(() => {
    if (!uid || !activeRoom) return;
    const isRoomHost =
      activeRoom.seats.some((s) => s.isMe && s.isHost) ||
      (activeRoom.spectators.some((s) => s.isMe) && activeRoom.hostId === uid);
    if (!isRoomHost) return;
    const snapshotRoom = activeRoom;
    void launchPersistedMatch({
      roomId: snapshotRoom.id,
      roomCode: snapshotRoom.code,
      roomTitle: snapshotRoom.title,
      game: snapshotRoom.game,
      maxPlayers: snapshotRoom.maxPlayers,
      botSpeed: snapshotRoom.botSpeed,
      seats: snapshotRoom.seats,
      requireAllReady: true,
    });
  }, [uid, activeRoom, launchPersistedMatch]);

  const handleBackToWaiting = useCallback(() => {
    sound.play('click');
    if (completedView) {
      const targetRoomId = activeRoom?.id === completedView.match.roomId ? activeRoom?.id ?? null : null;
      setCompletedView(null);
      setActiveRoomId(targetRoomId);
      return;
    }
    if (activeRoom && activeRoom.status === 'playing') {
      handleLeaveOrExit();
    }
  }, [completedView, activeRoom, handleLeaveOrExit]);

  const handleOpenInvitePicker = useCallback(() => {
    if (!invitationRoom) return;
    sound.play('click');
    setFriendPresence({});
    setInvitationClock(Date.now());
    setInvitePickerOpen(true);
  }, [invitationRoom]);

  const handleSendRoomInvitations = useCallback(async (ids: string[]) => {
    if (!uid || !invitationRoom) return;
    const sender = { id: uid, nickname: profileRef.current.nickname };
    const results = await Promise.allSettled(ids.map((id) => sendRoomInvitation(invitationRoom, sender, id)));
    const sent = results.filter((result) => result.status === 'fulfilled').length;
    if (sent > 0) {
      setInvitePickerOpen(false);
      setInvitationNotice(sent === ids.length ? `${sent}명에게 초대를 보냈습니다.`
        : `${sent}명에게 초대를 보냈습니다. 일부 친구에게 전송하지 못했습니다.`);
    } else {
      setInvitationNotice('초대를 보내지 못했습니다. 친구의 접속 상태를 확인해 주세요.');
    }
  }, [uid, invitationRoom]);

  const handleRoomInvitation = useCallback(async (invitation: RoomInvitation, accept: boolean) => {
    if (!uid || invitationBusy) return;
    if (accept && activeMatchIdRef.current) {
      showToast('진행 중인 게임을 마친 뒤 초대에 응답해 주세요.');
      return;
    }
    setInvitationBusy(true);
    try {
      if (accept) {
        const room = await fetchRoomOnce(invitation.roomId, uid);
        if (room) handleJoinRoom(room, room.status === 'playing');
        else showToast('이미 종료된 방입니다.');
      }
      await dismissRoomInvitation(uid, invitation.id);
    } catch (error) {
      showMatchActionError(error, '초대를 처리하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setInvitationBusy(false);
    }
  }, [uid, invitationBusy, handleJoinRoom, showToast, showMatchActionError]);

  // Normal match finish helper (computes stats atomically from fresh Firestore account doc)
  const finishPersistedMatch = useCallback(
    async (
      deriveStats: ((freshStats: PlayerStats) => PlayerStats) | undefined,
      historyEntry: {
        game: GameType;
        result: MatchRecord['result'];
        summary: string;
        detail: string;
      } | undefined,
      toastMsg: string,
      finalState?: SerializedGameState
    ) => {
      const current = activeMatchRef.current;
      if (!uid || !current || current.status !== 'playing') return;
      if (concludingMatchIdRef.current === current.matchId) return;
      if (current.ownerId === uid && current.controllerId !== tabIdRef.current) return;
      if (current.ownerId !== uid && !isMatchParticipant(current, uid)) return;

      cancelPendingSave();
      concludingMatchIdRef.current = current.matchId;
      const playedAtLabel = `오늘 ${nowTimeLabel()}`;
      const finalMatch: MatchDoc = {
        ...current,
        status: 'finished',
        endReason: 'completed',
        gameState: finalState ?? current.gameState,
      };
      setCompletedView({ match: finalMatch, seats: hydrateSeats(current.seats, uid) });
      setExitModalOpen(false);

      try {
        while (inFlightSaveRef.current) {
          await inFlightSaveRef.current.catch(() => false);
        }
        const latest = activeMatchRef.current;
        const baseRevision = Math.max(localRevisionRef.current, latest?.revision ?? current.revision);
        const res = await concludeMatchTransaction({
          uid,
          matchId: current.matchId,
          status: 'finished',
          endReason: 'completed',
          gameState: finalState ?? current.gameState,
          cancelProposal: null,
          revision: baseRevision + 1,
          controllerId: tabIdRef.current,
          deriveStats,
          historyEntry: historyEntry ? { ...historyEntry, playedAtLabel } : undefined,
        });
        if (!res.alreadyConcluded) {
          settledMatchIdsRef.current.add(current.matchId);
          if (historyEntry) {
            announceMatchResult(current.matchId, historyEntry.result);
            if (historyEntry.result === 'draw') sound.play('clear');
          }
          if (res.appliedStats) {
            setProfile((prev) => ({ ...prev, stats: res.appliedStats! }));
          }
          if (res.recordId && historyEntry) {
            setHistory((prev) =>
              prev.some((r) => r.id === res.recordId)
                ? prev
                : [
                    {
                      id: res.recordId!,
                      game: historyEntry.game,
                      result: historyEntry.result,
                      summary: historyEntry.summary,
                      detail: historyEntry.detail,
                      playedAt: playedAtLabel,
                    },
                    ...prev,
                  ]
            );
          }
          showToast(res.avatarPoints ? `${toastMsg} 승리 보너스 +${res.avatarPoints}점` : toastMsg);
        } else {
          concludingMatchIdRef.current = null;
        }
      } catch (err) {
        concludingMatchIdRef.current = null;
        if (err instanceof MatchControlLostError) {
          setCompletedView(null);
          showMatchActionError(err, '경기 결과를 저장하지 못했습니다.');
        } else if (isQuotaError(err)) {
          surfaceAsyncError(err);
        } else {
          console.error('Failed to conclude match:', err);
          showMatchActionError(err, '경기 결과를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        }
      }
    },
    [uid, cancelPendingSave, showToast, showMatchActionError, surfaceAsyncError, announceMatchResult]
  );

  const handleLocalStatEvent = useCallback((kind: 'revolution' | 'bomb' | 'onecard') => {
    const matchId = activeMatchRef.current?.matchId ?? null;
    if (!matchId) return;
    if (localStatCountsRef.current.matchId !== matchId) {
      localStatCountsRef.current = { matchId, revolutions: 0, bombs: 0, oneCardCalls: 0 };
    }
    if (kind === 'revolution') localStatCountsRef.current.revolutions += 1;
    else if (kind === 'bomb') localStatCountsRef.current.bombs += 1;
    else localStatCountsRef.current.oneCardCalls += 1;
  }, []);

  // Stat Recording Callbacks
  const handleCardFinish = useCallback(
    (finalState: SerializedDaifugoState | SerializedDoudizhuState | SerializedOneCardState | YutState | EggState | BlindState) => {
      const current = activeMatchRef.current;
      if (!uid || !current) return;
      const finished: MatchDoc = {
        ...current, gameState: finalState, status: 'finished', endReason: 'completed',
      };
      if (!current.seats.some((seat) => !seat.isBot && seat.id === uid)) {
        void finishPersistedMatch(undefined, undefined, '경기가 종료되었습니다.', finalState);
        return;
      }
      const counts = localStatCountsRef.current.matchId === current.matchId
        ? {
            revolutions: localStatCountsRef.current.revolutions,
            bombs: localStatCountsRef.current.bombs,
            oneCardCalls: localStatCountsRef.current.oneCardCalls,
          }
        : undefined;
      const outcome = computeParticipantOutcome(finished, uid, profileRef.current.stats, counts);
      void finishPersistedMatch(
        (stats) => computeParticipantOutcome(finished, uid, stats, counts).nextStats ?? stats,
        { game: current.game, result: outcome.result, summary: outcome.summary, detail: outcome.detail },
        outcome.toastMsg,
        finalState
      );
    },
    [uid, finishPersistedMatch]
  );

  const handleYutAction = useCallback(async (action: YutAction, revision: number) => {
    const match = activeMatchRef.current;
    if (!uid || !match || match.game !== 'yut' || match.revision !== revision || match.status !== 'playing') return false;
    try {
      return await submitYutAction(match.matchId, uid, tabIdRef.current, revision, action);
    } catch (error) {
      showMatchActionError(error, '윷놀이 턴을 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
      return false;
    }
  }, [uid, showMatchActionError]);

  const handleEggAction = useCallback(async (action: EggAction, revision: number) => {
    const match = activeMatchRef.current;
    if (!uid || !match || match.game !== 'eggboom' || match.status !== 'playing' || match.revision !== revision) return false;
    return match.ownerId === uid ? applyEggAction(match.matchId, uid, tabIdRef.current, revision, action)
      : queueEggAction(match.matchId, uid, revision, action);
  }, [uid]);

  useEffect(() => {
    if (isOwnerControlling && activeMatch?.game === 'eggboom' && activeMatch.status === 'playing' && activeMatch.gameState.phase === 'summary') {
      handleCardFinish(activeMatch.gameState as EggState);
    }
  }, [activeMatch, handleCardFinish, isOwnerControlling]);

  const handleBlindAction = useCallback(async (action: BlindAction, revision: number) => {
    const match = activeMatchRef.current;
    if (!uid || !match || match.game !== 'blindauction' || match.status !== 'playing' || match.revision !== revision) return false;
    return match.ownerId === uid
      ? applyBlindAction(match.matchId, uid, tabIdRef.current, revision, action)
      : queueBlindAction(match.matchId, uid, revision, action);
  }, [uid]);

  useEffect(() => {
    if (isOwnerControlling && activeMatch?.game === 'blindauction' && activeMatch.status === 'playing' && activeMatch.gameState.phase === 'summary') {
      handleCardFinish(activeMatch.gameState as BlindState);
    }
  }, [activeMatch, handleCardFinish, isOwnerControlling]);

  useEffect(() => {
    if (!canManageMatch || activeMatch?.game !== 'yut' || activeMatch.status !== 'playing' || activeMatch.gameState.phase !== 'summary') return;
    const state = activeMatch.gameState as YutState;
    const seat = activeMatch.seats[state.turnIndex];
    if (seat?.id === uid || (seat?.isBot && activeMatch.ownerId === uid)) {
      handleCardFinish(state);
      return;
    }
    if (activeMatch.ownerId === uid) {
      // Let the human who made the winning move settle first. The host can
      // finish if that browser closes before its result transaction runs.
      const timer = window.setTimeout(() => handleCardFinish(state), 2500);
      return () => window.clearTimeout(timer);
    }
  }, [uid, canManageMatch, activeMatch, handleCardFinish]);

  const handleYachtFinish = useCallback(
    (res: YachtResultPayload | null, finalState?: SerializedYachtState) => {
      if (!res) return;
      void finishPersistedMatch(
        (prev) => {
          const y = prev.yacht;
          return {
            ...prev,
            yacht: {
              games: y.games + 1,
              wins: y.wins + (res.won ? 1 : 0),
              bestScore: Math.max(y.bestScore, res.myScore),
              totalScore: y.totalScore + res.myScore,
              yachtCount: y.yachtCount + res.yachtHitsByMe,
            },
          };
        },
        {
          game: 'yacht',
          result: res.isDraw ? 'draw' : res.won ? 'win' : 'lose',
          summary: `${res.myScore}점 (${res.isSolo ? '솔로' : res.won ? '승리' : res.isDraw ? '무승부' : '패배'})`,
          detail: res.yachtHitsByMe > 0 ? '요트 50점 달성!' : `${res.playerCount}인 경기`,
        },
        `요트 ${res.myScore}점 기록이 계정에 저장되었습니다.`,
        finalState
      );
    },
    [finishPersistedMatch]
  );

  // Cancel proposal & forfeit handlers
  const handlePeekLobby = useCallback(async () => {
    setExitBusy(true);
    try {
      if (!(await flushPendingSave())) return;
      setLeaveModalOpen(false);
      setPeekedMatchId(activeMatchRef.current?.matchId ?? null);
      setViewedMatchId(null);
      setMobileChatOpen(false);
      setActiveTab('lobby');
    } finally {
      setExitBusy(false);
    }
  }, [flushPendingSave]);

  const handleResumeActiveMatch = useCallback(() => {
    sound.play('join');
    setPeekedMatchId(null);
    setActiveRoomId(activeMatchRef.current?.roomId ?? null);
    setCompletedView(null);
    setViewedMatchId(activeMatchId);
  }, [activeMatchId]);

  const handleProposeCancel = useCallback(
    async (reason: string) => {
      const current = activeMatchRef.current;
      if (!uid || !current || current.status !== 'playing' || !canManageMatch) return;
      const isSoloOrBotOnly = isSoloOrBotOnlyMatch(current);
      const isSolo = current.seats.length <= 1;
      if (
        !isSoloOrBotOnly &&
        (cancelProposalsLeft === 0 ||
          current.cancelProposal?.status === 'pending')
      ) {
        return;
      }
      setExitBusy(true);
      try {
        if (!(await flushPendingSave())) return;
        if (isSoloOrBotOnly) {
          cancelPendingSave();
          concludingMatchIdRef.current = current.matchId;
          const playedAtLabel = `오늘 ${nowTimeLabel()}`;
          const cancelSummary = isSolo ? '솔로 경기 취소 (무효)' : '봇 대전 취소 (무효)';
          const res = await concludeMatchTransaction({
            uid,
            matchId: current.matchId,
            status: 'cancelled',
            endReason: 'solo_cancel',
            cancelProposal: null,
            revision: Math.max(localRevisionRef.current, current.revision),
            controllerId: tabIdRef.current,
            historyEntry: {
              game: current.game,
              result: 'cancelled',
              summary: cancelSummary,
              detail: '전적 미반영',
              playedAtLabel,
            },
          });
          if (!res.alreadyConcluded) {
            settledMatchIdsRef.current.add(current.matchId);
            if (res.recordId) {
              setHistory((prev) =>
                prev.some((r) => r.id === res.recordId)
                  ? prev
                  : [
                      {
                        id: res.recordId!,
                        game: current.game,
                        result: 'cancelled',
                        summary: cancelSummary,
                        detail: '전적 미반영',
                        playedAt: playedAtLabel,
                      },
                      ...prev,
                    ]
              );
            }
          }
          setExitModalOpen(false);
          sound.play('clear');
          showToast(isSolo ? '솔로 경기가 무효 처리되었습니다.' : '봇 대전이 패널티 없이 취소되었습니다.');
          return;
        }

        const votes: Record<string, CancelVote> = {};
        for (const seat of current.seats) {
          if (!seat.isBot) {
            votes[seat.id] = seat.id === uid ? 'accept' : 'pending';
          }
        }
        const cleanReason = reason.trim().slice(0, 80) || '경기 취소 요청';
        const proposal: CancelProposal = {
          proposedBy: uid,
          reason: cleanReason,
          votes,
          status: 'pending',
          rejectedBy: null,
        };
        await updateCancelProposal(
          current.matchId,
          proposal,
          uid,
          tabIdRef.current,
          true
        );
        sound.play('click');
        appendSystemMessage(
          current.matchId,
          `${profileRef.current.nickname}님이 경기 취소를 제안했습니다. (${cleanReason})`
        );
      } catch (err) {
        if (concludingMatchIdRef.current === current.matchId) concludingMatchIdRef.current = null;
        if (err instanceof CancelProposalLimitError) showToast('이번 주의 취소 제안 2회를 모두 사용했습니다.');
        else showMatchActionError(err, '경기 취소를 처리하지 못했습니다. 다시 시도해 주세요.');
      } finally {
        setExitBusy(false);
      }
    },
    [uid, canManageMatch, cancelProposalsLeft, flushPendingSave, cancelPendingSave, appendSystemMessage, showToast, showMatchActionError]
  );

  const handleWithdrawCancel = useCallback(async () => {
    const current = activeMatchRef.current;
    if (!uid || !current || current.status !== 'playing' || !canManageMatch) return;
    if (current.cancelProposal?.proposedBy !== uid && current.ownerId !== uid) return;
    setExitBusy(true);
    try {
      await updateCancelProposal(current.matchId, null, uid, tabIdRef.current);
      sound.play('click');
      appendSystemMessage(current.matchId, '취소 제안을 철회했습니다.');
    } catch (err) {
      showMatchActionError(err, '취소 제안을 철회하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setExitBusy(false);
    }
  }, [uid, canManageMatch, appendSystemMessage, showMatchActionError]);

  const handleVoteCancel = useCallback(
    async (decision: 'accept' | 'reject') => {
      const current = activeMatchRef.current;
      if (!uid || !current || current.status !== 'playing' || !canManageMatch) return;
      const proposal = current.cancelProposal;
      if (!proposal || proposal.status !== 'pending' || proposal.proposedBy === uid) return;
      if ((proposal.votes[uid] ?? 'pending') !== 'pending') return;

      setExitBusy(true);
      const nextVotes: Record<string, CancelVote> = { ...proposal.votes, [uid]: decision };
      try {
        if (decision === 'reject') {
          await updateCancelProposal(
            current.matchId,
            {
              ...proposal,
              votes: nextVotes,
              status: 'rejected',
              rejectedBy: profileRef.current.nickname,
            },
            uid,
            tabIdRef.current
          );
          sound.play('pass');
          appendSystemMessage(current.matchId, `${profileRef.current.nickname}님이 경기 취소 제안을 거절했습니다.`);
          showToast('취소 제안을 거절했습니다.');
          return;
        }

        const allAccepted = current.seats
          .filter((s) => !s.isBot)
          .every((s) => nextVotes[s.id] === 'accept');
        if (allAccepted) {
          cancelPendingSave();
          concludingMatchIdRef.current = current.matchId;
          const playedAtLabel = `오늘 ${nowTimeLabel()}`;
          const res = await concludeMatchTransaction({
            uid,
            matchId: current.matchId,
            status: 'cancelled',
            endReason: 'mutual_cancel',
            cancelProposal: {
              ...proposal,
              votes: nextVotes,
              status: 'accepted',
              rejectedBy: null,
            },
            cancelAttempts: current.cancelAttempts,
            revision: Math.max(localRevisionRef.current, current.revision),
            controllerId: tabIdRef.current,
            historyEntry: {
              game: current.game,
              result: 'cancelled',
              summary: '합의 취소 (무효)',
              detail: '참가자 전원 동의 · 전적 미반영',
              playedAtLabel,
            },
          });
          if (!res.alreadyConcluded) {
            settledMatchIdsRef.current.add(current.matchId);
            if (res.recordId) {
              setHistory((prev) =>
                prev.some((r) => r.id === res.recordId)
                  ? prev
                  : [
                      {
                        id: res.recordId!,
                        game: current.game,
                        result: 'cancelled',
                        summary: '합의 취소 (무효)',
                        detail: '참가자 전원 동의 · 전적 미반영',
                        playedAt: playedAtLabel,
                      },
                      ...prev,
                    ]
              );
            }
          } else {
            concludingMatchIdRef.current = null;
          }
          setExitModalOpen(false);
          sound.play('clear');
          showToast('참가자 전원 동의로 경기가 무효 처리되었습니다.');
        } else {
          await updateCancelProposal(
            current.matchId,
            { ...proposal, votes: nextVotes },
            uid,
            tabIdRef.current
          );
          sound.play('click');
          appendSystemMessage(current.matchId, `${profileRef.current.nickname}님이 경기 취소에 동의했습니다.`);
          showToast('취소 제안에 동의했습니다.');
        }
      } catch (err) {
        if (concludingMatchIdRef.current === current.matchId) concludingMatchIdRef.current = null;
        showMatchActionError(err, '취소 투표에 응답하지 못했습니다. 다시 시도해 주세요.');
      } finally {
        setExitBusy(false);
      }
    },
    [uid, canManageMatch, cancelPendingSave, appendSystemMessage, showToast, showMatchActionError]
  );

  const handleForfeit = useCallback(async () => {
    const current = activeMatchRef.current;
    if (!uid || !current || current.status !== 'playing' || !canManageMatch) return;
    if (isSoloOrBotOnlyMatch(current)) return;
    setExitBusy(true);
    if (!(await flushPendingSave())) {
      setExitBusy(false);
      return;
    }
    cancelPendingSave();
    concludingMatchIdRef.current = current.matchId;

    let deriveStats: (prev: PlayerStats) => PlayerStats;
    let detail = '';

    if (current.game === 'daifugo') {
      deriveStats = (prev) => ({
        ...prev,
        daifugo: {
          ...prev.daifugo,
          games: prev.daifugo.games + 1,
          currentStreak: 0,
        },
      });
      detail = `${current.seats.length}인 경기 기권 · 연승 초기화`;
    } else if (current.game === 'doudizhu') {
      const gs = current.gameState as SerializedDoudizhuState;
      const myIdx = current.seats.findIndex((s) => !s.isBot && s.id === uid);
      const isLandlord = gs.landlordIndex >= 0 && gs.landlordIndex === myIdx;
      const mult = Math.max(1, gs.multiplier || 1);
      const base = Math.min(80, 14 + mult * 6);
      const delta = -Math.round(base * 0.75);
      deriveStats = (prev) => ({
        ...prev,
        doudizhu: {
          ...prev.doudizhu,
          games: prev.doudizhu.games + 1,
          landlordGames: prev.doudizhu.landlordGames + (isLandlord ? 1 : 0),
          farmerGames: prev.doudizhu.farmerGames + (!isLandlord ? 1 : 0),
          rating: Math.max(800, prev.doudizhu.rating + delta),
        },
      });
      detail = `배수 ×${mult} · 실력 점수 ${delta}`;
    } else if (current.game === 'eggboom') {
      deriveStats = (prev) => ({ ...prev, eggboom: { games: (prev.eggboom?.games ?? 0) + 1, wins: prev.eggboom?.wins ?? 0 } });
      detail = '2:2 팀전 기권';
    } else if (current.game === 'blindauction') {
      deriveStats = (prev) => {
        const ba = prev.blindauction ?? { games: 0, wins: 0, successfulCalls: 0, bluffSurvivals: 0 };
        return { ...prev, blindauction: { ...ba, games: ba.games + 1 } };
      };
      detail = `${current.seats.length}인 경기 기권`;
    } else if (current.game === 'yut') {
      deriveStats = (prev) => ({ ...prev, yut: { games: (prev.yut?.games ?? 0) + 1, wins: prev.yut?.wins ?? 0 } });
      detail = `${current.seats.length}인 경기 기권`;
    } else if (current.game === 'onecard') {
      deriveStats = (prev) => {
        const oc = prev.onecard ?? { games: 0, wins: 0, bankrupted: 0, oneCardCalls: 0 };
        return {
          ...prev,
          onecard: {
            ...oc,
            games: oc.games + 1,
          },
        };
      };
      detail = `${current.seats.length}인 경기 기권`;
    } else {
      deriveStats = (prev) => ({
        ...prev,
        yacht: {
          ...prev.yacht,
          games: prev.yacht.games + 1,
        },
      });
      detail = current.seats.length === 1 ? '솔로 경기 기권 · 최고점 미반영' : `${current.seats.length}인 경기 기권`;
    }

    const playedAtLabel = `오늘 ${nowTimeLabel()}`;
    try {
      const res = await concludeMatchTransaction({
        uid,
        matchId: current.matchId,
        status: 'forfeited',
        endReason: 'forfeit',
        cancelProposal: null,
        revision: Math.max(localRevisionRef.current, current.revision),
        forfeitedBy: uid,
        controllerId: tabIdRef.current,
        deriveStats,
        historyEntry: {
          game: current.game,
          result: 'forfeit',
          summary: '기권 패배',
          detail,
          playedAtLabel,
        },
      });
      if (!res.alreadyConcluded) {
        settledMatchIdsRef.current.add(current.matchId);
        if (res.appliedStats) {
          setProfile((prev) => ({ ...prev, stats: res.appliedStats! }));
        }
        if (res.recordId) {
          setHistory((prevHist) =>
            prevHist.some((r) => r.id === res.recordId)
              ? prevHist
              : [
                  {
                    id: res.recordId!,
                    game: current.game,
                    result: 'forfeit',
                    summary: '기권 패배',
                    detail,
                    playedAt: playedAtLabel,
                  },
                  ...prevHist,
                ]
          );
        }
        setExitModalOpen(false);
        sound.play('lose');
        showToast('경기를 기권했습니다. 패배가 전적에 반영되었습니다.');
        if (current.roomId && await leaveSharedRoom(current.roomId)) {
          setActiveRoomId(null);
          setActiveRoomDoc(null);
          setActiveTab('lobby');
        }
      } else {
        concludingMatchIdRef.current = null;
      }
    } catch (err) {
      concludingMatchIdRef.current = null;
      showMatchActionError(err, '기권을 처리하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setExitBusy(false);
    }
  }, [uid, canManageMatch, flushPendingSave, cancelPendingSave, leaveSharedRoom, showToast, showMatchActionError]);

  const handleSaveProfile = useCallback(
    async (nickname: string, avatar: AvatarId, bio: string, avatarStyle: AvatarStyle) => {
      if (!uid) return false;
      try {
        const saved = await updateUserProfile(uid, nickname, avatar, bio, avatarStyle, profileSetupRequired);
        setProfile((current) => ({ ...current, ...saved }));
        setRemoteLeaderboard((entries) => entries.map((entry) => entry.id === uid ? {
          ...entry, nickname: saved.nickname, avatar: saved.avatar, avatarStyle: saved.avatarStyle,
        } : entry));
        if (activeRoomIdRef.current) await syncProfileInRoom(activeRoomIdRef.current, { id: uid, ...saved });
        sound.play('score');
        showToast('프로필이 계정에 저장되었습니다.');
        return true;
      } catch (err) {
        showMatchActionError(err, '프로필을 저장하지 못했습니다. 다시 시도해 주세요.');
        return false;
      }
    },
    [uid, profileSetupRequired, showToast, showMatchActionError]
  );

  const handlePurchaseAvatarItem = useCallback(async (item: AvatarItemId) => {
    if (!uid) return;
    try {
      const result = await purchaseAvatarItem(uid, item);
      if (result === 'purchased') showToast('아이템을 구매했습니다.');
      if (result === 'insufficient') showToast(`구매하려면 ${AVATAR_ITEM_PRICE}점이 필요합니다.`);
    } catch (error) {
      showMatchActionError(error, '아이템을 구매하지 못했습니다. 다시 시도해 주세요.');
    }
  }, [uid, showToast, showMatchActionError]);

  const handleResetStats = useCallback(async () => {
    if (!uid) return;
    sound.play('clear');
    try {
      await resetUserStatsAndHistory(uid);
      setHistory([]);
      showToast('전적이 초기화되었습니다.');
    } catch (err) {
      if (isQuotaError(err)) surfaceAsyncError(err);
      else showMatchActionError(err, '전적을 초기화하지 못했습니다.');
    }
  }, [uid, showToast, showMatchActionError, surfaceAsyncError]);

  const handleSendFriendRequest = useCallback(
    async (target: { id: string; nickname: string; avatar: AvatarId }) => {
      if (!uid || target.id === uid) return;
      setFriendBusyId(target.id);
      try {
        const result = await sendFriendRequest(
          {
            id: uid,
            nickname: profileRef.current.nickname,
            avatar: profileRef.current.avatar,
          },
          target
        );
        sound.play('click');
        if (result === 'sent') showToast(`${target.nickname}님에게 친구 요청을 보냈습니다.`);
        else if (result === 'already_friends') showToast('이미 친구인 유저입니다.');
        else if (result === 'already_pending') showToast('이미 주고받은 친구 요청이 있습니다.');
        else showToast('친구 요청을 보낼 수 없는 대상입니다.');
      } catch (err) {
        showMatchActionError(err, '친구 요청을 보내지 못했습니다.');
      } finally {
        setFriendBusyId(null);
      }
    },
    [uid, showToast, showMatchActionError]
  );

  const handleAcceptFriendRequest = useCallback(
    async (friendshipId: string) => {
      if (!uid) return;
      setFriendBusyId(friendshipId);
      try {
        await acceptFriendRequest(friendshipId);
        sound.play('join');
        showToast('친구 요청을 수락했습니다.');
      } catch (err) {
        showMatchActionError(err, '친구 요청을 수락하지 못했습니다.');
      } finally {
        setFriendBusyId(null);
      }
    },
    [uid, showToast, showMatchActionError]
  );

  const handleRemoveFriend = useCallback(
    async (friendshipId: string, label?: string) => {
      if (!uid) return;
      setFriendBusyId(friendshipId);
      try {
        await removeOrDeclineFriendship(friendshipId);
        sound.play('click');
        showToast(label ?? '친구 목록에서 처리되었습니다.');
      } catch (err) {
        showMatchActionError(err, '친구 상태를 변경하지 못했습니다.');
      } finally {
        setFriendBusyId(null);
      }
    },
    [uid, showToast, showMatchActionError]
  );

  const handleSystemLog = useCallback(
    (text: string) => {
      if (displayedRoom) appendSystemMessage(displayedRoom.id, text);
    },
    [displayedRoom, appendSystemMessage]
  );

  // Throw fatal async Firestore error to ErrorBoundary
  if (fatalError) {
    throw fatalError;
  }

  const desktopClass =
    settings.theme === 'teal'
      ? 'desktop-teal'
      : settings.theme === 'lavender'
        ? 'desktop-lavender'
        : 'desktop-sky';

  const navItems: { id: MainTab; label: string; icon: 'home' | 'dice' | 'trophy' }[] = [
    { id: 'lobby', label: '로비', icon: 'home' },
    { id: 'games', label: '게임', icon: 'dice' },
    { id: 'ranking', label: '랭킹', icon: 'trophy' },
  ];

  const activeMatchBanner =
    activeMatch && activeMatch.matchId === activeMatchId && activeMatch.status === 'playing' && !viewingActiveMatch
      ? {
          code: activeMatch.roomCode,
          title: activeMatch.roomTitle,
          game: activeMatch.game,
          progress: describeMatchProgress(activeMatch),
        }
      : null;

  const gamePaused = Boolean(
    isInPersistedMatch &&
      (isControlledElsewhere || exitModalOpen || leaveModalOpen || activeMatch?.cancelProposal?.status === 'pending'
        || (awaitingSharedMove && activeMatch?.matchId === awaitingSharedMove.matchId
          && activeMatch.revision < awaitingSharedMove.revision))
  );

  const renderedPersistedMatch = isInPersistedMatch ? activeMatch : completedView?.match ?? null;
  const canRematch = !!renderedPersistedMatch
    && (!renderedPersistedMatch.roomId || activeRoom?.id === renderedPersistedMatch.roomId)
    && (!isMultiplayerMatch(renderedPersistedMatch) || renderedPersistedMatch.ownerId === uid);
  const renderedPersistedSeats = isInPersistedMatch
    ? persistedSeats
    : completedView?.seats ?? [];

  return (
    <div className={`min-h-screen w-full ${desktopClass} relative overflow-x-hidden p-2 sm:p-4 lg:p-5 flex flex-col items-center justify-center`}>
      {/* Decorative Desktop Clouds */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <PixelCloud className="w-36 h-18 absolute top-8 -left-6 opacity-90 animate-cloud-drift" />
        <PixelCloud className="w-44 h-22 absolute top-16 -right-8 opacity-85" />
        <PixelCloud className="w-32 h-16 absolute bottom-12 left-6 opacity-80" />
        <PixelCloud className="w-40 h-20 absolute bottom-8 right-10 opacity-85 animate-cloud-drift" />
        <PixelSparkle className="w-4 h-4 absolute top-28 left-12 opacity-80" />
        <PixelSparkle className="w-3.5 h-3.5 absolute top-12 right-44 opacity-80" />
      </div>

      {/* Minimized Desktop Taskbar State */}
      {minimized ? (
        <div className="relative z-10 flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={() => {
              sound.play('join');
              setMinimized(false);
            }}
            className="px-window p-6 flex flex-col items-center gap-3 hover:brightness-[1.02]"
          >
            <PixelLogo className="w-14 h-14" />
            <span className="font-pixel-display text-[24px] text-[#173758]">조각 열기</span>
            {displayedRoom && (
              <span className="text-[12px] text-[#4C6E91]">
                #{displayedRoom.code} {displayedRoom.title}
              </span>
            )}
          </button>
        </div>
      ) : (
        /* Main window */
        <div
          className={`relative z-10 px-window w-full flex flex-col min-h-[calc(100vh-16px)] sm:min-h-[calc(100vh-32px)] lg:h-[min(860px,calc(100vh-40px))] transition-[max-width] duration-150 ${
            maximized ? 'max-w-none' : 'max-w-[1280px]'
          }`}
        >
          {/* OS Title Bar */}
          <header className="px-titlebar relative flex items-center justify-between px-3 py-2 overflow-hidden shrink-0">
            <PixelCloud className="w-20 h-10 absolute left-10 -bottom-2 opacity-65 pointer-events-none hidden sm:block" />
            <PixelCloud className="w-24 h-12 absolute right-24 -bottom-3 opacity-60 pointer-events-none hidden md:block" />

            <div className="relative z-10 flex items-center gap-2 shrink-0">
              <PixelLogo className="w-7 h-7" />
            </div>

            <div className="relative z-10 flex items-center gap-2.5">
              <MonaEmoji symbol="✨" className="text-[24px] hidden sm:inline-flex" />
              <span className="font-pixel-display text-xl sm:text-2xl leading-none tracking-widest px-title-outline whitespace-nowrap">
                조각
              </span>
              <MonaEmoji symbol="✨" className="text-[24px] hidden sm:inline-flex" />
            </div>

            <div className="relative z-10 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  sound.play('click');
                  setMinimized(true);
                }}
                aria-label="창 최소화"
                className="px-win-ctrl text-xs"
              >
                _
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.play('click');
                  setMaximized((v) => !v);
                }}
                aria-label={maximized ? '기본 크기로 복원' : '창 최대화'}
                className="px-win-ctrl text-xs"
              >
                □
              </button>
              <button
                type="button"
                onClick={() => {
                  if (displayedRoom) handleLeaveOrExit();
                  else {
                    sound.play('click');
                    showToast('이미 로비 화면입니다.');
                  }
                }}
                aria-label={displayedRoom ? '방 나가기' : '닫기'}
                className="px-win-ctrl text-xs"
              >
                ×
              </button>
            </div>
          </header>

          {!isSignedInReady ? (
            <div className="flex-1 min-h-0 flex flex-col bg-[#F4FAFF]">
              {!profileSetupRequired && <AuthGate
                loading={!authReady || (Boolean(fbUser) && !accountReady)}
                signingIn={signingIn}
                error={authError}
                onSignIn={handleSignIn}
              />}
            </div>
          ) : (
            <>
              {/* Navigation Strip */}
              <div className="bg-[#D5EAFC] border-b-2 border-[#3C658E] px-3 pt-2 flex flex-wrap sm:flex-nowrap items-end justify-between gap-x-4 gap-y-1 shrink-0 sm:overflow-x-auto">
                {displayedRoom ? (
                  <div className="flex w-full items-center gap-3 pb-2 min-w-0 sm:w-auto">
                    <button
                      type="button"
                      onClick={handleLeaveOrExit}
                      className="px-btn h-8 px-3 text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      {isInPersistedMatch ? '← 나가기' : '← 로비'}
                    </button>
                    <div className="flex items-center gap-2 min-w-0 text-xs">
                      <GameIcon game={displayedRoom.game} className="w-4 h-4" />
                      <OverflowText className="font-bold text-[#143352] max-w-[180px] sm:max-w-[300px]">
                        #{displayedRoom.code} <GameNamedText game={displayedRoom.game} text={displayedRoom.title} />
                      </OverflowText>
                      <span className="text-[#456B91] whitespace-nowrap tabular-nums hidden md:inline">
                        {GAME_META[displayedRoom.game].name} · {displayedRoom.seats.length}/{displayedRoom.maxPlayers}명
                      </span>
                      {isSpectator && (
                        <span className="font-bold text-[#9A5B00] whitespace-nowrap">· 관전 중</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <nav className="flex items-end gap-1.5 shrink-0" aria-label="주 메뉴">
                    {navItems.map((item) => {
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            sound.play('click');
                            if (item.id === 'games') setSelectedGame(null);
                            setActiveTab(item.id);
                          }}
                          aria-current={active ? 'page' : undefined}
                          className={`px-tab px-3 sm:px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                            active ? 'px-tab-active' : ''
                          }`}
                        >
                          <PixelIcon name={item.icon} className="w-4 h-4" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>
                )}

                {/* Right Utility Links */}
                <div className="flex max-w-full flex-wrap items-center gap-2 pb-2 sm:flex-nowrap sm:shrink-0">
                  {isInPersistedMatch &&
                    activeMatch &&
                    isMatchOwner &&
                    (!activeMatch.roomId || activeRoom?.hostId === uid) &&
                    activeMatch.seats.some((s) => s.isBot) && (
                      <BotSpeedSelect
                        value={activeBotSpeed}
                        onChange={handleChangeMatchBotSpeed}
                        disabled={!isOwnerControlling}
                        compact
                      />
                    )}
                  {isInPersistedMatch && (
                    <button
                      type="button"
                      onClick={() => {
                        sound.play('click');
                        setExitModalOpen(true);
                      }}
                      className="px-btn-danger h-8 px-2.5 text-xs font-bold whitespace-nowrap inline-flex items-center"
                    >
                      {activeMatch && isSoloOrBotOnlyMatch(activeMatch) ? '경기 취소' : '기권 / 취소'}
                    </button>
                  )}

                  {invitationRoom?.status === 'playing' && (
                    <button
                      type="button"
                      onClick={handleOpenInvitePicker}
                      className="px-btn h-8 px-2.5 text-xs font-bold whitespace-nowrap inline-flex items-center"
                    >
                      친구 초대
                    </button>
                  )}

                  {displayedRoom && (
                    <button
                      type="button"
                      onClick={() => {
                        sound.play('click');
                        setRulesGame(displayedRoom.game);
                      }}
                      className="px-btn h-8 px-2.5 text-xs whitespace-nowrap hidden sm:inline-flex items-center"
                    >
                      규칙
                    </button>
                  )}

                  {!displayedRoom && hasActiveLock && activeMatch && (
                    <button
                      type="button"
                      onClick={handleResumeActiveMatch}
                      className="px-btn-gold h-8 px-3 text-xs whitespace-nowrap hidden sm:inline-flex items-center"
                    >
                      게임 이어하기
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      sound.play('click');
                      setMobileChatOpen(true);
                    }}
                    className="lg:hidden px-btn h-8 px-2.5 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <PixelIcon name="chat" className="w-3.5 h-3.5" />
                    채팅
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleSettingsChange((prev) => ({ ...prev, sfxEnabled: !prev.sfxEnabled }))
                    }
                    aria-label={settings.sfxEnabled ? '효과음 끄기' : '효과음 켜기'}
                    className="px-btn h-8 w-8 inline-flex items-center justify-center p-0 shrink-0"
                  >
                    <PixelIcon name={settings.sfxEnabled ? 'volumeOn' : 'volumeOff'} className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.play('click');
                      setProfileOpen(true);
                    }}
                    className="px-btn h-8 px-2.5 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <PixelAvatar avatar={profile.avatar} className="w-5 h-5" />
                    <OverflowText className="max-w-[90px]">{profile.nickname}</OverflowText>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.play('click');
                      setSettingsOpen(true);
                    }}
                    aria-label="설정 열기"
                    className="px-btn h-8 px-2.5 text-xs inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <PixelIcon name="settings" className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">설정</span>
                  </button>
                </div>
              </div>

              {/* Window Body: Main Pane + Right Chat Sidebar */}
              <div className="flex-1 min-h-0 p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 bg-[#F4FAFF]">
                <main className="min-w-0 min-h-0 flex flex-col gap-2.5">
                  {/* Inline status banners for active persisted match */}
                  {isInPersistedMatch && activeMatch && isControlledElsewhere && (
                    <div className="border-2 border-[#B45309] bg-[#FEF9E7] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1F1200] shrink-0">
                      <span className="font-bold">
                        다른 창이나 기기에서 이 게임을 열었습니다. 동시 진행을 막기 위해 일시 정지되었습니다.
                      </span>
                      <button
                        type="button"
                        onClick={handleTakeControl}
                        className="px-btn-gold h-8 px-3 text-xs whitespace-nowrap"
                      >
                        이 창에서 이어하기
                      </button>
                    </div>
                  )}

                  {isInPersistedMatch &&
                    activeMatch &&
                    !isControlledElsewhere &&
                    activeMatch.cancelProposal?.status === 'pending' && (
                      <div className="border-2 border-[#1D446B] bg-[#E6F3FE] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#153452] shrink-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="font-bold">취소 제안 투표 중</span>
                          {activeMatch.seats.filter((s) => !s.isBot).map((seat) => {
                            const v = activeMatch.cancelProposal?.votes[seat.id] ?? 'pending';
                            return (
                              <span key={seat.id} className="tabular-nums">
                                {seat.nickname}:{' '}
                                <strong
                                  className={
                                    v === 'accept'
                                      ? 'text-[#1E6B45]'
                                      : v === 'reject'
                                        ? 'text-[#991B1B]'
                                        : 'text-[#587B9D]'
                                  }
                                >
                                  {v === 'accept' ? '동의' : v === 'reject' ? '거절' : '대기'}
                                </strong>
                              </span>
                            );
                          })}
                        </div>
                        {activeMatch.cancelProposal.proposedBy === uid ? (
                          <button
                            type="button"
                            disabled={exitBusy}
                            onClick={handleWithdrawCancel}
                            className="px-btn h-7 px-2.5 text-[12px] font-bold whitespace-nowrap"
                          >
                            제안 철회
                          </button>
                        ) : (activeMatch.cancelProposal.votes[uid ?? ''] ?? 'pending') === 'pending' ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={exitBusy || !canManageMatch}
                              onClick={() => handleVoteCancel('accept')}
                              className="px-btn-primary h-7 px-2.5 text-[12px] font-bold whitespace-nowrap"
                            >
                              동의
                            </button>
                            <button
                              type="button"
                              disabled={exitBusy || !canManageMatch}
                              onClick={() => handleVoteCancel('reject')}
                              className="px-btn-danger h-7 px-2.5 text-[12px] font-bold whitespace-nowrap"
                            >
                              거절
                            </button>
                          </div>
                        ) : (
                          <span className="text-[12px] font-bold text-[#4C6E91] whitespace-nowrap">
                            응답 완료
                          </span>
                        )}
                      </div>
                    )}

                  {isInPersistedMatch &&
                    activeMatch &&
                    !isControlledElsewhere &&
                    activeMatch.cancelProposal?.status === 'rejected' &&
                    dismissedRejectFor !== activeMatch.cancelAttempts && (
                      <div className="border-2 border-[#B91C1C] bg-[#FEF2F2] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7F1D1D] shrink-0">
                        <span className="font-bold">
                          {activeMatch.cancelProposal.rejectedBy}님이 취소 제안을 거절했습니다. 종료하려면 기권하기를 이용해 주세요.
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setExitModalOpen(true)}
                            className="px-btn-danger h-7 px-2.5 text-[12px] font-bold whitespace-nowrap"
                          >
                            기권하기
                          </button>
                          <button
                            type="button"
                            onClick={() => setDismissedRejectFor(activeMatch.cancelAttempts)}
                            className="px-btn h-7 px-2 text-[12px] whitespace-nowrap"
                          >
                            닫기
                          </button>
                        </div>
                      </div>
                    )}

                  <div className="flex-1 min-h-0 flex flex-col">
                    {renderedPersistedMatch ? (
                      renderedPersistedMatch.game === 'daifugo' ? (
                        <DaifugoGame
                          key={renderedPersistedMatch.matchId}
                          seats={renderedPersistedSeats}
                          isSpectator={!renderedPersistedSeats.some((s) => s.isMe)}
                          canRunBots={isOwnerControlling}
                          canRematch={canRematch}
                          settings={settings}
                          botSpeed={renderedPersistedMatch.botSpeed ?? 'normal'}
                          initialState={renderedPersistedMatch.gameState as SerializedDaifugoState}
                          remoteState={
                            remoteSyncState as SerializedDaifugoState | undefined
                          }
                          remoteSyncKey={remoteSyncKey}
                          paused={gamePaused}
                          onStateChange={handleGameStateChange}
                          onLocalStatEvent={handleLocalStatEvent}
                          onFinishRound={handleCardFinish}
                          canAdvanceRound={renderedPersistedMatch.gameState.phase === 'summary'}
                          onRequestRematch={(next) => {
                            void launchPersistedMatch({
                              roomId: renderedPersistedMatch.roomId,
                              roomCode: renderedPersistedMatch.roomCode,
                              roomTitle: renderedPersistedMatch.roomTitle,
                              game: 'daifugo',
                              maxPlayers: renderedPersistedMatch.maxPlayers,
                              botSpeed: renderedPersistedMatch.botSpeed,
                              seats: renderedPersistedSeats,
                              requireAllReady: false,
                              options: { roundNumber: next.roundNumber, prevClasses: next.prevClasses },
                            }).then((ok) => {
                              if (!ok && !activeMatchIdRef.current && renderedPersistedMatch.roomId) {
                                handleBackToWaiting();
                              }
                            });
                          }}
                          onSystemLog={handleSystemLog}
                          onBackToWaiting={handleBackToWaiting}
                          onToggleHighlight={() =>
                            handleSettingsChange((prev) => ({
                              ...prev,
                              highlightPlayable: !prev.highlightPlayable,
                            }))
                          }
                        />
                      ) : renderedPersistedMatch.game === 'doudizhu' ? (
                        <DoudizhuGame
                          key={renderedPersistedMatch.matchId}
                          seats={renderedPersistedSeats}
                          isSpectator={!renderedPersistedSeats.some((s) => s.isMe)}
                          canRunBots={isOwnerControlling}
                          canRematch={canRematch}
                          settings={settings}
                          botSpeed={renderedPersistedMatch.botSpeed ?? 'normal'}
                          initialState={renderedPersistedMatch.gameState as SerializedDoudizhuState}
                          remoteState={
                            remoteSyncState as SerializedDoudizhuState | undefined
                          }
                          remoteSyncKey={remoteSyncKey}
                          paused={gamePaused}
                          onStateChange={handleGameStateChange}
                          onLocalStatEvent={handleLocalStatEvent}
                          onFinishMatch={handleCardFinish}
                          canAdvanceRound={renderedPersistedMatch.gameState.phase === 'summary'}
                          onRequestRematch={(nextGameId) => {
                            void launchPersistedMatch({
                              roomId: renderedPersistedMatch.roomId,
                              roomCode: renderedPersistedMatch.roomCode,
                              roomTitle: renderedPersistedMatch.roomTitle,
                              game: 'doudizhu',
                              maxPlayers: renderedPersistedMatch.maxPlayers,
                              botSpeed: renderedPersistedMatch.botSpeed,
                              seats: renderedPersistedSeats,
                              requireAllReady: false,
                              options: { gameId: nextGameId },
                            }).then((ok) => {
                              if (!ok && !activeMatchIdRef.current && renderedPersistedMatch.roomId) {
                                handleBackToWaiting();
                              }
                            });
                          }}
                          onSystemLog={handleSystemLog}
                          onBackToWaiting={handleBackToWaiting}
                          onToggleHighlight={() =>
                            handleSettingsChange((prev) => ({
                              ...prev,
                              highlightPlayable: !prev.highlightPlayable,
                            }))
                          }
                        />
                      ) : renderedPersistedMatch.game === 'onecard' ? (
                        <OneCardGame
                          key={renderedPersistedMatch.matchId}
                          seats={renderedPersistedSeats}
                          isSpectator={!renderedPersistedSeats.some((s) => s.isMe)}
                          canRunBots={isOwnerControlling}
                          canRematch={canRematch}
                          settings={settings}
                          botSpeed={renderedPersistedMatch.botSpeed ?? 'normal'}
                          initialState={renderedPersistedMatch.gameState as SerializedOneCardState}
                          remoteState={
                            remoteSyncState as SerializedOneCardState | undefined
                          }
                          remoteSyncKey={remoteSyncKey}
                          paused={gamePaused}
                          onStateChange={handleGameStateChange}
                          onLocalStatEvent={handleLocalStatEvent}
                          onFinishMatch={handleCardFinish}
                          onRequestRematch={(nextGameId) => {
                            void launchPersistedMatch({
                              roomId: renderedPersistedMatch.roomId,
                              roomCode: renderedPersistedMatch.roomCode,
                              roomTitle: renderedPersistedMatch.roomTitle,
                              game: 'onecard',
                              maxPlayers: renderedPersistedMatch.maxPlayers,
                              botSpeed: renderedPersistedMatch.botSpeed,
                              seats: renderedPersistedSeats,
                              requireAllReady: false,
                              options: { gameId: nextGameId },
                            }).then((ok) => {
                              if (!ok && !activeMatchIdRef.current && renderedPersistedMatch.roomId) {
                                handleBackToWaiting();
                              }
                            });
                          }}
                          onSystemLog={handleSystemLog}
                          onBackToWaiting={handleBackToWaiting}
                          onToggleHighlight={() =>
                            handleSettingsChange((prev) => ({
                              ...prev,
                              highlightPlayable: !prev.highlightPlayable,
                            }))
                          }
                        />
                      ) : renderedPersistedMatch.game === 'eggboom' ? (
                        <EggBoomGame key={renderedPersistedMatch.matchId} matchId={renderedPersistedMatch.matchId}
                          state={renderedPersistedMatch.gameState as EggState} revision={renderedPersistedMatch.revision}
                          seats={renderedPersistedSeats} host={renderedPersistedMatch.ownerId === uid}
                          paused={gamePaused || !canManageMatch} onAction={canManageMatch ? handleEggAction : undefined}
                          onBackToWaiting={handleBackToWaiting} />
                      ) : renderedPersistedMatch.game === 'blindauction' ? (
                        <BlindAuctionGame key={renderedPersistedMatch.matchId} matchId={renderedPersistedMatch.matchId}
                          state={renderedPersistedMatch.gameState as BlindState} revision={renderedPersistedMatch.revision}
                          seats={renderedPersistedSeats} host={renderedPersistedMatch.ownerId === uid}
                          paused={gamePaused || !canManageMatch} onAction={canManageMatch ? handleBlindAction : undefined}
                          onBackToWaiting={handleBackToWaiting} />
                      ) : renderedPersistedMatch.game === 'yut' ? (
                        <YutGame key={renderedPersistedMatch.matchId}
                          state={renderedPersistedMatch.gameState as YutState} revision={renderedPersistedMatch.revision}
                          seats={renderedPersistedSeats} canAct={canManageMatch} canRunBots={isOwnerControlling}
                          botSpeed={renderedPersistedMatch.botSpeed} paused={gamePaused}
                          onAction={handleYutAction} onBackToWaiting={handleBackToWaiting} />
                      ) : (
                        <YachtGame
                          key={renderedPersistedMatch.matchId}
                          seats={renderedPersistedSeats}
                          isSpectator={!renderedPersistedSeats.some((s) => s.isMe)}
                          canRunBots={isOwnerControlling}
                          canRematch={canRematch}
                          botSpeed={renderedPersistedMatch.botSpeed ?? 'normal'}
                          initialState={renderedPersistedMatch.gameState as SerializedYachtState}
                          remoteState={
                            remoteSyncState as SerializedYachtState | undefined
                          }
                          remoteSyncKey={remoteSyncKey}
                          paused={gamePaused}
                          onStateChange={handleGameStateChange}
                          onFinishMatch={handleYachtFinish}
                          onRequestRematch={(nextGameId) => {
                            void launchPersistedMatch({
                              roomId: renderedPersistedMatch.roomId,
                              roomCode: renderedPersistedMatch.roomCode,
                              roomTitle: renderedPersistedMatch.roomTitle,
                              game: 'yacht',
                              maxPlayers: renderedPersistedMatch.maxPlayers,
                              botSpeed: renderedPersistedMatch.botSpeed,
                              seats: renderedPersistedSeats,
                              requireAllReady: false,
                              options: { gameId: nextGameId },
                            }).then((ok) => {
                              if (!ok && !activeMatchIdRef.current && renderedPersistedMatch.roomId) {
                                handleBackToWaiting();
                              }
                            });
                          }}
                          onSystemLog={handleSystemLog}
                          onBackToWaiting={handleBackToWaiting}
                        />
                      )
                    ) : activeRoom ? (
                      activeRoom.status === 'waiting' ? (
                        <WaitingRoomView
                          room={activeRoom}
                          isSpectator={isSpectator}
                          onAddBot={handleAddBot}
                          onRemoveBot={handleRemoveBot}
                          onToggleReady={handleToggleReady}
                          onToggleSpectator={handleToggleSpectator}
                          onChangeBotSpeed={handleChangeRoomBotSpeed}
                          onStartGame={handleStartGame}
                          onInviteFriends={handleOpenInvitePicker}
                          onOpenRules={() => setRulesGame(activeRoom.game)}
                          onLeave={handleLeaveOrExit}
                        />
                      ) : spectatedMatch && isSpectator ? (
                        spectatedMatch.game === 'daifugo' ? (
                          <DaifugoGame
                            key={`spec-${spectatedMatch.matchId}`}
                            seats={hydrateSeats(spectatedMatch.seats, uid ?? '')}
                            isSpectator={true}
                            canRunBots={false}
                            canRematch={false}
                            settings={settings}
                            botSpeed={spectatedMatch.botSpeed ?? displayedRoom?.botSpeed ?? 'normal'}
                            initialState={spectatedMatch.gameState as SerializedDaifugoState}
                            remoteState={spectatedMatch.gameState as SerializedDaifugoState}
                            remoteSyncKey={spectatedSyncKey}
                            onFinishRound={() => undefined}
                            onSystemLog={() => undefined}
                            onBackToWaiting={handleBackToWaiting}
                            onToggleHighlight={() => undefined}
                          />
                        ) : spectatedMatch.game === 'doudizhu' ? (
                          <DoudizhuGame
                            key={`spec-${spectatedMatch.matchId}`}
                            seats={hydrateSeats(spectatedMatch.seats, uid ?? '')}
                            isSpectator={true}
                            canRunBots={false}
                            canRematch={false}
                            settings={settings}
                            botSpeed={spectatedMatch.botSpeed ?? displayedRoom?.botSpeed ?? 'normal'}
                            initialState={spectatedMatch.gameState as SerializedDoudizhuState}
                            remoteState={spectatedMatch.gameState as SerializedDoudizhuState}
                            remoteSyncKey={spectatedSyncKey}
                            onFinishMatch={() => undefined}
                            onSystemLog={() => undefined}
                            onBackToWaiting={handleBackToWaiting}
                            onToggleHighlight={() => undefined}
                          />
                        ) : spectatedMatch.game === 'onecard' ? (
                          <OneCardGame
                            key={`spec-${spectatedMatch.matchId}`}
                            seats={hydrateSeats(spectatedMatch.seats, uid ?? '')}
                            isSpectator={true}
                            canRunBots={false}
                            canRematch={false}
                            settings={settings}
                            botSpeed={spectatedMatch.botSpeed ?? displayedRoom?.botSpeed ?? 'normal'}
                            initialState={spectatedMatch.gameState as SerializedOneCardState}
                            remoteState={spectatedMatch.gameState as SerializedOneCardState}
                            remoteSyncKey={spectatedSyncKey}
                            onFinishMatch={() => undefined}
                            onSystemLog={() => undefined}
                            onBackToWaiting={handleBackToWaiting}
                            onToggleHighlight={() => undefined}
                          />
                        ) : spectatedMatch.game === 'eggboom' ? (
                          <EggBoomGame key={spectatedMatch.matchId} matchId={spectatedMatch.matchId}
                            state={spectatedMatch.gameState as EggState} revision={spectatedMatch.revision}
                            seats={hydrateSeats(spectatedMatch.seats, '')} onBackToWaiting={handleBackToWaiting} />
                        ) : spectatedMatch.game === 'blindauction' ? (
                          <BlindAuctionGame key={spectatedMatch.matchId} matchId={spectatedMatch.matchId}
                            state={spectatedMatch.gameState as BlindState} revision={spectatedMatch.revision}
                            seats={hydrateSeats(spectatedMatch.seats, '')} onBackToWaiting={handleBackToWaiting} />
                        ) : spectatedMatch.game === 'yut' ? (
                          <YutGame key={spectatedMatch.matchId} state={spectatedMatch.gameState as YutState}
                            revision={spectatedMatch.revision} seats={hydrateSeats(spectatedMatch.seats, uid ?? '')}
                            onBackToWaiting={handleBackToWaiting} />
                        ) : (
                          <YachtGame
                            key={`spec-${spectatedMatch.matchId}`}
                            seats={hydrateSeats(spectatedMatch.seats, uid ?? '')}
                            isSpectator={true}
                            canRunBots={false}
                            canRematch={false}
                            botSpeed={spectatedMatch.botSpeed ?? displayedRoom?.botSpeed ?? 'normal'}
                            initialState={spectatedMatch.gameState as SerializedYachtState}
                            remoteState={spectatedMatch.gameState as SerializedYachtState}
                            remoteSyncKey={spectatedSyncKey}
                            onFinishMatch={() => undefined}
                            onSystemLog={() => undefined}
                            onBackToWaiting={handleBackToWaiting}
                          />
                        )
                      ) : (
                        <div className="px-panel flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                          <p className="text-xs font-bold text-[#173758]">
                            경기 화면을 불러오는 중입니다...
                          </p>
                          <button
                            type="button"
                            onClick={handleLeaveOrExit}
                            className="px-btn h-9 px-4 text-xs font-bold"
                          >
                            로비로 나가기
                          </button>
                        </div>
                      )
                    ) : activeTab === 'ranking' ? (
                      <LeaderboardView
                        entries={leaderboardEntries}
                        onInspectUser={(entry) => {
                          sound.play('click');
                          if (entry.isMe) setProfileOpen(true);
                          else setInspectedUser(entry);
                        }}
                      />
                    ) : (
                      <LobbyView
                        key={activeTab === 'games' ? selectedGame ?? 'games' : 'lobby'}
                        focusedGame={activeTab === 'games' ? selectedGame : null}
                        showGameCatalog={activeTab === 'games' && selectedGame === null}
                        rooms={rooms}
                        profile={profile}
                        activeMatchBanner={activeMatchBanner}
                        onResumeActiveMatch={handleResumeActiveMatch}
                        onOpenActiveMatchExit={() => {
                          sound.play('click');
                          setExitModalOpen(true);
                        }}
                        onSelectGame={setSelectedGame}
                        onOpenGameCatalog={() => setSelectedGame(null)}
                        onOpenCreateRoom={(g) => {
                          if (hasActiveLock || startingMatch) {
                            showToast('진행 중인 게임을 먼저 종료해 주세요.');
                            return;
                          }
                          sound.play('click');
                          setCreateRoomGame(g ?? null);
                        }}
                        onQuickPlay={handleQuickPlay}
                        onJoinRoom={handleJoinRoom}
                        onOpenRules={(g) => {
                          sound.play('click');
                          setRulesGame(g);
                        }}
                      />
                    )}
                  </div>
                </main>

                {/* Desktop Persistent Chat Sidebar */}
                <div className="hidden lg:block min-h-0 h-full">
                  <ChatSidebar
                    channelLabel={displayedRoom ? `방 채팅 #${displayedRoom.code}` : '실시간 전체 채팅'}
                    messages={channelMessages}
                    onSendMessage={handleSendMessage}
                    onlineUsers={onlineUsers}
                    me={profile}
                    activeRoom={displayedRoom}
                    friendships={friendships}
                    allUsers={leaderboardEntries}
                    friendBusyId={friendBusyId}
                    onSendFriendRequest={(target) => void handleSendFriendRequest(target)}
                    onAcceptFriendRequest={(id) => void handleAcceptFriendRequest(id)}
                    onRemoveFriend={(id) => void handleRemoveFriend(id)}
                    onInspectUser={(u) => {
                      sound.play('click');
                      if (u.isMe) setProfileOpen(true);
                      else setInspectedUser({ ...u, avatarStyle: u.avatarStyle ?? leaderboardEntries.find((entry) => entry.id === u.id)?.avatarStyle });
                    }}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Mobile Chat Drawer */}
      {isSignedInReady && mobileChatOpen && !minimized && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-[#102942]/45 flex justify-end"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileChatOpen(false);
          }}
        >
          <div className="w-[min(340px,92vw)] h-full bg-[#F4FAFF] p-3 border-l-2 border-[#335A82]">
            <ChatSidebar
              channelLabel={displayedRoom ? `방 채팅 #${displayedRoom.code}` : '실시간 전체 채팅'}
              messages={channelMessages}
              onSendMessage={handleSendMessage}
              onlineUsers={onlineUsers}
              me={profile}
              activeRoom={displayedRoom}
              friendships={friendships}
              allUsers={leaderboardEntries}
              friendBusyId={friendBusyId}
              onSendFriendRequest={(target) => void handleSendFriendRequest(target)}
              onAcceptFriendRequest={(id) => void handleAcceptFriendRequest(id)}
              onRemoveFriend={(id) => void handleRemoveFriend(id)}
              onInspectUser={(u) => {
                sound.play('click');
                setMobileChatOpen(false);
                if (u.isMe) setProfileOpen(true);
                else setInspectedUser({ ...u, avatarStyle: u.avatarStyle ?? leaderboardEntries.find((entry) => entry.id === u.id)?.avatarStyle });
              }}
              onCloseMobile={() => setMobileChatOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      {createRoomGame !== undefined && (
        <CreateRoomModal
          initialGame={createRoomGame ?? 'daifugo'}
          lockGame={createRoomGame !== null}
          defaultNickname={profile.nickname}
          onClose={() => setCreateRoomGame(undefined)}
          onCreate={handleCreateRoom}
        />
      )}

      {passwordTarget && (
        <PasswordModal
          room={passwordTarget.room}
          onClose={() => setPasswordTarget(null)}
          onSubmit={async (pw) => {
            const target = passwordTarget;
            const ok = await enterRoomInternal(target.room, target.asSpectator, pw);
            if (ok) setPasswordTarget(null);
            return ok;
          }}
        />
      )}

      {(profileSetupRequired || profileOpen) && (
        <ProfileModal
          firstProfile={profileSetupRequired}
          profile={profile}
          history={history}
          accountEmail={fbUser?.email}
          avatarWallet={avatarWallet}
          isAdmin={isAdmin}
          onSave={handleSaveProfile}
          onPurchaseAvatarItem={handlePurchaseAvatarItem}
          onResetStats={handleResetStats}
          onSignOut={handleSignOut}
          onClose={() => setProfileOpen(false)}
        />
      )}

      {invitePickerOpen && invitationRoom && (
        <InviteFriendsModal
          friends={invitationFriends.map((friend) => ({
            ...friend, online: invitationClock - (friendPresence[friend.id] ?? 0) < ONLINE_WINDOW_MS,
          }))}
          onClose={() => setInvitePickerOpen(false)}
          onSend={handleSendRoomInvitations}
        />
      )}
      {accountReady && uid && (
        <RoomInvitationPopups
          invitation={incomingInvitation}
          notice={invitationNotice}
          busy={invitationBusy}
          onAccept={() => { if (incomingInvitation) void handleRoomInvitation(incomingInvitation, true); }}
          onDismiss={() => { if (incomingInvitation) void handleRoomInvitation(incomingInvitation, false); }}
          onCloseNotice={() => setInvitationNotice(null)}
        />
      )}

      {inspectedUser && (() => {
        const targetId = inspectedUser.id;
        const fid = uid && targetId && targetId !== uid ? getFriendshipId(uid, targetId) : null;
        const relation = fid ? friendships.find((f) => f.id === fid) : undefined;
        const friendStatus: 'none' | 'incoming' | 'outgoing' | 'accepted' = !relation
          ? 'none'
          : relation.status === 'accepted'
            ? 'accepted'
            : relation.addresseeId === uid
              ? 'incoming'
              : 'outgoing';
        const isBusy = Boolean(friendBusyId && (friendBusyId === targetId || friendBusyId === fid));
        return (
          <UserInspectModal
            user={inspectedUser}
            friendStatus={friendStatus}
            friendBusy={isBusy}
            onSendFriendRequest={
              targetId
                ? () =>
                    void handleSendFriendRequest({
                      id: targetId,
                      nickname: inspectedUser.nickname,
                      avatar: inspectedUser.avatar,
                    })
                : undefined
            }
            onAcceptFriendRequest={fid ? () => void handleAcceptFriendRequest(fid) : undefined}
            onDeclineOrRemoveFriend={
              fid
                ? () =>
                    void handleRemoveFriend(
                      fid,
                      friendStatus === 'accepted'
                        ? '친구를 삭제했습니다.'
                        : friendStatus === 'incoming'
                          ? '친구 요청을 거절했습니다.'
                          : '친구 요청을 취소했습니다.'
                    )
                : undefined
            }
            onClose={() => setInspectedUser(null)}
          />
        );
      })()}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {rulesGame && <RulesModal game={rulesGame} onClose={() => setRulesGame(null)} />}
      {doudizhuStart && (
        <DoudizhuRoundsModal
          onClose={() => setDoudizhuStart(null)}
          onStart={(doudizhuRounds) => {
            setDoudizhuStart(null);
            void launchPersistedMatch({
              ...doudizhuStart, options: { ...doudizhuStart.options, doudizhuRounds },
            });
          }}
        />
      )}

      {leaveModalOpen && isInPersistedMatch && (
        <LeaveGameModal
          busy={exitBusy}
          onClose={() => { if (!exitBusy) setLeaveModalOpen(false); }}
          onLeave={handlePeekLobby}
        />
      )}

      {exitModalOpen && activeMatch && activeMatch.status === 'playing' && (
        <GameExitModal
          match={activeMatch}
          currentUid={uid ?? ''}
          busy={exitBusy}
          canManageMatch={canManageMatch}
          onContinue={() => {
            if (!exitBusy) setExitModalOpen(false);
          }}
          cancelProposalsLeft={cancelProposalsLeft}
          onProposeCancel={handleProposeCancel}
          onWithdrawCancel={handleWithdrawCancel}
          onVoteCancel={handleVoteCancel}
          onForfeit={handleForfeit}
        />
      )}

      {matchResult && <MatchResultPopup result={matchResult} onDismiss={dismissMatchResult} />}
      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 border-2 border-[#1D446B] bg-[#1F4F7E] text-white text-xs font-bold shadow-[3px_3px_0_rgba(16,38,61,0.35)] whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
