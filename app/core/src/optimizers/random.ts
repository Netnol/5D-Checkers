import type { Optimizer } from '../types';
import type { Position } from '../game';
import { legalMoves } from '../game';
import type { SearchResult } from './bellman';

export const randomBot: Optimizer<Position, SearchResult> = {
  name: 'random',
  solve(position, _params, rng): SearchResult {
    const ms = legalMoves(position);
    return { move: ms.length ? ms[Math.floor(rng() * ms.length)] : null,
             value: 0, nodes: 1, timeMs: 0, depth: 0, rootScores: [] };
  },
};