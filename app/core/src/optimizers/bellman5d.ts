import type { Optimizer } from '../types';
import type { MatchState, SubMove } from '../state';
import { applySubMove, playableSubMoves, sameSubMove } from '../state';
import { evaluate5d, DEFAULT_5D_WEIGHTS, WIN_5D } from '../eval5d';
import type { Eval5DWeights } from '../eval5d';

export interface Search5DResult {
  move: SubMove | null;
  value: number;          // относительно белых
  nodes: number; timeMs: number; depth: number;
  rootScores: { move: SubMove; value: number }[];
}

const EPS = 1e-9;
const terminal = (s: MatchState): number | null =>
  s.result === 'w' ? WIN_5D : s.result === 'b' ? -WIN_5D : s.result === 'draw' ? 0 : null;

// Беллман по ПОДХОДАМ: подряд может идти несколько max-узлов (мой ход = серия подходов),
// очередь меняется только когда applySubMove сам переключает s.turn.
function search(s: MatchState, d: number, alpha: number, beta: number,
                w: Eval5DWeights, c: { nodes: number }): number {
  c.nodes++;
  const t = terminal(s);
  if (t !== null) return t;
  if (d === 0) return evaluate5d(s, w);
  const moves = playableSubMoves(s);
  if (moves.length === 0) return evaluate5d(s, w);

  if (s.turn === 'w') {
    let best = -Infinity;
    for (const m of moves) {
      best = Math.max(best, search(applySubMove(s, m), d - 1, alpha, beta, w, c));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    best = Math.min(best, search(applySubMove(s, m), d - 1, alpha, beta, w, c));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

export const bellman5d: Optimizer<MatchState, Search5DResult> = {
  name: 'bellman5d',
  solve(s, params, rng): Search5DResult {
    const t0 = performance.now();
    const depth = Math.max(1, Math.min(20, Number(params.depth ?? 2)));
    const w = (params.weights as Eval5DWeights) ?? DEFAULT_5D_WEIGHTS;
    const c = { nodes: 0 };
    const t = terminal(s);
    if (t !== null)
      return { move: null, value: t, nodes: 1, timeMs: performance.now() - t0, depth, rootScores: [] };

    const rootScores = playableSubMoves(s).map(move => ({
      move, value: search(applySubMove(s, move), depth - 1, -Infinity, Infinity, w, c),
    }));
    if (rootScores.length === 0)
      return { move: null, value: evaluate5d(s, w), nodes: c.nodes, timeMs: performance.now() - t0, depth, rootScores };

    const sign = s.turn === 'w' ? 1 : -1;
    let bestV = -Infinity;
    for (const x of rootScores) bestV = Math.max(bestV, sign * x.value);
    const ties = rootScores.filter(x => Math.abs(sign * x.value - bestV) < EPS);
    const chosen = ties[Math.floor(rng() * ties.length)];
    return { move: chosen.move, value: chosen.value, nodes: c.nodes,
             timeMs: performance.now() - t0, depth, rootScores };
  },
};

export function compareWithBest5d(s: MatchState, mv: SubMove, depth = 2,
                                  w: Eval5DWeights = DEFAULT_5D_WEIGHTS) {
  const c = { nodes: 0 };
  const scores = playableSubMoves(s).map(move => ({
    move, value: search(applySubMove(s, move), depth - 1, -Infinity, Infinity, w, c),
  }));
  const mine = scores.find(x => sameSubMove(x.move, mv));
  if (!mine || scores.length === 0) return null;
  const sign = s.turn === 'w' ? 1 : -1;
  let best = scores[0];
  for (const x of scores) if (sign * x.value > sign * best.value) best = x;
  return { playerValue: mine.value, bestValue: best.value, bestMove: best.move,
           loss: sign * (best.value - mine.value) };
}