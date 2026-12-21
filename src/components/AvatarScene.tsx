import { useEffect, useRef } from 'react';
import { AvatarSeason, AvatarSlot, AvatarStyle, sanitizeAvatarStyle } from '../types/avatar';
import { AvatarId } from '../types/game';

const SCENE_W = 120;
const SCENE_H = 160;
const ASSET_BASE = '/assets/avatars';
const ASSET_VER = '?v=3';

const SPECIES_LAYOUT: Record<AvatarId, { neckY: number }> = {
  cat: { neckY: 90 },
  dog: { neckY: 90 },
  rabbit: { neckY: 92 },
  bear: { neckY: 89 },
  penguin: { neckY: 90 },
  fox: { neckY: 90 },
};

const OUTFIT_LAYOUT: Record<AvatarSeason, { w: number; dx: number; dy: number; headOver: boolean }> = {
  spring: { w: 59, dx: 0, dy: -1, headOver: true },
  summer: { w: 57, dx: 0, dy: -1, headOver: true },
  autumn: { w: 57, dx: 0, dy: -2, headOver: true },
  winter: { w: 58, dx: 0, dy: -2, headOver: false },
};

const HAT_RIM_OFFSET: Record<AvatarSeason, number> = {
  spring: 30,
  summer: 38,
  autumn: 33,
  winter: 49,
};

const HAT_WIDTH: Record<AvatarSeason, number> = {
  spring: 58,
  summer: 73,
  autumn: 57,
  winter: 53,
};

const HAT_BOTTOM_Y: Record<AvatarId, Record<AvatarSeason, number>> = {
  cat: { spring: 60, summer: 61, autumn: 60, winter: 60 },
  dog: { spring: 58, summer: 59, autumn: 58, winter: 59 },
  rabbit: { spring: 64, summer: 64, autumn: 63, winter: 65 },
  bear: { spring: 56, summer: 56, autumn: 56, winter: 57 },
  penguin: { spring: 58, summer: 58, autumn: 58, winter: 59 },
  fox: { spring: 58, summer: 58, autumn: 58, winter: 58 },
};

// Native-resolution upper-ear cutouts let upright ears emerge behind the hat crown
// while keeping hat decorations clean and dog's floppy ears hanging under the brim.
const EAR_CONFIG: Partial<Record<AvatarId, { poly: ReadonlyArray<readonly [number, number]>; eraseMaxY: number }>> = {
  cat: { poly: [[29, 36], [40, 38], [49, 44], [47, 52], [38, 59], [30, 58]], eraseMaxY: 57 },
  rabbit: { poly: [[27, 25], [49, 25], [54, 35], [54, 52], [48, 55], [42, 54], [38, 48], [27, 48]], eraseMaxY: 53 },
  bear: { poly: [[25, 34], [40, 33], [48, 37], [46, 46], [40, 55], [34, 56], [25, 55]], eraseMaxY: 54 },
  fox: { poly: [[29, 24], [41, 29], [51, 42], [49, 53], [40, 58], [32, 58]], eraseMaxY: 57 },
};

const EAR_SHIFT: Partial<Record<AvatarId, Record<AvatarSeason, readonly [number, number]>>> = {
  cat: { spring: [0, -9], summer: [-2, -13], autumn: [-1, -9], winter: [0, -17] },
  rabbit: { spring: [2, -5], summer: [1, -9], autumn: [1, -6], winter: [2, -14] },
  bear: { spring: [0, -6], summer: [-3, -10], autumn: [-1, -6], winter: [0, -14] },
  fox: { spring: [0, -7], summer: [-1, -10], autumn: [0, -7], winter: [1, -14] },
};

