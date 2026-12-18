import type { RNG } from './rng';

export interface Optimizer<P, R> {
  readonly name: string;
  solve(problem: P, params: Record<string, unknown>, rng: RNG): R;
}