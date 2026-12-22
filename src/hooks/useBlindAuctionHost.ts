import { useEffect, useRef } from 'react';
import { BLIND_REVEAL_DELAY_MS, type BlindState } from '../engines/blindauction';
import { applyBlindAction, watchBlindRequest } from '../services/blindauctionService';
import { BOT_DELAY_MS } from '../types/game';
import type { MatchDoc } from '../types/match';

export type BlindHostStep = 'roll' | 'advance' | 'bot' | 'request' | 'watch-request';

export function useBlindAuctionHost(
  match: MatchDoc | null,
  controllerId: string,
  onError: (error: unknown, step?: BlindHostStep) => void
) {
  const inFlightKeyRef = useRef<string | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const isBlind = Boolean(match && match.game === 'blindauction' && match.status === 'playing');
  const cancelPending = match?.cancelProposal?.status === 'pending';
  const matchId = isBlind ? match!.matchId : '';
  const ownerId = isBlind ? match!.ownerId : '';
  const revision = isBlind ? match!.revision : -1;
  const botSpeed = isBlind ? (match!.botSpeed ?? 'normal') : 'normal';
  const state = isBlind ? (match!.gameState as BlindState) : null;
  const phase = state?.phase ?? '';
  const turnIndex = state?.turnIndex ?? -1;
  const seat = isBlind && turnIndex >= 0 ? match!.seats[turnIndex] : undefined;
  const turnSeatId = seat?.id ?? '';
  const turnSeatIsBot = Boolean(seat?.isBot);

  useEffect(() => {
    if (!isBlind || cancelPending || !matchId || !ownerId || revision < 0) return;
    if (phase === 'summary' || phase === 'roundEnd') return;

    let timer: number | undefined;
    let stopRequest: (() => void) | undefined;
    let disposed = false;
    let retries = 0;

    const run = (mode: { type: 'roll' } | { type: 'advance' } | 'bot' | 'request') => {
      if (disposed) return;
      const step: BlindHostStep = typeof mode === 'string' ? mode : mode.type;
      const key = `${matchId}:${revision}:${step}`;
      if (inFlightKeyRef.current === key) return;
      window.clearTimeout(timer);
      inFlightKeyRef.current = key;
      void applyBlindAction(matchId, ownerId, controllerId, revision, mode)
        .catch((error) => {
          if (disposed) return;
          const code =
            typeof error === 'object' && error !== null && 'code' in error
              ? String(error.code)
              : '';
          if (
            (code === 'unavailable' || code === 'deadline-exceeded' || code === 'aborted') &&
            retries < 3
          ) {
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

    if (phase === 'rolling') {
      timer = window.setTimeout(() => run({ type: 'roll' }), 150);
    } else if (phase === 'revealing') {
      timer = window.setTimeout(() => run({ type: 'advance' }), BLIND_REVEAL_DELAY_MS);
    } else if (phase === 'bidding' && turnSeatIsBot) {
      timer = window.setTimeout(() => run('bot'), BOT_DELAY_MS[botSpeed]);
    } else if (phase === 'bidding' && turnSeatId && turnSeatId !== ownerId) {
      stopRequest = watchBlindRequest(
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
  }, [
    isBlind,
    cancelPending,
    matchId,
    ownerId,
    controllerId,
    revision,
    phase,
    turnIndex,
    turnSeatId,
    turnSeatIsBot,
    botSpeed,
  ]);
}
