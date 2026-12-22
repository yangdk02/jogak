import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyCallOneCard,
  applyCatchOneCard,
  applyOneCardDraw,
  applyOneCardPlay,
  applyOneCardSuitSelect,
  chooseBotOneCardMove,
  createInitialOneCardState,
  formatOneCardLabel,
  getPlayableOneCardIds,
  ONE_CARD_BANKRUPT_LIMIT,
  ONE_CARD_DANGER_LIMIT,
  ONE_CARD_SUIT_NAME,
  ONE_CARD_SUIT_SYMBOL,
  ONE_CARD_SUITS,
  OneCardState,
  OneCardSuit,
  sortOneCardHand,
} from '../../engines/onecard';
import { useTurnAlert } from '../../hooks/useTurnAlert';
import {
  BOT_DELAY_MS,
  BotSpeed,
  RoomSeat,
  UserSettings,
} from '../../types/game';
import {
  deserializeOneCard,
  serializeOneCard,
  SerializedOneCardState,
} from '../../types/match';
import { sound } from '../../utils/sound';
import { AvatarScene } from '../AvatarScene';
import { HandRankingsPanel } from '../HandRankingsPanel';
import { OverflowText } from '../OverflowText';
import { PixelAvatar, PixelIcon } from '../PixelArt';
import { CardBackStack, PlayingCard } from '../PlayingCard';

interface OneCardGameProps {
  seats: RoomSeat[];
  isSpectator: boolean;
  canRunBots?: boolean;
  canRematch?: boolean;
  botSpeed: BotSpeed;
  settings: UserSettings;
  initialState?: SerializedOneCardState;
  remoteState?: SerializedOneCardState;
  remoteSyncKey?: number;
  paused?: boolean;
  onStateChange?: (state: SerializedOneCardState, urgent: boolean) => void;
  onLocalStatEvent?: (kind: 'onecard') => void;
  onFinishMatch: (finalState: SerializedOneCardState) => void;
  onRequestRematch?: (nextGameId: number) => void;
  onSystemLog: (text: string) => void;
  onBackToWaiting: () => void;
  onToggleHighlight: () => void;
}

const SUIT_COLOR: Record<OneCardSuit, string> = {
  S: 'text-[#182B40]',
  C: 'text-[#182B40]',
  D: 'text-[#C92A2A]',
  H: 'text-[#C92A2A]',
};

