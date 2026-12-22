type Motif = 'crown' | 'seal' | 'tag' | 'egg' | 'grain' | 'pips';

export function MatMotif({ kind, side, motion }: { kind: Motif; side?: number; motion?: 'flip' | 'open' | 'arrive' }) {
  return <span aria-hidden="true" className="mat-motif" data-motif={kind} data-team={side} data-motion={motion} />;
}

export function MatBurst({ kind }: { kind: 'shell' | 'stars' }) {
  return <span aria-hidden="true" className="mat-burst" data-mat-effect={kind} />;
}
