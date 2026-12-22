import { MatMotif } from '../GameMatArt';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BLIND_FACE_META,
  BLIND_ITEM_FACES,
  BLIND_TOOL_IDS,
  BLIND_TOOL_META,
  aliveBlindSeats,
  canBlindCall,
  getMinimumLegalBlindBid,
  isBlindDieMatch,
  isHigherBlindBid,
  totalBlindDice,
  type BlindAction,
  type BlindDieFace,
  type BlindHand,
  type BlindItemFace,
  type BlindState,
  type BlindToolId,
} from '../../engines/blindauction';
import { useTurnAlert } from '../../hooks/useTurnAlert';
import { watchBlindHand, watchBlindRequest } from '../../services/blindauctionService';
import type { RoomSeat } from '../../types/game';
import { sound } from '../../utils/sound';
import { AvatarScene } from '../AvatarScene';
import { OverflowText } from '../OverflowText';
import { PixelAvatar } from '../PixelArt';

export function BlindDieArt({
  face,
  size = 'md',
  highlighted = false,
  selected = false,
  unknown = false,
}: {
  face?: BlindDieFace;
  size?: 'sm' | 'md' | 'lg';
  highlighted?: boolean;
  selected?: boolean;
  unknown?: boolean;
}) {
  const dim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  const border = selected
    ? 'border-[#1D4ED8] bg-[#DBEAFE] ring-2 ring-[#3B82F6] -translate-y-0.5'
    : highlighted
      ? 'border-[#F59E0B] bg-[#FEF3C7] ring-2 ring-[#FDE047]'
      : unknown
        ? 'border-[#23476C] bg-[#3B6994]'
        : face === 6
          ? 'border-[#991B1B] bg-[#FEE2E2]'
          : face === 5
            ? 'border-[#5B21B6] bg-[#EDE9FE]'
            : 'border-[#23476C] bg-[#FFFFFF]';

  return (
    <span
      className={`${dim} ${border} inline-flex shrink-0 items-center justify-center border-2 transition-transform shadow-[inset_1px_1px_0_rgba(255,255,255,0.75),inset_-1px_-1px_0_rgba(35,71,108,0.2)]`}
      aria-label={unknown ? '숨겨진 주사위' : face ? BLIND_FACE_META[face].name : undefined}
    >
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className="w-[82%] h-[82%]" aria-hidden="true">
        {unknown && (
          <>
            <rect x="6" y="3" width="4" height="2" fill="#E0F2FE" />
            <rect x="9" y="5" width="2" height="2" fill="#E0F2FE" />
            <rect x="7" y="7" width="2" height="2" fill="#E0F2FE" />
            <rect x="7" y="11" width="2" height="2" fill="#FEF08A" />
          </>
        )}
        {/* 1: 도자기 */}
        {!unknown && face === 1 && (
          <>
            <rect x="6" y="2" width="4" height="2" fill="#0369A1" />
            <rect x="7" y="4" width="2" height="2" fill="#38BDF8" />
            <rect x="5" y="6" width="6" height="2" fill="#0284C7" />
            <rect x="4" y="8" width="8" height="4" fill="#38BDF8" />
            <rect x="5" y="9" width="2" height="2" fill="#FFFFFF" />
            <rect x="9" y="10" width="2" height="1" fill="#0369A1" />
            <rect x="5" y="12" width="6" height="2" fill="#0369A1" />
          </>
        )}
        {/* 2: 고서 */}
        {!unknown && face === 2 && (
          <>
            <rect x="3" y="3" width="10" height="10" fill="#78350F" />
            <rect x="4" y="4" width="8" height="8" fill="#B45309" />
            <rect x="4" y="4" width="2" height="8" fill="#78350F" />
            <rect x="7" y="6" width="4" height="1" fill="#FDE68A" />
            <rect x="7" y="8" width="4" height="1" fill="#FDE68A" />
            <rect x="4" y="11" width="8" height="1" fill="#FEF3C7" />
          </>
        )}
        {/* 3: 황금상 */}
        {!unknown && face === 3 && (
          <>
            <rect x="6" y="2" width="4" height="3" fill="#B45309" />
            <rect x="7" y="3" width="2" height="2" fill="#FDE047" />
            <rect x="4" y="5" width="8" height="2" fill="#F59E0B" />
            <rect x="6" y="7" width="4" height="4" fill="#FBBF24" />
            <rect x="7" y="7" width="1" height="3" fill="#FEF08A" />
            <rect x="4" y="11" width="8" height="3" fill="#B45309" />
            <rect x="5" y="12" width="6" height="1" fill="#F59E0B" />
          </>
        )}
        {/* 4: 다이아 */}
        {!unknown && face === 4 && (
          <>
            <rect x="5" y="3" width="6" height="2" fill="#0284C7" />
            <rect x="3" y="5" width="10" height="2" fill="#38BDF8" />
            <rect x="4" y="7" width="8" height="2" fill="#0EA5E9" />
            <rect x="5" y="9" width="6" height="2" fill="#0284C7" />
            <rect x="7" y="11" width="2" height="2" fill="#0369A1" />
            <rect x="5" y="5" width="3" height="2" fill="#E0F2FE" />
            <rect x="6" y="7" width="2" height="1" fill="#FFFFFF" />
          </>
        )}
        {/* 5: 감정서 (조커/와일드) */}
        {!unknown && face === 5 && (
          <>
            <rect x="7" y="1" width="2" height="3" fill="#7C3AED" />
            <rect x="6" y="4" width="4" height="2" fill="#8B5CF6" />
            <rect x="2" y="6" width="12" height="2" fill="#7C3AED" />
            <rect x="4" y="8" width="8" height="2" fill="#A78BFA" />
            <rect x="3" y="10" width="4" height="2" fill="#7C3AED" />
            <rect x="9" y="10" width="4" height="2" fill="#7C3AED" />
            <rect x="3" y="12" width="2" height="2" fill="#5B21B6" />
            <rect x="11" y="12" width="2" height="2" fill="#5B21B6" />
            <rect x="7" y="6" width="2" height="2" fill="#FEF08A" />
          </>
        )}
        {/* 6: 위작 (폭탄 패널티) */}
        {!unknown && face === 6 && (
          <>
            <rect x="3" y="3" width="2" height="2" fill="#991B1B" />
            <rect x="11" y="3" width="2" height="2" fill="#991B1B" />
            <rect x="5" y="5" width="2" height="2" fill="#DC2626" />
            <rect x="9" y="5" width="2" height="2" fill="#DC2626" />
            <rect x="6" y="7" width="4" height="2" fill="#B91C1C" />
            <rect x="5" y="9" width="2" height="2" fill="#DC2626" />
            <rect x="9" y="9" width="2" height="2" fill="#DC2626" />
            <rect x="3" y="11" width="2" height="2" fill="#991B1B" />
            <rect x="11" y="11" width="2" height="2" fill="#991B1B" />
          </>
        )}
      </svg>
    </span>
  );
}

