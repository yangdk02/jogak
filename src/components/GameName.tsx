import { GAME_META, type GameType } from '../types/game';

export function GameName({ game }: { game: GameType }) {
  return <span className="inline-block whitespace-nowrap">{GAME_META[game].name}</span>;
}

export function GameNamedText({ game, text }: { game: GameType; text: string }) {
  const name = GAME_META[game].name;
  const start = text.indexOf(name);
  if (start === -1) return text;
  return <>{text.slice(0, start)}<GameName game={game} />{text.slice(start + name.length)}</>;
}
