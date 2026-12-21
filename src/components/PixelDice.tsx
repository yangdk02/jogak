import { MonaEmoji } from './PixelArt';

interface PixelDiceProps {
  index: number;
  value: number;
  selectedToRoll: boolean;
  isRolling: boolean;
  rollSeq: number;
  canSelect: boolean;
  onToggle?: () => void;
}

const PIP_POSITIONS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const FACES = [1, 2, 3, 4, 5, 6] as const;

export function SmallDiceFace({ value }: { value: number }) {
  return (
    <span aria-hidden="true" className="grid size-5 shrink-0 grid-cols-3 grid-rows-3 place-items-center border border-[#426D97] bg-white p-0.5 shadow-[inset_-2px_-2px_0_#C5D8E9]">
      {Array.from({ length: 9 }, (_, index) => (
        <span key={index} className={PIP_POSITIONS[value].includes(index)
          ? `size-[3px] ${value === 1 ? 'bg-[#C92A2A]' : 'bg-[#1B3550]'}`
          : ''} />
      ))}
    </span>
  );
}

export function PixelDice({
  index,
  value,
  selectedToRoll,
  isRolling,
  rollSeq,
  canSelect,
  onToggle,
}: PixelDiceProps) {
  const safeVal = Math.min(6, Math.max(1, value));
  const slot = index % 5;
  const delayClass = `dice-delay-${slot}`;
  const tossClass = `dice-toss-${(slot + rollSeq) % 5}`;
  const showClass = `dice-show-${safeVal}`;
  const rollClass = `dice-roll-${safeVal}`;
  const interactive = canSelect && Boolean(onToggle) && !isRolling;

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={!interactive}
      aria-pressed={selectedToRoll}
      aria-label={`주사위 ${safeVal}${selectedToRoll ? ' 다시 굴리기 선택됨' : ' 유지됨, 클릭하여 다시 굴리기 선택'}`}
      className="group flex flex-col items-center gap-2 bg-transparent border-0 px-1.5 py-2 min-w-[68px]"
    >
      <div className="relative flex flex-col items-center">
        {/* Toss / bounce trajectory wrapper */}
        <div
          key={isRolling ? `roll-${rollSeq}` : 'rest'}
          className={`dice-scene transition-transform duration-150 ${
            isRolling
              ? `${tossClass} ${delayClass}`
              : selectedToRoll
                ? '-translate-y-2.5'
                : interactive
                  ? 'group-hover:-translate-y-1.5'
                  : ''
          }`}
        >
          {/* 3D 6-face cube */}
          <div
            className={`dice-cube ${showClass} ${
              isRolling ? `${rollClass} ${delayClass}` : ''
            }`}
          >
            {FACES.map((face) => {
              const pips = PIP_POSITIONS[face];
              const isOne = face === 1;
              return (
                <div
                  key={face}
                  className={`dice-face dice-face-${face} ${
                    selectedToRoll && !isRolling ? 'dice-face-selected' : ''
                  }`}
                >
                  {Array.from({ length: 9 }).map((_, idx) => {
                    const active = pips.includes(idx);
                    return (
                      <span
                        key={idx}
                        className={`block ${
                          active
                            ? isOne
                              ? 'w-3 h-3 bg-[#C92A2A] shadow-[inset_-1px_-1px_0_#7F1D1D]'
                              : 'w-2 h-2 bg-[#1B3550] shadow-[inset_-1px_-1px_0_#0B1929]'
                            : 'w-2 h-2 bg-transparent'
                        }`}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Dynamic ground shadow synced with bounce */}
        <div
          key={isRolling ? `shadow-${rollSeq}` : 'shadow-rest'}
          aria-hidden="true"
          className={`dice-shadow mt-1.5 ${
            isRolling
              ? `dice-shadow-rolling ${delayClass}`
              : selectedToRoll
                ? 'dice-shadow-lifted'
                : ''
          }`}
        />
      </div>

      <span
        className={`text-[12px] font-bold h-4 leading-4 whitespace-nowrap inline-flex items-center gap-1 ${
          isRolling
            ? 'text-[#FEF08A]'
            : selectedToRoll
              ? 'text-[#FDE68A]'
              : 'text-[#D6ECFF]/80'
        }`}
      >
        {isRolling ? (
          '굴림 중'
        ) : selectedToRoll ? (
          <>
            <MonaEmoji symbol="🎲" className="text-[12px]" />
            굴림
          </>
        ) : canSelect ? (
          '유지'
        ) : (
          '\u00A0'
        )}
      </span>
    </button>
  );
}
