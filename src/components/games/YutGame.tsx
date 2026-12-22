import { useCallback, useEffect, useRef, useState } from 'react';
import { BOT_DELAY_MS, type BotSpeed, type DesktopTheme, type RoomSeat } from '../../types/game';
import { useTurnAlert } from '../../hooks/useTurnAlert';
import {
  previewYutMove, YUT_GOAL, YUT_LABEL, YUT_READY, yutSide, yutSteps,
  type YutAction, type YutMoveMotion, type YutState, type YutSteps,
} from '../../engines/yut';
import { OverflowText } from '../OverflowText';
import { sound } from '../../utils/sound';
import { YutPlayerCards, YutToken } from './YutPlayerCards';
import { PixelYutBoard, PixelYutStick } from './YutArtwork';

const major = new Set([0, 5, 10, 15, 22]);
const nodes = [
  [90,90],[90,74],[90,58],[90,42],[90,26],[90,10],[74,10],[58,10],[42,10],[26,10],
  [10,10],[10,26],[10,42],[10,58],[10,74],[10,90],[26,90],[42,90],[58,90],[74,90],
  [77,23],[64,36],[50,50],[36,64],[23,77],[23,23],[36,36],[64,64],[77,77],
];
const resultName = (steps: YutSteps) => `${YUT_LABEL[steps]} (${steps > 0 ? '+' : ''}${steps})`;
const THROW_DURATION_MS = 780;

const NOTICE_PRIORITY = { capture: 3, stack: 2, throw: 1 };
type YutNotice = { id: string; kind: keyof typeof NOTICE_PRIORITY; text: string; detail?: string };

function YutBoardNotice({ state, moving }: { state: YutState; moving: boolean }) {
  const seen = useRef({ throws: state.throwCount, move: state.lastMove?.serial });
  const [notices, setNotices] = useState<YutNotice[]>([]);
  const { throwCount, lastPattern, lastMove } = state;
  useEffect(() => {
    const next: YutNotice[] = [];
    if (!moving && lastMove && lastMove.serial !== seen.current.move) {
      if (lastMove.captured) next.push({ id: `capture-${lastMove.serial}`, kind: 'capture', text: '잡았다!', detail: `말 ${lastMove.captured}개 · 한 번 더` });
      if (lastMove.stacked) next.push({ id: `stack-${lastMove.serial}`, kind: 'stack', text: '업었다!', detail: `말 ${lastMove.stacked}개 함께 이동` });
    }
    if (throwCount > seen.current.throws && lastPattern >= 0) {
      next.push({ id: `throw-${throwCount}`, kind: 'throw', text: resultName(yutSteps(lastPattern)) });
    }
    seen.current = { throws: throwCount, move: moving ? seen.current.move : lastMove?.serial };
    if (next.length) setNotices((previous) => [...previous.filter((item) => !next.some((incoming) => incoming.kind === item.kind)), ...next]
      .sort((a, b) => NOTICE_PRIORITY[b.kind] - NOTICE_PRIORITY[a.kind]));
  }, [throwCount, lastMove, lastPattern, moving]);

  const notice = notices[0];
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotices((items) => items.filter((item) => item.id !== notice.id)), 1250);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return <div className="yut-callout-area" role="status" aria-atomic="true">
    {notice && <div key={notice.id} className="yut-callout animate-callout-pop" data-kind={notice.kind}>
      <strong>{notice.text}</strong>
      {notice.detail && <span>{notice.detail}</span>}
    </div>}
  </div>;
}

const pointFor = (node: number) => node === YUT_GOAL ? [96, 96] : nodes[node];

