import { OverflowText } from './OverflowText';
import { useMemo, useState } from 'react';
import { GAME_META, GAME_TYPES, GameType, LeaderboardEntry } from '../types/game';
import { sound } from '../utils/sound';
import { MonaEmoji, PixelAvatar, PixelIcon } from './PixelArt';

type RankTab = 'overall' | GameType;

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  onInspectUser: (entry: LeaderboardEntry) => void;
}

function pct(wins: number, games: number): string {
  if (games === 0) return '0%';
  return `${Math.round((wins / games) * 100)}%`;
}

function totalWins(e: LeaderboardEntry): number {
  return (
    e.stats.daifugo.wins +
    e.stats.doudizhu.landlordWins +
    e.stats.doudizhu.farmerWins +
    e.stats.yacht.wins +
    (e.stats.onecard?.wins ?? 0) + (e.stats.yut?.wins ?? 0) + (e.stats.eggboom?.wins ?? 0) + (e.stats.blindauction?.wins ?? 0)
  );
}

function totalGames(e: LeaderboardEntry): number {
  return (
    e.stats.daifugo.games +
    e.stats.doudizhu.games +
    e.stats.yacht.games +
    (e.stats.onecard?.games ?? 0) + (e.stats.yut?.games ?? 0) + (e.stats.eggboom?.games ?? 0) + (e.stats.blindauction?.games ?? 0)
  );
}

function overallScore(e: LeaderboardEntry): number {
  return (
    e.stats.doudizhu.rating +
    e.stats.daifugo.wins * 24 +
    e.stats.daifugo.revolutions * 15 +
    e.stats.yacht.bestScore * 2 +
    e.stats.yacht.yachtCount * 30 +
    (e.stats.onecard?.wins ?? 0) * 20 +
    (e.stats.blindauction?.wins ?? 0) * 22 +
    (e.stats.blindauction?.successfulCalls ?? 0) * 3
  );
}

