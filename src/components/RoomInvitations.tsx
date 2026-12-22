import { useState } from 'react';
import type { FriendProfile } from '../types/game';
import type { RoomInvitation } from '../services/roomInvitationService';
import { PixelModal } from './Modals';
import { PixelAvatar } from './PixelArt';
import { OverflowText } from './OverflowText';

export interface InviteFriend extends FriendProfile {
  id: string;
  online: boolean;
}

export function InviteFriendsModal({ friends, onClose, onSend }: {
  friends: InviteFriend[];
  onClose: () => void;
  onSend: (ids: string[]) => Promise<void>;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const recipients = friends.filter((friend) => friend.online && selected.includes(friend.id)).map((friend) => friend.id);

  return (
    <PixelModal title="친구 초대" onClose={() => { if (!sending) onClose(); }} widthClass="max-w-sm">
      {friends.length === 0 ? (
        <p className="p-3 text-xs text-[#4C6E91]">등록된 친구가 없습니다.</p>
      ) : (
        <ul className="px-scroll max-h-60 space-y-1 overflow-y-auto text-xs">
          {friends.map((friend) => (
            <li key={friend.id}>
              <button type="button" disabled={!friend.online || sending}
                aria-label={friend.nickname} aria-pressed={friend.online && selected.includes(friend.id)}
                onClick={() => setSelected((ids) => ids.includes(friend.id) ? ids.filter((id) => id !== friend.id) : [...ids, friend.id])}
                className={`flex w-full items-center gap-2 border p-2 text-left disabled:opacity-55 ${friend.online && selected.includes(friend.id)
                  ? 'border-[#3379B7] bg-[#D7ECFF]' : 'border-[#B9D7F2] bg-white'}`}>
                <PixelAvatar avatar={friend.avatar} className="size-6" />
                <OverflowText className="min-w-0 flex-1 font-bold">{friend.nickname}</OverflowText>
                <span className={friend.online ? 'text-[#21663D]' : 'text-[#4C6E91]'}>
                  {friend.online ? '접속 중' : '오프라인'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex justify-end">
        <button type="button" aria-label="선택한 친구 초대" disabled={sending || recipients.length === 0}
          className="px-btn-gold h-9 min-w-9 px-2.5 text-sm font-bold"
          onClick={async () => {
            setSending(true);
            try { await onSend(recipients); } finally { setSending(false); }
          }}>
          {sending ? '전송 중…' : '+'}
        </button>
      </div>
    </PixelModal>
  );
}

export function RoomInvitationPopups({ invitation, notice, busy, onAccept, onDismiss, onCloseNotice }: {
  invitation?: RoomInvitation;
  notice: string | null;
  busy: boolean;
  onAccept: () => void;
  onDismiss: () => void;
  onCloseNotice: () => void;
}) {
  if (!invitation && !notice) return null;
  return (
    <div className="fixed bottom-3 left-3 z-[60] flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-2 text-xs" aria-live="polite">
      {notice && (
        <div className="px-window flex items-center justify-between gap-2 bg-[#EDF7FF] px-3 py-2">
          <span>{notice}</span>
          <button type="button" className="px-win-ctrl shrink-0" aria-label="초대 전송 알림 닫기" onClick={onCloseNotice}>×</button>
        </div>
      )}
      {invitation && (
        <section aria-label="받은 방 초대" className="px-window bg-[#F4FAFF]">
          <h2 className="px-titlebar px-3 py-1.5 font-bold">친구 초대</h2>
          <div className="space-y-2 px-3 py-2">
            <p><strong>{invitation.senderName}</strong> 님이 초대했습니다.</p>
            <OverflowText as="p" className="text-[#4C6E91]">{invitation.roomTitle}</OverflowText>
            <div className="flex justify-end gap-1.5">
              <button type="button" className="px-btn h-7 px-2" disabled={busy} onClick={onDismiss}>거절</button>
              <button type="button" className="px-btn-primary h-7 px-2" disabled={busy} onClick={onAccept}>입장</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
