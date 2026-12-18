import { useEffect, useRef } from 'react';
import { AvatarSeason, AvatarSlot, AvatarStyle, sanitizeAvatarStyle } from '../types/avatar';
import { AvatarId } from '../types/game';

const INK = '#23324b';
const SEASON_PALETTE = {
  spring: { sky: '#d9eff2', hill: '#94c6a4', ground: '#c2dda1', accent: '#ef90ab', cloth: '#4b9f85', trim: '#ffd979' },
  summer: { sky: '#ace6f5', hill: '#3dabcc', ground: '#ffe2a5', accent: '#e2fbff', cloth: '#4574bd', trim: '#fff3ae' },
  autumn: { sky: '#f8d9a9', hill: '#bd6d57', ground: '#e7ac71', accent: '#dd694c', cloth: '#a54f56', trim: '#ffc771' },
  winter: { sky: '#b8cbe9', hill: '#8da9cb', ground: '#e8f5ff', accent: '#fff', cloth: '#596dc0', trim: '#acf0f4' },
};

const FUR: Record<AvatarId, [string, string]> = {
  cat: ['#f4bd72', '#fff1cc'],
  dog: ['#c38d66', '#ffe0b7'],
  rabbit: ['#e6dbf2', '#ffe6ec'],
  bear: ['#a97962', '#f4ca9f'],
  penguin: ['#506587', '#f7f6ec'],
  fox: ['#ec8555', '#fff1d3'],
};

type Rect = (color: string, x: number, y: number, width: number, height: number) => void;

function drawBackdrop(rect: Rect, season: AvatarSeason | null) {
  const palette = season ? SEASON_PALETTE[season] : { sky: '#dcebf0', hill: '#abc6d8', ground: '#cbdce2', accent: '#fff' };
  rect(palette.sky, 0, 0, 64, 74);
  rect('#ffffff21', 0, 19, 64, 18);
  rect('#ffffff18', 0, 28, 64, 11);
  rect(palette.accent, 4, 17, 10, 3);
  rect(palette.accent, 8, 15, 5, 3);
  rect(palette.accent, 50, 9, 11, 3);
  rect(palette.hill, 0, 42, 64, 20);
  rect(palette.hill, 0, 36, 13, 8);
  rect(palette.hill, 47, 34, 17, 10);
  rect(palette.ground, 0, 56, 64, 18);
  rect('#ffffff40', 0, 55, 64, 2);
  for (let i = 0; i < 21; i++) {
    const x = (i * 19 + 3) % 64;
    const y = 58 + (i * 7) % 15;
    rect(i % 2 ? '#ffffff66' : '#4d626b22', x, y, i % 3 ? 1 : 2, 0.5);
  }

  if (season === 'summer') {
    for (const y of [45, 49, 53]) {
      rect('#daf9fb', (y % 3) * 7, y, 14, 1);
      rect('#daf9fb', 45 - (y % 4) * 3, y, 11, 1);
    }
    rect('#efd18a', 4, 65, 8, 1);
    rect('#efd18a', 51, 61, 6, 1);
  } else if (season === 'winter') {
    for (const x of [3, 44, 57]) {
      rect('#627ba4', x, 42, 7, 10);
      rect('#fcffff', x - 1, 39, 9, 3);
      rect('#ffcf84', x + 2, 46, 2, 2);
      rect('#7897ba', x + 5, 43, 1, 9);
      rect('#ffedd1', x + 2.5, 46, 0.5, 2);
      rect('#d2e7ef', x - 1, 52, 10, 1);
    }
  } else if (season) {
    for (const x of [4, 51]) {
      rect('#8e6155', x + 3, 31, 3, 24);
      rect(palette.accent, x, 24, 9, 12);
      rect(palette.accent, x - 2, 28, 12, 5);
      rect('#fff0c7', x + 1, 25, 3, 2);
      rect('#49405a35', x + 5, 30, 4, 4);
      rect('#49405a35', x + 4, 38, 1, 16);
      for (let j = 0; j < 7; j++) {
        rect('#fff0c7aa', x + ((j * 3) % 8), 25 + j % 6, 1.5, 0.5);
      }
    }
    for (const x of [2, 13, 50, 59]) {
      rect(palette.accent, x, 62 + x % 7, 3, 2);
    }
  }
  rect('#65768b22', 14, 68, 36, 3);
  rect('#65768b44', 19, 67, 26, 3);
}

