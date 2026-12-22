import { OverflowText } from './OverflowText';
import { useMemo, useState } from 'react';
import { GAME_META, GAME_TYPES, GameRoom, GameType, UserProfile } from '../types/game';
import { sound } from '../utils/sound';
import { GameBanner, GameIcon, PixelIcon } from './PixelArt';
import { GameName, GameNamedText } from './GameName';

export interface ActiveMatchBannerInfo {
  code: string;
  title: string;
  game: GameType;
  progress: string;
}

interface LobbyViewProps {
  focusedGame: GameType | null;
  showGameCatalog: boolean;
  rooms: GameRoom[];
  profile: UserProfile;
  activeMatchBanner?: ActiveMatchBannerInfo | null;
  onResumeActiveMatch?: () => void;
  onOpenActiveMatchExit?: () => void;
  onSelectGame: (game: GameType) => void;
  onOpenGameCatalog: () => void;
  onOpenCreateRoom: (defaultGame?: GameType) => void;
  onQuickPlay: (game: GameType, solo: boolean) => void;
  onJoinRoom: (room: GameRoom, asSpectator: boolean) => void;
  onOpenRules: (game: GameType) => void;
}

type RoomFilter = 'all' | GameType | 'waiting';

function pct(wins: number, games: number): string {
  if (games === 0) return '0%';
  return `${Math.round((wins / games) * 100)}%`;
}

