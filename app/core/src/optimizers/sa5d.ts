import type { Optimizer } from '../types';
import type { Eval5DWeights } from '../eval5d';
import { DEFAULT_5D_WEIGHTS } from '../eval5d';
import type { Config5D } from '../state';
import { DEFAULT_CONFIG } from '../state';
import { mulberry32 } from '../rng';
import { playMatch5d, bellman5dPolicy } from './match5d';
import type { Policy5D } from './match5d';

export const WEIGHT5D_KEYS = ['score', 'threshold', 'men', 'kings', 'charges'] as const;
export const WEIGHT5D_RANGES: Record<keyof Eval5DWeights, [number, number]> = {
  score: [0, 12], threshold: [0, 30], men: [0.2, 3], kings: [0.5, 8], charges: [0, 2],
};

export interface Tuning5DProblem {
  seeds: number[];
  opponents: Policy5D[];
  depth: number;
  maxTurns: number;
  config: Config5D;
}
export interface Tuning5DResult {
  bestWeights: Eval5DWeights;
  bestFitness: number;
  iterations: number;
  timeMs: number;
  unfinishedShare: number;
  trace: { iter: number; T: number; fitness: number; accepted: boolean; weights: Eval5DWeights }[];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Парный дизайн: на каждый seed обе партии разными цветами.
// Незавершённые партии counted как 0.5; их доля возвращается отдельно.
export function winRate5d(w: Eval5DWeights, p: Tuning5DProblem): { score: number; unfinished: number } {
  const tuned = bellman5dPolicy(p.depth, w);
  let score = 0, n = 0, unfin = 0;
  for (const opp of p.opponents) {
    for (const seed of p.seeds) {
      for (const asWhite of [true, false]) {
        const s = asWhite
          ? playMatch5d(tuned, opp, mulberry32(seed), p.config, p.maxTurns)
          : playMatch5d(opp, tuned, mulberry32(seed), p.config, p.maxTurns);
        const side = asWhite ? 'w' : 'b';
        if (s.result === 'ongoing') { unfin++; score += 0.5; }
        else score += s.result === side ? 1 : s.result === 'draw' ? 0.5 : 0;
        n++;
      }
    }
  }
  return { score: n ? score / n : 0, unfinished: n ? unfin / n : 0 };
}

export const sa5d: Optimizer<Tuning5DProblem, Tuning5DResult> = {
  name: 'sa5d',
  solve(problem, params, rng): Tuning5DResult {
    const t0 = performance.now();
    const T0 = Number(params.T0 ?? 1);
    const Tmin = Number(params.Tmin ?? 0.02);
    const steps = Math.max(1, Number(params.steps ?? 40));
    const alpha = Math.pow(Tmin / T0, 1 / Math.max(1, steps - 1));
    const onStep = params.onStep as ((e: Tuning5DResult['trace'][number]) => void) | undefined;

    let w: Eval5DWeights = { ...((params.start as Eval5DWeights) ?? DEFAULT_5D_WEIGHTS) };
    let r = winRate5d(w, problem);
    let f = r.score;
    let bestW = { ...w }, bestF = f;
    const trace: Tuning5DResult['trace'] = [];
    let T = T0;

    for (let i = 0; i < steps; i++) {
      const cand = { ...w };
      const k = WEIGHT5D_KEYS[Math.floor(rng() * WEIGHT5D_KEYS.length)];
      const [lo, hi] = WEIGHT5D_RANGES[k];
      const step = (hi - lo) * 0.2 * Math.max(0.15, T / T0);
      cand[k] = clamp(cand[k] + (rng() * 2 - 1) * step, lo, hi);

      const rc = winRate5d(cand, problem);
      const d = rc.score - f;
      const accepted = d >= 0 || rng() < Math.exp(d / T);
      const entry = { iter: i, T, fitness: rc.score, accepted, weights: { ...cand } };
      trace.push(entry);
      onStep?.(entry);
      if (accepted) { w = cand; f = rc.score; r = rc; }
      if (f > bestF) { bestF = f; bestW = { ...w }; }
      T *= alpha;
      if (i > 0 && i % 40 === 0) { w = { ...bestW }; f = bestF; }
    }
    return { bestWeights: bestW, bestFitness: bestF, iterations: steps,
             timeMs: performance.now() - t0, unfinishedShare: r.unfinished, trace };
  },
};