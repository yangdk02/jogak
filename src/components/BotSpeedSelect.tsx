import { BotSpeed } from '../types/game';

export function BotSpeedSelect({ value, onChange }: { value: BotSpeed; onChange: (speed: BotSpeed) => void }) {
  return (
    <label className="inline-flex flex-wrap items-center gap-2 text-xs font-bold text-[#204264]">
      봇 진행 속도
      <select
        className="px-input px-select h-9 text-xs"
        value={value}
        onChange={(event) => onChange(event.target.value as BotSpeed)}
      >
        <option value="fast">빠름</option>
        <option value="normal">보통</option>
        <option value="slow">느림</option>
      </select>
    </label>
  );
}
