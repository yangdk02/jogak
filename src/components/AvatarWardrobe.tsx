import { useId, useState } from 'react';
import {
  AVATAR_ITEM_PRICE, AVATAR_SEASONS, AVATAR_SEASON_IDS, AVATAR_SLOTS, AVATAR_SLOT_IDS,
  avatarItemId, AvatarItemId, AvatarSlot, AvatarStyle, AvatarWallet, sanitizeAvatarStyle,
} from '../types/avatar';
import { AvatarId } from '../types/game';
import { AvatarScene } from './AvatarScene';

export function AvatarWardrobe({
  avatar,
  style,
  wallet,
  onChange,
  onPurchase,
}: {
  avatar: AvatarId;
  style: AvatarStyle;
  wallet: AvatarWallet;
  onChange: (style: AvatarStyle) => void;
  onPurchase: (item: AvatarItemId) => Promise<void>;
}) {
  const [mode, setMode] = useState<'wardrobe' | 'shop'>('wardrobe');
  const [slot, setSlot] = useState<AvatarSlot>('background');
  const [buying, setBuying] = useState<AvatarItemId | null>(null);
  const id = useId();
  const seasons = AVATAR_SEASON_IDS.filter((season) => mode === 'shop' || wallet.owned.includes(avatarItemId(season, slot)));

  return (
    <section aria-label="아바타 꾸미기" className="space-y-3 border-t border-[#BBD8F3] pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" aria-label="아바타 메뉴">
          <button type="button" aria-pressed={mode === 'wardrobe'} onClick={() => setMode('wardrobe')}
            className={`${mode === 'wardrobe' ? 'px-btn-primary' : 'px-btn'} h-8 px-3 font-bold`}>내 아이템</button>
          <button type="button" aria-pressed={mode === 'shop'} onClick={() => setMode('shop')}
            className={`${mode === 'shop' ? 'px-btn-primary' : 'px-btn'} h-8 px-3 font-bold`}>아이템 구매</button>
        </div>
        <span className="font-bold tabular-nums text-[#204264]" aria-live="polite">보유 포인트 {wallet.balance.toLocaleString()}점</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-[144px_minmax(0,1fr)]">
        <AvatarScene avatar={avatar} style={style} className="mx-auto w-36 self-start" />
        <div className="min-w-0 space-y-2">
          <div role="tablist" aria-label="아이템 종류" className="flex flex-wrap gap-1">
            {AVATAR_SLOT_IDS.map((category, index) => (
              <button
                key={category}
                id={`${id}-${category}`}
                type="button"
                role="tab"
                aria-selected={slot === category}
                aria-controls={`${id}-gallery`}
                tabIndex={slot === category ? 0 : -1}
                onClick={() => setSlot(category)}
                onKeyDown={(event) => {
                  const count = AVATAR_SLOT_IDS.length;
                  const offsets = { ArrowRight: (index + 1) % count, ArrowLeft: (index + count - 1) % count, Home: 0, End: count - 1 };
                  const target = offsets[event.key as keyof typeof offsets];
                  if (target === undefined) return;
                  event.preventDefault();
                  const next = AVATAR_SLOT_IDS[target];
                  setSlot(next);
                  document.getElementById(`${id}-${next}`)?.focus();
                }}
                className={`${slot === category ? 'px-btn-primary' : 'px-btn'} h-8 px-2.5 font-bold`}
              >
                {AVATAR_SLOTS[category]}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`${id}-gallery`} aria-labelledby={`${id}-${slot}`} className="space-y-2">
            {mode === 'wardrobe' && style[slot] && (
              <button type="button" onClick={() => onChange({ ...style, [slot]: null })} className="px-btn h-7 px-2.5">
                현재 {AVATAR_SLOTS[slot]} 해제
              </button>
            )}
            {seasons.length === 0 && (
              <p className="px-inset p-3 text-[#4C6E91]">아직 보유한 {AVATAR_SLOTS[slot]} 아이템이 없습니다.</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {seasons.map((season) => {
                const item = avatarItemId(season, slot);
                const owned = wallet.owned.includes(item);
                const equipped = style[slot] === season;
                const label = AVATAR_SEASONS[season][slot];
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={mode === 'wardrobe' ? equipped : undefined}
                    aria-label={mode === 'shop' ? `${label} ${owned ? '보유 중' : `${AVATAR_ITEM_PRICE}점에 구매`}` : label}
                    disabled={mode === 'shop' && (owned || wallet.balance < AVATAR_ITEM_PRICE || buying !== null)}
                    onClick={async () => {
                      if (mode === 'wardrobe') {
                        onChange({ ...style, [slot]: equipped ? null : season });
                        return;
                      }
                      setBuying(item);
                      try { await onPurchase(item); } finally { setBuying(null); }
                    }}
                    className={`px-panel flex min-w-0 flex-col items-stretch gap-1 p-1.5 text-left
                      ${equipped && mode === 'wardrobe' ? 'outline-2 outline-[#2F73B5] bg-[#D7ECFF]' : 'hover:bg-[#EFF8FF]'}
                      disabled:cursor-default`}
                  >
                    <AvatarScene
                      avatar={avatar}
                      style={{ ...sanitizeAvatarStyle(null), [slot]: season }}
                      focus={slot}
                      animate={false}
                      decorative
                      className="h-28 w-full object-contain bg-[#DCEBF0] sm:h-32"
                    />
                    <span className="text-xs font-bold leading-tight text-[#204264]">{label}</span>
                    {(mode === 'shop' || equipped) && (
                      <span className="mt-auto text-[10px] tabular-nums text-[#42668A]">
                        {mode === 'shop' ? owned ? '보유 중' : buying === item ? '구매 중…' : `${AVATAR_ITEM_PRICE}점` : '착용 중'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {mode === 'shop' && wallet.balance < AVATAR_ITEM_PRICE && seasons.some((season) => !wallet.owned.includes(avatarItemId(season, slot))) && (
              <p className="text-xs text-[#4C6E91]">대전에서 승리하면 10점을 받습니다.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
