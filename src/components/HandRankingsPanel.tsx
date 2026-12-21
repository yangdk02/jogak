import { GameType } from '../types/game';
import { LOWER_CATEGORIES, YachtCategory } from '../engines/yacht';
import { SmallDiceFace } from './PixelDice';

const yachtExampleDice: Partial<Record<YachtCategory, number[]>> = {
  fourOfAKind: [4, 4, 4, 4, 2],
  fullHouse: [3, 3, 3, 5, 5],
  smallStraight: [1, 2, 3, 4, 4],
  largeStraight: [2, 3, 4, 5, 6],
  yacht: [6, 6, 6, 6, 6],
};
const yachtExamples = LOWER_CATEGORIES.flatMap((category) => {
  const dice = yachtExampleDice[category.id];
  return dice ? [{ ...category, dice }] : [];
});

export function HandRankingsPanel({
  game,
  reversed = false,
  onClose,
}: {
  game: GameType;
  reversed?: boolean;
  onClose: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="족보 안내"
      className="border-2 border-[#23476C] bg-[#F4FAFF]/98 text-[#163656] px-3 py-2.5 text-xs shadow-[0_3px_0_rgba(19,46,71,0.35)]"
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-[#B9D7F2]">
        <strong className="text-[#0F2C4A]">
          {game === 'daifugo'
            ? '대부호 족보 · 서열'
            : game === 'doudizhu'
              ? '투지주 족보 (9종)'
              : game === 'onecard'
                ? '원카드 규칙 · 상성'
                : '요트 족보'}
        </strong>
        <button type="button" onClick={onClose} className="px-btn h-6 px-2 text-[11px] font-bold">
          닫기
        </button>
      </div>

      {game === 'daifugo' && (
        <div className="space-y-1.5 leading-relaxed">
          <p>
            <strong className="text-[#1D5B96]">카드 서열 ({reversed ? '혁명 중' : '기본'}):</strong>{' '}
            {reversed
              ? '2 < A < K < Q < J < 10 < 9 < 8 < 7 < 6 < 5 < 4 < 3 < 조커'
              : '3 < 4 < 5 < 6 < 7 < 8 < 9 < 10 < J < Q < K < A < 2 < 조커'}
          </p>
          <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-[#2A4D70]">
            <li><strong>싱글 · 페어 · 트리플:</strong> 같은 숫자 1~3장 (필드와 같은 장수)</li>
            <li><strong>조커:</strong> 단독 최강 또는 다른 숫자와 묶어 사용</li>
            <li><strong>혁명 (4장):</strong> 같은 숫자 4장 → 서열 즉시 반전 (조커 유지)</li>
            <li><strong>8끊기:</strong> 8이 포함된 패 → 필드 즉시 정리 후 선공</li>
          </ul>
        </div>
      )}

      {game === 'doudizhu' && (
        <div className="space-y-1.5 leading-relaxed">
          <p>
            <strong className="text-[#1D5B96]">카드 서열:</strong>{' '}
            3 &lt; 4 &lt; 5 &lt; 6 &lt; 7 &lt; 8 &lt; 9 &lt; 10 &lt; J &lt; Q &lt; K &lt; A &lt; 2 &lt; 소조커 &lt; 대조커
          </p>
          <ul className="grid sm:grid-cols-3 gap-x-3 gap-y-1 text-[#2A4D70]">
            <li><strong>싱글 (1):</strong> 단일 카드</li>
            <li><strong>페어 (2):</strong> 같은 숫자 2장</li>
            <li><strong>트리플 (3):</strong> 같은 숫자 3장</li>
            <li><strong>트리플+1 (4):</strong> 3장 + 아무 1장</li>
            <li><strong>풀하우스 (5):</strong> 3장 + 페어 2장</li>
            <li><strong>스트레이트 (5+):</strong> 연속 5장 이상 (3~A)</li>
            <li><strong>연페어 (6+):</strong> 연속 3페어 이상 (3~A)</li>
            <li><strong className="text-[#B91C1C]">폭탄 (4):</strong> 같은 숫자 4장 (배수 ×2)</li>
            <li><strong className="text-[#B91C1C]">로켓 (2):</strong> 소·대조커 최강 (배수 ×2)</li>
          </ul>
        </div>
      )}

      {game === 'yacht' && (
        <ul className="px-scroll grid gap-y-1.5 overflow-x-auto whitespace-nowrap text-[#2A4D70]">
          {yachtExamples.map(({ label, dice, hint }) => (
            <li key={label} className="flex min-w-max items-center gap-x-2">
              <strong className="w-[5.75rem] shrink-0">{label}</strong>
              <span role="img" aria-label={`주사위 ${dice.join(', ')}`} className="flex shrink-0 gap-0.5">
                {dice.map((value, index) => <SmallDiceFace key={index} value={value} />)}
              </span>
              <span>{hint}</span>
            </li>
          ))}
        </ul>
      )}

      {game === 'onecard' && (
        <div className="space-y-1.5 leading-relaxed text-[#2A4D70]">
          <p>
            <strong className="text-[#1D5B96]">공격 등급:</strong>{' '}
            2(+2) &lt; 일반 A(+3) &lt; ♠A(+5) &lt; 흑백 조커(+5) &lt; 컬러 조커(+7, 방어 불가)
          </p>
          <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1">
            <li><strong className="text-[#1D5B96]">3 (방어):</strong> 같은 문양의 2·일반 A 공격만 상쇄</li>
            <li><strong>7 (변경):</strong> 다음 차례 문양(♠·♦·♥·♣) 선택</li>
            <li><strong>J (점프):</strong> 다음 1명 건너뛰기</li>
            <li><strong>Q (리버스):</strong> 진행 방향 반전 (2인 시 1턴 추가)</li>
            <li><strong>K (한 장 더):</strong> 같은 문양/K 추가 제출 (없으면 1장)</li>
            <li><strong className="text-[#B91C1C]">파산:</strong> 손패 16장↑ 즉시 탈락 · 13장↑ 경고</li>
          </ul>
          <p className="text-[11px] text-[#446A8F]">
            조커 공격을 먹은 직후 차례는 문양·숫자 제한 없이 아무 카드나 낼 수 있습니다.
          </p>
        </div>
      )}
    </div>
  );
}
