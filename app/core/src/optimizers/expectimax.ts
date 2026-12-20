import type { Optimizer } from '../types';
import type { Position } from '../game';
import { legalMoves, playUnsafe, key, DRAW_QUIET_PLIES } from '../game';
import type { BoardMove } from '../moves';
import { evaluate, DEFAULT_WEIGHTS, WIN_SCORE } from '../eval';
import type { EvalWeights } from '../eval';

export type OpponentModel = 'uniform' | 'softmax';

export interface ExpectimaxResult {
  move: BoardMove | null;
  value: number;            // относительно белых, как в bellman
  nodes: number;
  timeMs: number;
  depth: number;
  rootScores: { move: BoardMove; value: number }[];
}

const EPS = 1e-9;

// Узлы своего цвета — max, узлы соперника — ожидание по модели.
// Отсечения невозможны: для среднего нужны все потомки.
function search(p: Position, d: number, w: EvalWeights,
                model: OpponentModel, tau: number, me: 'w' | 'b',
                c: { nodes: number }): number {
  c.nodes++;
  const moves = legalMoves(p);
  if (moves.length === 0) return p.turn === 'w' ? -(WIN_SCORE + d) : (WIN_SCORE + d);
  if (p.quietPlies >= DRAW_QUIET_PLIES) return 0;
  const k = key(p.board, p.turn);
  if (p.history.filter(h => h === k).length >= 3) return 0;
  if (d === 0) return evaluate(p, w);

  const vals = moves.map(m => search(playUnsafe(p, m), d - 1, w, model, tau, me, c));
  const sign = me === 'w' ? 1 : -1;

  if (p.turn === me) {
    let best = vals[0];
    for (const v of vals) if (sign * v > sign * best) best = v;
    return best;
  }

  if (model === 'uniform') return vals.reduce((a, b) => a + b, 0) / vals.length;

  // softmax: соперник предпочитает значения, худшие для нас
  const logits = vals.map(v => (-sign * v) / tau);
  const mx = Math.max(...logits);
  const ex = logits.map(l => Math.exp(l - mx));      // сдвиг для устойчивости
  const sum = ex.reduce((a, b) => a + b, 0);
  return vals.reduce((acc, v, i) => acc + v * (ex[i] / sum), 0);
}

export const expectimax: Optimizer<Position, ExpectimaxResult> = {
  name: 'expectimax',
  solve(position, params, rng): ExpectimaxResult {
    const t0 = performance.now();
    const depth = Math.max(1, Math.min(20, Number(params.depth ?? 2)));
    const w = (params.weights as EvalWeights) ?? DEFAULT_WEIGHTS;
    const model = (params.model as OpponentModel) ?? 'softmax';
    const tau = Math.max(0.01, Number(params.tau ?? 1));
    const me = position.turn;
    const sign = me === 'w' ? 1 : -1;
    const c = { nodes: 0 };

    const moves = legalMoves(position);
    if (moves.length === 0) {
      return { move: null, value: me === 'w' ? -(WIN_SCORE + depth) : (WIN_SCORE + depth),
               nodes: 1, timeMs: performance.now() - t0, depth, rootScores: [] };
    }

    const rootScores = moves.map(move => ({
      move, value: search(playUnsafe(position, move), depth - 1, w, model, tau, me, c),
    }));
    let bestV = -Infinity;
    for (const s of rootScores) bestV = Math.max(bestV, sign * s.value);
    const ties = rootScores.filter(s => Math.abs(sign * s.value - bestV) < EPS);
    const chosen = ties[Math.floor(rng() * ties.length)];
    return { move: chosen.move, value: chosen.value, nodes: c.nodes,
             timeMs: performance.now() - t0, depth, rootScores };
  },
};