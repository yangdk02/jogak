import { GAME_META, GAME_TYPES } from '../types/game';
import { GameBanner, MonaEmoji, PixelLogo } from './PixelArt';

interface AuthGateProps {
  loading: boolean;
  signingIn: boolean;
  error: string | null;
  onSignIn: () => void;
}

export function AuthGate({ loading, signingIn, error, onSignIn }: AuthGateProps) {
  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
        <PixelLogo className="w-12 h-12" />
        <p className="font-pixel-display text-lg text-[#173758]">계정 정보를 확인하고 있습니다</p>
        <p className="text-xs text-[#4C6E91]">진행 중인 게임이 있으면 자동으로 이어집니다.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 overflow-y-auto px-scroll">
      <div className="w-full max-w-3xl space-y-6">
        <div className="px-panel p-6 flex flex-col items-center text-center gap-4">
          <PixelLogo className="w-14 h-14" />
          <h1 className="font-pixel-display text-2xl sm:text-3xl text-[#153452]">
            조각 시작하기
          </h1>

          <button
            type="button"
            disabled={signingIn}
            onClick={onSignIn}
            className="px-btn-gold h-12 px-7 text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
          >
            <MonaEmoji symbol="🔑" className="text-[12px]" />
            {signingIn ? '로그인 중...' : 'Google 계정으로 로그인'}
          </button>

          {error && <p className="text-xs font-bold text-[#991B1B]">{error}</p>}
        </div>

        <div className="game-marquee-viewport [container-type:inline-size] overflow-hidden w-full">
          <div className="flex w-max animate-game-marquee items-stretch">
            {[0, 1].map((copy) => (
              <div
                key={copy}
                aria-hidden={copy === 1 || undefined}
                className="flex shrink-0 items-stretch"
              >
                {GAME_TYPES.map((game) => {
                  const meta = GAME_META[game];
                  return (
                    <div
                      key={`${copy}-${game}`}
                      className="shrink-0 pr-3 w-[min(82cqi,260px)] md:w-[calc((100cqi+12px)/3)]"
                    >
                      <div className="px-panel-soft p-3 h-full flex flex-col gap-2">
                        <div className="border-2 border-[#3C668F] bg-[#A6D1F6] overflow-hidden">
                          <GameBanner game={game} className="w-full h-24 block object-cover" />
                        </div>
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                          <span className="font-pixel-display text-lg text-[#173758] whitespace-nowrap">{meta.name}</span>
                          <span className="text-[12px] text-[#4C6E91] tabular-nums whitespace-nowrap">{meta.playersLabel}</span>
                        </div>
                        <p className="text-xs text-[#3D6185] leading-relaxed">{meta.shortDesc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