function traceEarPolygon(
  ctx: CanvasRenderingContext2D,
  outline: ReadonlyArray<readonly [number, number]>,
  mirror: boolean,
  maxY?: number
) {
  outline.forEach(([x, y], index) => {
    const px = mirror ? SCENE_W - x : x;
    const py = maxY === undefined ? y : Math.min(y, maxY);
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

function clipExcludeUpperEars(ctx: CanvasRenderingContext2D, avatar: AvatarId, maxEraseY: number) {
  const cfg = EAR_CONFIG[avatar];
  if (!cfg) return;
  ctx.beginPath();
  ctx.rect(0, 0, SCENE_W, SCENE_H);
  traceEarPolygon(ctx, cfg.poly, false, maxEraseY);
  traceEarPolygon(ctx, cfg.poly, true, maxEraseY);
  ctx.clip('evenodd');
}

function drawPerchedEars(
  ctx: CanvasRenderingContext2D,
  base: HTMLImageElement,
  avatar: AvatarId,
  season: AvatarSeason
) {
  const cfg = EAR_CONFIG[avatar];
  const shift = EAR_SHIFT[avatar]?.[season];
  if (!cfg || !shift) return;
  const [edOut, edY] = shift;

  for (const mirror of [false, true]) {
    ctx.save();
    ctx.translate(mirror ? edOut : -edOut, edY);
    ctx.beginPath();
    traceEarPolygon(ctx, cfg.poly, mirror);
    ctx.clip();
    ctx.drawImage(base, 0, 0);
    ctx.restore();
  }
}

const PROP_LAYOUT: Record<AvatarSeason, { w: number; h: number; x: number; y: number; glow?: string }> = {
  spring: { w: 36, h: 26, x: 75, y: 102 },
  summer: { w: 25, h: 40, x: 81, y: 99, glow: '#ffd76a' },
  autumn: { w: 31, h: 30, x: 77, y: 102 },
  winter: { w: 27, h: 41, x: 80, y: 99, glow: '#b8e8ff' },
};

const loadedImages = new Map<string, HTMLImageElement | null>();
const pendingImages = new Map<string, Promise<HTMLImageElement | null>>();

function loadSprite(src: string): Promise<HTMLImageElement | null> {
  if (loadedImages.has(src)) return Promise.resolve(loadedImages.get(src) ?? null);
  const existing = pendingImages.get(src);
  if (existing) return existing;
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.onload = () => {
      loadedImages.set(src, img);
      pendingImages.delete(src);
      resolve(img);
    };
    img.onerror = () => {
      loadedImages.set(src, null);
      pendingImages.delete(src);
      resolve(null);
    };
    img.src = src;
  });
  pendingImages.set(src, promise);
  return promise;
}

function getSprite(src: string): HTMLImageElement | null {
  return loadedImages.get(src) ?? null;
}

function fillPixelEllipse(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  const rx2 = rx * rx;
  const ry2 = ry * ry;
  for (let dy = -ry; dy <= ry; dy++) {
    const ratio = 1 - (dy * dy) / ry2;
    if (ratio < 0) continue;
    const dx = Math.floor(Math.sqrt(rx2 * ratio));
    ctx.fillRect(cx - dx, cy + dy, dx * 2 + 1, 1);
  }
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, core = '#ffffff') {
  const px = Math.round(x);
  const py = Math.round(y);
  ctx.fillStyle = color;
  ctx.fillRect(px, py - size, 1, size * 2 + 1);
  ctx.fillRect(px - size, py, size * 2 + 1, 1);
  ctx.fillStyle = core;
  ctx.fillRect(px, py, 1, 1);
}

function drawStudioCloud(ctx: CanvasRenderingContext2D, x: number, y: number, big: boolean) {
  if (big) {
    ctx.fillStyle = '#d5ecfb';
    ctx.fillRect(x, y + 6, 26, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 2, y + 3, 22, 5);
    ctx.fillRect(x + 6, y, 13, 5);
    ctx.fillRect(x + 15, y + 2, 7, 4);
  } else {
    ctx.fillStyle = '#d5ecfb';
    ctx.fillRect(x, y + 3, 14, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 1, y + 1, 12, 3);
    ctx.fillRect(x + 4, y, 6, 2);
  }
}

function drawDefaultBackdrop(ctx: CanvasRenderingContext2D, step: number) {
  const bands: [number, number, string][] = [
    [0, 28, '#bfe1fa'],
    [28, 26, '#cde8fc'],
    [54, 28, '#dcf0fd'],
    [82, 26, '#eaf6fe'],
    [108, 21, '#f4faff'],
    [129, 31, '#e3f1fc'],
  ];
  for (const [y, h, color] of bands) {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, SCENE_W, h);
  }

  // Crisp 1px checkerboard dithering across horizon transitions
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (const y of [27, 53, 81, 107]) {
    for (let x = 0; x < SCENE_W; x += 4) {
      ctx.fillRect(x, y, 2, 1);
      ctx.fillRect(x + 2, y + 1, 2, 1);
    }
  }

  // Delicate 1px storybook wall grid
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  for (let x = 12; x < SCENE_W; x += 12) ctx.fillRect(x, 0, 1, 129);
  for (let y = 12; y < 129; y += 12) ctx.fillRect(0, y, SCENE_W, 1);

  // Soft pixel-stepped halo behind character
  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  fillPixelEllipse(ctx, 60, 84, 42, 50);
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  fillPixelEllipse(ctx, 60, 84, 32, 39);

  // Fluffy clouds
  drawStudioCloud(ctx, 7, 13, true);
  drawStudioCloud(ctx, 83, 22, true);
  drawStudioCloud(ctx, 90, 67, false);
  drawStudioCloud(ctx, 11, 81, false);

  // Floor trim & lace dots
  ctx.fillStyle = '#c2dff5';
  ctx.fillRect(0, 128, SCENE_W, 1);
  ctx.fillStyle = '#ffffff';
  for (let x = 2; x < SCENE_W; x += 6) ctx.fillRect(x, 129, 3, 2);

  // Pixel-stepped pastel oval mat on studio floor
  ctx.fillStyle = '#cfe7fa';
  fillPixelEllipse(ctx, 60, 148, 41, 7);
  ctx.fillStyle = '#f2f9ff';
  fillPixelEllipse(ctx, 60, 147, 35, 5);

  // Gentle twinkling star sparkles
  const stars: [number, number, number][] = [
    [18, 46, 0],
    [101, 48, 2],
    [14, 110, 4],
    [104, 114, 1],
    [60, 11, 3],
  ];
  for (const [sx, sy, phase] of stars) {
    const big = (Math.floor(step / 5) + phase) % 4 === 0;
    drawSparkle(ctx, sx, sy, big ? 3 : 2, '#fff099', '#ffffff');
  }
}

function drawPixelBubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stroke: string) {
  ctx.fillStyle = 'rgba(205,247,255,0.52)';
  fillPixelEllipse(ctx, x, y, r, r);
  ctx.fillStyle = stroke;
  if (r <= 1) {
    ctx.fillRect(x, y, 2, 2);
  } else if (r === 2) {
    ctx.fillRect(x - 1, y - 2, 3, 1);
    ctx.fillRect(x - 1, y + 2, 3, 1);
    ctx.fillRect(x - 2, y - 1, 1, 3);
    ctx.fillRect(x + 2, y - 1, 1, 3);
  } else {
    ctx.fillRect(x - 1, y - 3, 3, 1);
    ctx.fillRect(x - 1, y + 3, 3, 1);
    ctx.fillRect(x - 3, y - 1, 1, 3);
    ctx.fillRect(x + 3, y - 1, 1, 3);
    ctx.fillRect(x - 2, y - 2, 1, 1);
    ctx.fillRect(x + 2, y - 2, 1, 1);
    ctx.fillRect(x - 2, y + 2, 1, 1);
    ctx.fillRect(x + 2, y + 2, 1, 1);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - Math.max(0, r - 2), y - Math.max(0, r - 2), 1, 1);
}

function drawEffectOverlay(ctx: CanvasRenderingContext2D, effect: AvatarSeason, step: number) {
  if (effect === 'spring') {
    const tones: [string, string, string][] = [
      ['#f48fb1', '#ffc1d6', '#fff2f7'],
      ['#f8a5c2', '#ffd1e2', '#ffffff'],
      ['#f07da6', '#ffb3ce', '#fff0f5'],
    ];
    for (let i = 0; i < 16; i++) {
      const speedY = 0.85 + (i % 3) * 0.35;
      const sway = Math.round(Math.sin(step * 0.22 + i * 1.1) * 7);
      const x = (((i * 23 + Math.floor(step * (0.45 + (i % 2) * 0.25)) + sway) % (SCENE_W + 12)) + SCENE_W + 12) % (SCENE_W + 12) - 6;
      const y = ((i * 29 + Math.floor(step * speedY)) % (SCENE_H + 10)) - 5;
      const [dark, mid, light] = tones[i % tones.length];
      const flip = (Math.floor(step / 4) + i) % 2 === 0;
      ctx.fillStyle = dark;
      ctx.fillRect(x, y + 1, flip ? 4 : 3, 2);
      ctx.fillRect(x + 1, y, flip ? 3 : 2, 3);
      ctx.fillStyle = mid;
      ctx.fillRect(x + 1, y + 1, flip ? 2 : 1, 1);
      ctx.fillStyle = light;
      ctx.fillRect(x + 1, y + 1, 1, 1);
      if (i % 5 === 0) {
        drawSparkle(ctx, x + 6, y - 5, (Math.floor(step / 3) + i) % 2 === 0 ? 2 : 1, '#ffd6e7');
      }
    }
    return;
  }

  if (effect === 'summer') {
    for (let i = 0; i < 14; i++) {
      const speedY = 0.65 + (i % 3) * 0.3;
      const drift = Math.round(Math.sin(step * 0.2 + i * 0.9) * 5);
      const x = (((i * 27 + drift) % (SCENE_W - 8)) + SCENE_W - 8) % (SCENE_W - 8) + 4;
      const y = SCENE_H - (((i * 31 + Math.floor(step * speedY)) % (SCENE_H + 12)) - 6);
      const r = i % 3 === 0 ? 3 : i % 3 === 1 ? 2 : 1;
      if (i % 4 === 3) {
        ctx.fillStyle = '#53c8f0';
        ctx.fillRect(x, y + 1, 2, 2);
        ctx.fillRect(x, y, 1, 1);
        ctx.fillStyle = '#e8fbff';
        ctx.fillRect(x, y + 1, 1, 1);
      } else {
        drawPixelBubble(ctx, x, y, r, i % 2 === 0 ? '#5ecbf2' : '#9ee5ff');
      }
      if (i % 5 === 1) {
        drawSparkle(ctx, x - 5, y + 6, (Math.floor(step / 3) + i) % 2 === 0 ? 2 : 1, '#fff59d');
      }
    }
    return;
  }

  if (effect === 'autumn') {
    const palettes: [string, string, string][] = [
      ['#9b2c2c', '#e0533c', '#ff9f43'],
      ['#a84b18', '#eb7b2d', '#ffc048'],
      ['#8f2d38', '#d64545', '#ff7b54'],
    ];
    for (let i = 0; i < 14; i++) {
      const speedY = 0.75 + (i % 3) * 0.35;
      const sway = Math.round(Math.sin(step * 0.18 + i * 1.3) * 8);
      const x = (((i * 25 + Math.floor(step * 0.35) + sway) % (SCENE_W + 12)) + SCENE_W + 12) % (SCENE_W + 12) - 6;
      const y = ((i * 31 + Math.floor(step * speedY)) % (SCENE_H + 12)) - 6;
      const [dark, mid, light] = palettes[i % palettes.length];
      ctx.fillStyle = dark;
      ctx.fillRect(x + 2, y, 1, 5);
      ctx.fillRect(x, y + 2, 5, 1);
      ctx.fillRect(x + 1, y + 1, 3, 3);
      ctx.fillStyle = mid;
      ctx.fillRect(x + 1, y + 2, 3, 1);
      ctx.fillRect(x + 2, y + 1, 1, 2);
      ctx.fillStyle = light;
      ctx.fillRect(x + 1, y + 1, 1, 1);
      if (i % 5 === 2) {
        drawSparkle(ctx, x + 5, y - 4, (Math.floor(step / 4) + i) % 2 === 0 ? 2 : 1, '#ffe082');
      }
    }
    return;
  }

  // Winter: snowflakes + crisp starlight twinkles
  for (let i = 0; i < 20; i++) {
    const speedY = 0.5 + (i % 3) * 0.25;
    const sway = Math.round(Math.sin(step * 0.14 + i * 0.8) * 4);
    const x = (((i * 21 + Math.floor(step * 0.2) + sway) % (SCENE_W + 10)) + SCENE_W + 10) % (SCENE_W + 10) - 5;
    const y = ((i * 27 + Math.floor(step * speedY)) % (SCENE_H + 10)) - 5;
    if (i % 4 === 0) {
      ctx.fillStyle = '#bfe8ff';
      ctx.fillRect(x, y - 2, 1, 5);
      ctx.fillRect(x - 2, y, 5, 1);
      ctx.fillRect(x - 1, y - 1, 1, 1);
      ctx.fillRect(x + 1, y - 1, 1, 1);
      ctx.fillRect(x - 1, y + 1, 1, 1);
      ctx.fillRect(x + 1, y + 1, 1, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
    } else if (i % 4 === 1) {
      drawSparkle(ctx, x, y, (Math.floor(step / 4) + i) % 2 === 0 ? 2 : 1, '#d8f1ff');
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      const sz = i % 2 === 0 ? 2 : 1;
      ctx.fillRect(x, y, sz, sz);
    }
  }
}

interface Viewport {
  sx: number;
  sy: number;
  cw: number;
  ch: number;
  sizeClass: string;
}

function getViewport(portrait: boolean, focus: AvatarSlot | undefined, hasHat: boolean): Viewport {
  if (portrait) {
    return { sx: 21, sy: hasHat ? 6 : 21, cw: 78, ch: 78, sizeClass: 'w-[78px] h-[78px]' };
  }
  if (focus === 'hat') {
    return { sx: 18, sy: 0, cw: 84, ch: 84, sizeClass: 'w-[84px] h-[84px]' };
  }
  if (focus === 'outfit') {
    return { sx: 20, sy: 72, cw: 80, ch: 80, sizeClass: 'w-[80px] h-[80px]' };
  }
  if (focus === 'prop') {
    return { sx: 59, sy: 85, cw: 60, ch: 60, sizeClass: 'w-[60px] h-[60px]' };
  }
  return { sx: 0, sy: 0, cw: SCENE_W, ch: SCENE_H, sizeClass: 'w-[120px] h-[160px]' };
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  avatar: AvatarId,
  style: AvatarStyle,
  vp: Viewport,
  step: number,
  animate: boolean
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, vp.cw, vp.ch);
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(1, 0, 0, 1, -vp.sx, -vp.sy);

  // 1. Background (120x160 1:1)
  const bgImg = style.background ? getSprite(`${ASSET_BASE}/backgrounds/${style.background}.png${ASSET_VER}`) : null;
  if (bgImg) {
    ctx.drawImage(bgImg, 0, 0);
  } else {
    drawDefaultBackdrop(ctx, step);
  }

  // 2. Crisp pixel-stepped ground shadow under boots
  ctx.fillStyle = style.background ? 'rgba(24, 42, 68, 0.28)' : 'rgba(42, 74, 112, 0.2)';
  fillPixelEllipse(ctx, 60, 150, 22, 3);

  // 3. Base character sprite (120x160 1:1), excluding upper ears when a hat shifts them up
  const sp = SPECIES_LAYOUT[avatar] ?? SPECIES_LAYOUT.cat;
  const baseImg = getSprite(`${ASSET_BASE}/bases/${avatar}.png${ASSET_VER}`);
  const earCfg = style.hat ? EAR_CONFIG[avatar] : undefined;
  const activeHatEraseMaxY =
    style.hat && earCfg ? Math.min(earCfg.eraseMaxY, HAT_BOTTOM_Y[avatar][style.hat] - 1) : null;
  if (baseImg) {
    if (activeHatEraseMaxY !== null) {
      ctx.save();
      clipExcludeUpperEars(ctx, avatar, activeHatEraseMaxY);
      ctx.drawImage(baseImg, 0, 0);
      ctx.restore();
    } else {
      ctx.drawImage(baseImg, 0, 0);
    }
  }

  // 4. Outfit overlay + optional clipped head pass so chin sits above collar/hood
  if (style.outfit) {
    const o = OUTFIT_LAYOUT[style.outfit];
    const outfitImg = getSprite(`${ASSET_BASE}/outfits/${style.outfit}.png${ASSET_VER}`);
    if (outfitImg) {
      const ox = Math.round(60 - o.w / 2 + o.dx);
      const oy = Math.round(sp.neckY + o.dy);
      ctx.drawImage(outfitImg, ox, oy);
      if (o.headOver && baseImg) {
        const clipH = sp.neckY + 1;
        if (activeHatEraseMaxY !== null) {
          ctx.save();
          clipExcludeUpperEars(ctx, avatar, activeHatEraseMaxY);
          ctx.drawImage(baseImg, 0, 0, SCENE_W, clipH, 0, 0, SCENE_W, clipH);
          ctx.restore();
        } else {
          ctx.drawImage(baseImg, 0, 0, SCENE_W, clipH, 0, 0, SCENE_W, clipH);
        }
      }
    }
  }

  // 5. Shifted upright ears behind hat crown + cleaned front-facing hat sprite on top
  if (style.hat) {
    if (baseImg) drawPerchedEars(ctx, baseImg, avatar, style.hat);
    const hatImg = getSprite(`${ASSET_BASE}/hats/${style.hat}.png${ASSET_VER}`);
    if (hatImg) {
      const hx = Math.round(60 - HAT_WIDTH[style.hat] / 2);
      const hy = Math.round(HAT_BOTTOM_Y[avatar][style.hat] - HAT_RIM_OFFSET[style.hat]);
      ctx.drawImage(hatImg, hx, hy);
    }
  }

  // 6. Prop overlay (with 1px gentle idle bob and pixel-stepped lantern glow)
  if (style.prop) {
    const p = PROP_LAYOUT[style.prop];
    const propImg = getSprite(`${ASSET_BASE}/props/${style.prop}.png${ASSET_VER}`);
    const bob = animate ? (step % 16 < 8 ? 0 : -1) : 0;
    if (p.glow) {
      const gx = p.x + Math.floor(p.w / 2);
      const gy = p.y + Math.floor(p.h * 0.58) + bob;
      const big = animate ? step % 8 < 4 : true;
      ctx.save();
      ctx.fillStyle = p.glow;
      ctx.globalAlpha = 0.16;
      fillPixelEllipse(ctx, gx, gy, big ? 16 : 14, big ? 16 : 14);
      ctx.globalAlpha = 0.24;
      fillPixelEllipse(ctx, gx, gy, big ? 10 : 9, big ? 10 : 9);
      ctx.restore();
    }
    if (propImg) {
      ctx.drawImage(propImg, p.x, p.y + bob);
    }
  }

  // 7. Animated seasonal foreground effect
  if (style.effect) {
    drawEffectOverlay(ctx, style.effect, step);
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
  const layers = sanitizeAvatarStyle(style);
  const vp = getViewport(portrait, focus, Boolean(layers.hat));
  const displayClass = /\bhidden\b/.test(className) ? '' : 'block';

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    const current = sanitizeAvatarStyle({
      background: layers.background,
      outfit: layers.outfit,
      hat: layers.hat,
      prop: layers.prop,
      effect: layers.effect,
    });
    const viewport = getViewport(portrait, focus, Boolean(current.hat));

    const urls = [`${ASSET_BASE}/bases/${avatar}.png${ASSET_VER}`];
    if (current.background) urls.push(`${ASSET_BASE}/backgrounds/${current.background}.png${ASSET_VER}`);
    if (current.outfit) urls.push(`${ASSET_BASE}/outfits/${current.outfit}.png${ASSET_VER}`);
    if (current.hat) urls.push(`${ASSET_BASE}/hats/${current.hat}.png${ASSET_VER}`);
    if (current.prop) urls.push(`${ASSET_BASE}/props/${current.prop}.png${ASSET_VER}`);

    let cancelled = false;
    let step = animate ? 0 : 18;
    const render = () => {
      if (!cancelled) drawScene(ctx, avatar, current, viewport, step, animate);
    };

    render();
    void Promise.all(urls.map(loadSprite)).then(() => {
      render();
    });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number | undefined;
    const shouldAnimate = Boolean(current.effect || current.prop || !current.background);
    const updateTimer = () => {
      window.clearInterval(timer);
      if (animate && shouldAnimate && !reducedMotion.matches && !document.hidden) {
        timer = window.setInterval(() => {
          step += 1;
          render();
        }, 140);
      } else {
        step = animate ? 0 : 18;
        render();
      }
    };
    updateTimer();
    reducedMotion.addEventListener('change', updateTimer);
    document.addEventListener('visibilitychange', updateTimer);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      reducedMotion.removeEventListener('change', updateTimer);
      document.removeEventListener('visibilitychange', updateTimer);
    };
  }, [
    avatar,
    layers.background,
    layers.outfit,
    layers.hat,
    layers.prop,
    layers.effect,
    portrait,
    focus,
    animate,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={vp.cw}
      height={vp.ch}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : portrait ? '아바타 초상화' : '아바타 전신'}
      className={`${displayClass} box-content shrink-0 border-2 border-[#456C91] [image-rendering:pixelated] ${vp.sizeClass} ${className}`}
    />
  );
}
