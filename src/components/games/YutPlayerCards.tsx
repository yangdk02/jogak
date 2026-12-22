import { yutFinishedCount, yutSide, type YutState } from '../../engines/yut';
import type { RoomSeat } from '../../types/game';
import { AvatarScene } from '../AvatarScene';
import { OverflowText } from '../OverflowText';
import type { ReactNode } from 'react';

const shapes = ['round', 'diamond', 'cross', 'square', 'triangle', 'hexagon'];
const colors = ['red', 'yellow', 'green', 'blue', 'black', 'white'];

export function YutToken({ side, children }: { side: number; children?: ReactNode }) {
  return <span className="yut-token" data-shape={shapes[side]} data-color={colors[side]} aria-hidden="true"><span>{children}</span></span>;
}

export function YutPlayerCards({ seats, state }: { seats: RoomSeat[]; state: YutState }) {
  return (
    <ul aria-label="윷놀이 참가자" className="yut-player-grid">
      {seats.map((seat, index) => {
        const side = yutSide(index, state.team);
        const active = index === state.turnIndex && state.phase === 'playing';
        return (
          <li key={seat.id} className={`px-panel-soft yut-player-card ${active ? 'yut-player-card-active' : ''}`}>
            <AvatarScene avatar={seat.avatar} style={seat.avatarStyle} mode="portrait"
              animate={false} decorative className="yut-player-portrait" />
            <div className="min-w-0">
              <OverflowText className="block font-bold">{seat.nickname}{seat.isMe ? ' (나)' : ''}</OverflowText>
              <div className="yut-player-progress whitespace-nowrap text-[#456583]">
                <YutToken side={side} />
                <span>완주 {yutFinishedCount(state, side)} / 4</span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
