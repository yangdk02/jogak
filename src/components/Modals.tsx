import { OverflowText } from './OverflowText';
import { FormEvent, ReactNode, useId, useState } from 'react';
import { AVATAR_LIST } from '../data/seed';
import { AvatarItemId, AvatarStyle, AvatarWallet, sanitizeAvatarStyle } from '../types/avatar';
import {
  AvatarId,
  BotSpeed,
  CardSortMode,
  DesktopTheme,
  GAME_META,
  GAME_TYPES,
  GameRoom,
  GameType,
  MatchRecord,
  PlayerStats,
  UserProfile,
  UserSettings,
} from '../types/game';
import {
  CANCEL_REASONS,
  describeMatchProgress,
  DOUDIZHU_ROUND_LIMITS,
  DoudizhuRoundLimit,
  isSoloOrBotOnlyMatch,
  MatchDoc,
  MAX_WEEKLY_CANCEL_PROPOSALS,
} from '../types/match';
import { sound } from '../utils/sound';
import { MonaEmoji, PixelAvatar, PixelIcon } from './PixelArt';
import { BotSpeedSelect } from './BotSpeedSelect';
import { AvatarScene } from './AvatarScene';
import { AvatarWardrobe } from './AvatarWardrobe';
import { GameName, GameNamedText } from './GameName';

export function PixelModal({
  title,
  game,
  onClose,
  children,
  footer,
  widthClass = 'max-w-md',
}: {
  title: string;
  game?: GameType;
  onClose?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  widthClass?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#102942]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={`px-window w-full ${widthClass} max-h-[88vh] flex flex-col`}>
        <header className="px-titlebar flex items-center justify-between px-3 py-2">
          <h2 className="font-pixel-display text-lg text-[#163656]">{game ? <GameNamedText game={game} text={title} /> : title}</h2>
          {onClose && <button
            type="button"
            onClick={() => {
              sound.play('click');
              onClose();
            }}
            aria-label="닫기"
            className="px-win-ctrl text-xs"
          >
            ×
          </button>}
        </header>
        <div className="p-4 overflow-y-auto px-scroll bg-[#F4FAFF]">{children}</div>
        {footer && <footer className="shrink-0 border-t-2 border-[#B9D7F2] bg-[#E9F4FE] px-4 py-2.5">{footer}</footer>}
      </div>
    </div>
  );
}

