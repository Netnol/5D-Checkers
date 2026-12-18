import { describe, it, expect } from 'vitest';
import { expectimax } from '../src/optimizers/expectimax';
import { bellman } from '../src/optimizers/bellman';
import { start, emptyCaptured } from '../src/game';
import type { Position } from '../src/game';
import { empty, put, idx } from '../src/board';
import { mulberry32 } from '../src/rng';
import { WIN_SCORE } from '../src/eval';

const pos = (board: Position['board'], turn: 'w' | 'b'): Position =>
  ({ board, turn, ply: 0, quietPlies: 0, history: [], captured: emptyCaptured() });

describe('expectimax', () => {
  it('обязательное взятие соблюдается', () => {
    const bd = put(put(empty(), idx(0, 0), 'w', true), idx(3, 3), 'b');
    const r = expectimax.solve(pos(bd, 'w'), { depth: 2 }, mulberry32(1));
    expect(r.rootScores.every(s => s.move.captured.length === 1)).toBe(true);
  });

  it('воспроизводимость по seed', () => {
    const a = expectimax.solve(start(), { depth: 2 }, mulberry32(7));
    const b = expectimax.solve(start(), { depth: 2 }, mulberry32(7));
    expect(a.move!.path).toEqual(b.move!.path);
  });

  it('терминальная позиция: у чёрных нет хода — победа белых', () => {
    const r = expectimax.solve(pos(put(empty(), idx(0, 0), 'w'), 'b'), { depth: 2 }, mulberry32(1));
    expect(r.move).toBeNull();
    expect(r.value).toBeGreaterThan(WIN_SCORE);
  });

  it('ожидание не хуже гарантированного результата', () => {
    const s = start();
    const em = expectimax.solve(s, { depth: 2, model: 'uniform' }, mulberry32(3));
    const mm = bellman.solve(s, { depth: 2 }, mulberry32(3));
    expect(em.value).toBeGreaterThanOrEqual(mm.value - 1e-9);
  });

  it('малая температура приближает ожидание к минимаксу', () => {
    const s = start();
    const em = expectimax.solve(s, { depth: 2, model: 'softmax', tau: 0.01 }, mulberry32(3));
    const mm = bellman.solve(s, { depth: 2 }, mulberry32(3));
    expect(Math.abs(em.value - mm.value)).toBeLessThan(0.05);
  });

  it('без отсечений узлов не меньше, чем у минимакса', () => {
    const s = start();
    const em = expectimax.solve(s, { depth: 2, model: 'uniform' }, mulberry32(3));
    const mm = bellman.solve(s, { depth: 2 }, mulberry32(3));
    expect(em.nodes).toBeGreaterThanOrEqual(mm.nodes);
  });
});