function YutMovingPiece({ motion, serial, onLand }: { motion: YutMoveMotion; serial: number; onLand: (serial: number) => void }) {
  const marker = useRef<HTMLDivElement>(null);
  const firstMotion = useRef(motion);
  const [startX, startY] = pointFor(firstMotion.current.path[0]);
  useEffect(() => {
    if (!marker.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onLand(serial);
      return;
    }
    const { path, resident } = firstMotion.current;
    const frames: Keyframe[] = [{ left: `${startX}%`, top: `${startY}%`, opacity: 1, offset: 0, easing: 'ease-out' }];
    const steps = path.length - 1;
    for (let step = 1; step <= steps; step++) {
      const [fromX, fromY] = pointFor(path[step - 1]);
      const [x, y] = pointFor(path[step]);
      const landing = {
        left: `${x}%`,
        top: resident && step === steps ? `calc(${y}% - 6px)` : `${y}%`,
        opacity: path[step] === YUT_GOAL ? 0 : 1,
      };
      frames.push(
        { left: `${(fromX + x) / 2}%`, top: `${(fromY + y) / 2 - 2.7}%`, opacity: 1,
          offset: (step - 0.66) / steps, easing: 'ease-in' },
        { ...landing, offset: (step - 0.34) / steps },
        { ...landing, offset: step / steps, easing: 'ease-out' },
      );
    }
    const animation = marker.current.animate(frames, { duration: steps * 255, fill: 'forwards' });
    animation.onfinish = () => onLand(serial);
    return () => animation.cancel();
  }, [onLand, serial, startX, startY]);

  return <div ref={marker} className="yut-point yut-traveling-piece" aria-hidden="true"
    style={{ left: `${startX}%`, top: `${startY}%` }}><YutToken side={motion.side}>{motion.count}</YutToken></div>;
}