function drawFigure(rect: Rect, avatar: AvatarId, style: AvatarStyle, step: number, raisedProp: boolean) {
  const [fur, cheeks] = FUR[avatar];
  const outfit = style.outfit ? SEASON_PALETTE[style.outfit] : { cloth: '#6389ae', trim: '#f1ca78' };
  const flutter = step % 8 < 4 ? 0 : 2;

  rect(INK, 20, 53, 24, 11);
  rect('#486380', 22, 52, 20, 10);
  rect(INK, 20, 62, 10, 5);
  rect(INK, 34, 62, 10, 5);
  rect('#5e7288', 21, 64, 8, 2);
  rect('#5e7288', 35, 64, 8, 2);
  rect('#a7bdca', 22, 64, 4, 0.5);
  rect('#a7bdca', 36, 64, 4, 0.5);
  rect(outfit.trim, 21, 64, 7, 1);
  rect(outfit.trim, 36, 64, 7, 1);
  rect(INK, 18, 37, 29, 19);
  rect(INK, 19, 55, 27, 2);
  rect(outfit.cloth, 20, 38, 25, 17);
  rect(outfit.cloth, 19.5, 41, 1, 13);
  rect('#ffffff40', 21, 42, 2.5, 10);
  rect('#ffffff55', 21, 41, 3.5, 0.5);
  rect('#171a3d45', 42, 40, 3, 15);
  rect('#171a3d33', 20, 53, 25, 2);
  rect('#171a3d40', 32, 42, 1, 12);
  rect(INK, 15, 42, 5, 12);
  rect(INK, 45, 42, 5, 12);
  rect(outfit.cloth, 16, 43, 3, 5);
  rect(outfit.cloth, 46, 43, 3, 5);
  rect(outfit.trim, 16, 47, 3, 1.5);
  rect(outfit.trim, 46, 47, 3, 1.5);
  rect(fur, 16, 49, 4, 4);
  rect(fur, 45, 49, 4, 4);
  rect(outfit.trim, 21, 38, 21, 4);
  rect(outfit.trim, 26, 48, 3, 3);
  rect(outfit.trim, 36, 48, 3, 3);
  rect('#734b4c99', 26.5, 49.5, 2, 0.5);
  rect('#734b4c99', 36.5, 49.5, 2, 0.5);
  if (style.outfit) {
    for (const x of [22, 25, 28, 35, 38, 41]) rect(outfit.trim, x, 52, 1.5, 0.5);
    rect('#f5e9c488', 24, 44, 2, 0.5);
    rect('#f5e9c488', 39, 44, 2, 0.5);
  }
  if (style.outfit) {
    rect(INK, 40, 40 - flutter, 13, 5);
    rect(outfit.trim, 41, 41 - flutter, 11, 3);
    rect(outfit.cloth, 48, 40 - flutter, 2, 5);
  }

  if (avatar !== 'penguin') {
    const earHeight = avatar === 'rabbit' ? 12 : avatar === 'cat' || avatar === 'fox' ? 8 : 6;
    for (const x of [21, 37]) {
      rect(INK, x, 17 - earHeight, 7, earHeight + 3);
      rect(fur, x + 1, 18 - earHeight, 5, earHeight);
      rect('#e88f9d', x + 2, 20 - earHeight, 3, Math.max(2, earHeight - 3));
      rect('#fff0e299', x + 1.5, 19 - earHeight, 0.5, earHeight - 1);
      rect('#85446388', x + 4.5, 21 - earHeight, 1.5, earHeight - 3);
      if (avatar === 'dog') rect(fur, x === 21 ? 17 : 42, 18, 5, 11);
    }
  }
  rect(INK, 21, 15, 22, 25);
  rect(INK, 17, 20, 30, 15);
  rect(fur, 22, 16, 20, 22);
  rect(fur, 18, 21, 28, 13);
  rect('#fff3d666', 22, 17, 12, 1.5);
  rect('#fff3d655', 19, 22, 2, 7);
  rect('#542d4688', 43, 22, 1.5, 12);
  rect(cheeks, 21, 28, 22, 9);
  rect(cheeks, 23, 23, 5, 7);
  rect(cheeks, 36, 23, 5, 7);
  for (const x of [23.5, 36.5]) {
    rect('#714f61', x - 0.5, 23.5, 4.5, 0.75);
    rect(INK, x, 25, 4, 5);
    rect('#667c9c', x + 0.5, 28, 3, 1.5);
    rect('#fff', x + 0.5, 25.5, 1.5, 1.5);
    rect('#e3eff2', x + 2.5, 27, 0.5, 0.5);
  }
  rect(avatar === 'penguin' ? '#ec9b3d' : '#a75e70', 30, 30, 4, 2);
  rect('#e58c91', 20, 31, 3, 1);
  rect('#e58c91', 41, 31, 3, 1);
  rect('#bd7f85', 31.5, 32, 0.75, 2);
  rect('#bd7f85', 29.5, 34, 5, 0.5);
  if (avatar === 'cat' || avatar === 'fox') {
    for (const y of [31.5, 33]) {
      rect('#a77565', 19, y, 3.5, 0.5);
      rect('#a77565', 41.5, y, 3.5, 0.5);
    }
    rect('#ad705455', 30, 18.5, 1.5, 3.5);
    rect('#ad705455', 33, 18.5, 1.5, 3);
  }

  if (style.hat) {
    const { cloth, trim } = SEASON_PALETTE[style.hat];
    const wide = style.hat === 'summer' ? 4 : 0;
    rect(INK, 19 - wide, 14, 26 + wide * 2, 5);
    rect(trim, 20 - wide, 15, 24 + wide * 2, 3);
    rect(INK, 24, 8, 17, 7);
    rect(cloth, 25, 9, 15, 5);
    rect('#ffffff75', 26, 9.5, 9, 0.5);
    rect('#101b3755', 37, 10, 2, 4);
    for (let i = 0; i < 7; i++) rect('#596b8155', 23 + i * 3, 16.5, 1, 0.5);
    if (style.hat === 'winter') rect(trim, 30, 5, 5, 4);
    if (style.hat === 'spring') rect('#f8a8b6', 39, 9, 4, 4);
    if (style.hat === 'autumn') rect(trim, 27, 7, 8, 2);
  }

  if (style.prop) {
    const { cloth, trim } = SEASON_PALETTE[style.prop];
    const x = raisedProp ? 44 : 49;
    const y = raisedProp ? 29 : 50;
    rect(INK, x + 2, y - 3, 5, 4);
    rect(INK, x, y, 9, 12);
    rect(cloth, x + 1, y + 1, 7, 10);
    rect(trim, x + 2, y + 3, 5, 5);
    rect('#ffffff88', x + 2, y + 2, 3, 0.5);
    rect('#39436088', x + 7, y + 2, 1, 8);
    if (style.prop === 'spring') rect(cloth, x + 7, y - 1, 5, 4);
    if (style.prop === 'summer' || style.prop === 'winter') rect('#fff7c3', x + 4, y + 3, 2, 3);
  }
}

