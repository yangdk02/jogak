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
  isAdmin = false,
  onChange,
  onPurchase,
}: {
  avatar: AvatarId;
  style: AvatarStyle;
  wallet: AvatarWallet;
  isAdmin?: boolean;
  onChange: (style: AvatarStyle) => void;
  onPurchase: (item: AvatarItemId) => Promise<void>;
}) {
  const [mode, setMode] = useState<'wardrobe' | 'shop'>('wardrobe');
  const [slot, setSlot] = useState<AvatarSlot>('background');
  const [buying, setBuying] = useState<AvatarItemId | null>(null);
  const id = useId();
  const effectiveMode = isAdmin ? 'wardrobe' : mode;
  const seasons = AVATAR_SEASON_IDS.filter(
    (season) => isAdmin || effectiveMode === 'shop' || wallet.owned.includes(avatarItemId(season, slot))
  );

  return (
    <section aria-label="아바타 꾸미기" className="space-y-3 border-t border-[#BBD8F3] pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" aria-label="아바타 메뉴">
          <button
            type="button"
            aria-pressed={effectiveMode === 'wardrobe'}
            onClick={() => setMode('wardrobe')}
            className={`${effectiveMode === 'wardrobe' ? 'px-btn-primary' : 'px-btn'} h-8 px-3 font-bold`}
          >
            내 아이템
          </button>
          {!isAdmin && (
            <button
              type="button"
              aria-pressed={effectiveMode === 'shop'}
              onClick={() => setMode('shop')}
              className={`${effectiveMode === 'shop' ? 'px-btn-primary' : 'px-btn'} h-8 px-3 font-bold`}
            >
              아이템 구매
            </button>
          )}
        </div>
        {isAdmin ? (
          <span className="font-bold text-[#9A5B00]">관리자 · 전체 무료 사용</span>
        ) : (
          <span className="font-bold tabular-nums text-[#204264]" aria-live="polite">
            보유 포인트 {wallet.balance.toLocaleString()}점
          </span>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-[128px_minmax(0,1fr)]">
        <AvatarScene avatar={avatar} style={style} className="mx-auto self-start" />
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
                  const offsets = {
                    ArrowRight: (index + 1) % count,
                    ArrowLeft: (index + count - 1) % count,
                    Home: 0,
                    End: count - 1,
                  };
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
            {effectiveMode === 'wardrobe' && style[slot] && (
              <button type="button" onClick={() => onChange({ ...style, [slot]: null })} className="px-btn h-7 px-2.5">
                현재 {AVATAR_SLOTS[slot]} 해제
              </button>
            )}
            {seasons.length === 0 && (
              <p className="px-inset p-3 text-[#4C6E91]">아직 보유한 {AVATAR_SLOTS[slot]} 아이템이 없습니다.</p>
            )}
            <div className="grid grid-cols-1 min-[440px]:grid-cols-2 gap-2">
              {seasons.map((season) => {
                const item = avatarItemId(season, slot);
                const owned = isAdmin || wallet.owned.includes(item);
                const equipped = style[slot] === season;
                const label = AVATAR_SEASONS[season][slot];
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={effectiveMode === 'wardrobe' ? equipped : undefined}
                    aria-label={effectiveMode === 'shop' ? `${label} ${owned ? '보유 중' : `${AVATAR_ITEM_PRICE}점에 구매`}` : label}
                    disabled={effectiveMode === 'shop' && (owned || wallet.balance < AVATAR_ITEM_PRICE || buying !== null)}
                    onClick={async () => {
                      if (effectiveMode === 'wardrobe') {
                        onChange({ ...style, [slot]: equipped ? null : season });
                        return;
                      }
                      setBuying(item);
                      try {
                        await onPurchase(item);
                      } finally {
                        setBuying(null);
                      }
                    }}
                    className={`px-panel flex min-w-0 flex-col items-center gap-1.5 p-2 text-center
                      ${equipped && effectiveMode === 'wardrobe' ? 'outline-2 outline-[#2F73B5] bg-[#D7ECFF]' : 'hover:bg-[#EFF8FF]'}
                      disabled:cursor-default`}
                  >
                    <div className="flex min-h-[88px] w-full items-center justify-center">
                      <AvatarScene
                        avatar={avatar}
                        style={{ ...sanitizeAvatarStyle(null), [slot]: season }}
                        focus={slot}
                        animate={false}
                        decorative
                        className="bg-[#DCEBF0]"
                      />
                    </div>
                    <span className="text-xs font-bold leading-tight text-[#204264]">{label}</span>
                    {(effectiveMode === 'shop' || equipped) && (
                      <span className="mt-auto text-xs tabular-nums text-[#42668A]">
                        {effectiveMode === 'shop'
                          ? owned
                            ? '보유 중'
                            : buying === item
                              ? '구매 중…'
                              : `${AVATAR_ITEM_PRICE}점`
                          : '착용 중'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {effectiveMode === 'shop' &&
              wallet.balance < AVATAR_ITEM_PRICE &&
              seasons.some((season) => !wallet.owned.includes(avatarItemId(season, slot))) && (
                <p className="text-xs text-[#4C6E91]">대전에서 승리하면 10점을 받습니다.</p>
              )}
          </div>
        </div>
      </div>
    </section>
  );
}