interface Props {
  matchId: string;
  state: BlindState;
  revision: number;
  seats: RoomSeat[];
  host?: boolean;
  paused?: boolean;
  onAction?: (action: BlindAction, revision: number) => Promise<boolean>;
  onBackToWaiting: () => void;
}

export function BlindAuctionGame({
  matchId,
  state,
  revision,
  seats,
  host = false,
  paused = false,
  onAction,
  onBackToWaiting,
}: Props) {
  const me = seats.findIndex((seat) => seat.isMe);
  const uid = me >= 0 ? seats[me].id : undefined;
  const [hand, setHand] = useState<BlindHand | null>(null);
  const [requestRevision, setRequestRevision] = useState<number | null>(null);
  const [guideTab, setGuideTab] = useState<'dice' | 'tools' | null>(null);
  const [bidItem, setBidItem] = useState<BlindItemFace>(1);
  const [bidCount, setBidCount] = useState<number>(1);
  const [pendingTool, setPendingTool] = useState<BlindToolId | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rollingAnim, setRollingAnim] = useState(false);
  const busyRef = useRef(false);
  const prevRollSeqRef = useRef(state.rollSeq);
  const prevPhaseRef = useRef(state.phase);
  const prevBidKeyRef = useRef(
    state.currentBid ? `${state.currentBid.seatIndex}:${state.currentBid.item}:${state.currentBid.count}` : ''
  );

  const totalDice = totalBlindDice(state);
  const aliveCount = aliveBlindSeats(state).length;
  const myTurn = me >= 0 && me === state.turnIndex && state.phase === 'bidding' && state.diceCounts[me] > 0;
  const awaitingHost = requestRevision === revision;
  const canAct = Boolean(onAction && myTurn && !paused && !busy && !awaitingHost);
  const myDice = hand?.round === state.round ? hand.dice : [];
  const myTools = hand?.round === state.round ? hand.tools : [];
  const myPeek =
    hand?.peekedInfo && hand.peekedInfo.round === state.round ? hand.peekedInfo : null;

  useEffect(() => {
    if (!uid) return;
    const onFail = () => setError('내 감정 가방 정보를 불러오지 못했습니다.');
    const stopHand = watchBlindHand(matchId, uid, setHand, onFail);
    const stopReq = host
      ? undefined
      : watchBlindRequest(
          matchId,
          uid,
          (req) => setRequestRevision(req?.revision ?? null),
          onFail
        );
    return () => {
      stopHand();
      stopReq?.();
    };
  }, [matchId, uid, host]);

  // Reset picker to minimum legal bid when currentBid changes
  useEffect(() => {
    const minBid = getMinimumLegalBlindBid(state.currentBid, totalDice);
    if (minBid) {
      setBidItem(minBid.item);
      setBidCount(minBid.count);
    }
    setPendingTool(null);
    setError('');
  }, [revision, totalDice, state.currentBid]);

  // Sound & animation cues
  useEffect(() => {
    if (state.rollSeq !== prevRollSeqRef.current) {
      prevRollSeqRef.current = state.rollSeq;
      sound.play('diceRoll');
      setRollingAnim(true);
      const t = window.setTimeout(() => setRollingAnim(false), 800);
      return () => window.clearTimeout(t);
    }
  }, [state.rollSeq]);

  useEffect(() => {
    const bidKey = state.currentBid
      ? `${state.currentBid.seatIndex}:${state.currentBid.item}:${state.currentBid.count}`
      : '';
    if (bidKey && bidKey !== prevBidKeyRef.current) {
      sound.play('cardPlay');
    }
    prevBidKeyRef.current = bidKey;
  }, [state.currentBid]);

  useEffect(() => {
    if (state.phase !== prevPhaseRef.current) {
      if (state.phase === 'revealing') {
        sound.play('revolution');
        if (state.lastRevealResult && state.lastRevealResult.fakeCount >= 2) {
          window.setTimeout(() => sound.play('bomb'), 420);
        }
      }
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase, state.lastRevealResult]);

  useTurnAlert(myTurn, paused, revision);

  const canBidNow = useMemo(
    () => canAct && isHigherBlindBid({ item: bidItem, count: bidCount }, state.currentBid, totalDice),
    [canAct, bidItem, bidCount, state.currentBid, totalDice]
  );
  const canCallNow = canAct && canBlindCall(state);

  const send = async (action: BlindAction) => {
    if (!onAction || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const ok = await onAction(action, revision);
      if (!ok) {
        setError('상태가 바뀌었습니다. 다시 선택해 주세요.');
      } else {
        setPendingTool(null);
        if (action.type === 'useTool') sound.play('diceLock');
      }
    } catch {
      setError('동작을 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const reveal = state.lastRevealResult;
  const opponents = seats
    .map((seat, idx) => ({ seat, idx }))
    .filter(({ idx }) => idx !== me);

  return (
    <div
      data-game-mat="blindauction"
      className={`game-mat px-panel px-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2 text-xs text-white ${
        state.phase === 'revealing' && reveal && reveal.fakeCount >= 2 ? 'board-shake' : ''
      }`}
    >

      {/* Header strip */}
      <header className="flex flex-wrap items-center justify-between gap-2 border border-white/30 bg-[#30223f]/60 px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold tabular-nums">
          <MatMotif key={state.phase === 'revealing' ? `open-${revision}` : 'sealed'} kind="seal" motion={state.phase === 'revealing' ? 'open' : undefined} />
          <span>{state.round}라운드</span>
          <span className="text-[#cbe7ff]">생존 {aliveCount}명 · 전체 {totalDice}개</span>
          {state.noJokerActive && (
            <span className="border border-[#fca5a5] bg-[#7f1d1d] px-1.5 py-0.5 text-[#fee2e2]">
              조명 차단 (조커 무효)
            </span>
          )}
          {state.lockBidActive && (
            <span className="border border-[#fde047] bg-[#78350f] px-1.5 py-0.5 text-[#fef3c7]">
              현장 봉인 (콜 불가)
            </span>
          )}
        </div>
        <button
          type="button"
          className="px-btn h-7 px-2.5 text-xs font-bold"
          aria-expanded={guideTab !== null}
          onClick={() => {
            sound.play('click');
            setGuideTab((prev) => (prev ? null : 'dice'));
          }}
        >
          {guideTab ? '안내 닫기' : '족보 / 도구 보기'}
        </button>
      </header>

      {/* Guide Drawer */}
      {guideTab && (
        <section
          aria-label="블라인드 옥션 안내"
          className="border-2 border-[#23476C] bg-[#F4FAFF] p-2.5 text-[#163656]"
        >
          <div className="mb-2 flex items-center gap-1 border-b border-[#B9D7F2] pb-1.5">
            <button
              type="button"
              className={`h-7 px-2.5 text-xs font-bold ${
                guideTab === 'dice' ? 'px-tab-active' : 'px-tab'
              }`}
              onClick={() => setGuideTab('dice')}
            >
              주사위 &amp; 등급
            </button>
            <button
              type="button"
              className={`h-7 px-2.5 text-xs font-bold ${
                guideTab === 'tools' ? 'px-tab-active' : 'px-tab'
              }`}
              onClick={() => setGuideTab('tools')}
            >
              감정 도구 설명
            </button>
          </div>
          {guideTab === 'dice' ? (
            <div className="space-y-1.5 leading-relaxed">
              <div className="flex flex-wrap items-center gap-2">
                {([1, 2, 3, 4, 5, 6] as BlindDieFace[]).map((face) => (
                  <span key={face} className="inline-flex items-center gap-1">
                    <BlindDieArt face={face} size="sm" />
                    <span className="font-bold">
                      {face}.{BLIND_FACE_META[face].name}
                    </span>
                  </span>
                ))}
              </div>
              <p>
                <strong>호가 등급:</strong> 도자기 &lt; 고서 &lt; 황금상 &lt; 다이아 &lt; 감정서(조커). 같은 수량이면 상위 등급만 가능합니다.
              </p>
              <p>
                <strong>감정서(조커):</strong> 일반 유물 호가에 합산됩니다(조명 차단 시 제외). 단독 <em>감정서</em> 호가는 감정서만 셉니다.
              </p>
              <p>
                <strong>위작 패널티:</strong> 카운트에서 제외되며, 패배자 가방에 위작이 2개 이상이면 주사위를 2개 잃습니다.
              </p>
              <p>
                <strong>일색 복구:</strong> 공개 시 한 사람의 주사위 3개 이상이 모두 같은 일반 유물(조커 제외)이면 1개를 복구합니다.
              </p>
            </div>
          ) : (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {BLIND_TOOL_IDS.map((id) => (
                <li key={id} className="border border-[#BBD8F3] bg-white px-2 py-1.5">
                  <strong className="text-[#1D4E89]">{BLIND_TOOL_META[id].name}:</strong>{' '}
                  {BLIND_TOOL_META[id].desc}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Opponents Row */}
      <section
        aria-label="상대 플레이어"
        className="px-scroll flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]"
      >
        {opponents.map(({ seat, idx }) => {
          const diceCount = state.diceCounts[idx] ?? 0;
          const toolsLeft = state.toolCounts[idx] ?? 0;
          const isTurn = idx === state.turnIndex && state.phase === 'bidding';
          const isLastBidder = state.currentBid?.seatIndex === idx;
          const eliminated = diceCount === 0;
          const peekedHere = myPeek && myPeek.targetIndex === idx ? myPeek.dieValue : null;
          const isTargetable = pendingTool === 'peek' && !eliminated && canAct;

          return (
            <div
              key={seat.id}
              className={`min-w-[144px] sm:min-w-0 flex items-center gap-2 border-2 p-1.5 transition-colors ${
                eliminated
                  ? 'border-[#54758d] bg-[#10293d]/55 opacity-55 grayscale'
                  : isTargetable
                    ? 'border-[#fde047] bg-[#1d4b6e]'
                    : isTurn
                      ? 'border-[#ffc936] bg-[#1e425e]'
                      : 'border-[#689ab7] bg-[#102e47]/70'
              }`}
            >
              <AvatarScene
                avatar={seat.avatar}
                style={seat.avatarStyle}
                mode="portrait"
                decorative
                animate={false}
                className="hidden aspect-square w-12 shrink-0 md:block"
              />
              <PixelAvatar avatar={seat.avatar} className="h-7 w-7 shrink-0 md:hidden" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <OverflowText className="block font-bold text-white">
                  {seat.nickname}
                </OverflowText>
                <div className="flex items-center gap-1.5 text-[#cbe7ff] tabular-nums">
                  {eliminated ? (
                    <span className="font-bold text-[#fca5a5]">탈락</span>
                  ) : (
                    <>
                      <span aria-label={`남은 주사위 ${diceCount}개`}>
                        {'●'.repeat(diceCount)}{'○'.repeat(Math.max(0, state.startingDice - diceCount))}
                      </span>
                      {state.useActionCards && <span>도구 {toolsLeft}</span>}
                    </>
                  )}
                </div>
                {isLastBidder && state.phase === 'bidding' && state.currentBid && (
                  <p className="inline-flex items-center gap-1 bg-[#fef08a] px-1 text-[#1f2937] font-bold">
                    <MatMotif kind="tag" />
                    {BLIND_FACE_META[state.currentBid.item].short} {state.currentBid.count}개
                  </p>
                )}
                {peekedHere && state.phase === 'bidding' && (
                  <p className="inline-flex items-center gap-1 bg-[#ede9fe] px-1 text-[#4c1d95] font-bold">
                    돋보기: {BLIND_FACE_META[peekedHere].short}
                  </p>
                )}
                {isTargetable && (
                  <button
                    type="button"
                    className="px-btn-gold h-7 w-full px-1 text-xs font-bold"
                    onClick={() => void send({ type: 'useTool', toolId: 'peek', targetIndex: idx })}
                  >
                    확인하기
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Center Auction Stage */}
      <section
        aria-label="경매 테이블 중앙"
        className="flex flex-1 min-h-[140px] flex-col items-center justify-center gap-2 border-2 border-white/25 bg-[#2a1f3a]/40 p-3 text-center"
      >
        {state.phase === 'rolling' && (
          <div className="space-y-2">
            <p className="font-pixel-display text-xl text-[#ffdf6f]">주사위를 굴리는 중…</p>
            <div className="flex justify-center gap-1.5">
              {Array.from({ length: Math.min(4, state.startingDice) }).map((_, i) => (
                <span key={i} className="dice-toss-1 inline-flex">
                  <BlindDieArt unknown size="md" />
                </span>
              ))}
            </div>
          </div>
        )}

        {state.phase === 'bidding' && (
          <div className="flex w-full max-w-md flex-col items-center gap-2">
            {state.currentBid ? (
              <div className="px-panel flex w-full items-center justify-between gap-3 px-4 py-2.5 text-[#163656]">
                <div className="text-left">
                  <p className="text-[#4b6e91]">현재 최고 호가</p>
                  <p className="font-bold">{seats[state.currentBid.seatIndex]?.nickname}</p>
                </div>
                <div className="flex items-center gap-2">
                  <BlindDieArt face={state.currentBid.item} size="lg" highlighted />
                  <span className="font-pixel-display text-2xl tabular-nums text-[#163656]">
                    × {state.currentBid.count}
                  </span>
                </div>
              </div>
            ) : (
              <div className="px-panel w-full px-4 py-3 text-[#163656]">
                <p className="font-bold">첫 호가를 제시해 주세요</p>
                <p className="text-[#4b6e91]">
                  {seats[state.turnIndex]?.nickname}님이 {state.round}라운드 선 호가 차례입니다.
                </p>
              </div>
            )}

            <p className="text-[#dbeafe] font-bold">
              {myTurn
                ? '내 차례 · 호가를 올리거나 감정 요청을 선언하세요'
                : `${seats[state.turnIndex]?.nickname ?? ''}님의 호가를 기다리는 중…`}
            </p>
            {state.lastToolNotice && (
              <p className="border border-[#a78bfa] bg-[#2e1065]/80 px-2.5 py-1 text-[#ede9fe] font-bold">
                {state.lastToolNotice}
              </p>
            )}
          </div>
        )}

        {state.phase === 'revealing' && reveal && (
          <div className="w-full max-w-2xl space-y-2.5">
            <div className="callout-pop inline-flex items-center gap-2 border-2 border-[#a16207] bg-[#fef08a] px-4 py-1 text-[#713f12] font-pixel-display text-xl">
              감정 요청! · {BLIND_FACE_META[reveal.item].name} {reveal.bidCount}개 → 실제 {reveal.actualCount}개
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {seats.map((seat, idx) => {
                const dice = state.revealedHands?.[String(idx)] ?? [];
                if (dice.length === 0) return null;
                const isLoser = idx === reveal.loserIndex;
                const recovered = reveal.recoveredSeats.includes(idx);
                return (
                  <div
                    key={seat.id}
                    className={`flex items-center justify-between gap-2 border-2 px-2 py-1.5 ${
                      isLoser
                        ? 'border-[#f87171] bg-[#7f1d1d]/75'
                        : 'border-[#7dd3fc]/60 bg-[#0f3451]/80'
                    }`}
                  >
                    <div className="min-w-0 text-left">
                      <OverflowText className="font-bold">{seat.nickname}</OverflowText>
                      <span className="block tabular-nums text-[#cbe7ff]">
                        {isLoser
                          ? reveal.fakeCount >= 2
                            ? `위작 ${reveal.fakeCount}개! -${reveal.lostDice}개`
                            : `패배 · -${reveal.lostDice}개`
                          : recovered
                            ? '일색 복구 +1개!'
                            : '통과'}
                      </span>
                    </div>
                    <div className="flex shrink-0 gap-0.5">
                      {dice.map((d, di) => (
                        <BlindDieArt
                          key={di}
                          face={d}
                          size="sm"
                          highlighted={isBlindDieMatch(d, reveal.item, reveal.noJokerUsed)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {state.phase === 'summary' && (
          <div className="px-panel max-w-sm space-y-2 px-5 py-4 text-[#163656]">
            <p className="font-pixel-display text-2xl text-[#173758]">최종 우승</p>
            <p className="text-base font-bold text-[#b45309]">
              {state.winnerIndex !== null ? seats[state.winnerIndex]?.nickname : '-'}
            </p>
            <p className="text-[#4b6e91]">최후의 감정사로 살아남았습니다!</p>
            <button type="button" className="px-btn-gold h-9 px-4 font-bold" onClick={onBackToWaiting}>
              대기실로
            </button>
          </div>
        )}
      </section>

      {/* Bottom Bag & Controls (players only) */}
      {uid && state.phase !== 'summary' ? (
        <section aria-label="내 감정 가방" className="px-subwindow text-[#163656]">
          <div className="px-sub-titlebar flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5">
            <strong className="font-bold">내 감정 가방</strong>
            <div className="flex items-center gap-2">
              {awaitingHost && <span role="status">방장 판정을 기다리는 중…</span>}
              {error && (
                <span role="alert" className="bg-[#fee2e2] px-1.5 text-[#991b1b] font-bold">
                  {error}
                </span>
              )}
              {state.diceCounts[me] === 0 && (
                <span className="font-bold text-[#991b1b]">탈락 · 관전 중</span>
              )}
            </div>
          </div>

          {state.diceCounts[me] > 0 && (
            <div className="space-y-2 bg-[#f4faff] p-2">
              {/* My dice + tools */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5" aria-label="내 주사위">
                  {myDice.map((die, idx) => {
                    const rerollMode = pendingTool === 'reroll' && canAct;
                    return (
                      <button
                        key={`${state.rollSeq}-${idx}`}
                        type="button"
                        disabled={!rerollMode}
                        onClick={() => void send({ type: 'useTool', toolId: 'reroll', dieIndex: idx })}
                        className={`border-0 bg-transparent p-0 ${rollingAnim ? 'dice-spin-1' : ''} ${
                          rerollMode ? 'cursor-pointer' : 'cursor-default'
                        }`}
                        title={rerollMode ? '이 주사위를 다시 굴리기' : BLIND_FACE_META[die].name}
                      >
                        <BlindDieArt face={die} size="md" selected={rerollMode} />
                      </button>
                    );
                  })}
                  {myDice.length === 0 &&
                    Array.from({ length: state.diceCounts[me] }).map((_, i) => (
                      <BlindDieArt key={i} unknown size="md" />
                    ))}
                </div>

                {state.useActionCards && (
                  <div className="flex flex-wrap items-center gap-1" aria-label="감정 도구">
                    {myTools.map((toolId, idx) => {
                      const disabled =
                        !canAct ||
                        state.toolUsedThisRound ||
                        (toolId === 'noJoker' && state.noJokerActive) ||
                        (toolId === 'lockBid' && (state.lockBidActive || getMinimumLegalBlindBid(state.currentBid, totalDice) === null));
                      const active = pendingTool === toolId;
                      return (
                        <button
                          key={`${toolId}-${idx}`}
                          type="button"
                          disabled={disabled}
                          className={`h-8 px-2.5 text-xs font-bold ${
                            active ? 'px-btn-gold' : 'px-btn'
                          }`}
                          onClick={() => {
                            sound.play('click');
                            if (toolId === 'noJoker' || toolId === 'lockBid') {
                              void send({ type: 'useTool', toolId });
                            } else {
                              setPendingTool((prev) => (prev === toolId ? null : toolId));
                            }
                          }}
                          title={BLIND_TOOL_META[toolId].desc}
                        >
                          {BLIND_TOOL_META[toolId].name}
                        </button>
                      );
                    })}
                    {pendingTool && (
                      <span className="text-[#1d4ed8] font-bold">
                        {pendingTool === 'peek' ? '위 상대방의 [확인하기] 클릭' : '다시 굴릴 내 주사위 클릭'}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Row 1: Artifact face buttons */}
              <div className="grid grid-cols-5 gap-1">
                {BLIND_ITEM_FACES.map((item) => {
                  const selected = bidItem === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      disabled={!canAct}
                      onClick={() => {
                        sound.play('cardSelect');
                        setBidItem(item);
                      }}
                      className={`min-h-[40px] px-1 py-1 text-xs font-bold inline-flex flex-col items-center justify-center gap-0.5 ${
                        selected ? 'px-btn-primary' : 'px-btn'
                      }`}
                    >
                      <BlindDieArt face={item} size="sm" />
                      <span className="leading-none">{BLIND_FACE_META[item].short}</span>
                    </button>
                  );
                })}
              </div>

              {/* Row 2: Quantity stepper + Bid / Call buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!canAct || bidCount <= 1}
                    className="px-btn h-10 w-10 text-base font-bold"
                    onClick={() => setBidCount((c) => Math.max(1, c - 1))}
                    aria-label="수량 줄이기"
                  >
                    −
                  </button>
                  <span className="min-w-[3.5rem] text-center font-pixel-display text-lg tabular-nums">
                    {bidCount}개
                  </span>
                  <button
                    type="button"
                    disabled={!canAct || bidCount >= totalDice}
                    className="px-btn h-10 w-10 text-base font-bold"
                    onClick={() => setBidCount((c) => Math.min(totalDice, c + 1))}
                    aria-label="수량 늘리기"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!canBidNow}
                  className="px-btn-primary min-h-[40px] flex-1 px-4 text-xs font-bold whitespace-nowrap"
                  onClick={() => void send({ type: 'bid', item: bidItem, count: bidCount })}
                >
                  호가 올리기
                </button>
                <button
                  type="button"
                  disabled={!canCallNow}
                  className="px-btn-gold min-h-[40px] px-4 text-xs font-bold whitespace-nowrap"
                  onClick={() => void send({ type: 'call' })}
                >
                  감정 요청!
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        !uid && state.phase !== 'summary' && (
          <p className="border border-white/25 bg-[#0d2c42]/55 px-3 py-2 text-center text-[#dbeafe]">
            관전 중 · 주사위는 감정 요청으로 공개될 때만 보입니다.
          </p>
        )
      )}
    </div>
  );
}
