import { useEffect, useRef } from 'react';

export type Paint = (ctx: CanvasRenderingContext2D) => void;
export type Point = readonly [number, number];

export function PixelCanvas({ width, height, paint, className }: { width: number; height: number; paint: Paint; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) paint(ctx);
  }, [paint]);
  return <canvas ref={ref} width={width} height={height} className={className} aria-hidden="true" />;
}

export function rect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function pixelLine(ctx: CanvasRenderingContext2D, color: string, from: Point, to: Point) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (let i = 0; i <= steps; i++) rect(ctx, color,
    Math.round(from[0] + dx * i / steps), Math.round(from[1] + dy * i / steps), 1);
}
