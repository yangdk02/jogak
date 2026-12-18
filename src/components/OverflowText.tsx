import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function OverflowText({
  as: Element = 'span',
  className,
  children,
}: {
  as?: 'span' | 'p' | 'h1' | 'h2';
  className?: string;
  children: ReactNode;
}) {
  const frame = useRef<HTMLElement | null>(null);
  const text = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    const viewport = frame.current;
    const content = text.current;
    if (!viewport || !content) return;

    const update = () => {
      const overflow = content.scrollWidth - viewport.clientWidth;
      viewport.toggleAttribute('data-overflow', overflow > 1 && viewport.clientWidth > 0);
      viewport.style.setProperty('--text-offset', `${-overflow}px`);
      viewport.style.setProperty('--text-duration', `${Math.max(4, overflow / 24 + 2)}s`);
    };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    observer.observe(content);
    update();
    return () => observer.disconnect();
  }, []);

  return (
    <Element ref={(node) => { frame.current = node; }} className={`px-overflow-text ${className ?? ''}`}>
      <span ref={text}>{children}</span>
    </Element>
  );
}
