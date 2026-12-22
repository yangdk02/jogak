import { PixelCanvas, pixelLine, rect } from './PixelCanvas';

function spark(ctx: CanvasRenderingContext2D, x: number, y: number, color = '#fff3ba') {
  rect(ctx, color, x - 3, y, 7, 1);
  rect(ctx, color, x, y - 3, 1, 7);
}

function card(ctx: CanvasRenderingContext2D, x: number, y: number, suit: 'heart' | 'ace' | 'seven', gold = false) {
  rect(ctx, '#27445e', x + 2, y, 28, 2);
  rect(ctx, '#27445e', x, y + 2, 32, 43);
  rect(ctx, '#27445e', x + 2, y + 45, 28, 2);
  rect(ctx, gold ? '#eab754' : '#eef7ff', x + 2, y + 2, 28, 43);
  rect(ctx, '#fcfbf5', x + 4, y + 4, 24, 38);
  rect(ctx, '#d4e5f0', x + 5, y + 38, 22, 3);
  const color = suit === 'ace' ? '#28405f' : '#c74551';
  if (suit === 'ace') {
    rect(ctx, color, x + 13, y + 12, 6, 3);
    rect(ctx, color, x + 10, y + 15, 3, 16);
    rect(ctx, color, x + 19, y + 15, 3, 16);
    rect(ctx, color, x + 13, y + 22, 6, 3);
  } else if (suit === 'seven') {
    rect(ctx, color, x + 10, y + 11, 13, 3);
    for (let i = 0; i < 15; i++) rect(ctx, color, x + 20 - Math.floor(i / 2), y + 14 + i, 3);
    rect(ctx, '#ee8b82', x + 10, y + 11, 11);
  } else {
    rect(ctx, color, x + 9, y + 16, 5, 3);
    rect(ctx, color, x + 18, y + 16, 5, 3);
    rect(ctx, color, x + 8, y + 19, 16, 5);
    rect(ctx, color, x + 10, y + 24, 12, 2);
    rect(ctx, color, x + 12, y + 26, 8, 2);
    rect(ctx, color, x + 14, y + 28, 4, 2);
    rect(ctx, '#f5a6a1', x + 10, y + 19, 3, 2);
  }
  rect(ctx, color, x + 6, y + 6, 3, 4);
  rect(ctx, color, x + 23, y + 34, 3, 4);
}

function paintOneCard(ctx: CanvasRenderingContext2D) {
  rect(ctx, '#347971', 0, 0, 160, 80);
  rect(ctx, '#2b5f5a', 0, 59, 160, 21);
  rect(ctx, '#83b8a8', 0, 58, 160);
  for (let x = 8; x < 151; x += 8) rect(ctx, '#629d91', x, 8, 4);
  rect(ctx, '#173c45', 23, 63, 57, 4);
  for (const offset of [6, 3, 0]) {
    rect(ctx, '#1a4550', 28 + offset, 25 + offset, 29, 36);
    rect(ctx, '#accbd0', 30 + offset, 27 + offset, 25, 32);
    rect(ctx, '#547f9d', 32 + offset, 29 + offset, 21, 28);
  }
  for (let y = 32; y < 56; y += 5) for (let x = 35; x < 51; x += 5) rect(ctx, '#7ca5be', x + y % 2, y, 2, 2);
  card(ctx, 68, 16, 'seven', true);

  rect(ctx, '#253b52', 108, 12, 34, 26);
  rect(ctx, '#ffefbe', 110, 14, 30, 22);
  rect(ctx, '#253b52', 111, 37, 9, 3);
  rect(ctx, '#253b52', 111, 40, 4, 3);
  rect(ctx, '#ba5950', 117, 19, 8, 3);
  rect(ctx, '#ba5950', 122, 21, 3, 11);
  rect(ctx, '#ba5950', 117, 30, 11, 3);
  rect(ctx, '#ba5950', 132, 19, 3, 8);
  rect(ctx, '#ba5950', 132, 30, 3, 3);
  spark(ctx, 118, 53);
  spark(ctx, 60, 14, '#b9ddd2');
}

function paintEggBoom(ctx: CanvasRenderingContext2D) {
  rect(ctx, '#b2d7ed', 0, 0, 160, 80);
  rect(ctx, '#a1c9e5', 10, 0, 20, 15);
  rect(ctx, '#a1c9e5', 134, 0, 17, 13);
  rect(ctx, '#7faecb', 0, 58, 160, 22);
  rect(ctx, '#c5e3ee', 0, 57, 160);
  rect(ctx, '#648cae', 17, 66, 126, 3);
  card(ctx, 25, 18, 'heart');
  card(ctx, 103, 18, 'ace', true);

  // A stepped shell silhouette gives the egg highlights even at thumbnail size.
  const halves = [4, 8, 11, 13, 15, 16, 17, 17, 17, 16, 14, 11, 7];
  halves.forEach((half, i) => {
    const y = 12 + i * 4;
    rect(ctx, '#694838', 80 - half - 1, y, half * 2 + 2, 4);
    rect(ctx, '#f1ba71', 80 - half + 1, y + 1, half * 2 - 2, 3);
    if (i < 11) rect(ctx, '#ffe5b5', 80 - half + 2, y + 1, Math.max(2, half), 3);
  });
  rect(ctx, '#fff7da', 73, 20, 5, 4);
  rect(ctx, '#fff7da', 71, 24, 4, 3);
  const crack = [[64, 38], [73, 34], [78, 41], [85, 34], [90, 39], [96, 35]] as const;
  crack.slice(1).forEach((point, i) => {
    pixelLine(ctx, '#d58c49', [crack[i][0], crack[i][1] + 1], [point[0], point[1] + 1]);
    pixelLine(ctx, '#80513b', crack[i], point);
  });
  spark(ctx, 60, 12);
  spark(ctx, 100, 10);
  spark(ctx, 145, 28);
  rect(ctx, '#d87949', 61, 52, 3, 2);
  rect(ctx, '#f6cd8b', 97, 50, 4, 2);
  rect(ctx, '#fff1ca', 95, 13, 2, 2);
}

export function CardGameBanner({ game, className }: { game: 'onecard' | 'eggboom'; className?: string }) {
  return <div className={`overflow-hidden ${game === 'onecard' ? 'bg-[#347971]' : 'bg-[#b2d7ed]'} ${className ?? ''}`}>
    <PixelCanvas width={160} height={80} paint={game === 'onecard' ? paintOneCard : paintEggBoom}
      className="block h-full w-full object-contain [image-rendering:pixelated]" />
  </div>;
}
