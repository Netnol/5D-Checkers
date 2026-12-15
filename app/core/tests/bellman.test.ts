import { describe, it, expect } from 'vitest';
import { bellman, compareWithBest } from '../src/optimizers/bellman';
import { WIN_SCORE } from '../src/eval';
import { mulberry32 } from '../src/rng';
import { empty, put, idx } from '../src/board';
import { emptyCaptured } from '../src/game';
import type { Position } from '../src/game';

const pos = (board: Position['board'], turn: 'w' | 'b'): Position =>
  ({ board, turn, ply: 0, quietPlies: 0, history: [], captured: emptyCaptured() });

// Ловушка: бой (4,4)→(6,6) отыгрывается чёрными (7,7); бой (6,4)→(4,6) — безопасен.
const trap = () => {
  let bd = put(put(empty(), idx(4, 4), 'w'), idx(6, 4), 'w');
  bd = put(bd, idx(5, 5), 'b');
  return put(bd, idx(7, 7), 'b');
};

describe('BellmanSearch', () => {
  it('глубина 2 видит ответное взятие и выбирает безопасный бой', () => {
    const r = bellman.solve(pos(trap(), 'w'), { depth: 2 }, mulberry32(42));
    expect(r.move!.path).toEqual([idx(6, 4), idx(4, 6)]);
    expect(r.nodes).toBeGreaterThan(0);
    expect(r.rootScores.length).toBe(2);
  });

  it('воспроизводимость: один seed — один ход', () => {
    const p = pos(trap(), 'w');
    const a = bellman.solve(p, { depth: 2 }, mulberry32(7));
    const b = bellman.solve(p, { depth: 2 }, mulberry32(7));
    expect(a.move!.path).toEqual(b.move!.path);
  });

  it('терминальная позиция: у чёрных нет хода — победа белых (+)', () => {
    const r = bellman.solve(pos(put(empty(), idx(0, 0), 'w'), 'b'), { depth: 2 }, mulberry32(1));
    expect(r.move).toBeNull();
    expect(r.value).toBeGreaterThan(WIN_SCORE);
  });

  it('соревнование с алгоритмом: небезопасный бой имеет потерю > 0.5', () => {
    const cmp = compareWithBest(pos(trap(), 'w'),
      { path: [idx(4, 4), idx(6, 6)], captured: [idx(5, 5)] })!;
    expect(cmp.loss).toBeGreaterThan(0.5);
    expect(cmp.bestMove.path).toEqual([idx(6, 4), idx(4, 6)]);
  });

  it('обязательное взятие соблюдается даже в поиске', () => {
    const bd = put(put(empty(), idx(0, 0), 'w', true), idx(3, 3), 'b');
    const r = bellman.solve(pos(bd, 'w'), { depth: 2 }, mulberry32(3));
    expect(r.rootScores.every(s => s.move.captured.length === 1)).toBe(true);
  });
});