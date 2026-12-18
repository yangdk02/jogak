import { OverflowText } from './OverflowText';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { EMPTY_STATS, QUICK_EMOJIS } from '../data/seed';
import {
  AvatarId,
  ChatMessage,
  FriendshipItem,
  GameRoom,
  LeaderboardEntry,
  OnlineUser,
  UserProfile,
} from '../types/game';
import { sound } from '../utils/sound';
import { PixelAvatar, PixelIcon } from './PixelArt';

interface ChatSidebarProps {
  channelLabel: string;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onlineUsers: OnlineUser[];
  me: UserProfile;
  activeRoom: GameRoom | null;
  friendships?: FriendshipItem[];
  allUsers?: LeaderboardEntry[];
  friendBusyId?: string | null;
  onSendFriendRequest?: (target: { id: string; nickname: string; avatar: AvatarId }) => void;
  onAcceptFriendRequest?: (friendshipId: string) => void;
  onRemoveFriend?: (friendshipId: string) => void;
  onInspectUser: (user: {
    id: string;
    nickname: string;
    avatar: OnlineUser['avatar'];
    avatarStyle?: OnlineUser['avatarStyle'];
    stats: OnlineUser['stats'];
    isMe?: boolean;
  }) => void;
  onCloseMobile?: () => void;
}

