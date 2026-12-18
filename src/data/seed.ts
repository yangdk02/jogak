import {
  AvatarId,
  ChatMessage,
  GameRoom,
  LeaderboardEntry,
  MatchRecord,
  OnlineUser,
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
  botSpeed: 'normal',
  theme: 'sky',
};

export const EMPTY_STATS: PlayerStats = {
  daifugo: { games: 0, wins: 0, currentStreak: 0, bestStreak: 0, revolutions: 0 },
  doudizhu: { games: 0, landlordGames: 0, landlordWins: 0, farmerGames: 0, farmerWins: 0, bombsUsed: 0, rating: 1200 },
  yacht: { games: 0, wins: 0, bestScore: 0, totalScore: 0, yachtCount: 0 },
};

export const DEFAULT_PROFILE: UserProfile = {
  id: 'me',
  nickname: '하늘조각',
  avatar: 'cat',
  bio: '대부호 혁명과 요트 50점을 노립니다.',
  stats: {
    daifugo: { games: 14, wins: 5, currentStreak: 1, bestStreak: 2, revolutions: 2 },
    doudizhu: { games: 10, landlordGames: 4, landlordWins: 2, farmerGames: 6, farmerWins: 4, bombsUsed: 5, rating: 1285 },
    yacht: { games: 8, wins: 4, bestScore: 248, totalScore: 1592, yachtCount: 1 },
  },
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

export const INITIAL_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'u-1',
    nickname: '하늘다람쥐',
    avatar: 'fox',
    stats: {
      daifugo: { games: 62, wins: 29, currentStreak: 4, bestStreak: 7, revolutions: 9 },
      doudizhu: { games: 41, landlordGames: 18, landlordWins: 12, farmerGames: 23, farmerWins: 15, bombsUsed: 24, rating: 1640 },
      yacht: { games: 28, wins: 19, bestScore: 304, totalScore: 6328, yachtCount: 6 },
    },
  },
  {
    id: 'u-2',
    nickname: '소다팝',
    avatar: 'penguin',
    stats: {
      daifugo: { games: 48, wins: 21, currentStreak: 2, bestStreak: 5, revolutions: 6 },
      doudizhu: { games: 55, landlordGames: 26, landlordWins: 19, farmerGames: 29, farmerWins: 19, bombsUsed: 37, rating: 1715 },
      yacht: { games: 19, wins: 11, bestScore: 276, totalScore: 4047, yachtCount: 3 },
    },
  },
  {
    id: 'u-3',
    nickname: '구름쿠키',
    avatar: 'rabbit',
    stats: {
      daifugo: { games: 39, wins: 16, currentStreak: 0, bestStreak: 4, revolutions: 5 },
      doudizhu: { games: 27, landlordGames: 10, landlordWins: 5, farmerGames: 17, farmerWins: 11, bombsUsed: 12, rating: 1410 },
      yacht: { games: 54, wins: 34, bestScore: 318, totalScore: 12960, yachtCount: 11 },
    },
  },
  {
    id: 'u-4',
    nickname: '버터와플',
    avatar: 'bear',
    stats: {
      daifugo: { games: 51, wins: 24, currentStreak: 5, bestStreak: 8, revolutions: 11 },
      doudizhu: { games: 30, landlordGames: 11, landlordWins: 6, farmerGames: 19, farmerWins: 12, bombsUsed: 16, rating: 1480 },
      yacht: { games: 22, wins: 10, bestScore: 262, totalScore: 4510, yachtCount: 2 },
    },
  },
  {
    id: 'u-5',
    nickname: '레몬에이드',
    avatar: 'dog',
    stats: {
      daifugo: { games: 29, wins: 11, currentStreak: 1, bestStreak: 3, revolutions: 4 },
      doudizhu: { games: 44, landlordGames: 20, landlordWins: 13, farmerGames: 24, farmerWins: 16, bombsUsed: 29, rating: 1560 },
      yacht: { games: 15, wins: 6, bestScore: 241, totalScore: 2985, yachtCount: 1 },
    },
  },
  {
    id: 'u-6',
    nickname: '별빛초코',
    avatar: 'cat',
    stats: {
      daifugo: { games: 34, wins: 12, currentStreak: 0, bestStreak: 3, revolutions: 3 },
      doudizhu: { games: 18, landlordGames: 7, landlordWins: 3, farmerGames: 11, farmerWins: 7, bombsUsed: 9, rating: 1320 },
      yacht: { games: 31, wins: 18, bestScore: 289, totalScore: 6913, yachtCount: 5 },
    },
  },
  {
    id: 'u-7',
    nickname: '파스텔구름',
    avatar: 'penguin',
    stats: {
      daifugo: { games: 20, wins: 6, currentStreak: 0, bestStreak: 2, revolutions: 1 },
      doudizhu: { games: 14, landlordGames: 5, landlordWins: 2, farmerGames: 9, farmerWins: 5, bombsUsed: 6, rating: 1245 },
      yacht: { games: 12, wins: 5, bestScore: 233, totalScore: 2292, yachtCount: 1 },
    },
  },
];

