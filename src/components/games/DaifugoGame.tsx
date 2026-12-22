import { MatMotif } from '../GameMatArt';
import { AvatarScene } from '../AvatarScene';
import { HandRankingsPanel } from '../HandRankingsPanel';
import { OverflowText } from '../OverflowText';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sortHand } from '../../engines/cards';
import {
  canPlayDaifugo,
  chooseBotDaifugoPlay,
  dealDaifugo,
  evaluateDaifugo,
  findAllValidDaifugoMoves,
  getDaifugoClasses,
  getPlayableDaifugoCardIds,
  isEightCut,
  isRevolution,
} from '../../engines/daifugo';
import {
  BOT_DELAY_MS,
  BotSpeed,
  Card,
  CardSortMode,
  RoomSeat,
  UserSettings,
} from '../../types/game';
import {
  addDaifugoRound,
  daifugoTarget,
  DaifugoRuntimeState,
  deserializeDaifugo,
  isBetweenCardRounds,
  serializeDaifugo,
  SerializedDaifugoState,
} from '../../types/match';
import { useTurnAlert } from '../../hooks/useTurnAlert';
import { displayCardPlay } from '../../utils/cardGameLabels';
import { sound } from '../../utils/sound';
import { PixelAvatar, PixelIcon } from '../PixelArt';
import { CardBackStack, PlayingCard } from '../PlayingCard';

interface DaifugoGameProps {
  seats: RoomSeat[];
  isSpectator: boolean;
  canRunBots?: boolean;
  canRematch?: boolean;
  botSpeed: BotSpeed;
  settings: UserSettings;
  initialState?: SerializedDaifugoState;
  remoteState?: SerializedDaifugoState;
  remoteSyncKey?: number;
  paused?: boolean;
  onStateChange?: (state: SerializedDaifugoState, urgent: boolean) => void;
  onLocalStatEvent?: (kind: 'revolution') => void;
  onFinishRound: (finalState: SerializedDaifugoState) => void;
  canAdvanceRound?: boolean;
  onRequestRematch?: (next: { roundNumber: number; prevClasses: Record<string, string> }) => void;
  onSystemLog: (text: string) => void;
  onBackToWaiting: () => void;
  onToggleHighlight: () => void;
}

type RoundState = DaifugoRuntimeState;

function nextActiveIndex(from: number, finishOrder: number[], total: number): number {
  for (let step = 1; step <= total; step++) {
    const idx = (from + step) % total;
    if (!finishOrder.includes(idx)) return idx;
  }
  return from;
}

function createInitialRound(
  seats: RoomSeat[],
  roundNumber: number,
  prevClasses: Record<string, string>
): RoundState {
  const hands = dealDaifugo(seats.length);
  // Start with the holder of 3 of clubs, or index 0
  let starter = 0;
  hands.forEach((h, idx) => {
    if (h.some((c) => c.suit === 'C' && c.value === 3)) starter = idx;
  });
  return {
    roundNumber,
    hands,
    turnIndex: starter,
    pile: null,
    passed: seats.map(() => false),
    finishOrder: [],
    reversed: false,
    revolutionsByMe: 0,
    lastAction: seats.map(() => ''),
    phase: 'playing',
    classes: prevClasses,
  };
}

