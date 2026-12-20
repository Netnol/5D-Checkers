import type { Optimizer } from '../types';
import type { Position } from '../game';
import { legalMoves, playUnsafe, key, DRAW_QUIET_PLIES } from '../game';
import type { BoardMove } from '../moves';
import { evaluate, DEFAULT_WEIGHTS, WIN_SCORE } from '../eval';
import type { EvalWeights } from '../eval';

export interface SearchResult {
  move: BoardMove | null;
  value: number;            // относительно белых
  nodes: number;            // журнал расчёта
  timeMs: number;
  depth: number;
  rootScores: { move: BoardMove; value: number }[]; // для разбора ходов и шкалы
}

const EPS = 1e-9;

// Уравнение Беллмана: V(s) = max по ходам белых / min по ходам чёрных, лист = w·φ(s)
function search(p: Position, depth: number, alpha: number, beta: number,
                w: EvalWeights, counter: { nodes: number }): number {
  counter.nodes++;
  const moves = legalMoves(p);
  if (moves.length === 0) return p.turn === 'w' ? -(WIN_SCORE + depth) : (WIN_SCORE + depth);
  if (p.quietPlies >= DRAW_QUIET_PLIES) return 0;
  const k = key(p.board, p.turn);
  if (p.history.filter(h => h === k).length >= 3) return 0;
  if (depth === 0) return evaluate(p, w);

  if (p.turn === 'w') {
    let best = -Infinity;
    for (const m of moves) {
      best = Math.max(best, search(playUnsafe(p, m), depth - 1, alpha, beta, w, counter));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    best = Math.min(best, search(playUnsafe(p, m), depth - 1, alpha, beta, w, counter));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function scoreRoot(p: Position, depth: number, w: EvalWeights, counter: { nodes: number }) {
  // Без отсечений между корневыми ходами: точная ценность каждого — нужно для разбора
  return legalMoves(p).map(move => ({
    move, value: search(playUnsafe(p, move), depth - 1, -Infinity, Infinity, w, counter),
  }));
}

export const bellman: Optimizer<Position, SearchResult> = {
  name: 'bellman',
  solve(position, params, rng): SearchResult {
    const t0 = performance.now();
    const depth = Math.max(1, Math.min(20, Number(params.depth ?? 2)));
    const w = (params.weights as EvalWeights) ?? DEFAULT_WEIGHTS;
    const counter = { nodes: 0 };
    const moves = legalMoves(position);
    if (moves.length === 0) {
      return {
        move: null,
        value: position.turn === 'w' ? -(WIN_SCORE + depth) : (WIN_SCORE + depth),
        nodes: 1, timeMs: performance.now() - t0, depth, rootScores: [],
      };
    }
    const rootScores = scoreRoot(position, depth, w, counter);
    const sign = position.turn === 'w' ? 1 : -1;
    let bestV = -Infinity;
    for (const s of rootScores) bestV = Math.max(bestV, sign * s.value);
    const ties = rootScores.filter(s => Math.abs(sign * s.value - bestV) < EPS);
    const chosen = ties[Math.floor(rng() * ties.length)]; // seed → воспроизводимость
    return {
      move: chosen.move,
      value: chosen.value,
      nodes: counter.nodes,
      timeMs: performance.now() - t0,
      depth,
      rootScores,
    };
  },
};

// Режим «соревнование с алгоритмом»: ход игрока против лучшего хода движка
export function compareWithBest(position: Position, playerMove: BoardMove,
                                depth = 2, w: EvalWeights = DEFAULT_WEIGHTS) {
  const counter = { nodes: 0 };
  const scores = scoreRoot(position, depth, w, counter);
  const sign = position.turn === 'w' ? 1 : -1;
  const mine = scores.find(s =>
    s.move.path.join('-') === playerMove.path.join('-') &&
    [...s.move.captured].sort((a, b) => a - b).join(',') ===
    [...playerMove.captured].sort((a, b) => a - b).join(','));
  if (!mine) return null;
  let best = scores[0];
  for (const s of scores) if (sign * s.value > sign * best.value) best = s;
  return {
    playerValue: mine.value, bestValue: best.value, bestMove: best.move,
    loss: sign * (best.value - mine.value), // ≥ 0, в единицах оценки
  };
}