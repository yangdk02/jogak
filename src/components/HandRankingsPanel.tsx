import { GameType } from '../types/game';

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
          {game === 'daifugo' ? '대부호 족보 · 서열' : game === 'doudizhu' ? '투지주 족보 (9종)' : '요트 족보 (12칸)'}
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
        <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-[#2A4D70] leading-relaxed">
          <div>
            <strong className="text-[#1D5B96]">상단 (합계 63+ 시 +35 보너스)</strong>
            <p>에이스(1) ~ 식스(6): 해당 눈의 합계</p>
          </div>
          <div>
            <strong className="text-[#1D5B96]">하단 조합</strong>
            <p>초이스: 전체 합 · 포카드: 같은 눈 4+ 합</p>
            <p>풀하우스: 3+2(또는 5) 합 · S.스트레이트(연속4): 15점</p>
            <p>L.스트레이트(연속5): 30점 · 요트(같은 눈 5): 50점</p>
          </div>
        </div>
      )}
    </div>
  );
}
