import { AvatarScene } from '../AvatarScene';
import { HandRankingsPanel } from '../HandRankingsPanel';
import { OverflowText } from '../OverflowText';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sortHand } from '../../engines/cards';
import {
  canBeatDoudizhu,
  chooseBotDoudizhuPlay,
  dealDoudizhu,
  decideBotBid,
  evaluateDoudizhu,
  findAllValidDoudizhuMoves,
  getPlayableDoudizhuCardIds,
} from '../../engines/doudizhu';
import {
  BOT_DELAY_MS,
  BotSpeed,
  Card,
  CardSortMode,
  GAME_META,
  RoomSeat,
  UserSettings,
} from '../../types/game';
import {
  addDoudizhuRound,
  deserializeDoudizhu,
  DoudizhuRuntimeState,
  isBetweenCardRounds,
  serializeDoudizhu,
  SerializedDoudizhuState,
} from '../../types/match';
import { useTurnAlert } from '../../hooks/useTurnAlert';
import { displayCardPlay } from '../../utils/cardGameLabels';
import { sound } from '../../utils/sound';
import { PixelAvatar, PixelIcon } from '../PixelArt';
import { CardBackStack, PlayingCard } from '../PlayingCard';

interface DoudizhuGameProps {
  seats: RoomSeat[]; // 3 players
  isSpectator: boolean;
  canRunBots?: boolean;
  canRematch?: boolean;
  botSpeed: BotSpeed;
  settings: UserSettings;
  initialState?: SerializedDoudizhuState;
  remoteState?: SerializedDoudizhuState;
  remoteSyncKey?: number;
  paused?: boolean;
  onStateChange?: (state: SerializedDoudizhuState, urgent: boolean) => void;
  onLocalStatEvent?: (kind: 'bomb') => void;
  onFinishMatch: (finalState: SerializedDoudizhuState) => void;
  canAdvanceRound?: boolean;
  onRequestRematch?: (nextGameId: number) => void;
  onSystemLog: (text: string) => void;
  onBackToWaiting: () => void;
  onToggleHighlight: () => void;
}

type DoudizhuState = DoudizhuRuntimeState;

function createNewMatch(gameId: number): DoudizhuState {
  const { hands, kitty } = dealDoudizhu();
  const starter = Math.floor(Math.random() * 3);
  return {
    gameId,
    phase: 'bidding',
    hands,
    kitty,
    turnIndex: starter,
    bids: [null, null, null],
    highBid: 0,
    highBidder: -1,
    bidCount: 0,
    landlordIndex: -1,
    multiplier: 1,
    pile: null,
    passStreak: 0,
    lastAction: ['', '', ''],
    bombsByMe: 0,
    winnerIndex: null,
  };
}

