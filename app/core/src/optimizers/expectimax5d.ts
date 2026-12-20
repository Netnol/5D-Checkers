import type { Optimizer } from '../types';
import type { MatchState } from '../state';
import { applySubMove, playableSubMoves } from '../state';
import { evaluate5d, DEFAULT_5D_WEIGHTS, WIN_5D } from '../eval5d';
import type { Eval5DWeights } from '../eval5d';
import type { Search5DResult } from './bellman5d';
import type { OpponentModel } from './expectimax';

const EPS = 1e-9;
const terminal = (s: MatchState): number | null =>
  s.result === 'w' ? WIN_5D : s.result === 'b' ? -WIN_5D : s.result === 'draw' ? 0 : null;

// Узлы своего цвета — max, узлы соперника — ожидание по модели.
// Отсечения невозможны: для среднего нужны все потомки, поэтому потолок глубины 3.
function search(s: MatchState, d: number, w: Eval5DWeights,
                model: OpponentModel, tau: number, me: 'w' | 'b',
                c: { nodes: number }): number {
  c.nodes++;
  const t = terminal(s);
  if (t !== null) return t;
  if (d === 0) return evaluate5d(s, w);
  const moves = playableSubMoves(s);
  if (moves.length === 0) return evaluate5d(s, w);

  const vals = moves.map(m => search(applySubMove(s, m), d - 1, w, model, tau, me, c));
  const sign = me === 'w' ? 1 : -1;

  if (s.turn === me) {
    let best = vals[0];
    for (const v of vals) if (sign * v > sign * best) best = v;
    return best;
  }
  if (model === 'uniform') return vals.reduce((a, b) => a + b, 0) / vals.length;

  const logits = vals.map(v => (-sign * v) / tau);
  const mx = Math.max(...logits);
  const ex = logits.map(l => Math.exp(l - mx));
  const sum = ex.reduce((a, b) => a + b, 0);
  return vals.reduce((acc, v, i) => acc + v * (ex[i] / sum), 0);
}

export const expectimax5d: Optimizer<MatchState, Search5DResult> = {
  name: 'expectimax5d',
  solve(s, params, rng): Search5DResult {
    const t0 = performance.now();
    const depth = Math.max(1, Math.min(20, Number(params.depth ?? 2)));
    const w = (params.weights as Eval5DWeights) ?? DEFAULT_5D_WEIGHTS;
    const model = (params.model as OpponentModel) ?? 'softmax';
    const tau = Math.max(0.01, Number(params.tau ?? 1));
    const me = s.turn;
    const sign = me === 'w' ? 1 : -1;
    const c = { nodes: 0 };

    const t = terminal(s);
    if (t !== null)
      return { move: null, value: t, nodes: 1, timeMs: performance.now() - t0, depth, rootScores: [] };

    const rootScores = playableSubMoves(s).map(move => ({
      move, value: search(applySubMove(s, move), depth - 1, w, model, tau, me, c),
    }));
    if (rootScores.length === 0)
      return { move: null, value: evaluate5d(s, w), nodes: c.nodes,
               timeMs: performance.now() - t0, depth, rootScores };

    let bestV = -Infinity;
    for (const x of rootScores) bestV = Math.max(bestV, sign * x.value);
    const ties = rootScores.filter(x => Math.abs(sign * x.value - bestV) < EPS);
    const chosen = ties[Math.floor(rng() * ties.length)];
    return { move: chosen.move, value: chosen.value, nodes: c.nodes,
             timeMs: performance.now() - t0, depth, rootScores };
  },
};