export function ChatSidebar({
  channelLabel,
  messages,
  onSendMessage,
  onlineUsers,
  me,
  activeRoom,
  friendships = [],
  allUsers = [],
  friendBusyId = null,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onRemoveFriend,
  onInspectUser,
  onCloseMobile,
}: ChatSidebarProps) {
  const [draft, setDraft] = useState('');
  const [usersCollapsed, setUsersCollapsed] = useState(false);
  const [rosterTab, setRosterTab] = useState<'online' | 'friends'>('online');
  const [friendQuery, setFriendQuery] = useState('');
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

  const allUsersMap = useMemo(() => {
    const map = new Map<string, LeaderboardEntry>();
    for (const u of allUsers) map.set(u.id, u);
    return map;
  }, [allUsers]);

  const { incoming, outgoing, accepted, relatedIds } = useMemo(() => {
    const inc: FriendshipItem[] = [];
    const out: FriendshipItem[] = [];
    const acc: FriendshipItem[] = [];
    const ids = new Set<string>();
    for (const f of friendships) {
      const otherId = f.users.find((u) => u !== me.id) ?? '';
      if (otherId) ids.add(otherId);
      if (f.status === 'accepted') acc.push(f);
      else if (f.addresseeId === me.id) inc.push(f);
      else if (f.requesterId === me.id) out.push(f);
    }
    return { incoming: inc, outgoing: out, accepted: acc, relatedIds: ids };
  }, [friendships, me.id]);

  const searchMatches = useMemo(() => {
    const q = friendQuery.trim().toLowerCase();
    if (!q) return [];
    return allUsers
      .filter(
        (u) =>
          u.id !== me.id &&
          !relatedIds.has(u.id) &&
          u.nickname.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [friendQuery, allUsers, me.id, relatedIds]);

  const inspectById = (id: string, fallbackNick: string, fallbackAvatar: AvatarId, isMe?: boolean) => {
    if (isMe || id === me.id) {
      onInspectUser({ ...me, isMe: true });
      return;
    }
    const found = allUsersMap.get(id);
    onInspectUser({
      id,
      nickname: found?.nickname ?? fallbackNick,
      avatar: found?.avatar ?? fallbackAvatar,
      avatarStyle: found?.avatarStyle,
      stats: found?.stats ?? EMPTY_STATS,
    });
  };

  const totalOnline = onlineUsers.length + 1;

  return (
    <aside className="flex flex-col gap-3 h-full min-h-0" aria-label="채팅 및 접속자">
      {/* Chat Sub-Window */}
      <section className="px-subwindow flex flex-col flex-1 min-h-[260px]">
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

      {/* Online Users / Friends / Room Roster Sub-Window */}
      <section className={`px-subwindow flex flex-col shrink-0 ${usersCollapsed ? '' : 'max-h-[245px]'}`}>
        <header className="px-sub-titlebar flex items-center justify-between px-2 py-1.5 gap-1.5">
          {activeRoom ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <PixelIcon name="users" className="w-4 h-4 shrink-0" />
              <OverflowText as="h2" className="text-sm font-bold text-[#1B3D5E] tabular-nums">
                참여자 ({activeRoom.seats.length}/{activeRoom.maxPlayers})
              </OverflowText>
            </div>
          ) : (
            <div className="flex items-center gap-1 min-w-0" role="tablist" aria-label="접속 유저 및 친구">
              <button
                type="button"
                role="tab"
                aria-selected={rosterTab === 'online'}
                onClick={() => {
                  sound.play('click');
                  setRosterTab('online');
                  if (usersCollapsed) setUsersCollapsed(false);
                }}
                className={`h-6 px-2 text-[12px] font-bold whitespace-nowrap tabular-nums border ${
                  rosterTab === 'online'
                    ? 'bg-[#2F73B5] text-white border-[#1D446B]'
                    : 'bg-[#EFF7FF] text-[#284E74] border-[#8EB6DB] hover:bg-white'
                }`}
              >
                접속 유저 ({totalOnline})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rosterTab === 'friends'}
                onClick={() => {
                  sound.play('click');
                  setRosterTab('friends');
                  if (usersCollapsed) setUsersCollapsed(false);
                }}
                className={`h-6 px-2 text-[12px] font-bold whitespace-nowrap tabular-nums border inline-flex items-center gap-1 ${
                  rosterTab === 'friends'
                    ? 'bg-[#2F73B5] text-white border-[#1D446B]'
                    : 'bg-[#EFF7FF] text-[#284E74] border-[#8EB6DB] hover:bg-white'
                }`}
              >
                <span>친구 ({accepted.length})</span>
                {incoming.length > 0 && (
                  <span className="px-1 text-[10px] leading-tight bg-[#F59E0B] text-[#1F1200] font-bold">
                    +{incoming.length}
                  </span>
                )}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              sound.play('click');
              setUsersCollapsed((v) => !v);
            }}
            aria-label={usersCollapsed ? '목록 펼치기' : '목록 접기'}
            className="px-win-ctrl text-xs shrink-0"
          >
            {usersCollapsed ? '+' : '−'}
          </button>
        </header>

        {!usersCollapsed && (
          <div className="overflow-y-auto px-scroll p-2 space-y-1 bg-[#F5FAFF]">
            {activeRoom ? (
              <>
                {activeRoom.seats.map((seat) => {
                  const statusLabel = seat.isHost ? '방장' : seat.isReady ? '준비' : '대기';
                  if (seat.isBot) {
                    return (
                      <div
                        key={seat.id}
                        className="flex items-center justify-between gap-2 px-2 py-1 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <PixelAvatar avatar={seat.avatar} className="w-5 h-5" />
                          <OverflowText className="text-[#183858]">{seat.nickname}</OverflowText>
                        </div>
                        <span className="text-[12px] text-[#4C6E91] whitespace-nowrap shrink-0">
                          봇
                        </span>
                      </div>
                    );
                  }
                  return (
                    <button
                      key={seat.id}
                      type="button"
                      onClick={() => inspectById(seat.id, seat.nickname, seat.avatar, seat.isMe)}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1 text-xs text-left hover:bg-[#E5F3FE] ${
                        seat.isMe ? 'bg-[#DDF0FF] font-bold' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <PixelAvatar avatar={seat.avatar} className="w-5 h-5" />
                        <OverflowText className="text-[#183858]">
                          {seat.nickname}
                          {seat.isMe ? ' (나)' : ''}
                        </OverflowText>
                      </span>
                      <span className="text-[12px] text-[#4C6E91] whitespace-nowrap shrink-0">
                        {statusLabel}
                      </span>
                    </button>
                  );
                })}
                {activeRoom.spectators.length > 0 && (
                  <div className="pt-1.5 mt-1.5 border-t border-[#C5DFF7]">
                    <p className="text-[12px] font-bold text-[#4B6E91] px-2 mb-1 tabular-nums">
                      관전자 ({activeRoom.spectators.length})
                    </p>
                    {activeRoom.spectators.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => inspectById(sp.id, sp.nickname, sp.avatar, sp.isMe)}
                        className={`w-full flex items-center justify-between gap-2 px-2 py-1 text-xs text-left hover:bg-[#E5F3FE] ${
                          sp.isMe ? 'bg-[#DDF0FF] font-bold' : ''
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <PixelAvatar avatar={sp.avatar} className="w-5 h-5" />
                          <OverflowText className="text-[#2B5075]">
                            {sp.nickname}
                            {sp.isMe ? ' (나)' : ''}
                          </OverflowText>
                        </span>
                        <span className="text-[12px] text-[#5B7C9E] whitespace-nowrap shrink-0">관전</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : rosterTab === 'online' ? (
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
            ) : (
              <div className="space-y-2 text-xs">
                {onSendFriendRequest && (
                  <div className="space-y-1">
                    <input
                      type="search"
                      value={friendQuery}
                      onChange={(e) => setFriendQuery(e.target.value)}
                      maxLength={12}
                      placeholder="닉네임 검색으로 친구 추가..."
                      aria-label="친구 닉네임 검색"
                      className="px-input w-full h-7 px-2 text-[12px]"
                    />
                    {friendQuery.trim().length > 0 && (
                      searchMatches.length === 0 ? (
                        <p className="text-[11px] text-[#5A7D9F] px-1">
                          추가할 수 있는 유저가 없습니다.
                        </p>
                      ) : (
                        <div className="border border-[#BBD8F3] bg-white divide-y divide-[#E3F0FC]">
                          {searchMatches.map((u) => (
                            <div key={u.id} className="flex items-center justify-between gap-1.5 px-2 py-1">
                              <span className="flex items-center gap-1.5 min-w-0">
                                <PixelAvatar avatar={u.avatar} className="w-4 h-4" />
                                <OverflowText className="text-[#163656]">{u.nickname}</OverflowText>
                              </span>
                              <button
                                type="button"
                                disabled={friendBusyId === u.id}
                                onClick={() => {
                                  onSendFriendRequest({ id: u.id, nickname: u.nickname, avatar: u.avatar });
                                  setFriendQuery('');
                                }}
                                className="px-btn-primary h-6 px-2 text-[11px] font-bold whitespace-nowrap shrink-0"
                              >
                                추가
                              </button>
                            </div>
                          ))}
                        </div>
                      )
                    )}
                  </div>
                )}

                {incoming.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-[#9A5B00] px-1">
                      받은 요청 ({incoming.length})
                    </p>
                    {incoming.map((f) => {
                      const otherId = f.requesterId;
                      const prof = f.profiles[otherId];
                      const live = allUsersMap.get(otherId);
                      const nick = live?.nickname ?? prof?.nickname ?? '플레이어';
                      const avatar = live?.avatar ?? prof?.avatar ?? 'cat';
                      const busy = friendBusyId === f.id;
                      return (
                        <div key={f.id} className="flex items-center justify-between gap-1.5 px-1.5 py-1 bg-[#FEF9E7] border border-[#E7C675]">
                          <button
                            type="button"
                            onClick={() => inspectById(otherId, nick, avatar)}
                            className="flex items-center gap-1.5 min-w-0 text-left hover:underline"
                          >
                            <PixelAvatar avatar={avatar} className="w-4 h-4" />
                            <OverflowText className="font-bold text-[#153452]">{nick}</OverflowText>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            {onAcceptFriendRequest && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => onAcceptFriendRequest(f.id)}
                                className="px-btn-primary h-6 px-1.5 text-[11px] font-bold"
                              >
                                수락
                              </button>
                            )}
                            {onRemoveFriend && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => onRemoveFriend(f.id)}
                                className="px-btn h-6 px-1.5 text-[11px]"
                              >
                                거절
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {outgoing.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-[#4B6E91] px-1">
                      보낸 요청 ({outgoing.length})
                    </p>
                    {outgoing.map((f) => {
                      const otherId = f.addresseeId;
                      const prof = f.profiles[otherId];
                      const live = allUsersMap.get(otherId);
                      const nick = live?.nickname ?? prof?.nickname ?? '플레이어';
                      const avatar = live?.avatar ?? prof?.avatar ?? 'cat';
                      const busy = friendBusyId === f.id;
                      return (
                        <div key={f.id} className="flex items-center justify-between gap-1.5 px-1.5 py-1 bg-[#EDF6FF]">
                          <button
                            type="button"
                            onClick={() => inspectById(otherId, nick, avatar)}
                            className="flex items-center gap-1.5 min-w-0 text-left hover:underline"
                          >
                            <PixelAvatar avatar={avatar} className="w-4 h-4" />
                            <OverflowText className="text-[#23486C]">{nick}</OverflowText>
                          </button>
                          {onRemoveFriend && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onRemoveFriend(f.id)}
                              className="px-btn h-6 px-1.5 text-[11px] shrink-0"
                            >
                              취소
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {accepted.length > 0 ? (
                  <div className="space-y-0.5">
                    {(incoming.length > 0 || outgoing.length > 0) && (
                      <p className="text-[11px] font-bold text-[#2C537A] px-1">
                        친구 ({accepted.length})
                      </p>
                    )}
                    {accepted.map((f) => {
                      const otherId = f.users.find((u) => u !== me.id) ?? '';
                      const prof = f.profiles[otherId];
                      const live = allUsersMap.get(otherId);
                      const nick = live?.nickname ?? prof?.nickname ?? '플레이어';
                      const avatar = live?.avatar ?? prof?.avatar ?? 'cat';
                      const busy = friendBusyId === f.id;
                      return (
                        <div key={f.id} className="flex items-center justify-between gap-1.5 px-1.5 py-1 hover:bg-[#E5F3FE]">
                          <button
                            type="button"
                            onClick={() => inspectById(otherId, nick, avatar)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left"
                          >
                            <PixelAvatar avatar={avatar} className="w-5 h-5" />
                            <OverflowText className="text-[#163656]">{nick}</OverflowText>
                          </button>
                          {onRemoveFriend && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onRemoveFriend(f.id)}
                              className="text-[11px] text-[#7A98B5] hover:text-[#991B1B] hover:underline bg-transparent border-0 px-1 shrink-0"
                            >
                              삭제
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  incoming.length === 0 &&
                  outgoing.length === 0 &&
                  friendQuery.trim().length === 0 && (
                    <p className="text-[11px] text-[#587B9D] text-center py-3 px-2 leading-relaxed">
                      아직 친구가 없습니다. 위에서 닉네임을 검색하거나 랭킹·유저 목록에서 추가해 보세요.
                    </p>
                  )
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