export const INITIAL_ONLINE_USERS: OnlineUser[] = [
  { ...INITIAL_LEADERBOARD[0], location: '대부호 #101' },
  { ...INITIAL_LEADERBOARD[1], location: '투지주 #102' },
  { ...INITIAL_LEADERBOARD[2], location: '요트 #103' },
  { ...INITIAL_LEADERBOARD[3], location: '로비' },
  { ...INITIAL_LEADERBOARD[4], location: '투지주 #102' },
  { ...INITIAL_LEADERBOARD[5], location: '대부호 #101' },
  { ...INITIAL_LEADERBOARD[6], location: '로비' },
];

export const INITIAL_ROOMS: GameRoom[] = [
  {
    id: 'room-101',
    code: '101',
    title: '초보 환영! 대부호 가볍게 4인전',
    game: 'daifugo',
    maxPlayers: 4,
    status: 'waiting',
    allowSpectators: true,
    seats: [
      { id: 'u-1', nickname: '하늘다람쥐', avatar: 'fox', isBot: true, isHost: true, isReady: true },
      { id: 'u-6', nickname: '별빛초코', avatar: 'cat', isBot: true, isHost: false, isReady: true },
      { id: 'bot-a1', nickname: '구름빵(봇)', avatar: 'rabbit', isBot: true, isHost: false, isReady: true },
    ],
    spectators: [],
  },
  {
    id: 'room-102',
    code: '102',
    title: '투지주 폭탄 대전 (관전 환영)',
    game: 'doudizhu',
    maxPlayers: 3,
    status: 'playing',
    allowSpectators: true,
    seats: [
      { id: 'u-2', nickname: '소다팝', avatar: 'penguin', isBot: true, isHost: true, isReady: true },
      { id: 'u-5', nickname: '레몬에이드', avatar: 'dog', isBot: true, isHost: false, isReady: true },
      { id: 'bot-b1', nickname: '별조각(봇)', avatar: 'fox', isBot: true, isHost: false, isReady: true },
    ],
    spectators: [{ id: 'u-7', nickname: '파스텔구름', avatar: 'penguin' }],
  },
  {
    id: 'room-103',
    code: '103',
    title: '요트 300점 도전방',
    game: 'yacht',
    maxPlayers: 3,
    status: 'waiting',
    allowSpectators: true,
    seats: [
      { id: 'u-3', nickname: '구름쿠키', avatar: 'rabbit', isBot: true, isHost: true, isReady: true },
    ],
    spectators: [],
  },
  {
    id: 'room-104',
    code: '104',
    title: '투지주 1:2 친선전 한 분만',
    game: 'doudizhu',
    maxPlayers: 3,
    status: 'waiting',
    allowSpectators: true,
    seats: [
      { id: 'bot-c1', nickname: '코코아(봇)', avatar: 'bear', isBot: true, isHost: true, isReady: true },
      { id: 'bot-c2', nickname: '망고링(봇)', avatar: 'dog', isBot: true, isHost: false, isReady: true },
    ],
    spectators: [],
  },
  {
    id: 'room-105',
    code: '105',
    title: '대부호 혁명 즐겜방 (관전 가능)',
    game: 'daifugo',
    maxPlayers: 4,
    status: 'playing',
    allowSpectators: true,
    seats: [
      { id: 'u-4', nickname: '버터와플', avatar: 'bear', isBot: true, isHost: true, isReady: true },
      { id: 'bot-d1', nickname: '소다맛(봇)', avatar: 'penguin', isBot: true, isHost: false, isReady: true },
      { id: 'bot-d2', nickname: '별사탕(봇)', avatar: 'cat', isBot: true, isHost: false, isReady: true },
      { id: 'bot-d3', nickname: '달빛(봇)', avatar: 'rabbit', isBot: true, isHost: false, isReady: true },
    ],
    spectators: [],
  },
  {
    id: 'room-106',
    code: '106',
    title: '우리끼리 비밀방 (비번 1234)',
    game: 'yacht',
    maxPlayers: 4,
    status: 'waiting',
    password: '1234',
    allowSpectators: true,
    seats: [
      { id: 'bot-e1', nickname: '민트티(봇)', avatar: 'penguin', isBot: true, isHost: true, isReady: true },
    ],
    spectators: [],
  },
];

