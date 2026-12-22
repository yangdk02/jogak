import { Card, Suit } from '../types/game';

function SuitPip({ suit, className = 'w-4 h-4' }: { suit: Suit; className?: string }) {
  if (suit === 'S') {
    return (
      <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="5" y="1" width="2" height="2" fill="#182B40" />
        <rect x="3" y="3" width="6" height="2" fill="#182B40" />
        <rect x="1" y="5" width="10" height="3" fill="#182B40" />
        <rect x="2" y="8" width="3" height="1" fill="#182B40" />
        <rect x="7" y="8" width="3" height="1" fill="#182B40" />
        <rect x="5" y="8" width="2" height="2" fill="#182B40" />
        <rect x="3" y="10" width="6" height="1" fill="#182B40" />
      </svg>
    );
  }
  if (suit === 'H') {
    return (
      <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="2" width="3" height="2" fill="#C92A2A" />
        <rect x="7" y="2" width="3" height="2" fill="#C92A2A" />
        <rect x="1" y="3" width="10" height="3" fill="#C92A2A" />
        <rect x="2" y="6" width="8" height="2" fill="#C92A2A" />
        <rect x="4" y="8" width="4" height="2" fill="#C92A2A" />
        <rect x="5" y="10" width="2" height="1" fill="#C92A2A" />
      </svg>
    );
  }
  if (suit === 'D') {
    return (
      <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="5" y="1" width="2" height="2" fill="#C92A2A" />
        <rect x="3" y="3" width="6" height="2" fill="#C92A2A" />
        <rect x="2" y="5" width="8" height="2" fill="#C92A2A" />
        <rect x="3" y="7" width="6" height="2" fill="#C92A2A" />
        <rect x="5" y="9" width="2" height="2" fill="#C92A2A" />
      </svg>
    );
  }
  if (suit === 'C') {
    return (
      <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="4" y="1" width="4" height="4" fill="#182B40" />
        <rect x="1" y="4" width="4" height="4" fill="#182B40" />
        <rect x="7" y="4" width="4" height="4" fill="#182B40" />
        <rect x="5" y="5" width="2" height="5" fill="#182B40" />
        <rect x="3" y="10" width="6" height="1" fill="#182B40" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <rect x="2" y="2" width="2" height="2" fill="#7C3AED" />
      <rect x="8" y="2" width="2" height="2" fill="#DC2626" />
      <rect x="3" y="4" width="6" height="5" fill="#FDE68A" />
      <rect x="4" y="6" width="1" height="1" fill="#182B40" />
      <rect x="7" y="6" width="1" height="1" fill="#182B40" />
      <rect x="4" y="8" width="4" height="1" fill="#DC2626" />
      <rect x="2" y="9" width="8" height="2" fill="#7C3AED" />
    </svg>
  );
}

interface PlayingCardProps {
  card: Card;
  selected?: boolean;
  playable?: boolean;
  dimmed?: boolean;
  size?: 'sm' | 'md' | 'lg';
  overlap?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  koreanJokers?: boolean;
  wild?: boolean;
  handStrip?: boolean;
}

export function PlayingCard({
  card,
  selected = false,
  playable = false,
  dimmed = false,
  size = 'md',
  overlap = false,
  onClick,
  disabled = false,
  koreanJokers = false,
  wild = false,
  handStrip = false,
}: PlayingCardProps) {
  const isRed = card.suit === 'H' || card.suit === 'D' || card.value === 15;
  const isJoker = card.suit === 'J';
  const isCourt = card.value >= 11 && card.value <= 13;

  const sizeClass =
    size === 'sm'
      ? 'w-11 h-16 px-1 py-1 text-xs'
      : size === 'lg'
        ? 'w-16 h-24 sm:w-[70px] sm:h-[104px] px-1.5 py-1 text-xs'
        : 'w-14 h-20 sm:w-16 sm:h-24 px-1.5 py-1 text-xs';

  const overlapClass = overlap ? '-ml-5 sm:-ml-6 first:ml-0' : '';

  const elevationClass = selected
    ? '-translate-y-5 z-30 border-[#1D4ED8] bg-[#EFF6FF] shadow-[0_6px_0_rgba(29,78,216,0.35),inset_0_0_0_2px_#3B82F6]'
    : playable
      ? '-translate-y-2 z-10 border-[#D97706] bg-[#FFFDF7] shadow-[0_4px_0_rgba(217,119,6,0.35),inset_0_0_0_2px_#FBBF24] hover:-translate-y-3.5 hover:z-20'
      : dimmed
        ? 'border-[#5B7794] bg-[#DCE7F2] opacity-60'
        : 'border-[#254668] bg-white shadow-[2px_3px_0_rgba(16,38,61,0.3)] hover:z-20';

  const interactiveClass = onClick && !disabled ? 'cursor-pointer' : 'cursor-default';

  const suitName =
    card.suit === 'S'
      ? '스페이드'
      : card.suit === 'H'
        ? '하트'
        : card.suit === 'D'
          ? '다이아'
          : card.suit === 'C'
            ? '클로버'
            : card.value === 15
              ? (koreanJokers ? '색깔 조커' : '대조커')
              : (koreanJokers ? '흑백 조커' : '소조커');

  const content = (
    <div
      className={`relative select-none border-2 flex flex-col justify-between transition-transform duration-150 ${sizeClass} ${elevationClass} ${wild && !selected ? '!border-[#b77a11]' : ''} ${handStrip ? 'pointer-events-none' : ''}`}
    >
      <div className={`flex flex-col items-start leading-none font-bold tabular-nums ${isRed ? 'text-[#C92A2A]' : 'text-[#182B40]'}`}>
        <span>{isJoker ? (card.value === 15 ? 'JK+' : 'JK') : card.label}</span>
        {wild && !handStrip && <span className="absolute right-0.5 top-0.5 text-[#a26a09]" aria-hidden="true">★</span>}
        {(size !== 'sm' || handStrip) && <SuitPip suit={card.suit} className="w-3 h-3 mt-0.5" />}
        {wild && handStrip && <span className="text-[#a26a09]" aria-hidden="true">★</span>}
      </div>

      <div className="flex items-center justify-center">
        {isJoker ? (
          <div className={`flex flex-col items-center ${card.value === 15 ? 'text-[#B91C1C]' : 'text-[#5B21B6]'}`}>
            <SuitPip suit="J" className={size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'} />
            {size !== 'sm' && (
              <span className="text-[12px] font-bold tracking-tight leading-none mt-0.5">
                {card.value === 15 ? (koreanJokers ? '색깔' : 'BIG') : (koreanJokers ? '흑백' : 'SM')}
              </span>
            )}
          </div>
        ) : isCourt && size !== 'sm' ? (
          <div className={`flex flex-col items-center justify-center w-8 h-9 border ${isRed ? 'border-[#FCA5A5] bg-[#FEF2F2]' : 'border-[#CBD5E1] bg-[#F1F5F9]'}`}>
            <span className={`font-pixel-display text-[12px] leading-none ${isRed ? 'text-[#B91C1C]' : 'text-[#1E3A5F]'}`}>
              {card.label}
            </span>
            <SuitPip suit={card.suit} className="w-3 h-3 mt-0.5" />
          </div>
        ) : (
          <SuitPip suit={card.suit} className={size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'} />
        )}
      </div>

      {size === 'lg' && (
        <div className={`self-end leading-none text-[12px] font-bold tabular-nums rotate-180 ${isRed ? 'text-[#C92A2A]' : 'text-[#182B40]'}`}>
          {isJoker ? 'JK' : card.label}
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={`${suitName} ${isJoker ? '' : card.label}${wild ? ' 주패' : ''}${selected ? ' 선택됨' : ''}${playable ? ' 낼 수 있음' : ''}`}
        className={`p-0 bg-transparent border-0 text-left ${handStrip ? 'egg-hand-card' : overlapClass} ${interactiveClass}`}
      >
        {content}
      </button>
    );
  }

  return <div className={overlapClass}>{content}</div>;
}

export function CardBackStack({ count, compact = false }: { count: number; compact?: boolean }) {
  const shown = Math.min(count, compact ? 4 : 6);
  return (
    <div className="inline-flex items-center" aria-label={`남은 카드 ${count}장`}>
      {Array.from({ length: shown }).map((_, i) => (
        <div
          key={i}
          className={`${compact ? 'w-5 h-7 -ml-3' : 'w-6 h-9 -ml-3.5'} first:ml-0 border-2 border-[#1F4266] bg-[#5B9BD5] shadow-[inset_1px_1px_0_#A9D1F7,inset_-1px_-1px_0_#2F6192] flex items-center justify-center`}
        >
          <div className="w-2 h-3 border border-[#E0F2FE] bg-[#3B78B2]" />
        </div>
      ))}
    </div>
  );
}
