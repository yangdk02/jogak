import { MatBurst, MatMotif } from '../GameMatArt';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  beatsEggPlay, eggCard, eggExchangeChoices, eggMoves, eggPlayName, eggRankName, eggSide,
  eggSortedHand, eggWild, evaluateEggPlay, type EggAction, type EggState,
} from '../../engines/eggBoom';
import { useTurnAlert } from '../../hooks/useTurnAlert';
import { watchEggHand, watchEggRequest, type EggPrivateHand } from '../../services/eggBoomService';
import type { RoomSeat } from '../../types/game';
import { sound } from '../../utils/sound';
import { AvatarScene } from '../AvatarScene';
import { OverflowText } from '../OverflowText';
import { PixelAvatar } from '../PixelArt';
import { PlayingCard } from '../PlayingCard';

const emptyHand: number[] = [];
const positions = ['top', 'right', 'bottom', 'left'];
const teamName = (team: number) => team === 0 ? '1팀' : '2팀';
const phaseLabel = {
  dealing: '카드를 나누는 중', give: '가장 높은 패 내주기', return: '패 돌려주기',
  playing: '카드 내기', roundEnd: '이번 판 결과', summary: '경기 결과',
};

interface Props {
  matchId: string;
  state: EggState;
  revision: number;
  seats: RoomSeat[];
  host?: boolean;
  paused?: boolean;
  onAction?: (action: EggAction, revision: number) => Promise<boolean>;
  onBackToWaiting: () => void;
}

