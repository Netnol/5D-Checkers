import { describe, it, expect } from 'vitest';
import { sa5d, winRate5d, WEIGHT5D_KEYS, WEIGHT5D_RANGES } from '../src/optimizers/sa5d';
import type { Tuning5DProblem } from '../src/optimizers/sa5d';
import { random5dPolicy, bellman5dPolicy } from '../src/optimizers/match5d';
import { DEFAULT_CONFIG } from '../src/state';
import { DEFAULT_5D_WEIGHTS } from '../src/eval5d';
import { mulberry32 } from '../src/rng';

const problem: Tuning5DProblem = {
  seeds: [1, 2], opponents: [random5dPolicy], depth: 1, maxTurns: 40, config: DEFAULT_CONFIG,
};

describe('sa5d', () => {
  it('winRate в [0,1] и детерминирован', () => {
    const a = winRate5d(DEFAULT_5D_WEIGHTS, problem);
    const b = winRate5d(DEFAULT_5D_WEIGHTS, problem);
    expect(a.score).toBeGreaterThanOrEqual(0);
    expect(a.score).toBeLessThanOrEqual(1);
    expect(a.score).toBe(b.score);
  });

  it('зеркальный матч при парном дизайне даёт ровно 0.5', () => {
    const p: Tuning5DProblem = { ...problem, opponents: [bellman5dPolicy(1)] };
    expect(winRate5d(DEFAULT_5D_WEIGHTS, p).score).toBe(0.5);
  });

  it('SA воспроизводим по seed и не хуже старта', () => {
    const base = winRate5d(DEFAULT_5D_WEIGHTS, problem).score;
    const a = sa5d.solve(problem, { steps: 3 }, mulberry32(9));
    const b = sa5d.solve(problem, { steps: 3 }, mulberry32(9));
    expect(a.bestWeights).toEqual(b.bestWeights);
    expect(a.bestFitness).toBeGreaterThanOrEqual(base);
    expect(a.trace.length).toBe(3);
  });

  it('веса остаются в допустимых границах', () => {
    const r = sa5d.solve(problem, { steps: 4 }, mulberry32(1));
    for (const k of WEIGHT5D_KEYS) {
      const [lo, hi] = WEIGHT5D_RANGES[k];
      expect(r.bestWeights[k]).toBeGreaterThanOrEqual(lo);
      expect(r.bestWeights[k]).toBeLessThanOrEqual(hi);
    }
  });
});