export type YutSteps = -1 | 1 | 2 | 3 | 4 | 5;
export type YutAction = { action: 'throw' } | { action: 'move'; pieceId: number; moveIndex: number };
export const YUT_LABEL: Record<YutSteps, string> = { [-1]: '뒷도', 1: '도', 2: '개', 3: '걸', 4: '윷', 5: '모' };
export const YUT_READY = -1;
export const YUT_GOAL = 99;

export interface YutPiece {
  node: number;
  prevNode: number;
  trail: number[];
}

export interface YutMoveMotion {
  side: number;
  count: number;
  path: number[];
  resident?: { side: number; count: number };
}

export interface YutState {
  phase: 'playing' | 'summary';
  turnIndex: number;
  team: boolean;
  pieces: YutPiece[];
  remainingThrows: number;
  pendingMoves: YutSteps[];
  lastPattern: number;
  throwCount: number;
  winnerSide: number;
  lastMove?: { serial: number; captured: number; stacked: number; motion?: YutMoveMotion };
}

const readyPiece = (): YutPiece => ({ node: YUT_READY, prevNode: YUT_READY, trail: [] });
export const yutSide = (seat: number, team: boolean) => team ? seat % 2 : seat;
const pieceSide = (id: number) => Math.floor(id / 4);
const isOnBoard = (piece: YutPiece) => piece.node >= 0 && piece.node < 29;
export const yutFinishedCount = (state: YutState, side: number) =>
  state.pieces.slice(side * 4, (side + 1) * 4).filter((piece) => piece.node === YUT_GOAL).length;

export function createYutState(seatCount: number, team = false): YutState {
  if (seatCount < 2 || seatCount > 4 || (team && seatCount !== 4)) throw Error('Invalid 윷놀이 seat count');
  return {
    phase: 'playing', turnIndex: 0, team, pieces: Array.from({ length: (team ? 2 : seatCount) * 4 }, readyPiece),
    remainingThrows: 1, pendingMoves: [], lastPattern: -1, throwCount: 0, winnerSide: -1,
  };
}

export function yutSteps(pattern: number): YutSteps {
  if (!Number.isInteger(pattern) || pattern < 0 || pattern > 15) throw Error('Invalid 윷 pattern');
  const flats = [1, 2, 4, 8].filter((stick) => pattern & stick).length;
  if (flats === 0) return 5;
  return pattern === 1 ? -1 : flats as YutSteps;
}

const diagonalNext: Record<number, number> = { 20: 21, 21: 22, 23: 24, 24: 15, 25: 26, 26: 22, 27: 28, 28: 0 };
const diagonalBack: Record<number, number> = { 20: 5, 21: 20, 22: 26, 23: 22, 24: 23, 25: 10, 26: 25, 27: 22, 28: 27 };
const startBranches: Record<number, number> = { 5: 20, 10: 25, 22: 27 };
const outerPrevious = (node: number) => diagonalBack[node] ?? (node + 19) % 20;

export function calculateNextNode(piece: YutPiece, steps: YutSteps): YutPiece | null {
  return traceMove(piece, steps)?.target ?? null;
}

function traceMove(piece: YutPiece, steps: YutSteps): { target: YutPiece; path: number[] } | null {
  if (piece.node === YUT_GOAL || (steps === -1 && !isOnBoard(piece))) return null;
  if (steps === -1) {
    const trail = piece.trail.slice(0, -1);
    const node = piece.prevNode;
    return {
      target: { node, prevNode: trail.at(-2) ?? outerPrevious(node), trail: trail.length ? trail : [node] },
      path: [piece.node, node],
    };
  }
  let node = piece.node === YUT_READY ? 0 : piece.node;
  let prevNode = piece.prevNode;
  const trail = piece.node === YUT_READY ? [0] : [...piece.trail];
  const path = [node];
  for (let step = 0; step < steps; step++) {
    if (node === 0 && (piece.node !== YUT_READY || step > 0)) {
      return { target: { node: YUT_GOAL, prevNode: 0, trail: [] }, path: [...path, YUT_GOAL] };
    }
    const next = (step === 0 ? startBranches[node] : undefined)
      ?? (node === 22 ? (prevNode === 21 ? 23 : 27) : diagonalNext[node])
      ?? (node + 1) % 20;
    prevNode = node;
    node = next;
    trail.push(node);
    path.push(node);
  }
  return { target: { node, prevNode, trail }, path };
}

