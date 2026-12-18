import { OverflowText } from './OverflowText';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { QUICK_EMOJIS } from '../data/seed';
import { ChatMessage, GameRoom, OnlineUser, UserProfile } from '../types/game';
import { sound } from '../utils/sound';
import { PixelAvatar, PixelIcon } from './PixelArt';

interface ChatSidebarProps {
  channelLabel: string;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onlineUsers: OnlineUser[];
  me: UserProfile;
  activeRoom: GameRoom | null;
  onInspectUser: (user: { id: string; nickname: string; avatar: OnlineUser['avatar']; stats: OnlineUser['stats']; isMe?: boolean }) => void;
  onCloseMobile?: () => void;
}

export function ChatSidebar({
  channelLabel,
  messages,
  onSendMessage,
  onlineUsers,
  me,
  activeRoom,
  onInspectUser,
  onCloseMobile,
}: ChatSidebarProps) {
  const [draft, setDraft] = useState('');
  const [usersCollapsed, setUsersCollapsed] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  const handleEmoji = (emoji: string) => {
    sound.play('click');
    setDraft((prev) => `${prev}${emoji}`);
  };

  const totalOnline = onlineUsers.length + 1;

  return (
    <aside className="flex flex-col gap-3 h-full min-h-0" aria-label="채팅 및 접속자">
      {/* Chat Sub-Window */}
      <section className="px-subwindow flex flex-col flex-1 min-h-[280px]">
        <header className="px-sub-titlebar flex items-center justify-between px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <PixelIcon name="chat" className="w-4 h-4" />
            <OverflowText as="h2" className="text-sm font-bold text-[#1B3D5E]">{channelLabel}</OverflowText>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="채팅 닫기"
              className="lg:hidden px-win-ctrl text-xs"
            >
              ×
            </button>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-scroll p-2.5 space-y-2 bg-[#ECF6FF] min-h-0">
          {messages.length === 0 ? (
            <p className="text-xs text-[#547596] text-center py-8">
              아직 메시지가 없습니다. 첫 인사를 남겨보세요.
            </p>
          ) : (
            messages.map((msg) => {
              if (msg.isSystem) {
                return (
                  <p key={msg.id} className="text-[12px] leading-snug text-[#466B8F] text-center py-1 px-2 border-y border-[#C7E0F6] bg-[#E2F1FD]">
                    {msg.text}
                  </p>
                );
              }
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.isMe ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-0.5 text-[12px] text-[#4C6E91]">
                    {!msg.isMe && msg.senderAvatar && (
                      <PixelAvatar avatar={msg.senderAvatar} className="w-4 h-4" />
                    )}
                    <span className="font-bold text-[#24496E]">{msg.senderName}</span>
                    <span className="tabular-nums">{msg.timestamp}</span>
                  </div>
                  <div
                    className={`max-w-[92%] px-2.5 py-1.5 text-xs leading-relaxed break-words border-2 ${
                      msg.isMe
                        ? 'bg-[#D3EBFE] border-[#4274A6] text-[#153452] shadow-[inset_1px_1px_0_#FFFFFF]'
                        : 'bg-white border-[#5D87B0] text-[#1A3B5C] shadow-[inset_1px_1px_0_#FFFFFF,inset_-1px_-1px_0_#D8EBFC]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Emoji Quick Strip */}
        <div className="flex items-center justify-around gap-1 px-2 py-1.5 bg-[#DCEEFF] border-t-2 border-[#7FA8CE]">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleEmoji(emoji)}
              aria-label={`이모티콘 ${emoji} 입력`}
              className="bg-transparent border-0 p-0.5 flex items-center justify-center transition-transform duration-100 hover:scale-110 active:scale-95"
            >
              <span className="mona-emoji text-[24px]" aria-hidden="true">{emoji}</span>
            </button>
          ))}
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5 p-2 bg-[#E9F4FE] border-t border-[#A9CBEB]">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={120}
            placeholder="메시지를 입력하세요..."
            aria-label="채팅 메시지 입력"
            className="px-input flex-1 min-w-0 h-9 px-2 text-xs"
          />
          <button type="submit" className="px-btn-primary h-9 px-3 text-xs font-bold whitespace-nowrap shrink-0">
            전송
          </button>
        </form>
      </section>

      {/* Online Users / Room Roster Sub-Window */}
      <section className={`px-subwindow flex flex-col shrink-0 ${usersCollapsed ? '' : 'max-h-[205px]'}`}>
        <header className="px-sub-titlebar flex items-center justify-between px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <PixelIcon name="users" className="w-4 h-4" />
            <OverflowText as="h2" className="text-sm font-bold text-[#1B3D5E] tabular-nums">
              {activeRoom
                ? `참여자 (${activeRoom.seats.length}/${activeRoom.maxPlayers})`
                : `접속 유저 (${totalOnline}명)`}
            </OverflowText>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setUsersCollapsed((v) => !v);
            }}
            aria-label={usersCollapsed ? '목록 펼치기' : '목록 접기'}
            className="px-win-ctrl text-xs"
          >
            {usersCollapsed ? '+' : '−'}
          </button>
        </header>

        {!usersCollapsed && (
          <div className="overflow-y-auto px-scroll p-2 space-y-1 bg-[#F5FAFF]">
            {activeRoom ? (
              <>
                {activeRoom.seats.map((seat) => (
                  <div
                    key={seat.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1 text-xs ${
                      seat.isMe ? 'bg-[#DDF0FF] font-bold' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PixelAvatar avatar={seat.avatar} className="w-5 h-5" />
                      <OverflowText className="text-[#183858]">
                        {seat.nickname}
                        {seat.isMe ? ' (나)' : ''}
                      </OverflowText>
                    </div>
                    <span className="text-[12px] text-[#4C6E91] whitespace-nowrap shrink-0">
                      {seat.isHost ? '방장' : seat.isReady ? '준비' : '대기'}
                    </span>
                  </div>
                ))}
                {activeRoom.spectators.length > 0 && (
                  <div className="pt-1.5 mt-1.5 border-t border-[#C5DFF7]">
                    <p className="text-[12px] font-bold text-[#4B6E91] px-2 mb-1 tabular-nums">
                      관전자 ({activeRoom.spectators.length})
                    </p>
                    {activeRoom.spectators.map((sp) => (
                      <div
                        key={sp.id}
                        className={`flex items-center justify-between gap-2 px-2 py-1 text-xs ${
                          sp.isMe ? 'bg-[#DDF0FF] font-bold' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <PixelAvatar avatar={sp.avatar} className="w-5 h-5" />
                          <OverflowText className="text-[#2B5075]">
                            {sp.nickname}
                            {sp.isMe ? ' (나)' : ''}
                          </OverflowText>
                        </div>
                        <span className="text-[12px] text-[#5B7C9E] whitespace-nowrap shrink-0">관전</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onInspectUser({ ...me, isMe: true })}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1 text-xs bg-[#DDF0FF] hover:bg-[#CFE8FD] text-left"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <PixelAvatar avatar={me.avatar} className="w-5 h-5" />
                    <OverflowText className="font-bold text-[#143352]">{me.nickname} (나)</OverflowText>
                  </span>
                  <span className="text-[12px] text-[#3B628A] whitespace-nowrap shrink-0">로비</span>
                </button>
                {onlineUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onInspectUser(u)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-1 text-xs hover:bg-[#E5F3FE] text-left"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <PixelAvatar avatar={u.avatar} className="w-5 h-5" />
                      <OverflowText className="text-[#1E4164]">{u.nickname}</OverflowText>
                    </span>
                    <span className="text-[12px] text-[#507294] whitespace-nowrap shrink-0 tabular-nums">
                      {u.location}
                    </span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
