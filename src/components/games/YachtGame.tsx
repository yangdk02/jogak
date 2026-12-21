import { AvatarScene } from '../AvatarScene';
import { HandRankingsPanel } from '../HandRankingsPanel';
import { OverflowText } from '../OverflowText';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_CATEGORIES,
  calculateYachtScore,
  chooseBotYachtCategory,
  chooseBotYachtLocks,
  getTotalScore,
  getUpperBonus,
  getUpperSum,
  LOWER_CATEGORIES,
  rollDie,
  UPPER_CATEGORIES,
  YachtCategory,
  YachtScoreSheet,
} from '../../engines/yacht';
import { BOT_DELAY_MS, BotSpeed, RoomSeat, UserSettings, YachtResultPayload } from '../../types/game';
import { sanitizeYachtState, SerializedYachtState } from '../../types/match';
import { useTurnAlert } from '../../hooks/useTurnAlert';
import { sound } from '../../utils/sound';
import { MonaEmoji, PixelAvatar, PixelIcon } from '../PixelArt';
import { PixelDice } from '../PixelDice';

interface YachtGameProps {
  seats: RoomSeat[]; // 1..6
  isSpectator: boolean;
  canRunBots?: boolean;
  canRematch?: boolean;
  botSpeed: BotSpeed;
  settings: UserSettings;
  initialState?: SerializedYachtState;
  remoteState?: SerializedYachtState;
  remoteSyncKey?: number;
  paused?: boolean;
  onStateChange?: (state: SerializedYachtState, urgent: boolean) => void;
  onFinishMatch: (result: YachtResultPayload | null, finalState?: SerializedYachtState) => void;
  onRequestRematch?: (nextGameId: number) => void;
  onSystemLog: (text: string) => void;
  onBackToWaiting: () => void;
}

const ALL_FALSE: boolean[] = [false, false, false, false, false];
const ALL_TRUE: boolean[] = [true, true, true, true, true];
const ROLL_DURATION_MS = 720;

interface YachtState {
  gameId: number;
  phase: 'playing' | 'summary';
  round: number; // 1..12
  turnIndex: number;
  dice: number[];
  /** true = selected to be re-rolled on the next roll */
  selectedToRoll: boolean[];
  /** Which dice are actively tumbling during the current roll animation */
  rollingMask: boolean[];
  rollSeq: number;
  rollsLeft: number;
  hasRolled: boolean;
  sheets: YachtScoreSheet[];
  lastPick: { playerIndex: number; category: YachtCategory } | null;
}

function createInitialYacht(gameId: number, count: number): YachtState {
  return {
    gameId,
    phase: 'playing',
    round: 1,
    turnIndex: 0,
    dice: [1, 2, 3, 4, 5],
    selectedToRoll: [...ALL_FALSE],
    rollingMask: [...ALL_FALSE],
    rollSeq: 0,
    rollsLeft: 3,
    hasRolled: false,
    sheets: Array.from({ length: count }, () => ({})),
    lastPick: null,
  };
}

function hydrateYacht(raw: SerializedYachtState, seatCount: number): YachtState {
  const clean = sanitizeYachtState(raw, seatCount);
  return {
    ...clean,
    rollingMask: [...ALL_FALSE],
    rollSeq: 0,
  };
}

function toSerializedYacht(state: YachtState, seatCount: number): SerializedYachtState {
  return sanitizeYachtState(
    {
      gameId: state.gameId,
      phase: state.phase,
      round: state.round,
      turnIndex: state.turnIndex,
      dice: state.dice,
      selectedToRoll: state.selectedToRoll,
      rollsLeft: state.rollsLeft,
      hasRolled: state.hasRolled,
      sheets: state.sheets,
      lastPick: state.lastPick,
    },
    seatCount
  );
}