export function previewYutMove(state: YutState, pieceId: number, moveIndex: number) {
  if (state.phase !== 'playing' || pieceSide(pieceId) !== yutSide(state.turnIndex, state.team)) return null;
  const piece = state.pieces[pieceId];
  const steps = state.pendingMoves[moveIndex];
  const travel = piece && steps && traceMove(piece, steps);
  if (!travel) return null;
  const { target, path } = travel;
  const peers = state.pieces.map((other, id) => ({ other, id })).filter(({ other, id }) =>
    id !== pieceId && isOnBoard(other) && other.node === target.node);
  return {
    target,
    path,
    captures: peers.filter(({ id }) => pieceSide(id) !== pieceSide(pieceId)).map(({ id }) => id),
    stacks: peers.filter(({ id }) => pieceSide(id) === pieceSide(pieceId)).map(({ id }) => id),
  };
}

function settleYutTurn(state: YutState, seatCount: number): YutState {
  if (state.remainingThrows > 0) return state;
  const side = yutSide(state.turnIndex, state.team);
  if (state.pendingMoves.some((move) => move > 0)
      || (state.pendingMoves.length && state.pieces.some((p, id) => pieceSide(id) === side && isOnBoard(p)))) return state;
  return { ...state, turnIndex: (state.turnIndex + 1) % seatCount, remainingThrows: 1, pendingMoves: [] };
}

export function throwYut(state: YutState, seatCount: number, pattern: number): YutState {
  if (state.phase !== 'playing' || state.remainingThrows < 1) throw Error('No throw available');
  const steps = yutSteps(pattern);
  return settleYutTurn({
    ...state,
    lastPattern: pattern,
    throwCount: state.throwCount + 1,
    remainingThrows: state.remainingThrows - 1 + (steps >= 4 ? 1 : 0),
    pendingMoves: [...state.pendingMoves, steps],
  }, seatCount);
}

export function moveYut(state: YutState, seatCount: number, pieceId: number, moveIndex: number): YutState {
  const preview = previewYutMove(state, pieceId, moveIndex);
  if (!preview) throw Error('Invalid 윷놀이 move');
  const side = pieceSide(pieceId);
  const source = state.pieces[pieceId];
  const pieces = state.pieces.map((piece, id) => {
    if (preview.captures.includes(id)) return readyPiece();
    if (id === pieceId || preview.stacks.includes(id)
        || (isOnBoard(source) && pieceSide(id) === side && piece.node === source.node)) return preview.target;
    return piece;
  });
  const pendingMoves = state.pendingMoves.filter((_, i) => i !== moveIndex);
  const residents = preview.captures.length ? preview.captures : preview.stacks;
  const lastMove = {
    serial: (state.lastMove?.serial ?? 0) + 1,
    captured: preview.captures.length,
    stacked: preview.stacks.length ? pieces.filter((piece, id) => pieceSide(id) === side && piece.node === preview.target.node).length : 0,
    motion: {
      side,
      count: isOnBoard(source) ? state.pieces.filter((piece, id) => pieceSide(id) === side && piece.node === source.node).length : 1,
      path: preview.path,
      ...(residents.length ? { resident: { side: pieceSide(residents[0]), count: residents.length } } : {}),
    },
  };
  if (pieces.slice(side * 4, (side + 1) * 4).every((p) => p.node === YUT_GOAL)) {
    return { ...state, pieces, lastMove, phase: 'summary', winnerSide: side, remainingThrows: 0, pendingMoves: [] };
  }
  return settleYutTurn({ ...state, pieces, lastMove, pendingMoves, remainingThrows: state.remainingThrows + (preview.captures.length ? 1 : 0) }, seatCount);
}
