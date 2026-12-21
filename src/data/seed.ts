import {
  AvatarId,
  PlayerStats,
  RoomSeat,
  UserProfile,
  UserSettings,
} from '../types/game';

export const AVATAR_LIST: { id: AvatarId; label: string }[] = [
  { id: 'cat', label: '크림 고양이' },
  { id: 'dog', label: '치즈 강아지' },
  { id: 'rabbit', label: '구름 토끼' },
  { id: 'bear', label: '코코아 곰' },
  { id: 'penguin', label: '소다 펭귄' },
  { id: 'fox', label: '자몽 여우' },
];

export const DEFAULT_SETTINGS: UserSettings = {
  sfxEnabled: true,
  sfxVolume: 55,
  highlightPlayable: true,
  defaultSort: 'rank',
  theme: 'sky',
};

export const EMPTY_STATS: PlayerStats = {
  daifugo: { games: 0, wins: 0, currentStreak: 0, bestStreak: 0, revolutions: 0 },
  doudizhu: { games: 0, landlordGames: 0, landlordWins: 0, farmerGames: 0, farmerWins: 0, bombsUsed: 0, rating: 1200 },
  yacht: { games: 0, wins: 0, bestScore: 0, totalScore: 0, yachtCount: 0 },
  onecard: { games: 0, wins: 0, bankrupted: 0, oneCardCalls: 0 },
};

export const DEFAULT_PROFILE: UserProfile = {
  id: 'me',
  nickname: '하늘조각',
  avatar: 'cat',
  bio: '',
  stats: EMPTY_STATS,
};

export const BOT_POOL: { nickname: string; avatar: AvatarId }[] = [
  { nickname: '구름빵', avatar: 'rabbit' },
  { nickname: '소다맛', avatar: 'penguin' },
  { nickname: '별조각', avatar: 'fox' },
  { nickname: '코코아', avatar: 'bear' },
  { nickname: '망고링', avatar: 'dog' },
  { nickname: '별사탕', avatar: 'cat' },
  { nickname: '달빛', avatar: 'rabbit' },
  { nickname: '감귤', avatar: 'fox' },
  { nickname: '민트티', avatar: 'penguin' },
  { nickname: '모카', avatar: 'bear' },
];

export function createBotSeat(existingNames: string[], indexSeed: number): RoomSeat {
  const candidates = BOT_POOL.filter((b) => !existingNames.includes(`${b.nickname}(봇)`));
  const pick = candidates[indexSeed % candidates.length] ?? {
    nickname: `조각${indexSeed + 1}`,
    avatar: AVATAR_LIST[indexSeed % AVATAR_LIST.length].id,
  };
  return {
    id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    nickname: `${pick.nickname}(봇)`,
    avatar: pick.avatar,
    isBot: true,
    isHost: false,
    isReady: true,
  };
}

export const QUICK_EMOJIS = ['😆', '😊', '😎', '🔥', '👏', '💣', '👑', '🎲'];

export function nowTimeLabel(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