export function DoudizhuGame({
  seats,
  isSpectator,
  canRunBots = true,
  canRematch = true,
  botSpeed,
  settings,
  initialState,
  remoteState,
  remoteSyncKey = 0,
  paused = false,
  onStateChange,
  onLocalStatEvent,
  onFinishMatch,
  canAdvanceRound = true,
  onRequestRematch,
  onSystemLog,
  onBackToWaiting,
  onToggleHighlight,
}: DoudizhuGameProps) {
  const players = useMemo(() => seats.slice(0, 3), [seats]);
  const myIndex = useMemo(() => (isSpectator ? -1 : players.findIndex((s) => s.isMe)), [players, isSpectator]);
  const hasHumanPlayers = useMemo(() => players.some((s) => !s.isBot), [players]);
  const isMultiplayer = useMemo(() => players.filter((s) => !s.isBot).length > 1, [players]);
  const [state, setState] = useState<DoudizhuState>(() =>
    initialState ? deserializeDoudizhu(initialState) : createNewMatch(1)
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortMode, setSortMode] = useState<CardSortMode>(settings.defaultSort);
  const [callout, setCallout] = useState<{ id: number; text: string; tone: 'gold' | 'red' | 'sky' } | null>(null);
  const [shake, setShake] = useState(false);
  const [peekSpectator, setPeekSpectator] = useState(!hasHumanPlayers);
  const [showRankings, setShowRankings] = useState(false);
  const [hintCursor, setHintCursor] = useState(0);
  const reportedRef = useRef(initialState?.phase === 'summary' ? initialState.gameId : 0);
  const myBombsRef = useRef(isMultiplayer ? 0 : (initialState?.bombsByMe ?? 0));
  const pendingEmitRef = useRef<{ urgent: boolean } | null>(null);
  const lastSyncKeyRef = useRef<number>(remoteSyncKey);

  useEffect(() => {
    if (remoteSyncKey === lastSyncKeyRef.current || !remoteState) return;
    lastSyncKeyRef.current = remoteSyncKey;
    pendingEmitRef.current = null;
    setSelectedIds(new Set());
    setHintCursor(0);
    if (remoteState.phase === 'summary') {
      reportedRef.current = remoteState.gameId;
    }
    setState(deserializeDoudizhu(remoteState));
    if (remoteState.phase === 'playing') {
      if (remoteState.pile?.eval?.isBomb) sound.play('bomb');
      else if (remoteState.pile) sound.play('cardPlay');
      else sound.play('clear');
    } else if (remoteState.phase === 'bidding') {
      sound.play('cardSelect');
    }
  }, [remoteSyncKey, remoteState]);

  useEffect(() => {
    const pending = pendingEmitRef.current;
    if (!pending) return;
    pendingEmitRef.current = null;
    if ((!isSpectator || canRunBots) && (state.phase !== 'summary' || isBetweenCardRounds(state))) {
      onStateChange?.(serializeDoudizhu(state), pending.urgent || state.phase === 'summary');
    }
  }, [state, isSpectator, canRunBots, onStateChange]);

  const showCallout = useCallback((text: string, tone: 'gold' | 'red' | 'sky' = 'sky') => {
    setCallout({ id: Date.now() + Math.random(), text, tone });
    if (tone === 'red') {
      setShake(true);
      window.setTimeout(() => setShake(false), 320);
    }
  }, []);

  const feltClass =
    settings.theme === 'teal'
      ? 'felt-teal'
      : settings.theme === 'lavender'
        ? 'felt-lavender'
        : 'felt-sky';

  const applyBid = useCallback(
    (playerIdx: number, bid: number) => {
      const seat = players[playerIdx];
      if (!seat) return;
      if (seat.isBot ? !canRunBots : playerIdx !== myIndex) return;
      if (state.phase !== 'bidding' || state.turnIndex !== playerIdx) return;
      sound.play(bid > 0 ? 'cardSelect' : 'pass');
      pendingEmitRef.current = {
        urgent: (pendingEmitRef.current?.urgent ?? false) || playerIdx === myIndex || isMultiplayer,
      };
      setState((prev) => {
        if (prev.phase !== 'bidding' || prev.turnIndex !== playerIdx) return prev;
        const nextBids = [...prev.bids];
        nextBids[playerIdx] = bid;
        const nextHighBid = bid > prev.highBid ? bid : prev.highBid;
        const nextHighBidder = bid > prev.highBid ? playerIdx : prev.highBidder;
        const nextCount = prev.bidCount + 1;
        const nextActions = prev.lastAction.map((a, i) => (i === playerIdx ? (bid > 0 ? `${bid}점` : '패스') : a));

        if (bid === 3 || nextCount >= 3) {
          const landlord = nextHighBidder >= 0 ? nextHighBidder : playerIdx;
          const mult = Math.max(1, nextHighBid);
          const nextHands: [Card[], Card[], Card[]] = [
            [...prev.hands[0]],
            [...prev.hands[1]],
            [...prev.hands[2]],
          ];
          nextHands[landlord] = [...nextHands[landlord], ...prev.kitty];
          return {
            ...prev,
            phase: 'playing',
            bids: nextBids,
            highBid: mult,
            highBidder: landlord,
            bidCount: nextCount,
            landlordIndex: landlord,
            multiplier: mult,
            hands: nextHands,
            turnIndex: landlord,
            lastAction: ['', '', ''],
          };
        }

        return {
          ...prev,
          bids: nextBids,
          highBid: nextHighBid,
          highBidder: nextHighBidder,
          bidCount: nextCount,
          turnIndex: (playerIdx + 1) % 3,
          lastAction: nextActions,
        };
      });

      if (bid === 3) {
        showCallout(`👑 ${seat.nickname} 지주 확정! (3점)`, 'gold');
        onSystemLog(`${seat.nickname}님이 3점으로 지주가 되었습니다. 👑`);
      }
    },
    [players, myIndex, canRunBots, isMultiplayer, state.phase, state.turnIndex, showCallout, onSystemLog]
  );

  const applyPlay = useCallback(
    (playerIdx: number, cards: Card[]) => {
      const seat = players[playerIdx];
      if (!seat) return;
      if (seat.isBot ? !canRunBots : playerIdx !== myIndex) return;
      if (state.phase !== 'playing' || state.turnIndex !== playerIdx) return;
      const ev = evaluateDoudizhu(cards);
      if (!ev || !canBeatDoudizhu(ev, state.pile)) return;
      pendingEmitRef.current = {
        urgent: (pendingEmitRef.current?.urgent ?? false) || playerIdx === myIndex || isMultiplayer,
      };

      setState((prev) => {
        if (prev.phase !== 'playing' || prev.turnIndex !== playerIdx) return prev;
        if (!canBeatDoudizhu(ev, prev.pile)) return prev;
        const currentHand = prev.hands[playerIdx] ?? [];
        const handIds = new Set(currentHand.map((c) => c.id));
        if (!cards.every((c) => handIds.has(c.id))) return prev;

        const idSet = new Set(cards.map((c) => c.id));
        const nextHands: [Card[], Card[], Card[]] = [
          prev.hands[0],
          prev.hands[1],
          prev.hands[2],
        ];
        nextHands[playerIdx] = currentHand.filter((c) => !idSet.has(c.id));

        const nextMult = ev.isBomb ? Math.min(1048576, prev.multiplier * 2) : prev.multiplier;
        const nextBombs = Math.min(20, prev.bombsByMe + (ev.isBomb && seat.isMe ? 1 : 0));
        const nextActions = prev.lastAction.map((a, i) => (i === playerIdx ? ev.label : a === '패스' ? '' : a));

        if (nextHands[playerIdx].length === 0) {
          return {
            ...prev,
            hands: nextHands,
            multiplier: nextMult,
            bombsByMe: nextBombs,
            pile: { cards, eval: ev, ownerIndex: playerIdx, ownerName: seat.nickname },
            lastAction: nextActions,
            phase: 'summary',
            winnerIndex: playerIdx,
            ...(prev.series ? { series: addDoudizhuRound(prev.series, prev.landlordIndex, playerIdx) } : {}),
          };
        }

        return {
          ...prev,
          hands: nextHands,
          multiplier: nextMult,
          bombsByMe: nextBombs,
          pile: { cards, eval: ev, ownerIndex: playerIdx, ownerName: seat.nickname },
          passStreak: 0,
          turnIndex: (playerIdx + 1) % 3,
          lastAction: nextActions,
        };
      });

      if (ev.isBomb) {
        if (playerIdx === myIndex) {
          myBombsRef.current += 1;
          onLocalStatEvent?.('bomb');
        }
        const icon = ev.type === 'rocket' ? '🚀' : '💣';
        sound.play('bomb');
        showCallout(`${icon} ${seat.nickname} ${ev.label} ×2`, 'red');
        onSystemLog(`${seat.nickname}님이 ${ev.label}을(를) 터뜨려 배수가 2배가 되었습니다! ${icon}`);
      } else {
        sound.play('cardPlay');
      }
      if (playerIdx === myIndex) {
        setSelectedIds(new Set());
        setHintCursor(0);
      }
    },
    [players, myIndex, canRunBots, isMultiplayer, state.phase, state.turnIndex, state.pile, onLocalStatEvent, showCallout, onSystemLog]
  );

  const applyPass = useCallback(
    (playerIdx: number) => {
      const seat = players[playerIdx];
      if (!seat) return;
      if (seat.isBot ? !canRunBots : playerIdx !== myIndex) return;
      if (state.phase !== 'playing' || state.turnIndex !== playerIdx || !state.pile) return;
      sound.play('pass');
      pendingEmitRef.current = {
        urgent: (pendingEmitRef.current?.urgent ?? false) || playerIdx === myIndex || isMultiplayer,
      };
      setState((prev) => {
        if (prev.phase !== 'playing' || prev.turnIndex !== playerIdx || !prev.pile) return prev;
        const nextStreak = prev.passStreak + 1;
        if (nextStreak >= 2) {
          sound.play('clear');
          return {
            ...prev,
            pile: null,
            passStreak: 0,
            turnIndex: prev.pile.ownerIndex,
            lastAction: ['', '', ''],
          };
        }
        return {
          ...prev,
          passStreak: nextStreak,
          turnIndex: (playerIdx + 1) % 3,
          lastAction: prev.lastAction.map((a, i) => (i === playerIdx ? '패스' : a)),
        };
      });
      if (playerIdx === myIndex) {
        setSelectedIds(new Set());
        setHintCursor(0);
      }
    },
    [players, myIndex, canRunBots, isMultiplayer, state.phase, state.turnIndex, state.pile]
  );

  // Report summary once
  useEffect(() => {
    if (state.phase !== 'summary' || state.winnerIndex === null || isBetweenCardRounds(state)) return;
    if (reportedRef.current === state.gameId) return;
    reportedRef.current = state.gameId;

    if (myIndex >= 0 || canRunBots) onFinishMatch(serializeDoudizhu(state));
  }, [state, myIndex, canRunBots, onFinishMatch]);

  // Bot turns (bidding & playing)
  useEffect(() => {
    if (paused || state.phase === 'summary') return;
    const seat = players[state.turnIndex];
    if (!seat || !seat.isBot || !canRunBots) return;

    const timer = window.setTimeout(() => {
      const hand = state.hands[state.turnIndex] ?? [];
      if (state.phase === 'bidding') {
        const bid = decideBotBid(hand, state.highBid);
        applyBid(state.turnIndex, bid);
      } else {
        const isLandlord = state.turnIndex === state.landlordIndex;
        const ownerIsLandlord = state.pile?.ownerIndex === state.landlordIndex;
        const isTeammateLeading = Boolean(state.pile && !isLandlord && !ownerIsLandlord);
        const move = chooseBotDoudizhuPlay(hand, state.pile, isTeammateLeading);
        if (move) applyPlay(state.turnIndex, move);
        else if (state.pile) applyPass(state.turnIndex);
        else if (hand.length > 0) applyPlay(state.turnIndex, [hand[0]]);
      }
    }, BOT_DELAY_MS[botSpeed]);

    return () => window.clearTimeout(timer);
  }, [paused, state.phase, state.turnIndex, state.hands, state.highBid, state.pile, state.landlordIndex, players, canRunBots, botSpeed, applyBid, applyPlay, applyPass]);

  const isMyRawTurn = state.phase !== 'summary' && myIndex >= 0 && state.turnIndex === myIndex;
  const isMyTurn = !paused && isMyRawTurn;
  useTurnAlert(isMyRawTurn, paused);
  const myHand = myIndex >= 0 ? (state.hands[myIndex] ?? []) : [];
  const sortedMyHand = useMemo(
    () => sortHand(myHand, sortMode, false, false),
    [myHand, sortMode]
  );

  const playableIds = useMemo(() => {
    if (!isMyTurn || state.phase !== 'playing' || !settings.highlightPlayable) return new Set<string>();
    return getPlayableDoudizhuCardIds(myHand, state.pile);
  }, [isMyTurn, state.phase, settings.highlightPlayable, myHand, state.pile]);

  const selectedCards = useMemo(
    () => myHand.filter((c) => selectedIds.has(c.id)),
    [myHand, selectedIds]
  );
  const selectedEval = useMemo(() => evaluateDoudizhu(selectedCards), [selectedCards]);
  const selectionValid =
    isMyTurn && state.phase === 'playing' && Boolean(selectedEval && canBeatDoudizhu(selectedEval, state.pile));

  const toggleCard = (id: string) => {
    if (!isMyTurn || state.phase !== 'playing') return;
    sound.play('cardSelect');
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleHint = () => {
    if (!isMyTurn || state.phase !== 'playing') return;
    const moves = findAllValidDoudizhuMoves(myHand, state.pile);
    if (moves.length === 0) {
      sound.play('pass');
      showCallout('낼 수 있는 조합이 없습니다', 'sky');
      return;
    }
    const pick = moves[hintCursor % moves.length];
    setSelectedIds(new Set(pick.map((c) => c.id)));
    setHintCursor((c) => c + 1);
    sound.play('cardSelect');
  };

  const handleRestart = () => {
    sound.play('join');
    if (state.series && isBetweenCardRounds(state)) {
      if (paused || !canRunBots || !canAdvanceRound) return;
      pendingEmitRef.current = { urgent: true };
      setSelectedIds(new Set());
      setHintCursor(0);
      setState({
        ...createNewMatch(state.gameId + 1),
        series: { ...state.series, round: state.series.round + 1 },
      });
      return;
    }
    if (onRequestRematch) {
      onRequestRematch(state.gameId + 1);
      return;
    }
    setSelectedIds(new Set());
    setHintCursor(0);
    setState((prev) => createNewMatch(prev.gameId + 1));
  };

  const opponents = players
    .map((seat, idx) => ({ seat, idx }))
    .filter(({ idx }) => idx !== myIndex);

  const landlordWon = state.winnerIndex !== null && state.winnerIndex === state.landlordIndex;
  const betweenRounds = isBetweenCardRounds(state);
  const seriesWins = state.series?.wins;
  const resultSeats = players.map((seat, index) => ({ seat, index, wins: seriesWins?.[index] ?? 0 }));
  if (seriesWins && !betweenRounds) resultSeats.sort((a, b) => b.wins - a.wins);
  const seriesLeaders = resultSeats.filter(({ wins }) => seriesWins && wins === Math.max(...seriesWins));
  const mySeat = myIndex >= 0 ? players[myIndex] : undefined;

  if (players.length < 3) {
    return (
      <div className="px-panel p-6 text-center space-y-3">
        <p className="text-sm font-bold text-[#153452]">{GAME_META.doudizhu.name}에는 참가자 세 명이 필요합니다.</p>
        <button type="button" onClick={onBackToWaiting} className="px-btn h-9 px-4 text-xs font-bold">
          대기실로
        </button>
      </div>
    );
  }

  return (
    <div className={`flex flex-col h-full min-h-0 gap-2.5 ${shake ? 'animate-board-shake' : ''}`}>
      <div className={`relative flex-1 min-h-[380px] border-2 border-[#23476C] ${feltClass} shadow-[inset_2px_2px_0_rgba(255,255,255,0.22),inset_-2px_-2px_0_rgba(0,0,0,0.25)] p-3 flex flex-col justify-between overflow-hidden`}>
        {/* Top HUD + Kitty (바닥패 3장) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white pb-2 border-b border-white/15">
            <div className="flex items-center gap-2.5 tabular-nums">
              <span className="font-bold text-[#FDE047]">배수 ×{state.multiplier}</span>
              {state.series && <span className="font-bold">{state.series.round} / {state.series.limit}판</span>}
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>{state.phase === 'bidding' ? '지주 정하는 중' : '1:2 대결 중'}</span>
            </div>

            {/* 3 Kitty Cards */}
            <div className="flex items-center gap-1.5">
              <span className="text-[12px] text-white/80 mr-1">바닥패</span>
              {state.phase === 'bidding'
                ? state.kitty.map((c) => (
                    <div
                      key={c.id}
                      className="w-6 h-8 border-2 border-[#1B3A5A] bg-[#5B9BD5] shadow-[inset_1px_1px_0_#A9D1F7]"
                      aria-label="비공개 바닥패"
                    />
                  ))
                : state.kitty.map((c) => <PlayingCard key={c.id} card={c} size="sm" koreanJokers />)}
            </div>

            <div className="flex items-center gap-2">
              {isSpectator && !hasHumanPlayers && (
                <button
                  type="button"
                  onClick={() => setPeekSpectator((v) => !v)}
                  className="px-btn h-7 px-2.5 text-[12px] font-bold"
                >
                  {peekSpectator ? '봇 패 숨기기' : '봇 패 엿보기'}
                </button>
              )}
              <button
                type="button"
                aria-pressed={showRankings}
                onClick={() => {
                  sound.play('click');
                  setShowRankings((v) => !v);
                }}
                className="px-btn h-7 px-2.5 text-[12px] font-bold whitespace-nowrap"
              >
                {showRankings ? '족보 끄기' : '족보 보기'}
              </button>
              <span className="font-bold text-[#FEF08A] whitespace-nowrap">
                {state.phase === 'summary'
                  ? '경기 종료'
                  : isMyTurn
                    ? state.phase === 'bidding'
                      ? '내 입찰 차례'
                      : '내 차례'
                    : `${players[state.turnIndex]?.nickname ?? '플레이어'} 차례`}
              </span>
            </div>
          </div>
          {showRankings && (
            <HandRankingsPanel game="doudizhu" onClose={() => setShowRankings(false)} />
          )}
        </div>

        {/* Opponents Row */}
        <div className="flex flex-wrap items-start justify-center gap-3 my-2">
          {opponents.map(({ seat, idx }) => {
            const active = state.phase !== 'summary' && state.turnIndex === idx;
            const isLandlord = state.landlordIndex === idx;
            const roleLabel =
              state.landlordIndex < 0 ? '미정' : isLandlord ? '지주' : '소작농';
            const action = state.lastAction[idx];
            const handLen = (state.hands[idx] ?? []).length;
            return (
              <div
                key={seat.id}
                className={`border-2 px-3 py-2 min-w-[160px] ${
                  active
                    ? 'border-[#FBBF24] bg-[#FEF9E7] text-[#1D3550] shadow-[0_3px_0_#B45309]'
                    : 'border-[#224568] bg-[#F2F8FF]/95 text-[#1B3C5D]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <AvatarScene avatar={seat.avatar} style={seat.avatarStyle} mode="portrait" className="hidden sm:block" />
                  <PixelAvatar avatar={seat.avatar} className="w-8 h-8 sm:hidden" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <OverflowText as="p" className="text-xs font-bold">{seat.nickname}</OverflowText>
                    <p className="text-[12px] text-[#4C6E91] tabular-nums flex items-center gap-1">
                      {state.landlordIndex >= 0 && (
                        isLandlord ? (
                          <PixelIcon name="crown" className="w-3.5 h-3.5" />
                        ) : (
                          <span className="mona-emoji text-[12px]" aria-hidden="true">🌾</span>
                        )
                      )}
                      <span className={isLandlord ? 'font-bold text-[#9A5B00]' : ''}>{roleLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{handLen}장</span>
                    </p>
                    <div className="flex items-center justify-between gap-2 min-h-[24px]">
                      <CardBackStack count={handLen} compact />
                      {action && (
                        <OverflowText className="min-w-0 text-[12px] font-bold text-[#1D4ED8]">
                          {displayCardPlay(action, state.phase === 'bidding')}
                        </OverflowText>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Area: Bidding Prompt or Active Pile */}
        <div className="flex-1 flex flex-col items-center justify-center py-2 relative">
          {state.phase === 'bidding' ? (
            <div className="px-panel p-4 text-center max-w-sm w-full space-y-3">
              <div className="flex items-center justify-center gap-1.5">
                <PixelIcon name="crown" className="w-6 h-6" />
                <p className="font-pixel-display text-lg text-[#153452]">지주 정하기</p>
              </div>
              <p className="text-xs text-[#3C6084] tabular-nums">
                현재 최고 입찰: <strong>{state.highBid > 0 ? `${state.highBid}점` : '없음'}</strong>
                {state.highBidder >= 0 ? ` (${players[state.highBidder]?.nickname ?? '플레이어'})` : ''}
              </p>
              {isMyTurn ? (
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyBid(myIndex, 0)}
                    className="px-btn h-10 text-xs font-bold whitespace-nowrap"
                  >
                    입찰 안 함
                  </button>
                  {[1, 2, 3].map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      disabled={pt <= state.highBid}
                      onClick={() => applyBid(myIndex, pt)}
                      className="px-btn-gold h-10 text-xs tabular-nums"
                    >
                      {pt}점
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#547596]">
                  {players[state.turnIndex]?.nickname}님의 선택을 기다리는 중...
                </p>
              )}
            </div>
          ) : state.pile ? (
            <div className="flex flex-col items-center gap-2">
              <div key={state.pile.cards.map((card) => card.id).join('-')} className="card-table-drop flex flex-wrap items-center justify-center gap-1">
                {state.pile.cards.map((card) => (
                  <PlayingCard key={card.id} card={card} size="md" koreanJokers />
                ))}
              </div>
              <p className="text-xs font-bold text-white bg-[#132E47]/65 px-3 py-1 border border-white/25">
                {state.pile.ownerName} · {displayCardPlay(state.pile.eval.label)}
              </p>
            </div>
          ) : (
            <div className="border-2 border-dashed border-white/35 px-6 py-4 text-center text-white/85 text-xs">
              먼저 낼 차례입니다. 한 장이나 같은 숫자 두 장 이상, 연속패 등을 낼 수 있어요.
            </div>
          )}

          {callout && (
            <div
              key={callout.id}
              className={`pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 px-4 py-1.5 border-2 font-pixel-display text-lg whitespace-nowrap animate-callout-pop ${
                callout.tone === 'red'
                  ? 'bg-[#DC2626] border-[#FEF08A] text-white'
                  : callout.tone === 'gold'
                    ? 'bg-[#FBBF24] border-[#451A03] text-[#1F1200]'
                    : 'bg-[#1E4F80] border-white text-white'
              }`}
            >
              {callout.text}
            </div>
          )}
        </div>

        {/* Bottom Player / Spectator Hand */}
        {isSpectator || myIndex < 0 || !mySeat ? (
          <div className="bg-[#122D46]/70 border-2 border-white/25 p-2.5 text-white text-xs">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <PixelIcon name="eye" className="w-4 h-4" />
                {GAME_META.doudizhu.name} · 관전 중
              </span>
              <span className="text-white/80">
                현재 차례 {players[state.turnIndex]?.nickname ?? '플레이어'}
              </span>
            </div>
            {!hasHumanPlayers && peekSpectator && state.hands[state.turnIndex] && (
              <div className="flex items-center overflow-x-auto pb-1 pt-1">
                {sortHand(state.hands[state.turnIndex] ?? [], 'rank', false, false).map((c) => (
                  <PlayingCard key={c.id} card={c} size="sm" overlap koreanJokers />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-[#122D46]/55 border-2 border-white/20 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-white">
              <div className="flex items-center gap-2">
                <PixelAvatar avatar={mySeat.avatar} className="w-6 h-6" />
                <span className="font-bold">
                  {mySeat.nickname} ({myHand.length}장)
                </span>
                {state.landlordIndex >= 0 && (
                  <span className="font-bold text-[#FDE047] inline-flex items-center gap-1">
                    · {state.landlordIndex === myIndex ? '👑 지주' : '🌾 소작농'}
                  </span>
                )}
                {selectedEval && (
                  <span className="text-[#BAE6FD] font-bold">· {displayCardPlay(selectedEval.label)}</span>
                )}
                {selectedCards.length > 0 && !selectedEval && (
                  <span className="text-[#FCA5A5]">· 조합 불일치</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.play('click');
                    onToggleHighlight();
                  }}
                  aria-pressed={settings.highlightPlayable}
                  className={`h-7 px-2 text-[12px] font-bold border whitespace-nowrap ${
                    settings.highlightPlayable
                      ? 'bg-[#FBBF24] text-[#231500] border-[#78350F]'
                      : 'bg-white/15 text-white border-white/35'
                  }`}
                >
                  가능 패 표시 {settings.highlightPlayable ? '켜짐' : '꺼짐'}
                </button>
                <div className="inline-flex">
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('click');
                      setSortMode('rank');
                    }}
                    className={`h-7 px-2.5 text-[12px] font-bold border whitespace-nowrap ${
                      sortMode === 'rank'
                        ? 'bg-white text-[#153452] border-[#153452]'
                        : 'bg-white/15 text-white border-white/35'
                    }`}
                  >
                    숫자순
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('click');
                      setSortMode('count');
                    }}
                    className={`h-7 px-2.5 text-[12px] font-bold border border-l-0 whitespace-nowrap ${
                      sortMode === 'count'
                        ? 'bg-white text-[#153452] border-[#153452]'
                        : 'bg-white/15 text-white border-white/35'
                    }`}
                  >
                    장수순
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-end gap-3">
              <AvatarScene avatar={mySeat.avatar} style={mySeat.avatarStyle} mode="portrait" className="hidden xl:block self-center" />
              <div className="flex-1 flex items-end justify-start sm:justify-center overflow-x-auto pt-6 pb-2 px-2 min-h-[118px]">
                {sortedMyHand.map((card) => {
                  const selected = selectedIds.has(card.id);
                  const playable =
                    isMyTurn && state.phase === 'playing' && settings.highlightPlayable && playableIds.has(card.id);
                  const dimmed =
                    isMyTurn && state.phase === 'playing' && settings.highlightPlayable && Boolean(state.pile) && !playable && !selected;
                  return (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      koreanJokers
                      size="md"
                      overlap
                      selected={selected}
                      playable={playable}
                      dimmed={dimmed}
                      disabled={!isMyTurn || state.phase !== 'playing'}
                      onClick={() => toggleCard(card.id)}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Summary Overlay */}
        {state.phase === 'summary' && (
          <div className="absolute inset-0 bg-[#0D2236]/75 flex items-center justify-center p-4 z-40">
            <div className="px-window w-full max-w-sm">
              <header className="px-titlebar px-3 py-2 flex items-center gap-2">
                <PixelIcon name="trophy" className="w-6 h-6" />
                <h2 className="font-pixel-display text-lg text-[#153452]">
                  {state.series && !betweenRounds ? `${GAME_META.doudizhu.name} 최종 결과`
                    : `${state.series ? `${state.series.round}판 · ` : ''}${landlordWon ? '지주 승리!' : '소작농 팀 승리!'}`}
                </h2>
              </header>
              <div className="p-4 space-y-3 bg-[#F4FAFF] text-xs">
                {state.series && !betweenRounds && (
                  <p className="font-bold">{seriesLeaders.length > 1 ? '공동 1위' : '우승'} · {seriesLeaders.map(({ seat }) => seat.nickname).join(', ')}</p>
                )}
                <p className="text-[#264B70] tabular-nums">
                  최종 배수 <strong>×{state.multiplier}</strong> · 내 폭탄 사용 <strong>{myBombsRef.current}회</strong>
                </p>
                <div className="divide-y divide-[#CBE1F6] border-2 border-[#6B95BD] bg-white">
                  {resultSeats.map(({ seat, index: idx, wins }) => {
                    const isL = idx === state.landlordIndex;
                    const lastRoundWon = isL ? landlordWon : !landlordWon;
                    const leading = state.series && !betweenRounds
                      ? wins === resultSeats[0].wins : lastRoundWon;
                    return (
                      <div
                        key={seat.id}
                        className={`flex items-center justify-between px-3 py-2 ${
                          seat.isMe ? 'bg-[#DDF0FF] font-bold' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <PixelAvatar avatar={seat.avatar} className="w-6 h-6" />
                          <span>
                            {seat.nickname}{(!state.series || betweenRounds) && ` (${isL ? '지주' : '소작농'})`}
                          </span>
                        </div>
                        <span className={leading ? 'font-bold text-[#1E6B45]' : 'text-[#7A90A8]'}>
                          {state.series ? `${wins}승`
                            : lastRoundWon ? '승리' : `패배 (${(state.hands[idx] ?? []).length}장 남음)`}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {betweenRounds && !canRunBots && (
                    <span className="text-xs text-[#4C6E91] mr-auto">방장이 다음 판을 시작합니다</span>
                  )}
                  {!betweenRounds && <button type="button" onClick={onBackToWaiting} className="px-btn h-10 px-4 font-bold">
                    대기실로
                  </button>}
                  {(betweenRounds ? canRunBots : canRematch) && (
                    <button type="button" disabled={betweenRounds && (paused || !canAdvanceRound)} onClick={handleRestart} className="px-btn-gold h-10 px-5">
                      {betweenRounds ? '다음 판' : '다시 하기'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Action Bar */}
      {!isSpectator && (
        <div className="px-panel-soft px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleHint}
              disabled={!isMyTurn || state.phase !== 'playing'}
              className="px-btn h-10 px-3 text-xs font-bold whitespace-nowrap"
            >
              추천 패
            </button>
            <button
              type="button"
              onClick={() => {
                sound.play('click');
                setSelectedIds(new Set());
              }}
              disabled={selectedIds.size === 0}
              className="px-btn h-10 px-3 text-xs whitespace-nowrap"
            >
              선택 해제
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyPass(myIndex)}
              disabled={!isMyTurn || state.phase !== 'playing' || !state.pile}
              className="px-btn h-10 px-5 text-xs font-bold whitespace-nowrap"
            >
              넘기기
            </button>
            <button
              type="button"
              onClick={() => applyPlay(myIndex, selectedCards)}
              disabled={!selectionValid}
              className="px-btn-gold h-10 px-6 text-xs whitespace-nowrap"
            >
              카드 내기 {selectedCards.length > 0 ? `(${selectedCards.length})` : ''}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
