import { useEffect, useRef } from 'react';

type Paint = (ctx: CanvasRenderingContext2D) => void;
type Point = readonly [number, number];

function PixelCanvas({ width, height, paint, className }: { width: number; height: number; paint: Paint; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) paint(ctx);
  }, [paint]);
  return <canvas ref={ref} width={width} height={height} className={className} aria-hidden="true" />;
}

function rect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function pixelLine(ctx: CanvasRenderingContext2D, color: string, from: Point, to: Point) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (let i = 0; i <= steps; i++) rect(ctx, color,
    Math.round(from[0] + dx * i / steps), Math.round(from[1] + dy * i / steps), 1);
}

const WOOD = {
  cut: { outline: '#896345', edge: '#bd9466', bevel: '#d8ae77', face: '#e7c796', light: '#f3dab2', grain: '#dcb987' },
  bark: { outline: '#684732', edge: '#845738', bevel: '#9e6b43', face: '#b78256', light: '#cc9868', grain: '#ad784f' },
};

function paintBoard(ctx: CanvasRenderingContext2D) {
  const { bark, cut } = WOOD;
  rect(ctx, bark.outline, 0, 0, 256, 256);
  rect(ctx, bark.face, 3, 3, 250, 250);
  rect(ctx, bark.light, 3, 3, 250, 3);
  rect(ctx, bark.edge, 6, 250, 247, 3);
  rect(ctx, bark.outline, 16, 16, 224, 224);
  rect(ctx, cut.bevel, 18, 18, 220, 220);
  rect(ctx, cut.face, 20, 20, 216, 216);
  const grain = ['#e2bd8b', cut.grain, '#efcfa4', '#edc99a'];
  for (let i = 0; i < 230; i++) {
    const x = 21 + (i * 53 + (i % 9) * 7) % 206;
    const y = 22 + (i * 31 + (i % 11) * 13) % 211;
    rect(ctx, grain[i % grain.length], x, y, Math.min(235 - x, 3 + (i * 3) % 13));
    if (i % 7 === 0) rect(ctx, cut.light, x + 1, y + 1, 3);
  }
  for (let i = 0; i < 65; i++) {
    const x = 10 + i * 17 % 231;
    rect(ctx, i % 2 ? bark.light : bark.grain, x, 8 + i % 5, 3 + i % 8);
    rect(ctx, i % 2 ? bark.light : bark.grain, 8 + i % 5, x, 1, 3 + i % 8);
    rect(ctx, bark.bevel, x, 241 + i % 6, 5);
    rect(ctx, bark.light, 241 + i % 6, x, 1, 5);
  }
  const routes: [Point, Point][] = [
    [[26, 26], [230, 26]], [[230, 26], [230, 230]], [[230, 230], [26, 230]],
    [[26, 230], [26, 26]], [[26, 26], [230, 230]], [[230, 26], [26, 230]],
  ];
  for (const [from, to] of routes) {
    pixelLine(ctx, cut.light, [from[0] + 1, from[1] + 1], [to[0] + 1, to[1] + 1]);
    pixelLine(ctx, cut.outline, from, to);
  }
}

function paintStick(ctx: CanvasRenderingContext2D, flat: boolean, marked = false) {
  ctx.clearRect(0, 0, 20, 64);
  const finish = flat ? WOOD.cut : WOOD.bark;
  for (let y = 0; y < 64; y++) {
    const dist = Math.min(y, 63 - y), inset = dist < 2 ? 6 - dist * 2 : dist < 5 ? 3 : dist < 8 ? 2 : 1;
    rect(ctx, finish.outline, inset, y, 20 - inset * 2);
    if (dist > 0) {
      rect(ctx, finish.edge, inset + 1, y, 18 - inset * 2);
      if (dist < 3) {
        rect(ctx, finish.bevel, inset + 2, y, 15 - inset * 2);
        continue;
      }
      rect(ctx, finish.bevel, inset + 2, y, 16 - inset * 2);
      rect(ctx, finish.face, inset + 2, y, (flat ? 14 : 12) - inset * 2);
      rect(ctx, finish.light, inset + 2, y, dist > 6 ? 2 : 1);
    }
  }
  rect(ctx, finish.light, 7, 4, 6);
  rect(ctx, finish.edge, 6, 59, 8);
  rect(ctx, finish.grain, 9, 10, 1, 15);
  rect(ctx, finish.grain, 10, 25, 1, 4);
  rect(ctx, finish.grain, 12, 39, 1, 15);
  if (marked) {
    pixelLine(ctx, '#9b4934', [7, 29], [12, 34]);
    pixelLine(ctx, '#9b4934', [12, 29], [7, 34]);
  }
}

const paintBark: Paint = (ctx) => paintStick(ctx, false);
const paintCut: Paint = (ctx) => paintStick(ctx, true);
const paintMarked: Paint = (ctx) => paintStick(ctx, true, true);

export function PixelYutBoard() {
  return <PixelCanvas width={256} height={256} paint={paintBoard} className="yut-board-surface" />;
}

export function PixelYutStick({ marked, flat }: { marked: boolean; flat: boolean }) {
  return (
    <span className={`yut-stick ${flat ? 'yut-stick-flat' : ''}`}>
      <PixelCanvas width={20} height={64} paint={paintBark} className="yut-stick-face" />
      <PixelCanvas width={20} height={64} paint={marked ? paintMarked : paintCut} className="yut-stick-face yut-stick-cut" />
    </span>
  );
}