export function OneCardGame({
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
  onRequestRematch,
  onSystemLog,
  onBackToWaiting,
  onToggleHighlight,
}: OneCardGameProps) {
  const myIndex = useMemo(() => (isSpectator ? -1 : seats.findIndex((s) => s.isMe)), [seats, isSpectator]);
  const hasHumanPlayers = useMemo(() => seats.some((s) => !s.isBot), [seats]);
  const [state, setState] = useState<OneCardState>(() =>
    initialState
      ? deserializeOneCard(initialState, seats.length)
      : createInitialOneCardState(seats.length, 1)
  );
  const [callout, setCallout] = useState<{ id: number; text: string; tone: 'gold' | 'red' | 'sky' } | null>(null);
  const [shake, setShake] = useState(false);
  const [showRankings, setShowRankings] = useState(false);
  const [peekSpectator, setPeekSpectator] = useState(!hasHumanPlayers);

  const reportedGameRef = useRef<number>(initialState?.phase === 'summary' ? initialState.gameId : 0);
  const pendingEmitRef = useRef<{ urgent: boolean } | null>(null);
  const lastSyncKeyRef = useRef<number>(remoteSyncKey);
  const skippedOneCardKeyRef = useRef<string | null>(null);

  // Sync incoming remote state
  useEffect(() => {
    if (remoteSyncKey === lastSyncKeyRef.current || !remoteState) return;
    lastSyncKeyRef.current = remoteSyncKey;
    pendingEmitRef.current = null;
    if (remoteState.phase === 'summary') {
      reportedGameRef.current = remoteState.gameId;
    }
    const next = deserializeOneCard(remoteState, seats.length);
    setState(next);
    if (remoteState.phase === 'playing') {
      if (remoteState.attackStack > 0) sound.play('bomb');
      else sound.play('cardPlay');
    }
  }, [remoteSyncKey, remoteState, seats.length]);

  // Emit state updates to Firestore
  useEffect(() => {
    const pending = pendingEmitRef.current;
    if (!pending) return;
    pendingEmitRef.current = null;
    if ((!isSpectator || canRunBots) && state.phase === 'playing') {
      onStateChange?.(serializeOneCard(state), pending.urgent);
    }
  }, [state, isSpectator, canRunBots, onStateChange]);

  const showCallout = useCallback((text: string, tone: 'gold' | 'red' | 'sky' = 'sky') => {
    setCallout({ id: Date.now() + Math.random(), text, tone });
    if (tone === 'red') {
      setShake(true);
      window.setTimeout(() => setShake(false), 300);
    }
  }, []);

  // Auto-dismiss callout
  useEffect(() => {
    if (!callout) return;
    const t = window.setTimeout(() => setCallout(null), 1500);
    return () => window.clearTimeout(t);
  }, [callout]);

  // Finish match notification
  useEffect(() => {
    if (state.phase === 'summary' && reportedGameRef.current !== state.gameId) {
      reportedGameRef.current = state.gameId;
      const serialized = serializeOneCard(state);
      onFinishMatch(serialized);
    }
  }, [state, onFinishMatch]);

  const isMyTurn =
    !isSpectator &&
    state.phase === 'playing' &&
    myIndex >= 0 &&
    !state.bankrupt[myIndex] &&
    state.turnIndex === myIndex;

  useTurnAlert(isMyTurn, paused);

  const applyResult = useCallback(
    (result: ReturnType<typeof applyOneCardPlay>, urgent = true) => {
      if (!result) return;
      if (result.soundEvent) sound.play(result.soundEvent);
      if (result.callout) showCallout(result.callout.text, result.callout.tone);
      if (result.log) onSystemLog(result.log);
      pendingEmitRef.current = { urgent };
      setState(result.state);
    },
    [showCallout, onSystemLog]
  );

  // Bot automation (only controller runs bots)
  useEffect(() => {
    if (paused || !canRunBots || state.phase !== 'playing') return;

    // 1. If a bot dropped to 1 card and hasn't called One Card yet, call it with high probability after a short window
    if (state.oneCardWindowIndex !== null) {
      const targetIdx = state.oneCardWindowIndex;
      const targetSeat = seats[targetIdx];
      const windowKey = `${state.gameId}-${state.discardPile.length}-${targetIdx}`;
      if (
        targetSeat?.isBot &&
        !state.bankrupt[targetIdx] &&
        !state.saidOneCard[targetIdx] &&
        (state.hands[targetIdx]?.length ?? 0) === 1 &&
        skippedOneCardKeyRef.current !== windowKey
      ) {
        const shouldCall = Math.random() < 0.85;
        if (shouldCall) {
          const timer = window.setTimeout(() => {
            const res = applyCallOneCard(state, targetIdx, targetSeat.nickname, false);
            applyResult(res, false);
          }, Math.max(350, Math.round(BOT_DELAY_MS[botSpeed] * 0.55)));
          return () => window.clearTimeout(timer);
        }
        skippedOneCardKeyRef.current = windowKey;
      }
    }

    // 2. If it's a bot's turn, execute move
    const seat = seats[state.turnIndex];
    if (!seat?.isBot || state.bankrupt[state.turnIndex]) return;

    const timer = window.setTimeout(() => {
      const move = chooseBotOneCardMove(state, state.turnIndex);
      if (move.type === 'suit') {
        applyResult(applyOneCardSuitSelect(state, state.turnIndex, move.suit, seat.nickname));
      } else if (move.type === 'play') {
        applyResult(applyOneCardPlay(state, state.turnIndex, move.cardId, seat.nickname));
      } else {
        applyResult(applyOneCardDraw(state, state.turnIndex, seat.nickname));
      }
    }, BOT_DELAY_MS[botSpeed]);

    return () => window.clearTimeout(timer);
  }, [state, seats, paused, canRunBots, botSpeed, applyResult]);

  const handlePlayCard = (cardId: string) => {
    if (!isMyTurn || paused || myIndex < 0) return;
    const myName = seats[myIndex]?.nickname ?? '플레이어';
    const res = applyOneCardPlay(state, myIndex, cardId, myName);
    if (!res) return;
    applyResult(res);
  };

  const handleDraw = () => {
    if (!isMyTurn || paused || state.pendingSuitSelect || myIndex < 0) return;
    const myName = seats[myIndex]?.nickname ?? '플레이어';
    const res = applyOneCardDraw(state, myIndex, myName);
    applyResult(res);
  };

  const handleSelectSuit = (suit: OneCardSuit) => {
    if (!isMyTurn || paused || !state.pendingSuitSelect || myIndex < 0) return;
    const myName = seats[myIndex]?.nickname ?? '플레이어';
    const res = applyOneCardSuitSelect(state, myIndex, suit, myName);
    applyResult(res);
  };

  const handleCallOneCard = () => {
    if (isSpectator || paused || myIndex < 0) return;
    const myName = seats[myIndex]?.nickname ?? '플레이어';
    const res = applyCallOneCard(state, myIndex, myName, true);
    if (res) {
      onLocalStatEvent?.('onecard');
      applyResult(res, true);
    }
  };

  const handleCatchOneCard = (targetIdx: number) => {
    if (isSpectator || paused || myIndex < 0 || targetIdx === myIndex || state.bankrupt[myIndex]) return;
    const myName = seats[myIndex]?.nickname ?? '플레이어';
    const targetName = seats[targetIdx]?.nickname ?? '상대';
    const res = applyCatchOneCard(state, myName, targetIdx, targetName);
    applyResult(res, true);
  };

  const handleRematch = () => {
    sound.play('join');
    if (onRequestRematch && !isSpectator) {
      onRequestRematch(state.gameId + 1);
      return;
    }
    setState(createInitialOneCardState(seats.length, state.gameId + 1));
  };

  const myHand = useMemo(
    () => (myIndex >= 0 ? sortOneCardHand(state.hands[myIndex] ?? []) : []),
    [state.hands, myIndex]
  );
  const playableIds = useMemo(
    () => (isMyTurn ? getPlayableOneCardIds(myHand, state) : new Set<string>()),
    [isMyTurn, myHand, state]
  );

  const canCallOneCard =
    !isSpectator &&
    state.phase === 'playing' &&
    myIndex >= 0 &&
    !state.bankrupt[myIndex] &&
    myHand.length === 1 &&
    !state.saidOneCard[myIndex];

  const opponents = seats
    .map((seat, idx) => ({ seat, idx }))
    .filter(({ idx }) => idx !== myIndex);

  const showOpponentPortraits = opponents.length <= 3;
  const mySeat = myIndex >= 0 ? seats[myIndex] : undefined;
  const myIsBankrupt = myIndex >= 0 && state.bankrupt[myIndex];
  const myIsDanger = myIndex >= 0 && !myIsBankrupt && myHand.length >= ONE_CARD_DANGER_LIMIT;
  const topCardIsJoker = state.topCard.suit === 'J';
  const winnerSeat = state.winnerIndex !== null ? seats[state.winnerIndex] : null;
  const isClockwise = state.direction === 1;

  return (
    <div className={`flex flex-col h-full min-h-0 gap-2.5 ${shake ? 'animate-board-shake' : ''}`}>
      {/* Table Arena */}
      <div
        data-game-mat="onecard"
        className={`game-mat relative flex-1 min-h-[380px] border-2 ${
          state.attackStack > 0 ? 'border-[#DC2626]' : 'border-[#23476C]'
        } shadow-[inset_2px_2px_0_rgba(255,255,255,0.2),inset_-2px_-2px_0_rgba(0,0,0,0.28)] p-3 flex flex-col justify-between overflow-hidden`}
      >

        {/* Subtle Directional Table Border Indicator */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-1.5 -z-10 border border-solid ${
            state.attackStack > 0
              ? 'border-[#FCA5A5]/65'
              : isClockwise
                ? 'border-[#BAE6FD]/35'
                : 'border-[#FDE68A]/55'
          }`}
        />

        {/* Top HUD */}
        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/95 pb-2 border-b border-white/15">
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 font-bold border ${
                  isClockwise
                    ? 'border-[#93C5FD]/60 bg-[#0F3946]/70 text-[#E0F2FE]'
                    : 'border-[#FCD34D]/80 bg-[#78350F]/70 text-[#FEF08A]'
                }`}
              >
                <span className="inline-block transition-transform duration-300">
                  {isClockwise ? '↻' : '↺'}
                </span>
                {isClockwise ? '시계 방향' : '반시계 방향'}
              </span>
              <span className="text-white/90">덱 {state.deck.length}장</span>
              <span className="text-white/50">·</span>
              <span className="text-white/90">파산 {ONE_CARD_BANKRUPT_LIMIT}장↑</span>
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
                {showRankings ? '규칙 끄기' : '규칙 보기'}
              </button>
              <span className="font-bold text-[#FEF08A] whitespace-nowrap">
                {state.phase === 'playing'
                  ? isMyTurn
                    ? state.pendingSuitSelect
                      ? '문양 선택 중'
                      : state.pendingKFollowUp
                        ? 'K 한 장 더!'
                        : '내 차례'
                    : `${seats[state.turnIndex]?.nickname ?? '플레이어'} 차례`
                  : '게임 종료'}
              </span>
            </div>
          </div>

          {showRankings && (
            <HandRankingsPanel game="onecard" onClose={() => setShowRankings(false)} />
          )}
        </div>

        {/* Opponents Row */}
        <div className="relative z-10 flex flex-wrap items-start justify-center gap-2 my-2">
          {opponents.map(({ seat, idx }) => {
            const active = state.phase === 'playing' && state.turnIndex === idx && !state.bankrupt[idx];
            const count = (state.hands[idx] ?? []).length;
            const isBankrupt = state.bankrupt[idx];
            const isDanger = !isBankrupt && count >= ONE_CARD_DANGER_LIMIT;
            const saidOne = state.saidOneCard[idx] && count === 1;
            const catchable =
              !isSpectator &&
              state.phase === 'playing' &&
              myIndex >= 0 &&
              !myIsBankrupt &&
              idx !== myIndex &&
              state.oneCardWindowIndex === idx &&
              count === 1 &&
              !state.saidOneCard[idx] &&
              !isBankrupt;
            const action = state.lastAction[idx];

            return (
              <div
                key={seat.id}
                className={`border-2 px-3 py-2 min-w-[140px] ${
                  showOpponentPortraits ? 'max-w-[270px]' : 'max-w-[185px]'
                } transition-colors ${
                  isBankrupt
                    ? 'border-[#7F1D1D] bg-[#FEE2E2]/80 text-[#7F1D1D] opacity-75'
                    : active
                      ? 'border-[#FBBF24] bg-[#FEF9E7] text-[#1D3550] shadow-[0_3px_0_#B45309]'
                      : isDanger
                        ? 'border-[#DC2626] bg-[#FFF5F5] text-[#7F1D1D]'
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
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px] tabular-nums">
                      {isBankrupt ? (
                        <span className="px-1.5 py-0.5 font-bold bg-[#DC2626] text-white">파산</span>
                      ) : (
                        <span
                          className={
                            isDanger
                              ? 'px-1.5 py-0.5 font-bold bg-[#DC2626] text-white'
                              : 'text-[#4C6E91] font-bold'
                          }
                        >
                          {count}장{isDanger ? ' 위험!' : ''}
                        </span>
                      )}
                      {!isBankrupt && count === 1 && !saidOne && <span className="mat-single-card" aria-hidden="true">1!</span>}
                      {saidOne && (
                        <span className="px-1.5 py-0.5 font-bold bg-[#F59E0B] text-white">원카드!</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 min-h-[24px]">
                      {!isBankrupt && !(isSpectator && peekSpectator) && (
                        <CardBackStack count={count} compact />
                      )}
                      {catchable ? (
                        <button
                          type="button"
                          onClick={() => handleCatchOneCard(idx)}
                          className="px-btn-danger h-6 px-2 text-xs font-bold whitespace-nowrap"
                        >
                          원카드 잡기!
                        </button>
                      ) : action ? (
                        <OverflowText className="min-w-0 text-xs font-bold text-[#1D4ED8]">
                          {action}
                        </OverflowText>
                      ) : null}
                    </div>
                  </div>
                </div>
                {isSpectator && peekSpectator && !isBankrupt && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {sortOneCardHand(state.hands[idx] ?? []).map((card) => (
                      <span
                        key={card.id}
                        className="px-1 py-0.5 bg-white border border-[#94A3B8] text-xs font-bold text-[#182B40]"
                      >
                        {formatOneCardLabel(card)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Center Table: Deck (Left) + Discard & Active Suit (Right) */}
        <div className="relative z-10 flex-1 flex items-center justify-center py-2">
          <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10">
            {/* Left: Draw Deck */}
            <button
              type="button"
              onClick={handleDraw}
              disabled={!isMyTurn || state.pendingSuitSelect || paused}
              className={`group relative flex flex-col items-center gap-1.5 p-2 border-2 transition-transform ${
                isMyTurn && !state.pendingSuitSelect
                  ? state.attackStack > 0
                    ? 'border-[#FCA5A5] bg-[#7F1D1D]/45 hover:-translate-y-0.5 cursor-pointer'
                    : 'border-[#BAE6FD]/80 bg-[#0E3F47]/45 hover:-translate-y-0.5 cursor-pointer'
                  : 'border-white/25 bg-[#0E3F47]/25 cursor-default opacity-85'
              }`}
              aria-label={
                state.attackStack > 0
                  ? `공격 카드 ${state.attackStack}장 먹기`
                  : state.pendingKFollowUp
                    ? '1장 먹고 턴 종료'
                    : '덱에서 카드 1장 뽑기'
              }
            >
              <div className="mat-card-slot relative w-16 h-24 sm:w-[70px] sm:h-[104px] border-2 border-[#1F4266] bg-[#5B9BD5] shadow-[4px_5px_0_rgba(12,31,49,0.5),inset_2px_2px_0_#A9D1F7,inset_-2px_-2px_0_#2F6192] flex flex-col items-center justify-center">
                <div className="w-10 h-16 border-2 border-[#E0F2FE] bg-[#3B78B2] flex items-center justify-center">
                  <span className="font-pixel-display text-sm text-white tabular-nums">
                    {state.deck.length}
                  </span>
                </div>
                {state.attackStack > 0 && (
                  <span className="absolute -top-3 -right-3 px-2 py-0.5 bg-[#DC2626] border-2 border-[#FEE2E2] text-white text-xs font-bold tabular-nums shadow-[0_2px_0_rgba(0,0,0,0.4)]">
                    +{state.attackStack}장 먹기
                  </span>
                )}
              </div>
              <span className="text-[12px] font-bold text-white/95 whitespace-nowrap">
                {state.attackStack > 0
                  ? isMyTurn
                    ? '클릭: 공격 받기'
                    : `누적 +${state.attackStack}장`
                  : state.pendingKFollowUp && isMyTurn
                    ? '1장 먹고 끝내기'
                    : '덱 뽑기'}
              </span>
            </button>

            {/* Right: Discard Pile + Large Effective Suit */}
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-center gap-1.5">
                <div key={state.topCard.id} className="card-table-drop mat-card-slot">
                  <PlayingCard card={state.topCard} size="lg" />
                </div>
                <span className="text-[12px] font-bold text-white/95 whitespace-nowrap">
                  {topCardIsJoker
                    ? state.topCard.value === 15
                      ? '컬러 조커 (+7)'
                      : '흑백 조커 (+5)'
                    : formatOneCardLabel(state.topCard)}
                </span>
              </div>

              <div
                className={`flex flex-col items-center justify-center min-w-[76px] px-3 py-2 border-2 ${
                  state.freePlayAfterJoker
                    ? 'border-[#FDE047] bg-[#4C1D95]/90 text-[#FEF08A]'
                    : state.suitChangedBySeven
                      ? 'border-[#FBBF24] bg-[#FEF9E7] shadow-[0_3px_0_#B45309]'
                      : 'border-[#23476C] bg-white/95'
                }`}
                aria-label={
                  state.freePlayAfterJoker
                    ? '아무 카드나 제출 가능'
                    : `현재 문양 ${ONE_CARD_SUIT_NAME[state.currentSuit]}`
                }
              >
                {state.freePlayAfterJoker ? (
                  <>
                    <span className="text-lg font-bold leading-none">★</span>
                    <span className="text-xs font-bold mt-1 whitespace-nowrap">자유 제출</span>
                  </>
                ) : (
                  <>
                    <span className={`text-3xl leading-none ${SUIT_COLOR[state.currentSuit]}`}>
                      {ONE_CARD_SUIT_SYMBOL[state.currentSuit]}
                    </span>
                    <span className={`text-xs font-bold mt-1 whitespace-nowrap ${SUIT_COLOR[state.currentSuit]}`}>
                      {ONE_CARD_SUIT_NAME[state.currentSuit]}
                      {state.suitChangedBySeven ? '!' : ''}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>


          {/* Floating Callout */}
          {callout && (
            <div
              key={callout.id}
              className={`pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 border-2 px-4 py-1.5 text-sm font-bold whitespace-nowrap shadow-[0_4px_0_rgba(0,0,0,0.35)] ${
                callout.tone === 'red'
                  ? 'border-[#FEE2E2] bg-[#B91C1C] text-white'
                  : callout.tone === 'gold'
                    ? 'border-[#FEF08A] bg-[#B45309] text-white'
                    : 'border-[#DBEAFE] bg-[#1D4ED8] text-white'
              }`}
            >
              {callout.text}
            </div>
          )}

          {/* Only 1 popup modal: Suit Selection when 7 is played */}
          {state.phase === 'playing' && state.pendingSuitSelect && isMyTurn && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="문양 선택"
              className="absolute inset-0 z-40 flex items-center justify-center bg-black/45 p-4"
            >
              <div className="px-window bg-[#F4FAFF] p-[16px] space-y-3 text-center max-w-[340px] w-full">
                <p className="font-bold text-sm text-[#163656]">다음 차례 문양 선택</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-[8px]">
                  {ONE_CARD_SUITS.map((suit) => (
                    <button
                      key={suit}
                      type="button"
                      onClick={() => handleSelectSuit(suit)}
                      aria-label={ONE_CARD_SUIT_NAME[suit]}
                      className={`px-btn min-h-[76px] py-[10px] px-[8px] flex flex-col items-center justify-center gap-[6px] font-bold hover:bg-[#DBEAFE] ${SUIT_COLOR[suit]}`}
                    >
                      <span className="text-2xl leading-none">{ONE_CARD_SUIT_SYMBOL[suit]}</span>
                      <span className="text-[12px] leading-none whitespace-nowrap">{ONE_CARD_SUIT_NAME[suit]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Match Summary Overlay */}
          {state.phase === 'summary' && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
              <div className="px-window bg-[#F4FAFF] p-5 space-y-4 max-w-md w-full text-xs text-[#163656]">
                <div className="flex items-center justify-center gap-2">
                  <PixelIcon name="trophy" className="w-6 h-6" />
                  <h2 className="font-pixel-display text-2xl text-[#173758]">
                    {winnerSeat ? `${winnerSeat.nickname} 승리!` : '게임 종료'}
                  </h2>
                </div>
                <p className="text-center text-[#446A8F]">
                  {state.finishReason === 'last_standing'
                    ? '다른 플레이어가 모두 파산해 최후의 1인으로 승리했습니다.'
                    : state.finishReason === 'deck_empty'
                      ? '더 이상 뽑을 카드가 없어 가장 적은 손패를 가진 플레이어가 승리했습니다.'
                      : '가장 먼저 손패를 0장으로 만들었습니다.'}
                </p>
                <div className="px-subwindow bg-white divide-y divide-[#D7E9FA]">
                  {seats.map((seat, idx) => {
                    const isWinner = idx === state.winnerIndex;
                    const count = (state.hands[idx] ?? []).length;
                    const isBankrupt = state.bankrupt[idx];
                    return (
                      <div
                        key={seat.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 ${
                          isWinner ? 'bg-[#FEF9E7] font-bold' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <PixelAvatar avatar={seat.avatar} className="w-6 h-6" />
                          <OverflowText>{seat.nickname}</OverflowText>
                          {isWinner && <span className="text-[#B45309] font-bold">승리</span>}
                        </div>
                        <span className="tabular-nums whitespace-nowrap">
                          {isBankrupt ? '파산' : `${count}장 남음`}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-center gap-2">
                  {canRematch && (
                    <button
                      type="button"
                      onClick={handleRematch}
                      className="px-btn-gold h-9 px-4 font-bold"
                    >
                      다시 하기
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onBackToWaiting}
                    className="px-btn h-9 px-4 font-bold"
                  >
                    대기실로
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Player Hand & Controls */}
      {!isSpectator && myIndex >= 0 && (
        <section
          aria-label="내 손패"
          className={`px-panel p-3 space-y-2.5 ${myIsBankrupt ? 'opacity-70' : ''}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {mySeat && (
                <AvatarScene
                  avatar={mySeat.avatar}
                  style={mySeat.avatarStyle}
                  mode="portrait"
                  className="hidden sm:block"
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <strong className="text-[#163656]">{mySeat?.nickname ?? '나'}</strong>
                  <span
                    className={`px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                      myIsBankrupt
                        ? 'bg-[#DC2626] text-white'
                        : myIsDanger
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-[#E4F2FE] text-[#1D4ED8]'
                    }`}
                  >
                    {myIsBankrupt ? '파산' : `${myHand.length}장${myIsDanger ? ' 위험!' : ''}`}
                  </span>
                  {state.saidOneCard[myIndex] && myHand.length === 1 && (
                    <span className="px-1.5 py-0.5 text-xs font-bold bg-[#F59E0B] text-white">
                      원카드!
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#4C6E91]">
                  {myIsBankrupt
                    ? '16장 이상으로 파산했습니다. 게임 종료를 기다리는 중입니다.'
                    : isMyTurn
                      ? state.pendingSuitSelect
                        ? '중앙에서 다음 문양을 선택하세요.'
                        : state.attackStack > 0
                          ? `공격 +${state.attackStack}장 누적! 이어받기/3 방어 또는 덱을 눌러 받으세요.`
                          : state.pendingKFollowUp
                            ? '같은 문양/K를 1장 더 내거나 1장 뽑아 턴을 종료하세요.'
                            : playableIds.size > 0
                              ? '강조된 카드를 클릭하면 바로 제출됩니다.'
                              : '낼 수 있는 카드가 없습니다. 1장을 뽑으세요.'
                      : '상대 차례를 기다리는 중입니다.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {canCallOneCard && (
                <button
                  type="button"
                  onClick={handleCallOneCard}
                  className="px-btn-gold h-9 px-3.5 text-xs font-bold whitespace-nowrap"
                >
                  원카드!
                </button>
              )}
              <button
                type="button"
                disabled={!isMyTurn || state.pendingSuitSelect || paused}
                onClick={handleDraw}
                className={`${state.attackStack > 0 && isMyTurn ? 'px-btn-danger' : 'px-btn-primary'} h-9 px-3 text-xs font-bold whitespace-nowrap disabled:opacity-50`}
              >
                {state.attackStack > 0
                  ? `+${state.attackStack}장 먹기`
                  : state.pendingKFollowUp
                    ? '1장 먹고 끝내기'
                    : '1장 뽑기'}
              </button>
              <button
                type="button"
                onClick={onToggleHighlight}
                className="px-btn h-9 px-2.5 text-xs font-bold whitespace-nowrap"
              >
                {settings.highlightPlayable ? '강조 ON' : '강조 OFF'}
              </button>
            </div>
          </div>

          <div className="flex items-end gap-0 overflow-x-auto px-scroll pt-5 pb-1 min-h-[116px]">
            {myHand.length === 0 ? (
              <p className="text-xs text-[#4C6E91] m-auto">손패가 없습니다!</p>
            ) : (
              myHand.map((card) => {
                const canPlay = isMyTurn && !state.pendingSuitSelect && playableIds.has(card.id);
                const dim = isMyTurn && !state.pendingSuitSelect && !canPlay && settings.highlightPlayable;
                return (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    size="md"
                    overlap
                    playable={canPlay && settings.highlightPlayable}
                    dimmed={dim}
                    disabled={!canPlay || paused}
                    onClick={() => handlePlayCard(card.id)}
                  />
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