export function EggBoomGame({ matchId, state, revision, seats, host = false, paused = false, onAction, onBackToWaiting }: Props) {
  const me = seats.findIndex((seat) => seat.isMe);
  const uid = seats[me]?.id;
  const team = eggSide(me);
  const [hand, setHand] = useState<EggPrivateHand | null>(null);
  const [requestRevision, setRequestRevision] = useState<number | null>(null);
  const [selection, setSelection] = useState<number[]>([]);
  const [grouped, setGrouped] = useState(false);
  const [guide, setGuide] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);
  const hintIndex = useRef(0);
  const playing = state.phase === 'playing';
  const exchange = state.phase === 'give' || state.phase === 'return' ? state.phase : null;
  const myTurn = me >= 0 && me === state.turnIndex && (playing || exchange !== null);
  const cards = hand?.round === state.round ? hand.cards : emptyHand;
  const awaitingHost = requestRevision === revision;
  const canAct = Boolean(onAction && myTurn && !paused && !busy && !awaitingHost && cards.length === state.counts[me]);

  useEffect(() => {
    if (!uid) return;
    const onFailure = () => setError('손패와 경기 상태를 불러오지 못했습니다.');
    const stopHand = watchEggHand(matchId, uid, setHand, onFailure);
    const stopRequest = host ? undefined : watchEggRequest(matchId, uid, (request) => setRequestRevision(request?.revision ?? null), onFailure);
    return () => { stopHand(); stopRequest?.(); };
  }, [matchId, uid, host]);

  useEffect(() => {
    setSelection([]);
    setError('');
    hintIndex.current = 0;
  }, [revision]);

  useTurnAlert(myTurn, paused, state.round);
  const lastPlay = useRef<number[] | null>(state.pile?.cards ?? null);
  useEffect(() => {
    const cards = state.pile?.cards;
    if (cards && cards.join() !== lastPlay.current?.join()) sound.play(state.pile?.play.power ? 'bomb' : 'cardPlay');
    lastPlay.current = cards ?? null;
  }, [state.pile]);

  const arranged = useMemo(() => eggSortedHand(cards, state.level, grouped), [cards, grouped, state.level]);
  const selectedSet = useMemo(() => new Set(selection), [selection]);
  const exchangeChoices = exchange ? eggExchangeChoices(cards, state.level, exchange) : emptyHand;
  const selectedPlay = playing ? evaluateEggPlay(selection, state.level) : null;
  const playable = selectedPlay && beatsEggPlay(selectedPlay, state.pile?.play) && selection.every((id) => cards.includes(id));
  const hints = useMemo(() => canAct && playing ? eggMoves(cards, state.level, state.pile?.play) : [],
    [canAct, playing, cards, state.level, state.pile?.play]);

  const send = async (action: EggAction) => {
    if (!onAction || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      if (!await onAction(action, revision)) setError('경기 상태가 바뀌었습니다. 다시 선택해 주세요.');
    } catch {
      setError('동작을 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const result = state.phase === 'roundEnd' || state.phase === 'summary';
  const first = state.order[0];
  const partnerRank = first === undefined ? 0 : state.order.indexOf((first + 2) % 4) + 1;

  return (
    <div data-game-mat="eggboom" className="game-mat px-panel px-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2 text-xs text-white">

      <header className="flex flex-wrap items-center justify-between gap-2 border border-white/30 bg-[#0d2c42]/55 px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold">
          <span>{state.round}판</span>
          {state.levels.map((level, side) => <span key={side}>{me < 0 ? teamName(side) : team === side ? '우리 팀' : '상대 팀'} {eggRankName(level)}급</span>)}
          <span className="text-[#ffdf6f]">♥{eggRankName(state.level)} 주패</span>
        </div>
        <button type="button" className="px-btn h-7 px-2" aria-expanded={guide} onClick={() => setGuide(!guide)}>{guide ? '족보 끄기' : '족보 보기'}</button>
      </header>

      {guide && <section aria-label="에그 붐 족보" className="bg-[#e9f4ff] p-2.5 text-[#18395b] leading-relaxed">
        <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
          <li><strong>싱글 · 페어 · 트리플:</strong> 같은 숫자 1장 · 2장 · 3장</li>
          <li><strong>풀하우스:</strong> 트리플(3장) + 페어(2장)</li>
          <li><strong>스트레이트:</strong> 연속 숫자 5장 (무늬 무관)</li>
          <li><strong>연페어:</strong> 연속 페어 3쌍 (예: 33·44·55)</li>
          <li><strong>연속 트리플:</strong> 연속 트리플 2쌍 (예: 333·444)</li>
          <li><strong>주패 (♥{eggRankName(state.level)}):</strong> 조커 제외 모든 카드로 대체 가능</li>
          <li className="sm:col-span-2"><strong>폭탄 서열:</strong> 4장 폭탄 &lt; 5장 폭탄 &lt; 스트레이트 플러시(같은 무늬 5연속) &lt; 6~10장 폭탄 &lt; 조커 폭탄(4장)</li>
        </ul>
      </section>}

      <div className="egg-table flex-1" aria-label="에그 붐 카드판">
        {seats.map((seat, index) => {
          const position = positions[(index - (me < 0 ? 0 : me) + 6) % 4];
          const placing = state.order.indexOf(index);
          return <div key={seat.id} data-position={position} data-seat={index}
            className={`egg-seat flex min-w-0 items-center gap-1.5 border-2 p-1.5 ${index === state.turnIndex && !result ? 'border-[#ffc936] bg-[#21435c]' : 'border-[#689ab7] bg-[#102e47]/65'}`}>
            <AvatarScene avatar={seat.avatar} style={seat.avatarStyle} mode="portrait" decorative animate={false} className="hidden aspect-square w-12 shrink-0 md:block" />
            <PixelAvatar avatar={seat.avatar} className="w-5 h-5 shrink-0 md:hidden" />
            <div className="min-w-0">
              <OverflowText className="block font-bold">{seat.nickname}{seat.isMe ? ' (나)' : ''}</OverflowText>
              <span className="flex flex-wrap items-center gap-x-1 text-[#cbe7ff]"><MatMotif kind="egg" side={eggSide(index)} />{teamName(eggSide(index))} · {placing >= 0 ? `${placing + 1}등` : `${state.counts[index]}장`}</span>
              {state.passed.includes(index) && <span className="bg-[#dcecff] px-1 font-bold text-[#23476c]">넘김</span>}
            </div>
          </div>;
        })}

        <section className="egg-center relative isolate grid content-center justify-items-center gap-2 text-center" aria-label="가운데 패">
          {result ? <>
            <p className="font-bold text-[#ffdf6f]">{state.phase === 'summary' ? `${teamName(state.wonSide)} 최종 우승!` : `${teamName(state.wonSide)} 승리 · 팀 1·${partnerRank}등`}</p>
            {state.phase === 'roundEnd' && (host ? <button type="button" disabled={busy || paused || !onAction} className="px-btn-gold h-8 px-3" onClick={() => void send({ type: 'next' })}>다음 판</button>
              : <span>방장이 다음 판을 시작합니다.</span>)}
            {state.phase === 'summary' && <button type="button" className="px-btn h-8 px-3" onClick={onBackToWaiting}>대기실로</button>}
          </> : state.pile && playing ? <>
            {state.pile.play.power > 0 && <MatBurst key={state.pile.cards.join('-')} kind="shell" />}
            <div className="card-table-drop flex flex-wrap justify-center gap-0.5" key={state.pile.cards.join('-')}>
              {state.pile.cards.map((id) => <PlayingCard key={id} card={eggCard(id)} size="sm" wild={eggWild(id, state.level)} koreanJokers />)}
            </div>
            <span>{seats[state.pile.seat]?.nickname} · {eggPlayName[state.pile.play.kind]}{state.pile.play.kind === 'bomb' ? ` ${state.pile.cards.length}장` : ''}</span>
          </> : <>
            <p className="font-bold">{playing ? '먼저 낼 차례' : phaseLabel[state.phase]}</p>
            {state.notice === 'exempt' && <span>이번 판은 패 교환 면제</span>}
            {exchange === 'give' && <span>주패를 빼고 가장 높은 패 한 장을 고르세요.</span>}
            {exchange === 'return' && <span>10 이하 한 장을 고르세요. 없으면 가장 낮은 패를 돌려줍니다.</span>}
          </>}
        </section>
      </div>

      {uid && <section className="grid gap-1" aria-label="내 손패">
        <div className="flex min-h-8 flex-wrap items-center gap-1 p-0.5">
          {playing && <>
            <button type="button" className="px-btn-gold h-8 px-3" disabled={!canAct || !playable}
              onClick={() => void send({ type: 'play', cards: selection })}>내기</button>
            <button type="button" className="px-btn h-8 px-2" disabled={!canAct || !state.pile}
              onClick={() => void send({ type: 'pass' })}>넘기기</button>
            <button type="button" className="px-btn h-8 px-2" disabled={!hints.length} onClick={() => {
              setSelection(hints[hintIndex.current % hints.length].cards);
              hintIndex.current++;
            }}>힌트</button>
          </>}
          {exchange && <button type="button" className="px-btn-gold h-8 px-3"
            disabled={!canAct || selection.length !== 1 || !exchangeChoices.includes(selection[0])}
            onClick={() => void send({ type: exchange, cards: selection })}>{phaseLabel[exchange]}</button>}
          <button type="button" className="px-btn h-8 px-2" aria-pressed={grouped} onClick={() => setGrouped(!grouped)}>{grouped ? '숫자순' : '족보별 묶기'}</button>
          {selectedPlay && <span className="font-bold text-[#ffdf6f]">{eggPlayName[selectedPlay.kind]}{selectedPlay.kind === 'bomb' ? ` ${selection.length}장` : ''}</span>}
          {awaitingHost && <span role="status">방장 판정을 기다리는 중…</span>}
          {error && <span role="alert" className="bg-[#fff0dc] px-1 text-[#7e261b]">{error}</span>}
        </div>
        <div className="px-scroll flex overflow-x-auto pb-2" aria-label="내 카드 목록">
          {arranged.map((id) => <PlayingCard key={id} card={eggCard(id)} size="sm" handStrip koreanJokers
            wild={eggWild(id, state.level)} selected={selectedSet.has(id)} playable={canAct && exchangeChoices.includes(id)}
            disabled={!canAct || (exchange !== null && !exchangeChoices.includes(id))}
            onClick={() => setSelection((selected) => selected.includes(id) ? selected.filter((card) => card !== id)
              : exchange ? [id] : [...selected, id])} />)}
        </div>
      </section>}
    </div>
  );
}
