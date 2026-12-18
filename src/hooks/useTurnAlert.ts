import { useEffect, useRef } from 'react';
import { sound } from '../utils/sound';

/**
 * Plays the turn notification chime when turn ownership transitions to the local player.
 * Pass raw turn ownership (excluding pause state) so closing modals/unpausing does not re-trigger.
 */
export function useTurnAlert(isMyTurn: boolean, paused = false) {
  const prevTurnRef = useRef<boolean | null>(null);

  useEffect(() => {
    const prev = prevTurnRef.current;
    prevTurnRef.current = isMyTurn;
    if (paused) return;
    if (isMyTurn && prev !== true) {
      sound.play('myTurn');
    }
  }, [isMyTurn, paused]);
}
