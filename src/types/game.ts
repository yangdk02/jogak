import type { AvatarStyle } from './avatar';

export type GameType = 'daifugo' | 'doudizhu' | 'yacht' | 'onecard' | 'yut' | 'eggboom' | 'blindauction';

export type MainTab = 'lobby' | 'games' | 'ranking';

export type AvatarId = 'cat' | 'dog' | 'rabbit' | 'bear' | 'penguin' | 'fox';

export type DesktopTheme = 'sky' | 'teal' | 'lavender';

export type CardSortMode = 'rank' | 'count';

export type BotSpeed = 'fast' | 'normal' | 'slow';

export interface UserSettings {
  sfxEnabled: boolean;
  sfxVolume: number; // 0 to 100
  highlightPlayable: boolean;
  defaultSort: CardSortMode;
  theme: DesktopTheme;
}

export interface DaifugoStats {
  games: number;
  wins: number; // 대부호 (1등)
  currentStreak: number;
  bestStreak: number;
  revolutions: number;
}

export interface DoudizhuStats {
  games: number;
  landlordGames: number;
  landlordWins: number;
  farmerGames: number;
  farmerWins: number;
  bombsUsed: number;
  rating: number;
}

export interface YachtStats {
  games: number;
  wins: number;
  bestScore: number;
  totalScore: number;
  yachtCount: number;
}

export interface OneCardStats {
  games: number;
  wins: number;
  bankrupted: number;
  oneCardCalls: number;
}

export interface BlindAuctionStats {
  games: number;
  wins: number;
  successfulCalls: number;
  bluffSurvivals: number;
}

export interface PlayerStats {
  daifugo: DaifugoStats;
  doudizhu: DoudizhuStats;
  yacht: YachtStats;
  onecard: OneCardStats;
  yut?: { games: number; wins: number };
  eggboom?: { games: number; wins: number };
  blindauction?: BlindAuctionStats;
}

export interface UserProfile {
  avatarStyle?: AvatarStyle;
  id: string;
  nickname: string;
  avatar: AvatarId;
  bio: string;
  stats: PlayerStats;
}

export interface OnlineUser {
  avatarStyle?: AvatarStyle;
  id: string;
  nickname: string;
  avatar: AvatarId;
  location: string;
  stats: PlayerStats;
}

export interface LeaderboardEntry {
  avatarStyle?: AvatarStyle;
  id: string;
  nickname: string;
  avatar: AvatarId;
  isMe?: boolean;
  stats: PlayerStats;
}

export interface FriendProfile {
  nickname: string;
  avatar: AvatarId;
}

export interface FriendshipItem {
  id: string;
  users: [string, string];
  requesterId: string;
  addresseeId: string;
  status: 'pending' | 'accepted';
  profiles: Record<string, FriendProfile>;
}

export interface MatchRecord {
  id: string;
  game: GameType;
  result: 'win' | 'lose' | 'draw' | 'forfeit' | 'cancelled';
  summary: string;
  detail: string;
  playedAt: string;
}

export interface RoomSeat {
  avatarStyle?: AvatarStyle;
  id: string;
  nickname: string;
  avatar: AvatarId;
  isBot: boolean;
  isHost: boolean;
  isReady: boolean;
  isMe?: boolean;
}

export interface Spectator {
  id: string;
  nickname: string;
  avatar: AvatarId;
  isMe?: boolean;
}

export type RoomStatus = 'waiting' | 'playing';

export interface GameRoom {
  yutTeam?: boolean;
  startingDice?: 4 | 5;
  useActionCards?: boolean;
  botSpeed?: BotSpeed;
  id: string;
  code: string;
  title: string;
  game: GameType;
  maxPlayers: number;
  status: RoomStatus;
  hostId?: string;
  password?: string;
  isPrivate?: boolean;
  passwordHash?: string | null;
  activeMatchId?: string | null;
  participantIds?: string[];
  spectatorIds?: string[];
  allowSpectators: boolean;
  seats: RoomSeat[];
  spectators: Spectator[];
}

export interface ChatMessage {
  id: string;
  channel: string; // 'lobby' or roomId
  senderId: string;
  senderName: string;
  senderAvatar?: AvatarId;
  text: string;
  timestamp: string;
  isSystem?: boolean;
  isMe?: boolean;
}

// Playing cards shared between Daifugo & Dou Dizhu
export type Suit = 'S' | 'H' | 'D' | 'C' | 'J';

export interface Card {
  id: string;
  suit: Suit;
  /** 1=A, 2..10, 11=J, 12=Q, 13=K, 14=Small Joker, 15=Big Joker */
  value: number;
  label: string;
}

export interface DaifugoResultPayload {
  myRank: number; // 1-based
  totalPlayers: number;
  revolutionsByMe: number;
  className: string;
  roundNumber: number;
}

