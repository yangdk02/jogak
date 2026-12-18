export const AVATAR_SEASONS = {
  spring: { label: '봄', background: '꽃잎 정원', outfit: '새싹 정원복', hat: '꽃잎 모자', prop: '물뿌리개', effect: '흩날리는 꽃잎' },
  summer: { label: '여름', background: '파도 해변', outfit: '파도 세일러복', hat: '밀짚 모자', prop: '등대 등불', effect: '물보라' },
  autumn: { label: '가을', background: '단풍 오솔길', outfit: '도토리 망토', hat: '단풍 베레모', prop: '도토리 가방', effect: '흩날리는 낙엽' },
  winter: { label: '겨울', background: '눈 덮인 마을', outfit: '눈꽃 코트', hat: '털방울 모자', prop: '별빛 랜턴', effect: '내리는 눈' },
} as const;

export const AVATAR_SLOTS = {
  background: '배경',
  outfit: '의상',
  hat: '모자',
  prop: '소품',
  effect: '효과',
} as const;

export type AvatarSeason = keyof typeof AVATAR_SEASONS;
export type AvatarSlot = keyof typeof AVATAR_SLOTS;
export type AvatarStyle = Record<AvatarSlot, AvatarSeason | null>;
export type AvatarItemId = `${AvatarSeason}_${AvatarSlot}`;

export interface AvatarWallet {
  balance: number;
  owned: AvatarItemId[];
}

export const AVATAR_ITEM_PRICE = 20;
export const AVATAR_WIN_BONUS = 10;
export const EMPTY_AVATAR_WALLET: AvatarWallet = { balance: 0, owned: [] };

export const AVATAR_SEASON_IDS = Object.keys(AVATAR_SEASONS) as AvatarSeason[];
export const AVATAR_SLOT_IDS = Object.keys(AVATAR_SLOTS) as AvatarSlot[];
export const AVATAR_ITEM_IDS = AVATAR_SLOT_IDS.flatMap((slot) =>
  AVATAR_SEASON_IDS.map((season) => avatarItemId(season, slot))
);

export function avatarItemId(season: AvatarSeason, slot: AvatarSlot): AvatarItemId {
  return `${season}_${slot}`;
}

export function readAvatarWallet(value?: Partial<AvatarWallet>): AvatarWallet {
  return {
    balance: typeof value?.balance === 'number' && Number.isSafeInteger(value.balance) && value.balance >= 0
      ? value.balance : 0,
    owned: Array.isArray(value?.owned) ? value.owned.filter((item) => AVATAR_ITEM_IDS.includes(item)) : [],
  };
}

export function sanitizeAvatarStyle(value: unknown): AvatarStyle {
  const source = value && typeof value === 'object' ? value as Partial<AvatarStyle> : {};
  const read = (slot: AvatarSlot) => {
    const season = source[slot];
    return season && AVATAR_SEASON_IDS.includes(season) ? season : null;
  };
  return {
    background: read('background'),
    outfit: read('outfit'),
    hat: read('hat'),
    prop: read('prop'),
    effect: read('effect'),
  };
}