export function DoudizhuRoundsModal({ onClose, onStart }: {
  onClose: () => void;
  onStart: (rounds: DoudizhuRoundLimit) => void;
}) {
  const [rounds, setRounds] = useState<DoudizhuRoundLimit>(3);
  return (
    <PixelModal title={`${GAME_META.doudizhu.name} 판 수 선택`} onClose={onClose} widthClass="max-w-sm">
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onStart(rounds); }}>
        <fieldset>
          <legend className="mb-2 text-xs font-bold">이번 경기 판 수</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {DOUDIZHU_ROUND_LIMITS.map((limit) => (
              <label key={limit} className="cursor-pointer">
                <input className="peer sr-only" type="radio" name="doudizhu-rounds"
                  checked={rounds === limit} onChange={() => setRounds(limit)} />
                <span className="px-btn grid h-9 place-items-center text-xs font-bold peer-checked:bg-[#3379B7] peer-checked:text-white peer-focus-visible:outline-2">
                  {limit}판
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" className="px-btn h-9 px-3 text-xs" onClick={onClose}>취소</button>
          <button type="submit" className="px-btn-gold h-9 px-3 text-xs">게임 시작</button>
        </div>
      </form>
    </PixelModal>
  );
}

/* 1. Create Room Modal */
export function CreateRoomModal({
  initialGame = 'daifugo',
  lockGame = false,
  defaultNickname,
  onClose,
  onCreate,
}: {
  initialGame?: GameType;
  lockGame?: boolean;
  defaultNickname: string;
  onClose: () => void;
  onCreate: (opts: {
    game: GameType;
    title: string;
    maxPlayers: number;
    password: string;
    allowSpectators: boolean;
    fillBots: boolean;
    botSpeed: BotSpeed;
    yutTeam?: boolean;
    startingDice?: 4 | 5;
    useActionCards?: boolean;
  }) => void;
}) {
  const [game, setGame] = useState<GameType>(initialGame);
  const [title, setTitle] = useState(`${defaultNickname}의 ${GAME_META[initialGame].name} 방`);
  const [maxPlayers, setMaxPlayers] = useState<number>(GAME_META[initialGame].defaultPlayers);
  const [password, setPassword] = useState('');
  const [allowSpectators, setAllowSpectators] = useState(true);
  const [fillBots, setFillBots] = useState(false);
  const [botSpeed, setBotSpeed] = useState<BotSpeed>('normal');
  const [yutTeam, setYutTeam] = useState(false);
  const [startingDice, setStartingDice] = useState<4 | 5>(4);
  const [useActionCards, setUseActionCards] = useState(true);

  const handleGameChange = (next: GameType) => {
    sound.play('click');
    setGame(next);
    setYutTeam(false);
    setStartingDice(4);
    setUseActionCards(true);
    setMaxPlayers(GAME_META[next].defaultPlayers);
    setTitle(`${defaultNickname}의 ${GAME_META[next].name} 방`);
  };

  const meta = GAME_META[game];
  const playerOptions = Array.from(
    { length: meta.maxPlayers - meta.minPlayers + 1 },
    (_, i) => meta.minPlayers + i
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim() || `${defaultNickname}의 ${meta.name} 방`;
    onCreate({
      game,
      title: clean,
      maxPlayers,
      password: password.trim(),
      allowSpectators,
      fillBots,
      botSpeed,
      ...(game === 'yut' && yutTeam ? { yutTeam: true } : {}),
      ...(game === 'blindauction' ? { startingDice, useActionCards } : {}),
    });
  };

  return (
    <PixelModal title={lockGame ? `${meta.name} 새 방 만들기` : '새 방 만들기'} game={lockGame ? game : undefined} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {!lockGame && (
          <div>
            <label className="block font-bold text-[#204264] mb-1.5">게임 종목</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {GAME_TYPES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleGameChange(g)}
                  className={`h-10 text-xs font-bold whitespace-nowrap overflow-hidden px-1 flex items-center justify-center ${
                    game === g ? 'px-btn-primary' : 'px-btn'
                  }`}
                >
                  <span
                    className={
                      g === 'blindauction'
                        ? 'inline-block origin-center scale-x-[0.82] tracking-tighter'
                        : undefined
                    }
                  >
                    <GameName game={g} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label htmlFor="room-title" className="block font-bold text-[#204264] mb-1.5">
            방 제목
          </label>
          <input
            id="room-title"
            type="text"
            maxLength={32}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-input w-full h-9 px-2.5 text-xs"
            required
          />
        </div>

        {game === 'yut' && (
          <div>
            <label htmlFor="room-yut-mode" className="mb-1.5 block font-bold text-[#204264]">경기 방식</label>
            <select id="room-yut-mode" className="px-input px-select h-9 w-full" value={yutTeam ? 'team' : 'solo'}
              onChange={(e) => { setYutTeam(e.target.value === 'team'); if (e.target.value === 'team') setMaxPlayers(4); }}>
              <option value="solo">개인전</option>
              <option value="team">2:2 팀전</option>
            </select>
          </div>
        )}
        {game === 'blindauction' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="room-blind-dice" className="mb-1.5 block font-bold text-[#204264]">시작 주사위</label>
              <select
                id="room-blind-dice"
                className="px-input px-select h-9 w-full"
                value={startingDice}
                onChange={(e) => setStartingDice(e.target.value === '5' ? 5 : 4)}
              >
                <option value={4}>4개 (빠른 진행)</option>
                <option value={5}>5개 (정석)</option>
              </select>
            </div>
            <div>
              <label htmlFor="room-blind-tools" className="mb-1.5 block font-bold text-[#204264]">감정 도구</label>
              <select
                id="room-blind-tools"
                className="px-input px-select h-9 w-full"
                value={useActionCards ? 'on' : 'off'}
                onChange={(e) => setUseActionCards(e.target.value === 'on')}
              >
                <option value="on">사용 (2장 지급)</option>
                <option value="off">미사용</option>
              </select>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="room-max" className="block font-bold text-[#204264] mb-1.5">
              최대 인원
            </label>
            <select
              id="room-max"
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Number(e.target.value))}
              className="px-input px-select w-full h-9 text-xs tabular-nums"
              disabled={playerOptions.length === 1 || yutTeam}
            >
              {playerOptions.map((n) => (
                <option key={n} value={n}>
                  {n}명{n === 1 ? ' (솔로)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="room-pw" className="block font-bold text-[#204264] mb-1.5">
              비밀번호 (선택)
            </label>
            <input
              id="room-pw"
              type="text"
              maxLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비우면 공개방"
              className="px-input w-full h-9 px-2.5 text-xs"
            />
          </div>
        </div>

        <BotSpeedSelect value={botSpeed} onChange={setBotSpeed} disabled={maxPlayers === 1} />

        <div className="space-y-2 pt-1">
          <label className="flex items-center gap-2 text-[#1D3E60] cursor-pointer">
            <input
              type="checkbox"
              checked={allowSpectators}
              onChange={(e) => setAllowSpectators(e.target.checked)}
              className="w-4 h-4 accent-[#2F73B5]"
            />
            <span>관전 모드 허용 (친구가 입장해 구경 가능)</span>
          </label>
          <label className="flex items-center gap-2 text-[#1D3E60] cursor-pointer">
            <input
              type="checkbox"
              checked={fillBots}
              onChange={(e) => setFillBots(e.target.checked)}
              className="w-4 h-4 accent-[#2F73B5]"
            />
            <span>빈 자리 봇으로 자동 채우기</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#C4DEF6]">
          <button type="button" onClick={onClose} className="px-btn h-9 px-4 font-bold">
            취소
          </button>
          <button type="submit" className="px-btn-gold h-9 px-5">
            방 만들기
          </button>
        </div>
      </form>
    </PixelModal>
  );
}

/* 2. Password Modal */
export function PasswordModal({
  room,
  onClose,
  onSubmit,
}: {
  room: GameRoom;
  onClose: () => void;
  onSubmit: (pw: string) => boolean | Promise<boolean>;
}) {
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (checking) return;
    setChecking(true);
    try {
      const ok = await onSubmit(pw);
      if (!ok) {
        setError('비밀번호가 일치하지 않습니다.');
        sound.play('pass');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <PixelModal title="비밀번호 입력" onClose={() => { if (!checking) onClose(); }} widthClass="max-w-sm">
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <p className="text-[#264B70]">
          <strong>#{room.code} {room.title}</strong>은 비공개 방입니다.
        </p>
        <input
          type="password"
          value={pw}
          disabled={checking}
          onChange={(e) => {
            setPw(e.target.value);
            setError('');
          }}
          placeholder="비밀번호"
          autoFocus
          className="px-input w-full h-9 px-2.5 text-xs"
        />
        {error && <p className="text-[#B91C1C] font-bold">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" disabled={checking} onClick={onClose} className="px-btn h-9 px-4">
            취소
          </button>
          <button type="submit" disabled={checking} className="px-btn-primary h-9 px-4 font-bold">
            {checking ? '확인 중...' : '입장하기'}
          </button>
        </div>
      </form>
    </PixelModal>
  );
}

/* 3. Profile & Stats Modal */
function pct(w: number, g: number): string {
  if (g === 0) return '0%';
  return `${Math.round((w / g) * 100)}%`;
}

function StatsSummaryGrid({ stats }: { stats: PlayerStats }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs tabular-nums">
      <div className="px-panel p-3 space-y-1">
        <p className="font-bold text-[#173758] border-b border-[#D1E5F8] pb-1 inline-flex items-center gap-1.5 w-full">
          <MonaEmoji symbol="🃏" className="text-[12px]" />
          대부호
        </p>
        <p>대부호: <strong>{stats.daifugo.wins}회</strong> / {stats.daifugo.games}판</p>
        <p>최대 연속 유지: <strong>{stats.daifugo.bestStreak}연승</strong></p>
        <p>혁명 성공: <strong>{stats.daifugo.revolutions}회</strong></p>
      </div>
      <div className="px-panel p-3 space-y-1">
        <p className="font-bold text-[#173758] border-b border-[#D1E5F8] pb-1 inline-flex items-center gap-1.5 w-full">
          <MonaEmoji symbol="⚔️" className="text-[12px]" />
          {GAME_META.doudizhu.name}
        </p>
        <p>실력 점수 <strong>{stats.doudizhu.rating}</strong></p>
        <p>지주 승률: <strong>{pct(stats.doudizhu.landlordWins, stats.doudizhu.landlordGames)}</strong></p>
        <p>소작농 승률: <strong>{pct(stats.doudizhu.farmerWins, stats.doudizhu.farmerGames)}</strong></p>
        <p>폭탄 사용: <strong>{stats.doudizhu.bombsUsed}회</strong></p>
      </div>
      <div className="px-panel p-3 space-y-1">
        <p className="font-bold text-[#173758] border-b border-[#D1E5F8] pb-1 inline-flex items-center gap-1.5 w-full">
          <MonaEmoji symbol="🎲" className="text-[12px]" />
          요트
        </p>
        <p>역대 최고점: <strong>{stats.yacht.bestScore}점</strong></p>
        <p>평균: <strong>{stats.yacht.games > 0 ? Math.round(stats.yacht.totalScore / stats.yacht.games) : 0}점</strong></p>
        <p>요트 달성: <strong>{stats.yacht.yachtCount}회</strong></p>
      </div>
      <div className="px-panel p-3 space-y-1">
        <p className="font-bold text-[#173758] border-b border-[#D1E5F8] pb-1 inline-flex items-center gap-1.5 w-full">
          <MonaEmoji symbol="🎴" className="text-[12px]" />
          원카드
        </p>
        <p>승리: <strong>{stats.onecard?.wins ?? 0}회</strong> / {stats.onecard?.games ?? 0}판</p>
        <p>원카드 선언: <strong>{stats.onecard?.oneCardCalls ?? 0}회</strong></p>
        <p>파산: <strong>{stats.onecard?.bankrupted ?? 0}회</strong></p>
      </div>
      <div className="px-panel p-3 space-y-1">
        <p className="font-bold text-[#173758] border-b border-[#D1E5F8] pb-1">에그 붐</p>
        <p>승리 <strong>{stats.eggboom?.wins ?? 0}회</strong> / {stats.eggboom?.games ?? 0}경기</p>
      </div>
      <div className="px-panel p-3 space-y-1">
        <p className="font-bold text-[#173758] border-b border-[#D1E5F8] pb-1 inline-flex items-center gap-1.5 w-full">
          <MonaEmoji symbol="🎲" className="text-[12px]" />
          블라인드 옥션
        </p>
        <p>우승: <strong>{stats.blindauction?.wins ?? 0}회</strong> / {stats.blindauction?.games ?? 0}판</p>
        <p>감정 적발: <strong>{stats.blindauction?.successfulCalls ?? 0}회</strong></p>
        <p>블러프 방어: <strong>{stats.blindauction?.bluffSurvivals ?? 0}회</strong></p>
      </div>
    </div>
  );
}

export function ProfileModal({
  profile,
  history,
  accountEmail,
  avatarWallet,
  isAdmin = false,
  firstProfile = false,
  onSave,
  onPurchaseAvatarItem,
  onResetStats,
  onSignOut,
  onClose,
}: {
  profile: UserProfile;
  history: MatchRecord[];
  accountEmail?: string | null;
  avatarWallet: AvatarWallet;
  isAdmin?: boolean;
  firstProfile?: boolean;
  onSave: (nickname: string, avatar: AvatarId, bio: string, avatarStyle: AvatarStyle) => Promise<boolean>;
  onPurchaseAvatarItem: (item: AvatarItemId) => Promise<void>;
  onResetStats: () => void;
  onSignOut?: () => void;
  onClose: () => void;
}) {
  const formId = useId();
  const [nickname, setNickname] = useState(firstProfile ? '' : profile.nickname);
  const [avatar, setAvatar] = useState<AvatarId>(profile.avatar);
  const [bio, setBio] = useState(profile.bio);
  const [avatarStyle, setAvatarStyle] = useState(() => sanitizeAvatarStyle(profile.avatarStyle));
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (savingProfile || (firstProfile && !nickname.trim())) return;
    const clean = nickname.trim().slice(0, 12) || profile.nickname;
    setSavingProfile(true);
    try {
      if (await onSave(clean, avatar, bio.trim().slice(0, 60), avatarStyle)) onClose();
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <PixelModal
      title={firstProfile ? '프로필 설정' : '내 프로필 및 전적'}
      onClose={firstProfile ? undefined : () => { if (!savingProfile) onClose(); }}
      widthClass="max-w-2xl"
      footer={(
        <div className="flex justify-end">
          <button type="submit" form={formId} disabled={savingProfile || (firstProfile && !nickname.trim())} className="px-btn-primary h-9 px-4 text-xs font-bold">
            {savingProfile ? '저장 중…' : '프로필 저장'}
          </button>
        </div>
      )}
    >
      <div className="space-y-4 text-xs">
        {accountEmail && onSignOut && (
          <div className="px-panel px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <OverflowText as="p" className="font-bold text-[#153452]">{accountEmail}</OverflowText>
              {isAdmin && (
                <span className="px-1.5 py-0.5 text-xs font-bold bg-[#FEF3C7] text-[#92400E] border border-[#D97706] whitespace-nowrap shrink-0">
                  관리자
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={savingProfile}
              onClick={() => {
                sound.play('click');
                onSignOut();
              }}
              className="px-btn h-8 px-3 text-xs font-bold whitespace-nowrap shrink-0"
            >
              로그아웃
            </button>
          </div>
        )}
        <form id={formId} onSubmit={handleSave}>
          <fieldset disabled={savingProfile} className="px-panel-soft min-w-0 p-3.5 space-y-3">
            <div className="flex flex-wrap items-start gap-3">
              <PixelAvatar avatar={avatar} className="w-16 h-16" />
              <div className="flex-1 min-w-[200px] space-y-2">
                <div>
                  <label htmlFor="prof-nick" className="block font-bold text-[#1D3E60] mb-1">
                    닉네임
                  </label>
                  <input
                    id="prof-nick"
                    type="text"
                    maxLength={12}
                    required={firstProfile}
                    autoFocus={firstProfile}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="px-input w-full h-9 px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="prof-bio" className="block font-bold text-[#1D3E60] mb-1">
                    한 줄 소개
                  </label>
                  <input
                    id="prof-bio"
                    type="text"
                    maxLength={60}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="px-input w-full h-9 px-2.5 text-xs"
                  />
                </div>
              </div>
            </div>

            <div>
              <p className="font-bold text-[#1D3E60] mb-1.5">프로필 아이콘</p>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      sound.play('click');
                      setAvatar(item.id);
                    }}
                    aria-label={item.label}
                    aria-pressed={avatar === item.id}
                    className={`p-1 flex items-center justify-center border-2 ${
                      avatar === item.id
                        ? 'border-[#1D4ED8] bg-[#DBEAFE]'
                        : 'border-[#9BC0E2] bg-white hover:bg-[#EFF7FF]'
                    }`}
                  >
                    <PixelAvatar avatar={item.id} className="w-9 h-9" />
                  </button>
                ))}
              </div>
            </div>

            {!firstProfile && <AvatarWardrobe
              avatar={avatar}
              style={avatarStyle}
              wallet={avatarWallet}
              isAdmin={isAdmin}
              onChange={setAvatarStyle}
              onPurchase={onPurchaseAvatarItem}
            />}
          </fieldset>
        </form>

        {!firstProfile && <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-bold text-sm text-[#173758]">종목별 기록</h3>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="text-[12px] text-[#8B3A3A] hover:underline bg-transparent border-0 p-0"
              >
                전적 초기화
              </button>
            ) : (
              <div className="flex items-center gap-2 text-[12px]">
                <span className="text-[#991B1B] font-bold">초기화할까요?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetStats();
                    setConfirmReset(false);
                  }}
                  className="px-btn-danger h-7 px-2 text-[12px]"
                >
                  확인
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-btn h-7 px-2 text-[12px]"
                >
                  취소
                </button>
              </div>
            )}
          </div>
          <StatsSummaryGrid stats={profile.stats} />
        </div>}

        {!firstProfile && <div>
          <h3 className="font-bold text-sm text-[#173758] mb-2">최근 경기 기록</h3>
          {history.length === 0 ? (
            <p className="text-[#587B9D] py-4 text-center px-inset">
              아직 기록된 경기가 없습니다.
            </p>
          ) : (
            <div className="px-inset divide-y divide-[#C7E0F6] max-h-40 overflow-y-auto px-scroll">
              {history.slice(0, 10).map((rec) => (
                <div key={rec.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-bold text-[#153452]"><GameName game={rec.game} /></span>
                    <span className="mx-1.5 text-[#7CA2C7]" aria-hidden="true">·</span>
                    <span
                      className={
                        rec.result === 'win'
                          ? 'text-[#1E6B45] font-bold'
                          : rec.result === 'forfeit'
                            ? 'text-[#991B1B] font-bold'
                            : rec.result === 'cancelled'
                              ? 'text-[#64748B]'
                              : 'text-[#4B6E91]'
                      }
                    >
                      {rec.summary}
                    </span>
                    <OverflowText as="p" className="text-[12px] text-[#587B9D]">
                      {rec.game === 'daifugo' ? rec.detail.replace(/^라운드 (\d+)\b/, '$1판')
                        : rec.game === 'doudizhu' ? rec.detail.replace(/ · 레이팅 (?=[+-]?\d+$)/, ' · 실력 점수 ')
                          : rec.detail}
                    </OverflowText>
                  </div>
                  <span className="text-[12px] text-[#587B9D] whitespace-nowrap shrink-0 tabular-nums">
                    {rec.playedAt}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>}
      </div>
    </PixelModal>
  );
}

/* 4. Inspect Other User Modal */
export function UserInspectModal({
  user,
  friendStatus = 'none',
  friendBusy = false,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onDeclineOrRemoveFriend,
  onClose,
}: {
  user: { id?: string; nickname: string; avatar: AvatarId; avatarStyle?: AvatarStyle; stats: PlayerStats; isMe?: boolean };
  friendStatus?: 'none' | 'incoming' | 'outgoing' | 'accepted';
  friendBusy?: boolean;
  onSendFriendRequest?: () => void;
  onAcceptFriendRequest?: () => void;
  onDeclineOrRemoveFriend?: () => void;
  onClose: () => void;
}) {
  const canManageFriend = Boolean(!user.isMe && user.id);
  return (
    <PixelModal title={`${user.nickname} 전적`} onClose={onClose} widthClass="max-w-lg">
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <AvatarScene avatar={user.avatar} style={user.avatarStyle} />
          <div className="min-w-0 space-y-1.5">
            <p className="font-pixel-display text-xl text-[#153452]">
              {user.nickname}
              {user.isMe ? ' (나)' : ''}
            </p>
            <p className="text-xs text-[#4C6E91]">조각 플레이어</p>
            {canManageFriend && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {friendStatus === 'none' && onSendFriendRequest && (
                  <button
                    type="button"
                    disabled={friendBusy}
                    onClick={onSendFriendRequest}
                    className="px-btn-primary h-8 px-3 text-xs font-bold whitespace-nowrap"
                  >
                    {friendBusy ? '처리 중...' : '+ 친구 추가'}
                  </button>
                )}
                {friendStatus === 'outgoing' && onDeclineOrRemoveFriend && (
                  <button
                    type="button"
                    disabled={friendBusy}
                    onClick={onDeclineOrRemoveFriend}
                    className="px-btn h-8 px-3 text-xs font-bold whitespace-nowrap"
                  >
                    {friendBusy ? '처리 중...' : '요청 취소'}
                  </button>
                )}
                {friendStatus === 'incoming' && (
                  <>
                    {onAcceptFriendRequest && (
                      <button
                        type="button"
                        disabled={friendBusy}
                        onClick={onAcceptFriendRequest}
                        className="px-btn-primary h-8 px-3 text-xs font-bold whitespace-nowrap"
                      >
                        친구 수락
                      </button>
                    )}
                    {onDeclineOrRemoveFriend && (
                      <button
                        type="button"
                        disabled={friendBusy}
                        onClick={onDeclineOrRemoveFriend}
                        className="px-btn h-8 px-3 text-xs font-bold whitespace-nowrap"
                      >
                        거절
                      </button>
                    )}
                  </>
                )}
                {friendStatus === 'accepted' && onDeclineOrRemoveFriend && (
                  <button
                    type="button"
                    disabled={friendBusy}
                    onClick={onDeclineOrRemoveFriend}
                    className="px-btn h-8 px-3 text-xs font-bold whitespace-nowrap"
                  >
                    {friendBusy ? '처리 중...' : '친구 삭제'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        <StatsSummaryGrid stats={user.stats} />
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-btn h-9 px-4 text-xs font-bold">
            닫기
          </button>
        </div>
      </div>
    </PixelModal>
  );
}

/* 5. Settings Modal */
export function SettingsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: UserSettings;
  onChange: (next: UserSettings) => void;
  onClose: () => void;
}) {
  const update = <K extends keyof UserSettings>(key: K, val: UserSettings[K]) => {
    const next = { ...settings, [key]: val };
    onChange(next);
    sound.configure(next.sfxEnabled, next.sfxVolume);
    if (key === 'sfxEnabled' && val) sound.play('click');
  };

  return (
    <PixelModal title="환경 설정" onClose={onClose}>
      <div className="space-y-4 text-xs text-[#1B3C5D]">
        <div className="px-panel p-3 space-y-3">
          <p className="font-bold text-sm inline-flex items-center gap-1.5">
            <MonaEmoji symbol="🔊" className="text-[12px]" />
            사운드
          </p>
          <label className="flex items-center justify-between cursor-pointer">
            <span>효과음 사용</span>
            <input
              type="checkbox"
              checked={settings.sfxEnabled}
              onChange={(e) => update('sfxEnabled', e.target.checked)}
              className="w-4 h-4 accent-[#2F73B5]"
            />
          </label>
          <div className="flex items-center gap-3">
            <span className="whitespace-nowrap">음량</span>
            <input
              type="range"
              min={0}
              max={100}
              value={settings.sfxVolume}
              disabled={!settings.sfxEnabled}
              onChange={(e) => update('sfxVolume', Number(e.target.value))}
              aria-label="효과음 음량"
              className="flex-1 accent-[#2F73B5]"
            />
            <span className="w-9 text-right tabular-nums">{settings.sfxVolume}%</span>
          </div>
        </div>

        <div className="px-panel p-3 space-y-3">
          <p className="font-bold text-sm inline-flex items-center gap-1.5">
            <MonaEmoji symbol="🃏" className="text-[12px]" />
            카드 게임 편의 기능
          </p>
          <label className="flex items-center justify-between cursor-pointer">
            <span>낼 수 있는 패 하이라이트</span>
            <input
              type="checkbox"
              checked={settings.highlightPlayable}
              onChange={(e) => update('highlightPlayable', e.target.checked)}
              className="w-4 h-4 accent-[#2F73B5]"
            />
          </label>
          <div>
            <p className="mb-1.5">기본 손패 정렬</p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'rank', label: '숫자순' },
                  { id: 'count', label: '장수순 (묶음)' },
                ] as { id: CardSortMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update('defaultSort', opt.id)}
                  className={`h-9 text-xs font-bold ${
                    settings.defaultSort === opt.id ? 'px-btn-primary' : 'px-btn'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-panel p-3 space-y-2">
          <p className="font-bold text-sm inline-flex items-center gap-1.5">
            <MonaEmoji symbol="🎨" className="text-[12px]" />
            바탕화면 및 테이블 테마
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'sky', label: '하늘 구름', emoji: '☁️' },
                { id: 'teal', label: '클래식 틸', emoji: '🌿' },
                { id: 'lavender', label: '라벤더', emoji: '🔮' },
              ] as { id: DesktopTheme; label: string; emoji: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => update('theme', opt.id)}
                className={`h-9 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  settings.theme === opt.id ? 'px-btn-primary' : 'px-btn'
                }`}
              >
                <MonaEmoji symbol={opt.emoji} className="text-[12px]" />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="px-btn-primary h-9 px-5 font-bold">
            완료
          </button>
        </div>
      </div>
    </PixelModal>
  );
}

/* 6. Game Rules Modal */
export function RulesModal({ game, onClose }: { game: GameType; onClose: () => void }) {
  const meta = GAME_META[game];
  return (
    <PixelModal title={`${meta.name} 규칙 안내`} game={game} onClose={onClose}>
      <div className="space-y-3 text-xs text-[#1D3E60]">
        <div className="flex items-center gap-2 text-[#4B6E91]">
          <PixelIcon name={game === 'yacht' || game === 'blindauction' ? 'dice' : game === 'doudizhu' ? 'swords' : game === 'onecard' ? 'onecard' : 'cards'} className="w-4 h-4" />
          <span>{meta.genre} · {meta.playersLabel}</span>
        </div>
        <ol className="space-y-2.5 list-decimal pl-5 leading-relaxed">
          {meta.rules.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ol>
        <div className="flex justify-end pt-2">
          <button type="button" onClick={onClose} className="px-btn-primary h-9 px-4 font-bold">
            확인
          </button>
        </div>
      </div>
    </PixelModal>
  );
}

/* 7. Game Exit / Cancel Proposal / Forfeit Modal */
function getForfeitPenaltyText(match: MatchDoc): string {
  if (match.game === 'daifugo') {
    return '즉시 최하위(패배)로 기록되며 연속 대부호 기록이 초기화됩니다.';
  }
  if (match.game === 'doudizhu') {
    return '즉시 패배로 기록되며 현재 배수에 따라 실력 점수가 줄어듭니다.';
  }
  if (match.game === 'onecard' || match.game === 'eggboom' || match.game === 'blindauction') {
    return '즉시 패배로 기록됩니다.';
  }
  if (match.seats.length === 1) {
    return '솔로 경기가 패배로 기록되며 현재 점수는 최고점에 반영되지 않습니다.';
  }
  return '즉시 패배로 기록되며 현재 점수는 최고점에 반영되지 않습니다.';
}

export function LeaveGameModal({ busy, onClose, onLeave }: { busy: boolean; onClose: () => void; onLeave: () => void }) {
  return (
    <PixelModal title="로비로 나갈까요?" onClose={onClose} widthClass="max-w-sm">
      <p className="text-sm text-[#204264]">로비에서 이 게임을 이어할 수 있습니다.</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={onClose} className="px-btn h-9 px-3 text-xs font-bold">
          계속 플레이
        </button>
        <button type="button" disabled={busy} onClick={onLeave} className="px-btn-gold h-9 px-4 text-xs">
          {busy ? '저장 중…' : '로비로 나가기'}
        </button>
      </div>
    </PixelModal>
  );
}

export function GameExitModal({
  match,
  currentUid,
  busy,
  canManageMatch,
  onContinue,
  cancelProposalsLeft,
  onProposeCancel,
  onWithdrawCancel,
  onVoteCancel,
  onForfeit,
}: {
  match: MatchDoc;
  currentUid: string;
  busy: boolean;
  canManageMatch: boolean;
  onContinue: () => void;
  cancelProposalsLeft: number;
  onProposeCancel: (reason: string) => void;
  onWithdrawCancel: () => void;
  onVoteCancel?: (decision: 'accept' | 'reject') => void;
  onForfeit: () => void;
}) {
  const [selectedReason, setSelectedReason] = useState(CANCEL_REASONS[0]);
  const [confirmForfeit, setConfirmForfeit] = useState(false);

  const meta = GAME_META[match.game];
  const isSolo = match.seats.length <= 1;
  const isSoloOrBotOnly = isSoloOrBotOnlyMatch(match);
  const humanSeats = match.seats.filter((s) => !s.isBot);
  const proposal = match.cancelProposal;
  const isPending = proposal?.status === 'pending';
  const isRejected = proposal?.status === 'rejected';
  const isProposer = Boolean(proposal && proposal.proposedBy === currentUid);
  const myVote = proposal ? (proposal.votes[currentUid] ?? 'pending') : 'pending';
  const proposerName = proposal
    ? (match.seats.find((s) => s.id === proposal.proposedBy)?.nickname ?? '참가자')
    : '참가자';
  const canProposeAgain = cancelProposalsLeft > 0 && !isPending;
  const actionsDisabled = busy || !canManageMatch;

  return (
    <PixelModal title="진행 중인 게임 종료" onClose={onContinue} widthClass="max-w-lg">
      <div className="space-y-4 text-xs text-[#1B3C5D]">
        <div className="px-panel-soft p-3 space-y-1">
          <p className="font-bold text-sm text-[#153452]">
            #{match.roomCode} {match.roomTitle}
          </p>
          <p className="text-[#456B91] tabular-nums">
            {meta.name} · {describeMatchProgress(match)} · {match.seats.length}인 경기
          </p>
          {!canManageMatch && (
            <p className="font-bold">이 창에서 게임을 이어받으면 취소하거나 기권할 수 있습니다.</p>
          )}
        </div>

        {/* Option 1: Mutual Cancel Proposal */}
        <div className="px-panel p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-[#153452] inline-flex items-center gap-1.5">
              <MonaEmoji symbol="🤝" className="text-[12px]" />
              {isSoloOrBotOnly ? '경기 취소 (무효 처리)' : '취소 제안하기 (무효 처리)'}
            </h3>
            <span className="text-[12px] text-[#1E6B45] font-bold">전적 미반영</span>
          </div>

          {!isSoloOrBotOnly && (
            <div className="group relative w-fit">
              <button
                type="button"
                className="text-xs text-[#385E84] underline decoration-dotted underline-offset-2"
                aria-describedby="cancel-quota-help"
              >
                남은 제안 횟수 {cancelProposalsLeft} / {MAX_WEEKLY_CANCEL_PROPOSALS}
              </button>
              <p
                id="cancel-quota-help"
                role="tooltip"
                className="pointer-events-none invisible absolute left-0 top-full z-10 mt-1 w-64 max-w-[65vw] border-2 border-[#3C658E] bg-[#EDF6FF] px-2 py-1.5 text-xs text-[#204264] group-hover:visible group-focus-within:visible"
              >
                계정당 첫 제안부터 7일 동안 두 번 보낼 수 있습니다. 거절하거나 철회해도 제안 횟수는 돌아오지 않습니다.
              </p>
            </div>
          )}

          {isSoloOrBotOnly ? (
            <>
              <p className="text-[#3C6084] leading-relaxed">
                {isSolo
                  ? '솔로 경기는 상대가 없으므로 승패 기록이나 패널티 없이 바로 취소할 수 있습니다.'
                  : '봇과의 대전은 동의 절차나 패널티 없이 승패 기록을 남기지 않고 바로 취소할 수 있습니다.'}
              </p>
              <button
                type="button"
                disabled={actionsDisabled}
                onClick={() => onProposeCancel(isSolo ? '솔로 경기 취소' : '봇 대전 취소')}
                className="px-btn-primary h-9 px-4 font-bold"
              >
                {busy ? '처리 중...' : '경기 취소하기'}
              </button>
            </>
          ) : isPending && proposal ? (
            <div className="space-y-2.5">
              <p className="text-[#264B70]">
                {isProposer
                  ? '취소 제안을 보냈습니다. 다른 플레이어가 모두 동의하면 경기가 무효 처리됩니다.'
                  : `${proposerName}님이 취소를 제안했습니다. 모든 플레이어가 동의하면 경기가 무효 처리됩니다.`}
              </p>
              <div className="px-inset p-2.5 space-y-1.5">
                {humanSeats.map((seat) => {
                  const vote = proposal.votes[seat.id] ?? 'pending';
                  return (
                    <div key={seat.id} className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#153452]">{seat.nickname}</span>
                      <span
                        className={
                          vote === 'accept'
                            ? 'font-bold text-[#1E6B45]'
                            : vote === 'reject'
                              ? 'font-bold text-[#991B1B]'
                              : 'text-[#5A7D9F]'
                        }
                      >
                        {vote === 'accept' ? '동의' : vote === 'reject' ? '거절' : '응답 대기 중...'}
                      </span>
                    </div>
                  );
                })}
              </div>
              {isProposer ? (
                <button
                  type="button"
                  disabled={actionsDisabled}
                  onClick={onWithdrawCancel}
                  className="px-btn h-8 px-3 font-bold"
                >
                  제안 철회
                </button>
              ) : myVote === 'pending' && onVoteCancel ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={actionsDisabled}
                    onClick={() => onVoteCancel('accept')}
                    className="px-btn-primary h-8 px-3 font-bold"
                  >
                    취소 동의
                  </button>
                  <button
                    type="button"
                    disabled={actionsDisabled}
                    onClick={() => onVoteCancel('reject')}
                    className="px-btn-danger h-8 px-3 font-bold"
                  >
                    거절
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#4C6E91]">다른 참가자의 응답을 기다리고 있습니다.</p>
              )}
            </div>
          ) : (
            <>
              <p className="text-[#3C6084] leading-relaxed">
                다른 플레이어 모두가 동의하면 승패나 점수 변동 없이 경기를 종료합니다.
              </p>
              {isRejected && proposal?.rejectedBy && (
                <p className="text-[#991B1B] font-bold">
                  {proposal.rejectedBy}님이 이전 취소 제안을 거절했습니다.
                </p>
              )}
              {canProposeAgain ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {CANCEL_REASONS.map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => {
                          sound.play('click');
                          setSelectedReason(reason);
                        }}
                        className={`h-7 px-2.5 text-[12px] ${
                          selectedReason === reason ? 'px-btn-primary font-bold' : 'px-btn'
                        }`}
                      >
                        {reason}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={actionsDisabled}
                      onClick={() => onProposeCancel(selectedReason)}
                      className="px-btn-primary h-9 px-4 font-bold"
                    >
                      {busy ? '전송 중...' : '취소 제안 보내기'}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[#587B9D]">
                  이번 7일 동안 사용할 수 있는 취소 제안 횟수를 모두 사용했습니다.
                </p>
              )}
            </>
          )}
        </div>

        {/* Option 2: Forfeit (multiplayer with real opponents only) */}
        {!isSoloOrBotOnly && (
        <div className="px-panel p-3.5 space-y-2.5 border-[#B91C1C]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-[#7F1D1D] inline-flex items-center gap-1.5">
              <MonaEmoji symbol="🏳️" className="text-[12px]" />
              기권하기 (즉시 종료)
            </h3>
            <span className="text-[12px] text-[#991B1B] font-bold">패배 처리</span>
          </div>
          <p className="text-[#4B2323] leading-relaxed">{getForfeitPenaltyText(match)}</p>

          {!confirmForfeit ? (
            <button
              type="button"
              disabled={actionsDisabled}
              onClick={() => {
                sound.play('click');
                setConfirmForfeit(true);
              }}
              className="px-btn-danger h-9 px-4 font-bold"
            >
              기권하기
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#991B1B] font-bold">정말 기권하시겠습니까?</span>
              <button
                type="button"
                disabled={actionsDisabled}
                onClick={onForfeit}
                className="px-btn-danger h-9 px-4 font-bold"
              >
                {busy ? '처리 중...' : '기권 확정'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmForfeit(false)}
                className="px-btn h-9 px-3"
              >
                취소
              </button>
            </div>
          )}
        </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#C4DEF6]">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              sound.play('click');
              onContinue();
            }}
            className="px-btn-gold h-9 px-5"
          >
            계속 플레이
          </button>
        </div>
      </div>
    </PixelModal>
  );
}