export function YutGame({
  state, seats, canAct, canRunBots, botSpeed = 'normal', theme = 'sky', revision, paused, onAction, onBackToWaiting,
}: {
  state: YutState;
  seats: RoomSeat[];
  canAct?: boolean;
  canRunBots?: boolean;
  botSpeed?: BotSpeed;
  theme?: DesktopTheme;
  revision: number;
  paused?: boolean;
  onAction?: (action: YutAction, revision: number) => Promise<boolean>;
  onBackToWaiting: () => void;
}) {
  const [moveIndex, setMoveIndex] = useState(0);
  const [pieceId, setPieceId] = useState<number | null>(null);
  const [hoverPiece, setHoverPiece] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [throwing, setThrowing] = useState(false);
  const [waitingRevision, setWaitingRevision] = useState(-1);
  const [landedMove, setLandedMove] = useState(state.lastMove?.serial ?? 0);
  const finishTravel = useCallback((serial: number) => setLandedMove(serial), []);
  const travelingMove = state.lastMove?.motion && state.lastMove.serial > landedMove ? state.lastMove : null;
  const traveling = travelingMove?.motion;
  const actingSeat = seats[state.turnIndex];
  const currentSide = yutSide(state.turnIndex, state.team);
  const awaitingSync = waitingRevision >= revision;
  const enabled = !paused && !busy && !awaitingSync && !traveling && state.phase === 'playing';
  const isMyTurn = enabled && canAct && actingSeat?.isMe;
  const botTurn = enabled && canRunBots && actingSeat?.isBot;
  useTurnAlert(Boolean(canAct && actingSeat?.isMe && state.phase === 'playing'), paused || Boolean(traveling));
  const move = Math.min(moveIndex, state.pendingMoves.length - 1);
  const targetPiece = hoverPiece ?? pieceId;
  const preview = targetPiece === null || !isMyTurn ? null : previewYutMove(state, targetPiece, move);
  const ready = state.pieces.map((piece, id) => ({ piece, id })).filter(({ piece, id }) =>
    piece.node === YUT_READY && Math.floor(id / 4) === currentSide);
  const winnerName = state.team
    ? `${state.winnerSide + 1}팀`
    : seats[state.winnerSide]?.nickname;

  const act = async (action: YutAction) => {
    if (!onAction) return;
    setBusy(true);
    if (action.action === 'throw') {
      sound.play('yutThrow');
      setThrowing(true);
      await new Promise((resolve) => window.setTimeout(resolve, THROW_DURATION_MS));
    }
    try {
      if (await onAction(action, revision)) {
        setWaitingRevision(revision);
        setPieceId(null);
        setHoverPiece(null);
        if (action.action === 'move') setMoveIndex(0);
      }
    } finally {
      setBusy(false);
      setThrowing(false);
    }
  };

  useEffect(() => {
    if (!botTurn || !onAction) return;
    let action: YutAction | undefined;
    if (state.remainingThrows) action = { action: 'throw' };
    else {
      let best = -Infinity;
      state.pendingMoves.forEach((_, moveIndex) => state.pieces.forEach((piece, pieceId) => {
        const candidate = previewYutMove(state, pieceId, moveIndex);
        if (!candidate) return;
        const value = (candidate.target.node === YUT_GOAL ? 100 : 0)
          + candidate.captures.length * 30 + candidate.stacks.length * 8 + (piece.node === YUT_READY ? 2 : 0);
        if (value > best) { best = value; action = { action: 'move', pieceId, moveIndex }; }
      }));
    }
    if (!action) return;
    const next = action;
    const timer = window.setTimeout(() => void act(next), BOT_DELAY_MS[botSpeed]);
    return () => window.clearTimeout(timer);
  }, [botTurn, state, revision, botSpeed, onAction]);

  const validPiece = (id: number) => Boolean(isMyTurn && previewYutMove(state, id, move));
  const ownerName = (side: number) => state.team ? `${side + 1}팀 · ${seats
    .filter((_, index) => yutSide(index, true) === side).map((seat) => seat.nickname).join(' / ')}` : seats[side]?.nickname ?? '';
  const pieceEvents = (id: number) => ({
    onClick: () => { if (validPiece(id)) setPieceId(id); },
    onMouseEnter: () => { if (validPiece(id)) setHoverPiece(id); },
    onMouseLeave: () => setHoverPiece(null),
  });
  const last = state.lastPattern >= 0 ? yutSteps(state.lastPattern) : null;
  const selectedValid = pieceId !== null && validPiece(pieceId);

  return (
    <div className="yut-game px-scroll grid flex-1 min-h-0 gap-3 overflow-auto bg-[#edf6fc] p-3 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.56fr)]">
      <section aria-label="윷놀이 말판" className={`px-panel felt-${theme} relative flex min-w-0 flex-col items-center justify-center gap-3 px-3 pb-3 pt-12`}>
        <header className="absolute left-3 top-3 flex items-baseline gap-2 text-xs text-[#deeffa]">
          <h2 className="font-pixel-display text-lg text-white">윷놀이</h2>
          <span>{state.team ? '2:2 팀전' : '개인전'}</span>
        </header>
        <div className="yut-board w-full max-w-[32rem]">
          <PixelYutBoard />
          <YutBoardNotice state={state} moving={Boolean(traveling)} />
          {nodes.map(([x, y], node) => {
            const group = state.pieces.map((piece, id) => ({ piece, id })).filter(({ piece }) => piece.node === node);
            const isLanding = traveling?.path.at(-1) === node;
            const resident = isLanding ? traveling?.resident : undefined;
            const id = isLanding ? undefined : group[0]?.id;
            const active = id !== undefined && validPiece(id);
            return (
              <div className="yut-point" style={{ left: `${x}%`, top: `${y}%` }} key={node}
                data-edge={x >= 80 ? 'right' : x <= 20 ? 'left' : undefined}>
                <span className={`yut-node ${major.has(node) ? 'yut-node-major' : ''} ${node === 0 ? 'yut-node-finish' : ''}`} aria-hidden="true" />
                {resident && (
                  <span className="yut-marker yut-landing-resident" aria-hidden="true">
                    <YutToken side={resident.side}>{resident.count}</YutToken>
                  </span>
                )}
                {id !== undefined && <>
                  <button type="button" className="yut-marker" aria-disabled={!active}
                    aria-label={`${node}번 칸 말 ${group.length}개 · ${ownerName(Math.floor(id / 4))}`}
                    aria-pressed={pieceId === id} {...pieceEvents(id)}>
                    <YutToken side={Math.floor(id / 4)}>{group.length}</YutToken>
                  </button>
                  <span className="yut-piece-tooltip" aria-hidden="true">{ownerName(Math.floor(id / 4))}의 말</span>
                </>}
              </div>
            );
          })}
          {travelingMove && traveling && <YutMovingPiece key={travelingMove.serial} motion={traveling}
            serial={travelingMove.serial} onLand={finishTravel} />}
          {preview && preview.target.node !== YUT_GOAL && (
            <div className="yut-point yut-preview" aria-label={`도착 예정 ${preview.target.node}번 칸`}
              style={{ left: `${nodes[preview.target.node][0]}%`, top: `${nodes[preview.target.node][1]}%` }}>
              <YutToken side={currentSide}>{preview.captures.length ? '⚔' : preview.stacks.length ? '⊕' : '◆'}</YutToken>
            </div>
          )}
        </div>
        <div className="yut-tray w-full max-w-[32rem]" aria-label="윷 던지는 곳">
          <div className={`yut-casting-area ${throwing ? 'yut-casting-area-active' : ''}`} aria-label="윷가락">
            {[0, 1, 2, 3].map((i) => (
              <div className="yut-stick-slot" key={i} aria-hidden="true">
                <PixelYutStick marked={i === 0} flat={last !== null && (state.lastPattern & (1 << i)) !== 0} />
              </div>
            ))}
          </div>
          <div className="grid gap-1.5 px-3 pb-2.5 pt-1.5">
            <span className="min-h-4 text-center text-sm font-bold text-[#f7fafc]" role="status">
              {throwing ? '던지는 중…' : last !== null ? resultName(last) : ''}
            </span>
            {state.phase === 'playing' && (
              <button type="button" className="px-btn-gold min-h-10 px-4 text-sm font-bold"
                disabled={!isMyTurn || state.remainingThrows === 0} onClick={() => void act({ action: 'throw' })}>윷 던지기</button>
            )}
          </div>
        </div>
      </section>
      <section className="px-panel flex min-w-0 flex-col gap-3 p-3 text-xs">
        <YutPlayerCards seats={seats} state={state} />
        {state.phase === 'summary' ? (
          <>
            <p className="px-panel-soft p-3 text-base font-bold" role="status">{winnerName} 승리!</p>
            <button type="button" className="px-btn h-9" onClick={onBackToWaiting}>나가기</button>
          </>
        ) : (
          <>
            <div className="px-panel-soft p-2.5" role="status">
              <OverflowText>{actingSeat?.nickname} 차례</OverflowText>
              <div className="mt-1">남은 던지기 {state.remainingThrows}회</div>
            </div>
            {state.pendingMoves.length > 0 && (
              <div className="flex flex-wrap gap-1.5" aria-label="사용할 윷 결과">
                {state.pendingMoves.map((steps, index) => (
                  <button key={index} type="button" disabled={!isMyTurn} aria-pressed={move === index}
                    className={`${move === index ? 'px-btn-primary' : 'px-btn'} h-8 px-2`}
                    onClick={() => { setMoveIndex(index); setPieceId(null); }}>{resultName(steps)}</button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1">출발 대기</span>
              {ready.map(({ id }) => (
                <span key={id} className="yut-reserve-slot">
                  <button type="button" className="yut-reserve" aria-disabled={!validPiece(id)} aria-pressed={pieceId === id}
                    {...pieceEvents(id)} aria-label={`대기 말 ${id % 4 + 1} · ${ownerName(currentSide)}`}>
                    <YutToken side={currentSide}>{id % 4 + 1}</YutToken>
                  </button>
                  <span className="yut-piece-tooltip" aria-hidden="true">{ownerName(currentSide)}의 말</span>
                </span>
              ))}
              {!ready.length && <span>0개</span>}
            </div>
            {isMyTurn && state.pendingMoves.length > 0 && (
              <div className="space-y-1.5">
                <p className="min-h-4 text-[#2f5372]">
                  {preview?.captures.length ? '⚔ 잡기 가능' : preview?.stacks.length ? '⊕ 업기 가능'
                    : preview?.target.node === YUT_GOAL ? '완주 가능' : '결과와 움직일 말을 고르세요.'}
                </p>
                <button type="button" disabled={!selectedValid} className="px-btn-primary h-9 w-full"
                  onClick={() => { if (pieceId !== null) void act({ action: 'move', pieceId, moveIndex: move }); }}>말 이동</button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
