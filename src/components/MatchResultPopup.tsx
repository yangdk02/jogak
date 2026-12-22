import { useEffect, useRef, type CSSProperties } from 'react';

export type MatchResult = 'win' | 'lose';

const confettiColors = ['#ffd331', '#ff7199', '#70d3ff', '#53dbab', '#dfb5ff', '#fff3b8'];
const confetti = Array.from({ length: 36 }, (_, index) => {
  const column = index % 18;
  return {
    left: `${3 + column * 5.5}%`,
    backgroundColor: confettiColors[index % confettiColors.length],
    '--confetti-delay': `${Math.floor(index / 18) * 360 + (index * 53) % 230}ms`,
    '--confetti-drift': `${column < 9 ? -24 : 24}px`,
    '--confetti-spin': `${index % 2 === 0 ? 320 : -270}deg`,
  } as CSSProperties;
});

export function MatchResultPopup({ result, onDismiss }: { result: MatchResult; onDismiss: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const won = result === 'win';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`match-result px-window match-result--${result}`}
      aria-labelledby="match-result-title"
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
    >
      {won && (
        <div className="match-result-confetti" aria-hidden="true">
          {confetti.map((style, index) => <i key={index} style={style} />)}
        </div>
      )}
      <h2 id="match-result-title" className="match-result-title font-pixel-display">
        {won ? 'WIN' : 'LOSE'}
      </h2>
      <button type="button" className={`relative px-btn ${won ? 'px-btn-gold' : ''} px-6 py-1.5 text-xs`} onClick={onDismiss}>
        닫기
      </button>
    </dialog>
  );
}
