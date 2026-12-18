import { OverflowText } from './components/OverflowText';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { ChatSidebar } from './components/ChatSidebar';
import { DaifugoGame } from './components/games/DaifugoGame';
import { DoudizhuGame } from './components/games/DoudizhuGame';
import { YachtGame } from './components/games/YachtGame';
import { LeaderboardView } from './components/LeaderboardView';
import { LobbyView } from './components/LobbyView';
import {
  CreateRoomModal,
  GameExitModal,
  LeaveGameModal,
  PasswordModal,
  ProfileModal,
  RulesModal,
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
  INITIAL_CHAT,
  INITIAL_LEADERBOARD,
  INITIAL_ONLINE_USERS,
  INITIAL_ROOMS,
  LOBBY_REPLIES,
  nowTimeLabel,
  ROOM_REPLIES,
} from './data/seed';
import { auth, db, googleProvider, handleFirestoreError, isQuotaError, OperationType } from './firebase';
import {
  AVATAR_ITEM_PRICE, AvatarItemId, AvatarStyle, AvatarWallet, EMPTY_AVATAR_WALLET, readAvatarWallet, sanitizeAvatarStyle,
} from './types/avatar';
import {
  claimMatchControl,
  CancelProposalLimitError,
  MatchControlLostError,
  concludeMatchTransaction,
  ensureUserAccount,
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
  startMatchTransaction,
  updateCancelProposal,
  updateUserProfile,
  updateUserSettings,
} from './services/matchService';
import {
  AvatarId,
  BotSpeed,
  ChatMessage,
  DaifugoResultPayload,
  DoudizhuResultPayload,
  GAME_META,
  GameRoom,
  GameType,
  LeaderboardEntry,
  MainTab,
  MatchRecord,
  PlayerStats,
  RoomSeat,
  UserProfile,
  UserSettings,
  YachtResultPayload,
} from './types/game';
import {
  CancelProposal,
  CancelVote,
  createInitialGameState,
  describeMatchProgress,
  evaluateBotCancelVote,
  hydrateSeats,
  CANCEL_WINDOW_MS,
  remainingCancelProposals,
  MatchDoc,
  SerializedDaifugoState,
  SerializedDoudizhuState,
  SerializedGameState,
  SerializedYachtState,
  UserAccountDoc,
} from './types/match';
import { sound } from './utils/sound';

function createTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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
  const viewingActiveMatch = viewedMatchId !== null && viewedMatchId === activeMatchId;
  const [completedView, setCompletedView] = useState<{ match: MatchDoc; seats: RoomSeat[] } | null>(null);
  const [remoteSyncState, setRemoteSyncState] = useState<SerializedGameState | null>(null);
  const [remoteSyncKey, setRemoteSyncKey] = useState(0);
  const [dismissedRejectFor, setDismissedRejectFor] = useState<number>(-1);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [cancelQuota, setCancelQuota] = useState<UserAccountDoc['cancelQuota']>();
  const [quotaClock, setQuotaClock] = useState(Date.now);
  const [exitBusy, setExitBusy] = useState(false);
  const [startingMatch, setStartingMatch] = useState(false);

  // Local rooms (waiting rooms & spectator bot matches) & chat
  const [rooms, setRooms] = useState<GameRoom[]>(INITIAL_ROOMS);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_CHAT);
  const [activeTab, setActiveTab] = useState<MainTab>('lobby');
  const [selectedGame, setSelectedGame] = useState<GameType | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomSessionKey, setRoomSessionKey] = useState(1);

  // OS window state
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // Modals
  const [createRoomGame, setCreateRoomGame] = useState<GameType | null | undefined>(undefined);
  const [passwordTarget, setPasswordTarget] = useState<{ room: GameRoom; asSpectator: boolean } | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarWallet, setAvatarWallet] = useState(EMPTY_AVATAR_WALLET);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rulesGame, setRulesGame] = useState<GameType | null>(null);
  const [inspectedUser, setInspectedUser] = useState<{
    nickname: string;
    avatar: AvatarId;
    avatarStyle?: AvatarStyle;
    stats: PlayerStats;
    isMe?: boolean;
  } | null>(null);

  // Toast & internal refs
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const botReplyTimerRef = useRef<number | null>(null);
  const settingsRef = useRef(DEFAULT_SETTINGS);
  const savedSettingsRef = useRef(DEFAULT_SETTINGS);
  const pendingSettingsRef = useRef<UserSettings | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ matchId: string; state: SerializedGameState } | null>(null);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);
  const activeMatchRef = useRef<MatchDoc | null>(null);
  const profileRef = useRef<UserProfile>(profile);
  const claimedMatchRef = useRef<string | null>(null);
  const localRevisionRef = useRef<number>(0);
  const concludingMatchIdRef = useRef<string | null>(null);
  const receivedInitialAccountRef = useRef(false);
  const startingMatchRef = useRef<boolean>(false);
  const nextRoomCodeRef = useRef(107);

  activeMatchRef.current = activeMatch;
  profileRef.current = profile;

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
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

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (botReplyTimerRef.current) window.clearTimeout(botReplyTimerRef.current);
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
        setActiveMatchId(null);
        setActiveMatch(null);
        setViewedMatchId(null);
        setCompletedView(null);
        setActiveRoomId(null);
        setExitModalOpen(false);
        setLeaveModalOpen(false);
        setProfileOpen(false);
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
        await ensureUserAccount(fbUser);
        if (cancelled) return;
        const [hist, lb] = await Promise.all([fetchUserHistory(uid), fetchLeaderboard()]);
        if (cancelled) return;
        setHistory(hist);
        setRemoteLeaderboard(lb);
        setAccountReady(true);

        const userPath = `users/${uid}`;
        unsubUser = onSnapshot(
          doc(db, 'users', uid),
          { includeMetadataChanges: true },
          (snap) => {
            if (!snap.exists()) return;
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

  const quotaResetAt = cancelQuota?.startedAt.toMillis();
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
    if (!pending || concludingMatchIdRef.current === pending.matchId) return true;
    const current = activeMatchRef.current;
    if (!current || current.matchId !== pending.matchId || current.status !== 'playing') return true;
    if (current.controllerId !== tabIdRef.current) return true;

    const expectedRevision = Math.max(localRevisionRef.current, current.revision);
    inFlightSaveRef.current = saveMatchState(pending.matchId, pending.state, expectedRevision, tabIdRef.current)
      .then((revision) => {
        if (activeMatchRef.current?.matchId !== pending.matchId) return true;
        if (revision === null) {
          cancelPendingSave();
        } else {
          localRevisionRef.current = Math.max(localRevisionRef.current, revision);
        }
        return true;
      })
      .catch((error) => {
        const latest = activeMatchRef.current;
        if (
          latest?.matchId !== pending.matchId || latest.status !== 'playing' ||
          latest.controllerId !== tabIdRef.current || concludingMatchIdRef.current === pending.matchId
        ) return true;
        pendingSaveRef.current ??= pending;
        showMatchActionError(error, '게임을 저장하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.');
        return false;
      })
      .finally(() => {
        inFlightSaveRef.current = null;
      });
    return inFlightSaveRef.current;
  }, [cancelPendingSave, showMatchActionError]);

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
        const previous = activeMatchRef.current;
        activeMatchRef.current = data;
        setActiveMatch(data);
        if (data.status !== 'playing') {
          cancelPendingSave();
          return;
        }

        if (claimedMatchRef.current !== activeMatchId) {
          localRevisionRef.current = data.revision;
          setRemoteSyncState(null);
          setDismissedRejectFor(-1);
          return;
        }

        const controllerChanged = previous?.matchId === data.matchId && previous.controllerId !== data.controllerId;
        if (data.controllerId !== tabIdRef.current) {
          cancelPendingSave();
        }
        if (controllerChanged || (data.controllerId !== tabIdRef.current && data.revision > localRevisionRef.current)) {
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
  }, [accountReady, uid, activeMatchId, cancelPendingSave, surfaceAsyncError]);

  // 5. Claim controlling tab outside onSnapshot on initial open/resume
  const currentMatchId = activeMatch?.matchId ?? null;
  const currentMatchStatus = activeMatch?.status ?? null;
  const currentMatchController = activeMatch?.controllerId ?? null;

  useEffect(() => {
    if (!uid || !currentMatchId || currentMatchStatus !== 'playing' || !viewingActiveMatch) return;
    if (claimedMatchRef.current === currentMatchId) return;
    claimedMatchRef.current = currentMatchId;
    if (currentMatchController !== tabIdRef.current) {
      claimMatchControl(currentMatchId, tabIdRef.current).catch((err) => {
        if (activeMatchRef.current?.matchId !== currentMatchId || activeMatchRef.current.status !== 'playing') return;
        showMatchActionError(err, '게임을 이어받지 못했습니다. 다시 시도해 주세요.');
      });
    }
  }, [uid, currentMatchId, currentMatchStatus, currentMatchController, viewingActiveMatch, showMatchActionError]);

  const isControlledElsewhere = Boolean(
    activeMatch &&
      activeMatch.status === 'playing' &&
      viewingActiveMatch &&
      activeMatch.controllerId !== tabIdRef.current
  );

  const handleTakeControl = useCallback(async () => {
    if (!activeMatch || activeMatch.status !== 'playing') return;
    sound.play('click');
    try {
      if (await claimMatchControl(activeMatch.matchId, tabIdRef.current)) {
        showToast('이 창에서 게임을 이어받았습니다.');
      }
    } catch (err) {
      showMatchActionError(err, '게임을 이어받지 못했습니다. 다시 시도해 주세요.');
    }
  }, [activeMatch, showToast, showMatchActionError]);

  // Chat helper
  const appendSystemMessage = useCallback((channel: string, text: string) => {
    setMessages((prev) => [
      ...prev,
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
  }, []);

  // 6. Save live game state callback from Daifugo/Doudizhu/Yacht
  const handleGameStateChange = useCallback(
    (nextState: SerializedGameState, urgent: boolean) => {
      const current = activeMatchRef.current;
      if (!uid || !current || current.status !== 'playing') return;
      if (current.controllerId !== tabIdRef.current) return;
      if (concludingMatchIdRef.current === current.matchId) return;

      pendingSaveRef.current = { matchId: current.matchId, state: nextState };
      const myIdx = current.seats.findIndex((s) => !s.isBot && s.id === uid);
      const isNowMyTurn = myIdx >= 0 && nextState.turnIndex === myIdx;

      if (urgent || isNowMyTurn) {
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

  // 7. Sequential bot voting when a cancel proposal is pending
  const cancelProposalStatus = activeMatch?.cancelProposal?.status ?? null;
  const cancelVotesKey = activeMatch?.cancelProposal
    ? JSON.stringify(activeMatch.cancelProposal.votes)
    : '';

  useEffect(() => {
    if (!uid || !activeMatch || activeMatch.status !== 'playing') return;
    if (activeMatch.controllerId !== tabIdRef.current) return;
    if (concludingMatchIdRef.current === activeMatch.matchId) return;
    const proposal = activeMatch.cancelProposal;
    if (!proposal || proposal.status !== 'pending') return;

    const pendingBotIdx = activeMatch.seats.findIndex(
      (s) => s.isBot && (proposal.votes[s.id] ?? 'pending') === 'pending'
    );
    if (pendingBotIdx < 0) return;

    const botSeat = activeMatch.seats[pendingBotIdx];
    const timer = window.setTimeout(async () => {
      const latest = activeMatchRef.current;
      if (!latest || latest.status !== 'playing' || latest.matchId !== activeMatch.matchId) return;
      if (latest.controllerId !== tabIdRef.current) return;
      const latestProp = latest.cancelProposal;
      if (!latestProp || latestProp.status !== 'pending') return;

      const decision = evaluateBotCancelVote(latest, pendingBotIdx);
      const nextVotes: Record<string, CancelVote> = { ...latestProp.votes, [botSeat.id]: decision };

      try {
        if (decision === 'reject') {
          const rejected: CancelProposal = {
            ...latestProp,
            votes: nextVotes,
            status: 'rejected',
            rejectedBy: botSeat.nickname,
          };
          await updateCancelProposal(latest.matchId, rejected, tabIdRef.current);
          setDismissedRejectFor(-1);
          sound.play('pass');
          appendSystemMessage(latest.matchId, `${botSeat.nickname}님이 경기 취소 제안을 거절했습니다.`);
          showToast(`${botSeat.nickname}님이 취소 제안을 거절했습니다.`);
          return;
        }

        appendSystemMessage(latest.matchId, `${botSeat.nickname}님이 경기 취소에 동의했습니다.`);
        const allAccepted = latest.seats.every((s) => nextVotes[s.id] === 'accept');
        if (allAccepted) {
          cancelPendingSave();
          concludingMatchIdRef.current = latest.matchId;
          const playedAtLabel = `오늘 ${nowTimeLabel()}`;
          const accepted: CancelProposal = {
            ...latestProp,
            votes: nextVotes,
            status: 'accepted',
            rejectedBy: null,
          };
          const res = await concludeMatchTransaction({
            uid,
            matchId: latest.matchId,
            status: 'cancelled',
            endReason: 'mutual_cancel',
            cancelProposal: accepted,
            cancelAttempts: latest.cancelAttempts,
            revision: Math.max(localRevisionRef.current, latest.revision),
            controllerId: tabIdRef.current,
            historyEntry: {
              game: latest.game,
              result: 'cancelled',
              summary: '합의 취소 (무효)',
              detail: '참가자 전원 동의 · 전적 미반영',
              playedAtLabel,
            },
          });
          if (!res.alreadyConcluded && res.recordId) {
            setHistory((prev) => [
              {
                id: res.recordId!,
                game: latest.game,
                result: 'cancelled',
                summary: '합의 취소 (무효)',
                detail: '참가자 전원 동의 · 전적 미반영',
                playedAt: playedAtLabel,
              },
              ...prev,
            ]);
          }
          setExitModalOpen(false);
          setExitBusy(false);
          sound.play('clear');
          showToast('참가자 전원 동의로 경기가 무효 처리되었습니다.');
        } else {
          await updateCancelProposal(
            latest.matchId,
            { ...latestProp, votes: nextVotes },
            tabIdRef.current
          );
        }
      } catch (err) {
        if (concludingMatchIdRef.current === latest.matchId) concludingMatchIdRef.current = null;
        if (activeMatchRef.current?.status === 'playing') {
          showMatchActionError(err, '취소 제안을 처리하지 못했습니다. 다시 시도해 주세요.');
        }
      }
    }, 650);

    return () => window.clearTimeout(timer);
  }, [
    uid,
    activeMatch,
    cancelProposalStatus,
    cancelVotesKey,
    appendSystemMessage,
    cancelPendingSave,
    showToast,
    showMatchActionError,
  ]);

  // Auth actions
  const handleSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      sound.play('join');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('로그인 창이 닫혔습니다. 다시 시도해 주세요.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('브라우저에서 팝업이 차단되었습니다. 팝업을 허용해 주세요.');
      } else {
        setAuthError('Google 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    if (!(await flushPendingSave())) return;
    setProfileOpen(false);
    await signOut(auth);
    showToast('로그아웃되었습니다.');
  }, [flushPendingSave, showToast]);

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
  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  const isInPersistedMatch = Boolean(
    viewingActiveMatch && activeMatch?.matchId === activeMatchId && activeMatch.status === 'playing'
  );
  const storedSeats = activeMatch?.seats;
  const persistedSeats = useMemo(
    () => storedSeats && uid
      ? hydrateSeats(storedSeats, uid).map((seat) =>
          seat.isMe ? { ...seat, avatar: profile.avatar, avatarStyle: profile.avatarStyle } : seat
        )
      : [],
    [storedSeats, uid, profile.avatar, profile.avatarStyle]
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
        allowSpectators: false,
        seats: persistedSeats,
        spectators: [],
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
        allowSpectators: false,
        seats: completedView.seats,
        spectators: [],
      };
    }
    return activeRoom;
  }, [isInPersistedMatch, activeMatch, persistedSeats, completedView, activeRoom]);
  const gameSettings = useMemo(
    () => displayedRoom?.botSpeed ? { ...settings, botSpeed: displayedRoom.botSpeed } : settings,
    [displayedRoom?.botSpeed, settings]
  );

  const gameOnScreen = !minimized && displayedRoom?.status === 'playing' ? displayedRoom.game : null;
  useEffect(() => {
    document.title = gameOnScreen ? `${GAME_META[gameOnScreen].name} · 조각` : '조각';
  }, [gameOnScreen]);

  const isSpectator = useMemo(() => {
    if (isInPersistedMatch || completedView) return false;
    return Boolean(activeRoom && activeRoom.spectators.some((s) => s.isMe));
  }, [isInPersistedMatch, completedView, activeRoom]);

  const hasActiveLock = Boolean(activeMatchId);
  const currentChannel = displayedRoom ? displayedRoom.id : 'lobby';
  const channelMessages = useMemo(
    () => messages.filter((m) => m.channel === currentChannel),
    [messages, currentChannel]
  );

  const leaderboardEntries: LeaderboardEntry[] = useMemo(() => {
    const map = new Map<string, LeaderboardEntry>();
    for (const entry of INITIAL_LEADERBOARD) {
      map.set(entry.id, entry);
    }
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
      sound.play('chat');
      const channel = currentChannel;
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          channel,
          senderId: profile.id,
          senderName: profile.nickname,
          senderAvatar: profile.avatar,
          text,
          timestamp: nowTimeLabel(),
          isMe: true,
        },
      ]);

      if (botReplyTimerRef.current) window.clearTimeout(botReplyTimerRef.current);
      botReplyTimerRef.current = window.setTimeout(() => {
        if (channel === 'lobby') {
          const speaker = INITIAL_ONLINE_USERS[Math.floor(Math.random() * INITIAL_ONLINE_USERS.length)];
          const reply = LOBBY_REPLIES[Math.floor(Math.random() * LOBBY_REPLIES.length)];
          setMessages((prev) => [
            ...prev,
            {
              id: `botm-${Date.now()}`,
              channel,
              senderId: speaker.id,
              senderName: speaker.nickname,
              senderAvatar: speaker.avatar,
              text: reply,
              timestamp: nowTimeLabel(),
            },
          ]);
        } else if (displayedRoom) {
          const bots = displayedRoom.seats.filter((s) => !s.isMe);
          if (bots.length === 0) return;
          const speaker = bots[Math.floor(Math.random() * bots.length)];
          const reply = ROOM_REPLIES[Math.floor(Math.random() * ROOM_REPLIES.length)];
          setMessages((prev) => [
            ...prev,
            {
              id: `botm-${Date.now()}`,
              channel,
              senderId: speaker.id,
              senderName: speaker.nickname,
              senderAvatar: speaker.avatar,
              text: reply,
              timestamp: nowTimeLabel(),
            },
          ]);
        }
      }, 950);
    },
    [currentChannel, profile, displayedRoom]
  );

  // Launch a persisted, locked Firestore match atomically
  const launchPersistedMatch = useCallback(
    async (params: {
      roomCode: string;
      roomTitle: string;
      game: GameType;
      maxPlayers: number;
      seats: RoomSeat[];
      botSpeed?: BotSpeed;
      options?: { roundNumber?: number; prevClasses?: Record<string, string>; gameId?: number };
    }) => {
      if (!uid || startingMatchRef.current) return false;
      if (activeMatchId) {
        showToast('진행 중인 게임을 종료한 뒤에 새 게임을 시작할 수 있습니다.');
        return false;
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
        const initialGameState = createInitialGameState(params.game, normalizedSeats.length, params.options);
        const res = await startMatchTransaction({
          uid,
          roomCode: params.roomCode,
          roomTitle: params.roomTitle,
          game: params.game,
          maxPlayers: params.maxPlayers,
          seats: normalizedSeats,
          initialGameState,
          controllerId: tabIdRef.current,
          botSpeed: params.botSpeed ?? settingsRef.current.botSpeed,
        });
        if ('lockedMatchId' in res) {
          setCompletedView(null);
          setActiveRoomId(null);
          setActiveMatchId(res.lockedMatchId);
          setViewedMatchId(res.lockedMatchId);
          showToast('이미 진행 중인 게임이 있어 해당 경기로 이동했습니다.');
          return false;
        }
        sound.play('join');
        claimedMatchRef.current = res.match.matchId;
        localRevisionRef.current = 0;
        concludingMatchIdRef.current = null;
        setCompletedView(null);
        setActiveRoomId(null);
        setRemoteSyncState(null);
        setDismissedRejectFor(-1);
        setActiveMatch(res.match);
        setActiveMatchId(res.match.matchId);
        setViewedMatchId(res.match.matchId);
        appendSystemMessage(
          res.match.matchId,
          `${GAME_META[params.game].name} 경기가 시작되었습니다.`
        );
        return true;
      } catch (err) {
        surfaceAsyncError(err);
        return false;
      } finally {
        startingMatchRef.current = false;
        setStartingMatch(false);
      }
    },
    [uid, activeMatchId, appendSystemMessage, showToast, surfaceAsyncError]
  );

  // Room Management (waiting rooms & spectator mode)
  const enterRoomInternal = useCallback(
    (room: GameRoom, asSpectator: boolean) => {
      if (activeMatchId) {
        showToast('진행 중인 게임을 먼저 종료해 주세요.');
        return;
      }
      sound.play('join');
      setCompletedView(null);
      setRooms((prev) =>
        prev.map((r) => {
          if (r.id !== room.id) return r;
          const cleanSeats = r.seats.filter((s) => !s.isMe);
          const cleanSpecs = r.spectators.filter((s) => !s.isMe);
          if (asSpectator) {
            return {
              ...r,
              seats: cleanSeats,
              spectators: [
                ...cleanSpecs,
                { id: profile.id, nickname: profile.nickname, avatar: profile.avatar, isMe: true },
              ],
            };
          }
          return {
            ...r,
            spectators: cleanSpecs,
            seats: [
              ...cleanSeats,
              {
                id: profile.id,
                nickname: profile.nickname,
                avatar: profile.avatar,
                avatarStyle: profile.avatarStyle,
                isBot: false,
                isHost: cleanSeats.length === 0,
                isReady: true,
                isMe: true,
              },
            ],
          };
        })
      );
      setActiveRoomId(room.id);
      setRoomSessionKey((k) => k + 1);
      appendSystemMessage(
        room.id,
        asSpectator
          ? `${profile.nickname}님이 관전자로 입장했습니다.`
          : `${profile.nickname}님이 방에 입장했습니다.`
      );
    },
    [activeMatchId, profile, appendSystemMessage, showToast]
  );

  const handleJoinRoom = useCallback(
    (room: GameRoom, asSpectator: boolean) => {
      if (activeMatchId) {
        showToast('진행 중인 게임을 먼저 종료해 주세요.');
        return;
      }
      if (room.password) {
        setPasswordTarget({ room, asSpectator });
        return;
      }
      enterRoomInternal(room, asSpectator);
    },
    [activeMatchId, enterRoomInternal, showToast]
  );

  const handleCreateRoom = useCallback(
    (opts: {
      game: GameType;
      title: string;
      maxPlayers: number;
      password: string;
      allowSpectators: boolean;
      fillBots: boolean;
      botSpeed: BotSpeed;
    }) => {
      if (activeMatchId) {
        showToast('진행 중인 게임을 먼저 종료해 주세요.');
        setCreateRoomGame(undefined);
        return;
      }
      sound.play('join');
      const code = String(nextRoomCodeRef.current++);
      const id = `room-${code}`;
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
      if (opts.fillBots) {
        for (let i = 1; i < opts.maxPlayers; i++) {
          seats.push(createBotSeat(seats.map((s) => s.nickname), i));
        }
      }
      const newRoom: GameRoom = {
        id,
        code,
        title: opts.title,
        game: opts.game,
        maxPlayers: opts.maxPlayers,
        status: 'waiting',
        password: opts.password || undefined,
        allowSpectators: opts.allowSpectators,
        botSpeed: opts.botSpeed,
        seats,
        spectators: [],
      };
      setCompletedView(null);
      setRooms((prev) => [newRoom, ...prev]);
      setActiveRoomId(id);
      setCreateRoomGame(undefined);
      appendSystemMessage(id, `${profile.nickname}님이 방을 만들었습니다.`);
      showToast(`#${code} 방을 만들었습니다.`);
    },
    [activeMatchId, profile, appendSystemMessage, showToast]
  );

  const handleQuickPlay = useCallback(
    (game: GameType, solo = false, botSpeed?: BotSpeed) => {
      if (activeMatchId) {
        showToast('진행 중인 게임을 먼저 종료해 주세요.');
        return;
      }
      const meta = GAME_META[game];
      const maxPlayers = solo && game === 'yacht' ? 1 : meta.defaultPlayers;
      const code = String(nextRoomCodeRef.current++);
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
        botSpeed,
      });
    },
    [activeMatchId, profile, launchPersistedMatch, showToast]
  );

  const removeMeFromLocalRoom = useCallback((leavingId: string) => {
    const isSeedRoom = INITIAL_ROOMS.some((r) => r.id === leavingId);
    setRooms((prev) =>
      prev
        .map((r) => {
          if (r.id !== leavingId) return r;
          const remainingSeats = r.seats.filter((s) => !s.isMe);
          const remainingSpecs = r.spectators.filter((s) => !s.isMe);
          if (remainingSeats.length > 0 && !remainingSeats.some((s) => s.isHost)) {
            remainingSeats[0] = { ...remainingSeats[0], isHost: true };
          }
          return {
            ...r,
            seats: remainingSeats,
            spectators: remainingSpecs,
            status: isSeedRoom && remainingSeats.length < r.maxPlayers ? 'waiting' : r.status,
          };
        })
        .filter((r) => isSeedRoom || r.seats.some((s) => !s.isBot) || r.id !== leavingId)
    );
  }, []);

  const handleLeaveOrExit = useCallback(() => {
    sound.play('click');
    if (isInPersistedMatch) {
      setLeaveModalOpen(true);
      return;
    }
    if (completedView) {
      setCompletedView(null);
      setMobileChatOpen(false);
      return;
    }
    if (!activeRoom) return;
    removeMeFromLocalRoom(activeRoom.id);
    setActiveRoomId(null);
    setMobileChatOpen(false);
  }, [isInPersistedMatch, completedView, activeRoom, removeMeFromLocalRoom]);

  const handleAddBot = useCallback(() => {
    if (!activeRoom || activeRoom.seats.length >= activeRoom.maxPlayers) return;
    sound.play('click');
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== activeRoom.id || r.seats.length >= r.maxPlayers) return r;
        const bot = createBotSeat(r.seats.map((s) => s.nickname), r.seats.length);
        return { ...r, seats: [...r.seats, bot] };
      })
    );
  }, [activeRoom]);

  const handleRemoveBot = useCallback(
    (seatId: string) => {
      if (!activeRoom) return;
      sound.play('click');
      setRooms((prev) =>
        prev.map((r) =>
          r.id === activeRoom.id ? { ...r, seats: r.seats.filter((s) => s.id !== seatId) } : r
        )
      );
    },
    [activeRoom]
  );

  const handleToggleReady = useCallback(() => {
    if (!activeRoom) return;
    sound.play('click');
    setRooms((prev) =>
      prev.map((r) =>
        r.id === activeRoom.id
          ? { ...r, seats: r.seats.map((s) => (s.isMe ? { ...s, isReady: !s.isReady } : s)) }
          : r
      )
    );
  }, [activeRoom]);

  const handleToggleSpectator = useCallback(() => {
    if (!activeRoom) return;
    sound.play('click');
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== activeRoom.id) return r;
        const currentlySpec = r.spectators.some((s) => s.isMe);
        if (currentlySpec) {
          if (r.seats.length >= r.maxPlayers) return r;
          return {
            ...r,
            spectators: r.spectators.filter((s) => !s.isMe),
            seats: [
              ...r.seats,
              {
                id: profile.id,
                nickname: profile.nickname,
                avatar: profile.avatar,
                avatarStyle: profile.avatarStyle,
                isBot: false,
                isHost: r.seats.length === 0,
                isReady: true,
                isMe: true,
              },
            ],
          };
        }
        const nextSeats = r.seats.filter((s) => !s.isMe);
        if (nextSeats.length > 0 && !nextSeats.some((s) => s.isHost)) {
          nextSeats[0] = { ...nextSeats[0], isHost: true };
        }
        return {
          ...r,
          seats: nextSeats,
          spectators: [
            ...r.spectators,
            { id: profile.id, nickname: profile.nickname, avatar: profile.avatar, isMe: true },
          ],
        };
      })
    );
  }, [activeRoom, profile]);

  const handleStartGame = useCallback(() => {
    if (!activeRoom) return;
    if (isSpectator) {
      sound.play('join');
      setRooms((prev) =>
        prev.map((r) => (r.id === activeRoom.id ? { ...r, status: 'playing' } : r))
      );
      setRoomSessionKey((k) => k + 1);
      appendSystemMessage(activeRoom.id, `${GAME_META[activeRoom.game].name} 관전을 시작합니다.`);
      return;
    }
    const snapshotRoom = activeRoom;
    void launchPersistedMatch({
      roomCode: snapshotRoom.code,
      roomTitle: snapshotRoom.title,
      game: snapshotRoom.game,
      maxPlayers: snapshotRoom.maxPlayers,
      botSpeed: snapshotRoom.botSpeed,
      seats: snapshotRoom.seats,
    }).then((ok) => {
      if (ok) removeMeFromLocalRoom(snapshotRoom.id);
    });
  }, [activeRoom, isSpectator, appendSystemMessage, launchPersistedMatch, removeMeFromLocalRoom]);

  const handleBackToWaiting = useCallback(() => {
    sound.play('click');
    if (completedView) {
      const m = completedView.match;
      const code = String(nextRoomCodeRef.current++);
      const id = `room-${code}`;
      const freshRoom: GameRoom = {
        id,
        code,
        title: m.roomTitle,
        game: m.game,
        maxPlayers: m.maxPlayers,
        botSpeed: m.botSpeed,
        status: 'waiting',
        allowSpectators: true,
        seats: completedView.seats,
        spectators: [],
      };
      setCompletedView(null);
      setRooms((prev) => [freshRoom, ...prev]);
      setActiveRoomId(id);
      return;
    }
    if (!activeRoom) return;
    setRooms((prev) =>
      prev.map((r) => (r.id === activeRoom.id ? { ...r, status: 'waiting' } : r))
    );
  }, [completedView, activeRoom]);

  const handleCopyInvite = useCallback(() => {
    if (!displayedRoom) return;
    sound.play('click');
    const codeText = `조각 #${displayedRoom.code} (${GAME_META[displayedRoom.game].name})`;
    navigator.clipboard?.writeText(codeText).catch(() => undefined);
    showToast(`초대 코드 복사됨: #${displayedRoom.code}`);
  }, [displayedRoom, showToast]);

  // Normal match finish helper
  const finishPersistedMatch = useCallback(
    async (
      nextStats: PlayerStats,
      historyEntry: {
        game: GameType;
        result: MatchRecord['result'];
        summary: string;
        detail: string;
      },
      toastMsg: string,
      finalState?: SerializedGameState
    ) => {
      const current = activeMatchRef.current;
      if (!uid || !current || current.status !== 'playing') return;
      if (concludingMatchIdRef.current === current.matchId) return;
      if (current.controllerId !== tabIdRef.current) return;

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
        const res = await concludeMatchTransaction({
          uid,
          matchId: current.matchId,
          status: 'finished',
          endReason: 'completed',
          gameState: finalState ?? current.gameState,
          cancelProposal: null,
          revision: Math.max(localRevisionRef.current, current.revision) + 1,
          controllerId: tabIdRef.current,
          nextStats,
          historyEntry: { ...historyEntry, playedAtLabel },
        });
        if (!res.alreadyConcluded && res.recordId) {
          setHistory((prev) => [
            {
              id: res.recordId!,
              game: historyEntry.game,
              result: historyEntry.result,
              summary: historyEntry.summary,
              detail: historyEntry.detail,
              playedAt: playedAtLabel,
            },
            ...prev,
          ]);
        }
        showToast(res.avatarPoints ? `${toastMsg} 승리 보너스 +${res.avatarPoints}점` : toastMsg);
      } catch (err) {
        concludingMatchIdRef.current = null;
        if (err instanceof MatchControlLostError) {
          setCompletedView(null);
          showMatchActionError(err, '경기 결과를 저장하지 못했습니다.');
        } else {
          surfaceAsyncError(err);
        }
      }
    },
    [uid, cancelPendingSave, showToast, showMatchActionError, surfaceAsyncError]
  );

  // Stat Recording Callbacks
  const handleDaifugoFinish = useCallback(
    (res: DaifugoResultPayload | null, finalState?: SerializedDaifugoState) => {
      if (!res) return;
      const won = res.myRank === 1;
      const prev = profileRef.current.stats;
      const d = prev.daifugo;
      const nextStreak = won ? d.currentStreak + 1 : 0;
      const nextStats: PlayerStats = {
        ...prev,
        daifugo: {
          games: d.games + 1,
          wins: d.wins + (won ? 1 : 0),
          currentStreak: nextStreak,
          bestStreak: Math.max(d.bestStreak, nextStreak),
          revolutions: d.revolutions + res.revolutionsByMe,
        },
      };
      void finishPersistedMatch(
        nextStats,
        {
          game: 'daifugo',
          result: won ? 'win' : 'lose',
          summary: `${res.className} (${res.myRank}위 / ${res.totalPlayers}인)`,
          detail: `라운드 ${res.roundNumber} · 혁명 ${res.revolutionsByMe}회`,
        },
        won ? '대부호 달성! 전적이 계정에 저장되었습니다.' : `${res.className} (${res.myRank}위) 기록 저장됨.`,
        finalState
      );
    },
    [finishPersistedMatch]
  );

  const handleDoudizhuFinish = useCallback(
    (res: DoudizhuResultPayload | null, finalState?: SerializedDoudizhuState) => {
      if (!res) return;
      const prev = profileRef.current.stats;
      const z = prev.doudizhu;
      const nextStats: PlayerStats = {
        ...prev,
        doudizhu: {
          games: z.games + 1,
          landlordGames: z.landlordGames + (res.myRole === 'landlord' ? 1 : 0),
          landlordWins: z.landlordWins + (res.myRole === 'landlord' && res.won ? 1 : 0),
          farmerGames: z.farmerGames + (res.myRole === 'farmer' ? 1 : 0),
          farmerWins: z.farmerWins + (res.myRole === 'farmer' && res.won ? 1 : 0),
          bombsUsed: z.bombsUsed + res.bombsByMe,
          rating: Math.max(800, z.rating + res.ratingDelta),
        },
      };
      const roleKr = res.myRole === 'landlord' ? '지주' : '소작농';
      const deltaStr = res.ratingDelta >= 0 ? `+${res.ratingDelta}` : `${res.ratingDelta}`;
      void finishPersistedMatch(
        nextStats,
        {
          game: 'doudizhu',
          result: res.won ? 'win' : 'lose',
          summary: `${roleKr} ${res.won ? '승리' : '패배'}`,
          detail: `배수 ×${res.multiplier} · 폭탄 ${res.bombsByMe}회 · 레이팅 ${deltaStr}`,
        },
        `${roleKr} ${res.won ? '승리' : '패배'}! 레이팅 ${deltaStr}`,
        finalState
      );
    },
    [finishPersistedMatch]
  );

  const handleYachtFinish = useCallback(
    (res: YachtResultPayload | null, finalState?: SerializedYachtState) => {
      if (!res) return;
      const prev = profileRef.current.stats;
      const y = prev.yacht;
      const nextStats: PlayerStats = {
        ...prev,
        yacht: {
          games: y.games + 1,
          wins: y.wins + (res.won ? 1 : 0),
          bestScore: Math.max(y.bestScore, res.myScore),
          totalScore: y.totalScore + res.myScore,
          yachtCount: y.yachtCount + res.yachtHitsByMe,
        },
      };
      void finishPersistedMatch(
        nextStats,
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
      setViewedMatchId(null);
      setMobileChatOpen(false);
      setActiveTab('lobby');
    } finally {
      setExitBusy(false);
    }
  }, [flushPendingSave]);

  const handleResumeActiveMatch = useCallback(() => {
    sound.play('join');
    setActiveRoomId(null);
    setCompletedView(null);
    setViewedMatchId(activeMatchId);
  }, [activeMatchId]);

  const handleProposeCancel = useCallback(
    async (reason: string) => {
      const current = activeMatchRef.current;
      if (!uid || !current || current.status !== 'playing' || current.controllerId !== tabIdRef.current) return;
      if (
        current.seats.length > 1 &&
        (cancelProposalsLeft === 0 ||
          current.cancelProposal?.status === 'pending')
      ) {
        return;
      }
      setExitBusy(true);
      try {
        if (!(await flushPendingSave())) return;
        if (current.seats.length <= 1) {
          cancelPendingSave();
          concludingMatchIdRef.current = current.matchId;
          const playedAtLabel = `오늘 ${nowTimeLabel()}`;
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
              summary: '솔로 경기 취소 (무효)',
              detail: '전적 미반영',
              playedAtLabel,
            },
          });
          if (!res.alreadyConcluded && res.recordId) {
            setHistory((prev) => [
              {
                id: res.recordId!,
                game: current.game,
                result: 'cancelled',
                summary: '솔로 경기 취소 (무효)',
                detail: '전적 미반영',
                playedAt: playedAtLabel,
              },
              ...prev,
            ]);
          }
          setExitModalOpen(false);
          sound.play('clear');
          showToast('솔로 경기가 무효 처리되었습니다.');
          return;
        }

        const votes: Record<string, CancelVote> = {};
        for (const seat of current.seats) {
          votes[seat.id] = seat.id === uid ? 'accept' : 'pending';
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
    [uid, cancelProposalsLeft, flushPendingSave, cancelPendingSave, appendSystemMessage, showToast, showMatchActionError]
  );

  const handleWithdrawCancel = useCallback(async () => {
    const current = activeMatchRef.current;
    if (!uid || !current || current.status !== 'playing' || current.controllerId !== tabIdRef.current) return;
    setExitBusy(true);
    try {
      await updateCancelProposal(current.matchId, null, tabIdRef.current);
      sound.play('click');
      appendSystemMessage(current.matchId, '취소 제안을 철회했습니다.');
    } catch (err) {
      showMatchActionError(err, '취소 제안을 철회하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setExitBusy(false);
    }
  }, [uid, appendSystemMessage, showMatchActionError]);

  const handleForfeit = useCallback(async () => {
    const current = activeMatchRef.current;
    if (!uid || !current || current.status !== 'playing' || current.controllerId !== tabIdRef.current) return;
    setExitBusy(true);
    if (!(await flushPendingSave())) {
      setExitBusy(false);
      return;
    }
    cancelPendingSave();
    concludingMatchIdRef.current = current.matchId;

    const prev = profileRef.current.stats;
    let nextStats: PlayerStats = prev;
    let detail = '';

    if (current.game === 'daifugo') {
      nextStats = {
        ...prev,
        daifugo: {
          ...prev.daifugo,
          games: prev.daifugo.games + 1,
          currentStreak: 0,
        },
      };
      detail = `${current.seats.length}인 경기 기권 · 연승 초기화`;
    } else if (current.game === 'doudizhu') {
      const gs = current.gameState as SerializedDoudizhuState;
      const myIdx = current.seats.findIndex((s) => !s.isBot && s.id === uid);
      const isLandlord = gs.landlordIndex >= 0 && gs.landlordIndex === myIdx;
      const mult = Math.max(1, gs.multiplier || 1);
      const base = Math.min(80, 14 + mult * 6);
      const delta = -Math.round(base * 0.75);
      nextStats = {
        ...prev,
        doudizhu: {
          ...prev.doudizhu,
          games: prev.doudizhu.games + 1,
          landlordGames: prev.doudizhu.landlordGames + (isLandlord ? 1 : 0),
          farmerGames: prev.doudizhu.farmerGames + (!isLandlord ? 1 : 0),
          rating: Math.max(800, prev.doudizhu.rating + delta),
        },
      };
      detail = `배수 ×${mult} · 레이팅 ${delta}`;
    } else {
      nextStats = {
        ...prev,
        yacht: {
          ...prev.yacht,
          games: prev.yacht.games + 1,
        },
      };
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
        controllerId: tabIdRef.current,
        nextStats,
        historyEntry: {
          game: current.game,
          result: 'forfeit',
          summary: '기권 패배',
          detail,
          playedAtLabel,
        },
      });
      if (!res.alreadyConcluded && res.recordId) {
        setHistory((prevHist) => [
          {
            id: res.recordId!,
            game: current.game,
            result: 'forfeit',
            summary: '기권 패배',
            detail,
            playedAt: playedAtLabel,
          },
          ...prevHist,
        ]);
      }
      setExitModalOpen(false);
      sound.play('lose');
      showToast('경기를 기권했습니다. 패배가 전적에 반영되었습니다.');
    } catch (err) {
      concludingMatchIdRef.current = null;
      showMatchActionError(err, '기권을 처리하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setExitBusy(false);
    }
  }, [uid, flushPendingSave, cancelPendingSave, showToast, showMatchActionError]);

  const handleSaveProfile = useCallback(
    async (nickname: string, avatar: AvatarId, bio: string, avatarStyle: AvatarStyle) => {
      if (!uid) return false;
      try {
        await updateUserProfile(uid, nickname, avatar, bio, avatarStyle);
        setRooms((prev) =>
          prev.map((r) => ({
            ...r,
            seats: r.seats.map((s) => (s.isMe ? { ...s, nickname, avatar, avatarStyle } : s)),
            spectators: r.spectators.map((s) => (s.isMe ? { ...s, nickname, avatar } : s)),
          }))
        );
        sound.play('score');
        showToast('프로필이 계정에 저장되었습니다.');
        return true;
      } catch (err) {
        showMatchActionError(err, '프로필을 저장하지 못했습니다. 다시 시도해 주세요.');
        return false;
      }
    },
    [uid, showToast, showMatchActionError]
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
      surfaceAsyncError(err);
    }
  }, [uid, showToast, surfaceAsyncError]);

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

  const isSignedInReady = authReady && Boolean(fbUser) && accountReady;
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
      (isControlledElsewhere || exitModalOpen || leaveModalOpen || activeMatch?.cancelProposal?.status === 'pending')
  );

  const renderedPersistedMatch = isInPersistedMatch ? activeMatch : completedView?.match ?? null;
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
              <span className="font-pixel-display text-xl sm:text-[28px] leading-none tracking-widest px-title-outline whitespace-nowrap">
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
              <AuthGate
                loading={!authReady || (Boolean(fbUser) && !accountReady)}
                signingIn={signingIn}
                error={authError}
                onSignIn={handleSignIn}
              />
            </div>
          ) : (
            <>
              {/* Navigation Strip */}
              <div className="bg-[#D5EAFC] border-b-2 border-[#3C658E] px-3 pt-2 flex items-end justify-between gap-4 shrink-0 overflow-x-auto">
                {displayedRoom ? (
                  <div className="flex items-center gap-3 pb-2 min-w-0">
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
                        #{displayedRoom.code} {displayedRoom.title}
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
                <div className="flex items-center gap-2 pb-2 shrink-0">
                  {isInPersistedMatch && (
                    <button
                      type="button"
                      onClick={() => {
                        sound.play('click');
                        setExitModalOpen(true);
                      }}
                      className="px-btn-danger h-8 px-2.5 text-xs font-bold whitespace-nowrap inline-flex items-center"
                    >
                      기권 / 취소
                    </button>
                  )}

                  {displayedRoom && !isInPersistedMatch && (
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="px-btn h-8 px-2.5 text-xs whitespace-nowrap hidden sm:inline-flex items-center"
                    >
                      초대코드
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
                          {activeMatch.seats.map((seat) => {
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
                        <button
                          type="button"
                          disabled={exitBusy}
                          onClick={handleWithdrawCancel}
                          className="px-btn h-7 px-2.5 text-[12px] font-bold whitespace-nowrap"
                        >
                          제안 철회
                        </button>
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
                          isSpectator={false}
                          settings={gameSettings}
                          initialState={renderedPersistedMatch.gameState as SerializedDaifugoState}
                          remoteState={
                            remoteSyncState as SerializedDaifugoState | undefined
                          }
                          remoteSyncKey={remoteSyncKey}
                          paused={gamePaused}
                          onStateChange={handleGameStateChange}
                          onFinishRound={handleDaifugoFinish}
                          onRequestRematch={(next) => {
                            void launchPersistedMatch({
                              roomCode: renderedPersistedMatch.roomCode,
                              roomTitle: renderedPersistedMatch.roomTitle,
                              game: 'daifugo',
                              maxPlayers: renderedPersistedMatch.maxPlayers,
                              botSpeed: renderedPersistedMatch.botSpeed,
                              seats: renderedPersistedSeats,
                              options: { roundNumber: next.roundNumber, prevClasses: next.prevClasses },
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
                          isSpectator={false}
                          settings={gameSettings}
                          initialState={renderedPersistedMatch.gameState as SerializedDoudizhuState}
                          remoteState={
                            remoteSyncState as SerializedDoudizhuState | undefined
                          }
                          remoteSyncKey={remoteSyncKey}
                          paused={gamePaused}
                          onStateChange={handleGameStateChange}
                          onFinishMatch={handleDoudizhuFinish}
                          onRequestRematch={(nextGameId) => {
                            void launchPersistedMatch({
                              roomCode: renderedPersistedMatch.roomCode,
                              roomTitle: renderedPersistedMatch.roomTitle,
                              game: 'doudizhu',
                              maxPlayers: renderedPersistedMatch.maxPlayers,
                              botSpeed: renderedPersistedMatch.botSpeed,
                              seats: renderedPersistedSeats,
                              options: { gameId: nextGameId },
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
                      ) : (
                        <YachtGame
                          key={renderedPersistedMatch.matchId}
                          seats={renderedPersistedSeats}
                          isSpectator={false}
                          settings={gameSettings}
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
                              roomCode: renderedPersistedMatch.roomCode,
                              roomTitle: renderedPersistedMatch.roomTitle,
                              game: 'yacht',
                              maxPlayers: renderedPersistedMatch.maxPlayers,
                              botSpeed: renderedPersistedMatch.botSpeed,
                              seats: renderedPersistedSeats,
                              options: { gameId: nextGameId },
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
                          onStartGame={handleStartGame}
                          onOpenRules={() => setRulesGame(activeRoom.game)}
                          onLeave={handleLeaveOrExit}
                        />
                      ) : activeRoom.game === 'daifugo' ? (
                        <DaifugoGame
                          key={`${activeRoom.id}-${roomSessionKey}`}
                          seats={activeRoom.seats}
                          isSpectator={isSpectator}
                          settings={gameSettings}
                          onFinishRound={handleDaifugoFinish}
                          onSystemLog={handleSystemLog}
                          onBackToWaiting={handleBackToWaiting}
                          onToggleHighlight={() =>
                            handleSettingsChange((prev) => ({
                              ...prev,
                              highlightPlayable: !prev.highlightPlayable,
                            }))
                          }
                        />
                      ) : activeRoom.game === 'doudizhu' ? (
                        <DoudizhuGame
                          key={`${activeRoom.id}-${roomSessionKey}`}
                          seats={activeRoom.seats}
                          isSpectator={isSpectator}
                          settings={gameSettings}
                          onFinishMatch={handleDoudizhuFinish}
                          onSystemLog={handleSystemLog}
                          onBackToWaiting={handleBackToWaiting}
                          onToggleHighlight={() =>
                            handleSettingsChange((prev) => ({
                              ...prev,
                              highlightPlayable: !prev.highlightPlayable,
                            }))
                          }
                        />
                      ) : (
                        <YachtGame
                          key={`${activeRoom.id}-${roomSessionKey}`}
                          seats={activeRoom.seats}
                          isSpectator={isSpectator}
                          settings={gameSettings}
                          onFinishMatch={handleYachtFinish}
                          onSystemLog={handleSystemLog}
                          onBackToWaiting={handleBackToWaiting}
                        />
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
                        defaultBotSpeed={settings.botSpeed}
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
                    onlineUsers={INITIAL_ONLINE_USERS}
                    me={profile}
                    activeRoom={displayedRoom}
                    onInspectUser={(u) => {
                      sound.play('click');
                      if (u.isMe) setProfileOpen(true);
                      else setInspectedUser({ ...u, avatarStyle: leaderboardEntries.find((entry) => entry.id === u.id)?.avatarStyle });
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
              onlineUsers={INITIAL_ONLINE_USERS}
              me={profile}
              activeRoom={displayedRoom}
              onInspectUser={(u) => {
                sound.play('click');
                setMobileChatOpen(false);
                if (u.isMe) setProfileOpen(true);
                else setInspectedUser({ ...u, avatarStyle: leaderboardEntries.find((entry) => entry.id === u.id)?.avatarStyle });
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
          defaultNickname={profile.nickname}
          defaultBotSpeed={settings.botSpeed}
          onClose={() => setCreateRoomGame(undefined)}
          onCreate={handleCreateRoom}
        />
      )}

      {passwordTarget && (
        <PasswordModal
          room={passwordTarget.room}
          onClose={() => setPasswordTarget(null)}
          onSubmit={(pw) => {
            if (pw === passwordTarget.room.password) {
              const target = passwordTarget;
              setPasswordTarget(null);
              enterRoomInternal(target.room, target.asSpectator);
              return true;
            }
            return false;
          }}
        />
      )}

      {profileOpen && (
        <ProfileModal
          profile={profile}
          history={history}
          accountEmail={fbUser?.email}
          avatarWallet={avatarWallet}
          onSave={handleSaveProfile}
          onPurchaseAvatarItem={handlePurchaseAvatarItem}
          onResetStats={handleResetStats}
          onSignOut={handleSignOut}
          onClose={() => setProfileOpen(false)}
        />
      )}

      {inspectedUser && (
        <UserInspectModal user={inspectedUser} onClose={() => setInspectedUser(null)} />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {rulesGame && <RulesModal game={rulesGame} onClose={() => setRulesGame(null)} />}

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
          busy={exitBusy}
          canManageMatch={activeMatch.controllerId === tabIdRef.current}
          onContinue={() => {
            if (!exitBusy) setExitModalOpen(false);
          }}
          cancelProposalsLeft={cancelProposalsLeft}
          onProposeCancel={handleProposeCancel}
          onWithdrawCancel={handleWithdrawCancel}
          onForfeit={handleForfeit}
        />
      )}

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