export interface DoudizhuResultPayload {
  myRole: 'landlord' | 'farmer';
  won: boolean;
  bombsByMe: number;
  multiplier: number;
  ratingDelta: number;
}

export interface YachtResultPayload {
  myScore: number;
  won: boolean;
  isDraw: boolean;
  isSolo: boolean;
  yachtHitsByMe: number;
  playerCount: number;
}

export interface OneCardResultPayload {
  won: boolean;
  bankrupted: boolean;
  oneCardCalls: number;
  playerCount: number;
}

export const BOT_DELAY_MS: Record<BotSpeed, number> = {
  fast: 800,
  normal: 1200,
  slow: 1600,
};

export const GAME_META: Record<
  GameType,
  {
    name: string;
    genre: string;
    playersLabel: string;
    minPlayers: number;
    maxPlayers: number;
    defaultPlayers: number;
    shortDesc: string;
    rules: string[];
  }
> = {
  daifugo: {
    name: '대부호',
    genre: '계급 카드 털기',
    playersLabel: '3~6인',
    minPlayers: 3,
    maxPlayers: 6,
    defaultPlayers: 4,
    shortDesc: '차례대로 패를 내며 손패를 먼저 비워 대부호에 오르는 게임',
    rules: [
      '기본 서열은 3 < 4 < ... < K < A < 2 < 조커이며, 조커는 모든 카드와 묶어 낼 수 있습니다.',
      '가운데 패와 같은 장수로 더 높은 숫자를 내거나 차례를 넘깁니다. 모두 넘기면 마지막으로 낸 사람이 새로 냅니다.',
      '같은 숫자 4장을 한 번에 내면 혁명이 발동되어 2가 가장 약하고 3이 가장 강해집니다.',
      '8이 포함된 패를 내면 8끊기로 가운데 패를 치우고 한 번 더 낼 수 있습니다.',
      '매 판 1위는 인원수만큼 점수를 받고, 순위가 내려갈 때마다 1점씩 줄어 꼴찌는 1점을 받습니다.',
      '목표 점수(인원수 × 3점)에 도달한 사람이 나올 때까지 반복합니다. 누적 점수가 같으면 마지막 판 순위로 정합니다.',
    ],
  },
  doudizhu: {
    name: '지주 잡기',
    genre: '1:2 카드 대결',
    playersLabel: '3인 고정',
    minPlayers: 3,
    maxPlayers: 3,
    defaultPlayers: 3,
    shortDesc: '지주 1명과 소작농 2명의 치열한 수 싸움과 폭탄 역전극',
    rules: [
      '각자 17장을 받고 1~3점을 걸어 지주를 정합니다. 지주는 바닥패 세 장을 받고 먼저 냅니다.',
      '싱글, 페어, 트리플, 트리플+1, 풀하우스, 스트레이트, 연페어는 같은 족보로 더 높게 냅니다.',
      '같은 숫자 네 장은 폭탄입니다. 흑백 조커와 색깔 조커를 함께 내면 가장 강한 로켓 폭탄이 됩니다. 폭탄을 내면 판의 배수가 두 배로 올라갑니다.',
      '지주가 먼저 손패를 비우면 지주가 이깁니다. 소작농 중 한 명이라도 먼저 손패를 비우면 소작농 팀이 이깁니다.',
      '3판, 6판, 9판, 12판 중 하나를 고릅니다. 이긴 팀원은 각각 1승을 얻고 마지막에 누적 승수로 순위를 정합니다.',
    ],
  },
  yacht: {
    name: '요트',
    genre: '주사위 조합',
    playersLabel: '1~6인',
    minPlayers: 1,
    maxPlayers: 6,
    defaultPlayers: 2,
    shortDesc: '주사위 5개를 최대 3번 굴려 12칸 점수판을 완성하는 확률 게임',
    rules: [
      '매 턴 주사위 5개를 최대 3번까지 굴릴 수 있으며, 다시 굴릴 주사위를 클릭해 선택할 수 있습니다.',
      '상단 6칸(에이스~식스) 합계가 63점 이상이면 보너스 +35점을 획득합니다.',
      '하단에는 초이스, 포카드, 풀하우스, S/L 스트레이트(15/30점), 요트(5개 동일 50점)가 있습니다.',
      '12라운드를 마쳤을 때 총점이 가장 높은 플레이어가 승리합니다. 혼자서 최고점 도전도 가능합니다.',
    ],
  },
  onecard: {
    name: '원카드',
    genre: '클래식 카드 털기',
    playersLabel: '2~6인',
    minPlayers: 2,
    maxPlayers: 6,
    defaultPlayers: 4,
    shortDesc: '공격과 방어, 원카드 선언으로 가장 먼저 손패를 비우는 국민 카드 게임',
    rules: [
      '54장(조커 2장 포함) 덱으로 각자 7장씩 받고 시작합니다. 손패가 16장 이상이 되면 즉시 파산 탈락합니다.',
      '공격 등급은 2(+2) < 일반 A(+3) < ♠A(+5) < 흑백 조커(+5) < 컬러 조커(+7)이며 상위·동급 공격으로 이어받을 수 있습니다.',
      '컬러 조커는 방어 불가이며, 조커 공격이 끝난 뒤 다음 차례는 문양·숫자 제한 없이 아무 카드나 낼 수 있습니다.',
      '3은 같은 문양의 2·일반 A 공격만 상쇄할 수 있습니다(♠A·조커 방어 불가).',
      '7은 문양 변경, J는 점프, Q는 리버스(2인 시 한 번 더), K는 같은 문양·숫자 한 장 더 내기입니다.',
      '손패가 1장이 되면 원카드! 버튼을 눌러야 하며, 다음 사람이 행동하기 전에 잡히면 벌칙 1장을 받습니다.',
    ],
  },
  eggboom: {
    name: '에그 붐', genre: '2:2 카드 대결', playersLabel: '4인 고정', minPlayers: 4, maxPlayers: 4, defaultPlayers: 4,
    shortDesc: '마주 앉은 짝과 손패를 비우고 A급을 돌파하는 팀전',
    rules: [
      '트럼프 두 덱에서 각자 27장을 받습니다. 마주 보는 사람이 같은 팀입니다.',
      '현재 급수의 하트 두 장은 주패입니다. 조커를 제외한 숫자와 무늬로 쓸 수 있습니다.',
      '같은 족보에서 더 강한 패를 내거나 넘깁니다. 폭탄은 일반 패를 이깁니다.',
      '1등 팀은 짝의 순위에 따라 2등이면 3급, 3등이면 2급, 4등이면 1급 오릅니다.',
      '다음 판에는 지난 순위에 따라 가장 높은 패를 내주고 10 이하 한 장을 돌려받습니다. 주패를 내줄 수 없고 조건에 따라 교환이 면제됩니다.',
      'A급에서 시작한 팀이 1·2등이나 1·3등을 하면 경기에서 이깁니다.',
    ],
  },
  yut: {
    name: '윷놀이', genre: '말판 경주', playersLabel: '2~4인 · 2:2 팀전', minPlayers: 2, maxPlayers: 4, defaultPlayers: 4,
    shortDesc: '지름길을 타고 말을 업거나 잡으며, 말 4개를 먼저 완주시키세요.',
    rules: [
      '도 1칸, 개 2칸, 걸 3칸, 윷 4칸, 모 5칸, 뒷도는 온 길로 1칸 뒤로 갑니다. 낙은 없습니다.',
      '윷·모 또는 상대 말 잡기는 던지기 1회를 추가합니다. 남은 결과는 원하는 순서로 사용할 수 있습니다.',
      '말판에 내 말이 없는 상태에서 첫 결과가 뒷도면 차례가 끝납니다. 잡힌 말은 업힌 말까지 모두 출발 대기로 돌아갑니다.',
      '모서리와 중앙에서 출발할 때만 지름길을 탑니다. 참먹이에 딱 서면 잡힐 수 있고, 한 칸 더 지나야 완주합니다.',
      '개인 또는 팀이 말 4개를 모두 완주하면 승리합니다. 팀전은 번갈아 앉은 2명이 말 4개를 공유합니다.',
    ],
  },
  blindauction: {
    name: '블라인드 옥션',
    genre: '주사위 블러핑 & 심리전',
    playersLabel: '2~5인',
    minPlayers: 2,
    maxPlayers: 5,
    defaultPlayers: 4,
    shortDesc: '가방 속 진품 주사위 개수를 부풀려 호가를 올리고, 의심될 땐 감정을 요청해 위작을 적발하는 심리전 주사위 게임',
    rules: [
      '등급 순서는 도자기 < 고서 < 황금상 < 다이아 < 감정서(조커)이며, 위작은 카운트에서 제외됩니다.',
      '직전 호가보다 수량을 올리거나 같은 수량에서 상위 등급을 부르며, 첫 호가 이후부터 감정 요청(콜)이 가능합니다.',
      '일반 유물 호가는 감정서(조커)를 합산하고 단독 감정서 호가는 감정서만 셉니다. 패배자 가방에 위작이 2개 이상이면 주사위를 2개 잃습니다.',
      '공개 시 3개 이상이 모두 같은 일반 유물이면 1개를 복구합니다. 감정 도구 카드는 라운드당 1회 쓸 수 있으며 최후의 1인이 승리합니다.',
    ],
  },
};

export const GAME_TYPES = (Object.keys(GAME_META) as GameType[])
  .sort((a, b) => GAME_META[a].name.localeCompare(GAME_META[b].name, 'ko'));
