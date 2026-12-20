import { describe, it, expect } from 'vitest';
import { bellman, bellmanAnytime, compareWithBest } from '../src/optimizers/bellman';
import { WIN_SCORE } from '../src/eval';
import { mulberry32 } from '../src/rng';
import { empty, put, idx } from '../src/board';
import { emptyCaptured, start } from '../src/game';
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

describe('bellmanAnytime', () => {
  it('глубина 1 завершается при любом бюджете', () => {
    const r = bellmanAnytime.solve(start(), { maxDepth: 6, timeMs: 0 }, mulberry32(1));
    expect(r.move).not.toBeNull();
    expect(r.completedDepth).toBeGreaterThanOrEqual(1);
    expect(r.iterations!.length).toBeGreaterThanOrEqual(1);
  });

  it('режим по узлам детерминирован', () => {
    const a = bellmanAnytime.solve(start(), { maxDepth: 6, maxNodes: 500 }, mulberry32(7));
    const b = bellmanAnytime.solve(start(), { maxDepth: 6, maxNodes: 500 }, mulberry32(7));
    expect(a.move!.path).toEqual(b.move!.path);
    expect(a.completedDepth).toBe(b.completedDepth);
    expect(a.nodes).toBe(b.nodes);
  });

  it('без бюджета совпадает с минимаксом по значению', () => {
    const s = start();
    const a = bellmanAnytime.solve(s, { maxDepth: 2 }, mulberry32(3));
    const b = bellman.solve(s, { depth: 2 }, mulberry32(3));
    expect(Math.abs(a.value - b.value)).toBeLessThan(1e-9);
    expect(a.completedDepth).toBe(2);
    expect(a.stoppedBy).toBe('depth');
  });

  it('журнал итераций возрастает по глубине', () => {
    const r = bellmanAnytime.solve(start(), { maxDepth: 3 }, mulberry32(5));
    const ds = r.iterations!.map(i => i.depth);
    expect(ds).toEqual([...ds].sort((x, y) => x - y));
    expect(new Set(ds).size).toBe(ds.length);
  });
});