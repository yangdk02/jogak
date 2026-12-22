import { PixelCanvas, pixelLine, rect, type Paint, type Point } from '../PixelCanvas';

export const YUT_MAJOR_NODES = new Set([0, 5, 10, 15, 22]);
export const YUT_NODES = [
  [90,90],[90,74],[90,58],[90,42],[90,26],[90,10],[74,10],[58,10],[42,10],[26,10],
  [10,10],[10,26],[10,42],[10,58],[10,74],[10,90],[26,90],[42,90],[58,90],[74,90],
  [77,23],[64,36],[50,50],[36,64],[23,77],[23,23],[36,36],[64,64],[77,77],
];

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
    if (from[0] !== to[0] && from[1] !== to[1]) {
      pixelLine(ctx, cut.outline, [from[0] + 1, from[1]], [to[0] + 1, to[1]]);
    }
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

function paintBanner(ctx: CanvasRenderingContext2D) {
  rect(ctx, '#a9cbb7', 0, 0, 160, 80);
  rect(ctx, '#8eb4a0', 0, 59, 160, 21);
  rect(ctx, '#c1d9c1', 0, 58, 160, 2);
  rect(ctx, '#d2e4cd', 12, 9, 136, 2);
  const layer = document.createElement('canvas');
  layer.width = layer.height = 256;
  const texture = layer.getContext('2d');
  if (!texture) return;
  ctx.imageSmoothingEnabled = false;
  paintBoard(texture);
  ctx.drawImage(layer, 15, 7, 66, 66);

  YUT_NODES.forEach(([x,y], index) => {
    const px = 15 + Math.round(x * .66), py = 7 + Math.round(y * .66);
    const major = YUT_MAJOR_NODES.has(index);
    const radius = major ? 2 : 1;
    rect(ctx, '#986940', px - radius, py - radius, radius * 2 + 1, radius * 2 + 1);
    rect(ctx, '#f7dfb5', px - radius + 1, py - radius + 1, radius * 2 - 1, radius * 2 - 1);
  });
  rect(ctx, '#813c37', 41, 35, 8, 8);
  rect(ctx, '#dc665b', 40, 37, 10, 4);
  rect(ctx, '#ffd0a4', 42, 36, 5, 2);
  rect(ctx, '#284c66', 69, 49, 8, 8);
  rect(ctx, '#5388a5', 70, 50, 6, 5);
  rect(ctx, '#acdce6', 71, 50, 4, 2);

  [[97, 43, -.27], [113, 37, .12], [130, 38, -.18], [145, 42, .24]].forEach(([x, y, angle], i) => {
    paintStick(texture, i !== 2, i === 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(layer, 0, 0, 20, 64, -6, -23, 12, 46);
    ctx.restore();
  });
  rect(ctx, '#eff4d1', 107, 15, 3, 1);
  rect(ctx, '#eff4d1', 108, 14, 1, 3);
  rect(ctx, '#eff4d1', 136, 68, 5, 1);
  rect(ctx, '#eff4d1', 138, 66, 1, 5);
}

export function PixelYutBanner({ className }: { className?: string }) {
  return <div className={`overflow-hidden bg-[#a9cbb7] ${className ?? ''}`}>
    <PixelCanvas width={160} height={80} paint={paintBanner} className="block h-full w-full object-contain [image-rendering:pixelated]" />
  </div>;
}

export function PixelYutStick({ marked, flat }: { marked: boolean; flat: boolean }) {
  return (
    <span className={`yut-stick ${flat ? 'yut-stick-flat' : ''}`}>
      <PixelCanvas width={20} height={64} paint={paintBark} className="yut-stick-face" />
      <PixelCanvas width={20} height={64} paint={marked ? paintMarked : paintCut} className="yut-stick-face yut-stick-cut" />
    </span>
  );
}
