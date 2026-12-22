import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateNextNode, createYutState, moveYut, previewYutMove, throwYut, YUT_GOAL, yutSteps } from './yut';

const at = (node: number, prevNode: number) => ({ node, prevNode, trail: [prevNode, node] });

test('shortcuts depend on the square where the move starts', () => {
  assert.equal(calculateNextNode(at(4, 3), 2)?.node, 6);
  assert.equal(calculateNextNode(at(5, 4), 5)?.node, 24);
  assert.equal(calculateNextNode(at(10, 9), 5)?.node, 28);
  assert.equal(calculateNextNode(at(20, 5), 3)?.node, 23);
  assert.equal(calculateNextNode(at(21, 20), 2)?.node, 23);
  assert.equal(calculateNextNode(at(26, 25), 2)?.node, 27);
  assert.equal(calculateNextNode(at(22, 21), 1)?.node, 27);
});

test('exact landing stays on chammeogi and backdo remembers the entry path', () => {
  assert.equal(calculateNextNode(at(19, 18), 1)?.node, 0);
  assert.equal(calculateNextNode(at(19, 18), 2)?.node, YUT_GOAL);
  assert.equal(calculateNextNode(at(0, 28), 1)?.node, YUT_GOAL);
  assert.equal(calculateNextNode(at(0, 28), -1)?.node, 28);
  assert.equal(calculateNextNode(at(22, 21), -1)?.node, 21);
  assert.equal(calculateNextNode(at(22, 26), -1)?.node, 26);
  const first = calculateNextNode(createYutState(2).pieces[0], 1)!;
  const toStart = calculateNextNode(first, -1)!;
  assert.equal(toStart.node, 0);
  assert.equal(calculateNextNode(toStart, -1)?.node, 19);
});

test('backdo on an empty board passes immediately and all six results are possible', () => {
  const start = createYutState(2);
  assert.equal(throwYut(start, 2, 1).turnIndex, 1);
  assert.deepEqual(new Set(Array.from({ length: 16 }, (_, i) => yutSteps(i))), new Set([-1, 1, 2, 3, 4, 5]));
});

test('team partners share four pieces and capture adds a throw to an existing bonus', () => {
  const team = createYutState(4, true);
  team.turnIndex = 2;
  team.pieces[0] = at(1, 0);
  team.pieces[1] = at(1, 0);
  team.pieces[4] = at(5, 4);
  team.pieces[5] = at(5, 4);
  const afterYut = throwYut(team, 4, 15);
  assert.equal(afterYut.remainingThrows, 1);
  assert.deepEqual(previewYutMove(afterYut, 0, 0)?.captures, [4, 5]);
  const afterCapture = moveYut(afterYut, 4, 0, 0);
  assert.equal(afterCapture.remainingThrows, 2);
  assert.equal(afterCapture.turnIndex, 2);
  assert.deepEqual(afterCapture.pieces.map((p) => p.node), [5, 5, -1, -1, -1, -1, -1, -1]);
  assert.deepEqual(afterCapture.lastMove, {
    serial: 1, captured: 2, stacked: 0, motion: { side: 0, count: 2, path: [1, 2, 3, 4, 5], resident: { side: 1, count: 2 } },
  });
});

test('results can be used out of order and the fourth finished piece ends the game', () => {
  const state = createYutState(3);
  state.remainingThrows = 0;
  state.pendingMoves = [4, 1];
  state.pieces[0] = at(0, 19);
  state.pieces[1] = at(7, 6);
  const stacked = moveYut({ ...state, pieces: [at(6, 5), ...state.pieces.slice(1)] }, 3, 0, 1);
  assert.deepEqual(stacked.pieces.slice(0, 2), [stacked.pieces[1], stacked.pieces[1]]);
  assert.deepEqual(stacked.pendingMoves, [4]);
  assert.deepEqual(stacked.lastMove, {
    serial: 1, captured: 0, stacked: 2, motion: { side: 0, count: 1, path: [6, 7], resident: { side: 0, count: 1 } },
  });
  for (let id = 1; id < 4; id++) state.pieces[id] = at(YUT_GOAL, 0);
  const ended = moveYut(state, 3, 0, 1);
  assert.equal(ended.phase, 'summary');
  assert.equal(ended.winnerSide, 0);
  assert.deepEqual(ended.pendingMoves, []);
});