function drawScene(ctx: CanvasRenderingContext2D, avatar: AvatarId, style: AvatarStyle, x: number, y: number, raisedProp: boolean, step: number) {
  ctx.setTransform(2, 0, 0, 2, -2 * x, -2 * y);
  const rect: Rect = (color, x, y, width, height) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  drawBackdrop(rect, style.background);
  drawFigure(rect, avatar, style, step, raisedProp);
  if (style.effect) {
    const color = SEASON_PALETTE[style.effect].accent;
    for (let i = 0; i < 13; i++) {
      const x = (i * 17 + Math.floor(step * (style.effect === 'winter' ? 0.4 : 1.1))) % 64;
      const y = (i * 23 + step * (1 + i % 2)) % 74;
      rect(color, x, y, i % 3 === 0 ? 3 : 2, 2);
      if (style.effect === 'winter' && i % 3 === 0) rect(color, x + 1, y - 1, 1, 4);
    }
  }
}

export function AvatarScene({
  avatar,
  style,
  mode = 'full',
  focus,
  animate = true,
  decorative = false,
  className = '',
}: {
  avatar: AvatarId;
  style?: AvatarStyle;
  mode?: 'portrait' | 'full';
  focus?: AvatarSlot;
  animate?: boolean;
  decorative?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const portrait = mode === 'portrait';
  const x = portrait ? 12 : focus === 'hat' || focus === 'outfit' ? 14 : focus === 'prop' ? 29 : 0;
  const y = portrait ? 2 : focus === 'hat' ? 3 : focus === 'outfit' ? 29 : focus === 'prop' ? 30 : 0;
  const closeUp = portrait || x > 0;

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const layers = sanitizeAvatarStyle(style);
    let step = 0;
    const raisedProp = portrait || focus === 'prop';
    const draw = () => drawScene(ctx, avatar, layers, x, y, raisedProp, step++);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number | undefined;
    const update = () => {
      window.clearInterval(timer);
      drawScene(ctx, avatar, layers, x, y, raisedProp, 0);
      if (animate && (layers.effect || layers.outfit) && !reducedMotion.matches && !document.hidden) {
        timer = window.setInterval(draw, 95);
      }
    };
    update();
    reducedMotion.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      reducedMotion.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [avatar, style, portrait, focus, x, y, animate]);

  return (
    <canvas
      ref={canvasRef}
      width={closeUp ? (focus === 'prop' ? 68 : 80) : 128}
      height={closeUp ? 80 : 148}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : portrait ? '아바타 초상화' : '아바타 전신'}
      className={`block max-w-full shrink-0 border-2 border-[#456C91] [image-rendering:pixelated] ${className}`}
    />
  );
}
