import { describe, it, expect } from 'vitest';
import { expectimax5d } from '../src/optimizers/expectimax5d';
import { bellman5d } from '../src/optimizers/bellman5d';
import { startMatch, applySubMove } from '../src/state';
import { WIN_5D } from '../src/eval5d';
import { mulberry32 } from '../src/rng';

describe('expectimax5d', () => {
  it('воспроизводимость по seed', () => {
    const a = expectimax5d.solve(startMatch(), { depth: 2 }, mulberry32(7));
    const b = expectimax5d.solve(startMatch(), { depth: 2 }, mulberry32(7));
    expect(JSON.stringify(a.move)).toBe(JSON.stringify(b.move));
  });

  it('терминальное состояние: хода нет, оценка победы', () => {
    const r = expectimax5d.solve({ ...startMatch(), result: 'w' }, { depth: 2 }, mulberry32(1));
    expect(r.move).toBeNull();
    expect(r.value).toBe(WIN_5D);
  });

  it('ожидание не хуже гарантированного результата', () => {
    const s = startMatch();
    const em = expectimax5d.solve(s, { depth: 2, model: 'uniform' }, mulberry32(3));
    const mm = bellman5d.solve(s, { depth: 2 }, mulberry32(3));
    expect(em.value).toBeGreaterThanOrEqual(mm.value - 1e-9);
  });

  it('малая температура приближает ожидание к минимаксу', () => {
    const s = startMatch();
    const em = expectimax5d.solve(s, { depth: 2, model: 'softmax', tau: 0.01 }, mulberry32(3));
    const mm = bellman5d.solve(s, { depth: 2 }, mulberry32(3));
    expect(Math.abs(em.value - mm.value)).toBeLessThan(0.05);
  });

  it('без отсечений узлов не меньше, чем у минимакса', () => {
    const s = startMatch();
    const em = expectimax5d.solve(s, { depth: 2, model: 'uniform' }, mulberry32(3));
    const mm = bellman5d.solve(s, { depth: 2 }, mulberry32(3));
    expect(em.nodes).toBeGreaterThanOrEqual(mm.nodes);
  });
});