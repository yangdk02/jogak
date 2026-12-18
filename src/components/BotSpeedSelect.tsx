import { BotSpeed } from '../types/game';

export function BotSpeedSelect({
  value,
  onChange,
  compact = false,
  disabled = false,
}: {
  value: BotSpeed;
  onChange: (speed: BotSpeed) => void;
  compact?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#204264] whitespace-nowrap">
      {compact ? '봇 속도' : '봇 진행 속도'}
      <select
        className={`px-input px-select text-xs ${compact ? 'h-8 py-0' : 'h-9'}`}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as BotSpeed)}
      >
        <option value="fast">빠름</option>
        <option value="normal">보통</option>
        <option value="slow">느림</option>
      </select>
    </label>
  );
}
