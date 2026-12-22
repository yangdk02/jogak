import { useEffect, useRef } from 'react';
import { sound } from '../utils/sound';

/**
 * Plays the turn notification chime when turn ownership transitions to the local player.
 * Pass raw ownership so a turn that arrives while paused can still be heard
 * once the controls are available. A round key covers solo games.
 */
export function useTurnAlert(isMyTurn: boolean, paused = false, turnKey: number | string = 0) {
  const alertedTurn = useRef<number | string | null>(null);

  useEffect(() => {
    if (!isMyTurn) {
      alertedTurn.current = null;
      return;
    }
    if (paused || alertedTurn.current === turnKey) return;
    alertedTurn.current = turnKey;
    sound.play('myTurn');
  }, [isMyTurn, paused, turnKey]);
}
