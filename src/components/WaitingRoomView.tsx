import { OverflowText } from './OverflowText';
import { BotSpeed, GAME_META, GameRoom } from '../types/game';
import { GameBanner, PixelIcon } from './PixelArt';
import { AvatarScene } from './AvatarScene';
import { BotSpeedSelect } from './BotSpeedSelect';
import { GameName, GameNamedText } from './GameName';

interface WaitingRoomViewProps {
  room: GameRoom;
  isSpectator: boolean;
  onAddBot: () => void;
  onRemoveBot: (seatId: string) => void;
  onToggleReady: () => void;
  onToggleSpectator: () => void;
  onChangeBotSpeed?: (speed: BotSpeed) => void;
  onStartGame: () => void;
  onInviteFriends: () => void;
  onOpenRules: () => void;
  onLeave: () => void;
}

export function WaitingRoomView({
  room,
  isSpectator,
  onAddBot,
  onRemoveBot,
  onToggleReady,
  onToggleSpectator,
  onChangeBotSpeed,
  onStartGame,
  onInviteFriends,
  onOpenRules,
  onLeave,
}: WaitingRoomViewProps) {
  const meta = GAME_META[room.game];
  const mySeat = room.seats.find((s) => s.isMe);
  const mySpectator = room.spectators.find((s) => s.isMe);
  const isRoomHost = room.hostId
    ? room.hostId === (mySeat?.id ?? mySpectator?.id)
    : Boolean(mySeat?.isHost);
  const isPrivate = Boolean(room.isPrivate || room.password);
  const minimumPlayers = room.yutTeam ? 4 : meta.minPlayers;
  const canStart = room.seats.length >= minimumPlayers && room.seats.every((s) => s.isReady || s.isHost);
  const canSwitchToPlayer = isSpectator && room.seats.length < room.maxPlayers;

  return (
    <div className="px-scroll flex h-full min-h-0 flex-col gap-3 overflow-y-auto">
      {/* Room Header Card */}
      <section className="px-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-28 border-2 border-[#3C668F] bg-[#A6D1F6] shrink-0 hidden sm:block">
            <GameBanner game={room.game} className="w-full h-16 block" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4C6E91] tabular-nums">
              <span>#{room.code}</span>
              <span aria-hidden="true">·</span>
              <GameName game={room.game} />
              {room.yutTeam && <span>· 2:2 팀전</span>}
              {room.game === 'blindauction' && (
                <span>
                  · 주사위 {room.startingDice === 5 ? 5 : 4}개 · 도구 {room.useActionCards === false ? '미사용' : '사용'}
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span>{room.seats.length}/{room.maxPlayers}명</span>
              {isPrivate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <PixelIcon name="lock" className="w-3 h-3" />
                    비공개
                  </span>
                </>
              )}
            </div>
            <OverflowText as="h1" className="font-pixel-display text-2xl text-[#153452] mt-0.5">
              <GameNamedText game={room.game} text={room.title} />
            </OverflowText>
            <p className="text-xs text-[#446A8F] mt-1">
              {room.seats.length < minimumPlayers
                ? isRoomHost
                  ? `최소 ${minimumPlayers}명이 필요합니다. 친구를 초대하거나 빈 자리에 봇을 추가해 보세요.`
                  : `최소 ${minimumPlayers}명이 필요합니다. 다른 참가자를 기다리고 있어요.`
                : !canStart
                  ? '모든 참여자가 준비 완료되면 게임을 시작할 수 있어요.'
                  : isRoomHost
                    ? '모든 인원이 준비되었습니다. 게임을 시작해 보세요.'
                    : isSpectator
                      ? '방장이 게임을 시작하면 자동으로 관전을 시작합니다.'
                      : '방장이 게임을 시작하면 자동으로 입장합니다.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onInviteFriends}
            className="px-btn-primary h-9 px-3 text-xs font-bold whitespace-nowrap"
          >
            친구 초대
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="px-btn h-9 px-3 text-xs font-bold whitespace-nowrap"
          >
            규칙 보기
          </button>
        </div>
      </section>

      {/* Seat Grid */}
      <section aria-label="플레이어 좌석">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,156px),1fr))] gap-2.5">
          {Array.from({ length: room.maxPlayers }).map((_, idx) => {
            const seat = room.seats[idx];
            if (!seat) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="px-inset flex min-h-48 flex-col items-center justify-center gap-2.5 p-2 text-center"
                >
                  <span className="text-xs text-[#5A7D9F]">빈 좌석 {idx + 1}</span>
                  {isRoomHost ? (
                    <button
                      type="button"
                      onClick={onAddBot}
                      className="px-btn h-9 px-3 text-xs font-bold whitespace-nowrap"
                    >
                      + 봇 추가
                    </button>
                  ) : (
                    <span className="text-xs text-[#6A88A6]">친구 대기 중</span>
                  )}
                </div>
              );
            }
            return (
              <div
                key={seat.id}
                className={`px-panel flex min-w-0 flex-col items-stretch gap-1.5 p-1.5 text-center ${
                  seat.isMe ? 'bg-[#ECF6FF] border-[#2563EB]' : ''
                }`}
              >
                <div className="flex items-center justify-between w-full text-[12px] text-[#4C6E91]">
                  <span className="tabular-nums">좌석 {idx + 1}</span>
                  {seat.isHost ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#9A5B00]">
                      <PixelIcon name="crown" className="w-3.5 h-3.5" />
                      방장
                    </span>
                  ) : seat.isBot ? (
                    isRoomHost ? (
                      <button
                        type="button"
                        onClick={() => onRemoveBot(seat.id)}
                        className="text-[#A83232] hover:underline bg-transparent border-0 p-0 text-[12px]"
                      >
                        내보내기
                      </button>
                    ) : (
                      <span>봇</span>
                    )
                  ) : (
                    <span>참여자</span>
                  )}
                </div>

                <AvatarScene avatar={seat.avatar} style={seat.avatarStyle} className="mx-auto" />

                <div className="w-full">
                  <OverflowText as="p" className="text-sm font-bold text-[#143352]">
                    {seat.nickname}
                    {seat.isMe ? ' (나)' : ''}
                  </OverflowText>
                  <p
                    className={`text-xs mt-0.5 font-bold ${
                      seat.isHost || seat.isReady ? 'text-[#1E6B45]' : 'text-[#6A88A6]'
                    }`}
                  >
                    {seat.isHost ? '시작 대기' : seat.isReady ? '준비 완료' : '준비 전'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Spectator strip */}
        {room.allowSpectators && (
          <div className="mt-4 px-panel-soft px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#264B70]">
              <PixelIcon name="eye" className="w-4 h-4" />
              <span className="font-bold">관전석</span>
              <span className="text-[#507294] tabular-nums">
                {room.spectators.length === 0
                  ? '현재 관전자가 없습니다.'
                  : room.spectators.map((s) => `${s.nickname}${s.isMe ? '(나)' : ''}`).join(', ')}
              </span>
            </div>
            {(isSpectator ? canSwitchToPlayer : true) && (
              <button
                type="button"
                onClick={onToggleSpectator}
                className="px-btn h-8 px-3 text-xs whitespace-nowrap"
              >
                {isSpectator ? '플레이어로 앉기' : '관전석으로 이동'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Footer Actions */}
      <footer className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-[#BBD8F3]">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLeave}
            className="px-btn h-11 px-4 text-sm font-bold whitespace-nowrap"
          >
            로비로 나가기
          </button>
          {isRoomHost && onChangeBotSpeed && room.maxPlayers > 1 && (
            <BotSpeedSelect
              value={room.botSpeed ?? 'normal'}
              onChange={onChangeBotSpeed}
              compact
            />
          )}
        </div>

        <div className="flex items-center gap-2">
          {mySeat && !mySeat.isHost && (
            <button
              type="button"
              onClick={onToggleReady}
              className={`h-11 px-5 text-sm font-bold whitespace-nowrap ${
                mySeat.isReady ? 'px-btn' : 'px-btn-primary'
              }`}
            >
              {mySeat.isReady ? '준비 해제' : '준비 완료'}
            </button>
          )}
          {isRoomHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartGame}
              className="px-btn-gold h-11 px-6 text-sm whitespace-nowrap"
            >
              {isSpectator ? '봇 대전 관전 시작' : '게임 시작'}
            </button>
          ) : (
            <span className="text-xs font-bold text-[#4C6E91] px-2">
              {isSpectator ? '방장의 시작을 기다리는 중' : '방장의 시작 대기 중'}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