export function DaifugoGame({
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
  onFinishRound,
  canAdvanceRound = true,
  onRequestRematch,
  onSystemLog,
  onBackToWaiting,
  onToggleHighlight,
}: DaifugoGameProps) {
  const myIndex = useMemo(() => (isSpectator ? -1 : seats.findIndex((s) => s.isMe)), [seats, isSpectator]);
  const hasHumanPlayers = useMemo(() => seats.some((s) => !s.isBot), [seats]);
  const isMultiplayer = useMemo(() => seats.filter((s) => !s.isBot).length > 1, [seats]);
  const [state, setState] = useState<RoundState>(() =>
    initialState ? deserializeDaifugo(initialState, seats.length) : createInitialRound(seats, 1, {})
  );
  const [cutCards, setCutCards] = useState<Card[]>([]);
  const roundStateRef = useRef(state);
  roundStateRef.current = state;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortMode, setSortMode] = useState<CardSortMode>(settings.defaultSort);
  const [callout, setCallout] = useState<{ id: number; text: string; tone: 'gold' | 'red' | 'sky' } | null>(null);
  const previousOrder = useRef(state.reversed);
  const [crownFlip, setCrownFlip] = useState(0);
  useEffect(() => {
    if (previousOrder.current !== state.reversed) {
      previousOrder.current = state.reversed;
      setCrownFlip((count) => count + 1);
    }
  }, [state.reversed]);
  const [shake, setShake] = useState(false);
  const [peekSpectator, setPeekSpectator] = useState(!hasHumanPlayers);
  const [showRankings, setShowRankings] = useState(false);
  const [hintCursor, setHintCursor] = useState(0);
  const reportedRoundRef = useRef<number>(
    initialState?.phase === 'summary' ? initialState.roundNumber : 0
  );
  const pendingEmitRef = useRef<{ urgent: boolean } | null>(null);
  const lastSyncKeyRef = useRef<number>(remoteSyncKey);

  useEffect(() => {
    if (remoteSyncKey === lastSyncKeyRef.current || !remoteState) return;
    lastSyncKeyRef.current = remoteSyncKey;
    pendingEmitRef.current = null;
    setSelectedIds(new Set());
    setHintCursor(0);
    if (remoteState.phase === 'summary') {
      reportedRoundRef.current = remoteState.roundNumber;
    }
    const next = deserializeDaifugo(remoteState, seats.length);
    const previous = roundStateRef.current;
    if (next.phase === 'playing' && !next.pile && next.roundNumber === previous.roundNumber) {
      const remaining = new Set(next.hands.flat().map((card) => card.id));
      const played = previous.hands.flat().filter((card) => !remaining.has(card.id));
      if (played.length > 0 && played.length <= 4 && isEightCut(played, previous.reversed)) setCutCards(played);
    }
    setState(next);
    if (remoteState.phase === 'playing') {
      if (remoteState.pile) sound.play('cardPlay');
      else sound.play('clear');
    }
  }, [remoteSyncKey, remoteState, seats.length]);

  useEffect(() => {
    if (!cutCards.length) return;
    const timeout = window.setTimeout(() => setCutCards([]), 310);
    return () => window.clearTimeout(timeout);
  }, [cutCards]);

  useEffect(() => {
    const pending = pendingEmitRef.current;
    if (!pending) return;
    pendingEmitRef.current = null;
    if ((!isSpectator || canRunBots) && (state.phase === 'playing' || isBetweenCardRounds(state))) {
      onStateChange?.(serializeDaifugo(state), pending.urgent || state.phase === 'summary');
    }
  }, [state, isSpectator, canRunBots, onStateChange]);

  const showCallout = useCallback((text: string, tone: 'gold' | 'red' | 'sky' = 'sky') => {
    setCallout({ id: Date.now() + Math.random(), text, tone });
    if (tone === 'red') {
      setShake(true);
      window.setTimeout(() => setShake(false), 300);
    }
  }, []);


  const applyPlay = useCallback(
    (playerIdx: number, cards: Card[]) => {
      const seat = seats[playerIdx];
      if (!seat) return;
      if (seat.isBot ? !canRunBots : playerIdx !== myIndex) return;
      if (state.phase !== 'playing' || state.turnIndex !== playerIdx) return;
      if (!canPlayDaifugo(cards, state.pile, state.reversed)) return;
      pendingEmitRef.current = {
        urgent: (pendingEmitRef.current?.urgent ?? false) || playerIdx === myIndex || isMultiplayer,
      };
      setState((prev) => {
        if (prev.phase !== 'playing' || prev.turnIndex !== playerIdx) return prev;
        if (!canPlayDaifugo(cards, prev.pile, prev.reversed)) return prev;
        const currentHand = prev.hands[playerIdx] ?? [];
        const handIds = new Set(currentHand.map((c) => c.id));
        if (!cards.every((c) => handIds.has(c.id))) return prev;

        const ev = evaluateDaifugo(cards, prev.reversed)!;
        const revTriggered = isRevolution(cards, prev.reversed);
        const eightCut = isEightCut(cards, prev.reversed);
        const nextReversed = revTriggered ? !prev.reversed : prev.reversed;

        const cardIdSet = new Set(cards.map((c) => c.id));
        const nextHands = prev.hands.map((h, i) =>
          i === playerIdx ? h.filter((c) => !cardIdSet.has(c.id)) : h
        );
        const nextFinish = [...prev.finishOrder];
        const justFinished = nextHands[playerIdx].length === 0 && !nextFinish.includes(playerIdx);
        if (justFinished) nextFinish.push(playerIdx);

        const nextActions = prev.lastAction.map((a, i) => (i === playerIdx ? ev.label : a === '패스' ? '' : a));
        const nextRevByMe = Math.min(50, prev.revolutionsByMe + (revTriggered && seat.isMe ? 1 : 0));

        // Check round end (only 1 or 0 active left)
        if (nextFinish.length >= seats.length - 1) {
          for (let i = 0; i < seats.length; i++) {
            if (!nextFinish.includes(i)) nextFinish.push(i);
          }
          const labels = getDaifugoClasses(seats.length);
          const nextClasses: Record<string, string> = {};
          nextFinish.forEach((pIdx, rankIdx) => {
            const target = seats[pIdx];
            if (target) nextClasses[target.id] = labels[rankIdx] ?? '평민';
          });
          const scores = prev.scores ? addDaifugoRound(prev.scores, nextFinish) : undefined;
          if (scores && Math.max(...scores) >= daifugoTarget(seats.length)) {
            nextFinish.sort((a, b) => scores[b] - scores[a]);
          }
          return {
            ...prev,
            hands: nextHands,
            pile: {
              cards,
              count: ev.count,
              strength: ev.strength,
              baseValue: ev.baseValue,
              ownerIndex: playerIdx,
              ownerName: seat.nickname,
            },
            finishOrder: nextFinish,
            reversed: nextReversed,
            revolutionsByMe: nextRevByMe,
            lastAction: nextActions,
            phase: 'summary',
            classes: nextClasses,
            ...(scores ? { scores } : {}),
          };
        }

        if (eightCut) {
          const nextTurn = justFinished
            ? nextActiveIndex(playerIdx, nextFinish, seats.length)
            : playerIdx;
          return {
            ...prev,
            hands: nextHands,
            pile: null,
            passed: seats.map(() => false),
            finishOrder: nextFinish,
            reversed: nextReversed,
            revolutionsByMe: nextRevByMe,
            turnIndex: nextTurn,
            lastAction: seats.map((_, i) => (i === playerIdx ? `${ev.label} · 8끊기` : '')),
          };
        }

        return {
          ...prev,
          hands: nextHands,
          pile: {
            cards,
            count: ev.count,
            strength: ev.strength,
            baseValue: ev.baseValue,
            ownerIndex: playerIdx,
            ownerName: seat.nickname,
          },
          passed: seats.map(() => false),
          finishOrder: nextFinish,
          reversed: nextReversed,
          revolutionsByMe: nextRevByMe,
          turnIndex: nextActiveIndex(playerIdx, nextFinish, seats.length),
          lastAction: nextActions,
        };
      });

      const ev = evaluateDaifugo(cards, state.reversed);
      if (isRevolution(cards, state.reversed)) {
        if (playerIdx === myIndex) {
          onLocalStatEvent?.('revolution');
        }
        sound.play('revolution');
        showCallout(`⚡ ${seat.nickname} 혁명!`, 'red');
        onSystemLog(`${seat.nickname}님이 4장을 내어 혁명을 발동했습니다! ⚡`);
      } else if (isEightCut(cards, state.reversed)) {
        setCutCards(cards);
        sound.play('clear');
        showCallout('✂️ 8끊기! 한 번 더 내기', 'gold');
      } else {
        sound.play('cardPlay');
        if (ev && (state.hands[playerIdx] ?? []).length === cards.length) {
          showCallout(`🎉 ${seat.nickname} 패 비움!`, 'gold');
          onSystemLog(`${seat.nickname}님이 모든 카드를 내려놓았습니다! 🎉`);
        }
      }
      if (playerIdx === myIndex) {
        setSelectedIds(new Set());
        setHintCursor(0);
      }
    },
    [seats, state.phase, state.turnIndex, state.pile, state.reversed, state.hands, myIndex, canRunBots, isMultiplayer, onLocalStatEvent, showCallout, onSystemLog]
  );

  const applyPass = useCallback(
    (playerIdx: number) => {
      const seat = seats[playerIdx];
      if (!seat) return;
      if (seat.isBot ? !canRunBots : playerIdx !== myIndex) return;
      if (state.phase !== 'playing' || state.turnIndex !== playerIdx || !state.pile) return;
      sound.play('pass');
      pendingEmitRef.current = {
        urgent: (pendingEmitRef.current?.urgent ?? false) || playerIdx === myIndex || isMultiplayer,
      };
      setState((prev) => {
        if (prev.phase !== 'playing' || prev.turnIndex !== playerIdx || !prev.pile) return prev;
        const nextPassed = [...prev.passed];
        nextPassed[playerIdx] = true;
        const nextActions = prev.lastAction.map((a, i) => (i === playerIdx ? '패스' : a));

        const activeIndices = seats
          .map((_, i) => i)
          .filter((i) => !prev.finishOrder.includes(i));
        const ownerActive = activeIndices.includes(prev.pile.ownerIndex);
        const allOthersPassed = activeIndices.every((i) =>
          ownerActive ? i === prev.pile!.ownerIndex || nextPassed[i] : nextPassed[i]
        );

        if (allOthersPassed) {
          const lead = ownerActive
            ? prev.pile.ownerIndex
            : nextActiveIndex(prev.pile.ownerIndex, prev.finishOrder, seats.length);
          sound.play('clear');
          return {
            ...prev,
            pile: null,
            passed: seats.map(() => false),
            turnIndex: lead,
            lastAction: seats.map(() => ''),
          };
        }

        // Advance to next non-finished, non-passed player (or pile owner)
        let next = nextActiveIndex(playerIdx, prev.finishOrder, seats.length);
        for (let guard = 0; guard < seats.length; guard++) {
          if (!nextPassed[next] || next === prev.pile.ownerIndex) break;
          next = nextActiveIndex(next, prev.finishOrder, seats.length);
        }

        if (next === prev.pile.ownerIndex) {
          sound.play('clear');
          return {
            ...prev,
            pile: null,
            passed: seats.map(() => false),
            turnIndex: next,
            lastAction: seats.map(() => ''),
          };
        }

        return {
          ...prev,
          passed: nextPassed,
          turnIndex: next,
          lastAction: nextActions,
        };
      });
      if (playerIdx === myIndex) {
        setSelectedIds(new Set());
        setHintCursor(0);
      }
    },
    [seats, myIndex, canRunBots, isMultiplayer, state.phase, state.turnIndex, state.pile]
  );

  // Report round result once when entering summary phase
  useEffect(() => {
    if (state.phase !== 'summary' || isBetweenCardRounds(state)) return;
    if (reportedRoundRef.current === state.roundNumber) return;
    reportedRoundRef.current = state.roundNumber;

    if (myIndex >= 0 || canRunBots) onFinishRound(serializeDaifugo(state));
  }, [state, myIndex, canRunBots, onFinishRound]);

  // Bot turn runner
  useEffect(() => {
    if (paused || state.phase !== 'playing') return;
    const currentSeat = seats[state.turnIndex];
    if (!currentSeat || !currentSeat.isBot || !canRunBots) return;

    const timer = window.setTimeout(() => {
      const hand = state.hands[state.turnIndex] ?? [];
      const move = chooseBotDaifugoPlay(hand, state.pile, state.reversed);
      if (move) applyPlay(state.turnIndex, move);
      else if (state.pile) applyPass(state.turnIndex);
      else if (hand.length > 0) applyPlay(state.turnIndex, [hand[0]]);
    }, BOT_DELAY_MS[botSpeed]);

    return () => window.clearTimeout(timer);
  }, [paused, state.phase, state.turnIndex, state.hands, state.pile, state.reversed, seats, canRunBots, botSpeed, applyPlay, applyPass]);

  const isMyRawTurn = state.phase === 'playing' && myIndex >= 0 && state.turnIndex === myIndex;
  const isMyTurn = !paused && isMyRawTurn;
  useTurnAlert(isMyRawTurn, paused);
  const myHand = myIndex >= 0 ? (state.hands[myIndex] ?? []) : [];
  const sortedMyHand = useMemo(
    () => sortHand(myHand, sortMode, state.reversed, true),
    [myHand, sortMode, state.reversed]
  );

  const playableIds = useMemo(() => {
    if (!isMyTurn || !settings.highlightPlayable) return new Set<string>();
    return getPlayableDaifugoCardIds(myHand, state.pile, state.reversed);
  }, [isMyTurn, settings.highlightPlayable, myHand, state.pile, state.reversed]);

  const selectedCards = useMemo(
    () => myHand.filter((c) => selectedIds.has(c.id)),
    [myHand, selectedIds]
  );
  const selectedEval = useMemo(
    () => evaluateDaifugo(selectedCards, state.reversed),
    [selectedCards, state.reversed]
  );
  const selectionValid = isMyTurn && canPlayDaifugo(selectedCards, state.pile, state.reversed);

  const toggleCard = (id: string) => {
    if (!isMyTurn) return;
    sound.play('cardSelect');
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleHint = () => {
    if (!isMyTurn) return;
    const moves = findAllValidDaifugoMoves(myHand, state.pile, state.reversed);
    if (moves.length === 0) {
      sound.play('pass');
      showCallout('낼 수 있는 패가 없습니다', 'sky');
      return;
    }
    const pick = moves[hintCursor % moves.length];
    setSelectedIds(new Set(pick.map((c) => c.id)));
    setHintCursor((c) => c + 1);
    sound.play('cardSelect');
  };

  const handleNextRound = () => {
    sound.play('join');
    if (isBetweenCardRounds(state)) {
      if (paused || !canRunBots || !canAdvanceRound) return;
      pendingEmitRef.current = { urgent: true };
      setSelectedIds(new Set());
      setHintCursor(0);
      setState({ ...createInitialRound(seats, state.roundNumber + 1, state.classes), scores: state.scores });
      return;
    }
    if (state.scores && onRequestRematch) {
      onRequestRematch({ roundNumber: 1, prevClasses: {} });
      return;
    }
    if (onRequestRematch && !isSpectator) {
      onRequestRematch({ roundNumber: state.roundNumber + 1, prevClasses: state.classes });
      return;
    }
    setSelectedIds(new Set());
    setHintCursor(0);
    setState((prev) => createInitialRound(seats, prev.roundNumber + 1, prev.classes));
  };

  const opponents = seats
    .map((seat, idx) => ({ seat, idx }))
    .filter(({ idx }) => idx !== myIndex);

  const pileEval = state.pile ? evaluateDaifugo(state.pile.cards, state.reversed) : null;
  const rankLabels = getDaifugoClasses(seats.length);
  const betweenRounds = isBetweenCardRounds(state);
  const mySeat = myIndex >= 0 ? seats[myIndex] : undefined;
  const showOpponentPortraits = opponents.length <= 3;

  return (
    <div className={`flex flex-col h-full min-h-0 gap-2.5 ${shake ? 'animate-board-shake' : ''}`}>
      {/* Table Arena */}
      <div data-game-mat="daifugo" className={`game-mat relative flex-1 min-h-[380px] border-2 border-[#23476C] shadow-[inset_2px_2px_0_rgba(255,255,255,0.22),inset_-2px_-2px_0_rgba(0,0,0,0.25)] p-3 flex flex-col justify-between overflow-hidden`}>

        {/* Top HUD Strip */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/95 pb-2 border-b border-white/15">
            <div className="flex items-center gap-2 tabular-nums">
              <MatMotif key={crownFlip} kind="crown" motion={crownFlip > 0 ? 'flip' : undefined} />
              <span className="font-bold">{state.roundNumber}판</span>
              {state.scores && <span>목표 {daifugoTarget(seats.length)}점</span>}
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className={state.reversed ? 'font-bold text-[#FDE047]' : 'text-white/90'}>
                {state.reversed ? '🔄 혁명 중 (2 → 3 → 조커)' : '기본 서열 (3 → 2 → 조커)'}
              </span>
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
                {state.phase === 'playing'
                  ? isMyTurn
                    ? '내 차례'
                    : `${seats[state.turnIndex]?.nickname ?? '플레이어'} 차례`
                  : '이번 판 종료'}
              </span>
            </div>
          </div>
          {showRankings && (
            <HandRankingsPanel game="daifugo" reversed={state.reversed} onClose={() => setShowRankings(false)} />
          )}
        </div>

        {/* Opponents Row */}
        <div className="flex flex-wrap items-start justify-center gap-2.5 my-2">
          {opponents.map(({ seat, idx }) => {
            const active = state.phase === 'playing' && state.turnIndex === idx;
            const finishedPos = state.finishOrder.indexOf(idx);
            const count = (state.hands[idx] ?? []).length;
            const cls = state.classes[seat.id];
            const action = state.lastAction[idx];
            return (
              <div
                key={seat.id}
                className={`border-2 px-3 py-2 min-w-[140px] ${showOpponentPortraits ? 'max-w-[276px]' : 'max-w-[190px]'} transition-colors ${
                  active
                    ? 'border-[#FBBF24] bg-[#FEF9E7] text-[#1D3550] shadow-[0_3px_0_#B45309]'
                    : finishedPos >= 0
                      ? 'border-[#6488AA] bg-[#DCEAF7]/85 text-[#3B5C7C]'
                      : 'border-[#224568] bg-[#F2F8FF]/95 text-[#1B3C5D]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {showOpponentPortraits ? (
                    <>
                      <AvatarScene avatar={seat.avatar} style={seat.avatarStyle} mode="portrait" className="hidden md:block" />
                      <PixelAvatar avatar={seat.avatar} className="w-8 h-8 md:hidden" />
                    </>
                  ) : (
                    <PixelAvatar avatar={seat.avatar} className="w-8 h-8" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <OverflowText as="p" className="text-xs font-bold">{seat.nickname}</OverflowText>
                    <p className="text-[12px] text-[#4C6E91] tabular-nums">
                      {finishedPos >= 0 ? `${finishedPos + 1}위 완료` : `${count}장`}
                      {cls && <> · {cls === '대부호' && <MatMotif kind="crown" />}{cls}</>}
                    </p>
                    <div className="flex items-center justify-between gap-2 min-h-[24px]">
                      {finishedPos < 0 ? <CardBackStack count={count} compact /> : <span />}
                      {action && (
                        <OverflowText className="min-w-0 text-[12px] font-bold text-[#1D4ED8]">
                          {displayCardPlay(action)}
                        </OverflowText>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Pile */}
        <div className="flex-1 flex flex-col items-center justify-center py-2 relative">
          {state.pile ? (
            <div className="flex flex-col items-center gap-2">
              <div key={state.pile.cards.map((card) => card.id).join('-')} className="card-table-drop flex items-center justify-center gap-1.5">
                {state.pile.cards.map((card) => (
                  <PlayingCard key={card.id} card={card} size="md" koreanJokers />
                ))}
              </div>
              <p className="text-xs font-bold text-white bg-[#132E47]/65 px-3 py-1 border border-white/25 tabular-nums">
                {state.pile.ownerName} · {pileEval && displayCardPlay(pileEval.label)}
              </p>
            </div>
          ) : cutCards.length > 0 ? (
            <div key={cutCards.map((card) => card.id).join('-')} className="card-table-drop flex items-center justify-center gap-1.5">
              {cutCards.map((card) => <PlayingCard key={card.id} card={card} size="md" koreanJokers />)}
            </div>
          ) : (
            <div className="mat-center-note px-6 py-4 text-center text-white/85 text-xs">
              먼저 낼 차례입니다. 원하는 장수(1~4장)로 시작하세요.
            </div>
          )}

          {/* Brief Floating Callout */}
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

        {/* Bottom Player / Spectator Bar */}
        {isSpectator || myIndex < 0 || !mySeat ? (
          <div className="bg-[#122D46]/70 border-2 border-white/25 p-2.5 text-white text-xs">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <PixelIcon name="eye" className="w-4 h-4" />
                {hasHumanPlayers ? '관전 모드 · 실시간 경기 관전 중' : '관전 모드 · 실시간 봇 대전 중'}
              </span>
              <span className="text-white/80">
                현재 차례 {seats[state.turnIndex]?.nickname ?? '플레이어'}
              </span>
            </div>
            {!hasHumanPlayers && peekSpectator && state.hands[state.turnIndex] && (
              <div className="flex items-center overflow-x-auto pb-1 pt-1">
                {sortHand(state.hands[state.turnIndex] ?? [], 'rank', state.reversed, true).map((c) => (
                  <PlayingCard key={c.id} card={c} size="sm" overlap koreanJokers />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-[#122D46]/55 border-2 border-white/20 p-2.5">
            {/* Hand Utility Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-white">
              <div className="flex items-center gap-2">
                <PixelAvatar avatar={mySeat.avatar} className="w-6 h-6" />
                <span className="font-bold">
                  {mySeat.nickname} ({myHand.length}장)
                </span>
                {state.classes[mySeat.id] && (
                  <span className="text-[#FDE68A] font-bold">
                    · {state.classes[mySeat.id]}
                  </span>
                )}
                {selectedEval && (
                  <span className="text-[#BAE6FD] font-bold">
                    · 선택 {displayCardPlay(selectedEval.label)}
                  </span>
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

            {/* Player Hand Fan */}
            <div className="flex items-end gap-3">
              <AvatarScene avatar={mySeat.avatar} style={mySeat.avatarStyle} mode="portrait" className="hidden xl:block self-center" />
              <div className="flex-1 flex items-end justify-start sm:justify-center overflow-x-auto pt-6 pb-2 px-2 min-h-[118px]">
                {sortedMyHand.length === 0 ? (
                  <p className="text-sm font-bold text-[#FEF08A] py-6">
                    손패를 모두 비웠습니다! 이번 판이 끝나기를 기다리는 중…
                  </p>
                ) : (
                  sortedMyHand.map((card) => {
                    const selected = selectedIds.has(card.id);
                    const playable = isMyTurn && settings.highlightPlayable && playableIds.has(card.id);
                    const dimmed = isMyTurn && settings.highlightPlayable && Boolean(state.pile) && !playable && !selected;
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
                        disabled={!isMyTurn}
                        onClick={() => toggleCard(card.id)}
                      />
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* Round Summary Overlay */}
        {state.phase === 'summary' && (
          <div className="absolute inset-0 bg-[#0D2236]/75 flex items-center justify-center p-4 z-40">
            <div className="px-window w-full max-w-sm">
              <header className="px-titlebar px-3 py-2 flex items-center gap-2">
                <PixelIcon name="crown" className="w-6 h-6" />
                <h2 className="font-pixel-display text-lg text-[#153452]">
                  {state.scores && !betweenRounds ? '대부호 최종 결과' : `${state.roundNumber}판 결과`}
                </h2>
              </header>
              <div className="p-4 space-y-3 bg-[#F4FAFF]">
                <ol className="divide-y divide-[#CBE1F6] border-2 border-[#6B95BD] bg-white">
                  {state.finishOrder.map((pIdx, rankIdx) => {
                    const seat = seats[pIdx];
                    if (!seat) return null;
                    return (
                      <li
                        key={seat.id}
                        className={`flex items-center justify-between px-3 py-2 text-xs ${
                          seat.isMe ? 'bg-[#DDF0FF] font-bold' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-5 font-bold tabular-nums">{rankIdx + 1}</span>
                          <PixelAvatar avatar={seat.avatar} className="w-6 h-6" />
                          <span>
                            {seat.nickname}
                            {seat.isMe ? ' (나)' : ''}
                          </span>
                        </div>
                        <span className={rankIdx === 0 ? 'font-bold text-[#9A5B00]' : 'text-[#4C6E91]'}>
                          {state.scores
                            ? `${betweenRounds ? `+${seats.length - rankIdx} · 누적 ` : ''}${state.scores[pIdx]}점`
                            : rankLabels[rankIdx]}
                        </span>
                      </li>
                    );
                  })}
                </ol>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {betweenRounds && !canRunBots && (
                    <span className="text-xs text-[#4C6E91] mr-auto">방장이 다음 판을 시작합니다</span>
                  )}
                  {!betweenRounds && <button type="button" onClick={onBackToWaiting} className="px-btn h-10 px-4 text-xs font-bold">
                    대기실로
                  </button>}
                  {(betweenRounds ? canRunBots : canRematch) && (
                    <button type="button" disabled={betweenRounds && (paused || !canAdvanceRound)} onClick={handleNextRound} className="px-btn-gold h-10 px-5 text-xs">
                      {betweenRounds || !state.scores ? '다음 판' : '다시 하기'}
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
              disabled={!isMyTurn}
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
              disabled={!isMyTurn || !state.pile}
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