export function YachtGame({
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
  onFinishMatch,
  onRequestRematch,
  onSystemLog,
  onBackToWaiting,
}: YachtGameProps) {
  const players = seats;
  const playerCount = Math.max(1, players.length);
  const myIndex = useMemo(() => (isSpectator ? -1 : players.findIndex((s) => s.isMe)), [players, isSpectator]);
  const isMultiplayer = useMemo(() => players.filter((s) => !s.isBot).length > 1, [players]);
  const [state, setState] = useState<YachtState>(() =>
    initialState ? hydrateYacht(initialState, playerCount) : createInitialYacht(1, playerCount)
  );
  const [rolling, setRolling] = useState(false);
  const [showRankings, setShowRankings] = useState(false);
  const [callout, setCallout] = useState<{ id: number; text: string } | null>(null);
  const reportedRef = useRef(initialState?.phase === 'summary' ? initialState.gameId : 0);
  const rollTimerRef = useRef<number | null>(null);
  const pendingEmitRef = useRef<{ urgent: boolean } | null>(null);
  const lastSyncKeyRef = useRef<number>(remoteSyncKey);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current) window.clearTimeout(rollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (remoteSyncKey === lastSyncKeyRef.current || !remoteState) return;
    lastSyncKeyRef.current = remoteSyncKey;
    pendingEmitRef.current = null;
    if (rollTimerRef.current) window.clearTimeout(rollTimerRef.current);
    setRolling(false);
    if (remoteState.phase === 'summary') {
      reportedRef.current = remoteState.gameId;
    }
    const clean = sanitizeYachtState(remoteState, playerCount);
    setState((prev) => {
      const opponentRolled =
        clean.phase === 'playing' &&
        clean.hasRolled &&
        (prev.turnIndex !== clean.turnIndex || !prev.hasRolled || clean.rollsLeft < prev.rollsLeft);
      if (opponentRolled) {
        sound.play('diceRoll');
      } else if (
        clean.lastPick &&
        (!prev.lastPick ||
          prev.lastPick.playerIndex !== clean.lastPick.playerIndex ||
          prev.lastPick.category !== clean.lastPick.category)
      ) {
        sound.play('score');
      }
      return {
        ...clean,
        rollingMask: [...ALL_FALSE],
        rollSeq: opponentRolled ? prev.rollSeq + 1 : prev.rollSeq,
      };
    });
  }, [remoteSyncKey, remoteState, playerCount]);

  useEffect(() => {
    const pending = pendingEmitRef.current;
    if (!pending) return;
    pendingEmitRef.current = null;
    if (!isSpectator && onStateChange && state.phase === 'playing') {
      onStateChange(toSerializedYacht(state, playerCount), pending.urgent);
    }
  }, [state, isSpectator, onStateChange, playerCount]);

  const feltClass =
    settings.theme === 'teal'
      ? 'felt-teal'
      : settings.theme === 'lavender'
        ? 'felt-lavender'
        : 'felt-sky';

  const isMyRawTurn = state.phase === 'playing' && myIndex >= 0 && state.turnIndex === myIndex;
  const isMyTurn = !paused && isMyRawTurn;
  useTurnAlert(players.length > 1 && isMyRawTurn, paused);
  const canSelectDice = isMyTurn && state.hasRolled && state.rollsLeft > 0 && !rolling;
  const selectedCount = state.selectedToRoll.filter(Boolean).length;

  const triggerRoll = useCallback(
    (overrideRollMask?: boolean[], urgent = true) => {
      const turnSeat = players[state.turnIndex];
      if (!turnSeat) return;
      if (turnSeat.isBot ? !canRunBots : state.turnIndex !== myIndex) return;
      if (state.phase !== 'playing' || state.rollsLeft <= 0) return;
      const previewMask = overrideRollMask
        ? overrideRollMask
        : state.hasRolled
          ? state.selectedToRoll
          : ALL_TRUE;
      if (!previewMask.some(Boolean)) return;

      pendingEmitRef.current = {
        urgent: (pendingEmitRef.current?.urgent ?? false) || urgent || isMultiplayer,
      };
      setState((prev) => {
        if (prev.phase !== 'playing' || prev.rollsLeft <= 0) return prev;
        const mask = overrideRollMask
          ? overrideRollMask
          : prev.hasRolled
            ? prev.selectedToRoll
            : ALL_TRUE;
        if (!mask.some(Boolean)) return prev;

        const nextDice = prev.dice.map((d, i) => (mask[i] ? rollDie() : d));
        return {
          ...prev,
          dice: nextDice,
          selectedToRoll: [...ALL_FALSE],
          rollingMask: [...mask],
          rollSeq: prev.rollSeq + 1,
          rollsLeft: prev.rollsLeft - 1,
          hasRolled: true,
        };
      });

      sound.play('diceRoll');
      setRolling(true);
      if (rollTimerRef.current) window.clearTimeout(rollTimerRef.current);
      rollTimerRef.current = window.setTimeout(() => {
        setRolling(false);
        setState((prev) => ({ ...prev, rollingMask: [...ALL_FALSE] }));
      }, ROLL_DURATION_MS);
    },
    [players, state.turnIndex, state.phase, state.rollsLeft, state.hasRolled, state.selectedToRoll, canRunBots, myIndex, isMultiplayer]
  );

  const toggleSelect = (idx: number) => {
    if (!canSelectDice) return;
    sound.play('diceLock');
    pendingEmitRef.current ??= { urgent: false };
    setState((prev) => ({
      ...prev,
      selectedToRoll: prev.selectedToRoll.map((sel, i) => (i === idx ? !sel : sel)),
    }));
  };

  const selectAllDice = (value: boolean) => {
    if (!canSelectDice) return;
    sound.play('click');
    pendingEmitRef.current ??= { urgent: false };
    setState((prev) => ({
      ...prev,
      selectedToRoll: value ? [...ALL_TRUE] : [...ALL_FALSE],
    }));
  };

  const pickCategory = useCallback(
    (playerIdx: number, category: YachtCategory) => {
      if (rolling || !ALL_CATEGORIES.includes(category)) return;
      const seat = players[playerIdx];
      if (!seat) return;
      if (seat.isBot ? !canRunBots : playerIdx !== myIndex) return;
      const currentSheet = state.sheets[playerIdx] ?? {};
      if (state.phase !== 'playing' || state.turnIndex !== playerIdx || !state.hasRolled) return;
      if (currentSheet[category] !== undefined) return;
      const expectedEarned = calculateYachtScore(category, state.dice);
      pendingEmitRef.current = {
        urgent: (pendingEmitRef.current?.urgent ?? false) || playerIdx === myIndex || isMultiplayer,
      };

      setState((prev) => {
        if (prev.phase !== 'playing' || prev.turnIndex !== playerIdx || !prev.hasRolled) return prev;
        const prevSheet = prev.sheets[playerIdx] ?? {};
        if (prevSheet[category] !== undefined) return prev;
        const earned = calculateYachtScore(category, prev.dice);

        const nextSheets = Array.from({ length: players.length }, (_, i) => {
          const base = prev.sheets[i] ?? {};
          return i === playerIdx ? { ...base, [category]: earned } : base;
        });

        const allDone = nextSheets.every((s) => ALL_CATEGORIES.every((c) => s[c] !== undefined));
        if (allDone) {
          return {
            ...prev,
            sheets: nextSheets,
            selectedToRoll: [...ALL_FALSE],
            rollingMask: [...ALL_FALSE],
            lastPick: { playerIndex: playerIdx, category },
            phase: 'summary',
          };
        }

        const nextTurn = (playerIdx + 1) % players.length;
        const nextRound = Math.min(12, nextTurn === 0 ? prev.round + 1 : prev.round);

        return {
          ...prev,
          sheets: nextSheets,
          turnIndex: nextTurn,
          round: nextRound,
          selectedToRoll: [...ALL_FALSE],
          rollingMask: [...ALL_FALSE],
          rollsLeft: 3,
          hasRolled: false,
          lastPick: { playerIndex: playerIdx, category },
        };
      });

      if (category === 'yacht' && expectedEarned === 50) {
        sound.play('yacht');
        setCallout({ id: Date.now(), text: `🎉 ${seat.nickname} YACHT! +50` });
        onSystemLog(`${seat.nickname}님이 요트(50점)를 달성했습니다! 🎉`);
      } else {
        sound.play('score');
      }
    },
    [rolling, players, myIndex, canRunBots, isMultiplayer, state.phase, state.turnIndex, state.hasRolled, state.sheets, state.dice, onSystemLog]
  );

  // Bot turn runner
  useEffect(() => {
    if (paused || state.phase !== 'playing' || rolling) return;
    const seat = players[state.turnIndex];
    if (!seat || !seat.isBot || !canRunBots) return;
    const botSheet = state.sheets[state.turnIndex] ?? {};

    const timer = window.setTimeout(() => {
      if (!state.hasRolled) {
        triggerRoll(ALL_TRUE, isMultiplayer);
      } else if (state.rollsLeft > 0) {
        const keepMask = chooseBotYachtLocks(state.dice, botSheet);
        const rerollMask = keepMask.map((keep) => !keep);
        if (!rerollMask.some(Boolean)) {
          const cat = chooseBotYachtCategory(state.dice, botSheet);
          if (cat) pickCategory(state.turnIndex, cat);
        } else {
          triggerRoll(rerollMask, isMultiplayer);
        }
      } else {
        const cat = chooseBotYachtCategory(state.dice, botSheet);
        if (cat) pickCategory(state.turnIndex, cat);
      }
    }, BOT_DELAY_MS[botSpeed]);

    return () => window.clearTimeout(timer);
  }, [paused, state.phase, state.turnIndex, state.hasRolled, state.rollsLeft, state.dice, state.sheets, rolling, players, canRunBots, isMultiplayer, botSpeed, triggerRoll, pickCategory]);

  // Report summary once
  useEffect(() => {
    if (state.phase !== 'summary') return;
    if (reportedRef.current === state.gameId) return;
    reportedRef.current = state.gameId;

    const totals = players.map((_, i) => getTotalScore(state.sheets[i] ?? {}));
    const maxTotal = totals.length > 0 ? Math.max(...totals) : 0;
    const winners = totals.filter((t) => t === maxTotal).length;

    if (myIndex >= 0) {
      const myScore = totals[myIndex] ?? 0;
      const isSolo = players.length === 1;
      const isDraw = !isSolo && myScore === maxTotal && winners > 1;
      const won = isSolo || (myScore === maxTotal && !isDraw);
      const yachtHitsByMe = (state.sheets[myIndex] ?? {}).yacht === 50 ? 1 : 0;
      sound.play(won ? 'win' : 'lose');
      onFinishMatch(
        {
          myScore,
          won,
          isDraw,
          isSolo,
          yachtHitsByMe,
          playerCount: players.length,
        },
        toSerializedYacht(state, playerCount)
      );
    } else {
      sound.play('win');
      onFinishMatch(null);
    }
  }, [state, myIndex, players, playerCount, onFinishMatch]);

  const handleRestart = () => {
    sound.play('join');
    if (onRequestRematch && !isSpectator) {
      onRequestRematch(state.gameId + 1);
      return;
    }
    setRolling(false);
    if (rollTimerRef.current) window.clearTimeout(rollTimerRef.current);
    setState((prev) => createInitialYacht(prev.gameId + 1, playerCount));
  };

  const rankings = useMemo(() => {
    return players
      .map((seat, idx) => ({ seat, idx, total: getTotalScore(state.sheets[idx] ?? {}) }))
      .sort((a, b) => b.total - a.total);
  }, [players, state.sheets]);

  const renderCategoryRow = (cat: { id: YachtCategory; label: string; hint: string }) => {
    return (
      <tr key={cat.id} className="hover:bg-[#F3F9FF]">
        <td className="py-1.5 pl-2.5 pr-2 border-r border-[#C4DEF6]">
          <div className="truncate font-bold leading-tight text-[#163656]" title={cat.label}>{cat.label}</div>
          <div className="line-clamp-2 text-[12px] leading-tight text-[#5B7C9E]" title={cat.hint}>{cat.hint}</div>
        </td>
        {players.map((seat, pIdx) => {
          const val = (state.sheets[pIdx] ?? {})[cat.id];
          const isTurnCol = state.phase === 'playing' && state.turnIndex === pIdx;
          const canPick = isTurnCol && isMyTurn && state.hasRolled && !rolling && val === undefined;
          const preview =
            isTurnCol && state.hasRolled && !rolling && val === undefined
              ? calculateYachtScore(cat.id, state.dice)
              : null;
          const isLast = state.lastPick?.playerIndex === pIdx && state.lastPick?.category === cat.id;

          return (
            <td
              key={seat.id}
              className={`py-1 px-1.5 text-center border-r last:border-r-0 border-[#D1E5F8] tabular-nums ${
                isLast ? 'bg-[#FEF3C7]' : isTurnCol ? 'bg-[#EAF5FF]' : ''
              }`}
            >
              {val !== undefined ? (
                <span className={`font-bold ${val === 0 ? 'text-[#8DA5BD]' : 'text-[#153452]'}`}>
                  {val}
                </span>
              ) : canPick ? (
                <button
                  type="button"
                  onClick={() => pickCategory(pIdx, cat.id)}
                  className={`w-full h-7 text-xs font-bold border transition-colors ${
                    preview && preview >= 30
                      ? 'bg-[#FEF08A] border-[#B45309] text-[#2B1A00] hover:bg-[#FDE047]'
                      : 'bg-white border-[#6797C4] text-[#1D5B96] hover:bg-[#2F73B5] hover:text-white'
                  }`}
                >
                  {preview}
                </button>
              ) : preview !== null ? (
                <span className="text-[#6F93B5]">{preview}</span>
              ) : (
                <span className="text-[#B6CDE3]">-</span>
              )}
            </td>
          );
        })}
      </tr>
    );
  };

  const rollDisabled =
    !isMyTurn ||
    state.rollsLeft <= 0 ||
    rolling ||
    (state.hasRolled && selectedCount === 0);

  const activeSeat = players[state.turnIndex] ?? players[0];

  if (!activeSeat) {
    return (
      <div className="px-panel p-6 text-center space-y-3">
        <p className="text-sm font-bold text-[#153452]">참가자 정보를 불러오는 중입니다.</p>
        <button type="button" onClick={onBackToWaiting} className="px-btn h-9 px-4 text-xs font-bold">
          대기실로
        </button>
      </div>
    );
  }

  return (
    <div className="relative grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-3 h-full min-h-0">
      {/* Left: Dice Tray */}
      <section className={`border-2 border-[#23476C] ${feltClass} shadow-[inset_2px_2px_0_rgba(255,255,255,0.22),inset_-2px_-2px_0_rgba(0,0,0,0.25)] p-4 flex flex-col justify-between gap-4 relative overflow-hidden`}>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white pb-2 border-b border-white/20">
            <span className="font-bold tabular-nums">라운드 {state.round} / 12</span>
            <div className="flex items-center gap-2">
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
                    ? '내 차례'
                    : `${activeSeat.nickname} 차례`}
              </span>
            </div>
          </div>
          {showRankings && (
            <HandRankingsPanel game="yacht" onClose={() => setShowRankings(false)} />
          )}
        </div>

        {/* Active Player Banner (1:1 portrait) */}
        <div className="flex items-center justify-center gap-3 text-white">
          <AvatarScene avatar={activeSeat.avatar} style={activeSeat.avatarStyle} mode="portrait" />
          <div>
            <p className="text-sm font-bold">
              {activeSeat.nickname}
              {activeSeat.isMe ? ' (나)' : ''}
            </p>
            <p className="text-xs text-[#D6ECFF] tabular-nums">
              남은 굴림 {state.rollsLeft} / 3
            </p>
          </div>
        </div>

        {/* 5 3D Rolling Dice */}
        <div className="flex min-h-24 flex-wrap items-center justify-center gap-2 sm:gap-3 pt-10 pb-4">
          {state.hasRolled && state.dice.map((val, idx) => (
            <PixelDice
              key={idx}
              index={idx}
              value={val}
              selectedToRoll={state.selectedToRoll[idx]}
              isRolling={rolling && state.rollingMask[idx]}
              rollSeq={state.rollSeq}
              canSelect={canSelectDice}
              onToggle={() => toggleSelect(idx)}
            />
          ))}
        </div>

        {/* Roll Instruction & Controls */}
        <div className="flex flex-col items-center gap-2.5">
          <p className="text-xs text-[#E3F2FF] text-center">
            {isSpectator
              ? '관전 모드: 플레이어들의 주사위 선택을 지켜보고 있습니다.'
              : !isMyTurn
                ? '상대방이 주사위를 굴리는 중입니다.'
                : rolling
                  ? '주사위가 굴러가는 중입니다...'
                  : !state.hasRolled
                    ? '주사위를 굴려 턴을 시작하세요.'
                    : state.rollsLeft > 0
                      ? '다시 굴릴 주사위를 클릭해 선택하거나 오른쪽 점수판에 기록하세요.'
                      : '오른쪽 점수판에서 점수를 기록할 칸을 선택하세요.'}
          </p>

          {!isSpectator && (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => triggerRoll()}
                disabled={rollDisabled}
                className="px-btn-gold h-12 px-7 text-sm whitespace-nowrap tabular-nums inline-flex items-center gap-2"
              >
                <MonaEmoji symbol="🎲" className="text-[24px]" />
                {rolling
                  ? '굴리는 중...'
                  : !state.hasRolled
                    ? '주사위 굴리기 (3)'
                    : state.rollsLeft <= 0
                      ? '남은 굴림 없음'
                      : selectedCount > 0
                        ? `선택한 ${selectedCount}개 굴리기 (${state.rollsLeft}회 남음)`
                        : `굴릴 주사위를 선택하세요 (${state.rollsLeft}회)`}
              </button>

              <div className="min-h-8 flex items-center justify-center gap-2">
                {canSelectDice && (
                  <>
                    <button
                      type="button"
                      onClick={() => selectAllDice(true)}
                      disabled={selectedCount === 5}
                      className="px-btn h-8 px-3 text-[12px] font-bold whitespace-nowrap"
                    >
                      전체 선택
                    </button>
                    <button
                      type="button"
                      onClick={() => selectAllDice(false)}
                      disabled={selectedCount === 0}
                      className="px-btn h-8 px-3 text-[12px] whitespace-nowrap"
                    >
                      선택 해제
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {callout && (
          <div
            key={callout.id}
            className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 px-5 py-2 border-2 border-[#451A03] bg-[#FBBF24] text-[#1F1200] font-pixel-display text-xl whitespace-nowrap animate-callout-pop"
          >
            {callout.text}
          </div>
        )}
      </section>

      {/* Right: Classic Yacht Scorecard */}
      <section className="px-subwindow flex flex-col min-h-0 bg-white">
        <header className="px-sub-titlebar px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <PixelIcon name="dice" className="w-4 h-4" />
            <h2 className="text-sm font-bold text-[#153452]">요트 점수판</h2>
          </div>
          <span className="text-[12px] text-[#4C6E91]">상단 63점 이상 +35</span>
        </header>

        <div className="flex-1 overflow-auto px-scroll">
          <table className="w-full table-fixed border-collapse text-xs" style={{ minWidth: 144 + players.length * 64 }}>
            <colgroup>
              <col className={players.length === 1 ? 'w-[64%]' : 'w-36'} />
              {players.map((seat) => <col key={seat.id} />)}
            </colgroup>
            <thead className="sticky top-0 bg-[#E6F3FE] border-b-2 border-[#8BB5DC]">
              <tr>
                <th className="py-2 pl-2.5 pr-2 text-left text-[#22466A] border-r border-[#B9D7F2]">
                  항목
                </th>
                {players.map((seat, idx) => (
                  <th
                    key={seat.id}
                    className={`py-2 px-1.5 text-center border-r last:border-r-0 border-[#C4DEF6] ${
                      state.turnIndex === idx && state.phase === 'playing'
                        ? 'bg-[#CFE7FC] text-[#0F2C4A]'
                        : 'text-[#2B4F74]'
                    }`}
                  >
                    <div className="flex flex-col items-center gap-1">
                      <PixelAvatar avatar={seat.avatar} className="w-5 h-5" />
                      <OverflowText className="max-w-full text-[12px] [&>span]:mx-auto">
                        {seat.nickname}
                      </OverflowText>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D7E9FA]">
              {UPPER_CATEGORIES.map(renderCategoryRow)}
              <tr className="bg-[#EEF6FE] font-bold text-[#22466A]">
                <td className="py-1.5 pl-2.5 pr-2 border-r border-[#B9D7F2]">상단 소계</td>
                {players.map((seat, idx) => (
                  <td
                    key={seat.id}
                    className="py-1.5 px-1.5 text-center border-r last:border-r-0 border-[#C4DEF6] tabular-nums"
                  >
                    {getUpperSum(state.sheets[idx] ?? {})} / 63
                  </td>
                ))}
              </tr>
              <tr className="bg-[#EEF6FE] font-bold text-[#1E6B45] border-b-2 border-[#8BB5DC]">
                <td className="py-1.5 pl-2.5 pr-2 border-r border-[#B9D7F2]">보너스 (+35)</td>
                {players.map((seat, idx) => (
                  <td
                    key={seat.id}
                    className="py-1.5 px-1.5 text-center border-r last:border-r-0 border-[#C4DEF6] tabular-nums"
                  >
                    {getUpperBonus(state.sheets[idx] ?? {}) > 0 ? '+35' : '0'}
                  </td>
                ))}
              </tr>
              {LOWER_CATEGORIES.map(renderCategoryRow)}
            </tbody>
            <tfoot>
              <tr className="bg-[#D5EAFC] border-t-2 border-[#426D97] font-bold text-sm text-[#102E4C]">
                <td className="py-2.5 pl-2.5 pr-2 border-r border-[#8BB5DC]">총점</td>
                {players.map((seat, idx) => (
                  <td
                    key={seat.id}
                    className="py-2.5 px-1.5 text-center border-r last:border-r-0 border-[#8BB5DC] tabular-nums"
                  >
                    {getTotalScore(state.sheets[idx] ?? {})}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Summary Overlay */}
      {state.phase === 'summary' && (
        <div className="absolute inset-0 bg-[#0D2236]/75 flex items-center justify-center p-4 z-40">
          <div className="px-window w-full max-w-sm">
            <header className="px-titlebar px-3 py-2 flex items-center gap-2">
              <PixelIcon name="trophy" className="w-6 h-6" />
              <h2 className="font-pixel-display text-lg text-[#153452]">요트 최종 결과</h2>
            </header>
            <div className="p-4 space-y-3 bg-[#F4FAFF] text-xs">
              <ol className="divide-y divide-[#CBE1F6] border-2 border-[#6B95BD] bg-white">
                {rankings.map((row, rIdx) => (
                  <li
                    key={row.seat.id}
                    className={`flex items-center justify-between px-3 py-2 ${
                      row.seat.isMe ? 'bg-[#DDF0FF] font-bold' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 font-bold tabular-nums">{rIdx + 1}</span>
                      <PixelAvatar avatar={row.seat.avatar} className="w-6 h-6" />
                      <span>
                        {row.seat.nickname}
                        {row.seat.isMe ? ' (나)' : ''}
                      </span>
                    </div>
                    <span className="font-bold text-[#163E66] tabular-nums">{row.total}점</span>
                  </li>
                ))}
              </ol>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {!canRematch && !isSpectator && (
                  <span className="text-xs text-[#4C6E91] mr-auto">방장이 다음 판을 시작합니다</span>
                )}
                <button type="button" onClick={onBackToWaiting} className="px-btn h-10 px-4 font-bold">
                  대기실로
                </button>
                {canRematch && (
                  <button type="button" onClick={handleRestart} className="px-btn-gold h-10 px-5">
                    다시 하기
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
