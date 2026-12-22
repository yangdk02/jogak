import { useEffect, useRef } from 'react';
import { applyEggAction, watchEggRequest } from '../services/eggBoomService';
import { BOT_DELAY_MS } from '../types/game';
import type { MatchDoc } from '../types/match';
import type { EggState } from '../engines/eggBoom';

export type EggHostStep = 'deal' | 'bot' | 'request' | 'watch-request';

export function useEggHost(
  match: MatchDoc | null,
  controllerId: string,
  onError: (error: unknown, step?: EggHostStep) => void
) {
  const inFlightKeyRef = useRef<string | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const isEgg = Boolean(match && match.game === 'eggboom' && match.status === 'playing');
  const cancelPending = match?.cancelProposal?.status === 'pending';
  const matchId = isEgg ? match!.matchId : '';
  const ownerId = isEgg ? match!.ownerId : '';
  const revision = isEgg ? match!.revision : -1;
  const botSpeed = isEgg ? (match!.botSpeed ?? 'normal') : 'normal';
  const state = isEgg ? (match!.gameState as EggState) : null;
  const phase = state?.phase ?? '';
  const turnIndex = state?.turnIndex ?? -1;
  const seat = isEgg && turnIndex >= 0 ? match!.seats[turnIndex] : undefined;
  const turnSeatId = seat?.id ?? '';
  const turnSeatIsBot = Boolean(seat?.isBot);

  useEffect(() => {
    if (!isEgg || cancelPending || !matchId || !ownerId || revision < 0) return;
    if (phase === 'summary' || phase === 'roundEnd') return;
    let timer: number | undefined;
    let stopRequest: (() => void) | undefined;
    let disposed = false;
    let retries = 0;

    const run = (mode: { type: 'deal' } | 'bot' | 'request') => {
      if (disposed) return;
      const step: EggHostStep = typeof mode === 'string' ? mode : 'deal';
      const key = `${matchId}:${revision}:${step}`;
      if (inFlightKeyRef.current === key) return;
      window.clearTimeout(timer);
      inFlightKeyRef.current = key;
      void applyEggAction(matchId, ownerId, controllerId, revision, mode)
        .catch((error) => {
          if (disposed) return;
          const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
          if ((code === 'unavailable' || code === 'deadline-exceeded' || code === 'aborted') && retries < 3) {
            retries += 1;
            timer = window.setTimeout(() => run(mode), 1500);
          } else {
            onErrorRef.current(error, step);
          }
        })
        .finally(() => {
          if (inFlightKeyRef.current === key) inFlightKeyRef.current = null;
        });
    };

    if (phase === 'dealing' || turnSeatIsBot) {
      timer = window.setTimeout(
        () => run(phase === 'dealing' ? { type: 'deal' } : 'bot'),
        phase === 'dealing' ? 0 : BOT_DELAY_MS[botSpeed]
      );
    } else if (turnSeatId && turnSeatId !== ownerId) {
      stopRequest = watchEggRequest(
        matchId,
        turnSeatId,
        (request) => {
          if (request?.revision === revision) run('request');
        },
        (error) => onErrorRef.current(error, 'watch-request')
      );
    }

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      stopRequest?.();
    };
  }, [isEgg, cancelPending, matchId, ownerId, controllerId, revision, phase, turnIndex, turnSeatId, turnSeatIsBot, botSpeed]);
}
