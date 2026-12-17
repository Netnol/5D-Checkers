import type { Optimizer } from '../types';
import type { EvalWeights } from '../eval';
import { DEFAULT_WEIGHTS } from '../eval';
import { mulberry32 } from '../rng';
import { playMatch, bellmanPolicy } from './match';
import type { Policy } from './match';

export const WEIGHT_KEYS = ['men', 'kings', 'advance', 'mobility', 'backRank'] as const;
export const WEIGHT_RANGES: Record<keyof EvalWeights, [number, number]> = {
  men: [0.2, 3], kings: [0.5, 8], advance: [0, 0.5], mobility: [0, 0.6], backRank: [0, 0.6],
};

export interface TuningProblem {
  seeds: number[];        // фиксированные seed партий (common random numbers)
  opponents: Policy[];    // эталоны
  depth: number;          // глубина настраиваемого бота
  maxPlies: number;
}
export interface TuningResult {
  bestWeights: EvalWeights;
  bestFitness: number;
  iterations: number;
  timeMs: number;
  trace: { iter: number; T: number; fitness: number; accepted: boolean; weights: EvalWeights }[];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Fitness = доля очков против эталонов (победа 1, ничья 0.5, поражение 0)
export function winRate(w: EvalWeights, problem: TuningProblem): number {
  const tuned = bellmanPolicy(problem.depth, w);
  let score = 0, n = 0;
  for (const opp of problem.opponents) {
    for (const seed of problem.seeds) {
      for (const asWhite of [true, false]) {          // парный дизайн
        const m = asWhite
          ? playMatch(tuned, opp, mulberry32(seed), problem.maxPlies)
          : playMatch(opp, tuned, mulberry32(seed), problem.maxPlies);
        const mine = asWhite ? 'w' : 'b';
        score += m.result === mine ? 1 : m.result === 'draw' ? 0.5 : 0;
        n++;
      }
    }
  }
  return n ? score / n : 0;
}

export const sa: Optimizer<TuningProblem, TuningResult> = {
  name: 'sa',
  solve(problem, params, rng): TuningResult {
    const onStep = params.onStep as ((e: TuningResult['trace'][number]) => void) | undefined;
    const t0 = performance.now();
    const T0 = Number(params.T0 ?? 1);
    const Tmin = Number(params.Tmin ?? 0.02);
    const steps = Math.max(1, Number(params.steps ?? 60));
    const alpha = Math.pow(Tmin / T0, 1 / Math.max(1, steps - 1));

    let w: EvalWeights = { ...((params.start as EvalWeights) ?? DEFAULT_WEIGHTS) };
    let f = winRate(w, problem);
    let bestW = { ...w }, bestF = f;
    const trace: TuningResult['trace'] = [];
    let T = T0;

    for (let i = 0; i < steps; i++) {
      const cand = { ...w };
      const k = WEIGHT_KEYS[Math.floor(rng() * WEIGHT_KEYS.length)];
      const [lo, hi] = WEIGHT_RANGES[k];
      const step = (hi - lo) * 0.2 * Math.max(0.15, T / T0);
      cand[k] = clamp(cand[k] + (rng() * 2 - 1) * step, lo, hi);

      const fc = winRate(cand, problem);
      const d = fc - f;
      const accepted = d >= 0 || rng() < Math.exp(d / T);   // критерий Метрополиса
      const entry = { iter: i, T, fitness: fc, accepted, weights: { ...cand } };
      trace.push(entry);
      onStep?.(entry);
      if (accepted) { w = cand; f = fc; }
      if (f > bestF) { bestF = f; bestW = { ...w }; }
      T *= alpha;
      if (i > 0 && i % 40 === 0) { w = { ...bestW }; f = bestF; }
    }
    return { bestWeights: bestW, bestFitness: bestF, iterations: steps, timeMs: performance.now() - t0, trace };
  },
};