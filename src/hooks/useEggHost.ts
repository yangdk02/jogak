import { useEffect } from 'react';
import { applyEggAction, watchEggRequest } from '../services/eggBoomService';
import { BOT_DELAY_MS } from '../types/game';
import type { MatchDoc } from '../types/match';
import type { EggState } from '../engines/eggBoom';

export function useEggHost(match: MatchDoc | null, controllerId: string, onError: (error: unknown) => void) {
  useEffect(() => {
    if (!match || match.game !== 'eggboom' || match.status !== 'playing' || match.cancelProposal?.status === 'pending') return;
    const state = match.gameState as EggState;
    if (state.phase === 'summary' || state.phase === 'roundEnd') return;
    let timer: number | undefined;
    let stopRequest: (() => void) | undefined;
    let disposed = false;
    let processing = false;
    const run = (mode: { type: 'deal' } | 'bot' | 'request') => {
      if (disposed || processing) return;
      window.clearTimeout(timer);
      processing = true;
      void applyEggAction(match.matchId, match.ownerId, controllerId, match.revision, mode).catch((error) => {
        if (disposed) return;
        const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : '';
        if (code === 'unavailable' || code === 'deadline-exceeded' || code === 'aborted') {
          timer = window.setTimeout(() => run(mode), 2000);
        } else onError(error);
      }).finally(() => { processing = false; });
    };
    const seat = match.seats[state.turnIndex];
    if (state.phase === 'dealing' || seat?.isBot) {
      timer = window.setTimeout(() => run(state.phase === 'dealing' ? { type: 'deal' } : 'bot'),
        state.phase === 'dealing' ? 0 : BOT_DELAY_MS[match.botSpeed ?? 'normal']);
    } else if (seat && seat.id !== match.ownerId) {
      stopRequest = watchEggRequest(match.matchId, seat.id, (request) => {
        if (request?.revision === match.revision) run('request');
      }, onError);
    }
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      stopRequest?.();
    };
  }, [match, controllerId, onError]);
}
