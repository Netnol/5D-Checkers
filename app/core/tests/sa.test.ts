import { describe, it, expect } from 'vitest';
import { sa, winRate, WEIGHT_RANGES, WEIGHT_KEYS } from '../src/optimizers/sa';
import type { TuningProblem } from '../src/optimizers/sa';
import { playMatch, randomPolicy, bellmanPolicy } from '../src/optimizers/match';
import { mulberry32 } from '../src/rng';
import { DEFAULT_WEIGHTS } from '../src/eval';

const problem: TuningProblem = { seeds: [1, 2], opponents: [randomPolicy], depth: 1, maxPlies: 40 };

describe('runner партий и SA', () => {
  it('партия детерминирована по seed', () => {
    const a = playMatch(randomPolicy, randomPolicy, mulberry32(7), 60);
    const b = playMatch(randomPolicy, randomPolicy, mulberry32(7), 60);
    expect(a.result).toBe(b.result);
    expect(a.plies).toBe(b.plies);
  });

  it('партия с ботом завершается корректно', () => {
    const m = playMatch(bellmanPolicy(1), randomPolicy, mulberry32(5), 80);
    expect(['w', 'b', 'draw']).toContain(m.result);
    expect(m.plies).toBeGreaterThan(0);
  });

  it('winRate лежит в [0,1] и детерминирован', () => {
    const a = winRate(DEFAULT_WEIGHTS, problem);
    const b = winRate(DEFAULT_WEIGHTS, problem);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(1);
    expect(a).toBe(b);
  });

  it('SA воспроизводим по seed и не хуже старта', () => {
    const p = { ...problem, seeds: [3, 4] };
    const base = winRate(DEFAULT_WEIGHTS, p);
    const a = sa.solve(p, { steps: 3 }, mulberry32(9));
    const b = sa.solve(p, { steps: 3 }, mulberry32(9));
    expect(a.bestWeights).toEqual(b.bestWeights);
    expect(a.bestFitness).toBeGreaterThanOrEqual(base);
    expect(a.trace.length).toBe(3);
  });

  it('SA держит веса в допустимых границах', () => {
    const r = sa.solve(problem, { steps: 4 }, mulberry32(1));
    for (const k of WEIGHT_KEYS) {
      const [lo, hi] = WEIGHT_RANGES[k];
      expect(r.bestWeights[k]).toBeGreaterThanOrEqual(lo);
      expect(r.bestWeights[k]).toBeLessThanOrEqual(hi);
    }
  });

  it('зеркальный матч при парном дизайне даёт ровно 0.5', () => {
    const p: TuningProblem = { seeds: [1, 2, 3], opponents: [bellmanPolicy(1)], depth: 1, maxPlies: 60 };
    expect(winRate(DEFAULT_WEIGHTS, p)).toBe(0.5);
  });
});