export const INITIAL_CHAT: ChatMessage[] = [
  {
    id: 'm-1',
    channel: 'lobby',
    senderId: 'system',
    senderName: '안내',
    text: 'JOGAK 라운지에 오신 걸 환영해요. 방에 바로 입장하거나 봇과 연습해 보세요.',
    timestamp: '13:40',
    isSystem: true,
  },
  {
    id: 'm-2',
    channel: 'lobby',
    senderId: 'u-1',
    senderName: '하늘다람쥐',
    senderAvatar: 'fox',
    text: '방금 대부호에서 3 네 장으로 혁명 성공했어요! ⚡',
    timestamp: '13:42',
  },
  {
    id: 'm-3',
    channel: 'lobby',
    senderId: 'u-3',
    senderName: '구름쿠키',
    senderAvatar: 'rabbit',
    text: '요트 300점 넘겼다 🎲 #103 방 놀러오세요',
    timestamp: '13:44',
  },
  {
    id: 'm-4',
    channel: 'lobby',
    senderId: 'u-4',
    senderName: '버터와플',
    senderAvatar: 'bear',
    text: '투지주 #102 지금 4배수 폭탄전 중! 관전 꿀잼 💣',
    timestamp: '13:45',
  },
];

export const INITIAL_HISTORY: MatchRecord[] = [
  {
    id: 'h-1',
    game: 'daifugo',
    result: 'win',
    summary: '대부호 (1위 / 4인)',
    detail: '혁명 1회 · 1연승 달성',
    playedAt: '오늘 13:18',
  },
  {
    id: 'h-2',
    game: 'doudizhu',
    result: 'win',
    summary: '소작농 팀 승리',
    detail: '배수 ×4 · 폭탄 1회 · +35점',
    playedAt: '오늘 12:52',
  },
  {
    id: 'h-3',
    game: 'yacht',
    result: 'lose',
    summary: '214점 (2위 / 2인)',
    detail: '상단 보너스 달성',
    playedAt: '어제 22:10',
  },
];

export const LOBBY_REPLIES = [
  '저도 다음 판 같이 끼워주세요!',
  '오 오늘 패 잘 붙는데요?',
  '대부호 #101 자리 남았나요?',
  '요트 풀하우스만 뜨면 되는데 ㅎㅎ',
  '투지주 로켓 터질 때 짜릿하죠!',
  '안녕하세요! 즐겜해요~',
];

export const ROOM_REPLIES = [
  '잘 부탁드려요!',
  '오 좋은 수인데요?',
  '이번 판은 제가 가져갑니다 ㅎㅎ',
  '앗 패가 애매하네요...',
  '나이스 플레이!',
  '긴장되네요 ㅋㅋ',
];

export const QUICK_EMOJIS = ['😆', '😊', '😎', '🔥', '👏', '💣', '👑', '🎲'];

export function nowTimeLabel(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
