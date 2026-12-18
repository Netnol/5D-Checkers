import type { Optimizer } from '../types';
import type { MatchState } from '../state';
import { playableSubMoves } from '../state';
import type { Search5DResult } from './bellman5d';

export const random5d: Optimizer<MatchState, Search5DResult> = {
  name: 'random5d',
  solve(s, _p, rng): Search5DResult {
    const ms = playableSubMoves(s);
    return { move: ms.length ? ms[Math.floor(rng() * ms.length)] : null,
             value: 0, nodes: 1, timeMs: 0, depth: 0, rootScores: [] };
  },
};