export function LobbyView({
  focusedGame,
  showGameCatalog,
  rooms,
  profile,
  activeMatchBanner = null,
  onResumeActiveMatch,
  onOpenActiveMatchExit,
  onSelectGame,
  onOpenGameCatalog,
  onOpenCreateRoom,
  onQuickPlay,
  onJoinRoom,
  onOpenRules,
}: LobbyViewProps) {
  const [filter, setFilter] = useState<RoomFilter>('all');
  const [query, setQuery] = useState('');
  const isLocked = Boolean(activeMatchBanner);

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rooms.filter((room) => {
      if (focusedGame && room.game !== focusedGame) return false;
      if (filter === 'waiting' && (room.status !== 'waiting' || room.seats.length >= room.maxPlayers)) return false;
      if (!focusedGame && filter !== 'all' && filter !== 'waiting' && room.game !== filter) return false;
      if (!q) return true;
      const host = room.seats.find((s) => s.isHost)?.nickname ?? '';
      return (
        room.title.toLowerCase().includes(q) ||
        room.code.includes(q) ||
        host.toLowerCase().includes(q)
      );
    });
  }, [rooms, focusedGame, filter, query]);

  const countWaiting = (g: GameType) =>
    rooms.filter((r) => r.game === g && r.status === 'waiting').length;

  const focusedMeta = focusedGame ? GAME_META[focusedGame] : null;

  return (
    <div className="flex flex-col gap-4 h-full min-h-0">
      {activeMatchBanner && (
        <section
          aria-label="진행 중인 게임"
          className="border-2 border-[#B45309] bg-[#FEF9E7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-[inset_2px_2px_0_#FFFFFF,inset_-2px_-2px_0_#FDE68A]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <GameIcon game={activeMatchBanner.game} className="w-6 h-6" />
            <div className="min-w-0">
              <OverflowText as="p" className="font-bold text-[#1F1200]">
                진행 중인 게임 · #{activeMatchBanner.code} <GameNamedText game={activeMatchBanner.game} text={activeMatchBanner.title} />
              </OverflowText>
              <p className="text-[#78350F] tabular-nums">
                <GameName game={activeMatchBanner.game} /> · {activeMatchBanner.progress} · 종료 전에는 다른 게임을 시작할 수 없습니다
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenActiveMatchExit && (
              <button
                type="button"
                onClick={onOpenActiveMatchExit}
                className="px-btn h-8 px-3 text-xs font-bold whitespace-nowrap"
              >
                기권 / 취소
              </button>
            )}
            {onResumeActiveMatch && (
              <button
                type="button"
                onClick={onResumeActiveMatch}
                className="px-btn-gold h-8 px-4 text-xs whitespace-nowrap"
              >
                게임 이어하기
              </button>
            )}
          </div>
        </section>
      )}
      {showGameCatalog && (
        <section aria-label="게임 선택" className="px-scroll grid min-h-0 grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-4 overflow-y-auto p-0.5">
          {GAME_TYPES.map((game) => {
            const meta = GAME_META[game];
            return (
              <button
                key={game}
                type="button"
                aria-label={meta.name}
                onClick={() => {
                  sound.play('click');
                  onSelectGame(game);
                }}
                className="px-panel group flex flex-col p-4 gap-3 text-left [container-type:inline-size] hover:bg-[#F0F8FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24578A]"
              >
                <span aria-hidden="true" className="block w-full border-2 border-[#3C668F] bg-[#A6D1F6] overflow-hidden">
                  <GameBanner game={game} className="w-full aspect-[2/1] block object-cover" />
                </span>
                <span className="flex w-full flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                  <span className="game-catalog-title font-pixel-display text-2xl text-[#18395B] group-hover:text-[#2F73B5]">
                    <GameName game={game} />
                  </span>
                  <span className="text-xs text-[#4D7094] whitespace-nowrap tabular-nums">
                    {meta.playersLabel}
                  </span>
                </span>
                <span className="text-xs text-[#3D6185] leading-relaxed">
                  {meta.shortDesc}
                </span>
                <span className="mt-auto text-xs text-[#4D7094] tabular-nums">
                  대기방 {countWaiting(game)}개
                </span>
              </button>
            );
          })}
        </section>
      )}

      {focusedGame && focusedMeta && (
        <>
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              onOpenGameCatalog();
            }}
            className="px-btn self-start h-8 px-3 text-xs font-bold"
          >
            ← 게임 목록
          </button>
          <section className="px-panel p-4 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4 items-center">
            <div className="border-2 border-[#3C668F] bg-[#A6D1F6] overflow-hidden">
              <GameBanner game={focusedGame} className="w-full h-36 block" />
            </div>
            <div className="flex flex-col gap-2.5 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="font-pixel-display text-2xl sm:text-3xl text-[#173758]"><GameName game={focusedGame} /></h1>
                <span className="text-xs text-[#4C6E91] tabular-nums">
                  {focusedMeta.genre} · {focusedMeta.playersLabel}
                </span>
              </div>
              <p className="text-sm text-[#2B5075] leading-relaxed">{focusedMeta.shortDesc}</p>

              {/* Personal specialized stats line (unboxed metadata with separators) */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 border-y border-[#CBE1F6] text-xs text-[#24486D] tabular-nums">
                {focusedGame === 'daifugo' && (
                  <>
                    <span>
                      대부호 <strong className="text-[#163656]">{profile.stats.daifugo.wins}회</strong> ({pct(profile.stats.daifugo.wins, profile.stats.daifugo.games)})
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      최대 연속 유지 <strong className="text-[#163656]">{profile.stats.daifugo.bestStreak}연승</strong>
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      혁명 성공 <strong className="text-[#163656]">{profile.stats.daifugo.revolutions}회</strong>
                    </span>
                  </>
                )}
                {focusedGame === 'doudizhu' && (
                  <>
                    <span>
                      실력 점수 <strong className="text-[#163656]">{profile.stats.doudizhu.rating}</strong>
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      지주 승률 <strong className="text-[#163656]">{pct(profile.stats.doudizhu.landlordWins, profile.stats.doudizhu.landlordGames)}</strong>
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      소작농 승률 <strong className="text-[#163656]">{pct(profile.stats.doudizhu.farmerWins, profile.stats.doudizhu.farmerGames)}</strong>
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      폭탄 사용 <strong className="text-[#163656]">{profile.stats.doudizhu.bombsUsed}회</strong>
                    </span>
                  </>
                )}
                {focusedGame === 'yacht' && (
                  <>
                    <span>
                      역대 최고점 <strong className="text-[#163656]">{profile.stats.yacht.bestScore}점</strong>
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      요트 달성 <strong className="text-[#163656]">{profile.stats.yacht.yachtCount}회</strong>
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      평균 <strong className="text-[#163656]">
                        {profile.stats.yacht.games > 0
                          ? Math.round(profile.stats.yacht.totalScore / profile.stats.yacht.games)
                          : 0}점
                      </strong>
                    </span>
                  </>
                )}
                {focusedGame === 'yut' && (
                  <span>승리 <strong className="text-[#163656]">{profile.stats.yut?.wins ?? 0}회</strong> ({pct(profile.stats.yut?.wins ?? 0, profile.stats.yut?.games ?? 0)})</span>
                )}
                {focusedGame === 'eggboom' && (
                  <span>승리 <strong>{profile.stats.eggboom?.wins ?? 0}회</strong> ({pct(profile.stats.eggboom?.wins ?? 0, profile.stats.eggboom?.games ?? 0)})</span>
                )}
                {focusedGame === 'blindauction' && (
                  <>
                    <span>
                      우승 <strong className="text-[#163656]">{profile.stats.blindauction?.wins ?? 0}회</strong> ({pct(profile.stats.blindauction?.wins ?? 0, profile.stats.blindauction?.games ?? 0)})
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      감정 적발 <strong className="text-[#163656]">{profile.stats.blindauction?.successfulCalls ?? 0}회</strong>
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      블러프 방어 <strong className="text-[#163656]">{profile.stats.blindauction?.bluffSurvivals ?? 0}회</strong>
                    </span>
                  </>
                )}
                {focusedGame === 'onecard' && (
                  <>
                    <span>
                      승리 <strong className="text-[#163656]">{(profile.stats.onecard?.wins ?? 0)}회</strong> ({pct(profile.stats.onecard?.wins ?? 0, profile.stats.onecard?.games ?? 0)})
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      원카드 선언 <strong className="text-[#163656]">{profile.stats.onecard?.oneCardCalls ?? 0}회</strong>
                    </span>
                    <span aria-hidden="true" className="text-[#8AB2D8]">·</span>
                    <span>
                      파산 <strong className="text-[#163656]">{profile.stats.onecard?.bankrupted ?? 0}회</strong>
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => onQuickPlay(focusedGame, false)}
                  className="px-btn-gold h-10 px-4 text-xs whitespace-nowrap"
                >
                  봇과 바로 시작
                </button>
                {focusedGame === 'yacht' && (
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => onQuickPlay('yacht', true)}
                    className="px-btn-primary h-10 px-4 text-xs font-bold whitespace-nowrap"
                  >
                    솔로 최고점 도전
                  </button>
                )}
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => onOpenCreateRoom(focusedGame)}
                  className="px-btn h-10 px-4 text-xs font-bold whitespace-nowrap"
                >
                  + 방 만들기
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRules(focusedGame)}
                  className="px-btn h-10 px-3 text-xs whitespace-nowrap"
                >
                  규칙 보기
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {!showGameCatalog && (
      <section className="px-subwindow flex flex-col flex-1 min-h-[240px]" aria-label="열린 방 목록">
        <div className="px-sub-titlebar flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#173758] whitespace-nowrap">
              {focusedGame ? <><GameName game={focusedGame} /> 방 목록</> : '열린 방 목록'}
            </h2>
            <span className="text-xs text-[#456B91] tabular-nums whitespace-nowrap">
              {filteredRooms.length}개
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="방 제목, 번호 검색"
              aria-label="방 검색"
              className="px-input h-8 px-2 text-xs w-40 sm:w-48"
            />
            {!focusedGame && (
              <button
                type="button"
                disabled={isLocked}
                onClick={() => onOpenCreateRoom()}
                className="px-btn-gold h-8 px-3 text-xs whitespace-nowrap shrink-0"
              >
                + 방 만들기
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-1 px-3 py-2 bg-[#E6F3FE] border-b border-[#BBD8F3]">
          {([{ id: 'all', label: '전체' }, { id: 'waiting', label: '입장 가능' }] as const).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sound.play('click');
                  setFilter(tab.id);
                }}
                aria-pressed={active}
                className={`h-7 px-2.5 text-xs whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#2F73B5] text-white font-bold border border-[#1D446B]'
                    : 'bg-white text-[#2C537A] border border-[#8EB6DB] hover:bg-[#F0F8FF]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          {!focusedGame && (
            <select
              aria-label="게임 필터"
              className="px-input px-select ml-auto h-7 text-xs"
              value={filter === 'waiting' ? 'all' : filter}
              onChange={(e) => {
                sound.play('click');
                setFilter(e.target.value as RoomFilter);
              }}
            >
              <option value="all">게임</option>
              {GAME_TYPES.map((game) => <option key={game} value={game}>{GAME_META[game].name}</option>)}
            </select>
          )}
        </div>

        {/* Room Table */}
        <div className="flex-1 overflow-auto px-scroll bg-white">
          {filteredRooms.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 px-4 text-center gap-3">
              <p className="text-sm text-[#4A6E91]">
                {rooms.length === 0
                  ? '현재 열린 방이 없습니다. 새 방을 만들어 친구를 초대해 보세요.'
                  : '조건에 맞는 방이 없습니다.'}
              </p>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => onOpenCreateRoom(focusedGame ?? undefined)}
                className="px-btn-primary h-9 px-4 text-xs font-bold whitespace-nowrap"
              >
                새 방 만들기
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#EDF6FF] border-b-2 border-[#A6C9EA] text-[#355A7F]">
                <tr>
                  <th className="py-2 pl-3 pr-2 font-bold w-14 whitespace-nowrap">번호</th>
                  <th className="py-2 px-2 font-bold">방 제목</th>
                  <th className="py-2 px-2 font-bold w-24 whitespace-nowrap">종목</th>
                  <th className="py-2 px-2 font-bold w-16 text-center whitespace-nowrap">인원</th>
                  <th className="py-2 px-2 font-bold w-20 text-center whitespace-nowrap">상태</th>
                  <th className="py-2 pl-2 pr-3 font-bold w-28 text-right whitespace-nowrap">참여</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D7E9FA]">
                {filteredRooms.map((room) => {
                  const isFull = room.seats.length >= room.maxPlayers;
                  const isAlreadySeated = room.seats.some((s) => s.isMe);
                  const canJoin = (room.status === 'waiting' && !isFull) || isAlreadySeated;
                  const host = room.seats.find((s) => s.isHost)?.nickname ?? '-';
                  return (
                    <tr key={room.id} className="hover:bg-[#F1F8FF]">
                      <td className="py-2.5 pl-3 pr-2 text-[#4E7194] tabular-nums whitespace-nowrap">
                        #{room.code}
                      </td>
                      <td className="py-2.5 px-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {(room.isPrivate || room.password) && <PixelIcon name="lock" className="w-3.5 h-3.5" />}
                          <OverflowText className="font-bold text-[#163656]"><GameNamedText game={room.game} text={room.title} /></OverflowText>
                        </div>
                        <div className="text-[12px] text-[#587B9D] mt-0.5 tabular-nums">
                          방장 {host}
                          {room.spectators.length > 0 ? ` · 관전 ${room.spectators.length}명` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-[#22466A]">
                          <GameIcon game={room.game} className="w-3.5 h-3.5" />
                          {GAME_META[room.game].name}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center font-bold tabular-nums text-[#1A3B5C] whitespace-nowrap">
                        {room.seats.length}/{room.maxPlayers}
                      </td>
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <span
                          className={
                            room.status === 'waiting'
                              ? 'font-bold text-[#1E6B45]'
                              : 'font-bold text-[#9A5B00]'
                          }
                        >
                          {room.status === 'waiting' ? '대기중' : '게임중'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">
                        {canJoin ? (
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => onJoinRoom(room, false)}
                            className="px-btn-primary h-8 px-3 text-xs font-bold whitespace-nowrap"
                          >
                            입장
                          </button>
                        ) : room.allowSpectators ? (
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => onJoinRoom(room, true)}
                            className="px-btn h-8 px-2.5 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <PixelIcon name="eye" className="w-3.5 h-3.5" />
                            관전
                          </button>
                        ) : (
                          <span className="text-[12px] text-[#7A98B5]">마감</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
      )}
    </div>
  );
}