export function LeaderboardView({ entries, onInspectUser }: LeaderboardViewProps) {
  const [tab, setTab] = useState<RankTab>('overall');

  const sorted = useMemo(() => {
    const copy = [...entries];
    copy.sort((a, b) => {
      if (tab === 'overall') return overallScore(b) - overallScore(a);
      if (tab === 'daifugo') {
        if (b.stats.daifugo.wins !== a.stats.daifugo.wins) return b.stats.daifugo.wins - a.stats.daifugo.wins;
        return b.stats.daifugo.bestStreak - a.stats.daifugo.bestStreak;
      }
      if (tab === 'doudizhu') return b.stats.doudizhu.rating - a.stats.doudizhu.rating;
      if (tab === 'yut' || tab === 'eggboom') return (b.stats[tab]?.wins ?? 0) - (a.stats[tab]?.wins ?? 0);
      if (tab === 'blindauction') {
        const ba = b.stats.blindauction;
        const aa = a.stats.blindauction;
        const bw = ba?.wins ?? 0;
        const aw = aa?.wins ?? 0;
        if (bw !== aw) return bw - aw;
        const br = (ba?.games ?? 0) >= 3 ? bw / (ba?.games ?? 1) : -1;
        const ar = (aa?.games ?? 0) >= 3 ? aw / (aa?.games ?? 1) : -1;
        if (br !== ar) return br - ar;
        return (ba?.successfulCalls ?? 0) - (aa?.successfulCalls ?? 0);
      }
      if (tab === 'onecard') {
        const bw = b.stats.onecard?.wins ?? 0;
        const aw = a.stats.onecard?.wins ?? 0;
        if (bw !== aw) return bw - aw;
        return (b.stats.onecard?.oneCardCalls ?? 0) - (a.stats.onecard?.oneCardCalls ?? 0);
      }
      if (b.stats.yacht.bestScore !== a.stats.yacht.bestScore) return b.stats.yacht.bestScore - a.stats.yacht.bestScore;
      return b.stats.yacht.yachtCount - a.stats.yacht.yachtCount;
    });
    return copy;
  }, [entries, tab]);

  const top3 = sorted.slice(0, 3);
  const myIndex = sorted.findIndex((e) => e.isMe);

  const primaryMetric = (e: LeaderboardEntry): string => {
    if (tab === 'overall') return `${overallScore(e).toLocaleString()}점`;
    if (tab === 'daifugo') return `대부호 ${e.stats.daifugo.wins}회 · ${e.stats.daifugo.bestStreak}연승`;
    if (tab === 'doudizhu') return `실력 점수 ${e.stats.doudizhu.rating}`;
    if (tab === 'yut' || tab === 'eggboom') return `승리 ${e.stats[tab]?.wins ?? 0}회`;
    if (tab === 'blindauction') return `우승 ${e.stats.blindauction?.wins ?? 0}회 · 적발 ${e.stats.blindauction?.successfulCalls ?? 0}회`;
    if (tab === 'onecard') return `승리 ${e.stats.onecard?.wins ?? 0}회 · 원카드 ${e.stats.onecard?.oneCardCalls ?? 0}회`;
    return `최고 ${e.stats.yacht.bestScore}점 · 요트 ${e.stats.yacht.yachtCount}회`;
  };

  return (
    <div className="flex flex-col gap-4 h-full min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PixelIcon name="trophy" className="w-6 h-6" />
          <h1 className="font-pixel-display text-2xl text-[#173758]">리더보드</h1>
          {myIndex >= 0 && (
            <span className="text-xs text-[#446A8F] tabular-nums ml-1">
              내 순위 {myIndex + 1}위
            </span>
          )}
        </div>

        <select
          aria-label="리더보드 종목"
          className="px-input px-select h-8 text-xs"
          value={tab}
          onChange={(event) => {
            sound.play('click');
            setTab(event.target.value as RankTab);
          }}
        >
          <option value="overall">종합</option>
          {GAME_TYPES.map((game) => <option key={game} value={game}>{GAME_META[game].name}</option>)}
        </select>
      </div>

      {/* Top 3 Podium */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3" aria-label="상위 3위">
        {top3.map((entry, idx) => {
          const rankColors = [
            'bg-[#FFF9E6] border-[#C58A16]',
            'bg-[#F4F7FA] border-[#6A849E]',
            'bg-[#FDF3EB] border-[#A86B3E]',
          ];
          const rankLabels = ['1위', '2위', '3위'];
          const rankMedals = ['🥇', '🥈', '🥉'];
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onInspectUser(entry)}
              className={`border-2 p-3 flex items-center gap-3 text-left shadow-[inset_2px_2px_0_#FFFFFF] hover:brightness-[0.98] ${rankColors[idx]}`}
            >
              <PixelAvatar avatar={entry.avatar} className="w-12 h-12" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#6E4A08] tabular-nums">
                  <MonaEmoji symbol={rankMedals[idx]} className="text-[24px]" />
                  <span>{rankLabels[idx]}</span>
                </div>
                <OverflowText as="p" className="text-sm font-bold text-[#143352] mt-0.5">
                  {entry.nickname}
                  {entry.isMe ? ' (나)' : ''}
                </OverflowText>
                <p className="text-xs text-[#3C6084] tabular-nums mt-0.5">
                  {primaryMetric(entry)}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Ranking Table */}
      <section className="px-subwindow flex-1 min-h-0 overflow-auto px-scroll bg-white">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 bg-[#E6F3FE] border-b-2 border-[#8CB5DC] text-[#2B4F74]">
            <tr>
              <th className="py-2.5 pl-3 pr-2 w-14 text-center whitespace-nowrap">순위</th>
              <th className="py-2.5 px-2 whitespace-nowrap">플레이어</th>
              {tab === 'overall' && (
                <>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">총 승리</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">승률</th>
                  <th className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">종합 점수</th>
                </>
              )}
              {tab === 'daifugo' && (
                <>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">대부호(1등)</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">최대 연속 유지</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">혁명 성공</th>
                  <th className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">승률</th>
                </>
              )}
              {tab === 'doudizhu' && (
                <>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">지주 승률</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">소작농 승률</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">폭탄 사용</th>
                  <th className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">실력 점수</th>
                </>
              )}
              {tab === 'yacht' && (
                <>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">판수</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">평균 점수</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">요트 달성</th>
                  <th className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">역대 최고점</th>
                </>
              )}
              {tab === 'onecard' && (
                <>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">승리</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">원카드 선언</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">파산</th>
                  <th className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">승률</th>
                </>
              )}
              {(tab === 'yut' || tab === 'eggboom') && (
                <>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">판수</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">승리</th>
                  <th className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">승률</th>
                </>
              )}
              {tab === 'blindauction' && (
                <>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">우승</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">감정 적발</th>
                  <th className="py-2.5 px-2 text-right whitespace-nowrap">블러프 방어</th>
                  <th className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">승률</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D7E9FA] tabular-nums">
            {sorted.map((entry, idx) => (
              <tr
                key={entry.id}
                className={entry.isMe ? 'bg-[#DDF0FF] font-bold' : 'hover:bg-[#F3F9FF]'}
              >
                <td className="py-2.5 pl-3 pr-2 text-center font-bold text-[#2B5075]">
                  {idx + 1}
                </td>
                <td className="py-2.5 px-2">
                  <button
                    type="button"
                    onClick={() => onInspectUser(entry)}
                    className="inline-flex items-center gap-2 bg-transparent border-0 p-0 text-left hover:underline"
                  >
                    <PixelAvatar avatar={entry.avatar} className="w-6 h-6" />
                    <span className="text-[#163656]">
                      {entry.nickname}
                      {entry.isMe ? ' (나)' : ''}
                    </span>
                  </button>
                </td>
                {tab === 'overall' && (
                  <>
                    <td className="py-2.5 px-2 text-right">{totalWins(entry)}승</td>
                    <td className="py-2.5 px-2 text-right">{pct(totalWins(entry), totalGames(entry))}</td>
                    <td className="py-2.5 pl-2 pr-3 text-right font-bold text-[#1A4B7C]">
                      {overallScore(entry).toLocaleString()}
                    </td>
                  </>
                )}
                {tab === 'daifugo' && (
                  <>
                    <td className="py-2.5 px-2 text-right font-bold text-[#1A4B7C]">
                      {entry.stats.daifugo.wins}회
                    </td>
                    <td className="py-2.5 px-2 text-right">{entry.stats.daifugo.bestStreak}연승</td>
                    <td className="py-2.5 px-2 text-right">{entry.stats.daifugo.revolutions}회</td>
                    <td className="py-2.5 pl-2 pr-3 text-right">
                      {pct(entry.stats.daifugo.wins, entry.stats.daifugo.games)}
                    </td>
                  </>
                )}
                {tab === 'doudizhu' && (
                  <>
                    <td className="py-2.5 px-2 text-right">
                      {pct(entry.stats.doudizhu.landlordWins, entry.stats.doudizhu.landlordGames)}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      {pct(entry.stats.doudizhu.farmerWins, entry.stats.doudizhu.farmerGames)}
                    </td>
                    <td className="py-2.5 px-2 text-right">{entry.stats.doudizhu.bombsUsed}회</td>
                    <td className="py-2.5 pl-2 pr-3 text-right font-bold text-[#1A4B7C]">
                      {entry.stats.doudizhu.rating}
                    </td>
                  </>
                )}
                {tab === 'yacht' && (
                  <>
                    <td className="py-2.5 px-2 text-right">{entry.stats.yacht.games}판</td>
                    <td className="py-2.5 px-2 text-right">
                      {entry.stats.yacht.games > 0
                        ? Math.round(entry.stats.yacht.totalScore / entry.stats.yacht.games)
                        : 0}점
                    </td>
                    <td className="py-2.5 px-2 text-right">{entry.stats.yacht.yachtCount}회</td>
                    <td className="py-2.5 pl-2 pr-3 text-right font-bold text-[#1A4B7C]">
                      {entry.stats.yacht.bestScore}점
                    </td>
                  </>
                )}
                {(tab === 'yut' || tab === 'eggboom') && (
                  <>
                    <td className="py-2.5 px-2 text-right">{entry.stats[tab]?.games ?? 0}회</td>
                    <td className="py-2.5 px-2 text-right">{entry.stats[tab]?.wins ?? 0}회</td>
                    <td className="py-2.5 pl-2 pr-3 text-right">{pct(entry.stats[tab]?.wins ?? 0, entry.stats[tab]?.games ?? 0)}</td>
                  </>
                )}
                {tab === 'blindauction' && (
                  <>
                    <td className="py-2.5 px-2 text-right font-bold text-[#1A4B7C]">
                      {entry.stats.blindauction?.wins ?? 0}회
                    </td>
                    <td className="py-2.5 px-2 text-right">{entry.stats.blindauction?.successfulCalls ?? 0}회</td>
                    <td className="py-2.5 px-2 text-right">{entry.stats.blindauction?.bluffSurvivals ?? 0}회</td>
                    <td className="py-2.5 pl-2 pr-3 text-right">
                      {pct(entry.stats.blindauction?.wins ?? 0, entry.stats.blindauction?.games ?? 0)}
                    </td>
                  </>
                )}
                {tab === 'onecard' && (
                  <>
                    <td className="py-2.5 px-2 text-right font-bold text-[#1A4B7C]">
                      {entry.stats.onecard?.wins ?? 0}회
                    </td>
                    <td className="py-2.5 px-2 text-right">{entry.stats.onecard?.oneCardCalls ?? 0}회</td>
                    <td className="py-2.5 px-2 text-right">{entry.stats.onecard?.bankrupted ?? 0}회</td>
                    <td className="py-2.5 pl-2 pr-3 text-right">
                      {pct(entry.stats.onecard?.wins ?? 0, entry.stats.onecard?.games ?? 0)}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
